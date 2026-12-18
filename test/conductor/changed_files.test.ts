// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import * as childProcess from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import {pathToFileURL} from 'node:url';

import {
  buildUnmatchedTestPolicy,
  classifyUnmatchedTest,
  defaultTestPaths,
  discoverChangedFiles,
  formatFailureOutput,
  formatReplayCommand,
  isCandidateTestFile,
  isFrontendPropertyTestPath,
  isHarnessFixturePath,
  isSuiteActive,
  resolveChangedTestFiles,
  shouldIncludeFrontendInNode,
  type TestRunnerSummary,
} from './changed_files.js';
import {DEVTOOLS_SOURCE_ROOT, SOURCE_ROOT} from './paths.js';

function isGitAvailable(): boolean {
  const result = childProcess.spawnSync('git', ['--version'], {stdio: 'ignore'});
  return !result.error && result.status === 0;
}

const GIT_AVAILABLE = isGitAvailable();

function git(cwd: string, args: string[]): void {
  const result = childProcess.spawnSync('git', args, {cwd, encoding: 'utf-8'});
  assert.strictEqual(result.status, 0, `git ${args.join(' ')} failed: ${result.stderr}`);
}

function withTempFiles(files: readonly string[], fn: (rootDir: string) => void): void {
  const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dt-resolve-changed-'));
  try {
    for (const relPath of files) {
      const absPath = path.join(rootDir, relPath);
      fs.mkdirSync(path.dirname(absPath), {recursive: true});
      fs.writeFileSync(absPath, '', 'utf-8');
    }
    fn(rootDir);
  } finally {
    fs.rmSync(rootDir, {recursive: true, force: true});
  }
}

function runCli(args: string[]): childProcess.SpawnSyncReturns<string> {
  const resolverUrl = pathToFileURL(path.join(DEVTOOLS_SOURCE_ROOT, 'test', 'scripts', 'resolver.mjs')).href;
  const runTsUrl = pathToFileURL(path.join(DEVTOOLS_SOURCE_ROOT, 'test', 'run.ts')).href;
  const script = `import {register} from 'node:module';\nregister(${JSON.stringify(resolverUrl)});\nawait import(${
      JSON.stringify(runTsUrl)});\n`;
  // Strip LUCI and sharding variables so nested script runs do not stream duplicate results to
  // ResultDB or drop the target file on sharded CI runs.
  const env = {...process.env};
  delete env['LUCI_CONTEXT'];
  delete env['GTEST_TOTAL_SHARDS'];
  delete env['GTEST_SHARD_INDEX'];
  delete env['ISOLATED_OUTDIR'];
  return childProcess.spawnSync(
      process.execPath,
      ['--no-warnings=ExperimentalWarning', '--input-type=module', '-e', script, 'run.ts', ...args],
      {cwd: SOURCE_ROOT, env, encoding: 'utf-8'},
  );
}

describe('changed_files', () => {
  describe('discoverChangedFiles', () => {
    it('discovers committed, staged, unstaged, and untracked files against merge-base', function() {
      if (!GIT_AVAILABLE) {
        this.skip();
      }
      const repoDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dt-changed-files-'));
      try {
        git(repoDir, ['init', '-b', 'main']);
        git(repoDir, ['config', 'user.name', 'Test User']);
        git(repoDir, ['config', 'user.email', 'test@example.com']);
        git(repoDir, ['config', 'commit.gpgsign', 'false']);

        fs.writeFileSync(path.join(repoDir, 'keep.test.ts'), 'base\n', 'utf-8');
        fs.writeFileSync(path.join(repoDir, 'deleted.test.ts'), 'base\n', 'utf-8');
        fs.writeFileSync(path.join(repoDir, 'existing.test.ts'), 'base\n', 'utf-8');
        git(repoDir, ['add', '.']);
        git(repoDir, ['commit', '-m', 'initial']);

        git(repoDir, ['checkout', '-b', 'feature']);
        git(repoDir, ['checkout', 'main']);
        fs.writeFileSync(path.join(repoDir, 'unrelated_on_main.test.ts'), 'main\n', 'utf-8');
        git(repoDir, ['add', 'unrelated_on_main.test.ts']);
        git(repoDir, ['commit', '-m', 'unrelated main commit']);

        git(repoDir, ['checkout', 'feature']);
        fs.writeFileSync(path.join(repoDir, 'committed.test.ts'), 'feature\n', 'utf-8');
        git(repoDir, ['add', 'committed.test.ts']);
        git(repoDir, ['rm', 'deleted.test.ts']);
        git(repoDir, ['commit', '-m', 'feature commit']);

        fs.writeFileSync(path.join(repoDir, 'existing.test.ts'), 'staged\n', 'utf-8');
        git(repoDir, ['add', 'existing.test.ts']);

        fs.writeFileSync(path.join(repoDir, 'keep.test.ts'), 'unstaged\n', 'utf-8');
        fs.writeFileSync(path.join(repoDir, 'untracked.test.ts'), 'untracked\n', 'utf-8');

        assert.deepEqual(discoverChangedFiles(repoDir, 'main'), [
          'committed.test.ts',
          'existing.test.ts',
          'keep.test.ts',
          'untracked.test.ts',
        ]);
      } finally {
        fs.rmSync(repoDir, {recursive: true, force: true});
      }
    });

    it('throws actionable guidance for a non-git directory', () => {
      const nonGitDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dt-non-git-'));
      try {
        assert.throws(() => discoverChangedFiles(nonGitDir), /Pass explicit test files instead/);
      } finally {
        fs.rmSync(nonGitDir, {recursive: true, force: true});
      }
    });
  });

  describe('isCandidateTestFile', () => {
    it('accepts .test.ts, .test.js, and .test.api.ts paths', () => {
      assert.isTrue(isCandidateTestFile('front_end/core/common/Color.test.ts'));
      assert.isTrue(isCandidateTestFile('scripts/build/tests/plugins.test.js'));
      assert.isTrue(isCandidateTestFile('front_end/core/common/Color.test.api.ts'));
    });

    it('rejects non-test source and markdown paths', () => {
      assert.isFalse(isCandidateTestFile('front_end/core/common/Color.ts'));
      assert.isFalse(isCandidateTestFile('test/README.md'));
    });
  });

  describe('resolveChangedTestFiles', () => {
    it('passes through directly changed test files without requiring modified source siblings', () => {
      withTempFiles([], rootDir => {
        assert.deepEqual(
            resolveChangedTestFiles(rootDir,
                                    [
                                      'front_end/core/common/Color.test.ts',
                                      'scripts/build/plugin.test.js',
                                      'front_end/core/sdk/DOMModel.test.api.ts',
                                    ]),
            [
              'front_end/core/common/Color.test.ts',
              'front_end/core/sdk/DOMModel.test.api.ts',
              'scripts/build/plugin.test.js',
            ],
        );
      });
    });

    it('resolves an existing .test.ts sibling for a modified .ts file', () => {
      withTempFiles(
          [
            'front_end/core/common/Color.ts',
            'front_end/core/common/Color.test.ts',
          ],
          rootDir => {
            assert.deepEqual(
                resolveChangedTestFiles(rootDir, ['front_end/core/common/Color.ts']),
                ['front_end/core/common/Color.test.ts'],
            );
          },
      );
    });

    it('resolves existing .test.ts and .test.js siblings for modified .js files', () => {
      withTempFiles(
          [
            'front_end/third_party/chromium/client-variations/ClientVariations.js',
            'front_end/third_party/chromium/client-variations/ClientVariations.test.ts',
            'scripts/build/plugin.js',
            'scripts/build/plugin.test.js',
          ],
          rootDir => {
            assert.deepEqual(
                resolveChangedTestFiles(rootDir,
                                        [
                                          'front_end/third_party/chromium/client-variations/ClientVariations.js',
                                          'scripts/build/plugin.js',
                                        ]),
                [
                  'front_end/third_party/chromium/client-variations/ClientVariations.test.ts',
                  'scripts/build/plugin.test.js',
                ],
            );
          },
      );
    });

    it('omits modified production files with no exact .test.ts or .test.js sibling on disk', () => {
      withTempFiles(
          [
            'front_end/core/common/Untested.ts',
            'front_end/core/common/ApiOnly.ts',
            'front_end/core/common/ApiOnly.test.api.ts',
            'front_end/ui/geometry/geometry.ts',
            'front_end/ui/geometry/Geometry.test.ts',
          ],
          rootDir => {
            assert.deepEqual(
                resolveChangedTestFiles(rootDir,
                                        [
                                          'front_end/core/common/Untested.ts',
                                          'front_end/core/common/ApiOnly.ts',
                                          'front_end/ui/geometry/geometry.ts',
                                          'front_end/missing_dir/Deleted.ts',
                                        ]),
                [],
            );
          },
      );
    });

    it('deduplicates when both a production file and its sibling test appear in changedFiles', () => {
      withTempFiles(
          [
            'front_end/core/common/Color.ts',
            'front_end/core/common/Color.test.ts',
          ],
          rootDir => {
            assert.deepEqual(
                resolveChangedTestFiles(rootDir,
                                        [
                                          'front_end/core/common/Color.test.ts',
                                          'front_end/core/common/Color.ts',
                                        ]),
                ['front_end/core/common/Color.test.ts'],
            );
          },
      );
    });

    it('ignores .d.ts, .css.js, and non-JS/TS files even when similarly named test files exist', () => {
      withTempFiles(
          [
            'front_end/types/Foo.d.ts',
            'front_end/types/Foo.d.test.ts',
            'front_end/types/Foo.test.ts',
            'front_end/ui/panel.css.js',
            'front_end/ui/panel.css.test.ts',
            'front_end/ui/panel.css.test.js',
            'front_end/ui/panel.css',
            'front_end/ui/panel.test.ts',
            'scripts/README.md',
            'scripts/README.test.ts',
          ],
          rootDir => {
            assert.deepEqual(
                resolveChangedTestFiles(rootDir,
                                        [
                                          'front_end/types/Foo.d.ts',
                                          'front_end/ui/panel.css.js',
                                          'front_end/ui/panel.css',
                                          'scripts/README.md',
                                        ]),
                [],
            );
          },
      );
    });
  });

  describe('formatFailureOutput', () => {
    it('strips VT control sequences, trims trailing whitespace, and caps lines', () => {
      const stdout = '\u001b[32mline 1   \u001b[0m\n\nline 2\t\n';
      const stderr = '\u001b[31mline 3  \u001b[0m\nline 4\n';
      assert.strictEqual(formatFailureOutput(stdout, stderr, 3), 'line 2\nline 3\nline 4');
    });
  });

  describe('formatReplayCommand', () => {
    it('formats a unit replay command without --node-unit-tests', () => {
      assert.strictEqual(
          formatReplayCommand('unit', ['front_end/core/common/Color.test.ts'], 1),
          './dt test front_end/core/common/Color.test.ts',
      );
    });

    it('adds --node-unit-tests for node-unit replay commands', () => {
      assert.strictEqual(
          formatReplayCommand('node-unit', ['front_end/core/common/Color.test.ts'], 1),
          './dt test --node-unit-tests front_end/core/common/Color.test.ts',
      );
    });

    it('includes repeat and zero shuffle seed flags for scripts when provided', () => {
      assert.strictEqual(
          formatReplayCommand('scripts', ['test/conductor/changed_files.test.ts'], 3, 0),
          './dt test --repeat=3 --shuffle-seed=0 test/conductor/changed_files.test.ts',
      );
    });

    it('omits repeat and shuffle seed flags for scripts when repeat is 1 and seed is undefined', () => {
      assert.strictEqual(
          formatReplayCommand('scripts', ['test/conductor/changed_files.test.ts'], 1, undefined),
          './dt test test/conductor/changed_files.test.ts',
      );
    });

    it('shell-quotes subtest IDs containing whitespace or shell metacharacters', () => {
      assert.strictEqual(
          formatReplayCommand('unit', ['front_end/a.test.ts:My suite it\'s a test'], 1),
          './dt test \'front_end/a.test.ts:My suite it\'\\\'\'s a test\'',
      );
    });
  });

  describe('shouldIncludeFrontendInNode', () => {
    it('enables dual-run for local interactive runs', () => {
      assert.isTrue(shouldIncludeFrontendInNode({
        nodeUnitTests: false,
        debug: false,
        autoWatch: false,
        isLuci: false,
      }));
    });

    it('disables default dual-run on LUCI CI and isolated script output runs', () => {
      assert.isFalse(shouldIncludeFrontendInNode({
        nodeUnitTests: false,
        debug: false,
        autoWatch: false,
        isLuci: true,
      }));
      assert.isFalse(shouldIncludeFrontendInNode({
        nodeUnitTests: false,
        debug: false,
        autoWatch: false,
        isLuci: false,
        isolatedScriptTestOutput: '/tmp/output.json',
      }));
    });

    it('disables default dual-run under debug or auto-watch', () => {
      assert.isFalse(shouldIncludeFrontendInNode({
        nodeUnitTests: false,
        debug: true,
        autoWatch: false,
        isLuci: false,
      }));
      assert.isFalse(shouldIncludeFrontendInNode({
        nodeUnitTests: false,
        debug: false,
        autoWatch: true,
        isLuci: false,
      }));
    });

    it('keeps front_end enabled when --node-unit-tests is explicitly set on LUCI CI', () => {
      assert.isTrue(shouldIncludeFrontendInNode({
        nodeUnitTests: true,
        debug: false,
        autoWatch: false,
        isLuci: true,
        isolatedScriptTestOutput: '/tmp/output.json',
      }));
    });
  });

  describe('defaultTestPaths', () => {
    it('defaults to front_end and test/e2e when --node-unit-tests is not set', () => {
      assert.deepEqual(defaultTestPaths({nodeUnitTests: false}), ['front_end', 'test/e2e']);
    });

    it('defaults to front_end only when --node-unit-tests is set', () => {
      assert.deepEqual(defaultTestPaths({nodeUnitTests: true}), ['front_end']);
    });
  });

  describe('isSuiteActive', () => {
    it('keeps all suites active when no filter flags are set', () => {
      const flags = {nodeUnitTests: false, changed: false};
      assert.isTrue(isSuiteActive('unit', flags));
      assert.isTrue(isSuiteActive('api', flags));
      assert.isTrue(isSuiteActive('node-unit', flags));
      assert.isTrue(isSuiteActive('e2e', flags));
      assert.isTrue(isSuiteActive('scripts', flags));
    });

    it('disables unit and api under --node-unit-tests while keeping node-unit and scripts active', () => {
      const flags = {nodeUnitTests: true, changed: false};
      assert.isFalse(isSuiteActive('unit', flags));
      assert.isFalse(isSuiteActive('api', flags));
      assert.isTrue(isSuiteActive('node-unit', flags));
      assert.isTrue(isSuiteActive('scripts', flags));
    });

    it('restricts active suites to fast suites under --changed', () => {
      const flags = {nodeUnitTests: false, changed: true};
      assert.isTrue(isSuiteActive('unit', flags));
      assert.isTrue(isSuiteActive('node-unit', flags));
      assert.isTrue(isSuiteActive('scripts', flags));
      assert.isFalse(isSuiteActive('api', flags));
      assert.isFalse(isSuiteActive('e2e', flags));
    });

    it('keeps only node-unit and scripts active when --changed and --node-unit-tests are combined', () => {
      const flags = {nodeUnitTests: true, changed: true};
      assert.isFalse(isSuiteActive('unit', flags));
      assert.isFalse(isSuiteActive('api', flags));
      assert.isFalse(isSuiteActive('e2e', flags));
      assert.isTrue(isSuiteActive('node-unit', flags));
      assert.isTrue(isSuiteActive('scripts', flags));
    });
  });

  describe('isHarnessFixturePath', () => {
    it('matches test/harness and nested files without matching sibling prefixes', () => {
      assert.isTrue(isHarnessFixturePath('test/harness'));
      assert.isTrue(isHarnessFixturePath('test/harness/unit/flaky_repeat.test.ts'));
      assert.isFalse(isHarnessFixturePath('test/harness_other/foo.test.ts'));
    });
  });

  describe('buildUnmatchedTestPolicy', () => {
    it('errors on all unmatched tests and checks manifests for local explicit runs', () => {
      assert.deepEqual(buildUnmatchedTestPolicy({changed: false, isLuci: false}), {
        excludedSuite: 'error',
        unwiredTest: 'error',
        matchExcludedSuitesByPathOnly: false,
      });
    });

    it('skips excluded suites while keeping errors strict for LUCI explicit runs', () => {
      assert.deepEqual(buildUnmatchedTestPolicy({changed: false, isLuci: true}), {
        excludedSuite: 'skip',
        unwiredTest: 'error',
        matchExcludedSuitesByPathOnly: false,
      });
    });

    it('skips excluded suites by path and warns on unwired tests under --changed', () => {
      assert.deepEqual(buildUnmatchedTestPolicy({changed: true, isLuci: false}), {
        excludedSuite: 'skip',
        unwiredTest: 'warn',
        matchExcludedSuitesByPathOnly: true,
      });
    });
  });

  describe('isFrontendPropertyTestPath', () => {
    it('matches property tests under front_end/', () => {
      assert.isTrue(isFrontendPropertyTestPath('front_end/core/common/ColorConverter.property.test.ts'));
    });

    it('rejects regular front_end unit tests and property tests outside front_end/', () => {
      assert.isFalse(isFrontendPropertyTestPath('front_end/core/common/Color.test.ts'));
      assert.isFalse(isFrontendPropertyTestPath('scripts/foo/Bar.property.test.ts'));
    });
  });

  describe('classifyUnmatchedTest', () => {
    it('skips an excluded-suite test when policy is skip', () => {
      assert.deepEqual(
          classifyUnmatchedTest({
            repoRelPath: 'front_end/panels/network/NetworkPanel.test.ts',
            matchesExcludedSuite: true,
            nodeUnitEnabled: true,
            policy: buildUnmatchedTestPolicy({changed: false, isLuci: true}),
          }),
          {kind: 'skip'},
      );
    });

    it('errors on an excluded-suite test when policy is error', () => {
      assert.deepEqual(
          classifyUnmatchedTest({
            repoRelPath: 'front_end/panels/network/NetworkPanel.test.ts',
            matchesExcludedSuite: true,
            nodeUnitEnabled: true,
            policy: buildUnmatchedTestPolicy({changed: false, isLuci: false}),
          }),
          {
            kind: 'error',
            message:
                'Test \'front_end/panels/network/NetworkPanel.test.ts\' belongs to a suite not enabled by the current flags (use --node-unit-tests for Node-only tests, or omit it for Karma tests).',
          },
      );
    });

    it('skips a front_end property test on LUCI when node-unit is disabled', () => {
      assert.deepEqual(
          classifyUnmatchedTest({
            repoRelPath: 'front_end/core/common/ColorConverter.property.test.ts',
            matchesExcludedSuite: false,
            nodeUnitEnabled: false,
            policy: buildUnmatchedTestPolicy({changed: false, isLuci: true}),
          }),
          {kind: 'skip'},
      );
    });

    it('errors with flag guidance for a front_end property test locally when node-unit is disabled', () => {
      assert.deepEqual(
          classifyUnmatchedTest({
            repoRelPath: 'front_end/core/common/ColorConverter.property.test.ts',
            matchesExcludedSuite: false,
            nodeUnitEnabled: false,
            policy: buildUnmatchedTestPolicy({changed: false, isLuci: false}),
          }),
          {
            kind: 'error',
            message:
                'Test \'front_end/core/common/ColorConverter.property.test.ts\' belongs to a suite not enabled by the current flags (use --node-unit-tests for Node-only tests, or omit it for Karma tests).',
          },
      );
    });

    it('errors on an unwired front_end property test when node-unit is enabled', () => {
      assert.deepEqual(
          classifyUnmatchedTest({
            repoRelPath: 'front_end/core/common/Unwired.property.test.ts',
            matchesExcludedSuite: false,
            nodeUnitEnabled: true,
            policy: buildUnmatchedTestPolicy({changed: false, isLuci: false}),
          }),
          {
            kind: 'error',
            message:
                'No test suite matched \'front_end/core/common/Unwired.property.test.ts\' — run ./dt check-gn --dry-run front_end/core/common/Unwired.property.test.ts to check BUILD.gn wiring',
          },
      );
    });

    it('errors on an explicit test/harness/ fixture pointing to scripts/test_harness.py', () => {
      assert.deepEqual(
          classifyUnmatchedTest({
            repoRelPath: 'test/harness/unit/flaky_repeat.test.ts',
            matchesExcludedSuite: false,
            nodeUnitEnabled: true,
            policy: buildUnmatchedTestPolicy({changed: false, isLuci: true}),
          }),
          {
            kind: 'error',
            message:
                'Test \'test/harness/unit/flaky_repeat.test.ts\' is a test harness fixture driven by scripts/test_harness.py and is not run by ./dt test.',
          },
      );
    });

    it('warns on an unwired test file under --changed even when node-unit is disabled', () => {
      assert.deepEqual(
          classifyUnmatchedTest({
            repoRelPath: 'front_end/panels/network/Unwired.test.ts',
            matchesExcludedSuite: false,
            nodeUnitEnabled: false,
            policy: buildUnmatchedTestPolicy({changed: true, isLuci: false}),
          }),
          {
            kind: 'warn',
            message:
                'Skipping unwired or excluded test file \'front_end/panels/network/Unwired.test.ts\' — run ./dt check-gn --dry-run front_end/panels/network/Unwired.test.ts to check BUILD.gn wiring',
          },
      );
    });

    it('errors on an unwired test file on LUCI explicit runs', () => {
      assert.deepEqual(
          classifyUnmatchedTest({
            repoRelPath: 'front_end/panels/network/Unwired.test.ts',
            matchesExcludedSuite: false,
            nodeUnitEnabled: false,
            policy: buildUnmatchedTestPolicy({changed: false, isLuci: true}),
          }),
          {
            kind: 'error',
            message:
                'No test suite matched \'front_end/panels/network/Unwired.test.ts\' — run ./dt check-gn --dry-run front_end/panels/network/Unwired.test.ts to check BUILD.gn wiring',
          },
      );
    });
  });

  describe('test/run.ts CLI', function() {
    this.timeout(15_000);

    it('exits 2 when --changed is combined with positional test files', () => {
      const result = runCli(['--changed', 'front_end/core/common/Color.test.ts']);
      assert.strictEqual(result.status, 2);
      assert.include(result.stderr, 'Cannot combine --changed with explicit test file arguments.');
    });

    it('exits 2 when --summary-json is empty', () => {
      const result = runCli(['--summary-json=']);
      assert.strictEqual(result.status, 2);
      assert.include(result.stderr, '--summary-json requires a non-empty file path.');
    });

    it('writes structured --summary-json output for a passing script test run', () => {
      const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dt-summary-json-'));
      try {
        const summaryPath = path.join(tempDir, 'summary.json');
        const target = 'test/conductor/test_expectations_matcher.test.ts';
        const result = runCli([
          '--skip-ninja',
          '--repeat=2',
          '--shuffle-seed=7',
          `--summary-json=${summaryPath}`,
          target,
        ]);
        assert.strictEqual(result.status, 0, result.stderr);
        const summary = JSON.parse(fs.readFileSync(summaryPath, 'utf-8')) as TestRunnerSummary;
        assert.isTrue(summary.ok);
        assert.strictEqual(summary.repeat, 2);
        assert.strictEqual(summary.shuffleSeed, 7);
        assert.deepEqual(summary.skippedTestFiles, []);
        assert.deepEqual(summary.inputErrors, []);
        assert.lengthOf(summary.runs, 1);
        assert.strictEqual(summary.runs[0].runner, 'scripts');
        assert.deepEqual(summary.runs[0].files, [target]);
        assert.isTrue(summary.runs[0].ok);
        assert.strictEqual(summary.runs[0].replayCommand, `./dt test --repeat=2 --shuffle-seed=7 ${target}`);
      } finally {
        fs.rmSync(tempDir, {recursive: true, force: true});
      }
    });

    it('writes ok=false and failureOutput in --summary-json when a suite run fails', () => {
      const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dt-summary-json-fail-'));
      try {
        const summaryPath = path.join(tempDir, 'summary.json');
        const target = 'test/conductor/nonexistent_file.test.ts';
        const result = runCli([
          '--skip-ninja',
          `--summary-json=${summaryPath}`,
          target,
        ]);
        assert.strictEqual(result.status, 1);
        const summary = JSON.parse(fs.readFileSync(summaryPath, 'utf-8')) as TestRunnerSummary;
        assert.isFalse(summary.ok);
        assert.lengthOf(summary.runs, 1);
        assert.strictEqual(summary.runs[0].runner, 'scripts');
        assert.deepEqual(summary.runs[0].files, [target]);
        assert.isFalse(summary.runs[0].ok);
        assert.isDefined(summary.runs[0].failureOutput);
        assert.deepEqual(summary.skippedTestFiles, []);
        assert.deepEqual(summary.inputErrors, []);
      } finally {
        fs.rmSync(tempDir, {recursive: true, force: true});
      }
    });

    it('records inputErrors in --summary-json alongside suite runs', () => {
      const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dt-summary-json-input-err-'));
      try {
        const summaryPath = path.join(tempDir, 'summary.json');
        const target = 'test/conductor/test_expectations_matcher.test.ts';
        const missing = 'nonexistent/does_not_exist.test.ts';
        const result = runCli([
          '--skip-ninja',
          `--summary-json=${summaryPath}`,
          target,
          missing,
        ]);
        assert.strictEqual(result.status, 1);
        const summary = JSON.parse(fs.readFileSync(summaryPath, 'utf-8')) as TestRunnerSummary;
        assert.isFalse(summary.ok);
        assert.lengthOf(summary.runs, 1);
        assert.isTrue(summary.runs[0].ok);
        assert.lengthOf(summary.inputErrors, 1);
        assert.include(summary.inputErrors[0], missing);
      } finally {
        fs.rmSync(tempDir, {recursive: true, force: true});
      }
    });
  });
});

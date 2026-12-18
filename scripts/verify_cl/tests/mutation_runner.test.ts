// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, describe, it} from 'mocha';
import {execFile, spawnSync} from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import {promisify} from 'node:util';

import {type MutatedModule, type MutationTestRunner, runMutationTesting} from '../mutation/runner.ts';

const execFileAsync = promisify(execFile);

function isGitAvailable(): boolean {
  const result = spawnSync('git', ['--version'], {stdio: 'ignore'});
  return !result.error && result.status === 0;
}

const GIT_AVAILABLE = isGitAvailable();

const CLI_PATH = path.resolve(import.meta.dirname, '../cli.ts');
const MINIMAL_BUILD_GN = `
generated_file("test_inputs") {
  testonly = true
  deps = []
}
generated_file("foundation_test_inputs") {
  testonly = true
  deps = []
}
`;

interface CliJsonReport {
  ok: boolean;
  findings: unknown[];
  warnings: Array<{code: string, file: string, message: string, reference: string}>;
  mutation?: {status: string, reason?: string};
}
interface WorkspaceOptions {
  foundationTests: readonly string[];
  sources?: Record<string, readonly string[]>;
  extraPatchFiles?: Record<string, readonly string[]>;
}

interface PreconditionSkipCase {
  name: string;
  argsGn?: string;
  foundationTests?: string;
  withTestRunner: boolean;
  expectedReasonSubstring: string;
  expectedBuildTarget?: string;
}

function createAddedFilePatch(file: string, lines: readonly string[]): string {
  return [
    `diff --git a/${file} b/${file}`,
    '--- /dev/null',
    `+++ b/${file}`,
    `@@ -0,0 +1,${lines.length} @@`,
    ...lines.map(line => `+${line}`),
    '',
  ].join('\n');
}

async function runCli(args: readonly string[], envOverrides: Record<string, string> = {}): Promise<string> {
  const env = {...process.env, DEVTOOLS_TARGET: '', ...envOverrides};
  const {stdout, stderr} = await execFileAsync(process.execPath, [CLI_PATH, ...args], {
    encoding: 'utf-8',
    env,
  });
  assert.strictEqual(stderr, '');
  return stdout;
}

async function runCliJson(args: readonly string[], envOverrides: Record<string, string> = {}): Promise<CliJsonReport> {
  const stdout = await runCli([...args, '--json'], envOverrides);
  return JSON.parse(stdout) as CliJsonReport;
}

describe('mutation_runner', () => {
  const tempDirs: string[] = [];

  async function createTempDir(): Promise<string> {
    const dir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'verify-cl-mutation-runner-'));
    const realDir = await fs.promises.realpath(dir);
    tempDirs.push(realDir);
    return realDir;
  }

  async function initGitRepo(): Promise<string> {
    const rootDir = await createTempDir();
    await execFileAsync('git', ['init'], {cwd: rootDir});
    await execFileAsync('git', ['config', 'user.name', 'Test User'], {cwd: rootDir});
    await execFileAsync('git', ['config', 'user.email', 'test@example.com'], {cwd: rootDir});
    await execFileAsync('git', ['commit', '--allow-empty', '-m', 'base'], {cwd: rootDir});
    await execFileAsync('git', ['update-ref', 'refs/remotes/origin/main', 'HEAD'], {cwd: rootDir});
    return rootDir;
  }

  async function writeFile(rootDir: string, relPath: string, content: string): Promise<string> {
    const absPath = path.join(rootDir, relPath);
    await fs.promises.mkdir(path.dirname(absPath), {recursive: true});
    await fs.promises.writeFile(absPath, content, 'utf-8');
    return absPath;
  }

  async function createWorkspace(options: WorkspaceOptions):
      Promise<{rootDir: string, outDir: string, patchText: string}> {
    const rootDir = await createTempDir();
    const outDir = path.join(rootDir, 'out', 'Default');
    await writeFile(outDir, 'args.gn', 'devtools_bundle = false\n');
    await writeFile(outDir, 'gen/front_end/foundation_tests.txt', `${options.foundationTests.join('\n')}\n`);

    const patches: string[] = [];
    for (const [file, lines] of Object.entries(options.sources ?? {})) {
      await writeFile(rootDir, file, `${lines.join('\n')}\n`);
      await writeFile(outDir, `gen/${file.replace(/\.ts$/, '.js')}`, 'export {};\n');
      patches.push(createAddedFilePatch(file, lines));
    }
    for (const [file, lines] of Object.entries(options.extraPatchFiles ?? {})) {
      patches.push(createAddedFilePatch(file, lines));
    }
    return {rootDir, outDir, patchText: patches.join('')};
  }

  afterEach(async () => {
    await Promise.all(tempDirs.splice(0).map(dir => fs.promises.rm(dir, {recursive: true, force: true})));
  });

  describe('runMutationTesting', () => {
    const preconditionSkipCases: readonly PreconditionSkipCase[] = [
      {
        name: 'skips when args.gn is missing',
        foundationTests: 'core/sdk/Foo.test.js\n',
        withTestRunner: true,
        expectedReasonSubstring: 'devtools_bundle = false',
      },
      {
        name: 'skips when devtools_bundle is commented out in args.gn',
        argsGn: '# devtools_bundle = false\n',
        foundationTests: 'core/sdk/Foo.test.js\n',
        withTestRunner: true,
        expectedReasonSubstring: 'devtools_bundle = false',
      },
      {
        name: 'skips when devtools_bundle is overridden to true in args.gn',
        argsGn: 'devtools_bundle = false\ndevtools_bundle = true # override\n',
        foundationTests: 'core/sdk/Foo.test.js\n',
        withTestRunner: true,
        expectedReasonSubstring: 'devtools_bundle = false',
      },
      {
        name: 'skips when foundation_tests.txt is missing',
        argsGn: 'devtools_bundle = false\n',
        withTestRunner: true,
        expectedReasonSubstring: 'foundation_tests.txt',
        expectedBuildTarget: 'test/unit:devtools_node_unit_tests',
      },
      {
        name: 'skips when run-mocha.js is missing and no testRunner is provided',
        argsGn: 'devtools_bundle = false\n',
        foundationTests: 'core/sdk/Foo.test.js\n',
        withTestRunner: false,
        expectedReasonSubstring: 'run-mocha.js',
        expectedBuildTarget: 'test/unit:devtools_node_unit_tests',
      },
    ];

    for (const testCase of preconditionSkipCases) {
      it(testCase.name, async () => {
        const rootDir = await createTempDir();
        const outDir = path.join(rootDir, 'out', 'Default');
        if (testCase.argsGn !== undefined) {
          await writeFile(outDir, 'args.gn', testCase.argsGn);
        }
        if (testCase.foundationTests !== undefined) {
          await writeFile(outDir, 'gen/front_end/foundation_tests.txt', testCase.foundationTests);
        }

        let runnerCalls = 0;
        const testRunner: MutationTestRunner = async () => {
          runnerCalls++;
          return true;
        };

        const report = await runMutationTesting({
          rootDir,
          outDir,
          patchText: '',
          ...(testCase.withTestRunner ? {testRunner} : {}),
        });
        assert.strictEqual(report.status, 'skipped');
        if (report.status === 'skipped') {
          assert.include(report.reason, testCase.expectedReasonSubstring);
          if (testCase.expectedBuildTarget !== undefined) {
            assert.include(report.reason, testCase.expectedBuildTarget);
          }
        }
        assert.strictEqual(runnerCalls, 0);
      });
    }

    it('silently skips changed files with no matching foundation test', async () => {
      const {rootDir, outDir, patchText} = await createWorkspace({
        foundationTests: ['core/sdk/Unrelated.test.js'],
        sources: {
          'front_end/panels/demo/Panel.ts': [
            'export function panelCheck(a: boolean, b: boolean): boolean {',
            '  return a && b;',
            '}',
          ],
          'front_end/core/sdk/Helper.ts': [
            'export function helperCheck(a: boolean, b: boolean): boolean {',
            '  return a || b;',
            '}',
          ],
        },
      });

      let runnerCalls = 0;
      const testRunner: MutationTestRunner = async () => {
        runnerCalls++;
        return true;
      };

      const report = await runMutationTesting({rootDir, outDir, patchText, testRunner});
      assert.deepEqual(report, {
        status: 'ok',
        tested: 0,
        killed: 0,
        survived: 0,
        capped: false,
        survivors: [],
      });
      assert.strictEqual(runnerCalls, 0);
    });

    it('selects co-located and same-directory CL-changed foundation tests', async () => {
      const {rootDir, outDir, patchText} = await createWorkspace({
        foundationTests: [
          'core/sdk/Foo.test.js',
          'core/sdk/Sibling.test.js',
          'core/common/OtherDir.test.js',
        ],
        sources: {
          'front_end/core/sdk/Foo.ts': [
            'export function check(a: boolean, b: boolean): boolean {',
            '  return a && b;',
            '}',
          ],
        },
        extraPatchFiles: {
          'front_end/core/sdk/Sibling.test.ts': ['export {};'],
          'front_end/core/common/OtherDir.test.ts': ['export {};'],
        },
      });

      const seenTestLists: Array<readonly string[]> = [];
      const testRunner: MutationTestRunner = async testFiles => {
        seenTestLists.push([...testFiles]);
        return seenTestLists.length === 1;
      };

      const report = await runMutationTesting({rootDir, outDir, patchText, testRunner});
      assert.strictEqual(report.status, 'ok');
      if (report.status === 'ok') {
        assert.strictEqual(report.tested, 3);
      }
      assert.lengthOf(seenTestLists, 4);
      assert.deepEqual(seenTestLists[0], ['front_end/core/sdk/Foo.test.ts', 'front_end/core/sdk/Sibling.test.ts']);
      assert.deepEqual(seenTestLists[1], ['front_end/core/sdk/Foo.test.ts', 'front_end/core/sdk/Sibling.test.ts']);
    });

    it('reports killed and surviving mutants from transpiled source', async () => {
      const {rootDir, outDir, patchText} = await createWorkspace({
        foundationTests: ['core/sdk/Logic.test.js'],
        sources: {
          'front_end/core/sdk/Logic.ts': [
            'export function check(a: boolean, b: boolean): boolean {',
            '  const ok = a && b;',
            '  return ok;',
            '}',
          ],
        },
      });

      const capturedModules: MutatedModule[] = [];
      const testRunner: MutationTestRunner = async (_testFiles, module) => {
        capturedModules.push(module);
        if (capturedModules.length === 1) {
          return true;
        }
        // Kill the `||` swap while letting operand drops survive.
        return !module.source.includes('||');
      };

      const report = await runMutationTesting({rootDir, outDir, patchText, testRunner});
      assert.strictEqual(report.status, 'ok');
      if (report.status === 'ok') {
        assert.strictEqual(report.tested, 3);
        assert.strictEqual(report.killed, 1);
        assert.strictEqual(report.survived, 2);
        assert.isFalse(report.capped);
        assert.deepEqual(
            report.survivors.map(({file, line, operator, description, original, replacement}) => ({
                                   file,
                                   line,
                                   operator,
                                   description,
                                   original,
                                   replacement,
                                 })),
            [
              {
                file: 'front_end/core/sdk/Logic.ts',
                line: 2,
                operator: 'logical',
                description: 'Replace "&&" with left operand',
                original: 'a && b',
                replacement: 'a',
              },
              {
                file: 'front_end/core/sdk/Logic.ts',
                line: 2,
                operator: 'logical',
                description: 'Replace "&&" with right operand',
                original: 'a && b',
                replacement: 'b',
              },
            ],
        );
      }

      assert.lengthOf(capturedModules, 4);
      assert.strictEqual(capturedModules[0].file, 'front_end/core/sdk/Logic.ts');
      assert.include(capturedModules[0].source, 'const ok = a && b;');
      assert.notInclude(capturedModules[1].source, ': boolean');
      assert.include(capturedModules[1].source, 'export function check(a, b)');
      assert.include(capturedModules[1].source, 'const ok = a || b;');
      assert.notInclude(capturedModules[2].source, ': boolean');
      assert.include(capturedModules[2].source, 'const ok = a;');
      assert.notInclude(capturedModules[3].source, ': boolean');
      assert.include(capturedModules[3].source, 'const ok = b;');
    });

    it('skips file when baseline test run fails', async () => {
      const {rootDir, outDir, patchText} = await createWorkspace({
        foundationTests: ['core/sdk/Baseline.test.js'],
        sources: {
          'front_end/core/sdk/Baseline.ts': [
            'export function check(a: boolean, b: boolean): boolean {',
            '  return a && b;',
            '}',
          ],
        },
      });

      const recordedModules: MutatedModule[] = [];
      const testRunner: MutationTestRunner = async (_testFiles, module) => {
        recordedModules.push(module);
        return false;
      };

      const report = await runMutationTesting({rootDir, outDir, patchText, testRunner});
      assert.deepEqual(report, {
        status: 'ok',
        tested: 0,
        killed: 0,
        survived: 0,
        capped: false,
        survivors: [],
      });
      assert.lengthOf(recordedModules, 1);
      assert.include(recordedModules[0].source, 'return a && b;');
    });

    it('stops after maxMutants and sets capped', async () => {
      const {rootDir, outDir, patchText} = await createWorkspace({
        foundationTests: ['core/sdk/Budget.test.js'],
        sources: {
          'front_end/core/sdk/Budget.ts': [
            'export function check(a: boolean, b: boolean, c: boolean, d: boolean): boolean {',
            '  const x = a && b;',
            '  const y = c && d;',
            '  return x;',
            '}',
          ],
        },
      });

      let runnerCalls = 0;
      const testRunner: MutationTestRunner = async () => {
        runnerCalls++;
        return runnerCalls === 1;
      };

      const report = await runMutationTesting({rootDir, outDir, patchText, maxMutants: 2, testRunner});
      assert.deepEqual(report, {
        status: 'ok',
        tested: 2,
        killed: 2,
        survived: 0,
        capped: true,
        survivors: [],
      });
      assert.strictEqual(runnerCalls, 3);
    });

    it('skips mutants with transpilation diagnostics without consuming maxMutants', async () => {
      const {rootDir, outDir, patchText} = await createWorkspace({
        foundationTests: ['core/sdk/InvalidSyntax.test.js'],
        sources: {
          'front_end/core/sdk/InvalidSyntax.ts': [
            'declare const cond: boolean;',
            'declare function fallback(): void;',
            'cond ? function() {} : fallback();',
          ],
        },
      });

      const recordedSources: string[] = [];
      const testRunner: MutationTestRunner = async (_testFiles, module) => {
        recordedSources.push(module.source);
        return recordedSources.length === 1;
      };

      const report = await runMutationTesting({rootDir, outDir, patchText, maxMutants: 1, testRunner});
      assert.deepEqual(report, {
        status: 'ok',
        tested: 1,
        killed: 1,
        survived: 0,
        capped: false,
        survivors: [],
      });
      assert.lengthOf(recordedSources, 2);
      assert.include(recordedSources[1], 'fallback();');
    });

    it('includes untracked production files and untracked same-directory foundation tests', async function() {
      if (!GIT_AVAILABLE) {
        this.skip();
      }
      const rootDir = await initGitRepo();
      const outDir = path.join(rootDir, 'out', 'Default');
      await writeFile(outDir, 'args.gn', 'devtools_bundle = false\n');
      await writeFile(outDir, 'gen/front_end/foundation_tests.txt', 'core/sdk/Sibling.test.js\n');
      await writeFile(
          rootDir,
          'front_end/core/sdk/NewFeature.ts',
          ['export function both(a: boolean, b: boolean): boolean {', '  return a && b;', '}', ''].join('\n'),
      );
      await writeFile(outDir, 'gen/front_end/core/sdk/NewFeature.js', 'export {};\n');
      await writeFile(rootDir, 'front_end/core/sdk/Sibling.test.ts', 'export {};\n');

      const seenTestLists: Array<readonly string[]> = [];
      const testRunner: MutationTestRunner = async testFiles => {
        seenTestLists.push([...testFiles]);
        return seenTestLists.length === 1;
      };

      const report = await runMutationTesting({rootDir, outDir, testRunner});
      assert.deepEqual(report, {
        status: 'ok',
        tested: 3,
        killed: 3,
        survived: 0,
        capped: false,
        survivors: [],
      });
      assert.lengthOf(seenTestLists, 4);
      assert.deepEqual(seenTestLists[0], ['front_end/core/sdk/Sibling.test.ts']);
    });

    it('injects mutated modules through load_hook.mjs without modifying compiled gen files on disk', async () => {
      const {rootDir, outDir, patchText} = await createWorkspace({
        foundationTests: ['core/sdk/Foo.test.js'],
        sources: {
          'front_end/core/sdk/Foo.ts': [
            'export function both(a: boolean, b: boolean): boolean {',
            '  return a && b;',
            '}',
          ],
        },
      });
      // Write a stale on-disk module that throws to verify both baseline and mutant runs
      // load transpiled working-tree source through load_hook.mjs without touching disk.
      const compiledModuleSource = 'export function both() {\n  throw new Error(\'stale build\');\n}\n';
      const compiledModulePath = await writeFile(outDir, 'gen/front_end/core/sdk/Foo.js', compiledModuleSource);
      await writeFile(rootDir, 'package.json', '{"type": "module"}\n');
      await writeFile(rootDir, 'scripts/node_modules_hook.mjs', 'export {};\n');
      await writeFile(
          outDir,
          'gen/test/unit/run-mocha.js',
          [
            'if (!process.argv.includes(\'--bail\') || !process.argv.includes(\'--timeout=2000\')) {',
            '  process.exit(2);',
            '}',
            'if (process.env.LUCI_CONTEXT !== undefined) {',
            '  process.exit(3);',
            '}',
            'const {both} = await import(\'../../front_end/core/sdk/Foo.js\');',
            'const ok = both(true, false) === false && both(true, true) === true;',
            'process.exit(ok ? 0 : 1);',
            '',
          ].join('\n'),
      );

      const previousLuciContext = process.env['LUCI_CONTEXT'];
      process.env['LUCI_CONTEXT'] = 'dummy-luci-context';
      try {
        const report = await runMutationTesting({rootDir, outDir, patchText});
        assert.strictEqual(report.status, 'ok');
        if (report.status === 'ok') {
          assert.strictEqual(report.tested, 3);
          assert.strictEqual(report.killed, 2);
          assert.strictEqual(report.survived, 1);
          assert.isFalse(report.capped);
          assert.lengthOf(report.survivors, 1);
          assert.strictEqual(report.survivors[0].replacement, 'b');
        }
      } finally {
        if (previousLuciContext === undefined) {
          delete process.env['LUCI_CONTEXT'];
        } else {
          process.env['LUCI_CONTEXT'] = previousLuciContext;
        }
      }

      const diskBytes = await fs.promises.readFile(compiledModulePath, 'utf-8');
      assert.strictEqual(diskBytes, compiledModuleSource);
    });
  });

  describe('cli --mutate', () => {
    it('fails open with exit 0 and mutation-skipped warning when build is bundled', async () => {
      const rootDir = await createTempDir();
      await writeFile(rootDir, 'front_end/BUILD.gn', MINIMAL_BUILD_GN);
      await writeFile(rootDir, 'out/Default/args.gn', 'devtools_bundle = true\n');

      const parsed = await runCliJson(['--root', rootDir, '--mutate']);
      assert.isTrue(parsed.ok);
      assert.deepEqual(parsed.findings, []);
      assert.strictEqual(parsed.mutation?.status, 'skipped');
      const skippedWarning = parsed.warnings.find(warning => warning.code === 'mutation-skipped');
      assert.isDefined(skippedWarning);
      assert.strictEqual(skippedWarning.file, 'out/Default');
      assert.include(skippedWarning.message, 'devtools_bundle = false');
      assert.strictEqual(skippedWarning.reference, 'scripts/verify_cl/README.md#mutate');
    });

    it('fails open with exit 0 and mutation-error warning when git fails in a non-git directory', async () => {
      const rootDir = await createTempDir();
      await writeFile(rootDir, 'front_end/BUILD.gn', MINIMAL_BUILD_GN);
      await writeFile(rootDir, 'out/Default/args.gn', 'devtools_bundle = false\n');
      await writeFile(rootDir, 'out/Default/gen/front_end/foundation_tests.txt', 'core/sdk/Foo.test.js\n');
      await writeFile(rootDir, 'out/Default/gen/test/unit/run-mocha.js', 'export {};\n');

      const parsed = await runCliJson(['--root', rootDir, '--mutate']);
      assert.isTrue(parsed.ok);
      assert.deepEqual(parsed.findings, []);
      assert.isUndefined(parsed.mutation);
      const errorWarning = parsed.warnings.find(warning => warning.code === 'mutation-error');
      assert.isDefined(errorWarning);
      assert.strictEqual(errorWarning.file, 'out/Default');
      assert.include(errorWarning.message, 'git');
      assert.strictEqual(errorWarning.reference, 'scripts/verify_cl/README.md#mutate');
    });

    it('renders human-readable survivors and honors DEVTOOLS_TARGET', async function() {
      if (!GIT_AVAILABLE) {
        this.skip();
      }
      const rootDir = await initGitRepo();
      const outDir = path.join(rootDir, 'out', 'CustomTarget');
      await writeFile(rootDir, 'package.json', '{"type": "module"}\n');
      await writeFile(rootDir, 'front_end/BUILD.gn', MINIMAL_BUILD_GN);
      await writeFile(rootDir, 'scripts/node_modules_hook.mjs', 'export {};\n');
      await writeFile(outDir, 'args.gn', 'devtools_bundle = false\n');
      await writeFile(outDir, 'gen/front_end/foundation_tests.txt', 'core/sdk/Foo.test.js\n');
      await writeFile(outDir, 'gen/front_end/core/sdk/Foo.js', 'export {};\n');
      await writeFile(
          rootDir,
          'front_end/core/sdk/Foo.ts',
          [
            'let ran = false;',
            'let note = \'\';',
            'export function both(a: boolean, b: boolean): boolean {',
            '  ran = true;',
            '  note = [',
            '    \'very_long_side_effect_segment_one_that_wraps_across_multiple_lines\',',
            '    \'very_long_side_effect_segment_two_that_exceeds_the_cli_display_cap\',',
            '  ].join(\'\');',
            '  return a &&',
            '      b;',
            '}',
            '',
          ].join('\n'),
      );
      await writeFile(
          outDir,
          'gen/test/unit/run-mocha.js',
          [
            'const {both} = await import(\'../../front_end/core/sdk/Foo.js\');',
            'const ok = both(true, false) === false && both(true, true) === true;',
            'process.exit(ok ? 0 : 1);',
            '',
          ].join('\n'),
      );

      const stdout = await runCli(['--root', rootDir, '--mutate'], {DEVTOOLS_TARGET: 'CustomTarget'});
      assert.include(stdout, 'verify-cl: PASS (0 errors)');
      assert.include(stdout, '  Mutation: 2/5 killed');
      assert.include(stdout, '    front_end/core/sdk/Foo.ts:4 — Remove expression statement (ran = true;)\n');
      assert.include(
          stdout,
          '    front_end/core/sdk/Foo.ts:5 — Remove expression statement ' +
              '(note = [ \'very_long_side_effect_segment_one_that_wraps_across_multiple_lines\', \'very_long_side_ef...)\n',
      );
      assert.include(stdout, '    front_end/core/sdk/Foo.ts:9 — Replace "&&" with right operand (a && b => b)');
    });
  });
});

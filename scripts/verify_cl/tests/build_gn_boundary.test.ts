// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, describe, it} from 'mocha';
import {execFile} from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import {promisify} from 'node:util';

import {
  type BuildGnDiff,
  checkBuildGnBoundary,
  type GitRunner,
} from '../checks/build_gn_boundary.ts';

const execFileAsync = promisify(execFile);
const CLI_PATH = path.resolve(import.meta.dirname, '../cli.ts');

function gnTarget(template: string, name: string, attrs: Record<string, string[]|boolean> = {}): string {
  const lines = Object.entries(attrs).map(([key, value]) => {
    if (typeof value === 'boolean') {
      return `  ${key} = ${value}`;
    }
    return `  ${key} = [ ${value.map(item => `"${item}"`).join(', ')} ]`;
  });
  return `${template}("${name}") {\n${lines.join('\n')}\n}\n`;
}

function targetDiff(
    filePath: string,
    template: string,
    name: string,
    baseAttrs: Record<string, string[]|boolean>,
    headAttrs: Record<string, string[]|boolean>,
    ): BuildGnDiff {
  return {
    path: filePath,
    baseContent: gnTarget(template, name, baseAttrs),
    headContent: gnTarget(template, name, headAttrs),
  };
}

describe('checkBuildGnBoundary', () => {
  const tempDirs: string[] = [];

  async function writeFiles(rootDir: string, files: Record<string, string>): Promise<void> {
    await Promise.all(Object.entries(files).map(async ([relPath, content]) => {
      const absPath = path.join(rootDir, relPath);
      await fs.promises.mkdir(path.dirname(absPath), {recursive: true});
      await fs.promises.writeFile(absPath, content, 'utf-8');
    }));
  }

  async function createTempDir(files: Record<string, string> = {}): Promise<string> {
    const rootDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'verify-cl-boundary-test-'));
    tempDirs.push(rootDir);
    await writeFiles(rootDir, files);
    return rootDir;
  }

  async function runDiffs(diffs: readonly BuildGnDiff[]) {
    return await checkBuildGnBoundary(import.meta.dirname, {diffs});
  }

  afterEach(async () => {
    await Promise.all(tempDirs.splice(0).map(dir => fs.promises.rm(dir, {recursive: true, force: true})));
  });

  it('warns on cross-panel dep and ignores panels/common, panels/utils, and intra-panel subdirs', async () => {
    const warnings = await runDiffs([
      targetDiff('front_end/panels/application/BUILD.gn', 'devtools_ui_module', 'application', {deps: []},
                 {deps: ['../console:bundle']}),
      targetDiff('front_end/panels/security/BUILD.gn', 'devtools_ui_module', 'security', {deps: []},
                 {deps: ['../common:bundle', '../utils:bundle']}),
      targetDiff('front_end/panels/timeline/components/BUILD.gn', 'devtools_ui_module', 'components', {deps: []},
                 {deps: ['..:bundle']}),
    ]);

    assert.lengthOf(warnings, 1);
    assert.strictEqual(warnings[0].code, 'build-gn-boundary-dep');
    assert.strictEqual(warnings[0].file, 'front_end/panels/application/BUILD.gn');
    assert.include(warnings[0].message, '//front_end/panels/console:bundle');
    assert.include(warnings[0].message, 'cross-panel dependency');
  });

  it('warns on cross-directory non-entrypoint targets and ignores bundle, meta, generated, Images, third_party, and same-directory targets',
     async () => {
       const warnings = await runDiffs([
         targetDiff('front_end/panels/timeline/BUILD.gn', 'devtools_ui_module', 'timeline', {deps: []}, {
           deps: [
             ':css_files',
             '../../Images:Images',
             '../../Images:optimize_images',
             '../../generated',
             '../../generated:aria_properties',
             '../../generated:deprecation',
             '../../generated:inspector_backend_metadata',
             '../../generated:supported_css_properties',
             '../../models/stack_trace:impl',
             '../../models/workspace:workspace',
             '../../third_party/lit:lit',
             '../../ui/legacy/components/utils:css_files',
           ],
         }),
         targetDiff('front_end/entrypoints/devtools_app/BUILD.gn', 'devtools_entrypoint', 'devtools_app', {deps: []},
                    {deps: ['../../panels/console:meta']}),
       ]);

       assert.lengthOf(warnings, 3);
       assert.strictEqual(warnings[0].code, 'build-gn-boundary-dep');
       assert.include(warnings[0].message, '//front_end/models/stack_trace:impl');
       assert.strictEqual(warnings[1].code, 'build-gn-boundary-dep');
       assert.include(warnings[1].message, '//front_end/models/workspace:workspace');
       assert.strictEqual(warnings[2].code, 'build-gn-boundary-dep');
       assert.include(warnings[2].message, '//front_end/ui/legacy/components/utils:css_files');
     });

  it('ignores testonly targets, out-of-scope BUILD.gn files before parsing, sources-only edits, data_deps, and dep removals',
     async () => {
       const warnings = await runDiffs([
         {
           path: 'front_end/panels/a/BUILD.gn',
           baseContent: gnTarget('devtools_ui_module', 'a', {sources: ['A.ts'], deps: ['../b:bundle'], data_deps: []}) +
               gnTarget('devtools_ui_module', 'unittests', {testonly: true, ts_deps: []}),
           headContent: gnTarget('devtools_ui_module', 'a',
                                 {sources: ['A.ts', 'AExtra.ts'], deps: [], data_deps: ['../c:bundle']}) +
               gnTarget('devtools_ui_module', 'unittests', {testonly: true, ts_deps: ['../c:bundle']}),
         },
         targetDiff('BUILD.gn', 'group', 'devtools_frontend_resources', {public_deps: []},
                    {public_deps: ['inspector_overlay:build_inspector_overlay']}),
         targetDiff('front_end/BUILD.gn', 'group', 'front_end', {public_deps: []},
                    {public_deps: ['entrypoints/devtools_app:entrypoint']}),
         targetDiff('scripts/tools/BUILD.gn', 'ts_library', 'tools', {deps: []},
                    {deps: ['../gn_deps_verifier:gn_deps_verifier']}),
         targetDiff('front_end/testing/BUILD.gn', 'devtools_foundation_module', 'shuffle', {deps: []},
                    {deps: ['../models/demo:demo']}),
         {
           path: 'front_end/models/demo/tests/fixtures/BUILD.gn',
           baseContent: null,
           headContent: 'not valid gn syntax {{{',
         },
       ]);
       assert.deepEqual(warnings, []);
     });

  it('skips silently when git cannot resolve a merge base', async () => {
    const rootDir = await createTempDir({
      'front_end/panels/application/BUILD.gn':
          gnTarget('devtools_ui_module', 'application', {deps: ['../console:bundle']}),
    });
    const runGit: GitRunner = async () => null;
    assert.deepEqual(await checkBuildGnBoundary(rootDir, {runGit}), []);
  });

  it('loads modified and untracked BUILD.gn files with origin/main fallback and ignores unchanged files', async () => {
    const rootDir = await createTempDir({
      'front_end/panels/application/BUILD.gn':
          gnTarget('devtools_ui_module', 'application', {deps: ['../console:bundle']}),
      'front_end/panels/untracked/BUILD.gn': gnTarget('devtools_ui_module', 'untracked', {deps: ['../console:bundle']}),
      'front_end/panels/unchanged/BUILD.gn': gnTarget('devtools_ui_module', 'unchanged', {deps: ['../console:bundle']}),
    });

    const recordedCalls: Array<readonly string[]> = [];
    const runGit: GitRunner = async (_cwd, args) => {
      recordedCalls.push(args);
      if (args[0] === 'merge-base' && args[2] === '@{upstream}') {
        return null;
      }
      if (args[0] === 'merge-base' && args[2] === 'origin/main') {
        return 'abc123\n';
      }
      if (args[0] === 'diff') {
        return 'front_end/panels/application/BUILD.gn\0';
      }
      if (args[0] === 'ls-files') {
        return 'front_end/panels/untracked/BUILD.gn\0';
      }
      if (args[0] === 'show' && args[1] === 'abc123:./front_end/panels/application/BUILD.gn') {
        return gnTarget('devtools_ui_module', 'application', {deps: []});
      }
      return null;
    };

    const warnings = await checkBuildGnBoundary(rootDir, {runGit});

    assert.lengthOf(warnings, 2);
    assert.strictEqual(warnings[0].code, 'build-gn-boundary-dep');
    assert.strictEqual(warnings[0].file, 'front_end/panels/application/BUILD.gn');
    assert.strictEqual(warnings[1].code, 'build-gn-boundary-dep');
    assert.strictEqual(warnings[1].file, 'front_end/panels/untracked/BUILD.gn');
    assert.deepEqual(recordedCalls[0], ['merge-base', 'HEAD', '@{upstream}']);
    assert.deepEqual(recordedCalls[1], ['merge-base', 'HEAD', 'origin/main']);
    assert.deepEqual(
        recordedCalls[2],
        ['diff', '--relative', '--name-only', '-z', '--diff-filter=ACMR', 'abc123', '--', 'BUILD.gn', '*/BUILD.gn'],
    );
    assert.deepEqual(
        recordedCalls[3],
        ['ls-files', '--others', '--exclude-standard', '-z', '--', 'BUILD.gn', '*/BUILD.gn'],
    );
  });

  describe('cli', () => {
    it('reports build-gn-boundary warnings and skips visual-coverage with --only=build-gn-boundary', async () => {
      const rootDir = await createTempDir({
        'front_end/ui/x/x.css': '.a {\n  gap: 4px;\n}\n',
        'front_end/ui/x/X.test.ts': '',
      });
      const diffsPath = path.join(rootDir, 'diffs.json');
      const diffs: BuildGnDiff[] = [
        targetDiff(
            'front_end/panels/application/BUILD.gn',
            'devtools_ui_module',
            'application',
            {deps: []},
            {deps: ['../console:bundle']},
            ),
      ];
      const visualDiffPath = path.join(rootDir, 'visual.diff');
      const visualDiff = [
        '--- a/front_end/ui/x/x.css',
        '+++ b/front_end/ui/x/x.css',
        '@@ -2,1 +2,1 @@',
        '-  gap: 2px;',
        '+  gap: 4px;',
        '',
      ].join('\n');
      await Promise.all([
        fs.promises.writeFile(diffsPath, JSON.stringify(diffs), 'utf-8'),
        fs.promises.writeFile(visualDiffPath, visualDiff, 'utf-8'),
      ]);

      const {stdout} = await execFileAsync(
          process.execPath,
          [
            CLI_PATH,
            '--root',
            rootDir,
            '--json',
            '--only=build-gn-boundary',
            `--build-gn-boundary-diffs=${diffsPath}`,
            `--visual-coverage-diff=${visualDiffPath}`,
          ],
          {encoding: 'utf-8'},
      );
      const parsed = JSON.parse(stdout) as {
        ok: boolean,
        findings: unknown[],
        warnings: Array<{code: string, file: string, message: string}>,
      };
      assert.isTrue(parsed.ok);
      assert.isEmpty(parsed.findings);
      assert.deepEqual(parsed.warnings.map(warning => warning.code), ['build-gn-boundary-dep']);
      assert.strictEqual(parsed.warnings[0].file, 'front_end/panels/application/BUILD.gn');
    });

    it('rejects malformed --build-gn-boundary-diffs payloads', async () => {
      const rootDir = await createTempDir({'diffs.json': JSON.stringify([{path: 'front_end/panels/a/BUILD.gn'}])});
      const diffsPath = path.join(rootDir, 'diffs.json');
      try {
        await execFileAsync(
            process.execPath,
            [CLI_PATH, '--root', rootDir, '--only=build-gn-boundary', `--build-gn-boundary-diffs=${diffsPath}`],
            {encoding: 'utf-8'},
        );
        assert.fail('expected exit code 2');
      } catch (error) {
        const {code, stderr} = error as {code: number, stderr: string};
        assert.strictEqual(code, 2);
        assert.include(stderr, 'Invalid --build-gn-boundary-diffs payload');
      }
    });

    it('rejects repeated --only flags', async () => {
      try {
        await execFileAsync(
            process.execPath,
            [CLI_PATH, '--only=build-gn-boundary', '--only=visual-coverage'],
            {encoding: 'utf-8'},
        );
        assert.fail('expected exit code 2');
      } catch (error) {
        const {code, stderr} = error as {code: number, stderr: string};
        assert.strictEqual(code, 2);
        assert.include(stderr, '--only may only be specified once');
      }
    });
  });
});

// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, describe, it} from 'mocha';
import {rejects} from 'node:assert/strict';
import {execFile, spawnSync} from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import {promisify} from 'node:util';

import {
  analyzeDiffCoverage,
  extractAddedSourceLinesFromPatch,
  hasNoExecutableStatements,
  isInstrumentableProductionFile,
} from '../checks/diff_coverage.ts';

const execFileAsync = promisify(execFile);

function isGitAvailable(): boolean {
  const result = spawnSync('git', ['--version'], {stdio: 'ignore'});
  return !result.error && result.status === 0;
}

const GIT_AVAILABLE = isGitAvailable();
const CLI_PATH = path.resolve(import.meta.dirname, '../cli.ts');
const BASE_TIME_MS = 1_700_000_000_000;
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

function runCli(
    args: readonly string[],
    envOverrides?: Record<string, string>,
    ): Promise<{exitCode: number, stdout: string, stderr: string}> {
  const env = {...process.env, DEVTOOLS_TARGET: '', ...envOverrides};
  return new Promise((resolve, reject) => {
    execFile(process.execPath, [CLI_PATH, ...args], {encoding: 'utf-8', env}, (error, stdout, stderr) => {
      if (!error) {
        resolve({exitCode: 0, stdout, stderr});
        return;
      }
      if (typeof error.code === 'number') {
        resolve({exitCode: error.code, stdout, stderr});
        return;
      }
      reject(error);
    });
  });
}

async function setMtime(filePath: string, timeMs: number): Promise<void> {
  const time = new Date(timeMs);
  await fs.promises.utimes(filePath, time, time);
}

describe('diff_coverage', () => {
  const tempDirs: string[] = [];

  async function createTempDir(): Promise<string> {
    const dir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'verify-cl-diff-coverage-'));
    const realDir = await fs.promises.realpath(dir);
    tempDirs.push(realDir);
    return realDir;
  }

  async function writeFile(rootDir: string, relPath: string, content: string): Promise<string> {
    const absPath = path.join(rootDir, relPath);
    await fs.promises.mkdir(path.dirname(absPath), {recursive: true});
    await fs.promises.writeFile(absPath, content, 'utf-8');
    return absPath;
  }

  async function runGit(cwd: string, args: string[]): Promise<void> {
    await execFileAsync('git', args, {cwd, encoding: 'utf-8'});
  }

  async function initGitRepo(): Promise<string> {
    const rootDir = await createTempDir();
    await runGit(rootDir, ['init']);
    await runGit(rootDir, ['config', 'user.name', 'Test User']);
    await runGit(rootDir, ['config', 'user.email', 'test@example.com']);
    return rootDir;
  }

  afterEach(async () => {
    await Promise.all(tempDirs.splice(0).map(dir => fs.promises.rm(dir, {recursive: true, force: true})));
  });

  describe('isInstrumentableProductionFile', () => {
    it('accepts production front_end, i18n, and inspector_overlay files', () => {
      assert.isTrue(isInstrumentableProductionFile('front_end/panels/elements/ElementsPanel.ts'));
      assert.isTrue(isInstrumentableProductionFile('front_end/core/common/Color.js'));
      assert.isTrue(isInstrumentableProductionFile('front_end/entrypoints/main/MainImpl.mjs'));
      assert.isTrue(isInstrumentableProductionFile('front_end/third_party/i18n/i18n-impl.ts'));
      assert.isTrue(isInstrumentableProductionFile('inspector_overlay/tool_highlight.ts'));
      assert.isTrue(isInstrumentableProductionFile('front_end\\panels\\elements\\ElementsPanel.ts'));
    });

    it('rejects third_party, test, testing, generated, fixtures, .css.js, and .d.ts files', () => {
      assert.isFalse(isInstrumentableProductionFile('front_end/third_party/lit/lit.ts'));
      assert.isFalse(isInstrumentableProductionFile('front_end/panels/elements/ElementsPanel.test.ts'));
      assert.isFalse(isInstrumentableProductionFile('front_end/models/trace/Trace.test.api.ts'));
      assert.isFalse(isInstrumentableProductionFile('front_end/panels/elements/Legacy.test.js'));
      assert.isFalse(isInstrumentableProductionFile('front_end/testing/EnvironmentHelpers.ts'));
      assert.isFalse(isInstrumentableProductionFile('front_end/panels/recorder/testing/RecorderHelpers.ts'));
      assert.isFalse(isInstrumentableProductionFile('inspector_overlay/testing/Helper.ts'));
      assert.isFalse(isInstrumentableProductionFile('front_end/generated/protocol.ts'));
      assert.isFalse(isInstrumentableProductionFile('front_end/panels/elements/fixtures/Sample.ts'));
      assert.isFalse(isInstrumentableProductionFile('front_end/panels/elements/elementsPanel.css.js'));
      assert.isFalse(isInstrumentableProductionFile('front_end/panels/elements/ElementsPanel.d.ts'));
      assert.isFalse(isInstrumentableProductionFile('front_end/panels/elements/elementsPanel.css'));
      assert.isFalse(isInstrumentableProductionFile('scripts/verify_cl/checks/diff_coverage.ts'));
    });

    it('rejects legacy_test_runner, docs, meta, and VE/UMA registry files', () => {
      assert.isFalse(
          isInstrumentableProductionFile('front_end/legacy_test_runner/console_test_runner/console_test_runner.js'));
      assert.isFalse(isInstrumentableProductionFile('front_end/ui/kit/expandable_section/ExpandableSection.docs.ts'));
      assert.isFalse(isInstrumentableProductionFile('front_end/panels/network/network-meta.ts'));
      assert.isFalse(isInstrumentableProductionFile('front_end/ui/visual_logging/KnownContextValues.ts'));
      assert.isFalse(isInstrumentableProductionFile('front_end/core/host/UserMetricsEnums.ts'));
    });
  });

  describe('hasNoExecutableStatements', () => {
    it('returns true for barrel re-exports, type-only files, and ambient declarations', () => {
      const barrelSource = [
        '// Copyright 2026 The Chromium Authors',
        'import \'./SDKModel.js\';',
        'import * as A from \'./A.js\';',
        'import styles from \'./styles.css.js\';',
        'import type {X} from \'./X.js\';',
        'export {',
        '  A,',
        '  styles,',
        '};',
        'export * from \'./B.js\';',
        'export * as Ns from \'./Ns.js\';',
        'export type {X} from \'./X.js\';',
        '',
      ].join('\n');
      const typesOnlySource = [
        'import type {PromptFact} from \'./AiAgent.js\';',
        'export type SkillName = \'styling\'|\'network\';',
        'export interface Skill { name: SkillName; facts?: readonly PromptFact[]; }',
        'declare global { interface Window { devTools?: boolean; } }',
        '',
      ].join('\n');
      assert.isTrue(hasNoExecutableStatements('kit.ts', barrelSource));
      assert.isTrue(hasNoExecutableStatements('Skill.ts', typesOnlySource));
    });

    it('returns false for runtime declarations', () => {
      assert.isFalse(hasNoExecutableStatements('a.ts', 'export const x = 1;\n'));
      assert.isFalse(hasNoExecutableStatements('a.ts', 'export enum Kind { A = 1 }\n'));
      assert.isFalse(hasNoExecutableStatements('a.ts', 'export default foo;\n'));
      assert.isFalse(hasNoExecutableStatements('a.ts', 'import B = A.B;\n'));
    });
  });

  describe('extractAddedSourceLinesFromPatch', () => {
    it('extracts added lines across multi-hunk and -U3 diffs with no-newline markers', () => {
      const diff = [
        'diff --git a/front_end/panels/demo/Demo.ts b/front_end/panels/demo/Demo.ts',
        '--- a/front_end/panels/demo/Demo.ts',
        '+++ b/front_end/panels/demo/Demo.ts',
        '@@ -1,4 +1,5 @@',
        ' line1',
        '-old2',
        '+new2a',
        '+new2b',
        ' line3',
        ' line4',
        '@@ -10,2 +11,3 @@',
        ' line10',
        '-old11',
        '\\ No newline at end of file',
        '+new11',
        '+new12',
        '\\ No newline at end of file',
        'diff --git a/././front_end/core/foo.ts b/././front_end/core/foo.ts',
        '--- a/././front_end/core/foo.ts',
        '+++ b/././front_end/core/foo.ts',
        '@@ -1,0 +1,1 @@',
        '+export const x = 1;',
        '',
      ].join('\n');

      const result = extractAddedSourceLinesFromPatch(diff);
      assert.deepEqual(Array.from(result.keys()), ['front_end/panels/demo/Demo.ts', 'front_end/core/foo.ts']);
      assert.deepEqual(Array.from(result.get('front_end/panels/demo/Demo.ts') ?? []), [2, 3, 12, 13]);
      assert.deepEqual(Array.from(result.get('front_end/core/foo.ts') ?? []), [1]);
    });

    it('skips deleted, binary, and deletion-only files and follows renames', () => {
      const diff = [
        'diff --git a/front_end/deleted.ts b/front_end/deleted.ts',
        'deleted file mode 100644',
        '--- a/front_end/deleted.ts',
        '+++ /dev/null',
        '@@ -1,2 +0,0 @@',
        '-const a = 1;',
        '-const b = 2;',
        'diff --git a/front_end/icon.png b/front_end/icon.png',
        'Binary files a/front_end/icon.png and b/front_end/icon.png differ',
        'diff --git a/front_end/shrink.ts b/front_end/shrink.ts',
        '--- a/front_end/shrink.ts',
        '+++ b/front_end/shrink.ts',
        '@@ -2,1 +2,0 @@',
        '-const removed = true;',
        'diff --git a/front_end/old.ts b/front_end/renamed.ts',
        'rename from front_end/old.ts',
        'rename to front_end/renamed.ts',
        '--- a/front_end/old.ts',
        '+++ b/front_end/renamed.ts',
        '@@ -3,0 +4,2 @@',
        '+const added1 = 1;',
        '+const added2 = 2;',
        '',
      ].join('\n');

      const result = extractAddedSourceLinesFromPatch(diff);
      assert.deepEqual(Array.from(result.keys()), ['front_end/renamed.ts']);
      assert.deepEqual(Array.from(result.get('front_end/renamed.ts') ?? []), [4, 5]);
    });
  });

  describe('analyzeDiffCoverage', () => {
    it('computes strict min-hit diff lines and whole-file coverage while ignoring non-executable and null lines',
       async () => {
         const rootDir = await createTempDir();
         const filePath = path.join(rootDir, 'front_end/panels/demo/Demo.ts');
         const coverageFile = await writeFile(
             rootDir,
             'coverage-final.json',
             JSON.stringify({
               [filePath]: {
                 statementMap: {
                   0: {start: {line: 2, column: 0}, end: {line: 2, column: 10}},
                   1: {start: {line: 3, column: 0}, end: {line: 3, column: 10}},
                   2: {start: {line: 3, column: 12}, end: {line: 3, column: 20}},
                   3: {start: {line: null, column: 0}, end: {line: null, column: 0}},
                   4: {start: {line: 5, column: 0}, end: {line: 5, column: 10}},
                   5: {start: {line: 10, column: 0}, end: {line: 10, column: 10}},
                 },
                 s: {
                   0: 3,
                   1: 2,
                   2: 0,
                   3: 0,
                   4: 0,
                   5: 5,
                 },
               },
             }),
         );
         const diffFile = await writeFile(
             rootDir,
             'patch.diff',
             [
               'diff --git a/front_end/panels/demo/Demo.ts b/front_end/panels/demo/Demo.ts',
               '--- a/front_end/panels/demo/Demo.ts',
               '+++ b/front_end/panels/demo/Demo.ts',
               '@@ -0,0 +1,5 @@',
               '+// Comment line.',
               '+const a = 1;',
               '+const b = cond ? foo() : bar();',
               '+type Unused = string;',
               '+const c = 3;',
               '',
             ].join('\n'),
         );

         const report = await analyzeDiffCoverage({rootDir, coverageFile, diffFile});
         assert.deepEqual(report, {
           coverageFile,
           stale: false,
           summary: {
             touchedFiles: 1,
             notImportedFiles: 0,
             diffLines: {covered: 1, total: 3, pct: 33.3},
           },
           files: [
             {
               file: 'front_end/panels/demo/Demo.ts',
               status: 'imported',
               addedSourceLines: 5,
               diffLines: {covered: 1, total: 3, pct: 33.3},
               uncoveredLines: [3, 5],
               fileLines: {covered: 2, total: 4, pct: 50},
             },
           ],
         });
       });

    it('does not mask an uncovered inner statement with an outer compound block span', async () => {
      const rootDir = await createTempDir();
      const filePath = path.join(rootDir, 'front_end/panels/demo/Branch.ts');
      const coverageFile = await writeFile(
          rootDir,
          'coverage-final.json',
          JSON.stringify({
            [filePath]: {
              statementMap: {
                0: {start: {line: 4, column: 0}, end: {line: 8, column: 1}},
                1: {start: {line: 5, column: 2}, end: {line: 5, column: 15}},
              },
              s: {
                0: 5,
                1: 0,
              },
            },
          }),
      );
      const diffFile = await writeFile(
          rootDir,
          'patch.diff',
          [
            'diff --git a/front_end/panels/demo/Branch.ts b/front_end/panels/demo/Branch.ts',
            '--- a/front_end/panels/demo/Branch.ts',
            '+++ b/front_end/panels/demo/Branch.ts',
            '@@ -5,0 +5,1 @@',
            '+  return fallback();',
            '',
          ].join('\n'),
      );

      const report = await analyzeDiffCoverage({rootDir, coverageFile, diffFile});
      assert.lengthOf(report.files, 1);
      assert.deepEqual(report.files[0].diffLines, {covered: 0, total: 1, pct: 0});
      assert.deepEqual(report.files[0].uncoveredLines, [5]);
    });

    it('marks an unimported production file as not_imported', async () => {
      const rootDir = await createTempDir();
      const coverageFile = await writeFile(rootDir, 'coverage-final.json', JSON.stringify({}));
      const diffFile = await writeFile(
          rootDir,
          'patch.diff',
          [
            'diff --git a/front_end/panels/demo/Unimported.ts b/front_end/panels/demo/Unimported.ts',
            '--- /dev/null',
            '+++ b/front_end/panels/demo/Unimported.ts',
            '@@ -0,0 +1,2 @@',
            '+export function unused(): number {',
            '+  return 1;',
            'diff --git a/front_end/panels/demo/Unimported.test.ts b/front_end/panels/demo/Unimported.test.ts',
            '--- /dev/null',
            '+++ b/front_end/panels/demo/Unimported.test.ts',
            '@@ -0,0 +1,1 @@',
            '+export {};',
            '',
          ].join('\n'),
      );

      const report = await analyzeDiffCoverage({rootDir, coverageFile, diffFile});
      assert.deepEqual(report, {
        coverageFile,
        stale: false,
        summary: {
          touchedFiles: 1,
          notImportedFiles: 1,
          diffLines: {covered: 0, total: 0, pct: null},
        },
        files: [
          {
            file: 'front_end/panels/demo/Unimported.ts',
            status: 'not_imported',
            addedSourceLines: 2,
            diffLines: {covered: 0, total: 0, pct: null},
            uncoveredLines: [],
            fileLines: null,
          },
        ],
      });
    });

    it('omits unimported barrel and type-only files on disk while keeping unimported runtime files', async () => {
      const rootDir = await createTempDir();
      await writeFile(
          rootDir,
          'front_end/ui/kit/kit.ts',
          [
            '// Copyright 2026 The Chromium Authors',
            'export * from \'./Button.js\';',
            '',
          ].join('\n'),
      );
      await writeFile(
          rootDir,
          'front_end/models/ai_assistance/skills/Skill.ts',
          'export interface Skill { name: string; }\n',
      );
      await writeFile(
          rootDir,
          'front_end/panels/demo/Unimported.ts',
          'export const unused = 1;\n',
      );
      const coverageFile = await writeFile(rootDir, 'coverage-final.json', JSON.stringify({}));
      const diffFile = await writeFile(
          rootDir,
          'patch.diff',
          [
            'diff --git a/front_end/ui/kit/kit.ts b/front_end/ui/kit/kit.ts',
            '--- /dev/null',
            '+++ b/front_end/ui/kit/kit.ts',
            '@@ -0,0 +1,2 @@',
            '+// Copyright 2026 The Chromium Authors',
            '+export * from \'./Button.js\';',
            'diff --git a/front_end/models/ai_assistance/skills/Skill.ts b/front_end/models/ai_assistance/skills/Skill.ts',
            '--- /dev/null',
            '+++ b/front_end/models/ai_assistance/skills/Skill.ts',
            '@@ -0,0 +1,1 @@',
            '+export interface Skill { name: string; }',
            'diff --git a/front_end/panels/demo/Unimported.ts b/front_end/panels/demo/Unimported.ts',
            '--- /dev/null',
            '+++ b/front_end/panels/demo/Unimported.ts',
            '@@ -0,0 +1,1 @@',
            '+export const unused = 1;',
            '',
          ].join('\n'),
      );

      const report = await analyzeDiffCoverage({rootDir, coverageFile, diffFile});
      assert.deepEqual(report.summary, {
        touchedFiles: 1,
        notImportedFiles: 1,
        diffLines: {covered: 0, total: 0, pct: null},
      });
      assert.deepEqual(report.files, [
        {
          file: 'front_end/panels/demo/Unimported.ts',
          status: 'not_imported',
          addedSourceLines: 1,
          diffLines: {covered: 0, total: 0, pct: null},
          uncoveredLines: [],
          fileLines: null,
        },
      ]);
    });

    it('rejects a missing coverage JSON file', async () => {
      const rootDir = await createTempDir();
      const diffFile = await writeFile(rootDir, 'patch.diff', '');
      const missingCoverageFile = path.join(rootDir, 'missing.json');

      await rejects(
          () => analyzeDiffCoverage({rootDir, coverageFile: missingCoverageFile, diffFile}),
          /Coverage file not found:.*--coverage/,
      );
    });

    it('rejects non-object coverage JSON', async () => {
      const rootDir = await createTempDir();
      const coverageFile = await writeFile(rootDir, 'coverage-final.json', '[]');
      const diffFile = await writeFile(rootDir, 'patch.diff', '');

      await rejects(
          () => analyzeDiffCoverage({rootDir, coverageFile, diffFile}),
          /Expected coverage JSON object/,
      );
    });

    it('discovers git diff lines against origin/main', async function() {
      if (!GIT_AVAILABLE) {
        this.skip();
      }
      const rootDir = await initGitRepo();

      const trackedFile = await writeFile(
          rootDir,
          'front_end/panels/demo/GitTracked.ts',
          'export const base = 1;\n',
      );
      await runGit(rootDir, ['add', 'front_end/panels/demo/GitTracked.ts']);
      await runGit(rootDir, ['commit', '--no-gpg-sign', '-m', 'base']);
      await runGit(rootDir, ['update-ref', 'refs/remotes/origin/main', 'HEAD']);

      await writeFile(
          rootDir,
          'front_end/panels/demo/GitTracked.ts',
          'export const base = 1;\nexport const added = 2;\nexport const missed = 3;\n',
      );
      await runGit(rootDir, ['add', 'front_end/panels/demo/GitTracked.ts']);
      await runGit(rootDir, ['commit', '--no-gpg-sign', '-m', 'feature']);

      const coverageFile = await writeFile(
          rootDir,
          'coverage-final.json',
          JSON.stringify({
            [trackedFile]: {
              statementMap: {
                0: {start: {line: 1, column: 0}, end: {line: 1, column: 22}},
                1: {start: {line: 2, column: 0}, end: {line: 2, column: 23}},
                2: {start: {line: 3, column: 0}, end: {line: 3, column: 24}},
              },
              s: {
                0: 1,
                1: 1,
                2: 0,
              },
            },
          }),
      );

      const report = await analyzeDiffCoverage({rootDir, coverageFile});
      assert.deepEqual(report.summary, {
        touchedFiles: 1,
        notImportedFiles: 0,
        diffLines: {covered: 1, total: 2, pct: 50},
      });
      assert.deepEqual(report.files, [
        {
          file: 'front_end/panels/demo/GitTracked.ts',
          status: 'imported',
          addedSourceLines: 2,
          diffLines: {covered: 1, total: 2, pct: 50},
          uncoveredLines: [3],
          fileLines: {covered: 2, total: 3, pct: 66.7},
        },
      ]);
    });

    it('prefers @{upstream} over origin/main when computing git diff', async function() {
      if (!GIT_AVAILABLE) {
        this.skip();
      }
      const rootDir = await initGitRepo();
      await writeFile(rootDir, 'front_end/panels/demo/Base.ts', 'export const base = 1;\n');
      await runGit(rootDir, ['add', 'front_end/panels/demo/Base.ts']);
      await runGit(rootDir, ['commit', '--no-gpg-sign', '-m', 'base']);
      await runGit(rootDir, ['update-ref', 'refs/remotes/origin/main', 'HEAD']);

      await runGit(rootDir, ['checkout', '-b', 'parent']);
      await writeFile(rootDir, 'front_end/panels/demo/ParentOnly.ts', 'export const parent = 1;\n');
      await runGit(rootDir, ['add', 'front_end/panels/demo/ParentOnly.ts']);
      await runGit(rootDir, ['commit', '--no-gpg-sign', '-m', 'parent']);

      await runGit(rootDir, ['checkout', '-b', 'child', '--track', 'parent']);
      await writeFile(rootDir, 'front_end/panels/demo/ChildOnly.ts', 'export const child = 1;\n');
      await runGit(rootDir, ['add', 'front_end/panels/demo/ChildOnly.ts']);
      await runGit(rootDir, ['commit', '--no-gpg-sign', '-m', 'child']);

      const coverageFile = await writeFile(rootDir, 'coverage-final.json', JSON.stringify({}));
      const report = await analyzeDiffCoverage({rootDir, coverageFile});
      assert.deepEqual(report.files.map(entry => entry.file), ['front_end/panels/demo/ChildOnly.ts']);
    });

    it('includes unstaged and untracked production files in git mode', async function() {
      if (!GIT_AVAILABLE) {
        this.skip();
      }
      const rootDir = await initGitRepo();
      const trackedPath = await writeFile(rootDir, 'front_end/panels/demo/Tracked.ts', 'export const a = 1;\n');
      await runGit(rootDir, ['add', 'front_end/panels/demo/Tracked.ts']);
      await runGit(rootDir, ['commit', '--no-gpg-sign', '-m', 'base']);
      await runGit(rootDir, ['update-ref', 'refs/remotes/origin/main', 'HEAD']);

      await writeFile(rootDir, 'front_end/panels/demo/Tracked.ts', 'export const a = 1;\nexport const b = 2;\n');
      const untrackedPath =
          await writeFile(rootDir, 'front_end/panels/demo/Untracked.ts', 'export const c = 3;\nexport const d = 4;\n');
      await writeFile(rootDir, 'front_end/panels/demo/Untracked.test.ts', 'export {};\n');

      const coverageFile = await writeFile(
          rootDir,
          'coverage-final.json',
          JSON.stringify({
            [trackedPath]: {
              statementMap: {
                0: {start: {line: 1, column: 0}, end: {line: 1, column: 19}},
                1: {start: {line: 2, column: 0}, end: {line: 2, column: 19}},
              },
              s: {0: 1, 1: 0},
            },
            [untrackedPath]: {
              statementMap: {
                0: {start: {line: 1, column: 0}, end: {line: 1, column: 19}},
                1: {start: {line: 2, column: 0}, end: {line: 2, column: 19}},
              },
              s: {0: 1, 1: 0},
            },
          }),
      );

      const report = await analyzeDiffCoverage({rootDir, coverageFile});
      assert.deepEqual(report.summary, {
        touchedFiles: 2,
        notImportedFiles: 0,
        diffLines: {covered: 1, total: 3, pct: 33.3},
      });
      assert.deepEqual(report.files.map(entry => ({
                                          file: entry.file,
                                          addedSourceLines: entry.addedSourceLines,
                                          uncoveredLines: entry.uncoveredLines,
                                        })),
                       [
                         {file: 'front_end/panels/demo/Tracked.ts', addedSourceLines: 1, uncoveredLines: [2]},
                         {file: 'front_end/panels/demo/Untracked.ts', addedSourceLines: 2, uncoveredLines: [2]},
                       ]);
    });

    it('sorts files, aggregates mixed imported and not_imported counts, and skips entries outside rootDir',
       async () => {
         const rootDir = await createTempDir();
         const outsideDir = await createTempDir();
         const alphaPath = path.join(rootDir, 'front_end/panels/demo/Alpha.ts');
         const zetaPath = path.join(rootDir, 'front_end/panels/demo/Zeta.ts');
         const outsidePath = path.join(outsideDir, 'front_end/panels/demo/Middle.ts');
         const coverageFile = await writeFile(
             rootDir,
             'coverage-final.json',
             JSON.stringify({
               [alphaPath]: {
                 statementMap: {0: {start: {line: 1, column: 0}, end: {line: 1, column: 10}}},
                 s: {0: 1},
               },
               [zetaPath]: {
                 statementMap: {
                   0: {start: {line: 1, column: 0}, end: {line: 1, column: 10}},
                   1: {start: {line: 2, column: 0}, end: {line: 2, column: 10}},
                 },
                 s: {0: 1, 1: 0},
               },
               [outsidePath]: {
                 statementMap: {0: {start: {line: 1, column: 0}, end: {line: 1, column: 10}}},
                 s: {0: 1},
               },
             }),
         );
         const diffFile = await writeFile(
             rootDir,
             'patch.diff',
             [
               'diff --git a/front_end/panels/demo/Zeta.ts b/front_end/panels/demo/Zeta.ts',
               '--- /dev/null',
               '+++ b/front_end/panels/demo/Zeta.ts',
               '@@ -0,0 +1,2 @@',
               '+const z1 = 1;',
               '+const z2 = 2;',
               'diff --git a/front_end/panels/demo/Middle.ts b/front_end/panels/demo/Middle.ts',
               '--- /dev/null',
               '+++ b/front_end/panels/demo/Middle.ts',
               '@@ -0,0 +1,1 @@',
               '+const m = 1;',
               'diff --git a/front_end/panels/demo/Alpha.ts b/front_end/panels/demo/Alpha.ts',
               '--- /dev/null',
               '+++ b/front_end/panels/demo/Alpha.ts',
               '@@ -0,0 +1,1 @@',
               '+const a = 1;',
               '',
             ].join('\n'),
         );

         const report = await analyzeDiffCoverage({rootDir, coverageFile, diffFile});
         assert.deepEqual(report.summary, {
           touchedFiles: 3,
           notImportedFiles: 1,
           diffLines: {covered: 2, total: 3, pct: 66.7},
         });
         assert.deepEqual(report.files.map(entry => ({file: entry.file, status: entry.status})), [
           {file: 'front_end/panels/demo/Alpha.ts', status: 'imported'},
           {file: 'front_end/panels/demo/Middle.ts', status: 'not_imported'},
           {file: 'front_end/panels/demo/Zeta.ts', status: 'imported'},
         ]);
       });

    it('resolves a symlinked rootDir against real paths in coverage-final.json', async () => {
      const parentDir = await createTempDir();
      const realRoot = path.join(parentDir, 'real-root');
      const symlinkRoot = path.join(parentDir, 'link-root');
      await fs.promises.mkdir(realRoot, {recursive: true});
      await fs.promises.symlink(realRoot, symlinkRoot, 'junction');

      const realFile = path.join(realRoot, 'front_end/panels/demo/Demo.ts');
      const coverageFile = await writeFile(
          realRoot,
          'coverage-final.json',
          JSON.stringify({
            [realFile]: {
              statementMap: {0: {start: {line: 1, column: 0}, end: {line: 1, column: 10}}},
              s: {0: 1},
            },
          }),
      );
      const diffFile = await writeFile(
          realRoot,
          'patch.diff',
          [
            'diff --git a/front_end/panels/demo/Demo.ts b/front_end/panels/demo/Demo.ts',
            '--- /dev/null',
            '+++ b/front_end/panels/demo/Demo.ts',
            '@@ -0,0 +1,1 @@',
            '+const a = 1;',
            '',
          ].join('\n'),
      );

      const report = await analyzeDiffCoverage({rootDir: symlinkRoot, coverageFile, diffFile});
      assert.strictEqual(report.files[0].status, 'imported');
      assert.deepEqual(report.files[0].diffLines, {covered: 1, total: 1, pct: 100});
    });

    it('throws a git diff error in a non-git directory', async () => {
      const rootDir = await createTempDir();
      const coverageFile = await writeFile(rootDir, 'coverage-final.json', JSON.stringify({}));

      await rejects(
          () => analyzeDiffCoverage({rootDir, coverageFile}),
          /Failed to compute git diff against/,
      );
    });

    it('marks coverage stale when a touched production file is newer than coverage-final.json', async () => {
      const rootDir = await createTempDir();
      const newerPath = await writeFile(rootDir, 'front_end/panels/demo/Newer.ts', 'export const a = 1;\n');
      const coverageFile = await writeFile(rootDir, 'coverage-final.json', JSON.stringify({}));
      const diffFile = await writeFile(
          rootDir,
          'patch.diff',
          [
            'diff --git a/front_end/panels/demo/Newer.ts b/front_end/panels/demo/Newer.ts',
            '--- /dev/null',
            '+++ b/front_end/panels/demo/Newer.ts',
            '@@ -0,0 +1,1 @@',
            '+export const a = 1;',
            '',
          ].join('\n'),
      );
      await setMtime(coverageFile, BASE_TIME_MS);
      await setMtime(newerPath, BASE_TIME_MS + 10_000);

      const report = await analyzeDiffCoverage({rootDir, coverageFile, diffFile});
      assert.isTrue(report.stale);
    });

    it('marks coverage stale when a touched test file is newer than coverage-final.json', async () => {
      const rootDir = await createTempDir();
      const testPath = await writeFile(rootDir, 'front_end/panels/demo/Demo.test.ts', 'export {};\n');
      const coverageFile = await writeFile(rootDir, 'coverage-final.json', JSON.stringify({}));
      const diffFile = await writeFile(
          rootDir,
          'patch.diff',
          [
            'diff --git a/front_end/panels/demo/Demo.test.ts b/front_end/panels/demo/Demo.test.ts',
            '--- /dev/null',
            '+++ b/front_end/panels/demo/Demo.test.ts',
            '@@ -0,0 +1,1 @@',
            '+export {};',
            '',
          ].join('\n'),
      );
      await setMtime(coverageFile, BASE_TIME_MS);
      await setMtime(testPath, BASE_TIME_MS + 10_000);

      const report = await analyzeDiffCoverage({rootDir, coverageFile, diffFile});
      assert.isTrue(report.stale);
    });

    it('marks coverage fresh when touched production files are not newer than coverage-final.json', async () => {
      const rootDir = await createTempDir();
      const equalPath = await writeFile(rootDir, 'front_end/panels/demo/Equal.ts', 'export const b = 2;\n');
      const olderPath = await writeFile(rootDir, 'front_end/panels/demo/Older.ts', 'export const c = 3;\n');
      const coverageFile = await writeFile(rootDir, 'coverage-final.json', JSON.stringify({}));
      const diffFile = await writeFile(
          rootDir,
          'patch.diff',
          [
            'diff --git a/front_end/panels/demo/Equal.ts b/front_end/panels/demo/Equal.ts',
            '--- /dev/null',
            '+++ b/front_end/panels/demo/Equal.ts',
            '@@ -0,0 +1,1 @@',
            '+export const b = 2;',
            'diff --git a/front_end/panels/demo/Older.ts b/front_end/panels/demo/Older.ts',
            '--- /dev/null',
            '+++ b/front_end/panels/demo/Older.ts',
            '@@ -0,0 +1,1 @@',
            '+export const c = 3;',
            '',
          ].join('\n'),
      );
      await setMtime(coverageFile, BASE_TIME_MS);
      await setMtime(equalPath, BASE_TIME_MS);
      await setMtime(olderPath, BASE_TIME_MS - 10_000);

      const report = await analyzeDiffCoverage({rootDir, coverageFile, diffFile});
      assert.isFalse(report.stale);
    });
  });

  describe('cli --coverage', () => {
    async function createCoverageCliRepo(options?: {
      extraChangedFiles?: Record<string, string>,
      stale?: boolean,
      target?: string,
    }): Promise<{rootDir: string, coverageFile: string}> {
      const rootDir = await initGitRepo();
      const extraChangedFiles = options?.extraChangedFiles ?? {};
      const target = options?.target ?? 'Default';
      await writeFile(rootDir, 'front_end/BUILD.gn', MINIMAL_BUILD_GN);
      await writeFile(rootDir, 'front_end/panels/demo/Demo.ts', 'export const base = 1;\n');
      await runGit(rootDir, ['add', '.']);
      await runGit(rootDir, ['commit', '--no-gpg-sign', '-m', 'base']);
      await runGit(rootDir, ['update-ref', 'refs/remotes/origin/main', 'HEAD']);
      const demoPath = await writeFile(
          rootDir,
          'front_end/panels/demo/Demo.ts',
          [
            'export const base = 1;',
            'export const added = 2;',
            'export const missA = 3;',
            'export const missB = 4;',
            'export const hitC = 5;',
            'export const missD = 6;',
            '',
          ].join('\n'),
      );
      const extraPaths: string[] = [];
      for (const [relPath, content] of Object.entries(extraChangedFiles)) {
        extraPaths.push(await writeFile(rootDir, relPath, content));
      }
      await runGit(rootDir, ['add', '.']);
      await runGit(rootDir, ['commit', '--no-gpg-sign', '-m', 'feature']);
      const coverageFile = await writeFile(
          rootDir,
          path.join('out', target, 'artifacts', 'karma-coverage', 'coverage-final.json'),
          JSON.stringify({
            [demoPath]: {
              statementMap: {
                0: {start: {line: 1, column: 0}, end: {line: 1, column: 22}},
                1: {start: {line: 2, column: 0}, end: {line: 2, column: 23}},
                2: {start: {line: 3, column: 0}, end: {line: 3, column: 23}},
                3: {start: {line: 4, column: 0}, end: {line: 4, column: 23}},
                4: {start: {line: 5, column: 0}, end: {line: 5, column: 22}},
                5: {start: {line: 6, column: 0}, end: {line: 6, column: 23}},
              },
              s: {0: 1, 1: 1, 2: 0, 3: 0, 4: 1, 5: 0},
            },
          }),
      );
      await setMtime(coverageFile, BASE_TIME_MS);
      await Promise.all(extraPaths.map(filePath => setMtime(filePath, BASE_TIME_MS)));
      await setMtime(demoPath, options?.stale ? BASE_TIME_MS + 10_000 : BASE_TIME_MS);
      return {rootDir, coverageFile};
    }

    it('includes coverage and keeps ok true under --coverage --json', async function() {
      if (!GIT_AVAILABLE) {
        this.skip();
      }
      const {rootDir, coverageFile} = await createCoverageCliRepo();

      const result = await runCli(['--root', rootDir, '--json', '--coverage']);
      assert.strictEqual(result.exitCode, 0);
      assert.strictEqual(result.stderr, '');
      const parsed: unknown = JSON.parse(result.stdout);
      assert.deepEqual(parsed, {
        ok: true,
        findings: [],
        warnings: [],
        coverage: {
          coverageFile,
          stale: false,
          summary: {
            touchedFiles: 1,
            notImportedFiles: 0,
            diffLines: {covered: 2, total: 5, pct: 40},
          },
          files: [
            {
              file: 'front_end/panels/demo/Demo.ts',
              status: 'imported',
              addedSourceLines: 5,
              diffLines: {covered: 2, total: 5, pct: 40},
              uncoveredLines: [3, 4, 6],
              fileLines: {covered: 3, total: 6, pct: 50},
            },
          ],
        },
      });
    });

    it('emits stale-coverage warnings and prints human coverage summary', async function() {
      if (!GIT_AVAILABLE) {
        this.skip();
      }
      const {rootDir} = await createCoverageCliRepo({
        extraChangedFiles: {
          'front_end/panels/demo/Unimported.ts': 'export const unused = 1;\n',
        },
        stale: true,
      });

      const result = await runCli(['--root', rootDir, '--coverage']);
      assert.strictEqual(result.exitCode, 0);
      assert.strictEqual(result.stderr, '');
      assert.include(result.stdout, 'verify-cl: PASS (0 errors, 1 warning(s))');
      assert.include(
          result.stdout,
          'WARNING out/Default/artifacts/karma-coverage/coverage-final.json (stale-coverage)',
      );
      assert.include(result.stdout, 'scripts/verify_cl/README.md#coverage');
      assert.include(
          result.stdout,
          [
            '  Coverage: 2/5 (40%) diff lines across 2 file(s), 1 not imported',
            '    front_end/panels/demo/Demo.ts',
            '      diff 2/5 (40%), file 3/6 (50%)',
            '      uncovered: 3-4, 6',
            '    front_end/panels/demo/Unimported.ts',
            '      not imported (1 added line(s))',
          ].join('\n'),
      );
    });

    it('reads coverage from the DEVTOOLS_TARGET build directory', async function() {
      if (!GIT_AVAILABLE) {
        this.skip();
      }
      const {rootDir, coverageFile} = await createCoverageCliRepo({target: 'Release'});

      const result = await runCli(['--root', rootDir, '--json', '--coverage'], {DEVTOOLS_TARGET: 'Release'});
      assert.strictEqual(result.exitCode, 0);
      assert.strictEqual(result.stderr, '');
      const parsed = JSON.parse(result.stdout) as {coverage: {coverageFile: string}};
      assert.strictEqual(parsed.coverage.coverageFile, coverageFile);
    });

    it('forwards --coverage to --run-tests and analyzes coverage generated by the test run', async function() {
      if (!GIT_AVAILABLE) {
        this.skip();
      }
      const rootDir = await initGitRepo();
      await writeFile(rootDir, 'front_end/BUILD.gn', MINIMAL_BUILD_GN);
      await writeFile(rootDir, 'front_end/panels/demo/Demo.ts', 'export const base = 1;\n');
      await runGit(rootDir, ['add', '.']);
      await runGit(rootDir, ['commit', '--no-gpg-sign', '-m', 'base']);
      await runGit(rootDir, ['update-ref', 'refs/remotes/origin/main', 'HEAD']);
      const demoPath = await writeFile(
          rootDir,
          'front_end/panels/demo/Demo.ts',
          'export const base = 1;\nexport const added = 2;\n',
      );
      await runGit(rootDir, ['add', '.']);
      await runGit(rootDir, ['commit', '--no-gpg-sign', '-m', 'feature']);
      const coverageFile = path.join(rootDir, 'out', 'Default', 'artifacts', 'karma-coverage', 'coverage-final.json');
      const coveragePayload = {
        [demoPath]: {
          statementMap: {
            0: {start: {line: 1, column: 0}, end: {line: 1, column: 22}},
            1: {start: {line: 2, column: 0}, end: {line: 2, column: 23}},
          },
          s: {0: 1, 1: 1},
        },
      };
      // Stub the test runner script invoked by runTestsCheck() so the CLI test
      // verifies --coverage forwarding and post-test coverage creation without running Karma.
      await writeFile(
          rootDir,
          'scripts/run_on_target.mjs',
          [
            'import * as fs from \'node:fs\';',
            'import * as path from \'node:path\';',
            'if (!process.argv.includes(\'--coverage\')) {',
            '  process.stderr.write(\'missing --coverage flag\\n\');',
            '  process.exit(2);',
            '}',
            'const summaryArg = process.argv.find(arg => arg.startsWith(\'--summary-json=\'));',
            'fs.writeFileSync(summaryArg.slice(\'--summary-json=\'.length), JSON.stringify({',
            '  ok: true,',
            '  runs: [{',
            '    runner: \'unit\',',
            '    files: [\'front_end/panels/demo/Demo.test.ts\'],',
            '    repeat: 3,',
            '    ok: true,',
            '    replayCommand: \'./dt test\',',
            '  }],',
            '  skippedTestFiles: [],',
            '  inputErrors: [],',
            '}));',
            `fs.mkdirSync(path.dirname(${JSON.stringify(coverageFile)}), {recursive: true});`,
            `fs.writeFileSync(${JSON.stringify(coverageFile)}, ${JSON.stringify(JSON.stringify(coveragePayload))});`,
          ].join('\n'),
      );

      const result = await runCli(['--root', rootDir, '--json', '--run-tests', '--coverage']);
      assert.strictEqual(result.exitCode, 0);
      assert.strictEqual(result.stderr, '');
      const parsed = JSON.parse(result.stdout) as {
        ok: boolean,
        executedTestFiles: string[],
        coverage: {stale: boolean, summary: {diffLines: {covered: number, total: number, pct: number | null}}},
      };
      assert.isTrue(parsed.ok);
      assert.deepEqual(parsed.executedTestFiles, ['front_end/panels/demo/Demo.test.ts']);
      assert.isFalse(parsed.coverage.stale);
      assert.deepEqual(parsed.coverage.summary.diffLines, {covered: 1, total: 1, pct: 100});
    });

    it('preserves test-failure findings without masking them when --run-tests --coverage fails', async () => {
      const rootDir = await createTempDir();
      await writeFile(rootDir, 'front_end/BUILD.gn', MINIMAL_BUILD_GN);
      // Stub a failing test runner that exits 1 without writing coverage-final.json.
      await writeFile(
          rootDir,
          'scripts/run_on_target.mjs',
          'process.stderr.write(\'FAILED: ninja build error\\n\');\nprocess.exit(1);\n',
      );

      const result = await runCli(['--root', rootDir, '--json', '--run-tests', '--coverage']);
      assert.strictEqual(result.exitCode, 1);
      assert.strictEqual(result.stderr, '');
      const parsed = JSON.parse(result.stdout) as {
        ok: boolean,
        findings: Array<{code: string, message: string}>,
        coverage?: unknown,
      };
      assert.isFalse(parsed.ok);
      assert.lengthOf(parsed.findings, 1);
      assert.strictEqual(parsed.findings[0].code, 'test-failure');
      assert.include(parsed.findings[0].message, 'FAILED: ninja build error');
      assert.isUndefined(parsed.coverage);
    });

    it('emits no-karma-coverage warning instead of failing when no Karma suite ran and coverage-final.json is missing',
       async () => {
         const rootDir = await createTempDir();
         await writeFile(rootDir, 'front_end/BUILD.gn', MINIMAL_BUILD_GN);
         // Stub a passing test runner that executes zero suites (for example, a production-only CL).
         await writeFile(
             rootDir,
             'scripts/run_on_target.mjs',
             [
               'import * as fs from \'node:fs\';',
               'const summaryArg = process.argv.find(arg => arg.startsWith(\'--summary-json=\'));',
               'fs.writeFileSync(summaryArg.slice(\'--summary-json=\'.length), JSON.stringify({',
               '  ok: true,',
               '  runs: [],',
               '  skippedTestFiles: [],',
               '  inputErrors: [],',
               '}));',
             ].join('\n'),
         );

         const result = await runCli(['--root', rootDir, '--json', '--run-tests', '--coverage']);
         assert.strictEqual(result.exitCode, 0);
         assert.strictEqual(result.stderr, '');
         const parsed = JSON.parse(result.stdout) as {
           ok: boolean,
           findings: unknown[],
           warnings: Array<{code: string, file: string, reference: string}>,
           coverage?: unknown,
         };
         assert.isTrue(parsed.ok);
         assert.deepEqual(parsed.findings, []);
         assert.isUndefined(parsed.coverage);
         const noKarmaWarning = parsed.warnings.find(warning => warning.code === 'no-karma-coverage');
         assert.isDefined(noKarmaWarning);
         assert.strictEqual(noKarmaWarning.file, 'out/Default/artifacts/karma-coverage/coverage-final.json');
         assert.strictEqual(noKarmaWarning.reference, 'scripts/verify_cl/README.md#coverage');
       });

    it('skips leftover coverage-final.json and emits no-karma-coverage when only non-Karma suites ran',
       async function() {
         if (!GIT_AVAILABLE) {
           this.skip();
         }
         const {rootDir} = await createCoverageCliRepo();
         // Stub a test runner that executes only a script suite, leaving the pre-existing coverage-final.json
         // untouched.
         await writeFile(
             rootDir,
             'scripts/run_on_target.mjs',
             [
               'import * as fs from \'node:fs\';',
               'const summaryArg = process.argv.find(arg => arg.startsWith(\'--summary-json=\'));',
               'fs.writeFileSync(summaryArg.slice(\'--summary-json=\'.length), JSON.stringify({',
               '  ok: true,',
               '  runs: [{',
               '    runner: \'scripts\',',
               '    files: [\'scripts/verify_cl/tests/run_tests.test.ts\'],',
               '    repeat: 3,',
               '    ok: true,',
               '    replayCommand: \'./dt test\',',
               '  }],',
               '  skippedTestFiles: [],',
               '  inputErrors: [],',
               '}));',
             ].join('\n'),
         );

         const result = await runCli(['--root', rootDir, '--json', '--run-tests', '--coverage']);
         assert.strictEqual(result.exitCode, 0);
         assert.strictEqual(result.stderr, '');
         const parsed = JSON.parse(result.stdout) as {
           ok: boolean,
           findings: unknown[],
           warnings: Array<{code: string, file: string, reference: string}>,
           executedTestFiles: string[],
           coverage?: unknown,
         };
         assert.isTrue(parsed.ok);
         assert.deepEqual(parsed.findings, []);
         assert.deepEqual(parsed.executedTestFiles, ['scripts/verify_cl/tests/run_tests.test.ts']);
         assert.isUndefined(parsed.coverage);
         assert.deepEqual(
             parsed.warnings.map(warning => warning.code),
             ['no-karma-coverage'],
         );
       });
  });
});

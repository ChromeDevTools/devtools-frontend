// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import {analyzeVisualCoverage, checkVisualCoverage, type GitRunner} from '../../checks/visual_coverage.ts';

import {diffOf, memoryRepo, parseUnifiedDiff, synthesizeNewFileDiff, useTempWorkspaces} from './helpers.ts';

describe('visual-coverage', () => {
  describe('analyzeVisualCoverage', () => {
    const VIEW_BASE = [
      'const UIStrings = {',
      '  title: \'Title\',',
      '} as const;',
      'export const DEFAULT_VIEW = (input, output, target) => {',
      '  render(html`',
      '    <div class="row">',
      '      <span>${i18nString(UIStrings.title)}</span>',
      '    </div>`, target);',
      '};',
    ].join('\n');

    it('warns on a visual Lit template change without screenshot coverage', async () => {
      const head = VIEW_BASE.replace('class="row"', 'class="row compact"');
      const files = {
        'front_end/panels/a/View.ts': head,
        'front_end/panels/a/View.test.ts': 'renderElementIntoDOM(view);',
      };
      const report =
          await analyzeVisualCoverage(parseUnifiedDiff(diffOf('front_end/panels/a/View.ts', VIEW_BASE, head)),
                                      memoryRepo(files, {base: {'front_end/panels/a/View.ts': VIEW_BASE}}));
      assert.lengthOf(report.warnings, 1);
      assert.strictEqual(report.warnings[0].code, 'visual-change-without-screenshot');
      assert.strictEqual(report.warnings[0].file, 'front_end/panels/a/View.ts');
      assert.include(report.warnings[0].message,
                     'the component test or its sibling tests (front_end/panels/a/View.test.ts)');
      assert.strictEqual(report.warnings[0].reference, 'scripts/verify_cl/README.md#visual-coverage');
    });

    it('does not warn when the component test calls assertScreenshot(', async () => {
      const head = VIEW_BASE.replace('class="row"', 'class="row compact"');
      const files = {
        'front_end/panels/a/View.ts': head,
        'front_end/panels/a/View.test.ts': 'await assertScreenshot(\'a/view.png\');',
      };
      const report = await analyzeVisualCoverage(
          parseUnifiedDiff(diffOf('front_end/panels/a/View.ts', VIEW_BASE, head)), memoryRepo(files));
      assert.isEmpty(report.warnings);
      assert.isTrue(report.files[0].visual);
      assert.isTrue(report.files[0].coverage?.covered);
    });

    it('ignores UIStrings-only text changes outside templates', async () => {
      const head = VIEW_BASE.replace('\'Title\'', '\'New title\'');
      const report =
          await analyzeVisualCoverage(parseUnifiedDiff(diffOf('front_end/panels/a/View.ts', VIEW_BASE, head)),
                                      memoryRepo({'front_end/panels/a/View.ts': head}));
      assert.isEmpty(report.warnings);
      assert.deepEqual(report.files[0].reasons, ['no-template-change']);
    });

    it('ignores jslog-only template edits even without base contents', async () => {
      const head = VIEW_BASE.replace('class="row"', 'class="row" jslog=${VisualLogging.item(\'row\')}');
      const report =
          await analyzeVisualCoverage(parseUnifiedDiff(diffOf('front_end/panels/a/View.ts', VIEW_BASE, head)),
                                      memoryRepo({'front_end/panels/a/View.ts': head}));
      assert.isEmpty(report.warnings);
      assert.deepEqual(report.files[0].reasons, ['jslog-or-data-attribute']);
    });

    it('treats re-wrapping a template in repeat() as non-visual across separate diff blocks', async () => {
      const base = [
        'render(html`',
        '  <style>${styles}</style>',
        '  <button class="b">',
        '    <span>${label}</span>',
        '  </button>',
        '`, root);',
      ].join('\n');
      const head = [
        'render(html`',
        '  <style>${styles}</style>',
        '  ${repeat([ctx], c => c, () => html`',
        '  <button class="b">',
        '    <span>${label}</span>',
        '  </button>',
        '  `)}',
        '`, root);',
      ].join('\n');
      const diff = [
        'diff --git a/front_end/ui/b/Button.ts b/front_end/ui/b/Button.ts',
        '--- a/front_end/ui/b/Button.ts',
        '+++ b/front_end/ui/b/Button.ts',
        '@@ -2,0 +3,1 @@',
        '+  ${repeat([ctx], c => c, () => html`',
        '@@ -5,0 +7,1 @@',
        '+  `)}',
        '',
      ].join('\n');
      const report = await analyzeVisualCoverage(
          parseUnifiedDiff(diff),
          memoryRepo({'front_end/ui/b/Button.ts': head}, {base: {'front_end/ui/b/Button.ts': base}}));
      assert.isEmpty(report.warnings);
      assert.deepEqual(report.files[0].reasons, ['directive-wrapper', 'directive-wrapper']);
    });

    it('flags a deleted template line using head-side neighbors when base contents are unknown', async () => {
      const head = VIEW_BASE.replace('      <span>${i18nString(UIStrings.title)}</span>\n', '');
      const report =
          await analyzeVisualCoverage(parseUnifiedDiff(diffOf('front_end/panels/a/View.ts', VIEW_BASE, head)),
                                      memoryRepo({'front_end/panels/a/View.ts': head}));
      assert.deepEqual(report.files[0].reasons, ['visual']);
      assert.lengthOf(report.warnings, 1);
      assert.include(report.warnings[0].message, 'any *.test.ts in front_end/panels/a');
    });

    it('warns on visual CSS changes and skips dead-CSS cleanups', async () => {
      const diffText = [
        diffOf('front_end/ui/components/x/x.css', '.a {\n  margin: 0;\n}', '.a {\n  margin: 4px;\n}'),
        diffOf('front_end/ui/components/y/y.css', '.a {\n  color: var(--dead, red);\n}', '.a {\n  color: red;\n}'),
        diffOf('front_end/ui/components/z/z.css', '.a {\n}\n.b {\n  color: red;\n}', '.a {\n}'),
      ].join('');
      const report = await analyzeVisualCoverage(parseUnifiedDiff(diffText), memoryRepo({
                                                   'front_end/ui/components/x/x.css': '.a {\n  margin: 4px;\n}',
                                                   'front_end/ui/components/y/y.css': '.a {\n  color: red;\n}',
                                                   'front_end/ui/components/z/z.css': '.a {\n}',
                                                 }));
      assert.deepEqual(report.warnings.map(warning => warning.file), ['front_end/ui/components/x/x.css']);
      assert.deepEqual(report.files.map(file => [file.path, file.reasons]), [
        ['front_end/ui/components/x/x.css', ['visual']],
        ['front_end/ui/components/y/y.css', ['dead-custom-property-fallback']],
        ['front_end/ui/components/z/z.css', ['deletion-only']],
      ]);
    });

    const THEME_PATH = 'front_end/ui/components/text_editor/theme.ts';
    const THEME = [
      'const x = 1;',
      'export const editorTheme = CM.EditorView.theme({',
      '  \'&.cm-editor\': {',
      '    color: \'var(--sys-color-on-subtle)\',',
      '  },',
      '});',
    ].join('\n');
    const analyzeTheme = (head: string, withBase = true) =>
        analyzeVisualCoverage(parseUnifiedDiff(diffOf(THEME_PATH, THEME, head)),
                              memoryRepo({[THEME_PATH]: head}, withBase ? {base: {[THEME_PATH]: THEME}} : {}));

    it('warns on CSS-in-TS theme value changes', async () => {
      const report = await analyzeTheme(THEME.replace('on-subtle', 'on-surface'));
      assert.deepEqual(report.files[0].reasons, ['css-in-ts']);
      assert.include(report.warnings[0].message, 'Visual CSS-in-TS change');
    });

    it('ignores CSS-in-TS reformatting', async () => {
      assert.isEmpty((await analyzeTheme(THEME.replace('    color: \'', '      color:  \''))).warnings);
    });

    it('does not treat a deletion right above a theme as a theme change without base contents', async () => {
      const report = await analyzeTheme(THEME.replace('const x = 1;\n', ''), false);
      assert.notInclude(report.files[0]?.reasons ?? [], 'css-in-ts');
    });

    it('flags new component files and skips out-of-scope and deleted files', async () => {
      const diffs = [
        synthesizeNewFileDiff('front_end/panels/n/newView.css', '.root {\n  display: flex;\n}\n'),
        synthesizeNewFileDiff('front_end/models/m/m.css', '.root {}\n'),
        {path: 'front_end/panels/n/old.css', isNew: false, isDeleted: true, blocks: []},
      ];
      const report = await analyzeVisualCoverage(diffs, memoryRepo({'front_end/panels/n/newView.css': ''}));
      assert.deepEqual(report.warnings.map(warning => warning.file), ['front_end/panels/n/newView.css']);
    });
  });
  describe('checkVisualCoverage', () => {
    const createWorkspace = useTempWorkspaces();

    it('returns no warnings outside a git checkout', async () => {
      const runGit: GitRunner = async () => null;
      const report = await checkVisualCoverage('/nonexistent', {runGit});
      assert.deepEqual(report, {warnings: [], files: []});
    });

    it('diffs against the merge-base and includes untracked component files', async () => {
      const rootDir = await createWorkspace({
        'front_end/panels/a/a.css': '.a {\n  gap: 4px;\n}\n',
        'front_end/panels/a/A.test.ts': '',
        'front_end/panels/b/New.ts': 'render(html`<div></div>`, target);\n',
        'front_end/panels/b/New.test.ts': 'await assertScreenshot(\'b/new.png\');\n',
      });
      const calls: string[][] = [];
      const runGit: GitRunner = async (_cwd, args) => {
        calls.push([...args]);
        if (args[0] === 'merge-base') {
          return 'abc123\n';
        }
        if (args[0] === 'diff') {
          return diffOf('front_end/panels/a/a.css', '.a {\n  gap: 2px;\n}\n', '.a {\n  gap: 4px;\n}\n');
        }
        if (args[0] === 'ls-files') {
          // a.css is also listed, as after `git rm --cached`, but is analyzed once.
          return 'front_end/panels/a/a.css\0front_end/panels/b/New.ts\0front_end/panels/b/New.test.ts\0';
        }
        return null;
      };
      const report = await checkVisualCoverage(rootDir, {runGit});
      assert.deepEqual(report.warnings.map(warning => warning.file), ['front_end/panels/a/a.css']);
      assert.deepEqual(report.files.map(file => [file.path, file.visual, file.coverage?.covered]), [
        ['front_end/panels/a/a.css', true, false],
        ['front_end/panels/b/New.ts', true, true],
      ]);
      const diffCall = calls.find(args => args[0] === 'diff');
      assert.includeMembers(
          diffCall ?? [], ['-U0', '--src-prefix=a/', '--dst-prefix=b/', 'abc123', 'front_end/panels', 'front_end/ui']);
    });

    it('falls back to origin/main when there is no upstream branch', async () => {
      const rootDir = await createWorkspace({'front_end/panels/a/a.css': '.a {\n  gap: 4px;\n}\n'});
      const calls: string[][] = [];
      const runGit: GitRunner = async (_cwd, args) => {
        calls.push([...args]);
        if (args[0] === 'merge-base') {
          return args.includes('origin/main') ? 'def456\n' : null;
        }
        if (args[0] === 'diff') {
          return diffOf('front_end/panels/a/a.css', '.a {\n  gap: 2px;\n}\n', '.a {\n  gap: 4px;\n}\n');
        }
        return null;
      };
      const report = await checkVisualCoverage(rootDir, {runGit});
      assert.deepEqual(report.warnings.map(warning => warning.file), ['front_end/panels/a/a.css']);
      assert.deepEqual(calls.filter(args => args[0] === 'merge-base').map(args => args.at(-1)),
                       ['@{upstream}', 'origin/main']);
      assert.include(calls.find(args => args[0] === 'diff') ?? [], 'def456');
    });

    it('reads base contents of modified files from the merge-base', async () => {
      const relPath = 'front_end/panels/c/View.ts';
      const base = 'render(html`<div class="a"></div>`, target);\n';
      const head = 'render(html`<div class="a" jslog=${x}></div>`, target);\n';
      const rootDir = await createWorkspace({[relPath]: head});
      const calls: string[][] = [];
      const runGit: GitRunner = async (_cwd, args) => {
        calls.push([...args]);
        const replies:
            Record<string, string> = {'merge-base': 'abc123\n', diff: diffOf(relPath, base, head), show: base};
        return replies[args[0]] ?? '';
      };
      const report = await checkVisualCoverage(rootDir, {runGit});
      assert.deepEqual(calls.find(args => args[0] === 'show'), ['show', `abc123:./${relPath}`]);
      assert.deepEqual(report.files[0].reasons, ['jslog-or-data-attribute']);
    });

    it('checks whether a removed custom property is still assigned in the working tree', async () => {
      const rootDir = await createWorkspace({
        'front_end/ui/x/x.css': '.a {\n  color: red;\n}\n',
        'front_end/ui/y/Parent.ts': 'el.style.setProperty(\'--x-color\', \'blue\');\n',
      });
      const diffText =
          diffOf('front_end/ui/x/x.css', '.a {\n  color: var(--x-color, red);\n}\n', '.a {\n  color: red;\n}\n');
      const report = await checkVisualCoverage(rootDir, {diffText});
      assert.deepEqual(report.files[0].reasons, ['visual']);
      assert.lengthOf(report.warnings, 1);
    });
  });
});

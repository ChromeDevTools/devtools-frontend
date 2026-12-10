// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import {
  describeSearchedTests,
  resolveScreenshotCoverage,
  visualFileKind,
} from '../../checks/visual_coverage/coverage.ts';

import {memoryRepo} from './helpers.ts';

describe('visual-coverage', () => {
  describe('visualFileKind', () => {
    it('limits the check to non-test .css and .ts files under front_end/panels and front_end/ui', () => {
      assert.strictEqual(visualFileKind('front_end/panels/a/a.css'), 'css');
      assert.strictEqual(visualFileKind('front_end/ui/legacy/Widget.ts'), 'lit');
      assert.isNull(visualFileKind('front_end/ui/legacy/Widget.test.ts'));
      assert.isNull(visualFileKind('front_end/panels/a/a-meta.ts'));
      assert.isNull(visualFileKind('front_end/models/a/A.ts'));
      assert.isNull(visualFileKind('front_end/panels/a/fixtures/a.css'));
    });
  });

  describe('resolveScreenshotCoverage', () => {
    it('matches <Component>.ts to <Component>.test.ts', async () => {
      const repo = memoryRepo({
        'front_end/panels/a/Foo.ts': '',
        'front_end/panels/a/Foo.test.ts': 'await assertScreenshot(\'a/foo.png\');',
        'front_end/panels/a/Bar.test.ts': '',
      });
      const coverage = await resolveScreenshotCoverage('front_end/panels/a/Foo.ts', repo);
      assert.deepEqual(coverage, {
        covered: true,
        scope: 'component',
        candidates: ['front_end/panels/a/Foo.test.ts'],
        screenshotTests: ['front_end/panels/a/Foo.test.ts'],
      });
    });

    it('falls back to sibling tests when the component test has no screenshot', async () => {
      const repo = memoryRepo({
        'front_end/panels/a/Foo.ts': '',
        'front_end/panels/a/Foo.test.ts': 'renderElementIntoDOM(x);',
        'front_end/panels/a/Bar.test.ts': 'await assertScreenshot(\'a/bar.png\');',
      });
      const coverage = await resolveScreenshotCoverage('front_end/panels/a/Foo.ts', repo);
      assert.deepEqual(coverage, {
        covered: true,
        scope: 'directory',
        candidates: ['front_end/panels/a/Bar.test.ts', 'front_end/panels/a/Foo.test.ts'],
        screenshotTests: ['front_end/panels/a/Bar.test.ts'],
      });
    });

    it('is uncovered when neither the component test nor its siblings take screenshots', async () => {
      const repo = memoryRepo({
        'front_end/panels/a/Foo.ts': '',
        'front_end/panels/a/Foo.test.ts': 'renderElementIntoDOM(x);',
        'front_end/panels/a/Bar.test.ts': '',
      });
      const coverage = await resolveScreenshotCoverage('front_end/panels/a/Foo.ts', repo);
      assert.isFalse(coverage.covered);
      assert.strictEqual(coverage.scope, 'directory');
    });

    it('matches <component>.css by case-insensitive name and by ./<file>.css.js imports', async () => {
      const repo = memoryRepo({
        'front_end/panels/a/fooView.css': '',
        'front_end/panels/a/FooView.ts': '',
        'front_end/panels/a/Pane.ts': 'import paneStyles from \'./fooView.css.js\';',
        'front_end/panels/a/FooView.test.ts': '',
        'front_end/panels/a/Pane.test.ts': 'await assertScreenshot(\'a/pane.png\');',
        // An unrelated sibling, so the directory fallback cannot produce the same result.
        'front_end/panels/a/Other.test.ts': 'await assertScreenshot(\'a/other.png\');',
      });
      const coverage = await resolveScreenshotCoverage('front_end/panels/a/fooView.css', repo);
      assert.deepEqual(coverage, {
        covered: true,
        scope: 'component',
        candidates: ['front_end/panels/a/FooView.test.ts', 'front_end/panels/a/Pane.test.ts'],
        screenshotTests: ['front_end/panels/a/Pane.test.ts'],
      });
    });

    it('falls back to sibling *.test.ts files when no component test exists', async () => {
      const repo = memoryRepo({
        'front_end/ui/legacy/inspectorCommon.css': '',
        'front_end/ui/legacy/Widget.test.ts': '',
        'front_end/ui/legacy/Toolbar.test.ts': 'await assertScreenshot(\'legacy/toolbar.png\');',
      });
      const coverage = await resolveScreenshotCoverage('front_end/ui/legacy/inspectorCommon.css', repo);
      assert.strictEqual(coverage.scope, 'directory');
      assert.deepEqual(coverage.screenshotTests, ['front_end/ui/legacy/Toolbar.test.ts']);
    });

    it('reports scope none when the directory has no tests', async () => {
      const coverage =
          await resolveScreenshotCoverage('front_end/ui/x/x.css', memoryRepo({'front_end/ui/x/x.css': ''}));
      assert.deepEqual(coverage, {covered: false, scope: 'none', candidates: [], screenshotTests: []});
    });
  });

  describe('describeSearchedTests', () => {
    const tests = (count: number) => Array.from({length: count}, (_, i) => `front_end/panels/p${i}/P.test.ts`);

    it('names shared stylesheet consumers and caps the list', () => {
      const text = describeSearchedTests('front_end/ui/x/x.css',
                                         {covered: false, scope: 'shared', candidates: tests(8), screenshotTests: []});
      assert.strictEqual(text,
                         `tests of components that use this shared stylesheet (${tests(5).join(', ')} and 3 more)`);
    });

    it('keeps the component wording for component and directory scopes', () => {
      const text = describeSearchedTests(
          'front_end/ui/x/x.css', {covered: false, scope: 'directory', candidates: tests(2), screenshotTests: []});
      assert.strictEqual(text, `the component test or its sibling tests (${tests(2).join(', ')})`);
    });
  });
});

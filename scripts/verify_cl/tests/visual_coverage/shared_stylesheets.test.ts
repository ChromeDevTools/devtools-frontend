// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import {resolveScreenshotCoverage} from '../../checks/visual_coverage/coverage.ts';
import {stylesheetBindings, testingHelperOptionsFor} from '../../checks/visual_coverage/shared_stylesheets.ts';

import {memoryRepo} from './helpers.ts';

describe('visual-coverage', () => {
  describe('shared stylesheets', () => {
    it('covers a shared stylesheet through components in other directories that import it', async () => {
      const repo = memoryRepo({
        'front_end/ui/shared/shared.css': '',
        'front_end/ui/shared/Other.test.ts': '',
        'front_end/panels/a/View.ts': 'import sharedStyles from \'../../ui/shared/shared.css.js\';',
        'front_end/panels/a/View.test.ts': 'await assertScreenshot(\'a/view.png\');',
      });
      const coverage = await resolveScreenshotCoverage('front_end/ui/shared/shared.css', repo);
      assert.deepEqual(coverage, {
        covered: true,
        scope: 'shared',
        candidates: ['front_end/panels/a/View.test.ts'],
        screenshotTests: ['front_end/panels/a/View.test.ts'],
      });
    });

    it('covers a stylesheet re-exported by the module barrel and injected by a testing helper', async () => {
      const repo = memoryRepo({
        'front_end/ui/legacy/inspectorCommon.css': '',
        'front_end/ui/legacy/legacy.ts': 'import inspectorCommonStyles from \'./inspectorCommon.css.js\';\n' +
            'export {inspectorCommonStyles};',
        'front_end/ui/legacy/Widget.test.ts': '',
        'front_end/testing/DOMHelpers.ts': 'if (renderOptions.includeCommonStyles) {\n' +
            '  container.appendChild(style).textContent = UI.inspectorCommonStyles;\n}',
        'front_end/panels/b/B.test.ts': 'renderElementIntoDOM(b, {includeCommonStyles: true});\n' +
            'await assertScreenshot(\'b/b.png\');',
      });
      const coverage = await resolveScreenshotCoverage('front_end/ui/legacy/inspectorCommon.css', repo);
      assert.strictEqual(coverage.scope, 'shared');
      assert.deepEqual(coverage.screenshotTests, ['front_end/panels/b/B.test.ts']);
    });

    it('does not treat a stylesheet used only inside its own directory as shared', async () => {
      const repo = memoryRepo({
        'front_end/ui/x/x.css': '',
        'front_end/ui/x/X.ts': 'import styles from \'./x.css.js\';',
        'front_end/ui/x/X.test.ts': '',
        'front_end/panels/a/A.test.ts': 'await assertScreenshot(\'a/a.png\');',
      });
      const coverage = await resolveScreenshotCoverage('front_end/ui/x/x.css', repo);
      assert.isFalse(coverage.covered);
      assert.strictEqual(coverage.scope, 'directory');
    });

    it('keeps the own-directory result when no tests of its users exist', async () => {
      const repo = memoryRepo({
        'front_end/ui/shared/shared.css': '',
        'front_end/ui/shared/Other.test.ts': '',
        'front_end/panels/a/View.ts': 'import sharedStyles from \'../../ui/shared/shared.css.js\';',
      });
      const coverage = await resolveScreenshotCoverage('front_end/ui/shared/shared.css', repo);
      assert.deepEqual(
          coverage,
          {covered: false, scope: 'directory', candidates: ['front_end/ui/shared/Other.test.ts'], screenshotTests: []});
    });

    it('ignores components that import a different stylesheet with the same file name', async () => {
      const repo = memoryRepo({
        'front_end/ui/shared/shared.css': '',
        'front_end/ui/shared/Shared.ts': 'import sharedStyles from \'./shared.css.js\';',
        'front_end/panels/a/shared.css': '',
        'front_end/panels/a/View.ts': 'import sharedStyles from \'./shared.css.js\';',
        'front_end/panels/a/View.test.ts': 'await assertScreenshot(\'a/view.png\');',
      });
      const coverage = await resolveScreenshotCoverage('front_end/ui/shared/shared.css', repo);
      assert.isFalse(coverage.covered);
      assert.notStrictEqual(coverage.scope, 'shared');
    });

    it('extracts stylesheet bindings', () => {
      assert.deepEqual(
          stylesheetBindings('import aStyles from \'./a.css.js\';\nexport {default as bStyles} from \'./a.css.js\';\n' +
                                 'import cStyles from \'./c.css.js\';',
                             'a.css'),
          ['aStyles', 'bStyles']);
    });

    it('extracts testing-helper options', () => {
      assert.deepEqual(testingHelperOptionsFor(
                           'if (renderOptions.includeCommonStyles) {\n  x = UI.aStyles;\n}\nUI.other;', ['aStyles']),
                       ['includeCommonStyles']);
    });
  });
});

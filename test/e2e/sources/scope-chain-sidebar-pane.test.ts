// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';

import {describe, it} from '../conductor/mocha-interface.js';
import {
  getScopeNames,
  getValuesForScope,
  openSourcesPanel,
  PAUSE_INDICATOR_SELECTOR,
  RESUME_BUTTON,
  waitValuesForScope,
} from '../helpers/sources-helpers.js';

describe('The Sources Tab Scope Chain Sidebar Pane', () => {
  it('expands scope sections and displays variables when paused', async ({devToolsPage, inspectedPage}) => {
    await inspectedPage.goToResource('empty.html');
    await openSourcesPanel(devToolsPage);

    await inspectedPage.evaluate(`
      function makeClosure(n)
      {
          var makeClosureLocalVar = "local." + n;
          return function innerFunction(x)
          {
              var innerFunctionLocalVar = x + 2;
              var negInf = -Infinity;
              var negZero = 1 / negInf;
              try {
                  throw new Error("An exception");
              } catch (e) {
                  e.toString();
                  debugger;
              }
              return n + makeClosureLocalVar + x + innerFunctionLocalVar;
          }
      }

      function testFunction()
      {
          var f = makeClosure("TextParam");
          f(2010);
      }
      //# sourceURL=debugger-expand-scope.js
    `);

    await inspectedPage.evaluate('setTimeout(testFunction, 0)');
    await devToolsPage.waitFor(PAUSE_INDICATOR_SELECTOR);

    const scopeNames = await devToolsPage.waitForFunction(async () => {
      const names = await getScopeNames(devToolsPage);
      return names.length === 4 ? names : undefined;
    });
    assert.deepEqual(scopeNames, ['Catch block', 'Local', 'Closure (makeClosure)', 'Global']);

    await devToolsPage.waitFor('[aria-label="Catch block"][aria-expanded="true"]');
    await devToolsPage.waitFor('[aria-label="Local"][aria-expanded="true"]');
    await devToolsPage.waitFor('[aria-label="Closure (makeClosure)"][aria-expanded="false"]');
    await devToolsPage.waitFor('[aria-label="Global"][aria-expanded="false"]');

    const catchValues = await getValuesForScope(devToolsPage, 'Catch block', 0, 1);
    assert.lengthOf(catchValues, 1);
    const catchLines = catchValues[0].split('\n').map(line => line.trim());
    assert.lengthOf(catchLines, 3);
    assert.strictEqual(catchLines[0], 'e: Error: An exception');
    assert.match(catchLines[1], /^at innerFunction \(debugger-expand-scope\.js:\d+:\d+\)$/);
    assert.match(catchLines[2], /^at testFunction \(debugger-expand-scope\.js:\d+:\d+\)$/);

    await waitValuesForScope(devToolsPage, 'Local', 0, [
      'this: Window',
      'innerFunctionLocalVar: 2012',
      'negInf: -Infinity',
      'negZero: -0',
      'x: 2010',
    ]);

    await devToolsPage.click('[aria-label="Closure (makeClosure)"] .scope-chain-sidebar-pane-section-header');

    await devToolsPage.waitFor('[aria-label="Catch block"][aria-expanded="true"]');
    await devToolsPage.waitFor('[aria-label="Local"][aria-expanded="true"]');
    await devToolsPage.waitFor('[aria-label="Closure (makeClosure)"][aria-expanded="true"]');
    await devToolsPage.waitFor('[aria-label="Global"][aria-expanded="false"]');

    const globalSubtitleEl =
        await devToolsPage.waitFor('[aria-label="Global"] .scope-chain-sidebar-pane-section-subtitle');
    try {
      const globalSubtitle = await globalSubtitleEl.evaluate(n => n.textContent);
      assert.strictEqual(globalSubtitle, 'Window');
    } finally {
      await globalSubtitleEl.dispose();
    }

    await waitValuesForScope(devToolsPage, 'Closure (makeClosure)', 0, [
      'makeClosureLocalVar: "local.TextParam"',
      'n: "TextParam"',
    ]);

    const globalValues = await devToolsPage.$$('[aria-label="Global"] + ol .name-and-value');
    try {
      assert.isEmpty(globalValues);
    } finally {
      await Promise.all(globalValues.map(el => el.dispose()));
    }

    await devToolsPage.click(RESUME_BUTTON);
    await devToolsPage.waitForNone(PAUSE_INDICATOR_SELECTOR);
  });
});

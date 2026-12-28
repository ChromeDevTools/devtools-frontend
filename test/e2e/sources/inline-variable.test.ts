// Copyright 2022 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {describe, it} from '../conductor/mocha-interface.js';
import {
  DEBUGGER_PAUSED_EVENT,
  openSourceCodeEditorForFile,
  PAUSE_INDICATOR_SELECTOR,
  RESUME_BUTTON,
  stepIn,
  stepOver,
} from '../helpers/sources-helpers.js';
import type {DevToolsPage} from '../shared/DevToolsPage.js';

async function waitForInlineVariables(devToolsPage: DevToolsPage, expected: string[]): Promise<void> {
  await devToolsPage.waitForFunction(async () => {
    const inlineVariables = await devToolsPage.$$('.cm-variableValues');
    const actual = await Promise.all(inlineVariables.map(e => e.evaluate(e => e.textContent)));
    if (actual.length !== expected.length) {
      return undefined;
    }
    return actual.every((value, index) => value === expected[index]) ? true : undefined;
  });
}

describe('Sources Tab', function() {
  it('shows correct inline variable at definition', async ({devToolsPage, inspectedPage}) => {
    await openSourceCodeEditorForFile(devToolsPage, inspectedPage, 'inline-variable.js', 'inline-variable.html');

    // For each step, which inline variables we expect CodeMirror to show.
    const expectedInlineVariables: string[][] = [
      [],  // The 'debugger;' statement.
      [],  // The first actual statement.
      ['a = {k: 1}'],
      ['a = {k: 1}', 'b = (5) [1, 2, 3, 4, 5]'],
      ['a = {k: 1}', 'b = (5) [1, 2, 3, 4, 5]'],
      ['a = {k: 1}', 'b = (5) [1, 2, 3, 4, 5]', 'c = (100) [empty × 10, 1, empty × 89]'],
      ['a = {k: 2}', 'b = (5) [1, 2, 3, 4, 5]', 'c = (100) [empty × 10, 1, empty × 89]', 'a = {k: 2}'],
      [
        'a = {k: 2, l: Window}',
        'b = (5) [1, 2, 3, 4, 5]',
        'c = (100) [empty × 10, 1, empty × 89]',
        'a = {k: 2, l: Window}',
      ],
      [
        'a = {k: 2, l: Window}',
        'b = (5) [1, 3, 3, 4, 5]',
        'c = (100) [empty × 10, 1, empty × 89]',
        'a = {k: 2, l: Window}',
        'b = (5) [1, 3, 3, 4, 5]',
      ],
      [
        'a = {k: 2, l: Window}',
        'b = (5) [1, 3, body, 4, 5]',
        'c = (100) [empty × 10, 1, empty × 89]',
        'a = {k: 2, l: Window}',
        'b = (5) [1, 3, body, 4, 5]',
      ],
    ];

    await devToolsPage.installEventListener(DEBUGGER_PAUSED_EVENT);
    const scriptEvaluation = inspectedPage.evaluate('testFunction();');
    await devToolsPage.waitFor(PAUSE_INDICATOR_SELECTOR);
    await devToolsPage.waitFor(RESUME_BUTTON);

    for (let i = 0; i < expectedInlineVariables.length; ++i) {
      await waitForInlineVariables(devToolsPage, expectedInlineVariables[i]);
      if (i < expectedInlineVariables.length - 1) {
        await stepOver(devToolsPage, /* checkLineChange= */ false);
      }
    }

    await devToolsPage.click(RESUME_BUTTON);
    await scriptEvaluation;
  });

  it('shows correct inline variables for same-named variables in different functions',
     async ({devToolsPage, inspectedPage}) => {
       await openSourceCodeEditorForFile(devToolsPage, inspectedPage, 'inline-variable-frames.js',
                                         'inline-variable-frames.html');

       // For each step, which inline variables we expect CodeMirror to show.
       const expectedInlineVariables: string[][] = [
         [],  // The 'debugger;' statement.
         [],  // The first actual statement.
         ['sameName = "foo"'],
         ['sameName = "not-foo"'],
         ['sameName = "not-foo"'],
         ['sameName = "foo"'],
       ];

       await devToolsPage.installEventListener(DEBUGGER_PAUSED_EVENT);
       const scriptEvaluation = inspectedPage.evaluate('testFunction();');
       await devToolsPage.waitFor(PAUSE_INDICATOR_SELECTOR);
       await devToolsPage.waitFor(RESUME_BUTTON);

       for (let i = 0; i < expectedInlineVariables.length; ++i) {
         await waitForInlineVariables(devToolsPage, expectedInlineVariables[i]);
         if (i < expectedInlineVariables.length - 1) {
           await stepIn(devToolsPage, /* checkLineChange= */ false);
         }
       }

       await devToolsPage.click(RESUME_BUTTON);
       await scriptEvaluation;
     });
});

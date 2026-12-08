// Copyright 2022 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';

import {describe, it} from '../conductor/mocha-interface.js';
import {
  CONSOLE_SELECTOR,
  CONSOLE_TAB_SELECTOR,
  focusConsolePrompt,
  navigateToConsoleTab,
  typeIntoConsole,
} from '../helpers/console-helpers.js';
import {
  getCallFrameNames,
  openSourceCodeEditorForFile,
  openSourcesPanel,
  PAUSE_INDICATOR_SELECTOR,
  RESUME_BUTTON,
  switchToCallFrame,
  waitForStackTopMatch,
} from '../helpers/sources-helpers.js';

describe('The Sources Tab', () => {
  it('links to the correct origins for eval\'ed resources', async ({devToolsPage, inspectedPage}) => {
    await openSourceCodeEditorForFile(devToolsPage, inspectedPage, 'call-to-foo.js', 'eval-origin.html');
    await devToolsPage.waitFor('.devtools-link[title$="foo.js:3"]');
  });

  it('evaluates console expressions while paused', async ({devToolsPage, inspectedPage}) => {
    const evaluateInConsole = async (expression: string, expectedResults: string[]) => {
      await devToolsPage.click(CONSOLE_TAB_SELECTOR);
      await focusConsolePrompt(devToolsPage);
      await devToolsPage.pasteText(expression);
      await devToolsPage.pressKey('Enter');
      const results = await devToolsPage.waitForFunction(async () => {
        const elements = await devToolsPage.$$(CONSOLE_SELECTOR);
        if (elements.length < expectedResults.length) {
          return undefined;
        }
        const texts = await Promise.all(
            elements.map(el => el.evaluate(node => node.textContent?.trim() ?? '')),
        );
        return texts.some(text => !text) ? undefined : texts;
      });
      assert.deepEqual(results, expectedResults);
    };

    await openSourcesPanel(devToolsPage);
    await inspectedPage.goToHtml(`
      <script>
        var globalVar = { b: 1 };

        function slave(x)
        {
            var y = 20;
            debugger;
        }

        function testFunction()
        {
            var localObject = { a: 300 };
            slave(4000);
        }
      </script>
    `);
    await inspectedPage.evaluate('setTimeout(testFunction, 0)');

    await devToolsPage.waitFor(PAUSE_INDICATOR_SELECTOR);
    await devToolsPage.waitForFunction(async () => {
      const frames = await getCallFrameNames(devToolsPage);
      return frames.length >= 2 && frames[0] === 'slave' && frames[1] === 'testFunction';
    });

    await evaluateInConsole('x + y + globalVar.b', ['4021']);

    await openSourcesPanel(devToolsPage);
    await switchToCallFrame(devToolsPage, 2);

    await evaluateInConsole('localObject.a + globalVar.b', ['4021', '301']);

    await openSourcesPanel(devToolsPage);
    await devToolsPage.click(RESUME_BUTTON);
    await devToolsPage.waitForNone(PAUSE_INDICATOR_SELECTOR);
  });

  it('evaluates console.error on a paused call frame without throwing an exception',
     async ({devToolsPage, inspectedPage}) => {
       await inspectedPage.goToHtml(`<!DOCTYPE html><script>
         function testFunction() {
           var i = 0;
           debugger;
         }
         //# sourceURL=call-frame-error.js
       </script>`);
       await openSourcesPanel(devToolsPage);

       const scriptEvaluation = inspectedPage.evaluate('testFunction();');
       const pausedLocation = await waitForStackTopMatch(devToolsPage, /^call-frame-error\.js:4$/);
       assert.strictEqual(pausedLocation, 'call-frame-error.js:4');

       await navigateToConsoleTab(devToolsPage);
       await focusConsolePrompt(devToolsPage);
       await typeIntoConsole(devToolsPage, 'console.error(42)');

       const consoleOutput = await devToolsPage.waitForFunction(async () => {
         return await devToolsPage.evaluate(() => {
           const commands = Array
                                .from(document.querySelectorAll(
                                    '.console-user-command:not(.console-user-command-result) > .source-code'))
                                .map(el => el.deepTextContent()?.trim() ?? '');
           const errors = Array.from(document.querySelectorAll('.console-error-level .console-message-text'))
                              .map(el => el.deepTextContent()?.trim() ?? '');
           const errorSources =
               Array.from(document.querySelectorAll('.console-error-level .console-message-anchor .devtools-link'))
                   .map(el => el.textContent?.trim() ?? '');
           const results = Array.from(document.querySelectorAll('.console-user-command-result .console-message-text'))
                               .map(el => el.deepTextContent()?.trim() ?? '');
           if (commands.length < 1 || errors.length < 1 || errorSources.length < 1 || results.length < 1 ||
               commands.some(text => !text) || errors.some(text => !text) || errorSources.some(text => !text) ||
               results.some(text => !text)) {
             return undefined;
           }
           return {commands, errors, errorSources, results};
         });
       });
       assert.deepEqual(consoleOutput.commands, ['console.error(42)']);
       assert.deepEqual(consoleOutput.errors, ['42']);
       assert.lengthOf(consoleOutput.errorSources, 1);
       assert.match(consoleOutput.errorSources[0], /^VM\d+:1$/);
       assert.deepEqual(consoleOutput.results, ['undefined']);

       await openSourcesPanel(devToolsPage);
       await devToolsPage.click(RESUME_BUTTON);
       await devToolsPage.waitForNone(PAUSE_INDICATOR_SELECTOR);
       await scriptEvaluation;

       await navigateToConsoleTab(devToolsPage);
       await devToolsPage.waitFor('.console-error-level .console-message-expand-icon');
       await devToolsPage.click('.console-error-level .console-message-expand-icon');
       await devToolsPage.waitForNone('.console-error-level .hidden-stack-trace');

       const errorWrapper = await devToolsPage.waitFor('.console-error-level .console-message-stack-trace-wrapper');
       const stackFrames = await devToolsPage.waitForFunction(async () => {
         const rows = await devToolsPage.$$('.stack-preview-container tbody tr', errorWrapper);
         try {
           const visibleRows = await Promise.all(rows.map(row => row.evaluate(node => {
             if (!node.checkVisibility()) {
               return undefined;
             }
             const link = node.querySelector('td.link .devtools-link');
             if (link && !link.textContent?.trim()) {
               return null;
             }
             return node.textContent?.trim() ?? '';
           })));
           if (visibleRows.some(row => row === null)) {
             return undefined;
           }
           const texts = visibleRows.filter((text): text is string => typeof text === 'string');
           return texts.length >= 2 ? texts : undefined;
         } finally {
           await Promise.all(rows.map(row => row.dispose()));
         }
       });
       assert.isAtLeast(stackFrames.length, 2);
       assert.match(stackFrames[0], /^eval @ VM\d+:1$/);
       assert.strictEqual(stackFrames[1], 'testFunction @ call-frame-error.js:4');
     });
});

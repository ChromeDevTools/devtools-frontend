// Copyright 2022 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';

import {describe, it} from '../conductor/mocha-interface.js';
import {
  CONSOLE_SELECTOR,
  CONSOLE_TAB_SELECTOR,
  focusConsolePrompt,
} from '../helpers/console-helpers.js';
import {
  getCallFrameNames,
  openSourceCodeEditorForFile,
  openSourcesPanel,
  PAUSE_INDICATOR_SELECTOR,
  RESUME_BUTTON,
  switchToCallFrame,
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
});

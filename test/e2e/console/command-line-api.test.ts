// Copyright 2022 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';

import {describe, it} from '../conductor/mocha-interface.js';
import {
  checkCommandResultFunction,
  CONSOLE_ALL_MESSAGES_SELECTOR,
  CONSOLE_SELECTOR,
  focusConsolePrompt,
  getCurrentConsoleMessages,
  navigateToConsoleTab,
  typeIntoConsole,
  waitForConsoleMessagesToBeNonEmpty,
} from '../helpers/console-helpers.js';
import type {DevToolsPage} from '../shared/DevToolsPage.js';
import type {InspectedPage} from '../shared/InspectedPage.js';

async function openConsoleOnTestPage(devToolsPage: DevToolsPage, inspectedPage: InspectedPage) {
  await inspectedPage.goToResource('../resources/console/command-line-api.html');
  await navigateToConsoleTab(devToolsPage);
}

describe('The Console Tab', () => {
  describe('provides a command line API', () => {
    describe('getEventListeners', () => {
      const checkCommand = checkCommandResultFunction(0);

      it('which yields inner listeners correctly', async ({devToolsPage, inspectedPage}) => {
        await openConsoleOnTestPage(devToolsPage, inspectedPage);
        await checkCommand(devToolsPage, 'innerListeners();', '{keydown: Array(2), wheel: Array(1)}', undefined);
      });

      it('which yields inner listeners correctly after removal', async ({devToolsPage, inspectedPage}) => {
        await openConsoleOnTestPage(devToolsPage, inspectedPage);
        await checkCommand(devToolsPage, 'removeInnerListeners(); getEventListeners(innerElement());',
                           '{keydown: Array(1)}', undefined);
      });

      it('which yields the correct event listeners for an element', async ({devToolsPage, inspectedPage}) => {
        await openConsoleOnTestPage(devToolsPage, inspectedPage);
        await checkCommand(devToolsPage, 'getEventListeners(document.getElementById("outer"));',
                           '{mousemove: Array(1), mousedown: Array(1), keydown: Array(1), keyup: Array(1)}', undefined);
      });

      it('which yields the correct event listeners for a button', async ({devToolsPage, inspectedPage}) => {
        await openConsoleOnTestPage(devToolsPage, inspectedPage);
        await checkCommand(devToolsPage, 'getEventListeners(document.getElementById("button"));',
                           '{click: Array(1), mouseover: Array(1)}', undefined);
      });

      it('which yields the correct event listeners for the window object', async ({devToolsPage, inspectedPage}) => {
        await openConsoleOnTestPage(devToolsPage, inspectedPage);
        await checkCommand(devToolsPage, 'getEventListeners(window);', '{popstate: Array(1)}', undefined);
      });

      it('which yields the correct event listeners for an empty element', async ({devToolsPage, inspectedPage}) => {
        await openConsoleOnTestPage(devToolsPage, inspectedPage);
        await checkCommand(devToolsPage, 'getEventListeners(document.getElementById("empty"));', '{}', undefined);
      });

      it('which yields the correct event listeners for an invalid element', async ({devToolsPage, inspectedPage}) => {
        await openConsoleOnTestPage(devToolsPage, inspectedPage);
        await checkCommand(devToolsPage, 'getEventListeners(document.getElementById("invalid"));', '{}', undefined);
      });

      it('which yields the correct event listeners for an empty object', async ({devToolsPage, inspectedPage}) => {
        await openConsoleOnTestPage(devToolsPage, inspectedPage);
        await checkCommand(devToolsPage, 'getEventListeners({});', '{}', undefined);
      });

      it('which yields the correct event listeners are for a null and undefined values',
         async ({devToolsPage, inspectedPage}) => {
           await openConsoleOnTestPage(devToolsPage, inspectedPage);
           await checkCommand(devToolsPage, 'getEventListeners(null);', '{}', undefined);
           await checkCommand(devToolsPage, 'getEventListeners(undefined);', '{}', undefined);
         });
    });

    describe('clear', () => {
      it('clears the console when clear() is evaluated in the console', async ({devToolsPage, inspectedPage}) => {
        await openConsoleOnTestPage(devToolsPage, inspectedPage);
        await focusConsolePrompt(devToolsPage);

        await inspectedPage.evaluate(() => {
          function log() {
            // eslint-disable-next-line no-console
            console.log('one');
            // eslint-disable-next-line no-console
            console.log('two');
            // eslint-disable-next-line no-console
            console.log('three');
          }
          log();
        });

        await waitForConsoleMessagesToBeNonEmpty(devToolsPage, 3);
        const beforeMessages = await getCurrentConsoleMessages(devToolsPage);
        assert.deepEqual(beforeMessages, ['one', 'two', 'three']);

        await typeIntoConsole(devToolsPage, 'clear()');

        await devToolsPage.waitForFunction(async () => {
          return await devToolsPage.evaluate((messagesSelector, resultSelector) => {
            const commandResults = document.querySelectorAll(resultSelector);
            if (commandResults.length !== 1 || !commandResults[0]?.textContent) {
              return false;
            }
            const messages = document.querySelectorAll(messagesSelector);
            return messages.length >= 2 &&
                Array.from(messages).every(message => (message.textContent ?? '').length > 0);
          }, CONSOLE_ALL_MESSAGES_SELECTOR, CONSOLE_SELECTOR);
        });

        const afterMessages = await getCurrentConsoleMessages(devToolsPage);
        assert.deepEqual(afterMessages, ['Console was cleared', 'undefined']);
      });
    });
  });
});

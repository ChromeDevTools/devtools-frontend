// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';

import {describe, it} from '../conductor/mocha-interface.js';
import {
  CONSOLE_MESSAGE_WRAPPER_SELECTOR,
  focusConsolePrompt,
  HIDDEN_STACK_TRACE_SELECTOR,
  navigateToConsoleTab,
} from '../helpers/console-helpers.js';
import type {DevToolsPage} from '../shared/DevToolsPage.js';

interface ConsoleRepeatEntry {
  text: string;
  repeatCount: string|null;
  source: string|null;
  stackRows: string[];
}

async function waitForConsoleRepeatEntries(devToolsPage: DevToolsPage,
                                           expectedCount: number): Promise<ConsoleRepeatEntry[]> {
  return await devToolsPage.waitForFunction(async logger => {
    const result = await devToolsPage.evaluate((selector: string, stackTraceSelector: string, count: number) => {
      const wrappers = Array.from(document.querySelectorAll(selector));
      const summary = wrappers.map(w => `${w.firstElementChild?.className ?? ''}|${w.deepTextContent()?.trim() ?? ''}`);
      if (wrappers.length !== count) {
        return {error: `count=${wrappers.length} expected=${count} summary=${JSON.stringify(summary)}`};
      }
      const entries: ConsoleRepeatEntry[] = [];
      for (const wrapper of wrappers) {
        const textElement = wrapper.querySelector('.console-message-text, .console-user-command > .source-code');
        const text = textElement?.deepTextContent()?.trim() ?? '';
        if (!text) {
          return {error: `empty text summary=${JSON.stringify(summary)}`};
        }
        let stackRows: string[] = [];
        if (wrapper.querySelector('.console-message-expand-icon')) {
          const stackRoot = wrapper.querySelector(stackTraceSelector);
          const rows = Array.from(stackRoot?.shadowRoot?.querySelectorAll('tbody tr') ?? []);
          if (!rows.length) {
            return {error: `empty stack rows summary=${JSON.stringify(summary)}`};
          }
          stackRows = rows.map(row => row.textContent?.trim() ?? '');
          if (stackRows.some(rowText => !rowText)) {
            return {error: `empty stack cell summary=${JSON.stringify(summary)}`};
          }
        }
        const repeatCount = wrapper.querySelector('.console-message-repeat-count')?.textContent?.trim() ?? null;
        const source = wrapper.querySelector('.console-message-anchor')?.deepTextContent()?.trim() ?? null;
        entries.push({text, repeatCount, source, stackRows});
      }
      return {entries};
    }, CONSOLE_MESSAGE_WRAPPER_SELECTOR, HIDDEN_STACK_TRACE_SELECTOR, expectedCount);
    if (typeof result.error === 'string') {
      logger.log(result.error);
      return undefined;
    }
    return result.entries;
  });
}

describe('The Console Tab', () => {
  it('updates repeat counts for identical messages while keeping commands and objects separate',
     async ({devToolsPage, inspectedPage}) => {
       await inspectedPage.goToResource('empty.html');
       await navigateToConsoleTab(devToolsPage);

       const pageScript = [
         'function dumpMessages() {',
         '  for (let i = 0; i < 2; ++i) {',
         '    console.log(\'Message\');',
         '  }',
         '  for (let i = 0; i < 2; ++i) {',
         '    console.log(new Error(\'Message with error\'));',
         '  }',
         '  for (let i = 0; i < 2; ++i) {',
         '    console.error({a: 1});',
         '  }',
         '}',
         'function throwObjects() {',
         '  for (let i = 0; i < 2; ++i) {',
         '    setTimeout(() => { throw {a: 1}; }, 0);',
         '  }',
         '}',
         'function throwPrimitiveValues() {',
         '  for (let i = 0; i < 2; ++i) {',
         '    setTimeout(() => { throw \'Primitive value\'; }, 0);',
         '  }',
         '}',
         'var delayedResolver;',
         'var delayedPromise = new Promise(resolve => {',
         '  delayedResolver = resolve;',
         '});',
         '//# sourceURL=console-repeat-count.js',
       ].join('\n');

       await inspectedPage.evaluate(pageScript);

       // Same command multiple times with no immediate result.
       await focusConsolePrompt(devToolsPage);
       const prompt = await devToolsPage.waitFor('[aria-label="Console prompt"]');
       for (const expectedCount of [1, 2]) {
         await devToolsPage.pasteText('await delayedPromise');
         await devToolsPage.waitForFunction(() => prompt.evaluate(el => el.textContent === 'await delayedPromise'));
         await devToolsPage.pressKey('Enter');
         await waitForConsoleRepeatEntries(devToolsPage, expectedCount);
       }
       assert.deepEqual(await waitForConsoleRepeatEntries(devToolsPage, 2), [
         {text: 'await delayedPromise', repeatCount: null, source: null, stackRows: []},
         {text: 'await delayedPromise', repeatCount: null, source: null, stackRows: []},
       ]);

       // Multiple results with the same value do not coalesce.
       await inspectedPage.evaluate('delayedResolver()');
       assert.deepEqual(await waitForConsoleRepeatEntries(devToolsPage, 4), [
         {text: 'await delayedPromise', repeatCount: null, source: null, stackRows: []},
         {text: 'await delayedPromise', repeatCount: null, source: null, stackRows: []},
         {text: 'undefined', repeatCount: null, source: null, stackRows: []},
         {text: 'undefined', repeatCount: null, source: null, stackRows: []},
       ]);

       await inspectedPage.evaluate([
         'dumpMessages();',
         'throwPrimitiveValues();',
         'throwObjects();',
         '//# sourceURL=console-repeat-count-caller.js',
       ].join('\n'));

       assert.deepEqual(await waitForConsoleRepeatEntries(devToolsPage, 11), [
         {text: 'await delayedPromise', repeatCount: null, source: null, stackRows: []},
         {text: 'await delayedPromise', repeatCount: null, source: null, stackRows: []},
         {text: 'undefined', repeatCount: null, source: null, stackRows: []},
         {text: 'undefined', repeatCount: null, source: null, stackRows: []},
         {text: 'Message', repeatCount: '2', source: 'console-repeat-count.js:3', stackRows: []},
         {
           text: 'Error: Message with error\n' +
               '    at dumpMessages (console-repeat-count.js:6:17)\n' +
               '    at console-repeat-count-caller.js:1:1',
           repeatCount: '2',
           source: 'console-repeat-count.js:6',
           stackRows: [],
         },
         {
           text: '{a: 1}',
           repeatCount: null,
           source: 'console-repeat-count.js:9',
           stackRows: [
             'dumpMessages @ console-repeat-count.js:9',
             '(anonymous) @ console-repeat-count-caller.js:1',
           ],
         },
         {
           text: '{a: 1}',
           repeatCount: null,
           source: 'console-repeat-count.js:9',
           stackRows: [
             'dumpMessages @ console-repeat-count.js:9',
             '(anonymous) @ console-repeat-count-caller.js:1',
           ],
         },
         {
           text: 'Uncaught Primitive value',
           repeatCount: '2',
           source: 'console-repeat-count.js:19',
           stackRows: [
             '(anonymous) @ console-repeat-count.js:19',
             'setTimeout',
             'throwPrimitiveValues @ console-repeat-count.js:19',
             '(anonymous) @ console-repeat-count-caller.js:2',
           ],
         },
         {
           text: 'Uncaught {a: 1}',
           repeatCount: null,
           source: 'console-repeat-count.js:14',
           stackRows: [
             '(anonymous) @ console-repeat-count.js:14',
             'setTimeout',
             'throwObjects @ console-repeat-count.js:14',
             '(anonymous) @ console-repeat-count-caller.js:3',
           ],
         },
         {
           text: 'Uncaught {a: 1}',
           repeatCount: null,
           source: 'console-repeat-count.js:14',
           stackRows: [
             '(anonymous) @ console-repeat-count.js:14',
             'setTimeout',
             'throwObjects @ console-repeat-count.js:14',
             '(anonymous) @ console-repeat-count-caller.js:3',
           ],
         },
       ]);
     });
});

// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';

import {describe, it} from '../conductor/mocha-interface.js';
import {
  CONSOLE_MESSAGE_WRAPPER_SELECTOR,
  navigateToConsoleTab,
  STACK_PREVIEW_CONTAINER,
} from '../helpers/console-helpers.js';

describe('The Console Tab', () => {
  it('dumps console.assert() messages and stack traces with source URLs and line numbers',
     async ({devToolsPage, inspectedPage}) => {
       await navigateToConsoleTab(devToolsPage);
       await inspectedPage.goToHtml([
         '<script>',
         'function b() {',
         '  console.assert(false, 1);',
         '  console.assert(false, "a", "b");',
         '}',
         'function a() {',
         '  b();',
         '}',
         'setTimeout(a, 0);',
         '//# sourceURL=console-assert.js',
         '</script>',
       ].join('\n'));

       await devToolsPage.waitForFunction(async () => {
         return await devToolsPage.evaluate(selector => {
           const elements = Array.from(document.querySelectorAll(selector));
           return elements.length === 2 &&
               elements.every(
                   el => Boolean(el.querySelector('.console-message-stack-trace-wrapper [aria-expanded="false"]')));
         }, CONSOLE_MESSAGE_WRAPPER_SELECTOR);
       }, undefined, 'Waiting for two collapsed console.assert messages');

       const wrappers = await devToolsPage.$$(CONSOLE_MESSAGE_WRAPPER_SELECTOR);
       assert.lengthOf(wrappers, 2);
       for (const wrapper of wrappers) {
         await devToolsPage.click('.console-message-text', {root: wrapper});
       }

       const actualMessages = await devToolsPage.waitForFunction(async () => {
         return await devToolsPage.evaluate((wrapperSelector, stackPreviewSelector) => {
           const elements = Array.from(document.querySelectorAll(wrapperSelector));
           if (elements.length !== 2) {
             return undefined;
           }
           const results = [];
           for (const wrapper of elements) {
             const expanded = wrapper.querySelector('.console-message-stack-trace-wrapper [aria-expanded="true"]');
             const hidden = wrapper.querySelector('.hidden-stack-trace');
             if (!expanded || hidden) {
               return undefined;
             }
             const isError = wrapper.classList.contains('console-error-level');
             const anchor = wrapper.querySelector('.source-code > .console-message-anchor')?.textContent?.trim() ?? '';
             const text = wrapper.querySelector('.source-code > .console-message-text')?.textContent?.trim() ?? '';
             const stackWidget = wrapper.querySelector(
                 '.console-message-stack-trace-wrapper > [role="group"] > devtools-widget[data-console-selectable]');
             const rows =
                 Array.from(stackWidget?.shadowRoot?.querySelectorAll(`${stackPreviewSelector} tbody tr`) ?? []);
             if (!anchor || !text || rows.length < 4) {
               return undefined;
             }
             const stackRows = [];
             for (const row of rows) {
               const rowText = row.textContent?.trim() ?? '';
               if (!row.checkVisibility() || !rowText) {
                 return undefined;
               }
               stackRows.push(rowText);
             }
             results.push({isError, anchor, text, stackRows});
           }
           return results;
         }, CONSOLE_MESSAGE_WRAPPER_SELECTOR, STACK_PREVIEW_CONTAINER);
       }, undefined, 'Waiting for expanded console.assert messages and stack trace rows');

       assert.deepEqual(actualMessages, [
         {
           isError: true,
           anchor: 'console-assert.js:3',
           text: 'Assertion failed: 1',
           stackRows: [
             'b @ console-assert.js:3',
             'a @ console-assert.js:7',
             'setTimeout',
             '(anonymous) @ console-assert.js:9',
           ],
         },
         {
           isError: true,
           anchor: 'console-assert.js:4',
           text: 'Assertion failed: a b',
           stackRows: [
             'b @ console-assert.js:4',
             'a @ console-assert.js:7',
             'setTimeout',
             '(anonymous) @ console-assert.js:9',
           ],
         },
       ]);
     });
});

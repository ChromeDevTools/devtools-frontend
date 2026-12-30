// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';

import {describe, it} from '../conductor/mocha-interface.js';
import {
  getStructuredConsoleMessages,
  navigateToConsoleTab,
  STACK_PREVIEW_CONTAINER,
  toggleShowFetchAndXhr4xxErrors,
} from '../helpers/console-helpers.js';

describe('The Console Tab', () => {
  it('logs asynchronous call stacks for a failed XHR network initiator', async ({devToolsPage, inspectedPage}) => {
    await inspectedPage.goToResource('empty.html');
    await navigateToConsoleTab(devToolsPage);
    await toggleShowFetchAndXhr4xxErrors(devToolsPage);

    await inspectedPage.evaluate(() => {
      eval([
        'function testFunction() {',
        '  console.clear();',
        '  setTimeout(timeout1, 0);',
        '}',
        'function timeout1() {',
        '  setTimeout(timeout2, 0);',
        '}',
        'function timeout2() {',
        '  sendXHR();',
        '}',
        'function sendXHR() {',
        '  var xhr = new XMLHttpRequest();',
        '  xhr.open("POST", "/failure/foo", true /* async */);',
        '  xhr.send();',
        '}',
        'testFunction();',
        '//# sourceURL=async-callstack-network-initiator.js',
      ].join('\n'));
    });

    const expectedErrorMessage = `POST https://localhost:${inspectedPage.serverPort}/failure/foo 404 (Not Found)`;
    const messages = await devToolsPage.waitForFunction(async () => {
      const consoleMessages = await getStructuredConsoleMessages(devToolsPage);
      return consoleMessages.length === 2 && consoleMessages[0]?.message === 'Console was cleared' &&
              Boolean(consoleMessages[0]?.source?.trim()) && consoleMessages[1]?.message === expectedErrorMessage &&
              Boolean(consoleMessages[1]?.source?.trim()) && Boolean(consoleMessages[1]?.stackPreview) ?
          consoleMessages :
          undefined;
    });

    assert.lengthOf(messages, 2);
    assert.deepEqual(messages[0], {
      message: 'Console was cleared',
      messageClasses: 'console-message',
      repeatCount: null,
      source: 'async-callstack-network-initiator.js:2',
      stackPreview: null,
      wrapperClasses: 'console-message-wrapper console-from-api console-info-level',
    });

    const errorMessage = messages[1];
    assert.exists(errorMessage);
    assert.strictEqual(errorMessage.message, expectedErrorMessage);
    assert.strictEqual(errorMessage.messageClasses, 'console-message');
    assert.isNull(errorMessage.repeatCount);
    assert.strictEqual(errorMessage.source, 'async-callstack-network-initiator.js:14');
    assert.strictEqual(errorMessage.wrapperClasses, 'console-message-wrapper console-error-level');
    assert.deepEqual(errorMessage.stackPreview?.split('\n').slice(0, 8), [
      '',
      'sendXHR @ async-callstack-network-initiator.js:14',
      'timeout2 @ async-callstack-network-initiator.js:9',
      'setTimeout',
      'timeout1 @ async-callstack-network-initiator.js:6',
      'setTimeout',
      'testFunction @ async-callstack-network-initiator.js:3',
      'eval @ async-callstack-network-initiator.js:16',
    ]);

    const errorWrapper = await devToolsPage.waitFor('.console-error-level');
    await devToolsPage.click('.console-message-expand-icon', {root: errorWrapper});
    await devToolsPage.waitFor('[aria-expanded="true"]', errorWrapper);
    const stack = await devToolsPage.waitFor(STACK_PREVIEW_CONTAINER, errorWrapper);
    const expectedRows = [
      {text: '\nsendXHR @ async-callstack-network-initiator.js:14', visible: true},
      {text: '\ntimeout2 @ async-callstack-network-initiator.js:9', visible: true},
      {text: '\nsetTimeout', visible: true},
      {text: '\ntimeout1 @ async-callstack-network-initiator.js:6', visible: true},
      {text: '\nsetTimeout', visible: true},
      {text: '\ntestFunction @ async-callstack-network-initiator.js:3', visible: true},
      {text: '\neval @ async-callstack-network-initiator.js:16', visible: true},
    ];
    const expandedRows = await devToolsPage.waitForFunction(async () => {
      const stackTraceRows = await devToolsPage.evaluate(stackElement => {
        return Array.from(stackElement.querySelectorAll('tr'))
            .map(node => ({text: node.textContent, visible: node.checkVisibility()}));
      }, stack);
      return stackTraceRows.length >= expectedRows.length &&
              stackTraceRows.slice(0, expectedRows.length).every(row => row.visible) ?
          stackTraceRows :
          undefined;
    });
    assert.deepEqual(expandedRows.slice(0, expectedRows.length), expectedRows);
  });
});

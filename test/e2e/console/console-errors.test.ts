// Copyright 2021 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';

import {describe, it} from '../conductor/mocha-interface.js';
import {
  focusConsolePrompt,
  getStructuredConsoleMessages,
  navigateToConsoleTab,
  showVerboseMessages,
  STACK_PREVIEW_CONTAINER,
  toggleShowFetchAndXhr4xxErrors,
  waitForConsoleMessagesToBeNonEmpty,
} from '../helpers/console-helpers.js';
import {
  increaseTimeoutForPerfPanel,
} from '../helpers/performance-helpers.js';

describe('The Console\'s errors', function() {
  increaseTimeoutForPerfPanel(this);
  it('picks up custom exception names ending with \'Error\' and symbolizes stack traces according to source maps',
     async ({
       devToolsPage,
       inspectedPage,
     }) => {
       await inspectedPage.goToResource('sources/error-with-sourcemap.html');
       await navigateToConsoleTab(devToolsPage);
       await showVerboseMessages(devToolsPage);
       await devToolsPage.waitForFunction(async () => {
         const messages = await getStructuredConsoleMessages(devToolsPage);
         if (messages.length !== 1) {
           return false;
         }
         const [{message}] = messages;
         return /^MyError.*error-with-sourcemap.ts:6/.test((message as string).replace('\n', ''));
       });
     });

  it('correctly symbolizes stack traces with async frames for anonymous functions', async ({
                                                                                      devToolsPage,
                                                                                      inspectedPage,
                                                                                    }) => {
    await inspectedPage.goToResource('console/error-with-async-frame.html');
    await navigateToConsoleTab(devToolsPage);
    await showVerboseMessages(devToolsPage);
    await devToolsPage.waitForFunction(async () => {
      const messages = await getStructuredConsoleMessages(devToolsPage);
      if (messages.length !== 1) {
        return false;
      }
      const [{message}] = messages;
      return message === `Error
    at foo (async.js:2:46)
    at async async.js:3:21`;
    });
  });

  it('shows errors to load a resource', async ({
                                          devToolsPage,
                                          inspectedPage,
                                        }) => {
    await inspectedPage.goToResource('console/resource-errors.html');
    await navigateToConsoleTab(devToolsPage);
    await showVerboseMessages(devToolsPage);
    await waitForConsoleMessagesToBeNonEmpty(devToolsPage, 4);
    const defaultMessages = await getStructuredConsoleMessages(devToolsPage);
    defaultMessages.sort((m1, m2) => (m1.message as string).localeCompare(m2.message as string));
    assert.deepEqual(defaultMessages, [
      {
        message: `GET https://localhost:${
            inspectedPage.serverPort}/test/e2e/resources/missing.css net::ERR_ABORTED 404 (Not Found)`,
        messageClasses: 'console-message',
        repeatCount: null,
        source: 'resource-errors-iframe.html:3',
        stackPreview: null,
        wrapperClasses: 'console-message-wrapper console-error-level',
      },
      {
        message: `GET https://localhost:${
            inspectedPage.serverPort}/test/e2e/resources/non-existent-iframe.html 404 (Not Found)`,
        messageClasses: 'console-message',
        repeatCount: null,
        source: 'resource-errors-iframe.html:8',
        stackPreview: null,
        wrapperClasses: 'console-message-wrapper console-error-level',
      },
      {
        message: `GET https://localhost:${
            inspectedPage.serverPort}/test/e2e/resources/non-existent-script.js net::ERR_ABORTED 404 (Not Found)`,
        messageClasses: 'console-message',
        repeatCount: null,
        source: 'resource-errors-iframe.html:4',
        stackPreview: null,
        wrapperClasses: 'console-message-wrapper console-error-level',
      },
      {
        message: 'GET unknown-scheme://foo net::ERR_UNKNOWN_URL_SCHEME',
        messageClasses: 'console-message',
        repeatCount: null,
        source: 'unknown-scheme://foo:1',
        stackPreview: `
Image
performActions @ resource-errors.html:8
(anonymous) @ resource-errors.html:30`,
        wrapperClasses: 'console-message-wrapper console-error-level',
      },
    ]);

    await toggleShowFetchAndXhr4xxErrors(devToolsPage);
    await waitForConsoleMessagesToBeNonEmpty(devToolsPage, 5);
    const messages = await getStructuredConsoleMessages(devToolsPage);
    messages.sort((m1, m2) => (m1.message as string).localeCompare(m2.message as string));
    assert.deepEqual(messages, [
      {
        message: `GET https://localhost:${
            inspectedPage.serverPort}/test/e2e/resources/console/non-existent-xhr 404 (Not Found)`,
        messageClasses: 'console-message',
        repeatCount: null,
        source: 'resource-errors.html:20',
        stackPreview: `
loadXHR @ resource-errors.html:20
step2 @ resource-errors.html:12`,
        wrapperClasses: 'console-message-wrapper console-error-level',
      },
      {
        message: `GET https://localhost:${
            inspectedPage.serverPort}/test/e2e/resources/missing.css net::ERR_ABORTED 404 (Not Found)`,
        messageClasses: 'console-message',
        repeatCount: null,
        source: 'resource-errors-iframe.html:3',
        stackPreview: null,
        wrapperClasses: 'console-message-wrapper console-error-level',
      },
      {
        message: `GET https://localhost:${
            inspectedPage.serverPort}/test/e2e/resources/non-existent-iframe.html 404 (Not Found)`,
        messageClasses: 'console-message',
        repeatCount: null,
        source: 'resource-errors-iframe.html:8',
        stackPreview: null,
        wrapperClasses: 'console-message-wrapper console-error-level',
      },
      {
        message: `GET https://localhost:${
            inspectedPage.serverPort}/test/e2e/resources/non-existent-script.js net::ERR_ABORTED 404 (Not Found)`,
        messageClasses: 'console-message',
        repeatCount: null,
        source: 'resource-errors-iframe.html:4',
        stackPreview: null,
        wrapperClasses: 'console-message-wrapper console-error-level',
      },
      {
        message: 'GET unknown-scheme://foo net::ERR_UNKNOWN_URL_SCHEME',
        messageClasses: 'console-message',
        repeatCount: null,
        source: 'unknown-scheme://foo:1',
        stackPreview: `
Image
performActions @ resource-errors.html:8
(anonymous) @ resource-errors.html:30`,
        wrapperClasses: 'console-message-wrapper console-error-level',
      },
    ]);
  });

  it('shows Error.cause', async ({
                            devToolsPage,
                            inspectedPage,
                          }) => {
    await inspectedPage.goToResource('sources/error-with-cause.html');
    await navigateToConsoleTab(devToolsPage);
    await showVerboseMessages(devToolsPage);
    await waitForConsoleMessagesToBeNonEmpty(devToolsPage, /* numberOfMessages */ 1);

    const messages = await getStructuredConsoleMessages(devToolsPage);
    assert.lengthOf(messages, 1);
    assert.strictEqual(messages[0].message, `Uncaught Error: rethrower
    at caller (error-with-cause.html:20:13)
    at error-with-cause.html:24:3Caused by: Error: original
    at foo (error-with-cause.html:9:11)
    at bar (error-with-cause.html:13:5)
    at caller (error-with-cause.html:18:7)
    at error-with-cause.html:24:3`);
  });

  it('renders caught SyntaxError inline with location fallback', async ({
                                                                   devToolsPage,
                                                                   inspectedPage,
                                                                 }) => {
    await navigateToConsoleTab(devToolsPage);
    await inspectedPage.evaluate(() => {
      try {
        // Note: the `//# sourceURL` must be same-origin with the inspected page, since
        // cross-origin annotations are ignored to prevent URL spoofing (b/553931271).
        eval('function syntaxErrorDemo() { const class = 1; } \n//# sourceURL=buggy-script.js');
      } catch (e) {
        console.error(e);
      }
    });

    await waitForConsoleMessagesToBeNonEmpty(devToolsPage, 1);
    const messages = await getStructuredConsoleMessages(devToolsPage);
    assert.lengthOf(messages, 1);
    const firstMessage = messages[0];
    assert.exists(firstMessage);
    const message = firstMessage.message;
    assert.exists(message);
    const lines = message.split('\n');
    assert.isAtLeast(lines.length, 2);
    assert.strictEqual(lines[0], 'SyntaxError: Unexpected token \'class\' (at buggy-script.js:1:36)');
    for (let i = 1; i < lines.length; i++) {
      assert.notInclude(lines[i], '(at buggy-script.js:1:36)');
    }
  });

  it('reports exception object and stack trace when evaluating in console', async ({devToolsPage}) => {
    await navigateToConsoleTab(devToolsPage);
    await focusConsolePrompt(devToolsPage);

    const expression = [
      '        function foo()',
      '        {',
      '            throw {a:239};',
      '        }',
      '        function boo()',
      '        {',
      '            foo();',
      '        }',
      '        boo();',
    ].join('\n');

    await devToolsPage.pasteText(expression);
    await devToolsPage.waitForFunction(async () => {
      const prompt = await devToolsPage.waitFor('[aria-label="Console prompt"]');
      return await prompt.evaluate(el => Boolean(el.textContent?.includes('boo();')));
    });
    await devToolsPage.pressKey('Enter');

    await waitForConsoleMessagesToBeNonEmpty(devToolsPage, 1);
    const commandText =
        await (await devToolsPage.waitFor('.console-user-command .source-code')).evaluate(el => el.textContent);
    assert.strictEqual(commandText, expression);

    const messages = await getStructuredConsoleMessages(devToolsPage);
    assert.lengthOf(messages, 2);
    assert.isTrue(messages[1].wrapperClasses.includes('console-error-level'));
    assert.strictEqual(messages[1].message, 'Uncaught {a: 239}');

    const vmIdMatch = messages[1].source?.match(/^(VM\d+):3$/);
    assert.exists(vmIdMatch, `Expected VM<id>:3 source anchor, got: ${messages[1].source}`);
    const vmId = vmIdMatch[1];

    const stackToggle = await devToolsPage.waitFor('.console-message-stack-trace-wrapper > [aria-expanded="false"]');
    await stackToggle.click();
    await devToolsPage.waitFor('.console-message-stack-trace-wrapper > [aria-expanded="true"]');
    const stackHost = await devToolsPage.waitFor(
        `.console-message-stack-trace-wrapper > :not(.hidden-stack-trace) ${STACK_PREVIEW_CONTAINER}`);

    const stackTraceRows = await devToolsPage.waitForFunction(async () => {
      const rows = await devToolsPage.evaluate(host => {
        const table = host.shadowRoot?.querySelector('table.stack-preview-container');
        if (!table) {
          return [];
        }
        return Array.from(table.querySelectorAll('tbody tr'))
            .map(node => ({text: node.textContent, visible: node.checkVisibility()}));
      }, stackHost);
      return rows.length > 0 && rows.every(row => row.visible) ? rows : undefined;
    });
    assert.deepEqual(stackTraceRows, [
      {text: `\nfoo @ ${vmId}:3`, visible: true},
      {text: `\nboo @ ${vmId}:7`, visible: true},
      {text: `\n(anonymous) @ ${vmId}:9`, visible: true},
    ]);
  });
});

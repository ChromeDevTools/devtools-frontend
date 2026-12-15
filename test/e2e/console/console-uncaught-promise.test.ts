// Copyright 2022 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {describe, it} from '../conductor/mocha-interface.js';
import {
  checkCommandStacktrace,
  CONSOLE_ALL_MESSAGES_SELECTOR,
  navigateToConsoleTab,
  typeIntoConsoleAndWaitForResult,
} from '../helpers/console-helpers.js';

describe('The Console Tab', () => {
  it('is able to log uncaught promise rejections into console', async ({devToolsPage, inspectedPage}) => {
    await inspectedPage.goToResource('../resources/console/console-uncaught-promise.html');
    await navigateToConsoleTab(devToolsPage);

    await checkCommandStacktrace(devToolsPage, 'await promiseTest1();', `
        promiseTest1 @ console-uncaught-promise.html:3
        (anonymous) @ VM26:1
      `,
                                 2, 0);

    await checkCommandStacktrace(devToolsPage, 'await promiseTest2();', `
        promiseTest2 @ console-uncaught-promise.html:23
        (anonymous) @ VM44:1
      `,
                                 2, 0);

    await checkCommandStacktrace(devToolsPage, 'await promiseTest3();', `
        throwDOMException	@	console-uncaught-promise.html:39
        catcher	@	console-uncaught-promise.html:32
        Promise.catch
        promiseTest3	@	console-uncaught-promise.html:31
        (anonymous)	@	VM66:1
      `,
                                 2, 0);

    await checkCommandStacktrace(devToolsPage, 'await promiseTest4();', `
        promiseTest4	@	console-uncaught-promise.html:44
        (anonymous)	@	VM86:1
      `,
                                 2, 0);

    await checkCommandStacktrace(devToolsPage, 'await promiseTest5();', `
        promiseTest5	@	console-uncaught-promise.html:48
        (anonymous)	@	VM104:1
      `,
                                 2, 0);

    await checkCommandStacktrace(devToolsPage, 'await promiseTest6();', `
        promiseTest6	@	console-uncaught-promise.html:52
        (anonymous)	@	VM122:1
      `,
                                 2, 0);

    await checkCommandStacktrace(devToolsPage, 'await promiseTest7();', `
        promiseTest7	@	console-uncaught-promise.html:56
        (anonymous)	@	VM138:1
      `,
                                 2, 0);

    await checkCommandStacktrace(devToolsPage, 'await promiseTest8();', `
        promiseTest8	@	console-uncaught-promise.html:60
        (anonymous)	@	VM150:1
      `,
                                 2, 0);

    const expectedMessages = [
      'A bad HTTP response code (404) was received when fetching the script.',
      `Uncaught (in promise) TypeError: Failed to register a ServiceWorker for scope ('https://localhost:${
          inspectedPage.serverPort}/test/e2e/resources/console/') with script ('https://localhost:${
          inspectedPage
              .serverPort}/test/e2e/resources/console/404'): A bad HTTP response code (404) was received when fetching the script.`,
    ];
    await typeIntoConsoleAndWaitForResult(devToolsPage, 'await promiseTest9();', 3, undefined);
    await devToolsPage.waitForFunction(async logger => {
      const lastMessages =
          (await devToolsPage.evaluate(
               selector => Array.from(document.querySelectorAll(selector)).map(message => message.deepTextContent()),
               CONSOLE_ALL_MESSAGES_SELECTOR))
              .slice(-3);
      if (expectedMessages.every(expected => lastMessages.includes(expected))) {
        return true;
      }
      logger.log(`promiseTest9 messages: ${JSON.stringify(lastMessages)}`);
      return false;
    });
  });
});

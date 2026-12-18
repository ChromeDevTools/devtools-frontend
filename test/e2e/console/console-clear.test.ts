// Copyright 2020 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';

import {describe, it} from '../conductor/mocha-interface.js';
import {
  CONSOLE_SETTINGS_SELECTOR,
  CONSOLE_SIDEBAR_SELECTOR,
  CONSOLE_TAB_SELECTOR,
  focusConsolePrompt,
  getCurrentConsoleMessages,
  navigateToConsoleTab,
  typeIntoConsole,
  typeIntoConsoleAndWaitForResult,
  waitForConsoleMessagesToBeNonEmpty,
  waitForLastConsoleMessageToHaveContent,
} from '../helpers/console-helpers.js';
import type {DevToolsPage} from '../shared/DevToolsPage.js';
import type {InspectedPage} from '../shared/InspectedPage.js';

const KEEP_LOG_CHECKBOX_SELECTOR = 'devtools-checkbox[jslog*="preserve-console-log"]';

async function logMessages(devToolsPage: DevToolsPage, inspectedPage: InspectedPage): Promise<void> {
  await inspectedPage.evaluate(() => {
    // eslint-disable-next-line no-console
    console.log('one');
    // eslint-disable-next-line no-console
    console.log('two');
    // eslint-disable-next-line no-console
    console.log('three');
  });
  await waitForConsoleMessagesToBeNonEmpty(devToolsPage, 3);
  assert.deepEqual(await getCurrentConsoleMessages(devToolsPage), ['one', 'two', 'three']);
}

async function enableKeepLog(devToolsPage: DevToolsPage): Promise<void> {
  await devToolsPage.click(CONSOLE_SETTINGS_SELECTOR);
  const settingsPane = await devToolsPage.waitFor('.console-settings-pane:not([hidden])');
  const preserveLogCheckbox = await devToolsPage.waitFor(KEEP_LOG_CHECKBOX_SELECTOR, settingsPane);
  const checkbox = await devToolsPage.waitFor<HTMLInputElement>('input[type="checkbox"]', preserveLogCheckbox);
  if (!(await checkbox.evaluate(el => el.checked))) {
    await devToolsPage.click('input[type="checkbox"]', {root: preserveLogCheckbox});
  }
  await devToolsPage.waitFor('input[type="checkbox"]:checked', preserveLogCheckbox);
}

describe('The Console Tab', function() {
  it('is cleared via the console.clear() method', async ({devToolsPage, inspectedPage}) => {
    await devToolsPage.click(CONSOLE_TAB_SELECTOR);
    await focusConsolePrompt(devToolsPage);

    // eslint-disable-next-line no-console
    await inspectedPage.evaluate(() => console.log('target'));

    await typeIntoConsoleAndWaitForResult(devToolsPage, '1;', 1, undefined);
    await typeIntoConsoleAndWaitForResult(devToolsPage, '2;', 1, undefined);
    await typeIntoConsoleAndWaitForResult(devToolsPage, '3;', 1, undefined);

    const evaluateResults = await devToolsPage.evaluate(() => {
      return Array.from(document.querySelectorAll('.console-user-command-result')).map(node => node.textContent);
    });
    assert.deepEqual(evaluateResults, ['1', '2', '3'], 'did not find expected output in the console');

    await typeIntoConsole(devToolsPage, 'console.clear();');

    await devToolsPage.waitForFunction(async () => {
      return await devToolsPage.evaluate(() => document.querySelectorAll('.console-user-command-result').length === 1);
    });

    const clearResult = await devToolsPage.evaluate(() => {
      const result = document.querySelector('.console-user-command-result');
      if (!result) {
        throw new Error('Could not find user command result in the DOM.');
      }
      return result.textContent;
    });
    assert.strictEqual(clearResult, 'undefined', 'the result of clear was not undefined');

    // Check that the sidebar is also cleared.
    await devToolsPage.click('[aria-label="Show Console sidebar"]');
    await devToolsPage.waitFor(CONSOLE_SIDEBAR_SELECTOR);
    const entriesText = await devToolsPage.waitForFunction(async () => {
      // Find the sidebar element explicitly inside the polling loop, in case lit removes and recreates elements
      const sideBarHandle = await devToolsPage.$(CONSOLE_SIDEBAR_SELECTOR);
      if (!sideBarHandle) {
        return false;
      }
      const treeOutlineHandle = await devToolsPage.waitFor('.tree-outline', sideBarHandle);
      const entries = await devToolsPage.$$('li', treeOutlineHandle);
      if (entries.length === 0) {
        return false;
      }
      const text = await Promise.all(entries.map(e => e.evaluate(e => e.innerText as string)));
      if (text.length > 0 && text[0] === '1 message') {
        return text;
      }
      return false;
    });

    assert.deepEqual(entriesText, [
      '1 message',
      '<other> 1',
      '1 user message',
      '<other> 1',
      'No errors',
      'No warnings',
      '1 info',
      '<other> 1',
      'No verbose',
    ]);
  });

  it('is cleared when calling console.clear() from the inspected page', async ({devToolsPage, inspectedPage}) => {
    await navigateToConsoleTab(devToolsPage);
    await logMessages(devToolsPage, inspectedPage);

    // eslint-disable-next-line no-console
    await inspectedPage.evaluate(() => console.clear());

    await waitForLastConsoleMessageToHaveContent(devToolsPage, 'Console was cleared');
    assert.deepEqual(await getCurrentConsoleMessages(devToolsPage), ['Console was cleared']);
  });

  it('does not clear messages when Keep log is enabled', async ({devToolsPage, inspectedPage}) => {
    await navigateToConsoleTab(devToolsPage);
    await logMessages(devToolsPage, inspectedPage);

    await enableKeepLog(devToolsPage);

    // eslint-disable-next-line no-console
    await inspectedPage.evaluate(() => console.clear());

    await waitForLastConsoleMessageToHaveContent(devToolsPage, 'console.clear() was prevented due to \'Keep log\'');
    assert.deepEqual(await getCurrentConsoleMessages(devToolsPage), [
      'one',
      'two',
      'three',
      'console.clear() was prevented due to \'Keep log\'',
    ]);
  });
});

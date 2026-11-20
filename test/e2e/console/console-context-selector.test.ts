// Copyright 2022 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import type * as puppeteer from 'puppeteer-core';

import {describe, it} from '../conductor/mocha-interface.js';
import {
  CONSOLE_ALL_MESSAGES_SELECTOR,
  CONSOLE_SETTINGS_SELECTOR,
  navigateToConsoleTab,
  waitForConsoleMessagesToBeNonEmpty,
} from '../helpers/console-helpers.js';
import {openSourcesPanel, RESUME_BUTTON} from '../helpers/sources-helpers.js';
import type {DevToolsPage} from '../shared/DevToolsPage.js';

const FRAME_CONTEXT_LABEL = 'myframe (context-selector-inner.html)';
const SELECTED_CONTEXT_ONLY_CHECKBOX_SELECTOR =
    '.console-settings-pane devtools-checkbox[jslog*="selected-context-filter-enabled"]';

async function findMenuItemWithText(text: string, menuItems: Array<puppeteer.ElementHandle<Element>>,
                                    devToolsPage: DevToolsPage) {
  for (const menuItem of menuItems) {
    if (await devToolsPage.$textContent(text, menuItem)) {
      return menuItem;
    }
  }
  return null;
}

async function clickMenuAndWaitForItemsWithText(menuSelector: string, itemLabels: string[],
                                                devToolsPage: DevToolsPage) {
  const result = await devToolsPage.waitForFunction(async () => {
    await devToolsPage.click(menuSelector);
    const menuItems = await devToolsPage.waitForManyWithTries('[role=menuitem]', 1, 3, undefined, undefined, undefined);
    if (!menuItems) {
      return null;
    }
    const selectedItems: Array<puppeteer.ElementHandle<Element>> = [];
    for (const itemText of itemLabels) {
      const itemForLabel = await findMenuItemWithText(itemText, menuItems, devToolsPage);
      if (!itemForLabel) {
        return null;
      }
      selectedItems.push(itemForLabel);
    }
    return selectedItems;
  });
  assert.exists(result);
  return result;
}

async function getVisibleConsoleMessageTexts(devToolsPage: DevToolsPage): Promise<string[]> {
  return await devToolsPage.evaluate(selector => {
    return Array.from(document.querySelectorAll(selector)).map(message => message.deepTextContent() ?? '');
  }, CONSOLE_ALL_MESSAGES_SELECTOR);
}

async function waitForVisibleConsoleMessages(devToolsPage: DevToolsPage,
                                             predicate: (texts: string[]) => boolean): Promise<string[]> {
  const result = await devToolsPage.waitForFunction(async () => {
    const texts = await getVisibleConsoleMessageTexts(devToolsPage);
    return texts.length > 0 && texts.every(text => text !== '') && predicate(texts) ? texts : null;
  });
  assert.exists(result);
  return result;
}

async function isSelectedContextOnlyChecked(devToolsPage: DevToolsPage): Promise<boolean> {
  const checkbox = await devToolsPage.waitFor(SELECTED_CONTEXT_ONLY_CHECKBOX_SELECTOR);
  return await checkbox.evaluate(el => el.checked);
}

async function clickSelectedContextOnlyCheckbox(devToolsPage: DevToolsPage): Promise<void> {
  const checkbox = await devToolsPage.waitFor(SELECTED_CONTEXT_ONLY_CHECKBOX_SELECTOR);
  await devToolsPage.click('input[type="checkbox"]', {root: checkbox});
}

describe('The Console Tab', () => {
  it('context selector', async ({devToolsPage, inspectedPage}) => {
    await inspectedPage.goToResource('console/context-selector.html');
    await navigateToConsoleTab(devToolsPage);
    await inspectedPage.evaluate('setup()');
    await devToolsPage.waitFor('[aria-label="JavaScript context: top"]');

    // switch to the iframe context
    const [frameMenuItem] = await clickMenuAndWaitForItemsWithText(
        '[aria-label="JavaScript context: top"]', [FRAME_CONTEXT_LABEL], devToolsPage);
    await frameMenuItem.click();
    await devToolsPage.pressKey('Enter');
    await devToolsPage.waitFor(`[aria-label="JavaScript context: ${FRAME_CONTEXT_LABEL}"]`);

    // pause in main frame
    void inspectedPage.evaluate('pauseInMain()');
    await devToolsPage.waitFor('#tab-sources[aria-selected="true"]');
    await navigateToConsoleTab(devToolsPage);
    const [disabledFrameMenuItem] = await clickMenuAndWaitForItemsWithText(
        '[aria-label="JavaScript context: top"]', [FRAME_CONTEXT_LABEL], devToolsPage);
    assert.isTrue(await disabledFrameMenuItem.evaluate(node => node.classList.contains('disabled')));
    await devToolsPage.pressKey('Escape');

    // resume in main frame
    await openSourcesPanel(devToolsPage);
    await devToolsPage.click(RESUME_BUTTON);
    await navigateToConsoleTab(devToolsPage);

    const [enabledFrameMenuItem] = await clickMenuAndWaitForItemsWithText(
        '[aria-label="JavaScript context: top"]', [FRAME_CONTEXT_LABEL], devToolsPage);
    assert.isFalse(await enabledFrameMenuItem.evaluate(node => node.classList.contains('disabled')));
    await devToolsPage.pressKey('Escape');

    const WORKER_CONTEXT_LABEL = '⚙ worker-pause.js';
    // pause in worker
    void inspectedPage.evaluate('pauseInWorker()');
    await devToolsPage.waitFor('#tab-sources[aria-selected="true"]');
    await navigateToConsoleTab(devToolsPage);

    const [topMenuItem, workerFrameMenuItem] = await clickMenuAndWaitForItemsWithText(
        `[aria-label="JavaScript context: ${WORKER_CONTEXT_LABEL}"]`, ['top', FRAME_CONTEXT_LABEL], devToolsPage);
    assert.isFalse(await topMenuItem.evaluate(node => node.classList.contains('disabled')));
    assert.isFalse(await workerFrameMenuItem.evaluate(node => node.classList.contains('disabled')));
    await devToolsPage.pressKey('Escape');

    // resume in worker
    await openSourcesPanel(devToolsPage);
    await devToolsPage.click(RESUME_BUTTON);
    await navigateToConsoleTab(devToolsPage);

    await devToolsPage.waitFor(`[aria-label="JavaScript context: ${WORKER_CONTEXT_LABEL}"]`);

    // pause in the iframe
    void inspectedPage.evaluate('pauseInIframe()');
    await devToolsPage.waitFor('#tab-sources[aria-selected="true"]');
    await navigateToConsoleTab(devToolsPage);

    const [disabledTopMenuItem] = await clickMenuAndWaitForItemsWithText(
        `[aria-label="JavaScript context: ${FRAME_CONTEXT_LABEL}"]`, ['top'], devToolsPage);
    assert.isTrue(await disabledTopMenuItem.evaluate(node => node.classList.contains('disabled')));
    await devToolsPage.pressKey('Escape');

    // resume in the iframe
    await openSourcesPanel(devToolsPage);
    await devToolsPage.click(RESUME_BUTTON);
    await navigateToConsoleTab(devToolsPage);

    const [enabledTopMenuItem] = await clickMenuAndWaitForItemsWithText(
        `[aria-label="JavaScript context: ${FRAME_CONTEXT_LABEL}"]`, ['top'], devToolsPage);
    assert.isFalse(await enabledTopMenuItem.evaluate(node => node.classList.contains('disabled')));
    await devToolsPage.pressKey('Escape');
  });

  it('shows messages from selected context only when checkbox is checked', async ({devToolsPage, inspectedPage}) => {
    await inspectedPage.goToResource('console/context-selector.html');
    await navigateToConsoleTab(devToolsPage);
    await inspectedPage.evaluate('setup()');
    await devToolsPage.waitFor('[aria-label="JavaScript context: top"]');

    await inspectedPage.evaluate('console.log("message from page!")');
    await waitForConsoleMessagesToBeNonEmpty(devToolsPage, 1);

    const iframe = inspectedPage.page.frames().find(frame => frame.name() === 'myframe');
    assert.isOk(iframe, 'Expected myframe iframe to exist');
    await iframe.evaluate('console.log("message from iframe!")');
    await waitForConsoleMessagesToBeNonEmpty(devToolsPage, 2);

    await devToolsPage.click(CONSOLE_SETTINGS_SELECTOR);
    await devToolsPage.waitFor('.console-settings-pane:not([hidden])');
    const selectedContextCheckbox = await devToolsPage.waitFor(SELECTED_CONTEXT_ONLY_CHECKBOX_SELECTOR);
    assert.strictEqual(
        await selectedContextCheckbox.evaluate(el => el.textContent?.trim()),
        'Selected context only',
    );

    // Initial state: "Selected context only" is unchecked by default and shows all messages.
    assert.isFalse(
        await isSelectedContextOnlyChecked(devToolsPage),
        '"Selected context only" checkbox should be unchecked by default',
    );
    assert.deepEqual(
        await getVisibleConsoleMessageTexts(devToolsPage),
        ['message from page!', 'message from iframe!'],
    );

    // Check "Selected context only" on top: only the page message is visible.
    await clickSelectedContextOnlyCheckbox(devToolsPage);
    assert.isTrue(await isSelectedContextOnlyChecked(devToolsPage));
    const pageOnlyMessages = await waitForVisibleConsoleMessages(devToolsPage, texts => texts.length !== 2);
    assert.deepEqual(pageOnlyMessages, ['message from page!']);

    // Switch context selector to myframe while checked: only the iframe message is visible.
    const [frameMenuItem] = await clickMenuAndWaitForItemsWithText('[aria-label="JavaScript context: top"]',
                                                                   [FRAME_CONTEXT_LABEL], devToolsPage);
    await frameMenuItem.click();
    await devToolsPage.waitFor(`[aria-label="JavaScript context: ${FRAME_CONTEXT_LABEL}"]`);
    const frameOnlyMessages = await waitForVisibleConsoleMessages(
        devToolsPage, texts => texts.length !== 1 || texts[0] !== 'message from page!');
    assert.deepEqual(frameOnlyMessages, ['message from iframe!']);

    // Uncheck "Selected context only" while on myframe: all messages are visible again.
    await clickSelectedContextOnlyCheckbox(devToolsPage);
    assert.isFalse(await isSelectedContextOnlyChecked(devToolsPage));
    const allMessagesWithFrameContext = await waitForVisibleConsoleMessages(devToolsPage, texts => texts.length !== 1);
    assert.deepEqual(allMessagesWithFrameContext, ['message from page!', 'message from iframe!']);
  });
});

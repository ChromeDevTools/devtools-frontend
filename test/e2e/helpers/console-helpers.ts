// Copyright 2020 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';

import {AsyncScope} from '../../conductor/async-scope.js';
import type {DevToolsPage} from '../shared/DevToolsPage.js';
import type {InspectedPage} from '../shared/InspectedPage.js';

import {
  expectVeEvents,
  veChange,
  veClick,
  veImpression,
  veResize,
} from './visual-logging-helpers.js';

export const CONSOLE_TAB_SELECTOR = '#tab-console';
export const CONSOLE_MESSAGES_SELECTOR = '.console-group-messages';
export const CONSOLE_MESSAGES_TEXT_SELECTOR = '.source-code .console-message-text';
export const CONSOLE_ALL_MESSAGES_SELECTOR: '.console-group-messages .source-code .console-message-text' =
    `${CONSOLE_MESSAGES_SELECTOR} ${CONSOLE_MESSAGES_TEXT_SELECTOR}`;
export const CONSOLE_INFO_MESSAGES_SELECTOR:
    '.console-group-messages .console-info-level .source-code .console-message-text' =
        `${CONSOLE_MESSAGES_SELECTOR} .console-info-level ${CONSOLE_MESSAGES_TEXT_SELECTOR}`;
export const CONSOLE_ERROR_MESSAGES_SELECTOR:
    '.console-group-messages .console-error-level .source-code .console-message-text' =
        `${CONSOLE_MESSAGES_SELECTOR} .console-error-level ${CONSOLE_MESSAGES_TEXT_SELECTOR}`;
export const CONSOLE_MESSAGE_TEXT_AND_ANCHOR_SELECTOR = '.console-group-messages .source-code';
export const LOG_LEVELS_SELECTOR = '[aria-label^="Log level: "]';
export const LOG_LEVELS_VERBOSE_OPTION_SELECTOR = '[aria-label^="Verbose"]';
export const CONSOLE_PROMPT_SELECTOR = '.console-prompt-editor-container';
export const CONSOLE_VIEW_IN_DRAWER_SELECTOR = '.drawer-tabbed-pane:not(.hidden) .console-view';
export const CONSOLE_VIEW_SELECTOR = '.console-view';
export const CONSOLE_TOOLTIP_SELECTOR = '.cm-tooltip';
export const CONSOLE_COMPLETION_HINT_SELECTOR = '.cm-completionHint';
export const STACK_PREVIEW_CONTAINER = '.stack-preview-container';
export const HIDDEN_STACK_TRACE_SELECTOR = '.hidden-stack-trace devtools-widget[data-console-selectable]';
export const CONSOLE_MESSAGE_WRAPPER_SELECTOR = '.console-group-messages .console-message-wrapper';
export const CONSOLE_SELECTOR = '.console-user-command-result';
export const CONSOLE_SETTINGS_SELECTOR = '[aria-label^="Console settings"]';
export const AUTOCOMPLETE_FROM_HISTORY_SELECTOR = '[title="Autocomplete from history"]';
export const SHOW_CORS_ERRORS_SELECTOR = '[title="CORS errors in console"]';
export const SHOW_FETCH_AND_XHR_4XX_ERRORS_SELECTOR = '[title="fetch() and XHR 4xx errors in console"]';
export const LOG_XML_HTTP_REQUESTS_SELECTOR = '[title="Log XMLHttpRequests"]';
export const CONSOLE_CREATE_LIVE_EXPRESSION_SELECTOR = '[aria-label^="Create live expression"]';
export const CONSOLE_SIDEBAR_SELECTOR = '.console-view [slot="sidebar"]:not(.hidden)';

export const Level: Record<'All'|'Info'|'Error', string> = {
  All: CONSOLE_ALL_MESSAGES_SELECTOR,
  Info: CONSOLE_INFO_MESSAGES_SELECTOR,
  Error: CONSOLE_ERROR_MESSAGES_SELECTOR,
};

export const SidebarItem = {
  Messages: 1,
  UserMessages: 2,
  Errors: 3,
  Warnings: 4,
  Info: 5,
  Verbose: 6,
};

export async function deleteConsoleMessagesFilter(devToolsPage: DevToolsPage): Promise<void> {
  const main = await devToolsPage.waitFor('.console-main-toolbar');
  await devToolsPage.click('.toolbar-input-clear-button', {
    root: main,
  });

  await expectVeEvents(devToolsPage, [veClick('Toolbar > TextField: filter > Action: clear')],
                       await veRoot(devToolsPage));
}

export async function filterConsoleMessages(devToolsPage: DevToolsPage, filter: string): Promise<void> {
  const main = await devToolsPage.waitFor('.console-main-toolbar');
  await devToolsPage.evaluate(toolbar => {
    const prompt = toolbar.querySelector<HTMLElement>('.toolbar-input-prompt.text-prompt');
    prompt!.focus();
  }, main);
  await devToolsPage.pasteText(filter);
  await devToolsPage.drainTaskQueue();
  await devToolsPage.pressKey('Tab');
  if (filter.length) {
    await expectVeEvents(devToolsPage, [veChange('Toolbar > TextField: filter')], await veRoot(devToolsPage));
  }
}

export async function waitForConsoleMessagesToBeNonEmpty(devToolsPage: DevToolsPage,
                                                         numberOfMessages: number): Promise<void> {
  await devToolsPage.waitForFunction(async () => {
    const messages = await devToolsPage.$$(CONSOLE_ALL_MESSAGES_SELECTOR);
    if (messages.length < numberOfMessages) {
      return false;
    }
    const textContents =
        await Promise.all(messages.map(message => message.evaluate(message => message.deepTextContent() || '')));
    return textContents.every(text => text !== '');
  });
  await expectVeEvents(devToolsPage, [veImpressionForConsoleMessage()], await veRoot(devToolsPage));
}

export async function waitForExactConsoleMessageCount(devToolsPage: DevToolsPage,
                                                      expectedCount: number): Promise<void> {
  const messageCount = await devToolsPage.waitForFunction(async () => {
    const selected = await devToolsPage.$$(CONSOLE_ALL_MESSAGES_SELECTOR);
    const messageTexts =
        await Promise.all(selected.map(message => message.evaluate(message => message.deepTextContent() || '')));
    const validMessages = messageTexts.filter(text => text !== '');
    return validMessages.length;
  });
  assert.strictEqual(messageCount, expectedCount);
  await expectVeEvents(devToolsPage, [veImpressionForConsoleMessage()], await veRoot(devToolsPage));
}

export async function waitForLastConsoleMessageToHaveContent(devToolsPage: DevToolsPage,
                                                             expectedTextContent: string): Promise<void> {
  await devToolsPage.waitForFunction(async () => {
    const messages = await devToolsPage.$$(CONSOLE_ALL_MESSAGES_SELECTOR);
    if (messages.length === 0) {
      return false;
    }
    const lastMessageContent = await messages[messages.length - 1].evaluate(message => message.deepTextContent());
    return lastMessageContent === expectedTextContent;
  });
  await expectVeEvents(devToolsPage, [veImpressionForConsoleMessage()], await veRoot(devToolsPage));
}

export async function getConsoleMessages(devToolsPage: DevToolsPage, inspectedPage: InspectedPage, testName: string,
                                         withAnchor = false,
                                         callback: (() => Promise<void>)|undefined = undefined): Promise<string[]> {
  // Ensure Console is loaded before the page is loaded to avoid a race condition.
  await navigateToConsoleTab(devToolsPage);

  // Have the target load the page.
  await inspectedPage.goToResource(`console/${testName}.html`);

  return await getCurrentConsoleMessages(devToolsPage, withAnchor, Level.All, callback);
}

export async function getCurrentConsoleMessages(
    devToolsPage: DevToolsPage, withAnchor = false, level: string = Level.All,
    callback: (() => Promise<void>)|undefined = undefined): Promise<string[]> {
  const asyncScope = new AsyncScope();

  await navigateToConsoleTab(devToolsPage);

  // Get console messages that were logged.
  await devToolsPage.waitFor(CONSOLE_MESSAGES_SELECTOR, undefined, asyncScope);

  if (callback) {
    await callback();
  }

  // Ensure all messages are populated.
  await asyncScope.exec(() => devToolsPage.page.waitForFunction((selector: string) => {
    const messages = document.querySelectorAll(selector);
    if (messages.length === 0) {
      return false;
    }
    return Array.from(messages).every(message => message.childNodes.length > 0);
  }, {timeout: 0, polling: 'mutation'}, CONSOLE_ALL_MESSAGES_SELECTOR));

  const selector = withAnchor ? CONSOLE_MESSAGE_TEXT_AND_ANCHOR_SELECTOR : level;

  // FIXME(crbug/1112692): Refactor test to remove the timeout.
  await devToolsPage.timeout(100);

  await expectVeEvents(devToolsPage, [veImpressionForConsoleMessage()], await veRoot(devToolsPage));

  // Get the messages from the console.
  return await devToolsPage.page.evaluate(selector => {
    return Array.from(document.querySelectorAll(selector)).map(message => message.deepTextContent() as string);
  }, selector);
}

export async function getLastConsoleMessages(devToolsPage: DevToolsPage, offset = 0): Promise<string|undefined> {
  return (await getCurrentConsoleMessages(devToolsPage, false, Level.All, undefined)).at(-1 - offset);
}

export async function maybeGetCurrentConsoleMessages(
    devToolsPage: DevToolsPage, withAnchor = false,
    callback: (() => Promise<void>)|undefined = undefined): Promise<string[]> {
  const asyncScope = new AsyncScope();

  await navigateToConsoleTab(devToolsPage);

  // Get console messages that were logged.
  await devToolsPage.waitFor(CONSOLE_MESSAGES_SELECTOR, undefined, asyncScope);

  if (callback) {
    await callback();
  }

  const selector = withAnchor ? CONSOLE_MESSAGE_TEXT_AND_ANCHOR_SELECTOR : CONSOLE_ALL_MESSAGES_SELECTOR;

  // FIXME(crbug/1112692): Refactor test to remove the timeout.
  await devToolsPage.timeout(100);

  // Get the messages from the console.
  const result = await devToolsPage.evaluate(selector => {
    return Array.from(document.querySelectorAll(selector)).map(message => message.deepTextContent());
  }, selector);

  if (result.length) {
    await expectVeEvents(devToolsPage, [veImpressionForConsoleMessage()], await veRoot(devToolsPage));
  }
  return result;
}

export async function getStructuredConsoleMessages(devToolsPage: DevToolsPage): Promise<Array<{
  message: string | undefined,
  messageClasses: string | undefined,
  repeatCount: string | null,
  source: string | undefined,
  stackPreview: string | null,
  wrapperClasses: string,
}>> {
  const asyncScope = new AsyncScope();

  await navigateToConsoleTab(devToolsPage);

  // Get console messages that were logged.
  await devToolsPage.waitFor(CONSOLE_MESSAGES_SELECTOR, undefined, asyncScope);

  await expectVeEvents(devToolsPage, [veImpressionForConsoleMessage()], await veRoot(devToolsPage));

  // Ensure all messages are populated.
  await asyncScope.exec(() => devToolsPage.page.waitForFunction((selector: string, stackTraceSelector: string) => {
    return Array.from(document.querySelectorAll(selector)).every(wrapper => {
      const message = wrapper.querySelector('.console-message-text');
      if (message && message.childNodes.length === 0) {
        return false;
      }
      // Messages with a stack trace need to wait for the stack trace to show up.
      if (wrapper.querySelector('.console-message-expand-icon')) {
        const stackTrace = wrapper.querySelector(stackTraceSelector);
        if (stackTrace) {
          return Boolean(stackTrace.shadowRoot?.querySelector('tbody'));
        }
      }
      return true;
    });
  }, {timeout: 0}, CONSOLE_MESSAGE_WRAPPER_SELECTOR, HIDDEN_STACK_TRACE_SELECTOR));

  return await devToolsPage.evaluate((selector: string, stackTraceSelector: string) => {
    return Array.from(document.querySelectorAll(selector)).map(wrapper => {
      const message = wrapper.querySelector('.console-message-text')?.deepTextContent();
      const source = wrapper.querySelector('.devtools-link')?.textContent;
      const consoleMessage = wrapper.querySelector('.console-message');
      const repeatCount = wrapper.querySelector('.console-message-repeat-count');
      const stackPreviewRoot = wrapper.querySelector(stackTraceSelector);
      const stackPreview = stackPreviewRoot?.shadowRoot?.querySelectorAll('tbody') ?? null;
      return {
        message,
        messageClasses: consoleMessage?.className,
        repeatCount: repeatCount?.textContent ?? null,
        source,
        stackPreview: stackPreview?.length ? Array.from(stackPreview).map(x => x.textContent).join('') : null,
        wrapperClasses: wrapper?.className,
      };
    });
  }, CONSOLE_MESSAGE_WRAPPER_SELECTOR, HIDDEN_STACK_TRACE_SELECTOR);
}

export async function focusConsolePrompt(devToolsPage: DevToolsPage): Promise<void> {
  await devToolsPage.click(CONSOLE_PROMPT_SELECTOR);
  await devToolsPage.waitFor('[aria-label="Console prompt"]');
}

export async function showVerboseMessages(devToolsPage: DevToolsPage): Promise<void> {
  await devToolsPage.click(LOG_LEVELS_SELECTOR);
  await devToolsPage.click(LOG_LEVELS_VERBOSE_OPTION_SELECTOR);
}

export async function typeIntoConsole(devToolsPage: DevToolsPage, message: string): Promise<void> {
  const asyncScope = new AsyncScope();
  const consoleElement = await devToolsPage.waitFor(CONSOLE_PROMPT_SELECTOR, undefined, asyncScope);
  await consoleElement.click();
  await devToolsPage.typeText(message);
  // Wait for autocomplete text to catch up.
  const line = await devToolsPage.waitFor('[aria-label="Console prompt"]', consoleElement, asyncScope);
  const autocomplete = await devToolsPage.$(CONSOLE_TOOLTIP_SELECTOR);
  // The autocomplete element doesn't exist until the first autocomplete suggestion
  // is actually given.

  // Sometimes the autocomplete suggests `assert` when typing `console.clear()` which made a test flake.
  // The following checks if there is any autocomplete text and dismisses it by pressing escape.
  if (autocomplete && await autocomplete.evaluate(e => e.textContent)) {
    await devToolsPage.pressKey('Escape');
  }
  await asyncScope.exec(
      () => devToolsPage.page.waitForFunction(
          (msg: string, ln: Element) => ln.textContent === msg, {timeout: 0}, message, line));
  await devToolsPage.pressKey('Enter');
}

export async function typeIntoConsoleAndWaitForResult(devToolsPage: DevToolsPage, message: string,
                                                      leastExpectedMessages = 1,
                                                      selector: string = Level.All): Promise<void> {
  // Get the current number of console results so we can check we increased it.
  const originalLength = await devToolsPage.evaluate(selector => {
    return document.querySelectorAll(selector).length;
  }, selector);

  await typeIntoConsole(devToolsPage, message);

  await new AsyncScope().exec(
      () => devToolsPage.page.waitForFunction(
          (originalLength: number, leastExpectedMessages: number, selector: string) => {
            return document.querySelectorAll(selector).length >= originalLength + leastExpectedMessages;
          },
          {timeout: 0}, originalLength, leastExpectedMessages, selector));
}

export async function unifyLogVM(actualLog: string, expectedLog: string): Promise<string> {
  const actualLogArray = actualLog.trim().split('\n').map(s => s.trim());
  const expectedLogArray = expectedLog.trim().split('\n').map(s => s.trim());

  assert.strictEqual(actualLogArray.length, expectedLogArray.length, 'logs are not the same length');

  for (let index = 0; index < actualLogArray.length; index++) {
    const repl = actualLogArray[index].match(/VM\d+:/g);
    if (repl) {
      expectedLogArray[index] = expectedLogArray[index].replace(/VM\d+:/g, repl[0]);
    }
  }

  return expectedLogArray.join('\n');
}

export async function navigateToConsoleTab(devToolsPage: DevToolsPage): Promise<void> {
  // Locate the button for switching to the console tab.
  if ((await devToolsPage.$$(CONSOLE_VIEW_SELECTOR)).length) {
    return;
  }
  await devToolsPage.click(CONSOLE_TAB_SELECTOR);
  await devToolsPage.waitFor(CONSOLE_PROMPT_SELECTOR);
  await expectVeEvents(devToolsPage, [veImpressionForConsolePanel()], undefined);
}

export async function openConsoleSidebar(devToolsPage: DevToolsPage): Promise<void> {
  await devToolsPage.click('[aria-label="Show Console sidebar"]');
  await devToolsPage.waitFor(CONSOLE_SIDEBAR_SELECTOR);
}

export async function closeConsoleSidebar(devToolsPage: DevToolsPage): Promise<void> {
  await devToolsPage.click('[aria-label="Hide Console sidebar"]');
}

export async function selectConsoleSidebarItem(devToolsPage: DevToolsPage,
                                               itemPosition: number = SidebarItem.Info): Promise<void> {
  const sidebar = await devToolsPage.waitFor(CONSOLE_SIDEBAR_SELECTOR);
  const itemSelector = `[role="tree"]>[role="treeitem"]:nth-of-type(${itemPosition})`;

  await devToolsPage.click(itemSelector, {root: sidebar});
}

export async function waitForConsoleInfoMessageAndClickOnLink(devToolsPage: DevToolsPage): Promise<void> {
  const consoleMessage = await devToolsPage.waitFor('div.console-group-messages .console-info-level span.source-code');
  await devToolsPage.click('button.devtools-link', {root: consoleMessage});
  await expectVeEvents(devToolsPage, [veClick('Item: console-message > Link: script-location')],
                       await veRoot(devToolsPage));
}

export async function turnOffHistoryAutocomplete(devToolsPage: DevToolsPage): Promise<void> {
  await devToolsPage.click(CONSOLE_SETTINGS_SELECTOR);
  await devToolsPage.click(AUTOCOMPLETE_FROM_HISTORY_SELECTOR);
  await expectVeEvents(devToolsPage,
                       [
                         veClick('Toolbar > ToggleSubpane: console-settings'),
                         ...veImpressionsForConsoleSettings(),
                         veChange('Toggle: console-history-autocomplete'),
                       ],
                       await veRoot(devToolsPage));
}

export async function toggleShowCorsErrors(devToolsPage: DevToolsPage): Promise<void> {
  await devToolsPage.click(CONSOLE_SETTINGS_SELECTOR);
  await devToolsPage.click(SHOW_CORS_ERRORS_SELECTOR);
  await expectVeEvents(devToolsPage,
                       [
                         veClick('Toolbar > ToggleSubpane: console-settings'),
                         ...veImpressionsForConsoleSettings(),
                         veChange('Toggle: console-shows-cors-errors'),
                       ],
                       await veRoot(devToolsPage));
}

export async function toggleShowFetchAndXhr4xxErrors(devToolsPage: DevToolsPage): Promise<void> {
  await devToolsPage.click(CONSOLE_SETTINGS_SELECTOR);
  await devToolsPage.click(SHOW_FETCH_AND_XHR_4XX_ERRORS_SELECTOR);
  await expectVeEvents(devToolsPage,
                       [
                         veClick('Toolbar > ToggleSubpane: console-settings'),
                         ...veImpressionsForConsoleSettings(),
                         veChange('Toggle: console-shows-fetch-xhr-4xx-errors'),
                       ],
                       await veRoot(devToolsPage));
}

export async function toggleShowLogXmlHttpRequests(devToolsPage: DevToolsPage): Promise<void> {
  await devToolsPage.click(CONSOLE_SETTINGS_SELECTOR);
  await devToolsPage.click(LOG_XML_HTTP_REQUESTS_SELECTOR);
  await expectVeEvents(devToolsPage,
                       [
                         veClick('Toolbar > ToggleSubpane: console-settings'),
                         ...veImpressionsForConsoleSettings(),
                         veChange('Toggle: monitoring-xhr-enabled'),
                       ],
                       await veRoot(devToolsPage));
}

async function getIssueButtonLabel(devToolsPage: DevToolsPage): Promise<string|null> {
  const infobarButton = await devToolsPage.waitFor('#console-issues-counter');
  const iconButton = await devToolsPage.waitFor('icon-button', infobarButton);
  const titleElement = await devToolsPage.waitFor('.icon-button-title', iconButton);
  const infobarButtonText = await titleElement.evaluate(node => node.textContent);
  await expectVeEvents(devToolsPage, [veImpression('Counter', 'issues')], `${await veRoot(devToolsPage)} > Toolbar`);
  return infobarButtonText;
}

export async function waitForIssueButtonLabel(devToolsPage: DevToolsPage, expectedLabel: string): Promise<void> {
  await devToolsPage.waitForFunction(async () => {
    const label = await getIssueButtonLabel(devToolsPage);
    return expectedLabel === label;
  });
}

export async function clickOnContextMenu(devToolsPage: DevToolsPage, selectorForNode: string,
                                         jslogContext: string): Promise<void> {
  const isObject = ['copy-object', 'expand-recursively'].includes(jslogContext);
  const prefix = isObject ? 'Tree > TreeItem > ' : '';
  const root = `${await veRoot(devToolsPage)} > Item: console-message`;
  if (isObject) {
    await expectVeEvents(devToolsPage, [veImpression('Tree', undefined, [veImpression('TreeItem')])], root);
  } else {
    await expectVeEvents(devToolsPage, [veImpressionForConsoleMessage()], await veRoot(devToolsPage));
  }
  await devToolsPage.click(selectorForNode, {clickOptions: {button: 'right'}});
  const menuItem = await devToolsPage.waitFor(`[jslog*="context: ${jslogContext}"]`);
  await menuItem.click();
  await expectVeEvents(devToolsPage,
                       [
                         veClick(isObject ? 'Tree > TreeItem' : ''),
                         veImpressionForConsoleMessageContextMenu(jslogContext),
                         veClick(`${prefix}Menu > Action: ${jslogContext}`),
                         veResize(`${prefix}Menu`),
                       ],
                       root);
}

/**
 * Creates a function that runs a command and checks the nth output from the
 * bottom (checks last message by default)
 */
export function checkCommandResultFunction(offset = 0) {
  return async function(devToolsPage: DevToolsPage, command: string, expected: string,
                        message: string|undefined = undefined): Promise<void> {
    await typeIntoConsoleAndWaitForResult(devToolsPage, command, 1, CONSOLE_SELECTOR);
    assert.strictEqual(await getLastConsoleMessages(devToolsPage, offset), expected, message);
  };
}

export async function getLastConsoleStacktrace(devToolsPage: DevToolsPage, offset = 0): Promise<string> {
  return (await getStructuredConsoleMessages(devToolsPage)).at(-1 - offset)?.stackPreview as string;
}

export async function checkCommandStacktrace(devToolsPage: DevToolsPage, command: string, expected: string,
                                             leastMessages = 1, offset = 0): Promise<void> {
  await typeIntoConsoleAndWaitForResult(devToolsPage, command, leastMessages);
  await unifyLogVM(await getLastConsoleStacktrace(devToolsPage, offset), expected);
}

function veImpressionForConsoleMessage() {
  return veImpression('Item', 'console-message');
}

export function veImpressionForConsolePanel(): {
  impressions: string[],
} {
  return veImpression('Panel', 'console', [
    veImpression(
        'Toolbar', undefined,
        [
          veImpression('ToggleSubpane', 'console-sidebar'),
          veImpression('Action', 'console.clear'),
          veImpression('DropDown', 'javascript-context'),
          veImpression('Action', 'console.create-pin'),
          veImpression('DropDown', 'log-level'),
          veImpression('ToggleSubpane', 'console-settings'),
          veImpression('TextField', 'filter'),
        ]),
    veImpression('TextField', 'console-prompt'),
  ]);
}

function veImpressionsForConsoleSettings() {
  return [
    veImpression('Toggle', 'console-eager-eval'),
    veImpression('Toggle', 'console-group-similar'),
    veImpression('Toggle', 'console-history-autocomplete'),
    veImpression('Toggle', 'console-shows-cors-errors'),
    veImpression('Toggle', 'console-shows-fetch-xhr-4xx-errors'),
    veImpression('Toggle', 'console-user-activation-eval'),
    veImpression('Toggle', 'network-messages'),
    veImpression('Toggle', 'monitoring-xhr-enabled'),
    veImpression('Toggle', 'preserve-console-log'),
    veImpression('Toggle', 'selected-context-filter-enabled'),
  ];
}
function veImpressionForConsoleMessageContextMenu(expectedItem: string) {
  const isObject = ['copy-object', 'expand-recursively'].includes(expectedItem);
  const isString = expectedItem.startsWith('copy-string');
  const isValue = isObject || expectedItem.startsWith('copy');
  const menuItems = new Set([expectedItem]);
  if (isValue) {
    menuItems.add('store-as-global-variable');
  }
  if (isObject) {
    menuItems.add('copy-object').add('collapse-children').add('expand-recursively');
  }
  if (isString) {
    menuItems.add('copy-string-as-js-literal').add('copy-string-as-json-literal').add('copy-string-contents');
  }
  const prefix = isObject ? 'Tree > TreeItem > ' : '';
  return veImpression(`${prefix}Menu`, undefined, [...menuItems].map(i => veImpression('Action', i)));
}

async function veRoot(devToolsPage: DevToolsPage): Promise<string> {
  return (await devToolsPage.$$(CONSOLE_VIEW_IN_DRAWER_SELECTOR)).length ? 'Drawer > Panel: console' : 'Panel: console';
}

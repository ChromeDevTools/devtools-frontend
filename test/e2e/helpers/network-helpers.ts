// Copyright 2020 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import type * as puppeteer from 'puppeteer-core';

import type {DevToolsPage} from '../shared/DevToolsPage.js';
import type {InspectedPage} from '../shared/InspectedPage.js';

import {veImpression} from './visual-logging-helpers.js';

const REQUEST_LIST_SELECTOR = '.network-log-grid tbody';

export async function waitForNetworkTab(devToolsPage: DevToolsPage): Promise<void> {
  // Make sure the network tab is shown on the screen
  await devToolsPage.waitFor('.network-log-grid');
}

export async function openNetworkTab(devToolsPage: DevToolsPage): Promise<void> {
  await devToolsPage.click('#tab-network');
  await waitForNetworkTab(devToolsPage);
}

/**
 * Select the Network tab in DevTools
 */
export async function navigateToNetworkTab(devToolsPage: DevToolsPage, inspectedPage: InspectedPage,
                                           testName: string): Promise<void> {
  await inspectedPage.goToResource(`network/${testName}`);
  await openNetworkTab(devToolsPage);
}

/**
 * Wait until a certain number of requests are shown in the request list.
 * @param numberOfRequests The expected number of requests to wait for.
 * @param selector Optional. The selector to use to get the list of requests.
 */
export async function waitForSomeRequestsToAppear(devToolsPage: DevToolsPage, numberOfRequests: number): Promise<void> {
  await devToolsPage.waitForFunction(async () => {
    const requests = await getAllRequestNames(devToolsPage);
    return requests.length >= numberOfRequests && Boolean(requests.map(name => name ? name.trim() : '').join(''));
  });
}

export async function getAllRequestNames(devToolsPage: DevToolsPage): Promise<string[]> {
  const requests = await devToolsPage.$$(REQUEST_LIST_SELECTOR + ' .name-column');
  return await Promise.all(requests.map(
      request => request.evaluate(
          r => [...r.childNodes].find(({nodeType}) => nodeType === Node.TEXT_NODE)?.textContent ?? '')));
}

export async function getNumberOfRequests(devToolsPage: DevToolsPage): Promise<number> {
  return (await getAllRequestNames(devToolsPage)).length;
}

export async function getSelectedRequestName(devToolsPage: DevToolsPage): Promise<string|null> {
  const request = await devToolsPage.$(REQUEST_LIST_SELECTOR + ' tr.selected .name-column');
  if (!request) {
    return null;
  }
  return await request.evaluate(node => {
    return [...node.childNodes].find(({nodeType}) => nodeType === Node.TEXT_NODE)?.textContent ?? null;
  });
}

export async function selectRequestByName(devToolsPage: DevToolsPage, name: string,
                                          clickOptions: puppeteer.ClickOptions = {}): Promise<void> {
  await devToolsPage.waitForFunction(async () => {
    const requests = await getAllRequestNames(devToolsPage);
    return requests.some(request => request.trim() === name);
  });
  await devToolsPage.waitForNone('.network-status-pane');

  const selector = REQUEST_LIST_SELECTOR + ' .name-column';

  // FIXME: this needs to be fixed to return a stable selector like
  // .network-log-grid `tbody tr:nth-child(x) .name-column` where x is extracted
  // based on the request name match. Then this selector should be given to the
  // click helper. Or even better if an ARIA selector is used.

  // Finding he click position is done in a single frontend.evaluate call
  // to make sure the element still exists after finding the element.
  // If this were done outside of evaluate code, it would be possible for an
  // element to be removed from the dom between the $$(.selector) call and the
  // click(element) call.
  const rect = await devToolsPage.evaluate((name, selector) => {
    const elements = document.querySelectorAll(selector);
    for (const element of elements) {
      if ([...element.childNodes].find(({nodeType}) => nodeType === Node.TEXT_NODE)?.textContent === name) {
        const {left, top, width, height} = element.getBoundingClientRect();
        return {left, top, width, height};
      }
    }
    return null;
  }, name, selector);

  if (!rect) {
    throw new Error('Could not locate the network request');
  }
  const x = rect.left + rect.width * 0.5;
  const y = rect.top + rect.height * 0.5;
  await devToolsPage.page.mouse.click(x, y, clickOptions);
}

export async function waitForSelectedRequestChange(devToolsPage: DevToolsPage,
                                                   initialSelected: string|null): Promise<string> {
  return await devToolsPage.waitForFunction(async () => {
    const selected = await getSelectedRequestName(devToolsPage);
    return selected !== initialSelected ? selected : undefined;
  });
}

export async function setKeepLog(devToolsPage: DevToolsPage, enable: boolean): Promise<void> {
  await devToolsPage.setCheckBox('[title*="clear log"]', enable);
}

export async function setCacheDisabled(devToolsPage: DevToolsPage, enable: boolean): Promise<void> {
  await devToolsPage.setCheckBox('[title^="Disable cache"]', enable);
}

export async function setInvert(devToolsPage: DevToolsPage, invert: boolean): Promise<void> {
  await devToolsPage.setCheckBox('[title="Invert"]', invert);
}

export async function setTimeWindow(devToolsPage: DevToolsPage): Promise<void> {
  const overviewGridCursorArea = await devToolsPage.waitFor('.overview-grid-cursor-area');
  const box = await overviewGridCursorArea.boundingBox();
  assert.isNotNull(box);
  const y = box.y + 10;
  // Drag from inside the overview area to its left edge so the initial pointerdown
  // clears the split-widget resizer while anchoring the time window at t = 0.
  await devToolsPage.page.mouse.move(box.x + 20, y);
  await devToolsPage.page.mouse.down();
  await devToolsPage.page.mouse.move(box.x, y);
  await devToolsPage.page.mouse.up();
}

export async function clearTimeWindow(devToolsPage: DevToolsPage): Promise<void> {
  const overviewGridCursorArea = await devToolsPage.waitFor('.overview-grid-cursor-area');
  await overviewGridCursorArea.click({count: 2});
}

export async function setTextFilter(devToolsPage: DevToolsPage, text: string): Promise<void> {
  const toolbarHandle = await devToolsPage.waitFor('.text-filter');
  const input = await devToolsPage.waitForAria('Filter', toolbarHandle);
  await input.focus();
  await devToolsPage.typeText(text);
}

export async function getTextFilterContent(devToolsPage: DevToolsPage): Promise<string> {
  const toolbarHandle = await devToolsPage.waitFor('.text-filter');
  const textFilterContent = await toolbarHandle.evaluate(toolbar => {
    return toolbar.querySelector('[aria-label="Filter"]')?.textContent ?? '';
  });
  return textFilterContent;
}

export async function clearTextFilter(devToolsPage: DevToolsPage): Promise<void> {
  const textFilterContent = await getTextFilterContent(devToolsPage);
  if (textFilterContent) {
    const toolbarHandle = await devToolsPage.waitFor('.text-filter');
    await devToolsPage.click('[aria-label="Clear"]', {root: toolbarHandle});
  }
}

export async function getTextFromHeadersRow(devToolsPage: DevToolsPage,
                                            row: puppeteer.ElementHandle<Element>): Promise<string[]> {
  const headerNameElement = await row.waitForSelector('.header-name');
  assert.isOk(headerNameElement);
  const headerNameWidget = await devToolsPage.$('devtools-widget', headerNameElement);
  const headerNameText = headerNameWidget ?
      await (await devToolsPage.waitFor('.editable', headerNameWidget)).evaluate(el => el.textContent || '') :
      await headerNameElement.evaluate(el => el.textContent || '');

  const headerValueElement = await row.waitForSelector('.header-value');
  assert.isOk(headerValueElement);
  const headerValueWidget = await devToolsPage.$('devtools-widget', headerValueElement);
  const headerValueText = headerValueWidget ?
      await (await devToolsPage.waitFor('.editable', headerValueWidget)).evaluate(el => el.textContent || '') :
      await headerValueElement.evaluate(el => el.textContent || '');

  return [headerNameText.trim(), headerValueText.trim()];
}

export async function elementContainsTextWithSelector(
    element: puppeteer.ElementHandle<Element>, textContent: string, selector: string): Promise<boolean> {
  const selectedElements = await element.evaluate((node, selector) => {
    return [...node.querySelectorAll(selector)].map(node => node.textContent || '') || [];
  }, selector);
  return selectedElements.includes(textContent);
}

export function veImpressionForNetworkPanel(options?: {newFilterBar?: boolean}): {
  impressions: string[],
} {
  const filterBar = options?.newFilterBar ?
      [
        veImpression('DropDown', 'request-types'),
        veImpression('DropDown', 'more-filters'),
        veImpression('Toggle', 'invert-filter'),
        veImpression('TextField', 'filter'),
      ] :
      [
        veImpression('DropDown', 'more-filters'),
        veImpression(
            'Section', 'filter-bitset',
            [
              veImpression('Item', 'all'),
              veImpression('Item', 'xhr'),
              veImpression('Item', 'document'),
              veImpression('Item', 'stylesheet'),
              veImpression('Item', 'script'),
              veImpression('Item', 'font'),
              veImpression('Item', 'image'),
              veImpression('Item', 'media'),
              veImpression('Item', 'manifest'),
              veImpression('Item', 'socket'),
              veImpression('Item', 'wasm'),
              veImpression('Item', 'other'),
            ]),
        veImpression('TextField', 'filter'),
        veImpression('Toggle', 'invert-filter'),
      ];
  return veImpression('Panel', 'network', [
    veImpression('Toolbar', 'filter-bar', filterBar),
    veImpression(
        'Toolbar', 'network-main',
        [
          veImpression('Toggle', 'network.toggle-recording'),
          veImpression('Action', 'network.clear'),
          veImpression('Toggle', 'filter'),
          veImpression('Toggle', 'search'),
          veImpression('Action', 'network-conditions'),
          veImpression('Action', 'import-har'),
          veImpression('Action', 'export-har'),
          veImpression('Toggle', 'network-log.preserve-log'),
          veImpression('Toggle', 'cache-disabled'),
          veImpression('DropDown', 'active-network-condition-key'),
        ]),
    veImpression('Timeline', 'network-overview'),
    veImpression('Toggle', 'network-settings'),
    veImpression(
        'Section', 'empty-view',
        [
          veImpression('Action', 'inspector-main.reload'),
          veImpression('Link', 'learn-more'),
        ]),
    veImpression('TableHeader', 'name'),
    veImpression('TableHeader', 'status'),
    veImpression('TableHeader', 'type'),
    veImpression('TableHeader', 'initiator'),
    veImpression('TableHeader', 'size'),
    veImpression('TableHeader', 'time'),
  ]);
}

export async function clickInfobarButton(devToolsPage: DevToolsPage): Promise<void> {
  const infoBar = await devToolsPage.waitForAria('Select a folder to store override files in');
  // Allow time for infobar to animate in before clicking the button
  await devToolsPage.timeout(550);
  await devToolsPage.click('.infobar-main-row .infobar-button', {
    root: infoBar,
  });
}

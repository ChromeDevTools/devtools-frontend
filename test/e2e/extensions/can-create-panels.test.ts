// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
/// <reference types="../../../extension-api/ExtensionAPI.d.ts" />

import {assert} from 'chai';
import type * as puppeteer from 'puppeteer-core';

import type {Chrome} from '../../../extension-api/ExtensionAPI.js';
import {expectError} from '../../conductor/events.js';
import {describe, it} from '../conductor/mocha-interface.js';
import {
  loadExtension,
} from '../helpers/extension-helpers.js';
import type {DevToolsPage} from '../shared/DevToolsPage.js';

declare global {
  interface Window {
    searchEvents: Array<{action: string, queryString?: string}>;
  }
}

const EXPECTED_PANEL_SHAPE = {
  createStatusBarButton: 'function',
  onHidden: {
    addListener: 'function',
    removeListener: 'function',
  },
  onSearch: {
    addListener: 'function',
    removeListener: 'function',
  },
  onShown: {
    addListener: 'function',
    removeListener: 'function',
  },
  show: 'function',
};

async function createPanel(extension: puppeteer.Frame, resourcePath = '') {
  return await extension.evaluate(
      (path: string) => new Promise<string>(
          r => window.chrome.devtools.panels.create(
              'extension-tab-title', /* iconPath=*/ '', /* resourcePath=*/ path,
              (...args: unknown[]) => r(JSON.stringify(args)))),
      resourcePath);
}

async function createPanelAndInspectShape(extension: puppeteer.Frame, title: string, resourcePath: string) {
  return await extension.evaluate((panelTitle: string, path: string) => {
    function inspectObjectShape(value: unknown): unknown {
      if (typeof value === 'function') {
        return 'function';
      }
      if (typeof value !== 'object' || value === null) {
        return typeof value;
      }
      const shape: Record<string, unknown> = {};
      const keys: string[] = [];
      for (const key in value) {
        keys.push(key);
      }
      for (const key of keys.sort()) {
        shape[key] = inspectObjectShape((value as Record<string, unknown>)[key]);
      }
      return shape;
    }

    return new Promise<{argCount: number, panelShape: unknown}>(
        resolve => window.chrome.devtools.panels.create(
            panelTitle, /* iconPath=*/ '', /* resourcePath=*/ path, (...args: unknown[]) => {
              resolve({argCount: args.length, panelShape: inspectObjectShape(args[0])});
            }));
  }, title, resourcePath);
}

async function openAndVerifyExtensionPanel(devToolsPage: DevToolsPage, persistentId: string, expectedSrc: string,
                                           menuAlreadyOpen = false) {
  if (!menuAlreadyOpen) {
    await devToolsPage.clickMoreTabsButton();
  }
  await devToolsPage.click(`[role="menuitem"][jslog*="${persistentId}"]`);
  const tab = await devToolsPage.waitFor(`[id="tab-${persistentId}"][aria-selected="true"]`);
  assert.strictEqual(await tab.evaluate(el => el.getAttribute('aria-label')), 'Test Panel');
  const iframe = await devToolsPage.waitFor(`[aria-label="Test Panel panel"] iframe[src="${expectedSrc}"]`);
  const frame = await iframe.contentFrame();
  assert.isNotNull(frame);
  const content = await frame.waitForSelector('#test-panel-content');
  assert.strictEqual(await content?.evaluate(el => el.textContent?.trim()), 'Hello');
}

describe('The Extension API', () => {
  it('can create panels with callbacks', async ({devToolsPage, inspectedPage}) => {
    await inspectedPage.goToResource('empty.html');
    const extension = await loadExtension(devToolsPage, inspectedPage, 'TestExtension', undefined, undefined);

    const callbackArgs = await createPanel(extension);

    assert.deepEqual(callbackArgs, '[{"onShown":{},"onHidden":{},"onSearch":{}}]');
  });

  it('rejects absolute resource URLs', async ({devToolsPage, inspectedPage}) => {
    await inspectedPage.goToResource('empty.html');
    const extension = await loadExtension(devToolsPage, inspectedPage, 'TestExtension', undefined, undefined);

    const error = expectError(
        'Extension server error: Invalid argument page: Resources paths cannot point to non-extension resources');
    // absolute URLs should report an error and not create a panel view
    await createPanel(extension, 'http://example.com');
    await devToolsPage.waitForFunction(async () => error.caught);
    await devToolsPage.waitForAriaNone('extension-tab-title');
  });

  it('handles absolute resource paths correctly', async ({devToolsPage, inspectedPage}) => {
    expectError('Unknown VE context: \'https://localhostextension-tab-title\'');
    await inspectedPage.goToResource('empty.html');
    const extension = await loadExtension(devToolsPage, inspectedPage, 'TestExtension', undefined, undefined);

    await createPanel(extension, '/blank.html');
    await devToolsPage.clickMoreTabsButton();
    const header = await devToolsPage.waitForAria('extension-tab-title');
    await header.click();
    const panel = await devToolsPage.waitForAria('extension-tab-title panel');
    const page = await devToolsPage.waitFor('iframe', panel);
    const target = await page.evaluate(e => e.src);
    assert.strictEqual(target, `${inspectedPage.domain()}/blank.html`);
  });

  it('handles relative resource paths correctly', async ({devToolsPage, inspectedPage}) => {
    expectError('Unknown VE context: \'https://localhostextension-tab-title\'');
    await inspectedPage.goToResource('empty.html');
    const extension = await loadExtension(devToolsPage, inspectedPage, 'TestExtension', undefined, undefined);
    await createPanel(extension, 'blank.html');
    await devToolsPage.clickMoreTabsButton();
    const header = await devToolsPage.waitForAria('extension-tab-title');
    await header.click();
    const panel = await devToolsPage.waitForAria('extension-tab-title panel');
    const page = await devToolsPage.waitFor('iframe', panel);
    const target = await page.evaluate(e => e.src);
    assert.strictEqual(target, `${inspectedPage.domain()}/blank.html`);
  });

  it('can handle search events', async ({devToolsPage, inspectedPage}) => {
    expectError('Unknown VE context: \'https://localhostSearchPanel\'');
    await inspectedPage.goToResource('empty.html');
    const extension = await loadExtension(devToolsPage, inspectedPage, 'TestExtension', undefined, undefined);

    const page = new URL(`${inspectedPage.getResourcesPath()}/extensions/test_panel.html`).pathname;

    await extension.evaluate(async (page: string) => {
      window.searchEvents = [];
      const panel = await new Promise<Chrome.DevTools.ExtensionPanel>(
          r => window.chrome.devtools.panels.create('SearchPanel', '', page, r));
      panel.onSearch.addListener((action, queryString) => window.searchEvents.push({action, queryString}));
    }, page);

    await devToolsPage.clickMoreTabsButton();
    await devToolsPage.waitForAria('SearchPanel');
    await devToolsPage.click('[aria-label=SearchPanel]');

    const panel = await devToolsPage.waitForAria('SearchPanel panel');
    await devToolsPage.waitFor('iframe', panel);

    // Trigger search
    await devToolsPage.pressKey('F', {control: true});
    const search = await devToolsPage.waitFor('#search-input-field');
    await search.type('abc');

    // Wait for performSearch
    await devToolsPage.waitForFunction(() => {
      return extension.evaluate(
          () => window.searchEvents.some(e => e.action === 'performSearch' && e.queryString === 'abc'));
    });

    // Press Enter to go to next result
    await devToolsPage.pressKey('Enter');

    // Wait for nextSearchResult
    await devToolsPage.waitForFunction(() => {
      return extension.evaluate(() => window.searchEvents.some(e => e.action === 'nextSearchResult'));
    });

    // Press Shift+Enter to go to previous result
    await devToolsPage.pressKey('Enter', {shift: true});

    // Wait for previousSearchResult
    await devToolsPage.waitForFunction(() => {
      return extension.evaluate(() => window.searchEvents.some(e => e.action === 'previousSearchResult'));
    });

    const events = await extension.evaluate(() => window.searchEvents);
    assert.deepInclude(events, {action: 'performSearch', queryString: 'abc'});
    assert.deepInclude(events, {action: 'nextSearchResult'});
    assert.deepInclude(events, {action: 'previousSearchResult'});
  });

  it('allows multiple extensions to create panels independently', async ({devToolsPage, inspectedPage}) => {
    expectError('Unknown VE context: \'https://first-extension.testTestPanel\'');
    expectError('Unknown VE context: \'https://second-extension.testTestPanel\'');
    await inspectedPage.goToResource('empty.html');
    const page = new URL(`${inspectedPage.getResourcesPath()}/extensions/test_panel.html`).pathname;
    const firstResourcesPath = inspectedPage.getResourcesPath('first-extension.test');
    const secondResourcesPath = inspectedPage.getResourcesPath('second-extension.test');

    const firstExtension = await loadExtension(devToolsPage, inspectedPage, 'FirstTestExtension',
                                               `${firstResourcesPath}/extensions/empty_extension.html`, undefined);
    const firstResult = await createPanelAndInspectShape(firstExtension, 'Test Panel', page);
    assert.deepEqual(firstResult, {argCount: 1, panelShape: EXPECTED_PANEL_SHAPE});

    const secondExtension = await loadExtension(devToolsPage, inspectedPage, 'SecondTestExtension',
                                                `${secondResourcesPath}/extensions/empty_extension.html`, undefined);
    const secondResult = await createPanelAndInspectShape(secondExtension, 'Test Panel', page);
    assert.deepEqual(secondResult, {argCount: 1, panelShape: EXPECTED_PANEL_SHAPE});

    await devToolsPage.waitFor('iframe[data-devtools-extension="FirstTestExtension"]');
    await devToolsPage.waitFor('iframe[data-devtools-extension="SecondTestExtension"]');

    await devToolsPage.clickMoreTabsButton();
    await devToolsPage.waitFor('[role="menuitem"][jslog*="https://first-extension.testTestPanel"]');
    await devToolsPage.waitFor('[role="menuitem"][jslog*="https://second-extension.testTestPanel"]');

    await openAndVerifyExtensionPanel(devToolsPage, 'https://first-extension.testTestPanel',
                                      `${firstResourcesPath}/extensions/test_panel.html`, true);
    await openAndVerifyExtensionPanel(devToolsPage, 'https://second-extension.testTestPanel',
                                      `${secondResourcesPath}/extensions/test_panel.html`);
    await openAndVerifyExtensionPanel(devToolsPage, 'https://first-extension.testTestPanel',
                                      `${firstResourcesPath}/extensions/test_panel.html`);
  });
});

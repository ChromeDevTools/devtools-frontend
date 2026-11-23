// Copyright 2020 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';

import {describe, it, setup} from '../conductor/mocha-interface.js';
import {
  getPieChartLegendRows,
  getQuotaUsage,
  navigateToApplicationTab,
  navigateToStorage,
  waitForQuotaUsage,
} from '../helpers/application-helpers.js';
import {CONSOLE_TAB_SELECTOR} from '../helpers/console-helpers.js';
import {openSoftContextMenuAndClickOnItem} from '../helpers/context-menu-helpers.js';
import type {DevToolsPage} from '../shared/DevToolsPage.js';
import type {InspectedPage} from '../shared/InspectedPage.js';

// The parent suffix makes sure we wait for the Cookies item to have children before trying to click it.
const CLEAR_SITE_DATA_BUTTON_SELECTOR = '#storage-view-clear-button';
const INDEXEDDB_TREE_ITEM_SELECTOR = '[aria-label="IndexedDB"]';

async function ensureTreeItemExpanded(devToolsPage: DevToolsPage, selector: string): Promise<void> {
  const item = await devToolsPage.waitFor(selector);
  const isExpanded = await item.evaluate(el => el.getAttribute('aria-expanded') === 'true');
  if (!isExpanded) {
    await devToolsPage.click(selector);
    await devToolsPage.pressKey('ArrowRight');
    await devToolsPage.waitFor(`${selector}[aria-expanded="true"]`);
  }
}

async function getIndexedDBTreeLabels(devToolsPage: DevToolsPage): Promise<string[]> {
  const idbTreeItem = await devToolsPage.$(INDEXEDDB_TREE_ITEM_SELECTOR);
  if (!idbTreeItem) {
    return [];
  }
  return await idbTreeItem.evaluate(item => {
    if (!item.classList.contains('parent')) {
      return [];
    }
    const childrenList = item.nextElementSibling;
    if (!childrenList || childrenList.tagName !== 'OL') {
      return [];
    }
    return Array.from(childrenList.querySelectorAll('li[role="treeitem"]'))
        .filter(child => !child.closest('ol.children:not(.expanded)'))
        .map(child =>
                 child.querySelector('.tree-element-title')?.textContent ?? child.getAttribute('aria-label') ?? '');
  });
}

async function navigateToAppStorage(devToolsPage: DevToolsPage, inspectedPage: InspectedPage) {
  await navigateToApplicationTab(devToolsPage, inspectedPage, 'storage-quota');
  await navigateToStorage(devToolsPage);
}

describe('The Application Tab', () => {
  describe('contains a Storage pane', function() {
    // TODO (liviurau): Update navigateToApplicationTab helper to work in docked
    // mode and remove the setup below.
    setup({dockingMode: 'undocked'});

    it('which clears storage correctly using the clear button', async ({devToolsPage, inspectedPage}) => {
      await navigateToAppStorage(devToolsPage, inspectedPage);
      await inspectedPage.bringToFront();
      await inspectedPage.evaluate(async () => {
        const array: number[] = [];
        for (let i = 0; i < 20000; i++) {
          array.push(i % 10);
        }
        // @ts-expect-error
        await new Promise(resolve => createDatabase(resolve, 'Database1'));
        // @ts-expect-error
        await new Promise(resolve => createObjectStore(resolve, 'Database1', 'Store1', 'id', true));
        // @ts-expect-error
        await new Promise(resolve => addIDBValue(resolve, 'Database1', 'Store1', {key: 1, value: array}, ''));
      });

      await waitForQuotaUsage(devToolsPage, quota => quota > 800);

      // We may click too early. If the total quota exceeds 2999, some remaining
      // quota may show. Instead,
      // try to click another time, if necessary.
      await devToolsPage.waitForFunction(async () => {
        await devToolsPage.click(CLEAR_SITE_DATA_BUTTON_SELECTOR, {clickOptions: {delay: 250}});
        const quota = await getQuotaUsage(devToolsPage);
        return quota === 0;
      });
    });

    it('which reports storage correctly, including the pie chart legend', async ({devToolsPage, inspectedPage}) => {
      await navigateToAppStorage(devToolsPage, inspectedPage);
      await inspectedPage.evaluate(async () => {
        const array: number[] = [];
        for (let i = 0; i < 20000; i++) {
          array.push(i % 10);
        }
        // @ts-expect-error
        await new Promise(resolve => createDatabase(resolve, 'Database1'));
        // @ts-expect-error
        await new Promise(resolve => createObjectStore(resolve, 'Database1', 'Store1', 'id', true));
        // @ts-expect-error
        await new Promise(resolve => addIDBValue(resolve, 'Database1', 'Store1', {key: 1, value: array}, ''));
      });

      await waitForQuotaUsage(devToolsPage, quota => quota > 800);

      const rows = await getPieChartLegendRows(devToolsPage);
      // Only assert that the legend entries are correct.
      assert.lengthOf(rows, 2);
      assert.strictEqual(rows[0][2], 'IndexedDB');
      assert.strictEqual(rows[1][2], 'Total');
    });
  });

  describe('contains an IndexedDB tree', function() {
    setup({dockingMode: 'undocked'});

    async function refreshAndExpandIndexedDBTree(devToolsPage: DevToolsPage): Promise<string[]> {
      await openSoftContextMenuAndClickOnItem(devToolsPage, INDEXEDDB_TREE_ITEM_SELECTOR, 'Refresh IndexedDB');
      await devToolsPage.waitFor(`${INDEXEDDB_TREE_ITEM_SELECTOR}.parent`);
      await ensureTreeItemExpanded(devToolsPage, INDEXEDDB_TREE_ITEM_SELECTOR);

      const databaseSelector = `${INDEXEDDB_TREE_ITEM_SELECTOR} + ol > li[aria-label="testDatabase"]`;
      await devToolsPage.waitFor(`${databaseSelector}.parent`);
      await ensureTreeItemExpanded(devToolsPage, databaseSelector);

      const objectStoreSelector = `${databaseSelector} + ol > li[aria-label="testObjectStore"]`;
      await devToolsPage.waitFor(`${objectStoreSelector}.parent`);
      await ensureTreeItemExpanded(devToolsPage, objectStoreSelector);

      return await devToolsPage.waitForFunction(async () => {
        const labels = await getIndexedDBTreeLabels(devToolsPage);
        return labels.length === 3 ? labels : undefined;
      });
    }

    async function waitForEmptyIndexedDBTree(devToolsPage: DevToolsPage): Promise<string[]> {
      return await devToolsPage.waitForFunction(async () => {
        const idbTreeItem = await devToolsPage.$(INDEXEDDB_TREE_ITEM_SELECTOR);
        if (!idbTreeItem) {
          return undefined;
        }
        const isParent = await idbTreeItem.evaluate(item => item.classList.contains('parent'));
        if (isParent) {
          return undefined;
        }
        return await getIndexedDBTreeLabels(devToolsPage);
      });
    }

    it('tracks IndexedDB creation, cross-origin navigation, return, and deletion',
       async ({devToolsPage, inspectedPage}) => {
         await inspectedPage.goToResource('application/storage-quota.html');

         // Start in Console before switching to Application so IndexedDB initializes lazily on panel switch.
         await devToolsPage.click(CONSOLE_TAB_SELECTOR);
         await devToolsPage.waitFor('.console-prompt-editor-container');
         await devToolsPage.click('#tab-resources');
         await devToolsPage.click(INDEXEDDB_TREE_ITEM_SELECTOR);
         assert.deepEqual(await waitForEmptyIndexedDBTree(devToolsPage), []);

         await inspectedPage.evaluate(async () => {
           // @ts-expect-error Defined in storage-quota.html
           await new Promise(resolve => createDatabase(resolve, 'testDatabase'));
           // @ts-expect-error Defined in storage-quota.html
           await new Promise(resolve => createObjectStore(resolve, 'testDatabase', 'testObjectStore', '', false));
           await new Promise(
               resolve =>
                   // @ts-expect-error Defined in storage-quota.html
               createObjectStoreIndex(resolve, 'testDatabase', 'testObjectStore', 'testIndexName', '', false, false));
         });

         assert.deepEqual(await refreshAndExpandIndexedDBTree(devToolsPage), [
           'testDatabase',
           'testObjectStore',
           'testIndexName',
         ]);

         // Navigating to another security origin clears the previous origin's IndexedDB tree entries.
         await inspectedPage.goToResourceWithCustomHost('devtools.oopif.test', 'empty.html');
         assert.deepEqual(await waitForEmptyIndexedDBTree(devToolsPage), []);

         // Navigating back and refreshing restores the previously created database hierarchy.
         await inspectedPage.goToResource('application/storage-quota.html');
         assert.deepEqual(await refreshAndExpandIndexedDBTree(devToolsPage), [
           'testDatabase',
           'testObjectStore',
           'testIndexName',
         ]);

         await inspectedPage.evaluate(async () => {
           await new Promise(
               // @ts-expect-error Defined in storage-quota.html
               resolve => deleteObjectStoreIndex(resolve, 'testDatabase', 'testObjectStore', 'testIndexName'));
           // @ts-expect-error Defined in storage-quota.html
           await new Promise(resolve => deleteObjectStore(resolve, 'testDatabase', 'testObjectStore'));
           // @ts-expect-error Defined in storage-quota.html
           await new Promise(resolve => deleteDatabase(resolve, 'testDatabase'));
         });

         await openSoftContextMenuAndClickOnItem(devToolsPage, INDEXEDDB_TREE_ITEM_SELECTOR, 'Refresh IndexedDB');
         assert.deepEqual(await waitForEmptyIndexedDBTree(devToolsPage), []);
       });
  });
});

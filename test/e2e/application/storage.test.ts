// Copyright 2020 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';

import {expectError} from '../../conductor/events.js';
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
const FRAMES_TREE_ITEM_SELECTOR = '[aria-label="Resources Section"]';
const IFRAME_FRAME_LABEL = 'indexeddb-in-iframe.html';

async function ensureTreeItemExpanded(devToolsPage: DevToolsPage, selector: string): Promise<void> {
  const item = await devToolsPage.waitFor(selector);
  const isExpanded = await item.evaluate(el => el.getAttribute('aria-expanded') === 'true');
  if (!isExpanded) {
    await devToolsPage.click(selector);
    await devToolsPage.pressKey('ArrowRight');
    await devToolsPage.waitFor(`${selector}[aria-expanded="true"]`);
  }
}

async function getExpandedSubtreeLabels(devToolsPage: DevToolsPage, rootSelector: string): Promise<string[]> {
  const rootItem = await devToolsPage.$(rootSelector);
  if (!rootItem) {
    return [];
  }
  return await rootItem.evaluate(item => {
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

async function getIndexedDBTreeLabels(devToolsPage: DevToolsPage): Promise<string[]> {
  return await getExpandedSubtreeLabels(devToolsPage, INDEXEDDB_TREE_ITEM_SELECTOR);
}

async function waitForStorageOrigins(
    devToolsPage: DevToolsPage,
    storageName: string,
    expectedOrigins: string[],
    ): Promise<string[]> {
  const storageSelector = `[aria-label="${storageName}"].parent`;
  await ensureTreeItemExpanded(devToolsPage, storageSelector);
  const sortedExpected = [...expectedOrigins].sort();
  return await devToolsPage.waitForFunction(async () => {
    const childItems = await devToolsPage.$$(`${storageSelector} + ol > li[role="treeitem"]`);
    const labels = await Promise.all(childItems.map(item => item.evaluate(el => el.getAttribute('aria-label') ?? '')));
    labels.sort();
    if (labels.length === sortedExpected.length && labels.every((label, index) => label === sortedExpected[index])) {
      return labels;
    }
    return undefined;
  });
}

async function waitForFramesTreeLabels(
    devToolsPage: DevToolsPage,
    expectedLabels: string[],
    ): Promise<string[]> {
  await ensureTreeItemExpanded(devToolsPage, FRAMES_TREE_ITEM_SELECTOR);
  const topSelector = `${FRAMES_TREE_ITEM_SELECTOR} + ol > li[aria-label="top"]`;
  await ensureTreeItemExpanded(devToolsPage, topSelector);
  return await devToolsPage.waitForFunction(async () => {
    const iframeSelector = `${topSelector} + ol > li[aria-label="${IFRAME_FRAME_LABEL}"].parent`;
    const iframeNode = await devToolsPage.$(iframeSelector);
    if (iframeNode) {
      const isExpanded = await iframeNode.evaluate(el => el.getAttribute('aria-expanded') === 'true');
      if (!isExpanded) {
        await devToolsPage.click(iframeSelector);
        await devToolsPage.pressKey('ArrowRight');
      }
    }
    const labels = (await getExpandedSubtreeLabels(devToolsPage, FRAMES_TREE_ITEM_SELECTOR))
                       .filter(label => label !== 'Other' && label !== 'favicon.ico');
    if (labels.length === expectedLabels.length && labels.every((label, index) => label === expectedLabels[index])) {
      return labels;
    }
    return undefined;
  });
}

async function appendOopifIframe(inspectedPage: InspectedPage, iframeUrl: string): Promise<void> {
  await inspectedPage.evaluate(async url => {
    await new Promise<void>(resolve => {
      const onMessage = (event: MessageEvent): void => {
        if (event.data === 'indexeddb-iframe-ready') {
          window.removeEventListener('message', onMessage);
          resolve();
        }
      };
      window.addEventListener('message', onMessage);
      const iframe = document.createElement('iframe');
      iframe.id = 'indexeddb_page';
      iframe.src = url;
      // eslint-disable-next-line @devtools/no-document-body-mutation
      document.body.appendChild(iframe);
    });
  }, iframeUrl);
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

    it('tracks storages, IndexedDB, cookies, and frames across OOPIF iframe add, remove, and re-add',
       async ({devToolsPage, inspectedPage}) => {
         // Removing an OOPIF can race an in-flight CacheStorage.requestCacheNames call (crbug.com/466779634).
         expectError('Request CacheStorage.requestCacheNames failed. ' +
                     '{"code":-32602,"message":"No frame found for given storage key"}');
         const mainOrigin = inspectedPage.domain();
         const iframeOrigin = inspectedPage.domain('devtools.oopif.test');
         const bothOrigins = [mainOrigin, iframeOrigin].sort();
         const iframeUrl = `${inspectedPage.getOopifResourcesPath()}/application/indexeddb-in-iframe.html`;

         await inspectedPage.goToResource('application/storage-quota.html');
         await devToolsPage.click('#tab-resources');
         await devToolsPage.click(INDEXEDDB_TREE_ITEM_SELECTOR);
         assert.deepEqual(await waitForEmptyIndexedDBTree(devToolsPage), []);

         // 1. Add OOPIF iframe creating Database-iframe before the main frame creates Database-main-frame.
         await appendOopifIframe(inspectedPage, iframeUrl);
         await openSoftContextMenuAndClickOnItem(devToolsPage, INDEXEDDB_TREE_ITEM_SELECTOR, 'Refresh IndexedDB');
         await devToolsPage.waitFor(`${INDEXEDDB_TREE_ITEM_SELECTOR}.parent`);
         await ensureTreeItemExpanded(devToolsPage, INDEXEDDB_TREE_ITEM_SELECTOR);
         const iframeDbSelector = `${INDEXEDDB_TREE_ITEM_SELECTOR} + ol > li[aria-label="Database-iframe"]`;
         await devToolsPage.waitFor(`${iframeDbSelector}.parent`);
         await ensureTreeItemExpanded(devToolsPage, iframeDbSelector);
         await devToolsPage.waitForFunction(async () => {
           const labels = await getIndexedDBTreeLabels(devToolsPage);
           return labels.length === 2 && labels[0] === 'Database-iframe' && labels[1] === 'Database-iframe';
         });

         await inspectedPage.evaluate(async () => {
           // @ts-expect-error Defined in storage-quota.html
           await new Promise(resolve => createDatabase(resolve, 'Database-main-frame'));
         });
         await openSoftContextMenuAndClickOnItem(devToolsPage, INDEXEDDB_TREE_ITEM_SELECTOR, 'Refresh IndexedDB');
         await devToolsPage.waitFor(`${iframeDbSelector}.parent`);
         await ensureTreeItemExpanded(devToolsPage, iframeDbSelector);
         const initialIdbLabels = await devToolsPage.waitForFunction(async () => {
           const labels = await getIndexedDBTreeLabels(devToolsPage);
           return labels.length === 3 ? labels : undefined;
         });
         assert.deepEqual(initialIdbLabels, ['Database-iframe', 'Database-iframe', 'Database-main-frame']);
         assert.deepEqual(await waitForStorageOrigins(devToolsPage, 'Local storage', bothOrigins), bothOrigins);
         assert.deepEqual(await waitForStorageOrigins(devToolsPage, 'Session storage', bothOrigins), bothOrigins);
         assert.deepEqual(await waitForStorageOrigins(devToolsPage, 'Cookies', bothOrigins), bothOrigins);
         assert.deepEqual(
             await waitForFramesTreeLabels(
                 devToolsPage, ['top', IFRAME_FRAME_LABEL, 'indexeddb-in-iframe.html', 'storage-quota.html']),
             ['top', IFRAME_FRAME_LABEL, 'indexeddb-in-iframe.html', 'storage-quota.html']);

         // 2. Remove iframe: DOMStorage, IndexedDB, and Frames drop iframe entries while Cookies retain both origins.
         await inspectedPage.evaluate(() => {
           document.getElementById('indexeddb_page')?.remove();
         });
         const afterRemoveIdbLabels = await devToolsPage.waitForFunction(async () => {
           const labels = await getIndexedDBTreeLabels(devToolsPage);
           return labels.length === 1 ? labels : undefined;
         });
         assert.deepEqual(afterRemoveIdbLabels, ['Database-main-frame']);
         assert.deepEqual(await waitForStorageOrigins(devToolsPage, 'Local storage', [mainOrigin]), [mainOrigin]);
         assert.deepEqual(await waitForStorageOrigins(devToolsPage, 'Session storage', [mainOrigin]), [mainOrigin]);
         assert.deepEqual(await waitForStorageOrigins(devToolsPage, 'Cookies', bothOrigins), bothOrigins);
         assert.deepEqual(await waitForFramesTreeLabels(devToolsPage, ['top', 'storage-quota.html']),
                          ['top', 'storage-quota.html']);

         // 3. Re-add iframe: DOMStorage, IndexedDB, and Frames repopulate with iframe data.
         await appendOopifIframe(inspectedPage, iframeUrl);
         await openSoftContextMenuAndClickOnItem(devToolsPage, INDEXEDDB_TREE_ITEM_SELECTOR, 'Refresh IndexedDB');
         await devToolsPage.waitFor(`${iframeDbSelector}.parent`);
         await ensureTreeItemExpanded(devToolsPage, iframeDbSelector);
         const afterReaddIdbLabels = await devToolsPage.waitForFunction(async () => {
           const labels = await getIndexedDBTreeLabels(devToolsPage);
           return labels.length === 3 ? labels : undefined;
         });
         assert.deepEqual(afterReaddIdbLabels, ['Database-main-frame', 'Database-iframe', 'Database-iframe']);
         assert.deepEqual(await waitForStorageOrigins(devToolsPage, 'Local storage', bothOrigins), bothOrigins);
         assert.deepEqual(await waitForStorageOrigins(devToolsPage, 'Session storage', bothOrigins), bothOrigins);
         assert.deepEqual(await waitForStorageOrigins(devToolsPage, 'Cookies', bothOrigins), bothOrigins);
         assert.deepEqual(
             await waitForFramesTreeLabels(
                 devToolsPage, ['top', IFRAME_FRAME_LABEL, 'indexeddb-in-iframe.html', 'storage-quota.html']),
             ['top', IFRAME_FRAME_LABEL, 'indexeddb-in-iframe.html', 'storage-quota.html']);
       });
  });
});

// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import type * as puppeteer from 'puppeteer-core';

import type {Chrome} from '../../../extension-api/ExtensionAPI.js';
import {describe, it} from '../conductor/mocha-interface.js';
import {navigateToConsoleTab, waitForLastConsoleMessageToHaveContent} from '../helpers/console-helpers.js';
import {loadExtension} from '../helpers/extension-helpers.js';
import {retrieveCodeMirrorEditorContent} from '../helpers/sources-helpers.js';
import type {DevToolsPage} from '../shared/DevToolsPage.js';
import type {InspectedPage} from '../shared/InspectedPage.js';

async function setupReloadExtension(devToolsPage: DevToolsPage,
                                    inspectedPage: InspectedPage): Promise<puppeteer.Frame> {
  await inspectedPage.goToResource('extensions/reload.html');
  const extension = await loadExtension(devToolsPage, inspectedPage, 'TestExtension', undefined, undefined);
  const resourceUrl = `${inspectedPage.getResourcesPath()}/extensions/reload.html`;
  // Ensure DevTools' ResourceTreeModel has synced reload.html before issuing inspectedWindow.reload().
  await extension.waitForFunction(async (url: string) => {
    const resources =
        await new Promise<Chrome.DevTools.Resource[]>(r => window.chrome.devtools.inspectedWindow.getResources(r));
    return resources.some(resource => resource.url === url);
  }, undefined, resourceUrl);
  return extension;
}

async function readWindowBar(inspectedPage: InspectedPage): Promise<string> {
  return await inspectedPage.evaluate(() => (window as unknown as {bar: string}).bar);
}

async function reloadInspectedWindow(extension: puppeteer.Frame, inspectedPage: InspectedPage,
                                     reloadOptions?: {injectedScript: string}): Promise<void> {
  await Promise.all([
    inspectedPage.waitForNavigation({waitUntil: 'load'}),
    extension.evaluate(
        options => {
          return new Promise<void>(resolve => {
            function onNavigated(): void {
              window.chrome.devtools.network.onNavigated.removeListener(onNavigated);
              resolve();
            }
            window.chrome.devtools.network.onNavigated.addListener(onNavigated);
            if (options) {
              window.chrome.devtools.inspectedWindow.reload(options);
            } else {
              window.chrome.devtools.inspectedWindow.reload();
            }
          });
        },
        reloadOptions ?? null),
  ]);
}

describe('Extension inspectedWindow.reload', () => {
  it('injects script on reload and resets on subsequent reload', async ({devToolsPage, inspectedPage}) => {
    const extension = await setupReloadExtension(devToolsPage, inspectedPage);

    assert.strictEqual(await readWindowBar(inspectedPage), 'foo = undefined');

    await reloadInspectedWindow(extension, inspectedPage, {injectedScript: 'window.foo = 42;'});
    assert.strictEqual(await readWindowBar(inspectedPage), 'foo = 42');

    await reloadInspectedWindow(extension, inspectedPage);
    assert.strictEqual(await readWindowBar(inspectedPage), 'foo = undefined');
  });

  it('logs console messages from injectedScript and reveals its source in Sources',
     async ({devToolsPage, inspectedPage}) => {
       const extension = await setupReloadExtension(devToolsPage, inspectedPage);

       await reloadInspectedWindow(extension, inspectedPage, {injectedScript: 'console.log(42)'});

       await navigateToConsoleTab(devToolsPage);
       await waitForLastConsoleMessageToHaveContent(devToolsPage, '42');

       const consoleMessageLinkSelector =
           'div.console-group-messages .console-info-level .console-message-anchor button.devtools-link';
       const linkText = await devToolsPage.waitForFunction(async () => {
         const text = await devToolsPage.getTextContent(consoleMessageLinkSelector);
         return text?.trim() || undefined;
       });
       assert.match(linkText, /^VM\d+:1$/);
       const link = await devToolsPage.click(consoleMessageLinkSelector);
       await link.dispose();

       const editorLines = await devToolsPage.waitForFunction(async () => {
         const lines = await retrieveCodeMirrorEditorContent(devToolsPage);
         return lines.some(line => line.length > 0) ? lines : undefined;
       });
       assert.deepEqual(editorLines, ['(function(){console.log(42)})()']);
     });
});

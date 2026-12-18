// Copyright 2020 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {describe, it} from '../conductor/mocha-interface.js';
import {openPanelViaMoreTools} from '../helpers/settings-helpers.js';
import type {DevToolsPage} from '../shared/DevToolsPage.js';
import type {InspectedPage} from '../shared/InspectedPage.js';

describe('The Layers Panel', function() {
  async function getCurrentUrl(devToolsPage: DevToolsPage) {
    await devToolsPage.waitFor('[aria-label="layers"]');
    const element = await devToolsPage.waitFor('[aria-label="layers"]');
    return await element.evaluate(e => e.getAttribute('test-current-url'));
  }

  async function waitForCurrentUrl(devToolsPage: DevToolsPage, inspectedPage: InspectedPage, expectedUrl: string) {
    await devToolsPage.waitForFunction(async () => {
      if (await getCurrentUrl(devToolsPage) === expectedUrl) {
        return true;
      }
      // Trigger a layer tree update in case LayerTree.enable arrived after
      // the inspected page was brought to front.
      await inspectedPage.evaluate(() => {
        if (document.body) {
          document.body.style.willChange = document.body.style.willChange ? '' : 'transform';
        }
      });
      await inspectedPage.raf();
      return false;
    });
  }

  it('should keep the currently inspected url as an attribute', async ({devToolsPage, inspectedPage}) => {
    const targetUrl = 'layers/default.html';
    await inspectedPage.bringToFront();
    await inspectedPage.goToResource(targetUrl);

    await devToolsPage.bringToFront();
    await openPanelViaMoreTools(devToolsPage, 'Layers');
    await inspectedPage.bringToFront();

    const expectedUrl = `${inspectedPage.getResourcesPath()}/${targetUrl}`;
    await waitForCurrentUrl(devToolsPage, inspectedPage, expectedUrl);
  });

  it('should update the layers view when going offline', async ({devToolsPage, inspectedPage}) => {
    await openPanelViaMoreTools(devToolsPage, 'Layers');

    const targetUrl = 'layers/default.html';
    await inspectedPage.goToResource(targetUrl, {waitUntil: 'networkidle0'});
    await devToolsPage.bringToFront();
    await devToolsPage.raf();
    await inspectedPage.bringToFront();
    await waitForCurrentUrl(devToolsPage, inspectedPage, `${inspectedPage.getResourcesPath()}/${targetUrl}`);

    const session = await inspectedPage.page.createCDPSession();
    try {
      await session.send('Network.emulateNetworkConditions', {
        offline: true,
        latency: 0,
        downloadThroughput: 0,
        uploadThroughput: 0,
      });
      await inspectedPage.page.reload({waitUntil: 'networkidle0'});
      await devToolsPage.bringToFront();
      await devToolsPage.raf();
      await inspectedPage.bringToFront();
      await waitForCurrentUrl(devToolsPage, inspectedPage, 'chrome-error://chromewebdata/');
    } finally {
      await session.detach();
    }
  });
});

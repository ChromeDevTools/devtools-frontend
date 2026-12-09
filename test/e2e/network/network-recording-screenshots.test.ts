// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';

import {describe, it} from '../conductor/mocha-interface.js';
import {
  getAllRequestNames,
  navigateToNetworkTab,
  setKeepLog,
  waitForSomeRequestsToAppear,
} from '../helpers/network-helpers.js';
import type {DevToolsPage} from '../shared/DevToolsPage.js';

const CAPTURE_SCREENSHOTS_CHECKBOX_SELECTOR = 'input[type="checkbox"][title="Capture screenshots when loading a page"]';

async function waitForRecordingActive(devToolsPage: DevToolsPage): Promise<void> {
  await devToolsPage.waitForFunction(async () => {
    return await devToolsPage.evaluate(() => {
      const recordButton = document.querySelector('[aria-label="Stop recording network log"]');
      return recordButton?.shadowRoot?.querySelector('button')?.getAttribute('aria-pressed') === 'true';
    });
  });
}

async function setCaptureScreenshots(devToolsPage: DevToolsPage, wantChecked: boolean): Promise<void> {
  await devToolsPage.click('[aria-label="Network settings"]');
  const settingsPane = await devToolsPage.waitFor('.network-settings-pane:not([hidden])');
  const screenshotsCheckbox = await devToolsPage.waitFor<HTMLInputElement>(
      CAPTURE_SCREENSHOTS_CHECKBOX_SELECTOR,
      settingsPane,
  );
  try {
    const checked = await screenshotsCheckbox.evaluate(el => el.checked);
    if (checked !== wantChecked) {
      await devToolsPage.click(CAPTURE_SCREENSHOTS_CHECKBOX_SELECTOR, {root: settingsPane});
    }
    assert.strictEqual(await screenshotsCheckbox.evaluate(el => el.checked), wantChecked);
  } finally {
    await screenshotsCheckbox.dispose();
    await settingsPane.dispose();
    await devToolsPage.click('[aria-label="Network settings"]');
  }
}

describe('Network recording', function() {
  // Reloading with screenshot capture and filmstrip parsing can exceed the default 10s timeout.
  if (this.timeout() !== 0) {
    this.timeout(20_000);
  }

  it('keeps recording after page reload when Capture screenshots is enabled', async ({devToolsPage, inspectedPage}) => {
    await navigateToNetworkTab(devToolsPage, inspectedPage, 'hello.html');
    await setKeepLog(devToolsPage, false);
    await waitForSomeRequestsToAppear(devToolsPage, 1);

    await waitForRecordingActive(devToolsPage);

    await setCaptureScreenshots(devToolsPage, true);
    try {
      await devToolsPage.waitFor('.network-film-strip');

      await devToolsPage.click('[aria-label="Clear network log"]');
      const statusPane = await devToolsPage.waitFor('.network-status-pane');
      try {
        await devToolsPage.click('aria/Reload page', {root: statusPane});
      } finally {
        await statusPane.dispose();
      }

      await devToolsPage.waitForFunction(async () => {
        const [requestNames, frameCount] = await Promise.all([
          getAllRequestNames(devToolsPage),
          devToolsPage.evaluate(
              () => document.querySelector('.network-film-strip')?.shadowRoot?.querySelectorAll('.frame').length ?? 0),
        ]);
        return requestNames.includes('hello.html') && frameCount > 0;
      });

      await waitForRecordingActive(devToolsPage);
      await inspectedPage.evaluate(() => fetch('/test/e2e/resources/network/coffees.json').then(r => r.text()));
      await devToolsPage.waitForFunction(async () => {
        const requestNames = await getAllRequestNames(devToolsPage);
        return requestNames.includes('coffees.json');
      });
    } finally {
      await setCaptureScreenshots(devToolsPage, false);
    }
  });
});

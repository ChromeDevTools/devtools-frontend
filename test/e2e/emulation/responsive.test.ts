// Copyright 2024 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import {assert} from 'chai';

import {describe, it} from '../conductor/mocha-interface.js';
import {
  clickWidthInput,
  getZoom,
  openDeviceToolbar,
  selectZoomLevel,
  toggleFitToWindow,
  waitForZoom,
} from '../helpers/emulation-helpers.js';

describe('Custom devices', () => {
  it('can preserve zoom', async ({devToolsPage, inspectedPage}) => {
    await openDeviceToolbar(devToolsPage, inspectedPage);

    await selectZoomLevel(devToolsPage, '100%');
    assert.strictEqual(await getZoom(devToolsPage), '100%');

    await clickWidthInput(devToolsPage);
    await devToolsPage.page.keyboard.press('ArrowDown');
    await waitForZoom(devToolsPage, '100%');

    await selectZoomLevel(devToolsPage, '50%');
    assert.strictEqual(await getZoom(devToolsPage), '50%');

    await clickWidthInput(devToolsPage);
    await devToolsPage.page.keyboard.press('ArrowDown');
    await waitForZoom(devToolsPage, '50%');

    await toggleFitToWindow(devToolsPage);

    await clickWidthInput(devToolsPage);
    await devToolsPage.page.keyboard.press('ArrowDown');
    await waitForZoom(devToolsPage, 'Fit to window');
  });

  it('can cycle device presets with previous and next stepper buttons', async ({devToolsPage, inspectedPage}) => {
    await openDeviceToolbar(devToolsPage, inspectedPage);

    const deviceSelect = await devToolsPage.waitFor('.device-mode-toolbar select[aria-label="Device type"]');
    const initialValue = await deviceSelect.evaluate(el => (el as HTMLSelectElement).value);
    assert.strictEqual(initialValue, 'Responsive');

    await devToolsPage.click('.device-mode-toolbar devtools-button[title^="Next device: "]');
    await devToolsPage.waitForFunction(async () => {
      const value = await deviceSelect.evaluate(el => (el as HTMLSelectElement).value);
      return value !== 'Responsive';
    });

    await devToolsPage.click('.device-mode-toolbar devtools-button[title="Previous device: Responsive"]');
    await devToolsPage.waitForFunction(async () => {
      const value = await deviceSelect.evaluate(el => (el as HTMLSelectElement).value);
      return value === 'Responsive';
    });
  });
});

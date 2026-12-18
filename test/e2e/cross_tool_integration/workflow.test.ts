// Copyright 2020 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {describe, it, setup} from '../conductor/mocha-interface.js';
import {navigateToConsoleTab, waitForConsoleInfoMessageAndClickOnLink} from '../helpers/console-helpers.js';
import {
  clickOnContextMenuItemFromTab,
  MOVE_TO_DRAWER_SELECTOR,
  MOVE_TO_MAIN_TAB_BAR_SELECTOR,
  tabExistsInDrawer,
  tabExistsInMainPanel,
} from '../helpers/cross-tool-helper.js';
import {clickOnFirstLinkInStylesPanel, navigateToElementsTab} from '../helpers/elements-helpers.js';
import {LAYERS_TAB_SELECTOR} from '../helpers/layers-helpers.js';
import {MEMORY_TAB_ID, navigateToMemoryTab} from '../helpers/memory-helpers.js';
import {
  navigateToBottomUpTab,
  navigateToPerformanceTab,
  startRecording,
  stopRecording,
} from '../helpers/performance-helpers.js';
import {openPanelViaMoreTools} from '../helpers/settings-helpers.js';
import type {DevToolsPage} from '../shared/DevToolsPage.js';
import type {InspectedPage} from '../shared/InspectedPage.js';

describe('A user can navigate across', function() {
  async function setupForTests(devToolsPage: DevToolsPage, inspectedPage: InspectedPage) {
    await inspectedPage.goToResource('cross_tool/default.html');
    await devToolsPage.closeAllCloseableTabs();
  }

  it('Console -> Sources', async ({devToolsPage, inspectedPage}) => {
    await setupForTests(devToolsPage, inspectedPage);
    await navigateToConsoleTab(devToolsPage);
    await waitForConsoleInfoMessageAndClickOnLink(devToolsPage);
    await devToolsPage.waitFor('.panel[aria-label="sources"]');
  });

  it('Console -> Issues', async ({devToolsPage, inspectedPage}) => {
    await setupForTests(devToolsPage, inspectedPage);
    await navigateToConsoleTab(devToolsPage);
    await devToolsPage.click('#console-issues-counter');
    await devToolsPage.waitFor('[aria-label="Issues panel"]');
  });

  it('Elements -> Sources', async ({devToolsPage, inspectedPage}) => {
    await setupForTests(devToolsPage, inspectedPage);
    await navigateToElementsTab(devToolsPage);
    await clickOnFirstLinkInStylesPanel(devToolsPage);
    await devToolsPage.waitFor('.panel[aria-label="sources"]');
  });

  it('Performance -> Sources', async ({devToolsPage, inspectedPage}) => {
    await setupForTests(devToolsPage, inspectedPage);
    await navigateToPerformanceTab(devToolsPage, inspectedPage, undefined);

    await startRecording(devToolsPage);

    // Run JS work in default.html for a short burst so the CPU profiler reliably
    // captures samples attributed to default.html without waiting for slow
    // trace-buffer progress ticks.
    await inspectedPage.evaluate(() => {
      const end = performance.now() + 150;
      while (performance.now() < end) {
        // global getTime is defined in cross_tool/default.html
        (window as unknown as {getTime: () => void}).getTime();
      }
    });

    await stopRecording(devToolsPage);

    await navigateToBottomUpTab(devToolsPage, 'script-location');

    await devToolsPage.click('.devtools-link[title*="default.html"]');
    await devToolsPage.waitFor('.panel[aria-label="sources"]');
  });
});

describe('A user can move tabs', function() {
  // TODO: Memory panel is not show in the toolbar in docked mode
  setup({dockingMode: 'undocked'});

  it('Move Memory to drawer', async ({devToolsPage}) => {
    await navigateToMemoryTab(devToolsPage);
    await tabExistsInMainPanel(devToolsPage, MEMORY_TAB_ID);
    await clickOnContextMenuItemFromTab(devToolsPage, MEMORY_TAB_ID, MOVE_TO_DRAWER_SELECTOR);
    await tabExistsInDrawer(devToolsPage, MEMORY_TAB_ID);
  });

  it('Move Animations to main panel', async ({devToolsPage}) => {
    const ANIMATIONS_TAB_ID = '#tab-animations';
    await openPanelViaMoreTools(devToolsPage, 'Animations');
    await tabExistsInDrawer(devToolsPage, ANIMATIONS_TAB_ID);
    await clickOnContextMenuItemFromTab(devToolsPage, ANIMATIONS_TAB_ID, MOVE_TO_MAIN_TAB_BAR_SELECTOR);
    await tabExistsInMainPanel(devToolsPage, ANIMATIONS_TAB_ID);
  });
});

describe('A user can open panels via the "panel" query param', function() {
  it('Layers is shown', async ({devToolsPage}) => {
    await devToolsPage.reloadWithParams({panel: 'layers'});
    await tabExistsInMainPanel(devToolsPage, LAYERS_TAB_SELECTOR);
  });
});

// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';

import {assertScreenshot, TEST_CONTAINER_ID} from '../../testing/DOMHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';

import type * as LighthouseModule from './lighthouse.js';

describe('LighthouseTimespanView', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  let lighthouse: typeof LighthouseModule;

  beforeEach(async () => {
    lighthouse = await import('./lighthouse.js');
  });

  it('renders correctly', async () => {
    const panel = {
      handleTimespanEnd: () => {},
      handleRunCancel: () => {},
    } as unknown as LighthouseModule.LighthousePanel.LighthousePanel;

    const view = new lighthouse.LighthouseTimespanView.TimespanView(panel);

    const container = document.getElementById(TEST_CONTAINER_ID);
    assert(container);
    container.append(view.contentElement);

    // Ensure contentElement has size
    view.contentElement.style.width = '800px';
    view.contentElement.style.height = '600px';
    view.contentElement.style.display = 'block';

    await assertScreenshot('lighthouse/LighthouseTimespanView.png');
  });
});

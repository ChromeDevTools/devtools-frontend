// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as i18n from '../../core/i18n/i18n.js';
import * as SDK from '../../core/sdk/sdk.js';
import {assertScreenshot, doubleRaf, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {createTarget} from '../../testing/EnvironmentHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {MockCDPConnection} from '../../testing/MockCDPConnection.js';
import {mockResourceTree} from '../../testing/ResourceTreeHelpers.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import * as UI from '../../ui/legacy/legacy.js';
import {html} from '../../ui/lit/lit.js';

import * as Application from './application.js';

describe('ResourcesPanel', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  setupRuntimeHooks();

  let target: SDK.Target.Target;
  let panel: Application.ResourcesPanel.ResourcesPanel;

  beforeEach(() => {
    SDK.ChildTargetManager.ChildTargetManager.install();
    const connection = new MockCDPConnection();
    mockResourceTree(connection);
    connection.setSuccessHandler('DOMStorage.getDOMStorageItems', () => ({
                                                                    entries: [
                                                                      ['theme', 'dark'],
                                                                      ['locale', 'en-US'],
                                                                    ],
                                                                  }));
    const tabTarget = createTarget({type: SDK.Target.Type.TAB, connection});
    target = createTarget({parentTarget: tabTarget});
    SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
    sinon.stub(UI.ViewManager.ViewManager.instance(), 'showView').resolves();
    // Keep WebMCP's promotional badge deterministic regardless of prior test localStorage state.
    sinon.stub(UI.UIUtils.PromotionManager.prototype, 'maybeShowPromotion').returns(false);
    panel = Application.ResourcesPanel.ResourcesPanel.instance({forceNew: true});
    renderElementIntoDOM(panel, {includeCommonStyles: true, width: 800, height: 400});
    assert.instanceOf(panel.element.parentElement, HTMLElement);
    panel.element.parentElement.style.position = 'relative';
    panel.doResize();
  });

  afterEach(async () => {
    panel.detach();
    for (const activeTarget of SDK.TargetManager.TargetManager.instance().targets()) {
      activeTarget.dispose('afterEach');
    }
    await UI.Widget.Widget.allUpdatesComplete;
  });

  it('renders the sidebar and a DOM storage view with its top toolbar', async () => {
    const domStorageModel = target.model(SDK.DOMStorageModel.DOMStorageModel);
    assert.exists(domStorageModel);
    const domStorage = new SDK.DOMStorageModel.DOMStorage(domStorageModel, 'https://example.com/', true);

    panel.showDOMStorage(domStorage);
    await UI.Widget.Widget.allUpdatesComplete;
    await doubleRaf();

    await assertScreenshot('application/resources_panel_dom_storage.png');
  });

  it('renders a view with the bottom resources toolbar', async () => {
    const simpleView = new UI.View.SimpleView({
      title: i18n.i18n.lockedString('Sample resource'),
      viewId: 'sample-resource',
    });
    const toolbarPromise = Promise.resolve(html`<span class="toolbar-text">2 items</span>`);
    sinon.stub(simpleView, 'toolbarItems').returns(toolbarPromise);

    panel.showView(simpleView);
    await toolbarPromise;
    await UI.Widget.Widget.allUpdatesComplete;
    await doubleRaf();

    await assertScreenshot('application/resources_panel_bottom_toolbar.png');
  });
});

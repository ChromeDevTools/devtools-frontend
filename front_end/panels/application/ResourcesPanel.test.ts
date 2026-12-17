// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as i18n from '../../core/i18n/i18n.js';
import * as SDK from '../../core/sdk/sdk.js';
import type * as Protocol from '../../generated/protocol.js';
import {assertScreenshot, doubleRaf, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {createTarget} from '../../testing/EnvironmentHelpers.js';
import {expectCall} from '../../testing/ExpectStubCall.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {MockCDPConnection} from '../../testing/MockCDPConnection.js';
import {getInitializedResourceTreeModel, mockResourceTree} from '../../testing/ResourceTreeHelpers.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import * as UI from '../../ui/legacy/legacy.js';
import {html} from '../../ui/lit/lit.js';

import * as Application from './application.js';

function readDOMStorageRows(panel: Application.ResourcesPanel.ResourcesPanel): Array<{key: string, value: string}> {
  const rows = panel.element.querySelectorAll('devtools-data-grid table tr[data-key]');
  return Array.from(rows, row => {
    const cells = row.querySelectorAll('td');
    return {
      key: cells[0]?.textContent ?? '',
      value: cells[1]?.textContent ?? '',
    };
  });
}

describe('ResourcesPanel', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  setupRuntimeHooks();

  let connection: MockCDPConnection;
  let target: SDK.Target.Target;
  let panel: Application.ResourcesPanel.ResourcesPanel;

  beforeEach(() => {
    SDK.ChildTargetManager.ChildTargetManager.install();
    connection = new MockCDPConnection();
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

  it('displays populated Local Storage then switches to Session Storage', async () => {
    const localEntries: Protocol.DOMStorage.Item[] = [
      ['resource-history', '{}'],
      ...Array.from({length: 10}, (_, i) => [`a${9 - i}`, `=value${9 - i}, `] as Protocol.DOMStorage.Item),
    ];
    const sessionEntries: Protocol.DOMStorage.Item[] =
        Array.from({length: 10}, (_, i) => [`b${9 - i}`, `=value${19 - i}, `] as Protocol.DOMStorage.Item);

    const requestedStorageIds: Protocol.DOMStorage.StorageId[] = [];
    const storageKey = 'https://example.com/';
    connection.setSuccessHandler('DOMStorage.enable', () => ({}));
    connection.setSuccessHandler('Storage.getStorageKey', () => ({storageKey}));
    connection.setHandler('DOMStorage.getDOMStorageItems', null);
    connection.setSuccessHandler('DOMStorage.getDOMStorageItems', params => {
      requestedStorageIds.push(params.storageId);
      return {entries: params.storageId.isLocalStorage ? localEntries : sessionEntries};
    });

    await getInitializedResourceTreeModel(target);
    const domStorageModel = target.model(SDK.DOMStorageModel.DOMStorageModel);
    assert.exists(domStorageModel);
    const storageKeyManager = target.model(SDK.StorageKeyManager.StorageKeyManager);
    assert.exists(storageKeyManager);

    storageKeyManager.updateStorageKeys(new Set([storageKey]));

    assert.deepEqual(domStorageModel.storages().map(storage => storage.id), [
      {storageKey, isLocalStorage: true},
      {storageKey, isLocalStorage: false},
    ]);

    const sidebar = await Application.ResourcesPanel.ResourcesPanel.showAndGetSidebar();
    const localStorageTreeElement = sidebar.localStorageListTreeElement.childAt(0);
    const sessionStorageTreeElement = sidebar.sessionStorageListTreeElement.childAt(0);
    assert.exists(localStorageTreeElement);
    assert.exists(sessionStorageTreeElement);

    const originalShowItems = Application.DOMStorageItemsView.DOMStorageItemsView.prototype.showItems;
    const showItemsStub = sinon.stub(Application.DOMStorageItemsView.DOMStorageItemsView.prototype, 'showItems');
    function forwardShowItems(this: Application.DOMStorageItemsView.DOMStorageItemsView,
                              items: Array<{key: string, value: string}>): void {
      originalShowItems.call(this, items);
    }

    // Initial show triggers refreshItems() twice: DOMStorageItemsView's constructor calls
    // setStorage() -> refreshItems(), and showView() triggers KeyValueStorageItemsView.wasShown() -> refreshItems().
    let showItemsCalled = expectCall(showItemsStub, {callCount: 2, fakeFn: forwardShowItems});
    localStorageTreeElement.select(/* omitFocus= */ false, /* selectedByUser= */ true);
    await showItemsCalled;
    await UI.Widget.Widget.allUpdatesComplete;
    await doubleRaf();

    assert.deepEqual(requestedStorageIds, [
      {storageKey, isLocalStorage: true},
      {storageKey, isLocalStorage: true},
    ]);
    assert.deepEqual(readDOMStorageRows(panel), [
      {key: 'a0', value: '=value0, '},
      {key: 'a1', value: '=value1, '},
      {key: 'a2', value: '=value2, '},
      {key: 'a3', value: '=value3, '},
      {key: 'a4', value: '=value4, '},
      {key: 'a5', value: '=value5, '},
      {key: 'a6', value: '=value6, '},
      {key: 'a7', value: '=value7, '},
      {key: 'a8', value: '=value8, '},
      {key: 'a9', value: '=value9, '},
      {key: 'resource-history', value: '{}'},
    ]);

    requestedStorageIds.length = 0;
    showItemsStub.resetHistory();
    showItemsCalled = expectCall(showItemsStub, {fakeFn: forwardShowItems});
    sessionStorageTreeElement.select(/* omitFocus= */ false, /* selectedByUser= */ true);
    await showItemsCalled;
    await UI.Widget.Widget.allUpdatesComplete;
    await doubleRaf();

    assert.deepEqual(requestedStorageIds, [{storageKey, isLocalStorage: false}]);
    assert.deepEqual(readDOMStorageRows(panel), [
      {key: 'b0', value: '=value10, '},
      {key: 'b1', value: '=value11, '},
      {key: 'b2', value: '=value12, '},
      {key: 'b3', value: '=value13, '},
      {key: 'b4', value: '=value14, '},
      {key: 'b5', value: '=value15, '},
      {key: 'b6', value: '=value16, '},
      {key: 'b7', value: '=value17, '},
      {key: 'b8', value: '=value18, '},
      {key: 'b9', value: '=value19, '},
    ]);
  });
});

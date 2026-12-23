// Copyright 2022 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as SDK from '../../core/sdk/sdk.js';
import type * as Protocol from '../../generated/protocol.js';
import {assertNoAxeViolations} from '../../testing/AxeHelpers.js';
import {doubleRaf, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {createTarget} from '../../testing/EnvironmentHelpers.js';
import {setupActionRegistry, setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {MockCDPConnection} from '../../testing/MockCDPConnection.js';
import {FRAME_URL, getInitializedResourceTreeModel, mockResourceTree} from '../../testing/ResourceTreeHelpers.js';
import * as UI from '../../ui/legacy/legacy.js';
import * as SettingsUI from '../../ui/settings/settings.js';

import * as Layers from './layers.js';

describe('LayersPanel', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  let target: SDK.Target.Target;
  let prerenderTarget: SDK.Target.Target;

  beforeEach(async () => {
    const actionRegistryInstance = UI.ActionRegistry.ActionRegistry.instance({forceNew: true});
    UI.ShortcutRegistry.ShortcutRegistry.instance({forceNew: true, actionRegistry: actionRegistryInstance});
    const tabTarget = createTarget({type: SDK.Target.Type.TAB});
    prerenderTarget = createTarget({parentTarget: tabTarget, subtype: 'prerender'});
    target = createTarget({parentTarget: tabTarget});
  });

  it('udpates 3d view when layer painted', async () => {
    const panel = Layers.LayersPanel.LayersPanel.instance({forceNew: true});
    const layerTreeModel = target.model(Layers.LayerTreeModel.LayerTreeModel);
    assert.exists(layerTreeModel);
    const updateLayerSnapshot = sinon.stub(panel.layers3DView, 'updateLayerSnapshot');
    const LAYER = {id: () => 'TEST_LAYER'} as Layers.LayerTreeModel.AgentLayer;
    layerTreeModel.dispatchEventToListeners(Layers.LayerTreeModel.Events.LayerPainted, LAYER);
    assert.isTrue(updateLayerSnapshot.calledOnceWith(LAYER));
  });

  it('can handle scope switches', async () => {
    const panel = Layers.LayersPanel.LayersPanel.instance({forceNew: true});
    const primaryLayerTreeModel = target.model(Layers.LayerTreeModel.LayerTreeModel);
    assert.exists(primaryLayerTreeModel);
    const prerenderLayerTreeModel = prerenderTarget.model(Layers.LayerTreeModel.LayerTreeModel);
    assert.exists(prerenderLayerTreeModel);
    const updateLayerSnapshot = sinon.stub(panel.layers3DView, 'updateLayerSnapshot');

    const LAYER_1 = {id: () => 'TEST_LAYER_1'} as Layers.LayerTreeModel.AgentLayer;
    const LAYER_2 = {id: () => 'TEST_LAYER_2'} as Layers.LayerTreeModel.AgentLayer;
    primaryLayerTreeModel.dispatchEventToListeners(Layers.LayerTreeModel.Events.LayerPainted, LAYER_1);
    prerenderLayerTreeModel.dispatchEventToListeners(Layers.LayerTreeModel.Events.LayerPainted, LAYER_2);
    assert.isTrue(updateLayerSnapshot.calledOnceWith(LAYER_1));

    updateLayerSnapshot.reset();
    SDK.TargetManager.TargetManager.instance().setScopeTarget(prerenderTarget);
    primaryLayerTreeModel.dispatchEventToListeners(Layers.LayerTreeModel.Events.LayerPainted, LAYER_1);
    prerenderLayerTreeModel.dispatchEventToListeners(Layers.LayerTreeModel.Events.LayerPainted, LAYER_2);
    assert.isTrue(updateLayerSnapshot.calledOnceWith(LAYER_2));
  });
});

const ROOT_LAYER_ID = '1' as Protocol.LayerTree.LayerId;
const DOC_SCROLL_LAYER_ID = '2' as Protocol.LayerTree.LayerId;
const LAYER_A_ID = '3' as Protocol.LayerTree.LayerId;
const DOC_CONTENTS_LAYER_ID = '4' as Protocol.LayerTree.LayerId;

const DOCUMENT_BACKEND_ID = 5 as Protocol.DOM.BackendNodeId;
const A_BACKEND_ID = 19 as Protocol.DOM.BackendNodeId;

const DOCUMENT_NODE_ID = 7 as Protocol.DOM.NodeId;
const A_NODE_ID = 11 as Protocol.DOM.NodeId;

function createDocumentTreePayload(): Protocol.DOM.Node {
  return {
    nodeId: DOCUMENT_NODE_ID,
    backendNodeId: DOCUMENT_BACKEND_ID,
    nodeType: 9,
    nodeName: '#document',
    localName: '',
    nodeValue: '',
    childNodeCount: 1,
    documentURL: FRAME_URL,
    baseURL: FRAME_URL,
    xmlVersion: '',
    children: [
      {
        nodeId: 8 as Protocol.DOM.NodeId,
        parentId: DOCUMENT_NODE_ID,
        backendNodeId: 14 as Protocol.DOM.BackendNodeId,
        nodeType: 1,
        nodeName: 'HTML',
        localName: 'html',
        nodeValue: '',
        childNodeCount: 1,
        attributes: [],
        children: [
          {
            nodeId: 10 as Protocol.DOM.NodeId,
            parentId: 8 as Protocol.DOM.NodeId,
            backendNodeId: 18 as Protocol.DOM.BackendNodeId,
            nodeType: 1,
            nodeName: 'BODY',
            localName: 'body',
            nodeValue: '',
            childNodeCount: 1,
            attributes: [],
            children: [
              {
                nodeId: A_NODE_ID,
                parentId: 10 as Protocol.DOM.NodeId,
                backendNodeId: A_BACKEND_ID,
                nodeType: 1,
                nodeName: 'DIV',
                localName: 'div',
                nodeValue: '',
                childNodeCount: 0,
                attributes: ['id', 'a', 'style', 'transform: translateZ(0px); width:100px; height:100px;'],
              },
            ],
          },
        ],
      },
    ],
  };
}

function createCompositedLayersPayload(): Protocol.LayerTree.Layer[] {
  return [
    {
      layerId: ROOT_LAYER_ID,
      offsetX: 0,
      offsetY: 0,
      width: 0,
      height: 0,
      paintCount: 0,
      drawsContent: true,
    },
    {
      layerId: DOC_SCROLL_LAYER_ID,
      parentLayerId: ROOT_LAYER_ID,
      backendNodeId: DOCUMENT_BACKEND_ID,
      offsetX: 0,
      offsetY: 0,
      width: 800,
      height: 600,
      paintCount: 0,
      drawsContent: false,
    },
    {
      layerId: DOC_CONTENTS_LAYER_ID,
      parentLayerId: ROOT_LAYER_ID,
      backendNodeId: DOCUMENT_BACKEND_ID,
      offsetX: 0,
      offsetY: 0,
      width: 800,
      height: 600,
      paintCount: 1,
      drawsContent: true,
    },
    {
      layerId: LAYER_A_ID,
      parentLayerId: ROOT_LAYER_ID,
      backendNodeId: A_BACKEND_ID,
      offsetX: 8,
      offsetY: 8,
      width: 100,
      height: 100,
      paintCount: 1,
      drawsContent: true,
      transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
    },
  ];
}

function setupLayerTreeCDPConnection(): {connection: MockCDPConnection, enabledPromise: Promise<void>} {
  const connection = new MockCDPConnection();
  mockResourceTree(connection);
  connection.setSuccessHandler('Page.enable', () => ({}));
  connection.setSuccessHandler('DOM.enable', () => ({}));
  connection.setSuccessHandler('DOM.getDocument', () => ({root: createDocumentTreePayload()}));
  connection.setSuccessHandler('DOM.pushNodesByBackendIdsToFrontend', params => ({
                                                                        nodeIds: params.backendNodeIds.map(id => {
                                                                          if (id === DOCUMENT_BACKEND_ID) {
                                                                            return DOCUMENT_NODE_ID;
                                                                          }
                                                                          if (id === A_BACKEND_ID) {
                                                                            return A_NODE_ID;
                                                                          }
                                                                          return 0 as Protocol.DOM.NodeId;
                                                                        }),
                                                                      }));

  let resolveEnabled!: () => void;
  const enabledPromise = new Promise<void>(resolve => {
    resolveEnabled = resolve;
  });
  connection.setSuccessHandler('LayerTree.enable', () => {
    resolveEnabled();
    return {};
  });
  connection.setSuccessHandler('LayerTree.disable', () => ({}));
  return {connection, enabledPromise};
}

function waitForTestCurrentUrl(element: HTMLElement, expectedUrl: string): Promise<void> {
  if (element.getAttribute('test-current-url') === expectedUrl) {
    return Promise.resolve();
  }
  return new Promise<void>(resolve => {
    const observer = new MutationObserver(() => {
      if (element.getAttribute('test-current-url') === expectedUrl) {
        observer.disconnect();
        resolve();
      }
    });
    observer.observe(element, {attributes: true, attributeFilter: ['test-current-url']});
  });
}

describe('LayersPanel accessibility', () => {
  setupLocaleHooks();
  const env = setupGlobalTestUniverseHooks();
  setupActionRegistry();

  beforeEach(() => {
    SettingsUI.SettingUIRegistration.register(SettingsUI.LayerViewerSettings.showPaintsSettingDescriptor, {
      category: Common.Settings.SettingCategory.NONE,
      title: i18n.i18n.lockedLazyString('Paints'),
    });
    SettingsUI.SettingUIRegistration.register(SettingsUI.LayerViewerSettings.showSlowScrollRectsSettingDescriptor, {
      category: Common.Settings.SettingCategory.NONE,
      title: i18n.i18n.lockedLazyString('Slow scroll rects'),
    });
  });

  it('has no axe-core violations when displaying layers', async () => {
    const {connection, enabledPromise} = setupLayerTreeCDPConnection();
    let resolveLayerAReasons!: () => void;
    const layerAReasonsRequested = new Promise<void>(resolve => {
      resolveLayerAReasons = resolve;
    });
    connection.setSuccessHandler('LayerTree.compositingReasons', ({layerId}) => {
      if (layerId === LAYER_A_ID) {
        resolveLayerAReasons();
        return {compositingReasons: ['Has a `transform` property'], compositingReasonIds: ['transform']};
      }
      return {compositingReasons: [], compositingReasonIds: []};
    });
    connection.setSuccessHandler('Overlay.hideHighlight', () => ({}));
    connection.setSuccessHandler('Overlay.highlightNode', () => ({}));

    const target = env.universe.createTarget({connection});
    await getInitializedResourceTreeModel(target);
    const layerTreeModel = target.model(Layers.LayerTreeModel.LayerTreeModel);
    assert.exists(layerTreeModel);

    const panel = Layers.LayersPanel.LayersPanel.instance({forceNew: true});
    try {
      renderElementIntoDOM(panel, {includeCommonStyles: true, width: 800, height: 600});
      await UI.Widget.Widget.allUpdatesComplete;
      await doubleRaf();
      await enabledPromise;

      const panelRect = panel.element.getBoundingClientRect();
      assert.isAbove(panelRect.width, 0);
      assert.isAbove(panelRect.height, 0);

      const urlReady = waitForTestCurrentUrl(panel.element, FRAME_URL);
      const treeChanged = layerTreeModel.once(Layers.LayerTreeModel.Events.LayerTreeChanged);
      connection.dispatchEvent('LayerTree.layerTreeDidChange', {layers: createCompositedLayersPayload()}, undefined);
      await treeChanged;
      await urlReady;
      await UI.Widget.Widget.allUpdatesComplete;
      await doubleRaf();
      await UI.Widget.Widget.allUpdatesComplete;

      panel.focus();

      const tree = panel.element.querySelector('devtools-tree');
      assert.exists(tree);
      const treeRect = tree.getBoundingClientRect();
      assert.isAbove(treeRect.width, 0);
      assert.isAbove(treeRect.height, 0);

      const treeOutline = tree.getInternalTreeOutlineForTest();
      await treeOutline.firstChild()?.expandRecursively();
      await UI.Widget.Widget.allUpdatesComplete;

      const rootElements = treeOutline.rootElement().children();
      assert.lengthOf(rootElements, 1);
      assert.isTrue(rootElements[0].expanded);
      const childElements = rootElements[0].children();
      assert.lengthOf(childElements, 2);
      assert.strictEqual(rootElements[0].listItemElement.getAttribute('role'), 'treeitem');
      for (const childElement of childElements) {
        assert.strictEqual(childElement.listItemElement.getAttribute('role'), 'treeitem');
      }
      const layerAElement = childElements.find(el => el.listItemElement.textContent?.includes('div#a'));
      assert.exists(layerAElement);
      layerAElement.listItemElement.dispatchEvent(
          new MouseEvent('mousedown', {bubbles: true, cancelable: true, composed: true, button: 0}));
      await layerAReasonsRequested;
      await UI.Widget.Widget.allUpdatesComplete;
      await doubleRaf();
      await UI.Widget.Widget.allUpdatesComplete;

      assert.isTrue(layerAElement.selected);
      const layerDetailsElement = panel.element.querySelector<HTMLElement>('[jslog*="layers-details"]');
      assert.exists(layerDetailsElement);
      assert.exists(UI.Widget.Widget.get(layerDetailsElement));
      const detailsRect = layerDetailsElement.getBoundingClientRect();
      assert.isAbove(detailsRect.width, 0);
      assert.isAbove(detailsRect.height, 0);
      const detailsText = layerDetailsElement.deepInnerText();
      assert.include(detailsText, '100 × 100 (at 8, 8)');
      assert.include(detailsText, 'Has a `transform` property');

      const canvas = panel.element.querySelector('canvas[aria-label="3D layers view"]');
      assert.exists(canvas);
      const canvasRect = canvas.getBoundingClientRect();
      assert.isAbove(canvasRect.width, 0);
      assert.isAbove(canvasRect.height, 0);

      const checkboxLabels =
          Array.from(panel.element.querySelectorAll('devtools-checkbox')).map(cb => cb.getLabelText()?.trim());
      assert.deepEqual(checkboxLabels, ['Paints', 'Slow scroll rects']);

      await assertNoAxeViolations(panel.element);
    } finally {
      panel.detach(true);
      await UI.Widget.Widget.allUpdatesComplete;
    }
  });
});

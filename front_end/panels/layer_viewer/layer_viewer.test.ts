// Copyright 2024 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import * as SDK from '../../core/sdk/sdk.js';
import {assertScreenshot, doubleRaf, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {setupActionRegistry, setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import * as UI from '../../ui/legacy/legacy.js';
import * as SettingsUI from '../../ui/settings/settings.js';

import * as LayerViewer from './layer_viewer.js';

describe('LayerViewer', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  setupActionRegistry();

  it('Layers3DView only listens to settings while shown', () => {
    const layerViewHost = new LayerViewer.LayerViewHost.LayerViewHost();
    const settings = Common.Settings.Settings.instance();
    const showPaintsSetting = settings.resolve(SettingsUI.LayerViewerSettings.showPaintsSettingDescriptor);
    const showSlowScrollRectsSetting =
        settings.resolve(SettingsUI.LayerViewerSettings.showSlowScrollRectsSettingDescriptor);
    const chromeWindowSetting = settings.resolve(SettingsUI.LayerViewerSettings.chromeWindowSettingDescriptor);
    const showInternalLayersSetting = layerViewHost.showInternalLayersSetting();
    showPaintsSetting.set(false);

    const canvas = document.createElement('canvas');
    const view = new LayerViewer.Layers3DView.Layers3DView(layerViewHost, (_input, output) => {
      output.canvasElement = canvas;
    });
    const updateData = sinon.spy(view, 'updateData');
    const resetTextures = sinon.spy(LayerViewer.Layers3DView.LayerTextureManager.prototype, 'reset');
    const setLayerTree = sinon.spy(LayerViewer.Layers3DView.LayerTextureManager.prototype, 'setLayerTree');

    showPaintsSetting.set(true);
    showSlowScrollRectsSetting.set(!showSlowScrollRectsSetting.get());
    chromeWindowSetting.set(!chromeWindowSetting.get());
    showInternalLayersSetting.set(!showInternalLayersSetting.get());
    sinon.assert.notCalled(updateData);
    sinon.assert.notCalled(resetTextures);
    sinon.assert.notCalled(setLayerTree);

    renderElementIntoDOM(view);
    sinon.assert.calledOnce(setLayerTree);
    sinon.assert.notCalled(resetTextures);
    sinon.assert.called(updateData);
    updateData.resetHistory();
    resetTextures.resetHistory();
    setLayerTree.resetHistory();

    showPaintsSetting.set(false);
    sinon.assert.calledOnce(resetTextures);
    sinon.assert.calledOnce(updateData);

    updateData.resetHistory();
    showSlowScrollRectsSetting.set(!showSlowScrollRectsSetting.get());
    sinon.assert.calledOnce(updateData);

    updateData.resetHistory();
    chromeWindowSetting.set(!chromeWindowSetting.get());
    sinon.assert.calledOnce(updateData);

    updateData.resetHistory();
    showInternalLayersSetting.set(!showInternalLayersSetting.get());
    sinon.assert.calledOnce(updateData);

    view.detach();
    updateData.resetHistory();
    resetTextures.resetHistory();

    showPaintsSetting.set(true);
    showPaintsSetting.set(false);
    showSlowScrollRectsSetting.set(!showSlowScrollRectsSetting.get());
    chromeWindowSetting.set(!chromeWindowSetting.get());
    showInternalLayersSetting.set(!showInternalLayersSetting.get());
    sinon.assert.notCalled(updateData);
    sinon.assert.notCalled(resetTextures);
  });

  it('Layers3DView hits and selects root layers at z = 0', async () => {
    const layerViewHost = new LayerViewer.LayerViewHost.LayerViewHost();
    const hoverSpy = sinon.spy(layerViewHost, 'hoverObject');
    const selectSpy = sinon.spy(layerViewHost, 'selectObject');

    const rootLayer: SDK.LayerTreeBase.Layer = {
      id: () => 'root',
      parentId: () => null,
      parent: () => null,
      isRoot: () => true,
      children: () => [],
      addChild: () => {},
      node: () => null,
      nodeForSelfOrAncestor: () => null,
      offsetX: () => 0,
      offsetY: () => 0,
      width: () => 200,
      height: () => 200,
      transform: () => null,
      quad: () => [0, 0, 200, 0, 200, 200, 0, 200],
      anchorPoint: () => [0, 0, 0],
      invisible: () => false,
      paintCount: () => 0,
      lastPaintRect: () => null,
      scrollRects: () => [],
      stickyPositionConstraint: () => null,
      gpuMemoryUsage: () => 0,
      requestCompositingReasons: async () => [],
      requestCompositingReasonIds: async () => [],
      drawsContent: () => true,
      snapshots: () => [],
    };

    const layerTree = new SDK.LayerTreeBase.LayerTreeBase(null);
    layerTree.setViewportSize({width: 200, height: 200});
    layerTree.setRoot(rootLayer);
    layerTree.setContentRoot(rootLayer);
    layerTree.layersById.set(rootLayer.id(), rootLayer);

    const canvas = document.createElement('canvas');
    canvas.style.display = 'block';
    canvas.style.width = '200px';
    canvas.style.height = '200px';
    const glStub = sinon.createStubInstance(WebGLRenderingContext);
    Object.defineProperty(glStub, 'canvas', {
      value: canvas,
      configurable: true,
    });
    glStub.createProgram.callsFake(() => ({}));
    glStub.createShader.callsFake(() => ({}));
    glStub.createBuffer.callsFake(() => ({}));
    glStub.createTexture.callsFake(() => ({}));
    glStub.getUniformLocation.callsFake(() => ({}));
    glStub.getAttribLocation.returns(0);
    Object.defineProperty(canvas, 'getContext', {
      value: (contextId: string): RenderingContext | null => (contextId === 'webgl' ? glStub : null),
    });

    let viewInput: LayerViewer.Layers3DView.ViewInput|undefined;
    const view = new LayerViewer.Layers3DView.Layers3DView(layerViewHost, (input, output, target) => {
      viewInput = input;
      output.canvasElement = canvas;
      if (!canvas.parentElement) {
        target.append(canvas);
      }
    });
    renderElementIntoDOM(view, {width: 200, height: 200});
    layerViewHost.setLayerTree(layerTree);
    await doubleRaf();

    const {left, top, width, height} = canvas.getBoundingClientRect();
    const centerPoint = {clientX: left + width / 2, clientY: top + height / 2};

    assert.exists(viewInput);
    viewInput.onMouseMove(new MouseEvent('mousemove', {...centerPoint, button: -1}));
    sinon.assert.calledOnce(hoverSpy);
    assert.strictEqual(hoverSpy.lastCall.args[0]?.layer()?.id(), 'root');

    viewInput.onMouseDown(new MouseEvent('mousedown', centerPoint));
    viewInput.onMouseUp(new MouseEvent('mouseup', centerPoint));
    sinon.assert.calledOnce(selectSpy);
    assert.strictEqual(selectSpy.lastCall.args[0]?.layer()?.id(), 'root');
    assert.strictEqual(layerViewHost.selection()?.layer()?.id(), 'root');
  });
});

describe('Layers3DView.DEFAULT_VIEW', () => {
  setupLocaleHooks();

  it('renders missing-root state with toolbar and canvas', async () => {
    const widget = renderElementIntoDOM(new UI.Widget.VBox(), {
      includeCommonStyles: true,
      width: 600,
      height: 400,
    });
    const panelToolbar = new UI.Toolbar.Toolbar();
    panelToolbar.appendToolbarItem(new UI.Toolbar.ToolbarText('Paints'));
    const output: LayerViewer.Layers3DView.ViewOutput = {};

    LayerViewer.Layers3DView.DEFAULT_VIEW({
      panelToolbar,
      onDoubleClick: () => {},
      onMouseDown: () => {},
      onMouseUp: () => {},
      onMouseMove: () => {},
      onContextMenu: () => {},
      error: 'missing-root',
    },
                                          output, widget.contentElement);
    await UI.Widget.Widget.allUpdatesComplete;

    assert.strictEqual(getComputedStyle(widget.contentElement).overflow, 'visible');
    const emptyWidget = widget.contentElement.querySelector('devtools-widget.empty-view-scroller');
    assert.exists(emptyWidget);
    assert.strictEqual(getComputedStyle(emptyWidget).position, 'relative');
    assert.exists(output.canvasElement);
    assert.strictEqual(getComputedStyle(output.canvasElement).flexGrow, '1');
    assert.notStrictEqual(getComputedStyle(panelToolbar).borderBottomWidth, '0px');

    await assertScreenshot('layer_viewer/layers_3d_view.png');
  });
});

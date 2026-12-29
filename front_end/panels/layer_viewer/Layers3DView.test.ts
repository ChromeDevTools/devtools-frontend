// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as SDK from '../../core/sdk/sdk.js';
import {doubleRaf, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {setupActionRegistry, setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import * as SettingsUI from '../../ui/settings/settings.js';

import * as LayerViewer from './layer_viewer.js';

// Overlapping test quads inside an 800x600 viewport:
// - content-root: full viewport [0..800] x [0..600] at z = 0
// - layer-a: diamond centered at (260, 220) with radius 210 (|x-260| + |y-220| <= 210)
// - layer-b: rectangle [200..400] x [150..450] overlapping layer-a in front
const CONTENT_ROOT_QUAD = [0, 0, 800, 0, 800, 600, 0, 600];
const LAYER_A_QUAD = [260, 10, 470, 220, 260, 430, 50, 220];
const LAYER_B_QUAD = [200, 150, 400, 150, 400, 450, 200, 450];

class TestLayer implements SDK.LayerTreeBase.Layer {
  readonly #id: string;
  readonly #width: number;
  readonly #height: number;
  readonly #drawsContent: boolean;
  readonly #quad: number[];
  readonly #children: SDK.LayerTreeBase.Layer[] = [];
  #parent: SDK.LayerTreeBase.Layer|null = null;

  constructor(opts: {id: string, width: number, height: number, drawsContent: boolean, quad: number[]}) {
    this.#id = opts.id;
    this.#width = opts.width;
    this.#height = opts.height;
    this.#drawsContent = opts.drawsContent;
    this.#quad = opts.quad;
  }

  id(): string {
    return this.#id;
  }

  parentId(): string|null {
    return this.#parent?.id() ?? null;
  }

  parent(): SDK.LayerTreeBase.Layer|null {
    return this.#parent;
  }

  isRoot(): boolean {
    return this.#parent === null;
  }

  children(): SDK.LayerTreeBase.Layer[] {
    return this.#children;
  }

  addChild(child: SDK.LayerTreeBase.Layer): void {
    this.#children.push(child);
    if (child instanceof TestLayer) {
      child.#parent = this;
    }
  }

  node(): SDK.DOMModel.DOMNode|null {
    return null;
  }

  nodeForSelfOrAncestor(): SDK.DOMModel.DOMNode|null {
    return null;
  }

  offsetX(): number {
    return 0;
  }

  offsetY(): number {
    return 0;
  }

  width(): number {
    return this.#width;
  }

  height(): number {
    return this.#height;
  }

  transform(): number[]|null {
    return null;
  }

  quad(): number[] {
    return this.#quad;
  }

  anchorPoint(): number[] {
    return [0, 0, 0];
  }

  invisible(): boolean {
    return false;
  }

  paintCount(): number {
    return 0;
  }

  lastPaintRect(): ReturnType<SDK.LayerTreeBase.Layer['lastPaintRect']> {
    return null;
  }

  scrollRects(): ReturnType<SDK.LayerTreeBase.Layer['scrollRects']> {
    return [];
  }

  stickyPositionConstraint(): SDK.LayerTreeBase.StickyPositionConstraint|null {
    return null;
  }

  gpuMemoryUsage(): number {
    return this.#drawsContent ? this.#width * this.#height * 4 : 0;
  }

  async requestCompositingReasons(): Promise<string[]> {
    return [];
  }

  async requestCompositingReasonIds(): Promise<string[]> {
    return [];
  }

  drawsContent(): boolean {
    return this.#drawsContent;
  }

  snapshots(): ReturnType<SDK.LayerTreeBase.Layer['snapshots']> {
    return [];
  }
}

class RecordingLayerView implements LayerViewer.LayerViewHost.LayerView {
  #hovered: LayerViewer.LayerViewHost.Selection|null = null;
  #selected: LayerViewer.LayerViewHost.Selection|null = null;
  layerTree: SDK.LayerTreeBase.LayerTreeBase|null = null;

  hoverObject(selection: LayerViewer.LayerViewHost.Selection|null): void {
    this.#hovered = selection;
  }

  selectObject(selection: LayerViewer.LayerViewHost.Selection|null): void {
    this.#selected = selection;
  }

  setLayerTree(layerTree: SDK.LayerTreeBase.LayerTreeBase|null): void {
    this.layerTree = layerTree;
  }

  hoveredLayerId(): string|null {
    return this.#hovered?.layer().id() ?? null;
  }

  selectedLayerId(): string|null {
    return this.#selected?.layer().id() ?? null;
  }
}

function createHitTestLayerTree(): {
  layerTree: SDK.LayerTreeBase.LayerTreeBase,
  contentRoot: TestLayer,
} {
  const internalRoot = new TestLayer({
    id: 'root',
    width: 0,
    height: 0,
    drawsContent: false,
    quad: [0, 0, 0, 0, 0, 0, 0, 0],
  });
  const contentRoot = new TestLayer({
    id: 'content-root',
    width: 800,
    height: 600,
    drawsContent: true,
    quad: CONTENT_ROOT_QUAD,
  });
  const layerA = new TestLayer({
    id: 'layer-a',
    width: 302,
    height: 302,
    drawsContent: true,
    quad: LAYER_A_QUAD,
  });
  const layerB = new TestLayer({
    id: 'layer-b',
    width: 302,
    height: 302,
    drawsContent: true,
    quad: LAYER_B_QUAD,
  });

  internalRoot.addChild(contentRoot);
  contentRoot.addChild(layerA);
  layerA.addChild(layerB);

  const layerTree = new SDK.LayerTreeBase.LayerTreeBase(null);
  layerTree.setViewportSize({width: 800, height: 600});
  layerTree.setRoot(internalRoot);
  layerTree.setContentRoot(contentRoot);
  for (const layer of [internalRoot, contentRoot, layerA, layerB]) {
    layerTree.layersById.set(layer.id(), layer);
  }
  return {layerTree, contentRoot};
}

function stubWebGLContext(): sinon.SinonStubbedInstance<WebGLRenderingContext> {
  const gl = sinon.createStubInstance(WebGLRenderingContext);
  let boundCanvas: HTMLCanvasElement|null = null;
  Object.defineProperty(gl, 'canvas', {
    get: () => boundCanvas,
    configurable: true,
  });
  gl.createProgram.callsFake(() => ({}));
  gl.createShader.callsFake(() => ({}));
  gl.createBuffer.callsFake(() => ({}));
  gl.createTexture.callsFake(() => ({}));
  gl.getUniformLocation.callsFake(() => ({}));
  gl.getAttribLocation.returns(0);

  const OriginalImage = window.Image;
  sinon.stub(window, 'Image').callsFake((width?: number, height?: number) => {
    const image = new OriginalImage(width, height);
    Object.defineProperty(image, 'src', {
      set() {
        image.dispatchEvent(new Event('error'));
      },
      configurable: true,
    });
    return image;
  });
  const getContextStub = sinon.stub(HTMLCanvasElement.prototype, 'getContext');
  getContextStub.callThrough();
  getContextStub.withArgs('webgl').callsFake(function(this: HTMLCanvasElement) {
    boundCanvas = this;
    return gl;
  });
  return gl;
}

function createCanvasMouseEvent(
    canvas: HTMLCanvasElement,
    eventType: 'mousemove'|'mousedown'|'mouseup',
    normalizedX: number,
    normalizedY: number,
    ): MouseEvent {
  const canvasWidth = canvas.offsetWidth;
  const canvasHeight = canvas.offsetHeight;
  const rootWidth = 800;
  const rootHeight = 600;
  const paddingX = canvasWidth * 0.1;
  const paddingY = canvasHeight * 0.1;
  const viewScale = Math.min((canvasWidth - 2 * paddingX) / rootWidth, (canvasHeight - 2 * paddingY) / rootHeight);
  const rootOffsetX = (canvasWidth - rootWidth * viewScale) / 2;
  const rootOffsetY = (canvasHeight - rootHeight * viewScale) / 2;
  const offsetX = rootOffsetX + rootWidth * viewScale * normalizedX;
  const offsetY = rootOffsetY + rootHeight * viewScale * normalizedY;

  const rect = canvas.getBoundingClientRect();
  const button = eventType === 'mousemove' ? -1 : 0;
  return new MouseEvent(eventType, {
    bubbles: true,
    cancelable: true,
    view: window,
    screenX: rect.left + offsetX,
    screenY: rect.top + offsetY,
    clientX: rect.left + offsetX,
    clientY: rect.top + offsetY,
    button,
    composed: true,
  });
}

function setupHitTestView(): {
  gl: sinon.SinonStubbedInstance<WebGLRenderingContext>,
  canvas: HTMLCanvasElement,
  layerViewHost: LayerViewer.LayerViewHost.LayerViewHost,
  recordingView: RecordingLayerView,
} {
  const gl = stubWebGLContext();
  const layerViewHost = new LayerViewer.LayerViewHost.LayerViewHost();
  const layers3DView = new LayerViewer.Layers3DView.Layers3DView(layerViewHost);
  const recordingView = new RecordingLayerView();
  layerViewHost.registerView(recordingView);

  renderElementIntoDOM(layers3DView, {includeCommonStyles: true, width: 800, height: 630});
  const canvas = layers3DView.contentElement.querySelector('canvas');
  assert.instanceOf(canvas, HTMLCanvasElement);

  const {layerTree, contentRoot} = createHitTestLayerTree();
  layerViewHost.setLayerTree(layerTree);
  layerViewHost.selectObject(new LayerViewer.LayerViewHost.LayerSelection(contentRoot));
  return {gl, canvas, layerViewHost, recordingView};
}

describe('Layers3DView', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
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

  it('updates hovered and selected layers across overlapping rotated quads', async () => {
    const {gl, canvas, layerViewHost, recordingView} = setupHitTestView();
    await doubleRaf();

    sinon.assert.called(gl.drawArrays);

    // Initial state.
    assert.isNull(recordingView.hoveredLayerId());
    assert.strictEqual(recordingView.selectedLayerId(), 'content-root');
    assert.strictEqual(layerViewHost.selection()?.layer().id(), 'content-root');

    // (50, 50) lies inside content-root only.
    canvas.dispatchEvent(createCanvasMouseEvent(canvas, 'mousemove', 50 / 800, 50 / 600));
    await doubleRaf();
    assert.strictEqual(recordingView.hoveredLayerId(), 'content-root');
    assert.strictEqual(recordingView.selectedLayerId(), 'content-root');

    // (300, 300) lies inside content-root, layer-a, and frontmost layer-b.
    canvas.dispatchEvent(createCanvasMouseEvent(canvas, 'mousedown', 300 / 800, 300 / 600));
    canvas.dispatchEvent(createCanvasMouseEvent(canvas, 'mouseup', 300 / 800, 300 / 600));
    await doubleRaf();
    assert.strictEqual(recordingView.selectedLayerId(), 'layer-b');
    assert.strictEqual(layerViewHost.selection()?.layer().id(), 'layer-b');

    // (220, 100) lies inside content-root and layer-a, outside layer-b.
    canvas.dispatchEvent(createCanvasMouseEvent(canvas, 'mousemove', 220 / 800, 100 / 600));
    await doubleRaf();
    assert.strictEqual(recordingView.hoveredLayerId(), 'layer-a');
    assert.strictEqual(recordingView.selectedLayerId(), 'layer-b');

    // (400, 5) lies inside content-root only, above both child quads.
    canvas.dispatchEvent(createCanvasMouseEvent(canvas, 'mousedown', 400 / 800, 5 / 600));
    canvas.dispatchEvent(createCanvasMouseEvent(canvas, 'mouseup', 400 / 800, 5 / 600));
    await doubleRaf();
    assert.strictEqual(recordingView.selectedLayerId(), 'content-root');
    assert.strictEqual(layerViewHost.selection()?.layer().id(), 'content-root');
  });
});

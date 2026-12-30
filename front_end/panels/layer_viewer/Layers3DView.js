// Copyright 2014 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import * as Common from '../../core/common/common.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as Platform from '../../core/platform/platform.js';
import * as Geometry from '../../ui/geometry/geometry.js';
import * as uiI18n from '../../ui/i18n/i18n.js';
import { Link } from '../../ui/kit/kit.js';
import * as UI from '../../ui/legacy/legacy.js';
import * as Lit from '../../ui/lit/lit.js';
import * as SettingsUI from '../../ui/settings/settings.js';
import * as VisualLogging from '../../ui/visual_logging/visual_logging.js';
import layers3DViewStyles from './layers3DView.css.js';
import { LayerSelection, ScrollRectSelection, Selection, SnapshotSelection, } from './LayerViewHost.js';
import { TransformController } from './TransformController.js';
const { html, render, Directives: { ref } } = Lit;
const { widget } = UI.Widget;
const UIStrings = {
    /**
     * @description Text of a DOM element in 3D view of the Layers panel.
     */
    noLayerInformation: 'No layers detected yet',
    /**
     * @description Text of a DOM element in 3D view of the Layers panel that explains the panel.
     */
    layerExplanation: 'On this page you will be able to view and inspect document layers',
    /**
     * @description Accessibility label for canvas view in Layers panel.
     */
    dLayersView: '3D layers view',
    /**
     * @description Text in 3D view of the Layers panel.
     */
    cantDisplayLayers: 'Can’t display layers',
    /**
     * @description Text in 3D view of the Layers panel.
     */
    webglSupportIsDisabledInYour: 'WebGL support is disabled in your browser',
    /**
     * @description Text in 3D view of the Layers panel.
     * @example {about:gpu} PH1
     */
    checkSForPossibleReasons: 'Check {PH1} for possible reasons',
    /**
     * @description Context menu item in the 3D view of the Layers panel.
     */
    resetView: 'Reset view',
    /**
     * @description Context menu item in the 3D view of the Layers panel.
     */
    showPaintProfiler: 'Show paint profiler',
};
const str_ = i18n.i18n.registerUIStrings('panels/layer_viewer/Layers3DView.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);
const vertexPositionAttributes = new WeakMap();
const vertexColorAttributes = new WeakMap();
const textureCoordAttributes = new WeakMap();
const uniformMatrixLocations = new WeakMap();
const uniformSamplerLocations = new WeakMap();
const imageForTexture = new WeakMap();
export const DEFAULT_VIEW = (input, output, target) => {
    // clang-format off
    render(html `<style>
      ${layers3DViewStyles}
    </style>
    ${input.panelToolbar}
    ${input.error === 'missing-root' ? html `<div>${widget(UI.EmptyWidget.EmptyWidget, {
        header: i18nString(UIStrings.noLayerInformation),
        text: i18nString(UIStrings.layerExplanation),
    })}</div>` : Lit.nothing}
    ${input.error === 'webgl-disabled' ? html `<div><devtools-widget ${widget(UI.EmptyWidget.EmptyWidget, {
        header: i18nString(UIStrings.cantDisplayLayers),
        text: i18nString(UIStrings.webglSupportIsDisabledInYour),
    })}>
      ${uiI18n.getFormatLocalizedString(str_, UIStrings.checkSForPossibleReasons, {
        PH1: Link.create('chrome://gpu', undefined, undefined, 'about-gpu', 0, true),
    })}
    </devtools-widget></div>` : Lit.nothing}
    <canvas
      tabindex="0"
      jslog=${VisualLogging.canvas('layers').track({
        click: true,
        drag: true,
    })}
      aria-label=${i18nString(UIStrings.dLayersView)}
      @dblclick=${input.onDoubleClick}
      @mousedown=${input.onMouseDown}
      @mouseup=${input.onMouseUp}
      @mouseleave=${input.onMouseMove}
      @mousemove=${input.onMouseMove}
      @contextmenu=${input.onContextMenu}
      ${ref(el => {
        if (!el) {
            return;
        }
        output.canvasElement = el;
    })}></canvas>`, target, { container: { attributes: { jslog: `${VisualLogging.pane('layers-3d-view')}` } } });
    // clang-format onn
};
const Layers3DViewBase = Common.ObjectWrapper.eventMixin(UI.Widget.VBox);
export class Layers3DView extends Layers3DViewBase {
    #layerViewHost;
    #transformController;
    #lastSelection;
    #layerTree;
    #textureManager;
    #chromeTextures;
    #rects;
    #snapshotLayers;
    #shaderProgram;
    #oldTextureScale;
    #depthByLayerId;
    #visibleLayers;
    #maxDepth;
    #scale;
    #layerTexture;
    #projectionMatrix;
    #whiteTexture;
    #gl;
    #dimensionsForAutoscale;
    #updateScheduled;
    #panelToolbar;
    #showSlowScrollRectsSetting;
    #showPaintsSetting;
    #chromeWindowSetting;
    #mouseDownX;
    #mouseDownY;
    #view;
    #error;
    #canvasElement;
    constructor(layerViewHost, view = DEFAULT_VIEW) {
        super(layerViewHost instanceof HTMLElement ? layerViewHost : undefined);
        this.#view = view;
        // Install transform controller, but still allow drag events to set focus on the element, which is needed
        // to correctly listen for keyboard shortcuts.
        this.#transformController =
            new TransformController(this.contentElement, false, false /* preventDefaultOnMouseDown */);
        this.#transformController.addEventListener("TransformChanged" /* TransformControllerEvents.TRANSFORM_CHANGED */, this.updateData, this);
        this.#panelToolbar = this.#transformController.toolbar();
        this.#showPaintsSetting = this.#createVisibilitySetting(SettingsUI.LayerViewerSettings.showPaintsSettingDescriptor, this.#panelToolbar);
        this.#showSlowScrollRectsSetting = this.#createVisibilitySetting(SettingsUI.LayerViewerSettings.showSlowScrollRectsSettingDescriptor, this.#panelToolbar);
        this.#chromeWindowSetting =
            Common.Settings.Settings.instance().resolve(SettingsUI.LayerViewerSettings.chromeWindowSettingDescriptor);
        this.performUpdate();
        this.#lastSelection = {};
        this.#layerTree = null;
        this.#updateScheduled = false;
        this.#textureManager = new LayerTextureManager(this.updateData.bind(this));
        this.#chromeTextures = [];
        this.#rects = [];
        this.#snapshotLayers = new Map();
        if (layerViewHost && !(layerViewHost instanceof HTMLElement)) {
            this.layerViewHost = layerViewHost;
        }
    }
    get layerViewHost() {
        return this.#layerViewHost;
    }
    set layerViewHost(layerViewHost) {
        if (this.#layerViewHost === layerViewHost) {
            return;
        }
        if (this.isShowing()) {
            this.#layerViewHost?.showInternalLayersSetting().removeChangeListener(this.updateData, this);
        }
        this.#layerViewHost = layerViewHost;
        if (this.#layerViewHost) {
            this.#layerViewHost.registerView(this);
            this.#layerViewHost.setLayerSnapshotMap(this.#snapshotLayers);
            if (this.isShowing()) {
                this.#layerViewHost.showInternalLayersSetting().addChangeListener(this.updateData, this);
                this.updateData();
            }
        }
    }
    performUpdate() {
        const output = {};
        this.#view({
            panelToolbar: this.#panelToolbar,
            onDoubleClick: this.#onDoubleClick.bind(this),
            onMouseDown: this.#onMouseDown.bind(this),
            onMouseUp: this.#onMouseUp.bind(this),
            onMouseMove: this.#onMouseMove.bind(this),
            onContextMenu: this.#onContextMenu.bind(this),
            error: this.#error,
        }, output, this.contentElement);
        if (output.canvasElement) {
            this.#canvasElement = output.canvasElement;
        }
    }
    setLayerTree(layerTree) {
        this.#layerTree = layerTree;
        this.#layerTexture = null;
        this.#oldTextureScale = undefined;
        if (this.#showPaintsSetting.get()) {
            this.#textureManager.setLayerTree(layerTree);
        }
        this.updateData();
    }
    showImageForLayer(layer, imageURL) {
        if (!imageURL) {
            this.#layerTexture = null;
            this.updateData();
            return;
        }
        void UI.UIUtils.loadImage(imageURL).then(image => {
            const texture = image && LayerTextureManager.createTextureForImage(this.#gl || null, image);
            this.#layerTexture = texture ? { layer, texture } : null;
            this.updateData();
        });
    }
    onResize() {
        this.performUpdate();
        this.#resizeCanvas();
        this.updateData();
    }
    willHide() {
        this.#showPaintsSetting.removeChangeListener(this.#updatePaints, this);
        this.#showSlowScrollRectsSetting.removeChangeListener(this.updateData, this);
        this.#chromeWindowSetting.removeChangeListener(this.updateData, this);
        this.#layerViewHost?.showInternalLayersSetting().removeChangeListener(this.updateData, this);
        this.#textureManager.suspend();
        super.willHide();
    }
    wasShown() {
        super.wasShown();
        this.#showPaintsSetting.addChangeListener(this.#updatePaints, this);
        this.#showSlowScrollRectsSetting.addChangeListener(this.updateData, this);
        this.#chromeWindowSetting.addChangeListener(this.updateData, this);
        this.#layerViewHost?.showInternalLayersSetting().addChangeListener(this.updateData, this);
        this.#textureManager.resume();
        this.performUpdate();
        this.#resizeCanvas();
        this.#updatePaints();
    }
    updateLayerSnapshot(layer) {
        this.#textureManager.layerNeedsUpdate(layer);
    }
    #setOutline(type, selection) {
        this.#lastSelection[type] = selection;
        this.updateData();
    }
    hoverObject(selection) {
        this.#setOutline(OutlineType.Hovered, selection);
    }
    selectObject(selection) {
        this.#setOutline(OutlineType.Hovered, null);
        this.#setOutline(OutlineType.Selected, selection);
    }
    snapshotForSelection(selection) {
        if (selection.type() === "Snapshot" /* Type.SNAPSHOT */) {
            const snapshotWithRect = selection.snapshot();
            snapshotWithRect.snapshot.addReference();
            return Promise.resolve(snapshotWithRect);
        }
        if (selection.layer()) {
            const promise = selection.layer().snapshots()[0];
            if (promise !== undefined) {
                return promise;
            }
        }
        return Promise.resolve(null);
    }
    #initGL(canvas) {
        const gl = canvas.getContext('webgl');
        if (!gl) {
            return null;
        }
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.enable(gl.BLEND);
        gl.clearColor(0.0, 0.0, 0.0, 0.0);
        gl.enable(gl.DEPTH_TEST);
        return gl;
    }
    #createShader(type, script) {
        if (!this.#gl) {
            return;
        }
        const shader = this.#gl.createShader(type);
        if (shader && this.#shaderProgram) {
            this.#gl.shaderSource(shader, script);
            this.#gl.compileShader(shader);
            this.#gl.attachShader(this.#shaderProgram, shader);
        }
    }
    #initShaders() {
        if (!this.#gl) {
            return;
        }
        this.#shaderProgram = this.#gl.createProgram();
        if (!this.#shaderProgram) {
            return;
        }
        this.#createShader(this.#gl.FRAGMENT_SHADER, FragmentShader);
        this.#createShader(this.#gl.VERTEX_SHADER, VertexShader);
        this.#gl.linkProgram(this.#shaderProgram);
        this.#gl.useProgram(this.#shaderProgram);
        const aVertexPositionAttribute = this.#gl.getAttribLocation(this.#shaderProgram, 'aVertexPosition');
        this.#gl.enableVertexAttribArray(aVertexPositionAttribute);
        vertexPositionAttributes.set(this.#shaderProgram, aVertexPositionAttribute);
        const aVertexColorAttribute = this.#gl.getAttribLocation(this.#shaderProgram, 'aVertexColor');
        this.#gl.enableVertexAttribArray(aVertexColorAttribute);
        vertexColorAttributes.set(this.#shaderProgram, aVertexColorAttribute);
        const aTextureCoordAttribute = this.#gl.getAttribLocation(this.#shaderProgram, 'aTextureCoord');
        this.#gl.enableVertexAttribArray(aTextureCoordAttribute);
        textureCoordAttributes.set(this.#shaderProgram, aTextureCoordAttribute);
        const uMatrixLocation = this.#gl.getUniformLocation(this.#shaderProgram, 'uPMatrix');
        uniformMatrixLocations.set(this.#shaderProgram, uMatrixLocation);
        const uSamplerLocation = this.#gl.getUniformLocation(this.#shaderProgram, 'uSampler');
        uniformSamplerLocations.set(this.#shaderProgram, uSamplerLocation);
    }
    #resizeCanvas() {
        this.#canvasElement.width = this.#canvasElement.offsetWidth * window.devicePixelRatio;
        this.#canvasElement.height = this.#canvasElement.offsetHeight * window.devicePixelRatio;
    }
    #updateTransformAndConstraints() {
        const paddingFraction = 0.1;
        const dimensionsForAutoscale = this.#dimensionsForAutoscale || { width: 0, height: 0 };
        const viewport = this.#layerTree ? this.#layerTree.viewportSize() : null;
        const baseWidth = viewport ? viewport.width : dimensionsForAutoscale.width;
        const baseHeight = viewport ? viewport.height : dimensionsForAutoscale.height;
        const canvasWidth = this.#canvasElement.width;
        const canvasHeight = this.#canvasElement.height;
        const paddingX = canvasWidth * paddingFraction;
        const paddingY = canvasHeight * paddingFraction;
        const scaleX = (canvasWidth - 2 * paddingX) / baseWidth;
        const scaleY = (canvasHeight - 2 * paddingY) / baseHeight;
        const viewScale = Math.min(scaleX, scaleY);
        const minScaleConstraint = Math.min(baseWidth / dimensionsForAutoscale.width, baseHeight / dimensionsForAutoscale.width) / 2;
        this.#transformController.setScaleConstraints(minScaleConstraint, 10 / viewScale); // 1/viewScale is 1:1 in terms of pixels, so allow zooming to 10x of native size
        const scale = this.#transformController.scale();
        const rotateX = this.#transformController.rotateX();
        const rotateY = this.#transformController.rotateY();
        this.#scale = scale * viewScale;
        const textureScale = Platform.NumberUtilities.clamp(this.#scale, 0.1, 1);
        if (textureScale !== this.#oldTextureScale) {
            this.#oldTextureScale = textureScale;
            this.#textureManager.setScale(textureScale);
            this.dispatchEventToListeners("ScaleChanged" /* Events.SCALE_CHANGED */, textureScale);
        }
        const scaleAndRotationMatrix = new WebKitCSSMatrix()
            .scale(scale, scale, scale)
            .translate(canvasWidth / 2, canvasHeight / 2, 0)
            .rotate(rotateX, rotateY, 0)
            .scale(viewScale, viewScale, viewScale)
            .translate(-baseWidth / 2, -baseHeight / 2, 0);
        let bounds;
        for (let i = 0; i < this.#rects.length; ++i) {
            bounds = Geometry.boundsForTransformedPoints(scaleAndRotationMatrix, this.#rects[i].vertices, bounds);
        }
        if (bounds) {
            this.#transformController.clampOffsets((paddingX - bounds.maxX) / window.devicePixelRatio, (canvasWidth - paddingX - bounds.minX) / window.devicePixelRatio, (paddingY - bounds.maxY) / window.devicePixelRatio, (canvasHeight - paddingY - bounds.minY) / window.devicePixelRatio);
        }
        const offsetX = this.#transformController.offsetX() * window.devicePixelRatio;
        const offsetY = this.#transformController.offsetY() * window.devicePixelRatio;
        // Multiply to translation matrix on the right rather than translate (which would implicitly multiply on the left).
        this.#projectionMatrix = new WebKitCSSMatrix().translate(offsetX, offsetY, 0).multiply(scaleAndRotationMatrix);
        const glProjectionMatrix = new WebKitCSSMatrix()
            .scale(1, -1, -1)
            .translate(-1, -1, 0)
            .scale(2 / this.#canvasElement.width, 2 / this.#canvasElement.height, 1 / 1000000)
            .multiply(this.#projectionMatrix);
        if (this.#shaderProgram) {
            const pMatrixUniform = uniformMatrixLocations.get(this.#shaderProgram);
            if (this.#gl && pMatrixUniform) {
                this.#gl.uniformMatrix4fv(pMatrixUniform, false, this.#arrayFromMatrix(glProjectionMatrix));
            }
        }
    }
    #arrayFromMatrix(m) {
        return new Float32Array([
            m.m11,
            m.m12,
            m.m13,
            m.m14,
            m.m21,
            m.m22,
            m.m23,
            m.m24,
            m.m31,
            m.m32,
            m.m33,
            m.m34,
            m.m41,
            m.m42,
            m.m43,
            m.m44,
        ]);
    }
    #initWhiteTexture() {
        if (!this.#gl) {
            return;
        }
        this.#whiteTexture = this.#gl.createTexture();
        this.#gl.bindTexture(this.#gl.TEXTURE_2D, this.#whiteTexture);
        const whitePixel = new Uint8Array([255, 255, 255, 255]);
        this.#gl.texImage2D(this.#gl.TEXTURE_2D, 0, this.#gl.RGBA, 1, 1, 0, this.#gl.RGBA, this.#gl.UNSIGNED_BYTE, whitePixel);
    }
    #initChromeTextures() {
        const loadChromeTexture = (index, url) => {
            void UI.UIUtils.loadImage(url).then(image => {
                this.#chromeTextures[index] =
                    image && LayerTextureManager.createTextureForImage(this.#gl || null, image) || undefined;
            });
        };
        loadChromeTexture(0 /* ChromeTexture.LEFT */, 'Images/chromeLeft.avif');
        loadChromeTexture(1 /* ChromeTexture.MIDDLE */, 'Images/chromeMiddle.avif');
        loadChromeTexture(2 /* ChromeTexture.RIGHT */, 'Images/chromeRight.avif');
    }
    #initGLIfNecessary() {
        if (this.#gl && this.#gl.canvas === this.#canvasElement) {
            return this.#gl;
        }
        this.#gl = this.#initGL(this.#canvasElement);
        if (!this.#gl) {
            return null;
        }
        this.#initShaders();
        this.#initWhiteTexture();
        this.#initChromeTextures();
        this.#textureManager.setContext(this.#gl);
        return this.#gl;
    }
    #calculateDepthsAndVisibility() {
        this.#depthByLayerId = new Map();
        let depth = 0;
        const showInternalLayers = this.#layerViewHost?.showInternalLayersSetting().get() ?? false;
        if (!this.#layerTree) {
            return;
        }
        const root = showInternalLayers ? this.#layerTree.root() : (this.#layerTree.contentRoot() || this.#layerTree.root());
        if (!root) {
            return;
        }
        const queue = [root];
        this.#depthByLayerId.set(root.id(), 0);
        this.#visibleLayers = new Set();
        while (queue.length > 0) {
            const layer = queue.shift();
            if (!layer) {
                break;
            }
            if (showInternalLayers || layer.drawsContent()) {
                this.#visibleLayers.add(layer);
            }
            const children = layer.children();
            for (let i = 0; i < children.length; ++i) {
                this.#depthByLayerId.set(children[i].id(), ++depth);
                queue.push(children[i]);
            }
        }
        this.#maxDepth = depth;
    }
    #depthForLayer(layer) {
        return (this.#depthByLayerId.get(layer.id()) || 0) * LayerSpacing;
    }
    #calculateScrollRectDepth(layer, index) {
        return this.#depthForLayer(layer) + index * ScrollRectSpacing + 1;
    }
    #updateDimensionsForAutoscale(layer) {
        // We don't want to be precise, but rather pick something least affected by
        // animationtransforms, so that we don't change scale too often. So let's
        // disregard transforms, scrolling and relative layer positioning and choose
        // the largest dimensions of all layers.
        if (!this.#dimensionsForAutoscale) {
            this.#dimensionsForAutoscale = { width: 0, height: 0 };
        }
        this.#dimensionsForAutoscale.width = Math.max(layer.width(), this.#dimensionsForAutoscale.width);
        this.#dimensionsForAutoscale.height = Math.max(layer.height(), this.#dimensionsForAutoscale.height);
    }
    #calculateLayerRect(layer) {
        if (!this.#visibleLayers.has(layer)) {
            return;
        }
        const selection = new LayerSelection(layer);
        const rect = new Rectangle(selection);
        rect.setVertices(layer.quad(), this.#depthForLayer(layer));
        this.#appendRect(rect);
        this.#updateDimensionsForAutoscale(layer);
    }
    #appendRect(rect) {
        const selection = rect.relatedObject;
        const isSelected = Selection.isEqual(this.#lastSelection[OutlineType.Selected], selection);
        const isHovered = Selection.isEqual(this.#lastSelection[OutlineType.Hovered], selection);
        if (isSelected) {
            rect.borderColor = SelectedBorderColor;
        }
        else if (isHovered) {
            rect.borderColor = HoveredBorderColor;
            const fillColor = rect.fillColor || [255, 255, 255, 1];
            const maskColor = HoveredImageMaskColor;
            rect.fillColor = [
                fillColor[0] * maskColor[0] / 255,
                fillColor[1] * maskColor[1] / 255,
                fillColor[2] * maskColor[2] / 255,
                fillColor[3] * maskColor[3],
            ];
        }
        else {
            rect.borderColor = BorderColor;
        }
        rect.lineWidth = isSelected ? SelectedBorderWidth : BorderWidth;
        this.#rects.push(rect);
    }
    #calculateLayerScrollRects(layer) {
        const scrollRects = layer.scrollRects();
        for (let i = 0; i < scrollRects.length; ++i) {
            const selection = new ScrollRectSelection(layer, i);
            const rect = new Rectangle(selection);
            rect.calculateVerticesFromRect(layer, scrollRects[i].rect, this.#calculateScrollRectDepth(layer, i));
            rect.fillColor = ScrollRectBackgroundColor;
            this.#appendRect(rect);
        }
    }
    #calculateLayerTileRects(layer) {
        const tiles = this.#textureManager.tilesForLayer(layer);
        for (let i = 0; i < tiles.length; ++i) {
            const tile = tiles[i];
            if (!tile.texture) {
                continue;
            }
            const selection = new SnapshotSelection(layer, { rect: tile.rect, snapshot: tile.snapshot });
            const rect = new Rectangle(selection);
            if (!this.#snapshotLayers.has(layer)) {
                this.#snapshotLayers.set(layer, selection);
            }
            rect.calculateVerticesFromRect(layer, tile.rect, this.#depthForLayer(layer) + 1);
            rect.texture = tile.texture;
            this.#appendRect(rect);
        }
    }
    #calculateRects() {
        this.#rects = [];
        this.#snapshotLayers.clear();
        this.#dimensionsForAutoscale = { width: 0, height: 0 };
        if (this.#layerTree) {
            this.#layerTree.forEachLayer(this.#calculateLayerRect.bind(this));
        }
        if (this.#showSlowScrollRectsSetting.get() && this.#layerTree) {
            this.#layerTree.forEachLayer(this.#calculateLayerScrollRects.bind(this));
        }
        if (this.#layerTexture && this.#visibleLayers.has(this.#layerTexture.layer)) {
            const layer = this.#layerTexture.layer;
            const selection = new LayerSelection(layer);
            const rect = new Rectangle(selection);
            rect.setVertices(layer.quad(), this.#depthForLayer(layer));
            rect.texture = this.#layerTexture.texture;
            this.#appendRect(rect);
        }
        else if (this.#showPaintsSetting.get() && this.#layerTree) {
            this.#layerTree.forEachLayer(this.#calculateLayerTileRects.bind(this));
        }
    }
    #makeColorsArray(color) {
        let colors = [];
        const normalizedColor = [color[0] / 255, color[1] / 255, color[2] / 255, color[3]];
        for (let i = 0; i < 4; i++) {
            colors = colors.concat(normalizedColor);
        }
        return colors;
    }
    #setVertexAttribute(attribute, array, length) {
        const gl = this.#gl;
        if (!gl) {
            return;
        }
        const buffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(array), gl.STATIC_DRAW);
        gl.vertexAttribPointer(attribute, length, gl.FLOAT, false, 0, 0);
    }
    // This view currently draws every rect, every frame
    // It'd be far more effectient to retain the buffers created in setVertexAttribute,
    // and manipulate them as needed.
    // TODO(crbug.com/1473451): consider those optimizations or porting to 3D css transforms
    #drawRectangle(vertices, mode, color, texture) {
        const gl = this.#gl;
        const white = [255, 255, 255, 1];
        color = color || white;
        if (!this.#shaderProgram) {
            return;
        }
        const vertexPositionAttribute = vertexPositionAttributes.get(this.#shaderProgram);
        const textureCoordAttribute = textureCoordAttributes.get(this.#shaderProgram);
        const vertexColorAttribute = vertexColorAttributes.get(this.#shaderProgram);
        if (typeof vertexPositionAttribute !== 'undefined') {
            this.#setVertexAttribute(vertexPositionAttribute, vertices, 3);
        }
        if (typeof textureCoordAttribute !== 'undefined') {
            this.#setVertexAttribute(textureCoordAttribute, [0, 1, 1, 1, 1, 0, 0, 0], 2);
        }
        if (typeof vertexColorAttribute !== 'undefined') {
            this.#setVertexAttribute(vertexColorAttribute, this.#makeColorsArray(color), color.length);
        }
        if (!gl) {
            return;
        }
        const samplerUniform = uniformSamplerLocations.get(this.#shaderProgram);
        if (texture) {
            if (samplerUniform) {
                gl.activeTexture(gl.TEXTURE0);
                gl.bindTexture(gl.TEXTURE_2D, texture);
                gl.uniform1i(samplerUniform, 0);
            }
        }
        else if (this.#whiteTexture) {
            gl.bindTexture(gl.TEXTURE_2D, this.#whiteTexture);
        }
        const numberOfVertices = vertices.length / 3;
        gl.drawArrays(mode, 0, numberOfVertices);
    }
    #drawTexture(vertices, texture, color) {
        if (!this.#gl) {
            return;
        }
        this.#drawRectangle(vertices, this.#gl.TRIANGLE_FAN, color, texture);
    }
    #drawViewportAndChrome() {
        if (!this.#layerTree) {
            return;
        }
        const viewport = this.#layerTree.viewportSize();
        if (!viewport) {
            return;
        }
        const drawChrome = this.#chromeWindowSetting.get() && this.#chromeTextures.length >= 3 &&
            this.#chromeTextures.indexOf(undefined) < 0;
        const z = (this.#maxDepth + 1) * LayerSpacing;
        const borderWidth = Math.ceil(ViewportBorderWidth * this.#scale);
        let vertices = [viewport.width, 0, z, viewport.width, viewport.height, z, 0, viewport.height, z, 0, 0, z];
        if (!this.#gl) {
            return;
        }
        this.#gl.lineWidth(borderWidth);
        this.#drawRectangle(vertices, drawChrome ? this.#gl.LINE_STRIP : this.#gl.LINE_LOOP, ViewportBorderColor);
        if (!drawChrome) {
            return;
        }
        const viewportSize = this.#layerTree.viewportSize();
        if (!viewportSize) {
            return;
        }
        const borderAdjustment = ViewportBorderWidth / 2;
        const viewportWidth = viewportSize.width + 2 * borderAdjustment;
        if (this.#chromeTextures[0] && this.#chromeTextures[2]) {
            const chromeTextureImage = imageForTexture.get(this.#chromeTextures[0]) || { naturalHeight: 0, naturalWidth: 0 };
            const chromeHeight = chromeTextureImage.naturalHeight;
            const middleTextureImage = imageForTexture.get(this.#chromeTextures[2]) || { naturalHeight: 0, naturalWidth: 0 };
            const middleFragmentWidth = viewportWidth - chromeTextureImage.naturalWidth - middleTextureImage.naturalWidth;
            let x = -borderAdjustment;
            const y = -chromeHeight;
            for (let i = 0; i < this.#chromeTextures.length; ++i) {
                const texture = this.#chromeTextures[i];
                if (!texture) {
                    continue;
                }
                const image = imageForTexture.get(texture);
                if (!image) {
                    continue;
                }
                const width = i === 1 /* ChromeTexture.MIDDLE */ ? middleFragmentWidth : image.naturalWidth;
                if (width < 0 || x + width > viewportWidth) {
                    break;
                }
                vertices = [x, y, z, x + width, y, z, x + width, y + chromeHeight, z, x, y + chromeHeight, z];
                this.#drawTexture(vertices, this.#chromeTextures[i]);
                x += width;
            }
        }
    }
    #drawViewRect(rect) {
        if (!this.#gl) {
            return;
        }
        const vertices = rect.vertices;
        if (rect.texture) {
            this.#drawTexture(vertices, rect.texture, rect.fillColor || undefined);
        }
        else if (rect.fillColor) {
            this.#drawRectangle(vertices, this.#gl.TRIANGLE_FAN, rect.fillColor);
        }
        this.#gl.lineWidth(rect.lineWidth);
        if (rect.borderColor) {
            this.#drawRectangle(vertices, this.#gl.LINE_LOOP, rect.borderColor);
        }
    }
    updateData() {
        if (this.isHidden()) {
            return;
        }
        // Debounce into the next frame (double rAF).
        // Without this the GPU work can pile up without any backpressure.
        // A single rAF might be fine, but the GPU work here is so heavy, we prefer
        // the extra breathing room over lower latency
        if (!this.#updateScheduled) {
            this.#updateScheduled = true;
            requestAnimationFrame(() => requestAnimationFrame(() => {
                this.#updateScheduled = false;
                this.#redrawCanvas();
            }));
        }
    }
    #redrawCanvas() {
        this.performUpdate();
        if (!this.#layerTree?.root()) {
            this.#error = 'missing-root';
            this.performUpdate();
            return;
        }
        const gl = this.#initGLIfNecessary();
        if (!gl) {
            this.#error = 'webgl-disabled';
            this.performUpdate();
            return;
        }
        this.#error = undefined;
        const viewportWidth = this.#canvasElement.width;
        const viewportHeight = this.#canvasElement.height;
        this.#calculateDepthsAndVisibility();
        this.#calculateRects();
        this.#updateTransformAndConstraints();
        gl.viewport(0, 0, viewportWidth, viewportHeight);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        this.#rects.forEach(this.#drawViewRect.bind(this));
        this.#drawViewportAndChrome();
    }
    #selectionFromEventPoint(event) {
        const mouseEvent = event;
        if (!this.#layerTree) {
            return null;
        }
        let closestIntersectionPoint = Infinity;
        let closestObject = null;
        const projectionMatrix = new WebKitCSSMatrix().scale(1, -1, -1).translate(-1, -1, 0).multiply(this.#projectionMatrix);
        const x0 = (mouseEvent.clientX - this.#canvasElement.getBoundingClientRect().left) * window.devicePixelRatio;
        const y0 = -(mouseEvent.clientY - this.#canvasElement.getBoundingClientRect().top) * window.devicePixelRatio;
        function checkIntersection(rect) {
            if (!rect.relatedObject) {
                return;
            }
            const t = rect.intersectWithLine(projectionMatrix, x0, y0);
            if (t !== undefined && t < closestIntersectionPoint) {
                closestIntersectionPoint = t;
                closestObject = rect.relatedObject;
            }
        }
        this.#rects.forEach(checkIntersection);
        return closestObject;
    }
    #createVisibilitySetting(descriptor, toolbar) {
        const setting = Common.Settings.Settings.instance().resolve(descriptor);
        toolbar.appendToolbarItem(new UI.Toolbar.ToolbarSettingCheckbox(setting));
        return setting;
    }
    #onContextMenu(event) {
        const contextMenu = new UI.ContextMenu.ContextMenu(event);
        contextMenu.defaultSection().appendItem(i18nString(UIStrings.resetView), () => this.#transformController.resetAndNotify(), {
            jslogContext: 'layers.3d-center',
        });
        const selection = this.#selectionFromEventPoint(event);
        if (selection && selection.type() === "Snapshot" /* Type.SNAPSHOT */) {
            contextMenu.defaultSection().appendItem(i18nString(UIStrings.showPaintProfiler), () => this.dispatchEventToListeners("PaintProfilerRequested" /* Events.PAINT_PROFILER_REQUESTED */, selection), {
                jslogContext: 'layers.paint-profiler',
            });
        }
        this.#layerViewHost?.showContextMenu(contextMenu, selection);
    }
    #onMouseMove(event) {
        const mouseEvent = event;
        if (mouseEvent.which) {
            return;
        }
        this.#layerViewHost?.hoverObject(this.#selectionFromEventPoint(event));
    }
    #onMouseDown(event) {
        const mouseEvent = event;
        this.#mouseDownX = mouseEvent.clientX;
        this.#mouseDownY = mouseEvent.clientY;
    }
    #onMouseUp(event) {
        const mouseEvent = event;
        const maxDistanceInPixels = 6;
        if (this.#mouseDownX && Math.abs(mouseEvent.clientX - this.#mouseDownX) < maxDistanceInPixels &&
            Math.abs(mouseEvent.clientY - (this.#mouseDownY || 0)) < maxDistanceInPixels) {
            this.#canvasElement.focus();
            this.#layerViewHost?.selectObject(this.#selectionFromEventPoint(event));
        }
        this.#mouseDownX = undefined;
        this.#mouseDownY = undefined;
    }
    #onDoubleClick(event) {
        const selection = this.#selectionFromEventPoint(event);
        if (selection && (selection.type() === "Snapshot" /* Type.SNAPSHOT */ || selection.layer())) {
            this.dispatchEventToListeners("PaintProfilerRequested" /* Events.PAINT_PROFILER_REQUESTED */, selection);
        }
        event.stopPropagation();
    }
    #updatePaints() {
        if (this.#showPaintsSetting.get()) {
            this.#textureManager.setLayerTree(this.#layerTree);
        }
        else {
            this.#textureManager.reset();
        }
        this.updateData();
    }
}
export var OutlineType;
(function (OutlineType) {
    /* eslint-disable @typescript-eslint/naming-convention -- Used by web_tests. */
    OutlineType["Hovered"] = "hovered";
    OutlineType["Selected"] = "selected";
    /* eslint-enable @typescript-eslint/naming-convention */
})(OutlineType || (OutlineType = {}));
export var Events;
(function (Events) {
    Events["PAINT_PROFILER_REQUESTED"] = "PaintProfilerRequested";
    Events["SCALE_CHANGED"] = "ScaleChanged";
})(Events || (Events = {}));
export var ChromeTexture;
(function (ChromeTexture) {
    ChromeTexture[ChromeTexture["LEFT"] = 0] = "LEFT";
    ChromeTexture[ChromeTexture["MIDDLE"] = 1] = "MIDDLE";
    ChromeTexture[ChromeTexture["RIGHT"] = 2] = "RIGHT";
})(ChromeTexture || (ChromeTexture = {}));
export const FragmentShader = '' +
    'precision mediump float;\n' +
    'varying vec4 vColor;\n' +
    'varying vec2 vTextureCoord;\n' +
    'uniform sampler2D uSampler;\n' +
    'void main(void)\n' +
    '{\n' +
    '    gl_FragColor = texture2D(uSampler, vec2(vTextureCoord.s, vTextureCoord.t)) * vColor;\n' +
    '}';
export const VertexShader = '' +
    'attribute vec3 aVertexPosition;\n' +
    'attribute vec2 aTextureCoord;\n' +
    'attribute vec4 aVertexColor;\n' +
    'uniform mat4 uPMatrix;\n' +
    'varying vec2 vTextureCoord;\n' +
    'varying vec4 vColor;\n' +
    'void main(void)\n' +
    '{\n' +
    'gl_Position = uPMatrix * vec4(aVertexPosition, 1.0);\n' +
    'vColor = aVertexColor;\n' +
    'vTextureCoord = aTextureCoord;\n' +
    '}';
export const HoveredBorderColor = [0, 0, 255, 1];
export const SelectedBorderColor = [0, 255, 0, 1];
export const BorderColor = [0, 0, 0, 1];
export const ViewportBorderColor = [160, 160, 160, 1];
export const ScrollRectBackgroundColor = [178, 100, 100, 0.6];
export const HoveredImageMaskColor = [200, 200, 255, 1];
export const BorderWidth = 1;
export const SelectedBorderWidth = 2;
export const ViewportBorderWidth = 3;
export const LayerSpacing = 20;
export const ScrollRectSpacing = 4;
export class LayerTextureManager {
    #textureUpdatedCallback;
    #throttler;
    #scale;
    #active;
    #queue;
    #tilesByLayer;
    #gl;
    constructor(textureUpdatedCallback) {
        this.#textureUpdatedCallback = textureUpdatedCallback;
        this.#throttler = new Common.Throttler.Throttler(0);
        this.#scale = 0;
        this.#active = false;
        this.reset();
    }
    static createTextureForImage(gl, image) {
        if (!gl) {
            throw new Error('WebGLRenderingContext not provided');
        }
        const texture = gl.createTexture();
        if (!texture) {
            throw new Error('Unable to create texture');
        }
        imageForTexture.set(texture, image);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.bindTexture(gl.TEXTURE_2D, null);
        return texture;
    }
    reset() {
        if (this.#tilesByLayer) {
            this.setLayerTree(null);
        }
        this.#tilesByLayer = new Map();
        this.#queue = [];
    }
    setContext(glContext) {
        this.#gl = glContext;
        if (this.#scale) {
            this.#updateTextures();
        }
    }
    suspend() {
        this.#active = false;
    }
    resume() {
        this.#active = true;
        if (this.#queue.length) {
            void this.#update();
        }
    }
    setLayerTree(layerTree) {
        const newLayers = new Set();
        const oldLayers = Array.from(this.#tilesByLayer.keys());
        if (layerTree) {
            layerTree.forEachLayer(layer => {
                if (!layer.drawsContent()) {
                    return;
                }
                newLayers.add(layer);
                if (!this.#tilesByLayer.has(layer)) {
                    this.#tilesByLayer.set(layer, []);
                    this.layerNeedsUpdate(layer);
                }
            });
        }
        for (const layer of oldLayers) {
            if (newLayers.has(layer)) {
                continue;
            }
            const tiles = this.#tilesByLayer.get(layer);
            if (tiles) {
                tiles.forEach(tile => tile.dispose());
            }
            this.#tilesByLayer.delete(layer);
        }
    }
    #setSnapshotsForLayer(layer, snapshots) {
        const oldSnapshotsToTiles = new Map((this.#tilesByLayer.get(layer) || []).map(tile => [tile.snapshot, tile]));
        const newTiles = [];
        const reusedTiles = [];
        for (const snapshot of snapshots) {
            const oldTile = oldSnapshotsToTiles.get(snapshot.snapshot);
            if (oldTile) {
                reusedTiles.push(oldTile);
                oldSnapshotsToTiles.delete(snapshot.snapshot);
            }
            else {
                newTiles.push(new Tile(snapshot));
            }
        }
        this.#tilesByLayer.set(layer, reusedTiles.concat(newTiles));
        for (const tile of oldSnapshotsToTiles.values()) {
            tile.dispose();
        }
        const gl = this.#gl;
        if (!gl || !this.#scale) {
            return Promise.resolve();
        }
        return Promise.all(newTiles.map(tile => tile.update(gl, this.#scale))).then(this.#textureUpdatedCallback);
    }
    setScale(scale) {
        if (this.#scale && this.#scale >= scale) {
            return;
        }
        this.#scale = scale;
        this.#updateTextures();
    }
    tilesForLayer(layer) {
        return this.#tilesByLayer.get(layer) || [];
    }
    layerNeedsUpdate(layer) {
        if (this.#queue.indexOf(layer) < 0) {
            this.#queue.push(layer);
        }
        if (this.#active) {
            void this.#throttler.schedule(this.#update.bind(this));
        }
    }
    #update() {
        const layer = this.#queue.shift();
        if (!layer) {
            return Promise.resolve();
        }
        if (this.#queue.length) {
            void this.#throttler.schedule(this.#update.bind(this));
        }
        return this.#updateLayer(layer);
    }
    #updateLayer(layer) {
        return Promise.all(layer.snapshots())
            .then(snapshots => this.#setSnapshotsForLayer(layer, snapshots.filter(snapshot => snapshot !== null)));
    }
    #updateTextures() {
        if (!this.#gl) {
            return;
        }
        if (!this.#scale) {
            return;
        }
        for (const tiles of this.#tilesByLayer.values()) {
            for (const tile of tiles) {
                const promise = tile.updateScale(this.#gl, this.#scale);
                if (promise) {
                    void promise.then(this.#textureUpdatedCallback);
                }
            }
        }
    }
}
export class Rectangle {
    relatedObject;
    lineWidth;
    borderColor;
    fillColor;
    texture;
    vertices;
    constructor(relatedObject) {
        this.relatedObject = relatedObject;
        this.lineWidth = 1;
        this.borderColor = null;
        this.fillColor = null;
        this.texture = null;
    }
    setVertices(quad, z) {
        this.vertices = [quad[0], quad[1], z, quad[2], quad[3], z, quad[4], quad[5], z, quad[6], quad[7], z];
    }
    /**
     * Finds coordinates of point on layer quad, having offsets (ratioX * width) and (ratioY * height)
     * from the left corner of the initial layer rect, where width and heigth are layer bounds.
     */
    #calculatePointOnQuad(quad, ratioX, ratioY) {
        const x0 = quad[0];
        const y0 = quad[1];
        const x1 = quad[2];
        const y1 = quad[3];
        const x2 = quad[4];
        const y2 = quad[5];
        const x3 = quad[6];
        const y3 = quad[7];
        // Point on the first quad side clockwise
        const firstSidePointX = x0 + ratioX * (x1 - x0);
        const firstSidePointY = y0 + ratioX * (y1 - y0);
        // Point on the third quad side clockwise
        const thirdSidePointX = x3 + ratioX * (x2 - x3);
        const thirdSidePointY = y3 + ratioX * (y2 - y3);
        const x = firstSidePointX + ratioY * (thirdSidePointX - firstSidePointX);
        const y = firstSidePointY + ratioY * (thirdSidePointY - firstSidePointY);
        return [x, y];
    }
    calculateVerticesFromRect(layer, rect, z) {
        const quad = layer.quad();
        const rx1 = rect.x / layer.width();
        const rx2 = (rect.x + rect.width) / layer.width();
        const ry1 = rect.y / layer.height();
        const ry2 = (rect.y + rect.height) / layer.height();
        const rectQuad = this.#calculatePointOnQuad(quad, rx1, ry1)
            .concat(this.#calculatePointOnQuad(quad, rx2, ry1))
            .concat(this.#calculatePointOnQuad(quad, rx2, ry2))
            .concat(this.#calculatePointOnQuad(quad, rx1, ry2));
        this.setVertices(rectQuad, z);
    }
    /**
     * Intersects quad with given transform matrix and line l(t) = (x0, y0, t)
     */
    intersectWithLine(matrix, x0, y0) {
        let i;
        // Vertices of the quad with transform matrix applied
        const points = [];
        for (i = 0; i < 4; ++i) {
            points[i] = Geometry.multiplyVectorByMatrixAndNormalize(new Geometry.Vector(this.vertices[i * 3], this.vertices[i * 3 + 1], this.vertices[i * 3 + 2]), matrix);
        }
        // Calculating quad plane normal
        const normal = Geometry.crossProduct(Geometry.subtract(points[1], points[0]), Geometry.subtract(points[2], points[1]));
        // General form of the equation of the quad plane: A * x + B * y + C * z + D = 0
        const A = normal.x;
        const B = normal.y;
        const C = normal.z;
        const D = -(A * points[0].x + B * points[0].y + C * points[0].z);
        // Finding t from the equation
        const t = -(D + A * x0 + B * y0) / C;
        // Point of the intersection
        const pt = new Geometry.Vector(x0, y0, t);
        // Vectors from the intersection point to vertices of the quad
        const tVects = points.map(Geometry.subtract.bind(null, pt));
        // Intersection point lies inside of the polygon if scalar products of normal of the plane and
        // cross products of successive tVects are all nonstrictly above or all nonstrictly below zero
        for (i = 0; i < tVects.length; ++i) {
            const product = Geometry.scalarProduct(normal, Geometry.crossProduct(tVects[i], tVects[(i + 1) % tVects.length]));
            if (product < 0) {
                return undefined;
            }
        }
        return t;
    }
}
export class Tile {
    snapshot;
    rect;
    scale;
    texture;
    #gl;
    constructor(snapshotWithRect) {
        this.snapshot = snapshotWithRect.snapshot;
        this.rect = snapshotWithRect.rect;
        this.scale = 0;
        this.texture = null;
    }
    dispose() {
        this.snapshot.release();
        if (this.texture) {
            this.#gl.deleteTexture(this.texture);
            this.texture = null;
        }
    }
    updateScale(glContext, scale) {
        if (this.texture && this.scale >= scale) {
            return null;
        }
        return this.update(glContext, scale);
    }
    async update(glContext, scale) {
        this.#gl = glContext;
        this.scale = scale;
        const imageURL = await this.snapshot.replay(scale);
        const image = imageURL ? await UI.UIUtils.loadImage(imageURL) : null;
        this.texture = image ? LayerTextureManager.createTextureForImage(glContext, image) : null;
    }
}
//# sourceMappingURL=Layers3DView.js.map
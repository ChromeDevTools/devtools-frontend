var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// ../../front_end/panels/layer_viewer/LayerDetailsView.ts
var LayerDetailsView_exports = {};
__export(LayerDetailsView_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW,
  Events: () => Events,
  LayerDetailsView: () => LayerDetailsView,
  slowScrollRectNames: () => slowScrollRectNames
});
import * as Common2 from "../../core/common/common.js";
import * as i18n3 from "../../core/i18n/i18n.js";
import * as SDK2 from "../../core/sdk/sdk.js";
import * as UI from "../../ui/legacy/legacy.js";
import * as Lit from "../../ui/lit/lit.js";
import * as VisualLogging from "../../ui/visual_logging/visual_logging.js";

// gen/front_end/panels/layer_viewer/layerDetailsView.css.js
var layerDetailsView_css_default = `/*
 * Copyright 2016 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

.layer-details-container:has(.empty-view-scroller) {
  display: flex;
}

table {
  border-spacing: 0;
}

table td {
  font: var(--sys-typescale-body4-regular);
  line-height: var(--sys-typescale-body4-line-height);
  padding: var(--sys-size-3) var(--sys-size-5);
  vertical-align: top;
}

table td:first-child {
  color: var(--sys-color-on-surface-subtle);
  font: var(--sys-typescale-body5-medium);
  line-height: var(--sys-typescale-body5-line-height);
  white-space: nowrap;
}

.scroll-rect.active {
  background-color: var(--sys-color-neutral-container);
}

ul {
  list-style: none;
  padding-inline-start: 0;
  margin-block: 0;
}

.devtools-link.link-margin, .devtools-link.link-margin:hover {
  margin: var(--sys-size-5);
  display: inline-block;
}

/*# sourceURL=${import.meta.resolve("./layerDetailsView.css")} */`;

// ../../front_end/panels/layer_viewer/LayerViewHost.ts
var LayerViewHost_exports = {};
__export(LayerViewHost_exports, {
  LayerSelection: () => LayerSelection,
  LayerView: () => LayerView,
  LayerViewHost: () => LayerViewHost,
  ScrollRectSelection: () => ScrollRectSelection,
  Selection: () => Selection,
  SnapshotSelection: () => SnapshotSelection,
  Type: () => Type
});
import * as Common from "../../core/common/common.js";
import * as i18n from "../../core/i18n/i18n.js";
import * as SDK from "../../core/sdk/sdk.js";
var UIStrings = {
  /**
   * @description Text in layer view host of the Layers panel.
   */
  showInternalLayers: "Show internal layers"
};
var str_ = i18n.i18n.registerUIStrings("panels/layer_viewer/LayerViewHost.ts", UIStrings);
var i18nString = i18n.i18n.getLocalizedString.bind(void 0, str_);
var LayerView = class {
};
var Selection = class {
  typeInternal;
  #layer;
  constructor(type, layer) {
    this.typeInternal = type;
    this.#layer = layer;
  }
  static isEqual(a, b) {
    return a && b ? a.isEqual(b) : a === b;
  }
  type() {
    return this.typeInternal;
  }
  layer() {
    return this.#layer;
  }
  isEqual(_other) {
    return false;
  }
};
var Type = /* @__PURE__ */ ((Type2) => {
  Type2["LAYER"] = "Layer";
  Type2["SCROLL_RECT"] = "ScrollRect";
  Type2["SNAPSHOT"] = "Snapshot";
  return Type2;
})(Type || {});
var LayerSelection = class extends Selection {
  constructor(layer) {
    console.assert(Boolean(layer), "LayerSelection with empty layer");
    super("Layer" /* LAYER */, layer);
  }
  isEqual(other) {
    return other.typeInternal === "Layer" /* LAYER */ && other.layer().id() === this.layer().id();
  }
};
var ScrollRectSelection = class extends Selection {
  scrollRectIndex;
  constructor(layer, scrollRectIndex) {
    super("ScrollRect" /* SCROLL_RECT */, layer);
    this.scrollRectIndex = scrollRectIndex;
  }
  isEqual(other) {
    return other.typeInternal === "ScrollRect" /* SCROLL_RECT */ && this.layer().id() === other.layer().id() && this.scrollRectIndex === other.scrollRectIndex;
  }
};
var SnapshotSelection = class extends Selection {
  #snapshot;
  constructor(layer, snapshot) {
    super("Snapshot" /* SNAPSHOT */, layer);
    this.#snapshot = snapshot;
  }
  isEqual(other) {
    return other.typeInternal === "Snapshot" /* SNAPSHOT */ && this.layer().id() === other.layer().id() && this.#snapshot === other.#snapshot;
  }
  snapshot() {
    return this.#snapshot;
  }
};
var LayerViewHost = class {
  #views;
  #selectedObject;
  #hoveredObject;
  #showInternalLayersSetting;
  #snapshotLayers;
  constructor() {
    this.#views = [];
    this.#selectedObject = null;
    this.#hoveredObject = null;
    this.#showInternalLayersSetting = Common.Settings.Settings.instance().createSetting("layers-show-internal-layers", false);
    this.#snapshotLayers = /* @__PURE__ */ new Map();
  }
  registerView(layerView) {
    this.#views.push(layerView);
  }
  setLayerSnapshotMap(snapshotLayers) {
    this.#snapshotLayers = snapshotLayers;
  }
  getLayerSnapshotMap() {
    return this.#snapshotLayers;
  }
  setLayerTree(layerTree) {
    if (!layerTree) {
      return;
    }
    const selectedLayer = this.#selectedObject?.layer();
    if (selectedLayer && !layerTree?.layerById(selectedLayer.id())) {
      this.selectObject(null);
    }
    const hoveredLayer = this.#hoveredObject?.layer();
    if (hoveredLayer && !layerTree?.layerById(hoveredLayer.id())) {
      this.hoverObject(null);
    }
    for (const view of this.#views) {
      view.setLayerTree(layerTree);
    }
  }
  hoverObject(selection) {
    if (Selection.isEqual(this.#hoveredObject, selection)) {
      return;
    }
    this.#hoveredObject = selection;
    const layer = selection?.layer();
    this.#toggleNodeHighlight(layer ? layer.nodeForSelfOrAncestor() : null);
    for (const view of this.#views) {
      view.hoverObject(selection);
    }
  }
  selectObject(selection) {
    if (Selection.isEqual(this.#selectedObject, selection)) {
      return;
    }
    this.#selectedObject = selection;
    for (const view of this.#views) {
      view.selectObject(selection);
    }
  }
  selection() {
    return this.#selectedObject;
  }
  showContextMenu(contextMenu, selection) {
    contextMenu.defaultSection().appendCheckboxItem(
      i18nString(UIStrings.showInternalLayers),
      this.#toggleShowInternalLayers.bind(this),
      {
        checked: this.#showInternalLayersSetting.get(),
        jslogContext: this.#showInternalLayersSetting.name
      }
    );
    const node = selection?.layer()?.nodeForSelfOrAncestor();
    if (node) {
      contextMenu.appendApplicableItems(node);
    }
    void contextMenu.show();
  }
  showInternalLayersSetting() {
    return this.#showInternalLayersSetting;
  }
  #toggleShowInternalLayers() {
    this.#showInternalLayersSetting.set(!this.#showInternalLayersSetting.get());
  }
  #toggleNodeHighlight(node) {
    if (node) {
      node.highlightForTwoSeconds();
      return;
    }
    SDK.OverlayModel.OverlayModel.hideDOMNodeHighlight(SDK.TargetManager.TargetManager.instance());
  }
};

// ../../front_end/panels/layer_viewer/LayerDetailsView.ts
var { html, nothing } = Lit;
var { widget } = UI.Widget;
var UIStrings2 = {
  /**
   * @description Text in layer details view of the Layers panel.
   */
  selectALayerToSeeItsDetails: "Select a layer to see its details",
  /**
   * @description Text in layer details view of the Layers panel if no layer is selected for viewing its content.
   */
  noLayerSelected: "No layer selected",
  /**
   * @description Element text content in layer details view of the Layers panel.
   * @example {Touch event handler} PH1
   * @example {10} PH2
   * @example {10} PH3
   * @example {10} PH4
   * @example {10} PH5
   */
  scrollRectangleDimensions: "{PH1} {PH2} \xD7 {PH3} (at {PH4}, {PH5})",
  /**
   * @description Text in layer details view of the Layers panel. Used to indicate that a particular
   * layer of the website is unnamed (was not given a name/doesn't have one).
   */
  unnamed: "<unnamed>",
  /**
   * @description Text in layer details view of the Layers panel.
   * @example {Nearest layer shifting sticky box} PH1
   * @example {&lt;unnamed&gt;} PH2
   * @example {5} PH3
   */
  stickyAncestorLayersS: "{PH1}: {PH2} ({PH3})",
  /**
   * @description Sticky box rect element text content in layer details view of the Layers panel.
   * @example {10} PH1
   * @example {10} PH2
   * @example {10} PH3
   * @example {10} PH4
   */
  stickyBoxRectangleDimensions: "Sticky box {PH1} \xD7 {PH2} (at {PH3}, {PH4})",
  /**
   * @description Containing block rect element text content in layer details view of the Layers panel.
   * The placeholders are width, height, x position, and y position respectively.
   * @example {10} PH1
   * @example {10} PH2
   * @example {10} PH3
   * @example {10} PH4
   */
  containingBlocRectangleDimensions: "Containing block {PH1} \xD7 {PH2} (at {PH3}, {PH4})",
  /**
   * @description Text in layer details view of the Layers panel. This also means "The nearest sticky
   * box that causes a layer shift".
   */
  nearestLayerShiftingStickyBox: "Nearest layer shifting sticky box",
  /**
   * @description Text in layer details view of the Layers panel. This also means "The nearest block
   * that causes a layer shift".
   */
  nearestLayerShiftingContaining: "Nearest layer shifting containing block",
  /**
   * @description Size cell text content in layer details view of the Layers panel.
   * @example {10} PH1
   * @example {10} PH2
   * @example {10} PH3
   * @example {10} PH4
   */
  updateRectangleDimensions: "{PH1} \xD7 {PH2} (at {PH3}, {PH4})",
  /**
   * @description Text for the size of something.
   */
  size: "Size",
  /**
   * @description Text in layer details view of the Layers panel.
   */
  compositingReasons: "Compositing reasons",
  /**
   * @description Text in layer details view of the Layers panel.
   */
  memoryEstimate: "Memory estimate",
  /**
   * @description Text in layer details view of the Layers panel.
   */
  paintCount: "Paint count",
  /**
   * @description Text in layer details view of the Layers panel.
   */
  slowScrollRegions: "Slow scroll regions",
  /**
   * @description Text in layer details view of the Layers panel.
   */
  stickyPositionConstraint: "Sticky position constraint",
  /**
   * @description Label for button to open the paint profiler in the layer details view of the Layers panel.
   */
  paintProfiler: "Paint profiler",
  /**
   * @description Text in layer details view of the Layers panel.
   */
  nonFastScrollable: "Non fast scrollable",
  /**
   * @description Text in layer details view of the Layers panel.
   */
  touchEventHandler: "Touch event handler",
  /**
   * @description Text in layer details view of the Layers panel.
   */
  wheelEventHandler: "Wheel event handler",
  /**
   * @description Text in layer details view of the Layers panel. Means that this rectangle needs to
   * be repainted when the webpage is scrolled. 'repaints' means that the browser engine needs to
   * draw the pixels for this rectangle to the user's monitor again.
   */
  repaintsOnScroll: "Repaints on scroll",
  /**
   * @description Text in layer details view of the Layers panel.
   */
  mainThreadScrollingReason: "Main thread scrolling reason"
};
var str_2 = i18n3.i18n.registerUIStrings("panels/layer_viewer/LayerDetailsView.ts", UIStrings2);
var i18nString2 = i18n3.i18n.getLocalizedString.bind(void 0, str_2);
var i18nLazyString = i18n3.i18n.getLazilyComputedLocalizedString.bind(void 0, str_2);
var DEFAULT_VIEW = (input, _output, target) => {
  const { layer, snapshotSelection, compositingReasons, onScrollRectClick, onPaintProfilerRequested } = input;
  if (!layer) {
    Lit.render(html`
      <style>${layerDetailsView_css_default}</style>
      <div class="layer-details-container">
      <devtools-widget class="learn-more" ${widget(UI.EmptyWidget.EmptyWidget, {
      header: i18nString2(UIStrings2.noLayerSelected),
      text: i18nString2(UIStrings2.selectALayerToSeeItsDetails)
    })}>
      </devtools-widget>
    </div>`, target);
    return;
  }
  const slowScrollRects = layer.scrollRects();
  const stickyPositionConstraint = layer.stickyPositionConstraint();
  const formatStickyAncestorLayer = (title, layer2) => {
    if (!layer2) {
      return "";
    }
    const node = layer2.nodeForSelfOrAncestor();
    const name = node ? node.simpleSelector() : i18nString2(UIStrings2.unnamed);
    return i18nString2(UIStrings2.stickyAncestorLayersS, { PH1: title, PH2: name, PH3: layer2.id() });
  };
  const renderStickyPositionConstraint = (constraint) => {
    if (!constraint) {
      return nothing;
    }
    const stickyBoxRect = constraint.stickyBoxRect();
    const containingBlockRect = constraint.containingBlockRect();
    const nearestLayerShiftingStickyBox = constraint.nearestLayerShiftingStickyBox();
    const nearestLayerShiftingContainingBlock = constraint.nearestLayerShiftingContainingBlock();
    return html`
      <span>${i18nString2(
      UIStrings2.stickyBoxRectangleDimensions,
      { PH1: stickyBoxRect.width, PH2: stickyBoxRect.height, PH3: stickyBoxRect.x, PH4: stickyBoxRect.y }
    )}</span>
      <span>, </span>
      <span>${i18nString2(UIStrings2.containingBlocRectangleDimensions, {
      PH1: containingBlockRect.width,
      PH2: containingBlockRect.height,
      PH3: containingBlockRect.x,
      PH4: containingBlockRect.y
    })}</span>
      ${nearestLayerShiftingStickyBox ? html`, <span>${formatStickyAncestorLayer(
      i18nString2(UIStrings2.nearestLayerShiftingStickyBox),
      nearestLayerShiftingStickyBox
    )}</span>` : nothing}
      ${nearestLayerShiftingContainingBlock ? html`, <span>${formatStickyAncestorLayer(
      i18nString2(UIStrings2.nearestLayerShiftingContaining),
      nearestLayerShiftingContainingBlock
    )}</span>` : nothing}
    `;
  };
  const domNode = layer.nodeForSelfOrAncestor();
  Lit.render(
    html`
    <style>${layerDetailsView_css_default}</style>
    <div class="layer-details-container"
         data-backend-node-id=${domNode ? domNode.backendNodeId() : nothing}
         data-target-id=${domNode ? domNode.domModel().target().id() : nothing}
         jslog=${VisualLogging.section("layer-details")}>
      <table>
        <tbody>
          <tr jslog=${VisualLogging.tableRow("detail-row")}>
            <td>${i18nString2(UIStrings2.size)}</td>
            <td>${i18nString2(
      UIStrings2.updateRectangleDimensions,
      { PH1: layer.width(), PH2: layer.height(), PH3: layer.offsetX(), PH4: layer.offsetY() }
    )}</td>
          </tr>
          <tr jslog=${VisualLogging.tableRow("detail-row")}>
            <td>${i18nString2(UIStrings2.compositingReasons)}</td>
            <td>
              ${!compositingReasons.length ? "n/a" : html`<ul>${compositingReasons.map((reason) => html`<li>${reason}</li>`)}</ul>`}
            </td>
          </tr>
          <tr jslog=${VisualLogging.tableRow("detail-row")}>
            <td>${i18nString2(UIStrings2.memoryEstimate)}</td>
            <td>${i18n3.ByteUtilities.bytesToString(layer.gpuMemoryUsage())}</td>
          </tr>
          <tr jslog=${VisualLogging.tableRow("detail-row")}>
            <td>${i18nString2(UIStrings2.paintCount)}</td>
            <td>${layer.paintCount()}</td>
          </tr>
          <tr jslog=${VisualLogging.tableRow("detail-row")}>
            <td>${i18nString2(UIStrings2.slowScrollRegions)}</td>
            <td>
              ${slowScrollRects.map((scrollRect, index) => html`
                ${index > 0 ? ", " : ""}
                <span class="scroll-rect" @click=${(e) => onScrollRectClick(index, e)}
                      jslog=${VisualLogging.action("layers.select-object").track({ click: true })}>
                  ${i18nString2(UIStrings2.scrollRectangleDimensions, {
      PH1: String(slowScrollRectNames.get(scrollRect.type)?.()),
      PH2: scrollRect.rect.width,
      PH3: scrollRect.rect.height,
      PH4: scrollRect.rect.x,
      PH5: scrollRect.rect.y
    })}
                </span>`)}
            </td>
          </tr>
          <tr jslog=${VisualLogging.tableRow("detail-row")}>
            <td>${i18nString2(UIStrings2.stickyPositionConstraint)}</td>
            <td>${renderStickyPositionConstraint(stickyPositionConstraint)}</td>
          </tr>
        </tbody>
      </table>
      ${snapshotSelection ? html`
      <button class="devtools-link link-margin text-button link-style"
              @click=${onPaintProfilerRequested}
              jslog=${VisualLogging.action("layers.paint-profiler").track({ click: true, keydown: "Enter" })}>
        ${i18nString2(UIStrings2.paintProfiler)}
      </button>` : nothing}
    </div>`,
    target,
    { container: { attributes: { jslog: `${VisualLogging.pane("layers-details")}` } } }
  );
};
var LayerDetailsViewBase = Common2.ObjectWrapper.eventMixin(
  UI.Widget.Widget
);
var LayerDetailsView = class extends LayerDetailsViewBase {
  #layerViewHost;
  #layerSnapshotMap = /* @__PURE__ */ new Map();
  #selection;
  #compositingReasons = [];
  #view;
  constructor(layerViewHost, view = DEFAULT_VIEW) {
    super(layerViewHost instanceof HTMLElement ? layerViewHost : void 0, { useShadowDom: "pure" });
    this.#view = view;
    this.#selection = null;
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
    this.#layerViewHost = layerViewHost;
    if (this.#layerViewHost) {
      this.#layerViewHost.registerView(this);
      this.#layerSnapshotMap = this.#layerViewHost.getLayerSnapshotMap();
      if (this.isShowing()) {
        this.update();
      }
    }
  }
  hoverObject(_selection) {
  }
  selectObject(selection) {
    this.#selection = selection;
    if (this.isShowing()) {
      this.update();
    }
  }
  setLayerTree(_layerTree) {
  }
  wasShown() {
    super.wasShown();
    this.update();
  }
  #onScrollRectClicked(index, event) {
    if (event.which !== 1) {
      return;
    }
    if (!this.#selection) {
      return;
    }
    this.#layerViewHost?.selectObject(new ScrollRectSelection(this.#selection.layer(), index));
  }
  #invokeProfilerLink() {
    if (!this.#selection) {
      return;
    }
    const snapshotSelection = this.#selection.type() === "Snapshot" /* SNAPSHOT */ ? this.#selection : this.#layerSnapshotMap.get(this.#selection.layer());
    if (snapshotSelection) {
      this.dispatchEventToListeners("PaintProfilerRequested" /* PAINT_PROFILER_REQUESTED */, snapshotSelection);
    }
  }
  update() {
    const layer = this.#selection?.layer();
    if (layer) {
      void layer.requestCompositingReasons().then(this.#updateCompositingReasons.bind(this));
    } else {
      this.#compositingReasons = [];
    }
    this.requestUpdate();
  }
  #updateCompositingReasons(compositingReasons) {
    this.#compositingReasons = compositingReasons;
    this.requestUpdate();
  }
  performUpdate() {
    const layer = this.#selection?.layer() || null;
    const snapshotSelection = (this.#selection && this.#selection.type() === "Snapshot" /* SNAPSHOT */ ? this.#selection : layer ? this.#layerSnapshotMap.get(layer) : null) || null;
    this.#view(
      {
        layer,
        snapshotSelection,
        compositingReasons: this.#compositingReasons,
        onScrollRectClick: this.#onScrollRectClicked.bind(this),
        onPaintProfilerRequested: this.#invokeProfilerLink.bind(this)
      },
      void 0,
      this.contentElement
    );
  }
};
var Events = /* @__PURE__ */ ((Events6) => {
  Events6["PAINT_PROFILER_REQUESTED"] = "PaintProfilerRequested";
  return Events6;
})(Events || {});
var slowScrollRectNames = /* @__PURE__ */ new Map([
  [SDK2.LayerTreeBase.Layer.ScrollRectType.NON_FAST_SCROLLABLE, i18nLazyString(UIStrings2.nonFastScrollable)],
  [SDK2.LayerTreeBase.Layer.ScrollRectType.TOUCH_EVENT_HANDLER, i18nLazyString(UIStrings2.touchEventHandler)],
  [SDK2.LayerTreeBase.Layer.ScrollRectType.WHEEL_EVENT_HANDLER, i18nLazyString(UIStrings2.wheelEventHandler)],
  [SDK2.LayerTreeBase.Layer.ScrollRectType.REPAINTS_ON_SCROLL, i18nLazyString(UIStrings2.repaintsOnScroll)],
  [
    SDK2.LayerTreeBase.Layer.ScrollRectType.MAIN_THREAD_SCROLL_REASON,
    i18nLazyString(UIStrings2.mainThreadScrollingReason)
  ]
]);

// ../../front_end/panels/layer_viewer/LayerTreeOutline.ts
var LayerTreeOutline_exports = {};
__export(LayerTreeOutline_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW2,
  Events: () => Events2,
  LayerTreeOutline: () => LayerTreeOutline
});
import * as Common3 from "../../core/common/common.js";
import * as i18n5 from "../../core/i18n/i18n.js";
import * as UI2 from "../../ui/legacy/legacy.js";
import { Directives, html as html2, nothing as nothing2, render as render2 } from "../../ui/lit/lit.js";
import * as VisualLogging2 from "../../ui/visual_logging/visual_logging.js";

// gen/front_end/panels/layer_viewer/layerTreeOutline.css.js
var layerTreeOutline_css_default = `/*
 * Copyright 2025 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  .layer-summary {
    border-top: var(--sys-size-1) solid var(--sys-color-divider);
    justify-content: space-between;
    padding: var(--sys-size-3) var(--sys-size-5);
    flex-shrink: 0;
  }

  .layer-count {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .layer-tree-wrapper {
    height: 100%;
    flex-grow: 1;
  }

  .layer-tree {
    flex-grow: 1;
  }
}

/*# sourceURL=${import.meta.resolve("./layerTreeOutline.css")} */`;

// ../../front_end/panels/layer_viewer/LayerTreeOutline.ts
var UIStrings3 = {
  /**
   * @description A count of the number of rendering layers in layer tree outline of the Layers panel.
   * @example {10} PH1
   */
  layerCount: "{PH1} layers",
  /**
   * @description Label for layers sidebar tree.
   */
  layersTreePane: "Layers tree",
  /**
   * @description Context menu item in the 3D view of the Layers panel.
   */
  showPaintProfiler: "Show paint profiler",
  /**
   * @description Details text content in layer tree outline of the Layers panel.
   * @example {10} PH1
   * @example {10} PH2
   */
  updateChildDimension: " ({PH1} \xD7 {PH2})"
};
var str_3 = i18n5.i18n.registerUIStrings("panels/layer_viewer/LayerTreeOutline.ts", UIStrings3);
var i18nString3 = i18n5.i18n.getLocalizedString.bind(void 0, str_3);
var { ref, repeat } = Directives;
var DEFAULT_VIEW2 = (input, output, target) => {
  const renderNode = (node) => {
    const layer = node.layer;
    const domNode = layer.nodeForSelfOrAncestor();
    const titleText = domNode ? domNode.simpleSelector() : "#" + layer.id();
    const detailsText = i18nString3(UIStrings3.updateChildDimension, { PH1: layer.width(), PH2: layer.height() });
    const isSelected = layer === input.selectedLayer;
    const isHovered = layer === input.hoveredLayer;
    return html2`
      <li role="treeitem"
          data-layer-id=${layer.id()}
          data-backend-node-id=${domNode ? domNode.backendNodeId() : nothing2}
          data-target-id=${domNode ? domNode.domModel().target().id() : nothing2}
          jslog=${VisualLogging2.treeItem("layer-item")}
          class=${isHovered ? "hovered" : ""}
          ?selected=${isSelected}
          aria-expanded=${node.isExpanded ? "true" : "false"}
          @select=${() => input.onSelect(layer)}
          @mouseenter=${() => input.onHover(layer)}
          @mouseleave=${() => input.onHover(null)}>
        <span class="tree-node-title" @contextmenu=${(event) => {
      input.onContextMenu(event, layer);
      event.stopPropagation();
    }}>
          ${titleText} <span class="dimmed">${detailsText}</span>
        </span>
        ${node.children.length > 0 ? html2`<ul role="group">${repeat(node.children, (n) => n.layer.id(), renderNode)}</ul>` : nothing2}
      </li>
    `;
  };
  render2(html2`
    <style>${layerTreeOutline_css_default}</style>
    <div class="vbox layer-tree-wrapper" jslog=${VisualLogging2.pane("layers-tree")}>
      <devtools-tree class="layer-tree overflow-auto"
        @contextmenu=${(event) => input.onContextMenu(event, null)}
        ${ref((el) => {
    if (el) {
      output.focusTree = () => {
        el.focus();
      };
      output.revealLayer = (layer) => {
        const li = el.querySelector(`li[data-layer-id="${layer.id()}"]`);
        if (li) {
          li.removeAttribute("selected");
          li.setAttribute("selected", "");
        }
      };
    }
  })}
        .template=${html2`
          <style>${layerTreeOutline_css_default}</style>
          <ul role="tree" aria-label=${i18nString3(UIStrings3.layersTreePane)}>
            ${input.treeData.map(renderNode)}
          </ul>
        `}>
      </devtools-tree>
      <div class="hbox layer-summary">
        <span class="layer-count">${i18nString3(UIStrings3.layerCount, {
    PH1: input.layerCount
  })}</span>
        <span>${i18n5.ByteUtilities.bytesToString(input.totalLayerMemory)}</span>
      </div>
    </div>
  `, target);
};
var LayerTreeOutlineBase = Common3.ObjectWrapper.eventMixin(
  UI2.Widget.Widget
);
var LayerTreeOutline = class extends LayerTreeOutlineBase {
  #layerViewHost;
  #layerTree;
  #layerSnapshotMap;
  #layerCount = 0;
  #totalLayerMemory = 0;
  #treeData = [];
  #viewOutput = {};
  #view;
  #hoveredLayer = null;
  constructor(layerViewHost, view = DEFAULT_VIEW2) {
    super(layerViewHost instanceof HTMLElement ? layerViewHost : void 0);
    this.#view = view;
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
      this.#layerViewHost?.showInternalLayersSetting().removeChangeListener(this.#update, this);
    }
    this.#layerViewHost = layerViewHost;
    if (this.#layerViewHost) {
      this.#layerViewHost.registerView(this);
      if (this.isShowing()) {
        this.#layerViewHost.showInternalLayersSetting().addChangeListener(this.#update, this);
        this.#update();
      }
    }
  }
  wasShown() {
    super.wasShown();
    this.#layerViewHost?.showInternalLayersSetting().addChangeListener(this.#update, this);
    this.#update();
  }
  willHide() {
    this.#layerViewHost?.showInternalLayersSetting().removeChangeListener(this.#update, this);
    super.willHide();
  }
  performUpdate() {
    this.#view(
      {
        treeData: this.#treeData,
        selectedLayer: this.#layerViewHost?.selection()?.layer() || null,
        hoveredLayer: this.#hoveredLayer,
        layerCount: this.#layerCount,
        totalLayerMemory: this.#totalLayerMemory,
        onSelect: this.#onSelect.bind(this),
        onHover: this.#onHover.bind(this),
        onContextMenu: this.#onContextMenu.bind(this)
      },
      this.#viewOutput,
      this.contentElement
    );
  }
  focus() {
    this.#viewOutput.focusTree?.();
  }
  selectObject(selection) {
    this.hoverObject(null);
    this.requestUpdate();
    if (selection) {
      queueMicrotask(() => {
        this.#viewOutput.revealLayer?.(selection.layer());
      });
    }
  }
  hoverObject(selection) {
    this.#hoveredLayer = selection?.layer() || null;
    this.requestUpdate();
  }
  setLayerTree(layerTree) {
    this.#layerTree = layerTree;
    this.#update();
  }
  #update() {
    let layerCount = 0;
    let totalLayerMemory = 0;
    const showInternalLayers = this.#layerViewHost?.showInternalLayersSetting().get() ?? false;
    let root = null;
    if (this.#layerTree) {
      if (!showInternalLayers) {
        root = this.#layerTree.contentRoot();
      }
      if (!root) {
        root = this.#layerTree.root();
      }
    }
    const childrenMap = /* @__PURE__ */ new Map();
    if (this.#layerTree && root) {
      const buildTree = (layer) => {
        if (!layer.drawsContent() && !showInternalLayers) {
          return;
        }
        layerCount++;
        totalLayerMemory += layer.gpuMemoryUsage();
        if (layer === root) {
          return;
        }
        let parentLayer = layer.parent();
        while (parentLayer && parentLayer !== root && !parentLayer.drawsContent() && !showInternalLayers) {
          parentLayer = parentLayer.parent();
        }
        if (parentLayer) {
          let children = childrenMap.get(parentLayer);
          if (!children) {
            children = [];
            childrenMap.set(parentLayer, children);
          }
          children.push(layer);
        } else {
          console.assert(false, "Internal error: multiple root layers");
        }
      };
      this.#layerTree.forEachLayer(buildTree, root);
    }
    const makeTreeNode = (layer) => {
      const children = childrenMap.get(layer) || [];
      return {
        layer,
        isExpanded: !layer.drawsContent(),
        children: children.map(makeTreeNode)
      };
    };
    this.#treeData = root && (root.drawsContent() || showInternalLayers) ? [makeTreeNode(root)] : [];
    this.#layerCount = layerCount;
    this.#totalLayerMemory = totalLayerMemory;
    this.requestUpdate();
    if (!this.#layerViewHost?.selection() && this.#layerTree && this.#treeData.length > 0) {
      const elementToSelect = this.#layerTree.contentRoot() || this.#layerTree.root();
      if (elementToSelect) {
        this.#layerViewHost?.selectObject(new LayerSelection(elementToSelect));
      }
    }
  }
  #onHover(layer) {
    this.#layerViewHost?.hoverObject(layer ? new LayerSelection(layer) : null);
  }
  #onSelect(layer) {
    if (this.#layerViewHost?.selection()?.layer() === layer) {
      return;
    }
    this.#layerViewHost?.selectObject(new LayerSelection(layer));
  }
  #onContextMenu(event, layer) {
    const selection = layer ? new LayerSelection(layer) : null;
    const contextMenu = new UI2.ContextMenu.ContextMenu(event);
    this.#layerSnapshotMap = this.#layerViewHost?.getLayerSnapshotMap();
    if (layer && this.#layerSnapshotMap?.has(layer) && selection) {
      contextMenu.defaultSection().appendItem(
        i18nString3(UIStrings3.showPaintProfiler),
        () => this.dispatchEventToListeners("PaintProfilerRequested" /* PAINT_PROFILER_REQUESTED */, selection),
        { jslogContext: "layers.paint-profiler" }
      );
    }
    this.#layerViewHost?.showContextMenu(contextMenu, selection);
  }
};
var Events2 = /* @__PURE__ */ ((Events6) => {
  Events6["PAINT_PROFILER_REQUESTED"] = "PaintProfilerRequested";
  return Events6;
})(Events2 || {});

// ../../front_end/panels/layer_viewer/Layers3DView.ts
var Layers3DView_exports = {};
__export(Layers3DView_exports, {
  BorderColor: () => BorderColor,
  BorderWidth: () => BorderWidth,
  ChromeTexture: () => ChromeTexture,
  DEFAULT_VIEW: () => DEFAULT_VIEW4,
  Events: () => Events4,
  FragmentShader: () => FragmentShader,
  HoveredBorderColor: () => HoveredBorderColor,
  HoveredImageMaskColor: () => HoveredImageMaskColor,
  LayerSpacing: () => LayerSpacing,
  LayerTextureManager: () => LayerTextureManager,
  Layers3DView: () => Layers3DView,
  OutlineType: () => OutlineType,
  Rectangle: () => Rectangle,
  ScrollRectBackgroundColor: () => ScrollRectBackgroundColor,
  ScrollRectSpacing: () => ScrollRectSpacing,
  SelectedBorderColor: () => SelectedBorderColor,
  SelectedBorderWidth: () => SelectedBorderWidth,
  Tile: () => Tile,
  VertexShader: () => VertexShader,
  ViewportBorderColor: () => ViewportBorderColor,
  ViewportBorderWidth: () => ViewportBorderWidth
});
import * as Common5 from "../../core/common/common.js";
import * as i18n9 from "../../core/i18n/i18n.js";
import * as Platform2 from "../../core/platform/platform.js";
import * as Geometry from "../../ui/geometry/geometry.js";
import * as uiI18n from "../../ui/i18n/i18n.js";
import { Link } from "../../ui/kit/kit.js";
import * as UI4 from "../../ui/legacy/legacy.js";
import * as Lit2 from "../../ui/lit/lit.js";
import * as SettingsUI from "../../ui/settings/settings.js";
import * as VisualLogging4 from "../../ui/visual_logging/visual_logging.js";

// gen/front_end/panels/layer_viewer/layers3DView.css.js
var layers3DView_css_default = `/*
 * Copyright 2016 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  devtools-toolbar {
    background-color: var(--sys-color-cdt-base-container);
    border-bottom: var(--sys-size-1) solid var(--sys-color-divider);
  }

  canvas {
    flex: 1 1;
  }
}

/*# sourceURL=${import.meta.resolve("./layers3DView.css")} */`;

// ../../front_end/panels/layer_viewer/TransformController.ts
var TransformController_exports = {};
__export(TransformController_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW3,
  Events: () => Events3,
  Modes: () => Modes,
  TransformController: () => TransformController
});
import "../../ui/legacy/legacy.js";
import * as Common4 from "../../core/common/common.js";
import * as i18n7 from "../../core/i18n/i18n.js";
import * as Platform from "../../core/platform/platform.js";
import * as Buttons from "../../ui/components/buttons/buttons.js";
import * as UI3 from "../../ui/legacy/legacy.js";
import { html as html3, nothing as nothing3, render as render3 } from "../../ui/lit/lit.js";
import * as VisualLogging3 from "../../ui/visual_logging/visual_logging.js";
var UIStrings4 = {
  /**
   * @description Tooltip text that appears when hovering over largeicon pan
   * button in transform controller of the Layers panel.
   */
  panModeX: "Pan mode (X)",
  /**
   * @description Tooltip text that appears when hovering over largeicon rotate
   * button in transform controller of the Layers panel.
   */
  rotateModeV: "Rotate mode (V)",
  /**
   * @description Tooltip text that appears when hovering over the largeicon
   * center button in the transform controller of the Layers panel.
   */
  resetTransform: "Reset transform (0)"
};
var str_4 = i18n7.i18n.registerUIStrings("panels/layer_viewer/TransformController.ts", UIStrings4);
var i18nString4 = i18n7.i18n.getLocalizedString.bind(void 0, str_4);
var DEFAULT_VIEW3 = (input, _output, target) => {
  render3(html3`
    ${!input.disableRotate ? html3`
      <devtools-button
          class="toolbar-button"
          title=${i18nString4(UIStrings4.panModeX)}
          jslog=${VisualLogging3.toggle().track({ click: true }).context("layers.3d-pan")}
          .iconName=${"3d-pan"}
          .toggledIconName=${"3d-pan"}
          .toggleType=${Buttons.Button.ToggleType.PRIMARY}
          .toggleOnClick=${false}
          .toggled=${input.mode === "Pan" /* PAN */}
          .variant=${Buttons.Button.Variant.ICON_TOGGLE}
          @click=${() => input.onSetMode("Pan" /* PAN */)}>
      </devtools-button>
      <devtools-button
          class="toolbar-button"
          title=${i18nString4(UIStrings4.rotateModeV)}
          jslog=${VisualLogging3.toggle().track({ click: true }).context("layers.3d-rotate")}
          .iconName=${"3d-rotate"}
          .toggledIconName=${"3d-rotate"}
          .toggleType=${Buttons.Button.ToggleType.PRIMARY}
          .toggleOnClick=${false}
          .toggled=${input.mode === "Rotate" /* ROTATE */}
          .variant=${Buttons.Button.Variant.ICON_TOGGLE}
          @click=${() => input.onSetMode("Rotate" /* ROTATE */)}>
      </devtools-button>
    ` : nothing3}
    <devtools-button
        class="toolbar-button"
        title=${i18nString4(UIStrings4.resetTransform)}
        .iconName=${"3d-center"}
        .jslogContext=${"layers.3d-center"}
        .variant=${Buttons.Button.Variant.TOOLBAR}
        @click=${(event) => {
    event.preventDefault();
    input.onReset();
  }}>
    </devtools-button>
  `, target, {
    container: {
      classes: ["transform-control-panel"],
      attributes: { jslog: `${VisualLogging3.toolbar()}` }
    }
  });
};
var TransformController = class extends Common4.ObjectWrapper.ObjectWrapper {
  #mode = "Pan" /* PAN */;
  #scale;
  #offsetX;
  #offsetY;
  #rotateX;
  #rotateY;
  #oldRotateX;
  #oldRotateY;
  #originX;
  #originY;
  element;
  #minScale;
  #maxScale;
  #disableRotate;
  #controlPanelToolbar = new UI3.Toolbar.Toolbar();
  #view;
  /**
   * @param element The HTML element to apply transformations to.
   * @param disableRotate Optional. If true, pan and rotate will be disabled.
   *     Defaults to false.
   * @param preventDefaultOnMousedown Optional. If true, mousedown events will
   *     be prevented from their default behavior (including focus). Defaults to
   *     true.
   */
  constructor(element, disableRotate, preventDefaultOnMouseDown = true, view = DEFAULT_VIEW3) {
    super();
    this.#view = view;
    this.#disableRotate = Boolean(disableRotate);
    this.#scale = 1;
    this.#offsetX = 0;
    this.#offsetY = 0;
    this.#rotateX = 0;
    this.#rotateY = 0;
    this.#oldRotateX = 0;
    this.#oldRotateY = 0;
    this.#originX = 0;
    this.#originY = 0;
    this.element = element;
    this.#registerShortcuts();
    UI3.UIUtils.installDragHandle(
      element,
      this.#onDragStart.bind(this),
      this.#onDrag.bind(this),
      this.#onDragEnd.bind(this),
      "move",
      null,
      0,
      preventDefaultOnMouseDown
    );
    element.addEventListener("wheel", this.#onMouseWheel.bind(this), false);
    this.#minScale = 0;
    this.#maxScale = Infinity;
    this.#performUpdate();
    this.#reset();
  }
  #performUpdate() {
    this.#view(
      {
        disableRotate: this.#disableRotate,
        mode: this.#mode,
        onSetMode: this.#setMode.bind(this),
        onReset: this.resetAndNotify.bind(this)
      },
      void 0,
      this.#controlPanelToolbar
    );
  }
  toolbar() {
    return this.#controlPanelToolbar;
  }
  #registerShortcuts() {
    const zoomFactor = 1.1;
    UI3.ShortcutRegistry.ShortcutRegistry.instance().addShortcutListener(this.element, {
      "layers.reset-view": async () => {
        this.resetAndNotify();
        return true;
      },
      "layers.pan-mode": async () => {
        this.#setMode("Pan" /* PAN */);
        return true;
      },
      "layers.rotate-mode": async () => {
        this.#setMode("Rotate" /* ROTATE */);
        return true;
      },
      "layers.zoom-in": this.#onKeyboardZoom.bind(this, zoomFactor),
      "layers.zoom-out": this.#onKeyboardZoom.bind(this, 1 / zoomFactor),
      "layers.up": this.#onKeyboardPanOrRotate.bind(this, 0, -1),
      "layers.down": this.#onKeyboardPanOrRotate.bind(this, 0, 1),
      "layers.left": this.#onKeyboardPanOrRotate.bind(this, -1, 0),
      "layers.right": this.#onKeyboardPanOrRotate.bind(this, 1, 0)
    });
  }
  #postChangeEvent() {
    this.dispatchEventToListeners("TransformChanged" /* TRANSFORM_CHANGED */);
  }
  #reset() {
    this.#scale = 1;
    this.#offsetX = 0;
    this.#offsetY = 0;
    this.#rotateX = 0;
    this.#rotateY = 0;
  }
  #setMode(mode) {
    if (this.#mode === mode) {
      return;
    }
    this.#mode = mode;
    this.#performUpdate();
  }
  resetAndNotify(event) {
    this.#reset();
    this.#postChangeEvent();
    if (event) {
      event.preventDefault();
    }
    this.element.focus();
  }
  setScaleConstraints(minScale, maxScale) {
    this.#minScale = minScale;
    this.#maxScale = maxScale;
    this.#scale = Platform.NumberUtilities.clamp(this.#scale, minScale, maxScale);
  }
  clampOffsets(minX, maxX, minY, maxY) {
    this.#offsetX = Platform.NumberUtilities.clamp(this.#offsetX, minX, maxX);
    this.#offsetY = Platform.NumberUtilities.clamp(this.#offsetY, minY, maxY);
  }
  scale() {
    return this.#scale;
  }
  offsetX() {
    return this.#offsetX;
  }
  offsetY() {
    return this.#offsetY;
  }
  rotateX() {
    return this.#rotateX;
  }
  rotateY() {
    return this.#rotateY;
  }
  #onScale(scaleFactor, x, y) {
    scaleFactor = Platform.NumberUtilities.clamp(this.#scale * scaleFactor, this.#minScale, this.#maxScale) / this.#scale;
    this.#scale *= scaleFactor;
    this.#offsetX -= (x - this.#offsetX) * (scaleFactor - 1);
    this.#offsetY -= (y - this.#offsetY) * (scaleFactor - 1);
    this.#postChangeEvent();
  }
  #onPan(offsetX, offsetY) {
    this.#offsetX += offsetX;
    this.#offsetY += offsetY;
    this.#postChangeEvent();
  }
  #onRotate(rotateX, rotateY) {
    this.#rotateX = rotateX;
    this.#rotateY = rotateY;
    this.#postChangeEvent();
  }
  async #onKeyboardZoom(zoomFactor) {
    this.#onScale(zoomFactor, this.element.clientWidth / 2, this.element.clientHeight / 2);
    return true;
  }
  async #onKeyboardPanOrRotate(xMultiplier, yMultiplier) {
    const panStepInPixels = 6;
    const rotateStepInDegrees = 5;
    if (this.#mode === "Rotate" /* ROTATE */) {
      this.#onRotate(
        this.#rotateX + yMultiplier * rotateStepInDegrees,
        this.#rotateY + xMultiplier * rotateStepInDegrees
      );
    } else {
      this.#onPan(xMultiplier * panStepInPixels, yMultiplier * panStepInPixels);
    }
    return true;
  }
  #onMouseWheel(event) {
    const zoomFactor = 1.1;
    const wheelZoomSpeed = 1 / 53;
    const mouseEvent = event;
    const scaleFactor = Math.pow(zoomFactor, -mouseEvent.deltaY * wheelZoomSpeed);
    this.#onScale(
      scaleFactor,
      mouseEvent.clientX - this.element.getBoundingClientRect().left,
      mouseEvent.clientY - this.element.getBoundingClientRect().top
    );
  }
  #onDrag(event) {
    const { clientX, clientY } = event;
    if (this.#mode === "Rotate" /* ROTATE */) {
      this.#onRotate(
        this.#oldRotateX + (this.#originY - clientY) / this.element.clientHeight * 180,
        this.#oldRotateY - (this.#originX - clientX) / this.element.clientWidth * 180
      );
    } else {
      this.#onPan(clientX - this.#originX, clientY - this.#originY);
      this.#originX = clientX;
      this.#originY = clientY;
    }
  }
  #onDragStart(event) {
    this.element.focus();
    this.#originX = event.clientX;
    this.#originY = event.clientY;
    this.#oldRotateX = this.#rotateX;
    this.#oldRotateY = this.#rotateY;
    return true;
  }
  #onDragEnd() {
    this.#originX = 0;
    this.#originY = 0;
    this.#oldRotateX = 0;
    this.#oldRotateY = 0;
  }
};
var Events3 = /* @__PURE__ */ ((Events6) => {
  Events6["TRANSFORM_CHANGED"] = "TransformChanged";
  return Events6;
})(Events3 || {});
var Modes = /* @__PURE__ */ ((Modes2) => {
  Modes2["PAN"] = "Pan";
  Modes2["ROTATE"] = "Rotate";
  return Modes2;
})(Modes || {});

// ../../front_end/panels/layer_viewer/Layers3DView.ts
var { html: html4, render: render4, Directives: { ref: ref2 } } = Lit2;
var { widget: widget2 } = UI4.Widget;
var UIStrings5 = {
  /**
   * @description Text of a DOM element in 3D view of the Layers panel.
   */
  noLayerInformation: "No layers detected yet",
  /**
   * @description Text of a DOM element in 3D view of the Layers panel that explains the panel.
   */
  layerExplanation: "On this page you will be able to view and inspect document layers",
  /**
   * @description Accessibility label for canvas view in Layers panel.
   */
  dLayersView: "3D layers view",
  /**
   * @description Text in 3D view of the Layers panel.
   */
  cantDisplayLayers: "Can\u2019t display layers",
  /**
   * @description Text in 3D view of the Layers panel.
   */
  webglSupportIsDisabledInYour: "WebGL support is disabled in your browser",
  /**
   * @description Text in 3D view of the Layers panel.
   * @example {about:gpu} PH1
   */
  checkSForPossibleReasons: "Check {PH1} for possible reasons",
  /**
   * @description Context menu item in the 3D view of the Layers panel.
   */
  resetView: "Reset view",
  /**
   * @description Context menu item in the 3D view of the Layers panel.
   */
  showPaintProfiler: "Show paint profiler"
};
var str_5 = i18n9.i18n.registerUIStrings("panels/layer_viewer/Layers3DView.ts", UIStrings5);
var i18nString5 = i18n9.i18n.getLocalizedString.bind(void 0, str_5);
var vertexPositionAttributes = /* @__PURE__ */ new WeakMap();
var vertexColorAttributes = /* @__PURE__ */ new WeakMap();
var textureCoordAttributes = /* @__PURE__ */ new WeakMap();
var uniformMatrixLocations = /* @__PURE__ */ new WeakMap();
var uniformSamplerLocations = /* @__PURE__ */ new WeakMap();
var imageForTexture = /* @__PURE__ */ new WeakMap();
var DEFAULT_VIEW4 = (input, output, target) => {
  render4(
    html4`<style>
      ${layers3DView_css_default}
    </style>
    ${input.panelToolbar}
    ${input.error === "missing-root" ? html4`<div>${widget2(UI4.EmptyWidget.EmptyWidget, {
      header: i18nString5(UIStrings5.noLayerInformation),
      text: i18nString5(UIStrings5.layerExplanation)
    })}</div>` : Lit2.nothing}
    ${input.error === "webgl-disabled" ? html4`<div><devtools-widget ${widget2(UI4.EmptyWidget.EmptyWidget, {
      header: i18nString5(UIStrings5.cantDisplayLayers),
      text: i18nString5(UIStrings5.webglSupportIsDisabledInYour)
    })}>
      ${uiI18n.getFormatLocalizedString(
      str_5,
      UIStrings5.checkSForPossibleReasons,
      {
        PH1: Link.create("chrome://gpu", void 0, void 0, "about-gpu", 0, true)
      }
    )}
    </devtools-widget></div>` : Lit2.nothing}
    <canvas
      tabindex="0"
      jslog=${VisualLogging4.canvas("layers").track({
      click: true,
      drag: true
    })}
      aria-label=${i18nString5(UIStrings5.dLayersView)}
      @dblclick=${input.onDoubleClick}
      @mousedown=${input.onMouseDown}
      @mouseup=${input.onMouseUp}
      @mouseleave=${input.onMouseMove}
      @mousemove=${input.onMouseMove}
      @contextmenu=${input.onContextMenu}
      ${ref2((el) => {
      if (!el) {
        return;
      }
      output.canvasElement = el;
    })}></canvas>`,
    target,
    { container: { attributes: { jslog: `${VisualLogging4.pane("layers-3d-view")}` } } }
  );
};
var Layers3DViewBase = Common5.ObjectWrapper.eventMixin(
  UI4.Widget.VBox
);
var Layers3DView = class extends Layers3DViewBase {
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
  constructor(layerViewHost, view = DEFAULT_VIEW4) {
    super(layerViewHost instanceof HTMLElement ? layerViewHost : void 0);
    this.#view = view;
    this.#transformController = new TransformController(
      this.contentElement,
      false,
      false
      /* preventDefaultOnMouseDown */
    );
    this.#transformController.addEventListener("TransformChanged" /* TRANSFORM_CHANGED */, this.updateData, this);
    this.#panelToolbar = this.#transformController.toolbar();
    this.#showPaintsSetting = this.#createVisibilitySetting(
      SettingsUI.LayerViewerSettings.showPaintsSettingDescriptor,
      this.#panelToolbar
    );
    this.#showSlowScrollRectsSetting = this.#createVisibilitySetting(
      SettingsUI.LayerViewerSettings.showSlowScrollRectsSettingDescriptor,
      this.#panelToolbar
    );
    this.#chromeWindowSetting = Common5.Settings.Settings.instance().resolve(SettingsUI.LayerViewerSettings.chromeWindowSettingDescriptor);
    this.performUpdate();
    this.#lastSelection = {};
    this.#layerTree = null;
    this.#updateScheduled = false;
    this.#textureManager = new LayerTextureManager(this.updateData.bind(this));
    this.#chromeTextures = [];
    this.#rects = [];
    this.#snapshotLayers = /* @__PURE__ */ new Map();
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
    this.#view(
      {
        panelToolbar: this.#panelToolbar,
        onDoubleClick: this.#onDoubleClick.bind(this),
        onMouseDown: this.#onMouseDown.bind(this),
        onMouseUp: this.#onMouseUp.bind(this),
        onMouseMove: this.#onMouseMove.bind(this),
        onContextMenu: this.#onContextMenu.bind(this),
        error: this.#error
      },
      output,
      this.contentElement
    );
    if (output.canvasElement) {
      this.#canvasElement = output.canvasElement;
    }
  }
  setLayerTree(layerTree) {
    this.#layerTree = layerTree;
    this.#layerTexture = null;
    this.#oldTextureScale = void 0;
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
    void UI4.UIUtils.loadImage(imageURL).then((image) => {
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
    this.#setOutline("hovered" /* Hovered */, selection);
  }
  selectObject(selection) {
    this.#setOutline("hovered" /* Hovered */, null);
    this.#setOutline("selected" /* Selected */, selection);
  }
  snapshotForSelection(selection) {
    if (selection.type() === "Snapshot" /* SNAPSHOT */) {
      const snapshotWithRect = selection.snapshot();
      snapshotWithRect.snapshot.addReference();
      return Promise.resolve(snapshotWithRect);
    }
    if (selection.layer()) {
      const promise = selection.layer().snapshots()[0];
      if (promise !== void 0) {
        return promise;
      }
    }
    return Promise.resolve(null);
  }
  #initGL(canvas2) {
    const gl = canvas2.getContext("webgl");
    if (!gl) {
      return null;
    }
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.enable(gl.BLEND);
    gl.clearColor(0, 0, 0, 0);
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
    const aVertexPositionAttribute = this.#gl.getAttribLocation(this.#shaderProgram, "aVertexPosition");
    this.#gl.enableVertexAttribArray(aVertexPositionAttribute);
    vertexPositionAttributes.set(this.#shaderProgram, aVertexPositionAttribute);
    const aVertexColorAttribute = this.#gl.getAttribLocation(this.#shaderProgram, "aVertexColor");
    this.#gl.enableVertexAttribArray(aVertexColorAttribute);
    vertexColorAttributes.set(this.#shaderProgram, aVertexColorAttribute);
    const aTextureCoordAttribute = this.#gl.getAttribLocation(this.#shaderProgram, "aTextureCoord");
    this.#gl.enableVertexAttribArray(aTextureCoordAttribute);
    textureCoordAttributes.set(this.#shaderProgram, aTextureCoordAttribute);
    const uMatrixLocation = this.#gl.getUniformLocation(this.#shaderProgram, "uPMatrix");
    uniformMatrixLocations.set(this.#shaderProgram, uMatrixLocation);
    const uSamplerLocation = this.#gl.getUniformLocation(this.#shaderProgram, "uSampler");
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
    this.#transformController.setScaleConstraints(
      minScaleConstraint,
      10 / viewScale
    );
    const scale = this.#transformController.scale();
    const rotateX = this.#transformController.rotateX();
    const rotateY = this.#transformController.rotateY();
    this.#scale = scale * viewScale;
    const textureScale = Platform2.NumberUtilities.clamp(this.#scale, 0.1, 1);
    if (textureScale !== this.#oldTextureScale) {
      this.#oldTextureScale = textureScale;
      this.#textureManager.setScale(textureScale);
      this.dispatchEventToListeners("ScaleChanged" /* SCALE_CHANGED */, textureScale);
    }
    const scaleAndRotationMatrix = new WebKitCSSMatrix().scale(scale, scale, scale).translate(canvasWidth / 2, canvasHeight / 2, 0).rotate(rotateX, rotateY, 0).scale(viewScale, viewScale, viewScale).translate(-baseWidth / 2, -baseHeight / 2, 0);
    let bounds;
    for (let i = 0; i < this.#rects.length; ++i) {
      bounds = Geometry.boundsForTransformedPoints(scaleAndRotationMatrix, this.#rects[i].vertices, bounds);
    }
    if (bounds) {
      this.#transformController.clampOffsets(
        (paddingX - bounds.maxX) / window.devicePixelRatio,
        (canvasWidth - paddingX - bounds.minX) / window.devicePixelRatio,
        (paddingY - bounds.maxY) / window.devicePixelRatio,
        (canvasHeight - paddingY - bounds.minY) / window.devicePixelRatio
      );
    }
    const offsetX = this.#transformController.offsetX() * window.devicePixelRatio;
    const offsetY = this.#transformController.offsetY() * window.devicePixelRatio;
    this.#projectionMatrix = new WebKitCSSMatrix().translate(offsetX, offsetY, 0).multiply(scaleAndRotationMatrix);
    const glProjectionMatrix = new WebKitCSSMatrix().scale(1, -1, -1).translate(-1, -1, 0).scale(2 / this.#canvasElement.width, 2 / this.#canvasElement.height, 1 / 1e6).multiply(this.#projectionMatrix);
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
      m.m44
    ]);
  }
  #initWhiteTexture() {
    if (!this.#gl) {
      return;
    }
    this.#whiteTexture = this.#gl.createTexture();
    this.#gl.bindTexture(this.#gl.TEXTURE_2D, this.#whiteTexture);
    const whitePixel = new Uint8Array([255, 255, 255, 255]);
    this.#gl.texImage2D(
      this.#gl.TEXTURE_2D,
      0,
      this.#gl.RGBA,
      1,
      1,
      0,
      this.#gl.RGBA,
      this.#gl.UNSIGNED_BYTE,
      whitePixel
    );
  }
  #initChromeTextures() {
    const loadChromeTexture = (index, url) => {
      void UI4.UIUtils.loadImage(url).then((image) => {
        this.#chromeTextures[index] = image && LayerTextureManager.createTextureForImage(this.#gl || null, image) || void 0;
      });
    };
    loadChromeTexture(0 /* LEFT */, "Images/chromeLeft.avif");
    loadChromeTexture(1 /* MIDDLE */, "Images/chromeMiddle.avif");
    loadChromeTexture(2 /* RIGHT */, "Images/chromeRight.avif");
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
    this.#depthByLayerId = /* @__PURE__ */ new Map();
    let depth = 0;
    const showInternalLayers = this.#layerViewHost?.showInternalLayersSetting().get() ?? false;
    if (!this.#layerTree) {
      return;
    }
    const root = showInternalLayers ? this.#layerTree.root() : this.#layerTree.contentRoot() || this.#layerTree.root();
    if (!root) {
      return;
    }
    const queue = [root];
    this.#depthByLayerId.set(root.id(), 0);
    this.#visibleLayers = /* @__PURE__ */ new Set();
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
    const isSelected = Selection.isEqual(this.#lastSelection["selected" /* Selected */], selection);
    const isHovered = Selection.isEqual(this.#lastSelection["hovered" /* Hovered */], selection);
    if (isSelected) {
      rect.borderColor = SelectedBorderColor;
    } else if (isHovered) {
      rect.borderColor = HoveredBorderColor;
      const fillColor = rect.fillColor || [255, 255, 255, 1];
      const maskColor = HoveredImageMaskColor;
      rect.fillColor = [
        fillColor[0] * maskColor[0] / 255,
        fillColor[1] * maskColor[1] / 255,
        fillColor[2] * maskColor[2] / 255,
        fillColor[3] * maskColor[3]
      ];
    } else {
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
    } else if (this.#showPaintsSetting.get() && this.#layerTree) {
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
    if (typeof vertexPositionAttribute !== "undefined") {
      this.#setVertexAttribute(vertexPositionAttribute, vertices, 3);
    }
    if (typeof textureCoordAttribute !== "undefined") {
      this.#setVertexAttribute(textureCoordAttribute, [0, 1, 1, 1, 1, 0, 0, 0], 2);
    }
    if (typeof vertexColorAttribute !== "undefined") {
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
    } else if (this.#whiteTexture) {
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
    const drawChrome = this.#chromeWindowSetting.get() && this.#chromeTextures.length >= 3 && this.#chromeTextures.indexOf(void 0) < 0;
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
        const width = i === 1 /* MIDDLE */ ? middleFragmentWidth : image.naturalWidth;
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
      this.#drawTexture(vertices, rect.texture, rect.fillColor || void 0);
    } else if (rect.fillColor) {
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
      this.#error = "missing-root";
      this.performUpdate();
      return;
    }
    const gl = this.#initGLIfNecessary();
    if (!gl) {
      this.#error = "webgl-disabled";
      this.performUpdate();
      return;
    }
    this.#error = void 0;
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
      if (t !== void 0 && t < closestIntersectionPoint) {
        closestIntersectionPoint = t;
        closestObject = rect.relatedObject;
      }
    }
    this.#rects.forEach(checkIntersection);
    return closestObject;
  }
  #createVisibilitySetting(descriptor, toolbar2) {
    const setting = Common5.Settings.Settings.instance().resolve(descriptor);
    toolbar2.appendToolbarItem(new UI4.Toolbar.ToolbarSettingCheckbox(setting));
    return setting;
  }
  #onContextMenu(event) {
    const contextMenu = new UI4.ContextMenu.ContextMenu(event);
    contextMenu.defaultSection().appendItem(
      i18nString5(UIStrings5.resetView),
      () => this.#transformController.resetAndNotify(),
      {
        jslogContext: "layers.3d-center"
      }
    );
    const selection = this.#selectionFromEventPoint(event);
    if (selection && selection.type() === "Snapshot" /* SNAPSHOT */) {
      contextMenu.defaultSection().appendItem(
        i18nString5(UIStrings5.showPaintProfiler),
        () => this.dispatchEventToListeners("PaintProfilerRequested" /* PAINT_PROFILER_REQUESTED */, selection),
        {
          jslogContext: "layers.paint-profiler"
        }
      );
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
    if (this.#mouseDownX && Math.abs(mouseEvent.clientX - this.#mouseDownX) < maxDistanceInPixels && Math.abs(mouseEvent.clientY - (this.#mouseDownY || 0)) < maxDistanceInPixels) {
      this.#canvasElement.focus();
      this.#layerViewHost?.selectObject(this.#selectionFromEventPoint(event));
    }
    this.#mouseDownX = void 0;
    this.#mouseDownY = void 0;
  }
  #onDoubleClick(event) {
    const selection = this.#selectionFromEventPoint(event);
    if (selection && (selection.type() === "Snapshot" /* SNAPSHOT */ || selection.layer())) {
      this.dispatchEventToListeners("PaintProfilerRequested" /* PAINT_PROFILER_REQUESTED */, selection);
    }
    event.stopPropagation();
  }
  #updatePaints() {
    if (this.#showPaintsSetting.get()) {
      this.#textureManager.setLayerTree(this.#layerTree);
    } else {
      this.#textureManager.reset();
    }
    this.updateData();
  }
};
var OutlineType = /* @__PURE__ */ ((OutlineType2) => {
  OutlineType2["Hovered"] = "hovered";
  OutlineType2["Selected"] = "selected";
  return OutlineType2;
})(OutlineType || {});
var Events4 = /* @__PURE__ */ ((Events6) => {
  Events6["PAINT_PROFILER_REQUESTED"] = "PaintProfilerRequested";
  Events6["SCALE_CHANGED"] = "ScaleChanged";
  return Events6;
})(Events4 || {});
var ChromeTexture = /* @__PURE__ */ ((ChromeTexture2) => {
  ChromeTexture2[ChromeTexture2["LEFT"] = 0] = "LEFT";
  ChromeTexture2[ChromeTexture2["MIDDLE"] = 1] = "MIDDLE";
  ChromeTexture2[ChromeTexture2["RIGHT"] = 2] = "RIGHT";
  return ChromeTexture2;
})(ChromeTexture || {});
var FragmentShader = "precision mediump float;\nvarying vec4 vColor;\nvarying vec2 vTextureCoord;\nuniform sampler2D uSampler;\nvoid main(void)\n{\n    gl_FragColor = texture2D(uSampler, vec2(vTextureCoord.s, vTextureCoord.t)) * vColor;\n}";
var VertexShader = "attribute vec3 aVertexPosition;\nattribute vec2 aTextureCoord;\nattribute vec4 aVertexColor;\nuniform mat4 uPMatrix;\nvarying vec2 vTextureCoord;\nvarying vec4 vColor;\nvoid main(void)\n{\ngl_Position = uPMatrix * vec4(aVertexPosition, 1.0);\nvColor = aVertexColor;\nvTextureCoord = aTextureCoord;\n}";
var HoveredBorderColor = [0, 0, 255, 1];
var SelectedBorderColor = [0, 255, 0, 1];
var BorderColor = [0, 0, 0, 1];
var ViewportBorderColor = [160, 160, 160, 1];
var ScrollRectBackgroundColor = [178, 100, 100, 0.6];
var HoveredImageMaskColor = [200, 200, 255, 1];
var BorderWidth = 1;
var SelectedBorderWidth = 2;
var ViewportBorderWidth = 3;
var LayerSpacing = 20;
var ScrollRectSpacing = 4;
var LayerTextureManager = class {
  #textureUpdatedCallback;
  #throttler;
  #scale;
  #active;
  #queue;
  #tilesByLayer;
  #gl;
  constructor(textureUpdatedCallback) {
    this.#textureUpdatedCallback = textureUpdatedCallback;
    this.#throttler = new Common5.Throttler.Throttler(0);
    this.#scale = 0;
    this.#active = false;
    this.reset();
  }
  static createTextureForImage(gl, image) {
    if (!gl) {
      throw new Error("WebGLRenderingContext not provided");
    }
    const texture = gl.createTexture();
    if (!texture) {
      throw new Error("Unable to create texture");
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
    this.#tilesByLayer = /* @__PURE__ */ new Map();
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
    const newLayers = /* @__PURE__ */ new Set();
    const oldLayers = Array.from(this.#tilesByLayer.keys());
    if (layerTree) {
      layerTree.forEachLayer((layer) => {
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
        tiles.forEach((tile) => tile.dispose());
      }
      this.#tilesByLayer.delete(layer);
    }
  }
  #setSnapshotsForLayer(layer, snapshots) {
    const oldSnapshotsToTiles = new Map((this.#tilesByLayer.get(layer) || []).map((tile) => [tile.snapshot, tile]));
    const newTiles = [];
    const reusedTiles = [];
    for (const snapshot of snapshots) {
      const oldTile = oldSnapshotsToTiles.get(snapshot.snapshot);
      if (oldTile) {
        reusedTiles.push(oldTile);
        oldSnapshotsToTiles.delete(snapshot.snapshot);
      } else {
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
    return Promise.all(newTiles.map((tile) => tile.update(gl, this.#scale))).then(this.#textureUpdatedCallback);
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
    return Promise.all(layer.snapshots()).then((snapshots) => this.#setSnapshotsForLayer(layer, snapshots.filter((snapshot) => snapshot !== null)));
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
};
var Rectangle = class {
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
    const firstSidePointX = x0 + ratioX * (x1 - x0);
    const firstSidePointY = y0 + ratioX * (y1 - y0);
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
    const rectQuad = this.#calculatePointOnQuad(quad, rx1, ry1).concat(this.#calculatePointOnQuad(quad, rx2, ry1)).concat(this.#calculatePointOnQuad(quad, rx2, ry2)).concat(this.#calculatePointOnQuad(quad, rx1, ry2));
    this.setVertices(rectQuad, z);
  }
  /**
   * Intersects quad with given transform matrix and line l(t) = (x0, y0, t)
   */
  intersectWithLine(matrix, x0, y0) {
    let i;
    const points = [];
    for (i = 0; i < 4; ++i) {
      points[i] = Geometry.multiplyVectorByMatrixAndNormalize(
        new Geometry.Vector(this.vertices[i * 3], this.vertices[i * 3 + 1], this.vertices[i * 3 + 2]),
        matrix
      );
    }
    const normal = Geometry.crossProduct(Geometry.subtract(points[1], points[0]), Geometry.subtract(points[2], points[1]));
    const A = normal.x;
    const B = normal.y;
    const C = normal.z;
    const D = -(A * points[0].x + B * points[0].y + C * points[0].z);
    const t = -(D + A * x0 + B * y0) / C;
    const pt = new Geometry.Vector(x0, y0, t);
    const tVects = points.map(Geometry.subtract.bind(null, pt));
    for (i = 0; i < tVects.length; ++i) {
      const product = Geometry.scalarProduct(normal, Geometry.crossProduct(tVects[i], tVects[(i + 1) % tVects.length]));
      if (product < 0) {
        return void 0;
      }
    }
    return t;
  }
};
var Tile = class {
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
    const image = imageURL ? await UI4.UIUtils.loadImage(imageURL) : null;
    this.texture = image ? LayerTextureManager.createTextureForImage(glContext, image) : null;
  }
};

// ../../front_end/panels/layer_viewer/PaintProfilerView.ts
var PaintProfilerView_exports = {};
__export(PaintProfilerView_exports, {
  COMMAND_LOG_DEFAULT_VIEW: () => COMMAND_LOG_DEFAULT_VIEW,
  Events: () => Events5,
  PaintProfilerCategory: () => PaintProfilerCategory,
  PaintProfilerCommandLogView: () => PaintProfilerCommandLogView,
  PaintProfilerView: () => PaintProfilerView
});
import * as Common6 from "../../core/common/common.js";
import * as i18n11 from "../../core/i18n/i18n.js";
import * as Platform3 from "../../core/platform/platform.js";
import * as PerfUI from "../../ui/legacy/components/perf_ui/perf_ui.js";
import * as UI5 from "../../ui/legacy/legacy.js";
import * as Lit3 from "../../ui/lit/lit.js";

// gen/front_end/panels/layer_viewer/paintProfiler.css.js
var paintProfiler_css_default = `/*
 * Copyright 2016 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  :scope {
    background-color: var(--sys-color-cdt-base-container);
    display: flex;
    flex-direction: row;
  }

  .paint-profiler-canvas-container {
    flex: auto;
    position: relative;
  }

  .paint-profiler-pie-chart {
    /* 56px (--sys-size-17) pie chart SVG + 2 * 2px (--sys-size-2) padding. */
    width: calc(var(--sys-size-17) + 2 * var(--sys-size-2)) !important; /* stylelint-disable-line declaration-no-important */
    height: calc(var(--sys-size-17) + 2 * var(--sys-size-2)) !important; /* stylelint-disable-line declaration-no-important */
    padding: var(--sys-size-2);
    overflow: hidden;
    font-size: var(--sys-typescale-body5-size);
  }

  .paint-profiler-canvas-container canvas {
    z-index: 200;
    background-color: var(--sys-color-cdt-base-container);
    opacity: 95%;
    height: 100%;
    width: 100%;
  }

  .paint-profiler-canvas-container .overview-grid-window-resizer {
    z-index: 2000;
  }
}

/*# sourceURL=${import.meta.resolve("./paintProfiler.css")} */`;

// ../../front_end/panels/layer_viewer/PaintProfilerView.ts
var { html: html5, render: render5, nothing: nothing5 } = Lit3;
var { ref: ref3 } = Lit3.Directives;
var UIStrings6 = {
  /**
   * @description Text to indicate the progress of a profile.
   */
  profiling: "Profiling\u2026",
  /**
   * @description Text in paint profiler view of the Layers panel.
   */
  shapes: "Shapes",
  /**
   * @description Text in paint profiler view of the Layers panel.
   */
  bitmap: "Bitmap",
  /**
   * @description Generic label for any text.
   */
  text: "Text",
  /**
   * @description Text in paint profiler view of the Layers panel.
   */
  misc: "Misc",
  /**
   * @description ARIA label for a pie chart that shows the results of the paint profiler.
   */
  profilingResults: "Profiling results",
  /**
   * @description Label for command log tree in the paint profiler.
   */
  commandLog: "Command log"
};
var str_6 = i18n11.i18n.registerUIStrings("panels/layer_viewer/PaintProfilerView.ts", UIStrings6);
var i18nString6 = i18n11.i18n.getLocalizedString.bind(void 0, str_6);
var categories = null;
var logItemCategoriesMap = null;
function formatPieChartTime(value) {
  return i18n11.TimeUtilities.millisToString(value * 1e3, true);
}
function calculateSelectionWindow(windowLeftRatio, windowRightRatio, canvasWidth, outerBarWidth, innerBarWidth, barPaddingWidth, samplesPerBar, logLength) {
  const screenLeft = windowLeftRatio * canvasWidth;
  const screenRight = windowRightRatio * canvasWidth;
  const barLeft = Math.floor(screenLeft / outerBarWidth);
  const barRight = Math.floor((screenRight + innerBarWidth - barPaddingWidth / 2) / outerBarWidth);
  const stepLeft = Platform3.NumberUtilities.clamp(barLeft * samplesPerBar, 0, logLength - 1);
  const stepRight = Platform3.NumberUtilities.clamp(barRight * samplesPerBar, 0, logLength);
  return { left: stepLeft, right: stepRight };
}
function renderCanvas(canvas2, context, input, samplesPerBar) {
  const profiles = input.profiles;
  const logCategories = input.logCategories;
  if (!profiles || !profiles.length || !logCategories) {
    return;
  }
  let maxBarTime = 0;
  const barTimes = [];
  const barHeightByCategory = [];
  let heightByCategory = {};
  for (let i = 0, lastBarIndex = 0, lastBarTime = 0; i < input.log.length; ) {
    let categoryName = logCategories[i]?.name || "misc";
    const sampleIndex = input.log[i].commandIndex;
    for (let row = 0; row < profiles.length; row++) {
      const sample = profiles[row][sampleIndex];
      lastBarTime += sample;
      heightByCategory[categoryName] = (heightByCategory[categoryName] || 0) + sample;
    }
    ++i;
    if (i - lastBarIndex === samplesPerBar || i === input.log.length) {
      const factor = profiles.length * (i - lastBarIndex);
      lastBarTime /= factor;
      for (categoryName in heightByCategory) {
        heightByCategory[categoryName] /= factor;
      }
      barTimes.push(lastBarTime);
      barHeightByCategory.push(heightByCategory);
      if (lastBarTime > maxBarTime) {
        maxBarTime = lastBarTime;
      }
      lastBarTime = 0;
      heightByCategory = {};
      lastBarIndex = i;
    }
  }
  const paddingHeight = 4 * window.devicePixelRatio;
  const scale = (canvas2.height - paddingHeight - input.minBarHeight) / maxBarTime;
  for (let i = 0; i < barTimes.length; ++i) {
    for (const categoryName in barHeightByCategory[i]) {
      barHeightByCategory[i][categoryName] *= (barTimes[i] * scale + input.minBarHeight) / barTimes[i];
    }
    const categories2 = PaintProfilerView.categories();
    let currentHeight = 0;
    const x = input.barPaddingWidth + i * input.outerBarWidth;
    for (const categoryName in categories2) {
      if (!barHeightByCategory[i][categoryName]) {
        continue;
      }
      currentHeight += barHeightByCategory[i][categoryName];
      const y = canvas2.height - currentHeight;
      context.fillStyle = categories2[categoryName].color;
      context.fillRect(x, y, input.innerBarWidth, barHeightByCategory[i][categoryName]);
    }
  }
}
function calculatePieChartData(input, canvasWidth, samplesPerBar, emptyPieChartData) {
  const profiles = input.profiles;
  const logCategories = input.logCategories;
  if (!profiles || !profiles.length || !logCategories) {
    return emptyPieChartData;
  }
  const { left: stepLeft, right: stepRight } = calculateSelectionWindow(
    input.windowLeftRatio,
    input.windowRightRatio,
    canvasWidth,
    input.outerBarWidth,
    input.innerBarWidth,
    input.barPaddingWidth,
    samplesPerBar,
    input.log.length
  );
  let totalTime = 0;
  const timeByCategory = {};
  for (let i = stepLeft; i < stepRight; ++i) {
    const logEntry = input.log[i];
    const category = PaintProfilerView.categories()[logCategories[i]?.name || "misc"];
    if (!category) {
      continue;
    }
    timeByCategory[category.color] = timeByCategory[category.color] || 0;
    for (let j = 0; j < profiles.length; ++j) {
      const time = profiles[j][logEntry.commandIndex];
      totalTime += time;
      timeByCategory[category.color] += time;
    }
  }
  const slices = [];
  for (const color in timeByCategory) {
    slices.push({ value: timeByCategory[color] / profiles.length, color, title: "" });
  }
  return {
    ...emptyPieChartData,
    total: totalTime / profiles.length,
    slices
  };
}
var DEFAULT_VIEW5 = (input, output, target) => {
  const getTemplate = (pieChartData2) => html5`
    <style>${paintProfiler_css_default}</style>
    <div class="paint-profiler-canvas-container" ${ref3(output.onCanvasContainerCreated)}>
      <canvas class="fill"></canvas>
    </div>
    <div class="empty-state ${input.isProfiling ? "" : "hidden"}">
      ${i18nString6(UIStrings6.profiling)}
    </div>
    <devtools-perf-piechart class="paint-profiler-pie-chart" .data=${pieChartData2}></devtools-perf-piechart>
  `;
  const emptyPieChartData = {
    chartName: i18nString6(UIStrings6.profilingResults),
    size: 56,
    formatter: formatPieChartTime,
    showLegend: false,
    total: 0,
    slices: []
  };
  render5(getTemplate(emptyPieChartData), target);
  const canvasContainer = target.querySelector(".paint-profiler-canvas-container");
  const canvas2 = target.querySelector("canvas");
  if (!canvas2 || !canvasContainer) {
    return;
  }
  const context = canvas2.getContext("2d");
  if (!context) {
    return;
  }
  canvas2.width = canvasContainer.clientWidth * window.devicePixelRatio;
  canvas2.height = canvasContainer.clientHeight * window.devicePixelRatio;
  if (!input.profiles?.length || !input.logCategories) {
    return;
  }
  const maxBars = Math.floor((canvas2.width - 2 * input.barPaddingWidth) / input.outerBarWidth);
  const samplesPerBar = Math.ceil(input.log.length / maxBars);
  renderCanvas(canvas2, context, input, samplesPerBar);
  const pieChartData = calculatePieChartData(input, canvas2.width, samplesPerBar, emptyPieChartData);
  render5(getTemplate(pieChartData), target);
};
var PaintProfilerViewBase = Common6.ObjectWrapper.eventMixin(
  UI5.Widget.Widget
);
var PaintProfilerView = class _PaintProfilerView extends PaintProfilerViewBase {
  #canvasContainer;
  #selectionWindow;
  #innerBarWidth;
  #minBarHeight;
  #barPaddingWidth;
  #outerBarWidth;
  #pendingScale;
  #scale;
  #log;
  #snapshot;
  #logCategories;
  #profiles;
  #updateImageTimer;
  showImageCallback;
  #isProfiling = false;
  #isResizeEnabled = false;
  #view;
  #viewOutput;
  constructor(element, view = DEFAULT_VIEW5) {
    super(element);
    this.#view = view;
    this.#innerBarWidth = 4 * window.devicePixelRatio;
    this.#minBarHeight = window.devicePixelRatio;
    this.#barPaddingWidth = 2 * window.devicePixelRatio;
    this.#outerBarWidth = this.#innerBarWidth + this.#barPaddingWidth;
    this.#pendingScale = 1;
    this.#scale = this.#pendingScale;
    this.#log = [];
    this.#viewOutput = {
      onCanvasContainerCreated: (el) => {
        if (el && !this.#canvasContainer) {
          this.#canvasContainer = el;
          this.#selectionWindow = new PerfUI.OverviewGrid.Window(this.#canvasContainer);
          this.#selectionWindow.addEventListener(
            PerfUI.OverviewGrid.Events.WINDOW_CHANGED,
            this.#onWindowChanged,
            this
          );
          this.#selectionWindow.setResizeEnabled(this.#isResizeEnabled);
        }
      }
    };
    this.#reset();
  }
  set snapshotAndLog(data) {
    const newSnapshot = data ? data.snapshot : null;
    const newLog = data ? data.log : [];
    const newClipRect = data ? data.clipRect || null : null;
    if (this.#snapshot === newSnapshot && this.#log === newLog) {
      return;
    }
    void this.setSnapshotAndLog(newSnapshot, newLog, newClipRect);
  }
  get snapshoAndLog() {
    return { snapshot: this.#snapshot, log: this.#log };
  }
  static categories() {
    if (!categories) {
      categories = {
        shapes: new PaintProfilerCategory("shapes", i18nString6(UIStrings6.shapes), "rgb(255, 161, 129)"),
        bitmap: new PaintProfilerCategory("bitmap", i18nString6(UIStrings6.bitmap), "rgb(136, 196, 255)"),
        text: new PaintProfilerCategory("text", i18nString6(UIStrings6.text), "rgb(180, 255, 137)"),
        misc: new PaintProfilerCategory("misc", i18nString6(UIStrings6.misc), "rgb(206, 160, 255)")
      };
    }
    return categories;
  }
  static #initLogItemCategories() {
    if (!logItemCategoriesMap) {
      const categories2 = _PaintProfilerView.categories();
      const logItemCategories = {};
      logItemCategories["Clear"] = categories2["misc"];
      logItemCategories["DrawPaint"] = categories2["misc"];
      logItemCategories["DrawData"] = categories2["misc"];
      logItemCategories["SetMatrix"] = categories2["misc"];
      logItemCategories["PushCull"] = categories2["misc"];
      logItemCategories["PopCull"] = categories2["misc"];
      logItemCategories["Translate"] = categories2["misc"];
      logItemCategories["Scale"] = categories2["misc"];
      logItemCategories["Concat"] = categories2["misc"];
      logItemCategories["Restore"] = categories2["misc"];
      logItemCategories["SaveLayer"] = categories2["misc"];
      logItemCategories["Save"] = categories2["misc"];
      logItemCategories["BeginCommentGroup"] = categories2["misc"];
      logItemCategories["AddComment"] = categories2["misc"];
      logItemCategories["EndCommentGroup"] = categories2["misc"];
      logItemCategories["ClipRect"] = categories2["misc"];
      logItemCategories["ClipRRect"] = categories2["misc"];
      logItemCategories["ClipPath"] = categories2["misc"];
      logItemCategories["ClipRegion"] = categories2["misc"];
      logItemCategories["DrawPoints"] = categories2["shapes"];
      logItemCategories["DrawRect"] = categories2["shapes"];
      logItemCategories["DrawOval"] = categories2["shapes"];
      logItemCategories["DrawRRect"] = categories2["shapes"];
      logItemCategories["DrawPath"] = categories2["shapes"];
      logItemCategories["DrawVertices"] = categories2["shapes"];
      logItemCategories["DrawDRRect"] = categories2["shapes"];
      logItemCategories["DrawBitmap"] = categories2["bitmap"];
      logItemCategories["DrawBitmapRectToRect"] = categories2["bitmap"];
      logItemCategories["DrawBitmapMatrix"] = categories2["bitmap"];
      logItemCategories["DrawBitmapNine"] = categories2["bitmap"];
      logItemCategories["DrawSprite"] = categories2["bitmap"];
      logItemCategories["DrawPicture"] = categories2["bitmap"];
      logItemCategories["DrawText"] = categories2["text"];
      logItemCategories["DrawPosText"] = categories2["text"];
      logItemCategories["DrawPosTextH"] = categories2["text"];
      logItemCategories["DrawTextOnPath"] = categories2["text"];
      logItemCategoriesMap = logItemCategories;
    }
    return logItemCategoriesMap;
  }
  static #categoryForLogItem(logItem) {
    const method = Platform3.StringUtilities.toTitleCase(logItem.method);
    const logItemCategories = _PaintProfilerView.#initLogItemCategories();
    let result = logItemCategories[method];
    if (!result) {
      result = _PaintProfilerView.categories()["misc"];
      logItemCategories[method] = result;
    }
    return result;
  }
  wasShown() {
    super.wasShown();
    this.requestUpdate();
  }
  onResize() {
    this.requestUpdate();
  }
  async setSnapshotAndLog(snapshot, log, clipRect) {
    this.#reset();
    this.#snapshot = snapshot;
    if (this.#snapshot) {
      this.#snapshot.addReference();
    }
    this.#log = log;
    this.#logCategories = this.#log.map(_PaintProfilerView.#categoryForLogItem);
    if (!snapshot) {
      this.#isResizeEnabled = false;
      this.#selectionWindow?.setResizeEnabled(false);
      this.requestUpdate();
      return;
    }
    this.#isResizeEnabled = true;
    this.#selectionWindow?.setResizeEnabled(true);
    this.#isProfiling = true;
    this.requestUpdate();
    this.#updateImage();
    const profiles = await snapshot.profile(clipRect);
    this.#isProfiling = false;
    this.#profiles = profiles;
    this.requestUpdate();
  }
  set scale(scale) {
    const needsUpdate = scale > this.#scale;
    const predictiveGrowthFactor = 2;
    this.#pendingScale = Math.min(1, scale * predictiveGrowthFactor);
    if (needsUpdate && this.#snapshot) {
      this.#updateImage();
    }
  }
  get scale() {
    return this.#scale;
  }
  performUpdate() {
    const input = {
      isProfiling: this.#isProfiling,
      log: this.#log,
      profiles: this.#profiles,
      logCategories: this.#logCategories,
      innerBarWidth: this.#innerBarWidth,
      minBarHeight: this.#minBarHeight,
      barPaddingWidth: this.#barPaddingWidth,
      outerBarWidth: this.#outerBarWidth,
      windowLeftRatio: this.#selectionWindow?.windowLeftRatio || 0,
      windowRightRatio: this.#selectionWindow?.windowRightRatio || 0
    };
    this.#view(input, this.#viewOutput, this.contentElement);
  }
  #onWindowChanged() {
    this.dispatchEventToListeners("WindowChanged" /* WINDOW_CHANGED */, this.selectionWindow());
    this.requestUpdate();
    if (this.#updateImageTimer) {
      return;
    }
    this.#updateImageTimer = window.setTimeout(this.#updateImage.bind(this), 100);
  }
  selectionWindow() {
    if (!this.#log || !this.#canvasContainer || !this.#selectionWindow) {
      return null;
    }
    const canvasWidth = this.#canvasContainer.clientWidth * window.devicePixelRatio;
    const maxBars = Math.floor((canvasWidth - 2 * this.#barPaddingWidth) / this.#outerBarWidth);
    const samplesPerBar = Math.ceil(this.#log.length / maxBars);
    return calculateSelectionWindow(
      this.#selectionWindow.windowLeftRatio || 0,
      this.#selectionWindow.windowRightRatio || 0,
      canvasWidth,
      this.#outerBarWidth,
      this.#innerBarWidth,
      this.#barPaddingWidth,
      samplesPerBar,
      this.#log.length
    );
  }
  #updateImage() {
    this.#updateImageTimer = void 0;
    let left;
    let right;
    const window2 = this.selectionWindow();
    if (this.#profiles?.length && window2) {
      left = this.#log[window2.left].commandIndex;
      right = this.#log[window2.right - 1].commandIndex;
    }
    const scale = this.#pendingScale;
    if (!this.#snapshot) {
      return;
    }
    void this.#snapshot.replay(scale, left, right).then((image) => {
      if (!image) {
        return;
      }
      this.#scale = scale;
      this.showImageCallback?.(image);
    });
  }
  #reset() {
    if (this.#snapshot) {
      this.#snapshot.release();
    }
    this.#snapshot = null;
    this.#profiles = null;
    this.#selectionWindow?.reset();
    this.#selectionWindow?.setResizeEnabled(false);
    this.#isResizeEnabled = false;
    this.#isProfiling = false;
  }
};
var Events5 = /* @__PURE__ */ ((Events6) => {
  Events6["WINDOW_CHANGED"] = "WindowChanged";
  return Events6;
})(Events5 || {});
function paramToString(param, name) {
  if (typeof param !== "object") {
    return typeof param === "string" && param.length > 100 ? name : JSON.stringify(param);
  }
  let str = "";
  let keyCount = 0;
  for (const key in param) {
    const paramKey = param[key];
    if (++keyCount > 4 || typeof paramKey === "object" || typeof paramKey === "string" && paramKey.length > 100) {
      return name;
    }
    if (str) {
      str += ", ";
    }
    str += paramKey;
  }
  return str;
}
function paramsToString(params) {
  let str = "";
  for (const key in params) {
    if (str) {
      str += ", ";
    }
    str += paramToString(params[key], key);
  }
  return str;
}
function renderProperty(name, value) {
  const isObject = value !== null && typeof value === "object";
  return html5`
    <li role="treeitem">
      <span>${name}: </span>${isObject ? html5`
          <ul role="group">
            ${Object.entries(value).map(([key, val]) => renderProperty(key, val))}
          </ul>` : html5`
          <span>${JSON.stringify(value)}</span>`}
    </li>
  `;
}
function renderLogItem(logItem) {
  const hasParams = Boolean(logItem.params && Object.keys(logItem.params).length > 0);
  const titleText = logItem.method + "(" + paramsToString(logItem.params) + ")";
  return html5`
    <li role="treeitem">
      ${titleText}
      ${hasParams ? html5`
        <ul role="group">
          ${Object.entries(logItem.params || {}).map(([key, val]) => renderProperty(key, val))}
        </ul>` : nothing5}
    </li>
  `;
}
var COMMAND_LOG_DEFAULT_VIEW = (input, _output, target) => {
  render5(
    html5`
    <div class="overflow-auto flex-auto vbox">
      <devtools-tree
          autofocus
          aria-label=${i18nString6(UIStrings6.commandLog)}
          .template=${html5`
        <ul role="tree">
          ${input.visibleLogItems.map((item) => renderLogItem(item))}
        </ul>`}>
      </devtools-tree>
    </div>`,
    target
  );
};
var PaintProfilerCommandLogView = class extends UI5.Widget.VBox {
  #log = [];
  #selectionWindow = null;
  #view;
  constructor(element, view = COMMAND_LOG_DEFAULT_VIEW) {
    super(element);
    this.#view = view;
    this.setMinimumSize(100, 25);
  }
  wasShown() {
    super.wasShown();
    this.requestUpdate();
  }
  set commandLog(log) {
    if (this.#log === log) {
      return;
    }
    this.#log = log;
    this.#selectionWindow = { left: 0, right: this.#log.length };
    this.requestUpdate();
  }
  get commandLog() {
    return this.#log;
  }
  set selectionWindow(window2) {
    this.#selectionWindow = window2 ?? { left: 0, right: this.#log.length };
    this.requestUpdate();
  }
  get selectionWindow() {
    return this.#selectionWindow || null;
  }
  performUpdate() {
    const visibleLogItems = this.#selectionWindow && this.#log.length ? this.#log.slice(this.#selectionWindow.left, this.#selectionWindow.right) : [];
    this.#view({ visibleLogItems }, void 0, this.contentElement);
    return Promise.resolve();
  }
};
var PaintProfilerCategory = class {
  name;
  title;
  color;
  constructor(name, title, color) {
    this.name = name;
    this.title = title;
    this.color = color;
  }
};
export {
  LayerDetailsView_exports as LayerDetailsView,
  LayerTreeOutline_exports as LayerTreeOutline,
  LayerViewHost_exports as LayerViewHost,
  Layers3DView_exports as Layers3DView,
  PaintProfilerView_exports as PaintProfilerView,
  TransformController_exports as TransformController
};
//# sourceMappingURL=layer_viewer.js.map

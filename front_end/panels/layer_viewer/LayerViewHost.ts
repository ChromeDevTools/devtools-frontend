// Copyright 2015 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as Common from '../../core/common/common.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as SDK from '../../core/sdk/sdk.js';
import type * as UI from '../../ui/legacy/legacy.js';

const UIStrings = {
  /**
   * @description Text in layer view host of the Layers panel.
   */
  showInternalLayers: 'Show internal layers',
} as const;
const str_ = i18n.i18n.registerUIStrings('panels/layer_viewer/LayerViewHost.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);

export abstract class LayerView {
  abstract hoverObject(selection: Selection|null): void;
  abstract selectObject(selection: Selection|null): void;
  abstract setLayerTree(layerTree: SDK.LayerTreeBase.LayerTreeBase|null): void;
}

export class Selection {
  readonly typeInternal: Type;
  readonly #layer: SDK.LayerTreeBase.Layer;

  constructor(type: Type, layer: SDK.LayerTreeBase.Layer) {
    this.typeInternal = type;
    this.#layer = layer;
  }

  static isEqual(a: Selection|null, b: Selection|null): boolean {
    return a && b ? a.isEqual(b) : a === b;
  }

  type(): Type {
    return this.typeInternal;
  }

  layer(): SDK.LayerTreeBase.Layer {
    return this.#layer;
  }

  isEqual(_other: Selection): boolean {
    return false;
  }
}

export const enum Type {
  LAYER = 'Layer',
  SCROLL_RECT = 'ScrollRect',
  SNAPSHOT = 'Snapshot',
}

export class LayerSelection extends Selection {
  constructor(layer: SDK.LayerTreeBase.Layer) {
    console.assert(Boolean(layer), 'LayerSelection with empty layer');
    super(Type.LAYER, layer);
  }

  override isEqual(other: Selection): boolean {
    return other.typeInternal === Type.LAYER && other.layer().id() === this.layer().id();
  }
}

export class ScrollRectSelection extends Selection {
  scrollRectIndex: number;
  constructor(layer: SDK.LayerTreeBase.Layer, scrollRectIndex: number) {
    super(Type.SCROLL_RECT, layer);
    this.scrollRectIndex = scrollRectIndex;
  }

  override isEqual(other: Selection): boolean {
    return other.typeInternal === Type.SCROLL_RECT && this.layer().id() === other.layer().id() &&
        this.scrollRectIndex === (other as ScrollRectSelection).scrollRectIndex;
  }
}

export class SnapshotSelection extends Selection {
  readonly #snapshot: SDK.PaintProfiler.SnapshotWithRect;
  constructor(layer: SDK.LayerTreeBase.Layer, snapshot: SDK.PaintProfiler.SnapshotWithRect) {
    super(Type.SNAPSHOT, layer);
    this.#snapshot = snapshot;
  }

  override isEqual(other: Selection): boolean {
    return other.typeInternal === Type.SNAPSHOT && this.layer().id() === other.layer().id() &&
        this.#snapshot === (other as SnapshotSelection).#snapshot;
  }

  snapshot(): SDK.PaintProfiler.SnapshotWithRect {
    return this.#snapshot;
  }
}

export class LayerViewHost {
  readonly #views: LayerView[];
  #selectedObject: Selection|null;
  #hoveredObject: Selection|null;
  #showInternalLayersSetting: Common.Settings.Setting<boolean>;
  #snapshotLayers: Map<SDK.LayerTreeBase.Layer, SnapshotSelection>;
  constructor() {
    this.#views = [];
    this.#selectedObject = null;
    this.#hoveredObject = null;
    this.#showInternalLayersSetting =
        Common.Settings.Settings.instance().createSetting('layers-show-internal-layers', false);
    this.#snapshotLayers = new Map();
  }

  registerView(layerView: LayerView): void {
    this.#views.push(layerView);
  }

  setLayerSnapshotMap(snapshotLayers: Map<SDK.LayerTreeBase.Layer, SnapshotSelection>): void {
    this.#snapshotLayers = snapshotLayers;
  }

  getLayerSnapshotMap(): Map<SDK.LayerTreeBase.Layer, SnapshotSelection> {
    return this.#snapshotLayers;
  }

  setLayerTree(layerTree: SDK.LayerTreeBase.LayerTreeBase|null): void {
    if (!layerTree) {
      return;
    }
    const selectedLayer = this.#selectedObject?.layer();
    if (selectedLayer && (!layerTree?.layerById(selectedLayer.id()))) {
      this.selectObject(null);
    }
    const hoveredLayer = this.#hoveredObject?.layer();
    if (hoveredLayer && (!layerTree?.layerById(hoveredLayer.id()))) {
      this.hoverObject(null);
    }
    for (const view of this.#views) {
      view.setLayerTree(layerTree);
    }
  }

  hoverObject(selection: Selection|null): void {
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

  selectObject(selection: Selection|null): void {
    if (Selection.isEqual(this.#selectedObject, selection)) {
      return;
    }
    this.#selectedObject = selection;
    for (const view of this.#views) {
      view.selectObject(selection);
    }
  }

  selection(): Selection|null {
    return this.#selectedObject;
  }

  showContextMenu(contextMenu: UI.ContextMenu.ContextMenu, selection: Selection|null): void {
    contextMenu.defaultSection().appendCheckboxItem(i18nString(UIStrings.showInternalLayers),
                                                    this.#toggleShowInternalLayers.bind(this), {
                                                      checked: this.#showInternalLayersSetting.get(),
                                                      jslogContext: this.#showInternalLayersSetting.name,
                                                    });
    const node = selection?.layer()?.nodeForSelfOrAncestor();
    if (node) {
      contextMenu.appendApplicableItems(node);
    }
    void contextMenu.show();
  }

  showInternalLayersSetting(): Common.Settings.Setting<boolean> {
    return this.#showInternalLayersSetting;
  }

  #toggleShowInternalLayers(): void {
    this.#showInternalLayersSetting.set(!this.#showInternalLayersSetting.get());
  }

  #toggleNodeHighlight(node: SDK.DOMModel.DOMNode|null): void {
    if (node) {
      node.highlightForTwoSeconds();
      return;
    }
    SDK.OverlayModel.OverlayModel.hideDOMNodeHighlight(SDK.TargetManager.TargetManager.instance());
  }
}

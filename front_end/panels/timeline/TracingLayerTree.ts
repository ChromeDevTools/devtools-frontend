// Copyright 2016 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

/* eslint-disable @typescript-eslint/naming-convention */

import * as Common from '../../core/common/common.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as Protocol from '../../generated/protocol.js';
import type * as Trace from '../../models/trace/trace.js';

export class TracingLayerTree extends SDK.LayerTreeBase.LayerTreeBase {
  #tileById = new Map<string, TracingLayerTile>();
  #paintProfilerModel: SDK.PaintProfiler.PaintProfilerModel|null;

  constructor(target: SDK.Target.Target|null) {
    super(target);
    this.#paintProfilerModel = target?.model(SDK.PaintProfiler.PaintProfilerModel) ?? null;
  }

  async setLayers(
      root: TracingLayerPayload|null, layers: TracingLayerPayload[]|null,
      paints: Trace.Types.Events.LegacyLayerPaintEvent[]): Promise<void> {
    const idsToResolve = new Set<Protocol.DOM.BackendNodeId>();
    if (root) {
      // This is a legacy code path for compatibility, as cc is removing
      // layer tree hierarchy, this code will eventually be removed.
      this.#extractNodeIdsToResolve(idsToResolve, {}, root);
    } else if (layers) {
      for (let i = 0; i < layers.length; ++i) {
        this.#extractNodeIdsToResolve(idsToResolve, {}, layers[i]);
      }
    }

    await this.resolveBackendNodeIds(idsToResolve);

    const oldLayersById = this.layersById;
    this.layersById = new Map();
    this.setContentRoot(null);
    if (root) {
      const convertedLayers = this.#setLayers(oldLayersById, root);
      this.setRoot(convertedLayers);
    } else if (layers) {
      const processedLayers = layers.map(this.#setLayers.bind(this, oldLayersById));
      const contentRoot = this.contentRoot();
      if (!contentRoot) {
        throw new Error('Content root is not set.');
      }
      this.setRoot(contentRoot);
      for (let i = 0; i < processedLayers.length; ++i) {
        if (processedLayers[i].id() !== contentRoot.id()) {
          contentRoot.addChild(processedLayers[i]);
        }
      }
    }
    this.#setPaints(paints);
  }

  setTiles(tiles: TracingLayerTile[]): void {
    this.#tileById = new Map();
    for (const tile of tiles) {
      this.#tileById.set(tile.id, tile);
    }
  }

  pictureForRasterTile(tileId: string): Promise<SDK.PaintProfiler.SnapshotWithRect|null> {
    const tile = this.#tileById.get('cc::Tile/' + tileId);
    if (!tile) {
      Common.Console.Console.instance().error(`Tile ${tileId} is missing`);
      return Promise.resolve(null) as Promise<SDK.PaintProfiler.SnapshotWithRect|null>;
    }
    const layer = (this.layerById(tile.layer_id) as TracingLayer | null);
    if (!layer) {
      Common.Console.Console.instance().error(`Layer ${tile.layer_id} for tile ${tileId} is not found`);
      return Promise.resolve(null) as Promise<SDK.PaintProfiler.SnapshotWithRect|null>;
    }
    return layer.pictureForRect(tile.content_rect);
  }

  #setPaints(paints: Trace.Types.Events.LegacyLayerPaintEvent[]): void {
    for (let i = 0; i < paints.length; ++i) {
      const layer = (this.layersById.get(paints[i].layerId()) as TracingLayer | null);
      if (layer) {
        layer.addPaintEvent(paints[i]);
      }
    }
  }

  #setLayers(oldLayersById: Map<string|number, SDK.LayerTreeBase.Layer>, payload: TracingLayerPayload): TracingLayer {
    let layer = (oldLayersById.get(payload.layer_id) as TracingLayer | null);
    if (layer) {
      layer.reset(payload);
    } else {
      layer = new TracingLayer(this.#paintProfilerModel, payload);
    }
    this.layersById.set(payload.layer_id, layer);
    if (payload.owner_node) {
      layer.setNode(this.backendNodeIdToNode().get(payload.owner_node) || null);
    }
    if (!this.contentRoot() && layer.drawsContent()) {
      this.setContentRoot(layer);
    }
    for (let i = 0; payload.children && i < payload.children.length; ++i) {
      layer.addChild(this.#setLayers(oldLayersById, payload.children[i]));
    }
    return layer;
  }

  #extractNodeIdsToResolve(nodeIdsToResolve: Set<Protocol.DOM.BackendNodeId>, seenNodeIds: Object,
                           payload: TracingLayerPayload): void {
    const backendNodeId = payload.owner_node;
    if (backendNodeId && !this.backendNodeIdToNode().has(backendNodeId)) {
      nodeIdsToResolve.add(backendNodeId);
    }
    for (let i = 0; payload.children && i < payload.children.length; ++i) {
      this.#extractNodeIdsToResolve(nodeIdsToResolve, seenNodeIds, payload.children[i]);
    }
  }
}
export class TracingFrameLayerTree {
  readonly #target: SDK.Target.Target|null;
  readonly #snapshot: Trace.Types.Events.LayerTreeHostImplSnapshot;
  readonly #paints: Trace.Types.Events.LegacyLayerPaintEvent[] = [];

  constructor(target: SDK.Target.Target|null, data: Trace.Types.Events.LegacyFrameLayerTreeData) {
    this.#target = target;
    this.#snapshot = data.entry;
    this.#paints = data.paints;
  }

  async layerTreePromise(): Promise<TracingLayerTree|null> {
    const data = this.#snapshot.args.snapshot;
    const viewport = data['device_viewport_size'];
    const tiles = data['active_tiles'];
    const rootLayer = data['active_tree']['root_layer'];
    const layers = data['active_tree']['layers'];
    const layerTree = new TracingLayerTree(this.#target);
    layerTree.setViewportSize(viewport);
    layerTree.setTiles(tiles);
    await layerTree.setLayers(rootLayer, layers, this.#paints || []);
    return layerTree;
  }

  paints(): Trace.Types.Events.LegacyLayerPaintEvent[] {
    return this.#paints;
  }
}

export class TracingLayer implements SDK.LayerTreeBase.Layer {
  #parentLayerId: string|null;
  parentInternal: SDK.LayerTreeBase.Layer|null;
  #layerId: string;
  #node: SDK.DOMModel.DOMNode|null;
  #offsetX: number;
  #offsetY: number;
  #width: number;
  #height: number;
  #children: SDK.LayerTreeBase.Layer[];
  #quad: number[];
  #scrollRects: Protocol.LayerTree.ScrollRect[];
  #gpuMemoryUsage: number;
  #paints: Trace.Types.Events.LegacyLayerPaintEvent[];
  #compositingReasons: string[];
  #compositingReasonIds: string[];
  #drawsContent: boolean;
  #paintProfilerModel: SDK.PaintProfiler.PaintProfilerModel|null;
  constructor(paintProfilerModel: SDK.PaintProfiler.PaintProfilerModel|null, payload: TracingLayerPayload) {
    this.#parentLayerId = null;
    this.parentInternal = null;
    this.#layerId = '';
    this.#node = null;
    this.#offsetX = -1;
    this.#offsetY = -1;
    this.#width = -1;
    this.#height = -1;
    this.#children = [];
    this.#quad = [];
    this.#scrollRects = [];
    this.#gpuMemoryUsage = -1;
    this.#paints = [];
    this.#compositingReasons = [];
    this.#compositingReasonIds = [];
    this.#drawsContent = false;

    this.#paintProfilerModel = paintProfilerModel;
    this.reset(payload);
  }

  reset(payload: TracingLayerPayload): void {
    this.#node = null;
    this.#layerId = String(payload.layer_id);
    this.#offsetX = payload.position[0];
    this.#offsetY = payload.position[1];
    this.#width = payload.bounds.width;
    this.#height = payload.bounds.height;
    this.#children = [];
    this.#parentLayerId = null;
    this.parentInternal = null;
    this.#quad = payload.layer_quad || [];
    this.#createScrollRects(payload);

    this.#compositingReasons = payload.compositing_reasons || [];
    this.#compositingReasonIds = payload.compositing_reason_ids || [];
    this.#drawsContent = Boolean(payload.draws_content);
    this.#gpuMemoryUsage = payload.gpu_memory_usage;
    this.#paints = [];
  }

  id(): string {
    return this.#layerId;
  }

  parentId(): string|null {
    return this.#parentLayerId;
  }

  parent(): SDK.LayerTreeBase.Layer|null {
    return this.parentInternal;
  }

  isRoot(): boolean {
    return !this.parentId();
  }

  children(): SDK.LayerTreeBase.Layer[] {
    return this.#children;
  }

  addChild(childParam: SDK.LayerTreeBase.Layer): void {
    const child = (childParam as TracingLayer);
    if (child.parentInternal) {
      console.assert(false, 'Child already has a parent');
    }
    this.#children.push(child);
    child.parentInternal = this;
    child.#parentLayerId = this.#layerId;
  }

  setNode(node: SDK.DOMModel.DOMNode|null): void {
    this.#node = node;
  }

  node(): SDK.DOMModel.DOMNode|null {
    return this.#node;
  }

  nodeForSelfOrAncestor(): SDK.DOMModel.DOMNode|null {
    let layer: (SDK.LayerTreeBase.Layer|null)|this = this;
    for (; layer; layer = layer.parent()) {
      if (layer.node()) {
        return layer.node();
      }
    }
    return null;
  }

  offsetX(): number {
    return this.#offsetX;
  }

  offsetY(): number {
    return this.#offsetY;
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
    return [0.5, 0.5, 0];
  }

  invisible(): boolean {
    return false;
  }

  paintCount(): number {
    return 0;
  }

  lastPaintRect(): Protocol.DOM.Rect|null {
    return null;
  }

  scrollRects(): Protocol.LayerTree.ScrollRect[] {
    return this.#scrollRects;
  }

  stickyPositionConstraint(): SDK.LayerTreeBase.StickyPositionConstraint|null {
    // TODO(smcgruer): Provide sticky layer information in traces.
    return null;
  }

  gpuMemoryUsage(): number {
    return this.#gpuMemoryUsage;
  }

  snapshots(): Array<Promise<SDK.PaintProfiler.SnapshotWithRect|null>> {
    return this.#paints.map(async paint => {
      if (!this.#paintProfilerModel) {
        return null;
      }

      const snapshot = await getPaintProfilerSnapshot(
          this.#paintProfilerModel,
          paint,
      );
      if (!snapshot) {
        return null;
      }
      const rect = {x: snapshot.rect[0], y: snapshot.rect[1], width: snapshot.rect[2], height: snapshot.rect[3]};
      return {rect, snapshot: snapshot.snapshot};
    });
  }

  async pictureForRect(targetRect: number[]): Promise<SDK.PaintProfiler.SnapshotWithRect|null> {
    return await Promise.all(this.#paints.map(paint => paint.picture())).then(pictures => {
      const filteredPictures = (pictures.filter(picture => picture && rectsOverlap(picture.rect, targetRect)) as Array<{
                                  rect: number[],
                                  serializedPicture: string,
                                }>);

      const fragments = filteredPictures.map(
          picture => ({x: picture.rect[0], y: picture.rect[1], picture: picture.serializedPicture}));

      if (!fragments.length || !this.#paintProfilerModel) {
        return null;
      }
      const x0 = fragments.reduce((min, item) => Math.min(min, item.x), Infinity);
      const y0 = fragments.reduce((min, item) => Math.min(min, item.y), Infinity);
      // Rect is in layer content coordinates, make it relative to picture by offsetting to the top left corner.
      const rect = {x: targetRect[0] - x0, y: targetRect[1] - y0, width: targetRect[2], height: targetRect[3]};
      return this.#paintProfilerModel.loadSnapshotFromFragments(fragments).then(snapshot =>
                                                                                    snapshot ? {rect, snapshot} : null);
    });

    function segmentsOverlap(a1: number, a2: number, b1: number, b2: number): boolean {
      console.assert(a1 <= a2 && b1 <= b2, 'segments should be specified as ordered pairs');
      return a2 > b1 && a1 < b2;
    }

    function rectsOverlap(a: number[], b: number[]): boolean {
      return segmentsOverlap(a[0], a[0] + a[2], b[0], b[0] + b[2]) &&
          segmentsOverlap(a[1], a[1] + a[3], b[1], b[1] + b[3]);
    }
  }

  #scrollRectsFromParams(params: number[], type: Protocol.LayerTree.ScrollRectType): Protocol.LayerTree.ScrollRect {
    return {rect: {x: params[0], y: params[1], width: params[2], height: params[3]}, type};
  }

  #createScrollRects(payload: TracingLayerPayload): void {
    const nonPayloadScrollRects: Protocol.LayerTree.ScrollRect[] = [];
    if (payload.non_fast_scrollable_region) {
      nonPayloadScrollRects.push(this.#scrollRectsFromParams(payload.non_fast_scrollable_region,
                                                             'NonFastScrollable' as Protocol.LayerTree.ScrollRectType));
    }
    if (payload.touch_event_handler_region) {
      nonPayloadScrollRects.push(this.#scrollRectsFromParams(payload.touch_event_handler_region,
                                                             Protocol.LayerTree.ScrollRectType.TouchEventHandler));
    }
    if (payload.wheel_event_handler_region) {
      nonPayloadScrollRects.push(this.#scrollRectsFromParams(payload.wheel_event_handler_region,
                                                             Protocol.LayerTree.ScrollRectType.WheelEventHandler));
    }
    if (payload.scroll_event_handler_region) {
      nonPayloadScrollRects.push(this.#scrollRectsFromParams(payload.scroll_event_handler_region,
                                                             Protocol.LayerTree.ScrollRectType.RepaintsOnScroll));
    }

    // SDK.LayerBaseTree.Layer.ScrollRectType and Protocol.LayerTree.ScrollRectType are the
    // same type, but we need to use the indirection of the nonPayloadScrollRects since
    // the ScrollRectType is defined as a string in SDK.LayerBaseTree.Layer.ScrollRectType.
    this.#scrollRects = nonPayloadScrollRects;
  }

  addPaintEvent(paint: Trace.Types.Events.LegacyLayerPaintEvent): void {
    this.#paints.push(paint);
  }

  requestCompositingReasons(): Promise<string[]> {
    return Promise.resolve(this.#compositingReasons);
  }

  requestCompositingReasonIds(): Promise<string[]> {
    return Promise.resolve(this.#compositingReasonIds);
  }

  drawsContent(): boolean {
    return this.#drawsContent;
  }
}

export interface TracingLayerPayload {
  bounds: {height: number, width: number};
  children: TracingLayerPayload[];
  layer_id: number;
  position: number[];
  scroll_offset: number[];
  layer_quad: number[];
  draws_content: number;
  gpu_memory_usage: number;
  transform: number[];
  owner_node: Protocol.DOM.BackendNodeId;
  compositing_reasons: string[];
  compositing_reason_ids: string[];
  non_fast_scrollable_region: number[];
  touch_event_handler_region: number[];
  wheel_event_handler_region: number[];
  scroll_event_handler_region: number[];
}

export interface TracingLayerTile {
  id: string;
  layer_id: string;
  gpu_memory_usage: number;
  content_rect: number[];
}

async function getPaintProfilerSnapshot(
    paintProfilerModel: SDK.PaintProfiler.PaintProfilerModel,
    paint: Trace.Types.Events.LegacyLayerPaintEvent): Promise<{
  rect: number[],
  snapshot: SDK.PaintProfiler.PaintProfilerSnapshot,
}|null> {
  const picture = paint.picture();
  if (!picture || !paintProfilerModel) {
    return null;
  }
  const snapshot = await paintProfilerModel.loadSnapshot(picture.serializedPicture);
  return snapshot ? {rect: picture.rect, snapshot} : null;
}

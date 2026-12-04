# Layers (`front_end/panels/layers/`)

## Overview

This module owns the Layers panel, reading live compositor layers through the `LayerTree`
protocol domain and linking them to DOM nodes. It drives the 3D view, tree outline, details
pane, and on-demand paint profiler tab. Put reusable layer widgets in `panels/layer_viewer`,
because [panels/timeline](../timeline/README.md) shares them for recorded traces. Base layer
interfaces and paint snapshot wrappers live in [core/sdk](../../core/sdk/README.md), and
panel base classes live in [ui/legacy](../../ui/legacy/README.md).

## Public Interface & Entrypoints

The public barrel is `layers.ts`, with visibility limited to this directory, entrypoints,
and `devtools_panels_visibility` from [visibility.gni](../visibility.gni). `layers-meta.ts`
registers only the closeable `layers` panel view, with no actions, settings, or revealers.

## Local Invariants & Anti-Patterns

### 1. Keep `LayerTreeModel` disabled while `LayersPanel` is hidden

Enabling the `LayerTree` domain causes Chromium to stream compositor tree updates and
paint events over CDP. To avoid that overhead, `LayerTreeModel` registers with
`autostart: false` and leaves the domain disabled in its constructor. `LayersPanel` turns
it on only while visible (`wasShown()` and `targetAdded()` when `this.isShowing()`), and
turns it off on hide or target removal. After a navigation, `onPrimaryPageChanged()`
re-enables the domain only when active.

```ts
// ❌ BAD: enables LayerTree CDP traffic even while LayersPanel is hidden.
this.model.addEventListener(Events.LayerTreeChanged, this.onLayerTreeUpdated, this);
this.model.addEventListener(Events.LayerPainted, this.onLayerPainted, this);
this.model.enable();
```

```ts
// ✅ GOOD: enable the LayerTree domain only when the panel is showing.
this.model.addEventListener(Events.LayerTreeChanged, this.onLayerTreeUpdated, this);
this.model.addEventListener(Events.LayerPainted, this.onLayerPainted, this);
if (this.isShowing()) {
  this.model.enable();
  this.update();
}
```

### 2. Track only the scoped outermost target in `LayersPanel`

`LayersPanel` holds one `LayerTreeModel` at a time. It observes targets with
`{scoped: true}` and skips any target that is not the outermost target. Without both
checks, a prerendered page or an out-of-process child frame can overwrite `this.model`.

```ts
// ❌ BAD: misses scope and outermost-target checks, so a prerender target or
// out-of-process child frame can overwrite this.model.
SDK.TargetManager.TargetManager.instance().observeTargets(this);
// In targetAdded(target):
this.model = target.model(LayerTreeModel);
```

```ts
// ✅ GOOD: follow only the active scoped outermost target.
SDK.TargetManager.TargetManager.instance().observeTargets(this, {scoped: true});
// In targetAdded(target):
if (target !== target.outermostTarget()) {
  return;
}
this.model = target.model(LayerTreeModel);
```

### 3. Reuse `AgentLayer` instances by `layerId` during tree updates

The 3D view caches WebGL tile textures in a map keyed by `Layer` object identity.
`LayersPanel.onLayerPainted()` also matches the selected layer by reference with
`selection.layer() === layer`. When a new layer list arrives, `AgentLayerTree` must reuse
existing `AgentLayer` objects through `reset()` for unchanged IDs. Allocating fresh
objects drops cached textures and breaks selection updates.

```ts
// ❌ BAD: creates a new AgentLayer for every layerId on every tree update.
const layer = new AgentLayer(this.layerTreeModel, layers[i]);
```

```ts
// ✅ GOOD: reuse the existing instance when the layerId is still present.
let layer = oldLayersById.get(layerId) as AgentLayer | undefined;
if (layer) {
  layer.reset(layers[i]);
} else {
  layer = new AgentLayer(this.layerTreeModel, layers[i]);
}
```

### 4. Release `PaintProfilerSnapshot` references on replace and tab close

Each paint snapshot holds memory in the renderer until its reference count reaches zero.
`LayerPaintProfilerView` must call `release()` on the previous `PaintProfilerSnapshot` in
`profile()` and `reset()`. When the `Profiler` tab closes, `LayersPanel.onTabClosed()`
must reset the view and clear the replayed image overlay on the 3D layer.

```ts
// ❌ BAD: leaks the renderer snapshot and leaves a stale overlay on the layer.
if (event.data.tabId === DetailsViewTabs.Profiler) {
  this.layerBeingProfiled = null;
}
```

```ts
// ✅ GOOD: release the snapshot and clear the overlay image.
if (event.data.tabId !== DetailsViewTabs.Profiler || !this.layerBeingProfiled) {
  return;
}
this.paintProfilerView.reset();
this.layers3DView.showImageForLayer(this.layerBeingProfiled, undefined);
this.layerBeingProfiled = null;
```

### 5. Buffer `layerPainted` rects for layers not yet in the tree

`LayerTreeModel.layerTreeChanged()` is throttled and waits for DOM node lookups to finish.
Paint events arrive right away in `layerPainted()`, sometimes before the new layer exists
in `#layerTree`. Keep saving those clip rects in `lastPaintRectByLayerId` so
`innerSetLayers()` applies them once the tree is ready.

```ts
// ❌ BAD: drops the initial paint rect when layerPainted runs before innerSetLayers() finishes.
const layer = layerTree.layerById(layerId) as AgentLayer | null;
if (!layer) {
  return;
}
```

```ts
// ✅ GOOD: buffer the clip rect until innerSetLayers() builds the layer.
const layer = layerTree.layerById(layerId) as AgentLayer | null;
if (!layer) {
  this.lastPaintRectByLayerId ??= new Map();
  this.lastPaintRectByLayerId.set(layerId, clipRect);
  return;
}
```

## Verification

```bash
./dt test front_end/panels/layers
autoninja -C out/Default front_end/panels/layers:unittests
./dt lint front_end/panels/layers
./dt test test/e2e/layers
```

`LayersPanel.update()` writes the main frame URL to the `test-current-url` attribute on
its root element. `test/e2e/layers/layers.test.ts` waits on that attribute, so keep it
intact when changing `LayersPanel`.

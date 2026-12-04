# Layer Viewer (`front_end/panels/layer_viewer/`)

## Overview

This module provides shared widgets for inspecting compositor layers and paint snapshots,
not a standalone panel. The Layers panel and [panels/timeline](../timeline/README.md) embed
them using the abstract layer tree and snapshot types in [core/sdk](../../core/sdk/README.md).
Keep CDP `LayerTree` plumbing in `panels/layers` or `core/sdk`, and trace-backed layer trees
in `panels/timeline`. Setting descriptors live in [ui/settings](../../ui/settings/README.md),
and generic widgets belong in [ui/legacy](../../ui/legacy/README.md).

## Public Interface & Entrypoints

Import the public barrel from `layer_viewer.ts`. Its `:bundle` target is restricted to this
directory, entrypoints, the Layers and Performance panels, and `devtools_panels_visibility`.
The entrypoint-only `layer_viewer-meta.ts` registers no view extension and provides only
`layers.*` keyboard shortcuts and two toolbar setting UI registrations.

## Local Invariants & Anti-Patterns

### 1. Coordinate through `LayerViewHost`, and bind `Layers3DView` before `LayerDetailsView`

Send layer trees, hover, and selection through `LayerViewHost`. It keeps sibling views in
sync, drops stale selections, and updates page highlights. Attach `Layers3DView` before
`LayerDetailsView`. `Layers3DView` replaces the host's snapshot map when bound, while
`LayerDetailsView` caches `getLayerSnapshotMap()` once. Binding `LayerDetailsView` first
leaves it with an empty map and hides its Paint Profiler link for layer selections.

```ts
// ❌ BAD: LayerDetailsView caches an empty map, and sibling views miss setLayerTree().
const detailsView = new LayerViewer.LayerDetailsView.LayerDetailsView(layerViewHost);
const layers3DView = new LayerViewer.Layers3DView.Layers3DView(layerViewHost);
layers3DView.setLayerTree(layerTree);
```

```ts
// ✅ GOOD: attach Layers3DView first, then update all views through the host.
const layers3DView = new LayerViewer.Layers3DView.Layers3DView(layerViewHost);
const detailsView = new LayerViewer.LayerDetailsView.LayerDetailsView(layerViewHost);
layerViewHost.setLayerTree(layerTree);
```

### 2. Balance `PaintProfilerSnapshot` reference counts

`SDK.PaintProfiler.PaintProfilerSnapshot` frees its renderer snapshot over CDP when its
ref count reaches zero. Each `Tile` in `LayerTextureManager` releases its snapshot in
`Tile.dispose()`, so `Layers3DView.snapshotForSelection()` must call `addReference()` for
a `SnapshotSelection`. `PaintProfilerView.setSnapshotAndLog()` adds its own reference and
releases the prior one in `reset()`, so callers must release theirs and clear `snapshotAndLog`.

```ts
// ❌ BAD: hands out the Tile's snapshot without a reference; Tile.dispose() frees it.
if (selection.type() === Type.SNAPSHOT) {
  return Promise.resolve((selection as SnapshotSelection).snapshot());
}
```

```ts
// ✅ GOOD: from Layers3DView.snapshotForSelection().
if (selection.type() === Type.SNAPSHOT) {
  const snapshotWithRect = (selection as SnapshotSelection).snapshot();
  snapshotWithRect.snapshot.addReference();
  return Promise.resolve(snapshotWithRect);
}
```

### 3. Gate snapshot textures on `showPaintsSetting` and redraw through `updateData()`

`Layers3DView` redraws every rectangle per frame, and paint textures capture snapshots in
the renderer. Route redraws through `updateData()`, which skips hidden views and uses a
double `requestAnimationFrame` for GPU backpressure. Keep `LayerTextureManager` suspended
while hidden, feed it a tree only when `showPaintsSetting` is on, and `reset()` it when
off. Keep WebGL metadata in `WeakMap`s so discarded `TimelineLayersView` instances free GPU resources.

```ts
// ❌ BAD: captures snapshots with Paints off and draws without double-rAF backpressure.
setLayerTree(layerTree: SDK.LayerTreeBase.LayerTreeBase|null): void {
  this.layerTree = layerTree;
  this.textureManager.setLayerTree(layerTree);
  this.#redrawCanvas();
}
```

```ts
// ✅ GOOD: from Layers3DView.setLayerTree().
setLayerTree(layerTree: SDK.LayerTreeBase.LayerTreeBase|null): void {
  this.layerTree = layerTree;
  if (this.showPaintsSetting.get()) {
    this.textureManager.setLayerTree(layerTree);
  }
  this.updateData();
}
```

### 4. Register `layers.*` shortcuts in `layer_viewer-meta.ts` without a delegate

The nine `layers.*` actions in `layer_viewer-meta.ts` omit `loadActionDelegate`.
`TransformController.registerShortcuts()` binds those IDs on its element via
`ShortcutRegistry.addShortcutListener()`. That lets `LayersPanel`, `TimelineLayersView`,
and `TimelinePaintImageView` handle shortcuts separately. Keep IDs aligned in both files,
and keep `preventDefaultOnMouseDown` false in `Layers3DView` so clicks focus the canvas.

```ts
// ❌ BAD: in layer_viewer-meta.ts. Makes the shortcut global instead of per-controller.
UI.ActionRegistration.registerActionExtension({
  actionId: 'layers.reset-view',
  category: UI.ActionRegistration.ActionCategory.LAYERS,
  title: i18nLazyString(UIStrings.resetView),
  async loadActionDelegate() { return {handleAction: () => true}; },
  bindings: [{shortcut: '0'}],
});
```

```ts
// ✅ GOOD: keybinding in layer_viewer-meta.ts; handler in TransformController.registerShortcuts().
UI.ShortcutRegistry.ShortcutRegistry.instance().addShortcutListener(this.element, {
  'layers.reset-view': async () => { this.resetAndNotify(); return true; },
});
```

### 5. Reset `PaintProfilerCommandLogView.selectionWindow` to `null` on a new snapshot

Setting `commandLog` resets `#selectionWindow` to the full log, and setting
`selectionWindow` to `null` does the same. Declarative hosts pass both properties on
every render, so reset the stored window to `null` when loading a new snapshot.

```ts
// ❌ BAD: keeps the prior snapshot's window and overwrites the commandLog reset.
commandLogView.commandLog = newLog;
commandLogView.selectionWindow = previousSelectionWindow;
```

```ts
// ✅ GOOD: null resets the visible slice to {left: 0, right: newLog.length}.
commandLogView.commandLog = newLog;
commandLogView.selectionWindow = null;
```

## Verification

```bash
./dt test front_end/panels/layer_viewer
autoninja -C out/Default front_end/panels/layer_viewer:unittests
./dt lint front_end/panels/layer_viewer
```

Tests creating `Layers3DView` or `TransformController` need `setupActionRegistry()`
because `TransformController` binds shortcuts on creation. For shared API changes, also
run unit tests in `front_end/panels/layers` and `front_end/panels/timeline`.

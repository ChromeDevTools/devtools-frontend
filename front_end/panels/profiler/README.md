# Memory panel (`front_end/panels/profiler/`)

## Overview

This module owns the DevTools Memory panel (`heap-profiler`), its profile sidebar, and the
JavaScript VM isolate selector. It captures and inspects heap snapshots, allocation timelines,
allocation sampling profiles, and detached DOM elements, using
[panels/elements](../elements/README.md) to render detached DOM trees.

Snapshot parsing, indexing, and diffing run in `entrypoints/heap_snapshot_worker` behind
`models/heap_snapshot`, while shared profile trees live in `models/cpu_profile`. Keep CDP plumbing
in [core/sdk](../../core/sdk/README.md), file I/O in
[models/bindings](../../models/bindings/README.md), and performance tracing in
[panels/timeline](../timeline/README.md).

## Public Interface & Entrypoints

`profiler.ts` is the public barrel for `:bundle`. `:bundle` pulls in
`../../entrypoints/heap_snapshot_worker:worker_entrypoint` via `data_deps` because
`HeapSnapshotProxy` resolves the worker URL dynamically at runtime. Besides this directory,
entrypoints, and `devtools_panels_visibility`, it is also visible to the timeline panel.
`profiler-meta.ts` is visible to entrypoints only and registers the Memory panel, `profiler.*`
actions, the `RemoteObject` reveal menu, and `profilerMenu` items.

## Local Invariants & Anti-Patterns

### 1. Mirror every `heap_snapshot_worker` status string in `ModuleUIStrings.ts`

`HeapProfileHeader.handleWorkerEvent()` deserializes status updates from
`entrypoints/heap_snapshot_worker` and looks them up in `ModuleUIStrings.UIStrings`. The worker
does not load locale bundles directly. If `HeapSnapshotLoader` or `HeapSnapshot` sends an
unregistered string, `handleWorkerEvent()` throws at runtime. In `HeapSnapshotLoader.#parseArray()`,
updates fire only across chunk boundaries, so small test snapshots can miss an unregistered string.

```ts
// ❌ BAD: sent from HeapSnapshotLoader.ts without adding the string to ModuleUIStrings.ts.
// HeapProfileHeader.handleWorkerEvent() throws "Unable to locate 'Loading scopes…' in UIStrings object".
this.#progress.updateStatus('Loading scopes…');
```

```ts
// ✅ GOOD: register the exact status string in ModuleUIStrings.ts alongside the worker call.
export const UIStrings = {
  loadingScopes: 'Loading scopes…',
  // ...
} as const;
```

### 2. Check both `fromFile()` and `profileBeingRecorded()` before wiring live recording hooks

`ProfileType.loadFromFile()` marks a file-backed profile with both `setFromFile()` and
`setProfileBeingRecorded()` while it loads. Attach live stats listeners and start
`HeapTimelineOverview` only for an active recording. Remove those listeners on both
`PROFILE_COMPLETE` and `REMOVE_PROFILE_HEADER`, because a deleted recording never completes.

```ts
// ❌ BAD: attaches live listeners and starts the animation loop for loaded or old profiles.
if (this.profileType.hasTemporaryView()) {
  this.timelineOverview.start();
  this.profileType.addEventListener(SamplingHeapProfileType.Events.STATS_UPDATE, this.onStatsUpdate, this);
}
```

```ts
// ✅ GOOD: HeapProfileView checks both flags and cleans up on completion or removal.
if (this.profileType.hasTemporaryView() && !this.profileHeader.fromFile() &&
    this.profileType.profileBeingRecorded() === this.profileHeader) {
  this.timelineOverview.start();
  this.profileType.addEventListener(SamplingHeapProfileType.Events.STATS_UPDATE, this.onStatsUpdate, this);
  this.profileType.addEventListener(ProfileEvents.PROFILE_COMPLETE, this.#onProfileComplete, this);
  this.profileType.addEventListener(ProfileEvents.REMOVE_PROFILE_HEADER, this.#onProfileRemoved, this);
}
```

### 3. Mutate `HeapSnapshotViewportDataGrid` through its virtualized tree API

`HeapSnapshotConstructorsDataGrid`, `HeapSnapshotDiffDataGrid`, and `AllocationDataGrid` extend
`HeapSnapshotViewportDataGrid`. The full tree lives in a module-private `adjacencyMap`, while
`DataGridNode.children` holds only the rows in the viewport. Direct edits to `rootNode().children`
vanish on scroll. When revealing a detached node (`node.dataGrid === null`), pass `true` to
`updateVisibleNodes(true)` so the grid mounts it even without scrolling.

```ts
// ❌ BAD: touches only the visible slice and leaves detached nodes unmounted.
grid.rootNode().appendChild(node);
const count = grid.rootNode().children.length;
grid.updateVisibleNodes(false);
```

```ts
// ✅ GOOD: uses the virtualized tree API and forces mounting when revealing a node.
grid.appendNode(grid.rootNode(), node);
const count = grid.topLevelNodes().length;
if (!node.dataGrid) {
  grid.updateVisibleNodes(true);
}
```

### 4. Read the capture target from the `HeapProfilerModel` flavor

`IsolateSelector` lets users pick any JS VM isolate, such as a worker or an out-of-process frame.
It writes that isolate's model to the `SDK.HeapProfilerModel.HeapProfilerModel` context flavor.
Profile types must read that flavor instead of hardcoding `primaryPageTarget()`.

```ts
// ❌ BAD: ignores the VM isolate selected in IsolateSelector.
const heapProfilerModel =
    SDK.TargetManager.TargetManager.instance().primaryPageTarget()?.model(SDK.HeapProfilerModel.HeapProfilerModel);
```

```ts
// ✅ GOOD: profiles whichever isolate IsolateSelector put in the context flavor.
const heapProfilerModel = UI.Context.Context.instance().flavor(SDK.HeapProfilerModel.HeapProfilerModel);
```

### 5. Handle `null` `heapProfilerModel()` for profiles loaded from disk

Loaded `.heapsnapshot`, `.heaptimeline`, and `.heapprofile` files have no live target.
`createProfileLoadedFromFile()` passes `null` as the `HeapProfilerModel` for both
`HeapProfileHeader` and `SamplingHeapProfileHeader`. Guard live-target features such as
`linkifyObject()`, object popovers, and `addInspectedHeapObject()` against `null`.

```ts
// ❌ BAD: throws when inspecting a snapshot loaded from a file.
const debuggerModel = this.profile.heapProfilerModel()!.runtimeModel().debuggerModel();
```

```ts
// ✅ GOOD: exits cleanly when the profile has no live target.
const heapProfilerModel = this.profile.heapProfilerModel();
if (!heapProfilerModel) {
  return null;
}
const debuggerModel = heapProfilerModel.runtimeModel().debuggerModel();
```

## Verification

```bash
./dt test front_end/panels/profiler
autoninja -C out/Default front_end/panels/profiler:unittests
./dt lint front_end/panels/profiler
./dt test test/e2e/memory
```

Unit tests that construct `ProfilesPanel` or `HeapProfilerPanel` must call
`ProfilesPanel.resetRegistryForTest()` in teardown so the static `ProfileTypeRegistry` does not
retain profile types and listeners across tests. They also need the `profiler.*` recording and
toolbar actions plus `components.collect-garbage` registered in `ActionRegistry`.

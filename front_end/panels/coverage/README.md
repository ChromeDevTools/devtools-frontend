# Coverage panel (`front_end/panels/coverage/`)

## Overview

This module owns the Coverage drawer panel, its coverage data model, and per-line
editor decoration lookup. It collects JavaScript and CSS usage ranges, maps them
to source-mapped files, and exports JSON coverage reports. Raw CDP coverage calls
belong in [core/sdk](../../core/sdk/README.md). Workspace files belong in
[models/workspace](../../models/workspace/README.md), location mapping belongs in
[models/bindings](../../models/bindings/README.md), and editor gutter rendering
belongs in [panels/sources](../sources/README.md).

## Public Interface & Entrypoints

The public entrypoint is `coverage.ts` via `:bundle`. Its visibility is limited to
entrypoints, `panels/sources`, `panels/timeline`, and `devtools_panels_visibility`.
Because `coverage.ts` loads UI views and DOM globals, the Node.js `:api_tests`
target depends on `:coverage` and imports `CoverageModel.ts` directly.

## Local Invariants & Anti-Patterns

### 1. Dispatch `DecorationChanged` manually when refreshing an open file

Open editors in Sources redraw coverage gutters only when a file emits a
decoration change event. `CoverageDecorationManager` stores itself (`this`) as the
`'coverage'` decoration data on each `UISourceCode`. Because `setDecorationData()`
ignores a write when the reference is unchanged, `CoverageDecorationManager.update()`
must check whether `this` is already attached and dispatch `DecorationChanged`
itself.

```ts
// ❌ BAD: setDecorationData() sees the same manager reference and skips DecorationChanged.
uiSourceCode.setDecorationData(decoratorType, this);
```

```ts
// ✅ GOOD: CoverageDecorationManager.update() forces a redraw when already attached.
const alreadyDecorated = uiSourceCode.getDecorationData(decoratorType) === this;
uiSourceCode.setDecorationData(decoratorType, this);
if (alreadyDecorated) {
  uiSourceCode.dispatchEventToListeners(Workspace.UISourceCode.Events.DecorationChanged, decoratorType);
}
```

### 2. Dispose the old decoration manager and swap model listeners on target switches

A recording in `CoverageView` can restart on the same target or switch to a new
primary page target during prerender activation. Overwriting `#decorationManager`
without calling `dispose()` leaves the old manager subscribed to
`UISourceCodeAdded` and retains the old model. Route model changes through
`#setModel()` so `SourceMapResolved` stays on one model, and call `dispose()`
before creating a replacement manager.

```ts
// ❌ BAD: leaks SourceMapResolved on the old model and UISourceCodeAdded on the old manager.
this.#model = coverageModel;
this.#model.addEventListener(Events.SourceMapResolved, this.#updateListView, this);
this.#decorationManager = new CoverageDecorationManager(this.#model, workspace, debuggerBinding, cssBinding);
```

```ts
// ✅ GOOD: move listeners in #setModel() and dispose the previous manager first.
this.#setModel(coverageModel);
if (this.#model) {
  this.#decorationManager?.dispose();
  this.#decorationManager = new CoverageDecorationManager(this.#model, workspace, debuggerBinding, cssBinding);
}
```

### 3. Keep `CoverageModel.ts` free of DOM globals and UI imports

`CoverageModel.test.api.ts` runs `CoverageModel.ts` in Node.js without browser
globals or DOM APIs. Because `:coverage` compiles as a UI module, TypeScript and
GN still permit `window` calls and UI imports that fail at runtime in Node.js.
Use `globalThis` timers typed as `ReturnType<typeof setTimeout>` and avoid UI
imports in `CoverageModel.ts`.

```ts
// ❌ BAD: compiles in :coverage, but throws in Node.js where window is undefined.
this.pollTimer = window.setTimeout(() => this.pollLoop(), COVERAGE_POLLING_PERIOD_MS);
```

```ts
// ✅ GOOD: globalThis timers work in both browsers and Node.js API tests.
this.pollTimer = globalThis.setTimeout(() => this.pollLoop(), COVERAGE_POLLING_PERIOD_MS);
```

### 4. Wait for `CoverageUpdated`, not `SizesChanged`, for a full poll

Each poll processes scripts and stylesheets one by one, awaiting source maps on
the first sight of a URL. `URLCoverageInfo.Events.SizesChanged` fires right away
for an existing URL before later entries in the same poll finish their async work.
Wait for `Events.CoverageUpdated`, which fires only after `pollAndCallback()`
finishes the entire batch.

```ts
// ❌ BAD: SizesChanged can resolve before later scripts in the same poll are added.
await Promise.all([
  coverageInfo.once(Coverage.CoverageModel.URLCoverageInfo.Events.SizesChanged),
  clock.tickAsync(200),
]);
```

```ts
// ✅ GOOD: wait for CoverageUpdated so every entry in the poll has been processed.
await Promise.all([
  coverageModel.once(Coverage.CoverageModel.Events.CoverageUpdated),
  clock.tickAsync(200),
]);
```

## Verification

```bash
./dt test front_end/panels/coverage
autoninja -C out/Default front_end/panels/coverage:unittests
./dt test "front_end/panels/coverage/*.test.api.ts"
./dt lint front_end/panels/coverage
./dt test test/e2e/coverage
```

`CoverageModel.test.api.ts` runs in Node.js against pages in
`test/e2e/resources/coverage/`. Changes to `CoverageModel` events also affect
`front_end/panels/sources/CoveragePlugin.test.ts`.

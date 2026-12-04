# Breakpoints (`front_end/models/breakpoints/`)

## Overview

This module manages JavaScript and WebAssembly line and column breakpoints, including conditional
breakpoints and logpoints. It maps workspace positions to backend breakpoints across attached
`DebuggerModel` instances, saves and restores them, queries breakable positions, and spots repeated
pauses.

DOM, XHR, event listener, and CSP breakpoints live in [core/sdk](../../core/sdk/README.md), script
location mapping belongs in [models/bindings](../bindings/README.md), and file bindings belong in
`models/persistence`. Gutter markers, the breakpoints sidebar, and the paused banner live in
[panels/sources](../../panels/sources/README.md).

## Public Interface & Entrypoints

The public entrypoint for this module is `breakpoints.ts`, built by the `:bundle` target. There is
no `-meta.ts` file or `:meta` target.

## Local Invariants & Anti-Patterns

### 1. Translate inline-script coordinates at the `UILocation` boundary

Inline `<script>` tags without a `//# sourceURL=` comment use script-relative coordinates in their
`UISourceCode`. `Breakpoint` and storage keep document coordinates instead. Use
`BreakpointManager.breakpointLocationFromUiLocation()` and
`BreakpointManager.uiLocationFromBreakpointLocation()` to convert between them. Filter restored
entries with `BreakpointManager.isValidPositionInScript()`.

```ts
// ❌ BAD: passes document coordinates where DebuggerWorkspaceBinding expects script-relative ones.
const locations = await this.#debuggerWorkspaceBinding.uiLocationToRawLocations(
    uiSourceCode, this.#breakpoint.lineNumber(), this.#breakpoint.columnNumber());
```

```ts
// ✅ GOOD: translates coordinates for inline scripts first.
const {lineNumber: uiLineNumber, columnNumber: uiColumnNumber} =
    BreakpointManager.uiLocationFromBreakpointLocation(
        uiSourceCode, this.#breakpoint.lineNumber(), this.#breakpoint.columnNumber());
const locations =
    await this.#debuggerWorkspaceBinding.uiLocationToRawLocations(uiSourceCode, uiLineNumber, uiColumnNumber);
```

### 2. Format backend conditions with `Breakpoint.backendCondition()`

Users enter a `UserCondition`, such as `EMPTY_BREAKPOINT_CONDITION` or
`NEVER_PAUSE_HERE_CONDITION`. V8 expects a `SDK.DebuggerModel.BackendCondition`.
`Breakpoint.backendCondition(location)` wraps logpoints in `console.log(...)`, appends the
`//# sourceURL=` tag, and substitutes source-mapped variable names for that raw location. Pass a
`SDK.DebuggerModel.Location` whenever one is resolved; use the parameterless overload only for
the no-script fallback.

```ts
// ❌ BAD: skips logpoint wrapping, sourceURL tagging, and source-map variable substitution.
const condition = this.#breakpoint.condition() as unknown as SDK.DebuggerModel.BackendCondition;
await this.#debuggerModel.setBreakpointByURL(script.sourceURL, loc.lineNumber, loc.columnNumber, condition);
```

```ts
// ✅ GOOD: builds the V8 condition for this specific raw location.
const condition = await this.#breakpoint.backendCondition(loc);
await this.#debuggerModel.setBreakpointByURL(script.sourceURL, loc.lineNumber, loc.columnNumber, condition);
```

### 3. Move and remove breakpoints via `Breakpoint.remove()` and `setBreakpoint()`

A breakpoint's storage key includes `url`, `resourceTypeName`, `lineNumber`, and `columnNumber`.
`Breakpoint.updateState()` throws if `url`, `lineNumber`, or `columnNumber` change. Remove a
breakpoint with `await breakpoint.remove(keepInStorage)`. Do not call
`breakpointManager.removeBreakpoint()`, which skips backend cleanup and events. Pass `false` for
user deletes, moves, and clashes; `Breakpoint` passes `true` on
`DebuggerUpdateResult.ERROR_BACKEND` to keep the entry in storage.

```ts
// ❌ BAD: throws on a location change, or skips backend cleanup and events.
breakpoint.updateState({...breakpoint.storageState, lineNumber: newLine});
breakpointManager.removeBreakpoint(breakpoint, /* removeFromStorage */ true);
```

```ts
// ✅ GOOD: cleans up across targets and storage, then creates the moved breakpoint.
await breakpoint.remove(/* keepInStorage */ false);
await breakpointManager.setBreakpoint(
    uiSourceCode, newLine, columnNumber, condition, enabled, isLogpoint, BreakpointOrigin.USER_ACTION);
```

### 4. Keep `models/persistence` decoupled via `addUpdateBindingsCallback()`

`models/persistence` depends on `models/breakpoints:bundle`, so `:breakpoints` production code must
not import `persistence` (only `:foundation_unittests` does). Instead, `PersistenceImpl` registers
a callback via `addUpdateBindingsCallback()`. `restoreBreakpointsForScript()` awaits those
callbacks during an instrumentation pause. When a binding ends, `copyBreakpoints()` writes only to
storage (without creating a live `Breakpoint`) if `toSourceCode` is detached, so removed files are
not retained.

```ts
// ❌ BAD: in BreakpointManager.ts. Creates a GN cycle with models/persistence.
import * as Persistence from '../persistence/persistence.js';
Persistence.Persistence.PersistenceImpl.instance().refreshAutomapping();
```

```ts
// ✅ GOOD: PersistenceImpl hooks into BreakpointManager via callback.
this.#breakpointManager.addUpdateBindingsCallback(this.#setupBindings.bind(this));
```

### 5. Pass the live `DebuggerPausedDetails` and `null` on resume to `RecurringPauseDetector`

`RecurringPauseDetector.onPaused()` checks object identity against `#lastPausedDetails` so UI
re-renders during one pause do not double-count. It checks identity again after awaiting
`rawLocationToUILocation()` to drop stale results. Call `onPaused(null)` on resume to clear
`#lastPausedDetails` while keeping the count for `RECURRING_PAUSE_WINDOW_MS`.

```ts
// ❌ BAD: skips onPaused(null), so an in-flight lookup can return stale actions after resume.
if (!details) {
  this.#viewInput = null;
  return;
}
const actions = await this.#recurringPauseDetector.onPaused(details);
```

```ts
// ✅ GOOD: always call onPaused(), including with null on resume (as in DebuggerPausedMessage.ts).
const escapeActionsPromise = this.#recurringPauseDetector.onPaused(details);
if (!details) {
  await escapeActionsPromise;
  this.#viewInput = null;
  return;
}
const escapeActions = await escapeActionsPromise;
```

## Verification

```bash
./dt test front_end/models/breakpoints
autoninja -C out/Default front_end/models/breakpoints:foundation_unittests
./dt lint front_end/models/breakpoints
```

`:foundation_unittests` also type-checks without DOM libraries. `BreakpointManager.test.ts` uses
`MockDebuggerBackend` to handle CDP calls. For `INSTRUMENTATION_BREAKPOINTS` tests, enable the
experiment before creating `BreakpointManager`, because `modelAdded()` checks it when attaching to
each `DebuggerModel`.

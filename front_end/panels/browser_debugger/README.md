# Browser debugger panes (`front_end/panels/browser_debugger/`)

## Overview

This module holds the debugger sidebar panes for browser breakpoints. It has the event
listener, CSP violation, XHR/fetch, and DOM breakpoint panes. It also has the "Global
Listeners" pane. The panes show in the Sources sidebar. The DOM breakpoints pane also shows
in the Elements sidebar.

This is a `panels` module. Dependencies go `core -> models -> ui -> panels`. It depends on
`panels/sources` and `panels/event_listeners`, so those modules can't import it. Breakpoint
state, persistence, and CDP calls live in [core/sdk](../../core/sdk/README.md)
(`DOMDebuggerManager`, `DOMDebuggerModel`, `EventBreakpointsManager`). The panes only render
that state and call the SDK. Localized breakpoint names live in
`panels/sources/CategorizedBreakpointL10n.ts`, because the Sources paused message needs them
too. See [panels/sources](../sources/README.md) and [ui/legacy](../../ui/legacy/README.md).

## Public Interface & Entrypoints

| GN target | Entrypoint | Visibility | Purpose |
| :--- | :--- | :--- | :--- |
| `:bundle` | `browser_debugger.ts` | Its own targets, entrypoints, `devtools_panels_visibility` | Public barrel. |
| `:meta` | `browser_debugger-meta.ts` | `"../../entrypoints/*"` | Lazy views, one action, a context menu provider, and context listeners. |
| `:browser_debugger` | — (implementation) | — | `devtools_ui_module` with the pane `.ts` files. |
| `:css_files` | — | — | `generate_css` for the panes' `.css` files. |
| `:unittests` | — | — | Unit tests. |

`browser_debugger.ts` defines the public surface. Files it does not re-export are internal.
`BUILD.gn` has the exact `visibility` lists. `devtools_panels_visibility` comes from
[`../visibility.gni`](../visibility.gni).

Other panels reach these panes through view locations and context types in the meta file,
not through imports. The meta file also registers three Sources navigator views
(`navigator-network`, `navigator-overrides`, `navigator-content-scripts`). A comment there
explains why: the shell app must not own `navigator-network`, or it collides with a view of
the same ID in the Node.js app.

- **Key classes:**
  - `CategorizedBreakpointsSidebarPane` (`CategorizedBreakpointsSidebarPane.ts`): the abstract
    base of the filterable, categorized checkbox tree.
  - `EventListenerBreakpointsSidebarPane` (`EventListenerBreakpointsSidebarPane.ts`): event
    listener breakpoints from both DOM and non-DOM targets.
  - `CSPViolationBreakpointsSidebarPane` (`CSPViolationBreakpointsSidebarPane.ts`): CSP
    violation breakpoints.
  - `DOMBreakpointsSidebarPane` (`DOMBreakpointsSidebarPane.ts`): the DOM breakpoint list.
    `ContextMenuProvider` adds the "Break on" menu to DOM nodes.
  - `XHRBreakpointsSidebarPane` (`XHRBreakpointsSidebarPane.ts`): URL breakpoints for XHR and
    fetch.
  - `ObjectEventListenersSidebarPane` (`ObjectEventListenersSidebarPane.ts`): the Global
    Listeners pane. `ActionDelegate` handles its refresh action.

## Local Invariants & Anti-Patterns

### 1. Change breakpoints through the SDK, not in pane state

The SDK owns the enabled state and sends it to the backend. `DOMEventListenerBreakpoint`
and the non-DOM `EventListenerBreakpoint` send it from `setEnabled()`. A
`CSPViolationBreakpoint` does not. Its pane must call `updateCSPViolationBreakpoints()`
after each change. XHR breakpoints go through `DOMDebuggerManager`, which saves them in the
`xhr-breakpoints` setting. DOM breakpoints go through `DOMDebuggerModel`. The DOM pane
re-renders on its `DOM_BREAKPOINT_TOGGLED` event.

```ts
// ❌ BAD: the checkbox changes, but the backend never breaks on the violation.
protected override onBreakpointChanged(breakpoint: SDK.CategorizedBreakpoint.CategorizedBreakpoint, enabled: boolean):
    void {
  breakpoint.setEnabled(enabled);
  this.requestUpdate();
}
```

```ts
// ✅ GOOD: CSPViolationBreakpointsSidebarPane pushes the enabled set to every target.
protected override onBreakpointChanged(breakpoint: SDK.CategorizedBreakpoint.CategorizedBreakpoint, enabled: boolean):
    void {
  super.onBreakpointChanged(breakpoint, enabled);
  SDK.DOMDebuggerModel.DOMDebuggerManager.instance().updateCSPViolationBreakpoints();
}
```

### 2. Use one instance of the DOM and XHR panes

The meta file gets these two panes through `instance()`. One object serves each view
location and the `UI.Context.registerListener` for `DebuggerPausedDetails`. The DOM pane is
the same widget in the Sources and the Elements sidebars. A second object adds a second set
of SDK listeners, and the paused highlight goes to the wrong object. The other panes are
created in `loadView()`. In tests, pass a view to the constructor. For the XHR pane, call
`removeInstance()` in `afterEach`.

```ts
// ❌ BAD: the Elements sidebar gets its own copy that the paused listener never updates.
async loadView() {
  const BrowserDebugger = await loadBrowserDebuggerModule();
  return new BrowserDebugger.DOMBreakpointsSidebarPane.DOMBreakpointsSidebarPane();
},
```

```ts
// ✅ GOOD
async loadView() {
  const BrowserDebugger = await loadBrowserDebuggerModule();
  return BrowserDebugger.DOMBreakpointsSidebarPane.DOMBreakpointsSidebarPane.instance();
},
```

### 3. Map pause details in `getBreakpointFromPausedDetails()`

On pause, `CategorizedBreakpointsSidebarPane.update()` asks the subclass for the hit
breakpoint. It highlights it and calls `showView()` with the `viewId` from the constructor.
That `viewId` must equal the view `id` in the meta file. Event listener breakpoints come
from two managers. `DOMDebuggerManager` has the DOM events. The injected
`EventBreakpointsManager` has the rest. Check both.

```ts
// ❌ BAD: a pause on a non-DOM event listener is never highlighted.
override getBreakpointFromPausedDetails(details: SDK.DebuggerModel.DebuggerPausedDetails):
    SDK.CategorizedBreakpoint.CategorizedBreakpoint|null {
  const auxData = details.auxData as SDK.DebuggerModel.EventListenerPausedDetailsAuxData | undefined;
  return auxData ? SDK.DOMDebuggerModel.DOMDebuggerManager.instance().resolveEventListenerBreakpoint(auxData) : null;
}
```

```ts
// ✅ GOOD: EventListenerBreakpointsSidebarPane falls back to the injected manager.
if (!auxData) {
  return null;
}
const domBreakpoint =
    auxData && SDK.DOMDebuggerModel.DOMDebuggerManager.instance().resolveEventListenerBreakpoint(auxData);
if (domBreakpoint) {
  return domBreakpoint;
}
return this.#eventBreakpointsManager.resolveEventListenerBreakpoint(auxData);
```

### 4. Global Listeners: keep the flavor and release the object group

The refresh action finds the pane through `context.flavor(ObjectEventListenersSidebarPane)`.
`wasShown()` sets that flavor and `willHide()` clears it. Each `performUpdate()` evaluates
`self` in the `objectGroupName` object group. Release the previous group before you
evaluate again, and in `willHide()`. Otherwise the remote objects leak.

```ts
// ❌ BAD: every refresh keeps another remote window object alive.
const result = await executionContext.evaluateWithSelectedFrameFallback(
    {expression: 'self', objectGroup: objectGroupName, silent: true}, false, false);
```

```ts
// ✅ GOOD: from performUpdate().
if (this.#lastRequestedContext) {
  this.#lastRequestedContext.runtimeModel.releaseObjectGroup(objectGroupName);
  this.#lastRequestedContext = undefined;
}
```

## Verification

```bash
./dt test front_end/panels/browser_debugger
autoninja -C out/Default front_end/panels/browser_debugger:unittests
./dt lint front_end/panels/browser_debugger
```

There is no `test/e2e/browser_debugger` directory. The DOM breakpoint E2E tests are in
`test/e2e/sources/dom-breakpoints.test.ts`.

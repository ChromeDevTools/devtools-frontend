# Event listeners (`front_end/panels/event_listeners/`)

## Overview

This shared view loads DOM and framework event listeners for `RemoteObject` targets, groups them
by type, and supports inspection, filtering, deletion, and toggling passive mode.
[panels/elements](../elements/README.md) embeds `EventListenersView` in its Event Listeners
sidebar, and [panels/browser_debugger](../browser_debugger/README.md) subclasses it for Global
Listeners. CDP queries and mutations live in [core/sdk](../../core/sdk/README.md). Toolbars,
filter settings, view registration, and `releaseObjectGroup` cleanup belong in the hosting panes.

## Public Interface & Entrypoints

The public barrel is `event_listeners.ts` (`:bundle`), with no `-meta.ts` file or `:meta` target.
Its visibility is limited to this directory, hosting panels, entrypoints, legacy test runners, and
`devtools_panels_visibility` from [`../visibility.gni`](../visibility.gni). `ElementsTestRunner.js`
sniffs `EventListenersView.prototype.eventListenersArrivedForTest`, and both it and
`sidebar-event-listeners.test.ts` read `data-origin` on listener rows; keep both intact.

## Local Invariants & Anti-Patterns

### 1. Keep `frameworkEventListenersImpl` self-contained for page execution

`frameworkEventListeners()` runs `frameworkEventListenersImpl` in the inspected page via
`object.callFunction()`. Never reference DevTools imports or outer helpers inside it. Nest
helpers such as `jQueryFetcher` and `checkEventListener` inside it, and wrap untrusted page
fetchers on `self.devtoolsFrameworkEventListeners` in `try/catch`.

```ts
// ❌ BAD: outer helpers throw ReferenceError inside the inspected page.
function jQueryFetcher(node: unknown) { /* ... */ }
function frameworkEventListenersImpl(this: Object) { return jQueryFetcher(this); }
```

```ts
// ✅ GOOD: nest helpers inside frameworkEventListenersImpl and catch page errors.
function frameworkEventListenersImpl(this: Object) {
  const errorLines: string[] = [];
  for (const fetcher of [jQueryFetcher]) { try { fetcher(this); } catch (e) { errorLines.push(String(e)); } }
  function jQueryFetcher(node: unknown) { /* ... */ }
}
```

### 2. Keep `Origin.FRAMEWORK` and `Origin.FRAMEWORK_USER` filtering inverted

`#loadListenersForObject()` marks raw wrappers with `listener.markAsFramework()`
(`Origin.FRAMEWORK`) and merges them with resolved callbacks (`Origin.FRAMEWORK_USER`). When
`filter.showFramework` is `true`, `shouldHide()` hides `Origin.FRAMEWORK` and shows
`Origin.FRAMEWORK_USER`. When `false`, it does the reverse. Always guard mutations with
`canRemove()` and `canTogglePassive()`, because `FRAMEWORK_USER` listeners cannot toggle passive
and need a custom `remove` function.

```ts
// ❌ BAD: hides internal wrappers when showFramework is false and leaves them visible when true.
if (listenerOrigin === SDK.DOMDebuggerModel.EventListener.Origin.FRAMEWORK && !input.filter.showFramework) {
  return true;
}
```

```ts
// ✅ GOOD: showFramework hides internal wrappers and reveals resolved callbacks.
if (listenerOrigin === SDK.DOMDebuggerModel.EventListener.Origin.FRAMEWORK_USER &&
    !input.filter.showFramework) { return true; }
if (listenerOrigin === SDK.DOMDebuggerModel.EventListener.Origin.FRAMEWORK &&
    input.filter.showFramework) { return true; }
```

### 3. Render source links with `ScriptLocationLink` inside `<devtools-tree>`

`<devtools-tree .template=...>` clones its template into an internal tree outline. Cloning drops
click handlers on raw elements from `Linkifier.linkifyScriptLocation()`. Render links with
`widget(Components.Linkifier.ScriptLocationLink, ...)` inside `.event-listener-tree-subtitle`.
Keep that wrapper class because `onContextMenu()` queries `.event-listener-tree-subtitle .devtools-link`.

```ts
// ❌ BAD: cloning drops Linkifier's click handler and breaks source navigation.
const link = linkifier.linkifyScriptLocation(
    listener.location().debuggerModel.target(), listener.location().scriptId,
    listener.sourceURL(), listener.location().lineNumber);
html`<span class=event-listener-tree-subtitle>${link}</span>`;
```

```ts
// ✅ GOOD: mount ScriptLocationLink so click handlers and live locations stay attached.
html`<span class=event-listener-tree-subtitle>${widget(Components.Linkifier.ScriptLocationLink, {
  target: listener.location().debuggerModel.target(), scriptId: listener.location().scriptId,
  sourceURL: listener.sourceURL(), lineNumber: listener.location().lineNumber,
  options: {columnNumber: listener.location().columnNumber, tabStop: true},
})}</span>`;
```

### 4. Invalidate `#listeners` via `setObjects()` and guard async writes

`EventListenersView` caches listeners in `#listeners` so filter changes avoid re-querying CDP.
`set objects()` ignores the same array reference, so callers must pass a new array. Subclasses
overriding `performUpdate()`, such as `ObjectEventListenersSidebarPane`, call `this.setObjects(val)`
before `await super.performUpdate()`. After awaiting `#loadListeners()`, cache the result only
when `this.#objects` still matches the array that started the load.

```ts
// ❌ BAD: a slow earlier load overwrites #listeners after objects changed.
if (!listeners && this.#objects) {
  const nonNull = this.#objects.filter((o): o is NonNullable<typeof o> => !!o);
  listeners = await EventListenersView.#loadListeners(nonNull);
  this.#listeners = listeners;
}
```

```ts
// ✅ GOOD: write #listeners only if #objects did not change mid-flight.
if (!listeners && this.#objects) {
  const objects = this.#objects;
  listeners = await EventListenersView.#loadListeners(objects.filter((o): o is NonNullable<typeof o> => !!o));
  if (this.#objects === objects) { this.#listeners = listeners; }
}
```

### 5. Keep both empty-state placeholders for Elements and Sources

`DEFAULT_VIEW` renders both `<span class=gray-info-message>` and `UI.EmptyWidget.EmptyWidget`
inside `<div class=placeholder>`. `eventListenersView.css` toggles them by host panel class:
`.sources.panel` hides `.empty-widget-container`, while `.elements.panel` hides
`.gray-info-message`. Keep both children, or one host panel loses its empty state.

```ts
// ❌ BAD: removes the compact one-liner displayed in the Sources sidebar.
html`<div autofocus class=placeholder>
  ${widget(UI.EmptyWidget.EmptyWidget, {header: i18nString(UIStrings.noEventListeners)})}
</div>`;
```

```ts
// ✅ GOOD: render both elements so host panel CSS selects the right one.
html`<div autofocus class=placeholder><!--emptyHolder-->
  <span class=gray-info-message>${i18nString(UIStrings.noEventListeners)}</span>
  ${widget(UI.EmptyWidget.EmptyWidget, {
    header: i18nString(UIStrings.noEventListeners), text: i18nString(UIStrings.eventListenersExplanation),
  })}
</div>`;
```

## Verification

```bash
./dt test front_end/panels/event_listeners
autoninja -C out/Default front_end/panels/event_listeners:unittests
./dt lint front_end/panels/event_listeners
```

Unit tests loading listeners via `EventListenersView` must stub `domDebuggerModel.eventListeners`
and `eventTarget.callFunction` (returning a mock object whose `getOwnProperties` resolves cleanly),
since `#loadListenersForObject()` always calls `frameworkEventListeners()`. There is no
`test/e2e/event_listeners` directory. Elements E2E tests live in `test/e2e/elements/sidebar-event-listeners.test.ts`.

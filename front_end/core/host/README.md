# Host Bindings (`front_end/core/host/`)

## Overview

`core/host` is the boundary between the DevTools frontend and its embedder. That embedder can be
Chrome through `devtools_compatibility.js`, a hosted page, or a Node.js runtime such as the MCP
server. It owns the embedder API, UMA metrics, resource loading, platform detection, and the AIDA,
GCA, and GDP HTTP clients. CDP traffic belongs in [`core/sdk`](../sdk/README.md).

## Public Interface & Entrypoints

The `:bundle` target exposes `host.ts` as the public barrel for all consumers. Internally, `:host`
and `:host_base` are [foundation](../../foundation/README.md) modules that run in Node.js without
DOM APIs. Browser-only fallback code for hosted mode lives separately in the `:host_stub`
`ts_library` target.

## Local Invariants & Anti-Patterns

### 1. Reach the embedder only through `InspectorFrontendHostInstance`

Importing the instance makes sure `installInspectorFrontendHost` has run. That call fills missing
methods from the stub and attaches `events`. Code that reads the global can run before that setup.
`ResourceLoader.ts` is the exception. It is in `:host_base`, which cannot depend on `:host`.

```ts
// ❌ BAD: reads the raw global set by devtools_compatibility.js.
globalThis.InspectorFrontendHost.copyText(text);
```

```ts
// ✅ GOOD: use the installed instance. Tests can stub it with sinon.
Host.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(text);
```

### 2. Keep foundation targets free of DOM APIs

`host` and `host_base` also run in Node.js. The `devtools_foundation_module` template also
type-checks them without DOM libs. DOM code goes in `InspectorFrontendHostStub` (the `:host_stub` target).
Foundation code asks the embedder instead.

```ts
// ❌ BAD (in a foundation file): window does not exist in Node.js.
window.open(url, '_blank');
```

```ts
// ✅ GOOD: the embedder opens the tab. The stub's openInNewTab() wraps window.open().
InspectorFrontendHostInstance.openInNewTab(url);
```

### 3. Change the host API and `devtools_compatibility.js` together

A new embedder event needs entries in `Events`, `EventDescriptors`, and `EventTypes`. It also
needs a dispatcher in [`devtools_compatibility.js`](../../devtools_compatibility.js). New host
methods also need an `InspectorFrontendHostStub` implementation. `EnumeratedHistogram` is
guarded by `LINT.IfChange` in both files.

```ts
// ❌ BAD: only the enum is added. EventDescriptors has no entry, so
// InspectorFrontendAPIImpl never dispatches the event.
export enum Events {
  CaretBlinkIntervalChanged = 'caretBlinkIntervalChanged',
}
```

```ts
// ✅ GOOD: add all three entries. Also add caretBlinkIntervalChanged() to
// devtools_compatibility.js.
export enum Events {
  CaretBlinkIntervalChanged = 'caretBlinkIntervalChanged',
}
export const EventDescriptors: ReadonlyArray<readonly[Events, readonly string[], boolean?]> = [
  [Events.CaretBlinkIntervalChanged, ['caretBlinkInterval']],
];
export interface EventTypes {
  [Events.CaretBlinkIntervalChanged]: number;
}
```

### 4. UMA enums are append-only and mirrored

Values in `UserMetricsEnums.ts` are recorded by Chrome. Never renumber or reuse a value. Add the
new entry at the old `MAX_VALUE`, then bump `MAX_VALUE`. Mirror the change in `DevToolsMetrics`
in `devtools_compatibility.js`. New values also need matching changes on the Chromium side.

```ts
// ❌ BAD: reuses the removed value 7 and leaves MAX_VALUE as it was.
export enum Action {
  AiAssistanceOptedOut = 7,
  MAX_VALUE = 210,
}
```

```ts
// ✅ GOOD: the new value is the old MAX_VALUE, and MAX_VALUE goes up by one.
export enum Action {
  AiAssistanceOptedOut = 210,
  MAX_VALUE = 211,
}
```

### 5. Record metrics through `Host.userMetrics`

`UserMetrics` exports proxies that read the live values from `globalThis.DevToolsMetrics`. Use
them, not the raw enums. Add a typed method on `UserMetrics` for a new histogram.
`ui/legacy/UIUserMetrics.ts` is a known exception that calls `recordEnumeratedHistogram` itself.

```ts
// ❌ BAD: a raw histogram call.
Host.InspectorFrontendHost.InspectorFrontendHostInstance.recordEnumeratedHistogram(
    Host.InspectorFrontendHostAPI.EnumeratedHistogram.ActionTaken,
    Host.UserMetrics.Action.StyleRuleEdited, Host.UserMetrics.Action.MAX_VALUE);
```

```ts
// ✅ GOOD: a typed UserMetrics method.
Host.userMetrics.actionTaken(Host.UserMetrics.Action.StyleRuleEdited);
```

## Verification

```bash
./dt test front_end/core/host
autoninja -C out/Default front_end/core/host:foundation_unittests
./dt lint front_end/core/host
./dt test test/e2e/host
```

In unit tests, stub `Host.InspectorFrontendHost.InspectorFrontendHostInstance` methods with
`sinon.stub`. Use `Host.Platform.setPlatformForTests` to fake the OS.

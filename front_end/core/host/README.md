# Host Bindings (`front_end/core/host/`)

## Overview

`core/host` is the boundary between the DevTools frontend and its embedder. The embedder is
Chrome (through `devtools_compatibility.js`), a hosted page, or a Node.js runtime such as the
MCP server. The module exposes the embedder API (`InspectorFrontendHostAPI`), UMA metrics
(`UserMetrics`), resource loading, platform detection, and the AIDA, GCA, and GDP HTTP clients.

It is in the `core` layer. It depends only on `core/common`, `core/i18n`, `core/platform`, and
`core/root`. It must not import `core/sdk`, `models/`, `ui/`, or `panels/`. CDP traffic belongs in
[`core/sdk`](../sdk/README.md). The `host` and `host_base` targets are foundation modules, so
their code must also run in Node.js (see [foundation](../../foundation/README.md)).

## Public Interface & Entrypoints

| GN target | Entrypoint | Visibility | Purpose |
| :--- | :--- | :--- | :--- |
| `:bundle` | `host.ts` | Anyone (`*`) | Public barrel. |
| `:host` | — (`devtools_foundation_module`) | not set | Host API wrapper, metrics, AI clients. |
| `:host_base` | — (`devtools_foundation_module`) | not set | `InspectorFrontendHostAPI.ts`, `ResourceLoader.ts`. |
| `:host_stub` | — (`ts_library`) | not set | `InspectorFrontendHostStub.ts`. Browser-only. |
| `:foundation_unittests` | — (`devtools_foundation_module`, `testonly`) | not set | Unit tests for this directory. |

`BUILD.gn` has the exact `visibility` lists.

There is no `meta` entrypoint. The module registers no views, actions, or setting extensions.

`host.ts` defines the public surface. Files it does not re-export are internal. Read
`UserMetricsEnums.ts` values through the `UserMetrics` proxies.

Key classes:

- `InspectorFrontendHostInstance` (`InspectorFrontendHost.ts`): the installed embedder host.
  It falls back to the stub if the embedder gave no host object.
- `InspectorFrontendHostAPI` (`InspectorFrontendHostAPI.ts`): the embedder interface and its
  `Events`.
- `InspectorFrontendHostStub` (`InspectorFrontendHostStub.ts`): the fallback for hosted mode.
  It uses `window`, `document`, and `navigator`.
- `UserMetrics` (`UserMetrics.ts`): typed UMA recording and the enum proxies.
- `AidaClient`, `GcaClient`, `GdpClient`: the AI and GDP backend clients.
- `ResourceLoader` (`ResourceLoader.ts`): `load` and `loadAsStream` for frontend resources.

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

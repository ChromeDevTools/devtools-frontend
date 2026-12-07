# Logs (`front_end/models/logs/`)

## Overview

This module aggregates network requests and browser log entries across all
targets. It owns multi-target request tracking, initiator graphs, preflight
pairing, async request-ID lookup, and forwarding CDP log entries into the
console. Per-target CDP wrappers belong in [core/sdk](../../core/sdk/README.md),
and the generic base resolver belongs in
[core/common](../../core/common/README.md). HAR conversion lives in
`models/har`, timing math lives in `models/network_time_calculator`, and panel
UIs live in [panels/network](../../panels/network/README.md) and
`panels/console`.

## Public Interface & Entrypoints

`logs.ts` is the sole public entrypoint (`:bundle`), and the module has no
`-meta.ts` entrypoint. [foundation](../../foundation/README.md) creates
`NetworkLog` and `LogManager` in `Universe`; callers read them via
`universe.get(...)`, such as `universe.get(Logs.NetworkLog.NetworkLog)`.
`:bundle` visibility is restricted to an explicit consumer list plus
`devtools_models_visibility`, so ask an owner before adding a new consumer.

## Local Invariants & Anti-Patterns

### 1. Own a `RequestResolver` and call `clear()` on reset or teardown

An unresolved request ID keeps a `Logs.NetworkLog.Events.RequestAdded` listener
and a pending promise alive until the request arrives. Create one
`RequestResolver` per view or owner, and call `clear()` on reset or detach so
unresolved IDs do not leak listeners. Note that `clear()` rejects pending
`waitFor()` promises, whereas `tryGet()` drops pending callbacks silently.

```ts
// ❌ BAD: a throwaway resolver leaks a RequestAdded listener if the ID never arrives.
const request = await new Logs.RequestResolver.RequestResolver(networkLog).waitFor(requestId);
```

```ts
// ✅ GOOD: own one resolver per view, handle clear() rejection, and clear on teardown.
const requestResolver = new Logs.RequestResolver.RequestResolver(networkLog);
requestResolver.waitFor(requestId).then(request => onResolved(request)).catch(() => {});
// On view reset or detach:
requestResolver.clear();
```

### 2. Scope request-ID lookups by `NetworkManager` when you have a target

CDP request IDs collide across targets and are shared across redirects.
`requestsForId()` returns all matches across every target in insertion order.
In a redirect chain, earlier hops stay in `#requestsMap` under the original ID
even after `markAsRedirect()` rewrites `request.requestId()`. When you have a
target, use `requestByManagerAndId()` to match both the owning
`NetworkManager` and the latest `request.requestId()`.

```ts
// ❌ BAD: may return a request from another target or an earlier redirect hop.
const [request] = networkLog.requestsForId(requestId);
```

```ts
// ✅ GOOD: scoped to the target's NetworkManager, matching the latest request.
const networkManager = target.model(SDK.NetworkManager.NetworkManager);
const request = networkManager ? networkLog.requestByManagerAndId(networkManager, requestId) : null;
```

### 3. Check `clearIfPreserved` on `Events.Reset`

Even with Preserve Log enabled, a top-level navigation clears `NetworkLog`,
fires `Events.Reset` with `{clearIfPreserved: false}`, and re-emits
`Events.RequestAdded` with `preserveLog: true` for prior requests. Explicit
clears and `importRequests()` fire `Events.Reset` with
`{clearIfPreserved: true}`. Consumers keeping cross-navigation summary state
must check `clearIfPreserved` before resetting.

```ts
// ❌ BAD: wipes cross-navigation state even when Preserve Log is enabled.
networkLog.addEventListener(Logs.NetworkLog.Events.Reset, () => {
  calculator.reset();
  overviewPane.reset();
});
```

```ts
// ✅ GOOD: as in NetworkPanel.onNetworkLogReset().
networkLog.addEventListener(Logs.NetworkLog.Events.Reset, event => {
  if (!preserveLogSetting.get() || event.data.clearIfPreserved) {
    calculator.reset();
    overviewPane.reset();
  }
});
```

### 4. Associate console messages with requests before `ConsoleModel.addMessage()`

`ConsoleModel.addMessage()` dispatches `Events.MessageAdded` synchronously, so
listeners inspect the message right away. `associateConsoleMessageWithRequest()`
links the message for `NetworkLog.requestForConsoleMessage()` and copies
`stackTrace`, `url`, and `line` from the request's initiator. Call it before
`addMessage()`, or immediate listeners miss both the linked request and its
initiator location.

```ts
// ❌ BAD: synchronous MessageAdded listeners see no linked request or initiator location.
consoleModel?.addMessage(consoleMessage);
networkLog.associateConsoleMessageWithRequest(consoleMessage, requestId);
```

```ts
// ✅ GOOD: as in LogManager.#logEntryAdded() and NetworkLog.networkMessageGenerated().
networkLog.associateConsoleMessageWithRequest(consoleMessage, requestId);
consoleModel?.addMessage(consoleMessage);
```

## Verification

```bash
./dt test front_end/models/logs
autoninja -C out/Default front_end/models/logs:foundation_unittests
./dt lint front_end/models/logs
```

Use `MockNetworkLog` from `front_end/testing/MockNetworkLog.ts` for
lightweight `RequestResolver` tests. Call `setupLocaleHooks()` in `NetworkLog`
tests that create targets or trigger localized strings.

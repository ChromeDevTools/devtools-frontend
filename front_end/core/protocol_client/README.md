# Protocol Client (`front_end/core/protocol_client/`)

## Overview

This module is the low-level client for the Chrome DevTools Protocol (CDP). It sends typed
commands, matches replies, routes events to targets by session ID, and registers generated
protocol commands, events, and enums.

Concrete transports and domain models belong in [core/sdk](../sdk/README.md). Embedder bindings
belong in [core/host](../host/README.md), and protocol UI belongs in `panels/protocol_monitor`.

## Public Interface & Entrypoints

Import the public barrel `protocol_client.ts` via `:bundle` for protocol types, transport, and
`InspectorBackend`. `PuppeteerDevToolsConnection.ts` stays out of `:bundle` in a separate
`:puppeteer_devtools_connection` target. Puppeteer-backed callers, such as `mcp` and `test/api`,
depend on `:puppeteer_devtools_connection` directly.

## Local Invariants & Anti-Patterns

### 1. Keep `PuppeteerDevToolsConnection` out of `:bundle` and type-only on Puppeteer

Putting `PuppeteerDevToolsConnection.ts` in `:bundle` leaks Puppeteer's Node.js types into the
DevTools build. Keep it in `:puppeteer_devtools_connection`. Use `import type` for Puppeteer and
redeclare event name strings as typed literals so no Puppeteer runtime code is imported.

```ts
// ❌ BAD: pulls in Puppeteer runtime JS, and putting this in :bundle leaks Node.js types.
import * as Puppeteer from '../../third_party/puppeteer/puppeteer.js';
session.on(Puppeteer.CDPSessionEvent.SessionAttached, this.#sessionAttachedHandler);
```

```ts
// ✅ GOOD: in PuppeteerDevToolsConnection.ts, stay type-only with typed literals.
import type * as Puppeteer from '../../third_party/puppeteer/puppeteer.js';
const SESSION_ATTACHED: Puppeteer.CDPSessionEventSessionAttached = 'sessionattached';
session.on(SESSION_ATTACHED, this.#sessionAttachedHandler);
```

### 2. Share one `SessionRouter` per transport; child targets need a `sessionId`

Each `CDPConnection` owns its full transport channel so message IDs never collide. `TargetBase`
throws if you pass a `parentTarget` with an empty `sessionId`, and it ignores `connection` when
`parentTarget` is live. For a root target on `PuppeteerDevToolsConnection`, pass the page's
`session.id()` rather than `''`: the adapter routes by Puppeteer session ID (returning
`SESSION_NOT_FOUND` for `''`), and `send()` throws on `undefined`.

```ts
// ❌ BAD: empty sessionId throws, and a second connection on the same transport breaks routing.
const child = new ProtocolClient.InspectorBackend.TargetBase(
    parentTarget, '', new ProtocolClient.DevToolsCDPConnection.DevToolsCDPConnection(transport));
```

```ts
// ✅ GOOD: inherit parentTarget's SessionRouter and register the child sessionId.
const child = new ProtocolClient.InspectorBackend.TargetBase(parentTarget, sessionId, null);
```

### 3. Add dedicated per-domain wrappers on `TargetBase`

Keep `getAgent()`, `registerDispatcher()`, and `unregisterDispatcher()` private on `TargetBase`.
Each call must bind `Domain` to one domain name, because a union makes the map types unsound. Add
alphabetically sorted `<domain>Agent()` and `register<Domain>Dispatcher()` methods for new domains,
and add the domain to `includedDomains` in `scripts/protocol_typescript/protocol_dts_generator.ts`.
Generated dispatcher methods are optional and `DispatcherManager` skips missing ones silently, so
check handler spelling carefully.

```ts
// ❌ BAD: exposing a public generic lets Domain widen to a union across domains.
registerDispatcher<Domain extends ProtocolDomainName>(
    domain: Domain, dispatcher: ProtocolProxyApi.ProtocolDispatchers[Domain]): void {
  this.#dispatchers.get(domain)?.addDomainDispatcher(dispatcher);
}
```

```ts
// ✅ GOOD: in TargetBase (InspectorBackend.ts), add one single-domain wrapper.
registerWebMCPDispatcher(dispatcher: ProtocolProxyApi.WebMCPDispatcher): void {
  this.registerDispatcher('WebMCP', dispatcher);
}
```

### 4. Resolve `CDPConnection.send()` with `{error: CDPError}` instead of rejecting

`AgentPrototype` turns `CDPConnection.send()` results into `getError()` responses and has no
`.catch()` handler. Every `CDPConnection` implementation must resolve with `{error: CDPError}` on
protocol or session failures instead of rejecting. Keep `CDPErrorStatus` aligned with Chromium's
`crdtp/dispatch.h`, because `IGNORED_ERRORS` uses those codes to skip expected console errors.

```ts
// ❌ BAD: rejecting causes an unhandled rejection in invoke_* callers.
if (!session) {
  return Promise.reject(new Error('Unknown session ' + sessionId));
}
```

```ts
// ✅ GOOD: in PuppeteerDevToolsConnection.ts, resolve with a CDPErrorStatus code.
if (!session) {
  return Promise.resolve({
    error: {
      code: CDPConnection.CDPErrorStatus.SESSION_NOT_FOUND,
      message: 'Unknown session ' + sessionId,
    },
  });
}
```

### 5. Match responses by both `id` and `sessionId` in `DevToolsCDPConnection`

A response must match both the pending request `id` and its `sessionId`. Matching by `id` alone
lets another session spoof a reply for the root or a sibling session. Normalize `undefined` to `''`
for the root session, and ignore unknown IDs because Puppeteer-proxied traffic can share the wire.

```ts
// ❌ BAD: resolves the callback without checking which session replied.
const callback = this.#callbacks.get(messageObject.id);
this.#callbacks.delete(messageObject.id);
callback?.resolve(messageObject);
```

```ts
// ✅ GOOD: in DevToolsCDPConnection.#onMessage(), require matching session IDs.
const callback = this.#callbacks.get(messageObject.id);
this.#callbacks.delete(messageObject.id);
if (!callback || (callback.sessionId ?? '') !== (messageObject.sessionId ?? '')) {
  return;
}
callback.resolve(messageObject);
```

## Verification

```bash
./dt test front_end/core/protocol_client
autoninja -C out/Default front_end/core/protocol_client:foundation_unittests
./dt lint front_end/core/protocol_client
```

For `TargetBase` unit tests, pass `MockCDPConnection` from `front_end/testing/MockCDPConnection.ts`
instead of setting global connection state. Because `:foundation_unittests` is a
`devtools_foundation_module`, tests must also type-check without DOM APIs.

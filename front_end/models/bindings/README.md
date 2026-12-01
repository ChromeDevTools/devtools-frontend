# Bindings (`front_end/models/bindings/`)

## Overview

The bindings module connects runtime objects from `core/sdk` to files in the
`models/workspace` virtual file system. It maps scripts, stylesheets, and
resources to `UISourceCode`s, and it maps locations in both directions. It
does this through source maps, inline script offsets, and Wasm language
plugins. It also builds source-mapped stack traces and symbolized errors.

The module is in the `models` layer (`core -> models -> ui -> panels`). It is a
`devtools_foundation_module`, so its code must also run in Node.js. Do not
import `ui/` or `panels/` code here. Do not use `window` or `document`. Raw CDP
data access belongs in [core/sdk](../../core/sdk/README.md). Stack trace
internals belong in [models/stack_trace](../stack_trace/README.md). See
[foundation](../../foundation/README.md) for the `DevToolsUniverse` model.

## Public Interface & Entrypoints

| GN target | Entrypoint | Visibility | Purpose |
| :--- | :--- | :--- | :--- |
| `:bundle` | `bindings.ts` | Entrypoints, `foundation`, many models, panels, and UI components, MCP, tests, `devtools_models_visibility` | Public surface. |
| `:bindings` | — (implementation) | — | All non-test `.ts` sources. |
| `:foundation_unittests` | — (tests) | — | Unit tests (`*.test.ts`). |
| `:api_tests` | — (tests) | — | `*.test.api.ts` files against a live page. |

There is no `-meta.ts` file and no `:meta` target. `BUILD.gn` has the exact
`visibility` lists. Ask an owner before you add a new consumer.

`bindings.ts` defines the public surface. Files it does not re-export are
internal.

- **Key classes:**
  - `DebuggerWorkspaceBinding` (`DebuggerWorkspaceBinding.ts`): JS and Wasm
    location mapping, live locations, and the stack trace factory methods.
  - `CSSWorkspaceBinding` (`CSSWorkspaceBinding.ts`): CSS location mapping.
  - `ResourceMapping` (`ResourceMapping.ts`): binds frame resources to
    `UISourceCode`s. Both workspace bindings use it.
  - `CompilerScriptMapping`, `ResourceScriptMapping`, `DefaultScriptMapping`:
    the `DebuggerSourceMapping` implementations, tried in that order.
    `ResourceMapping` is tried just before `DefaultScriptMapping`.
  - `DebuggerLanguagePluginManager` (`DebuggerLanguagePlugins.ts`): Wasm and
    DWARF extension plugins.
  - `NetworkProjectManager` (`NetworkProject.ts`): target attribution for
    projects and `UISourceCode`s. The static `NetworkProject` helpers handle
    frame attribution.

`foundation/Universe.ts` creates and wires these objects. Read them from the
universe (for example `universe.debuggerWorkspaceBinding`).

## Local Invariants & Anti-Patterns

### 1. Get stack traces from `DebuggerWorkspaceBinding`

The `stack_trace:impl` entrypoint is visible only to this module, so other code
asks the binding for stack traces.

```ts
// ❌ BAD: direct use of stack trace internals.
import * as StackTraceImpl from '../../models/stack_trace/stack_trace_impl.js';
const model = target.model(StackTraceImpl.StackTraceModel.StackTraceModel);
```

```ts
// ✅ GOOD: the binding source-maps every frame.
const stackTrace =
    await debuggerWorkspaceBinding.createStackTraceFromProtocolRuntime(protocolStackTrace, target);
```

### 2. Pass collaborators in; don't call `instance()` inside the module

Mapping helpers get their parents through constructors. Global `instance()`
calls leak state between universes and tests. The
`@devtools/no-instance-of-migrated-singletons` lint rule lists
`DebuggerWorkspaceBinding`, `CSSWorkspaceBinding`, and `NetworkProjectManager`.

```ts
// ❌ BAD: ResourceScriptFile reaches for the global binding.
const {pluginManager} = DebuggerWorkspaceBinding.instance();
```

```ts
// ✅ GOOD: use the binding that owns this mapping.
const {pluginManager} = this.#resourceScriptMapping.debuggerWorkspaceBinding;
```

### 3. Own a `LiveLocationPool` and dispose it

A live location calls its delegate each time the mapping changes. Keep the
pool for the lifetime of the view or target, and call `disposeAll()` on
teardown. In tests, await the pending updates instead of sleeping.

```ts
// ❌ BAD: a throwaway pool that nobody disposes; updates outlive the caller.
void debuggerWorkspaceBinding.createLiveLocation(
    rawLocation, this.#update.bind(this), new Bindings.LiveLocation.LiveLocationPool());
```

```ts
// ✅ GOOD: one pool per owner, disposed together.
await debuggerWorkspaceBinding.createLiveLocation(
    rawLocation, this.#update.bind(this), this.#locationPool);
this.#locationPool.disposeAll();  // When the target or view goes away.
await debuggerWorkspaceBinding.pendingLiveLocationChangesPromise();  // In tests.
```

### 4. Translate inline script offsets before a source map lookup

Inline `<script>` tags start at a non-zero line and column in their document.
Source maps use positions relative to the script.

```ts
// ❌ BAD: raw document position passed to the source map.
const entry = sourceMap.findEntry(rawLocation.lineNumber, rawLocation.columnNumber);
```

```ts
// ✅ GOOD: as in CompilerScriptMapping.
const {lineNumber, columnNumber} = script.rawLocationToRelativeLocation(rawLocation);
const entry = sourceMap.findEntry(lineNumber, columnNumber);
```

### 5. Trust `//# sourceURL=` only after a frame origin check

A page controls its `sourceURL` comments. Don't bind a script to an
`http(s)` URL of another origin. Take the origin from the frame, and compare
with `isSameOriginWith()`. See `#isTrustworthySourceURL` in
`ResourceScriptMapping.ts`.

```ts
// ❌ BAD: the origin comes from the untrusted URL, compared as strings.
const origin = SDK.SecurityOrigin.SecurityOrigin.create(script.sourceURL);
if (origin.siteId() === frame.securityOrigin().siteId()) { /* ... */ }
```

```ts
// ✅ GOOD: frame origin, compared with isSameOriginWith().
const securityOrigin = frame ? frame.securityOrigin() : null;
return SDK.SecurityOrigin.SecurityOrigin.create(url).isSameOriginWith(securityOrigin);
```

## Verification

```bash
./dt test front_end/models/bindings
autoninja -C out/Default front_end/models/bindings:foundation_unittests
./dt test "front_end/models/bindings/*.test.api.ts"
./dt lint front_end/models/bindings
```

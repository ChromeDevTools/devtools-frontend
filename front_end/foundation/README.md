# DevTools foundation

## Overview

DevTools foundation is the core business logic of DevTools: mainly core/ and models/.
The difference between "foundation" and the rest of DevTools is
that the code is targeted not just for the browser, but also the Node.js runtime.
As such, allowed use of APIs is restricted to what is available in both runtimes.

A `DevToolsUniverse` is a concrete, encapsulated instance of "foundation" scoped
to a single root CDP target. It is valid to create multiple `DevToolsUniverse`
instances simultaneously.

## Public Interface & Entrypoints

| GN target | Entrypoint | Visibility | Purpose |
| :--- | :--- | :--- | :--- |
| `:bundle` | `foundation.ts` | `entrypoints`, `panels`, `ui`, `testing`, `mcp`, `test/api` | Exports `Universe`. |
| `:foundation` | — (implementation) | — | `Universe.ts`. |
| `:unittests` | — | — | `Universe.test.ts`. |
| `:api_tests` | — | — | `Universe.test.api.ts`. |

- `Universe.Universe` builds one `Root.DevToolsContext.WritableDevToolsContext`
  and creates the scoped singletons for it (`TargetManager`, `Settings`,
  `WorkspaceImpl`, bindings, and so on).
- `Universe.CreationOptions` lists everything the embedder must provide:
  `settingsCreationOptions`, `hostConfig`, `inspectorFrontendHost`, and
  `supportsEmulation`.

## Local Invariants & Anti-Patterns

### 1. Foundation code must run in Node.js

`devtools_foundation_module` type-checks every source file a second time
against Node.js with no DOM libraries (`runs_in = "node"`). Don't use `window`,
`document`, or other DOM-only APIs in `core/` or `models/` foundation modules.

### 2. `core/` and `models/` must not depend on foundation

The `:bundle` visibility list in `BUILD.gn` leaves out `core/` and `models/`
on purpose. `Universe` sits above them and wires them together.

```ts
// ❌ BAD: a model reaches up to the Universe to find its dependencies.
import * as Foundation from '../../foundation/foundation.js';
```

```ts
// ✅ GOOD: the model receives its dependencies; Universe.ts creates it.
const frameManager = new SDK.FrameManager.FrameManager(targetManager);
context.set(SDK.FrameManager.FrameManager, frameManager);
```

### 3. One context per universe, no new globals

Each `Universe` owns its own `DevToolsContext`. Because several universes can
exist at once, new code must not add module-level mutable state or new
`static instance()` singletons. `Root.DevToolsContext.globalInstance()` and
`setGlobalInstance()` are deprecated and exist only for migration.

### 4. Pass direct dependencies through the constructor

Strongly prefer to pass each direct dependency via the constructor. Don't pass
a `DevToolsContext` around: that hides the real dependencies.

```ts
// ❌ BAD: hides which services the class needs.
class MyModel {
  constructor(private readonly context: Root.DevToolsContext.DevToolsContext) {}
}
```

```ts
// ✅ GOOD: the dependencies are explicit and easy to fake in tests.
class MyModel {
  constructor(private readonly targetManager: SDK.TargetManager.TargetManager) {}
}
```

### 5. Only the bootstrapper and tests write to the context

`WritableDevToolsContext.set()` is for `Universe.ts`, existing `instance()`
accessors, and test setup. Everyone else reads through `get()`, which throws
if the bootstrapper did not create the instance.

## Verification

```bash
./dt test front_end/foundation
autoninja -C out/Default front_end/foundation:unittests
./dt lint front_end/foundation
```

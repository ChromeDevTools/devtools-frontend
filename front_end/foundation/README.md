# DevTools foundation

## Overview

DevTools foundation is the core business logic of DevTools (`core/` and `models/`), designed to run
in both the browser and Node.js runtimes. A `DevToolsUniverse` is one encapsulated instance of the
foundation scoped to a single root CDP target, and multiple instances can coexist simultaneously.

## Public Interface & Entrypoints

Import `foundation.ts` (`:bundle`) for `Universe`. Visibility intentionally excludes `core/` and
`models/` because `Universe` sits above them and wires their instances together.

## Local Invariants & Anti-Patterns

### 1. One context per universe, no new globals

Each `Universe` owns its own `DevToolsContext`. Because several universes can exist at once, new
code must not add module-level mutable state or new `static instance()` singletons.
`Root.DevToolsContext.globalInstance()` and `setGlobalInstance()` are deprecated and exist only for
migration.

### 2. Pass direct dependencies through the constructor

Strongly prefer to pass each direct dependency via the constructor. Don't pass a `DevToolsContext`
around: that hides the real dependencies.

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

### 3. Only the bootstrapper and tests write to the context

`WritableDevToolsContext.set()` is for `Universe.ts`, existing `instance()` accessors, and test
setup. Everyone else reads through `get()`, which throws if the bootstrapper did not create the
instance.

### 4. Implement `[Symbol.dispose]()` on Universe-managed services

`Universe`, `TestUniverse`, and `WritableDevToolsContext` implement `Disposable`. When
`Universe[Symbol.dispose]()` runs, `WritableDevToolsContext` automatically disposes every
registered instance that implements `[Symbol.dispose]()` in reverse registration order.

Any `Universe`-managed service or manager that subscribes to `TargetManager`, `Settings`, or other
models must implement `Disposable` with a private `DisposableStack` rather than leaving listeners
attached across universe teardowns. In tests, prefer `using universe = new TestUniverse()` (or
`afterEach(() => universe[Symbol.dispose]())`). See
[Explicit Resource Management](../../docs/cookbook/explicit_resource_management.md).

## Verification

```bash
./dt test front_end/foundation
autoninja -C out/Default front_end/foundation:unittests
./dt lint front_end/foundation
```

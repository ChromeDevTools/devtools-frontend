---
name: devtools/models-and-core/core-sdk-model-and-target-lifecycle
rubric: correctness
severity: blocking
---

**Rule.** Manage SDK model and sub-target state on scoped manager instances using O(1) indexed maps and Explicit Resource Management (`DisposableStack` / `[Symbol.dispose]()`) rather than module globals, linear scans, or leaked listeners
- **Look for**: Module-level `const tracked = new Map/Set()` in `core/sdk/` or `models/bindings/`, linear DOM tree traversals for frame/node lookups instead of indexed `Map`s, target listeners that ignore sub-target attachment/detachment, `SDKModel` subclasses attaching `Setting`/`EventTarget`/`TargetManager` listeners without registering them via `this.registerDisposable(...)` or overriding `[Symbol.dispose]()` without calling `super[Symbol.dispose]()`, `Universe`-managed services subscribing to external listeners without implementing `Disposable` (`[Symbol.dispose]()`), or converting `*ForTest` / `*ForTests` hooks still referenced by `TestRunner.addSniffer` in `third_party/blink/web_tests/http/tests/devtools/` into `#private` methods (absent from `Class.prototype`, which breaks `addSniffer` and turns the hook into dead code).
- **Do not flag**: Immutable module-level `Set` or `Map` lookup tables of constant string literals. Properties marked required (non-optional) in generated `front_end/generated/protocol.ts` CDP types (do not ask for redundant runtime null/undefined checks on them), `node.shadowRoots()[0]` accesses (elements have at most one shadow root; the array return type is a legacy Shadow DOM v0 artifact), TypeScript `private` `*ForTest` / `*ForTests` methods kept non-`#` (exempted by `@devtools/prefer-private-class-members`) while legacy Blink layout tests hook them via `TestRunner.addSniffer`, or intentional SDK invariants documented in `front_end/core/sdk/README.md` (such as per-pause scope property caching until `DebuggerModel.invalidateScopeChains()` and fail-closed source-map loads on detached cross-origin frames).

**Why.** Storing model tracking collections (`Set`/`Map`) at module scope leaks state across multiple `TestUniverse` instances and targets, while failing to track OOPIF/worker sub-targets or scanning DOM trees linearly for frame nodes causes bugs and $O(N)$ bottlenecks.

## Examples

Bad:

```ts
const trackedSourceCodes = new Set<Workspace.UISourceCode.UISourceCode>();
export class NetworkProjectManager {
  add(uiSourceCode: Workspace.UISourceCode.UISourceCode) {
    trackedSourceCodes.add(uiSourceCode);
  }
}
```

Good:

```ts
export class NetworkProjectManager {
  readonly #trackedSourceCodes = new Set<Workspace.UISourceCode.UISourceCode>();
  add(uiSourceCode: Workspace.UISourceCode.UISourceCode): void {
    this.#trackedSourceCodes.add(uiSourceCode);
  }
}
```

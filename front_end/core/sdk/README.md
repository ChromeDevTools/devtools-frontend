# Core SDK

The **Core SDK** (`front_end/core/sdk/`) is DevTools' foundational data access layer wrapping the [Chrome DevTools Protocol (CDP)](https://chromedevtools.github.io/devtools-protocol/). It creates typed data access objects and models for CDP structures, abstracting away low-level JSON-RPC commands and events into developer-friendly APIs.

---

## Architectural Principles

### 1. Single CDP Domain Responsibility
Each SDK model and data object encapsulates data and operations from a **single CDP domain** (e.g., `DOM`, `CSS`, `Network`, `Debugger`, `Audits`).

### 2. Cross-Domain Separation (What to Avoid)
Data from multiple CDP domains must be joined **outside** of `core/sdk`, typically in `front_end/models/` (such as `models/bindings/`, `models/issues_manager/`, or `models/trace/`).

#### ❌ Anti-pattern: Cross-domain getters on SDK objects
Do **not** add methods or getters to an SDK data object that fetch or resolve data from another CDP domain.

```ts
// ❌ BAD: DOMNode (DOM domain) must not reference Network or Audits domains directly.
class DOMNode {
  // Violates single-domain boundary:
  getNetworkRequest(): SDK.NetworkRequest.NetworkRequest|null {
    // ...
  }

  // Violates single-domain boundary:
  getIssues(): IssuesModel.Issue[] {
    // ...
  }
}
```

#### ✅ Best Practice: Aggregate in `models/`
Keep `DOMNode` strictly focused on the DOM domain, and correlate cross-domain data in a higher-level model or service:

```ts
// ✅ GOOD: A higher-level model in models/ joins DOM and Audits/Network data.
// In front_end/models/issues_manager/ or similar:
const issues = issuesManager.issuesForNode(domNode);
```

### 3. Explicit Resource Management (`DisposableStack` & `[Symbol.dispose]`)

`SDKModel` implements `Disposable` with an internal `DisposableStack` disposed on target
teardown, and `TargetManager` methods (`observeModels`, `observeTargets`,
`addModelListener`, `addScopeChangeListener`) return `Disposable` handles.

*   Register subscriptions and cleanup callbacks inline via `this.registerDisposable(...)`
    and `this.registerDeferred(...)` rather than storing manual listener arrays or adding
    a custom `dispose()` method.
*   If a subclass overrides `[Symbol.dispose]()`, it must call `super[Symbol.dispose]()`.
*   SDK managers wired into `Universe` should implement `Disposable` (`[Symbol.dispose]()`)
    so `Universe` disposal tears them down deterministically.

See [Explicit Resource Management](../../../docs/cookbook/explicit_resource_management.md).

---

## Lifecycle, Caching & Cross-Origin Invariants (Non-Bugs)

These behaviors are intentional design choices in `core/sdk/`. Reviewers and automated bug finders should treat them as working as intended.

### 1. Per-Pause Scope Property Caching

* Individual `ScopeRemoteObject` (`RemoteObject.ts`), `SourceMapScopeRemoteObject` (`SourceMapScopeChainEntry.ts`), and `NamesResolver.RemoteObject` instances cache `getAllProperties()` results until `DebuggerModel.invalidateScopeChains()` runs or execution steps or pauses again.
* CDP does not notify DevTools when JavaScript variables change during a pause. Re-fetching or polling on every `getAllProperties()` call would flood CDP and re-run page evaluations.
* DevTools-initiated mutations (`ConsoleModel.evaluateCommandInConsole`, snippet runs, `CallFrame.setReturnValue`, and `RemoteObject` property edits) call `DebuggerModel.invalidateScopeChains()` so views re-fetch fresh values during the same pause. Mutations invisible to DevTools (such as from another CDP client, or repeated calls on an already-fetched scope object without invalidation) are intentionally not polled.

### 2. Fail-Closed Source-Map Loads on Detached Cross-Origin Frames

* `PageResourceLoader.#resolveFrameTarget()` checks whether `initiator.frameId` still exists in `ResourceTreeModel.frameForId()`. Once a frame detaches, DevTools can no longer verify its security origin.
* Falling back to `mainFrame.id` would load the resource with the main frame's origin, cookies, and CSP. `#dispatchLoad()` therefore fails closed (`crossOriginFrameLoadBlocked`) unless `initiator.initiatorUrl` is same-origin with `mainFrame`.
* `#isSameOriginWithPrimaryPage()` also fails closed when `frameForId()` returns `null`, blocking fallback to host bindings. Failing source-map loads for detached cross-origin frames is an intentional security boundary.

### 3. Per-Target and OOPIF Node Resolution

* Each CDP `Target` owns a separate `DOMModel` and renderer process. `DeferredDOMNode.resolvePromise()` queries only the `Target` it was created with.
* Callers that scope to the primary page target (such as AI Assistance DOM and style tools) intentionally get `null` for nodes inside cross-origin out-of-process iframes (OOPIFs).

### 4. Caller-Scoped Network Origin Checks

* `NetworkRequestAccess.evaluateResponseAccessMode()` evaluates SOP and CORS access against the caller-supplied `initiatorSecurityOrigin` parameter (passed as `accessingSecurityOrigin` in `NetworkRequestFormatterOptions`).
* When a user inspects a request from an iframe, locking the context to `request.initiatorSecurityOrigin()` marks that iframe's same-origin requests as `SAME_ORIGIN`. Tools querying the shared network log filter requests against the active conversation origin before formatting.
* Higher-level callers handle cross-origin trace or redirect metadata according to their own product disclaimer model rather than uniform redaction in `core/sdk/`.

### 5. Source-Map Binding Expressions in the Inspected Frame

* `SourceMapScopeChainEntry` evaluates source-map binding expressions in the paused frame via `CallFrame.evaluate()` (`#evaluateAsBatch()`, with per-binding fallback in `#evaluateSeparately()`).
* These are generated-code expressions that compute variable values, not private original variable names. The inspected page and its source map share a debugging trust context, so DevTools does not defend source-map binding expressions against the page itself.

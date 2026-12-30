# Source map scopes (`front_end/models/source_map_scopes/`)

## Overview

This module resolves source-mapped scope chains, variable names, and function names for paused call
frames and script locations. It also caches resolved scope chains per `Universe` and extracts
formatted function snippets with surrounding context.

Source-map decoding, `SourceMapScopesInfo`, and raw CDP call frames live in
[core/sdk](../../core/sdk/README.md). Script-to-file mapping belongs in
[models/bindings](../bindings/README.md), AST scope parsing and expression substitution belong in
`models/formatter`, and scope UI lives in [panels/sources](../../panels/sources/README.md).

## Public Interface & Entrypoints

`source_map_scopes.ts` (`:bundle`) is the sole public entrypoint. Visibility is restricted to
`foundation/`, selected sibling models, UI editor and object helpers, and a few panels.
`foundation/Universe.ts` creates `universe.scopeChainResolver`; ask an owner to add new consumers.

## Local Invariants & Anti-Patterns

### 1. Resolve paused scope chains through `ScopeChainResolver` or `ScopeChainModel`

Views during a pause need the same `ScopeChainEntry` and `RemoteObject` instances to avoid repeated
CDP work. V8 scope objects are snapshots, so cached chains must drop when console commands, source
maps, or debug info change the pause. Use `ScopeChainResolver`, which clears entries on
`ScopeChainsInvalidated`, `DebugInfoAttached`, and source-map changes. Call `[Symbol.dispose]()` on
`ScopeChainModel` when switching frames or tearing down so listeners do not leak and late updates
do not fire.

```ts
// ❌ BAD: bypasses the shared cache and misses console or source-map invalidations.
const scopeChain = await SourceMapScopes.NamesResolver.resolveScopeChain(callFrame, debuggerWorkspaceBinding);
```

```ts
// ✅ GOOD: one-shot lookup shares cached scope objects.
const scopeChain = await this.#scopeChainResolver.resolveScopeChain(callFrame);

// ✅ GOOD: reactive view disposes the previous model on frame switches.
this.#scopeChainModel?.[Symbol.dispose]();
this.#scopeChainModel = new SourceMapScopes.ScopeChainModel.ScopeChainModel(callFrame, this.#scopeChainResolver);
this.#scopeChainModel.addEventListener(
    SourceMapScopes.ScopeChainModel.Events.SCOPE_CHAIN_UPDATED, ({data}) => this.#render(data.scopeChain));
```

### 2. Filter empty V8 scopes only in the legacy fallback

V8 reports every scope, including ones with an `emptyReason()`, so `SourceMapScopesInfo` can match
generated ranges to V8 scopes and resolve their `scopeNumber`. Filtering empty scopes first breaks
that match and evaluates bindings in the wrong scope. Pass the unfiltered
`await callFrame.scopeChain()` to `sourceMap.resolveScopeChain()` after checking language plugins.
Use `visibleScopeChain()` only in the legacy fallback (`resolveScopeChain`, `resolveThisObject`,
`allVariablesInCallFrame`), which drops empty scopes except `Local` and top-level `Module`.

```ts
// ❌ BAD: drops empty V8 scopes before source-map scope matching.
const visibleScopes = await visibleScopeChain(callFrame);
const mappedScopeChain = sourceMap?.resolveScopeChain(callFrame, visibleScopes);
```

```ts
// ✅ GOOD: pass every V8 scope to source-map resolution; filter only in the legacy JS fallback.
const mappedScopeChain = sourceMap?.resolveScopeChain(callFrame, await callFrame.scopeChain());
if (mappedScopeChain) {
  return mappedScopeChain;
}
if (callFrame.script.isWasm()) {
  return await callFrame.scopeChain();
}
const thisObject = await resolveThisObject(callFrame, debuggerWorkspaceBinding);
return (await visibleScopeChain(callFrame))
    .map(scope => new ScopeWithSourceMappedVariables(scope, thisObject, debuggerWorkspaceBinding));
```

### 3. Pass all declared generated names and inner-to-outer order to expression substitution

A generated scope can map several names to one authored name or leave some unmapped. If
`ScopeVariableMapping.generatedNames` omits them, `FormatterWorkerPool.javaScriptSubstitute()`
misses inner shadowing and can rewrite an outer variable to an inner generated variable. Keep every
bound generated name in the name-based fallback. `fromSourceMapScopes()` leaves `generatedNames`
empty only because encoded scope info does not list declared generated names. Return scopes
innermost to outermost from `allVariablesInCallFrame()` and `allVariablesAtPosition()`.

```ts
// ❌ BAD: drops unmapped and duplicate generated names, hiding inner shadowing.
return {variableMapping, thisMapping, generatedNames: []};
```

```ts
// ✅ GOOD: resolveScope() keeps every bound generated name for toScopeVariableMapping().
const generatedNames = parsedVariables.boundVariables.map(id => id.name);
return {variableMapping, thisMapping, generatedNames};
```

### 4. Scope `FunctionCodeResolver` lookups to the requested `target`

Multiple targets share one `Workspace`, so looking up a URL across all projects can leak source
code from another origin. In `getFunctionCodeFromLocation()`, scan only `Network` projects owned by
`target` before mapping the UI location to a raw location.

```ts
// ❌ BAD: looks across all targets in the workspace and can leak cross-origin code.
const uiSourceCode = debuggerWorkspaceBinding.workspace.uiSourceCodeForURL(url);
```

```ts
// ✅ GOOD: check only Network projects belonging to target (FunctionCodeResolver.ts).
let uiSourceCode: Workspace.UISourceCode.UISourceCode|null = null;
for (const project of debuggerWorkspaceBinding.workspace.projectsForType(Workspace.Workspace.projectTypes.Network)) {
  if (Bindings.NetworkProject.NetworkProject.getTargetForProject(project) === target) {
    uiSourceCode = project.uiSourceCodeForURL(url);
    if (uiSourceCode) {
      break;
    }
  }
}
```

## Verification

```bash
./dt test front_end/models/source_map_scopes
autoninja -C out/Default front_end/models/source_map_scopes:foundation_unittests
./dt test "front_end/models/source_map_scopes/*.test.api.ts"
./dt lint front_end/models/source_map_scopes
```

`FunctionCodeResolver.test.ts` checks `FunctionCodeResolver.snapshot.txt`. Tests using
`FormatterWorkerPool` should call `FormatterWorkerPool.removeInstance()` in teardown.

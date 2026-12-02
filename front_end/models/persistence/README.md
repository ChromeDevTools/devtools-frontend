# Persistence (`front_end/models/persistence/`)

## Overview

This module links page resources to files on disk and keeps each bound pair in sync. It backs
Workspace folders, Local Overrides, and browser-profile Snippets. UI menus and views live in
panels such as [Sources](../../panels/sources/README.md), and `DevToolsUniverse` lives in
[foundation](../../foundation/README.md). Embedder disk access goes through
[core/host](../../core/host/README.md), request interception belongs in
[core/sdk](../../core/sdk/README.md), and location mapping belongs in
[models/bindings](../bindings/README.md).

## Public Interface & Entrypoints

The public barrel is `persistence.ts` via `:bundle`, with no `-meta.ts` target. Its visibility is
restricted and includes `core/sdk`, so ask an owner before adding a new consumer.
`foundation/Universe.ts` creates and wires the managers, bindings, and `PersistenceImpl`; read
them from the universe, for example `universe.persistence`.

## Local Invariants & Anti-Patterns

### 1. Ask `isUISourceCodeOverridable()` before you offer an override

An override file is trusted on every later page load. `isUISourceCodeOverridable()` rejects
forbidden URLs, `//# sourceURL=` scripts, and cross-origin service worker responses. Put
new rejections inside it, so every caller gets them. Source-mapped files are never saved
as overrides themselves.

```ts
// ❌ BAD: any network file gets the menu item, including page-controlled sources.
if (uiSourceCode.project().type() === Workspace.Workspace.projectTypes.Network) {
  handler = this.#handleOverrideContent.bind(this, uiSourceCode, contentProvider);
}
```

```ts
// ✅ GOOD: simplified from panels/sources/PersistenceActions.ts.
if (uiSourceCode && networkPersistenceManager.isUISourceCodeOverridable(uiSourceCode)) {
  handler = this.#handleOverrideContent.bind(this, uiSourceCode, contentProvider);
}
```

### 2. Map URLs to override files only through `NetworkPersistenceManager`

`encodeEncodedPathToLocalPathParts()` escapes `..`, `*`, extra slashes, and names that
Windows rejects. If the folder and file path pass 200 characters, the file gets a hashed
`longurls/` name. `fileUrlFromNetworkUrl()` returns an empty string for "no override", for
example for a forbidden URL.

```ts
// ❌ BAD: the raw URL used as a path.
const fileUrl = Common.ParsedURL.ParsedURL.concatenate(
    project.fileSystemPath(), '/', url.replace(/^https?:\/\//, ''));
```

```ts
// ✅ GOOD: the same encoding that saveUISourceCodeForOverrides() uses.
const fileUrl = networkPersistenceManager.fileUrlFromNetworkUrl(url, /* ignoreInactive */ true);
```

### 3. Bind files through `PersistenceImpl`, one file at a time

`addBinding()` moves breakpoints from the file system copy to the network file, syncs the
working copies, and fires `Events.BindingCreated`. `removeBinding()` copies the breakpoints
back. Binding is async. In `NetworkPersistenceManager`, use `#bind()` and `#unbind()`.
They hold a `Common.Mutex.Mutex` per network file, so events for the same file do not
interleave.

```ts
// ❌ BAD: a hand-made pair. Breakpoints stay behind and no binding event fires.
fileSystemUISourceCode.setWorkingCopy(networkUISourceCode.workingCopy());
```

```ts
// ✅ GOOD: takes the per-file mutex, drops a stale pair, then calls addBinding().
await this.#bind(networkUISourceCode, fileSystemUISourceCode);
```

### 4. Ask `PersistenceImpl` whether a file is editable or bound

A network file with a binding is editable even though its project cannot write files.
Read the pair from `binding()`, `fileSystem()`, or `network()`.

```ts
// ❌ BAD: misses network files that are bound to a folder.
const isEditable = this.#uiSourceCode.project().canSetFileContent();
```

```ts
// ✅ GOOD: like panels/sources/UISourceCodeFrame.ts, with the universe's PersistenceImpl.
const isEditable = persistence.hasEditableContent(this.#uiSourceCode);
```

### 5. Automapping binds only on one unambiguous match

A wrong binding writes edits into the wrong file on disk. `Automapping` returns no status
when more than one file matches. A `snippet:` URL binds only between two `Script` files.

```ts
// ❌ BAD: picks the first of several candidates.
return new AutomappingStatus(networkSourceCode, exactMatches[0], true);
```

```ts
// ✅ GOOD: as in #createBinding().
if (exactMatches.length !== 1) {
  return null;
}
return new AutomappingStatus(networkSourceCode, exactMatches[0], true);
```

## Verification

```bash
./dt test front_end/models/persistence
autoninja -C out/Default front_end/models/persistence:foundation_unittests
./dt test "front_end/models/persistence/*.test.api.ts"
./dt lint front_end/models/persistence
```

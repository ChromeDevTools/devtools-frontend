# Workspace (`front_end/models/workspace/`)

## Overview

This module is the virtual file system of DevTools, holding projects of
`UISourceCode` files keyed by URL. It also owns working copies, ignore-listing,
the search query model, and saving files through the host. It defines no
concrete projects: [bindings](../bindings/README.md) maps scripts and
stylesheets to files, and `models/persistence` adds local folders. Script and
CDP plumbing belongs in [core/sdk](../../core/sdk/README.md).

## Public Interface & Entrypoints

`workspace.ts` is the sole public entrypoint, exposed through `:bundle`. The module
has no `-meta.ts` entrypoint. In `core/`, only the `core/sdk` test targets may
depend on it.

## Local Invariants & Anti-Patterns

### 1. Change file content only through `UISourceCode`

`UISourceCode` caches the content and fires `WorkingCopyCommitted` on itself and
on the workspace. Persistence and workspace diff listen for these events.
`WorkingCopyCommittedByUser` fires only for edits made in DevTools, not for
changes found on disk by `checkContentUpdated()`.

```ts
// ❌ BAD: writes to the project, but the cache is stale and no event fires.
void uiSourceCode.project().setFileContent(uiSourceCode, newContent, false);
```

```ts
// ✅ GOOD: updates the cache, writes to the project, and fires the events.
uiSourceCode.setWorkingCopy(newContent);
uiSourceCode.commitWorkingCopy();
```

### 2. One `UISourceCode` per URL in a project

`ProjectStore.addUISourceCode()` returns `false` when the URL already exists.
It keeps the old file and fires no event. `WorkspaceImpl.addProject()` asserts
that project IDs are unique. To rename a file, call `uiSourceCode.rename()`.
It updates the URL and fires `UISourceCodeRenamed`.

```ts
// ❌ BAD: if the URL exists, the new file is dropped without a warning.
project.addUISourceCode(project.createUISourceCode(url, contentType));
```

```ts
// ✅ GOOD: remove the old file first, so listeners see both changes.
project.removeUISourceCode(url);
project.addUISourceCode(project.createUISourceCode(url, contentType));
```

### 3. Take the security origin from `UISourceCode`, not from the URL

`UISourceCode.securityOrigin()` combines the project origin and the URL. A
fetchable URL from another origin gets an opaque origin. Source-map paths
such as `webpack://` get the script's origin. When you look up a file for a
target, pass its origin. Projects without an origin are then skipped.

```ts
// ❌ BAD: a third-party script can claim the page's origin.
const origin = SDK.SecurityOrigin.SecurityOrigin.create(uiSourceCode.url());
const file = workspace.uiSourceCodeForURL(url);
```

```ts
// ✅ GOOD: use the computed origin, and filter lookups by origin.
const origin = uiSourceCode.securityOrigin();
const file = workspace.uiSourceCodeForURL(url, targetOrigin);
```

### 4. Ask `IgnoreListManager` whether a file is ignore-listed

`isUserOrSourceMapIgnoreListedUISourceCode()` checks more than the URL. It
checks the global switch, content scripts, known third-party scripts,
anonymous scripts, and `markAsUnconditionallyIgnoreListed()`. The default
argument of `isIgnoreListed()` is the global `instance()`. Pass the manager
of your universe instead.

```ts
// ❌ BAD: misses the other rules and uses the global manager.
const ignored = new RegExp(pattern).test(uiLocation.uiSourceCode.url()) || uiLocation.isIgnoreListed();
```

```ts
// ✅ GOOD: one answer for all rules, from the injected manager.
const ignored = uiLocation.isIgnoreListed(ignoreListManager);
```

### 5. Call `FileManager.close()` after `save()`

`save()` resolves when the host saves the file, or with `null` when the user
cancels. With `InspectorFrontendHostStub`, the file is written only in
`close()`. The backend truncates the file name to 64 characters.

```ts
// ❌ BAD: with InspectorFrontendHostStub, the save never completes.
await fileManager.save(filename, contentData, true);
```

```ts
// ✅ GOOD: close the file after the save.
await fileManager.save(filename, contentData, true);
fileManager.close(filename);
```

## Verification

```bash
./dt test front_end/models/workspace
autoninja -C out/Default front_end/models/workspace:foundation_unittests
./dt test "front_end/models/workspace/*.test.api.ts"
./dt lint front_end/models/workspace
```

API tests get `workspace` and other services from the `universe` test
argument. `:foundation_unittests` is a foundation module too, so the tests
must also type-check without DOM libraries.

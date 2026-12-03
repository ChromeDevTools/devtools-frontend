# Changes panel (`front_end/panels/changes/`)

## Overview

The Changes panel is a drawer view that lists files edited in DevTools and shows one combined
diff, with copy and jump-to-file actions. Put modified-file tracking and diff logic in
`models/workspace_diff`, not here. Diff rendering belongs in `ui/components/diff_view`. See
[ui/legacy](../../ui/legacy/README.md) for widgets and [panels/sources](../sources/README.md)
for the editor that most edits come from.

## Public Interface & Entrypoints

The public barrel is `changes.ts`. Its `:bundle` target is restricted to its own targets,
entrypoints, and `devtools_panels_visibility` from [`../visibility.gni`](../visibility.gni).
Beyond that, `panels/ai_assistance` also has direct visibility to `:bundle`.

## Local Invariants & Anti-Patterns

### 1. Share one `WorkspaceDiffImpl`, and read diffs only from it

`ChangesView` calls `WorkspaceDiff.WorkspaceDiff.workspaceDiff()` once. It passes the result to
both child widgets through their `workspaceDiff` setters. The children never fetch it
themselves, so tests can pass a fresh `WorkspaceDiffImpl`. `CombinedDiffView` calls
`requestDiff()` on every `performUpdate()`. That is fine, because `requestDiff()` caches the
result until the file changes. An empty `diff` is valid (A -> B -> A), so keep that file in
the list.

```ts
// ❌ BAD: in CombinedDiffView. The child picks its own source of truth.
constructor(element?: HTMLElement, view: View = DEFAULT_VIEW) {
  super(element);
  this.#workspaceDiff = WorkspaceDiff.WorkspaceDiff.workspaceDiff();
}
```

```ts
// ✅ GOOD: ChangesView's DEFAULT_VIEW hands the same instance to both children.
html`${widget(CombinedDiffView.CombinedDiffView, {
    selectedFileUrl: input.selectedSourceCode?.url(),
    workspaceDiff: input.workspaceDiff,
})}`;
```

### 2. Keep per-file listeners in step with the modified set

Each widget adds listeners for each modified file. It must remove them when the file is no
longer modified. `ChangesSidebar` adds three `Workspace.UISourceCode.Events` listeners in
`#addUISourceCode()` and removes the same three in `#removeUISourceCode()`. Its
`workspaceDiff` setter detaches from the old instance first. `CombinedDiffView` compares the
old and new lists in `#initializeModifiedUISourceCodes()`. It listens for
`MODIFIED_STATUS_CHANGED` only between `wasShown()` and `willHide()`.

```ts
// ❌ BAD: each call adds a second listener, and old files are never released.
nextModifiedUISourceCodes.forEach(
    uiSourceCode => this.#workspaceDiff?.subscribeToDiffChange(uiSourceCode, this.requestUpdate, this));
```

```ts
// ✅ GOOD: unsubscribe files that left the set, subscribe only the new ones.
nowNonModifiedUISourceCodes.forEach(
    nonModifiedUISourceCode =>
        this.#workspaceDiff?.unsubscribeFromDiffChange(nonModifiedUISourceCode, this.requestUpdate, this));
newlyModifiedUISourceCodes.forEach(
    modifiedUISourceCode =>
        this.#workspaceDiff?.subscribeToDiffChange(modifiedUISourceCode, this.requestUpdate, this));
```

### 3. Selection goes sidebar -> `ChangesView` -> `CombinedDiffView`

`ChangesSidebar` owns the selected file. It reports every change with
`Events.SELECTED_UI_SOURCE_CODE_CHANGED`. The event mixin also sends a DOM event with the same
name. `ChangesView`'s template listens for `@SelectedUISourceCodeChanged`, so the string value
is a contract. Change both together. `CombinedDiffView` gets only a URL (`selectedFileUrl`).
When the selected file stops being modified, the sidebar picks the file before it, or else the
first file. It must report that through `#selectionChanged()`.

```ts
// ❌ BAD: no event, so ChangesView keeps a removed file as its selection.
if (uiSourceCode === this.#selectedUISourceCode) {
  this.#selectedUISourceCode = null;
}
```

```ts
// ✅ GOOD: ChangesSidebar.#removeUISourceCode() updates state and fires the event.
this.#sourceCodes.delete(uiSourceCode);
this.#selectionChanged(
    newSelection ?? this.#sourceCodes.values().next().value ?? null,
);
```

## Verification

```bash
./dt test front_end/panels/changes
autoninja -C out/Default front_end/panels/changes:unittests
./dt lint front_end/panels/changes
./dt test test/e2e/changes
```

Unit tests build their own `WorkspaceDiffImpl`. `ChangesSidebar.test.ts` has a screenshot test
(`changes/ChangesSidebar.png`). Update the golden when you change the sidebar's look.

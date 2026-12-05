# Sources panel (`front_end/panels/sources/`)

## Overview

This module owns the Sources panel: the file navigator, tabbed code editor, editor plugins,
debugger sidebar, and quick-open providers. The panel shows data without owning it, so keep
breakpoint state in `models/breakpoints` and CDP access in [core/sdk](../../core/sdk/README.md).
Keep source mapping in `models/bindings` and [stack_trace](../../models/stack_trace/README.md),
and keep files and projects in `models/workspace` and `models/persistence`. See also
[ui/legacy](../../ui/legacy/README.md) and [foundation](../../foundation/README.md).

## Public Interface & Entrypoints

The public barrel is `sources.ts` via `:bundle`, restricted to entrypoints, a few sibling panels,
and `devtools_panels_visibility` from `../visibility.gni`. A separate `components:bundle` target
at `components/components.ts` provides `HeadersView` for `.headers` files, visible only to this
module and `devtools_panels_visibility`. Ask an owner before adding a new consumer.

## Local Invariants & Anti-Patterns

### 1. Add editor features as a `Plugin`

Editor features for one kind of file go in a `Plugin` subclass. It has a `static accepts()`
check. Add it to `UISourceCodeFrame.sourceFramePlugins()`; the list order matters. Release
listeners and popovers in `dispose()`.

```ts
// ❌ BAD: a file-type special case inside UISourceCodeFrame.
if (Snippets.ScriptSnippetFileSystem.isSnippetsUISourceCode(this.uiSourceCode())) { /* ... */ }
```

```ts
// ✅ GOOD: SnippetsPlugin.ts
export class SnippetsPlugin extends Plugin {
  static override accepts(uiSourceCode: Workspace.UISourceCode.UISourceCode): boolean {
    return Snippets.ScriptSnippetFileSystem.isSnippetsUISourceCode(uiSourceCode);
  }
}
```

### 2. Reuse a tab's `UISourceCodeFrame` when the tab switches files

One `TabbedEditorContainer` tab can show several `UISourceCode`s. This happens for duplicate scripts
with the same `canonicalScriptId()` (workers, iframes) and when a network file gets a file system
binding. Find the tab's frame through `#tabViewSourceCodes` and swap it with
`#recycleUISourceCodeFrame()`; a second frame leaks in the widget cache and loses the cursor.
`UISourceCodeFrame.setUISourceCode()` is async, so ask `displayedUISourceCode()` which file the
editor shows.

```ts
// ❌ BAD: a new frame for each duplicate script. The tab's old frame leaks.
export class TabbedEditorContainer extends TabbedEditorContainerBase {
  #showFile(uiSourceCode: Workspace.UISourceCode.UISourceCode): void {
    // ...
    this.#getOrCreateSourceView(uiSourceCode);
    this.#tabViewSourceCodes.set(tabId, uiSourceCode);
  }

  #onEditorUpdate(): void {
    // ❌ BAD: uiSourceCode() changes before the editor content does.
    if (this.#currentView instanceof UISourceCodeFrame &&
        this.#currentView.uiSourceCode() !== this.#currentFile) { /* ... */ }
  }
}
```

```ts
// ✅ GOOD: TabbedEditorContainer.#showFile() and #onEditorUpdate()
export class TabbedEditorContainer extends TabbedEditorContainerBase {
  #showFile(uiSourceCode: Workspace.UISourceCode.UISourceCode): void {
    // ...
    const tabViewSourceCode = this.#tabViewSourceCodes.get(tabId) ?? canonicalSourceCode;
    const tabView = this.#getOrCreateSourceView(tabViewSourceCode);
    if (tabView instanceof UISourceCodeFrame && tabViewSourceCode !== uiSourceCode) {
      this.#recycleUISourceCodeFrame(tabView, uiSourceCode);
    }
    this.#tabViewSourceCodes.set(tabId, uiSourceCode);
  }

  #onEditorUpdate(): void {
    if (this.#currentView instanceof UISourceCodeFrame &&
        this.#currentView.displayedUISourceCode() !== this.#currentFile) { /* ... */ }
  }
}
```

### 3. Catch up `NavigatorView` when it is shown again

`NavigatorView` listens to workspace, persistence, settings, and frame attribution events only
while it is shown (`#subscribe()` and `#unsubscribe()`). A change that arrives while it is hidden
must set `#needsRegroup` or be handled by the reconcile step in `#subscribe()`. Otherwise the tree
keeps stale files, frame nodes, or badges.

```ts
// ❌ BAD: the regroup is lost when the view is hidden.
export class NavigatorView extends NavigatorViewBase {
  set projectFilter(projectFilter: ((project: Workspace.Workspace.Project) => boolean)|undefined) {
    this.#projectFilter = projectFilter;
    if (this.#subscribed) {
      this.#groupingChanged();
    }
  }
}
```

```ts
// ✅ GOOD: NavigatorView.projectFilter
export class NavigatorView extends NavigatorViewBase {
  set projectFilter(projectFilter: ((project: Workspace.Workspace.Project) => boolean)|undefined) {
    this.#projectFilter = projectFilter;
    if (this.#subscribed) {
      this.#groupingChanged();
    } else {
      this.#needsRegroup = true;
    }
    this.requestUpdate();
  }
}
```

## Verification

```bash
./dt test front_end/panels/sources
autoninja -C out/Default front_end/panels/sources:unittests
./dt lint front_end/panels/sources
./dt test test/e2e/sources
```

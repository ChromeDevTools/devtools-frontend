# Sources panel (`front_end/panels/sources/`)

## Overview

This module is the Sources panel. It holds the file navigator, the tabbed code editor, and the
debugger sidebar. The sidebar has the call stack, scope, watch, breakpoints, and threads panes.
It also has the quick-open providers and the editor plugins (debugger, CSS, coverage, snippets).

This is a `panels` module. Dependencies go `core -> models -> ui -> panels`. The panel shows
data. It does not own it. Breakpoint state lives in `models/breakpoints`. Source mapping lives in
`models/bindings` and `models/stack_trace`. Files and projects live in `models/workspace` and
`models/persistence`. CDP access lives in `core/sdk`. Put new logic of this kind in those modules,
not here. See [core/sdk](../../core/sdk/README.md),
[stack_trace](../../models/stack_trace/README.md), [foundation](../../foundation/README.md), and
[ui/legacy](../../ui/legacy/README.md).

## Public Interface & Entrypoints

| GN target | Entrypoint | Visibility | Purpose |
| :--- | :--- | :--- | :--- |
| `:bundle` | `sources.ts` | Entrypoints, a few sibling panels, `devtools_panels_visibility` | Public barrel. |
| `:meta` | `sources-meta.ts` | `"../../entrypoints/*"` | Lazy views, actions, revealers, setting UI. |
| `:sources` | — (implementation) | — | `devtools_ui_module` with all non-test `.ts` files. |
| `:css_files` | — | — | `generate_css` for the panel's `.css` files. |
| `components:bundle` | `components/components.ts` | This module, `devtools_panels_visibility` | `HeadersView` for `.headers` files. |
| `:unittests`, `components:unittests` | — | — | Unit tests. |

`BUILD.gn` has the exact `visibility` lists. `devtools_panels_visibility` comes from
`../visibility.gni`. Ask an owner before you add a new consumer.

`sources.ts` defines the public surface. Files it does not re-export are internal.

- **Key classes:**
  - `SourcesPanel` (`SourcesPanel.ts`): the panel singleton, its revealers, and action delegates.
  - `SourcesView` (`SourcesView.ts`): the editor area. It wraps `TabbedEditorContainer`.
  - `UISourceCodeFrame` (`UISourceCodeFrame.ts`): one editor tab. It loads the `Plugin`s.
  - `DebuggerPlugin` (`DebuggerPlugin.ts`): breakpoint gutter, inline values, paused line.
  - `NavigatorView` (`NavigatorView.ts`): the file tree. `SourcesNavigator.ts` adds the
    Page, Workspace, Overrides, Content scripts, and Snippets tabs.
  - `BreakpointsView`, `CallStackSidebarPane`, `ScopeChainSidebarPane`,
    `WatchExpressionsSidebarPane`: the debugger sidebar panes.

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

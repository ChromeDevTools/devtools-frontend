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

### 1. Keep `sources-meta.ts` lazy

The meta file runs at startup. It must not load the panel code. Use `import type` and the
`loadSourcesModule()` helper. Use `maybeRetrieveContextTypes()` for `contextTypes()`.

```ts
// ❌ BAD: a value import pulls the whole panel into the startup bundle.
import * as Sources from './sources.js';
```

```ts
// ✅ GOOD: type-only import, and load the module on first use.
import type * as Sources from './sources.js';

UI.ActionRegistration.registerActionExtension({
  actionId: 'sources.close-all',
  // ...
  async loadActionDelegate() {
    const Sources = await loadSourcesModule();
    return new Sources.SourcesView.ActionDelegate();
  },
});
```

### 2. Use injected dependencies, not `.instance()`

Widgets with injected dependencies, like `NavigatorView`, declare
`static override readonly INJECT`. They take `UI.Widget.WidgetDependencies` in the constructor.
Once a dependency is injected, use the field everywhere. Mixing it with `.instance()` can read
two different objects in tests and in other universes. Compute view data
in `performUpdate()` and pass it through `ViewInput`. Don't look up services inside the view.

```ts
// ❌ BAD: NavigatorView has #networkPersistenceManager, but this calls the global.
const manager = Persistence.NetworkPersistenceManager.NetworkPersistenceManager.instance();
const isHeaderOverride = manager.isActiveHeaderOverrides(uiSourceCode);
```

```ts
// ✅ GOOD: use the injected field, then pass the result to the view.
const isHeaderOverride = this.#networkPersistenceManager.isActiveHeaderOverrides(uiSourceCode);
```

### 3. Read settings through descriptors

Settings are declared as `SettingDescriptor`s, for example in `ui/settings/SourcesSettings.ts`
or `core/sdk/SDKSettings.ts`. Resolve them by descriptor. Register their Settings UI in
`sources-meta.ts` with `SettingsUI.SettingUIRegistration.register`.

```ts
// ❌ BAD: repeats the key and default of the descriptor, and the setting gets no type.
const groupByFolder = settings.createSetting('navigator-group-by-folder', true);
```

```ts
// ✅ GOOD: resolve the typed descriptor.
const groupByFolder =
    settings.resolve(SettingsUI.SourcesSettings.navigatorGroupByFolderSettingDescriptor);
```

### 4. Add editor features as a `Plugin`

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

### 5. Tests use `TestUniverse`, not `forceNew` singletons

Take models from `TestUniverse` and pass them to the widget. If production code still calls
`.instance()`, stub it to return the universe object. Don't create globals with `forceNew`.

```ts
// ❌ BAD: replaces the global singleton. TestUniverse already has a breakpointManager.
Breakpoints.BreakpointManager.BreakpointManager.instance({forceNew: true, /* ... */});
```

```ts
// ✅ GOOD: DebuggerPausedMessage.test.ts ('recurring pause actions').
const universe = new TestUniverse();
const pausedMessage = new Sources.DebuggerPausedMessage.DebuggerPausedMessage(undefined, [
  universe.eventBreakpointsManager,
  universe.debuggerWorkspaceBinding,
  universe.breakpointManager,
  universe.settings,
]);
```

## Verification

```bash
./dt test front_end/panels/sources
autoninja -C out/Default front_end/panels/sources:unittests
./dt lint front_end/panels/sources
./dt test test/e2e/sources
```

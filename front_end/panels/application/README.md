# Application panel (`front_end/panels/application/`)

## Overview

This module is the Application panel. Its sidebar tree lists the manifest, service workers,
storage (local, session, extension, IndexedDB, cookies, cache storage, storage buckets), and
background services. It also lists frames and their resources, back/forward cache, preloading,
reporting, and other per-site features. Selecting a tree item shows a view in the main area.

This is a `panels` module. Dependencies go `core -> models -> ui -> panels`. CDP access and shared
models live in [core/sdk](../../core/sdk/README.md). A few panel-only models still live here
(`IndexedDBModel`, `BackgroundServiceModel`, `ExtensionStorageModel`). They are `SDKModel`s with
`autostart: false`. Put a model in `core/sdk` if another panel needs it. The Ask AI storage
context comes from [ai_assistance](../../models/ai_assistance/README.md). Widgets follow
[ui/legacy](../../ui/legacy/README.md).

## Public Interface & Entrypoints

| GN target | Entrypoint | Visibility | Purpose |
| :--- | :--- | :--- | :--- |
| `:bundle` | `application.ts` | This module, entrypoints, the AI assistance panel, `devtools_panels_visibility` | Public barrel. Re-exports `components` as `Components`. |
| `:meta` | `application-meta.ts` | `"../../entrypoints/*"` | Lazy panel view, Clear site data and background-service actions, revealers. |
| `:application` | — (`devtools_ui_module`) | — | Panel implementation files in this directory, plus `preloading/PreloadingView.ts`. |
| `:css_files` | — | — | `generate_css` for the panel's `.css` files. |
| `components:bundle` | `components/components.ts` | This module, component docs, `devtools_panels_visibility` | Sub-views such as `BackForwardCacheView`, `ReportsGrid`, `StorageMetadataView`. |
| `preloading/helper:bundle` | `preloading/helper/helper.ts` | This module, preloading code, component docs, `devtools_panels_visibility` | `PreloadingForward` reveal types. Small enough for the meta file. |
| `preloading/components:bundle` | `preloading/components/components.ts` | This module, component docs, `devtools_panels_visibility` | Preloading grids and detail views. |
| `:unittests`, `components:unittests`, `preloading/components:unittests` | — | — | Unit tests. |

`BUILD.gn` (and the `BUILD.gn` in each subdirectory) has the exact `visibility` lists.
`devtools_panels_visibility` comes from `../visibility.gni`. Ask an owner before you add a new
consumer.

`application.ts` defines the public surface. Files it does not re-export are internal.

- **Key classes:**
  - `ResourcesPanel` (`ResourcesPanel.ts`): the panel singleton, its main view slot, and most
    revealers.
  - `ApplicationPanelSidebar` (`ApplicationPanelSidebar.ts`): the sidebar tree. It observes
    targets and models, and holds most tree element classes.
  - `ApplicationPanelTreeElement`, `ExpandableApplicationPanelTreeElement`
    (`ApplicationPanelTreeElement.ts`): base classes for sidebar items and category headers.
  - `StorageView` (`StorageView.ts`): the Storage overview. Its `ActionDelegate` clears site data.
  - `KeyValueStorageItemsView` (`KeyValueStorageItemsView.ts`): base view for key-value storage.
  - `IndexedDBModel` (`IndexedDBModel.ts`): the IndexedDB `SDKModel`. `IndexedDBViews.ts` shows it.

## Local Invariants & Anti-Patterns

### 1. Sidebar items extend `ApplicationPanelTreeElement` and have a stable `itemURL`

`onselect()` saves the `itemURL` path in the `resources-last-selected-element-path` setting.
After a reload, `ApplicationPanelSidebar` uses it to select the same item again. The base
`itemURL` getter throws unless a URL was set. Create the view on first select and show it with `showView()`.

```ts
// ❌ BAD: a plain TreeElement. Its selection is not restored after a reload.
class ServiceWorkersTreeElement extends UI.TreeOutline.TreeElement { /* ... */ }
```

```ts
// ✅ GOOD: ApplicationPanelSidebar.ts
export class ServiceWorkersTreeElement extends ApplicationPanelTreeElement {
  override get itemURL(): Platform.DevToolsPath.UrlString {
    return 'service-workers://' as Platform.DevToolsPath.UrlString;
  }
  override onselect(selectedByUser?: boolean): boolean {
    super.onselect(selectedByUser);
    if (!this.view) {
      this.view = new ServiceWorkersView();
    }
    this.showView(this.view);
    return false;
  }
}
```

### 2. Show async views with `scheduleShowView()`

`ResourcesPanel` has one view slot. `scheduleShowView()` drops a view whose promise was
replaced by a newer selection. Awaiting the view yourself can show a stale preview.

```ts
// ❌ BAD: if the user selects another item first, this overwrites it.
const view = await SourceFrame.PreviewFactory.PreviewFactory.createPreview(this.resource, this.resource.mimeType);
this.panel.showView(view);
```

```ts
// ✅ GOOD: FrameResourceTreeElement.onselect().
void this.panel.scheduleShowView(this.preparePreview());
```

### 3. Key-value storage views extend `KeyValueStorageItemsView`

The base class owns the toolbar, the data grid, the preview split, and `StorageMetadataView`.
Subclasses only connect a storage backend.

```ts
// ❌ BAD: a new grid and toolbar copy the base class.
export class ExtensionStorageItemsView extends UI.Widget.VBox { /* own data grid */ }
```

```ts
// ✅ GOOD: DOMStorageItemsView.ts
export class DOMStorageItemsView extends KeyValueStorageItemsView {
  protected setItem(key: string, value: string): void {
    this.domStorage?.setItem(key, value);
  }
  protected removeItem(key: string): void {
    this.domStorage?.removeItem(key);
  }
  // ... createPreview()
}
```

### 4. Check AI actions with `hasAction()` first

AI assistance actions are registered only when AI is available. `getAction()` throws for a
missing action. Use `createAiButton()` on tree elements. It does this check for you.

```ts
// ❌ BAD: throws when AI assistance is off.
void UI.ActionRegistry.ActionRegistry.instance()
    .getAction('ai-assistance.storage-floating-button').execute();
```

```ts
// ✅ GOOD: DOMStorageItemsView.onAiButtonClick().
const actionRegistry = UI.ActionRegistry.ActionRegistry.instance();
if (actionRegistry.hasAction('ai-assistance.storage-floating-button')) {
  void actionRegistry.getAction('ai-assistance.storage-floating-button').execute();
}
```

## Verification

```bash
./dt test front_end/panels/application
autoninja -C out/Default front_end/panels/application:unittests
./dt lint front_end/panels/application
./dt test test/e2e/application
```

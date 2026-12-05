# Application panel (`front_end/panels/application/`)

## Overview

This module owns the Application panel, including its sidebar tree and views for manifests, service
workers, site storage, and background services. It also covers frames and resources, back/forward
cache, preloading, and reporting.

Shared CDP access and models belong in [core/sdk](../../core/sdk/README.md); panel-only `SDKModel`s
with `autostart: false` stay here unless another panel needs them. Ask AI storage context comes
from [ai_assistance](../../models/ai_assistance/README.md), and widgets follow
[ui/legacy](../../ui/legacy/README.md).

## Public Interface & Entrypoints

The public barrel is `application.ts`, which also re-exports `components` as `Components`. Separate
sub-bundles live at `components/components.ts`, `preloading/components/components.ts`, and
`preloading/helper/helper.ts`; the helper bundle keeps `PreloadingForward` reveal types small
enough for `application-meta.ts`. Outside this module, visibility is restricted to
`devtools_panels_visibility` plus entrypoints and the AI assistance panel for `application.ts`, or
component docs for sub-bundles; ask an owner before adding a new consumer.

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

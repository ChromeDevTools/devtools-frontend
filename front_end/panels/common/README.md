# Shared Panel Components (`front_end/panels/common/`)

## Overview

This module holds UI pieces that more than one panel needs. It is in the `panels` layer, so it may
depend on `core`, `models`, and `ui`, but nothing in those layers may depend on it.

It has three main parts:

- The Chrome extensions API host: `ExtensionServer`, `ExtensionPanel`, and `ExtensionView`.
- Status bar and overlay widgets: comments (`CommentsOverlayWidget`, `CommentThreadWidget`,
  `CommentsStatusBarPill`) and changed settings (`StateChangesStatusBarPills`).
- Small shared helpers: `DOMLinkifier`, `PersistenceUtils`, `CPUThrottlingOption`,
  `BadgeNotification`, `GdpSignUpDialog`, and `AiCodeCompletionSummaryToolbar`.

Do not put data models here. Code that does not render UI belongs in `front_end/models/`. Code
that only one panel uses belongs in that panel. For dependency injection, see
[foundation/README.md](../../foundation/README.md). For widget patterns, see
[ui_engineering.md](../../../docs/ui_engineering.md).

## Public Interface & Entrypoints

| GN target | Entrypoint | Visibility | Purpose |
| :--- | :--- | :--- | :--- |
| `:bundle` | `common.ts` | Sibling panels, the main entrypoint, tests, `devtools_panels_visibility` | Public surface for panels, the main entrypoint, and tests. |
| `:meta` | `common-meta.ts` | `"../../entrypoints/*"` | Lazy registrations for comments and changed-settings UI. |
| `:common` | — (`devtools_ui_module`) | — | All implementation sources. |
| `:css_files` | — (`generate_css`) | — | The `.css` files, compiled to `.css.js`. |
| `:unittests` | — (`devtools_ui_module`, `testonly`) | — | The `*.test.ts` files. |

`BUILD.gn` has the exact `visibility` lists. `devtools_panels_visibility` comes from
`../visibility.gni`. Ask an owner before you add a new consumer.

`common.ts` defines the public surface. Files it does not re-export are internal.

- **Key classes:**
  - `ExtensionServer` (`ExtensionServer.ts`): a singleton (`ExtensionServer.instance()`). It answers
    extension API messages. It checks access to page data against the extension's `HostsPolicy`.
  - `ExtensionPanel`, `ExtensionSidebarPane`, `ExtensionButton` (`ExtensionPanel.ts`): panels,
    sidebars, and toolbar buttons that extensions add.
  - `ExtensionView`, `ExtensionNotifierView` (`ExtensionView.ts`): the extension iframe hosts.
  - `CommentsOverlayWidget` (`CommentsOverlayWidget.ts`): the comment mode overlay. The same file
    has `ActionDelegate`, `ButtonProvider`, `ThreadRevealer`, and `ContextMenuProvider`.
  - `StateChangesStatusBarPills` (`StateChangesStatusBarPills.ts`): one status bar pill for each
    changed setting, with reveal and reset actions.

## Local Invariants & Anti-Patterns

### 1. Check host permissions before the extension server touches page data

Every `ExtensionServer` handler that reads or reveals page data must first check host permissions.
Use the `extensionAllowedOn*` helpers, such as `extensionAllowedOnURL`, `extensionAllowedOnTarget`,
or `extensionAllowedOnContentProvider`. Do the check before any "not found" result, so an
extension cannot probe for URLs it may not see.

```ts
// ❌ BAD: reveals the resource first and leaks "not found" before the policy check.
const uiSourceCode = Workspace.Workspace.WorkspaceImpl.instance().uiSourceCodeForURL(message.url);
if (!uiSourceCode) {
  return this.status.E_NOTFOUND(message.url);
}
void Common.Revealer.reveal(uiSourceCode.uiLocation(message.lineNumber, message.columnNumber));
```

```ts
// ✅ GOOD: check permission before any reveal or "not found" result (see onOpenResource).
if (uiSourceCode && !this.extensionAllowedOnContentProvider(uiSourceCode, port)) {
  return this.status.E_FAILED('Permission denied');
}
if (!uiSourceCode && !this.extensionAllowedOnURL(message.url, port)) {
  return this.status.E_FAILED('Permission denied');
}
```

### 2. Inject models into widgets; do not create or look them up

New widgets declare their models in `static INJECT` and get them through
`UI.Widget.WidgetDependencies`. The `loadView(universe)` callback in `common-meta.ts` passes them
from the universe. Do not add new `instance()` lookups or private model copies.

```ts
// ❌ BAD: a private CommentManager does not share threads with the rest of the universe.
return new CommonModule.CommentsStatusBarPill.CommentsStatusBarPill(
    undefined, [new CommentManager.CommentManager.CommentManager()]);
```

```ts
// ✅ GOOD: use the universe that loadView receives.
async loadView(universe) {
  const CommonModule = await loadCommonModule();
  return new CommonModule.CommentsStatusBarPill.CommentsStatusBarPill(
      undefined, [universe.commentManager]);
},
```

### 3. Gate `common-meta.ts` registrations by host config

The comments and natural-language features ship behind host config. Every view, action, and
toolbar registration for them in `common-meta.ts` has a `condition`, such as
`isCommentsEnabled`. Don't check the flag inside the widget instead.

```ts
// ❌ BAD: the pill is registered for everyone and hides itself at runtime.
UI.ViewManager.registerViewExtension({
  location: UI.ViewManager.ViewLocationValues.STATUS_BAR,
  id: 'comments-status-bar-pill',
  // ...
});
```

```ts
// ✅ GOOD: common-meta.ts
UI.ViewManager.registerViewExtension({
  location: UI.ViewManager.ViewLocationValues.STATUS_BAR,
  id: 'comments-status-bar-pill',
  order: 1,
  condition: isCommentsEnabled,
  // ...
});
```

### 4. Scope all light DOM styles

Most widgets here render into the light DOM. `DOMLinkifier` is an exception and uses shadow DOM.
Every light DOM stylesheet must sit inside `@scope to (devtools-widget > *)`. Shared sheets such as
`Input.textInputStyles` need their own scoped `<style>`. The
`@devtools/no-unscoped-light-dom-styles` lint rule enforces this.

```ts
// ❌ BAD: Input.textInputStyles leaks into the rest of the page.
html`<style>${Input.textInputStyles}${commentThreadWidgetStyles}</style>`;
```

```ts
// ✅ GOOD: scope the shared sheet, and keep the module sheet separate.
html`<style>@scope to (devtools-widget > *) { ${Input.textInputStyles} }</style>
     <style>${commentThreadWidgetStyles}</style>`;
```

### 5. Keep views pure and injectable

Presenters take `view: View = DEFAULT_VIEW` in the constructor and call `this.#view(...)` from
`performUpdate()`. The view only maps `ViewInput` to a Lit template. Unit tests replace it with a
stub.

```ts
// ❌ BAD: the presenter renders directly, so tests cannot stub the view.
override performUpdate(): void {
  render(html`<div>${this.#commentManager.getCommentThreads().length}</div>`, this.contentElement);
}
```

```ts
// ✅ GOOD: compute ViewInput, then hand it to the injected view (CommentsStatusBarPill).
override performUpdate(): void {
  const viewInput: ViewInput = {threads, unseenResponseCount, onPillClick: this.#handlePillClick};
  this.#view(viewInput, undefined, this.contentElement);
}
```

## Verification

```bash
./dt test front_end/panels/common
autoninja -C out/Default front_end/panels/common:unittests
./dt lint front_end/panels/common
```

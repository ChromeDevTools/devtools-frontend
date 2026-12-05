# Shared Panel Components (`front_end/panels/common/`)

## Overview

This module owns UI pieces shared by more than one panel: the Chrome extensions API host, comments
and changed-settings widgets, and small shared helpers. Data models and other non-UI code belong in
`front_end/models/`. Code used by only one panel belongs in that panel. For dependency injection,
see [foundation/README.md](../../foundation/README.md).

## Public Interface & Entrypoints

Import this module through the public barrel `common.ts`. Visibility on `:bundle` is limited to
sibling panels, the main entrypoint, tests, and `devtools_panels_visibility`, so ask an owner
before adding a new consumer. The `:meta` entrypoint `common-meta.ts` is visible only to
`../../entrypoints/*` for lazy registrations of comments and changed-settings UI.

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

### 2. Gate `common-meta.ts` registrations by host config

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

### 3. Scope all light DOM styles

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


## Verification

```bash
./dt test front_end/panels/common
autoninja -C out/Default front_end/panels/common:unittests
./dt lint front_end/panels/common
```

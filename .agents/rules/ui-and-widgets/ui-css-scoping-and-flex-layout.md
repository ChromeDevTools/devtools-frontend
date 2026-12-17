---
name: devtools/ui-and-widgets/ui-css-scoping-and-flex-layout
rubric: readability
severity: should_fix
---

**Rule.** Scope light-DOM stylesheets with `@scope to (devtools-widget > *)` and align elements using flexbox or grid rather than competing margin and position offsets
- **Look for**: Adding files to the `@devtools/no-unscoped-light-dom-styles` `burndown` list in `eslint.config.mjs`, leaving Light DOM stylesheets without top-level `@scope to (devtools-widget > *)` blocks, blindly converting `:host` to `:scope` in a Light DOM stylesheet (delete dead `:host` rules when no ancestor shadow root exists up to `document.body`; if an ancestor shadow root exists, `:host` targeted that ancestor's shadow host rather than this widget's container, so move rules still needed on the ancestor host to its Shadow DOM stylesheet and only use `:scope` when migrating a Shadow DOM widget itself to Light DOM or intentionally styling this widget's root), placing `<style>${styles}</style>` inside a widget's root wrapper `<div>` or leaving scoping-root classes (such as `container: {classes: [...]}`) un-anchored instead of placing `<style>` above the wrapper or qualifying them with `:scope.my-class`, injecting redundant `inspectorCommonStyles` or `textButtonStyles` into Light DOM views, relying on `(devtools-widget > *)` to stop at imperatively attached `childWidget.show(container)` legacy children, using `<devtools-widget ${widget(UI.Widget.VBox)}>` (which creates a lower `@scope` boundary) or imperative `Directives.ref(...)` construction (which bypasses `registerWidgetConfig` and lifecycle tracking) instead of `<div ${widget(UI.Widget.VBox)}>` for layout-only `VBox` containers whose parent-owned DOM must stay in `@scope`, parent Light DOM rules targeting elements slotted into a Shadow DOM `<devtools-widget>` child (stopped by the `devtools-widget > *` boundary, unlike Shadow DOM custom elements such as `<devtools-split-view>` or `<devtools-tabbed-pane>` where parent `@scope` still matches) instead of moving them to the child's sheet with `::slotted(...)` when the child `<devtools-widget>` owns that slot contract (do not move parent-specific classes into a shared child widget's sheet or use `::slotted(...)` for non-top-level descendants), `<style>` tags targeting `<devtools-data-grid>` shadow-DOM internals placed outside `<devtools-data-grid>` instead of inside `<table>` (keep `<style>` outside when styling the `<devtools-data-grid>` host or sibling Light DOM nodes), keeping `:host-context(...)` or nested-widget `<devtools-tree .template>` rules in a Light DOM sheet instead of splitting them into a `*Tree.css` file, redundant `@scope to (devtools-widget > *)` wrappers on shadow-DOM (`useShadowDom: 'pure'` or `useShadowDom: true`) widgets that have no child `<devtools-widget>` elements and are not shared with Light DOM views, `<devtools-widget>` (`.widget` / `.flex-auto`, `flex: 1 1 auto`) placed inside horizontal flex rows (such as headers or toolbars) without `flex: none` causing unwanted stretching, or CSS rules combining `vertical-align`, negative `margin-top`, and pixel offsets to center icons and buttons, or raw `px` values in `.css` files where a matching `--sys-size-*` token exists in `front_end/design_system_tokens.css` (and negative sizes not using `calc(-1 * var(--sys-size-X))`, per `docs/styleguide/ux/styles.md`).
- **Do not flag**: Shadow DOM component stylesheets where `:host` scoping is native. `<style>${styles}</style>` interpolations of `*.css.js` default imports in Lit templates (generated `.css.js` files export plain CSS strings, not `CSSStyleSheet` objects, and `<style>${...}</style>` is the standard replacement for deprecated `registerRequiredCSS`). Wrapping a `.css` file directly in `@scope to (devtools-widget > *)` when shared between Light DOM and `useShadowDom` / `useShadowDom: 'pure'` widgets (`:scope` resolves to the shadow host or inner `.widget` container and preserves CSS hot reload). Declarative `<div ${widget(UI.Widget.VBox)}>` for layout-only `VBox` containers that keep parent-owned DOM inside `@scope`. A `<style>` outside `<devtools-data-grid>` when styling the `<devtools-data-grid>` host element or sibling Light DOM nodes. Light DOM `<style>${styles}</style>` inside `<devtools-data-grid>`'s `<table>` wrapped in `@scope` (`DataGridElement` clones and syncs it into its shadow root), or unscoped `<style>` inside ``<devtools-data-grid .template=${html`...`}>`` (inert `<template>` fragment exempted by `@devtools/no-unscoped-light-dom-styles`). Splitting `<devtools-tree .template>` rules into a separate `*Tree.css` file so the Light DOM sheet can use `@scope`. Removing scoped files from the `@devtools/no-unscoped-light-dom-styles` `burndown` list. `0`, media/container query breakpoints, or inline test fixture styles when checking `--sys-size-*` usage.
- **Enforced by lint (do not re-flag)**: `plugin/check_scope_selectors`, `@devtools/no-unscoped-light-dom-styles`, `@devtools/no-imperative-dom-api`

**Why.** Unscoped selectors in Light DOM stylesheets leak across the DevTools document. Because `<devtools-widget>` defaults to `flex: 1 1 auto`, omitting `flex: none` stretches inline widgets inside horizontal toolbars and headers, while combining `vertical-align`, negative margins, and `position: relative` offsets creates brittle layouts that break under font scaling or zoom.

## Examples

Bad:

```css
/* Unscoped Light DOM rules */
.widget-container {
  display: block;
}

@scope to (devtools-widget > *) {
  .action-icon {
    vertical-align: middle;
    margin-top: -2px;
    position: relative;
    bottom: 1px;
  }
}
```

Good:

```css
/* Properly scoped Light DOM stylesheet */
@scope to (devtools-widget > *) {
  :scope {
    display: flex;
    align-items: center;
  }

  .item {
    /* Use theme-aware design tokens instead of ancestor theme selectors */
    color: var(--sys-color-on-surface);
  }

  .action-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }
}
```

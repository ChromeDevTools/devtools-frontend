---
name: devtools/ui-and-widgets/ui-css-scoping-and-flex-layout
rubric: readability
severity: should_fix
---

**Rule.** Scope light-DOM stylesheets with `@scope to (devtools-widget > *)` and align elements using flexbox or grid rather than competing margin and position offsets
- **Look for**: Adding files to the `@devtools/no-unscoped-light-dom-styles` `burndown` list in `eslint.config.mjs`, leaving Light DOM stylesheets without top-level `@scope to (devtools-widget > *)` blocks, injecting redundant `inspectorCommonStyles` or `textButtonStyles` into Light DOM views, relying on `(devtools-widget > *)` to stop at imperatively attached `childWidget.show(container)` legacy children, redundant `@scope to (devtools-widget > *)` wrappers on shadow-DOM (`useShadowDom: 'pure'` or `useShadowDom: true`) widgets that have no child `<devtools-widget>` elements and are not shared with Light DOM views, `<devtools-widget>` (`.widget` / `.flex-auto`, `flex: 1 1 auto`) placed inside horizontal flex rows (such as headers or toolbars) without `flex: none` causing unwanted stretching, or CSS rules combining `vertical-align`, negative `margin-top`, and pixel offsets to center icons and buttons.
- **Do not flag**: Shadow DOM component stylesheets where `:host` scoping is native. `<style>${styles}</style>` interpolations of `*.css.js` default imports in Lit templates (generated `.css.js` files export plain CSS strings, not `CSSStyleSheet` objects, and `<style>${...}</style>` is the standard replacement for deprecated `registerRequiredCSS`). Wrapping a `.css` file directly in `@scope to (devtools-widget > *)` when shared between Light DOM and `useShadowDom` / `useShadowDom: 'pure'` widgets (`:scope` resolves to the shadow host or inner `.widget` container and preserves CSS hot reload). Removing scoped files from the `@devtools/no-unscoped-light-dom-styles` `burndown` list.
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

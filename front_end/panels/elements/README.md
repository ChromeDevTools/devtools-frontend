# Elements panel (`front_end/panels/elements/`)

## Overview

This module is the Elements panel. It shows the DOM tree, the Styles and Computed panes, and the
other Elements sidebar panes (Layout, Event Listeners, Properties). It can also show the
accessibility tree in place of the DOM tree.
It is in the `panels` layer, so it may depend on `core`, `models`, and `ui`, but not the other way
round (`core -> models -> ui -> panels`).

The panel shows data. It does not own it. CDP data access belongs in
[`core/sdk`](../../core/sdk/README.md) (`SDK.DOMModel`, `SDK.CSSModel`). Logic that joins several
domains, or that has no UI, belongs in `models/` (for example `models/elements` or
`models/computed_style`). Reusable leaf components live in the separate `components/` module, which
has its own `BUILD.gn`.

## Public Interface & Entrypoints

| GN target | Entrypoint | Visibility | Purpose |
| :--- | :--- | :--- | :--- |
| `:bundle` | `elements.ts` | Entrypoints, a few sibling panels, AI assistance, component docs, `devtools_panels_visibility` | Public barrel. |
| `:meta` | `elements-meta.ts` | Entrypoints, testing | Lazy views, `elements.*` actions, setting UIs, revealers, toolbar items. |
| `:elements` | — (implementation, `devtools_ui_module`) | Component docs | All implementation sources. CSS comes from `:css_files` (`generate_css`). |
| `:unittests` | — (`devtools_ui_module`, `testonly`) | — | Unit tests (`*.test.ts`). |

`BUILD.gn` has the exact `visibility` lists. Ask an owner before you add a new consumer.

`elements.ts` defines the public surface. Files it does not re-export are internal.

- **Key classes:**
  - `ElementsPanel` (`ElementsPanel.ts`): the panel. It also holds `DOMNodeRevealer`,
    `CSSPropertyRevealer`, `ContextMenuProvider`, and `NodeComputedStyles`.
  - `DOMTreeWidget` (`DOMTreeWidget.ts`): the DOM tree view.
  - `StylesSidebarPane` (`StylesSidebarPane.ts`) and `StylePropertyTreeElement`
    (`StylePropertyTreeElement.ts`): the Styles pane and one CSS declaration in it.
  - `Renderer` and `RenderingContext` (`PropertyRenderer.ts`): render a parsed CSS value through
    per-match renderers.
  - `ComputedStyleWidget` (`ComputedStyleWidget.ts`) and `LayoutPane` (`LayoutPane.ts`): the
    Computed and Layout sidebar panes.

## Local Invariants & Anti-Patterns

### 1. Keep `elements-meta.ts` lazy

The meta file loads at startup. Load the module inside the `load*` callbacks through
`loadElementsModule()`. Use `maybeRetrieveContextTypes()` for `contextTypes()`.

```ts
// ❌ BAD: uses the statically imported module, so the whole panel loads with the meta file.
async loadRevealer() {
  return new Elements.ElementsPanel.CSSPropertyRevealer();
},
```

```ts
// ✅ GOOD: load the module only when the revealer is needed.
async loadRevealer() {
  const Elements = await loadElementsModule();
  return new Elements.ElementsPanel.CSSPropertyRevealer();
},
```

### 2. Use the injected `TargetManager` and `Settings`

`loadView(universe)` passes `targetManager` and `settings` to `ElementsPanel.instance()`. Inside
the panel, use `this.#targetManager` and `this.#settings`, not the global singletons. See
[foundation/README.md](../../foundation/README.md) for `DevToolsUniverse`.

```ts
// ❌ BAD: reaches for global singletons and ignores the universe.
const domModels =
    SDK.TargetManager.TargetManager.instance().models(SDK.DOMModel.DOMModel, {scoped: true});
```

```ts
// ✅ GOOD: use the dependencies passed to the ElementsPanel constructor.
const domModels = this.#targetManager.models(SDK.DOMModel.DOMModel, {scoped: true});
```

### 3. Use setting descriptors, not string names

Read settings through a `SettingDescriptor` from `SettingsUI.ElementsSettings` (or
`SDK.SDKSettings` when `core` code also uses it). Register a user-visible setting in
`elements-meta.ts` with `SettingsUI.SettingUIRegistration.register`. See
[core/common/README.md](../../core/common/README.md).

```ts
// ❌ BAD: string-named setting created ad hoc (legacy code in ComputedStyleWidget.ts).
const groupSetting =
    Common.Settings.Settings.instance().createSetting('group-computed-styles', false);
```

```ts
// ✅ GOOD: resolve a typed descriptor through the injected Settings.
const domWordWrapSetting =
    this.#settings.resolve(SettingsUI.ElementsSettings.domWordWrapSettingDescriptor);
```

### 4. Pass `RenderingCallbacks` explicitly to child renderers

A parent renderer in `PropertyRenderer.ts` learns its children's colors or angles only through
`Renderer.render(nodes, context, callbacks)`. Nested `render()` calls do not inherit
`context.callbacks`.

```ts
// ❌ BAD: expects the child to report its color, but passes no callbacks.
const renderedFallback = Renderer.render(match.fallback, context);
```

```ts
// ✅ GOOD: the parent passes onColor; the child calls it from context.callbacks.
const renderedFallback = Renderer.render(match.fallback, context, {onColor});
// In the child renderer:
const {onColor} = context.callbacks;
onColor?.(color ?? null, match);
```

## Verification

```bash
./dt test front_end/panels/elements
autoninja -C out/Default front_end/panels/elements:unittests
./dt lint front_end/panels/elements
./dt test test/e2e/elements
```

`./dt lint` runs `@devtools/no-unscoped-light-dom-styles`. New Light DOM widget CSS must be
wrapped in `@scope to (devtools-widget > *)` (see `layersWidget.css`). Do not add files to its
burndown list in `eslint.config.mjs`. See the Styling section of
[ui_engineering.md](../../../docs/ui_engineering.md).

The `components/` module has its own tests:
`autoninja -C out/Default front_end/panels/elements/components:unittests`.

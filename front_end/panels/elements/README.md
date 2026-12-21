# Elements panel (`front_end/panels/elements/`)

## Overview

The Elements panel shows the DOM tree or accessibility tree, along with the Styles, Computed,
Layout, Event Listeners, and Properties panes. CDP data access belongs in
[`core/sdk`](../../core/sdk/README.md) (`SDK.DOMModel`, `SDK.CSSModel`). Non-UI and cross-domain
logic belongs in `models/`, such as `models/elements` and `models/computed_style`. Reusable leaf
components belong in `components/`.

## Public Interface & Entrypoints

The public barrel is `elements.ts` (`:bundle`). Its visibility is restricted to entrypoints, a few
sibling panels, AI assistance, component docs, and `devtools_panels_visibility`, so ask an owner
before adding a new consumer. The internal `:elements` target is also visible to component docs,
and `components/` is a separate module with its own `BUILD.gn`.

## Local Invariants & Anti-Patterns

### 1. Pass `RenderingCallbacks` explicitly to child renderers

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

### 2. Build Styles pane tooltip ids with `getTooltipId()`

`Tooltip` finds its anchor by id inside the whole Styles pane, and it throws on duplicate ids. One rule
can declare the same property many times. So ids come from the `IdFactory` chain in
`StylePropertiesSection` and `StylePropertyTreeElement`, through `getTooltipId()`. Expanded longhands
get a `'longhand'` subfactory and pass the shorthand name, so earlier copies of the shorthand count too.
During live edits, `CSSStyleDeclaration.#reinitialize()` replaces `allProperties()`, so unedited siblings
keep stale `CSSProperty` references where `indexOf()` returns `-1`. Use `property.index` when `indexOf()`
returns `-1`, and key stale properties under `'stale'` in `getTooltipId()` so shifted indices cannot collide.

```ts
// ❌ BAD: `onpopulate()` reuses the shorthand's factory for child longhands, and `#updateTitle()`
// ignores the shorthand. `margin-top: 5px; margin: var(--m);` then gives two `property-doc`
// tooltips the same id.
// In onpopulate():
const item = new StylePropertyTreeElement({/* ... */ styleTooltipIdFactory: this.#styleTooltipIdFactory});
// In #updateTitle():
const tooltipId = getTooltipId(this.tooltipIdFactory, 'property-doc', this.property);
```

```ts
// ✅ GOOD: `onpopulate()` passes a per-shorthand subfactory (using `this.property.index` when
// `this.property` is stale after a live edit), and `#updateTitle()` includes the shorthand name.
// In onpopulate():
const indexInStyle = this.style.allProperties().indexOf(this.property);
const ownIndex = indexInStyle !== -1 ? indexInStyle : this.property.index;
const longhandTooltipIdFactory = this.#styleTooltipIdFactory.subfactory('longhand', ownIndex);
const item = new StylePropertyTreeElement({/* ... */ styleTooltipIdFactory: longhandTooltipIdFactory});
// In #updateTitle():
const tooltipId = getTooltipId(this.tooltipIdFactory, 'property-doc', this.property, this.getLonghand()?.name);
```

### 3. Track popover edits in the section captured on open

The position-area popover in `PositionAreaRenderer` records the old values of `align-self` and
`justify-self` and their `StylePropertiesSection` when it opens. On close, look the property
up again only in that section with `StylePropertiesSection.findProperty()`. Do not resolve it through
the cascade again. If the user removed it, `CSSMatchedStyles.resolveProperty()` finds it in a lower
rule, and the change tracker blames a rule that did not change. `findProperty()` uses `findLast()`, like
`resolveProperty()`, so both pick the same declaration when a rule repeats a property.

```ts
// ❌ BAD: resolves through the cascade on close. After the user removes `justify-self: end` from
// element.style, this finds `justify-self: start` in `div` and records a change to `div`.
const target = findSiblingProperty(this.#stylesContainer, active.propertyData, propertyName);
const targetSection = target?.section() ?? active.propertyData.section();
```

```ts
// ✅ GOOD: look up only in the section that held the property when the popover opened.
const originalTarget = initialProperties.get(propertyName);
const targetSection = originalTarget?.section ?? active.propertyData.section();
const target = targetSection.findProperty(propertyName);
const oldValue = originalTarget?.value ?? '';
const newValue = target?.property.value ?? '';
```

### 4. `StyleEditorWidget` keeps its initial values across a rebind

`StylesSidebarPane` can re-create the sections while the flexbox/grid editor is open. It then calls
`unbindContext()` and `bindContext()` to move the editor to the new section. So `bindContext()` captures
`#initialProperties` only when it is `null`, and only `#clearEditor()` and `#trackChanges()` reset it.
If a rebind overwrites it, the tracked change covers only the last part of the edit.

```ts
// ❌ BAD: every rebind from StylesSidebarPane replaces the values from before the edit.
// In StyleEditorWidget.bindContext(stylesContainer, section):
this.#section = section;
this.#initialProperties =
    this.#editorClass ? getAuthoredStyles(section, this.#editorClass.editableProperties) : new Map();
```

```ts
// ✅ GOOD: capture once per popover. #trackChanges() and #clearEditor() reset it when the popover closes.
// In StyleEditorWidget.bindContext(stylesContainer, section):
this.#section = section;
if (!this.#initialProperties) {
  this.#initialProperties =
      this.#editorClass ? getAuthoredStyles(section, this.#editorClass.editableProperties) : new Map();
}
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

# UI Kit (`front_end/ui/kit/`)

## Overview

This module owns shared, lightweight custom elements for DevTools, such as cards, icons, links, and
expandable sections. Each element renders in Shadow DOM and holds no model or presenter state.
Panel-specific custom elements belong under `panels/<panel>/components/`, while widget presenters
and context menus belong in [ui/legacy](../legacy/README.md). Template rendering lives in
[ui/lit](../lit/README.md), link-opening logic lives in `ui/helpers`, and visual logging lives in
[ui/visual_logging](../visual_logging/README.md).

## Public Interface & Entrypoints

`kit.ts` (`:bundle`) is the only runtime entrypoint, with no `-meta.ts` file. It re-exports all
element symbols flat at the top level for named or side-effect imports, and restricts visibility to
`ui/*`, `panels/*`, and three `entrypoints/` directories (`inspector_main`, `main`, `node_app`). A
separate `:docs` target compiles each element's `*.docs.ts` showcase for
[component docs](../../../scripts/component_docs/README.md).

## Local Invariants & Anti-Patterns

### 1. Set `allow-privileged` only on DevTools-owned `<devtools-link>` URLs

Never set `allow-privileged` on page-controlled URLs, or an inspected page can open privileged
browser pages. Add it on trusted DevTools-owned URLs with schemes such as `chrome:`, `devtools:`,
or `file:`. Without it, `Link` and `LinkContextMenuProvider` pass `false` to
`UIHelpers.openInNewTab()`, which silently drops the navigation.

```ts
// ❌ BAD: internal chrome:// link silently fails, and page URL gets privileged access.
html`<devtools-link href="chrome://settings/performance">Settings</devtools-link>`;
html`<devtools-link href=${inspectedHref} allow-privileged>${label}</devtools-link>`;
```

```ts
// ✅ GOOD: allow privileged schemes only for trusted DevTools-owned URLs.
html`<devtools-link href="chrome://settings/performance" allow-privileged>Settings</devtools-link>`;
html`<devtools-link href=${inspectedHref}>${label}</devtools-link>`;
```

### 2. Omit `href` when `<devtools-link>` uses a custom `@click` handler

Leave `href` unset for in-DevTools action links that use `@click`, or keyboard activation breaks
and clicks also open a new browser tab. When `href` is set, pressing `Enter` or `Space` calls
`UIHelpers.openInNewTab()` and returns without calling `this.click()`, so keyboard users never
trigger `@click`. Omitting `href` makes `Enter` and `Space` dispatch `click` to match mouse clicks.

```ts
// ❌ BAD: Enter and Space open a new tab and skip @click; clicks also open a new tab.
html`<devtools-link href=${url} @click=${onReveal}>${label}</devtools-link>`;
```

```ts
// ✅ GOOD: omit href so clicks and keyboard activation both run @click.
html`<devtools-link @click=${onReveal}>${label}</devtools-link>`;
```

### 3. Pass `jslogcontext`, not raw `jslog`, to `Link` and `ExpandableSection`

Setting a raw `jslog` attribute on these elements loses or duplicates visual logging telemetry.
`Link` does not fall back to `href`, and its `connectedCallback()` overwrites the host `jslog`
attribute from `this.jslogContext`. `ExpandableSection` puts `VisualLogging.sectionHeader()` on its
inner shadow header using `this.jslogContext`. Always pass the unhyphenated `jslogcontext`
attribute or the `.jslogContext` property, because `jslog-context` is not observed and is silently
ignored.

```ts
// ❌ BAD: connectedCallback() overwrites jslog, and jslog-context is ignored.
html`<devtools-link href=${url} jslog=${VisualLogging.link('learn-more')}>Learn more</devtools-link>`;
html`<devtools-expandable-section heading="Watch" jslog-context="watch"></devtools-expandable-section>`;
```

```ts
// ✅ GOOD: configure telemetry through jslogcontext (or .jslogContext).
html`<devtools-link href=${url} jslogcontext="learn-more">Learn more</devtools-link>`;
html`<devtools-expandable-section heading="Watch" jslogcontext="watch"></devtools-expandable-section>`;
```

### 4. Run expand side effects manually after setting `ExpandableSection.open`

Run your update handler explicitly after changing `section.open` from code, or lazy loading and
cleanup will not run. Unlike native `<details>`, `ExpandableSection` dispatches `toggle` only on
user click or keyboard input. Collapsing also hides the default and `actions` slots with CSS
instead of detaching children, so callers like `StackedPane` must sync child content themselves.

```ts
// ❌ BAD: setting open never fires toggle, so lazy content never loads.
const section = new ExpandableSection();
section.addEventListener('toggle', () => {
  void syncView(section);
});
section.open = true;
```

```ts
// ✅ GOOD: run the same handler after programmatic open changes (as in StackedPane).
const section = new ExpandableSection();
section.addEventListener('toggle', () => {
  void syncView(section);
});
section.open = true;
await syncView(section);
```

## Verification

```bash
./dt test front_end/ui/kit
autoninja -C out/Default front_end/ui/kit:unittests
./dt lint front_end/ui/kit
```

When you add or edit a `*.docs.ts` showcase, also run
`autoninja -C out/Default scripts/component_docs` to verify `:docs`. After changing
`ExpandableSection`, also run `./dt test front_end/ui/legacy` to verify `StackedPane`.

# CSS Overview panel (`front_end/panels/css_overview/`)

## Overview

This module owns the CSS Overview panel and its capture flow. It gathers a point-in-time
summary of a page's colors, contrast issues, fonts, unused declarations, and media queries,
and shows matching nodes in a details drawer. General CDP wrappers belong in
[core/sdk](../../core/sdk/README.md), while color math lives in
[core/common](../../core/common/README.md) and `ui/legacy/components/color_picker`. Live
style editing belongs in [panels/elements](../elements/README.md), and shared DOM node
linkification belongs in [panels/common](../common/README.md).

## Public Interface & Entrypoints

`css_overview.ts` is the public entrypoint via `:bundle`, while `CSSOverviewStartView.ts`
stays internal to `CSSOverviewPanel`. `:bundle` visibility still includes an unused legacy
exception for `../../ui/legacy/components/inline_editor/*`, so ask an owner before adding
any new consumer. `css_overview-meta.ts` registers this closeable preview panel in
`entrypoints/devtools_app` under the id `'cssoverview'`, without the hyphen used in the
`'css-overview'` panel name.

## Local Invariants & Anti-Patterns

### 1. Keep `computedStyles` and `layout.styles` destructuring in positional lockstep

`DOMSnapshot.captureSnapshot` returns each node's styles as an untyped index array matching
`snapshotConfig.computedStyles`. Reordering properties without updating the destructuring in
`CSSOverviewModel.getNodeStyleStats()` shifts later values with no type error. Guard indices
against `-1` before reading `strings`, and keep `includeTextColorOpacities` and
`includeBlendedBackgroundColors` enabled for contrast checks.

```ts
// ❌ BAD: inserts mid-list, drops contrast flags, and skips the -1 check.
const snapshotConfig = {computedStyles: ['background-color', 'opacity', 'color', /* ... */]};
const [backgroundColorIdx, textColorIdx, /* ... */ fontFamilyIdx] = styles;
const fontFamily = strings[fontFamilyIdx];
```

```ts
// ✅ GOOD: append in lockstep, keep contrast flags, and guard -1 indices.
const snapshotConfig = {
  computedStyles: ['background-color', 'color', /* ... */ 'vertical-align', 'opacity'],
  includeTextColorOpacities: true, includeBlendedBackgroundColors: true,
};
const [backgroundColorIdx, textColorIdx, /* ... */ verticalAlignIdx, opacityIdx] = styles;
const opacity = opacityIdx !== -1 ? strings[opacityIdx] : undefined;
```

### 2. Bind capture only to `primaryPageTarget()` and reset on navigation

Overview results hold `Protocol.DOM.BackendNodeId`s for one page, so mixing targets or keeping
stale data across navigations breaks node lookup. `CSSOverviewModel` registers with
`autostart: false` for all DOM-capable targets, including prerender and subframe targets.
`CSSOverviewPanel.targetAdded()` must ignore non-primary targets, and URL changes must reset
state to `'start'`.

```ts
// ❌ BAD: a prerender or subframe target overwrites #model and hijacks capture.
targetAdded(target: SDK.Target.Target): void {
  this.#model = target.model(CSSOverviewModel) ?? undefined;
}
```

```ts
// ✅ GOOD: attach only to the primary page target.
targetAdded(target: SDK.Target.Target): void {
  if (target !== target.targetManager().primaryPageTarget()) { return; }
  this.#model = target.model(CSSOverviewModel) ?? undefined;
}
```

### 3. Exclude special elements and zero-width borders before recording

`CSSOverviewUnusedDeclarations` checks computed styles without knowing the tag name. Calling
it unguarded flags valid `width` and `height` on SVG and replaced elements. Computed `fill`
and `border-*-color` values also exist on HTML elements and zero-width borders. Keep the
`isSVGNode()`, `isReplacedContent()`, and `border-*-width !== '0px'` guards in
`CSSOverviewModel.getNodeStyleStats()`.

```ts
// ❌ BAD: flags width/height on <img> or <svg>, and records HTML fill or 0px borders.
CSSOverviewUnusedDeclarations.checkForUnusedWidthAndHeightValues(
    unusedDeclarations, nodeId, strings, displayIdx, widthIdx, heightIdx);
storeColor(fillIdx, nodeId, fillColors);
storeColor(borderTopColorIdx, nodeId, borderColors);
```

```ts
// ✅ GOOD: guard by tag type and non-zero border width before recording.
if (!isSVGNode(strings[nodeName]) && !isReplacedContent(strings[nodeName])) {
  CSSOverviewUnusedDeclarations.checkForUnusedWidthAndHeightValues(
      unusedDeclarations, nodeId, strings, displayIdx, widthIdx, heightIdx);
}
if (isSVGNode(strings[nodeName])) { storeColor(fillIdx, nodeId, fillColors); }
if (strings[borderTopWidthIdx] !== '0px') { storeColor(borderTopColorIdx, nodeId, borderColors); }
```

### 4. Compare APCA contrast ratios with `Math.abs()` while preserving the sign

APCA contrast values are negative for light text on dark backgrounds, and the details grid
displays that signed percentage. Comparing raw `contrastRatio` values flags passing dark-theme
text as failing and treats strong negative contrast as worse than weak positive contrast. Use
`Math.abs()` in `CSSOverviewModel.getNodeStyleStats()` and `CSSOverviewCompletedView.ts`, and
keep the signed value on `ContrastIssue.contrastRatio`.

```ts
// ❌ BAD: negative APCA values (for example -90) look worse than +15.
const passes = contrastRatio && threshold ? contrastRatio >= threshold : false;
if (issue.contrastRatio < minContrastIssue.contrastRatio) { minContrastIssue = issue; }
```

```ts
// ✅ GOOD: compare magnitudes, and store the signed contrastRatio for display.
const passes = contrastRatio && threshold ? Math.abs(contrastRatio) >= threshold : false;
if (Math.abs(issue.contrastRatio) < Math.abs(minContrastIssue.contrastRatio)) { minContrastIssue = issue; }
```

## Verification

```bash
./dt test front_end/panels/css_overview
autoninja -C out/Default front_end/panels/css_overview:unittests
./dt lint front_end/panels/css_overview
./dt test test/e2e/css_overview
```

`CSSOverviewPanel.test.ts` attaches a `prerender` sibling beside the primary page target under
a `TAB` target and stubs the `Runtime`, `DOMSnapshot`, and `CSS` capture RPCs.
`CSSOverviewProcessingView.test.ts` checks `test/goldens/linux/css_overview/css_overview_processing_view.png`,
and the E2E suite verifies visual-logging impressions via `test/e2e/helpers/css-overview-helpers.ts`.

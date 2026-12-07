# Accessibility sidebar (`front_end/panels/accessibility/`)

## Overview

This module owns the Accessibility sidebar tab in the Elements panel: ARIA attribute editing,
computed properties and ignored reasons, the source-order overlay toggle, and `aria-live` and
`ariaNotify` announcement recording. The full accessibility tree and `elements.toggle-a11y-tree`
live in [Elements](../elements/README.md). CDP data and overlays belong in
[core/sdk](../../core/sdk/README.md), and stack-trace mapping in [models/bindings](../../models/bindings/README.md).

## Public Interface & Entrypoints

`accessibility.ts` (`:bundle`) is the public entrypoint, visible only to this module,
`../../entrypoints/*`, and `devtools_panels_visibility` in `../visibility.gni`; `SourceOrderView.ts`
stays internal. `accessibility-meta.ts` (`:meta`) registers only `accessibility.view` in
`ELEMENTS_SIDEBAR`; subpanes mount inside `AccessibilitySidebarView`, not as separate view extensions.

## Local Invariants & Anti-Patterns

### 1. Clear `axNode` on DOM changes and guard async related-node lookups

Never show the previous node's properties or related-node links after selection changes.
`AccessibilitySidebarView` sets `AXNodeSubPane.node` before `requestPartialAXTree()` finishes, so
`setNode()` must call `this.setAXNode(null)`, and `#resolveRelatedNodes()` must check `this.axNode === axNode`.

```ts
// ❌ BAD: keeps old properties during CDP fetch and writes stale related-node links.
if (this.node !== node) { super.setNode(node); }  // In AXNodeSubPane.setNode()
void domModel.pushNodesByBackendIdsToFrontend(backendNodeIds).then(resolvedMap => {
  for (const [id, node] of resolvedMap ?? []) { if (node) { this.#resolvedNodes.set(id, node); } }
  this.requestUpdate();
});
```

```ts
// ✅ GOOD: clear axNode on DOM switch and ignore replies after axNode changes.
if (this.node !== node) { super.setNode(node); this.setAXNode(null); }  // In AXNodeSubPane.setNode()
void domModel.pushNodesByBackendIdsToFrontend(backendNodeIds).then(resolvedMap => {
  if (this.axNode !== axNode || !resolvedMap) { return; }
  for (const [id, node] of resolvedMap) { if (node) { this.#resolvedNodes.set(id, node); } }
  this.requestUpdate();
});
```

### 2. Keep `injectedScript` self-contained and isolate `ariaNotify` patching

The recorder runs inside the inspected page, where DevTools imports do not exist and frozen
prototypes throw. Because `INJECTED_SCRIPT_SOURCE` serializes `injectedScript.toString()`, pass
`AnnouncementApi` values as arguments instead of closing over imports. Isolate `patchAriaNotify()`
in `try`/`catch` and emit `{api: 'blocked', reason}` so frozen prototypes never abort `MutationObserver`.

```ts
// ❌ BAD: closes over AnnouncementApi (throws in page) and breaks aria-live if frozen.
export function injectedScript(): void {
  patchAriaNotify(Element.prototype, 'ariaNotify');
  const announcement = {api: AnnouncementApi.ARIA_LIVE, /* ... */};
}
```

```ts
// ✅ GOOD: pass constants as arguments and isolate prototype patching in try/catch.
export function injectedScript(ariaLiveApi: string, jsTriggeredApi: string): void {
  try { patchAriaNotify(Element.prototype, 'ariaNotify'); } catch (e: unknown) {
    window.__announcementsRecorderBinding?.(JSON.stringify({api: 'blocked', reason: String(e)}));
  }
  const announcement = {api: ariaLiveApi, /* ... */};
}
```

### 3. Validate every `__announcementsRecorderBinding` payload before storing or exporting

`Runtime.addBinding` exposes `window.__announcementsRecorderBinding` to untrusted page scripts, which
can send out-of-range timestamps that crash `toISOString()` or formula strings for CSV injection.
Validate payloads via `checkForBlockedPayload()` and `validateAndSanitizeAnnouncement()`, and export
filtered rows via `buildCsvContent()`.

```ts
// ❌ BAD: trusts page JSON (bad time crashes toISOString()) and exports unescaped, unfiltered rows.
const announcement = JSON.parse(payload) as A11yAnnouncement;
this.#announcements.push(announcement);
const csv = this.#announcements.map(i => `${new Date(i.time).toISOString()},${i.message}`).join('\n');  // Export
```

```ts
// ✅ GOOD: handle blocked payloads, validate fields and time bounds, and escape filtered rows.
const blockedReason = checkForBlockedPayload(payload);
if (blockedReason !== null) { this.#handleRecordingBlocked(target, blockedReason); return; }
const announcement = validateAndSanitizeAnnouncement(payload);
if (!announcement) { return; }
const csv = buildCsvContent(this.filteredAnnouncements);  // Export
```

### 4. Keep recording alive across `willHide()` and guard async target teardown

Users switch to Styles, Elements, or Sources while recording, so `AccessibilityAnnouncementRecordingView`
keeps recording when hidden (unlike `AccessibilitySidebarView`). Stop only in `stopRecording()` or
`targetRemoved()`, and track blocked frames in `#blockedTargets` without stopping. After
`invoke_addScriptToEvaluateOnNewDocument()`, re-check `#enabledTargets.has(target)` to remove raced scripts.

```ts
// ❌ BAD: stops recording on tab hide and leaks the script when teardown races enable.
super.willHide(); void this.stopRecording();  // In willHide()
const {identifier} = await pageAgent.invoke_addScriptToEvaluateOnNewDocument(
    {source: INJECTED_SCRIPT_SOURCE, runImmediately: true});
this.#scriptIdentifiers.set(target, identifier);
```

```ts
// ✅ GOOD: do not stop in willHide(), and remove scripts after a raced teardown.
const {identifier} = await pageAgent.invoke_addScriptToEvaluateOnNewDocument(
    {source: INJECTED_SCRIPT_SOURCE, runImmediately: true});
if (!this.#enabledTargets.has(target)) {
  await pageAgent.invoke_removeScriptToEvaluateOnNewDocument({identifier});
  return;
}
this.#scriptIdentifiers.set(target, identifier);
```

## Verification

```bash
./dt test front_end/panels/accessibility
autoninja -C out/Default front_end/panels/accessibility:unittests
./dt lint front_end/panels/accessibility
```

Tests constructing `AccessibilitySidebarView` must register `'elements.toggle-a11y-tree'`; enable
`devToolsAriaLiveRecording` via `updateHostConfig()` to mount the announcements subpane. End-to-end
coverage lives in [accessibility-pane.test.ts](../../../test/e2e/elements/accessibility-pane.test.ts).

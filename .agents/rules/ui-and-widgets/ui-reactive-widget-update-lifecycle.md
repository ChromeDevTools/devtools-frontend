---
name: devtools/ui-and-widgets/ui-reactive-widget-update-lifecycle
rubric: design
severity: should_fix
---

**Rule.** Schedule widget re-renders asynchronously via this.requestUpdate(), avoid synchronous performUpdate() in presenter methods, and guard property setters with equality checks
- **Look for**: Widget property setters calling `this.performUpdate()` or `this.#view(...)` directly, setters calling `this.requestUpdate()` without checking `if (this.#prop === value) return;`, monolithic `set data(...)` object setters on `UI.Widget` subclasses instead of individual property setters, synchronous `this.performUpdate()` calls inside a `UI.Widget` `constructor()` (creates DOM and reads `UI.Context` before the widget is attached or visible; use `this.requestUpdate()` or `wasShown()` instead), adding `override performUpdate()` calling `render(..., this.contentElement)` in an intermediate CL while `constructor()` still builds imperative DOM in `this.contentElement` (which duplicates DOM nodes and IDs), calling `this.requestUpdate()` re-entrantly inside `performUpdate()` (triggers `UpdateState.INTERRUPTED` and schedules an extra `requestAnimationFrame` pass; helpers called from `performUpdate()` must mutate state without calling `requestUpdate()`), synchronous `this.performUpdate()` calls in presenter methods, event handlers, selection/expansion/rename handlers, or helper nodes when scheduling an asynchronous `this.requestUpdate()` suffices (callers and tests should `await widget.updateComplete` when inspecting post-render DOM), custom `#renderView()` or `#render()` methods on `UI.Widget` subclasses that invoke `this.#view(...)` directly bypassing `override performUpdate()` and `this.requestUpdate()`, or view-layer refresh methods on presenter or presenter-node classes (such as `updateTrailingIcons()`, `updateIcon()`, `updateTreeElement()`) that push visual updates imperatively instead of mutating pure presenter state and calling `this.requestUpdate()` so `DEFAULT_VIEW` computes icons, badges, and tooltips declaratively, or redundant `this.requestUpdate()` / `this.performUpdate()` calls placed right before or after a call to a setter or helper that already schedules or performs the render on every code path (for example `this.updateScrollBar(); this.requestUpdate();` when `updateScrollBar()` always ends in `performUpdate()`), and back-to-back `this.performUpdate(); this.requestUpdate();` pairs that render twice.
- **Do not flag**: Internal test helpers, `legacy_test_runner` helpers, or synchronous initialization paths explicitly documented as requiring immediate flush. An extra `this.requestUpdate()` that covers an early-return path of the helper that skips rendering (for example `ChartViewport.updateScrollBar()` returns early when the scrollbar is already visible, so a following `requestUpdate()` is still needed to apply a new class); ask the author to confirm such paths instead of requesting removal. A `this.requestUpdate()` in `override wasShown()` when `performUpdate()` renders state (such as profile types, settings, or model data) that can change while the widget is hidden. Synchronous `this.performUpdate()` calls in a constructor when the constructor or methods callable before `wasShown()` depend on `ViewOutput`, `widgetRef`, or `ref` fields populated by the initial render. `UI.Dialog.Dialog` or `UI.GlassPane.GlassPane` subclasses where `requestUpdate()` is unavailable and calling `performUpdate()` is required. Popover or tooltip widgets instantiated inside `setTimeout` or before element bounds measurement or synchronous `.focus()` on newly unhidden elements where synchronous DOM rendering is necessary first.

**Why.** Calling `this.performUpdate()` or invoking `this.#view(...)` synchronously inside property setters, presenter event handlers, or helper methods causes redundant synchronous DOM renders and layout thrashing when multiple pieces of state change in the same tick. Presenter methods and setters should mutate state, short-circuit if unchanged, and schedule re-rendering asynchronously via `this.requestUpdate()`. Presenter nodes must not retain imperative view-refresh methods; all visual representations should be derived declaratively in the view function. `requestUpdate()` is deduplicated per animation frame, so a redundant call is cheap at runtime, but it hides which code path really owns the render and makes reviewers ask whether it is needed; before adding a second render call, check whether the helper you just called already renders on every path, and add a short comment when it only renders on some of them.

## Examples

Bad:

```ts
set items(items: Item[]) {
  this.#items = items;
  this.performUpdate();
}

selectNode(node: MyNode): void {
  this.#selectedNode = node;
  this.performUpdate(); // Synchronous render in presenter method
}

updateTrailingIcons(): void {
  // Imperative view-layer helper on presenter node
  this.#trailingIcons = [renderIcon()];
  this.performUpdate();
}

onResize(): void {
  this.#updateLayout();  // Always ends in this.requestUpdate().
  this.requestUpdate();  // Redundant second render request.
}
```

Good:

```ts
set items(items: Item[]) {
  if (this.#items === items) {
    return;
  }
  this.#items = items;
  this.requestUpdate();
}

selectNode(node: MyNode): void {
  if (this.#selectedNode === node) {
    return;
  }
  this.#selectedNode = node;
  this.requestUpdate();
}

onResize(): void {
  this.#updateLayout();  // Owns the render; no extra requestUpdate() needed.
}
```

---
name: devtools/ui-and-widgets/ui-widget-dom-and-listener-lifecycle
rubric: correctness
severity: blocking
---

**Rule.** Attach listeners to external models and managers in wasShown using registerMountDisposable (or detach symmetrically in willHide) without wiping populated UI state on re-show
- **Look for**: `addEventListener`, `addModelListener`, `observeModels`, `observeTargets`, or `addChangeListener` on singletons, models, or settings inside `UI.Widget` constructors or `wasShown()` without either wrapping them in `this.registerMountDisposable(...)` / `this.registerMountDeferred(...)` or a matching `remove*` call in `willHide()` using the same function reference; calling `this.registerMountDisposable(...)` or `this.registerMountDeferred(...)` when `!this.isShowing()` (such as in a constructor, `wasHidden()`, `onDetach()`, or after `detach()`, which throws); `wasShown()` or subscription implementations that unconditionally `reset()` or wipe already-populated presenter UI state (such as expanded tree folders, selection, or filter state) when a hidden widget is shown again instead of initializing once and incrementally reconciling model/workspace/setting changes that occurred while hidden, scheduled or asynchronous `performUpdate()` methods on `SDKModelObserver` widgets that access or re-register a model without checking that `this.#model` is still active after `modelRemoved()` has run, `UI.Widget` subclasses wrapping `this.element` in `new UI.Toolbar.ToolbarItem(this.element)` that call `toolbarItem.setVisible(false)` before attachment without re-applying `toolbarItem.setVisible(...)` in `show()` / `wasShown()` (`Widget.#showWidget` unconditionally strips `'hidden'` from `this.element` on mount), or calling native `Node.prototype.{appendChild,insertBefore,removeChild}` on widget elements (`Widget.ts` throws `Attempt to modify widget with native DOM method`) or calling `.remove()` / `removeChildren()` on a DOM or `TreeOutline` container that hosts imperatively mounted `UI.Widget` children without first detaching them (`this.detachChildWidgets()` or `UI.Widget.Widget.get(el)?.detach()`).
- **Do not flag**: Listeners or observers registered via `this.registerMountDisposable(...)` or `this.registerMountDeferred(...)` inside `wasShown()` (or while `this.isShowing()`) for lacking a manual `willHide()` removal—`UI.Widget` automatically disposes its mount `DisposableStack` on `wasHidden()` and `detach()`. Listeners attached to the widget's own internal DOM elements (`this.contentElement`), which are garbage-collected together with the widget. Model or target listeners on background recording/overview widgets (such as `NetworkOverview`) that must continuously record events while the widget is hidden or collapsed (especially when rendering is already gated on `this.isShowing()` or `this.isHidden()`), or pre-existing constructor listeners untouched by a DOM-to-Lit view migration.

**Why.** Subscribing to long-lived SDK `TargetManager`, `Settings`, or model events in a widget's constructor without unsubscribing via `registerMountDisposable()` (or `willHide()` / `onDetach()` / `onunbind()`) causes hidden panels to process background updates and leaks detached widget instances. Conversely, unconditionally resetting presenter state on `wasShown()` destroys expanded tree nodes and user selections whenever the user switches away and back to the tab.

## Examples

Bad:

```ts
constructor() {
  super();
  SDK.TargetManager.TargetManager.instance().addModelListener(
      SDK.DOMModel.DOMModel, SDK.DOMModel.Events.DocumentUpdated, this.#onUpdate, this);
}
```

Good:

```ts
override wasShown(): void {
  super.wasShown();
  this.registerMountDisposable(
      SDK.TargetManager.TargetManager.instance().addModelListener(
          SDK.DOMModel.DOMModel, SDK.DOMModel.Events.DocumentUpdated, this.#onUpdate, this));
}
```

Bad:

```ts
override wasShown(): void {
  super.wasShown();
  this.#reset(); // Destroys open folders and selection every time tab is shown!
  this.#subscribe();
  this.requestUpdate();
}
```

Good:

```ts
override wasShown(): void {
  super.wasShown();
  if (!this.#initialized) {
    this.#initialized = true;
    this.#populateInitialState();
  } else {
    this.#reconcileState(); // Incrementally updates changes that occurred while hidden
  }
  this.#subscribe();
  this.requestUpdate();
}
override willHide(): void {
  super.willHide();
  this.#unsubscribe();
}
```

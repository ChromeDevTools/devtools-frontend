# Explicit Resource Management in DevTools

DevTools uses [ECMAScript Explicit Resource Management](https://github.com/tc39/proposal-explicit-resource-management)
(`using`, `Symbol.dispose`, and `DisposableStack`) to co-locate resource acquisition
and cleanup. Registering listeners, observers, and teardown callbacks on a
`DisposableStack` eliminates manual bookkeeping arrays (`removeEventListeners()`,
`removeChangeListener()`, `unobserveModels()`) and prevents listener-rooted memory leaks.

## Core Disposable Primitives

The following APIs return a `Disposable` handle whose `[Symbol.dispose]()` detaches
the subscription:

*   `Common.ObjectWrapper.ObjectWrapper.prototype.addEventListener(...)` (`EventDescriptor`)
*   `Common.Settings.Setting.prototype.addChangeListener(...)` (`EventDescriptor`)
*   `Common.EventTarget.DisposableAbortController` (aborts its `AbortSignal` on `[Symbol.dispose]()` for DOM `addEventListener(..., {signal})` and abortable work)
*   `SDK.TargetManager.TargetManager.prototype.observeModels(...)`
*   `SDK.TargetManager.TargetManager.prototype.observeTargets(...)`
*   `SDK.TargetManager.TargetManager.prototype.addModelListener(...)`
*   `SDK.TargetManager.TargetManager.prototype.addScopeChangeListener(...)`

For short-lived scopes (such as a helper function or test block), bind the handle with
`using`:

```ts
using _listener = model.addEventListener(Events.Updated, onUpdated);
```

## `SDKModel` Subclasses

`SDK.SDKModel.SDKModel` owns an internal `DisposableStack` that is disposed when
`[Symbol.dispose]()` runs on target teardown. Register subscriptions and cleanup
callbacks inline in the constructor using `this.registerDisposable(...)` and
`this.registerDeferred(...)`:

```ts
export class ExampleModel extends SDKModel<EventTypes> {
  constructor(target: Target) {
    super(target);

    const setting = target.targetManager().settings.resolve(exampleSettingDescriptor);
    this.registerDisposable(setting.addChangeListener(this.#onSettingChanged, this));

    const otherModel = target.model(OtherModel);
    if (otherModel) {
      this.registerDisposable(
          otherModel.addEventListener(OtherModel.Events.Changed, this.#onChanged, this));
    }

    this.registerDeferred(() => {
      this.#cache.clear();
    });
  }
}
```

*   Prefer `this.registerDisposable(...)` and `this.registerDeferred(...)` over overriding
    `[Symbol.dispose]()`.
*   If you must override `[Symbol.dispose]()`, always call `super[Symbol.dispose]()` so
    base-class disposables are cleaned up.
*   Do not add a separate `dispose()` method on `SDKModel` subclasses.

## `Universe`-Managed Services and Managers

`Root.DevToolsContext.WritableDevToolsContext` implements `Disposable`. When
`Universe[Symbol.dispose]()` runs, it automatically disposes every registered service
that implements `[Symbol.dispose]()` in reverse registration order.

Long-lived managers and services that subscribe to `TargetManager`, `Settings`, or other
models should implement `Disposable` with a private `DisposableStack`:

```ts
export class ExampleManager implements SDK.TargetManager.SDKModelObserver<SDK.DOMModel.DOMModel>, Disposable {
  readonly #disposables = new DisposableStack();

  constructor(targetManager: SDK.TargetManager.TargetManager) {
    this.#disposables.use(
        targetManager.observeModels(SDK.DOMModel.DOMModel, this));
    this.#disposables.use(
        targetManager.addModelListener(
            SDK.DOMModel.DOMModel, SDK.DOMModel.Events.DocumentUpdated, this.#onUpdate, this));
  }

  modelAdded(_model: SDK.DOMModel.DOMModel): void {}
  modelRemoved(_model: SDK.DOMModel.DOMModel): void {}

  [Symbol.dispose](): void {
    this.#disposables.dispose();
  }
}
```

## `UI.Widget` Mount-Scoped Lifecycle

`UI.Widget.Widget` provides mount/visibility-scoped helpers for subscriptions that should
only be active while a widget is visible:

*   `this.registerMountDisposable(disposable)`
*   `this.registerMountDeferred(onDispose)`

Call them inside `wasShown()`. All registered resources are automatically disposed in
reverse order when `wasHidden()` or `detach()` runs:

```ts
export class ExampleWidget extends UI.Widget.Widget {
  override wasShown(): void {
    super.wasShown();
    this.registerMountDisposable(
        this.#targetManager.addModelListener(
            SDK.DOMModel.DOMModel, SDK.DOMModel.Events.DocumentUpdated, this.#onUpdate, this));
    this.registerMountDisposable(
        this.#setting.addChangeListener(this.#onSettingChanged, this));
    this.requestUpdate();
  }
}
```

> **Invariant:** `registerMountDisposable()` and `registerMountDeferred()` throw if called
> while `!this.isShowing()` (for example, inside the constructor, `wasHidden()`, `onDetach()`,
> or after `detach()`). Always call them inside `wasShown()` (after `super.wasShown()` so
> subclass resources tear down before superclass resources in LIFO order) or while the widget
> is actively shown.

## Unit and API Tests (`TestUniverse`)

`TestUniverse` implements `Disposable`. Use `using` inside individual `it(...)` blocks, or
dispose it in `afterEach(...)` when shared across a suite:

```ts
it('handles target updates', () => {
  using universe = new TestUniverse();
  const target = universe.createTarget();
  // ...
});
```

```ts
describe('ExampleManager', () => {
  let universe: TestUniverse;

  beforeEach(() => {
    universe = new TestUniverse();
  });

  afterEach(() => {
    universe[Symbol.dispose]();
  });
});
```

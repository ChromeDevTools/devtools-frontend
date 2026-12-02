# Console panel (`front_end/panels/console/`)

## Overview

This module owns the Console UI: log display, `console.log` formatting, the command prompt,
execution context selection, sidebar filters, live expressions, and AI teasers and prompts. One
shared view renders in both the Console panel and the Console drawer tab.

It displays messages without owning them: storage and evaluation belong in `SDK.ConsoleModel` and
`Common.Console.Console`, and network requests come from `models/logs`. Put new logic of that kind
in those modules, not here; see [core/sdk](../../core/sdk/README.md) and
[ui/legacy](../../ui/legacy/README.md).

## Public Interface & Entrypoints

The public barrel is `console.ts` (`:bundle`), restricted to entrypoints, a few sibling panels,
`testing`, console E2E tests, and `devtools_panels_visibility` from `../visibility.gni`. Ask an
owner before adding a new consumer. `console-meta.ts` (`:meta`) is visible only to
`../../entrypoints/*` and lazily registers both the panel and drawer views, plus actions, the
revealer, and Settings UI.

## Local Invariants & Anti-Patterns

### 1. Share one `ConsoleView` between the panel and the drawer

`ConsolePanel` and `WrapperView` both render `ConsoleView.instance()`. Only one of them owns it at
a time. The panel takes it with `hideViewInWrapper()` and gives it back with
`showViewInWrapper()`. After a hand-off, call `ConsolePanel.updateContextFlavor()`. Actions use the
`ConsoleView` flavor in `contextTypes()`. Other code reveals the Console instead of making a view.

```ts
// ❌ BAD: a second view has its own messages, prompt, filters, and listeners.
const consoleView = new Console.ConsoleView.ConsoleView(50);
consoleView.show(this.contentElement);
```

```ts
// ✅ GOOD: ConsolePanel.wasShown() takes the shared view from the drawer first.
wrapper?.hideViewInWrapper();
// ...
this.#ownsConsoleView = true;
this.performUpdate();
ConsolePanel.updateContextFlavor();
```

### 2. Add message kinds as `ConsoleViewMessage` subclasses with lazy DOM

The Console can hold many thousands of messages. `ConsoleViewport` renders only rows in or near
the visible area. Build DOM in an overridden `contentElement()` and cache it. Keep `fastHeight()`
cheap. Pause work in `willHide()`. Pick the subclass in `ConsoleView.createViewMessage()`.

```ts
// ❌ BAD: a type special case in the base class.
if (this.message.type === Protocol.Runtime.ConsoleAPICalledEventType.Table) { /* build a grid */ }
```

```ts
// ✅ GOOD: ConsoleTableMessageView builds its grid only when the row is first rendered.
override contentElement(): HTMLElement {
  const contentElement = this.getContentElement();
  if (contentElement) {
    return contentElement;
  }
  const newContentElement = document.createElement('div');
  // ...
}
```

### 3. Tests reset the Console singletons

`ConsoleView`, `ConsolePanel`, and `WrapperView` are module-level singletons. A test that reuses
them leaks messages and listeners into the next test. Create the view with `forceNew` and
`viewportThrottlerTimeout: 0`. Clear it in `afterEach`. Stub other `.instance()` getters with
`TestUniverse` objects.

```ts
// ❌ BAD: reuses a view from an earlier test and waits on the 50 ms viewport throttler.
const consoleView = Console.ConsoleView.ConsoleView.instance();
```

```ts
// ✅ GOOD: ConsolePanel.test.ts
consoleView = Console.ConsoleView.ConsoleView.instance({forceNew: true, viewportThrottlerTimeout: 0});
// ... in afterEach:
Console.ConsolePanel.ConsolePanel.removeInstance();
Console.ConsolePanel.WrapperView.removeInstance();
consoleView?.dispose();
Console.ConsoleView.ConsoleView.clearConsoleViewInstanceForTest();
```

## Verification

```bash
./dt test front_end/panels/console
autoninja -C out/Default front_end/panels/console:unittests
./dt lint front_end/panels/console
./dt test test/e2e/console
```

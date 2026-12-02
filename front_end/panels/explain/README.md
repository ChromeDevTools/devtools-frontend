# Console insights (`front_end/panels/explain/`)

## Overview

This module is the "Understand this error" feature of the Console. When the user asks
about a console message, it asks the AIDA backend for an explanation. It shows the answer
inline, under the message, with sources, citations, rating buttons, and the consent and
sign-in screens.

This is a `panels` module. Dependencies go `core -> models -> ui -> panels`. It depends
on the Console panel (`../console:bundle`). The Console never imports it. The prompt is
built by `Console.PromptBuilder` in `panels/console`. The AIDA transport is
`Host.AidaClient` in `core/host`. The `console-insights-enabled` setting descriptor lives
in `models/ai-utils`. Put new prompt, transport, or setting logic in those modules, not
here. See [core/host](../../core/host/README.md),
[models/ai_assistance](../../models/ai_assistance/README.md), and
[ui/legacy](../../ui/legacy/README.md).

## Public Interface & Entrypoints

| GN target | Entrypoint | Visibility | Purpose |
| :--- | :--- | :--- | :--- |
| `:bundle` | `explain.ts` | Entrypoints, test code, the component docs, its own subdirectories, `devtools_panels_visibility` | Public barrel. |
| `:meta` | `explain-meta.ts` | `"../../entrypoints/*"` | Lazy console actions and the setting UI. |
| `:explain` | — (implementation) | — | `devtools_ui_module` with `ActionDelegate.ts` and `components/ConsoleInsight.ts`. |
| `:css_files` | — | — | `generate_css` for `components/consoleInsight.css`. |
| `components:unittests` | — | — | Unit tests. They live in their own `BUILD.gn` so the output lands in `components/`. |

`explain.ts` defines the public surface. Files it does not re-export are internal.
`BUILD.gn` has the exact `visibility` lists.

- **Key classes:**
  - `ConsoleInsight` (`components/ConsoleInsight.ts`): the `UI.Widget` with the `State`
    machine. `ConsoleInsight.create()` returns the Lit template that the Console renders.
  - `DEFAULT_VIEW`, `ViewInput`, `ViewOutput` (`components/ConsoleInsight.ts`): the pure view.
  - `ActionDelegate` (`ActionDelegate.ts`): handles the `explain.console-message.*` actions.
  - `PublicAidaClient`, `PublicPromptBuilder` (`components/ConsoleInsight.ts`): the narrow
    types the widget needs from `Host.AidaClient` and `Console.PromptBuilder`.

## Local Invariants & Anti-Patterns

### 1. The Console reaches this module only through action IDs

`explain` depends on `console`, so `console` can't import `explain`. The Console sets the
`ConsoleViewMessage` flavor and runs an action. The action IDs are a contract. They appear
in `explain-meta.ts`, in `ActionDelegate.handleAction()`, and in `ConsoleViewMessage.ts` or
`ConsoleInsightTeaser.ts`. Change all of them together.

```ts
// ❌ BAD: in panels/console. This creates a GN dependency cycle.
import * as Explain from '../explain/explain.js';
const promptBuilder = new PromptBuilder(this);
void Explain.ConsoleInsight.create(promptBuilder, new Host.AidaClient.AidaClient())
    .then(insight => this.setInsight(insight));
```

```ts
// ✅ GOOD: ConsoleViewMessage.ts runs the registered action.
UI.Context.Context.instance().setFlavor(ConsoleViewMessage, this);
const action = UI.ActionRegistry.ActionRegistry.instance().getAction(EXPLAIN_HOVER_ACTION_ID);
void action.execute();
```

### 2. Gate host features in the action `condition`, not in the delegate

`explain-meta.ts` gives every action a `condition`. The action is available only when AIDA
and console insights are enabled and not blocked by policy or geography. The Console calls `hasAction()` to decide whether to show
any entrypoint. The user setting is different. When it is off, the entrypoints stay, and
the widget shows `State.SETTING_IS_NOT_TRUE`. Keep the meta file lazy: load the code
in `loadActionDelegate()`.

```ts
// ❌ BAD: the button is still shown, then the click does nothing.
handleAction(context: UI.Context.Context, actionId: string): boolean {
  if (!Root.Runtime.hostConfig.devToolsConsoleInsights?.enabled) {
    return false;
  }
  // ...
}
```

```ts
// ✅ GOOD: explain-meta.ts
UI.ActionRegistration.registerActionExtension({
  ...action,
  async loadActionDelegate() {
    const Explain = await import('./explain.js');
    return new Explain.ActionDelegate();
  },
  condition: config => {
    return isFeatureEnabled(config) && !isPolicyRestricted(config) && !isGeoRestricted(config);
  },
});
```

### 3. Inject the AIDA client and the prompt builder

`ConsoleInsight` takes a `PublicAidaClient` and a `PublicPromptBuilder` in its constructor.
In production, `ActionDelegate` creates the real ones. Tests pass fakes through
`createConsoleInsightWidget()` in `testing/ConsoleInsightHelpers.ts`. Use that helper and its
view stub instead of a new inline AIDA mock.

```ts
// ❌ BAD: inside ConsoleInsight. Tests can't replace the backend.
const aidaClient = new Host.AidaClient.AidaClient();
```

```ts
// ✅ GOOD: use the injected client.
for await (const response of this.#aidaClient.doConversation(
    Host.AidaClient.AidaClient.buildConsoleInsightsRequest(prompt))) {
  yield {sources, isPageReloadRecommended, ...response};
}
```

### 4. Change the state with `#transitionTo()`

The widget keeps one `StateData` value. `#transitionTo()` sets `#stateChanging` and calls
`requestUpdate()`. After the animation, `#onAnimationEnd()` uses `#stateChanging` to move
focus to the header. The constructor, `wasShown()`, and `#updateAidaAvailability()` are the
exceptions: they re-derive the state from AIDA availability. `wasShown()` keeps the terminal
`INSIGHT` and `ERROR` states unless AIDA availability changed. A new `State` also needs a
`case` in `DEFAULT_VIEW`.

```ts
// ❌ BAD: no re-render, and focus does not move to the new header.
this.#state = {type: State.ERROR, error: err.message};
```

```ts
// ✅ GOOD
this.#transitionTo({type: State.ERROR, error: err.message});
```

### 5. Respect the logging policy in every AIDA client event

Enterprise policy can forbid logging of user content. The type requires
`disable_user_content_logging` on every `registerClientEvent()` call. Derive it from
`aidaAvailability.disallowLogging`. When the host config does not say, default to `true`.
The view gets the related enterprise policy value as `ViewInput.noLogging`.

```ts
// ❌ BAD: a missing host config value turns logging on.
return this.#aidaClient.registerClientEvent({
  corresponding_aida_rpc_global_id: this.#state.metadata.rpcGlobalId,
  disable_user_content_logging: Root.Runtime.hostConfig.aidaAvailability?.disallowLogging === true,
  do_conversation_client_event: {/* ... */},
});
```

```ts
// ✅ GOOD: from #onRating().
const disallowLogging = Root.Runtime.hostConfig.aidaAvailability?.disallowLogging ?? true;
return this.#aidaClient.registerClientEvent({
  corresponding_aida_rpc_global_id: this.#state.metadata.rpcGlobalId,
  disable_user_content_logging: disallowLogging,
  do_conversation_client_event: {/* ... */},
});
```

## Verification

```bash
./dt test front_end/panels/explain
autoninja -C out/Default front_end/panels/explain/components:unittests
./dt lint front_end/panels/explain
```

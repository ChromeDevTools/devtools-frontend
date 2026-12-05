# Console insights (`front_end/panels/explain/`)

## Overview

This module owns the Console's "Understand this error" feature and asks the AIDA backend to
explain a console message. It shows the answer inline under the message with sources, citations,
rating buttons, and the consent and sign-in screens. Prompt building belongs in `panels/console`,
AIDA transport belongs in [core/host](../../core/host/README.md), and the
`console-insights-enabled` setting descriptor belongs in `models/ai-utils`. See also
[models/ai_assistance](../../models/ai_assistance/README.md) and
[ui/legacy](../../ui/legacy/README.md).

## Public Interface & Entrypoints

The public barrel is `explain.ts` (`:bundle`). The `:meta` target (`explain-meta.ts`) is
restricted to `../../entrypoints/*` and registers the lazy console actions and the setting UI.
The Console reaches this module through those actions instead of importing `explain.ts`.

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

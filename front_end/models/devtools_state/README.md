# DevTools State (`front_end/models/devtools_state/`)

## Overview

This module tracks DevTools state changes that affect the inspected page, such as throttling,
custom user agents, local overrides, and selected settings. `StateManager` lets callers read,
watch, reveal, and reset those states through `StateProvider` adapters without coupling to each
subsystem. The backing state stays in [core/common](../../core/common/README.md),
[core/sdk](../../core/sdk/README.md), [models/persistence](../persistence/README.md), and
[models/workspace](../workspace/README.md). Provider wiring belongs in
[foundation](../../foundation/README.md), and status bar UI belongs in
[panels/common](../../panels/common/README.md).

## Public Interface & Entrypoints

`devtools_state.ts` is the sole public entrypoint, exposed via `:bundle`, with no `-meta.ts`
entrypoint. Visibility is limited to `foundation`, `panels/common`, `testing`, and
`devtools_models_visibility`, so ask an owner before adding a consumer. `foundation/Universe.ts`
creates and disposes `StateManager` with its providers; callers read `universe.stateManager`.

## Local Invariants & Anti-Patterns

### 1. Guard `reset()` and `reveal()` by owned `StateKind`, and skip no-op resets

`StateManager` broadcasts every `reset()` and `reveal()` call to all providers, so an unguarded
provider clears or reveals unrelated state. Before writing in `reset()`, always check whether the
current value is already at its default; setting the default value again can emit unnecessary
events (for example, `Common.Settings.Setting.set()` writes to storage, emits change events, and
runs CDP listeners even when the value is unchanged).

```ts
// ❌ BAD: disables overrides on unrelated resets and writes the setting even when already off.
reset(_kind: StateKind): void {
  this.#overridesEnabledSetting.set(false);
}
```

```ts
// ✅ GOOD: LocalOverridesStateProvider.reset() checks both ownership and non-default state.
reset(kind: StateKind): void {
  if (kind === StateKind.LOCAL_OVERRIDES && this.#overridesEnabledSetting.get()) {
    this.#overridesEnabledSetting.set(false);
  }
}
```

### 2. Filter unrelated events and deduplicate `STATE_CHANGED`

Backing services can fire events even when no tracked state changed. `Settings.addChangeListener()`
fires on every setting write across DevTools, and `setCustomUserAgentEnabled()` fires
`CUSTOM_USER_AGENT_CHANGED` while the custom user agent stays empty. Filter out unrelated events
first, and skip `Events.STATE_CHANGED` when `value` and `isDefault` did not change.

```ts
// ❌ BAD: emits a no-op event when custom user agent toggles on while its value stays empty.
this.#networkManager.addEventListener(entry.event, () => {
  this.dispatchEventToListeners(Events.STATE_CHANGED, entry.state(this.#networkManager));
});
```

```ts
// ✅ GOOD: NetworkStateProvider suppresses emissions when value and isDefault did not change.
let lastState = entry.state(this.#networkManager);
this.#networkManager.addEventListener(entry.event, () => {
  const state = entry.state(this.#networkManager);
  if (state.value === lastState.value && state.isDefault === lastState.isDefault) {
    return;
  }
  lastState = state;
  this.dispatchEventToListeners(Events.STATE_CHANGED, state);
});
```

## Verification

```bash
./dt test front_end/models/devtools_state
autoninja -C out/Default front_end/models/devtools_state:foundation_unittests
./dt lint front_end/models/devtools_state
```

Provider tests that register fake revealers must call `Common.Revealer.RevealerRegistry.removeInstance()`
in `afterEach()`. When adding a provider, also run `./dt test front_end/foundation/Universe.test.ts`.

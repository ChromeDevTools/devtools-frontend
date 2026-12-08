# Root runtime (`front_end/core/root/`)

## Overview

This module holds host configuration, the experiment registry, entrypoint URL helpers, and the
scoped service container for DevTools. Browser and Node.js runtime abstraction and branded types
belong in [core/platform](../platform/README.md). Embedder bindings and UMA metrics belong in
[core/host](../host/README.md), while user preferences belong in
[core/common](../common/README.md). Service wiring and `DevToolsContext` ownership live in
[foundation](../../foundation/README.md).

## Public Interface & Entrypoints

`root.ts` is the sole public entrypoint, exposed through `:bundle` with open visibility (`*`).
This module has no `-meta.ts` or sub-module entrypoints. Consumers read services through
`DevToolsContext`, while `WritableDevToolsContext` is reserved for `Universe` bootstrapping and
test setup.

## Local Invariants & Anti-Patterns

### 1. Gate new features on `hostConfig`, and back experiments with a Chrome flag

Every new feature flag must be a Chromium `base::Feature` exposed on `Root.Runtime.hostConfig`;
see [settings-experiments-features.md](../../../docs/contributing/settings-experiments-features.md).
Register a `Root.Runtime.experiments` entry only when users also need a checkbox in
Settings > Experiments. Pass the `chrome://flags` name from `chrome/browser/about_flags.cc` as
`aboutFlag`, not the `base::Feature` name. Initialize `isEnabled` from `hostConfig`. A wrong
`aboutFlag` compiles and passes lint, yet silently fails to flip the Chrome flag.

```ts
// ❌ BAD: passes the base::Feature name instead of the chrome://flags name, and ignores hostConfig.
Root.Runtime.experiments.register({
  name: Root.ExperimentNames.ExperimentName.DURABLE_MESSAGES,
  title: 'Durable Messages',
  aboutFlag: 'DevToolsEnableDurableMessages',
  isEnabled: false,
  requiresChromeRestart: false,
});
```

```ts
// ✅ GOOD: uses the chrome/browser/about_flags.cc name and reads initial state from hostConfig.
Root.Runtime.experiments.register({
  name: Root.ExperimentNames.ExperimentName.DURABLE_MESSAGES,
  title: 'Durable Messages',
  aboutFlag: 'devtools-enable-durable-messages',
  isEnabled: Root.Runtime.hostConfig.devToolsEnableDurableMessages?.enabled ?? false,
  requiresChromeRestart: false,
});
```

### 2. Read `hostConfig` lazily after startup, not at module load time

Read `Root.Runtime.hostConfig` inside a function or a registration `condition` callback, never at
module top level. Top-level reads run before `MainImpl` populates `hostConfig` during startup and
before `updateHostConfig()` runs in tests, so feature gates stay off silently. `MainImpl` fetches
the config asynchronously and copies it in place with `Object.assign()`. `HostConfigTracker`
later refreshes live fields like `aidaAvailability` in place too. Because `hostConfig` has no
prototype, use `Object.hasOwn()` rather than `hasOwnProperty()`.

```ts
// ❌ BAD: evaluated during module import, before MainImpl populates hostConfig.
const plusButtonEnabled = Boolean(Root.Runtime.hostConfig.devToolsPlusButton?.enabled);
```

```ts
// ✅ GOOD: reads hostConfig when called, after startup has populated it.
const isEnabled = (): boolean => Boolean(Root.Runtime.hostConfig.devToolsPlusButton?.enabled);
```

### 3. Register an experiment before checking it

Register an experiment once before checking or toggling it. Unregistered checks or toggles throw
`Unknown experiment`, and duplicate registrations throw too. Only `MainImpl` registers all
production experiments in `ExperimentName`. In tests, `setupRuntime()` and
`createTargetUniverse()` pre-register only `INSTRUMENTATION_BREAKPOINTS`. Do not pair
`ExperimentName.ALL` with `condition`: `Runtime.isDescriptorEnabled()` returns `true` for `'*'`
and skips `condition`.

```ts
// ❌ BAD: throws "Unknown experiment 'protocol-monitor'" in unit tests.
Root.Runtime.experiments.enableForTest(Root.ExperimentNames.ExperimentName.PROTOCOL_MONITOR);
```

```ts
// ✅ GOOD: register the experiment before enabling it in a test.
Root.Runtime.experiments.register({
  name: Root.ExperimentNames.ExperimentName.PROTOCOL_MONITOR,
  title: 'Protocol Monitor',
  aboutFlag: 'devtools-protocol-monitor',
  isEnabled: false,
  requiresChromeRestart: false,
});
Root.Runtime.experiments.enableForTest(Root.ExperimentNames.ExperimentName.PROTOCOL_MONITOR);
```

### 4. Do not use `Runtime.isNodeApp()` to detect a Node.js runtime

Use `Platform.HostRuntime.HOST_RUNTIME` from [core/platform](../platform/README.md) for browser
vs. Node.js capabilities instead of `Runtime.isNodeApp()`. `Runtime.isNodeApp()` checks whether
DevTools opened the `node_app` or `js_app` browser page to inspect a Node.js target. Inside a
Node.js host process, `globalThis.location` is missing, so `Runtime.isNodeApp()` caches and
returns `false`. Both `Runtime.isNodeApp()` and `Runtime.isTraceApp()` cache their first result
in module state, and `Runtime.removeInstance()` does not reset them.

```ts
// ❌ BAD: returns false in a Node.js host process and true in Chrome's node_app page.
if (Root.Runtime.Runtime.isNodeApp()) {
  return fallbackForHeadlessNode();
}
```

```ts
// ✅ GOOD: use HOST_RUNTIME for browser vs. Node.js capabilities (as in Runtime.ts).
const userAgent = Platform.HostRuntime.HOST_RUNTIME.getUserAgent();
```

## Verification

```bash
./dt test front_end/core/root
autoninja -C out/Default front_end/core/root:foundation_unittests
./dt lint front_end/core/root
```

`Runtime.test.ts` does not depend on `front_end/testing`, so it resets experiments directly with
`Root.Runtime.experiments.clearForTest()` in `beforeEach`. Outside this module, use
`updateHostConfig()` from `front_end/testing/EnvironmentHelpers.ts` and `setupRuntimeHooks()`
from `front_end/testing/RuntimeHelpers.ts` so runtime state does not leak across tests.

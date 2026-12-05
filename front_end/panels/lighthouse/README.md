# Lighthouse panel (`front_end/panels/lighthouse/`)

## Overview

This module owns the Lighthouse panel: audit setup, starting and canceling runs, progress,
report rendering, and viewing dropped JSON files. Audits run in a Web Worker in
[`entrypoints/lighthouse_worker`](../../entrypoints/lighthouse_worker/LighthouseWorkerService.ts),
and report DOM comes from `third_party/lighthouse/report`. Run and report types live in
`models/lighthouse`, setting descriptors live in `ui/settings/LighthouseSettings.ts`, and CDP
access goes through [core/sdk](../../core/sdk/README.md).
The [ai_assistance](../ai_assistance/README.md) panel also starts audits through this module.

## Public Interface & Entrypoints

`lighthouse.ts` (`:bundle`) is the public barrel and also loads the report generator. Its
visibility is restricted to this directory, entrypoints, the AI assistance panel, and
`devtools_panels_visibility` from `../visibility.gni`; ask an owner before adding a new consumer.
`lighthouse-meta.ts` (`:meta`) registers the panel view, the `ActiveLighthouseReport` revealer,
and the Lighthouse settings UI for `../../entrypoints/*`.

## Local Invariants & Anti-Patterns

### 1. Start and cancel runs through `LighthouseController`

The controller runs start and cancel actions one at a time. `LighthouseRun` saves device
emulation, network conditions, and CPU throttling, and restores them on cancel or collect.
Calling `ProtocolService` directly skips all of this. Other panels call
`LighthousePanel.executeLighthouseRecording()`.

```ts
// ❌ BAD: talks to the worker directly. Emulation and throttling are never restored.
await protocolService.attach(inspectedURL);
const result = await protocolService.collectLighthouseResults({inspectedURL, categoryIDs, flags});
```

```ts
// ✅ GOOD: LighthousePanel.handleCompleteRun()
await this.controller.startLighthouse(overrides);
this.renderStatusView();
const {lhr, artifacts} = await this.controller.collectLighthouseResults();
this.buildReportUI(lhr, artifacts);
```

### 2. Treat `CancelledError` as a user cancel

`ProtocolService.detach()` rejects pending worker requests with `CancelledError`. This is the
normal result of a cancel. Show the bug report only for real errors.

```ts
// ❌ BAD: a user cancel shows the bug report view.
} catch (err) {
  this.statusView.renderBugReport(err as Error);
}
```

```ts
// ✅ GOOD: LighthousePanel.handleError()
if (err instanceof CancelledError) {
  return;
}
if (err instanceof Error) {
  this.statusView.renderBugReport(err);
}
```

### 3. Keep worker traffic scoped to the run's sessions

The CDP connection is shared by all of DevTools. `ProtocolService` forwards only messages for the
session it made in `attach()` and its child sessions (`#knownSessionIds`). Worker action names
(`navigation`, `snapshot`, `startTimespan`, `endTimespan`) must match `LighthouseWorkerService.ts`.
Change both sides together.

```ts
// ❌ BAD: sends every DevTools session's traffic into the worker.
onEvent<T extends ProtocolClient.CDPConnection.Event>(event: ProtocolClient.CDPConnection.CDPEvent<T>): void {
  void this.send('dispatchProtocolMessage', {message: event});
}
```

```ts
// ✅ GOOD: ProtocolService.dispatchProtocolMessage()
if (!message.sessionId || !this.#knownSessionIds.has(message.sessionId)) {
  return;
}
void this.send('dispatchProtocolMessage', {message});
```

### 4. Get categories and run settings from `getPresets()` and `getRuntimeSettings()`

Both lists are built once and cached. Each entry resolves a `SettingsUI.LighthouseSettings`
descriptor. A new category needs a descriptor, a `SettingUIRegistration` in `lighthouse-meta.ts`,
and a preset with `supportedModes` and `userMetric`. Tests that change settings must reset the
cache.

```ts
// ❌ BAD: bypasses the descriptor. If this runs first, the setting gets the wrong storage type.
const perf = Common.Settings.Settings.instance().createSetting('lighthouse.cat-perf', true);
```

```ts
// ✅ GOOD: read the shared list. In tests, reset it in beforeEach.
const enabled = getPresets().filter(preset => preset.setting.get()).map(preset => preset.configID);
Lighthouse.LighthouseController.clearSettingsCacheForTest();
```

### 5. Keep the hooks that E2E and web tests read

`test/e2e/helpers/lighthouse-helpers.ts` reads `_lighthouseResultForTesting` and
`_lighthouseArtifactsForTesting` from the `.lh-root` element. It also calls
`LighthousePanel.instance().reportSelector.hasItems()`. Chromium web tests listen to the
`Events` values by name. Don't rename or remove these hooks.

```ts
// ❌ BAD: the naming lint "fix" breaks web tests that listen to 'PageAuditabilityChanged'.
export enum Events {
  PAGE_AUDITABILITY_CHANGED = 'page-auditability-changed',
}
```

```ts
// ✅ GOOD: LighthouseController.ts keeps the names and says why.
export enum Events {
  /* eslint-disable @typescript-eslint/naming-convention -- Used by web_tests. */
  PageAuditabilityChanged = 'PageAuditabilityChanged',
  /* eslint-enable @typescript-eslint/naming-convention */
}
```

## Verification

```bash
./dt test front_end/panels/lighthouse
autoninja -C out/Default front_end/panels/lighthouse:unittests
./dt lint front_end/panels/lighthouse
./dt test test/e2e/lighthouse
```

In unit tests, pass a stubbed `ProtocolService` and a `LighthouseController` to
`LighthousePanel.instance({forceNew: true, protocolService, controller})`.

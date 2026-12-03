# Mobile throttling (`front_end/panels/mobile_throttling/`)

## Overview

This module owns the throttling controls that other panels embed: network conditions, CPU
throttling, "Offline", hardware concurrency, and `Save-Data`. It also owns the "Throttling" tab
in Settings for custom network profiles and CPU calibration. Throttling state and new CDP or
emulation logic belong in [core/sdk](../../core/sdk/README.md), while this module keeps the UI
and saved settings in sync. CPU throttling presets live in [panels/common](../common/README.md),
and CrUX field data for "recommended" labels comes from
[models/crux-manager](../../models/crux-manager/README.md).

## Public Interface & Entrypoints

Use `mobile_throttling.ts` (`:bundle`) as the public barrel. It is visible to entrypoints, the
panels that embed throttling controls, and `devtools_panels_visibility` from
[`../visibility.gni`](../visibility.gni). Visible only to `../../entrypoints/*`,
`mobile_throttling-meta.ts` (`:meta`) registers the `throttling-conditions` Settings view and
four `network-conditions.*` actions.

## Local Invariants & Anti-Patterns

### 1. Set CPU throttling through `ThrottlingManager`

The SDK only knows a number. `ThrottlingManager` keeps the selected `CPUThrottlingOption`.
When the `calibrated-cpu-throttling` setting changes, it re-applies the rate only for a
calibrated option. If you set a bare rate, `determineOptionFromRate()` guesses the option.
It may pick a fixed preset with the same rate. A calibrated option has `rate()` 0 until the
user calibrates. Check for 0 and fall back, like `ThrottlingPresets.getMidTierMobileConditions()`.

```ts
// ❌ BAD: a bare rate. It is 0 if the user never calibrated.
SDK.CPUThrottlingManager.CPUThrottlingManager.instance().setCPUThrottlingRate(
    PanelsCommon.CPUThrottlingOption.CalibratedMidTierMobileThrottlingOption.rate());
```

```ts
// ✅ GOOD: pass the option, with a fallback for the uncalibrated case.
let option = PanelsCommon.CPUThrottlingOption.CalibratedMidTierMobileThrottlingOption;
if (option.rate() === 0) {
  option = PanelsCommon.CPUThrottlingOption.MidTierThrottlingOption;
}
MobileThrottling.ThrottlingManager.throttlingManager().setCPUThrottlingOption(option);
```

### 2. Global network controls need `ThrottlingManager`

`ThrottlingManager` is created lazily. Its constructor saves every global conditions change in
`activeNetworkThrottlingKeySetting` and restores it on startup. A global select must also follow
changes made elsewhere. `createForGlobalConditions()` does both through
`bindToGlobalConditions`. An unbound select only fires `CONDITIONS_CHANGED`.

```ts
// ❌ BAD: the choice may not be saved, and the select misses changes from other panels.
const select = new MobileThrottling.NetworkThrottlingSelector.NetworkThrottlingSelect(selectElement, {title});
select.addEventListener(MobileThrottling.NetworkThrottlingSelector.Events.CONDITIONS_CHANGED, ({data}) => {
  if (!('block' in data)) {
    SDK.NetworkManager.MultitargetNetworkManager.instance().setNetworkConditions(data);
  }
});
```

```ts
// ✅ GOOD
MobileThrottling.NetworkThrottlingSelector.NetworkThrottlingSelect.createForGlobalConditions(element, title);
```

### 3. Custom profile keys only grow

`ThrottlingManager` finds the active custom profile by its `key`. `ThrottlingSettingsTab`
reads the highest `USER_CUSTOM_SETTING_<n>` index at startup. Each new profile gets the next
index, even after a delete. Store `download` and `upload` in bytes per second
(kbit/s × 1000 / 8). Use `-1` for "no limit".

```ts
// ❌ BAD: after a delete, the new key can match an existing profile.
const key: SDK.NetworkManager.UserDefinedThrottlingConditionKey =
    `USER_CUSTOM_SETTING_${this.customUserConditions.get().length + 1}`;
```

```ts
// ✅ GOOD: based on #addButtonClicked().
this.#customUserConditionsCount++;
const key: SDK.NetworkManager.UserDefinedThrottlingConditionKey =
    `USER_CUSTOM_SETTING_${this.#customUserConditionsCount}`;
```

### 4. Calibration must restore the inspected page

`CalibrationController.start()` navigates the primary page target to `about:blank` and runs a
benchmark there. `abort()` makes the next step throw. `end()` goes back to the original URL.
Always call `end()` in a `finally` block. `CPUThrottlingCard.willHide()` calls `abort()`.

```ts
// ❌ BAD: a cancel or a benchmark error leaves the page on about:blank.
if (await this.controller.start()) {
  for await (const result of this.controller.iterator()) {
    this.#progressWorked = result.progress;
  }
  await this.controller.end();
}
```

```ts
// ✅ GOOD: shortened from CPUThrottlingCard.runCalibration().
try {
  if (!await this.controller.start()) {
    return;
  }
  for await (const result of this.controller.iterator()) {
    this.#progressWorked = result.progress;
    this.requestUpdate();
  }
} finally {
  await this.controller.end();
}
```

### 5. Keep the order of `ThrottlingPresets.networkPresets`

`ThrottlingPresets.ts` puts `networkPresets` on `globalThis.MobileThrottling`.
`front_end/Tests.js` reads `MobileThrottling.networkPresets[0]` to `[3]` by index. It expects
Fast 4G, Slow 4G, Slow 3G, and Offline, in that order. Add new presets at the end.

```ts
// ❌ BAD: every index that Tests.js uses now points to a different preset.
static networkPresets = [SDK.NetworkManager.NoThrottlingConditions, SDK.NetworkManager.Fast4GConditions, /* ... */];
```

```ts
// ✅ GOOD
static networkPresets: SDK.NetworkManager.Conditions[] = [
  SDK.NetworkManager.Fast4GConditions,
  SDK.NetworkManager.Slow4GConditions,
  SDK.NetworkManager.Slow3GConditions,
  SDK.NetworkManager.OfflineConditions,
];
```

## Verification

```bash
./dt test front_end/panels/mobile_throttling
autoninja -C out/Default front_end/panels/mobile_throttling:unittests
./dt lint front_end/panels/mobile_throttling
```

CPU calibration also has an E2E test: `./dt test test/e2e/throttling`. In unit tests, call
`ThrottlingManager.instance({forceNew: true})` after you reset `MultitargetNetworkManager`.

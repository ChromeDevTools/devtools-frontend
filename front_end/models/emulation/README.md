# Emulation (`front_end/models/emulation/`)

## Overview

This module owns device emulation state, screenshot capture, the emulated device catalog, and
shared user-agent presets. It tracks viewport size, zoom scale, orientation lock, touch mode,
safe-area insets, and display cutouts.

The device toolbar, frame, and rulers live in [panels/emulation](../../panels/emulation/README.md),
and the custom device editor lives in `panels/settings/emulation`. Low-level `Emulation` CDP
commands live in [core/sdk](../../core/sdk/README.md), and sensor overrides live in
[panels/sensors](../../panels/sensors/README.md).

## Public Interface & Entrypoints

Import from the public barrel `emulation.ts` (`:bundle`); there is no `-meta.ts` entrypoint.
`foundation/Universe.ts` always creates `EmulatedDevicesList`. It creates `DeviceModeModel` only
when `supportsEmulation` is `true` (`devtools_app` and `inspector`), so `universe.deviceModeModel`
is `null` in other entrypoints such as `worker_app`.

## Local Invariants & Anti-Patterns

### 1. Keep `emulatedDevices` ChromeDriver-parseable and use `%s` for Chrome UAs

ChromeDriver's `embed_mobile_devices_in_cpp.py` extracts `emulatedDevices` between
`// DEVICE-LIST-BEGIN` and `// DEVICE-LIST-END` and parses it with Python's `ast.literal_eval()`.
Keep keys quoted and values as plain literals in that block, and wrap JS expressions in
`DEVICE-LIST-IF-JS` / `DEVICE-LIST-ELSE` / `DEVICE-LIST-END-IF` comments. Use `Chrome/%s` or
`CriOS/%s` in both `emulatedDevices` and `userAgentGroups` so `patchUserAgentWithChromeVersion()`
fills in the running Chrome version.

```ts
// ❌ BAD: unquoted keys, bare JS call, and hardcoded Chrome version break ChromeDriver or tests.
const emulatedDevices = [
  // DEVICE-LIST-BEGIN
  {
    title: i18nLazyString(UIStrings.laptopWithTouch),
    'user-agent': 'Mozilla/5.0 (Linux; Android 16; Pixel 10) Chrome/120.0.0.0 Mobile Safari/537.36',
  },
  // DEVICE-LIST-END
];
```

```ts
// ✅ GOOD: quoted keys, DEVICE-LIST-IF-JS fallback, and Chrome/%s placeholder.
const emulatedDevices = [
  // DEVICE-LIST-BEGIN
  {
    /* DEVICE-LIST-IF-JS */
    'title': i18nLazyString(UIStrings.laptopWithTouch),
    /* DEVICE-LIST-ELSE
    'title': 'Laptop with touch',
    DEVICE-LIST-END-IF */
    'user-agent': 'Mozilla/5.0 (Linux; Android 16; Pixel 10) AppleWebKit/537.36 Chrome/%s Mobile Safari/537.36',
  },
  // DEVICE-LIST-END
];
```

### 2. Clear `userAgentMetadata` whenever `userAgent` is empty

CDP rejects `setUserAgentOverride` when `userAgent` is empty and `userAgentMetadata` is non-null.
That error silently leaves the previous device's user agent active. `DeviceModeModel.applyUserAgent()`
always sends `null` metadata for an empty `userAgent`. `EmulatedDevice.fromJSONV1()` and
`toJSON()` also drop metadata when `userAgent` is empty.

```ts
// ❌ BAD: CDP rejects empty userAgent with metadata, so the old UA override stays stuck.
this.#multitargetNetworkManager.setUserAgentOverride(userAgent, userAgentMetadata);
```

```ts
// ✅ GOOD: drop metadata whenever userAgent is empty (DeviceModeModel.applyUserAgent()).
this.#multitargetNetworkManager.setUserAgentOverride(userAgent, userAgent ? userAgentMetadata : null);
```

### 3. Clone `userAgentGroups` metadata before patching Chrome versions

`MultitargetNetworkManager.patchUserAgentMetadataWithChromeVersion()` mutates `brands` and
`fullVersion` in place. Most presets with metadata in `userAgentGroups` expose static object
literals, while `'Chrome — Googlebook'` computes fresh metadata in a getter. Call
`getUserAgentMetadata()`, or read `preset.metadata` once and clone it before patching, so `%s`
placeholders stay intact.

```ts
// ❌ BAD: mutates the shared userAgentGroups literal and breaks later calls and tests.
const preset = findUserAgentPreset(userAgent);
if (preset?.metadata) {
  SDK.NetworkManager.MultitargetNetworkManager.patchUserAgentMetadataWithChromeVersion(preset.metadata);
}
```

```ts
// ✅ GOOD: read once, clone, and patch the copy (UserAgentGroups.ts).
const metadata = findUserAgentPreset(userAgent)?.metadata;
if (metadata) {
  const patchedMetadata = structuredClone(metadata);
  SDK.NetworkManager.MultitargetNetworkManager.patchUserAgentMetadataWithChromeVersion(patchedMetadata);
  return patchedMetadata;
}
```

### 4. Defer fit scale until `setAvailableSize()` and guard scale-map writes

Before `setAvailableSize()` runs, `#preferredSize` is `1x1` and `#initialized` is `false`.
Computing a fit scale too early shrinks the zoom (down to `0.01`) and overwrites the saved scale. In
`emulate()`, keep `#isApplyingDeviceScale = true` while updating scale settings, defer fit
scaling with `#autoFitScaleOnInitialize = true` until layout arrives, and let an explicit `scale`
override `emulation.device-scale-map`.

```ts
// ❌ BAD: computes fit scale against 1x1 before layout and lets listeners save intermediate state.
this.#autoAdjustScaleSetting.set(scale === undefined);
this.#scaleSetting.set(scale ?? this.calculateFitScale(orientation.width, orientation.height));
```

```ts
// ✅ GOOD: guard map saves and defer fit scale until setAvailableSize() sets #initialized.
this.#isApplyingDeviceScale = true;
try {
  this.#autoFitScaleOnInitialize = scale === undefined && !this.#initialized;
  if (scale !== undefined) {
    this.#scaleSetting.set(scale);
  } else if (this.#initialized) {
    this.#updateFitScale();
  }
} finally {
  this.#isApplyingDeviceScale = false;
}
this.#saveScaleForCurrentDevice();
```

## Verification

```bash
./dt test front_end/models/emulation
autoninja -C out/Default front_end/models/emulation:foundation_unittests
./dt lint front_end/models/emulation
./dt test test/e2e/emulation
```

Stub `Platform.HostRuntime.HOST_RUNTIME.getUserAgent` when testing `%s` Chrome version patching.
Use `updateHostConfig({devToolsMobileSafeAreaEmulation: {enabled: true}})` when testing safe-area
insets or display cutouts.

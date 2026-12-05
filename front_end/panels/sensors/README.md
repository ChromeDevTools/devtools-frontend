# Sensors panel (`front_end/panels/sensors/`)

## Overview

This module owns the Sensors drawer tab and the Locations settings tab. The views only show and
edit custom locations and overrides for geolocation, timezone, locale, device orientation, touch,
idle state, hardware concurrency, CPU pressure, and CPU performance tier. `SDK.EmulationModel`
and `SDK.CPUThrottlingManager` send the CDP commands, so put new emulation logic in
[core/sdk](../../core/sdk/README.md). Setting descriptors live in `core/sdk/SDKSettings.ts` and
`ui/settings/EmulationSettings.ts`; see also [settings](../settings/README.md) and
[ui/legacy](../../ui/legacy/README.md).

## Public Interface & Entrypoints

`sensors.ts` is the public barrel for this module. `sensors-meta.ts` registers both the `sensors`
drawer view and the `emulation-locations` settings view. It also registers the Settings UI options
for CPU pressure, touch, idle detection, and CPU performance.

## Local Invariants & Anti-Patterns

### 1. Load the host CPU tier before you build `SensorsView`

The "No override" CPU pressure label shows the host's default performance tier. Wait for
`updateHostDefaultCPUPerformanceTier()` before you create `SensorsView`, so the label has a
tier on first render.

```ts
// ❌ BAD: the view renders before the host tier is known.
const Sensors = await loadEmulationModule();
return new Sensors.SensorsView.SensorsView(
    undefined, [universe.settings, universe.targetManager, universe.cpuThrottlingManager]);
```

```ts
// ✅ GOOD: sensors-meta.ts
const [Sensors] = await Promise.all([
  loadEmulationModule(),
  universe.cpuThrottlingManager.updateHostDefaultCPUPerformanceTier(),
]);
return new Sensors.SensorsView.SensorsView(
    undefined, [universe.settings, universe.targetManager, universe.cpuThrottlingManager]);
```

### 2. Let `EmulationModel` apply setting-backed overrides

Touch, idle detection, and CPU pressure are settings. `SDK.EmulationModel` listens to them and
sends the CDP commands for every target. The panel only renders the control. A new option value
needs an entry in `sensors-meta.ts` and a case in the `EmulationModel` listener.

```ts
// ❌ BAD: the panel sends CDP to one model and skips the setting. Other targets miss it.
emulationModel.overrideEmulateTouch(value === 'force');
```

```ts
// ✅ GOOD: render the control. EmulationModel reacts to the setting change.
SettingsUI.SettingsUI.renderControlForSetting(
    input.touchSetting, i18nString(UIStrings.forcesTouchInsteadOfClick));
```

### 3. Send location and orientation to every `EmulationModel`

`EmulationModel` does not listen to the location and orientation settings. `SensorsView`
applies them itself. Use the injected `#targetManager`, and loop over all models, not only the
primary page. Store the value with `toSetting()` so `parseSetting()` can restore it.

```ts
// ❌ BAD: a global lookup that skips every target except the primary page.
SDK.TargetManager.TargetManager.instance().primaryPageTarget()
    ?.model(SDK.EmulationModel.EmulationModel)?.emulateLocation(location);
```

```ts
// ✅ GOOD: SensorsView.#applyLocation()
for (const emulationModel of this.#targetManager.models(SDK.EmulationModel.EmulationModel)) {
  emulationModel.emulateLocation(this.#locationOverrideEnabled ? this.#location : null).catch(/* ... */);
}
```


## Verification

```bash
./dt test front_end/panels/sensors
autoninja -C out/Default front_end/panels/sensors:unittests
./dt lint front_end/panels/sensors
./dt test test/e2e/sensors
```

Unit tests pass the three services to the `SensorsView` constructor.

# Device Mode (`front_end/panels/emulation/`)

## Overview

This module owns the device mode UI: the toolbar, the resizable device frame with rulers, and the
media query bar. It also owns `AdvancedApp`, which lays out the inspector view and inspected page
area for each dock side. Emulation state and CDP calls belong in `models/emulation`
([`DeviceModeModel`](../../models/emulation/DeviceModeModel.ts)), so this module only shows state
and sends user input to the model. The toolbar's network throttling and save-data controls come
from `panels/mobile_throttling`.

## Public Interface & Entrypoints

The public barrel is `emulation.ts` (`:bundle`), visible only to entrypoints, a few sibling
panels, and the shared panels list; ask an owner before adding a new consumer. `emulation-meta.ts`
(`:meta`, entrypoints only) registers `AdvancedAppProvider`, the device-mode and screenshot
actions, the main toolbar button, menu items, and Settings UI for `EmulationSettings`. In the
undocked toolbox window, the `device_mode_emulation_frame`
[entrypoint](../../entrypoints/device_mode_emulation_frame/device_mode_emulation_frame.ts) calls
`window.opener.Emulation.AdvancedApp.instance().deviceModeEmulationFrameLoaded(document)` without
type checks, so keep `globalThis.Emulation.AdvancedApp` and those method names in sync.

## Local Invariants & Anti-Patterns

### 1. Change emulation state through `DeviceModeModel`

`DeviceModeModel` owns the device, size, scale, and UA. It applies them to the primary page
target and fires `Events.UPDATED`, which redraws the view. A direct CDP call skips that state.
The next model update then undoes it.

```ts
// ❌ BAD: the UI sends the override itself. DeviceModeModel and the toolbar never see it.
const emulationModel = target.model(SDK.EmulationModel.EmulationModel);
void emulationModel?.emulateDevice({width, height: 0, deviceScaleFactor: 0, mobile: false});
```

```ts
// ✅ GOOD: as in DeviceModeView's onApplyPresetSize.
this.model.emulate(EmulationModel.DeviceModeModel.Type.Responsive, null, null);
this.model.setWidthAndScaleToFit(width);
```

### 2. Send page bounds only through `InspectedPagePlaceholder`

The embedder draws the page at the bounds that `AdvancedApp` sends with
`setInspectedPageBounds()`. Leave that call to `AdvancedApp`. It skips updates while the dock
side changes. `InspectedPagePlaceholder.update()` skips updates while it is detached or hidden
(`checkVisibility()`), because a 0x0 rect would shrink the page to 1x1.

```ts
// ❌ BAD: DeviceModeView measures and sends bounds itself, even mid dock change.
const rect = this.contentElement.getBoundingClientRect();
Host.InspectorFrontendHost.InspectorFrontendHostInstance.setInspectedPageBounds(rect);
```

```ts
// ✅ GOOD: ask the placeholder. AdvancedApp listens to Events.UPDATE.
InspectedPagePlaceholder.instance().update();
```

### 3. Measure the DOM through `ViewOutput`, after the update

The `DeviceModeView` presenter does not query the view's DOM. The view sets
`output.measureContentArea`.
The presenter calls it only after `updateComplete`, so the new layout is in place.

```ts
// ❌ BAD: the presenter queries the view's DOM before the render finished.
this.requestUpdate();
const area = this.contentElement.querySelector('.device-mode-content-area');
```

```ts
// ✅ GOOD: as in DeviceModeView.updateUI().
this.requestUpdate();
void this.updateComplete.then(() => this.contentAreaResized());
// contentAreaResized() reads this.#viewOutput.measureContentArea?.().
```

### 4. In `AdvancedApp`, release `DeviceModeView` before you acquire it

`DeviceModeView` lives in the main window when docked and in the toolbox window when undocked.
`#performUpdate()` renders the view that passes `deviceModeView: null` first. Then
`WrapperWidget` detaches the widget before the other view attaches it. `#performUpdate()`
renders synchronously, because the dock side handlers measure the placeholder right after it.

```ts
// ❌ BAD (docked): the root view attaches DeviceModeView while the toolbox still holds it.
this.#view(viewInput, undefined, this.#rootView.element);
if (this.#toolboxRootView) {
  this.#toolboxView({deviceModeView: null}, undefined, this.#toolboxRootView.element);
}
```

```ts
// ✅ GOOD (docked): release in the toolbox first, then acquire in the root view.
if (this.#toolboxRootView) {
  this.#toolboxView({deviceModeView: null}, undefined, this.#toolboxRootView.element);
}
this.#view(viewInput, undefined, this.#rootView.element);
```

## Verification

```bash
./dt test front_end/panels/emulation
autoninja -C out/Default front_end/panels/emulation:unittests
./dt lint front_end/panels/emulation
./dt test test/e2e/emulation
```

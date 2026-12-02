# Device Mode (`front_end/panels/emulation/`)

## Overview

This module is the device mode UI and the docked app shell. It holds the device toolbar,
the resizable device frame with rulers, and the media query bar. It also holds
`AdvancedApp`, which lays out the inspector view and the inspected page area for each dock
side.

It is in the `panels` layer. Emulation state belongs in `models/emulation`
([`DeviceModeModel`](../../models/emulation/DeviceModeModel.ts)). That model talks to CDP
through `SDK.EmulationModel`. This module shows the state and sends user input to the model.
It must not send `Emulation` CDP commands itself. The toolbar's network throttling and save-data
controls come from `panels/mobile_throttling`.

## Public Interface & Entrypoints

| GN target | Entrypoint | Visibility | Purpose |
| :--- | :--- | :--- | :--- |
| `:bundle` | `emulation.ts` | Entrypoints, a few sibling panels, and the shared panels list | Public barrel. |
| `:meta` | `emulation-meta.ts` | Entrypoints only | Actions, toolbar item, app provider, Settings UI, context menu items. |
| `:emulation` | — (`devtools_ui_module`) | — | Implementation sources. |
| `:css_files` | — (`generate_css`) | — | The module's CSS files. |
| `:unittests` | — (`devtools_ui_module`, `testonly`) | — | Unit tests for this directory. |

`BUILD.gn` has the exact `visibility` lists. Ask an owner before you add a new consumer.

`emulation.ts` defines the public surface. Files it does not re-export are internal.

`emulation-meta.ts` registers the `emulation.toggle-device-mode` and screenshot actions, the
main toolbar button, and the `AdvancedAppProvider`. It also adds Settings UI for the
`EmulationSettings` show media queries and show rulers descriptors, and screenshot items in
the device mode menu.

The [`device_mode_emulation_frame`](../../entrypoints/device_mode_emulation_frame/device_mode_emulation_frame.ts)
entrypoint runs in the undocked toolbox window. It calls
`window.opener.Emulation.AdvancedApp.instance().deviceModeEmulationFrameLoaded(document)` without
type checks. Keep the `globalThis.Emulation.AdvancedApp` export and those method names in sync
with it.

- **Key classes:**
  - `AdvancedApp` (`AdvancedApp.ts`): the root app. It renders a `devtools-split-view` for the
    dock side and moves `DeviceModeView` into the toolbox window when undocked.
  - `AdvancedAppProvider` (`AdvancedApp.ts`): the lazy `UI.AppProvider` from the meta file.
  - `DeviceModeView` (`DeviceModeView.ts`): the device frame, resizers, and `Ruler`s. Its
    `ActionDelegate` handles the toggle and screenshot actions.
  - `DeviceModeToolbar` (`DeviceModeToolbar.ts`): device, size, scale, DPR, UA, and
    throttling controls.
  - `MediaQueryInspector` (`MediaQueryInspector.ts`): media query markers for the primary
    page target.
  - `InspectedPagePlaceholder` (`InspectedPagePlaceholder.ts`): the empty area where the
    embedder draws the page. It fires `Events.UPDATE` with the page bounds.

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
side changes. `InspectedPagePlaceholder.update()` skips updates while it is detached, because
a 0x0 rect would shrink the page to 1x1.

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
this.#view(viewInput, undefined, this.#rootView.contentElement);
if (this.#toolboxRootView) {
  this.#toolboxView({deviceModeView: null}, undefined, this.#toolboxRootView.contentElement);
}
```

```ts
// ✅ GOOD (docked): release in the toolbox first, then acquire in the root view.
if (this.#toolboxRootView) {
  this.#toolboxView({deviceModeView: null}, undefined, this.#toolboxRootView.contentElement);
}
this.#view(viewInput, undefined, this.#rootView.contentElement);
```

## Verification

```bash
./dt test front_end/panels/emulation
autoninja -C out/Default front_end/panels/emulation:unittests
./dt lint front_end/panels/emulation
./dt test test/e2e/emulation
```

# Settings (`front_end/panels/settings/`)

## Overview

This module implements the DevTools Settings screen. It is the dialog that opens with `F1`.
`SettingsScreen` hosts one tab for each view registered at the `SETTINGS_VIEW` location.
This module provides the Preferences, Workspace, AI innovations, Experiments, Ignore list,
Backend linking, and Shortcuts tabs.

The module is in the `panels` layer (`core -> models -> ui -> panels`). It renders settings
that other modules own. It must not own their storage. Setting descriptors live in the modules
that own them, such as `core/`, `models/`, or `ui/settings/`. For how descriptors work, see
[`core/common/README.md`](../../core/common/README.md).

## Public Interface & Entrypoints

| GN target | Entrypoint | Visibility | Purpose |
| :--- | :--- | :--- | :--- |
| `:bundle` | `settings.ts` | Entrypoints, a sibling panel, `devtools_panels_visibility` | Public barrel |
| `:meta` | `settings-meta.ts` | Entrypoints | Lazy tab, action, location, and revealer registrations |
| `:settings` | — (implementation) | — | `devtools_ui_module` with all non-test `.ts` files |
| `:unittests` | — | — (`testonly`) | Unit tests for this directory |
| `./components:bundle` | `components/components.ts` | This module | `SyncSection` |
| `./emulation:meta` | `emulation/emulation-meta.ts` | This module, entrypoints | Devices tab |

`BUILD.gn` has the exact `visibility` lists. Ask an owner before you add a new consumer.

`settings.ts` defines the public surface. Files it does not re-export are internal.
`emulation/` is a sub-module with its own targets. Other modules should not import the bundle.
Use `Common.Revealer.reveal()` instead.

Key classes:

- `SettingsScreen` (`SettingsScreen.ts`): singleton dialog and `ViewLocationResolver` for
  `SETTINGS_VIEW`.
- `AISettingsTab` (`AISettingsTab.ts`): AI feature toggles, gated by `AiSetting` and host config.
- `WorkspaceSettingsTab` and `EditFileSystemView`: workspace folders and their exclusions.
- `FrameworkIgnoreListSettingsTab`: ignore-list toggles and patterns.
- `KeybindsSettingsTab`: shortcut editor; resolves `activeKeybindSetSettingDescriptor`.
- `BackendLinkingSettingsTab`: rules stored in `network.backend-linking-rules`.

## Local Invariants & Anti-Patterns

### 1. Keep `settings-meta.ts` lazy

The meta file loads at startup. It may import the bundle only as a type and through
`loadSettingsModule()`.

```ts
// ❌ BAD: a value import pulls every tab into the startup bundle.
import * as Settings from './settings.js';
```

```ts
// ✅ GOOD: type-only import, plus a dynamic import inside loadView().
import type * as Settings from './settings.js';

UI.ViewManager.registerViewExtension({
  // location, id, title, ...
  async loadView() {
    const Settings = await loadSettingsModule();
    return new Settings.WorkspaceSettingsTab.WorkspaceSettingsTab();
  },
});
```

### 2. Add tabs by registration, and declare the settings they own

`SettingsScreen` builds its tabs from `UI.ViewManager` views at `SETTINGS_VIEW`.
`SettingsScreen.Revealer` uses the view's `settings` list to find the tab for a setting.
Then it calls `highlightObject()` on the tab, if the tab has it.

```ts
// ❌ BAD: hard-wiring a tab into the screen. Revealing its setting finds no tab.
SettingsScreen.instance().appendView(myView);
```

```ts
// ✅ GOOD: from settings-meta.ts (backend-linking tab).
UI.ViewManager.registerViewExtension({
  location: UI.ViewManager.ViewLocationValues.SETTINGS_VIEW,
  id: 'backend-linking',
  settings: ['network.backend-linking-rules'],
  // title, order, loadView, ...
});
```

### 3. Show a preference by registering UI metadata, not by editing `GenericSettingsTab`

`GenericSettingsTab.isSettingVisible()` accepts a setting only if its `SettingUIDescriptor` has a
`title` and a `category`. The tab also skips categories that are not in `explicitSectionOrder`.
AI, GRID, MOBILE, EMULATION, and RENDERING are left out on purpose.

```ts
// ❌ BAD: special-casing one setting inside the Preferences tab.
sections.push({category, heading, settings: [mySetting]});
```

```ts
// ✅ GOOD: register in the owner's -meta.ts (example from inspector_main-meta.ts).
SettingsUI.SettingUIRegistration.register(SettingsUI.InspectorMainSettings.adBlockingEnabledSettingDescriptor, {
  category: Common.Settings.SettingCategory.NETWORK,
  title: i18nLazyString(UIStrings.forceAdBlocking),
});
```

### 4. Resolve settings from descriptors, not names

Tabs resolve the descriptor that the owning module exports. `AISettingsTab` still calls
`createSetting()` in places; don't copy that.

```ts
// ❌ BAD: string key and a copied default. A typo or wrong storage type creates a different setting.
const keybindSet = Common.Settings.Settings.instance().createSetting('active-keybind-set', 'devToolsDefault');
```

```ts
// ✅ GOOD: from KeybindsSettingsTab.ts.
const keybindSet =
    Common.Settings.Settings.instance().resolve(Settings.MainSettings.activeKeybindSetSettingDescriptor);
```

### 5. Inject the view and keep it pure

Every tab takes a `view` argument that defaults to its `DEFAULT_VIEW` (or
`*_DEFAULT_VIEW`). Views render only from their input. Tests replace the view with
`createViewFunctionStub()`.

```ts
// ❌ BAD: the view reads global state.
export const DEFAULT_VIEW: View = (input, _output, target) => {
  const fileSystems = Persistence.IsolatedFileSystemManager.IsolatedFileSystemManager.instance().fileSystems();
};
```

```ts
// ✅ GOOD: from WorkspaceSettingsTab.ts.
constructor(view: View = DEFAULT_VIEW) {
  super();
  this.#view = view;
}
```

### 6. Pair listeners with the widget lifecycle

Tabs live in a long-lived singleton dialog. Add model listeners in `wasShown()` and remove them in
`willHide()`. Otherwise hidden tabs keep updating and leak.

```ts
// ❌ BAD: listener added in the constructor and never removed.
constructor(view: View = DEFAULT_VIEW) {
  super();
  Persistence.IsolatedFileSystemManager.IsolatedFileSystemManager.instance().addEventListener(
      Persistence.IsolatedFileSystemManager.Events.FileSystemAdded, this.requestUpdate, this);
}
```

```ts
// ✅ GOOD: from WorkspaceSettingsTab.ts.
override willHide(): void {
  super.willHide();
  Common.EventTarget.removeEventListeners(this.#eventListeners);
  this.#eventListeners = [];
}
```

## Verification

```bash
./dt test front_end/panels/settings
autoninja -C out/Default front_end/panels/settings:unittests
./dt lint front_end/panels/settings
./dt test test/e2e/settings
```

- Sub-modules have their own targets, for example `front_end/panels/settings/components:unittests`
  and `front_end/panels/settings/emulation:unittests`.
- Tests that call `SettingsScreen.instance({forceNew: true})` must call
  `SettingsScreen.removeInstanceForTesting()` in `afterEach` (see `SettingsScreen.test.ts`).

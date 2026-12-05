# Settings (`front_end/panels/settings/`)

## Overview

This module owns the DevTools Settings dialog that opens with `F1` and hosts tabs registered at
`SETTINGS_VIEW`. It provides the Preferences, Workspace, AI innovations, Experiments, Ignore list,
Backend linking, and Shortcuts tabs. It renders settings owned elsewhere and must not own their
storage. Setting descriptors live in the modules that own them, such as `core/`, `models/`, or
`ui/settings/`; see [`core/common/README.md`](../../core/common/README.md).

## Public Interface & Entrypoints

The public barrel is `settings.ts`; other modules should use `Common.Revealer.reveal()` instead of
importing it, and new consumers need an owner's approval. Sub-module `components/` exposes
`SyncSection` via `components/components.ts` only to this module. Sub-module `emulation/` exposes
the Devices tab via `emulation/emulation-meta.ts` to this module and entrypoints.

## Local Invariants & Anti-Patterns

### 1. Add tabs by registration, and declare the settings they own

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

### 2. Show a preference by registering UI metadata, not by editing `GenericSettingsTab`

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

### 3. Pair listeners with the widget lifecycle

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

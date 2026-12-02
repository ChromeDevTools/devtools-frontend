# UI Settings (`front_end/ui/settings/`)

## Overview

This module holds two things. The first is the `SettingDescriptor` constants for settings that
only UI-layer code (panels, entrypoints, and `ui/`) uses. There is one file per owner, for
example `ConsoleSettings.ts` or `TimelineSettings.ts`. The second is `SettingUIRegistration`. It
is the registry of UI metadata
(title, category, order, options) that the Settings tab and the Command Menu read.

The module is in the `ui` layer (`core -> models -> ui -> panels`). It depends only on
`core/common` and `core/platform`. A descriptor that `core/` or `models/` code reads belongs in
that lower module (for example `core/sdk/SDKSettings.ts`). A descriptor that a panel owns belongs
here, not in `panels/`. Panel `-meta.ts` files load at startup and must not import panel code,
but they can import this module. See the
[`devtools-setting-migration`](../../../.agents/skills/devtools-setting-migration/SKILL.md)
skill for the migration workflow. See [`core/common`](../../core/common/README.md) for how
descriptors resolve, and [`panels/settings`](../../panels/settings/README.md) for the screen that
renders them.

## Public Interface & Entrypoints

| GN target | Entrypoint | Visibility | Purpose |
| :--- | :--- | :--- | :--- |
| `:bundle` | `settings.ts` | Entrypoints, panels, `ui/legacy`, `ui/components`, testing, component docs, `devtools_visibility` | Descriptor files and `SettingUIRegistration` |
| `:settings` | — (implementation) | — | `devtools_ui_module` with all non-test sources |
| `:unittests` | — (tests) | — (`testonly`) | `SettingUIRegistration.test.ts` |

There is no `-meta.ts` file and no `:meta` target. Other modules' `-meta.ts` files call
`register()`. `BUILD.gn` has the exact `visibility` lists.

`settings.ts` defines the public surface. Files it does not re-export are internal.

Key classes:

- `SettingUIRegistration` (`SettingUIRegistration.ts`): the module-level registry. It has
  `register`, `resolve`, `maybeResolve`, `getRegisteredSettings`, and `resetSettings`.
- `SettingUIDescriptor` (`SettingUIRegistration.ts`): UI metadata for one setting. Titles, tags,
  and option titles are lazy functions, so this module defines no UI strings.
- `SettingUI` (`SettingUIRegistration.ts`): what `resolve` returns. Its getters call the lazy
  strings.
- `RegisteredSettingUI` (`SettingUIRegistration.ts`): a descriptor and its UI metadata.
  `GenericSettingsTab` in `panels/settings` reads these.
- `<Owner>Settings.ts` (for example `ConsoleSettings.ts`, `MainSettings.ts`): exported
  `Common.Settings.SettingDescriptor` constants.

## Local Invariants & Anti-Patterns

### 1. Descriptor files hold data only

A `<Owner>Settings.ts` file exports `SettingDescriptor` constants and the value types they
need. UI strings and `register()` calls go in the owner's `-meta.ts` file. `core/i18n` is not in
`ts_deps`.

```ts
// ❌ BAD (in ConsoleSettings.ts): UI metadata and a registration side effect.
export const consoleEagerEvalSettingDescriptor = {/* ... */};
SettingUIRegistration.register(consoleEagerEvalSettingDescriptor, {
  category: Common.Settings.SettingCategory.CONSOLE,
  title: i18nLazyString(UIStrings.eagerEvaluation),
});
```

```ts
// ✅ GOOD: ConsoleSettings.ts has the data. console-meta.ts registers the UI.
export const consoleEagerEvalSettingDescriptor: Common.Settings.SettingDescriptor<boolean> = {
  name: 'console-eager-eval',
  type: Common.Settings.SettingType.BOOLEAN,
  defaultValue: true,
  storageType: Common.Settings.SettingStorageType.SYNCED,
};
```

### 2. Keep one descriptor per setting name

`Common.Settings.Settings#resolve` caches by `name`. The first descriptor to resolve wins, so a
copy with another default or storage type is silently ignored. Import the shared descriptor.

```ts
// ❌ BAD (in panels/console): a second descriptor for 'console-eager-eval'.
const descriptor = {name: 'console-eager-eval', type: Common.Settings.SettingType.BOOLEAN, defaultValue: false};
const setting = Common.Settings.Settings.instance().resolve(descriptor);
```

```ts
// ✅ GOOD: as in ConsoleView.ts.
const setting =
    Common.Settings.Settings.instance().resolve(Settings.ConsoleSettings.consoleEagerEvalSettingDescriptor);
```

### 3. Register once, with a free `order` in its category

`register()` throws on a duplicate setting name. It also throws on a duplicate `order` in the
same category. Call it once, at the top level of a `-meta.ts` file. Leave out `order` unless the
position matters. In the Settings tab, settings without `order` come after ordered ones.

```ts
// ❌ BAD: GLOBAL order 3 is taken by searchAsYouTypeSettingDescriptor. DevTools throws at startup.
SettingsUI.SettingUIRegistration.register(SettingsUI.MainSettings.currentDockStateSettingDescriptor, {
  category: Common.Settings.SettingCategory.GLOBAL,
  order: 3,
});
```

```ts
// ✅ GOOD: from main-meta.ts. The one setting that needs order 3 claims it.
SettingsUI.SettingUIRegistration.register(SettingsUI.MainSettings.searchAsYouTypeSettingDescriptor, {
  category: Common.Settings.SettingCategory.GLOBAL,
  title: i18nLazyString(UIStrings.searchAsYouTypeSetting),
  order: 3,
});
```

### 4. Use `maybeResolve` for settings you don't own

`SettingUIRegistration.resolve` returns UI metadata, not a `Setting`. It throws if no UI is
registered. Use it only when your own `-meta.ts` file registers the setting. Code that renders
settings from other owners uses `maybeResolve`.

```ts
// ❌ BAD: throws if the owner never registered UI for this setting.
const title = SettingsUI.SettingUIRegistration.resolve(setting.descriptor()).title;
```

```ts
// ✅ GOOD: as in LayoutPane.ts.
const uiDescriptor = SettingsUI.SettingUIRegistration.maybeResolve(setting.descriptor());
const title = uiDescriptor?.title ?? '';
```

### 5. Register UI metadata locally in tests

The registry is global. `cleanupSettings()` in `testing/SettingsHelpers.ts` calls
`resetSettings()`. `setupSettingsHooks()` and `describeWithEnvironment` run it after each test.
Register the descriptors a test needs inside that test or its `beforeEach`.

```ts
// ❌ BAD: a side-effect import. The registrations are gone after the first test.
import './console-meta.js';
```

```ts
// ✅ GOOD: an explicit, per-test registration that fails fast on leaks.
beforeEach(() => {
  SettingsUI.SettingUIRegistration.register(SettingsUI.ConsoleSettings.consoleEagerEvalSettingDescriptor, {
    category: Common.Settings.SettingCategory.CONSOLE,
    title: () => i18n.i18n.lockedString('Eager evaluation'),
  });
});
```

## Verification

```bash
./dt test front_end/ui/settings
autoninja -C out/Default front_end/ui/settings:unittests
./dt lint front_end/ui/settings
./dt test test/e2e/settings
```

A new descriptor file must be added to `sources` in `BUILD.gn` and re-exported from
`settings.ts`. Also run the unit tests of the panel whose `-meta.ts` file registers it.

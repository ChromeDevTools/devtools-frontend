# UI Settings (`front_end/ui/settings/`)

## Overview

This module owns UI-only setting descriptors and the `SettingUIRegistration` metadata registry read
by the Settings tab and Command Menu. Panel-owned descriptors live here rather than in `panels/` so
startup `-meta.ts` files can import them without loading panel code. Descriptors read by `core/` or
`models/` belong in those lower modules instead. See [`core/common`](../../core/common/README.md)
for how descriptors resolve, [`panels/settings`](../../panels/settings/README.md) for the screen
that renders them, and
[`devtools-setting-migration`](../../../.agents/skills/devtools-setting-migration/SKILL.md) for the
migration workflow.

## Public Interface & Entrypoints

The public barrel is `settings.ts` (`:bundle`), which re-exports `SettingUIRegistration` and the
descriptor files. There is no `-meta.ts` file and no `:meta` target. Instead, other modules'
`-meta.ts` files call `SettingUIRegistration.register()`.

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

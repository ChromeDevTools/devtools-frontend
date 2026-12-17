# Internationalization (`front_end/core/i18n/`)

## Overview

This module owns string translation, locale selection, locale loading, and
locale-aware byte, time, and number formatting. Its build scripts and `locales/`
targets collect source strings and minify locale JSON files. The
`LocalizedString` brand lives in [core/platform](../platform/README.md), and
low-level ICU caching lives in `front_end/third_party/i18n`. DOM and Lit
placeholder formatting belong in `ui/i18n` and [ui/lit](../../ui/lit/README.md),
and string rules live in the
[localization cookbook](../../../docs/cookbook/localization.md).

## Public Interface & Entrypoints

`i18n.ts` (`:bundle`) is the sole TypeScript entrypoint, while
`locales/BUILD.gn` exposes `:locales`. Even though this module sits under
`front_end/core/`, `:bundle` is meant only for UI layers (`entrypoints/`,
`panels/`, and `ui/`). Existing `core/`, `models/`, `for_agents/`, and
`testing/` entries are legacy exceptions being removed; ask an owner before
adding non-UI consumers.

## Local Invariants & Anti-Patterns

### 1. Define number and unit formatters with `defineFormatter()`

The active locale does not exist at import time, so `DevToolsLocale.instance()`
throws `No LanguageSelector instance exists yet.` Direct
`new Intl.NumberFormat()` calls also miss the non-breaking space (`\xA0`)
between numbers and narrow units, or ignore DevTools' language setting when
given `undefined`. Use `defineFormatter()` for lazy creation with `\xA0`
spacing.

```ts
// ❌ BAD: throws at import time before DevToolsLocale exists, and drops `\xA0` for narrow units.
const narrowBytes = new Intl.NumberFormat(
    i18n.DevToolsLocale.DevToolsLocale.instance().locale,
    {style: 'unit', unit: 'byte', unitDisplay: 'narrow'});
```

```ts
// ✅ GOOD: safe at module top level; creates Intl.NumberFormat lazily and injects `\xA0`.
const narrowBytes =
    i18n.NumberFormatter.defineFormatter({style: 'unit', unit: 'byte', unitDisplay: 'narrow'});
```

### 2. Fix the locale once at startup and register `'en-US'` directly

`RegisteredFileStrings` and `defineFormatter()` cache the first locale forever,
so changing languages requires a reload. `fetchAndRegisterLocaleData()` does not
normalize raw tags like `'de-AT'` and times out after 5 seconds. Resolve
`DevToolsLocale` once before any lookup runs, and call
`registerDefaultLocaleData()` for `'en-US'` (or when fetching another locale
fails) so lookups resolve directly from each module's `UIStrings`.

```ts
// ❌ BAD: raw navigator.language can 404, and later lookups throw without 'en-US' registered.
try {
  await i18n.i18n.fetchAndRegisterLocaleData(navigator.language);
} catch {
  devToolsLocale.forceFallbackLocale();
}
```

```ts
// ✅ GOOD: MainImpl.requestAndRegisterLocaleData() registers default locale data directly for 'en-US' and on fallback.
const requestedLocale = devToolsLocale.locale;
if (requestedLocale === 'en-US') {
  i18n.i18n.registerDefaultLocaleData();
  return;
}
try {
  await i18n.i18n.fetchAndRegisterLocaleData(requestedLocale);
} catch {
  devToolsLocale.forceFallbackLocale();
  i18n.i18n.registerDefaultLocaleData();
}
```

### 3. Keep `UIStrings` message values unique within each file

Runtime lookup matches by English text, not property name.
`getLocalizedString()` takes the string value, and
`LocalizedStringSet.getMessageFormatterFor()` picks the first matching key. A
duplicate English value silently uses the first key's translation, even with
`@meaning`.

```ts
// ❌ BAD: both keys hold 'Close', so UIStrings.closeMatch resolves to closeAction.
const UIStrings = {
  /** @description Button label to dismiss a dialog. */
  closeAction: 'Close',
  /** @description Badge for a near match in search results. */
  closeMatch: 'Close',
} as const;
```

```ts
// ✅ GOOD: use distinct English wording in the same file, or share one key.
const UIStrings = {
  /** @description Button label to dismiss a dialog. */
  closeAction: 'Close',
  /** @description Badge for a near match in search results. */
  nearMatch: 'Near match',
} as const;
```

### 4. Keep `locales/*.json` generated and wire generated `UIStrings` in two places

Never edit JSON files under `locales/` by hand. The build generates `en-US.json`
and `en-XL.json`, and `scripts/tools/bake_strings.py` overwrites translated
files on Translation Console rolls. Fix text in `UIStrings`, the Translation
Console, or `third_party/i18n/bake-ctc-to-lhl.js`. Wire generated `UIStrings`
files like `front_end/generated/Deprecation.ts` into both `locales/BUILD.gn`
(`_generated_files` and `deps`) and `scripts/tools/collect_strings.py`. Remote
builds skip depfile-only files, and Translation Console exports run
`collect_strings.py` outside GN.

```gn
# ❌ BAD: adds only deps; omits _generated_files (inputs/args) and collect_strings.py.
node_action("collect_strings") {
  deps = [ "../../../generated:generate_deprecation" ]
}
```

```gn
# ✅ GOOD: add outputs to _generated_files (inputs/args), target to deps, and collect_strings.py.
node_action("collect_strings") {
  inputs += _generated_files
  deps = [ "../../../generated:generate_deprecation" ]
}
```

## Verification

```bash
./dt test front_end/core/i18n
autoninja -C out/Default front_end/core/i18n:foundation_unittests
./dt lint front_end/core/i18n
```

Use `setupLocaleHooks()` from `../../testing/LocaleHelpers.js` in tests that
read `DevToolsLocale` or localized strings. Tests that call
`fetchAndRegisterLocaleData()` or override `DevToolsLocale` must clean up with
`i18n.i18n.resetLocaleDataForTest()` or restore `'en-US'`, and call
`defineFormatter()` again after changing locales.

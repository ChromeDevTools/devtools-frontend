# CrUX Manager (`front_end/models/crux-manager/`)

## Overview

The CrUX manager fetches real-user field data from the Chrome UX Report
(CrUX) API for the inspected page. It asks for each page scope (`url` and
`origin`) and each device scope (`ALL`, `DESKTOP`, `PHONE`). It caches the
answers, picks the scope the user selected, and fires an event when the data
changes. The Performance panel, live metrics, throttling recommendations,
and AI assistance read this data.

The module is in the `models` layer (`core -> models -> ui -> panels`). It is
a `devtools_foundation_module`, so its code must also run in Node.js. Do not
import `ui/` or `panels/` code here. The consent dialog and the field data UI
belong in [panels/timeline](../../panels/timeline/README.md). Live Core Web
Vitals from the page belong in `models/live-metrics`. See
[foundation](../../foundation/README.md) for the `DevToolsUniverse` model.

Sending a URL to CrUX shares it with Google. The user must opt in first.

## Public Interface & Entrypoints

| GN target | Entrypoint | Visibility | Purpose |
| :--- | :--- | :--- | :--- |
| `:bundle` | `crux-manager.ts` | The main entrypoint, `foundation`, MCP, tests, and several models and panels | Public surface. |
| `:crux-manager` | — (implementation) | This directory only (template default) | `CrUXManager.ts`. |
| `:foundation_unittests` | — (tests) | — | `CrUXManager.test.ts`. |

There is no `-meta.ts` file and no `:meta` target. `BUILD.gn` has the exact
`visibility` lists. Ask an owner before you add a new consumer.

`crux-manager.ts` defines the public surface. Files it does not re-export are
internal.

- **Key classes and types:**
  - `CrUXManager` (`CrUXManager.ts`): fetches, caches, and selects field data.
    `foundation/Universe.ts` creates it with a `TargetManager`, `Settings`,
    and a `DeviceModeModel` that can be `null`.
  - `PageResult`: one `CrUXResponse | null` per scope pair (for example
    `url-PHONE`), plus `warnings` and `normalizedUrl`.
  - `ConfigSetting`: the `field-data` setting. It holds consent, the URL
    override, and the origin mappings.
  - `Events.FIELD_DATA_CHANGED`: fires with the new `PageResult`, or with
    `undefined` when the data is cleared.
  - `DEVICE_SCOPE_LIST`: the device scopes that are fetched. `TABLET` is not
    in it, so tablet results are always `null`.

`CrUXManager` prefers the main document URL over the inspected URL.
`models/live-metrics` calls `setMainDocumentURL()` and then `refresh()`.

## Local Invariants & Anti-Patterns

### 1. Send no URL to CrUX until the user opts in

`refresh()` returns early when the setting is off. `getFieldDataForPage()`
does not check consent, so callers must. One exception is the field data
settings dialog. It checks a URL override that the user typed while opting in.

```ts
// ❌ BAD: sends every trace URL to Google, even without consent.
return await Promise.all(urls.map(url => cruxManager.getFieldDataForPage(url)));
```

```ts
// ✅ GOOD: TimelineController checks consent (and network) first.
if (!cruxManager.isEnabled() || !navigator.onLine) {
  return null;
}
return await Promise.all(urls.map(url => cruxManager.getFieldDataForPage(url)));
```

### 2. Read and write consent only through `getConfigSetting()`

The constructor picks the storage for the `field-data` setting. In an
off-the-record profile it uses session storage, so consent is not kept.
Chrome Privacy approved this behavior. `createSetting` returns the first
setting registered under a key. If other code registers `field-data` first,
its storage choice wins.

```ts
// ❌ BAD: if this runs first, consent is stored globally even off the record.
const setting = Common.Settings.Settings.instance().createSetting<CrUXManager.ConfigSetting>(
    'field-data', {enabled: false});
```

```ts
// ✅ GOOD: use the setting that the manager owns.
const setting = cruxManager.getConfigSetting();
setting.set({...setting.get(), enabled: true});
```

### 3. Treat `undefined` and `null` as different states

`undefined` means "no data yet": consent is off, or a refresh is in flight.
`null` means CrUX has no data for that scope. `refresh()` always fires
`FIELD_DATA_CHANGED` with `undefined` first, so the UI drops stale data.

```ts
// ❌ BAD: crashes when the data is cleared, and hides the "no data" case.
const p75 = cruxManager.pageResult!['url-ALL']!.record.metrics.round_trip_time!.percentiles!.p75;
```

```ts
// ✅ GOOD: use the selection helpers and optional chaining.
const rtt = cruxManager.getSelectedFieldMetricData('round_trip_time')?.percentiles?.p75;
```

### 4. Cache answers, never failures

`#getScopedData` caches a response or a `NOT_FOUND` (`null`). A network or
server error can be transient, so it is logged and not cached. Localhost and
non-HTTP URLs return `null` before any request. The cache key drops the hash
and the query string.

```ts
// ❌ BAD: one failed request hides real data until DevTools restarts.
try {
  const result = await this.#makeRequest({url, metrics, formFactor});
  cache.set(cacheKey, result);
  return result;
} catch (err) {
  cache.set(cacheKey, null);
  return null;
}
```

```ts
// ✅ GOOD: log the error and let the next refresh try again.
try {
  const result = await this.#makeRequest({url, metrics, formFactor});
  cache.set(cacheKey, result);
  return result;
} catch (err) {
  console.error(err);
  return null;
}
```

### 5. Use the injected collaborators; `DeviceModeModel` can be `null`

Apart from `hostConfig`, only the legacy `instance()` reads globals. The class
uses the objects passed to its constructor. Emulation exists only in the `devtools_app` entrypoint, so
`#deviceModeModel` can be `null`. The `AUTO` device option then resolves to
`ALL`.

```ts
// ❌ BAD: a global lookup inside the class breaks universes and tests.
const isMobile = EmulationModel.DeviceModeModel.DeviceModeModel.instance().isMobile();
```

```ts
// ✅ GOOD: use the injected model and handle the null case.
if (this.#deviceModeModel === null) {
  return 'ALL';
}
const isMobile = this.#deviceModeModel.isMobile();
```

## Verification

```bash
./dt test front_end/models/crux-manager
autoninja -C out/Default front_end/models/crux-manager:foundation_unittests
./dt lint front_end/models/crux-manager
```

In unit tests, get the manager from `new TestUniverse().cruxManager`. Stub
`globalThis.fetch` with `sinon.stub`. Use `updateHostConfig({isOffTheRecord: true})`
to test the session storage path.

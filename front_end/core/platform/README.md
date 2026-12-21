# Platform (`front_end/core/platform/`)

## Overview

`core/platform` is the bottom of the DevTools module graph and holds small,
pure helpers. It also holds the branded types that DevTools uses for URLs,
paths, time units, and localized strings. In addition, it owns `HostRuntime`,
which hides browser and Node.js differences such as workers, storage, and
screenshots. Code that needs settings, events, or i18n belongs in
[core/common](../common/README.md) or `core/i18n`.

## Public Interface & Entrypoints

The public barrel is `platform.ts`, which also re-exports
`assertNotNullOrUndefined` and `assertNever` at the top level next to
`TypeScriptUtilities`. `HostRuntime` is split across three internal sub-module
entrypoints: `api/api.ts` for interfaces, `browser/browser.ts` for the browser
DOM runtime, and `node/node.ts` for the Node.js runtime using `node:fs` and
`node:worker_threads`. Visibility for `browser:bundle` and `node:bundle` is
restricted to `core/platform/` and its subdirectories, while `api:api` is
restricted to this directory, `browser/`, and `node/`.

## Local Invariants & Anti-Patterns

### 1. Import nothing from outside this directory

The only `ts_deps` are `./api`, `./browser:bundle`, and `./node:bundle`.
Every other module depends on platform, so any import from another module
creates a cycle. Platform defines brands. Other modules create the values.

```ts
// ❌ BAD: in StringUtilities.ts. core/i18n already depends on platform.
import * as i18n from '../i18n/i18n.js';
```

```ts
// ✅ GOOD: platform only declares the brand. core/i18n produces the value.
export type LocalizedString = Brand<string, 'LocalizedString'>;
```

### 2. Hide runtime differences behind `HOST_RUNTIME`

Keep `IS_NODE` and `IS_BROWSER` checks inside this directory. To add a host
feature, add a method to the `HostRuntime` interface in `api/HostRuntime.ts`.
Then implement it in both `browser/HostRuntime.ts` and `node/HostRuntime.ts`.
Both objects are typed as `Api.HostRuntime.HostRuntime`, so a missing method
fails the build.

```ts
// ❌ BAD: a runtime check at the call site. In foundation code, the Node.js type check has no `window`.
const ratio = Platform.HostRuntime.IS_BROWSER ? window.devicePixelRatio : 1;
```

```ts
// ✅ GOOD: each runtime implements the method.
const ratio = Platform.HostRuntime.HOST_RUNTIME.getDevicePixelRatio();
```

### 3. Give `UserVisibleError` a real localized message

`UserVisibleError` exists so that every error shown to the user is localized
on the way in. Casting an English literal to `LocalizedString` defeats it.
Get the string from `i18nString`, or from `i18n.i18n.lockedString` for text
that must not be translated.

```ts
// ❌ BAD: the cast skips localization.
reject(new Platform.UserVisibleError.UserVisibleError(
    'Node cannot be found' as Platform.UIString.LocalizedString));
```

```ts
// ✅ GOOD: ElementsPanel localizes the message first.
const msg = i18nString(UIStrings.nodeCannotBeFoundInTheCurrent);
reject(new Platform.UserVisibleError.UserVisibleError(msg));
```

### 4. Convert between brands; do not cast

A brand has no runtime check. A cast between two brands compiles even when
the value is wrong. For URLs and paths, use the `Common.ParsedURL.ParsedURL`
helpers. For time, use the `Timing` helpers. The `urlString` template tag does
no validation. It is mainly for tests.

```ts
// ❌ BAD: a raw file path is not an encoded URL.
const url = fileSystemPath as string as Platform.DevToolsPath.UrlString;
const seconds = (micros / 1000) as Platform.Timing.Seconds;
```

```ts
// ✅ GOOD: the helpers encode the path and apply the right factor.
const url = Common.ParsedURL.ParsedURL.rawPathToUrlString(fileSystemPath);
const seconds = Platform.Timing.milliSecondsToSeconds(
    Platform.Timing.microSecondsToMilliSeconds(micros));
```

## Verification

```bash
./dt test front_end/core/platform
autoninja -C out/Default front_end/core/platform:foundation_unittests front_end/core/platform/browser:unittests
./dt lint front_end/core/platform
```

`Brand.ts`, `Timing.ts`, and `UserVisibleError.ts` have no unit tests here.
`HostRuntime.test.ts` covers how the Node.js runtime terminates workers, so
run it with `./dt test --node-unit-tests front_end/core/platform`.
`browser/HostRuntime.test.ts` covers the browser `HostRuntime` in Karma via
`front_end/core/platform/browser:unittests`. The `foundation_unittests` build
still compiles `browser/` and `node/`, because `:platform` depends on both.
Run both builds after any `HostRuntime` change.

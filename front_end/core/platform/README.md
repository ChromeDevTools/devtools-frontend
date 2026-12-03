# Platform (`front_end/core/platform/`)

## Overview

`core/platform` is the bottom of the DevTools module graph. It holds small,
pure helpers for arrays, strings, maps, numbers, dates, keys, and MIME types.
It also holds the branded types that the rest of DevTools uses for URLs,
paths, time units, and localized strings.

It is a `devtools_foundation_module`, so its code must run in both the
browser and Node.js. GN type-checks it once against DOM types and once against
Node.js types. See [foundation/README.md](../../foundation/README.md).

The module also owns `HostRuntime`. This is the one place that hides the
differences between the browser and Node.js, such as workers, storage, and
screenshots.

Platform must not depend on any other `front_end/` module. Code that needs
settings, events, or i18n belongs in [core/common](../common/README.md) or
`core/i18n`.

## Public Interface & Entrypoints

| GN target | Entrypoint | Visibility | Purpose |
| :--- | :--- | :--- | :--- |
| `:bundle` | `platform.ts` | Everyone | Helper namespaces, brands, and `HostRuntime` |
| `:platform` | — (implementation) | — | Runtime-neutral sources |
| `api:api` | `api/api.ts` | This directory, `browser/`, and `node/` | `HostRuntime` interfaces |
| `browser:bundle` | `browser/browser.ts` | `core/platform/` and its subdirectories | Browser `HOST_RUNTIME` (DOM types) |
| `node:bundle` | `node/node.ts` | `core/platform/` and its subdirectories | Node.js `HOST_RUNTIME` (`node:fs`, `node:worker_threads`) |
| `:foundation_unittests` | `*.test.ts` | — | Unit tests |

`platform.ts` defines the public surface. Files it does not re-export are
internal. `BUILD.gn` has the exact `visibility` lists. There is no `-meta.ts`.

`platform.ts` also re-exports `assertNotNullOrUndefined` and `assertNever` at
the top level, next to the `TypeScriptUtilities` namespace.

- **Key classes:**
  - `HostRuntime.HOST_RUNTIME` (`HostRuntime.ts`): picks the browser or
    Node.js runtime with a top-level `await`. It checks `IS_BROWSER` first.
  - `Brand<Base, Tag>` (`Brand.ts`): a compile-time tag on a base type.
  - `DevToolsPath.UrlString`, `RawPathString`, `EncodedPathString`
    (`DevToolsPath.ts`): three different string forms of a location.
  - `UIString.LocalizedString` (`UIString.ts`): a string that `core/i18n` made.
  - `UserVisibleError` (`UserVisibleError.ts`): an `Error` whose message is
    a `LocalizedString`.
  - `Timing.Seconds`, `MilliSeconds`, `MicroSeconds` (`Timing.ts`): time
    units with conversion helpers.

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
autoninja -C out/Default front_end/core/platform:foundation_unittests
./dt lint front_end/core/platform
```

`HostRuntime.ts`, `Brand.ts`, `Timing.ts`, and `UserVisibleError.ts` have no
unit tests here. The `foundation_unittests` build still compiles `browser/`
and `node/`, because `:platform` depends on both. Run it after any
`HostRuntime` change.

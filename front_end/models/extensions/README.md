# Extensions (`front_end/models/extensions/`)

## Overview

This module owns the model layer for Chrome DevTools extensions, including the injected
`chrome.devtools` API script and internal message protocol. It also provides the `MessagePort`
bridges for language and Recorder plugins, the Recorder plugin registry, and host URL pattern
matching.

`ExtensionServer` and extension UI live in [panels/common](../../panels/common/README.md), and
public extension types live in
[extension-api/ExtensionAPI.d.ts](../../../extension-api/ExtensionAPI.d.ts). The language plugin
manager lives in [models/bindings](../bindings/README.md), and Recorder UI lives in
[panels/recorder](../../panels/recorder/README.md).

## Public Interface & Entrypoints

Import this module through `extensions.ts` (`:bundle`). Because `ExtensionAPI.ts` runs in browser
extension windows and needs DOM types, it is isolated in `:extension_api` (with its tests in
`:unittests`) so the rest of the module stays Node-safe.

## Local Invariants & Anti-Patterns

### 1. Keep `injectedExtensionAPI` self-contained and isolated in `:extension_api`

`buildExtensionAPIInjectedScript()` serializes `globalThis.injectedExtensionAPI.toString()`
for the extension window. Referencing runtime imports, module-scope helpers, or non-`const`
enums inside it throws `ReferenceError` there. Keep `ExtensionAPI.ts` imports type-only, use
`const enum` in `PrivateAPI`, and keep DOM code out of `:extensions`.

```ts
// ❌ BAD: runtime imports and non-const enums fail after .toString() injection.
import * as Platform from '../../core/platform/platform.js';
export namespace PrivateAPI {
  export enum Commands { GetHAR = 'getHAR' }
}
```

```ts
// ✅ GOOD: type-only imports are erased and const enums inline; helpers live inside injectedExtensionAPI.
import type * as Platform from '../../core/platform/platform.js';
export namespace PrivateAPI {
  export const enum Commands { GetHAR = 'getHAR' }
}
```

### 2. Validate every `ExtensionEndpoint.sendRequest()` response strictly

Extensions are untrusted code behind a `MessagePort`. Pass a `ResultValidator<T>` type guard
for every non-`void` request; omitting it defaults to `isUndefined` and rejects other values.
On union objects, validate every present field instead of stopping at the first valid branch.

```ts
// ❌ BAD: accepts malformed missingSymbolFiles when frames is valid.
const isPartial = (value: unknown): value is {frames?: Chrome.DevTools.FunctionInfo[], missingSymbolFiles?: string[]} =>
    isObject(value) && (Array.isArray(value.frames) || isStringArray(value.missingSymbolFiles));
return this.endpoint.sendRequest(PrivateAPI.LanguageExtensionPluginCommands.GetFunctionInfo, {rawLocation}, isPartial);
```

```ts
// ✅ GOOD: validate every present field (from LanguageExtensionEndpoint.ts).
const isGetFunctionInfoResult = (value: unknown): value is
    {frames: Chrome.DevTools.FunctionInfo[], missingSymbolFiles: string[]}|
    {missingSymbolFiles: string[]}|{frames: Chrome.DevTools.FunctionInfo[]} => {
  if (!isObject(value)) { return false; }
  if ('frames' in value && (!Array.isArray(value.frames) || !value.frames.every(isFunctionInfo))) { return false; }
  if ('missingSymbolFiles' in value && !isStringArray(value.missingSymbolFiles)) { return false; }
  return 'frames' in value || 'missingSymbolFiles' in value;
};
return this.endpoint.sendRequest(
    PrivateAPI.LanguageExtensionPluginCommands.GetFunctionInfo, {rawLocation}, isGetFunctionInfoResult);
```

### 3. Gate `LanguageExtensionEndpoint.handleScript()` on host policy and file access

`LanguageExtensionEndpoint` requires a `LanguageExtensionPolicy`. An allowed page can still
load a Wasm script from a blocked host or point symbols to `file://`. `handleScript()` is the
single gate before `addRawModule()`, so check `#canInspectScript()` and `canAccessURL()` on
every script URL first.

```ts
// ❌ BAD: claims Wasm scripts without consulting host policy or file access.
handleScript(script: SDK.Script.Script): boolean {
  return script.scriptLanguage() === this.supportedScriptTypes.language &&
      script.debugSymbols !== null && this.supportedScriptTypes.symbol_types.includes(script.debugSymbols.type);
}
```

```ts
// ✅ GOOD: enforce host policy and check contentURL, sourceURL, and externalURL first.
handleScript(script: SDK.Script.Script): boolean {
  if (!this.#canInspectScript(script) || !this.canAccessURL(script.contentURL()) ||
      (script.hasSourceURL && !this.canAccessURL(script.sourceURL)) ||
      (script.debugSymbols?.externalURL && !this.canAccessURL(script.debugSymbols.externalURL))) {
    return false;
  }
  const language = script.scriptLanguage();
  return language !== null && script.debugSymbols !== null &&
      language === this.supportedScriptTypes.language &&
      this.supportedScriptTypes.symbol_types.includes(script.debugSymbols.type);
}
```

### 4. Use `callbackOrPromise()` and `checkErrorAndReject()` for async `ExtensionAPI` methods

Dual callback-and-Promise `chrome.devtools` methods (unlike Promise-only APIs such as
`recorder` or `languageServices`) support both calling styles via `callbackOrPromise(arguments)`.
On server errors, call `checkErrorAndReject(response, reject)` so Promises reject with a generic
error instead of leaking internal `ExtensionServer` text. Keep `ExtensionAPI.d.ts` in sync.

```ts
// ❌ BAD: drops callback support and leaks internal server error descriptions.
setContent: function(this: APIImpl.Resource, content: string, commit: boolean): Promise<void> {
  return new Promise((resolve, reject) => extensionServer.sendRequest(
      {command: PrivateAPI.Commands.SetResourceContent, url: this._url, content, commit},
      (res: {isError?: boolean, description?: string}) => res?.isError ? reject(new Error(res.description)) : resolve()));
},
```

```ts
// ✅ GOOD: support callbacks and Promises without leaking internal errors (from ResourceImpl).
setContent: function(
    this: APIImpl.Resource, content: string, commit: boolean, _callback?: (status?: object) => void): Promise<void>|void {
  const {callback: callbackArg, promise, resolve, reject} = callbackOrPromise<void, [object]>(arguments);
  function callbackWrapper(response: unknown): void {
    if (checkErrorAndReject(response, reject)) { return; }
    resolve?.();
    callbackArg?.(response as object);
  }
  extensionServer.sendRequest(
      {command: PrivateAPI.Commands.SetResourceContent, url: this._url, content, commit}, callbackWrapper);
  return promise;
} as PublicAPI.Chrome.DevTools.Resource['setContent'],
```

## Verification

```bash
./dt test front_end/models/extensions
autoninja -C out/Default front_end/models/extensions:foundation_unittests
autoninja -C out/Default front_end/models/extensions:unittests
./dt lint front_end/models/extensions
./dt test test/e2e/extensions
```

`:foundation_unittests` is type-checked without DOM libraries and also runs in Node.js
(`--node-unit-tests`). Keep `HostUrlPattern` compatible with Chrome (`%2A`) and Node (`*`)
`URL` wildcards, and keep `ExtensionEndpoint` calling `unref?.()`.

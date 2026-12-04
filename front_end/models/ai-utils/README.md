# AI Utilities (`front_end/models/ai-utils/`)

## Overview

This module owns shared, lightweight AI utilities loaded on startup: setting descriptors,
a dynamic availability wrapper, history storage, shared debug logging, and the on-device
`BuiltInAi` wrapper. Full AI agents, skills, tools, and formatters belong in
[models/ai_assistance](../ai_assistance/README.md). AIDA and GCA transport belongs in
[core/host](../../core/host/README.md). UI views and localized copy belong in `panels/`,
such as [panels/explain](../../panels/explain/README.md).

## Public Interface & Entrypoints

Import this module through `ai-utils.ts` (`:bundle`). Browser-only code for `BuiltInAi.ts` is
isolated in the separate `:built_in_ai` target so the rest of the module (`:ai-utils`) stays
Node-safe.

## Local Invariants & Anti-Patterns

### 1. Keep startup imports on `models/ai-utils` and keep this module `core/`-only

`models/ai_assistance/ai_assistance.ts` re-exports this module, but importing it pulls
AI agents, skills, tools, tracing, and Lighthouse into startup. Startup code in
`foundation/`, `entrypoints/main/`, and `-meta.ts` files must import `models/ai-utils`
directly. Do not add `core/sdk` or other `models/` dependencies to `BUILD.gn`.

```ts
// ❌ BAD: in a -meta.ts file or entrypoints/main/. Pulls heavy AI agents into startup.
import * as AiAssistanceModel from '../../models/ai_assistance/ai_assistance.js';
const descriptor = AiAssistanceModel.AiUtils.consoleInsightsEnabledSettingDescriptor;
```

```ts
// ✅ GOOD: imports only the lightweight core-backed bundle.
import * as AiUtilsModel from '../../models/ai-utils/ai-utils.js';
const descriptor = AiUtilsModel.AiUtils.consoleInsightsEnabledSettingDescriptor;
```

### 2. Isolate browser APIs in `:built_in_ai` and guard DOM globals at runtime

Do not use `window` or `document` in `:ai-utils`; it type-checks against Node.js. Keep
browser APIs in `BuiltInAi.ts`, inside `:built_in_ai`. Even there, guard `document` and
`window.LanguageModel` at runtime because `Universe` constructs `BuiltInAi` in Node tests.

```ts
// ❌ BAD: throws in Node API tests when Universe constructs BuiltInAi.
#isGpuAvailable(): boolean {
  return Boolean(document.createElement('canvas').getContext('webgl'));
}
```

```ts
// ✅ GOOD: guard missing DOM globals first.
#isGpuAvailable(): boolean {
  if (typeof document === 'undefined') {
    return false;
  }
  return Boolean(document.createElement('canvas').getContext('webgl'));
}
```

### 3. Combine `AiSetting` with `getDisabledReasons()`, and guard `undefined`

`AiSetting.disabled` checks only descriptor restrictions (region, enterprise policy, and
locale in `AiUtils.ts`). It does not check Incognito mode, age, sign-in, or offline state.
Call `AiUtils.getDisabledReasons()` for those checks, and localize the enum values in UI
code. When `AiSetting` is disabled or unavailable, `get()` returns `undefined` and `set()`
does nothing. Compare booleans strictly so `undefined` does not trigger opt-out cleanup.

```ts
// ❌ BAD: misses Incognito/age/sign-in checks, and undefined triggers deleteAll().
if (!aiSetting.disabled) {
  aiSetting.set(!aiSetting.get());
  if (!aiSetting.get()) {
    void aiHistoryStorage.deleteAll();
  }
}
```

```ts
// ✅ GOOD: check all preconditions and compare booleans strictly.
const preconditions = AiUtilsModel.AiUtils.getDisabledReasons(aidaAvailability);
if (aiSetting.disabled || aiSetting.unavailable || preconditions.length > 0) {
  return;
}
const wasEnabled = aiSetting.get();
aiSetting.set(!wasEnabled);
if (wasEnabled === true && aiSetting.get() === false) {
  void aiHistoryStorage.deleteAll();
}
```

### 4. Keep AI debug flags in `debug.ts` and preserve the `core/host` storage key

DevTools AI debug flags live under `DEVTOOLS_AI_DEBUG_STORAGE_KEY`. Use the helpers in
`debug.ts` instead of new storage keys or direct `localStorage` calls. Do not rename that
key or its `gca` field without updating `core/host/AidaClientTypes.ts`, which parses it
directly because `core/host` cannot depend on `models/ai-utils`.

```ts
// ❌ BAD: bypasses HOST_RUNTIME and splits debug flags across custom keys.
if (localStorage.getItem('debugAiCodeCompletionEnabled')) {
  console.log(payload);
}
```

```ts
// ✅ GOOD: uses the shared foundation-safe debug helpers.
AiUtilsModel.Debug.debugCodeGenCompleteLog(payload);
```

### 5. Mutate history only through `AiHistoryStorage` methods

`AiHistoryStorage` coordinates conversation, image, and prompt settings behind a mutex with
`forceGet()`. Writing those settings directly skips the mutex, the 50-conversation cap, and
paired image cleanup on eviction. Read methods return `structuredClone()` copies.

```ts
// ❌ BAD: bypasses the mutex, conversation cap, and paired image cleanup.
const setting = settings.createSetting<AiUtilsModel.AiHistoryStorage.SerializedConversation[]>(
    'ai-assistance-history-entries', []);
setting.set([...setting.get(), conversation]);
```

```ts
// ✅ GOOD: serializes writes, enforces limits, and prunes orphaned images.
await aiHistoryStorage.upsertHistoryEntry(conversation);
```

## Verification

```bash
./dt test front_end/models/ai-utils
autoninja -C out/Default front_end/models/ai-utils:foundation_unittests
autoninja -C out/Default front_end/models/ai-utils:unittests
./dt lint front_end/models/ai-utils
```

`:foundation_unittests` also type-checks without DOM APIs. `:unittests` builds the browser
tests for `BuiltInAi.ts`. `AiHistoryStorage` tests live in
`front_end/models/ai_assistance/AiHistoryStorage.test.ts`; run them after history changes.

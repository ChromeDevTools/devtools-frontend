# Formatter (`front_end/models/formatter/`)

## Overview

This module owns the main-thread bridge to the formatter worker pool. It queues
worker tasks for code formatting, JavaScript scope trees, and
variable substitution, and maps lines and columns between original and formatted
code. The formatters, parsers, and worker entrypoint live in
`entrypoints/formatter_worker`, and shared message types live in
`entrypoints/formatter_actions`. Worker creation lives in
[core/platform](../../core/platform/README.md), scope-tree caching lives in
[core/sdk](../../core/sdk/README.md), and editor UI lives in
`ui/legacy/components/source_frame` and
[panels/sources](../../panels/sources/README.md).

## Public Interface & Entrypoints

`formatter.ts` is the sole public entrypoint, exposed through `:bundle`.
`:bundle` pulls in `../../entrypoints/formatter_worker:worker_entrypoint` via
`data_deps` because `FormatterWorkerPool` resolves the worker URL dynamically at
runtime. Visibility grants exceptions to `core/sdk/*` for scope-tree parsing and
to `for_agents/*`, alongside selected models, UI components, panels, and tests.

## Local Invariants & Anti-Patterns

### 1. Tear down the shared pool with `removeInstance()`, not `[Symbol.dispose]()`

Live formatter workers keep the Node.js event loop alive, so tests hang if
workers are not terminated. `[Symbol.dispose]()` kills the workers, but leaves the dead
pool cached as the global singleton. Later callers of `formatterWorkerPool()` or
`ScriptFormatter` then post to terminated workers and hang. Call
`FormatterWorkerPool.removeInstance()` for the shared pool, and use `using pool = new FormatterWorkerPool()`
(or `pool[Symbol.dispose]()`) only on a local instance.

```ts
// ❌ BAD: terminates workers but leaves the disposed pool cached.
after(() => {
  Formatter.FormatterWorkerPool.formatterWorkerPool()[Symbol.dispose]();
});
```

```ts
// ✅ GOOD: terminates workers and clears the cached singleton.
after(() => {
  Formatter.FormatterWorkerPool.FormatterWorkerPool.removeInstance();
});
```

### 2. Format code through `ScriptFormatter`, not `FormatterWorkerPool.format()`

Display and source-mapping callers need leading BOMs stripped, line endings
normalized to `\n`, and 0-based line-and-column mappings.
`FormatterWorkerPool.format()` skips normalization and returns raw character
offsets. Call `ScriptFormatter.format()` only when formatting should be limited
to document, script, and stylesheet resources. Otherwise call
`ScriptFormatter.formatScriptContent()` to format by MIME type, because
`format()` checks `contentType.isDocumentOrScriptOrStyleSheet()` and silently
skips `Fetch`, `XHR`, and `Manifest` resources even for JSON MIME types.

```ts
// ❌ BAD: skips normalization/line mapping, or skips Fetch JSON via ResourceType.
const raw = await Formatter.FormatterWorkerPool.formatterWorkerPool().format('application/json', content, indent);
const skipped = await Formatter.ScriptFormatter.format(
    Common.ResourceType.resourceTypes.Fetch, 'application/json', content, indent);
```

```ts
// ✅ GOOD: normalizes content, builds FormatterSourceMapping, and formats by MIME type.
const {formattedContent, formattedMapping} =
    await Formatter.ScriptFormatter.formatScriptContent('application/json', content, indent);
```

### 3. Return expected worker errors as data instead of throwing

Expected task failures, such as an unavailable variable in
`javaScriptSubstitute()`, must not crash the worker. Any uncaught exception
triggers `onWorkerError()`, which logs an error, terminates and respawns the
worker, and rejects promise tasks with a raw `Event`. Catch recoverable errors
in `formatter_worker-entrypoint.ts`, post `{error: string}`, and turn that
payload into a rejected `Error` in `FormatterWorkerPool`.

```ts
// ❌ BAD: uncaught throw in formatter_worker-entrypoint.ts kills and respawns the worker.
Platform.HostRuntime.HOST_RUNTIME.workerScope.postMessage(
    FormatterWorker.Substitute.substituteExpression(params.content, params.mapping));
```

```ts
// ✅ GOOD: worker replies with {error}; FormatterWorkerPool rejects without killing it.
let result: string|{error: string};
try {
  result = FormatterWorker.Substitute.substituteExpression(params.content, params.mapping);
} catch (error) {
  result = {error: error instanceof Error ? error.message : String(error)};
}
Platform.HostRuntime.HOST_RUNTIME.workerScope.postMessage(result);
```

### 4. Share worker message types through `entrypoints/formatter_actions`

Messages sent with `postMessage` are untyped across the worker boundary.
Duplicating a payload interface in `FormatterWorkerPool.ts` and
`entrypoints/formatter_worker` lets both sides drift silently. Define action
names and payload shapes once in
`entrypoints/formatter_actions/formatter_actions.ts` and re-export public types
from `FormatterWorkerPool.ts`.

```ts
// ❌ BAD: local copy in FormatterWorkerPool.ts can drift from formatter_worker.
export interface ScopeTreeNode {
  start: number;
  end: number;
}
```

```ts
// ✅ GOOD: single definition in formatter_actions, re-exported from FormatterWorkerPool.ts.
export {type ScopeTreeNode, type ScopeVariableMapping} from
    '../../entrypoints/formatter_actions/formatter_actions.js';
```

## Verification

```bash
./dt test front_end/models/formatter
autoninja -C out/Default front_end/models/formatter:foundation_unittests
./dt lint front_end/models/formatter
```

These tests spawn real `formatter_worker` workers using `:bundle`'s `data_deps`.
When changing worker messages or error handling, also run
`./dt test front_end/entrypoints/formatter_worker`.

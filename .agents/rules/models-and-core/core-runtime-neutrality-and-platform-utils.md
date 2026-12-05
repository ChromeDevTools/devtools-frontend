---
name: devtools/models-and-core/core-runtime-neutrality-and-platform-utils
rubric: correctness
severity: blocking
---

**Rule.** Maintain runtime neutrality in foundation modules using Platform.HostRuntime, globalThis, and centralized core/platform utilities
- **Look for**: manual `new Promise(r => { resolve = r; })` deferreds instead of `Promise.withResolvers()`, or ad-hoc MIME/escaping regexes in `core/` and `models/`.
- **Do not flag**: Browser-only UI components in `front_end/panels/` or `front_end/ui/`.
- **Enforced by lint (do not re-flag)**: `no-restricted-globals`, `no-restricted-properties`

**Why.** Foundation modules (`core/` and `models/`) run in both browser DevTools and headless Node.js/worker environments (such as trace analysis and MCP servers). Duplicating MIME/string/deferred utilities causes subtle bugs.

## Examples

Bad:

```ts
let resolve!: () => void;
const promise = new Promise<void>(r => { resolve = r; });
```

Good:

```ts
const {promise, resolve} = Promise.withResolvers<void>();
```

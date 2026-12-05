# AI in DevTools

## Architecture Overview

DevTools currently has two generations of AI assistance models:

- **Legacy V1 (`agents/`)**: Domain-specific subclasses extending `AiAgent` (being replaced by V2).
- **AIAgentV2 (`AiAgent2.ts`)**: Unified single-agent architecture that dynamically loads **Skills** (`skills/`) via `learnSkills` and invokes type-safe **Tools** (`tools/`).

Both architectures share **Contexts** (`contexts/`), **Formatters** (`data_formatters/`), and **Security & Origin Isolation**.

## Core Concepts & Lifecycle

### Contexts

Every conversation is anchored to a `ConversationContext` subclass (`contexts/`). Two invariants are critical:

- **`getOrigin()`**: Switching to a context with a different origin forces a new conversation to prevent cross-origin data exposure.
- **`getPromptFacts()`**: Used only by `AiAgent2` (V1 uses `addFact()`). Implementations **must** return stable constant `PromptFact` references because `AiAgent2` deduplicates facts by reference identity.

### Lifecycle & Cache Clearing

AI agents can cache tool results, formatters, or instruction flags across turns, so stale state must be reset on error, user abort, or cross-origin navigation to avoid cross-origin leaks.

If you introduce stateful fields on an `AiAgent` subclass, override `clearCache()` to reset them and always call `super.clearCache()`.

### Security & Origin Isolation

To prevent prompt injection attacks and cross-origin data leaks, AI Assistance enforces strict origin-lock boundaries:

- **Origin Locking**: Once a conversation session begins, it locks to the origin of the initial data context (e.g. `https://google.com` or a specific file path).
- **Opaque Origins**: Any origin classified as opaque (e.g. `data:`, `about:`, `detached` nodes, or synthetic opaque origins) is blocked from starting AI assistance (`SecurityOrigin.isOpaque()`).
- **File Isolation**: Local files (`file://`) do not share a single wildcard origin. Instead, the path is appended (e.g. `file:///path/to/file.js`) to treat each local file as its own unique origin. Swapping local files in the same conversation is blocked.
- **Trace Isolation**: Imported performance trace recordings are isolated using the virtual origin `imported-trace://${host}`. This ensures that loaded local trace files do not share origins with live pages, preventing potential cross-origin prompt injection attacks when switching contexts.
- **HAR Isolation**: Imported HAR network recordings use the virtual origin `imported-har://${host}` to isolate imported network traffic from live pages.
- **Lighthouse Isolation**: Live Lighthouse reports verify browser-authoritative start and end page origins via `Page.getNavigationHistory` and `Storage.getStorageKey` (tracked in `ReportOriginTracker`) and validate report URLs against that verified origin; mismatches fail closed with a unique opaque origin. Imported Lighthouse JSON reports use the virtual origin `imported-lighthouse://${host}` to isolate them from live pages.
- **CORS Response Gating**: Network requests initiated cross-origin without valid CORS authorization (`Access-Control-Allow-Origin`) are classified as `OPAQUE_CROSS_ORIGIN`. DevTools redacts the response body and restricts response headers to CORS-safelisted names to prevent cross-origin data disclosure (b/513821237).
- **Equivalence**: `SecurityOrigin.isSameOriginWith()` ensures opaque origins never match any other origin (even with identical URL representations), forcing a conversation reset on context switch.

## AIAgentV2 (Unified Architecture)

### Skills Build System

`skills/BUILD.gn` generates `.skill.js` files from Markdown skill definitions in `gen/front_end/models/ai_assistance/skills/`, so `skills/SkillRegistry.ts` can import them via relative paths (e.g. `./styling.skill.js`). See the [Skills README](skills/README.md) for authoring details.

### Tools and ToolRegistry

Tools (`tools/`) declare narrow capability intersections (for example `PageExecutionCapability`, `OriginLockCapability`) instead of taking a monolithic context; see the [Tools README](tools/README.md) for authoring instructions and `ToolRegistry.ts` for typed lookups.

## Extending Domain Support (Performance Insights)

### Adding "Ask AI" to a new Insight

Update `PerformanceInsightFormatter` to support the new insight:

- `#description()`: Static description of what the insight identifies and its pass/fail criteria (do not vary by runtime insight value).
- `#details()`: Inspect the insight value (using type guards such as `Models.LCPDiscovery.isLCPDiscoveryInsight`) and include relevant details such as problematic request URLs so the AI can query network details.
- `#links()`: Relevant external docs, preferring sites we control such as `web.dev`.

Then override `hasAskAiSupport()` on the insight UI component to return `true`.

### Time bounds for insights

When `PerformanceAgent` queries network or main-thread activity for an insight, time bounds come from the insight's overlays, falling back to the insight set's navigation bounds (see `Trace.Insights.Common.insightBounds` in `front_end/models/trace/insights/Common.ts`, called by `contexts/PerformanceTraceContext.ts`).

### Testing the new Insight

Manually experiment with the insight across several traces and inspect the prompt data to verify clarity and accuracy.

## Debugging & Local Development

To test AI features, run DevTools in a branded Chrome build (such as Chrome Canary) while signed in:

```
./dt start --browser=canary
```

or:

```
/Applications/Google\ Chrome\ Canary.app/Contents/MacOS/Google\ Chrome\ Canary --custom-devtools-frontend=file://$(realpath out/Default/gen/front_end)
```

### Enable debug logs

Debug logging is persisted in `localStorage`:

1. Load local DevTools in Canary and open the AI Assistance Panel.
2. Open DevTools on DevTools.
3. In the console, run `setDevToolsAIDebug({assistance: true})`.

Use the `debugLog` helper when adding new diagnostic logs.

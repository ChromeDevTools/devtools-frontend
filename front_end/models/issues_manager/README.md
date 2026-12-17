# Issues manager (`front_end/models/issues_manager/`)

## Overview

This module turns raw CDP audit events into typed `Issue` objects with Markdown
descriptions. It stores, deduplicates, filters, aggregates, and hides issues
across targets, and attaches them to DOM nodes and source frames. Raw CDP
dispatch belongs in [core/sdk](../../core/sdk/README.md), and the Issues UI
belongs in [panels/issues](../../panels/issues/README.md). Service wiring lives
in [foundation](../../foundation/README.md), bindings in
[models/bindings](../bindings/README.md), and `UISourceCode` files in
[models/workspace](../workspace/README.md).

## Public Interface & Entrypoints

`issues_manager.ts` (`:bundle`) is the sole TypeScript entrypoint, with no
`-meta.ts` entrypoint. `descriptions/*.md` files ship separately as runtime data
via `:descriptions` and `:description_list`. Outside DevTools UI,
`../../../for_agents/*` is on `:bundle` visibility, and
`for_agents/src/third_party/devtools/BUILD.gn` depends on `:issues_manager`
directly so `for_agents/src/third_party/devtools/devtools.ts` can re-export
selected issue APIs for Node.

## Local Invariants & Anti-Patterns

### 1. Register Markdown descriptions and pass plain values in `substitutions`

List every `.md` file in `devtools_issue_description_files`
(`descriptions.gni`) and `config/gni/devtools_grd_files.gni`, or loading fails
at runtime. Start each file with a `# ` heading even if `description.title`
overrides it, because parsing throws without one. Match `{PLACEHOLDER_*}`
tokens one-to-one in `substitutions` with plain text only; substitutions are
never parsed as Markdown, so page strings cannot spoof links.

```ts
// ❌ BAD: raw Markdown renders as plain text, and an unused key throws.
const description: MarkdownIssueDescription = {file: 'cookieWarnMetadataGrantRead.md', links: [],
  substitutions: new Map([['PLACEHOLDER_optOutPercentage', '50% - [learn more](gracePeriodStagedControlExplainer)']])};
```

```ts
// ✅ GOOD: pick the opt-out template and set only keys used by that file.
const file = details.isOptOutTopLevel ? 'cookieWarnMetadataGrantReadOptOut.md' : 'cookieWarnMetadataGrantRead.md';
const substitutions = details.isOptOutTopLevel ?
    new Map([['PLACEHOLDER_optOutPercentage', String(details.optOutPercentage)]]) : new Map<string, string>();
const description: MarkdownIssueDescription = {file, substitutions, links: []};
```

### 2. Separate `code()`, `umaCode`, and `primaryKey()` by role

TypeScript accepts any string for all three keys, though each has a separate
role. `primaryKey()` deduplicates occurrences in `IssuesManager`, so include
instance details like frame, node, or request IDs. `code()` groups issues in
`IssueAggregator` and keys `HideIssueMenuSetting`, so variants with different
descriptions need distinct codes (`AggregatedIssue` keeps only the first). Pass
`{code, umaCode}` to `super()` when `code` has dynamic values, because
`Host.userMetrics.issueCreated()` silently drops unknown strings.

```ts
// ❌ BAD: dynamic signatureBase drops UMA metrics, and reusing code() drops later occurrences.
constructor(details: Protocol.Audits.SRIMessageSignatureIssueDetails, model: SDK.IssuesModel.IssuesModel|null) {
  super(`${Protocol.Audits.InspectorIssueCode.SRIMessageSignatureIssue}::${details.error}${details.signatureBase}`, details, model);
}
override primaryKey(): string { return this.code(); }
```

```ts
// ✅ GOOD: distinct grouping code, fixed umaCode, and per-instance primaryKey().
constructor(details: Protocol.Audits.SRIMessageSignatureIssueDetails, model: SDK.IssuesModel.IssuesModel|null) {
  const umaCode = `${Protocol.Audits.InspectorIssueCode.SRIMessageSignatureIssue}::${details.error}`;
  super({code: generateGroupingIssueCode(details), umaCode}, details, model);
}
override primaryKey(): string { return JSON.stringify(this.details()); }
```

### 3. Register new CDP issues and override base resource accessors

Adding an `Issue` subclass does not wire it into DevTools. Register it in
`issueCodeHandlers` (`IssuesManager.ts`), because that `Map` is unchecked and
unregistered codes are skipped (`isIssueCodeSupported()` returns `false`);
`addIssue()` also drops issues whose `getDescription()` returns `null`. Override
`requests()`, `cookies()`, `elements()`, and `sources()` for navigation cleanup,
`RelatedIssue`, `DOMIssuesManager`, and `IssueAggregator`, and add custom detail
sets in `AggregatedIssue.addInstance()`.

```ts
// ❌ BAD: inherits empty requests()/elements() and skips issueCodeHandlers registration.
export class GenericIssue extends Issue<Protocol.Audits.GenericIssueDetails> {
  // Implements abstract methods only; request and violatingNodeId stay hidden on this.details().
}
```

```ts
// ✅ GOOD: override accessors and register [Protocol.Audits.InspectorIssueCode.GenericIssue, GenericIssue.fromInspectorIssue].
export class GenericIssue extends Issue<Protocol.Audits.GenericIssueDetails> {
  // ... primaryKey(), getDescription(), getCategory(), getKind() ...
  override requests(): Iterable<Protocol.Audits.AffectedRequest> {
    const {request} = this.details();
    return request ? [request] : [];
  }
  override elements(): Iterable<AffectedElement> {
    const {violatingNodeId} = this.details();
    return violatingNodeId ? [{backendNodeId: violatingNodeId, nodeName: '', target: this.model()?.target() ?? null}] : [];
  }
}
```

### 4. Reconcile on `FULL_UPDATE_REQUIRED` and hide issues through the setting

Listen to both `Events.ISSUE_ADDED` and `Events.FULL_UPDATE_REQUIRED`, because
scope changes, navigation, and setting updates rebuild the filtered list without
firing `ISSUE_ADDED`. `issues()` still yields hidden issues while
`numberOfIssues()` excludes them, so check `issue.isHidden()` when skipping
hidden issues. Never call `issue.setHidden()` outside `IssuesManager`: it throws
on `AggregatedIssue` and desyncs counts on plain issues. Update
`getHideIssueByCodeSetting(settings)` or call `issuesManager.unhideAllIssues()`.

```ts
// ❌ BAD: misses scope/navigation rebuilds, throws on AggregatedIssue, and desyncs counts.
issuesManager.addEventListener(IssuesManager.IssuesManager.Events.ISSUE_ADDED, onIssueAdded);
issue.setHidden(true);
```

```ts
// ✅ GOOD: reconcile on FULL_UPDATE_REQUIRED and update the injected Settings instance.
issuesManager.addEventListener(IssuesManager.IssuesManager.Events.ISSUE_ADDED, onIssueAdded);
issuesManager.addEventListener(IssuesManager.IssuesManager.Events.FULL_UPDATE_REQUIRED, rebuild);
const setting = IssuesManager.IssuesManager.getHideIssueByCodeSetting(settings);
setting.set({...setting.get(), [issue.code()]: IssuesManager.IssuesManager.IssueStatus.HIDDEN});
```

## Verification

```bash
./dt test front_end/models/issues_manager
autoninja -C out/Default front_end/models/issues_manager:foundation_unittests
./dt lint front_end/models/issues_manager
```

When you add or edit a file in `descriptions/`, also run
`./dt test front_end/ui/components/markdown_view`. That suite loads
`description_list.json` and smoke-tests every Markdown description.

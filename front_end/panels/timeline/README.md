# Performance panel

This folder contains the majority of the source code for the Performance panel in DevTools (once called Timeline, hence the naming in this folder).

## Working on the performance panel locally

There are a few different ways to run the Performance Panel locally:

#### Option 1: run real DevTools

Load up the Chrome for Testing version that comes within DevTools ([see the DevTools documentation](https://chromium.googlesource.com/devtools/devtools-frontend/+/main/docs/get_the_code.md#running-from-file-system)), navigate to the Performance Panel, and record or import a trace. Sample trace fixtures live in `front_end/panels/timeline/fixtures/traces`.

#### Option 2: bundled DevTools in the browser

This option loads the DevTools frontend in a browser tab in Chrome, and is usually faster for iteration because you do not need to re-import a trace on every reload:

1.  Head to `front_end/panels/timeline/fixtures/traces` and run `npx statikk --cors` ([a tool by @paulirish to serve local files](https://github.com/paulirish/statikk)).
2.  Build and run the Chrome for Testing binary from devtools-frontend.
3.  Visit `devtools://devtools/bundled/trace_app.html` and let it load (you only need to do this the first time you load up the Chrome for Testing binary).
4.  Update the URL by appending `?traceURL=http://localhost:1234/name-of-trace-file.json.gz`. **Swap the port to the one `statikk` is using on your machine**.
5.  When you make changes and rebuild DevTools, simply refresh the URL. **Make sure you disable network caching in your DevTools on DevTools instance.**

## Trace bounds and visible windows

Zooming, panning, and minimap interactions all update the active time ranges tracked centrally by the `TraceBounds` service (`front_end/services/trace_bounds`: `entireTraceBounds`, `minimapTraceBounds`, and `timelineTraceWindow`).

### TimelineOverviewPane (used in Performance & Network panel)

`TimelineOverviewPane` (`front_end/ui/legacy/components/perf_ui/TimelineOverviewPane.ts`) is shared between the Performance and Network panels. Its primary interface is panel-agnostic (`OverviewPaneWindowChanged` and `OverviewPaneBreadcrumbAdded` events, plus `setBounds` and `setWindowTimes`), though `wasShown()` currently reads `BoundsManager.instance().state()?.milli.minimapTraceBounds` when present. `TimelineMiniMap` owns subscribing to `TraceBounds` updates and writing back window/breadcrumb changes.

### TimelineMiniMap and TimelinePanel

- `TimelineMiniMap` (Performance panel only) listens to `TimelineOverviewPane` events. On `OverviewPaneBreadcrumbAdded` (or `RemoveBreadcrumb` from the Breadcrumbs component), it updates both `minimapTraceBounds` and `timelineTraceWindow` on `TraceBounds`. On `OverviewPaneWindowChanged`, it updates `timelineTraceWindow` on `TraceBounds` directly. It also subscribes to `TraceBounds` updates and pushes new bounds back to `TimelineOverviewPane`.
- `TimelinePanel` initializes `TraceBounds` via `resetWithNewBounds()` when a trace is loaded or recorded.
- `TimelinePanel` mounts `TimelineMiniMap` and `TimelineFlameChartView` when it first leaves the landing page (a recording or a trace load starts) or on `getFlameChart()`, so that opening the panel stays cheap. Code that can run on the landing page must not assume that these widgets exist.
- Other views that depend on the active time range subscribe directly to `TraceBounds.BoundsManager`.

## Serializing and Deserializing Events

Serializing/deserializing events allows annotations, breadcrumbs, and track customizations to be saved to and loaded from trace files (`metadata.modifications`):

1. `SyntheticEventsManager` registers every synthetic event created by handlers so keys can map back to the synthetic object. (`SyntheticEntry` is a branded type enforced by TypeScript.)
2. `EventsSerializer` converts events to/from string keys stored in the trace file (using binary search over profile calls by sample index and node ID).
3. `ModificationsManager` saves and reapplies `metadata.modifications` via `EntriesFilter`.

## Overlays

Overlays are drawn in **DOM**, not Canvas, on a layer sitting above both canvases (network + main/rest). See `Overlay` in `front_end/models/trace/types/Overlays.ts` for the current set of overlay types, and `SingletonOverlay` in `panels/timeline/overlays/OverlaysImpl.ts` for the types that can only appear once.

`Overlays` (owned by `TimelineFlameChartView`) manages them:

- Call `add()` and then `update()` to render a new overlay (`update()` runs automatically on pan/scroll/zoom and dispatches `OverlaysUpdated`).
- To add a new overlay type, add its interface to `Overlay` in `front_end/models/trace/types/Overlays.ts` (and to `SingletonOverlay` in `OverlaysImpl.ts` if applicable). TypeScript exhaustiveness checks (`assertNever`) in `panels/timeline/overlays/OverlaysImpl.ts` will guide adding its `OverlayViewItem` variant, projection in `#buildOrUpdateOverlayViewItem`, and Lit rendering in `renderOverlayItem` (plus `entriesForOverlay` and `jsLogContext`).
- Positioning helpers on `OverlaysImpl` include `xPixelForEventStartOnChart`, `xPixelForEventEndOnChart`, `yPixelForEventOnChart`, `pixelHeightForEventOnChart`, and `#xPixelForMicroSeconds`.

### Charts

Overlays check whether an entry belongs to the `main` or `network` chart because they sit over both canvases. Overlays targeting the main canvas must offset their Y position by `networkChartOffsetHeight()`.

## Comments

Comments on flame chart entries use the shared comments UI from `ui/comments` and `panels/common`, drawn in the shared comments layer above the panel rather than in Canvas or `Overlays`.

`TimelineCommentController` bridges the two layers by keeping an invisible `COMMENT_PIN` overlay per commented entry and calling `notifyCustomAnchorsMoved()` after each `OverlaysUpdated` event (and once more after the last pin is removed). Because moving the overlay element fires no DOM scroll or resize event, that notification is what keeps the pin attached to its entry.

## Timeline tree views

`TimelineTreeView` is the base class for Summary (ThirdParty), Bottom-Up, Call Tree, and Event Log views.

### Tree Data Sources

Tree views primarily read `this.selectedEvents`. Important considerations:

- **Lazily built:** Child nodes are not created until `.children()` is called (usually from `refreshTree()`).
- **Single Track Focus:** `this.selectedEvents` captures events from a _single_ track at a time. Selecting the main track does not include events from other tracks (for example a Frame's track).
- **No Synthetic Network Events:** Tree views do not consume `SyntheticNetworkEvents` because their overlapping semantics differ from standard trace events.

### Event aggregation

`AggregatedTimelineTreeView` delegates grouping to `models/trace/extras/TraceTree.ts`. In `ThirdPartyTreeView`, `forceGroupIdCallback` is required so `ungroupedTopNodes()` groups by `eventGroupIdCallback` rather than pre-aggregating identically named events from different third parties by event name.

## Call stacks

### Source
Call stacks in the Performance panel are taken from two sources:

1. Samples in CPU profiles. These are taken in two ways:

    1. With automatic periodic samples: when the V8 sampler is enabled during a trace, a separate thread (profiler thread) is started which interrupts the main thread and samples the JS stack every fixed amount of microseconds (see [where the sampling interval is set when tracing]). The sampled stack, which is not symbolized (memory addresses are not yet resolved into source locations) at this point, is added to a buffer. The symbolization of the stack happens asynchronously between samples, where the profiler thread symbolizes samples in the buffer until it needs to take the next sample. When the samples are symbolized they are added to a cache containing the CPU profile to be exported when the profiling is over. [See the V8 CPU profiler implementation] for more details.

    2. With "manual" collections of samples: V8 offers [an API to collect a stack sample "on demand"], called V8::CollectSample. It calls the profiler method that samples the JS stack (without symbolization) and adds it to the buffer to be asynchronously symbolized and cached in the CPU profile to be exported. This API also offers the possibility to pass a `trace_id` which is included in the exported CPU profile as an identifier for the manually collected sample. This is particularly useful in cases where a stack trace wants to be obtained for a trace event, as an id can be created and passed to the sample API and to the trace event payload ([see an example of how to do this]), allowing the frontend to easily match the stack trace with the corresponding trace event. This is considered fast because the stack is symbolized asynchronously in a different thread, not when the sample is taken.

    Stacks in CPU profiles contain frames that point to function declarations, not to function call sites. When sampling is enabled, the frontend receives a CPU profile per thread in the target.

2. Stack traces in trace events: Blink's V8 bindings offer an API to synchronously take and symbolize a stack trace: [CaptureSourceLocation]. For many trace events, this API is called and the resulting stack trace is included in the event's payload. This is slow because the stack trace is symbolized and thus a manual collection of samples (see 1.2) is preferred unless sampling is not an option.

    Stack traces taken with [CaptureSourceLocation] have frames pointing to the call site, not function declarations.

### JS flamechart

JS calls are built from CPU samples in [SamplesIntegrator.ts](../../models/trace/helpers/SamplesIntegrator.ts) and merged with trace events in [RendererHandler.ts]. Because CPU profile data is sampled, `SamplesIntegrator` improves accuracy in two ways:

1. Locking the stack at the start of a synchronous trace event dispatched by running JS (for example `Layout` triggered by `elem.offsetLeft = val;`), since the JS stack cannot change during that event.
2. Matching trace events carrying a `trace_id` with their manually collected stack sample to set the event's parent.

### Asynchronous stack traces

Async stacks are tracked using [v8::Debugger::AsyncTaskScheduled] and [v8::Debugger::AsyncTaskRun], dispatched via Perfetto's flow API using the task memory address as flow ID (see [FlowsHandler.ts](../../models/trace/handlers/FlowsHandler.ts)). [AsyncJSCallsHandler] maps async task schedulers to runs. Because CPU profile data is sampled, if a `SyntheticProfileCall` is missing at either end of the async task, it falls back to the JS entrypoint trace event (`FunctionCall`, `RunMicrotasks`, `EvaluateScript`, etc.).

### Stack traces in entry details (bottom drawer)

[StackTraceForEvent.ts](../../models/trace/extras/StackTraceForEvent.ts) walks up the call hierarchy built by [RendererHandler.ts] and follows async parents from [AsyncJSCallsHandler]. Because this uses `SyntheticProfileCall`s from CPU samples, resulting frames point to function declarations rather than call sites (see [Source](#source)).

[where the sampling interval is set when tracing]: https://source.chromium.org/chromium/chromium/src/+/1fab167b80daecb09e388ac021861eecd60340f8:v8/src/profiler/tracing-cpu-profiler.cc;l=90;bpv=1;bpt=0
[See the V8 CPU profiler implementation]: https://source.chromium.org/chromium/chromium/src/+/main:v8/src/profiler/cpu-profiler.cc;l=276;drc=c0883e36f0f65273f002c2ca8b7e9474256e00e4;bpv=0;bpt=1
[an API to collect a stack sample "on demand"]: https://source.chromium.org/chromium/chromium/src/+/main:v8/src/profiler/cpu-profiler.h;l=356;drc=86fc160bf60f45bddce6a7e37c1f900a8b6fe5a6
[see an example of how to do this]: https://chromium-review.googlesource.com/c/v8/v8/+/6383360/7/src/inspector/v8-debugger.cc
[CaptureSourceLocation]: https://source.chromium.org/chromium/chromium/src/+/main:third_party/blink/renderer/bindings/core/v8/capture_source_location.h;l=35;drc=8bf7a2a5fe85a01019ab5777e5b55a6c50ce72b3
[v8::Debugger::AsyncTaskScheduled]: https://source.chromium.org/chromium/chromium/src/+/main:v8/src/inspector/v8-debugger.cc;l=1214;drc=ed6ca45bf1ee83042ee0d325fed822302e331e09
[v8::Debugger::AsyncTaskRun]: https://source.chromium.org/chromium/chromium/src/+/main:v8/src/inspector/v8-debugger.cc;l=1252;drc=ed6ca45bf1ee83042ee0d325fed822302e331e09
[AsyncJSCallsHandler]: ../../models/trace/handlers/AsyncJSCallsHandler.ts
[RendererHandler.ts]: ../../models/trace/handlers/RendererHandler.ts

## Track configuration

Users can reorder, hide, and expand/collapse tracks in the flame chart.

### How tracks get rendered

**Once `timelineData.groups` (`PerfUI.FlameChart.Group`) are created, their order in the array never changes.** Visual order is tracked separately in `FlameChart` via a tree (users can only reorder top-level groups, not nested groups; hidden groups stay in the tree marked `hidden`):

```
       ===Root===
      /    |    \
Group 1  Group 2  Group 3
           / \
     Group 2.1 Group 2.2
```

When rendering, `FlameChart` walks the tree in DFS to build a mapping from visual position to original index (for example `[2, 0, 1]` means original index 2 is rendered first).

## Persisting this state

Track order, visibility, and expansion (`PersistedGroupConfig` in `FlameChart.ts`) are persisted into two global DevTools settings (one for the main flame chart, one for the network flame chart) so user customizations apply across all future traces.

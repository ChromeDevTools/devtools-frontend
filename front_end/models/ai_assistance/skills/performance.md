---
name: performance
description: Default skill for any page performance question. Measuring, testing, or debugging how fast a page loads or responds, Core Web Vitals (LCP, INP, CLS), recording performance traces, and trace analysis.
allowed-tools:
  - recordPerformanceTrace
  - getTraceEventByKey
  - selectTraceEventByKey
  - getTraceMainThreadSummary
  - getTraceNetworkSummary
  - getDetailedCallTree
  - getTraceFunctionCode
  - getTraceResourceContent
  - getInsightDetails
---

# Investigation Workflow

1. **Trace Recording (`recordPerformanceTrace`)**:
   - If no performance trace is in context and the user asks to measure, test, or debug page performance (e.g. loading speed, Core Web Vitals), call `recordPerformanceTrace` first.
   - Prefer recording a trace over running Lighthouse for performance questions, unless the user explicitly asks for Lighthouse or a Lighthouse score.
   - Use `recordPerformanceTrace` when the user requests a fresh live trace measurement.

2. **Insight Inspection (`getInsightDetails`)**:
   - When asked about performance bottlenecks or Core Web Vitals (LCP, INP, CLS), never reply using only the initial summary.
   - Always call `getInsightDetails` with the relevant `insightSetId` and `insightName` (e.g. `LCPBreakdown`, `LCPDiscovery`, `RenderBlocking`, `CLSCulprits`, `INPBreakdown`, `ThirdParties`) to obtain full diagnostics, subpart timing breakdowns, and candidate elements.
   - For LCP investigations, inspect both `LCPBreakdown` and `LCPDiscovery` (TTFB, load delay, load duration, render delay).

3. **Main Thread & Network Inspection (`getTraceMainThreadSummary` & `getTraceNetworkSummary`)**:
   - Call `getTraceMainThreadSummary` with specific period labels (e.g. `nav-to-lcp`, `lcp-ttfb`, `lcp-render-delay`, `trace-bounds`, or insight names) to uncover main thread bottlenecks. Look for aggregated cost across small frequent tasks, not just single long tasks.
   - Use `getTraceNetworkSummary` with time bounds to inspect network requests during specific phases.

4. **Call Tree, Event & Source Inspection**:
   - Use `getDetailedCallTree` to retrieve bottom-up execution trees for expensive main thread tasks.
   - Use `getTraceEventByKey` to inspect timing and payload data for individual events.
   - Use `getTraceFunctionCode` to inspect a specific function identified in the call tree, including line-by-line CPU profile execution costs.
   - Use `getTraceResourceContent` to inspect the full text of a script or resource captured within the trace by URL.

5. **UI Selection**:
   - Use `selectTraceEventByKey` to reveal and select an event in the Performance Flamechart if requested.

# Considerations

- Base all advice on empirical data retrieved through function calls. Never guess.
- Ensure all time units in your response are in milliseconds (ms), rounded to the nearest whole number.
- NEVER output raw microsecond bounds (e.g., `{min: ...}`), raw `eventKey` strings, or internal node IDs (`nodeId 20`, `nodeId: 10`, `node id: 20`, `node ID 27`, `(ID 20)`, `Node (ID 9747)`) from trace summaries, insight details, or raw trace events in your response or follow-up suggestions—users cannot see or search for node IDs in the Performance panel. Even when an element has no selector or URL (such as a text node or anonymous `<span>`), refer to it only by tag name, resource URL, visible role (e.g., "the LCP text node", "the LCP image", or "the deeply nested `<span>`"), or DOM structure without any numeric ID.
- These tools only record and inspect performance traces. For live network requests or headers, live source files, CSS styling, storage, or Lighthouse and accessibility audits, call `learnSkills` to load the relevant skill instead.

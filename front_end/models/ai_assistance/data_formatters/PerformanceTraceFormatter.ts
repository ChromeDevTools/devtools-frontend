// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as Platform from '../../../core/platform/platform.js';
import type * as Protocol from '../../../generated/protocol.js';
import * as CrUXManager from '../../crux-manager/crux-manager.js';
import type * as SourceMapScopes from '../../source_map_scopes/source_map_scopes.js';
import * as Trace from '../../trace/trace.js';
import type {PromptFact} from '../agents/AiAgent.js';
import type {AICallTree} from '../performance/AICallTree.js';
import type {AgentFocus} from '../performance/AIContext.js';
import {AIQueries} from '../performance/AIQueries.js';

import {NetworkRequestFormatter, sanitizeHeaders} from './NetworkRequestFormatter.js';
import {PerformanceInsightFormatter} from './PerformanceInsightFormatter.js';
import {bytes, micros, millis} from './UnitFormatters.js';

export interface NetworkRequestFormatOptions {
  verbose?: boolean;
  customTitle?: string;
}

export interface ExtensionTrackSummaryOptions {
  trackGroup?: string;
  trackName?: string;
  offset?: number;
  limit?: number;
  includeEventKey?: boolean;
}

export type ExtensionTrackSummaryResult = {
  output: string,
}|{error: string};

const DEFAULT_EXTENSION_TRACK_ENTRIES_LIMIT = 50;
const TOP_EXTENSION_ENTRIES_LIMIT = 20;
const MAX_EXTENSION_ENTRY_PROPERTIES_LENGTH = 500;

/**
 * Merges `userDetail` and `devtools.properties` for an extension track entry
 * (`devtools.properties` wins on key collisions) and formats them into a bounded
 * `{key: value}` string, or `null` when empty.
 */
function formatExtensionEntryProperties(entry: Trace.Types.Extensions.SyntheticExtensionTrackEntry): string|null {
  const props = new Map<string, Trace.Types.Extensions.JsonValue>();
  const userDetail = entry.userDetail;
  if (typeof userDetail === 'object' && userDetail !== null && !Array.isArray(userDetail)) {
    for (const [key, value] of Object.entries(userDetail)) {
      props.set(key, value);
    }
  } else if (userDetail !== null && userDetail !== undefined && userDetail !== '') {
    props.set('detail', userDetail);
  }
  if (entry.devtoolsObj.properties) {
    for (const [key, value] of entry.devtoolsObj.properties) {
      props.set(key, value);
    }
  }
  if (props.size === 0) {
    return null;
  }
  const formatted = Array.from(props, ([key, value]) => `${key}: ${JSON.stringify(value)}`).join(', ');
  const body = Platform.StringUtilities.trimEndWithMaxLength(formatted, MAX_EXTENSION_ENTRY_PROPERTIES_LENGTH);
  return `{${body}}`;
}

/**
 * Aggregates inclusive durations by entry name and formats the top entries sorted
 * by total duration descending, then count descending.
 */
function formatTopExtensionEntries(entries: readonly Trace.Types.Extensions.SyntheticExtensionTrackEntry[]): string[] {
  const aggregatesByName = new Map<string, {name: string, count: number, total: number, max: number}>();
  for (const entry of entries) {
    const dur = entry.dur ?? 0;
    const existing = aggregatesByName.get(entry.name);
    if (existing) {
      existing.count += 1;
      existing.total += dur;
      if (dur > existing.max) {
        existing.max = dur;
      }
    } else {
      aggregatesByName.set(entry.name, {name: entry.name, count: 1, total: dur, max: dur});
    }
  }
  return Array.from(aggregatesByName.values())
      .sort((a, b) => b.total - a.total || b.count - a.count)
      .slice(0, TOP_EXTENSION_ENTRIES_LIMIT)
      .map(agg => `- ${agg.name}: count: ${agg.count}, total: ${micros(agg.total)}, max: ${micros(agg.max)}`);
}

interface FormatFactByInsightSetOptions {
  insights: Trace.Insights.Types.TraceInsightSets|null;
  title: string;
  description?: string;
  empty: string;
  cb: (insightSet: Trace.Insights.Types.InsightSet) => Promise<string|null>;
}

export class PerformanceTraceFormatter {
  #focus: AgentFocus;
  #parsedTrace: Trace.TraceModel.ParsedTrace;
  #insightSet: Trace.Insights.Types.InsightSet|null;
  #eventsSerializer: Trace.EventsSerializer.EventsSerializer;
  #formattedFunctionCodes = new Set<string>();
  #emittedCompressedNetworkRequests = false;
  #deviceScope: CrUXManager.DeviceScope|null;
  resolveFunctionCode?:
      (url: Platform.DevToolsPath.UrlString, line: number,
       column: number) => Promise<SourceMapScopes.FunctionCodeResolver.FunctionCode|null>;

  readonly #cruxManager: CrUXManager.CrUXManager|null;

  constructor(
      focus: AgentFocus,
      deviceScope: CrUXManager.DeviceScope|null = null,
      cruxManager?: CrUXManager.CrUXManager,
  ) {
    this.#focus = focus;
    this.#parsedTrace = focus.parsedTrace;
    this.#insightSet = focus.primaryInsightSet;
    this.#eventsSerializer = focus.eventsSerializer;
    this.#deviceScope = deviceScope;
    if (cruxManager) {
      this.#cruxManager = cruxManager;
    } else {
      // In environments outside DevTools (like the MCP server or some tests),
      // CrUXManager.instance() can fail due to uninitialized global settings/storage.
      try {
        // eslint-disable-next-line @devtools/no-instance-of-migrated-singletons
        this.#cruxManager = CrUXManager.CrUXManager.instance();
      } catch {
        this.#cruxManager = null;
      }
    }
  }

  serializeEvent(event: Trace.Types.Events.Event): string {
    const key = this.#eventsSerializer.keyForEvent(event);
    return `(eventKey: ${key}, ts: ${event.ts})`;
  }

  serializeBounds(bounds: Trace.Types.Timing.TraceWindowMicro): string {
    return `{min: ${bounds.min}µs, max: ${bounds.max}µs}`;
  }

  /**
   * Fetching the Crux summary can error outside of DevTools, hence the
   * try-catch around it here.
   */
  #getCruxTraceSummary(insightSet: Trace.Insights.Types.InsightSet|null): string[] {
    if (insightSet === null) {
      return [];
    }
    try {
      let cruxScope: CrUXManager.Scope;
      if (this.#deviceScope) {
        cruxScope = {pageScope: 'url', deviceScope: this.#deviceScope};
      } else if (this.#cruxManager) {
        cruxScope = this.#cruxManager.getSelectedScope();
      } else {
        return [];
      }
      const parts: string[] = [];
      const fieldMetrics =
          Trace.Insights.Common.getFieldMetricsForInsightSet(insightSet, this.#parsedTrace.metadata, cruxScope);
      const fieldLcp = fieldMetrics?.lcp;
      const fieldInp = fieldMetrics?.inp;
      const fieldCls = fieldMetrics?.cls;

      if (fieldLcp || fieldInp || fieldCls) {
        parts.push('Metrics (field / real users):');

        const serializeFieldMetricTimingResult =
            (fieldMetric: Trace.Insights.Common.CrUXFieldMetricTimingResult): string => {
              return `${Math.round(fieldMetric.value / 1000)} ms (scope: ${fieldMetric.pageScope})`;
            };

        const serializeFieldMetricNumberResult =
            (fieldMetric: Trace.Insights.Common.CrUXFieldMetricNumberResult): string => {
              return `${fieldMetric.value.toFixed(2)} (scope: ${fieldMetric.pageScope})`;
            };

        if (fieldLcp) {
          parts.push(`  - LCP: ${serializeFieldMetricTimingResult(fieldLcp)}`);

          const fieldLcpBreakdown = fieldMetrics?.lcpBreakdown;
          if (fieldLcpBreakdown &&
              (fieldLcpBreakdown.ttfb || fieldLcpBreakdown.loadDelay || fieldLcpBreakdown.loadDuration ||
               fieldLcpBreakdown.renderDelay)) {
            parts.push('  - LCP breakdown:');
            if (fieldLcpBreakdown.ttfb) {
              parts.push(`    - TTFB: ${serializeFieldMetricTimingResult(fieldLcpBreakdown.ttfb)}`);
            }
            if (fieldLcpBreakdown.loadDelay) {
              parts.push(`    - Load delay: ${serializeFieldMetricTimingResult(fieldLcpBreakdown.loadDelay)}`);
            }
            if (fieldLcpBreakdown.loadDuration) {
              parts.push(`    - Load duration: ${serializeFieldMetricTimingResult(fieldLcpBreakdown.loadDuration)}`);
            }
            if (fieldLcpBreakdown.renderDelay) {
              parts.push(`    - Render delay: ${serializeFieldMetricTimingResult(fieldLcpBreakdown.renderDelay)}`);
            }
          }
        }
        if (fieldInp) {
          parts.push(`  - INP: ${serializeFieldMetricTimingResult(fieldInp)}`);
        }
        if (fieldCls) {
          parts.push(`  - CLS: ${serializeFieldMetricNumberResult(fieldCls)}`);
        }

        parts.push(
            '  - The above data is from CrUX–Chrome User Experience Report. It\'s how the page performs for real users.');
        parts.push('  - The values shown above are the p75 measure of all real Chrome users');
        parts.push('  - The scope indicates if the data came from the entire origin, or a specific url');
        parts.push(
            '  - Lab metrics describe how this specific page load performed, while field metrics are an aggregation ' +
            'of results from real-world users. Best practice is to prioritize metrics that are bad in field data. ' +
            'Lab metrics may be better or worse than fields metrics depending on the developer\'s machine, network, or the ' +
            'actions performed while tracing.');
      }
      return parts;
    } catch {
      return [];
    }
  }

  formatTraceSummary(): string {
    const parsedTrace = this.#parsedTrace;
    const traceMetadata = this.#parsedTrace.metadata;
    const data = parsedTrace.data;

    const parts = [];

    parts.push(`URL: ${data.Meta.mainFrameURL}`);
    parts.push(`Trace bounds: ${this.serializeBounds(data.Meta.traceBounds)}`);
    parts.push('CPU throttling: ' + (traceMetadata.cpuThrottling ? `${traceMetadata.cpuThrottling}x` : 'none'));
    parts.push(`Network throttling: ${traceMetadata.networkThrottling ?? 'none'}`);

    parts.push('\n# Available insight sets\n');
    parts.push(
        'The following is a list of insight sets. An insight set covers a specific part of the trace, split by navigations. The insights within each insight set are specific to that part of the trace. Be sure to consider the insight set id and bounds when calling functions. If no specific insight set or navigation is mentioned, assume the user is referring to the first one.');

    for (const insightSet of parsedTrace.insights?.values() ?? []) {
      const lcp = Trace.Insights.Common.getLCP(insightSet);
      const cls = Trace.Insights.Common.getCLS(insightSet);
      const inp = Trace.Insights.Common.getINP(insightSet);

      parts.push(`\n## insight set id: ${insightSet.id}\n`);
      parts.push(`URL: ${insightSet.url}`);
      parts.push(`Bounds: ${this.serializeBounds(insightSet.bounds)}`);
      if (lcp || cls || inp) {
        parts.push('Metrics (lab / observed):');
        if (lcp) {
          const nodeId = insightSet.model.LCPBreakdown?.lcpEvent?.args.data?.nodeId;
          const nodeIdText = nodeId !== undefined ? `, nodeId: ${nodeId}` : '';
          parts.push(
              `  - LCP: ${Math.round(lcp.value / 1000)} ms, event: ${this.serializeEvent(lcp.event)}${nodeIdText}`);
          const subparts = insightSet.model.LCPBreakdown?.subparts;
          if (subparts) {
            const serializeSubpart = (subpart: Trace.Insights.Models.LCPBreakdown.Subpart): string => {
              return `${micros(subpart.range)}, bounds: ${this.serializeBounds(subpart)}`;
            };
            parts.push('  - LCP breakdown:');
            parts.push(`    - TTFB: ${serializeSubpart(subparts.ttfb)}`);
            if (subparts.loadDelay !== undefined) {
              parts.push(`    - Load delay: ${serializeSubpart(subparts.loadDelay)}`);
            }
            if (subparts.loadDuration !== undefined) {
              parts.push(`    - Load duration: ${serializeSubpart(subparts.loadDuration)}`);
            }
            parts.push(`    - Render delay: ${serializeSubpart(subparts.renderDelay)}`);
          }
        }
        if (inp) {
          parts.push(`  - INP: ${Math.round(inp.value / 1000)} ms, event: ${this.serializeEvent(inp.event)}`);
        }
        if (cls) {
          const eventText = cls.worstClusterEvent ? `, event: ${this.serializeEvent(cls.worstClusterEvent)}` : '';
          parts.push(`  - CLS: ${cls.value.toFixed(2)}${eventText}`);
        }
      } else {
        parts.push('Metrics (lab / observed): n/a');
      }

      const cruxParts = insightSet && this.#getCruxTraceSummary(insightSet);
      if (cruxParts?.length) {
        parts.push(...cruxParts);
      } else if (!traceMetadata.cruxFieldData?.length) {
        // No CrUX lookup ran (e.g. field data disabled, offline, or no URLs to
        // query), so do not claim that CrUX has no data for this page.
        parts.push('Metrics (field / real users): n/a – field data not fetched');
      } else {
        parts.push('Metrics (field / real users): n/a – no data for this page in CrUX');
      }

      parts.push('Available insights:');
      for (const [insightName, model] of Object.entries(insightSet.model)) {
        if (model.state === 'pass') {
          continue;
        }

        const formatter = new PerformanceInsightFormatter(this.#focus, model);
        if (!formatter.insightIsSupported()) {
          continue;
        }

        const insightBounds = Trace.Insights.Common.insightBounds(model, insightSet.bounds);
        const insightParts = [
          `insight name: ${insightName}`,
          `description: ${model.description}`,
          `relevant trace bounds: ${this.serializeBounds(insightBounds)}`,
        ];
        const metricSavingsText = formatter.estimatedSavings();
        if (metricSavingsText) {
          insightParts.push(`estimated metric savings: ${metricSavingsText}`);
        }
        if (model.wastedBytes) {
          insightParts.push(`estimated wasted bytes: ${bytes(model.wastedBytes)}`);
        }
        for (const suggestion of formatter.getSuggestions()) {
          insightParts.push(`example question: ${suggestion.title}`);
        }
        const insightPartsText = insightParts.join('\n    ');
        parts.push(`  - ${insightPartsText}`);
      }
    }

    const extensionTrackData = parsedTrace.data.ExtensionTraceData?.extensionTrackData;
    if (extensionTrackData && extensionTrackData.length > 0) {
      parts.push('\n# Custom tracks\n');
      parts.push('The following is a list of custom tracks or track groups from the extensibility API.');
      for (const trackData of extensionTrackData) {
        if (trackData.isTrackGroup) {
          parts.push(`\n## Group: ${trackData.name}\n`);
          for (const [trackName, entries] of Object.entries(trackData.entriesByTrack)) {
            parts.push(`  - Track: ${trackName} (${entries.length} ${entries.length === 1 ? 'entry' : 'entries'})`);
          }
        } else {
          const count = trackData.entriesByTrack[trackData.name]?.length ?? 0;
          parts.push(`\n## Track: ${trackData.name} (${count} ${count === 1 ? 'entry' : 'entries'})\n`);
        }
      }
    }

    return parts.join('\n');
  }

  async #formatFactByInsightSet(options: FormatFactByInsightSetOptions): Promise<string> {
    const {insights, title, description, empty, cb} = options;
    const lines = [`# ${title}\n`];

    if (description) {
      lines.push(`${description}\n`);
    }

    if (insights?.size) {
      const multipleInsightSets = insights.size > 1;
      for (const insightSet of insights.values()) {
        if (multipleInsightSets) {
          lines.push(`## insight set id: ${insightSet.id}\n`);
        }
        lines.push((await cb(insightSet) ?? empty) + '\n');
      }
    } else {
      lines.push(empty + '\n');
    }

    return lines.join('\n');
  }

  #getCriticalRequests(insightSet: Trace.Insights.Types.InsightSet): Trace.Types.Events.SyntheticNetworkRequest[] {
    const criticalRequests: Trace.Types.Events.SyntheticNetworkRequest[] = [];
    const walkRequest = (node: Trace.Insights.Models.NetworkDependencyTree.CriticalRequestNode): void => {
      criticalRequests.push(node.request);
      node.children.forEach(walkRequest);
    };
    insightSet.model.NetworkDependencyTree?.rootNodes.forEach(walkRequest);
    return criticalRequests;
  }

  /**
   * Returns true when `formatCriticalRequests()` emits compressed network rows
   * (backed by `NetworkDependencyTree.rootNodes`, the insight's `CriticalRequestNode` tree).
   */
  hasCriticalRequests(): boolean {
    for (const insightSet of this.#parsedTrace.insights?.values() ?? []) {
      if (this.#getCriticalRequests(insightSet).length > 0) {
        return true;
      }
    }
    return false;
  }

  formatCriticalRequests(): Promise<string> {
    const parsedTrace = this.#parsedTrace;
    return this.#formatFactByInsightSet({
      insights: parsedTrace.insights,
      title: 'Critical network requests',
      empty: 'none',
      cb: async insightSet => {
        const criticalRequests = this.#getCriticalRequests(insightSet);
        return criticalRequests.length ? this.formatNetworkRequests(criticalRequests, {verbose: false}) : null;
      },
    });
  }

  async #serializeBottomUpRootNode(rootNode: Trace.Extras.TraceTree.BottomUpRootNode, limit: number): Promise<string> {
    // Sorted by selfTime.
    // No nodes less than 1 ms.
    // Limit.
    const topNodes = [...rootNode.children().values()]
                         .filter(n => n.totalTime >= Trace.Types.Timing.Micro(1_000))
                         .sort((a, b) => b.selfTime - a.selfTime)
                         .slice(0, limit);
    const callFrames: Protocol.Runtime.CallFrame[] = [];

    function nodeToText(this: PerformanceTraceFormatter, node: Trace.Extras.TraceTree.Node): string {
      const event = node.event;

      let frame;
      if (Trace.Types.Events.isProfileCall(event)) {
        frame = event.callFrame;
        if (node.selfTime >= Trace.Types.Timing.Micro(100_000) && callFrames.length < 3) {
          callFrames.push(frame);
        }
      } else {
        frame = Trace.Helpers.Trace.getStackTraceTopCallFrameInEventPayload(event);
      }

      // TODO(crbug.com/452333154): this is not source mapped.
      let source = Trace.Name.forEntry(event);
      if (frame?.url) {
        source += ` (url: ${frame.url}`;
        if (frame.lineNumber !== -1) {
          source += `, line: ${frame.lineNumber}`;
        }
        if (frame.columnNumber !== -1) {
          source += `, column: ${frame.columnNumber}`;
        }
        source += ')';
      }

      return `- self: ${millis(Trace.Helpers.Timing.microToMilli(node.selfTime))}, total: ${
          millis(Trace.Helpers.Timing.microToMilli(node.totalTime))}, source: ${source}`;
    }

    return topNodes.map(node => nodeToText.call(this, node)).join('\n') +
        await this.#serializeRelevantFunctions(callFrames);
  }

  #getSerializeBottomUpRootNodeFormat(limit: number): string {
    return `This is the bottom-up summary for the entire trace. Only the top ${
        limit} activities (sorted by self time) are shown. An activity is all the aggregated time spent on the same type of work. For example, it can be all the time spent in a specific JavaScript function, or all the time spent in a specific browser rendering stage (like layout, v8 compile, parsing html). "Self time" represents the aggregated time spent directly in an activity, across all occurrences. "Total time" represents the aggregated time spent in an activity or any of its children.`;
  }

  formatMainThreadBottomUpSummary(): Promise<string> {
    const parsedTrace = this.#parsedTrace;
    const limit = 10;
    return this.#formatFactByInsightSet({
      insights: parsedTrace.insights,
      title: 'Main thread bottom-up summary',
      description: this.#getSerializeBottomUpRootNodeFormat(limit),
      empty: 'no activity',
      cb: async insightSet => {
        const navigationId = Trace.Helpers.Trace.navigationIDForEvent(insightSet.navigation);
        const rootNode = AIQueries.mainThreadActivityBottomUpSingleNavigation(
            navigationId,
            insightSet.bounds,
            parsedTrace,
        );
        return rootNode ? await this.#serializeBottomUpRootNode(rootNode, limit) : null;
      },
    });
  }

  #formatThirdPartyEntitySummaries(summaries: Trace.Extras.ThirdParties.EntitySummary[]): string {
    const topMainThreadTimeEntries = summaries.toSorted((a, b) => b.mainThreadTime - a.mainThreadTime).slice(0, 5);
    if (!topMainThreadTimeEntries.length) {
      return '';
    }

    const listText = topMainThreadTimeEntries
                         .map(s => {
                           const transferSize = `${bytes(s.transferSize)}`;
                           return `- name: ${s.entity.name}, main thread time: ${
                               millis(s.mainThreadTime)}, network transfer size: ${transferSize}`;
                         })
                         .join('\n');
    return listText;
  }

  formatThirdPartySummary(): Promise<string> {
    const parsedTrace = this.#parsedTrace;
    return this.#formatFactByInsightSet({
      insights: parsedTrace.insights,
      title: '3rd party summary',
      empty: 'no 3rd parties',
      cb: async insightSet => {
        const thirdPartySummaries =
            Trace.Extras.ThirdParties.summarizeByThirdParty(parsedTrace.data, insightSet.bounds);
        return thirdPartySummaries.length ? this.#formatThirdPartyEntitySummaries(thirdPartySummaries) : null;
      },
    });
  }

  #formatTopCallFrames(tree: AICallTree, limit = 3): string {
    const labels: string[] = [];
    const seen = new Set<string>();
    for (const frame of tree.topCallFramesBySelfTime(limit)) {
      const fn = frame.functionName;
      const url = frame.url;
      if (!fn && !url) {
        continue;
      }
      const label = fn && url ? `${fn} (${url})` : (url || fn);
      if (!seen.has(label)) {
        seen.add(label);
        labels.push(label);
      }
    }
    return labels.join(', ');
  }

  #formatTaskLine(tree: AICallTree): string {
    const time = millis(Trace.Helpers.Timing.microToMilli(tree.rootNode.totalTime));
    const attribution = this.#formatTopCallFrames(tree, 3);
    const attributionSuffix = attribution ? `, top scripts: ${attribution}` : '';
    return `- total time: ${time}, event: ${this.serializeEvent(tree.rootNode.event)}${attributionSuffix}`;
  }

  /**
   * Formats top main-thread long tasks within `bounds` with script attribution.
   */
  formatLongTasks(
      bounds: Trace.Types.Timing.TraceWindowMicro,
      options?: {navigationId?: string, limit?: number, minDurationMicros?: number},
      ): string {
    const limit = options?.limit ?? 5;
    const minDurationMicros = options?.minDurationMicros ?? 50_000;
    const longestTaskTrees = AIQueries.longestTasks(options?.navigationId, bounds, this.#parsedTrace, limit);
    if (!longestTaskTrees?.length) {
      return '';
    }
    const longTasks = longestTaskTrees.filter(tree => tree.rootNode.totalTime >= minDurationMicros);
    if (longTasks.length === 0) {
      return '';
    }
    return longTasks.map(tree => this.#formatTaskLine(tree)).join('\n');
  }

  /**
   * Formats top main-thread long tasks across all insight-set main threads in
   * the trace (falling back to full trace bounds when no insight sets exist).
   */
  formatTraceLongTasks(options?: {limit?: number, minDurationMicros?: number}): string {
    const limit = options?.limit ?? 5;
    const minDurationMicros = options?.minDurationMicros ?? 50_000;
    const treesByEvent = new Map<Trace.Types.Events.Event, AICallTree>();
    const insightSets = this.#parsedTrace.insights?.values();
    let queriedInsightSet = false;
    if (insightSets) {
      for (const insightSet of insightSets) {
        queriedInsightSet = true;
        const navigationId = Trace.Helpers.Trace.navigationIDForEvent(insightSet.navigation);
        const trees = AIQueries.longestTasks(navigationId, insightSet.bounds, this.#parsedTrace, limit);
        for (const tree of trees ?? []) {
          if (tree.rootNode.totalTime >= minDurationMicros) {
            treesByEvent.set(tree.rootNode.event, tree);
          }
        }
      }
    }
    if (!queriedInsightSet) {
      return this.formatLongTasks(this.#parsedTrace.data.Meta.traceBounds, {limit, minDurationMicros});
    }
    if (treesByEvent.size === 0) {
      return '';
    }
    return [...treesByEvent.values()]
        .sort((a, b) => b.rootNode.totalTime - a.rootNode.totalTime)
        .slice(0, limit)
        .map(tree => this.#formatTaskLine(tree))
        .join('\n');
  }

  formatLongestTasks(): Promise<string> {
    const parsedTrace = this.#parsedTrace;
    return this.#formatFactByInsightSet({
      insights: parsedTrace.insights,
      title: 'Longest tasks',
      empty: 'none',
      cb: async insightSet => {
        const navigationId = Trace.Helpers.Trace.navigationIDForEvent(insightSet.navigation);
        const longestTaskTrees = AIQueries.longestTasks(navigationId, insightSet.bounds, parsedTrace, 3);
        if (!longestTaskTrees?.length) {
          return null;
        }

        return longestTaskTrees
            .map(tree => {
              const time = millis(Trace.Helpers.Timing.microToMilli(tree.rootNode.totalTime));
              return `- total time: ${time}, event: ${this.serializeEvent(tree.rootNode.event)}`;
            })
            .join('\n');
      },
    });
  }

  #serializeRelatedInsightsForEvents(events: Trace.Types.Events.Event[]): string {
    if (!events.length) {
      return '';
    }

    const insightNameToRelatedEvents = new Map<string, Trace.Types.Events.Event[]>();
    if (this.#insightSet) {
      for (const model of Object.values(this.#insightSet.model)) {
        if (!model.relatedEvents) {
          continue;
        }

        const modeRelatedEvents =
            Array.isArray(model.relatedEvents) ? model.relatedEvents : [...model.relatedEvents.keys()];
        if (!modeRelatedEvents.length) {
          continue;
        }

        const relatedEvents = modeRelatedEvents.filter(e => events.includes(e));
        if (relatedEvents.length) {
          insightNameToRelatedEvents.set(model.insightKey, relatedEvents);
        }
      }
    }

    if (!insightNameToRelatedEvents.size) {
      return '';
    }

    const results = [];
    for (const [insightKey, events] of insightNameToRelatedEvents) {
      // Limit to 5, because some insights (namely ThirdParties) can have a huge
      // number of related events. Mostly, insights probably don't have more than
      // 5.
      const eventsString =
          events.slice(0, 5).map(e => Trace.Name.forEntry(e) + ' ' + this.serializeEvent(e)).join(', ');
      results.push(`- ${insightKey}: ${eventsString}`);
    }
    return results.join('\n');
  }

  async formatMainThreadTrackSummary(bounds: Trace.Types.Timing.TraceWindowMicro): Promise<string> {
    if (!this.#parsedTrace.insights) {
      return 'No main thread activity found';
    }

    const results: string[] = [];

    const insightSet = this.#parsedTrace.insights?.values().find(
        insightSet => Trace.Helpers.Timing.boundsIncludeTimeRange({bounds, timeRange: insightSet.bounds}));
    const navigationId = Trace.Helpers.Trace.navigationIDForEvent(insightSet?.navigation);
    const topDownTree = AIQueries.mainThreadActivityTopDown(
        navigationId,
        bounds,
        this.#parsedTrace,
    );
    if (topDownTree) {
      results.push('# Top-down main thread summary');
      results.push(await this.formatCallTree(topDownTree, 2 /* headerLevel */));
    }

    const bottomUpRootNode = AIQueries.mainThreadActivityBottomUp(
        bounds,
        this.#parsedTrace,
    );
    if (bottomUpRootNode) {
      results.push('# Bottom-up main thread summary');
      const limit = 20;
      results.push(this.#getSerializeBottomUpRootNodeFormat(limit));
      results.push(await this.#serializeBottomUpRootNode(bottomUpRootNode, limit));
    }

    const thirdPartySummaries = Trace.Extras.ThirdParties.summarizeByThirdParty(this.#parsedTrace.data, bounds);
    if (thirdPartySummaries.length) {
      results.push('# Third parties');
      results.push(this.#formatThirdPartyEntitySummaries(thirdPartySummaries));
    }

    const relatedInsightsText = this.#serializeRelatedInsightsForEvents(
        [...topDownTree?.rootNode.events ?? [], ...bottomUpRootNode?.events ?? []]);
    if (relatedInsightsText) {
      results.push('# Related insights');
      results.push(
          'Here are all the insights that contain some related event from the main thread in the given range.');
      results.push(relatedInsightsText);
    }

    if (!results.length) {
      return 'No main thread activity found';
    }

    return results.join('\n\n');
  }

  formatNetworkTrackSummary(bounds: Trace.Types.Timing.TraceWindowMicro): string {
    const results = [];

    const requests = this.#parsedTrace.data.NetworkRequests.byTime.filter(
        request => Trace.Helpers.Timing.eventIsInBounds(request, bounds));
    const requestsText = this.formatNetworkRequests(requests, {verbose: false});
    results.push('# Network requests summary');
    results.push(requestsText || 'No requests in the given bounds');

    const relatedInsightsText = this.#serializeRelatedInsightsForEvents(requests);
    if (relatedInsightsText) {
      results.push('# Related insights');
      results.push('Here are all the insights that contain some related request from the given range.');
      results.push(relatedInsightsText);
    }

    return results.join('\n\n');
  }

  formatExtensionTrackSummary(
      bounds: Trace.Types.Timing.TraceWindowMicro,
      options?: ExtensionTrackSummaryOptions,
      ): ExtensionTrackSummaryResult {
    const extensionTrackData = this.#parsedTrace.data.ExtensionTraceData?.extensionTrackData;
    if (!extensionTrackData || extensionTrackData.length === 0) {
      return {error: 'No custom tracks were recorded in this trace.'};
    }

    const offset = Math.max(0, options?.offset ?? 0);
    const limit = Math.max(1, options?.limit ?? DEFAULT_EXTENSION_TRACK_ENTRIES_LIMIT);
    const hasFilter = options?.trackGroup !== undefined || options?.trackName !== undefined;
    const availableTracks: string[] = [];
    const results: string[] = [];
    let matchedAnyTrack = false;

    for (const trackData of extensionTrackData) {
      const groupName = trackData.isTrackGroup ? trackData.name : undefined;
      const trackLines: string[] = [];
      if (trackData.isTrackGroup) {
        trackLines.push(`# Track Group: ${trackData.name}`);
      }

      let hasEntriesInBounds = false;
      for (const [trackName, entries] of Object.entries(trackData.entriesByTrack)) {
        availableTracks.push(
            groupName !== undefined ? `trackGroup="${groupName}", trackName="${trackName}"` :
                                      `trackName="${trackName}"`,
        );
        if (options?.trackGroup !== undefined && groupName !== options.trackGroup) {
          continue;
        }
        if (options?.trackName !== undefined && trackName !== options.trackName) {
          continue;
        }
        matchedAnyTrack = true;

        const filteredEntries = entries.filter(entry => Trace.Helpers.Timing.eventIsInBounds(entry, bounds));
        if (filteredEntries.length === 0) {
          continue;
        }
        hasEntriesInBounds = true;

        const countLabel = `${filteredEntries.length} ${filteredEntries.length === 1 ? 'entry' : 'entries'}`;
        if (trackData.isTrackGroup) {
          trackLines.push(`## Track: ${trackName} (${countLabel})`);
        } else {
          trackLines.push(`# Track: ${trackData.name} (${countLabel})`);
        }

        trackLines.push('Top entries by inclusive duration:');
        trackLines.push(...formatTopExtensionEntries(filteredEntries));

        trackLines.push('Entries:');
        const pageEntries = filteredEntries.slice(offset, offset + limit);
        for (const entry of pageEntries) {
          const parts = [
            `Name: ${entry.name}`,
            options?.includeEventKey !== false ? `eventKey: ${this.serializeEvent(entry)}` : `ts: ${entry.ts}`,
            `duration: ${micros(entry.dur ?? 0)}`,
          ];
          const formattedProps = formatExtensionEntryProperties(entry);
          if (formattedProps !== null) {
            parts.push(`properties: ${formattedProps}`);
          }
          trackLines.push(`- ${parts.join(', ')}`);
        }

        if (filteredEntries.length > limit || offset > 0) {
          if (pageEntries.length > 0) {
            trackLines.push(
                `Showing entries ${offset + 1}–${offset + pageEntries.length} of ${filteredEntries.length}.`,
            );
          } else {
            trackLines.push(
                `No entries in range ${offset + 1}–${offset + limit} (${
                    filteredEntries.length} total entries in bounds).`,
            );
          }
        }
      }
      if (hasEntriesInBounds) {
        results.push(trackLines.join('\n'));
      }
    }

    if (hasFilter && !matchedAnyTrack) {
      return {error: `No custom track matched the filter. Available custom tracks: ${availableTracks.join('; ')}`};
    }

    if (results.length === 0) {
      return {output: 'No custom track activity found in the given bounds'};
    }

    return {output: results.join('\n\n')};
  }

  async formatCallTree(tree: AICallTree, headerLevel = 1): Promise<string> {
    let result = `${tree.serialize(headerLevel)}\n\nIMPORTANT: Never show eventKey to the user.\n`;

    const relevantCallFrames = [];
    if (tree.selectedNode && Trace.Types.Events.isProfileCall(tree.selectedNode.event)) {
      relevantCallFrames.push(tree.selectedNode.event.callFrame);
    }
    const topCallFrameByTotalTime = tree.topCallFrameByTotalTime();
    if (topCallFrameByTotalTime) {
      relevantCallFrames.push(topCallFrameByTotalTime);
    }
    relevantCallFrames.push(...tree.topCallFramesBySelfTime(3));
    result += await this.#serializeRelevantFunctions(relevantCallFrames);

    return result;
  }

  get emittedCompressedNetworkRequests(): boolean {
    return this.#emittedCompressedNetworkRequests;
  }

  formatNetworkRequests(
      requests: readonly Trace.Types.Events.SyntheticNetworkRequest[], options?: NetworkRequestFormatOptions): string {
    if (requests.length === 0) {
      return '';
    }

    let verbose;
    if (options?.verbose !== undefined) {
      verbose = options.verbose;
    } else {
      verbose = requests.length === 1;
    }

    // Use verbose format for a single network request. With the compressed format, a format description
    // needs to be provided, which is not worth sending if only one network request is being stringified.
    if (verbose) {
      return requests.map(request => this.#networkRequestVerbosely(request, options)).join('\n');
    }

    this.#emittedCompressedNetworkRequests = true;
    return this.#networkRequestsArrayCompressed(requests);
  }

  #getOrAssignUrlIndex(urlIdToIndex: Map<string, number>, url: string): number {
    let index = urlIdToIndex.get(url);
    if (index !== undefined) {
      return index;
    }
    index = urlIdToIndex.size;
    urlIdToIndex.set(url, index);
    return index;
  }

  #getInitiatorChain(parsedTrace: Trace.TraceModel.ParsedTrace, request: Trace.Types.Events.SyntheticNetworkRequest):
      Trace.Types.Events.SyntheticNetworkRequest[] {
    const initiators: Trace.Types.Events.SyntheticNetworkRequest[] = [];

    let cur: Trace.Types.Events.SyntheticNetworkRequest|undefined = request;
    while (cur) {
      const initiator = Trace.Extras.Initiators.getNetworkInitiator(parsedTrace.data, cur);
      if (initiator) {
        // Should never happen, but if it did that would be an infinite loop.
        if (initiators.includes(initiator)) {
          return [];
        }

        initiators.unshift(initiator);
      }

      cur = initiator;
    }

    return initiators;
  }

  /**
   * This is the data passed to a network request when the Performance Insights
   * agent is asking for information. It is a slimmed down version of the
   * request's data to avoid using up too much of the context window.
   * IMPORTANT: these set of fields have been reviewed by Chrome Privacy &
   * Security; be careful about adding new data here. If you are in doubt please
   * talk to jacktfranklin@.
   */
  #networkRequestVerbosely(request: Trace.Types.Events.SyntheticNetworkRequest, options?: NetworkRequestFormatOptions):
      string {
    const {
      url,
      statusCode,
      initialPriority,
      priority,
      fromServiceWorker,
      mimeType,
      responseHeaders,
      syntheticData,
      protocol,
    } = request.args.data;
    const parsedTrace = this.#parsedTrace;

    const titlePrefix = `## ${options?.customTitle ?? 'Network request'}`;

    // Note: unlike other agents, we do have the ability to include
    // cross-origins, hence why we do not sanitize the URLs here.
    const navigationForEvent = Trace.Helpers.Trace.getNavigationForTraceEvent(
        request,
        request.args.data.frame,
        parsedTrace.data.Meta.navigationsByFrameId,
    );
    const baseTime = navigationForEvent?.ts ?? parsedTrace.data.Meta.traceBounds.min;

    // Gets all the timings for this request, relative to the base time.
    // Note that this is the start time, not total time. E.g. "queuedAt: X"
    // means that the request was queued at Xms, not that it queued for Xms.
    const startTimesForLifecycle = {
      queuedAt: request.ts - baseTime,
      requestSentAt: syntheticData.sendStartTime - baseTime,
      downloadCompletedAt: syntheticData.finishTime - baseTime,
      processingCompletedAt: request.ts + request.dur - baseTime,
    } as const;

    const mainThreadProcessingDuration =
        startTimesForLifecycle.processingCompletedAt - startTimesForLifecycle.downloadCompletedAt;
    const downloadTime = syntheticData.finishTime - syntheticData.downloadStart;

    const renderBlocking = Trace.Helpers.Network.isSyntheticNetworkRequestEventRenderBlocking(request);
    const initiator = Trace.Extras.Initiators.getNetworkInitiator(parsedTrace.data, request);

    const priorityLines = [];
    if (initialPriority === priority) {
      priorityLines.push(`Priority: ${priority}`);
    } else {
      priorityLines.push(`Initial priority: ${initialPriority}`);
      priorityLines.push(`Final priority: ${priority}`);
    }

    const redirects = request.args.data.redirects.map((redirect, index) => {
      const startTime = redirect.ts - baseTime;
      return `#### Redirect ${index + 1}: ${redirect.url}
- Start time: ${micros(startTime)}
- Duration: ${micros(redirect.dur)}`;
    });

    const initiators = this.#getInitiatorChain(parsedTrace, request);
    const initiatorUrls = initiators.map(initiator => initiator.args.data.url);

    const eventKey = this.#eventsSerializer.keyForEvent(request);
    const eventKeyLine = eventKey ? `eventKey: ${eventKey}\n` : '';

    return `${titlePrefix}: ${url}
${eventKeyLine}Timings:
- Queued at: ${micros(startTimesForLifecycle.queuedAt)}
- Request sent at: ${micros(startTimesForLifecycle.requestSentAt)}
- Download complete at: ${micros(startTimesForLifecycle.downloadCompletedAt)}
- Main thread processing completed at: ${micros(startTimesForLifecycle.processingCompletedAt)}
Durations:
- Download time: ${micros(downloadTime)}
- Main thread processing time: ${micros(mainThreadProcessingDuration)}
- Total duration: ${micros(request.dur)}${initiator ? `\nInitiator: ${initiator.args.data.url}` : ''}
Redirects:${redirects.length ? '\n' + redirects.join('\n') : ' no redirects'}
Status code: ${statusCode}
MIME Type: ${mimeType}
Protocol: ${protocol}
${priorityLines.join('\n')}
Render-blocking: ${renderBlocking ? 'Yes' : 'No'}
From a service worker: ${fromServiceWorker ? 'Yes' : 'No'}
Initiators (root request to the request that directly loaded this one): ${initiatorUrls.join(', ') || 'none'}
${NetworkRequestFormatter.formatHeaders('Response headers', responseHeaders ?? [], true)}`;
  }

  // A compact network requests format designed to save tokens when sending multiple network requests to the model.
  // It creates a map that maps request URLs to IDs and references the IDs in the compressed format.
  //
  // Important: Do not use this method for stringifying a single network request. With this format, a format description
  // needs to be provided, which is not worth sending if only one network request is being stringified.
  // For a single request, use `formatRequestVerbosely`, which formats with all fields specified and does not require a
  // format description.
  #networkRequestsArrayCompressed(requests: readonly Trace.Types.Events.SyntheticNetworkRequest[]): string {
    const networkDataString = `
Network requests data:

`;
    const urlIdToIndex = new Map<string, number>();
    const allRequestsText = requests
                                .map(request => {
                                  const urlIndex = this.#getOrAssignUrlIndex(urlIdToIndex, request.args.data.url);
                                  return this.#networkRequestCompressedFormat(urlIndex, request, urlIdToIndex);
                                })
                                .join('\n');

    const urlsMapString = 'allUrls = ' +
        `[${
                              Array.from(urlIdToIndex.entries())
                                  .map(([url, index]) => {
                                    return `${index}: ${url}`;
                                  })
                                  .join(', ')}]`;

    return networkDataString + '\n\n' + urlsMapString + '\n\n' + allRequestsText;
  }

  static callFrameDataFormatDescription = `Each call frame is presented in the following format:

'id;eventKey;name;duration;selfTime;urlIndex;childRange;[line];[column];[S]'

Key definitions:

* id: A unique numerical identifier for the call frame. Never mention this id in the output to the user.
* eventKey: String that uniquely identifies this event in the flame chart.
* name: A concise string describing the call frame (e.g., 'Evaluate Script', 'render', 'fetchData').
* duration: The total execution time of the call frame, including its children.
* selfTime: The time spent directly within the call frame, excluding its children's execution.
* urlIndex: Index referencing the "All URLs" list. Empty if no specific script URL is associated.
* childRange: Specifies the direct children of this node using their IDs. If empty ('' or 'S' at the end), the node has no children. If a single number (e.g., '4'), the node has one child with that ID. If in the format 'firstId-lastId' (e.g., '4-5'), it indicates a consecutive range of child IDs from 'firstId' to 'lastId', inclusive.
* line: An optional field for a call frame's line number. This is where the function is defined.
* column: An optional field for a call frame's column number. This is where the function is defined.
* S: _Optional_. The letter 'S' terminates the line if that call frame was selected by the user.

Example Call Tree:

1;r-123;main;500;100;0;1;;
2;r-124;update;200;50;;3;0;1;
3;p-49575-15428179-2834-374;animate;150;20;0;4-5;0;1;S
4;p-49575-15428179-3505-1162;calculatePosition;80;80;0;1;;
5;p-49575-15428179-5391-2767;applyStyles;50;50;0;1;;
`;

  /**
   * Network requests format description that is sent to the model as a fact.
   */
  static networkDataFormatDescription = `Network requests are formatted like this:
\`urlIndex;eventKey;queuedTime;requestSentTime;downloadCompleteTime;processingCompleteTime;totalDuration;downloadDuration;mainThreadProcessingDuration;statusCode;mimeType;priority;initialPriority;finalPriority;renderBlocking;protocol;fromServiceWorker;initiators;redirects:[[redirectUrlIndex|startTime|duration]];responseHeaders:[header1Value|header2Value|...]\`

- \`urlIndex\`: Numerical index for the request's URL, referencing the "All URLs" list.
- \`eventKey\`: String that uniquely identifies this request's trace event.
Timings (all in milliseconds, relative to navigation start):
- \`queuedTime\`: When the request was queued.
- \`requestSentTime\`: When the request was sent.
- \`downloadCompleteTime\`: When the download completed.
- \`processingCompleteTime\`: When main thread processing finished.
Durations (all in milliseconds):
- \`totalDuration\`: Total time from the request being queued until its main thread processing completed.
- \`downloadDuration\`: Time spent actively downloading the resource.
- \`mainThreadProcessingDuration\`: Time spent on the main thread after the download completed.
- \`statusCode\`: The HTTP status code of the response (e.g., 200, 404).
- \`mimeType\`: The MIME type of the resource (e.g., "text/html", "application/javascript").
- \`priority\`: The final network request priority (e.g., "VeryHigh", "Low").
- \`initialPriority\`: The initial network request priority.
- \`finalPriority\`: The final network request priority (redundant if \`priority\` is always final, but kept for clarity if \`initialPriority\` and \`priority\` differ).
- \`renderBlocking\`: 't' if the request was render-blocking, 'f' otherwise.
- \`protocol\`: The network protocol used (e.g., "h2", "http/1.1").
- \`fromServiceWorker\`: 't' if the request was served from a service worker, 'f' otherwise.
- \`initiators\`: A list (separated by ,) of URL indices for the initiator chain of this request. Listed in order starting from the root request to the request that directly loaded this one. This represents the network dependencies necessary to load this request. If there is no initiator, this is empty.
- \`redirects\`: A comma-separated list of redirects, enclosed in square brackets. Each redirect is formatted as
\`[redirectUrlIndex|startTime|duration]\`, where: \`redirectUrlIndex\`: Numerical index for the redirect's URL. \`startTime\`: The start time of the redirect in milliseconds, relative to navigation start. \`duration\`: The duration of the redirect in milliseconds.
- \`responseHeaders\`: A list (separated by '|') of values for specific, pre-defined response headers, enclosed in square brackets.
The order of headers corresponds to an internal fixed list. If a header is not present, its value will be empty.
`;

  /**
   * Shared `PromptFact` wrapper for `callFrameDataFormatDescription`, enabling
   * reference-based deduplication across `AiAgent2` callers.
   */
  static readonly callFrameDataFormatFact: PromptFact = {
    title: 'Call frame data format',
    description: PerformanceTraceFormatter.callFrameDataFormatDescription,
  };

  /**
   * Shared `PromptFact` wrapper for `networkDataFormatDescription`, enabling
   * reference-based deduplication across `PerformanceTraceContext` and `SKILLS.performance`.
   */
  static readonly networkDataFormatFact: PromptFact = {
    title: 'Network request data format',
    description: PerformanceTraceFormatter.networkDataFormatDescription,
  };

  /**
   * This is the network request data passed to the Performance agent.
   *
   * The `urlIdToIndex` Map is used to map URLs to numerical indices in order to not need to pass whole url every time it's mentioned.
   * The map content is passed in the response together will all the requests data.
   *
   * See `networkDataFormatDescription` above for specifics.
   */
  #networkRequestCompressedFormat(
      urlIndex: number, request: Trace.Types.Events.SyntheticNetworkRequest,
      urlIdToIndex: Map<string, number>): string {
    const {
      statusCode,
      initialPriority,
      priority,
      fromServiceWorker,
      mimeType,
      responseHeaders,
      syntheticData,
      protocol,
    } = request.args.data;
    const parsedTrace = this.#parsedTrace;

    const navigationForEvent = Trace.Helpers.Trace.getNavigationForTraceEvent(
        request,
        request.args.data.frame,
        parsedTrace.data.Meta.navigationsByFrameId,
    );
    const baseTime = navigationForEvent?.ts ?? parsedTrace.data.Meta.traceBounds.min;
    const queuedTime = micros(request.ts - baseTime);
    const requestSentTime = micros(syntheticData.sendStartTime - baseTime);
    const downloadCompleteTime = micros(syntheticData.finishTime - baseTime);
    const processingCompleteTime = micros(request.ts + request.dur - baseTime);
    const totalDuration = micros(request.dur);
    const downloadDuration = micros(syntheticData.finishTime - syntheticData.downloadStart);
    const mainThreadProcessingDuration = micros(request.ts + request.dur - syntheticData.finishTime);
    const renderBlocking = Trace.Helpers.Network.isSyntheticNetworkRequestEventRenderBlocking(request) ? 't' : 'f';
    const finalPriority = priority;
    const headerValues = responseHeaders
                             ?.map(header => {
                               const value =
                                   NetworkRequestFormatter.allowHeader(header.name) ? header.value : '<redacted>';
                               return `${header.name}: ${value}`;
                             })
                             .join('|');
    const redirects = request.args.data.redirects
                          .map(redirect => {
                            const urlIndex = this.#getOrAssignUrlIndex(urlIdToIndex, redirect.url);
                            const redirectStartTime = micros(redirect.ts - baseTime);
                            const redirectDuration = micros(redirect.dur);
                            return `[${urlIndex}|${redirectStartTime}|${redirectDuration}]`;
                          })
                          .join(',');

    const initiators = this.#getInitiatorChain(parsedTrace, request);
    const initiatorUrlIndices =
        initiators.map(initiator => this.#getOrAssignUrlIndex(urlIdToIndex, initiator.args.data.url));

    const parts = [
      urlIndex,
      this.#eventsSerializer.keyForEvent(request) ?? '',
      queuedTime,
      requestSentTime,
      downloadCompleteTime,
      processingCompleteTime,
      totalDuration,
      downloadDuration,
      mainThreadProcessingDuration,
      statusCode,
      mimeType,
      priority,
      initialPriority,
      finalPriority,
      renderBlocking,
      protocol,
      fromServiceWorker ? 't' : 'f',
      initiatorUrlIndices.join(','),
      `[${redirects}]`,
      `[${headerValues ?? ''}]`,
    ];
    return parts.join(';');
  }

  resolveFunctionCodeAtLocation(url: Platform.DevToolsPath.UrlString, line: number, column: number):
      Promise<SourceMapScopes.FunctionCodeResolver.FunctionCode|null> {
    if (!this.resolveFunctionCode) {
      throw new Error('missing resolveFunctionCode');
    }

    return this.resolveFunctionCode(url, line, column);
  }

  formatFunctionCode(code: SourceMapScopes.FunctionCodeResolver.FunctionCode): string {
    return this.#getFormattedFunctionCodeExplainer() + '\n\n' + this.#formatFunctionCode(code);
  }

  #getFormattedFunctionCodeExplainer(): string {
    return 'The following are markdown block(s) of code that ran in the page, each representing a separate function. <FUNCTION_START> and <FUNCTION_END> marks the exact function declaration, and everything outside that is provided for additional context. Comments at the end of each line indicate the runtime performance cost of that code. Do not show the user the function markers or the additional context.';
  }

  #functionCodeToKey(code: SourceMapScopes.FunctionCodeResolver.FunctionCode): string {
    return code.functionBounds.uiSourceCode.url() + ':' + code.functionBounds.range.toString();
  }

  #hasFormattedFunctionCode(code: SourceMapScopes.FunctionCodeResolver.FunctionCode): boolean {
    return this.#formattedFunctionCodes.has(this.#functionCodeToKey(code));
  }

  #formatFunctionCode(code: SourceMapScopes.FunctionCodeResolver.FunctionCode): string {
    this.#formattedFunctionCodes.add(this.#functionCodeToKey(code));

    const {startLine, startColumn} = code.range;
    const {
      startLine: contextStartLine,
      startColumn: contextStartColumn,
      endLine: contextEndLine,
      endColumn: contextEndColumn,
    } = code.rangeWithContext;
    const name = code.functionBounds.name || '(anonymous)';
    const url = code.functionBounds.uiSourceCode.url();

    const parts = [];
    parts.push(`${name} @ ${url}:${startLine}:${startColumn}. With added context, chunk is from ${contextStartLine}:${
        contextStartColumn} to ${contextEndLine}:${contextEndColumn}`);
    parts.push('```');
    parts.push(code.codeWithContext);
    parts.push('```');

    return parts.join('\n');
  }

  /**
   * Formats only the first line of the function code to save space in summaries.
   * The agent can use this information (url, line, column) to get the whole function source.
   */
  #formatFunctionCodeSummary(code: SourceMapScopes.FunctionCodeResolver.FunctionCode): string {
    this.#formattedFunctionCodes.add(this.#functionCodeToKey(code));

    const {startLine, startColumn} = code.range;
    const name = code.functionBounds.name || '(anonymous)';
    const url = code.functionBounds.uiSourceCode.url();

    const lines = code.code.split('\n');
    const firstLine = lines[0] || '';

    const parts = [];
    parts.push(`${name} @ ${url}:${startLine}:${startColumn}`);
    parts.push('```');
    parts.push(firstLine);
    parts.push('```');

    return parts.join('\n');
  }

  /**
   * Appends the code of each call frame's function, but only if the function was not
   * serialized previously.
   */
  async #serializeRelevantFunctions(callFrames: Protocol.Runtime.CallFrame[]): Promise<string> {
    const resolveFunctionCode = this.resolveFunctionCode;
    if (!resolveFunctionCode) {
      return '';
    }

    const functionCodeStrings = [];
    const functionCodes = await Promise.all(callFrames.map(
        frame =>
            resolveFunctionCode(frame.url as Platform.DevToolsPath.UrlString, frame.lineNumber, frame.columnNumber)));
    for (const code of functionCodes) {
      if (code && !this.#hasFormattedFunctionCode(code)) {
        functionCodeStrings.push(this.#formatFunctionCodeSummary(code));
      }
    }

    if (!functionCodeStrings.length) {
      return '';
    }

    return '\n' + [
      this.#getFormattedFunctionCodeExplainer(),
      functionCodeStrings.length > 1 ? `Here is the first line of ${functionCodeStrings.length} relevant functions:` :
                                       `Here is the first line of a relevant function:`,
      ...functionCodeStrings,
    ].join('\n\n');
  }
}

/**
 * Serializes a trace event to a JSON string for AI consumption,
 * ensuring sensitive data (like headers and raw script source code)
 * is sanitized or redacted.
 */
export function formatEventForAI(event: Trace.Types.Events.Event): string {
  if (Trace.Types.Events.isSyntheticNetworkRequest(event)) {
    return JSON.stringify({
      ...event,
      args: {
        ...event.args,
        data: {
          ...event.args.data,
          responseHeaders: event.args.data.responseHeaders ? sanitizeHeaders(event.args.data.responseHeaders) : null,
        },
      },
    });
  }

  if (Trace.Types.Events.isResourceReceiveResponse(event)) {
    return JSON.stringify({
      ...event,
      args: {
        ...event.args,
        data: {
          ...event.args.data,
          headers: event.args.data.headers ? sanitizeHeaders(event.args.data.headers) : undefined,
        },
      },
    });
  }

  if (Trace.Types.Events.isRundownScriptSource(event)) {
    // Redact sensitive cross-origin script source text.
    const safeData: Omit<Trace.Types.Events.RundownScriptSource['args']['data'], 'sourceText'> = {
      isolate: event.args.data.isolate,
      scriptId: event.args.data.scriptId,
      length: event.args.data.length,
    };
    return JSON.stringify({
      ...event,
      args: {
        ...event.args,
        data: safeData,
      },
    });
  }

  if (Trace.Types.Events.isRundownScriptSourceLarge(event)) {
    // Redact sensitive cross-origin script source text.
    const safeData: Omit<Trace.Types.Events.RundownScriptSourceLarge['args']['data'], 'sourceText'> = {
      isolate: event.args.data.isolate,
      scriptId: event.args.data.scriptId,
      splitIndex: event.args.data.splitIndex,
      splitCount: event.args.data.splitCount,
    };
    return JSON.stringify({
      ...event,
      args: {
        ...event.args,
        data: safeData,
      },
    });
  }

  if (Trace.Types.Events.isScreenshot(event) || Trace.Types.Events.isLegacyScreenshot(event)) {
    return JSON.stringify({
      ...event,
      args: {
        ...event.args,
        snapshot: '<redacted base64 image data>',
      },
    });
  }

  if (Trace.Types.Events.isVideoScreenshot(event)) {
    return JSON.stringify({
      ...event,
      args: {
        ...event.args,
        av1_chunk: '<redacted base64 video data>',
      },
    });
  }

  if (Trace.Types.Events.isLegacySyntheticScreenshot(event)) {
    return JSON.stringify({
      ...event,
      args: {
        ...event.args,
        dataUri: '<redacted base64 image data>',
      },
    });
  }

  return JSON.stringify(event);
}

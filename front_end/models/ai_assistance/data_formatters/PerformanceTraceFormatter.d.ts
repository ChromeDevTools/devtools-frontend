import * as Platform from '../../../core/platform/platform.js';
import * as CrUXManager from '../../crux-manager/crux-manager.js';
import type * as SourceMapScopes from '../../source_map_scopes/source_map_scopes.js';
import * as Trace from '../../trace/trace.js';
import type { PromptFact } from '../agents/AiAgent.js';
import type { AICallTree } from '../performance/AICallTree.js';
import type { AgentFocus } from '../performance/AIContext.js';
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
    output: string;
} | {
    error: string;
};
export declare class PerformanceTraceFormatter {
    #private;
    resolveFunctionCode?: (url: Platform.DevToolsPath.UrlString, line: number, column: number) => Promise<SourceMapScopes.FunctionCodeResolver.FunctionCode | null>;
    constructor(focus: AgentFocus, deviceScope?: CrUXManager.DeviceScope | null, cruxManager?: CrUXManager.CrUXManager);
    serializeEvent(event: Trace.Types.Events.Event): string;
    serializeBounds(bounds: Trace.Types.Timing.TraceWindowMicro): string;
    formatTraceSummary(): string;
    /**
     * Returns true when `formatCriticalRequests()` emits compressed network rows
     * (backed by `NetworkDependencyTree.rootNodes`, the insight's `CriticalRequestNode` tree).
     */
    hasCriticalRequests(): boolean;
    formatCriticalRequests(): Promise<string>;
    formatMainThreadBottomUpSummary(): Promise<string>;
    formatThirdPartySummary(): Promise<string>;
    /**
     * Formats top main-thread long tasks within `bounds` with script attribution.
     */
    formatLongTasks(bounds: Trace.Types.Timing.TraceWindowMicro, options?: {
        navigationId?: string;
        limit?: number;
        minDurationMicros?: number;
    }): string;
    /**
     * Formats top main-thread long tasks across all insight-set main threads in
     * the trace (falling back to full trace bounds when no insight sets exist).
     */
    formatTraceLongTasks(options?: {
        limit?: number;
        minDurationMicros?: number;
    }): string;
    formatLongestTasks(): Promise<string>;
    formatMainThreadTrackSummary(bounds: Trace.Types.Timing.TraceWindowMicro): Promise<string>;
    formatNetworkTrackSummary(bounds: Trace.Types.Timing.TraceWindowMicro): string;
    formatExtensionTrackSummary(bounds: Trace.Types.Timing.TraceWindowMicro, options?: ExtensionTrackSummaryOptions): ExtensionTrackSummaryResult;
    formatCallTree(tree: AICallTree, headerLevel?: number): Promise<string>;
    get emittedCompressedNetworkRequests(): boolean;
    formatNetworkRequests(requests: readonly Trace.Types.Events.SyntheticNetworkRequest[], options?: NetworkRequestFormatOptions): string;
    static callFrameDataFormatDescription: string;
    /**
     * Network requests format description that is sent to the model as a fact.
     */
    static networkDataFormatDescription: string;
    /**
     * Shared `PromptFact` wrapper for `callFrameDataFormatDescription`, enabling
     * reference-based deduplication across `AiAgent2` callers.
     */
    static readonly callFrameDataFormatFact: PromptFact;
    /**
     * Shared `PromptFact` wrapper for `networkDataFormatDescription`, enabling
     * reference-based deduplication across `PerformanceTraceContext` and `SKILLS.performance`.
     */
    static readonly networkDataFormatFact: PromptFact;
    resolveFunctionCodeAtLocation(url: Platform.DevToolsPath.UrlString, line: number, column: number): Promise<SourceMapScopes.FunctionCodeResolver.FunctionCode | null>;
    formatFunctionCode(code: SourceMapScopes.FunctionCodeResolver.FunctionCode): string;
}
/**
 * Serializes a trace event to a JSON string for AI consumption,
 * ensuring sensitive data (like headers and raw script source code)
 * is sanitized or redacted.
 */
export declare function formatEventForAI(event: Trace.Types.Events.Event): string;

import type * as Protocol from '../../../generated/protocol.js';
import * as WebMCP from '../../web_mcp/web_mcp.js';
import { type OriginLockCapability, type OriginLockState, type TargetCapability, type ToolErrorResult } from './Tool.js';
export type WebMcpToolCallStatus = Protocol.WebMCP.InvocationStatus | 'InProgress';
export interface FormattedWebMcpResultFields {
    readonly status: WebMcpToolCallStatus;
    readonly output?: string;
    readonly errorText?: string;
    readonly symbolizedError?: string;
}
/**
 * Truncates a WebMCP call field (input, output, error text, or symbolized error)
 * to the shared per-field character limit.
 */
export declare function truncateWebMcpField(value: string): string;
/**
 * Formats a `WebMCPModel.Result` (or `undefined` when still running) into
 * truncated status, output, error text, and symbolized error fields.
 */
export declare function formatWebMcpResultFields(result: WebMCP.WebMCPModel.Result | undefined): Promise<FormattedWebMcpResultFields>;
/**
 * Validates the conversation's origin lock and collects enabled `WebMCPModel`
 * instances across the active tab's target tree (main frame and subframes).
 *
 * Models are not filtered by origin here because a conversation can be locked
 * to a cross-origin iframe while `context.getTarget()` still returns the
 * top-level page target, and one model can hold frames from multiple origins.
 * Callers must check `isOriginAllowedByLock()` on each tool they read.
 */
export declare function resolveWebMcpModels(context: TargetCapability & OriginLockCapability): Promise<{
    readonly originLock: OriginLockState;
    readonly models: readonly WebMCP.WebMCPModel.WebMCPModel[];
} | ToolErrorResult>;

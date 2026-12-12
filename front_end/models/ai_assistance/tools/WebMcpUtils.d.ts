import * as WebMCP from '../../web_mcp/web_mcp.js';
import { type OriginLockCapability, type OriginLockState, type TargetCapability, type ToolErrorResult } from './Tool.js';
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

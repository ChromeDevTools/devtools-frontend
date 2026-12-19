import * as Host from '../../../core/host/host.js';
import type * as Protocol from '../../../generated/protocol.js';
import { type BaseToolCapability, type DataHandlerResult, type DataTool, type OriginLockCapability, PermissionPrompt, type StepAction, type TargetCapability, ToolName } from './Tool.js';
export interface ListedWebMcpTool {
    readonly toolId: Protocol.WebMCP.ToolId;
    readonly name: string;
    readonly description: string;
    readonly frameId: Protocol.Page.FrameId;
    readonly flags: ReadonlyArray<keyof Protocol.WebMCP.Annotation>;
}
export interface ListWebMcpToolsResult {
    readonly tools: readonly ListedWebMcpTool[];
}
export declare class ListWebMcpToolsTool implements DataTool<Record<string, never>, ListWebMcpToolsResult, BaseToolCapability & TargetCapability & OriginLockCapability> {
    readonly name: ToolName;
    readonly permissionPrompt: PermissionPrompt;
    readonly description: string;
    readonly parameters: Host.AidaClient.FunctionObjectParam<never>;
    displayInfoFromArgs(): {
        title: string;
        action: StepAction;
    };
    /**
     * Lists WebMCP tools registered within the primary page's target tree that
     * match the conversation's established origin lock.
     */
    handler(_args: Record<string, never>, context: BaseToolCapability & TargetCapability & OriginLockCapability): Promise<DataHandlerResult<ListWebMcpToolsResult>>;
}

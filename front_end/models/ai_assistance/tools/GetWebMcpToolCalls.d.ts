import * as Host from '../../../core/host/host.js';
import * as Protocol from '../../../generated/protocol.js';
import { type BaseToolCapability, type DataHandlerResult, type DataTool, type OriginLockCapability, PermissionPrompt, type StepAction, type TargetCapability, type ToolArgs, ToolName } from './Tool.js';
import { type FormattedWebMcpResultFields, type WebMcpToolCallStatus } from './WebMcpUtils.js';
export type { WebMcpToolCallStatus };
export interface GetWebMcpToolCallsArgs extends ToolArgs {
    toolId?: string;
    status?: WebMcpToolCallStatus;
    invocationId?: string;
}
export interface WebMcpToolCallEntry extends FormattedWebMcpResultFields {
    readonly invocationId: string;
    readonly toolId: Protocol.WebMCP.ToolId;
    readonly toolName: string;
    readonly input: string;
}
export interface GetWebMcpToolCallsResult {
    readonly calls: readonly WebMcpToolCallEntry[];
    readonly totalMatchingCalls: number;
}
export declare class GetWebMcpToolCallsTool implements DataTool<GetWebMcpToolCallsArgs, GetWebMcpToolCallsResult, BaseToolCapability & TargetCapability & OriginLockCapability> {
    readonly name: ToolName;
    readonly permissionPrompt: PermissionPrompt;
    readonly description: string;
    readonly parameters: Host.AidaClient.FunctionObjectParam<keyof GetWebMcpToolCallsArgs>;
    displayInfoFromArgs(args?: GetWebMcpToolCallsArgs): {
        title: string;
        action: StepAction;
    };
    /**
     * Lists recorded WebMCP tool calls within the primary page's target tree
     * that match the conversation's origin lock and optional filters, bounded by
     * `MAX_RETURNED_CALLS` and `MAX_FUNCTION_RESULT_BYTE_LENGTH`.
     */
    handler(args: GetWebMcpToolCallsArgs, context: BaseToolCapability & TargetCapability & OriginLockCapability): Promise<DataHandlerResult<GetWebMcpToolCallsResult>>;
}

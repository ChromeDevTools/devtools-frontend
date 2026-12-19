import type { JSONSchema7 } from 'json-schema';
import * as Host from '../../../core/host/host.js';
import type * as Protocol from '../../../generated/protocol.js';
import { type BaseToolCapability, type DataHandlerResult, type DataTool, type OriginLockCapability, PermissionPrompt, type StepAction, type TargetCapability, type ToolArgs, ToolName } from './Tool.js';
export interface GetWebMcpToolDetailsArgs extends ToolArgs {
    toolIds: string[];
}
export interface WebMcpRegistrationLocation {
    readonly url: string;
    readonly lineNumber: number;
    readonly columnNumber?: number;
    readonly functionName?: string;
}
export interface WebMcpToolDetails {
    readonly toolId: Protocol.WebMCP.ToolId;
    readonly name: string;
    readonly description: string;
    readonly frameId: Protocol.Page.FrameId;
    readonly frameUrl?: string;
    readonly flags: ReadonlyArray<keyof Protocol.WebMCP.Annotation>;
    readonly isDeclarative: boolean;
    readonly inputSchema: JSONSchema7;
    readonly outputSchema?: JSONSchema7;
    readonly registrationLocation?: WebMcpRegistrationLocation;
}
export interface GetWebMcpToolDetailsResult {
    readonly tools: readonly WebMcpToolDetails[];
    readonly notFoundToolIds?: readonly string[];
}
export declare class GetWebMcpToolDetailsTool implements DataTool<GetWebMcpToolDetailsArgs, GetWebMcpToolDetailsResult, BaseToolCapability & TargetCapability & OriginLockCapability> {
    readonly name: ToolName;
    readonly permissionPrompt: PermissionPrompt;
    readonly description: string;
    readonly parameters: Host.AidaClient.FunctionObjectParam<keyof GetWebMcpToolDetailsArgs>;
    displayInfoFromArgs(args: GetWebMcpToolDetailsArgs): {
        title: string;
        action: StepAction;
    };
    /**
     * Resolves detailed metadata for the requested WebMCP tool IDs within the
     * primary page's target tree, reporting missing or cross-origin IDs uniformly
     * in `notFoundToolIds`.
     */
    handler(args: GetWebMcpToolDetailsArgs, context: BaseToolCapability & TargetCapability & OriginLockCapability): Promise<DataHandlerResult<GetWebMcpToolDetailsResult>>;
}

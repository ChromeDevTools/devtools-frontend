import * as Host from '../../../core/host/host.js';
import { type BaseToolCapability, type DataHandlerResult, type DataTool, type PerformanceTraceCapability, PermissionPrompt, type StepAction, type ToolArgs, ToolName } from './Tool.js';
export interface GetDetailedCallTreeArgs extends ToolArgs {
    eventKey: string;
}
export declare class GetDetailedCallTreeTool implements DataTool<GetDetailedCallTreeArgs, string, BaseToolCapability & PerformanceTraceCapability> {
    readonly name: ToolName;
    readonly permissionPrompt: PermissionPrompt;
    readonly description: string;
    readonly parameters: Host.AidaClient.FunctionObjectParam<keyof GetDetailedCallTreeArgs>;
    displayInfoFromArgs(params: GetDetailedCallTreeArgs): {
        title: string;
        action: StepAction;
    };
    handler(params: GetDetailedCallTreeArgs, capabilities: BaseToolCapability & PerformanceTraceCapability): Promise<DataHandlerResult<string>>;
}

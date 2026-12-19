import * as Host from '../../../core/host/host.js';
import * as Logs from '../../logs/logs.js';
import { type BaseToolCapability, type DataHandlerResult, type DataTool, type OriginLockCapability, PermissionPrompt, type StepAction, type ToolArgs, ToolName } from './Tool.js';
export interface GetNetworkRequestDetailsArgs extends ToolArgs {
    id: string;
}
/**
 * A tool that retrieves detailed information about a specific network request.
 * The details include the request method, request/response headers, status code, timings, the response body, and the request initiator chain.
 */
export declare class GetNetworkRequestDetailsTool implements DataTool<GetNetworkRequestDetailsArgs, unknown, BaseToolCapability & OriginLockCapability> {
    #private;
    readonly name: ToolName;
    readonly permissionPrompt: PermissionPrompt;
    readonly description: string;
    constructor(networkLog?: Logs.NetworkLog.NetworkLog);
    readonly parameters: Host.AidaClient.FunctionObjectParam<keyof GetNetworkRequestDetailsArgs>;
    displayInfoFromArgs(args: GetNetworkRequestDetailsArgs): {
        title: string;
        action: StepAction;
    };
    /**
     * Handles the request to retrieve details for a network request by its ID.
     * Filters by the conversation's established origin to prevent cross-origin data exposure.
     */
    handler(args: GetNetworkRequestDetailsArgs, context: BaseToolCapability & OriginLockCapability): Promise<DataHandlerResult<unknown>>;
}

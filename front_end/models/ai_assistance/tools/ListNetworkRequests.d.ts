import * as Host from '../../../core/host/host.js';
import * as SDK from '../../../core/sdk/sdk.js';
import * as Logs from '../../logs/logs.js';
import { type BaseToolCapability, type DataHandlerResult, type DataTool, type OriginLockCapability, PermissionPrompt, type ToolArgs, ToolName } from './Tool.js';
export interface ListNetworkRequestsArgs extends ToolArgs {
    resourceTypes?: string[];
}
export type RequestDurationState = {
    type: 'value';
    seconds: number;
} | {
    type: 'pending';
} | {
    type: 'unavailable';
};
/**
 * Classifies a request's duration state, distinguishing in-flight requests (`pending`)
 * from completed or unloaded requests that lack timing data (`unavailable`).
 */
export declare function requestDurationState(request: SDK.NetworkRequest.NetworkRequest): RequestDurationState;
/**
 * A tool that lists network requests recorded by DevTools.
 * Returns a compact semicolon-delimited table (including resource type and HTTP method) of requests
 * initiated by the conversation's established origin, optionally filtered by `resourceTypes`.
 */
export declare class ListNetworkRequestsTool implements DataTool<ListNetworkRequestsArgs, string, BaseToolCapability & OriginLockCapability> {
    #private;
    readonly name: ToolName;
    readonly permissionPrompt: PermissionPrompt;
    readonly description: string;
    constructor(networkLog?: Logs.NetworkLog.NetworkLog);
    readonly parameters: Host.AidaClient.FunctionObjectParam<keyof ListNetworkRequestsArgs>;
    displayInfoFromArgs(args?: ListNetworkRequestsArgs): {
        title: string;
        action: string;
    };
    /**
     * Handles the request to list network requests.
     * Returns a compact semicolon-delimited table (including resource type and HTTP method) of requests
     * initiated by the conversation's established origin, optionally filtered by `resourceTypes`.
     */
    handler(params: ListNetworkRequestsArgs, context: BaseToolCapability & OriginLockCapability): Promise<DataHandlerResult<string>>;
}

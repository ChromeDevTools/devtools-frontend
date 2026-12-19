import * as Host from '../../../core/host/host.js';
import type { FunctionHandlerOptions } from '../agents/AiAgent.js';
import { type BaseToolCapability, type DataHandlerResult, type DataTool, type OriginLockCapability, PermissionPrompt, type ServerLoggingCapability, type StepAction, ToolAnnotation, type ToolArgs, ToolName } from './Tool.js';
export declare const MAX_NUM_CHAR_LENGTH = 10000;
export interface GetStorageValuesArgs extends ToolArgs {
    type: 'localStorage' | 'sessionStorage';
    keys: string[];
    origins: string[];
    storageKey?: string;
}
export interface GetStorageValuesResult {
    storageValuesByOrigin: Record<string, {
        items: Array<{
            storageKey: string;
            values: Record<string, string>;
        }>;
    }>;
}
export declare class GetStorageValuesTool implements DataTool<GetStorageValuesArgs, GetStorageValuesResult, BaseToolCapability & OriginLockCapability & ServerLoggingCapability> {
    readonly name: ToolName;
    readonly permissionPrompt: PermissionPrompt;
    readonly permissionTitle: string;
    readonly displayName: string;
    readonly description: string;
    readonly annotations: ToolAnnotation[];
    readonly parameters: Host.AidaClient.FunctionObjectParam<keyof GetStorageValuesArgs>;
    displayInfoFromArgs(args: GetStorageValuesArgs): {
        title: string;
        action: StepAction;
    };
    handler(args: GetStorageValuesArgs, context: BaseToolCapability & OriginLockCapability & ServerLoggingCapability, options?: FunctionHandlerOptions): Promise<DataHandlerResult<GetStorageValuesResult>>;
}

import * as Host from '../../../core/host/host.js';
import { type BaseToolCapability, type DataHandlerResult, type DataTool, type OriginLockCapability, PermissionPrompt, type StepAction, ToolName } from './Tool.js';
export interface StorageBreakdownEntry {
    storageType: string;
    usage: string;
}
export interface GetStorageBreakdownResult {
    usageBreakdown: StorageBreakdownEntry[];
}
export declare class GetStorageBreakdownTool implements DataTool<Record<string, never>, GetStorageBreakdownResult, BaseToolCapability & OriginLockCapability> {
    readonly name: ToolName;
    readonly permissionPrompt: PermissionPrompt;
    readonly description: string;
    readonly parameters: Host.AidaClient.FunctionObjectParam<never>;
    displayInfoFromArgs(): {
        title: string;
        action: StepAction;
    };
    handler(_args: Record<string, never>, context: BaseToolCapability & OriginLockCapability): Promise<DataHandlerResult<GetStorageBreakdownResult>>;
}

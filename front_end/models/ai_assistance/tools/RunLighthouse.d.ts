import * as Host from '../../../core/host/host.js';
import * as LHModel from '../../lighthouse/lighthouse.js';
import type { LighthouseCategoryArg } from '../data_formatters/LighthouseFormatter.js';
import { type BaseToolCapability, type ContextHandlerResult, type ContextTool, type LighthouseRecordingCapability, type OriginLockCapability, PermissionPrompt, type TargetCapability, type ToolArgs, ToolName } from './Tool.js';
export interface RunLighthouseArgs extends ToolArgs {
    explanation: string;
    categoryId: LighthouseCategoryArg;
    mode?: LHModel.RunTypes.RunMode;
}
/**
 * Runs Lighthouse audits on the inspected page and sets the resulting report as the active conversation context.
 */
export declare class RunLighthouseTool implements ContextTool<RunLighthouseArgs, LHModel.ReporterTypes.ReportJSON, BaseToolCapability & LighthouseRecordingCapability & TargetCapability & OriginLockCapability> {
    readonly name: ToolName;
    readonly permissionPrompt: PermissionPrompt;
    readonly description: string;
    readonly parameters: Host.AidaClient.FunctionObjectParam<keyof RunLighthouseArgs>;
    displayInfoFromArgs(params: RunLighthouseArgs): {
        title: string;
        thought: string;
        action: string;
    };
    handler(params: RunLighthouseArgs, context: BaseToolCapability & LighthouseRecordingCapability & TargetCapability & OriginLockCapability): Promise<ContextHandlerResult<LHModel.ReporterTypes.ReportJSON>>;
}

import * as Host from '../../../core/host/host.js';
import type { AgentFocus } from '../performance/AIContext.js';
import { type BaseToolCapability, type ContextHandlerResult, type ContextTool, type OriginLockCapability, type PerformanceRecordingCapability, PermissionPrompt, type StepAction, type TargetCapability, ToolName } from './Tool.js';
export declare class RecordPerformanceTraceTool implements ContextTool<Record<string, never>, AgentFocus, BaseToolCapability & PerformanceRecordingCapability & TargetCapability & OriginLockCapability> {
    readonly name: ToolName;
    readonly permissionPrompt: PermissionPrompt;
    readonly description: string;
    readonly parameters: Host.AidaClient.FunctionObjectParam<never>;
    displayInfoFromArgs(): {
        title: string;
        action: StepAction;
    };
    handler(_params: Record<string, never>, capabilities: BaseToolCapability & PerformanceRecordingCapability & TargetCapability & OriginLockCapability): Promise<ContextHandlerResult<AgentFocus>>;
}

import * as Host from '../../../core/host/host.js';
import { type BaseToolCapability, type DataHandlerResult, type DataTool, type OriginLockCapability, PermissionPrompt, type StepAction, type TargetCapability, type ToolArgs, ToolName } from './Tool.js';
/**
 * Arguments for getting accessibility details of an element.
 */
export interface GetElementAccessibilityDetailsArgs extends ToolArgs {
    /**
     * The backend node ID of the element to inspect.
     */
    element: number;
    explanation: string;
}
/**
 * A tool that retrieves fine-grained accessibility properties (role, name, ARIA properties, focus state)
 * for a resolved element backend node ID. It also returns a DOM snapshot of the element's subtree.
 */
export declare class GetElementAccessibilityDetailsTool implements DataTool<GetElementAccessibilityDetailsArgs, string, BaseToolCapability & TargetCapability & OriginLockCapability> {
    readonly name: ToolName;
    readonly permissionPrompt: PermissionPrompt;
    readonly description: string;
    readonly parameters: Host.AidaClient.FunctionObjectParam<keyof GetElementAccessibilityDetailsArgs>;
    displayInfoFromArgs(params: GetElementAccessibilityDetailsArgs): {
        title: string;
        thought: string;
        action: StepAction;
    };
    /**
     * Handles the request to retrieve accessibility details.
     *
     * Resolves the element backend node ID, validates its origin against the locked origin,
     * requests the AX subtree via AccessibilityModel, and maps the relevant attributes.
     */
    handler(params: GetElementAccessibilityDetailsArgs, context: BaseToolCapability & TargetCapability & OriginLockCapability): Promise<DataHandlerResult<string>>;
}

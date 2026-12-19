import * as Host from '../../../core/host/host.js';
import { type BaseToolCapability, type DataHandlerResult, type DataTool, type OriginLockCapability, PermissionPrompt, type StepAction, type ToolArgs, ToolName } from './Tool.js';
/**
 * Formats a `ContentDataOrError.error` string (from `UISourceCode#requestContentData()`
 * or `UISourceCode#loadError()`) and appends recovery guidance when Chromium did not
 * cache the resource. Because `UISourceCode#requestContentData()` caches the failed load
 * promise on the instance, retrying the same file ID cannot succeed until the page reloads.
 * Matches `"resource was not cached"` case-insensitively as a substring to catch prefixed
 * payloads such as `"Content unavailable. Resource was not cached"`.
 */
export declare function formatSourceLoadError(error: string): string;
export interface GetSourceContentArgs extends ToolArgs {
    id: number;
    offset?: number;
}
/**
 * A tool that retrieves the contents of a source file by its unique ID.
 * Filters access by origin lock to prevent cross-origin leakage.
 * Long files are returned in parts; `offset` selects which part.
 */
export declare class GetSourceContentTool implements DataTool<GetSourceContentArgs, {
    content: string;
}, BaseToolCapability & OriginLockCapability> {
    readonly name: ToolName;
    readonly permissionPrompt: PermissionPrompt;
    readonly description: string;
    readonly parameters: Host.AidaClient.FunctionObjectParam<keyof GetSourceContentArgs>;
    displayInfoFromArgs(args: GetSourceContentArgs): {
        title: string;
        action: StepAction;
    };
    handler(args: GetSourceContentArgs, context: BaseToolCapability & OriginLockCapability): Promise<DataHandlerResult<{
        content: string;
    }>>;
}

import * as Common from '../core/common/common.js';
import * as Host from '../core/host/host.js';
import * as Root from '../core/root/root.js';
import * as SDK from '../core/sdk/sdk.js';
import type * as Foundation from '../foundation/foundation.js';
import * as AiAssistance from '../models/ai_assistance/ai_assistance.js';
import * as AutofillManager from '../models/autofill_manager/autofill_manager.js';
import * as Badges from '../models/badges/badges.js';
import * as Bindings from '../models/bindings/bindings.js';
import * as Breakpoints from '../models/breakpoints/breakpoints.js';
import * as ChangeTracker from '../models/change_tracker/change_tracker.js';
import * as CommentManager from '../models/comment_manager/comment_manager.js';
import * as CrUXManager from '../models/crux-manager/crux-manager.js';
import * as DevToolsState from '../models/devtools_state/devtools_state.js';
import * as Emulation from '../models/emulation/emulation.js';
import * as IssuesManager from '../models/issues_manager/issues_manager.js';
import * as JavaScriptMetadata from '../models/javascript_metadata/javascript_metadata.js';
import * as LiveMetrics from '../models/live-metrics/live-metrics.js';
import * as Logs from '../models/logs/logs.js';
import * as Persistence from '../models/persistence/persistence.js';
import * as ProjectSettings from '../models/project_settings/project_settings.js';
import * as SourceMapScopes from '../models/source_map_scopes/source_map_scopes.js';
import * as Workspace from '../models/workspace/workspace.js';
import * as WorkspaceDiff from '../models/workspace_diff/workspace_diff.js';
import { createTarget } from './TargetHelpers.js';
export interface CreationOptions extends Partial<Foundation.Universe.CreationOptions> {
    pageResourceLoaderOptions?: {
        loadOverride: ((arg0: string) => Promise<{
            success: boolean;
            content: string | Uint8Array<ArrayBuffer>;
            errorDescription: Host.ResourceLoader.LoadErrorDescription;
        }>) | null;
        maxConcurrentLoads?: number;
    };
}
/**
 * Similar to a `Foundation.Universe` but creates instances lazily as required.
 *
 * IMPORTANT: Do not add any `.instance()` singleton access here. Only add classes
 * that take all their dependencies via constructor (including Settings)!
 *
 * Registered settings can be passed via constructor, but by default `TestUniverse`
 * uses an empty list and will not read the global registered settings (on purpose).
 */
export declare class TestUniverse implements Foundation.Universe.Universe, Disposable {
    #private;
    readonly supportsEmulation = true;
    readonly initAutomaticFilesystem: boolean;
    constructor(options?: CreationOptions);
    get<T>(ctor: Root.DevToolsContext.ConstructorT<T>): T;
    /**
     * A context that resolves, and creates on demand, all instances through this universe. Install it
     * with `Root.DevToolsContext.setGlobalInstance()` so that legacy `Foo.instance()` accessors return
     * this universe's instances. Prefer `setupGlobalTestUniverseHooks()`, which also cleans up.
     */
    get globalContextForTest(): Root.DevToolsContext.WritableDevToolsContext;
    /**
     * Convenience shortcut for `createTarget({targetManager: testUniverse.targetManager})`
     */
    createTarget(options?: Parameters<typeof createTarget>[0]): SDK.Target.Target;
    [Symbol.dispose](): void;
    dispose(): void;
    get aiHistoryStorage(): AiAssistance.AiHistoryStorage.AiHistoryStorage;
    get builtInAi(): AiAssistance.BuiltInAi.BuiltInAi;
    get autofillManager(): AutofillManager.AutofillManager.AutofillManager;
    get automaticFileSystemManager(): Persistence.AutomaticFileSystemManager.AutomaticFileSystemManager;
    get automaticFileSystemWorkspaceBinding(): Persistence.AutomaticFileSystemWorkspaceBinding.AutomaticFileSystemWorkspaceBinding;
    get breakpointManager(): Breakpoints.BreakpointManager.BreakpointManager;
    get cd4aBridge(): CommentManager.CD4ABridge.CD4ABridge;
    get changeTracker(): ChangeTracker.ChangeTracker.ChangeTracker;
    get commentManager(): CommentManager.CommentManager.CommentManager;
    get console(): Common.Console.Console;
    get context(): Root.DevToolsContext.DevToolsContext;
    get cpuThrottlingManager(): SDK.CPUThrottlingManager.CPUThrottlingManager;
    get cruxManager(): CrUXManager.CrUXManager;
    get cssWorkspaceBinding(): Bindings.CSSWorkspaceBinding.CSSWorkspaceBinding;
    get debuggerWorkspaceBinding(): Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding;
    get deviceModeModel(): Emulation.DeviceModeModel.DeviceModeModel;
    get domDebuggerManager(): SDK.DOMDebuggerModel.DOMDebuggerManager;
    get domIssuesManager(): IssuesManager.DOMIssuesManager.DOMIssuesManager;
    get domModelUndoStack(): SDK.DOMModel.DOMModelUndoStack;
    get emulatedDevicesList(): Emulation.EmulatedDevices.EmulatedDevicesList;
    get eventBreakpointsManager(): SDK.EventBreakpointsModel.EventBreakpointsManager;
    get fileManager(): Workspace.FileManager.FileManager;
    get fileSystemWorkspaceBinding(): Persistence.FileSystemWorkspaceBinding.FileSystemWorkspaceBinding;
    get frameManager(): SDK.FrameManager.FrameManager;
    get gdpClient(): Host.GdpClient.GdpClient;
    get hostConfigTracker(): Host.AidaClient.HostConfigTracker;
    get ignoreListManager(): Workspace.IgnoreListManager.IgnoreListManager;
    get isolateManager(): SDK.IsolateManager.IsolateManager;
    get issuesManager(): IssuesManager.IssuesManager.IssuesManager;
    get logManager(): Logs.LogManager.LogManager;
    get isolatedFileSystemManager(): Persistence.IsolatedFileSystemManager.IsolatedFileSystemManager;
    get javaScriptMetadata(): JavaScriptMetadata.JavaScriptMetadata.JavaScriptMetadataImpl;
    get liveMetrics(): LiveMetrics.LiveMetrics;
    get multitargetNetworkManager(): SDK.NetworkManager.MultitargetNetworkManager;
    get networkLog(): Logs.NetworkLog.NetworkLog;
    get networkPersistenceManager(): Persistence.NetworkPersistenceManager.NetworkPersistenceManager;
    get networkProjectManager(): Bindings.NetworkProject.NetworkProjectManager;
    get pageResourceLoader(): SDK.PageResourceLoader.PageResourceLoader;
    get persistence(): Persistence.Persistence.PersistenceImpl;
    get presentationConsoleMessageManager(): Bindings.PresentationConsoleMessageHelper.PresentationConsoleMessageManager;
    get projectSettingsModel(): ProjectSettings.ProjectSettingsModel.ProjectSettingsModel;
    get scopeChainResolver(): SourceMapScopes.ScopeChainResolver.ScopeChainResolver;
    get targetManager(): SDK.TargetManager.TargetManager;
    get userBadges(): Badges.UserBadges;
    get settings(): Common.Settings.Settings;
    get stateManager(): DevToolsState.StateManager.StateManager;
    get workspace(): Workspace.Workspace.WorkspaceImpl;
    get workspaceDiff(): WorkspaceDiff.WorkspaceDiff.WorkspaceDiffImpl;
}

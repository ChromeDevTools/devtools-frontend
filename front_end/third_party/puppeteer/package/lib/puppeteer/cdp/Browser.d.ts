/**
 * @license
 * Copyright 2017 Google Inc.
 * SPDX-License-Identifier: Apache-2.0
 */
import type { ChildProcess } from 'node:child_process';
import type { CreatePageOptions, DebugInfo, ExtensionInstallOptions } from '../api/Browser.js';
import { Browser as BrowserBase, type BrowserCloseCallback, type BrowserContextOptions, type IsPageTargetCallback, type TargetFilterCallback, type ScreenInfo, type AddScreenParams, type WindowBounds, type WindowId, type InstallPWAOptions, type UninstallPWAOptions, type LaunchPWAOptions, type GetPWAStateOptions, type PWAState, type NetworkRestrictions, type InputVisualizationOptions } from '../api/Browser.js';
import type { Extension } from '../api/Extension.js';
import type { Page } from '../api/Page.js';
import type { Logger } from '../common/Debug.js';
import type { DownloadBehavior } from '../common/DownloadBehavior.js';
import type { Viewport } from '../common/Viewport.js';
import { CdpBrowserContext } from './BrowserContext.js';
import type { Connection } from './Connection.js';
import { type CdpTarget } from './Target.js';
import { TargetManager } from './TargetManager.js';
/**
 * @internal
 */
export declare class CdpBrowser extends BrowserBase {
    #private;
    readonly protocol = "cdp";
    static _create(connection: Connection, contextIds: string[], acceptInsecureCerts: boolean, defaultViewport: Viewport | null | undefined, downloadBehavior: DownloadBehavior | undefined, process: ChildProcess | undefined, closeCallback: BrowserCloseCallback | undefined, targetFilterCallback: TargetFilterCallback | undefined, isPageTargetCallback: IsPageTargetCallback | undefined, waitForInitiallyDiscoveredTargets: boolean | undefined, networkEnabled: boolean | undefined, issuesEnabled: boolean | undefined, handleDevToolsAsPage: boolean | undefined, blocklist: string[] | undefined, allowlist: string[] | undefined, logger: Logger): Promise<CdpBrowser>;
    constructor(connection: Connection, contextIds: string[], defaultViewport: Viewport | null | undefined, process: ChildProcess | undefined, closeCallback: BrowserCloseCallback | undefined, targetFilterCallback: TargetFilterCallback | undefined, isPageTargetCallback: IsPageTargetCallback | undefined, waitForInitiallyDiscoveredTargets: boolean | undefined, networkEnabled: boolean | undefined, issuesEnabled: boolean | undefined, handleDevToolsAsPage: boolean | undefined, blocklist: string[] | undefined, allowlist: string[] | undefined, logger: Logger);
    _attach(downloadBehavior: DownloadBehavior | undefined): Promise<void>;
    _detach(): void;
    process(): ChildProcess | null;
    _targetManager(): TargetManager;
    restrictNetwork(conditions?: NetworkRestrictions | null): Promise<void>;
    visualizeInput(options: InputVisualizationOptions | null): Promise<void>;
    /**
     * The input visualization configuration for all pages of the browser. See
     * {@link CdpBrowser.visualizeInput}.
     *
     * @internal
     */
    _inputVisualization(): Required<InputVisualizationOptions>;
    _getIsPageTargetCallback(): IsPageTargetCallback | undefined;
    createBrowserContext(options?: BrowserContextOptions): Promise<CdpBrowserContext>;
    browserContexts(): CdpBrowserContext[];
    defaultBrowserContext(): CdpBrowserContext;
    _disposeContext(contextId?: string): Promise<void>;
    _closeTarget(targetId: string): Promise<void>;
    _loadTarget(targetId: string): Promise<void>;
    wsEndpoint(): string;
    newPage(options?: CreatePageOptions): Promise<Page>;
    _createPageInContext(contextId?: string, options?: CreatePageOptions): Promise<Page>;
    _createDevToolsPage(pageTargetId: string): Promise<Page>;
    _getDevToolsTargetPage(devtoolsTargetId: string): Promise<Page>;
    _hasDevToolsTarget(pageTargetId: string): Promise<string | undefined>;
    installExtension(path: string, options?: ExtensionInstallOptions): Promise<Extension>;
    uninstallExtension(extensionOrId: Extension | string): Promise<void>;
    /**
     * Returns the cached {@link Extension} for the given ID, if known.
     *
     * @internal
     */
    _extension(id: string): Extension | undefined;
    /**
     * Refreshes the extension cache in the background if the given extension
     * is not cached yet. Each ID is attempted at most once, so extensions that
     * `Extensions.getExtensions` does not list (or environments where it fails)
     * do not trigger a request for every new frame.
     *
     * @internal
     */
    _prefetchExtension(id: string): void;
    installPWA(options: InstallPWAOptions): Promise<string>;
    uninstallPWA(options: UninstallPWAOptions): Promise<void>;
    launchPWA(options: LaunchPWAOptions): Promise<Page>;
    getPWAState(options: GetPWAStateOptions): Promise<PWAState>;
    screens(): Promise<ScreenInfo[]>;
    addScreen(params: AddScreenParams): Promise<ScreenInfo>;
    removeScreen(screenId: string): Promise<void>;
    getWindowBounds(windowId: WindowId): Promise<WindowBounds>;
    setWindowBounds(windowId: WindowId, windowBounds: WindowBounds): Promise<void>;
    targets(): CdpTarget[];
    target(): CdpTarget;
    version(): Promise<string>;
    userAgent(): Promise<string>;
    close(): Promise<void>;
    disconnect(): Promise<void>;
    /**
     * @internal
     */
    get _connection(): Connection;
    get connected(): boolean;
    get debugInfo(): DebugInfo;
    isNetworkEnabled(): boolean;
    extensions(): Promise<Map<string, Extension>>;
    isIssuesEnabled(): boolean;
}
//# sourceMappingURL=Browser.d.ts.map
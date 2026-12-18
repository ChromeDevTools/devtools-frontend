/**
 * @license
 * Copyright 2019 Google Inc.
 * SPDX-License-Identifier: Apache-2.0
 */
import type { Protocol } from 'devtools-protocol';
import { type Browser } from '../api/Browser.js';
import { type BrowserContext } from '../api/BrowserContext.js';
import type { CDPSession } from '../api/CDPSession.js';
import { type Page } from '../api/Page.js';
import { Target, TargetType, type LoadTargetOptions } from '../api/Target.js';
import { type Logger } from '../common/Debug.js';
import type { Viewport } from '../common/Viewport.js';
import { Deferred } from '../util/Deferred.js';
import type { CdpCDPSession } from './CdpSession.js';
import { CdpPage } from './Page.js';
import type { TargetManager } from './TargetManager.js';
import { CdpWebWorker } from './WebWorker.js';
/**
 * @internal
 */
export declare enum InitializationStatus {
    SUCCESS = "success",
    ABORTED = "aborted"
}
/**
 * @internal
 */
export declare class CdpTarget extends Target {
    #private;
    _initializedDeferred: Deferred<InitializationStatus, Error>;
    _isClosedDeferred: Deferred<void, Error>;
    _targetId: string;
    _asPagePromise?: Promise<Page>;
    /** @internal */
    pagePromise?: Promise<Page>;
    /**
     * To initialize the target for use, call initialize.
     *
     * @internal
     */
    constructor(targetInfo: Protocol.Target.TargetInfo, session: CdpCDPSession | undefined, browserContext: BrowserContext | undefined, targetManager: TargetManager | undefined, sessionFactory: ((isAutoAttachEmulated: boolean) => Promise<CdpCDPSession>) | undefined, logger: Logger, parentTarget?: CdpTarget);
    page(): Promise<Page | null>;
    asPage(): Promise<Page>;
    _subtype(): string | undefined;
    subtype(): string | undefined;
    isUnloaded(): boolean;
    load(options?: LoadTargetOptions): Promise<Page>;
    parent(): CdpTarget | undefined;
    _session(): CdpCDPSession | undefined;
    _setSession(session: CdpCDPSession): void;
    _addChildTarget(target: CdpTarget): void;
    _removeChildTarget(target: CdpTarget): void;
    _addTabPage(page: CdpPage): void;
    _removeTabPage(page: CdpPage): void;
    /**
     * For a tab target, returns the child target that shows the content of the
     * tab: the child without a subtype. Prerendered children have the
     * `"prerender"` subtype.
     */
    _primaryChildTarget(): CdpTarget | undefined;
    /**
     * If an open page already uses this target as its primary target, sets
     * `pagePromise` to that page. This happens when a prerendered target
     * activates: the page stays the same, but its primary target changes to this
     * target. Chrome detaches the old primary target before it activates the
     * prerendered target, so the old target cannot give its page to this target.
     */
    _adoptExistingPage(): void;
    _childTargets(): ReadonlySet<CdpTarget>;
    protected _sessionFactory(): (isAutoAttachEmulated: boolean) => Promise<CdpCDPSession>;
    createCDPSession(): Promise<CdpCDPSession>;
    url(): string;
    type(): TargetType;
    _targetManager(): TargetManager;
    _getTargetInfo(): Protocol.Target.TargetInfo;
    browser(): Browser;
    browserContext(): BrowserContext;
    opener(): Target | undefined;
    close(): Promise<void>;
    /**
     * Returns the sessions that Puppeteer keeps attached to the target.
     */
    protected _attachedSessions(): Promise<CDPSession[]>;
    /**
     * Whether `close()` is closing the target.
     */
    protected _isClosing(): boolean;
    _targetInfoChanged(targetInfo: Protocol.Target.TargetInfo): void;
    _initialize(): void;
    protected _checkIfInitialized(): void;
}
/**
 * @internal
 */
export declare class PageTarget extends CdpTarget {
    #private;
    constructor(targetInfo: Protocol.Target.TargetInfo, session: CdpCDPSession | undefined, browserContext: BrowserContext, targetManager: TargetManager, sessionFactory: (isAutoAttachEmulated: boolean) => Promise<CdpCDPSession>, defaultViewport: Viewport | null, logger: Logger, parentTarget?: CdpTarget);
    _initialize(): void;
    page(): Promise<Page | null>;
    _checkIfInitialized(): void;
}
/**
 * @internal
 */
export declare class DevToolsTarget extends PageTarget {
}
/**
 * @internal
 */
export declare class WorkerTarget extends CdpTarget {
    #private;
    worker(): Promise<CdpWebWorker | null>;
    protected _attachedSessions(): Promise<CDPSession[]>;
}
/**
 * @internal
 */
export declare class OtherTarget extends CdpTarget {
}
//# sourceMappingURL=Target.d.ts.map
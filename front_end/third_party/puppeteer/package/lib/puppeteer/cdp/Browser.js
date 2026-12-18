/**
 * @license
 * Copyright 2017 Google Inc.
 * SPDX-License-Identifier: Apache-2.0
 */
import { Browser as BrowserBase, } from '../api/Browser.js';
import { CDPSessionEvent } from '../api/CDPSession.js';
import { DEBUG_PREFIXES } from '../common/Debug.js';
import { EventEmitter } from '../common/EventEmitter.js';
import { Deferred } from '../util/Deferred.js';
import { DisposableStack } from '../util/disposable.js';
import { CdpBrowserContext } from './BrowserContext.js';
import { CdpExtension } from './Extension.js';
import { DevToolsTarget, InitializationStatus, OtherTarget, PageTarget, WorkerTarget, } from './Target.js';
import { TargetManager } from './TargetManager.js';
/**
 * @internal
 */
function isDevToolsPageTarget(url) {
    return url.startsWith('devtools://devtools/bundled/devtools_app.html');
}
/**
 * @internal
 */
export class CdpBrowser extends BrowserBase {
    protocol = 'cdp';
    static async _create(connection, contextIds, acceptInsecureCerts, defaultViewport = undefined, downloadBehavior = undefined, process = undefined, closeCallback = undefined, targetFilterCallback = undefined, isPageTargetCallback = undefined, waitForInitiallyDiscoveredTargets = true, networkEnabled = true, issuesEnabled = true, handleDevToolsAsPage = false, blocklist = undefined, allowlist = undefined, logger) {
        const browser = new CdpBrowser(connection, contextIds, defaultViewport, process, closeCallback, targetFilterCallback, isPageTargetCallback, waitForInitiallyDiscoveredTargets, networkEnabled, issuesEnabled, handleDevToolsAsPage, blocklist, allowlist, logger);
        if (acceptInsecureCerts) {
            await connection.send('Security.setIgnoreCertificateErrors', {
                ignore: true,
            });
        }
        await browser._attach(downloadBehavior);
        return browser;
    }
    #defaultViewport;
    #process;
    #connection;
    #closeCallback;
    #targetFilterCallback;
    #isPageTargetCallback;
    #defaultContext;
    #contexts = new Map();
    #networkEnabled = true;
    #issuesEnabled = true;
    #targetManager;
    #handleDevToolsAsPage = false;
    #extensions = new Map();
    // Bumped on install/uninstall to discard stale `Extensions.getExtensions`
    // responses.
    #extensionsGeneration = 0;
    #pendingExtensionsFetch;
    #prefetchedExtensionIds = new Set();
    #version;
    #hasNetworkRestrictions = false;
    #inputVisualization = {
        clicks: false,
    };
    #subscriptions = new DisposableStack();
    constructor(connection, contextIds, defaultViewport = undefined, process = undefined, closeCallback = undefined, targetFilterCallback = undefined, isPageTargetCallback = undefined, waitForInitiallyDiscoveredTargets = true, networkEnabled = true, issuesEnabled = true, handleDevToolsAsPage = false, blocklist = undefined, allowlist = undefined, logger) {
        super(logger);
        this.#networkEnabled = networkEnabled;
        this.#issuesEnabled = issuesEnabled;
        this.#defaultViewport = defaultViewport;
        this.#process = process;
        this.#connection = connection;
        this.#closeCallback = closeCallback || (() => { });
        this.#targetFilterCallback =
            targetFilterCallback ||
                (() => {
                    return true;
                });
        this.#handleDevToolsAsPage = handleDevToolsAsPage;
        this.#setIsPageTargetCallback(isPageTargetCallback);
        this.#hasNetworkRestrictions = Boolean((blocklist && blocklist.length > 0) ||
            (allowlist && allowlist.length > 0));
        connection.rejectEmulateNetworkConditionsCalls =
            this.#hasNetworkRestrictions;
        this.#targetManager = new TargetManager(connection, this.#createTarget, this.#targetFilterCallback, waitForInitiallyDiscoveredTargets, blocklist, allowlist, logger);
        this.#defaultContext = new CdpBrowserContext(this.#connection, this, undefined, logger);
        for (const contextId of contextIds) {
            this.#contexts.set(contextId, new CdpBrowserContext(this.#connection, this, contextId, logger));
        }
    }
    #emitDisconnected = () => {
        this.emit("disconnected" /* BrowserEvent.Disconnected */, undefined);
    };
    async _attach(downloadBehavior) {
        const connectionEmitter = this.#subscriptions.use(new EventEmitter(this.#connection));
        connectionEmitter.on(CDPSessionEvent.Disconnected, this.#emitDisconnected);
        if (downloadBehavior) {
            await this.#defaultContext.setDownloadBehavior(downloadBehavior);
        }
        const targetManagerEmitter = this.#subscriptions.use(new EventEmitter(this.#targetManager));
        targetManagerEmitter.on("targetAvailable" /* TargetManagerEvent.TargetAvailable */, this.#onAttachedToTarget);
        targetManagerEmitter.on("targetGone" /* TargetManagerEvent.TargetGone */, this.#onDetachedFromTarget);
        targetManagerEmitter.on("targetChanged" /* TargetManagerEvent.TargetChanged */, this.#onTargetChanged);
        targetManagerEmitter.on("targetDiscovered" /* TargetManagerEvent.TargetDiscovered */, this.#onTargetDiscovered);
        await this.#targetManager.initialize();
    }
    _detach() {
        this.#subscriptions.dispose();
    }
    process() {
        return this.#process ?? null;
    }
    _targetManager() {
        return this.#targetManager;
    }
    async restrictNetwork(conditions) {
        await this.#targetManager.setNetworkConditions(conditions);
        // Only update the state once the target manager has accepted the new
        // conditions so that failures (e.g. invalid URL patterns) do not leave
        // the browser and connection out of sync with the target manager.
        this.#hasNetworkRestrictions = Boolean((conditions?.blocklist && conditions.blocklist.length > 0) ||
            (conditions?.allowlist && conditions.allowlist.length > 0));
        this.#connection.rejectEmulateNetworkConditionsCalls =
            this.#hasNetworkRestrictions;
    }
    async visualizeInput(options) {
        this.#inputVisualization = { clicks: options?.clicks ?? false };
        const pages = await this.pages();
        await Promise.all(pages.map(page => {
            return page.visualizeInput(options);
        }));
    }
    /**
     * The input visualization configuration for all pages of the browser. See
     * {@link CdpBrowser.visualizeInput}.
     *
     * @internal
     */
    _inputVisualization() {
        return this.#inputVisualization;
    }
    #setIsPageTargetCallback(isPageTargetCallback) {
        this.#isPageTargetCallback =
            isPageTargetCallback ||
                ((target) => {
                    return (target.type() === 'page' ||
                        target.type() === 'background_page' ||
                        target.type() === 'webview' ||
                        (this.#handleDevToolsAsPage &&
                            target.type() === 'other' &&
                            isDevToolsPageTarget(target.url())));
                });
    }
    _getIsPageTargetCallback() {
        return this.#isPageTargetCallback;
    }
    async createBrowserContext(options = {}) {
        const { proxyServer, proxyBypassList, downloadBehavior } = options;
        const { browserContextId } = await this.#connection.send('Target.createBrowserContext', {
            proxyServer,
            proxyBypassList: proxyBypassList && proxyBypassList.join(','),
        });
        const context = new CdpBrowserContext(this.#connection, this, browserContextId, this.logger);
        if (downloadBehavior) {
            await context.setDownloadBehavior(downloadBehavior);
        }
        this.#contexts.set(browserContextId, context);
        return context;
    }
    browserContexts() {
        return [this.#defaultContext, ...Array.from(this.#contexts.values())];
    }
    defaultBrowserContext() {
        return this.#defaultContext;
    }
    async _disposeContext(contextId) {
        if (!contextId) {
            return;
        }
        await this.#connection.send('Target.disposeBrowserContext', {
            browserContextId: contextId,
        });
        this.#contexts.delete(contextId);
    }
    async _closeTarget(targetId) {
        const { success } = await this.#connection.send('Target.closeTarget', {
            targetId,
        });
        // chrome-headless-shell does not throw for a target that it cannot close.
        if (success === false) {
            throw new Error('The target does not support closing');
        }
    }
    async _loadTarget(targetId) {
        // TODO: remove @ts-expect-error once devtools-protocol includes
        // Target.loadTarget.
        // @ts-expect-error Target.loadTarget is not in devtools-protocol yet.
        await this.#connection.send('Target.loadTarget', {
            targetId,
        });
    }
    #createTarget = (targetInfo, session, parentSession) => {
        const { browserContextId } = targetInfo;
        const context = browserContextId && this.#contexts.has(browserContextId)
            ? this.#contexts.get(browserContextId)
            : this.#defaultContext;
        if (!context) {
            throw new Error('Missing browser context');
        }
        const createSession = (isAutoAttachEmulated) => {
            return this.#connection._createSession(targetInfo, isAutoAttachEmulated);
        };
        const parentTarget = parentSession?.target();
        const otherTarget = new OtherTarget(targetInfo, session, context, this.#targetManager, createSession, this.logger, parentTarget);
        // A tab target is never a page target, even if its URL is a DevTools URL
        // or the isPageTarget callback accepts it. CdpTarget.page() returns the
        // page of the tab.
        if (targetInfo.type === 'tab') {
            return otherTarget;
        }
        if (targetInfo.url && isDevToolsPageTarget(targetInfo.url)) {
            return new DevToolsTarget(targetInfo, session, context, this.#targetManager, createSession, this.#defaultViewport ?? null, this.logger, parentTarget);
        }
        if (this.#isPageTargetCallback(otherTarget)) {
            return new PageTarget(targetInfo, session, context, this.#targetManager, createSession, this.#defaultViewport ?? null, this.logger, parentTarget);
        }
        if (targetInfo.type === 'service_worker' ||
            targetInfo.type === 'shared_worker') {
            return new WorkerTarget(targetInfo, session, context, this.#targetManager, createSession, this.logger, parentTarget);
        }
        return otherTarget;
    };
    #onAttachedToTarget = async (target) => {
        if ((await target._initializedDeferred.valueOrThrow()) ===
            InitializationStatus.SUCCESS) {
            this.emit("targetcreated" /* BrowserEvent.TargetCreated */, target);
            target.browserContext().emit("targetcreated" /* BrowserContextEvent.TargetCreated */, target);
        }
    };
    #onDetachedFromTarget = async (target) => {
        target._initializedDeferred.resolve(InitializationStatus.ABORTED);
        target._isClosedDeferred.resolve();
        if ((await target._initializedDeferred.valueOrThrow()) ===
            InitializationStatus.SUCCESS) {
            this.emit("targetdestroyed" /* BrowserEvent.TargetDestroyed */, target);
            target.browserContext().emit("targetdestroyed" /* BrowserContextEvent.TargetDestroyed */, target);
        }
    };
    #onTargetChanged = ({ target }) => {
        this.emit("targetchanged" /* BrowserEvent.TargetChanged */, target);
        target.browserContext().emit("targetchanged" /* BrowserContextEvent.TargetChanged */, target);
    };
    #onTargetDiscovered = (targetInfo) => {
        this.emit("targetdiscovered" /* BrowserEvent.TargetDiscovered */, targetInfo);
    };
    wsEndpoint() {
        return this.#connection.url();
    }
    async newPage(options) {
        return await this.#defaultContext.newPage(options);
    }
    async _createPageInContext(contextId, options) {
        const hasTargets = this.targets().filter(t => {
            return t.browserContext().id === contextId;
        }).length > 0;
        const windowBounds = options?.type === 'window' ? options.windowBounds : undefined;
        const { targetId } = await this.#connection.send('Target.createTarget', {
            url: 'about:blank',
            browserContextId: contextId || undefined,
            left: windowBounds?.left,
            top: windowBounds?.top,
            width: windowBounds?.width,
            height: windowBounds?.height,
            windowState: windowBounds?.windowState,
            // Works around crbug.com/454825274.
            newWindow: hasTargets && options?.type === 'window' ? true : undefined,
            background: options?.background,
        });
        const target = (await this.waitForTarget(t => {
            return t._targetId === targetId;
        }));
        if (!target) {
            throw new Error(`Missing target for page (id = ${targetId})`);
        }
        const initialized = (await target._initializedDeferred.valueOrThrow()) ===
            InitializationStatus.SUCCESS;
        if (!initialized) {
            throw new Error(`Failed to create target for page (id = ${targetId})`);
        }
        const page = await target.page();
        if (!page) {
            throw new Error(`Failed to create a page for context (id = ${contextId})`);
        }
        return page;
    }
    async _createDevToolsPage(pageTargetId) {
        const openDevToolsResponse = await this.#connection.send('Target.openDevTools', {
            targetId: pageTargetId,
        });
        return await this._getDevToolsTargetPage(openDevToolsResponse.targetId);
    }
    async _getDevToolsTargetPage(devtoolsTargetId) {
        const target = (await this.waitForTarget(t => {
            return t._targetId === devtoolsTargetId;
        }));
        if (!target) {
            throw new Error(`Missing target for DevTools page (id = ${devtoolsTargetId})`);
        }
        const initialized = (await target._initializedDeferred.valueOrThrow()) ===
            InitializationStatus.SUCCESS;
        if (!initialized) {
            throw new Error(`Failed to create target for DevTools page (id = ${devtoolsTargetId})`);
        }
        const page = await target.page();
        if (!page) {
            throw new Error(`Failed to create a DevTools Page for target (id = ${devtoolsTargetId})`);
        }
        return page;
    }
    async _hasDevToolsTarget(pageTargetId) {
        const response = await this.#connection.send('Target.getDevToolsTarget', {
            targetId: pageTargetId,
        });
        return response.targetId;
    }
    async installExtension(path, options) {
        const existingTargetIds = new Set(this._targetManager().getDiscoveredTargetInfos().keys());
        const { id } = await this.#connection.send('Extensions.loadUnpacked', {
            path,
            enableInIncognito: options?.enabledInIncognito ?? false,
        });
        // Invalidate fetches that started before the install completed and drop
        // any stale instance (e.g. on re-install) so that the refresh below
        // creates a fresh one with up-to-date metadata.
        this.#extensionsGeneration++;
        this.#extensions.delete(id);
        await this.#destroyExtensionServiceWorkerTargets(id, existingTargetIds);
        const extension = (await this.#refreshExtensions()).get(id);
        if (!extension) {
            throw new Error(`Extension ${id} not found after installation`);
        }
        return extension;
    }
    async uninstallExtension(extensionOrId) {
        const id = typeof extensionOrId === 'string' ? extensionOrId : extensionOrId.id;
        await this.#connection.send('Extensions.uninstall', { id });
        // Invalidate fetches that started before the uninstall completed so they
        // cannot re-insert the extension.
        this.#extensionsGeneration++;
        this.#extensions.delete(id);
        // Allow prefetching again if the extension is re-installed outside
        // Puppeteer.
        this.#prefetchedExtensionIds.delete(id);
        await this.#destroyExtensionServiceWorkerTargets(id);
    }
    /**
     * Returns the cached {@link Extension} for the given ID, if known.
     *
     * @internal
     */
    _extension(id) {
        return this.#extensions.get(id);
    }
    /**
     * Refreshes the extension cache in the background if the given extension
     * is not cached yet. Each ID is attempted at most once, so extensions that
     * `Extensions.getExtensions` does not list (or environments where it fails)
     * do not trigger a request for every new frame.
     *
     * @internal
     */
    _prefetchExtension(id) {
        if (this.#extensions.has(id) || this.#prefetchedExtensionIds.has(id)) {
            return;
        }
        this.#prefetchedExtensionIds.add(id);
        this.#refreshExtensions().catch(error => {
            this.logger?.(DEBUG_PREFIXES.error)?.(error);
        });
    }
    async #destroyExtensionServiceWorkerTargets(id, existingTargetIds) {
        // Currently sending Extensions.loadUnpacked (when re-installing an
        // existing extension) or Extensions.uninstall does not trigger the
        // Target.targetDestroyed event for replaced/uninstalled service workers.
        // This causes flakiness in extension tests and leaves stale targets in
        // browser.targets().
        // TODO(nroscino): Remove this once the event is correctly emitted.
        const targetDestroyedPromises = [];
        for (const [targetId, targetInfo] of this._targetManager()
            .getDiscoveredTargetInfos()
            .entries()) {
            if ((!existingTargetIds || existingTargetIds.has(targetId)) &&
                targetInfo.url.includes(id) &&
                targetInfo.type === 'service_worker') {
                this._targetManager().addToIgnoreTarget(targetId);
                targetDestroyedPromises.push(new Promise(resolve => {
                    return setTimeout(() => {
                        this.#connection.emit('Target.targetDestroyed', {
                            targetId: targetId,
                        });
                        resolve(null);
                    }, 0);
                }));
            }
        }
        await Promise.all(targetDestroyedPromises);
    }
    async installPWA(options) {
        if (this.#hasNetworkRestrictions) {
            throw new Error('PWA APIs are not supported when network restrictions are configured.');
        }
        await this.#connection.send('PWA.install', {
            manifestId: options.manifestId,
            installUrlOrBundleUrl: options.installUrlOrBundleUrl,
        });
        if (options.displayMode) {
            await this.#connection.send('PWA.changeAppUserSettings', {
                manifestId: options.manifestId,
                displayMode: options.displayMode,
            });
        }
        return options.manifestId;
    }
    async uninstallPWA(options) {
        if (this.#hasNetworkRestrictions) {
            throw new Error('PWA APIs are not supported when network restrictions are configured.');
        }
        await this.#connection.send('PWA.uninstall', {
            manifestId: options.manifestId,
        });
    }
    async launchPWA(options) {
        if (this.#hasNetworkRestrictions) {
            throw new Error('PWA APIs are not supported when network restrictions are configured.');
        }
        // `PWA.launch` resolves with the id of the launched *tab* target (see the
        // CDP `PWA.LaunchResponse` docs). The page target of the tab can attach
        // after the tab target, so wait for the page target directly.
        const { targetId: tabTargetId } = await this.#connection.send('PWA.launch', {
            manifestId: options.manifestId,
            url: options.url,
        });
        const target = (await this.waitForTarget(candidate => {
            const tab = this.#targetManager.getAvailableTargets().get(tabTargetId);
            if (tab?.type() !== 'tab') {
                return false;
            }
            for (const child of tab._childTargets()) {
                if (child === candidate) {
                    return true;
                }
            }
            return false;
        }, { timeout: options.timeout }));
        const page = await target.page();
        if (!page) {
            throw new Error(`Failed to create a page for the launched PWA (manifestId = ${options.manifestId})`);
        }
        return page;
    }
    async getPWAState(options) {
        if (this.#hasNetworkRestrictions) {
            throw new Error('PWA APIs are not supported when network restrictions are configured.');
        }
        const { badgeCount, fileHandlers } = await this.#connection.send('PWA.getOsAppState', { manifestId: options.manifestId });
        return { badgeCount, fileHandlers };
    }
    async screens() {
        const { screenInfos } = await this.#connection.send('Emulation.getScreenInfos');
        return screenInfos;
    }
    async addScreen(params) {
        const { screenInfo } = await this.#connection.send('Emulation.addScreen', params);
        return screenInfo;
    }
    async removeScreen(screenId) {
        return await this.#connection.send('Emulation.removeScreen', { screenId });
    }
    async getWindowBounds(windowId) {
        const { bounds } = await this.#connection.send('Browser.getWindowBounds', {
            windowId: Number(windowId),
        });
        return bounds;
    }
    async setWindowBounds(windowId, windowBounds) {
        await this.#connection.send('Browser.setWindowBounds', {
            windowId: Number(windowId),
            bounds: windowBounds,
        });
    }
    targets() {
        return Array.from(this.#targetManager.getAvailableTargets().values()).filter(target => {
            return (target._initializedDeferred.value() === InitializationStatus.SUCCESS);
        });
    }
    target() {
        const browserTarget = this.targets().find(target => {
            return target.type() === 'browser';
        });
        if (!browserTarget) {
            throw new Error('Browser target is not found');
        }
        return browserTarget;
    }
    async version() {
        const version = await this.#getVersion();
        return version.product;
    }
    async userAgent() {
        const version = await this.#getVersion();
        return version.userAgent;
    }
    async close() {
        try {
            await this.#closeCallback.call(null);
        }
        catch (error) {
            // Fail silently.
            this.logger?.(DEBUG_PREFIXES.error)?.(error);
        }
        finally {
            await this.disconnect();
        }
    }
    disconnect() {
        this.#targetManager.dispose();
        this.#connection.dispose();
        this._detach();
        return Promise.resolve();
    }
    /**
     * @internal
     */
    get _connection() {
        return this.#connection;
    }
    get connected() {
        return !this.#connection._closed;
    }
    async #getVersion() {
        if (!this.#version) {
            this.#version = Deferred.create();
            try {
                this.#version.resolve(await this.#connection.send('Browser.getVersion'));
            }
            catch (error) {
                this.#version.reject(error);
            }
        }
        return await this.#version.valueOrThrow();
    }
    get debugInfo() {
        return {
            pendingProtocolErrors: this.#connection.getPendingProtocolErrors(),
        };
    }
    isNetworkEnabled() {
        return this.#networkEnabled;
    }
    async extensions() {
        // Return a copy so callers cannot mutate the internal cache.
        return new Map(await this.#refreshExtensions());
    }
    /**
     * Fetches the installed extensions and updates the cache. Concurrent calls
     * share one in-flight request unless an install/uninstall happened since
     * it started.
     */
    #refreshExtensions() {
        const pending = this.#pendingExtensionsFetch;
        if (pending && pending.generation === this.#extensionsGeneration) {
            return pending.promise;
        }
        const generation = this.#extensionsGeneration;
        const promise = this.#fetchExtensions(generation).finally(() => {
            if (this.#pendingExtensionsFetch?.promise === promise) {
                this.#pendingExtensionsFetch = undefined;
            }
        });
        this.#pendingExtensionsFetch = { generation, promise };
        return promise;
    }
    async #fetchExtensions(generation) {
        const response = await this.#connection.send('Extensions.getExtensions');
        if (generation !== this.#extensionsGeneration) {
            // An install/uninstall completed while this request was in flight, so
            // the response may be stale. Fetch again instead of overwriting the
            // cache with it.
            return await this.#refreshExtensions();
        }
        const extensionsMap = new Map();
        for (const currExtension of response.extensions) {
            if (this.#extensions.has(currExtension.id)) {
                extensionsMap.set(currExtension.id, this.#extensions.get(currExtension.id));
            }
            else {
                const newExtension = new CdpExtension(currExtension.id, currExtension.version, currExtension.name, currExtension.path, currExtension.enabled, this, this.logger);
                extensionsMap.set(currExtension.id, newExtension);
            }
        }
        this.#extensions = extensionsMap;
        return this.#extensions;
    }
    isIssuesEnabled() {
        return this.#issuesEnabled;
    }
}
//# sourceMappingURL=Browser.js.map
/**
 * @license
 * Copyright 2017 Google Inc.
 * SPDX-License-Identifier: Apache-2.0
 */
import { accessSync, constants, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Browser as InstalledBrowser, CDP_WEBSOCKET_ENDPOINT_REGEX, launch, TimeoutError as BrowsersTimeoutError, WEBDRIVER_BIDI_WEBSOCKET_ENDPOINT_REGEX, computeExecutablePath, } from '@puppeteer/browsers';
import { firstValueFrom, from, mergeMap, race, timer, } from '../../third_party/rxjs/rxjs.js';
import { CdpBrowser } from '../cdp/Browser.js';
import { Connection } from '../cdp/Connection.js';
import { DEBUG_PREFIXES } from '../common/Debug.js';
import { TimeoutError, UnsupportedOperation } from '../common/Errors.js';
import { assertSupportedUrlRestrictions, DEFAULT_VIEWPORT, } from '../common/util.js';
import { createIncrementalIdGenerator, } from '../util/incremental-id-generator.js';
import { NodeWebSocketTransport as WebSocketTransport } from './NodeWebSocketTransport.js';
import { PipeTransport } from './PipeTransport.js';
/**
 * Whether the profile directory exists and the current process can write to it.
 * A missing directory counts as writable: the browser creates it on launch.
 *
 * @internal
 */
function isWritableDirectory(directory) {
    try {
        accessSync(directory, constants.W_OK);
        return true;
    }
    catch {
        return !existsSync(directory);
    }
}
/**
 * @internal
 */
export function getBrowserTypeDisplayName(browserType) {
    switch (browserType) {
        case InstalledBrowser.FIREFOX:
        case InstalledBrowser.CHROME:
            return browserType.charAt(0).toUpperCase() + browserType.slice(1);
        default:
            return browserType;
    }
}
/**
 * Describes a launcher - a class that is able to create and launch a browser instance.
 *
 * @public
 */
export class BrowserLauncher {
    #browser;
    #logger;
    /**
     * @internal
     */
    /**
     * @internal
     */
    puppeteer;
    /**
     * @internal
     */
    constructor(puppeteer, browser, logger) {
        this.puppeteer = puppeteer;
        this.#browser = browser;
        this.#logger = logger;
    }
    /**
     * @internal
     */
    get logger() {
        return this.#logger;
    }
    get browser() {
        return this.#browser;
    }
    async launch(options = {}) {
        options.logger ??= this.#logger;
        const { dumpio = false, enableExtensions = false, extensionsEnabledInIncognito = [], env = process.env, handleSIGINT = true, handleSIGTERM = true, handleSIGHUP = true, acceptInsecureCerts = false, networkEnabled = true, issuesEnabled = true, defaultViewport = DEFAULT_VIEWPORT, downloadBehavior, slowMo = 0, timeout = 30000, waitForInitialPage = true, protocolTimeout, handleDevToolsAsPage, idGenerator = createIncrementalIdGenerator(), blocklist, allowlist, devtools = false, headless = !devtools, } = options;
        let { protocol } = options;
        // Default to 'webDriverBiDi' for Firefox.
        if (this.#browser === 'firefox' && protocol === undefined) {
            protocol = 'webDriverBiDi';
        }
        assertSupportedUrlRestrictions({
            allowlist,
            blocklist,
            protocol,
        });
        if (protocol === 'webDriverBiDi' && options.targetFilter) {
            throw new UnsupportedOperation('targetFilter is not supported with the WebDriver BiDi protocol');
        }
        if (this.#browser === 'firefox' && protocol === 'cdp') {
            throw new Error('Connecting to Firefox using CDP is no longer supported');
        }
        const launchArgs = await this.computeLaunchArguments({
            ...options,
            protocol,
        });
        if (!existsSync(launchArgs.executablePath)) {
            if (launchArgs.isTempUserDataDir) {
                await this.cleanUserDataDir(launchArgs.userDataDir, {
                    isTemp: true,
                });
            }
            throw new Error(`Browser was not found at the configured executablePath (${launchArgs.executablePath})`);
        }
        const usePipe = launchArgs.args.includes('--remote-debugging-pipe');
        const onProcessExit = async () => {
            try {
                await this.cleanUserDataDir(launchArgs.userDataDir, {
                    isTemp: launchArgs.isTempUserDataDir,
                });
            }
            finally {
                removeTempUserDataDirOnExit?.();
            }
        };
        if (this.#browser === 'firefox' &&
            protocol === 'webDriverBiDi' &&
            usePipe) {
            await this.cleanUserDataDir(launchArgs.userDataDir, {
                isTemp: launchArgs.isTempUserDataDir,
            });
            throw new Error('Pipe connections are not supported with Firefox and WebDriver BiDi');
        }
        let removeTempUserDataDirOnExit;
        let browserProcess;
        try {
            browserProcess = launch({
                executablePath: launchArgs.executablePath,
                args: launchArgs.args,
                handleSIGHUP,
                handleSIGTERM,
                handleSIGINT,
                dumpio,
                env,
                pipe: usePipe,
                windowsHide: headless !== false,
                onExit: onProcessExit,
                signal: options.signal,
                logger: options.logger,
            });
            // Register after @puppeteer/browsers has installed its process-exit
            // dispatcher. That dispatcher kills the browser before this synchronous
            // fallback removes the profile directory.
            removeTempUserDataDirOnExit = launchArgs.isTempUserDataDir
                ? registerProcessExitCleanup(launchArgs.userDataDir, this.#logger)
                : undefined;
        }
        catch (error) {
            removeTempUserDataDirOnExit?.();
            await this.cleanUserDataDir(launchArgs.userDataDir, {
                isTemp: launchArgs.isTempUserDataDir,
            });
            throw error;
        }
        let browser;
        let cdpConnection;
        let closing = false;
        const browserCloseCallback = async () => {
            if (closing) {
                return;
            }
            closing = true;
            await this.closeBrowser(browserProcess, cdpConnection);
        };
        try {
            if (this.#browser === 'firefox') {
                browser = await this.createBiDiBrowser(browserProcess, browserCloseCallback, {
                    timeout,
                    protocolTimeout,
                    slowMo,
                    defaultViewport,
                    downloadBehavior,
                    acceptInsecureCerts,
                    networkEnabled,
                    idGenerator,
                    logger: options.logger,
                    wsOptions: options.wsOptions,
                });
            }
            else {
                if (usePipe) {
                    cdpConnection = await this.createCdpPipeConnection(browserProcess, {
                        timeout,
                        protocolTimeout,
                        slowMo,
                        idGenerator,
                        logger: options.logger,
                    });
                }
                else {
                    cdpConnection = await this.createCdpSocketConnection(browserProcess, {
                        timeout,
                        protocolTimeout,
                        slowMo,
                        idGenerator,
                        logger: options.logger,
                        wsOptions: options.wsOptions,
                    });
                }
                if (protocol === 'webDriverBiDi') {
                    browser = await this.createBiDiOverCdpBrowser(browserProcess, cdpConnection, browserCloseCallback, {
                        defaultViewport,
                        downloadBehavior,
                        acceptInsecureCerts,
                        networkEnabled,
                        issuesEnabled,
                        logger: options.logger,
                    });
                }
                else {
                    browser = await CdpBrowser._create(cdpConnection, [], acceptInsecureCerts, defaultViewport, downloadBehavior, browserProcess.nodeProcess, browserCloseCallback, options.targetFilter, undefined, undefined, networkEnabled, issuesEnabled, handleDevToolsAsPage, blocklist, allowlist, options.logger);
                }
            }
        }
        catch (error) {
            void browserCloseCallback();
            const logs = browserProcess.getRecentLogs().join('\n');
            if (logs.includes('Failed to create a ProcessSingleton for your profile directory') ||
                // On Windows we will not get logs due to the singleton process handover. See
                // https://source.chromium.org/chromium/chromium/src/+/main:chrome/browser/process_singleton_win.cc;l=46;drc=fc7952f0422b5073515a205a04ec9c3a1ae81658
                (process.platform === 'win32' &&
                    existsSync(join(launchArgs.userDataDir, 'lockfile')))) {
                // The browser reports the same ProcessSingleton failure whether another
                // instance holds the lock or it simply cannot write to the profile
                // directory, so check for the latter before blaming a running browser.
                if (!isWritableDirectory(launchArgs.userDataDir)) {
                    throw new Error(`The browser cannot write to ${launchArgs.userDataDir}. Make the \`userDataDir\` writable or use a different one.`);
                }
                throw new Error(`The browser is already running for ${launchArgs.userDataDir}. Use a different \`userDataDir\` or stop the running browser first.`);
            }
            if (logs.includes('Missing X server') && options.headless === false) {
                throw new Error(`Missing X server to start the headful browser. Either set headless to true or use xvfb-run to run your Puppeteer script.`);
            }
            if (error instanceof BrowsersTimeoutError) {
                throw new TimeoutError(error.message);
            }
            throw error;
        }
        if (Array.isArray(enableExtensions)) {
            try {
                await Promise.all(enableExtensions.map(path => {
                    return browser.installExtension(path, {
                        enabledInIncognito: extensionsEnabledInIncognito.includes(path),
                    });
                }));
            }
            catch (error) {
                await browser.close();
                throw error;
            }
        }
        if (waitForInitialPage) {
            await this.waitForPageTarget(browser, timeout);
        }
        return browser;
    }
    /**
     * @internal
     */
    async closeBrowser(browserProcess, cdpConnection) {
        if (cdpConnection) {
            // Attempt to close the browser gracefully
            try {
                await cdpConnection.closeBrowser();
            }
            catch (error) {
                this.#logger?.(DEBUG_PREFIXES.error)?.(error);
                await browserProcess.close();
                return;
            }
        }
        // Wait for a possible graceful shutdown. The browser can accept the
        // close command and then not exit (e.g. on Windows). Kill the browser
        // process after a timeout so that the close does not wait forever.
        await firstValueFrom(race(from(browserProcess.hasClosed()), timer(5000).pipe(mergeMap(() => {
            return from(browserProcess.close());
        }))));
    }
    /**
     * @internal
     */
    async waitForPageTarget(browser, timeout) {
        try {
            await browser.waitForTarget(t => {
                return t.type() === 'page';
            }, { timeout });
        }
        catch (error) {
            await browser.close();
            throw error;
        }
    }
    /**
     * @internal
     */
    async createCdpSocketConnection(browserProcess, opts) {
        const browserWSEndpoint = await browserProcess.waitForLineOutput(CDP_WEBSOCKET_ENDPOINT_REGEX, opts.timeout);
        const transport = await WebSocketTransport.create(browserWSEndpoint, undefined, opts.logger, opts.wsOptions);
        return new Connection(browserWSEndpoint, transport, opts.slowMo, opts.protocolTimeout, 
        /* rawErrors */ false, opts.idGenerator, opts.logger);
    }
    /**
     * @internal
     */
    async createCdpPipeConnection(browserProcess, opts) {
        // stdio was assigned during start(), and the 'pipe' option there adds the
        // 4th and 5th items to stdio array
        const { 3: pipeWrite, 4: pipeRead } = browserProcess.nodeProcess.stdio;
        const transport = new PipeTransport(pipeWrite, pipeRead, opts.logger);
        return new Connection('', transport, opts.slowMo, opts.protocolTimeout, 
        /* rawErrors */ false, opts.idGenerator, opts.logger);
    }
    /**
     * @internal
     */
    async createBiDiOverCdpBrowser(browserProcess, cdpConnection, closeCallback, opts) {
        const bidiOnly = process.env['PUPPETEER_WEBDRIVER_BIDI_ONLY'] === 'true';
        const BiDi = await import(/* webpackIgnore: true */ '../bidi/bidi.js');
        const bidiConnection = await BiDi.connectBidiOverCdp(cdpConnection, opts.logger);
        return await BiDi.BidiBrowser.create({
            connection: bidiConnection,
            // Do not provide CDP connection to Browser, if BiDi-only mode is enabled. This
            // would restrict Browser to use only BiDi endpoint.
            cdpConnection: bidiOnly ? undefined : cdpConnection,
            closeCallback,
            process: browserProcess.nodeProcess,
            defaultViewport: opts.defaultViewport,
            downloadBehavior: opts.downloadBehavior,
            acceptInsecureCerts: opts.acceptInsecureCerts,
            networkEnabled: opts.networkEnabled,
            issuesEnabled: opts.issuesEnabled,
            logger: opts.logger,
        });
    }
    /**
     * @internal
     */
    async createBiDiBrowser(browserProcess, closeCallback, opts) {
        const browserWSEndpoint = (await browserProcess.waitForLineOutput(WEBDRIVER_BIDI_WEBSOCKET_ENDPOINT_REGEX, opts.timeout)) + '/session';
        const transport = await WebSocketTransport.create(browserWSEndpoint, undefined, opts.logger, opts.wsOptions);
        const BiDi = await import(/* webpackIgnore: true */ '../bidi/bidi.js');
        const bidiConnection = new BiDi.BidiConnection(browserWSEndpoint, transport, opts.idGenerator, opts.slowMo, opts.protocolTimeout, opts.logger);
        return await BiDi.BidiBrowser.create({
            connection: bidiConnection,
            closeCallback,
            process: browserProcess.nodeProcess,
            defaultViewport: opts.defaultViewport,
            downloadBehavior: opts.downloadBehavior,
            acceptInsecureCerts: opts.acceptInsecureCerts,
            networkEnabled: opts.networkEnabled ?? true,
            issuesEnabled: opts.issuesEnabled ?? true,
            logger: opts.logger,
        });
    }
    /**
     * @internal
     */
    async getProfilePath() {
        const config = await this.puppeteer.configuration();
        return join(config.temporaryDirectory ?? tmpdir(), `puppeteer_dev_${this.browser}_profile-`);
    }
    /**
     * @internal
     */
    async resolveExecutablePath(headless, validatePath = true) {
        const config = await this.puppeteer.configuration();
        let executablePath = config.executablePath;
        if (executablePath) {
            if (validatePath && !existsSync(executablePath)) {
                throw new Error(`Tried to find the browser at the configured path (${executablePath}), but no executable was found.`);
            }
            return executablePath;
        }
        function puppeteerBrowserToInstalledBrowser(browser, headless) {
            switch (browser) {
                case 'chrome':
                    if (headless === 'shell') {
                        return InstalledBrowser.CHROMEHEADLESSSHELL;
                    }
                    return InstalledBrowser.CHROME;
                case 'firefox':
                    return InstalledBrowser.FIREFOX;
            }
            return InstalledBrowser.CHROME;
        }
        const browserType = puppeteerBrowserToInstalledBrowser(this.browser, headless);
        const defaultDownloadPath = await this.puppeteer.defaultDownloadPath();
        const browserVersion = await this.puppeteer.browserVersion();
        executablePath = computeExecutablePath({
            cacheDir: defaultDownloadPath,
            browser: browserType,
            buildId: browserVersion,
        });
        if (validatePath && !existsSync(executablePath)) {
            const configVersion = config?.[this.browser]?.version;
            if (configVersion) {
                throw new Error(`Tried to find the browser at the configured path (${executablePath}) for version ${configVersion}, but no executable was found.`);
            }
            throw new Error(`Could not find ${getBrowserTypeDisplayName(browserType)} (ver. ${browserVersion}). This can occur if either\n` +
                ` 1. you did not perform an installation before running the script (e.g. \`npx puppeteer browsers install ${browserType}\`) or\n` +
                ` 2. your cache path is incorrectly configured (which is: ${config.cacheDirectory}).\n` +
                'For (2), check out our guide on configuring puppeteer at https://pptr.dev/guides/configuration.');
        }
        return executablePath;
    }
}
const processExitCleanupEntries = new WeakMap();
/**
 * Registers a synchronous fallback for removing a temporary profile when the
 * host process exits before the browser process can run its async cleanup.
 *
 * @internal
 */
export function registerProcessExitCleanup(userDataDir, logger, processEmitter = process) {
    let cleanup = processExitCleanupEntries.get(processEmitter);
    if (!cleanup) {
        const entries = new Set();
        const onExit = () => {
            for (const entry of entries) {
                try {
                    rmSync(entry.userDataDir, {
                        recursive: true,
                        force: true,
                        maxRetries: 3,
                        retryDelay: 100,
                    });
                }
                catch (error) {
                    entry.logger(DEBUG_PREFIXES.error)?.(error);
                }
            }
        };
        cleanup = { entries, onExit };
        processExitCleanupEntries.set(processEmitter, cleanup);
        processEmitter.once('exit', onExit);
    }
    const entry = { userDataDir, logger };
    cleanup.entries.add(entry);
    return () => {
        if (!cleanup?.entries.delete(entry) || cleanup.entries.size > 0) {
            return;
        }
        processEmitter.off('exit', cleanup.onExit);
        processExitCleanupEntries.delete(processEmitter);
    };
}
//# sourceMappingURL=BrowserLauncher.js.map
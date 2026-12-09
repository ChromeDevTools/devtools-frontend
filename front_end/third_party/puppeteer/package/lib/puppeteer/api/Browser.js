import { firstValueFrom, from, merge, raceWith, } from '../../third_party/rxjs/rxjs.js';
import { DEBUG_PREFIXES } from '../common/Debug.js';
import { UnsupportedOperation } from '../common/Errors.js';
import { EventEmitter } from '../common/EventEmitter.js';
import { fromEmitterEvent, filterAsync, timeout, fromAbortSignal, } from '../common/util.js';
import { asyncDisposeSymbol, disposeSymbol } from '../util/disposable.js';
import { Mutex } from '../util/Mutex.js';
/**
 * @internal
 */
export const WEB_PERMISSION_TO_PROTOCOL_PERMISSION = new Map([
    ['accelerometer', 'sensors'],
    ['ambient-light-sensor', 'sensors'],
    ['background-sync', 'backgroundSync'],
    ['camera', 'videoCapture'],
    ['clipboard-read', 'clipboardReadWrite'],
    ['clipboard-sanitized-write', 'clipboardSanitizedWrite'],
    ['clipboard-write', 'clipboardReadWrite'],
    ['geolocation', 'geolocation'],
    ['gyroscope', 'sensors'],
    ['idle-detection', 'idleDetection'],
    ['keyboard-lock', 'keyboardLock'],
    ['magnetometer', 'sensors'],
    ['microphone', 'audioCapture'],
    ['midi', 'midi'],
    ['notifications', 'notifications'],
    ['payment-handler', 'paymentHandler'],
    ['persistent-storage', 'durableStorage'],
    ['pointer-lock', 'pointerLock'],
    // chrome-specific permissions we have.
    ['midi-sysex', 'midiSysex'],
]);
/**
 * {@link Browser} represents a browser instance that is either:
 *
 * - connected to via {@link Puppeteer.connect} or
 * - launched by {@link PuppeteerNode.launch}.
 *
 * {@link Browser} {@link EventEmitter.emit | emits} various events which are
 * documented in the {@link BrowserEvent} enum.
 *
 * @example Using a {@link Browser} to create a {@link Page}:
 *
 * ```ts
 * import puppeteer from 'puppeteer';
 *
 * const browser = await puppeteer.launch();
 * const page = await browser.newPage();
 * await page.goto('https://example.com');
 * await browser.close();
 * ```
 *
 * @example Disconnecting from and reconnecting to a {@link Browser}:
 *
 * ```ts
 * import puppeteer from 'puppeteer';
 *
 * const browser = await puppeteer.launch();
 * // Store the endpoint to be able to reconnect to the browser.
 * const browserWSEndpoint = browser.wsEndpoint();
 * // Disconnect puppeteer from the browser.
 * await browser.disconnect();
 *
 * // Use the endpoint to reestablish a connection
 * const browser2 = await puppeteer.connect({browserWSEndpoint});
 * // Close the browser.
 * await browser2.close();
 * ```
 *
 * @public
 */
export class Browser extends EventEmitter {
    #logger;
    #pageScreenshotMutex = new Mutex();
    #screenshotOperationsCount = 0;
    /**
     * @internal
     */
    constructor(logger) {
        super(undefined, logger);
        this.#logger = logger;
    }
    /**
     * @internal
     */
    _startScreenshot() {
        this.#screenshotOperationsCount++;
        return this.#pageScreenshotMutex.acquire(() => {
            this.#screenshotOperationsCount--;
        });
    }
    /**
     * @internal
     */
    _waitForScreenshotOperations() {
        if (this.#screenshotOperationsCount === 0) {
            return undefined;
        }
        return this.#pageScreenshotMutex.acquire();
    }
    /**
     * @internal
     */
    get logger() {
        return this.#logger;
    }
    /**
     * Sets the network conditions (blocklist or allowlist) and re-applies the
     * conditions to all targets.
     * To clear all network conditions, omit the argument or pass `null`.
     *
     * @param conditions - The network conditions to apply.
     *
     * @remarks
     * Currently only supported for Chrome and the CDP protocol.
     *
     * Targets that are already on a blocked URL when `restrictNetwork` is called
     * will remain attached and stay on the blocked page. This is a behavior difference
     * compared to launching the browser with network restrictions, where such targets
     * are detached immediately upon initial attach.
     *
     * The restrictions have the same WebTransport and WebRTC limitations as
     * {@link ConnectOptions.blocklist} and {@link ConnectOptions.allowlist}.
     *
     * @experimental
     */
    restrictNetwork(conditions) {
        void conditions;
        throw new UnsupportedOperation();
    }
    /**
     * Configures input visualization for all pages and frames of the browser,
     * including the pages and frames that open after this call. When click
     * visualization is enabled, the browser draws a marker at the position of
     * each click. The marker does not change the DOM, and it shows in
     * screenshots and screencasts.
     *
     * Each call replaces the previous configuration. To disable input
     * visualization, pass `null`. Disconnecting from the browser also disables
     * the visualization.
     *
     * @example
     *
     * ```ts
     * // Enable click visualization.
     * await browser.visualizeInput({clicks: true});
     * // Disable input visualization.
     * await browser.visualizeInput(null);
     * ```
     *
     * @param options - The input visualization options to apply, or `null` to
     * disable input visualization.
     *
     * @remarks
     * Only supported in Chrome with the CDP protocol. Requires a Chrome version
     * that supports `Page.setInputVisualization`.
     *
     * Pages that open after this call only apply the configuration once Puppeteer
     * creates their {@link Page} object (for example with {@link Browser.newPage},
     * {@link Browser.pages} or {@link Target.page}).
     *
     * @experimental
     */
    visualizeInput(options) {
        void options;
        throw new UnsupportedOperation();
    }
    /**
     * Waits until a {@link Target | target} matching the given `predicate`
     * appears and returns it.
     *
     * This will look all open {@link BrowserContext | browser contexts}.
     *
     * @example Finding a target for a page opened via `window.open`:
     *
     * ```ts
     * await page.evaluate(() => window.open('https://www.example.com/'));
     * const newWindowTarget = await browser.waitForTarget(target => {
     *   return (
     *     target.type() === 'page' &&
     *     !target.subtype() &&
     *     target.url() === 'https://www.example.com/'
     *   );
     * });
     * ```
     *
     * @remarks
     *
     * With CDP, a tab has a `"tab"` target and a `"page"` target with the same
     * URL, and a prerendered page has a `"page"` target with the `"prerender"`
     * {@link Target.subtype | subtype}. Check the type and the subtype in the
     * predicate, as the example shows.
     */
    async waitForTarget(predicate, options = {}) {
        const { timeout: ms = 30000, signal } = options;
        return await firstValueFrom(merge(fromEmitterEvent(this, "targetcreated" /* BrowserEvent.TargetCreated */), fromEmitterEvent(this, "targetchanged" /* BrowserEvent.TargetChanged */), from(this.targets())).pipe(filterAsync(predicate), raceWith(fromAbortSignal(signal), timeout(ms))));
    }
    /**
     * Gets a list of all open {@link Page | pages} inside this {@link Browser}.
     *
     * If there are multiple {@link BrowserContext | browser contexts}, this
     * returns all {@link Page | pages} in all
     * {@link BrowserContext | browser contexts}.
     *
     * @param includeAll - experimental, setting to true includes all kinds of pages.
     *
     * @remarks Non-visible {@link Page | pages}, such as `"background_page"`,
     * will not be listed here. You can find them using {@link Target.page}.
     */
    async pages(includeAll = false) {
        const contextPages = await Promise.all(this.browserContexts().map(context => {
            return context.pages(includeAll);
        }));
        // Flatten array.
        return contextPages.reduce((acc, x) => {
            return acc.concat(x);
        }, []);
    }
    /**
     * Returns all cookies in the default {@link BrowserContext}.
     *
     * @remarks
     *
     * Shortcut for
     * {@link BrowserContext.cookies | browser.defaultBrowserContext().cookies()}.
     */
    async cookies() {
        return await this.defaultBrowserContext().cookies();
    }
    /**
     * Sets cookies in the default {@link BrowserContext}.
     *
     * @remarks
     *
     * Shortcut for
     * {@link BrowserContext.setCookie | browser.defaultBrowserContext().setCookie()}.
     */
    async setCookie(...cookies) {
        return await this.defaultBrowserContext().setCookie(...cookies);
    }
    /**
     * Removes cookies from the default {@link BrowserContext}.
     *
     * @remarks
     *
     * Shortcut for
     * {@link BrowserContext.deleteCookie | browser.defaultBrowserContext().deleteCookie()}.
     */
    async deleteCookie(...cookies) {
        return await this.defaultBrowserContext().deleteCookie(...cookies);
    }
    /**
     * Deletes cookies matching the provided filters from the default
     * {@link BrowserContext}.
     *
     * @remarks
     *
     * Shortcut for
     * {@link BrowserContext.deleteMatchingCookies |
     * browser.defaultBrowserContext().deleteMatchingCookies()}.
     */
    async deleteMatchingCookies(...filters) {
        return await this.defaultBrowserContext().deleteMatchingCookies(...filters);
    }
    /**
     * Sets the permission for a specific origin in the default
     * {@link BrowserContext}.
     *
     * @remarks
     *
     * Shortcut for
     * {@link BrowserContext.setPermission |
     * browser.defaultBrowserContext().setPermission()}.
     *
     * @param origin - The origin to set the permission for.
     * @param permission - The permission descriptor.
     * @param state - The state of the permission.
     *
     * @public
     */
    async setPermission(origin, ...permissions) {
        return await this.defaultBrowserContext().setPermission(origin, ...permissions);
    }
    [disposeSymbol]() {
        return void this[asyncDisposeSymbol]().catch(error => {
            this.#logger?.(DEBUG_PREFIXES.error)?.(error);
        });
    }
    async [asyncDisposeSymbol]() {
        if (this.process()) {
            await this.close();
        }
        else {
            await this.disconnect();
        }
        await super[asyncDisposeSymbol]();
    }
}
//# sourceMappingURL=Browser.js.map
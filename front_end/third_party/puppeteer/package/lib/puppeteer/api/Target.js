/**
 * @license
 * Copyright 2023 Google Inc.
 * SPDX-License-Identifier: Apache-2.0
 */
import { UnsupportedOperation } from '../common/Errors.js';
/**
 * @public
 */
export var TargetType;
(function (TargetType) {
    TargetType["PAGE"] = "page";
    TargetType["BACKGROUND_PAGE"] = "background_page";
    TargetType["SERVICE_WORKER"] = "service_worker";
    TargetType["SHARED_WORKER"] = "shared_worker";
    TargetType["BROWSER"] = "browser";
    TargetType["WEBVIEW"] = "webview";
    TargetType["OTHER"] = "other";
    /**
     * A browser tab. With CDP, a tab target is the parent of the page target
     * that shows the tab content.
     */
    TargetType["TAB"] = "tab";
})(TargetType || (TargetType = {}));
/**
 * Target represents a
 * {@link https://chromedevtools.github.io/devtools-protocol/tot/Target/ | CDP target}.
 * In CDP a target is something that can be debugged, such as a frame, a page or a
 * worker.
 *
 * @remarks
 *
 * With CDP, Puppeteer reports all targets that it attaches to. This includes
 * `"tab"` targets and targets with a {@link Target.subtype | subtype}, such as
 * prerendered pages. Each tab has a `"tab"` target and a `"page"` target with
 * the same URL. To find the target that shows the content of a tab, check the
 * type and the subtype:
 *
 * ```ts
 * const target = await browser.waitForTarget(target => {
 *   return (
 *     target.type() === 'page' &&
 *     !target.subtype() &&
 *     target.url() === 'https://www.example.com/'
 *   );
 * });
 * ```
 *
 * @public
 */
export class Target {
    logger;
    /**
     * @internal
     */
    constructor(logger) {
        this.logger = logger;
    }
    /**
     * If the target is not of type `"service_worker"` or `"shared_worker"`, returns `null`.
     */
    async worker() {
        return null;
    }
    /**
     * Returns the {@link Page} of the target, or `null` if the target has no
     * page.
     *
     * @remarks
     *
     * - A `"tab"` target and its primary `"page"` target return the same
     *   {@link Page}.
     * - A target with the `"prerender"` {@link Target.subtype | subtype} returns
     *   `null`. After Chrome activates the prerendered page, the target returns
     *   the {@link Page} of the tab.
     * - Targets that are not of type `"page"`, `"tab"`, `"webview"` or
     *   `"background_page"` return `null`.
     */
    async page() {
        return null;
    }
    /**
     * Returns the subtype of the target, as CDP reports it. For example,
     * a prerendered page has the subtype `"prerender"`. Returns `undefined` if
     * the target has no subtype.
     *
     * @remarks
     *
     * Only supported for Chrome and the CDP protocol. With WebDriver BiDi,
     * returns `undefined`.
     */
    subtype() {
        return undefined;
    }
    /**
     * Returns `true` if the target is a `"tab"` target and the tab has no
     * loaded document, for example after a discard, after session restore
     * without a load, or after a renderer crash.
     *
     * @remarks
     *
     * An unloaded tab without a page target (for example, a discarded tab or a
     * tab that session restore did not load yet) returns `null` from
     * {@link Target.page}, throws from {@link Target.asPage}, and is not
     * included in {@link Browser.pages}. A crashed tab keeps its page target,
     * so {@link Target.page} still returns its {@link Page}.
     *
     * A {@link Page} that is open when its tab is discarded closes. When the
     * tab loads again, it gets a new page target and a new {@link Page}.
     *
     * Puppeteer emits `targetchanged` for the tab target when its unloaded
     * state changes.
     *
     * Only supported for Chrome and the CDP protocol. With WebDriver BiDi,
     * returns `false`.
     */
    isUnloaded() {
        return false;
    }
    /**
     * Loads an unloaded `"tab"` target without focusing the tab, and returns its
     * {@link Page}.
     *
     * @remarks
     *
     * If the tab already has a primary page target (for example, it is already
     * loaded or crashed), returns its {@link Page} without reloading.
     *
     * Throws if the target is not of type `"tab"` or is already closed. Rejects
     * if the tab closes or the browser disconnects while loading, if the load
     * times out, or if `signal` aborts.
     *
     * Only supported for Chrome and the CDP protocol. With WebDriver BiDi,
     * throws {@link UnsupportedOperation}.
     *
     * @experimental
     */
    async load(options) {
        void options;
        throw new UnsupportedOperation();
    }
    /**
     * Returns the target that Puppeteer attached this target through. For
     * example, the parent of a `"page"` target is the `"tab"` target of its tab.
     * Returns `undefined` for top-level targets, such as `"tab"` targets.
     *
     * @remarks
     *
     * Only supported for Chrome and the CDP protocol. With WebDriver BiDi,
     * returns `undefined`.
     */
    parent() {
        return undefined;
    }
}
//# sourceMappingURL=Target.js.map
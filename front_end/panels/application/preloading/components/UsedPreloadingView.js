// Copyright 2023 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import '../../../../ui/kit/kit.js';
import '../../../../ui/components/report_view/report_view.js';
import './MismatchedPreloadingGrid.js';
import * as Common from '../../../../core/common/common.js';
import * as i18n from '../../../../core/i18n/i18n.js';
import { assertNotNullOrUndefined } from '../../../../core/platform/platform.js';
import * as SDK from '../../../../core/sdk/sdk.js';
import * as UI from '../../../../ui/legacy/legacy.js';
import { html, nothing, render } from '../../../../ui/lit/lit.js';
import * as VisualLogging from '../../../../ui/visual_logging/visual_logging.js';
import * as PreloadingHelper from '../helper/helper.js';
import { MismatchedPreloadingGrid } from './MismatchedPreloadingGrid.js';
import preloadingGridStyles from './preloadingGrid.css.js';
import { prefetchFailureReason, prerenderFailureReason } from './PreloadingString.js';
import usedPreloadingStyles from './usedPreloadingView.css.js';
const UIStrings = {
    /**
     * @description Section header for the speculative loading status of the current page.
     */
    speculativeLoadingStatusForThisPage: 'Speculative loading status for this page',
    /**
     * @description Label for the failure reason of a speculative load attempt.
     */
    detailsFailureReason: 'Failure reason',
    /**
     * @description Message indicating that prerendering this page failed, but the response body was used as a prefetch.
     */
    downgradedPrefetchUsed: 'The initiating page attempted to prerender this page’s URL. The prerender failed, but the resulting response body was still used as a prefetch.',
    /**
     * @description Message indicating that this page was successfully prefetched.
     */
    prefetchUsed: 'This page was successfully prefetched',
    /**
     * @description Message indicating that this page was successfully prerendered.
     */
    prerenderUsed: 'This page was successfully prerendered',
    /**
     * @description Message indicating that prefetching this page failed and a full navigation was performed instead.
     */
    prefetchFailed: 'The initiating page attempted to prefetch this page’s URL, but the prefetch failed, so a full navigation was performed instead',
    /**
     * @description Message indicating that prerendering this page failed and a full navigation was performed instead.
     */
    prerenderFailed: 'The initiating page attempted to prerender this page’s URL, but the prerender failed, so a full navigation was performed instead',
    /**
     * @description Message indicating that the initiating page did not attempt to speculatively load this page.
     */
    noPreloads: 'The initiating page didn’t attempt to speculatively load this page’s URL',
    /**
     * @description Section header for the current URL.
     */
    currentURL: 'Current URL',
    /**
     * @description Section header for URLs being speculatively loaded by the initiating page.
     */
    preloadedURLs: 'URLs being speculatively loaded by the initiating page',
    /**
     * @description Section header for speculations initiated by the current page.
     */
    speculationsInitiatedByThisPage: 'Speculations initiated by this page',
    /**
     * @description Link text to view all speculation rules.
     */
    viewAllRules: 'View all speculation rules',
    /**
     * @description Link text to view all speculations.
     */
    viewAllSpeculations: 'View all speculations',
    /**
     * @description Link text to learn more about speculative loading on developer.chrome.com.
     */
    learnMore: 'Learn more: speculative loading on developer.chrome.com',
    /**
     * @description Section header for the table of mismatched HTTP request headers.
     */
    mismatchedHeadersDetail: 'Mismatched HTTP request headers',
    /**
     * @description Badge label indicating that a speculative load was successfully used for this page.
     */
    badgeSuccess: 'Success',
    /**
     * @description Badge label indicating that speculative loading failed for this page.
     */
    badgeFailure: 'Failure',
    /**
     * @description Badge label indicating that no speculative loads were used for this page.
     */
    badgeNoSpeculativeLoads: 'No speculative loads',
    /**
     * @description Badge label showing the count of speculative loads that were not triggered.
     */
    badgeNotTriggeredWithCount: '{n, plural, =1 {# not triggered} other {# not triggered}}',
    /**
     * @description Badge label showing the count of speculative loads that are in progress.
     */
    badgeInProgressWithCount: '{n, plural, =1 {# in progress} other {# in progress}}',
    /**
     * @description Badge label showing the count of speculative loads that succeeded.
     */
    badgeSuccessWithCount: '{n, plural, =1 {# success} other {# success}}',
    /**
     * @description Badge label showing the count of speculative loads that failed.
     */
    badgeFailureWithCount: '{n, plural, =1 {# failure} other {# failures}}',
    /**
     * @description Column header for the HTTP request header name.
     */
    headerName: 'Header name',
    /**
     * @description Column header for the HTTP request header value in the initial navigation.
     */
    initialNavigationValue: 'Value in initial navigation',
    /**
     * @description Column header for the HTTP request header value in the activation navigation.
     */
    activationNavigationValue: 'Value in activation navigation',
    /**
     * @description Text indicating that the HTTP request header value is missing.
     */
    missing: '(missing)',
};
const str_ = i18n.i18n.registerUIStrings('panels/application/preloading/components/UsedPreloadingView.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);
const { widget } = UI.Widget;
export var UsedKind;
(function (UsedKind) {
    UsedKind["DOWNGRADED_PRERENDER_TO_PREFETCH_AND_USED"] = "DowngradedPrerenderToPrefetchAndUsed";
    UsedKind["PREFETCH_USED"] = "PrefetchUsed";
    UsedKind["PRERENDER_USED"] = "PrerenderUsed";
    UsedKind["PREFETCH_FAILED"] = "PrefetchFailed";
    UsedKind["PRERENDER_FAILED"] = "PrerenderFailed";
    UsedKind["NO_PRELOADS"] = "NoPreloads";
})(UsedKind || (UsedKind = {}));
function renderSpeculativeLoadingStatusForThisPageSections({ kind, prefetch, prerenderLike, mismatchedData, attemptWithMismatchedHeaders }) {
    let badge;
    let basicMessage;
    switch (kind) {
        case "DowngradedPrerenderToPrefetchAndUsed" /* UsedKind.DOWNGRADED_PRERENDER_TO_PREFETCH_AND_USED */:
            badge = { type: 'success' };
            basicMessage = html `${i18nString(UIStrings.downgradedPrefetchUsed)}`;
            break;
        case "PrefetchUsed" /* UsedKind.PREFETCH_USED */:
            badge = { type: 'success' };
            basicMessage = html `${i18nString(UIStrings.prefetchUsed)}`;
            break;
        case "PrerenderUsed" /* UsedKind.PRERENDER_USED */:
            badge = { type: 'success' };
            basicMessage = html `${i18nString(UIStrings.prerenderUsed)}`;
            break;
        case "PrefetchFailed" /* UsedKind.PREFETCH_FAILED */:
            badge = { type: 'failure' };
            basicMessage = html `${i18nString(UIStrings.prefetchFailed)}`;
            break;
        case "PrerenderFailed" /* UsedKind.PRERENDER_FAILED */:
            badge = { type: 'failure' };
            basicMessage = html `${i18nString(UIStrings.prerenderFailed)}`;
            break;
        case "NoPreloads" /* UsedKind.NO_PRELOADS */:
            badge = { type: 'neutral', message: i18nString(UIStrings.badgeNoSpeculativeLoads) };
            basicMessage = html `${i18nString(UIStrings.noPreloads)}`;
            break;
    }
    let maybeFailureReasonMessage;
    if (kind === "PrefetchFailed" /* UsedKind.PREFETCH_FAILED */) {
        assertNotNullOrUndefined(prefetch);
        maybeFailureReasonMessage = prefetchFailureReason(prefetch);
    }
    else if (kind === "PrerenderFailed" /* UsedKind.PRERENDER_FAILED */ || kind === "DowngradedPrerenderToPrefetchAndUsed" /* UsedKind.DOWNGRADED_PRERENDER_TO_PREFETCH_AND_USED */) {
        assertNotNullOrUndefined(prerenderLike);
        maybeFailureReasonMessage = prerenderFailureReason(prerenderLike);
    }
    // Disabled until https://crbug.com/1079231 is fixed.
    // clang-format off
    return html `
    <devtools-report-section-header>
      ${i18nString(UIStrings.speculativeLoadingStatusForThisPage)}
    </devtools-report-section-header>
    <devtools-report-section>
      <div>
        <div class="status-badge-container">
          ${renderBadge(badge)}
        </div>
        <div>
          ${basicMessage}
        </div>
      </div>
    </devtools-report-section>

    ${maybeFailureReasonMessage !== undefined ? html `
      <devtools-report-section-header>
        ${i18nString(UIStrings.detailsFailureReason)}
      </devtools-report-section-header>
      <devtools-report-section>
        ${maybeFailureReasonMessage}
      </devtools-report-section>` : nothing}

    ${mismatchedData ? renderMismatchedSections(mismatchedData) : nothing}
    ${attemptWithMismatchedHeaders ?
        renderMismatchedHTTPHeadersSections(attemptWithMismatchedHeaders) : nothing}`;
    // clang-format on
}
function renderMismatchedSections(data) {
    // Disabled until https://crbug.com/1079231 is fixed.
    // clang-format off
    return html `
    <devtools-report-section-header>
      ${i18nString(UIStrings.currentURL)}
    </devtools-report-section-header>
    <devtools-report-section>
      <devtools-link
        class="link devtools-link"
        href=${data.pageURL}
        jslogcontext="current-url"
      >${data.pageURL}</devtools-link>
    </devtools-report-section>

    <devtools-report-section-header>
      ${i18nString(UIStrings.preloadedURLs)}
    </devtools-report-section-header>
    <devtools-report-section jslog=${VisualLogging.section('preloaded-urls')}>
      ${widget(MismatchedPreloadingGrid, { data })}
    </devtools-report-section>`;
    // clang-format on
}
function renderMismatchedHTTPHeadersSections(attempt) {
    // Disabled until https://crbug.com/1079231 is fixed.
    // clang-format off
    return html `
    <devtools-report-section-header>
      ${i18nString(UIStrings.mismatchedHeadersDetail)}
    </devtools-report-section-header>
    <devtools-report-section>
      <style>${preloadingGridStyles}</style>
      <div class="preloading-container">
        <devtools-data-grid striped inline>
          <table>
            <tr>
              <th id="header-name" weight="30" sortable>
                ${i18nString(UIStrings.headerName)}
              </th>
              <th id="initial-value" weight="30" sortable>
                ${i18nString(UIStrings.initialNavigationValue)}
              </th>
              <th id="activation-value" weight="30" sortable>
                ${i18nString(UIStrings.activationNavigationValue)}
              </th>
            </tr>
            ${(attempt.mismatchedHeaders ?? []).map(mismatchedHeaders => html `
              <tr>
                <td>${mismatchedHeaders.headerName}</td>
                <td>${mismatchedHeaders.initialValue ?? i18nString(UIStrings.missing)}</td>
                <td>${mismatchedHeaders.activationValue ?? i18nString(UIStrings.missing)}</td>
              </tr>
            `)}
          </table>
        </devtools-data-grid>
      </div>
    </devtools-report-section>`;
    // clang-format on
}
function renderSpeculationsInitiatedByThisPageSummarySections({ badges, revealRuleSetView, revealAttemptViewWithFilter }) {
    // Disabled until https://crbug.com/1079231 is fixed.
    // clang-format off
    return html `
    <devtools-report-section-header>
      ${i18nString(UIStrings.speculationsInitiatedByThisPage)}
    </devtools-report-section-header>
    <devtools-report-section>
      <div>
        <div class="status-badge-container">
          ${badges.map(renderBadge)}
        </div>

        <div class="reveal-links">
          <button class="link devtools-link" @click=${revealRuleSetView}
              jslog=${VisualLogging.action('view-all-rules').track({ click: true })}>
            ${i18nString(UIStrings.viewAllRules)}
          </button>
         \u30fb
          <button class="link devtools-link" @click=${revealAttemptViewWithFilter}
              jslog=${VisualLogging.action('view-all-speculations').track({ click: true })}>
           ${i18nString(UIStrings.viewAllSpeculations)}
          </button>
        </div>
      </div>
    </devtools-report-section>`;
    // clang-format on
}
function renderBadge(config) {
    const badge = (klass, iconName, message) => {
        // Disabled until https://crbug.com/1079231 is fixed.
        // clang-format off
        return html `
      <span class=${klass}>
        <devtools-icon name=${iconName}></devtools-icon>
        <span>
          ${message}
        </span>
      </span>
    `;
        // clang-format on
    };
    switch (config.type) {
        case 'success': {
            let message;
            if (config.count === undefined) {
                message = i18nString(UIStrings.badgeSuccess);
            }
            else {
                message = i18nString(UIStrings.badgeSuccessWithCount, { n: config.count });
            }
            return badge('status-badge status-badge-success', 'check-circle', message);
        }
        case 'failure': {
            let message;
            if (config.count === undefined) {
                message = i18nString(UIStrings.badgeFailure);
            }
            else {
                message = i18nString(UIStrings.badgeFailureWithCount, { n: config.count });
            }
            return badge('status-badge status-badge-failure', 'cross-circle', message);
        }
        case 'neutral':
            return badge('status-badge status-badge-neutral', 'clear', config.message);
    }
}
const DEFAULT_VIEW = (input, _output, target) => {
    // Disabled until https://crbug.com/1079231 is fixed.
    // clang-format off
    render(html `
    <style>${usedPreloadingStyles}</style>
    <devtools-report>
      ${renderSpeculativeLoadingStatusForThisPageSections(input.speculativeLoadingStatusData)}

      <devtools-report-divider></devtools-report-divider>

      ${renderSpeculationsInitiatedByThisPageSummarySections(input.speculationsInitiatedSummaryData)}

      <devtools-report-divider></devtools-report-divider>

      <devtools-report-section>
        <devtools-link
          class="link devtools-link"
          href=${'https://developer.chrome.com/blog/prerender-pages/'}
          jslogcontext="learn-more"
        >${i18nString(UIStrings.learnMore)}</devtools-link>
      </devtools-report-section>
    </devtools-report>`, target);
    // clang-format on
};
/**
 * Shows preloading used for the current page and a summary of speculations initiated by this page.
 */
export class UsedPreloadingView extends UI.Widget.VBox {
    #view;
    constructor(element, view = DEFAULT_VIEW) {
        super(element, { useShadowDom: true });
        this.#view = view;
    }
    #data = {
        pageURL: '',
        previousAttempts: [],
        currentAttempts: [],
    };
    set data(data) {
        this.#data = data;
        this.requestUpdate();
    }
    performUpdate() {
        const viewInput = {
            speculativeLoadingStatusData: this.#getSpeculativeLoadingStatusForThisPageData(),
            speculationsInitiatedSummaryData: this.#getSpeculationsInitiatedByThisPageSummaryData(),
        };
        this.#view(viewInput, undefined, this.contentElement);
    }
    #isPrerenderLike(speculationAction) {
        return [
            "Prerender" /* Protocol.Preload.SpeculationAction.Prerender */,
            "PrerenderUntilScript" /* Protocol.Preload.SpeculationAction.PrerenderUntilScript */,
        ].includes(speculationAction);
    }
    #isPrerenderAttempt(attempt) {
        return this.#isPrerenderLike(attempt.action);
    }
    #selectAttempt(attempts) {
        return attempts.findLast(attempt => attempt.status === "Success" /* SDK.PreloadingModel.PreloadingStatus.SUCCESS */) ??
            attempts.findLast(attempt => attempt.status === "Failure" /* SDK.PreloadingModel.PreloadingStatus.FAILURE */) ??
            attempts.at(-1);
    }
    #getSpeculativeLoadingStatusForThisPageData() {
        const pageURL = Common.ParsedURL.ParsedURL.urlWithoutHash(this.#data.pageURL);
        const forThisPage = this.#data.previousAttempts.filter(attempt => Common.ParsedURL.ParsedURL.urlWithoutHash(attempt.key.url) === pageURL);
        const prefetch = this.#selectAttempt(forThisPage.filter(attempt => attempt.key.action === "Prefetch" /* Protocol.Preload.SpeculationAction.Prefetch */));
        const prerenderLike = this.#selectAttempt(forThisPage.filter(attempt => this.#isPrerenderLike(attempt.action)));
        let kind = "NoPreloads" /* UsedKind.NO_PRELOADS */;
        // Prerender -> prefetch downgrade case
        //
        // This code does not handle the case SpecRules designate these preloads rather than prerenderer automatically downgrade prerendering.
        // TODO(https://crbug.com/1410709): Improve this logic once automatic downgrade implemented.
        if (prerenderLike?.status === "Failure" /* SDK.PreloadingModel.PreloadingStatus.FAILURE */ &&
            prefetch?.status === "Success" /* SDK.PreloadingModel.PreloadingStatus.SUCCESS */) {
            kind = "DowngradedPrerenderToPrefetchAndUsed" /* UsedKind.DOWNGRADED_PRERENDER_TO_PREFETCH_AND_USED */;
        }
        else if (prerenderLike?.status === "Success" /* SDK.PreloadingModel.PreloadingStatus.SUCCESS */) {
            kind = "PrerenderUsed" /* UsedKind.PRERENDER_USED */;
        }
        else if (prefetch?.status === "Success" /* SDK.PreloadingModel.PreloadingStatus.SUCCESS */) {
            kind = "PrefetchUsed" /* UsedKind.PREFETCH_USED */;
        }
        else if (prerenderLike?.status === "Failure" /* SDK.PreloadingModel.PreloadingStatus.FAILURE */) {
            kind = "PrerenderFailed" /* UsedKind.PRERENDER_FAILED */;
        }
        else if (prefetch?.status === "Failure" /* SDK.PreloadingModel.PreloadingStatus.FAILURE */) {
            kind = "PrefetchFailed" /* UsedKind.PREFETCH_FAILED */;
        }
        else {
            kind = "NoPreloads" /* UsedKind.NO_PRELOADS */;
        }
        return {
            kind,
            prefetch,
            prerenderLike,
            mismatchedData: this.#getMismatchedData(kind),
            attemptWithMismatchedHeaders: this.#getAttemptWithMismatchedHeaders(),
        };
    }
    #getMismatchedData(kind) {
        if (kind !== "NoPreloads" /* UsedKind.NO_PRELOADS */ || this.#data.previousAttempts.length === 0) {
            return undefined;
        }
        const rows = this.#data.previousAttempts.map(attempt => {
            return {
                url: attempt.key.url,
                action: attempt.key.action,
                status: attempt.status,
            };
        });
        return {
            pageURL: this.#data.pageURL,
            rows,
        };
    }
    #getAttemptWithMismatchedHeaders() {
        const attempt = this.#data.previousAttempts.find(attempt => this.#isPrerenderAttempt(attempt) && attempt.mismatchedHeaders !== null);
        if (!attempt?.mismatchedHeaders) {
            return undefined;
        }
        if (attempt.key.url !== this.#data.pageURL) {
            // This place should never be reached since mismatched headers is reported only if the activation is attempted.
            // TODO(crbug.com/1456673): remove this check once DevTools support embedder-triggered prerender or prerender
            // supports non-vary-search.
            throw new Error('unreachable');
        }
        return attempt;
    }
    #getSpeculationsInitiatedByThisPageSummaryData() {
        const count = this.#data.currentAttempts.reduce((acc, attempt) => {
            acc.set(attempt.status, (acc.get(attempt.status) ?? 0) + 1);
            return acc;
        }, new Map());
        const notTriggeredCount = count.get("NotTriggered" /* SDK.PreloadingModel.PreloadingStatus.NOT_TRIGGERED */) ?? 0;
        const readyCount = count.get("Ready" /* SDK.PreloadingModel.PreloadingStatus.READY */) ?? 0;
        const failureCount = count.get("Failure" /* SDK.PreloadingModel.PreloadingStatus.FAILURE */) ?? 0;
        const inProgressCount = (count.get("Pending" /* SDK.PreloadingModel.PreloadingStatus.PENDING */) ?? 0) +
            (count.get("Running" /* SDK.PreloadingModel.PreloadingStatus.RUNNING */) ?? 0);
        const badges = [];
        if (this.#data.currentAttempts.length === 0) {
            badges.push({ type: 'neutral', message: i18nString(UIStrings.badgeNoSpeculativeLoads) });
        }
        if (notTriggeredCount > 0) {
            badges.push({ type: 'neutral', message: i18nString(UIStrings.badgeNotTriggeredWithCount, { n: notTriggeredCount }) });
        }
        if (inProgressCount > 0) {
            badges.push({ type: 'neutral', message: i18nString(UIStrings.badgeInProgressWithCount, { n: inProgressCount }) });
        }
        if (readyCount > 0) {
            badges.push({ type: 'success', count: readyCount });
        }
        if (failureCount > 0) {
            badges.push({ type: 'failure', count: failureCount });
        }
        const revealRuleSetView = () => {
            void Common.Revealer.reveal(new PreloadingHelper.PreloadingForward.RuleSetView(null));
        };
        const revealAttemptViewWithFilter = () => {
            void Common.Revealer.reveal(new PreloadingHelper.PreloadingForward.AttemptViewWithFilter(null));
        };
        return { badges, revealRuleSetView, revealAttemptViewWithFilter };
    }
}
//# sourceMappingURL=UsedPreloadingView.js.map
// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import '../../ui/components/spinners/spinners.js';
import '../../ui/components/tooltips/tooltips.js';
import '../../ui/kit/kit.js';
import * as Host from '../../core/host/host.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as TextEditor from '../../ui/components/text_editor/text_editor.js';
import * as UI from '../../ui/legacy/legacy.js';
import { Directives, html, nothing, render } from '../../ui/lit/lit.js';
import styles from './aiCodeCompletionSummaryToolbar.css.js';
const UIStringsNotTranslate = {
    /**
     * @description Text for recitation notice
     */
    generatedCodeMayBeSubjectToALicense: 'Generated code may be subject to a license',
    /**
     * @description Text for citations
     */
    viewSources: 'View Sources',
};
const lockedString = i18n.i18n.lockedString;
const { widget } = UI.Widget;
function isHttpOrHttps(maybeUrl) {
    try {
        const url = new URL(maybeUrl);
        return url.protocol === 'https:' || url.protocol === 'http:';
    }
    catch {
        return false;
    }
}
export const DEFAULT_SUMMARY_TOOLBAR_VIEW = (input, _output, target) => {
    // `AiCodeCompletionDisclaimer` bundles a loading spinner and requires both tooltip IDs; Sources omits both.
    const { disclaimerTooltipId, spinnerTooltipId, citations } = input;
    const hasDisclaimer = !!(disclaimerTooltipId && spinnerTooltipId);
    const hasCitations = !!(citations && citations.size > 0);
    if (input.aidaAvailability !== "available" /* Host.AidaClient.AidaAccessPreconditions.AVAILABLE */ ||
        (!hasDisclaimer && !hasCitations)) {
        render(nothing, target);
        return;
    }
    const toolbarClasses = Directives.classMap({
        'ai-code-completion-summary-toolbar': true,
        'has-disclaimer': hasDisclaimer,
        'has-recitation-notice': hasCitations,
        'has-top-border': input.hasTopBorder,
    });
    // clang-format off
    const disclaimer = hasDisclaimer ?
        html `<devtools-widget
            ${widget(TextEditor.AiCodeCompletionDisclaimer.AiCodeCompletionDisclaimer, {
            disclaimerTooltipId,
            spinnerTooltipId,
            loading: input.loading,
            disclaimerTextVariant: input.disclaimerTextVariant,
        })} class="disclaimer-widget"></devtools-widget>` : nothing;
    const recitationNotice = hasCitations ?
        html `<div class="ai-code-completion-recitation-notice">
                ${lockedString(UIStringsNotTranslate.generatedCodeMayBeSubjectToALicense)}
                <span class="link"
                    role="link"
                    aria-details=${input.citationsTooltipId}
                    aria-describedby=${input.citationsTooltipId}
                    tabIndex="0">
                  ${lockedString(UIStringsNotTranslate.viewSources)}&nbsp;${lockedString('(' + citations.size + ')')}
                </span>
                <devtools-tooltip
                    id=${input.citationsTooltipId}
                    variant="rich"
                    jslogContext="ai-code-completion-citations"
                ><div class="citations-tooltip-container">
                    ${Directives.repeat(citations, citation => html `<devtools-link
                        tabIndex="0"
                        href=${citation}
                        jslogcontext="ai-code-completion-citations.citation-link">${citation}</devtools-link>`)}</div></devtools-tooltip>
            </div>` : nothing;
    render(html `
        <style>${styles}</style>
        <div class=${toolbarClasses}>
          ${disclaimer}
          ${recitationNotice}
        </div>
        `, target);
    // clang-format on
};
export class AiCodeCompletionSummaryToolbar extends UI.Widget.Widget {
    #view;
    #disclaimerTooltipId;
    #spinnerTooltipId;
    #citationsTooltipId = '';
    #citations = new Set();
    #loading = false;
    #hasTopBorder = false;
    #disclaimerTextVariant;
    #aidaAvailability;
    #boundOnAidaAvailabilityChange;
    constructor(propsOrElement, view) {
        super(propsOrElement instanceof HTMLElement ? propsOrElement : undefined);
        this.#boundOnAidaAvailabilityChange = this.#onAidaAvailabilityChange.bind(this);
        this.#view = view ?? DEFAULT_SUMMARY_TOOLBAR_VIEW;
        if (propsOrElement && !(propsOrElement instanceof HTMLElement)) {
            this.#disclaimerTooltipId = propsOrElement.disclaimerTooltipId;
            this.#spinnerTooltipId = propsOrElement.spinnerTooltipId;
            this.#citationsTooltipId = propsOrElement.citationsTooltipId;
            this.#hasTopBorder = propsOrElement.hasTopBorder ?? false;
            this.#disclaimerTextVariant = propsOrElement.disclaimerTextVariant;
        }
        this.requestUpdate();
    }
    set disclaimerTooltipId(value) {
        if (this.#disclaimerTooltipId === value) {
            return;
        }
        this.#disclaimerTooltipId = value;
        this.requestUpdate();
    }
    set spinnerTooltipId(value) {
        if (this.#spinnerTooltipId === value) {
            return;
        }
        this.#spinnerTooltipId = value;
        this.requestUpdate();
    }
    set citationsTooltipId(value) {
        if (this.#citationsTooltipId === value) {
            return;
        }
        this.#citationsTooltipId = value;
        this.requestUpdate();
    }
    set hasTopBorder(value) {
        if (this.#hasTopBorder === value) {
            return;
        }
        this.#hasTopBorder = value;
        this.requestUpdate();
    }
    set disclaimerTextVariant(value) {
        if (this.#disclaimerTextVariant === value) {
            return;
        }
        this.#disclaimerTextVariant = value;
        this.requestUpdate();
    }
    set loading(loading) {
        if (this.#loading !== loading) {
            this.setLoading(loading);
        }
    }
    set citations(citations) {
        const next = [...citations].filter(isHttpOrHttps);
        if (next.length === 0) {
            if (this.#citations.size > 0) {
                this.clearCitations();
            }
            return;
        }
        const nextSet = new Set(next);
        if ([...this.#citations].some(c => !nextSet.has(c))) {
            this.clearCitations();
            this.updateCitations(next);
            return;
        }
        const added = next.filter(c => !this.#citations.has(c));
        if (added.length > 0) {
            this.updateCitations(added);
        }
    }
    #updateAidaAvailability(aidaAvailability) {
        if (aidaAvailability !== this.#aidaAvailability) {
            this.#aidaAvailability = aidaAvailability;
            this.requestUpdate();
        }
    }
    #onAidaAvailabilityChange(ev) {
        this.#updateAidaAvailability(ev.data);
    }
    setLoading(loading) {
        this.#loading = loading;
        this.requestUpdate();
    }
    updateCitations(citations) {
        for (const citation of citations) {
            if (isHttpOrHttps(citation)) {
                this.#citations.add(citation);
            }
        }
        this.requestUpdate();
    }
    clearCitations() {
        this.#citations.clear();
        this.requestUpdate();
    }
    performUpdate() {
        this.#view({
            disclaimerTooltipId: this.#disclaimerTooltipId,
            spinnerTooltipId: this.#spinnerTooltipId,
            citations: this.#citations,
            citationsTooltipId: this.#citationsTooltipId,
            loading: this.#loading,
            hasTopBorder: this.#hasTopBorder,
            aidaAvailability: this.#aidaAvailability,
            disclaimerTextVariant: this.#disclaimerTextVariant,
        }, undefined, this.contentElement);
    }
    wasShown() {
        super.wasShown();
        Host.AidaClient.HostConfigTracker.instance().addEventListener("aidaAvailabilityChanged" /* Host.AidaClient.Events.AIDA_AVAILABILITY_CHANGED */, this.#boundOnAidaAvailabilityChange);
        const initialAvailability = Host.AidaClient.HostConfigTracker.instance().aidaAvailability;
        if (initialAvailability !== undefined) {
            this.#updateAidaAvailability(initialAvailability);
        }
    }
    willHide() {
        super.willHide();
        Host.AidaClient.HostConfigTracker.instance().removeEventListener("aidaAvailabilityChanged" /* Host.AidaClient.Events.AIDA_AVAILABILITY_CHANGED */, this.#boundOnAidaAvailabilityChange);
    }
}
//# sourceMappingURL=AiCodeCompletionSummaryToolbar.js.map
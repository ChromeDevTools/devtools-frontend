// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import '../../ui/components/spinners/spinners.js';
import '../../ui/components/tooltips/tooltips.js';
import '../../ui/kit/kit.js';

import type * as Common from '../../core/common/common.js';
import * as Host from '../../core/host/host.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as TextEditor from '../../ui/components/text_editor/text_editor.js';
import * as UI from '../../ui/legacy/legacy.js';
import {Directives, html, nothing, render} from '../../ui/lit/lit.js';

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
} as const;

const lockedString = i18n.i18n.lockedString;
const {widget} = UI.Widget;

export interface AiCodeCompletionSummaryToolbarProps {
  citationsTooltipId: string;
  disclaimerTooltipId?: string;
  spinnerTooltipId?: string;
  hasTopBorder?: boolean;
  disclaimerTextVariant?: TextEditor.AiCodeCompletionDisclaimer.DisclaimerTextVariant;
}

export interface ViewInput {
  disclaimerTooltipId?: string;
  spinnerTooltipId?: string;
  citations?: Set<string>;
  citationsTooltipId: string;
  loading: boolean;
  hasTopBorder: boolean;
  aidaAvailability?: Host.AidaClient.AidaAccessPreconditions;
  disclaimerTextVariant?: TextEditor.AiCodeCompletionDisclaimer.DisclaimerTextVariant;
}

export type View = (input: ViewInput, output: undefined, target: HTMLElement) => void;

function isHttpOrHttps(maybeUrl: string): boolean {
  try {
    const url = new URL(maybeUrl);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

export const DEFAULT_SUMMARY_TOOLBAR_VIEW: View = (input, _output, target) => {
  // `AiCodeCompletionDisclaimer` bundles a loading spinner and requires both tooltip IDs; Sources omits both.
  const {disclaimerTooltipId, spinnerTooltipId, citations} = input;
  const hasDisclaimer = !!(disclaimerTooltipId && spinnerTooltipId);
  const hasCitations = !!(citations && citations.size > 0);
  if (input.aidaAvailability !== Host.AidaClient.AidaAccessPreconditions.AVAILABLE ||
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
    html`<devtools-widget
            ${widget(TextEditor.AiCodeCompletionDisclaimer.AiCodeCompletionDisclaimer, {
      disclaimerTooltipId,
      spinnerTooltipId,
      loading: input.loading,
      disclaimerTextVariant: input.disclaimerTextVariant,
    })} class="disclaimer-widget"></devtools-widget>` : nothing;

  const recitationNotice = hasCitations ?
    html`<div class="ai-code-completion-recitation-notice">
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
                    ${Directives.repeat(citations, citation => html`<devtools-link
                        tabIndex="0"
                        href=${citation}
                        jslogcontext="ai-code-completion-citations.citation-link">${citation}</devtools-link>`)}</div></devtools-tooltip>
            </div>` : nothing;

  render(
    html`
        <style>${styles}</style>
        <div class=${toolbarClasses}>
          ${disclaimer}
          ${recitationNotice}
        </div>
        `, target);
  // clang-format on
};

export class AiCodeCompletionSummaryToolbar extends UI.Widget.Widget {
  readonly #view: View;

  #disclaimerTooltipId?: string;
  #spinnerTooltipId?: string;
  #citationsTooltipId = '';
  #citations = new Set<string>();
  #loading = false;
  #hasTopBorder = false;
  #disclaimerTextVariant?: TextEditor.AiCodeCompletionDisclaimer.DisclaimerTextVariant;

  #aidaAvailability?: Host.AidaClient.AidaAccessPreconditions;
  #boundOnAidaAvailabilityChange:
      (ev: Common.EventTarget.EventTargetEvent<Host.AidaClient.AidaAccessPreconditions>) => void;

  constructor(propsOrElement?: AiCodeCompletionSummaryToolbarProps|HTMLElement, view?: View) {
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

  set disclaimerTooltipId(value: string|undefined) {
    if (this.#disclaimerTooltipId === value) {
      return;
    }
    this.#disclaimerTooltipId = value;
    this.requestUpdate();
  }

  set spinnerTooltipId(value: string|undefined) {
    if (this.#spinnerTooltipId === value) {
      return;
    }
    this.#spinnerTooltipId = value;
    this.requestUpdate();
  }

  set citationsTooltipId(value: string) {
    if (this.#citationsTooltipId === value) {
      return;
    }
    this.#citationsTooltipId = value;
    this.requestUpdate();
  }

  set hasTopBorder(value: boolean) {
    if (this.#hasTopBorder === value) {
      return;
    }
    this.#hasTopBorder = value;
    this.requestUpdate();
  }

  set disclaimerTextVariant(value: TextEditor.AiCodeCompletionDisclaimer.DisclaimerTextVariant|undefined) {
    if (this.#disclaimerTextVariant === value) {
      return;
    }
    this.#disclaimerTextVariant = value;
    this.requestUpdate();
  }

  set loading(loading: boolean) {
    if (this.#loading !== loading) {
      this.setLoading(loading);
    }
  }

  set citations(citations: ReadonlySet<string>) {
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

  #updateAidaAvailability(aidaAvailability: Host.AidaClient.AidaAccessPreconditions): void {
    if (aidaAvailability !== this.#aidaAvailability) {
      this.#aidaAvailability = aidaAvailability;
      this.requestUpdate();
    }
  }

  #onAidaAvailabilityChange(ev: Common.EventTarget.EventTargetEvent<Host.AidaClient.AidaAccessPreconditions>): void {
    this.#updateAidaAvailability(ev.data);
  }

  setLoading(loading: boolean): void {
    this.#loading = loading;
    this.requestUpdate();
  }

  updateCitations(citations: string[]): void {
    for (const citation of citations) {
      if (isHttpOrHttps(citation)) {
        this.#citations.add(citation);
      }
    }
    this.requestUpdate();
  }

  clearCitations(): void {
    this.#citations.clear();
    this.requestUpdate();
  }

  override performUpdate(): void {
    this.#view({
      disclaimerTooltipId: this.#disclaimerTooltipId,
      spinnerTooltipId: this.#spinnerTooltipId,
      citations: this.#citations,
      citationsTooltipId: this.#citationsTooltipId,
      loading: this.#loading,
      hasTopBorder: this.#hasTopBorder,
      aidaAvailability: this.#aidaAvailability,
      disclaimerTextVariant: this.#disclaimerTextVariant,
    },
               undefined, this.contentElement);
  }

  override wasShown(): void {
    super.wasShown();
    Host.AidaClient.HostConfigTracker.instance().addEventListener(
        Host.AidaClient.Events.AIDA_AVAILABILITY_CHANGED, this.#boundOnAidaAvailabilityChange);
    const initialAvailability = Host.AidaClient.HostConfigTracker.instance().aidaAvailability;
    if (initialAvailability !== undefined) {
      this.#updateAidaAvailability(initialAvailability);
    }
  }

  override willHide(): void {
    super.willHide();
    Host.AidaClient.HostConfigTracker.instance().removeEventListener(
        Host.AidaClient.Events.AIDA_AVAILABILITY_CHANGED, this.#boundOnAidaAvailabilityChange);
  }
}

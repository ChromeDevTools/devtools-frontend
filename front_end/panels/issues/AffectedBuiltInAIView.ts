// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as i18n from '../../core/i18n/i18n.js';
import type * as Platform from '../../core/platform/platform.js';
import type * as Protocol from '../../generated/protocol.js';
import type * as IssuesManager from '../../models/issues_manager/issues_manager.js';
import {html, nothing, render} from '../../ui/lit/lit.js';

import {AffectedResourcesView} from './AffectedResourcesView.js';
import type {IssueView} from './IssueView.js';

const UIStrings = {
  /**
   * @description Label in the Issues panel for the number of affected Built-in AI API calls.
   */
  nApiCalls: '{n, plural, =1 {# API call} other {# API calls}}',
  /**
   * @description Column header in the Issues panel for the Built-in AI API name.
   */
  api: 'API',
  /**
   * @description Column header in the Issues panel for the requested source language tag.
   */
  sourceLanguage: 'Source language',
  /**
   * @description Column header in the Issues panel for the requested target language tag.
   */
  targetLanguage: 'Target language',
} as const;
const str_ = i18n.i18n.registerUIStrings('panels/issues/AffectedBuiltInAIView.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);

export interface BuiltInAIRow {
  api: Protocol.Audits.BuiltInAIApi;
  sourceLanguage?: string;
  targetLanguage?: string;
}

export interface ViewInput {
  rows: readonly BuiltInAIRow[];
  showSourceLanguage: boolean;
  showTargetLanguage: boolean;
}

export type View = (input: ViewInput, output: undefined, target: HTMLElement) => void;

export const DEFAULT_VIEW: View = (input, _output, target) => {
  // clang-format off
  render(html`
    <tr>
      <td class="affected-resource-header">${i18nString(UIStrings.api)}</td>
      ${input.showSourceLanguage ?
        html`<td class="affected-resource-header">${i18nString(UIStrings.sourceLanguage)}</td>` : nothing}
      ${input.showTargetLanguage ?
        html`<td class="affected-resource-header">${i18nString(UIStrings.targetLanguage)}</td>` : nothing}
    </tr>
    ${input.rows.map(row => html`
      <tr class="affected-resource-directive">
        <td>${row.api}</td>
        ${input.showSourceLanguage ? html`<td>${row.sourceLanguage ?? ''}</td>` : nothing}
        ${input.showTargetLanguage ? html`<td>${row.targetLanguage ?? ''}</td>` : nothing}
      </tr>
    `)}
  `, target);
  // clang-format on
};

export class AffectedBuiltInAIView extends AffectedResourcesView {
  readonly #view: View;

  constructor(parent: IssueView, issue: IssuesManager.IssueAggregator.AggregatedIssue, jslogContext: string,
              view: View = DEFAULT_VIEW) {
    super(parent, issue, jslogContext);
    this.#view = view;
  }

  protected override getResourceNameWithCount(count: number): Platform.UIString.LocalizedString {
    return i18nString(UIStrings.nApiCalls, {n: count});
  }

  override update(): void {
    const rows = Array.from(this.issue.getBuiltInAIIssues(), (issue): BuiltInAIRow => {
      const details = issue.details();
      return {
        api: details.api,
        sourceLanguage: details.sourceLanguage,
        targetLanguage: details.targetLanguage,
      };
    });
    const showSourceLanguage = rows.some(row => Boolean(row.sourceLanguage));
    const showTargetLanguage = rows.some(row => Boolean(row.targetLanguage));
    this.#view({rows, showSourceLanguage, showTargetLanguage}, undefined, this.affectedResources);
    this.updateAffectedResourceCount(rows.length);
  }
}

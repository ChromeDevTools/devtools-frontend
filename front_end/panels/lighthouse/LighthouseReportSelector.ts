// Copyright 2018 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as Common from '../../core/common/common.js';
import * as i18n from '../../core/i18n/i18n.js';
import type * as LighthouseModel from '../../models/lighthouse/lighthouse.js';
import * as UI from '../../ui/legacy/legacy.js';
import {Directives, html, type LitTemplate, render} from '../../ui/lit/lit.js';
import * as VisualLogging from '../../ui/visual_logging/visual_logging.js';

const {repeat} = Directives;

const UIStrings = {
  /**
   * @description Title of combo box in the Lighthouse report selector.
   */
  reports: 'Reports',
  /**
   * @description Label for new report item in the Lighthouse report selector.
   */
  newReport: '(new report)',
} as const;
const str_ = i18n.i18n.registerUIStrings('panels/lighthouse/LighthouseReportSelector.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);

/**
 * The `<option>` value of the "(new report)" item.
 */
const NEW_REPORT_VALUE = '';

export interface ReportSelectorItemInput {
  id: number;
  label: string;
}

export interface ReportSelectorInput {
  /**
   * The reports, newest first.
   */
  items: ReportSelectorItemInput[];
  /**
   * The id of the selected report, or `null` if "(new report)" is selected.
   */
  selectedId: number|null;
  onSelect: (id: number|null) => void;
}

/**
 * Renders the report `<select>` of the Lighthouse panel toolbar. The reports
 * come first, followed by the "(new report)" item.
 */
export function renderReportSelector(input: ReportSelectorInput): LitTemplate {
  const onChange = (event: Event): void => {
    const {value} = event.target as HTMLSelectElement;
    input.onSelect(value === NEW_REPORT_VALUE ? null : Number(value));
  };
  // clang-format off
  return html`
    <select
      class="lighthouse-report"
      title=${i18nString(UIStrings.reports)}
      aria-label=${i18nString(UIStrings.reports)}
      ?disabled=${input.items.length === 0}
      jslog=${VisualLogging.dropDown('reports').track({change: true})}
      @change=${onChange}
    >
      ${repeat(input.items, item => item.id, item => html`
        <option value=${item.id} .selected=${item.id === input.selectedId}>${item.label}</option>`)}
      <option value=${NEW_REPORT_VALUE} .selected=${input.selectedId === null}>
        ${i18nString(UIStrings.newReport)}
      </option>
    </select>`;
  // clang-format on
}

export type View = (input: ReportSelectorInput, output: undefined, target: HTMLElement) => void;

export const REPORT_SELECTOR_TOOLBAR_VIEW: View = (input, _output, target) => {
  render(renderReportSelector(input), target, {container: {classes: ['toolbar-item']}});
};

export class ReportSelector {
  readonly #renderNewLighthouseView: () => void;
  readonly #view: View;
  readonly #toolbarItem = new UI.Toolbar.ToolbarItem(document.createElement('div'));
  #items: Item[] = [];
  #selectedItem: Item|null = null;

  constructor(renderNewLighthouseView: () => void, view: View = REPORT_SELECTOR_TOOLBAR_VIEW) {
    this.#renderNewLighthouseView = renderNewLighthouseView;
    this.#view = view;
    this.#render();
  }

  #render(): void {
    this.#view(
        {
          items: this.#items.map(item => ({id: item.id, label: item.label})),
          selectedId: this.#selectedItem ? this.#selectedItem.id : null,
          onSelect: id => {
            const item = this.#items.find(candidate => candidate.id === id) ?? null;
            this.#selectedItem = item;
            if (item) {
              item.select();
            } else {
              this.#renderNewLighthouseView();
            }
            this.#render();
          },
        },
        undefined,
        this.#toolbarItem.element,
    );
  }

  hasItems(): boolean {
    return this.#items.length > 0;
  }

  comboBox(): UI.Toolbar.ToolbarItem {
    return this.#toolbarItem;
  }

  prepend(item: Item): void {
    this.#items = [item, ...this.#items];
    this.#selectedItem = item;
    this.#render();
    item.select();
  }

  clearAll(): void {
    this.#items = [];
    this.#selectedItem = null;
    this.#render();
  }

  selectNewReport(): void {
    this.#selectedItem = null;
    this.#render();
  }

  selectReport(report: LighthouseModel.ReporterTypes.ReportJSON): void {
    const item = this.#items.find(candidate => candidate.report === report);
    if (item) {
      this.#selectedItem = item;
      this.#render();
      item.select();
    }
  }
}

let nextItemId = 0;

export class Item {
  readonly #renderReport: () => void;
  readonly #showLandingCallback: () => void;
  readonly id: number;
  readonly label: string;
  readonly report: LighthouseModel.ReporterTypes.ReportJSON;

  constructor(
      lighthouseResult: LighthouseModel.ReporterTypes.ReportJSON, renderReport: () => void,
      showLandingCallback: () => void) {
    this.id = nextItemId++;
    this.report = lighthouseResult;
    this.#renderReport = renderReport;
    this.#showLandingCallback = showLandingCallback;

    const url = new Common.ParsedURL.ParsedURL(lighthouseResult.finalDisplayedUrl);
    const timestamp = lighthouseResult.fetchTime;
    this.label = `${new Date(timestamp).toLocaleTimeString()} - ${url.domain()}`;
  }

  select(): void {
    this.#renderReport();
  }

  delete(): void {
    this.#showLandingCallback();
  }
}

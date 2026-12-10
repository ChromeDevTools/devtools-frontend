// Copyright 2018 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import * as Common from '../../core/common/common.js';
import * as i18n from '../../core/i18n/i18n.js';
import { Directives, html } from '../../ui/lit/lit.js';
import * as VisualLogging from '../../ui/visual_logging/visual_logging.js';
const { repeat } = Directives;
const UIStrings = {
    /**
     * @description Title of combo box in the Lighthouse report selector.
     */
    reports: 'Reports',
    /**
     * @description Label for new report item in the Lighthouse report selector.
     */
    newReport: '(new report)',
};
const str_ = i18n.i18n.registerUIStrings('panels/lighthouse/LighthouseReportSelector.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);
/**
 * The `<option>` value of the "(new report)" item.
 */
const NEW_REPORT_VALUE = '';
/**
 * Renders the report `<select>` of the Lighthouse panel toolbar. The reports
 * come first, followed by the "(new report)" item.
 */
export function renderReportSelector(input) {
    const onChange = (event) => {
        const { value } = event.target;
        input.onSelect(value === NEW_REPORT_VALUE ? null : Number(value));
    };
    // clang-format off
    return html `
    <select
      class="lighthouse-report"
      title=${i18nString(UIStrings.reports)}
      aria-label=${i18nString(UIStrings.reports)}
      ?disabled=${input.items.length === 0}
      jslog=${VisualLogging.dropDown('reports').track({ change: true })}
      @change=${onChange}
    >
      ${repeat(input.items, item => item.id, item => html `
        <option value=${item.id} .selected=${item.id === input.selectedId}>${item.label}</option>`)}
      <option value=${NEW_REPORT_VALUE} .selected=${input.selectedId === null}>
        ${i18nString(UIStrings.newReport)}
      </option>
    </select>`;
    // clang-format on
}
/**
 * Keeps the list of Lighthouse reports and the selected report. The Lighthouse
 * panel renders it with `renderReportSelector()`.
 */
export class ReportSelector {
    #renderNewLighthouseView;
    #items = [];
    #selectedItem = null;
    constructor(renderNewLighthouseView) {
        this.#renderNewLighthouseView = renderNewLighthouseView;
    }
    hasItems() {
        return this.#items.length > 0;
    }
    /**
     * Returns the reports, newest first.
     */
    items() {
        return this.#items;
    }
    /**
     * Returns the selected report, or `null` if "(new report)" is selected.
     */
    selectedItem() {
        return this.#selectedItem;
    }
    /**
     * Selects the report with the given id, or "(new report)" if `id` is `null`,
     * and shows it.
     */
    select(id) {
        const item = this.#items.find(item => item.id === id) ?? null;
        this.#selectedItem = item;
        if (item) {
            item.select();
        }
        else {
            this.#renderNewLighthouseView();
        }
    }
    prepend(item) {
        this.#items = [item, ...this.#items];
        this.#selectedItem = item;
        item.select();
    }
    clearAll() {
        this.#items = [];
        this.#selectedItem = null;
    }
    selectNewReport() {
        this.#selectedItem = null;
    }
    selectReport(report) {
        const item = this.#items.find(item => item.report === report);
        if (item) {
            this.#selectedItem = item;
            item.select();
        }
    }
}
let nextItemId = 0;
export class Item {
    #renderReport;
    #showLandingCallback;
    id;
    label;
    report;
    constructor(lighthouseResult, renderReport, showLandingCallback) {
        this.id = nextItemId++;
        this.report = lighthouseResult;
        this.#renderReport = renderReport;
        this.#showLandingCallback = showLandingCallback;
        const url = new Common.ParsedURL.ParsedURL(lighthouseResult.finalDisplayedUrl);
        const timestamp = lighthouseResult.fetchTime;
        this.label = `${new Date(timestamp).toLocaleTimeString()} - ${url.domain()}`;
    }
    select() {
        this.#renderReport();
    }
    delete() {
        this.#showLandingCallback();
    }
}
//# sourceMappingURL=LighthouseReportSelector.js.map
// Copyright 2018 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import * as Common from '../../core/common/common.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as UI from '../../ui/legacy/legacy.js';
import { Directives, html, render } from '../../ui/lit/lit.js';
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
export const REPORT_SELECTOR_TOOLBAR_VIEW = (input, _output, target) => {
    render(renderReportSelector(input), target, { container: { classes: ['toolbar-item'] } });
};
export class ReportSelector {
    #renderNewLighthouseView;
    #view;
    #toolbarItem = new UI.Toolbar.ToolbarItem(document.createElement('div'));
    #items = [];
    #selectedItem = null;
    constructor(renderNewLighthouseView, view = REPORT_SELECTOR_TOOLBAR_VIEW) {
        this.#renderNewLighthouseView = renderNewLighthouseView;
        this.#view = view;
        this.#render();
    }
    #render() {
        this.#view({
            items: this.#items.map(item => ({ id: item.id, label: item.label })),
            selectedId: this.#selectedItem ? this.#selectedItem.id : null,
            onSelect: id => {
                const item = this.#items.find(candidate => candidate.id === id) ?? null;
                this.#selectedItem = item;
                if (item) {
                    item.select();
                }
                else {
                    this.#renderNewLighthouseView();
                }
                this.#render();
            },
        }, undefined, this.#toolbarItem.element);
    }
    hasItems() {
        return this.#items.length > 0;
    }
    comboBox() {
        return this.#toolbarItem;
    }
    prepend(item) {
        this.#items = [item, ...this.#items];
        this.#selectedItem = item;
        this.#render();
        item.select();
    }
    clearAll() {
        this.#items = [];
        this.#selectedItem = null;
        this.#render();
    }
    selectNewReport() {
        this.#selectedItem = null;
        this.#render();
    }
    selectReport(report) {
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
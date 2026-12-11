// Copyright 2017 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import * as Common from '../../core/common/common.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as Trace from '../../models/trace/trace.js';
import * as DataGrid from '../../ui/legacy/components/data_grid/data_grid.js';
import { Directives, html, nothing } from '../../ui/lit/lit.js';
import * as VisualLogging from '../../ui/visual_logging/visual_logging.js';
import { Category, IsLong } from './TimelineFilters.js';
import { selectionIsEvent } from './TimelineSelection.js';
import { DEFAULT_VIEW, TimelineTreeView } from './TimelineTreeView.js';
import { TimelineUIUtils } from './TimelineUIUtils.js';
function renderNodeDetails(details) {
    return html `${Directives.until(details, nothing)}`;
}
function renderFilterToolbar(input) {
    // clang-format off
    return html `
    <select title=${i18nString(UIStrings.durationFilter)}
        aria-label=${i18nString(UIStrings.durationFilter)}
        jslog=${VisualLogging.dropDown('duration').track({ change: true })}
        @change=${(event) => {
        const duration = event.target.value;
        input.onDurationChange(parseInt(duration, 10));
    }}>
      ${input.durationPresetsMs.map(durationMs => html `
        <option value=${String(durationMs)}
            .selected=${durationMs === input.selectedDurationMs}
            jslog=${VisualLogging.item(String(durationMs)).track({ click: true })}>
          ${durationMs ? `≥ ${i18n.TimeUtilities.millisToString(durationMs)}` : i18nString(UIStrings.all)}
        </option>
      `)}
    </select>
    ${Object.entries(input.categories).map(([categoryName, category]) => category.visible ? html `
      <devtools-checkbox
          .checked=${!category.hidden}
          jslog=${VisualLogging.toggle().track({ change: true }).context(categoryName)}
          @change=${(event) => {
        const checkBox = event.target;
        input.onCategoryChange(categoryName, checkBox.checked);
    }}>
        ${category.title}
      </devtools-checkbox>
    ` : nothing)}
  `;
    // clang-format on
}
const UIStrings = {
    /**
     * @description Column header for start time in the event log tree view of the
     * Performance panel.
     */
    startTime: 'Start time',
    /**
     * @description Screen reader label for a select box that filters the event
     * log by duration in the Performance panel.
     */
    durationFilter: 'Duration filter',
    /**
     * @description Option in the duration filter dropdown to show all events in
     * the event log of the Performance panel.
     */
    all: 'All',
};
const str_ = i18n.i18n.registerUIStrings('panels/timeline/EventsTimelineTreeView.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);
export class EventsTimelineTreeView extends TimelineTreeView {
    filtersControl;
    #delegate;
    currentTree;
    #eventToTreeNode = new WeakMap();
    constructor(elementOrDelegate, delegateOrView, view = DEFAULT_VIEW) {
        const element = elementOrDelegate instanceof HTMLElement ? elementOrDelegate : undefined;
        const delegate = elementOrDelegate && !(elementOrDelegate instanceof HTMLElement) ?
            elementOrDelegate :
            (typeof delegateOrView === 'object' ? delegateOrView : undefined);
        const resolvedView = typeof delegateOrView === 'function' ? delegateOrView : view;
        super(element, `${VisualLogging.pane('event-log').track({ resize: true })}`, resolvedView);
        this.filtersControl = new Filters();
        this.filtersControl.addEventListener("FilterChanged" /* Events.FILTER_CHANGED */, this.onFilterChanged, this);
        this.init();
        this.#delegate = delegate;
        this.dataGrid.markColumnAsSortedBy('start-time', DataGrid.DataGrid.Order.Ascending);
        this.detailsSidebarVisible = true;
    }
    set delegate(delegate) {
        this.#delegate = delegate;
    }
    filters() {
        return [...super.filters(), ...this.filtersControl.filters()];
    }
    set activeSelection(selection) {
        super.activeSelection = selection;
        if (selectionIsEvent(selection)) {
            this.selectEvent(selection.event, true);
        }
    }
    buildTree() {
        this.#eventToTreeNode = new WeakMap();
        this.currentTree = this.buildTopDownTree(true, null);
        return this.currentTree;
    }
    indexTreeNode(node) {
        if (node.event) {
            this.#eventToTreeNode.set(node.event, node);
        }
    }
    dataGridNodeForEvent(event) {
        const node = this.#eventToTreeNode.get(event);
        return (node && this.dataGridNodeForTreeNode(node)) ?? null;
    }
    onFilterChanged() {
        const lastSelectedNode = this.lastSelectedNode();
        const selectedEvent = lastSelectedNode?.event;
        this.refreshTree();
        if (selectedEvent) {
            this.selectEvent(selectedEvent, false);
        }
        this.requestUpdate();
    }
    selectEvent(event, expand) {
        const node = this.#eventToTreeNode.get(event);
        if (!node) {
            return;
        }
        this.selectProfileNode(node, false);
        if (expand) {
            this.dataGridNodeForTreeNode(node)?.expand();
        }
    }
    populateColumns(columns) {
        columns.push({
            id: 'start-time',
            title: i18nString(UIStrings.startTime),
            width: '80px',
            fixedWidth: true,
            sortable: true,
        });
        super.populateColumns(columns);
        columns.filter(c => c.fixedWidth).forEach(c => {
            c.width = '80px';
        });
    }
    toolbarItems() {
        return this.filtersControl.toolbarItems();
    }
    detailsForNode(node) {
        const parsedTrace = this.parsedTrace;
        if (!parsedTrace) {
            return null;
        }
        const traceEvent = node.event;
        if (!traceEvent) {
            return null;
        }
        return renderNodeDetails(TimelineUIUtils.buildTraceEventDetails(parsedTrace, traceEvent, this.linkifier, false, null));
    }
    onHover(node) {
        this.#delegate?.highlightEvent(node?.event ?? null);
    }
}
export class Filters extends Common.ObjectWrapper.ObjectWrapper {
    categoryFilter;
    durationFilter;
    #filters;
    #selectedDurationMs = 0;
    constructor() {
        super();
        this.categoryFilter = new Category();
        this.durationFilter = new IsLong();
        this.#filters = [this.categoryFilter, this.durationFilter];
    }
    filters() {
        return this.#filters;
    }
    toolbarItems() {
        const categories = Trace.Styles.getCategoryStyles();
        return renderFilterToolbar({
            durationPresetsMs: Filters.durationFilterPresetsMs,
            selectedDurationMs: this.#selectedDurationMs,
            onDurationChange: durationFilterChanged.bind(this),
            categories,
            onCategoryChange: categoriesFilterChanged.bind(this),
        });
        function durationFilterChanged(minimumRecordDuration) {
            this.#selectedDurationMs = minimumRecordDuration;
            this.durationFilter.setMinimumRecordDuration(Trace.Types.Timing.Milli(minimumRecordDuration));
            this.notifyFiltersChanged();
        }
        function categoriesFilterChanged(name, checked) {
            const categories = Trace.Styles.getCategoryStyles();
            categories[name].hidden = !checked;
            this.notifyFiltersChanged();
        }
    }
    notifyFiltersChanged() {
        this.dispatchEventToListeners("FilterChanged" /* Events.FILTER_CHANGED */);
    }
    static durationFilterPresetsMs = [0, 1, 15];
}
var Events;
(function (Events) {
    Events["FILTER_CHANGED"] = "FilterChanged";
})(Events || (Events = {}));
//# sourceMappingURL=EventsTimelineTreeView.js.map
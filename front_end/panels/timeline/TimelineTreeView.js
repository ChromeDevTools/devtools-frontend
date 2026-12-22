// Copyright 2015 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import '../../ui/legacy/legacy.js';
import * as Common from '../../core/common/common.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as Platform from '../../core/platform/platform.js';
import * as Trace from '../../models/trace/trace.js';
import * as Tracing from '../../services/tracing/tracing.js';
import * as Buttons from '../../ui/components/buttons/buttons.js';
import * as DataGrid from '../../ui/legacy/components/data_grid/data_grid.js';
import * as Components from '../../ui/legacy/components/utils/utils.js';
import * as UI from '../../ui/legacy/legacy.js';
import * as ThemeSupport from '../../ui/legacy/theme_support/theme_support.js';
import { Directives, html, nothing, render } from '../../ui/lit/lit.js';
import * as VisualLogging from '../../ui/visual_logging/visual_logging.js';
import { ActiveFilters } from './ActiveFilters.js';
import * as Extensions from './extensions/extensions.js';
import { targetForEvent } from './TargetForEvent.js';
import timelineDetailsViewStyles from './timelineDetailsView.css.js';
import { TimelineRegExp } from './TimelineFilters.js';
import { rangeForSelection, } from './TimelineSelection.js';
import timelineTreeViewStyles from './timelineTreeView.css.js';
import { TimelineUIUtils } from './TimelineUIUtils.js';
const UIStrings = {
    /**
     * @description Data grid name for timeline tree view tables in the
     * Performance panel.
     */
    performance: 'Performance',
    /**
     * @description Column header for self time in timeline tree views.
     */
    selfTime: 'Self time',
    /**
     * @description Column header for total time in timeline tree views.
     */
    totalTime: 'Total time',
    /**
     * @description Column header for the activity name in timeline tree views.
     */
    activity: 'Activity',
    /**
     * @description Banner message shown when no tree item is selected for details
     * in the Performance panel.
     */
    selectItemForDetails: 'Select item for details',
    /**
     * @description Percentage format in timeline tree views.
     * @example {20} PH1
     */
    percentPlaceholder: '{PH1} %',
    /**
     * @description Row label for Chrome extensions overhead in timeline tree
     * views.
     */
    chromeExtensionsOverhead: '[`Chrome` extensions overhead]',
    /**
     * @description Row label for V8 runtime overhead in timeline tree views.
     */
    vRuntime: '[`V8` runtime]',
    /**
     * @description Row label for unattributed activity in timeline tree views.
     */
    unattributed: '[unattributed]',
    /**
     * @description Label for the main frame page in grouping options.
     */
    page: 'Page',
    /**
     * @description Option in the grouping dropdown for no grouping in timeline
     * tree views.
     */
    noGrouping: 'No grouping',
    /**
     * @description Option in the grouping dropdown to group by activity in
     * timeline tree views.
     */
    groupByActivity: 'Group by activity',
    /**
     * @description Option in the grouping dropdown to group by category in
     * timeline tree views.
     */
    groupByCategory: 'Group by category',
    /**
     * @description Option in the grouping dropdown to group by domain in timeline
     * tree views.
     */
    groupByDomain: 'Group by domain',
    /**
     * @description Option in the grouping dropdown to group by frame in timeline
     * tree views.
     */
    groupByFrame: 'Group by frame',
    /**
     * @description Option in the grouping dropdown to group by subdomain in
     * timeline tree views.
     */
    groupBySubdomain: 'Group by subdomain',
    /**
     * @description Option in the grouping dropdown to group by URL in timeline
     * tree views.
     */
    groupByUrl: 'Group by URL',
    /**
     * @description Option in the grouping dropdown to group by third parties in
     * timeline tree views.
     */
    groupByThirdParties: 'Group by 3rd parties',
    /**
     * @description Accessible label for the grouping dropdown in timeline tree
     * views.
     */
    groupBy: 'Group by',
    /**
     * @description Title for the heaviest stack sidebar in timeline tree views.
     */
    heaviestStack: 'Heaviest stack',
    /**
     * @description Tooltip for the button to show the heaviest stack sidebar in
     * timeline tree views.
     */
    showHeaviestStack: 'Show heaviest stack',
    /**
     * @description Tooltip for the button to hide the heaviest stack sidebar in
     * timeline tree views.
     */
    hideHeaviestStack: 'Hide heaviest stack',
    /**
     * @description Screen reader announcement when the heaviest stack sidebar is
     * shown in the Performance panel.
     */
    heaviestStackShown: 'Heaviest stack sidebar shown',
    /**
     * @description Screen reader announcement when the heaviest stack sidebar is
     * hidden in the Performance panel.
     */
    heaviestStackHidden: 'Heaviest stack sidebar hidden',
    /**
     * @description Data grid name for heaviest stack tables in the Performance
     * panel.
     */
    timelineStack: 'Timeline stack',
    /**
     * @description Tooltip for the match case search button in timeline tree
     * views.
     */
    matchCase: 'Match case',
    /**
     * @description Tooltip for the regular expression search button in timeline
     * tree views.
     */
    useRegularExpression: 'Use regular expression',
    /**
     * @description Tooltip for the match whole word search button in timeline
     * tree views.
     */
    matchWholeWord: 'Match whole word',
    /**
     * @description Tooltip for the button to switch to the bottom-up view in
     * timeline tree views.
     */
    bottomUp: 'Bottom-up',
    /**
     * @description Accessible label for the button to switch to the bottom-up
     * view in timeline tree views.
     */
    viewBottomUp: 'View bottom-up',
    /**
     * @description Badge text for a 1st party entity in timeline tree views.
     */
    firstParty: '1st party',
    /**
     * @description Badge text for an extension entity in timeline tree views.
     */
    extension: 'Extension',
    /**
     * @description Accessible text indicating the depth level of a row in a hierarchical datagrid.
     * @example {1} PH1
     */
    levelS: 'Level {PH1}',
};
const str_ = i18n.i18n.registerUIStrings('panels/timeline/TimelineTreeView.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);
/**
 * For an overview, read:
 * https://chromium.googlesource.com/devtools/devtools-frontend/+/refs/heads/main/front_end/panels/timeline/README.md#timeline-tree-views
 */
const TimelineTreeViewBase = Common.ObjectWrapper.eventMixin(UI.Widget.VBox);
const { widget } = UI.Widget;
function renderDetailsPlaceholder() {
    return html `<div class="empty-state">${i18nString(UIStrings.selectItemForDetails)}</div>`;
}
function renderGroupBySelect({ options, selected, settingName, onChange }) {
    const selectedLabel = options.find(option => option.value === selected)?.label ?? options[0].label;
    // clang-format off
    return html `<select
      title=${selectedLabel}
      aria-label=${i18nString(UIStrings.groupBy)}
      jslog=${VisualLogging.dropDown().track({ change: true }).context(settingName)}
      @change=${(event) => onChange(event.target.value)}>
    ${options.map(({ label, value }) => html `
      <option value=${value} .selected=${value === selected}
          jslog=${VisualLogging.item(Platform.StringUtilities.toKebabCase(value)).track({ click: true })}>
        ${label}
      </option>`)}
  </select>`;
    // clang-format on
}
function renderToolbarToggle({ title, iconName, toggled, onToggle }) {
    // clang-format off
    return html `<devtools-button class="toolbar-button"
      jslog=${VisualLogging.toggle().track({ click: true }).context(iconName)}
      .data=${{
        variant: "icon_toggle" /* Buttons.Button.Variant.ICON_TOGGLE */,
        iconName,
        toggledIconName: iconName,
        toggleType: "primary-toggle" /* Buttons.Button.ToggleType.PRIMARY */,
        toggled,
        title,
        accessibleLabel: title,
    }}
      @click=${onToggle}></devtools-button>`;
    // clang-format on
}
export const DEFAULT_VIEW = (input, _output, target) => {
    // clang-format off
    const dataGrid = html `<div class="vbox flex-auto"
      ${widget(DataGrid.DataGrid.DataGridWidget, { dataGrid: input.dataGrid })}></div>`;
    // clang-format on
    const sidebarGlyph = input.detailsSidebarVisible ? 'right-panel-close' : 'right-panel-open';
    const sidebarTitle = input.detailsSidebarVisible ? i18nString(UIStrings.hideHeaviestStack) : i18nString(UIStrings.showHeaviestStack);
    // clang-format off
    render(input.showing === false ? nothing : html `
    <style>${timelineTreeViewStyles}</style>
    <style>${timelineDetailsViewStyles}</style>
    ${input.compactMode ? dataGrid : html `
      <devtools-split-view direction="column" sidebar-position="second"
          name="timeline-tree-view-details-split-widget"
          show=${input.detailsSidebarVisible ? 'both' : 'main'}>
        <div slot="main" class="vbox flex-auto">
          <devtools-toolbar jslog=${VisualLogging.toolbar()} wrappable>
            ${input.showFilterControls ? html `
              ${renderToolbarToggle({
        title: i18nString(UIStrings.matchCase),
        iconName: 'match-case',
        toggled: input.matchCase,
        onToggle: input.onMatchCaseToggled,
    })}
              ${renderToolbarToggle({
        title: i18nString(UIStrings.useRegularExpression),
        iconName: 'regular-expression',
        toggled: input.regex,
        onToggle: input.onRegexToggled,
    })}
              ${renderToolbarToggle({
        title: i18nString(UIStrings.matchWholeWord),
        iconName: 'match-whole-word',
        toggled: input.wholeWord,
        onToggle: input.onWholeWordToggled,
    })}
              <devtools-toolbar-input type="filter"
                  .value=${input.textFilterValue}
                  @change=${(event) => input.onTextFilterChanged(event.detail)}>
              </devtools-toolbar-input>` : nothing}
            ${input.groupBy ? renderGroupBySelect(input.groupBy) : nothing}
            ${input.toolbarItems}
            ${input.showDetailsSidebarToggle ? html `
              <div class="toolbar-spacer"></div>
              <devtools-button class="toolbar-button"
                  jslog=${VisualLogging.toggleSubpane('sidebar').track({ click: true })}
                  .data=${{
        variant: "icon" /* Buttons.Button.Variant.ICON */,
        iconName: sidebarGlyph,
        title: sidebarTitle,
        accessibleLabel: sidebarTitle,
    }}
                  @click=${input.onDetailsSidebarToggled}></devtools-button>` : nothing}
          </devtools-toolbar>
          ${dataGrid}
        </div>
        <div slot="sidebar" class="vbox flex-auto timeline-details-view timeline-details-view-body">
          ${input.details ?? renderDetailsPlaceholder()}
        </div>
      </devtools-split-view>`}`, target, { container: { classes: input.showing === false ? [] : ['timeline-tree-view'], attributes: { jslog: input.jslog } } });
    // clang-format on
};
const { classMap, ifDefined, repeat, styleMap } = Directives;
export var CellKind;
(function (CellKind) {
    CellKind["NAME"] = "name";
    CellKind["VALUE"] = "value";
})(CellKind || (CellKind = {}));
function renderNameCell(input, output) {
    const link = input.topCallFrameLink ? TimelineUIUtils.linkifyTopCallFrame(input.topCallFrameLink.event, input.topCallFrameLink.target, input.topCallFrameLink.linkifier, input.topCallFrameLink.isFreshOrEnhanced, input.topCallFrameLink.maxLength) :
        null;
    if (output) {
        output.appendContextMenuItems = link ? contextMenu => contextMenu.appendApplicableItems(link) : undefined;
    }
    // clang-format off
    return html `
    <div class="name-container">
      <div class="activity-icon-container">
        <div class="activity-icon"
            aria-label=${ifDefined(input.iconLabel)}
            style=${styleMap({ backgroundColor: input.iconColor })}></div>
      </div>
      <div class="activity-name">${input.name}</div>
      ${input.badge ? html `
        <div class="entity-badge" aria-label=${input.badge}>${input.badge}</div>` : nothing}
      ${link ? html `<div class="activity-link">${link}</div>` : nothing}
    </div>`;
    // clang-format on
}
function renderBottomUpButton(onClick) {
    // clang-format off
    return html `<devtools-button
      .data=${{
        variant: "icon" /* Buttons.Button.Variant.ICON */,
        iconName: 'account-tree',
        size: "SMALL" /* Buttons.Button.Size.SMALL */,
        title: i18nString(UIStrings.bottomUp),
        accessibleLabel: i18nString(UIStrings.viewBottomUp),
        jslogContext: 'bottom-up',
    }}
      @click=${onClick}></devtools-button>`;
    // clang-format on
}
function renderValueCell(input) {
    // clang-format off
    return html `
    <div class=${classMap({ 'background-bar-text': Boolean(input.barWidth) })}>
      <span>${input.text}</span>
      ${input.percent ? html `<span class="percent-column">${input.percent}</span>` : nothing}
      ${input.onBottomUpButtonClick ? renderBottomUpButton(input.onBottomUpButtonClick) : nothing}
    </div>
    ${input.barWidth ? html `
      <div class="background-bar-container">
        <div class="background-bar" style=${styleMap({ width: input.barWidth })}></div>
      </div>` : nothing}`;
    // clang-format on
}
function renderCell(cell, output) {
    const classes = {
        [`${cell.columnId}-column`]: true,
        disclosure: Boolean(cell.disclosure),
        'numeric-column': cell.kind === "value" /* CellKind.VALUE */,
    };
    const style = cell.leftPadding ? styleMap({ 'padding-left': `${cell.leftPadding}px` }) : nothing;
    const jslog = VisualLogging.tableCell().track({ click: true }).context(Platform.StringUtilities.toKebabCase(cell.columnId));
    switch (cell.kind) {
        case "name" /* CellKind.NAME */:
            // clang-format off
            return html `<td class=${classMap(classes)} style=${style} jslog=${jslog}>
        ${renderNameCell(cell, output)}
      </td>`;
        // clang-format on
        case "value" /* CellKind.VALUE */:
            // clang-format off
            return html `<td class=${classMap(classes)} style=${style} title=${cell.title} jslog=${jslog}>
        ${renderValueCell(cell)}
      </td>`;
        // clang-format on
        default:
            Platform.assertNever(cell, `Unknown cell kind: ${JSON.stringify(cell)}`);
    }
}
/**
 * Renders the cells of a timeline tree data grid row into the `<tr>` that the
 * `DataGridNode` creates for the row.
 */
export const GRID_ROW_VIEW = (input, output, target) => {
    // clang-format off
    render(html `
    ${repeat(input.cells, cell => cell.columnId, cell => renderCell(cell, output))}
    <td class="corner" aria-hidden="true"></td>`, target);
    // clang-format on
};
/**
 * Computes the presentation data of the name cell for `profileNode`.
 */
export function nameCellViewInput(treeView, profileNode, columnId, disclosure, leftPadding) {
    const event = profileNode.event;
    if (profileNode.isGroupNode()) {
        const info = treeView.displayInfoForGroupNode(profileNode);
        let badge;
        if (columnId === 'site' && treeView.isThirdPartyTreeView()) {
            if (treeView.nodeIsFirstParty(profileNode)) {
                badge = i18nString(UIStrings.firstParty);
            }
            else if (treeView.nodeIsExtension(profileNode)) {
                badge = i18nString(UIStrings.extension);
            }
        }
        return {
            columnId,
            disclosure,
            leftPadding,
            kind: "name" /* CellKind.NAME */,
            name: info.name,
            iconColor: info.color,
            badge,
        };
    }
    if (!event) {
        return { columnId, disclosure, leftPadding, kind: "name" /* CellKind.NAME */, name: '' };
    }
    const parsedTrace = treeView.parsedTrace;
    const target = parsedTrace ? targetForEvent(parsedTrace, event) : null;
    const isFreshOrEnhanced = Boolean(parsedTrace && Tracing.FreshRecording.Tracker.instance().recordingIsFreshOrEnhanced(parsedTrace));
    const iconColor = Trace.Types.Extensions.isSyntheticExtensionEntry(event) ?
        Extensions.ExtensionUI.extensionEntryColor(event) :
        TimelineUIUtils.eventColor(event);
    return {
        columnId,
        disclosure,
        leftPadding,
        kind: "name" /* CellKind.NAME */,
        name: TimelineUIUtils.eventTitle(event),
        iconColor,
        iconLabel: TimelineUIUtils.eventStyle(event).category.title,
        topCallFrameLink: {
            event,
            target,
            linkifier: treeView.linkifier,
            isFreshOrEnhanced,
            maxLength: treeView.maxLinkLength,
        },
    };
}
/**
 * Computes the presentation data of a numeric cell for `profileNode`, or
 * returns `null` if `columnId` is not a numeric column.
 */
export function valueCellViewInput(treeView, profileNode, columnId, scale, onBottomUpButtonClick, disclosure, leftPadding) {
    if (columnId === 'transfer-size') {
        const formattedSize = i18n.ByteUtilities.formatBytesToKb(profileNode.transferSize);
        return {
            columnId,
            disclosure,
            leftPadding,
            kind: "value" /* CellKind.VALUE */,
            text: formattedSize,
            title: formattedSize,
        };
    }
    let showPercents = false;
    let value;
    let maxTime;
    let showBottomUpButton = false;
    switch (columnId) {
        case 'start-time': {
            const parsedTrace = treeView.parsedTrace;
            if (!parsedTrace) {
                throw new Error('Unable to load trace data for tree view');
            }
            const startTime = profileNode.event?.ts ?? Trace.Types.Timing.Micro(0);
            value = Trace.Types.Timing.Micro(startTime - parsedTrace.data.Meta.traceBounds.min);
            break;
        }
        case 'self':
            value = profileNode.selfTime;
            maxTime = scale.maxSelfTime;
            showPercents = true;
            // Show the bottom-up button on hover for the self time cell of the 3P tree.
            showBottomUpButton = treeView.isThirdPartyTreeView();
            break;
        case 'total':
            value = profileNode.totalTime;
            maxTime = scale.maxTotalTime;
            showPercents = true;
            break;
        default:
            return null;
    }
    const valueMs = Trace.Helpers.Timing.microToMilli(value);
    return {
        columnId,
        disclosure,
        leftPadding,
        kind: "value" /* CellKind.VALUE */,
        text: i18n.TimeUtilities.preciseMillisToString(valueMs, 1),
        title: i18n.TimeUtilities.preciseMillisToString(valueMs, 4),
        percent: showPercents && treeView.exposePercentages() ?
            i18nString(UIStrings.percentPlaceholder, { PH1: (value / scale.grandTotalTime * 100).toFixed(1) }) :
            undefined,
        barWidth: maxTime ? (value * 100 / maxTime).toFixed(1) + '%' : undefined,
        onBottomUpButtonClick: showBottomUpButton ? onBottomUpButtonClick : undefined,
    };
}
export class TimelineTreeView extends TimelineTreeViewBase {
    /** This is sorted by ts. */
    #selectedEvents;
    searchResults;
    linkifier;
    dataGrid;
    lastHoveredProfileNode;
    textFilterInternal;
    taskFilter;
    startTimeInternal;
    endTimeInternal;
    searchableView;
    lastSelectedNodeInternal;
    root;
    currentResult;
    #view;
    #jslog;
    #matchCase = false;
    #regex = false;
    #wholeWord = false;
    #textFilterQuery = '';
    #detailsSidebarVisible = false;
    #details = null;
    #parsedTrace = null;
    #entityMapper = null;
    #lastHighlightedNode = null;
    // Compact mode is used to render the tree view in a more compact UI,
    // suitable for AI assistance widgets. It removes sidebars and toolbars.
    #compactMode = false;
    #maxLinkLength = undefined;
    #maxRows = undefined;
    // Tracks whether a tree refresh was deferred while detached from the DOM,
    // so it can be performed when the widget becomes visible again.
    #dirty = false;
    /**
     * Determines if the first child in the data grid will be selected
     * by default when refreshTree() gets called.
     */
    autoSelectFirstChildOnRefresh = true;
    constructor(element, jslog, view = DEFAULT_VIEW) {
        super(element);
        this.#selectedEvents = null;
        this.#jslog = jslog;
        this.#view = view;
        this.searchResults = [];
    }
    get selectedEvents() {
        return this.#selectedEvents || [];
    }
    set selectedEvents(selectedEvents) {
        if (this.#selectedEvents === selectedEvents) {
            return;
        }
        this.#selectedEvents = selectedEvents;
        this.refreshTree();
    }
    set parsedTrace(parsedTrace) {
        if (this.#parsedTrace === parsedTrace) {
            return;
        }
        if (this.#parsedTrace !== null) {
            // Clear bounds from the previous trace so refreshTree() does not rebuild
            // the tree with stale bounds before the new trace's selection is set.
            this.startTimeInternal = undefined;
            this.endTimeInternal = undefined;
        }
        this.#parsedTrace = parsedTrace;
        this.refreshTree();
    }
    get parsedTrace() {
        return this.#parsedTrace;
    }
    set startTime(startTime) {
        if (this.startTimeInternal === startTime) {
            return;
        }
        this.startTimeInternal = startTime;
        this.refreshTree();
    }
    get startTime() {
        return this.startTimeInternal ?? Trace.Types.Timing.Micro(0);
    }
    set endTime(endTime) {
        if (this.endTimeInternal === endTime) {
            return;
        }
        this.endTimeInternal = endTime;
        this.refreshTree();
    }
    get endTime() {
        return this.endTimeInternal ?? Trace.Types.Timing.Micro(Infinity);
    }
    get compactMode() {
        return this.#compactMode;
    }
    set compactMode(v) {
        if (this.#compactMode === v) {
            return;
        }
        this.#compactMode = v;
        if (this.#compactMode && this.dataGrid) {
            this.dataGrid.renderInline();
        }
        else {
            this.lastSelectedNodeInternal = undefined;
            this.updateDetailsForSelection();
        }
        this.requestUpdate();
    }
    get maxLinkLength() {
        return this.#maxLinkLength;
    }
    set maxLinkLength(maxLinkLength) {
        this.#maxLinkLength = maxLinkLength;
    }
    get maxRows() {
        return this.#maxRows;
    }
    set maxRows(maxRows) {
        if (this.#maxRows === maxRows) {
            return;
        }
        this.#maxRows = maxRows;
        this.refreshTree();
    }
    /**
     * Whether the details sidebar next to the data grid is visible. This has no
     * effect in compact mode.
     */
    get detailsSidebarVisible() {
        return this.#detailsSidebarVisible;
    }
    set detailsSidebarVisible(visible) {
        if (this.#detailsSidebarVisible === visible) {
            return;
        }
        this.#detailsSidebarVisible = visible;
        if (visible) {
            this.lastSelectedNodeInternal = undefined;
            this.updateDetailsForSelection();
        }
        this.requestUpdate();
    }
    #eventNameForSorting(event) {
        const name = TimelineUIUtils.eventTitle(event) || event.name;
        if (!this.parsedTrace) {
            return name;
        }
        return name + ':@' + Trace.Handlers.Helpers.getNonResolvedURL(event, this.parsedTrace.data);
    }
    setSearchableView(searchableView) {
        this.searchableView = searchableView;
    }
    set model(model) {
        if (this.#parsedTrace === model.parsedTrace && this.#selectedEvents === model.selectedEvents &&
            this.#entityMapper === model.entityMapper) {
            return;
        }
        if (this.#parsedTrace !== null && this.#parsedTrace !== model.parsedTrace) {
            // Clear bounds from the previous trace so refreshTree() does not rebuild
            // the tree with stale bounds before the new trace's selection is set.
            this.startTimeInternal = undefined;
            this.endTimeInternal = undefined;
        }
        this.#parsedTrace = model.parsedTrace;
        this.#selectedEvents = model.selectedEvents;
        this.#entityMapper = model.entityMapper;
        this.refreshTree();
    }
    entityMapper() {
        return this.#entityMapper;
    }
    isThirdPartyTreeView() {
        return false;
    }
    nodeIsFirstParty(_node) {
        return false;
    }
    nodeIsExtension(_node) {
        return false;
    }
    init() {
        this.linkifier = new Components.Linkifier.Linkifier();
        this.taskFilter = new Trace.Extras.TraceFilter.ExclusiveNameFilter([
            Trace.Types.Events.Name.RUN_TASK,
        ]);
        this.textFilterInternal = new TimelineRegExp();
        const columns = [];
        this.populateColumns(columns);
        // Legacy SortableDataGrid owns lazy row creation and is mounted via DataGridWidget.
        // eslint-disable-next-line @devtools/no-imperative-dom-api
        this.dataGrid = new DataGrid.SortableDataGrid.SortableDataGrid({
            displayName: i18nString(UIStrings.performance),
            columns,
        });
        this.dataGrid.addEventListener("SortingChanged" /* DataGrid.DataGrid.Events.SORTING_CHANGED */, this.sortingChanged, this);
        this.dataGrid.element.addEventListener('mousemove', this.onMouseMove.bind(this), true);
        this.dataGrid.element.addEventListener('mouseleave', () => this.dispatchEventToListeners("TreeRowHovered" /* TimelineTreeView.Events.TREE_ROW_HOVERED */, { node: null }));
        this.dataGrid.addEventListener("OpenedNode" /* DataGrid.DataGrid.Events.OPENED_NODE */, this.onGridNodeOpened, this);
        this.dataGrid.setResizeMethod("last" /* DataGrid.DataGrid.ResizeMethod.LAST */);
        this.dataGrid.setRowContextMenuCallback(this.onContextMenu.bind(this));
        this.dataGrid.addEventListener("SelectedNode" /* DataGrid.DataGrid.Events.SELECTED_NODE */, this.updateDetailsForSelection, this);
        if (this.#compactMode) {
            this.dataGrid.renderInline();
        }
        this.requestUpdate();
    }
    performUpdate() {
        if (!this.dataGrid) {
            return;
        }
        const input = {
            compactMode: this.#compactMode,
            showing: this.isShowing(),
            jslog: this.#jslog,
            dataGrid: this.dataGrid,
            matchCase: this.#matchCase,
            regex: this.#regex,
            wholeWord: this.#wholeWord,
            textFilterValue: this.#textFilterQuery,
            showFilterControls: this.showsFilterControls(),
            groupBy: this.groupByInput(),
            toolbarItems: this.toolbarItems(),
            showDetailsSidebarToggle: this.showsDetailsSidebarToggle(),
            detailsSidebarVisible: this.#detailsSidebarVisible,
            details: this.#details,
            onMatchCaseToggled: () => this.#updateFilter({ matchCase: !this.#matchCase }),
            onRegexToggled: () => this.#updateFilter({ regex: !this.#regex }),
            onWholeWordToggled: () => this.#updateFilter({ wholeWord: !this.#wholeWord }),
            onTextFilterChanged: text => this.#updateFilter({ query: text }),
            onDetailsSidebarToggled: () => this.#toggleDetailsSidebar(),
        };
        this.#view(input, undefined, this.contentElement);
    }
    #updateFilter(patch) {
        this.#matchCase = patch.matchCase ?? this.#matchCase;
        this.#regex = patch.regex ?? this.#regex;
        this.#wholeWord = patch.wholeWord ?? this.#wholeWord;
        this.#textFilterQuery = patch.query ?? this.#textFilterQuery;
        this.#filterChanged();
    }
    wasShown() {
        super.wasShown();
        this.lastSelectedNodeInternal = undefined;
        // Only refresh if data or configuration changed while detached,
        // avoiding rebuilding the DataGrid which resets expanded nodes and
        // selection.
        if (this.#dirty) {
            this.refreshTree();
        }
        else {
            this.updateDetailsForSelection();
        }
        this.dataGrid.addEventListener("SelectedNode" /* DataGrid.DataGrid.Events.SELECTED_NODE */, this.#onDataGridSelectionChange, this);
        this.dataGrid.addEventListener("DeselectedNode" /* DataGrid.DataGrid.Events.DESELECTED_NODE */, this.#onDataGridDeselection, this);
        this.requestUpdate();
    }
    lastSelectedNode() {
        return this.lastSelectedNodeInternal;
    }
    set activeSelection(selection) {
        const timings = rangeForSelection(selection);
        if (this.startTimeInternal === timings.min && this.endTimeInternal === timings.max) {
            return;
        }
        this.startTimeInternal = timings.min;
        this.endTimeInternal = timings.max;
        this.refreshTree();
    }
    setRange(startTime, endTime) {
        const startTimeMicro = Trace.Types.Timing.Micro(Math.round(startTime * 1000));
        const endTimeMicro = Trace.Types.Timing.Micro(Math.round(endTime * 1000));
        if (this.startTimeInternal === startTimeMicro && this.endTimeInternal === endTimeMicro) {
            return;
        }
        // Update internal fields directly to prevent the startTime and endTime setters from
        // triggering individual refreshTree() calls.
        this.startTimeInternal = startTimeMicro;
        this.endTimeInternal = endTimeMicro;
        this.refreshTree();
    }
    highlightEventInTree(event) {
        const gridNode = event ? this.dataGridNodeForEvent(event) : null;
        if (gridNode !== this.#lastHighlightedNode) {
            this.#lastHighlightedNode?.setHighlighted(false);
            this.#lastHighlightedNode = gridNode;
            gridNode?.setHighlighted(true);
        }
    }
    filters() {
        return [
            this.taskFilter,
            this.textFilterInternal,
            ...(ActiveFilters.instance().activeFilters()),
        ];
    }
    filtersWithoutTextFilter() {
        return [this.taskFilter, ...(ActiveFilters.instance().activeFilters())];
    }
    textFilter() {
        return this.textFilterInternal;
    }
    exposePercentages() {
        return false;
    }
    /**
     * Optional group-by dropdown descriptor rendered before custom toolbar items.
     */
    groupByInput() {
        return undefined;
    }
    /**
     * Returns additional toolbar items that are rendered after the text filter.
     * Subclasses override this to add their own controls.
     */
    toolbarItems() {
        return nothing;
    }
    /**
     * Whether the toolbar has the text filter and its match case, regular
     * expression and whole word toggles.
     */
    showsFilterControls() {
        return true;
    }
    /**
     * Whether the toolbar has a button to show and hide the details sidebar.
     */
    showsDetailsSidebarToggle() {
        return false;
    }
    appendContextMenuItems(_contextMenu, _node) {
    }
    //  TODO(paulirish): rename profileNode to treeNode
    selectProfileNode(treeNode, suppressSelectedEvent) {
        const pathToRoot = [];
        let node = treeNode;
        for (; node; node = node.parent) {
            pathToRoot.push(node);
        }
        for (let i = pathToRoot.length - 1; i > 0; --i) {
            const gridNode = this.dataGridNodeForTreeNode(pathToRoot[i]);
            if (gridNode?.dataGrid) {
                gridNode.expand();
            }
        }
        const gridNode = this.dataGridNodeForTreeNode(treeNode);
        if (gridNode?.dataGrid) {
            gridNode.reveal();
            gridNode.select(suppressSelectedEvent);
        }
    }
    /**
     * Refreshes the tree. By default, it will only do this
     * if the tree view is currently showing - as in the UI we
     * have multiple trees and we only want to refresh the
     * active one. Clearing (`!this.#parsedTrace`) always runs
     * even when hidden so background tabs release trace references.
     * Pass `true` into this function to force a refresh regardless.
     */
    refreshTree(forceRefresh = false) {
        if (this.#parsedTrace && this.isHidden() && !forceRefresh) {
            // This function can be called in different views (Bottom-Up and
            // Call Tree) by the same single event whenever the group-by
            // dropdown changes value. Thus, we bail out whenever the view is
            // not visible to avoid useless work.
            // Mark dirty so that the refresh is deferred until shown.
            this.#dirty = true;
            return;
        }
        this.#dirty = false;
        this.linkifier.reset();
        this.dataGrid.rootNode().removeChildren();
        this.root = undefined;
        this.lastSelectedNodeInternal = undefined;
        this.lastHoveredProfileNode = null;
        this.#lastHighlightedNode?.setHighlighted(false);
        this.#lastHighlightedNode = null;
        this.searchResults = [];
        this.currentResult = undefined;
        if (this.#details !== null) {
            this.#details = null;
            this.requestUpdate();
        }
        // Do not build the tree until a trace is loaded and bounds are configured by an active selection.
        if (!this.#parsedTrace || this.startTimeInternal === undefined || this.endTimeInternal === undefined) {
            return;
        }
        this.root = this.buildTree();
        const children = this.root.children();
        let maxSelfTime = 0;
        let maxTotalTime = 0;
        const totalUsedTime = this.root.totalTime - this.root.selfTime;
        for (const child of children.values()) {
            maxSelfTime = Math.max(maxSelfTime, child.selfTime);
            maxTotalTime = Math.max(maxTotalTime, child.totalTime);
        }
        const gridNodes = [];
        for (const child of children.values()) {
            const gridNode = new TreeGridNode(child, totalUsedTime, maxSelfTime, maxTotalTime, this);
            gridNodes.push(gridNode);
        }
        const columnId = this.dataGrid.sortColumnId() || 'self';
        const sortFunction = this.getSortingFunction(columnId);
        if (sortFunction) {
            gridNodes.sort((a, b) => {
                const res = sortFunction(a, b);
                return this.dataGrid.isSortOrderAscending() ? res : -res;
            });
        }
        const countToInsert = this.#maxRows !== undefined ? Math.min(this.#maxRows, gridNodes.length) : gridNodes.length;
        for (let i = 0; i < countToInsert; i++) {
            this.dataGrid.insertChild(gridNodes[i]);
        }
        this.sortingChanged();
        this.updateDetailsForSelection();
        if (this.searchableView) {
            this.searchableView.refreshSearch();
        }
        const rootNode = this.dataGrid.rootNode();
        if (this.autoSelectFirstChildOnRefresh && rootNode.children.length > 0) {
            rootNode.children[0].select(/* supressSelectedEvent */ true);
        }
    }
    buildTree() {
        throw new Error('Not Implemented');
    }
    buildTopDownTree(doNotAggregate, eventGroupIdCallback) {
        return new Trace.Extras.TraceTree.TopDownRootNode(this.selectedEvents, {
            filters: this.filters(),
            startTime: this.startTime,
            endTime: this.endTime,
            doNotAggregate,
            eventGroupIdCallback,
        });
    }
    populateColumns(columns) {
        if (this.compactMode) {
            columns.push({
                id: 'self',
                title: i18nString(UIStrings.selfTime),
                width: '15%',
                sortable: true,
            });
            columns.push({
                id: 'total',
                title: i18nString(UIStrings.totalTime),
                width: '15%',
                sortable: true,
            });
        }
        else {
            columns.push({
                id: 'self',
                title: i18nString(UIStrings.selfTime),
                width: '120px',
                fixedWidth: true,
                sortable: true,
            });
            columns.push({
                id: 'total',
                title: i18nString(UIStrings.totalTime),
                width: '120px',
                fixedWidth: true,
                sortable: true,
            });
        }
        columns.push({
            id: 'activity',
            title: i18nString(UIStrings.activity),
            disclosure: true,
            sortable: true,
        });
    }
    sortingChanged() {
        const columnId = this.dataGrid.sortColumnId();
        if (!columnId) {
            return;
        }
        const sortFunction = this.getSortingFunction(columnId);
        if (sortFunction) {
            this.dataGrid.sortNodes(sortFunction, !this.dataGrid.isSortOrderAscending());
        }
    }
    // Gets the sorting function for the tree view nodes.
    getSortingFunction(columnId) {
        const compareNameSortFn = (a, b) => {
            const nodeA = a;
            const nodeB = b;
            const eventA = nodeA.profileNode.event;
            const eventB = nodeB.profileNode.event;
            if (!eventA || !eventB) {
                return 0;
            }
            const nameA = this.#eventNameForSorting(eventA);
            const nameB = this.#eventNameForSorting(eventB);
            return nameA.localeCompare(nameB);
        };
        switch (columnId) {
            case 'start-time':
                return compareStartTime;
            case 'self':
                return compareSelfTime;
            case 'total':
                return compareTotalTime;
            case 'activity':
            case 'site':
                return compareNameSortFn;
            default:
                console.assert(false, 'Unknown sort field: ' + columnId);
                return null;
        }
        function compareSelfTime(a, b) {
            const nodeA = a;
            const nodeB = b;
            return nodeA.profileNode.selfTime - nodeB.profileNode.selfTime;
        }
        function compareStartTime(a, b) {
            const nodeA = a;
            const nodeB = b;
            const eventA = nodeA.profileNode.event;
            const eventB = nodeB.profileNode.event;
            // Should not happen, but guard against the nodes not having events.
            if (!eventA || !eventB) {
                return 0;
            }
            return eventA.ts - eventB.ts;
        }
        function compareTotalTime(a, b) {
            const nodeA = a;
            const nodeB = b;
            return nodeA.profileNode.totalTime - nodeB.profileNode.totalTime;
        }
    }
    #filterChanged() {
        const searchQuery = this.#textFilterQuery;
        this.textFilterInternal.setRegExp(searchQuery ? Platform.StringUtilities.createSearchRegex(searchQuery, this.#matchCase, this.#regex, this.#wholeWord) :
            null);
        this.refreshTree();
        this.requestUpdate();
    }
    #toggleDetailsSidebar() {
        this.detailsSidebarVisible = !this.#detailsSidebarVisible;
        UI.ARIAUtils.LiveAnnouncer.alert(this.#detailsSidebarVisible ? i18nString(UIStrings.heaviestStackShown) :
            i18nString(UIStrings.heaviestStackHidden));
    }
    updateDetailsForSelection() {
        if (this.#compactMode || !this.dataGrid) {
            return;
        }
        const selectedNode = this.dataGrid.selectedNode ? this.dataGrid.selectedNode.profileNode : null;
        if (selectedNode === this.lastSelectedNodeInternal) {
            return;
        }
        if (!this.#detailsSidebarVisible) {
            return;
        }
        this.lastSelectedNodeInternal = selectedNode;
        this.#details = selectedNode ? this.detailsForNode(selectedNode) : null;
        this.requestUpdate();
    }
    /**
     * Returns the details of `node` to render in the details sidebar, or `null`
     * to show a placeholder instead.
     */
    detailsForNode(_node) {
        return null;
    }
    onMouseMove(event) {
        const gridNode = event.target && (event.target instanceof Node) ? (this.dataGrid.dataGridNodeFromNode((event.target))) : null;
        const profileNode = gridNode?.profileNode;
        if (profileNode === this.lastHoveredProfileNode) {
            return;
        }
        this.lastHoveredProfileNode = profileNode;
        this.onHover(profileNode);
    }
    onHover(node) {
        this.dispatchEventToListeners("TreeRowHovered" /* TimelineTreeView.Events.TREE_ROW_HOVERED */, { node });
    }
    onClick(node) {
        this.dispatchEventToListeners("TreeRowClicked" /* TimelineTreeView.Events.TREE_ROW_CLICKED */, { node });
    }
    willHide() {
        this.dataGrid.removeEventListener("SelectedNode" /* DataGrid.DataGrid.Events.SELECTED_NODE */, this.#onDataGridSelectionChange, this);
        this.dataGrid.removeEventListener("DeselectedNode" /* DataGrid.DataGrid.Events.DESELECTED_NODE */, this.#onDataGridDeselection, this);
        this.requestUpdate();
        super.willHide();
    }
    /**
     * This event fires when the user selects a row in the grid, either by
     * clicking or by using the arrow keys. We want to have the same effect as
     * when the user hover overs a row.
     */
    #onDataGridSelectionChange(event) {
        this.onClick(event.data.profileNode);
        this.onHover(event.data.profileNode);
    }
    /**
     * Called when the user deselects a row.
     * This can either be because they have selected a new row
     * (you should expect a SELECTED_NODE event after this one)
     * or because they have deselected without a new selection.
     */
    #onDataGridDeselection() {
        this.onClick(null);
        this.onHover(null);
    }
    onGridNodeOpened() {
        const gridNode = this.dataGrid.selectedNode;
        // Use tree's hover method in case of unique hover experiences (like
        // ThirdPartyTree).
        this.onHover(gridNode.profileNode);
        this.updateDetailsForSelection();
    }
    onContextMenu(contextMenu, eventGridNode) {
        const gridNode = eventGridNode;
        gridNode.appendLinkContextMenuItems(contextMenu);
        const profileNode = gridNode.profileNode;
        if (profileNode) {
            this.appendContextMenuItems(contextMenu, profileNode);
        }
    }
    gridNodeForEvent(event, parentNode = this.dataGrid.rootNode()) {
        for (const child of parentNode.children) {
            // Search populated descendants first so expanded child rows win over parents.
            if (child.children.length) {
                const descendant = this.gridNodeForEvent(event, child);
                if (descendant) {
                    return descendant;
                }
            }
            if (child instanceof GridNode && child.profileNode.events.includes(event)) {
                return child;
            }
        }
        return null;
    }
    dataGridNodeForEvent(event) {
        return this.gridNodeForEvent(event);
    }
    dataGridElementForEvent(event) {
        if (!event) {
            return null;
        }
        return this.dataGridNodeForEvent(event)?.element() ?? null;
    }
    dataGridNodeForTreeNode(treeNode) {
        return treeNodeToGridNode.get(treeNode) || null;
    }
    /** Hook for unaggregated views to index grid nodes by their event. */
    indexTreeNode(_node) {
    }
    // UI.SearchableView.Searchable implementation
    onSearchCanceled() {
        this.searchResults = [];
        this.currentResult = 0;
    }
    performSearch(searchConfig, _shouldJump, _jumpBackwards) {
        this.searchResults = [];
        this.currentResult = 0;
        if (!this.root) {
            return;
        }
        const searchRegex = searchConfig.toSearchRegex();
        this.searchResults = this.root.searchTree(event => TimelineUIUtils.testContentMatching(event, searchRegex.regex, this.#parsedTrace?.data || undefined));
        this.searchableView.updateSearchMatchesCount(this.searchResults.length);
    }
    jumpToNextSearchResult() {
        if (!this.searchResults.length || this.currentResult === undefined) {
            return;
        }
        this.selectProfileNode(this.searchResults[this.currentResult], false);
        this.currentResult = Platform.NumberUtilities.mod(this.currentResult + 1, this.searchResults.length);
    }
    jumpToPreviousSearchResult() {
        if (!this.searchResults.length || this.currentResult === undefined) {
            return;
        }
        this.selectProfileNode(this.searchResults[this.currentResult], false);
        this.currentResult = Platform.NumberUtilities.mod(this.currentResult - 1, this.searchResults.length);
    }
    supportsCaseSensitiveSearch() {
        return true;
    }
    supportsWholeWordSearch() {
        return true;
    }
    supportsRegexSearch() {
        return true;
    }
}
(function (TimelineTreeView) {
    let Events;
    (function (Events) {
        Events["TREE_ROW_HOVERED"] = "TreeRowHovered";
        Events["BOTTOM_UP_BUTTON_CLICKED"] = "BottomUpButtonClicked";
        Events["TREE_ROW_CLICKED"] = "TreeRowClicked";
    })(Events = TimelineTreeView.Events || (TimelineTreeView.Events = {}));
})(TimelineTreeView || (TimelineTreeView = {}));
/**
 * GridNodes are 1:1 with `TraceTree.Node`s but represent them within the
 * DataGrid. It handles the representation as a row. `TreeGridNode` extends this
 * to maintain relationship to the tree, and handles populate().
 */
export class GridNode extends DataGrid.SortableDataGrid.SortableDataGridNode {
    populated;
    profileNode;
    treeView;
    grandTotalTime;
    maxSelfTime;
    maxTotalTime;
    rowView;
    #viewOutput = {};
    constructor(profileNode, grandTotalTime, maxSelfTime, maxTotalTime, treeView, rowView = GRID_ROW_VIEW) {
        super(null, false);
        this.populated = false;
        this.profileNode = profileNode;
        this.treeView = treeView;
        this.grandTotalTime = grandTotalTime;
        this.maxSelfTime = maxSelfTime;
        this.maxTotalTime = maxTotalTime;
        this.rowView = rowView;
    }
    appendLinkContextMenuItems(contextMenu) {
        this.#viewOutput.appendContextMenuItems?.(contextMenu);
    }
    createCells(element) {
        if (!this.dataGrid || !this.parent) {
            return;
        }
        const columnsArray = this.dataGrid.visibleColumnsArray;
        const cells = [];
        for (const column of columnsArray) {
            const disclosure = column.id === this.dataGrid.disclosureColumnId;
            const leftPadding = disclosure && this.leftPadding ? this.leftPadding : undefined;
            if (column.id === 'activity' || column.id === 'site') {
                cells.push(nameCellViewInput(this.treeView, this.profileNode, column.id, disclosure, leftPadding));
            }
            else {
                const input = valueCellViewInput(this.treeView, this.profileNode, column.id, {
                    grandTotalTime: this.grandTotalTime,
                    maxSelfTime: this.maxSelfTime,
                    maxTotalTime: this.maxTotalTime,
                }, () => this.#bottomUpButtonClicked(), disclosure, leftPadding);
                if (input) {
                    cells.push(input);
                }
            }
        }
        this.#viewOutput.appendContextMenuItems = undefined;
        this.rowView({ cells }, this.#viewOutput, element);
        const accessibleTextArray = [];
        if (this.hasChildren() || !this.parent.isRoot) {
            accessibleTextArray.push(i18nString(UIStrings.levelS, { PH1: this.depth + 1 }));
        }
        const tdElements = element.querySelectorAll(':scope > td:not(.corner)');
        for (let i = 0; i < columnsArray.length; ++i) {
            const column = columnsArray[i];
            const cell = tdElements[i];
            if (cell) {
                accessibleTextArray.push(`${column.title}: ${this.cellAccessibleTextMap.get(column.id) || cell.textContent}`);
            }
        }
        this.nodeAccessibleText = accessibleTextArray.join(', ');
    }
    #bottomUpButtonClicked() {
        // We should also trigger an event to "unhover" the 3P tree row. Since this
        // isn't triggered when clicking the bottom up button.
        this.treeView.dispatchEventToListeners("TreeRowHovered" /* TimelineTreeView.Events.TREE_ROW_HOVERED */, { node: null });
        this.treeView.dispatchEventToListeners("BottomUpButtonClicked" /* TimelineTreeView.Events.BOTTOM_UP_BUTTON_CLICKED */, this.profileNode);
    }
}
/**
 * `TreeGridNode` lets a `GridNode` (row) populate based on its tree children.
 */
export class TreeGridNode extends GridNode {
    constructor(profileNode, grandTotalTime, maxSelfTime, maxTotalTime, treeView, rowView = GRID_ROW_VIEW) {
        super(profileNode, grandTotalTime, maxSelfTime, maxTotalTime, treeView, rowView);
        this.setHasChildren(this.profileNode.hasChildren());
        treeNodeToGridNode.set(profileNode, this);
        treeView.indexTreeNode(profileNode);
    }
    populate() {
        if (this.populated) {
            return;
        }
        this.populated = true;
        if (!this.profileNode.children) {
            return;
        }
        for (const node of this.profileNode.children().values()) {
            const gridNode = new TreeGridNode(node, this.grandTotalTime, this.maxSelfTime, this.maxTotalTime, this.treeView, this.rowView);
            this.insertChildOrdered(gridNode);
        }
    }
}
const treeNodeToGridNode = new WeakMap();
export class AggregatedTimelineTreeView extends TimelineTreeView {
    groupBySetting;
    #builtGroupBy;
    #onGroupByChanged = () => {
        this.refreshTree();
        this.requestUpdate();
    };
    constructor(element, jslog, view = DEFAULT_VIEW) {
        super(element, jslog, view);
        this.groupBySetting = Common.Settings.Settings.instance().createSetting('timeline-tree-group-by', AggregatedTimelineTreeView.GroupBy.None);
        this.init();
    }
    refreshTree(forceRefresh = false) {
        if (this.isShowing() || forceRefresh) {
            this.#builtGroupBy = this.groupBySetting.get();
        }
        super.refreshTree(forceRefresh);
        if (this.parsedTrace && (this.element.parentElement || forceRefresh)) {
            this.updateDetailsForSelection();
        }
    }
    wasShown() {
        super.wasShown();
        this.groupBySetting.addChangeListener(this.#onGroupByChanged);
        if (this.#builtGroupBy !== undefined && this.#builtGroupBy !== this.groupBySetting.get()) {
            this.refreshTree();
        }
    }
    willHide() {
        this.groupBySetting.removeChangeListener(this.#onGroupByChanged);
        super.willHide();
    }
    setGroupBySetting(groupBy) {
        this.groupBySetting.set(groupBy);
    }
    set activeSelection(selection) {
        super.activeSelection = selection;
        const rootNode = this.dataGrid.rootNode();
        if (rootNode.children.length) {
            rootNode.children[0].select(/* suppressSelectedEvent */ true);
        }
        this.updateDetailsForSelection();
    }
    beautifyDomainName(name, node) {
        if (AggregatedTimelineTreeView.isExtensionInternalURL(name)) {
            name = i18nString(UIStrings.chromeExtensionsOverhead);
        }
        else if (AggregatedTimelineTreeView.isV8NativeURL(name)) {
            name = i18nString(UIStrings.vRuntime);
        }
        else if (name.startsWith('chrome-extension')) {
            name = this.entityMapper()?.entityForEvent(node.event)?.name || name;
        }
        return name;
    }
    displayInfoForGroupNode(node) {
        const categories = Trace.Styles.getCategoryStyles();
        const color = TimelineUIUtils.eventColor(node.event);
        const unattributed = i18nString(UIStrings.unattributed);
        const id = typeof node.id === 'symbol' ? undefined : node.id;
        switch (this.groupBySetting.get()) {
            case AggregatedTimelineTreeView.GroupBy.Category: {
                const idIsValid = id && Trace.Styles.stringIsEventCategory(id);
                const category = idIsValid ? categories[id] || categories['other'] : { title: unattributed, color: unattributed };
                const color = category instanceof Trace.Styles.TimelineCategory ?
                    ThemeSupport.ThemeSupport.instance().getComputedValue(category.cssVariable) :
                    category.color;
                return { name: category.title, color };
            }
            case AggregatedTimelineTreeView.GroupBy.Domain:
            case AggregatedTimelineTreeView.GroupBy.Subdomain:
            case AggregatedTimelineTreeView.GroupBy.ThirdParties: {
                // This `undefined` is [unattributed]
                // TODO(paulirish): Improve attribution to reduce amount of items in
                // [unattributed].
                const domainName = id ? this.beautifyDomainName(id, node) : undefined;
                return { name: domainName || unattributed, color };
            }
            case AggregatedTimelineTreeView.GroupBy.EventName: {
                if (!node.event) {
                    throw new Error('Unable to find event for group by operation');
                }
                const name = TimelineUIUtils.eventTitle(node.event);
                return {
                    name,
                    color,
                };
            }
            case AggregatedTimelineTreeView.GroupBy.URL:
                break;
            case AggregatedTimelineTreeView.GroupBy.Frame: {
                const frame = id ? this.parsedTrace?.data.PageFrames.frames.get(id) : undefined;
                const frameName = frame ? TimelineUIUtils.displayNameForFrame(frame) : i18nString(UIStrings.page);
                return { name: frameName, color };
            }
            default:
                console.assert(false, 'Unexpected grouping type');
        }
        return {
            name: id || unattributed,
            color,
        };
    }
    groupByInput() {
        const groupBy = AggregatedTimelineTreeView.GroupBy;
        const options = [
            { label: i18nString(UIStrings.noGrouping), value: groupBy.None },
            {
                label: i18nString(UIStrings.groupByActivity),
                value: groupBy.EventName,
            },
            { label: i18nString(UIStrings.groupByCategory), value: groupBy.Category },
            { label: i18nString(UIStrings.groupByDomain), value: groupBy.Domain },
            { label: i18nString(UIStrings.groupByFrame), value: groupBy.Frame },
            {
                label: i18nString(UIStrings.groupBySubdomain),
                value: groupBy.Subdomain,
            },
            { label: i18nString(UIStrings.groupByUrl), value: groupBy.URL },
            {
                label: i18nString(UIStrings.groupByThirdParties),
                value: groupBy.ThirdParties,
            },
        ];
        return {
            options,
            selected: this.groupBySetting.get(),
            settingName: this.groupBySetting.name,
            onChange: value => this.groupBySetting.set(value),
        };
    }
    showsDetailsSidebarToggle() {
        return true;
    }
    buildHeaviestStack(treeNode) {
        console.assert(Boolean(treeNode.parent), 'Attempt to build stack for tree root');
        let result = [];
        // Do not add root to the stack, as it's the tree itself.
        for (let node = treeNode; node?.parent; node = node.parent) {
            result.push(node);
        }
        result = result.reverse();
        for (let node = treeNode; node?.children()?.size;) {
            const children = Array.from(node.children().values());
            node = children.reduce((a, b) => a.totalTime > b.totalTime ? a : b);
            result.push(node);
        }
        return result;
    }
    exposePercentages() {
        return true;
    }
    onStackViewSelectionChanged(treeNode) {
        if (treeNode) {
            this.selectProfileNode(treeNode, true);
        }
    }
    detailsForNode(node) {
        const stack = this.buildHeaviestStack(node);
        const totalTime = Math.max(...stack.map(stackNode => stackNode.totalTime));
        const scale = { grandTotalTime: totalTime, maxSelfTime: totalTime, maxTotalTime: totalTime };
        const rows = stack.map(stackNode => {
            const totalCell = valueCellViewInput(this, stackNode, 'total', scale, () => { });
            const activityCell = nameCellViewInput(this, stackNode, 'activity');
            return {
                node: stackNode,
                cells: [...(totalCell ? [totalCell] : []), activityCell],
            };
        });
        return renderHeaviestStack({
            rows,
            selectedNode: node,
            onSelectionChanged: treeNode => this.onStackViewSelectionChanged(treeNode),
            // Surface hovers in the heaviest stack sidebar as hovers of this tree view.
            onRowHovered: treeNode => this.dispatchEventToListeners("TreeRowHovered" /* TimelineTreeView.Events.TREE_ROW_HOVERED */, { node: treeNode }),
        });
    }
    groupingFunction(groupBy) {
        const GroupBy = AggregatedTimelineTreeView.GroupBy;
        switch (groupBy) {
            case GroupBy.None:
                return null;
            case GroupBy.EventName:
                return (event) => TimelineUIUtils.eventStyle(event).title;
            case GroupBy.Category:
                return (event) => TimelineUIUtils.eventStyle(event).category.name;
            case GroupBy.Subdomain:
            case GroupBy.Domain:
            case GroupBy.ThirdParties:
                return this.domainByEvent.bind(this, groupBy);
            case GroupBy.URL:
                return (event) => {
                    const parsedTrace = this.parsedTrace;
                    return parsedTrace ? Trace.Handlers.Helpers.getNonResolvedURL(event, parsedTrace.data) ?? '' : '';
                };
            case GroupBy.Frame:
                return (event) => {
                    const frameId = Trace.Helpers.Trace.frameIDForEvent(event);
                    return frameId || this.parsedTrace?.data.Meta.mainFrameId || '';
                };
            default:
                console.assert(false, `Unexpected aggregation setting: ${groupBy}`);
                return null;
        }
    }
    // This is our groupingFunction that returns the eventId in Domain, Subdomain,
    // and ThirdParty groupBy scenarios. The eventid == the identity of a node
    // that we expect in a bottomUp tree (either without grouping or with the
    // groupBy grouping) A "top node" (in `ungroupedTopNodes`) is aggregated by
    // this. (But so are all the other nodes, except the `GroupNode`s)
    domainByEvent(groupBy, event) {
        const parsedTrace = this.parsedTrace;
        if (!parsedTrace) {
            return '';
        }
        const url = Trace.Handlers.Helpers.getNonResolvedURL(event, parsedTrace.data);
        if (!url) {
            // We could have receiveDataEvents (that don't have a url), but that have
            // been attributed to an entity, let's check for these. This is used for
            // ThirdParty grouping.
            const entity = this.entityMapper()?.entityForEvent(event);
            if (groupBy === AggregatedTimelineTreeView.GroupBy.ThirdParties && entity) {
                if (!entity) {
                    return '';
                }
                const firstDomain = entity.domains[0];
                const parsedURL = Common.ParsedURL.ParsedURL.fromString(firstDomain);
                // chrome-extension check must come before entity.name.
                if (parsedURL?.scheme === 'chrome-extension') {
                    return `${parsedURL.scheme}://${parsedURL.host}`;
                }
                return entity.name;
            }
            return '';
        }
        if (AggregatedTimelineTreeView.isExtensionInternalURL(url)) {
            return AggregatedTimelineTreeView.extensionInternalPrefix;
        }
        if (AggregatedTimelineTreeView.isV8NativeURL(url)) {
            return AggregatedTimelineTreeView.v8NativePrefix;
        }
        const parsedURL = Common.ParsedURL.ParsedURL.fromString(url);
        if (!parsedURL) {
            return '';
        }
        if (parsedURL.scheme === 'chrome-extension') {
            return parsedURL.scheme + '://' + parsedURL.host;
        }
        // This must follow after the extension checks.
        if (groupBy === AggregatedTimelineTreeView.GroupBy.ThirdParties) {
            const entity = this.entityMapper()?.entityForEvent(event);
            if (!entity) {
                return '';
            }
            return entity.name;
        }
        if (groupBy === AggregatedTimelineTreeView.GroupBy.Subdomain) {
            return parsedURL.host;
        }
        if (/^[.0-9]+$/.test(parsedURL.host)) {
            return parsedURL.host;
        }
        const domainMatch = /([^.]*\.)?[^.]*$/.exec(parsedURL.host);
        return domainMatch?.[0] || '';
    }
    static isExtensionInternalURL(url) {
        return url.startsWith(AggregatedTimelineTreeView.extensionInternalPrefix);
    }
    static isV8NativeURL(url) {
        return url.startsWith(AggregatedTimelineTreeView.v8NativePrefix);
    }
    static extensionInternalPrefix = 'extensions::';
    static v8NativePrefix = 'native ';
    onHover(node) {
        if (node !== null && this.groupBySetting.get() === AggregatedTimelineTreeView.GroupBy.ThirdParties) {
            const events = this.#getThirdPartyEventsForNode(node);
            this.dispatchEventToListeners("TreeRowHovered" /* TimelineTreeView.Events.TREE_ROW_HOVERED */, { node, events });
            return;
        }
        this.dispatchEventToListeners("TreeRowHovered" /* TimelineTreeView.Events.TREE_ROW_HOVERED */, { node });
    }
    onClick(node) {
        if (node !== null && this.groupBySetting.get() === AggregatedTimelineTreeView.GroupBy.ThirdParties) {
            const events = this.#getThirdPartyEventsForNode(node);
            this.dispatchEventToListeners("TreeRowClicked" /* TimelineTreeView.Events.TREE_ROW_CLICKED */, { node, events });
            return;
        }
        this.dispatchEventToListeners("TreeRowClicked" /* TimelineTreeView.Events.TREE_ROW_CLICKED */, { node });
    }
    #getThirdPartyEventsForNode(node) {
        if (!node.event) {
            return;
        }
        const entity = this.entityMapper()?.entityForEvent(node.event);
        // Should be [unattributed]. Just use the node's events.
        if (!entity) {
            return node.events;
        }
        const events = this.entityMapper()?.eventsForEntity(entity);
        return events;
    }
}
(function (AggregatedTimelineTreeView) {
    let GroupBy;
    (function (GroupBy) {
        /* eslint-disable @typescript-eslint/naming-convention -- Used by web_tests.
       */
        GroupBy["None"] = "None";
        GroupBy["EventName"] = "EventName";
        GroupBy["Category"] = "Category";
        GroupBy["Domain"] = "Domain";
        GroupBy["Subdomain"] = "Subdomain";
        GroupBy["URL"] = "URL";
        GroupBy["Frame"] = "Frame";
        GroupBy["ThirdParties"] = "ThirdParties";
        /* eslint-enable @typescript-eslint/naming-convention */
    })(GroupBy = AggregatedTimelineTreeView.GroupBy || (AggregatedTimelineTreeView.GroupBy = {}));
})(AggregatedTimelineTreeView || (AggregatedTimelineTreeView = {}));
export class CallTreeTimelineTreeView extends AggregatedTimelineTreeView {
    constructor(element, view = DEFAULT_VIEW) {
        super(element, `${VisualLogging.pane('call-tree').track({ resize: true })}`, view);
        this.dataGrid.markColumnAsSortedBy('total', DataGrid.DataGrid.Order.Descending);
    }
    buildTree() {
        const grouping = this.groupBySetting.get();
        return this.buildTopDownTree(false, this.groupingFunction(grouping));
    }
}
export class BottomUpTimelineTreeView extends AggregatedTimelineTreeView {
    constructor(element, view = DEFAULT_VIEW) {
        super(element, `${VisualLogging.pane('bottom-up').track({ resize: true })}`, view);
        this.dataGrid.markColumnAsSortedBy('self', DataGrid.DataGrid.Order.Descending);
    }
    buildTree() {
        return new Trace.Extras.TraceTree.BottomUpRootNode(this.selectedEvents, {
            textFilter: this.textFilter(),
            filters: this.filtersWithoutTextFilter(),
            startTime: this.startTime,
            endTime: this.endTime,
            eventGroupIdCallback: this.groupingFunction(this.groupBySetting.get()),
            // To include instant events. When this is set to true, instant events are
            // considered (to calculate transfer size). This then includes these
            // events in tree nodes.
            calculateTransferSize: true,
            // We should forceGroupIdCallback if filtering by 3P for correct 3P
            // grouping.
            forceGroupIdCallback: this.groupBySetting.get() === AggregatedTimelineTreeView.GroupBy.ThirdParties,
        });
    }
}
function renderHeaviestStack(input) {
    // clang-format off
    return html `
    <div class="timeline-stack-view-header">${i18nString(UIStrings.heaviestStack)}</div>
    <devtools-data-grid
        name=${i18nString(UIStrings.timelineStack)}
        resize="last"
        @mouseleave=${() => input.onRowHovered(null)}>
      <table>
        <style>${timelineTreeViewStyles}</style>
        <tr>
          <th id="total" width="110px" fixed>${i18nString(UIStrings.totalTime)}</th>
          <th id="activity">${i18nString(UIStrings.activity)}</th>
        </tr>
        ${repeat(input.rows, row => row.node, row => html `
          <tr ?selected=${row.node === input.selectedNode}
              @select=${() => input.onSelectionChanged(row.node)}
              @mouseenter=${() => input.onRowHovered(row.node)}>
            ${repeat(row.cells, cell => cell.columnId, cell => renderCell(cell))}
          </tr>`)}
      </table>
    </devtools-data-grid>`;
    // clang-format on
}
//# sourceMappingURL=TimelineTreeView.js.map
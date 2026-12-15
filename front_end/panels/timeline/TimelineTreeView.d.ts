import '../../ui/legacy/legacy.js';
import * as Common from '../../core/common/common.js';
import * as Trace from '../../models/trace/trace.js';
import * as DataGrid from '../../ui/legacy/components/data_grid/data_grid.js';
import * as Components from '../../ui/legacy/components/utils/utils.js';
import * as UI from '../../ui/legacy/legacy.js';
import { type LitTemplate } from '../../ui/lit/lit.js';
import { targetForEvent } from './TargetForEvent.js';
import { TimelineRegExp } from './TimelineFilters.js';
import { type TimelineSelection } from './TimelineSelection.js';
/**
 * For an overview, read:
 * https://chromium.googlesource.com/devtools/devtools-frontend/+/refs/heads/main/front_end/panels/timeline/README.md#timeline-tree-views
 */
declare const TimelineTreeViewBase: Common.ObjectWrapper.EventMixin<TimelineTreeView.EventTypes, typeof UI.Widget.VBox>;
export interface GroupBySelectInput {
    options: Array<{
        label: string;
        value: AggregatedTimelineTreeView.GroupBy;
    }>;
    selected: AggregatedTimelineTreeView.GroupBy;
    settingName: string;
    onChange: (value: AggregatedTimelineTreeView.GroupBy) => void;
}
export interface ViewInput {
    compactMode: boolean;
    showing?: boolean;
    jslog?: string;
    /**
     * Legacy `SortableDataGrid` retained for lazy hierarchical row construction;
     * planned for follow-up migration to `<devtools-data-grid>`.
     */
    dataGrid: DataGrid.DataGrid.DataGridImpl<GridNode>;
    matchCase: boolean;
    regex: boolean;
    wholeWord: boolean;
    textFilterValue: string;
    showFilterControls: boolean;
    groupBy?: GroupBySelectInput;
    toolbarItems: LitTemplate;
    showDetailsSidebarToggle: boolean;
    detailsSidebarVisible: boolean;
    details: LitTemplate | null;
    onMatchCaseToggled: () => void;
    onRegexToggled: () => void;
    onWholeWordToggled: () => void;
    onTextFilterChanged: (text: string) => void;
    onDetailsSidebarToggled: () => void;
}
export type View = (input: ViewInput, output: undefined, target: HTMLElement) => void;
export declare const DEFAULT_VIEW: View;
export declare const enum CellKind {
    NAME = "name",
    VALUE = "value"
}
/** Parameters needed to linkify the top call frame of an event in the view layer. */
export interface TopCallFrameLinkInput {
    event: Trace.Types.Events.Event;
    target: ReturnType<typeof targetForEvent>;
    linkifier: Components.Linkifier.Linkifier;
    isFreshOrEnhanced: boolean;
    maxLength?: number;
}
/** Presentation data for the activity (or 1st / 3rd party) name cell of a timeline tree row. */
export interface NameCellViewInput {
    columnId: string;
    disclosure?: boolean;
    leftPadding?: number;
    kind: CellKind.NAME;
    name: string;
    iconColor?: string;
    /** The accessible name of the icon, which is the title of the event's category. */
    iconLabel?: string;
    badge?: string;
    topCallFrameLink?: TopCallFrameLinkInput;
}
export interface GridRowViewOutput {
    appendContextMenuItems?: (contextMenu: UI.ContextMenu.ContextMenu) => void;
}
/** Presentation data for a numeric (time or size) cell of a timeline tree row. */
export interface ValueCellViewInput {
    columnId: string;
    disclosure?: boolean;
    leftPadding?: number;
    kind: CellKind.VALUE;
    text: string;
    title: string;
    percent?: string;
    /** The width of the background bar, for example `'42.0%'`. */
    barWidth?: string;
    onBottomUpButtonClick?: () => void;
}
export type CellViewInput = NameCellViewInput | ValueCellViewInput;
export interface GridRowViewInput {
    cells: readonly CellViewInput[];
}
export type GridRowView = (input: GridRowViewInput, output: GridRowViewOutput | undefined, target: HTMLElement) => void;
/**
 * Renders the cells of a timeline tree data grid row into the `<tr>` that the
 * `DataGridNode` creates for the row.
 */
export declare const GRID_ROW_VIEW: GridRowView;
export interface CellScale {
    grandTotalTime: number;
    maxSelfTime: number;
    maxTotalTime: number;
}
/**
 * Computes the presentation data of the name cell for `profileNode`.
 */
export declare function nameCellViewInput(treeView: TimelineTreeView, profileNode: Trace.Extras.TraceTree.Node, columnId: string, disclosure?: boolean, leftPadding?: number): NameCellViewInput;
/**
 * Computes the presentation data of a numeric cell for `profileNode`, or
 * returns `null` if `columnId` is not a numeric column.
 */
export declare function valueCellViewInput(treeView: TimelineTreeView, profileNode: Trace.Extras.TraceTree.Node, columnId: string, scale: CellScale, onBottomUpButtonClick: () => void, disclosure?: boolean, leftPadding?: number): ValueCellViewInput | null;
export declare class TimelineTreeView extends TimelineTreeViewBase implements UI.SearchableView.Searchable {
    #private;
    private searchResults;
    linkifier: Components.Linkifier.Linkifier;
    dataGrid: DataGrid.SortableDataGrid.SortableDataGrid<GridNode>;
    private lastHoveredProfileNode;
    private textFilterInternal;
    private taskFilter;
    protected startTimeInternal?: Trace.Types.Timing.Micro;
    protected endTimeInternal?: Trace.Types.Timing.Micro;
    private searchableView;
    private lastSelectedNodeInternal?;
    private root?;
    private currentResult?;
    /**
     * Determines if the first child in the data grid will be selected
     * by default when refreshTree() gets called.
     */
    protected autoSelectFirstChildOnRefresh: boolean;
    constructor(element?: HTMLElement, jslog?: string, view?: View);
    get selectedEvents(): Trace.Types.Events.Event[];
    set selectedEvents(selectedEvents: Trace.Types.Events.Event[] | null);
    set parsedTrace(parsedTrace: Trace.TraceModel.ParsedTrace | null);
    get parsedTrace(): Trace.TraceModel.ParsedTrace | null;
    set startTime(startTime: Trace.Types.Timing.Micro);
    get startTime(): Trace.Types.Timing.Micro;
    set endTime(endTime: Trace.Types.Timing.Micro);
    get endTime(): Trace.Types.Timing.Micro;
    get compactMode(): boolean;
    set compactMode(v: boolean);
    get maxLinkLength(): number | undefined;
    set maxLinkLength(maxLinkLength: number | undefined);
    get maxRows(): number | undefined;
    set maxRows(maxRows: number | undefined);
    /**
     * Whether the details sidebar next to the data grid is visible. This has no
     * effect in compact mode.
     */
    get detailsSidebarVisible(): boolean;
    set detailsSidebarVisible(visible: boolean);
    setSearchableView(searchableView: UI.SearchableView.SearchableView): void;
    set model(model: {
        selectedEvents: Trace.Types.Events.Event[] | null;
        parsedTrace: Trace.TraceModel.ParsedTrace | null;
        entityMapper: Trace.EntityMapper.EntityMapper | null;
    });
    entityMapper(): Trace.EntityMapper.EntityMapper | null;
    isThirdPartyTreeView(): boolean;
    nodeIsFirstParty(_node: Trace.Extras.TraceTree.Node): boolean;
    nodeIsExtension(_node: Trace.Extras.TraceTree.Node): boolean;
    init(): void;
    performUpdate(): void;
    wasShown(): void;
    lastSelectedNode(): Trace.Extras.TraceTree.Node | null | undefined;
    set activeSelection(selection: TimelineSelection);
    setRange(startTime: Trace.Types.Timing.Milli, endTime: Trace.Types.Timing.Milli): void;
    highlightEventInTree(event: Trace.Types.Events.Event | null): void;
    filters(): Trace.Extras.TraceFilter.TraceFilter[];
    filtersWithoutTextFilter(): Trace.Extras.TraceFilter.TraceFilter[];
    textFilter(): TimelineRegExp;
    exposePercentages(): boolean;
    /**
     * Optional group-by dropdown descriptor rendered before custom toolbar items.
     */
    protected groupByInput(): GroupBySelectInput | undefined;
    /**
     * Returns additional toolbar items that are rendered after the text filter.
     * Subclasses override this to add their own controls.
     */
    protected toolbarItems(): LitTemplate;
    /**
     * Whether the toolbar has the text filter and its match case, regular
     * expression and whole word toggles.
     */
    protected showsFilterControls(): boolean;
    /**
     * Whether the toolbar has a button to show and hide the details sidebar.
     */
    protected showsDetailsSidebarToggle(): boolean;
    appendContextMenuItems(_contextMenu: UI.ContextMenu.ContextMenu, _node: Trace.Extras.TraceTree.Node): void;
    selectProfileNode(treeNode: Trace.Extras.TraceTree.Node, suppressSelectedEvent: boolean): void;
    /**
     * Refreshes the tree. By default, it will only do this
     * if the tree view is currently showing - as in the UI we
     * have multiple trees and we only want to refresh the
     * active one. Clearing (`!this.#parsedTrace`) always runs
     * even when hidden so background tabs release trace references.
     * Pass `true` into this function to force a refresh regardless.
     */
    refreshTree(forceRefresh?: boolean): void;
    buildTree(): Trace.Extras.TraceTree.Node;
    buildTopDownTree(doNotAggregate: boolean, eventGroupIdCallback: ((arg0: Trace.Types.Events.Event) => string) | null): Trace.Extras.TraceTree.Node;
    populateColumns(columns: DataGrid.DataGrid.ColumnDescriptor[]): void;
    sortingChanged(): void;
    getSortingFunction(columnId: string): ((a: DataGrid.SortableDataGrid.SortableDataGridNode<GridNode>, b: DataGrid.SortableDataGrid.SortableDataGridNode<GridNode>) => number) | null;
    protected updateDetailsForSelection(): void;
    /**
     * Returns the details of `node` to render in the details sidebar, or `null`
     * to show a placeholder instead.
     */
    detailsForNode(_node: Trace.Extras.TraceTree.Node): LitTemplate | null;
    private onMouseMove;
    onHover(node: Trace.Extras.TraceTree.Node | null): void;
    onClick(node: Trace.Extras.TraceTree.Node | null): void;
    willHide(): void;
    onGridNodeOpened(): void;
    private onContextMenu;
    gridNodeForEvent(event: Trace.Types.Events.Event, parentNode?: DataGrid.DataGrid.DataGridNode<GridNode>): GridNode | null;
    protected dataGridNodeForEvent(event: Trace.Types.Events.Event): GridNode | null;
    dataGridElementForEvent(event: Trace.Types.Events.Event | null): HTMLElement | null;
    dataGridNodeForTreeNode(treeNode: Trace.Extras.TraceTree.Node): GridNode | null;
    /** Hook for unaggregated views to index grid nodes by their event. */
    indexTreeNode(_node: Trace.Extras.TraceTree.Node): void;
    onSearchCanceled(): void;
    performSearch(searchConfig: UI.SearchableView.SearchConfig, _shouldJump: boolean, _jumpBackwards?: boolean): void;
    jumpToNextSearchResult(): void;
    jumpToPreviousSearchResult(): void;
    supportsCaseSensitiveSearch(): boolean;
    supportsWholeWordSearch(): boolean;
    supportsRegexSearch(): boolean;
}
export declare namespace TimelineTreeView {
    const enum Events {
        TREE_ROW_HOVERED = "TreeRowHovered",
        BOTTOM_UP_BUTTON_CLICKED = "BottomUpButtonClicked",
        TREE_ROW_CLICKED = "TreeRowClicked"
    }
    interface EventTypes {
        [Events.TREE_ROW_HOVERED]: {
            node: Trace.Extras.TraceTree.Node | null;
            events?: Trace.Types.Events.Event[];
        };
        [Events.BOTTOM_UP_BUTTON_CLICKED]: Trace.Extras.TraceTree.Node | null;
        [Events.TREE_ROW_CLICKED]: {
            node: Trace.Extras.TraceTree.Node | null;
            events?: Trace.Types.Events.Event[];
        };
    }
}
/**
 * GridNodes are 1:1 with `TraceTree.Node`s but represent them within the
 * DataGrid. It handles the representation as a row. `TreeGridNode` extends this
 * to maintain relationship to the tree, and handles populate().
 */
export declare class GridNode extends DataGrid.SortableDataGrid.SortableDataGridNode<GridNode> {
    #private;
    protected populated: boolean;
    profileNode: Trace.Extras.TraceTree.Node;
    protected treeView: TimelineTreeView;
    protected grandTotalTime: number;
    protected maxSelfTime: number;
    protected maxTotalTime: number;
    protected readonly rowView: GridRowView;
    constructor(profileNode: Trace.Extras.TraceTree.Node, grandTotalTime: number, maxSelfTime: number, maxTotalTime: number, treeView: TimelineTreeView, rowView?: GridRowView);
    appendLinkContextMenuItems(contextMenu: UI.ContextMenu.ContextMenu): void;
    createCells(element: Element): void;
}
/**
 * `TreeGridNode` lets a `GridNode` (row) populate based on its tree children.
 */
export declare class TreeGridNode extends GridNode {
    constructor(profileNode: Trace.Extras.TraceTree.Node, grandTotalTime: number, maxSelfTime: number, maxTotalTime: number, treeView: TimelineTreeView, rowView?: GridRowView);
    populate(): void;
}
export declare class AggregatedTimelineTreeView extends TimelineTreeView {
    #private;
    protected readonly groupBySetting: Common.Settings.Setting<AggregatedTimelineTreeView.GroupBy>;
    constructor(element?: HTMLElement, jslog?: string, view?: View);
    refreshTree(forceRefresh?: boolean): void;
    wasShown(): void;
    willHide(): void;
    setGroupBySetting(groupBy: AggregatedTimelineTreeView.GroupBy): void;
    set activeSelection(selection: TimelineSelection);
    private beautifyDomainName;
    displayInfoForGroupNode(node: Trace.Extras.TraceTree.Node): {
        name: string;
        color: string;
    };
    protected groupByInput(): GroupBySelectInput;
    protected showsDetailsSidebarToggle(): boolean;
    private buildHeaviestStack;
    exposePercentages(): boolean;
    private onStackViewSelectionChanged;
    detailsForNode(node: Trace.Extras.TraceTree.Node): LitTemplate | null;
    protected groupingFunction(groupBy: AggregatedTimelineTreeView.GroupBy): ((arg0: Trace.Types.Events.Event) => string) | null;
    private domainByEvent;
    private static isExtensionInternalURL;
    private static isV8NativeURL;
    private static readonly extensionInternalPrefix;
    private static readonly v8NativePrefix;
    onHover(node: Trace.Extras.TraceTree.Node | null): void;
    onClick(node: Trace.Extras.TraceTree.Node | null): void;
}
export declare namespace AggregatedTimelineTreeView {
    enum GroupBy {
        None = "None",
        EventName = "EventName",
        Category = "Category",
        Domain = "Domain",
        Subdomain = "Subdomain",
        URL = "URL",
        Frame = "Frame",
        ThirdParties = "ThirdParties"
    }
}
export declare class CallTreeTimelineTreeView extends AggregatedTimelineTreeView {
    constructor(element?: HTMLElement, view?: View);
    buildTree(): Trace.Extras.TraceTree.Node;
}
export declare class BottomUpTimelineTreeView extends AggregatedTimelineTreeView {
    constructor(element?: HTMLElement, view?: View);
    buildTree(): Trace.Extras.TraceTree.Node;
}
/** A row of the heaviest stack, with the presentation data of its cells. */
export interface HeaviestStackRow {
    node: Trace.Extras.TraceTree.Node;
    cells: readonly CellViewInput[];
}
export {};

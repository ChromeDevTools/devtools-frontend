import * as Common from '../../core/common/common.js';
import * as CommentManager from '../../models/comment_manager/comment_manager.js';
import * as Trace from '../../models/trace/trace.js';
import * as PerfUI from '../../ui/legacy/components/perf_ui/perf_ui.js';
import * as UI from '../../ui/legacy/legacy.js';
import type * as TimelineComponents from './components/components.js';
import { type CountersModel } from './CountersGraph.js';
import * as Overlays from './overlays/overlays.js';
import { type Tab, type TimelineDetailsModel, TimelineDetailsPane } from './TimelineDetailsView.js';
import { TimelineFlameChartDataProvider } from './TimelineFlameChartDataProvider.js';
import { TimelineFlameChartNetworkDataProvider } from './TimelineFlameChartNetworkDataProvider.js';
import type { TimelineModeViewDelegate } from './TimelinePanel.js';
import { type TimelineSelection } from './TimelineSelection.js';
import { type TimelineTreeView } from './TimelineTreeView.js';
import type { TimelineMarkerStyle } from './TimelineUIUtils.js';
/**
 * This defines the order these markers will be rendered if they are at the
 * same timestamp. The smaller number will be shown first - e.g. so if NavigationStart, MarkFCP,
 * MarkLCPCandidate have the same timestamp, visually we
 * will render [Nav][FCP][DCL][LCP] everytime.
 */
export declare const SORT_ORDER_PAGE_LOAD_MARKERS: Readonly<Record<string, number>>;
type TreeRowEvent = TimelineTreeView.EventTypes[TimelineTreeView.Events.TREE_ROW_HOVERED];
export interface ViewInput {
    mainFlameChart: PerfUI.FlameChart.FlameChart;
    networkFlameChart: PerfUI.FlameChart.FlameChart;
    countersModel: CountersModel;
    detailsModel: TimelineDetailsModel;
    showMemoryGraph: boolean;
    showNetworkChart: boolean;
    isNetworkExpanded: boolean;
    inert: boolean;
    onKeyDown: (keyInfo: {
        key: string;
        altKey: boolean;
    }) => 'handled' | 'stop-propagation' | undefined;
    onSecondaryPointerDown: () => boolean;
    onEntryLinkStartCreating: () => void;
    onEventReferenceClick: (event: Trace.Types.Events.Event) => void;
    onTreeRowHovered: (data: TreeRowEvent) => void;
    onTreeRowClicked: (data: TreeRowEvent) => void;
    delegate?: TimelineModeViewDelegate;
}
export interface ViewOutput {
    setDetailsSelection?: (selection: TimelineSelection | null) => Promise<void>;
    selectDetailsTab?: (tabName: Tab, node: Trace.Extras.TraceTree.Node | null) => void;
    revealEventInTreeView?: (event: Trace.Types.Events.Event | null) => void;
    setNetworkSidebarSize?: (size: number) => boolean;
    mountOverlays?: (overlays: Overlays.Overlays.Overlays) => void;
}
export type View = (input: ViewInput, output: ViewOutput, target: HTMLElement) => void;
export declare const DEFAULT_VIEW: View;
declare const TimelineFlameChartViewBase: Common.ObjectWrapper.EventMixin<EventTypes, typeof UI.Widget.VBox>;
export declare class TimelineFlameChartView extends TimelineFlameChartViewBase implements PerfUI.FlameChart.FlameChartDelegate, UI.SearchableView.Searchable {
    #private;
    static readonly INJECT: readonly [typeof CommentManager.CommentManager.CommentManager];
    private mainDataProvider;
    private readonly mainFlameChart;
    private readonly networkFlameChart;
    /**
     * Accessed in Chromium web_tests.
     * @internal
     */
    get detailsView(): TimelineDetailsPane | undefined;
    constructor(element: HTMLElement | undefined, [commentManager]: UI.Widget.WidgetDependencies<typeof TimelineFlameChartView>, view?: View);
    get delegate(): TimelineModeViewDelegate | undefined;
    set delegate(delegate: TimelineModeViewDelegate | undefined);
    set modeViewDelegate(delegate: TimelineModeViewDelegate);
    set commentManager(commentManager: CommentManager.CommentManager.CommentManager);
    set showMemoryGraph(show: boolean);
    containingElement(): HTMLElement;
    dimThirdPartiesIfRequired(): void;
    setMarkers(parsedTrace: Trace.TraceModel.ParsedTrace | null): void;
    setOverlays(overlays: Trace.Types.Overlays.Overlay[], options: Overlays.Overlays.TimelineOverlaySetOptions): void;
    hoverAnnotationInSidebar(annotation: Trace.Types.File.Annotation): void;
    sidebarAnnotationHoverOut(): void;
    revealAnnotation(annotation: Trace.Types.File.Annotation): void;
    setActiveInsight(insight: TimelineComponents.Sidebar.ActiveInsight | null): void;
    addTimestampMarkerOverlay(timestamp: Trace.Types.Timing.Micro): void;
    removeTimestampMarkerOverlay(): Promise<void>;
    forceAnimationsForTest(): void;
    getLinkSelectionAnnotation(): Trace.Types.File.EntriesLinkAnnotation | null;
    getMainDataProvider(): TimelineFlameChartDataProvider;
    getNetworkDataProvider(): TimelineFlameChartNetworkDataProvider;
    refreshMainFlameChart(): void;
    windowChanged(windowStartTime: Trace.Types.Timing.Milli, windowEndTime: Trace.Types.Timing.Milli, animate: boolean): void;
    /**
     * @param startTime the start time of the selection in MilliSeconds
     * @param endTime the end time of the selection in MilliSeconds
     * TODO(crbug.com/346312365): update the type definitions in ChartViewport.ts
     */
    updateRangeSelection(startTime: number, endTime: number): void;
    getMainFlameChart(): PerfUI.FlameChart.FlameChart;
    getNetworkFlameChart(): PerfUI.FlameChart.FlameChart;
    updateSelectedGroup(flameChart: PerfUI.FlameChart.FlameChart, group: PerfUI.FlameChart.Group | null): void;
    /**
     * Sets the active trace and rebuilds the flame charts, or releases all
     * trace-scoped references when `data` is `null`.
     */
    setModel(data: {
        parsedTrace: Trace.TraceModel.ParsedTrace;
        eventToRelatedInsightsMap: TimelineComponents.RelatedInsightChips.EventToRelatedInsightsMap;
    } | null): void;
    /**
     * Resets the state of the UI data and initializes it again with the
     * current parsed trace.
     * @param opts.updateType determines if we are redrawing because we need to show a new trace,
     * or redraw an existing trace (if the user changed a setting).
     * This distinction is needed because in the latter case we do not want to
     * trigger some code such as Aria announcements for annotations if we are
     * just redrawing.
     */
    rebuildDataForTrace(opts: {
        updateType: 'NEW_TRACE' | 'REDRAW_EXISTING_TRACE';
    }): void;
    /**
     * Gets the persisted config (if the user has made any visual changes) in
     * order to save it to disk as part of the trace.
     */
    getPersistedConfigMetadata(): Trace.Types.File.PersistedTraceVisualConfig;
    setupWindowTimes(): void;
    hasHiddenTracks(): boolean;
    updateLinkSelectionAnnotationWithToEntry(dataProvider: TimelineFlameChartDataProvider | TimelineFlameChartNetworkDataProvider, entryIndex: number): void;
    highlightEvent(event: Trace.Types.Events.Event | null): void;
    willHide(): void;
    onDetach(): void;
    wasShown(): void;
    performUpdate(): Promise<void>;
    updateCountersGraphToggle(showMemoryGraph: boolean): void;
    zoomEvent(event: Trace.Types.Events.Event): void;
    revealEvent(event: Trace.Types.Events.Event): void;
    revealEventVertically(event: Trace.Types.Events.Event): void;
    setSelectionAndReveal(selection: TimelineSelection | null): Promise<void>;
    openSelectionDetailsView(selection: TimelineSelection | null): Promise<void>;
    /**
     * Used to create multiple overlays at once without triggering a redraw for each one.
     */
    bulkAddOverlays(overlays: Trace.Types.Overlays.Overlay[]): void;
    addOverlay<T extends Trace.Types.Overlays.Overlay>(newOverlay: T): T;
    bulkRemoveOverlays(overlays: Trace.Types.Overlays.Overlay[]): void;
    removeOverlay(removedOverlay: Trace.Types.Overlays.Overlay): void;
    removeOverlaysOfType(type: Trace.Types.Overlays.Overlay['type']): number;
    hasMainEntryAt(x: number, y: number): boolean;
    updateExistingOverlay<T extends Trace.Types.Overlays.Overlay>(existingOverlay: T, newData: Partial<T>): void;
    enterLabelEditMode(overlay: Trace.Types.Overlays.EntryLabel): void;
    bringLabelForward(overlay: Trace.Types.Overlays.EntryLabel): void;
    enterMainChartTrackConfigurationMode(): void;
    showAllMainChartTracks(): void;
    onEntriesLinkAnnotationCreate(dataProvider: TimelineFlameChartDataProvider | TimelineFlameChartNetworkDataProvider, entryFromIndex: number, linkCreateButton?: boolean): void;
    handleToEntryOfLinkBetweenEntriesSelection(toIndex: number): void;
    resizeToPreferredHeights(): void;
    setSearchableView(searchableView: UI.SearchableView.SearchableView): void;
    jumpToNextSearchResult(): void;
    jumpToPreviousSearchResult(): void;
    supportsCaseSensitiveSearch(): boolean;
    supportsWholeWordSearch(): boolean;
    supportsRegexSearch(): boolean;
    /**
     * Returns the indexes of the elements that matched the most recent
     * query. Elements are indexed by the data provider and correspond
     * to their position in the data provider entry data array.
     * Public only for tests.
     */
    getSearchResults(): PerfUI.FlameChart.DataProviderSearchResult[] | undefined;
    onSearchCanceled(): void;
    performSearch(searchConfig: UI.SearchableView.SearchConfig, shouldJump: boolean, jumpBackwards?: boolean): void;
    togglePopover({ event, show }: {
        event: Trace.Types.Events.Event;
        show: boolean;
    }): void;
    overlays(): Overlays.Overlays.Overlays;
    selectDetailsViewTab(tabName: Tab, node: Trace.Extras.TraceTree.Node | null): void;
}
export declare class Selection {
    timelineSelection: TimelineSelection;
    entryIndex: number;
    constructor(selection: TimelineSelection, entryIndex: number);
}
export declare const FlameChartStyle: {
    textColor: string;
};
export declare class TimelineFlameChartMarker implements PerfUI.FlameChart.FlameChartMarker {
    #private;
    constructor(startTime: number, startOffset: number, style: TimelineMarkerStyle);
    startTime(): number;
    color(): string;
    title(): string | null;
    draw(context: CanvasRenderingContext2D, x: number, _height: number, pixelsPerMillisecond: number): void;
}
export declare const enum ColorBy {
    URL = "URL"
}
/**
 * Find the Group that contains the provided level, or `null` if no group is
 * found.
 */
export declare function groupForLevel(groups: PerfUI.FlameChart.Group[], level: number): PerfUI.FlameChart.Group | null;
export declare const enum Events {
    ENTRY_LABEL_ANNOTATION_CLICKED = "EntryLabelAnnotationClicked",
    MAIN_ENTRY_HOVERED = "MainEntryHovered",
    TIME_RANGE_MOUSE_OVER = "TimeRangeMouseOver",
    TIME_RANGE_MOUSE_OUT = "TimeRangeMouseOut"
}
export interface EventTypes {
    [Events.ENTRY_LABEL_ANNOTATION_CLICKED]: {
        entry: Trace.Types.Events.Event;
    };
    [Events.MAIN_ENTRY_HOVERED]: number;
    [Events.TIME_RANGE_MOUSE_OVER]: Trace.Types.Overlays.TimeRangeLabel;
    [Events.TIME_RANGE_MOUSE_OUT]: void;
}
export {};

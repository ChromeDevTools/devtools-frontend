import * as Common from '../../core/common/common.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as Trace from '../../models/trace/trace.js';
import * as Components from '../../ui/legacy/components/utils/utils.js';
import * as UI from '../../ui/legacy/legacy.js';
import * as TimelineComponents from './components/components.js';
import type { TimelineModeViewDelegate } from './TimelinePanel.js';
import { type TimelineSelection } from './TimelineSelection.js';
import { AggregatedTimelineTreeView, TimelineTreeView } from './TimelineTreeView.js';
import { TracingFrameLayerTree } from './TracingLayerTree.js';
export declare enum Tab {
    Details = "details",
    EventLog = "event-log",
    CallTree = "call-tree",
    BottomUp = "bottom-up",
    PaintProfiler = "paint-profiler",
    LayerViewer = "layer-viewer",
    SelectorStats = "selector-stats"
}
/** The tabs that show a tree view of the selected range. */
type RangeTab = Tab.BottomUp | Tab.CallTree | Tab.EventLog;
export interface TimelineDetailsModel {
    parsedTrace: Trace.TraceModel.ParsedTrace | null;
    selectedEvents: Trace.Types.Events.Event[] | null;
    eventToRelatedInsightsMap: TimelineComponents.RelatedInsightChips.EventToRelatedInsightsMap | null;
    entityMapper: Trace.EntityMapper.EntityMapper | null;
}
interface TreeViewModel {
    selectedEvents: Trace.Types.Events.Event[] | null;
    parsedTrace: Trace.TraceModel.ParsedTrace | null;
    entityMapper: Trace.EntityMapper.EntityMapper | null;
}
interface SelectedRange {
    startTime: Trace.Types.Timing.Milli;
    endTime: Trace.Types.Timing.Milli;
    events: Trace.Types.Events.Event[];
    selection: TimelineSelection | null;
}
/** The data shown in the Summary tab. */
interface SummaryData {
    selectedEvent: Trace.Types.Events.Event | null;
    eventToRelatedInsightsMap: TimelineComponents.RelatedInsightChips.EventToRelatedInsightsMap | null;
    parsedTrace: Trace.TraceModel.ParsedTrace | null;
    entityMapper: Trace.EntityMapper.EntityMapper | null;
    target: SDK.Target.Target | null;
    linkifier: Components.Linkifier.Linkifier | null;
    filmStrip: Trace.Extras.FilmStrip.Data | null;
    selectedRange: SelectedRange | null;
}
type TreeRowCallback = (node: Trace.Extras.TraceTree.Node | null, events?: Trace.Types.Events.Event[]) => void;
export interface ViewInput {
    /** When set, only the summary is shown, without the tab headers. */
    headerHidden: boolean;
    selectedTab: Tab;
    summary: SummaryData;
    treeViewModel: TreeViewModel;
    rangeSelections: ReadonlyMap<RangeTab, TimelineSelection>;
    /** Non-null when the Paint profiler tab is shown. */
    paintProfiler: {
        parsedTrace: Trace.TraceModel.ParsedTrace;
        closeable: boolean;
    } | null;
    showLayerViewer: boolean;
    /** Non-null when the Selector stats tab is shown. */
    selectorStats: {
        parsedTrace: Trace.TraceModel.ParsedTrace;
    } | null;
    onTabSelected: (tab: Tab, isUserGesture: boolean) => void;
    onTabClosed: (tab: Tab) => void;
    onTreeRowHovered: TreeRowCallback;
    onTreeRowClicked: TreeRowCallback;
    onBottomUpButtonClicked: (node: Trace.Extras.TraceTree.Node | null) => void;
    onEventLogEventHovered: (event: Trace.Types.Events.Event | null) => void;
    onPaintProfilerRequested: (snapshot: SDK.PaintProfiler.PaintProfilerSnapshot) => void;
}
export interface ViewOutput {
    showLayerTree?: (layerTree: TracingFrameLayerTree) => void;
    setPaintProfilerSnapshot?: (snapshot: SDK.PaintProfiler.PaintProfilerSnapshot) => void;
    setPaintProfilerEvent?: (paintProfilerModel: SDK.PaintProfiler.PaintProfilerModel, event: Trace.Types.Events.Event) => void;
    resetPaintProfiler?: () => void;
    setSelectorStatsEvents?: (events: Trace.Types.Events.RecalcStyle[]) => void;
    focusSelectedTabHeader?: () => void;
    highlightEventInTreeView?: (event: Trace.Types.Events.Event | null) => void;
    revealNodeInBottomUpTree?: (node: Trace.Extras.TraceTree.Node | null, groupBySetting?: AggregatedTimelineTreeView.GroupBy) => void;
}
export type View = (input: ViewInput, output: ViewOutput, target: HTMLElement) => void;
export declare const DEFAULT_VIEW: View;
declare const TimelineDetailsPaneBase: Common.ObjectWrapper.EventMixin<TimelineTreeView.EventTypes, typeof UI.Widget.VBox>;
export declare class TimelineDetailsPane extends TimelineDetailsPaneBase {
    #private;
    delegate?: Pick<TimelineModeViewDelegate, 'highlightEvent'>;
    static makeEventWidget(event: Trace.Types.Events.Event, parsedTrace: Trace.TraceModel.ParsedTrace): TimelineDetailsPane;
    constructor(eventLogDelegate: Pick<TimelineModeViewDelegate, 'highlightEvent'>, view?: View);
    constructor(element?: HTMLElement, view?: View);
    requestUpdate(): void;
    performUpdate(): void;
    get tabbedPane(): UI.TabbedPane.TabbedPane | undefined;
    shouldHideOnDetach(): boolean;
    wasShown(): void;
    willHide(): void;
    onDetach(): void;
    /**
     * This selects a given tabbedPane tab.
     * Additionally, if provided a node, we open that node and
     * if a groupBySetting is included, we groupBy.
     */
    selectTab(tabName: Tab, node: Trace.Extras.TraceTree.Node | null, groupBySetting?: AggregatedTimelineTreeView.GroupBy): void;
    getDetailsContentElementForTest(): HTMLElement;
    revealEventInTreeView(event: Trace.Types.Events.Event | null): void;
    set model(data: TimelineDetailsModel);
    setModel(data: TimelineDetailsModel): Promise<void>;
    /**
     * Updates the UI shown in the Summary tab. If the summary tab is not
     * currently selected while a trace is loaded, the update is deferred until
     * the tab becomes active. Clearing (`!this.#parsedTrace`) commits immediately
     * even when another tab is active.
     */
    private updateSummaryPane;
    private updateContents;
    headerElement(): Element;
    hideHeader(): void;
    /**
     * Recalculates and renders the timing breakdown for the active details tab.
     * Panning or zooming triggers rapid bounds updates, so we debounce this call
     * using a trailing debounce. This ensures expensive tree recalculations in
     * detailed views (e.g. Call Tree, Bottom-Up) only run once after user
     * interaction finishes, preventing main-thread CPU spikes mid-gesture.
     */
    private scheduleUpdateContentsFromWindow;
    private updateContentsFromWindow;
    setSelection(selection: TimelineSelection | null): Promise<void>;
    private showAggregatedSelectorStats;
    /**
     * When some events are selected, we show extra tabs. E.g. paint events get
     * the Paint Profiler, and layout events might get CSS Selector Stats if
     * they are available in the trace.
     */
    private appendExtraDetailsTabsForTraceEvent;
    private showEventInPaintProfiler;
    private updateSelectedRangeStats;
}
export {};

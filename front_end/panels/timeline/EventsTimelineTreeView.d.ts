import * as Common from '../../core/common/common.js';
import * as Trace from '../../models/trace/trace.js';
import * as DataGrid from '../../ui/legacy/components/data_grid/data_grid.js';
import { type LitTemplate } from '../../ui/lit/lit.js';
import type { TimelineModeViewDelegate } from './TimelinePanel.js';
import { type TimelineSelection } from './TimelineSelection.js';
import { type GridNode, TimelineTreeView, type View } from './TimelineTreeView.js';
type EventsTreeViewDelegate = Pick<TimelineModeViewDelegate, 'highlightEvent'>;
export declare class EventsTimelineTreeView extends TimelineTreeView {
    #private;
    private readonly filtersControl;
    private currentTree;
    constructor(element?: HTMLElement, delegate?: EventsTreeViewDelegate, view?: View);
    constructor(delegate: EventsTreeViewDelegate, view?: View);
    constructor(element?: HTMLElement, view?: View);
    set delegate(delegate: EventsTreeViewDelegate | undefined);
    filters(): Trace.Extras.TraceFilter.TraceFilter[];
    set activeSelection(selection: TimelineSelection);
    buildTree(): Trace.Extras.TraceTree.Node;
    indexTreeNode(node: Trace.Extras.TraceTree.Node): void;
    protected dataGridNodeForEvent(event: Trace.Types.Events.Event): GridNode | null;
    private onFilterChanged;
    private selectEvent;
    populateColumns(columns: DataGrid.DataGrid.ColumnDescriptor[]): void;
    protected toolbarItems(): LitTemplate;
    detailsForNode(node: Trace.Extras.TraceTree.Node): LitTemplate | null;
    onHover(node: Trace.Extras.TraceTree.Node | null): void;
}
export declare class Filters extends Common.ObjectWrapper.ObjectWrapper<EventTypes> {
    #private;
    private readonly categoryFilter;
    private readonly durationFilter;
    constructor();
    filters(): Trace.Extras.TraceFilter.TraceFilter[];
    toolbarItems(): LitTemplate;
    private notifyFiltersChanged;
    private static readonly durationFilterPresetsMs;
}
declare const enum Events {
    FILTER_CHANGED = "FilterChanged"
}
interface EventTypes {
    [Events.FILTER_CHANGED]: void;
}
export {};

// Copyright 2017 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as Common from '../../core/common/common.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as Trace from '../../models/trace/trace.js';
import * as TraceBounds from '../../services/trace_bounds/trace_bounds.js';
import * as Tracing from '../../services/tracing/tracing.js';
import * as Components from '../../ui/legacy/components/utils/utils.js';
import * as UI from '../../ui/legacy/legacy.js';
import {Directive, Directives, html, type LitTemplate, noChange, nothing, render} from '../../ui/lit/lit.js';
import * as VisualLogging from '../../ui/visual_logging/visual_logging.js';

import * as TimelineComponents from './components/components.js';
import {EventsTimelineTreeView} from './EventsTimelineTreeView.js';
import {targetForEvent} from './TargetForEvent.js';
import {ThirdPartyTreeViewWidget} from './ThirdPartyTreeView.js';
import detailsViewStyles from './timelineDetailsView.css.js';
import {TimelineLayersView} from './TimelineLayersView.js';
import {hasPaintProfilerDataForEvent, TimelinePaintProfilerView} from './TimelinePaintProfilerView.js';
import type {TimelineModeViewDelegate} from './TimelinePanel.js';
import {
  selectionFromRangeMilliSeconds,
  selectionIsEvent,
  selectionIsRange,
  type TimelineSelection,
} from './TimelineSelection.js';
import {TimelineSelectorStatsView} from './TimelineSelectorStatsView.js';
import {
  AggregatedTimelineTreeView,
  BottomUpTimelineTreeView,
  CallTreeTimelineTreeView,
  GridNode,
  TimelineTreeView,
} from './TimelineTreeView.js';
import {TimelineUIUtils} from './TimelineUIUtils.js';
import {TracingFrameLayerTree} from './TracingLayerTree.js';

const UIStrings = {
  /**
   * @description Title for the summary tab in the details view of the Performance panel.
   */
  summary: 'Summary',
  /**
   * @description Title for the bottom-up tab in the details view of the Performance panel.
   */
  bottomup: 'Bottom-up',
  /**
   * @description Title for the call tree tab in the details view of the Performance panel.
   */
  callTree: 'Call tree',
  /**
   * @description Title for the event log tab in the details view of the Performance panel.
   */
  eventLog: 'Event log',
  /**
   * @description Title for the paint profiler tab in the details view of the Performance panel.
   */
  paintProfiler: 'Paint profiler',
  /**
   * @description Title for the layers tab in the details view of the Performance panel.
   */
  layers: 'Layers',
  /**
   * @description Title for the selector stats tab in the details view of the Performance panel.
   */
  selectorStats: 'Selector stats',
} as const;
const str_ = i18n.i18n.registerUIStrings('panels/timeline/TimelineDetailsView.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);
const {widget, widgetRef} = UI.Widget;

export enum Tab {
  /* eslint-disable @typescript-eslint/naming-convention -- Used by web_tests. */
  Details = 'details',
  EventLog = 'event-log',
  CallTree = 'call-tree',
  BottomUp = 'bottom-up',
  PaintProfiler = 'paint-profiler',
  LayerViewer = 'layer-viewer',
  SelectorStats = 'selector-stats',
  /* eslint-enable @typescript-eslint/naming-convention */
}

/** The tabs that show a tree view of the selected range. */
type RangeTab = Tab.BottomUp|Tab.CallTree|Tab.EventLog;

function isTab(tabId: string|null|undefined): tabId is Tab {
  return Object.values(Tab).includes(tabId as Tab);
}

function isRangeTab(tab: Tab): tab is RangeTab {
  return tab === Tab.BottomUp || tab === Tab.CallTree || tab === Tab.EventLog;
}

export interface TimelineDetailsModel {
  parsedTrace: Trace.TraceModel.ParsedTrace|null;
  selectedEvents: Trace.Types.Events.Event[]|null;
  eventToRelatedInsightsMap: TimelineComponents.RelatedInsightChips.EventToRelatedInsightsMap|null;
  entityMapper: Trace.EntityMapper.EntityMapper|null;
}

interface TreeViewModel {
  selectedEvents: Trace.Types.Events.Event[]|null;
  parsedTrace: Trace.TraceModel.ParsedTrace|null;
  entityMapper: Trace.EntityMapper.EntityMapper|null;
}

function revealNodeInBottomUpTree(bottomUp: BottomUpTimelineTreeView, node: Trace.Extras.TraceTree.Node|null,
                                  groupBySetting?: AggregatedTimelineTreeView.GroupBy): void {
  if (groupBySetting) {
    bottomUp.setGroupBySetting(groupBySetting);
    bottomUp.refreshTree();
  }
  if (!node) {
    return;
  }
  // Match GroupNodes by group ID instead of scanning each group's events array.
  const gridNode = node.isGroupNode() ?
      bottomUp.dataGrid.rootNode().children.find((child): child is GridNode =>
                                                     child instanceof GridNode && child.profileNode.id === node.id) ??
          null :
      bottomUp.gridNodeForEvent(node.event);
  if (!gridNode) {
    return;
  }
  bottomUp.selectProfileNode(gridNode.profileNode, true);
  gridNode.expand();
}

interface SelectedRange {
  startTime: Trace.Types.Timing.Milli;
  endTime: Trace.Types.Timing.Milli;
  events: Trace.Types.Events.Event[];
  selection: TimelineSelection|null;
}

/** The data shown in the Summary tab. */
interface SummaryData {
  selectedEvent: Trace.Types.Events.Event|null;
  eventToRelatedInsightsMap: TimelineComponents.RelatedInsightChips.EventToRelatedInsightsMap|null;
  parsedTrace: Trace.TraceModel.ParsedTrace|null;
  entityMapper: Trace.EntityMapper.EntityMapper|null;
  target: SDK.Target.Target|null;
  linkifier: Components.Linkifier.Linkifier|null;
  filmStrip: Trace.Extras.FilmStrip.Data|null;
  selectedRange: SelectedRange|null;
}

type PaintProfilerSource = {
  snapshot: SDK.PaintProfiler.PaintProfilerSnapshot,
}|{
  paintProfilerModel: SDK.PaintProfiler.PaintProfilerModel,
  event: Trace.Types.Events.Event,
};

function renderLayerViewerTab(onPaintProfilerRequested: (snapshot: SDK.PaintProfiler.PaintProfilerSnapshot) => void,
                              output: ViewOutput): LitTemplate {
  // clang-format off
  return html`
    <devtools-widget
        id=${Tab.LayerViewer}
        label=${i18nString(UIStrings.layers)}
        ${widget(TimelineLayersView, {showPaintProfilerCallback: onPaintProfilerRequested})}
        ${widgetRef(TimelineLayersView, layersView => {
          output.showLayerTree = layerTree => layersView.showLayerTree(layerTree);
        })}></devtools-widget>`;
  // clang-format on
}

function renderPaintProfilerTab(paintProfiler: {parsedTrace: Trace.TraceModel.ParsedTrace, closeable: boolean},
                                output: ViewOutput): LitTemplate {
  // clang-format off
  return html`
    <devtools-widget
        id=${Tab.PaintProfiler}
        label=${i18nString(UIStrings.paintProfiler)}
        ?closeable=${paintProfiler.closeable}
        ${widget(TimelinePaintProfilerView, {parsedTrace: paintProfiler.parsedTrace})}
        ${widgetRef(TimelinePaintProfilerView, paintProfilerView => {
          output.setPaintProfilerSnapshot = snapshot => paintProfilerView.setSnapshot(snapshot);
          output.setPaintProfilerEvent = (paintProfilerModel, event) => {
            paintProfilerView.setEvent(paintProfilerModel, event);
          };
          output.resetPaintProfiler = () => paintProfilerView.reset();
        })}></devtools-widget>`;
  // clang-format on
}

function renderSelectorStatsTab(selectorStats: {parsedTrace: Trace.TraceModel.ParsedTrace},
                                output: ViewOutput): LitTemplate {
  // clang-format off
  return html`
    <devtools-widget
        id=${Tab.SelectorStats}
        label=${i18nString(UIStrings.selectorStats)}
        ${widget(TimelineSelectorStatsView, {parsedTrace: selectorStats.parsedTrace})}
        ${widgetRef(TimelineSelectorStatsView, selectorStatsView => {
          output.setSelectorStatsEvents = events => selectorStatsView.setAggregatedEvents(events);
        })}></devtools-widget>`;
  // clang-format on
}

type TreeRowCallback = (node: Trace.Extras.TraceTree.Node|null, events?: Trace.Types.Events.Event[]) => void;

type TreeRowEventData = TimelineTreeView.EventTypes[TimelineTreeView.Events.TREE_ROW_HOVERED];

export interface ViewInput {
  /** When set, only the summary is shown, without the tab headers. */
  headerHidden: boolean;
  selectedTab: Tab;
  summary: SummaryData;
  treeViewModel: TreeViewModel;
  rangeSelections: ReadonlyMap<RangeTab, TimelineSelection>;
  /** Non-null when the Paint profiler tab is shown. */
  paintProfiler: {parsedTrace: Trace.TraceModel.ParsedTrace, closeable: boolean}|null;
  showLayerViewer: boolean;
  /** Non-null when the Selector stats tab is shown. */
  selectorStats: {parsedTrace: Trace.TraceModel.ParsedTrace}|null;
  onTabSelected: (tab: Tab, isUserGesture: boolean) => void;
  onTabClosed: (tab: Tab) => void;
  onTreeRowHovered: TreeRowCallback;
  onTreeRowClicked: TreeRowCallback;
  onBottomUpButtonClicked: (node: Trace.Extras.TraceTree.Node|null) => void;
  onEventLogEventHovered: (event: Trace.Types.Events.Event|null) => void;
  onPaintProfilerRequested: (snapshot: SDK.PaintProfiler.PaintProfilerSnapshot) => void;
}

export interface ViewOutput {
  showLayerTree?: (layerTree: TracingFrameLayerTree) => void;
  setPaintProfilerSnapshot?: (snapshot: SDK.PaintProfiler.PaintProfilerSnapshot) => void;
  setPaintProfilerEvent?: (paintProfilerModel: SDK.PaintProfiler.PaintProfilerModel,
                           event: Trace.Types.Events.Event) => void;
  resetPaintProfiler?: () => void;
  setSelectorStatsEvents?: (events: Trace.Types.Events.RecalcStyle[]) => void;
  focusSelectedTabHeader?: () => void;
  highlightEventInTreeView?: (event: Trace.Types.Events.Event|null) => void;
  revealNodeInBottomUpTree?: (node: Trace.Extras.TraceTree.Node|null,
                              groupBySetting?: AggregatedTimelineTreeView.GroupBy) => void;
}

export type View = (input: ViewInput, output: ViewOutput, target: HTMLElement) => void;

type TreeViewParams = Pick<TimelineTreeView, 'model'>&Partial<Pick<TimelineTreeView, 'activeSelection'>>;

function treeViewParams(input: ViewInput, tab: RangeTab): TreeViewParams {
  const activeSelection = input.rangeSelections.get(tab);
  return activeSelection ? {model: input.treeViewModel, activeSelection} : {model: input.treeViewModel};
}

/**
 * Renders the summary content only when the committed summary changes, so
 * unrelated re-renders of the details pane don't re-run the async rendering of
 * the selected event details.
 */
class SummaryContentDirective extends Directive.Directive {
  #summary?: SummaryData;

  render(_summary: SummaryData, renderContent: () => LitTemplate): LitTemplate {
    return renderContent();
  }

  override update(_part: Directive.Part, [summary, renderContent]: [SummaryData, () => LitTemplate]): LitTemplate|
      typeof noChange {
    if (summary === this.#summary) {
      return noChange;
    }
    this.#summary = summary;
    return this.render(summary, renderContent);
  }
}

const summaryContent = Directive.directive(SummaryContentDirective);

export const DEFAULT_VIEW: View = (input, output, target) => {
  const renderSummary = (): LitTemplate => {
    const renderContent = (): LitTemplate => {
      const summaryInput: SummaryViewInput = {
        ...input.summary,
        onTreeRowHovered: input.onTreeRowHovered,
        onBottomUpButtonClicked: input.onBottomUpButtonClicked,
        onTreeRowClicked: input.onTreeRowClicked,
      };
      // clang-format off
      return html`
        ${input.summary.selectedEvent ? Directives.until(renderSelectedEventDetails(summaryInput)) : nothing}
        ${input.summary.selectedRange ? generateRangeSummaryDetails(summaryInput) : nothing}
        <devtools-widget data-related-insight-chips ${widget(
          TimelineComponents.RelatedInsightChips.RelatedInsightChips, {
            activeEvent: input.summary.selectedEvent,
            eventToInsightsMap: input.summary.eventToRelatedInsightsMap,
          })}></devtools-widget>`;
      // clang-format on
    };
    // clang-format off
    return html`
      <div
          id=${Tab.Details}
          label=${i18nString(UIStrings.summary)}
          class="timeline-details-view timeline-details-view-body"
          jslog=${VisualLogging.pane('details').track({resize: true})}>
        ${summaryContent(input.summary, renderContent)}
      </div>`;
    // clang-format on
  };

  if (input.headerHidden) {
    render(html`<style>${detailsViewStyles}</style>${renderSummary()}`, target,
           {container: {classes: ['timeline-details']}});
    return;
  }

  const onTreeRowHovered = (event: CustomEvent<TreeRowEventData>): void =>
      input.onTreeRowHovered(event.detail.node, event.detail.events);
  const onTreeRowClicked = (event: CustomEvent<TreeRowEventData>): void =>
      input.onTreeRowClicked(event.detail.node, event.detail.events);
  // clang-format off
  render(html`
    <style>${detailsViewStyles}</style>
    <devtools-tabbed-pane
        .selectedTab=${Directives.live(input.selectedTab)}
        .headerJslog=${`${VisualLogging.toolbar('sidebar').track({
          keydown: 'ArrowUp|ArrowLeft|ArrowDown|ArrowRight|Enter|Space',
        })}`}
        ${widgetRef(UI.TabbedPane.TabbedPane, tabbedPane => {
          output.focusSelectedTabHeader = () => tabbedPane.focusSelectedTabHeader();
          output.highlightEventInTreeView = event => {
            if (tabbedPane.visibleView instanceof TimelineTreeView) {
              tabbedPane.visibleView.highlightEventInTree(event);
            }
          };
          output.revealNodeInBottomUpTree = (node, groupBySetting) => {
            if (tabbedPane.visibleView instanceof BottomUpTimelineTreeView) {
              revealNodeInBottomUpTree(tabbedPane.visibleView, node, groupBySetting);
            }
          };
        })}
        @select=${(event: CustomEvent<{tabId: string|null, isUserGesture?: boolean}>) => {
          if (event.target === event.currentTarget && isTab(event.detail.tabId)) {
            input.onTabSelected(event.detail.tabId, Boolean(event.detail.isUserGesture));
          }
        }}
        @close=${(event: CustomEvent<{tabId: string, isUserGesture?: boolean}>) => {
          if (event.target === event.currentTarget && event.detail.isUserGesture && isTab(event.detail.tabId)) {
            input.onTabClosed(event.detail.tabId);
          }
        }}>
      ${renderSummary()}
      <devtools-widget
          id=${Tab.BottomUp}
          label=${i18nString(UIStrings.bottomup)}
          ${widget<typeof BottomUpTimelineTreeView, 'model'>(
            BottomUpTimelineTreeView, treeViewParams(input, Tab.BottomUp))}
          @TreeRowHovered=${onTreeRowHovered}
          @TreeRowClicked=${onTreeRowClicked}></devtools-widget>
      <devtools-widget
          id=${Tab.CallTree}
          label=${i18nString(UIStrings.callTree)}
          ${widget<typeof CallTreeTimelineTreeView, 'model'>(
            CallTreeTimelineTreeView, treeViewParams(input, Tab.CallTree))}
          @TreeRowHovered=${onTreeRowHovered}
          @TreeRowClicked=${onTreeRowClicked}></devtools-widget>
      <devtools-widget
          id=${Tab.EventLog}
          label=${i18nString(UIStrings.eventLog)}
          ${widget<(element: HTMLElement) => EventsTimelineTreeView, 'model'>(
            element => new EventsTimelineTreeView(element, {highlightEvent: input.onEventLogEventHovered}),
            treeViewParams(input, Tab.EventLog))}
          @TreeRowHovered=${onTreeRowHovered}
          @TreeRowClicked=${onTreeRowClicked}></devtools-widget>
      ${input.showLayerViewer ? renderLayerViewerTab(input.onPaintProfilerRequested, output) : nothing}
      ${input.paintProfiler ? renderPaintProfilerTab(input.paintProfiler, output) : nothing}
      ${input.selectorStats ? renderSelectorStatsTab(input.selectorStats, output) : nothing}
    </devtools-tabbed-pane>`,
    target, {container: {classes: ['timeline-details']}});
  // clang-format on
};

const TimelineDetailsPaneBase: Common.ObjectWrapper.EventMixin<TimelineTreeView.EventTypes, typeof UI.Widget.VBox> =
    Common.ObjectWrapper.eventMixin(
        UI.Widget.VBox,
    );

export class TimelineDetailsPane extends TimelineDetailsPaneBase {
  delegate?: Pick<TimelineModeViewDelegate, 'highlightEvent'>;
  readonly #view: View;
  readonly #detailsLinkifier = new Components.Linkifier.Linkifier();
  #summary: SummaryData = {
    selectedEvent: null,
    eventToRelatedInsightsMap: null,
    parsedTrace: null,
    entityMapper: null,
    target: null,
    linkifier: null,
    filmStrip: null,
    selectedRange: null,
  };
  #renderedSummary: SummaryData = {...this.#summary};
  #summaryNeedsUpdate = false;
  #selectedEvents: Trace.Types.Events.Event[]|null = null;
  #output: ViewOutput = {};
  #headerHidden = false;
  #tabHistory: Tab[] = [Tab.Details];
  #preferredTab: Tab = Tab.Details;
  #treeViewModel: TreeViewModel = {selectedEvents: null, parsedTrace: null, entityMapper: null};
  readonly #rangeSelections = new Map<RangeTab, TimelineSelection>();
  #paintProfilerTab: {closeable: boolean}|null = null;
  #layerViewerShown = false;
  #selectorStatsShown = false;
  #pendingLayerTree: TracingFrameLayerTree|null = null;
  #pendingPaintProfilerSource: PaintProfilerSource|null = null;
  #pendingSelectorStatsEvents: Trace.Types.Events.RecalcStyle[]|null = null;
  #selection: TimelineSelection|null = null;
  #needsUpdate = true;
  #hasPendingWindowUpdate = false;
  #debouncedUpdateContentsFromWindow: (() => void)&
      {cancel: () => void} = Common.Debouncer.debounce(() => this.updateContentsFromWindow(), 100);
  #parsedTrace: Trace.TraceModel.ParsedTrace|null = null;
  #modelInput?: TimelineDetailsModel;
  #eventToRelatedInsightsMap: TimelineComponents.RelatedInsightChips.EventToRelatedInsightsMap|null = null;
  #onTraceBoundsChangeBound = this.#onTraceBoundsChange.bind(this);
  #boundsStateWhenHidden?: Readonly<TraceBounds.TraceBounds.TraceWindows<Trace.Types.Timing.Micro>>;
  #entityMapper: Trace.EntityMapper.EntityMapper|null = null;

  static makeEventWidget(
      event: Trace.Types.Events.Event,
      parsedTrace: Trace.TraceModel.ParsedTrace,
      ): TimelineDetailsPane {
    // Highlighting events from the event log is not relevant for an AI
    // assistant widget, which only shows the summary.
    const pane = new TimelineDetailsPane({highlightEvent: () => {}});
    pane.hideHeader();
    const entityMapper = new Trace.EntityMapper.EntityMapper(parsedTrace);
    void pane
        .setModel({
          parsedTrace,
          selectedEvents: [event],
          eventToRelatedInsightsMap: null,
          entityMapper,
        })
        .then(() => {
          void pane.setSelection({
            event,
          });
        });
    return pane;
  }

  constructor(eventLogDelegate: Pick<TimelineModeViewDelegate, 'highlightEvent'>, view?: View);
  constructor(element?: HTMLElement, view?: View);
  constructor(
      elementOrDelegate?: HTMLElement|Pick<TimelineModeViewDelegate, 'highlightEvent'>,
      view: View = DEFAULT_VIEW,
  ) {
    const isElement = elementOrDelegate === undefined || elementOrDelegate instanceof HTMLElement;
    super(isElement ? elementOrDelegate : undefined);
    this.delegate = isElement ? undefined : elementOrDelegate;
    this.#view = view;
    this.requestUpdate();
  }

  override requestUpdate(): void {
    this.#needsUpdate = true;
    super.requestUpdate();
  }

  override performUpdate(): void {
    this.#needsUpdate = false;
    const parsedTrace = this.#parsedTrace;
    const input: ViewInput = {
      headerHidden: this.#headerHidden,
      selectedTab: this.#selectedTab(),
      summary: this.#renderedSummary,
      treeViewModel: this.#treeViewModel,
      rangeSelections: this.#rangeSelections,
      paintProfiler:
          this.#paintProfilerTab && parsedTrace ? {parsedTrace, closeable: this.#paintProfilerTab.closeable} : null,
      showLayerViewer: this.#layerViewerShown,
      selectorStats: this.#selectorStatsShown && parsedTrace ? {parsedTrace} : null,
      onTabSelected: this.#onTabSelected,
      onTabClosed: this.#onTabClosed,
      onTreeRowHovered: this.#onTreeRowHovered,
      onTreeRowClicked: this.#onTreeRowClicked,
      onBottomUpButtonClicked: this.#onBottomUpButtonClicked,
      onEventLogEventHovered: this.#onEventLogEventHovered,
      onPaintProfilerRequested: this.#onPaintProfilerRequested,
    };
    const output: ViewOutput = {};
    this.#view(input, output, this.contentElement);
    this.#output = output;
    this.#flushPendingTabData();
  }

  #setPendingPaintProfilerSource(source: PaintProfilerSource|null): void {
    if (this.#pendingPaintProfilerSource && 'snapshot' in this.#pendingPaintProfilerSource &&
        (!source || !('snapshot' in source) || source.snapshot !== this.#pendingPaintProfilerSource.snapshot)) {
      this.#pendingPaintProfilerSource.snapshot.release();
    }
    this.#pendingPaintProfilerSource = source;
  }

  // Used by third_party/blink/web_tests/http/tests/devtools/a11y-axe-core/performance/performance-pane-a11y-test.js.
  get tabbedPane(): UI.TabbedPane.TabbedPane|undefined {
    return this.contentElement.querySelector<UI.TabbedPane.TabbedPaneElement>(':scope > devtools-tabbed-pane')
        ?.getWidget();
  }

  override shouldHideOnDetach(): boolean {
    return false;
  }

  readonly #onTreeRowHovered: TreeRowCallback = (node, events) => {
    this.dispatchEventToListeners(TimelineTreeView.Events.TREE_ROW_HOVERED, {node, events});
  };

  readonly #onTreeRowClicked: TreeRowCallback = (node, events) => {
    this.dispatchEventToListeners(TimelineTreeView.Events.TREE_ROW_CLICKED, {node, events});
  };

  readonly #onBottomUpButtonClicked = (node: Trace.Extras.TraceTree.Node|null): void => {
    this.selectTab(Tab.BottomUp, node, AggregatedTimelineTreeView.GroupBy.ThirdParties);
  };

  readonly #onEventLogEventHovered = (event: Trace.Types.Events.Event|null): void => {
    this.delegate?.highlightEvent(event);
  };

  override wasShown(): void {
    super.wasShown();
    if (this.#needsUpdate) {
      this.requestUpdate();
    }
    TraceBounds.TraceBounds.onChange(this.#onTraceBoundsChangeBound);
    const micro = TraceBounds.TraceBounds.BoundsManager.instance().state()?.micro;
    const prev = this.#boundsStateWhenHidden;
    const boundsChanged = Boolean(prev && micro &&
                                  (prev.entireTraceBounds !== micro.entireTraceBounds ||
                                   prev.minimapTraceBounds !== micro.minimapTraceBounds ||
                                   prev.timelineTraceWindow !== micro.timelineTraceWindow));
    if (boundsChanged || this.#hasPendingWindowUpdate) {
      if (this.#selection) {
        void this.setSelection(this.#selection);
      } else {
        this.scheduleUpdateContentsFromWindow();
      }
    }
    this.#boundsStateWhenHidden = undefined;
  }

  override willHide(): void {
    TraceBounds.TraceBounds.removeListener(this.#onTraceBoundsChangeBound);
    this.#debouncedUpdateContentsFromWindow.cancel();
    const micro = TraceBounds.TraceBounds.BoundsManager.instance().state()?.micro;
    this.#boundsStateWhenHidden = micro ? {...micro} : undefined;
    super.willHide();
  }

  override onDetach(): void {
    this.#debouncedUpdateContentsFromWindow.cancel();
    this.#setPendingPaintProfilerSource(null);
    super.onDetach();
  }

  /**
   * This selects a given tabbedPane tab.
   * Additionally, if provided a node, we open that node and
   * if a groupBySetting is included, we groupBy.
   */
  selectTab(tabName: Tab, node: Trace.Extras.TraceTree.Node|null, groupBySetting?: AggregatedTimelineTreeView.GroupBy):
      void {
    if (!this.#isTabAvailable(tabName)) {
      return;
    }
    this.#onTabSelected(tabName, /* isUserGesture */ true);
    void this.#revealSelectedTab(tabName, node, groupBySetting);
  }

  async #revealSelectedTab(tabName: Tab, node: Trace.Extras.TraceTree.Node|null,
                           groupBySetting?: AggregatedTimelineTreeView.GroupBy): Promise<void> {
    await this.updateComplete;
    /**
     * For a11y, ensure that the header is focused.
     */
    this.#output.focusSelectedTabHeader?.();

    // We currently only support selecting Details and BottomUp via the 3P insight.
    switch (tabName) {
      case Tab.CallTree:
      case Tab.EventLog:
      case Tab.PaintProfiler:
      case Tab.LayerViewer:
      case Tab.SelectorStats: {
        break;
      }
      case Tab.Details: {
        this.updateContentsFromWindow();
        break;
      }
      case Tab.BottomUp: {
        this.#output.revealNodeInBottomUpTree?.(node, groupBySetting);
        break;
      }
      default: {
        Platform.assertNever(tabName, `Unknown Tab: ${tabName}. Add new case to switch.`);
      }
    }
  }

  getDetailsContentElementForTest(): HTMLElement {
    const summaryElement = this.contentElement.querySelector<HTMLElement>(`#${Tab.Details}`);
    if (!summaryElement) {
      throw new Error('The summary view is not rendered.');
    }
    return summaryElement;
  }

  revealEventInTreeView(event: Trace.Types.Events.Event|null): void {
    this.#output.highlightEventInTreeView?.(event);
  }

  async #onTraceBoundsChange(event: TraceBounds.TraceBounds.StateChangedEvent): Promise<void> {
    if (event.updateType === 'MINIMAP_BOUNDS') {
      // If new minimap bounds are set, we might need to update the selected entry summary because
      // the links to other entries (ex. initiator) might be outside of the new breadcrumb.
      if (this.#selection) {
        await this.setSelection(this.#selection);
      }
    }

    if (event.updateType === 'RESET' || event.updateType === 'VISIBLE_WINDOW') {
      // If the update type was a changing of the minimap bounds, we do not
      // need to redraw.
      if (!this.#selection) {
        this.scheduleUpdateContentsFromWindow();
      }
    }
  }

  set model(data: TimelineDetailsModel) {
    if (this.#modelInput && this.#modelInput.parsedTrace === data.parsedTrace &&
        this.#modelInput.selectedEvents === data.selectedEvents &&
        this.#modelInput.eventToRelatedInsightsMap === data.eventToRelatedInsightsMap &&
        this.#modelInput.entityMapper === data.entityMapper) {
      return;
    }
    void this.setModel(data);
  }

  async setModel(data: TimelineDetailsModel): Promise<void> {
    this.#modelInput = data;
    this.#parsedTrace = data.parsedTrace;
    this.#entityMapper =
        data.parsedTrace ? (data.entityMapper ?? new Trace.EntityMapper.EntityMapper(data.parsedTrace)) : null;
    this.#selectedEvents = data.selectedEvents;
    this.#eventToRelatedInsightsMap = data.eventToRelatedInsightsMap;
    this.#summary = {
      selectedEvent: null,
      selectedRange: null,
      eventToRelatedInsightsMap: data.eventToRelatedInsightsMap,
      parsedTrace: data.parsedTrace,
      entityMapper: this.#entityMapper,
      target: null,
      linkifier: null,
      filmStrip: data.parsedTrace ? Trace.Extras.FilmStrip.fromHandlerData(data.parsedTrace.data) : null,
    };
    this.#closeExtraTabs();
    this.#rangeSelections.clear();
    this.#treeViewModel = {
      selectedEvents: data.selectedEvents,
      parsedTrace: data.parsedTrace,
      entityMapper: this.#entityMapper,
    };
    this.#debouncedUpdateContentsFromWindow.cancel();
    this.#hasPendingWindowUpdate = false;
    this.#detailsLinkifier.reset();
    this.#selection = null;
    this.requestUpdate();
    // `setSelection(null)` short-circuits without updating the summary pane when any
    // of these dependencies are missing, so trigger the update directly.
    if (!this.#parsedTrace || !this.#selectedEvents || !TraceBounds.TraceBounds.BoundsManager.instance().state()) {
      void this.updateSummaryPane();
    }
    await this.setSelection(null);
  }

  /**
   * Updates the UI shown in the Summary tab. If the summary tab is not
   * currently selected while a trace is loaded, the update is deferred until
   * the tab becomes active. Clearing (`!this.#parsedTrace`) commits immediately
   * even when another tab is active.
   */
  private async updateSummaryPane(): Promise<void> {
    this.requestUpdate();

    if (this.#parsedTrace && this.#selectedTab() !== Tab.Details) {
      this.#summaryNeedsUpdate = true;
      return;
    }

    this.#summaryNeedsUpdate = false;
    this.#commitSummary();
    await this.updateComplete;
  }

  #commitSummary(): void {
    this.#renderedSummary = {...this.#summary};
  }

  private updateContents(): void {
    const traceBoundsState = TraceBounds.TraceBounds.BoundsManager.instance().state();
    if (!traceBoundsState) {
      return;
    }
    const visibleWindow = traceBoundsState.milli.timelineTraceWindow;
    const selectedTab = this.#selectedTab();
    if (isRangeTab(selectedTab)) {
      this.#rangeSelections.set(
          selectedTab, this.#selection || selectionFromRangeMilliSeconds(visibleWindow.min, visibleWindow.max));
      this.requestUpdate();
    }
  }

  headerElement(): Element {
    if (!this.tabbedPane) {
      this.performUpdate();
    }
    const tabbedPane = this.tabbedPane;
    if (!tabbedPane) {
      throw new Error('The details view header is not rendered.');
    }
    return tabbedPane.headerElement();
  }

  hideHeader(): void {
    this.#headerHidden = true;
    this.requestUpdate();
  }

  /**
   * Recalculates and renders the timing breakdown for the active details tab.
   * Panning or zooming triggers rapid bounds updates, so we debounce this call
   * using a trailing debounce. This ensures expensive tree recalculations in
   * detailed views (e.g. Call Tree, Bottom-Up) only run once after user
   * interaction finishes, preventing main-thread CPU spikes mid-gesture.
   */
  private scheduleUpdateContentsFromWindow(forceImmediateUpdate = false): void {
    if (!this.#parsedTrace) {
      this.#hasPendingWindowUpdate = false;
      this.#closeExtraTabs();
      void this.updateSummaryPane();
      return;
    }
    if (forceImmediateUpdate) {
      this.#debouncedUpdateContentsFromWindow.cancel();
      this.#hasPendingWindowUpdate = false;
      this.updateContentsFromWindow();
      return;
    }

    this.#hasPendingWindowUpdate = true;
    this.#debouncedUpdateContentsFromWindow();
  }

  private updateContentsFromWindow(): void {
    this.#hasPendingWindowUpdate = false;
    const traceBoundsState = TraceBounds.TraceBounds.BoundsManager.instance().state();
    if (!traceBoundsState) {
      return;
    }
    const visibleWindow = traceBoundsState.milli.timelineTraceWindow;
    void this.updateSelectedRangeStats(visibleWindow.min, visibleWindow.max);
    this.updateContents();
  }

  #addLayerTreeForSelectedFrame(frame: Trace.Types.Events.LegacyTimelineFrame): void {
    const target = SDK.TargetManager.TargetManager.instance().rootTarget();
    if (frame.layerTree && target) {
      this.#pendingLayerTree = new TracingFrameLayerTree(target, frame.layerTree);
      if (!this.#layerViewerShown) {
        this.#layerViewerShown = true;
        this.#onTabAppended(Tab.LayerViewer);
      }
      this.requestUpdate();
    }
  }

  async #setSelectionForTraceEvent(event: Trace.Types.Events.Event): Promise<void> {
    if (!this.#parsedTrace) {
      return;
    }

    this.#summary.selectedRange = null;
    this.#summary.selectedEvent = event;
    this.#summary.eventToRelatedInsightsMap = this.#eventToRelatedInsightsMap;
    this.#summary.linkifier = this.#detailsLinkifier;
    this.#summary.target = targetForEvent(this.#parsedTrace, event);
    this.#closeExtraTabs();
    this.appendExtraDetailsTabsForTraceEvent(event);
    await this.updateSummaryPane();
  }

  async setSelection(selection: TimelineSelection|null): Promise<void> {
    if (!this.#parsedTrace) {
      // You can't make a selection if we have no trace data.
      return;
    }
    this.#detailsLinkifier.reset();
    this.#selection = selection;
    if (!this.#selection) {
      this.#summary.selectedEvent = null;
      // Update instantly using forceImmediateUpdate, since we are only
      // making a single call and don't need to debounce.
      this.scheduleUpdateContentsFromWindow(/* forceImmediateUpdate */ true);
      return;
    }

    if (selectionIsEvent(selection)) {
      // Cancel any pending debounced range stats update
      this.#debouncedUpdateContentsFromWindow.cancel();
      this.#hasPendingWindowUpdate = false;

      await this.#setSelectionForTraceEvent(selection.event);
    } else if (selectionIsRange(selection)) {
      this.#debouncedUpdateContentsFromWindow.cancel();
      this.#hasPendingWindowUpdate = false;
      const timings = Trace.Helpers.Timing.traceWindowMicroSecondsToMilliSeconds(selection.bounds);
      await this.updateSelectedRangeStats(timings.min, timings.max);
    }

    this.updateContents();
  }

  #selectedTab(): Tab {
    if (this.#headerHidden) {
      return Tab.Details;
    }
    return this.#tabHistory.find(tab => this.#isTabAvailable(tab)) ?? Tab.Details;
  }

  #isTabAvailable(tab: Tab): boolean {
    switch (tab) {
      case Tab.Details:
      case Tab.BottomUp:
      case Tab.CallTree:
      case Tab.EventLog:
        return true;
      case Tab.PaintProfiler:
        return this.#paintProfilerTab !== null && this.#parsedTrace !== null;
      case Tab.LayerViewer:
        return this.#layerViewerShown;
      case Tab.SelectorStats:
        return this.#selectorStatsShown && this.#parsedTrace !== null;
      default:
        Platform.assertNever(tab, `Unknown Tab: ${tab}. Add new case to switch.`);
    }
  }

  #recordSelectedTab(tab: Tab): void {
    this.#tabHistory = [tab, ...this.#tabHistory.filter(previousTab => previousTab !== tab)];
  }

  #onTabAppended(tab: Tab): void {
    if (this.#preferredTab === tab) {
      this.#recordSelectedTab(tab);
    }
  }

  readonly #onTabSelected = (tab: Tab, isUserGesture: boolean): void => {
    if (!isUserGesture) {
      return;
    }
    const previousTab = this.#selectedTab();
    this.#recordSelectedTab(tab);
    let needsUpdate = previousTab !== tab;
    if (tab === Tab.Details && this.#summaryNeedsUpdate) {
      this.#summaryNeedsUpdate = false;
      this.#commitSummary();
      needsUpdate = true;
    }
    if (isUserGesture) {
      this.#preferredTab = tab;
      this.updateContents();
    }
    if (needsUpdate) {
      this.requestUpdate();
    }
  };

  #closeExtraTabs(): void {
    this.#output.resetPaintProfiler?.();
    this.#paintProfilerTab = null;
    this.#layerViewerShown = false;
    this.#selectorStatsShown = false;
    this.#setPendingPaintProfilerSource(null);
    this.#pendingLayerTree = null;
    this.#pendingSelectorStatsEvents = null;
  }

  /** Hands over data to the legacy tab widgets once they are rendered. */
  #flushPendingTabData(): void {
    const output = this.#output;
    if (this.#pendingLayerTree && output.showLayerTree) {
      output.showLayerTree(this.#pendingLayerTree);
      this.#pendingLayerTree = null;
    }
    const paintProfilerSource = this.#pendingPaintProfilerSource;
    if (paintProfilerSource && 'snapshot' in paintProfilerSource && output.setPaintProfilerSnapshot) {
      output.setPaintProfilerSnapshot(paintProfilerSource.snapshot);
      this.#pendingPaintProfilerSource = null;
    } else if (paintProfilerSource && 'event' in paintProfilerSource && output.setPaintProfilerEvent) {
      output.setPaintProfilerEvent(paintProfilerSource.paintProfilerModel, paintProfilerSource.event);
      this.#pendingPaintProfilerSource = null;
    }
    if (this.#pendingSelectorStatsEvents && output.setSelectorStatsEvents) {
      output.setSelectorStatsEvents(this.#pendingSelectorStatsEvents);
      this.#pendingSelectorStatsEvents = null;
    }
  }

  readonly #onTabClosed = (tab: Tab): void => {
    if (tab === Tab.PaintProfiler) {
      this.#output.resetPaintProfiler?.();
      this.#paintProfilerTab = null;
      this.#setPendingPaintProfilerSource(null);
    } else if (tab === Tab.LayerViewer) {
      this.#layerViewerShown = false;
    } else if (tab === Tab.SelectorStats) {
      this.#selectorStatsShown = false;
    } else {
      return;
    }
    this.#tabHistory = this.#tabHistory.filter(previousTab => previousTab !== tab);
    this.requestUpdate();
  };

  readonly #onPaintProfilerRequested = (snapshot: SDK.PaintProfiler.PaintProfilerSnapshot): void => {
    if (!this.#parsedTrace) {
      snapshot.release();
      return;
    }
    this.#setPendingPaintProfilerSource({snapshot});
    if (!this.#paintProfilerTab) {
      this.#paintProfilerTab = {closeable: true};
      this.#onTabAppended(Tab.PaintProfiler);
    }
    this.#onTabSelected(Tab.PaintProfiler, /* isUserGesture */ true);
    this.requestUpdate();
  };

  private showAggregatedSelectorStats(events: Trace.Types.Events.RecalcStyle[]): void {
    this.#pendingSelectorStatsEvents = events;
    if (!this.#selectorStatsShown) {
      this.#selectorStatsShown = true;
      this.#onTabAppended(Tab.SelectorStats);
    }
    this.requestUpdate();
  }

  /**
   * When some events are selected, we show extra tabs. E.g. paint events get
   * the Paint Profiler, and layout events might get CSS Selector Stats if
   * they are available in the trace.
   */
  private appendExtraDetailsTabsForTraceEvent(event: Trace.Types.Events.Event): void {
    if (Trace.Types.Events.isLegacyTimelineFrame(event)) {
      this.#addLayerTreeForSelectedFrame(event);
    }

    if (Trace.Types.Events.isPaint(event) || Trace.Types.Events.isRasterTask(event)) {
      this.showEventInPaintProfiler(event);
    }

    if (Trace.Types.Events.isRecalcStyle(event) &&
        this.#parsedTrace?.data.SelectorStats.dataForRecalcStyleEvent.has(event)) {
      this.showAggregatedSelectorStats([event]);
    }
  }

  private showEventInPaintProfiler(event: Trace.Types.Events.Event): void {
    const paintProfilerModel =
        SDK.TargetManager.TargetManager.instance().models(SDK.PaintProfiler.PaintProfilerModel)[0];
    if (!paintProfilerModel || !this.#parsedTrace) {
      return;
    }
    if (!hasPaintProfilerDataForEvent(this.#parsedTrace, event)) {
      return;
    }
    this.#setPendingPaintProfilerSource({paintProfilerModel, event});
    if (!this.#paintProfilerTab) {
      this.#paintProfilerTab = {closeable: false};
      this.#onTabAppended(Tab.PaintProfiler);
    }
    this.requestUpdate();
  }

  private async updateSelectedRangeStats(startTime: Trace.Types.Timing.Milli,
                                         endTime: Trace.Types.Timing.Milli): Promise<void> {
    if (!this.#selectedEvents || !this.#parsedTrace || !this.#entityMapper) {
      return;
    }

    this.#summary.selectedEvent = null;
    this.#summary.selectedRange = {
      events: this.#selectedEvents,
      startTime,
      endTime,
      selection: this.#selection,
    };

    this.#closeExtraTabs();

    // Show aggregated selector stats when the selected range contains
    // recalculate style events with selector stats data.
    const selectorStatsData = this.#parsedTrace.data.SelectorStats.dataForRecalcStyleEvent;
    if (selectorStatsData.size > 0) {
      const eventsInRange = Trace.Helpers.Trace
                                .findRecalcStyleEvents(
                                    this.#selectedEvents,
                                    Trace.Helpers.Timing.milliToMicro(startTime),
                                    Trace.Helpers.Timing.milliToMicro(endTime),
                                    )
                                .filter(event => selectorStatsData.has(event));
      if (eventsInRange.length > 0) {
        this.showAggregatedSelectorStats(eventsInRange);
      }
    }

    await this.updateSummaryPane();
  }
}

interface SummaryViewInput extends SummaryData {
  onTreeRowHovered: TreeRowCallback;
  onBottomUpButtonClicked: (_node: Trace.Extras.TraceTree.Node|null) => void;
  onTreeRowClicked: TreeRowCallback;
}

function generateRangeSummaryDetails(input: SummaryViewInput): LitTemplate {
  // clang-format off
  return html`${widget(TimelineComponents.TimelineRangeSummaryView.TimelineRangeSummaryView, {
    data: {
      parsedTrace: input.parsedTrace,
      events: input.selectedRange?.events,
      startTime: input.selectedRange?.startTime,
      endTime: input.selectedRange?.endTime,
      thirdPartyTreeTemplate:  input.selectedRange ? html`${widget(ThirdPartyTreeViewWidget, {
        model: {
          parsedTrace: input.parsedTrace,
          entityMapper: input.entityMapper,
          selectedEvents: input.selectedRange.events ?? null,
        },
        activeSelection: input.selectedRange.selection ||
            selectionFromRangeMilliSeconds(input.selectedRange.startTime, input.selectedRange.endTime),
        onRowHovered: input.onTreeRowHovered,
        onBottomUpButtonClicked: input.onBottomUpButtonClicked,
        onRowClicked: input.onTreeRowClicked,
        })}` : nothing,
    } as TimelineComponents.TimelineRangeSummaryView.TimelineRangeSummaryViewData,
  })}`;
  // clang-format on
}

async function renderSelectedEventDetails(
    input: SummaryViewInput,
    ): Promise<LitTemplate> {
  const {selectedEvent, parsedTrace, linkifier} = input;
  if (!selectedEvent || !parsedTrace || !linkifier) {
    return nothing;
  }
  const traceRecordingIsFresh =
      parsedTrace ? Tracing.FreshRecording.Tracker.instance().recordingIsFresh(parsedTrace) : false;

  if (Trace.Types.Events.isSyntheticLayoutShift(selectedEvent) ||
      Trace.Types.Events.isSyntheticLayoutShiftCluster(selectedEvent)) {
    // clang-format off
    return html`
      <devtools-widget data-layout-shift-details ${widget(
        TimelineComponents.LayoutShiftDetails.LayoutShiftDetails, {
          event: selectedEvent,
          parsedTrace: input.parsedTrace,
          isFreshRecording: traceRecordingIsFresh,
        })}
      ></devtools-widget>`;
    // clang-format on
  }

  if (Trace.Types.Events.isSyntheticNetworkRequest(selectedEvent)) {
    // clang-format off
    return html`
      <devtools-widget data-network-request-details ${widget(
        TimelineComponents.NetworkRequestDetails.NetworkRequestDetails, {
          request: selectedEvent,
          entityMapper: input.entityMapper,
          target: input.target,
          linkifier: input.linkifier,
          parsedTrace: input.parsedTrace,
        })}
      ></devtools-widget>
    `;
    // clang-format on
  }

  if (Trace.Types.Events.isLegacyTimelineFrame(selectedEvent) && input.filmStrip) {
    const matchedFilmStripFrame = getFilmStripFrame(input.filmStrip, selectedEvent);
    const content =
        TimelineUIUtils.generateDetailsContentForFrame(selectedEvent, input.filmStrip, matchedFilmStripFrame);
    return html`${content}`;
  }

  // Fall back to the default trace event details. Long term this needs to use
  // the UI Eng Vision.
  const traceEventDetails =
      await TimelineUIUtils.buildTraceEventDetails(parsedTrace, selectedEvent, linkifier, true, input.entityMapper);
  return html`${traceEventDetails}`;
}

const filmStripFrameCache = new WeakMap<Trace.Types.Events.LegacyTimelineFrame, Trace.Extras.FilmStrip.Frame|null>();

function getFilmStripFrame(filmStrip: Trace.Extras.FilmStrip.Data, frame: Trace.Types.Events.LegacyTimelineFrame):
    Trace.Extras.FilmStrip.Frame|null {
  const fromCache = filmStripFrameCache.get(frame);
  if (typeof fromCache !== 'undefined') {
    return fromCache;
  }

  const screenshotTime = (frame.idle ? frame.startTime : frame.endTime);
  const filmStripFrame = Trace.Extras.FilmStrip.frameClosestToTimestamp(filmStrip, screenshotTime);
  if (!filmStripFrame) {
    filmStripFrameCache.set(frame, null);
    return null;
  }

  const frameTimeMilliSeconds = Trace.Helpers.Timing.microToMilli(filmStripFrame.screenshotEvent.ts);
  const frameEndTimeMilliSeconds = Trace.Helpers.Timing.microToMilli(frame.endTime);
  if (frameTimeMilliSeconds - frameEndTimeMilliSeconds < 10) {
    filmStripFrameCache.set(frame, filmStripFrame);
    return filmStripFrame;
  }

  filmStripFrameCache.set(frame, null);
  return null;
}

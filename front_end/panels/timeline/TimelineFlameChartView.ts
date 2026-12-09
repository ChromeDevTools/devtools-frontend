// Copyright 2016 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as Common from '../../core/common/common.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as AIAssistance from '../../models/ai_assistance/ai_assistance.js';
import * as CommentManager from '../../models/comment_manager/comment_manager.js';
import * as CrUXManager from '../../models/crux-manager/crux-manager.js';
import * as Trace from '../../models/trace/trace.js';
import * as Workspace from '../../models/workspace/workspace.js';
import * as TraceBounds from '../../services/trace_bounds/trace_bounds.js';
import * as PerfUI from '../../ui/legacy/components/perf_ui/perf_ui.js';
import * as UI from '../../ui/legacy/legacy.js';
import {Directives, html, render} from '../../ui/lit/lit.js';
import * as VisualLogging from '../../ui/visual_logging/visual_logging.js';

import {getAnnotationEntries, getAnnotationWindow} from './AnnotationHelpers.js';
import type * as TimelineComponents from './components/components.js';
import * as TimelineInsights from './components/insights/insights.js';
import {CountersGraph, type CountersModel} from './CountersGraph.js';
import {ModificationsManager} from './ModificationsManager.js';
import * as OverlayComponents from './overlays/components/components.js';
import * as Overlays from './overlays/overlays.js';
import {targetForEvent} from './TargetForEvent.js';
import {TimelineCommentController} from './TimelineCommentController.js';
import {type Tab, type TimelineDetailsModel, TimelineDetailsPane} from './TimelineDetailsView.js';
import {TimelineRegExp} from './TimelineFilters.js';
import {
  Events as TimelineFlameChartDataProviderEvents,
  TimelineFlameChartDataProvider,
} from './TimelineFlameChartDataProvider.js';
import {TimelineFlameChartNetworkDataProvider} from './TimelineFlameChartNetworkDataProvider.js';
import timelineFlameChartViewStyles from './timelineFlameChartView.css.js';
import type {TimelineModeViewDelegate} from './TimelinePanel.js';
import {
  rangeForSelection,
  selectionFromEvent,
  selectionFromRangeMilliSeconds,
  selectionIsEvent,
  selectionIsRange,
  selectionsEqual,
  type TimelineSelection,
} from './TimelineSelection.js';
import {AggregatedTimelineTreeView, type TimelineTreeView} from './TimelineTreeView.js';
import type {TimelineMarkerStyle} from './TimelineUIUtils.js';
import * as Utils from './utils/utils.js';

const UIStrings = {
  /**
   * @description Accessible title for a timeline marker at a given timestamp in the Performance panel.
   * @example {Frame} PH1
   * @example {10ms} PH2
   */
  sAtS: '{PH1} at {PH2}',
} as const;
const str_ = i18n.i18n.registerUIStrings('panels/timeline/TimelineFlameChartView.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);

/**
 * This defines the order these markers will be rendered if they are at the
 * same timestamp. The smaller number will be shown first - e.g. so if NavigationStart, MarkFCP,
 * MarkLCPCandidate have the same timestamp, visually we
 * will render [Nav][FCP][DCL][LCP] everytime.
 */
export const SORT_ORDER_PAGE_LOAD_MARKERS: Readonly<Record<string, number>> = {
  [Trace.Types.Events.Name.NAVIGATION_START]: 0,
  [Trace.Types.Events.Name.SOFT_NAVIGATION_START]: 1,
  [Trace.Types.Events.Name.MARK_LOAD]: 2,
  [Trace.Types.Events.Name.MARK_FCP]: 3,
  [Trace.Types.Events.Name.MARK_SOFT_FCP]: 4,
  [Trace.Types.Events.Name.MARK_DOM_CONTENT]: 5,
  [Trace.Types.Events.Name.MARK_LCP_CANDIDATE]: 6,
  [Trace.Types.Events.Name.MARK_LCP_CANDIDATE_FOR_SOFT_NAVIGATION]: 7,
};

// Threshold to match up overlay markers that are off by a tiny amount so they aren't rendered
// on top of each other.
const TIMESTAMP_THRESHOLD_MS = Trace.Types.Timing.Micro(10);

interface FlameChartDimmer {
  active: boolean;
  mainChartIndices: number[];
  networkChartIndices: number[];
  /** When true, the provided indices will be dimmed. When false, all others will be dimmed. */
  inclusive: boolean;
  /** When true, all undimmed entries are outlined. When a number array, only those indices are outlined (if not dimmed). */
  outline: boolean|{main: number[] | boolean, network: number[]|boolean};
}

type TreeRowEvent = TimelineTreeView.EventTypes[TimelineTreeView.Events.TREE_ROW_HOVERED];

const {widget, widgetRef} = UI.Widget;

export interface ViewInput {
  mainFlameChart: PerfUI.FlameChart.FlameChart;
  networkFlameChart: PerfUI.FlameChart.FlameChart;
  countersModel: CountersModel;
  detailsModel: TimelineDetailsModel;
  showMemoryGraph: boolean;
  showNetworkChart: boolean;
  isNetworkExpanded: boolean;
  inert: boolean;
  onKeyDown: (keyInfo: {key: string, altKey: boolean}) => 'handled' | 'stop-propagation' | undefined;
  onSecondaryPointerDown: () => boolean;
  onEntryLinkStartCreating: () => void;
  onEventReferenceClick: (event: Trace.Types.Events.Event) => void;
  onTreeRowHovered: (data: TreeRowEvent) => void;
  onTreeRowClicked: (data: TreeRowEvent) => void;
  delegate?: TimelineModeViewDelegate;
}
export interface ViewOutput {
  setDetailsSelection?: (selection: TimelineSelection|null) => Promise<void>;
  selectDetailsTab?: (tabName: Tab, node: Trace.Extras.TraceTree.Node|null) => void;
  revealEventInTreeView?: (event: Trace.Types.Events.Event|null) => void;
  setNetworkSidebarSize?: (size: number) => boolean;
  mountOverlays?: (overlays: Overlays.Overlays.Overlays) => void;
}
export type View = (input: ViewInput, output: ViewOutput, target: HTMLElement) => void;

export const DEFAULT_VIEW: View = (input, output, target): void => {
  let detailsSplit: UI.SplitWidget.SplitWidget|undefined;
  let networkSplit: UI.SplitWidget.SplitWidget|undefined;
  const container = {
    classes: ['timeline-flamechart'],
    attributes: {jslog: VisualLogging.section('timeline.flame-chart-view'), inert: input.inert},
    listeners: {
      keydown: (event: Event) => {
        const {key, altKey} = event as KeyboardEvent;
        const result = input.onKeyDown({key, altKey});
        if (result) {
          event.stopPropagation();
        }
        if (result === 'handled') {
          event.preventDefault();
        }
      },
      pointerdown: (event: Event) => {
        // buttons === 2 indicates a right click.
        if ((event as PointerEvent).buttons === 2 && input.onSecondaryPointerDown()) {
          event.stopPropagation();
        }
      },
      [OverlayComponents.EntriesLinkOverlay.EntryLinkStartCreating.eventName]: input.onEntryLinkStartCreating,
      [TimelineInsights.EventRef.EventReferenceClick.eventName]: (event: Event) =>
          input.onEventReferenceClick((event as TimelineInsights.EventRef.EventReferenceClick).event),
    },
  };
  // clang-format off
  render(html`<style>${timelineFlameChartViewStyles}</style>
    <devtools-split-view direction="row" sidebar-position="second"
        name="timeline-panel-details-split-view-state"
        ${widgetRef(UI.SplitWidget.SplitWidget, split => { detailsSplit = split; })}>
      <devtools-split-view slot="main" direction="row" sidebar-position="second"
          name="timeline-counters-split-view-state" resizer="timeline-counters-resizer"
          show=${input.showMemoryGraph ? 'both' : 'main'}>
        <div slot="main" class="flame-charts-container vbox flex-auto">
          <devtools-split-view direction="row" sidebar-position="first"
              name="timeline-flamechart-main-view" sidebar-initial-size="150"
              resizer="timeline-flamechart-resizer" no-splitter
              show=${input.showNetworkChart ? 'both' : 'main'}
              ${widgetRef(UI.SplitWidget.SplitWidget, split => { networkSplit = split; })}>
            <div slot="main" ${widget(UI.Widget.WrapperWidget, {widget: input.mainFlameChart})}></div>
            <div slot="sidebar" class="vbox flex-auto"
                ${widgetRef(UI.Widget.Widget, sidebar => sidebar.setMinimumSize(23, 23))}>
              <div ${widget(UI.Widget.WrapperWidget, {widget: input.networkFlameChart})}></div>
              <div id="timeline-flamechart-resizer" class="timeline-flamechart-resizer"
                  ?hidden=${!input.isNetworkExpanded}
                  ${Directives.ref(el => {
                    const split = networkSplit;
                    output.setNetworkSidebarSize = split && el instanceof HTMLElement ? size => {
                      if (split.isHidden() || !split.sidebarIsShowing()) {
                        return false;
                      }
                      split.setSidebarSize(size + el.clientHeight);
                      return true;
                    } : undefined;
                  })}></div>
            </div>
          </devtools-split-view>
          <div class="timeline-overlays-container" ${Directives.ref(el => {
            output.mountOverlays = el instanceof HTMLElement ? overlays => overlays.setContainer(el) : undefined;
          })}></div>
          <div class="timeline-entry-tooltip-element" ${Directives.ref(el => {
            if (el instanceof HTMLElement) {
              input.mainFlameChart.tooltipElement = el;
              input.networkFlameChart.tooltipElement = el;
            }
          })}></div>
        </div>
        <devtools-widget slot="sidebar"
            ${widget(CountersGraph, {delegate: input.delegate, model: input.countersModel})}></devtools-widget>
      </devtools-split-view>
      <devtools-widget slot="sidebar"
          ${widget(TimelineDetailsPane, {delegate: input.delegate, model: input.detailsModel})}
          ${widgetRef(TimelineDetailsPane, details => {
            detailsSplit?.installResizer(details.headerElement());
            output.setDetailsSelection = selection => details.setSelection(selection);
            output.selectDetailsTab = (tabName, node) => details.selectTab(tabName, node);
            output.revealEventInTreeView = event => details.revealEventInTreeView(event);
          })}
          @TreeRowHovered=${(e: CustomEvent<TreeRowEvent>) => input.onTreeRowHovered(e.detail)}
          @TreeRowClicked=${(e: CustomEvent<TreeRowEvent>) => input.onTreeRowClicked(e.detail)}></devtools-widget>
    </devtools-split-view>`,
    target, {container});
  // clang-format on
};

const TimelineFlameChartViewBase: Common.ObjectWrapper.EventMixin<EventTypes, typeof UI.Widget.VBox> =
    Common.ObjectWrapper.eventMixin(
        UI.Widget.VBox,
    );

export class TimelineFlameChartView extends TimelineFlameChartViewBase implements PerfUI.FlameChart.FlameChartDelegate,
                                                                                  UI.SearchableView.Searchable {
  static override readonly INJECT: readonly[typeof CommentManager.CommentManager.CommentManager] =
      [CommentManager.CommentManager.CommentManager] as const;

  #delegate?: TimelineModeViewDelegate;
  #lastShowMemoryGraph?: boolean;
  /**
   * Tracks the indexes of matched entries when the user searches the panel.
   * Defaults to undefined which indicates the user has not searched.
   */
  #searchResults: PerfUI.FlameChart.DataProviderSearchResult[]|undefined = undefined;
  // eslint-disable-next-line @devtools/prefer-private-class-members -- Accessed in legacy_test_runner.
  private mainDataProvider: TimelineFlameChartDataProvider;
  // eslint-disable-next-line @devtools/prefer-private-class-members -- Accessed in legacy_test_runner.
  private readonly mainFlameChart: PerfUI.FlameChart.FlameChart;
  #networkDataProvider: TimelineFlameChartNetworkDataProvider;
  // eslint-disable-next-line @devtools/prefer-private-class-members -- Accessed in legacy_test_runner.
  private readonly networkFlameChart: PerfUI.FlameChart.FlameChart;
  #countersModel: CountersModel = {parsedTrace: null, events: null};
  #detailsModel: TimelineDetailsModel = {
    parsedTrace: null,
    selectedEvents: null,
    eventToRelatedInsightsMap: null,
    entityMapper: null,
  };
  /**
   * Accessed in Chromium web_tests.
   * @internal
   */
  get detailsView(): TimelineDetailsPane|undefined {
    let detailsWidget =
        this.contentElement
            .querySelector<UI.Widget.WidgetElement<TimelineDetailsPane>>('devtools-widget.timeline-details')
            ?.getWidget();
    if (!detailsWidget) {
      void this.performUpdate();
      detailsWidget =
          this.contentElement
              .querySelector<UI.Widget.WidgetElement<TimelineDetailsPane>>('devtools-widget.timeline-details')
              ?.getWidget();
    }
    return detailsWidget;
  }
  readonly #onMainAddEntryLabelAnnotation: (event: Common.EventTarget.EventTargetEvent<{
    entryIndex: number,
    withLinkCreationButton: boolean,
  }>) => void;
  readonly #onNetworkAddEntryLabelAnnotation: (event: Common.EventTarget.EventTargetEvent<{
    entryIndex: number,
    withLinkCreationButton: boolean,
  }>) => void;
  readonly #onMainEntriesLinkAnnotationCreated:
      (event: Common.EventTarget.EventTargetEvent<{entryFromIndex: number}>) => void;
  readonly #onNetworkEntriesLinkAnnotationCreated:
      (event: Common.EventTarget.EventTargetEvent<{entryFromIndex: number}>) => void;
  readonly #onMainEntrySelected: (event: Common.EventTarget.EventTargetEvent<number>) => void;
  readonly #onNetworkEntrySelected: (event: Common.EventTarget.EventTargetEvent<number>) => void;
  readonly #boundRefreshAfterIgnoreList: () => void;
  /** This is sorted by ts. */
  #selectedEvents: Trace.Types.Events.Event[]|null;
  readonly #groupBySetting: Common.Settings.Setting<AggregatedTimelineTreeView.GroupBy>;
  #searchableView!: UI.SearchableView.SearchableView;
  #needsResizeToPreferredHeights?: boolean;
  #selectedSearchResult?: PerfUI.FlameChart.DataProviderSearchResult;
  #searchRegex?: RegExp;
  #parsedTrace: Trace.TraceModel.ParsedTrace|null;
  #eventToRelatedInsightsMap: TimelineComponents.RelatedInsightChips.EventToRelatedInsightsMap|null = null;
  #selectedGroupName: string|null = null;
  #onTraceBoundsChangeBound = this.#onTraceBoundsChange.bind(this);
  #overlaysUpdateScheduled = false;
  #debouncedUpdateSearchResults: (() => void)&
      {cancel: () => void} = Common.Debouncer.debounce(() => this.#updateSearchResults(false, false), 100);

  #overlays: Overlays.Overlays.Overlays;

  // Tracks the in-progress time range annotation when the user alt/option clicks + drags, or when the user uses the keyboard
  #timeRangeSelectionAnnotation: Trace.Types.File.TimeRangeAnnotation|null = null;

  // Keep track of the link annotation that hasn't been fully selected yet.
  // We only store it here when only 'entryFrom' has been selected and
  // 'EntryTo' selection still needs to be updated.
  #linkSelectionAnnotation: Trace.Types.File.EntriesLinkAnnotation|null = null;

  #currentInsightOverlays: Trace.Types.Overlays.Overlay[] = [];
  #activeInsight: TimelineComponents.Sidebar.ActiveInsight|null = null;
  #markers: Trace.Types.Overlays.TimingsMarker[] = [];

  // We use an symbol as the loggable for each group. This is because
  // groups can get re-built at times and we need a common reference to act as
  // the reference for each group that we log. By storing these symbols in
  // a map keyed off the context of the group, we ensure we persist the
  // loggable even if the group gets rebuilt at some point in time.
  #loggableForGroupByLogContext = new Map<string, symbol>();

  #onMainEntryInvoked: (event: Common.EventTarget.EventTargetEvent<number>) => void;
  #onNetworkEntryInvoked: (event: Common.EventTarget.EventTargetEvent<number>) => void;
  #currentSelection: TimelineSelection|null = null;
  #entityMapper: Trace.EntityMapper.EntityMapper|null = null;
  readonly #eventsSerializer = new Trace.EventsSerializer.EventsSerializer();
  readonly #commentController: TimelineCommentController;

  // Only one dimmer is used at a time. The first dimmer, as defined by the following
  // order, that is `active` within this array is used.
  #flameChartDimmers: FlameChartDimmer[] = [];
  #searchDimmer = this.#registerFlameChartDimmer({inclusive: false, outline: true});
  #treeRowHoverDimmer = this.#registerFlameChartDimmer({inclusive: false, outline: true});
  #treeRowClickDimmer = this.#registerFlameChartDimmer({inclusive: false, outline: false});
  #activeInsightDimmer = this.#registerFlameChartDimmer({inclusive: false, outline: true});
  #thirdPartyCheckboxDimmer = this.#registerFlameChartDimmer({inclusive: true, outline: false});
  /**
   * Determines if we respect the user's prefers-reduced-motion setting. We
   * absolutely should care about this; the only time we don't is in unit tests
   * when we need to force animations on and don't want the environment to
   * determine if they are on or not.
   * It is not expected that this flag is ever disabled in non-test environments.
   */
  #checkReducedMotion = true;

  /**
   * Persist the visual configuration of the tracks/groups into memory.
   * Note that the user cannot hide/show/re-order the network track; so storing
   * its configuration like this is a little overkill. But we use the
   * configuration to check if the network track is collapsed or expanded, and
   * it's easier to use the same configuration types for both.
   */
  #networkPersistedGroupConfigSetting: Common.Settings.Setting<PerfUI.FlameChart.PersistedGroupConfig[]|null>;
  #mainPersistedGroupConfigSetting: Common.Settings.Setting<PerfUI.FlameChart.PersistedGroupConfig[]|null>;
  #listenersAttached = false;
  #showMemoryGraph = true;
  #showNetworkChart = true;
  #renderedShowNetworkChart = true;
  #isNetworkExpanded = false;
  #renderedIsNetworkExpanded: boolean|null = null;
  #renderedDetailsModel: TimelineDetailsModel|null = null;
  #pendingDetailsSelection: TimelineSelection|null|undefined = undefined;
  #inert = false;
  readonly #view: View;
  readonly #viewOutput: ViewOutput = {};
  readonly #boundOnMainDataChanged = (): void => {
    this.mainFlameChart.scheduleUpdate();
  };
  readonly #onTreeRowHovered = (data: TreeRowEvent): void => {
    this.#updateFlameChartDimmerWithEvents(this.#treeRowHoverDimmer, data.events ?? data.node?.events ?? null);
  };
  readonly #onTreeRowClicked = (data: TreeRowEvent): void => {
    this.#updateFlameChartDimmerWithEvents(this.#treeRowClickDimmer, data.events ?? data.node?.events ?? null);
  };

  constructor(
      element: HTMLElement|undefined,
      [commentManager]: UI.Widget.WidgetDependencies<typeof TimelineFlameChartView>,
      view: View = DEFAULT_VIEW,
  ) {
    super(element);
    this.#view = view;
    this.#parsedTrace = null;

    this.#mainPersistedGroupConfigSetting =
        Common.Settings.Settings.instance().createSetting<PerfUI.FlameChart.PersistedGroupConfig[]|null>(
            'timeline-persisted-main-flamechart-track-config', null);

    this.#networkPersistedGroupConfigSetting =
        Common.Settings.Settings.instance().createSetting<PerfUI.FlameChart.PersistedGroupConfig[]|null>(
            'timeline-persisted-network-flamechart-track-config', null);

    this.mainDataProvider = new TimelineFlameChartDataProvider();
    this.mainDataProvider.setPersistedGroupConfigSetting(this.#mainPersistedGroupConfigSetting);
    this.mainDataProvider.addEventListener(TimelineFlameChartDataProviderEvents.FLAME_CHART_ITEM_HOVERED,
                                           e => this.#viewOutput.revealEventInTreeView?.(e.data));

    this.mainFlameChart = new PerfUI.FlameChart.FlameChart(this.mainDataProvider, this, {
      // The TimelineOverlays are used for selected elements
      selectedElementOutline: false,
      useOverlaysForCursorRuler: true,
      canvasVELogContext: 'timeline.flamechart.main',
    });
    this.mainFlameChart.alwaysShowVerticalScroll();
    this.mainFlameChart.enableRuler(false);

    this.mainFlameChart.addEventListener(PerfUI.FlameChart.Events.LATEST_DRAW_DIMENSIONS, dimensions => {
      this.#overlays.updateChartDimensions('main', dimensions.data.chart);
      this.#overlays.updateVisibleWindow(dimensions.data.traceWindow);
      this.#scheduleOverlaysUpdate();
    });

    this.#networkDataProvider = new TimelineFlameChartNetworkDataProvider();
    this.#networkDataProvider.setPersistedGroupConfigSetting(this.#networkPersistedGroupConfigSetting);
    this.networkFlameChart = new PerfUI.FlameChart.FlameChart(this.#networkDataProvider, this, {
      // The TimelineOverlays are used for selected elements
      selectedElementOutline: false,
      useOverlaysForCursorRuler: true,
      canvasVELogContext: 'timeline.flamechart.network',
    });
    this.networkFlameChart.alwaysShowVerticalScroll();
    this.networkFlameChart.addEventListener(PerfUI.FlameChart.Events.LATEST_DRAW_DIMENSIONS, dimensions => {
      if (!this.#showNetworkChart) {
        return;
      }
      this.#overlays.updateChartDimensions('network', dimensions.data.chart);
      this.#overlays.updateVisibleWindow(dimensions.data.traceWindow);
      this.#scheduleOverlaysUpdate();

      // If the height of the network chart has changed, we need to tell the
      // main flame chart because its tooltips are positioned based in part on
      // the height of the network chart.
      this.mainFlameChart.setTooltipYPixelAdjustment(this.#overlays.networkChartOffsetHeight());
    });

    this.mainFlameChart.addEventListener(PerfUI.FlameChart.Events.MOUSE_MOVE, event => {
      void this.#processFlameChartMouseMoveEvent(event.data);
    });

    this.networkFlameChart.addEventListener(PerfUI.FlameChart.Events.MOUSE_MOVE, event => {
      void this.#processFlameChartMouseMoveEvent(event.data);
    });

    this.#overlays = new Overlays.Overlays.Overlays({
      flameChartsContainers: {
        main: this.mainFlameChart.element,
        network: this.networkFlameChart.element,
      },
      charts: {
        mainChart: this.mainFlameChart,
        mainProvider: this.mainDataProvider,
        networkChart: this.networkFlameChart,
        networkProvider: this.#networkDataProvider,
      },
      entryQueries: {
        parsedTrace: () => {
          return this.#parsedTrace;
        },
        isEntryCollapsedByUser: (entry: Trace.Types.Events.Event): boolean => {
          return ModificationsManager.activeManager()?.getEntriesFilter().entryIsInvisible(entry) ?? false;
        },
        firstVisibleParentForEntry(entry) {
          return ModificationsManager.activeManager()?.getEntriesFilter().firstVisibleParentEntryForEntry(entry) ??
              null;
        },
      },
    });

    this.#overlays.addEventListener(Overlays.Overlays.ConsentDialogVisibilityChange.eventName, e => {
      // Prevent the performance panel from capturing tab focus while the consent dialog is visible.
      const isVisible = (e as Overlays.Overlays.ConsentDialogVisibilityChange).isVisible;
      if (this.#inert === isVisible) {
        return;
      }
      this.#inert = isVisible;
      // Flush synchronously so inert is toggled before focus shifts into the consent dialog
      // or back to EntryLabelOverlay when it closes.
      void this.performUpdate();
    });

    this.#overlays.addEventListener(Overlays.Overlays.EntryLabelMouseClick.eventName, event => {
      const {overlay} = (event as Overlays.Overlays.EntryLabelMouseClick);
      this.dispatchEventToListeners(
          Events.ENTRY_LABEL_ANNOTATION_CLICKED,
          {
            entry: overlay.entry,
          },
      );
    });
    this.#overlays.addEventListener(Overlays.Overlays.TimeRangeMouseOverEvent.eventName, event => {
      this.dispatchEventToListeners(Events.TIME_RANGE_MOUSE_OVER,
                                    (event as Overlays.Overlays.TimeRangeMouseOverEvent).overlay);
    });
    this.#overlays.addEventListener(Overlays.Overlays.TimeRangeMouseOutEvent.eventName, () => {
      this.dispatchEventToListeners(Events.TIME_RANGE_MOUSE_OUT);
    });

    this.#overlays.addEventListener(Overlays.Overlays.AnnotationOverlayActionEvent.eventName, event => {
      const {overlay, action} = (event as Overlays.Overlays.AnnotationOverlayActionEvent);
      // Clear the in-progress time range on removal and label updates (which can
      // arrive without `keydown`, such as mouse paste) so the next range selection
      // creates a new annotation instead of updating a labeled or removed one.
      if (this.#timeRangeSelectionAnnotation &&
          ModificationsManager.activeManager()?.getAnnotationByOverlay(overlay) ===
              this.#timeRangeSelectionAnnotation) {
        this.#timeRangeSelectionAnnotation = null;
      }
      if (action === 'Remove') {
        ModificationsManager.activeManager()?.removeAnnotationOverlay(overlay);
      } else if (action === 'Update') {
        ModificationsManager.activeManager()?.updateAnnotationOverlay(overlay);
      }
    });

    // Event listeners for annotations.
    this.#onMainAddEntryLabelAnnotation = this.#onAddEntryLabelAnnotation.bind(this, this.mainDataProvider);
    this.#onNetworkAddEntryLabelAnnotation = this.#onAddEntryLabelAnnotation.bind(this, this.#networkDataProvider);
    this.#onMainEntriesLinkAnnotationCreated = event =>
        this.onEntriesLinkAnnotationCreate(this.mainDataProvider, event.data.entryFromIndex);
    this.#onNetworkEntriesLinkAnnotationCreated = event =>
        this.onEntriesLinkAnnotationCreate(this.#networkDataProvider, event.data.entryFromIndex);
    this.mainFlameChart.addEventListener(PerfUI.FlameChart.Events.ENTRY_LABEL_ANNOTATION_ADDED,
                                         this.#onMainAddEntryLabelAnnotation, this);
    this.networkFlameChart.addEventListener(PerfUI.FlameChart.Events.ENTRY_LABEL_ANNOTATION_ADDED,
                                            this.#onNetworkAddEntryLabelAnnotation, this);

    this.mainFlameChart.addEventListener(
        PerfUI.FlameChart.Events.ENTRIES_LINK_ANNOTATION_CREATED, this.#onMainEntriesLinkAnnotationCreated, this);
    this.networkFlameChart.addEventListener(
        PerfUI.FlameChart.Events.ENTRIES_LINK_ANNOTATION_CREATED, this.#onNetworkEntriesLinkAnnotationCreated, this);

    this.mainFlameChart.addEventListener(PerfUI.FlameChart.Events.TRACKS_REORDER_STATE_CHANGED, event => {
      this.#overlays.toggleAllOverlaysDisplayed(!event.data);
    });

    /**
     * NOTE: ENTRY_SELECTED, ENTRY_INVOKED and ENTRY_HOVERED are not always super obvious:
     * ENTRY_SELECTED: is KEYBOARD ONLY selection of events (e.g. navigating through the flamechart with your arrow keys)
     * ENTRY_HOVERED: is MOUSE ONLY when an event is hovered over with the mouse.
     * ENTRY_INVOKED: is when the user clicks on an event, or hits the "enter" key whilst an event is selected.
     */
    this.#onMainEntrySelected = this.#onEntrySelected.bind(this, this.mainDataProvider);
    this.#onNetworkEntrySelected = this.#onEntrySelected.bind(this, this.#networkDataProvider);
    this.mainFlameChart.addEventListener(PerfUI.FlameChart.Events.ENTRY_SELECTED, this.#onMainEntrySelected, this);
    this.networkFlameChart.addEventListener(PerfUI.FlameChart.Events.ENTRY_SELECTED, this.#onNetworkEntrySelected,
                                            this);

    this.#onMainEntryInvoked = this.#onEntryInvoked.bind(this, this.mainDataProvider);
    this.#onNetworkEntryInvoked = this.#onEntryInvoked.bind(this, this.#networkDataProvider);
    this.mainFlameChart.addEventListener(PerfUI.FlameChart.Events.ENTRY_INVOKED, this.#onMainEntryInvoked, this);
    this.networkFlameChart.addEventListener(PerfUI.FlameChart.Events.ENTRY_INVOKED, this.#onNetworkEntryInvoked, this);

    this.mainFlameChart.addEventListener(PerfUI.FlameChart.Events.ENTRY_HOVERED, event => {
      this.#onEntryHovered(event);
      this.updateLinkSelectionAnnotationWithToEntry(this.mainDataProvider, event.data);
      this.dispatchEventToListeners(Events.MAIN_ENTRY_HOVERED, event.data);
    }, this);
    this.networkFlameChart.addEventListener(PerfUI.FlameChart.Events.ENTRY_HOVERED, event => {
      this.updateLinkSelectionAnnotationWithToEntry(this.#networkDataProvider, event.data);
    }, this);

    // This listener is used for timings marker, when they are clicked, open the details view for them. They are
    // rendered in the overlays system, not in flame chart (canvas), so need this extra handling.
    this.#overlays.addEventListener(Overlays.Overlays.EventReferenceClick.eventName, event => {
      const eventRef = (event as Overlays.Overlays.EventReferenceClick);
      const fromTraceEvent = selectionFromEvent(eventRef.event);
      void this.openSelectionDetailsView(fromTraceEvent);
    });

    this.#boundRefreshAfterIgnoreList = this.#refreshAfterIgnoreList.bind(this);
    this.#selectedEvents = null;

    this.#groupBySetting = Common.Settings.Settings.instance().createSetting('timeline-tree-group-by',
                                                                             AggregatedTimelineTreeView.GroupBy.None);
    this.refreshMainFlameChart();

    // Comments on flame chart entries are drawn by the shared comments overlay.
    // TimelineCommentController connects the canvases and Overlays to it.
    this.#commentController = new TimelineCommentController(
        {
          mainFlameChart: this.mainFlameChart,
          networkFlameChart: this.networkFlameChart,
          mainDataProvider: this.mainDataProvider,
          networkDataProvider: this.#networkDataProvider,
          overlays: this.#overlays,
          eventsSerializer: this.#eventsSerializer,
        },
        commentManager,
    );
    this.requestUpdate();
  }

  get delegate(): TimelineModeViewDelegate|undefined {
    return this.#delegate;
  }

  set delegate(delegate: TimelineModeViewDelegate|undefined) {
    if (this.#delegate !== delegate) {
      this.#delegate = delegate;
      this.requestUpdate();
    }
  }

  #attachListeners(): void {
    if (this.#listenersAttached) {
      return;
    }
    this.#listenersAttached = true;
    this.mainDataProvider.addEventListener(TimelineFlameChartDataProviderEvents.DATA_CHANGED,
                                           this.#boundOnMainDataChanged);
    this.mainDataProvider.connectImageCache();
    this.#groupBySetting.addChangeListener(this.refreshMainFlameChart, this);
    TraceBounds.TraceBounds.onChange(this.#onTraceBoundsChangeBound);
  }

  set modeViewDelegate(delegate: TimelineModeViewDelegate) {
    if (this.#delegate === delegate) {
      return;
    }
    this.#delegate = delegate;
    this.requestUpdate();
  }

  set commentManager(commentManager: CommentManager.CommentManager.CommentManager) {
    this.#commentController.setCommentManager(commentManager);
  }

  set showMemoryGraph(show: boolean) {
    if (this.#lastShowMemoryGraph === show) {
      return;
    }
    this.#lastShowMemoryGraph = show;
    this.updateCountersGraphToggle(show);
  }

  #detachListeners(): void {
    if (!this.#listenersAttached) {
      return;
    }
    this.#listenersAttached = false;
    this.#debouncedUpdateSearchResults.cancel();
    this.mainDataProvider.removeEventListener(TimelineFlameChartDataProviderEvents.DATA_CHANGED,
                                              this.#boundOnMainDataChanged);
    this.mainDataProvider.disconnectImageCache();
    this.#groupBySetting.removeChangeListener(this.refreshMainFlameChart, this);
    TraceBounds.TraceBounds.removeListener(this.#onTraceBoundsChangeBound);
  }

  containingElement(): HTMLElement {
    return this.element;
  }

  // Activates or disables dimming when setting is toggled.
  dimThirdPartiesIfRequired(): void {
    if (!this.#parsedTrace) {
      return;
    }
    const dim = Common.Settings.Settings.instance().createSetting('timeline-dim-third-parties', false).get();
    const thirdPartyEvents = this.#entityMapper?.thirdPartyEvents() ?? [];
    if (dim && thirdPartyEvents.length) {
      this.#updateFlameChartDimmerWithEvents(this.#thirdPartyCheckboxDimmer, thirdPartyEvents);
    } else {
      this.#updateFlameChartDimmerWithEvents(this.#thirdPartyCheckboxDimmer, null);
    }
  }

  #registerFlameChartDimmer(opts: {inclusive: boolean, outline: boolean}): FlameChartDimmer {
    const dimmer: FlameChartDimmer = {
      active: false,
      mainChartIndices: [],
      networkChartIndices: [],
      inclusive: opts.inclusive,
      outline: opts.outline,
    };
    this.#flameChartDimmers.push(dimmer);
    return dimmer;
  }

  #updateFlameChartDimmerWithEvents(dimmer: FlameChartDimmer, events: Trace.Types.Events.Event[]|null): void {
    if (events) {
      dimmer.active = true;
      dimmer.mainChartIndices = events.map(event => this.mainDataProvider.indexForEvent(event) ?? -1);
      dimmer.networkChartIndices = events.map(event => this.#networkDataProvider.indexForEvent(event) ?? -1);
    } else {
      dimmer.active = false;
      dimmer.mainChartIndices = [];
      dimmer.networkChartIndices = [];
    }

    this.#refreshDimming();
  }

  #updateFlameChartDimmerWithIndices(
      dimmer: FlameChartDimmer, mainChartIndices: number[], networkChartIndices: number[]): void {
    dimmer.active = true;
    dimmer.mainChartIndices = mainChartIndices;
    dimmer.networkChartIndices = networkChartIndices;

    this.#refreshDimming();
  }

  #refreshDimming(): void {
    const dimmer = this.#flameChartDimmers.find(dimmer => dimmer.active);

    // This checkbox should only be enabled if its dimmer is being used.
    this.#delegate?.set3PCheckboxDisabled(Boolean(dimmer && dimmer !== this.#thirdPartyCheckboxDimmer));

    if (!dimmer) {
      this.mainFlameChart.disableDimming();
      this.networkFlameChart.disableDimming();
      return;
    }

    const mainOutline = typeof dimmer.outline === 'boolean' ? dimmer.outline : dimmer.outline.main;
    const networkOutline = typeof dimmer.outline === 'boolean' ? dimmer.outline : dimmer.outline.network;

    this.mainFlameChart.enableDimming(dimmer.mainChartIndices, dimmer.inclusive, mainOutline);
    this.networkFlameChart.enableDimming(dimmer.networkChartIndices, dimmer.inclusive, networkOutline);
  }

  #dimInsightRelatedEvents(relatedEvents: Trace.Types.Events.Event[]): void {
    // Dim all events except those related to the active insight.
    const relatedMainIndices = relatedEvents.map(event => this.mainDataProvider.indexForEvent(event) ?? -1);
    const relatedNetworkIndices = relatedEvents.map(event => this.#networkDataProvider.indexForEvent(event) ?? -1);

    // Only outline the events that are individually/specifically identified as being related. Don't outline
    // the events covered by range overlays.
    this.#activeInsightDimmer.outline = {
      main: [...relatedMainIndices],
      network: [...relatedNetworkIndices],
    };

    // Further, overlays defining a trace bounds do not dim an event that falls within those bounds.
    for (const overlay of this.#currentInsightOverlays) {
      let bounds;
      if (overlay.type === 'TIMESPAN_BREAKDOWN') {
        const firstSection = overlay.sections.at(0);
        const lastSection = overlay.sections.at(-1);
        if (firstSection && lastSection) {
          bounds = Trace.Helpers.Timing.traceWindowFromMicroSeconds(firstSection.bounds.min, lastSection.bounds.max);
        }
      } else if (overlay.type === 'TIME_RANGE') {
        bounds = overlay.bounds;
      }

      if (!bounds) {
        continue;
      }

      let provider, relevantEvents;

      // Using a relevant event for the overlay, determine which provider this overlay is for.
      const overlayEvent = Overlays.Overlays.entriesForOverlay(overlay).at(0);
      if (overlayEvent) {
        if (this.mainDataProvider.indexForEvent(overlayEvent) !== null) {
          provider = this.mainDataProvider;
          relevantEvents = relatedMainIndices;
        } else if (this.#networkDataProvider.indexForEvent(overlayEvent) !== null) {
          provider = this.#networkDataProvider;
          relevantEvents = relatedNetworkIndices;
        }
      } else if (overlay.type === 'TIMESPAN_BREAKDOWN') {
        // For this overlay type, if there is no associated event it is rendered on mainFlameChart.
        provider = this.mainDataProvider;
        relevantEvents = relatedMainIndices;
      }

      if (!provider || !relevantEvents) {
        continue;
      }

      relevantEvents.push(...provider.search(bounds).map(r => r.index));
    }

    this.#updateFlameChartDimmerWithIndices(this.#activeInsightDimmer, relatedMainIndices, relatedNetworkIndices);
  }

  #sortMarkersForPreferredVisualOrder(markers: Trace.Types.Events.Event[]): void {
    markers.sort((m1, m2) => {
      const m1Index = SORT_ORDER_PAGE_LOAD_MARKERS[m1.name] ?? Infinity;
      const m2Index = SORT_ORDER_PAGE_LOAD_MARKERS[m2.name] ?? Infinity;
      return m1Index - m2Index;
    });
  }

  #amendMarkerWithFieldData(): void {
    const metadata = this.#parsedTrace?.metadata;
    const insights = this.#parsedTrace?.insights;
    if (!metadata?.cruxFieldData || !insights) {
      return;
    }

    const fieldMetricResultsByNavigationId = new Map<string, Trace.Insights.Common.CrUXFieldMetricResults|null>();
    for (const insightSet of insights.values()) {
      const navigationId = Trace.Helpers.Trace.navigationIDForEvent(insightSet.navigation);
      if (navigationId) {
        fieldMetricResultsByNavigationId.set(
            navigationId,
            Trace.Insights.Common.getFieldMetricsForInsightSet(insightSet, metadata,
                                                               CrUXManager.CrUXManager.instance().getSelectedScope()));
      }
    }

    for (const marker of this.#markers) {
      for (const event of marker.entries) {
        let fieldMetricResult: Trace.Types.Overlays.TimingsMarkerFieldResult|null|undefined;

        if (Trace.Types.Events.isFirstContentfulPaint(event)) {
          fieldMetricResult = fieldMetricResultsByNavigationId.get(event.args.data.navigationId)?.fcp;
        } else if (Trace.Types.Events.isLargestContentfulPaintCandidate(event)) {
          fieldMetricResult = fieldMetricResultsByNavigationId.get(event.args.data.navigationId)?.lcp;
        }

        if (!fieldMetricResult) {
          continue;
        }

        marker.entryToFieldResult.set(event, fieldMetricResult);
      }
    }
  }

  setMarkers(parsedTrace: Trace.TraceModel.ParsedTrace|null): void {
    if (!parsedTrace) {
      return;
    }
    // Clear out any markers.
    this.bulkRemoveOverlays(this.#markers);
    const markerEvents = parsedTrace.data.PageLoadMetrics.allMarkerEvents;
    // Set markers for Navigations, LCP, FCP, DCL, L.
    const markers = markerEvents.filter(
        event => event.name === Trace.Types.Events.Name.NAVIGATION_START ||
            event.name === Trace.Types.Events.Name.SOFT_NAVIGATION_START ||
            event.name === Trace.Types.Events.Name.MARK_LCP_CANDIDATE ||
            event.name === Trace.Types.Events.Name.MARK_LCP_CANDIDATE_FOR_SOFT_NAVIGATION ||
            event.name === Trace.Types.Events.Name.MARK_FCP || event.name === Trace.Types.Events.Name.MARK_SOFT_FCP ||
            event.name === Trace.Types.Events.Name.MARK_DOM_CONTENT ||
            event.name === Trace.Types.Events.Name.MARK_LOAD);

    this.#sortMarkersForPreferredVisualOrder(markers);
    const overlayByTs = new Map<Trace.Types.Timing.Micro, Trace.Types.Overlays.TimingsMarker>();
    markers.forEach(marker => {
      const adjustedTimestamp = Trace.Helpers.Timing.timeStampForEventAdjustedByClosestNavigation(
          marker,
          parsedTrace.data.Meta.traceBounds,
          parsedTrace.data.Meta.navigationsByNavigationId,
          parsedTrace.data.Meta.softNavigationsById,
          parsedTrace.data.Meta.navigationsByFrameId,
      );
      // If any of the markers overlap in timing, lets put them on the same marker.
      let matchingOverlay = false;
      for (const [ts, overlay] of overlayByTs.entries()) {
        if (Math.abs(marker.ts - ts) <= TIMESTAMP_THRESHOLD_MS) {
          overlay.entries.push(marker);
          matchingOverlay = true;
          break;
        }
      }
      if (!matchingOverlay) {
        const overlay: Trace.Types.Overlays.TimingsMarker = {
          type: 'TIMINGS_MARKER',
          entries: [marker],
          entryToFieldResult: new Map(),
          adjustedTimestamp,
        };
        overlayByTs.set(marker.ts, overlay);
      }
    });
    const markerOverlays: Trace.Types.Overlays.TimingsMarker[] = [...overlayByTs.values()];
    this.#markers = markerOverlays;
    if (this.#markers.length === 0) {
      return;
    }

    this.#amendMarkerWithFieldData();
    this.bulkAddOverlays(this.#markers);
  }

  setOverlays(overlays: Trace.Types.Overlays.Overlay[], options: Overlays.Overlays.TimelineOverlaySetOptions): void {
    this.bulkRemoveOverlays(this.#currentInsightOverlays);

    this.#currentInsightOverlays = overlays;
    if (this.#currentInsightOverlays.length === 0) {
      return;
    }

    const traceBounds = TraceBounds.TraceBounds.BoundsManager.instance().state()?.micro.entireTraceBounds;
    if (!traceBounds) {
      return;
    }

    this.bulkAddOverlays(this.#currentInsightOverlays);

    const entries: Trace.Types.Events.Event[] = [];
    for (const overlay of this.#currentInsightOverlays) {
      entries.push(...Overlays.Overlays.entriesForOverlay(overlay));
    }

    if (options.updateTraceWindow) {
      // We should only expand the entry track when we are updating the trace window (eg. when insight cards are initially opened).
      // Otherwise the track will open when not intending to.
      this.#bulkExpandGroupsForEntries(entries);

      const overlaysBounds = Overlays.Overlays.traceWindowContainingOverlays(this.#currentInsightOverlays);
      if (overlaysBounds) {
        // Trace window covering all overlays expanded by 50% so that the overlays cover 2/3 (100/150) of the visible window. (Or use provided override)
        const percentage = options.updateTraceWindowPercentage ?? 50;
        const expandedBounds =
            Trace.Helpers.Timing.expandWindowByPercentOrToOneMillisecond(overlaysBounds, traceBounds, percentage);

        // Set the timeline visible window and ignore the minimap bounds. This
        // allows us to pick a visible window even if the overlays are outside of
        // the current breadcrumb. If this happens, the event listener for
        // BoundsManager changes in TimelineMiniMap will detect it and activate
        // the correct breadcrumb for us.
        TraceBounds.TraceBounds.BoundsManager.instance().setTimelineVisibleWindow(
            expandedBounds, {ignoreMiniMapBounds: true, shouldAnimate: true});
      }
    }

    // The insight's `relatedEvents` property likely already includes the events associated with
    // an overlay, but just in case not, include both arrays. Duplicates are fine.
    let relatedEventsList = this.#activeInsight?.model.relatedEvents;
    if (!relatedEventsList) {
      relatedEventsList = [];
    } else if (relatedEventsList instanceof Map) {
      relatedEventsList = Array.from(relatedEventsList.keys());
    }
    this.#dimInsightRelatedEvents([...entries, ...relatedEventsList]);

    // Reveal entry if we have one.
    // This is wrapped in a rAF to make sure the FlameChart draw from the
    // expansion of any groups is complete - we need all the update() handlers
    // to have run so the FlameChart has been drawn correctly at the right height.
    if (entries.length !== 0) {
      const earliestEntry =
          entries.reduce((earliest, current) => (earliest.ts < current.ts ? earliest : current), entries[0]);
      requestAnimationFrame(() => {
        this.revealEventVertically(earliestEntry);
      });
    }
  }

  hoverAnnotationInSidebar(annotation: Trace.Types.File.Annotation): void {
    const overlay = ModificationsManager.activeManager()?.getOverlaybyAnnotation(annotation);
    if (overlay?.type === 'ENTRY_LABEL') {
      this.#overlays.highlightOverlay(overlay);
    }
  }

  sidebarAnnotationHoverOut(): void {
    this.#overlays.undimAllEntryLabels();
  }

  revealAnnotation(annotation: Trace.Types.File.Annotation): void {
    const traceBounds = TraceBounds.TraceBounds.BoundsManager.instance().state()?.micro.entireTraceBounds;
    if (!traceBounds) {
      return;
    }

    const annotationWindow = getAnnotationWindow(annotation);
    if (!annotationWindow) {
      return;
    }

    const annotationEntries = getAnnotationEntries(annotation);

    for (const entry of annotationEntries) {
      this.#expandEntryTrack(entry);
    }
    const firstEntry = annotationEntries.at(0);
    if (firstEntry) {
      this.revealEventVertically(firstEntry);
    }

    // Trace window covering all overlays expanded by 100% so that the overlays cover 50% of the visible window.
    const expandedBounds =
        Trace.Helpers.Timing.expandWindowByPercentOrToOneMillisecond(annotationWindow, traceBounds, 100);
    TraceBounds.TraceBounds.BoundsManager.instance().setTimelineVisibleWindow(
        expandedBounds, {ignoreMiniMapBounds: true, shouldAnimate: true});
  }

  setActiveInsight(insight: TimelineComponents.Sidebar.ActiveInsight|null): void {
    this.#activeInsight = insight;
    this.bulkRemoveOverlays(this.#currentInsightOverlays);

    if (!this.#activeInsight) {
      this.#updateFlameChartDimmerWithEvents(this.#activeInsightDimmer, null);
    }
  }

  /**
   * Bulk expands the tracks (e.g. groups) that the given entries belong to.
   * Will update them all at once and then do a redraw.
   */
  #bulkExpandGroupsForEntries(entries: Trace.Types.Events.Event[]): void {
    const networkGroupIndexes = new Set<number>();
    const mainGroupIndexes = new Set<number>();

    for (const entry of entries) {
      const chartName = Overlays.Overlays.chartForEntry(entry);
      const provider = chartName === 'main' ? this.mainDataProvider : this.#networkDataProvider;
      const entryIndex = provider.indexForEvent?.(entry) ?? null;
      if (entryIndex === null) {
        continue;
      }

      const group = provider.groupForEvent?.(entryIndex) ?? null;
      if (!group) {
        continue;
      }
      if (group.expanded) {
        continue;
      }
      const groupIndex = provider.timelineData().groups.indexOf(group);
      if (chartName === 'main') {
        mainGroupIndexes.add(groupIndex);
      } else {
        networkGroupIndexes.add(groupIndex);
      }
    }

    this.mainFlameChart.bulkExpandGroups([...mainGroupIndexes]);
    this.networkFlameChart.bulkExpandGroups([...networkGroupIndexes]);
  }

  /**
   * Expands the track / group that the given entry is in.
   */
  #expandEntryTrack(entry: Trace.Types.Events.Event): void {
    const chartName = Overlays.Overlays.chartForEntry(entry);
    const provider = chartName === 'main' ? this.mainDataProvider : this.#networkDataProvider;
    const entryChart = chartName === 'main' ? this.mainFlameChart : this.networkFlameChart;

    const entryIndex = provider.indexForEvent?.(entry) ?? null;
    if (entryIndex === null) {
      return;
    }

    const group = provider.groupForEvent?.(entryIndex) ?? null;
    if (!group) {
      return;
    }
    const groupIndex = provider.timelineData().groups.indexOf(group);

    if (!group.expanded && groupIndex > -1) {
      entryChart.toggleGroupExpand(groupIndex);
    }
  }

  addTimestampMarkerOverlay(timestamp: Trace.Types.Timing.Micro): void {
    // TIMESTAMP_MARKER is a singleton. If one already exists, it will
    // be updated instead of creating a new one.
    this.addOverlay({
      type: 'TIMESTAMP_MARKER',
      timestamp,
    });
  }

  async removeTimestampMarkerOverlay(): Promise<void> {
    const removedCount = this.#overlays.removeOverlaysOfType('TIMESTAMP_MARKER');
    if (removedCount > 0) {
      // Don't trigger lots of updates on a mouse move if we didn't actually
      // remove any overlays.
      await this.#overlays.update();
    }
  }

  async #processFlameChartMouseMoveEvent(data: PerfUI.FlameChart.EventTypes['MouseMove']): Promise<void> {
    const {mouseEvent, timeInMicroSeconds} = data;
    // If the user is no longer holding shift, remove any existing marker.
    if (!mouseEvent.shiftKey) {
      await this.removeTimestampMarkerOverlay();
    }

    if (!mouseEvent.metaKey && mouseEvent.shiftKey) {
      this.addTimestampMarkerOverlay(timeInMicroSeconds);
    }
  }

  #onSecondaryPointerDown = (): boolean => {
    /**
     * If the user is in the middle of creating an entry link annotation and
     * right clicks, let's take that as a sign to exit and cancel.
     */
    if (!this.#linkSelectionAnnotation) {
      return false;
    }
    this.#clearLinkSelectionAnnotation(true);
    return true;
  };

  #clearLinkSelectionAnnotation(deleteCurrentLink: boolean): void {
    if (this.#linkSelectionAnnotation === null) {
      return;
    }
    // If the link in progress is cleared, make sure its creation is complete. If not, delete it.
    if (deleteCurrentLink || this.#linkSelectionAnnotation.state !== Trace.Types.File.EntriesLinkState.CONNECTED) {
      ModificationsManager.activeManager()?.removeAnnotation(this.#linkSelectionAnnotation);
    }
    this.#setLinkSelectionAnnotation(null);
  }

  #setLinkSelectionAnnotation(linkSelectionAnnotation: Trace.Types.File.EntriesLinkAnnotation|null): void {
    const inProgress = linkSelectionAnnotation !== null;
    this.mainFlameChart.setLinkSelectionAnnotationIsInProgress(inProgress);
    this.networkFlameChart.setLinkSelectionAnnotationIsInProgress(inProgress);
    this.#linkSelectionAnnotation = linkSelectionAnnotation;
  }

  #createNewTimeRangeFromKeyboard(startTime: Trace.Types.Timing.Micro, endTime: Trace.Types.Timing.Micro): void {
    if (this.#timeRangeSelectionAnnotation) {
      return;
    }

    this.#timeRangeSelectionAnnotation = {
      bounds: Trace.Helpers.Timing.traceWindowFromMicroSeconds(startTime, endTime),
      type: 'TIME_RANGE',
      label: '',
    };
    ModificationsManager.activeManager()?.createAnnotation(
        this.#timeRangeSelectionAnnotation, {muteAriaNotifications: false, loadedFromFile: false});
  }

  /**
   * Handles key presses that could impact the creation of a time range overlay with the keyboard.
   * @returns `true` if the event should not be propagated + have its default behaviour stopped.
   */
  #handleTimeRangeKeyboardCreation(event: {key: string, altKey: boolean}): boolean {
    const visibleWindow = TraceBounds.TraceBounds.BoundsManager.instance().state()?.micro.timelineTraceWindow;
    if (!visibleWindow) {
      return false;
    }

    // The amount we increment the time range by when using the arrow keys is
    // 2% of the visible window.
    const timeRangeIncrementValue = visibleWindow.range * 0.02;

    switch (event.key) {
      // ArrowLeft + ArrowRight adjusts the right hand bound (the max) of the time range
      // alt/option + ArrowRight also starts a range if there isn't one already
      case 'ArrowRight': {
        if (!this.#timeRangeSelectionAnnotation) {
          if (event.altKey) {
            let startTime = visibleWindow.min;
            // Prefer the start time of the selected event, if there is one.
            if (this.#currentSelection) {
              startTime = rangeForSelection(this.#currentSelection).min;
            }
            this.#createNewTimeRangeFromKeyboard(
                startTime, Trace.Types.Timing.Micro(startTime + timeRangeIncrementValue));
            return true;
          }
          return false;
        }

        // Grow the RHS of the range, but limit it to the visible window.
        this.#timeRangeSelectionAnnotation.bounds.max = Trace.Types.Timing.Micro(
            Math.min(this.#timeRangeSelectionAnnotation.bounds.max + timeRangeIncrementValue, visibleWindow.max),
        );
        this.#timeRangeSelectionAnnotation.bounds.range = Trace.Types.Timing.Micro(
            this.#timeRangeSelectionAnnotation.bounds.max - this.#timeRangeSelectionAnnotation.bounds.min,
        );
        ModificationsManager.activeManager()?.updateAnnotation(this.#timeRangeSelectionAnnotation);
        return true;
      }
      case 'ArrowLeft': {
        if (!this.#timeRangeSelectionAnnotation) {
          return false;
        }
        this.#timeRangeSelectionAnnotation.bounds.max = Trace.Types.Timing.Micro(
            // Shrink the RHS of the range, but make sure it cannot go below the min value.
            Math.max(
                this.#timeRangeSelectionAnnotation.bounds.max - timeRangeIncrementValue,
                this.#timeRangeSelectionAnnotation.bounds.min + 1),
        );
        this.#timeRangeSelectionAnnotation.bounds.range = Trace.Types.Timing.Micro(
            this.#timeRangeSelectionAnnotation.bounds.max - this.#timeRangeSelectionAnnotation.bounds.min,
        );
        ModificationsManager.activeManager()?.updateAnnotation(this.#timeRangeSelectionAnnotation);
        return true;
      }
        // ArrowDown + ArrowUp adjusts the left hand bound (the min) of the time range
      case 'ArrowUp': {
        if (!this.#timeRangeSelectionAnnotation) {
          return false;
        }
        this.#timeRangeSelectionAnnotation.bounds.min = Trace.Types.Timing.Micro(
            // Increase the LHS of the range, but make sure it cannot go above the max value.
            Math.min(
                this.#timeRangeSelectionAnnotation.bounds.min + timeRangeIncrementValue,
                this.#timeRangeSelectionAnnotation.bounds.max - 1),
        );
        this.#timeRangeSelectionAnnotation.bounds.range = Trace.Types.Timing.Micro(
            this.#timeRangeSelectionAnnotation.bounds.max - this.#timeRangeSelectionAnnotation.bounds.min,
        );
        ModificationsManager.activeManager()?.updateAnnotation(this.#timeRangeSelectionAnnotation);
        return true;
      }
      case 'ArrowDown': {
        if (!this.#timeRangeSelectionAnnotation) {
          return false;
        }
        this.#timeRangeSelectionAnnotation.bounds.min = Trace.Types.Timing.Micro(
            // Decrease the LHS, but make sure it cannot go beyond the minimum visible window.
            Math.max(this.#timeRangeSelectionAnnotation.bounds.min - timeRangeIncrementValue, visibleWindow.min),
        );
        this.#timeRangeSelectionAnnotation.bounds.range = Trace.Types.Timing.Micro(
            this.#timeRangeSelectionAnnotation.bounds.max - this.#timeRangeSelectionAnnotation.bounds.min,
        );
        ModificationsManager.activeManager()?.updateAnnotation(this.#timeRangeSelectionAnnotation);
        return true;
      }
      default: {
        // If we get any other key, we take that as a sign the user is done. Most likely the keys come from them typing into the label :)
        // If they do not type into the label, then the time range is not created.
        this.#timeRangeSelectionAnnotation = null;

        return false;
      }
    }
  }

  #onKeyDown = (event: {key: string, altKey: boolean}): 'handled'|'stop-propagation'|undefined => {
    let result: 'handled'|'stop-propagation'|undefined;
    // `CREATION_NOT_STARTED` is only true in the state when both empty label and button to create connection are
    // created at the same time. If any key is typed in that state, it means that the label is in focus and the key
    // is typed into the label. This tells us that the user chose to create the
    // label, not the connection. In that case, delete the connection.
    if (this.#linkSelectionAnnotation &&
        this.#linkSelectionAnnotation.state === Trace.Types.File.EntriesLinkState.CREATION_NOT_STARTED) {
      this.#clearLinkSelectionAnnotation(true);
      // We have dealt with the keypress as the user is typing into the label, so do not let it propagate up.
      // This also ensures that if the user uses "Escape" they don't toggle the DevTools drawer.
      result = 'stop-propagation';
    }

    /**
     * If the user is in the middle of creating an entry link and hits Esc,
     * cancel and clear out the pending annotation.
     */
    if (event.key === 'Escape' && this.#linkSelectionAnnotation) {
      this.#clearLinkSelectionAnnotation(true);
      result = 'handled';
    }

    const eventHandledByKeyboardTimeRange = this.#handleTimeRangeKeyboardCreation(event);
    if (eventHandledByKeyboardTimeRange) {
      return 'handled';
    }
    return result;
  };

  forceAnimationsForTest(): void {
    this.#checkReducedMotion = false;
  }

  #onTraceBoundsChange(event: TraceBounds.TraceBounds.StateChangedEvent): void {
    if (event.updateType === 'MINIMAP_BOUNDS') {
      // If the update type was a changing of the minimap bounds, we do not
      // need to redraw the timeline.
      return;
    }

    const visibleWindow = event.state.milli.timelineTraceWindow;

    // If the user has set a preference for reduced motion, we disable any animations.
    const userHasReducedMotionSet = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const shouldAnimate =
        Boolean(event.options.shouldAnimate) && (this.#checkReducedMotion ? !userHasReducedMotionSet : true);

    this.mainFlameChart.setWindowTimes(visibleWindow.min, visibleWindow.max, shouldAnimate);
    this.#networkDataProvider.setWindowTimes(visibleWindow.min, visibleWindow.max);
    this.networkFlameChart.setWindowTimes(visibleWindow.min, visibleWindow.max, shouldAnimate);
    this.#debouncedUpdateSearchResults();
  }

  getLinkSelectionAnnotation(): Trace.Types.File.EntriesLinkAnnotation|null {
    return this.#linkSelectionAnnotation;
  }

  getMainDataProvider(): TimelineFlameChartDataProvider {
    return this.mainDataProvider;
  }

  getNetworkDataProvider(): TimelineFlameChartNetworkDataProvider {
    return this.#networkDataProvider;
  }

  refreshMainFlameChart(): void {
    this.mainFlameChart.update();
  }

  windowChanged(windowStartTime: Trace.Types.Timing.Milli, windowEndTime: Trace.Types.Timing.Milli, animate: boolean):
      void {
    TraceBounds.TraceBounds.BoundsManager.instance().setTimelineVisibleWindow(
        Trace.Helpers.Timing.traceWindowFromMilliSeconds(
            Trace.Types.Timing.Milli(windowStartTime),
            Trace.Types.Timing.Milli(windowEndTime),
            ),
        {shouldAnimate: animate},
    );
  }

  /**
   * @param startTime the start time of the selection in MilliSeconds
   * @param endTime the end time of the selection in MilliSeconds
   * TODO(crbug.com/346312365): update the type definitions in ChartViewport.ts
   */
  updateRangeSelection(startTime: number, endTime: number): void {
    this.#delegate?.select(
        selectionFromRangeMilliSeconds(Trace.Types.Timing.Milli(startTime), Trace.Types.Timing.Milli(endTime)));

    // We need to check if the user is updating the range because they are
    // creating a time range annotation.
    const bounds = Trace.Helpers.Timing.traceWindowFromMilliSeconds(
        Trace.Types.Timing.Milli(startTime),
        Trace.Types.Timing.Milli(endTime),
    );

    // If the current time range annotation exists, the range selection
    // for it is in progress and we need to update its bounds.
    //
    // When the range selection is finished, the current range is set to null.
    // If the current selection is null, create a new time range annotations.
    if (this.#timeRangeSelectionAnnotation) {
      this.#timeRangeSelectionAnnotation.bounds = bounds;
      ModificationsManager.activeManager()?.updateAnnotation(this.#timeRangeSelectionAnnotation);
    } else {
      this.#timeRangeSelectionAnnotation = {
        type: 'TIME_RANGE',
        label: '',
        bounds,
      };
      // Before creating a new range, make sure to delete the empty ranges.
      ModificationsManager.activeManager()?.deleteEmptyRangeAnnotations();
      ModificationsManager.activeManager()?.createAnnotation(
          this.#timeRangeSelectionAnnotation, {muteAriaNotifications: false, loadedFromFile: false});
    }
  }

  getMainFlameChart(): PerfUI.FlameChart.FlameChart {
    return this.mainFlameChart;
  }

  // This function is public for test purpose.
  getNetworkFlameChart(): PerfUI.FlameChart.FlameChart {
    return this.networkFlameChart;
  }

  updateSelectedGroup(flameChart: PerfUI.FlameChart.FlameChart, group: PerfUI.FlameChart.Group|null): void {
    if (flameChart !== this.mainFlameChart || this.#selectedGroupName === (group?.name || null)) {
      return;
    }
    this.#selectedGroupName = group?.name || null;
    this.#selectedEvents = group ? this.mainDataProvider.groupTreeEvents(group) : null;
    this.#updateDetailViews();
  }

  /**
   * Sets the active trace and rebuilds the flame charts, or releases all
   * trace-scoped references when `data` is `null`.
   */
  setModel(data: {
    parsedTrace: Trace.TraceModel.ParsedTrace,
    eventToRelatedInsightsMap: TimelineComponents.RelatedInsightChips.EventToRelatedInsightsMap,
  }|null): void {
    if (!data) {
      this.#reset();
      return;
    }

    if (data.parsedTrace === this.#parsedTrace) {
      return;
    }

    this.#resetTraceState();
    this.#parsedTrace = data.parsedTrace;
    this.#eventToRelatedInsightsMap = data.eventToRelatedInsightsMap;
    this.rebuildDataForTrace({updateType: 'NEW_TRACE'});
  }

  /**
   * Clears all trace-scoped fields and interaction state without calling
   * `ModificationsManager.activeManager()?.removeAnnotation(...)`, because the
   * active manager may already be reset to `null` on Clear or switched to the
   * incoming trace on a direct trace switch.
   */
  #resetTraceState(): void {
    this.#parsedTrace = null;
    this.#eventToRelatedInsightsMap = null;
    this.#entityMapper = null;
    this.#selectedGroupName = null;
    this.#selectedEvents = null;
    this.#currentSelection = null;
    this.#activeInsight = null;
    this.#currentInsightOverlays = [];
    this.#markers = [];
    this.#timeRangeSelectionAnnotation = null;
    this.#setLinkSelectionAnnotation(null);
    for (const dimmer of this.#flameChartDimmers) {
      dimmer.active = false;
      dimmer.mainChartIndices = [];
      dimmer.networkChartIndices = [];
    }
    this.#delegate?.set3PCheckboxDisabled(false);
    // Clear stale result indices and cancel pending searches, but keep `#searchRegex`
    // so `rebuildDataForTrace()` re-applies an open search bar query to the new trace.
    this.#debouncedUpdateSearchResults.cancel();
    this.#searchResults = undefined;
    this.#selectedSearchResult = undefined;
    if (this.#searchRegex) {
      this.#searchableView?.updateSearchMatchesCount(0);
    }
  }

  #reset(): void {
    this.#resetTraceState();
    this.mainDataProvider.reset();
    this.#networkDataProvider.reset();
    this.mainFlameChart.enableRuler(true);
    this.#showNetworkChart = false;
    this.mainFlameChart.setTooltipYPixelAdjustment(0);
    this.requestUpdate();
    this.#overlays.reset();
    this.mainFlameChart.reset();
    this.networkFlameChart.reset();
    // Must run after `#resetTraceState()`, which clears the trace and selection
    // fields that `#updateDetailViews()` forwards.
    this.#updateDetailViews();
    this.#commentController.setParsedTrace(null);
  }

  /**
   * Resets the state of the UI data and initializes it again with the
   * current parsed trace.
   * @param opts.updateType determines if we are redrawing because we need to show a new trace,
   * or redraw an existing trace (if the user changed a setting).
   * This distinction is needed because in the latter case we do not want to
   * trigger some code such as Aria announcements for annotations if we are
   * just redrawing.
   */
  rebuildDataForTrace(opts: {updateType: 'NEW_TRACE'|'REDRAW_EXISTING_TRACE'}): void {
    if (!this.#parsedTrace) {
      return;
    }

    this.#selectedGroupName = null;
    this.#selectedEvents = null;
    this.#entityMapper = new Trace.EntityMapper.EntityMapper(this.#parsedTrace);
    // Populate networkDataProvider before isEmpty() and resizeToPreferredHeights() compute the split-widget layout.
    this.mainDataProvider.setModel(this.#parsedTrace, this.#entityMapper);
    this.#networkDataProvider.setModel(this.#parsedTrace, this.#entityMapper);
    this.#showNetworkChart = !this.#networkDataProvider.isEmpty();
    this.mainFlameChart.enableRuler(!this.#showNetworkChart);
    if (this.#showNetworkChart) {
      this.resizeToPreferredHeights();
    } else {
      this.mainFlameChart.setTooltipYPixelAdjustment(0);
    }
    this.requestUpdate();
    this.#overlays.reset();
    this.mainFlameChart.reset();
    this.networkFlameChart.reset();

    // The order here is quite subtle; resetting the flame charts above clears
    // out any state in them. We then need to provide them with any persisted
    // group settings here, before they recalculate the timeline data and draw
    // the UI.
    const mainChartConfig = this.#mainPersistedGroupConfigSetting.get();
    if (mainChartConfig) {
      this.mainFlameChart.setPersistedConfig(mainChartConfig);
    }
    const networkChartConfig = this.#networkPersistedGroupConfigSetting.get();
    if (networkChartConfig) {
      this.networkFlameChart.setPersistedConfig(networkChartConfig);
    }

    // setupWindowTimes() will trigger timelineData to be regenerated.
    this.setupWindowTimes();
    this.#updateSearchResults(false, false);
    this.#updateFlameCharts();
    this.#updateDetailViews();
    this.resizeToPreferredHeights();
    this.setMarkers(this.#parsedTrace);
    this.dimThirdPartiesIfRequired();
    this.#commentController.setParsedTrace(this.#parsedTrace);
    ModificationsManager.activeManager()?.applyAnnotationsFromCache(
        {muteAriaNotifications: opts.updateType === 'REDRAW_EXISTING_TRACE'});
  }

  /**
   * Gets the persisted config (if the user has made any visual changes) in
   * order to save it to disk as part of the trace.
   */
  getPersistedConfigMetadata(): Trace.Types.File.PersistedTraceVisualConfig {
    const main = this.#mainPersistedGroupConfigSetting.get();
    const network = this.#networkPersistedGroupConfigSetting.get();
    return {main, network};
  }

  // TODO(paulirish): It's possible this is being called more than necessary. Attempt to clean up the lifecycle.
  setupWindowTimes(): void {
    const traceBoundsState = TraceBounds.TraceBounds.BoundsManager.instance().state();
    if (!traceBoundsState) {
      throw new Error('TimelineFlameChartView could not set the window bounds.');
    }
    const visibleWindow = traceBoundsState.milli.timelineTraceWindow;
    this.mainFlameChart.setWindowTimes(visibleWindow.min, visibleWindow.max);
    this.#networkDataProvider.setWindowTimes(visibleWindow.min, visibleWindow.max);
    this.networkFlameChart.setWindowTimes(visibleWindow.min, visibleWindow.max);
  }

  #refreshAfterIgnoreList(): void {
    // The ignore list will only affect Thread tracks, which will only be in main flame chart.
    // So just force recalculate and redraw the main flame chart here.
    this.mainDataProvider.timelineData(true);
    this.mainFlameChart.scheduleUpdate();
  }

  #updateDetailViews(): void {
    if (this.#countersModel.parsedTrace !== this.#parsedTrace || this.#countersModel.events !== this.#selectedEvents) {
      this.#countersModel = {parsedTrace: this.#parsedTrace, events: this.#selectedEvents};
    } else if (this.#detailsModel.eventToRelatedInsightsMap === this.#eventToRelatedInsightsMap &&
               this.#detailsModel.entityMapper === this.#entityMapper) {
      return;
    }
    this.#detailsModel = {
      parsedTrace: this.#parsedTrace,
      selectedEvents: this.#selectedEvents,
      eventToRelatedInsightsMap: this.#eventToRelatedInsightsMap,
      entityMapper: this.#entityMapper,
    };
    this.#pendingDetailsSelection = undefined;
    this.requestUpdate();
  }

  #updateFlameCharts(): void {
    this.mainFlameChart.scheduleUpdate();
    if (this.#showNetworkChart) {
      this.networkFlameChart.scheduleUpdate();
    }

    this.#registerLoggableGroups();
  }

  hasHiddenTracks(): boolean {
    const groups = [
      ...this.mainFlameChart.timelineData()?.groups ?? [],
      ...this.networkFlameChart.timelineData()?.groups ?? [],
    ];

    return groups.some(g => g.hidden);
  }

  #registerLoggableGroups(): void {
    const groups = [
      ...this.mainFlameChart.timelineData()?.groups ?? [],
      ...this.networkFlameChart.timelineData()?.groups ?? [],
    ];
    for (const group of groups) {
      if (!group.jslogContext) {
        continue;
      }
      const loggable = this.#loggableForGroupByLogContext.get(group.jslogContext) ?? Symbol(group.jslogContext);

      if (!this.#loggableForGroupByLogContext.has(group.jslogContext)) {
        // This is the first time this group has been created, so register its loggable.
        this.#loggableForGroupByLogContext.set(group.jslogContext, loggable);
        VisualLogging.registerLoggable(loggable, `${VisualLogging.section().context(`timeline.${group.jslogContext}`)}`,
                                       this.#delegate?.element ?? null, new DOMRect(0, 0, 200, 100));
      }
    }
  }

  // If an entry is hovered over and a creation of link annotation is in progress, update that annotation with a hovered entry.
  updateLinkSelectionAnnotationWithToEntry(
      dataProvider: TimelineFlameChartDataProvider|TimelineFlameChartNetworkDataProvider, entryIndex: number): void {
    if (!this.#linkSelectionAnnotation ||
        this.#linkSelectionAnnotation.state === Trace.Types.File.EntriesLinkState.CREATION_NOT_STARTED) {
      return;
    }
    const toSelectionObject = this.#selectionIfTraceEvent(entryIndex, dataProvider);

    if (toSelectionObject) {
      // Prevent the user from creating a link that connects an entry to itself.
      if (toSelectionObject === this.#linkSelectionAnnotation.entryFrom) {
        return;
      }
      // Prevent the user from creating a link that connects an entry it's already connected to.
      const linkBetweenEntriesExists = ModificationsManager.activeManager()?.linkAnnotationBetweenEntriesExists(
          this.#linkSelectionAnnotation.entryFrom, toSelectionObject);
      if (linkBetweenEntriesExists) {
        return;
      }

      this.#linkSelectionAnnotation.state = Trace.Types.File.EntriesLinkState.CONNECTED;
      this.#linkSelectionAnnotation.entryTo = toSelectionObject;
    } else {
      this.#linkSelectionAnnotation.state = Trace.Types.File.EntriesLinkState.PENDING_TO_EVENT;
      delete this.#linkSelectionAnnotation['entryTo'];
    }
    ModificationsManager.activeManager()?.updateAnnotation(this.#linkSelectionAnnotation);
  }

  #onEntryHovered(commonEvent: Common.EventTarget.EventTargetEvent<number>): void {
    SDK.OverlayModel.OverlayModel.hideDOMNodeHighlight(SDK.TargetManager.TargetManager.instance());
    const entryIndex = commonEvent.data;
    const event = this.mainDataProvider.eventByIndex(entryIndex);
    if (!event || !this.#parsedTrace) {
      return;
    }
    if (Trace.Types.Events.isLegacyTimelineFrame(event)) {
      return;
    }

    const target = targetForEvent(this.#parsedTrace, event);
    if (!target) {
      return;
    }

    const nodeIds = Utils.EntryNodes.nodeIdsForEvent(this.#parsedTrace, event);
    for (const nodeId of nodeIds) {
      new SDK.DOMModel.DeferredDOMNode(target, nodeId).highlight();
    }
  }

  highlightEvent(event: Trace.Types.Events.Event|null): void {
    const entryIndex = event ? this.mainDataProvider.entryIndexForSelection(selectionFromEvent(event)) : -1;
    if (entryIndex >= 0) {
      this.mainFlameChart.highlightEntry(entryIndex);
    } else {
      this.mainFlameChart.hideHighlight();
    }
  }

  override willHide(): void {
    super.willHide();
    this.#networkPersistedGroupConfigSetting.removeChangeListener(this.resizeToPreferredHeights, this);
    Workspace.IgnoreListManager.IgnoreListManager.instance().removeChangeListener(this.#boundRefreshAfterIgnoreList);
    this.#commentController.willHide();
    this.#detachListeners();
  }

  override onDetach(): void {
    this.#detachListeners();
    super.onDetach();
  }

  override wasShown(): void {
    super.wasShown();
    this.#attachListeners();
    this.#networkPersistedGroupConfigSetting.addChangeListener(this.resizeToPreferredHeights, this);
    Workspace.IgnoreListManager.IgnoreListManager.instance().addChangeListener(this.#boundRefreshAfterIgnoreList);
    this.#commentController.wasShown();
    if (this.#needsResizeToPreferredHeights) {
      this.resizeToPreferredHeights();
    }
    if (this.#parsedTrace && TraceBounds.TraceBounds.BoundsManager.instance().state()) {
      this.setupWindowTimes();
      this.#updateSearchResults(false, false);
    }
    this.#updateFlameCharts();
  }

  override async performUpdate(): Promise<void> {
    const wasShowingNetworkChart = this.#renderedShowNetworkChart;
    this.#view({
      mainFlameChart: this.mainFlameChart,
      networkFlameChart: this.networkFlameChart,
      delegate: this.#delegate,
      countersModel: this.#countersModel,
      detailsModel: this.#detailsModel,
      showMemoryGraph: this.#showMemoryGraph,
      showNetworkChart: this.#showNetworkChart,
      isNetworkExpanded: this.#isNetworkExpanded,
      inert: this.#inert,
      onKeyDown: this.#onKeyDown,
      onSecondaryPointerDown: this.#onSecondaryPointerDown,
      // Focus this view when link creation deletes the arrow so Escape cancels via keydown.
      onEntryLinkStartCreating: () => this.focus(),
      onEventReferenceClick: event => void this.setSelectionAndReveal(selectionFromEvent(event)),
      onTreeRowHovered: this.#onTreeRowHovered,
      onTreeRowClicked: this.#onTreeRowClicked,
    },
               this.#viewOutput, this.contentElement);
    this.#viewOutput.mountOverlays?.(this.#overlays);
    this.#renderedShowNetworkChart = this.#showNetworkChart;
    this.#renderedIsNetworkExpanded = this.#isNetworkExpanded;
    this.#renderedDetailsModel = this.#detailsModel;
    if (wasShowingNetworkChart && !this.#showNetworkChart) {
      this.networkFlameChart.reset();
    }
    if (this.#needsResizeToPreferredHeights) {
      this.resizeToPreferredHeights();
    }
    if (this.#pendingDetailsSelection !== undefined) {
      const pendingSelection = this.#pendingDetailsSelection;
      this.#pendingDetailsSelection = undefined;
      await this.#viewOutput.setDetailsSelection?.(pendingSelection);
    }
  }

  updateCountersGraphToggle(showMemoryGraph: boolean): void {
    if (this.#showMemoryGraph === showMemoryGraph) {
      return;
    }
    this.#showMemoryGraph = showMemoryGraph;
    this.requestUpdate();
  }

  zoomEvent(event: Trace.Types.Events.Event): void {
    const traceBounds = TraceBounds.TraceBounds.BoundsManager.instance().state()?.micro.entireTraceBounds;
    if (!traceBounds) {
      return;
    }

    this.#expandEntryTrack(event);
    this.revealEventVertically(event);
    const entryWindow = Trace.Helpers.Timing.traceWindowFromMicroSeconds(
        event.ts,
        Trace.Types.Timing.Micro(event.ts + (event.dur ?? 0)),
    );
    const expandedBounds = Trace.Helpers.Timing.expandWindowByPercentOrToOneMillisecond(entryWindow, traceBounds, 100);
    TraceBounds.TraceBounds.BoundsManager.instance().setTimelineVisibleWindow(
        expandedBounds, {ignoreMiniMapBounds: true, shouldAnimate: true});
  }

  revealEvent(event: Trace.Types.Events.Event): void {
    const mainIndex = this.mainDataProvider.indexForEvent(event);
    const networkIndex = this.#networkDataProvider.indexForEvent(event);
    if (mainIndex !== null) {
      this.mainFlameChart.revealEntry(mainIndex);
    } else if (networkIndex !== null) {
      this.networkFlameChart.revealEntry(networkIndex);
    }
  }

  // Given an event, it reveals its position vertically
  revealEventVertically(event: Trace.Types.Events.Event): void {
    const mainIndex = this.mainDataProvider.indexForEvent(event);
    const networkIndex = this.#networkDataProvider.indexForEvent(event);
    if (mainIndex !== null) {
      this.mainFlameChart.revealEntryVertically(mainIndex);
    } else if (networkIndex !== null) {
      this.networkFlameChart.revealEntryVertically(networkIndex);
    }
  }

  async setSelectionAndReveal(selection: TimelineSelection|null): Promise<void> {
    if (selection && this.#currentSelection && selectionsEqual(selection, this.#currentSelection)) {
      return;
    }

    this.#currentSelection = selection;

    // Clear any existing entry selection.
    this.#overlays.removeOverlaysOfType('ENTRY_SELECTED');
    // If:
    // 1. There is no selection, or the selection is not a range selection
    // AND 2. we have an active time range selection overlay
    // AND 3. The label of the selection is empty
    // then we need to remove it.
    if ((selection === null || !selectionIsRange(selection)) && this.#timeRangeSelectionAnnotation &&
        !this.#timeRangeSelectionAnnotation.label) {
      ModificationsManager.activeManager()?.removeAnnotation(this.#timeRangeSelectionAnnotation);
      this.#timeRangeSelectionAnnotation = null;
    }

    // If we don't have a selection, update the tree view row click dimmer events to null.
    // This is a user disabling the persistent hovering from a row click, ensure the events are cleared.
    if ((selection === null)) {
      this.#updateFlameChartDimmerWithEvents(this.#treeRowClickDimmer, null);
    }

    // Check if this is an entry from main flame chart or network flame chart.
    // If so build the initiators and select the entry.
    // Otherwise clear the initiators and the selection.
    //   - This is done by the same functions, when the index is -1, it will clear everything.
    const mainIndex = this.mainDataProvider.entryIndexForSelection(selection);
    this.mainDataProvider.buildFlowForInitiator(mainIndex);
    this.mainFlameChart.setSelectedEntry(mainIndex);
    const networkIndex = this.#networkDataProvider.entryIndexForSelection(selection);
    this.#networkDataProvider.buildFlowForInitiator(networkIndex);
    this.networkFlameChart.setSelectedEntry(networkIndex);

    if (this.#renderedDetailsModel !== this.#detailsModel) {
      this.#pendingDetailsSelection = selection;
      this.requestUpdate();
    } else {
      await this.#viewOutput.setDetailsSelection?.(selection);
    }

    // Create the entry selected overlay if the selection represents a trace event
    if (selectionIsEvent(selection)) {
      this.addOverlay({
        type: 'ENTRY_SELECTED',
        entry: selection.event,
      });
    }

    if (this.#linkSelectionAnnotation &&
        this.#linkSelectionAnnotation.state === Trace.Types.File.EntriesLinkState.CREATION_NOT_STARTED) {
      this.#clearLinkSelectionAnnotation(true);
    }

    // If the user has selected an event which the Performance AI Assistance
    // supports (currently, only main thread events), then set the context's
    // "flavor" to be the AI Call Tree of the active event.
    // This is listened to by the AI Assistance panel to update its state.
    // We also do this in a rAF to not block the UI updating to show the selected event first.
    requestAnimationFrame(() => {
      if (!this.#parsedTrace) {
        return;
      }

      const event = selectionIsEvent(selection) ? selection.event : null;

      let focus = UI.Context.Context.instance().flavor(AIAssistance.AIContext.AgentFocus);
      if (focus) {
        focus = focus.withEvent(event);
      } else if (event) {
        focus = AIAssistance.AIContext.AgentFocus.fromEvent(this.#parsedTrace, event);
      } else {
        focus = null;
      }

      UI.Context.Context.instance().setFlavor(AIAssistance.AIContext.AgentFocus, focus);
    });
  }

  // Only opens the details view of a selection. This is used for Timing Markers. Timing markers replace
  // their entry with a new UI. Because of that, their entries can no longer be "selected" in the timings track,
  // so if clicked, we only open their details view.
  async openSelectionDetailsView(selection: TimelineSelection|null): Promise<void> {
    if (this.#renderedDetailsModel !== this.#detailsModel) {
      this.#pendingDetailsSelection = selection;
      this.requestUpdate();
    } else {
      await this.#viewOutput.setDetailsSelection?.(selection);
    }
  }

  /**
   * Schedules an update pass for the overlays via a microtask.
   *
   * Both the main flame chart and network flame chart emit LATEST_DRAW_DIMENSIONS
   * when they redraw (e.g. during zoom or pan). Scheduling via a microtask
   * ensures that if both charts redraw in the same animation frame or event loop
   * turn, their dimensions are recorded first and the overlay positioning pass
   * runs only once before the browser paints.
   */
  #scheduleOverlaysUpdate(): void {
    if (this.#overlaysUpdateScheduled) {
      return;
    }
    this.#overlaysUpdateScheduled = true;
    queueMicrotask(() => {
      this.#overlaysUpdateScheduled = false;
      void this.#overlays.update();
    });
  }

  /**
   * Used to create multiple overlays at once without triggering a redraw for each one.
   */
  bulkAddOverlays(overlays: Trace.Types.Overlays.Overlay[]): void {
    for (const overlay of overlays) {
      this.#overlays.add(overlay);
    }
    void this.#overlays.update();
  }

  addOverlay<T extends Trace.Types.Overlays.Overlay>(newOverlay: T): T {
    const overlay = this.#overlays.add(newOverlay);
    void this.#overlays.update();
    return overlay;
  }

  bulkRemoveOverlays(overlays: Trace.Types.Overlays.Overlay[]): void {
    if (!overlays.length) {
      return;
    }

    for (const overlay of overlays) {
      this.#overlays.remove(overlay);
    }
    void this.#overlays.update();
  }

  removeOverlay(removedOverlay: Trace.Types.Overlays.Overlay): void {
    this.#overlays.remove(removedOverlay);
    void this.#overlays.update();
  }

  removeOverlaysOfType(type: Trace.Types.Overlays.Overlay['type']): number {
    return this.#overlays.removeOverlaysOfType(type);
  }

  hasMainEntryAt(x: number, y: number): boolean {
    return this.mainFlameChart.coordinatesToEntryIndex(x, y) !== -1;
  }

  updateExistingOverlay<T extends Trace.Types.Overlays.Overlay>(existingOverlay: T, newData: Partial<T>): void {
    this.#overlays.updateExisting(existingOverlay, newData);
    void this.#overlays.update();
  }

  enterLabelEditMode(overlay: Trace.Types.Overlays.EntryLabel): void {
    this.#overlays.enterLabelEditMode(overlay);
  }

  bringLabelForward(overlay: Trace.Types.Overlays.EntryLabel): void {
    this.#overlays.bringLabelForward(overlay);
  }

  enterMainChartTrackConfigurationMode(): void {
    this.mainFlameChart.enterTrackConfigurationMode();
  }

  showAllMainChartTracks(): void {
    this.mainFlameChart.showAllGroups();
  }

  async #onAddEntryLabelAnnotation(
      dataProvider: TimelineFlameChartDataProvider|TimelineFlameChartNetworkDataProvider,
      event: Common.EventTarget.EventTargetEvent<{entryIndex: number, withLinkCreationButton: boolean}>):
      Promise<void> {
    const selection = dataProvider.createSelection(event.data.entryIndex);
    if (selectionIsEvent(selection)) {
      await this.setSelectionAndReveal(selection);
      ModificationsManager.activeManager()?.createAnnotation(
          {
            type: 'ENTRY_LABEL',
            entry: selection.event,
            label: '',
          },
          {loadedFromFile: false, muteAriaNotifications: false});
      if (event.data.withLinkCreationButton) {
        this.onEntriesLinkAnnotationCreate(dataProvider, event.data.entryIndex, true);
      }
    }
  }

  onEntriesLinkAnnotationCreate(
      dataProvider: TimelineFlameChartDataProvider|TimelineFlameChartNetworkDataProvider, entryFromIndex: number,
      linkCreateButton?: boolean): void {
    const fromSelectionObject = (entryFromIndex) ? this.#selectionIfTraceEvent(entryFromIndex, dataProvider) : null;

    if (fromSelectionObject) {
      this.#setLinkSelectionAnnotation({
        type: 'ENTRIES_LINK',
        entryFrom: fromSelectionObject,
        state: (linkCreateButton) ? Trace.Types.File.EntriesLinkState.CREATION_NOT_STARTED :
                                    Trace.Types.File.EntriesLinkState.PENDING_TO_EVENT,
      });
      if (this.#linkSelectionAnnotation) {
        ModificationsManager.activeManager()?.createAnnotation(
            this.#linkSelectionAnnotation, {loadedFromFile: false, muteAriaNotifications: false});
      }
    }
  }

  #selectionIfTraceEvent(
      index: number, dataProvider: TimelineFlameChartDataProvider|TimelineFlameChartNetworkDataProvider):
      Trace.Types.Events.Event|null {
    const selection = dataProvider.createSelection(index);
    return selectionIsEvent(selection) ? selection.event : null;
  }

  /**
   * Called when the user either:
   * 1. clicks with their mouse on an entry
   * 2. Uses the keyboard and presses "enter" whilst an entry is selected
   */
  #onEntryInvoked(
      dataProvider: TimelineFlameChartDataProvider|TimelineFlameChartNetworkDataProvider,
      event: Common.EventTarget.EventTargetEvent<number>): void {
    this.#updateSelectedEntryStatus(dataProvider, event);

    const entryIndex = event.data;
    // If we have a pending link connection, create it if we can now the final entry has been pressed.
    if (this.#linkSelectionAnnotation) {
      this.handleToEntryOfLinkBetweenEntriesSelection(entryIndex);
    }
  }

  #updateSelectedEntryStatus(
      dataProvider: TimelineFlameChartDataProvider|TimelineFlameChartNetworkDataProvider,
      event: Common.EventTarget.EventTargetEvent<number>): void {
    const data = dataProvider.timelineData();
    if (!data) {
      return;
    }
    const entryIndex = event.data;
    const entryLevel = data.entryLevels[entryIndex];

    // Find the group that contains this level and log a click for it.
    const group = groupForLevel(data.groups, entryLevel);
    if (group?.jslogContext) {
      const loggable = this.#loggableForGroupByLogContext.get(group.jslogContext) ?? null;
      if (loggable) {
        VisualLogging.logClick(loggable, new MouseEvent('click'));
      }
    }

    this.#delegate?.select(dataProvider.createSelection(entryIndex));

    // If the selected entry has a label, bring it forward.
    const traceEventForSelection = dataProvider.eventByIndex(entryIndex);
    if (traceEventForSelection) {
      ModificationsManager.activeManager()?.bringEntryLabelForwardIfExists(traceEventForSelection);
    }
  }

  /**
   * This is invoked when the user uses their KEYBOARD ONLY to navigate between
   * events.
   * It IS NOT called when the user uses the mouse. See `onEntryInvoked`.
   */
  #onEntrySelected(dataProvider: TimelineFlameChartDataProvider|TimelineFlameChartNetworkDataProvider,
                   event: Common.EventTarget.EventTargetEvent<number>): void {
    this.#updateSelectedEntryStatus(dataProvider, event);

    // Update any pending link selection to point the entryTo to what the user has selected.
    const entryIndex = event.data;
    const toSelectionObject = this.#selectionIfTraceEvent(entryIndex, dataProvider);
    if (toSelectionObject && toSelectionObject !== this.#linkSelectionAnnotation?.entryTo) {
      this.updateLinkSelectionAnnotationWithToEntry(dataProvider, entryIndex);
    }
  }

  handleToEntryOfLinkBetweenEntriesSelection(toIndex: number): void {
    // If there is a link annotation in the process of being created when an empty
    // space in the Flamechart is clicked, delete the link being created.
    //
    // If an entry is clicked when a link between entries in created and the entry that an arrow
    // is pointing to is earlier than the one it starts from, switch 'to' and 'from' entries to
    // reverse the arrow.
    if (this.#linkSelectionAnnotation && toIndex === -1) {
      ModificationsManager.activeManager()?.removeAnnotation(this.#linkSelectionAnnotation);
    } else if (
        this.#linkSelectionAnnotation && this.#linkSelectionAnnotation?.entryTo &&
        (this.#linkSelectionAnnotation?.entryFrom.ts > this.#linkSelectionAnnotation?.entryTo.ts)) {
      const entryFrom = this.#linkSelectionAnnotation.entryFrom;
      const entryTo = this.#linkSelectionAnnotation.entryTo;
      this.#linkSelectionAnnotation.entryTo = entryFrom;
      this.#linkSelectionAnnotation.entryFrom = entryTo;
      ModificationsManager.activeManager()?.updateAnnotation(this.#linkSelectionAnnotation);
    }
    // Regardless of if the link in progress was deleted or the clicked entry is the final selection,
    // set the link selection in progress to null so a new one is created if the an event to create
    // of update the current link is dispatched.
    this.#clearLinkSelectionAnnotation(false);
  }

  resizeToPreferredHeights(): void {
    if (this.isHidden() || this.#networkDataProvider.isEmpty()) {
      this.#needsResizeToPreferredHeights = !this.#networkDataProvider.isEmpty();
      return;
    }
    const expanded = this.#networkDataProvider.isExpanded();
    if (this.#isNetworkExpanded !== expanded || this.#renderedIsNetworkExpanded !== expanded) {
      this.#isNetworkExpanded = expanded;
      this.#needsResizeToPreferredHeights = true;
      this.requestUpdate();
      return;
    }
    const size = this.#networkDataProvider.preferredHeight() + PerfUI.FlameChart.RulerHeight + 2;
    this.#needsResizeToPreferredHeights = !this.#viewOutput.setNetworkSidebarSize?.(size);
  }

  setSearchableView(searchableView: UI.SearchableView.SearchableView): void {
    this.#searchableView = searchableView;
  }

  // UI.SearchableView.Searchable implementation

  jumpToNextSearchResult(): void {
    if (!this.#searchResults?.length) {
      return;
    }
    const index = typeof this.#selectedSearchResult !== 'undefined' ?
        this.#searchResults.indexOf(this.#selectedSearchResult) :
        -1;
    this.#selectSearchResult(Platform.NumberUtilities.mod(index + 1, this.#searchResults.length));
  }

  jumpToPreviousSearchResult(): void {
    if (!this.#searchResults?.length) {
      return;
    }
    const index =
        typeof this.#selectedSearchResult !== 'undefined' ? this.#searchResults.indexOf(this.#selectedSearchResult) : 0;
    this.#selectSearchResult(Platform.NumberUtilities.mod(index - 1, this.#searchResults.length));
  }

  supportsCaseSensitiveSearch(): boolean {
    return true;
  }

  supportsWholeWordSearch(): boolean {
    return true;
  }

  supportsRegexSearch(): boolean {
    return true;
  }

  #selectSearchResult(searchResultIndex: number): void {
    this.#searchableView.updateCurrentMatchIndex(searchResultIndex);
    const matchedResult = this.#searchResults?.at(searchResultIndex) ?? null;
    if (!matchedResult) {
      return;
    }

    switch (matchedResult.provider) {
      case 'main': {
        this.#delegate?.select(this.mainDataProvider.createSelection(matchedResult.index));
        this.mainFlameChart.showPopoverForSearchResult(matchedResult.index);
        break;
      }
      case 'network': {
        this.#delegate?.select(this.#networkDataProvider.createSelection(matchedResult.index));
        this.networkFlameChart.showPopoverForSearchResult(matchedResult.index);
        break;
      }
      case 'other':
        // TimelineFlameChartView only has main/network so we can ignore.
        break;
      default:
        Platform.assertNever(matchedResult.provider, `Unknown SearchResult[provider]: ${matchedResult.provider}`);
    }
    this.#selectedSearchResult = matchedResult;
  }

  #updateSearchResults(shouldJump: boolean, jumpBackwards?: boolean): void {
    const traceBoundsState = TraceBounds.TraceBounds.BoundsManager.instance().state();
    if (!traceBoundsState) {
      return;
    }

    const oldSelectedSearchResult = this.#selectedSearchResult;
    this.#selectedSearchResult = undefined;
    this.#searchResults = [];
    if (!this.#searchRegex) {
      return;
    }

    const regExpFilter = new TimelineRegExp(this.#searchRegex);
    const visibleWindow = traceBoundsState.micro.timelineTraceWindow;

    /**
     * Get the matches for the user's search result. We search both providers
     * but before storing the results we need to "tag" the results with the
     * provider they came from. We do this so that when the user highlights a
     * search result we know which flame chart to talk to to highlight it.
     */
    const mainMatches = this.mainDataProvider.search(visibleWindow, regExpFilter);
    const networkMatches = this.#networkDataProvider.search(visibleWindow, regExpFilter);

    // Merge both result sets into one, sorted by start time. This means as the
    // user navigates back/forwards they will do so in time order and not do
    // all the main results before the network results, or some other
    // unexpected ordering.
    this.#searchResults = mainMatches.concat(networkMatches).sort((m1, m2) => {
      return m1.startTimeMilli - m2.startTimeMilli;
    });

    this.#searchableView.updateSearchMatchesCount(this.#searchResults.length);

    this.#updateFlameChartDimmerWithIndices(
        this.#searchDimmer, mainMatches.map(m => m.index), networkMatches.map(m => m.index));

    if (!shouldJump || !this.#searchResults.length) {
      return;
    }

    let selectedIndex = this.#indexOfSearchResult(oldSelectedSearchResult);
    if (selectedIndex === -1) {
      selectedIndex = jumpBackwards ? this.#searchResults.length - 1 : 0;
    }
    this.#selectSearchResult(selectedIndex);
  }

  #indexOfSearchResult(target?: PerfUI.FlameChart.DataProviderSearchResult): number {
    if (!target) {
      return -1;
    }

    return this.#searchResults?.findIndex(result => {
      return result.provider === target.provider && result.index === target.index;
    }) ??
        -1;
  }

  /**
   * Returns the indexes of the elements that matched the most recent
   * query. Elements are indexed by the data provider and correspond
   * to their position in the data provider entry data array.
   * Public only for tests.
   */
  getSearchResults(): PerfUI.FlameChart.DataProviderSearchResult[]|undefined {
    return this.#searchResults;
  }

  onSearchCanceled(): void {
    if (typeof this.#selectedSearchResult !== 'undefined') {
      this.#delegate?.select(null);
    }
    this.#searchResults = undefined;
    this.#selectedSearchResult = undefined;
    this.#searchRegex = undefined;
    this.mainFlameChart.showPopoverForSearchResult(null);
    this.networkFlameChart.showPopoverForSearchResult(null);
    this.#updateFlameChartDimmerWithEvents(this.#searchDimmer, null);
  }

  performSearch(searchConfig: UI.SearchableView.SearchConfig, shouldJump: boolean, jumpBackwards?: boolean): void {
    this.#searchRegex = searchConfig.toSearchRegex().regex;
    this.#updateSearchResults(shouldJump, jumpBackwards);
  }

  togglePopover({event, show}: {event: Trace.Types.Events.Event, show: boolean}): void {
    const entryIndex = this.mainDataProvider.indexForEvent(event);
    if (show && entryIndex) {
      this.mainFlameChart.setSelectedEntry(entryIndex);
      this.mainFlameChart.showPopoverForSearchResult(entryIndex);
    } else {
      this.mainFlameChart.hideHighlight();
    }
  }

  overlays(): Overlays.Overlays.Overlays {
    return this.#overlays;
  }

  selectDetailsViewTab(tabName: Tab, node: Trace.Extras.TraceTree.Node|null): void {
    this.#viewOutput.selectDetailsTab?.(tabName, node);
  }
}

export class Selection {
  timelineSelection: TimelineSelection;
  entryIndex: number;
  constructor(selection: TimelineSelection, entryIndex: number) {
    this.timelineSelection = selection;
    this.entryIndex = entryIndex;
  }
}

export const FlameChartStyle = {
  textColor: '#333',
};

export class TimelineFlameChartMarker implements PerfUI.FlameChart.FlameChartMarker {
  readonly #startTime: number;
  readonly #startOffset: number;
  #style: TimelineMarkerStyle;
  constructor(startTime: number, startOffset: number, style: TimelineMarkerStyle) {
    this.#startTime = startTime;
    this.#startOffset = startOffset;
    this.#style = style;
  }

  startTime(): number {
    return this.#startTime;
  }

  color(): string {
    return this.#style.color;
  }

  title(): string|null {
    if (this.#style.lowPriority) {
      return null;
    }
    const startTime = i18n.TimeUtilities.millisToString(this.#startOffset);
    return i18nString(UIStrings.sAtS, {PH1: this.#style.title, PH2: startTime});
  }

  draw(context: CanvasRenderingContext2D, x: number, _height: number, pixelsPerMillisecond: number): void {
    const lowPriorityVisibilityThresholdInPixelsPerMs = 4;

    if (this.#style.lowPriority && pixelsPerMillisecond < lowPriorityVisibilityThresholdInPixelsPerMs) {
      return;
    }

    if (!this.#style.tall) {
      return;
    }

    context.save();

    context.strokeStyle = this.#style.color;
    context.lineWidth = this.#style.lineWidth;
    context.translate(this.#style.lineWidth < 1 || (this.#style.lineWidth & 1) ? 0.5 : 0, 0.5);
    context.beginPath();
    context.moveTo(x, 0);
    context.setLineDash(this.#style.dashStyle);
    context.lineTo(x, context.canvas.height);
    context.stroke();

    context.restore();
  }
}

export const enum ColorBy {
  URL = 'URL',
}

/**
 * Find the Group that contains the provided level, or `null` if no group is
 * found.
 */
export function groupForLevel(groups: PerfUI.FlameChart.Group[], level: number): PerfUI.FlameChart.Group|null {
  const groupForLevel = groups.find((group, groupIndex) => {
    const nextGroup = groups.at(groupIndex + 1);
    const groupEndLevel = nextGroup ? nextGroup.startLevel - 1 : Infinity;

    return group.startLevel <= level && groupEndLevel >= level;
  });
  return groupForLevel ?? null;
}

export const enum Events {
  ENTRY_LABEL_ANNOTATION_CLICKED = 'EntryLabelAnnotationClicked',
  MAIN_ENTRY_HOVERED = 'MainEntryHovered',
  TIME_RANGE_MOUSE_OVER = 'TimeRangeMouseOver',
  TIME_RANGE_MOUSE_OUT = 'TimeRangeMouseOut',
}
export interface EventTypes {
  [Events.ENTRY_LABEL_ANNOTATION_CLICKED]: {
    entry: Trace.Types.Events.Event,
  };
  [Events.MAIN_ENTRY_HOVERED]: number;
  [Events.TIME_RANGE_MOUSE_OVER]: Trace.Types.Overlays.TimeRangeLabel;
  [Events.TIME_RANGE_MOUSE_OUT]: void;
}

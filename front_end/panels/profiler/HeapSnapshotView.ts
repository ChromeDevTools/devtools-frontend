// Copyright 2011 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

/* eslint-disable @devtools/no-imperative-dom-api */
import '../../ui/legacy/components/perf_ui/perf_ui.js';

import * as Common from '../../core/common/common.js';
import * as Host from '../../core/host/host.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import type * as Protocol from '../../generated/protocol.js';
import * as Bindings from '../../models/bindings/bindings.js';
import * as HeapSnapshotModel from '../../models/heap_snapshot/heap_snapshot.js';
import * as Workspace from '../../models/workspace/workspace.js';
import * as DataGrid from '../../ui/legacy/components/data_grid/data_grid.js';
import * as ObjectUI from '../../ui/legacy/components/object_ui/object_ui.js';
import objectValueStyles from '../../ui/legacy/components/object_ui/objectValue.css.js';
import type * as PerfUI from '../../ui/legacy/components/perf_ui/perf_ui.js';
import * as SettingsUI from '../../ui/legacy/components/settings_ui/settings_ui.js';
import * as Components from '../../ui/legacy/components/utils/utils.js';
import * as UI from '../../ui/legacy/legacy.js';
import * as Lit from '../../ui/lit/lit.js';
import * as VisualLogging from '../../ui/visual_logging/visual_logging.js';

import heapProfilerStyles from './heapProfiler.css.js';
import {
  AllocationDataGrid,
  HeapSnapshotConstructorsDataGrid,
  HeapSnapshotContainmentDataGrid,
  HeapSnapshotDiffDataGrid,
  HeapSnapshotRetainmentDataGrid,
  type HeapSnapshotSortableDataGrid,
  HeapSnapshotSortableDataGridEvents,
} from './HeapSnapshotDataGrids.js';
import {
  type AllocationGridNode,
  HeapSnapshotGenericObjectNode,
  type HeapSnapshotGridNode,
} from './HeapSnapshotGridNodes.js';
import {HeapTimelineOverview, type IdsRangeChangedEvent, Samples} from './HeapTimelineOverview.js';
import * as ModuleUIStrings from './ModuleUIStrings.js';
import {
  type DataDisplayDelegate,
  Events as ProfileHeaderEvents,
  ProfileEvents as ProfileTypeEvents,
  ProfileHeader,
  ProfileType,
} from './ProfileHeader.js';
import profilesPanelStyles from './profilesPanel.css.js';
import type {ProfileTypeRegistry} from './ProfileTypeRegistry.js';

const {Directives: {live}, html, nothing, render} = Lit;
const {widget} = UI.Widget;

const UIStrings = {
  /**
   * @description Text to find an item.
   */
  find: 'Find',
  /**
   * @description Perspective dropdown option to view the heap by object containment hierarchy.
   */
  containment: 'Containment',
  /**
   * @description Pane title showing objects holding references to the selected object.
   */
  retainers: 'Retainers',
  /**
   * @description Tab title for the allocation stack trace view in heap snapshots.
   */
  allocationStack: 'Allocation stack',
  /**
   * @description Screen reader label for a select box that chooses the perspective in the Memory panel when viewing a heap snapshot.
   */
  perspective: 'Perspective',
  /**
   * @description Screen reader label for a select box that chooses the snapshot to use as a base in the Memory panel when viewing a heap snapshot.
   */
  baseSnapshot: 'Base snapshot',
  /**
   * @description Text to filter result items.
   */
  filter: 'Filter',
  /**
   * @description Placeholder text in the filter bar to filter by JavaScript class names for a heap.
   */
  filterByClass: 'Filter by class',
  /**
   * @description Label on the heap statistics pie chart representing V8 compiled code.
   */
  code: 'Code',
  /**
   * @description Label on the heap statistics pie chart representing JavaScript strings.
   */
  strings: 'Strings',
  /**
   * @description Label on the heap statistics pie chart representing JavaScript arrays.
   */
  jsArrays: 'JS arrays',
  /**
   * @description Label on the heap statistics pie chart representing JavaScript typed arrays.
   */
  typedArrays: 'Typed arrays',
  /**
   * @description Label on the heap statistics pie chart representing V8 system objects.
   */
  systemObjects: 'System objects',
  /**
   * @description Label on the heap statistics pie chart representing other JavaScript objects.
   */
  otherJSObjects: 'Other JS objects',
  /**
   * @description Label on the heap statistics pie chart representing non-JavaScript objects (such as HTML and CSS).
   */
  otherNonJSObjects: 'Other non-JS objects (such as HTML and CSS)',
  /**
   * @description Filter dropdown option in the summary view to show all objects without filtering.
   */
  allObjects: 'All objects',
  /**
   * @description Filter dropdown option to show objects allocated before a previous heap snapshot.
   * @example {Profile 2} PH1
   */
  objectsAllocatedBeforeS: 'Objects allocated before {PH1}',
  /**
   * @description Filter dropdown option to show objects allocated between two specific heap snapshots.
   * @example {Profile 1} PH1
   * @example {Profile 2} PH2
   */
  objectsAllocatedBetweenSAndS: 'Objects allocated between {PH1} and {PH2}',
  /**
   * @description An option which will filter the heap snapshot to show only
   * strings which exactly match at least one other string.
   */
  duplicatedStrings: 'Duplicated strings',
  /**
   * @description An option which will filter the heap snapshot to show only
   * detached DOM nodes and other objects kept alive by detached DOM nodes.
   */
  objectsRetainedByDetachedDomNodes: 'Objects retained by detached DOM nodes',
  /**
   * @description An option which will filter the heap snapshot to show only
   * objects kept alive by contexts.
   */
  objectsRetainedByContexts: 'Objects retained by contexts',
  /**
   * @description An option which will filter the heap snapshot to show only
   * objects kept alive by the DevTools console.
   */
  objectsRetainedByConsole: 'Objects retained by DevTools Console',
  /**
   * @description An option which will filter the heap snapshot to show only
   * objects retained by event handlers.
   */
  objectsRetainedByEventHandlers: 'Objects retained by event handlers',
  /**
   * @description An option which will filter the heap snapshot to show only
   * objects attributed to a specific native context (roughly, a JavaScript
   * realm such as a frame). PH1 is a name identifying the context
   * (often a URL) which may be empty, PH2 is the id of the native context
   * object, and PH3 is the context's attributed size.
   * @example {https://example.com/ } PH1
   * @example {1234} PH2
   * @example {1.2 MB} PH3
   */
  objectsAttributedToNativeContextS: 'Native context {PH1}@{PH2} ({PH3})',
  /**
   * @description An option which will filter the heap snapshot to show only
   * objects which are shared between multiple native contexts (roughly,
   * JavaScript realms such as frames). PH1 is their total size.
   * @example {1.2 MB} PH1
   */
  objectsSharedBetweenNativeContextsS: 'Objects shared between native contexts ({PH1})',
  /**
   * @description An option which will filter the heap snapshot to show only
   * objects which could not be attributed to any single native context
   * (roughly, a JavaScript realm such as a frame). PH1 is their
   * total size.
   * @example {1.2 MB} PH1
   */
  objectsNotAttributedToNativeContextS: 'Objects not attributed to a native context ({PH1})',
  /**
   * @description Perspective dropdown option to view heap snapshot objects grouped by constructor.
   */
  summary: 'Summary',
  /**
   * @description Perspective dropdown option to compare differences between two heap snapshots.
   */
  comparison: 'Comparison',
  /**
   * @description Perspective dropdown option to view memory allocations by function.
   */
  allocation: 'Allocation',
  /**
   * @description Label for memory objects that are currently alive in the heap.
   */
  liveObjects: 'Live objects',
  /**
   * @description Perspective dropdown option to view heap memory breakdown charts.
   */
  statistics: 'Statistics',
  /**
   * @description Name for the heap snapshot profiling type in the Memory panel.
   */
  heapSnapshot: 'Heap snapshot',
  /**
   * @description Button text to capture a new heap snapshot.
   */
  takeHeapSnapshot: 'Take heap snapshot',
  /**
   * @description Header for the list of captured heap snapshot profiles.
   */
  heapSnapshots: 'Heap snapshots',
  /**
   * @description Description for the heap snapshot profiling type option in the Memory panel.
   */
  heapSnapshotProfilesShowMemory: 'See the memory distribution of JavaScript objects and related DOM nodes',
  /**
   * @description Progress update that the profiler is capturing a snapshot of the heap.
   */
  snapshotting: 'Snapshotting…',
  /**
   * @description Default title for a captured heap snapshot profile.
   * @example {1} PH1
   */
  snapshotD: 'Snapshot {PH1}',
  /**
   * @description Text for a percentage value.
   * @example {13.0} PH1
   */
  percentagePlaceholder: '{PH1}%',
  /**
   * @description Name for the allocation timeline profiling option in the Memory panel.
   */
  allocationInstrumentationOn: 'Allocations on timeline',
  /**
   * @description Button text to stop recording an allocation timeline or heap profile.
   */
  stopRecordingHeapProfile: 'Stop recording heap profile',
  /**
   * @description Button text to start recording an allocation timeline or heap profile.
   */
  startRecordingHeapProfile: 'Start recording heap profile',
  /**
   * @description Checkbox label to enable recording stack traces for memory allocations.
   * A stack trace is a list of functions that were called.
   * This option turns on recording of a stack trace at each allocation.
   * The recording itself is a somewhat expensive operation, so turning this option on, the website's performance may be affected negatively (e.g. everything becomes slower).
   */
  recordAllocationStacksExtra: 'Allocation stack traces (more overhead)',
  /**
   * @description Status message displayed while recording a memory profile.
   */
  recording: 'Recording…',
  /**
   * @description Header for the list of captured allocation timeline profiles.
   */
  allocationTimelines: 'Allocation timelines',
  /**
   * @description Description for the 'Allocation timeline' tool in the Memory panel.
   */
  AllocationTimelinesShowInstrumented:
      'Record memory allocations over time and isolate memory leaks by selecting intervals with allocations that are still alive',
  /**
   * @description Text when something is loading.
   */
  loading: 'Loading…',
  /**
   * @description Status message showing progress percentage while saving a heap snapshot file.
   * @example {30} PH1
   */
  savingD: 'Saving… {PH1}%',
  /**
   * @description Title for the heap memory usage chart in allocation timeline overview.
   */
  heapMemoryUsage: 'Heap memory usage',
  /**
   * @description Text of a DOM element in heap snapshot view of a profiler tool.
   */
  stackWasNotRecordedForThisObject:
      'Stack wasn’t recorded for this object because it had been allocated before this profile recording started',
  /**
   * @description Button label in the Retainers view to restore all ignored retainers.
   * This text is on a button to undo all previous "Ignore this retainer" actions.
   */
  restoreIgnoredRetainers: 'Restore ignored retainers',
  /**
   * @description Text in heap snapshot view showing summary stats (count of objects and total shallow size) for the selected filter.
   * @example {1,000} PH1
   * @example {1.5 MB} PH2
   */
  filterSummarySObjectsS: '{PH1} objects ({PH2})',
} as const;
const str_ = i18n.i18n.registerUIStrings('panels/profiler/HeapSnapshotView.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);

// The way this is handled is to workaround the strings inside the heap_snapshot_worker
// If strings are removed from inside the worker strings can be declared in this module
// as any other.
// eslint-disable-next-line @typescript-eslint/naming-convention
const moduleUIstr_ = i18n.i18n.registerUIStrings('panels/profiler/ModuleUIStrings.ts', ModuleUIStrings.UIStrings);
const moduleI18nString = i18n.i18n.getLocalizedString.bind(undefined, moduleUIstr_);

interface NamedFilter {
  uiName: string;
  filterName: string;
}

interface FilterOption {
  uiName: string;
  profileIndex: number;
  filterName?: string;
  disabled?: boolean;
}

export const enum PerspectiveType {
  SUMMARY = 'Summary',
  COMPARISON = 'Comparison',
  CONTAINMENT = 'Containment',
  ALLOCATION = 'Allocation',
  STATISTICS = 'Statistics',
}

export interface ViewInput {
  heapProfilerModel: SDK.HeapProfilerModel.HeapProfilerModel|null;
  dataDisplayDelegate: DataDisplayDelegate;
  searchProvider: UI.SearchableView.Searchable;
  searchTarget: UI.SearchableView.SearchTarget;
  isHeapTimeline: boolean;
  hasAllocationStacks: boolean;
  perspectiveType: PerspectiveType;
  overviewSamples: Samples;
  overviewRunning: boolean;
  allocationStackFrames: HeapSnapshotModel.HeapSnapshotModel.AllocationStackFrame[]|null|undefined;
  statisticsTotal: number;
  statisticsRecords: PerfUI.PieChart.Slice[];
  onSelectNode: (node: DataGrid.DataGrid.DataGridNode<HeapSnapshotGridNode>) => void;
  onSelectAllocationNode: (node: DataGrid.DataGrid.DataGridNode<HeapSnapshotGridNode>) => void;
  onInspectedObjectChanged: (node: DataGrid.DataGrid.DataGridNode<HeapSnapshotGridNode>) => void;
  onAggregatesReceived: (aggregates: {count: number, size: number}) => void;
  onIdsRangeChanged: (range: IdsRangeChangedEvent) => void;
  onScroll: () => void;
}

export interface ViewOutput {
  connectToolbarControls?: (nameFilter: UI.Toolbar.ToolbarInput,
                            resetRetainersButton: UI.Toolbar.ToolbarButton) => void;
  resetRetainers?: () => Promise<void>;
  hasSnapshot?: (perspectiveType: PerspectiveType) => boolean;
  setDataSource?: (perspectiveType: PerspectiveType,
                   snapshotProxy: HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProxy) => Promise<void>;
  setBaseDataSource?: (baseSnapshotProxy: HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProxy) => void;
  setConstructorSelectionRange?: (minId: number, maxId: number) => void;
  applyConstructorFilter?: (profiles: HeapProfileHeader[], profileIndex: number, filterName: string|undefined) => void;
  setAllocationNodeId?: (allocationNodeId: number) => void;
  activateAllocationPerspective?: () => void;
  setRetainersDataSource?: (dataSource: {
    snapshot: HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProxy,
    snapshotNodeIndex: number,
    snapshotNodeId: number|undefined,
  }|null) => Promise<void>;
  waitForContentShown?: (perspectiveType: PerspectiveType) => Promise<void>;
  refreshVisibleData?: (perspectiveType: PerspectiveType) => void;
  updateWidths?: (perspectiveType: PerspectiveType) => void;
  getNodeFilter?: (perspectiveType: PerspectiveType) => HeapSnapshotModel.HeapSnapshotModel.NodeFilter | undefined;
  revealObjectById?: (perspectiveType: PerspectiveType, snapshotObjectId: string) => Promise<HeapSnapshotGridNode|null>;
  gridNodeFromRow?: (row: Node) => HeapSnapshotGridNode | null;
}

export type View = (input: ViewInput, output: ViewOutput, target: HTMLElement) => void;

interface GridsState {
  containmentDataGrid: HeapSnapshotContainmentDataGrid;
  containmentWidget: DataGrid.DataGrid.DataGridWidget<HeapSnapshotGridNode>;
  constructorsDataGrid: HeapSnapshotConstructorsDataGrid;
  constructorsWidget: DataGrid.DataGrid.DataGridWidget<HeapSnapshotGridNode>;
  diffDataGrid: HeapSnapshotDiffDataGrid;
  diffWidget: DataGrid.DataGrid.DataGridWidget<HeapSnapshotGridNode>;
  allocationDataGrid: AllocationDataGrid|null;
  allocationWidget: DataGrid.DataGrid.DataGridWidget<HeapSnapshotGridNode>|null;
  retainmentDataGrid: HeapSnapshotRetainmentDataGrid;
  retainmentWidget: DataGrid.DataGrid.DataGridWidget<HeapSnapshotGridNode>;
  onSelectNode: ViewInput['onSelectNode'];
  onSelectAllocationNode: ViewInput['onSelectAllocationNode'];
  onInspectedObjectChanged: ViewInput['onInspectedObjectChanged'];
  onAggregatesReceived: ViewInput['onAggregatesReceived'];
}

const gridsByTarget = new WeakMap<HTMLElement, GridsState>();

function masterGridForPerspective(state: GridsState, perspectiveType: PerspectiveType): HeapSnapshotSortableDataGrid|
    null {
  switch (perspectiveType) {
    case PerspectiveType.SUMMARY:
      return state.constructorsDataGrid;
    case PerspectiveType.COMPARISON:
      return state.diffDataGrid;
    case PerspectiveType.CONTAINMENT:
      return state.containmentDataGrid;
    case PerspectiveType.ALLOCATION:
      return state.allocationDataGrid;
    case PerspectiveType.STATISTICS:
      return null;
  }
}

export const DEFAULT_VIEW: View = (input, output, target) => {
  let state = gridsByTarget.get(target);
  if (!state) {
    const containmentDataGrid = new HeapSnapshotContainmentDataGrid(
        input.heapProfilerModel, input.dataDisplayDelegate, /* displayName */ i18nString(UIStrings.containment));
    const containmentWidget = containmentDataGrid.asWidget();
    containmentWidget.setMinimumSize(50, 25);

    const constructorsDataGrid =
        new HeapSnapshotConstructorsDataGrid(input.heapProfilerModel, input.dataDisplayDelegate);
    const constructorsWidget = constructorsDataGrid.asWidget();
    constructorsWidget.setMinimumSize(50, 25);

    const diffDataGrid = new HeapSnapshotDiffDataGrid(input.heapProfilerModel, input.dataDisplayDelegate);
    const diffWidget = diffDataGrid.asWidget();
    diffWidget.setMinimumSize(50, 25);

    const retainmentDataGrid = new HeapSnapshotRetainmentDataGrid(input.heapProfilerModel, input.dataDisplayDelegate);
    retainmentDataGrid.reset();
    const retainmentWidget = retainmentDataGrid.asWidget();
    retainmentWidget.setMinimumSize(50, 21);

    const newState: GridsState = {
      containmentDataGrid,
      containmentWidget,
      constructorsDataGrid,
      constructorsWidget,
      diffDataGrid,
      diffWidget,
      allocationDataGrid: null,
      allocationWidget: null,
      retainmentDataGrid,
      retainmentWidget,
      onSelectNode: input.onSelectNode,
      onSelectAllocationNode: input.onSelectAllocationNode,
      onInspectedObjectChanged: input.onInspectedObjectChanged,
      onAggregatesReceived: input.onAggregatesReceived,
    };
    containmentDataGrid.addEventListener(DataGrid.DataGrid.Events.SELECTED_NODE,
                                         event => newState.onSelectNode(event.data));
    constructorsDataGrid.addEventListener(DataGrid.DataGrid.Events.SELECTED_NODE,
                                          event => newState.onSelectNode(event.data));
    constructorsDataGrid.addEventListener(HeapSnapshotSortableDataGridEvents.AggregatesReceived,
                                          event => newState.onAggregatesReceived(event.data));
    diffDataGrid.addEventListener(DataGrid.DataGrid.Events.SELECTED_NODE, event => newState.onSelectNode(event.data));
    retainmentDataGrid.addEventListener(DataGrid.DataGrid.Events.SELECTED_NODE,
                                        event => newState.onInspectedObjectChanged(event.data));
    gridsByTarget.set(target, newState);
    state = newState;
  } else {
    state.onSelectNode = input.onSelectNode;
    state.onSelectAllocationNode = input.onSelectAllocationNode;
    state.onInspectedObjectChanged = input.onInspectedObjectChanged;
    state.onAggregatesReceived = input.onAggregatesReceived;
  }

  const currentState = state;
  if (input.isHeapTimeline && input.hasAllocationStacks && !currentState.allocationDataGrid) {
    currentState.allocationDataGrid = new AllocationDataGrid(input.heapProfilerModel, input.dataDisplayDelegate);
    currentState.allocationDataGrid.addEventListener(DataGrid.DataGrid.Events.SELECTED_NODE,
                                                     event => currentState.onSelectAllocationNode(event.data));
    currentState.allocationWidget = currentState.allocationDataGrid.asWidget();
    currentState.allocationWidget.setMinimumSize(50, 25);
  }

  output.connectToolbarControls = (nameFilter, resetRetainersButton) => {
    for (const [grid, gridWidget] of [[currentState.constructorsDataGrid, currentState.constructorsWidget],
                                      [currentState.diffDataGrid, currentState.diffWidget],
    ] as const) {
      if (grid.nameFilter !== nameFilter) {
        if (grid.nameFilter && gridWidget.isShowing()) {
          grid.nameFilter.removeEventListener(UI.Toolbar.ToolbarInput.Event.TEXT_CHANGED, grid.onNameFilterChanged,
                                              grid);
        }
        grid.setNameFilter(nameFilter);
        if (gridWidget.isShowing()) {
          nameFilter.addEventListener(UI.Toolbar.ToolbarInput.Event.TEXT_CHANGED, grid.onNameFilterChanged, grid);
          grid.updateVisibleNodes(true);
        }
      }
    }
    if (currentState.retainmentDataGrid.resetRetainersButton !== resetRetainersButton) {
      currentState.retainmentDataGrid.resetRetainersButton = resetRetainersButton;
      currentState.retainmentDataGrid.updateResetButtonVisibility();
    }
  };
  output.resetRetainers = async () => {
    await currentState.retainmentDataGrid.snapshot?.unignoreAllNodesInRetainersView();
    await currentState.retainmentDataGrid.dataSourceChanged();
  };
  output.hasSnapshot = perspectiveType => Boolean(masterGridForPerspective(currentState, perspectiveType)?.snapshot);
  output.setDataSource = (perspectiveType, snapshotProxy) => {
    const grid = masterGridForPerspective(currentState, perspectiveType);
    if (grid && grid.snapshot !== snapshotProxy) {
      return grid.setDataSource(snapshotProxy, 0);
    }
    return Promise.resolve();
  };
  output.setBaseDataSource = baseSnapshotProxy => {
    if (currentState.diffDataGrid.snapshot && currentState.diffDataGrid.baseSnapshot !== baseSnapshotProxy) {
      currentState.diffDataGrid.setBaseDataSource(baseSnapshotProxy);
    }
  };
  output.setConstructorSelectionRange = (minId, maxId) => {
    if (currentState.constructorsDataGrid.snapshot) {
      currentState.constructorsDataGrid.setSelectionRange(minId, maxId);
    }
  };
  output.applyConstructorFilter = (profiles, profileIndex, filterName) => {
    currentState.constructorsDataGrid.filterSelectIndexChanged(profiles, profileIndex, filterName);
  };
  output.setAllocationNodeId = allocationNodeId => {
    currentState.constructorsDataGrid.setAllocationNodeId(allocationNodeId);
  };
  output.activateAllocationPerspective = () => {
    currentState.constructorsDataGrid.clear();
    const selectedNode = currentState.allocationDataGrid?.selectedNode as AllocationGridNode | null | undefined;
    if (selectedNode) {
      currentState.constructorsDataGrid.setAllocationNodeId(selectedNode.allocationNodeId());
    }
  };
  output.setRetainersDataSource = async dataSource => {
    if (dataSource) {
      await currentState.retainmentDataGrid.setDataSource(dataSource.snapshot, dataSource.snapshotNodeIndex,
                                                          dataSource.snapshotNodeId);
    } else {
      currentState.retainmentDataGrid.reset();
    }
  };
  output.waitForContentShown = perspectiveType => {
    const grid = masterGridForPerspective(currentState, perspectiveType);
    return grid ? grid.once(HeapSnapshotSortableDataGridEvents.ContentShown).then(() => {}) : Promise.resolve();
  };
  output.refreshVisibleData = perspectiveType => {
    const grid = masterGridForPerspective(currentState, perspectiveType);
    if (!grid) {
      return;
    }
    let child: DataGrid.DataGrid.DataGridNode<HeapSnapshotGridNode>|null = grid.rootNode().children[0];
    while (child) {
      child.refresh();
      child = child.traverseNextNode(false, null, true);
    }
  };
  output.updateWidths = perspectiveType => {
    masterGridForPerspective(currentState, perspectiveType)?.updateWidths();
  };
  output.getNodeFilter = perspectiveType => masterGridForPerspective(currentState, perspectiveType)?.nodeFilter();
  output.revealObjectById = (perspectiveType, snapshotObjectId) => {
    const grid = masterGridForPerspective(currentState, perspectiveType);
    return grid ? grid.revealObjectByHeapSnapshotId(snapshotObjectId) : Promise.resolve(null);
  };
  output.gridNodeFromRow = row => {
    const node = currentState.containmentDataGrid.dataGridNodeFromNode(row) ||
        currentState.constructorsDataGrid.dataGridNodeFromNode(row) ||
        currentState.diffDataGrid.dataGridNodeFromNode(row) ||
        currentState.allocationDataGrid?.dataGridNodeFromNode(row) ||
        currentState.retainmentDataGrid.dataGridNodeFromNode(row);
    return (node as HeapSnapshotGridNode | null) ?? null;
  };

  const mainWidget = input.perspectiveType === PerspectiveType.STATISTICS ?
      null :
      (input.perspectiveType === PerspectiveType.COMPARISON ?
           currentState.diffWidget :
           (input.perspectiveType === PerspectiveType.CONTAINMENT ? currentState.containmentWidget :
                                                                    currentState.constructorsWidget));

  // clang-format off
  const constructorsLog = mainWidget === currentState.constructorsWidget ?
      VisualLogging.pane('heap-snapshot.constructors-view').track({resize: true}) : nothing;
  const sidebarContent = input.isHeapTimeline && input.hasAllocationStacks ? html`
    <devtools-tabbed-pane id="heap-snapshot-details-resizer" slot="sidebar">
      <devtools-widget id="retainers" label=${i18nString(UIStrings.retainers)}
          class="vbox flex-auto retaining-paths-view"
          jslog=${VisualLogging.pane('heap-snapshot.retaining-paths-view').track({resize: true})}
          ${widget(UI.Widget.VBox)}>
        <style>@scope to (devtools-widget > *) { ${objectValueStyles} }</style>
        <style>${profilesPanelStyles}</style>
        <style>${heapProfilerStyles}</style>
        <div ${widget(UI.Widget.WrapperWidget, {widget: currentState.retainmentWidget})}></div>
      </devtools-widget>
      <devtools-widget id="allocation-stack" label=${i18nString(UIStrings.allocationStack)}
          ${widget(HeapAllocationStackView, {
            heapProfilerModel: input.heapProfilerModel,
            frames: input.allocationStackFrames,
          })}></devtools-widget>
    </devtools-tabbed-pane>` : html`
    <div slot="sidebar" class="vbox flex-auto" ${widget(UI.Widget.VBox)}>
      <div id="heap-snapshot-details-resizer" class="heap-snapshot-view-resizer">
        <div class="title"><span>${i18nString(UIStrings.retainers)}</span></div>
      </div>
      <div class="vbox flex-auto retaining-paths-view"
          jslog=${VisualLogging.pane('heap-snapshot.retaining-paths-view').track({resize: true})}
          ${widget(UI.Widget.VBox)}>
        <div ${widget(UI.Widget.WrapperWidget, {widget: currentState.retainmentWidget})}></div>
      </div>
    </div>`;
  const mainSplitView = html`
    <devtools-split-view direction="row" sidebar-position="second" name="heap-snapshot-split-view-state"
        sidebar-initial-size="200" resizer="heap-snapshot-details-resizer"
        ?hidden=${input.perspectiveType === PerspectiveType.STATISTICS}>
      <div slot="main" class="vbox flex-auto"
          jslog=${constructorsLog}
          ${widget(UI.Widget.VBox)}>
        <div ${widget(UI.Widget.WrapperWidget, {widget: mainWidget})}></div>
      </div>
      ${sidebarContent}
    </devtools-split-view>`;
  render(html`
    <style>@scope to (devtools-widget > *) { ${objectValueStyles} }</style>
    <style>${profilesPanelStyles}</style>
    <style>${heapProfilerStyles}</style>
    <div class="vbox flex-auto" @scroll=${{handleEvent: () => input.onScroll(), capture: true}}>
      <div class="vbox flex-auto"
          ${widget(UI.SearchableView.SearchableView, {
            searchProvider: input.searchProvider,
            searchTarget: input.searchTarget,
            placeholder: i18nString(UIStrings.find),
            searchAriaLabel: i18nString(UIStrings.find),
          })}>
        ${input.isHeapTimeline ? html`<devtools-widget ?hidden=${input.perspectiveType !== PerspectiveType.SUMMARY}
            @IdsRangeChanged=${(e: CustomEvent<IdsRangeChangedEvent>) => input.onIdsRangeChanged(e.detail)}
            ${widget(HeapTimelineOverview, {
              samples: input.overviewSamples,
              isRunning: input.overviewRunning,
            })}></devtools-widget>` : nothing}
        <devtools-widget ?hidden=${input.perspectiveType !== PerspectiveType.STATISTICS}
            ${widget(HeapSnapshotStatisticsView, {
              total: input.statisticsTotal,
              records: input.statisticsRecords,
            })}></devtools-widget>
        ${input.perspectiveType === PerspectiveType.ALLOCATION ? html`
          <devtools-split-view direction="row" sidebar-position="second"
              name="heap-snapshot-allocation-split-view-state" sidebar-initial-size="200"
              resizer="heap-snapshot-allocation-resizer">
            <div slot="main" class="vbox flex-auto" ${widget(UI.Widget.VBox)}>
              <div ${widget(UI.Widget.WrapperWidget, {widget: currentState.allocationWidget})}></div>
            </div>
            <div slot="sidebar" class="vbox flex-auto" ${widget(UI.Widget.VBox)}>
              <div id="heap-snapshot-allocation-resizer" class="heap-snapshot-view-resizer">
                <div class="title"><span>${i18nString(UIStrings.liveObjects)}</span></div>
              </div>
              ${mainSplitView}
            </div>
          </devtools-split-view>` : mainSplitView}
      </div>
    </div>`, target, {container: {classes: ['heap-snapshot-view']}});
  // clang-format on
};

export class HeapSnapshotView extends UI.View.SimpleView implements DataDisplayDelegate, UI.SearchableView.Searchable,
                                                                    UI.SearchableView.SearchTarget {
  readonly #view: View;
  readonly #viewOutput: ViewOutput = {};
  readonly #hasAllocationStacks: boolean;
  #searchableView: UI.SearchableView.SearchableView|null = null;
  #overviewSamples = new Samples();
  #overviewRunning = false;
  #overviewRange?: {minId: number, maxId: number};
  #filterTotals?: {count: number, size: number};
  #allocationStackFrames: HeapSnapshotModel.HeapSnapshotModel.AllocationStackFrame[]|null|undefined;
  #allocationStackRequestId = 0;
  #statisticsTotal = 0;
  #statisticsRecords: PerfUI.PieChart.Slice[] = [];
  searchResults: number[] = [];
  profile: HeapProfileHeader;
  readonly linkifier: Components.Linkifier.Linkifier;
  readonly parentDataDisplayDelegate: DataDisplayDelegate;
  readonly perspectives: Array<SummaryPerspective|ComparisonPerspective|ContainmentPerspective|AllocationPerspective|
                               StatisticsPerspective>;
  readonly comparisonPerspective: ComparisonPerspective;
  readonly perspectiveSelect: UI.Toolbar.ToolbarComboBox;
  baseSelect: UI.Toolbar.ToolbarComboBox;
  readonly filterSelect: UI.Toolbar.ToolbarComboBox;
  #filterOptions: FilterOption[] = [];
  #nativeContextFilters: NamedFilter[] = [];
  readonly classNameFilter: UI.Toolbar.ToolbarInput;
  readonly selectedSizeText: UI.Toolbar.ToolbarText;
  readonly resetRetainersButton: UI.Toolbar.ToolbarButton;
  readonly popoverHelper: UI.PopoverHelper.PopoverHelper;
  currentPerspectiveIndex: number;
  currentPerspective: SummaryPerspective|ComparisonPerspective|ContainmentPerspective|AllocationPerspective|
      StatisticsPerspective;
  readonly searchThrottler: Common.Throttler.Throttler;
  baseProfile!: HeapProfileHeader|null;
  currentSearchResultIndex = -1;
  currentSearch?: HeapSnapshotModel.HeapSnapshotModel.SearchConfig;
  #registry: ProfileTypeRegistry;
  // Profiles on which `updateControls` listens for title changes. Other
  // profiles can outlive this view, so `dispose()` removes the listeners.
  readonly #profilesWithTitleListener = new Set<ProfileHeader>();

  get currentQuery(): string|undefined {
    return this.currentSearch?.query;
  }
  set currentQuery(value: string) {
    if (this.currentSearch) {
      this.currentSearch.query = value;
    }
  }

  constructor(
      dataDisplayDelegate: DataDisplayDelegate,
      profile: HeapProfileHeader,
      registry: ProfileTypeRegistry,
      view: View = DEFAULT_VIEW,
  ) {
    super({
      title: i18nString(UIStrings.heapSnapshot),
      viewId: 'heap-snapshot',
    });

    this.#view = view;
    this.#registry = registry;
    this.profile = profile;
    this.linkifier = new Components.Linkifier.Linkifier();
    const profileType = profile.profileType();

    profileType.addEventListener(HeapSnapshotProfileTypeEvents.SNAPSHOT_RECEIVED, this.onReceiveSnapshot, this);
    profileType.addEventListener(ProfileTypeEvents.REMOVE_PROFILE_HEADER, this.onProfileHeaderRemoved, this);

    const isHeapTimeline = profileType.id === TrackingHeapSnapshotProfileType.TypeId;
    const hasAllocationStacks =
        isHeapTimeline && registry.trackingHeapSnapshotProfileType.recordAllocationStacksSetting().get();
    this.#hasAllocationStacks = hasAllocationStacks;

    this.parentDataDisplayDelegate = dataDisplayDelegate;

    this.popoverHelper = new UI.PopoverHelper.PopoverHelper(this.element, this.getPopoverRequest.bind(this),
                                                            'profiler.heap-snapshot-object');
    this.popoverHelper.setDisableOnClick(true);

    this.perspectives = [];
    this.comparisonPerspective = new ComparisonPerspective();
    this.perspectives.push(new SummaryPerspective());
    if (profile.profileType() !== this.#registry.trackingHeapSnapshotProfileType) {
      this.perspectives.push(this.comparisonPerspective);
    }
    this.perspectives.push(new ContainmentPerspective());
    if (isHeapTimeline && hasAllocationStacks) {
      this.perspectives.push(new AllocationPerspective());
    }
    this.perspectives.push(new StatisticsPerspective());

    this.currentPerspectiveIndex = 0;
    this.currentPerspective = this.perspectives[0];

    this.perspectiveSelect = new UI.Toolbar.ToolbarComboBox(
        this.onSelectedPerspectiveChanged.bind(this), i18nString(UIStrings.perspective), undefined,
        'profiler.heap-snapshot-perspective');
    this.updatePerspectiveOptions();

    this.baseSelect = new UI.Toolbar.ToolbarComboBox(
        this.changeBase.bind(this), i18nString(UIStrings.baseSnapshot), undefined, 'profiler.heap-snapshot-base');
    this.baseSelect.setVisible(false);
    this.updateBaseOptions();

    this.filterSelect = new UI.Toolbar.ToolbarComboBox(
        this.changeFilter.bind(this), i18nString(UIStrings.filter), undefined, 'profiler.heap-snapshot-filter');
    this.filterSelect.setVisible(false);
    this.updateFilterOptions();

    this.classNameFilter = new UI.Toolbar.ToolbarFilter(i18nString(UIStrings.filterByClass));
    this.classNameFilter.setVisible(false);

    this.selectedSizeText = new UI.Toolbar.ToolbarText();

    const restoreIgnoredRetainers = i18nString(UIStrings.restoreIgnoredRetainers);
    this.resetRetainersButton =
        new UI.Toolbar.ToolbarButton(restoreIgnoredRetainers, 'clear-list', restoreIgnoredRetainers);
    this.resetRetainersButton.setVisible(false);
    this.resetRetainersButton.addEventListener(UI.Toolbar.ToolbarButton.Events.CLICK, async () => {
      // The reset retainers button acts upon whichever snapshot is currently shown in the Retainers pane.
      await this.#viewOutput.resetRetainers?.();
    });

    this.performUpdate();
    if (isHeapTimeline) {
      this.createOverview();
    }

    this.currentPerspective.activate(this);

    void this.populate();
    this.searchThrottler = new Common.Throttler.Throttler(0);

    for (const existingProfile of this.profiles()) {
      existingProfile.addEventListener(ProfileHeaderEvents.PROFILE_TITLE_CHANGED, this.updateControls, this);
      this.#profilesWithTitleListener.add(existingProfile);
    }
  }

  override wasShown(): void {
    super.wasShown();
    this.requestUpdate();
  }

  override performUpdate(): void {
    const profileType = this.profile.profileType();
    const isHeapTimeline = profileType.id === TrackingHeapSnapshotProfileType.TypeId;
    const viewInput: ViewInput = {
      heapProfilerModel: this.profile.heapProfilerModel(),
      dataDisplayDelegate: this,
      searchProvider: this,
      searchTarget: this,
      isHeapTimeline,
      hasAllocationStacks: this.#hasAllocationStacks,
      perspectiveType: this.currentPerspective.type,
      overviewSamples: this.#overviewSamples,
      overviewRunning: this.#overviewRunning,
      allocationStackFrames: this.#allocationStackFrames,
      statisticsTotal: this.#statisticsTotal,
      statisticsRecords: this.#statisticsRecords,
      onSelectNode: this.selectionChanged.bind(this),
      onSelectAllocationNode: this.onSelectAllocationNode.bind(this),
      onInspectedObjectChanged: this.inspectedObjectChanged.bind(this),
      onAggregatesReceived: this.#onAggregatesReceived.bind(this),
      onIdsRangeChanged: event => this.onIdsRangeChanged(event),
      onScroll: this.popoverHelper.hidePopover.bind(this.popoverHelper),
    };
    this.#view(viewInput, this.#viewOutput, this.contentElement);
    this.#viewOutput.connectToolbarControls?.(this.classNameFilter, this.resetRetainersButton);
  }

  createOverview(): void {
    const profileType = this.profile.profileType();
    if (!this.profile.fromFile() && profileType.profileBeingRecorded() === this.profile) {
      (profileType as TrackingHeapSnapshotProfileType)
          .addEventListener(TrackingHeapSnapshotProfileTypeEvents.HEAP_STATS_UPDATE, this.onHeapStatsUpdate, this);
      (profileType as TrackingHeapSnapshotProfileType)
          .addEventListener(TrackingHeapSnapshotProfileTypeEvents.TRACKING_STOPPED, this.onStopTracking, this);
      this.#overviewRunning = true;
      this.requestUpdate();
    }
  }

  onStopTracking(): void {
    const profileType = this.profile.profileType() as TrackingHeapSnapshotProfileType;
    profileType.removeEventListener(
        TrackingHeapSnapshotProfileTypeEvents.HEAP_STATS_UPDATE, this.onHeapStatsUpdate, this);
    profileType.removeEventListener(TrackingHeapSnapshotProfileTypeEvents.TRACKING_STOPPED, this.onStopTracking, this);
    if (this.#overviewRunning) {
      this.#overviewRunning = false;
      this.requestUpdate();
    }
  }

  onHeapStatsUpdate({data: samples}: Common.EventTarget.EventTargetEvent<Samples>): void {
    this.#overviewSamples = Object.assign(new Samples(), samples);
    this.requestUpdate();
  }

  setSearchableView(view: UI.SearchableView.SearchResultsListener|null): void {
    this.#searchableView = view instanceof UI.SearchableView.SearchableView ? view : null;
  }

  searchableView(): UI.SearchableView.SearchableView|null {
    return this.#searchableView;
  }

  showProfile(profile: ProfileHeader|null): UI.Widget.Widget|null {
    return this.parentDataDisplayDelegate.showProfile(profile);
  }

  showObject(snapshotObjectId: string, perspectiveName: string): void {
    if (Number(snapshotObjectId) <= this.profile.maxJSObjectId) {
      void this.selectLiveObject(perspectiveName, snapshotObjectId);
    } else {
      this.parentDataDisplayDelegate.showObject(snapshotObjectId, perspectiveName);
    }
  }

  async linkifyObject(nodeIndex: number): Promise<Element|null> {
    const heapProfilerModel = this.profile.heapProfilerModel();
    // heapProfilerModel is null if snapshot was loaded from file
    if (!heapProfilerModel) {
      return null;
    }
    const location = await this.profile.getLocation(nodeIndex);
    if (!location) {
      return null;
    }
    const debuggerModel = heapProfilerModel.runtimeModel().debuggerModel();
    const rawLocation = debuggerModel.createRawLocationByScriptId(
        String(location.scriptId) as Protocol.Runtime.ScriptId, location.lineNumber, location.columnNumber);
    if (!rawLocation) {
      return null;
    }
    const script = rawLocation.script();
    const sourceURL = script?.sourceURL;
    return sourceURL && this.linkifier ? this.linkifier.linkifyRawLocation(rawLocation, sourceURL) : null;
  }

  async populate(): Promise<void> {
    const heapSnapshotProxy = await this.profile.loadPromise;

    void this.retrieveStatistics(heapSnapshotProxy);
    void this.updateNativeContextFilters(heapSnapshotProxy);
    if (this.currentPerspective.hasMasterGrid()) {
      void this.#viewOutput.setDataSource?.(this.currentPerspective.type, heapSnapshotProxy);
    }

    if (this.profile.profileType().id === TrackingHeapSnapshotProfileType.TypeId && this.profile.fromFile()) {
      const samples = await heapSnapshotProxy.getSamples();
      if (samples) {
        console.assert(Boolean(samples.timestamps.length));
        const profileSamples = new Samples();
        profileSamples.sizes = samples.sizes;
        profileSamples.ids = samples.lastAssignedIds;
        profileSamples.timestamps = samples.timestamps;
        profileSamples.max = samples.sizes;
        profileSamples.totalTime = Math.max(samples.timestamps[samples.timestamps.length - 1] || 0, 10000);
        this.#overviewSamples = profileSamples;
        this.requestUpdate();
      }
    }

    const list = this.profiles();
    const profileIndex = list.indexOf(this.profile);
    this.baseSelect.setSelectedIndex(Math.max(0, profileIndex - 1));
    this.applyOverviewSelectionRange();
  }

  async retrieveStatistics(heapSnapshotProxy: HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProxy):
      Promise<HeapSnapshotModel.HeapSnapshotModel.Statistics> {
    const statistics = await heapSnapshotProxy.getStatistics();
    const {v8heap, native} = statistics;
    const otherJSObjectsSize = v8heap.total - v8heap.code - v8heap.strings - v8heap.jsArrays - v8heap.system;

    const records = [
      {value: v8heap.code, color: 'var(--app-color-code)', title: i18nString(UIStrings.code)},
      {value: v8heap.strings, color: 'var(--app-color-strings)', title: i18nString(UIStrings.strings)},
      {value: v8heap.jsArrays, color: 'var(--app-color-js-arrays)', title: i18nString(UIStrings.jsArrays)},
      {value: native.typedArrays, color: 'var(--app-color-typed-arrays)', title: i18nString(UIStrings.typedArrays)},
      {value: v8heap.system, color: 'var(--app-color-system)', title: i18nString(UIStrings.systemObjects)},
      {
        value: otherJSObjectsSize,
        color: 'var(--app-color-other-js-objects)',
        title: i18nString(UIStrings.otherJSObjects),
      },
      {
        value: native.total - native.typedArrays,
        color: 'var(--app-color-other-non-js-objects)',
        title: i18nString(UIStrings.otherNonJSObjects),
      },
    ];
    this.#statisticsTotal = statistics.total;
    this.#statisticsRecords = records;
    this.requestUpdate();
    return statistics;
  }

  async updateNativeContextFilters(heapSnapshotProxy: HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProxy):
      Promise<void> {
    const sizes = await heapSnapshotProxy.getNativeContextSizes();
    const filters: NamedFilter[] = [];

    // List the individual native contexts first, sorted by attributed size
    // (largest first), then the shared and unattributed buckets.
    const nativeContexts = sizes.nativeContexts.toSorted((a, b) => b.attributedSize - a.attributedSize);
    for (const nativeContext of nativeContexts) {
      // Drop the "system / NativeContext" boilerplate (and any "Detached "
      // marker) so the label shows just the distinguishing part of the name
      // (e.g. the URL). The remaining name (if any) is followed by the native
      // context object id, e.g. "Native context https://example.com @1234".
      let name = nativeContext.nodeName;
      if (name.startsWith('Detached ')) {
        name = name.substring('Detached '.length);
      }
      if (name.startsWith('system / NativeContext / ')) {
        name = name.substring('system / NativeContext / '.length);
      } else if (name.startsWith('system / NativeContext')) {
        name = name.substring('system / NativeContext'.length);
      }
      filters.push({
        uiName: i18nString(UIStrings.objectsAttributedToNativeContextS, {
          PH1: name ? `${name} ` : '',
          PH2: nativeContext.nodeId,
          PH3: i18n.ByteUtilities.bytesToString(nativeContext.attributedSize),
        }),
        filterName: `nativeContext_${nativeContext.nodeIndex}`,
      });
    }
    filters.push({
      uiName: i18nString(UIStrings.objectsSharedBetweenNativeContextsS,
                         {PH1: i18n.ByteUtilities.bytesToString(sizes.sharedSize)}),
      filterName: 'sharedNativeContext',
    });
    filters.push({
      uiName: i18nString(UIStrings.objectsNotAttributedToNativeContextS,
                         {PH1: i18n.ByteUtilities.bytesToString(sizes.noAttributionSize)}),
      filterName: 'noNativeContext',
    });

    this.#nativeContextFilters = filters;
    this.updateFilterOptions();
  }

  onIdsRangeChanged({minId, maxId}: IdsRangeChangedEvent): void {
    this.#overviewRange = {minId, maxId};
    this.#viewOutput.setConstructorSelectionRange?.(minId, maxId);
  }

  applyOverviewSelectionRange(): void {
    if (this.#overviewRange) {
      this.#viewOutput.setConstructorSelectionRange?.(this.#overviewRange.minId, this.#overviewRange.maxId);
    }
  }

  updateFilterSummaryText(totals?: {count: number, size: number}): void {
    if (this.currentPerspective instanceof SummaryPerspective) {
      const resolvedTotals = totals ?? this.#filterTotals;
      if (resolvedTotals !== undefined) {
        this.selectedSizeText.setText(i18nString(UIStrings.filterSummarySObjectsS, {
          PH1: resolvedTotals.count.toLocaleString(),
          PH2: i18n.ByteUtilities.bytesToString(resolvedTotals.size),
        }));
      }
    }
  }

  #onAggregatesReceived(totals: {count: number, size: number}): void {
    this.#filterTotals = totals;
    this.updateFilterSummaryText(totals);
  }

  override async toolbarItems(): Promise<Lit.TemplateResult> {
    const result: UI.Toolbar.ToolbarItem[] = [this.perspectiveSelect, this.classNameFilter];
    if (this.profile.profileType() !== this.#registry.trackingHeapSnapshotProfileType) {
      result.push(this.baseSelect, this.filterSelect);
    }
    result.push(this.selectedSizeText);
    result.push(this.resetRetainersButton);
    return html`${result.map(item => item.element)}`;
  }

  override willHide(): void {
    super.willHide();
    this.currentSearchResultIndex = -1;
    this.popoverHelper.hidePopover();
  }

  supportsCaseSensitiveSearch(): boolean {
    return true;
  }

  supportsWholeWordSearch(): boolean {
    return false;
  }

  supportsRegexSearch(): boolean {
    return false;
  }

  onSearchCanceled(): void {
    this.currentSearchResultIndex = -1;
    this.searchResults = [];
  }

  selectRevealedNode(node: HeapSnapshotGridNode|null): void {
    if (node) {
      node.select();
    }
  }

  performSearch(searchConfig: UI.SearchableView.SearchConfig, shouldJump: boolean, jumpBackwards?: boolean): void {
    const nextQuery = new HeapSnapshotModel.HeapSnapshotModel.SearchConfig(
        searchConfig.query.trim(),
        searchConfig.caseSensitive,
        searchConfig.wholeWord,
        searchConfig.isRegex,
        shouldJump,
        jumpBackwards || false,
    );

    void this.searchThrottler.schedule(this.performSearchInternal.bind(this, nextQuery));
  }

  async performSearchInternal(nextQuery: HeapSnapshotModel.HeapSnapshotModel.SearchConfig): Promise<void> {
    // Call onSearchCanceled since it will reset everything we need before doing a new search.
    this.onSearchCanceled();

    if (!this.currentPerspective.supportsSearch()) {
      return;
    }

    this.currentSearch = nextQuery;
    const query = nextQuery.query.trim();

    if (!query) {
      return;
    }

    if (query.charAt(0) === '@') {
      const snapshotNodeId = parseInt(query.substring(1), 10);
      if (isNaN(snapshotNodeId)) {
        return;
      }
      if (!this.currentPerspective.hasMasterGrid()) {
        return;
      }
      const node =
          await this.#viewOutput.revealObjectById?.(this.currentPerspective.type, String(snapshotNodeId)) ?? null;
      this.selectRevealedNode(node);
      return;
    }

    if (!this.profile.snapshotProxy || !this.currentPerspective.hasMasterGrid()) {
      return;
    }

    const filter = this.#viewOutput.getNodeFilter?.(this.currentPerspective.type);
    this.searchResults = filter ? await this.profile.snapshotProxy.search(this.currentSearch, filter) : [];

    this.#searchableView?.updateSearchMatchesCount(this.searchResults.length);
    if (this.searchResults.length) {
      this.currentSearchResultIndex = nextQuery.jumpBackward ? this.searchResults.length - 1 : 0;
    }
    await this.jumpToSearchResult(this.currentSearchResultIndex);
  }

  jumpToNextSearchResult(): void {
    if (!this.searchResults.length) {
      return;
    }
    this.currentSearchResultIndex = (this.currentSearchResultIndex + 1) % this.searchResults.length;
    void this.searchThrottler.schedule(this.jumpToSearchResult.bind(this, this.currentSearchResultIndex));
  }

  jumpToPreviousSearchResult(): void {
    if (!this.searchResults.length) {
      return;
    }
    this.currentSearchResultIndex =
        (this.currentSearchResultIndex + this.searchResults.length - 1) % this.searchResults.length;
    void this.searchThrottler.schedule(this.jumpToSearchResult.bind(this, this.currentSearchResultIndex));
  }

  async jumpToSearchResult(searchResultIndex: number): Promise<void> {
    this.#searchableView?.updateCurrentMatchIndex(searchResultIndex);
    if (searchResultIndex === -1) {
      return;
    }
    if (!this.currentPerspective.hasMasterGrid()) {
      return;
    }
    const node = await this.#viewOutput.revealObjectById?.(this.currentPerspective.type,
                                                           String(this.searchResults[searchResultIndex])) ??
        null;
    this.selectRevealedNode(node);
  }

  refreshVisibleData(): void {
    this.#viewOutput.refreshVisibleData?.(this.currentPerspective.type);
  }

  changeBase(): void {
    if (this.baseProfile === this.profiles()[this.baseSelect.selectedIndex()]) {
      return;
    }
    const baseProfile = this.profiles()[this.baseSelect.selectedIndex()];
    this.baseProfile = baseProfile;
    // Change set base data source only if main data source is already set.
    if (this.#viewOutput.hasSnapshot?.(PerspectiveType.COMPARISON)) {
      void baseProfile.loadPromise.then(baseSnapshotProxy => {
        if (this.baseProfile === baseProfile) {
          this.#viewOutput.setBaseDataSource?.(baseSnapshotProxy);
        }
      });
    }

    if (!this.currentSearch || !this.searchResults) {
      return;
    }

    // The current search needs to be performed again. First negate out previous match
    // count by calling the search finished callback with a negative number of matches.
    // Then perform the search again with the same query and callback.
    this.performSearch(this.currentSearch, false);
  }

  static get alwaysAvailableFilters(): readonly NamedFilter[] {
    return [
      {uiName: i18nString(UIStrings.duplicatedStrings), filterName: 'duplicatedStrings'},
      {
        uiName: i18nString(UIStrings.objectsRetainedByDetachedDomNodes),
        filterName: 'objectsRetainedByDetachedDomNodes',
      },
      {uiName: i18nString(UIStrings.objectsRetainedByContexts), filterName: 'objectsRetainedByContexts'},
      {uiName: i18nString(UIStrings.objectsRetainedByConsole), filterName: 'objectsRetainedByConsole'},
      {uiName: i18nString(UIStrings.objectsRetainedByEventHandlers), filterName: 'objectsRetainedByEventHandlers'},
    ];
  }

  changeFilter(): void {
    const selectedOption = this.#filterOptions[this.filterSelect.selectedIndex()];
    const profileIndex = selectedOption?.profileIndex ?? -1;
    const filterName = selectedOption?.filterName;
    if (this.currentPerspective.type !== PerspectiveType.SUMMARY) {
      return;
    }
    this.#viewOutput.applyConstructorFilter?.(this.profiles(), profileIndex, filterName);

    if (!this.currentSearch || !this.searchResults) {
      return;
    }

    // The current search needs to be performed again. First negate out previous match
    // count by calling the search finished callback with a negative number of matches.
    // Then perform the search again with the same query and callback.
    this.performSearch(this.currentSearch, false);
  }

  profiles(): HeapProfileHeader[] {
    return this.profile.profileType().getProfiles();
  }

  selectionChanged(node: DataGrid.DataGrid.DataGridNode<HeapSnapshotGridNode>): void {
    const selectedNode = (node as HeapSnapshotGridNode);
    this.setSelectedNodeForDetailsView(selectedNode);
    this.inspectedObjectChanged(node);
  }

  onSelectAllocationNode(node: DataGrid.DataGrid.DataGridNode<HeapSnapshotGridNode>): void {
    const selectedNode = (node as AllocationGridNode);
    this.#viewOutput.setAllocationNodeId?.(selectedNode.allocationNodeId());
    this.setSelectedNodeForDetailsView(null);
  }

  activateAllocationPerspective(): void {
    this.#viewOutput.activateAllocationPerspective?.();
  }

  inspectedObjectChanged(selectedNode: DataGrid.DataGrid.DataGridNode<HeapSnapshotGridNode>): void {
    const heapProfilerModel = this.profile.heapProfilerModel();
    if (heapProfilerModel && selectedNode instanceof HeapSnapshotGenericObjectNode) {
      void heapProfilerModel.addInspectedHeapObject(
          String(selectedNode.snapshotNodeId) as Protocol.HeapProfiler.HeapSnapshotObjectId);
    }
  }

  setSelectedNodeForDetailsView(nodeItem: HeapSnapshotGridNode|null): void {
    const dataSource = nodeItem?.retainersDataSource() ?? null;
    const requestId = ++this.#allocationStackRequestId;
    this.#allocationStackFrames = undefined;
    this.requestUpdate();
    void this.#viewOutput.setRetainersDataSource?.(dataSource);
    if (dataSource && this.#hasAllocationStacks) {
      void dataSource.snapshot.allocationStack(dataSource.snapshotNodeIndex).then(frames => {
        if (requestId === this.#allocationStackRequestId) {
          this.#allocationStackFrames = frames;
          this.requestUpdate();
        }
      });
    }
  }

  async changePerspectiveAndWait(perspectiveTitle: string): Promise<void> {
    const perspectiveIndex = this.perspectives.findIndex(perspective => perspective.title() === perspectiveTitle);
    if (perspectiveIndex === -1 || this.currentPerspectiveIndex === perspectiveIndex) {
      return;
    }
    const perspective = this.perspectives[perspectiveIndex];
    if (!perspective.hasMasterGrid()) {
      return;
    }

    const promise = this.#viewOutput.waitForContentShown?.(perspective.type);

    const option = this.perspectiveSelect.options().find(option => option.value === String(perspectiveIndex));
    this.perspectiveSelect.select((option as Element));
    this.changePerspective(perspectiveIndex);
    await promise;
  }

  async updateDataSourceAndView(): Promise<void> {
    const perspective = this.currentPerspective;
    if (!perspective.hasMasterGrid() || this.#viewOutput.hasSnapshot?.(perspective.type)) {
      return;
    }

    const snapshotProxy = await this.profile.loadPromise;

    if (this.currentPerspective !== perspective) {
      return;
    }
    void this.#viewOutput.setDataSource?.(perspective.type, snapshotProxy);
    if (perspective.type !== PerspectiveType.COMPARISON) {
      return;
    }
    if (!this.baseProfile) {
      this.baseProfile = this.profiles()[this.baseSelect.selectedIndex()];
    }

    const baseSnapshotProxy = await this.baseProfile.loadPromise;

    this.#viewOutput.setBaseDataSource?.(baseSnapshotProxy);
  }

  onSelectedPerspectiveChanged(event: Event): void {
    this.changePerspective(Number((event.target as HTMLSelectElement).selectedOptions[0].value));
  }

  changePerspective(selectedIndex: number): void {
    if (selectedIndex === this.currentPerspectiveIndex) {
      return;
    }

    this.currentPerspectiveIndex = selectedIndex;

    this.currentPerspective.deactivate(this);
    const perspective = this.perspectives[selectedIndex];
    this.currentPerspective = perspective;
    this.requestUpdate();
    perspective.activate(this);

    this.refreshVisibleData();
    void this.updateComplete.then(() => {
      this.#viewOutput.updateWidths?.(this.currentPerspective.type);
    });

    void this.updateDataSourceAndView();

    if (!this.currentSearch || !this.searchResults) {
      return;
    }

    // The current search needs to be performed again. First negate out previous match
    // count by calling the search finished callback with a negative number of matches.
    // Then perform the search again the with same query and callback.
    this.performSearch(this.currentSearch, false);
  }

  async selectLiveObject(perspectiveName: string, snapshotObjectId: string): Promise<void> {
    await this.changePerspectiveAndWait(perspectiveName);
    if (!this.currentPerspective.hasMasterGrid()) {
      return;
    }
    const node = await this.#viewOutput.revealObjectById?.(this.currentPerspective.type, snapshotObjectId) ?? null;
    if (node) {
      node.select();
    } else {
      Common.Console.Console.instance().error('Cannot find corresponding heap snapshot node');
    }
  }

  getPopoverRequest(event: Event): UI.PopoverHelper.PopoverRequest|null {
    const span = UI.UIUtils.enclosingNodeOrSelfWithNodeName((event.target as Node), 'span');
    const row = UI.UIUtils.enclosingNodeOrSelfWithNodeName((event.target as Node), 'tr');
    if (!row || !this.currentPerspective.hasMasterGrid()) {
      return null;
    }
    const node = this.#viewOutput.gridNodeFromRow?.(row) ?? null;
    const heapProfilerModel = this.profile.heapProfilerModel();
    if (!node || !span || !heapProfilerModel) {
      return null;
    }
    let objectPopoverHelper: ObjectUI.ObjectPopoverHelper.ObjectPopoverHelper|null;
    return {
      box: span.boxInWindow(),
      show: async (popover: UI.GlassPane.GlassPane) => {
        if (!heapProfilerModel) {
          return false;
        }
        const remoteObject = await (node as HeapSnapshotGridNode).queryObjectContent(heapProfilerModel, 'popover');
        if (remoteObject instanceof SDK.RemoteObject.RemoteObject) {
          objectPopoverHelper =
              await ObjectUI.ObjectPopoverHelper.ObjectPopoverHelper.buildObjectPopover(remoteObject, popover);
        } else {
          objectPopoverHelper = ObjectUI.ObjectPopoverHelper.ObjectPopoverHelper.buildDescriptionPopover(
              remoteObject.description, remoteObject.link, popover);
        }
        if (!objectPopoverHelper) {
          heapProfilerModel.runtimeModel().releaseObjectGroup('popover');
          return false;
        }
        return true;
      },
      hide: () => {
        heapProfilerModel.runtimeModel().releaseObjectGroup('popover');
        if (objectPopoverHelper) {
          objectPopoverHelper.dispose();
        }
      },
    };
  }

  updatePerspectiveOptions(): void {
    const multipleSnapshots = this.profiles().length > 1;
    this.perspectiveSelect.removeOptions();
    this.perspectives.forEach((perspective, index) => {
      if (multipleSnapshots || perspective !== this.comparisonPerspective) {
        const option = this.perspectiveSelect.createOption(perspective.title(), String(index));
        if (perspective === this.currentPerspective) {
          this.perspectiveSelect.select(option);
        }
      }
    });
  }

  updateBaseOptions(): void {
    const list = this.profiles();
    const selectedIndex = this.baseSelect.selectedIndex();

    this.baseSelect.removeOptions();
    for (const item of list) {
      this.baseSelect.createOption(item.title);
    }

    if (selectedIndex > -1) {
      this.baseSelect.setSelectedIndex(selectedIndex);
    }
  }

  updateFilterOptions(): void {
    const list = this.profiles();
    const selectedIndex = this.filterSelect.selectedIndex();
    const selectedOption = this.#filterOptions[selectedIndex];
    const filterOptions: FilterOption[] = [];
    const createOption = (filterOption: FilterOption): HTMLOptionElement => {
      filterOptions.push(filterOption);
      const option = this.filterSelect.createOption(filterOption.uiName);
      option.disabled = Boolean(filterOption.disabled);
      return option;
    };
    const createSeparator = (): HTMLOptionElement => {
      return createOption({uiName: '\u2014'.repeat(18), profileIndex: -1, disabled: true});
    };

    this.filterSelect.removeOptions();
    createOption({uiName: i18nString(UIStrings.allObjects), profileIndex: -1});
    for (let i = 0; i < list.length; ++i) {
      let title;
      if (!i) {
        title = i18nString(UIStrings.objectsAllocatedBeforeS, {PH1: list[i].title});
      } else {
        title = i18nString(UIStrings.objectsAllocatedBetweenSAndS, {PH1: list[i - 1].title, PH2: list[i].title});
      }
      createOption({uiName: title, profileIndex: i});
    }

    createSeparator();

    for (const filter of HeapSnapshotView.alwaysAvailableFilters) {
      createOption({uiName: filter.uiName, profileIndex: -1, filterName: filter.filterName});
    }

    if (this.#nativeContextFilters.length > 0) {
      createSeparator();
      for (const filter of this.#nativeContextFilters) {
        createOption({uiName: filter.uiName, profileIndex: -1, filterName: filter.filterName});
      }
    }

    this.#filterOptions = filterOptions;

    if (selectedOption) {
      const newSelectedIndex = this.#filterOptions.findIndex(option => {
        return !option.disabled && option.profileIndex === selectedOption.profileIndex &&
            option.filterName === selectedOption.filterName;
      });
      this.filterSelect.setSelectedIndex(newSelectedIndex);
    }
  }

  updateControls(): void {
    this.updatePerspectiveOptions();
    this.updateBaseOptions();
    this.updateFilterOptions();
  }

  onReceiveSnapshot(event: Common.EventTarget.EventTargetEvent<ProfileHeader>): void {
    this.updateControls();
    const profile = event.data;
    profile.addEventListener(ProfileHeaderEvents.PROFILE_TITLE_CHANGED, this.updateControls, this);
    this.#profilesWithTitleListener.add(profile);
  }

  onProfileHeaderRemoved(event: Common.EventTarget.EventTargetEvent<ProfileHeader>): void {
    const profile = event.data;
    profile.removeEventListener(ProfileHeaderEvents.PROFILE_TITLE_CHANGED, this.updateControls, this);
    this.#profilesWithTitleListener.delete(profile);

    if (this.profile === profile) {
      this.detach();
      this.profile.profileType().removeEventListener(
          HeapSnapshotProfileTypeEvents.SNAPSHOT_RECEIVED, this.onReceiveSnapshot, this);
      this.profile.profileType().removeEventListener(
          ProfileTypeEvents.REMOVE_PROFILE_HEADER, this.onProfileHeaderRemoved, this);
      this.dispose();
    } else {
      this.updateControls();
    }
  }

  dispose(): void {
    this.linkifier.dispose();
    this.popoverHelper.dispose();
    ++this.#allocationStackRequestId;
    this.#allocationStackFrames = undefined;
    this.onStopTracking();
    for (const profile of this.#profilesWithTitleListener) {
      profile.removeEventListener(ProfileHeaderEvents.PROFILE_TITLE_CHANGED, this.updateControls, this);
    }
    this.#profilesWithTitleListener.clear();
  }
}

export class Perspective {
  readonly titleInternal: string;
  readonly type: PerspectiveType;
  constructor(title: string, type: PerspectiveType) {
    this.titleInternal = title;
    this.type = type;
  }

  activate(_heapSnapshotView: HeapSnapshotView): void {
  }

  deactivate(heapSnapshotView: HeapSnapshotView): void {
    heapSnapshotView.baseSelect.setVisible(false);
    heapSnapshotView.filterSelect.setVisible(false);
    heapSnapshotView.classNameFilter.setVisible(false);
    heapSnapshotView.selectedSizeText.setText('');
  }

  hasMasterGrid(): boolean {
    return false;
  }

  title(): string {
    return this.titleInternal;
  }

  supportsSearch(): boolean {
    return false;
  }
}

export class SummaryPerspective extends Perspective {
  constructor() {
    super(i18nString(UIStrings.summary), PerspectiveType.SUMMARY);
  }

  override activate(heapSnapshotView: HeapSnapshotView): void {
    heapSnapshotView.filterSelect.setVisible(true);
    heapSnapshotView.classNameFilter.setVisible(true);
    heapSnapshotView.updateFilterSummaryText();
    heapSnapshotView.applyOverviewSelectionRange();
  }

  override hasMasterGrid(): boolean {
    return true;
  }

  override supportsSearch(): boolean {
    return true;
  }
}

export class ComparisonPerspective extends Perspective {
  constructor() {
    super(i18nString(UIStrings.comparison), PerspectiveType.COMPARISON);
  }

  override activate(heapSnapshotView: HeapSnapshotView): void {
    heapSnapshotView.baseSelect.setVisible(true);
    heapSnapshotView.classNameFilter.setVisible(true);
  }

  override hasMasterGrid(): boolean {
    return true;
  }

  override supportsSearch(): boolean {
    return true;
  }
}

export class ContainmentPerspective extends Perspective {
  constructor() {
    super(i18nString(UIStrings.containment), PerspectiveType.CONTAINMENT);
  }

  override hasMasterGrid(): boolean {
    return true;
  }
}

export class AllocationPerspective extends Perspective {
  constructor() {
    super(i18nString(UIStrings.allocation), PerspectiveType.ALLOCATION);
  }

  override activate(heapSnapshotView: HeapSnapshotView): void {
    heapSnapshotView.activateAllocationPerspective();
  }

  override hasMasterGrid(): boolean {
    return true;
  }
}

export class StatisticsPerspective extends Perspective {
  constructor() {
    super(i18nString(UIStrings.statistics), PerspectiveType.STATISTICS);
  }
}

const HeapSnapshotProfileTypeBase:
    Common.ObjectWrapper.EventMixin<HeapSnapshotProfileTypeEventTypes, typeof ProfileType> =
    Common.ObjectWrapper.eventMixin(
        ProfileType,
    );

export class HeapSnapshotProfileType extends HeapSnapshotProfileTypeBase implements
    SDK.TargetManager.SDKModelObserver<SDK.HeapProfilerModel.HeapProfilerModel> {
  customContentInternal: UI.UIUtils.CheckboxLabel|null;
  constructor(id?: string, title?: string) {
    super(id || HeapSnapshotProfileType.TypeId, title || i18nString(UIStrings.heapSnapshot));
    SDK.TargetManager.TargetManager.instance().observeModels(SDK.HeapProfilerModel.HeapProfilerModel, this);
    SDK.TargetManager.TargetManager.instance().addModelListener(
        SDK.HeapProfilerModel.HeapProfilerModel, SDK.HeapProfilerModel.Events.RESET_PROFILES, this.resetProfiles, this);
    SDK.TargetManager.TargetManager.instance().addModelListener(
        SDK.HeapProfilerModel.HeapProfilerModel, SDK.HeapProfilerModel.Events.ADD_HEAP_SNAPSHOT_CHUNK,
        this.addHeapSnapshotChunk, this);
    SDK.TargetManager.TargetManager.instance().addModelListener(
        SDK.HeapProfilerModel.HeapProfilerModel, SDK.HeapProfilerModel.Events.REPORT_HEAP_SNAPSHOT_PROGRESS,
        this.reportHeapSnapshotProgress, this);
    this.customContentInternal = null;
  }

  modelAdded(heapProfilerModel: SDK.HeapProfilerModel.HeapProfilerModel): void {
    void heapProfilerModel.enable();
  }

  modelRemoved(_heapProfilerModel: SDK.HeapProfilerModel.HeapProfilerModel): void {
  }

  override getProfiles(): HeapProfileHeader[] {
    return super.getProfiles() as HeapProfileHeader[];
  }

  override fileExtension(): string {
    return '.heapsnapshot';
  }

  override get buttonTooltip(): Common.UIString.LocalizedString {
    return i18nString(UIStrings.takeHeapSnapshot);
  }

  override isInstantProfile(): boolean {
    return true;
  }

  override buttonClicked(): boolean {
    void this.takeHeapSnapshot();
    Host.userMetrics.actionTaken(Host.UserMetrics.Action.ProfilesHeapProfileTaken);
    return false;
  }

  override get treeItemTitle(): Common.UIString.LocalizedString {
    return i18nString(UIStrings.heapSnapshots);
  }

  override get description(): Common.UIString.LocalizedString {
    return i18nString(UIStrings.heapSnapshotProfilesShowMemory);
  }

  override createProfileLoadedFromFile(title: string): ProfileHeader {
    return new HeapProfileHeader(null, this, title);
  }

  async takeHeapSnapshot(): Promise<void> {
    if (this.profileBeingRecorded()) {
      return;
    }
    const heapProfilerModel = UI.Context.Context.instance().flavor(SDK.HeapProfilerModel.HeapProfilerModel);
    if (!heapProfilerModel) {
      return;
    }

    let profile = new HeapProfileHeader(heapProfilerModel, this);
    this.setProfileBeingRecorded(profile);
    this.addProfile(profile);
    profile.updateStatus(i18nString(UIStrings.snapshotting));

    await heapProfilerModel.takeHeapSnapshot({
      reportProgress: true,
      captureNumericValue: true,
      exposeInternals: true,
    });
    profile = this.profileBeingRecorded() as HeapProfileHeader;
    if (!profile) {
      return;
    }
    profile.title = i18nString(UIStrings.snapshotD, {PH1: profile.uid});
    profile.finishLoad();
    this.setProfileBeingRecorded(null);
    this.dispatchEventToListeners(ProfileTypeEvents.PROFILE_COMPLETE, profile);
  }

  addHeapSnapshotChunk(event: Common.EventTarget.EventTargetEvent<string>): void {
    const profile = (this.profileBeingRecorded() as HeapProfileHeader | null);
    if (!profile) {
      return;
    }
    profile.transferChunk(event.data);
  }

  reportHeapSnapshotProgress(event: Common.EventTarget.EventTargetEvent<SDK.HeapProfilerModel.HeapSnapshotProgress>):
      void {
    const profile = (this.profileBeingRecorded() as HeapProfileHeader | null);
    if (!profile) {
      return;
    }
    const {done, total, finished} = event.data;
    profile.updateStatus(i18nString(UIStrings.percentagePlaceholder, {PH1: ((done / total) * 100).toFixed(0)}), true);
    if (finished) {
      profile.prepareToLoad();
    }
  }

  resetProfiles(event: Common.EventTarget.EventTargetEvent<SDK.HeapProfilerModel.HeapProfilerModel>): void {
    const heapProfilerModel = event.data;
    for (const profile of this.getProfiles()) {
      if (profile.heapProfilerModel() === heapProfilerModel) {
        this.removeProfile(profile);
      }
    }
  }

  snapshotReceived(profile: ProfileHeader): void {
    if (this.profileBeingRecorded() === profile) {
      this.setProfileBeingRecorded(null);
    }
    this.dispatchEventToListeners(HeapSnapshotProfileTypeEvents.SNAPSHOT_RECEIVED, profile);
  }

  // eslint-disable-next-line @typescript-eslint/naming-convention
  static readonly TypeId: string = 'HEAP';
  // TODO(crbug.com/1228674): Remove event string once its no longer used in web tests.
  // eslint-disable-next-line @typescript-eslint/naming-convention
  static readonly SnapshotReceived = 'SnapshotReceived';
}

export const enum HeapSnapshotProfileTypeEvents {
  SNAPSHOT_RECEIVED = 'SnapshotReceived',
}

export interface HeapSnapshotProfileTypeEventTypes {
  [HeapSnapshotProfileTypeEvents.SNAPSHOT_RECEIVED]: ProfileHeader;
}

const TrackingHeapSnapshotProfileTypeBase:
    Common.ObjectWrapper.EventMixin<TrackingHeapSnapshotProfileTypeEventTypes, typeof HeapSnapshotProfileType> =
    Common.ObjectWrapper.eventMixin(
        HeapSnapshotProfileType,
    );

export class TrackingHeapSnapshotProfileType extends TrackingHeapSnapshotProfileTypeBase {
  readonly recordAllocationStacksSettingInternal: Common.Settings.Setting<boolean>;
  override customContentInternal: UI.UIUtils.CheckboxLabel|null;
  recording: boolean;
  profileSamples?: Samples|null;

  constructor() {
    super(TrackingHeapSnapshotProfileType.TypeId, i18nString(UIStrings.allocationInstrumentationOn));
    this.recordAllocationStacksSettingInternal =
        Common.Settings.Settings.instance().createSetting('record-allocation-stacks', false);
    this.customContentInternal = null;
    this.recording = false;
  }

  override modelAdded(heapProfilerModel: SDK.HeapProfilerModel.HeapProfilerModel): void {
    super.modelAdded(heapProfilerModel);
    heapProfilerModel.addEventListener(SDK.HeapProfilerModel.Events.HEAP_STATS_UPDATED, this.heapStatsUpdate, this);
    heapProfilerModel.addEventListener(SDK.HeapProfilerModel.Events.LAST_SEEN_OBJECT_ID, this.lastSeenObjectId, this);
  }

  override modelRemoved(heapProfilerModel: SDK.HeapProfilerModel.HeapProfilerModel): void {
    super.modelRemoved(heapProfilerModel);
    heapProfilerModel.removeEventListener(SDK.HeapProfilerModel.Events.HEAP_STATS_UPDATED, this.heapStatsUpdate, this);
    heapProfilerModel.removeEventListener(
        SDK.HeapProfilerModel.Events.LAST_SEEN_OBJECT_ID, this.lastSeenObjectId, this);
  }

  heapStatsUpdate(event: Common.EventTarget.EventTargetEvent<SDK.HeapProfilerModel.HeapStatsUpdateSamples>): void {
    if (!this.profileSamples) {
      return;
    }
    const samples = event.data;
    let index;
    for (let i = 0; i < samples.length; i += 3) {
      index = samples[i];
      const size = samples[i + 2];
      this.profileSamples.sizes[index] = size;
      if (!this.profileSamples.max[index]) {
        this.profileSamples.max[index] = size;
      }
    }
  }

  lastSeenObjectId(event: Common.EventTarget.EventTargetEvent<SDK.HeapProfilerModel.LastSeenObjectId>): void {
    const profileSamples = this.profileSamples;
    if (!profileSamples) {
      return;
    }
    const {lastSeenObjectId, timestamp} = event.data;
    const currentIndex = Math.max(profileSamples.ids.length, profileSamples.max.length - 1);
    profileSamples.ids[currentIndex] = lastSeenObjectId;
    if (!profileSamples.max[currentIndex]) {
      profileSamples.max[currentIndex] = 0;
      profileSamples.sizes[currentIndex] = 0;
    }
    profileSamples.timestamps[currentIndex] = timestamp;
    if (profileSamples.totalTime < timestamp - profileSamples.timestamps[0]) {
      profileSamples.totalTime *= 2;
    }
    if (this.profileSamples) {
      this.dispatchEventToListeners(TrackingHeapSnapshotProfileTypeEvents.HEAP_STATS_UPDATE, this.profileSamples);
    }
    const profile = this.profileBeingRecorded();
    if (profile) {
      profile.updateStatus(null, true);
    }
  }

  override hasTemporaryView(): boolean {
    return true;
  }

  override get buttonTooltip(): Common.UIString.LocalizedString {
    return this.recording ? i18nString(UIStrings.stopRecordingHeapProfile) :
                            i18nString(UIStrings.startRecordingHeapProfile);
  }

  override isInstantProfile(): boolean {
    return false;
  }

  override buttonClicked(): boolean {
    return this.toggleRecording();
  }

  async startRecordingProfile(): Promise<void> {
    if (this.profileBeingRecorded()) {
      return;
    }
    const heapProfilerModel = this.addNewProfile();
    if (!heapProfilerModel) {
      return;
    }

    void heapProfilerModel.startTrackingHeapObjects(this.recordAllocationStacksSettingInternal.get());
  }

  override customContent(): Element|null {
    if (!this.customContentInternal) {
      const checkboxSetting = SettingsUI.SettingsUI.createSettingCheckbox(
          i18nString(UIStrings.recordAllocationStacksExtra), this.recordAllocationStacksSettingInternal);
      this.customContentInternal = checkboxSetting;
    }
    return this.customContentInternal;
  }

  override setCustomContentEnabled(enable: boolean): void {
    if (this.customContentInternal) {
      this.customContentInternal.disabled = !enable;
    }
  }

  recordAllocationStacksSetting(): Common.Settings.Setting<boolean> {
    return this.recordAllocationStacksSettingInternal;
  }

  addNewProfile(): SDK.HeapProfilerModel.HeapProfilerModel|null {
    const heapProfilerModel = UI.Context.Context.instance().flavor(SDK.HeapProfilerModel.HeapProfilerModel);
    if (!heapProfilerModel) {
      return null;
    }
    this.setProfileBeingRecorded(new HeapProfileHeader(heapProfilerModel, this, undefined));
    this.profileSamples = new Samples();
    this.recording = true;
    this.addProfile((this.profileBeingRecorded() as ProfileHeader));
    (this.profileBeingRecorded() as HeapProfileHeader).updateStatus(i18nString(UIStrings.recording));
    this.dispatchEventToListeners(TrackingHeapSnapshotProfileTypeEvents.TRACKING_STARTED);
    return heapProfilerModel;
  }

  async stopRecordingProfile(): Promise<void> {
    let profile: HeapProfileHeader = (this.profileBeingRecorded() as HeapProfileHeader);
    profile.updateStatus(i18nString(UIStrings.snapshotting));
    const stopPromise =
        (profile.heapProfilerModel() as SDK.HeapProfilerModel.HeapProfilerModel).stopTrackingHeapObjects(true);
    this.recording = false;
    this.dispatchEventToListeners(TrackingHeapSnapshotProfileTypeEvents.TRACKING_STOPPED);
    await stopPromise;
    profile = (this.profileBeingRecorded() as HeapProfileHeader);
    if (!profile) {
      return;
    }
    profile.finishLoad();
    this.profileSamples = null;
    this.setProfileBeingRecorded(null);
    this.dispatchEventToListeners(ProfileTypeEvents.PROFILE_COMPLETE, profile);
  }

  toggleRecording(): boolean {
    if (this.recording) {
      void this.stopRecordingProfile();
    } else {
      void this.startRecordingProfile();
    }
    return this.recording;
  }

  override fileExtension(): string {
    return '.heaptimeline';
  }

  override get treeItemTitle(): Common.UIString.LocalizedString {
    return i18nString(UIStrings.allocationTimelines);
  }

  override get description(): Common.UIString.LocalizedString {
    return i18nString(UIStrings.AllocationTimelinesShowInstrumented);
  }

  override resetProfiles(event: Common.EventTarget.EventTargetEvent<SDK.HeapProfilerModel.HeapProfilerModel>): void {
    const wasRecording = this.recording;
    // Clear current profile to avoid stopping backend.
    this.setProfileBeingRecorded(null);
    super.resetProfiles(event);
    this.profileSamples = null;
    if (wasRecording) {
      this.addNewProfile();
    }
  }

  override profileBeingRecordedRemoved(): void {
    void this.stopRecordingProfile();
    this.profileSamples = null;
  }

  // eslint-disable-next-line @typescript-eslint/naming-convention
  static override readonly TypeId = 'HEAP-RECORD';
}

export const enum TrackingHeapSnapshotProfileTypeEvents {
  HEAP_STATS_UPDATE = 'HeapStatsUpdate',
  TRACKING_STARTED = 'TrackingStarted',
  TRACKING_STOPPED = 'TrackingStopped',
}

export interface TrackingHeapSnapshotProfileTypeEventTypes {
  [TrackingHeapSnapshotProfileTypeEvents.HEAP_STATS_UPDATE]: Samples;
  [TrackingHeapSnapshotProfileTypeEvents.TRACKING_STARTED]: void;
  [TrackingHeapSnapshotProfileTypeEvents.TRACKING_STOPPED]: void;
}

export class HeapProfileHeader extends ProfileHeader {
  readonly heapProfilerModelInternal: SDK.HeapProfilerModel.HeapProfilerModel|null;
  maxJSObjectId = -1;
  workerProxy: HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotWorkerProxy|null = null;
  receiver: Common.StringOutputStream.OutputStream|null = null;
  snapshotProxy: HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProxy|null = null;
  readonly loadPromise: Promise<HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProxy>;
  fulfillLoad: (value: HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProxy|
                PromiseLike<HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProxy>) => void;
  totalNumberOfChunks = 0;
  bufferedWriter: Bindings.TempFile.TempFile|null = null;
  onTempFileReady: (() => void)|null = null;
  failedToCreateTempFile?: boolean;
  wasDisposed?: boolean;
  fileName?: Platform.DevToolsPath.RawPathString;

  constructor(
      heapProfilerModel: SDK.HeapProfilerModel.HeapProfilerModel|null,
      type: HeapSnapshotProfileType,
      title?: string,
  ) {
    super(type, title || i18nString(UIStrings.snapshotD, {PH1: type.nextProfileUid()}));
    this.heapProfilerModelInternal = heapProfilerModel;
    const {promise, resolve} = Promise.withResolvers<HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProxy>();
    this.loadPromise = promise;
    this.fulfillLoad = resolve;
  }

  heapProfilerModel(): SDK.HeapProfilerModel.HeapProfilerModel|null {
    return this.heapProfilerModelInternal;
  }

  async getLocation(nodeIndex: number): Promise<HeapSnapshotModel.HeapSnapshotModel.Location|null> {
    if (!this.snapshotProxy) {
      return null;
    }
    return await this.snapshotProxy.getLocation(nodeIndex);
  }

  prepareToLoad(): void {
    console.assert(!this.receiver, 'Already loading');
    this.setupWorker();
    this.updateStatus(i18nString(UIStrings.loading), true);
  }

  finishLoad(): void {
    if (!this.wasDisposed && this.receiver) {
      void this.receiver.close();
    }
    if (!this.bufferedWriter) {
      return;
    }
    this.didWriteToTempFile(this.bufferedWriter);
  }

  didWriteToTempFile(tempFile: Bindings.TempFile.TempFile): void {
    if (this.wasDisposed) {
      if (tempFile) {
        tempFile.remove();
      }
      return;
    }
    this.tempFile = tempFile;
    if (!tempFile) {
      this.failedToCreateTempFile = true;
    }
    if (this.onTempFileReady) {
      this.onTempFileReady();
      this.onTempFileReady = null;
    }
  }

  setupWorker(): void {
    console.assert(!this.workerProxy, 'HeapSnapshotWorkerProxy already exists');
    this.workerProxy = new HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotWorkerProxy(
        this.handleWorkerEvent.bind(this), Common.Console.Console.instance());
    this.workerProxy.addEventListener(
        HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotWorkerProxy.Events.WAIT, event => {
          this.updateStatus(null, event.data);
        }, this);
    this.receiver = this.workerProxy.createLoader(this.uid, this.snapshotReceived.bind(this));
  }

  handleWorkerEvent(eventName: string, data: string): void {
    if (HeapSnapshotModel.HeapSnapshotModel.HeapSnapshotProgressEvent.BrokenSnapshot === eventName) {
      Common.Console.Console.instance().error(data);
      return;
    }

    if (HeapSnapshotModel.HeapSnapshotModel.HeapSnapshotProgressEvent.Update !== eventName) {
      return;
    }
    const messageObject = i18n.i18n.deserializeUIString(data);
    // We know all strings from the worker are declared inside a single file so we can
    // use a custom function.
    this.updateStatus(moduleI18nString(messageObject.string, messageObject.values));
  }

  override dispose(): void {
    if (this.workerProxy) {
      this.workerProxy.dispose();
    }
    this.removeTempFile();
    this.wasDisposed = true;
  }

  didCompleteSnapshotTransfer(): void {
    if (!this.snapshotProxy) {
      return;
    }
    this.updateStatus(i18n.ByteUtilities.bytesToString(this.snapshotProxy.totalSize), false);
  }

  transferChunk(chunk: string): void {
    if (!this.bufferedWriter) {
      this.bufferedWriter = new Bindings.TempFile.TempFile(Common.Console.Console.instance());
    }
    this.bufferedWriter.write([chunk]);

    ++this.totalNumberOfChunks;
    if (this.receiver) {
      void this.receiver.write(chunk);
    }
  }

  snapshotReceived(snapshotProxy: HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProxy): void {
    if (this.wasDisposed) {
      return;
    }
    this.receiver = null;
    this.snapshotProxy = snapshotProxy;
    this.maxJSObjectId = snapshotProxy.maxJSObjectId();
    this.didCompleteSnapshotTransfer();
    if (this.workerProxy) {
      this.workerProxy.startCheckingForLongRunningCalls();
    }
    this.notifySnapshotReceived();
  }

  notifySnapshotReceived(): void {
    if (this.snapshotProxy) {
      this.fulfillLoad(this.snapshotProxy);
    }
    this.profileType().snapshotReceived(this);
  }

  override canSaveToFile(): boolean {
    return !this.fromFile();
  }

  override async saveToFile(): Promise<void> {
    await this.loadPromise;
    const fileOutputStream = new Bindings.FileUtils.FileOutputStream(Workspace.FileManager.FileManager.instance());
    this.fileName = this.fileName ||
        'Heap-' + Platform.DateUtilities.toISO8601Compact(new Date()) + this.profileType().fileExtension() as
            Platform.DevToolsPath.RawPathString;
    const onOpen = async(accepted: boolean): Promise<void> => {
      if (!accepted) {
        return;
      }
      if (this.failedToCreateTempFile) {
        Common.Console.Console.instance().error('Failed to open temp file with heap snapshot');
        void fileOutputStream.close();
        return;
      }
      if (this.tempFile) {
        const error = await this.tempFile.copyToOutputStream(fileOutputStream, this.onChunkTransferred.bind(this));
        if (error) {
          Common.Console.Console.instance().error('Failed to read heap snapshot from temp file: ' + error.message);
        }
        this.didCompleteSnapshotTransfer();
        return;
      }
      this.onTempFileReady = () => {
        void onOpen(accepted);
      };
      this.updateSaveProgress(0, 1);
    };

    await fileOutputStream.open(this.fileName).then(onOpen.bind(this));
  }

  onChunkTransferred(reader: Bindings.FileUtils.ChunkedReader): void {
    this.updateSaveProgress(reader.loadedSize(), reader.fileSize());
  }

  updateSaveProgress(value: number, total: number): void {
    const percentValue = ((total && value / total) * 100).toFixed(0);
    this.updateStatus(i18nString(UIStrings.savingD, {PH1: percentValue}));
  }

  override async loadFromFile(file: File): Promise<DOMError|null> {
    this.updateStatus(i18nString(UIStrings.loading), true);
    this.setupWorker();
    const reader = new Bindings.FileUtils.ChunkedFileReader(file, 10000000);
    const success = await reader.read((this.receiver as Common.StringOutputStream.OutputStream));
    const error = reader.error();
    if (!success && error) {
      this.updateStatus(error.message);
    }
    return success ? null : error;
  }

  override profileType(): HeapSnapshotProfileType {
    return super.profileType() as HeapSnapshotProfileType;
  }
}

export interface HeapSnapshotStatisticsViewInput {
  pieChartData: PerfUI.PieChart.PieChartData;
}

export type StatisticsView = (
    input: HeapSnapshotStatisticsViewInput,
    output: undefined,
    target: HTMLElement,
    ) => void;

export const STATISTICS_DEFAULT_VIEW: StatisticsView = (input, _output, target) => {
  // clang-format off
  render(html`
    <style>${heapProfilerStyles}</style>
    <devtools-perf-piechart
      class="heap-snapshot-stats-pie-chart"
      .data=${input.pieChartData}
    ></devtools-perf-piechart>
  `, target, {
    container: {
      classes: ['heap-snapshot-statistics-view'],
      attributes: {
        jslog: `${VisualLogging.pane('profiler.heap-snapshot-statistics-view').track({resize: true})}`,
      },
    },
  });
  // clang-format on
};

export class HeapSnapshotStatisticsView extends UI.Widget.VBox {
  readonly #view: StatisticsView;
  #total = 0;
  #records: PerfUI.PieChart.Slice[] = [];

  constructor(element?: HTMLElement, view: StatisticsView = STATISTICS_DEFAULT_VIEW) {
    super(element);
    this.#view = view;
  }

  override wasShown(): void {
    super.wasShown();
    this.requestUpdate();
  }

  static valueFormatter(value: number): string {
    const formatter = new Intl.NumberFormat(i18n.DevToolsLocale.DevToolsLocale.instance().locale, {
      style: 'unit',
      unit: 'kilobyte',
    });
    return formatter.format(Math.round(value / 1000));
  }

  set total(total: number) {
    if (this.#total === total) {
      return;
    }
    this.#total = total;
    this.requestUpdate();
  }

  set records(records: PerfUI.PieChart.Slice[]) {
    if (this.#records === records) {
      return;
    }
    this.#records = records;
    this.requestUpdate();
  }

  setTotalAndRecords(total: number, records: PerfUI.PieChart.Slice[]): void {
    if (this.#total === total && this.#records === records) {
      return;
    }
    this.#total = total;
    this.#records = records;
    this.requestUpdate();
  }

  override performUpdate(): void {
    const viewInput: HeapSnapshotStatisticsViewInput = {
      pieChartData: {
        chartName: i18nString(UIStrings.heapMemoryUsage),
        size: 150,
        formatter: HeapSnapshotStatisticsView.valueFormatter,
        showLegend: true,
        total: this.#total,
        slices: this.#records,
      },
    };
    this.#view(viewInput, undefined, this.contentElement);
  }
}

export interface HeapAllocationStackViewInput {
  frames: HeapSnapshotModel.HeapSnapshotModel.AllocationStackFrame[]|null|undefined;
  target: SDK.Target.Target|null;
}

export type AllocationStackView = (
    input: HeapAllocationStackViewInput,
    output: undefined,
    target: HTMLElement,
    ) => void;

export const ALLOCATION_STACK_DEFAULT_VIEW: AllocationStackView = (input, _output, target) => {
  if (input.frames === undefined) {
    render(nothing, target);
    return;
  }
  if (input.frames === null) {
    // clang-format off
    render(html`
      <style>${heapProfilerStyles}</style>
      <div class="no-heap-allocation-stack">
        ${i18nString(UIStrings.stackWasNotRecordedForThisObject)}
      </div>
    `, target);
    // clang-format on
    return;
  }
  const onFrameContextMenu = (event: Event): void => {
    const frameElement = (event.currentTarget as HTMLElement | null);
    const link = frameElement?.querySelector('.devtools-link');
    if (link) {
      HeapAllocationStackView.onContextMenu(link, event);
    }
  };
  // clang-format off
  render(html`
    <style>${heapProfilerStyles}</style>
    <div class="heap-allocation-stack" @keydown=${HeapAllocationStackView.onStackViewKeydown}>
      ${input.frames.map((frame, index) => html`
        <div
          class="stack-frame"
          .tabIndex=${live(index === 0 ? 0 : -1)}
          @contextmenu=${frame.scriptId ? onFrameContextMenu : nothing}
        >
          <div>${UI.UIUtils.beautifyFunctionName(frame.functionName)}</div>
          ${frame.scriptId ? html`<devtools-widget class="flex-none" ${widget(Components.Linkifier.ScriptLocationLink, {
            target: input.target ?? undefined,
            scriptId: String(frame.scriptId) as Protocol.Runtime.ScriptId,
            sourceURL: Platform.DevToolsPath.urlString`${frame.scriptName}`,
            lineNumber: frame.line - 1,
            options: {columnNumber: frame.column - 1},
          })}></devtools-widget>` : nothing}
        </div>
      `)}
    </div>
  `, target);
  // clang-format on
};

export class HeapAllocationStackView extends UI.Widget.Widget {
  #heapProfilerModel: SDK.HeapProfilerModel.HeapProfilerModel|null;
  readonly #view: AllocationStackView;
  #frames: HeapSnapshotModel.HeapSnapshotModel.AllocationStackFrame[]|null|undefined;
  #requestId = 0;

  constructor(
      heapProfilerModelOrElement?: SDK.HeapProfilerModel.HeapProfilerModel|null|HTMLElement,
      view: AllocationStackView = ALLOCATION_STACK_DEFAULT_VIEW,
  ) {
    super(heapProfilerModelOrElement instanceof HTMLElement ? heapProfilerModelOrElement : undefined);
    this.setMinimumSize(50, 25);
    this.#heapProfilerModel =
        heapProfilerModelOrElement instanceof HTMLElement ? null : (heapProfilerModelOrElement ?? null);
    this.#view = view;
  }

  override wasShown(): void {
    super.wasShown();
    this.requestUpdate();
  }

  get heapProfilerModel(): SDK.HeapProfilerModel.HeapProfilerModel|null {
    return this.#heapProfilerModel;
  }

  set heapProfilerModel(heapProfilerModel: SDK.HeapProfilerModel.HeapProfilerModel|null) {
    if (this.#heapProfilerModel === heapProfilerModel) {
      return;
    }
    this.#heapProfilerModel = heapProfilerModel;
    this.requestUpdate();
  }

  get frames(): HeapSnapshotModel.HeapSnapshotModel.AllocationStackFrame[]|null|undefined {
    return this.#frames;
  }

  set frames(frames: HeapSnapshotModel.HeapSnapshotModel.AllocationStackFrame[]|null|undefined) {
    if (this.#frames === frames) {
      return;
    }
    this.#frames = frames;
    this.requestUpdate();
  }

  static onContextMenu(link: Element, event: Event): void {
    const contextMenu = new UI.ContextMenu.ContextMenu(event);
    contextMenu.appendApplicableItems(link);
    void contextMenu.show();
    event.consume(true);
  }

  onContextMenu(link: Element, event: Event): void {
    HeapAllocationStackView.onContextMenu(link, event);
  }

  static onStackViewKeydown(event: KeyboardEvent): void {
    const target = (event.target as HTMLElement | null);
    if (!target) {
      return;
    }
    if (event.key === 'Enter' && !event.isComposing) {
      const link = target.querySelector<HTMLElement>('.devtools-link');
      if (!link) {
        return;
      }
      const linkInfo = Components.Linkifier.Linkifier.linkInfo(link);
      if (!linkInfo) {
        return;
      }
      if (Components.Linkifier.Linkifier.invokeFirstAction(linkInfo)) {
        event.consume(true);
      }
      return;
    }

    let navDown;
    const keyboardEvent = (event);
    if (keyboardEvent.key === 'ArrowUp') {
      navDown = false;
    } else if (keyboardEvent.key === 'ArrowDown') {
      navDown = true;
    } else {
      return;
    }

    const stackElement = (event.currentTarget as HTMLElement | null);
    const frameElements = stackElement ? Array.from(stackElement.querySelectorAll<HTMLElement>('.stack-frame')) : [];
    const index = frameElements.indexOf(target);
    if (index === -1) {
      return;
    }
    const nextIndex = navDown ? index + 1 : index - 1;
    if (nextIndex < 0 || nextIndex >= frameElements.length) {
      return;
    }

    const nextFrame = frameElements[nextIndex];
    nextFrame.tabIndex = 0;
    target.tabIndex = -1;
    nextFrame.focus();
    event.consume(true);
  }

  onStackViewKeydown(event: KeyboardEvent): void {
    HeapAllocationStackView.onStackViewKeydown(event);
  }

  async setAllocatedObject(snapshot: HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProxy,
                           snapshotNodeIndex: number): Promise<void> {
    this.clear();
    const requestId = this.#requestId;
    const frames = await snapshot.allocationStack(snapshotNodeIndex);
    if (requestId === this.#requestId) {
      this.frames = frames;
    }
  }

  clear(): void {
    ++this.#requestId;
    this.frames = undefined;
  }

  override performUpdate(): void {
    const viewInput: HeapAllocationStackViewInput = {
      frames: this.#frames,
      target: this.#heapProfilerModel ? this.#heapProfilerModel.target() : null,
    };
    this.#view(viewInput, undefined, this.contentElement);
  }
}

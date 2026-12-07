// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import * as SDK from '../../core/sdk/sdk.js';
import * as HeapSnapshotModel from '../../models/heap_snapshot/heap_snapshot.js';
import {raf, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {createTarget} from '../../testing/EnvironmentHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {createViewFunctionStub} from '../../testing/ViewFunctionHelpers.js';
import * as UI from '../../ui/legacy/legacy.js';

import * as Profiler from './profiler.js';

describe('HeapSnapshotView', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  const {
    ALLOCATION_STACK_DEFAULT_VIEW,
    DEFAULT_VIEW,
    HeapAllocationStackView,
    HeapProfileHeader,
    HeapSnapshotProfileType,
    HeapSnapshotStatisticsView,
    HeapSnapshotView,
    PerspectiveType,
    STATISTICS_DEFAULT_VIEW,
    TrackingHeapSnapshotProfileType,
  } = Profiler.HeapSnapshotView;

  function createView(profile: Profiler.HeapSnapshotView.HeapProfileHeader):
      Profiler.HeapSnapshotView.HeapSnapshotView {
    const dataDisplayDelegate = {
      showProfile: () => null,
      showObject: () => {},
      linkifyObject: () => Promise.resolve(null),
    };
    const registry = {
      trackingHeapSnapshotProfileType: {recordAllocationStacksSetting: () => ({get: () => false})},
    } as Profiler.ProfileTypeRegistry.ProfileTypeRegistry;
    return new HeapSnapshotView(dataDisplayDelegate, profile, registry);
  }

  it('stops listening to title changes of other profiles when its profile is removed', () => {
    const profileType = new HeapSnapshotProfileType();
    const existingProfile = new HeapProfileHeader(null, profileType, 'Snapshot 1');
    const profile = new HeapProfileHeader(null, profileType, 'Snapshot 2');
    profileType.addProfile(existingProfile);
    profileType.addProfile(profile);
    createView(profile);

    const laterProfile = new HeapProfileHeader(null, profileType, 'Snapshot 3');
    profileType.addProfile(laterProfile);
    profileType.snapshotReceived(laterProfile);

    const otherProfiles = [existingProfile, laterProfile];
    for (const otherProfile of otherProfiles) {
      assert.isTrue(otherProfile.hasEventListeners(Profiler.ProfileHeader.Events.PROFILE_TITLE_CHANGED));
    }

    profileType.removeProfile(profile);

    for (const otherProfile of otherProfiles) {
      assert.isFalse(otherProfile.hasEventListeners(Profiler.ProfileHeader.Events.PROFILE_TITLE_CHANGED));
    }
  });

  it('detaches its declarative heap timeline overview when its profile is removed', async () => {
    const profileType = new TrackingHeapSnapshotProfileType();
    const profile = new HeapProfileHeader(null, profileType, 'Snapshot 1');
    profileType.addProfile(profile);
    const view = createView(profile);
    renderElementIntoDOM(view);
    await UI.Widget.Widget.allUpdatesComplete;

    const overviewElement = view.contentElement.querySelector('#heap-recording-view');
    assert.instanceOf(overviewElement, UI.Widget.WidgetElement);
    const overview = overviewElement.getWidget();
    assert.instanceOf(overview, Profiler.HeapTimelineOverview.HeapTimelineOverview);
    assert.isTrue(overview.isShowing());

    const rangeSpy = sinon.spy(view, 'onIdsRangeChanged');
    overview.dispatchEventToListeners(Profiler.HeapTimelineOverview.Events.IDS_RANGE_CHANGED,
                                      {minId: 1, maxId: 5, size: 100});
    sinon.assert.calledOnceWithExactly(rangeSpy, {minId: 1, maxId: 5, size: 100});

    profileType.removeProfile(profile);

    assert.isFalse(overview.isShowing());
  });

  it('renders declarative split-view layout and updates visibility on perspective change', async () => {
    const profileType = new HeapSnapshotProfileType();
    const profile = new HeapProfileHeader(null, profileType, 'Snap');
    const view = createView(profile);
    renderElementIntoDOM(view);
    await UI.Widget.Widget.allUpdatesComplete;

    assert.isTrue(view.contentElement.classList.contains('heap-snapshot-view'));
    assert.exists(view.searchableView());
    const statsElement = view.contentElement.querySelector('.heap-snapshot-statistics-view');
    const splitElement = view.contentElement.querySelector('devtools-split-view');
    assert.isNotNull(statsElement);
    assert.isNotNull(splitElement);
    assert.strictEqual(splitElement.getAttribute('resizer'), 'heap-snapshot-details-resizer');
    assert.isTrue(statsElement.hasAttribute('hidden'));
    assert.isFalse(splitElement.hasAttribute('hidden'));

    const statsIdx = view.perspectives.findIndex(p => p.type === Profiler.HeapSnapshotView.PerspectiveType.STATISTICS);
    view.changePerspective(statsIdx);
    await view.updateComplete;
    assert.isFalse(statsElement.hasAttribute('hidden'));
    assert.isTrue(splitElement.hasAttribute('hidden'));
    view.detach();
    view.dispose();
  });

  it('detaches constructorsWidget in Statistics and resolves changePerspectiveAndWait to Summary', async () => {
    const profileType = new HeapSnapshotProfileType();
    const profile = new HeapProfileHeader(null, profileType, 'Snap');
    const snapshot = sinon.createStubInstance(HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProxy);
    snapshot.aggregatesWithFilter.resolves({});
    snapshot.getNativeContextSizes.resolves({nativeContexts: [], sharedSize: 0, noAttributionSize: 0});
    snapshot.getStatistics.resolves({
      total: 100,
      v8heap: {total: 100, code: 20, jsArrays: 20, strings: 20, system: 40},
      native: {total: 0, typedArrays: 0},
    });
    profile.fulfillLoad(snapshot);

    const view = createView(profile);
    renderElementIntoDOM(view);
    await UI.Widget.Widget.allUpdatesComplete;
    await raf();

    const constructorsWidgetElement =
        view.contentElement.querySelector('[slot="main"] .data-grid')?.parentElement ?? null;
    assert.isNotNull(constructorsWidgetElement);
    const constructorsWidget = UI.Widget.Widget.get(constructorsWidgetElement);
    assert.exists(constructorsWidget);
    assert.isTrue(constructorsWidget.isShowing());

    const containmentIdx = view.perspectives.findIndex(p => p.type === PerspectiveType.CONTAINMENT);
    view.changePerspective(containmentIdx);
    await UI.Widget.Widget.allUpdatesComplete;
    await raf();
    assert.isFalse(constructorsWidget.isShowing());

    await view.changePerspectiveAndWait('Summary');
    await UI.Widget.Widget.allUpdatesComplete;
    assert.isTrue(constructorsWidget.isShowing());

    const statsIdx = view.perspectives.findIndex(p => p.type === PerspectiveType.STATISTICS);
    view.changePerspective(statsIdx);
    await UI.Widget.Widget.allUpdatesComplete;
    await raf();
    const showingDuringStatistics = constructorsWidget.isShowing();

    let resolved = false;
    void view.changePerspectiveAndWait('Summary').then(() => {
      resolved = true;
    });
    await UI.Widget.Widget.allUpdatesComplete;
    await raf();

    assert.isTrue(resolved, 'expected changePerspectiveAndWait("Summary") to resolve after leaving Statistics');
    assert.isFalse(showingDuringStatistics, 'expected constructorsWidget to be detached during Statistics perspective');
    view.detach();
    view.dispose();
  });

  describe('presenter', () => {
    function createStubbedPresenter(
        options: {
          isHeapTimeline?: boolean,
          hasAllocationStacks?: boolean,
          output?: Profiler.HeapSnapshotView.ViewOutput,
        } = {},
    ) {
      const profileType =
          options.isHeapTimeline ? new TrackingHeapSnapshotProfileType() : new HeapSnapshotProfileType();
      const profile = new HeapProfileHeader(null, profileType, 'Snapshot 1');
      profileType.addProfile(profile);
      const dataDisplayDelegate = {
        showProfile: () => null,
        showObject: () => {},
        linkifyObject: () => Promise.resolve(null),
      };
      const registry = {
        trackingHeapSnapshotProfileType:
            options.isHeapTimeline ? profileType : {recordAllocationStacksSetting: () => ({get: () => false})},
      } as Profiler.ProfileTypeRegistry.ProfileTypeRegistry;
      if (options.isHeapTimeline) {
        (profileType as Profiler.HeapSnapshotView.TrackingHeapSnapshotProfileType)
            .recordAllocationStacksSetting()
            .set(Boolean(options.hasAllocationStacks));
      }
      const view = createViewFunctionStub(HeapSnapshotView, options.output);
      const presenter = new HeapSnapshotView(dataDisplayDelegate, profile, registry, view);
      renderElementIntoDOM(presenter);
      return {presenter, profile, profileType, view};
    }

    it('wires toolbar controls, overview range, aggregate summary, and retainers reset via ViewOutput closures',
       async () => {
         const connectToolbarControls = sinon.spy();
         const resetRetainers = sinon.stub().resolves();
         const setConstructorSelectionRange = sinon.spy();
         const disposeGrids = sinon.spy();
         const {presenter, view} = createStubbedPresenter({
           output: {
             connectToolbarControls,
             resetRetainers,
             setConstructorSelectionRange,
             disposeGrids,
           },
         });
         const input = await view.nextInput;

         sinon.assert.calledWithExactly(connectToolbarControls, presenter.classNameFilter,
                                        presenter.resetRetainersButton);

         input.onIdsRangeChanged({minId: 10, maxId: 50, size: 256});
         sinon.assert.calledOnceWithExactly(setConstructorSelectionRange, 10, 50);

         input.onAggregatesReceived({count: 4, size: 2048});
         assert.include(presenter.selectedSizeText.element.textContent, '4');

         presenter.resetRetainersButton.dispatchEventToListeners(UI.Toolbar.ToolbarButton.Events.CLICK,
                                                                 new Event('click'));
         sinon.assert.calledOnce(resetRetainers);

         presenter.detach();
         presenter.dispose();
         sinon.assert.calledOnce(disposeGrids);
       });

    it('routes node and allocation selection and stack loading via ViewOutput and ViewInput', async () => {
      const setRetainersDataSource = sinon.stub().resolves();
      const setAllocationNodeId = sinon.spy();
      const activateAllocationPerspective = sinon.spy();
      const refreshVisibleData = sinon.spy();
      const updateWidths = sinon.spy();
      const {presenter, view} = createStubbedPresenter({
        isHeapTimeline: true,
        hasAllocationStacks: true,
        output: {
          setRetainersDataSource,
          setAllocationNodeId,
          activateAllocationPerspective,
          refreshVisibleData,
          updateWidths,
        },
      });
      const initialInput = await view.nextInput;
      assert.isTrue(initialInput.isHeapTimeline);
      assert.isTrue(initialInput.hasAllocationStacks);

      const frames: HeapSnapshotModel.HeapSnapshotModel.AllocationStackFrame[] = [
        {functionName: 'alloc', scriptName: 'app.js', scriptId: 1, line: 3, column: 2},
      ];
      const snapshot = sinon.createStubInstance(HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProxy);
      snapshot.allocationStack.withArgs(7).resolves(frames);
      const selectedNode = {
        retainersDataSource: () => ({snapshot, snapshotNodeIndex: 7, snapshotNodeId: 99}),
      } as unknown as Profiler.HeapSnapshotGridNodes.HeapSnapshotGridNode;

      initialInput.onSelectNode(selectedNode);
      sinon.assert.calledOnceWithExactly(setRetainersDataSource, {snapshot, snapshotNodeIndex: 7, snapshotNodeId: 99});
      assert.deepEqual((await view.nextInput).allocationStackFrames, frames);

      const allocationNode = {
        allocationNodeId: () => 123,
      } as unknown as Profiler.HeapSnapshotGridNodes.AllocationGridNode;
      view.input.onSelectAllocationNode(allocationNode);
      sinon.assert.calledOnceWithExactly(setAllocationNodeId, 123);
      sinon.assert.calledWithExactly(setRetainersDataSource.secondCall, null);

      const allocIdx = presenter.perspectives.findIndex(p => p.type === PerspectiveType.ALLOCATION);
      presenter.changePerspective(allocIdx);
      const allocInput = await view.nextInput;
      assert.strictEqual(allocInput.perspectiveType, PerspectiveType.ALLOCATION);
      sinon.assert.calledOnce(activateAllocationPerspective);
      sinon.assert.calledOnceWithExactly(refreshVisibleData, PerspectiveType.ALLOCATION);
      await presenter.updateComplete;
      sinon.assert.calledOnceWithExactly(updateWidths, PerspectiveType.ALLOCATION);

      presenter.detach();
      presenter.dispose();
    });
  });

  describe('view', () => {
    function renderDefaultView(overrides: Partial<Profiler.HeapSnapshotView.ViewInput> = {},
                               output: Profiler.HeapSnapshotView.ViewOutput = {},
                               target = renderElementIntoDOM(new UI.Widget.VBox()).contentElement) {
      const noop = () => {};
      DEFAULT_VIEW({
        heapProfilerModel: null,
        dataDisplayDelegate: {showProfile: () => null, showObject: noop, linkifyObject: () => Promise.resolve(null)},
        searchProvider: {
          supportsCaseSensitiveSearch: () => true,
          supportsWholeWordSearch: () => false,
          supportsRegexSearch: () => false,
          onSearchCanceled: noop,
          performSearch: noop,
          jumpToNextSearchResult: noop,
          jumpToPreviousSearchResult: noop,
        },
        searchTarget: {},
        isHeapTimeline: false,
        hasAllocationStacks: false,
        perspectiveType: PerspectiveType.SUMMARY,
        overviewSamples: new Profiler.HeapTimelineOverview.Samples(),
        overviewRunning: false,
        allocationStackFrames: undefined,
        statisticsTotal: 0,
        statisticsRecords: [],
        onSelectNode: noop,
        onSelectAllocationNode: noop,
        onInspectedObjectChanged: noop,
        onAggregatesReceived: noop,
        onIdsRangeChanged: noop,
        onScroll: noop,
        ...overrides,
      },
                   output, target);
      return {output, target};
    }

    it('renders Summary perspective, populates narrow ViewOutput closures, and caches grids per target', async () => {
      let registeredSearchable: UI.SearchableView.SearchResultsListener|null = null;
      const {output, target} = renderDefaultView({
        searchTarget: {
          setSearchableView: view => {
            registeredSearchable = view;
          },
        },
      });
      await UI.Widget.Widget.allUpdatesComplete;
      assert.isTrue(target.classList.contains('heap-snapshot-view'));
      assert.isNotNull(registeredSearchable);
      assert.isNotEmpty(Object.keys(output));
      for (const value of Object.values(output)) {
        assert.isFunction(value);
      }
      assert.isDefined(output.getNodeFilter?.(PerspectiveType.SUMMARY));
      assert.isTrue(target.querySelector('.heap-snapshot-statistics-view')?.hasAttribute('hidden'));
      assert.isFalse(target.querySelector('devtools-split-view')?.hasAttribute('hidden'));

      const firstMainGrid = target.querySelector('[slot="main"] .data-grid');
      assert.isNotNull(firstMainGrid);
      renderDefaultView({}, output, target);
      await UI.Widget.Widget.allUpdatesComplete;
      assert.strictEqual(target.querySelector('[slot="main"] .data-grid'), firstMainGrid);
    });

    it('renders Statistics perspective', async () => {
      const {output, target} = renderDefaultView();
      renderDefaultView({perspectiveType: PerspectiveType.STATISTICS, statisticsTotal: 1000}, output, target);
      await UI.Widget.Widget.allUpdatesComplete;
      assert.isUndefined(output.getNodeFilter?.(PerspectiveType.STATISTICS));
      assert.isFalse(target.querySelector('.heap-snapshot-statistics-view')?.hasAttribute('hidden'));
      assert.isTrue(target.querySelector('devtools-split-view')?.hasAttribute('hidden'));
    });

    it('renders timeline overview and allocation perspective when enabled', async () => {
      const {output, target} = renderDefaultView(
          {isHeapTimeline: true, hasAllocationStacks: true, perspectiveType: PerspectiveType.ALLOCATION});
      await UI.Widget.Widget.allUpdatesComplete;
      assert.isDefined(output.getNodeFilter?.(PerspectiveType.ALLOCATION));
      assert.isNotNull(target.querySelector('#heap-recording-view'));
      assert.isNotNull(target.querySelector('devtools-split-view[resizer="heap-snapshot-allocation-resizer"]'));
      assert.isNotNull(target.querySelector('devtools-tabbed-pane#heap-snapshot-details-resizer'));
      assert.isNotNull(target.querySelector('#allocation-stack'));
      output.disposeGrids?.();
    });
  });

  it('renders STATISTICS_DEFAULT_VIEW with pie chart data', () => {
    const target = document.createElement('div');
    const pieChartData: Profiler.HeapSnapshotView.HeapSnapshotStatisticsViewInput['pieChartData'] = {
      chartName: 'Heap memory usage',
      size: 150,
      formatter: HeapSnapshotStatisticsView.valueFormatter,
      showLegend: true,
      total: 2048,
      slices: [{value: 2048, color: 'blue', title: 'Strings'}],
    };

    STATISTICS_DEFAULT_VIEW({pieChartData}, undefined, target);

    assert.isTrue(target.classList.contains('heap-snapshot-statistics-view'));
    const pieChart = target.querySelector('devtools-perf-piechart');
    assert.isNotNull(pieChart);
    assert.isTrue(pieChart.classList.contains('heap-snapshot-stats-pie-chart'));
    assert.deepEqual(pieChart.data, pieChartData);
  });

  it('renders ALLOCATION_STACK_DEFAULT_VIEW when stack was not recorded', () => {
    const target = document.createElement('div');

    ALLOCATION_STACK_DEFAULT_VIEW({frames: null, target: null}, undefined, target);

    assert.isNotNull(target.querySelector('.no-heap-allocation-stack'));
  });

  it('renders ALLOCATION_STACK_DEFAULT_VIEW with recorded stack frames', async () => {
    const target = document.createElement('div');
    renderElementIntoDOM(target);
    const frames: NonNullable<Profiler.HeapSnapshotView.HeapAllocationStackViewInput['frames']> = [
      {functionName: 'allocateFoo', scriptName: 'foo.js', scriptId: 1, line: 10, column: 5},
      {functionName: '', scriptName: 'bar.js', scriptId: 0, line: 20, column: 1},
    ];

    ALLOCATION_STACK_DEFAULT_VIEW({frames, target: null}, undefined, target);
    await UI.Widget.Widget.allUpdatesComplete;

    const frameElements = target.querySelectorAll<HTMLElement>('.stack-frame');
    assert.lengthOf(frameElements, 2);
    assert.strictEqual(frameElements[0].tabIndex, 0);
    assert.strictEqual(frameElements[1].tabIndex, -1);
    assert.strictEqual(frameElements[0].querySelector('div')?.textContent, 'allocateFoo');
    assert.strictEqual(frameElements[1].querySelector('div')?.textContent, '(anonymous)');
    const linkWidget = frameElements[0].querySelector('devtools-widget');
    assert.isNotNull(linkWidget);
    assert.isTrue(linkWidget.classList.contains('flex-none'));
    assert.strictEqual(linkWidget.querySelector('.devtools-link')?.textContent, 'foo.js:10');
    assert.isNull(frameElements[1].querySelector('devtools-widget'));
  });

  it('navigates between stack frames on ArrowDown and ArrowUp keydown', () => {
    const target = document.createElement('div');
    renderElementIntoDOM(target);
    const frames: NonNullable<Profiler.HeapSnapshotView.HeapAllocationStackViewInput['frames']> = [
      {functionName: 'allocateFoo', scriptName: 'foo.js', scriptId: 1, line: 10, column: 5},
      {functionName: '', scriptName: 'bar.js', scriptId: 0, line: 20, column: 1},
    ];

    ALLOCATION_STACK_DEFAULT_VIEW({frames, target: null}, undefined, target);
    const frameElements = target.querySelectorAll<HTMLElement>('.stack-frame');
    frameElements[0].focus();
    frameElements[0].dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowDown', bubbles: true}));

    assert.strictEqual(frameElements[0].tabIndex, -1);
    assert.strictEqual(frameElements[1].tabIndex, 0);
    assert.strictEqual(document.activeElement, frameElements[1]);

    frameElements[1].dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowUp', bubbles: true}));

    assert.strictEqual(frameElements[0].tabIndex, 0);
    assert.strictEqual(frameElements[1].tabIndex, -1);
    assert.strictEqual(document.activeElement, frameElements[0]);
  });

  describe('HeapSnapshotStatisticsView', () => {
    it('projects total and records to the view', async () => {
      const view = createViewFunctionStub(HeapSnapshotStatisticsView);
      const element = document.createElement('div');
      const statsView = new HeapSnapshotStatisticsView(element, view);
      assert.strictEqual(statsView.element, element);
      sinon.assert.notCalled(view);

      renderElementIntoDOM(statsView);
      assert.strictEqual((await view.nextInput).pieChartData.total, 0);

      const slices = [{value: 512, color: 'red', title: 'Code'}];
      statsView.setTotalAndRecords(512, slices);
      let input = await view.nextInput;
      assert.strictEqual(input.pieChartData.total, 512);
      assert.deepEqual(input.pieChartData.slices, slices);

      statsView.total = 1024;
      input = await view.nextInput;
      assert.strictEqual(input.pieChartData.total, 1024);

      const nextSlices = [{value: 1024, color: 'blue', title: 'Objects'}];
      statsView.records = nextSlices;
      input = await view.nextInput;
      assert.deepEqual(input.pieChartData.slices, nextSlices);

      statsView.detach();
    });
  });

  describe('HeapAllocationStackView', () => {
    it('supports HTMLElement constructor overload and updates heapProfilerModel', async () => {
      const target = createTarget();
      const heapProfilerModel = target.model(SDK.HeapProfilerModel.HeapProfilerModel);
      assert.exists(heapProfilerModel);

      const view = createViewFunctionStub(HeapAllocationStackView);
      const element = document.createElement('div');
      const stackView = new HeapAllocationStackView(element, view);
      assert.strictEqual(stackView.element, element);
      assert.isNull(stackView.heapProfilerModel);
      stackView.heapProfilerModel = heapProfilerModel;
      renderElementIntoDOM(stackView);
      assert.strictEqual((await view.nextInput).target, target);
      stackView.detach();
    });

    it('supports HeapProfilerModel constructor overload', async () => {
      const target = createTarget();
      const heapProfilerModel = target.model(SDK.HeapProfilerModel.HeapProfilerModel);
      assert.exists(heapProfilerModel);

      const view = createViewFunctionStub(HeapAllocationStackView);
      const stackView = new HeapAllocationStackView(heapProfilerModel, view);
      renderElementIntoDOM(stackView);
      assert.strictEqual((await view.nextInput).target, target);
      stackView.detach();
    });

    it('resolves allocation stack and ignores stale responses after clear', async () => {
      const view = createViewFunctionStub(HeapAllocationStackView);
      const stackView = new HeapAllocationStackView(null, view);
      renderElementIntoDOM(stackView);
      assert.isUndefined((await view.nextInput).frames);

      const frames: HeapSnapshotModel.HeapSnapshotModel.AllocationStackFrame[] = [
        {functionName: 'fn', scriptName: 'a.js', scriptId: 1, line: 1, column: 1},
      ];
      const {promise, resolve} =
          Promise.withResolvers<HeapSnapshotModel.HeapSnapshotModel.AllocationStackFrame[]|null>();
      const snapshot = sinon.createStubInstance(HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProxy);
      snapshot.allocationStack.returns(promise);

      const loadPromise = stackView.setAllocatedObject(snapshot, 42);
      stackView.clear();
      resolve(frames);
      await loadPromise;
      await stackView.updateComplete;
      assert.isUndefined(view.input.frames);

      const secondPromise = Promise.resolve(frames);
      snapshot.allocationStack.returns(secondPromise);
      await stackView.setAllocatedObject(snapshot, 43);
      assert.deepEqual((await view.nextInput).frames, frames);

      stackView.clear();
      assert.isUndefined((await view.nextInput).frames);
      stackView.detach();
    });
  });
});

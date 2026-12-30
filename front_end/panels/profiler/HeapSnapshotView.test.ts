// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as HeapSnapshotModel from '../../models/heap_snapshot/heap_snapshot.js';
import {raf, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {createTarget} from '../../testing/EnvironmentHelpers.js';
import {spyCall} from '../../testing/ExpectStubCall.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {MockCDPConnection} from '../../testing/MockCDPConnection.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {registerTestTeardown} from '../../testing/TestTeardown.js';
import {createViewFunctionStub} from '../../testing/ViewFunctionHelpers.js';
import * as UI from '../../ui/legacy/legacy.js';

import * as Profiler from './profiler.js';

describe('HeapSnapshotView', () => {
  setupLocaleHooks();
  setupRuntimeHooks();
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

  describe('Summary search by @<id>', () => {
    /**
     * Generates a synthetic V8 heap snapshot matching the legacy `createHeapSnapshot(200, 100)`
     * layout: `root` (@1), `(GC roots)` (@3), `Window` (@5), and `instanceCount` pairs of
     * `B` -> `A` nodes with deterministic IDs starting at `firstId`.
     */
    function createHeapSnapshotJson(instanceCount: number, firstId: number): string {
      let seed = 881669;
      function pseudoRandom(limit: number): number {
        seed = seed * 355109 + 153763 >> 2 & 65535;
        return seed % limit;
      }

      const nodeFieldCount = 7;
      const objectType = 3;
      const syntheticType = 9;
      const elementEdge = 1;
      const propertyEdge = 2;
      const shortcutEdge = 5;

      const nodes: number[] = [
        objectType, 0, 1, 0, 0, 0, 2, syntheticType, 1, 3, 0, 0, 0, 1, objectType, 2, 5, 20, 0, 0, instanceCount,
      ];
      const edges: number[] = [
        elementEdge,
        0,
        nodeFieldCount,
        shortcutEdge,
        1,
        2 * nodeFieldCount,
        elementEdge,
        0,
        2 * nodeFieldCount,
      ];
      for (let i = 0; i < instanceCount; ++i) {
        edges.push(elementEdge, i, (3 + 2 * i) * nodeFieldCount);
      }
      for (let i = 0; i < instanceCount; ++i) {
        const sizeOfB = pseudoRandom(20) + 1;
        nodes.push(objectType, 3, firstId++, sizeOfB, 0, 0, 1);
        edges.push(propertyEdge, 5, (4 + 2 * i) * nodeFieldCount);
        const sizeOfA = pseudoRandom(50) + 1;
        nodes.push(objectType, 4, firstId++, sizeOfA, 0, 0, 1);
        edges.push(propertyEdge, 5, (4 + 2 * i) * nodeFieldCount);
      }

      const nodeTypes = [
        'hidden',
        'array',
        'string',
        'object',
        'code',
        'closure',
        'regexp',
        'number',
        'native',
        'synthetic',
        'bigint',
      ];
      const edgeTypes = ['context', 'element', 'property', 'internal', 'hidden', 'shortcut', 'weak'];

      const rawSnapshot = {
        snapshot: {
          meta: {
            node_fields: ['type', 'name', 'id', 'self_size', 'retained_size', 'dominator', 'edge_count'],
            node_types: [nodeTypes, 'string', 'number', 'number', 'number', 'number', 'number'],
            edge_fields: ['type', 'name_or_index', 'to_node'],
            edge_types: [edgeTypes, 'string_or_number', 'node'],
          },
          extra_native_bytes: 0,
          edge_count: 3 + 3 * instanceCount,
          node_count: 3 + 2 * instanceCount,
        },
        nodes,
        edges,
        locations: [] as number[],
        strings: ['root', '(GC roots)', 'Window', 'B', 'A', 'a'],
      };

      return JSON.stringify(rawSnapshot);
    }

    function selectedInstanceRow(view: Profiler.HeapSnapshotView.HeapSnapshotView):
        {name: string|null, id: string|null}|null {
      const row = view.contentElement.querySelector('[slot="main"] .data-grid tbody tr.selected');
      if (!row) {
        return null;
      }
      return {
        name: row.querySelector('.value')?.textContent ?? null,
        id: row.querySelector('.object-value-id')?.textContent ?? null,
      };
    }

    function firstRetainerRow(view: Profiler.HeapSnapshotView.HeapSnapshotView):
        {prefix: string|null, name: string|null, id: string|null}|null {
      const cell = view.contentElement.querySelector('.retaining-paths-view .data-grid tbody td.object-column');
      if (!cell) {
        return null;
      }
      return {
        prefix: cell.querySelector('.property-name')?.textContent ?? null,
        name: cell.querySelector('.value')?.textContent ?? null,
        id: cell.querySelector('.object-value-id')?.textContent ?? null,
      };
    }

    async function searchById(
        view: Profiler.HeapSnapshotView.HeapSnapshotView,
        query: string,
        waitForWorkerIdle: () => Promise<void>,
        ): Promise<void> {
      view.performSearch(new UI.SearchableView.SearchConfig(query, false, false, false), true);
      await view.searchThrottler.processCompleted;
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();
      await waitForWorkerIdle();
    }

    interface LoadedSummaryViewContext {
      view: Profiler.HeapSnapshotView.HeapSnapshotView;
      snapshotProxy: HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProxy;
      waitForWorkerIdle: () => Promise<void>;
    }

    async function createLoadedSummaryView(): Promise<LoadedSummaryViewContext> {
      const workerProto = HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotWorkerProxy.prototype;
      const originalCallMethod = workerProto.callMethod;
      const pendingWorkerCalls = new Set<Promise<void>>();
      const callMethodStub = sinon.stub(workerProto, 'callMethod')
                                 .callsFake(function(this: HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotWorkerProxy,
                                                     callback, objectId, methodName, ...methodArguments) {
                                   if (!callback) {
                                     originalCallMethod.call(this, null, objectId, methodName, ...methodArguments);
                                     return;
                                   }
                                   const {promise, resolve} = Promise.withResolvers<void>();
                                   pendingWorkerCalls.add(promise);
                                   originalCallMethod.call(
                                       this,
                                       (error, result) => {
                                         try {
                                           callback(error, result);
                                         } finally {
                                           pendingWorkerCalls.delete(promise);
                                           resolve();
                                         }
                                       },
                                       objectId,
                                       methodName,
                                       ...methodArguments,
                                   );
                                 });
      registerTestTeardown(() => {
        callMethodStub.restore();
      });

      async function waitForWorkerIdle(): Promise<void> {
        while (pendingWorkerCalls.size > 0) {
          await Promise.all([...pendingWorkerCalls]);
          await UI.Widget.Widget.allUpdatesComplete;
          await raf();
        }
      }

      const profileType = new HeapSnapshotProfileType();
      const profile = new HeapProfileHeader(null, profileType, 'Snapshot 1');
      profileType.addProfile(profile);
      registerTestTeardown(async () => {
        await waitForWorkerIdle();
        profileType.removeProfile(profile);
      });

      const view = createView(profile);
      const summaryLoaded = spyCall(view, 'updateFilterSummaryText');
      const statisticsLoaded = spyCall(view, 'retrieveStatistics').then(({result}) => result);
      const nativeContextsLoaded = spyCall(view, 'updateNativeContextFilters').then(({result}) => result);
      renderElementIntoDOM(view);

      const loadError =
          await profile.loadFromFile(new File([createHeapSnapshotJson(200, 100)], 'snapshot.heapsnapshot'));
      assert.isNull(loadError);
      const snapshotProxy = await profile.loadPromise;
      await Promise.all([summaryLoaded, statisticsLoaded, nativeContextsLoaded]);
      await UI.Widget.Widget.allUpdatesComplete;
      await waitForWorkerIdle();
      return {view, snapshotProxy, waitForWorkerIdle};
    }

    async function revealAndAssertInstance(
        {view, snapshotProxy, waitForWorkerIdle}: LoadedSummaryViewContext,
        id: string,
        expectedId: number,
        expectedClass: string,
        expectedRetainer: {prefix: string|null, name: string|null, id: string|null},
        ): Promise<Profiler.HeapSnapshotGridNodes.HeapSnapshotInstanceNode> {
      const selectRevealedNodeSpy = sinon.spy(view, 'selectRevealedNode');
      const retainersIgnoredChecked =
          spyCall(snapshotProxy, 'areNodesIgnoredInRetainersView').then(({result}) => result);
      const retainersPrototype = Profiler.HeapSnapshotDataGrids.HeapSnapshotRetainmentDataGrid.prototype;
      const originalSetRetainmentDataSource = retainersPrototype.setDataSource;
      const {promise: retainersLoaded, resolve: resolveRetainersLoaded} =
          Promise.withResolvers<Parameters<typeof originalSetRetainmentDataSource>>();
      const retainersStub =
          sinon.stub(retainersPrototype, 'setDataSource')
              .callsFake(function(this: Profiler.HeapSnapshotDataGrids.HeapSnapshotRetainmentDataGrid, ...args) {
                retainersStub.restore();
                const result = originalSetRetainmentDataSource.apply(this, args);
                const sortingDone =
                    this.once(Profiler.HeapSnapshotDataGrids.HeapSnapshotSortableDataGridEvents.SortingComplete);
                const expandDone = this.once(
                    Profiler.HeapSnapshotDataGrids.HeapSnapshotSortableDataGridEvents.ExpandRetainersComplete);
                resolveRetainersLoaded(Promise.all([result, sortingDone, expandDone]).then(() => args));
                return result;
              });
      registerTestTeardown(() => {
        retainersStub.restore();
      });

      try {
        await searchById(view, id, waitForWorkerIdle);

        sinon.assert.calledOnce(selectRevealedNodeSpy);
        const revealedNode = selectRevealedNodeSpy.firstCall.args[0];
        assert.instanceOf(revealedNode, Profiler.HeapSnapshotGridNodes.HeapSnapshotInstanceNode);
        assert.strictEqual(revealedNode.snapshotNodeId, expectedId);
        assert.instanceOf(revealedNode.parent, Profiler.HeapSnapshotGridNodes.HeapSnapshotConstructorNode);
        assert.strictEqual(revealedNode.parent.name, expectedClass);
        assert.isTrue(revealedNode.selected);
        assert.lengthOf(view.contentElement.querySelectorAll('[slot="main"] .data-grid tbody tr.selected'), 1);
        assert.deepEqual(selectedInstanceRow(view), {name: expectedClass, id});

        const [retainersArgs] = await Promise.all([retainersLoaded, retainersIgnoredChecked]);
        await waitForWorkerIdle();
        assert.strictEqual(retainersArgs[0], snapshotProxy);
        assert.strictEqual(retainersArgs[1], revealedNode.snapshotNodeIndex);
        assert.strictEqual(retainersArgs[2], expectedId);
        assert.deepEqual(firstRetainerRow(view), expectedRetainer);
        return revealedNode;
      } finally {
        selectRevealedNodeSpy.restore();
      }
    }

    it('does not reveal the hidden root node @1', async () => {
      const {view, waitForWorkerIdle} = await createLoadedSummaryView();
      const selectRevealedNodeSpy = sinon.spy(view, 'selectRevealedNode');

      await searchById(view, '@1', waitForWorkerIdle);

      sinon.assert.calledOnceWithExactly(selectRevealedNodeSpy, null);
    });

    it('ignores non-numeric @a queries without calling selectRevealedNode', async () => {
      const {view, waitForWorkerIdle} = await createLoadedSummaryView();
      const selectRevealedNodeSpy = sinon.spy(view, 'selectRevealedNode');

      await searchById(view, '@a', waitForWorkerIdle);

      sinon.assert.notCalled(selectRevealedNodeSpy);
    });

    it('passes null to selectRevealedNode when @999 is missing from the snapshot', async () => {
      const {view, waitForWorkerIdle} = await createLoadedSummaryView();
      const selectRevealedNodeSpy = sinon.spy(view, 'selectRevealedNode');

      await searchById(view, '@999', waitForWorkerIdle);

      sinon.assert.calledOnceWithExactly(selectRevealedNodeSpy, null);
    });

    it('reveals and selects @101 in class A beyond the first 100 sorted nodes', async () => {
      const context = await createLoadedSummaryView();
      await revealAndAssertInstance(context, '@101', 101, 'A', {prefix: 'a', name: 'B', id: '@100'});
    });

    it('reveals and selects @100 and then @400 in the same class B constructor', async () => {
      const context = await createLoadedSummaryView();
      const first = await revealAndAssertInstance(context, '@100', 100, 'B', {prefix: '[0]', name: 'Window', id: '@5'});
      const firstParent = first.parent as Profiler.HeapSnapshotGridNodes.HeapSnapshotConstructorNode;
      const second =
          await revealAndAssertInstance(context, '@400', 400, 'B', {prefix: '[150]', name: 'Window', id: '@5'});
      assert.strictEqual(second.parent, firstParent);
      assert.include(firstParent.allChildren(), first);
      assert.isFalse(first.selected);
      assert.isTrue(second.selected);
    });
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
         const {presenter, view} = createStubbedPresenter({
           output: {
             connectToolbarControls,
             resetRetainers,
             setConstructorSelectionRange,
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

    it('searches snapshot proxy, updates match counts, and reveals matching result', async () => {
      const nodeFilter = new HeapSnapshotModel.HeapSnapshotModel.NodeFilter();
      const getNodeFilter = sinon.stub().withArgs(PerspectiveType.SUMMARY).returns(nodeFilter);
      const revealedNode = sinon.createStubInstance(Profiler.HeapSnapshotGridNodes.HeapSnapshotGridNode);
      const revealObjectById = sinon.stub().withArgs(PerspectiveType.SUMMARY, '5').resolves(revealedNode);
      const {presenter, profile, view} = createStubbedPresenter({
        output: {
          getNodeFilter,
          revealObjectById,
        },
      });
      await view.nextInput;

      const snapshotProxy = sinon.createStubInstance(HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProxy);
      const searchConfig =
          new HeapSnapshotModel.HeapSnapshotModel.SearchConfig('window', false, false, false, true, false);
      snapshotProxy.search.withArgs(searchConfig, nodeFilter).resolves([5]);
      profile.snapshotProxy = snapshotProxy;

      const searchableView = sinon.createStubInstance(UI.SearchableView.SearchableView);
      presenter.setSearchableView(searchableView);

      await presenter.performSearchInternal(searchConfig);

      sinon.assert.calledOnceWithExactly(snapshotProxy.search, searchConfig, nodeFilter);
      sinon.assert.calledOnceWithExactly(searchableView.updateSearchMatchesCount, 1);
      sinon.assert.calledOnceWithExactly(searchableView.updateCurrentMatchIndex, 0);
      sinon.assert.calledOnceWithExactly(revealObjectById, PerspectiveType.SUMMARY, '5');
      sinon.assert.calledOnce(revealedNode.select);

      presenter.detach();
      presenter.dispose();
    });

    it('reports zero matches and does not reveal a node when search returns no results', async () => {
      const nodeFilter = new HeapSnapshotModel.HeapSnapshotModel.NodeFilter();
      const getNodeFilter = sinon.stub().withArgs(PerspectiveType.SUMMARY).returns(nodeFilter);
      const revealObjectById = sinon.stub();
      const {presenter, profile, view} = createStubbedPresenter({
        output: {
          getNodeFilter,
          revealObjectById,
        },
      });
      await view.nextInput;

      const snapshotProxy = sinon.createStubInstance(HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProxy);
      const searchConfig =
          new HeapSnapshotModel.HeapSnapshotModel.SearchConfig('foo', false, false, false, true, false);
      snapshotProxy.search.withArgs(searchConfig, nodeFilter).resolves([]);
      profile.snapshotProxy = snapshotProxy;

      const searchableView = sinon.createStubInstance(UI.SearchableView.SearchableView);
      presenter.setSearchableView(searchableView);

      await presenter.performSearchInternal(searchConfig);

      sinon.assert.calledOnceWithExactly(snapshotProxy.search, searchConfig, nodeFilter);
      sinon.assert.calledOnceWithExactly(searchableView.updateSearchMatchesCount, 0);
      sinon.assert.calledOnceWithExactly(searchableView.updateCurrentMatchIndex, -1);
      sinon.assert.notCalled(revealObjectById);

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

  describe('HeapSnapshot loader', () => {
    const HEAP_SNAPSHOT_MOCK_RAW = {
      snapshot: {
        meta: {
          node_fields: ['type', 'name', 'id', 'self_size', 'retained_size', 'dominator', 'edge_count'],
          node_types: [['hidden', 'object'], '', '', '', '', '', ''],
          edge_fields: ['type', 'name_or_index', 'to_node'],
          edge_types: [['element', 'property', 'shortcut'], '', ''],
          location_fields: ['object_index', 'script_id', 'line', 'column'],
          trace_function_info_fields: ['function_id', 'name', 'script_name', 'script_id', 'line', 'column'],
          trace_node_fields: ['id', 'function_info_index', 'count', 'size', 'children'],
        },
        node_count: 6,
        edge_count: 7,
        trace_function_count: 1,
      },
      nodes: [
        0, 0, 1, 0, 20, 0, 2, 1, 1, 2, 2, 2, 0,  2, 1, 2, 3, 3, 8, 0,  2,
        1, 3, 4, 4, 10, 0, 1, 1, 4, 5, 5, 5, 14, 0, 1, 5, 6, 6, 6, 21, 0,
      ],
      edges: [1, 6, 7, 1, 7, 14, 0, 1, 14, 1, 8, 21, 1, 9, 21, 1, 10, 28, 1, 11, 35],
      trace_function_infos: [0, 2, 1, 0, 0, 0],
      trace_tree: [1, 0, 0, 0, []],
      locations: [0, 1, 2, 3, 18, 2, 3, 4],
      strings: ['', 'A', 'B', 'C', 'D', 'E', 'a', 'b', 'ac', 'bc', 'bd', 'ce'],
    };
    const sourceStringified = JSON.stringify(HEAP_SNAPSHOT_MOCK_RAW);
    const partSize = sourceStringified.length >> 3;

    let activeProfileType: Profiler.HeapSnapshotView.HeapSnapshotProfileType|null = null;

    function createProfileType(): Profiler.HeapSnapshotView.HeapSnapshotProfileType {
      const profileType = new HeapSnapshotProfileType();
      activeProfileType = profileType;
      return profileType;
    }

    afterEach(() => {
      activeProfileType?.reset();
      activeProfileType = null;
    });

    function setupMockHeapProfilerConnection(progressValues: number[]): SDK.HeapProfilerModel.HeapProfilerModel {
      const connection = new MockCDPConnection();
      connection.setSuccessHandler('HeapProfiler.enable', () => ({}));
      connection.setSuccessHandler('HeapProfiler.takeHeapSnapshot', params => {
        if (params?.reportProgress) {
          for (const done of progressValues) {
            connection.dispatchEvent('HeapProfiler.reportHeapSnapshotProgress',
                                     {done, total: 100, finished: done === 100}, undefined);
          }
        }
        for (let i = 0, l = sourceStringified.length; i < l; i += partSize) {
          connection.dispatchEvent('HeapProfiler.addHeapSnapshotChunk',
                                   {chunk: sourceStringified.slice(i, i + partSize)}, undefined);
        }
        return {};
      });
      const target = createTarget({connection});
      const heapProfilerModel = target.model(SDK.HeapProfilerModel.HeapProfilerModel);
      assert.exists(heapProfilerModel);
      UI.Context.Context.instance().setFlavor(SDK.HeapProfilerModel.HeapProfilerModel, heapProfilerModel);
      return heapProfilerModel;
    }

    it('exposes heap snapshot profile type metadata', () => {
      const profileType = createProfileType();

      assert.strictEqual(profileType.fileExtension(), '.heapsnapshot');
      assert.strictEqual(profileType.buttonTooltip, 'Take heap snapshot');
      assert.isTrue(profileType.isInstantProfile());
      assert.strictEqual(profileType.treeItemTitle, 'Heap snapshots');
      assert.strictEqual(profileType.description,
                         'See the memory distribution of JavaScript objects and related DOM nodes');
    });

    it('saves a captured heap snapshot to a file with identical serialized JSON', async () => {
      const profileType = createProfileType();

      const {promise: blobPromise, resolve: resolveBlob} = Promise.withResolvers<Blob>();
      const {promise: clickPromise, resolve: resolveClick} = Promise.withResolvers<string>();

      sinon.stub(URL, 'createObjectURL').callsFake(obj => {
        assert.instanceOf(obj, Blob);
        resolveBlob(obj);
        return 'blob:mock-url';
      });
      const revokeObjectURLSpy = sinon.spy(URL, 'revokeObjectURL');
      const clickStub = sinon.stub(HTMLAnchorElement.prototype, 'click').callsFake(function(this: HTMLAnchorElement) {
        resolveClick(this.download);
      });

      const heapProfilerModel = setupMockHeapProfilerConnection([50, 100]);
      const statusUpdates: Array<string|null> = [];
      const {promise: headerPromise, resolve: resolveHeader} =
          Promise.withResolvers<Profiler.ProfileHeader.ProfileHeader>();
      profileType.addEventListener(Profiler.ProfileHeader.ProfileEvents.ADD_PROFILE_HEADER, event => {
        resolveHeader(event.data);
        event.data.addEventListener(Profiler.ProfileHeader.Events.UPDATE_STATUS, statusEvent => {
          statusUpdates.push(statusEvent.data.subtitle);
        });
      });

      const snapshotReceivedPromise =
          profileType.once(Profiler.HeapSnapshotView.HeapSnapshotProfileTypeEvents.SNAPSHOT_RECEIVED);
      await profileType.takeHeapSnapshot();
      const profileHeader = await headerPromise;
      assert.instanceOf(profileHeader, HeapProfileHeader);

      assert.strictEqual(profileHeader.heapProfilerModel(), heapProfilerModel);
      assert.strictEqual(profileHeader.profileType(), profileType);
      assert.include(profileType.getProfiles(), profileHeader);
      assert.includeMembers(statusUpdates, ['Snapshotting…', '50%', '100%', 'Loading…']);

      await profileHeader.saveToFile();
      const [capturedBlob, capturedDownloadName] = await Promise.all([blobPromise, clickPromise]);
      await snapshotReceivedPromise;

      const savedSnapshotData = await capturedBlob.text();
      assert.strictEqual(savedSnapshotData, sourceStringified);
      assert.match(capturedDownloadName, /^Heap-\d{8}T\d{6}\.heapsnapshot$/);
      sinon.assert.calledOnce(clickStub);
      sinon.assert.calledOnceWithExactly(revokeObjectURLSpy, 'blob:mock-url');
      assert.isEmpty(Common.Console.Console.instance().messages());
    });

    it('loads a heap snapshot from a File through the worker', async () => {
      const profileType = createProfileType();

      const snapshotReceivedPromise =
          profileType.once(Profiler.HeapSnapshotView.HeapSnapshotProfileTypeEvents.SNAPSHOT_RECEIVED);
      const file = new File([sourceStringified], 'mock.heapsnapshot', {type: 'text/plain'});

      const loadError = await profileType.loadFromFile(file);
      assert.isNull(loadError);

      const loadedProfile = await snapshotReceivedPromise;
      assert.instanceOf(loadedProfile, HeapProfileHeader);
      assert.isNull(loadedProfile.heapProfilerModel());
      assert.strictEqual(loadedProfile.title, 'mock');
      assert.isTrue(loadedProfile.fromFile());
      assert.isFalse(loadedProfile.canSaveToFile());
      const snapshotProxy = await loadedProfile.loadPromise;
      assert.strictEqual(snapshotProxy.nodeCount, 6);
      assert.isEmpty(Common.Console.Console.instance().messages());
    });

    it('reports a captured heap snapshot as saveable rather than loaded from file', async () => {
      const profileType = createProfileType();
      setupMockHeapProfilerConnection([100]);

      const snapshotReceivedPromise =
          profileType.once(Profiler.HeapSnapshotView.HeapSnapshotProfileTypeEvents.SNAPSHOT_RECEIVED);
      await profileType.takeHeapSnapshot();

      const receivedProfile = await snapshotReceivedPromise;
      assert.instanceOf(receivedProfile, HeapProfileHeader);
      assert.isFalse(receivedProfile.fromFile());
      assert.isTrue(receivedProfile.canSaveToFile());
      assert.strictEqual(receivedProfile.title, 'Snapshot 1');
      assert.strictEqual((await receivedProfile.loadPromise).nodeCount, 6);
      assert.isEmpty(Common.Console.Console.instance().messages());
    });
  });
});

// Copyright 2023 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import * as Host from '../../core/host/host.js';
import * as Platform from '../../core/platform/platform.js';
import * as AIAssistance from '../../models/ai_assistance/ai_assistance.js';
import * as Bindings from '../../models/bindings/bindings.js';
import * as CommentManager from '../../models/comment_manager/comment_manager.js';
import * as Trace from '../../models/trace/trace.js';
import * as Workspace from '../../models/workspace/workspace.js';
import * as TraceBounds from '../../services/trace_bounds/trace_bounds.js';
import {assertNoAxeViolations} from '../../testing/AxeHelpers.js';
import {
  assertScreenshot,
  dispatchClickEvent,
  doubleRaf,
  raf,
  renderElementIntoDOM,
  setTestUniverseForWidgets,
} from '../../testing/DOMHelpers.js';
import {registerTestTeardown, updateHostConfig} from '../../testing/EnvironmentHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {setupSettingsHooks} from '../../testing/SettingsHelpers.js';
import {TestUniverse} from '../../testing/TestUniverse.js';
import {
  allThreadEntriesInTrace,
  FakeFlameChartProvider,
  makeCompleteEvent,
  microsecondsTraceWindow,
  MockFlameChartDelegate,
  renderWidgetInVbox,
} from '../../testing/TraceHelpers.js';
import {TraceLoader} from '../../testing/TraceLoader.js';
import {createViewFunctionStub} from '../../testing/ViewFunctionHelpers.js';
import * as PerfUI from '../../ui/legacy/components/perf_ui/perf_ui.js';
import * as UI from '../../ui/legacy/legacy.js';
import {html, render} from '../../ui/lit/lit.js';

import * as Overlays from './overlays/overlays.js';
import * as Timeline from './timeline.js';

const {urlString} = Platform.DevToolsPath;

class MockViewDelegate implements Timeline.TimelinePanel.TimelineModeViewDelegate {
  selection: Timeline.TimelineSelection.TimelineSelection|null = null;
  select(selection: Timeline.TimelineSelection.TimelineSelection|null): void {
    this.selection = selection;
  }
  set3PCheckboxDisabled(_disabled: boolean): void {
  }
  selectEntryAtTime(_events: Trace.Types.Events.Event[]|null, _time: number): void {
  }
  zoomEvent(_event: Trace.Types.Events.Event): void {
  }
  highlightEvent(_event: Trace.Types.Events.Event|null): void {
  }
  element = document.createElement('div');
}

function clearPersistTrackConfigSettings() {
  const mainGroupSetting =
      Common.Settings.Settings.instance().createSetting<PerfUI.FlameChart.PersistedGroupConfig[]|null>(
          'timeline-persisted-main-flamechart-track-config', null);
  const networkGroupSetting =
      Common.Settings.Settings.instance().createSetting<PerfUI.FlameChart.PersistedGroupConfig[]|null>(
          'timeline-persisted-network-flamechart-track-config', null);

  // In case they already existed and need clearing out.
  mainGroupSetting.set(null);
  networkGroupSetting.set(null);
}

async function waitForWidgetSizeToUpdate(flameChartView: Timeline.TimelineFlameChartView.TimelineFlameChartView):
    Promise<void> {
  const mainChart = flameChartView.getMainFlameChart();
  const networkChart = flameChartView.getNetworkFlameChart();

  // The flame charts resize their canvases in a scheduled widget update.
  await UI.Widget.Widget.allUpdatesComplete;

  const expectedMainWidth = Math.round(1500 * (window.devicePixelRatio || 1));
  assert.strictEqual(mainChart.getCanvas().width, expectedMainWidth);
  const expectedNetworkWidth = networkChart.offsetWidth > 0 ? expectedMainWidth : 0;
  assert.strictEqual(networkChart.getCanvas().width, expectedNetworkWidth);
}

describe('TimelineFlameChartView', function() {
  setupLocaleHooks();
  setupSettingsHooks();
  setupRuntimeHooks();

  let universe: TestUniverse;
  const activeWidgets: UI.Widget.Widget[] = [];

  beforeEach(() => {
    universe = new TestUniverse();
    UI.ZoomManager.ZoomManager.instance({
      forceNew: true,
      win: window,
      frontendHost: Host.InspectorFrontendHost.InspectorFrontendHostInstance,
    });
    registerTestTeardown(() => UI.ZoomManager.ZoomManager.removeInstance());
    sinon.stub(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding, 'instance')
        .returns(universe.debuggerWorkspaceBinding);
    sinon.stub(Bindings.CSSWorkspaceBinding.CSSWorkspaceBinding, 'instance').returns(universe.cssWorkspaceBinding);
    sinon.stub(Workspace.IgnoreListManager.IgnoreListManager, 'instance').returns(universe.ignoreListManager);
    const actionRegistryInstance = UI.ActionRegistry.ActionRegistry.instance({forceNew: true});
    UI.ShortcutRegistry.ShortcutRegistry.instance({forceNew: true, actionRegistry: actionRegistryInstance});
  });

  afterEach(async () => {
    for (const widget of activeWidgets.splice(0)) {
      widget.detach(/* overrideHideOnDetach= */ true);
    }
    await UI.Widget.Widget.allUpdatesComplete;
    // Avoid any group expansion state leaking across tests.
    clearPersistTrackConfigSettings();
  });

  function createFlameChartView(options?: {
    delegate?: Timeline.TimelinePanel.TimelineModeViewDelegate,
    commentManager?: CommentManager.CommentManager.CommentManager,
    view?: Timeline.TimelineFlameChartView.View,
  }): Timeline.TimelineFlameChartView.TimelineFlameChartView {
    const flameChartView = new Timeline.TimelineFlameChartView.TimelineFlameChartView(
        undefined, [options?.commentManager ?? new CommentManager.CommentManager.CommentManager()], options?.view);
    flameChartView.delegate = options?.delegate ?? new MockViewDelegate();
    return flameChartView;
  }

  describe('rendering', () => {
    beforeEach(() => {
      document.body.style.overflow = 'hidden';
      // Force a consistent layout width across all bots and OSes by replacing updateContentElementSize.
      // This prevents the native scrollbar width from unpredictably altering offsetWidth,
      // which scales the chart unpredictably on screenshots.
      sinon.stub(PerfUI.ChartViewport.ChartViewport.prototype, 'updateContentElementSize')
          .callsFake(function(this: PerfUI.ChartViewport.ChartViewport) {
            this.offsetWidth = this.element.offsetWidth;
            this.offsetHeight = this.element.offsetHeight;
            this.delegate.setSize(this.offsetWidth, this.offsetHeight);
          });
    });

    afterEach(() => {
      document.body.style.overflow = '';
    });
    beforeEach(() => {
      // We persist collapsed/expanded states across sessions, but we want to
      // make sure each test here does not impact others.
      Common.Settings.Settings.instance().createSetting('timeline-flamechart-network-view-group-expansion', {}).set({});
    });

    it('renders the network and other tracks in collapsed and expanded modes', async function() {
      const parsedTrace =
          await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz', {withModificationsManager: true});
      const mockViewDelegate = new MockViewDelegate();

      const flameChartView = createFlameChartView({delegate: mockViewDelegate});
      activeWidgets.push(flameChartView);
      flameChartView.updateCountersGraphToggle(false);  // don't care about the memory view in this test
      renderWidgetInVbox(flameChartView, {width: 1500, height: 2000});
      // IMPORTANT: order is important; for the flame chart view to render properly
      // it must be in the DOM before we set the model, so it can calculate and
      // set heights.
      flameChartView.setModel({parsedTrace, eventToRelatedInsightsMap: new Map()});

      // Most of the network content is in the first ~700ms of this trace
      const {min} = parsedTrace.data.Meta.traceBounds;
      const interestingRange = Trace.Helpers.Timing.milliToMicro(Trace.Types.Timing.Milli(700));
      const max = Trace.Types.Timing.Micro(min + interestingRange);
      const newBounds = microsecondsTraceWindow(min, max);
      TraceBounds.TraceBounds.BoundsManager.instance().setTimelineVisibleWindow(newBounds);

      await flameChartView.updateComplete;
      flameChartView.getMainFlameChart().hideHighlight();
      flameChartView.getNetworkFlameChart().hideHighlight();
      await waitForWidgetSizeToUpdate(flameChartView);
      flameChartView.getMainFlameChart().getCanvas().blur();
      flameChartView.getNetworkFlameChart().getCanvas().blur();
      await raf();
      await assertScreenshot('timeline/flamechart_view_network_collapsed.png');

      flameChartView.getNetworkFlameChart().toggleGroupExpand(0);
      await flameChartView.updateComplete;
      flameChartView.getMainFlameChart().hideHighlight();
      flameChartView.getNetworkFlameChart().hideHighlight();
      await waitForWidgetSizeToUpdate(flameChartView);
      flameChartView.getMainFlameChart().getCanvas().blur();
      flameChartView.getNetworkFlameChart().getCanvas().blur();
      await raf();
      await assertScreenshot('timeline/flamechart_view_network_expanded.png');
    });

    it('does not show the network track when there is no network request', async function() {
      const parsedTrace =
          await TraceLoader.traceEngine(this, 'slow-interaction-keydown.json.gz', {withModificationsManager: true});
      const mockViewDelegate = new MockViewDelegate();
      const flameChartView = createFlameChartView({delegate: mockViewDelegate});
      activeWidgets.push(flameChartView);
      renderWidgetInVbox(flameChartView, {width: 1500, height: 2000});
      flameChartView.setModel({parsedTrace, eventToRelatedInsightsMap: new Map()});
      await raf();
      flameChartView.updateCountersGraphToggle(false);
      await flameChartView.updateComplete;
      flameChartView.getMainFlameChart().hideHighlight();
      flameChartView.getNetworkFlameChart().hideHighlight();
      await waitForWidgetSizeToUpdate(flameChartView);
      flameChartView.getMainFlameChart().getCanvas().blur();
      flameChartView.getNetworkFlameChart().getCanvas().blur();
      await raf();
      await assertScreenshot('timeline/flamechart_view_no_network_events.png');
    });

    it('shows the details for a selected network event', async function() {
      const parsedTrace =
          await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz', {withModificationsManager: true});
      const mockViewDelegate = new MockViewDelegate();

      const flameChartView = createFlameChartView({delegate: mockViewDelegate});
      const searchableView = new UI.SearchableView.SearchableView(flameChartView, null);
      activeWidgets.push(searchableView);
      searchableView.setMinimumSize(0, 100);
      searchableView.hideWidget();
      flameChartView.setSearchableView(searchableView);
      flameChartView.updateCountersGraphToggle(false);  // don't care about the memory view in this test
      renderWidgetInVbox(searchableView, {width: 1500, height: 2000});
      // IMPORTANT: order is important; for the flame chart view to render properly
      // it must be in the DOM before we set the model, so it can calculate and
      // set heights.
      flameChartView.show(searchableView.element);
      flameChartView.setModel({parsedTrace, eventToRelatedInsightsMap: new Map()});
      flameChartView.getNetworkFlameChart().toggleGroupExpand(0);

      // Most of the network content is in the first ~700ms of this trace
      const {min} = parsedTrace.data.Meta.traceBounds;
      const interestingRange = Trace.Helpers.Timing.milliToMicro(Trace.Types.Timing.Milli(700));
      const max = Trace.Types.Timing.Micro(min + interestingRange);
      const newBounds = microsecondsTraceWindow(min, max);
      TraceBounds.TraceBounds.BoundsManager.instance().setTimelineVisibleWindow(newBounds);
      await raf();

      const networkRequest = parsedTrace.data.NetworkRequests.byTime.find(req => {
        return req.args.data.url === 'https://web.dev/js/app.js?v=fedf5fbe';
      });
      assert.isOk(networkRequest);
      const selection = Timeline.TimelineSelection.selectionFromEvent(networkRequest);
      await flameChartView.setSelectionAndReveal(selection);
      await flameChartView.updateComplete;
      flameChartView.getMainFlameChart().hideHighlight();
      flameChartView.getNetworkFlameChart().hideHighlight();
      await waitForWidgetSizeToUpdate(flameChartView);
      flameChartView.getMainFlameChart().getCanvas().blur();
      flameChartView.getNetworkFlameChart().getCanvas().blur();
      await raf();
      await assertScreenshot('timeline/timeline_with_network_selection.png');
    });

    it('shows the details for a selected main thread event', async function() {
      universe.createTarget();  // TimelineUIUtils will pick this up as the "root" target to translate stack traces.
      const parsedTrace =
          await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz', {withModificationsManager: true});
      const mockViewDelegate = new MockViewDelegate();

      const flameChartView = createFlameChartView({delegate: mockViewDelegate});
      const searchableView = new UI.SearchableView.SearchableView(flameChartView, null);
      activeWidgets.push(searchableView);
      searchableView.setMinimumSize(0, 100);
      searchableView.hideWidget();
      flameChartView.setSearchableView(searchableView);
      flameChartView.updateCountersGraphToggle(false);  // don't care about the memory view in this test
      renderWidgetInVbox(searchableView, {width: 1500, height: 2000});
      // IMPORTANT: order is important; for the flame chart view to render properly
      // it must be in the DOM before we set the model, so it can calculate and
      // set heights.
      flameChartView.show(searchableView.element);
      flameChartView.setModel({parsedTrace, eventToRelatedInsightsMap: new Map()});
      flameChartView.getNetworkFlameChart().toggleGroupExpand(0);

      // Most of the network content is in the first ~700ms of this trace
      const {min} = parsedTrace.data.Meta.traceBounds;
      const interestingRange = Trace.Helpers.Timing.milliToMicro(Trace.Types.Timing.Milli(700));
      const max = Trace.Types.Timing.Micro(min + interestingRange);
      const newBounds = microsecondsTraceWindow(min, max);
      TraceBounds.TraceBounds.BoundsManager.instance().setTimelineVisibleWindow(newBounds);
      await raf();

      // No particular reason to pick this event; it's just an event in the
      // main thread within the time bounds.
      const event = allThreadEntriesInTrace(parsedTrace).find(event => {
        return Trace.Types.Events.isTimerFire(event) && event.ts === 122411157276;
      });
      assert.isOk(event);
      const selection = Timeline.TimelineSelection.selectionFromEvent(event);
      await flameChartView.setSelectionAndReveal(selection);
      await flameChartView.updateComplete;
      flameChartView.getMainFlameChart().hideHighlight();
      flameChartView.getNetworkFlameChart().hideHighlight();
      await waitForWidgetSizeToUpdate(flameChartView);
      flameChartView.getMainFlameChart().getCanvas().blur();
      flameChartView.getNetworkFlameChart().getCanvas().blur();
      await raf();

      await assertScreenshot('timeline/timeline_with_main_thread_selection.png');
    });
  });

  it('knows if the current trace has got hidden tracks', async function() {
    const parsedTrace =
        await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz', {withModificationsManager: true});
    const mockViewDelegate = new MockViewDelegate();
    const flameChartView = createFlameChartView({delegate: mockViewDelegate});
    renderElementIntoDOM(flameChartView);
    await flameChartView.updateComplete;
    flameChartView.setModel({parsedTrace, eventToRelatedInsightsMap: new Map()});

    assert.isFalse(flameChartView.hasHiddenTracks());
    // Ensure it is true when something in the main flame chart is hidden
    flameChartView.getMainFlameChart().hideGroup(0);
    assert.isTrue(flameChartView.hasHiddenTracks());
    flameChartView.getMainFlameChart().showGroup(0);
    assert.isFalse(flameChartView.hasHiddenTracks());
    // Ensure it is true when something in the network chart is hidden
    // (users cannot technically achieve this via the UI, but in case they can
    // in the future let's explicitly check!)
    flameChartView.getNetworkFlameChart().hideGroup(0);
    assert.isTrue(flameChartView.hasHiddenTracks());
  });

  it('clears overlays and rebuilds cleanly when the model is cleared and set again', async function() {
    const parsedTrace =
        await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz', {withModificationsManager: true});
    const commentManager = new CommentManager.CommentManager.CommentManager();
    const flameChartView = createFlameChartView({commentManager});
    renderElementIntoDOM(flameChartView);
    flameChartView.setModel({parsedTrace, eventToRelatedInsightsMap: new Map()});

    const mainProvider = flameChartView.getMainDataProvider();
    const event = mainProvider.eventByIndex(0);
    assert.isOk(event);
    const traceEventKey = new Trace.EventsSerializer.EventsSerializer().keyForEvent(event);
    assert.isNotNull(traceEventKey);
    const {min, max} = parsedTrace.data.Meta.traceBounds;
    commentManager.createCommentThread({
      vePath: 'Panel: timeline > FlameChart: main',
      timeline: {
        traceId: `trace-${min}-${max}`,
        traceEventKey,
        entryName: event.name,
        startTimeMicro: event.ts,
        chartLocation: 'main',
      },
    },
                                       'Comment');
    await flameChartView.setSelectionAndReveal(Timeline.TimelineSelection.selectionFromEvent(event));

    assert.isNotEmpty(mainProvider.timelineData().groups);
    assert.isFalse(flameChartView.getNetworkDataProvider().isEmpty());
    const markerCountBeforeClear = flameChartView.overlays().overlaysOfType('TIMINGS_MARKER').length;
    assert.isAbove(markerCountBeforeClear, 0);
    assert.lengthOf(flameChartView.overlays().overlaysOfType('COMMENT_PIN'), 1);
    assert.lengthOf(flameChartView.overlays().overlaysOfType('ENTRY_SELECTED'), 1);

    await flameChartView.updateComplete;
    const countersSetModelSpy = sinon.spy(Timeline.CountersGraph.CountersGraph.prototype, 'setModel');
    const detailsSetModelSpy = sinon.spy(Timeline.TimelineDetailsView.TimelineDetailsPane.prototype, 'setModel');
    const commentSetTraceSpy =
        sinon.spy(Timeline.TimelineCommentController.TimelineCommentController.prototype, 'setParsedTrace');

    flameChartView.setModel(null);
    await flameChartView.updateComplete;
    assert.isEmpty(flameChartView.overlays().overlaysOfType('TIMINGS_MARKER'));
    assert.isEmpty(flameChartView.overlays().overlaysOfType('COMMENT_PIN'));
    assert.isEmpty(flameChartView.overlays().overlaysOfType('ENTRY_SELECTED'));
    assert.isEmpty(mainProvider.timelineData().groups);
    assert.isTrue(flameChartView.getNetworkDataProvider().isEmpty());
    sinon.assert.calledOnceWithExactly(countersSetModelSpy, null, null);
    sinon.assert.calledOnceWithExactly(detailsSetModelSpy, {
      parsedTrace: null,
      selectedEvents: null,
      eventToRelatedInsightsMap: null,
      entityMapper: null,
    });
    sinon.assert.calledOnceWithExactly(commentSetTraceSpy, null);

    flameChartView.rebuildDataForTrace({updateType: 'REDRAW_EXISTING_TRACE'});
    assert.isEmpty(flameChartView.overlays().overlaysOfType('TIMINGS_MARKER'));
    assert.isEmpty(mainProvider.timelineData().groups);

    flameChartView.setModel({parsedTrace, eventToRelatedInsightsMap: new Map()});
    assert.isNotEmpty(mainProvider.timelineData().groups);
    assert.isFalse(flameChartView.getNetworkDataProvider().isEmpty());
    assert.lengthOf(flameChartView.overlays().overlaysOfType('TIMINGS_MARKER'), markerCountBeforeClear);
    assert.lengthOf(flameChartView.overlays().overlaysOfType('COMMENT_PIN'), 1);

    await flameChartView.setSelectionAndReveal(Timeline.TimelineSelection.selectionFromEvent(event));
    assert.lengthOf(flameChartView.overlays().overlaysOfType('ENTRY_SELECTED'), 1);
  });

  it('can gather the visual track config to store as metadata', async function() {
    const parsedTrace =
        await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz', {withModificationsManager: true});
    const mockViewDelegate = new MockViewDelegate();
    const flameChartView = createFlameChartView({delegate: mockViewDelegate});
    renderElementIntoDOM(flameChartView);
    await flameChartView.updateComplete;
    flameChartView.setModel({parsedTrace, eventToRelatedInsightsMap: new Map()});

    const mainChart = flameChartView.getMainFlameChart();
    mainChart.hideGroup(0);
    // Can't do group one as that is the screenshots, which are nested under
    // "Frames", so we pick Group 2 (which is animations).
    mainChart.moveGroupDown(2);

    const networkChart = flameChartView.getNetworkFlameChart();
    networkChart.toggleGroupExpand(0);

    const visualMetadata = flameChartView.getPersistedConfigMetadata();

    assert.deepEqual(
        visualMetadata.network,
        [{expanded: true, hidden: false, originalIndex: 0, visualIndex: 0, trackName: 'Network'}]);

    assert.deepEqual(visualMetadata.main, [
      {expanded: false, hidden: true, originalIndex: 0, visualIndex: 0, trackName: 'Frames'},
      {
        expanded: false,
        hidden: false,
        originalIndex: 1,
        visualIndex: 1,
        // screenshots but it has no visible title
        trackName: '',
      },
      {expanded: false, hidden: false, originalIndex: 2, visualIndex: 3, trackName: 'Animations'},
      {expanded: true, hidden: false, originalIndex: 3, visualIndex: 2, trackName: 'Main — https://web.dev/'},
      {
        expanded: false,
        hidden: false,
        originalIndex: 4,
        visualIndex: 4,
        trackName:
            'Frame — https://shared-storage-demo-content-producer.web.app/paa/scripts/private-aggregation-test.html',
      },
      {expanded: false, hidden: false, originalIndex: 5, visualIndex: 5, trackName: 'Thread pool'},
      {expanded: false, hidden: false, originalIndex: 6, visualIndex: 6, trackName: 'Thread pool worker 1'},
      {expanded: false, hidden: false, originalIndex: 7, visualIndex: 7, trackName: 'Thread pool worker 2'},
      {expanded: false, hidden: false, originalIndex: 8, visualIndex: 8, trackName: 'Thread pool worker 3'},
      {expanded: false, hidden: false, originalIndex: 9, visualIndex: 9, trackName: 'Thread pool worker 4'},
      {expanded: false, hidden: false, originalIndex: 10, visualIndex: 10, trackName: 'Thread pool worker 5'},
      {expanded: false, hidden: false, originalIndex: 11, visualIndex: 11, trackName: 'StackSamplingProfiler'},
      {expanded: false, hidden: false, originalIndex: 12, visualIndex: 12, trackName: 'GPU'},
    ]);
  });

  it('does not apply visual config from a file', async function() {
    const parsedTrace =
        await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz', {withModificationsManager: true});

    const FROM_FILE_VISUAL_CONFIG_NETWORK: Trace.Types.File.TrackVisualConfig[] =
        [{expanded: true, hidden: false, originalIndex: 0, visualIndex: 0, trackName: 'Network'}];

    // Populate the in-memory setting to pretend the user has already modified
    // this trace's visual config.
    // Importantly for this test, this is a different setting to FAKE_VISUAL_CONFIG_NETWORK above.
    const networkGroupSetting =
        Common.Settings.Settings.instance().createSetting<PerfUI.FlameChart.PersistedGroupConfig[]|null>(
            'timeline-persisted-network-flamechart-track-config', null);
    const USER_VISUAL_CONFIG_NETWORK =
        {hidden: true, expanded: true, originalIndex: 0, visualIndex: 0, trackName: 'Network'};
    networkGroupSetting.set([USER_VISUAL_CONFIG_NETWORK]);

    // Now add network configuration to the metadata that we get from the trace file itself.
    const metadata: Trace.Types.File.MetaData = {
      ...parsedTrace.metadata,
      visualTrackConfig: {
        main: null,
        network: FROM_FILE_VISUAL_CONFIG_NETWORK,
      },
    };
    const mockViewDelegate = new MockViewDelegate();
    const flameChartView = createFlameChartView({delegate: mockViewDelegate});
    renderElementIntoDOM(flameChartView);
    flameChartView.setModel({parsedTrace: {...parsedTrace, metadata}, eventToRelatedInsightsMap: new Map()});

    const metadataInSetting = flameChartView.getPersistedConfigMetadata();
    assert.deepEqual(metadataInSetting, {main: null, network: [USER_VISUAL_CONFIG_NETWORK]});
  });

  it('fires an event when an entry label overlay is clicked', async function() {
    const parsedTrace =
        await TraceLoader.traceEngine(this, 'web-dev-modifications.json.gz', {withModificationsManager: true});
    const mockViewDelegate = new MockViewDelegate();

    const flameChartView = createFlameChartView({delegate: mockViewDelegate});
    const searchableView = new UI.SearchableView.SearchableView(flameChartView, null);
    activeWidgets.push(searchableView);
    searchableView.setMinimumSize(0, 100);
    searchableView.hideWidget();
    flameChartView.setSearchableView(searchableView);
    flameChartView.updateCountersGraphToggle(false);  // don't care about the memory view in this test
    renderWidgetInVbox(searchableView, {width: 1500, height: 2000});
    // IMPORTANT: order is important; for the flame chart view to render properly
    // it must be in the DOM before we set the model, so it can calculate and
    // set heights.
    flameChartView.show(searchableView.element);
    flameChartView.setModel({parsedTrace, eventToRelatedInsightsMap: new Map()});
    const modifications = Timeline.ModificationsManager.ModificationsManager.activeManager();
    assert.isOk(modifications);
    const labelAnnotation = modifications.getAnnotations().find(a => a.type === 'ENTRY_LABEL');
    assert.isOk(labelAnnotation);
    // This creates an active annotation in the UI and creates the overlay.
    const overlay = modifications.createAnnotation(labelAnnotation, {
      loadedFromFile: false,
      muteAriaNotifications: false,
    });
    flameChartView.addOverlay(overlay);
    await raf();
    await UI.Widget.Widget.allUpdatesComplete;
    const overlayElement = flameChartView.overlays().elementForOverlay(overlay);
    assert.isOk(overlayElement);
    const labelAnnotationClickedStub = sinon.stub();
    flameChartView.addEventListener(Timeline.TimelineFlameChartView.Events.ENTRY_LABEL_ANNOTATION_CLICKED, event => {
      labelAnnotationClickedStub(event.data.entry);
    });
    dispatchClickEvent(overlayElement);
    sinon.assert.calledOnceWithExactly(labelAnnotationClickedStub, labelAnnotation.entry);
  });

  it('restores focus to the entry label input after closing the AI consent dialog', async function() {
    updateHostConfig({
      devToolsAiGeneratedTimelineLabels: {
        enabled: true,
      },
      aidaAvailability: {
        enabled: true,
      },
    });
    Common.Settings.Settings.instance().createSetting('ai-annotations-enabled', false).set(false);
    registerTestTeardown(() => {
      while (UI.Dialog.Dialog.hasInstance()) {
        UI.Dialog.Dialog.getInstance()?.hide();
      }
    });

    const parsedTrace =
        await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz', {withModificationsManager: true});
    const mockViewDelegate = new MockViewDelegate();
    const flameChartView = createFlameChartView({delegate: mockViewDelegate});
    activeWidgets.push(flameChartView);
    flameChartView.updateCountersGraphToggle(false);
    renderWidgetInVbox(flameChartView, {width: 1500, height: 2000});
    flameChartView.setModel({parsedTrace, eventToRelatedInsightsMap: new Map()});

    const entry = allThreadEntriesInTrace(parsedTrace).find(event => {
      return Trace.Types.Events.isRunTask(event) && event.dur > 5_000 &&
          AIAssistance.AICallTree.AICallTree.fromEvent(event, parsedTrace) !== null;
    });
    assert.isOk(entry);

    const modifications = Timeline.ModificationsManager.ModificationsManager.activeManager();
    assert.isOk(modifications);
    const overlay = modifications.createAnnotation({
      type: 'ENTRY_LABEL',
      entry,
      label: '',
    },
                                                   {
                                                     loadedFromFile: false,
                                                     muteAriaNotifications: false,
                                                   });
    flameChartView.addOverlay(overlay);
    await raf();
    await UI.Widget.Widget.allUpdatesComplete;

    const overlayElement = flameChartView.overlays().elementForOverlay(overlay);
    assert.isOk(overlayElement);
    const inputField = overlayElement.querySelector<HTMLElement>('.input-field');
    assert.isOk(inputField);
    assert.strictEqual(document.activeElement, inputField);

    const aiButton = overlayElement.querySelector<HTMLElement>('.ai-label-button');
    assert.isOk(aiButton);
    dispatchClickEvent(aiButton);
    await UI.Widget.Widget.allUpdatesComplete;
    assert.isTrue(flameChartView.element.hasAttribute('inert'));

    const dialog = UI.Dialog.Dialog.getInstance();
    assert.isOk(dialog);
    const cancelButton = dialog.contentElement.querySelector('.right-buttons devtools-button');
    assert.isOk(cancelButton);
    dispatchClickEvent(cancelButton);
    await UI.Widget.Widget.allUpdatesComplete;
    await raf();
    await UI.Widget.Widget.allUpdatesComplete;

    assert.isFalse(flameChartView.element.hasAttribute('inert'));
    assert.strictEqual(document.activeElement, inputField);
  });

  it('forwards main entry hover events', () => {
    const flameChartView = createFlameChartView();
    activeWidgets.push(flameChartView);
    renderElementIntoDOM(flameChartView);

    const hoveredSpy = sinon.spy();
    flameChartView.addEventListener(Timeline.TimelineFlameChartView.Events.MAIN_ENTRY_HOVERED, hoveredSpy);

    flameChartView.getMainFlameChart().dispatchEventToListeners(PerfUI.FlameChart.Events.ENTRY_HOVERED, 42);
    sinon.assert.calledOnce(hoveredSpy);
    assert.strictEqual(hoveredSpy.firstCall.args[0].data, 42);
  });

  it('forwards time range overlay hover events', () => {
    const flameChartView = createFlameChartView();
    activeWidgets.push(flameChartView);
    renderElementIntoDOM(flameChartView);

    const mouseOverSpy = sinon.spy();
    const mouseOutSpy = sinon.spy();
    flameChartView.addEventListener(Timeline.TimelineFlameChartView.Events.TIME_RANGE_MOUSE_OVER, mouseOverSpy);
    flameChartView.addEventListener(Timeline.TimelineFlameChartView.Events.TIME_RANGE_MOUSE_OUT, mouseOutSpy);

    const timeRangeOverlay: Trace.Types.Overlays.TimeRangeLabel = {
      type: 'TIME_RANGE',
      label: '',
      showDuration: true,
      bounds: microsecondsTraceWindow(Trace.Types.Timing.Micro(0), Trace.Types.Timing.Micro(10)),
    };
    flameChartView.overlays().dispatchEvent(new Overlays.Overlays.TimeRangeMouseOverEvent(timeRangeOverlay));
    sinon.assert.calledOnce(mouseOverSpy);
    assert.strictEqual(mouseOverSpy.firstCall.args[0].data, timeRangeOverlay);

    flameChartView.overlays().dispatchEvent(new Overlays.Overlays.TimeRangeMouseOutEvent());
    sinon.assert.calledOnce(mouseOutSpy);
  });

  it('delegates main entry hit-testing', () => {
    const flameChartView = createFlameChartView();
    activeWidgets.push(flameChartView);
    renderElementIntoDOM(flameChartView);

    const coordsStub = sinon.stub(flameChartView.getMainFlameChart(), 'coordinatesToEntryIndex');
    coordsStub.withArgs(10, 20).returns(3);
    coordsStub.withArgs(0, 0).returns(-1);
    assert.isTrue(flameChartView.hasMainEntryAt(10, 20));
    assert.isFalse(flameChartView.hasMainEntryAt(0, 0));
  });

  it('removes overlays by type', () => {
    const flameChartView = createFlameChartView();
    activeWidgets.push(flameChartView);
    renderElementIntoDOM(flameChartView);

    flameChartView.addTimestampMarkerOverlay(Trace.Types.Timing.Micro(100));
    assert.strictEqual(flameChartView.removeOverlaysOfType('TIMESTAMP_MARKER'), 1);
    assert.strictEqual(flameChartView.removeOverlaysOfType('TIMESTAMP_MARKER'), 0);
  });

  it('renders through the injected view function on show', async () => {
    const view = createViewFunctionStub(Timeline.TimelineFlameChartView.TimelineFlameChartView);
    const flameChartView = createFlameChartView({view});
    activeWidgets.push(flameChartView);
    renderElementIntoDOM(flameChartView);
    const input = await view.nextInput;
    assert.instanceOf(input.mainFlameChart, PerfUI.FlameChart.FlameChart);
    assert.instanceOf(input.networkFlameChart, PerfUI.FlameChart.FlameChart);
    assert.isFalse(input.inert);

    flameChartView.overlays().dispatchEvent(new Overlays.Overlays.ConsentDialogVisibilityChange(true));
    assert.isTrue(view.input.inert);

    flameChartView.overlays().dispatchEvent(new Overlays.Overlays.ConsentDialogVisibilityChange(false));
    assert.isFalse(view.input.inert);
  });

  it('updates showMemoryGraph in the view input when toggled', async () => {
    const view = createViewFunctionStub(Timeline.TimelineFlameChartView.TimelineFlameChartView);
    const flameChartView = createFlameChartView({view});
    activeWidgets.push(flameChartView);
    renderElementIntoDOM(flameChartView);
    assert.isTrue((await view.nextInput).showMemoryGraph);

    flameChartView.updateCountersGraphToggle(false);
    assert.isFalse((await view.nextInput).showMemoryGraph);

    flameChartView.updateCountersGraphToggle(true);
    assert.isTrue((await view.nextInput).showMemoryGraph);

    const callCount = view.callCount;
    flameChartView.updateCountersGraphToggle(true);
    await flameChartView.updateComplete;
    sinon.assert.callCount(view, callCount);
  });

  it('updates delegate in the view input when changed', async () => {
    const view = createViewFunctionStub(Timeline.TimelineFlameChartView.TimelineFlameChartView);
    const initialDelegate = new MockViewDelegate();
    const flameChartView = createFlameChartView({delegate: initialDelegate, view});
    activeWidgets.push(flameChartView);
    renderElementIntoDOM(flameChartView);
    assert.strictEqual((await view.nextInput).delegate, initialDelegate);

    const updatedDelegate = new MockViewDelegate();
    flameChartView.delegate = updatedDelegate;
    assert.strictEqual(flameChartView.delegate, updatedDelegate);
    assert.strictEqual((await view.nextInput).delegate, updatedDelegate);

    const callCount = view.callCount;
    flameChartView.delegate = updatedDelegate;
    await flameChartView.updateComplete;
    sinon.assert.callCount(view, callCount);

    flameChartView.delegate = undefined;
    assert.isUndefined((await view.nextInput).delegate);
  });

  it('propagates delegate updates to CountersGraph and TimelineDetailsPane', async () => {
    const initialDelegate = new MockViewDelegate();
    const flameChartView = createFlameChartView({delegate: initialDelegate});
    activeWidgets.push(flameChartView);
    renderElementIntoDOM(flameChartView);
    await flameChartView.updateComplete;

    const countersGraph = flameChartView.contentElement
                              .querySelector<UI.Widget.WidgetElement<Timeline.CountersGraph.CountersGraph>>(
                                  'devtools-split-view[name="timeline-counters-split-view-state"] > devtools-widget')
                              ?.getWidget();
    const detailsPane = flameChartView.detailsView;
    assert.exists(countersGraph);
    assert.exists(detailsPane);
    assert.strictEqual(countersGraph.delegate, initialDelegate);
    assert.strictEqual(detailsPane.delegate, initialDelegate);

    const updatedDelegate = new MockViewDelegate();
    flameChartView.delegate = updatedDelegate;
    await flameChartView.updateComplete;
    assert.strictEqual(countersGraph.delegate, updatedDelegate);
    assert.strictEqual(detailsPane.delegate, updatedDelegate);
  });

  it('can be composed declaratively via UI.Widget.widget with injected CommentManager', async () => {
    setTestUniverseForWidgets(universe);
    const addListenerSpy = sinon.spy(universe.commentManager, 'addEventListener');
    const container = new UI.Widget.Widget();
    activeWidgets.push(container);
    renderElementIntoDOM(container);
    const delegate = new MockViewDelegate();

    render(html`${UI.Widget.widget(Timeline.TimelineFlameChartView.TimelineFlameChartView, {delegate})}`,
           container.contentElement);

    const host = container.contentElement
                     .querySelector<UI.Widget.WidgetElement<Timeline.TimelineFlameChartView.TimelineFlameChartView>>(
                         'devtools-widget');
    const flameChartView = host?.getWidget();
    assert.instanceOf(flameChartView, Timeline.TimelineFlameChartView.TimelineFlameChartView);
    assert.strictEqual(flameChartView.element, host);
    assert.strictEqual(flameChartView.delegate, delegate);
    await flameChartView.updateComplete;
    assert.strictEqual(flameChartView.detailsView?.delegate, delegate);
    sinon.assert.called(addListenerSpy);
  });

  function createDefaultViewInput(overrides: Partial<Timeline.TimelineFlameChartView.ViewInput> = {}):
      Timeline.TimelineFlameChartView.ViewInput {
    return {
      mainFlameChart: new PerfUI.FlameChart.FlameChart(new FakeFlameChartProvider(), new MockFlameChartDelegate()),
      networkFlameChart: new PerfUI.FlameChart.FlameChart(new FakeFlameChartProvider(), new MockFlameChartDelegate()),
      delegate: new MockViewDelegate(),
      countersModel: {parsedTrace: null, events: null},
      detailsModel: {
        parsedTrace: null,
        selectedEvents: null,
        eventToRelatedInsightsMap: null,
        entityMapper: null,
      },
      showMemoryGraph: true,
      showNetworkChart: true,
      isNetworkExpanded: false,
      inert: false,
      onKeyDown: () => undefined,
      onSecondaryPointerDown: () => false,
      onEntryLinkStartCreating: () => {},
      onEventReferenceClick: () => {},
      onTreeRowHovered: () => {},
      onTreeRowClicked: () => {},
      ...overrides,
    };
  }

  it('renders the counters split view show attribute from showMemoryGraph', () => {
    const container = new UI.Widget.Widget();
    activeWidgets.push(container);
    renderElementIntoDOM(container);
    const input = createDefaultViewInput();

    Timeline.TimelineFlameChartView.DEFAULT_VIEW(input, {}, container.contentElement);
    const countersSplit =
        container.contentElement.querySelector('devtools-split-view[name="timeline-counters-split-view-state"]');
    assert.strictEqual(countersSplit?.getAttribute('show'), 'both');

    Timeline.TimelineFlameChartView.DEFAULT_VIEW({...input, showMemoryGraph: false}, {}, container.contentElement);
    assert.strictEqual(countersSplit?.getAttribute('show'), 'main');
  });

  it('renders TimelineDetailsPane declaratively in DEFAULT_VIEW', () => {
    const container = new UI.Widget.Widget();
    activeWidgets.push(container);
    renderElementIntoDOM(container);
    const output: Timeline.TimelineFlameChartView.ViewOutput = {};

    Timeline.TimelineFlameChartView.DEFAULT_VIEW(createDefaultViewInput(), output, container.contentElement);
    const detailsElement =
        container.contentElement
            .querySelector<UI.Widget.WidgetElement<Timeline.TimelineDetailsView.TimelineDetailsPane>>(
                'devtools-widget.timeline-details');
    assert.instanceOf(detailsElement?.getWidget(), Timeline.TimelineDetailsView.TimelineDetailsPane);
    assert.isFunction(output.setDetailsSelection);
    assert.isFunction(output.selectDetailsTab);
    assert.isFunction(output.revealEventInTreeView);
  });

  it('forwards TreeRowHovered from TimelineDetailsPane in DEFAULT_VIEW', () => {
    const container = new UI.Widget.Widget();
    activeWidgets.push(container);
    renderElementIntoDOM(container);
    const onTreeRowHovered = sinon.stub();

    Timeline.TimelineFlameChartView.DEFAULT_VIEW(createDefaultViewInput({onTreeRowHovered}), {},
                                                 container.contentElement);
    const detailsPane = container.contentElement
                            .querySelector<UI.Widget.WidgetElement<Timeline.TimelineDetailsView.TimelineDetailsPane>>(
                                'devtools-widget.timeline-details')
                            ?.getWidget();
    assert.exists(detailsPane);

    const payload = {node: null, events: [makeCompleteEvent('HoverEvent', 10, 20)]};
    detailsPane.dispatchEventToListeners(Timeline.TimelineTreeView.TimelineTreeView.Events.TREE_ROW_HOVERED, payload);
    sinon.assert.calledOnceWithExactly(onTreeRowHovered, payload);
  });

  it('forwards TreeRowClicked from TimelineDetailsPane in DEFAULT_VIEW', () => {
    const container = new UI.Widget.Widget();
    activeWidgets.push(container);
    renderElementIntoDOM(container);
    const onTreeRowClicked = sinon.stub();

    Timeline.TimelineFlameChartView.DEFAULT_VIEW(createDefaultViewInput({onTreeRowClicked}), {},
                                                 container.contentElement);
    const detailsPane = container.contentElement
                            .querySelector<UI.Widget.WidgetElement<Timeline.TimelineDetailsView.TimelineDetailsPane>>(
                                'devtools-widget.timeline-details')
                            ?.getWidget();
    assert.exists(detailsPane);

    const payload = {node: null, events: [makeCompleteEvent('ClickEvent', 10, 20)]};
    detailsPane.dispatchEventToListeners(Timeline.TimelineTreeView.TimelineTreeView.Events.TREE_ROW_CLICKED, payload);
    sinon.assert.calledOnceWithExactly(onTreeRowClicked, payload);
  });

  it('renders flame-charts-container with declarative overlays and tooltip elements in DEFAULT_VIEW', () => {
    const container = new UI.Widget.Widget();
    activeWidgets.push(container);
    renderElementIntoDOM(container);
    const input = createDefaultViewInput();
    const output: Timeline.TimelineFlameChartView.ViewOutput = {};

    Timeline.TimelineFlameChartView.DEFAULT_VIEW(input, output, container.contentElement);
    const chartsContainer = container.contentElement.querySelector('.flame-charts-container');
    assert.exists(chartsContainer);
    const overlaysContainer = chartsContainer.querySelector<HTMLElement>('.timeline-overlays-container');
    const tooltipElement = chartsContainer.querySelector<HTMLElement>('.timeline-entry-tooltip-element');
    assert.exists(overlaysContainer);
    assert.exists(tooltipElement);
    assert.strictEqual(input.mainFlameChart.getPopoverElementForTest(), tooltipElement);
    assert.strictEqual(input.networkFlameChart.getPopoverElementForTest(), tooltipElement);

    const overlays = sinon.createStubInstance(Overlays.Overlays.Overlays);
    assert.exists(output.mountOverlays);
    output.mountOverlays(overlays);
    sinon.assert.calledOnceWithExactly(overlays.setContainer, overlaysContainer);
  });

  it('mounts overlays added before the initial update completes', async () => {
    const flameChartView = createFlameChartView();
    activeWidgets.push(flameChartView);
    renderWidgetInVbox(flameChartView, {width: 800, height: 600});

    flameChartView.overlays().updateChartDimensions('main', {
      widthPixels: 800,
      heightPixels: 400,
      scrollOffsetPixels: 0,
      allGroupsCollapsed: false,
    });
    flameChartView.overlays().updateVisibleWindow(microsecondsTraceWindow(0, 1_000));
    flameChartView.overlays().toggleAllOverlaysDisplayed(false);
    flameChartView.addTimestampMarkerOverlay(Trace.Types.Timing.Micro(500));

    await flameChartView.updateComplete;
    const overlaysContainer = flameChartView.element.querySelector<HTMLElement>('.timeline-overlays-container');
    assert.exists(overlaysContainer);
    assert.strictEqual(overlaysContainer.style.display, 'none');
    assert.lengthOf(overlaysContainer.querySelectorAll('.overlay-type-TIMESTAMP_MARKER'), 1);
  });

  it('renders flame chart search popover into the declarative tooltip element', async function() {
    const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz');
    const flameChartView = createFlameChartView();
    activeWidgets.push(flameChartView);
    renderWidgetInVbox(flameChartView, {width: 800, height: 600});
    TraceBounds.TraceBounds.BoundsManager.instance().resetWithNewBounds(parsedTrace.data.Meta.traceBounds);
    flameChartView.setModel({parsedTrace, eventToRelatedInsightsMap: new Map()});
    await flameChartView.updateComplete;

    const tooltipElement = flameChartView.element.querySelector<HTMLElement>('.timeline-entry-tooltip-element');
    assert.exists(tooltipElement);
    assert.strictEqual(flameChartView.getMainFlameChart().getPopoverElementForTest(), tooltipElement);
    assert.strictEqual(flameChartView.getNetworkFlameChart().getPopoverElementForTest(), tooltipElement);

    flameChartView.getMainFlameChart().showPopoverForSearchResult(0);
    assert.isAbove(tooltipElement.children.length, 0);
  });

  it('wires setNetworkSidebarSize in DEFAULT_VIEW', () => {
    const container = new UI.Widget.Widget();
    activeWidgets.push(container);
    renderElementIntoDOM(container);
    const input = createDefaultViewInput();
    const output: Timeline.TimelineFlameChartView.ViewOutput = {};

    Timeline.TimelineFlameChartView.DEFAULT_VIEW(input, output, container.contentElement);
    const networkSplit = container.contentElement
                             .querySelector<UI.Widget.WidgetElement<UI.SplitWidget.SplitWidget>>(
                                 'devtools-split-view[name="timeline-flamechart-main-view"]')
                             ?.getWidget();
    assert.exists(networkSplit);
    const setSidebarSizeSpy = sinon.spy(networkSplit, 'setSidebarSize');
    assert.exists(output.setNetworkSidebarSize);
    assert.isTrue(output.setNetworkSidebarSize(120));
    sinon.assert.calledOnceWithExactly(setSidebarSizeSpy, 120);

    networkSplit.hideSidebar();
    assert.isFalse(output.setNetworkSidebarSize(80));
  });

  it('renders the network split view show attribute from showNetworkChart in DEFAULT_VIEW', () => {
    const container = new UI.Widget.Widget();
    activeWidgets.push(container);
    renderElementIntoDOM(container);
    const input = createDefaultViewInput({showNetworkChart: true});

    Timeline.TimelineFlameChartView.DEFAULT_VIEW(input, {}, container.contentElement);
    const networkSplit =
        container.contentElement.querySelector('devtools-split-view[name="timeline-flamechart-main-view"]');
    assert.strictEqual(networkSplit?.getAttribute('show'), 'both');

    Timeline.TimelineFlameChartView.DEFAULT_VIEW({...input, showNetworkChart: false}, {}, container.contentElement);
    assert.strictEqual(networkSplit?.getAttribute('show'), 'main');
  });

  it('renders network resizer hidden state from isNetworkExpanded in DEFAULT_VIEW', () => {
    const container = new UI.Widget.Widget();
    activeWidgets.push(container);
    renderElementIntoDOM(container);
    const input = createDefaultViewInput({isNetworkExpanded: false});

    Timeline.TimelineFlameChartView.DEFAULT_VIEW(input, {}, container.contentElement);
    const resizer = container.contentElement.querySelector<HTMLElement>('.timeline-flamechart-resizer');
    assert.exists(resizer);
    assert.isTrue(resizer.hidden);

    Timeline.TimelineFlameChartView.DEFAULT_VIEW({...input, isNetworkExpanded: true}, {}, container.contentElement);
    assert.isFalse(resizer.hidden);
  });

  it('installs the network resizer declaratively without the default splitter in DEFAULT_VIEW', () => {
    const container = new UI.Widget.Widget();
    activeWidgets.push(container);
    renderElementIntoDOM(container);

    Timeline.TimelineFlameChartView.DEFAULT_VIEW(createDefaultViewInput({isNetworkExpanded: true}), {},
                                                 container.contentElement);
    const networkSplit = container.contentElement
                             .querySelector<UI.Widget.WidgetElement<UI.SplitWidget.SplitWidget>>(
                                 'devtools-split-view[name="timeline-flamechart-main-view"]')
                             ?.getWidget();
    const resizer = container.contentElement.querySelector<HTMLElement>('.timeline-flamechart-resizer');
    assert.exists(networkSplit);
    assert.exists(resizer);
    const defaultResizer = networkSplit.resizerElement() as HTMLElement;
    assert.isTrue(defaultResizer.classList.contains('hidden'));
    assert.strictEqual(defaultResizer.style.getPropertyValue('cursor'), '');
    assert.strictEqual(resizer.style.getPropertyValue('cursor'), 'ns-resize');
  });

  it('sets minimum size on the network sidebar widget in DEFAULT_VIEW', () => {
    const container = new UI.Widget.Widget();
    activeWidgets.push(container);
    renderElementIntoDOM(container);

    Timeline.TimelineFlameChartView.DEFAULT_VIEW(createDefaultViewInput(), {}, container.contentElement);
    const sidebar = container.contentElement.querySelector<HTMLElement>(
        'devtools-split-view[name="timeline-flamechart-main-view"] > [slot="sidebar"]');
    assert.exists(sidebar);
    const sidebarWidget = UI.Widget.Widget.get(sidebar);
    assert.exists(sidebarWidget);
    assert.strictEqual(sidebarWidget.constraints().minimum.width, 23);
    assert.strictEqual(sidebarWidget.constraints().minimum.height, 23);
  });

  it('adds resizer height in setNetworkSidebarSize in DEFAULT_VIEW', () => {
    const container = new UI.Widget.Widget();
    activeWidgets.push(container);
    renderElementIntoDOM(container);
    const input = createDefaultViewInput({isNetworkExpanded: true});
    const output: Timeline.TimelineFlameChartView.ViewOutput = {};

    Timeline.TimelineFlameChartView.DEFAULT_VIEW(input, output, container.contentElement);
    const resizer = container.contentElement.querySelector<HTMLElement>('.timeline-flamechart-resizer');
    assert.exists(resizer);
    Object.defineProperty(resizer, 'clientHeight', {value: 12});
    const networkSplit = container.contentElement
                             .querySelector<UI.Widget.WidgetElement<UI.SplitWidget.SplitWidget>>(
                                 'devtools-split-view[name="timeline-flamechart-main-view"]')
                             ?.getWidget();
    assert.exists(networkSplit);
    const setSidebarSizeSpy = sinon.spy(networkSplit, 'setSidebarSize');
    assert.exists(output.setNetworkSidebarSize);
    assert.isTrue(output.setNetworkSidebarSize(120));
    sinon.assert.calledOnceWithExactly(setSidebarSizeSpy, 132);
  });

  it('updates isNetworkExpanded in the view input when resizing to preferred heights', async () => {
    const setNetworkSidebarSize = sinon.stub().returns(true);
    const view = createViewFunctionStub(Timeline.TimelineFlameChartView.TimelineFlameChartView, {
      setNetworkSidebarSize,
    });
    const flameChartView = createFlameChartView({view});
    activeWidgets.push(flameChartView);
    renderElementIntoDOM(flameChartView);
    assert.isFalse((await view.nextInput).isNetworkExpanded);

    sinon.stub(flameChartView.getNetworkDataProvider(), 'isEmpty').returns(false);
    const isExpandedStub = sinon.stub(flameChartView.getNetworkDataProvider(), 'isExpanded').returns(true);
    sinon.stub(flameChartView.getNetworkDataProvider(), 'preferredHeight').returns(60);

    flameChartView.resizeToPreferredHeights();
    sinon.assert.notCalled(setNetworkSidebarSize);
    assert.isTrue((await view.nextInput).isNetworkExpanded);
    sinon.assert.calledOnceWithExactly(setNetworkSidebarSize, 60 + PerfUI.FlameChart.RulerHeight + 2);

    setNetworkSidebarSize.resetHistory();
    isExpandedStub.returns(false);
    flameChartView.resizeToPreferredHeights();
    assert.isFalse((await view.nextInput).isNetworkExpanded);
    sinon.assert.calledOnceWithExactly(setNetworkSidebarSize, 60 + PerfUI.FlameChart.RulerHeight + 2);
  });

  it('sizes the network sidebar with the updated resizer height when resizeToPreferredHeights is called twice synchronously',
     async () => {
       const flameChartView = createFlameChartView();
       activeWidgets.push(flameChartView);
       renderElementIntoDOM(flameChartView);
       await flameChartView.updateComplete;

       const networkSplit = flameChartView.contentElement
                                .querySelector<UI.Widget.WidgetElement<UI.SplitWidget.SplitWidget>>(
                                    'devtools-split-view[name="timeline-flamechart-main-view"]')
                                ?.getWidget();
       const resizer = flameChartView.contentElement.querySelector<HTMLElement>('.timeline-flamechart-resizer');
       assert.exists(networkSplit);
       assert.exists(resizer);
       const setSidebarSizeSpy = sinon.spy(networkSplit, 'setSidebarSize');

       sinon.stub(flameChartView.getNetworkDataProvider(), 'isEmpty').returns(false);
       const isExpandedStub = sinon.stub(flameChartView.getNetworkDataProvider(), 'isExpanded').returns(true);
       sinon.stub(flameChartView.getNetworkDataProvider(), 'preferredHeight').returns(60);

       flameChartView.resizeToPreferredHeights();
       flameChartView.resizeToPreferredHeights();
       await flameChartView.updateComplete;

       const expectedBaseSize = 60 + PerfUI.FlameChart.RulerHeight + 2;
       assert.isAbove(resizer.clientHeight, 0);
       assert.strictEqual(setSidebarSizeSpy.lastCall?.args[0], expectedBaseSize + resizer.clientHeight);

       setSidebarSizeSpy.resetHistory();
       isExpandedStub.returns(false);
       flameChartView.resizeToPreferredHeights();
       flameChartView.resizeToPreferredHeights();
       await flameChartView.updateComplete;

       assert.strictEqual(resizer.clientHeight, 0);
       assert.strictEqual(setSidebarSizeSpy.lastCall?.args[0], expectedBaseSize);
     });

  it('exposes detailsView synchronously before the initial update completes', () => {
    const flameChartView = createFlameChartView();
    activeWidgets.push(flameChartView);
    renderElementIntoDOM(flameChartView);

    assert.instanceOf(flameChartView.detailsView, Timeline.TimelineDetailsView.TimelineDetailsPane);
  });

  it('updates detailsModel and countersModel for traces without a default selected group', async function() {
    const view = createViewFunctionStub(Timeline.TimelineFlameChartView.TimelineFlameChartView);
    const flameChartView = createFlameChartView({view});
    activeWidgets.push(flameChartView);
    renderElementIntoDOM(flameChartView);
    await view.nextInput;

    const genericTrace = await TraceLoader.traceEngine(this, 'generic-about-tracing.json.gz');
    flameChartView.setModel({parsedTrace: genericTrace, eventToRelatedInsightsMap: new Map()});
    await flameChartView.updateComplete;

    assert.strictEqual(view.input.countersModel.parsedTrace, genericTrace);
    assert.isNull(view.input.countersModel.events);
    assert.strictEqual(view.input.detailsModel.parsedTrace, genericTrace);
    assert.isNull(view.input.detailsModel.selectedEvents);

    const webDevTrace = await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz');
    flameChartView.setModel({parsedTrace: webDevTrace, eventToRelatedInsightsMap: new Map()});
    await flameChartView.updateComplete;
    assert.strictEqual(view.input.countersModel.parsedTrace, webDevTrace);
    assert.isArray(view.input.countersModel.events);

    flameChartView.setModel({parsedTrace: genericTrace, eventToRelatedInsightsMap: new Map()});
    await flameChartView.updateComplete;
    assert.strictEqual(view.input.countersModel.parsedTrace, genericTrace);
    assert.isNull(view.input.countersModel.events);
    assert.strictEqual(view.input.detailsModel.parsedTrace, genericTrace);
    assert.isNull(view.input.detailsModel.selectedEvents);
  });

  it('preserves details selection when selecting an event in the same frame as a track switch', async function() {
    const parsedTrace =
        await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz', {withModificationsManager: true});
    const flameChartView = createFlameChartView();
    activeWidgets.push(flameChartView);
    renderElementIntoDOM(flameChartView);
    await flameChartView.updateComplete;

    flameChartView.setModel({parsedTrace, eventToRelatedInsightsMap: new Map()});
    await UI.Widget.Widget.allUpdatesComplete;

    const mainChart = flameChartView.getMainFlameChart();
    const groups = mainChart.timelineData()?.groups;
    const mainTrack = groups?.find(group => group.name.startsWith('Main'));
    const otherTrack = groups?.find(group => group !== mainTrack);
    assert.isOk(mainTrack);
    assert.isOk(otherTrack);

    flameChartView.updateSelectedGroup(mainChart, otherTrack);
    await UI.Widget.Widget.allUpdatesComplete;

    const evalScriptEvent = allThreadEntriesInTrace(parsedTrace).find(event => {
      return event.name === Trace.Types.Events.Name.EVALUATE_SCRIPT && event.dur && event.dur > 2000;
    });
    assert.isOk(evalScriptEvent);

    flameChartView.updateSelectedGroup(mainChart, mainTrack);
    await flameChartView.setSelectionAndReveal(Timeline.TimelineSelection.selectionFromEvent(evalScriptEvent));
    await UI.Widget.Widget.allUpdatesComplete;
    assert.strictEqual(flameChartView.element.querySelector<HTMLElement>('.timeline-details-chip-title')?.innerText,
                       'Evaluate script');
  });

  it('preserves details selection when selecting an event in the same frame as setModel', async function() {
    const parsedTrace =
        await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz', {withModificationsManager: true});
    const flameChartView = createFlameChartView();
    activeWidgets.push(flameChartView);
    renderElementIntoDOM(flameChartView);
    await flameChartView.updateComplete;

    const task = allThreadEntriesInTrace(parsedTrace).find(event => {
      return Trace.Types.Events.isRunTask(event) && event.dur > 5_000;
    });
    assert.isOk(task);

    flameChartView.setModel({parsedTrace, eventToRelatedInsightsMap: new Map()});
    await flameChartView.setSelectionAndReveal(Timeline.TimelineSelection.selectionFromEvent(task));
    await UI.Widget.Widget.allUpdatesComplete;
    assert.strictEqual(flameChartView.element.querySelector<HTMLElement>('.timeline-details-chip-title')?.innerText,
                       'Task');
  });

  it('clears network chart dimensions when switching to a trace without network events', async function() {
    const traceWithNetwork = await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz');
    const traceWithoutNetwork = await TraceLoader.traceEngine(this, 'slow-interaction-keydown.json.gz');
    const flameChartView = createFlameChartView();
    activeWidgets.push(flameChartView);
    renderWidgetInVbox(flameChartView, {width: 800, height: 600});

    TraceBounds.TraceBounds.BoundsManager.instance().resetWithNewBounds(traceWithNetwork.data.Meta.traceBounds);
    flameChartView.setModel({parsedTrace: traceWithNetwork, eventToRelatedInsightsMap: new Map()});
    await flameChartView.updateComplete;
    await raf();
    assert.isAbove(flameChartView.getNetworkFlameChart().offsetWidth, 0);
    assert.isAbove(flameChartView.overlays().networkChartOffsetHeight(), 0);

    TraceBounds.TraceBounds.BoundsManager.instance().resetWithNewBounds(traceWithoutNetwork.data.Meta.traceBounds);
    flameChartView.setModel({parsedTrace: traceWithoutNetwork, eventToRelatedInsightsMap: new Map()});
    await flameChartView.updateComplete;
    await raf();
    assert.strictEqual(flameChartView.overlays().networkChartOffsetHeight(), 0);
    assert.strictEqual(flameChartView.getNetworkFlameChart().offsetWidth, 0);
  });

  it('clears network chart dimensions when resetting the model', async function() {
    const traceWithNetwork = await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz');
    const flameChartView = createFlameChartView();
    activeWidgets.push(flameChartView);
    renderWidgetInVbox(flameChartView, {width: 800, height: 600});

    TraceBounds.TraceBounds.BoundsManager.instance().resetWithNewBounds(traceWithNetwork.data.Meta.traceBounds);
    flameChartView.setModel({parsedTrace: traceWithNetwork, eventToRelatedInsightsMap: new Map()});
    await flameChartView.updateComplete;
    await raf();
    assert.isAbove(flameChartView.getNetworkFlameChart().offsetWidth, 0);
    assert.isAbove(flameChartView.overlays().networkChartOffsetHeight(), 0);

    flameChartView.setModel(null);
    await flameChartView.updateComplete;
    await raf();
    assert.strictEqual(flameChartView.overlays().networkChartOffsetHeight(), 0);
    assert.strictEqual(flameChartView.getNetworkFlameChart().offsetWidth, 0);
  });

  it('updates showNetworkChart in the view input when the model changes', async function() {
    const view = createViewFunctionStub(Timeline.TimelineFlameChartView.TimelineFlameChartView);
    const flameChartView = createFlameChartView({view});
    activeWidgets.push(flameChartView);
    renderElementIntoDOM(flameChartView);
    assert.isTrue((await view.nextInput).showNetworkChart);

    flameChartView.setModel(null);
    assert.isFalse((await view.nextInput).showNetworkChart);

    const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz');
    flameChartView.setModel({parsedTrace, eventToRelatedInsightsMap: new Map()});
    assert.isTrue((await view.nextInput).showNetworkChart);

    flameChartView.setModel(null);
    assert.isFalse((await view.nextInput).showNetworkChart);
  });

  it('updates countersModel in the view input when the trace model changes', async function() {
    const view = createViewFunctionStub(Timeline.TimelineFlameChartView.TimelineFlameChartView);
    const flameChartView = createFlameChartView({view});
    activeWidgets.push(flameChartView);
    renderElementIntoDOM(flameChartView);
    assert.deepEqual((await view.nextInput).countersModel, {parsedTrace: null, events: null});

    const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz');
    flameChartView.setModel({parsedTrace, eventToRelatedInsightsMap: new Map()});
    const updated = await view.nextInput;
    assert.strictEqual(updated.countersModel.parsedTrace, parsedTrace);
    assert.isArray(updated.countersModel.events);

    flameChartView.setModel(null);
    assert.deepEqual((await view.nextInput).countersModel, {parsedTrace: null, events: null});
  });

  it('updates detailsModel in the view input when the trace model changes', async function() {
    const view = createViewFunctionStub(Timeline.TimelineFlameChartView.TimelineFlameChartView);
    const flameChartView = createFlameChartView({view});
    activeWidgets.push(flameChartView);
    renderElementIntoDOM(flameChartView);
    assert.deepEqual((await view.nextInput).detailsModel, {
      parsedTrace: null,
      selectedEvents: null,
      eventToRelatedInsightsMap: null,
      entityMapper: null,
    });

    const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz');
    const eventToRelatedInsightsMap = new Map();
    flameChartView.setModel({parsedTrace, eventToRelatedInsightsMap});
    const updated = await view.nextInput;
    assert.strictEqual(updated.detailsModel.parsedTrace, parsedTrace);
    assert.strictEqual(updated.detailsModel.eventToRelatedInsightsMap, eventToRelatedInsightsMap);
    assert.isArray(updated.detailsModel.selectedEvents);

    flameChartView.setModel(null);
    assert.deepEqual((await view.nextInput).detailsModel, {
      parsedTrace: null,
      selectedEvents: null,
      eventToRelatedInsightsMap: null,
      entityMapper: null,
    });
  });

  it('cancels entry link annotation creation on Escape keydown', async function() {
    const view = createViewFunctionStub(Timeline.TimelineFlameChartView.TimelineFlameChartView);
    const flameChartView = createFlameChartView({view});
    activeWidgets.push(flameChartView);
    renderElementIntoDOM(flameChartView);
    await view.nextInput;

    const parsedTrace =
        await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz', {withModificationsManager: true});
    flameChartView.setModel({parsedTrace, eventToRelatedInsightsMap: new Map()});
    flameChartView.getMainDataProvider().timelineData();
    flameChartView.onEntriesLinkAnnotationCreate(flameChartView.getMainDataProvider(), 204);
    assert.isNotNull(flameChartView.getLinkSelectionAnnotation());

    assert.strictEqual(view.input.onKeyDown({key: 'Escape', altKey: false}), 'handled');
    assert.isNull(flameChartView.getLinkSelectionAnnotation());
  });

  it('cancels entry link annotation creation on secondary pointerdown', async function() {
    const view = createViewFunctionStub(Timeline.TimelineFlameChartView.TimelineFlameChartView);
    const flameChartView = createFlameChartView({view});
    activeWidgets.push(flameChartView);
    renderElementIntoDOM(flameChartView);
    await view.nextInput;

    const parsedTrace =
        await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz', {withModificationsManager: true});
    flameChartView.setModel({parsedTrace, eventToRelatedInsightsMap: new Map()});
    flameChartView.getMainDataProvider().timelineData();
    flameChartView.onEntriesLinkAnnotationCreate(flameChartView.getMainDataProvider(), 204);
    assert.isNotNull(flameChartView.getLinkSelectionAnnotation());

    assert.isTrue(view.input.onSecondaryPointerDown());
    assert.isNull(flameChartView.getLinkSelectionAnnotation());
    assert.isFalse(view.input.onSecondaryPointerDown());
  });

  it('focuses the view when entry link creation starts', async () => {
    const view = createViewFunctionStub(Timeline.TimelineFlameChartView.TimelineFlameChartView);
    const flameChartView = createFlameChartView({view});
    activeWidgets.push(flameChartView);
    renderElementIntoDOM(flameChartView);
    await view.nextInput;

    const focusSpy = sinon.spy(flameChartView, 'focus');
    view.input.onEntryLinkStartCreating();
    sinon.assert.calledOnce(focusSpy);
  });

  it('selects and reveals the event on event reference click', async function() {
    const view = createViewFunctionStub(Timeline.TimelineFlameChartView.TimelineFlameChartView);
    const flameChartView = createFlameChartView({view});
    activeWidgets.push(flameChartView);
    renderElementIntoDOM(flameChartView);
    await view.nextInput;

    const parsedTrace =
        await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz', {withModificationsManager: true});
    flameChartView.setModel({parsedTrace, eventToRelatedInsightsMap: new Map()});
    flameChartView.getMainDataProvider().timelineData();

    const setSelectionSpy = sinon.spy(flameChartView, 'setSelectionAndReveal');
    const event = flameChartView.getMainDataProvider().eventByIndex(204);
    assert.exists(event);
    view.input.onEventReferenceClick(event);
    sinon.assert.calledOnce(setSelectionSpy);
  });

  it('routes openSelectionDetailsView through ViewOutput', async () => {
    const setDetailsSelection = sinon.stub().resolves();
    const view = createViewFunctionStub(Timeline.TimelineFlameChartView.TimelineFlameChartView, {setDetailsSelection});
    const flameChartView = createFlameChartView({view});
    activeWidgets.push(flameChartView);
    renderElementIntoDOM(flameChartView);
    await view.nextInput;

    const selection = Timeline.TimelineSelection.selectionFromRangeMilliSeconds(Trace.Types.Timing.Milli(10),
                                                                                Trace.Types.Timing.Milli(20));
    await flameChartView.openSelectionDetailsView(selection);
    sinon.assert.calledOnceWithExactly(setDetailsSelection, selection);
  });

  it('routes selectDetailsViewTab through ViewOutput', async () => {
    const selectDetailsTab = sinon.stub();
    const view = createViewFunctionStub(Timeline.TimelineFlameChartView.TimelineFlameChartView, {selectDetailsTab});
    const flameChartView = createFlameChartView({view});
    activeWidgets.push(flameChartView);
    renderElementIntoDOM(flameChartView);
    await view.nextInput;

    flameChartView.selectDetailsViewTab(Timeline.TimelineDetailsView.Tab.BottomUp, null);
    sinon.assert.calledOnceWithExactly(selectDetailsTab, Timeline.TimelineDetailsView.Tab.BottomUp, null);
  });

  it('routes hovered flame chart item to revealEventInTreeView via ViewOutput', async () => {
    const revealEventInTreeView = sinon.stub();
    const view =
        createViewFunctionStub(Timeline.TimelineFlameChartView.TimelineFlameChartView, {revealEventInTreeView});
    const flameChartView = createFlameChartView({view});
    activeWidgets.push(flameChartView);
    renderElementIntoDOM(flameChartView);
    await view.nextInput;

    const event = makeCompleteEvent('TestEvent', 10, 20);
    flameChartView.getMainDataProvider().dispatchEventToListeners(
        Timeline.TimelineFlameChartDataProvider.Events.FLAME_CHART_ITEM_HOVERED, event);
    sinon.assert.calledOnceWithExactly(revealEventInTreeView, event);
  });

  it('routes network split sizing through ViewOutput', async function() {
    const setNetworkSidebarSize = sinon.stub().returns(true);
    const view = createViewFunctionStub(Timeline.TimelineFlameChartView.TimelineFlameChartView, {
      setNetworkSidebarSize,
    });
    const flameChartView = createFlameChartView({view});
    activeWidgets.push(flameChartView);
    renderElementIntoDOM(flameChartView);
    await view.nextInput;

    const parsedTrace =
        await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz', {withModificationsManager: true});
    flameChartView.setModel({parsedTrace, eventToRelatedInsightsMap: new Map()});

    setNetworkSidebarSize.resetHistory();
    flameChartView.resizeToPreferredHeights();
    sinon.assert.calledOnce(setNetworkSidebarSize);
  });

  it('coalesces overlay updates when main and network flame charts redraw in the same turn', async () => {
    const mockViewDelegate = new MockViewDelegate();
    const flameChartView = createFlameChartView({delegate: mockViewDelegate});
    renderElementIntoDOM(flameChartView);
    const updateSpy = sinon.spy(flameChartView.overlays(), 'update');
    const updateDimensionsSpy = sinon.spy(flameChartView.overlays(), 'updateChartDimensions');

    const mainDimensions = {
      chart: {
        widthPixels: 1000,
        heightPixels: 500,
        scrollOffsetPixels: 0,
        allGroupsCollapsed: false,
      },
      traceWindow: Trace.Helpers.Timing.traceWindowFromMilliSeconds(Trace.Types.Timing.Milli(100),
                                                                    Trace.Types.Timing.Milli(500)),
    };
    const networkDimensions = {
      chart: {
        widthPixels: 1000,
        heightPixels: 200,
        scrollOffsetPixels: 0,
        allGroupsCollapsed: false,
      },
      traceWindow: Trace.Helpers.Timing.traceWindowFromMilliSeconds(Trace.Types.Timing.Milli(100),
                                                                    Trace.Types.Timing.Milli(500)),
    };

    flameChartView.getMainFlameChart().dispatchEventToListeners(PerfUI.FlameChart.Events.LATEST_DRAW_DIMENSIONS,
                                                                mainDimensions);
    flameChartView.getNetworkFlameChart().dispatchEventToListeners(PerfUI.FlameChart.Events.LATEST_DRAW_DIMENSIONS,
                                                                   networkDimensions);

    // Dimension updates are recorded synchronously for both charts.
    sinon.assert.calledWith(updateDimensionsSpy, 'main', mainDimensions.chart);
    sinon.assert.calledWith(updateDimensionsSpy, 'network', networkDimensions.chart);

    // Overlay updates are queued via microtask, so update() should not have run synchronously.
    sinon.assert.notCalled(updateSpy);

    await new Promise<void>(resolve => queueMicrotask(resolve));

    // Both draw dimension events collapse into a single overlay update pass.
    sinon.assert.calledOnce(updateSpy);

    // Subsequent redraw in a new turn must trigger another update pass.
    flameChartView.getMainFlameChart().dispatchEventToListeners(PerfUI.FlameChart.Events.LATEST_DRAW_DIMENSIONS,
                                                                mainDimensions);
    await new Promise<void>(resolve => queueMicrotask(resolve));
    sinon.assert.calledTwice(updateSpy);
  });

  describe('groupForLevel', () => {
    const {groupForLevel} = Timeline.TimelineFlameChartView;

    it('finds the right group for the given level', async () => {
      const groups: PerfUI.FlameChart.Group[] = [
        {
          name: 'group-1' as Common.UIString.LocalizedString,
          startLevel: 0,
          style: {} as PerfUI.FlameChart.GroupStyle,
        },
        {
          name: 'group-2' as Common.UIString.LocalizedString,
          startLevel: 10,
          style: {} as PerfUI.FlameChart.GroupStyle,
        },
        {
          name: 'group-3' as Common.UIString.LocalizedString,
          startLevel: 12,
          style: {} as PerfUI.FlameChart.GroupStyle,
        },
      ];

      assert.strictEqual(groupForLevel(groups, 1), groups[0]);
      assert.strictEqual(groupForLevel(groups, 10), groups[1]);
      assert.strictEqual(groupForLevel(groups, 11), groups[1]);
      assert.strictEqual(groupForLevel(groups, 12), groups[2]);
      assert.strictEqual(groupForLevel(groups, 999), groups[2]);
    });
  });

  it('Can search for events by name in the timeline', async function() {
    const parsedTrace = await TraceLoader.traceEngine(this, 'lcp-images.json.gz', {withModificationsManager: true});
    // The timeline flamechart view will invoke the `select` method
    // of this delegate every time an event has matched on a search.
    const mockViewDelegate = new MockViewDelegate();

    const flameChartView = createFlameChartView({delegate: mockViewDelegate});
    renderElementIntoDOM(flameChartView);
    const searchableView = new UI.SearchableView.SearchableView(flameChartView, null);
    flameChartView.setSearchableView(searchableView);
    flameChartView.setModel({parsedTrace, eventToRelatedInsightsMap: new Map()});

    const searchQuery = 'Paint';
    const searchConfig = new UI.SearchableView.SearchConfig(/* query */ searchQuery, /* caseSensitive */ false,
                                                            /* wholeWord */ false, /* isRegex */ false);
    flameChartView.performSearch(searchConfig, true);

    assert.strictEqual(flameChartView.getSearchResults()?.length, 14);
    assertSelectionName('PrePaint');

    flameChartView.jumpToNextSearchResult();
    assertSelectionName('Paint');

    flameChartView.jumpToNextSearchResult();
    assertSelectionName('Paint');

    flameChartView.jumpToPreviousSearchResult();
    assertSelectionName('Paint');
    flameChartView.jumpToPreviousSearchResult();
    assertSelectionName('PrePaint');

    function assertSelectionName(name: string) {
      const selection = mockViewDelegate.selection;
      if (!selection || !Timeline.TimelineSelection.selectionIsEvent(selection)) {
        throw new Error('Selection is not present or not a Trace Event');
      }
      assert.strictEqual(selection.event.name, name);
    }
  });

  it('can search across both flame charts for events', async function() {
    const parsedTrace =
        await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz', {withModificationsManager: true});
    // The timeline flamechart view will invoke the `select` method
    // of this delegate every time an event has matched on a search.
    const mockViewDelegate = new MockViewDelegate();

    const flameChartView = createFlameChartView({delegate: mockViewDelegate});
    renderElementIntoDOM(flameChartView);
    const searchableView = new UI.SearchableView.SearchableView(flameChartView, null);
    flameChartView.setSearchableView(searchableView);
    flameChartView.setModel({parsedTrace, eventToRelatedInsightsMap: new Map()});

    const searchQuery = 'app.js';
    const searchConfig = new UI.SearchableView.SearchConfig(/* query */ searchQuery, /* caseSensitive */ false,
                                                            /* wholeWord */ false, /* isRegex */ false);
    flameChartView.performSearch(searchConfig, true);

    const results = flameChartView.getSearchResults();
    assert.isOk(results);
    assert.lengthOf(results, 9);
    assert.lengthOf(results.filter(r => r.provider === 'main'), 8);
    assert.lengthOf(results.filter(r => r.provider === 'network'), 1);
  });

  it('can search for extension track entries by their tooltip text', async function() {
    const parsedTrace =
        await TraceLoader.traceEngine(this, 'extension-tracks-and-marks.json.gz', {withModificationsManager: true});
    const mockViewDelegate = new MockViewDelegate();

    const flameChartView = createFlameChartView({delegate: mockViewDelegate});
    renderElementIntoDOM(flameChartView);
    const searchableView = new UI.SearchableView.SearchableView(flameChartView, null);
    flameChartView.setSearchableView(searchableView);
    flameChartView.setModel({parsedTrace, eventToRelatedInsightsMap: new Map()});

    // This text is only present in the `tooltipText` of the entries on the
    // 'An Extension Track' track; it is not part of their name.
    const searchConfig = new UI.SearchableView.SearchConfig(
        /* query */ 'This is a rendering task', /* caseSensitive */ false,
        /* wholeWord */ false, /* isRegex */ false);
    flameChartView.performSearch(searchConfig, true);

    const results = flameChartView.getSearchResults();
    assert.isOk(results);
    assert.isNotEmpty(results);
    for (const result of results) {
      const event = flameChartView.getMainDataProvider().eventByIndex(result.index);
      assert.isOk(event);
      assert.isTrue(Trace.Types.Extensions.isSyntheticExtensionEntry(event));
    }
  });

  it('Adds Hidden Descendants Arrow as a decoration when a Context Menu action is applied on a node', async function() {
    const parsedTrace = await TraceLoader.traceEngine(this, 'load-simple.json.gz', {withModificationsManager: true});
    const mockViewDelegate = new MockViewDelegate();

    const flameChartView = createFlameChartView({delegate: mockViewDelegate});
    renderElementIntoDOM(flameChartView);
    await flameChartView.updateComplete;
    flameChartView.setModel({parsedTrace, eventToRelatedInsightsMap: new Map()});

    // Find the main track to later collapse entries of
    const mainTrack = flameChartView.getMainFlameChart().timelineData()?.groups.find(group => {
      return group.name === 'Main — http://localhost:8080/';
    });
    if (!mainTrack) {
      throw new Error('Could not find main track');
    }

    // Find the first node that has children to collapse and is visible in the timeline
    const nodeOfGroup = flameChartView.getMainDataProvider().groupTreeEvents(mainTrack);
    const firstNodeWithChildren = nodeOfGroup?.find(node => {
      const childrenAmount = parsedTrace.data.Renderer.entryToNode.get(node)?.children.length;
      if (!childrenAmount) {
        return false;
      }
      return childrenAmount > 0 && node.cat === 'devtools.timeline';
    });
    const node = parsedTrace.data.Renderer.entryToNode.get(firstNodeWithChildren as Trace.Types.Events.Event);
    if (!node) {
      throw new Error('Could not find a visible node with children');
    }

    // Apply COLLAPSE_FUNCTION action to the node. This action will hide all the children of the passed node and add HIDDEN_DESCENDANTS_ARROW decoration to it.
    flameChartView.getMainFlameChart().modifyTree(PerfUI.FlameChart.FilterAction.COLLAPSE_FUNCTION, node?.id);

    const decorationsForEntry = flameChartView.getMainFlameChart().timelineData()?.entryDecorations[node?.id];
    assert.deepEqual(decorationsForEntry, [
      {
        type: PerfUI.FlameChart.FlameChartDecorationType.HIDDEN_DESCENDANTS_ARROW,
      },
    ]);
  });

  it('Adds Hidden Descendants Arrow as a decoration when a Context Menu action is applied on a selected node with a key shortcut event',
     async function() {
       const parsedTrace = await TraceLoader.traceEngine(this, 'load-simple.json.gz', {withModificationsManager: true});
       const mockViewDelegate = new MockViewDelegate();

       const flameChartView = createFlameChartView({delegate: mockViewDelegate});
       renderElementIntoDOM(flameChartView);
       flameChartView.setModel({parsedTrace, eventToRelatedInsightsMap: new Map()});

       // Find the main track to later collapse entries of
       const mainTrack = flameChartView.getMainFlameChart().timelineData()?.groups.find(group => {
         return group.name === 'Main — http://localhost:8080/';
       });
       if (!mainTrack) {
         throw new Error('Could not find main track');
       }

       // Find the first node that has children to collapse and is visible in the timeline
       const groupTreeEvents = flameChartView.getMainDataProvider().groupTreeEvents(mainTrack);
       const firstEventWithChildren = groupTreeEvents?.find(node => {
         const childrenAmount = parsedTrace.data.Renderer.entryToNode.get(node)?.children.length;
         if (!childrenAmount) {
           return false;
         }
         return childrenAmount > 0 && node.cat === 'devtools.timeline';
       });
       assert.exists(firstEventWithChildren);

       const nodeId = flameChartView.getMainDataProvider().indexForEvent(firstEventWithChildren);
       assert.exists(nodeId);

       flameChartView.getMainFlameChart().setSelectedEntry(nodeId);

       // Dispatch a shortcut keydown event that applies 'Hide Children' Context menu action
       const event = new KeyboardEvent('keydown', {code: 'KeyC'});
       flameChartView.getMainFlameChart().getCanvas().dispatchEvent(event);

       const decorationsForEntry = flameChartView.getMainFlameChart().timelineData()?.entryDecorations[nodeId];
       assert.deepEqual(decorationsForEntry, [
         {
           type: PerfUI.FlameChart.FlameChartDecorationType.HIDDEN_DESCENDANTS_ARROW,
         },
       ]);
     });

  it('Removes Hidden Descendants Arrow as a decoration when Reset Children action is applied on a node',
     async function() {
       const parsedTrace = await TraceLoader.traceEngine(this, 'load-simple.json.gz', {withModificationsManager: true});
       const mockViewDelegate = new MockViewDelegate();

       const flameChartView = createFlameChartView({delegate: mockViewDelegate});
       renderElementIntoDOM(flameChartView);
       flameChartView.setModel({parsedTrace, eventToRelatedInsightsMap: new Map()});
       Timeline.ModificationsManager.ModificationsManager.activeManager();

       // Find the main track to later collapse entries of
       let mainTrack = flameChartView.getMainFlameChart().timelineData()?.groups.find(group => {
         return group.name === 'Main — http://localhost:8080/';
       });
       if (!mainTrack) {
         throw new Error('Could not find main track');
       }

       // Find the first node that has children to collapse and is visible in the timeline
       const nodeOfGroup = flameChartView.getMainDataProvider().groupTreeEvents(mainTrack);
       const firstNodeWithChildren = nodeOfGroup?.find(node => {
         const childrenAmount = parsedTrace.data.Renderer.entryToNode.get(node)?.children.length;
         if (!childrenAmount) {
           return false;
         }
         return childrenAmount > 0 && node.cat === 'devtools.timeline';
       });
       const node = parsedTrace.data.Renderer.entryToNode.get(firstNodeWithChildren as Trace.Types.Events.Event);
       if (!node) {
         throw new Error('Could not find a visible node with children');
       }

       // Apply COLLAPSE_FUNCTION Context Menu action to the node.
       // This action will hide all the children of the passed node and add HIDDEN_DESCENDANTS_ARROW decoration to it.
       flameChartView.getMainFlameChart().modifyTree(PerfUI.FlameChart.FilterAction.COLLAPSE_FUNCTION, node?.id);

       let decorationsForEntry = flameChartView.getMainFlameChart().timelineData()?.entryDecorations[node?.id];
       assert.deepEqual(decorationsForEntry, [
         {
           type: PerfUI.FlameChart.FlameChartDecorationType.HIDDEN_DESCENDANTS_ARROW,
         },
       ]);

       mainTrack = flameChartView.getMainFlameChart().timelineData()?.groups.find(group => {
         return group.name === 'Main — http://localhost:8080/';
       });
       if (!mainTrack) {
         throw new Error('Could not find main track');
       }
       // Apply a RESET_CHILDREN action that will reveal all of the hidden children of the passed node and remove HIDDEN_DESCENDANTS_ARROW decoration from it.
       flameChartView.getMainFlameChart().modifyTree(PerfUI.FlameChart.FilterAction.RESET_CHILDREN, node?.id);

       // No decorations should exist on the node
       decorationsForEntry = flameChartView.getMainFlameChart().timelineData()?.entryDecorations[node?.id];
       assert.isUndefined(decorationsForEntry);
     });

  it('renders metrics as marker overlays w/ tooltips', async function() {
    const parsedTrace = await TraceLoader.traceEngine(this, 'crux.json.gz', {withModificationsManager: true});
    const mockViewDelegate = new MockViewDelegate();

    const flameChartView = createFlameChartView({delegate: mockViewDelegate});
    renderElementIntoDOM(flameChartView);
    await flameChartView.updateComplete;
    flameChartView.setModel({parsedTrace, eventToRelatedInsightsMap: new Map()});

    const tooltips =
        [...flameChartView.element.querySelectorAll('.overlay-type-TIMINGS_MARKER .marker-title')].map(el => {
          el?.dispatchEvent(new MouseEvent('mousemove', {
            clientX: 0,
            clientY: 0,
          }));
          return flameChartView.element.querySelector('.timeline-entry-tooltip-element')
              ?.textContent?.replaceAll('\xa0', ' ');
        });

    assert.deepEqual(tooltips, [
      '0 μsNav',
      '43.98 msL',
      '75.90 msFCP - Local939.00 msFCP - Field (URL)',
      '75.90 msLCP - Local936.00 msLCP - Field (URL)',
      '43.75 msDCL',
    ]);
  });

  describe('Context Menu', function() {
    let flameChartView: Timeline.TimelineFlameChartView.TimelineFlameChartView;
    let parsedTrace: Trace.TraceModel.ParsedTrace;
    const flameChartContainer = document.createElement('div');

    beforeEach(async function() {
      parsedTrace =
          await TraceLoader.traceEngine(this, 'recursive-blocking-js.json.gz', {withModificationsManager: true});
      const mockViewDelegate = new MockViewDelegate();

      flameChartView = createFlameChartView({delegate: mockViewDelegate});
      activeWidgets.push(flameChartView);
      // If we run these tests with animations disabled, they hide some flakes
      // where the animations are not correctly cancelled when the component is
      // destroyed.
      flameChartView.forceAnimationsForTest();
      flameChartView.setModel({parsedTrace, eventToRelatedInsightsMap: new Map()});
      flameChartView.markAsRoot();
      // IMPORTANT: we show the widget within the div, but the div is never
      // added to the DOM.
      // Adding the div to the DOM means that the tests below become flakey as
      // they rely on X/Y coordinates and assume a top left point of (0, 0); if
      // we mount the component to the DOM and another test mounts a component
      // and doesn't tidy it up, the flamechart can end up not at (0, 0) and
      // that breaks the context menu tests.
      flameChartView.show(flameChartContainer);

      Timeline.ModificationsManager.ModificationsManager.activeManager();
      sinon.stub(UI.ContextMenu.ContextMenu.prototype, 'show').resolves();
    });

    function getContextMenuItems(menu: UI.ContextMenu.ContextMenu): readonly string[] {
      return menu.defaultSection()
          .items.map(item => item.buildDescriptor().label)
          .filter((label): label is string => typeof label === 'string');
    }

    it('Does not create customized Context Menu for network track', async function() {
      // The mouse event passed to the Context Menu is used to indicate where the menu should appear. Since we don't
      // need it to actually appear for this test, pass an event with coordinates that is not in the track header.
      flameChartView.getNetworkFlameChart().onContextMenu(new MouseEvent('contextmenu', {clientX: 100, clientY: 100}));
      assert.isUndefined(flameChartView.getNetworkFlameChart().getContextMenu());
    });

    it('Creates Context Menu for Network track header with copy action', async function() {
      // So for the first track header, its x will start from beginning.
      // And its y will start after the ruler (ruler's height is 17).
      flameChartView.getNetworkFlameChart().onContextMenu(new MouseEvent('contextmenu', {clientX: 0, clientY: 17}));
      const menu = flameChartView.getNetworkFlameChart().getContextMenu();
      assert.exists(menu);
      assert.deepEqual(getContextMenuItems(menu), ['Copy track name']);
    });

    it('Create correct Context Menu for track headers in main flame chart', async function() {
      // So for the first track header, its x will start from beginning.
      // And its y will start after the ruler (ruler's height is 17).
      flameChartView.getMainFlameChart().onContextMenu(new MouseEvent('contextmenu', {clientX: 0, clientY: 17}));

      const menu = flameChartView.getMainFlameChart().getContextMenu();
      assert.exists(menu);
      assert.deepEqual(getContextMenuItems(menu), ['Copy track name', 'Configure tracks']);
    });

    describe('Context Menu Actions For Thread tracks', function() {
      beforeEach(async () => {
        // Find the Main track to later collapse entries of
        const mainTrack = flameChartView.getMainFlameChart().timelineData()?.groups.find(group => {
          return group.name === 'Main — http://127.0.0.1:8080/';
        });
        if (!mainTrack) {
          throw new Error('Could not find main track');
        }
      });

      function getMainThread(data: Trace.Handlers.ModelHandlers.Renderer.RendererHandlerData):
          Trace.Handlers.ModelHandlers.Renderer.RendererThread {
        let mainThread: Trace.Handlers.ModelHandlers.Renderer.RendererThread|null = null;
        for (const [, process] of data.processes) {
          for (const [, thread] of process.threads) {
            if (thread.name === 'CrRendererMain') {
              mainThread = thread;
              break;
            }
          }
        }
        if (!mainThread) {
          throw new Error('Could not find main thread.');
        }
        return mainThread;
      }

      function findFirstEntry(
          allEntries: readonly Trace.Types.Events.Event[],
          predicate: (entry: Trace.Types.Events.Event) => boolean): Trace.Types.Events.Event {
        const entry = allEntries.find(entry => predicate(entry));
        if (!entry) {
          throw new Error('Could not find expected entry.');
        }
        return entry;
      }

      function generateContextMenuForNodeId(nodeId: number): void {
        // Highlight the node to make the Context Menu dispatch on this node
        flameChartView.getMainFlameChart().highlightEntry(nodeId);

        const eventCoordinates = flameChartView.getMainFlameChart().entryIndexToCoordinates(nodeId);
        if (!eventCoordinates) {
          throw new Error('Coordinates were not found');
        }

        // The mouse event passed to the Context Menu is used to indicate where the menu should appear. So just simply
        // use the pixels of top left corner of the event.
        flameChartView.getMainFlameChart().onContextMenu(
            new MouseEvent('contextmenu', {clientX: eventCoordinates.x, clientY: eventCoordinates.y}));
      }

      function generateContextMenuForNode(node: Trace.Types.Events.Event): void {
        const nodeId = flameChartView.getMainDataProvider().indexForEvent(node);
        assert.isNotNull(nodeId);
        generateContextMenuForNodeId(nodeId);
      }

      it('When an entry has no children, correctly make only Hide Entry enabled in the Context Menu action',
         async function() {
           /**
            * Part of this stack looks roughly like so (with some events omitted):
            * =============== foo ===============
            * =============== foo ===============
            * =============== foo ===============
            * =============== foo ===============
            * =============== foo ===============
            * =============== foo ===============
            * =============== foo ===============
            * == now ==      == updateCounters ==  <-- ID=245
            *
            * In this test we want to test that the Context Menu option available
            * for an entry with no children and a parent is to hide given entry only.
            * Since there are no children to hide, we don't want to show 'hide children' option.
            *
            * To achieve that, we will dispatch the context menu on the 'updateCounters' function that does not have
            * children.
            * The ID of 'updateCounters' is 245.
            **/

           const nodeIdWithNoChildren = 245;
           generateContextMenuForNodeId(nodeIdWithNoChildren);

           assert.strictEqual(flameChartView.getMainFlameChart().getContextMenu()?.defaultSection().items.length, 5);
           // Hide function enabled
           assert.isTrue(flameChartView.getMainFlameChart()
                             .getContextMenu()
                             ?.defaultSection()
                             .items.at(0)
                             ?.buildDescriptor()
                             .enabled);
           // Rest of the actions disabled
           assert.isFalse(flameChartView.getMainFlameChart()
                              .getContextMenu()
                              ?.defaultSection()
                              .items.at(1)
                              ?.buildDescriptor()
                              .enabled);
           assert.isFalse(flameChartView.getMainFlameChart()
                              .getContextMenu()
                              ?.defaultSection()
                              .items.at(2)
                              ?.buildDescriptor()
                              .enabled);
           assert.isFalse(flameChartView.getMainFlameChart()
                              .getContextMenu()
                              ?.defaultSection()
                              .items.at(3)
                              ?.buildDescriptor()
                              .enabled);
           assert.isFalse(flameChartView.getMainFlameChart()
                              .getContextMenu()
                              ?.defaultSection()
                              .items.at(4)
                              ?.buildDescriptor()
                              .enabled);
         });

      it('When an entry has children, correctly make only Hide Entry and Hide Children enabled in the Context Menu action',
         async function() {
           /**
            * Part of this stack looks roughly like so (with some events omitted):
            * =============== foo ===============
            * =============== foo ===============
            * =============== foo ===============
            * =============== foo ===============
            * =============== foo ===============
            * =============== foo ===============
            * =============== foo ===============
            * ===== wait =====   ===== wait =====
            * = now =  = now =   = now =  = now =
            *
            * In this test we want to test that the Context Menu option available
            * for an entry with children and a parent is to hide given entry, and hide children only.
            * Since there are no repeating children to hide, we don't want to show 'hide repeating children' option.
            *
            * To achieve that, we will dispatch the context menu on the 'wait' function that has only non-repeating
            * children.
            **/
           const mainThread = getMainThread(parsedTrace.data.Renderer);
           const entry = findFirstEntry(mainThread.entries, entry => {
             return Trace.Types.Events.isProfileCall(entry) && entry.callFrame.functionName === 'wait';
           });
           const nodeIdWithNoChildren = flameChartView.getMainDataProvider().indexForEvent(entry);
           assert.exists(nodeIdWithNoChildren);
           generateContextMenuForNodeId(nodeIdWithNoChildren);

           // This entry has URL, so there are 5 always-shown actions, and one to add script to ignore list.
           assert.strictEqual(flameChartView.getMainFlameChart().getContextMenu()?.defaultSection().items.length, 6);
           // Hide function enabled
           assert.isTrue(flameChartView.getMainFlameChart()
                             .getContextMenu()
                             ?.defaultSection()
                             .items.at(0)
                             ?.buildDescriptor()
                             .enabled);
           // Hide children enabled
           assert.isTrue(flameChartView.getMainFlameChart()
                             .getContextMenu()
                             ?.defaultSection()
                             .items.at(1)
                             ?.buildDescriptor()
                             .enabled);
           // Rest of the actions disabled
           assert.isFalse(flameChartView.getMainFlameChart()
                              .getContextMenu()
                              ?.defaultSection()
                              .items.at(2)
                              ?.buildDescriptor()
                              .enabled);
           assert.isFalse(flameChartView.getMainFlameChart()
                              .getContextMenu()
                              ?.defaultSection()
                              .items.at(3)
                              ?.buildDescriptor()
                              .enabled);
           assert.isFalse(flameChartView.getMainFlameChart()
                              .getContextMenu()
                              ?.defaultSection()
                              .items.at(4)
                              ?.buildDescriptor()
                              .enabled);
         });

      it('When an entry has repeating children, correctly make only Hide Entry, Hide Children and Hide repeating children enabled in the Context Menu action',
         async function() {
           /**
            * Part of this stack looks roughly like so (with some events omitted):
            * =============== foo ===============
            * =============== foo ===============
            * =============== foo ===============
            * =============== foo ===============
            * =============== foo ===============
            * =============== foo ===============
            * =============== foo ===============
            * ===== wait =====   ===== wait =====
            * = now =  = now =   = now =  = now =
            *
            * In this test we want to test that the Context Menu option available
            * for an entry with children repeating children and a parent is to hide given entry, hide children and hide
            * repeating children.
            *
            * To achieve that, we will dispatch the context menu on the 'foo' function that has child 'foo' calls.
            **/

           const mainThread = getMainThread(parsedTrace.data.Renderer);
           const entry = findFirstEntry(mainThread.entries, entry => {
             return Trace.Types.Events.isProfileCall(entry) && entry.callFrame.functionName === 'foo';
           });

           const nodeId = flameChartView.getMainDataProvider().indexForEvent(entry);
           assert.exists(nodeId);

           generateContextMenuForNodeId(nodeId);

           // This entry has URL, so there are 5 always-shown actions, and one to add script to ignore list.
           assert.strictEqual(flameChartView.getMainFlameChart().getContextMenu()?.defaultSection().items.length, 6);
           // Hide function enabled
           assert.isTrue(flameChartView.getMainFlameChart()
                             .getContextMenu()
                             ?.defaultSection()
                             .items.at(0)
                             ?.buildDescriptor()
                             .enabled);
           // Hide children enabled
           assert.isTrue(flameChartView.getMainFlameChart()
                             .getContextMenu()
                             ?.defaultSection()
                             .items.at(1)
                             ?.buildDescriptor()
                             .enabled);
           // Hide repeating children enabled
           assert.isTrue(flameChartView.getMainFlameChart()
                             .getContextMenu()
                             ?.defaultSection()
                             .items.at(2)
                             ?.buildDescriptor()
                             .enabled);
           // Rest of the actions disabled
           assert.isFalse(flameChartView.getMainFlameChart()
                              .getContextMenu()
                              ?.defaultSection()
                              .items.at(3)
                              ?.buildDescriptor()
                              .enabled);
           assert.isFalse(flameChartView.getMainFlameChart()
                              .getContextMenu()
                              ?.defaultSection()
                              .items.at(4)
                              ?.buildDescriptor()
                              .enabled);
         });

      it('When an entry has no parent and has children, correctly make only Hide Children enabled in the Context Menu action',
         async function() {
           /**
            * Part of this stack looks roughly like so (with some events omitted):
            * =============== Task ==============
            * =============== foo ===============
            * =============== foo ===============
            * =============== foo ===============
            * =============== foo ===============
            * =============== foo ===============
            * =============== foo ===============
            * ===== wait =====   ===== wait =====
            * = now =  = now =   = now =  = now =
            *
            * In this test we want to test that the Context Menu option available for an entry with no parent is only to
            * hide children.
            * If an entry has no parent, we don't want to show an option to hide the entry since when an entry is hidden,
            * it is indicated by adding a decoration to the parent and if there is no parent, there is no way to show it
            * is hidden.
            *
            * To achieve that, we will dispatch the context menu on the 'Task' function that is on the top of the stack
            * and has no parent.
            **/

           const mainThread = getMainThread(parsedTrace.data.Renderer);
           const entry = findFirstEntry(mainThread.entries, entry => {
             const childrenAmount = parsedTrace.data.Renderer.entryToNode.get(entry)?.children.length;
             if (!childrenAmount) {
               return false;
             }
             return Trace.Types.Events.isRunTask(entry);
           });

           const nodeId = flameChartView.getMainDataProvider().indexForEvent(entry);
           assert.exists(nodeId);

           generateContextMenuForNodeId(nodeId);

           // Hide function disabled
           assert.isFalse(flameChartView.getMainFlameChart()
                              .getContextMenu()
                              ?.defaultSection()
                              .items.at(0)
                              ?.buildDescriptor()
                              .enabled);
           // Hide children enabled
           assert.isTrue(flameChartView.getMainFlameChart()
                             .getContextMenu()
                             ?.defaultSection()
                             .items.at(1)
                             ?.buildDescriptor()
                             .enabled);
           // Rest of the actions disabled
           assert.isFalse(flameChartView.getMainFlameChart()
                              .getContextMenu()
                              ?.defaultSection()
                              .items.at(2)
                              ?.buildDescriptor()
                              .enabled);
           assert.isFalse(flameChartView.getMainFlameChart()
                              .getContextMenu()
                              ?.defaultSection()
                              .items.at(3)
                              ?.buildDescriptor()
                              .enabled);
           assert.isFalse(flameChartView.getMainFlameChart()
                              .getContextMenu()
                              ?.defaultSection()
                              .items.at(4)
                              ?.buildDescriptor()
                              .enabled);
         });

      it('Reset Trace Context Menu action is disabled before some action has been applied', async function() {
        /**
         * Part of this stack looks roughly like so (with some events omitted):
         * =============== Task ==============
         * =============== foo ===============
         * =============== foo ===============
         * =============== foo ===============
         * =============== foo ===============
         * =============== foo ===============
         * =============== foo ===============
         * ===== wait =====   ===== wait =====
         * = now =  = now =   = now =  = now =
         *
         * In this test we want to test that the Reset Trace Context Menu option is disabled by default and enabled after
         * some action has been applied.
         *
         * To achieve that, we will first check if Reset Trace is disabled and then dispatch a Context Menu action on
         * "Task" entry and then check if Reset Trace is enabled.
         **/

        const mainThread = getMainThread(parsedTrace.data.Renderer);
        const entry = findFirstEntry(mainThread.entries, entry => Trace.Types.Events.isRunTask(entry));
        const nodeId = flameChartView.getMainDataProvider().indexForEvent(entry);
        assert.exists(nodeId);

        generateContextMenuForNodeId(nodeId);
        assert.strictEqual(flameChartView.getMainFlameChart().getContextMenu()?.defaultSection().items.length, 5);
        assert.strictEqual(
            flameChartView.getMainFlameChart().getContextMenu()?.defaultSection().items.at(4)?.buildDescriptor().label,
            'Reset trace');
        // Check that Reset Trace is disabled
        assert.isFalse(flameChartView.getMainFlameChart()
                           .getContextMenu()
                           ?.defaultSection()
                           .items.at(4)
                           ?.buildDescriptor()
                           .enabled);

        flameChartView.getMainFlameChart().modifyTree(PerfUI.FlameChart.FilterAction.MERGE_FUNCTION, nodeId);
        generateContextMenuForNodeId(nodeId);

        // Check that Reset Trace is enabled
        assert.isTrue(flameChartView.getMainFlameChart()
                          .getContextMenu()
                          ?.defaultSection()
                          .items.at(4)
                          ?.buildDescriptor()
                          .enabled);
      });

      it('When an entry has URL and is not ignored, correctly show the Add script to ignore list in the Context Menu action',
         async function() {
           const mainThread = getMainThread(parsedTrace.data.Renderer);
           const entryWithUrl = findFirstEntry(mainThread.entries, entry => {
             // Let's find the first entry with URL.
             return Trace.Types.Events.isProfileCall(entry) && Boolean(entry.callFrame.url);
           });
           generateContextMenuForNode(entryWithUrl);

           assert.strictEqual(flameChartView.getMainFlameChart().getContextMenu()?.defaultSection().items.length, 6);

           assert.strictEqual(
               flameChartView.getMainFlameChart()
                   .getContextMenu()
                   ?.defaultSection()
                   .items.at(5)
                   ?.buildDescriptor()
                   .label,
               'Add script to ignore list');
         });

      it('When an entry has URL and is ignored, correctly show the Remove script from ignore list in the Context Menu action',
         async function() {
           const mainThread = getMainThread(parsedTrace.data.Renderer);
           const entryWithIgnoredUrl = findFirstEntry(mainThread.entries, entry => {
             // Let's find the first entry with URL.
             return Trace.Types.Events.isProfileCall(entry) && Boolean(entry.callFrame.url);
           });
           Workspace.IgnoreListManager.IgnoreListManager.instance().ignoreListURL(
               urlString`${(entryWithIgnoredUrl as Trace.Types.Events.SyntheticProfileCall).callFrame.url}`);

           generateContextMenuForNode(entryWithIgnoredUrl);

           assert.strictEqual(flameChartView.getMainFlameChart().getContextMenu()?.defaultSection().items.length, 6);

           assert.strictEqual(
               flameChartView.getMainFlameChart()
                   .getContextMenu()
                   ?.defaultSection()
                   .items.at(5)
                   ?.buildDescriptor()
                   .label,
               'Remove script from ignore list');
         });
    });
  });

  describe('updating the active AI focus', () => {
    it('updates the UI Context with the active AI Call tree for the selected event', async function() {
      const parsedTrace =
          await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz', {withModificationsManager: true});
      const mockViewDelegate = new MockViewDelegate();
      const flameChartView = createFlameChartView({delegate: mockViewDelegate});
      renderElementIntoDOM(flameChartView);
      flameChartView.setModel({parsedTrace, eventToRelatedInsightsMap: new Map()});
      // Find some task in the main thread that we can build an AI Call Tree from
      const task = allThreadEntriesInTrace(parsedTrace).find(event => {
        return Trace.Types.Events.isRunTask(event) && event.dur > 5_000 &&
            AIAssistance.AICallTree.AICallTree.fromEvent(event, parsedTrace) !== null;
      });

      assert.isOk(task);
      UI.Context.Context.instance().setFlavor(AIAssistance.AIContext.AgentFocus, null);
      const selection = Timeline.TimelineSelection.selectionFromEvent(task);
      await flameChartView.setSelectionAndReveal(selection);
      await doubleRaf();  // the updating of the AI Call Tree is done in a rAF to not block.
      const flavor = UI.Context.Context.instance().flavor(AIAssistance.AIContext.AgentFocus);
      assert.instanceOf(flavor, AIAssistance.AIContext.AgentFocus);
    });
  });

  describe('Link between entries annotation in progress', function() {
    let flameChartView: Timeline.TimelineFlameChartView.TimelineFlameChartView;
    let parsedTrace: Trace.TraceModel.ParsedTrace;

    beforeEach(async function() {
      parsedTrace =
          await TraceLoader.traceEngine(this, 'recursive-blocking-js.json.gz', {withModificationsManager: true});
      const mockViewDelegate = new MockViewDelegate();

      flameChartView = createFlameChartView({delegate: mockViewDelegate});
      renderElementIntoDOM(flameChartView);
      flameChartView.setModel({parsedTrace, eventToRelatedInsightsMap: new Map()});
      Timeline.ModificationsManager.ModificationsManager.activeManager();
    });

    it('Creates a `link between entries Annotation in progress` tracking object', async function() {
      // Make sure the link annotation in the progress of creation does not exist
      assert.isNull(flameChartView.getLinkSelectionAnnotation());

      // Start creating a link between entries from an entry with ID 204
      flameChartView.onEntriesLinkAnnotationCreate(flameChartView.getMainDataProvider(), 204);

      // Make sure the link is started and only has 'from' entry set
      assert.isNotNull(flameChartView.getLinkSelectionAnnotation());
      assert.exists(flameChartView.getLinkSelectionAnnotation()?.entryFrom);
      assert.isUndefined(flameChartView.getLinkSelectionAnnotation()?.entryTo);

      // Make sure the annotation exists in the ModificationsManager
      const annotations = Timeline.ModificationsManager.ModificationsManager.activeManager()?.getAnnotations();
      assert.exists(annotations);
      assert.strictEqual(annotations?.length, 1);
      assert.strictEqual(annotations[0].type, 'ENTRIES_LINK');
    });

    it('Creates a link between entries', async function() {
      // Make sure the link annotation in the progress of creation does not exist
      assert.isNull(flameChartView.getLinkSelectionAnnotation());

      // Start creating a link between entries from an entry with ID 204
      flameChartView.onEntriesLinkAnnotationCreate(flameChartView.getMainDataProvider(), 204);
      const entryFrom = flameChartView.getMainDataProvider().eventByIndex(204);

      // Hover on another entry to complete the link
      flameChartView.updateLinkSelectionAnnotationWithToEntry(flameChartView.getMainDataProvider(), 245);
      const entryTo = flameChartView.getMainDataProvider().eventByIndex(245);
      // Make sure the entry 'to' is set
      assert.exists(flameChartView.getLinkSelectionAnnotation()?.entryTo);

      // Select the other entry to complete the link and set the one in progress to null
      flameChartView.handleToEntryOfLinkBetweenEntriesSelection(245);
      // Make sure the link annotation in progress is set to null
      assert.isNull(flameChartView.getLinkSelectionAnnotation());

      // Make sure the annotation exists in the ModificationsManager
      const annotations = Timeline.ModificationsManager.ModificationsManager.activeManager()?.getAnnotations();
      assert.exists(annotations);
      assert.strictEqual(annotations?.length, 1);
      assert.strictEqual(annotations[0].type, 'ENTRIES_LINK');
      const entriesLink = annotations[0] as Trace.Types.File.EntriesLinkAnnotation;

      assert.strictEqual(entriesLink.entryFrom, entryFrom);
      assert.strictEqual(entriesLink.entryTo, entryTo);
    });

    it('Reverses entries in the link if `to` entry timestamp is earlier than `from` entry timestamp', async function() {
      // Make sure the link annotation in the progress of creation does not exist
      assert.isNull(flameChartView.getLinkSelectionAnnotation());

      // Start creating a link between entries from an entry with ID 245
      flameChartView.onEntriesLinkAnnotationCreate(flameChartView.getMainDataProvider(), 245);
      const entryFrom = flameChartView.getMainDataProvider().eventByIndex(245);

      // Hover on another entry that starts before the entry that the link is being created from
      flameChartView.updateLinkSelectionAnnotationWithToEntry(flameChartView.getMainDataProvider(), 204);
      const entryTo = flameChartView.getMainDataProvider().eventByIndex(204);

      // Select the other entry to complete the link and set the one in progress to null
      flameChartView.handleToEntryOfLinkBetweenEntriesSelection(204);

      // Make sure the annotation exists in the ModificationsManager
      const annotations = Timeline.ModificationsManager.ModificationsManager.activeManager()?.getAnnotations();
      assert.exists(annotations);
      assert.strictEqual(annotations?.length, 1);
      assert.strictEqual(annotations[0].type, 'ENTRIES_LINK');
      const entriesLink = annotations[0] as Trace.Types.File.EntriesLinkAnnotation;

      // Make sure 'entryFrom' has an earlier timestamp and the entries `to` and `from` got switched up
      assert.strictEqual(entriesLink.entryFrom, entryTo);
      assert.strictEqual(entriesLink.entryTo, entryFrom);
    });
  });

  it('cancels debounced search updates on detach and refreshes on show', async function() {
    const parsedTrace =
        await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz', {withModificationsManager: true});
    const mockViewDelegate = new MockViewDelegate();
    const flameChartView = createFlameChartView({delegate: mockViewDelegate});
    renderElementIntoDOM(flameChartView);
    const searchableView = new UI.SearchableView.SearchableView(flameChartView, null);
    flameChartView.setSearchableView(searchableView);
    flameChartView.setModel({parsedTrace, eventToRelatedInsightsMap: new Map()});

    const searchConfig = new UI.SearchableView.SearchConfig('app.js', false, false, false);
    flameChartView.performSearch(searchConfig, false);

    const updateMatchesSpy = sinon.spy(searchableView, 'updateSearchMatchesCount');
    const clock = sinon.useFakeTimers();

    const {min, max} = parsedTrace.data.Meta.traceBounds;
    const subBounds = microsecondsTraceWindow(min, Trace.Types.Timing.Micro(max - 2_000));
    TraceBounds.TraceBounds.BoundsManager.instance().setTimelineVisibleWindow(subBounds);

    flameChartView.detach(/* overrideHideOnDetach= */ true);
    await clock.tickAsync(150);
    sinon.assert.notCalled(updateMatchesSpy);

    clock.restore();
    renderElementIntoDOM(flameChartView);
    sinon.assert.calledOnce(updateMatchesSpy);
    flameChartView.detach(/* overrideHideOnDetach= */ true);
  });

  it('creates a new time range annotation after labeling the previous one without keydown', async function() {
    const parsedTrace =
        await TraceLoader.traceEngine(this, 'recursive-blocking-js.json.gz', {withModificationsManager: true});
    const flameChartView = createFlameChartView();
    activeWidgets.push(flameChartView);
    renderElementIntoDOM(flameChartView);
    flameChartView.setModel({parsedTrace, eventToRelatedInsightsMap: new Map()});

    const manager = Timeline.ModificationsManager.ModificationsManager.activeManager();
    assert.isNotNull(manager);

    const firstStartMs = Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.min);
    const firstEndMs = Trace.Types.Timing.Milli(firstStartMs + 10);
    flameChartView.updateRangeSelection(firstStartMs, firstEndMs);

    const initialAnnotations = manager.getAnnotations();
    assert.lengthOf(initialAnnotations, 1);
    const firstAnnotation = initialAnnotations[0];
    if (firstAnnotation.type !== 'TIME_RANGE') {
      assert.fail(`Expected TIME_RANGE annotation, got ${firstAnnotation.type}`);
    }
    const originalBounds = {...firstAnnotation.bounds};

    const overlay = manager.getOverlaybyAnnotation(firstAnnotation);
    assert.isNotNull(overlay);
    flameChartView.addOverlay(overlay);
    await UI.Widget.Widget.allUpdatesComplete;

    const overlayElement = flameChartView.overlays().elementForOverlay(overlay);
    assert.isOk(overlayElement);
    const labelBox = overlayElement.querySelector<HTMLElement>('.label-text');
    assert.isOk(labelBox);

    // Simulate mouse paste into the label without dispatching any keydown event.
    labelBox.textContent = 'First range';
    labelBox.dispatchEvent(new InputEvent('input', {bubbles: true}));

    const secondStartMs = Trace.Types.Timing.Milli(firstStartMs + 20);
    const secondEndMs = Trace.Types.Timing.Milli(firstStartMs + 30);
    flameChartView.updateRangeSelection(secondStartMs, secondEndMs);

    const expectedSecondBounds = Trace.Helpers.Timing.traceWindowFromMilliSeconds(secondStartMs, secondEndMs);
    const annotations = manager.getAnnotations();
    assert.lengthOf(annotations, 2);
    const [updatedFirstAnnotation, secondAnnotation] = annotations;
    if (updatedFirstAnnotation.type !== 'TIME_RANGE' || secondAnnotation.type !== 'TIME_RANGE') {
      assert.fail('Expected TIME_RANGE annotations');
    }
    assert.strictEqual(updatedFirstAnnotation.label, 'First range');
    assert.deepEqual(updatedFirstAnnotation.bounds, originalBounds);
    assert.deepEqual(secondAnnotation.bounds, expectedSecondBounds);

    // Updating a different overlay must keep the active second range intact.
    labelBox.textContent = 'First range edited';
    labelBox.dispatchEvent(new InputEvent('input', {bubbles: true}));
    const extendedSecondEndMs = Trace.Types.Timing.Milli(firstStartMs + 40);
    flameChartView.updateRangeSelection(secondStartMs, extendedSecondEndMs);
    assert.lengthOf(manager.getAnnotations(), 2);
    assert.strictEqual(updatedFirstAnnotation.label, 'First range edited');
    assert.deepEqual(secondAnnotation.bounds,
                     Trace.Helpers.Timing.traceWindowFromMilliSeconds(secondStartMs, extendedSecondEndMs));
  });

  describe('trace state reset', () => {
    it('clears in-progress annotations when the model is cleared', async function() {
      const firstTrace =
          await TraceLoader.traceEngine(this, 'recursive-blocking-js.json.gz', {withModificationsManager: true});
      const flameChartView = createFlameChartView();
      activeWidgets.push(flameChartView);
      renderElementIntoDOM(flameChartView);
      flameChartView.setModel({parsedTrace: firstTrace, eventToRelatedInsightsMap: new Map()});

      const firstStartMs = Trace.Helpers.Timing.microToMilli(firstTrace.data.Meta.traceBounds.min);
      flameChartView.updateRangeSelection(firstStartMs, firstStartMs + 10);
      flameChartView.onEntriesLinkAnnotationCreate(flameChartView.getMainDataProvider(), 204);
      assert.isNotNull(flameChartView.getLinkSelectionAnnotation());

      Timeline.ModificationsManager.ModificationsManager.reset();
      flameChartView.setModel(null);
      assert.isNull(flameChartView.getLinkSelectionAnnotation());

      const nextTrace =
          await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz', {withModificationsManager: true});
      const nextManager = Timeline.ModificationsManager.ModificationsManager.activeManager();
      assert.isNotNull(nextManager);
      const removeAnnotationSpy = sinon.spy(nextManager, 'removeAnnotation');
      const warnSpy = sinon.spy(console, 'warn');
      const errorSpy = sinon.spy(console, 'error');

      flameChartView.setModel({parsedTrace: nextTrace, eventToRelatedInsightsMap: new Map()});
      await flameChartView.setSelectionAndReveal(null);

      const nextStartMs = Trace.Helpers.Timing.microToMilli(nextTrace.data.Meta.traceBounds.min);
      flameChartView.updateRangeSelection(nextStartMs, nextStartMs + 10);
      const nextAnnotations = nextManager.getAnnotations();
      assert.lengthOf(nextAnnotations, 1);
      assert.strictEqual(nextAnnotations[0].type, 'TIME_RANGE');
      sinon.assert.notCalled(removeAnnotationSpy);
      sinon.assert.notCalled(warnSpy);
      sinon.assert.notCalled(errorSpy);
    });

    it('clears in-progress annotations when switching directly to a new trace', async function() {
      const firstTrace =
          await TraceLoader.traceEngine(this, 'recursive-blocking-js.json.gz', {withModificationsManager: true});
      const flameChartView = createFlameChartView();
      activeWidgets.push(flameChartView);
      renderElementIntoDOM(flameChartView);
      flameChartView.setModel({parsedTrace: firstTrace, eventToRelatedInsightsMap: new Map()});

      const firstStartMs = Trace.Helpers.Timing.microToMilli(firstTrace.data.Meta.traceBounds.min);
      flameChartView.updateRangeSelection(firstStartMs, firstStartMs + 10);
      flameChartView.onEntriesLinkAnnotationCreate(flameChartView.getMainDataProvider(), 204);
      assert.isNotNull(flameChartView.getLinkSelectionAnnotation());

      const nextTrace =
          await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz', {withModificationsManager: true});
      const nextManager = Timeline.ModificationsManager.ModificationsManager.activeManager();
      assert.isNotNull(nextManager);
      const removeAnnotationSpy = sinon.spy(nextManager, 'removeAnnotation');
      const warnSpy = sinon.spy(console, 'warn');
      const errorSpy = sinon.spy(console, 'error');

      flameChartView.setModel({parsedTrace: nextTrace, eventToRelatedInsightsMap: new Map()});
      assert.isNull(flameChartView.getLinkSelectionAnnotation());

      const nextStartMs = Trace.Helpers.Timing.microToMilli(nextTrace.data.Meta.traceBounds.min);
      flameChartView.updateRangeSelection(nextStartMs, nextStartMs + 10);
      const nextAnnotations = nextManager.getAnnotations();
      assert.lengthOf(nextAnnotations, 1);
      assert.strictEqual(nextAnnotations[0].type, 'TIME_RANGE');
      sinon.assert.notCalled(removeAnnotationSpy);
      sinon.assert.notCalled(warnSpy);
      sinon.assert.notCalled(errorSpy);
    });

    it('re-enables the 3P checkbox when the model is cleared while dimmed', async function() {
      const parsedTrace =
          await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz', {withModificationsManager: true});
      const mockViewDelegate = new MockViewDelegate();
      const set3PCheckboxDisabledSpy = sinon.spy(mockViewDelegate, 'set3PCheckboxDisabled');
      const flameChartView = createFlameChartView({delegate: mockViewDelegate});
      activeWidgets.push(flameChartView);
      renderElementIntoDOM(flameChartView);
      const searchableView = new UI.SearchableView.SearchableView(flameChartView, null);
      flameChartView.setSearchableView(searchableView);
      flameChartView.setModel({parsedTrace, eventToRelatedInsightsMap: new Map()});

      const searchConfig = new UI.SearchableView.SearchConfig('app.js', false, false, false);
      flameChartView.performSearch(searchConfig, /* shouldJump= */ true);
      sinon.assert.calledWith(set3PCheckboxDisabledSpy, true);

      set3PCheckboxDisabledSpy.resetHistory();
      Timeline.ModificationsManager.ModificationsManager.reset();
      flameChartView.setModel(null);
      sinon.assert.calledOnceWithExactly(set3PCheckboxDisabledSpy, false);
    });

    it('clears the search result popover when switching directly to a new trace', async function() {
      const firstTrace =
          await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz', {withModificationsManager: true});
      const flameChartView = createFlameChartView();
      activeWidgets.push(flameChartView);
      renderElementIntoDOM(flameChartView);
      const searchableView = new UI.SearchableView.SearchableView(flameChartView, null);
      flameChartView.setSearchableView(searchableView);
      flameChartView.setModel({parsedTrace: firstTrace, eventToRelatedInsightsMap: new Map()});

      const searchConfig = new UI.SearchableView.SearchConfig('app.js', false, false, false);
      flameChartView.performSearch(searchConfig, /* shouldJump= */ true);
      assert.isNotEmpty(flameChartView.getMainFlameChart().getPopoverElementForTest().innerText);

      const nextTrace =
          await TraceLoader.traceEngine(this, 'recursive-blocking-js.json.gz', {withModificationsManager: true});
      const preparePopoverSpy = sinon.spy(flameChartView.getMainDataProvider(), 'preparePopoverElement');

      flameChartView.setModel({parsedTrace: nextTrace, eventToRelatedInsightsMap: new Map()});
      flameChartView.getMainFlameChart().update();
      flameChartView.getNetworkFlameChart().update();

      sinon.assert.notCalled(preparePopoverSpy);
      assert.strictEqual(flameChartView.getMainFlameChart().getPopoverElementForTest().innerText, '');
    });

    it('resets searchable view match state when switching directly to a trace with the same match count',
       async function() {
         const firstTrace =
             await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz', {withModificationsManager: true});
         const flameChartView = createFlameChartView();
         const searchableView = new UI.SearchableView.SearchableView(flameChartView, null);
         activeWidgets.push(flameChartView, searchableView);
         renderElementIntoDOM(searchableView);
         flameChartView.show(searchableView.element);
         flameChartView.setSearchableView(searchableView);
         flameChartView.setModel({parsedTrace: firstTrace, eventToRelatedInsightsMap: new Map()});

         searchableView.showSearchField();
         const searchInput = searchableView.contentElement.querySelector<HTMLInputElement>('#search-input-field');
         assert.isNotNull(searchInput);
         searchInput.value = 'app.js';
         searchInput.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter'}));

         const matchesCount = flameChartView.getSearchResults()?.length ?? 0;
         assert.isAbove(matchesCount, 1);
         const matchesElement = searchableView.contentElement.querySelector<HTMLElement>('.search-results-matches');
         assert.isNotNull(matchesElement);
         assert.strictEqual(matchesElement.textContent?.trim(), `1 of ${matchesCount}`);

         const secondTrace: Trace.TraceModel.ParsedTrace = {...firstTrace};
         flameChartView.setModel({parsedTrace: secondTrace, eventToRelatedInsightsMap: new Map()});
         assert.strictEqual(matchesElement.textContent?.trim(), `${matchesCount} matches`);
       });

    it('resets searchable view match state when the model is cleared', async function() {
      const parsedTrace =
          await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz', {withModificationsManager: true});
      const flameChartView = createFlameChartView();
      const searchableView = new UI.SearchableView.SearchableView(flameChartView, null);
      activeWidgets.push(flameChartView, searchableView);
      renderElementIntoDOM(searchableView);
      flameChartView.show(searchableView.element);
      flameChartView.setSearchableView(searchableView);
      flameChartView.setModel({parsedTrace, eventToRelatedInsightsMap: new Map()});

      searchableView.showSearchField();
      const searchInput = searchableView.contentElement.querySelector<HTMLInputElement>('#search-input-field');
      assert.isNotNull(searchInput);
      searchInput.value = 'app.js';
      searchInput.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter'}));

      const matchesCount = flameChartView.getSearchResults()?.length ?? 0;
      assert.isAbove(matchesCount, 1);
      const matchesElement = searchableView.contentElement.querySelector<HTMLElement>('.search-results-matches');
      assert.isNotNull(matchesElement);
      assert.strictEqual(matchesElement.textContent?.trim(), `1 of ${matchesCount}`);

      Timeline.ModificationsManager.ModificationsManager.reset();
      flameChartView.setModel(null);
      assert.strictEqual(matchesElement.textContent?.trim(), '0 of 0');
    });
  });

  it('rebinds comment manager listeners when commentManager changes', async () => {
    const initialCommentManager = new CommentManager.CommentManager.CommentManager();
    const nextCommentManager = new CommentManager.CommentManager.CommentManager();
    const removeListenerSpy = sinon.spy(initialCommentManager, 'removeEventListener');
    const addListenerSpy = sinon.spy(nextCommentManager, 'addEventListener');
    const flameChartView = createFlameChartView({commentManager: initialCommentManager});
    activeWidgets.push(flameChartView);
    renderElementIntoDOM(flameChartView);
    await flameChartView.updateComplete;

    flameChartView.commentManager = nextCommentManager;

    sinon.assert.calledWith(removeListenerSpy, CommentManager.CommentManager.Events.COMMENT_THREADS_CHANGED);
    sinon.assert.calledWith(addListenerSpy, CommentManager.CommentManager.Events.COMMENT_THREADS_CHANGED);
  });

  it('updates showMemoryGraph when setter changes and ignores redundant values', async () => {
    const view = createViewFunctionStub(Timeline.TimelineFlameChartView.TimelineFlameChartView);
    const flameChartView = createFlameChartView({view});
    activeWidgets.push(flameChartView);
    renderElementIntoDOM(flameChartView);
    assert.isTrue((await view.nextInput).showMemoryGraph);

    flameChartView.showMemoryGraph = false;
    assert.isFalse((await view.nextInput).showMemoryGraph);

    const callCount = view.callCount;
    flameChartView.showMemoryGraph = false;
    await flameChartView.updateComplete;
    sinon.assert.callCount(view, callCount);

    flameChartView.showMemoryGraph = true;
    assert.isTrue((await view.nextInput).showMemoryGraph);
  });

  it('clears insight overlays and active insight dimming on setActiveInsight(null)', async function() {
    const parsedTrace =
        await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz', {withModificationsManager: true});
    const mockViewDelegate = new MockViewDelegate();
    const set3PCheckboxDisabledSpy = sinon.spy(mockViewDelegate, 'set3PCheckboxDisabled');
    const flameChartView = createFlameChartView({delegate: mockViewDelegate});
    activeWidgets.push(flameChartView);
    renderElementIntoDOM(flameChartView);
    await flameChartView.updateComplete;
    flameChartView.setModel({parsedTrace, eventToRelatedInsightsMap: new Map()});

    flameChartView.setOverlays(
        [{
          type: 'TIME_RANGE',
          label: '',
          showDuration: true,
          bounds: parsedTrace.data.Meta.traceBounds,
        }],
        {updateTraceWindow: false},
    );
    await flameChartView.updateComplete;
    assert.lengthOf(flameChartView.element.querySelectorAll('.overlay-type-TIME_RANGE'), 1);
    sinon.assert.calledWith(set3PCheckboxDisabledSpy, true);

    set3PCheckboxDisabledSpy.resetHistory();
    flameChartView.setActiveInsight(null);
    await flameChartView.updateComplete;
    assert.lengthOf(flameChartView.element.querySelectorAll('.overlay-type-TIME_RANGE'), 0);
    sinon.assert.calledOnceWithExactly(set3PCheckboxDisabledSpy, false);
  });

  describe('network flamechart accessibility', () => {
    it('has no accessibility violations in rendered and selected network flamechart states', async function() {
      const parsedTrace =
          await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz', {withModificationsManager: true});
      const networkEvents = parsedTrace.data.NetworkRequests.byTime;
      assert.isAbove(networkEvents.length, 0);

      const flameChartView = createFlameChartView();
      activeWidgets.push(flameChartView);
      renderWidgetInVbox(flameChartView, {width: 800, height: 600});
      await flameChartView.updateComplete;

      flameChartView.setModel({parsedTrace, eventToRelatedInsightsMap: new Map()});
      await flameChartView.updateComplete;
      await doubleRaf();

      assert.isFalse(flameChartView.getNetworkDataProvider().isEmpty());
      const networkFlameChart = flameChartView.getNetworkFlameChart();
      const timelineData = networkFlameChart.timelineData();
      assert.isNotNull(timelineData);
      assert.isAtLeast(timelineData.groups.length, 1);
      assert.strictEqual(timelineData.groups[0].name, 'Network');

      const collapsedRect = networkFlameChart.contentElement.getBoundingClientRect();
      assert.isAbove(collapsedRect.width, 0);
      assert.isAbove(collapsedRect.height, 0);

      const canvas = networkFlameChart.getCanvas();
      assert.isAbove(canvas.width, 0);
      assert.isAbove(canvas.height, 0);
      assert.strictEqual(canvas.getAttribute('role'), 'tree');
      assert.strictEqual(canvas.getAttribute('aria-label'), 'Flame chart');
      assert.strictEqual(canvas.tabIndex, 0);

      // Verify collapsed network flamechart accessibility before expanding and selecting an entry.
      await assertNoAxeViolations(networkFlameChart.contentElement);

      assert.isNotTrue(timelineData.groups[0].expanded);
      networkFlameChart.toggleGroupExpand(0);
      assert.isTrue(networkFlameChart.timelineData()?.groups[0].expanded);
      await flameChartView.setSelectionAndReveal(Timeline.TimelineSelection.selectionFromEvent(networkEvents[0]));
      await flameChartView.updateComplete;
      await doubleRaf();

      const expandedRect = networkFlameChart.contentElement.getBoundingClientRect();
      assert.isAbove(expandedRect.width, 0);
      assert.isAbove(expandedRect.height, 0);
      assert.isAbove(canvas.width, 0);
      assert.isAbove(canvas.height, 0);

      // Verify expanded and entry-selected network flamechart accessibility.
      await assertNoAxeViolations(networkFlameChart.contentElement);
    });
  });

  describe('main flamechart accessibility', () => {
    it('has no accessibility violations in rendered and selected main flamechart states', async function() {
      const parsedTrace =
          await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz', {withModificationsManager: true});
      const mainEntries = allThreadEntriesInTrace(parsedTrace);
      assert.isAbove(mainEntries.length, 0);

      const flameChartView = createFlameChartView();
      activeWidgets.push(flameChartView);
      renderWidgetInVbox(flameChartView, {width: 800, height: 600});
      await flameChartView.updateComplete;

      flameChartView.setModel({parsedTrace, eventToRelatedInsightsMap: new Map()});
      await flameChartView.updateComplete;
      await doubleRaf();

      const mainFlameChart = flameChartView.getMainFlameChart();
      const timelineData = mainFlameChart.timelineData();
      assert.isNotNull(timelineData);
      assert.isAbove(timelineData.entryStartTimes.length, 0);
      assert.isAtLeast(timelineData.groups.length, 1);
      const mainGroupIndex = timelineData.groups.findIndex(group => group.name.startsWith('Main'));
      assert.isAtLeast(mainGroupIndex, 0);

      const initialRect = mainFlameChart.contentElement.getBoundingClientRect();
      assert.isAbove(initialRect.width, 0);
      assert.isAbove(initialRect.height, 0);

      const canvas = mainFlameChart.getCanvas();
      assert.isAbove(canvas.width, 0);
      assert.isAbove(canvas.height, 0);
      assert.strictEqual(canvas.getAttribute('role'), 'tree');
      assert.strictEqual(canvas.getAttribute('aria-label'), 'Flame chart');
      assert.strictEqual(canvas.tabIndex, 0);

      // Verify rendered main flamechart accessibility before selecting an entry.
      await assertNoAxeViolations(mainFlameChart.contentElement);

      const selectedEntry = mainEntries[0];
      await flameChartView.setSelectionAndReveal(Timeline.TimelineSelection.selectionFromEvent(selectedEntry));
      await flameChartView.updateComplete;
      await doubleRaf();

      const selectedRect = mainFlameChart.contentElement.getBoundingClientRect();
      assert.isAbove(selectedRect.width, 0);
      assert.isAbove(selectedRect.height, 0);
      assert.isAbove(canvas.width, 0);
      assert.isAbove(canvas.height, 0);

      // Verify entry-selected main flamechart accessibility.
      await assertNoAxeViolations(mainFlameChart.contentElement);
    });
  });
});

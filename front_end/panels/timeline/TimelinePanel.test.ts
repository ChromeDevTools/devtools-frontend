// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {after, afterEach, before, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import * as Platform from '../../core/platform/platform.js';
import * as Root from '../../core/root/root.js';
import * as SDK from '../../core/sdk/sdk.js';
import type * as TextUtils from '../../core/text_utils/text_utils.js';
import type * as Protocol from '../../generated/protocol.js';
import * as AIAssistance from '../../models/ai_assistance/ai_assistance.js';
import * as Bindings from '../../models/bindings/bindings.js';
import * as CommentManager from '../../models/comment_manager/comment_manager.js';
import * as Trace from '../../models/trace/trace.js';
import * as Workspace from '../../models/workspace/workspace.js';
import * as TraceBounds from '../../services/trace_bounds/trace_bounds.js';
import * as Tracing from '../../services/tracing/tracing.js';
import {
  assertScreenshot,
  dispatchClickEvent,
  doubleRaf,
  renderElementIntoDOM,
} from '../../testing/DOMHelpers.js';
import {
  createTarget,
  deinitializeGlobalVars,
  initializeGlobalVars,
  registerNoopActions,
  registerTestTeardown,
} from '../../testing/EnvironmentHelpers.js';
import {type StubbedFileManager, stubFileManager} from '../../testing/FileManagerHelpers.js';
import {makeCompleteEvent} from '../../testing/TraceHelpers.js';
import {TraceLoader} from '../../testing/TraceLoader.js';
import {createViewFunctionStub} from '../../testing/ViewFunctionHelpers.js';
import * as UI from '../../ui/legacy/legacy.js';
import * as SettingsUI from '../../ui/settings/settings.js';
import * as PanelUtils from '../utils/utils.js';

import * as TimelineComponents from './components/components.js';
import * as Timeline from './timeline.js';

async function contentDataToFile(contentData: TextUtils.ContentData.ContentData): Promise<Trace.Types.File.TraceFile> {
  if (contentData.isTextContent) {
    return JSON.parse(contentData.text) as Trace.Types.File.TraceFile;
  }

  const decoded = Common.Base64.decode(contentData.base64);
  const text = await Common.Gzip.arrayBufferToString(decoded.buffer);
  return JSON.parse(text) as Trace.Types.File.TraceFile;
}

describe('TimelinePanel', function() {
  if (this.timeout() > 0) {
    this.timeout(30_000);
  }

  before(async () => {
    await initializeGlobalVars();
  });

  after(async () => {
    await deinitializeGlobalVars();
  });

  let timeline: Timeline.TimelinePanel.TimelinePanel;
  let traceModel: Trace.TraceModel.Model;
  let resourceLoader: SDK.PageResourceLoader.PageResourceLoader;
  let targetManager: SDK.TargetManager.TargetManager;
  let isolateManager: SDK.IsolateManager.IsolateManager;
  beforeEach(() => {
    registerTestTeardown(SettingsUI.SettingUIRegistration.resetSettings);
    for (const descriptor of [SettingsUI.TimelineSettings.timelineCaptureSelectorStatsSettingDescriptor,
                              SettingsUI.TimelineSettings.timelineCaptureLayersAndPicturesSettingDescriptor,
                              SettingsUI.TimelineSettings.timelineDisableJsSamplingSettingDescriptor,
                              SettingsUI.TimelineSettings.timelineScreenshotCaptureModeSettingDescriptor,
                              SettingsUI.TimelineSettings.timelineShowScreenshotsSettingDescriptor,
                              SettingsUI.TimelineSettings.timelineShowMemorySettingDescriptor,
                              SettingsUI.TimelineSettings.timelineDimThirdPartiesSettingDescriptor,
                              SettingsUI.TimelineSettings.timelineShowExtensionDataSettingDescriptor,
    ]) {
      SettingsUI.SettingUIRegistration.register(descriptor, {});
    }
    registerNoopActions(
        ['timeline.toggle-recording', 'timeline.record-reload', 'timeline.show-history', 'components.collect-garbage']);
    targetManager = SDK.TargetManager.TargetManager.instance();
    isolateManager = SDK.IsolateManager.IsolateManager.instance();
    const workspace = Workspace.Workspace.WorkspaceImpl.instance();
    const resourceMapping = new Bindings.ResourceMapping.ResourceMapping(targetManager, workspace);
    const ignoreListManager = Workspace.IgnoreListManager.IgnoreListManager.instance({forceNew: true});
    Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance({
      forceNew: true,
      resourceMapping,
      targetManager,
      workspace,
      ignoreListManager,
    });
    Timeline.ModificationsManager.ModificationsManager.reset();
    traceModel = Trace.TraceModel.Model.createWithAllHandlers();
    resourceLoader = {loadResource: sinon.stub()} as unknown as SDK.PageResourceLoader.PageResourceLoader;
    timeline = Timeline.TimelinePanel.TimelinePanel.instance({
      forceNew: true,
      resourceLoader,
      targetManager,
      isolateManager,
      commentManager: new CommentManager.CommentManager.CommentManager(),
      traceModel,
    });
    renderElementIntoDOM(timeline);
  });

  afterEach(async () => {
    timeline.detach(/* overrideHideOnDetach= */ true);
    Timeline.TimelinePanel.TimelinePanel.removeInstance();
    Workspace.IgnoreListManager.IgnoreListManager.removeInstance();
    Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.removeInstance();
  });

  it('should keep other tracks when the custom tracks setting is toggled', async function() {
    const events =
        await TraceLoader.rawEvents(this, 'extension-tracks-and-marks.json.gz') as Trace.Types.Events.Event[];
    await timeline.loadingComplete(events, null, null);
    const tracksBeforeDisablingSetting = timeline.getFlameChart().getMainDataProvider().timelineData().groups;
    const data = traceModel.parsedTrace()?.data;
    const extensionTracksInTrace = data?.ExtensionTraceData.extensionTrackData;
    const extensionTrackInTraceNames = extensionTracksInTrace?.flatMap(
        track => track.isTrackGroup ? [...Object.keys(track.entriesByTrack), track.name] : track.name);

    assert.exists(extensionTrackInTraceNames);

    // Test that extension tracks from the trace model are rendered in
    // the flamechart data.
    const extensionTracksInFlamechartBeforeDisabling =
        tracksBeforeDisablingSetting
            .filter(track =>
                        track.jslogContext === Timeline.CompatibilityTracksAppender.VisualLoggingTrackName.EXTENSION)
            .map(track => track.name.split(' — Custom track')[0]);
    const nonExtensionTrackNames =
        tracksBeforeDisablingSetting
            .filter(track =>
                        track.jslogContext !== Timeline.CompatibilityTracksAppender.VisualLoggingTrackName.EXTENSION)
            .map(track => track.name);

    assert.includeMembers(extensionTracksInFlamechartBeforeDisabling, extensionTrackInTraceNames.map(track => track));
    assert.lengthOf(extensionTracksInFlamechartBeforeDisabling, extensionTrackInTraceNames.length);

    // Disable setting
    const customTracksSetting = Timeline.TimelinePanel.TimelinePanel.extensionDataVisibilitySetting();
    customTracksSetting.set(false);

    // Test that extension tracks are not rendered in the flamechart,
    // but other tracks are.
    const tracksAfterDisablingSetting = timeline.getFlameChart().getMainDataProvider().timelineData().groups;
    const extensionTracksAfterDisabling = tracksAfterDisablingSetting.filter(
        track => track.jslogContext === Timeline.CompatibilityTracksAppender.VisualLoggingTrackName.EXTENSION);
    const trackNamesAfterDisablingSetting =
        tracksAfterDisablingSetting.map(track => track.name.split(' — Custom track')[0]);
    assert.lengthOf(extensionTracksAfterDisabling, 0);
    assert.deepEqual(trackNamesAfterDisablingSetting, nonExtensionTrackNames);

    // Enable setting again
    customTracksSetting.set(true);

    const tracksAfterEnablingSetting = timeline.getFlameChart().getMainDataProvider().timelineData().groups;
    assert.deepEqual(tracksBeforeDisablingSetting, tracksAfterEnablingSetting);
  });

  it('should keep marker overlays when the custom tracks setting is toggled', async function() {
    const events = await TraceLoader.rawEvents(this, 'web-dev.json.gz') as Trace.Types.Events.Event[];
    await timeline.loadingComplete(events, null, null);
    const overlaysBeforeDisablingSetting = timeline.getFlameChart().overlays().allOverlays();

    // Test that overlays are rendered in the timeline
    assert.isAbove(overlaysBeforeDisablingSetting.length, 0);

    // Disable setting
    const customTracksSetting = Timeline.TimelinePanel.TimelinePanel.extensionDataVisibilitySetting();
    customTracksSetting.set(false);

    // Test that overlays remain untouched
    const overlaysAfterDisablingSetting = timeline.getFlameChart().overlays().allOverlays();
    assert.deepEqual(overlaysBeforeDisablingSetting, overlaysAfterDisablingSetting);

    // Enable setting again
    customTracksSetting.set(true);

    const overlaysAfterEnablingSetting = timeline.getFlameChart().overlays().allOverlays();
    assert.deepEqual(overlaysBeforeDisablingSetting, overlaysAfterEnablingSetting);
  });

  it('keeps entries set to be dimmed as so after toggling the custom tracks setting', async function() {
    const events = await TraceLoader.rawEvents(this, 'web-dev.json.gz') as Trace.Types.Events.Event[];
    await timeline.loadingComplete(events, null, null);
    const thirdPartyDimSetting = Common.Settings.Settings.instance().createSetting('timeline-dim-third-parties', false);

    // Dim 3P entries.
    thirdPartyDimSetting.set(true);
    const dimIndicesBeforeToggle = timeline.getFlameChart().getMainFlameChart().getDimIndices();
    assert.exists(dimIndicesBeforeToggle);
    assert.isAbove(dimIndicesBeforeToggle.length, 0);

    // Toggle the custom track setting and verify 3P entries remain dimmed.
    Timeline.TimelinePanel.TimelinePanel.extensionDataVisibilitySetting().set(true);
    const dimIndicesAfterToggle = timeline.getFlameChart().getMainFlameChart().getDimIndices();
    assert.exists(dimIndicesAfterToggle);
    assert.isAbove(dimIndicesAfterToggle.length, 0);
  });

  it('keeps annotations after toggling the custom tracks setting and does not aria alert the user twice',
     async function() {
       const events = await TraceLoader.rawEvents(this, 'web-dev.json.gz') as Trace.Types.Events.Event[];
       await timeline.loadingComplete(events, null, null);
       const data = traceModel.parsedTrace()?.data;
       assert.isOk(data?.Meta.traceBounds.min);
       const modificationsManager = Timeline.ModificationsManager.ModificationsManager.activeManager();
       assert.isOk(modificationsManager);
       const ariaAlertStub = sinon.spy(UI.ARIAUtils.LiveAnnouncer, 'alert');
       // Add an annotation
       modificationsManager.createAnnotation({
         bounds: Trace.Helpers.Timing.traceWindowFromMicroSeconds(data.Meta.traceBounds.min, data.Meta.traceBounds.max),
         type: 'TIME_RANGE',
         label: '',
       },
                                             {loadedFromFile: false, muteAriaNotifications: false});

       sinon.assert.calledOnceWithExactly(ariaAlertStub, 'The time range annotation has been added');

       const annotationsBeforeToggle =
           timeline.getFlameChart().overlays().allOverlays().filter(e => e.type === 'TIME_RANGE');
       assert.exists(annotationsBeforeToggle);
       assert.lengthOf(annotationsBeforeToggle, 1);

       // Toggle the custom track setting and verify annotations remain.
       Timeline.TimelinePanel.TimelinePanel.extensionDataVisibilitySetting().set(true);
       const annotationsAfterToggle =
           timeline.getFlameChart().overlays().allOverlays().filter(e => e.type === 'TIME_RANGE');
       assert.exists(annotationsAfterToggle);
       assert.isAbove(annotationsAfterToggle.length, 0);

       // Ensure the alert wasn't fired again after the custom tracks setting
       // was toggled.
       sinon.assert.calledOnce(ariaAlertStub);
     });

  it('clears out AI related contexts when the user presses "Clear"', async () => {
    const context = UI.Context.Context.instance();

    const mockParsedTrace = {insights: new Map()} as Trace.TraceModel.ParsedTrace;
    context.setFlavor(AIAssistance.AIContext.AgentFocus,
                      AIAssistance.AIContext.AgentFocus.fromParsedTrace(mockParsedTrace));

    const clearButton = timeline.element.querySelector('[title="Clear"]');
    assert.isOk(clearButton);
    dispatchClickEvent(clearButton);

    assert.isNull(context.flavor(AIAssistance.AIContext.AgentFocus));
  });

  it('resets the active SyntheticEventsManager when the user presses "Clear"', () => {
    Trace.Helpers.SyntheticEvents.SyntheticEventsManager.createAndActivate([]);
    assert.isOk(Trace.Helpers.SyntheticEvents.SyntheticEventsManager.getActiveManager());

    const clearButton = timeline.element.querySelector('[title="Clear"]');
    assert.isOk(clearButton);
    dispatchClickEvent(clearButton);

    assert.throws(() => Trace.Helpers.SyntheticEvents.SyntheticEventsManager.getActiveManager());
  });

  it('clears the active selection without an ARIA alert when the user presses "Clear"', () => {
    const ariaAlertStub = sinon.stub(UI.ARIAUtils.LiveAnnouncer, 'alert');
    timeline.select(Timeline.TimelineSelection.selectionFromEvent(makeCompleteEvent('RunTask', 100, 50)));
    ariaAlertStub.resetHistory();

    const clearButton = timeline.element.querySelector('[title="Clear"]');
    assert.isOk(clearButton);
    dispatchClickEvent(clearButton);

    sinon.assert.notCalled(ariaAlertStub);
    // Calling select(null) afterwards must not fire a "selection cleared" alert,
    // confirming that selection was already cleared without going through select().
    timeline.select(null);
    sinon.assert.notCalled(ariaAlertStub);
  });

  it('includes the trace metadata when saving to a file', async function() {
    const events = await TraceLoader.rawEvents(this, 'web-dev-with-commit.json.gz') as Trace.Types.Events.Event[];
    const metadata = await TraceLoader.metadata(this, 'web-dev-with-commit.json.gz');
    const fileManager = stubFileManager();
    await timeline.loadingComplete(events, null, metadata);

    await timeline.saveToFile({
      includeResourceContent: false,
      includeSourceMaps: false,
      addModifications: false,
      shouldCompress: false,
    });

    sinon.assert.calledOnce(fileManager.save);

    const [, contentData] = fileManager.save.getCall(0).args;

    // Assert that each value in the metadata of the JSON matches the metadata in memory.
    // We can't do a simple deepEqual() on the two objects as the in-memory
    // contains values that are `undefined` which do not exist in the JSON
    // version.
    const file = await contentDataToFile(contentData);
    for (const k in file.metadata) {
      const key = k as keyof Trace.Types.File.MetaData;
      assert.deepEqual(file.metadata[key], metadata[key]);
    }
  });

  function makeFakeBounds(min: number, max: number): Trace.Types.Timing.TraceWindowMicro {
    return {
      min: Trace.Types.Timing.Micro(min),
      max: Trace.Types.Timing.Micro(max),
      range: Trace.Types.Timing.Micro(max - min),
    };
  }

  describe('calculateAutoZoomWindow', () => {
    it('returns null if there are no main thread entries', () => {
      const bounds = makeFakeBounds(100, 1000);
      const zoomWindow = Timeline.TimelinePanel.calculateAutoZoomWindow(
          bounds,
          [],
      );
      assert.isNull(zoomWindow);
    });

    it('returns the calculated window if main thread entries exist', () => {
      const bounds = makeFakeBounds(100, 1000);
      const event1 = makeCompleteEvent('Program', 100, 50);
      const event2 = makeCompleteEvent('Program', 200, 50);
      const zoomWindow = Timeline.TimelinePanel.calculateAutoZoomWindow(
          bounds,
          [event1, event2],
      );
      assert.isNotNull(zoomWindow);
      assert.strictEqual(zoomWindow?.min, Trace.Types.Timing.Micro(100));
      assert.strictEqual(zoomWindow?.max, Trace.Types.Timing.Micro(257.5));
    });
  });

  it('correctly sets minimap bounds and visible window when loading a trace with breadcrumbs', async function() {
    const boundsManager = TraceBounds.TraceBounds.BoundsManager.instance();

    const {traceEvents, metadata} = await TraceLoader.traceFile(this, 'web-dev-modifications.json.gz');
    await timeline.loadingComplete(traceEvents as Trace.Types.Events.Event[], null, metadata);

    const state = boundsManager.state();
    assert.isOk(state);

    const activeBreadcrumb =
        Timeline.ModificationsManager.ModificationsManager.activeManager()?.getTimelineBreadcrumbs().activeBreadcrumb;
    assert.isOk(activeBreadcrumb);

    // The minimap bounds and the visible window should match the active breadcrumb window
    // and not be overwritten by the default main-thread activity auto-zoom range.
    assert.deepEqual(state.micro.minimapTraceBounds, activeBreadcrumb.window);
    assert.deepEqual(state.micro.timelineTraceWindow, activeBreadcrumb.window);
  });

  it('restores active breadcrumb bounds and reuses the ModificationsManager when switching back to a trace in history',
     async function() {
       const boundsManager = TraceBounds.TraceBounds.BoundsManager.instance();

       const firstTrace = await TraceLoader.traceFile(this, 'web-dev-modifications.json.gz');
       await timeline.loadingComplete(firstTrace.traceEvents as Trace.Types.Events.Event[], null, firstTrace.metadata);
       const firstManager = Timeline.ModificationsManager.ModificationsManager.activeManager();
       assert.exists(firstManager);
       const expectedBreadcrumb = firstManager.getTimelineBreadcrumbs().activeBreadcrumb;

       const secondEvents = await TraceLoader.rawEvents(this, 'web-dev.json.gz') as Trace.Types.Events.Event[];
       await timeline.loadingStarted();
       await timeline.loadingComplete(secondEvents, null, null);
       const secondManager = Timeline.ModificationsManager.ModificationsManager.activeManager();
       assert.exists(secondManager);
       assert.notStrictEqual(secondManager, firstManager);

       timeline.navigateHistory(1);

       const reactivatedManager = Timeline.ModificationsManager.ModificationsManager.activeManager();
       assert.strictEqual(reactivatedManager, firstManager);
       assert.lengthOf(firstManager.getAnnotations(), 2);
       assert.lengthOf(firstManager.getEntriesFilter().expandableEntries(), 1);
       assert.lengthOf(firstManager.getEntriesFilter().invisibleEntries(), 108);

       const state = boundsManager.state();
       assert.exists(state);
       assert.deepEqual(state.micro.minimapTraceBounds, expectedBreadcrumb.window);
       assert.deepEqual(state.micro.timelineTraceWindow, expectedBreadcrumb.window);
     });

  it('keeps BoundsManager and BreadcrumbsUI synced on a non-leaf active breadcrumb when switching traces',
     async function() {
       const boundsManager = TraceBounds.TraceBounds.BoundsManager.instance();

       const firstEvents = await TraceLoader.rawEvents(this, 'web-dev.json.gz') as Trace.Types.Events.Event[];
       await timeline.loadingComplete(firstEvents, null, null);
       const firstManager = Timeline.ModificationsManager.ModificationsManager.activeManager();
       assert.exists(firstManager);

       const breadcrumbs = firstManager.getTimelineBreadcrumbs();
       const fullWindow = breadcrumbs.initialBreadcrumb.window;
       const quarter = Math.floor(fullWindow.range / 4);
       const firstChildWindow = Trace.Helpers.Timing.traceWindowFromMicroSeconds(
           Trace.Types.Timing.Micro(fullWindow.min + quarter),
           Trace.Types.Timing.Micro(fullWindow.max - quarter),
       );
       const secondChildWindow = Trace.Helpers.Timing.traceWindowFromMicroSeconds(
           Trace.Types.Timing.Micro(firstChildWindow.min + Math.floor(firstChildWindow.range / 4)),
           Trace.Types.Timing.Micro(firstChildWindow.max - Math.floor(firstChildWindow.range / 4)),
       );
       const firstChild = breadcrumbs.add(firstChildWindow);
       breadcrumbs.add(secondChildWindow);
       breadcrumbs.setActiveBreadcrumb(firstChild, {removeChildBreadcrumbs: false, updateVisibleWindow: true});

       const secondEvents =
           await TraceLoader.rawEvents(this, 'web-dev-with-commit.json.gz') as Trace.Types.Events.Event[];
       await timeline.loadingStarted();
       await timeline.loadingComplete(secondEvents, null, null);

       timeline.navigateHistory(1);
       await timeline.updateComplete;

       const state = boundsManager.state();
       assert.exists(state);
       assert.deepEqual(state.micro.minimapTraceBounds, firstChild.window);
       assert.deepEqual(state.micro.timelineTraceWindow, firstChild.window);

       const breadcrumbSpans = timeline.element.querySelectorAll('.breadcrumb .range');
       assert.lengthOf(breadcrumbSpans, 3);
       assert.isTrue(breadcrumbSpans[1].classList.contains('active-breadcrumb'));
       assert.isFalse(breadcrumbSpans[2].classList.contains('active-breadcrumb'));
     });

  describe('auto-toggling the sidebar', () => {
    function setupStubs(config: {
      sidebarHasBeenOpened: boolean,
      sidebarIsShowing: boolean,
    }): void {
      sinon.stub(TimelineComponents.Sidebar.SidebarWidget.prototype, 'sidebarHasBeenOpened')
          .returns(config.sidebarHasBeenOpened);
      sinon.stub(UI.SplitWidget.SplitWidget.prototype, 'sidebarIsShowing').returns(config.sidebarIsShowing);
    }

    it('opens the sidebar once a trace is imported if the user has not seen it before', async function() {
      setupStubs({sidebarHasBeenOpened: false, sidebarIsShowing: false});
      timeline.detach(/* overrideHideOnDetach= */ true);
      timeline = Timeline.TimelinePanel.TimelinePanel.instance({
        forceNew: true,
        resourceLoader,
        targetManager,
        isolateManager,
        commentManager: new CommentManager.CommentManager.CommentManager(),
        traceModel,
      });
      renderElementIntoDOM(timeline);
      const showBothStub = sinon.stub(timeline.splitWidget(), 'showBoth').callsFake(() => {});
      const events = await TraceLoader.rawEvents(this, 'web-dev.json.gz') as Trace.Types.Events.Event[];
      await timeline.loadingComplete(events, null, null);

      sinon.assert.calledOnce(showBothStub);
    });

    it('does not open the sidebar if the user has seen it already', async function() {
      setupStubs({sidebarHasBeenOpened: true, sidebarIsShowing: false});
      timeline.detach(/* overrideHideOnDetach= */ true);
      timeline = Timeline.TimelinePanel.TimelinePanel.instance({
        forceNew: true,
        resourceLoader,
        targetManager,
        isolateManager,
        commentManager: new CommentManager.CommentManager.CommentManager(),
        traceModel,
      });
      renderElementIntoDOM(timeline);
      const showBothStub = sinon.stub(timeline.splitWidget(), 'showBoth').callsFake(() => {});
      const events = await TraceLoader.rawEvents(this, 'web-dev.json.gz') as Trace.Types.Events.Event[];
      await timeline.loadingComplete(events, null, null);

      sinon.assert.notCalled(showBothStub);
    });
  });

  describe('executeRecordAndReload', () => {
    it('shows the timeline view that then starts a recording', async function() {
      const uiView = UI.ViewManager.ViewManager.instance({forceNew: true});
      const showViewStub = sinon.stub(uiView, 'showView');

      sinon.stub(timeline, 'recordReload').callsFake(() => {
        timeline.dispatchEventToListeners(Timeline.TimelinePanel.Events.RECORDING_COMPLETED, {traceIndex: 0});
      });
      sinon.stub(traceModel, 'parsedTrace').returns({} as Trace.TraceModel.ParsedTrace);

      await Timeline.TimelinePanel.TimelinePanel.executeRecordAndReload();
      sinon.assert.calledWith(showViewStub, 'timeline');
    });

    it('brings the primary page target to the front before starting a recording', async function() {
      const primaryTarget = createTarget({targetManager});
      try {
        const uiView = UI.ViewManager.ViewManager.instance({forceNew: true});
        sinon.stub(uiView, 'showView');
        const bringToFrontSpy = sinon.spy(primaryTarget.pageAgent(), 'invoke_bringToFront');
        const recordReloadStub = sinon.stub(timeline, 'recordReload').callsFake(() => {
          timeline.dispatchEventToListeners(Timeline.TimelinePanel.Events.RECORDING_COMPLETED, {traceIndex: 0});
        });
        sinon.stub(traceModel, 'parsedTrace').returns({} as Trace.TraceModel.ParsedTrace);

        await Timeline.TimelinePanel.TimelinePanel.executeRecordAndReload();
        sinon.assert.calledOnce(bringToFrontSpy);
        sinon.assert.callOrder(bringToFrontSpy, recordReloadStub);
      } finally {
        primaryTarget.dispose('test');
      }
    });

    it('rejects and removes the recording listener when the abort signal fires', async function() {
      const uiView = UI.ViewManager.ViewManager.instance({forceNew: true});
      sinon.stub(uiView, 'showView');
      const abortController = new AbortController();
      sinon.stub(timeline, 'recordReload').callsFake(() => {
        abortController.abort();
      });

      let thrownError: unknown;
      try {
        await Timeline.TimelinePanel.TimelinePanel.executeRecordAndReload({signal: abortController.signal});
      } catch (err) {
        thrownError = err;
      }

      assert.instanceOf(thrownError, Error);
      assert.strictEqual(thrownError.message, 'Recording was aborted');
      assert.isFalse(timeline.hasEventListeners(Timeline.TimelinePanel.Events.RECORDING_COMPLETED));
    });
  });

  describe('saveToFile', function() {
    let fileManager: StubbedFileManager;
    let saveSpy: sinon.SinonStub;
    let closeSpy: sinon.SinonStub;

    beforeEach(() => {
      fileManager = stubFileManager();
      saveSpy = fileManager.save;
      closeSpy = fileManager.close;
    });

    describe('with gz', function() {
      it('saves a regular trace file', async function() {
        const {traceEvents, metadata} = await TraceLoader.traceFile(this, 'web-dev.json.gz');
        await timeline.innerSaveToFile(traceEvents, metadata, {
          includeResourceContent: false,
          includeSourceMaps: false,
          addModifications: false,
          shouldCompress: true,
        });

        sinon.assert.calledOnce(saveSpy);
        sinon.assert.calledOnce(closeSpy);

        const [fileName, contentData] = saveSpy.getCall(0).args;
        assert.match(fileName, /Trace-[\d|T]+\.json.gz$/);

        const file = await contentDataToFile(contentData);
        assert.isUndefined(file.metadata.enhancedTraceVersion);
        assert.deepEqual(file.traceEvents, traceEvents);

        // All `StubScriptCatchup` should have durations
        for (const event of file.traceEvents) {
          if (event.name === 'StubScriptCatchup') {
            assert.isDefined(event.dur);
          }
        }
      });

      it('saves a CPU profile trace file', async function() {
        const profile = await TraceLoader.rawCPUProfile(this, 'node-fibonacci-website.cpuprofile.gz');
        const file = Trace.Helpers.SamplesIntegrator.SamplesIntegrator.createFakeTraceFromCpuProfile(
            profile, Trace.Types.Events.ThreadID(1));
        const {traceEvents, metadata} = file;

        await timeline.innerSaveToFile(traceEvents, metadata, {
          includeResourceContent: false,
          includeSourceMaps: false,
          addModifications: false,
          shouldCompress: true,
        });

        sinon.assert.calledOnce(saveSpy);
        sinon.assert.calledOnce(closeSpy);

        const [fileName, contentData] = saveSpy.getCall(0).args;
        assert.match(fileName, /CPU-[\d|T]+\.cpuprofile.gz$/);

        const traceFile = await contentDataToFile(contentData);
        const cpuFile = traceFile as unknown as Protocol.Profiler.Profile;
        const profile2 = Trace.Helpers.SamplesIntegrator.SamplesIntegrator.extractCpuProfileFromFakeTrace(traceEvents);
        assert.deepEqual(cpuFile, profile2);
      });

      it('saves an enhanced trace file without sourcemaps', async function() {
        const {traceEvents, metadata} = await TraceLoader.traceFile(this, 'enhanced-traces.json');
        await timeline.innerSaveToFile(traceEvents, metadata, {
          includeResourceContent: true,
          includeSourceMaps: false,
          addModifications: false,
          shouldCompress: true,
        });

        sinon.assert.calledOnce(saveSpy);
        sinon.assert.calledOnce(closeSpy);

        const [fileName, contentData] = saveSpy.getCall(0).args;
        assert.match(fileName, /Trace-[\d|T]+\.json\.gz$/);

        const file = await contentDataToFile(contentData);
        assert.isDefined(file.metadata.enhancedTraceVersion);
        assert.isUndefined(file.metadata.sourceMaps);
      });

      it('saves an enhanced trace file with sourcemaps', async function() {
        const {traceEvents, metadata} = await TraceLoader.traceFile(this, 'dupe-js-inline-maps.json.gz');
        await timeline.innerSaveToFile(traceEvents, metadata, {
          includeResourceContent: true,
          includeSourceMaps: true,
          addModifications: false,
          shouldCompress: true,
        });

        sinon.assert.calledOnce(saveSpy);
        sinon.assert.calledOnce(closeSpy);

        const [fileName, contentData] = saveSpy.getCall(0).args;
        assert.match(fileName, /Trace-[\d|T]+\.json\.gz$/);

        const file = await contentDataToFile(contentData);
        assert.isDefined(file.metadata.enhancedTraceVersion);
        assert.isDefined(file.metadata.sourceMaps);
      });

      it('saves a trace file with modifications', async function() {
        const {traceEvents, metadata} = await TraceLoader.traceFile(this, 'web-dev.json.gz');
        // Load to initialize modification manager
        await timeline.loadingComplete(traceEvents as Trace.Types.Events.Event[], null, metadata);
        const modificationsManager = Timeline.ModificationsManager.ModificationsManager.activeManager();
        assert.isOk(modificationsManager);

        modificationsManager.createAnnotation({
          bounds: Trace.Helpers.Timing.traceWindowFromMicroSeconds(Trace.Types.Timing.Micro(1),
                                                                   Trace.Types.Timing.Micro(2)),
          type: 'TIME_RANGE',
          label: 'Test Annotation',
        },
                                              {loadedFromFile: false, muteAriaNotifications: false});

        await timeline.saveToFile({
          includeResourceContent: false,
          includeSourceMaps: false,
          addModifications: true,
          shouldCompress: true,
        });

        sinon.assert.calledOnce(saveSpy);
        sinon.assert.calledOnce(closeSpy);

        const [, contentData] = saveSpy.getCall(0).args;
        const file = await contentDataToFile(contentData);
        assert.isDefined(file.metadata.modifications);
        assert.lengthOf(file.metadata.modifications.annotations.labelledTimeRanges, 1);
        assert.strictEqual(file.metadata.modifications.annotations.labelledTimeRanges[0].label, 'Test Annotation');
      });
    });

    describe('without gz', function() {
      it('saves a regular trace file', async function() {
        const {traceEvents, metadata} = await TraceLoader.traceFile(this, 'web-dev.json.gz');
        await timeline.innerSaveToFile(traceEvents, metadata, {
          includeResourceContent: false,
          includeSourceMaps: false,
          addModifications: false,
          shouldCompress: false,
        });

        sinon.assert.calledOnce(saveSpy);
        sinon.assert.calledOnce(closeSpy);

        const [fileName, contentData] = saveSpy.getCall(0).args;
        assert.match(fileName, /Trace-[\d|T]+\.json$/);

        const file = await contentDataToFile(contentData);
        assert.isUndefined(file.metadata.enhancedTraceVersion);
        assert.deepEqual(file.traceEvents, traceEvents);
      });
    });

    describe('removes chrome-extensions content', function() {
      it('from trace events when saving a trace with "Include script content" on', async function() {
        const {traceEvents, metadata} =
            await TraceLoader.traceFile(this, 'chrome-ext-sourcemap-script-content.json.gz');
        await timeline.loadingComplete(traceEvents as Trace.Types.Events.Event[], null, metadata);

        // 7192505913775043000.8 matches a chrome-extension script in the trace
        let extensionEventsWithContent = traceEvents.filter(value => {
          return value.cat === 'disabled-by-default-devtools.v8-source-rundown-sources' &&
              `${(value as Trace.Types.Events.RundownScriptSource).args.data.isolate}.${
                  (value as Trace.Types.Events.RundownScriptSource).args.data.scriptId}` === '7192505913775043000.8';
        });

        // loading the trace and verifying the chrome extension script has associated source text
        let castedEvent = (extensionEventsWithContent[0] as Trace.Types.Events.RundownScriptSource);
        assert.lengthOf(extensionEventsWithContent, 1);
        assert.isDefined(castedEvent.args.data.sourceText);

        await timeline.saveToFile({
          includeResourceContent: true,
          includeSourceMaps: false,
          addModifications: false,
          shouldCompress: false,
        });

        sinon.assert.calledOnce(saveSpy);
        sinon.assert.calledOnce(closeSpy);

        const [fileName, contentData] = saveSpy.getCall(0).args;
        assert.match(fileName, /Trace-[\d|T]+\.json$/);

        const file = await contentDataToFile(contentData);
        assert.isDefined(file.metadata.enhancedTraceVersion);

        // getting the same trace as before, but this time after saving has happened.
        extensionEventsWithContent = file.traceEvents?.filter(value => {
          return value.cat === 'disabled-by-default-devtools.v8-source-rundown-sources' &&
              `${(value as Trace.Types.Events.RundownScriptSource).args.data.isolate}.${
                  (value as Trace.Types.Events.RundownScriptSource).args.data.scriptId}` === '7192505913775043000.8';
        });

        // the associated source text is now undefined from the chrome-extension script
        castedEvent = (extensionEventsWithContent[0] as Trace.Types.Events.RundownScriptSource);
        assert.lengthOf(extensionEventsWithContent, 1);
        assert.isUndefined(castedEvent.args.data.sourceText);

        // non-extension script content is still present (7192505913775043000.10)
        extensionEventsWithContent = file.traceEvents?.filter(value => {
          return value.cat === 'disabled-by-default-devtools.v8-source-rundown-sources' &&
              `${(value as Trace.Types.Events.RundownScriptSource).args.data.isolate}.${
                  (value as Trace.Types.Events.RundownScriptSource).args.data.scriptId}` === '7192505913775043000.10';
        });
        castedEvent = (extensionEventsWithContent[0] as Trace.Types.Events.RundownScriptSource);
        assert.lengthOf(extensionEventsWithContent, 1);
        assert.isDefined(castedEvent.args.data.sourceText);
      });

      it('uses the scripts of the saved trace, not the last parsed trace', async function() {
        const {traceEvents, metadata} =
            await TraceLoader.traceFile(this, 'chrome-ext-sourcemap-script-content.json.gz');
        await timeline.loadingComplete([...traceEvents], null, metadata);
        // Clear the trace engine's global handler state, as parsing another trace does.
        timeline.model.resetProcessor();

        await timeline.saveToFile({
          includeResourceContent: true,
          includeSourceMaps: false,
          addModifications: false,
          shouldCompress: false,
        });

        const [, contentData] = saveSpy.getCall(0).args;
        const file = await contentDataToFile(contentData);
        // 7192505913775043000.8 is a chrome-extension script in the trace.
        const extensionScriptEvent = file.traceEvents.find(event => {
          return Trace.Types.Events.isAnyScriptSourceEvent(event) && event.args.data.isolate === 7192505913775043000 &&
              event.args.data.scriptId === 8;
        });
        assert.strictEqual(extensionScriptEvent?.name, 'StubScriptCatchup');
      });

      it('from trace sourcemaps when saving a trace with "Include source map" on', async function() {
        const {traceEvents, metadata} =
            await TraceLoader.traceFile(this, 'chrome-ext-sourcemap-script-content.json.gz');

        await timeline.innerSaveToFile(traceEvents, metadata, {
          includeResourceContent: true,
          includeSourceMaps: true,
          addModifications: false,
          shouldCompress: false,
        });

        sinon.assert.calledOnce(saveSpy);
        sinon.assert.calledOnce(closeSpy);

        const [fileName, contentData] = saveSpy.getCall(0).args;
        assert.match(fileName, /Trace-[\d|T]+\.json$/);

        const file = await contentDataToFile(contentData);
        assert.isDefined(file.metadata.enhancedTraceVersion);

        const chromeExtensionSourceMaps = file.metadata.sourceMaps?.filter(value => {
          return value.url.startsWith('chrome-extension:');
        });
        assert.exists(chromeExtensionSourceMaps);
        assert.strictEqual(chromeExtensionSourceMaps?.length, 0);
      });
    });
  });

  it('correctly flags recording as fresh when stopped automatically', async function() {
    const events = await TraceLoader.rawEvents(this, 'web-dev.json.gz') as Trace.Types.Events.Event[];
    timeline['setState'](Timeline.TimelinePanel.State.RECORDING);
    await timeline.loadingStarted();
    await timeline.loadingComplete(events, null, null);

    const parsedTrace = traceModel.parsedTrace();
    assert.isOk(parsedTrace);
    assert.isTrue(Tracing.FreshRecording.Tracker.instance().recordingIsFresh(parsedTrace));
  });

  it('uses the live frame target and scriptUrl and does not retry failed source map loads', async function() {
    const primaryTarget = createTarget({targetManager});
    try {
      const resourceTreeModel = primaryTarget.model(SDK.ResourceTreeModel.ResourceTreeModel);
      assert.exists(resourceTreeModel);
      resourceTreeModel.frameAttached('21D58E83A5C17916277166140F6A464B' as Protocol.Page.FrameId, null);

      const {traceEvents, metadata} = await TraceLoader.traceFile(this, 'enhanced-traces.json');
      // Add a cross-origin //# sourceURL= to verify #createSourceMapResolver uses
      // script.url rather than script.sourceUrl as initiator.initiatorUrl.
      const eventsWithSpoofedSourceUrl = traceEvents.map(event => {
        if (Trace.Types.Events.isRundownScript(event)) {
          return {
            ...event,
            args: {
              ...event.args,
              data: {
                ...event.args.data,
                hasSourceUrl: true,
                sourceUrl: 'https://spoofed-origin.example.com/spoofed.js',
              },
            },
          };
        }
        return event;
      });
      const consoleErrorStub = sinon.stub(console, 'error');
      const loadResourceStub = resourceLoader.loadResource as sinon.SinonStub;
      loadResourceStub.rejects(new Error('CSP violation'));

      timeline['setState'](Timeline.TimelinePanel.State.RECORDING);
      await timeline.loadingStarted();
      await timeline.loadingComplete(eventsWithSpoofedSourceUrl as Trace.Types.Events.Event[], null, metadata);

      // http://localhost:8080/source.map.json was already attempted during #createSourceMapResolver,
      // so #retainSourceMapsForEnhancedTrace must not retry it after it failed.
      sinon.assert.calledOnce(loadResourceStub);
      assert.strictEqual(loadResourceStub.firstCall.args[0], 'http://localhost:8080/source.map.json');
      const initiator = loadResourceStub.firstCall.args[1] as SDK.PageResourceLoader.PageResourceLoadInitiator;
      assert.strictEqual(initiator.target, primaryTarget);
      assert.strictEqual(initiator.initiatorUrl, 'http://localhost:8080/index.html');
      sinon.assert.calledWith(
          consoleErrorStub,
          sinon.match.has(
              'message',
              sinon.match(/Could not load content for http:\/\/localhost:8080\/source\.map\.json: CSP violation/)));
    } finally {
      primaryTarget.dispose('test');
    }
  });

  it('skips source map loads for departed frames and frameless scripts', async function() {
    const primaryTarget = createTarget({targetManager});
    try {
      const {traceEvents, metadata} = await TraceLoader.traceFile(this, 'enhanced-traces.json');
      const loadResourceStub = resourceLoader.loadResource as sinon.SinonStub;
      loadResourceStub.resolves({
        content: JSON.stringify({version: 3, sources: [], names: [], mappings: ''}),
      });

      timeline['setState'](Timeline.TimelinePanel.State.RECORDING);
      await timeline.loadingStarted();
      await timeline.loadingComplete(traceEvents as Trace.Types.Events.Event[], null, metadata ?? {});

      // Neither departed frames nor scripts without an associated frame (e.g. workers)
      // should fall back to primaryPageTarget.
      sinon.assert.notCalled(loadResourceStub);
    } finally {
      primaryTarget.dispose('test');
    }
  });

  function makeWorkerSessionEvent(pid: number, tid: number,
                                  workerId: string): Trace.Types.Events.TracingSessionIdForWorker {
    return {
      cat: 'disabled-by-default-devtools.timeline',
      name: 'TracingSessionIdForWorker',
      ph: Trace.Types.Events.Phase.INSTANT,
      s: Trace.Types.Events.Scope.THREAD,
      pid: Trace.Types.Events.ProcessID(pid),
      tid: Trace.Types.Events.ThreadID(tid),
      ts: Trace.Types.Timing.Micro(50442438976),
      args: {
        data: {
          frame: '21D58E83A5C17916277166140F6A464B',
          url: 'http://localhost:8080/worker.js',
          workerId: Trace.Types.Events.WorkerId(workerId),
          workerThreadId: Trace.Types.Events.ThreadID(tid),
        },
      },
    };
  }

  it('reuses an existing source map from a live worker DebuggerModel without fetching', async function() {
    const primaryTarget = createTarget({targetManager});
    const workerTarget = createTarget({
      id: 'worker-target-id' as Protocol.Target.TargetID,
      parentTarget: primaryTarget,
      type: SDK.Target.Type.Worker,
      targetManager,
    });
    const previousRetainRawSourceMaps = SDK.SourceMap.SourceMap.retainRawSourceMaps;
    SDK.SourceMap.SourceMap.retainRawSourceMaps = true;
    try {
      const debuggerModel = workerTarget.model(SDK.DebuggerModel.DebuggerModel);
      assert.exists(debuggerModel);
      const scriptUrl = Platform.DevToolsPath.urlString`http://localhost:8080/index.html`;
      const sourceMapUrl = Platform.DevToolsPath.urlString`http://localhost:8080/source.map.json`;
      const sdkScript =
          debuggerModel.parsedScriptSource('1' as Protocol.Runtime.ScriptId, scriptUrl, 0, 0, 0, 0, 1, '', null,
                                           undefined, false, false, 0, null, null, null, null, null, scriptUrl, null);
      const rawSourceMap: SDK.SourceMap.SourceMapV3 = {version: 3, sources: ['worker.ts'], names: [], mappings: ''};
      const existingSourceMap =
          new SDK.SourceMap.SourceMap(scriptUrl, sourceMapUrl, rawSourceMap, Common.Console.Console.instance());
      sinon.stub(debuggerModel.sourceMapManager(), 'sourceMapForClientPromise')
          .withArgs(sdkScript)
          .resolves(existingSourceMap);

      const {traceEvents} = await TraceLoader.traceFile(this, 'enhanced-traces.json');
      const workerSessionEvent = makeWorkerSessionEvent(8052, 775, 'worker-target-id');
      const metadata: Trace.Types.File.MetaData = {};
      const loadResourceStub = resourceLoader.loadResource as sinon.SinonStub;

      timeline['setState'](Timeline.TimelinePanel.State.RECORDING);
      await timeline.loadingStarted();
      await timeline.loadingComplete([...traceEvents, workerSessionEvent] as Trace.Types.Events.Event[], null,
                                     metadata);

      sinon.assert.notCalled(loadResourceStub);
      assert.deepEqual(metadata.sourceMaps, [{
                         url: 'http://localhost:8080/index.html',
                         sourceMapUrl: 'http://localhost:8080/source.map.json',
                         sourceMap: rawSourceMap,
                       }]);
    } finally {
      SDK.SourceMap.SourceMap.retainRawSourceMaps = previousRetainRawSourceMaps;
      workerTarget.dispose('test');
      primaryTarget.dispose('test');
    }
  });

  it('loads worker source maps through the live worker target with frameId null', async function() {
    const primaryTarget = createTarget({targetManager});
    const workerTarget = createTarget({
      id: 'worker-target-id' as Protocol.Target.TargetID,
      parentTarget: primaryTarget,
      type: SDK.Target.Type.Worker,
      targetManager,
    });
    try {
      const {traceEvents} = await TraceLoader.traceFile(this, 'enhanced-traces.json');
      const workerSessionEvent = makeWorkerSessionEvent(8052, 775, 'worker-target-id');
      const rawSourceMap: SDK.SourceMap.SourceMapV3 = {version: 3, sources: ['worker.ts'], names: [], mappings: ''};
      const metadata: Trace.Types.File.MetaData = {};
      const loadResourceStub = resourceLoader.loadResource as sinon.SinonStub;
      loadResourceStub.resolves({content: JSON.stringify(rawSourceMap)});

      timeline['setState'](Timeline.TimelinePanel.State.RECORDING);
      await timeline.loadingStarted();
      await timeline.loadingComplete([...traceEvents, workerSessionEvent] as Trace.Types.Events.Event[], null,
                                     metadata);

      sinon.assert.calledOnce(loadResourceStub);
      assert.strictEqual(loadResourceStub.firstCall.args[0], 'http://localhost:8080/source.map.json');
      const initiator = loadResourceStub.firstCall.args[1] as SDK.PageResourceLoader.PageResourceLoadInitiator;
      assert.strictEqual(initiator.target, workerTarget);
      assert.isNull(initiator.frameId);
      assert.strictEqual(initiator.initiatorUrl, 'http://localhost:8080/index.html');
      assert.deepEqual(metadata.sourceMaps, [{
                         url: 'http://localhost:8080/index.html',
                         sourceMapUrl: 'http://localhost:8080/source.map.json',
                         sourceMap: rawSourceMap,
                       }]);
    } finally {
      workerTarget.dispose('test');
      primaryTarget.dispose('test');
    }
  });

  it('does not match a worker target when only tid matches in a different process', async function() {
    const primaryTarget = createTarget({targetManager});
    const workerTarget = createTarget({
      id: 'worker-target-id' as Protocol.Target.TargetID,
      parentTarget: primaryTarget,
      type: SDK.Target.Type.Worker,
      targetManager,
    });
    try {
      const {traceEvents} = await TraceLoader.traceFile(this, 'enhanced-traces.json');
      const workerSessionInOtherProcess = makeWorkerSessionEvent(9999, 775, 'worker-target-id');
      const loadResourceStub = resourceLoader.loadResource as sinon.SinonStub;

      timeline['setState'](Timeline.TimelinePanel.State.RECORDING);
      await timeline.loadingStarted();
      await timeline.loadingComplete([...traceEvents, workerSessionInOtherProcess] as Trace.Types.Events.Event[], null,
                                     {});

      sinon.assert.notCalled(loadResourceStub);
    } finally {
      workerTarget.dispose('test');
      primaryTarget.dispose('test');
    }
  });

  it('skips source map loads for terminated workers and non-worker target IDs', async function() {
    const primaryTarget = createTarget({targetManager});
    const oopifTarget = createTarget({
      id: 'oopif-target-id' as Protocol.Target.TargetID,
      parentTarget: primaryTarget,
      type: SDK.Target.Type.FRAME,
      targetManager,
    });
    try {
      const {traceEvents} = await TraceLoader.traceFile(this, 'enhanced-traces.json');
      const nonWorkerSessionEvent = makeWorkerSessionEvent(8052, 775, 'oopif-target-id');
      const terminatedWorkerSessionEvent = makeWorkerSessionEvent(8050, 775, 'terminated-worker-id');
      const loadResourceStub = resourceLoader.loadResource as sinon.SinonStub;

      timeline['setState'](Timeline.TimelinePanel.State.RECORDING);
      await timeline.loadingStarted();
      await timeline.loadingComplete(
          [...traceEvents, nonWorkerSessionEvent, terminatedWorkerSessionEvent] as Trace.Types.Events.Event[], null,
          {});

      sinon.assert.notCalled(loadResourceStub);
    } finally {
      oopifTarget.dispose('test');
      primaryTarget.dispose('test');
    }
  });

  it('decodes data URL source maps for imported traces with no live frame', async function() {
    const {traceEvents} = await TraceLoader.traceFile(this, 'enhanced-traces.json');
    const rawSourceMap: SDK.SourceMap.SourceMapV3 = {version: 3, sources: ['inline.ts'], names: [], mappings: ''};
    const dataSourceMapUrl = `data:application/json;base64,${btoa(JSON.stringify(rawSourceMap))}`;
    const eventsWithDataUrl = traceEvents.map(event => {
      if (Trace.Types.Events.isRundownScript(event)) {
        return {
          ...event,
          args: {
            ...event.args,
            data: {
              ...event.args.data,
              sourceMapUrl: dataSourceMapUrl,
            },
          },
        };
      }
      return event;
    });
    const loadResourceStub = resourceLoader.loadResource as sinon.SinonStub;
    loadResourceStub.resolves({content: JSON.stringify(rawSourceMap)});

    await timeline.loadingComplete(eventsWithDataUrl as Trace.Types.Events.Event[], null, null);

    sinon.assert.calledOnce(loadResourceStub);
    assert.strictEqual(loadResourceStub.firstCall.args[0], dataSourceMapUrl);
    const initiator = loadResourceStub.firstCall.args[1] as SDK.PageResourceLoader.PageResourceLoadInitiator;
    assert.isNull(initiator.target);
    assert.strictEqual(initiator.frameId, '21D58E83A5C17916277166140F6A464B');
    const parsedScript = traceModel.parsedTrace()?.data.Scripts.scripts.find(
        s => s.frame === '21D58E83A5C17916277166140F6A464B' && s.scriptId === '1');
    assert.exists(parsedScript?.sourceMap);
  });

  describe('console.profile confirmation dialog', () => {
    it('loads CPU profile when user accepts confirmation dialog', async function() {
      const showDialogStub = sinon.stub(UI.UIUtils.ConfirmDialog, 'show').resolves(true);
      const loadFromCpuProfileStub =
          sinon.stub(timeline, 'loadFromCpuProfile' as keyof Timeline.TimelinePanel.TimelinePanel);
      const showViewStub = sinon.stub(UI.ViewManager.ViewManager.instance(), 'showView').resolves();
      const fakeCpuProfile = {} as Protocol.Profiler.Profile;

      const revealer = new Timeline.TimelinePanel.ProfileFinishedRevealer();
      await revealer.reveal({
        title: 'Test Profile',
        cpuProfile: fakeCpuProfile,
      } as SDK.CPUProfilerModel.ProfileFinishedData);

      sinon.assert.calledOnce(showDialogStub);
      assert.strictEqual(showDialogStub.getCall(0).args[0],
                         'Do you want to load the recorded CPU profile "Test Profile" into the Performance panel?');
      assert.strictEqual(showDialogStub.getCall(0).args[1], 'Load CPU profile?');
      assert.isUndefined(showDialogStub.getCall(0).args[2]);
      assert.deepEqual(showDialogStub.getCall(0).args[3], {jslogContext: 'load-cpu-profile-confirmation'});
      sinon.assert.calledOnceWithExactly(loadFromCpuProfileStub, fakeCpuProfile, 'Test Profile');
      sinon.assert.calledOnceWithExactly(showViewStub, 'timeline');
    });

    it('does not load CPU profile when user rejects confirmation dialog', async function() {
      const showDialogStub = sinon.stub(UI.UIUtils.ConfirmDialog, 'show').resolves(false);
      const loadFromCpuProfileStub =
          sinon.stub(timeline, 'loadFromCpuProfile' as keyof Timeline.TimelinePanel.TimelinePanel);
      const fakeCpuProfile = {} as Protocol.Profiler.Profile;

      const revealer = new Timeline.TimelinePanel.ProfileFinishedRevealer();
      await revealer.reveal({
        title: 'Test Profile',
        cpuProfile: fakeCpuProfile,
      } as SDK.CPUProfilerModel.ProfileFinishedData);

      sinon.assert.calledOnce(showDialogStub);
      sinon.assert.notCalled(loadFromCpuProfileStub);
    });

    it('falls back to "Untitled" when profile title is empty', async function() {
      const showDialogStub = sinon.stub(UI.UIUtils.ConfirmDialog, 'show').resolves(true);
      sinon.stub(timeline, 'loadFromCpuProfile' as keyof Timeline.TimelinePanel.TimelinePanel);
      sinon.stub(UI.ViewManager.ViewManager.instance(), 'showView').resolves();
      const fakeCpuProfile = {} as Protocol.Profiler.Profile;

      const revealer = new Timeline.TimelinePanel.ProfileFinishedRevealer();
      await revealer.reveal({
        title: '',
        cpuProfile: fakeCpuProfile,
      } as SDK.CPUProfilerModel.ProfileFinishedData);

      sinon.assert.calledOnce(showDialogStub);
      assert.strictEqual(showDialogStub.getCall(0).args[0],
                         'Do you want to load the recorded CPU profile "Untitled" into the Performance panel?');
    });

    it('queues confirmation dialogs sequentially', async function() {
      let resolveFirstDialog!: (value: boolean) => void;
      const firstDialogPromise = new Promise<boolean>(resolve => {
        resolveFirstDialog = resolve;
      });

      const {promise: firstDialogShown, resolve: resolveFirstDialogShown} = Promise.withResolvers<void>();
      const showDialogStub = sinon.stub(UI.UIUtils.ConfirmDialog, 'show');
      showDialogStub.onFirstCall().callsFake(() => {
        resolveFirstDialogShown();
        return firstDialogPromise;
      });
      showDialogStub.onSecondCall().resolves(true);

      sinon.stub(timeline, 'loadFromCpuProfile' as keyof Timeline.TimelinePanel.TimelinePanel);
      sinon.stub(UI.ViewManager.ViewManager.instance(), 'showView').resolves();
      const fakeCpuProfile = {} as Protocol.Profiler.Profile;

      const revealer1 = new Timeline.TimelinePanel.ProfileFinishedRevealer();
      const revealer2 = new Timeline.TimelinePanel.ProfileFinishedRevealer();

      const p1 = revealer1.reveal({title: 'Profile 1', cpuProfile: fakeCpuProfile} as
                                  SDK.CPUProfilerModel.ProfileFinishedData);
      const p2 = revealer2.reveal({title: 'Profile 2', cpuProfile: fakeCpuProfile} as
                                  SDK.CPUProfilerModel.ProfileFinishedData);

      await firstDialogShown;

      sinon.assert.calledOnce(showDialogStub);

      resolveFirstDialog(true);
      await p1;
      await p2;

      sinon.assert.calledTwice(showDialogStub);
      assert.strictEqual(showDialogStub.getCall(1).args[0],
                         'Do you want to load the recorded CPU profile "Profile 2" into the Performance panel?');
    });

    it('continues processing subsequent profiles even if a previous profile load fails', async function() {
      const showDialogStub = sinon.stub(UI.UIUtils.ConfirmDialog, 'show').resolves(true);
      const showViewStub = sinon.stub(UI.ViewManager.ViewManager.instance(), 'showView');
      showViewStub.onFirstCall().rejects(new Error('Failed to show view'));
      showViewStub.onSecondCall().resolves();

      sinon.stub(timeline, 'loadFromCpuProfile' as keyof Timeline.TimelinePanel.TimelinePanel);
      const fakeCpuProfile = {} as Protocol.Profiler.Profile;

      const revealer1 = new Timeline.TimelinePanel.ProfileFinishedRevealer();
      const revealer2 = new Timeline.TimelinePanel.ProfileFinishedRevealer();

      const p1 = revealer1.reveal({title: 'Profile 1', cpuProfile: fakeCpuProfile} as
                                  SDK.CPUProfilerModel.ProfileFinishedData);
      const p2 = revealer2.reveal({title: 'Profile 2', cpuProfile: fakeCpuProfile} as
                                  SDK.CPUProfilerModel.ProfileFinishedData);

      let p1Error: Error|null = null;
      try {
        await p1;
      } catch (err) {
        p1Error = err as Error;
      }
      assert.isNotNull(p1Error);
      assert.strictEqual(p1Error?.message, 'Failed to show view');
      await p2;

      sinon.assert.calledTwice(showDialogStub);
    });
  });

  it('detaches StatusDialog from its parent widget when removed', () => {
    const parentWidget = new UI.Widget.Widget();
    parentWidget.show(timeline.element);
    const dialog = new Timeline.StatusDialog.StatusDialog({hideStopButton: true}, () => {});
    dialog.showPane(parentWidget.element);
    assert.strictEqual(dialog.parentWidget(), parentWidget);
    assert.isTrue(dialog.isShowing());

    dialog.remove();
    assert.isNull(dialog.parentWidget());
    assert.isFalse(dialog.isShowing());
  });

  it('hides the flame chart while the status pane overlay is shown and restores it when loading completes',
     async function() {
       const events = await TraceLoader.rawEvents(this, 'web-dev.json.gz') as Trace.Types.Events.Event[];
       await timeline.loadingComplete(events, null, null);
       assert.isTrue(timeline.getFlameChart().isShowing());

       await timeline.loadingStarted();
       assert.isFalse(timeline.getFlameChart().isShowing());

       await timeline.loadingComplete(events, null, null);
       assert.isTrue(timeline.getFlameChart().isShowing());
     });

  it('mounts the minimap and the flame chart when the panel leaves the landing page', async () => {
    assert.isNull(timeline.element.querySelector('devtools-widget[data-timeline-minimap]'));
    assert.isNull(timeline.element.querySelector('devtools-widget[data-timeline-flamechart]'));

    await timeline.loadingStarted();

    assert.isNotNull(timeline.element.querySelector('devtools-widget[data-timeline-minimap]'));
    assert.isNotNull(timeline.element.querySelector('devtools-widget[data-timeline-flamechart]'));
  });

  it('mounts a hidden flame chart on demand on the landing page', () => {
    assert.isNull(timeline.element.querySelector('devtools-widget[data-timeline-flamechart]'));

    const flameChart = timeline.getFlameChart();

    assert.instanceOf(flameChart, Timeline.TimelineFlameChartView.TimelineFlameChartView);
    assert.isFalse(flameChart.isShowing());
  });

  it('ignores unrelated window messages when launching a rehydrated session', async function() {
    sinon.stub(window, 'open').returns(window);
    const postMessageStub = sinon.stub(window, 'postMessage');

    const traceJson = '{"enhancedTraceVersion":1}';
    await timeline.loadFromFile(new File([traceJson], 'enhanced.json'));

    window.dispatchEvent(new MessageEvent('message', {data: {type: 'UNRELATED_MESSAGE'}, source: window}));
    sinon.assert.notCalled(postMessageStub);

    window.dispatchEvent(new MessageEvent('message', {data: {type: 'REHYDRATING_WINDOW_READY'}, source: window}));
    sinon.assert.calledOnce(postMessageStub);
    assert.deepEqual(postMessageStub.firstCall.args[0], {type: 'REHYDRATING_TRACE_FILE', traceJson});
  });

  it('reveals CPU throttling in the capture settings pane', async function() {
    const showViewStub = sinon.stub(UI.ViewManager.ViewManager.instance(), 'showView').resolves();
    const highlightStub = sinon.stub(PanelUtils.PanelUtils, 'highlightElement');
    const settingsPane = timeline.element.querySelector<HTMLElement>('.timeline-settings-pane');
    assert.isOk(settingsPane);
    const cpuThrottlingSelect = settingsPane.querySelector<HTMLSelectElement>('select[jslog*="cpu-throttling"]');
    assert.isOk(cpuThrottlingSelect);
    assert.isTrue(settingsPane.hidden);

    try {
      const revealer = new Timeline.TimelinePanel.CPUThrottlingRevealer();
      await revealer.reveal();

      sinon.assert.calledOnceWithExactly(showViewStub, 'timeline');
      assert.isFalse(settingsPane.hidden);
      assert.strictEqual(document.activeElement, cpuThrottlingSelect);
      sinon.assert.calledOnceWithExactly(highlightStub, cpuThrottlingSelect);
    } finally {
      Common.Settings.Settings.instance().createSetting('timeline-show-settings-toolbar', false).set(false);
    }
  });

  it('updates shortcuts dialog when flamechartSelectedNavigation changes externally', async function() {
    const events = await TraceLoader.rawEvents(this, 'web-dev.json.gz') as Trace.Types.Events.Event[];
    await timeline.loadingComplete(events, null, null);
    await timeline.updateComplete;

    const navSetting = Common.Settings.Settings.instance().resolve(
        SettingsUI.TimelineSettings.flamechartSelectedNavigationSettingDescriptor);
    navSetting.set('modern');
    await timeline.updateComplete;

    const dialog = timeline.element.querySelector('devtools-shortcut-dialog');
    assert.exists(dialog);
    const radios = dialog.querySelectorAll<HTMLInputElement>('input[type="radio"]');
    assert.lengthOf(radios, 2);
    assert.isTrue(radios[0].checked);
    assert.isFalse(radios[1].checked);
    assert.notDeepEqual(dialog.data.shortcuts[0]?.rows[0], [{key: 'Scroll ↕'}]);

    navSetting.set('classic');
    await timeline.updateComplete;
    assert.isFalse(radios[0].checked);
    assert.isTrue(radios[1].checked);
    assert.deepEqual(dialog.data.shortcuts[0]?.rows[0], [{key: 'Scroll ↕'}]);
  });

  describe('views', () => {
    it('renders settings pane checkboxes and file input in DEFAULT_SETTINGS_PANE_VIEW', () => {
      const host = new UI.Widget.Widget();
      host.markAsRoot();
      renderElementIntoDOM(host, {allowMultipleChildren: true});
      const output: Timeline.TimelinePanel.SettingsPaneViewOutput = {};
      const boolSetting = Common.Settings.Settings.instance().createSetting('test-timeline-bool-setting', true);
      Timeline.TimelinePanel.DEFAULT_SETTINGS_PANE_VIEW(
          {
            isNode: false,
            canRecord: true,
            uiControlsEnabled: true,
            showSettingsPane: true,
            showScreenshots: true,
            captureSelectorStatsSetting: boolSetting,
            captureSelectorStatsTitle: 'Enable CSS selector stats (slow)',
            captureLayersAndPicturesSetting: boolSetting,
            captureLayersAndPicturesTitle: 'Enable advanced paint instrumentation (slow)',
            disableCaptureJSProfileSetting: boolSetting,
            disableCaptureJSProfileTitle: 'Disable JavaScript samples',
            screenshotCaptureModeTitle: 'Screenshot resolution',
            selectedScreenshotCaptureMode: 'auto',
            thirdPartyTracksSetting: boolSetting,
            thirdPartyTracksTitle: 'Show custom tracks',
            onScreenshotPresetChange: () => {},
            onLoadFromFile: () => {},
          },
          output,
          host.contentElement,
      );
      const pane = host.contentElement.querySelector<HTMLElement>('.timeline-settings-pane');
      assert.isNotNull(pane);
      assert.isFalse(pane.hidden);
      assert.lengthOf(pane.querySelectorAll('devtools-checkbox'), 4);
      assert.isFunction(output.openFileSelector);
      host.detach();
    });

    function renderRightToolbar(overrides: Partial<Timeline.TimelinePanel.RightToolbarViewInput> = {}) {
      const target = document.createElement('div');
      Timeline.TimelinePanel.DEFAULT_RIGHT_TOOLBAR_VIEW(
          {
            isNode: false,
            canRecord: true,
            isLoading: false,
            settingsToggle: {
              toggled: false,
              checked: false,
              title: 'Capture settings',
              onToggle: () => {},
            },
            navigationSettingInitialized: true,
            isNavClassic: false,
            shortcutsDialogTitle: 'Shortcuts' as Platform.UIString.LocalizedString,
            shortcuts: [],
            shortcutsDialogOpen: false,
            onNavRadioChange: () => {},
            ...overrides,
          },
          undefined,
          target,
      );
      return target;
    }

    it('renders the shortcuts dialog and settings toggle in DEFAULT_RIGHT_TOOLBAR_VIEW', () => {
      const target = renderRightToolbar();
      assert.isNotNull(target.querySelector('devtools-shortcut-dialog'));
      const toggle = target.querySelector('devtools-button');
      assert.exists(toggle);
      assert.isTrue(toggle.classList.contains('timeline-settings-toggle'));
      assert.isFalse(toggle.toggled);
      assert.strictEqual(toggle.accessibleLabel, 'Capture settings');
    });

    it('reflects settings toggle state in DEFAULT_RIGHT_TOOLBAR_VIEW', () => {
      const onToggle = sinon.spy();
      const target = renderRightToolbar({
        isLoading: true,
        settingsToggle: {toggled: true, checked: true, title: 'CPU throttling is enabled', onToggle},
      });
      const toggle = target.querySelector('devtools-button');
      assert.exists(toggle);
      assert.isTrue(toggle.classList.contains('timeline-settings-toggle'));
      assert.isTrue(toggle.toggled);
      assert.isTrue(toggle.disabled);
      assert.strictEqual(toggle.accessibleLabel, 'CPU throttling is enabled');
    });

    it('calls onToggle when the settings toggle is clicked in DEFAULT_RIGHT_TOOLBAR_VIEW', () => {
      const onToggle = sinon.spy();
      const target = renderRightToolbar({
        settingsToggle: {toggled: false, checked: false, title: 'Capture settings', onToggle},
      });
      const toggle = target.querySelector('devtools-button');
      assert.exists(toggle);
      assert.isTrue(toggle.classList.contains('timeline-settings-toggle'));
      toggle.click();
      sinon.assert.calledOnce(onToggle);
    });

    it('omits the settings toggle when there is none in DEFAULT_RIGHT_TOOLBAR_VIEW', () => {
      const target = renderRightToolbar({settingsToggle: null});
      assert.isNull(target.querySelector('.timeline-settings-toggle'));
    });

    it('calls onNavRadioChange when a navigation radio changes in DEFAULT_RIGHT_TOOLBAR_VIEW', () => {
      const onNavRadioChange = sinon.spy();
      const target = renderRightToolbar({onNavRadioChange});
      const radios = target.querySelectorAll<HTMLInputElement>('input[type="radio"]');
      assert.lengthOf(radios, 2);
      radios[1].dispatchEvent(new Event('change'));
      sinon.assert.calledOnceWithExactly(onNavRadioChange, 'classic');
    });
    it('renders clear, load, and export controls in DEFAULT_MAIN_TOOLBAR_VIEW', () => {
      const host = new UI.Widget.Widget();
      host.markAsRoot();
      renderElementIntoDOM(host, {allowMultipleChildren: true});
      const s = Common.Settings.Settings.instance().createSetting('timeline-show-screenshots', false);
      const onClearClick = sinon.spy();
      const onToggleSidebar = sinon.spy();
      const onHistoryClick = sinon.spy();
      const noop = (): void => {};
      Timeline.TimelinePanel.DEFAULT_MAIN_TOOLBAR_VIEW({
        isNode: false,
        canRecord: true,
        isIdle: true,
        isLoading: false,
        isViewingTrace: true,
        showSidebarToggleButton: true,
        sidebarShown: false,
        onToggleSidebar,
        historyButton: {
          title: 'Live metrics',
          ariaLabel: 'Show recent timeline sessions',
          tooltip: 'Show recent timeline sessions',
          enabled: true,
        },
        onHistoryClick,
        isolateSelector: null,
        uiControlsEnabled: true,
        showScreenshotsSetting: s,
        showScreenshotsTitle: 'Screenshots',
        showMemorySetting: s,
        showMemoryTitle: 'Memory',
        dimThirdPartiesSetting: s,
        dimThirdPartiesTitle: '3rd parties',
        thirdPartyCheckboxDisabled: false,
        thirdPartyCheckboxIndeterminate: false,
        annotationsExist: true,
        onClearClick,
        onLoadClick: noop,
        onSaveToFile: async () => {},
        onHomeClick: noop,
      },
                                                       undefined, host.contentElement);
      host.contentElement.querySelector<HTMLElement>('[title="Clear"]')?.click();
      sinon.assert.calledOnce(onClearClick);
      const exportOptions = [...host.contentElement.querySelectorAll('devtools-widget')]
                                .map(el => UI.Widget.Widget.get(el))
                                .find(w => w instanceof TimelineComponents.ExportTraceOptions.ExportTraceOptions);
      assert.exists(exportOptions);
      assert.isTrue(exportOptions.annotationsExist);
      assert.isTrue(exportOptions.buttonEnabled);

      const sidebarToggle = host.contentElement.querySelector<HTMLElement>('[accessiblelabel="Show sidebar"]');
      assert.exists(sidebarToggle);
      sidebarToggle.click();
      sinon.assert.calledOnce(onToggleSidebar);

      const historyButton = host.contentElement.querySelector<HTMLButtonElement>('.history-dropdown-button');
      assert.exists(historyButton);
      assert.strictEqual(historyButton.innerText, 'Live metrics');
      historyButton.click();
      sinon.assert.calledOnce(onHistoryClick);
      assert.isNull(host.contentElement.querySelector('select'));
      host.detach();
    });

    it('renders the isolate selector for Node.js in DEFAULT_MAIN_TOOLBAR_VIEW', () => {
      const target = document.createElement('div');
      renderElementIntoDOM(target, {allowMultipleChildren: true});
      const s = Common.Settings.Settings.instance().createSetting('timeline-show-screenshots', false);
      const onSelect = sinon.spy();
      const noop = (): void => {};
      Timeline.TimelinePanel.DEFAULT_MAIN_TOOLBAR_VIEW({
        isNode: true,
        canRecord: false,
        isIdle: true,
        isLoading: false,
        isViewingTrace: false,
        showSidebarToggleButton: false,
        sidebarShown: false,
        onToggleSidebar: noop,
        historyButton: {title: 'Node', ariaLabel: 'Node', tooltip: 'Node', enabled: false},
        onHistoryClick: noop,
        isolateSelector: {
          title: 'Select JavaScript VM instance',
          options: [{id: 'isolate-1', title: 'a.com'}, {id: 'isolate-2', title: 'b.com'}],
          selectedId: 'isolate-2',
          onSelect,
        },
        uiControlsEnabled: true,
        showScreenshotsSetting: s,
        showScreenshotsTitle: 'Screenshots',
        showMemorySetting: s,
        showMemoryTitle: 'Memory',
        dimThirdPartiesSetting: null,
        thirdPartyCheckboxDisabled: false,
        thirdPartyCheckboxIndeterminate: false,
        annotationsExist: false,
        onClearClick: noop,
        onLoadClick: noop,
        onSaveToFile: async () => {},
        onHomeClick: noop,
      },
                                                       undefined, target);
      assert.isNull(target.querySelector('[accessiblelabel="Show sidebar"]'));
      const select = target.querySelector('select');
      assert.exists(select);
      assert.strictEqual(select.value, 'isolate-2');
      assert.deepEqual([...select.options].map(option => option.text),
                       ['Select JavaScript VM instance', 'a.com', 'b.com']);
      select.value = 'isolate-1';
      select.dispatchEvent(new Event('change'));
      sinon.assert.calledOnceWithExactly(onSelect, 'isolate-1');
    });
    function renderMainToolbar(overrides: Partial<Timeline.TimelinePanel.MainToolbarViewInput> = {},
                               target: HTMLElement = document.createElement('div')): HTMLElement {
      const s = Common.Settings.Settings.instance().createSetting('main-toolbar-view-test', false);
      const noop = (): void => {};
      Timeline.TimelinePanel.DEFAULT_MAIN_TOOLBAR_VIEW({
        isNode: false,
        canRecord: true,
        isIdle: true,
        isLoading: false,
        isViewingTrace: false,
        showSidebarToggleButton: false,
        sidebarShown: false,
        onToggleSidebar: noop,
        historyButton: {title: 'Trace', ariaLabel: 'Trace', tooltip: 'Trace', enabled: false},
        onHistoryClick: noop,
        isolateSelector: null,
        uiControlsEnabled: true,
        showScreenshotsSetting: s,
        showScreenshotsTitle: 'Screenshots',
        showMemorySetting: s,
        showMemoryTitle: 'Memory',
        dimThirdPartiesSetting: s,
        dimThirdPartiesTitle: 'Dim 3rd parties',
        thirdPartyCheckboxDisabled: false,
        thirdPartyCheckboxIndeterminate: false,
        annotationsExist: false,
        onClearClick: noop,
        onLoadClick: noop,
        onSaveToFile: async () => {},
        onHomeClick: noop,
        ...overrides,
      },
                                                       undefined, target);
      return target;
    }

    it('disables setting checkboxes and collect garbage button while loading in DEFAULT_MAIN_TOOLBAR_VIEW', () => {
      const gcAction = UI.ActionRegistry.ActionRegistry.instance().getAction('components.collect-garbage');
      gcAction.setEnabled(true);
      const target = renderMainToolbar({isLoading: true, isIdle: false, uiControlsEnabled: true});

      const checkboxes = target.querySelectorAll('devtools-checkbox');
      assert.lengthOf(checkboxes, 3);
      for (const checkbox of checkboxes) {
        assert.isTrue(checkbox.disabled);
      }
      const collectGarbageButton =
          [...target.querySelectorAll('devtools-button')].find(b => b.jslogContext === 'components.collect-garbage');
      assert.exists(collectGarbageButton);
      assert.isTrue(collectGarbageButton.disabled);

      renderMainToolbar({isLoading: false, isIdle: true, uiControlsEnabled: true}, target);
      assert.isFalse(collectGarbageButton.disabled);
      for (const checkbox of checkboxes) {
        assert.isFalse(checkbox.disabled);
      }
    });

    it('preserves host jslog without jslogContext on toggle-recording button across re-renders', () => {
      const target = renderMainToolbar({isLoading: true, isIdle: false});
      const recordButton = target.querySelector('devtools-button');
      assert.exists(recordButton);
      assert.isUndefined(recordButton.jslogContext);
      const jslogBefore = recordButton.getAttribute('jslog');
      assert.include(jslogBefore, 'timeline.toggle-recording');

      renderMainToolbar({isLoading: false, isIdle: true}, target);
      assert.isUndefined(recordButton.jslogContext);
      assert.strictEqual(recordButton.getAttribute('jslog'), jslogBefore);
    });

    function renderSplitPaneView(mountTraceView: boolean): UI.Widget.Widget {
      const host = new UI.Widget.Widget();
      renderElementIntoDOM(host, {allowMultipleChildren: true});
      const noop = (): void => {};
      Timeline.TimelinePanel.DEFAULT_SPLIT_PANE_VIEW({
        flameChartDelegate: timeline,
        commentManager: new CommentManager.CommentManager.CommentManager(),
        showMemoryGraph: true,
        minimapData: null,
        parsedTrace: null,
        annotationsData: {annotations: [], annotationEntryToColorMap: new Map()},
        showLandingPage: true,
        mountTraceView,
        statusDialog: null,
        onOverviewMouseMove: noop,
        onOverviewMouseLeave: noop,
        onMainEntryHovered: noop,
        onEntryLabelAnnotationClicked: noop,
        onTimeRangeBoundsHovered: noop,
        onInsightDeactivated: noop,
        onInsightActivated: noop,
        onInsightProvideOverlays: noop,
        onEventReferenceClick: noop,
        onRemoveAnnotation: noop,
        onRevealAnnotation: noop,
        onHoverAnnotation: noop,
        onAnnotationHoverOut: noop,
        onInsightSetHovered: noop,
        onInsightSetZoom: noop,
        onSidebarShowModeChanged: noop,
      },
                                                     undefined, host.contentElement);
      return host;
    }

    it('renders split view and child widgets in DEFAULT_SPLIT_PANE_VIEW', () => {
      const host = renderSplitPaneView(/* mountTraceView= */ true);
      const splitView = host.contentElement.querySelector<UI.SplitWidget.SplitWidgetElement>('devtools-split-view');
      assert.instanceOf(splitView?.getWidget(), UI.SplitWidget.SplitWidget);
      const searchableEl = host.contentElement.querySelector<UI.Widget.WidgetElement<UI.SearchableView.SearchableView>>(
          'devtools-widget.searchable-view');
      assert.instanceOf(searchableEl?.getWidget(), UI.SearchableView.SearchableView);
      assert.isNotNull(host.contentElement.querySelector('devtools-widget[data-timeline-minimap]'));
      assert.isNotNull(host.contentElement.querySelector('devtools-widget[data-timeline-flamechart]'));
      assert.isNotNull(host.contentElement.querySelector('.timeline-landing-page'));
      host.detach();
    });

    it('renders no minimap or flame chart in DEFAULT_SPLIT_PANE_VIEW when the trace view is not mounted', () => {
      const host = renderSplitPaneView(/* mountTraceView= */ false);
      assert.isNull(host.contentElement.querySelector('devtools-widget[data-timeline-minimap]'));
      assert.isNull(host.contentElement.querySelector('devtools-widget.searchable-view'));
      assert.isNull(host.contentElement.querySelector('devtools-widget[data-timeline-flamechart]'));
      assert.isNotNull(host.contentElement.querySelector('.timeline-landing-page'));
      host.detach();
    });

    it('renders panel layout and child widgets in DEFAULT_VIEW', () => {
      const host = new UI.Widget.Widget();
      renderElementIntoDOM(host, {allowMultipleChildren: true});
      const output: Timeline.TimelinePanel.ViewOutput = {};
      const boolSetting = Common.Settings.Settings.instance().createSetting('timeline-show-screenshots', true);
      const noop = (): void => {};
      Timeline.TimelinePanel.DEFAULT_VIEW({
        isNode: false,
        canRecord: true,
        isIdle: true,
        isLoading: false,
        isViewingTrace: false,
        showSidebarToggleButton: false,
        sidebarShown: false,
        onToggleSidebar: noop,
        historyButton: {title: 'Live metrics', ariaLabel: 'History', tooltip: 'History', enabled: false},
        onHistoryClick: noop,
        isolateSelector: null,
        uiControlsEnabled: true,
        showScreenshotsSetting: boolSetting,
        showScreenshotsTitle: 'Screenshots',
        showMemorySetting: boolSetting,
        showMemoryTitle: 'Memory',
        dimThirdPartiesSetting: boolSetting,
        thirdPartyCheckboxDisabled: false,
        thirdPartyCheckboxIndeterminate: false,
        annotationsExist: false,
        settingsToggle: {toggled: false, checked: false, title: 'Capture settings', onToggle: () => {}},
        navigationSettingInitialized: true,
        isNavClassic: false,
        shortcutsDialogTitle: 'Shortcuts' as Platform.UIString.LocalizedString,
        shortcuts: [],
        shortcutsDialogOpen: false,
        showSettingsPane: true,
        showScreenshots: true,
        captureSelectorStatsSetting: boolSetting,
        captureSelectorStatsTitle: 'Enable CSS selector stats (slow)',
        captureLayersAndPicturesSetting: boolSetting,
        captureLayersAndPicturesTitle: 'Enable advanced paint instrumentation (slow)',
        disableCaptureJSProfileSetting: boolSetting,
        disableCaptureJSProfileTitle: 'Disable JavaScript samples',
        screenshotCaptureModeTitle: 'Screenshot resolution',
        selectedScreenshotCaptureMode: 'auto',
        thirdPartyTracksSetting: boolSetting,
        thirdPartyTracksTitle: 'Show custom tracks',
        flameChartDelegate: timeline,
        commentManager: new CommentManager.CommentManager.CommentManager(),
        showMemoryGraph: true,
        minimapData: null,
        parsedTrace: null,
        annotationsData: {annotations: [], annotationEntryToColorMap: new Map()},
        showLandingPage: true,
        mountTraceView: true,
        statusDialog: null,
        onOverviewMouseMove: noop,
        onOverviewMouseLeave: noop,
        onMainEntryHovered: noop,
        onEntryLabelAnnotationClicked: noop,
        onTimeRangeBoundsHovered: noop,
        onInsightDeactivated: noop,
        onInsightActivated: noop,
        onInsightProvideOverlays: noop,
        onEventReferenceClick: noop,
        onRemoveAnnotation: noop,
        onRevealAnnotation: noop,
        onHoverAnnotation: noop,
        onAnnotationHoverOut: noop,
        onInsightSetHovered: noop,
        onInsightSetZoom: noop,
        onSidebarShowModeChanged: noop,
        canOpenContextMenu: true,
        isFlameChartEntryAt: () => false,
        onPopulateContextMenu: noop,
        onTogglePopover: noop,
        onDrop: noop,
        onClearClick: noop,
        onLoadClick: noop,
        onSaveToFile: async () => {},
        onHomeClick: noop,
        onNavRadioChange: noop,
        onScreenshotPresetChange: noop,
        onLoadFromFile: noop,
      },
                                          output, host.contentElement);
      assert.isNotNull(host.contentElement.querySelector('.timeline-toolbar-container'));
      const settingsPane = host.contentElement.querySelector<HTMLElement>('.timeline-settings-pane');
      assert.isNotNull(settingsPane);
      assert.isFalse(settingsPane.hidden);
      const splitView = host.contentElement.querySelector<UI.SplitWidget.SplitWidgetElement>('devtools-split-view');
      assert.instanceOf(splitView?.getWidget(), UI.SplitWidget.SplitWidget);
      assert.isFunction(output.openFileSelector);
      host.detach();
    });
  });

  it('reads export trace settings in handleSaveToFileAction', async () => {
    const exportSettings = TimelineComponents.ExportTraceOptions.getExportTraceSettings();
    const previous = {
      includeResourceContent: exportSettings.includeResourceContent.get(),
      includeSourceMaps: exportSettings.includeSourceMaps.get(),
      includeAnnotations: exportSettings.includeAnnotations.get(),
      shouldCompress: exportSettings.shouldCompress.get(),
    };
    registerTestTeardown(() => {
      exportSettings.includeResourceContent.set(previous.includeResourceContent);
      exportSettings.includeSourceMaps.set(previous.includeSourceMaps);
      exportSettings.includeAnnotations.set(previous.includeAnnotations);
      exportSettings.shouldCompress.set(previous.shouldCompress);
    });
    exportSettings.includeResourceContent.set(true);
    exportSettings.includeSourceMaps.set(true);
    exportSettings.includeAnnotations.set(false);
    exportSettings.shouldCompress.set(false);

    const saveToFileStub = sinon.stub(timeline, 'saveToFile').resolves();
    await timeline.handleSaveToFileAction();

    sinon.assert.calledOnceWithExactly(saveToFileStub, {
      includeResourceContent: true,
      includeSourceMaps: true,
      addModifications: false,
      shouldCompress: false,
    });
  });

  describe('presenter', () => {
    let panel: Timeline.TimelinePanel.TimelinePanel|undefined;

    afterEach(() => {
      panel?.detach();
      panel = undefined;
    });

    function createPanelWithStub() {
      timeline.detach(/* overrideHideOnDetach= */ true);
      const view = createViewFunctionStub(Timeline.TimelinePanel.TimelinePanel);
      panel = new Timeline.TimelinePanel.TimelinePanel(resourceLoader, targetManager, isolateManager,
                                                       new CommentManager.CommentManager.CommentManager(), traceModel,
                                                       view);
      renderElementIntoDOM(panel);
      return {panel, view};
    }

    it('projects initial idle state to the view', () => {
      const {view} = createPanelWithStub();
      assert.isTrue(view.input.isIdle);
      assert.isFalse(view.input.isLoading);
      assert.isFalse(view.input.isViewingTrace);
      assert.isFalse(view.input.showSidebarToggleButton);
      assert.isFalse(view.input.thirdPartyCheckboxDisabled);
      assert.isFalse(view.input.mountTraceView);
    });

    it('updates thirdPartyCheckboxDisabled asynchronously via set3PCheckboxDisabled', async () => {
      const {panel, view} = createPanelWithStub();
      await view.nextInput;
      panel.set3PCheckboxDisabled(true);
      assert.isTrue((await view.nextInput).thirdPartyCheckboxDisabled);
    });

    it('updates trace viewing state on loadingComplete', async function() {
      const {panel, view} = createPanelWithStub();
      await view.nextInput;
      const events = await TraceLoader.rawEvents(this, 'web-dev.json.gz') as Trace.Types.Events.Event[];
      await panel.loadingComplete(events, null, null);
      const loadedInput = await view.nextInput;
      assert.isTrue(loadedInput.isViewingTrace);
      assert.isTrue(loadedInput.showSidebarToggleButton);
      assert.isTrue(loadedInput.navigationSettingInitialized);
      assert.isNotNull(loadedInput.parsedTrace);
      assert.isFalse(loadedInput.showLandingPage);
      assert.isTrue(loadedInput.mountTraceView);
    });

    it('resets trace viewing state on onClearClick', async function() {
      const {panel, view} = createPanelWithStub();
      await view.nextInput;
      const events = await TraceLoader.rawEvents(this, 'web-dev.json.gz') as Trace.Types.Events.Event[];
      await panel.loadingComplete(events, null, null);
      await view.nextInput;

      view.input.onClearClick();
      const clearedInput = await view.nextInput;
      assert.isFalse(clearedInput.isViewingTrace);
      assert.isFalse(clearedInput.showSidebarToggleButton);
      assert.isNull(clearedInput.parsedTrace);
      assert.isTrue(clearedInput.showLandingPage);
      assert.isTrue(clearedInput.mountTraceView);
    });

    it('projects statusDialog config when loading starts', async () => {
      const {panel, view} = createPanelWithStub();
      await view.nextInput;
      await panel.loadingStarted();
      const loadingInput = await view.nextInput;
      assert.isFalse(loadingInput.showLandingPage);
      assert.isTrue(loadingInput.mountTraceView);
      assert.isNotNull(loadingInput.statusDialog);
      assert.strictEqual(loadingInput.statusDialog?.progressPercent, 0);
    });

    it('updates showSettingsPane when timeline-show-settings-toolbar toggles', async () => {
      const {view} = createPanelWithStub();
      const setting = Common.Settings.Settings.instance().createSetting('timeline-show-settings-toolbar', false);
      try {
        await view.nextInput;
        setting.set(true);
        assert.isTrue((await view.nextInput).showSettingsPane);
        setting.set(false);
        assert.isFalse((await view.nextInput).showSettingsPane);
      } finally {
        setting.set(false);
      }
    });

    it('persists navigation radio selection from onNavRadioChange', async () => {
      const {view} = createPanelWithStub();
      const navSetting = Common.Settings.Settings.instance().resolve(
          SettingsUI.TimelineSettings.flamechartSelectedNavigationSettingDescriptor);
      try {
        await view.nextInput;
        view.input.onNavRadioChange('classic');
        assert.isTrue((await view.nextInput).isNavClassic);
        view.input.onNavRadioChange('modern');
        assert.isFalse((await view.nextInput).isNavClassic);
      } finally {
        navSetting.set('classic');
      }
    });

    async function startPendingRecording() {
      const target = createTarget();
      registerTestTeardown(() => target.dispose('test'));
      const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
      assert.exists(resourceTreeModel);
      sinon.stub(resourceTreeModel, 'navigationHistory').resolves(null);
      const startEntered = Promise.withResolvers<void>();
      const startDeferred = Promise.withResolvers<void>();
      sinon.stub(Timeline.TimelineController.TimelineController.prototype, 'startRecording').callsFake(() => {
        startEntered.resolve();
        return startDeferred.promise;
      });

      const {panel, view} = createPanelWithStub();
      await panel.updateComplete;

      const recordPromise = panel.toggleRecording();
      await startEntered.promise;
      await panel.updateComplete;
      return {panel, view, startDeferred, recordPromise};
    }

    it('hides the status dialog stop button during start pending and shows it once recording starts', async () => {
      const {panel, view, startDeferred, recordPromise} = await startPendingRecording();
      assert.exists(view.input.statusDialog);
      assert.isTrue(view.input.statusDialog.hideStopButton);

      startDeferred.resolve();
      await recordPromise;
      await panel.updateComplete;
      assert.exists(view.input.statusDialog);
      assert.isFalse(view.input.statusDialog.hideStopButton);
    });

    it('ignores status dialog stop requests while recording is still starting', async () => {
      const stopRecordingStub =
          sinon.stub(Timeline.TimelineController.TimelineController.prototype, 'stopRecording').resolves();
      const {panel, view, startDeferred, recordPromise} = await startPendingRecording();
      assert.exists(view.input.statusDialog);

      await view.input.statusDialog.onButtonClick();
      sinon.assert.notCalled(stopRecordingStub);

      startDeferred.resolve();
      await recordPromise;
      await panel.updateComplete;
      assert.exists(view.input.statusDialog);

      await view.input.statusDialog.onButtonClick();
      sinon.assert.calledOnce(stopRecordingStub);
    });
  });

  it('renders and updates the Node.js isolate selector in the main toolbar', async () => {
    sinon.stub(Root.Runtime.Runtime, 'isNodeApp').returns(true);
    let observer: SDK.IsolateManager.Observer|undefined;
    let fakeIsolate: SDK.IsolateManager.Isolate|null = null;
    const fakeIsolateManager = sinon.createStubInstance(SDK.IsolateManager.IsolateManager);
    fakeIsolateManager.observeIsolates.callsFake((obs: SDK.IsolateManager.Observer) => {
      observer = obs;
    });
    fakeIsolateManager.isolateByModel.callsFake(() => fakeIsolate);

    timeline.detach(/* overrideHideOnDetach= */ true);
    timeline = Timeline.TimelinePanel.TimelinePanel.instance({
      forceNew: true,
      resourceLoader,
      targetManager,
      isolateManager: fakeIsolateManager,
      commentManager: new CommentManager.CommentManager.CommentManager(),
      traceModel,
    });
    renderElementIntoDOM(timeline);
    await timeline.updateComplete;
    assert.exists(observer);

    const target = createTarget({id: 'node-target' as Protocol.Target.TargetID});
    const secondTarget = createTarget({id: 'node-target-2' as Protocol.Target.TargetID, name: 'worker2'});
    try {
      target.setInspectedURL(Platform.DevToolsPath.urlString`https://worker.example.com/app.js`);
      secondTarget.setInspectedURL(Platform.DevToolsPath.urlString`https://other.example.com/app.js`);
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      const secondRuntimeModel = secondTarget.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(runtimeModel);
      assert.exists(secondRuntimeModel);
      const cpuProfilerModel = target.model(SDK.CPUProfilerModel.CPUProfilerModel);
      const isolateStub = sinon.createStubInstance(SDK.IsolateManager.Isolate);
      isolateStub.id.returns('iso-1');
      isolateStub.models.returns(new Set([runtimeModel]));
      isolateStub.runtimeModel.returns(runtimeModel);
      const secondIsolateStub = sinon.createStubInstance(SDK.IsolateManager.Isolate);
      secondIsolateStub.id.returns('iso-2');
      secondIsolateStub.models.returns(new Set([secondRuntimeModel]));
      secondIsolateStub.runtimeModel.returns(secondRuntimeModel);
      fakeIsolate = isolateStub;

      observer.isolateAdded(fakeIsolate);
      observer.isolateAdded(secondIsolateStub);
      await timeline.updateComplete;

      const toolbar = timeline.element.querySelector('.timeline-main-toolbar');
      assert.exists(toolbar);
      const historyButton = toolbar.querySelector<HTMLButtonElement>('.history-dropdown-button');
      assert.exists(historyButton);
      assert.strictEqual(historyButton.parentElement, toolbar);

      const select = toolbar.querySelector<HTMLSelectElement>('select');
      assert.exists(select);
      assert.strictEqual(select.parentElement, toolbar);
      assert.isFalse(select.classList.contains('toolbar-item'));
      assert.deepEqual([...select.options].map(o => o.text),
                       ['Select JavaScript VM instance', 'worker.example.com', 'other.example.com: worker2']);

      select.value = 'iso-1';
      select.dispatchEvent(new Event('change'));
      assert.strictEqual(UI.Context.Context.instance().flavor(SDK.CPUProfilerModel.CPUProfilerModel), cpuProfilerModel);

      // Removing the selected isolate before the next frame must reset selection to the placeholder.
      observer.isolateRemoved(fakeIsolate);
      await timeline.updateComplete;
      assert.isNull(UI.Context.Context.instance().flavor(SDK.CPUProfilerModel.CPUProfilerModel));
      const updatedSelect = toolbar.querySelector<HTMLSelectElement>('select');
      assert.exists(updatedSelect);
      assert.deepEqual([...updatedSelect.options].map(o => o.text),
                       ['Select JavaScript VM instance', 'other.example.com: worker2']);
      assert.strictEqual(updatedSelect.value, '');
      assert.strictEqual(updatedSelect.selectedIndex, 0);
    } finally {
      target.dispose('test');
      secondTarget.dispose('test');
    }
  });

  it('wraps the main toolbar at narrow widths without overflowing the container', async () => {
    await timeline.updateComplete;
    timeline.element.style.width = '200px';
    timeline.element.style.height = '400px';

    const container = timeline.element.querySelector<HTMLElement>('.timeline-toolbar-container');
    const mainToolbar = timeline.element.querySelector<HTMLElement>('.timeline-main-toolbar');
    const rightToolbar = timeline.element.querySelector<HTMLElement>('.timeline-right-toolbar');
    assert.exists(container);
    assert.exists(mainToolbar);
    assert.exists(rightToolbar);

    const containerRect = container.getBoundingClientRect();
    const mainRect = mainToolbar.getBoundingClientRect();
    const rightRect = rightToolbar.getBoundingClientRect();
    assert.isAtMost(mainRect.right, containerRect.right);
    assert.isAtMost(rightRect.right, containerRect.right);
    assert.isAbove(mainRect.height, 40);
  });
});

describe('TimelinePanel screenshots', function() {
  if (this.timeout() > 0) {
    this.timeout(30_000);
  }

  let timeline: Timeline.TimelinePanel.TimelinePanel;

  beforeEach(async () => {
    await initializeGlobalVars();
    registerTestTeardown(deinitializeGlobalVars);
    registerTestTeardown(SettingsUI.SettingUIRegistration.resetSettings);
    for (const descriptor of [SettingsUI.TimelineSettings.timelineCaptureSelectorStatsSettingDescriptor,
                              SettingsUI.TimelineSettings.timelineCaptureLayersAndPicturesSettingDescriptor,
                              SettingsUI.TimelineSettings.timelineDisableJsSamplingSettingDescriptor,
                              SettingsUI.TimelineSettings.timelineScreenshotCaptureModeSettingDescriptor,
                              SettingsUI.TimelineSettings.timelineShowScreenshotsSettingDescriptor,
                              SettingsUI.TimelineSettings.timelineShowMemorySettingDescriptor,
                              SettingsUI.TimelineSettings.timelineDimThirdPartiesSettingDescriptor,
                              SettingsUI.TimelineSettings.timelineShowExtensionDataSettingDescriptor,
    ]) {
      SettingsUI.SettingUIRegistration.register(descriptor, {});
    }
    registerNoopActions(
        ['timeline.toggle-recording', 'timeline.record-reload', 'timeline.show-history', 'components.collect-garbage']);
    Common.Settings.Settings.instance()
        .createSetting('timeline.user-had-shortcuts-dialog-opened-once', false)
        .set(true);

    const targetManager = SDK.TargetManager.TargetManager.instance();
    const isolateManager = SDK.IsolateManager.IsolateManager.instance();
    const workspace = Workspace.Workspace.WorkspaceImpl.instance();
    const resourceMapping = new Bindings.ResourceMapping.ResourceMapping(targetManager, workspace);
    const ignoreListManager = Workspace.IgnoreListManager.IgnoreListManager.instance({forceNew: true});
    Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance({
      forceNew: true,
      resourceMapping,
      targetManager,
      workspace,
      ignoreListManager,
    });
    Timeline.ModificationsManager.ModificationsManager.reset();
    const traceModel = Trace.TraceModel.Model.createWithAllHandlers();
    const resourceLoader = sinon.createStubInstance(SDK.PageResourceLoader.PageResourceLoader);
    timeline = Timeline.TimelinePanel.TimelinePanel.instance({
      forceNew: true,
      resourceLoader,
      targetManager,
      isolateManager,
      commentManager: new CommentManager.CommentManager.CommentManager(),
      traceModel,
    });
    renderElementIntoDOM(timeline, {includeCommonStyles: true, width: 900, height: 600});
    assert.exists(timeline.element.parentElement);
    timeline.element.parentElement.style.position = 'relative';
  });

  afterEach(async () => {
    timeline.detach(/* overrideHideOnDetach= */ true);
    await UI.Widget.Widget.allUpdatesComplete;
    Timeline.TimelinePanel.TimelinePanel.removeInstance();
    Workspace.IgnoreListManager.IgnoreListManager.removeInstance();
    Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.removeInstance();
  });

  it('renders a loaded trace with toolbar, minimap, and flame chart', async function() {
    const events = await TraceLoader.rawEvents(this, 'web-dev-with-commit.json.gz') as Trace.Types.Events.Event[];
    await timeline.loadingComplete(events, null, null);
    await UI.Widget.Widget.allUpdatesComplete;
    timeline.doResize();
    await UI.Widget.Widget.allUpdatesComplete;
    await doubleRaf();
    (document.activeElement as HTMLElement | null)?.blur();

    await assertScreenshot('timeline/timeline_panel_trace.png');
  });

  it('renders the capture settings pane when toggled open', async function() {
    const events = await TraceLoader.rawEvents(this, 'web-dev-with-commit.json.gz') as Trace.Types.Events.Event[];
    await timeline.loadingComplete(events, null, null);
    Common.Settings.Settings.instance().createSetting('timeline-show-settings-toolbar', false).set(true);
    await UI.Widget.Widget.allUpdatesComplete;
    timeline.doResize();
    await UI.Widget.Widget.allUpdatesComplete;
    await doubleRaf();
    (document.activeElement as HTMLElement | null)?.blur();

    await assertScreenshot('timeline/timeline_panel_settings_pane.png');
  });
});

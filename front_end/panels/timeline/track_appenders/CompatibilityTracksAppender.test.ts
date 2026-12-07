// Copyright 2023 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';

import * as Trace from '../../../models/trace/trace.js';
import {setupGlobalTestUniverseHooks} from '../../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../../testing/LocaleHelpers.js';
import {allThreadEntriesInTrace, setupIgnoreListManagerEnvironment} from '../../../testing/TraceHelpers.js';
import {TraceLoader} from '../../../testing/TraceLoader.js';
import * as PerfUI from '../../../ui/legacy/components/perf_ui/perf_ui.js';
import * as Timeline from '../timeline.js';

describe('CompatibilityTracksAppender', function() {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  let parsedTrace: Trace.TraceModel.ParsedTrace;
  let tracksAppender: Timeline.CompatibilityTracksAppender.CompatibilityTracksAppender;
  let entryData: Trace.Types.Events.Event[] = [];
  let flameChartData = PerfUI.FlameChart.FlameChartTimelineData.createEmpty();
  let entryTypeByLevel: Timeline.TimelineFlameChartDataProvider.EntryType[] = [];

  async function initTrackAppender(
      context: Mocha.Suite|Mocha.Context, fixture = 'timings-track.json.gz'): Promise<void> {
    entryData = [];
    flameChartData = PerfUI.FlameChart.FlameChartTimelineData.createEmpty();
    entryTypeByLevel = [];
    parsedTrace = await TraceLoader.traceEngine(context, fixture);
    const entityMapper = new Trace.EntityMapper.EntityMapper(parsedTrace);
    tracksAppender = new Timeline.CompatibilityTracksAppender.CompatibilityTracksAppender(
        flameChartData, parsedTrace, entryData, entryTypeByLevel, entityMapper);
    const timingsTrack = tracksAppender.timingsTrackAppender();
    const gpuTrack = tracksAppender.gpuTrackAppender();
    const threadAppenders = tracksAppender.threadAppenders();
    let currentLevel = timingsTrack.appendTrackAtLevel(0);
    currentLevel = gpuTrack.appendTrackAtLevel(currentLevel);
    for (const threadAppender of threadAppenders) {
      currentLevel = threadAppender.appendTrackAtLevel(currentLevel);
    }
  }

  beforeEach(async () => {
    setupIgnoreListManagerEnvironment();
    await initTrackAppender(this);
  });

  describe('Tree view data', () => {
    describe('eventsInTrack', () => {
      it('returns all the events appended by a track with multiple levels', () => {
        const timingsTrack = tracksAppender.timingsTrackAppender();
        const timingsTrackEvents = tracksAppender.eventsInTrack(timingsTrack);
        const allTimingEvents = [
          ...parsedTrace.data.UserTimings.consoleTimings,
          ...parsedTrace.data.UserTimings.timestampEvents,
          ...parsedTrace.data.UserTimings.performanceMarks,
          ...parsedTrace.data.UserTimings.performanceMeasures,
        ].sort((a, b) => a.ts - b.ts);
        assert.deepEqual(timingsTrackEvents, allTimingEvents);
      });

      it('returns all the events appended by a track with one level', () => {
        const gpuTrack = tracksAppender.gpuTrackAppender();
        const gpuTrackEvents = tracksAppender.eventsInTrack(gpuTrack) as readonly Trace.Types.Events.Event[];
        assert.deepEqual(gpuTrackEvents, parsedTrace.data.GPU.mainGPUThreadTasks);
      });
    });
    describe('eventsForTreeView', () => {
      it('returns only sync events if using async events means a tree cannot be built', () => {
        const timingsTrack = tracksAppender.timingsTrackAppender();
        const timingsEvents = tracksAppender.eventsInTrack(timingsTrack);
        assert.isFalse(Trace.Helpers.TreeHelpers.canBuildTreesFromEvents(timingsEvents));
        const treeEvents = tracksAppender.eventsForTreeView(timingsTrack);
        const allEventsAreSync = treeEvents.every(event => !Trace.Types.Events.isPhaseAsync(event.ph));
        assert.isTrue(allEventsAreSync);
      });
      it('returns both sync and async events if a tree can be built with them', async () => {
        // This file contains events in the timings track that can be assembled as a tree
        await initTrackAppender(this, 'sync-like-timings.json.gz');
        const timingsTrack = tracksAppender.timingsTrackAppender();
        const timingsEvents = tracksAppender.eventsInTrack(timingsTrack);
        assert.isTrue(Trace.Helpers.TreeHelpers.canBuildTreesFromEvents(timingsEvents));
        const treeEvents = tracksAppender.eventsForTreeView(timingsTrack);
        assert.deepEqual(treeEvents, timingsEvents);
      });

      it('returns events for tree view for nested tracks', async () => {
        // This file contains two rasterizer threads which should be
        // nested inside the same header.
        await initTrackAppender(this, 'lcp-images-rasterizer.json.gz');
        const rasterTracks = tracksAppender.threadAppenders().filter(
            threadAppender => threadAppender.threadType === Trace.Handlers.Threads.ThreadType.RASTERIZER);
        assert.lengthOf(rasterTracks, 2);

        const raster1Events = tracksAppender.eventsInTrack(rasterTracks[0]);
        assert.lengthOf(raster1Events, 6);
        assert.isTrue(Trace.Helpers.TreeHelpers.canBuildTreesFromEvents(raster1Events));
        const raster1TreeEvents = tracksAppender.eventsForTreeView(rasterTracks[0]);
        assert.deepEqual(raster1TreeEvents, raster1Events);

        const raster2Events = tracksAppender.eventsInTrack(rasterTracks[1]);
        assert.lengthOf(raster2Events, 1);
        assert.isTrue(Trace.Helpers.TreeHelpers.canBuildTreesFromEvents(raster2Events));
        const raster2TreeEvents = tracksAppender.eventsForTreeView(rasterTracks[1]);
        assert.deepEqual(raster2TreeEvents, raster2Events);
      });
    });
    describe('groupEventsForTreeView', () => {
      it('returns all the events of a flame chart group with multiple levels', async () => {
        // This file contains events in the timings track that can be assembled as a tree
        await initTrackAppender(this, 'sync-like-timings.json.gz');
        const timingsGroupEvents = tracksAppender.groupEventsForTreeView(flameChartData.groups[0]);
        assert.isOk(timingsGroupEvents, 'Could not find events for group');
        const allTimingEvents = [
          ...parsedTrace.data.UserTimings.consoleTimings,
          ...parsedTrace.data.UserTimings.timestampEvents,
          ...parsedTrace.data.UserTimings.performanceMarks,
          ...parsedTrace.data.UserTimings.performanceMeasures,
        ].sort((a, b) => a.ts - b.ts);
        assert.deepEqual(timingsGroupEvents, allTimingEvents);
      });
      it('returns all the events of a flame chart group with one level', () => {
        const gpuGroupEvents =
            tracksAppender.groupEventsForTreeView(flameChartData.groups[1]) as readonly Trace.Types.Events.Event[];
        assert.isOk(gpuGroupEvents, 'Could not find events for group');
        assert.deepEqual(gpuGroupEvents, parsedTrace.data.GPU.mainGPUThreadTasks);
      });
    });
  });

  describe('popoverInfo', () => {
    it('shows the correct warning for a long task when hovered', async function() {
      await initTrackAppender(this, 'simple-js-program.json.gz');
      const events = allThreadEntriesInTrace(parsedTrace);
      const longTask = events.find(e => (e.dur || 0) > 1_000_000);
      if (!longTask) {
        throw new Error('Could not find long task');
      }
      const info = tracksAppender.popoverInfo(longTask, 2);
      assert.strictEqual(info.warningElements?.length, 1);
      const warning = info.warningElements?.[0];
      if (!(warning instanceof HTMLSpanElement)) {
        throw new Error('Found unexpected warning');
      }
      assert.strictEqual(warning?.innerText, 'Long task took 1.30\u00A0s');
    });

    it('shows the correct warning for a forced recalc styles when hovered', async function() {
      await initTrackAppender(this, 'large-layout-small-recalc.json.gz');
      const events = parsedTrace.data.Warnings.perWarning.get('FORCED_REFLOW') || [];

      if (!events) {
        throw new Error('Could not find forced reflows events');
      }
      const recalcStyles = events[0];
      if (!recalcStyles) {
        throw new Error('Could not find recalc styles');
      }
      const info = tracksAppender.popoverInfo(recalcStyles, 2);
      assert.strictEqual(info.warningElements?.length, 1);
      const warning = info.warningElements?.[0];
      if (!(warning instanceof HTMLSpanElement)) {
        throw new Error('Found unexpected warning');
      }
      assert.strictEqual(warning?.innerText, 'Forced reflow is a likely performance bottleneck');
    });

    it('shows the correct warning for a forced layout when hovered', async function() {
      await initTrackAppender(this, 'large-layout-small-recalc.json.gz');
      const events = parsedTrace.data.Warnings.perWarning.get('FORCED_REFLOW') || [];

      if (!events) {
        throw new Error('Could not find forced reflows events');
      }
      const layout = events[1];
      if (!layout) {
        throw new Error('Could not find layout');
      }
      const info = tracksAppender.popoverInfo(layout, 2);
      assert.strictEqual(info.warningElements?.length, 1);
      const warning = info.warningElements?.[0];
      if (!(warning instanceof HTMLSpanElement)) {
        throw new Error('Found unexpected warning');
      }
      assert.strictEqual(warning?.innerText, 'Forced reflow is a likely performance bottleneck');
    });

    it('shows the correct warning for slow idle callbacks', async function() {
      await initTrackAppender(this, 'idle-callback.json.gz');
      const events = allThreadEntriesInTrace(parsedTrace);
      const idleCallback = events.find(event => {
        const {duration} = Trace.Helpers.Timing.eventTimingsMilliSeconds(event);
        if (!Trace.Types.Events.isFireIdleCallback(event)) {
          return false;
        }
        if (duration <= event.args.data.allottedMilliseconds) {
          return false;
        }
        return true;
      });
      if (!idleCallback) {
        throw new Error('Could not find idle callback');
      }
      const info = tracksAppender.popoverInfo(idleCallback, 2);
      assert.strictEqual(info.warningElements?.length, 1);
      const warning = info.warningElements?.[0];
      if (!(warning instanceof HTMLSpanElement)) {
        throw new Error('Found unexpected warning');
      }
      assert.strictEqual(warning?.innerText, 'Idle callback execution extended beyond deadline by 79.56\u00A0ms');
    });

    it('includes the timestamp when hovering over a perf extensibility marker', async () => {
      await initTrackAppender(this, 'extension-tracks-and-marks.json.gz');
      const markEvent = parsedTrace.data.ExtensionTraceData.extensionMarkers.find(m => {
        return m.name === 'Custom mark';
      });
      assert.isOk(markEvent);
      const info = tracksAppender.popoverInfo(markEvent, 2);
      assert.deepEqual(
          info, {title: 'A mark', formattedTime: '1.61 s', warningElements: [], additionalElements: [], url: null});
    });

    it('includes url path and origin in additionalElements when hovering over an event with a url', async function() {
      await initTrackAppender(this, 'web-dev-with-commit.json.gz');
      const events = allThreadEntriesInTrace(parsedTrace);
      const profileCall = events.find(e => Trace.Types.Events.isProfileCall(e) && Boolean(e.callFrame.url));
      if (!profileCall) {
        throw new Error('Could not find profile call with URL');
      }
      const info = tracksAppender.popoverInfo(profileCall, 2);
      assert.lengthOf(info.additionalElements, 1);
      const urlElement = info.additionalElements[0];
      const pathElement = urlElement.querySelector('.popoverinfo-url-path');
      const originElement = urlElement.querySelector('.popoverinfo-url-origin');
      assert.isOk(pathElement);
      assert.isOk(originElement);
      assert.isNotEmpty(pathElement.textContent);
      assert.isNotEmpty(originElement.textContent);
      assert.match(originElement.textContent, /^\(.*\)$/);
    });

    it('uses the provided view function to render the url element', async function() {
      await initTrackAppender(this, 'web-dev-with-commit.json.gz');
      const events = allThreadEntriesInTrace(parsedTrace);
      const profileCall = events.find(e => Trace.Types.Events.isProfileCall(e) && Boolean(e.callFrame.url));
      if (!profileCall) {
        throw new Error('Could not find profile call with URL');
      }
      let passedInput: Timeline.CompatibilityTracksAppender.PopoverUrlViewInput|undefined;
      const customView: Timeline.CompatibilityTracksAppender.PopoverUrlView = (input, _output, target) => {
        passedInput = input;
        const div = document.createElement('div');
        div.className = 'custom-url-view';
        target.appendChild(div);
      };
      const customAppender = new Timeline.CompatibilityTracksAppender.CompatibilityTracksAppender(
          flameChartData, parsedTrace, entryData, entryTypeByLevel, null, customView);
      customAppender.threadAppenders()[0]?.appendTrackAtLevel(0);
      const info = customAppender.popoverInfo(profileCall, 0);
      assert.isOk(passedInput);
      assert.isNotEmpty(passedInput.path);
      assert.isNotEmpty(passedInput.originWithEntity);
      assert.lengthOf(info.additionalElements, 1);
      assert.isTrue(info.additionalElements[0]?.classList.contains('custom-url-view'));
    });

    it('does not add an element if the view does not render an HTMLElement', async function() {
      await initTrackAppender(this, 'web-dev-with-commit.json.gz');
      const events = allThreadEntriesInTrace(parsedTrace);
      const profileCall = events.find(e => Trace.Types.Events.isProfileCall(e) && Boolean(e.callFrame.url));
      if (!profileCall) {
        throw new Error('Could not find profile call with URL');
      }
      const emptyView: Timeline.CompatibilityTracksAppender.PopoverUrlView = () => {};
      const customAppender = new Timeline.CompatibilityTracksAppender.CompatibilityTracksAppender(
          flameChartData, parsedTrace, entryData, entryTypeByLevel, null, emptyView);
      customAppender.threadAppenders()[0]?.appendTrackAtLevel(0);
      const info = customAppender.popoverInfo(profileCall, 0);
      assert.lengthOf(info.additionalElements, 0);
    });
  });

  describe('renderPopoverUrl', () => {
    it('renders path and origin elements with correct CSS classes and structure', () => {
      const fragment = document.createDocumentFragment();
      Timeline.CompatibilityTracksAppender.renderPopoverUrl({path: '/app.js', originWithEntity: 'example.com (Google)'},
                                                            undefined, fragment);
      const urlElement = fragment.firstElementChild;
      assert.isOk(urlElement);
      assert.strictEqual(urlElement.tagName, 'DIV');
      const pathElement = urlElement.querySelector('.popoverinfo-url-path');
      const originElement = urlElement.querySelector('.popoverinfo-url-origin');
      assert.isOk(pathElement);
      assert.isOk(originElement);
      assert.strictEqual(pathElement.textContent, '/app.js');
      assert.strictEqual(originElement.textContent, '(example.com (Google))');
    });
  });

  it('can return the group for a given level', async () => {
    await initTrackAppender(this, 'web-dev-with-commit.json.gz');
    // The order of these groups might seem odd, but it's based on the setup in
    // the initTrackAppender function which does GPU and then threads.
    const groupForLevel0 = tracksAppender.groupForLevel(0);
    assert.strictEqual(groupForLevel0?.name, 'GPU');
    const groupForLevel1 = tracksAppender.groupForLevel(1);
    assert.strictEqual(groupForLevel1?.name, 'Main — https://web.dev/');
  });

  it('does not create threads for PerfettoTrace tracks', async () => {
    await initTrackAppender(this, 'perfettotrace-track.json.gz');
    const threads = tracksAppender.threadAppenders();
    const perfettoTraceThreads = threads.filter(thread => {
      return thread.trackName() === 'PerfettoTrace';
    });
    assert.lengthOf(perfettoTraceThreads, 0);
  });
});

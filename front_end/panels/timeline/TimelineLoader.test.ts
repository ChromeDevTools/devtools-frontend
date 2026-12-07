// Copyright 2023 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Platform from '../../core/platform/platform.js';
import type * as Protocol from '../../generated/protocol.js';
import * as Trace from '../../models/trace/trace.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {makeInstantEvent} from '../../testing/TraceHelpers.js';

import * as Timeline from './timeline.js';

const {urlString} = Platform.DevToolsPath;

function getWebDevTraceUrl(): Platform.DevToolsPath.UrlString {
  const href = new URL('./fixtures/traces/web-dev.json.gz', import.meta.url).href;
  return urlString`${href}`;
}

function getBasicCpuProfileUrl(): Platform.DevToolsPath.UrlString {
  const href = new URL('./fixtures/traces/node-fibonacci-website.cpuprofile.gz', import.meta.url).href;
  return urlString`${href}`;
}

describe('TimelineLoader', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  const loadingStartedSpy = sinon.spy();
  const loadingProgressSpy = sinon.spy();
  const processingStartedSpy = sinon.spy();
  const loadingCompleteSpy = sinon.spy();
  const recordingProgressSpy = sinon.spy();
  const loadingCompleteForTestSpy = sinon.spy();

  const client: Timeline.TimelineController.Client = {
    async loadingStarted() {
      loadingStartedSpy();
    },
    async loadingProgress(progress?: number) {
      loadingProgressSpy(progress);
    },
    async processingStarted() {
      processingStartedSpy();
    },
    async loadingComplete(
        collectedEvents: Trace.Types.Events.Event[],
        exclusiveFilter: Trace.Extras.TraceFilter.TraceFilter|null,
        metadata: Trace.Types.File.MetaData,
    ) {
      loadingCompleteSpy(collectedEvents, exclusiveFilter, metadata);
    },
    recordingProgress: function(usage: number): void {
      recordingProgressSpy(usage);
    },
    recordingStatus: function(): void {},
    loadingCompleteForTest: function(): void {
      loadingCompleteForTestSpy();
    },
  };

  beforeEach(() => {
    loadingStartedSpy.resetHistory();
    loadingProgressSpy.resetHistory();
    processingStartedSpy.resetHistory();
    loadingCompleteSpy.resetHistory();
    recordingProgressSpy.resetHistory();
    loadingCompleteForTestSpy.resetHistory();
  });

  it('can load a saved trace file', async () => {
    const url = getWebDevTraceUrl();
    const loader = await Timeline.TimelineLoader.TimelineLoader.loadFromURL(url, client);
    const state = await loader.traceLoaded();
    assert.strictEqual(state, Timeline.TimelineLoader.LoadingState.SUCCESS);
    sinon.assert.calledOnce(loadingStartedSpy);
    // Not called for loadFromURL. Maybe it should be.
    sinon.assert.callCount(loadingProgressSpy, 0);
    sinon.assert.calledOnce(processingStartedSpy);
    sinon.assert.calledOnce(loadingCompleteSpy);

    // Get the arguments of the first (and only) call to the loadingComplete
    // function. TS doesn't know what the types are (they are [any, any] by
    // default), so we tell it that they align with the types of the
    // loadingComplete parameters.
    const [collectedEvents, exclusiveFilter, metadata] =
        loadingCompleteSpy.args[0] as Parameters<Timeline.TimelineController.Client['loadingComplete']>;
    assert.isNull(exclusiveFilter);  // We are not filtering out any events for this trace.
    // Ensure that we loaded something that looks about right!
    assert.lengthOf(collectedEvents, 8252);
    assert.notStrictEqual(metadata?.dataOrigin, Trace.Types.File.DataOrigin.CPU_PROFILE);
  });

  it('can load a JSON file with no metadata', async () => {
    const trace: Timeline.TimelineLoader.ParsedJSONFile = {
      traceEvents: [],
      // No metadata field at all.
    };
    const loader = Timeline.TimelineLoader.TimelineLoader.loadFromParsedJsonFile(trace, client);
    const state = await loader.traceLoaded();
    assert.strictEqual(state, Timeline.TimelineLoader.LoadingState.SUCCESS);
    sinon.assert.calledOnce(loadingCompleteSpy);
    const [, , metadata] =
        loadingCompleteSpy.args[0] as Parameters<Timeline.TimelineController.Client['loadingComplete']>;
    assert.deepEqual(metadata, {});
  });

  it('can load a saved CPUProfile file', async () => {
    const url = getBasicCpuProfileUrl();
    const loader = await Timeline.TimelineLoader.TimelineLoader.loadFromURL(url, client);
    const state = await loader.traceLoaded();
    assert.strictEqual(state, Timeline.TimelineLoader.LoadingState.SUCCESS);
    sinon.assert.calledOnce(loadingStartedSpy);
    // Not called for loadFromURL. Maybe it should be.
    sinon.assert.callCount(loadingProgressSpy, 0);
    sinon.assert.calledOnce(processingStartedSpy);
    sinon.assert.calledOnce(loadingCompleteSpy);

    // Get the arguments of the first (and only) call to the loadingComplete
    // function. TS doesn't know what the types are (they are [any, any] by
    // default), so we tell it that they align with the types of the
    // loadingComplete parameters.
    const [collectedEvents, /* exclusiveFilter */, metadata] =
        loadingCompleteSpy.args[0] as Parameters<Timeline.TimelineController.Client['loadingComplete']>;
    // We create one synthetic trace event for CPU profile
    assert.lengthOf(collectedEvents, 1);
    assert.strictEqual(metadata?.dataOrigin, Trace.Types.File.DataOrigin.CPU_PROFILE);
  });

  it('can load recorded trace events correctly', async () => {
    const testTraceEvents: Trace.Types.Events.Event[] = [
      makeInstantEvent('test-event-1', 1),
      makeInstantEvent('test-event-2', 2),
    ];
    const loader = Timeline.TimelineLoader.TimelineLoader.loadFromEvents(testTraceEvents, client);
    const state = await loader.traceLoaded();
    assert.strictEqual(state, Timeline.TimelineLoader.LoadingState.SUCCESS);
    sinon.assert.calledOnce(loadingStartedSpy);
    // For the trace events we are testing, loadingProgress will be called only once, because the
    // fake trace events array is very short.
    sinon.assert.calledOnce(loadingProgressSpy);
    sinon.assert.calledOnce(processingStartedSpy);
    sinon.assert.calledOnce(loadingCompleteSpy);

    // Get the arguments of the first (and only) call to the loadingComplete
    // function. TS doesn't know what the types are (they are [any, any] by
    // default), so we tell it that they align with the types of the
    // loadingComplete parameters.
    const [collectedEvents, exclusiveFilter, metadata] =
        loadingCompleteSpy.args[0] as Parameters<Timeline.TimelineController.Client['loadingComplete']>;
    assert.isNull(exclusiveFilter);
    // Ensure that we loaded something that looks about right!
    assert.lengthOf(collectedEvents, testTraceEvents.length);
    assert.notStrictEqual(metadata?.dataOrigin, Trace.Types.File.DataOrigin.CPU_PROFILE);
  });

  it('can load recorded CPUProfile correctly', async () => {
    const testProfile: Protocol.Profiler.Profile = {nodes: [], startTime: 0, endTime: 0};
    const loader = Timeline.TimelineLoader.TimelineLoader.loadFromCpuProfile(testProfile, client);
    const state = await loader.traceLoaded();
    assert.strictEqual(state, Timeline.TimelineLoader.LoadingState.SUCCESS);
    sinon.assert.calledOnce(loadingStartedSpy);
    // For the CPU Profile we are testing, loadingProgress will be called only once, because the
    // fake Profile is basically empty.
    sinon.assert.callCount(loadingProgressSpy, 1);
    sinon.assert.calledOnce(processingStartedSpy);
    sinon.assert.calledOnce(loadingCompleteSpy);

    // Get the arguments of the first (and only) call to the loadingComplete
    // function. TS doesn't know what the types are (they are [any, any] by
    // default), so we tell it that they align with the types of the
    // loadingComplete parameters.
    const [collectedEvents, /* exclusiveFilter */, metadata] =
        loadingCompleteSpy.args[0] as Parameters<Timeline.TimelineController.Client['loadingComplete']>;
    // We create one synthetic trace event for CPU profile
    assert.lengthOf(collectedEvents, 1);
    assert.strictEqual(metadata?.dataOrigin, Trace.Types.File.DataOrigin.CPU_PROFILE);
  });

  it('resolves traceLoaded with CANCELLED state when cancelled', async () => {
    const testTraceEvents: Trace.Types.Events.Event[] = [
      makeInstantEvent('test-event-1', 1),
    ];
    const loader = Timeline.TimelineLoader.TimelineLoader.loadFromEvents(testTraceEvents, client);
    void loader.cancel();
    const state = await loader.traceLoaded();
    assert.strictEqual(state, Timeline.TimelineLoader.LoadingState.CANCELLED);
  });

  it('resolves traceLoaded with ERROR state on malformed json', async () => {
    const trace = {invalid: true} as unknown as Timeline.TimelineLoader.ParsedJSONFile;
    const loader = Timeline.TimelineLoader.TimelineLoader.loadFromParsedJsonFile(trace, client);
    const state = await loader.traceLoaded();
    assert.strictEqual(state, Timeline.TimelineLoader.LoadingState.ERROR);
  });
});

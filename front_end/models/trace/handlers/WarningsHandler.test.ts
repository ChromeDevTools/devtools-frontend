// Copyright 2023 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';

import {setupLocaleHooks} from '../../../testing/LocaleHelpers.js';
import {makeCompleteEvent} from '../../../testing/TraceHelpersCore.js';
import {TraceLoader} from '../../../testing/TraceLoader.js';
import * as Trace from '../trace.js';

async function getForcedReflowWarnings(events: readonly Trace.Types.Events.Event[]):
    Promise<Trace.Types.Events.Event[]> {
  const processor = Trace.Processor.TraceProcessor.createWithAllHandlers();
  await processor.parse(events, {isFreshRecording: true, isCPUProfile: true, yieldToMain: false});
  return processor.data?.Warnings.perWarning.get('FORCED_REFLOW') ?? [];
}

describe('WarningsHandler', function() {
  setupLocaleHooks();
  beforeEach(() => {
    Trace.Handlers.ModelHandlers.Warnings.reset();
  });

  it('identifies long tasks', async function() {
    // We run the entire model here as the WarningsHandler actually depends on the WorkersHandler.
    const {data} = await TraceLoader.traceEngine(this, 'slow-interaction-keydown.json.gz');
    const {perWarning} = data.Warnings;
    const events = perWarning.get('LONG_TASK');
    // We expect one long task.
    assert.strictEqual(events?.length, 1);
    const event = events?.at(0);
    assert.strictEqual(event?.name, Trace.Types.Events.Name.RUN_TASK);
  });

  it('does not identify worker long tasks', async function() {
    // We run the entire model here as the WarningsHandler actually depends on the WorkersHandler.
    const {data} = await TraceLoader.traceEngine(this, 'long-task-from-worker-thread.json.gz');
    const {perWarning} = data.Warnings;
    const events = perWarning.get('LONG_TASK');
    // We expect no long task warnings (because worker tasks don't count).
    assert.isUndefined(events?.length);
  });

  it('identifies idle callbacks that ran over the allotted time', async function() {
    const events = await TraceLoader.rawEvents(this, 'idle-callback.json.gz');
    for (const event of events) {
      Trace.Handlers.ModelHandlers.Warnings.handleEvent(event);
    }
    const data = Trace.Handlers.ModelHandlers.Warnings.data();
    const longIdleCallbacks = data.perWarning.get('IDLE_CALLBACK_OVER_TIME') || [];
    assert.lengthOf(longIdleCallbacks, 1);
    const event = longIdleCallbacks[0];
    assert.deepEqual(data.perEvent.get(event), ['IDLE_CALLBACK_OVER_TIME']);
  });

  it('identifies reflows that take over 30ms', async function() {
    const {data} = await TraceLoader.traceEngine(this, 'large-layout-small-recalc.json.gz');
    const forcedReflow = data.Warnings.perWarning.get('FORCED_REFLOW') || [];
    assert.lengthOf(forcedReflow, 2);
    const stylesRecalc = forcedReflow[0];
    const layout = forcedReflow[1];
    assert.deepEqual(data.Warnings.perEvent.get(stylesRecalc), ['FORCED_REFLOW']);
    assert.deepEqual(data.Warnings.perEvent.get(layout), ['FORCED_REFLOW']);
    assert.strictEqual(stylesRecalc.name, Trace.Types.Events.Name.RECALC_STYLE);
    assert.strictEqual(layout.name, Trace.Types.Events.Name.LAYOUT);
  });

  it('ignores reflows that are not forced by JS', async function() {
    const {data} = await TraceLoader.traceEngine(this, 'large-recalc-style.json.gz');
    const forcedStyle = data.Warnings.perWarning.get('FORCED_REFLOW') || [];
    assert.lengthOf(forcedStyle, 0);
  });

  it('identifies long interactions', async function() {
    // We run the entire model here as the WarningsHandler actually depends on the UserInteractionsHandler to fetch this data
    const {data} = await TraceLoader.traceEngine(this, 'one-second-interaction.json.gz');

    // These events do exist on the UserInteractionsHandler, but we also put
    // them into the WarningsHandler so that the warnings handler can be the
    // source of truth and the way to look up all warnings for a given event.
    const {interactionsOverThreshold} = data.UserInteractions;

    for (const interaction of interactionsOverThreshold) {
      const warnings = data.Warnings.perEvent.get(interaction);
      assert.deepEqual(warnings, ['LONG_INTERACTION']);
    }
  });

  it('does not flag a main-thread layout overlapping JS or background parsing on another thread', async function() {
    const forcedReflows = await getForcedReflowWarnings([
      makeCompleteEvent('v8.parseOnBackground', 1_000, 100_000, 'v8', 1, 2),
      makeCompleteEvent(Trace.Types.Events.Name.FUNCTION_CALL, 1_000, 100_000, 'devtools.timeline', 1, 3),
      makeCompleteEvent(Trace.Types.Events.Name.RUN_TASK, 10_000, 50_000, 'devtools.timeline', 1, 1),
      makeCompleteEvent(Trace.Types.Events.Name.LAYOUT, 15_000, 40_000, 'devtools.timeline', 1, 1),
      // Trailing task triggers legacy flush behavior so this test catches cross-thread leakage.
      makeCompleteEvent(Trace.Types.Events.Name.RUN_TASK, 200_000, 1_000, 'devtools.timeline', 1, 1),
    ]);
    assert.lengthOf(forcedReflows, 0);
  });

  it('does not coalesce sub-threshold reflows across separate tasks spanned by a background event', async function() {
    const forcedReflows = await getForcedReflowWarnings([
      makeCompleteEvent('BackgroundTask', 1_000, 200_000, 'toplevel', 1, 2),
      // Task 1: 20ms forced reflow (< 30ms threshold).
      makeCompleteEvent(Trace.Types.Events.Name.RUN_TASK, 10_000, 30_000, 'devtools.timeline', 1, 1),
      makeCompleteEvent(Trace.Types.Events.Name.FUNCTION_CALL, 12_000, 25_000, 'devtools.timeline', 1, 1),
      makeCompleteEvent(Trace.Types.Events.Name.LAYOUT, 15_000, 20_000, 'devtools.timeline', 1, 1),
      // Task 2: 20ms forced reflow (< 30ms threshold). Combined 40ms across separate tasks must not trigger.
      makeCompleteEvent(Trace.Types.Events.Name.RUN_TASK, 100_000, 30_000, 'devtools.timeline', 1, 1),
      makeCompleteEvent(Trace.Types.Events.Name.FUNCTION_CALL, 102_000, 25_000, 'devtools.timeline', 1, 1),
      makeCompleteEvent(Trace.Types.Events.Name.LAYOUT, 105_000, 20_000, 'devtools.timeline', 1, 1),
      makeCompleteEvent(Trace.Types.Events.Name.RUN_TASK, 300_000, 1_000, 'devtools.timeline', 1, 1),
    ]);
    assert.lengthOf(forcedReflows, 0);
  });

  it('identifies forced reflows in the last task of a trace', async function() {
    const forcedReflows = await getForcedReflowWarnings([
      makeCompleteEvent(Trace.Types.Events.Name.RUN_TASK, 10_000, 50_000, 'devtools.timeline', 1, 1),
      makeCompleteEvent(Trace.Types.Events.Name.FUNCTION_CALL, 12_000, 45_000, 'devtools.timeline', 1, 1),
      makeCompleteEvent(Trace.Types.Events.Name.LAYOUT, 15_000, 35_000, 'devtools.timeline', 1, 1),
    ]);
    assert.lengthOf(forcedReflows, 1);
    assert.strictEqual(forcedReflows[0].name, Trace.Types.Events.Name.LAYOUT);
  });
});

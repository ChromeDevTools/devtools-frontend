// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import * as fc from 'fast-check';
import {afterEach, describe, it} from 'mocha';

import * as Trace from '../../models/trace/trace.js';

import * as TraceBounds from './trace_bounds.js';

function milliWindow(min: number, max: number): Trace.Types.Timing.TraceWindowMicro {
  return Trace.Helpers.Timing.traceWindowFromMilliSeconds(Trace.Types.Timing.Milli(min), Trace.Types.Timing.Milli(max));
}

// Times in milliseconds, in steps of 0.5ms so windows narrower than 1ms occur.
function halfMillis(minMs: number, maxMs: number): fc.Arbitrary<number> {
  return fc.integer({min: minMs * 2, max: maxMs * 2}).map(halfMilli => halfMilli / 2);
}

function boundsInMs(minRangeMs: number): fc.Arbitrary<{min: number, max: number, range: number}> {
  return fc.record({min: halfMillis(0, 10), range: halfMillis(minRangeMs, 10)})
      .map(({min, range}) => ({min, max: min + range, range}));
}

describe('BoundsManager properties', () => {
  afterEach(() => {
    TraceBounds.TraceBounds.BoundsManager.removeInstance();
  });

  it('keeps its windows valid after any sequence of updates', () => {
    // A trace is at least 1ms long.
    const initialTraceBounds = boundsInMs(1);
    // One call to either setter with any bounds, including bounds narrower than 1ms.
    const setterCall = fc.record({
      setter: fc.constantFrom('setMiniMapBounds', 'setTimelineVisibleWindow'),
      bounds: boundsInMs(0),
    });
    const setterCalls = fc.array(setterCall, {maxLength: 20});

    fc.assert(
        fc.property(
            initialTraceBounds,
            setterCalls,
            (initialBounds, calls) => {
              const manager = TraceBounds.TraceBounds.BoundsManager.instance({forceNew: true});
              manager.resetWithNewBounds(milliWindow(initialBounds.min, initialBounds.max));
              for (const {setter, bounds} of calls) {
                const previousVisible = manager.state()?.micro.timelineTraceWindow;
                const newWindow = milliWindow(bounds.min, bounds.max);
                if (setter === 'setMiniMapBounds') {
                  manager.setMiniMapBounds(newWindow);
                } else {
                  manager.setTimelineVisibleWindow(newWindow);
                }

                const state = manager.state();
                assert.exists(state);
                const {entireTraceBounds, minimapTraceBounds: minimap, timelineTraceWindow: visible} = state.milli;
                const currentState = `state in ms: ${JSON.stringify(state.milli)}`;
                // Each window has a range that matches its bounds.
                assert.strictEqual(minimap.range, minimap.max - minimap.min, currentState);
                assert.strictEqual(visible.range, visible.max - visible.min, currentState);
                // Each window is at least 1ms wide.
                assert.isAtLeast(minimap.range, 1, currentState);
                assert.isAtLeast(visible.range, 1, currentState);
                // An ignored call keeps any prior window that setMiniMapBounds left outside the minimap.
                if (setter === 'setTimelineVisibleWindow' && state.micro.timelineTraceWindow !== previousVisible) {
                  assert.isAtLeast(visible.min, minimap.min, currentState);
                  assert.isAtMost(visible.max, minimap.max, currentState);
                }
                // The minimap bounds are inside the entire trace.
                assert.isAtLeast(minimap.min, entireTraceBounds.min, currentState);
                assert.isAtMost(minimap.max, entireTraceBounds.max, currentState);
              }
            },
            ),
    );
  });
});

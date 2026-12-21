// Copyright 2023 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Trace from '../../models/trace/trace.js';

import * as TraceBounds from './trace_bounds.js';

function milliWindow(min: number, max: number): Trace.Types.Timing.TraceWindowMicro {
  return Trace.Helpers.Timing.traceWindowFromMilliSeconds(Trace.Types.Timing.Milli(min), Trace.Types.Timing.Milli(max));
}

const baseTraceWindow = milliWindow(0, 10);
const baseTraceWindowMilli: Trace.Types.Timing.TraceWindowMilli =
    Trace.Helpers.Timing.traceWindowMilliSeconds(baseTraceWindow);

describe('TraceBounds', () => {
  afterEach(() => {
    TraceBounds.TraceBounds.BoundsManager.removeInstance();
  });

  it('is initialized with the entire trace window and sets the state accordingly', async () => {
    const manager =
        TraceBounds.TraceBounds.BoundsManager.instance({forceNew: true}).resetWithNewBounds(baseTraceWindow);
    assert.deepEqual(manager.state(), {
      micro: {
        entireTraceBounds: baseTraceWindow,
        minimapTraceBounds: baseTraceWindow,
        timelineTraceWindow: baseTraceWindow,
      },
      milli: {
        entireTraceBounds: baseTraceWindowMilli,
        minimapTraceBounds: baseTraceWindowMilli,
        timelineTraceWindow: baseTraceWindowMilli,
      },
    });
  });

  it('can update the minimap bounds and dispatches a state change event', async () => {
    const manager =
        TraceBounds.TraceBounds.BoundsManager.instance({forceNew: true}).resetWithNewBounds(baseTraceWindow);
    const onStateChange = sinon.spy();
    manager.addEventListener(TraceBounds.TraceBounds.StateChangedEvent.eventName, onStateChange);

    manager.setMiniMapBounds(milliWindow(2, 8));

    sinon.assert.callCount(onStateChange, 1);
    const dataFromEvent = onStateChange.firstCall.args[0] as TraceBounds.TraceBounds.StateChangedEvent;
    assert.strictEqual(dataFromEvent.updateType, 'MINIMAP_BOUNDS');
    assert.deepEqual(dataFromEvent.state.micro, {
      entireTraceBounds: baseTraceWindow,
      minimapTraceBounds: milliWindow(2, 8),
      timelineTraceWindow: baseTraceWindow,
    });
  });

  it('constrains the minimap bounds to the entire trace', async () => {
    const manager =
        TraceBounds.TraceBounds.BoundsManager.instance({forceNew: true}).resetWithNewBounds(baseTraceWindow);

    manager.setMiniMapBounds(milliWindow(5, 20));

    assert.deepEqual(manager.state()?.micro.minimapTraceBounds, milliWindow(5, 10));
  });

  it('dispatches an event when the bounds are completely reset', async () => {
    const manager =
        TraceBounds.TraceBounds.BoundsManager.instance({forceNew: true}).resetWithNewBounds(baseTraceWindow);

    const onStateChange = sinon.spy();
    manager.addEventListener(TraceBounds.TraceBounds.StateChangedEvent.eventName, onStateChange);

    const newBounds = milliWindow(1, 5);
    const newBoundsMilli = Trace.Helpers.Timing.traceWindowMilliSeconds(newBounds);
    manager.resetWithNewBounds(newBounds);

    sinon.assert.callCount(onStateChange, 1);
    const dataFromEvent = onStateChange.firstCall.args[0] as TraceBounds.TraceBounds.StateChangedEvent;
    assert.strictEqual(dataFromEvent.updateType, 'RESET');
    assert.deepEqual(dataFromEvent.state, {
      micro: {
        entireTraceBounds: newBounds,
        minimapTraceBounds: newBounds,
        timelineTraceWindow: newBounds,
      },
      milli: {
        entireTraceBounds: newBoundsMilli,
        minimapTraceBounds: newBoundsMilli,
        timelineTraceWindow: newBoundsMilli,
      },
    });
  });

  it('can update the visible timeline window and dispatch an event', async () => {
    const manager =
        TraceBounds.TraceBounds.BoundsManager.instance({forceNew: true}).resetWithNewBounds(baseTraceWindow);
    const onStateChange = sinon.spy();
    manager.addEventListener(TraceBounds.TraceBounds.StateChangedEvent.eventName, onStateChange);

    manager.setTimelineVisibleWindow(milliWindow(2, 8));

    sinon.assert.callCount(onStateChange, 1);
    const dataFromEvent = onStateChange.firstCall.args[0] as TraceBounds.TraceBounds.StateChangedEvent;
    assert.strictEqual(dataFromEvent.updateType, 'VISIBLE_WINDOW');
    assert.deepEqual(dataFromEvent.state.micro, {
      entireTraceBounds: baseTraceWindow,
      minimapTraceBounds: baseTraceWindow,
      timelineTraceWindow: milliWindow(2, 8),
    });
  });

  it('constrains the visible window to the minimap bounds', async () => {
    const manager =
        TraceBounds.TraceBounds.BoundsManager.instance({forceNew: true}).resetWithNewBounds(baseTraceWindow);

    manager.setTimelineVisibleWindow(milliWindow(5, 20));

    assert.deepEqual(manager.state()?.micro.timelineTraceWindow, milliWindow(5, 10));
  });

  it('does not constrain the visible window to the minimap bounds when ignoreMiniMapBounds is set', async () => {
    const manager =
        TraceBounds.TraceBounds.BoundsManager.instance({forceNew: true}).resetWithNewBounds(baseTraceWindow);
    manager.setMiniMapBounds(milliWindow(4, 6));

    manager.setTimelineVisibleWindow(milliWindow(1, 9), {ignoreMiniMapBounds: true});

    assert.deepEqual(manager.state()?.micro.timelineTraceWindow, milliWindow(1, 9));
  });

  it('does not modify the window it is given', async () => {
    const manager =
        TraceBounds.TraceBounds.BoundsManager.instance({forceNew: true}).resetWithNewBounds(baseTraceWindow);
    const newVisibleWindow = milliWindow(5, 20);

    manager.setTimelineVisibleWindow(newVisibleWindow);

    assert.deepEqual(newVisibleWindow, milliWindow(5, 20));
  });

  it('ignores a visible window that is narrower than 1ms inside the minimap bounds', async () => {
    const manager =
        TraceBounds.TraceBounds.BoundsManager.instance({forceNew: true}).resetWithNewBounds(baseTraceWindow);
    const onStateChange = sinon.spy();
    manager.addEventListener(TraceBounds.TraceBounds.StateChangedEvent.eventName, onStateChange);

    manager.setTimelineVisibleWindow(milliWindow(9.5, 20));
    sinon.assert.callCount(onStateChange, 0);
    assert.deepEqual(manager.state()?.micro, {
      entireTraceBounds: baseTraceWindow,
      minimapTraceBounds: baseTraceWindow,
      timelineTraceWindow: baseTraceWindow,
    });
  });

  it('ignores a visible window with NaN bounds', async () => {
    const manager =
        TraceBounds.TraceBounds.BoundsManager.instance({forceNew: true}).resetWithNewBounds(baseTraceWindow);
    const onStateChange = sinon.spy();
    manager.addEventListener(TraceBounds.TraceBounds.StateChangedEvent.eventName, onStateChange);

    manager.setTimelineVisibleWindow(milliWindow(NaN, 5));

    sinon.assert.callCount(onStateChange, 0);
    assert.deepEqual(manager.state()?.micro.timelineTraceWindow, baseTraceWindow);
  });

  it('ignores a visible window with infinite bounds when ignoreMiniMapBounds is set', async () => {
    const manager =
        TraceBounds.TraceBounds.BoundsManager.instance({forceNew: true}).resetWithNewBounds(baseTraceWindow);
    const onStateChange = sinon.spy();
    manager.addEventListener(TraceBounds.TraceBounds.StateChangedEvent.eventName, onStateChange);

    manager.setTimelineVisibleWindow(milliWindow(0, Infinity), {ignoreMiniMapBounds: true});

    sinon.assert.callCount(onStateChange, 0);
    assert.deepEqual(manager.state()?.micro.timelineTraceWindow, baseTraceWindow);
  });

  it('ignores minimap bounds that are narrower than 1ms inside the entire trace', async () => {
    const manager =
        TraceBounds.TraceBounds.BoundsManager.instance({forceNew: true}).resetWithNewBounds(baseTraceWindow);
    const onStateChange = sinon.spy();
    manager.addEventListener(TraceBounds.TraceBounds.StateChangedEvent.eventName, onStateChange);

    manager.setMiniMapBounds(milliWindow(9.5, 20));
    sinon.assert.callCount(onStateChange, 0);
    assert.deepEqual(manager.state()?.micro, {
      entireTraceBounds: baseTraceWindow,
      minimapTraceBounds: baseTraceWindow,
      timelineTraceWindow: baseTraceWindow,
    });
  });

  it('ignores minimap bounds with NaN values', async () => {
    const manager =
        TraceBounds.TraceBounds.BoundsManager.instance({forceNew: true}).resetWithNewBounds(baseTraceWindow);
    const onStateChange = sinon.spy();
    manager.addEventListener(TraceBounds.TraceBounds.StateChangedEvent.eventName, onStateChange);

    manager.setMiniMapBounds(milliWindow(NaN, 5));

    sinon.assert.callCount(onStateChange, 0);
    assert.deepEqual(manager.state()?.micro.minimapTraceBounds, baseTraceWindow);
  });
});

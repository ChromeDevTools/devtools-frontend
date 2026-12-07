// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import type * as Platform from '../../core/platform/platform.js';
import * as Trace from '../../models/trace/trace.js';
import * as TraceBounds from '../../services/trace_bounds/trace_bounds.js';
import {assertScreenshot, raf, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {microsecondsTraceWindow} from '../../testing/TraceHelpers.js';
import {TraceLoader} from '../../testing/TraceLoader.js';
import {createViewFunctionStub} from '../../testing/ViewFunctionHelpers.js';
import type * as UI from '../../ui/legacy/legacy.js';

import * as Timeline from './timeline.js';
// The css file isn't exported by the bundle, so we need to import it directly.
import timelinePanelStyles from './timelinePanel.css.js';

class FakeTimelineModeViewDelegate implements Timeline.TimelinePanel.TimelineModeViewDelegate {
  element = document.createElement('div');
  select(_selection: Timeline.TimelineSelection.TimelineSelection|null): void {
  }
  set3PCheckboxDisabled(_disabled: boolean): void {
  }
  selectEntryAtTime(_events: Trace.Types.Events.Event[]|null, _time: number): void {
  }
  zoomEvent(_event: Trace.Types.Events.Event): void {
  }
  highlightEvent(_event: Trace.Types.Events.Event|null): void {
  }
}

async function loadMainThreadEvents(context: Mocha.Context): Promise<{
  parsedTrace: Trace.TraceModel.ParsedTrace,
  entries: Trace.Types.Events.Event[],
}> {
  const parsedTrace = await TraceLoader.traceEngine(context, 'web-dev-with-commit.json.gz');
  // This is the PID + TID for the main thread for web-dev-with-commit.
  const pid = Trace.Types.Events.ProcessID(90829);
  const tid = Trace.Types.Events.ThreadID(259);
  const mainThread = parsedTrace.data.Renderer.processes.get(pid)?.threads.get(tid);
  assert.isOk(mainThread, 'could not find main thread');
  return {parsedTrace, entries: mainThread.entries};
}

async function renderCountersGraphForMainThread(
    context: Mocha.Context,
    size?: {width: number, height: number},
    ): Promise<{
  countersGraph: Timeline.CountersGraph.CountersGraph,
  parsedTrace: Trace.TraceModel.ParsedTrace,
}> {
  const timelineModeViewDelegate = new FakeTimelineModeViewDelegate();
  const {parsedTrace, entries} = await loadMainThreadEvents(context);
  const countersGraph = new Timeline.CountersGraph.CountersGraph(undefined, timelineModeViewDelegate);
  // Dispatch the bounds change event so the counters graph knows the min/max
  // time for the current trace
  TraceBounds.TraceBounds.BoundsManager.instance().resetWithNewBounds(parsedTrace.data.Meta.traceBounds);
  renderElementIntoDOM(countersGraph, {
    width: size?.width,
    height: size?.height,
    extraStyles: [timelinePanelStyles],
    includeCommonStyles: true,
  });

  countersGraph.setModel(parsedTrace, entries);
  await countersGraph.updateComplete;
  return {countersGraph, parsedTrace};
}

describe('CountersGraph', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  it('shows the counters and the ranges in the toolbar', async function() {
    const {countersGraph} = await renderCountersGraphForMainThread(this);
    const checkboxes = countersGraph.element.querySelectorAll('devtools-checkbox');
    const userVisibleLabels = Array.from(checkboxes, checkbox => checkbox.textContent?.trim());
    assert.deepEqual(userVisibleLabels, [
      'JS heap [704 kB – 5.5 MB]',
      'Documents [3 – 14]',
      'Nodes [12 – 2,723]',
      'Listeners [0 – 77]',
      'GPU memory',
    ]);

    const ariaLabels = Array.from(checkboxes, checkbox => checkbox.getAttribute('aria-label'));
    assert.deepEqual(ariaLabels, [
      'JS heap [704 kB – 5.5 MB]',
      'Documents [3 – 14]',
      'Nodes [12 – 2,723]',
      'Listeners [0 – 77]',
      'GPU memory',
    ]);
  });

  it('clears the ranges and shows empty state when the counter graph is reset', async function() {
    const {countersGraph, parsedTrace} = await renderCountersGraphForMainThread(this);
    const noEventsFound = countersGraph.element.querySelector<HTMLElement>('.no-events-found');
    assert.exists(noEventsFound);
    assert.isTrue(noEventsFound.hasAttribute('hidden'));

    const checkboxes = countersGraph.element.querySelectorAll('devtools-checkbox');
    // Setting the model to have an empty set of events is enough to reset the existing view
    countersGraph.setModel(parsedTrace, []);
    await countersGraph.updateComplete;
    const userVisibleLabels = Array.from(checkboxes, checkbox => checkbox.textContent?.trim());

    // No ranges after the label
    assert.deepEqual(userVisibleLabels, [
      'JS heap',
      'Documents',
      'Nodes',
      'Listeners',
      'GPU memory',
    ]);
    assert.isFalse(noEventsFound.hasAttribute('hidden'));
  });

  it('renders grid dividers for the visible trace window', async function() {
    const {countersGraph} = await renderCountersGraphForMainThread(this, {width: 800, height: 200});
    countersGraph.onResize();
    await countersGraph.updateComplete;

    const dividers = countersGraph.element.querySelectorAll<HTMLElement>('.resources-dividers .resources-divider');
    assert.isAbove(dividers.length, 0);
    for (const divider of dividers) {
      assert.match(divider.style.left, /%$/);
    }
  });

  it('shows hover markers and counter values on mouse move without redrawing the canvas', async function() {
    const {countersGraph} = await renderCountersGraphForMainThread(this, {width: 800, height: 200});
    countersGraph.onResize();
    await countersGraph.updateComplete;

    const clearRectSpy = sinon.spy(CanvasRenderingContext2D.prototype, 'clearRect');

    const canvasContainer = countersGraph.element.querySelector<HTMLElement>('#memory-graphs-canvas-container');
    assert.exists(canvasContainer);
    const rect = canvasContainer.getBoundingClientRect();
    canvasContainer.dispatchEvent(new MouseEvent('mousemove', {clientX: rect.left + 100}));
    await countersGraph.updateComplete;

    sinon.assert.notCalled(clearRectSpy);

    const markers = countersGraph.element.querySelectorAll<HTMLElement>('.memory-counter-marker');
    assert.lengthOf(markers, 5);
    assert.isFalse(markers[0].hasAttribute('hidden'));
    assert.strictEqual(markers[0].style.left, '100px');
    assert.isTrue(markers[4].hasAttribute('hidden'));

    const values = countersGraph.element.querySelectorAll<HTMLElement>('#counter-values-bar .memory-counter-value');
    assert.lengthOf(values, 5);
    assert.match(values[0].textContent ?? '', /^JS heap: /);
    assert.strictEqual(values[4].textContent, '');

    canvasContainer.dispatchEvent(new MouseEvent('mouseleave'));
    await countersGraph.updateComplete;

    for (const marker of markers) {
      assert.isTrue(marker.hasAttribute('hidden'));
    }
    for (const value of values) {
      assert.strictEqual(value.textContent, '');
    }
  });

  it('redraws and hides counter values when a checkbox emits change', async function() {
    const {countersGraph} = await renderCountersGraphForMainThread(this, {width: 800, height: 200});
    countersGraph.onResize();
    await countersGraph.updateComplete;

    const clearRectSpy = sinon.spy(CanvasRenderingContext2D.prototype, 'clearRect');
    const jsHeapCheckbox = countersGraph.element.querySelector<UI.UIUtils.CheckboxLabel>('devtools-checkbox');
    assert.exists(jsHeapCheckbox);
    assert.isTrue(jsHeapCheckbox.checked);

    const jsHeapValue = countersGraph.element.querySelector<HTMLElement>('#counter-values-bar .memory-counter-value');
    assert.exists(jsHeapValue);
    assert.isFalse(jsHeapValue.hasAttribute('hidden'));

    jsHeapCheckbox.checked = false;
    jsHeapCheckbox.dispatchEvent(new Event('change'));
    await countersGraph.updateComplete;

    sinon.assert.calledOnce(clearRectSpy);
    assert.isTrue(jsHeapValue.hasAttribute('hidden'));

    jsHeapCheckbox.checked = true;
    jsHeapCheckbox.dispatchEvent(new Event('change'));
    await countersGraph.updateComplete;
    assert.isFalse(jsHeapValue.hasAttribute('hidden'));
  });

  it('renders the counters graph screenshot', async function() {
    const {countersGraph, parsedTrace} = await renderCountersGraphForMainThread(this, {width: 800, height: 220});
    const {min} = parsedTrace.data.Meta.traceBounds;
    const interestingRange = Trace.Helpers.Timing.milliToMicro(Trace.Types.Timing.Milli(700));
    const max = Trace.Types.Timing.Micro(min + interestingRange);
    TraceBounds.TraceBounds.BoundsManager.instance().setTimelineVisibleWindow(microsecondsTraceWindow(min, max));
    countersGraph.onResize();
    await countersGraph.updateComplete;
    const canvasContainer = countersGraph.element.querySelector<HTMLElement>('#memory-graphs-canvas-container');
    assert.exists(canvasContainer);
    const rect = canvasContainer.getBoundingClientRect();
    canvasContainer.dispatchEvent(new MouseEvent('mousemove', {clientX: rect.left + 200}));
    await countersGraph.updateComplete;
    await raf();
    await assertScreenshot('timeline/counters_graph.png');
  });

  it('computes position in Calculator', () => {
    const calculator = new Timeline.CountersGraph.Calculator();
    calculator.setZeroTime(100);
    calculator.setWindow(100, 300);
    calculator.setDisplayWidth(200);
    assert.strictEqual(calculator.computePosition(200), 100);
  });

  it('computes visible sample bounds in Counter', () => {
    const counter = new Timeline.CountersGraph.Counter();
    counter.appendSample(100, 10);
    counter.appendSample(200, 50);
    counter.appendSample(300, 30);
    counter.calculateVisibleIndexes(100, 300);
    assert.deepEqual(counter.calculateBounds(), {min: 10, max: 50});
  });

  it('finds the closest sample index at or before a timestamp in Counter', () => {
    const counter = new Timeline.CountersGraph.Counter();
    counter.appendSample(100, 10);
    counter.appendSample(200, 50);
    counter.appendSample(300, 30);
    counter.appendSample(400, 40);
    counter.calculateVisibleIndexes(200, 300);
    assert.strictEqual(counter.minimumIndex, 1);
    assert.strictEqual(counter.maximumIndex, 2);
    assert.strictEqual(counter.recordIndexAtTime(150), 1);
    assert.strictEqual(counter.recordIndexAtTime(200), 1);
    assert.strictEqual(counter.recordIndexAtTime(250), 1);
    assert.strictEqual(counter.recordIndexAtTime(300), 2);
    assert.strictEqual(counter.recordIndexAtTime(450), 2);
  });

  it('passes counter labels, ranges, domain series, and no-events state to the view', async function() {
    const timelineModeViewDelegate = new FakeTimelineModeViewDelegate();
    const {parsedTrace, entries} = await loadMainThreadEvents(this);
    const view = createViewFunctionStub(Timeline.CountersGraph.CountersGraph);
    const countersGraph = new Timeline.CountersGraph.CountersGraph(undefined, timelineModeViewDelegate, view);
    TraceBounds.TraceBounds.BoundsManager.instance().resetWithNewBounds(parsedTrace.data.Meta.traceBounds);
    renderElementIntoDOM(countersGraph);

    const initialInput = await view.nextInput;
    assert.isFalse(initialInput.showNoEventsMessage);
    assert.deepEqual(initialInput.counters.map(c => c.id), [
      'jsHeapSizeUsed',
      'documents',
      'nodes',
      'jsEventListeners',
      'gpuMemoryUsedKB',
    ]);
    assert.deepEqual(initialInput.counters.map(c => c.label), [
      'JS heap',
      'Documents',
      'Nodes',
      'Listeners',
      'GPU memory',
    ]);
    assert.isNull(initialInput.counters[0].series);

    countersGraph.setModel(parsedTrace, entries);
    const populatedInput = await view.nextInput;
    assert.isFalse(populatedInput.showNoEventsMessage);
    assert.isAbove(populatedInput.windowMax, populatedInput.windowMin);
    assert.deepEqual(populatedInput.counters.map(c => c.label), [
      'JS heap [704 kB – 5.5 MB]',
      'Documents [3 – 14]',
      'Nodes [12 – 2,723]',
      'Listeners [0 – 77]',
      'GPU memory',
    ]);
    assert.isNotNull(populatedInput.counters[0].series);
    assert.isNotEmpty(populatedInput.counters[0].series?.times);
    assert.isNull(populatedInput.counters[4].series);

    countersGraph.setModel(parsedTrace, []);
    const resetInput = await view.nextInput;
    assert.isTrue(resetInput.showNoEventsMessage);
    assert.deepEqual(resetInput.counters.map(c => c.label), [
      'JS heap',
      'Documents',
      'Nodes',
      'Listeners',
      'GPU memory',
    ]);
    assert.isNull(resetInput.counters[0].series);
  });

  it('updates current and hovered values on hover and clears them on hover end', async function() {
    const timelineModeViewDelegate = new FakeTimelineModeViewDelegate();
    const {parsedTrace, entries} = await loadMainThreadEvents(this);
    const view = createViewFunctionStub(Timeline.CountersGraph.CountersGraph);
    const countersGraph = new Timeline.CountersGraph.CountersGraph(undefined, timelineModeViewDelegate, view);
    TraceBounds.TraceBounds.BoundsManager.instance().resetWithNewBounds(parsedTrace.data.Meta.traceBounds);
    renderElementIntoDOM(countersGraph);
    await view.nextInput;

    countersGraph.setModel(parsedTrace, entries);
    const populatedInput = await view.nextInput;

    const hoverTime = (populatedInput.windowMin + populatedInput.windowMax) / 2;
    populatedInput.onHoverTime(hoverTime);
    const hoverInput = await view.nextInput;
    assert.strictEqual(hoverInput.hoveredTime, hoverTime);
    assert.match(hoverInput.counters[0].currentValueText, /^JS heap: /);
    assert.isNumber(hoverInput.counters[0].hoveredValue);
    assert.strictEqual(hoverInput.counters[4].currentValueText, '');
    assert.isNull(hoverInput.counters[4].hoveredValue);

    hoverInput.onHoverEnd();
    const leaveInput = await view.nextInput;
    assert.isNull(leaveInput.hoveredTime);
    for (const counter of leaveInput.counters) {
      assert.strictEqual(counter.currentValueText, '');
      assert.isNull(counter.hoveredValue);
    }
  });

  it('selects the closest entry when a timestamp is selected', async function() {
    const timelineModeViewDelegate = new FakeTimelineModeViewDelegate();
    const selectEntryAtTimeSpy = sinon.spy(timelineModeViewDelegate, 'selectEntryAtTime');
    const {parsedTrace, entries} = await loadMainThreadEvents(this);
    const view = createViewFunctionStub(Timeline.CountersGraph.CountersGraph);
    const countersGraph = new Timeline.CountersGraph.CountersGraph(undefined, timelineModeViewDelegate, view);
    TraceBounds.TraceBounds.BoundsManager.instance().resetWithNewBounds(parsedTrace.data.Meta.traceBounds);
    renderElementIntoDOM(countersGraph);
    await view.nextInput;

    countersGraph.setModel(parsedTrace, entries);
    const populatedInput = await view.nextInput;

    const selectedTime = (populatedInput.windowMin + populatedInput.windowMax) / 2;
    populatedInput.onSelectTime(selectedTime);
    sinon.assert.calledOnce(selectEntryAtTimeSpy);
    assert.strictEqual(selectEntryAtTimeSpy.firstCall.args[0], entries);
    assert.isNumber(selectEntryAtTimeSpy.firstCall.args[1]);
  });

  it('updates counter visibility when a counter graph is toggled', async function() {
    const timelineModeViewDelegate = new FakeTimelineModeViewDelegate();
    const view = createViewFunctionStub(Timeline.CountersGraph.CountersGraph);
    const countersGraph = new Timeline.CountersGraph.CountersGraph(undefined, timelineModeViewDelegate, view);
    renderElementIntoDOM(countersGraph);

    const initialInput = await view.nextInput;
    assert.isTrue(initialInput.counters[0].visible);

    initialInput.counters[0].setting.set(false);
    initialInput.onCounterGraphToggle();
    const updatedInput = await view.nextInput;
    assert.isFalse(updatedInput.counters[0].visible);

    updatedInput.counters[0].setting.set(true);
  });

  it('accepts an optional host element in its constructor', async () => {
    const hostElement = document.createElement('devtools-widget');
    const countersGraph = new Timeline.CountersGraph.CountersGraph(hostElement);
    renderElementIntoDOM(countersGraph);
    await countersGraph.updateComplete;
    assert.strictEqual(countersGraph.element, hostElement);
    assert.strictEqual(countersGraph.element.id, 'memory-graphs-container');
    countersGraph.detach();
  });

  it('delegates model setter assignments to setModel', async function() {
    const {countersGraph, parsedTrace} = await renderCountersGraphForMainThread(this);
    const setModelSpy = sinon.spy(countersGraph, 'setModel');
    const events: Trace.Types.Events.Event[] = [];

    countersGraph.model = {parsedTrace, events};
    sinon.assert.calledOnceWithExactly(setModelSpy, parsedTrace, events);
  });

  it('skips setModel when assigned an unchanged model', async function() {
    const {countersGraph, parsedTrace} = await renderCountersGraphForMainThread(this);
    const events: Trace.Types.Events.Event[] = [];
    countersGraph.model = {parsedTrace, events};

    const setModelSpy = sinon.spy(countersGraph, 'setModel');
    countersGraph.model = {parsedTrace, events};
    sinon.assert.notCalled(setModelSpy);
  });

  it('requests a view update on resize', async () => {
    const view = createViewFunctionStub(Timeline.CountersGraph.CountersGraph);
    const countersGraph = new Timeline.CountersGraph.CountersGraph(undefined, new FakeTimelineModeViewDelegate(), view);
    renderElementIntoDOM(countersGraph);
    await view.nextInput;

    const nextInput = view.nextInput;
    countersGraph.onResize();
    await nextInput;
  });

  describe('view', () => {
    function renderView(
        overrides: Partial<Timeline.CountersGraph.ViewInput> = {},
        size: {width: number, height: number} = {width: 400, height: 200},
    ) {
      const target = document.createElement('div');
      target.classList.add('vbox');
      renderElementIntoDOM(target, {
        width: size.width,
        height: size.height,
        extraStyles: [timelinePanelStyles],
        includeCommonStyles: true,
      });
      const jsHeap = Common.Settings.Settings.instance().createSetting('test-js-heap', true);
      const docs = Common.Settings.Settings.instance().createSetting('test-documents', false);
      const input: Timeline.CountersGraph.ViewInput = {
        counters: [
          {
            id: 'jsHeapSizeUsed',
            label: 'JS heap [1 kB – 2 kB]' as Platform.UIString.LocalizedString,
            setting: jsHeap,
            visible: true,
            currentValueText: 'JS heap: 1.5 kB',
            hoveredValue: 1500,
            series: {
              times: [100, 200, 300],
              values: [1000, 1500, 2000],
              minimumIndex: 0,
              maximumIndex: 2,
              minValue: 1000,
              maxValue: 2000,
            },
          },
          {
            id: 'documents',
            label: 'Documents' as Platform.UIString.LocalizedString,
            setting: docs,
            visible: false,
            currentValueText: '',
            hoveredValue: null,
            series: null,
          },
        ],
        windowMin: 100,
        windowMax: 300,
        zeroTime: 100,
        hoveredTime: 200,
        showNoEventsMessage: true,
        onCounterGraphToggle: () => {},
        onSelectTime: () => {},
        onHoverTime: () => {},
        onHoverEnd: () => {},
        ...overrides,
      };
      Timeline.CountersGraph.DEFAULT_VIEW(input, undefined, target);
      return {target};
    }

    it('renders counter checkboxes, canvas, dividers, markers, and current values', () => {
      const {target} = renderView();
      assert.strictEqual(target.id, 'memory-graphs-container');
      assert.exists(target.querySelector('#timeline-counters-resizer'));

      const container = target.querySelector<HTMLElement>('#memory-graphs-canvas-container')!;
      const canvas = target.querySelector<HTMLCanvasElement>('#memory-counters-graph')!;
      assert.strictEqual(canvas.width, container.clientWidth * window.devicePixelRatio);
      assert.strictEqual(canvas.height, container.clientHeight * window.devicePixelRatio);

      const checkboxes = target.querySelectorAll('devtools-checkbox');
      assert.lengthOf(checkboxes, 2);
      assert.strictEqual(checkboxes[0].getAttribute('aria-label'), 'JS heap [1 kB – 2 kB]');
      assert.isFalse(target.querySelector('.no-events-found')!.hasAttribute('hidden'));
      assert.isAbove(target.querySelectorAll('.resources-divider').length, 0);
      const markers = target.querySelectorAll<HTMLElement>('.memory-counter-marker');
      assert.strictEqual(markers[0].style.left, `${container.clientWidth / 2}px`);
      assert.isTrue(markers[1].hasAttribute('hidden'));
      const values = target.querySelectorAll<HTMLElement>('.memory-counter-value');
      assert.strictEqual(values[0].textContent, 'JS heap: 1.5 kB');
      assert.isTrue(values[1].hasAttribute('hidden'));
    });

    it('draws visible counter step polylines and optional limit lines on the canvas', () => {
      const clearRectSpy = sinon.spy(CanvasRenderingContext2D.prototype, 'clearRect');
      const moveToSpy = sinon.spy(CanvasRenderingContext2D.prototype, 'moveTo');
      const lineToSpy = sinon.spy(CanvasRenderingContext2D.prototype, 'lineTo');
      const strokeSpy = sinon.spy(CanvasRenderingContext2D.prototype, 'stroke');

      const jsHeap = Common.Settings.Settings.instance().createSetting('test-draw-js-heap', true);
      const docs = Common.Settings.Settings.instance().createSetting('test-draw-documents', false);
      const {target} = renderView(
          {
            windowMin: 0,
            windowMax: 200,
            zeroTime: 0,
            hoveredTime: null,
            counters: [
              {
                id: 'jsHeapSizeUsed',
                label: 'JS heap' as Platform.UIString.LocalizedString,
                setting: jsHeap,
                visible: true,
                currentValueText: '',
                hoveredValue: null,
                series: {
                  times: [0, 50, 120],
                  values: [0, 50, 100],
                  minimumIndex: 0,
                  maximumIndex: 2,
                  minValue: 0,
                  maxValue: 100,
                  limitValue: 75,
                },
              },
              {
                id: 'documents',
                label: 'Documents' as Platform.UIString.LocalizedString,
                setting: docs,
                visible: false,
                currentValueText: '',
                hoveredValue: null,
                series: {
                  times: [0, 60],
                  values: [10, 50],
                  minimumIndex: 0,
                  maximumIndex: 1,
                  minValue: 0,
                  maxValue: 100,
                },
              },
            ],
          },
          {width: 200, height: 146},
      );

      const canvas = target.querySelector<HTMLCanvasElement>('#memory-counters-graph')!;
      const width = canvas.width;
      const height = canvas.height - 20;
      const toY = (v: number) => Math.round(10 + height - (v / 100) * height);
      const x1 = Math.round((50 / 200) * width);
      const x2 = Math.round((120 / 200) * width);

      sinon.assert.calledOnceWithExactly(clearRectSpy, 0, 0, canvas.width, canvas.height);
      assert.deepEqual(moveToSpy.args, [[0, toY(0)], [0, toY(75)]]);
      assert.deepEqual(lineToSpy.args, [
        [x1, toY(0)],
        [x1, toY(50)],
        [x2, toY(50)],
        [x2, toY(100)],
        [width, toY(100)],
        [width, toY(75)],
      ]);
      sinon.assert.calledTwice(strokeSpy);
    });

    it('forwards toolbar toggle callback on checkbox change', () => {
      const onCounterGraphToggle = sinon.spy();
      const {target} = renderView({onCounterGraphToggle});
      target.querySelector('devtools-checkbox')!.dispatchEvent(new Event('change'));
      sinon.assert.calledOnce(onCounterGraphToggle);
    });

    it('converts canvas pointer events into domain timestamp callbacks', () => {
      const onSelectTime = sinon.spy(), onHoverTime = sinon.spy(), onHoverEnd = sinon.spy();
      const {target} = renderView({onSelectTime, onHoverTime, onHoverEnd});
      const box = target.querySelector<HTMLElement>('#memory-graphs-canvas-container')!;
      const rect = box.getBoundingClientRect();
      box.dispatchEvent(new MouseEvent('mousemove', {clientX: rect.left + box.clientWidth / 2}));
      sinon.assert.calledOnceWithExactly(onHoverTime, 200);
      box.dispatchEvent(new MouseEvent('mouseleave'));
      sinon.assert.calledOnce(onHoverEnd);
      box.dispatchEvent(new MouseEvent('click', {clientX: rect.left + box.clientWidth / 4}));
      sinon.assert.calledOnceWithExactly(onSelectTime, 150);
    });
  });
});

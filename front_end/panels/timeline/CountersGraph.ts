// Copyright 2012 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
/* eslint-disable @devtools/no-lit-render-outside-of-view */

import '../../ui/legacy/legacy.js';

import * as Common from '../../core/common/common.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as Platform from '../../core/platform/platform.js';
import * as Trace from '../../models/trace/trace.js';
import * as TraceBounds from '../../services/trace_bounds/trace_bounds.js';
import * as PerfUI from '../../ui/legacy/components/perf_ui/perf_ui.js';
import * as UI from '../../ui/legacy/legacy.js';
import {Directives, html, render} from '../../ui/lit/lit.js';
import * as SettingUIRegistration from '../../ui/settings/settings.js';

import type {TimelineModeViewDelegate} from './TimelinePanel.js';

const {bindToSetting} = UI.UIUtils;
const {ref, styleMap} = Directives;

const UIStrings = {
  /**
   * @description Label for the JS heap counter in the counters graph of the Performance panel.
   */
  jsHeap: 'JS heap',
  /**
   * @description Label for the documents counter in the counters graph of the Performance panel.
   */
  documents: 'Documents',
  /**
   * @description Label for the DOM nodes counter in the counters graph of the Performance panel.
   */
  nodes: 'Nodes',
  /**
   * @description Label for the event listeners counter in the counters graph of the Performance panel.
   */
  listeners: 'Listeners',
  /**
   * @description Label for the GPU memory counter in the counters graph of the Performance panel.
   */
  gpuMemory: 'GPU memory',
  /**
   * @description Label for a counter checkbox with its min-max value range in the Performance panel.
   * @example {JS heap} PH1
   * @example {704 kB} PH2
   * @example {5.5 MB} PH3
   */
  counterRange: '{PH1} [{PH2} – {PH3}]',
  /**
   * @description Current value text for a counter at the hovered timestamp in the Performance panel.
   * @example {JS heap} PH1
   * @example {1.5 MB} PH2
   */
  counterCurrentValue: '{PH1}: {PH2}',
  /**
   * @description Message displayed when no memory usage data is found in the counters graph of the Performance panel.
   */
  noEventsFound: 'No memory usage data found within selected events',
} as const;
const str_ = i18n.i18n.registerUIStrings('panels/timeline/CountersGraph.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);

export interface CountersModel {
  parsedTrace: Trace.TraceModel.ParsedTrace|null;
  events: Trace.Types.Events.Event[]|null;
}

type CounterId = 'jsHeapSizeUsed'|'documents'|'nodes'|'jsEventListeners'|'gpuMemoryUsedKB';

interface CounterSeries {
  times: readonly number[];
  values: readonly number[];
  minimumIndex: number;
  maximumIndex: number;
  minValue: number;
  maxValue: number;
  limitValue?: number;
}

interface CounterViewData {
  id: CounterId;
  label: Common.UIString.LocalizedString;
  setting: Common.Settings.Setting<boolean>;
  visible: boolean;
  currentValueText: string;
  hoveredValue: number|null;
  series: CounterSeries|null;
}

interface CanvasDrawInput {
  counters: CounterViewData[];
  windowMin: number;
  windowMax: number;
  hoveredTime: number|null;
}

const DEFAULT_CANVAS_WIDTH = 300;
const DEFAULT_CANVAS_HEIGHT = 150;
const VERTICAL_PADDING = 10;

interface CounterColors {
  graph: string;
  filter: string|null;
  limit: string|null;
}

function createCounterColors(graphColor: string): CounterColors {
  const parsedColor = Common.Color.parse(graphColor);
  return {
    graph: graphColor,
    filter: parsedColor?.setAlpha(0.5).asString(Common.Color.Format.RGBA) ?? null,
    limit: parsedColor?.setAlpha(0.3).asString(Common.Color.Format.RGBA) ?? null,
  };
}

const COUNTER_COLORS: Record<CounterId, CounterColors> = {
  jsHeapSizeUsed: createCounterColors('hsl(220, 90%, 43%)'),
  documents: createCounterColors('hsl(0, 90%, 43%)'),
  nodes: createCounterColors('hsl(120, 90%, 43%)'),
  jsEventListeners: createCounterColors('hsl(38, 90%, 43%)'),
  gpuMemoryUsedKB: createCounterColors('hsl(300, 90%, 43%)'),
};

interface DrawnCanvasState {
  width: number;
  height: number;
  dpr: number;
  windowMin: number;
  windowMax: number;
  counters: Array<{
    id: CounterId,
    visible: boolean,
    timesLength: number,
    times?: readonly number[],
    values?: readonly number[],
    minimumIndex?: number,
    maximumIndex?: number,
    minValue?: number,
    maxValue?: number,
    limitValue?: number,
  }>;
}

const lastDrawnCanvasState = new WeakMap<HTMLCanvasElement, DrawnCanvasState>();

function isSameDrawnCanvasState(
    prev: DrawnCanvasState|undefined,
    input: CanvasDrawInput,
    canvasWidth: number,
    canvasHeight: number,
    dpr: number,
    ): boolean {
  if (!prev || prev.width !== canvasWidth || prev.height !== canvasHeight || prev.dpr !== dpr ||
      prev.windowMin !== input.windowMin || prev.windowMax !== input.windowMax ||
      prev.counters.length !== input.counters.length) {
    return false;
  }
  for (let i = 0; i < input.counters.length; ++i) {
    const a = prev.counters[i];
    const b = input.counters[i];
    if (a.id !== b.id || a.visible !== b.visible || a.times !== b.series?.times ||
        a.timesLength !== (b.series?.times.length ?? 0) || a.values !== b.series?.values ||
        a.minimumIndex !== b.series?.minimumIndex || a.maximumIndex !== b.series?.maximumIndex ||
        a.minValue !== b.series?.minValue || a.maxValue !== b.series?.maxValue ||
        a.limitValue !== b.series?.limitValue) {
      return false;
    }
  }
  return true;
}

function calculateDividerPositions(
    windowMin: number,
    windowMax: number,
    zeroTime: number,
    canvasWidth: number,
    ): number[] {
  if (canvasWidth <= 0 || windowMax <= windowMin) {
    return [];
  }
  const calculator = new Calculator();
  calculator.setZeroTime(zeroTime);
  calculator.setWindow(windowMin, windowMax);
  calculator.setDisplayWidth(canvasWidth);
  const clientWidth = calculator.computePosition(calculator.maximumBoundary());
  if (!clientWidth || !Number.isFinite(clientWidth)) {
    return [];
  }
  const {offsets} = PerfUI.TimelineGrid.TimelineGrid.calculateGridOffsets(calculator);
  return offsets.map(offset => 100 * offset.position / clientWidth);
}

function calculateMarkerPosition(
    counter: CounterViewData,
    input: CanvasDrawInput,
    cssWidth: number,
    canvasHeight: number,
    dpr: number,
    ): {x: number, y: number}|null {
  const series = counter.series;
  const height = canvasHeight - 2 * VERTICAL_PADDING;
  if (!counter.visible || !series || input.hoveredTime === null || counter.hoveredValue === null || height <= 0 ||
      input.windowMax <= input.windowMin || input.hoveredTime < input.windowMin ||
      input.hoveredTime > input.windowMax) {
    return null;
  }
  const rawX = (input.hoveredTime - input.windowMin) / (input.windowMax - input.windowMin) * cssWidth;
  const x = Math.round(rawX * 1000) / 1000;
  const maxYRange = series.maxValue - series.minValue;
  const yFactor = maxYRange ? height / maxYRange : 1;
  const y = Math.round(VERTICAL_PADDING + height - (counter.hoveredValue - series.minValue) * yFactor) / dpr;
  return {x, y};
}

function drawCountersCanvas(
    canvas: HTMLCanvasElement,
    input: CanvasDrawInput,
    canvasWidth: number,
    canvasHeight: number,
    dpr: number,
    ): void {
  if (isSameDrawnCanvasState(lastDrawnCanvasState.get(canvas), input, canvasWidth, canvasHeight, dpr)) {
    return;
  }
  lastDrawnCanvasState.set(canvas, {
    width: canvasWidth,
    height: canvasHeight,
    dpr,
    windowMin: input.windowMin,
    windowMax: input.windowMax,
    counters: input.counters.map(c => ({
                                   id: c.id,
                                   visible: c.visible,
                                   times: c.series?.times,
                                   timesLength: c.series?.times.length ?? 0,
                                   values: c.series?.values,
                                   minimumIndex: c.series?.minimumIndex,
                                   maximumIndex: c.series?.maximumIndex,
                                   minValue: c.series?.minValue,
                                   maxValue: c.series?.maxValue,
                                   limitValue: c.series?.limitValue,
                                 })),
  });
  if (canvas.width !== canvasWidth) {
    canvas.width = canvasWidth;
  }
  if (canvas.height !== canvasHeight) {
    canvas.height = canvasHeight;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to get canvas context');
  }
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const height = canvasHeight - 2 * VERTICAL_PADDING;
  if (height <= 0) {
    return;
  }
  const span = input.windowMax - input.windowMin;
  const xFactor = span > 0 ? canvasWidth / span : 0;

  for (const counter of input.counters) {
    const series = counter.series;
    if (!counter.visible || !series || !series.values.length) {
      continue;
    }
    const colors = COUNTER_COLORS[counter.id];
    const maxYRange = series.maxValue - series.minValue;
    const yFactor = maxYRange ? height / maxYRange : 1;
    const toY = (value: number): number => Math.round(VERTICAL_PADDING + height - (value - series.minValue) * yFactor);

    ctx.save();
    ctx.lineWidth = dpr;
    if (ctx.lineWidth % 2) {
      ctx.translate(0.5, 0.5);
    }
    ctx.beginPath();
    let currentValue = series.values[series.minimumIndex];
    let currentY = toY(currentValue);
    ctx.moveTo(0, currentY);
    if (span > 0) {
      for (let i = series.minimumIndex + 1; i <= series.maximumIndex; i++) {
        const x = Math.round(xFactor * (series.times[i] - input.windowMin));
        ctx.lineTo(x, currentY);
        const nextValue = series.values[i];
        if (nextValue !== undefined) {
          currentValue = nextValue;
        }
        currentY = toY(currentValue);
        ctx.lineTo(x, currentY);
      }
    }
    ctx.lineTo(canvasWidth, currentY);
    ctx.strokeStyle = colors.graph;
    ctx.stroke();
    if (series.limitValue) {
      const limitLineY = toY(series.limitValue);
      ctx.moveTo(0, limitLineY);
      ctx.lineTo(canvasWidth, limitLineY);
      if (colors.limit) {
        ctx.strokeStyle = colors.limit;
      }
      ctx.stroke();
    }
    ctx.closePath();
    ctx.restore();
  }
}

class CounterState {
  readonly id: CounterId;
  readonly counter: Counter;
  readonly formatter: (value: number) => string;
  readonly setting: Common.Settings.Setting<boolean>;
  readonly counterName: Common.UIString.LocalizedString;
  label: Common.UIString.LocalizedString;
  series: CounterSeries|null = null;
  currentValueText = '';
  hoveredValue: number|null = null;

  constructor(
      id: CounterId,
      title: Common.UIString.LocalizedString,
      setting: Common.Settings.Setting<boolean>,
      counter: Counter,
      formatter: (value: number) => string,
  ) {
    this.id = id;
    this.counter = counter;
    this.formatter = formatter;
    this.setting = setting;
    this.counterName = title;
    this.label = title;
  }

  reset(): void {
    this.label = this.counterName;
    this.series = null;
    this.clearCurrentValue();
  }

  updateSeries(windowMin: number, windowMax: number): void {
    if (!this.counter.values.length) {
      this.series = null;
      return;
    }
    this.counter.calculateVisibleIndexes(windowMin, windowMax);
    const bounds = this.counter.calculateBounds();
    this.label = i18nString(UIStrings.counterRange, {
      PH1: this.counterName,
      PH2: this.formatter(bounds.min),
      PH3: this.formatter(bounds.max),
    });
    this.series = {
      times: this.counter.times,
      values: this.counter.values,
      minimumIndex: this.counter.minimumIndex,
      maximumIndex: this.counter.maximumIndex,
      minValue: bounds.min,
      maxValue: bounds.max,
      limitValue: this.counter.limitValue,
    };
  }

  updateCurrentValue(time: number): void {
    if (!this.visible() || !this.series) {
      this.clearCurrentValue();
      return;
    }
    const index = this.counter.recordIndexAtTime(time);
    const rawValue = this.counter.values[index];
    this.currentValueText =
        i18nString(UIStrings.counterCurrentValue, {PH1: this.counterName, PH2: this.formatter(rawValue)});
    this.hoveredValue = rawValue;
  }

  clearCurrentValue(): void {
    this.currentValueText = '';
    this.hoveredValue = null;
  }

  visible(): boolean {
    return this.setting.get();
  }
}

export class CountersGraph extends UI.Widget.VBox {
  delegate?: TimelineModeViewDelegate;
  #headerElement?: HTMLElement;
  #canvas?: HTMLCanvasElement;
  readonly #counterStates: CounterState[] = [];
  readonly #countersByName = new Map<CounterId, Counter>();
  #parsedTrace: Trace.TraceModel.ParsedTrace|null = null;
  #events: Trace.Types.Events.Event[]|null = null;
  #windowMin = 0;
  #windowMax = 0;
  #zeroTime = 0;
  #hoveredTime: number|null = null;
  #onTraceBoundsChangeBound = this.#onTraceBoundsChange.bind(this);
  #showNoEventsMessage = false;
  #needsSeriesUpdate = true;
  #defaultNumberFormatter: Intl.NumberFormat;

  constructor(delegate: TimelineModeViewDelegate);
  constructor(element?: HTMLElement);
  constructor(delegateOrElement?: TimelineModeViewDelegate|HTMLElement) {
    super(delegateOrElement instanceof HTMLElement ? delegateOrElement : undefined);
    this.#defaultNumberFormatter = new Intl.NumberFormat(
        i18n.DevToolsLocale.DevToolsLocale.instance().locale,
    );

    if (delegateOrElement && !(delegateOrElement instanceof HTMLElement)) {
      this.delegate = delegateOrElement;
    }

    this.#createCounter(
        'jsHeapSizeUsed', i18nString(UIStrings.jsHeap),
        Common.Settings.Settings.instance().resolve(
            SettingUIRegistration.TimelineSettings.timelineCountersGraphJsHeapSizeUsedSettingDescriptor),
        i18n.ByteUtilities.bytesToString);
    this.#createCounter('documents', i18nString(UIStrings.documents),
                        Common.Settings.Settings.instance().resolve(
                            SettingUIRegistration.TimelineSettings.timelineCountersGraphDocumentsSettingDescriptor));
    this.#createCounter('nodes', i18nString(UIStrings.nodes),
                        Common.Settings.Settings.instance().resolve(
                            SettingUIRegistration.TimelineSettings.timelineCountersGraphNodesSettingDescriptor));
    this.#createCounter(
        'jsEventListeners', i18nString(UIStrings.listeners),
        Common.Settings.Settings.instance().resolve(
            SettingUIRegistration.TimelineSettings.timelineCountersGraphJsEventListenersSettingDescriptor));
    this.#createCounter(
        'gpuMemoryUsedKB', i18nString(UIStrings.gpuMemory),
        Common.Settings.Settings.instance().resolve(
            SettingUIRegistration.TimelineSettings.timelineCountersGraphGpuMemoryUsedKbSettingDescriptor),
        i18n.ByteUtilities.bytesToString);

    TraceBounds.TraceBounds.onChange(this.#onTraceBoundsChangeBound);
  }

  override wasShown(): void {
    super.wasShown();
    this.#needsSeriesUpdate = true;
    this.requestUpdate();
  }

  override onResize(): void {
    this.requestUpdate();
  }

  #onTraceBoundsChange(event: TraceBounds.TraceBounds.StateChangedEvent): void {
    if (event.updateType === 'RESET' || event.updateType === 'VISIBLE_WINDOW') {
      const newWindow = event.state.milli.timelineTraceWindow;
      this.#windowMin = newWindow.min;
      this.#windowMax = newWindow.max;
      this.#needsSeriesUpdate = true;
      this.requestUpdate();
    }
  }

  set model(data: CountersModel) {
    if (this.#parsedTrace === data.parsedTrace && this.#events === data.events) {
      return;
    }
    this.setModel(data.parsedTrace, data.events);
  }

  setModel(parsedTrace: Trace.TraceModel.ParsedTrace|null, events: Trace.Types.Events.Event[]|null): void {
    this.#parsedTrace = parsedTrace;
    this.#events = events;
    this.#hoveredTime = null;
    if (!events || !parsedTrace) {
      return;
    }
    this.#zeroTime = Trace.Helpers.Timing.traceWindowMilliSeconds(parsedTrace.data.Meta.traceBounds).min;

    for (const counterState of this.#counterStates) {
      counterState.counter.reset();
      counterState.reset();
    }
    this.#needsSeriesUpdate = true;
    this.requestUpdate();
    let counterEventsFound = 0;
    for (let i = 0; i < events.length; ++i) {
      const event = events[i];
      if (!Trace.Types.Events.isUpdateCounters(event)) {
        continue;
      }
      counterEventsFound++;

      const counters = event.args.data;
      if (!counters) {
        return;
      }
      const {startTime} = Trace.Helpers.Timing.eventTimingsMilliSeconds(event);
      const counterKeys = ['jsHeapSizeUsed', 'documents', 'nodes', 'jsEventListeners'] as const;
      for (const name of counterKeys) {
        const counter = this.#countersByName.get(name);
        const value = counters[name];
        if (counter && typeof value === 'number') {
          counter.appendSample(startTime, value);
        }
      }
    }
    this.#showNoEventsMessage = counterEventsFound === 0;
    this.#needsSeriesUpdate = true;
    this.requestUpdate();
  }

  #createCounter(
      id: CounterId,
      uiName: Common.UIString.LocalizedString,
      setting: Common.Settings.Setting<boolean>,
      formatter?: (value: number) => string,
      ): void {
    const counter = new Counter();
    this.#countersByName.set(id, counter);
    this.#counterStates.push(
        new CounterState(id, uiName, setting, counter, formatter ?? this.#defaultNumberFormatter.format));
  }

  resizerElement(): Element {
    if (!this.#headerElement) {
      // TimelineFlameChartView installs the split-widget resizer synchronously
      // after constructing CountersGraph, before wasShown() runs.
      this.performUpdate();
    }
    return this.#headerElement as Element;
  }

  #renderContent(drawInput: CanvasDrawInput, cssWidth: number, canvasWidth: number, canvasHeight: number): void {
    const xToTime = (event: MouseEvent): number|null => {
      const container = event.currentTarget as HTMLElement;
      const width = container.clientWidth;
      if (width <= 0 || this.#windowMax <= this.#windowMin) {
        return null;
      }
      const x = event.x - container.getBoundingClientRect().left;
      return this.#windowMin + (x / width) * (this.#windowMax - this.#windowMin);
    };
    const handleMouseMove = (event: MouseEvent): void => {
      const time = xToTime(event);
      if (time !== null) {
        this.#onHoverTime(time);
      }
    };
    const handleClick = (event: MouseEvent): void => {
      const time = xToTime(event);
      if (time !== null) {
        this.#onSelectTime(time);
      }
    };
    const dpr = window.devicePixelRatio;
    const dividerPositions = calculateDividerPositions(this.#windowMin, this.#windowMax, this.#zeroTime, canvasWidth);
    // clang-format off
    render(html`
      <div class="hbox timeline-memory-header"
          ${ref(el => { this.#headerElement = el instanceof HTMLElement ? el : undefined; })}>
        <devtools-toolbar class="timeline-memory-toolbar">
          ${drawInput.counters.map(c => {
            const colors = COUNTER_COLORS[c.id];
            return html`
              <devtools-checkbox title=${c.label} aria-label=${c.label}
                  style=${styleMap({
                    backgroundColor: colors.filter ?? undefined,
                    borderColor: colors.filter ? 'transparent' : undefined,
                  })}
                  ${bindToSetting(c.setting)} @change=${() => this.requestUpdate()}>${c.label}</devtools-checkbox>`;
          })}
        </devtools-toolbar>
      </div>
      <div class="vbox flex-auto">
        <div id="memory-graphs-canvas-container" class="vbox flex-auto"
            @mouseover=${handleMouseMove} @mousemove=${handleMouseMove}
            @mouseleave=${() => this.#onHoverEnd()} @click=${handleClick}>
          <canvas id="memory-counters-graph"
              ${ref(el => { this.#canvas = el instanceof HTMLCanvasElement ? el : undefined; })}></canvas>
          <div class="no-events-found" ?hidden=${!this.#showNoEventsMessage}>
            <p>${i18nString(UIStrings.noEventsFound)}</p>
          </div>
          <div class="resources-dividers">
            ${dividerPositions.map(pos => html`
              <div class="resources-divider" style=${styleMap({left: `${pos}%`})}></div>`)}
          </div>
          ${drawInput.counters.map(c => {
            const markerPosition = calculateMarkerPosition(c, drawInput, cssWidth, canvasHeight, dpr);
            return html`
              <div class="memory-counter-marker" ?hidden=${!markerPosition}
                  style=${styleMap({backgroundColor: COUNTER_COLORS[c.id].graph,
                    left: markerPosition ? `${markerPosition.x}px` : undefined,
                    top: markerPosition ? `${markerPosition.y}px` : undefined})}></div>`;
          })}
        </div>
        <div id="counter-values-bar">
          ${drawInput.counters.map(c => html`
            <span class="memory-counter-value" ?hidden=${!c.visible}
                style=${styleMap({color: COUNTER_COLORS[c.id].graph})}>${c.currentValueText}</span>`)}
        </div>
      </div>`, this.contentElement, {container: {attributes: {id: 'memory-graphs-container'}}});
    // clang-format on
  }

  override performUpdate(): void {
    if (this.#needsSeriesUpdate) {
      this.#needsSeriesUpdate = false;
      for (const counterState of this.#counterStates) {
        counterState.updateSeries(this.#windowMin, this.#windowMax);
      }
    }
    const hoveredTimeInWindow = this.#hoveredTime !== null && this.#windowMax > this.#windowMin &&
        this.#hoveredTime >= this.#windowMin && this.#hoveredTime <= this.#windowMax;
    if (hoveredTimeInWindow && this.#hoveredTime !== null) {
      for (const counterState of this.#counterStates) {
        counterState.updateCurrentValue(this.#hoveredTime);
      }
    } else {
      for (const counterState of this.#counterStates) {
        counterState.clearCurrentValue();
      }
    }

    const drawInput: CanvasDrawInput = {
      counters: this.#counterStates.map(counterState => ({
                                          id: counterState.id,
                                          label: counterState.label,
                                          setting: counterState.setting,
                                          visible: counterState.visible(),
                                          currentValueText: counterState.currentValueText,
                                          hoveredValue: counterState.hoveredValue,
                                          series: counterState.series,
                                        })),
      windowMin: this.#windowMin,
      windowMax: this.#windowMax,
      hoveredTime: hoveredTimeInWindow ? this.#hoveredTime : null,
    };

    const getSize = (): {width: number, height: number} => ({
      width: this.#canvas?.parentElement?.clientWidth || DEFAULT_CANVAS_WIDTH,
      height: this.#canvas?.parentElement?.clientHeight || DEFAULT_CANVAS_HEIGHT,
    });
    const hadCanvas = Boolean(this.#canvas?.isConnected);
    let size = getSize();
    const dpr = window.devicePixelRatio;
    this.#renderContent(drawInput, size.width, size.width * dpr, size.height * dpr);
    const measuredSize = getSize();
    if (!hadCanvas && (measuredSize.width !== size.width || measuredSize.height !== size.height)) {
      size = measuredSize;
      this.#renderContent(drawInput, size.width, size.width * dpr, size.height * dpr);
    }
    if (this.#canvas) {
      drawCountersCanvas(this.#canvas, drawInput, size.width * dpr, size.height * dpr, dpr);
    }
  }

  #onSelectTime(time: number): void {
    let minDistance = Infinity;
    let bestTime;
    for (const counterState of this.#counterStates) {
      if (!counterState.counter.times.length) {
        continue;
      }
      const index = counterState.counter.recordIndexAtTime(time);
      const distance = Math.abs(time - counterState.counter.times[index]);
      if (distance < minDistance) {
        minDistance = distance;
        bestTime = counterState.counter.times[index];
      }
    }
    if (bestTime !== undefined && this.#events) {
      this.delegate?.selectEntryAtTime(this.#events, bestTime);
    }
  }

  #onHoverEnd(): void {
    this.#hoveredTime = null;
    for (const counterState of this.#counterStates) {
      counterState.clearCurrentValue();
    }
    this.requestUpdate();
  }

  #onHoverTime(time: number): void {
    this.#hoveredTime = time;
    this.requestUpdate();
  }
}

export class Counter {
  times: number[];
  values: number[];
  minimumIndex: number;
  maximumIndex: number;
  limitValue?: number;

  constructor() {
    this.times = [];
    this.values = [];
    this.minimumIndex = 0;
    this.maximumIndex = 0;
  }

  appendSample(time: number, value: number): void {
    if (this.values.length && this.values[this.values.length - 1] === value) {
      return;
    }
    this.times.push(time);
    this.values.push(value);
  }

  reset(): void {
    this.times = [];
    this.values = [];
  }

  setLimit(value: number): void {
    this.limitValue = value;
  }

  calculateBounds(): {
    min: number,
    max: number,
  } {
    let maxValue;
    let minValue;
    for (let i = this.minimumIndex; i <= this.maximumIndex; i++) {
      const value = this.values[i];
      if (minValue === undefined || value < minValue) {
        minValue = value;
      }
      if (maxValue === undefined || value > maxValue) {
        maxValue = value;
      }
    }
    minValue = minValue || 0;
    maxValue = maxValue || 1;
    if (this.limitValue) {
      if (maxValue > this.limitValue * 0.5) {
        maxValue = Math.max(maxValue, this.limitValue);
      }
      minValue = Math.min(minValue, this.limitValue);
    }
    return {min: minValue, max: maxValue};
  }

  calculateVisibleIndexes(minTime: number, maxTime: number): void {
    // Maximum index of element whose time <= minTime.
    this.minimumIndex = Platform.NumberUtilities.clamp(
        Platform.ArrayUtilities.upperBound(this.times, minTime, Platform.ArrayUtilities.DEFAULT_COMPARATOR) - 1, 0,
        this.times.length - 1);

    // Minimum index of element whose time >= maxTime.
    this.maximumIndex = Platform.NumberUtilities.clamp(
        Platform.ArrayUtilities.lowerBound(this.times, maxTime, Platform.ArrayUtilities.DEFAULT_COMPARATOR), 0,
        this.times.length - 1);
  }

  recordIndexAtTime(time: number): number {
    return Platform.ArrayUtilities.upperBound(this.times, time, Platform.ArrayUtilities.DEFAULT_COMPARATOR,
                                              this.minimumIndex + 1, this.maximumIndex + 1) -
        1;
  }
}

export class Calculator {
  #minimumBoundary = 0;
  #maximumBoundary = 0;
  #workingArea = 0;
  #zeroTime = 0;

  setZeroTime(time: number): void {
    this.#zeroTime = time;
  }

  computePosition(time: number): number {
    return (time - this.#minimumBoundary) / this.boundarySpan() * this.#workingArea;
  }

  setWindow(minimumBoundary: number, maximumBoundary: number): void {
    this.#minimumBoundary = minimumBoundary;
    this.#maximumBoundary = maximumBoundary;
  }

  setDisplayWidth(clientWidth: number): void {
    this.#workingArea = clientWidth;
  }

  formatValue(value: number, precision?: number): string {
    return i18n.TimeUtilities.preciseMillisToString(value - this.zeroTime(), precision);
  }

  maximumBoundary(): number {
    return this.#maximumBoundary;
  }

  minimumBoundary(): number {
    return this.#minimumBoundary;
  }

  zeroTime(): number {
    return this.#zeroTime;
  }

  boundarySpan(): number {
    return this.#maximumBoundary - this.#minimumBoundary;
  }
}

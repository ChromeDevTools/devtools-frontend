// Copyright 2012 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import '../../ui/legacy/legacy.js';
import * as Common from '../../core/common/common.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as Platform from '../../core/platform/platform.js';
import * as Trace from '../../models/trace/trace.js';
import * as TraceBounds from '../../services/trace_bounds/trace_bounds.js';
import * as PerfUI from '../../ui/legacy/components/perf_ui/perf_ui.js';
import * as UI from '../../ui/legacy/legacy.js';
import { Directives, html, render } from '../../ui/lit/lit.js';
import * as SettingUIRegistration from '../../ui/settings/settings.js';
import countersGraphStyles from './countersGraph.css.js';
const { bindToSetting } = UI.UIUtils;
const { ref, styleMap } = Directives;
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
};
const str_ = i18n.i18n.registerUIStrings('panels/timeline/CountersGraph.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);
const DEFAULT_CANVAS_WIDTH = 300;
const DEFAULT_CANVAS_HEIGHT = 150;
const VERTICAL_PADDING = 10;
function createCounterColors(graphColor) {
    const parsedColor = Common.Color.parse(graphColor);
    return {
        graph: graphColor,
        filter: parsedColor?.setAlpha(0.5).asString("rgba" /* Common.Color.Format.RGBA */) ?? null,
        limit: parsedColor?.setAlpha(0.3).asString("rgba" /* Common.Color.Format.RGBA */) ?? null,
    };
}
const COUNTER_COLORS = {
    jsHeapSizeUsed: createCounterColors('hsl(220, 90%, 43%)'),
    documents: createCounterColors('hsl(0, 90%, 43%)'),
    nodes: createCounterColors('hsl(120, 90%, 43%)'),
    jsEventListeners: createCounterColors('hsl(38, 90%, 43%)'),
    gpuMemoryUsedKB: createCounterColors('hsl(300, 90%, 43%)'),
};
const lastDrawnCanvasState = new WeakMap();
const graphContainers = new WeakMap();
function isSameDrawnCanvasState(prev, input, canvasWidth, canvasHeight, dpr) {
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
function calculateDividerPositions(windowMin, windowMax, zeroTime, canvasWidth) {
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
    const { offsets } = PerfUI.TimelineGrid.TimelineGrid.calculateGridOffsets(calculator);
    return offsets.map(offset => 100 * offset.position / clientWidth);
}
function calculateMarkerPosition(counter, input, cssWidth, canvasHeight, dpr) {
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
    return { x, y };
}
function drawCountersCanvas(canvas, input, canvasWidth, canvasHeight, dpr) {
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
        const toY = (value) => Math.round(VERTICAL_PADDING + height - (value - series.minValue) * yFactor);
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
export const DEFAULT_VIEW = (input, _output, target) => {
    const xToTime = (event) => {
        const container = event.currentTarget;
        const width = container.clientWidth;
        if (width <= 0 || input.windowMax <= input.windowMin) {
            return null;
        }
        const x = event.x - container.getBoundingClientRect().left;
        return input.windowMin + (x / width) * (input.windowMax - input.windowMin);
    };
    const handleMouseMove = (event) => {
        const time = xToTime(event);
        if (time !== null) {
            input.onHoverTime(time);
        }
    };
    const handleClick = (event) => {
        const time = xToTime(event);
        if (time !== null) {
            input.onSelectTime(time);
        }
    };
    const getSize = (el) => ({
        width: el?.clientWidth || DEFAULT_CANVAS_WIDTH,
        height: el?.clientHeight || DEFAULT_CANVAS_HEIGHT,
    });
    const existingContainer = graphContainers.get(target);
    let size = getSize(existingContainer?.isConnected ? existingContainer : undefined);
    let container;
    let canvas;
    for (let pass = 0; pass < 2; ++pass) {
        const cssWidth = size.width;
        const cssHeight = size.height;
        const dpr = window.devicePixelRatio;
        const canvasWidth = cssWidth * dpr;
        const canvasHeight = cssHeight * dpr;
        const dividerPositions = calculateDividerPositions(input.windowMin, input.windowMax, input.zeroTime, canvasWidth);
        // clang-format off
        render(html `
      <style>${countersGraphStyles}</style>
      <div id="timeline-counters-resizer" class="hbox timeline-memory-header">
        <devtools-toolbar class="timeline-memory-toolbar">
          ${input.counters.map(counter => {
            const colors = COUNTER_COLORS[counter.id];
            return html `
              <devtools-checkbox
                title=${counter.label}
                aria-label=${counter.label}
                style=${styleMap({
                backgroundColor: colors.filter ?? undefined,
                borderColor: colors.filter ? 'transparent' : undefined,
            })}
                ${bindToSetting(counter.setting)}
                @change=${input.onCounterGraphToggle}
              >${counter.label}</devtools-checkbox>
            `;
        })}
        </devtools-toolbar>
      </div>
      <div class="vbox flex-auto">
        <div
          id="memory-graphs-canvas-container"
          class="vbox flex-auto"
          ${ref(el => {
            container = el instanceof HTMLElement ? el : undefined;
            if (container) {
                graphContainers.set(target, container);
            }
            else {
                graphContainers.delete(target);
            }
        })}
          @mouseover=${handleMouseMove}
          @mousemove=${handleMouseMove}
          @mouseleave=${input.onHoverEnd}
          @click=${handleClick}
        >
          <canvas
            id="memory-counters-graph"
            ${ref(el => {
            canvas = el instanceof HTMLCanvasElement ? el : undefined;
        })}
          ></canvas>
          <div class="no-events-found" ?hidden=${!input.showNoEventsMessage}>
            <p>${i18nString(UIStrings.noEventsFound)}</p>
          </div>
          <div class="resources-dividers">
            ${dividerPositions.map(position => html `
              <div class="resources-divider" style=${styleMap({ left: `${position}%` })}></div>
            `)}
          </div>
          ${input.counters.map(counter => {
            const colors = COUNTER_COLORS[counter.id];
            const markerPosition = calculateMarkerPosition(counter, input, cssWidth, canvasHeight, dpr);
            return html `
              <div
                class="memory-counter-marker"
                ?hidden=${!markerPosition}
                style=${styleMap({
                backgroundColor: colors.graph,
                left: markerPosition ? `${markerPosition.x}px` : undefined,
                top: markerPosition ? `${markerPosition.y}px` : undefined,
            })}
              ></div>
            `;
        })}
        </div>
        <div id="counter-values-bar">
          ${input.counters.map(counter => html `
            <span
              class="memory-counter-value"
              ?hidden=${!counter.visible}
              style=${styleMap({ color: COUNTER_COLORS[counter.id].graph })}
            >${counter.currentValueText}</span>
          `)}
        </div>
      </div>
    `, target, {
            container: {
                attributes: { id: 'memory-graphs-container' },
            },
        });
        // clang-format on
        const measuredSize = getSize(container);
        if (existingContainer || (measuredSize.width === size.width && measuredSize.height === size.height)) {
            break;
        }
        size = measuredSize;
    }
    if (canvas) {
        const dpr = window.devicePixelRatio;
        drawCountersCanvas(canvas, input, size.width * dpr, size.height * dpr, dpr);
    }
};
class CounterState {
    id;
    counter;
    formatter;
    setting;
    counterName;
    label;
    series = null;
    currentValueText = '';
    hoveredValue = null;
    constructor(id, title, setting, counter, formatter) {
        this.id = id;
        this.counter = counter;
        this.formatter = formatter;
        this.setting = setting;
        this.counterName = title;
        this.label = title;
    }
    reset() {
        this.label = this.counterName;
        this.series = null;
        this.clearCurrentValue();
    }
    updateSeries(windowMin, windowMax) {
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
    updateCurrentValue(time) {
        if (!this.visible() || !this.series) {
            this.clearCurrentValue();
            return;
        }
        const index = this.counter.recordIndexAtTime(time);
        const rawValue = this.counter.values[index];
        this.currentValueText =
            i18nString(UIStrings.counterCurrentValue, { PH1: this.counterName, PH2: this.formatter(rawValue) });
        this.hoveredValue = rawValue;
    }
    clearCurrentValue() {
        this.currentValueText = '';
        this.hoveredValue = null;
    }
    visible() {
        return this.setting.get();
    }
}
export class CountersGraph extends UI.Widget.VBox {
    #view;
    delegate;
    #counterStates = [];
    #countersByName = new Map();
    #parsedTrace = null;
    #events = null;
    #windowMin = 0;
    #windowMax = 0;
    #zeroTime = 0;
    #hoveredTime = null;
    #onTraceBoundsChangeBound = this.#onTraceBoundsChange.bind(this);
    #showNoEventsMessage = false;
    #needsSeriesUpdate = true;
    #defaultNumberFormatter;
    constructor(elementOrDelegate, delegateOrView, view = DEFAULT_VIEW) {
        const isElement = elementOrDelegate instanceof HTMLElement || elementOrDelegate === undefined;
        super(isElement ? elementOrDelegate : undefined);
        this.#view = typeof delegateOrView === 'function' ? delegateOrView : view;
        const delegate = (isElement ? (typeof delegateOrView === 'function' ? undefined : delegateOrView) :
            elementOrDelegate);
        this.#defaultNumberFormatter = new Intl.NumberFormat(i18n.DevToolsLocale.DevToolsLocale.instance().locale);
        this.delegate = delegate;
        this.#createCounter('jsHeapSizeUsed', i18nString(UIStrings.jsHeap), Common.Settings.Settings.instance().resolve(SettingUIRegistration.TimelineSettings.timelineCountersGraphJsHeapSizeUsedSettingDescriptor), i18n.ByteUtilities.bytesToString);
        this.#createCounter('documents', i18nString(UIStrings.documents), Common.Settings.Settings.instance().resolve(SettingUIRegistration.TimelineSettings.timelineCountersGraphDocumentsSettingDescriptor));
        this.#createCounter('nodes', i18nString(UIStrings.nodes), Common.Settings.Settings.instance().resolve(SettingUIRegistration.TimelineSettings.timelineCountersGraphNodesSettingDescriptor));
        this.#createCounter('jsEventListeners', i18nString(UIStrings.listeners), Common.Settings.Settings.instance().resolve(SettingUIRegistration.TimelineSettings.timelineCountersGraphJsEventListenersSettingDescriptor));
        this.#createCounter('gpuMemoryUsedKB', i18nString(UIStrings.gpuMemory), Common.Settings.Settings.instance().resolve(SettingUIRegistration.TimelineSettings.timelineCountersGraphGpuMemoryUsedKbSettingDescriptor), i18n.ByteUtilities.bytesToString);
        TraceBounds.TraceBounds.onChange(this.#onTraceBoundsChangeBound);
    }
    wasShown() {
        super.wasShown();
        this.#needsSeriesUpdate = true;
        this.requestUpdate();
    }
    onResize() {
        this.requestUpdate();
    }
    #onTraceBoundsChange(event) {
        if (event.updateType === 'RESET' || event.updateType === 'VISIBLE_WINDOW') {
            const newWindow = event.state.milli.timelineTraceWindow;
            this.#windowMin = newWindow.min;
            this.#windowMax = newWindow.max;
            this.#needsSeriesUpdate = true;
            this.requestUpdate();
        }
    }
    set model(data) {
        if (this.#parsedTrace === data.parsedTrace && this.#events === data.events) {
            return;
        }
        this.setModel(data.parsedTrace, data.events);
    }
    setModel(parsedTrace, events) {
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
            const { startTime } = Trace.Helpers.Timing.eventTimingsMilliSeconds(event);
            const counterKeys = ['jsHeapSizeUsed', 'documents', 'nodes', 'jsEventListeners'];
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
    #createCounter(id, uiName, setting, formatter) {
        const counter = new Counter();
        this.#countersByName.set(id, counter);
        this.#counterStates.push(new CounterState(id, uiName, setting, counter, formatter ?? this.#defaultNumberFormatter.format));
    }
    performUpdate() {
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
        }
        else {
            for (const counterState of this.#counterStates) {
                counterState.clearCurrentValue();
            }
        }
        const input = {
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
            zeroTime: this.#zeroTime,
            hoveredTime: hoveredTimeInWindow ? this.#hoveredTime : null,
            showNoEventsMessage: this.#showNoEventsMessage,
            onCounterGraphToggle: () => {
                this.requestUpdate();
            },
            onSelectTime: (time) => {
                this.#onSelectTime(time);
            },
            onHoverTime: (time) => {
                this.#onHoverTime(time);
            },
            onHoverEnd: () => {
                this.#onHoverEnd();
            },
        };
        this.#view(input, undefined, this.contentElement);
    }
    #onSelectTime(time) {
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
    #onHoverTime(time) {
        this.#hoveredTime = time;
        this.requestUpdate();
    }
    #onHoverEnd() {
        this.#hoveredTime = null;
        for (const counterState of this.#counterStates) {
            counterState.clearCurrentValue();
        }
        this.requestUpdate();
    }
}
export class Counter {
    times;
    values;
    minimumIndex;
    maximumIndex;
    limitValue;
    constructor() {
        this.times = [];
        this.values = [];
        this.minimumIndex = 0;
        this.maximumIndex = 0;
    }
    appendSample(time, value) {
        if (this.values.length && this.values[this.values.length - 1] === value) {
            return;
        }
        this.times.push(time);
        this.values.push(value);
    }
    reset() {
        this.times = [];
        this.values = [];
    }
    setLimit(value) {
        this.limitValue = value;
    }
    calculateBounds() {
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
        return { min: minValue, max: maxValue };
    }
    calculateVisibleIndexes(minTime, maxTime) {
        // Maximum index of element whose time <= minTime.
        this.minimumIndex = Platform.NumberUtilities.clamp(Platform.ArrayUtilities.upperBound(this.times, minTime, Platform.ArrayUtilities.DEFAULT_COMPARATOR) - 1, 0, this.times.length - 1);
        // Minimum index of element whose time >= maxTime.
        this.maximumIndex = Platform.NumberUtilities.clamp(Platform.ArrayUtilities.lowerBound(this.times, maxTime, Platform.ArrayUtilities.DEFAULT_COMPARATOR), 0, this.times.length - 1);
    }
    recordIndexAtTime(time) {
        return Platform.ArrayUtilities.upperBound(this.times, time, Platform.ArrayUtilities.DEFAULT_COMPARATOR, this.minimumIndex + 1, this.maximumIndex + 1) -
            1;
    }
}
export class Calculator {
    #minimumBoundary = 0;
    #maximumBoundary = 0;
    #workingArea = 0;
    #zeroTime = 0;
    setZeroTime(time) {
        this.#zeroTime = time;
    }
    computePosition(time) {
        return (time - this.#minimumBoundary) / this.boundarySpan() * this.#workingArea;
    }
    setWindow(minimumBoundary, maximumBoundary) {
        this.#minimumBoundary = minimumBoundary;
        this.#maximumBoundary = maximumBoundary;
    }
    setDisplayWidth(clientWidth) {
        this.#workingArea = clientWidth;
    }
    formatValue(value, precision) {
        return i18n.TimeUtilities.preciseMillisToString(value - this.zeroTime(), precision);
    }
    maximumBoundary() {
        return this.#maximumBoundary;
    }
    minimumBoundary() {
        return this.#minimumBoundary;
    }
    zeroTime() {
        return this.#zeroTime;
    }
    boundarySpan() {
        return this.#maximumBoundary - this.#minimumBoundary;
    }
}
//# sourceMappingURL=CountersGraph.js.map
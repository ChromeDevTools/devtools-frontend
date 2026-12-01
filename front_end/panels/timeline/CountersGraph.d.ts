import '../../ui/legacy/legacy.js';
import * as Common from '../../core/common/common.js';
import * as Trace from '../../models/trace/trace.js';
import * as UI from '../../ui/legacy/legacy.js';
import type { TimelineModeViewDelegate } from './TimelinePanel.js';
export interface CountersModel {
    parsedTrace: Trace.TraceModel.ParsedTrace | null;
    events: Trace.Types.Events.Event[] | null;
}
export type CounterId = 'jsHeapSizeUsed' | 'documents' | 'nodes' | 'jsEventListeners' | 'gpuMemoryUsedKB';
export interface CounterSeries {
    times: readonly number[];
    values: readonly number[];
    minimumIndex: number;
    maximumIndex: number;
    minValue: number;
    maxValue: number;
    limitValue?: number;
}
export interface CounterViewData {
    id: CounterId;
    label: Common.UIString.LocalizedString;
    setting: Common.Settings.Setting<boolean>;
    visible: boolean;
    currentValueText: string;
    hoveredValue: number | null;
    series: CounterSeries | null;
}
export interface ViewInput {
    counters: CounterViewData[];
    windowMin: number;
    windowMax: number;
    zeroTime: number;
    hoveredTime: number | null;
    showNoEventsMessage: boolean;
    onCounterGraphToggle: () => void;
    onSelectTime: (time: number) => void;
    onHoverTime: (time: number) => void;
    onHoverEnd: () => void;
}
export type View = (input: ViewInput, output: undefined, target: HTMLElement) => void;
export declare const DEFAULT_VIEW: View;
export declare class CountersGraph extends UI.Widget.VBox {
    #private;
    delegate?: TimelineModeViewDelegate;
    constructor(element?: HTMLElement, delegate?: TimelineModeViewDelegate, view?: View);
    constructor(delegate: TimelineModeViewDelegate, view?: View);
    constructor(element?: HTMLElement, view?: View);
    wasShown(): void;
    onResize(): void;
    set model(data: CountersModel);
    setModel(parsedTrace: Trace.TraceModel.ParsedTrace | null, events: Trace.Types.Events.Event[] | null): void;
    performUpdate(): void;
}
export declare class Counter {
    times: number[];
    values: number[];
    minimumIndex: number;
    maximumIndex: number;
    limitValue?: number;
    constructor();
    appendSample(time: number, value: number): void;
    reset(): void;
    setLimit(value: number): void;
    calculateBounds(): {
        min: number;
        max: number;
    };
    calculateVisibleIndexes(minTime: number, maxTime: number): void;
    recordIndexAtTime(time: number): number;
}
export declare class Calculator {
    #private;
    setZeroTime(time: number): void;
    computePosition(time: number): number;
    setWindow(minimumBoundary: number, maximumBoundary: number): void;
    setDisplayWidth(clientWidth: number): void;
    formatValue(value: number, precision?: number): string;
    maximumBoundary(): number;
    minimumBoundary(): number;
    zeroTime(): number;
    boundarySpan(): number;
}

import * as UI from '../../legacy.js';
export interface ChartViewportDelegate {
    windowChanged(startTime: number, endTime: number, animate: boolean): void;
    updateRangeSelection(startTime: number, endTime: number): void;
    setSize(width: number, height: number): void;
    update(): void;
}
export interface Config {
    /**
     * Configures if the Chart should show a vertical line at the position of the
     * mouse cursor when the user holds the `Shift` key.
     * The reason this is configurable is because within the Performance Panel
     * we use our own overlays system for UI like this, so we do not need the
     * ChartViewport to manage it.
     */
    enableCursorElement: boolean;
}
export interface MouseMoveInput {
    offsetX: number;
    shiftKey: boolean;
    metaKey: boolean;
}
export interface ViewInput {
    alwaysShowVerticalScroll: boolean;
    verticalScrollVisible: boolean;
    contentHeight: number;
    cursorVisible: boolean;
    cursorPosition: number | null;
    onMouseMove: (move: MouseMoveInput) => void;
    onMouseOut: () => void;
    onScroll: (scrollTop: number) => void;
}
export interface ViewOutput {
    viewportElement?: HTMLElement;
    getScrollTop?: () => number;
    setScrollTop?: (scrollTop: number) => void;
    verticalScrollLeft?: () => number;
    scrollPositionElements?: () => Element[];
}
export type View = (input: ViewInput, output: ViewOutput, target: HTMLElement) => void;
export declare const DEFAULT_VIEW: View;
export declare class ChartViewport extends UI.Widget.VBox {
    #private;
    readonly delegate: ChartViewportDelegate;
    private rangeSelectionEnabled;
    private totalHeight;
    offsetHeight: number;
    private scrollTop;
    private rangeSelectionStart;
    private rangeSelectionEnd;
    private dragStartPointX;
    private dragStartPointY;
    private dragStartScrollTop;
    private visibleLeftTime;
    private visibleRightTime;
    offsetWidth: number;
    private targetLeftTime;
    private targetRightTime;
    private selectionOffsetShiftX;
    private selectionStartX;
    private lastMouseOffsetX?;
    private minimumBoundary;
    private totalTime;
    private isUpdateScheduled?;
    constructor(element: HTMLElement | undefined, delegate: ChartViewportDelegate, config: Config, view?: View);
    constructor(delegate: ChartViewportDelegate, config: Config, view?: View);
    /**
     * The canvas host of the chart. Callers add their own content (such as the
     * FlameChart canvas) to it.
     */
    get viewportElement(): HTMLElement;
    performUpdate(): void;
    alwaysShowVerticalScroll(): void;
    disableRangeSelection(): void;
    isDragging(): boolean;
    elementsToRestoreScrollPositionsFor(): Element[];
    verticalScrollBarVisible(): boolean;
    private updateScrollBar;
    onResize(): void;
    reset(): void;
    updateContentElementSize(): void;
    setContentHeight(totalHeight: number): void;
    /**
     * @param centered If true, scrolls offset to where it is centered on the chart,
     * based on current the this.offsetHeight value.
     */
    setScrollOffset(offset: number, height?: number, centered?: boolean): void;
    scrollOffset(): number;
    chartHeight(): number;
    setBoundaries(zeroTime: number, totalTime: number): void;
    /**
     * The mouse wheel can results in flamechart zoom, scroll and pan actions, depending on the scroll deltas and the selected navigation:
     *
     * Classic navigation:
     * 1. Mouse Wheel --> Zoom
     * 2. Mouse Wheel + Shift --> Scroll
     * 3. Trackpad: Mouse Wheel AND horizontal scroll (deltaX > deltaY): --> Pan left/right
     *
     * Modern navigation:
     * 1. Mouse Wheel -> Scroll
     * 2. Mouse Wheel + Shift -> Pan left/right
     * 3. Mouse Wheel + Ctrl/Cmd -> Zoom
     * 4. Trackpad: Mouse Wheel AND horizontal scroll (deltaX > deltaY): --> Zoom
     */
    private onMouseWheel;
    private startDragging;
    private dragging;
    private endDragging;
    private startRangeSelection;
    private endRangeSelection;
    hideRangeSelection(): void;
    /**
     * @param startTime the start time of the selection in MilliSeconds
     * @param endTime the end time of the selection in MilliSeconds
     * TODO(crbug.com/346312365): update the type definitions in ChartViewport.ts
     */
    setRangeSelection(startTime: number, endTime: number): void;
    onClick(event: MouseEvent): void;
    private rangeSelectionDragging;
    pixelToTime(x: number): number;
    pixelToTimeOffset(x: number): number;
    timeToPosition(time: number): number;
    timeToPixel(): number;
    private onChartKeyDown;
    private onChartKeyUp;
    private handleZoomPanScrollKeys;
    private handleZoomGesture;
    private handleHorizontalPanGesture;
    private requestWindowTimes;
    scheduleUpdate(): void;
    update(): void;
    willHide(): void;
    /**
     * Updates the visible window to `[startTime, endTime]`.
     *
     * ### Why in-place retargeting is needed
     * In Chromium's `BeginMainThreadFrame` pipeline, aligned `wheel` input events are
     * dispatched at the start of the frame (`HandleInputEvent`), immediately before
     * `requestAnimationFrame` callbacks (`FireAnimationFrame`) execute in that same frame.
     *
     * Canceling the active `requestAnimationFrame` and starting a new animation anchored
     * at `performance.now()` on every `wheel` event starves itself:
     * 1. `wheel` runs during `HandleInputEvent` and records `start = performance.now()`.
     * 2. Moments later in the same `BeginMainThreadFrame`, `FireAnimationFrame` runs and
     *    passes the frame's vsync clock (`rafClockMs <= start`), so
     *    `(rafClockMs - start) / duration` clamps to `0` and the visible window does not move.
     * 3. On the next vsync, the next `wheel` event cancels the second frame before it can
     *    run and starts over from `completionRatio = 0`, freezing the viewport until scrolling stops.
     *
     * Instead, if an animation is already in flight (`this.#animState !== null`), we preserve
     * the scheduled frame, update `fromLeft`/`fromRight` to the current visible bounds, and
     * backdate `startClockMs` by one clamped frame delta (`[8ms, 32ms]`, or `16ms` on the
     * initial frame) on the next tick so `completionRatio` advances smoothly on every vsync.
     */
    setWindowTimes(startTime: number, endTime: number, animate?: boolean): void;
    windowLeftTime(): number;
    windowRightTime(): number;
}

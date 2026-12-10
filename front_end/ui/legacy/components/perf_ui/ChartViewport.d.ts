import * as UI from '../../legacy.js';
export interface ChartViewportDelegate {
    windowChanged(startTime: number, endTime: number, animate: boolean): void;
    updateRangeSelection(startTime: number, endTime: number): void;
    setSize(width: number, height: number): void;
    update(): void;
    /**
     * Called when the user starts panning the chart, so that the delegate can
     * clear any hover cursor it set on the slotted content.
     */
    viewportDragStarted?(): void;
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
/**
 * The parts of a `wheel` event over the viewport that the presenter needs.
 */
export interface WheelInput {
    deltaX: number;
    deltaY: number;
    shiftKey: boolean;
    /**
     * True if the platform's Ctrl equivalent (Cmd on Mac) is pressed.
     */
    ctrlOrCmd: boolean;
}
/**
 * The parts of a `keydown` event in the viewport that the presenter needs.
 */
export interface KeyInput {
    code: string;
    shiftKey: boolean;
    /**
     * True if any of Ctrl, Shift, Alt or Meta is pressed.
     */
    hasModifier: boolean;
}
export interface ViewInput {
    alwaysShowVerticalScroll: boolean;
    verticalScrollVisible: boolean;
    contentHeight: number;
    cursorVisible: boolean;
    cursorPosition: number | null;
    onMouseMove: (move: MouseMoveInput) => void;
    onMouseOut: () => void;
    onWheel: (wheel: WheelInput) => void;
    /**
     * Returns `true` if the key was handled, in which case the view consumes the
     * event.
     */
    onKeyDown: (key: KeyInput) => boolean;
    onKeyUp: (shiftKey: boolean) => void;
    onScroll: (scrollTop: number) => void;
    onPanStart: () => void;
    onPan: (deltaX: number, totalDeltaY: number) => void;
    onPanEnd: () => void;
    /**
     * Returns `false` to decline range selection (for example when it is
     * disabled).
     */
    onRangeSelectionStart: () => boolean;
    onRangeSelectionChange: (startX: number, endX: number) => void;
    onRangeSelectionEnd: () => void;
    /**
     * The scroll position of the vertical scrollbar.
     */
    scrollTop: number;
    /**
     * Reports the vertical scrollbar's scroll position and left offset after
     * every render.
     */
    onScrollbarLayout: (layout: ScrollbarLayout) => void;
}
export interface ScrollbarLayout {
    scrollTop: number;
    left: number;
}
export type View = (input: ViewInput, output: undefined, target: HTMLElement | ShadowRoot) => void;
export declare const DEFAULT_VIEW: View;
/**
 * A scrollable, zoomable time-based viewport. Content such as the FlameChart
 * canvas is added as children of `element`, which are slotted into the
 * viewport.
 */
export declare class ChartViewport extends UI.Widget.VBox<ShadowRoot> {
    #private;
    readonly delegate: ChartViewportDelegate;
    private rangeSelectionEnabled;
    private totalHeight;
    offsetHeight: number;
    private scrollTop;
    private rangeSelectionStart;
    private rangeSelectionEnd;
    private dragStartScrollTop;
    private visibleLeftTime;
    private visibleRightTime;
    offsetWidth: number;
    private targetLeftTime;
    private targetRightTime;
    private lastMouseOffsetX?;
    private minimumBoundary;
    private totalTime;
    private isUpdateScheduled?;
    constructor(element: HTMLElement | undefined, delegate: ChartViewportDelegate, config: Config, view?: View);
    constructor(delegate: ChartViewportDelegate, config: Config, view?: View);
    performUpdate(): void;
    alwaysShowVerticalScroll(): void;
    disableRangeSelection(): void;
    isDragging(): boolean;
    wasShown(): void;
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
    hideRangeSelection(): void;
    /**
     * @param startTime the start time of the selection in MilliSeconds
     * @param endTime the end time of the selection in MilliSeconds
     * TODO(crbug.com/346312365): update the type definitions in ChartViewport.ts
     */
    setRangeSelection(startTime: number, endTime: number): void;
    onClick(event: MouseEvent): void;
    pixelToTime(x: number): number;
    pixelToTimeOffset(x: number): number;
    timeToPosition(time: number): number;
    timeToPixel(): number;
    /**
     * @returns `true` if the key was handled.
     */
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

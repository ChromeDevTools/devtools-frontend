// Copyright 2016 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as Common from '../../../../core/common/common.js';
import * as Platform from '../../../../core/platform/platform.js';
import {Directives, html, render} from '../../../lit/lit.js';
import * as SettingsUI from '../../../settings/settings.js';
import * as UI from '../../legacy.js';

import chartViewPortStyles from './chartViewport.css.js';
import {MinimalTimeWindowMs} from './FlameChart.js';

const {classMap, ref, styleMap} = Directives;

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
  cursorPosition: number|null;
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

export type View = (input: ViewInput, output: undefined, target: HTMLElement|ShadowRoot) => void;

export const DEFAULT_VIEW: View = (input, _output, target) => {
  const onMouseMove = (event: MouseEvent): void => {
    input.onMouseMove({offsetX: event.offsetX, shiftKey: event.shiftKey, metaKey: event.metaKey});
  };
  const onWheel = (event: WheelEvent): void => {
    input.onWheel({
      deltaX: event.deltaX,
      deltaY: event.deltaY,
      shiftKey: event.shiftKey,
      ctrlOrCmd: UI.KeyboardShortcut.KeyboardShortcut.eventHasCtrlEquivalentKey(event),
    });
    // Block swipe gesture.
    event.consume(true);
  };
  const onKeyDown = (event: KeyboardEvent): void => {
    const handled = input.onKeyDown({
      code: event.code,
      shiftKey: event.shiftKey,
      hasModifier: UI.KeyboardShortcut.KeyboardShortcut.hasAtLeastOneModifier(event),
    });
    if (handled) {
      event.consume(true);
    }
  };
  const onKeyUp = (event: KeyboardEvent): void => {
    input.onKeyUp(event.shiftKey);
  };
  const onScroll = (event: Event): void => {
    if (event.currentTarget instanceof HTMLElement) {
      input.onScroll(event.currentTarget.scrollTop);
    }
  };
  const onPointerDown = (event: PointerEvent): void => {
    const viewport = event.currentTarget;
    if (!(viewport instanceof HTMLElement)) {
      return;
    }
    if (event.shiftKey) {
      let selectionOffsetShiftX = 0;
      let selectionStartX = 0;
      UI.UIUtils.elementDragStart(
          viewport,
          (startEvent: MouseEvent) => {
            if (!input.onRangeSelectionStart()) {
              return false;
            }
            selectionOffsetShiftX = startEvent.offsetX - startEvent.pageX;
            selectionStartX = startEvent.offsetX;
            return true;
          },
          (dragEvent: MouseEvent) => {
            input.onRangeSelectionChange(selectionStartX, dragEvent.pageX + selectionOffsetShiftX);
          },
          () => input.onRangeSelectionEnd(),
          'text',
          event,
      );
      return;
    }
    let dragStartPointX = 0;
    let dragStartPointY = 0;
    UI.UIUtils.elementDragStart(
        viewport,
        (startEvent: MouseEvent) => {
          dragStartPointX = startEvent.pageX;
          dragStartPointY = startEvent.pageY;
          input.onPanStart();
          return true;
        },
        (dragEvent: MouseEvent) => {
          const deltaX = dragStartPointX - dragEvent.pageX;
          dragStartPointX = dragEvent.pageX;
          const totalDeltaY = dragStartPointY - dragEvent.pageY;
          input.onPan(deltaX, totalDeltaY);
        },
        () => input.onPanEnd(),
        '-webkit-grabbing',
        event,
    );
  };
  // clang-format off
  render(html`
    <style>${chartViewPortStyles}</style>
    <div
      class="fill"
      @mousemove=${onMouseMove}
      @mouseout=${input.onMouseOut}
      @wheel=${onWheel}
      @keydown=${onKeyDown}
      @keyup=${onKeyUp}
      @pointerdown=${onPointerDown}
      style=${styleMap({
        // Lets slotted content (e.g. the FlameChart edit button) keep clear of the scrollbar.
        '--chart-viewport-scrollbar-gutter': input.verticalScrollVisible ? 'var(--sys-size-8)' : '0px',
      })}>
      <slot></slot>
    </div>
    <div
      class=${classMap({
        'chart-viewport-v-scroll': true,
        'always-show-scrollbar': input.alwaysShowVerticalScroll,
      })}
      ?hidden=${!input.verticalScrollVisible}
      @scroll=${onScroll}
      @pointerdown=${(event: PointerEvent) => event.stopPropagation()}>
      <div
        style=${styleMap({height: `${input.contentHeight}px`})}
        ${ref(content => {
          // The ref is on the content so that it runs after the content height is updated.
          const scrollElement = content?.parentElement;
          // Without a layout box (e.g. inside a `display: none` widget), scrollTop reads 0.
          if (!input.verticalScrollVisible || !scrollElement?.isConnected || !scrollElement.offsetParent) {
            return;
          }
          if (scrollElement.scrollTop !== input.scrollTop) {
            scrollElement.scrollTop = input.scrollTop;
          }
          input.onScrollbarLayout({scrollTop: scrollElement.scrollTop, left: scrollElement.offsetLeft});
        })}></div>
    </div>
    <div
      class="chart-cursor-element"
      ?hidden=${!input.cursorVisible}
      style=${styleMap({left: input.cursorPosition === null ? undefined : `${input.cursorPosition}px`})}></div>
  `, target);
  // clang-format on
};

/**
 * A scrollable, zoomable time-based viewport. Content such as the FlameChart
 * canvas is added as children of `element`, which are slotted into the
 * viewport.
 */
export class ChartViewport extends UI.Widget.VBox<ShadowRoot> {
  readonly delegate: ChartViewportDelegate;
  #alwaysShowVerticalScroll: boolean;
  #verticalScrollVisible = true;
  #cursorVisible = false;
  #cursorPosition: number|null = null;
  private rangeSelectionEnabled: boolean;
  #isDragging!: boolean;
  private totalHeight = 0;
  offsetHeight!: number;
  private scrollTop = 0;
  private rangeSelectionStart: number|null;
  private rangeSelectionEnd: number|null;
  private dragStartScrollTop!: number;
  private visibleLeftTime!: number;
  private visibleRightTime!: number;
  offsetWidth!: number;
  private targetLeftTime!: number;
  private targetRightTime!: number;
  private lastMouseOffsetX?: number;
  private minimumBoundary!: number;
  private totalTime!: number;
  private isUpdateScheduled?: boolean;
  #updateRafId: number|null = null;
  /**
   * Tracks an in-flight `setWindowTimes` `requestAnimationFrame` loop so high-frequency
   * events (such as trackpad `wheel` zooming and panning) can retarget the animation in
   * place without canceling the pending frame.
   */
  #animState: {
    rafId: number,
    fromLeft: number,
    fromRight: number,
    startClockMs: DOMHighResTimeStamp,
    lastRafClockMs: DOMHighResTimeStamp|null,
    needsRetarget: boolean,
  }|null = null;

  #config: Config;
  #view: View;
  #requestedScrollTop = 0;
  #scrollbarLeft = 0;

  constructor(element: HTMLElement|undefined, delegate: ChartViewportDelegate, config: Config, view?: View);
  constructor(delegate: ChartViewportDelegate, config: Config, view?: View);
  constructor(
      elementOrDelegate: HTMLElement|undefined|ChartViewportDelegate,
      delegateOrConfig: ChartViewportDelegate|Config,
      configOrView?: Config|View,
      view: View = DEFAULT_VIEW,
  ) {
    const isElement = elementOrDelegate instanceof HTMLElement || elementOrDelegate === undefined;
    super(isElement ? elementOrDelegate : undefined, {useShadowDom: 'pure'});
    const delegate = (isElement ? delegateOrConfig : elementOrDelegate) as ChartViewportDelegate;
    const config = (isElement ? configOrView : delegateOrConfig) as Config;
    this.#config = config;
    this.#view = (isElement ? view : configOrView as View) ?? DEFAULT_VIEW;

    this.delegate = delegate;
    this.#alwaysShowVerticalScroll = false;
    this.rangeSelectionEnabled = true;

    // Render synchronously: `reset()` below measures the scrollbar.
    this.#renderNow();

    this.reset();
    this.rangeSelectionStart = null;
    this.rangeSelectionEnd = null;
  }

  override performUpdate(): void {
    const input: ViewInput = {
      alwaysShowVerticalScroll: this.#alwaysShowVerticalScroll,
      verticalScrollVisible: this.#verticalScrollVisible,
      contentHeight: this.totalHeight,
      cursorVisible: this.#cursorVisible,
      cursorPosition: this.#cursorPosition,
      onMouseMove: this.#onMouseMove.bind(this),
      onMouseOut: this.#onMouseOut.bind(this),
      onWheel: this.#onMouseWheel.bind(this),
      onKeyDown: this.#onChartKeyDown.bind(this),
      onKeyUp: this.#onChartKeyUp.bind(this),
      onScroll: this.#onScroll.bind(this),
      onPanStart: this.#onPanStart.bind(this),
      onPan: this.#onPan.bind(this),
      onPanEnd: this.#onPanEnd.bind(this),
      onRangeSelectionStart: this.#onRangeSelectionStart.bind(this),
      onRangeSelectionChange: this.#onRangeSelectionChange.bind(this),
      onRangeSelectionEnd: this.#onRangeSelectionEnd.bind(this),
      scrollTop: this.#requestedScrollTop,
      onScrollbarLayout: this.#onScrollbarLayout.bind(this),
    };
    this.#view(input, undefined, this.contentElement);
  }

  #onScrollbarLayout({scrollTop, left}: ScrollbarLayout): void {
    this.scrollTop = scrollTop;
    this.#requestedScrollTop = scrollTop;
    this.#scrollbarLeft = left;
  }

  /**
   * Renders synchronously. This is used instead of `requestUpdate()` when the
   * caller reads the layout right after the change, such as the scrollbar
   * position in `updateContentElementSize()`.
   */
  #renderNow(): void {
    this.performUpdate();
  }

  #getScrollTop(): number {
    return this.#requestedScrollTop;
  }

  #setScrollTop(scrollTop: number): void {
    const nextScrollTop = Math.max(0, scrollTop);
    if (nextScrollTop === this.#requestedScrollTop) {
      return;
    }
    this.#requestedScrollTop = nextScrollTop;
    this.requestUpdate();
  }

  alwaysShowVerticalScroll(): void {
    if (this.#alwaysShowVerticalScroll) {
      return;
    }
    this.#alwaysShowVerticalScroll = true;
    this.updateScrollBar();
    this.requestUpdate();
  }

  disableRangeSelection(): void {
    this.rangeSelectionEnabled = false;
    this.rangeSelectionStart = null;
    this.rangeSelectionEnd = null;
  }

  isDragging(): boolean {
    return this.#isDragging;
  }

  override wasShown(): void {
    super.wasShown();
    // Reattaching resets the position of the scrollbar, so apply it again.
    this.requestUpdate();
  }

  verticalScrollBarVisible(): boolean {
    return this.#verticalScrollVisible;
  }

  private updateScrollBar(): void {
    const showScroll = this.#alwaysShowVerticalScroll || this.totalHeight > this.offsetHeight;
    if (this.#verticalScrollVisible === showScroll) {
      return;
    }
    this.#verticalScrollVisible = showScroll;
    if (!showScroll) {
      this.#scrollbarLeft = 0;
    }
    this.#renderNow();
    this.updateContentElementSize();
  }

  override onResize(): void {
    // Render so that the view reports the scrollbar position for the new size.
    this.#renderNow();
    this.updateScrollBar();
    this.updateContentElementSize();
    this.scheduleUpdate();
  }

  reset(): void {
    this.#setScrollTop(0);
    this.scrollTop = 0;
    this.rangeSelectionStart = null;
    this.rangeSelectionEnd = null;
    this.#isDragging = false;
    this.dragStartScrollTop = 0;
    this.visibleLeftTime = 0;
    this.visibleRightTime = 0;
    this.offsetWidth = 0;
    this.offsetHeight = 0;
    this.totalHeight = 0;
    this.targetLeftTime = 0;
    this.targetRightTime = 0;
    this.#cancelScheduledUpdate();
    this.#scrollbarLeft = 0;
    this.updateContentElementSize();
  }

  updateContentElementSize(): void {
    const elementWidth = this.element.offsetWidth;
    let offsetWidth = elementWidth ? this.#scrollbarLeft : 0;
    if (!offsetWidth) {
      offsetWidth = elementWidth;
    }
    this.offsetWidth = offsetWidth;
    this.offsetHeight = this.element.offsetHeight;
    this.delegate.setSize(this.offsetWidth, this.offsetHeight);
  }

  setContentHeight(totalHeight: number): void {
    this.totalHeight = totalHeight;
    this.#renderNow();
    this.updateScrollBar();
    this.updateContentElementSize();
    if (this.scrollTop + this.offsetHeight <= totalHeight) {
      return;
    }
    this.scrollTop = Math.max(0, totalHeight - this.offsetHeight);
    this.#setScrollTop(this.scrollTop);
  }

  /**
   * @param centered If true, scrolls offset to where it is centered on the chart,
   * based on current the this.offsetHeight value.
   */
  setScrollOffset(offset: number, height?: number, centered?: boolean): void {
    height = height || 0;
    if (centered) {
      // Half of the height for padding.
      const halfPadding = Math.floor(this.offsetHeight / 2);

      if (this.#getScrollTop() > offset) {
        // Need to scroll up, include height.
        this.#setScrollTop(offset - (height + halfPadding));
      }
    } else if (this.#getScrollTop() > offset) {
      this.#setScrollTop(offset);
    }

    if (this.#getScrollTop() < offset - this.offsetHeight + height) {
      this.#setScrollTop(offset - this.offsetHeight + height);
    }
  }

  scrollOffset(): number {
    // Return the cached value, rather than the live value (which typically incurs a forced reflow)
    // In practice, this is true whenever scrollOffset() is called:  `this.scrollTop === this.#getScrollTop()`
    return this.scrollTop;
  }

  chartHeight(): number {
    return this.offsetHeight;
  }

  setBoundaries(zeroTime: number, totalTime: number): void {
    this.minimumBoundary = zeroTime;
    this.totalTime = totalTime;
  }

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
  #onMouseWheel(wheel: WheelInput): void {
    const navigation = Common.Settings.Settings.instance()
                           .resolve(SettingsUI.TimelineSettings.flamechartSelectedNavigationSettingDescriptor)
                           .get();
    // Delta for navigation left, right, up and down.
    // Calculated from horizontal or vertical scroll delta, depending on which one exists.
    const panDelta = (wheel.deltaY || wheel.deltaX) / 53 * this.offsetHeight / 8;
    const zoomDelta = Math.pow(1.2, (wheel.deltaY || wheel.deltaX) * 1 / 53) - 1;

    if (navigation === 'classic') {
      if (wheel.shiftKey) {  // Scroll
        this.#setScrollTop(this.#getScrollTop() + panDelta);
      } else if (Math.abs(wheel.deltaX) > Math.abs(wheel.deltaY)) {  // Pan left/right on trackpad horizontal scroll
        // Horizontal scroll on the trackpad feels smoother when only deltaX is taken into account
        this.handleHorizontalPanGesture(wheel.deltaX, /* animate */ true);
      } else {  // Zoom
        this.handleZoomGesture(zoomDelta);
      }
    } else if (navigation === 'modern') {
      if (wheel.shiftKey) {  // Pan left/right
        this.handleHorizontalPanGesture(panDelta, /* animate */ true);
      } else if (Math.abs(wheel.deltaX) > Math.abs(wheel.deltaY)) {  // Pan left/right on trackpad horizontal scroll
        // Horizontal scroll on the trackpad feels smoother when only deltaX is taken into account
        this.handleHorizontalPanGesture(wheel.deltaX, /* animate */ true);
      } else if (wheel.ctrlOrCmd) {  // Zoom
        this.handleZoomGesture(zoomDelta);
      } else {  // Scroll
        this.#setScrollTop(this.#getScrollTop() + panDelta);
      }
    }
  }

  #onPanStart(): void {
    this.#isDragging = true;
    this.dragStartScrollTop = this.#getScrollTop();
    this.delegate.viewportDragStarted?.();
  }

  #onPan(deltaX: number, totalDeltaY: number): void {
    this.handleHorizontalPanGesture(deltaX);
    this.#setScrollTop(this.dragStartScrollTop + totalDeltaY);
  }

  #onPanEnd(): void {
    this.#isDragging = false;
  }

  #onRangeSelectionStart(): boolean {
    if (!this.rangeSelectionEnabled) {
      return false;
    }
    this.#isDragging = true;
    return true;
  }

  #onRangeSelectionEnd(): void {
    this.#isDragging = false;
  }

  hideRangeSelection(): void {
    this.rangeSelectionStart = null;
    this.rangeSelectionEnd = null;
  }

  /**
   * @param startTime the start time of the selection in MilliSeconds
   * @param endTime the end time of the selection in MilliSeconds
   * TODO(crbug.com/346312365): update the type definitions in ChartViewport.ts
   */
  setRangeSelection(startTime: number, endTime: number): void {
    if (!this.rangeSelectionEnabled) {
      return;
    }
    this.rangeSelectionStart = Math.min(startTime, endTime);
    this.rangeSelectionEnd = Math.max(startTime, endTime);
    this.delegate.updateRangeSelection(this.rangeSelectionStart, this.rangeSelectionEnd);
  }

  onClick(event: MouseEvent): void {
    const mouseEvent = event;
    const time = this.pixelToTime(mouseEvent.offsetX);
    if (this.rangeSelectionStart !== null && this.rangeSelectionEnd !== null && time >= this.rangeSelectionStart &&
        time <= this.rangeSelectionEnd) {
      return;
    }
    this.hideRangeSelection();
  }

  #onRangeSelectionChange(startX: number, endX: number): void {
    const clampedEndX = Platform.NumberUtilities.clamp(endX, 0, this.offsetWidth);
    this.setRangeSelection(this.pixelToTime(startX), this.pixelToTime(clampedEndX));
  }

  #onScroll(scrollTop: number): void {
    this.scrollTop = scrollTop;
    this.#requestedScrollTop = scrollTop;
    this.scheduleUpdate();
  }

  #onMouseOut(): void {
    this.lastMouseOffsetX = -1;
    this.#showCursor(false);
  }

  #onMouseMove({offsetX, shiftKey, metaKey}: MouseMoveInput): void {
    this.lastMouseOffsetX = offsetX;
    const shouldShowCursor = this.#config.enableCursorElement && shiftKey && !metaKey;
    this.#showCursor(shouldShowCursor, shouldShowCursor ? offsetX : this.#cursorPosition);
  }

  pixelToTime(x: number): number {
    return this.pixelToTimeOffset(x) + this.visibleLeftTime;
  }

  pixelToTimeOffset(x: number): number {
    return x * (this.visibleRightTime - this.visibleLeftTime) / this.offsetWidth;
  }

  timeToPosition(time: number): number {
    return Math.floor(
        (time - this.visibleLeftTime) / (this.visibleRightTime - this.visibleLeftTime) * this.offsetWidth);
  }

  timeToPixel(): number {
    return this.offsetWidth / (this.visibleRightTime - this.visibleLeftTime);
  }

  #showCursor(visible: boolean, position = this.#cursorPosition): void {
    const cursorVisible = this.#config.enableCursorElement && visible && !this.#isDragging;
    if (this.#cursorVisible === cursorVisible && this.#cursorPosition === position) {
      return;
    }
    this.#cursorVisible = cursorVisible;
    this.#cursorPosition = position;
    this.requestUpdate();
  }

  #onChartKeyDown(key: KeyInput): boolean {
    const position = this.lastMouseOffsetX !== undefined && this.lastMouseOffsetX >= 0 ? this.lastMouseOffsetX :
                                                                                         this.#cursorPosition;
    this.#showCursor(key.shiftKey, position);
    return this.handleZoomPanScrollKeys(key);
  }

  #onChartKeyUp(shiftKey: boolean): void {
    this.#showCursor(shiftKey);
  }

  /**
   * @returns `true` if the key was handled.
   */
  private handleZoomPanScrollKeys(key: KeyInput): boolean {
    // Do not zoom, pan or scroll if the key combination has any modifiers other than shift key
    if (key.hasModifier && !key.shiftKey) {
      return false;
    }
    const zoomFactor = key.shiftKey ? 0.8 : 0.3;
    const panOffset = 160;
    const scrollOffset = 50;
    switch (key.code) {
      case 'KeyA':
        this.handleHorizontalPanGesture(-panOffset, /* animate */ true);
        break;
      case 'KeyD':
        this.handleHorizontalPanGesture(panOffset, /* animate */ true);
        break;
      case 'Equal':  // '+' key for zoom in
      case 'KeyW':
        this.handleZoomGesture(-zoomFactor);
        break;
      case 'Minus':  // '-' key for zoom out
      case 'KeyS':
        this.handleZoomGesture(zoomFactor);
        break;
      case 'ArrowUp':
        if (key.shiftKey) {
          this.#setScrollTop(this.#getScrollTop() - scrollOffset);
        }
        break;
      case 'ArrowDown':
        if (key.shiftKey) {
          this.#setScrollTop(this.#getScrollTop() + scrollOffset);
        }
        break;
      case 'ArrowLeft':
        if (key.shiftKey) {
          this.handleHorizontalPanGesture(-panOffset, /* animate */ true);
        }
        break;
      case 'ArrowRight':
        if (key.shiftKey) {
          this.handleHorizontalPanGesture(panOffset, /* animate */ true);
        }
        break;
      default:
        return false;
    }
    return true;
  }

  private handleZoomGesture(zoom: number): void {
    const bounds = {left: this.targetLeftTime, right: this.targetRightTime};
    // If the user has not moved their mouse over the panel (unlikely but
    // possible!), the offsetX will be undefined. In that case, let's just use
    // the minimum time / pixel 0 as their mouse point.
    const cursorTime = this.pixelToTime(this.lastMouseOffsetX || 0);
    bounds.left += (bounds.left - cursorTime) * zoom;
    bounds.right += (bounds.right - cursorTime) * zoom;
    this.requestWindowTimes(bounds, /* animate */ true);
  }

  private handleHorizontalPanGesture(offset: number, animate?: boolean): void {
    const bounds = {left: this.targetLeftTime, right: this.targetRightTime};
    const timeOffset = Platform.NumberUtilities.clamp(
        this.pixelToTimeOffset(offset), this.minimumBoundary - bounds.left,
        this.totalTime + this.minimumBoundary - bounds.right);
    bounds.left += timeOffset;
    bounds.right += timeOffset;
    this.requestWindowTimes(bounds, Boolean(animate));
  }

  private requestWindowTimes(
      bounds: {
        left: number,
        right: number,
      },
      animate: boolean): void {
    const maxBound = this.minimumBoundary + this.totalTime;
    if (bounds.left < this.minimumBoundary) {
      bounds.right = Math.min(bounds.right + this.minimumBoundary - bounds.left, maxBound);
      bounds.left = this.minimumBoundary;
    } else if (bounds.right > maxBound) {
      bounds.left = Math.max(bounds.left - bounds.right + maxBound, this.minimumBoundary);
      bounds.right = maxBound;
    }
    if (bounds.right - bounds.left < MinimalTimeWindowMs) {
      return;
    }
    this.delegate.windowChanged(bounds.left, bounds.right, animate);
  }

  scheduleUpdate(): void {
    if (this.#animState !== null || this.isUpdateScheduled) {
      return;
    }
    this.isUpdateScheduled = true;
    this.#updateRafId = this.element.window().requestAnimationFrame(() => {
      this.#updateRafId = null;
      this.isUpdateScheduled = false;
      this.update();
    });
  }

  #cancelScheduledUpdate(): void {
    if (this.#updateRafId !== null) {
      this.element.window().cancelAnimationFrame(this.#updateRafId);
      this.#updateRafId = null;
    }
    this.isUpdateScheduled = false;
  }

  update(): void {
    this.delegate.update();
  }

  #cancelWindowTimesAnimation(): void {
    if (this.#animState !== null) {
      this.element.window().cancelAnimationFrame(this.#animState.rafId);
      this.#animState = null;
    }
  }

  override willHide(): void {
    super.willHide();
    this.#cancelScheduledUpdate();
    this.#scrollbarLeft = 0;
    // Stop animations when the view is hidden (or destroyed).
    // In this case, we also jump the time immediately to the target time, so
    // that if the view is restored, the time shown is correct.
    if (this.#animState !== null) {
      this.#cancelWindowTimesAnimation();
      this.setWindowTimes(this.targetLeftTime, this.targetRightTime, false);
    }
  }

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
  setWindowTimes(startTime: number, endTime: number, animate?: boolean): void {
    // If already animating to the requested target, let the active animation continue.
    if (animate && this.#animState !== null && this.targetLeftTime === startTime && this.targetRightTime === endTime) {
      return;
    }

    // If already at rest at the target window with no active animation, nothing to do.
    if (this.#animState === null && this.visibleLeftTime === startTime && this.visibleRightTime === endTime) {
      return;
    }

    // Only animate if requested and both current and target bounds are finite, valid ranges.
    // Initial loads (where visibleLeftTime/RightTime are 0 or uninitialized) and sentinel
    // ranges (like Infinity) snap instantly to prevent animation glitches or NaN calculations.
    const hasInitialWindow = Number.isFinite(this.visibleLeftTime) && Number.isFinite(this.visibleRightTime) &&
        this.visibleRightTime > this.visibleLeftTime;
    const isFiniteTarget = Number.isFinite(startTime) && Number.isFinite(endTime) && endTime > startTime;
    const canAnimate = Boolean(animate) && hasInitialWindow && isFiniteTarget;

    this.targetLeftTime = startTime;
    this.targetRightTime = endTime;

    if (!canAnimate) {
      this.#cancelWindowTimesAnimation();
      // Snap instantly.
      this.visibleLeftTime = startTime;
      this.visibleRightTime = endTime;
      this.scheduleUpdate();
      return;
    }

    // If a frame is already scheduled, retarget in place without canceling the pending rAF.
    if (this.#animState !== null) {
      this.#animState.fromLeft = this.visibleLeftTime;
      this.#animState.fromRight = this.visibleRightTime;
      this.#animState.needsRetarget = true;
      return;
    }

    const durationMs = 100;
    const defaultInitialStepMs = 16;
    const state = {
      rafId: 0,
      fromLeft: this.visibleLeftTime,
      fromRight: this.visibleRightTime,
      startClockMs: 0 as DOMHighResTimeStamp,
      lastRafClockMs: null as DOMHighResTimeStamp | null,
      needsRetarget: true,
    };
    this.#animState = state;

    const win = this.element.window();
    const animationStep = (rafClockMs: DOMHighResTimeStamp): void => {
      if (this.#animState !== state || this.isHidden()) {
        this.#animState = null;
        return;
      }
      if (state.needsRetarget) {
        // Estimate the wall-clock duration of a single frame so that the first step
        // after starting or retargeting advances immediately by one frame's worth of
        // completion rather than evaluating `(rafClockMs - rafClockMs) / durationMs = 0`.
        const frameDeltaMs = state.lastRafClockMs !== null ?
            Platform.NumberUtilities.clamp(rafClockMs - state.lastRafClockMs, 8, 32) :
            defaultInitialStepMs;
        state.startClockMs = rafClockMs - frameDeltaMs;
        state.needsRetarget = false;
      }
      state.lastRafClockMs = rafClockMs;

      // Calculate how far through the 100ms wall-clock transition we are as a [0, 1] ratio
      // (0 = 0% / at fromLeft/fromRight, 1 = 100% / reached targetLeftTime/targetRightTime).
      const completionRatio = Platform.NumberUtilities.clamp((rafClockMs - state.startClockMs) / durationMs, 0, 1);
      this.visibleLeftTime = state.fromLeft + (this.targetLeftTime - state.fromLeft) * completionRatio;
      this.visibleRightTime = state.fromRight + (this.targetRightTime - state.fromRight) * completionRatio;
      this.update();

      if (completionRatio < 1) {
        // Transition has not reached 100% yet; schedule the next animation frame.
        state.rafId = win.requestAnimationFrame(animationStep);
      } else {
        // Reached 100% (targetLeftTime, targetRightTime); clear state.
        this.#animState = null;
      }
    };

    state.rafId = win.requestAnimationFrame(animationStep);
  }

  windowLeftTime(): number {
    return this.visibleLeftTime;
  }

  windowRightTime(): number {
    return this.visibleRightTime;
  }
}

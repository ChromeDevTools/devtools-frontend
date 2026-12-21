// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../../../core/common/common.js';
import {assertScreenshot, raf, renderElementIntoDOM} from '../../../../testing/DOMHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../../../testing/LocaleHelpers.js';
import {
  renderWidgetInVbox,
} from '../../../../testing/TraceHelpers.js';
import {createViewFunctionStub} from '../../../../testing/ViewFunctionHelpers.js';
import * as SettingsUI from '../../../settings/settings.js';

import * as PerfUI from './perf_ui.js';

class FakeChartViewportDelegate implements PerfUI.ChartViewport.ChartViewportDelegate {
  windowChanged(_startTime: number, _endTime: number, _animate: boolean): void {
  }
  updateRangeSelection(_startTime: number, _endTime: number): void {
  }
  setSize(): void {
  }
  update(): void {
  }
  viewportDragStarted(): void {
  }
}

describe('ChartViewport', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  it('does not render the virtual scrollbar if the content fits inside the height', async function() {
    const delegate = new FakeChartViewportDelegate();
    const viewport = new PerfUI.ChartViewport.ChartViewport(delegate, {enableCursorElement: false});

    renderWidgetInVbox(viewport, {
      width: 600,
      height: 400,
      flexAuto: true,
    });
    viewport.setContentHeight(300);

    await assertScreenshot('timeline/chart_viewport_content_fits_no_scroll.png');
  });

  it('does render the virtual scrollbar if the content fits and it is set to always show', async function() {
    const delegate = new FakeChartViewportDelegate();
    const viewport = new PerfUI.ChartViewport.ChartViewport(delegate, {enableCursorElement: false});
    viewport.alwaysShowVerticalScroll();

    renderWidgetInVbox(viewport, {width: 600, height: 400, flexAuto: true});
    viewport.setContentHeight(300);

    await assertScreenshot('timeline/chart_viewport_always_show_vertical_scroll.png');
  });

  it('renders the virtual scrollbar when the content is taller than the element', async function() {
    const delegate = new FakeChartViewportDelegate();
    const viewport = new PerfUI.ChartViewport.ChartViewport(delegate, {enableCursorElement: false});

    renderWidgetInVbox(viewport, {
      width: 600,
      height: 400,
      flexAuto: true,
    });
    viewport.setContentHeight(1000);

    await assertScreenshot('timeline/chart_viewport_scroll_when_overflow.png');
  });

  it('cancels any active animation when setWindowTimes is called without animation', () => {
    const delegate = new FakeChartViewportDelegate();
    const viewport = new PerfUI.ChartViewport.ChartViewport(delegate, {enableCursorElement: false});
    viewport.setBoundaries(0, 1000);
    viewport.setWindowTimes(0, 1000, false);

    assert.strictEqual(viewport.windowLeftTime(), 0);
    assert.strictEqual(viewport.windowRightTime(), 1000);

    // Start an animated window transition.
    viewport.setWindowTimes(200, 800, true);

    // Immediately interrupt with an un-animated window change.
    viewport.setWindowTimes(300, 700, false);

    assert.strictEqual(viewport.windowLeftTime(), 300);
    assert.strictEqual(viewport.windowRightTime(), 700);
  });

  it('snaps to target bounds when willHide is called during an active animation', () => {
    const delegate = new FakeChartViewportDelegate();
    const viewport = new PerfUI.ChartViewport.ChartViewport(delegate, {enableCursorElement: false});
    viewport.setBoundaries(0, 1000);
    viewport.setWindowTimes(0, 1000, false);

    // Start an animated window transition.
    viewport.setWindowTimes(200, 800, true);

    // View is hidden while animation is in flight.
    viewport.willHide();

    assert.strictEqual(viewport.windowLeftTime(), 200);
    assert.strictEqual(viewport.windowRightTime(), 800);
  });

  it('snaps immediately when setWindowTimes is called without animation to the same target as an active animation',
     () => {
       const delegate = new FakeChartViewportDelegate();
       const viewport = new PerfUI.ChartViewport.ChartViewport(delegate, {enableCursorElement: false});
       viewport.setBoundaries(0, 1000);
       viewport.setWindowTimes(0, 1000, false);

       // Start an animated window transition to (200, 800).
       viewport.setWindowTimes(200, 800, true);

       // Snap to the same target (200, 800) without animation.
       viewport.setWindowTimes(200, 800, false);

       assert.strictEqual(viewport.windowLeftTime(), 200);
       assert.strictEqual(viewport.windowRightTime(), 800);
     });

  it('advances visible window on each frame when setWindowTimes is called repeatedly with animation', async () => {
    const delegate = new FakeChartViewportDelegate();
    const viewport = new PerfUI.ChartViewport.ChartViewport(delegate, {enableCursorElement: false});
    renderWidgetInVbox(viewport, {width: 600, height: 400, flexAuto: true});
    viewport.setBoundaries(0, 1000);
    viewport.setWindowTimes(0, 1000, false);

    // Simulate a burst of wheel zoom updates before the first animation frame fires.
    viewport.setWindowTimes(50, 950, true);
    viewport.setWindowTimes(100, 900, true);

    await new Promise<void>(resolve => window.requestAnimationFrame(() => resolve()));

    const leftAfterFrame1 = viewport.windowLeftTime();
    const rightAfterFrame1 = viewport.windowRightTime();
    assert.isAbove(leftAfterFrame1, 0);
    assert.isBelow(rightAfterFrame1, 1000);

    // Simulate another wheel zoom update arriving on the next frame before rAF fires.
    viewport.setWindowTimes(200, 800, true);
    await new Promise<void>(resolve => window.requestAnimationFrame(() => resolve()));

    assert.isAbove(viewport.windowLeftTime(), leftAfterFrame1);
    assert.isBelow(viewport.windowRightTime(), rightAfterFrame1);

    viewport.willHide();
  });
});

describe('ChartViewport presenter', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  const {ChartViewport} = PerfUI.ChartViewport;

  function createViewport(config: PerfUI.ChartViewport.Config = {enableCursorElement: true}) {
    const delegate = new FakeChartViewportDelegate();
    const view = createViewFunctionStub(ChartViewport);
    const viewport = new ChartViewport(delegate, config, view);
    return {delegate, view, viewport};
  }

  function stubSize(viewport: PerfUI.ChartViewport.ChartViewport, width: number, height: number): void {
    sinon.stub(viewport.element, 'offsetWidth').get(() => width);
    sinon.stub(viewport.element, 'offsetHeight').get(() => height);
    viewport.updateContentElementSize();
  }

  it('renders synchronously on construction', () => {
    const {view, viewport} = createViewport();
    sinon.assert.calledOnce(view);
    assert.strictEqual(view.lastCall.args[2], viewport.contentElement);
    assert.isFalse(view.input.alwaysShowVerticalScroll);
    assert.isTrue(view.input.verticalScrollVisible);
    assert.strictEqual(view.input.contentHeight, 0);
    assert.isFalse(view.input.cursorVisible);
    assert.isNull(view.input.cursorPosition);
  });

  it('shows the vertical scrollbar only when the content is taller than the chart', () => {
    const {view, viewport} = createViewport();
    stubSize(viewport, 600, 400);
    viewport.setContentHeight(300);
    assert.strictEqual(view.input.contentHeight, 300);
    assert.isFalse(view.input.verticalScrollVisible);
    assert.isFalse(viewport.verticalScrollBarVisible());
    viewport.setContentHeight(1000);
    assert.strictEqual(view.input.contentHeight, 1000);
    assert.isTrue(view.input.verticalScrollVisible);
    assert.isTrue(viewport.verticalScrollBarVisible());
  });

  it('keeps the vertical scrollbar when it is set to always show', async () => {
    const {view, viewport} = createViewport();
    stubSize(viewport, 600, 400);
    viewport.alwaysShowVerticalScroll();
    assert.isTrue((await view.nextInput).alwaysShowVerticalScroll);
    viewport.setContentHeight(300);
    assert.isTrue(view.input.verticalScrollVisible);
  });

  it('clamps the scroll position when the content gets shorter', async () => {
    const {view, viewport} = createViewport();
    stubSize(viewport, 600, 400);
    view.input.onScroll(500);
    viewport.setContentHeight(600);
    assert.strictEqual(viewport.scrollOffset(), 200);
    assert.strictEqual((await view.nextInput).scrollTop, 200);
  });

  it('takes the scroll position and the chart width from the scrollbar layout', () => {
    const {view, viewport} = createViewport();
    stubSize(viewport, 600, 400);
    view.input.onScrollbarLayout({scrollTop: 30, left: 590});
    viewport.updateContentElementSize();
    assert.strictEqual(viewport.scrollOffset(), 30);
    assert.strictEqual(viewport.offsetWidth, 590);
  });

  it('keeps scrollOffset at the rendered position until the scrollbar layout updates', async () => {
    const {view, viewport} = createViewport();
    stubSize(viewport, 600, 400);
    viewport.setScrollOffset(500, 20);
    assert.strictEqual(viewport.scrollOffset(), 0);
    assert.strictEqual((await view.nextInput).scrollTop, 120);
    view.input.onScrollbarLayout({scrollTop: 120, left: 590});
    assert.strictEqual(viewport.scrollOffset(), 120);
  });

  it('applies the scroll position again when shown', async () => {
    const {view, viewport} = createViewport();
    view.input.onScroll(70);
    await viewport.updateComplete;
    // Showing also resizes, which renders synchronously. Stub the resize so
    // that only the update that wasShown() requests renders the view.
    sinon.stub(viewport, 'onResize');
    const callCountBeforeShow = view.callCount;
    renderElementIntoDOM(viewport);
    await viewport.updateComplete;
    assert.isAbove(view.callCount, callCountBeforeShow);
    assert.strictEqual(view.input.scrollTop, 70);
    viewport.detach();
  });

  it('updates the chart after a scroll', async () => {
    const {delegate, view, viewport} = createViewport();
    const update = sinon.spy(delegate, 'update');
    view.input.onScroll(120);
    await raf();
    assert.strictEqual(viewport.scrollOffset(), 120);
    sinon.assert.calledOnce(update);
  });

  it('shows the cursor at the mouse position while Shift is held', async () => {
    const {view} = createViewport();
    view.input.onMouseMove({offsetX: 42, shiftKey: true, metaKey: false});
    const input = await view.nextInput;
    assert.isTrue(input.cursorVisible);
    assert.strictEqual(input.cursorPosition, 42);
    view.input.onMouseOut();
    assert.isFalse((await view.nextInput).cursorVisible);
  });

  it('does not show the cursor when it is disabled in the config', async () => {
    const {view, viewport} = createViewport({enableCursorElement: false});
    view.input.onMouseMove({offsetX: 42, shiftKey: true, metaKey: false});
    await viewport.updateComplete;
    sinon.assert.calledOnce(view);
    assert.isFalse(view.input.cursorVisible);
  });

  it('pans the chart with the keyboard', () => {
    const {delegate, view, viewport} = createViewport();
    const windowChanged = sinon.spy(delegate, 'windowChanged');
    stubSize(viewport, 1000, 400);
    viewport.setBoundaries(0, 1000);
    viewport.setWindowTimes(0, 500, false);
    assert.isTrue(view.input.onKeyDown({code: 'KeyD', shiftKey: false, hasModifier: false}));
    sinon.assert.calledOnceWithExactly(windowChanged, 80, 580, true);
  });

  it('ignores keys that it does not handle', () => {
    const {delegate, view, viewport} = createViewport();
    const windowChanged = sinon.spy(delegate, 'windowChanged');
    stubSize(viewport, 1000, 400);
    viewport.setBoundaries(0, 1000);
    viewport.setWindowTimes(0, 500, false);
    assert.isFalse(view.input.onKeyDown({code: 'KeyX', shiftKey: false, hasModifier: false}));
    assert.isFalse(view.input.onKeyDown({code: 'KeyD', shiftKey: false, hasModifier: true}));
    sinon.assert.notCalled(windowChanged);
  });

  it('scrolls with Shift and the arrow keys', async () => {
    const {view} = createViewport();
    assert.isTrue(view.input.onKeyDown({code: 'ArrowDown', shiftKey: true, hasModifier: true}));
    assert.strictEqual((await view.nextInput).scrollTop, 50);
  });

  function setNavigation(navigation: 'classic'|'modern'): void {
    Common.Settings.Settings.instance()
        .resolve(SettingsUI.TimelineSettings.flamechartSelectedNavigationSettingDescriptor)
        .set(navigation);
  }

  it('scrolls with Shift and the mouse wheel in the classic navigation', async () => {
    setNavigation('classic');
    const {view, viewport} = createViewport();
    stubSize(viewport, 600, 400);
    view.input.onWheel({deltaX: 0, deltaY: 53, shiftKey: true, ctrlOrCmd: false});
    assert.strictEqual((await view.nextInput).scrollTop, 50);
  });

  it('pans the chart with Shift and the mouse wheel in the modern navigation', () => {
    setNavigation('modern');
    const {delegate, view, viewport} = createViewport();
    const windowChanged = sinon.spy(delegate, 'windowChanged');
    stubSize(viewport, 1000, 400);
    viewport.setBoundaries(0, 1000);
    viewport.setWindowTimes(0, 500, false);
    view.input.onWheel({deltaX: 0, deltaY: 53, shiftKey: true, ctrlOrCmd: false});
    sinon.assert.calledOnceWithExactly(windowChanged, 25, 525, true);
  });

  it('pans and scrolls vertically during a pan drag gesture', async () => {
    const {delegate, view, viewport} = createViewport();
    const windowChanged = sinon.spy(delegate, 'windowChanged');
    const viewportDragStarted = sinon.spy(delegate, 'viewportDragStarted');
    stubSize(viewport, 1000, 400);
    viewport.setBoundaries(0, 1000);
    viewport.setWindowTimes(100, 600, false);
    view.input.onScrollbarLayout({scrollTop: 40, left: 990});

    view.input.onPanStart();
    assert.isTrue(viewport.isDragging());
    sinon.assert.calledOnce(viewportDragStarted);

    view.input.onPan(20, 15);
    sinon.assert.calledOnceWithExactly(windowChanged, 110, 610, false);
    assert.strictEqual((await view.nextInput).scrollTop, 55);

    view.input.onPanEnd();
    assert.isFalse(viewport.isDragging());
  });

  it('updates range selection during a range selection drag gesture', () => {
    const {delegate, view, viewport} = createViewport();
    const updateRangeSelection = sinon.spy(delegate, 'updateRangeSelection');
    stubSize(viewport, 1000, 400);
    viewport.setBoundaries(0, 1000);
    viewport.setWindowTimes(0, 1000, false);

    assert.isTrue(view.input.onRangeSelectionStart());
    assert.isTrue(viewport.isDragging());

    view.input.onRangeSelectionChange(100, 350);
    sinon.assert.calledOnceWithExactly(updateRangeSelection, 100, 350);

    view.input.onRangeSelectionEnd();
    assert.isFalse(viewport.isDragging());
  });

  it('declines range selection when disabled', () => {
    const {view, viewport} = createViewport();
    viewport.disableRangeSelection();

    assert.isFalse(view.input.onRangeSelectionStart());
    assert.isFalse(viewport.isDragging());
  });
});

describe('ChartViewport view', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  const {DEFAULT_VIEW} = PerfUI.ChartViewport;

  function createInput(overrides: Partial<PerfUI.ChartViewport.ViewInput> = {}): PerfUI.ChartViewport.ViewInput {
    return {
      alwaysShowVerticalScroll: false,
      verticalScrollVisible: true,
      contentHeight: 0,
      cursorVisible: false,
      cursorPosition: null,
      onMouseMove: sinon.stub(),
      onMouseOut: sinon.stub(),
      onWheel: sinon.stub(),
      onKeyDown: sinon.stub().returns(false),
      onKeyUp: sinon.stub(),
      onScroll: sinon.stub(),
      onPanStart: sinon.stub(),
      onPan: sinon.stub(),
      onPanEnd: sinon.stub(),
      onRangeSelectionStart: sinon.stub().returns(false),
      onRangeSelectionChange: sinon.stub(),
      onRangeSelectionEnd: sinon.stub(),
      scrollTop: 0,
      onScrollbarLayout: sinon.stub(),
      ...overrides,
    };
  }

  function renderView(input: PerfUI.ChartViewport.ViewInput) {
    const target = renderElementIntoDOM(document.createElement('div'));
    DEFAULT_VIEW(input, undefined, target);
    const [styleElement, viewportElement, scrollElement, cursorElement] = target.children;
    assert.instanceOf(styleElement, HTMLStyleElement);
    assert.instanceOf(viewportElement, HTMLElement);
    assert.instanceOf(scrollElement, HTMLElement);
    assert.instanceOf(cursorElement, HTMLElement);
    return {target, viewportElement, scrollElement, cursorElement};
  }

  it('renders the viewport, the vertical scrollbar and a hidden cursor', () => {
    const {viewportElement, scrollElement, cursorElement} = renderView(createInput({contentHeight: 300}));
    assert.deepEqual([...viewportElement.classList], ['fill']);
    assert.instanceOf(viewportElement.firstElementChild, HTMLSlotElement);
    assert.strictEqual(viewportElement.style.getPropertyValue('--chart-viewport-scrollbar-gutter'),
                       'var(--sys-size-8)');
    assert.deepEqual([...scrollElement.classList], ['chart-viewport-v-scroll']);
    assert.isFalse(scrollElement.hidden);
    assert.strictEqual(scrollElement.querySelector('div')?.style.height, '300px');
    assert.deepEqual([...cursorElement.classList], ['chart-cursor-element']);
    assert.isTrue(cursorElement.hidden);
    assert.strictEqual(cursorElement.style.left, '');
  });

  it('renders the scrollbar state and the visible cursor', () => {
    const {viewportElement, scrollElement, cursorElement} = renderView(createInput({
      alwaysShowVerticalScroll: true,
      verticalScrollVisible: false,
      cursorVisible: true,
      cursorPosition: 12,
    }));
    assert.deepEqual([...scrollElement.classList], ['chart-viewport-v-scroll', 'always-show-scrollbar']);
    assert.isTrue(scrollElement.hidden);
    assert.strictEqual(viewportElement.style.getPropertyValue('--chart-viewport-scrollbar-gutter'), '0px');
    assert.deepEqual([...cursorElement.classList], ['chart-cursor-element']);
    assert.isFalse(cursorElement.hidden);
    assert.strictEqual(cursorElement.style.left, '12px');
  });

  it('applies the requested scroll position and reports the scrollbar layout', () => {
    const {target, scrollElement} = renderView(createInput({contentHeight: 1000}));
    let scrollTop = 0;
    sinon.stub(scrollElement, 'scrollTop').get(() => scrollTop).set((value: number) => {
      scrollTop = value;
    });
    const onScrollbarLayout = sinon.stub();
    DEFAULT_VIEW(createInput({contentHeight: 1000, scrollTop: 250, onScrollbarLayout}), undefined, target);
    assert.strictEqual(scrollElement.scrollTop, 250);
    sinon.assert.calledOnceWithExactly(onScrollbarLayout, {scrollTop: 250, left: scrollElement.offsetLeft});

    DEFAULT_VIEW(createInput({contentHeight: 1000, scrollTop: 250, onScrollbarLayout}), undefined, target);
    assert.strictEqual(scrollElement.scrollTop, 250);
    sinon.assert.calledTwice(onScrollbarLayout);

    // A hidden scrollbar has no layout box and must not overwrite scrollTop with 0.
    DEFAULT_VIEW(
        createInput({contentHeight: 1000, verticalScrollVisible: false, scrollTop: 250, onScrollbarLayout}),
        undefined,
        target,
    );
    sinon.assert.calledTwice(onScrollbarLayout);
  });

  it('does not report the scrollbar layout while the view is not displayed', () => {
    const {target} = renderView(createInput({contentHeight: 1000}));
    target.style.display = 'none';
    const onScrollbarLayout = sinon.stub();
    DEFAULT_VIEW(createInput({contentHeight: 1000, scrollTop: 250, onScrollbarLayout}), undefined, target);
    sinon.assert.notCalled(onScrollbarLayout);
  });

  it('passes the scroll position to the presenter', () => {
    const input = createInput();
    const {scrollElement} = renderView(input);
    scrollElement.dispatchEvent(new Event('scroll'));
    sinon.assert.calledOnceWithExactly(input.onScroll as sinon.SinonStub, 0);
  });

  it('passes the mouse state to the presenter', () => {
    const input = createInput();
    const {viewportElement} = renderView(input);

    viewportElement.dispatchEvent(new MouseEvent('mousemove', {shiftKey: true, metaKey: true}));
    viewportElement.dispatchEvent(new MouseEvent('mouseout'));
    sinon.assert.calledOnceWithMatch(input.onMouseMove as sinon.SinonStub, {shiftKey: true, metaKey: true});
    sinon.assert.calledOnce(input.onMouseOut as sinon.SinonStub);
  });

  it('passes the wheel deltas to the presenter and consumes the event', () => {
    const input = createInput();
    const {viewportElement} = renderView(input);
    const event = new WheelEvent('wheel', {deltaX: 1, deltaY: 2, shiftKey: true, cancelable: true});

    viewportElement.dispatchEvent(event);
    sinon.assert.calledOnceWithExactly(input.onWheel as sinon.SinonStub,
                                       {deltaX: 1, deltaY: 2, shiftKey: true, ctrlOrCmd: false});
    assert.isTrue(event.defaultPrevented);
  });

  it('consumes only the keys that the presenter handles', () => {
    const onKeyDown = sinon.stub();
    onKeyDown.withArgs(sinon.match({code: 'KeyD'})).returns(true);
    onKeyDown.returns(false);
    const input = createInput({onKeyDown});
    const {viewportElement} = renderView(input);
    const handled = new KeyboardEvent('keydown', {code: 'KeyD', cancelable: true});
    const ignored = new KeyboardEvent('keydown', {code: 'KeyX', ctrlKey: true, cancelable: true});

    viewportElement.dispatchEvent(handled);
    viewportElement.dispatchEvent(ignored);
    sinon.assert.calledWithExactly(onKeyDown, {code: 'KeyD', shiftKey: false, hasModifier: false});
    sinon.assert.calledWithExactly(onKeyDown, {code: 'KeyX', shiftKey: false, hasModifier: true});
    assert.isTrue(handled.defaultPrevented);
    assert.isFalse(ignored.defaultPrevented);
  });

  it('tracks pan drag gestures on pointerdown and forwards deltas to the presenter', () => {
    const onPanStart = sinon.stub();
    const onPan = sinon.stub();
    const onPanEnd = sinon.stub();
    const {viewportElement} = renderView(createInput({onPanStart, onPan, onPanEnd}));

    viewportElement.dispatchEvent(
        new PointerEvent('pointerdown', {button: 0, buttons: 1, clientX: 100, clientY: 80, bubbles: true}));
    try {
      sinon.assert.calledOnce(onPanStart);
      document.dispatchEvent(new PointerEvent('pointermove', {buttons: 1, clientX: 70, clientY: 60, bubbles: true}));
      sinon.assert.calledOnceWithExactly(onPan, 30, 20);
      document.dispatchEvent(new PointerEvent('pointermove', {buttons: 1, clientX: 60, clientY: 50, bubbles: true}));
      sinon.assert.calledWithExactly(onPan.secondCall, 10, 30);
    } finally {
      document.dispatchEvent(new PointerEvent('pointerup', {bubbles: true}));
    }
    sinon.assert.calledOnce(onPanEnd);
  });

  it('tracks Shift+drag range selection gestures and forwards offsets to the presenter', () => {
    const onRangeSelectionStart = sinon.stub().returns(true);
    const onRangeSelectionChange = sinon.stub();
    const onRangeSelectionEnd = sinon.stub();
    const {viewportElement} =
        renderView(createInput({onRangeSelectionStart, onRangeSelectionChange, onRangeSelectionEnd}));

    const startEvent = new PointerEvent(
        'pointerdown', {button: 0, buttons: 1, shiftKey: true, clientX: 120, clientY: 40, bubbles: true});
    Object.defineProperty(startEvent, 'offsetX', {value: 20});
    viewportElement.dispatchEvent(startEvent);
    try {
      sinon.assert.calledOnce(onRangeSelectionStart);
      document.dispatchEvent(new PointerEvent('pointermove', {buttons: 1, clientX: 170, clientY: 40, bubbles: true}));
      sinon.assert.calledOnceWithExactly(onRangeSelectionChange, 20, 70);
    } finally {
      document.dispatchEvent(new PointerEvent('pointerup', {bubbles: true}));
    }
    sinon.assert.calledOnce(onRangeSelectionEnd);
  });

  it('passes the Shift state on keyup to the presenter', () => {
    const input = createInput();
    const {viewportElement} = renderView(input);

    viewportElement.dispatchEvent(new KeyboardEvent('keyup', {shiftKey: true}));
    sinon.assert.calledOnceWithExactly(input.onKeyUp as sinon.SinonStub, true);
  });
});

function getViewportElement(viewport: PerfUI.ChartViewport.ChartViewport): HTMLElement {
  const viewportElement = viewport.contentElement.querySelector<HTMLElement>('.fill');
  assert.exists(viewportElement);
  return viewportElement;
}

describe('ChartViewport with the default view', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  it('slots the children of its element into the viewport right after construction', () => {
    const viewport =
        new PerfUI.ChartViewport.ChartViewport(new FakeChartViewportDelegate(), {enableCursorElement: true});
    const canvas = viewport.element.createChild('canvas');

    const viewportElement = getViewportElement(viewport);
    assert.isTrue(viewportElement.nextElementSibling?.classList.contains('chart-viewport-v-scroll'));
    assert.strictEqual(canvas.assignedSlot?.parentElement, viewportElement);
  });

  it('shows the cursor while Shift is held over the chart', async () => {
    const viewport =
        new PerfUI.ChartViewport.ChartViewport(new FakeChartViewportDelegate(), {enableCursorElement: true});
    renderWidgetInVbox(viewport, {width: 600, height: 400, flexAuto: true});
    const cursorElement = viewport.contentElement.querySelector('.chart-cursor-element');
    assert.instanceOf(cursorElement, HTMLElement);
    assert.isTrue(cursorElement.hidden);

    getViewportElement(viewport).dispatchEvent(new MouseEvent('mousemove', {shiftKey: true}));
    await viewport.updateComplete;

    assert.isFalse(cursorElement.hidden);
  });

  it('shows the vertical scrollbar when alwaysShowVerticalScroll is called after setContentHeight', async () => {
    const viewport =
        new PerfUI.ChartViewport.ChartViewport(new FakeChartViewportDelegate(), {enableCursorElement: false});
    renderWidgetInVbox(viewport, {width: 600, height: 400, flexAuto: true});
    viewport.onResize();
    viewport.setContentHeight(100);
    assert.isFalse(viewport.verticalScrollBarVisible());

    viewport.alwaysShowVerticalScroll();
    await viewport.updateComplete;

    assert.isTrue(viewport.verticalScrollBarVisible());
  });

  it('does not show the cursor on Shift keydown when enableCursorElement is false', async () => {
    const viewport =
        new PerfUI.ChartViewport.ChartViewport(new FakeChartViewportDelegate(), {enableCursorElement: false});
    renderWidgetInVbox(viewport, {width: 600, height: 400, flexAuto: true});
    const cursorElement = viewport.contentElement.querySelector<HTMLElement>('.chart-cursor-element');
    assert.instanceOf(cursorElement, HTMLElement);

    getViewportElement(viewport).dispatchEvent(new KeyboardEvent('keydown', {key: 'Shift', shiftKey: true}));
    await viewport.updateComplete;

    assert.isTrue(cursorElement.hidden);
  });

  it('positions the cursor at the hovered offset when Shift is pressed after mousemove', async () => {
    const viewport =
        new PerfUI.ChartViewport.ChartViewport(new FakeChartViewportDelegate(), {enableCursorElement: true});
    renderWidgetInVbox(viewport, {width: 600, height: 400, flexAuto: true});
    const cursorElement = viewport.contentElement.querySelector<HTMLElement>('.chart-cursor-element');
    assert.instanceOf(cursorElement, HTMLElement);

    const moveEvent = new MouseEvent('mousemove', {shiftKey: false});
    Object.defineProperty(moveEvent, 'offsetX', {value: 145});
    getViewportElement(viewport).dispatchEvent(moveEvent);
    getViewportElement(viewport).dispatchEvent(new KeyboardEvent('keydown', {key: 'Shift', shiftKey: true}));
    await viewport.updateComplete;

    assert.isFalse(cursorElement.hidden);
    assert.strictEqual(cursorElement.style.left, '145px');
  });

  it('does not propagate pointerdown events from the vertical scrollbar to the host element', () => {
    const viewport =
        new PerfUI.ChartViewport.ChartViewport(new FakeChartViewportDelegate(), {enableCursorElement: false});
    renderWidgetInVbox(viewport, {width: 600, height: 400, flexAuto: true});
    const scrollbar = viewport.contentElement.querySelector<HTMLElement>('.chart-viewport-v-scroll');
    assert.instanceOf(scrollbar, HTMLElement);

    const onHostPointerDown = sinon.spy();
    viewport.element.addEventListener('pointerdown', onHostPointerDown);

    scrollbar.dispatchEvent(new PointerEvent('pointerdown', {bubbles: true, composed: true}));
    sinon.assert.notCalled(onHostPointerDown);
  });

  it('clears offsetWidth when hidden or reset even after the scrollbar layout was cached', () => {
    const delegate = new FakeChartViewportDelegate();
    const viewport = new PerfUI.ChartViewport.ChartViewport(delegate, {enableCursorElement: false});
    renderWidgetInVbox(viewport, {width: 600, height: 400, flexAuto: true});
    viewport.setContentHeight(1000);
    viewport.onResize();
    assert.isAbove(viewport.offsetWidth, 0);

    viewport.element.style.display = 'none';
    viewport.updateContentElementSize();
    assert.strictEqual(viewport.offsetWidth, 0);

    viewport.element.style.display = '';
    viewport.onResize();
    assert.isAbove(viewport.offsetWidth, 0);

    viewport.element.style.display = 'none';
    viewport.reset();
    assert.strictEqual(viewport.offsetWidth, 0);
  });
});

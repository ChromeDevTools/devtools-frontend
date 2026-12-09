// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import {renderElementIntoDOM} from '../../testing/DOMHelpers.js';

import * as Console from './console.js';

describe('ConsoleViewport', () => {
  let viewport: Console.ConsoleViewport.ConsoleViewport;
  let mockProvider: MockProvider;
  const viewportHeight = 200;  // Matching layout test
  const viewportWidth = 600;   // Matching layout test

  class MockProvider implements Console.ConsoleViewport.ConsoleViewportProvider {
    itemHeights: number[] = [];
    itemElements: Console.ConsoleViewport.ConsoleViewportElement[] = [];
    minimumRowHeightValue = 16;  // Default from ConsoleViewMessage

    fastHeight(index: number): number {
      return this.itemHeights[index] ?? this.minimumRowHeightValue;
    }

    itemCount(): number {
      return this.itemHeights.length;
    }

    minimumRowHeight(): number {
      return this.minimumRowHeightValue;
    }

    itemElement(index: number): Console.ConsoleViewport.ConsoleViewportElement|null {
      if (this.itemElements[index]) {
        return this.itemElements[index];
      }
      // For these tests, we only need the element's offsetHeight.
      const mockElement = document.createElement('div');
      mockElement.style.height = `${this.itemHeights[index] ?? this.minimumRowHeightValue}px`;
      Object.defineProperty(
          mockElement, 'offsetHeight',
          {value: this.itemHeights[index] ?? this.minimumRowHeightValue, configurable: true});
      // Mock the ConsoleViewportElement interface methods
      return {
        willHide: () => {},
        wasShown: () => {},
        element: () => mockElement,
        focusLastChildOrSelf: () => {},
      };
    }

    setItems(heights: number[]): void {
      this.itemHeights = heights;
    }

    setItemElements(elements: Console.ConsoleViewport.ConsoleViewportElement[]): void {
      this.itemElements = elements;
    }
  }

  beforeEach(() => {
    mockProvider = new MockProvider();
    viewport = new Console.ConsoleViewport.ConsoleViewport(mockProvider);
    // Simulate setting dimensions like ConsoleTestRunner.fixConsoleViewportDimensions
    viewport.element.style.width = `${viewportWidth}px`;
    viewport.element.style.height = `${viewportHeight}px`;
    // Need to append to DOM for offsetHeight/clientHeight to work
    renderElementIntoDOM(viewport.element);
  });

  /** Helper to set items and refresh the viewport **/
  function setItemsAndRefresh(heights: number[]): void {
    mockProvider.setItems(heights);
    viewport.invalidate();  // This calls rebuildCumulativeHeights and refresh
  }

  function changeItemHeight(index: number, newHeight: number): void {
    mockProvider.itemHeights[index] = newHeight;
    // Simulate the element's height changing in the DOM for the viewport's calculations
    const renderedElement = viewport.renderedElementAt(index);
    if (renderedElement) {
      Object.defineProperty(renderedElement, 'offsetHeight', {value: newHeight, configurable: true});
    }
    // Invalidate to rebuild cumulative heights and then refresh
    viewport.invalidate();
  }

  /** Helper to simulate scrolling and refresh **/
  function scrollTo(scrollTop: number): void {
    viewport.element.scrollTop = scrollTop;
    viewport.refresh();
  }

  /** Helper to calculate expected cumulative heights **/
  function calculateCumulativeHeights(itemHeights: number[]): number[] {
    const cumulative = new Array(itemHeights.length);
    let currentHeight = 0;
    for (let i = 0; i < itemHeights.length; ++i) {
      currentHeight += itemHeights[i];
      cumulative[i] = currentHeight;
    }
    return cumulative;
  }

  /** Helper to calculate expected visible indices based on scroll and heights **/
  function getExpectedVisibleIndices(
      scrollTop: number, viewportHeight: number, cumulativeHeights: number[]): {first: number, last: number} {
    if (cumulativeHeights.length === 0) {
      return {first: -1, last: -1};
    }

    // Find the first visible index: the first item whose bottom is below scrollTop.
    let first = -1;
    for (let i = 0; i < cumulativeHeights.length; ++i) {
      if (cumulativeHeights[i] > scrollTop) {
        first = i;
        break;
      }
    }

    if (first === -1) {
      // No items are visible from the top.
      return {first: -1, last: -1};
    }

    // Find the last visible index: the last item whose top is above scrollTop + viewportHeight.
    let last = -1;
    const scrollBottom = scrollTop + viewportHeight;
    for (let i = cumulativeHeights.length - 1; i >= 0; --i) {
      const itemTop = i === 0 ? 0 : cumulativeHeights[i - 1];
      if (itemTop < scrollBottom) {
        last = i;
        break;
      }
    }

    // Ensure the calculated range is valid.
    if (last < first) {
      return {first: -1, last: -1};
    }

    return {first, last};
  }

  it('copies only visible text from elements with hidden children', () => {
    const messageElement = document.createElement('div');
    messageElement.innerHTML = '<span>visible message</span><div style="display: none">hidden stack</div>';
    Object.defineProperty(messageElement, 'offsetHeight', {value: 20, configurable: true});
    mockProvider.setItems([20]);
    mockProvider.setItemElements([{
      willHide: () => {},
      wasShown: () => {},
      element: () => messageElement,
      focusLastChildOrSelf: () => {},
    }]);
    viewport.invalidate();

    const range = document.createRange();
    range.selectNodeContents(messageElement);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);

    let copiedText = '';
    const copyEvent = new Event('copy', {bubbles: true, cancelable: true}) as ClipboardEvent;
    Object.defineProperty(copyEvent, 'clipboardData', {
      value: {
        setData: (_format: string, data: string) => {
          copiedText = data;
        },
      },
    });
    viewport.element.dispatchEvent(copyEvent);

    assert.strictEqual(copiedText, 'visible message');
  });

  it('copies full text when hidden child becomes visible', () => {
    const messageElement = document.createElement('div');
    const hiddenDiv = document.createElement('div');
    hiddenDiv.textContent = ' expanded stack';
    hiddenDiv.style.display = 'none';
    messageElement.appendChild(document.createTextNode('visible message'));
    messageElement.appendChild(hiddenDiv);

    Object.defineProperty(messageElement, 'offsetHeight', {value: 20, configurable: true});
    mockProvider.setItems([20]);
    mockProvider.setItemElements([{
      willHide: () => {},
      wasShown: () => {},
      element: () => messageElement,
      focusLastChildOrSelf: () => {},
    }]);
    viewport.invalidate();

    // Now reveal it
    hiddenDiv.style.display = 'block';

    const range = document.createRange();
    range.selectNodeContents(messageElement);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);

    let copiedText = '';
    const copyEvent = new Event('copy', {bubbles: true, cancelable: true}) as ClipboardEvent;
    Object.defineProperty(copyEvent, 'clipboardData', {
      value: {
        setData: (_format: string, data: string) => {
          copiedText = data;
        },
      },
    });
    viewport.element.dispatchEvent(copyEvent);

    assert.strictEqual(copiedText, 'visible message expanded stack');
  });

  it('copies visible text from virtualized elements scrolled out of the DOM', () => {
    const itemHeight0 = 300;
    const itemHeight1 = 600;
    const messageElement0 = document.createElement('div');
    messageElement0.style.height = `${itemHeight0}px`;
    messageElement0.innerHTML = '<span>item 0 visible</span><div class="hidden-stack-trace">item 0 hidden stack</div>';
    Object.defineProperty(messageElement0, 'offsetHeight', {value: itemHeight0, configurable: true});

    const messageElement1 = document.createElement('div');
    messageElement1.style.height = `${itemHeight1}px`;
    messageElement1.innerHTML = '<span>item 1 visible</span><div class="hidden-stack-trace">item 1 hidden stack</div>';
    Object.defineProperty(messageElement1, 'offsetHeight', {value: itemHeight1, configurable: true});

    mockProvider.setItems([itemHeight0, itemHeight1]);
    mockProvider.setItemElements([
      {willHide: () => {}, wasShown: () => {}, element: () => messageElement0, focusLastChildOrSelf: () => {}},
      {willHide: () => {}, wasShown: () => {}, element: () => messageElement1, focusLastChildOrSelf: () => {}},
    ]);
    viewport.invalidate();

    // Scroll down so item 0 is scrolled out of the viewport and removed by partialViewportUpdate
    scrollTo(500);

    // Verify item 0 was removed from the DOM by virtualization
    assert.isFalse(messageElement0.isConnected);

    // Select all content across the viewport
    const range = document.createRange();
    range.selectNodeContents(viewport.element);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);

    let copiedText = '';
    const copyEvent = new Event('copy', {bubbles: true, cancelable: true}) as ClipboardEvent;
    Object.defineProperty(copyEvent, 'clipboardData', {
      value: {
        setData: (_format: string, data: string) => {
          copiedText = data;
        },
      },
    });
    viewport.element.dispatchEvent(copyEvent);

    assert.include(copiedText, 'item 0 visible');
    assert.notInclude(copiedText, 'item 0 hidden stack');
    assert.include(copiedText, 'item 1 visible');
    assert.notInclude(copiedText, 'item 1 hidden stack');
  });

  it('should report -1 for first and last visible index when empty', () => {
    setItemsAndRefresh([]);
    assert.strictEqual(viewport.firstVisibleIndex(), -1);
    assert.strictEqual(viewport.lastVisibleIndex(), -1);
  });

  it('should report correct visible indices for uniform height items at the top', () => {
    const itemHeight = 20;
    const itemCount = 100;
    const heights = Array(itemCount).fill(itemHeight);
    setItemsAndRefresh(heights);

    const cumulativeHeights = calculateCumulativeHeights(heights);
    const expected = getExpectedVisibleIndices(0, viewportHeight, cumulativeHeights);

    assert.strictEqual(viewport.firstVisibleIndex(), expected.first);
    assert.strictEqual(viewport.lastVisibleIndex(), expected.last);
  });

  it('should report correct visible indices for uniform height items when scrolled down', () => {
    const itemHeight = 20;
    const itemCount = 100;
    const heights = Array(itemCount).fill(itemHeight);
    setItemsAndRefresh(heights);

    const scrollTop = 500;
    scrollTo(scrollTop);

    const cumulativeHeights = calculateCumulativeHeights(heights);
    const expected = getExpectedVisibleIndices(scrollTop, viewportHeight, cumulativeHeights);
    assert.strictEqual(viewport.firstVisibleIndex(), expected.first);
    assert.strictEqual(viewport.lastVisibleIndex(), expected.last);
  });

  it('should report correct visible indices for uniform height items at the bottom', () => {
    const itemHeight = 20;
    const itemCount = 100;
    const heights = Array(itemCount).fill(itemHeight);
    setItemsAndRefresh(heights);

    const cumulativeHeights = calculateCumulativeHeights(heights);
    const totalHeight = cumulativeHeights[cumulativeHeights.length - 1];
    const scrollTop = totalHeight - viewportHeight;
    scrollTo(scrollTop);

    const expected = getExpectedVisibleIndices(scrollTop, viewportHeight, cumulativeHeights);

    assert.strictEqual(viewport.firstVisibleIndex(), expected.first);
    assert.strictEqual(viewport.lastVisibleIndex(), expected.last);
  });

  it('should report correct visible indices for varying height items at the top', () => {
    const heights = [30, 20, 40, 15, 25, 50, 10, 35, 20, 45, 30, 20, 40, 15, 25, 50, 10, 35, 20, 45];  // 20 items
    setItemsAndRefresh(heights);

    const cumulativeHeights = calculateCumulativeHeights(heights);
    const expected = getExpectedVisibleIndices(0, viewportHeight, cumulativeHeights);

    assert.strictEqual(viewport.firstVisibleIndex(), expected.first);
    assert.strictEqual(viewport.lastVisibleIndex(), expected.last);
  });

  it('should report correct visible indices for varying height items when scrolled down', () => {
    const heights = [30, 20, 40, 15, 25, 50, 10, 35, 20, 45, 30, 20, 40, 15, 25, 50, 10, 35, 20, 45];  // 20 items
    setItemsAndRefresh(heights);

    const scrollTop = 150;
    scrollTo(scrollTop);

    const cumulativeHeights = calculateCumulativeHeights(heights);
    const expected = getExpectedVisibleIndices(scrollTop, viewportHeight, cumulativeHeights);

    assert.strictEqual(viewport.firstVisibleIndex(), expected.first);
    assert.strictEqual(viewport.lastVisibleIndex(), expected.last);
  });

  it('should report correct visible indices for varying height items at the bottom', () => {
    const heights = [30, 20, 40, 15, 25, 50, 10, 35, 20, 45, 30, 20, 40, 15, 25, 50, 10, 35, 20, 45];  // 20 items
    setItemsAndRefresh(heights);

    const cumulativeHeights = calculateCumulativeHeights(heights);
    const totalHeight = cumulativeHeights[cumulativeHeights.length - 1];
    const scrollTop = totalHeight - viewportHeight;
    scrollTo(scrollTop);

    const expected = getExpectedVisibleIndices(scrollTop, viewportHeight, cumulativeHeights);
    assert.strictEqual(viewport.firstVisibleIndex(), expected.first);
    assert.strictEqual(viewport.lastVisibleIndex(), expected.last);
  });

  it('should update cumulative heights when item heights change after initial render', () => {
    const initialHeights = Array(10).fill(40);
    setItemsAndRefresh(initialHeights);

    // Simulate a height change for a rendered item
    const changedIndex = 2;  // Must be within the initially rendered range
    const newHeight = 50;
    const updatedHeights = [...initialHeights];
    updatedHeights[changedIndex] = newHeight;

    // Change element's height.
    changeItemHeight(changedIndex, newHeight);

    // Simulate a scroll that would require recalculating heights
    const scrollTop = 100;
    scrollTo(scrollTop);  // This should trigger rebuildCumulativeHeightsIfNeeded

    const cumulativeHeights = calculateCumulativeHeights(updatedHeights);
    const expected = getExpectedVisibleIndices(scrollTop, viewportHeight, cumulativeHeights);

    assert.strictEqual(viewport.firstVisibleIndex(), expected.first);
    assert.strictEqual(viewport.lastVisibleIndex(), expected.last);
  });

  // Test forceScrollItemToBeFirst and forceScrollItemToBeLast
  it('should force an item to be the first visible item', () => {
    const itemHeight = 20;
    const itemCount = 100;
    const heights = Array(itemCount).fill(itemHeight);
    setItemsAndRefresh(heights);

    const targetIndex = 50;
    viewport.forceScrollItemToBeFirst(targetIndex);

    const cumulativeHeights = calculateCumulativeHeights(heights);
    const expectedScrollTop = targetIndex > 0 ? cumulativeHeights[targetIndex - 1] : 0;
    const expected = getExpectedVisibleIndices(expectedScrollTop, viewportHeight, cumulativeHeights);

    assert.strictEqual(viewport.firstVisibleIndex(), expected.first);
    assert.strictEqual(viewport.lastVisibleIndex(), expected.last);
    assert.strictEqual(viewport.element.scrollTop, expectedScrollTop);
  });

  it('should force an item to be the last visible item', () => {
    const itemHeight = 20;
    const itemCount = 100;
    const heights = Array(itemCount).fill(itemHeight);
    setItemsAndRefresh(heights);

    const targetIndex = 50;
    viewport.forceScrollItemToBeLast(targetIndex);

    const cumulativeHeights = calculateCumulativeHeights(heights);
    const expectedScrollTop = cumulativeHeights[targetIndex] - viewportHeight;
    const expected = getExpectedVisibleIndices(expectedScrollTop, viewportHeight, cumulativeHeights);

    assert.strictEqual(viewport.firstVisibleIndex(), expected.first);
    assert.strictEqual(viewport.lastVisibleIndex(), expected.last);
    assert.strictEqual(viewport.element.scrollTop, expectedScrollTop);
  });

  describe('stick-to-bottom with expanding objects', () => {
    const ITEM_COUNT = 150;
    const INITIAL_ITEM_HEIGHT = 20;
    const EXPANDED_ITEM_HEIGHT_INCREASE = 80;  // Makes item 100px tall

    function populateViewport(itemCount: number, itemHeight: number): void {
      const heights = Array(itemCount).fill(itemHeight);
      setItemsAndRefresh(heights);
    }

    function forceSelectAndFocus(index: number): void {
      viewport.scrollItemIntoView(index);
      const elementToFocus = viewport.renderedElementAt(index);
      if (elementToFocus) {
        elementToFocus.focus();
      }
      // Refresh to ensure onFocusIn logic (like setting virtualSelectedIndex) and updateFocusedItem are processed.
      viewport.refresh();
    }

    function isElementFullyVisible(index: number): boolean {
      const selectedElement = viewport.renderedElementAt(index);
      if (!selectedElement) {
        return false;
      }
      const selectedRect = selectedElement.getBoundingClientRect();
      const viewportRect = viewport.element.getBoundingClientRect();
      // Using a small tolerance like in the layout test
      const tolerance = 2.5;
      return (
          selectedRect.top + tolerance >= viewportRect.top && selectedRect.bottom - tolerance <= viewportRect.bottom);
    }

    function getInfo(selectedIndex: number): {isAtBottom: boolean, shouldStick: boolean, selectedVisible: boolean} {
      viewport.refresh();  // Ensure viewport is up-to-date before getting info
      const isAtBottom =
          (viewport.element.scrollHeight - viewport.element.scrollTop - viewport.element.clientHeight) < 1;
      const shouldStick = viewport.stickToBottom();
      const selectedVisible = isElementFullyVisible(selectedIndex);
      return {isAtBottom, shouldStick, selectedVisible};
    }

    beforeEach(() => {
      populateViewport(ITEM_COUNT, INITIAL_ITEM_HEIGHT);
    });

    it('keeps last visible object in view when expanded/collapsed if scrolled to bottom', () => {
      // Scroll to bottom
      scrollTo(viewport.element.scrollHeight - viewport.element.clientHeight);
      viewport.setStickToBottom(true);  // Explicitly set stick to bottom
      viewport.refresh();

      const lastItemIndex = ITEM_COUNT - 1;
      forceSelectAndFocus(lastItemIndex);

      let info = getInfo(lastItemIndex);
      assert.isTrue(info.isAtBottom, 'Initial: Should be at bottom');
      assert.isTrue(info.shouldStick, 'Initial: Should stick to bottom');
      assert.isTrue(info.selectedVisible, 'Initial: Selected item should be visible');

      // Expand object
      changeItemHeight(lastItemIndex, INITIAL_ITEM_HEIGHT + EXPANDED_ITEM_HEIGHT_INCREASE);

      info = getInfo(lastItemIndex);
      assert.isTrue(info.isAtBottom, 'After expand: Should be at bottom');
      assert.isTrue(info.shouldStick, 'After expand: Should stick to bottom');
      assert.isTrue(info.selectedVisible, 'After expand: Selected item should be visible');

      // Collapse object
      changeItemHeight(lastItemIndex, INITIAL_ITEM_HEIGHT);

      info = getInfo(lastItemIndex);
      assert.isTrue(info.isAtBottom, 'After collapse: Should be at bottom');
      assert.isTrue(info.shouldStick, 'After collapse: Should stick to bottom');
      assert.isTrue(info.selectedVisible, 'After collapse: Selected item should be visible');
    });

    it('keeps first fully visible object in view when expanded/collapsed if not scrolled to bottom', () => {
      // Scroll somewhere in the middle, not at the bottom
      const scrollTop = 100;
      scrollTo(scrollTop);               // This also calls refresh
      viewport.setStickToBottom(false);  // Explicitly set stick to bottom to false
      viewport.refresh();

      // The layout test uses `viewport.firstVisibleIndex() + 1`.
      const targetIndex = viewport.firstVisibleIndex() + 1;
      assert.isBelow(targetIndex, ITEM_COUNT, 'Target index should be within bounds');

      forceSelectAndFocus(targetIndex);

      let info = getInfo(targetIndex);
      assert.isFalse(info.isAtBottom, 'Initial: Should not be at bottom');
      assert.isFalse(info.shouldStick, 'Initial: Should not stick to bottom');
      assert.isTrue(info.selectedVisible, 'Initial: Selected item should be visible');

      // Expand object
      changeItemHeight(targetIndex, INITIAL_ITEM_HEIGHT + EXPANDED_ITEM_HEIGHT_INCREASE);

      info = getInfo(targetIndex);
      assert.isFalse(info.isAtBottom, 'After expand: Should not be at bottom');
      assert.isFalse(info.shouldStick, 'After expand: Should not stick to bottom');
      assert.isTrue(info.selectedVisible, 'After expand: Selected item should be visible');

      // Collapse object
      changeItemHeight(targetIndex, INITIAL_ITEM_HEIGHT);

      info = getInfo(targetIndex);
      assert.isFalse(info.isAtBottom, 'After collapse: Should not be at bottom');
      assert.isFalse(info.shouldStick, 'After collapse: Should not stick to bottom');
      assert.isTrue(info.selectedVisible, 'After collapse: Selected item should be visible');
    });
  });

  describe('view input', () => {
    function useViewSpy(): sinon.SinonSpy<Parameters<Console.ConsoleViewport.View>, void> {
      const view = sinon.spy(Console.ConsoleViewport.DEFAULT_VIEW);
      viewport = new Console.ConsoleViewport.ConsoleViewport(mockProvider, view);
      viewport.element.style.width = `${viewportWidth}px`;
      viewport.element.style.height = `${viewportHeight}px`;
      renderElementIntoDOM(viewport.element, {allowMultipleChildren: true});
      return view;
    }

    function createViewportElement(height: number) {
      const element = document.createElement('div');
      element.style.height = `${height}px`;
      Object.defineProperty(element, 'offsetHeight', {value: height, configurable: true});
      return {willHide: sinon.spy(), wasShown: sinon.spy(), element: () => element, focusLastChildOrSelf: () => {}};
    }

    it('renders an empty viewport synchronously on construction', () => {
      const view = useViewSpy();
      sinon.assert.calledOnce(view);
      const [input, , target] = view.firstCall.args;
      assert.strictEqual(target, viewport.element);
      assert.deepInclude(input,
                         {items: [], topGapHeight: 0, bottomGapHeight: 0, expandContent: false, contentTabIndex: -1});
      assert.strictEqual(viewport.contentElement(), viewport.element.children[1]);
    });

    it('passes active items, gap heights, and temporary content expansion to the view', () => {
      const view = useViewSpy();
      const items = Array.from({length: 100}, () => createViewportElement(20));
      mockProvider.setItemElements(items);
      setItemsAndRefresh(Array(100).fill(20));
      assert.lengthOf(view.lastCall.args[0].items, 25);
      assert.strictEqual(view.lastCall.args[0].contentTabIndex, 0);

      view.resetHistory();
      scrollTo(1000);
      const expandStates = view.getCalls().map(c => c.args[0].expandContent);
      assert.include(expandStates, true);
      assert.isFalse(expandStates.at(-1));
      assert.strictEqual(view.lastCall.args[0].topGapHeight, 900);
      assert.strictEqual(view.lastCall.args[0].bottomGapHeight, 600);
      sinon.assert.calledOnce(items[0].willHide);
      sinon.assert.calledOnce(items[45].wasShown);
    });

    it('preserves trailing children appended to the viewport element by its owner', () => {
      useViewSpy();
      const prompt = document.createElement('div');
      viewport.element.appendChild(prompt);
      setItemsAndRefresh(Array(100).fill(20));
      scrollTo(1000);
      setItemsAndRefresh(Array(50).fill(20));
      assert.strictEqual(viewport.element.lastElementChild, prompt);
    });
  });

  describe('DOM virtualization and lifecycle', () => {
    const ITEM_HEIGHT = 20;
    const SMALL_COUNT = 3;
    const VISIBLE_COUNT = 10;
    const MAX_ACTIVE_COUNT = 20;

    interface TrackedItem extends Console.ConsoleViewport.ConsoleViewportElement {
      wasShownSpy: sinon.SinonSpy;
      willHideSpy: sinon.SinonSpy;
    }

    function createTrackedItems(count: number, startIndex = 0): TrackedItem[] {
      const items: TrackedItem[] = [];
      for (let i = 0; i < count; ++i) {
        const el = document.createElement('div');
        el.textContent = `Message #${startIndex + i}`;
        el.style.height = `${ITEM_HEIGHT}px`;
        Object.defineProperty(el, 'offsetHeight', {value: ITEM_HEIGHT, configurable: true});
        const wasShownSpy = sinon.spy();
        const willHideSpy = sinon.spy();
        items.push({
          willHide: willHideSpy,
          wasShown: wasShownSpy,
          element: () => el,
          focusLastChildOrSelf: () => {},
          wasShownSpy,
          willHideSpy,
        });
      }
      return items;
    }

    function setTrackedItems(items: TrackedItem[]): void {
      mockProvider.minimumRowHeightValue = ITEM_HEIGHT;
      mockProvider.setItems(Array(items.length).fill(ITEM_HEIGHT));
      mockProvider.setItemElements(items);
      viewport.invalidate();
    }

    it('renders and shows all items when count is smaller than visible viewport', () => {
      const items = createTrackedItems(SMALL_COUNT);
      setTrackedItems(items);
      viewport.forceScrollItemToBeFirst(0);

      assert.strictEqual(viewport.contentElement().childElementCount, SMALL_COUNT);
      assert.isTrue(items.every(item => item.element().isConnected));
      assert.strictEqual(viewport.firstVisibleIndex(), 0);
      assert.strictEqual(viewport.lastVisibleIndex(), SMALL_COUNT - 1);
      for (const item of items) {
        sinon.assert.calledOnce(item.wasShownSpy);
        sinon.assert.notCalled(item.willHideSpy);
      }
    });

    it('renders extra items beyond visible count when within active window', () => {
      const items = createTrackedItems(VISIBLE_COUNT + 1);
      setTrackedItems(items);
      viewport.forceScrollItemToBeFirst(0);

      assert.strictEqual(viewport.contentElement().childElementCount, VISIBLE_COUNT + 1);
      assert.isTrue(items.every(item => item.element().isConnected));
      assert.strictEqual(viewport.firstVisibleIndex(), 0);
      assert.strictEqual(viewport.lastVisibleIndex(), VISIBLE_COUNT - 1);
    });

    it('renders up to max active items in the DOM when scrolled to top', () => {
      const items = createTrackedItems(MAX_ACTIVE_COUNT);
      setTrackedItems(items);
      viewport.forceScrollItemToBeFirst(0);

      assert.strictEqual(viewport.contentElement().childElementCount, MAX_ACTIVE_COUNT);
      assert.isTrue(items.every(item => item.element().isConnected));
      assert.strictEqual(viewport.firstVisibleIndex(), 0);
      assert.strictEqual(viewport.lastVisibleIndex(), VISIBLE_COUNT - 1);
    });

    it('caps rendered DOM items at max active count when total items exceed it', () => {
      const items = createTrackedItems(MAX_ACTIVE_COUNT + SMALL_COUNT);
      setTrackedItems(items);
      viewport.forceScrollItemToBeFirst(0);

      assert.strictEqual(viewport.contentElement().childElementCount, MAX_ACTIVE_COUNT);
      assert.isTrue(items.slice(0, MAX_ACTIVE_COUNT).every(item => item.element().isConnected));
      assert.isTrue(items.slice(MAX_ACTIVE_COUNT).every(item => !item.element().isConnected));
      assert.strictEqual(viewport.firstVisibleIndex(), 0);
      assert.strictEqual(viewport.lastVisibleIndex(), VISIBLE_COUNT - 1);
    });

    it('keeps all items in DOM without show or hide calls when scrolling within partial active window', () => {
      // With 14 items (280px total) in a 200px viewport, scrolling to the bottom sets scrollTop to 80px,
      // which stays within the 100px active buffer above the visible viewport.
      const partialActiveCount = 14;
      const items = createTrackedItems(partialActiveCount);
      setTrackedItems(items);
      viewport.forceScrollItemToBeFirst(0);
      for (const item of items) {
        item.wasShownSpy.resetHistory();
        item.willHideSpy.resetHistory();
      }

      scrollTo(viewport.element.scrollHeight - viewport.element.clientHeight);

      for (const item of items) {
        sinon.assert.notCalled(item.wasShownSpy);
        sinon.assert.notCalled(item.willHideSpy);
      }
      assert.strictEqual(viewport.contentElement().childElementCount, partialActiveCount);
      assert.isTrue(items.every(item => item.element().isConnected));
      assert.strictEqual(viewport.firstVisibleIndex(), 4);
      assert.strictEqual(viewport.lastVisibleIndex(), 13);
    });

    it('adds bottom items and hides top items when scrolling beyond active window', () => {
      const items = createTrackedItems(MAX_ACTIVE_COUNT + 1);
      setTrackedItems(items);
      viewport.forceScrollItemToBeFirst(0);
      assert.isFalse(items[MAX_ACTIVE_COUNT].element().isConnected);
      for (const item of items) {
        item.wasShownSpy.resetHistory();
        item.willHideSpy.resetHistory();
      }

      scrollTo(viewport.element.scrollHeight - viewport.element.clientHeight - 3);

      // At scrollTop = 217px, the 100px active buffer above starts at 118px (index 5), evicting items 0..4.
      for (const item of items.slice(0, 5)) {
        sinon.assert.calledOnce(item.willHideSpy);
        sinon.assert.notCalled(item.wasShownSpy);
        assert.isFalse(item.element().isConnected);
      }
      for (const item of items.slice(5, MAX_ACTIVE_COUNT)) {
        sinon.assert.notCalled(item.wasShownSpy);
        sinon.assert.notCalled(item.willHideSpy);
        assert.isTrue(item.element().isConnected);
      }
      sinon.assert.calledOnce(items[MAX_ACTIVE_COUNT].wasShownSpy);
      sinon.assert.notCalled(items[MAX_ACTIVE_COUNT].willHideSpy);
      assert.isTrue(items[MAX_ACTIVE_COUNT].element().isConnected);
    });

    it('does not reconnect or re-show existing DOM elements when appending items', () => {
      const firstBatch = createTrackedItems(SMALL_COUNT, 0);
      setTrackedItems(firstBatch);

      const addedNodes: Node[] = [];
      const removedNodes: Node[] = [];
      const observer = new MutationObserver(records => {
        for (const record of records) {
          addedNodes.push(...record.addedNodes);
          removedNodes.push(...record.removedNodes);
        }
      });
      observer.observe(viewport.contentElement(), {childList: true});
      try {
        const secondBatch = createTrackedItems(SMALL_COUNT, SMALL_COUNT);
        const allItems = [...firstBatch, ...secondBatch];
        setTrackedItems(allItems);
        observer.takeRecords().forEach(record => {
          addedNodes.push(...record.addedNodes);
          removedNodes.push(...record.removedNodes);
        });

        for (const item of allItems) {
          sinon.assert.calledOnce(item.wasShownSpy);
          sinon.assert.notCalled(item.willHideSpy);
        }
        // Lit adds comment markers for the new parts; only elements matter here.
        assert.isEmpty(removedNodes.filter(node => node instanceof Element));
        assert.deepEqual(addedNodes.filter(node => node instanceof Element), secondBatch.map(item => item.element()));
      } finally {
        observer.disconnect();
      }
    });

    it('reorders existing DOM elements without firing wasShown or willHide', () => {
      const items = createTrackedItems(SMALL_COUNT);
      setTrackedItems(items);
      for (const item of items) {
        item.wasShownSpy.resetHistory();
        item.willHideSpy.resetHistory();
      }

      const reordered = [items[1], items[0], items[2]];
      setTrackedItems(reordered);

      for (const item of items) {
        sinon.assert.notCalled(item.wasShownSpy);
        sinon.assert.notCalled(item.willHideSpy);
      }
      assert.deepEqual(Array.from(viewport.contentElement().children), reordered.map(item => item.element()));
    });
  });

  describe('view', () => {
    function renderView(overrides: Partial<Console.ConsoleViewport.ViewInput> = {}) {
      const target = document.createElement('div');
      renderElementIntoDOM(target, {allowMultipleChildren: true});
      const output: Console.ConsoleViewport.ViewOutput = {};
      const input: Console.ConsoleViewport.ViewInput = {
        topGapHeight: 0,
        bottomGapHeight: 0,
        expandContent: false,
        contentTabIndex: -1,
        items: [],
        onScroll: () => {},
        onCopy: () => null,
        onDragStart: () => null,
        onFocusIn: () => {},
        onFocusOut: () => {},
        onKeyDown: () => false,
        ...overrides,
      };
      Console.ConsoleViewport.DEFAULT_VIEW(input, output, target);
      return {target, output};
    }

    it('renders gaps and content element tabindex', () => {
      const {target} = renderView({topGapHeight: 10, bottomGapHeight: 20, contentTabIndex: 0});
      const [topGap, content, bottomGap] = target.children as HTMLCollectionOf<HTMLElement>;
      assert.strictEqual(content.getAttribute('tabindex'), '0');
      assert.strictEqual(topGap.style.height, '10px');
      assert.strictEqual(bottomGap.style.height, '20px');
    });

    it('checks whether a range intersects a gap', () => {
      const {target, output} = renderView({topGapHeight: 10, bottomGapHeight: 20});
      const [topGap] = target.children as HTMLCollectionOf<HTMLElement>;
      const range = document.createRange();
      range.selectNodeContents(topGap);
      assert.isTrue(output.rangeIntersectsGap?.(range, 'top'));
      assert.isFalse(output.rangeIntersectsGap?.(range, 'bottom'));
    });

    it('sets selection base and extent across gap endpoints', () => {
      const {target, output} = renderView({topGapHeight: 10, bottomGapHeight: 20});
      const [topGap, , bottomGap] = target.children as HTMLCollectionOf<HTMLElement>;
      const selection = sinon.createStubInstance(window.Selection);
      output.setSelectionBaseAndExtent?.(selection, {gap: 'top', atEnd: false}, {gap: 'bottom', atEnd: true});
      sinon.assert.calledOnceWithExactly(selection.setBaseAndExtent, topGap, 0, bottomGap, 1);
    });

    it('keeps surviving item elements in place without dropping focus', () => {
      const mk = (t: string): Console.ConsoleViewport.ConsoleViewportElement => {
        const el = document.createElement('div');
        el.tabIndex = -1;
        el.textContent = t;
        return {willHide: () => {}, wasShown: () => {}, element: () => el, focusLastChildOrSelf: () => {}};
      };
      const [a, b, c, d] = ['a', 'b', 'c', 'd'].map(mk);
      const {target, output} = renderView({items: [a, b, c]});
      b.element().focus();
      assert.strictEqual(document.activeElement, b.element());
      Console.ConsoleViewport.DEFAULT_VIEW({
        topGapHeight: 0,
        bottomGapHeight: 0,
        expandContent: false,
        contentTabIndex: -1,
        items: [b, c, d],
        onScroll: () => {},
        onCopy: () => null,
        onDragStart: () => null,
        onFocusIn: () => {},
        onFocusOut: () => {},
        onKeyDown: () => false,
      },
                                           output, target);
      assert.strictEqual(document.activeElement, b.element());
      assert.isFalse(a.element().isConnected);
    });

    it('forwards scroll events', () => {
      const onScroll = sinon.spy();
      const {target} = renderView({onScroll});
      target.dispatchEvent(new Event('scroll'));
      sinon.assert.calledOnce(onScroll);
    });

    it('forwards focusin events', () => {
      const onFocusIn = sinon.spy();
      const {target} = renderView({onFocusIn});
      const content = target.children[1] as HTMLElement;
      const outside = document.createElement('div');
      content.dispatchEvent(new FocusEvent('focusin', {relatedTarget: outside}));
      sinon.assert.calledOnceWithExactly(onFocusIn, -1, true, true);
    });

    it('forwards focusout events', () => {
      const onFocusOut = sinon.spy();
      const {target} = renderView({onFocusOut});
      const content = target.children[1] as HTMLElement;
      const outside = document.createElement('div');
      content.dispatchEvent(new FocusEvent('focusout', {relatedTarget: outside}));
      sinon.assert.calledOnceWithExactly(onFocusOut, true);
    });

    it('forwards keydown events and prevents default when handled', () => {
      const onKeyDown = sinon.stub<[string, boolean], boolean>().callsFake(k => k === 'ArrowUp');
      const {target} = renderView({onKeyDown});
      const content = target.children[1] as HTMLElement;
      const handled = new KeyboardEvent('keydown', {key: 'ArrowUp', shiftKey: true, cancelable: true});
      content.dispatchEvent(handled);
      assert.isTrue(handled.defaultPrevented);
    });

    it('populates clipboard data from presenter onCopy callback', () => {
      const {target} = renderView({onCopy: () => ({plainText: 'copied'})});
      const copy = new ClipboardEvent('copy', {clipboardData: new DataTransfer(), cancelable: true});
      target.dispatchEvent(copy);
      assert.isTrue(copy.defaultPrevented);
      assert.strictEqual(copy.clipboardData?.getData('text/plain'), 'copied');
    });

    it('populates drag data from presenter onDragStart callback', () => {
      const {target} = renderView({onDragStart: () => 'dragged'});
      const drag = new DragEvent('dragstart', {dataTransfer: new DataTransfer()});
      target.dispatchEvent(drag);
      assert.strictEqual(drag.dataTransfer?.getData('text/plain'), 'dragged');
    });
  });

  describe('selection', () => {
    const ITEM_HEIGHT = 20;
    const MESSAGES_COUNT = 150;
    const MIDDLE_MESSAGE = MESSAGES_COUNT / 2;
    const MINIMUM_VIEWPORT_MESSAGES_COUNT = 10;
    let items: Console.ConsoleViewport.ConsoleViewportElement[];

    function createMessageItems(count: number): Console.ConsoleViewport.ConsoleViewportElement[] {
      const items: Console.ConsoleViewport.ConsoleViewportElement[] = [];
      for (let i = 0; i < count; ++i) {
        const el = document.createElement('div');
        el.style.height = `${ITEM_HEIGHT}px`;
        Object.defineProperty(el, 'offsetHeight', {value: ITEM_HEIGHT, configurable: true});
        if (i === count - 1) {
          const link = document.createElement('span');
          link.textContent = 'console-viewport-selection.js:19';
          const blueSpan = document.createElement('span');
          blueSpan.style.color = 'blue';
          blueSpan.textContent = 'world';
          el.append(link, document.createTextNode(' hello '), blueSpan);
        } else {
          const link = document.createElement('span');
          link.textContent = 'console-viewport-selection.js:18';
          el.append(link, document.createTextNode(` Message #${i}`));
        }
        items.push({
          willHide: () => {},
          wasShown: () => {},
          element: () => el,
          focusLastChildOrSelf: () => {},
        });
      }
      return items;
    }

    function populateConsoleViewport(): Console.ConsoleViewport.ConsoleViewportElement[] {
      const createdItems = createMessageItems(MESSAGES_COUNT);
      mockProvider.minimumRowHeightValue = ITEM_HEIGHT;
      mockProvider.setItems(Array(MESSAGES_COUNT).fill(ITEM_HEIGHT));
      mockProvider.setItemElements(createdItems);
      viewport.invalidate();
      return createdItems;
    }

    function selectionContainerAndOffset(container: Node, offset: number): {container: Node, offset: number} {
      const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
      let charCount = 0;
      let node = walker.nextNode();
      while (node) {
        const length = node.textContent?.length ?? 0;
        if (charCount + length >= offset) {
          return {container: node, offset: offset - charCount};
        }
        charCount += length;
        node = walker.nextNode();
      }
      throw new Error(`Could not resolve text offset ${offset} inside node`);
    }

    function selectMessages(fromMessage: number, fromTextOffset: number, toMessage: number,
                            toTextOffset: number): void {
      assert.isAtMost(Math.abs(toMessage - fromMessage), MINIMUM_VIEWPORT_MESSAGES_COUNT);
      viewport.forceScrollItemToBeFirst(Math.min(fromMessage, toMessage));
      const fromElement = viewport.renderedElementAt(fromMessage);
      const toElement = viewport.renderedElementAt(toMessage);
      assert.exists(fromElement);
      assert.exists(toElement);
      const from = selectionContainerAndOffset(fromElement, fromTextOffset);
      const to = selectionContainerAndOffset(toElement, toTextOffset);
      const selection = window.getSelection();
      assert.exists(selection);
      selection.setBaseAndExtent(from.container, from.offset, to.container, to.offset);
      viewport.refresh();
    }

    function emulateShiftClickOnMessage(messageIndex: number): void {
      viewport.refresh();
      const selection = window.getSelection();
      assert.exists(selection);
      assert.isAbove(selection.rangeCount, 0);
      assert.exists(selection.anchorNode);
      viewport.forceScrollItemToBeFirst(Math.max(messageIndex - MINIMUM_VIEWPORT_MESSAGES_COUNT / 2, 0));
      const element = items[messageIndex].element();
      assert.isTrue(element.isConnected);
      selection.setBaseAndExtent(selection.anchorNode, selection.anchorOffset, element, 0);
      viewport.refresh();
    }

    function copySelectedText(): string {
      viewport.refresh();
      const clipboardData = new DataTransfer();
      const copyEvent = new ClipboardEvent('copy', {bubbles: true, cancelable: true, clipboardData});
      viewport.element.dispatchEvent(copyEvent);
      return clipboardData.getData('text/plain');
    }

    function expectedMessageSlice(startItem: number, startOffset: number, endItem: number, endOffset: number): string {
      const lines: string[] = [];
      for (let i = startItem; i <= endItem; ++i) {
        lines.push(`console-viewport-selection.js:18 Message #${i}`);
      }
      lines[lines.length - 1] = lines[lines.length - 1].substring(0, endOffset);
      lines[0] = lines[0].substring(startOffset);
      return lines.join('\n');
    }

    function assertSelectionEndpoints(
        anchorItem: {item: number, offset: number}|'top-gap-start'|'top-gap-end'|'bottom-gap-start'|'bottom-gap-end',
        headItem: {item: number, offset: number}|'top-gap-start'|'top-gap-end'|'bottom-gap-start'|'bottom-gap-end',
        ): void {
      const selection = window.getSelection();
      assert.exists(selection);
      assert.strictEqual(selection.rangeCount, 1);
      const topGap = viewport.element.children[0];
      const bottomGap = viewport.element.children[2];

      const check =
          (actualNode: Node|null, actualOffset: number,
           expected: {item: number, offset: number}|'top-gap-start'|'top-gap-end'|'bottom-gap-start'|'bottom-gap-end',
           label: string) => {
            if (expected === 'top-gap-start') {
              assert.strictEqual(actualNode, topGap, `${label} node should be topGap`);
              assert.strictEqual(actualOffset, 0, `${label} offset`);
            } else if (expected === 'top-gap-end') {
              assert.strictEqual(actualNode, topGap, `${label} node should be topGap`);
              assert.strictEqual(actualOffset, topGap.childNodes.length, `${label} offset`);
            } else if (expected === 'bottom-gap-start') {
              assert.strictEqual(actualNode, bottomGap, `${label} node should be bottomGap`);
              assert.strictEqual(actualOffset, 0, `${label} offset`);
            } else if (expected === 'bottom-gap-end') {
              assert.strictEqual(actualNode, bottomGap, `${label} node should be bottomGap`);
              assert.strictEqual(actualOffset, bottomGap.childNodes.length, `${label} offset`);
            } else {
              const itemEl = items[expected.item].element();
              assert.isTrue(itemEl.contains(actualNode), `${label} should be inside item #${expected.item}`);
              assert.strictEqual(actualOffset, expected.offset, `${label} offset`);
            }
          };

      check(selection.anchorNode, selection.anchorOffset, anchorItem, 'anchor');
      check(selection.focusNode, selection.focusOffset, headItem, 'head');
    }

    beforeEach(() => {
      items = populateConsoleViewport();
    });

    afterEach(() => {
      window.getSelection()?.removeAllRanges();
    });

    it('copies single-line forward selection text', () => {
      viewport.forceScrollItemToBeFirst(0);
      assert.strictEqual(viewport.lastVisibleIndex() - viewport.firstVisibleIndex() + 1,
                         MINIMUM_VIEWPORT_MESSAGES_COUNT);

      selectMessages(MIDDLE_MESSAGE, 2, MIDDLE_MESSAGE, 7);
      assert.strictEqual(copySelectedText(), 'nsole');
    });

    it('copies single-line reversed selection text', () => {
      selectMessages(MIDDLE_MESSAGE, 7, MIDDLE_MESSAGE, 2);
      assert.strictEqual(copySelectedText(), 'nsole');
    });

    it('copies multi-line selection text across messages', () => {
      selectMessages(MIDDLE_MESSAGE - 1, 4, MIDDLE_MESSAGE + 1, 7);
      assert.strictEqual(copySelectedText(),
                         'ole-viewport-selection.js:18 Message #74\n' +
                             'console-viewport-selection.js:18 Message #75\n' +
                             'console');
    });

    it('tracks visible forward selection endpoints', () => {
      // testSimpleVisibleSelection: anchor = {item: 72, offset: 6}, head = {item: 77, offset: 6}
      selectMessages(MIDDLE_MESSAGE - 3, 6, MIDDLE_MESSAGE + 2, 6);
      assertSelectionEndpoints({item: 72, offset: 6}, {item: 77, offset: 6});
      assert.strictEqual(copySelectedText(), expectedMessageSlice(72, 6, 77, 6));
    });

    it('preserves forward selection when partially scrolled up', () => {
      selectMessages(MIDDLE_MESSAGE - 3, 6, MIDDLE_MESSAGE + 2, 6);
      viewport.forceScrollItemToBeFirst(MIDDLE_MESSAGE);
      assertSelectionEndpoints({item: 72, offset: 6}, {item: 77, offset: 6});
      assert.strictEqual(copySelectedText(), expectedMessageSlice(72, 6, 77, 6));
    });

    it('preserves forward selection when partially scrolled down', () => {
      selectMessages(MIDDLE_MESSAGE - 3, 6, MIDDLE_MESSAGE + 2, 6);
      viewport.forceScrollItemToBeLast(MIDDLE_MESSAGE);
      assertSelectionEndpoints({item: 72, offset: 6}, {item: 77, offset: 6});
      assert.strictEqual(copySelectedText(), expectedMessageSlice(72, 6, 77, 6));
    });

    it('clamps forward selection to bottom gap when scrolled above selection', () => {
      selectMessages(MIDDLE_MESSAGE - 3, 6, MIDDLE_MESSAGE + 2, 6);
      viewport.forceScrollItemToBeFirst(0);
      assertSelectionEndpoints('bottom-gap-start', 'bottom-gap-end');
      assert.strictEqual(copySelectedText(), expectedMessageSlice(72, 6, 77, 6));
    });

    it('clamps forward selection to top gap when scrolled below selection', () => {
      selectMessages(MIDDLE_MESSAGE - 3, 6, MIDDLE_MESSAGE + 2, 6);
      viewport.setStickToBottom(true);
      viewport.refresh();
      assert.strictEqual(viewport.lastVisibleIndex(), MESSAGES_COUNT - 1);
      assertSelectionEndpoints('top-gap-start', 'top-gap-end');
      assert.strictEqual(copySelectedText(), expectedMessageSlice(72, 6, 77, 6));
    });

    it('extends forward selection upward on shift-click above selection', () => {
      selectMessages(MIDDLE_MESSAGE - 3, 6, MIDDLE_MESSAGE + 2, 6);
      // testShiftClickSelectionOver: anchor = {item: 72, offset: 6}, head = {item: 10, offset: 0}
      emulateShiftClickOnMessage(MINIMUM_VIEWPORT_MESSAGES_COUNT);
      assertSelectionEndpoints('bottom-gap-end', {item: 10, offset: 0});
      assert.strictEqual(copySelectedText(), expectedMessageSlice(10, 0, 72, 6));
    });

    it('extends forward selection downward on shift-click below selection', () => {
      selectMessages(MIDDLE_MESSAGE - 3, 6, MIDDLE_MESSAGE + 2, 6);
      // testShiftClickSelectionBelow: anchor = {item: 72, offset: 6}, head = {item: 140, offset: 0}
      emulateShiftClickOnMessage(MESSAGES_COUNT - MINIMUM_VIEWPORT_MESSAGES_COUNT);
      assertSelectionEndpoints('top-gap-start', {item: 140, offset: 0});
      assert.strictEqual(copySelectedText(), expectedMessageSlice(72, 6, 140, 0));
    });

    it('keeps selection cleared across scrolling after removing all ranges', () => {
      selectMessages(MIDDLE_MESSAGE - 3, 6, MIDDLE_MESSAGE + 2, 6);
      assertSelectionEndpoints({item: 72, offset: 6}, {item: 77, offset: 6});

      // testRemoveSelection: anchor = null, head = null
      const selection = window.getSelection();
      assert.exists(selection);
      selection.removeAllRanges();
      viewport.refresh();
      assert.strictEqual(selection.rangeCount, 0);
      assert.strictEqual(copySelectedText(), '');
      viewport.forceScrollItemToBeFirst(72);
      assert.strictEqual(selection.rangeCount, 0);
    });

    it('tracks visible reversed selection endpoints', () => {
      // testReversedVisibleSelection: anchor = {item: 76, offset: 6}, head = {item: 71, offset: 6}
      selectMessages(MIDDLE_MESSAGE + 1, 6, MIDDLE_MESSAGE - 4, 6);
      assertSelectionEndpoints({item: 76, offset: 6}, {item: 71, offset: 6});
      assert.strictEqual(copySelectedText(), expectedMessageSlice(71, 6, 76, 6));
    });

    it('clamps reversed selection to bottom gap when scrolled above selection', () => {
      selectMessages(MIDDLE_MESSAGE + 1, 6, MIDDLE_MESSAGE - 4, 6);
      // Reversed selection maps anchor to end of gap and head to start.
      viewport.forceScrollItemToBeFirst(0);
      assertSelectionEndpoints('bottom-gap-end', 'bottom-gap-start');
      assert.strictEqual(copySelectedText(), expectedMessageSlice(71, 6, 76, 6));
    });

    it('extends reversed selection upward on shift-click above selection', () => {
      selectMessages(MIDDLE_MESSAGE + 1, 6, MIDDLE_MESSAGE - 4, 6);
      // testShiftClickReversedSelectionOver: anchor = {item: 76, offset: 6}, head = {item: 10, offset: 0}
      emulateShiftClickOnMessage(MINIMUM_VIEWPORT_MESSAGES_COUNT);
      assertSelectionEndpoints('bottom-gap-end', {item: 10, offset: 0});
      assert.strictEqual(copySelectedText(), expectedMessageSlice(10, 0, 76, 6));
    });

    it('extends reversed selection downward on shift-click below selection', () => {
      selectMessages(MIDDLE_MESSAGE + 1, 6, MIDDLE_MESSAGE - 4, 6);
      // testShiftClickReversedSelectionBelow: anchor = {item: 76, offset: 6}, head = {item: 140, offset: 0}
      emulateShiftClickOnMessage(MESSAGES_COUNT - MINIMUM_VIEWPORT_MESSAGES_COUNT);
      assertSelectionEndpoints('top-gap-start', {item: 140, offset: 0});
      assert.strictEqual(copySelectedText(), expectedMessageSlice(76, 6, 140, 0));
    });

    it('handles zero-offset selection on a nested inline span element', () => {
      viewport.forceScrollItemToBeLast(MESSAGES_COUNT - 1);
      const lastMessageElement = viewport.renderedElementAt(MESSAGES_COUNT - 1);
      assert.exists(lastMessageElement);
      assert.strictEqual(lastMessageElement, items[MESSAGES_COUNT - 1].element());

      const blueSpan =
          Array.from(lastMessageElement.querySelectorAll('span')).find(span => span.textContent === 'world');
      assert.exists(blueSpan);

      const selection = window.getSelection();
      assert.exists(selection);
      selection.setBaseAndExtent(blueSpan, 0, blueSpan, blueSpan.childNodes.length);
      assert.strictEqual(copySelectedText(), 'world');
    });

    it('handles selection endpoints with non-text container elements', () => {
      viewport.forceScrollItemToBeFirst(0);

      const nonTextNodeBase = items[1].element();
      const nonTextNodeExtent = items[2].element();
      const textNodeBase = selectionContainerAndOffset(nonTextNodeBase, 0).container;
      const textNodeExtent = selectionContainerAndOffset(nonTextNodeExtent, 0).container;

      const selection = window.getSelection();
      assert.exists(selection);

      selection.setBaseAndExtent(nonTextNodeBase, 0, nonTextNodeExtent, 0);
      assert.strictEqual(copySelectedText(), 'console-viewport-selection.js:18 Message #1\n');

      selection.setBaseAndExtent(textNodeBase, 0, nonTextNodeExtent, 0);
      assert.strictEqual(copySelectedText(), 'console-viewport-selection.js:18 Message #1\n');

      selection.setBaseAndExtent(nonTextNodeBase, 0, textNodeExtent, 0);
      assert.strictEqual(copySelectedText(), 'console-viewport-selection.js:18 Message #1\n');
    });
  });
});

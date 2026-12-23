// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import {findMenuItemWithLabel, getContextMenuForElement} from '../../testing/ContextMenuHelpers.js';
import {assertScreenshot, doubleRaf, raf, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {html, type LitTemplate, nothing, render} from '../../ui/lit/lit.js';

import * as UI from './legacy.js';

describe('TabbedPane', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  let tabbedPane: UI.TabbedPane.TabbedPane;

  /**
   * A simple widget class that can receive focus.
   */
  class FocusableWidget extends UI.Widget.Widget {
    constructor(name: string) {
      super();
      this.element.tabIndex = -1;  // Make it focusable
      this.element.textContent = name;
      this.setDefaultFocusedElement(this.element);
    }
  }

  /**
   * This hook runs before each test case (`it(...)`).
   * It sets up a new TabbedPane and populates it with 10 tabs.
   */
  beforeEach(async () => {
    tabbedPane = new UI.TabbedPane.TabbedPane();
    tabbedPane.markAsRoot();

    for (let i = 0; i < 10; i++) {
      tabbedPane.appendTab(i.toString(), `Tab ${i}`, new FocusableWidget(`Widget ${i}`));
    }
    renderElementIntoDOM(tabbedPane);
    await doubleRaf();
  });

  const dispatchKeyEvent = (key: string) => {
    const activeElement = UI.DOMUtilities.deepActiveElement(document);
    if (activeElement) {
      activeElement.dispatchEvent(new KeyboardEvent('keydown', {key, bubbles: true, cancelable: true}));
    }
  };

  const getFocusedElementText = () => {
    const activeElement = UI.DOMUtilities.deepActiveElement(document);
    return activeElement ? activeElement.textContent : null;
  };

  it('should navigate between tabs using arrow keys and wrap around', async () => {
    // Focus the first tab to start the test.
    tabbedPane.selectTab('0');
    tabbedPane.focusSelectedTabHeader();
    await raf();

    assert.strictEqual(getFocusedElementText(), 'Tab 0', 'Initial focus should be on Tab 0');

    // Move right to the next tab.
    dispatchKeyEvent('ArrowRight');
    assert.strictEqual(getFocusedElementText(), 'Tab 1', 'Focus should move to Tab 1');

    // Move to the last tab.
    for (let i = 2; i <= 9; i++) {
      dispatchKeyEvent('ArrowRight');
    }
    assert.strictEqual(getFocusedElementText(), 'Tab 9', 'Focus should be on the last tab');

    // Wrap around to the first tab when moving right from the last tab.
    dispatchKeyEvent('ArrowRight');
    assert.strictEqual(getFocusedElementText(), 'Tab 0', 'Focus should wrap around to Tab 0');

    // Wrap around to the last tab when moving left from the first tab.
    dispatchKeyEvent('ArrowLeft');
    assert.strictEqual(getFocusedElementText(), 'Tab 9', 'Focus should wrap around to Tab 9 on left arrow');
  });

  it('should focus the widget content when Enter is pressed on a tab', () => {
    // Start with the second tab focused.
    tabbedPane.selectTab('1');
    tabbedPane.focusSelectedTabHeader();
    assert.strictEqual(getFocusedElementText(), 'Tab 1', 'Initial focus should be on Tab 1');

    // Press 'Enter' to focus the widget inside the tab's view.
    dispatchKeyEvent('Enter');
    assert.strictEqual(getFocusedElementText(), 'Widget 1', 'Focus should move to Widget 1');

    // For the next step, manually re-focus the tab element, as the user would via Shift+Tab.
    tabbedPane.focusSelectedTabHeader();
    assert.strictEqual(getFocusedElementText(), 'Tab 1', 'Focus returned to Tab 1');

    // Move left to Tab 0.
    dispatchKeyEvent('ArrowLeft');
    assert.strictEqual(getFocusedElementText(), 'Tab 0', 'Focus should move to Tab 0');

    // Press 'Enter' to focus the widget in the first tab.
    dispatchKeyEvent('Enter');
    assert.strictEqual(getFocusedElementText(), 'Widget 0', 'Focus should move to Widget 0');
  });

  it('places role="tab" on the focusable tab element, not on a child', () => {
    // The ARIA tabs pattern requires the focusable, selectable element to have
    // role="tab" as a direct child of role="tablist". Otherwise screen readers
    // announce the focused element by its container role (e.g. "group") instead
    // of "tab". See https://www.w3.org/WAI/ARIA/apg/patterns/tabs/
    tabbedPane.selectTab('0');
    tabbedPane.focusSelectedTabHeader();

    const focused = UI.DOMUtilities.deepActiveElement(document) as HTMLElement;
    assert.strictEqual(focused.getAttribute('role'), 'tab');
    assert.strictEqual(focused.getAttribute('aria-selected'), 'true');
    assert.strictEqual(focused.getAttribute('aria-label'), 'Tab 0');
    assert.strictEqual((focused.parentElement as HTMLElement).getAttribute('role'), 'tablist');
    assert.isNull(focused.querySelector('[role="tab"]'), 'role="tab" should not also appear on a descendant element');
  });

  it('moveTab reorders the tab and dispatches TabOrderChanged', () => {
    const events: string[] = [];
    tabbedPane.addEventListener(UI.TabbedPane.Events.TabOrderChanged,
                                (event: {data: {tabId: string}}) => events.push(event.data.tabId));

    tabbedPane.moveTab('5', 1);

    assert.deepEqual(tabbedPane.tabIds(), ['0', '5', '1', '2', '3', '4', '6', '7', '8', '9']);
    assert.deepEqual(events, ['5']);
  });

  it('moveTab places the tab at the requested final index when moving to a higher index', () => {
    // Regression test: `newIndex` is the final position. Move tab "1"
    // (originally at index 1) to final index 5; it must end up at
    // index 5, not at index 4 (which would be the result of an
    // off-by-one decrement after splice).
    tabbedPane.moveTab('1', 5);
    assert.deepEqual(tabbedPane.tabIds(), ['0', '2', '3', '4', '5', '1', '6', '7', '8', '9']);

    // Also exercise moving to the very last position.
    tabbedPane.moveTab('0', 9);
    assert.deepEqual(tabbedPane.tabIds(), ['2', '3', '4', '5', '1', '6', '7', '8', '9', '0']);
  });

  it('moveTab is a no-op when target equals current index', () => {
    const events: string[] = [];
    tabbedPane.addEventListener(UI.TabbedPane.Events.TabOrderChanged,
                                (event: {data: {tabId: string}}) => events.push(event.data.tabId));
    const originalOrder = tabbedPane.tabIds();

    tabbedPane.moveTab('3', 3);

    assert.deepEqual(tabbedPane.tabIds(), originalOrder);
    assert.deepEqual(events, []);
  });

  it('moveTab reorders even for currently-detached (overflowed) tabs', () => {
    // Simulate overflow on tab "9" by detaching its tabElement and clearing
    // the `shown` flag — same end state as `hideTabElement`.
    const tab9 = tabbedPane.tabsById.get('9');
    assert.exists(tab9);
    tab9!.tabElement.remove();
    tab9!.shown = false;

    tabbedPane.moveTab('9', 0);
    assert.deepEqual(tabbedPane.tabIds(), ['9', '0', '1', '2', '3', '4', '5', '6', '7', '8']);
  });

  it('moveTab reorders the tab in the DOM when the moved tab is currently visible', async () => {
    tabbedPane.moveTab('7', 1);
    // DOM reordering is reconciled declaratively in the next update tick.
    await doubleRaf();

    // The internal model and the DOM order of visible tabs must agree.
    assert.deepEqual(tabbedPane.tabIds(), ['0', '7', '1', '2', '3', '4', '5', '6', '8', '9']);
    const domOrder = Array.from(tabbedPane.tabsElement.children).map(el => el.id.replace(/^tab-/, ''));
    assert.deepEqual(domOrder, ['0', '7', '1', '2', '3', '4', '5', '6', '8', '9']);
  });

  it('does not keep a reference to the last selected tab after it is closed', () => {
    tabbedPane.selectTab('9');
    assert.exists((tabbedPane as unknown as {lastSelectedOverflowTab?: unknown}).lastSelectedOverflowTab);

    tabbedPane.closeTabs(tabbedPane.tabIds());

    assert.isUndefined((tabbedPane as unknown as {lastSelectedOverflowTab?: unknown}).lastSelectedOverflowTab);
  });

  it('only listens to zoom changes while shown', () => {
    const zoomManager = UI.ZoomManager.ZoomManager.instance();
    assert.isTrue(zoomManager.hasEventListeners(UI.ZoomManager.Events.ZOOM_CHANGED));

    tabbedPane.detach();
    const hiddenTabbedPane = new UI.TabbedPane.TabbedPane();
    assert.isFalse(hiddenTabbedPane.isShowing());
    assert.isFalse(zoomManager.hasEventListeners(UI.ZoomManager.Events.ZOOM_CHANGED));

    renderElementIntoDOM(tabbedPane);
    assert.isTrue(zoomManager.hasEventListeners(UI.ZoomManager.Events.ZOOM_CHANGED));
  });

  it('re-measures the tabs when shown again', async () => {
    tabbedPane.detach();
    // The zoom factor might have changed while the pane was hidden.
    (tabbedPane as unknown as {measuredDropDownButtonWidth: number}).measuredDropDownButtonWidth = 999;

    renderElementIntoDOM(tabbedPane);
    await tabbedPane.updateComplete;

    assert.notStrictEqual((tabbedPane as unknown as {measuredDropDownButtonWidth?: number}).measuredDropDownButtonWidth,
                          999);
  });
});

describe('TabbedPaneElement', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  it('creates tabs from slot elements', async () => {
    const container = document.createElement('div');
    renderElementIntoDOM(container);
    render(html`
      <devtools-tabbed-pane>
        <div id="tab1" title="Tab 1">Content 1</div>
        <div id="tab2" title="Tab 2">Content 2</div>
      </devtools-tabbed-pane>
    `,
           container);

    const tabbedPaneElement = container.querySelector('devtools-tabbed-pane') as UI.TabbedPane.TabbedPaneElement;
    assert.isNotNull(tabbedPaneElement);
    const widget = UI.Widget.Widget.get(tabbedPaneElement) as UI.TabbedPane.TabbedPane;
    assert.isNotNull(widget);

    await raf();  // Wait for slotchange and updateTabs

    assert.lengthOf(widget.tabs, 2);
    assert.strictEqual(widget.tabs[0].id, 'tab1');
    assert.strictEqual(widget.tabs[0].title, 'Tab 1');
    assert.strictEqual(widget.tabs[1].id, 'tab2');
    assert.strictEqual(widget.tabs[1].title, 'Tab 2');
  });

  it('creates tabs with label, tab-tooltip, and falls back to title', async () => {
    const container = document.createElement('div');
    renderElementIntoDOM(container);
    render(html`
      <devtools-tabbed-pane>
        <div id="tab1" label="Tab 1" tab-tooltip="Tooltip 1">Content 1</div>
        <div id="tab2" title="Fallback Tab 2">Content 2</div>
      </devtools-tabbed-pane>
    `,
           container);

    const tabbedPaneElement = container.querySelector('devtools-tabbed-pane') as UI.TabbedPane.TabbedPaneElement;
    assert.isNotNull(tabbedPaneElement);
    const widget = UI.Widget.Widget.get(tabbedPaneElement) as UI.TabbedPane.TabbedPane;
    assert.isNotNull(widget);

    await raf();  // Wait for slotchange and updateTabs

    assert.lengthOf(widget.tabs, 2);
    assert.strictEqual(widget.tabs[0].id, 'tab1');
    assert.strictEqual(widget.tabs[0].title, 'Tab 1');
    assert.strictEqual(widget.tabs[0].tabTooltip, 'Tooltip 1');
    assert.strictEqual(widget.tabsById.get('tab1')?.tooltip, 'Tooltip 1');
    assert.strictEqual(
        widget.tabsById.get('tab1')?.tabElement.querySelector('.tabbed-pane-header-tab-title')?.getAttribute('title'),
        'Tooltip 1');
    assert.strictEqual(widget.tabs[1].id, 'tab2');
    assert.strictEqual(widget.tabs[1].title, 'Fallback Tab 2');
    assert.isUndefined(widget.tabs[1].tabTooltip);
    assert.isUndefined(widget.tabsById.get('tab2')?.tooltip);
  });

  it('creates tabs with selected and disabled attributes', async () => {
    const container = document.createElement('div');
    renderElementIntoDOM(container);
    render(html`
      <devtools-tabbed-pane>
        <div id="tab1" title="Tab 1" disabled>Content 1</div>
        <div id="tab2" title="Tab 2" selected>Content 2</div>
      </devtools-tabbed-pane>
    `,
           container);

    const tabbedPaneElement = container.querySelector('devtools-tabbed-pane') as UI.TabbedPane.TabbedPaneElement;
    assert.isNotNull(tabbedPaneElement);
    const widget = UI.Widget.Widget.get(tabbedPaneElement) as UI.TabbedPane.TabbedPane;
    assert.isNotNull(widget);

    await raf();  // Wait for slotchange and updateTabs

    assert.lengthOf(widget.tabs, 2);
    assert.isFalse(widget.tabIsEnabled('tab1'));
    assert.isTrue(widget.tabIsEnabled('tab2'));
    assert.strictEqual(widget.selectedTabId, 'tab2');
  });

  it('creates tabs with jslogcontext', async () => {
    const container = document.createElement('div');
    renderElementIntoDOM(container);
    render(html`
      <devtools-tabbed-pane>
        <div id="tab1" title="Tab 1" jslogcontext="log1">Content 1</div>
      </devtools-tabbed-pane>
    `,
           container);

    const tabbedPaneElement = container.querySelector('devtools-tabbed-pane') as UI.TabbedPane.TabbedPaneElement;
    assert.isNotNull(tabbedPaneElement);
    const widget = UI.Widget.Widget.get(tabbedPaneElement) as UI.TabbedPane.TabbedPane;
    assert.isNotNull(widget);

    await raf();

    assert.strictEqual(widget.tabs[0].jslogContext, 'log1');
  });

  it('updates tabs when attributes change', async () => {
    const container = document.createElement('div');
    renderElementIntoDOM(container);
    render(html`
      <devtools-tabbed-pane>
        <div id="tab1" title="Tab 1">Content 1</div>
      </devtools-tabbed-pane>
    `,
           container);

    const tabbedPaneElement = container.querySelector('devtools-tabbed-pane') as UI.TabbedPane.TabbedPaneElement;
    const widget = UI.Widget.Widget.get(tabbedPaneElement) as UI.TabbedPane.TabbedPane;
    await raf();

    const tabElement = container.querySelector('#tab1') as HTMLElement;
    tabElement.setAttribute('title', 'Updated Tab 1');

    // The MutationObserver callback runs in a microtask that the mutation above already queued.
    await Promise.resolve();

    assert.strictEqual(widget.tabs[0].title, 'Updated Tab 1');
  });

  it('updates tabs when label and tab-tooltip attributes change', async () => {
    const container = document.createElement('div');
    renderElementIntoDOM(container);
    render(html`
      <devtools-tabbed-pane>
        <div id="tab1" label="Tab 1" tab-tooltip="Initial Tooltip">Content 1</div>
      </devtools-tabbed-pane>
    `,
           container);

    const tabbedPaneElement = container.querySelector('devtools-tabbed-pane') as UI.TabbedPane.TabbedPaneElement;
    const widget = UI.Widget.Widget.get(tabbedPaneElement) as UI.TabbedPane.TabbedPane;
    await raf();

    const tabElement = container.querySelector('#tab1') as HTMLElement;
    tabElement.setAttribute('label', 'Updated Tab 1');
    tabElement.setAttribute('tab-tooltip', 'Updated Tooltip');

    // The MutationObserver callback runs in a microtask that the mutation above already queued.
    await Promise.resolve();

    assert.strictEqual(widget.tabs[0].title, 'Updated Tab 1');
    assert.strictEqual(widget.tabs[0].tabTooltip, 'Updated Tooltip');
    assert.strictEqual(widget.tabsById.get('tab1')?.tooltip, 'Updated Tooltip');
    assert.strictEqual(
        widget.tabsById.get('tab1')?.tabElement.querySelector('.tabbed-pane-header-tab-title')?.getAttribute('title'),
        'Updated Tooltip');
  });

  it('updates tabs when jslogcontext attribute changes', async () => {
    const container = document.createElement('div');
    renderElementIntoDOM(container);
    render(html`
      <devtools-tabbed-pane>
        <div id="tab1" title="Tab 1">Content 1</div>
      </devtools-tabbed-pane>
    `,
           container);

    const tabbedPaneElement = container.querySelector('devtools-tabbed-pane') as UI.TabbedPane.TabbedPaneElement;
    const widget = UI.Widget.Widget.get(tabbedPaneElement) as UI.TabbedPane.TabbedPane;
    await raf();

    const tabElement = container.querySelector('#tab1') as HTMLElement;
    tabElement.setAttribute('jslogcontext', 'updated-log');

    // The MutationObserver callback runs in a microtask that the mutation above already queued.
    await Promise.resolve();

    assert.strictEqual(widget.tabs[0].jslogContext, 'updated-log');
  });

  it('updates tabs when selected attribute changes', async () => {
    const container = document.createElement('div');
    renderElementIntoDOM(container);
    render(html`
      <devtools-tabbed-pane>
        <div id="tab1" title="Tab 1">Content 1</div>
        <div id="tab2" title="Tab 2">Content 2</div>
      </devtools-tabbed-pane>
    `,
           container);

    const tabbedPaneElement = container.querySelector('devtools-tabbed-pane') as UI.TabbedPane.TabbedPaneElement;
    const widget = UI.Widget.Widget.get(tabbedPaneElement) as UI.TabbedPane.TabbedPane;
    await raf();

    assert.strictEqual(widget.selectedTabId, 'tab1');

    const tab2 = container.querySelector('#tab2') as HTMLElement;
    tab2.setAttribute('selected', '');

    // The MutationObserver callback runs in a microtask that the mutation above already queued.
    await Promise.resolve();

    assert.strictEqual(widget.selectedTabId, 'tab2');
  });

  it('updates tabs when disabled attribute changes', async () => {
    const container = document.createElement('div');
    renderElementIntoDOM(container);
    render(html`
      <devtools-tabbed-pane>
        <div id="tab1" title="Tab 1">Content 1</div>
        <div id="tab2" title="Tab 2">Content 2</div>
      </devtools-tabbed-pane>
    `,
           container);

    const tabbedPaneElement = container.querySelector('devtools-tabbed-pane') as UI.TabbedPane.TabbedPaneElement;
    const widget = UI.Widget.Widget.get(tabbedPaneElement) as UI.TabbedPane.TabbedPane;
    await raf();

    assert.isTrue(widget.tabIsEnabled('tab2'));

    const tab2 = container.querySelector('#tab2') as HTMLElement;
    tab2.setAttribute('disabled', '');

    // The MutationObserver callback runs in a microtask that the mutation above already queued.
    await Promise.resolve();

    assert.isFalse(widget.tabIsEnabled('tab2'));
  });

  it('updates tab header close button when closeable attribute changes', async () => {
    const container = document.createElement('div');
    renderElementIntoDOM(container);
    render(html`
      <devtools-tabbed-pane>
        <div id="tab1" label="Tab 1">Content 1</div>
      </devtools-tabbed-pane>
    `,
           container);

    const tabbedPaneElement = container.querySelector('devtools-tabbed-pane') as UI.TabbedPane.TabbedPaneElement;
    const widget = UI.Widget.Widget.get(tabbedPaneElement) as UI.TabbedPane.TabbedPane;
    await raf();

    const tabChild = container.querySelector('#tab1') as HTMLElement;
    const headerTab = widget.headerElement().querySelector('#tab-tab1');
    assert.exists(headerTab);
    assert.isFalse(headerTab.classList.contains('closeable'));
    assert.isNull(headerTab.querySelector('.close-button'));

    tabChild.setAttribute('closeable', '');
    await raf();
    await widget.updateComplete;

    assert.isTrue(widget.tabsById.get('tab1')?.isCloseable());
    assert.isTrue(headerTab.classList.contains('closeable'));
    assert.exists(headerTab.querySelector('.close-button'));

    tabChild.removeAttribute('closeable');
    await raf();
    await widget.updateComplete;

    assert.isFalse(widget.tabsById.get('tab1')?.isCloseable());
    assert.isFalse(headerTab.classList.contains('closeable'));
    assert.isNull(headerTab.querySelector('.close-button'));
  });

  it('continues to update tabs when attributes change after being reparented in the DOM', async () => {
    const container = document.createElement('div');
    const parent1 = document.createElement('div');
    const parent2 = document.createElement('div');
    container.append(parent1, parent2);
    renderElementIntoDOM(container);
    render(html`
      <devtools-tabbed-pane>
        <div id="tab1" label="Tab 1">Content 1</div>
        <div id="tab2" label="Tab 2">Content 2</div>
      </devtools-tabbed-pane>
    `,
           parent1);

    const tabbedPaneElement = parent1.querySelector('devtools-tabbed-pane');
    assert.exists(tabbedPaneElement);
    const widget = UI.Widget.Widget.get(tabbedPaneElement) as UI.TabbedPane.TabbedPane;
    await raf();

    assert.strictEqual(widget.tabs[0].title, 'Tab 1');
    assert.strictEqual(widget.selectedTabId, 'tab1');

    widget.show(parent2);
    await raf();

    const tab1 = tabbedPaneElement.querySelector('#tab1');
    const tab2 = tabbedPaneElement.querySelector('#tab2');
    assert.exists(tab1);
    assert.exists(tab2);
    tab1.setAttribute('label', 'Updated Tab 1 after reparent');
    tab2.setAttribute('selected', '');

    await raf();

    assert.strictEqual(widget.tabs[0].title, 'Updated Tab 1 after reparent');
    assert.strictEqual(widget.selectedTabId, 'tab2');
  });

  it('updates tabs when children are added or removed', async () => {
    const container = document.createElement('div');
    renderElementIntoDOM(container);
    render(html`
      <devtools-tabbed-pane>
        <div id="tab1" title="Tab 1">Content 1</div>
      </devtools-tabbed-pane>
    `,
           container);

    const tabbedPaneElement = container.querySelector('devtools-tabbed-pane') as UI.TabbedPane.TabbedPaneElement;
    const widget = UI.Widget.Widget.get(tabbedPaneElement) as UI.TabbedPane.TabbedPane;
    await raf();

    assert.lengthOf(widget.tabs, 1);

    // Add a new tab
    const newTab = document.createElement('div');
    newTab.id = 'tab2';
    newTab.setAttribute('title', 'Tab 2');
    tabbedPaneElement.appendChild(newTab);

    await raf();  // wait for slotchange

    assert.lengthOf(widget.tabs, 2);
    assert.strictEqual(widget.tabs[1].id, 'tab2');

    // Remove the first tab
    const tab1 = container.querySelector('#tab1') as HTMLElement;
    tab1.remove();

    await raf();

    assert.lengthOf(widget.tabs, 1);
    assert.strictEqual(widget.tabs[0].id, 'tab2');
  });

  it('supports left and right toolbars via slots', async () => {
    const container = document.createElement('div');
    renderElementIntoDOM(container);
    render(html`
      <devtools-tabbed-pane>
        <devtools-toolbar slot="left" id="left-toolbar"></devtools-toolbar>
        <devtools-toolbar slot="right" id="right-toolbar"></devtools-toolbar>
      </devtools-tabbed-pane>
    `,
           container);

    const tabbedPaneElement = container.querySelector('devtools-tabbed-pane') as UI.TabbedPane.TabbedPaneElement;
    const widget = UI.Widget.Widget.get(tabbedPaneElement) as UI.TabbedPane.TabbedPane;
    await raf();

    const leftToolbar = container.querySelector('#left-toolbar');
    const rightToolbar = container.querySelector('#right-toolbar');

    assert.strictEqual(widget.leftToolbar(), leftToolbar);
    assert.strictEqual(widget.rightToolbar(), rightToolbar);
  });

  it('re-runs overflow detection when a lazily-created right toolbar grows', async () => {
    // Render a tabbed-pane WITHOUT a slotted right toolbar so calling
    // `rightToolbar()` falls into the lazy-creation branch — which is
    // the regime where the issues counter ends up living in
    // InspectorView. Without the ResizeObserver wired up on the
    // lazily-created toolbar, growing this toolbar later would not
    // trigger a re-run of overflow detection and the after-tabs plus
    // button could be visually covered by the late-arriving toolbar
    // items.
    const container = document.createElement('div');
    renderElementIntoDOM(container);
    render(html`
      <devtools-tabbed-pane>
        <div id="tab1" title="Tab 1">Content 1</div>
        <div id="tab2" title="Tab 2">Content 2</div>
      </devtools-tabbed-pane>
    `,
           container);
    const tabbedPaneElement = container.querySelector('devtools-tabbed-pane') as UI.TabbedPane.TabbedPaneElement;
    const widget = UI.Widget.Widget.get(tabbedPaneElement) as UI.TabbedPane.TabbedPane;
    await raf();

    const rightToolbar = widget.rightToolbar();
    // Sanity check: it's the lazy path (appended directly to header,
    // not slotted from light DOM).
    assert.strictEqual(rightToolbar.parentElement, widget.headerElement(),
                       'lazily-created right toolbar should be appended to the header element');

    let updates = 0;
    const originalRequestUpdate = widget.requestUpdate.bind(widget);
    widget.requestUpdate = () => {
      updates++;
      originalRequestUpdate();
    };

    // Grow the toolbar by giving it a non-zero width. ResizeObserver
    // delivers callbacks before the next paint, so two animation frames
    // is enough to flush the notification and the resulting update.
    rightToolbar.style.minWidth = '120px';
    await doubleRaf();

    assert.isAbove(updates, 0, 'requestUpdate() should have been called after the lazily-created right toolbar grew');
  });

  it('hides the legacy chevron and reserves width when a trailing-button is slotted', async () => {
    // Render a tabbed-pane with a slotted trailing button. Constrain
    // the host width so the legacy chevron would normally appear, then
    // assert it is suppressed and the slotted button is rendered
    // instead.
    const container = document.createElement('div');
    container.style.width = '120px';
    renderElementIntoDOM(container);
    render(html`
      <devtools-tabbed-pane>
        <div id="tab1" title="A long tab title">Content 1</div>
        <div id="tab2" title="Another long tab title">Content 2</div>
        <div id="tab3" title="Yet another tab">Content 3</div>
        <button slot="trailing-button" id="trailing"
                style="width: 24px; height: 24px;">+</button>
      </devtools-tabbed-pane>
    `,
           container);
    const tabbedPaneElement = container.querySelector('devtools-tabbed-pane') as UI.TabbedPane.TabbedPaneElement;
    const widget = UI.Widget.Widget.get(tabbedPaneElement) as UI.TabbedPane.TabbedPane;
    await doubleRaf();

    // The slotted trailing button is rendered.
    const trailing = tabbedPaneElement.querySelector('#trailing');
    assert.exists(trailing, 'slotted trailing-button should be in the DOM');

    // The legacy chevron container is NOT in the live tree (it would
    // be inside `headerContentsElement` if rendered).
    const chevron = widget.contentElement.querySelector('.tabbed-pane-header-tabs-drop-down-container');
    assert.isNull(chevron, 'legacy chevron must be suppressed when a trailing-button is slotted');

    // At least one tab overflowed (we constrained the host width and
    // reserved space for the trailing button), so `hiddenTabs()`
    // reports a non-empty list.
    assert.isAbove(widget.hiddenTabs().length, 0, 'expected at least one tab to overflow at the constrained width');
  });

  it('fires overflow-tabs-changed when the set of overflowed tabs changes', async () => {
    const container = document.createElement('div');
    container.style.width = '600px';
    renderElementIntoDOM(container);
    render(html`
      <devtools-tabbed-pane>
        <div id="tab1" title="Tab 1">1</div>
        <div id="tab2" title="Tab 2">2</div>
        <div id="tab3" title="Tab 3">3</div>
        <button slot="trailing-button" id="trailing"
                style="width: 24px; height: 24px;">+</button>
      </devtools-tabbed-pane>
    `,
           container);
    const tabbedPaneElement = container.querySelector('devtools-tabbed-pane') as UI.TabbedPane.TabbedPaneElement;
    await doubleRaf();

    // The first paint may itself fire an event for the initial state;
    // start counting from after that settles.
    const events: Array<Array<{id: string}>> = [];
    tabbedPaneElement.addEventListener('overflow-tabs-changed', (event: Event) => {
      const detail = (event as CustomEvent<{hiddenTabs: Array<{id: string}>}>).detail;
      events.push(detail.hiddenTabs);
    });

    // Shrink the host below the width needed to fit all 3 tabs +
    // trailing-button reservation, forcing at least one tab into
    // overflow.
    container.style.width = '120px';
    await doubleRaf();

    assert.isAbove(events.length, 0, 'overflow-tabs-changed should fire when overflow appears');
    const lastDetail = events[events.length - 1];
    assert.isAbove(lastDetail.length, 0, 'event detail should list at least one hidden tab');
  });

  it('does not refire overflow-tabs-changed when the hidden set is unchanged', async () => {
    const container = document.createElement('div');
    container.style.width = '120px';
    renderElementIntoDOM(container);
    render(html`
      <devtools-tabbed-pane>
        <div id="tab1" title="A long tab title">1</div>
        <div id="tab2" title="Another long tab title">2</div>
        <div id="tab3" title="Yet another tab">3</div>
        <button slot="trailing-button" id="trailing"
                style="width: 24px; height: 24px;">+</button>
      </devtools-tabbed-pane>
    `,
           container);
    const widget = UI.Widget.Widget.get(container.querySelector('devtools-tabbed-pane') as HTMLElement) as
        UI.TabbedPane.TabbedPane;
    await doubleRaf();

    let count = 0;
    container.querySelector('devtools-tabbed-pane')!.addEventListener('overflow-tabs-changed', () => {
      count++;
    });

    // Trigger an update without changing the overflow set.
    widget.requestUpdate();
    await doubleRaf();

    assert.strictEqual(count, 0, 'overflow-tabs-changed must not fire when hidden tab set is unchanged');
  });

  it('clears measured dropDownButton width and updates layout when ZOOM_CHANGED fires', async () => {
    const container = document.createElement('div');
    container.style.width = '200px';
    renderElementIntoDOM(container);
    render(html`
      <devtools-tabbed-pane>
        <devtools-toolbar slot="left" id="left-toolbar" style="width: 40px; min-width: 40px;"></devtools-toolbar>
        <devtools-toolbar slot="right" id="right-toolbar" style="width: 60px; min-width: 60px;"></devtools-toolbar>
        <div id="tab1" title="Tab 1">1</div>
        <div id="tab2" title="Tab 2">2</div>
      </devtools-tabbed-pane>
    `,
           container);
    const tabbedPaneElement = container.querySelector('devtools-tabbed-pane') as UI.TabbedPane.TabbedPaneElement;
    const widget = UI.Widget.Widget.get(tabbedPaneElement) as UI.TabbedPane.TabbedPane;
    await doubleRaf();

    // Verify clearMeasuredWidths clears measuredDropDownButtonWidth on ZOOM_CHANGED
    (widget as unknown as {measuredDropDownButtonWidth: number}).measuredDropDownButtonWidth = 999;
    UI.ZoomManager.ZoomManager.instance().dispatchEventToListeners(UI.ZoomManager.Events.ZOOM_CHANGED,
                                                                   {from: 1.0, to: 1.5});
    await doubleRaf();

    const measuredWidth = (widget as unknown as {measuredDropDownButtonWidth: number}).measuredDropDownButtonWidth;
    assert.isNumber(measuredWidth);
    assert.notStrictEqual(measuredWidth, 999,
                          'measuredDropDownButtonWidth should be invalidated and re-measured after ZOOM_CHANGED');
  });
  it('fires close and taborderchanged events and respects properties on TabbedPaneElement', async () => {
    const container = document.createElement('div');
    renderElementIntoDOM(container);
    render(html`
      <devtools-tabbed-pane .closeableTabs=${true} .allowTabReorder=${true}>
        <div id="tab1" title="Tab 1">Content 1</div>
        <div id="tab2" title="Tab 2" uncloseable>Content 2</div>
        <div id="tab3" title="Tab 3" closeable>Content 3</div>
      </devtools-tabbed-pane>
    `,
           container);
    const tabbedPaneElement = container.querySelector('devtools-tabbed-pane') as UI.TabbedPane.TabbedPaneElement;
    const widget = UI.Widget.Widget.get(tabbedPaneElement) as UI.TabbedPane.TabbedPane;
    // doubleRaf is needed for some updates but Lit render might just need raf
    await new Promise(resolve => requestAnimationFrame(resolve));
    await new Promise(resolve => requestAnimationFrame(resolve));

    assert.isTrue(widget.allowTabReorder, 'allowTabReorder should be delegated to the widget');

    const tabs = widget.tabsById;
    assert.isTrue(tabs.get('tab1')?.closeable, 'tab1 should inherit global closeableTabs=true');
    assert.isFalse(tabs.get('tab2')?.closeable, 'tab2 should respect uncloseable attribute');
    assert.isTrue(tabs.get('tab3')?.closeable, 'tab3 should respect closeable attribute');

    let orderChangedEventDetail: {tabId: string, tabIds: string[]}|null = null;
    tabbedPaneElement.addEventListener('taborderchanged', (e: Event) => {
      orderChangedEventDetail = (e as CustomEvent).detail;
    });
    widget.moveTab('tab3', 0);

    const orderChangedEventDetailTyped = orderChangedEventDetail as {tabId: string, tabIds: string[]} | null;
    assert.isNotNull(orderChangedEventDetailTyped, 'taborderchanged event should have fired');
    assert.strictEqual(orderChangedEventDetailTyped.tabId, 'tab3');
    assert.deepEqual(orderChangedEventDetailTyped.tabIds, ['tab3', 'tab1', 'tab2']);

    let closeEventDetail: {tabId: string}|null = null;
    tabbedPaneElement.addEventListener('close', (e: Event) => {
      closeEventDetail = (e as CustomEvent).detail;
    });

    widget.closeTab('tab1');
    const closeEventDetailTyped = closeEventDetail as {tabId: string} | null;
    assert.isNotNull(closeEventDetailTyped, 'close event should have fired');
    assert.strictEqual(closeEventDetailTyped.tabId, 'tab1');
  });

  describe('icon and suffix', () => {
    function renderTabbedPane(template: LitTemplate): UI.TabbedPane.TabbedPane {
      const container = document.createElement('div');
      renderElementIntoDOM(container);
      render(html`<devtools-tabbed-pane>${template}</devtools-tabbed-pane>`, container);
      return UI.Widget.Widget.get(container.querySelector('devtools-tabbed-pane')!) as UI.TabbedPane.TabbedPane;
    }

    function slotted(widget: UI.TabbedPane.TabbedPane, id: string, kind: 'icon'|'suffix'): Element[] {
      const slot = widget.tabsById.get(id)!.tabElement.querySelector(`slot[name="${kind}-${id}"]`);
      assert.instanceOf(slot, HTMLSlotElement);
      // The slot has `display: contents`, so check the visibility of its container.
      return slot.parentElement!.checkVisibility() ? slot.assignedElements() : [];
    }

    it('shows slotted elements in the tab header', async () => {
      const widget = renderTabbedPane(html`
        <div id="tab1" title="Tab 1">Content 1</div>
        <devtools-icon slot="icon-tab1" name="warning" title="Icon"></devtools-icon>
        <svg slot="suffix-tab1"><circle r="1"></circle></svg>
        <div id="tab2" title="Tab 2">Content 2</div>`);
      await doubleRaf();

      const [icon] = slotted(widget, 'tab1', 'icon');
      assert.strictEqual(icon.localName, 'devtools-icon');
      assert.strictEqual(icon.getAttribute('title'), 'Icon');
      const [suffix] = slotted(widget, 'tab1', 'suffix');
      assert.strictEqual(suffix.localName, 'svg');
      assert.strictEqual(suffix.childElementCount, 1);
      assert.isEmpty(slotted(widget, 'tab2', 'icon'));
      assert.isEmpty(slotted(widget, 'tab2', 'suffix'));
    });

    it('updates icon and suffix when they change', async () => {
      const container = document.createElement('div');
      renderElementIntoDOM(container);
      const icons: Record<string, LitTemplate> = {
        A: html`<span slot="icon-tab1">A</span>`,
        B: html`<devtools-icon slot="icon-tab1" name="B"></devtools-icon>`,
      };
      function renderTabs(icon: string|null, suffix: string|null): void {
        render(html`
          <devtools-tabbed-pane>
            <div id="tab1" title="Tab 1">Content 1</div>
            ${icon ? icons[icon] : nothing}
            ${suffix ? html`<span slot="suffix-tab1">${suffix}</span>` : nothing}
          </devtools-tabbed-pane>`,
               container);
      }
      renderTabs('A', 'S1');
      const widget = UI.Widget.Widget.get(container.querySelector('devtools-tabbed-pane')!) as UI.TabbedPane.TabbedPane;
      const iconAndSuffix = () => [...slotted(widget, 'tab1', 'icon'), ...slotted(widget, 'tab1', 'suffix')].map(
          element => element.textContent || element.getAttribute('name'));
      await doubleRaf();
      assert.deepEqual(iconAndSuffix(), ['A', 'S1']);

      renderTabs('B', 'S2');
      await doubleRaf();
      assert.deepEqual(iconAndSuffix(), ['B', 'S2']);

      renderTabs(null, null);
      await doubleRaf();
      assert.deepEqual(iconAndSuffix(), []);

      renderTabs('A', 'S3');
      await doubleRaf();
      assert.deepEqual(iconAndSuffix(), ['A', 'S3']);
    });

    it('reserves space for the icon and suffix in the tab width', async () => {
      const widget = renderTabbedPane(html`
        <div id="tab1" title="Tab">Content 1</div>
        <span slot="icon-tab1">I</span>
        <span slot="suffix-tab1">S</span>
        <div id="tab2" title="Tab">Content 2</div>`);
      await doubleRaf();

      const tab1Width = widget.tabsById.get('tab1')!.tabElement.getBoundingClientRect().width;
      const tab2Width = widget.tabsById.get('tab2')!.tabElement.getBoundingClientRect().width;
      assert.isAbove(tab1Width, tab2Width);
    });

    it('reserves the actual width of the slotted content in the tab width', async () => {
      const widget = renderTabbedPane(html`
        <div id="tab1" title="Tab">Content 1</div>
        <span slot="icon-tab1" style="display: inline-block; width: 100px"></span>
        <div id="tab2" title="Tab">Content 2</div>`);
      await doubleRaf();

      // Tab widths are set from measurements of separate measuring elements.
      const tab1 = widget.tabsById.get('tab1')!;
      const tab2 = widget.tabsById.get('tab2')!;
      assert.isAtLeast(tab1.width() - tab2.width(), 100);
      assert.strictEqual(tab1.tabElement.style.width, `${tab1.width()}px`);
    });

    it('reserves space for multi-digit badges without truncating the tab title', async () => {
      const widget = renderTabbedPane(html`
        <div id="tab1" title="Annotations" badge="1">Content 1</div>
        <div id="tab2" title="Annotations" badge="12">Content 2</div>
        <div id="tab3" title="Annotations" badge="99+">Content 3</div>`);
      await doubleRaf();

      const tab1 = widget.tabsById.get('tab1')!;
      const tab2 = widget.tabsById.get('tab2')!;
      const tab3 = widget.tabsById.get('tab3')!;

      assert.isAbove(tab2.width(), tab1.width(), '2-digit badge tab should measure wider than 1-digit badge tab');
      assert.isAbove(tab3.width(), tab2.width(), '3-character badge tab should measure wider than 2-digit badge tab');

      for (const tab of [tab1, tab2, tab3]) {
        const titleEl = tab.tabElement.querySelector<HTMLElement>('.tabbed-pane-header-tab-title');
        assert.exists(titleEl);
        assert.strictEqual(titleEl.scrollWidth, titleEl.clientWidth, 'tab title should not be truncated');
      }
    });

    it('detaches slots from the tab header when the tab is closed', async () => {
      const widget = renderTabbedPane(html`<div id="tab1" title="Tab 1">Content 1</div>`);
      await doubleRaf();
      const tabElement = widget.tabsById.get('tab1')!.tabElement;
      const slots = tabElement.querySelectorAll('slot');
      assert.lengthOf(slots, 2);

      widget.closeTab('tab1');

      for (const slot of slots) {
        assert.isNull(slot.parentElement);
      }
    });

    it('does not flicker infinitely when tab width without icon fits but with icon does not', async () => {
      const container = document.createElement('div');
      renderElementIntoDOM(container);

      render(html`
        <devtools-tabbed-pane>
          <div id="tab1" title="Tab 1">Content 1</div>
          <div id="tab2" title="Tab 2">Content 2</div>
          <span slot="icon-tab2" style="display: inline-block; width: 100px"></span>
        </devtools-tabbed-pane>`,
             container);

      await doubleRaf();
      const widget = UI.Widget.Widget.get(container.querySelector('devtools-tabbed-pane')!) as UI.TabbedPane.TabbedPane;

      const tab1 = widget.tabsById.get('tab1')!;
      const tab2 = widget.tabsById.get('tab2')!;
      assert.isTrue(tab1.shown);
      assert.isTrue(tab2.shown);

      const tab1Width = tab1.width();
      const tab2WidthWithoutIcon = tab2.width() - 100;

      // Make the header wide enough for tab2 only if its icon is not counted.
      container.style.width = `${tab1Width + tab2WidthWithoutIcon + 15}px`;
      container.style.display = 'block';

      const performUpdate = sinon.spy(widget, 'performUpdate');
      widget.headerResized();

      for (let i = 0; i < 20; i++) {
        await raf();
      }

      assert.isAtMost(performUpdate.callCount, 5);
      assert.isTrue(tab1.shown);
      assert.isFalse(tab2.shown);
    });

    it('updates the tab width when the icon was removed while the tab was overflowed', async () => {
      const container = document.createElement('div');
      renderElementIntoDOM(container);
      function renderTabs(icon: boolean): void {
        render(html`
          <devtools-tabbed-pane>
            <div id="tab1" title="Tab 1">Content 1</div>
            <div id="tab2" title="Tab 2">Content 2</div>
            ${icon ? html`<span slot="icon-tab2" style="display: inline-block; width: 40px"></span>` : nothing}
          </devtools-tabbed-pane>`,
               container);
      }
      renderTabs(true);
      await doubleRaf();
      const widget = UI.Widget.Widget.get(container.querySelector('devtools-tabbed-pane')!) as UI.TabbedPane.TabbedPane;
      const tab1 = widget.tabsById.get('tab1')!;
      const tab2 = widget.tabsById.get('tab2')!;
      const tab2WidthWithoutIcon = tab2.width() - 40;

      // Make the header wide enough for tab2 only if it has no icon.
      container.style.width = `${tab1.width() + tab2WidthWithoutIcon + 15}px`;
      container.style.display = 'block';
      widget.headerResized();
      await doubleRaf();
      assert.isTrue(tab1.shown);
      assert.isFalse(tab2.shown);

      // No `slotchange` fires for the detached slot, so the tab keeps its
      // width until it is shown again.
      renderTabs(false);
      await doubleRaf();
      assert.isFalse(tab2.shown);

      // Selecting tab2 re-attaches its header, which syncs the slot state
      // and triggers a re-measurement, after which both tabs fit again.
      widget.selectTab('tab2');
      for (let i = 0; i < 5; i++) {
        await raf();
      }
      assert.isTrue(tab1.shown);
      assert.isTrue(tab2.shown);
      assert.isAtMost(tab2.width(), tab2WidthWithoutIcon);
    });

    it('supports the vertical attribute', async () => {
      const container = document.createElement('div');
      renderElementIntoDOM(container);

      render(html`
        <devtools-tabbed-pane vertical>
          <div id="tab1" label="Tab 1">Content 1</div>
          <div id="tab2" label="Tab 2">Content 2</div>
        </devtools-tabbed-pane>`,
             container);

      await doubleRaf();
      const element = container.querySelector('devtools-tabbed-pane')!;
      const widget = UI.Widget.Widget.get(element) as UI.TabbedPane.TabbedPane;
      assert.isTrue(element.vertical);
      assert.isTrue(widget.contentElement.classList.contains('vertical-tab-layout'));
    });

    it('scrolls vertical tabs when overflowing constrained height', async () => {
      const container = document.createElement('div');
      container.style.display = 'flex';
      container.style.height = '200px';
      container.style.width = '400px';
      renderElementIntoDOM(container, {includeCommonStyles: true});

      const tabIndices = Array.from({length: 10}, (_, i) => i + 1);
      render(html`
        <devtools-tabbed-pane vertical>
          <div slot="left" style="padding: 12px 16px; font-weight: bold;">Settings</div>
          ${tabIndices.map(i => html`<div id=${`tab${i}`} label=${`Tab ${i}`}>Content ${i}</div>`)}
        </devtools-tabbed-pane>`,
             container);

      await doubleRaf();
      const element = container.querySelector('devtools-tabbed-pane')!;
      const header = element.shadowRoot!.querySelector<HTMLElement>('.tabbed-pane-header')!;
      const headerContents = element.shadowRoot!.querySelector<HTMLElement>('.tabbed-pane-header-contents')!;
      const tabs = element.shadowRoot!.querySelectorAll<HTMLElement>('.tabbed-pane-header-tab');
      const lastTab = tabs[tabs.length - 1];
      const leftSlotContent = container.querySelector<HTMLElement>('[slot="left"]')!;

      assert.isAbove(headerContents.scrollHeight, headerContents.clientHeight);
      headerContents.scrollTop = headerContents.scrollHeight;
      await doubleRaf();

      assert.isAbove(headerContents.scrollTop, 0);
      assert.isAtMost(lastTab.getBoundingClientRect().bottom, headerContents.getBoundingClientRect().bottom);
      assert.isAtLeast(leftSlotContent.getBoundingClientRect().top, header.getBoundingClientRect().top);
      await assertScreenshot('ui/legacy/tabbed_pane_vertical_scroll.png');
    });

    it('does not overflow vertical tabs when all tabs fit', async () => {
      const container = document.createElement('div');
      container.style.display = 'flex';
      container.style.height = '400px';
      container.style.width = '400px';
      renderElementIntoDOM(container, {includeCommonStyles: true});

      render(html`
        <devtools-tabbed-pane vertical>
          <div slot="left" style="padding: 12px 16px; font-weight: bold;">Settings</div>
          <div id="tab1" label="Tab 1">Content 1</div>
          <div id="tab2" label="Tab 2">Content 2</div>
          <div id="tab3" label="Tab 3">Content 3</div>
        </devtools-tabbed-pane>`,
             container);

      await doubleRaf();
      const element = container.querySelector('devtools-tabbed-pane')!;
      const header = element.shadowRoot!.querySelector<HTMLElement>('.tabbed-pane-header')!;
      const headerContents = element.shadowRoot!.querySelector<HTMLElement>('.tabbed-pane-header-contents')!;
      const tabs = element.shadowRoot!.querySelectorAll<HTMLElement>('.tabbed-pane-header-tab');
      const lastTab = tabs[tabs.length - 1];

      assert.isAtMost(headerContents.scrollHeight, headerContents.clientHeight);
      assert.isAtMost(lastTab.getBoundingClientRect().bottom, header.getBoundingClientRect().bottom);
      await assertScreenshot('ui/legacy/tabbed_pane_vertical_no_scroll.png');
    });

    it('scrolls programmatically selected vertical tab into view without scrolling outer containers', async () => {
      const outerContainer = document.createElement('div');
      outerContainer.style.height = '150px';
      outerContainer.style.width = '400px';
      outerContainer.style.overflow = 'auto';
      const paneContainer = document.createElement('div');
      paneContainer.style.display = 'flex';
      paneContainer.style.height = '200px';
      paneContainer.style.width = '400px';
      outerContainer.appendChild(paneContainer);
      renderElementIntoDOM(outerContainer, {includeCommonStyles: true});

      const tabIndices = Array.from({length: 10}, (_, i) => i + 1);
      render(html`
        <devtools-tabbed-pane vertical>
          <div slot="left" style="padding: 12px 16px; font-weight: bold;">Settings</div>
          ${tabIndices.map(i => html`<div id=${`tab${i}`} label=${`Tab ${i}`}>Content ${i}</div>`)}
        </devtools-tabbed-pane>`,
             paneContainer);

      await doubleRaf();
      const element = paneContainer.querySelector('devtools-tabbed-pane')!;
      const headerContents = element.shadowRoot!.querySelector<HTMLElement>('.tabbed-pane-header-contents')!;
      const tabs = element.shadowRoot!.querySelectorAll<HTMLElement>('.tabbed-pane-header-tab');
      const firstTab = tabs[0];
      const lastTab = tabs[tabs.length - 1];

      assert.isAbove(outerContainer.scrollHeight, outerContainer.clientHeight);
      assert.isAbove(headerContents.scrollHeight, headerContents.clientHeight);
      assert.strictEqual(outerContainer.scrollTop, 0);
      assert.strictEqual(headerContents.scrollTop, 0);
      assert.isAbove(lastTab.getBoundingClientRect().bottom, headerContents.getBoundingClientRect().bottom);

      const widget = UI.Widget.Widget.get(element) as UI.TabbedPane.TabbedPane;
      const tabsStyle = getComputedStyle(widget.tabsElement);
      const paddingTop = parseFloat(tabsStyle.paddingTop) || 0;
      const paddingBottom = parseFloat(tabsStyle.paddingBottom) || 0;
      const assertTabVisible = (tab: HTMLElement) => {
        const headerRect = headerContents.getBoundingClientRect();
        const tabRect = tab.getBoundingClientRect();
        assert.isAtLeast(tabRect.top - paddingTop, headerRect.top);
        assert.isAtMost(tabRect.bottom + paddingBottom, headerRect.bottom);
        assert.strictEqual(outerContainer.scrollTop, 0);
      };

      element.selectedTab = 'tab10';
      await doubleRaf();
      assert.isAbove(headerContents.scrollTop, 0);
      assertTabVisible(lastTab);

      // Re-showing on the same lower tab after detach resets scrollTop to 0.
      widget.detach();
      widget.show(paneContainer);
      await doubleRaf();
      assert.isAbove(headerContents.scrollTop, 0);
      assertTabVisible(lastTab);

      element.selectedTab = 'tab1';
      await doubleRaf();
      assertTabVisible(firstTab);
    });

    it('dispatches tabinvoked and select events', async () => {
      const container = document.createElement('div');
      renderElementIntoDOM(container);
      const onTabInvoked = sinon.spy();
      const onSelect = sinon.spy();

      render(html`
        <devtools-tabbed-pane @tabinvoked=${onTabInvoked} @select=${onSelect}>
          <div id="tab1" label="Tab 1">Content 1</div>
          <div id="tab2" label="Tab 2">Content 2</div>
        </devtools-tabbed-pane>`,
             container);

      await doubleRaf();
      const element = container.querySelector('devtools-tabbed-pane')!;
      const widget = UI.Widget.Widget.get(element) as UI.TabbedPane.TabbedPane;

      onTabInvoked.resetHistory();
      onSelect.resetHistory();

      widget.selectTab('tab2', true);
      await Promise.resolve();
      sinon.assert.calledOnceWithExactly(
          onTabInvoked, sinon.match({detail: {tabId: 'tab2', prevTabId: 'tab1', isUserGesture: true}}));
      sinon.assert.calledOnceWithExactly(
          onSelect, sinon.match({detail: {tabId: 'tab2', prevTabId: 'tab1', isUserGesture: true}}));

      onTabInvoked.resetHistory();
      onSelect.resetHistory();

      widget.selectTab('tab2', true);
      await Promise.resolve();
      sinon.assert.calledOnceWithExactly(
          onTabInvoked, sinon.match({detail: {tabId: 'tab2', prevTabId: 'tab2', isUserGesture: true}}));
      sinon.assert.notCalled(onSelect);

      // Setting selectedTab / selected-tab via the custom element property/attribute must emit tabinvoked at most once
      // when changing tabs, and must not emit tabinvoked when re-applied to the already-selected tab.
      onTabInvoked.resetHistory();
      onSelect.resetHistory();
      element.selectedTab = 'tab2';
      element.setAttribute('selected-tab', 'tab2');
      await Promise.resolve();
      sinon.assert.notCalled(onTabInvoked);
      sinon.assert.notCalled(onSelect);

      element.selectedTab = 'tab1';
      await Promise.resolve();
      sinon.assert.calledOnceWithExactly(
          onTabInvoked, sinon.match({detail: {tabId: 'tab1', prevTabId: 'tab2', isUserGesture: undefined}}));
      sinon.assert.calledOnceWithExactly(
          onSelect, sinon.match({detail: {tabId: 'tab1', prevTabId: 'tab2', isUserGesture: undefined}}));
    });

    it('supports declarative <devtools-widget> tabs, selected-tab, and focus-header attributes', async () => {
      class TabWidget extends UI.Widget.Widget {
        wasShownCount = 0;
        override wasShown(): void {
          super.wasShown();
          this.wasShownCount++;
        }
      }

      const container = document.createElement('div');
      renderElementIntoDOM(container);
      const {widget} = UI.Widget;

      render(html`
        <devtools-tabbed-pane focus-header selected-tab="tab2">
          <devtools-widget id="tab1" label="Tab 1" ${widget(TabWidget)}></devtools-widget>
          <devtools-widget id="tab2" label="Tab 2" ${widget(TabWidget)}></devtools-widget>
        </devtools-tabbed-pane>`,
             container);

      const element = container.querySelector('devtools-tabbed-pane')!;
      const tabbedPane = UI.Widget.Widget.get(element) as UI.TabbedPane.TabbedPane;
      const tab1Widget = UI.Widget.Widget.get(container.querySelector('#tab1')!) as TabWidget;
      const tab2Widget = UI.Widget.Widget.get(container.querySelector('#tab2')!) as TabWidget;

      assert.strictEqual(tabbedPane.selectedTabId, 'tab2');
      assert.strictEqual(tab1Widget.wasShownCount, 0, 'unselected tab widget should not be shown on connect');
      assert.strictEqual(tab2Widget.wasShownCount, 1, 'selected tab widget should be shown once');

      element.focus();
      const focusedTab = UI.DOMUtilities.deepActiveElement(document);
      assert.exists(focusedTab);
      assert.strictEqual(focusedTab.getAttribute('role'), 'tab');
      assert.strictEqual(focusedTab.getAttribute('aria-label'), 'Tab 2');

      // Selecting another tab via user gesture must persist after MutationObserver microtasks.
      tabbedPane.selectTab('tab1', true);
      await Promise.resolve();
      assert.strictEqual(tabbedPane.selectedTabId, 'tab1');
      assert.strictEqual(element.selectedTab, 'tab1');
      assert.isFalse(tab1Widget.element.classList.contains('hidden'));
      assert.isTrue(tab2Widget.element.classList.contains('hidden'));
      assert.strictEqual(tab1Widget.wasShownCount, 1);
    });
  });
});

describe('TabbedPane shrinkable tabs', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  /**
   * Returns the widths that shrinkable tabs with the given measured widths
   * get in a tabbed pane header of the given width.
   */
  async function layOutShrinkableTabs(measuredWidths: number[], totalWidth: number): Promise<number[]> {
    const tabbedPane = new UI.TabbedPane.TabbedPane();
    tabbedPane.setShrinkableTabs(true);
    measuredWidths.forEach((_, i) => tabbedPane.appendTab(`tab${i}`, `Tab ${i}`, new UI.Widget.Widget()));
    renderElementIntoDOM(tabbedPane, {width: totalWidth});
    assert.strictEqual(tabbedPane.headerElement().getBoundingClientRect().width, totalWidth);

    // wasShown() clears the cached measurements, so seed them afterwards.
    measuredWidths.forEach((width, i) => {
      tabbedPane.tabsById.get(`tab${i}`)!.measuredWidth = width;
    });
    tabbedPane.requestUpdate();
    await tabbedPane.updateComplete;
    return measuredWidths.map((_, i) => tabbedPane.tabsById.get(`tab${i}`)!.width());
  }

  it('keeps every tab at its measured width when all tabs fit', async () => {
    assert.deepEqual(await layOutShrinkableTabs([50, 70, 20], 150), [50, 70, 20]);
  });

  it('keeps every tab at its measured width when the tabs fill the header exactly', async () => {
    assert.deepEqual(await layOutShrinkableTabs([50, 80, 20], 150), [50, 80, 20]);
  });

  it('shrinks only the widest tab when that is enough', async () => {
    assert.deepEqual(await layOutShrinkableTabs([50, 90, 20], 150), [50, 80, 20]);
  });

  it('shrinks the two widest tabs to the same width', async () => {
    assert.deepEqual(await layOutShrinkableTabs([90, 90, 20], 150), [65, 65, 20]);
  });

  it('splits the header width evenly when every tab has to shrink', async () => {
    assert.deepEqual(await layOutShrinkableTabs([90, 80, 70], 150), [50, 50, 50]);
  });

  it('disconnects the header ResizeObserver when hidden', () => {
    const disconnectSpy = sinon.spy(ResizeObserver.prototype, 'disconnect');
    const tabbedPane = new UI.TabbedPane.TabbedPane();
    renderElementIntoDOM(tabbedPane);

    tabbedPane.detach();

    sinon.assert.called(disconnectSpy);
  });
});

describe('TabbedPane tabsToShowIndexes', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();

  const TAB_WIDTHS = [50, 50, 60, 60, 70, 70];
  const DROP_DOWN_BUTTON_WIDTH = 10;

  interface OverflowScenario {
    automaticReorder: boolean;
    history: number[];
    expectedByWidth: Array<[number, number[]]>;
  }

  const OVERFLOW_SCENARIOS: OverflowScenario[] = [
    {
      automaticReorder: true,
      history: [0, 1, 2, 3, 4, 5],
      expectedByWidth: [
        [370, [0, 1, 2, 3, 4, 5]],
        [360, [0, 1, 2, 3, 4, 5]],
        [350, [0, 1, 2, 3, 4]],
        [300, [0, 1, 2, 3, 4]],
        [250, [0, 1, 2, 3]],
        [200, [0, 1, 2]],
        [150, [0, 1]],
        [100, [0]],
        [60, [0]],
        [50, []],
      ],
    },
    {
      automaticReorder: true,
      history: [5, 4, 3, 2, 1, 0],
      expectedByWidth: [
        [370, [0, 1, 2, 3, 4, 5]],
        [360, [0, 1, 2, 3, 4, 5]],
        [350, [1, 2, 3, 4, 5]],
        [300, [2, 3, 4, 5]],
        [250, [3, 4, 5]],
        [200, [4, 5]],
        [150, [4, 5]],
        [100, [5]],
        [60, []],
        [50, []],
      ],
    },
    {
      automaticReorder: true,
      history: [0, 2, 4, 1, 3, 5],
      expectedByWidth: [
        [370, [0, 1, 2, 3, 4, 5]],
        [360, [0, 1, 2, 3, 4, 5]],
        [350, [0, 1, 2, 3, 4]],
        [300, [0, 1, 2, 3, 4]],
        [250, [0, 1, 2, 4]],
        [200, [0, 2, 4]],
        [150, [0, 2]],
        [100, [0]],
        [60, [0]],
        [50, []],
      ],
    },
    {
      automaticReorder: true,
      history: [5, 3, 1, 4, 2, 0],
      expectedByWidth: [
        [370, [0, 1, 2, 3, 4, 5]],
        [360, [0, 1, 2, 3, 4, 5]],
        [350, [1, 2, 3, 4, 5]],
        [300, [1, 3, 4, 5]],
        [250, [1, 3, 5]],
        [200, [1, 3, 5]],
        [150, [3, 5]],
        [100, [5]],
        [60, []],
        [50, []],
      ],
    },
    {
      automaticReorder: false,
      history: [0, 1, 2, 3, 4, 5],
      expectedByWidth: [
        [370, [0, 1, 2, 3, 4, 5]],
        [360, [0, 1, 2, 3, 4, 5]],
        [350, [0, 1, 2, 3, 4]],
        [300, [0, 1, 2, 3, 4]],
        [250, [0, 1, 2, 3]],
        [200, [0, 1, 2]],
        [150, [0, 1]],
        [100, [0]],
        [60, [0]],
        [50, []],
      ],
    },
    {
      automaticReorder: false,
      history: [5, 4, 3, 2, 1, 0],
      expectedByWidth: [
        [370, [0, 1, 2, 3, 4, 5]],
        [360, [0, 1, 2, 3, 4, 5]],
        [350, [0, 1, 2, 3, 4]],
        [300, [0, 1, 2, 3, 4]],
        [250, [0, 1, 2, 3]],
        [200, [0, 1, 2]],
        [150, [0, 1]],
        [100, [0]],
        [60, [0]],
        [50, []],
      ],
    },
    {
      automaticReorder: false,
      history: [0, 2, 4, 1, 3, 5],
      expectedByWidth: [
        [370, [0, 1, 2, 3, 4, 5]],
        [360, [0, 1, 2, 3, 4, 5]],
        [350, [0, 1, 2, 3, 4]],
        [300, [0, 1, 2, 3, 4]],
        [250, [0, 1, 2, 3]],
        [200, [0, 1, 2]],
        [150, [0, 1]],
        [100, [0]],
        [60, [0]],
        [50, []],
      ],
    },
    {
      automaticReorder: false,
      history: [5, 3, 1, 4, 2, 0],
      expectedByWidth: [
        [370, [0, 1, 2, 3, 4, 5]],
        [360, [0, 1, 2, 3, 4, 5]],
        [350, [0, 1, 2, 3, 4]],
        [300, [0, 1, 2, 3, 4]],
        [250, [0, 1, 2, 3]],
        [200, [0, 1, 2]],
        [150, [0, 1]],
        [100, [0]],
        [60, [0]],
        [50, []],
      ],
    },
  ];

  for (const {automaticReorder, history, expectedByWidth} of OVERFLOW_SCENARIOS) {
    it(`selects visible tabs for history [${history.join(',')}] when automaticReorder is ${automaticReorder}`,
        async () => {
          const tabbedPane = new UI.TabbedPane.TabbedPane();
          tabbedPane.setAutoSelectFirstItemOnShow(false);
          if (automaticReorder) {
            tabbedPane.setAllowTabReorder(true, true);
          } else {
            tabbedPane.setAllowTabReorder(false);
          }

          // Append tabs in history order while inserting each tab at its ordered index 0..5.
          const inserted: number[] = [];
          for (const index of history) {
            const insertAt = inserted.filter(existing => existing < index).length;
            tabbedPane.appendTab(`${index}`, `tab ${index}`, new UI.Widget.Widget(), undefined, undefined, undefined,
                                 undefined, insertAt);
            inserted.push(index);
          }

          // Fix tab and dropdown widths via shadow DOM styles so natural layout measurement matches the legacy test.
          const style = document.createElement('style');
          style.textContent = [
            `.tabbed-pane-header-tabs-drop-down-container { width: ${
                DROP_DOWN_BUTTON_WIDTH}px; box-sizing: border-box; overflow: hidden; }`,
            ...TAB_WIDTHS.map((width, i) =>
                                  `#tab-${i} { width: ${width}px; box-sizing: border-box; overflow: hidden; }`),
          ].join('\n');
          tabbedPane.contentElement.appendChild(style);

          renderElementIntoDOM(tabbedPane, {width: 370});
          await tabbedPane.updateComplete;

          for (const [totalWidth, expectedShown] of expectedByWidth) {
            tabbedPane.element.style.width = `${totalWidth}px`;
            tabbedPane.requestUpdate();
            await tabbedPane.updateComplete;

            assert.strictEqual(tabbedPane.headerElement().getBoundingClientRect().width, totalWidth);
            const shownIndexes =
                Array.from(tabbedPane.tabsElement.children, element => Number(element.id.replace(/^tab-/, '')));
            assert.deepEqual(
                shownIndexes, expectedShown,
                `totalWidth=${totalWidth}, history=[${history.join(',')}], automaticReorder=${automaticReorder}`);
          }
        });
  }

  describe('overflow priority', () => {
    function createPrioritizedPane(width: number): UI.TabbedPane.TabbedPane {
      const tabbedPane = new UI.TabbedPane.TabbedPane();
      tabbedPane.setAutoSelectFirstItemOnShow(false);
      tabbedPane.setAllowTabReorder(true);
      const ids = ['elements', 'console', 'sources', 'network', 'timeline', 'heap-profiler', 'resources'];
      for (const id of ids) {
        tabbedPane.appendTab(id, id, new UI.Widget.Widget());
      }
      tabbedPane.setOverflowPriorityTabIds(['elements', 'console', 'network', 'sources', 'resources']);

      const style = document.createElement('style');
      style.textContent = [
        `.tabbed-pane-header-tabs-drop-down-container { width: ${
            DROP_DOWN_BUTTON_WIDTH}px; box-sizing: border-box; overflow: hidden; }`,
        ...ids.map(id => `#tab-${id} { width: 50px; box-sizing: border-box; overflow: hidden; }`),
      ].join('\n');
      tabbedPane.contentElement.appendChild(style);
      renderElementIntoDOM(tabbedPane, {width});
      return tabbedPane;
    }

    function shownTabIds(tabbedPane: UI.TabbedPane.TabbedPane): string[] {
      return Array.from(tabbedPane.tabsElement.children, element => element.id.replace(/^tab-/, ''));
    }

    it('keeps prioritized tabs visible before lower-priority tabs while preserving tab order', async () => {
      const tabbedPane = createPrioritizedPane(260);
      await tabbedPane.updateComplete;

      // 260px fits 5 tabs (250px) + dropdown (10px): core panels win over timeline and heap-profiler,
      // and stay in their original left-to-right tab order.
      assert.deepEqual(shownTabIds(tabbedPane), ['elements', 'console', 'sources', 'network', 'resources']);

      // 160px fits 3 tabs (150px) + dropdown (10px): network stays visible ahead of sources.
      tabbedPane.element.style.width = '160px';
      tabbedPane.requestUpdate();
      await tabbedPane.updateComplete;
      assert.deepEqual(shownTabIds(tabbedPane), ['elements', 'console', 'network']);
    });

    it('keeps the selected non-priority tab visible in its tab-strip slot', async () => {
      const tabbedPane = createPrioritizedPane(260);
      await tabbedPane.updateComplete;

      tabbedPane.selectTab('timeline', true);
      await tabbedPane.updateComplete;

      assert.deepEqual(shownTabIds(tabbedPane), ['elements', 'console', 'sources', 'network', 'timeline']);
    });

    it('preserves user-reordered tab order when overflowing', async () => {
      const tabbedPane = createPrioritizedPane(260);
      await tabbedPane.updateComplete;

      tabbedPane.moveTab('resources', 0);
      tabbedPane.moveTab('network', 1);
      await tabbedPane.updateComplete;

      assert.deepEqual(tabbedPane.tabIds(),
                       ['resources', 'network', 'elements', 'console', 'sources', 'timeline', 'heap-profiler']);
      assert.deepEqual(shownTabIds(tabbedPane), ['resources', 'network', 'elements', 'console', 'sources']);
    });

    it('keeps a manually reordered non-priority tab visible after selecting another tab', async () => {
      const tabbedPane = createPrioritizedPane(160);
      await tabbedPane.updateComplete;

      assert.deepEqual(shownTabIds(tabbedPane), ['elements', 'console', 'network']);

      tabbedPane.moveTab('timeline', 0);
      tabbedPane.selectTab('elements', true);
      await tabbedPane.updateComplete;

      assert.deepEqual(shownTabIds(tabbedPane), ['timeline', 'elements', 'console']);
    });

    it('keeps lower-priority core tabs visible when moved ahead of Elements, Console, and Network', async () => {
      const tabbedPane = createPrioritizedPane(160);
      await tabbedPane.updateComplete;

      tabbedPane.moveTab('resources', 0);
      tabbedPane.moveTab('sources', 1);
      tabbedPane.selectTab('elements', true);
      await tabbedPane.updateComplete;

      assert.deepEqual(shownTabIds(tabbedPane), ['resources', 'sources', 'elements']);
    });

    it('reorders across hidden gaps in insertBefore without snapping back or misaligning the slider', async () => {
      const tabbedPane = createPrioritizedPane(160);
      tabbedPane.selectTab('console', true);
      await tabbedPane.updateComplete;

      const slider = tabbedPane.contentElement.querySelector<HTMLElement>('.tabbed-pane-tab-slider')!;
      slider.style.transition = 'none';

      // 160px fits 3 tabs: elements, console, network (with sources hidden between console and network).
      assert.deepEqual(shownTabIds(tabbedPane), ['elements', 'console', 'network']);

      const consoleTab = tabbedPane.tabsById.get('console');
      assert.exists(consoleTab);
      tabbedPane.insertBefore(consoleTab, 3);

      assert.deepEqual(shownTabIds(tabbedPane), ['elements', 'network', 'console']);
      assert.deepEqual(tabbedPane.tabIds().slice(0, 3), ['elements', 'network', 'console']);
      assert.approximately(slider.getBoundingClientRect().left, consoleTab.tabElement.getBoundingClientRect().left, 1);

      tabbedPane.requestUpdate();
      await tabbedPane.updateComplete;
      assert.deepEqual(shownTabIds(tabbedPane), ['elements', 'network', 'console']);
    });

    it('moves a tab left past its visible neighbor across a hidden gap via context menu', async () => {
      // 210px fits 4 tabs (200px) + dropdown (10px): elements(0), console(1), network(3), resources(6),
      // with sources(2) hidden between console and network.
      const tabbedPane = createPrioritizedPane(210);
      tabbedPane.setOverflowPriorityTabIds(['elements', 'console', 'network', 'resources']);
      await tabbedPane.updateComplete;

      assert.deepEqual(shownTabIds(tabbedPane), ['elements', 'console', 'network', 'resources']);

      const networkTab = tabbedPane.tabsById.get('network');
      assert.exists(networkTab);
      const menu = getContextMenuForElement(networkTab.tabElement);
      const moveLeft = findMenuItemWithLabel(menu.defaultSection(), 'Move left');
      assert.exists(moveLeft);
      menu.invokeHandler(moveLeft.id());
      await tabbedPane.updateComplete;

      assert.deepEqual(shownTabIds(tabbedPane), ['elements', 'network', 'console', 'resources']);
      assert.deepEqual(tabbedPane.tabIds().slice(0, 4), ['elements', 'network', 'console', 'resources']);
    });

    it('offers and applies Move right across hidden gaps via context menu', async () => {
      // 210px fits 4 tabs: elements(0), console(1), network(3), resources(6).
      // network has model index 3 === visibleCount - 1, yet resources is still visibly to its right.
      const tabbedPane = createPrioritizedPane(210);
      tabbedPane.setOverflowPriorityTabIds(['elements', 'console', 'network', 'resources']);
      await tabbedPane.updateComplete;

      assert.deepEqual(shownTabIds(tabbedPane), ['elements', 'console', 'network', 'resources']);

      const networkTab = tabbedPane.tabsById.get('network');
      assert.exists(networkTab);
      const menu = getContextMenuForElement(networkTab.tabElement);
      const moveRight = findMenuItemWithLabel(menu.defaultSection(), 'Move right');
      assert.exists(moveRight);
      menu.invokeHandler(moveRight.id());
      await tabbedPane.updateComplete;

      assert.deepEqual(shownTabIds(tabbedPane), ['elements', 'console', 'resources', 'network']);
      assert.deepEqual(tabbedPane.tabIds().slice(0, 4), ['elements', 'console', 'resources', 'network']);
    });

    it('replaces the last visible tab when PlusButton reveals an overflow tab across a hidden gap', async () => {
      const tabbedPane = createPrioritizedPane(160);
      await tabbedPane.updateComplete;

      assert.deepEqual(shownTabIds(tabbedPane), ['elements', 'console', 'network']);

      UI.PlusButton.revealOverflowTab(tabbedPane, 'timeline');
      tabbedPane.selectTab('elements', true);
      await tabbedPane.updateComplete;

      assert.deepEqual(shownTabIds(tabbedPane), ['elements', 'console', 'timeline']);
    });

    it('replaces the last visible tab when PlusButton reveals a hidden tab immediately before it', async () => {
      // 260px fits 5 tabs: elements(0), console(1), sources(2), network(3), resources(6),
      // with timeline(4) and heap-profiler(5) hidden between network and resources.
      const tabbedPane = createPrioritizedPane(260);
      await tabbedPane.updateComplete;

      assert.deepEqual(shownTabIds(tabbedPane), ['elements', 'console', 'sources', 'network', 'resources']);

      UI.PlusButton.revealOverflowTab(tabbedPane, 'heap-profiler');
      tabbedPane.selectTab('elements', true);
      await tabbedPane.updateComplete;

      assert.deepEqual(shownTabIds(tabbedPane), ['elements', 'console', 'sources', 'network', 'heap-profiler']);
    });
  });

  describe('compact right toolbar', () => {
    it('sets --tabbed-pane-compact-toolbar when header contents narrow and clears it when wide', async () => {
      const tabbedPane = new UI.TabbedPane.TabbedPane();
      tabbedPane.appendTab('tab1', 'Tab 1', new UI.Widget.Widget());
      const rightToolbar = tabbedPane.rightToolbar();
      const toolbarItem = document.createElement('div');
      toolbarItem.style.width = '100px';
      rightToolbar.appendToolbarItem(new UI.Toolbar.ToolbarItem(toolbarItem));
      renderElementIntoDOM(tabbedPane, {width: 400});
      await tabbedPane.updateComplete;
      await doubleRaf();

      const header = tabbedPane.headerElement();
      assert.strictEqual(getComputedStyle(header).getPropertyValue('--tabbed-pane-compact-toolbar').trim(), '');

      // Narrow the pane so headerContentsElement shrinks below the compact threshold (< ~36px).
      tabbedPane.element.style.width = '120px';
      await doubleRaf();
      assert.strictEqual(getComputedStyle(header).getPropertyValue('--tabbed-pane-compact-toolbar').trim(), '1');

      // Widen past the hysteresis threshold (> compactThreshold + 200px).
      tabbedPane.element.style.width = '400px';
      await doubleRaf();
      assert.strictEqual(getComputedStyle(header).getPropertyValue('--tabbed-pane-compact-toolbar').trim(), '');
    });

    it('does not oscillate when entering compact mode shrinks the right toolbar by > 100px', async () => {
      const tabbedPane = new UI.TabbedPane.TabbedPane();
      tabbedPane.appendTab('tab1', 'Tab 1', new UI.Widget.Widget());
      const style = document.createElement('style');
      style.textContent = `
        .shrinkable-item { width: 150px; }
        @container tabbed-pane-right-toolbar style(--tabbed-pane-compact-toolbar: 1) {
          .shrinkable-item { width: 30px; }
        }
      `;
      tabbedPane.contentElement.appendChild(style);
      const rightToolbar = tabbedPane.rightToolbar();
      const toolbarItem = document.createElement('div');
      toolbarItem.className = 'shrinkable-item';
      rightToolbar.appendToolbarItem(new UI.Toolbar.ToolbarItem(toolbarItem));
      renderElementIntoDOM(tabbedPane, {width: 400});
      await tabbedPane.updateComplete;
      await doubleRaf();

      const header = tabbedPane.headerElement();
      assert.strictEqual(getComputedStyle(header).getPropertyValue('--tabbed-pane-compact-toolbar').trim(), '');
      assert.strictEqual(toolbarItem.getBoundingClientRect().width, 150);

      // Narrow so headerContentsElement drops below compactThreshold (~36px); compact mode frees 120px.
      tabbedPane.element.style.width = '160px';
      await doubleRaf();
      await doubleRaf();
      assert.strictEqual(getComputedStyle(header).getPropertyValue('--tabbed-pane-compact-toolbar').trim(), '1');
      assert.strictEqual(toolbarItem.getBoundingClientRect().width, 30);
    });

    it('sets --tabbed-pane-compact-toolbar when header contents are squeezed to 0px width', async () => {
      const tabbedPane = new UI.TabbedPane.TabbedPane();
      tabbedPane.appendTab('tab1', 'Tab 1', new UI.Widget.Widget());
      const rightToolbar = tabbedPane.rightToolbar();
      const toolbarItem = document.createElement('div');
      toolbarItem.style.width = '150px';
      rightToolbar.appendToolbarItem(new UI.Toolbar.ToolbarItem(toolbarItem));
      // Open narrower than rightToolbar so headerContentsElement is squeezed to 0px width while visible.
      renderElementIntoDOM(tabbedPane, {width: 100});
      await tabbedPane.updateComplete;
      await doubleRaf();

      const header = tabbedPane.headerElement();
      const headerContents = header.querySelector('.tabbed-pane-header-contents')!;
      assert.strictEqual(headerContents.getBoundingClientRect().width, 0);
      assert.isAbove(headerContents.getBoundingClientRect().height, 0);
      assert.strictEqual(getComputedStyle(header).getPropertyValue('--tabbed-pane-compact-toolbar').trim(), '1');
    });
  });

  describe('tab slider', () => {
    it('anchors to the selected tab', async () => {
      const tabbedPane = new UI.TabbedPane.TabbedPane();
      tabbedPane.appendTab('tab1', 'First', new UI.Widget.Widget());
      tabbedPane.appendTab('tab2', 'Second tab', new UI.Widget.Widget());
      renderElementIntoDOM(tabbedPane, {width: 400});
      await tabbedPane.updateComplete;

      const slider = tabbedPane.contentElement.querySelector<HTMLElement>('.tabbed-pane-tab-slider')!;
      slider.style.transition = 'none';

      const tab1El = tabbedPane.tabsElement.querySelector<HTMLElement>('#tab-tab1')!;
      const tab2El = tabbedPane.tabsElement.querySelector<HTMLElement>('#tab-tab2')!;
      assert.approximately(slider.getBoundingClientRect().left, tab1El.getBoundingClientRect().left, 1);
      assert.approximately(slider.getBoundingClientRect().width, tab1El.getBoundingClientRect().width, 1);

      tabbedPane.selectTab('tab2');
      assert.approximately(slider.getBoundingClientRect().left, tab2El.getBoundingClientRect().left, 1);
      assert.approximately(slider.getBoundingClientRect().width, tab2El.getBoundingClientRect().width, 1);
    });

    it('hides in vertical layout', async () => {
      const tabbedPane = new UI.TabbedPane.TabbedPane();
      tabbedPane.appendTab('tab1', 'First', new UI.Widget.Widget());
      tabbedPane.makeVerticalTabLayout();
      renderElementIntoDOM(tabbedPane, {width: 400});
      await tabbedPane.updateComplete;

      const slider = tabbedPane.contentElement.querySelector<HTMLElement>('.tabbed-pane-tab-slider')!;
      assert.strictEqual(getComputedStyle(slider).display, 'none');
    });

    it('hides while a tab is being dragged', async () => {
      const tabbedPane = new UI.TabbedPane.TabbedPane();
      tabbedPane.setAllowTabReorder(true);
      tabbedPane.appendTab('tab1', 'First', new UI.Widget.Widget());
      tabbedPane.appendTab('tab2', 'Second', new UI.Widget.Widget());
      renderElementIntoDOM(tabbedPane, {width: 400});
      await tabbedPane.updateComplete;

      const slider = tabbedPane.contentElement.querySelector<HTMLElement>('.tabbed-pane-tab-slider')!;
      const tab1El = tabbedPane.tabsElement.querySelector<HTMLElement>('#tab-tab1')!;
      assert.notStrictEqual(getComputedStyle(slider).display, 'none');

      const clock = sinon.useFakeTimers({toFake: ['setTimeout', 'clearTimeout']});
      tab1El.dispatchEvent(new PointerEvent('pointerdown', {bubbles: true, composed: true, button: 0}));
      clock.tick(200);
      assert.strictEqual(getComputedStyle(slider).display, 'none');

      document.dispatchEvent(new PointerEvent('pointerup', {bubbles: true, composed: true}));
      assert.notStrictEqual(getComputedStyle(slider).display, 'none');
    });

    it('anchors to the overflow dropdown button only when a tab is selected', async () => {
      const tabbedPane = new UI.TabbedPane.TabbedPane();
      tabbedPane.setAutoSelectFirstItemOnShow(false);
      tabbedPane.appendTab('tab1', 'Very Long Tab Title One', new UI.Widget.Widget());
      tabbedPane.appendTab('tab2', 'Very Long Tab Title Two', new UI.Widget.Widget());
      renderElementIntoDOM(tabbedPane, {width: 40});
      await tabbedPane.updateComplete;

      const slider = tabbedPane.contentElement.querySelector<HTMLElement>('.tabbed-pane-tab-slider')!;
      slider.style.transition = 'none';
      const dropDown =
          tabbedPane.contentElement.querySelector<HTMLElement>('.tabbed-pane-header-tabs-drop-down-container')!;
      assert.exists(dropDown);

      // No tab is selected yet, so the slider should stay collapsed even though the dropdown is shown.
      assert.strictEqual(slider.getBoundingClientRect().width, 0);

      // Selecting an overflowed tab anchors the slider to the dropdown button.
      tabbedPane.selectTab('tab1');
      await tabbedPane.updateComplete;
      assert.approximately(slider.getBoundingClientRect().left, dropDown.getBoundingClientRect().left, 1);
      assert.approximately(slider.getBoundingClientRect().width, dropDown.getBoundingClientRect().width, 1);
    });

    it('hides when the last selected tab is closed', async () => {
      const tabbedPane = new UI.TabbedPane.TabbedPane();
      tabbedPane.appendTab('tab1', 'First', new UI.Widget.Widget());
      renderElementIntoDOM(tabbedPane, {width: 400});
      await tabbedPane.updateComplete;

      const slider = tabbedPane.contentElement.querySelector<HTMLElement>('.tabbed-pane-tab-slider')!;
      assert.notStrictEqual(getComputedStyle(slider).display, 'none');

      tabbedPane.closeTab('tab1');
      await tabbedPane.updateComplete;
      assert.strictEqual(getComputedStyle(slider).display, 'none');
    });
  });
});

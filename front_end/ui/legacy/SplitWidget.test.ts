// Copyright 2024 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import {getEventPromise, raf, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {Directives, html, nothing, render} from '../../ui/lit/lit.js';

import * as UI from './legacy.js';

const {ifDefined} = Directives;
const widgetRef = UI.Widget.widgetRef;
const SplitWidget = UI.SplitWidget.SplitWidget;

function slotChanged(splitWidget: UI.SplitWidget.SplitWidget, slotName: 'main'|'sidebar'): Promise<Event> {
  const slot = splitWidget.contentElement.querySelector(`slot[name="${slotName}"]`);
  assert.exists(slot);
  return getEventPromise(slot, 'slotchange');
}

describe('SplitWidget', () => {
  setupLocaleHooks();
  const env = setupGlobalTestUniverseHooks();
  describe('toggling', () => {
    it('returns the open state of the sidebar', async () => {
      const widget = new SplitWidget(
          true,   // isVertical
          false,  // secondIsSidebar
      );
      widget.showBoth();

      // Sidebar is showing, so toggling it hides it.
      assert.isFalse(widget.toggleSidebar());

      // Now it toggles to make it visible again
      assert.isTrue(widget.toggleSidebar());
    });

    it('does not alert LiveAnnouncer when sidebar strings are empty', () => {
      const alertSpy = sinon.spy(UI.ARIAUtils.LiveAnnouncer, 'alert');
      const widget = new SplitWidget(true, false);
      widget.showBoth();

      widget.toggleSidebar();
      widget.toggleSidebar();

      sinon.assert.notCalled(alertSpy);
    });
  });

  it('can be set to vertical and back', () => {
    const widget = new SplitWidget(false, false);
    widget.setVertical(true);
    assert.isTrue(widget.isVertical());
    widget.setVertical(false);
    assert.isFalse(widget.isVertical());
  });

  it('repositions the resizer when swapping sidebar position', async () => {
    const container = document.createElement('div');
    container.style.display = 'flex';
    container.style.width = '500px';
    container.style.height = '400px';
    renderElementIntoDOM(container, {includeCommonStyles: true});

    let splitWidget!: UI.SplitWidget.SplitWidget;
    const renderSplit = (direction: 'column'|'row', sidebarPosition: 'first'|'second'): void => {
      // clang-format off
      render(html`
        <devtools-split-view
            direction=${direction}
            sidebar-position=${sidebarPosition}
            sidebar-initial-width="150"
            sidebar-initial-height="120"
            ${widgetRef(SplitWidget, e => {splitWidget = e;})}>
          <div slot="main">Main</div>
          <div slot="sidebar">Sidebar</div>
        </devtools-split-view>`,
          container);
      // clang-format on
    };

    renderSplit('column', 'second');
    await UI.Widget.Widget.allUpdatesComplete;
    assert.exists(splitWidget);

    const resizer = splitWidget.resizerElement();
    const sidebar = splitWidget.sidebarWidget()!.element;
    const resizerCenter = (axis: 'x'|'y'): number => {
      const rect = resizer.getBoundingClientRect();
      return axis === 'x' ? rect.left + rect.width / 2 : rect.top + rect.height / 2;
    };

    assert.approximately(resizerCenter('x'), sidebar.getBoundingClientRect().left, 2);

    renderSplit('column', 'first');
    await UI.Widget.Widget.allUpdatesComplete;
    assert.approximately(resizerCenter('x'), sidebar.getBoundingClientRect().right, 2);

    renderSplit('column', 'second');
    await UI.Widget.Widget.allUpdatesComplete;
    assert.approximately(resizerCenter('x'), sidebar.getBoundingClientRect().left, 2);

    renderSplit('row', 'second');
    await UI.Widget.Widget.allUpdatesComplete;
    assert.approximately(resizerCenter('y'), sidebar.getBoundingClientRect().top, 2);

    renderSplit('row', 'first');
    await UI.Widget.Widget.allUpdatesComplete;
    assert.approximately(resizerCenter('y'), sidebar.getBoundingClientRect().bottom, 2);

    splitWidget.detach();
  });

  it('sets jslog attribute with drag tracking on the resizer element', () => {
    const widget = new SplitWidget(true, false);
    assert.strictEqual(widget.resizerElement().getAttribute('jslog'), 'Resizer; track: drag');
  });

  it('exposes the resizer element as a CSS part', () => {
    const widget = new SplitWidget(true, false);
    assert.strictEqual(widget.resizerElement().getAttribute('part'), 'resizer');
  });

  it('styles only its own resizer through ::part(resizer)', async () => {
    const container = renderElementIntoDOM(new UI.Widget.VBox());
    let outerSplitWidget!: UI.SplitWidget.SplitWidget;
    let innerSplitWidget!: UI.SplitWidget.SplitWidget;

    // clang-format off
    render(html`
      <style>.outer::part(resizer) { transform: translateX(2px); }</style>
      <devtools-split-view class="outer" direction="column"
                           ${widgetRef(SplitWidget, e => {outerSplitWidget = e;})}>
        <devtools-split-view slot="main" direction="row"
                             ${widgetRef(SplitWidget, e => {innerSplitWidget = e;})}>
          <div slot="main">Inner main content</div>
          <div slot="sidebar">Inner sidebar content</div>
        </devtools-split-view>
        <div slot="sidebar">Sidebar content</div>
      </devtools-split-view>`,
        container.contentElement);
    // clang-format on
    await UI.Widget.Widget.allUpdatesComplete;

    assert.exists(outerSplitWidget);
    assert.exists(innerSplitWidget);
    assert.strictEqual(getComputedStyle(outerSplitWidget.resizerElement()).transform, 'matrix(1, 0, 0, 1, 2, 0)');
    assert.strictEqual(getComputedStyle(innerSplitWidget.resizerElement()).transform, 'none');
  });

  it('stacks the widgets when an auto-oriented split widget is narrow', () => {
    const container = document.createElement('div');
    container.style.display = 'flex';
    renderElementIntoDOM(container, {includeCommonStyles: true});
    const setContainerSize = (width: number, height: number): void => {
      container.style.width = `${width}px`;
      container.style.height = `${height}px`;
    };

    setContainerSize(360, 500);
    const parent = new UI.Widget.VBox();
    parent.markAsRoot();
    parent.show(container);
    const widget = new SplitWidget(true, true);
    widget.show(parent.element);
    widget.setAutoAdjustOrientation(true);
    assert.isFalse(widget.isVertical(), 'narrow and tall');

    setContainerSize(1000, 300);
    parent.doResize();
    assert.isTrue(widget.isVertical(), 'wide');

    setContainerSize(500, 400);
    parent.doResize();
    assert.isTrue(widget.isVertical(), 'narrow but even shorter');

    setContainerSize(360, 500);
    parent.doResize();
    assert.isFalse(widget.isVertical(), 'narrow and tall again');

    parent.detach();
  });

  it('can be instantiated from the template', async () => {
    const container = document.createElement('div');
    renderElementIntoDOM(container);
    let widget!: UI.SplitWidget.SplitWidget;

    // clang-format off
    render(
        html`
      <devtools-split-view direction="column" sidebar-initial-size="100"
                             ${widgetRef(SplitWidget, e => {widget = e;})}>
        <div slot="main">Main content</div>
        <div slot="sidebar">Sidebar content</div>
      </devtools-split-view>`,
        container, {host: this});
    // clang-format on

    await Promise.all([slotChanged(widget, 'main'), slotChanged(widget, 'sidebar')]);

    assert.exists(widget);
    assert.exists(widget.mainWidget());
    assert.strictEqual(widget.mainWidget()!.contentElement.textContent!.trim(), 'Main content');
    assert.strictEqual(widget.sidebarWidget()!.contentElement.textContent!.trim(), 'Sidebar content');
    assert.isFalse(widget.shouldHideOnDetach());

    widget.detach();
  });

  it('does not revert main widget when previous widget uses hideOnDetach', async () => {
    const container = document.createElement('div');
    renderElementIntoDOM(container);

    const splitWidget = new SplitWidget(true, false);
    splitWidget.markAsRoot();
    splitWidget.show(container);

    const widget1 = new UI.Widget.Widget();
    widget1.setHideOnDetach();
    splitWidget.setMainWidget(widget1);
    assert.strictEqual(splitWidget.mainWidget(), widget1);

    const widget2 = new UI.Widget.Widget();
    splitWidget.setMainWidget(widget2);
    assert.strictEqual(splitWidget.mainWidget(), widget2);

    await slotChanged(splitWidget, 'main');
    assert.strictEqual(splitWidget.mainWidget(), widget2);

    splitWidget.detach();
  });

  it('toggles main widget visibility via show attribute on template', async () => {
    const container = document.createElement('div');
    renderElementIntoDOM(container);
    let splitWidget!: UI.SplitWidget.SplitWidget;

    const renderSplitView = (show: UI.SplitWidget.ShowAttribute) => {
      // clang-format off
      render(
          html`
        <devtools-split-view direction="column" sidebar-position="second"
                             show=${show}
                             ${widgetRef(SplitWidget, e => {splitWidget = e;})}>
          <div slot="main">Main content</div>
          <div slot="sidebar">Sidebar content</div>
        </devtools-split-view>`,
          container);
      // clang-format on
    };

    renderSplitView('sidebar');
    await Promise.all([slotChanged(splitWidget, 'main'), slotChanged(splitWidget, 'sidebar')]);

    assert.exists(splitWidget);
    assert.strictEqual(splitWidget.showMode(), UI.SplitWidget.ShowMode.ONLY_SIDEBAR);
    assert.isFalse(splitWidget.mainWidget()?.isShowing());
    assert.isTrue(splitWidget.sidebarWidget()?.isShowing());

    renderSplitView('both');

    assert.strictEqual(splitWidget.showMode(), UI.SplitWidget.ShowMode.BOTH);
    assert.isTrue(splitWidget.mainWidget()?.isShowing());
    assert.isTrue(splitWidget.sidebarWidget()?.isShowing());

    renderSplitView('sidebar');

    assert.strictEqual(splitWidget.showMode(), UI.SplitWidget.ShowMode.ONLY_SIDEBAR);
    assert.isFalse(splitWidget.mainWidget()?.isShowing());
    assert.isTrue(splitWidget.sidebarWidget()?.isShowing());

    splitWidget.detach();
  });

  it('toggles sidebar widget visibility via show attribute on template', async () => {
    const container = document.createElement('div');
    renderElementIntoDOM(container);
    let splitWidget!: UI.SplitWidget.SplitWidget;

    const renderSplitView = (show: UI.SplitWidget.ShowAttribute) => {
      // clang-format off
      render(
          html`
        <devtools-split-view direction="column" sidebar-position="second"
                             show=${show}
                             ${widgetRef(SplitWidget, e => {splitWidget = e;})}>
          <div slot="main">Main content</div>
          <div slot="sidebar">Sidebar content</div>
        </devtools-split-view>`,
          container);
      // clang-format on
    };

    renderSplitView('main');
    await Promise.all([slotChanged(splitWidget, 'main'), slotChanged(splitWidget, 'sidebar')]);

    assert.exists(splitWidget);
    assert.strictEqual(splitWidget.showMode(), UI.SplitWidget.ShowMode.ONLY_MAIN);
    assert.isTrue(splitWidget.mainWidget()?.isShowing());
    assert.isFalse(splitWidget.sidebarWidget()?.isShowing());

    renderSplitView('both');

    assert.strictEqual(splitWidget.showMode(), UI.SplitWidget.ShowMode.BOTH);
    assert.isTrue(splitWidget.mainWidget()?.isShowing());
    assert.isTrue(splitWidget.sidebarWidget()?.isShowing());

    renderSplitView('main');

    assert.strictEqual(splitWidget.showMode(), UI.SplitWidget.ShowMode.ONLY_MAIN);
    assert.isTrue(splitWidget.mainWidget()?.isShowing());
    assert.isFalse(splitWidget.sidebarWidget()?.isShowing());

    splitWidget.detach();
  });

  it('preserves slotted main and sidebar widgets across disconnect macrotask and reconnect', async () => {
    const clock = sinon.useFakeTimers({toFake: ['setTimeout', 'clearTimeout']});
    const host = new UI.Widget.Widget();
    renderElementIntoDOM(host);
    let splitWidget!: UI.SplitWidget.SplitWidget;

    class MinWidthSidebar extends UI.Widget.Widget {
      constructor(element?: HTMLElement) {
        super(element);
        this.setMinimumSize(125, 0);
      }
    }

    const renderSplitView = (show: UI.SplitWidget.ShowAttribute) => {
      // clang-format off
      render(html`
        <devtools-split-view direction="column" sidebar-position="first" show=${show}
                             ${widgetRef(SplitWidget, e => {splitWidget = e;})}>
          <devtools-widget slot="sidebar" ${UI.Widget.widget(MinWidthSidebar)}></devtools-widget>
          <devtools-widget slot="main" ${UI.Widget.widget(UI.Widget.VBox)}></devtools-widget>
        </devtools-split-view>`, host.contentElement);
      // clang-format on
    };

    try {
      renderSplitView('both');
      await Promise.all([slotChanged(splitWidget, 'main'), slotChanged(splitWidget, 'sidebar')]);
      const mainBefore = splitWidget.mainWidget();
      const sidebarBefore = splitWidget.sidebarWidget();
      assert.exists(mainBefore);
      assert.exists(sidebarBefore);

      renderSplitView('main');
      host.detach();
      await clock.tickAsync(0);

      renderElementIntoDOM(host);
      assert.isTrue(sidebarBefore.isHidden());
      renderSplitView('both');

      assert.strictEqual(splitWidget.mainWidget(), mainBefore);
      assert.strictEqual(splitWidget.sidebarWidget(), sidebarBefore);
      assert.isAtLeast(splitWidget.calculateConstraints().minimum.width, 125);
    } finally {
      host.detach();
    }
  });

  it('keeps dynamically slotted main and sidebar widgets hidden when show attribute hides them', async () => {
    const container = document.createElement('div');
    renderElementIntoDOM(container);
    let splitWidget!: UI.SplitWidget.SplitWidget;

    const renderSplitView = (slotMain: boolean, slotSidebar: boolean, show: UI.SplitWidget.ShowAttribute) => {
      // clang-format off
      render(
          html`
        <devtools-split-view direction="column" sidebar-position="second"
                             show=${show}
                             ${widgetRef(SplitWidget, e => {splitWidget = e;})}>
          ${slotMain ? html`<devtools-widget slot="main"></devtools-widget>` : nothing}
          ${slotSidebar ? html`<devtools-widget slot="sidebar"></devtools-widget>` : nothing}
        </devtools-split-view>`,
          container);
      // clang-format on
    };

    renderSplitView(false, true, 'sidebar');
    await slotChanged(splitWidget, 'sidebar');

    assert.isNull(splitWidget.mainWidget());
    assert.isTrue(splitWidget.sidebarWidget()?.isShowing());

    renderSplitView(true, true, 'sidebar');
    await slotChanged(splitWidget, 'main');

    assert.exists(splitWidget.mainWidget());
    assert.isFalse(splitWidget.mainWidget()?.isShowing());
    assert.isTrue(splitWidget.sidebarWidget()?.isShowing());

    renderSplitView(true, false, 'main');
    await slotChanged(splitWidget, 'sidebar');

    assert.isTrue(splitWidget.mainWidget()?.isShowing());

    renderSplitView(true, true, 'main');
    await slotChanged(splitWidget, 'sidebar');

    assert.exists(splitWidget.sidebarWidget());
    assert.isTrue(splitWidget.mainWidget()?.isShowing());
    assert.isFalse(splitWidget.sidebarWidget()?.isShowing());

    splitWidget.detach();
  });

  it('enforces size constraints across nested split widgets', () => {
    interface BoundingBox {
      left: number;
      right: number;
      top: number;
      bottom: number;
    }

    function showRootSplitWidget(splitWidget: UI.SplitWidget.SplitWidget): UI.SplitWidget.SplitWidget {
      splitWidget.element.style.position = 'absolute';
      splitWidget.element.style.top = '0';
      splitWidget.element.style.left = '0';
      splitWidget.element.style.height = '500px';
      splitWidget.element.style.width = '500px';
      renderElementIntoDOM(splitWidget, {includeCommonStyles: true});
      return splitWidget;
    }

    function getBoundingBoxes(widgets: Record<string, UI.Widget.AnyWidget>): Record<string, BoundingBox> {
      return Object.fromEntries(Object.entries(widgets).map(([name, widget]) => {
        const {left, right, top, bottom} = widget.element.getBoundingClientRect();
        return [name, {left, right, top, bottom}];
      }));
    }

    // Create the initial split widget hierarchy.
    const splitWidget = new SplitWidget(true, true, 'splitWidgetStateSettingName.splitWidget', 250, 250);
    showRootSplitWidget(splitWidget);

    const mainWidget = new UI.Widget.Widget();
    mainWidget.setMinimumSize(100, 80);
    splitWidget.setMainWidget(mainWidget);

    const firstSidebarWidget = new UI.Widget.Widget();
    firstSidebarWidget.setMinimumSize(40, 70);
    splitWidget.setSidebarWidget(firstSidebarWidget);

    const widgets: Record<string, UI.Widget.AnyWidget> = {
      splitWidget,
      mainWidget,
      sidebarWidget: firstSidebarWidget,
    };
    assert.deepEqual(getBoundingBoxes(widgets), {
      splitWidget: {left: 0, right: 500, top: 0, bottom: 500},
      mainWidget: {left: 0, right: 250, top: 0, bottom: 500},
      sidebarWidget: {left: 251, right: 500, top: 0, bottom: 500},
    });

    // Resize the sidebar below its minimum width.
    splitWidget.setSidebarSize(30);
    assert.deepEqual(getBoundingBoxes(widgets), {
      splitWidget: {left: 0, right: 500, top: 0, bottom: 500},
      mainWidget: {left: 0, right: 459, top: 0, bottom: 500},
      sidebarWidget: {left: 460, right: 500, top: 0, bottom: 500},
    });

    // Increase the sidebar widget minimum width.
    firstSidebarWidget.setMinimumSize(90, 70);
    assert.deepEqual(getBoundingBoxes(widgets), {
      splitWidget: {left: 0, right: 500, top: 0, bottom: 500},
      mainWidget: {left: 0, right: 409, top: 0, bottom: 500},
      sidebarWidget: {left: 410, right: 500, top: 0, bottom: 500},
    });

    // Switch the split widget orientation to horizontal.
    splitWidget.setVertical(false);
    assert.deepEqual(getBoundingBoxes(widgets), {
      splitWidget: {left: 0, right: 500, top: 0, bottom: 500},
      mainWidget: {left: 0, right: 500, top: 0, bottom: 250},
      sidebarWidget: {left: 0, right: 500, top: 251, bottom: 500},
    });

    // Increase the main widget minimum size.
    mainWidget.setMinimumSize(450, 450);
    assert.deepEqual(getBoundingBoxes(widgets), {
      splitWidget: {left: 0, right: 500, top: 0, bottom: 500},
      mainWidget: {left: 0, right: 500, top: 0, bottom: 450},
      sidebarWidget: {left: 0, right: 500, top: 451, bottom: 500},
    });

    // Restore the main widget minimum size and resize the sidebar.
    mainWidget.setMinimumSize(100, 80);
    splitWidget.setSidebarSize(450);
    assert.deepEqual(getBoundingBoxes(widgets), {
      splitWidget: {left: 0, right: 500, top: 0, bottom: 500},
      mainWidget: {left: 0, right: 500, top: 0, bottom: 80},
      sidebarWidget: {left: 0, right: 500, top: 81, bottom: 500},
    });

    // Wrap the main widget inside a nested split widget with a hidden sidebar.
    const childSplitWidget = new SplitWidget(false, true, 'splitWidgetStateSettingName.childsplitWidget', 100, 100);
    childSplitWidget.hideSidebar();
    childSplitWidget.setMainWidget(mainWidget);
    splitWidget.setMainWidget(childSplitWidget);
    widgets['childSplitWidget'] = childSplitWidget;
    assert.deepEqual(getBoundingBoxes(widgets), {
      splitWidget: {left: 0, right: 500, top: 0, bottom: 500},
      mainWidget: {left: 0, right: 500, top: 0, bottom: 80},
      sidebarWidget: {left: 0, right: 500, top: 81, bottom: 500},
      childSplitWidget: {left: 0, right: 500, top: 0, bottom: 80},
    });

    // Attach a sidebar widget while the nested sidebar is hidden.
    const secondSidebarWidget = new UI.Widget.Widget();
    secondSidebarWidget.setMinimumSize(60, 60);
    childSplitWidget.setSidebarWidget(secondSidebarWidget);
    widgets['secondSidebarWidget'] = secondSidebarWidget;
    assert.deepEqual(getBoundingBoxes(widgets), {
      splitWidget: {left: 0, right: 500, top: 0, bottom: 500},
      mainWidget: {left: 0, right: 500, top: 0, bottom: 80},
      sidebarWidget: {left: 0, right: 500, top: 81, bottom: 500},
      childSplitWidget: {left: 0, right: 500, top: 0, bottom: 80},
      secondSidebarWidget: {left: 0, right: 0, top: 0, bottom: 0},
    });

    // Show both panes of the nested split widget.
    childSplitWidget.showBoth();
    assert.deepEqual(getBoundingBoxes(widgets), {
      splitWidget: {left: 0, right: 500, top: 0, bottom: 500},
      mainWidget: {left: 0, right: 500, top: 0, bottom: 80},
      sidebarWidget: {left: 0, right: 500, top: 142, bottom: 500},
      childSplitWidget: {left: 0, right: 500, top: 0, bottom: 141},
      secondSidebarWidget: {left: 0, right: 500, top: 81, bottom: 141},
    });

    // Detach the nested sidebar widget.
    secondSidebarWidget.detach();
    delete widgets['secondSidebarWidget'];
    assert.deepEqual(getBoundingBoxes(widgets), {
      splitWidget: {left: 0, right: 500, top: 0, bottom: 500},
      mainWidget: {left: 0, right: 500, top: 0, bottom: 80},
      sidebarWidget: {left: 0, right: 500, top: 102, bottom: 500},
      childSplitWidget: {left: 0, right: 500, top: 0, bottom: 101},
    });

    // Attach another sidebar widget to the nested split widget.
    const thirdSidebarWidget = new UI.Widget.Widget();
    thirdSidebarWidget.setMinimumSize(80, 80);
    childSplitWidget.setSidebarWidget(thirdSidebarWidget);
    widgets['thirdSidebarWidget'] = thirdSidebarWidget;
    assert.deepEqual(getBoundingBoxes(widgets), {
      splitWidget: {left: 0, right: 500, top: 0, bottom: 500},
      mainWidget: {left: 0, right: 500, top: 0, bottom: 80},
      sidebarWidget: {left: 0, right: 500, top: 162, bottom: 500},
      childSplitWidget: {left: 0, right: 500, top: 0, bottom: 161},
      thirdSidebarWidget: {left: 0, right: 500, top: 81, bottom: 161},
    });

    // Swap main and sidebar positions in the root split widget.
    splitWidget.setSecondIsSidebar(false);
    assert.deepEqual(getBoundingBoxes(widgets), {
      splitWidget: {left: 0, right: 500, top: 0, bottom: 500},
      mainWidget: {left: 0, right: 500, top: 339, bottom: 419},
      sidebarWidget: {left: 0, right: 500, top: 0, bottom: 338},
      childSplitWidget: {left: 0, right: 500, top: 339, bottom: 500},
      thirdSidebarWidget: {left: 0, right: 500, top: 420, bottom: 500},
    });

    // Set minimum and preferred sizes across the hierarchy.
    firstSidebarWidget.setMinimumAndPreferredSizes(50, 50, 100, 100);
    mainWidget.setMinimumAndPreferredSizes(50, 50, 200, 200);
    thirdSidebarWidget.setMinimumAndPreferredSizes(49, 49, 99, 99);
    splitWidget.setSidebarSize(260);
    assert.deepEqual(getBoundingBoxes(widgets), {
      splitWidget: {left: 0, right: 500, top: 0, bottom: 500},
      mainWidget: {left: 0, right: 500, top: 260, bottom: 420},
      sidebarWidget: {left: 0, right: 500, top: 0, bottom: 259},
      childSplitWidget: {left: 0, right: 500, top: 260, bottom: 500},
      thirdSidebarWidget: {left: 0, right: 500, top: 421, bottom: 500},
    });

    // Resize the sidebar below its preferred size.
    splitWidget.setSidebarSize(80);
    assert.deepEqual(getBoundingBoxes(widgets), {
      splitWidget: {left: 0, right: 500, top: 0, bottom: 500},
      mainWidget: {left: 0, right: 500, top: 81, bottom: 400},
      sidebarWidget: {left: 0, right: 500, top: 0, bottom: 80},
      childSplitWidget: {left: 0, right: 500, top: 81, bottom: 500},
      thirdSidebarWidget: {left: 0, right: 500, top: 401, bottom: 500},
    });

    // Shrink the nested split widget proportionally between minimum and preferred sizes.
    splitWidget.setSidebarSize(320);
    assert.deepEqual(getBoundingBoxes(widgets), {
      splitWidget: {left: 0, right: 500, top: 0, bottom: 500},
      mainWidget: {left: 0, right: 500, top: 320, bottom: 440},
      sidebarWidget: {left: 0, right: 500, top: 0, bottom: 319},
      childSplitWidget: {left: 0, right: 500, top: 320, bottom: 500},
      thirdSidebarWidget: {left: 0, right: 500, top: 441, bottom: 500},
    });

    // Resize the sidebar inside the nested split widget to 50px.
    childSplitWidget.setSidebarSize(50);
    assert.deepEqual(getBoundingBoxes(widgets), {
      splitWidget: {left: 0, right: 500, top: 0, bottom: 500},
      mainWidget: {left: 0, right: 500, top: 320, bottom: 449},
      sidebarWidget: {left: 0, right: 500, top: 0, bottom: 319},
      childSplitWidget: {left: 0, right: 500, top: 320, bottom: 500},
      thirdSidebarWidget: {left: 0, right: 500, top: 450, bottom: 500},
    });

    // Resize the sidebar inside the nested split widget to 120px.
    childSplitWidget.setSidebarSize(120);
    assert.deepEqual(getBoundingBoxes(widgets), {
      splitWidget: {left: 0, right: 500, top: 0, bottom: 500},
      mainWidget: {left: 0, right: 500, top: 320, bottom: 380},
      sidebarWidget: {left: 0, right: 500, top: 0, bottom: 319},
      childSplitWidget: {left: 0, right: 500, top: 320, bottom: 500},
      thirdSidebarWidget: {left: 0, right: 500, top: 381, bottom: 500},
    });

    // Give the nested split widget more space.
    splitWidget.setSidebarSize(170);
    assert.deepEqual(getBoundingBoxes(widgets), {
      splitWidget: {left: 0, right: 500, top: 0, bottom: 500},
      mainWidget: {left: 0, right: 500, top: 170, bottom: 380},
      sidebarWidget: {left: 0, right: 500, top: 0, bottom: 169},
      childSplitWidget: {left: 0, right: 500, top: 170, bottom: 500},
      thirdSidebarWidget: {left: 0, right: 500, top: 381, bottom: 500},
    });

    // Give the nested split widget less space.
    splitWidget.setSidebarSize(360);
    assert.deepEqual(getBoundingBoxes(widgets), {
      splitWidget: {left: 0, right: 500, top: 0, bottom: 500},
      mainWidget: {left: 0, right: 500, top: 360, bottom: 451},
      sidebarWidget: {left: 0, right: 500, top: 0, bottom: 359},
      childSplitWidget: {left: 0, right: 500, top: 360, bottom: 500},
      thirdSidebarWidget: {left: 0, right: 500, top: 452, bottom: 500},
    });

    splitWidget.detach();
  });

  describe('devtools-split-view construction attributes', () => {
    interface SplitViewOptions {
      direction?: 'row'|'column';
      name?: string;
      show?: UI.SplitWidget.ShowAttribute;
      sidebarInitialSize?: string;
      sidebarInitialWidth?: string;
      sidebarInitialHeight?: string;
      constraintsInDip?: boolean;
    }

    async function renderSplitView(options: SplitViewOptions, size = 1000): Promise<UI.SplitWidget.SplitWidget> {
      const container = document.createElement('div');
      container.style.display = 'flex';
      container.style.width = `${size}px`;
      container.style.height = `${size}px`;
      renderElementIntoDOM(container, {includeCommonStyles: true, allowMultipleChildren: true});
      let widget!: UI.SplitWidget.SplitWidget;

      // clang-format off
      render(
          html`
        <devtools-split-view direction=${options.direction ?? 'column'} sidebar-position="second"
                             name=${ifDefined(options.name)} show=${ifDefined(options.show)}
                             sidebar-initial-size=${ifDefined(options.sidebarInitialSize)}
                             sidebar-initial-width=${ifDefined(options.sidebarInitialWidth)}
                             sidebar-initial-height=${ifDefined(options.sidebarInitialHeight)}
                             ?constraints-in-dip=${Boolean(options.constraintsInDip)}
                             ${widgetRef(SplitWidget, e => {widget = e;})}>
          <div slot="main">Main content</div>
          <div slot="sidebar">Sidebar content</div>
        </devtools-split-view>`,
          container);
      // clang-format on

      assert.exists(widget);
      await widget.updateComplete;
      return widget;
    }

    it('uses sidebar-initial-width for column splits', async () => {
      const widget =
          await renderSplitView({direction: 'column', sidebarInitialWidth: '555', sidebarInitialHeight: '300'});
      assert.isTrue(widget.isVertical());
      assert.strictEqual(widget.sidebarSize(), 555);
      widget.detach();
    });

    it('uses sidebar-initial-height for row splits', async () => {
      const widget = await renderSplitView({direction: 'row', sidebarInitialWidth: '555', sidebarInitialHeight: '300'});
      assert.isFalse(widget.isVertical());
      assert.strictEqual(widget.sidebarSize(), 300);
      widget.detach();
    });

    it('falls back to sidebar-initial-size per orientation', async () => {
      const rowWidget =
          await renderSplitView({direction: 'row', sidebarInitialSize: '150', sidebarInitialWidth: '555'});
      assert.strictEqual(rowWidget.sidebarSize(), 150);
      rowWidget.detach();

      const columnWidget = await renderSplitView({direction: 'column', sidebarInitialSize: '150'});
      assert.strictEqual(columnWidget.sidebarSize(), 150);
      columnWidget.detach();
    });

    it('supports sidebar-initial-size="minimized"', async () => {
      const widget = await renderSplitView({direction: 'column', sidebarInitialSize: 'minimized'});
      assert.isTrue(widget.isSidebarMinimized());
      widget.detach();
    });

    it('defaults height to 200 when only sidebar-initial-width is set', async () => {
      const widget = await renderSplitView({direction: 'row', sidebarInitialWidth: '555'});
      assert.isFalse(widget.isVertical());
      assert.strictEqual(widget.sidebarSize(), 200);
      widget.detach();
    });

    it('defaults width to 200 when only sidebar-initial-height is set', async () => {
      const widget = await renderSplitView({direction: 'column', sidebarInitialHeight: '300'});
      assert.isTrue(widget.isVertical());
      assert.strictEqual(widget.sidebarSize(), 200);
      widget.detach();
    });

    it('applies constraints in DIP when constraints-in-dip attribute is set', async () => {
      // Stubbing zoomFactor() only affects #applyConstraints(); cssToDIP()/dipToCSS()
      // keep using the real zoom factor (1). So the minimum of 100 plus the 1px
      // splitter border is scaled by 2 (202), unless constraints-in-dip is set (101).
      sinon.stub(UI.ZoomManager.ZoomManager.instance(), 'zoomFactor').returns(2);

      const cssWidget = await renderSplitView({sidebarInitialSize: '50'}, 500);
      const cssSidebar = cssWidget.sidebarWidget();
      assert.exists(cssSidebar);
      cssSidebar.setMinimumSize(100, 0);
      assert.strictEqual(cssWidget.sidebarSize(), 202);
      cssWidget.detach();

      const dipWidget = await renderSplitView({sidebarInitialSize: '50', constraintsInDip: true}, 500);
      const dipSidebar = dipWidget.sidebarWidget();
      assert.exists(dipSidebar);
      dipSidebar.setMinimumSize(100, 0);
      assert.strictEqual(dipWidget.sidebarSize(), 101);
      dipWidget.detach();
    });
  });

  it('does not invoke show-mode methods redundantly when show attribute matches current showMode', async () => {
    const container = renderElementIntoDOM(new UI.Widget.VBox());
    let splitWidget!: UI.SplitWidget.SplitWidget;

    const renderWithShow = (show: 'main'|'sidebar'|'both') => {
      render(html`<devtools-split-view direction="column" show=${show} ${widgetRef(SplitWidget, w => {
               splitWidget = w;
             })}></devtools-split-view>`, container.contentElement);
    };

    renderWithShow('main');
    assert.exists(splitWidget);
    await UI.Widget.Widget.allUpdatesComplete;
    assert.strictEqual(splitWidget.showMode(), UI.SplitWidget.ShowMode.ONLY_MAIN);

    const hideSidebarSpy = sinon.spy(splitWidget, 'hideSidebar');
    const hideMainSpy = sinon.spy(splitWidget, 'hideMain');
    const showBothSpy = sinon.spy(splitWidget, 'showBoth');

    // Re-rendering with the already-active showMode does not snap/re-invoke hideSidebar.
    renderWithShow('main');
    sinon.assert.notCalled(hideSidebarSpy);

    // Transitioning to 'sidebar', then re-rendering 'sidebar' calls hideMain once.
    renderWithShow('sidebar');
    renderWithShow('sidebar');
    sinon.assert.calledOnce(hideMainSpy);

    // Transitioning to 'both', then re-rendering 'both' calls showBoth once.
    renderWithShow('both');
    renderWithShow('both');
    sinon.assert.calledOnce(showBothSpy);
    container.detach();
  });

  it('installs declarative custom resizers from resizer attribute and updates dynamically', async () => {
    const container = renderElementIntoDOM(new UI.Widget.VBox());

    const renderWithResizer =
        (useTabbedPane: boolean, resizer: string|typeof nothing = 'custom-resizer', noSplitter = false) => {
          // clang-format off
      render(html`
        <devtools-split-view direction="row" sidebar-position="second"
            resizer=${resizer} ?no-splitter=${noSplitter}>
          <div slot="main">Main</div>
          ${useTabbedPane ? html`
            <devtools-tabbed-pane id="custom-resizer" slot="sidebar">
              <div id="tab-1" label="Tab 1">Content</div>
            </devtools-tabbed-pane>
          ` : html`
            <div slot="sidebar">
              <div id="custom-resizer" class="custom-header">Header</div>
            </div>
          `}
        </devtools-split-view>`, container.contentElement);
          // clang-format on
        };

    renderWithResizer(false, 'custom-resizer', true);
    await UI.Widget.Widget.allUpdatesComplete;

    const splitElement = container.contentElement.querySelector('devtools-split-view')!;
    const splitWidget = splitElement.getWidget()!;
    const defaultResizer = splitWidget.resizerElement() as HTMLElement;
    const customDiv = container.contentElement.querySelector<HTMLElement>('#custom-resizer')!;
    assert.strictEqual(defaultResizer.style.getPropertyValue('cursor'), '');
    assert.isTrue(defaultResizer.classList.contains('hidden'));
    assert.strictEqual(customDiv.style.getPropertyValue('cursor'), 'ns-resize');

    // Switching the resizer target to a <devtools-tabbed-pane> installs its shadow header element.
    renderWithResizer(true, 'custom-resizer', false);
    await UI.Widget.Widget.allUpdatesComplete;

    const tabbedPane = container.contentElement.querySelector('devtools-tabbed-pane')!.getWidget()!;
    const tabbedHeader = tabbedPane.headerElement() as HTMLElement;
    assert.strictEqual(customDiv.style.getPropertyValue('cursor'), '');
    assert.isFalse(defaultResizer.classList.contains('hidden'));
    assert.strictEqual(tabbedHeader.style.getPropertyValue('cursor'), 'ns-resize');

    // Removing the resizer attribute restores the built-in resizer.
    renderWithResizer(true, nothing, false);
    await UI.Widget.Widget.allUpdatesComplete;

    assert.strictEqual(tabbedHeader.style.getPropertyValue('cursor'), '');
    assert.strictEqual(defaultResizer.style.getPropertyValue('cursor'), 'ns-resize');
    container.detach();
  });

  it('keeps the default resizer hidden across show-mode transitions with resizer and no-splitter', async () => {
    const container = renderElementIntoDOM(new UI.Widget.VBox());

    const renderSplit = (show: UI.SplitWidget.ShowAttribute, resizer: string|typeof nothing, noSplitter: boolean) => {
      // clang-format off
      render(html`
        <devtools-split-view direction="row" sidebar-position="second"
            show=${show} resizer=${resizer} ?no-splitter=${noSplitter}>
          <div slot="main">Main</div>
          <div slot="sidebar">
            <div id="custom-resizer">Header</div>
          </div>
        </devtools-split-view>`, container.contentElement);
      // clang-format on
    };

    // Initial show="main" with custom resizer (without no-splitter) keeps default resizer hidden.
    renderSplit('main', 'custom-resizer', false);
    await UI.Widget.Widget.allUpdatesComplete;

    const splitWidget = container.contentElement.querySelector('devtools-split-view')!.getWidget()!;
    const defaultResizer = splitWidget.resizerElement() as HTMLElement;
    assert.isTrue(defaultResizer.classList.contains('hidden'));

    // Switching to show="both" without no-splitter reveals the splitter border.
    renderSplit('both', 'custom-resizer', false);
    await UI.Widget.Widget.allUpdatesComplete;
    assert.isFalse(defaultResizer.classList.contains('hidden'));

    // Switching show="main" -> show="both" with no-splitter keeps default resizer hidden.
    renderSplit('main', 'custom-resizer', true);
    await UI.Widget.Widget.allUpdatesComplete;
    assert.isTrue(defaultResizer.classList.contains('hidden'));

    renderSplit('both', 'custom-resizer', true);
    await UI.Widget.Widget.allUpdatesComplete;
    assert.isTrue(defaultResizer.classList.contains('hidden'));

    // Removing resizer while show="main" keeps default resizer hidden until show="both".
    renderSplit('main', nothing, false);
    await UI.Widget.Widget.allUpdatesComplete;
    assert.isTrue(defaultResizer.classList.contains('hidden'));

    renderSplit('both', nothing, false);
    await UI.Widget.Widget.allUpdatesComplete;
    assert.isFalse(defaultResizer.classList.contains('hidden'));
    container.detach();
  });

  it('preserves imperative resizers when connecting or reparenting <devtools-split-view> without resizer', async () => {
    const containerA = renderElementIntoDOM(new UI.Widget.VBox());
    const containerB = renderElementIntoDOM(new UI.Widget.VBox(), {allowMultipleChildren: true});
    const detachedHost = document.createElement('div');
    // clang-format off
    render(html`
      <devtools-split-view direction="row" sidebar-position="second">
        <div slot="main">Main</div>
        <div slot="sidebar"><div class="imperative-handle">Handle</div></div>
      </devtools-split-view>`, detachedHost);
    // clang-format on

    const splitElement = detachedHost.querySelector('devtools-split-view')!;
    const splitWidget = UI.Widget.Widget.getOrCreateWidget(splitElement) as UI.SplitWidget.SplitWidget;
    const handle = splitElement.querySelector<HTMLElement>('.imperative-handle')!;
    const defaultResizer = splitWidget.resizerElement() as HTMLElement;
    splitWidget.hideDefaultResizer();
    splitWidget.installResizer(handle);

    splitWidget.show(containerA.contentElement);
    await UI.Widget.Widget.allUpdatesComplete;
    assert.strictEqual(handle.style.getPropertyValue('cursor'), 'ns-resize');
    assert.strictEqual(defaultResizer.style.getPropertyValue('cursor'), '');

    splitWidget.show(containerB.contentElement);
    await UI.Widget.Widget.allUpdatesComplete;
    assert.strictEqual(handle.style.getPropertyValue('cursor'), 'ns-resize');
    assert.strictEqual(defaultResizer.style.getPropertyValue('cursor'), '');

    containerA.detach();
    containerB.detach();
  });

  it('uninstalls external declarative resizers on disconnect', async () => {
    const container = renderElementIntoDOM(new UI.Widget.VBox());

    const renderSplit = (showSplit: boolean) => {
      // clang-format off
      render(html`
        <div class="external-header" id="external-resizer">Header</div>
        ${showSplit ? html`
          <devtools-split-view direction="row" sidebar-position="second" resizer="external-resizer">
            <div slot="main">Main</div>
            <div slot="sidebar">Sidebar</div>
          </devtools-split-view>
        ` : nothing}`, container.contentElement);
      // clang-format on
    };

    renderSplit(true);
    await UI.Widget.Widget.allUpdatesComplete;

    const externalResizer = container.contentElement.querySelector<HTMLElement>('.external-header')!;
    assert.strictEqual(externalResizer.style.getPropertyValue('cursor'), 'ns-resize');

    renderSplit(false);
    await UI.Widget.Widget.allUpdatesComplete;
    assert.strictEqual(externalResizer.style.getPropertyValue('cursor'), '');

    container.detach();
  });

  it('observes external resizer id mutations', async () => {
    const container = renderElementIntoDOM(new UI.Widget.VBox());

    const renderSplit = (resizerId: string|typeof nothing) => {
      // clang-format off
      render(html`
        <div class="external-header" id=${resizerId}>Header</div>
        <devtools-split-view direction="row" sidebar-position="second" resizer="external-resizer">
          <div slot="main">Main</div>
          <div slot="sidebar">Sidebar</div>
        </devtools-split-view>`, container.contentElement);
      // clang-format on
    };

    renderSplit(nothing);
    await UI.Widget.Widget.allUpdatesComplete;

    const externalResizer = container.contentElement.querySelector<HTMLElement>('.external-header')!;
    assert.strictEqual(externalResizer.style.getPropertyValue('cursor'), '');

    renderSplit('external-resizer');
    await UI.Widget.Widget.allUpdatesComplete;
    assert.strictEqual(externalResizer.style.getPropertyValue('cursor'), 'ns-resize');

    renderSplit(nothing);
    await UI.Widget.Widget.allUpdatesComplete;
    assert.strictEqual(externalResizer.style.getPropertyValue('cursor'), '');

    container.detach();
  });

  it('scopes observer to split view for internal resizers and ignores unrelated DOM mutations', async () => {
    const container = renderElementIntoDOM(new UI.Widget.VBox());
    // clang-format off
    render(html`
      <div class="sibling-area"></div>
      <devtools-split-view direction="row" sidebar-position="second" resizer="internal-resizer">
        <div slot="main">Main</div>
        <div slot="sidebar"><div id="internal-resizer">Header</div></div>
      </devtools-split-view>`, container.contentElement);
    // clang-format on
    await UI.Widget.Widget.allUpdatesComplete;

    const splitWidget = container.contentElement.querySelector('devtools-split-view')!.getWidget()!;
    const setCustomResizersSpy = sinon.spy(splitWidget, 'setCustomResizers');
    const siblingArea = container.contentElement.querySelector<HTMLElement>('.sibling-area')!;
    const unrelatedNode = document.createElement('div');
    unrelatedNode.id = 'internal-resizer';
    siblingArea.appendChild(unrelatedNode);
    await raf();

    sinon.assert.notCalled(setCustomResizersSpy);
    container.detach();
  });

  describe('saving to settings', () => {
    const CONTAINER_SIZE = 500;
    const SPLITTER_BORDER_SIZE = 1;

    type SettingState = Record<string, Partial<UI.SplitWidget.SettingForOrientation>>;

    interface ExpectedWidgetState {
      sidebarSize: number;
      showMode: UI.SplitWidget.ShowMode;
      isVertical: boolean;
      setting: SettingState;
    }

    interface PersistenceConfig {
      title: string;
      settingName: string;
      defaultWidth: number;
      defaultHeight: number;
      newWidth: number;
      newHeight: number;
      shouldSaveShowMode: boolean;
    }

    function createAndShowSplitWidget(
        settingName: string,
        defaultSidebarWidth: number,
        defaultSidebarHeight: number,
        shouldSaveShowMode: boolean,
        allowMultipleChildren = false,
        ): UI.SplitWidget.SplitWidget {
      const splitWidget = new SplitWidget(
          true,
          true,
          settingName,
          defaultSidebarWidth,
          defaultSidebarHeight,
      );
      splitWidget.setMainWidget(new UI.Widget.Widget());
      splitWidget.setSidebarWidget(new UI.Widget.Widget());
      if (shouldSaveShowMode) {
        splitWidget.enableShowModeSaving();
      }
      return renderElementIntoDOM(splitWidget, {
        width: CONTAINER_SIZE,
        height: CONTAINER_SIZE,
        includeCommonStyles: true,
        allowMultipleChildren,
      });
    }

    function assertSplitWidgetState(
        splitWidget: UI.SplitWidget.SplitWidget,
        settingName: string,
        expected: ExpectedWidgetState,
        step: string,
        ): void {
      const sidebar = splitWidget.sidebarWidget();
      assert.exists(sidebar, step);
      const sidebarSize = splitWidget.isVertical() ? sidebar.element.offsetWidth : sidebar.element.offsetHeight;
      assert.strictEqual(sidebarSize, expected.sidebarSize, `${step}: sidebarSize`);
      assert.strictEqual(splitWidget.showMode(), expected.showMode, `${step}: showMode`);
      assert.strictEqual(splitWidget.isVertical(), expected.isVertical, `${step}: isVertical`);
      assert.deepEqual(
          env.universe.settings.settingForTest(settingName).get(),
          expected.setting,
          `${step}: setting`,
      );
    }

    const CONFIGS: PersistenceConfig[] = [
      {
        title: 'pixel sizes without saving showMode',
        settingName: 'splitWidgetStateSettingName1',
        defaultWidth: 101,
        defaultHeight: 102,
        newWidth: 201,
        newHeight: 202,
        shouldSaveShowMode: false,
      },
      {
        title: 'pixel sizes and showMode per orientation',
        settingName: 'splitWidgetStateSettingName2',
        defaultWidth: 101,
        defaultHeight: 102,
        newWidth: 201,
        newHeight: 202,
        shouldSaveShowMode: true,
      },
      {
        title: 'fractional sizes without saving showMode',
        settingName: 'splitWidgetStateSettingName3',
        defaultWidth: 0.23,
        defaultHeight: 0.24,
        newWidth: 125,
        newHeight: 130,
        shouldSaveShowMode: false,
      },
      {
        title: 'fractional sizes and showMode per orientation',
        settingName: 'splitWidgetStateSettingName4',
        defaultWidth: 0.23,
        defaultHeight: 0.24,
        newWidth: 125,
        newHeight: 130,
        shouldSaveShowMode: true,
      },
    ];

    for (const config of CONFIGS) {
      describe(config.title, () => {
        const {
          settingName,
          defaultWidth,
          defaultHeight,
          newWidth,
          newHeight,
          shouldSaveShowMode,
        } = config;
        const expectedDefaultWidth =
            (defaultWidth < 1 ? defaultWidth * CONTAINER_SIZE : defaultWidth) - SPLITTER_BORDER_SIZE;
        const expectedDefaultHeight =
            (defaultHeight < 1 ? defaultHeight * CONTAINER_SIZE : defaultHeight) - SPLITTER_BORDER_SIZE;

        it('initializes default sidebar size and restores default across hideSidebar and showBoth', () => {
          const splitWidget = createAndShowSplitWidget(settingName, defaultWidth, defaultHeight, shouldSaveShowMode);
          assertSplitWidgetState(
              splitWidget,
              settingName,
              {
                sidebarSize: expectedDefaultWidth,
                showMode: UI.SplitWidget.ShowMode.BOTH,
                isVertical: true,
                setting: shouldSaveShowMode ? {vertical: {size: 0, showMode: UI.SplitWidget.ShowMode.BOTH}} : {},
              },
              'initial',
          );

          // Sequential preconditions: showBoth checks default fallback when saved size is still 0.
          splitWidget.hideSidebar();
          assertSplitWidgetState(
              splitWidget,
              settingName,
              {
                sidebarSize: 0,
                showMode: UI.SplitWidget.ShowMode.ONLY_MAIN,
                isVertical: true,
                setting: {
                  vertical: shouldSaveShowMode ? {size: 0, showMode: UI.SplitWidget.ShowMode.ONLY_MAIN} : {size: 0},
                },
              },
              'hideSidebar #1',
          );

          splitWidget.showBoth();
          assertSplitWidgetState(
              splitWidget,
              settingName,
              {
                sidebarSize: expectedDefaultWidth,
                showMode: UI.SplitWidget.ShowMode.BOTH,
                isVertical: true,
                setting: {
                  vertical: shouldSaveShowMode ? {size: 0, showMode: UI.SplitWidget.ShowMode.BOTH} : {size: 0},
                },
              },
              'showBoth #1',
          );
        });

        it('persists explicit vertical size across hideSidebar and showBoth', () => {
          const splitWidget = createAndShowSplitWidget(settingName, defaultWidth, defaultHeight, shouldSaveShowMode);

          // Sequential preconditions: hideSidebar and showBoth verify explicit vertical size survives toggling.
          splitWidget.setSidebarSize(newWidth);
          assertSplitWidgetState(
              splitWidget,
              settingName,
              {
                sidebarSize: newWidth - SPLITTER_BORDER_SIZE,
                showMode: UI.SplitWidget.ShowMode.BOTH,
                isVertical: true,
                setting: {
                  vertical: shouldSaveShowMode ? {size: newWidth, showMode: UI.SplitWidget.ShowMode.BOTH} :
                                                 {size: newWidth},
                },
              },
              'setSidebarSize vertical',
          );

          splitWidget.hideSidebar();
          assertSplitWidgetState(
              splitWidget,
              settingName,
              {
                sidebarSize: 0,
                showMode: UI.SplitWidget.ShowMode.ONLY_MAIN,
                isVertical: true,
                setting: {
                  vertical: shouldSaveShowMode ? {size: newWidth, showMode: UI.SplitWidget.ShowMode.ONLY_MAIN} :
                                                 {size: newWidth},
                },
              },
              'hideSidebar #2',
          );

          splitWidget.showBoth();
          assertSplitWidgetState(
              splitWidget,
              settingName,
              {
                sidebarSize: newWidth - SPLITTER_BORDER_SIZE,
                showMode: UI.SplitWidget.ShowMode.BOTH,
                isVertical: true,
                setting: {
                  vertical: shouldSaveShowMode ? {size: newWidth, showMode: UI.SplitWidget.ShowMode.BOTH} :
                                                 {size: newWidth},
                },
              },
              'showBoth #2',
          );
        });

        it('keeps horizontal default size independent and persists horizontal resize and hide', () => {
          const splitWidget = createAndShowSplitWidget(settingName, defaultWidth, defaultHeight, shouldSaveShowMode);
          splitWidget.setSidebarSize(newWidth);

          // Sequential preconditions: switching from resized vertical verifies unconfigured horizontal fallback
          // before resizing and hiding horizontal.
          splitWidget.setVertical(false);
          assertSplitWidgetState(
              splitWidget,
              settingName,
              {
                sidebarSize: expectedDefaultHeight,
                showMode: UI.SplitWidget.ShowMode.BOTH,
                isVertical: false,
                setting: shouldSaveShowMode ? {
                  vertical: {size: newWidth, showMode: UI.SplitWidget.ShowMode.BOTH},
                  horizontal: {size: 0, showMode: UI.SplitWidget.ShowMode.BOTH},
                } :
                                              {vertical: {size: newWidth}},
              },
              'setVertical(false) #1',
          );

          splitWidget.setSidebarSize(newHeight);
          assertSplitWidgetState(
              splitWidget,
              settingName,
              {
                sidebarSize: newHeight - SPLITTER_BORDER_SIZE,
                showMode: UI.SplitWidget.ShowMode.BOTH,
                isVertical: false,
                setting: {
                  vertical: shouldSaveShowMode ? {size: newWidth, showMode: UI.SplitWidget.ShowMode.BOTH} :
                                                 {size: newWidth},
                  horizontal: shouldSaveShowMode ? {size: newHeight, showMode: UI.SplitWidget.ShowMode.BOTH} :
                                                   {size: newHeight},
                },
              },
              'setSidebarSize horizontal',
          );

          splitWidget.hideSidebar();
          assertSplitWidgetState(
              splitWidget,
              settingName,
              {
                sidebarSize: 0,
                showMode: UI.SplitWidget.ShowMode.ONLY_MAIN,
                isVertical: false,
                setting: {
                  vertical: shouldSaveShowMode ? {size: newWidth, showMode: UI.SplitWidget.ShowMode.BOTH} :
                                                 {size: newWidth},
                  horizontal: shouldSaveShowMode ? {size: newHeight, showMode: UI.SplitWidget.ShowMode.ONLY_MAIN} :
                                                   {size: newHeight},
                },
              },
              'hideSidebar #3',
          );
        });

        it('restores saved sizes on recreation and preserves OnlyMain on orientation switch while hidden', () => {
          const initialWidget = createAndShowSplitWidget(settingName, defaultWidth, defaultHeight, shouldSaveShowMode);
          initialWidget.setSidebarSize(newWidth);
          initialWidget.setVertical(false);
          initialWidget.setSidebarSize(newHeight);
          initialWidget.hideSidebar();
          initialWidget.detach();

          const recreated =
              createAndShowSplitWidget(settingName, defaultWidth, defaultHeight, shouldSaveShowMode, true);
          assertSplitWidgetState(
              recreated,
              settingName,
              {
                sidebarSize: newWidth - SPLITTER_BORDER_SIZE,
                showMode: UI.SplitWidget.ShowMode.BOTH,
                isVertical: true,
                setting: {
                  vertical: shouldSaveShowMode ? {size: newWidth, showMode: UI.SplitWidget.ShowMode.BOTH} :
                                                 {size: newWidth},
                  horizontal: shouldSaveShowMode ? {size: newHeight, showMode: UI.SplitWidget.ShowMode.ONLY_MAIN} :
                                                   {size: newHeight},
                },
              },
              'recreate #1',
          );

          // Sequential preconditions: hide vertical, verify setVertical(false) stays OnlyMain,
          // then restore horizontal size.
          recreated.hideSidebar();
          assertSplitWidgetState(
              recreated,
              settingName,
              {
                sidebarSize: 0,
                showMode: UI.SplitWidget.ShowMode.ONLY_MAIN,
                isVertical: true,
                setting: {
                  vertical: shouldSaveShowMode ? {size: newWidth, showMode: UI.SplitWidget.ShowMode.ONLY_MAIN} :
                                                 {size: newWidth},
                  horizontal: shouldSaveShowMode ? {size: newHeight, showMode: UI.SplitWidget.ShowMode.ONLY_MAIN} :
                                                   {size: newHeight},
                },
              },
              'hideSidebar #4',
          );

          recreated.setVertical(false);
          assertSplitWidgetState(
              recreated,
              settingName,
              {
                sidebarSize: 0,
                showMode: UI.SplitWidget.ShowMode.ONLY_MAIN,
                isVertical: false,
                setting: {
                  vertical: shouldSaveShowMode ? {size: newWidth, showMode: UI.SplitWidget.ShowMode.ONLY_MAIN} :
                                                 {size: newWidth},
                  horizontal: shouldSaveShowMode ? {size: newHeight, showMode: UI.SplitWidget.ShowMode.ONLY_MAIN} :
                                                   {size: newHeight},
                },
              },
              'setVertical(false) #2',
          );

          recreated.showBoth();
          assertSplitWidgetState(
              recreated,
              settingName,
              {
                sidebarSize: newHeight - SPLITTER_BORDER_SIZE,
                showMode: UI.SplitWidget.ShowMode.BOTH,
                isVertical: false,
                setting: {
                  vertical: shouldSaveShowMode ? {size: newWidth, showMode: UI.SplitWidget.ShowMode.ONLY_MAIN} :
                                                 {size: newWidth},
                  horizontal: shouldSaveShowMode ? {size: newHeight, showMode: UI.SplitWidget.ShowMode.BOTH} :
                                                   {size: newHeight},
                },
              },
              'showBoth #3',
          );
        });

        it('restores per-orientation showMode across widget recreation', () => {
          const initialWidget = createAndShowSplitWidget(settingName, defaultWidth, defaultHeight, shouldSaveShowMode);
          initialWidget.setSidebarSize(newWidth);
          initialWidget.hideSidebar();
          initialWidget.setVertical(false);
          initialWidget.setSidebarSize(newHeight);
          initialWidget.showBoth();
          initialWidget.detach();

          // Precondition: vertical is saved as OnlyMain with newWidth and horizontal as Both with newHeight.
          const recreated =
              createAndShowSplitWidget(settingName, defaultWidth, defaultHeight, shouldSaveShowMode, true);
          assertSplitWidgetState(
              recreated,
              settingName,
              {
                sidebarSize: shouldSaveShowMode ? 0 : newWidth - SPLITTER_BORDER_SIZE,
                showMode: shouldSaveShowMode ? UI.SplitWidget.ShowMode.ONLY_MAIN : UI.SplitWidget.ShowMode.BOTH,
                isVertical: true,
                setting: {
                  vertical: shouldSaveShowMode ? {size: newWidth, showMode: UI.SplitWidget.ShowMode.ONLY_MAIN} :
                                                 {size: newWidth},
                  horizontal: shouldSaveShowMode ? {size: newHeight, showMode: UI.SplitWidget.ShowMode.BOTH} :
                                                   {size: newHeight},
                },
              },
              'recreate #2',
          );

          recreated.setVertical(false);
          assertSplitWidgetState(
              recreated,
              settingName,
              {
                sidebarSize: newHeight - SPLITTER_BORDER_SIZE,
                showMode: UI.SplitWidget.ShowMode.BOTH,
                isVertical: false,
                setting: {
                  vertical: shouldSaveShowMode ? {size: newWidth, showMode: UI.SplitWidget.ShowMode.ONLY_MAIN} :
                                                 {size: newWidth},
                  horizontal: shouldSaveShowMode ? {size: newHeight, showMode: UI.SplitWidget.ShowMode.BOTH} :
                                                   {size: newHeight},
                },
              },
              'setVertical(false) #3',
          );
        });
      });
    }
  });
});

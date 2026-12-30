// Copyright 2021 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {after, afterEach, before, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as Trace from '../../models/trace/trace.js';
import * as TraceBounds from '../../services/trace_bounds/trace_bounds.js';
import {assertScreenshot, doubleRaf, raf, renderElementIntoDOM, setColorScheme} from '../../testing/DOMHelpers.js';
import {
  createTarget,
  deinitializeGlobalVars,
  initializeGlobalVars,
  setupActionRegistry,
} from '../../testing/EnvironmentHelpers.js';
import {allThreadEntriesInTrace, makeCompleteEvent} from '../../testing/TraceHelpers.js';
import {TraceLoader} from '../../testing/TraceLoader.js';
import {createViewFunctionStub, type ViewFunctionStub} from '../../testing/ViewFunctionHelpers.js';
import * as UI from '../../ui/legacy/legacy.js';
import {html, render} from '../../ui/lit/lit.js';
import * as SettingsUI from '../../ui/settings/settings.js';

import type * as Components from './components/components.js';
import * as Timeline from './timeline.js';

class MockViewDelegate implements Timeline.TimelinePanel.TimelineModeViewDelegate {
  select(_selection: Timeline.TimelineSelection.TimelineSelection|null): void {
  }
  set3PCheckboxDisabled(_disabled: boolean): void {
  }
  selectEntryAtTime(_events: Trace.Types.Events.Event[]|null, _time: number): void {
  }
  zoomEvent(_event: Trace.Types.Events.Event): void {
  }
  highlightEvent(_event: Trace.Types.Events.Event|null): void {
  }
  element = document.createElement('div');
}

describe('TimelineDetailsView', function() {
  before(async () => {
    await initializeGlobalVars();
    SettingsUI.SettingUIRegistration.register(SettingsUI.TimelineSettings.timelineCaptureSelectorStatsSettingDescriptor,
                                              {});
  });

  after(async () => {
    await deinitializeGlobalVars();
  });
  setupActionRegistry();
  const mockViewDelegate = new MockViewDelegate();

  it('displays the details of a network request event correctly', async function() {
    const parsedTrace = await TraceLoader.traceEngine(this, 'lcp-web-font.json.gz');
    const detailsView = new Timeline.TimelineDetailsView.TimelineDetailsPane(mockViewDelegate);

    renderElementIntoDOM(detailsView);

    const networkRequests = parsedTrace.data.NetworkRequests.byTime;
    const cssRequest = networkRequests.find(request => {
      return request.args.data.url === 'https://chromedevtools.github.io/performance-stories/lcp-web-font/app.css';
    });
    if (!cssRequest) {
      throw new Error('Could not find expected network request.');
    }
    const selection = Timeline.TimelineSelection.selectionFromEvent(cssRequest);

    // Set up a related insight to test the rendering of the chips
    const relatedInsights: Components.RelatedInsightChips.EventToRelatedInsightsMap = new Map([
      [cssRequest, [{insightLabel: 'Test insight', activateInsight: () => {}, messages: []}]],
    ]);

    await detailsView.setModel(
        {parsedTrace, selectedEvents: null, eventToRelatedInsightsMap: relatedInsights, entityMapper: null});
    await detailsView.setSelection(selection);
    await raf();

    const detailsContentElement = detailsView.getDetailsContentElementForTest();
    assert.isNotNull(detailsContentElement.querySelector('[data-network-request-details]'));
  });

  it('displays the details for a frame correctly', async function() {
    const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz');
    const detailsView = new Timeline.TimelineDetailsView.TimelineDetailsPane(mockViewDelegate);
    renderElementIntoDOM(detailsView);
    await detailsView.setModel(
        {parsedTrace, selectedEvents: null, eventToRelatedInsightsMap: null, entityMapper: null});

    const frame = parsedTrace.data.Frames.frames.at(0);
    assert.isOk(frame);
    const selection = Timeline.TimelineSelection.selectionFromEvent(frame);
    await detailsView.setSelection(selection);
    await doubleRaf();  // to let the image be fetched + rendered.
    const detailsContentElement = detailsView.getDetailsContentElementForTest();
    const frameImg = detailsContentElement.querySelector('.timeline-filmstrip-preview img');
    assert.instanceOf(frameImg, HTMLImageElement);
    assert.isDefined(frameImg.src);

    const duration = detailsContentElement.querySelector<HTMLElement>('[data-row-title="Duration"]');
    assert.isOk(duration);
    assert.strictEqual(duration.innerText, 'Duration37.85 ms (at 109.82 ms)');
  });

  it('renders the layout shift component for a single layout shift', async function() {
    const parsedTrace = await TraceLoader.traceEngine(this, 'shift-attribution.json.gz');
    const detailsView = new Timeline.TimelineDetailsView.TimelineDetailsPane(mockViewDelegate);
    renderElementIntoDOM(detailsView);
    await detailsView.setModel(
        {parsedTrace, selectedEvents: null, eventToRelatedInsightsMap: null, entityMapper: null});

    const layoutShift = parsedTrace.data.LayoutShifts.clusters.at(0)?.events.at(0);
    assert.isOk(layoutShift);
    const selection = Timeline.TimelineSelection.selectionFromEvent(layoutShift);
    await detailsView.setSelection(selection);
    const detailsContentElement = detailsView.getDetailsContentElementForTest();
    // Assert that the right component is rendered. This component has its own
    // tests for its contents so no need to duplicate those here.
    const layoutShiftDetails = detailsContentElement.querySelector('[data-layout-shift-details]');
    assert.isNotNull(layoutShiftDetails);
  });

  it('renders the layout shift component for a selected cluster', async function() {
    const parsedTrace = await TraceLoader.traceEngine(this, 'shift-attribution.json.gz');
    const detailsView = new Timeline.TimelineDetailsView.TimelineDetailsPane(mockViewDelegate);
    renderElementIntoDOM(detailsView);
    await detailsView.setModel(
        {parsedTrace, selectedEvents: null, eventToRelatedInsightsMap: null, entityMapper: null});

    const layoutShiftCluster = parsedTrace.data.LayoutShifts.clusters.at(0);
    assert.isOk(layoutShiftCluster);
    const selection = Timeline.TimelineSelection.selectionFromEvent(layoutShiftCluster);
    await detailsView.setSelection(selection);
    const detailsContentElement = detailsView.getDetailsContentElementForTest();
    // Assert that the right component is rendered. This component has its own
    // tests for its contents so no need to duplicate those here.
    const layoutShiftDetails = detailsContentElement.querySelector('[data-layout-shift-details]');
    assert.isNotNull(layoutShiftDetails);
  });

  it('renders information for a generic event on the main thread', async function() {
    const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz');
    const detailsView = new Timeline.TimelineDetailsView.TimelineDetailsPane(mockViewDelegate);
    renderElementIntoDOM(detailsView);
    const evalScriptEvent = allThreadEntriesInTrace(parsedTrace).find(event => {
      return event.name === Trace.Types.Events.Name.EVALUATE_SCRIPT && event.dur && event.dur > 2000;
    });
    assert.isOk(evalScriptEvent);
    await detailsView.setModel(
        {parsedTrace, selectedEvents: null, eventToRelatedInsightsMap: null, entityMapper: null});
    const selection = Timeline.TimelineSelection.selectionFromEvent(evalScriptEvent);
    await detailsView.setSelection(selection);
    const detailsContentElement = detailsView.getDetailsContentElementForTest();

    assert.strictEqual(
        detailsContentElement.querySelector<HTMLElement>('.timeline-details-chip-title')?.innerText, 'Evaluate script');

    // Ensure we show the pie chart time breakdown
    assert.isTrue(detailsContentElement.innerText.includes('Aggregated time'));
  });

  it('updates the range details when the user has a range selected', async function() {
    const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz');
    const detailsView = new Timeline.TimelineDetailsView.TimelineDetailsPane(mockViewDelegate);
    renderElementIntoDOM(detailsView);
    await detailsView.setModel({
      parsedTrace,
      // We have to set selected events for the range selection UI to be drawn
      // (without the set of events we can't generate the range stats)
      selectedEvents: allThreadEntriesInTrace(parsedTrace),
      eventToRelatedInsightsMap: null,
      entityMapper: null,
    });
    const bounds = Trace.Helpers.Timing.traceWindowMilliSeconds(parsedTrace.data.Meta.traceBounds);
    const selection = Timeline.TimelineSelection.selectionFromRangeMilliSeconds(
        bounds.min,
        bounds.max,
    );
    await detailsView.setSelection(selection);
    await raf();

    const detailsContentElement = detailsView.getDetailsContentElementForTest();
    const rangeSummaryWidget = detailsContentElement.querySelector('devtools-widget');
    const categorySummaryWidget = rangeSummaryWidget?.shadowRoot?.querySelector('devtools-widget.timeline-summary');
    const range = categorySummaryWidget?.querySelector<HTMLElement>('.summary-range');
    assert.strictEqual(range?.innerText, 'Range: 0 ms – 5.39 s');
  });

  it('correctly creates an event widget using the static method and hides the tabbed header', async function() {
    const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz');

    const evalScriptEvent = allThreadEntriesInTrace(parsedTrace).find(event => {
      return event.name === Trace.Types.Events.Name.EVALUATE_SCRIPT && event.dur && event.dur > 2000;
    });
    assert.isOk(evalScriptEvent);

    const detailsView = Timeline.TimelineDetailsView.TimelineDetailsPane.makeEventWidget(
        evalScriptEvent,
        parsedTrace,
    );
    renderElementIntoDOM(detailsView);
    await doubleRaf();

    const detailsContentElement = detailsView.getDetailsContentElementForTest();
    assert.strictEqual(
        detailsContentElement.querySelector<HTMLElement>('.timeline-details-chip-title')?.innerText, 'Evaluate script');

    // Only the summary is shown, without the tabbed pane and its header.
    assert.isNull(detailsView.contentElement.querySelector('devtools-tabbed-pane'));
    detailsView.detach();
  });

  it('stops listening to TraceBounds changes when hidden', async function() {
    const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz');
    const evalScriptEvent = allThreadEntriesInTrace(parsedTrace).find(event => {
      return event.name === Trace.Types.Events.Name.EVALUATE_SCRIPT && event.dur && event.dur > 2000;
    });
    assert.isOk(evalScriptEvent);

    const detailsView = Timeline.TimelineDetailsView.TimelineDetailsPane.makeEventWidget(
        evalScriptEvent,
        parsedTrace,
    );
    renderElementIntoDOM(detailsView);
    await doubleRaf();

    detailsView.detach();
    const setSelection = sinon.spy(detailsView, 'setSelection');
    const {min, max} = parsedTrace.data.Meta.traceBounds;
    const subBounds = Trace.Helpers.Timing.traceWindowFromMicroSeconds(
        min,
        Trace.Types.Timing.Micro(max - 2_000),
    );
    TraceBounds.TraceBounds.BoundsManager.instance().setMiniMapBounds(subBounds);
    sinon.assert.notCalled(setSelection);

    renderElementIntoDOM(detailsView);
    sinon.assert.calledOnce(setSelection);
    detailsView.detach();
  });

  it('reuses a provided entityMapper instance in setModel', async function() {
    const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz');
    const detailsView = new Timeline.TimelineDetailsView.TimelineDetailsPane(mockViewDelegate);
    renderElementIntoDOM(detailsView);

    const mapper = new Trace.EntityMapper.EntityMapper(parsedTrace);
    await detailsView.setModel({
      parsedTrace,
      selectedEvents: null,
      eventToRelatedInsightsMap: null,
      entityMapper: mapper,
    });
    await raf();

    // Switch to the Bottom-up tab so its tree view is visible and populated.
    const bottomUpTab = detailsView.headerElement().querySelector<HTMLElement>('#tab-bottom-up');
    assert.isNotNull(bottomUpTab);
    bottomUpTab.dispatchEvent(new MouseEvent('mousedown', {button: 0, bubbles: true}));
    await raf();

    const treeViewElement = detailsView.element.querySelector('.timeline-tree-view');
    assert.isNotNull(treeViewElement);
    const treeView = UI.Widget.Widget.get(treeViewElement);
    assert.instanceOf(treeView, Timeline.TimelineTreeView.TimelineTreeView);
    assert.strictEqual(treeView.entityMapper(), mapper);
    detailsView.detach();
  });

  it('defers updating the summary view when another tab is active and updates when switching back', async function() {
    const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz');
    const detailsView = new Timeline.TimelineDetailsView.TimelineDetailsPane(mockViewDelegate);
    renderElementIntoDOM(detailsView);

    await detailsView.setModel({
      parsedTrace,
      selectedEvents: allThreadEntriesInTrace(parsedTrace),
      eventToRelatedInsightsMap: null,
      entityMapper: null,
    });
    const bounds = Trace.Helpers.Timing.traceWindowMilliSeconds(parsedTrace.data.Meta.traceBounds);
    const initialSelection = Timeline.TimelineSelection.selectionFromRangeMilliSeconds(
        bounds.min,
        bounds.max,
    );
    await detailsView.setSelection(initialSelection);
    await raf();

    const detailsContentElement = detailsView.getDetailsContentElementForTest();
    const rangeSummaryElement = detailsContentElement.querySelector('devtools-widget');
    assert.isNotNull(rangeSummaryElement);
    const rangeSummaryWidget = UI.Widget.Widget.get(rangeSummaryElement);
    assert.isDefined(rangeSummaryWidget);

    // Switch to the Bottom-up tab.
    const bottomUpTab = detailsView.headerElement().querySelector<HTMLElement>('#tab-bottom-up');
    assert.isNotNull(bottomUpTab);
    bottomUpTab.dispatchEvent(new MouseEvent('mousedown', {button: 0, bubbles: true}));
    await raf();

    const requestUpdateSpy = sinon.spy(rangeSummaryWidget, 'requestUpdate');

    // Update the range selection while Bottom-up is active.
    const subRangeSelection = Timeline.TimelineSelection.selectionFromRangeMilliSeconds(
        bounds.min,
        Trace.Types.Timing.Milli(bounds.min + 1000),
    );
    await detailsView.setSelection(subRangeSelection);
    await raf();

    // Summary view should not have requested an update while Bottom-up is active.
    sinon.assert.notCalled(requestUpdateSpy);

    // Switch back to the Summary tab.
    const summaryTab = detailsView.headerElement().querySelector<HTMLElement>('#tab-details');
    assert.isNotNull(summaryTab);
    summaryTab.dispatchEvent(new MouseEvent('mousedown', {button: 0, bubbles: true}));
    await raf();

    // Summary view now requests an update when the tab becomes active.
    sinon.assert.called(requestUpdateSpy);
    detailsView.detach();
  });

  it('switches to Bottom-up grouped by third parties and expands matching entity from selectTab', async function() {
    const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz');
    const detailsView = new Timeline.TimelineDetailsView.TimelineDetailsPane(mockViewDelegate);
    const mapper = new Trace.EntityMapper.EntityMapper(parsedTrace);
    const selectedEvents = allThreadEntriesInTrace(parsedTrace);
    renderElementIntoDOM(detailsView);

    await detailsView.setModel({
      parsedTrace,
      selectedEvents,
      eventToRelatedInsightsMap: null,
      entityMapper: mapper,
    });
    const bounds = Trace.Helpers.Timing.traceWindowMilliSeconds(parsedTrace.data.Meta.traceBounds);
    await detailsView.setSelection(Timeline.TimelineSelection.selectionFromRangeMilliSeconds(bounds.min, bounds.max));
    await raf();

    const thirdPartyTree = new Timeline.ThirdPartyTreeView.ThirdPartyTreeViewWidget();
    thirdPartyTree.setRange(bounds.min, bounds.max);
    thirdPartyTree.model = {selectedEvents, parsedTrace, entityMapper: mapper};
    const thirdPartyNode = thirdPartyTree.buildTree().children().get('Google Tag Manager');
    assert.isOk(thirdPartyNode);

    const gridNodeForEventSpy =
        sinon.spy(Timeline.TimelineTreeView.BottomUpTimelineTreeView.prototype, 'gridNodeForEvent');
    try {
      detailsView.selectTab(
          Timeline.TimelineDetailsView.Tab.BottomUp,
          thirdPartyNode,
          Timeline.TimelineTreeView.AggregatedTimelineTreeView.GroupBy.ThirdParties,
      );
      await raf();

      const bottomUpElement = detailsView.element.querySelector('.timeline-tree-view');
      assert.isNotNull(bottomUpElement);
      const bottomUpView = UI.Widget.Widget.get(bottomUpElement);
      assert.instanceOf(bottomUpView, Timeline.TimelineTreeView.BottomUpTimelineTreeView);
      const selectedNode = bottomUpView.dataGrid.selectedNode;
      assert.instanceOf(selectedNode, Timeline.TimelineTreeView.GridNode);
      assert.strictEqual(selectedNode.profileNode.id, 'Google Tag Manager');
      assert.isTrue(selectedNode.profileNode.events.includes(thirdPartyNode.event));
      assert.isTrue(selectedNode.expanded);
      sinon.assert.notCalled(gridNodeForEventSpy);
    } finally {
      gridNodeForEventSpy.restore();
      detailsView.detach();
    }
  });

  describe('warning row', () => {
    afterEach(() => {
      setColorScheme('light');
    });

    it('renders with theme-aware surface-error background in light and dark themes', async function() {
      const parsedTrace = await TraceLoader.traceEngine(this, 'simple-js-program.json.gz');
      const detailsView = new Timeline.TimelineDetailsView.TimelineDetailsPane(mockViewDelegate);
      detailsView.element.style.width = '600px';
      detailsView.element.style.height = '400px';
      renderElementIntoDOM(detailsView, {includeCommonStyles: true});

      const longTask = allThreadEntriesInTrace(parsedTrace).find(e => (e.dur || 0) > 1_000_000);
      assert.isOk(longTask);
      await detailsView.setModel({
        parsedTrace,
        selectedEvents: null,
        eventToRelatedInsightsMap: null,
        entityMapper: null,
      });
      const selection = Timeline.TimelineSelection.selectionFromEvent(longTask);
      await detailsView.setSelection(selection);
      await raf();

      const detailsContentElement = detailsView.getDetailsContentElementForTest();
      const warningRow = detailsContentElement.querySelector<HTMLElement>('.timeline-details-warning');
      assert.isNotNull(warningRow);

      setColorScheme('light');
      assert.strictEqual(getComputedStyle(warningRow).backgroundColor, 'rgb(252, 235, 235)');
      await assertScreenshot('timeline/timeline_details_warning_light.png');

      setColorScheme('dark');
      assert.strictEqual(getComputedStyle(warningRow).backgroundColor, 'rgb(78, 53, 52)');
      await assertScreenshot('timeline/timeline_details_warning_dark.png');

      detailsView.detach();
    });
  });

  it('forwards TREE_ROW_HOVERED from AggregatedTimelineTreeView', async () => {
    const detailsView = new Timeline.TimelineDetailsView.TimelineDetailsPane(mockViewDelegate);
    renderElementIntoDOM(detailsView);
    const hoverSpy = sinon.spy();
    detailsView.addEventListener(Timeline.TimelineTreeView.TimelineTreeView.Events.TREE_ROW_HOVERED, hoverSpy);
    detailsView.selectTab(Timeline.TimelineDetailsView.Tab.BottomUp, null);
    await detailsView.updateComplete;
    const treeEl = detailsView.element.querySelector('#bottom-up');
    assert.isNotNull(treeEl);
    const bottomUp = UI.Widget.Widget.get(treeEl);
    assert.instanceOf(bottomUp, Timeline.TimelineTreeView.BottomUpTimelineTreeView);
    bottomUp.dispatchEventToListeners(Timeline.TimelineTreeView.TimelineTreeView.Events.TREE_ROW_HOVERED, {node: null});
    sinon.assert.calledOnce(hoverSpy);
    detailsView.detach();
  });

  it('keeps the Summary tab scroll position when switching tabs', async () => {
    const detailsView = new Timeline.TimelineDetailsView.TimelineDetailsPane(mockViewDelegate);
    renderElementIntoDOM(detailsView);
    await detailsView.updateComplete;
    const summaryElement = detailsView.getDetailsContentElementForTest();
    summaryElement.style.height = '100px';
    const tallContent = document.createElement('div');
    tallContent.style.height = '1000px';
    summaryElement.appendChild(tallContent);
    summaryElement.scrollTop = 50;

    detailsView.selectTab(Timeline.TimelineDetailsView.Tab.BottomUp, null);
    await detailsView.updateComplete;
    detailsView.selectTab(Timeline.TimelineDetailsView.Tab.Details, null);
    await detailsView.updateComplete;

    assert.strictEqual(detailsView.getDetailsContentElementForTest().scrollTop, 50);
    detailsView.detach();
  });

  it('populates range tree model only on the active range tab when selected', async function() {
    const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz');
    const detailsView = new Timeline.TimelineDetailsView.TimelineDetailsPane(mockViewDelegate);
    renderElementIntoDOM(detailsView);
    await detailsView.setModel({
      parsedTrace,
      selectedEvents: allThreadEntriesInTrace(parsedTrace),
      eventToRelatedInsightsMap: null,
      entityMapper: null,
    });
    detailsView.selectTab(Timeline.TimelineDetailsView.Tab.CallTree, null);
    await detailsView.updateComplete;
    const callTreeTab = detailsView.headerElement().querySelector('#tab-call-tree');
    assert.isOk(callTreeTab);
    assert.isTrue(callTreeTab.classList.contains('selected'));
    const tabbedPane = detailsView.element.querySelector('devtools-tabbed-pane')?.getWidget();
    assert.exists(tabbedPane);
    const callTreeView = tabbedPane.tabView(Timeline.TimelineDetailsView.Tab.CallTree);
    const bottomUpView = tabbedPane.tabView(Timeline.TimelineDetailsView.Tab.BottomUp);
    const eventLogView = tabbedPane.tabView(Timeline.TimelineDetailsView.Tab.EventLog);
    assert.instanceOf(callTreeView, Timeline.TimelineTreeView.CallTreeTimelineTreeView);
    assert.isAbove(callTreeView.dataGrid.rootNode().children.length, 0);
    assert.instanceOf(bottomUpView, Timeline.TimelineTreeView.BottomUpTimelineTreeView);
    assert.lengthOf(bottomUpView.dataGrid.rootNode().children, 0);
    assert.instanceOf(eventLogView, Timeline.EventsTimelineTreeView.EventsTimelineTreeView);
    assert.lengthOf(eventLogView.dataGrid.rootNode().children, 0);
    detailsView.detach();
  });

  it('preserves pending window update across detach until shown again', async function() {
    const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz');
    const detailsView = new Timeline.TimelineDetailsView.TimelineDetailsPane(mockViewDelegate);
    renderElementIntoDOM(detailsView);
    await detailsView.setModel({
      parsedTrace,
      selectedEvents: allThreadEntriesInTrace(parsedTrace),
      eventToRelatedInsightsMap: null,
      entityMapper: null,
    });
    await detailsView.updateComplete;

    const clock = sinon.useFakeTimers();
    const requestUpdateSpy = sinon.spy(detailsView, 'requestUpdate');

    const {min, max} = parsedTrace.data.Meta.traceBounds;
    const subBounds = Trace.Helpers.Timing.traceWindowFromMicroSeconds(
        min,
        Trace.Types.Timing.Micro(max - 2_000),
    );
    TraceBounds.TraceBounds.BoundsManager.instance().setTimelineVisibleWindow(subBounds);

    detailsView.detach(/* overrideHideOnDetach= */ true);
    await clock.tickAsync(150);
    sinon.assert.notCalled(requestUpdateSpy);

    renderElementIntoDOM(detailsView);
    await clock.tickAsync(150);
    sinon.assert.calledOnce(requestUpdateSpy);

    clock.restore();
    detailsView.detach(/* overrideHideOnDetach= */ true);
  });

  it('cancels pending window update when selecting a range', async function() {
    const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz');
    const detailsView = new Timeline.TimelineDetailsView.TimelineDetailsPane(mockViewDelegate);
    renderElementIntoDOM(detailsView);
    await detailsView.setModel({
      parsedTrace,
      selectedEvents: allThreadEntriesInTrace(parsedTrace),
      eventToRelatedInsightsMap: null,
      entityMapper: null,
    });
    await detailsView.updateComplete;

    const clock = sinon.useFakeTimers();
    const requestUpdateSpy = sinon.spy(detailsView, 'requestUpdate');

    const {min, max} = parsedTrace.data.Meta.traceBounds;
    const windowBounds = Trace.Helpers.Timing.traceWindowFromMicroSeconds(
        min,
        Trace.Types.Timing.Micro(max - 2_000),
    );
    TraceBounds.TraceBounds.BoundsManager.instance().setTimelineVisibleWindow(windowBounds);

    const rangeBounds = Trace.Helpers.Timing.traceWindowFromMicroSeconds(
        min,
        Trace.Types.Timing.Micro(min + 5_000),
    );
    const setSelectionPromise = detailsView.setSelection(
        Timeline.TimelineSelection.selectionFromRangeMicroSeconds(rangeBounds.min, rangeBounds.max));
    await clock.tickAsync(20);
    await setSelectionPromise;
    sinon.assert.calledOnce(requestUpdateSpy);

    await clock.tickAsync(150);
    sinon.assert.calledOnce(requestUpdateSpy);

    // Re-showing with unchanged bounds must not re-run a stale pending window update.
    detailsView.detach(/* overrideHideOnDetach= */ true);
    renderElementIntoDOM(detailsView);
    await clock.tickAsync(150);
    sinon.assert.calledOnce(requestUpdateSpy);

    clock.restore();
    detailsView.detach(/* overrideHideOnDetach= */ true);
  });

  it('mounts via widget directive and forwards highlightEvent to delegate', async function() {
    const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz');
    const delegate = new MockViewDelegate();
    const highlightEventSpy = sinon.spy(delegate, 'highlightEvent');
    const container = renderElementIntoDOM(new UI.Widget.VBox());

    render(html`${UI.Widget.widget(Timeline.TimelineDetailsView.TimelineDetailsPane, {
             delegate,
           })}`,
           container.contentElement);

    const widgetElement = container.contentElement
                              .querySelector<UI.Widget.WidgetElement<Timeline.TimelineDetailsView.TimelineDetailsPane>>(
                                  'devtools-widget');
    assert.exists(widgetElement);
    const detailsView = widgetElement.getWidget();
    assert.instanceOf(detailsView, Timeline.TimelineDetailsView.TimelineDetailsPane);
    assert.strictEqual(detailsView.element, widgetElement);
    await detailsView.updateComplete;
    assert.isTrue(detailsView.element.classList.contains('timeline-details'));

    await detailsView.setModel({
      parsedTrace,
      selectedEvents: allThreadEntriesInTrace(parsedTrace),
      eventToRelatedInsightsMap: null,
      entityMapper: null,
    });
    detailsView.selectTab(Timeline.TimelineDetailsView.Tab.EventLog, null);
    await detailsView.updateComplete;

    const tabbedPane =
        UI.Widget.Widget.get(detailsView.element.querySelector('.tabbed-pane')!) as UI.TabbedPane.TabbedPane |
        undefined;
    assert.exists(tabbedPane);
    const eventLogView = tabbedPane.tabView(Timeline.TimelineDetailsView.Tab.EventLog);
    assert.instanceOf(eventLogView, Timeline.EventsTimelineTreeView.EventsTimelineTreeView);

    const firstNode = eventLogView.dataGrid.rootNode().children[0] as Timeline.TimelineTreeView.GridNode | undefined;
    assert.exists(firstNode);
    eventLogView.onHover(firstNode.profileNode);
    sinon.assert.calledOnceWithExactly(highlightEventSpy, firstNode.profileNode.event);

    eventLogView.onHover(null);
    sinon.assert.calledTwice(highlightEventSpy);
    sinon.assert.calledWithExactly(highlightEventSpy.secondCall, null);

    container.detach(/* overrideHideOnDetach= */ true);
  });

  it('does not show the Selector stats tab when a non-RecalcStyle event is selected right after setModel',
     async function() {
       const parsedTrace = await TraceLoader.traceEngine(this, 'selector-stats.json.gz');
       const detailsView = new Timeline.TimelineDetailsView.TimelineDetailsPane(mockViewDelegate);
       renderElementIntoDOM(detailsView);
       try {
         const evalScriptEvent = allThreadEntriesInTrace(parsedTrace).find(event => {
           return event.name === Trace.Types.Events.Name.EVALUATE_SCRIPT && event.dur && event.dur > 2000;
         });
         assert.isOk(evalScriptEvent);

         await detailsView.setModel({
           parsedTrace,
           selectedEvents: allThreadEntriesInTrace(parsedTrace),
           eventToRelatedInsightsMap: null,
           entityMapper: null,
         });
         await detailsView.setSelection(Timeline.TimelineSelection.selectionFromEvent(evalScriptEvent));
         await raf();

         assert.isNull(detailsView.headerElement().querySelector('#tab-selector-stats'));
       } finally {
         detailsView.detach();
       }
     });

  it('shows the Selector stats tab for a range with selector stats even when the capture setting is disabled',
     async function() {
       const parsedTrace = await TraceLoader.traceEngine(this, 'selector-stats.json.gz');
       const detailsView = new Timeline.TimelineDetailsView.TimelineDetailsPane(mockViewDelegate);
       renderElementIntoDOM(detailsView);
       try {
         await detailsView.setModel({
           parsedTrace,
           selectedEvents: allThreadEntriesInTrace(parsedTrace),
           eventToRelatedInsightsMap: null,
           entityMapper: null,
         });
         await UI.Widget.Widget.allUpdatesComplete;
         assert.isNotNull(detailsView.headerElement().querySelector('#tab-selector-stats'));

         // Selecting a sub-range before the first RecalcStyle event hides the tab.
         const {min} = Trace.Helpers.Timing.traceWindowMilliSeconds(parsedTrace.data.Meta.traceBounds);
         await detailsView.setSelection(
             Timeline.TimelineSelection.selectionFromRangeMilliSeconds(min, Trace.Types.Timing.Milli(min + 10)));
         await UI.Widget.Widget.allUpdatesComplete;
         assert.isNull(detailsView.headerElement().querySelector('#tab-selector-stats'));
       } finally {
         detailsView.detach();
       }
     });

  it('does not show the Selector stats tab when the trace has no selector stats even when the capture setting is enabled',
     async function() {
       const selectorStatsSetting = Common.Settings.Settings.instance().resolve(
           SettingsUI.TimelineSettings.timelineCaptureSelectorStatsSettingDescriptor);
       selectorStatsSetting.set(true);
       const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz');
       const detailsView = new Timeline.TimelineDetailsView.TimelineDetailsPane(mockViewDelegate);
       renderElementIntoDOM(detailsView);
       try {
         await detailsView.setModel({
           parsedTrace,
           selectedEvents: allThreadEntriesInTrace(parsedTrace),
           eventToRelatedInsightsMap: null,
           entityMapper: null,
         });
         await UI.Widget.Widget.allUpdatesComplete;
         assert.isNull(detailsView.headerElement().querySelector('#tab-selector-stats'));

         const recalc = allThreadEntriesInTrace(parsedTrace).find(Trace.Types.Events.isRecalcStyle);
         assert.isOk(recalc);
         await detailsView.setSelection(Timeline.TimelineSelection.selectionFromEvent(recalc));
         await UI.Widget.Widget.allUpdatesComplete;
         assert.isNull(detailsView.headerElement().querySelector('#tab-selector-stats'));
       } finally {
         selectorStatsSetting.set(false);
         detailsView.detach();
       }
     });

  it('delegates model setter assignments to setModel', () => {
    const detailsView = new Timeline.TimelineDetailsView.TimelineDetailsPane();
    renderElementIntoDOM(detailsView);
    const setModelSpy = sinon.spy(detailsView, 'setModel');
    const model = {
      parsedTrace: null,
      selectedEvents: null,
      eventToRelatedInsightsMap: null,
      entityMapper: null,
    };

    detailsView.model = model;
    sinon.assert.calledOnceWithExactly(setModelSpy, model);
  });

  it('skips setModel when assigned an unchanged model', () => {
    const detailsView = new Timeline.TimelineDetailsView.TimelineDetailsPane();
    renderElementIntoDOM(detailsView);
    const model = {
      parsedTrace: null,
      selectedEvents: null,
      eventToRelatedInsightsMap: null,
      entityMapper: null,
    };
    detailsView.model = model;

    const setModelSpy = sinon.spy(detailsView, 'setModel');
    detailsView.model = {...model};
    sinon.assert.notCalled(setModelSpy);
  });

  it('appends the Selector stats tab when a RecalcStyle event is selected', async function() {
    const parsedTrace = await TraceLoader.traceEngine(this, 'selector-stats.json.gz');
    const detailsView = new Timeline.TimelineDetailsView.TimelineDetailsPane(mockViewDelegate);
    renderElementIntoDOM(detailsView);
    const [recalc] = parsedTrace.data.SelectorStats.dataForRecalcStyleEvent.keys();
    assert.isOk(recalc);
    await detailsView.setModel({
      parsedTrace,
      selectedEvents: allThreadEntriesInTrace(parsedTrace),
      eventToRelatedInsightsMap: null,
      entityMapper: null,
    });
    await detailsView.setSelection(Timeline.TimelineSelection.selectionFromEvent(recalc));
    await UI.Widget.Widget.allUpdatesComplete;
    assert.isNotNull(detailsView.headerElement().querySelector('#tab-selector-stats'));
    detailsView.detach();
  });

  describe('extra tabs', () => {
    setupActionRegistry();

    function makeTraceWithPaintSnapshot(parsedTrace: Trace.TraceModel.ParsedTrace): {
      traceWithPaint: Trace.TraceModel.ParsedTrace,
      paintEvent: Trace.Types.Events.Paint,
    } {
      const paintEvent = makeCompleteEvent(Trace.Types.Events.Name.PAINT, 1000, 500) as Trace.Types.Events.Paint;
      const snapshotEvent = {
        name: Trace.Types.Events.Name.DISPLAY_ITEM_LIST_SNAPSHOT,
        args: {snapshot: {skp64: 'AAAA'}},
      } as unknown as Trace.Types.Events.DisplayItemListSnapshot;
      const paintsToSnapshots = new WeakMap<Trace.Types.Events.Paint, Trace.Types.Events.DisplayItemListSnapshot>(
          [[paintEvent, snapshotEvent]]);
      const traceWithPaint = {
        ...parsedTrace,
        data: {
          ...parsedTrace.data,
          LayerTree: {
            ...parsedTrace.data.LayerTree,
            paintsToSnapshots,
          },
        },
      };
      return {traceWithPaint, paintEvent};
    }

    function createStubSnapshot(): sinon.SinonStubbedInstance<SDK.PaintProfiler.PaintProfilerSnapshot> {
      const snapshot = sinon.createStubInstance(SDK.PaintProfiler.PaintProfilerSnapshot);
      snapshot.commandLog.resolves([]);
      snapshot.profile.resolves([]);
      snapshot.replay.resolves(null);
      return snapshot;
    }

    it('keeps PaintProfiler in tab history when closing an active SelectorStats tab', async function() {
      const target = createTarget();
      const paintProfilerModel = target.model(SDK.PaintProfiler.PaintProfilerModel);
      assert.exists(paintProfilerModel);
      const loadSnapshotStub =
          sinon.stub(paintProfilerModel, 'loadSnapshot').callsFake(async () => createStubSnapshot());
      const parsedTrace = await TraceLoader.traceEngine(this, 'selector-stats.json.gz');
      const {traceWithPaint, paintEvent} = makeTraceWithPaintSnapshot(parsedTrace);
      const [recalc] = parsedTrace.data.SelectorStats.dataForRecalcStyleEvent.keys();
      assert.isOk(recalc);
      const detailsView = new Timeline.TimelineDetailsView.TimelineDetailsPane(mockViewDelegate);
      renderElementIntoDOM(detailsView);
      try {
        await detailsView.setModel({
          parsedTrace: traceWithPaint,
          selectedEvents: allThreadEntriesInTrace(parsedTrace),
          eventToRelatedInsightsMap: null,
          entityMapper: null,
        });

        await detailsView.setSelection(Timeline.TimelineSelection.selectionFromEvent(paintEvent));
        await UI.Widget.Widget.allUpdatesComplete;
        detailsView.selectTab(Timeline.TimelineDetailsView.Tab.PaintProfiler, null);
        await UI.Widget.Widget.allUpdatesComplete;

        await detailsView.setSelection(Timeline.TimelineSelection.selectionFromEvent(recalc));
        await UI.Widget.Widget.allUpdatesComplete;
        detailsView.selectTab(Timeline.TimelineDetailsView.Tab.SelectorStats, null);
        await UI.Widget.Widget.allUpdatesComplete;
        assert.isTrue(detailsView.headerElement().querySelector('#tab-selector-stats')?.classList.contains('selected'));

        await detailsView.setSelection(Timeline.TimelineSelection.selectionFromEvent(paintEvent));
        await UI.Widget.Widget.allUpdatesComplete;
        assert.isTrue(detailsView.headerElement().querySelector('#tab-paint-profiler')?.classList.contains('selected'));
      } finally {
        detailsView.detach();
        loadSnapshotStub.restore();
        target.dispose('test');
      }
    });

    it('updates PaintProfiler closeable state and releases snapshots across trace changes', async function() {
      const target = createTarget();
      const paintProfilerModel = target.model(SDK.PaintProfiler.PaintProfilerModel);
      assert.exists(paintProfilerModel);
      const eventSnapshot = createStubSnapshot();
      const loadSnapshotStub = sinon.stub(paintProfilerModel, 'loadSnapshot').resolves(eventSnapshot);
      const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz');
      const {traceWithPaint, paintEvent} = makeTraceWithPaintSnapshot(parsedTrace);
      const frame = {
        ...parsedTrace.data.Frames.frames[0],
        layerTree: {
          paints: [],
          layerTreePromise: async () => null,
        },
      } as unknown as Trace.Types.Events.LegacyTimelineFrame;
      const detailsView = new Timeline.TimelineDetailsView.TimelineDetailsPane(mockViewDelegate);
      renderElementIntoDOM(detailsView);
      try {
        await detailsView.setModel({
          parsedTrace: traceWithPaint,
          selectedEvents: allThreadEntriesInTrace(parsedTrace),
          eventToRelatedInsightsMap: null,
          entityMapper: null,
        });

        // Open Layers tab and request Paint profiler from a layer snapshot (closeable: true).
        await detailsView.setSelection(Timeline.TimelineSelection.selectionFromEvent(frame));
        await UI.Widget.Widget.allUpdatesComplete;
        detailsView.selectTab(Timeline.TimelineDetailsView.Tab.LayerViewer, null);
        await UI.Widget.Widget.allUpdatesComplete;
        const layersWidgetElement = detailsView.element.querySelector<HTMLElement>('#layer-viewer');
        assert.exists(layersWidgetElement);
        const layersView = UI.Widget.Widget.get(layersWidgetElement) as Timeline.TimelineLayersView.TimelineLayersView;
        assert.exists(layersView.showPaintProfilerCallback);

        const layerSnapshot = createStubSnapshot();
        layersView.showPaintProfilerCallback(layerSnapshot);
        await UI.Widget.Widget.allUpdatesComplete;
        const closeableTab = detailsView.headerElement().querySelector('#tab-paint-profiler');
        assert.exists(closeableTab);
        assert.isTrue(closeableTab.classList.contains('closeable'));

        // Switching straight to a Paint event must replace the tab with a non-closeable one.
        await detailsView.setSelection(Timeline.TimelineSelection.selectionFromEvent(paintEvent));
        await UI.Widget.Widget.allUpdatesComplete;
        const nonCloseableTab = detailsView.headerElement().querySelector('#tab-paint-profiler');
        assert.exists(nonCloseableTab);
        assert.isFalse(nonCloseableTab.classList.contains('closeable'));
        sinon.assert.callCount(layerSnapshot.release, 1 + layerSnapshot.addReference.callCount);

        // Clearing the model must release snapshots cached in extra tab hosts (including PaintProfilerView's reference).
        await detailsView.setModel({
          parsedTrace: null,
          selectedEvents: null,
          eventToRelatedInsightsMap: null,
          entityMapper: null,
        });
        await UI.Widget.Widget.allUpdatesComplete;
        sinon.assert.callCount(eventSnapshot.release, 1 + eventSnapshot.addReference.callCount);

        // Requesting a snapshot when parsedTrace is null must immediately release it.
        const droppedSnapshot = createStubSnapshot();
        layersView.showPaintProfilerCallback(droppedSnapshot);
        sinon.assert.calledOnce(droppedSnapshot.release);
      } finally {
        detailsView.detach();
        loadSnapshotStub.restore();
        target.dispose('test');
      }
    });

    it('releases an unflushed PaintProfilerSnapshot when closed before performUpdate', async function() {
      const target = createTarget();
      const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz');
      const frame = {
        ...parsedTrace.data.Frames.frames[0],
        layerTree: {
          paints: [],
          layerTreePromise: async () => null,
        },
      } as unknown as Trace.Types.Events.LegacyTimelineFrame;
      const detailsView = new Timeline.TimelineDetailsView.TimelineDetailsPane(mockViewDelegate);
      renderElementIntoDOM(detailsView);
      try {
        await detailsView.setModel({
          parsedTrace,
          selectedEvents: allThreadEntriesInTrace(parsedTrace),
          eventToRelatedInsightsMap: null,
          entityMapper: null,
        });
        await detailsView.setSelection(Timeline.TimelineSelection.selectionFromEvent(frame));
        await UI.Widget.Widget.allUpdatesComplete;
        detailsView.selectTab(Timeline.TimelineDetailsView.Tab.LayerViewer, null);
        await UI.Widget.Widget.allUpdatesComplete;
        const layersWidgetElement = detailsView.element.querySelector<HTMLElement>('#layer-viewer');
        assert.exists(layersWidgetElement);
        const layersView = UI.Widget.Widget.get(layersWidgetElement) as Timeline.TimelineLayersView.TimelineLayersView;
        assert.exists(layersView.showPaintProfilerCallback);

        const snapshot1 = createStubSnapshot();
        const snapshot2 = createStubSnapshot();
        layersView.showPaintProfilerCallback(snapshot1);
        // Replacing before performUpdate releases snapshot1.
        layersView.showPaintProfilerCallback(snapshot2);
        sinon.assert.calledOnce(snapshot1.release);
        sinon.assert.notCalled(snapshot2.release);

        // Clearing model before performUpdate releases snapshot2.
        await detailsView.setModel({
          parsedTrace: null,
          selectedEvents: null,
          eventToRelatedInsightsMap: null,
          entityMapper: null,
        });
        sinon.assert.calledOnce(snapshot2.release);
      } finally {
        detailsView.detach();
        target.dispose('test');
      }
    });
  });

  describe('view', () => {
    const {Tab} = Timeline.TimelineDetailsView;

    function makeViewInput(overrides: Partial<Timeline.TimelineDetailsView.ViewInput> = {}):
        Timeline.TimelineDetailsView.ViewInput {
      return {
        headerHidden: false,
        selectedTab: Tab.Details,
        summary: {
          selectedEvent: null,
          eventToRelatedInsightsMap: null,
          parsedTrace: null,
          entityMapper: null,
          target: null,
          linkifier: null,
          filmStrip: null,
          selectedRange: null,
        },
        treeViewModel: {selectedEvents: null, parsedTrace: null, entityMapper: null},
        rangeSelections: new Map(),
        paintProfiler: null,
        showLayerViewer: false,
        selectorStats: null,
        onTabSelected: sinon.stub(),
        onTabClosed: sinon.stub(),
        onTreeRowHovered: sinon.stub(),
        onTreeRowClicked: sinon.stub(),
        onBottomUpButtonClicked: sinon.stub(),
        onEventLogEventHovered: sinon.stub(),
        onPaintProfilerRequested: sinon.stub(),
        ...overrides,
      };
    }

    function getTabbedPane(target: HTMLElement): UI.TabbedPane.TabbedPane|undefined {
      const element = target.querySelector<UI.TabbedPane.TabbedPaneElement>('devtools-tabbed-pane');
      if (!element) {
        return undefined;
      }
      // Flush slotted tab children synchronously since the test target is detached.
      void element.tabs;
      return element.getWidget();
    }

    it('renders the summary and the range tabs in a tabbed pane', () => {
      const target = document.createElement('div');
      const output: Timeline.TimelineDetailsView.ViewOutput = {};

      Timeline.TimelineDetailsView.DEFAULT_VIEW(makeViewInput(), output, target);

      const tabbedPane = getTabbedPane(target);
      const summaryElement = target.querySelector<HTMLElement>('#details');
      assert.isTrue(target.classList.contains('timeline-details'));
      assert.isOk(tabbedPane);
      assert.deepEqual(tabbedPane.tabIds(), ['details', 'bottom-up', 'call-tree', 'event-log']);
      assert.strictEqual(tabbedPane.selectedTabId, 'details');
      assert.isNotNull(summaryElement);
      assert.strictEqual(tabbedPane.visibleView, UI.Widget.Widget.get(summaryElement));
      assert.isTrue(summaryElement.classList.contains('timeline-details-view'));
      assert.isTrue(summaryElement.classList.contains('timeline-details-view-body'));
      assert.isFunction(output.focusSelectedTabHeader);
      assert.isFunction(output.highlightEventInTreeView);
      assert.isFunction(output.revealNodeInBottomUpTree);
      assert.isUndefined(output.setSelectorStatsEvents);
      assert.isUndefined(output.setPaintProfilerEvent);
    });

    it('renders only the summary when the header is hidden', () => {
      const target = document.createElement('div');
      const output: Timeline.TimelineDetailsView.ViewOutput = {};

      Timeline.TimelineDetailsView.DEFAULT_VIEW(makeViewInput({headerHidden: true}), output, target);

      assert.isTrue(target.classList.contains('timeline-details'));
      assert.isNull(target.querySelector('devtools-tabbed-pane'));
      assert.isUndefined(output.focusSelectedTabHeader);
      assert.isNotNull(target.querySelector('#details'));
    });

    it('selects the given tab', () => {
      const target = document.createElement('div');
      const output: Timeline.TimelineDetailsView.ViewOutput = {};

      Timeline.TimelineDetailsView.DEFAULT_VIEW(makeViewInput({selectedTab: Tab.BottomUp}), output, target);
      const tabbedPane = getTabbedPane(target);
      assert.isOk(tabbedPane);
      assert.strictEqual(tabbedPane.selectedTabId, 'bottom-up');
      assert.instanceOf(tabbedPane.visibleView, Timeline.TimelineTreeView.BottomUpTimelineTreeView);
    });

    it('reports tabs selected by the user', () => {
      const target = document.createElement('div');
      const output: Timeline.TimelineDetailsView.ViewOutput = {};
      const onTabSelected = sinon.stub<[Timeline.TimelineDetailsView.Tab, boolean]>();

      Timeline.TimelineDetailsView.DEFAULT_VIEW(makeViewInput({onTabSelected}), output, target);
      const tabbedPane = getTabbedPane(target);
      assert.isOk(tabbedPane);

      tabbedPane.selectTab('call-tree', /* userGesture */ true);
      sinon.assert.calledWith(onTabSelected, Tab.CallTree, true);
    });

    it('re-dispatches tree row hovers of the range tree views', () => {
      const target = document.createElement('div');
      const output: Timeline.TimelineDetailsView.ViewOutput = {};
      const onTreeRowHovered = sinon.stub<[Trace.Extras.TraceTree.Node | null, Trace.Types.Events.Event[]?]>();

      Timeline.TimelineDetailsView.DEFAULT_VIEW(makeViewInput({selectedTab: Tab.BottomUp, onTreeRowHovered}), output,
                                                target);
      const bottomUp = getTabbedPane(target)?.visibleView;
      assert.instanceOf(bottomUp, Timeline.TimelineTreeView.BottomUpTimelineTreeView);

      bottomUp.dispatchEventToListeners(Timeline.TimelineTreeView.TimelineTreeView.Events.TREE_ROW_HOVERED,
                                        {node: null});
      sinon.assert.calledOnceWithExactly(onTreeRowHovered, null, undefined);
    });

    it('renders the selector stats and paint profiler tabs when requested', async function() {
      const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz');
      const target = document.createElement('div');
      const output: Timeline.TimelineDetailsView.ViewOutput = {};

      Timeline.TimelineDetailsView.DEFAULT_VIEW(makeViewInput({
                                                  paintProfiler: {parsedTrace, closeable: true},
                                                  selectorStats: {parsedTrace},
                                                }),
                                                output, target);

      const tabbedPane = getTabbedPane(target);
      assert.isOk(tabbedPane);
      assert.deepEqual(tabbedPane.tabIds(), [
        'details',
        'bottom-up',
        'call-tree',
        'event-log',
        'paint-profiler',
        'selector-stats',
      ]);
      assert.instanceOf(tabbedPane.tabView('paint-profiler'),
                        Timeline.TimelinePaintProfilerView.TimelinePaintProfilerView);
      assert.isFunction(output.setPaintProfilerEvent);
      assert.isFunction(output.setPaintProfilerSnapshot);
      assert.isFunction(output.setSelectorStatsEvents);
      assert.isUndefined(output.showLayerTree);
    });
  });

  describe('presenter', () => {
    const {Tab} = Timeline.TimelineDetailsView;

    async function createPane(context: Mocha.Context, traceFile = 'web-dev-with-commit.json.gz'): Promise<{
      pane: Timeline.TimelineDetailsView.TimelineDetailsPane,
      view: ViewFunctionStub<typeof Timeline.TimelineDetailsView.TimelineDetailsPane>,
      parsedTrace: Trace.TraceModel.ParsedTrace,
    }> {
      const parsedTrace = await TraceLoader.traceEngine(context, traceFile);
      const view = createViewFunctionStub(Timeline.TimelineDetailsView.TimelineDetailsPane);
      const pane = new Timeline.TimelineDetailsView.TimelineDetailsPane(mockViewDelegate, view);
      await pane.setModel({
        parsedTrace,
        selectedEvents: allThreadEntriesInTrace(parsedTrace),
        eventToRelatedInsightsMap: null,
        entityMapper: null,
      });
      await pane.updateComplete;
      return {pane, view, parsedTrace};
    }

    it('renders the Summary tab initially', async function() {
      const {view} = await createPane(this);

      assert.strictEqual(view.input.selectedTab, Tab.Details);
      assert.isFalse(view.input.headerHidden);
      assert.isNull(view.input.paintProfiler);
      assert.isFalse(view.input.showLayerViewer);
      assert.isNull(view.input.selectorStats);
    });

    it('selects a tab selected by the user and passes the range selection to its tree view', async function() {
      const {view} = await createPane(this);

      view.input.onTabSelected(Tab.BottomUp, /* isUserGesture */ true);
      const input = await view.nextInput;

      assert.strictEqual(input.selectedTab, Tab.BottomUp);
      assert.isOk(input.rangeSelections.get(Tab.BottomUp));
      assert.isUndefined(input.rangeSelections.get(Tab.CallTree));
    });

    it('shows the selector stats tab for a style recalculation event until the tab is closed', async function() {
      const {pane, view, parsedTrace} = await createPane(this, 'selector-stats.json.gz');
      const [recalcStyleEvent] = parsedTrace.data.SelectorStats.dataForRecalcStyleEvent.keys();
      assert.isOk(recalcStyleEvent);

      await pane.setSelection(Timeline.TimelineSelection.selectionFromEvent(recalcStyleEvent));
      assert.deepEqual(view.input.selectorStats, {parsedTrace});
      assert.strictEqual(view.input.selectedTab, Tab.Details);

      view.input.onTabClosed(Tab.SelectorStats);
      const input = await view.nextInput;
      assert.isNull(input.selectorStats);
    });

    it('hides the header', async function() {
      const {pane, view} = await createPane(this);
      view.input.onTabSelected(Tab.BottomUp, /* isUserGesture */ true);
      await view.nextInput;

      pane.hideHeader();
      const input = await view.nextInput;

      assert.isTrue(input.headerHidden);
      assert.strictEqual(input.selectedTab, Tab.Details);
    });

    it('re-dispatches tree row hovers from its tabs', async function() {
      const {pane, view} = await createPane(this);
      const listener = sinon.stub();
      pane.addEventListener(Timeline.TimelineTreeView.TimelineTreeView.Events.TREE_ROW_HOVERED, listener);

      view.input.onTreeRowHovered(null);

      sinon.assert.calledOnce(listener);
      assert.deepEqual(listener.firstCall.args[0].data, {node: null, events: undefined});
    });

    it('clears summary, target, linkifier, and selection on null model even when another tab is active',
       async function() {
         const target = createTarget();
         const {pane, view, parsedTrace} = await createPane(this);
         renderElementIntoDOM(pane);
         try {
           const event = allThreadEntriesInTrace(parsedTrace).find(Trace.Types.Events.isRecalcStyle);
           assert.isOk(event);

           await pane.setSelection(Timeline.TimelineSelection.selectionFromEvent(event));
           await pane.updateComplete;
           assert.strictEqual(view.input.summary.target, target);
           const linkifier = view.input.summary.linkifier;
           assert.exists(linkifier);
           const resetSpy = sinon.spy(linkifier, 'reset');
           const setSelectionSpy = sinon.spy(pane, 'setSelection');

           view.input.onTabSelected(Tab.BottomUp, /* isUserGesture */ true);
           await view.nextInput;
           assert.strictEqual(view.input.selectedTab, Tab.BottomUp);

           await pane.setModel({
             parsedTrace: null,
             selectedEvents: null,
             eventToRelatedInsightsMap: null,
             entityMapper: null,
           });
           await pane.updateComplete;

           sinon.assert.calledOnce(resetSpy);
           assert.strictEqual(view.input.selectedTab, Tab.BottomUp);
           assert.deepEqual(view.input.summary, {
             selectedEvent: null,
             selectedRange: null,
             parsedTrace: null,
             entityMapper: null,
             eventToRelatedInsightsMap: null,
             target: null,
             linkifier: null,
             filmStrip: null,
           });

           setSelectionSpy.resetHistory();
           const {min, max} = parsedTrace.data.Meta.traceBounds;
           const subBounds =
               Trace.Helpers.Timing.traceWindowFromMicroSeconds(min, Trace.Types.Timing.Micro(max - 2_000));
           TraceBounds.TraceBounds.BoundsManager.instance().setMiniMapBounds(subBounds);
           sinon.assert.notCalled(setSelectionSpy);
         } finally {
           pane.detach(/* overrideHideOnDetach= */ true);
           target.dispose('test');
         }
       });

    it('cancels pending debounced window update when cleared', async function() {
      const {pane, view, parsedTrace} = await createPane(this);
      renderElementIntoDOM(pane);
      await pane.updateComplete;

      view.input.onTabSelected(Tab.BottomUp, /* isUserGesture */ true);
      await view.nextInput;
      assert.strictEqual(view.input.selectedTab, Tab.BottomUp);

      const clock = sinon.useFakeTimers();
      const {min, max} = parsedTrace.data.Meta.traceBounds;
      const subBounds = Trace.Helpers.Timing.traceWindowFromMicroSeconds(min, Trace.Types.Timing.Micro(max - 2_000));
      TraceBounds.TraceBounds.BoundsManager.instance().setTimelineVisibleWindow(subBounds);

      const setModelPromise = pane.setModel({
        parsedTrace: null,
        selectedEvents: null,
        eventToRelatedInsightsMap: null,
        entityMapper: null,
      });
      await clock.tickAsync(16);
      await setModelPromise;

      const requestUpdateSpy = sinon.spy(pane, 'requestUpdate');
      const setSelectionSpy = sinon.spy(pane, 'setSelection');

      await clock.tickAsync(150);
      sinon.assert.notCalled(requestUpdateSpy);
      assert.strictEqual(view.input.rangeSelections.size, 0);

      pane.detach(/* overrideHideOnDetach= */ true);
      renderElementIntoDOM(pane);
      await clock.tickAsync(150);

      sinon.assert.notCalled(requestUpdateSpy);
      sinon.assert.notCalled(setSelectionSpy);
      assert.isNull(view.input.summary.selectedRange);
      assert.strictEqual(view.input.rangeSelections.size, 0);
      pane.detach(/* overrideHideOnDetach= */ true);
    });
  });

  it('does not propagate hideOnDetach from its tabbed pane to parent widgets', async () => {
    const parent = new UI.Widget.VBox();
    renderElementIntoDOM(parent);
    const detailsView = new Timeline.TimelineDetailsView.TimelineDetailsPane(mockViewDelegate);
    detailsView.show(parent.contentElement);
    await detailsView.updateComplete;

    const tabbedPane = detailsView.element.querySelector('devtools-tabbed-pane')?.getWidget();
    assert.isTrue(tabbedPane?.shouldHideOnDetach());
    assert.isFalse(detailsView.shouldHideOnDetach());
    assert.isFalse(parent.shouldHideOnDetach());
    parent.detach();
  });
});

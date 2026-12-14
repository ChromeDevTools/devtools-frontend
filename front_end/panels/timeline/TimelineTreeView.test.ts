// Copyright 2021 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {after, afterEach, before, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import * as Trace from '../../models/trace/trace.js';
import {assertScreenshot, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {deinitializeGlobalVars, initializeGlobalVars} from '../../testing/EnvironmentHelpers.js';
import {allThreadEntriesInTrace, renderWidgetInVbox} from '../../testing/TraceHelpers.js';
import {makeCompleteEvent} from '../../testing/TraceHelpersCore.js';
import {TraceLoader} from '../../testing/TraceLoader.js';
import {createViewFunctionStub} from '../../testing/ViewFunctionHelpers.js';
import type * as Buttons from '../../ui/components/buttons/buttons.js';
import * as RenderCoordinator from '../../ui/components/render_coordinator/render_coordinator.js';
import * as DataGrid from '../../ui/legacy/components/data_grid/data_grid.js';
import * as Components from '../../ui/legacy/components/utils/utils.js';
import * as UI from '../../ui/legacy/legacy.js';
import {html, nothing} from '../../ui/lit/lit.js';

import * as Timeline from './timeline.js';

class MockViewDelegate implements Timeline.TimelinePanel.TimelineModeViewDelegate {
  zoomEvent(_event: Trace.Types.Events.Event): void {
  }
  select(_selection: Timeline.TimelineSelection.TimelineSelection|null): void {
  }
  set3PCheckboxDisabled(_disabled: boolean): void {
  }
  selectEntryAtTime(_events: Trace.Types.Events.Event[]|null, _time: number): void {
  }
  highlightEvent(_event: Trace.Types.Events.Event|null): void {
  }
  element = document.createElement('div');
}

describe('TimelineTreeView', function() {
  let syncLikeTimingsParsedTrace: Trace.TraceModel.ParsedTrace;
  let userTimingsParsedTrace: Trace.TraceModel.ParsedTrace;
  let webDevWithCommitParsedTrace: Trace.TraceModel.ParsedTrace;

  before(async function() {
    await initializeGlobalVars();
    syncLikeTimingsParsedTrace = await TraceLoader.traceEngine(null, 'sync-like-timings.json.gz');
    userTimingsParsedTrace = await TraceLoader.traceEngine(null, 'user-timings.json.gz');
    webDevWithCommitParsedTrace = await TraceLoader.traceEngine(null, 'web-dev-with-commit.json.gz');
  });

  after(async () => {
    await deinitializeGlobalVars();
  });
  const mockViewDelegate = new MockViewDelegate();

  describe('EventsTimelineTreeView', function() {
    afterEach(() => {
      // One of the unit tests changes this, so ensure it gets set back after the test.
      Trace.Styles.getCategoryStyles().scripting.hidden = false;
      Trace.Styles.getCategoryStyles().loading.hidden = false;
    });

    it('Creates a tree from nestable async events', function() {
      const parsedTrace = syncLikeTimingsParsedTrace;
      const eventTreeView = new Timeline.EventsTimelineTreeView.EventsTimelineTreeView(undefined, mockViewDelegate);
      const consoleTimings = [...parsedTrace.data.UserTimings.consoleTimings];
      eventTreeView.model = {selectedEvents: consoleTimings, parsedTrace, entityMapper: null};
      const tree = eventTreeView.buildTree();
      const topNodesIterator = tree.children().values();
      const firstNode = topNodesIterator.next().value as Trace.Extras.TraceTree.Node;
      assert.strictEqual(firstNode.event?.name, 'first console time');

      const secondNode = topNodesIterator.next().value as Trace.Extras.TraceTree.Node;
      assert.strictEqual(secondNode.event?.name, 'third console time');

      const bottomNode = firstNode.children().values().next().value as Trace.Extras.TraceTree.Node;
      assert.strictEqual(bottomNode.event?.name, 'second console time');
    });

    it('shows instant events as nodes', function() {
      const parsedTrace = userTimingsParsedTrace;
      const eventTreeView = new Timeline.EventsTimelineTreeView.EventsTimelineTreeView(undefined, mockViewDelegate);
      const consoleTimings = [...parsedTrace.data.UserTimings.performanceMarks];
      eventTreeView.model = {selectedEvents: consoleTimings, parsedTrace, entityMapper: null};
      const tree = eventTreeView.buildTree();
      const topNodesIterator = tree.children().values();
      const firstNode = topNodesIterator.next().value as Trace.Extras.TraceTree.Node;
      assert.strictEqual(firstNode.event?.name, 'mark1');

      const secondNode = topNodesIterator.next().value as Trace.Extras.TraceTree.Node;
      assert.strictEqual(secondNode.event?.name, 'mark3');
    });

    it('can filter events by text', async function() {
      const parsedTrace = userTimingsParsedTrace;
      const view = createViewFunctionStub(Timeline.EventsTimelineTreeView.EventsTimelineTreeView);
      const eventTreeView = new Timeline.EventsTimelineTreeView.EventsTimelineTreeView(undefined, view);
      const input = await view.nextInput;
      const consoleTimings = [...parsedTrace.data.UserTimings.performanceMarks];
      eventTreeView.model = {selectedEvents: consoleTimings, parsedTrace, entityMapper: null};
      let tree = eventTreeView.buildTree();
      const topLevelChildren = Array.from(tree.children().values(), childNode => {
        return childNode.event?.name || 'NO_EVENT_FOR_NODE';
      });
      assert.deepEqual(topLevelChildren, ['mark1', 'mark3']);
      input.onTextFilterChanged('mark1');
      tree = eventTreeView.buildTree();
      const newTopLevelChildren = Array.from(tree.children().values(), childNode => {
        return childNode.event?.name || 'NO_EVENT_FOR_NODE';
      });
      assert.deepEqual(newTopLevelChildren, ['mark1']);
    });

    it('can filter and hide entire categories', function() {
      const parsedTrace = userTimingsParsedTrace;
      const eventTreeView = new Timeline.EventsTimelineTreeView.EventsTimelineTreeView(undefined, mockViewDelegate);
      const performanceTimingEvents = [...parsedTrace.data.UserTimings.performanceMeasures];
      eventTreeView.model = {selectedEvents: performanceTimingEvents, parsedTrace, entityMapper: null};
      let tree = eventTreeView.buildTree();
      const topLevelChildren = Array.from(tree.children().values(), childNode => {
        return childNode.event?.name || 'NO_EVENT_FOR_NODE';
      });
      assert.deepEqual(topLevelChildren, ['second measure', 'third measure']);
      // Now make the scripting category hidden and tell the treeview to re-render.
      Trace.Styles.getCategoryStyles().scripting.hidden = true;
      eventTreeView.refreshTree();
      tree = eventTreeView.buildTree();
      const newTopLevelChildren = Array.from(tree.children().values(), childNode => {
        return childNode.event?.name || 'NO_EVENT_FOR_NODE';
      });
      assert.deepEqual(newTopLevelChildren, []);
    });

    it('selects events from activeSelection and preserves selection across filter changes', async function() {
      const parsedTrace = syncLikeTimingsParsedTrace;
      const eventTreeView = new Timeline.EventsTimelineTreeView.EventsTimelineTreeView(undefined, mockViewDelegate);
      const consoleTimings = [...parsedTrace.data.UserTimings.consoleTimings];
      const startTime = Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.min);
      const endTime = Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.max);

      renderWidgetInVbox(eventTreeView, {flexAuto: true});
      eventTreeView.setRange(startTime, endTime);
      eventTreeView.model = {selectedEvents: consoleTimings, parsedTrace, entityMapper: null};
      await UI.Widget.Widget.allUpdatesComplete;
      await RenderCoordinator.done();

      const thirdEvent = consoleTimings.find(event => event.name === 'third console time');
      assert.isOk(thirdEvent);
      const thirdGridNode = eventTreeView.dataGrid.rootNode().children[1];
      assert.strictEqual((thirdGridNode as Timeline.TimelineTreeView.GridNode).profileNode.event, thirdEvent);
      thirdGridNode.select();
      assert.strictEqual(eventTreeView.lastSelectedNode()?.event, thirdEvent);

      const durationSelect = eventTreeView.element.querySelector<HTMLSelectElement>('select');
      assert.isNotNull(durationSelect);
      durationSelect.value = '0';
      durationSelect.dispatchEvent(new Event('change'));
      await RenderCoordinator.done();

      assert.strictEqual(eventTreeView.lastSelectedNode()?.event, thirdEvent);

      const firstEvent = consoleTimings.find(event => event.name === 'first console time');
      assert.isOk(firstEvent);
      eventTreeView.activeSelection = Timeline.TimelineSelection.selectionFromEvent(firstEvent);
      await RenderCoordinator.done();
      const selectedNode = eventTreeView.dataGrid.selectedNode;
      assert.instanceOf(selectedNode, Timeline.TimelineTreeView.GridNode);
      assert.strictEqual(selectedNode.profileNode.event, firstEvent);
      assert.isTrue(selectedNode.expanded);
      eventTreeView.detach();
    });

    it('looks up and selects events without walking grid nodes', async function() {
      const parsedTrace = syncLikeTimingsParsedTrace;
      const eventTreeView = new Timeline.EventsTimelineTreeView.EventsTimelineTreeView(undefined, mockViewDelegate);
      const consoleTimings = [...parsedTrace.data.UserTimings.consoleTimings];
      const startTime = Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.min);
      const endTime = Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.max);

      renderWidgetInVbox(eventTreeView, {flexAuto: true});
      eventTreeView.setRange(startTime, endTime);
      eventTreeView.model = {selectedEvents: consoleTimings, parsedTrace, entityMapper: null};
      await UI.Widget.Widget.allUpdatesComplete;
      await RenderCoordinator.done();

      const gridNodeForEventSpy = sinon.spy(eventTreeView, 'gridNodeForEvent');
      const firstEvent = consoleTimings.find(event => event.name === 'first console time');
      const secondEvent = consoleTimings.find(event => event.name === 'second console time');
      const thirdEvent = consoleTimings.find(event => event.name === 'third console time');
      assert.isOk(firstEvent);
      assert.isOk(secondEvent);
      assert.isOk(thirdEvent);

      assert.isNotNull(eventTreeView.dataGridElementForEvent(firstEvent));
      assert.isNull(eventTreeView.dataGridElementForEvent(secondEvent));

      eventTreeView.activeSelection = Timeline.TimelineSelection.selectionFromEvent(firstEvent);
      await RenderCoordinator.done();
      let selectedNode = eventTreeView.dataGrid.selectedNode;
      assert.instanceOf(selectedNode, Timeline.TimelineTreeView.GridNode);
      assert.strictEqual(selectedNode.profileNode.event, firstEvent);
      assert.isTrue(selectedNode.expanded);

      // Expanding the parent populates its child GridNode and indexes secondEvent.
      const secondRow = eventTreeView.dataGridElementForEvent(secondEvent);
      assert.isNotNull(secondRow);
      eventTreeView.highlightEventInTree(secondEvent);
      assert.isTrue(secondRow.classList.contains('highlighted'));

      // Selecting another top-level event narrows/refreshes without grid walks.
      eventTreeView.activeSelection = Timeline.TimelineSelection.selectionFromEvent(thirdEvent);
      await RenderCoordinator.done();
      selectedNode = eventTreeView.dataGrid.selectedNode;
      assert.instanceOf(selectedNode, Timeline.TimelineTreeView.GridNode);
      assert.strictEqual(selectedNode.profileNode.event, thirdEvent);
      sinon.assert.notCalled(gridNodeForEventSpy);
      eventTreeView.detach();
    });

    it('does not treat view function as delegate when constructed with (undefined, view)', async function() {
      const view = createViewFunctionStub(Timeline.EventsTimelineTreeView.EventsTimelineTreeView);
      const eventTreeView = new Timeline.EventsTimelineTreeView.EventsTimelineTreeView(undefined, view);
      await view.nextInput;
      assert.doesNotThrow(() => eventTreeView.onHover(null));
    });

    it('preserves event details sidebar and filter toolbar state when hidden and re-shown', async function() {
      const parsedTrace = syncLikeTimingsParsedTrace;
      const eventTreeView = new Timeline.EventsTimelineTreeView.EventsTimelineTreeView(undefined, mockViewDelegate);
      const consoleTimings = [...parsedTrace.data.UserTimings.consoleTimings];
      const startTime = Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.min);
      const endTime = Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.max);

      renderWidgetInVbox(eventTreeView, {flexAuto: true});
      const container = eventTreeView.element.parentElement;
      assert.exists(container);
      eventTreeView.setRange(startTime, endTime);
      eventTreeView.model = {selectedEvents: consoleTimings, parsedTrace, entityMapper: null};
      await UI.Widget.Widget.allUpdatesComplete;
      await RenderCoordinator.done();

      const durationSelect = eventTreeView.contentElement.querySelector<HTMLSelectElement>('select');
      assert.isNotNull(durationSelect);
      durationSelect.value = '1';
      durationSelect.dispatchEvent(new Event('change'));

      const loadingCheckbox =
          Array
              .from(
                  eventTreeView.contentElement.querySelectorAll<UI.UIUtils.CheckboxLabel>('devtools-checkbox'),
                  )
              .find(cb => cb.textContent?.trim() === 'Loading');
      assert.exists(loadingCheckbox);
      loadingCheckbox.checked = false;
      loadingCheckbox.dispatchEvent(new Event('change'));

      const selectedRow = eventTreeView.dataGrid.rootNode().children[1];
      assert.exists(selectedRow);
      selectedRow.select();
      await UI.Widget.Widget.allUpdatesComplete;
      await RenderCoordinator.done();

      const initialSidebar = eventTreeView.contentElement.querySelector('[slot="sidebar"]');
      assert.exists(initialSidebar);
      assert.isNotNull(initialSidebar.querySelector('.timeline-details-view-block'));

      eventTreeView.detach();
      await UI.Widget.Widget.allUpdatesComplete;

      eventTreeView.show(container);
      await UI.Widget.Widget.allUpdatesComplete;
      await RenderCoordinator.done();

      const reshownSidebar = eventTreeView.contentElement.querySelector('[slot="sidebar"]');
      assert.exists(reshownSidebar);
      const reshownDurationSelect = eventTreeView.contentElement.querySelector<HTMLSelectElement>('select');
      assert.isNotNull(reshownDurationSelect);
      const reshownLoadingCheckbox =
          Array
              .from(
                  eventTreeView.contentElement.querySelectorAll<UI.UIUtils.CheckboxLabel>('devtools-checkbox'),
                  )
              .find(cb => cb.textContent?.trim() === 'Loading');
      assert.exists(reshownLoadingCheckbox);

      assert.deepEqual(
          {
            hasDetails: Boolean(reshownSidebar.querySelector('.timeline-details-view-block')),
            durationValue: reshownDurationSelect.value,
            loadingChecked: reshownLoadingCheckbox.checked,
          },
          {
            hasDetails: true,
            durationValue: '1',
            loadingChecked: false,
          },
      );

      eventTreeView.detach();
    });
  });

  describe('BottomUpTimelineTreeView', function() {
    it('Creates a bottom up tree from nestable events', async function() {
      const parsedTrace = syncLikeTimingsParsedTrace;
      const mapper = new Trace.EntityMapper.EntityMapper(parsedTrace);
      const bottomUpTreeView = new Timeline.TimelineTreeView.BottomUpTimelineTreeView();
      const consoleTimings = [...parsedTrace.data.UserTimings.consoleTimings];
      const startTime = Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.min);
      const endTime = Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.max);

      renderWidgetInVbox(bottomUpTreeView, {flexAuto: true});
      bottomUpTreeView.setRange(startTime, endTime);
      bottomUpTreeView.model = {selectedEvents: consoleTimings, parsedTrace, entityMapper: mapper};

      await UI.Widget.Widget.allUpdatesComplete;
      await RenderCoordinator.done();
      // Ensure the datagrid or row does not have focus. If a row is focused,
      // Chromium can match :focus-visible (if previous tests in the runner
      // dispatched keyboard events), rendering a focus ring outline and
      // focused selection colors.
      (document.activeElement as HTMLElement | null)?.blur();
      await assertScreenshot('timeline/bottom_up_tree_view.png');

      const tree = bottomUpTreeView.buildTree();
      const topNodesIterator = tree.children().values();
      const firstNode = topNodesIterator.next().value as Trace.Extras.TraceTree.Node;
      assert.strictEqual(firstNode.event?.name, 'second console time');

      const secondNode = topNodesIterator.next().value as Trace.Extras.TraceTree.Node;
      assert.strictEqual(secondNode.event?.name, 'first console time');

      const thirdNode = topNodesIterator.next().value as Trace.Extras.TraceTree.Node;
      assert.strictEqual(thirdNode.event?.name, 'third console time');

      const childNode = firstNode.children().values().next().value as Trace.Extras.TraceTree.Node;
      assert.strictEqual(childNode.event?.name, 'first console time');
    });

    it('Limits the number of rows when maxRows is set', async function() {
      const parsedTrace = syncLikeTimingsParsedTrace;
      const mapper = new Trace.EntityMapper.EntityMapper(parsedTrace);
      const bottomUpTreeView = new Timeline.TimelineTreeView.BottomUpTimelineTreeView();
      const consoleTimings = [...parsedTrace.data.UserTimings.consoleTimings];
      const startTime = Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.min);
      const endTime = Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.max);

      renderWidgetInVbox(bottomUpTreeView, {flexAuto: true});
      bottomUpTreeView.setRange(startTime, endTime);
      bottomUpTreeView.maxRows = 2;
      bottomUpTreeView.model = {selectedEvents: consoleTimings, parsedTrace, entityMapper: mapper};

      await RenderCoordinator.done();

      assert.lengthOf(bottomUpTreeView.dataGrid.rootNode().children, 2);
    });

    it('only listens to the group-by setting while shown and refreshes when re-shown', function() {
      const parsedTrace = syncLikeTimingsParsedTrace;
      const bottomUpTreeView = new Timeline.TimelineTreeView.BottomUpTimelineTreeView();
      const consoleTimings = [...parsedTrace.data.UserTimings.consoleTimings];
      const startTime = Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.min);
      const endTime = Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.max);
      const groupBySetting = Common.Settings.Settings.instance().createSetting(
          'timeline-tree-group-by', Timeline.TimelineTreeView.AggregatedTimelineTreeView.GroupBy.None);
      groupBySetting.set(Timeline.TimelineTreeView.AggregatedTimelineTreeView.GroupBy.None);

      renderElementIntoDOM(bottomUpTreeView);
      bottomUpTreeView.setRange(startTime, endTime);
      bottomUpTreeView.model = {selectedEvents: consoleTimings, parsedTrace, entityMapper: null};

      bottomUpTreeView.detach();
      const refreshTree = sinon.spy(bottomUpTreeView, 'refreshTree');
      groupBySetting.set(Timeline.TimelineTreeView.AggregatedTimelineTreeView.GroupBy.Category);
      sinon.assert.notCalled(refreshTree);

      renderElementIntoDOM(bottomUpTreeView);
      sinon.assert.calledOnce(refreshTree);
      bottomUpTreeView.detach();
      groupBySetting.set(Timeline.TimelineTreeView.AggregatedTimelineTreeView.GroupBy.None);
    });
  });

  describe('CallTreeTimelineTreeView', function() {
    it('Creates a call tree from nestable events', async function() {
      const parsedTrace = syncLikeTimingsParsedTrace;
      const callTreeView = new Timeline.TimelineTreeView.CallTreeTimelineTreeView();
      const consoleTimings = [...parsedTrace.data.UserTimings.consoleTimings];
      const startTime = Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.min);
      const endTime = Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.max);

      renderWidgetInVbox(callTreeView, {flexAuto: true});
      callTreeView.setRange(startTime, endTime);
      callTreeView.model = {selectedEvents: consoleTimings, parsedTrace, entityMapper: null};

      await UI.Widget.Widget.allUpdatesComplete;
      await RenderCoordinator.done();
      await assertScreenshot('timeline/call_tree_view.png');

      const tree = callTreeView.buildTree();
      const topNodesIterator = tree.children().values();
      const firstNode = topNodesIterator.next().value as Trace.Extras.TraceTree.Node;
      assert.strictEqual(firstNode.event?.name, 'first console time');

      const secondNode = topNodesIterator.next().value as Trace.Extras.TraceTree.Node;
      assert.strictEqual(secondNode.event?.name, 'third console time');

      const childNode = firstNode.children().values().next().value as Trace.Extras.TraceTree.Node;
      assert.strictEqual(childNode.event?.name, 'second console time');
    });

    it('preserves expanded node state when wasShown is called', async function() {
      const parsedTrace = syncLikeTimingsParsedTrace;
      const callTreeView = new Timeline.TimelineTreeView.CallTreeTimelineTreeView();
      const consoleTimings = [...parsedTrace.data.UserTimings.consoleTimings];
      const startTime = Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.min);
      const endTime = Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.max);

      renderWidgetInVbox(callTreeView, {flexAuto: true});
      callTreeView.setRange(startTime, endTime);
      callTreeView.model = {selectedEvents: consoleTimings, parsedTrace, entityMapper: null};

      await RenderCoordinator.done();

      const rootNode = callTreeView.dataGrid.rootNode();
      assert.isAbove(rootNode.children.length, 0);
      const firstChild = rootNode.children[0];
      firstChild.expand();
      assert.isTrue(firstChild.expanded);

      callTreeView.wasShown();
      assert.strictEqual(callTreeView.dataGrid.rootNode().children[0], firstChild);
      assert.isTrue(firstChild.expanded);
    });

    it('renders the tree on wasShown when data was configured while detached', async function() {
      const parsedTrace = syncLikeTimingsParsedTrace;
      const callTreeView = new Timeline.TimelineTreeView.CallTreeTimelineTreeView();
      const consoleTimings = [...parsedTrace.data.UserTimings.consoleTimings];
      const startTime = Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.min);
      const endTime = Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.max);

      // Set data while detached from the DOM.
      callTreeView.setRange(startTime, endTime);
      callTreeView.model = {selectedEvents: consoleTimings, parsedTrace, entityMapper: null};

      // Data grid should not have children yet because the widget was detached.
      assert.lengthOf(callTreeView.dataGrid.rootNode().children, 0);

      // Attaching and showing the widget triggers a refresh for dirty state.
      renderWidgetInVbox(callTreeView, {flexAuto: true});
      await RenderCoordinator.done();

      assert.isAbove(callTreeView.dataGrid.rootNode().children.length, 0);
      callTreeView.detach();
    });

    it('removes data grid selection listeners when hidden', async function() {
      const parsedTrace = syncLikeTimingsParsedTrace;
      const callTreeView = new Timeline.TimelineTreeView.CallTreeTimelineTreeView();
      const consoleTimings = [...parsedTrace.data.UserTimings.consoleTimings];
      const startTime = Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.min);
      const endTime = Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.max);

      renderElementIntoDOM(callTreeView);
      callTreeView.setRange(startTime, endTime);
      callTreeView.model = {selectedEvents: consoleTimings, parsedTrace, entityMapper: null};
      await RenderCoordinator.done();

      for (let i = 0; i < 3; ++i) {
        callTreeView.detach();
        renderElementIntoDOM(callTreeView);
      }

      const rowClicked = sinon.spy();
      callTreeView.addEventListener(Timeline.TimelineTreeView.TimelineTreeView.Events.TREE_ROW_CLICKED, rowClicked);
      callTreeView.dataGrid.rootNode().children[0].deselect();
      rowClicked.resetHistory();
      callTreeView.dataGrid.rootNode().children[0].select();
      sinon.assert.calledOnce(rowClicked);

      rowClicked.resetHistory();
      callTreeView.detach();
      callTreeView.dataGrid.rootNode().children[0].deselect();
      callTreeView.dataGrid.rootNode().children[0].select();
      sinon.assert.notCalled(rowClicked);
    });

    it('preserves the timeline-tree-view container class when hidden and re-shown within a single update cycle',
       async function() {
         const callTreeView = new Timeline.TimelineTreeView.CallTreeTimelineTreeView();
         renderWidgetInVbox(callTreeView, {flexAuto: true});
         await UI.Widget.Widget.allUpdatesComplete;
         assert.isTrue(callTreeView.element.classList.contains('timeline-tree-view'));

         callTreeView.hideWidget();
         callTreeView.showWidget();
         await UI.Widget.Widget.allUpdatesComplete;

         assert.isTrue(callTreeView.element.classList.contains('timeline-tree-view'),
                       'expected shown TimelineTreeView to retain timeline-tree-view class');
         callTreeView.detach();
       });

    it('renders the heaviest stack sidebar when a node is selected after showing the placeholder', async function() {
      const parsedTrace = syncLikeTimingsParsedTrace;
      const callTreeView = new Timeline.TimelineTreeView.CallTreeTimelineTreeView();
      const consoleTimings = [...parsedTrace.data.UserTimings.consoleTimings];
      const startTime = Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.min);
      const endTime = Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.max);

      renderWidgetInVbox(callTreeView, {flexAuto: true});
      callTreeView.detailsSidebarVisible = true;
      await UI.Widget.Widget.allUpdatesComplete;
      const sidebar = callTreeView.contentElement.querySelector('[slot="sidebar"]');
      assert.exists(sidebar);
      assert.isNotNull(sidebar.querySelector('.empty-state'));

      callTreeView.model = {selectedEvents: consoleTimings, parsedTrace, entityMapper: null};
      callTreeView.activeSelection = Timeline.TimelineSelection.selectionFromRangeMilliSeconds(startTime, endTime);
      await UI.Widget.Widget.allUpdatesComplete;
      await RenderCoordinator.done();

      assert.isNull(sidebar.querySelector('.empty-state'));
      assert.isNotNull(sidebar.querySelector('devtools-data-grid'));
      assert.isNotNull(sidebar.querySelector('.timeline-stack-view-header'));

      // Filtering out all rows shows the placeholder; clearing the filter restores details.
      callTreeView.textFilter().setRegExp(/non-existent-event-name/);
      callTreeView.refreshTree();
      await UI.Widget.Widget.allUpdatesComplete;
      assert.isNotNull(sidebar.querySelector('.empty-state'));
      assert.isNull(sidebar.querySelector('devtools-data-grid'));

      callTreeView.textFilter().setRegExp(null);
      callTreeView.refreshTree();
      await UI.Widget.Widget.allUpdatesComplete;
      await RenderCoordinator.done();

      assert.isNull(sidebar.querySelector('.empty-state'));
      assert.isNotNull(sidebar.querySelector('devtools-data-grid'));
      assert.isNotNull(sidebar.querySelector('.timeline-stack-view-header'));
      callTreeView.detach();
    });

    it('resolves and highlights top-level and expanded descendant rows for events', async function() {
      const parsedTrace = syncLikeTimingsParsedTrace;
      const callTreeView = new Timeline.TimelineTreeView.CallTreeTimelineTreeView();
      const consoleTimings = [...parsedTrace.data.UserTimings.consoleTimings];
      const startTime = Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.min);
      const endTime = Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.max);

      renderWidgetInVbox(callTreeView, {flexAuto: true});
      callTreeView.setRange(startTime, endTime);
      callTreeView.model = {selectedEvents: consoleTimings, parsedTrace, entityMapper: null};
      await RenderCoordinator.done();

      const firstEvent = consoleTimings.find(event => event.name === 'first console time');
      const secondEvent = consoleTimings.find(event => event.name === 'second console time');
      assert.isOk(firstEvent);
      assert.isOk(secondEvent);

      const firstRow = callTreeView.dataGridElementForEvent(firstEvent);
      assert.isNotNull(firstRow);
      assert.isNull(callTreeView.dataGridElementForEvent(secondEvent));

      callTreeView.highlightEventInTree(firstEvent);
      assert.isTrue(firstRow.classList.contains('highlighted'));

      const firstGridNode = callTreeView.dataGrid.rootNode().children[0];
      assert.strictEqual((firstGridNode as Timeline.TimelineTreeView.GridNode).profileNode.event, firstEvent);
      firstGridNode.expand();

      const secondRow = callTreeView.dataGridElementForEvent(secondEvent);
      assert.isNotNull(secondRow);
      assert.notStrictEqual(secondRow, firstRow);

      callTreeView.highlightEventInTree(secondEvent);
      assert.isFalse(firstRow.classList.contains('highlighted'));
      assert.isTrue(secondRow.classList.contains('highlighted'));

      callTreeView.highlightEventInTree(null);
      assert.isFalse(secondRow.classList.contains('highlighted'));
      callTreeView.detach();
    });

    it('applies timeline tree view styles to rows in the heaviest stack sidebar', async function() {
      const parsedTrace = syncLikeTimingsParsedTrace;
      const callTreeView = new Timeline.TimelineTreeView.CallTreeTimelineTreeView();
      renderWidgetInVbox(callTreeView, {flexAuto: true});
      callTreeView.detailsSidebarVisible = true;
      callTreeView.setRange(Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.min),
                            Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.max));
      callTreeView.model = {
        selectedEvents: [...parsedTrace.data.UserTimings.consoleTimings],
        parsedTrace,
        entityMapper: null,
      };
      await UI.Widget.Widget.allUpdatesComplete;
      await RenderCoordinator.done();

      const sidebar = callTreeView.contentElement.querySelector('[slot="sidebar"]');
      assert.exists(sidebar);
      const dataGrid = sidebar.querySelector('devtools-data-grid');
      assert.exists(dataGrid?.shadowRoot);
      const renderedRoot = dataGrid.shadowRoot;
      const nameContainer = renderedRoot.querySelector('.name-container');
      assert.exists(nameContainer);
      assert.strictEqual(window.getComputedStyle(nameContainer).display, 'flex');
      const backgroundBar = renderedRoot.querySelector('.background-bar');
      assert.exists(backgroundBar);
      assert.strictEqual(window.getComputedStyle(backgroundBar).height, '18px');
      callTreeView.detach();
    });
  });

  describe('event grouping', function() {
    it('groups events by category in the Call Tree view', function() {
      const parsedTrace = syncLikeTimingsParsedTrace;
      const callTreeView = new Timeline.TimelineTreeView.CallTreeTimelineTreeView();
      const consoleTimings = [...parsedTrace.data.UserTimings.consoleTimings];
      const startTime = Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.min);
      const endTime = Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.max);
      callTreeView.setRange(startTime, endTime);
      callTreeView.setGroupBySetting(Timeline.TimelineTreeView.AggregatedTimelineTreeView.GroupBy.Category);
      callTreeView.model = {selectedEvents: consoleTimings, parsedTrace, entityMapper: null};
      const tree = callTreeView.buildTree();
      const treeEntries = tree.children().entries();
      const groupEntry = treeEntries.next();
      const nodeName = groupEntry.value![0];
      const node = groupEntry.value![1];
      assert.strictEqual(nodeName, 'scripting');
      assert.strictEqual(callTreeView.displayInfoForGroupNode(node).color, 'rgb(250 204 21 / 100%)');

      assert.isTrue(node.isGroupNode());
      const children = node.children().values();
      assert.strictEqual(children.next().value!.event.name, 'first console time');
      assert.strictEqual(children.next().value!.event.name, 'third console time');
    });
    it('groups events by category in the Bottom up Tree view', function() {
      const parsedTrace = syncLikeTimingsParsedTrace;
      const callTreeView = new Timeline.TimelineTreeView.BottomUpTimelineTreeView();
      const consoleTimings = [...parsedTrace.data.UserTimings.consoleTimings];
      const startTime = Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.min);
      const endTime = Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.max);
      callTreeView.setRange(startTime, endTime);
      callTreeView.setGroupBySetting(Timeline.TimelineTreeView.AggregatedTimelineTreeView.GroupBy.Category);
      callTreeView.model = {selectedEvents: consoleTimings, parsedTrace, entityMapper: null};
      const tree = callTreeView.buildTree();
      const treeEntries = tree.children().entries();
      const groupEntry = treeEntries.next();
      const nodeName = groupEntry.value![0];
      const node = groupEntry.value![1];
      assert.strictEqual(nodeName, 'scripting');
      assert.strictEqual(callTreeView.displayInfoForGroupNode(node).color, 'rgb(250 204 21 / 100%)');

      assert.isTrue(node.isGroupNode());
      const children = node.children().values();
      assert.strictEqual(children.next().value!.event.name, 'second console time');
      assert.strictEqual(children.next().value!.event.name, 'first console time');
      assert.strictEqual(children.next().value!.event.name, 'third console time');
    });

    it('can group entries by domain', function() {
      const parsedTrace = webDevWithCommitParsedTrace;
      const callTreeView = new Timeline.TimelineTreeView.BottomUpTimelineTreeView();
      const startTime = Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.min);
      const endTime = Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.max);

      callTreeView.setRange(startTime, endTime);
      callTreeView.setGroupBySetting(Timeline.TimelineTreeView.AggregatedTimelineTreeView.GroupBy.Domain);
      callTreeView.model = {selectedEvents: allThreadEntriesInTrace(parsedTrace), parsedTrace, entityMapper: null};

      const tree = callTreeView.buildTree();
      const topLevelGroupNodes = Array.from(tree.children().entries());

      assert.deepEqual(topLevelGroupNodes.map(node => node[0]), [
        '',
        'web.dev',
        'extensions::',
        'chrome-extension://noondiphcddnnabmjcihcjfbhfklnnep',
        'imgix.net',
        'googletagmanager.com',
        'google-analytics.com',
        'web.app',
      ]);
    });

    it('can group entries by third parties', function() {
      const parsedTrace = webDevWithCommitParsedTrace;
      const mapper = new Trace.EntityMapper.EntityMapper(parsedTrace);
      const callTreeView = new Timeline.TimelineTreeView.BottomUpTimelineTreeView();
      const startTime = Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.min);
      const endTime = Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.max);

      callTreeView.setRange(startTime, endTime);
      callTreeView.setGroupBySetting(Timeline.TimelineTreeView.AggregatedTimelineTreeView.GroupBy.ThirdParties);
      callTreeView.model = {selectedEvents: allThreadEntriesInTrace(parsedTrace), parsedTrace, entityMapper: mapper};

      const tree = callTreeView.buildTree();
      const topLevelGroupNodes = Array.from(tree.children().entries());

      assert.deepEqual(topLevelGroupNodes.map(node => node[0]), [
        '',
        'web.dev',
        'extensions::',
        'chrome-extension://noondiphcddnnabmjcihcjfbhfklnnep',
        'imgix',
        'Google Tag Manager',
        'Google Analytics',
        // This is not 'shared-storage-demo-web.app' because the entity is based on the site, the full domain.
        'web.app',
      ]);
    });

    it('can group entries by frame', function() {
      const parsedTrace = webDevWithCommitParsedTrace;
      const callTreeView = new Timeline.TimelineTreeView.BottomUpTimelineTreeView();
      const startTime = Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.min);
      const endTime = Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.max);

      callTreeView.setRange(startTime, endTime);
      callTreeView.setGroupBySetting(Timeline.TimelineTreeView.AggregatedTimelineTreeView.GroupBy.Frame);
      callTreeView.model = {selectedEvents: allThreadEntriesInTrace(parsedTrace), parsedTrace, entityMapper: null};

      const tree = callTreeView.buildTree();
      const topLevelGroupNodes = Array.from(tree.children().entries());

      assert.deepEqual(topLevelGroupNodes.map(node => node[0]), [
        '25D2F12F1818C70B5BD4325CC9ACD8FF',
        '1094B71EC09B8BD3DD48B77D091D6024',
        '75599398D66E8FE7AAD92D418D92FCE1',
      ]);
    });

    it('can group entries by URL', function() {
      const parsedTrace = webDevWithCommitParsedTrace;
      const callTreeView = new Timeline.TimelineTreeView.BottomUpTimelineTreeView();
      const startTime = Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.min);
      const endTime = Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.max);

      callTreeView.setRange(startTime, endTime);
      callTreeView.setGroupBySetting(Timeline.TimelineTreeView.AggregatedTimelineTreeView.GroupBy.URL);
      callTreeView.model = {selectedEvents: allThreadEntriesInTrace(parsedTrace), parsedTrace, entityMapper: null};

      const tree = callTreeView.buildTree();
      const topLevelGroupNodes = Array.from(tree.children().entries());

      assert.deepEqual(topLevelGroupNodes.map(node => node[0]), [
        '',
        'https://web.dev/',
        'extensions::SafeBuiltins',
        'chrome-extension://noondiphcddnnabmjcihcjfbhfklnnep/content_script_compiled.js',
        'https://web.dev/css/next.css?v=013a61aa',
        'https://web.dev/fonts/material-icons/regular.woff2',
        'https://web.dev/fonts/google-sans/bold/latin.woff2',
        'https://web.dev/fonts/google-sans/regular/latin.woff2',
        'https://web-dev.imgix.net/image/kheDArv5csY6rvQUJDbWRscckLr1/4i7JstVZvgTFk9dxCe4a.svg',
        'https://web-dev.imgix.net/image/jxu1OdD7LKOGIDU7jURMpSH2lyK2/zrBPJq27O4Hs8haszVnK.svg',
        'https://web-dev.imgix.net/image/jL3OLOhcWUQDnR4XjewLBx4e3PC3/3164So5aDk7vKTkhx9Vm.png?auto=format&w=1140',
        'https://web.dev/js/app.js?v=fedf5fbe',
        'https://web.dev/js/home.js?v=73b0d143',
        'https://web.dev/js/index-7e29abb6.js',
        'https://web.dev/js/index-578d2db7.js',
        'https://web.dev/js/actions-f0eb5c8e.js',
        'https://web.dev/js/index-f45448ab.js',
        'https://www.googletagmanager.com/gtm.js?id=GTM-MZWCJPP',
        'https://www.google-analytics.com/analytics.js',
        'https://www.googletagmanager.com/gtag/js?id=G-18JR3Q8PJ8&l=dataLayer&cx=c',
        'https://www.google-analytics.com/j/collect?v=1&_v=j101&a=68725886&t=event&ni=1&_s=1&dl=https%3A%2F%2Fweb.dev%2F&ul=en-gb&de=UTF-8&dt=web.dev&sd=24-bit&sr=3360x1890&vp=1665x846&je=0&ec=Web%20Vitals&ea=FCP&el=v3-1696581005645-6472407333688&ev=129&_u=QACAAEABAAAAACAAIg~&jid=&gjid=&cid=1874137241.1685438100&tid=UA-126406676-2&_gid=656288571.1696581004&_slc=1&gtm=45He3a40n81MZWCJPP&cd5=15&cd6=navigate&cd7=light&cd8=dom-content-loaded&cd9=8&z=54974500',
        'https://shared-storage-demo-content-producer.web.app/paa/scripts/private-aggregation-test.js',
        'https://shared-storage-demo-content-producer.web.app/paa/scripts/private-aggregation-test.html',
        'https://web.dev/manifest.webmanifest',
        'https://web-dev.imgix.net/image/kheDArv5csY6rvQUJDbWRscckLr1/j1MZvXQ8fY232Q1z5El0.png?auto=format&w=1140',
        'https://web-dev.imgix.net/image/vS06HQ1YTsbMKSFTIPl2iogUQP73/rDnxcd4Rfi3IshxgycTI.jpg?auto=format&w=740',
        'https://web-dev.imgix.net/image/kheDArv5csY6rvQUJDbWRscckLr1/ozivqeizYMb6e6KTwiob.jpg?auto=format&w=1140',
        'https://www.google-analytics.com/collect?v=1&_v=j101&a=68725886&t=event&ni=1&_s=1&dl=https%3A%2F%2Fweb.dev%2F&ul=en-gb&de=UTF-8&dt=web.dev&sd=24-bit&sr=3360x1890&vp=1665x846&je=0&ec=Web%20Vitals&ea=TTFB&el=v3-1696581005645-5774353252376&ev=8&_u=SACAAEABAAAAACAAIg~&jid=&gjid=&cid=1874137241.1685438100&tid=UA-126406676-2&_gid=656288571.1696581004&gtm=45He3a40n81MZWCJPP&cd5=15&cd6=navigate&cd7=light&cd9=8&z=1711200070',
        'https://www.google-analytics.com/collect?v=1&_v=j101&a=68725886&t=pageview&_s=1&dl=https%3A%2F%2Fweb.dev%2F&ul=en-gb&de=UTF-8&dt=web.dev&sd=24-bit&sr=3360x1890&vp=1665x846&je=0&_u=SACAAEABAAAAACAAIg~&jid=&gjid=&cid=1874137241.1685438100&tid=UA-126406676-2&_gid=656288571.1696581004&gtm=45He3a40n81MZWCJPP&cd5=15&cd6=navigate&cd7=light&cd9=8&z=2091175453',
        'https://web-dev.imgix.net/image/SZHNhsfjU9RbCestTGZU6N7JEWs1/VwL892KEz6bakZMlq10D.png?auto=format&w=740',
        'https://web.dev/images/android-chrome-192x192.png',
        'https://web.dev/images/favicon.ico',
        'https://region1.google-analytics.com/g/collect?v=2&tid=G-18JR3Q8PJ8&gtm=45je3a40&_p=68725886&cid=1874137241.1685438100&ul=en-gb&sr=3360x1890&uaa=arm&uab=64&uafvl=Not_A%2520Brand%3B8.0.0.0%7CChromium%3B120.0.6049.0%7CGoogle%2520Chrome%3B120.0.6049.0&uamb=0&uam=&uap=macOS&uapv=13.6.0&uaw=0&are=1&dl=https%3A%2F%2Fweb.dev%2F&dp=&sid=1696581003&sct=2&seg=1&dt=web.dev&_s=1',
      ]);
    });
  });

  describe('setRange and setter deduplication', function() {
    it('invokes refreshTree and buildTree once when range changes, and does not invoke when range is identical',
       function() {
         const parsedTrace = syncLikeTimingsParsedTrace;
         const bottomUpTreeView = new Timeline.TimelineTreeView.BottomUpTimelineTreeView();
         renderWidgetInVbox(bottomUpTreeView, {flexAuto: true});
         const startTime1 = Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.min);
         const endTime1 = Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.max);
         const startTime2 = Trace.Types.Timing.Milli(startTime1 + 10);
         const endTime2 = Trace.Types.Timing.Milli(endTime1 - 10);
         const consoleTimings = [...parsedTrace.data.UserTimings.consoleTimings];
         bottomUpTreeView.setRange(startTime1, endTime1);
         bottomUpTreeView.model = {selectedEvents: consoleTimings, parsedTrace, entityMapper: null};

         const refreshSpy = sinon.spy(bottomUpTreeView, 'refreshTree');
         const buildSpy = sinon.spy(bottomUpTreeView, 'buildTree');

         // Change both startTime and endTime in a single setRange call.
         bottomUpTreeView.setRange(startTime2, endTime2);
         sinon.assert.callCount(refreshSpy, 1);
         sinon.assert.callCount(buildSpy, 1);

         // Re-invoking setRange with the same bounds must be a no-op.
         bottomUpTreeView.setRange(startTime2, endTime2);
         sinon.assert.callCount(refreshSpy, 1);
         sinon.assert.callCount(buildSpy, 1);
       });

    it('does not invoke refreshTree when model or setters are updated with unchanged references', function() {
      const parsedTrace = syncLikeTimingsParsedTrace;
      const bottomUpTreeView = new Timeline.TimelineTreeView.BottomUpTimelineTreeView();
      renderWidgetInVbox(bottomUpTreeView, {flexAuto: true});
      const startTime = Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.min);
      const endTime = Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.max);
      const consoleTimings = [...parsedTrace.data.UserTimings.consoleTimings];
      const mapper = new Trace.EntityMapper.EntityMapper(parsedTrace);

      bottomUpTreeView.setRange(startTime, endTime);
      bottomUpTreeView.model = {selectedEvents: consoleTimings, parsedTrace, entityMapper: mapper};

      const refreshSpy = sinon.spy(bottomUpTreeView, 'refreshTree');

      // Setting model with a new object literal containing the same references must not refresh.
      bottomUpTreeView.model = {selectedEvents: consoleTimings, parsedTrace, entityMapper: mapper};
      sinon.assert.callCount(refreshSpy, 0);

      // Setting selectedEvents to the same reference must not refresh.
      bottomUpTreeView.selectedEvents = consoleTimings;
      sinon.assert.callCount(refreshSpy, 0);

      // Setting parsedTrace to the same reference must not refresh.
      bottomUpTreeView.parsedTrace = parsedTrace;
      sinon.assert.callCount(refreshSpy, 0);
    });

    it('does not build tree with undefined bounds when model is set before activeSelection is set', function() {
      const parsedTrace = syncLikeTimingsParsedTrace;
      const bottomUpTreeView = new Timeline.TimelineTreeView.BottomUpTimelineTreeView();
      renderWidgetInVbox(bottomUpTreeView, {flexAuto: true});

      const buildSpy = sinon.spy(bottomUpTreeView, 'buildTree');
      const consoleTimings = [...parsedTrace.data.UserTimings.consoleTimings];
      bottomUpTreeView.model = {selectedEvents: consoleTimings, parsedTrace, entityMapper: null};

      // Since bounds are undefined, buildTree should not have been called.
      sinon.assert.callCount(buildSpy, 0);

      // Setting activeSelection now configures the range and builds the tree once.
      const sel: Timeline.TimelineSelection.TimeRangeSelection = {
        bounds: syncLikeTimingsParsedTrace.data.Meta.traceBounds,
      };
      bottomUpTreeView.activeSelection = sel;
      sinon.assert.callCount(buildSpy, 1);

      // Loading a new trace resets the previous trace's bounds and waits for the new trace's selection.
      const nextTrace = userTimingsParsedTrace;
      const nextEvents = [...nextTrace.data.UserTimings.performanceMeasures];
      bottomUpTreeView.model = {selectedEvents: nextEvents, parsedTrace: nextTrace, entityMapper: null};
      sinon.assert.callCount(buildSpy, 1);

      bottomUpTreeView.activeSelection = {bounds: nextTrace.data.Meta.traceBounds};
      sinon.assert.callCount(buildSpy, 2);
    });

    it('defers refreshTree when attached to an unmounted parent and refreshes once shown', function() {
      const parsedTrace = syncLikeTimingsParsedTrace;
      const bottomUpTreeView = new Timeline.TimelineTreeView.BottomUpTimelineTreeView();
      const parentBox = new UI.Widget.VBox();
      bottomUpTreeView.show(parentBox.element);

      assert.isNotNull(bottomUpTreeView.element.parentElement);
      assert.isFalse(bottomUpTreeView.isShowing());

      const buildSpy = sinon.spy(bottomUpTreeView, 'buildTree');
      const startTime = Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.min);
      const endTime = Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.max);
      const consoleTimings = [...parsedTrace.data.UserTimings.consoleTimings];

      bottomUpTreeView.setRange(startTime, endTime);
      bottomUpTreeView.model = {selectedEvents: consoleTimings, parsedTrace, entityMapper: null};

      // Since the tree view is not showing, buildTree should not have been called.
      sinon.assert.callCount(buildSpy, 0);

      const refreshSpy = sinon.spy(bottomUpTreeView, 'refreshTree');
      renderElementIntoDOM(parentBox);
      assert.isTrue(bottomUpTreeView.isShowing());
      sinon.assert.callCount(refreshSpy, 1);
      sinon.assert.callCount(buildSpy, 1);
    });

    it('does not leak an immediately adjacent event into the tree when selection ends at non-terminating microsecond bounds',
       () => {
         // 8002 µs has a non-terminating binary expansion when divided by 1000:
         // (8002 / 1000) * 1000 === 8002.000000000001 in float arithmetic.
         // An activeSelection ending at 8002 µs must not round-trip through milliseconds
         // and cause an adjacent event starting at 8002 µs to be included with a tiny epsilon duration.
         const parsedTrace = syncLikeTimingsParsedTrace;
         const bottomUpTreeView = new Timeline.TimelineTreeView.BottomUpTimelineTreeView();
         renderWidgetInVbox(bottomUpTreeView, {flexAuto: true});

         const eventInWindow = makeCompleteEvent('InsideEvent', 0, 8_002);
         const eventAdjacent = makeCompleteEvent('AdjacentEvent', 8_002, 5_000);
         bottomUpTreeView.model = {
           selectedEvents: [eventInWindow, eventAdjacent],
           parsedTrace,
           entityMapper: null,
         };

         const sel: Timeline.TimelineSelection.TimeRangeSelection = {
           bounds: {
             min: Trace.Types.Timing.Micro(0),
             max: Trace.Types.Timing.Micro(8_002),
             range: Trace.Types.Timing.Micro(8_002),
           },
         };
         bottomUpTreeView.activeSelection = sel;

         const tree = bottomUpTreeView.buildTree();
         const nodeNames = Array.from(tree.children().values()).map(node => node.event?.name);
         assert.include(nodeNames, 'InsideEvent');
         assert.notInclude(nodeNames, 'AdjacentEvent');
         bottomUpTreeView.detach();
       });
  });

  describe('nameCellViewInput', function() {
    it('builds presentation data for an event node', function() {
      const parsedTrace = syncLikeTimingsParsedTrace;
      const callTreeView = new Timeline.TimelineTreeView.CallTreeTimelineTreeView();
      callTreeView.setGroupBySetting(Timeline.TimelineTreeView.AggregatedTimelineTreeView.GroupBy.None);
      callTreeView.setRange(Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.min),
                            Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.max));
      callTreeView.model = {
        selectedEvents: [...parsedTrace.data.UserTimings.consoleTimings],
        parsedTrace,
        entityMapper: null,
      };
      const tree = callTreeView.buildTree();
      const firstNode = tree.children().values().next().value;
      assert.exists(firstNode);

      const input = Timeline.TimelineTreeView.nameCellViewInput(callTreeView, firstNode, 'activity');
      assert.strictEqual(input.columnId, 'activity');
      assert.strictEqual(input.name, 'first console time');
      assert.isString(input.iconColor);
      assert.strictEqual(input.iconLabel, 'Scripting');
      assert.strictEqual(input.topCallFrameLink?.event, firstNode.event);
    });

    it('builds badges for first-party and extension group nodes in the 3P tree', function() {
      try {
        const parsedTrace = syncLikeTimingsParsedTrace;
        const callTreeView = new Timeline.TimelineTreeView.CallTreeTimelineTreeView();
        callTreeView.setGroupBySetting(Timeline.TimelineTreeView.AggregatedTimelineTreeView.GroupBy.Category);
        callTreeView.setRange(Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.min),
                              Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.max));
        callTreeView.model = {
          selectedEvents: [...parsedTrace.data.UserTimings.consoleTimings],
          parsedTrace,
          entityMapper: null,
        };
        const groupNode = callTreeView.buildTree().children().values().next().value;
        assert.exists(groupNode);
        assert.isTrue(groupNode.isGroupNode());

        const thirdPartyTree = new Timeline.ThirdPartyTreeView.ThirdPartyTreeViewWidget();
        sinon.stub(thirdPartyTree, 'displayInfoForGroupNode').returns({name: 'example.com', color: 'gray'});
        const firstPartyStub = sinon.stub(thirdPartyTree, 'nodeIsFirstParty').returns(true);
        sinon.stub(thirdPartyTree, 'nodeIsExtension').returns(true);

        const firstPartyInput = Timeline.TimelineTreeView.nameCellViewInput(thirdPartyTree, groupNode, 'site');
        assert.strictEqual(firstPartyInput.badge, '1st party');

        firstPartyStub.returns(false);
        const extensionInput = Timeline.TimelineTreeView.nameCellViewInput(thirdPartyTree, groupNode, 'site');
        assert.strictEqual(extensionInput.badge, 'Extension');
      } finally {
        Common.Settings.Settings.instance()
            .createSetting('timeline-tree-group-by', Timeline.TimelineTreeView.AggregatedTimelineTreeView.GroupBy.None)
            .set(Timeline.TimelineTreeView.AggregatedTimelineTreeView.GroupBy.None);
      }
    });
  });

  describe('valueCellViewInput', function() {
    it('computes microsecond-to-millisecond formatting, percentages, and bar width', function() {
      const parsedTrace = syncLikeTimingsParsedTrace;
      const callTreeView = new Timeline.TimelineTreeView.CallTreeTimelineTreeView();
      callTreeView.setGroupBySetting(Timeline.TimelineTreeView.AggregatedTimelineTreeView.GroupBy.None);
      callTreeView.setRange(Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.min),
                            Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.max));
      callTreeView.model = {
        selectedEvents: [...parsedTrace.data.UserTimings.consoleTimings],
        parsedTrace,
        entityMapper: null,
      };
      const firstNode = callTreeView.buildTree().children().values().next().value;
      assert.exists(firstNode);
      const scale = {
        grandTotalTime: firstNode.totalTime * 2,
        maxSelfTime: firstNode.selfTime,
        maxTotalTime: firstNode.totalTime,
      };
      const totalInput =
          Timeline.TimelineTreeView.valueCellViewInput(callTreeView, firstNode, 'total', scale, () => {});
      assert.exists(totalInput);
      assert.strictEqual(totalInput.barWidth, '100.0%');
      assert.include(totalInput.percent ?? '', '50.0');
    });
  });

  describe('grid row view', function() {
    function renderCell(input: Timeline.TimelineTreeView.CellViewInput,
                        output?: Timeline.TimelineTreeView.GridRowViewOutput): HTMLElement {
      const target = document.createElement('tr');
      renderElementIntoDOM(target);
      Timeline.TimelineTreeView.GRID_ROW_VIEW({cells: [input]}, output, target);
      const cell = target.querySelector('td:not(.corner)');
      assert.instanceOf(cell, HTMLElement);
      return cell;
    }

    it('renders a name cell and populates output.appendContextMenuItems', function() {
      const link = document.createElement('span');
      link.classList.add('test-link');
      sinon.stub(Timeline.TimelineUIUtils.TimelineUIUtils, 'linkifyTopCallFrame').returns(link);
      const output: Timeline.TimelineTreeView.GridRowViewOutput = {};
      const target = renderCell({
        columnId: 'activity',
        kind: Timeline.TimelineTreeView.CellKind.NAME,
        name: 'Function call',
        iconColor: 'rgb(255, 0, 0)',
        iconLabel: 'Scripting',
        topCallFrameLink: {
          event: makeCompleteEvent('FunctionCall', 0, 100),
          target: null,
          linkifier: sinon.createStubInstance(Components.Linkifier.Linkifier),
          isFreshOrEnhanced: false,
        },
      },
                                output);
      assert.strictEqual(target.querySelector('.activity-name')?.textContent, 'Function call');
      const icon = target.querySelector<HTMLElement>('.activity-icon-container > .activity-icon');
      assert.exists(icon);
      assert.strictEqual(icon.style.backgroundColor, 'rgb(255, 0, 0)');
      assert.strictEqual(icon.getAttribute('aria-label'), 'Scripting');
      assert.strictEqual(target.querySelector('.activity-link > .test-link'), link);
      assert.isFunction(output.appendContextMenuItems);
      const contextMenu = new UI.ContextMenu.ContextMenu(new MouseEvent('contextmenu'));
      const appendApplicableItemsSpy = sinon.spy(contextMenu, 'appendApplicableItems');
      output.appendContextMenuItems!(contextMenu);
      sinon.assert.calledOnceWithExactly(appendApplicableItemsSpy, link);
      assert.notExists(target.querySelector('.entity-badge'));
    });

    it('renders a badge in a name cell', function() {
      const target = renderCell({
        columnId: 'site',
        kind: Timeline.TimelineTreeView.CellKind.NAME,
        name: 'web.dev',
        badge: '1st party',
      });
      const badge = target.querySelector('.entity-badge');
      assert.strictEqual(badge?.textContent, '1st party');
      assert.strictEqual(badge?.getAttribute('aria-label'), '1st party');
      assert.notExists(target.querySelector('.activity-link'));
    });

    it('renders a value cell with a percentage and a background bar', function() {
      const target = renderCell({
        columnId: 'self',
        kind: Timeline.TimelineTreeView.CellKind.VALUE,
        text: '1.2 ms',
        title: '1.2345 ms',
        percent: '50.0 %',
        barWidth: '42.0%',
      });
      assert.isTrue(target.classList.contains('numeric-column'));
      assert.isTrue(target.classList.contains('self-column'));
      assert.strictEqual(target.getAttribute('title'), '1.2345 ms');
      const text = target.querySelector('.background-bar-text');
      assert.exists(text);
      assert.strictEqual(text.querySelector('span:not(.percent-column)')?.textContent, '1.2 ms');
      assert.strictEqual(text.querySelector('.percent-column')?.textContent, '50.0 %');
      const bar = target.querySelector<HTMLElement>('.background-bar-container > .background-bar');
      assert.strictEqual(bar?.style.width, '42%');
      assert.notExists(target.querySelector('devtools-button'));
    });

    it('renders a value cell without a background bar', function() {
      const target = renderCell({
        columnId: 'transfer-size',
        kind: Timeline.TimelineTreeView.CellKind.VALUE,
        text: '2 kB',
        title: '2 kB',
      });
      assert.notExists(target.querySelector('.background-bar-text'));
      assert.notExists(target.querySelector('.background-bar-container'));
      assert.notExists(target.querySelector('.percent-column'));
    });

    it('renders the bottom-up button in a value cell', function() {
      const onBottomUpButtonClick = sinon.spy();
      const target = renderCell({
        columnId: 'self',
        kind: Timeline.TimelineTreeView.CellKind.VALUE,
        text: '1.2 ms',
        title: '1.2 ms',
        onBottomUpButtonClick,
      });
      const button = target.querySelector<Buttons.Button.Button>('devtools-button[accessibleLabel="View bottom-up"]');
      assert.exists(button);
      button.click();
      sinon.assert.calledOnce(onBottomUpButtonClick);
    });
  });

  describe('heaviest stack sidebar', function() {
    it('renders the header and rows of the heaviest stack in a data grid', async function() {
      const parsedTrace = syncLikeTimingsParsedTrace;
      const callTreeView = new Timeline.TimelineTreeView.CallTreeTimelineTreeView();
      renderWidgetInVbox(callTreeView, {flexAuto: true});
      callTreeView.detailsSidebarVisible = true;
      callTreeView.setRange(Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.min),
                            Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.max));
      callTreeView.model = {
        selectedEvents: [...parsedTrace.data.UserTimings.consoleTimings],
        parsedTrace,
        entityMapper: null,
      };
      await UI.Widget.Widget.allUpdatesComplete;
      await RenderCoordinator.done();

      const sidebar = callTreeView.contentElement.querySelector('[slot="sidebar"]');
      assert.exists(sidebar);
      assert.strictEqual(sidebar.querySelector('.timeline-stack-view-header')?.textContent, 'Heaviest stack');
      const dataGrid = sidebar.querySelector('devtools-data-grid');
      assert.exists(dataGrid);
      const selectedRow = dataGrid.querySelector('tr[selected]');
      assert.strictEqual(selectedRow?.querySelector('.activity-name')?.textContent, 'first console time');
      callTreeView.detach();
    });
  });

  describe('view', function() {
    function makeDataGrid(): DataGrid.DataGrid.DataGridImpl<Timeline.TimelineTreeView.GridNode> {
      // `ViewInput.dataGrid` is still the legacy grid until the view migrates to `<devtools-data-grid>`.
      // eslint-disable-next-line @devtools/no-imperative-data-grid
      return new DataGrid.DataGrid.DataGridImpl({
        displayName: 'Test' as Common.UIString.LocalizedString,
        columns: [{id: 'id', title: 'ID' as Common.UIString.LocalizedString, sortable: false}],
      });
    }

    function makeInput(overrides: Partial<Timeline.TimelineTreeView.ViewInput> = {}):
        Timeline.TimelineTreeView.ViewInput {
      return {
        compactMode: false,
        jslog: 'Pane; context: bottom-up',
        dataGrid: makeDataGrid(),
        matchCase: false,
        regex: true,
        wholeWord: false,
        textFilterValue: '',
        showFilterControls: true,
        toolbarItems: html`<span class="extra-toolbar-item"></span>`,
        showDetailsSidebarToggle: false,
        detailsSidebarVisible: false,
        details: null,
        onMatchCaseToggled: sinon.spy(),
        onRegexToggled: sinon.spy(),
        onWholeWordToggled: sinon.spy(),
        onTextFilterChanged: sinon.spy(),
        onDetailsSidebarToggled: sinon.spy(),
        ...overrides,
      };
    }

    let host: UI.Widget.Widget|undefined;

    afterEach(() => {
      host?.detach();
      host = undefined;
    });

    function renderView(input: Timeline.TimelineTreeView.ViewInput): HTMLElement {
      host = new UI.Widget.Widget();
      renderElementIntoDOM(host);
      Timeline.TimelineTreeView.DEFAULT_VIEW(input, undefined, host.contentElement);
      return host.contentElement;
    }

    it('sets the container class and visual logging on the target', function() {
      const target = renderView(makeInput());
      assert.isTrue(target.classList.contains('timeline-tree-view'));
      assert.strictEqual(target.getAttribute('jslog'), 'Pane; context: bottom-up');
    });

    it('renders the filter toggles, text filter, and additional toolbar items', function() {
      const target = renderView(makeInput({textFilterValue: 'bar'}));
      const toolbar = target.querySelector('devtools-toolbar');
      assert.exists(toolbar);
      const toggles = [...toolbar.querySelectorAll<Buttons.Button.Button>('devtools-button.toolbar-button')];
      assert.deepEqual(toggles.map(toggle => toggle.accessibleLabel),
                       ['Match case', 'Use regular expression', 'Match whole word']);
      assert.deepEqual(toggles.map(toggle => toggle.toggled), [false, true, false]);
      const filterInput = toolbar.querySelector('devtools-toolbar-input');
      assert.exists(filterInput);
      assert.strictEqual(filterInput.value, 'bar');
      assert.exists(toolbar.querySelector('.extra-toolbar-item'));
    });

    it('dispatches filter toggle click callbacks', function() {
      const input = makeInput();
      const target = renderView(input);
      const toggles = [...target.querySelectorAll<Buttons.Button.Button>('devtools-button.toolbar-button')];
      assert.lengthOf(toggles, 3);
      toggles[0].click();
      sinon.assert.calledOnce(input.onMatchCaseToggled as sinon.SinonSpy);
      toggles[1].click();
      sinon.assert.calledOnce(input.onRegexToggled as sinon.SinonSpy);
      toggles[2].click();
      sinon.assert.calledOnce(input.onWholeWordToggled as sinon.SinonSpy);
    });

    it('reports text filter changes', function() {
      const input = makeInput();
      const target = renderView(input);
      const filter = target.querySelector('devtools-toolbar-input');
      assert.exists(filter);
      filter.dispatchEvent(new CustomEvent('change', {detail: 'foo'}));
      sinon.assert.calledOnceWithExactly(input.onTextFilterChanged as sinon.SinonSpy, 'foo');
    });

    it('omits the filter controls when they are disabled', function() {
      const target = renderView(makeInput({showFilterControls: false, toolbarItems: nothing}));
      const toolbar = target.querySelector('devtools-toolbar');
      assert.exists(toolbar);
      assert.strictEqual(toolbar.childElementCount, 0);
    });

    it('renders only the data grid in compact mode', function() {
      const dataGrid = makeDataGrid();
      const target = renderView(makeInput({compactMode: true, dataGrid}));
      assert.notExists(target.querySelector('devtools-toolbar'));
      assert.notExists(target.querySelector('devtools-split-view'));
      assert.isTrue(target.contains(dataGrid.element));
    });

    it('renders the data grid in the main slot of the split view', function() {
      const dataGrid = makeDataGrid();
      const target = renderView(makeInput({dataGrid}));
      const main = target.querySelector('devtools-split-view > [slot="main"]');
      assert.exists(main);
      assert.isTrue(main.contains(dataGrid.element));
    });

    it('renders the group by dropdown and dispatches change callback', function() {
      const groupBy = Timeline.TimelineTreeView.AggregatedTimelineTreeView.GroupBy;
      const onChange = sinon.spy();
      const target = renderView(makeInput({
        groupBy: {
          options: [
            {label: 'No grouping', value: groupBy.None},
            {label: 'Group by category', value: groupBy.Category},
            {label: 'Group by domain', value: groupBy.Domain},
          ],
          selected: groupBy.Category,
          settingName: 'timeline-tree-group-by',
          onChange,
        },
      }));
      const select = target.querySelector('select');
      assert.exists(select);
      assert.strictEqual(select.value, groupBy.Category);
      assert.strictEqual(select.getAttribute('aria-label'), 'Group by');
      assert.strictEqual(select.getAttribute('title'), 'Group by category');

      select.value = groupBy.Domain;
      select.dispatchEvent(new Event('change'));
      sinon.assert.calledOnceWithExactly(onChange, groupBy.Domain);
    });

    it('shows the details sidebar only when it is visible', function() {
      const target = renderView(makeInput());
      assert.strictEqual(target.querySelector('devtools-split-view')?.getAttribute('show'), 'main');
      Timeline.TimelineTreeView.DEFAULT_VIEW(makeInput({detailsSidebarVisible: true}), undefined, target);
      assert.strictEqual(target.querySelector('devtools-split-view')?.getAttribute('show'), 'both');
    });

    it('renders a placeholder when there are no details', function() {
      const target = renderView(makeInput());
      const sidebar = target.querySelector('[slot="sidebar"]');
      assert.exists(sidebar);
      assert.strictEqual(sidebar.querySelector('.empty-state')?.textContent, 'Select item for details');
    });

    it('renders the details of the selected node', function() {
      const target = renderView(makeInput({details: html`<div class="node-details">Details</div>`}));
      const sidebar = target.querySelector('[slot="sidebar"]');
      assert.exists(sidebar);
      assert.notExists(sidebar.querySelector('.empty-state'));
      assert.strictEqual(sidebar.querySelector('.node-details')?.textContent, 'Details');
    });

    it('renders the details sidebar button and dispatches click callback', function() {
      const input = makeInput({showDetailsSidebarToggle: true});
      const target = renderView(input);
      const toggle =
          target.querySelector<Buttons.Button.Button>('devtools-button[accessibleLabel="Show heaviest stack"]');
      assert.exists(toggle);
      assert.exists(target.querySelector('devtools-toolbar .toolbar-spacer'));
      toggle.click();
      sinon.assert.calledOnce(input.onDetailsSidebarToggled as sinon.SinonSpy);
    });

    it('updates the sidebar button label when sidebar is visible', function() {
      const target = renderView(makeInput({showDetailsSidebarToggle: true, detailsSidebarVisible: true}));
      assert.exists(target.querySelector('devtools-button[accessibleLabel="Hide heaviest stack"]'));
    });

    it('does not render the details sidebar toggle by default', function() {
      const target = renderView(makeInput());
      assert.notExists(target.querySelector('devtools-toolbar .toolbar-spacer'));
      assert.notExists(target.querySelector('devtools-button[accessibleLabel="Show heaviest stack"]'));
    });
  });

  describe('presenter', function() {
    function createBottomUpTreeView(): {
      treeView: Timeline.TimelineTreeView.BottomUpTimelineTreeView,
      view: ReturnType<typeof createViewFunctionStub<typeof Timeline.TimelineTreeView.BottomUpTimelineTreeView>>,
    } {
      const view = createViewFunctionStub(Timeline.TimelineTreeView.BottomUpTimelineTreeView);
      const treeView = new Timeline.TimelineTreeView.BottomUpTimelineTreeView(undefined, view);
      return {treeView, view};
    }

    afterEach(() => {
      Common.Settings.Settings.instance()
          .createSetting('timeline-tree-group-by', Timeline.TimelineTreeView.AggregatedTimelineTreeView.GroupBy.None)
          .set(Timeline.TimelineTreeView.AggregatedTimelineTreeView.GroupBy.None);
    });

    it('passes the initial state to the view', async function() {
      const {treeView, view} = createBottomUpTreeView();
      const input = await view.nextInput;
      assert.isFalse(input.compactMode);
      assert.strictEqual(input.jslog, 'Pane; context: bottom-up; track: resize');
      assert.strictEqual(input.dataGrid, treeView.dataGrid);
      assert.isFalse(input.matchCase);
      assert.isFalse(input.regex);
      assert.isFalse(input.wholeWord);
      assert.strictEqual(input.textFilterValue, '');
      assert.isTrue(input.showFilterControls);
      assert.isTrue(input.showDetailsSidebarToggle);
      assert.isFalse(input.detailsSidebarVisible);
      assert.isNull(input.details);
    });

    it('updates the text filter when the filter toggles change', async function() {
      const parsedTrace = syncLikeTimingsParsedTrace;
      const {treeView, view} = createBottomUpTreeView();
      renderElementIntoDOM(treeView);
      treeView.setRange(Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.min),
                        Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.max));
      treeView.model = {
        selectedEvents: [...parsedTrace.data.UserTimings.consoleTimings],
        parsedTrace,
        entityMapper: null,
      };
      let input = await view.nextInput;

      input.onTextFilterChanged('first.console');
      input = await view.nextInput;
      assert.strictEqual(input.textFilterValue, 'first.console');
      assert.strictEqual(treeView.textFilter().regExp()?.flags, 'gi');
      assert.strictEqual(treeView.textFilter().regExp()?.source, 'first\\.console');

      input.onMatchCaseToggled();
      input = await view.nextInput;
      assert.isTrue(input.matchCase);
      assert.strictEqual(treeView.textFilter().regExp()?.flags, 'g');

      input.onRegexToggled();
      input = await view.nextInput;
      assert.isTrue(input.regex);
      assert.strictEqual(treeView.textFilter().regExp()?.source, 'first.console');

      input.onWholeWordToggled();
      input = await view.nextInput;
      assert.isTrue(input.wholeWord);
      assert.strictEqual(treeView.textFilter().regExp()?.source, '\\bfirst.console\\b');

      input.onTextFilterChanged('');
      input = await view.nextInput;
      assert.strictEqual(input.textFilterValue, '');
      assert.isNull(treeView.textFilter().regExp());
      treeView.detach();
    });

    it('shows the heaviest stack of the selected node in the details sidebar', async function() {
      const parsedTrace = syncLikeTimingsParsedTrace;
      const {treeView, view} = createBottomUpTreeView();
      renderElementIntoDOM(treeView);
      treeView.model = {
        selectedEvents: [...parsedTrace.data.UserTimings.consoleTimings],
        parsedTrace,
        entityMapper: null,
      };
      treeView.activeSelection = {bounds: parsedTrace.data.Meta.traceBounds};
      let input = await view.nextInput;
      assert.isNull(input.details);

      input.onDetailsSidebarToggled();
      input = await view.nextInput;
      assert.isTrue(input.detailsSidebarVisible);
      assert.isTrue(treeView.detailsSidebarVisible);
      assert.isNotNull(input.details);

      input.onDetailsSidebarToggled();
      input = await view.nextInput;
      assert.isFalse(input.detailsSidebarVisible);
      treeView.detach();
    });

    it('passes group by options and updates setting on change', async function() {
      const groupBy = Timeline.TimelineTreeView.AggregatedTimelineTreeView.GroupBy;
      const {treeView, view} = createBottomUpTreeView();
      renderElementIntoDOM(treeView);
      treeView.setGroupBySetting(groupBy.Category);
      let input = await view.nextInput;
      assert.exists(input.groupBy);
      assert.strictEqual(input.groupBy.selected, groupBy.Category);
      assert.strictEqual(input.groupBy.settingName, 'timeline-tree-group-by');

      const nextInput = view.nextInput;
      input.groupBy.onChange(groupBy.Domain);
      input = await nextInput;
      assert.strictEqual(
          Common.Settings.Settings.instance().createSetting('timeline-tree-group-by', groupBy.None).get(),
          groupBy.Domain);
      assert.strictEqual(input.groupBy?.selected, groupBy.Domain);
      treeView.detach();
    });

    it('clears dataGrid, linkifier, selection, and details on null model while hidden', async function() {
      const parsedTrace = syncLikeTimingsParsedTrace;
      const {treeView, view} = createBottomUpTreeView();
      renderElementIntoDOM(treeView);
      treeView.model = {
        selectedEvents: [...parsedTrace.data.UserTimings.consoleTimings],
        parsedTrace,
        entityMapper: null,
      };
      treeView.activeSelection = {bounds: parsedTrace.data.Meta.traceBounds};
      treeView.detailsSidebarVisible = true;
      const populatedInput = await view.nextInput;
      assert.isAbove(treeView.dataGrid.rootNode().children.length, 0);
      assert.isNotNull(populatedInput.details);
      assert.isOk(treeView.lastSelectedNode());

      treeView.hideWidget();
      await view.nextInput;
      const resetSpy = sinon.spy(treeView.linkifier, 'reset');
      const buildTreeSpy = sinon.spy(treeView, 'buildTree');

      treeView.model = {parsedTrace: null, selectedEvents: null, entityMapper: null};
      const clearedInput = await view.nextInput;

      assert.isEmpty(treeView.dataGrid.rootNode().children);
      sinon.assert.calledOnce(resetSpy);
      sinon.assert.notCalled(buildTreeSpy);
      assert.isUndefined(treeView.lastSelectedNode());
      assert.isNull(clearedInput.details);
      treeView.detach();
    });

    it('clears root, searchResults, highlighted node, and closed-sidebar details when parsedTrace becomes null',
       async function() {
         const parsedTrace = syncLikeTimingsParsedTrace;
         const consoleTimings = [...parsedTrace.data.UserTimings.consoleTimings];
         const {treeView, view} = createBottomUpTreeView();
         renderElementIntoDOM(treeView);
         treeView.model = {
           selectedEvents: consoleTimings,
           parsedTrace,
           entityMapper: null,
         };
         treeView.activeSelection = {bounds: parsedTrace.data.Meta.traceBounds};
         treeView.detailsSidebarVisible = true;
         const openInput = await view.nextInput;
         assert.isNotNull(openInput.details);

         treeView.detailsSidebarVisible = false;
         const closedInput = await view.nextInput;
         assert.isNotNull(closedInput.details);

         const searchableView = sinon.createStubInstance(UI.SearchableView.SearchableView);
         treeView.setSearchableView(searchableView);
         const searchConfig = new UI.SearchableView.SearchConfig('console', false, false, false);
         treeView.performSearch(searchConfig, false);
         sinon.assert.calledOnce(searchableView.updateSearchMatchesCount);
         assert.isAbove(searchableView.updateSearchMatchesCount.firstCall.args[0], 0);
         searchableView.updateSearchMatchesCount.resetHistory();

         const firstGridNode = treeView.dataGrid.rootNode().children[0];
         assert.instanceOf(firstGridNode, Timeline.TimelineTreeView.GridNode);
         const targetEvent = firstGridNode.profileNode.event;
         assert.exists(targetEvent);
         treeView.highlightEventInTree(targetEvent);
         const setHighlightedSpy = sinon.spy(firstGridNode, 'setHighlighted');
         const selectProfileNodeSpy = sinon.spy(treeView, 'selectProfileNode');

         treeView.parsedTrace = null;
         const clearedInput = await view.nextInput;

         assert.isEmpty(treeView.dataGrid.rootNode().children);
         sinon.assert.calledOnceWithExactly(setHighlightedSpy, false);
         assert.isNull(clearedInput.details);

         treeView.jumpToNextSearchResult();
         sinon.assert.notCalled(selectProfileNodeSpy);

         treeView.performSearch(searchConfig, false);
         sinon.assert.notCalled(searchableView.updateSearchMatchesCount);
         treeView.detach();
       });
  });
});

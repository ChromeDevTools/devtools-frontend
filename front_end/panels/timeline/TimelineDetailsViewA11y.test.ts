// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import * as Trace from '../../models/trace/trace.js';
import {getAxeViolations} from '../../testing/AxeHelpers.js';
import {doubleRaf, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import * as UI from '../../ui/legacy/legacy.js';

import * as Timeline from './timeline.js';

function microsec(x: number): Trace.Types.Timing.Micro {
  return Trace.Types.Timing.Micro(x);
}

const MAIN_THREAD = Trace.Types.Events.ThreadID(1);
const PROCESS_ID = Trace.Types.Events.ProcessID(100);

const TEST_EVENTS: Trace.Types.Events.Event[] = [
  {
    name: 'top level event name',
    ts: microsec(1_000_000),
    dur: microsec(30_000),
    ph: Trace.Types.Events.Phase.COMPLETE,
    tid: MAIN_THREAD,
    pid: PROCESS_ID,
    cat: 'toplevel',
    args: {data: {message: 'AAA'}},
  },
  {
    cat: 'devtools.timeline',
    name: 'TimeStamp',
    ts: microsec(1_005_000),
    dur: microsec(10_000),
    ph: Trace.Types.Events.Phase.COMPLETE,
    tid: MAIN_THREAD,
    pid: PROCESS_ID,
    args: {data: {message: 'BBB'}},
  },
  {
    cat: 'devtools.timeline',
    name: 'TimeStamp',
    ts: microsec(1_018_000),
    dur: microsec(10_000),
    ph: Trace.Types.Events.Phase.COMPLETE,
    tid: MAIN_THREAD,
    pid: PROCESS_ID,
    args: {data: {message: 'CCC'}},
  },
];

describe('TimelineDetailsView accessibility', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();

  async function renderDetailsView(selectedTab: Timeline.TimelineDetailsView.Tab) {
    const model = Trace.TraceModel.Model.createWithAllHandlers(Trace.Types.Configuration.defaults());
    await model.parse(TEST_EVENTS);
    const parsedTrace = model.parsedTrace();
    assert.isNotNull(parsedTrace);

    const mainThreadEvents = [
      ...(parsedTrace.data.Renderer.processes.get(PROCESS_ID)?.threads.get(MAIN_THREAD)?.entries ?? []),
    ];
    assert.lengthOf(mainThreadEvents, TEST_EVENTS.length);

    const startTime = Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.min);
    const endTime = Trace.Helpers.Timing.microToMilli(parsedTrace.data.Meta.traceBounds.max);
    const selection = Timeline.TimelineSelection.selectionFromRangeMilliSeconds(startTime, endTime);
    const entityMapper = new Trace.EntityMapper.EntityMapper(parsedTrace);

    const target = document.createElement('div');
    target.className = 'vbox flex-auto';
    renderElementIntoDOM(target, {includeCommonStyles: true, width: 800, height: 600});

    const input: Timeline.TimelineDetailsView.ViewInput = {
      headerHidden: false,
      selectedTab,
      summary: {
        selectedEvent: null,
        eventToRelatedInsightsMap: null,
        parsedTrace,
        entityMapper,
        target: null,
        linkifier: null,
        filmStrip: null,
        selectedRange: {
          events: mainThreadEvents,
          startTime,
          endTime,
          selection,
        },
      },
      treeViewModel: {
        selectedEvents: mainThreadEvents,
        parsedTrace,
        entityMapper,
      },
      rangeSelections: new Map([
        [Timeline.TimelineDetailsView.Tab.BottomUp, selection],
        [Timeline.TimelineDetailsView.Tab.CallTree, selection],
      ]),
      paintProfiler: null,
      showLayerViewer: false,
      selectorStats: null,
      onTabSelected: () => {},
      onTabClosed: () => {},
      onTreeRowHovered: () => {},
      onTreeRowClicked: () => {},
      onBottomUpButtonClicked: () => {},
      onEventLogEventHovered: () => {},
      onPaintProfilerRequested: () => {},
    };

    Timeline.TimelineDetailsView.DEFAULT_VIEW(input, {}, target);
    await UI.Widget.Widget.allUpdatesComplete;
    await doubleRaf();
    return target;
  }

  it('has no axe violations on the Summary tab', async () => {
    const target = await renderDetailsView(Timeline.TimelineDetailsView.Tab.Details);
    const tabbedPane = target.querySelector('devtools-tabbed-pane')?.getWidget();
    assert.exists(tabbedPane);
    assert.strictEqual(tabbedPane.selectedTabId, Timeline.TimelineDetailsView.Tab.Details);

    const detailsContainer = target.querySelector<HTMLElement>('#details');
    assert.isNotNull(detailsContainer);
    assert.isAbove(detailsContainer.getBoundingClientRect().height, 0);

    const rangeSummaryWidget = detailsContainer.querySelector('devtools-widget');
    const categorySummaryWidget = rangeSummaryWidget?.shadowRoot?.querySelector('devtools-widget.timeline-summary');
    assert.exists(categorySummaryWidget);
    assert.strictEqual(categorySummaryWidget.querySelector<HTMLElement>('.summary-range')?.innerText,
                       'Range: 0\u00a0ms \u2013 30\u00a0ms');
    const categoryRows = [...categorySummaryWidget.querySelectorAll<HTMLElement>('.category-row')];
    assert.isAbove(categoryRows.length, 0);
    const categoryTexts = categoryRows.map(row => row.innerText);
    assert.isTrue(categoryTexts.some(text => text.includes('Scripting') && text.includes('20\u00a0ms')));
    assert.isTrue(categoryTexts.some(text => text.includes('System') && text.includes('10\u00a0ms')));
    assert.isTrue(categoryTexts.some(text => text.includes('Total') && text.includes('30\u00a0ms')));

    const violations = await getAxeViolations(target);
    assert.deepEqual(violations, []);
  });

  it('has no axe violations on the Bottom-up tab', async () => {
    const target = await renderDetailsView(Timeline.TimelineDetailsView.Tab.BottomUp);
    const tabbedPane = target.querySelector('devtools-tabbed-pane')?.getWidget();
    assert.exists(tabbedPane);
    assert.strictEqual(tabbedPane.selectedTabId, Timeline.TimelineDetailsView.Tab.BottomUp);
    assert.instanceOf(tabbedPane.visibleView, Timeline.TimelineTreeView.BottomUpTimelineTreeView);

    const bottomUpElement = target.querySelector<HTMLElement>('#bottom-up');
    assert.isNotNull(bottomUpElement);
    assert.isAbove(bottomUpElement.getBoundingClientRect().height, 0);
    assert.isNotNull(bottomUpElement.querySelector('devtools-toolbar'));

    const rows = [...bottomUpElement.querySelectorAll<HTMLElement>('.data-grid tbody tr.data-grid-data-grid-node')];
    assert.isAbove(rows.length, 0);
    const rowTexts = rows.map(row => row.textContent ?? '');
    assert.isTrue(rowTexts.some(text => text.includes('top level event name')));
    assert.isTrue(rowTexts.some(text => text.includes('Timestamp')));

    const violations = await getAxeViolations(target);
    assert.deepEqual(violations, []);
  });

  it('has no axe violations on the Call tree tab', async () => {
    const target = await renderDetailsView(Timeline.TimelineDetailsView.Tab.CallTree);
    const tabbedPane = target.querySelector('devtools-tabbed-pane')?.getWidget();
    assert.exists(tabbedPane);
    assert.strictEqual(tabbedPane.selectedTabId, Timeline.TimelineDetailsView.Tab.CallTree);
    assert.instanceOf(tabbedPane.visibleView, Timeline.TimelineTreeView.CallTreeTimelineTreeView);

    const callTreeElement = target.querySelector<HTMLElement>('#call-tree');
    assert.isNotNull(callTreeElement);
    assert.isAbove(callTreeElement.getBoundingClientRect().height, 0);
    assert.isNotNull(callTreeElement.querySelector('devtools-toolbar'));

    const rows = [...callTreeElement.querySelectorAll<HTMLElement>('.data-grid tbody tr.data-grid-data-grid-node')];
    assert.isAbove(rows.length, 0);
    const rowTexts = rows.map(row => row.textContent ?? '');
    assert.isTrue(rowTexts.some(text => text.includes('top level event name') && text.includes('30.0')));

    const violations = await getAxeViolations(target);
    assert.deepEqual(violations, []);
  });
});

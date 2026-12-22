// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import * as Trace from '../../../models/trace/trace.js';
import {
  assertScreenshot,
  getElementWithinComponent,
  renderElementIntoDOM,
} from '../../../testing/DOMHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../../testing/LocaleHelpers.js';
import {TraceLoader} from '../../../testing/TraceLoader.js';
import * as UI from '../../../ui/legacy/legacy.js';
import * as Lit from '../../../ui/lit/lit.js';
import * as Timeline from '../timeline.js';

import * as TimelineComponents from './components.js';

const {html} = Lit;

describe('TimelineRangeSummaryView', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  describe('statsForTimeRange', () => {
    it('correctly aggregates up stats', async () => {
      const mainThread = Trace.Types.Events.ThreadID(1);
      const pid = Trace.Types.Events.ProcessID(100);
      function microsec(x: number): Trace.Types.Timing.Micro {
        return Trace.Types.Timing.Micro(x);
      }

      const events: Trace.Types.Events.Event[] = [
        {
          cat: 'disabled-by-default-devtools.timeline',
          name: 'TracingStartedInBrowser',
          ph: Trace.Types.Events.Phase.INSTANT,
          pid,
          tid: mainThread,
          ts: microsec(100),
          args: {
            data: {
              frames: [
                {frame: 'frame1', url: 'frameurl', name: 'frame-name'},
              ],
            },
          },
        } as Trace.Types.Events.TracingStartedInBrowser,
        {
          cat: 'disabled-by-default-devtools.timeline',
          name: 'SetLayerTreeId',
          ph: Trace.Types.Events.Phase.INSTANT,
          pid,
          tid: mainThread,
          ts: microsec(101),
          args: {data: {frame: 'frame1', layerTreeId: 17}},
        } as Trace.Types.Events.SetLayerTreeId,
        {
          cat: 'toplevel',
          name: 'Program',
          ph: Trace.Types.Events.Phase.COMPLETE,
          ts: microsec(100000),
          dur: microsec(3000),
          tid: mainThread,
          pid,
          args: {},
        },
        {
          cat: 'disabled-by-default-devtools.timeline',
          name: 'FunctionCall',
          ph: Trace.Types.Events.Phase.COMPLETE,
          ts: microsec(100500),
          dur: microsec(1500),
          tid: mainThread,
          pid,
          args: {},
        },
        {
          cat: 'disabled-by-default-devtools.timeline',
          name: 'Layout',
          ph: Trace.Types.Events.Phase.COMPLETE,
          ts: microsec(101000),
          dur: microsec(1000),
          tid: mainThread,
          pid,
          args: {
            beginData: {
              frame: 'FAKE_FRAME_ID',
              dirtyObjects: 0,
              partialLayout: false,
              totalObjects: 1,
            },
            endData: {layoutRoots: []},
          },
        } as Trace.Types.Events.Layout,

        {
          cat: 'toplevel',
          name: 'Program',
          ph: Trace.Types.Events.Phase.COMPLETE,
          ts: microsec(104000),
          dur: microsec(4000),
          tid: mainThread,
          pid,
          args: {},
        },
        {
          cat: 'disabled-by-default-devtools.timeline',
          name: 'FunctionCall',
          ph: Trace.Types.Events.Phase.COMPLETE,
          ts: microsec(104000),
          dur: microsec(1000),
          tid: mainThread,
          pid,
          args: {},
        },
        {
          cat: 'disabled-by-default-devtools.timeline',
          name: 'CommitLoad',
          ph: Trace.Types.Events.Phase.COMPLETE,
          ts: microsec(105000),
          dur: microsec(1000),
          tid: mainThread,
          pid,
          args: {},
        },
        {
          cat: 'disabled-by-default-devtools.timeline',
          name: 'Layout',
          ph: Trace.Types.Events.Phase.COMPLETE,
          ts: microsec(107000),
          dur: microsec(1000),
          tid: mainThread,
          pid,
          args: {
            beginData: {
              frame: 'FAKE_FRAME_ID',
              dirtyObjects: 0,
              partialLayout: false,
              totalObjects: 1,
            },
            endData: {layoutRoots: []},
          },
        } as Trace.Types.Events.Layout,
      ];

      const rangeStats101To103 = TimelineComponents.TimelineRangeSummaryView.statsForTimeRange(
          events,
          Trace.Types.Timing.Milli(101),
          Trace.Types.Timing.Milli(103),
      );
      assert.deepEqual(rangeStats101To103, {
        other: 1,
        rendering: 1,
        scripting: 0,
        idle: 0,
      });
      const rangeStats104To109 = TimelineComponents.TimelineRangeSummaryView.statsForTimeRange(
          events,
          Trace.Types.Timing.Milli(104),
          Trace.Types.Timing.Milli(109),
      );
      assert.deepEqual(rangeStats104To109, {
        other: 2,
        rendering: 1,
        scripting: 1,
        idle: 1,
      });
    });
  });

  async function renderRangeSummary(
      context: Mocha.Context,
      options: {width: number, height: number, isInAIWidget?: boolean},
      ): Promise<TimelineComponents.TimelineRangeSummaryView.TimelineRangeSummaryView> {
    const parsedTrace = await TraceLoader.traceEngine(context, 'lantern/paul/trace.json.gz');
    const entityMapper = new Trace.EntityMapper.EntityMapper(parsedTrace);
    const events = [...entityMapper.mappings().eventsByEntity.values()].flat().sort(function(a, b) {
      return a.ts - b.ts;
    });
    const {min, max} = parsedTrace.data.Meta.traceBounds;

    const view = new TimelineComponents.TimelineRangeSummaryView.TimelineRangeSummaryView();
    view.data = {
      parsedTrace,
      events,
      isInAIWidget: options.isInAIWidget,
      startTime: Trace.Helpers.Timing.microToMilli(min),
      endTime: Trace.Helpers.Timing.microToMilli(max),
      thirdPartyTreeTemplate: html`${UI.Widget.widget(Timeline.ThirdPartyTreeView.ThirdPartyTreeViewWidget, {
        isInAIWidget: Boolean(options.isInAIWidget),
        model: {selectedEvents: events, parsedTrace, entityMapper},
        activeSelection: {bounds: parsedTrace.data.Meta.traceBounds},
      })}`,
    };
    renderElementIntoDOM(view, {includeCommonStyles: true, width: options.width, height: options.height});
    await UI.Widget.Widget.allUpdatesComplete;
    return view;
  }

  it('stacks and left-aligns range summary and third-party table in narrow containers', async function() {
    const view = await renderRangeSummary(this, {width: 420, height: 82});

    const container = getElementWithinComponent(view.element, '.timeline-details-range-summary', HTMLElement);
    const summaryRange = getElementWithinComponent(view.element, '.summary-range', HTMLElement);
    const treeView = getElementWithinComponent(view.element, '.timeline-tree-view', HTMLElement);
    const tableHeader = getElementWithinComponent(view.element, '.timeline-tree-view thead', HTMLElement);
    assert.strictEqual(getComputedStyle(container).display, 'grid');
    assert.strictEqual(getComputedStyle(container).gridTemplateRows, '22px 48px');
    assert.strictEqual(getComputedStyle(treeView).paddingLeft, '16px');
    assert.strictEqual(tableHeader.getBoundingClientRect().left, summaryRange.getBoundingClientRect().left);

    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    await assertScreenshot('timeline/timeline_range_summary_narrow.png');
  });

  it('keeps zero left padding for the stacked third-party table in AI widgets', async function() {
    const view = await renderRangeSummary(this, {width: 420, height: 140, isInAIWidget: true});

    const summaryRange = getElementWithinComponent(view.element, '.summary-range', HTMLElement);
    const treeView = getElementWithinComponent(view.element, '.timeline-tree-view', HTMLElement);
    const tableHeader = getElementWithinComponent(view.element, '.timeline-tree-view thead', HTMLElement);
    assert.strictEqual(getComputedStyle(treeView).paddingLeft, '0px');
    assert.strictEqual(tableHeader.getBoundingClientRect().left, summaryRange.getBoundingClientRect().left);
  });
});

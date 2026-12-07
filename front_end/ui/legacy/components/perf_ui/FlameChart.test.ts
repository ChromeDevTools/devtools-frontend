// Copyright 2023 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, describe, it} from 'mocha';
import sinon from 'sinon';

import type * as Common from '../../../../core/common/common.js';
import * as Host from '../../../../core/host/host.js';
import type * as Platform from '../../../../core/platform/platform.js';
import * as Trace from '../../../../models/trace/trace.js';
import * as Extensions from '../../../../panels/timeline/extensions/extensions.js';
import {findMenuItemWithLabel} from '../../../../testing/ContextMenuHelpers.js';
import {assertScreenshot, raf, renderElementIntoDOM, setColorScheme} from '../../../../testing/DOMHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../../../testing/LocaleHelpers.js';
import {
  allThreadEntriesInTrace,
  FakeFlameChartProvider,
  MockFlameChartDelegate,
  renderFlameChartIntoDOM,
  renderFlameChartWithFakeProvider,
  renderWidgetInVbox,
} from '../../../../testing/TraceHelpers.js';
import {TraceLoader} from '../../../../testing/TraceLoader.js';
import * as VisualLogging from '../../../../ui/visual_logging/visual_logging.js';
import * as UI from '../../legacy.js';
import * as ThemeSupport from '../../theme_support/theme_support.js';

import * as PerfUI from './perf_ui.js';

describe('FlameChart', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  afterEach(() => {
    setColorScheme('light');
    ThemeSupport.ThemeSupport.clearThemeCache();
  });

  it('sorts decorations, putting candy striping before warning triangles', async () => {
    const decorations: PerfUI.FlameChart.FlameChartDecoration[] = [
      {type: PerfUI.FlameChart.FlameChartDecorationType.WARNING_TRIANGLE},
      {type: PerfUI.FlameChart.FlameChartDecorationType.CANDY, startAtTime: Trace.Types.Timing.Micro(10)},
    ];
    PerfUI.FlameChart.sortDecorationsForRenderingOrder(decorations);
    assert.deepEqual(decorations, [
      {type: PerfUI.FlameChart.FlameChartDecorationType.CANDY, startAtTime: Trace.Types.Timing.Micro(10)},
      {type: PerfUI.FlameChart.FlameChartDecorationType.WARNING_TRIANGLE},
    ]);
  });

  let chartInstance: PerfUI.FlameChart.FlameChart|null = null;

  afterEach(() => {
    if (chartInstance) {
      chartInstance.detach();
    }
  });

  function renderChart(chart: PerfUI.FlameChart.FlameChart): void {
    const container = document.createElement('div');
    renderElementIntoDOM(container);
    chart.markAsRoot();
    chart.show(container);
    chart.update();
  }

  const defaultGroupStyle = {
    height: 17,
    padding: 4,
    collapsible: PerfUI.FlameChart.GroupCollapsibleState.NEVER,
    color: 'black',
    backgroundColor: 'grey',
    nestingLevel: 0,
    itemsHeight: 17,
  };

  class FakeProvider extends FakeFlameChartProvider {
    override entryColor(_entryIndex: number): string {
      return 'red';
    }

    override timelineData(): PerfUI.FlameChart.FlameChartTimelineData|null {
      return PerfUI.FlameChart.FlameChartTimelineData.create({
        entryLevels: [1, 1, 1],
        entryStartTimes: [5, 60, 80],
        entryTotalTimes: [50, 10, 10],
        groups: [{
          name: 'Test Group' as Platform.UIString.LocalizedString,
          startLevel: 1,
          style: defaultGroupStyle,
        }],
      });
    }
  }
  it('adds JSLog context to the canvas element', async () => {
    const provider = new FakeProvider();
    const delegate = new MockFlameChartDelegate();
    chartInstance = new PerfUI.FlameChart.FlameChart(provider, delegate, {canvasVELogContext: 'testing-flamechart'});
    renderChart(chartInstance);
    const expected =
        VisualLogging.canvas('testing-flamechart').track({click: true, drag: true, hover: true}).toString();
    const canvas = chartInstance.contentElement.querySelector('canvas');
    assert.strictEqual(canvas?.getAttribute('jslog'), expected);
    assert.strictEqual(canvas?.getAttribute('jslog'), 'Canvas; context: testing-flamechart; track: click, drag, hover');
  });

  it('does not add JSLog attribute to the canvas element when canvasVELogContext is omitted', () => {
    const provider = new FakeProvider();
    const delegate = new MockFlameChartDelegate();
    chartInstance = new PerfUI.FlameChart.FlameChart(provider, delegate);
    renderChart(chartInstance);
    const canvas = chartInstance.contentElement.querySelector('canvas');
    assert.isNull(canvas?.getAttribute('jslog'));
  });

  it('notifies the delegate when the window has changed', async () => {
    const provider = new FakeProvider();
    const delegate = new MockFlameChartDelegate();
    const windowChangedSpy = sinon.spy(delegate, 'windowChanged');
    chartInstance = new PerfUI.FlameChart.FlameChart(provider, delegate);
    renderChart(chartInstance);
    chartInstance.windowChanged(0, 5, false);
    sinon.assert.calledWith(windowChangedSpy, 0, 5, false);
  });

  it('notifies the delegate when the range selection has changed', async () => {
    const provider = new FakeProvider();
    const delegate = new MockFlameChartDelegate();
    const updateRangeSpy = sinon.spy(delegate, 'updateRangeSelection');
    chartInstance = new PerfUI.FlameChart.FlameChart(provider, delegate);
    renderChart(chartInstance);
    chartInstance.updateRangeSelection(0, 5);
    sinon.assert.calledWith(updateRangeSpy, 0, 5);
  });

  it('updates canvas CSS dimensions when zoom changes devicePixelRatio inversely to offset size', () => {
    const provider = new FakeProvider();
    const delegate = new MockFlameChartDelegate();
    chartInstance = new PerfUI.FlameChart.FlameChart(provider, delegate);

    let mockOffsetWidth = 100;
    let mockOffsetHeight = 100;
    const vScrollElement = chartInstance.contentElement.querySelector<HTMLElement>('.chart-viewport-v-scroll');
    assert.isNotNull(vScrollElement);
    const viewportElement = vScrollElement.parentElement;
    assert.instanceOf(viewportElement, HTMLElement);

    sinon.stub(viewportElement, 'offsetWidth').get(() => mockOffsetWidth);
    sinon.stub(viewportElement, 'offsetHeight').get(() => mockOffsetHeight);
    sinon.stub(vScrollElement, 'offsetLeft').get(() => mockOffsetWidth);

    let mockDpr = 1;
    sinon.stub(window, 'devicePixelRatio').get(() => mockDpr);

    chartInstance.update();

    const canvas = chartInstance.contentElement.querySelector('canvas');
    assert.strictEqual(canvas?.style.width, '100px');
    assert.strictEqual(canvas?.style.height, '100px');
    assert.strictEqual(canvas?.width, 100);
    assert.strictEqual(canvas?.height, 100);

    // Simulate 200% zoom: DPR doubles, offset dimensions halve, backing store remains 100x100.
    mockDpr = 2;
    mockOffsetWidth = 50;
    mockOffsetHeight = 50;

    chartInstance.onResize();
    chartInstance.update();

    assert.strictEqual(canvas?.style.width, '50px');
    assert.strictEqual(canvas?.style.height, '50px');
    assert.strictEqual(canvas?.width, 100);
    assert.strictEqual(canvas?.height, 100);
  });

  describe('setSelectedEntry', () => {
    class SetSelectedEntryTestProvider extends FakeFlameChartProvider {
      override entryColor(_entryIndex: number): string {
        return 'red';
      }

      override timelineData(): PerfUI.FlameChart.FlameChartTimelineData|null {
        return PerfUI.FlameChart.FlameChartTimelineData.create({
          entryLevels: [1, 1, 1, 1],
          entryStartTimes: [5, 60, 80, 300],
          entryTotalTimes: [50, 10, 10, 500],
          groups: [{
            name: 'Test Group' as Platform.UIString.LocalizedString,
            startLevel: 1,
            style: defaultGroupStyle,
          }],
        });
      }
    }

    it('does not change the time window if the selected entry is already revealed', async () => {
      const provider = new SetSelectedEntryTestProvider();
      const delegate = new MockFlameChartDelegate();
      const windowChangedSpy = sinon.spy(delegate, 'windowChanged');
      chartInstance = new PerfUI.FlameChart.FlameChart(provider, delegate);
      // Make the window wide so lots is visible
      chartInstance.setSize(800, 400);
      chartInstance.setWindowTimes(0, 100);
      renderChart(chartInstance);
      // Pick the first event which is only 50ms long and therefore should be in view already.
      chartInstance.setSelectedEntry(0);
      sinon.assert.callCount(windowChangedSpy, 0);
    });

    it('will change the window time to reveal the selected entry when the entry is off the right of the screen',
       async () => {
         const provider = new SetSelectedEntryTestProvider();
         const delegate = new MockFlameChartDelegate();
         const windowChangedSpy = sinon.spy(delegate, 'windowChanged');
         chartInstance = new PerfUI.FlameChart.FlameChart(provider, delegate);
         // Make the width narrow so that not everything fits
         chartInstance.setSize(100, 400);
         // Ensure the event we want to select is out of the viewport by selecting the first 100ms.
         chartInstance.setWindowTimes(0, 100);
         renderChart(chartInstance);
         chartInstance.setSelectedEntry(3);
         sinon.assert.calledOnceWithExactly(windowChangedSpy, 300, 400, true);
       });

    it('will change the window time to reveal the selected entry when the entry is off the left of the screen',
       async () => {
         const provider = new SetSelectedEntryTestProvider();
         const delegate = new MockFlameChartDelegate();
         const windowChangedSpy = sinon.spy(delegate, 'windowChanged');
         chartInstance = new PerfUI.FlameChart.FlameChart(provider, delegate);
         // Make the width narrow so that not everything fits
         chartInstance.setSize(100, 400);
         // Ensure the event we want to select is out of the viewport by selecting the last 200ms
         chartInstance.setWindowTimes(250, 600);
         renderChart(chartInstance);
         chartInstance.setSelectedEntry(0);
         sinon.assert.calledOnceWithExactly(windowChangedSpy, 5, 355, true);
       });
  });

  describe('highlightEntry', () => {
    it('updates the chart to highlight the entry and dispatches an event', async () => {
      const provider = new FakeProvider();
      const delegate = new MockFlameChartDelegate();
      chartInstance = new PerfUI.FlameChart.FlameChart(provider, delegate);
      renderChart(chartInstance);

      const highlightedEventListener = sinon.stub();
      chartInstance.addEventListener(PerfUI.FlameChart.Events.ENTRY_HOVERED, highlightedEventListener);

      // Nothing highlighted, so the highlightElement should be hidden.
      assert.isTrue(chartInstance.highlightElement.classList.contains('hidden'));

      const entryIndexToHighlight = 2;
      chartInstance.highlightEntry(entryIndexToHighlight);

      // Ensure that the highlighted div is positioned. We cannot assert exact
      // pixels due to differences in screen sizes and resolution across
      // machines, but we can ensure that they have all been set.
      assert.exists(chartInstance.highlightElement.style.height);
      assert.exists(chartInstance.highlightElement.style.top);
      assert.exists(chartInstance.highlightElement.style.left);
      assert.exists(chartInstance.highlightElement.style.width);
      // And that it is not hidden.
      assert.isFalse(chartInstance.highlightElement.classList.contains('hidden'));

      // Ensure that the event listener was called with the right index
      sinon.assert.callCount(highlightedEventListener, 1);
      const event = highlightedEventListener.args[0][0] as Common.EventTarget.EventTargetEvent<number>;
      assert.strictEqual(event.data, entryIndexToHighlight);
    });

    it('does nothing if the entry is already highlighted', async () => {
      const provider = new FakeProvider();
      const delegate = new MockFlameChartDelegate();
      chartInstance = new PerfUI.FlameChart.FlameChart(provider, delegate);
      renderChart(chartInstance);

      const highlightedEventListener = sinon.stub();
      chartInstance.addEventListener(PerfUI.FlameChart.Events.ENTRY_HOVERED, highlightedEventListener);
      chartInstance.highlightEntry(2);
      chartInstance.highlightEntry(2);
      // Ensure that there is only one event listener called, despite the
      // highlightEntry method being called twice, because it was called with
      // the same ID.
      sinon.assert.callCount(highlightedEventListener, 1);
    });

    it('does nothing if the DataProvider entryColor() method returns a falsey value', async () => {
      class EmptyColorProvider extends FakeProvider {
        override entryColor(): string {
          return '';
        }
      }
      const provider = new EmptyColorProvider();
      const delegate = new MockFlameChartDelegate();
      chartInstance = new PerfUI.FlameChart.FlameChart(provider, delegate);
      renderChart(chartInstance);

      const highlightedEventListener = sinon.stub();
      chartInstance.addEventListener(PerfUI.FlameChart.Events.ENTRY_HOVERED, highlightedEventListener);
      chartInstance.highlightEntry(2);
      // No calls because entryColor returned a false value.
      sinon.assert.callCount(highlightedEventListener, 0);
    });

    it('dispatches the highlight event with an ID of -1 when the highlight is hidden', async () => {
      const provider = new FakeProvider();
      const delegate = new MockFlameChartDelegate();
      chartInstance = new PerfUI.FlameChart.FlameChart(provider, delegate);
      renderChart(chartInstance);

      const highlightedEventListener = sinon.stub();
      chartInstance.addEventListener(PerfUI.FlameChart.Events.ENTRY_HOVERED, highlightedEventListener);
      chartInstance.highlightEntry(2);
      chartInstance.hideHighlight();
      // Ensure the argument to the last event listener call was -1
      const event = highlightedEventListener.args[1][0] as Common.EventTarget.EventTargetEvent<number>;
      assert.strictEqual(event.data, -1);
    });
  });

  describe('applying track configuration', () => {
    it('applies existing track configuration', async () => {
      class TrackConfigurationProvider extends FakeFlameChartProvider {
        static data = PerfUI.FlameChart.FlameChartTimelineData.create({
          entryLevels: [0, 1, 2],
          entryStartTimes: [5, 60, 80],
          entryTotalTimes: [50, 10, 10],
          groups:
              [
                {
                  name: 'Group0' as Platform.UIString.LocalizedString,
                  startLevel: 0,
                  style: defaultGroupStyle,
                  hidden: false,
                },
                {
                  name: 'Group1' as Platform.UIString.LocalizedString,
                  startLevel: 1,
                  style: defaultGroupStyle,
                  hidden: true,
                },
                {
                  name: 'Group2' as Platform.UIString.LocalizedString,
                  startLevel: 2,
                  style: defaultGroupStyle,
                  hidden: true,
                },
              ],
        });

        override timelineData(): PerfUI.FlameChart.FlameChartTimelineData|null {
          return TrackConfigurationProvider.data;
        }
      }

      const persistedConfig: PerfUI.FlameChart.PersistedGroupConfig[] = [
        {expanded: true, hidden: true, originalIndex: 0, visualIndex: 0, trackName: 'Group0'},
        {expanded: true, hidden: true, originalIndex: 1, visualIndex: 1, trackName: 'Group1'},
        {expanded: true, hidden: true, originalIndex: 2, visualIndex: 2, trackName: 'Group2'},
      ];
      const provider = new TrackConfigurationProvider();
      const delegate = new MockFlameChartDelegate();
      chartInstance = new PerfUI.FlameChart.FlameChart(provider, delegate);
      chartInstance.setPersistedConfig(persistedConfig);
      renderChart(chartInstance);
      const data = chartInstance.timelineData();
      assert.isOk(data);
      // It should have applied the persisted config from above and each group
      // is now hidden and expanded.
      assert.isTrue(data.groups.every(g => g.expanded && g.hidden));
    });

    it('does not apply configuration if the group name does not match', async () => {
      class TrackConfigurationProvider extends FakeFlameChartProvider {
        static data = PerfUI.FlameChart.FlameChartTimelineData.create({
          entryLevels: [0, 1, 2],
          entryStartTimes: [5, 60, 80],
          entryTotalTimes: [50, 10, 10],
          groups:
              [
                {
                  name: 'Group0' as Platform.UIString.LocalizedString,
                  startLevel: 0,
                  style: defaultGroupStyle,
                  hidden: false,
                },
                {
                  name: 'Group1' as Platform.UIString.LocalizedString,
                  startLevel: 1,
                  style: defaultGroupStyle,
                  hidden: true,
                },
                {
                  name: 'Group2' as Platform.UIString.LocalizedString,
                  startLevel: 2,
                  style: defaultGroupStyle,
                  hidden: true,
                },
              ],
        });

        override timelineData(): PerfUI.FlameChart.FlameChartTimelineData|null {
          return TrackConfigurationProvider.data;
        }
      }

      const persistedConfig: PerfUI.FlameChart.PersistedGroupConfig[] = [
        {expanded: true, hidden: true, originalIndex: 0, visualIndex: 0, trackName: 'WRONG NON-MATCHING GROUP NAME'},
        {expanded: true, hidden: true, originalIndex: 1, visualIndex: 1, trackName: 'Group1'},
        {expanded: true, hidden: true, originalIndex: 2, visualIndex: 2, trackName: 'Group2'},
      ];
      const provider = new TrackConfigurationProvider();
      const delegate = new MockFlameChartDelegate();
      chartInstance = new PerfUI.FlameChart.FlameChart(provider, delegate);
      chartInstance.setPersistedConfig(persistedConfig);
      renderChart(chartInstance);
      const data = chartInstance.timelineData();
      assert.isOk(data);
      assert.isFalse(data.groups[0].hidden);  // Because the name does not match.
      assert.isTrue(data.groups[1].hidden);
      assert.isTrue(data.groups[2].hidden);
    });
  });

  describe('showAllGroups', () => {
    it('updates each group to be expanded', async () => {
      class ShowAllGroupsTestProvider extends FakeFlameChartProvider {
        static data = PerfUI.FlameChart.FlameChartTimelineData.create({
          entryLevels: [0, 1, 2],
          entryStartTimes: [5, 60, 80],
          entryTotalTimes: [50, 10, 10],
          groups:
              [
                {
                  name: 'Test Group 0' as Platform.UIString.LocalizedString,
                  startLevel: 0,
                  style: defaultGroupStyle,
                  hidden: true,
                },
                {
                  name: 'Test Group 1' as Platform.UIString.LocalizedString,
                  startLevel: 1,
                  style: defaultGroupStyle,
                  hidden: true,
                },
                {
                  name: 'Test Group 2' as Platform.UIString.LocalizedString,
                  startLevel: 2,
                  style: defaultGroupStyle,
                  hidden: true,
                },
              ],
        });

        override timelineData(): PerfUI.FlameChart.FlameChartTimelineData|null {
          return ShowAllGroupsTestProvider.data;
        }
      }
      const provider = new ShowAllGroupsTestProvider();
      const delegate = new MockFlameChartDelegate();
      chartInstance = new PerfUI.FlameChart.FlameChart(provider, delegate);
      renderChart(chartInstance);
      const data = chartInstance.timelineData();
      assert.isOk(data);
      assert.isTrue(data.groups.every(g => g.hidden === true));
      chartInstance.showAllGroups();
      assert.isTrue(data.groups.every(g => g.hidden === false));
    });
  });

  describe('updateLevelPositions', () => {
    class UpdateLevelPositionsTestProvider extends FakeFlameChartProvider {
      static data = PerfUI.FlameChart.FlameChartTimelineData.create({
        entryLevels: [0, 1, 2],
        entryStartTimes: [5, 60, 80],
        entryTotalTimes: [50, 10, 10],
        groups:
            [
              {
                name: 'Test Group 0' as Platform.UIString.LocalizedString,
                startLevel: 0,
                style: defaultGroupStyle,
              },
              {
                name: 'Test Group 1' as Platform.UIString.LocalizedString,
                startLevel: 1,
                style: defaultGroupStyle,
              },
              {
                name: 'Test Group 2' as Platform.UIString.LocalizedString,
                startLevel: 2,
                style: {
                  ...defaultGroupStyle,
                  collapsible: PerfUI.FlameChart.GroupCollapsibleState.ALWAYS,
                  nestingLevel: 1,
                },
              },
            ],
      });

      override timelineData(): PerfUI.FlameChart.FlameChartTimelineData|null {
        return UpdateLevelPositionsTestProvider.data;
      }
    }

    it('Calculate the level position correctly', () => {
      const provider = new UpdateLevelPositionsTestProvider();
      const delegate = new MockFlameChartDelegate();
      chartInstance = new PerfUI.FlameChart.FlameChart(provider, delegate);
      renderChart(chartInstance);

      // For Group 0, it is expanded (not collapsible),
      // so its offset is 17(RulerHeight + 2)
      assert.strictEqual(chartInstance.groupIndexToOffsetForTest(0), 17);
      // For Level 0, it is in Test Group 1, and the group is expanded (not collapsible),
      // so its offset is 17(Group offset) + 17(group header height) = 34
      assert.isTrue(chartInstance.levelIsVisible(0));
      assert.strictEqual(chartInstance.levelToOffset(0), 34);
      // For Group 1, its offset is
      // 34(level 0 offset) + 17(level 0 height) + 4(style.padding) = 55
      assert.strictEqual(chartInstance.groupIndexToOffsetForTest(1), 55);
      // For Level 1, it is in Group 1, and the group is expanded by default,
      // so its offset is 55(Group offset) + 17(group header height) = 72
      assert.isTrue(chartInstance.levelIsVisible(1));
      assert.strictEqual(chartInstance.levelToOffset(1), 72);
      // For Group 2, it is nested in Group 1, so its offset is
      // 72(level 1 offset) + 17(level 1 is visible) + 0(no style.padding because nested) = 89
      assert.strictEqual(chartInstance.groupIndexToOffsetForTest(2), 89);
      // For Level 2, it is in Group 2, and the group is not expanded by default (collapsible),
      // so its offset is 89(Group offset) + 17(group header) = 106
      assert.isFalse(chartInstance.levelIsVisible(2));
      assert.strictEqual(chartInstance.levelToOffset(2), 106);
      // For Group 3 and Level 3, they are "fake" group and level, and are used to show then end of the flame chart.
      // Since Level 2 is invisible (collapsed), so this one has same offset as Level 2.
      assert.strictEqual(chartInstance.groupIndexToOffsetForTest(3), 106);
      assert.strictEqual(chartInstance.levelToOffset(3), 106);
    });

    it('Calculate the level position correctly after hide and unhide a group without nested group', () => {
      const provider = new UpdateLevelPositionsTestProvider();
      const delegate = new MockFlameChartDelegate();
      chartInstance = new PerfUI.FlameChart.FlameChart(provider, delegate);
      renderChart(chartInstance);

      chartInstance.hideGroup(/* groupIndex= */ 0);
      // For Group 0, it is hidden, so its offset is 17(RulerHeight + 2)
      assert.strictEqual(chartInstance.groupIndexToOffsetForTest(0), 17);
      // For Level 0, it is in Test Group 1, and the group is hidden,
      // so its offset is same as group offset
      assert.isFalse(chartInstance.levelIsVisible(0));
      assert.strictEqual(chartInstance.levelToOffset(0), 17);
      // For Group 1, its offset is
      // 17(level 0 offset) + 0(level 0 is hidden) + 4(style.padding) = 21
      assert.strictEqual(chartInstance.groupIndexToOffsetForTest(1), 21);
      // For Level 1, it is in Group 1, and the group is expanded by default,
      // so its offset is 21(Group offset) + 17(group header height) = 38
      assert.isTrue(chartInstance.levelIsVisible(1));
      assert.strictEqual(chartInstance.levelToOffset(1), 38);
      // For Group 2, it is nested in Group 1, so its offset is
      // 38(level 1 offset) + 17(level 1 is visible) + 0(no style.padding because nested) = 55
      assert.strictEqual(chartInstance.groupIndexToOffsetForTest(2), 55);
      // For Level 2, it is in Group 2, and the group is not expanded by default (collapsible),
      // so its offset is 55(Group offset) + 17(group header) = 72
      assert.isTrue(chartInstance.levelIsVisible(1));
      assert.strictEqual(chartInstance.levelToOffset(2), 72);
      // For Group 3 and Level 3, they are "fake" group and level, and are used to show then end of the flame chart.
      // Since Level 2 is invisible (collapsed), so this one has same offset as Level 2.
      assert.strictEqual(chartInstance.groupIndexToOffsetForTest(3), 72);
      assert.strictEqual(chartInstance.levelToOffset(3), 72);

      // Unhide Group 0, so the offset should be same as default (see test "Calculate the level position correctly").
      chartInstance.showGroup(/* groupIndex= */ 0);
      assert.strictEqual(chartInstance.groupIndexToOffsetForTest(0), 17);
      assert.isTrue(chartInstance.levelIsVisible(0));
      assert.strictEqual(chartInstance.levelToOffset(0), 34);
      assert.strictEqual(chartInstance.groupIndexToOffsetForTest(1), 55);
      assert.isTrue(chartInstance.levelIsVisible(1));
      assert.strictEqual(chartInstance.levelToOffset(1), 72);
      assert.strictEqual(chartInstance.groupIndexToOffsetForTest(2), 89);
      assert.isFalse(chartInstance.levelIsVisible(2));
      assert.strictEqual(chartInstance.levelToOffset(2), 106);
      assert.strictEqual(chartInstance.groupIndexToOffsetForTest(3), 106);
      assert.strictEqual(chartInstance.levelToOffset(3), 106);
    });

    describe('hide/unhide nested group', () => {
      class UpdateLevelPositionsWithNestedGroupTestProvider extends FakeFlameChartProvider {
        // Define this data statically; otherwise on each call to
        // timelineData() it is recreated and we lose any state such as the
        // group hidden / expanded state. This reproduces what we do in
        // production too; calculating timelineData() is expensive so we want
        // to do it as infrequently as possible.
        static data = PerfUI.FlameChart.FlameChartTimelineData.create({
          entryLevels: [0, 1, 2],
          entryStartTimes: [5, 60, 80],
          entryTotalTimes: [50, 10, 10],
          groups:
              [
                {
                  name: 'Test Group 0' as Platform.UIString.LocalizedString,
                  startLevel: 0,
                  style: defaultGroupStyle,
                },
                {
                  name: 'Test Group 1' as Platform.UIString.LocalizedString,
                  startLevel: 1,
                  style: defaultGroupStyle,
                },
                // Make the nested group always expanded for better testing the nested case
                {
                  name: 'Test Group 2' as Platform.UIString.LocalizedString,
                  startLevel: 2,
                  style: {...defaultGroupStyle, nestingLevel: 1},
                },
              ],
        });
        override timelineData(): PerfUI.FlameChart.FlameChartTimelineData|null {
          return UpdateLevelPositionsWithNestedGroupTestProvider.data;
        }
      }

      it('Calculate the level position correctly after hide and unhide a group with nested group', () => {
        const provider = new UpdateLevelPositionsWithNestedGroupTestProvider();
        const delegate = new MockFlameChartDelegate();
        chartInstance = new PerfUI.FlameChart.FlameChart(provider, delegate);
        renderChart(chartInstance);

        chartInstance.hideGroup(/* groupIndex= */ 1);
        // For Group 0, it is expanded (not collapsible),
        // so its offset is 17(RulerHeight + 2)
        assert.strictEqual(chartInstance.groupIndexToOffsetForTest(0), 17);
        // For Level 0, it is in Test Group 1, and the group is expanded (not collapsible),
        // so its offset is 17(Group offset) + 17(group header height) = 34
        assert.isTrue(chartInstance.levelIsVisible(0));
        assert.strictEqual(chartInstance.levelToOffset(0), 34);
        // For Group 1, it is hidden, so its offset is
        // 34(level 0 offset) + 17(level 0 height) = 51
        assert.strictEqual(chartInstance.groupIndexToOffsetForTest(1), 51);
        // For Level 1, it is in Group 1, and the group is hidden,
        // so its offset is 51(Group offset)
        assert.isFalse(chartInstance.levelIsVisible(1));
        assert.strictEqual(chartInstance.levelToOffset(1), 51);
        // For Group 2, it is nested in Group 1, so it is also hidden, so its offset is
        // 51(level 1 offset) + 0(level 1 is invisible) = 51
        assert.strictEqual(chartInstance.groupIndexToOffsetForTest(2), 51);
        // For Level 2, it is in Group 2, and the group is hidden,
        // so its offset is 51(Group offset)
        assert.isFalse(chartInstance.levelIsVisible(2));
        assert.strictEqual(chartInstance.levelToOffset(2), 51);
        // For Group 3 and Level 3, they are "fake" group and level, and are used to show then end of the flame chart.
        // Since Level 2 is invisible (hidden), so this one has same offset as Level 2.
        assert.strictEqual(chartInstance.groupIndexToOffsetForTest(3), 51);
        assert.strictEqual(chartInstance.levelToOffset(3), 51);

        // Unhide Group 1, so the offset should be same as default (see test "Calculate the level position correctly").
        chartInstance.showGroup(/* groupIndex= */ 1);
        assert.strictEqual(chartInstance.groupIndexToOffsetForTest(0), 17);
        assert.isTrue(chartInstance.levelIsVisible(0));
        assert.strictEqual(chartInstance.levelToOffset(0), 34);
        assert.strictEqual(chartInstance.groupIndexToOffsetForTest(1), 55);
        assert.isTrue(chartInstance.levelIsVisible(1));
        assert.strictEqual(chartInstance.levelToOffset(1), 72);
        assert.strictEqual(chartInstance.groupIndexToOffsetForTest(2), 89);
        // Slightly different because Group2 is not longer collapsible.
        // For Level 2, it is in Group 2, and the group is expanded,
        // so its offset is 89(Group offset) + 17(group header) = 106
        assert.isTrue(chartInstance.levelIsVisible(2));
        assert.strictEqual(chartInstance.levelToOffset(2), 106);
        // For Group 3 and Level 3, they are "fake" group and level, and are used to show then end of the flame chart.
        // Since Level 2 is visible, so its offset is 106(Group offset) + 17(Level 2 height) = 123
        assert.strictEqual(chartInstance.groupIndexToOffsetForTest(3), 123);
        assert.strictEqual(chartInstance.levelToOffset(3), 123);
      });

      it('Calculate the level position correctly after hide and unhide a nested group', () => {
        const provider = new UpdateLevelPositionsWithNestedGroupTestProvider();
        const delegate = new MockFlameChartDelegate();
        chartInstance = new PerfUI.FlameChart.FlameChart(provider, delegate);
        renderChart(chartInstance);

        chartInstance.hideGroup(/* groupIndex= */ 2);
        // For Group 0, it is expanded (not collapsible),
        // so its offset is 17(RulerHeight + 2)
        assert.strictEqual(chartInstance.groupIndexToOffsetForTest(0), 17);
        // For Level 0, it is in Test Group 1, and the group is expanded (not collapsible),
        // so its offset is 17(Group offset) + 17(group header height) = 34
        assert.isTrue(chartInstance.levelIsVisible(0));
        assert.strictEqual(chartInstance.levelToOffset(0), 34);
        // For Group 1, it is hidden, so its offset is
        // 34(level 0 offset) + 17(level 0 height) + 4(style.padding) = 55
        assert.strictEqual(chartInstance.groupIndexToOffsetForTest(1), 55);
        // For Level 1, it is in Group 1, and the group is expanded by default,
        // so its offset is 55(Group offset) + 17(group header height) = 72
        assert.isTrue(chartInstance.levelIsVisible(1));
        assert.strictEqual(chartInstance.levelToOffset(1), 72);
        // For Group 2, it is nested in Group 1, and it is set to hidden, so its offset is
        // 72(level 1 offset) + 17(level 1 is visible) = 89
        assert.strictEqual(chartInstance.groupIndexToOffsetForTest(2), 89);
        // For Level 2, it is in Group 2, and the group is hidden,
        // so its offset is 51(Group offset)
        assert.isFalse(chartInstance.levelIsVisible(2));
        assert.strictEqual(chartInstance.levelToOffset(2), 89);
        // For Group 3 and Level 3, they are "fake" group and level, and are used to show then end of the flame chart.
        // Since Level 2 is invisible (hidden), so this one has same offset as Level 2.
        assert.strictEqual(chartInstance.groupIndexToOffsetForTest(3), 89);
        assert.strictEqual(chartInstance.levelToOffset(3), 89);

        // Unhide Group 1, so the offset should be same as default (see test "Calculate the level position correctly").
        chartInstance.showGroup(/* groupIndex= */ 2);
        assert.strictEqual(chartInstance.groupIndexToOffsetForTest(0), 17);
        assert.isTrue(chartInstance.levelIsVisible(0));
        assert.strictEqual(chartInstance.levelToOffset(0), 34);
        assert.strictEqual(chartInstance.groupIndexToOffsetForTest(1), 55);
        assert.isTrue(chartInstance.levelIsVisible(1));
        assert.strictEqual(chartInstance.levelToOffset(1), 72);
        assert.strictEqual(chartInstance.groupIndexToOffsetForTest(2), 89);
        // Slightly different because Group2 is not longer collapsible.
        // For Level 2, it is in Group 2, and the group is expanded,
        // so its offset is 89(Group offset) + 17(group header) = 106
        assert.isTrue(chartInstance.levelIsVisible(2));
        assert.strictEqual(chartInstance.levelToOffset(2), 106);
        // For Group 3 and Level 3, they are "fake" group and level, and are used to show then end of the flame chart.
        // Since Level 2 is visible, so its offset is 106(Group offset) + 17(Level 2 height) = 123
        assert.strictEqual(chartInstance.groupIndexToOffsetForTest(3), 123);
        assert.strictEqual(chartInstance.levelToOffset(3), 123);
      });
    });
  });

  describe('track header interactions', () => {
    class TooltipTestProvider extends FakeFlameChartProvider {
      override timelineData(): PerfUI.FlameChart.FlameChartTimelineData {
        return PerfUI.FlameChart.FlameChartTimelineData.create({
          entryLevels: [0],
          entryTotalTimes: [10],
          entryStartTimes: [10],
          groups: [{
            name: 'Very Long Header Name That Won\'t Fit' as Platform.UIString.LocalizedString,
            startLevel: 0,
            style: defaultGroupStyle,
            fullTrackName: 'Very Long Header Name That Won\'t Fit',
          }],
        });
      }
    }

    it('shows popover tooltip when hovering a truncated track header', () => {
      const provider = new TooltipTestProvider();
      const delegate = new MockFlameChartDelegate();
      chartInstance = new PerfUI.FlameChart.FlameChart(provider, delegate);
      chartInstance.element.style.width = '100px';
      chartInstance.element.style.height = '400px';
      chartInstance.setWindowTimes(0, 100);
      renderChart(chartInstance);

      const event = new MouseEvent('mousemove');
      Object.defineProperty(event, 'offsetX', {value: 22, writable: true});
      Object.defineProperty(event, 'offsetY', {value: 17, writable: true});
      chartInstance.getCanvas().dispatchEvent(event);

      assert.strictEqual(chartInstance.getPopoverElementForTest().innerText, 'Very Long Header Name That Won\'t Fit');
    });

    it('does not throw when updatePopoverContents is called after hideHighlight or track header hovering', () => {
      const provider = new TooltipTestProvider();
      const delegate = new MockFlameChartDelegate();
      const chart = new PerfUI.FlameChart.FlameChart(provider, delegate);
      chartInstance = chart;
      chart.element.style.width = '100px';
      chart.element.style.height = '400px';
      chart.setWindowTimes(0, 100);
      renderChart(chart);

      const popoverElement1 = document.createElement('div');
      popoverElement1.textContent = 'Entry 1 Info';
      chart.updatePopoverContents(popoverElement1);
      assert.strictEqual(chart.getPopoverElementForTest().innerText, 'Entry 1 Info');

      chart.hideHighlight();

      const popoverElement2 = document.createElement('div');
      popoverElement2.textContent = 'Entry 2 Info';
      assert.doesNotThrow(() => {
        chart.updatePopoverContents(popoverElement2);
      });
      assert.strictEqual(chart.getPopoverElementForTest().innerText, 'Entry 2 Info');

      const event = new MouseEvent('mousemove');
      Object.defineProperty(event, 'offsetX', {value: 22, writable: true});
      Object.defineProperty(event, 'offsetY', {value: 17, writable: true});
      chart.getCanvas().dispatchEvent(event);
      assert.strictEqual(chart.getPopoverElementForTest().innerText, 'Very Long Header Name That Won\'t Fit');

      assert.doesNotThrow(() => {
        chart.updatePopoverContents(popoverElement1);
      });
      assert.strictEqual(chart.getPopoverElementForTest().innerText, 'Entry 1 Info');
    });

    class ContextMenuTestProvider extends FakeFlameChartProvider {
      override timelineData(): PerfUI.FlameChart.FlameChartTimelineData {
        return PerfUI.FlameChart.FlameChartTimelineData.create({
          entryLevels: [0],
          entryTotalTimes: [10],
          entryStartTimes: [10],
          groups: [{
            name: 'Main Thread' as Platform.UIString.LocalizedString,
            startLevel: 0,
            style: defaultGroupStyle,
            url: 'https://example.com/main.js',
          }],
        });
      }
    }

    it('shows context menu with copy actions when right clicking a track header', () => {
      const provider = new ContextMenuTestProvider();
      const delegate = new MockFlameChartDelegate();
      chartInstance = new PerfUI.FlameChart.FlameChart(provider, delegate);
      chartInstance.element.style.width = '100px';
      chartInstance.element.style.height = '400px';
      chartInstance.setWindowTimes(0, 100);
      renderChart(chartInstance);

      const event = new MouseEvent('contextmenu', {bubbles: true});
      Object.defineProperty(event, 'offsetX', {value: 22, writable: true});
      Object.defineProperty(event, 'offsetY', {value: 17, writable: true});

      sinon.stub(UI.ContextMenu.ContextMenu.prototype, 'show').resolves();
      const copyTextStub = sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'copyText');

      chartInstance.getCanvas().dispatchEvent(event);

      const menu = chartInstance.getContextMenu();
      assert.exists(menu);

      // Verify Copy track name item
      const copyNameItem = findMenuItemWithLabel(menu.defaultSection(), 'Copy track name');
      assert.exists(copyNameItem);
      menu.invokeHandler(copyNameItem.id());
      sinon.assert.calledWith(copyTextStub, 'Main Thread');

      // Verify Copy track URL item
      const copyUrlItem = findMenuItemWithLabel(menu.defaultSection(), 'Copy track URL');
      assert.exists(copyUrlItem);
      menu.invokeHandler(copyUrlItem.id());
      sinon.assert.calledWith(copyTextStub, 'https://example.com/main.js');
    });
  });

  describe('Index to/from coordinates coversion', () => {
    class IndexAndCoordinatesConversionTestProvider extends FakeFlameChartProvider {
      override entryColor(_entryIndex: number): string {
        return 'red';
      }

      override maxStackDepth(): number {
        return 2;
      }

      override timelineData(): PerfUI.FlameChart.FlameChartTimelineData|null {
        return PerfUI.FlameChart.FlameChartTimelineData.create({
          entryLevels: [0, 0, 1, 1],
          entryStartTimes: [5, 60, 80, 300],
          entryTotalTimes: [50, 10, 10, 500],
          groups: [
            {
              name: 'Test Group' as Platform.UIString.LocalizedString,
              startLevel: 0,
              style: defaultGroupStyle,
            },
            {
              name: 'Test Group 1' as Platform.UIString.LocalizedString,
              startLevel: 1,
              style: defaultGroupStyle,
            },
          ],
        });
      }
    }

    describe('entryIndexToCoordinates', () => {
      it('returns the correct coordinates for a given entry', () => {
        const provider = new IndexAndCoordinatesConversionTestProvider();
        const delegate = new MockFlameChartDelegate();
        chartInstance = new PerfUI.FlameChart.FlameChart(provider, delegate);
        // Make the width narrow so that not everything fits
        chartInstance.setSize(100, 400);
        chartInstance.setWindowTimes(0, 100);
        renderChart(chartInstance);
        const timelineData = chartInstance.timelineData();
        if (!timelineData) {
          throw new Error('Could not find timeline data');
        }
        const entryIndex = 0;
        const {x: canvasOffsetX, y: canvasOffsetY} = chartInstance.getCanvasOffset();
        // TODO(crbug.com/1440169): We can get all the expected values from
        // the chart's data and avoid magic numbers
        const initialXPosition = chartInstance.computePosition(timelineData.entryStartTimes[entryIndex]);
        assert.deepEqual(
            chartInstance.entryIndexToCoordinates(entryIndex),
            // For index 0, it is in level 0, so vertically there are only the ruler(17) and the
            // header of Group 0 (17) and beyond it.
            {x: initialXPosition + canvasOffsetX, y: 34 + canvasOffsetY + chartInstance.getScrollOffset()});
      });

      it('returns the correct coordinates after re-order', () => {
        const provider = new IndexAndCoordinatesConversionTestProvider();
        const delegate = new MockFlameChartDelegate();
        chartInstance = new PerfUI.FlameChart.FlameChart(provider, delegate);
        // Make the width narrow so that not everything fits
        chartInstance.setSize(100, 400);
        chartInstance.setWindowTimes(0, 100);
        renderChart(chartInstance);
        const timelineData = chartInstance.timelineData();
        if (!timelineData) {
          throw new Error('Could not find timeline data');
        }
        const entryIndex = 0;
        const {x: canvasOffsetX, y: canvasOffsetY} = chartInstance.getCanvasOffset();
        // TODO(crbug.com/1440169): We can get all the expected values from
        // the chart's data and avoid magic numbers
        const initialXPosition = chartInstance.computePosition(timelineData.entryStartTimes[entryIndex]);
        assert.deepEqual(
            chartInstance.entryIndexToCoordinates(entryIndex),
            // For index 0, it is in level 0, so vertically there are only the ruler(17) and the
            // header of Group 0 (17) and beyond it.
            {x: initialXPosition + canvasOffsetX, y: 34 + canvasOffsetY + chartInstance.getScrollOffset()});

        chartInstance.moveGroupDown(0);
        assert.deepEqual(
            chartInstance.entryIndexToCoordinates(entryIndex),
            // Move Group 0 down. So for index 0, it is in level 1, so vertically there are the ruler(17), the header of
            // Group 1 (17), level 1(inside Group 1, 17), padding of Group 0(4), and header of Group 0 (17)beyond it.
            {x: initialXPosition + canvasOffsetX, y: 72 + canvasOffsetY + chartInstance.getScrollOffset()});
      });
    });

    describe('coordinatesToEntryIndex', () => {
      it('returns the correct entry index for given coordinates', () => {
        const provider = new IndexAndCoordinatesConversionTestProvider();
        const delegate = new MockFlameChartDelegate();
        chartInstance = new PerfUI.FlameChart.FlameChart(provider, delegate);

        // Make the width narrow so that not everything fits
        chartInstance.setSize(100, 400);
        chartInstance.setWindowTimes(0, 100);
        renderChart(chartInstance);
        const timelineData = chartInstance.timelineData();
        if (!timelineData) {
          throw new Error('Could not find timeline data');
        }
        const startXPosition = chartInstance.computePosition(timelineData.entryStartTimes[0]);
        const beforeStartXPosition = chartInstance.computePosition(timelineData.entryStartTimes[0] - 1);
        const endXPosition =
            chartInstance.computePosition(timelineData.entryStartTimes[0] + timelineData.entryTotalTimes[0]);
        const afterEndXPosition =
            chartInstance.computePosition(timelineData.entryStartTimes[0] + timelineData.entryTotalTimes[0] + 1);

        // For index 0, it is in level 0, so vertically there are only the ruler(17) and the
        // header of Group 0 (17) and beyond it.
        // And the height of level 0 is 17.
        // So the index 0 can be mapped from
        //   x: around startXPosition to endXPosition, the reason is x is related to zoom ratio and has some rounds
        //      during calculation.
        //   y: 34(inclusive) to 51(exclusive)
        assert.strictEqual(chartInstance.coordinatesToEntryIndex(beforeStartXPosition + 1, 34), -1);
        assert.strictEqual(chartInstance.coordinatesToEntryIndex(startXPosition, 34), 0);
        assert.strictEqual(chartInstance.coordinatesToEntryIndex(endXPosition, 34), 0);
        assert.strictEqual(chartInstance.coordinatesToEntryIndex(afterEndXPosition + 3, 34), -1);
        assert.strictEqual(chartInstance.coordinatesToEntryIndex(startXPosition, 33), -1);
        assert.strictEqual(chartInstance.coordinatesToEntryIndex(startXPosition, 34), 0);
        assert.strictEqual(chartInstance.coordinatesToEntryIndex(startXPosition, 50), 0);
        assert.strictEqual(chartInstance.coordinatesToEntryIndex(startXPosition, 51), -1);
      });

      it('returns the correct entry index for given coordinates after re-order', () => {
        const provider = new IndexAndCoordinatesConversionTestProvider();
        const delegate = new MockFlameChartDelegate();
        chartInstance = new PerfUI.FlameChart.FlameChart(provider, delegate);

        // Make the width narrow so that not everything fits
        chartInstance.setSize(100, 400);
        chartInstance.setWindowTimes(0, 100);
        renderChart(chartInstance);
        const timelineData = chartInstance.timelineData();
        if (!timelineData) {
          throw new Error('Could not find timeline data');
        }
        const startXPosition = chartInstance.computePosition(timelineData.entryStartTimes[0]);

        chartInstance.moveGroupDown(0);
        // Ro-order group will only affect the vertical offsets, so we just need to test |y|.
        // Move Group 0 down. So for index 0, it is in level 1, so vertically there are the ruler(17), the header of
        // Group 1 (17), level 1(inside Group 1, 17), padding of Group 0(4), and header of Group 0 (17)beyond it.
        // And the height of level 0 is 17.
        // So the entry 0 can be mapped from
        //   y: 72(inclusive) to 89(exclusive)
        assert.strictEqual(chartInstance.coordinatesToEntryIndex(startXPosition, 71), -1);
        assert.strictEqual(chartInstance.coordinatesToEntryIndex(startXPosition, 72), 0);
        assert.strictEqual(chartInstance.coordinatesToEntryIndex(startXPosition, 88), 0);
        assert.strictEqual(chartInstance.coordinatesToEntryIndex(startXPosition, 89), -1);
      });
    });

    describe('coordinatesToGroupIndexAndHoverType', () => {
      it('returns the correct group index for given coordinates', () => {
        const provider = new IndexAndCoordinatesConversionTestProvider();
        const delegate = new MockFlameChartDelegate();
        chartInstance = new PerfUI.FlameChart.FlameChart(provider, delegate);

        // Make the width narrow so that not everything fits
        chartInstance.setSize(100, 400);
        chartInstance.setWindowTimes(0, 100);
        renderChart(chartInstance);
        const timelineData = chartInstance.timelineData();
        if (!timelineData) {
          throw new Error('Could not find timeline data');
        }

        // For group 0, vertically there are only the ruler(17) beyond it. So it starts from 17.
        // For group 1, vertically there are only the ruler(17), header of Group 0 (17), level 0(17), padding of
        // Group 1(4) and header beyond it. So it starts from 55.
        // So the group 0 can be mapped from
        //   x: any inside the view
        //   y: 17(inclusive) to 55(exclusive)
        assert.deepEqual(
            chartInstance.coordinatesToGroupIndexAndHoverType(
                /* HEADER_LEFT_PADDING + EDIT_BUTTON_SIZE */ 22, 16),
            {groupIndex: -1, hoverType: PerfUI.FlameChart.HoverType.OUTSIDE_TRACKS});
        assert.deepEqual(
            chartInstance.coordinatesToGroupIndexAndHoverType(
                /* HEADER_LEFT_PADDING + EDIT_BUTTON_SIZE */ 22, 17),
            {groupIndex: 0, hoverType: PerfUI.FlameChart.HoverType.INSIDE_TRACK_HEADER});
        assert.deepEqual(
            chartInstance.coordinatesToGroupIndexAndHoverType(
                /* HEADER_LEFT_PADDING + EDIT_BUTTON_SIZE */ 22, 50),
            {groupIndex: 0, hoverType: PerfUI.FlameChart.HoverType.INSIDE_TRACK});
        assert.deepEqual(
            chartInstance.coordinatesToGroupIndexAndHoverType(
                /* HEADER_LEFT_PADDING + EDIT_BUTTON_SIZE */ 22, 55),
            {groupIndex: 1, hoverType: PerfUI.FlameChart.HoverType.INSIDE_TRACK_HEADER});
      });

      it('returns the correct group index for given coordinates after re-order', () => {
        const provider = new IndexAndCoordinatesConversionTestProvider();
        const delegate = new MockFlameChartDelegate();
        chartInstance = new PerfUI.FlameChart.FlameChart(provider, delegate);

        // Make the width narrow so that not everything fits
        chartInstance.setSize(100, 400);
        chartInstance.setWindowTimes(0, 100);
        renderChart(chartInstance);
        const timelineData = chartInstance.timelineData();
        if (!timelineData) {
          throw new Error('Could not find timeline data');
        }

        chartInstance.moveGroupDown(0);
        // Ro-order group will only affect the vertical offsets, so we just need to test |y|.
        // Move Group 0 down. So for group 0, vertically there are only the ruler(17), header of Group 1 (17),
        // level 1(17), padding of Group 0(4) and header beyond it. So it starts from 55.
        // And now the Group 0 is the last group, so the end of the Group 0 is 55 + header of Group 0(17) + level 0(17)
        // = 89
        // So the entry 0 can be mapped from
        //   y: 55(inclusive) to 89(exclusive)
        // Now Group 1 will be before Group 0. so (y)54 will be mapped to Group 1
        assert.deepEqual(
            chartInstance.coordinatesToGroupIndexAndHoverType(
                /* HEADER_LEFT_PADDING + EDIT_BUTTON_SIZE */ 22, 54),
            {groupIndex: 1, hoverType: PerfUI.FlameChart.HoverType.INSIDE_TRACK});
        assert.deepEqual(
            chartInstance.coordinatesToGroupIndexAndHoverType(
                /* HEADER_LEFT_PADDING + EDIT_BUTTON_SIZE */ 22, 55),
            {groupIndex: 0, hoverType: PerfUI.FlameChart.HoverType.INSIDE_TRACK_HEADER});
        assert.deepEqual(
            chartInstance.coordinatesToGroupIndexAndHoverType(
                /* HEADER_LEFT_PADDING + EDIT_BUTTON_SIZE */ 22, 88),
            {groupIndex: 0, hoverType: PerfUI.FlameChart.HoverType.INSIDE_TRACK});
        assert.deepEqual(
            chartInstance.coordinatesToGroupIndexAndHoverType(
                /* HEADER_LEFT_PADDING + EDIT_BUTTON_SIZE */ 22, 89),
            {groupIndex: -1, hoverType: PerfUI.FlameChart.HoverType.OUTSIDE_TRACKS});
      });

      it('returns the correct group index and the icon type for given coordinates', () => {
        const provider = new IndexAndCoordinatesConversionTestProvider();
        const delegate = new MockFlameChartDelegate();
        chartInstance = new PerfUI.FlameChart.FlameChart(provider, delegate);

        // Make the width narrow so that not everything fits
        chartInstance.setSize(100, 400);
        chartInstance.setWindowTimes(0, 100);
        renderChart(chartInstance);
        const timelineData = chartInstance.timelineData();
        if (!timelineData) {
          throw new Error('Could not find timeline data');
        }
        const context = chartInstance.getCanvas().getContext('2d')!;
        const labelWidth = chartInstance.labelWidthForGroup(context, provider.timelineData()?.groups[0]!);

        // Start of the view
        assert.deepEqual(
            chartInstance.coordinatesToGroupIndexAndHoverType(0, 17),
            {groupIndex: 0, hoverType: PerfUI.FlameChart.HoverType.INSIDE_TRACK_HEADER});
        // End of the title label, For title label checking, the end is included.
        const endOfTitle = /* HEADER_LEFT_PADDING */ 6 + labelWidth;
        assert.deepEqual(
            chartInstance.coordinatesToGroupIndexAndHoverType(endOfTitle, 17),
            {groupIndex: 0, hoverType: PerfUI.FlameChart.HoverType.INSIDE_TRACK_HEADER});
        assert.deepEqual(
            chartInstance.coordinatesToGroupIndexAndHoverType(endOfTitle + 1, 17),
            {groupIndex: 0, hoverType: PerfUI.FlameChart.HoverType.INSIDE_TRACK});

        chartInstance.setEditModeForTest(true);
        // Start of the view (before the first icon). Will return the track header.
        assert.deepEqual(
            chartInstance.coordinatesToGroupIndexAndHoverType(0, 17),
            {groupIndex: 0, hoverType: PerfUI.FlameChart.HoverType.INSIDE_TRACK_HEADER});
        // First icon (Up)
        assert.deepEqual(
            chartInstance.coordinatesToGroupIndexAndHoverType(/* HEADER_LEFT_PADDING */ 6, 17),
            {groupIndex: 0, hoverType: PerfUI.FlameChart.HoverType.TRACK_CONFIG_UP_BUTTON});
        // Second icon (Down)
        assert.deepEqual(
            chartInstance.coordinatesToGroupIndexAndHoverType(
                /* HEADER_LEFT_PADDING + EDIT_BUTTON_SIZE */ 25, 17),
            {groupIndex: 0, hoverType: PerfUI.FlameChart.HoverType.TRACK_CONFIG_DOWN_BUTTON});
        // Third icon (Hide)
        assert.deepEqual(
            chartInstance.coordinatesToGroupIndexAndHoverType(
                /* HEADER_LEFT_PADDING + EDIT_BUTTON_SIZE * 2 + GAP_BETWEEN_EDIT_ICONS */ 44, 17),
            {groupIndex: 0, hoverType: PerfUI.FlameChart.HoverType.TRACK_CONFIG_HIDE_BUTTON});
        // This is after the third icon, which is the start of the title label, so should return INSIDE_TRACK_HEADER
        assert.deepEqual(
            chartInstance.coordinatesToGroupIndexAndHoverType(
                /* HEADER_LEFT_PADDING + EDIT_MODE_TOTAL_ICON_WIDTH */ 60, 17),
            {groupIndex: 0, hoverType: PerfUI.FlameChart.HoverType.INSIDE_TRACK_HEADER});
      });
    });
  });

  describe('buildGroupTree', () => {
    class BuildGroupTreeTestProvider extends FakeFlameChartProvider {
      override maxStackDepth(): number {
        return 6;
      }
      override timelineData(): PerfUI.FlameChart.FlameChartTimelineData {
        return PerfUI.FlameChart.FlameChartTimelineData.create({
          entryLevels: [],
          entryStartTimes: [],
          entryTotalTimes: [],
          groups: [
            {
              name: 'Test Group 0' as Platform.UIString.LocalizedString,
              startLevel: 0,
              style: defaultGroupStyle,
            },
            {
              name: 'Test Group 1' as Platform.UIString.LocalizedString,
              startLevel: 1,
              style: defaultGroupStyle,
            },
            {
              name: 'Test Group 2' as Platform.UIString.LocalizedString,
              startLevel: 2,
              style:
                  {...defaultGroupStyle, collapsible: PerfUI.FlameChart.GroupCollapsibleState.ALWAYS, nestingLevel: 1},
            },
            {
              name: 'Test Group 3' as Platform.UIString.LocalizedString,
              startLevel: 3,
              style:
                  {...defaultGroupStyle, collapsible: PerfUI.FlameChart.GroupCollapsibleState.ALWAYS, nestingLevel: 2},
            },
            {
              name: 'Test Group 4' as Platform.UIString.LocalizedString,
              startLevel: 4,
              style:
                  {...defaultGroupStyle, collapsible: PerfUI.FlameChart.GroupCollapsibleState.ALWAYS, nestingLevel: 1},
            },
            {
              name: 'Test Group 5' as Platform.UIString.LocalizedString,
              startLevel: 5,
              style:
                  {...defaultGroupStyle, collapsible: PerfUI.FlameChart.GroupCollapsibleState.ALWAYS, nestingLevel: 0},
            },
          ],
        });
      }
    }

    it('builds the group tree correctly', async () => {
      const provider = new BuildGroupTreeTestProvider();
      const delegate = new MockFlameChartDelegate();
      chartInstance = new PerfUI.FlameChart.FlameChart(provider, delegate);
      const root = chartInstance.buildGroupTree(provider.timelineData().groups);

      // The built tree should be
      //               Root
      //        /       |         \
      // Group0       Group1         Group5
      //             /      \
      //           Group2   Group4
      //             |
      //           Group3
      const groupNode5 = {
        index: 5,
        nestingLevel: 0,
        startLevel: 5,
        // This is the last group, so it will use the end level of the data provider, which is
        // returned by |dataProvider.maxStackDepth()|, and it is 3.
        endLevel: 6,
        children: [],
      };
      const groupNode4 = {
        index: 4,
        nestingLevel: 1,
        startLevel: 4,
        // The next group is 'Test Group 5', its start level is 5.
        endLevel: 5,
        children: [],
      };
      const groupNode3 = {
        index: 3,
        nestingLevel: 2,
        startLevel: 3,
        // The next group is 'Test Group 4', its start level is 4.
        endLevel: 4,
        children: [],
      };
      const groupNode2 = {
        index: 2,
        nestingLevel: 1,
        startLevel: 2,
        // The next group is 'Test Group 3', its start level is 3.
        endLevel: 3,
        children: [groupNode3],
      };
      const groupNode1 = {
        index: 1,
        nestingLevel: 0,
        startLevel: 1,
        // The next group is 'Test Group 2', its start level is 2.
        endLevel: 2,
        children: [groupNode2, groupNode4],
      };
      const groupNode0 = {
        index: 0,
        nestingLevel: 0,
        startLevel: 0,
        // The next group is 'Test Group 1', its start level is 1.
        endLevel: 1,
        children: [],
      };
      const expectedGroupNodeRoot = {
        index: -1,
        nestingLevel: -1,
        startLevel: 0,
        // The next group is 'Test Group 0', its start level is 0.
        endLevel: 0,
        children: [groupNode0, groupNode1, groupNode5],
      };

      assert.deepEqual(root, expectedGroupNodeRoot);
    });
  });

  describe('updateGroupTree', () => {
    class UpdateGroupTreeTestProvider extends FakeFlameChartProvider {
      override maxStackDepth(): number {
        return 6;
      }
      override timelineData(): PerfUI.FlameChart.FlameChartTimelineData {
        return PerfUI.FlameChart.FlameChartTimelineData.create({
          entryLevels: [],
          entryStartTimes: [],
          entryTotalTimes: [],
          groups: [
            {
              name: 'Test Group 0' as Platform.UIString.LocalizedString,
              startLevel: 0,
              style: defaultGroupStyle,
            },
            {
              name: 'Test Group 1' as Platform.UIString.LocalizedString,
              startLevel: 1,
              style: defaultGroupStyle,
            },
            {
              name: 'Test Group 2' as Platform.UIString.LocalizedString,
              startLevel: 2,
              style:
                  {...defaultGroupStyle, collapsible: PerfUI.FlameChart.GroupCollapsibleState.ALWAYS, nestingLevel: 1},
            },
          ],
        });
      }
    }

    it('builds the group tree correctly', async () => {
      const provider = new UpdateGroupTreeTestProvider();
      const delegate = new MockFlameChartDelegate();
      chartInstance = new PerfUI.FlameChart.FlameChart(provider, delegate);
      const root = chartInstance.buildGroupTree(provider.timelineData().groups);

      // The built tree should be
      //        Root
      //      /      \
      // Group0      Group1
      //                |
      //             Group2
      const groupNode2 = {
        index: 2,
        nestingLevel: 1,
        startLevel: 2,
        // The next group is 'Test Group 3', its start level is 3.
        endLevel: 6,
        children: [],
      };
      const groupNode1 = {
        index: 1,
        nestingLevel: 0,
        startLevel: 1,
        // The next group is 'Test Group 2', its start level is 2.
        endLevel: 2,
        children: [groupNode2],
      };
      const groupNode0 = {
        index: 0,
        nestingLevel: 0,
        startLevel: 0,
        // The next group is 'Test Group 1', its start level is 1.
        endLevel: 1,
        children: [],
      };
      const expectedGroupNodeRoot = {
        index: -1,
        nestingLevel: -1,
        startLevel: 0,
        // The next group is 'Test Group 0', its start level is 0.
        endLevel: 0,
        children: [groupNode0, groupNode1],
      };

      assert.deepEqual(root, expectedGroupNodeRoot);

      const newGroups = [
        {
          name: 'Test Group 0' as Platform.UIString.LocalizedString,
          startLevel: 0,
          style: defaultGroupStyle,
        },
        {
          name: 'Test Group 1' as Platform.UIString.LocalizedString,
          startLevel: 2,
          style: defaultGroupStyle,
        },
        {
          name: 'Test Group 2' as Platform.UIString.LocalizedString,
          startLevel: 3,
          style: {...defaultGroupStyle, collapsible: PerfUI.FlameChart.GroupCollapsibleState.ALWAYS, nestingLevel: 1},
        },
      ];

      chartInstance.updateGroupTree(newGroups, root);
      groupNode0.endLevel = 2;
      groupNode1.startLevel = 2;
      groupNode1.endLevel = 3;
      groupNode2.startLevel = 3;
      assert.deepEqual(root, expectedGroupNodeRoot);
    });
  });

  describe('rendering tracks', () => {
    it('can render a Node CPU Profile', async function() {
      // We have to do some work to render this trace, as we take the raw CPU
      // Profile and wrap it in our code that maps it to a "real" trace. This is what happens for real if a user imports a CPU Profile.
      const rawCPUProfile = await TraceLoader.rawCPUProfile(this, 'node-fibonacci-website.cpuprofile.gz');
      const rawTrace = Trace.Helpers.SamplesIntegrator.SamplesIntegrator.createFakeTraceFromCpuProfile(
          rawCPUProfile, Trace.Types.Events.ThreadID(1));
      const {parsedTrace} = await TraceLoader.executeTraceEngineOnFileContents(rawTrace);

      await renderFlameChartIntoDOM(this, {
        dataProvider: 'MAIN',
        fileNameOrParsedTrace: parsedTrace,
        filterTracks(trackName) {
          return trackName.startsWith('Main');
        },
        expandTracks() {
          return true;
        },
      });
      await assertScreenshot('timeline/main_thread_node_cpu_profile.png');
    });

    it('renders the main thread correctly', async function() {
      await renderFlameChartIntoDOM(this, {
        dataProvider: 'MAIN',
        fileNameOrParsedTrace: 'one-second-interaction.json.gz',
        filterTracks(trackName) {
          return trackName.startsWith('Main');
        },
        expandTracks() {
          return true;
        },
      });
      await assertScreenshot('timeline/render_main_thread.png');
    });

    it('renders iframe main threads correctly', async function() {
      await renderFlameChartIntoDOM(this, {
        dataProvider: 'MAIN',
        fileNameOrParsedTrace: 'multiple-navigations-with-iframes.json.gz',
        filterTracks(trackName) {
          return trackName.startsWith('Frame');
        },
        expandTracks() {
          return true;
        },
      });
      await assertScreenshot('timeline/render_iframe_main_thread.png');
    });

    it('renders the rasterizer tracks, nested correctly', async function() {
      await renderFlameChartIntoDOM(this, {
        dataProvider: 'MAIN',
        fileNameOrParsedTrace: 'web-dev.json.gz',
        filterTracks(trackName) {
          return trackName.startsWith('Raster');
        },
        expandTracks() {
          return true;
        },
      });
      await assertScreenshot('timeline/render_rasterizer_track.png');
    });

    it('renders tracks for workers', async function() {
      await renderFlameChartIntoDOM(this, {
        dataProvider: 'MAIN',
        fileNameOrParsedTrace: 'two-workers.json.gz',
        filterTracks(trackName) {
          return trackName.startsWith('Worker');
        },
        expandTracks(_trackName, trackIndex) {
          // We render two worker tracks: leave the first closed and expand the second.
          return trackIndex === 1;
        },
        // Zoom in on the part of the trace with activity to make the screenshot better.
        customStartTime: 107351290.697 as Trace.Types.Timing.Milli,
        customEndTime: 107351401.004 as Trace.Types.Timing.Milli,
      });
      await assertScreenshot('timeline/worker_tracks.png');
    });

    it('renders threadpool groups correctly', async function() {
      await renderFlameChartIntoDOM(this, {
        dataProvider: 'MAIN',
        fileNameOrParsedTrace: 'web-dev.json.gz',
        filterTracks(trackName) {
          return trackName.startsWith('Thread');
        },
        expandTracks() {
          return true;
        },
        // Zoom in on the part of the trace with activity to make the screenshot better.
        customStartTime: 1020034891.352 as Trace.Types.Timing.Milli,
        customEndTime: 1020035181.509 as Trace.Types.Timing.Milli,
      });
      await assertScreenshot('timeline/threadpool_tracks.png');
    });
  });

  it('renders the interactions track correctly', async function() {
    await renderFlameChartIntoDOM(this, {
      dataProvider: 'MAIN',
      fileNameOrParsedTrace: 'slow-interaction-button-click.json.gz',
      filterTracks(trackName) {
        return trackName.startsWith('Interactions');
      },
      expandTracks() {
        return true;
      },
      customStartTime: 337944700 as Trace.Types.Timing.Milli,
      customEndTime: 337945100 as Trace.Types.Timing.Milli,
    });
    await assertScreenshot('timeline/interactions_track.png');
  });

  it('renders the interactions track in dark mode when selected', async function() {
    setColorScheme('dark');
    ThemeSupport.ThemeSupport.clearThemeCache();
    const {flameChart} = await renderFlameChartIntoDOM(this, {
      dataProvider: 'MAIN',
      fileNameOrParsedTrace: 'slow-interaction-button-click.json.gz',
      filterTracks(trackName) {
        return trackName.startsWith('Interactions');
      },
      expandTracks() {
        return true;
      },
      customStartTime: 337944700 as Trace.Types.Timing.Milli,
      customEndTime: 337945100 as Trace.Types.Timing.Milli,
    });
    // Select the Interactions track via a click inside the track row.
    const canvas = flameChart.getCanvas();
    const rect = canvas.getBoundingClientRect();
    canvas.dispatchEvent(new MouseEvent('click', {
      clientX: rect.left + 100,
      clientY: rect.top + 35,
      bubbles: true,
    }));
    await raf();
    // Clicking the canvas focuses it, so blur before taking the screenshot.
    flameChart.blurCanvasForTesting();
    await assertScreenshot('timeline/interactions_track_dark_selected.png');
  });

  it('candy stripes long interactions', async function() {
    await renderFlameChartIntoDOM(this, {
      dataProvider: 'MAIN',
      fileNameOrParsedTrace: 'one-second-interaction.json.gz',
      filterTracks(trackName) {
        return trackName.startsWith('Interactions');
      },
      expandTracks() {
        return true;
      },
      customStartTime: 141251500 as Trace.Types.Timing.Milli,
      customEndTime: 141253000 as Trace.Types.Timing.Milli,
    });
    await assertScreenshot('timeline/interactions_track_candystripe.png');
  });

  it(`renders the frames track with screenshots`, async function() {
    this.timeout(20_000);
    const {flameChart} = await renderFlameChartIntoDOM(this, {
      dataProvider: 'MAIN',
      fileNameOrParsedTrace: 'web-dev-screenshot-source-ids.json.gz',
      // This is a bit confusing: we filter out all tracks here because the
      // Frames track was never migrated to an appender, and therefore it
      // cannot be filtered using this helper.
      // So instead, we filter all the appenders out, which leaves just the
      // frames track. This also means we cannot expand it via this helper,
      // hence the call to toggleGroupExpand below.
      filterTracks() {
        return false;
      },
      // A height manually picked that fits the screenshots in but no
      // additional whitespace.
      customHeight: 200,
      // So that when we expand the track, the screenshots are already in
      // memory and we do not have to async wait for them to be fetched &
      // drawn.
      preloadScreenshots: true,
    });
    flameChart.toggleGroupExpand(0);
    await raf();
    flameChart.blurCanvasForTesting();
    await assertScreenshot('timeline/frames_track_screenshots.png');
  });

  it('renders correctly with a vertical offset', async function() {
    const {flameChart, parsedTrace, dataProvider} = await renderFlameChartIntoDOM(this, {
      dataProvider: 'MAIN',
      fileNameOrParsedTrace: 'web-dev.json.gz',
      filterTracks() {
        return true;
      },
      expandTracks() {
        return true;
      },
      customHeight: 200,
    });

    // This event is one that is deep into the main thread, so it forces the
    // flamechart to be vertically scrolled. That's why we pick this one.
    const event = allThreadEntriesInTrace(parsedTrace).find(entry => {
      return entry.dur === 462 && entry.ts === 1020035043753 && entry.name === Trace.Types.Events.Name.RECALC_STYLE;
    });
    assert.isOk(event);
    const index = dataProvider.indexForEvent(event);
    assert.isOk(index);
    flameChart.revealEntryVertically(index);
    await raf();
    flameChart.blurCanvasForTesting();
    await assertScreenshot('timeline/flamechart_with_vertical_offset.png');
  });

  it('renders the animations track', async function() {
    await renderFlameChartIntoDOM(this, {
      dataProvider: 'MAIN',
      fileNameOrParsedTrace: 'animation.json.gz',
      filterTracks(trackName) {
        return trackName.startsWith('Animation');
      },
      expandTracks() {
        return true;
      },
    });
    await assertScreenshot('timeline/animations_track.png');
  });

  it('renders the GPU track', async function() {
    await renderFlameChartIntoDOM(this, {
      dataProvider: 'MAIN',
      fileNameOrParsedTrace: 'threejs-gpu.json.gz',
      filterTracks(trackName) {
        return trackName.startsWith('GPU');
      },
      expandTracks() {
        return true;
      },
    });
    await assertScreenshot('timeline/gpu_track.png');
  });

  it('renders the network track', async function() {
    const {flameChart} = await renderFlameChartIntoDOM(this, {
      dataProvider: 'NETWORK',
      fileNameOrParsedTrace: 'web-dev.json.gz',
      customHeight: 350,
      customEndTime: 1020035221.509 as Trace.Types.Timing.Milli,
    });
    flameChart.toggleGroupExpand(0);
    await raf();
    await assertScreenshot('timeline/network_track.png');
  });

  it('renders the network track in dark mode when selected', async function() {
    setColorScheme('dark');
    ThemeSupport.ThemeSupport.clearThemeCache();
    const {flameChart} = await renderFlameChartIntoDOM(this, {
      dataProvider: 'NETWORK',
      fileNameOrParsedTrace: 'web-dev.json.gz',
      customHeight: 350,
      customEndTime: 1020035221.509 as Trace.Types.Timing.Milli,
    });
    flameChart.toggleGroupExpand(0);
    await raf();
    const canvas = flameChart.getCanvas();
    const rect = canvas.getBoundingClientRect();
    canvas.dispatchEvent(new MouseEvent('click', {
      clientX: rect.left + 100,
      clientY: rect.top + 35,
      bubbles: true,
    }));
    await raf();
    // Clicking the canvas focuses it, so blur before taking the screenshot.
    flameChart.blurCanvasForTesting();
    await assertScreenshot('timeline/network_track_dark_selected.png');
  });

  it('renders the user timing track', async function() {
    await renderFlameChartIntoDOM(this, {
      dataProvider: 'MAIN',
      fileNameOrParsedTrace: 'timings-track.json.gz',
      filterTracks(trackName) {
        return trackName.startsWith('Timings');
      },
      expandTracks() {
        return true;
      },
    });
    await assertScreenshot('timeline/timings_track.png');
  });

  it('renders the layout shifts track', async function() {
    await renderFlameChartIntoDOM(this, {
      dataProvider: 'MAIN',
      fileNameOrParsedTrace: 'cls-single-frame.json.gz',
      filterTracks(trackName) {
        return trackName.startsWith('LayoutShifts');
      },
      expandTracks() {
        return true;
      },
    });
    await assertScreenshot('timeline/layout_shifts_track.png');
  });

  it('renders single/multi row correctly for timings and extension track', async function() {
    await renderFlameChartIntoDOM(this, {
      dataProvider: 'MAIN',
      // This trace produces a Timings track and two Extension tracks, of which:
      // My track 0: Has two timestamps (and therefore must expand/collapse).
      // My Track 1: Has a single timestamp (and everything fits in a single row)
      fileNameOrParsedTrace: 'collapsible-tracks.json.gz',
      filterTracks(trackName) {
        return trackName.startsWith('Extension') || trackName.startsWith('Timings');
      },
      expandTracks() {
        return false;
      },
    });
    await assertScreenshot('timeline/collapsible-tracks.png');
  });

  it('renders all the decoration types onto events', async () => {
    class FakeProviderWithDecorations extends FakeFlameChartProvider {
      override timelineData(): PerfUI.FlameChart.FlameChartTimelineData|null {
        return PerfUI.FlameChart.FlameChartTimelineData.create({
          entryLevels: [0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 2],
          entryStartTimes: [5, 55, 70, 5, 30, 55, 75, 5, 10, 15, 20, 25],
          entryTotalTimes: [45, 10, 20, 20, 20, 5, 15, 4, 4, 4, 4, 1],
          entryDecorations: [
            [
              {
                type: PerfUI.FlameChart.FlameChartDecorationType.CANDY,
                startAtTime: Trace.Types.Timing.Micro(25_000),
              },
              {type: PerfUI.FlameChart.FlameChartDecorationType.WARNING_TRIANGLE},
            ],
            [{type: PerfUI.FlameChart.FlameChartDecorationType.WARNING_TRIANGLE}],
            [
              {type: PerfUI.FlameChart.FlameChartDecorationType.HIDDEN_DESCENDANTS_ARROW},
              {type: PerfUI.FlameChart.FlameChartDecorationType.WARNING_TRIANGLE},
            ],
            [
              {
                type: PerfUI.FlameChart.FlameChartDecorationType.CANDY,
                startAtTime: Trace.Types.Timing.Micro(15_000),
              },
            ],
            [
              {
                type: PerfUI.FlameChart.FlameChartDecorationType.CANDY,
                startAtTime: Trace.Types.Timing.Micro(10_000),
              },
              {type: PerfUI.FlameChart.FlameChartDecorationType.HIDDEN_DESCENDANTS_ARROW},
            ],
            [
              {type: PerfUI.FlameChart.FlameChartDecorationType.HIDDEN_DESCENDANTS_ARROW},
            ],
            [
              {
                type: PerfUI.FlameChart.FlameChartDecorationType.CANDY,
                startAtTime: Trace.Types.Timing.Micro(10_000),
              },
              {type: PerfUI.FlameChart.FlameChartDecorationType.HIDDEN_DESCENDANTS_ARROW},
              {type: PerfUI.FlameChart.FlameChartDecorationType.WARNING_TRIANGLE},
            ],
            [
              {type: PerfUI.FlameChart.FlameChartDecorationType.HIDDEN_DESCENDANTS_ARROW},
            ],
            [
              {type: PerfUI.FlameChart.FlameChartDecorationType.HIDDEN_DESCENDANTS_ARROW},
              {type: PerfUI.FlameChart.FlameChartDecorationType.WARNING_TRIANGLE},
            ],
            [
              {
                type: PerfUI.FlameChart.FlameChartDecorationType.CANDY,
                startAtTime: Trace.Types.Timing.Micro(1_000),
              },
              {type: PerfUI.FlameChart.FlameChartDecorationType.HIDDEN_DESCENDANTS_ARROW},
            ],
            [
              {
                type: PerfUI.FlameChart.FlameChartDecorationType.CANDY,
                startAtTime: Trace.Types.Timing.Micro(1_000),
              },
              {type: PerfUI.FlameChart.FlameChartDecorationType.HIDDEN_DESCENDANTS_ARROW},
              {type: PerfUI.FlameChart.FlameChartDecorationType.WARNING_TRIANGLE},
            ],
            [
              {
                type: PerfUI.FlameChart.FlameChartDecorationType.WARNING_TRIANGLE,
                // This triangle should start 1/4 of the event, and end at 3/4 of the event.
                customStartTime: Trace.Types.Timing.Micro(25_250),
                customEndTime: Trace.Types.Timing.Micro(25_750),
              },
            ],
          ],
          groups: [{
            name: 'Testing decorations' as Platform.UIString.LocalizedString,
            startLevel: 0,
            style: defaultGroupStyle,
          }],
        });
      }
    }

    await renderFlameChartWithFakeProvider(
        new FakeProviderWithDecorations(),
    );
    await assertScreenshot('timeline/flamechart_all_decoration_types.png');
  });

  it('renders initiators correctly', async () => {
    class FakeProviderWithInitiators extends FakeFlameChartProvider {
      override timelineData(): PerfUI.FlameChart.FlameChartTimelineData|null {
        return PerfUI.FlameChart.FlameChartTimelineData.create({
          entryLevels: [0, 1, 2, 0, 1, 2, 0, 1, 2, 0, 1, 2, 0, 1, 2, 3],
          entryStartTimes: [5, 5, 5, 15, 15, 15, 40, 40, 40, 55.4, 55.4, 55.4, 80, 80, 80, 17],
          entryTotalTimes: [6, 6, 6, 5, 5, 20, 15, 15, 15, 2, 2, 2, 10, 10, 10, 10],
          entryDecorations: [
            [],
            [],
            [
              {type: PerfUI.FlameChart.FlameChartDecorationType.HIDDEN_DESCENDANTS_ARROW},
            ],
            [],
            [],
            [],
            [],
            [],
            [
              {type: PerfUI.FlameChart.FlameChartDecorationType.HIDDEN_DESCENDANTS_ARROW},
            ],
            [],
            [],
            [
              {type: PerfUI.FlameChart.FlameChartDecorationType.HIDDEN_DESCENDANTS_ARROW},
            ],
            [
              {type: PerfUI.FlameChart.FlameChartDecorationType.HIDDEN_DESCENDANTS_ARROW},
            ],
          ],
          initiatorsData: [
            {initiatorIndex: 2, eventIndex: 3, isInitiatorHidden: true},
            {initiatorIndex: 1, eventIndex: 13},
            {initiatorIndex: 3, eventIndex: 6},
            {initiatorIndex: 3, eventIndex: 8, isEntryHidden: true},
            {initiatorIndex: 6, eventIndex: 11},
            {initiatorIndex: 11, eventIndex: 12, isInitiatorHidden: true, isEntryHidden: true},
            {initiatorIndex: 5, eventIndex: 15},
          ],
          groups: [{
            name: 'Testing initiators' as Platform.UIString.LocalizedString,
            startLevel: 0,
            style: defaultGroupStyle,
          }],
        });
      }

      override maxStackDepth(): number {
        return 4;
      }
    }

    await renderFlameChartWithFakeProvider(
        new FakeProviderWithInitiators(),
    );
    await assertScreenshot('timeline/flamechart_initiators.png');
  });

  it('renders extension tracks with the right colours', async () => {
    const colorPalette = Trace.Types.Extensions.extensionPalette;
    const paletteLength = colorPalette.length;

    class FakeProviderWithExtensionColors extends FakeFlameChartProvider {
      override entryColor(entryIndex: number): string {
        const color = colorPalette[entryIndex % paletteLength];
        return Extensions.ExtensionUI.extensionEntryColor(
            {devtoolsObj: {color}} as Trace.Types.Extensions.SyntheticExtensionEntry);
      }
      override maxStackDepth(): number {
        return paletteLength + 1;
      }
      override timelineData(): PerfUI.FlameChart.FlameChartTimelineData|null {
        return PerfUI.FlameChart.FlameChartTimelineData.create({
          entryLevels: colorPalette.map((_, i) => i),
          entryStartTimes: colorPalette.map(() => 0),
          entryTotalTimes: colorPalette.map(() => 100),
          groups: [{
            name: 'Testing extension palette' as Platform.UIString.LocalizedString,
            startLevel: 0,
            style: defaultGroupStyle,
          }],
        });
      }
    }

    await renderFlameChartWithFakeProvider(
        new FakeProviderWithExtensionColors(),
    );
    await assertScreenshot('timeline/flamechart_extension_track_colors.png');
  });

  describe('calculatePopoverOffset', () => {
    it('correctly places popover to the right when there is space', () => {
      const offset = PerfUI.FlameChart.calculatePopoverOffset({
        mouseX: 100,
        mouseY: 100,
        parentWidth: 1000,
        parentHeight: 500,
        infoWidth: 200,
        infoHeight: 100,
        offsetX: 10,
        offsetY: 6,
      });
      // Mouse is at mouseX = 100, mouseY = 100.
      // Popover fits to the right (100 + 10 + 200 = 310 <= 1000).
      // Popover fits below the mouse (100 + 6 + 100 = 206 <= 500).
      // It chooses the bottom-right quadrant: dx = 10, dy = 6.
      // Target x = mouseX + dx = 100 + 10 = 110.
      // Target y = mouseY + dy = 100 + 6 = 106.
      assert.deepEqual(offset, {x: 110, y: 106});
    });

    it('uses left-side position if popover does not fit on the right', () => {
      const offset = PerfUI.FlameChart.calculatePopoverOffset({
        mouseX: 950,
        mouseY: 200,
        parentWidth: 1000,
        parentHeight: 500,
        infoWidth: 300,
        infoHeight: 100,
        offsetX: 10,
        offsetY: 6,
      });
      // Mouse is at mouseX = 950, mouseY = 200.
      // Right-side positions (quadrants 0 and 1) do not fit because they overlap the mouse (mouseX 950 is inside the clamped popover span [700, 1000]).
      // The loop moves to bottom-left (quadrant 2), which fits without overlap:
      // dx = -offsetX - infoWidth = -10 - 300 = -310.
      // Target x = mouseX + dx = 950 - 310 = 640 (which is within [0, 700] and the right edge 940 is to the left of mouseX 950).
      // Target y = mouseY + dy = 200 + 6 = 206 (fits).
      assert.deepEqual(offset, {x: 640, y: 206});
    });

    it('clamps to the left edge (0) when using left-side position if it would otherwise exceed the left boundary',
       () => {
         const offset = PerfUI.FlameChart.calculatePopoverOffset({
           mouseX: 300,
           mouseY: 200,
           parentWidth: 500,
           parentHeight: 500,
           infoWidth: 300,
           infoHeight: 100,
           offsetX: 10,
           offsetY: 6,
         });
         // Mouse is at mouseX = 300, mouseY = 200.
         // Right-side positions (quadrants 0 and 1) do not fit because they overlap the mouse (mouseX 300 is inside the clamped popover span [200, 500]).
         // The loop moves to bottom-left (quadrant 2):
         // dx = -offsetX - infoWidth = -10 - 300 = -310.
         // Target x = mouseX + dx = 300 - 310 = -10.
         // Clamps x to the left boundary [0, 200] => x = 0.
         // Since the clamped right edge (x + infoWidth = 300) is exactly at mouseX (300), it fits without overlap.
         // Target y = mouseY + dy = 200 + 6 = 206.
         assert.deepEqual(offset, {x: 0, y: 206});
       });

    it('safely clamps without throwing if popover width exceeds parent width', () => {
      const offset = PerfUI.FlameChart.calculatePopoverOffset({
        mouseX: 100,
        mouseY: 100,
        parentWidth: 500,
        parentHeight: 500,
        infoWidth: 600,
        infoHeight: 100,
        offsetX: 10,
        offsetY: 6,
      });
      // Mouse is at mouseX = 100, mouseY = 100.
      // Popover width (600) is larger than parent width (500), so the standard upper clamp boundary (parentWidth - infoWidth = -100) is negative.
      // The function ensures the upper bound is at least 0, clamping the popover to x = 0.
      // In the second pass (pass = 1 / relaxed check), since the popover does not overlap the mouse vertically (popover y-span is [106, 206], which is below mouseY 100), it returns.
      // Target x = 0, y = 106.
      assert.deepEqual(offset, {x: 0, y: 106});
    });
  });
  describe('getEntryDimensions', () => {
    it('returns dimensions for a valid entry index and null for invalid index', () => {
      class TestFlameChartProvider extends FakeFlameChartProvider {
        override timelineData(): PerfUI.FlameChart.FlameChartTimelineData {
          return PerfUI.FlameChart.FlameChartTimelineData.create({
            entryLevels: [0, 1],
            entryTotalTimes: [100, 50],
            entryStartTimes: [0, 10],
            groups: [],
          });
        }
        override maxStackDepth(): number {
          return 2;
        }
      }
      const provider = new TestFlameChartProvider();
      const delegate = new MockFlameChartDelegate();
      chartInstance = new PerfUI.FlameChart.FlameChart(provider, delegate);
      renderChart(chartInstance);

      const validDimensions = chartInstance.getEntryDimensions(0);
      assert.isNotNull(validDimensions);
      assert.isTrue(validDimensions?.visible);
      assert.isTrue(validDimensions !== null && validDimensions.width >= 2);
      assert.isTrue(validDimensions !== null && validDimensions.height > 0);

      const invalidDimensions = chartInstance.getEntryDimensions(-1);
      assert.isNull(invalidDimensions);

      const outOfBoundsDimensions = chartInstance.getEntryDimensions(99999);
      assert.isNull(outOfBoundsDimensions);
    });

    it('returns null when entry is outside the visible viewport window', () => {
      class TestFlameChartProvider extends FakeFlameChartProvider {
        override timelineData(): PerfUI.FlameChart.FlameChartTimelineData {
          return PerfUI.FlameChart.FlameChartTimelineData.create({
            entryLevels: [0],
            entryTotalTimes: [100],
            entryStartTimes: [0],
            groups: [],
          });
        }
      }
      const provider = new TestFlameChartProvider();
      const delegate = new MockFlameChartDelegate();
      chartInstance = new PerfUI.FlameChart.FlameChart(provider, delegate);
      renderChart(chartInstance);

      chartInstance.setWindowTimes(500, 600);
      const dimensions = chartInstance.getEntryDimensions(0);
      assert.isNull(dimensions);
    });
  });
  it('does not transform empty entry colors when dimmed', () => {
    class UncoloredEntryProvider extends FakeFlameChartProvider {
      #timelineData = PerfUI.FlameChart.FlameChartTimelineData.create({
        entryLevels: [0, 0],
        entryStartTimes: [10.0, 60.0],
        entryTotalTimes: [40.0, 40.0],
        groups: [{
          name: 'Test Group' as Platform.UIString.LocalizedString,
          startLevel: 0,
          style: defaultGroupStyle,
          expanded: true,
        }],
      });

      override entryColor(entryIndex: number): string {
        return entryIndex === 0 ? '#ff0000' : '';
      }

      override timelineData(): PerfUI.FlameChart.FlameChartTimelineData|null {
        return this.#timelineData;
      }
    }

    const provider = new UncoloredEntryProvider();
    chartInstance = new PerfUI.FlameChart.FlameChart(provider, new MockFlameChartDelegate());
    renderChart(chartInstance);
    chartInstance.setWindowTimes(0, 100);

    // Verify normal state.
    assert.strictEqual(chartInstance.getColorForEntry(0), '#ff0000');
    assert.strictEqual(chartInstance.getColorForEntry(1), '');

    // Dim all entries (e.g. search filter active).
    chartInstance.enableDimming([0, 1], true, false);

    // Colored entry is converted to grayscale/dimmed, but uncolored entry remains empty string.
    assert.notStrictEqual(chartInstance.getColorForEntry(0), '#ff0000');
    assert.strictEqual(chartInstance.getColorForEntry(1), '');
  });

  it('caches event titles across panning and zooming and invalidates on reset, theme change, or DPR change', () => {
    class TitleCacheTestProvider extends FakeFlameChartProvider {
      #timelineData = PerfUI.FlameChart.FlameChartTimelineData.create({
        entryLevels: [0],
        entryStartTimes: [10.0],
        entryTotalTimes: [50.0],
        groups: [{
          name: 'Test Group' as Platform.UIString.LocalizedString,
          startLevel: 0,
          style: defaultGroupStyle,
          expanded: true,
        }],
      });

      override entryTitle(_entryIndex: number): string {
        return 'Long Title That Exceeds Width And Gets Trimmed';
      }

      override timelineData(): PerfUI.FlameChart.FlameChartTimelineData|null {
        return this.#timelineData;
      }
    }

    const provider = new TitleCacheTestProvider();
    chartInstance = new PerfUI.FlameChart.FlameChart(provider, new MockFlameChartDelegate());
    renderWidgetInVbox(chartInstance, {width: 1000, height: 400});
    chartInstance.setWindowTimes(0, 100);
    chartInstance.update();

    // The initial draw populated the title cache. Now spy on entryTitle and canvas fillText.
    const entryTitleSpy = sinon.spy(provider, 'entryTitle');
    const context = chartInstance.getCanvas().getContext('2d');
    assert.isNotNull(context);
    const fillTextSpy = sinon.spy(context, 'fillText');

    // Pan horizontally across subpixel boundaries: cache hit, entryTitle not re-run.
    chartInstance.setWindowTimes(0.06, 100.06);
    chartInstance.update();
    sinon.assert.callCount(entryTitleSpy, 0);

    // Zooming in where the full title fits (maxBarWidth >= fullWidth): cache hit, entryTitle not re-run.
    fillTextSpy.resetHistory();
    chartInstance.setWindowTimes(0, 50);
    chartInstance.update();
    sinon.assert.callCount(entryTitleSpy, 0);
    sinon.assert.calledWith(fillTextSpy, 'Long Title That Exceeds Width And Gets Trimmed');

    // Zooming out so the bar is narrower than fullWidth trims from cached rawText without re-querying entryTitle.
    fillTextSpy.resetHistory();
    chartInstance.setWindowTimes(0, 1000);
    chartInstance.update();
    sinon.assert.callCount(entryTitleSpy, 0);
    sinon.assert.calledWithMatch(fillTextSpy, sinon.match((text: string) => text.includes('…')));

    // Reset clears the cache: next draw must re-fetch entryTitle.
    chartInstance.reset();
    chartInstance.setWindowTimes(0, 50);
    chartInstance.update();
    sinon.assert.callCount(entryTitleSpy, 1);

    // Theme change invalidates the cache because font metrics or styling may change.
    ThemeSupport.ThemeSupport.instance().dispatchEvent(new ThemeSupport.ThemeChangeEvent());
    chartInstance.update();
    sinon.assert.callCount(entryTitleSpy, 2);

    // DPR change invalidates the cache because subpixel font metrics may change.
    // Increment the existing devicePixelRatio to guarantee a change on high-DPI displays.
    sinon.stub(window, 'devicePixelRatio').value((window.devicePixelRatio || 1) + 1);
    chartInstance.update();
    sinon.assert.callCount(entryTitleSpy, 3);
  });

  it('does not query entryTitle for events that have no room for text', () => {
    class NarrowEntryProvider extends FakeFlameChartProvider {
      #timelineData = PerfUI.FlameChart.FlameChartTimelineData.create({
        entryLevels: [0, 0],
        entryStartTimes: [10.0, 20.0],
        // Entry 0 has maxBarWidth <= 0; Entry 1 has barWidth = 15px (maxBarWidth = 7px <= 10px).
        entryTotalTimes: [0.001, 1.5],
        groups: [{
          name: 'Test Group' as Platform.UIString.LocalizedString,
          startLevel: 0,
          style: defaultGroupStyle,
          expanded: true,
        }],
      });

      override entryTitle(_entryIndex: number): string {
        return 'Title';
      }

      override forceDecoration(_entryIndex: number): boolean {
        return true;
      }

      override timelineData(): PerfUI.FlameChart.FlameChartTimelineData|null {
        return this.#timelineData;
      }
    }

    const provider = new NarrowEntryProvider();
    const entryTitleSpy = sinon.spy(provider, 'entryTitle');
    chartInstance = new PerfUI.FlameChart.FlameChart(provider, new MockFlameChartDelegate());
    renderWidgetInVbox(chartInstance, {width: 1000, height: 400});
    chartInstance.setWindowTimes(0, 100);
    chartInstance.update();

    // Neither entry has room for text (maxBarWidth <= 10), so entryTitle is not called.
    sinon.assert.callCount(entryTitleSpy, 0);
  });

  it('does not reassign canvas dimensions or styles when dimensions have not changed', () => {
    const provider = new FakeProvider();
    chartInstance = new PerfUI.FlameChart.FlameChart(provider, new MockFlameChartDelegate());
    renderWidgetInVbox(chartInstance, {width: 1000, height: 400});

    sinon.stub(window, 'devicePixelRatio').value(1.25);
    chartInstance.update();

    const canvas = chartInstance.contentElement.querySelector('canvas')!;
    const widthSetterSpy = sinon.spy(HTMLCanvasElement.prototype, 'width', ['set']);
    const heightSetterSpy = sinon.spy(HTMLCanvasElement.prototype, 'height', ['set']);

    let styleWidthSetCount = 0;
    let styleHeightSetCount = 0;
    let currentWidth = canvas.style.width;
    let currentHeight = canvas.style.height;
    Object.defineProperty(canvas.style, 'width', {
      get: () => currentWidth,
      set: (val: string) => {
        styleWidthSetCount++;
        currentWidth = val;
      },
      configurable: true,
    });
    Object.defineProperty(canvas.style, 'height', {
      get: () => currentHeight,
      set: (val: string) => {
        styleHeightSetCount++;
        currentHeight = val;
      },
      configurable: true,
    });

    chartInstance.update();

    sinon.assert.callCount(widthSetterSpy.set, 0);
    sinon.assert.callCount(heightSetterSpy.set, 0);
    assert.strictEqual(styleWidthSetCount, 0);
    assert.strictEqual(styleHeightSetCount, 0);

    const container = chartInstance.element.parentElement!;
    container.style.width = '1200px';
    container.style.height = '500px';
    chartInstance.onResize();
    chartInstance.update();

    sinon.assert.callCount(widthSetterSpy.set, 1);
    sinon.assert.callCount(heightSetterSpy.set, 1);
    assert.strictEqual(styleWidthSetCount, 1);
    assert.strictEqual(styleHeightSetCount, 1);
  });

  it('caches truncated track header names and invalidates on resize or devicePixelRatio change', () => {
    let nameAccessCount = 0;
    class HeaderCacheProvider extends FakeFlameChartProvider {
      #timelineData = PerfUI.FlameChart.FlameChartTimelineData.create({
        entryLevels: [0],
        entryStartTimes: [10.0],
        entryTotalTimes: [50.0],
        groups: [{
          get name() {
            nameAccessCount++;
            return 'Very Long Header Track Name That Will Be Middle Truncated' as Platform.UIString.LocalizedString;
          },
          startLevel: 0,
          style: defaultGroupStyle,
          expanded: true,
        }],
      });

      override timelineData(): PerfUI.FlameChart.FlameChartTimelineData|null {
        return this.#timelineData;
      }
    }

    const provider = new HeaderCacheProvider();
    chartInstance = new PerfUI.FlameChart.FlameChart(provider, new MockFlameChartDelegate());
    renderWidgetInVbox(chartInstance, {width: 200, height: 400});
    chartInstance.setWindowTimes(0, 100);
    chartInstance.update();

    // Initial draw evaluated group.name once to truncate and cache it.
    assert.strictEqual(nameAccessCount, 1);

    // Redraw with identical container width: uses cached header name without re-accessing group.name.
    chartInstance.update();
    assert.strictEqual(nameAccessCount, 1);

    // Resizing container width invalidates #urlTruncations cache: re-evaluates group.name.
    const container = chartInstance.element.parentElement!;
    container.style.width = '300px';
    chartInstance.onResize();
    chartInstance.update();
    assert.strictEqual(nameAccessCount, 2);

    // DPR change with an unchanged container width invalidates #urlTruncations cache: re-evaluates group.name.
    // Increment the existing devicePixelRatio to guarantee a change on high-DPI displays.
    sinon.stub(window, 'devicePixelRatio').value((window.devicePixelRatio || 1) + 1);
    chartInstance.update();
    assert.strictEqual(nameAccessCount, 3);
  });

  it('does not batch or fill generic rectangles for entries with an empty color', () => {
    class UncoloredEntryProvider extends FakeFlameChartProvider {
      #timelineData = PerfUI.FlameChart.FlameChartTimelineData.create({
        entryLevels: [0, 0],
        entryStartTimes: [10.0, 60.0],
        entryTotalTimes: [40.0, 40.0],
        groups: [{
          name: 'Test Group' as Platform.UIString.LocalizedString,
          startLevel: 0,
          style: defaultGroupStyle,
          expanded: true,
        }],
      });

      override entryColor(entryIndex: number): string {
        // Entry 0 has a valid color, Entry 1 has no background color (like a screenshot).
        return entryIndex === 0 ? '#ff0000' : '';
      }

      override timelineData(): PerfUI.FlameChart.FlameChartTimelineData|null {
        return this.#timelineData;
      }
    }

    const provider = new UncoloredEntryProvider();
    chartInstance = new PerfUI.FlameChart.FlameChart(provider, new MockFlameChartDelegate());
    renderWidgetInVbox(chartInstance, {width: 1000, height: 400});
    chartInstance.setWindowTimes(0, 100);

    const fillStyleSetter = sinon.spy(CanvasRenderingContext2D.prototype, 'fillStyle', ['set']);
    const fillSpy = sinon.spy(CanvasRenderingContext2D.prototype, 'fill');

    chartInstance.update();

    // Exactly one batch of events (the colored entry) should be filled.
    sinon.assert.calledOnce(fillSpy);

    const calls = fillStyleSetter.set.getCalls();
    const assignedColors = calls.map(c => c.args[0]);
    assert.isTrue(assignedColors.includes('#ff0000'));
    assert.isFalse(assignedColors.includes(''));
  });

  it('only invokes drawOverride for entries inside the visible viewport', () => {
    const drawOverrideSpies = [
      sinon.spy((_ctx, x, _y, width) => ({x, width})),  // 0: off-screen left
      sinon.spy((_ctx, x, _y, width) => ({x, width})),  // 1: visible
      sinon.spy((_ctx, x, _y, width) => ({x, width})),  // 2: off-screen right
      sinon.spy((_ctx, x, _y, width) => ({x, width})),  // 3: off-screen below vertically
      sinon.spy((_ctx, x, _y, width) => ({x, width})),  // 4: inside collapsed group
      sinon.spy((_ctx, x, _y, width) => ({x, width})),  // 5: inside hidden group
    ] as Array<sinon.SinonSpy&PerfUI.FlameChart.DrawOverride>;

    class DrawOverrideViewportProvider extends FakeFlameChartProvider {
      #timelineData = PerfUI.FlameChart.FlameChartTimelineData.create({
        // 30 levels in group 0 (each 17px -> level 29 is > 400px tall), 1 in collapsed group 1, 1 in hidden group 2.
        entryLevels: [0, 0, 0, 29, 30, 31],
        entryStartTimes: [0, 120, 300, 120, 120, 120],
        entryTotalTimes: [20, 40, 20, 40, 40, 40],
        groups:
            [
              {
                name: 'Expanded Group' as Platform.UIString.LocalizedString,
                startLevel: 0,
                style: {...defaultGroupStyle, collapsible: PerfUI.FlameChart.GroupCollapsibleState.ALWAYS},
                expanded: true,
              },
              {
                name: 'Collapsed Group' as Platform.UIString.LocalizedString,
                startLevel: 30,
                style: {...defaultGroupStyle, collapsible: PerfUI.FlameChart.GroupCollapsibleState.ALWAYS},
                expanded: false,
              },
              {
                name: 'Hidden Group' as Platform.UIString.LocalizedString,
                startLevel: 31,
                style: {...defaultGroupStyle, collapsible: PerfUI.FlameChart.GroupCollapsibleState.ALWAYS},
                expanded: true,
                hidden: true,
              },
            ],
      });

      override maxStackDepth(): number {
        return 32;
      }

      getDrawOverride(entryIndex: number): PerfUI.FlameChart.DrawOverride|undefined {
        return drawOverrideSpies[entryIndex];
      }

      override timelineData(): PerfUI.FlameChart.FlameChartTimelineData|null {
        return this.#timelineData;
      }
    }

    const provider = new DrawOverrideViewportProvider();
    chartInstance = new PerfUI.FlameChart.FlameChart(provider, new MockFlameChartDelegate());
    renderWidgetInVbox(chartInstance, {width: 1000, height: 150});
    chartInstance.setWindowTimes(100, 200);
    chartInstance.update();

    sinon.assert.callCount(drawOverrideSpies[0], 0);
    sinon.assert.callCount(drawOverrideSpies[1], 1);
    sinon.assert.callCount(drawOverrideSpies[2], 0);
    sinon.assert.callCount(drawOverrideSpies[3], 0);
    sinon.assert.callCount(drawOverrideSpies[4], 0);
    sinon.assert.callCount(drawOverrideSpies[5], 0);

    // Panning to include entry 0 invokes its drawOverride and skips entry 1.
    chartInstance.setWindowTimes(0, 100);
    chartInstance.update();
    sinon.assert.callCount(drawOverrideSpies[0], 1);
    sinon.assert.callCount(drawOverrideSpies[1], 1);
  });

  it('clears search result popover state on reset', () => {
    class SearchPopoverProvider extends FakeFlameChartProvider {
      override timelineData(): PerfUI.FlameChart.FlameChartTimelineData {
        return PerfUI.FlameChart.FlameChartTimelineData.create({
          entryLevels: [0],
          entryTotalTimes: [10],
          entryStartTimes: [10],
          groups: [{
            name: 'Test Group' as Platform.UIString.LocalizedString,
            startLevel: 0,
            style: defaultGroupStyle,
            expanded: true,
          }],
        });
      }

      override preparePopoverElement(entryIndex: number): Element|null {
        const element = document.createElement('div');
        element.textContent = `Entry ${entryIndex}`;
        return element;
      }
    }

    const provider = new SearchPopoverProvider();
    chartInstance = new PerfUI.FlameChart.FlameChart(provider, new MockFlameChartDelegate());
    renderWidgetInVbox(chartInstance, {width: 400, height: 150});
    chartInstance.setWindowTimes(0, 100);
    chartInstance.update();

    chartInstance.showPopoverForSearchResult(0);
    assert.strictEqual(chartInstance.getPopoverElementForTest().innerText, 'Entry 0');

    const preparePopoverSpy = sinon.spy(provider, 'preparePopoverElement');
    chartInstance.reset();
    assert.strictEqual(chartInstance.getPopoverElementForTest().innerText, '');

    chartInstance.setWindowTimes(0, 100);
    chartInstance.update();
    sinon.assert.notCalled(preparePopoverSpy);
    assert.strictEqual(chartInstance.getPopoverElementForTest().innerText, '');

    // Subsequent popovers for the same entry index must not hit a stale cache entry.
    chartInstance.showPopoverForSearchResult(0);
    sinon.assert.calledOnceWithExactly(preparePopoverSpy, 0);
    assert.strictEqual(chartInstance.getPopoverElementForTest().innerText, 'Entry 0');
  });

  it('offsets the track configuration confirm button only when the vertical scrollbar is visible', () => {
    class TrackConfigurationProvider extends FakeProvider {
      override hasTrackConfigurationMode(): boolean {
        return true;
      }
    }

    const provider = new TrackConfigurationProvider();
    chartInstance = new PerfUI.FlameChart.FlameChart(provider, new MockFlameChartDelegate());
    renderWidgetInVbox(chartInstance, {width: 600, height: 400});
    chartInstance.setWindowTimes(0, 100);
    chartInstance.update();
    chartInstance.update();
    chartInstance.enterTrackConfigurationMode();

    assert.isFalse(chartInstance.verticalScrollBarVisible());
    const confirmButton = chartInstance.contentElement.querySelector<HTMLElement>('.flame-chart-edit-confirm');
    assert.isNotNull(confirmButton);
    assert.strictEqual(window.getComputedStyle(confirmButton).right, '12px');

    chartInstance.alwaysShowVerticalScroll();
    chartInstance.update();
    assert.isTrue(chartInstance.verticalScrollBarVisible());
    assert.strictEqual(window.getComputedStyle(confirmButton).right, '28px');
  });

  it('replaces the default popover element via tooltipElement setter', () => {
    chartInstance = new PerfUI.FlameChart.FlameChart(new FakeProvider(), new MockFlameChartDelegate());
    const defaultPopover = chartInstance.getPopoverElementForTest();
    assert.isNotNull(defaultPopover.parentElement);

    const customTooltip = document.createElement('div');
    chartInstance.tooltipElement = customTooltip;
    assert.strictEqual(chartInstance.getPopoverElementForTest(), customTooltip);
    assert.isNull(defaultPopover.parentElement);
  });

  it('preserves an external tooltip element in its parent when replaced', () => {
    const host = document.createElement('div');
    const firstTooltip = host.createChild('div');
    const secondTooltip = host.createChild('div');
    chartInstance = new PerfUI.FlameChart.FlameChart(new FakeProvider(), new MockFlameChartDelegate(),
                                                     {tooltipElement: firstTooltip});

    chartInstance.tooltipElement = secondTooltip;
    assert.strictEqual(chartInstance.getPopoverElementForTest(), secondTooltip);
    assert.strictEqual(firstTooltip.parentElement, host);
  });

  it('keeps the rendered popover intact when setting tooltipElement to the current element', () => {
    const provider = new FakeProvider();
    const preparePopoverStub = sinon.stub(provider, 'preparePopoverElement').callsFake(entryIndex => {
      const element = document.createElement('div');
      element.textContent = `Entry ${entryIndex}`;
      return element;
    });
    const host = document.createElement('div');
    const tooltip = host.createChild('div');
    chartInstance = new PerfUI.FlameChart.FlameChart(provider, new MockFlameChartDelegate(), {tooltipElement: tooltip});
    renderWidgetInVbox(chartInstance, {width: 400, height: 150});
    chartInstance.setWindowTimes(0, 100);
    chartInstance.update();
    chartInstance.showPopoverForSearchResult(0);
    const renderedChild = tooltip.firstElementChild;
    assert.strictEqual(tooltip.textContent, 'Entry 0');
    sinon.assert.calledOnce(preparePopoverStub);

    chartInstance.tooltipElement = tooltip;
    assert.strictEqual(tooltip.parentElement, host);
    assert.strictEqual(tooltip.textContent, 'Entry 0');
    assert.strictEqual(tooltip.firstElementChild, renderedChild);
    sinon.assert.calledOnce(preparePopoverStub);
  });

  it('renders the active search result popover into the new element after tooltipElement is replaced', () => {
    const provider = new FakeProvider();
    sinon.stub(provider, 'preparePopoverElement').callsFake(entryIndex => {
      const element = document.createElement('div');
      element.textContent = `Entry ${entryIndex}`;
      return element;
    });
    chartInstance = new PerfUI.FlameChart.FlameChart(provider, new MockFlameChartDelegate());
    renderWidgetInVbox(chartInstance, {width: 400, height: 150});
    chartInstance.setWindowTimes(0, 100);
    chartInstance.update();
    chartInstance.showPopoverForSearchResult(0);
    const defaultPopover = chartInstance.getPopoverElementForTest();
    assert.strictEqual(defaultPopover.textContent, 'Entry 0');

    const customTooltip = document.createElement('div');
    chartInstance.tooltipElement = customTooltip;
    assert.strictEqual(customTooltip.textContent, 'Entry 0');
    assert.strictEqual(defaultPopover.textContent, '');
  });
});

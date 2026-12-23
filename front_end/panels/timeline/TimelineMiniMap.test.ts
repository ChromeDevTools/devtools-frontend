// Copyright 2023 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Trace from '../../models/trace/trace.js';
import * as TraceBounds from '../../services/trace_bounds/trace_bounds.js';
import {assertNoAxeViolations} from '../../testing/AxeHelpers.js';
import {assertScreenshot, raf, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {setupSettingsHooks} from '../../testing/SettingsHelpers.js';
import {getMainThread} from '../../testing/TraceHelpers.js';
import {TraceLoader} from '../../testing/TraceLoader.js';
import {checkForPendingActivity} from '../../testing/TrackAsyncOperations.js';
import {createViewFunctionStub} from '../../testing/ViewFunctionHelpers.js';
import * as UI from '../../ui/legacy/legacy.js';
import * as Lit from '../../ui/lit/lit.js';

import * as TimelineComponents from './components/components.js';
import * as Timeline from './timeline.js';

const {html, render} = Lit;
const {widget} = UI.Widget;

describe('TimelineMiniMap', function() {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  afterEach(() => {
    Timeline.ModificationsManager.ModificationsManager.reset();
  });
  async function renderMiniMapForScreenshot(parsedTrace: Trace.TraceModel.ParsedTrace): Promise<void> {
    const container = document.createElement('div');
    container.style.flex = 'none';
    container.style.display = 'flex';
    container.style.position = 'relative';
    container.style.width = '600px';
    container.style.height = '200px';
    container.innerHTML = `<style>${UI.inspectorCommonStyles}</style>`;
    renderElementIntoDOM(container);

    const minimap = new Timeline.TimelineMiniMap.TimelineMiniMap();
    minimap.markAsRoot();
    minimap.show(container);
    minimap.setData({
      parsedTrace,
      settings: {
        showMemory: true,
        showScreenshots: true,
      },
    });
    // Now we can zoom into the main thread activity; this means the resize handles are
    // not both on the edge of the screen, so it's a more representative screenshot.
    const mainThread = getMainThread(parsedTrace.data.Renderer);
    const zoomedWindow = Trace.Extras.MainThreadActivity.calculateWindow(
        parsedTrace.data.Meta.traceBounds,
        mainThread.entries,
    );
    TraceBounds.TraceBounds.BoundsManager.instance().setTimelineVisibleWindow(zoomedWindow);
    await raf();
  }

  it('always shows the responsiveness, CPU activity and network panel', async function() {
    const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev.json.gz');

    const container = document.createElement('div');
    renderElementIntoDOM(container);

    const minimap = new Timeline.TimelineMiniMap.TimelineMiniMap();
    minimap.markAsRoot();
    minimap.show(container);

    minimap.setData({
      parsedTrace,
      settings: {
        showMemory: false,
        showScreenshots: false,
      },
    });

    await raf();
    assert.exists(container.querySelector('#timeline-overview-responsiveness'));
    assert.exists(container.querySelector('#timeline-overview-cpu-activity'));
    assert.exists(container.querySelector('#timeline-overview-network'));
    assert.isNull(container.querySelector('#timeline-overview-filmstrip'));
    assert.isNull(container.querySelector('#timeline-overview-memory'));
  });

  it('shows memory and screenshots when configured to be visible', async function() {
    const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev.json.gz');
    await renderMiniMapForScreenshot(parsedTrace);
    await assertScreenshot('timeline/minimap_with_memory_and_screenshots.png');
  });

  it('highlights long tasks in red', async function() {
    const parsedTrace = await TraceLoader.traceEngine(this, 'one-second-interaction.json.gz');
    await renderMiniMapForScreenshot(parsedTrace);
    await assertScreenshot('timeline/minimap_long_task.png');
  });

  it('creates the first breadcrumb', async function() {
    const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev.json.gz', {withModificationsManager: true});

    const container = document.createElement('div');
    renderElementIntoDOM(container);

    const minimap = new Timeline.TimelineMiniMap.TimelineMiniMap();
    minimap.markAsRoot();
    minimap.show(container);

    minimap.setData({
      parsedTrace,
      settings: {
        showMemory: true,
        showScreenshots: true,
      },
    });

    await raf();

    if (!minimap.breadcrumbs) {
      throw new Error('The MiniMap unexpectedly did not create any breadcrumbs');
    }

    assert.lengthOf(TimelineComponents.Breadcrumbs.flattenBreadcrumbs(minimap.breadcrumbs.initialBreadcrumb), 1);
    assert.deepEqual(minimap.breadcrumbs.initialBreadcrumb, {window: parsedTrace.data.Meta.traceBounds, child: null});
  });

  it('stores breadcrumbs to be serialized', async function() {
    const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev.json.gz', {withModificationsManager: true});
    const minimap = new Timeline.TimelineMiniMap.TimelineMiniMap();
    minimap.setData({
      parsedTrace,
      settings: {
        showMemory: true,
        showScreenshots: true,
      },
    });
    const entireTraceBounds = parsedTrace.data.Meta.traceBounds;
    const newBounds = {
      ...entireTraceBounds,
      min: Trace.Types.Timing.Micro((entireTraceBounds.max + entireTraceBounds.min) / 2),
    };
    minimap.breadcrumbs?.add(newBounds);
    const serializableModifications = Timeline.ModificationsManager.ModificationsManager.activeManager()?.toJSON();
    assert.deepEqual(
        serializableModifications?.initialBreadcrumb.child,
        {window: {min: 1020035455504, max: 1020036087961, range: 1264914}, child: null} as Trace.Types.File.Breadcrumb);
  });

  it('passes overview data and breadcrumbs to the view and clears them on setData(null)', async function() {
    const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev.json.gz', {withModificationsManager: true});
    const view = createViewFunctionStub(Timeline.TimelineMiniMap.TimelineMiniMap);
    const minimap = new Timeline.TimelineMiniMap.TimelineMiniMap(view);

    const initialInput = await view.nextInput;
    assert.isNull(initialInput.data);
    assert.isNull(initialInput.initialBreadcrumb);
    assert.isNull(initialInput.activeBreadcrumb);

    minimap.setData({
      parsedTrace,
      settings: {
        showMemory: true,
        showScreenshots: true,
      },
    });
    const updatedInput = await view.nextInput;
    assert.strictEqual(updatedInput.data?.parsedTrace, parsedTrace);
    assert.isNotNull(updatedInput.initialBreadcrumb);
    assert.isNotNull(updatedInput.activeBreadcrumb);

    minimap.setData(null);
    const clearedInput = await view.nextInput;
    assert.isNull(clearedInput.data);
    assert.isNull(clearedInput.initialBreadcrumb);
    assert.isNull(clearedInput.activeBreadcrumb);
    assert.isNull(minimap.breadcrumbs);
  });

  it('skips redundant updates when data is unchanged', async function() {
    const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev.json.gz', {withModificationsManager: true});
    const view = createViewFunctionStub(Timeline.TimelineMiniMap.TimelineMiniMap);
    const minimap = new Timeline.TimelineMiniMap.TimelineMiniMap(view);
    await view.nextInput;
    sinon.assert.calledOnce(view);

    minimap.data = null;
    await UI.Widget.Widget.allUpdatesComplete;
    sinon.assert.calledOnce(view);

    minimap.data = {
      parsedTrace,
      settings: {
        showMemory: true,
        showScreenshots: true,
      },
    };
    await view.nextInput;
    sinon.assert.calledTwice(view);

    minimap.data = {
      parsedTrace,
      settings: {
        showMemory: true,
        showScreenshots: true,
      },
    };
    await UI.Widget.Widget.allUpdatesComplete;
    sinon.assert.calledTwice(view);

    minimap.data = {
      parsedTrace,
      settings: {
        showMemory: false,
        showScreenshots: true,
      },
    };
    await view.nextInput;
    sinon.assert.calledThrice(view);
  });

  it('restores overview controls when setData is called after reset with the same data', async function() {
    const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev.json.gz');
    const minimap = renderElementIntoDOM(new Timeline.TimelineMiniMap.TimelineMiniMap());

    const data = {
      parsedTrace,
      settings: {
        showMemory: false,
        showScreenshots: false,
      },
    };
    minimap.setData(data);
    await raf();
    assert.lengthOf(minimap.getControls(), 3);

    minimap.reset();
    assert.lengthOf(minimap.getControls(), 0);

    minimap.setData(data);
    await raf();
    assert.lengthOf(minimap.getControls(), 3);
  });

  it('clears trace state in ViewInput on reset', async function() {
    const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev.json.gz', {withModificationsManager: true});
    const view = createViewFunctionStub(Timeline.TimelineMiniMap.TimelineMiniMap);
    const minimap = new Timeline.TimelineMiniMap.TimelineMiniMap(view);
    await view.nextInput;

    minimap.setData({
      parsedTrace,
      settings: {
        showMemory: true,
        showScreenshots: true,
      },
    });
    minimap.highlightBounds(parsedTrace.data.Meta.traceBounds, true);
    const populatedInput = await view.nextInput;
    assert.strictEqual(populatedInput.data?.parsedTrace, parsedTrace);
    assert.isDefined(populatedInput.bounds);
    assert.isDefined(populatedInput.windowTimes);
    assert.deepEqual(populatedInput.highlightedBounds, {bounds: parsedTrace.data.Meta.traceBounds, withBracket: true});
    assert.isNotNull(populatedInput.initialBreadcrumb);
    assert.isNotNull(populatedInput.activeBreadcrumb);

    minimap.reset();
    const resetInput = await view.nextInput;
    assert.isNull(resetInput.data);
    assert.isUndefined(resetInput.bounds);
    assert.isUndefined(resetInput.windowTimes);
    assert.isNull(resetInput.highlightedBounds);
    assert.isNull(resetInput.initialBreadcrumb);
    assert.isNull(resetInput.activeBreadcrumb);
    assert.isNull(minimap.breadcrumbs);
  });

  it('uses the active breadcrumb rather than the leaf breadcrumb when setting data', async function() {
    const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev.json.gz', {withModificationsManager: true});
    const manager = Timeline.ModificationsManager.ModificationsManager.activeManager();
    assert.exists(manager);
    const breadcrumbs = manager.getTimelineBreadcrumbs();
    const entireTraceBounds = parsedTrace.data.Meta.traceBounds;
    const childBounds = {
      ...entireTraceBounds,
      min: Trace.Types.Timing.Micro((entireTraceBounds.max + entireTraceBounds.min) / 2),
    };
    const childBreadcrumb = breadcrumbs.add(childBounds);
    breadcrumbs.setActiveBreadcrumb(breadcrumbs.initialBreadcrumb,
                                    {removeChildBreadcrumbs: false, updateVisibleWindow: true});
    assert.strictEqual(breadcrumbs.initialBreadcrumb.child, childBreadcrumb);

    const view = createViewFunctionStub(Timeline.TimelineMiniMap.TimelineMiniMap);
    const minimap = new Timeline.TimelineMiniMap.TimelineMiniMap(view);
    await view.nextInput;

    minimap.setData({
      parsedTrace,
      settings: {
        showMemory: false,
        showScreenshots: false,
      },
    });
    const updatedInput = await view.nextInput;
    assert.strictEqual(updatedInput.initialBreadcrumb, breadcrumbs.initialBreadcrumb);
    assert.strictEqual(updatedInput.activeBreadcrumb, breadcrumbs.initialBreadcrumb);
  });
});

describe('TimelineMiniMap styling', function() {
  setupLocaleHooks();
  setupSettingsHooks();
  setupRuntimeHooks();

  afterEach(() => {
    Timeline.ModificationsManager.ModificationsManager.reset();
  });

  it('hides the minimap when no trace is active', async () => {
    const minimap = new Timeline.TimelineMiniMap.TimelineMiniMap();
    renderElementIntoDOM(minimap, {includeCommonStyles: true, width: 600, height: 200});
    await UI.Widget.Widget.allUpdatesComplete;

    assert.isTrue(minimap.contentElement.classList.contains('no-trace-active'));
    assert.strictEqual(getComputedStyle(minimap.contentElement).display, 'none');
  });

  it('renders highlighted bounds and bracket overlay', async function() {
    const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev.json.gz');
    const minimap = new Timeline.TimelineMiniMap.TimelineMiniMap();
    renderElementIntoDOM(minimap, {includeCommonStyles: true, width: 600, height: 200});

    minimap.setData({
      parsedTrace,
      settings: {
        showMemory: true,
        showScreenshots: true,
      },
    });
    const mainThread = getMainThread(parsedTrace.data.Renderer);
    const zoomedWindow = Trace.Extras.MainThreadActivity.calculateWindow(
        parsedTrace.data.Meta.traceBounds,
        mainThread.entries,
    );
    TraceBounds.TraceBounds.BoundsManager.instance().setTimelineVisibleWindow(zoomedWindow);
    await UI.Widget.Widget.allUpdatesComplete;
    minimap.highlightBounds(zoomedWindow, true);
    await UI.Widget.Widget.allUpdatesComplete;
    await raf();

    await assertScreenshot('timeline/minimap_highlighted_bounds.png');
  });

  it('renders breadcrumbs above the overview pane', async function() {
    const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev.json.gz', {withModificationsManager: true});
    const minimap = new Timeline.TimelineMiniMap.TimelineMiniMap();
    renderElementIntoDOM(minimap, {includeCommonStyles: true, width: 600, height: 200});

    minimap.setData({
      parsedTrace,
      settings: {
        showMemory: true,
        showScreenshots: true,
      },
    });
    const mainThread = getMainThread(parsedTrace.data.Renderer);
    const zoomedWindow = Trace.Extras.MainThreadActivity.calculateWindow(
        parsedTrace.data.Meta.traceBounds,
        mainThread.entries,
    );
    minimap.addBreadcrumb({
      startTime: Trace.Helpers.Timing.microToMilli(zoomedWindow.min),
      endTime: Trace.Helpers.Timing.microToMilli(zoomedWindow.max),
    });
    await UI.Widget.Widget.allUpdatesComplete;
    await raf();
    await raf();

    await assertScreenshot('timeline/minimap_with_breadcrumbs.png');
  });
});

describe('TimelineMiniMap accessibility', function() {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();

  afterEach(() => {
    Timeline.ModificationsManager.ModificationsManager.reset();
  });

  function renderMiniMapContainer(): UI.Widget.VBox {
    const container = renderElementIntoDOM(new UI.Widget.VBox(), {includeCommonStyles: true, width: 600, height: 200});
    container.element.style.position = 'relative';
    container.element.style.width = '100%';
    container.element.style.height = '100%';
    return container;
  }

  it('renders the timeline overview pane for a reload trace without accessibility violations', async function() {
    const parsedTrace = await TraceLoader.traceEngine(this, 'reload-and-trace-page.json.gz', {
      withModificationsManager: true,
    });
    // Start with an uninitialized BoundsManager to mirror TimelinePanel mounting the minimap before
    // trace bounds are populated, then apply bounds and verify the overview pane renders cleanly.
    TraceBounds.TraceBounds.BoundsManager.instance({forceNew: true});
    const host = renderMiniMapContainer();

    const renderMiniMap = (data: Timeline.TimelineMiniMap.OverviewData|null): void => {
      // clang-format off
      render(html`${widget(Timeline.TimelineMiniMap.TimelineMiniMap, {data})}`, host.contentElement);
      // clang-format on
    };

    renderMiniMap(null);
    await UI.Widget.Widget.allUpdatesComplete;
    assert.exists(host.contentElement.querySelector('.timeline-minimap.no-trace-active'));

    renderMiniMap({
      parsedTrace,
      settings: {
        showMemory: true,
        showScreenshots: true,
      },
    });
    await UI.Widget.Widget.allUpdatesComplete;

    TraceBounds.TraceBounds.BoundsManager.instance().resetWithNewBounds(parsedTrace.data.Meta.traceBounds);

    const {min, max, range} = parsedTrace.data.Meta.traceBounds;
    TraceBounds.TraceBounds.BoundsManager.instance().setTimelineVisibleWindow(
        Trace.Helpers.Timing.traceWindowFromMicroSeconds(
            Trace.Types.Timing.Micro(min + Math.round(range * 0.1)),
            Trace.Types.Timing.Micro(max - Math.round(range * 0.1)),
            ),
    );
    await UI.Widget.Widget.allUpdatesComplete;
    await checkForPendingActivity();

    const overviewPane = host.contentElement.querySelector('#timeline-overview-pane');
    assert.instanceOf(overviewPane, HTMLElement);
    const overviewRect = overviewPane.getBoundingClientRect();
    assert.isAbove(overviewRect.width, 0);
    assert.isAbove(overviewRect.height, 0);

    const overviewContainer = overviewPane.querySelector('#timeline-overview-container');
    assert.instanceOf(overviewContainer, HTMLElement);
    assert.strictEqual(overviewContainer.getAttribute('role'), 'group');
    assert.strictEqual(overviewContainer.getAttribute('aria-label'), 'Overview grid window');

    const sliders = overviewContainer.querySelectorAll('[role="slider"]');
    assert.lengthOf(sliders, 2);
    assert.strictEqual(sliders[0].getAttribute('aria-label'), 'Left resizer');
    assert.strictEqual(sliders[1].getAttribute('aria-label'), 'Right resizer');
    assert.isNotEmpty(sliders[0].getAttribute('aria-valuenow'));
    assert.isNotEmpty(sliders[1].getAttribute('aria-valuenow'));

    assert.isAbove(overviewPane.querySelectorAll('#timeline-overview-grid .resources-divider-label').length, 0);
    assert.isAbove(overviewPane.querySelectorAll('.resources-event-dividers > *').length, 0);
    assert.exists(overviewPane.querySelector('#timeline-overview-responsiveness'));
    assert.strictEqual(overviewPane.querySelector('#timeline-overview-cpu-activity .timeline-overview-strip-title')
                           ?.textContent?.trim(),
                       'CPU');
    assert.strictEqual(
        overviewPane.querySelector('#timeline-overview-network .timeline-overview-strip-title')?.textContent?.trim(),
        'NET');
    assert.exists(overviewPane.querySelector('#timeline-overview-filmstrip'));
    const memoryStrip = overviewPane.querySelector('#timeline-overview-memory');
    assert.exists(memoryStrip);
    assert.strictEqual(memoryStrip.querySelector('.timeline-overview-strip-title')?.textContent?.trim(), 'HEAP');
    assert.isNotEmpty(memoryStrip.querySelector('.memory-graph-label')?.textContent?.trim());

    await assertNoAxeViolations(overviewPane);
  });

  it('renders breadcrumbs and highlighted bounds in the overview container without accessibility violations',
     async function() {
       const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev.json.gz', {withModificationsManager: true});
       const host = renderMiniMapContainer();
       render(html`${widget(Timeline.TimelineMiniMap.TimelineMiniMap, {
                data: {
                  parsedTrace,
                  settings: {
                    showMemory: true,
                    showScreenshots: true,
                  },
                },
              })}`,
              host.contentElement);
       await UI.Widget.Widget.allUpdatesComplete;

       const widgetEl =
           host.contentElement.querySelector<UI.Widget.WidgetElement<Timeline.TimelineMiniMap.TimelineMiniMap>>(
               'devtools-widget');
       const minimap = widgetEl?.getWidget();
       assert.instanceOf(minimap, Timeline.TimelineMiniMap.TimelineMiniMap);

       const {min} = parsedTrace.data.Meta.traceBounds;
       const shortWindow = Trace.Helpers.Timing.traceWindowFromMicroSeconds(
           min,
           Trace.Types.Timing.Micro(min + 150_000),
       );
       minimap.addBreadcrumb({
         startTime: Trace.Helpers.Timing.microToMilli(shortWindow.min),
         endTime: Trace.Helpers.Timing.microToMilli(shortWindow.max),
       });
       minimap.highlightBounds(shortWindow, true);
       await UI.Widget.Widget.allUpdatesComplete;
       await checkForPendingActivity();

       const overviewPane = host.contentElement.querySelector('#timeline-overview-pane');
       assert.instanceOf(overviewPane, HTMLElement);
       const svg = overviewPane.querySelector('svg.timeline-minimap-dim-highlight-svg');
       assert.exists(svg);
       assert.isFalse(svg.hasAttribute('hidden'));
       assert.exists(host.contentElement.querySelector('.breadcrumbs.visible'));

       await assertNoAxeViolations(host.contentElement);
     });
});

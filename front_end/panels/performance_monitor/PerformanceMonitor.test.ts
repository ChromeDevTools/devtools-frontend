// Copyright 2022 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import type * as Common from '../../core/common/common.js';
import * as SDK from '../../core/sdk/sdk.js';
import {assertNoAxeViolations} from '../../testing/AxeHelpers.js';
import {doubleRaf, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {createTarget} from '../../testing/EnvironmentHelpers.js';
import {expectCall} from '../../testing/ExpectStubCall.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {MockCDPConnection} from '../../testing/MockCDPConnection.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {createViewFunctionStub} from '../../testing/ViewFunctionHelpers.js';
import * as ThemeSupport from '../../ui/legacy/theme_support/theme_support.js';

import * as PerformanceMonitor from './performance_monitor.js';

describe('PerformanceMonitor', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  let target: SDK.Target.Target;
  let performanceMonitor: PerformanceMonitor.PerformanceMonitor.PerformanceMonitorImpl;

  beforeEach(() => {
    const tabTarget = createTarget({type: SDK.Target.Type.TAB});
    createTarget({parentTarget: tabTarget, subtype: 'prerender'});
    target = createTarget({parentTarget: tabTarget});
  });
  afterEach(() => {
    performanceMonitor.detach();
  });

  it('updates metrics', async () => {
    const getMetrics = sinon.stub(target.performanceAgent(), 'invoke_getMetrics');
    const view = createViewFunctionStub(PerformanceMonitor.PerformanceMonitor.PerformanceMonitorImpl);
    performanceMonitor = new PerformanceMonitor.PerformanceMonitor.PerformanceMonitorImpl(0, view);
    renderElementIntoDOM(performanceMonitor);

    assert.isUndefined((await view.nextInput).metrics);
    await expectCall(getMetrics, {fakeFn: () => Promise.resolve({metrics: [{name: 'LayoutCount', value: 42}]})});
    await expectCall(getMetrics, {fakeFn: () => Promise.resolve({metrics: [{name: 'LayoutCount', value: 84}]})});
    assert.isNotEmpty((await view.nextInput).metrics);
  });

  it('starts polling when shown and stops when hidden', async () => {
    const clock = sinon.useFakeTimers({toFake: ['setInterval', 'clearInterval']});
    const getMetrics = sinon.stub(target.performanceAgent(), 'invoke_getMetrics');
    const view = createViewFunctionStub(PerformanceMonitor.PerformanceMonitor.PerformanceMonitorImpl);
    performanceMonitor = new PerformanceMonitor.PerformanceMonitor.PerformanceMonitorImpl(10, view);
    const model = target.model(SDK.PerformanceMetricsModel.PerformanceMetricsModel);
    assert.exists(model);
    const modelEnableSpy = sinon.spy(model, 'enable');
    const modelDisableSpy = sinon.spy(model, 'disable');

    performanceMonitor.markAsRoot();
    renderElementIntoDOM(performanceMonitor);

    // Starts polling when shown.
    const polled = expectCall(getMetrics, {fakeFn: () => Promise.resolve({metrics: [], getError: () => undefined})});
    await clock.tickAsync(10);
    await polled;
    sinon.assert.calledOnce(modelEnableSpy);

    performanceMonitor.detach();

    // Stops polling when hidden.
    getMetrics.resetHistory();
    await clock.tickAsync(20);
    sinon.assert.notCalled(getMetrics);
    sinon.assert.calledOnce(modelDisableSpy);

    renderElementIntoDOM(performanceMonitor);

    // Resumes polling when shown again.
    const polledAgain =
        expectCall(getMetrics, {fakeFn: () => Promise.resolve({metrics: [], getError: () => undefined})});
    await clock.tickAsync(10);
    await polledAgain;
    sinon.assert.calledTwice(modelEnableSpy);
  });

  it('updates chart visibility and height', async () => {
    const view = createViewFunctionStub(PerformanceMonitor.PerformanceMonitor.PerformanceMonitorImpl);
    performanceMonitor = new PerformanceMonitor.PerformanceMonitor.PerformanceMonitorImpl(0, view);
    renderElementIntoDOM(performanceMonitor);

    const {onMetricChanged, chartsInfo, height: initialHeight} = await view.nextInput;
    // From recalcChartHeight(): height = this.scaleHeight when no active charts.
    // scaleHeight is 16.
    assert.strictEqual(initialHeight, Math.ceil(16 * window.devicePixelRatio));

    const chartToActivate = chartsInfo[0].metrics[0].name;
    onMetricChanged(chartToActivate, true);

    const {height: heightAfterActivation} = await view.nextInput;
    // graphHeight is 90.
    assert.strictEqual(heightAfterActivation, Math.ceil((16 + 90) * window.devicePixelRatio));

    onMetricChanged(chartToActivate, false);
    const {height: heightAfterDeactivation} = await view.nextInput;
    assert.strictEqual(heightAfterDeactivation, initialHeight);
  });

  // Returns how often a theme change makes the performance monitor request an update.
  function countUpdatesOnThemeChange(): number {
    const requestUpdate = sinon.spy(performanceMonitor, 'requestUpdate');
    ThemeSupport.ThemeSupport.instance().dispatchEvent(new ThemeSupport.ThemeChangeEvent());
    requestUpdate.restore();
    return requestUpdate.callCount;
  }

  it('only handles theme changes while shown', () => {
    const view = createViewFunctionStub(PerformanceMonitor.PerformanceMonitor.PerformanceMonitorImpl);
    performanceMonitor = new PerformanceMonitor.PerformanceMonitor.PerformanceMonitorImpl(0, view);

    for (let i = 0; i < 3; ++i) {
      renderElementIntoDOM(performanceMonitor);
      assert.strictEqual(countUpdatesOnThemeChange(), 1);

      performanceMonitor.detach();
      assert.strictEqual(countUpdatesOnThemeChange(), 0);
    }
  });

  it('only handles theme changes while it has a model', () => {
    const view = createViewFunctionStub(PerformanceMonitor.PerformanceMonitor.PerformanceMonitorImpl);
    performanceMonitor = new PerformanceMonitor.PerformanceMonitor.PerformanceMonitorImpl(0, view);
    renderElementIntoDOM(performanceMonitor);
    assert.strictEqual(countUpdatesOnThemeChange(), 1);

    // Removing the model while shown makes the monitor call its own `willHide()`.
    const tabTarget = target.parentTarget();
    assert.exists(tabTarget);
    target.dispose('test');
    assert.strictEqual(countUpdatesOnThemeChange(), 0);

    // Adding a model while shown makes the monitor call its own `wasShown()`.
    target = createTarget({parentTarget: tabTarget});
    assert.strictEqual(countUpdatesOnThemeChange(), 1);

    performanceMonitor.detach();
    assert.strictEqual(countUpdatesOnThemeChange(), 0);
  });

  it('populates chart and indicator colors on initial show', async () => {
    performanceMonitor = new PerformanceMonitor.PerformanceMonitor.PerformanceMonitorImpl();
    renderElementIntoDOM(performanceMonitor);
    await doubleRaf();

    const indicatorValues = performanceMonitor.contentElement.querySelectorAll<HTMLElement>('.perfmon-indicator-value');
    assert.isNotEmpty(indicatorValues);
    for (const indicatorValue of indicatorValues) {
      assert.isNotEmpty(indicatorValue.style.color,
                        'Expected metric indicator to have a non-empty color on initial show');
    }
  });
});

describe('PerformanceMonitor accessibility', () => {
  setupLocaleHooks();
  setupRuntimeHooks();
  const env = setupGlobalTestUniverseHooks();

  it('has no axe accessibility violations when populated with performance metrics', async () => {
    const clock = sinon.useFakeTimers({toFake: ['setInterval', 'clearInterval']});
    const nowStub = sinon.stub(performance, 'now');
    nowStub.returns(100_500);
    let pollCount = 0;
    let enableCount = 0;
    let disableCount = 0;
    const connection = new MockCDPConnection([
      [
        'Performance.enable',
        () => {
          enableCount += 1;
          return {result: {}};
        },
      ],
      [
        'Performance.disable',
        () => {
          disableCount += 1;
          return {result: {}};
        },
      ],
      [
        'Performance.getMetrics',
        () => {
          pollCount += 1;
          return {
            result: {
              metrics: [
                {name: 'Timestamp', value: 100 + pollCount * 0.5},
                {name: 'TaskDuration', value: 1.5 + pollCount * 0.15},
                {name: 'ScriptDuration', value: 0.5 + pollCount * 0.05},
                {name: 'LayoutDuration', value: 0.2 + pollCount * 0.02},
                {name: 'RecalcStyleDuration', value: 0.3 + pollCount * 0.03},
                {name: 'JSHeapTotalSize', value: 16_000_000},
                {name: 'JSHeapUsedSize', value: 10_000_000},
                {name: 'Nodes', value: 420},
                {name: 'JSEventListeners', value: 18},
                {name: 'Documents', value: 3},
                {name: 'Frames', value: 2},
                {name: 'LayoutCount', value: 12 + pollCount * 2},
                {name: 'RecalcStyleCount', value: 24 + pollCount * 3},
              ],
            },
          };
        },
      ],
    ]);
    const target = env.universe.createTarget({connection});
    const metricsModel = target.model(SDK.PerformanceMetricsModel.PerformanceMetricsModel);
    assert.exists(metricsModel);

    const performanceMonitor = new PerformanceMonitor.PerformanceMonitor.PerformanceMonitorImpl(500);
    renderElementIntoDOM(performanceMonitor, {includeCommonStyles: true, width: 800, height: 600});
    await doubleRaf();

    assert.strictEqual(enableCount, 1);
    assert.strictEqual(pollCount, 0);

    // Drive two poll ticks deterministically so cumulative metric rates settle.
    await clock.tickAsync(500);
    nowStub.returns(101_000);
    await clock.tickAsync(500);
    nowStub.restore();
    assert.strictEqual(pollCount, 2);

    await doubleRaf();

    assert.isTrue(performanceMonitor.isShowing());
    const rect = performanceMonitor.element.getBoundingClientRect();
    assert.isAbove(rect.width, 0);
    assert.isAbove(rect.height, 0);

    const checkboxes = Array.from(
        performanceMonitor.contentElement.querySelectorAll('devtools-checkbox'),
    );
    assert.deepEqual(
        checkboxes.map(cb => cb.textContent?.trim() || cb.getLabelText()?.trim()),
        [
          'CPU usage',
          'JS heap size',
          'DOM nodes',
          'JS event listeners',
          'Documents',
          'Document frames',
          'Layouts / sec',
          'Style recalcs / sec',
        ],
    );
    assert.deepEqual(
        checkboxes.map(cb => cb.checked),
        [true, true, true, false, false, false, false, false],
    );
    for (const checkbox of checkboxes) {
      const cbRect = checkbox.getBoundingClientRect();
      assert.isAbove(cbRect.width, 0);
      assert.isAbove(cbRect.height, 0);
    }

    const indicatorValues = Array.from(
        performanceMonitor.contentElement.querySelectorAll<HTMLElement>('.perfmon-indicator-value'),
    );
    assert.deepEqual(
        indicatorValues.map(el => el.textContent?.trim()),
        ['30%', '16.0\u00a0MB', '420', '18', '3', '2', '4', '6'],
    );
    for (const indicatorValue of indicatorValues) {
      assert.isNotEmpty(indicatorValue.style.color);
    }

    const canvas = performanceMonitor.contentElement.querySelector<HTMLCanvasElement>('canvas');
    assert.isOk(canvas);
    assert.strictEqual(
        canvas.getAttribute('aria-label'),
        'Graphs displaying a real-time view of performance metrics',
    );
    assert.isAbove(canvas.width, 0);
    assert.strictEqual(canvas.height, Math.ceil((16 + 3 * 90) * window.devicePixelRatio));

    await assertNoAxeViolations(performanceMonitor.element);
    assert.strictEqual(pollCount, 2);

    performanceMonitor.detach(true);
    assert.strictEqual(disableCount, 1);
  });
});

describe('ControlPane', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  const chartsInfo: PerformanceMonitor.PerformanceMonitor.ChartInfo[] = [
    {
      title: 'Chart1' as unknown as Common.UIString.LocalizedString,
      metrics: [{name: 'Metric1', color: 'red'}],
    },
    {
      title: 'Chart2' as unknown as Common.UIString.LocalizedString,
      metrics: [{name: 'Metric2', color: 'blue'}],
    },
  ];

  it('renders indicators', async () => {
    const view = createViewFunctionStub(PerformanceMonitor.PerformanceMonitor.ControlPane);
    const controlPane = new PerformanceMonitor.PerformanceMonitor.ControlPane(document.createElement('div'), view);
    renderElementIntoDOM(controlPane);
    controlPane.chartsInfo = chartsInfo;
    const {chartsInfo: renderedChartsInfo} = await view.nextInput;
    assert.deepEqual(renderedChartsInfo.map(c => c.title), ['Chart1', 'Chart2']);
  });

  it('toggles charts', async () => {
    const view = createViewFunctionStub(PerformanceMonitor.PerformanceMonitor.ControlPane);
    const controlPane = new PerformanceMonitor.PerformanceMonitor.ControlPane(document.createElement('div'), view);
    renderElementIntoDOM(controlPane);

    const onMetricChanged = sinon.spy();
    controlPane.onMetricChanged = onMetricChanged;
    onMetricChanged.resetHistory();

    controlPane.chartsInfo = chartsInfo;
    const {onCheckboxChange} = await view.nextInput;

    const event = {target: {checked: true}} as unknown as Event;
    onCheckboxChange('Metric1', event);

    assert.isTrue(onMetricChanged.calledOnceWith('Metric1', true));

    const event2 = {target: {checked: false}} as unknown as Event;
    onCheckboxChange('Metric1', event2);
    sinon.assert.calledTwice(onMetricChanged);
    sinon.assert.calledWith(onMetricChanged.secondCall, 'Metric1', false);
  });

  it('updates metric values', async () => {
    const view = createViewFunctionStub(PerformanceMonitor.PerformanceMonitor.ControlPane);
    const controlPane = new PerformanceMonitor.PerformanceMonitor.ControlPane(document.createElement('div'), view);
    renderElementIntoDOM(controlPane);
    controlPane.chartsInfo = chartsInfo;
    await view.nextInput;

    controlPane.metrics = new Map([['Metric1', 42]]);
    const {metricValues} = await view.nextInput;
    assert.strictEqual(metricValues.get('Metric1'), 42);
  });
});

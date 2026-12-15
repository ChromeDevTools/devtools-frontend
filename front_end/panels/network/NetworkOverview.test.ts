// Copyright 2023 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import type * as Common from '../../core/common/common.js';
import type * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import {renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {createTarget} from '../../testing/EnvironmentHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import * as PerfUI from '../../ui/legacy/components/perf_ui/perf_ui.js';

import * as Network from './network.js';

describe('NetworkOverview', () => {
  setupGlobalTestUniverseHooks();
  let target: SDK.Target.Target;
  let networkOverview: Network.NetworkOverview.NetworkOverview;
  let calculator: sinon.SinonStubbedInstance<PerfUI.TimelineOverviewCalculator.TimelineOverviewCalculator>;

  beforeEach(() => {
    networkOverview = new Network.NetworkOverview.NetworkOverview();
    calculator = sinon.createStubInstance(PerfUI.TimelineOverviewCalculator.TimelineOverviewCalculator);
    networkOverview.setCalculator(calculator);
    target = createTarget();
  });

  const updatesOnEvent = <T extends keyof SDK.ResourceTreeModel.EventTypes>(
      event: Platform.TypeScriptUtilities.NoUnion<T>, inScope: boolean) => async () => {
    SDK.TargetManager.TargetManager.instance().setScopeTarget(inScope ? target : null);
    renderElementIntoDOM(networkOverview);
    const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
    assert.exists(resourceTreeModel);
    sinon.assert.notCalled(calculator.computePosition);
    resourceTreeModel.dispatchEventToListeners(
        event,
        ...[{loadTime: 42}] as Common.EventTarget.EventPayloadToRestParameters<SDK.ResourceTreeModel.EventTypes, T>);
    await networkOverview.updateComplete;
    assert.strictEqual(calculator.computePosition.called, inScope);
    networkOverview.detach();
  };

  it('updates on in scope load event', updatesOnEvent(SDK.ResourceTreeModel.Events.Load, true));
  it('does not update on out of scope load event', updatesOnEvent(SDK.ResourceTreeModel.Events.Load, false));
  it('updates on in scope DOM content load event', updatesOnEvent(SDK.ResourceTreeModel.Events.DOMContentLoaded, true));
  it('does not update on out of scope DOM content load event',
     updatesOnEvent(SDK.ResourceTreeModel.Events.DOMContentLoaded, false));

  it('defers sizing and update when shown with no recorded events', async () => {
    const updateSpy = sinon.spy(networkOverview, 'update');
    const resetCanvasSpy = sinon.spy(networkOverview, 'resetCanvas');

    renderElementIntoDOM(networkOverview);
    networkOverview.onResize();
    networkOverview.setHighlightedRequest(null);
    networkOverview.clearFilmStripFrame();
    networkOverview.reset();
    await networkOverview.updateComplete;

    sinon.assert.notCalled(calculator.setDisplayWidth);
    sinon.assert.notCalled(updateSpy);
    sinon.assert.notCalled(resetCanvasSpy);
    networkOverview.detach();
  });

  it('sizes and updates once an event arrives and on subsequent resize', async () => {
    SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
    const updateSpy = sinon.spy(networkOverview, 'update');
    const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
    assert.exists(resourceTreeModel);

    renderElementIntoDOM(networkOverview);
    sinon.assert.notCalled(calculator.setDisplayWidth);
    sinon.assert.notCalled(updateSpy);

    resourceTreeModel.dispatchEventToListeners(SDK.ResourceTreeModel.Events.Load, {resourceTreeModel, loadTime: 42});
    await networkOverview.updateComplete;

    sinon.assert.calledOnce(calculator.setDisplayWidth);
    sinon.assert.calledOnce(updateSpy);

    networkOverview.onResize();
    await networkOverview.updateComplete;

    sinon.assert.calledTwice(calculator.setDisplayWidth);
    sinon.assert.calledTwice(updateSpy);
    networkOverview.detach();
  });

  it('updates on wasShown when data was recorded while hidden', async () => {
    SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
    const updateSpy = sinon.spy(networkOverview, 'update');
    const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
    assert.exists(resourceTreeModel);

    resourceTreeModel.dispatchEventToListeners(SDK.ResourceTreeModel.Events.Load, {resourceTreeModel, loadTime: 42});
    await networkOverview.updateComplete;
    sinon.assert.notCalled(calculator.setDisplayWidth);
    sinon.assert.notCalled(updateSpy);

    renderElementIntoDOM(networkOverview);
    await networkOverview.updateComplete;

    sinon.assert.calledOnce(calculator.setDisplayWidth);
    sinon.assert.calledOnce(updateSpy);
    networkOverview.detach();
  });

  it('clears rendered canvas on reset even while hidden without forcing layout', async () => {
    SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
    const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
    assert.exists(resourceTreeModel);

    renderElementIntoDOM(networkOverview);
    resourceTreeModel.dispatchEventToListeners(SDK.ResourceTreeModel.Events.Load, {resourceTreeModel, loadTime: 42});
    await networkOverview.updateComplete;

    const clearRectSpy = sinon.spy(networkOverview.context(), 'clearRect');
    const resetCanvasSpy = sinon.spy(networkOverview, 'resetCanvas');
    const updateSpy = sinon.spy(networkOverview, 'update');

    networkOverview.hideWidget();
    networkOverview.reset();

    sinon.assert.calledOnce(clearRectSpy);
    sinon.assert.notCalled(resetCanvasSpy);

    networkOverview.showWidget();
    await networkOverview.updateComplete;

    sinon.assert.notCalled(updateSpy);
    networkOverview.detach();
  });

  it('skips sizing when update runs while empty after reset or pending update', async () => {
    SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
    const resetCanvasSpy = sinon.spy(networkOverview, 'resetCanvas');
    renderElementIntoDOM(networkOverview);

    const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
    assert.exists(resourceTreeModel);
    resourceTreeModel.dispatchEventToListeners(SDK.ResourceTreeModel.Events.Load, {resourceTreeModel, loadTime: 42});
    networkOverview.reset();
    await networkOverview.updateComplete;

    sinon.assert.notCalled(calculator.setDisplayWidth);
    sinon.assert.notCalled(resetCanvasSpy);

    resourceTreeModel.dispatchEventToListeners(SDK.ResourceTreeModel.Events.Load, {resourceTreeModel, loadTime: 42});
    await networkOverview.updateComplete;

    calculator.setDisplayWidth.resetHistory();
    resetCanvasSpy.resetHistory();
    const clearRectSpy = sinon.spy(networkOverview.context(), 'clearRect');

    networkOverview.reset();
    networkOverview.update();

    sinon.assert.notCalled(calculator.setDisplayWidth);
    sinon.assert.notCalled(resetCanvasSpy);
    sinon.assert.calledOnce(clearRectSpy);
    networkOverview.detach();
  });

  it('clears rendered content without sizing when last item is cleared', async () => {
    renderElementIntoDOM(networkOverview);

    networkOverview.selectFilmStripFrame(42);
    await networkOverview.updateComplete;

    calculator.setDisplayWidth.resetHistory();
    const clearRectSpy = sinon.spy(networkOverview.context(), 'clearRect');
    const resetCanvasSpy = sinon.spy(networkOverview, 'resetCanvas');

    networkOverview.onResize();
    networkOverview.clearFilmStripFrame();
    await networkOverview.updateComplete;

    sinon.assert.calledOnce(clearRectSpy);
    sinon.assert.notCalled(calculator.setDisplayWidth);
    sinon.assert.notCalled(resetCanvasSpy);
    networkOverview.detach();
  });

  it('clears rendered content on show without sizing when last item is cleared while hidden', async () => {
    renderElementIntoDOM(networkOverview);

    networkOverview.selectFilmStripFrame(42);
    await networkOverview.updateComplete;

    calculator.setDisplayWidth.resetHistory();
    const clearRectSpy = sinon.spy(networkOverview.context(), 'clearRect');
    const resetCanvasSpy = sinon.spy(networkOverview, 'resetCanvas');

    networkOverview.hideWidget();
    networkOverview.clearFilmStripFrame();
    await networkOverview.updateComplete;

    sinon.assert.notCalled(clearRectSpy);

    networkOverview.showWidget();
    await networkOverview.updateComplete;

    sinon.assert.calledOnce(clearRectSpy);
    sinon.assert.notCalled(calculator.setDisplayWidth);
    sinon.assert.notCalled(resetCanvasSpy);
    networkOverview.detach();
  });
});

// Copyright 2023 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import {createTarget} from '../../testing/EnvironmentHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {createSettingsForTest} from '../../testing/SettingsHelpers.js';
import * as Common from '../common/common.js';
import * as Host from '../host/host.js';
import * as Platform from '../platform/platform.js';
import * as Root from '../root/root.js';

import * as SDK from './sdk.js';

const {urlString} = Platform.DevToolsPath;

describe('TargetManager', () => {
  let targetManager: SDK.TargetManager.TargetManager;
  let inspectedURLChangedHostApi: sinon.SinonStub;

  setupLocaleHooks();
  setupRuntimeHooks();

  beforeEach(() => {
    const context = new Root.DevToolsContext.WritableDevToolsContext();
    context.set(Common.Settings.Settings, createSettingsForTest());
    targetManager = new SDK.TargetManager.TargetManager(context);
    context.set(SDK.NetworkManager.MultitargetNetworkManager,
                new SDK.NetworkManager.MultitargetNetworkManager(targetManager));

    // TODO(crbug.com/451502260): Add Node.js specific host bindings. For now, we don't execute
    //                            the InspectorFrontendHostStub, it only updates the document.title anyway.
    inspectedURLChangedHostApi =
        sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'inspectedURLChanged');
  });

  function resourceTreeModel(target: SDK.Target.Target): SDK.ResourceTreeModel.ResourceTreeModel {
    const model = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
    assert.exists(model);
    return model;
  }

  it('allows observing targets', () => {
    const observer = sinon.spy(new SDK.TargetManager.Observer());
    const target1 = createTarget({targetManager});
    targetManager.observeTargets(observer);
    assert.isTrue(observer.targetAdded.calledOnceWith(target1));
    const target2 = createTarget({targetManager});
    sinon.assert.calledTwice(observer.targetAdded);
    sinon.assert.calledWith(observer.targetAdded, target2);
    target2.dispose('YOLO!');
    assert.isTrue(observer.targetRemoved.calledOnceWith(target2));

    targetManager.unobserveTargets(observer);
    createTarget({targetManager});
    sinon.assert.calledTwice(observer.targetAdded);
  });

  it('allows observing models', () => {
    const observer = sinon.spy(new SDK.TargetManager.SDKModelObserver<SDK.ResourceTreeModel.ResourceTreeModel>());
    const target1 = createTarget({targetManager});
    targetManager.observeModels(SDK.ResourceTreeModel.ResourceTreeModel, observer);
    assert.isTrue(observer.modelAdded.calledOnceWith(resourceTreeModel(target1)));
    const target2 = createTarget({targetManager});
    sinon.assert.calledTwice(observer.modelAdded);
    sinon.assert.calledWith(observer.modelAdded, resourceTreeModel(target2));
    target2.dispose('YOLO!');
    assert.isTrue(observer.modelRemoved.calledOnceWith(resourceTreeModel(target2)));

    targetManager.unobserveModels(SDK.ResourceTreeModel.ResourceTreeModel, observer);
    createTarget({targetManager});
    sinon.assert.calledTwice(observer.modelAdded);
  });

  it('allows overriding which models to autostart', () => {
    const context = new Root.DevToolsContext.WritableDevToolsContext();
    context.set(Common.Settings.Settings, createSettingsForTest());
    const customTargetManager =
        new SDK.TargetManager.TargetManager(context, new Set([SDK.DebuggerModel.DebuggerModel]));
    context.set(SDK.NetworkManager.MultitargetNetworkManager,
                new SDK.NetworkManager.MultitargetNetworkManager(customTargetManager));
    const target = createTarget({targetManager: customTargetManager});

    assert.isTrue(target.models().has(SDK.DebuggerModel.DebuggerModel));
    assert.isFalse(target.models().has(SDK.DOMModel.DOMModel));
  });

  it('allows listening to models', () => {
    const WillReloadPage = SDK.ResourceTreeModel.Events.WillReloadPage;
    const thisObject = {};
    const listener = sinon.spy();
    const target1 = createTarget({targetManager});

    targetManager.addModelListener(SDK.ResourceTreeModel.ResourceTreeModel, WillReloadPage, listener, thisObject);

    resourceTreeModel(target1).dispatchEventToListeners(WillReloadPage);
    sinon.assert.calledOnce(listener);
    sinon.assert.calledOn(listener, thisObject);

    const target2 = createTarget({targetManager});
    resourceTreeModel(target2).dispatchEventToListeners(WillReloadPage);
    sinon.assert.calledTwice(listener);
    sinon.assert.calledOn(listener, thisObject);

    targetManager.removeModelListener(SDK.ResourceTreeModel.ResourceTreeModel, WillReloadPage, listener, thisObject);
    resourceTreeModel(target1).dispatchEventToListeners(WillReloadPage);
    sinon.assert.calledTwice(listener);
  });

  it('removes all registrations of the same model listener at once', () => {
    const WillReloadPage = SDK.ResourceTreeModel.Events.WillReloadPage;
    const thisObject = {};
    const listener = sinon.spy();
    const target = createTarget({targetManager});

    targetManager.addModelListener(SDK.ResourceTreeModel.ResourceTreeModel, WillReloadPage, listener, thisObject);
    targetManager.addModelListener(SDK.ResourceTreeModel.ResourceTreeModel, WillReloadPage, listener, thisObject);
    resourceTreeModel(target).dispatchEventToListeners(WillReloadPage);
    sinon.assert.calledTwice(listener);

    targetManager.removeModelListener(SDK.ResourceTreeModel.ResourceTreeModel, WillReloadPage, listener, thisObject);
    assert.isFalse(resourceTreeModel(target).hasEventListeners(WillReloadPage));
    resourceTreeModel(target).dispatchEventToListeners(WillReloadPage);
    sinon.assert.calledTwice(listener);
  });

  it('allows observing targets in scope', () => {
    const target1 = createTarget({targetManager});
    const target2 = createTarget({targetManager});
    targetManager.setScopeTarget(target1);
    const observer = sinon.spy(new SDK.TargetManager.Observer());

    targetManager.observeTargets(observer, {scoped: true});
    assert.isTrue(observer.targetAdded.calledOnceWith(target1));

    createTarget({targetManager, parentTarget: target2});
    assert.isTrue(observer.targetAdded.calledOnceWith(target1));

    const subtarget1 = createTarget({targetManager, parentTarget: target1});
    sinon.assert.calledTwice(observer.targetAdded);
    sinon.assert.calledWith(observer.targetAdded, subtarget1);
  });

  it('allows observing models in scope', () => {
    const target1 = createTarget({targetManager});
    const target2 = createTarget({targetManager});
    targetManager.setScopeTarget(target1);
    const observer = sinon.spy(new SDK.TargetManager.SDKModelObserver<SDK.ResourceTreeModel.ResourceTreeModel>());

    targetManager.observeModels(SDK.ResourceTreeModel.ResourceTreeModel, observer, {scoped: true});
    assert.isTrue(observer.modelAdded.calledOnceWith(resourceTreeModel(target1)));

    createTarget({targetManager, parentTarget: target2});
    sinon.assert.calledOnce(observer.modelAdded);

    const subtarget1 = createTarget({targetManager, parentTarget: target1});
    sinon.assert.calledTwice(observer.modelAdded);
    sinon.assert.calledWith(observer.modelAdded, resourceTreeModel(subtarget1));
  });

  it('calls second observers even if the first is changing the scope', () => {
    const target1 = createTarget({targetManager});
    const target2 = createTarget({targetManager});
    targetManager.setScopeTarget(target1);
    const observer1 = sinon.stub(new SDK.TargetManager.SDKModelObserver<SDK.ResourceTreeModel.ResourceTreeModel>());
    observer1.modelRemoved.callsFake(() => targetManager.setScopeTarget(target2));
    const observer2 = sinon.spy(new SDK.TargetManager.SDKModelObserver<SDK.RuntimeModel.RuntimeModel>());

    targetManager.observeModels(SDK.ResourceTreeModel.ResourceTreeModel, observer1, {scoped: true});
    targetManager.observeModels(SDK.RuntimeModel.RuntimeModel, observer2, {scoped: true});

    target1.dispose('YOLO!');
    sinon.assert.calledOnce(observer1.modelRemoved);
    sinon.assert.calledOnce(observer2.modelRemoved);
  });

  it('allows listening to models in scope', () => {
    const WillReloadPage = SDK.ResourceTreeModel.Events.WillReloadPage;
    const listener = sinon.spy();
    const target1 = createTarget({targetManager});
    targetManager.setScopeTarget(target1);
    const thisObject = {};

    targetManager.addModelListener(
        SDK.ResourceTreeModel.ResourceTreeModel, WillReloadPage, listener, thisObject, {scoped: true});

    resourceTreeModel(target1).dispatchEventToListeners(WillReloadPage);
    sinon.assert.calledOnce(listener);
    sinon.assert.calledOn(listener, thisObject);

    const target2 = createTarget({targetManager});
    resourceTreeModel(target2).dispatchEventToListeners(WillReloadPage);
    sinon.assert.calledOnce(listener);

    const subtarget1 = createTarget({targetManager, parentTarget: target1});
    resourceTreeModel(subtarget1).dispatchEventToListeners(WillReloadPage);
    sinon.assert.calledTwice(listener);

    targetManager.setScopeTarget(target2);
    resourceTreeModel(target1).dispatchEventToListeners(WillReloadPage);
    sinon.assert.calledTwice(listener);

    resourceTreeModel(target2).dispatchEventToListeners(WillReloadPage);
    sinon.assert.calledThrice(listener);
  });

  it('can transition between scopes', () => {
    const target1 = createTarget({targetManager});
    const target2 = createTarget({targetManager});
    const targetObserver = sinon.spy(new SDK.TargetManager.Observer());
    const modelObserver = sinon.spy(new SDK.TargetManager.SDKModelObserver<SDK.ResourceTreeModel.ResourceTreeModel>());
    const scopeChangeListener = sinon.spy();

    targetManager.observeTargets(targetObserver, {scoped: true});
    targetManager.observeModels(SDK.ResourceTreeModel.ResourceTreeModel, modelObserver, {scoped: true});
    targetManager.addScopeChangeListener(scopeChangeListener);

    assert.isTrue(targetObserver.targetAdded.calledOnceWith(target1));
    sinon.assert.calledOnce(modelObserver.modelAdded);
    sinon.assert.notCalled(targetObserver.targetRemoved);
    sinon.assert.notCalled(modelObserver.modelRemoved);
    sinon.assert.notCalled(scopeChangeListener);

    targetObserver.targetAdded.resetHistory();
    modelObserver.modelAdded.resetHistory();

    targetManager.setScopeTarget(target2);
    assert.isTrue(targetObserver.targetRemoved.calledOnceWith(target1));
    sinon.assert.calledOnce(modelObserver.modelRemoved);
    assert.isTrue(targetObserver.targetAdded.calledOnceWith(target2));
    sinon.assert.calledOnce(modelObserver.modelAdded);
    assert.isTrue(targetObserver.targetAdded.calledAfter(targetObserver.targetRemoved));
    assert.isTrue(modelObserver.modelAdded.calledAfter(modelObserver.modelRemoved));
    sinon.assert.called(scopeChangeListener);

    targetObserver.targetAdded.resetHistory();
    targetObserver.targetRemoved.resetHistory();
    modelObserver.modelAdded.resetHistory();
    modelObserver.modelRemoved.resetHistory();
    scopeChangeListener.resetHistory();

    targetManager.setScopeTarget(null);
    sinon.assert.notCalled(targetObserver.targetAdded);
    assert.isFalse(modelObserver.modelAdded.calledOnce);
    assert.isTrue(targetObserver.targetRemoved.calledOnceWith(target1));
    sinon.assert.called(modelObserver.modelRemoved);
    sinon.assert.called(scopeChangeListener);

    targetObserver.targetAdded.resetHistory();
    targetObserver.targetRemoved.resetHistory();
    modelObserver.modelAdded.resetHistory();
    modelObserver.modelRemoved.resetHistory();
    scopeChangeListener.resetHistory();

    const target3 = createTarget({targetManager});
    sinon.assert.notCalled(targetObserver.targetAdded);
    sinon.assert.notCalled(modelObserver.modelAdded);
    sinon.assert.notCalled(scopeChangeListener);

    targetManager.setScopeTarget(target3);
    sinon.assert.called(targetObserver.targetAdded);
    sinon.assert.called(modelObserver.modelAdded);
    sinon.assert.called(scopeChangeListener);
  });

  it('short-cicuits setting the same scope target', () => {
    const target1 = createTarget({targetManager});
    targetManager.setScopeTarget(target1);
    const targetObserver = sinon.spy(new SDK.TargetManager.Observer());
    const modelObserver = sinon.spy(new SDK.TargetManager.SDKModelObserver<SDK.ResourceTreeModel.ResourceTreeModel>());

    targetObserver.targetAdded.resetHistory();
    targetObserver.targetRemoved.resetHistory();
    modelObserver.modelAdded.resetHistory();
    modelObserver.modelRemoved.resetHistory();

    targetManager.setScopeTarget(target1);
    sinon.assert.notCalled(targetObserver.targetAdded);
    sinon.assert.notCalled(modelObserver.modelAdded);
    sinon.assert.notCalled(targetObserver.targetRemoved);
    sinon.assert.notCalled(modelObserver.modelRemoved);
  });

  it('notifies about inspected URL change', () => {
    const targets = [createTarget({targetManager}), createTarget({targetManager})];
    const inspectedURLChangedEventListener = sinon.spy();
    targetManager.addEventListener(SDK.TargetManager.Events.INSPECTED_URL_CHANGED, inspectedURLChangedEventListener);

    targetManager.setScopeTarget(null);
    assert.isTrue(inspectedURLChangedHostApi.notCalled && inspectedURLChangedEventListener.notCalled);

    targets.forEach(t => t.setInspectedURL(urlString`${`https://a.com/${t.id()}`}`));
    assert.isTrue(inspectedURLChangedHostApi.notCalled && inspectedURLChangedEventListener.notCalled);

    targetManager.setScopeTarget(targets[0]);
    assert.isTrue(inspectedURLChangedHostApi.calledOnce && inspectedURLChangedEventListener.calledOnce);
    assert.strictEqual(inspectedURLChangedHostApi.lastCall.firstArg, `https://a.com/${targets[0].id()}`);
    assert.strictEqual(inspectedURLChangedEventListener.lastCall.firstArg.data, targets[0]);

    targetManager.setScopeTarget(targets[0]);
    assert.isTrue(inspectedURLChangedHostApi.calledOnce && inspectedURLChangedEventListener.calledOnce);

    targets.forEach(t => t.setInspectedURL(urlString`${`https://b.com/${t.id()}`}`));
    assert.isTrue(inspectedURLChangedHostApi.calledTwice && inspectedURLChangedEventListener.calledTwice);
    assert.strictEqual(inspectedURLChangedHostApi.lastCall.firstArg, `https://b.com/${targets[0].id()}`);
    assert.strictEqual(inspectedURLChangedEventListener.lastCall.firstArg.data, targets[0]);

    targetManager.setScopeTarget(targets[1]);
    assert.isTrue(inspectedURLChangedHostApi.calledThrice && inspectedURLChangedEventListener.calledThrice);
    assert.strictEqual(inspectedURLChangedHostApi.lastCall.firstArg, `https://b.com/${targets[1].id()}`);
    assert.strictEqual(inspectedURLChangedEventListener.lastCall.firstArg.data, targets[1]);

    targets.forEach(t => t.setInspectedURL(urlString`${`https://c.com/${t.id()}`}`));
    sinon.assert.callCount(inspectedURLChangedHostApi, 4);
    sinon.assert.callCount(inspectedURLChangedEventListener, 4);
    assert.strictEqual(inspectedURLChangedHostApi.lastCall.firstArg, `https://c.com/${targets[1].id()}`);
    assert.strictEqual(inspectedURLChangedEventListener.lastCall.firstArg.data, targets[1]);
  });

  it('disposes all targets and cleans up on dispose', () => {
    const target1 = createTarget({targetManager});
    const target2 = createTarget({targetManager});
    const target1DisposeSpy = sinon.spy(target1, 'dispose');
    const target2DisposeSpy = sinon.spy(target2, 'dispose');

    targetManager[Symbol.dispose]();

    sinon.assert.calledOnce(target1DisposeSpy);
    sinon.assert.calledOnce(target2DisposeSpy);
    assert.lengthOf(targetManager.targets(), 0);
  });

  it('times out when a target hangs during suspendAllTargets', async () => {
    const clock = sinon.useFakeTimers();
    const {promise, resolve} = Promise.withResolvers<void>();
    try {
      const target = createTarget({targetManager});
      sinon.stub(target, 'suspend').returns(promise);

      let resolved = false;
      void targetManager.suspendAllTargets().then(() => {
        resolved = true;
      });
      await clock.tickAsync(1999);
      assert.isFalse(resolved);

      await clock.tickAsync(1);
      assert.isTrue(resolved);
    } finally {
      resolve();
      clock.restore();
    }
  });

  it('unregisters target observer on scope exit', () => {
    const targetObserver = sinon.spy(new SDK.TargetManager.Observer());
    function observeInScope(): void {
      using subscription = targetManager.observeTargets(targetObserver);
      const target1 = createTarget({targetManager});
      sinon.assert.calledOnceWithExactly(targetObserver.targetAdded, target1);
    }

    observeInScope();
    createTarget({targetManager});
    sinon.assert.calledOnce(targetObserver.targetAdded);
  });

  it('unregisters model observer on scope exit', () => {
    const modelObserver = sinon.spy(new SDK.TargetManager.SDKModelObserver<SDK.ResourceTreeModel.ResourceTreeModel>());
    function observeInScope(): void {
      using subscription = targetManager.observeModels(SDK.ResourceTreeModel.ResourceTreeModel, modelObserver);
      const target1 = createTarget({targetManager});
      sinon.assert.calledOnceWithExactly(modelObserver.modelAdded, resourceTreeModel(target1));
    }

    observeInScope();
    createTarget({targetManager});
    sinon.assert.calledOnce(modelObserver.modelAdded);
  });

  it('removes model listener on scope exit', () => {
    const modelListener = sinon.spy();
    const target = createTarget({targetManager});
    function listenInScope(): void {
      using subscription = targetManager.addModelListener(SDK.ResourceTreeModel.ResourceTreeModel,
                                                          SDK.ResourceTreeModel.Events.WillReloadPage, modelListener);
      resourceTreeModel(target).dispatchEventToListeners(SDK.ResourceTreeModel.Events.WillReloadPage);
      sinon.assert.calledOnce(modelListener);
    }

    listenInScope();
    resourceTreeModel(target).dispatchEventToListeners(SDK.ResourceTreeModel.Events.WillReloadPage);
    sinon.assert.calledOnce(modelListener);
  });

  it('removes scope change listener on scope exit', () => {
    const scopeListener = sinon.spy();
    const target1 = createTarget({targetManager});
    function listenInScope(): void {
      using subscription = targetManager.addScopeChangeListener(scopeListener);
      targetManager.setScopeTarget(null);
      sinon.assert.calledOnce(scopeListener);
    }

    listenInScope();
    targetManager.setScopeTarget(target1);
    sinon.assert.calledOnce(scopeListener);
  });

  it('keeps observeTargets handles identity-safe across unobserve and re-observe', () => {
    const observer = sinon.spy(new SDK.TargetManager.Observer());
    const handle1 = targetManager.observeTargets(observer);
    targetManager.unobserveTargets(observer);
    const handle2 = targetManager.observeTargets(observer);

    // Disposing the stale handle must not remove the newer registration.
    handle1[Symbol.dispose]();
    const target1 = createTarget({targetManager});
    sinon.assert.calledOnceWithExactly(observer.targetAdded, target1);

    handle2[Symbol.dispose]();
    createTarget({targetManager});
    sinon.assert.calledOnce(observer.targetAdded);
  });

  it('keeps observeModels handles identity-safe across unobserve, re-observe, and duplicate registrations', () => {
    const observer = sinon.spy(new SDK.TargetManager.SDKModelObserver<SDK.ResourceTreeModel.ResourceTreeModel>());
    const handle1 = targetManager.observeModels(SDK.ResourceTreeModel.ResourceTreeModel, observer);
    targetManager.unobserveModels(SDK.ResourceTreeModel.ResourceTreeModel, observer);
    const handle2 = targetManager.observeModels(SDK.ResourceTreeModel.ResourceTreeModel, observer);
    const handle3 = targetManager.observeModels(SDK.ResourceTreeModel.ResourceTreeModel, observer);

    // Disposing the stale handle must not affect active registrations.
    handle1[Symbol.dispose]();
    createTarget({targetManager});
    sinon.assert.calledTwice(observer.modelAdded);

    // Disposing one active handle leaves the other active registration intact.
    handle2[Symbol.dispose]();
    handle2[Symbol.dispose]();
    createTarget({targetManager});
    sinon.assert.calledThrice(observer.modelAdded);

    handle3[Symbol.dispose]();
    createTarget({targetManager});
    sinon.assert.calledThrice(observer.modelAdded);
  });

  it('keeps addScopeChangeListener handles identity-safe for duplicate registrations', () => {
    const listener = sinon.spy();
    const target1 = createTarget({targetManager});
    const handle1 = targetManager.addScopeChangeListener(listener);
    const handle2 = targetManager.addScopeChangeListener(listener);

    targetManager.setScopeTarget(null);
    sinon.assert.calledTwice(listener);

    handle1[Symbol.dispose]();
    handle1[Symbol.dispose]();
    targetManager.setScopeTarget(target1);
    sinon.assert.calledThrice(listener);

    handle2[Symbol.dispose]();
    targetManager.setScopeTarget(null);
    sinon.assert.calledThrice(listener);
  });
});

// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../core/common/common.js';
import * as Host from '../core/host/host.js';
import * as Root from '../core/root/root.js';
import * as SDK from '../core/sdk/sdk.js';
import type * as Protocol from '../generated/protocol.js';
import * as DevToolsState from '../models/devtools_state/devtools_state.js';
import * as Persistence from '../models/persistence/persistence.js';
import {setupLocaleHooks} from '../testing/LocaleHelpers.js';
import {MockCDPConnection} from '../testing/MockCDPConnection.js';
import {setupRuntimeHooks} from '../testing/RuntimeHelpers.js';
import {createTarget} from '../testing/TargetHelpers.js';
import {TestUniverse} from '../testing/TestUniverse.js';

import * as Foundation from './foundation.js';

describe('Universe', () => {
  setupLocaleHooks();
  setupRuntimeHooks();

  function createSettingsCreationOptions() {
    return {
      syncedStorage: new Common.Settings.SettingsStorage({}),
      globalStorage: new Common.Settings.SettingsStorage({}),
      localStorage: new Common.Settings.SettingsStorage({}),
    };
  }

  it('can be instantiated', () => {
    const universe = new Foundation.Universe.Universe({
      settingsCreationOptions: createSettingsCreationOptions(),
      hostConfig: {} as Root.Runtime.HostConfig,
      inspectorFrontendHost: Host.InspectorFrontendHost.InspectorFrontendHostInstance,
      supportsEmulation: false,
    });
    universe.dispose();
  });

  it('returns DeviceModeModel when emulation is supported', () => {
    const settingsOptions = createSettingsCreationOptions();
    const universe = new Foundation.Universe.Universe({
      settingsCreationOptions: settingsOptions,
      hostConfig: {} as Root.Runtime.HostConfig,
      inspectorFrontendHost: Host.InspectorFrontendHost.InspectorFrontendHostInstance,
      supportsEmulation: true,
    });
    assert.isNotNull(universe.deviceModeModel);
    universe.dispose();
  });

  it('returns null for DeviceModeModel when emulation is not supported', () => {
    const universe = new Foundation.Universe.Universe({
      settingsCreationOptions: createSettingsCreationOptions(),
      hostConfig: {} as Root.Runtime.HostConfig,
      inspectorFrontendHost: Host.InspectorFrontendHost.InspectorFrontendHostInstance,
      supportsEmulation: false,
    });
    assert.isNull(universe.deviceModeModel);
    universe.dispose();
  });

  it('returns ProjectSettingsModel when initAutomaticFilesystem is true', () => {
    const universe = new Foundation.Universe.Universe({
      settingsCreationOptions: createSettingsCreationOptions(),
      hostConfig: {} as Root.Runtime.HostConfig,
      inspectorFrontendHost: Host.InspectorFrontendHost.InspectorFrontendHostInstance,
      supportsEmulation: false,
      initAutomaticFilesystem: true,
    });
    assert.isNotNull(universe.projectSettingsModel);
    assert.isNotNull(universe.automaticFileSystemManager);
    assert.isNotNull(universe.automaticFileSystemWorkspaceBinding);
    universe.dispose();
  });

  it('returns null for ProjectSettingsModel and throws for automatic file system when initAutomaticFilesystem is false',
     () => {
       const universe = new Foundation.Universe.Universe({
         settingsCreationOptions: createSettingsCreationOptions(),
         hostConfig: {} as Root.Runtime.HostConfig,
         inspectorFrontendHost: Host.InspectorFrontendHost.InspectorFrontendHostInstance,
         supportsEmulation: false,
         initAutomaticFilesystem: false,
       });
       assert.isNull(universe.projectSettingsModel);
       assert.throws(() => universe.automaticFileSystemManager);
       assert.throws(() => universe.automaticFileSystemWorkspaceBinding);
       universe.dispose();
     });

  it('handles initAutomaticFilesystem in TestUniverse', () => {
    const defaultUniverse = new TestUniverse();
    assert.isNotNull(defaultUniverse.projectSettingsModel);
    assert.isNotNull(defaultUniverse.automaticFileSystemManager);
    assert.isNotNull(defaultUniverse.automaticFileSystemWorkspaceBinding);
    defaultUniverse.dispose();

    const disabledUniverse = new TestUniverse({initAutomaticFilesystem: false});
    assert.throws(() => disabledUniverse.projectSettingsModel);
    assert.throws(() => disabledUniverse.automaticFileSystemManager);
    assert.throws(() => disabledUniverse.automaticFileSystemWorkspaceBinding);
    disabledUniverse.dispose();
  });

  it('retrieves registered services via universe.get(...)', () => {
    const universe = new Foundation.Universe.Universe({
      settingsCreationOptions: createSettingsCreationOptions(),
      hostConfig: {} as Root.Runtime.HostConfig,
      inspectorFrontendHost: Host.InspectorFrontendHost.InspectorFrontendHostInstance,
      supportsEmulation: false,
    });
    assert.strictEqual(universe.get(SDK.TargetManager.TargetManager), universe.targetManager);
    assert.strictEqual(universe.get(Common.Settings.Settings), universe.settings);
    universe.dispose();
  });

  it('does not produce unexpected CDP traffic during target bootstrapping', async () => {
    const settingsCreationOptions = createSettingsCreationOptions();
    const universe = new Foundation.Universe.Universe({
      settingsCreationOptions,
      hostConfig: {} as Root.Runtime.HostConfig,
      inspectorFrontendHost: Host.InspectorFrontendHost.InspectorFrontendHostInstance,
      supportsEmulation: false,
    });

    // Let the enable calls succeed.
    const connection = new MockCDPConnection();
    connection.setSuccessHandler('CSS.enable', () => ({}));
    connection.setSuccessHandler('Debugger.enable', () => ({debuggerId: '42' as Protocol.Runtime.UniqueDebuggerId}));
    connection.setSuccessHandler('DOM.enable', () => ({}));
    connection.setSuccessHandler('Overlay.enable', () => ({}));
    connection.setSuccessHandler('Page.enable', () => ({}));

    const sendSpy = sinon.spy(connection, 'send');

    const tabTarget = createTarget({
      type: SDK.Target.Type.TAB,
      targetManager: universe.targetManager,
      connection,
    });
    const mainFrameTarget = createTarget({
      type: SDK.Target.Type.FRAME,
      parentTarget: tabTarget,
      targetManager: universe.targetManager,
    });
    createTarget({
      type: SDK.Target.Type.FRAME,
      subtype: 'iframe',
      parentTarget: mainFrameTarget,
      targetManager: universe.targetManager,
    });
    createTarget({
      type: SDK.Target.Type.Worker,
      parentTarget: mainFrameTarget,
      targetManager: universe.targetManager,
    });

    // The only async bootstrapping work that sends CDP commands is the OverlayModel wiring its agent to the
    // settings. Wait for it to finish on every target.
    await Promise.all(
        universe.targetManager.models(SDK.OverlayModel.OverlayModel).map(m => m.wireAgentToSettingsPromiseForTest()));

    // CDP commands that are currently called during bootstrapping. Ideally we reduce this to near 0.
    // TODO(crbug.com/493763857): Clean these up so bootstrapping doesn't produce CDP traffic.
    const toleratedCommands = [
      // ResourceTreeModel
      'Page.enable',
      'Page.getResourceTree',

      // NetworkManager
      'Network.enable',
      'Network.setAttachDebugStack',
      'Network.setBlockedURLs',
      'Network.emulateNetworkConditionsByRule',
      'Network.overrideNetworkState',
      'Network.clearAcceptedEncodingsOverride',

      // RuntimeModel
      'Runtime.enable',
      'Runtime.getIsolateId',

      // DOMModel
      'DOM.enable',

      // CSSModel
      'CSS.enable',

      // DebuggerModel
      'Debugger.enable',
      'Debugger.setPauseOnExceptions',
      'Debugger.setAsyncCallStackDepth',
      'Debugger.setBlackboxPatterns',

      // OverlayModel
      'Overlay.enable',
      'Overlay.setShowViewportSizeOnResize',
      'Overlay.setShowGridOverlays',
      'Overlay.setShowFlexOverlays',
      'Overlay.setShowScrollSnapOverlays',
      'Overlay.setShowContainerQueryOverlays',
      'Overlay.setShowIsolatedElements',

      // AnimationModel
      'Animation.enable',

      // AutofillModel
      'Autofill.enable',
      'Autofill.setAddresses',

      // ProfilerModel
      'Profiler.enable',

      // LogModel
      'Log.enable',
      'Log.startViolationsReport',

      // EmulationModel
      'Emulation.setEmulatedMedia',

      // AuditsModel
      'Audits.enable',

      // ServiceWorkerManager
      'ServiceWorker.enable',

      // DOMDebuggerModel
      'DOMDebugger.setBreakOnCSPViolation',

      // TargetDetachedDialog,
      'Inspector.enable',

      // ChildTargetManager
      'Target.setAutoAttach',
      'Target.setDiscoverTargets',
      'Target.setRemoteLocations',

      // WebMCP,
      'WebMCP.enable',
    ];

    for (const call of sendSpy.getCalls()) {
      const method = call.args[0];
      assert.isTrue(toleratedCommands.includes(method),
                    `Unexpected CDP command '${method}' was called during target bootstrapping.`);
    }
    universe.dispose();
  });

  it('cleans up IsolatedFileSystemManager on dispose', () => {
    const universe = new Foundation.Universe.Universe({
      settingsCreationOptions: createSettingsCreationOptions(),
      hostConfig: {} as Root.Runtime.HostConfig,
      inspectorFrontendHost: Host.InspectorFrontendHost.InspectorFrontendHostInstance,
      supportsEmulation: false,
    });

    const disposeSpy = sinon.spy(universe.isolatedFileSystemManager, Symbol.dispose);
    universe.dispose();

    sinon.assert.calledOnce(disposeSpy);
  });

  it('cleans up TargetManager on dispose', () => {
    const universe = new Foundation.Universe.Universe({
      settingsCreationOptions: createSettingsCreationOptions(),
      hostConfig: {} as Root.Runtime.HostConfig,
      inspectorFrontendHost: Host.InspectorFrontendHost.InspectorFrontendHostInstance,
      supportsEmulation: false,
    });

    const target = createTarget({targetManager: universe.targetManager});
    const disposeSpy = sinon.spy(target, 'dispose');
    universe.dispose();

    sinon.assert.calledOnce(disposeSpy);
    assert.isEmpty(universe.targetManager.targets());
  });

  it('wires StateManager to settings changes', () => {
    const universe = new Foundation.Universe.Universe({
      settingsCreationOptions: createSettingsCreationOptions(),
      hostConfig: {} as Root.Runtime.HostConfig,
      inspectorFrontendHost: Host.InspectorFrontendHost.InspectorFrontendHostInstance,
      supportsEmulation: false,
    });
    const listener = sinon.spy();
    universe.stateManager.addEventListener(DevToolsState.State.Events.STATE_CHANGED, listener);

    universe.settings.resolve(SDK.SDKSettings.cacheDisabledSettingDescriptor).set(true);

    sinon.assert.calledOnce(listener);
    assert.deepEqual(universe.stateManager.nonDefaultStates(), [
      {kind: DevToolsState.State.StateKind.CACHE_DISABLED, value: true, isDefault: false},
    ]);

    universe.stateManager.reset(DevToolsState.State.StateKind.CACHE_DISABLED);
    assert.deepEqual(universe.stateManager.nonDefaultStates(), []);
    universe.dispose();

    listener.resetHistory();
    universe.settings.resolve(SDK.SDKSettings.cacheDisabledSettingDescriptor).set(true);
    sinon.assert.notCalled(listener);
  });

  it('wires StateManager to CPU throttling changes', () => {
    const universe = new Foundation.Universe.Universe({
      settingsCreationOptions: createSettingsCreationOptions(),
      hostConfig: {} as Root.Runtime.HostConfig,
      inspectorFrontendHost: Host.InspectorFrontendHost.InspectorFrontendHostInstance,
      supportsEmulation: false,
    });
    const listener = sinon.spy();
    universe.stateManager.addEventListener(DevToolsState.State.Events.STATE_CHANGED, listener);

    universe.cpuThrottlingManager.setCPUThrottlingRate(4);

    sinon.assert.calledOnce(listener);
    assert.deepEqual(universe.stateManager.nonDefaultStates(), [
      {kind: DevToolsState.State.StateKind.CPU_THROTTLING, value: 4, isDefault: false},
    ]);

    universe.stateManager.reset(DevToolsState.State.StateKind.CPU_THROTTLING);
    assert.deepEqual(universe.stateManager.nonDefaultStates(), []);
    universe.dispose();

    listener.resetHistory();
    universe.cpuThrottlingManager.setCPUThrottlingRate(4);
    sinon.assert.notCalled(listener);
  });

  it('wires StateManager to user agent changes', () => {
    const universe = new Foundation.Universe.Universe({
      settingsCreationOptions: createSettingsCreationOptions(),
      hostConfig: {} as Root.Runtime.HostConfig,
      inspectorFrontendHost: Host.InspectorFrontendHost.InspectorFrontendHostInstance,
      supportsEmulation: false,
    });
    const listener = sinon.spy();
    universe.stateManager.addEventListener(DevToolsState.State.Events.STATE_CHANGED, listener);

    universe.get(SDK.NetworkManager.MultitargetNetworkManager).setCustomUserAgentOverride('CustomAgent');

    sinon.assert.calledOnce(listener);
    assert.deepEqual(universe.stateManager.nonDefaultStates(), [
      {kind: DevToolsState.State.StateKind.USER_AGENT, value: 'CustomAgent', isDefault: false},
    ]);

    universe.stateManager.reset(DevToolsState.State.StateKind.USER_AGENT);
    assert.deepEqual(universe.stateManager.nonDefaultStates(), []);
    universe.dispose();

    listener.resetHistory();
    universe.get(SDK.NetworkManager.MultitargetNetworkManager).setCustomUserAgentOverride('CustomAgent');
    sinon.assert.notCalled(listener);
  });

  it('wires StateManager to network throttling changes', () => {
    const universe = new Foundation.Universe.Universe({
      settingsCreationOptions: createSettingsCreationOptions(),
      hostConfig: {} as Root.Runtime.HostConfig,
      inspectorFrontendHost: Host.InspectorFrontendHost.InspectorFrontendHostInstance,
      supportsEmulation: false,
    });
    const listener = sinon.spy();
    universe.stateManager.addEventListener(DevToolsState.State.Events.STATE_CHANGED, listener);

    universe.get(SDK.NetworkManager.MultitargetNetworkManager)
        .setNetworkConditions(SDK.NetworkManager.Slow3GConditions);

    sinon.assert.calledOnce(listener);
    assert.deepEqual(universe.stateManager.nonDefaultStates(), [
      {kind: DevToolsState.State.StateKind.NETWORK_THROTTLING, value: '3G', isDefault: false},
    ]);

    universe.stateManager.reset(DevToolsState.State.StateKind.NETWORK_THROTTLING);
    assert.deepEqual(universe.stateManager.nonDefaultStates(), []);
    universe.dispose();
  });

  it('wires StateManager to local overrides changes', async () => {
    const universe = new Foundation.Universe.Universe({
      settingsCreationOptions: createSettingsCreationOptions(),
      hostConfig: {} as Root.Runtime.HostConfig,
      inspectorFrontendHost: Host.InspectorFrontendHost.InspectorFrontendHostInstance,
      supportsEmulation: false,
    });
    const enabledSetting = universe.settings.resolve(
        Persistence.NetworkPersistenceManager.persistenceNetworkOverridesEnabledSettingDescriptor);
    enabledSetting.set(false);
    const stateChanged = universe.stateManager.once(DevToolsState.State.Events.STATE_CHANGED);

    enabledSetting.set(true);
    const state = await stateChanged;

    assert.strictEqual(state.kind, DevToolsState.State.StateKind.LOCAL_OVERRIDES);
    universe.stateManager.reset(DevToolsState.State.StateKind.LOCAL_OVERRIDES);
    assert.isFalse(enabledSetting.get());
    universe.dispose();
  });

  it('deterministically tears down TestUniverse via `using` (Symbol.dispose)', () => {
    function exerciseScopedTestUniverse(): {
      targetDisposeSpy: sinon.SinonSpy,
      isolatedFsDisposeSpy: sinon.SinonSpy,
    } {
      using testUniverse = new TestUniverse();
      const target = testUniverse.createTarget();
      return {
        targetDisposeSpy: sinon.spy(target, 'dispose'),
        isolatedFsDisposeSpy: sinon.spy(testUniverse.isolatedFileSystemManager, Symbol.dispose),
      };
    }

    const {targetDisposeSpy, isolatedFsDisposeSpy} = exerciseScopedTestUniverse();
    sinon.assert.calledOnce(targetDisposeSpy);
    sinon.assert.calledOnce(isolatedFsDisposeSpy);
  });

  it('deterministically tears down Universe via `using` (Symbol.dispose)', () => {
    function exerciseScopedUniverse(): sinon.SinonSpy {
      using universe = new Foundation.Universe.Universe({
        settingsCreationOptions: createSettingsCreationOptions(),
        hostConfig: {} as Root.Runtime.HostConfig,
        inspectorFrontendHost: Host.InspectorFrontendHost.InspectorFrontendHostInstance,
        supportsEmulation: false,
      });
      const target = createTarget({targetManager: universe.targetManager});
      return sinon.spy(target, 'dispose');
    }

    const targetDisposeSpy = exerciseScopedUniverse();
    sinon.assert.calledOnce(targetDisposeSpy);
  });

  it('auto-registers Disposable services in WritableDevToolsContext and disposes them in LIFO order', () => {
    const order: string[] = [];
    class FirstService implements Disposable {
      [Symbol.dispose](): void {
        order.push('first');
      }
    }
    class SecondService implements Disposable {
      [Symbol.dispose](): void {
        order.push('second');
      }
    }
    class PlainService {}

    {
      using context = new Root.DevToolsContext.WritableDevToolsContext();
      context.set(FirstService, new FirstService());
      context.set(PlainService, new PlainService());
      context.set(SecondService, new SecondService());
    }

    assert.deepEqual(order, ['second', 'first']);
  });

  it('does not dispose a Disposable service removed via delete()', () => {
    const firstDispose = sinon.spy();
    const secondDispose = sinon.spy();
    class FirstService implements Disposable {
      [Symbol.dispose] = firstDispose;
    }
    class SecondService implements Disposable {
      [Symbol.dispose] = secondDispose;
    }

    {
      using context = new Root.DevToolsContext.WritableDevToolsContext();
      context.set(FirstService, new FirstService());
      context.set(SecondService, new SecondService());
      context.delete(FirstService);
    }

    sinon.assert.notCalled(firstDispose);
    sinon.assert.calledOnce(secondDispose);
  });

  it('does not dispose replaced instances or double-dispose re-set instances in WritableDevToolsContext', () => {
    const replacedDispose = sinon.spy();
    const activeDispose = sinon.spy();
    class Service implements Disposable {
      constructor(readonly onDispose: sinon.SinonSpy) {
      }
      [Symbol.dispose](): void {
        this.onDispose();
      }
    }

    {
      using context = new Root.DevToolsContext.WritableDevToolsContext();
      const replaced = new Service(replacedDispose);
      const active = new Service(activeDispose);
      context.set(Service, replaced);
      context.set(Service, active);
      context.set(Service, active);
    }

    sinon.assert.notCalled(replacedDispose);
    sinon.assert.calledOnce(activeDispose);
  });

  it('makes WritableDevToolsContext[Symbol.dispose]() idempotent', () => {
    const onDispose = sinon.spy();
    class Service implements Disposable {
      [Symbol.dispose] = onDispose;
    }

    const context = new Root.DevToolsContext.WritableDevToolsContext();
    context.set(Service, new Service());
    context[Symbol.dispose]();
    context[Symbol.dispose]();

    sinon.assert.calledOnce(onDispose);
  });

  it('disposes Disposable singletons registered on testUniverse.globalContextForTest', () => {
    const onDispose = sinon.spy();
    class ExtraSingleton implements Disposable {
      [Symbol.dispose] = onDispose;
    }

    {
      using testUniverse = new TestUniverse();
      testUniverse.globalContextForTest.set(ExtraSingleton, new ExtraSingleton());
    }

    sinon.assert.calledOnce(onDispose);
  });

  it('wires StateManager to rendering setting changes', () => {
    const universe = new Foundation.Universe.Universe({
      settingsCreationOptions: createSettingsCreationOptions(),
      hostConfig: {} as Root.Runtime.HostConfig,
      inspectorFrontendHost: Host.InspectorFrontendHost.InspectorFrontendHostInstance,
      supportsEmulation: false,
    });
    const listener = sinon.spy();
    universe.stateManager.addEventListener(DevToolsState.State.Events.STATE_CHANGED, listener);

    universe.settings.resolve(SDK.SDKSettings.emulatedCSSMediaFeaturePrefersColorSchemeSettingDescriptor).set('dark');

    sinon.assert.calledOnce(listener);
    assert.deepEqual(universe.stateManager.nonDefaultStates(), [
      {kind: DevToolsState.State.StateKind.PREFERS_COLOR_SCHEME, value: 'dark', isDefault: false},
    ]);

    universe.stateManager.reset(DevToolsState.State.StateKind.PREFERS_COLOR_SCHEME);
    assert.deepEqual(universe.stateManager.nonDefaultStates(), []);
    universe.dispose();
  });

  it('disposes all context-managed Disposable services when Universe is disposed', () => {
    const universe = new Foundation.Universe.Universe({
      settingsCreationOptions: createSettingsCreationOptions(),
      hostConfig: {devToolsComments: {enabled: true}} as Root.Runtime.HostConfig,
      inspectorFrontendHost: Host.InspectorFrontendHost.InspectorFrontendHostInstance,
      supportsEmulation: false,
      initAutomaticFilesystem: true,
    });

    assert.isNotNull(universe.cd4aBridge);
    assert.isNotNull(universe.automaticFileSystemManager);
    const hostConfigTrackerSpy = sinon.spy(universe.hostConfigTracker, Symbol.dispose);
    const cd4aBridgeSpy = sinon.spy(universe.cd4aBridge, Symbol.dispose);
    const stateManagerSpy = sinon.spy(universe.stateManager, Symbol.dispose);
    const isolatedFsSpy = sinon.spy(universe.isolatedFileSystemManager, Symbol.dispose);
    const autoFsSpy = sinon.spy(universe.automaticFileSystemManager, Symbol.dispose);
    const fileManagerSpy = sinon.spy(universe.fileManager, Symbol.dispose);

    universe[Symbol.dispose]();

    sinon.assert.calledOnce(hostConfigTrackerSpy);
    sinon.assert.calledOnce(cd4aBridgeSpy);
    sinon.assert.calledOnce(stateManagerSpy);
    sinon.assert.calledOnce(isolatedFsSpy);
    sinon.assert.calledOnce(autoFsSpy);
    sinon.assert.calledOnce(fileManagerSpy);
  });
});

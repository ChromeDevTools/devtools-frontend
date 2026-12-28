// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import * as Host from '../../core/host/host.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as Protocol from '../../generated/protocol.js';
import * as Bindings from '../../models/bindings/bindings.js';
import * as Persistence from '../../models/persistence/persistence.js';
import * as Workspace from '../../models/workspace/workspace.js';
import {
  assertScreenshot,
  doubleRaf,
  getEventPromise,
  renderElementIntoDOM,
  setTestUniverseForWidgets,
} from '../../testing/DOMHelpers.js';
import {spyCall} from '../../testing/ExpectStubCall.js';
import {
  registerActions,
  registerNoopActions,
  setupGlobalTestUniverseHooks,
} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {setupSettingsHooks} from '../../testing/SettingsHelpers.js';
import {beforeEachWithTeardown} from '../../testing/TestTeardown.js';
import {TestUniverse} from '../../testing/TestUniverse.js';
import {
  createContentProviderUISourceCode,
  createFileSystemUISourceCode,
} from '../../testing/UISourceCodeHelpers.js';
import {createViewFunctionStub} from '../../testing/ViewFunctionHelpers.js';
import * as UI from '../../ui/legacy/legacy.js';
import * as Lit from '../../ui/lit/lit.js';
import * as SettingsUI from '../../ui/settings/settings.js';

import * as Sources from './sources.js';

const {urlString} = Platform.DevToolsPath;

describe('SourcesPanel', () => {
  setupLocaleHooks();
  const env = setupGlobalTestUniverseHooks();
  function setUpEnvironment() {
    registerNoopActions([
      'debugger.toggle-pause',
      'debugger.step-over',
      'debugger.step-into',
      'debugger.step-out',
      'debugger.step',
      'debugger.toggle-breakpoints-active',
    ]);
    Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance();
    const networkPersistenceManager =
        sinon.createStubInstance(Persistence.NetworkPersistenceManager.NetworkPersistenceManager);
    sinon.stub(Persistence.NetworkPersistenceManager.NetworkPersistenceManager, 'instance')
        .returns(networkPersistenceManager);
    sinon.stub(UI.ViewManager.ViewManager.instance(), 'view')
        .callsFake(() => sinon.createStubInstance(UI.View.SimpleView));
    sinon.stub(UI.ViewManager.ViewManager.instance(), 'showView').resolves();
  }

  function createStubUISourceCode() {
    const uiSourceCode = sinon.createStubInstance(Workspace.UISourceCode.UISourceCode);
    uiSourceCode.contentType.returns(Common.ResourceType.resourceTypes.Script);
    const stubProject = sinon.createStubInstance(Bindings.ContentProviderBasedProject.ContentProviderBasedProject);
    uiSourceCode.project.returns(stubProject);
    stubProject.isServiceProject.returns(true);
    return uiSourceCode;
  }

  it('shows Debug with AI item in context menu', () => {
    registerActions([{
      actionId: 'drjones.sources-panel-context',
      title: () => 'Debug with AI' as Platform.UIString.LocalizedString,
      category: UI.ActionRegistration.ActionCategory.GLOBAL,
    }]);

    setUpEnvironment();

    const sources = new Sources.SourcesPanel.SourcesPanel();

    const event = new Event('contextmenu');
    sinon.stub(event, 'target').value(document);
    const contextMenu = new UI.ContextMenu.ContextMenu(event);

    const uiSourceCode = createStubUISourceCode();
    sources.appendApplicableItems(event, contextMenu, uiSourceCode);

    const debugWithAiItem = contextMenu.buildDescriptor().subItems?.find(item => item.label === 'Debug with AI');
    assert.exists(debugWithAiItem);
    assert.isUndefined(debugWithAiItem.subItems);
    assert.strictEqual(UI.Context.Context.instance().flavor(Workspace.UISourceCode.UISourceCode), uiSourceCode);
  });

  it('omits Debug with AI item when action is not registered', () => {
    setUpEnvironment();

    const sources = new Sources.SourcesPanel.SourcesPanel();

    const event = new Event('contextmenu');
    sinon.stub(event, 'target').value(document);
    const contextMenu = new UI.ContextMenu.ContextMenu(event);

    const uiSourceCode = createStubUISourceCode();
    sources.appendApplicableItems(event, contextMenu, uiSourceCode);

    const debugWithAiItem = contextMenu.buildDescriptor().subItems?.find(item => item.label === 'Debug with AI');
    assert.isUndefined(debugWithAiItem);
  });

  it('notifies ViewManager when debugger sidebar is toggled', () => {
    setUpEnvironment();
    const sources = new Sources.SourcesPanel.SourcesPanel();
    const viewManager = UI.ViewManager.ViewManager.instance();
    const visibilitySpy = sinon.spy();
    viewManager.addEventListener(UI.ViewManager.Events.VIEW_VISIBILITY_CHANGED, visibilitySpy);

    sources.toggleDebuggerSidebar();

    sinon.assert.calledWith(
        visibilitySpy,
        sinon.match({data: sinon.match({location: sinon.match.string, revealedViewId: sinon.match.any})}));

    sources.toggleDebuggerSidebar();

    sinon.assert.calledWith(
        visibilitySpy, sinon.match({data: sinon.match({location: sinon.match.string, hiddenViewId: sinon.match.any})}));
  });
  it('clears the UISourceCode flavor when the editor for it is closed', () => {
    setUpEnvironment();
    const sources = new Sources.SourcesPanel.SourcesPanel();
    const context = UI.Context.Context.instance();
    const uiSourceCode = createStubUISourceCode();
    context.setFlavor(Workspace.UISourceCode.UISourceCode, uiSourceCode);

    sources.sourcesView().dispatchEventToListeners(Sources.SourcesView.Events.EDITOR_CLOSED,
                                                   {uiSourceCode, wasSelected: true});

    assert.isNull(context.flavor(Workspace.UISourceCode.UISourceCode));
  });

  it('clears the UISourceCode flavor when a duplicate editor for it is closed', () => {
    setUpEnvironment();
    const sources = new Sources.SourcesPanel.SourcesPanel();
    const context = UI.Context.Context.instance();
    const canonicalSourceCode = createStubUISourceCode();
    const duplicateSourceCode = createStubUISourceCode();
    canonicalSourceCode.canonicalScriptId.returns('script1');
    duplicateSourceCode.canonicalScriptId.returns('script1');
    context.setFlavor(Workspace.UISourceCode.UISourceCode, duplicateSourceCode);

    sources.sourcesView().dispatchEventToListeners(Sources.SourcesView.Events.EDITOR_CLOSED,
                                                   {uiSourceCode: canonicalSourceCode, wasSelected: true});

    assert.isNull(context.flavor(Workspace.UISourceCode.UISourceCode));
  });

  it('keeps the UISourceCode flavor when the editor for another file is closed', () => {
    setUpEnvironment();
    const sources = new Sources.SourcesPanel.SourcesPanel();
    const context = UI.Context.Context.instance();
    const uiSourceCode = createStubUISourceCode();
    context.setFlavor(Workspace.UISourceCode.UISourceCode, uiSourceCode);

    sources.sourcesView().dispatchEventToListeners(Sources.SourcesView.Events.EDITOR_CLOSED,
                                                   {uiSourceCode: createStubUISourceCode(), wasSelected: false});

    assert.strictEqual(context.flavor(Workspace.UISourceCode.UISourceCode), uiSourceCode);
  });

  it('reveals UISourceCode in navigator when editor is selected and auto-reveal is enabled', () => {
    setUpEnvironment();
    const sources = new Sources.SourcesPanel.SourcesPanel();
    const revealStub = sinon.stub(sources, 'revealInNavigator');
    const uiSourceCode = createStubUISourceCode();

    Common.Settings.Settings.instance()
        .resolve(SettingsUI.SourcesSettings.autoRevealInNavigatorSettingDescriptor)
        .set(true);

    sources.sourcesView().dispatchEventToListeners(Sources.SourcesView.Events.EDITOR_SELECTED, uiSourceCode);

    sinon.assert.calledOnceWithExactly(revealStub, uiSourceCode, true);
  });

  it('does not reveal UISourceCode in navigator when editor is selected and auto-reveal is disabled', () => {
    setUpEnvironment();
    const sources = new Sources.SourcesPanel.SourcesPanel();
    const revealStub = sinon.stub(sources, 'revealInNavigator');
    const uiSourceCode = createStubUISourceCode();

    Common.Settings.Settings.instance()
        .resolve(SettingsUI.SourcesSettings.autoRevealInNavigatorSettingDescriptor)
        .set(false);

    sources.sourcesView().dispatchEventToListeners(Sources.SourcesView.Events.EDITOR_SELECTED, uiSourceCode);

    sinon.assert.notCalled(revealStub);
  });

  it('announces navigator and debugger sidebar toggles', () => {
    setUpEnvironment();
    const sources = new Sources.SourcesPanel.SourcesPanel();
    const alertSpy = sinon.spy(UI.ARIAUtils.LiveAnnouncer, 'alert');

    sources.toggleNavigatorSidebar();
    sources.toggleNavigatorSidebar();
    sources.toggleDebuggerSidebar();
    sources.toggleDebuggerSidebar();

    assert.deepEqual(alertSpy.args.map(args => args[0]), [
      'Navigator sidebar hidden',
      'Navigator sidebar shown',
      'Debugger sidebar hidden',
      'Debugger sidebar shown',
    ]);
  });

  describe('handleBeforeUnload', () => {
    function createBeforeUnloadEvent(returnValue = false): Event {
      const event = new Event('beforeunload');
      Object.defineProperty(event, 'returnValue', {value: returnValue, writable: true});
      return event;
    }

    it('sets returnValue and reveals dirty FileSystem source codes', () => {
      setUpEnvironment();
      const workspace = Workspace.Workspace.WorkspaceImpl.instance();
      const dirtyFileSystemCode = sinon.createStubInstance(Workspace.UISourceCode.UISourceCode);
      dirtyFileSystemCode.isDirty.returns(true);
      const cleanFileSystemCode = sinon.createStubInstance(Workspace.UISourceCode.UISourceCode);
      cleanFileSystemCode.isDirty.returns(false);
      sinon.stub(workspace, 'uiSourceCodesForProjectType')
          .withArgs(Workspace.Workspace.projectTypes.FileSystem)
          .returns([dirtyFileSystemCode, cleanFileSystemCode]);

      const showViewStub = UI.ViewManager.ViewManager.instance().showView as sinon.SinonStub;
      const revealStub = sinon.stub(Common.Revealer.RevealerRegistry.instance(), 'reveal').resolves();

      const sources = new Sources.SourcesPanel.SourcesPanel();
      const event = createBeforeUnloadEvent();
      sources.handleBeforeUnload(event);

      assert.isTrue(event.returnValue);
      sinon.assert.calledWith(showViewStub, 'sources');
      sinon.assert.calledOnceWithExactly(revealStub, dirtyFileSystemCode, false);
    });

    it('ignores dirty source codes from other project types and clean FileSystem source codes', () => {
      setUpEnvironment();
      const {uiSourceCode: dirtyNetworkCode} = createContentProviderUISourceCode({
        url: urlString`https://example.com/script.js`,
        mimeType: 'text/javascript',
        projectType: Workspace.Workspace.projectTypes.Network,
      });
      dirtyNetworkCode.setWorkingCopy('modified');
      assert.isTrue(dirtyNetworkCode.isDirty());

      const {uiSourceCode: cleanFileSystemCode} = createFileSystemUISourceCode({
        url: urlString`file:///path/to/clean.js`,
        mimeType: 'text/javascript',
      });
      assert.isFalse(cleanFileSystemCode.isDirty());

      const showViewStub = UI.ViewManager.ViewManager.instance().showView as sinon.SinonStub;
      const revealStub = sinon.stub(Common.Revealer.RevealerRegistry.instance(), 'reveal').resolves();

      const sources = new Sources.SourcesPanel.SourcesPanel();
      const event = createBeforeUnloadEvent();
      sources.handleBeforeUnload(event);

      assert.isFalse(event.returnValue);
      sinon.assert.notCalled(showViewStub);
      sinon.assert.notCalled(revealStub);
    });

    it('does nothing if another handler already set returnValue', () => {
      setUpEnvironment();
      const workspace = Workspace.Workspace.WorkspaceImpl.instance();
      const uiSourceCodesSpy = sinon.spy(workspace, 'uiSourceCodesForProjectType');

      const sources = new Sources.SourcesPanel.SourcesPanel();
      const event = createBeforeUnloadEvent(true);
      sources.handleBeforeUnload(event);

      sinon.assert.notCalled(uiSourceCodesSpy);
    });
  });

  it('passes layout and sidebar state to view and updates on toggles and position changes', () => {
    setUpEnvironment();
    const view = createViewFunctionStub(Sources.SourcesPanel.SourcesPanel);
    const sources = new Sources.SourcesPanel.SourcesPanel(view);

    assert.isTrue(view.input.isNavigatorSidebarOpen);
    assert.isTrue(view.input.isDebuggerSidebarOpen);
    assert.isFalse(view.input.isVertical);
    assert.exists(view.input.debuggerSidebarTabbedPane);
    assert.strictEqual(view.input.sourcesView, sources.sourcesView());

    sources.toggleNavigatorSidebar();
    assert.isFalse(view.input.isNavigatorSidebarOpen);

    sources.toggleDebuggerSidebar();
    assert.isFalse(view.input.isDebuggerSidebarOpen);

    Common.Settings.Settings.instance().resolve(SettingsUI.MainSettings.sidebarPositionSettingDescriptor).set('right');
    assert.isTrue(view.input.isVertical);
    assert.isNull(view.input.debuggerSidebarTabbedPane);

    const reloadedView = createViewFunctionStub(Sources.SourcesPanel.SourcesPanel);
    new Sources.SourcesPanel.SourcesPanel(reloadedView);
    assert.isFalse(reloadedView.input.isNavigatorSidebarOpen);
    assert.isFalse(reloadedView.input.isDebuggerSidebarOpen);
  });

  it('restores sidebar open states from existing split view settings', () => {
    setUpEnvironment();
    Common.Settings.Settings.instance().createSetting('sources-panel-navigator-split-view-state', {}).set({
      vertical: {size: 200, showMode: UI.SplitWidget.ShowMode.ONLY_MAIN},
    });
    Common.Settings.Settings.instance().createSetting('sources-panel-split-view-state', {}).set({
      vertical: {size: 300, showMode: UI.SplitWidget.ShowMode.ONLY_MAIN},
      horizontal: {size: 300, showMode: UI.SplitWidget.ShowMode.BOTH},
    });

    Common.Settings.Settings.instance().resolve(SettingsUI.MainSettings.sidebarPositionSettingDescriptor).set('right');
    const rightView = createViewFunctionStub(Sources.SourcesPanel.SourcesPanel);
    new Sources.SourcesPanel.SourcesPanel(rightView);
    assert.isFalse(rightView.input.isNavigatorSidebarOpen);
    assert.isFalse(rightView.input.isDebuggerSidebarOpen);

    Common.Settings.Settings.instance().resolve(SettingsUI.MainSettings.sidebarPositionSettingDescriptor).set('bottom');
    const bottomView = createViewFunctionStub(Sources.SourcesPanel.SourcesPanel);
    new Sources.SourcesPanel.SourcesPanel(bottomView);
    assert.isFalse(bottomView.input.isNavigatorSidebarOpen);
    assert.isTrue(bottomView.input.isDebuggerSidebarOpen);
  });

  it('invokes long resume and terminate execution when view callbacks are triggered', () => {
    setUpEnvironment();
    const view = createViewFunctionStub(Sources.SourcesPanel.SourcesPanel);
    new Sources.SourcesPanel.SourcesPanel(view);

    const target = sinon.createStubInstance(SDK.Target.Target);
    const debuggerModel = sinon.createStubInstance(SDK.DebuggerModel.DebuggerModel);
    const runtimeModel = sinon.createStubInstance(SDK.RuntimeModel.RuntimeModel);
    debuggerModel.runtimeModel.returns(runtimeModel);
    debuggerModel.target.returns(target);
    debuggerModel.isPaused.returns(true);
    const pausedDetails = sinon.createStubInstance(SDK.DebuggerModel.DebuggerPausedDetails);
    pausedDetails.debuggerModel = debuggerModel;
    debuggerModel.debuggerPausedDetails.returns(pausedDetails);
    target.model.withArgs(SDK.DebuggerModel.DebuggerModel).returns(debuggerModel);
    UI.Context.Context.instance().setFlavor(SDK.Target.Target, target);

    view.input.onLongResume();
    sinon.assert.calledOnceWithExactly(debuggerModel.skipAllPausesUntilReloadOrTimeout, 500);
    sinon.assert.calledOnce(debuggerModel.resume);

    UI.Context.Context.instance().setFlavor(SDK.Target.Target, null);
    UI.Context.Context.instance().setFlavor(SDK.Target.Target, target);

    view.input.onTerminateExecution();
    sinon.assert.calledOnce(runtimeModel.terminateExecution);
    sinon.assert.calledTwice(debuggerModel.resume);
  });

  describe('recurring pause escape actions', () => {
    afterEach(() => {
      UI.Context.Context.instance().setFlavor(SDK.Target.Target, null);
      UI.Context.Context.instance().setFlavor(SDK.DebuggerModel.DebuggerPausedDetails, null);
    });

    it('re-renders debuggerPausedMessage when breakpointsActive changes while paused', () => {
      setUpEnvironment();
      const view = createViewFunctionStub(Sources.SourcesPanel.SourcesPanel);
      new Sources.SourcesPanel.SourcesPanel(view);
      const renderStub = sinon.stub(view.input.debuggerPausedMessage, 'render').resolves();

      const target = sinon.createStubInstance(SDK.Target.Target);
      const debuggerModel = sinon.createStubInstance(SDK.DebuggerModel.DebuggerModel);
      const pausedDetails = sinon.createStubInstance(SDK.DebuggerModel.DebuggerPausedDetails);
      pausedDetails.debuggerModel = debuggerModel;
      debuggerModel.target.returns(target);
      debuggerModel.isPaused.returns(true);
      debuggerModel.debuggerPausedDetails.returns(pausedDetails);
      target.model.withArgs(SDK.DebuggerModel.DebuggerModel).returns(debuggerModel);
      UI.Context.Context.instance().setFlavor(SDK.Target.Target, target);

      renderStub.resetHistory();
      Common.Settings.Settings.instance().resolve(SDK.SDKSettings.breakpointsActiveSettingDescriptor).set(false);

      sinon.assert.calledOnce(renderStub);
      assert.strictEqual(renderStub.firstCall.args[0], pausedDetails);
    });
  });

  describe('debugger pause button synchronization', () => {
    setupRuntimeHooks();

    interface ActionState {
      toggleToggled: boolean;
      toggleEnabled: boolean;
      stepOver: boolean;
      stepInto: boolean;
      stepOut: boolean;
      step: boolean;
    }

    interface UpdateGate {
      read: PromiseWithResolvers<void>;
      complete: PromiseWithResolvers<void>;
    }

    const PAUSED_ACTION_STATE: ActionState = {
      toggleToggled: true,
      toggleEnabled: true,
      stepOver: true,
      stepInto: true,
      stepOut: true,
      step: true,
    };

    const RESUMED_ACTION_STATE: ActionState = {
      toggleToggled: false,
      toggleEnabled: true,
      stepOver: false,
      stepInto: false,
      stepOut: false,
      step: false,
    };

    let panel: Sources.SourcesPanel.SourcesPanel|undefined;
    let pausedListener: EventListener|undefined;

    afterEach(() => {
      if (pausedListener) {
        window.removeEventListener('DevTools.DebuggerPaused', pausedListener);
        pausedListener = undefined;
      }
      if (panel) {
        window.removeEventListener('beforeunload', panel.handleBeforeUnload, true);
        panel = undefined;
      }
      UI.Context.Context.instance().setFlavor(SDK.Target.Target, null);
      UI.Context.Context.instance().setFlavor(SDK.DebuggerModel.DebuggerPausedDetails, null);
    });

    function createPausedDetails(debuggerModel: SDK.DebuggerModel.DebuggerModel):
        SDK.DebuggerModel.DebuggerPausedDetails {
      return new SDK.DebuggerModel.DebuggerPausedDetails(debuggerModel, [], Protocol.Debugger.PausedEventReason.Other,
                                                         undefined, []);
    }

    async function finishGate(gate: UpdateGate): Promise<void> {
      await gate.read.promise;
      const settled = gate.complete.promise.then(function() {});
      gate.complete.resolve();
      await settled;
    }

    async function setUpPauseSync() {
      setUpEnvironment();
      registerActions([
        {
          actionId: 'debugger.toggle-pause',
          category: UI.ActionRegistration.ActionCategory.DEBUGGER,
          toggleable: true,
          options: [
            {value: true, title: () => 'Pause script execution' as Platform.UIString.LocalizedString},
            {value: false, title: () => 'Resume script execution' as Platform.UIString.LocalizedString},
          ],
        },
        {
          actionId: 'debugger.toggle-breakpoints-active',
          category: UI.ActionRegistration.ActionCategory.DEBUGGER,
          toggleable: true,
          options: [
            {value: true, title: () => 'Deactivate breakpoints' as Platform.UIString.LocalizedString},
            {value: false, title: () => 'Activate breakpoints' as Platform.UIString.LocalizedString},
          ],
        },
      ]);

      const actionRegistry = UI.ActionRegistry.ActionRegistry.instance();
      const togglePause = actionRegistry.getAction('debugger.toggle-pause');
      const stepOver = actionRegistry.getAction('debugger.step-over');
      const stepInto = actionRegistry.getAction('debugger.step-into');
      const stepOut = actionRegistry.getAction('debugger.step-out');
      const step = actionRegistry.getAction('debugger.step');

      function readActionState(): ActionState {
        return {
          toggleToggled: togglePause.toggled(),
          toggleEnabled: togglePause.enabled(),
          stepOver: stepOver.enabled(),
          stepInto: stepInto.enabled(),
          stepOut: stepOut.enabled(),
          step: step.enabled(),
        };
      }

      const target = env.universe.createTarget();
      const debuggerModel = target.model(SDK.DebuggerModel.DebuggerModel);
      assert.exists(debuggerModel);
      const pausedDetailsStub = sinon.stub(debuggerModel, 'debuggerPausedDetails').returns(null);
      sinon.stub(debuggerModel, 'stepOver').resolves();

      const renderStub = sinon.stub(Sources.DebuggerPausedMessage.DebuggerPausedMessage.prototype, 'render').resolves();
      const view = createViewFunctionStub(Sources.SourcesPanel.SourcesPanel);
      const sourcesPanel = new Sources.SourcesPanel.SourcesPanel(view);
      panel = sourcesPanel;

      UI.Context.Context.instance().setFlavor(SDK.Target.Target, target);
      if (!togglePause.enabled()) {
        await togglePause.once(UI.ActionRegistration.Events.ENABLED);
      }
      renderStub.resetHistory();

      const updateGates: UpdateGate[] = [];
      sinon.stub(view.input.debuggerPausedMessage, 'updateComplete').get(function() {
        const gate = updateGates.shift();
        if (gate) {
          gate.read.resolve();
          return gate.complete.promise;
        }
        return Promise.resolve();
      });

      function enqueueUpdateGate(): UpdateGate {
        const gate: UpdateGate = {
          read: Promise.withResolvers<void>(),
          complete: Promise.withResolvers<void>(),
        };
        updateGates.push(gate);
        return gate;
      }

      const recordedStates: ActionState[] = [];
      pausedListener = function() {
        recordedStates.push(readActionState());
      };
      window.addEventListener('DevTools.DebuggerPaused', pausedListener);

      return {
        panel: sourcesPanel,
        debuggerModel,
        pausedDetailsStub,
        renderStub,
        enqueueUpdateGate,
        readActionState,
        recordedStates,
      };
    }

    it('waits for render and updateComplete before enabling step actions and firing DevTools.DebuggerPaused',
       async () => {
         const {debuggerModel, pausedDetailsStub, renderStub, enqueueUpdateGate, readActionState, recordedStates} =
             await setUpPauseSync();
         const renderDeferred = Promise.withResolvers<void>();
         renderStub.returns(renderDeferred.promise);
         const gate = enqueueUpdateGate();
         const pausedEvent = getEventPromise(window, 'DevTools.DebuggerPaused');

         pausedDetailsStub.returns(createPausedDetails(debuggerModel));
         debuggerModel.dispatchEventToListeners(SDK.DebuggerModel.Events.DebuggerPaused, debuggerModel);

         assert.lengthOf(recordedStates, 0);
         assert.deepEqual(readActionState(), RESUMED_ACTION_STATE);

         renderDeferred.resolve();
         await gate.read.promise;

         assert.lengthOf(recordedStates, 0);
         assert.deepEqual(readActionState(), RESUMED_ACTION_STATE);

         gate.complete.resolve();
         await pausedEvent;

         assert.deepEqual(recordedStates, [PAUSED_ACTION_STATE]);
       });

    it('clears paused details on stepOver and ignores a stale resume update after a newer pause', async () => {
      const ctx = await setUpPauseSync();

      const firstPausedEvent = getEventPromise(window, 'DevTools.DebuggerPaused');
      ctx.pausedDetailsStub.returns(createPausedDetails(ctx.debuggerModel));
      ctx.debuggerModel.dispatchEventToListeners(SDK.DebuggerModel.Events.DebuggerPaused, ctx.debuggerModel);
      await firstPausedEvent;

      ctx.renderStub.resetHistory();
      const resumeRender = Promise.withResolvers<void>();
      const nextPauseRender = Promise.withResolvers<void>();
      ctx.renderStub.onFirstCall().returns(resumeRender.promise);
      ctx.renderStub.onSecondCall().returns(nextPauseRender.promise);

      ctx.panel.stepOver();
      sinon.assert.calledOnce(ctx.renderStub);
      assert.isNull(ctx.renderStub.firstCall.args[0]);

      const nextDetails = createPausedDetails(ctx.debuggerModel);
      ctx.pausedDetailsStub.returns(nextDetails);
      const nextPausedEvent = getEventPromise(window, 'DevTools.DebuggerPaused');
      ctx.debuggerModel.dispatchEventToListeners(SDK.DebuggerModel.Events.DebuggerPaused, ctx.debuggerModel);
      sinon.assert.calledTwice(ctx.renderStub);
      assert.strictEqual(ctx.renderStub.secondCall.args[0], nextDetails);

      nextPauseRender.resolve();
      await nextPausedEvent;
      assert.deepEqual(ctx.readActionState(), PAUSED_ACTION_STATE);

      const staleGate = ctx.enqueueUpdateGate();
      resumeRender.resolve();
      await finishGate(staleGate);

      assert.deepEqual(ctx.readActionState(), PAUSED_ACTION_STATE);
      assert.lengthOf(ctx.recordedStates, 2);
    });

    it('suppresses a pending DevTools.DebuggerPaused event when resuming before render completes', async () => {
      const ctx = await setUpPauseSync();

      const pauseRender = Promise.withResolvers<void>();
      const resumeRender = Promise.withResolvers<void>();
      ctx.renderStub.onFirstCall().returns(pauseRender.promise);
      ctx.renderStub.onSecondCall().returns(resumeRender.promise);

      ctx.pausedDetailsStub.returns(createPausedDetails(ctx.debuggerModel));
      ctx.debuggerModel.dispatchEventToListeners(SDK.DebuggerModel.Events.DebuggerPaused, ctx.debuggerModel);
      ctx.panel.stepOver();

      const resumeGate = ctx.enqueueUpdateGate();
      resumeRender.resolve();
      await finishGate(resumeGate);

      const stalePauseGate = ctx.enqueueUpdateGate();
      pauseRender.resolve();
      await finishGate(stalePauseGate);

      assert.lengthOf(ctx.recordedStates, 0);
      assert.deepEqual(ctx.readActionState(), RESUMED_ACTION_STATE);
    });

    it('fires DevTools.DebuggerPaused once when another paused update supersedes a pending pause', async () => {
      const {debuggerModel, pausedDetailsStub, renderStub, enqueueUpdateGate, recordedStates} = await setUpPauseSync();

      const firstRender = Promise.withResolvers<void>();
      const secondRender = Promise.withResolvers<void>();
      renderStub.onFirstCall().returns(firstRender.promise);
      renderStub.onSecondCall().returns(secondRender.promise);

      pausedDetailsStub.returns(createPausedDetails(debuggerModel));
      debuggerModel.dispatchEventToListeners(SDK.DebuggerModel.Events.DebuggerPaused, debuggerModel);
      Common.Settings.Settings.instance().resolve(SDK.SDKSettings.breakpointsActiveSettingDescriptor).set(false);

      const firstGate = enqueueUpdateGate();
      firstRender.resolve();
      await finishGate(firstGate);
      assert.lengthOf(recordedStates, 0);

      const pausedEvent = getEventPromise(window, 'DevTools.DebuggerPaused');
      secondRender.resolve();
      await pausedEvent;

      assert.deepEqual(recordedStates, [PAUSED_ACTION_STATE]);
    });

    it('fires DevTools.DebuggerPaused immediately when another target pauses while already paused', async () => {
      const {debuggerModel, pausedDetailsStub, renderStub, recordedStates} = await setUpPauseSync();

      const firstPausedEvent = getEventPromise(window, 'DevTools.DebuggerPaused');
      pausedDetailsStub.returns(createPausedDetails(debuggerModel));
      debuggerModel.dispatchEventToListeners(SDK.DebuggerModel.Events.DebuggerPaused, debuggerModel);
      await firstPausedEvent;
      renderStub.resetHistory();

      const otherTarget = env.universe.createTarget({id: 'other-target' as Protocol.Target.TargetID});
      const otherDebuggerModel = otherTarget.model(SDK.DebuggerModel.DebuggerModel);
      assert.exists(otherDebuggerModel);
      sinon.stub(otherDebuggerModel, 'debuggerPausedDetails').returns(createPausedDetails(otherDebuggerModel));
      otherDebuggerModel.dispatchEventToListeners(SDK.DebuggerModel.Events.DebuggerPaused, otherDebuggerModel);

      sinon.assert.notCalled(renderStub);
      assert.lengthOf(recordedStates, 2);
    });
  });

  describe('QuickSourceView', () => {
    it('passes sourcesView to view when shown in wrapper and clears it when hidden', () => {
      setUpEnvironment();
      const panelView = createViewFunctionStub(Sources.SourcesPanel.SourcesPanel);
      const panel = new Sources.SourcesPanel.SourcesPanel(panelView);
      sinon.stub(Sources.SourcesPanel.SourcesPanel, 'instance').returns(panel);
      const view = createViewFunctionStub(Sources.SourcesPanel.QuickSourceView);
      const quickSourceView = new Sources.SourcesPanel.QuickSourceView(view);

      assert.isNull(view.input.sourcesView);
      assert.strictEqual(panelView.input.sourcesView, panel.sourcesView());

      quickSourceView.showViewInWrapper();
      assert.strictEqual(view.input.sourcesView, panel.sourcesView());
      assert.isNull(panelView.input.sourcesView);

      quickSourceView.hideViewInWrapper();
      assert.isNull(view.input.sourcesView);
      assert.strictEqual(panelView.input.sourcesView, panel.sourcesView());
    });
  });

  describe('UILocationRevealer', () => {
    setupRuntimeHooks();

    it('reveals a UILocation in SourcesPanel and positions the editor at line and column', async () => {
      setUpEnvironment();
      const sources = new Sources.SourcesPanel.SourcesPanel();
      sinon.stub(Sources.SourcesPanel.SourcesPanel, 'instance').returns(sources);
      sources.markAsRoot();
      renderElementIntoDOM(sources, {includeCommonStyles: true, width: 800, height: 400});

      try {
        const {uiSourceCode} = createContentProviderUISourceCode({
          url: urlString`http://example.com/bar.js`,
          content: '// line 1\n// line 2\nvar bar = 1;\n// line 4\n',
          mimeType: 'text/javascript',
        });
        const showViewStub = UI.ViewManager.ViewManager.instance().showView as sinon.SinonStub;
        const contentSet = spyCall(Sources.UISourceCodeFrame.UISourceCodeFrame.prototype, 'setContent');

        await new Sources.SourcesPanel.UILocationRevealer().reveal(uiSourceCode.uiLocation(2, 1));
        const {result: setContentPromise} = await contentSet;
        await setContentPromise;
        await UI.Widget.Widget.allUpdatesComplete;

        const sourceFrame = sources.sourcesView().currentSourceFrame();
        assert.exists(sourceFrame);
        const head = sourceFrame.textEditor.state.selection.main.head;
        assert.deepEqual(
            {
              showViewCalls: showViewStub.args,
              currentUISourceCode: sources.sourcesView().currentUISourceCode(),
              selection: sourceFrame.textEditor.toLineColumn(head),
            },
            {
              showViewCalls: [['sources']],
              currentUISourceCode: uiSourceCode,
              selection: {lineNumber: 2, columnNumber: 1},
            },
        );
      } finally {
        sources.detach();
        window.removeEventListener('beforeunload', sources.handleBeforeUnload, true);
      }
    });
  });
});

describe('SourcesPanel.DEFAULT_VIEW', () => {
  setupLocaleHooks();
  setupSettingsHooks();
  setupRuntimeHooks();

  const DEBUGGER_ACTIONS: UI.ActionRegistration.ActionRegistration[] = [
    {
      actionId: 'debugger.toggle-pause',
      category: UI.ActionRegistration.ActionCategory.DEBUGGER,
      iconClass: UI.ActionRegistration.IconClass.LARGEICON_PAUSE,
      toggleable: true,
      toggledIconClass: UI.ActionRegistration.IconClass.LARGEICON_RESUME,
      options: [
        {value: true, title: () => 'Pause script execution' as Platform.UIString.LocalizedString},
        {value: false, title: () => 'Resume script execution' as Platform.UIString.LocalizedString},
      ],
    },
    {
      actionId: 'debugger.step-over',
      category: UI.ActionRegistration.ActionCategory.DEBUGGER,
      iconClass: UI.ActionRegistration.IconClass.LARGEICON_STEP_OVER,
      title: () => 'Step over next function call' as Platform.UIString.LocalizedString,
    },
    {
      actionId: 'debugger.step-into',
      category: UI.ActionRegistration.ActionCategory.DEBUGGER,
      iconClass: UI.ActionRegistration.IconClass.LARGE_ICON_STEP_INTO,
      title: () => 'Step into next function call' as Platform.UIString.LocalizedString,
    },
    {
      actionId: 'debugger.step-out',
      category: UI.ActionRegistration.ActionCategory.DEBUGGER,
      iconClass: UI.ActionRegistration.IconClass.LARGE_ICON_STEP_OUT,
      title: () => 'Step out of current function' as Platform.UIString.LocalizedString,
    },
    {
      actionId: 'debugger.step',
      category: UI.ActionRegistration.ActionCategory.DEBUGGER,
      iconClass: UI.ActionRegistration.IconClass.LARGE_ICON_STEP,
      title: () => 'Step' as Platform.UIString.LocalizedString,
    },
    {
      actionId: 'debugger.toggle-breakpoints-active',
      category: UI.ActionRegistration.ActionCategory.DEBUGGER,
      iconClass: UI.ActionRegistration.IconClass.BREAKPOINT_CROSSED,
      toggledIconClass: UI.ActionRegistration.IconClass.BREAKPOINT_CROSSED_FILLED,
      toggleable: true,
      options: [
        {value: true, title: () => 'Deactivate breakpoints' as Platform.UIString.LocalizedString},
        {value: false, title: () => 'Activate breakpoints' as Platform.UIString.LocalizedString},
      ],
    },
  ];

  let universe: TestUniverse;

  beforeEachWithTeardown(
      () => {
        for (const action of DEBUGGER_ACTIONS) {
          UI.ActionRegistration.maybeRemoveActionExtension(action.actionId);
          UI.ActionRegistration.registerActionExtension(action);
        }
        const actionRegistry = UI.ActionRegistry.ActionRegistry.instance();
        UI.ShortcutRegistry.ShortcutRegistry.instance({forceNew: null, actionRegistry});
        UI.ZoomManager.ZoomManager.instance({
          forceNew: null,
          win: window,
          frontendHost: Host.InspectorFrontendHost.InspectorFrontendHostInstance,
        });
        universe = new TestUniverse();
        setTestUniverseForWidgets(universe);
      },
      () => {
        universe.dispose();
        UI.ZoomManager.ZoomManager.removeInstance();
        for (const action of DEBUGGER_ACTIONS) {
          UI.ActionRegistration.maybeRemoveActionExtension(action.actionId);
        }
        UI.ShortcutRegistry.ShortcutRegistry.removeInstance();
        UI.ActionRegistry.ActionRegistry.reset();
      });

  beforeEach(() => {
    const togglePause = UI.ActionRegistry.ActionRegistry.instance().getAction('debugger.toggle-pause');
    togglePause.setEnabled(true);
    togglePause.setToggled(true);
    for (const id of ['debugger.step-over', 'debugger.step-into', 'debugger.step-out', 'debugger.step']) {
      UI.ActionRegistry.ActionRegistry.instance().getAction(id).setEnabled(true);
    }
    const toggleBreakpoints =
        UI.ActionRegistry.ActionRegistry.instance().getAction('debugger.toggle-breakpoints-active');
    toggleBreakpoints.setEnabled(true);
    toggleBreakpoints.setToggled(false);
  });

  function createSimpleView(id: Lowercase<string>, title: string, widget: UI.Widget.Widget): UI.View.View {
    const view = new UI.View.SimpleView({title: i18n.i18n.lockedString(title), viewId: id});
    sinon.stub(view, 'widget').resolves(widget);
    sinon.stub(view, 'toolbarItems').resolves(Lit.nothing);
    return view;
  }

  async function renderSourcesPanelView(isVertical: boolean, width: number): Promise<UI.Widget.VBox> {
    const panel = new UI.Widget.VBox();
    panel.element.classList.add('panel', 'sources');
    renderElementIntoDOM(panel, {includeCommonStyles: true, width, height: 400});
    if (panel.element.parentElement) {
      panel.element.parentElement.style.position = 'relative';
    }

    const navigatorTabbedPane = new UI.TabbedPane.TabbedPane();
    navigatorTabbedPane.element.classList.add('navigator-tabbed-pane');
    navigatorTabbedPane.setMinimumSize(100, 25);
    navigatorTabbedPane.appendTab('navigator-network', 'Page',
                                  new UI.EmptyWidget.EmptyWidget('No files', 'Page files'));

    const debuggerPausedMessage = new Sources.DebuggerPausedMessage.DebuggerPausedMessage(undefined, [
      universe.eventBreakpointsManager,
      universe.debuggerWorkspaceBinding,
      universe.breakpointManager,
      universe.settings,
    ]);
    const pausedDetails = new SDK.DebuggerModel.DebuggerPausedDetails(
        sinon.createStubInstance(SDK.DebuggerModel.DebuggerModel),
        [],
        Protocol.Debugger.PausedEventReason.EventListener,
        {eventName: 'instrumentation:setTimeout'},
        [],
    );
    await debuggerPausedMessage.render(pausedDetails, universe.debuggerWorkspaceBinding, universe.breakpointManager);
    await debuggerPausedMessage.updateComplete;

    const stackedPane = new UI.StackedPane.StackedPane(() => null, () => {});
    stackedPane.element.classList.add('y-overflow-only');
    const tallContent = new UI.Widget.VBox();
    tallContent.element.style.height = '260px';
    tallContent.element.textContent = 'Breakpoint item';
    const breakpointsView = createSimpleView('sources.js-breakpoints', 'Breakpoints', tallContent);
    const callStackView = createSimpleView('sources.callstack', 'Call Stack', new UI.Widget.VBox());
    stackedPane.appendView(breakpointsView);
    stackedPane.appendView(callStackView);
    await stackedPane.expandView(breakpointsView);

    let debuggerSidebarTabbedPane: UI.TabbedPane.TabbedPane|null = null;
    if (!isVertical) {
      debuggerSidebarTabbedPane = new UI.TabbedPane.TabbedPane();
      debuggerSidebarTabbedPane.appendTab('sources.scope-chain', 'Scope',
                                          new UI.EmptyWidget.EmptyWidget('Not paused', ''));
      debuggerSidebarTabbedPane.appendTab('sources.watch', 'Watch',
                                          new UI.EmptyWidget.EmptyWidget('No watch expressions', ''));
    }

    Sources.SourcesPanel.DEFAULT_VIEW(
        {
          isVertical,
          isNavigatorSidebarOpen: true,
          isDebuggerSidebarOpen: true,
          isTraceApp: false,
          navigatorTabbedPane,
          sourcesView: null,
          debuggerPausedMessage,
          sidebarPaneStackWidget: stackedPane,
          debuggerSidebarTabbedPane,
          onNavigatorSplitChange: () => {},
          onDebuggerSplitChange: () => {},
          onTerminateExecution: () => {},
          onLongResume: () => {},
          onDrop: () => {},
        },
        undefined,
        panel.contentElement,
    );

    await UI.Widget.Widget.flushPendingUpdatesForTesting();
    await doubleRaf();
    return panel;
  }

  it('renders horizontal layout with navigator, debug toolbar, paused message, and stacked pane', async () => {
    await renderSourcesPanelView(/* isVertical= */ false, 600);

    await assertScreenshot('sources/sources-panel-horizontal.png');
  });

  it('renders vertical layout with navigator, debug toolbar, paused message, and stacked pane', async () => {
    await renderSourcesPanelView(/* isVertical= */ true, 800);

    await assertScreenshot('sources/sources-panel-vertical.png');
  });
});

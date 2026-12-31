// Copyright 2021 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import * as Host from '../../core/host/host.js';
import * as Platform from '../../core/platform/platform.js';
import * as Root from '../../core/root/root.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as TextUtils from '../../core/text_utils/text_utils.js';
import * as Protocol from '../../generated/protocol.js';
import * as IssuesManager from '../../models/issues_manager/issues_manager.js';
import * as Workspace from '../../models/workspace/workspace.js';
import {getAxeViolations} from '../../testing/AxeHelpers.js';
import {createStackTrace} from '../../testing/ConsoleHelpers.js';
import {findMenuItemWithLabel, getContextMenuForElement, getMenuItemLabels} from '../../testing/ContextMenuHelpers.js';
import {
  assertScreenshot,
  dispatchPasteEvent,
  doubleRaf,
  renderElementIntoDOM,
  setColorScheme,
} from '../../testing/DOMHelpers.js';
import {createTarget, updateHostConfig} from '../../testing/EnvironmentHelpers.js';
import {expectCall, expectCalled} from '../../testing/ExpectStubCall.js';
import {stubFileManager} from '../../testing/FileManagerHelpers.js';
import {registerNoopActions, setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {MockCDPConnection} from '../../testing/MockCDPConnection.js';
import {dispatchEvent} from '../../testing/MockConnection.js';
import {getInitializedResourceTreeModel, MAIN_FRAME_ID, mockResourceTree} from '../../testing/ResourceTreeHelpers.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import type {TestUniverse} from '../../testing/TestUniverse.js';
import {createViewFunctionStub} from '../../testing/ViewFunctionHelpers.js';
import type * as Buttons from '../../ui/components/buttons/buttons.js';
import * as TextEditor from '../../ui/components/text_editor/text_editor.js';
import * as ObjectUI from '../../ui/legacy/components/object_ui/object_ui.js';
import * as Components from '../../ui/legacy/components/utils/utils.js';
import * as UI from '../../ui/legacy/legacy.js';
import {render} from '../../ui/lit/lit.js';
import * as Settings from '../../ui/settings/settings.js';
import {AiCodeCompletionSummaryToolbar} from '../common/common.js';

import * as Console from './console.js';

const {urlString} = Platform.DevToolsPath;

describe('ConsoleView', () => {
  setupLocaleHooks();
  const env = setupGlobalTestUniverseHooks();
  setupRuntimeHooks();
  let consoleView: Console.ConsoleView.ConsoleView;
  let universe: TestUniverse;

  beforeEach(async () => {
    universe = env.universe;
    void universe.debuggerWorkspaceBinding;
    void universe.cssWorkspaceBinding;
    void universe.issuesManager;
    sinon.stub(Workspace.Workspace.WorkspaceImpl, 'instance').returns(universe.workspace);

    registerNoopActions(['console.clear', 'console.clear.history', 'console.create-pin']);
    consoleView = Console.ConsoleView.ConsoleView.instance({forceNew: true, viewportThrottlerTimeout: 0});
    await consoleView.updateComplete;
  });

  afterEach(async () => {
    await consoleView.updateComplete;
    await UI.Widget.Widget.allUpdatesComplete;
    await doubleRaf();
    consoleView.dispose();
    Console.ConsoleView.ConsoleView.clearConsoleViewInstanceForTest();
    consoleView.detach();
  });

  it('expands a minimized drawer when toggling console', () => {
    const inspectorView = UI.InspectorView.InspectorView.instance({forceNew: true});
    const drawerVisibleStub = sinon.stub(inspectorView, 'drawerVisible').returns(true);
    const isDrawerMinimizedStub = sinon.stub(inspectorView, 'isDrawerMinimized').returns(true);
    const setDrawerMinimizedStub = sinon.stub(inspectorView, 'setDrawerMinimized');
    const hasFocusStub = sinon.stub(consoleView, 'hasFocus').returns(false);
    const bringToFrontStub = sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'bringToFront');
    const showStub = sinon.stub(Common.Console.Console.instance(), 'show');
    const focusPromptStub = sinon.stub(consoleView, 'focusPrompt');

    const delegate = new Console.ConsoleView.ActionDelegate();
    assert.isTrue(delegate.handleAction({} as UI.Context.Context, 'console.toggle'));

    sinon.assert.calledOnceWithExactly(setDrawerMinimizedStub, false);
    sinon.assert.calledOnce(showStub);
    sinon.assert.calledOnce(focusPromptStub);
    sinon.assert.calledOnce(bringToFrontStub);

    drawerVisibleStub.restore();
    isDrawerMinimizedStub.restore();
    setDrawerMinimizedStub.restore();
    hasFocusStub.restore();
    bringToFrontStub.restore();
    showStub.restore();
    focusPromptStub.restore();
    UI.InspectorView.InspectorView.removeInstance();
  });

  it('minimizes drawer when console is already shown and focused in expanded drawer', () => {
    const inspectorView = UI.InspectorView.InspectorView.instance({forceNew: true});
    const drawerVisibleStub = sinon.stub(inspectorView, 'drawerVisible').returns(true);
    const isDrawerMinimizedStub = sinon.stub(inspectorView, 'isDrawerMinimized').returns(false);
    const setDrawerMinimizedStub = sinon.stub(inspectorView, 'setDrawerMinimized');
    const minimizeDrawerStub = sinon.stub(inspectorView, 'minimizeDrawer');
    const isShowingStub = sinon.stub(consoleView, 'isShowing').returns(true);
    const hasFocusStub = sinon.stub(consoleView, 'hasFocus').returns(true);
    const bringToFrontStub = sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'bringToFront');
    const showStub = sinon.stub(Common.Console.Console.instance(), 'show');
    const focusPromptStub = sinon.stub(consoleView, 'focusPrompt');

    const delegate = new Console.ConsoleView.ActionDelegate();
    assert.isTrue(delegate.handleAction({} as UI.Context.Context, 'console.toggle'));

    sinon.assert.notCalled(setDrawerMinimizedStub);
    sinon.assert.calledOnce(minimizeDrawerStub);
    sinon.assert.notCalled(showStub);
    sinon.assert.notCalled(focusPromptStub);
    sinon.assert.notCalled(bringToFrontStub);

    drawerVisibleStub.restore();
    isDrawerMinimizedStub.restore();
    setDrawerMinimizedStub.restore();
    minimizeDrawerStub.restore();
    isShowingStub.restore();
    hasFocusStub.restore();
    bringToFrontStub.restore();
    showStub.restore();
    focusPromptStub.restore();
    UI.InspectorView.InspectorView.removeInstance();
  });

  it('focuses console prompt when drawer is expanded but console is not focused', () => {
    const inspectorView = UI.InspectorView.InspectorView.instance({forceNew: true});
    const drawerVisibleStub = sinon.stub(inspectorView, 'drawerVisible').returns(true);
    const isDrawerMinimizedStub = sinon.stub(inspectorView, 'isDrawerMinimized').returns(false);
    const setDrawerMinimizedStub = sinon.stub(inspectorView, 'setDrawerMinimized');
    const minimizeDrawerStub = sinon.stub(inspectorView, 'minimizeDrawer');
    const isShowingStub = sinon.stub(consoleView, 'isShowing').returns(true);
    const hasFocusStub = sinon.stub(consoleView, 'hasFocus').returns(false);
    const bringToFrontStub = sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'bringToFront');
    const showStub = sinon.stub(Common.Console.Console.instance(), 'show');
    const focusPromptStub = sinon.stub(consoleView, 'focusPrompt');

    const delegate = new Console.ConsoleView.ActionDelegate();
    assert.isTrue(delegate.handleAction({} as UI.Context.Context, 'console.toggle'));

    sinon.assert.notCalled(minimizeDrawerStub);
    sinon.assert.notCalled(setDrawerMinimizedStub);
    sinon.assert.calledOnce(bringToFrontStub);
    sinon.assert.calledOnce(showStub);
    sinon.assert.calledOnce(focusPromptStub);

    drawerVisibleStub.restore();
    isDrawerMinimizedStub.restore();
    setDrawerMinimizedStub.restore();
    minimizeDrawerStub.restore();
    isShowingStub.restore();
    hasFocusStub.restore();
    bringToFrontStub.restore();
    showStub.restore();
    focusPromptStub.restore();
    UI.InspectorView.InspectorView.removeInstance();
  });

  it('adds a title to every checkbox label in the settings view', async () => {
    const consoleSettingsCheckboxes =
        consoleView.element.querySelector('.console-settings-pane')!.querySelectorAll('devtools-checkbox');
    assert.lengthOf(consoleSettingsCheckboxes, 10);
    for (const checkbox of consoleSettingsCheckboxes) {
      assert.isTrue(checkbox.shadowRoot?.querySelector('.devtools-checkbox-text')?.hasAttribute('title'));
    }
    // This test transitively schedules a task which may cause errors if the task
    // is run without the environments set in this test. Thus wait for its completion
    // before proceding to the next test.
    await consoleView.getScheduledRefreshPromiseForTest();
  });

  it('invokes onCancel when renderProgress receives a canceled event', () => {
    const target = document.createElement('div');
    const onCancel = sinon.spy();
    render(Console.ConsoleView.renderProgress({title: 'Searching', worked: 1, totalWork: 10, onCancel}), target);
    const indicator = target.querySelector('devtools-progress');
    assert.exists(indicator);

    indicator.dispatchEvent(new Event('canceled'));

    sinon.assert.calledOnce(onCancel);
  });

  it('inserts text into the declarative prompt footer', async () => {
    renderElementIntoDOM(consoleView);
    await UI.Widget.Widget.allUpdatesComplete;
    consoleView.insertIntoPrompt('2 + 2');
    assert.strictEqual(consoleView.prompt.text(), '2 + 2');
  });

  it('lazily mounts ConsolePrompt before initial performUpdate and preserves it after mounting', async () => {
    const unrenderedView = new Console.ConsoleView.ConsoleView(undefined, 0);
    try {
      assert.isNull(unrenderedView.element.querySelector('#console-prompt > devtools-widget'));
      const promptBeforeMount = unrenderedView.prompt;
      promptBeforeMount.insertText('1 + 2');
      renderElementIntoDOM(unrenderedView);
      await UI.Widget.Widget.allUpdatesComplete;
      assert.strictEqual(unrenderedView.prompt, promptBeforeMount);
      assert.strictEqual(unrenderedView.prompt.text(), '1 + 2');
    } finally {
      unrenderedView.dispose();
    }
  });

  it('adds pins via ConsolePinPane', async () => {
    const pinsSetting = Common.Settings.Settings.instance().createLocalSetting<string[]>('console-pins', []);
    renderElementIntoDOM(consoleView);
    await UI.Widget.Widget.allUpdatesComplete;
    assert.deepEqual(pinsSetting.get(), []);
    consoleView.addPin('1 + 1');
    await UI.Widget.Widget.allUpdatesComplete;
    const pinPaneEl = consoleView.element.querySelector<UI.Widget.WidgetElement<Console.ConsolePinPane.ConsolePinPane>>(
        '.console-view-pinpane');
    assert.exists(pinPaneEl?.getWidget());
    assert.deepEqual(pinsSetting.get(), ['1 + 1']);
  });

  it('queues addPin called before initial render', async () => {
    const pinsSetting = Common.Settings.Settings.instance().createLocalSetting<string[]>('console-pins', []);
    const unrenderedView = new Console.ConsoleView.ConsoleView(undefined, 0);
    try {
      unrenderedView.addPin('2 + 3');
      await UI.Widget.Widget.allUpdatesComplete;
      assert.deepEqual(pinsSetting.get(), ['2 + 3']);
    } finally {
      unrenderedView.dispose();
    }
  });

  it('invokes onPromptTextChanged when ConsolePrompt dispatches text-changed', () => {
    const target = renderElementIntoDOM(document.createElement('div'));
    const onPromptTextChanged = sinon.spy();
    Console.ConsoleView.VIEWPORT_FOOTER_VIEW({
      addCompletionsFromHistory: true,
      onPromptPageUp: () => {},
      onPromptShortcut: () => false,
      onPromptFocusIn: () => {},
      onPromptTextChanged,
    },
                                             {}, target);
    const promptEl = target.querySelector<UI.Widget.WidgetElement<Console.ConsolePrompt.ConsolePrompt>>(
        '#console-prompt > devtools-widget');
    const prompt = promptEl?.getWidget();
    assert.exists(prompt);
    prompt.dispatchEventToListeners(Console.ConsolePrompt.Events.TEXT_CHANGED);
    sinon.assert.calledOnce(onPromptTextChanged);
  });

  it('queues clearHistory called before initial render', async () => {
    const historySetting = Common.Settings.Settings.instance().createLocalSetting<string[]>('console-history', []);
    historySetting.set(['previous-command']);
    const unrenderedView = new Console.ConsoleView.ConsoleView(undefined, 0);
    try {
      unrenderedView.clearHistory();
      await UI.Widget.Widget.allUpdatesComplete;
      assert.strictEqual(unrenderedView.prompt.history().length(), 0);
      assert.deepEqual(historySetting.get(), []);
    } finally {
      unrenderedView.dispose();
    }
  });

  it('queues insertIntoPrompt called before initial render', async () => {
    const unrenderedView = new Console.ConsoleView.ConsoleView(undefined, 0);
    try {
      unrenderedView.insertIntoPrompt('fetch("https://example.com")');
      renderElementIntoDOM(unrenderedView);
      await UI.Widget.Widget.allUpdatesComplete;
      assert.strictEqual(unrenderedView.prompt.text(), 'fetch("https://example.com")');
    } finally {
      unrenderedView.dispose();
    }
  });

  describe('presenter and lifecycle', () => {
    it('passes initial state to the view function', async () => {
      const view = createViewFunctionStub(Console.ConsoleView.ConsoleView);
      const customConsoleView = new Console.ConsoleView.ConsoleView(undefined, 0, view);
      try {
        await customConsoleView.updateComplete;

        assert.isFalse(view.input.isSidebarOpen);
        assert.isFalse(view.input.allCollapsed);
        assert.strictEqual(view.input.hiddenByFilterCount, 0);
        assert.isFalse(view.input.showSettingsPane);
        assert.strictEqual(view.input.filteredMessagesCount, 0);
        assert.isNull(view.input.progress);
        assert.isNull(view.input.aiCodeCompletionSummary);

        await customConsoleView.getScheduledRefreshPromiseForTest();
      } finally {
        customConsoleView.dispose();
        customConsoleView.detach();
      }
    });

    it('updates showSettingsPane when the setting changes', async () => {
      const view = createViewFunctionStub(Console.ConsoleView.ConsoleView);
      const customConsoleView = new Console.ConsoleView.ConsoleView(undefined, 0, view);
      try {
        await customConsoleView.updateComplete;

        const nextInput = view.nextInput;
        view.input.showSettingsPaneSetting.set(true);
        assert.isTrue((await nextInput).showSettingsPane);

        await customConsoleView.getScheduledRefreshPromiseForTest();
      } finally {
        customConsoleView.dispose();
        customConsoleView.detach();
      }
    });

    it('updates isSidebarOpen when split mode changes', async () => {
      const view = createViewFunctionStub(Console.ConsoleView.ConsoleView);
      const customConsoleView = new Console.ConsoleView.ConsoleView(undefined, 0, view);
      try {
        await customConsoleView.updateComplete;

        const nextInput = view.nextInput;
        view.input.onSplitChange(UI.SplitWidget.ShowMode.BOTH);
        assert.isTrue((await nextInput).isSidebarOpen);

        await customConsoleView.getScheduledRefreshPromiseForTest();
      } finally {
        customConsoleView.dispose();
        customConsoleView.detach();
      }
    });

    it('restores isSidebarOpen from console.sidebar.width and persists showMode on toggle', async () => {
      const sidebarSetting = Common.Settings.Settings.instance().createSetting<{
        vertical?: UI.SplitWidget.SettingForOrientation,
        horizontal?: UI.SplitWidget.SettingForOrientation,
      }>('console.sidebar.width', {});
      sidebarSetting.set({vertical: {size: 160, showMode: UI.SplitWidget.ShowMode.BOTH}});

      const view = createViewFunctionStub(Console.ConsoleView.ConsoleView);
      const customConsoleView = new Console.ConsoleView.ConsoleView(undefined, 0, view);
      try {
        await customConsoleView.updateComplete;
        assert.isTrue(view.input.isSidebarOpen);

        const nextClosed = view.nextInput;
        view.input.onToggleSidebar();
        assert.isFalse((await nextClosed).isSidebarOpen);
        assert.strictEqual(sidebarSetting.get().vertical?.showMode, UI.SplitWidget.ShowMode.ONLY_MAIN);
        assert.strictEqual(sidebarSetting.get().vertical?.size, 160);

        const nextOpen = view.nextInput;
        view.input.onToggleSidebar();
        assert.isTrue((await nextOpen).isSidebarOpen);
        assert.strictEqual(sidebarSetting.get().vertical?.showMode, UI.SplitWidget.ShowMode.BOTH);

        await customConsoleView.getScheduledRefreshPromiseForTest();
      } finally {
        customConsoleView.dispose();
        customConsoleView.detach();
      }
    });

    it('flushes pendingSidebarMessages on initial render when isSidebarOpen starts true', async () => {
      Common.Settings.Settings.instance().createSetting('console.sidebar.width', {}).set({
        vertical: {size: 150, showMode: UI.SplitWidget.ShowMode.BOTH},
      });
      const target = createTarget();
      const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
      assert.exists(consoleModel);

      const addSidebarMessage = sinon.spy();
      const view = createViewFunctionStub(Console.ConsoleView.ConsoleView, {addSidebarMessage});
      const customConsoleView = new Console.ConsoleView.ConsoleView(undefined, 0, view);
      try {
        consoleModel.addMessage(createConsoleMessage(target, 'early message'));
        sinon.assert.notCalled(addSidebarMessage);

        await customConsoleView.updateComplete;
        sinon.assert.calledOnce(addSidebarMessage);
        assert.strictEqual(addSidebarMessage.firstCall.args[0].consoleMessage().messageText, 'early message');

        await customConsoleView.getScheduledRefreshPromiseForTest();
      } finally {
        customConsoleView.dispose();
        customConsoleView.detach();
      }
    });

    it('removes element from DOM on repeated detach cycles', async () => {
      renderElementIntoDOM(consoleView);
      assert.isTrue(consoleView.element.classList.contains('console-view'));
      assert.isNotNull(consoleView.element.parentElement);

      consoleView.detach();
      assert.isNull(consoleView.element.parentElement);
      await consoleView.updateComplete;

      renderElementIntoDOM(consoleView);
      assert.isFalse(consoleView.shouldHideOnDetach());

      consoleView.detach();
      assert.isNull(consoleView.element.parentElement);
      await consoleView.getScheduledRefreshPromiseForTest();
    });

    it('preserves split view sidebar constraints when detached across a macrotask and reattached', async () => {
      const clock = sinon.useFakeTimers({toFake: ['setTimeout', 'clearTimeout'], shouldClearNativeTimers: true});
      const customConsoleView = new Console.ConsoleView.ConsoleView(undefined, 0);
      try {
        renderElementIntoDOM(customConsoleView);
        await customConsoleView.updateComplete;
        await UI.Widget.Widget.allUpdatesComplete;

        const splitEl = customConsoleView.element.querySelector('devtools-split-view');
        assert.exists(splitEl);
        const splitWidget = UI.Widget.Widget.get(splitEl);
        assert.instanceOf(splitWidget, UI.SplitWidget.SplitWidget);

        // Open and close the sidebar before detaching, then wait past WidgetElement's disconnect timer.
        const toggleButton =
            customConsoleView.element.querySelector<Buttons.Button.Button>('devtools-button[jslog*="console-sidebar"]');
        assert.exists(toggleButton);
        toggleButton.click();
        await customConsoleView.updateComplete;
        const sidebarBefore = splitWidget.sidebarWidget();
        assert.exists(sidebarBefore);

        toggleButton.click();
        await customConsoleView.updateComplete;

        customConsoleView.detach();
        await clock.tickAsync(0);

        renderElementIntoDOM(customConsoleView);
        await customConsoleView.updateComplete;
        await UI.Widget.Widget.allUpdatesComplete;

        toggleButton.click();
        await customConsoleView.updateComplete;

        assert.strictEqual(splitWidget.sidebarWidget(), sidebarBefore);
        assert.isAtLeast(splitWidget.calculateConstraints().minimum.width, 125);
        assert.isFalse(customConsoleView.shouldHideOnDetach());
      } finally {
        customConsoleView.dispose();
        customConsoleView.detach();
      }
    });
  });

  function createConsoleMessage(
      target: SDK.Target.Target,
      message: string,
      type: SDK.ConsoleModel.MessageType = Protocol.Runtime.ConsoleAPICalledEventType.Log,
      level: Protocol.Log.LogEntryLevel|null = null,
  ) {
    return new SDK.ConsoleModel.ConsoleMessage(
        target.model(SDK.RuntimeModel.RuntimeModel), Protocol.Log.LogEntrySource.Javascript, level, message, {type});
  }

  let globalMessageTimestamp = 0;

  function addMessage(
      consoleModel: SDK.ConsoleModel.ConsoleModel,
      target: SDK.Target.Target,
      message: string,
      type: SDK.ConsoleModel.MessageType,
      level: Protocol.Log.LogEntryLevel,
      timestamp?: number,
  ) {
    const consoleMessage = createConsoleMessage(target, message, type, level);
    consoleMessage.timestamp = timestamp ?? ++globalMessageTimestamp;
    consoleModel.addMessage(consoleMessage);
  }

  it('can save to file', async () => {
    const tabTarget = createTarget({type: SDK.Target.Type.TAB});
    createTarget({parentTarget: tabTarget, subtype: 'prerender'});
    const target = createTarget({parentTarget: tabTarget});

    const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
    assert.exists(consoleModel);
    consoleModel.addMessage(createConsoleMessage(target, 'message 1'));
    consoleModel.addMessage(createConsoleMessage(target, 'message 2'));
    const messagesElement = consoleView.element.querySelector('#console-messages');
    assert.exists(messagesElement);

    const contextMenu = getContextMenuForElement(messagesElement);
    const saveAsItem = findMenuItemWithLabel(contextMenu.saveSection(), 'Save as…');
    assert.exists(saveAsItem);

    const TIMESTAMP = 42;
    const URL_HOST = 'example.com';
    sinon.stub(Date, 'now').returns(TIMESTAMP);
    target.setInspectedURL(urlString`${`http://${URL_HOST}/foo`}`);
    const FILENAME = `${URL_HOST}-${TIMESTAMP}.log` as Platform.DevToolsPath.RawPathString;
    const fileManager = stubFileManager();
    const fileManagerCloseCall = expectCall(fileManager.close);
    contextMenu.invokeHandler(saveAsItem.id());
    assert.isTrue(fileManager.save.calledOnceWith(
        FILENAME, TextUtils.ContentData.EMPTY_TEXT_CONTENT_DATA, /* forceSaveAs=*/ true));
    await fileManagerCloseCall;
    assert.isTrue(fileManager.append.calledOnceWith(FILENAME, sinon.match('message 1\nmessage 2\n')));
  });

  it('can copy all messages to clipboard', async () => {
    const tabTarget = createTarget({type: SDK.Target.Type.TAB});
    createTarget({parentTarget: tabTarget, subtype: 'prerender'});
    const target = createTarget({parentTarget: tabTarget});

    const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
    assert.exists(consoleModel);
    consoleModel.addMessage(createConsoleMessage(target, 'message 1'));
    consoleModel.addMessage(createConsoleMessage(target, 'message 2'));
    const messagesElement = consoleView.element.querySelector('#console-messages');
    assert.exists(messagesElement);

    const contextMenu = getContextMenuForElement(messagesElement);
    const copy = findMenuItemWithLabel(contextMenu.saveSection(), 'Copy all messages');
    assert.exists(copy);

    const copyText = sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'copyText').resolves();
    contextMenu.invokeHandler(copy.id());
    await expectCalled(copyText);
    sinon.assert.callCount(copyText, 1);
    assert.deepEqual(copyText.lastCall.args, ['message 1\nmessage 2\n']);
    copyText.resetHistory();
  });

  it('can copy the right-clicked message to clipboard', async () => {
    // Identical consecutive messages are only collapsed with "Group similar messages" on.
    Common.Settings.Settings.instance()
        .resolve(Settings.ConsoleSettings.consoleGroupSimilarSettingDescriptor)
        .set(true);
    const tabTarget = createTarget({type: SDK.Target.Type.TAB});
    createTarget({parentTarget: tabTarget, subtype: 'prerender'});
    const target = createTarget({parentTarget: tabTarget});

    const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
    assert.exists(consoleModel);
    consoleModel.addMessage(createConsoleMessage(target, 'message 1'));
    consoleModel.addMessage(createConsoleMessage(target, 'message 2'));
    consoleModel.addMessage(createConsoleMessage(target, 'message 2'));
    await consoleView.getScheduledRefreshPromiseForTest();
    const messagesElement = consoleView.element.querySelector('#console-messages');
    assert.exists(messagesElement);
    const secondMessage = consoleView.itemElement(1) as Console.ConsoleViewMessage.ConsoleViewMessage | null;
    assert.exists(secondMessage);
    assert.strictEqual(secondMessage.repeatCount(), 2);
    const secondMessageElement = secondMessage.element();
    assert.exists(secondMessageElement);

    const contextMenu = getContextMenuForElement(messagesElement, secondMessageElement);
    const copy = findMenuItemWithLabel(contextMenu.clipboardSection(), 'Copy message');
    assert.exists(copy);

    const copyText = sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'copyText');
    contextMenu.invokeHandler(copy.id());
    sinon.assert.calledOnceWithExactly(copyText, 'message 2');
  });

  it('collapses consecutive repeating messages into a single rendered viewport item', async () => {
    universe.settings.resolve(Settings.ConsoleSettings.consoleGroupSimilarSettingDescriptor).set(true);
    const target = universe.createTarget();
    universe.targetManager.setScopeTarget(target);
    renderElementIntoDOM(consoleView, {height: 200});

    const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
    assert.exists(consoleModel);
    const wasShownSpy = sinon.spy(Console.ConsoleViewMessage.ConsoleViewMessage.prototype, 'wasShown');
    const willHideSpy = sinon.spy(Console.ConsoleViewMessage.ConsoleViewMessage.prototype, 'willHide');

    for (let i = 0; i < 10; ++i) {
      consoleModel.addMessage(createConsoleMessage(target, 'Repeating message'));
    }
    await consoleView.getScheduledRefreshPromiseForTest();

    assert.strictEqual(consoleView.itemCount(), 1);
    sinon.assert.calledOnce(wasShownSpy);
    sinon.assert.notCalled(willHideSpy);
    const message = consoleView.itemElement(0);
    assert.instanceOf(message, Console.ConsoleViewMessage.ConsoleViewMessage);
    assert.strictEqual(message.repeatCount(), 10);
    assert.isTrue(message.element().isConnected);
  });

  it('does not offer to copy a message when no message was right-clicked', () => {
    const target = createTarget();
    const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
    assert.exists(consoleModel);
    consoleModel.addMessage(createConsoleMessage(target, 'message 1'));
    const messagesElement = consoleView.element.querySelector('#console-messages');
    assert.exists(messagesElement);

    const contextMenu = getContextMenuForElement(messagesElement);
    assert.notExists(findMenuItemWithLabel(contextMenu.clipboardSection(), 'Copy message'));
  });

  it('includes Clear Console and Network in the context menu when registered', () => {
    registerNoopActions(['main.clear-console-and-network']);
    const action = UI.ActionRegistry.ActionRegistry.instance().getAction('main.clear-console-and-network');
    const executeStub = sinon.stub(action, 'execute').resolves(true);

    const messagesElement = consoleView.element.querySelector('#console-messages');
    assert.exists(messagesElement);
    const contextMenu = getContextMenuForElement(messagesElement);

    const item = contextMenu.defaultSection().items.find(candidate => candidate.buildDescriptor().jslogContext ===
                                                             'main.clear-console-and-network');
    assert.exists(item);
    contextMenu.invokeHandler(item.id());
    sinon.assert.calledOnce(executeStub);
  });

  it('creates console history', () => {
    const target = createTarget();
    const id = 1;
    dispatchEvent(target, 'Runtime.executionContextCreated', {
      context: {
        id: id as Protocol.Runtime.ExecutionContextId,
        origin: 'http://example.com',
        name: `c${id}`,
        uniqueId: `c${id}`,
        auxData: {
          frameId: 'f2',
        },
      },
    });
    const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
    assert.exists(runtimeModel);
    const executionContext = runtimeModel.executionContext(id);
    assert.exists(executionContext);
    UI.Context.Context.instance().setFlavor(SDK.RuntimeModel.ExecutionContext, executionContext);

    const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
    assert.exists(consoleModel);
    consoleModel.addMessage(createConsoleMessage(target, 'let x = 1;', SDK.ConsoleModel.FrontendMessageType.Command));
    consoleModel.addMessage(createConsoleMessage(target, 'let y = 100;', SDK.ConsoleModel.FrontendMessageType.Command));

    const consoleHistory = consoleView.getConsoleMessageHistory();
    assert.deepEqual(consoleHistory, 'let x = 1;\n\nlet y = 100;\n\n');
  });

  async function getConsoleMessages() {
    const messagesElement = consoleView.element.querySelector('#console-messages');
    assert.exists(messagesElement);

    await consoleView.getScheduledRefreshPromiseForTest();
    return [...messagesElement.querySelectorAll('.console-message-text')].map(e => (e as HTMLElement).innerText);
  }

  function dispatchEvaluatedException(target: SDK.Target.Target): SDK.ConsoleModel.ConsoleMessage {
    const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
    assert.exists(consoleModel);
    const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
    assert.exists(runtimeModel);
    SDK.ConsoleModel.ConsoleModel.requestClearMessages(universe.targetManager);

    const commandMessage =
        createConsoleMessage(target, 'localObj.func()', SDK.ConsoleModel.FrontendMessageType.Command);
    consoleModel.addMessage(commandMessage);

    const exception: Protocol.Runtime.RemoteObject = {
      type: Protocol.Runtime.RemoteObjectType.Object,
      subtype: Protocol.Runtime.RemoteObjectSubtype.Error,
      className: 'Error',
      description: [
        'Error: localObj.func',
        '    at Object.func (test.js:12:19)',
        '    at eval (eval at testFunction (test.js:15:11), <anonymous>:1:10)',
        '    at testFunction (test.js:15:11)',
      ].join('\n'),
    };
    consoleModel.dispatchEventToListeners(SDK.ConsoleModel.Events.CommandEvaluated, {
      result: runtimeModel.createRemoteObject(exception),
      commandMessage,
      exceptionDetails: {
        exceptionId: 1,
        text: 'Uncaught',
        lineNumber: 0,
        columnNumber: 9,
        url: 'test.js',
        exception,
      },
    });
    return commandMessage;
  }

  const messageTests = (inScope: boolean) => () => {
    let target: SDK.Target.Target;

    beforeEach(() => {
      target = createTarget();
      SDK.TargetManager.TargetManager.instance().setScopeTarget(inScope ? target : null);
      consoleView.markAsRoot();
      renderElementIntoDOM(consoleView);
    });

    it('adds messages', async () => {
      const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
      assert.exists(consoleModel);
      SDK.ConsoleModel.ConsoleModel.requestClearMessages(SDK.TargetManager.TargetManager.instance());
      consoleModel.addMessage(createConsoleMessage(target, 'message 1'));
      consoleModel.addMessage(createConsoleMessage(target, 'message 2'));

      const messages = await getConsoleMessages();
      assert.deepEqual(messages, inScope ? ['message 1', 'message 2'] : []);
    });

    it('prints results', async () => {
      const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
      assert.exists(consoleModel);
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(runtimeModel);
      SDK.ConsoleModel.ConsoleModel.requestClearMessages(SDK.TargetManager.TargetManager.instance());
      consoleModel.dispatchEventToListeners(SDK.ConsoleModel.Events.CommandEvaluated, {
        result: new SDK.RemoteObject.RemoteObjectImpl(runtimeModel, undefined, 'number', undefined, 42),
        commandMessage: createConsoleMessage(target, '[ultimateQuestionOfLife, theUniverse, everything].join()'),
      });

      const messages = await getConsoleMessages();
      assert.deepEqual(messages, inScope ? ['42'] : []);
    });

    if (inScope) {
      it('prints exception results from evaluated commands', async () => {
        const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
        assert.exists(consoleModel);
        const commandMessage = dispatchEvaluatedException(target);

        await consoleView.getScheduledRefreshPromiseForTest();
        const messageView = consoleView.itemElement(1);
        assert.instanceOf(messageView, Console.ConsoleViewMessage.ConsoleViewMessage);
        await messageView.formatErrorStackPromiseForTest();
        await UI.Widget.Widget.allUpdatesComplete;

        const wrappers = consoleView.element.querySelectorAll('#console-messages .console-message-wrapper');
        assert.lengthOf(wrappers, 2);
        assert.strictEqual(wrappers[0].querySelector('.console-user-command .source-code')?.textContent,
                           'localObj.func()');
        assert.isTrue(wrappers[1].classList.contains('console-error-level'));
        assert.isTrue(wrappers[1].classList.contains('console-adjacent-user-command-result'));
        const messageText = wrappers[1].querySelector('.console-message-text');
        assert.instanceOf(messageText, HTMLElement);
        assert.strictEqual(
            messageText.innerText,
            [
              'Uncaught Error: localObj.func',
              '    at Object.func (test.js:12:19)',
              '    at eval (eval at testFunction (test.js:15:11), <anonymous>:1:10)',
              '    at testFunction (test.js:15:11)',
            ].join('\n'),
        );
        assert.strictEqual(consoleModel.errors(), 1);
        const resultMessage = consoleModel.messages().at(-1);
        assert.exists(resultMessage);
        assert.strictEqual(resultMessage.type, SDK.ConsoleModel.FrontendMessageType.Result);
        assert.strictEqual(resultMessage.level, Protocol.Log.LogEntryLevel.Error);
        assert.strictEqual(resultMessage.originatingMessage(), commandMessage);
      });
    } else {
      it('ignores exception results from evaluated commands', async () => {
        const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
        assert.exists(consoleModel);
        const commandMessage = dispatchEvaluatedException(target);

        assert.deepEqual(await getConsoleMessages(), []);
        assert.strictEqual(consoleModel.errors(), 0);
        assert.deepEqual(consoleModel.messages(), [commandMessage]);
      });
    }
  };

  describe('in scope', messageTests(true));
  describe('out of scope', messageTests(false));

  const handlesSwitchingScope = (preserveLog: boolean) => async () => {
    Common.Settings.Settings.instance().resolve(SDK.SDKSettings.preserveConsoleLogSettingDescriptor).set(preserveLog);
    const target = createTarget();
    SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
    const anotherTarget = createTarget();
    consoleView.markAsRoot();
    renderElementIntoDOM(consoleView);

    const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
    assert.exists(consoleModel);
    consoleModel.addMessage(createConsoleMessage(target, 'message 1'));
    consoleModel.addMessage(createConsoleMessage(target, 'message 2'));

    const anotherConsoleModel = anotherTarget.model(SDK.ConsoleModel.ConsoleModel);
    assert.exists(anotherConsoleModel);
    anotherConsoleModel.addMessage(createConsoleMessage(anotherTarget, 'message 3'));
    assert.deepEqual(await getConsoleMessages(), ['message 1', 'message 2']);

    SDK.TargetManager.TargetManager.instance().setScopeTarget(anotherTarget);
    assert.deepEqual(await getConsoleMessages(), preserveLog ? ['message 1', 'message 2', 'message 3'] : ['message 3']);

    Common.Settings.Settings.instance().resolve(SDK.SDKSettings.preserveConsoleLogSettingDescriptor).set(false);
  };

  it('replaces messages when switching scope with keep log off', handlesSwitchingScope(false));
  it('appends messages when switching scope with keep log on', handlesSwitchingScope(true));

  describe('self-XSS warning', () => {
    let target: SDK.Target.Target;

    beforeEach(() => {
      target = createTarget();
      SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
      consoleView.markAsRoot();
      renderElementIntoDOM(consoleView);
    });

    it('shows', async () => {
      const dt = new DataTransfer();
      dt.setData('text/plain', 'foo');

      const messagesElement = consoleView.element.querySelector('#console-messages');
      assert.instanceOf(messagesElement, HTMLElement);
      dispatchPasteEvent(messagesElement, {clipboardData: dt, bubbles: true});
      assert.strictEqual(
          Common.Console.Console.instance().messages()[0].text,
          'Warning: Don’t paste code into the DevTools Console that you don’t understand or haven’t reviewed yourself. This could allow attackers to steal your identity or take control of your computer. Type "allow pasting" below and press Enter to allow pasting.');
    });

    it('is turned off when console history reaches a length of 5', async () => {
      const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
      assert.exists(consoleModel);
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(runtimeModel);
      SDK.ConsoleModel.ConsoleModel.requestClearMessages(SDK.TargetManager.TargetManager.instance());

      const selfXssWarningDisabledSetting = Common.Settings.Settings.instance().createSetting(
          'disable-self-xss-warning', false, Common.Settings.SettingStorageType.SYNCED);

      for (let i = 0; i < 5; i++) {
        assert.isFalse(selfXssWarningDisabledSetting.get());
        consoleModel.dispatchEventToListeners(
            SDK.ConsoleModel.Events.MessageAdded,
            createConsoleMessage(target, String(i), SDK.ConsoleModel.FrontendMessageType.Command));
      }
      assert.isTrue(selfXssWarningDisabledSetting.get());
    });

    it('is not shown when disabled via command line', () => {
      const stub = sinon.stub(Root.Runtime.Runtime, 'queryParam');
      stub.withArgs('disableSelfXssWarnings').returns('true');

      const dt = new DataTransfer();
      dt.setData('text/plain', 'foo');

      const messagesElement = consoleView.element.querySelector('#console-messages');
      assert.instanceOf(messagesElement, HTMLElement);
      dispatchPasteEvent(messagesElement, {clipboardData: dt, bubbles: true});

      assert.lengthOf(Common.Console.Console.instance().messages(), 0);
    });
  });

  it('appends commands to the history right away', async () => {
    const target = createTarget();
    SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
    consoleView.markAsRoot();
    renderElementIntoDOM(consoleView);

    const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
    assert.exists(consoleModel);
    const consoleHistorySetting = Common.Settings.Settings.instance().createLocalSetting('console-history', []);

    consoleModel.dispatchEventToListeners(
        SDK.ConsoleModel.Events.MessageAdded,
        createConsoleMessage(target, 'await new Promise(() => ())', SDK.ConsoleModel.FrontendMessageType.Command));

    assert.deepEqual(consoleHistorySetting.get(), ['await new Promise(() => ())']);
  });

  it('keeps updating the issue counter when re-attached after detaching', async () => {
    consoleView.markAsRoot();
    const spy = sinon.spy(consoleView, 'issuesCountUpdatedForTest');
    const issuesManager = IssuesManager.IssuesManager.IssuesManager.instance();
    issuesManager.dispatchEventToListeners(IssuesManager.IssuesManager.Events.ISSUES_COUNT_UPDATED);
    sinon.assert.calledOnce(spy);

    // Pauses updating the issue counter
    consoleView.onDetach();
    issuesManager.dispatchEventToListeners(IssuesManager.IssuesManager.Events.ISSUES_COUNT_UPDATED);
    sinon.assert.calledOnce(spy);

    // Continues updating the issue counter
    renderElementIntoDOM(consoleView);
    issuesManager.dispatchEventToListeners(IssuesManager.IssuesManager.Events.ISSUES_COUNT_UPDATED);
    sinon.assert.calledTwice(spy);
  });

  describe('ai code completion provider callbacks', () => {
    beforeEach(async () => {
      updateHostConfig({
        devToolsAiCodeCompletion: {
          enabled: true,
        },
        aidaAvailability: {
          enabled: true,
          blockedByAge: false,
          blockedByGeo: false,
        },
      });
      const aiCodeCompletionProviderStub =
          sinon.createStubInstance(TextEditor.AiCodeCompletionProvider.AiCodeCompletionProvider);
      aiCodeCompletionProviderStub.extension.returns([]);
      sinon.stub(TextEditor.AiCodeCompletionProvider.AiCodeCompletionProvider, 'createInstance')
          .returns(aiCodeCompletionProviderStub);
      sinon.stub(Host.AidaClient.HostConfigTracker, 'instance').returns({
        addEventListener: () => {},
        removeEventListener: () => {},
        dispose: () => {},
      } as unknown as Host.AidaClient.HostConfigTracker);
      Common.Settings.Settings.instance().createSetting('ai-code-completion-enabled', true);
      consoleView = Console.ConsoleView.ConsoleView.instance({forceNew: true, viewportThrottlerTimeout: 0});
      renderElementIntoDOM(consoleView);
      await consoleView.updateComplete;
    });

    it('initializes toolbar when the feature is enabled', async () => {
      const providerConfig = consoleView.aiCodeCompletionConfig;
      assert.exists(providerConfig);

      providerConfig.onFeatureEnabled();
      await consoleView.updateComplete;

      assert.exists(consoleView.element.querySelector('div.ai-code-completion-summary-toolbar-container'));
    });

    it('cleans up toolbar when the feature is disabled', async () => {
      const providerConfig = consoleView.aiCodeCompletionConfig;
      assert.exists(providerConfig);
      providerConfig.onFeatureEnabled();
      await consoleView.updateComplete;
      assert.exists(consoleView.element.querySelector('div.ai-code-completion-summary-toolbar-container'));

      providerConfig.onFeatureDisabled();
      await consoleView.updateComplete;

      assert.notExists(consoleView.element.querySelector('div.ai-code-completion-summary-toolbar-container'));
    });

    it('shows a loading state when a request is triggered', async () => {
      const setLoadingSpy =
          sinon.stub(AiCodeCompletionSummaryToolbar.AiCodeCompletionSummaryToolbar.prototype, 'setLoading');
      const providerConfig = consoleView.aiCodeCompletionConfig;
      assert.exists(providerConfig);
      providerConfig.onFeatureEnabled();
      await consoleView.updateComplete;

      providerConfig.onRequestTriggered();
      await consoleView.updateComplete;

      sinon.assert.calledOnce(setLoadingSpy);
      assert.isTrue(setLoadingSpy.firstCall.args[0]);
    });

    it('hides the loading indicator when a response is received', async () => {
      const setLoadingSpy =
          sinon.spy(AiCodeCompletionSummaryToolbar.AiCodeCompletionSummaryToolbar.prototype, 'setLoading');
      const providerConfig = consoleView.aiCodeCompletionConfig;
      assert.exists(providerConfig);
      providerConfig.onFeatureEnabled();
      await consoleView.updateComplete;
      providerConfig.onRequestTriggered();
      await consoleView.updateComplete;
      sinon.assert.calledOnce(setLoadingSpy);
      assert.isTrue(setLoadingSpy.firstCall.args[0]);

      providerConfig.onResponseReceived();
      await consoleView.updateComplete;

      sinon.assert.calledTwice(setLoadingSpy);
      assert.isFalse(setLoadingSpy.secondCall.args[0]);
    });

    it('attaches the citations toolbar when a suggestion with citations is accepted', async () => {
      const updateCitationsSpy =
          sinon.spy(AiCodeCompletionSummaryToolbar.AiCodeCompletionSummaryToolbar.prototype, 'updateCitations');
      const providerConfig = consoleView.aiCodeCompletionConfig;
      assert.exists(providerConfig);

      providerConfig.onFeatureEnabled();
      await consoleView.updateComplete;
      providerConfig.onResponseReceived();
      await consoleView.updateComplete;

      providerConfig.onSuggestionAccepted([{uri: 'https://example.com/source'}]);
      await consoleView.updateComplete;

      sinon.assert.calledOnce(updateCitationsSpy);
      assert.deepEqual(updateCitationsSpy.firstCall.args, [['https://example.com/source']]);
    });

    it('does not attach the citations toolbar if there are no citations', async () => {
      const updateCitationsSpy =
          sinon.spy(AiCodeCompletionSummaryToolbar.AiCodeCompletionSummaryToolbar.prototype, 'updateCitations');
      const providerConfig = consoleView.aiCodeCompletionConfig;
      assert.exists(providerConfig);

      providerConfig.onFeatureEnabled();
      await consoleView.updateComplete;
      providerConfig.onResponseReceived();
      await consoleView.updateComplete;

      providerConfig.onSuggestionAccepted([]);
      await consoleView.updateComplete;

      sinon.assert.notCalled(updateCitationsSpy);
    });
  });

  describe('group visibility', () => {
    let target: ReturnType<typeof createTarget>;
    let consoleModel: SDK.ConsoleModel.ConsoleModel|null;
    let messageTimestamp = 0;

    beforeEach(() => {
      target = createTarget();
      SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
      consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
      assert.exists(consoleModel);
      messageTimestamp = 0;
      Common.Settings.Settings.instance()
          .resolve(Settings.ConsoleSettings.consoleGroupSimilarSettingDescriptor)
          .set(true);
    });

    for (const level
             of [Protocol.Log.LogEntryLevel.Error,
                 Protocol.Log.LogEntryLevel.Warning,
                 Protocol.Log.LogEntryLevel.Info,
                 Protocol.Log.LogEntryLevel.Verbose,
    ]) {
      it(`shows collapsed group but not message when filtering for ${level}`, async () => {
        const levels = Console.ConsoleFilter.ConsoleFilter.singleLevelMask(level);
        // Setting might exist, .set() is crucial
        Common.Settings.Settings.instance().createSetting('message-level-filters', levels).set(levels);

        consoleView.markAsRoot();
        renderElementIntoDOM(consoleView);

        addMessage(
            consoleModel!, target, 'group', Protocol.Runtime.ConsoleAPICalledEventType.StartGroupCollapsed,
            Protocol.Log.LogEntryLevel.Info, ++messageTimestamp);
        addMessage(
            consoleModel!, target, 'message', Protocol.Runtime.ConsoleAPICalledEventType.Log, level,
            ++messageTimestamp);
        addMessage(
            consoleModel!, target, '', Protocol.Runtime.ConsoleAPICalledEventType.EndGroup,
            Protocol.Log.LogEntryLevel.Info, ++messageTimestamp);

        const messages = await getConsoleMessages();
        assert.include(messages, 'group');
        assert.notInclude(messages, 'message');
      });

      it(`shows expanded group and message when filtering for ${level}`, async () => {
        const levels = Console.ConsoleFilter.ConsoleFilter.singleLevelMask(level);
        // Setting might exist, .set() is crucial
        Common.Settings.Settings.instance().createSetting('message-level-filters', levels).set(levels);

        consoleView.markAsRoot();
        renderElementIntoDOM(consoleView);

        addMessage(
            consoleModel!, target, 'group', Protocol.Runtime.ConsoleAPICalledEventType.StartGroup,
            Protocol.Log.LogEntryLevel.Info, ++messageTimestamp);
        addMessage(
            consoleModel!, target, 'message', Protocol.Runtime.ConsoleAPICalledEventType.Log, level,
            ++messageTimestamp);
        addMessage(
            consoleModel!, target, '', Protocol.Runtime.ConsoleAPICalledEventType.EndGroup,
            Protocol.Log.LogEntryLevel.Info, ++messageTimestamp);

        const messages = await getConsoleMessages();
        assert.include(messages, 'group');
        assert.include(messages, 'message');
      });
    }

    it(`does not show group when filtering for level it does not contain`, async () => {
      const levels = Console.ConsoleFilter.ConsoleFilter.singleLevelMask(Protocol.Log.LogEntryLevel.Warning);
      // Setting might exist, .set() is crucial
      Common.Settings.Settings.instance().createSetting('message-level-filters', levels).set(levels);

      consoleView.markAsRoot();
      renderElementIntoDOM(consoleView);

      addMessage(
          consoleModel!, target, 'group', Protocol.Runtime.ConsoleAPICalledEventType.StartGroup,
          Protocol.Log.LogEntryLevel.Info, ++messageTimestamp);
      addMessage(
          consoleModel!, target, 'message', Protocol.Runtime.ConsoleAPICalledEventType.Log,
          Protocol.Log.LogEntryLevel.Error, ++messageTimestamp);
      addMessage(
          consoleModel!, target, '', Protocol.Runtime.ConsoleAPICalledEventType.EndGroup,
          Protocol.Log.LogEntryLevel.Info, ++messageTimestamp);

      const messages = await getConsoleMessages();
      assert.notInclude(messages, 'group');
      assert.notInclude(messages, 'message');
    });

    it('hides nested groups when parent is collapsed', async () => {
      consoleView.markAsRoot();
      renderElementIntoDOM(consoleView);

      /* Emulate the following scenario pasted in the console:
         console.group('A')
         console.group('B')
         console.log('C')
         console.groupEnd() // B
         console.groupEnd() // A
      */
      addMessage(
          consoleModel!, target, 'A', Protocol.Runtime.ConsoleAPICalledEventType.StartGroup,
          Protocol.Log.LogEntryLevel.Info, ++messageTimestamp);
      addMessage(
          consoleModel!, target, 'B', Protocol.Runtime.ConsoleAPICalledEventType.StartGroup,
          Protocol.Log.LogEntryLevel.Info, ++messageTimestamp);
      addMessage(
          consoleModel!, target, 'C', Protocol.Runtime.ConsoleAPICalledEventType.Log, Protocol.Log.LogEntryLevel.Info,
          ++messageTimestamp);
      addMessage(
          consoleModel!, target, '', Protocol.Runtime.ConsoleAPICalledEventType.EndGroup,
          Protocol.Log.LogEntryLevel.Info, ++messageTimestamp);
      addMessage(
          consoleModel!, target, '', Protocol.Runtime.ConsoleAPICalledEventType.EndGroup,
          Protocol.Log.LogEntryLevel.Info, ++messageTimestamp);

      let messages = await getConsoleMessages();
      assert.include(messages, 'A', 'A should be visible');
      assert.include(messages, 'B', 'B should be visible');
      assert.include(messages, 'C', 'C should be visible');

      // Find the group A message view and collapse it
      const viewMessageA = consoleView.itemElement(0);
      (viewMessageA as Console.ConsoleViewMessage.ConsoleGroupViewMessage)!.setCollapsed(true);
      await consoleView.getScheduledRefreshPromiseForTest();

      messages = await getConsoleMessages();
      assert.include(messages, 'A', 'A should be visible after collapsing');
      assert.notInclude(messages, 'B', 'B should be hidden after collapsing parent A');
      assert.notInclude(messages, 'C', 'C should be hidden after collapsing parent A');
    });
  });

  describe('nested groups', () => {
    let target: ReturnType<typeof createTarget>;
    let nextTimestamp = 0;

    beforeEach(() => {
      target = universe.createTarget({type: SDK.Target.Type.FRAME});
      universe.targetManager.setScopeTarget(target);
      const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
      assert.exists(resourceTreeModel);
      resourceTreeModel.dispatchEventToListeners(SDK.ResourceTreeModel.Events.CachedResourcesLoaded, resourceTreeModel);
      dispatchEvent(target, 'Debugger.scriptParsed', {
        scriptId: '1' as Protocol.Runtime.ScriptId,
        url: 'http://example.test/console-nested-group.js',
        startLine: 0,
        startColumn: 0,
        endLine: 100,
        endColumn: 0,
        executionContextId: 1 as Protocol.Runtime.ExecutionContextId,
        hash: '',
        buildId: '',
      });
      nextTimestamp = 0;
      universe.settings.resolve(Settings.ConsoleSettings.consoleGroupSimilarSettingDescriptor).set(true);
      consoleView.markAsRoot();
      renderElementIntoDOM(consoleView, {height: 400});
      consoleView.element.style.height = '100%';
    });

    function dispatchConsoleAPICall(
        type: Protocol.Runtime.ConsoleAPICalledEventType,
        text: string,
        lineNumber: number,
        ): void {
      dispatchEvent(target, 'Runtime.consoleAPICalled', {
        type,
        args: [{type: Protocol.Runtime.RemoteObjectType.String, value: text}],
        executionContextId: 1 as Protocol.Runtime.ExecutionContextId,
        timestamp: ++nextTimestamp,
        stackTrace: {
          callFrames: [
            {
              functionName: '',
              scriptId: '1' as Protocol.Runtime.ScriptId,
              url: 'http://example.test/console-nested-group.js',
              lineNumber,
              columnNumber: 12,
            },
          ],
        },
      });
    }

    async function readRenderedGroupMessages() {
      await consoleView.getScheduledRefreshPromiseForTest();
      await UI.Widget.Widget.allUpdatesComplete;
      await universe.debuggerWorkspaceBinding.pendingLiveLocationChangesPromise();
      const messagesElement = consoleView.element.querySelector('#console-messages');
      assert.exists(messagesElement);
      return [...messagesElement.querySelectorAll<HTMLElement>('.console-message-wrapper')].map(
          wrapper => ({
            message: wrapper.querySelector('.console-message-text')?.textContent?.trim() ?? null,
            source: wrapper.querySelector('.console-message-anchor .devtools-link')?.textContent?.trim() ?? null,
            wrapperClasses: wrapper.className,
            messageClasses: wrapper.querySelector('.console-message')?.className ?? null,
            nestingLevel: wrapper.querySelectorAll('.nesting-level-marker').length,
            closedGroupCount: wrapper.querySelectorAll('.nesting-level-marker.group-closed').length,
            repeatCount: wrapper.querySelector('.console-repeat-count')?.textContent?.trim() ?? null,
          }));
    }

    it('renders nested console.group messages and closes nesting markers on console.groupEnd', async () => {
      dispatchConsoleAPICall(Protocol.Runtime.ConsoleAPICalledEventType.StartGroup, 'outer group', 13);
      dispatchConsoleAPICall(Protocol.Runtime.ConsoleAPICalledEventType.StartGroup, 'inner group', 14);
      dispatchConsoleAPICall(Protocol.Runtime.ConsoleAPICalledEventType.Log, 'Message inside inner group', 15);
      dispatchConsoleAPICall(Protocol.Runtime.ConsoleAPICalledEventType.EndGroup, 'console.groupEnd', 16);
      dispatchConsoleAPICall(Protocol.Runtime.ConsoleAPICalledEventType.EndGroup, 'console.groupEnd', 17);
      dispatchConsoleAPICall(Protocol.Runtime.ConsoleAPICalledEventType.Log, 'Message that must not be in any group',
                             18);

      const rendered = await readRenderedGroupMessages();
      assert.deepEqual(rendered.map(m => m.message), [
        'outer group',
        'inner group',
        'Message inside inner group',
        'Message that must not be in any group',
      ]);
      assert.deepEqual(rendered.map(m => m.source), [
        'console-nested-group.js:14',
        'console-nested-group.js:15',
        'console-nested-group.js:16',
        'console-nested-group.js:19',
      ]);
      assert.deepEqual(rendered.map(m => m.wrapperClasses), [
        'console-message-wrapper console-group-title console-from-api console-info-level',
        'console-message-wrapper console-group-title console-from-api console-info-level',
        'console-message-wrapper console-from-api console-info-level',
        'console-message-wrapper console-from-api console-info-level',
      ]);
      assert.deepEqual(rendered.map(m => m.messageClasses), [
        'console-message',
        'console-message',
        'console-message',
        'console-message',
      ]);
      assert.deepEqual(rendered.map(m => m.nestingLevel), [0, 1, 2, 0]);
      assert.deepEqual(rendered.map(m => m.closedGroupCount), [0, 0, 2, 0]);
      assert.deepEqual(rendered.map(m => m.repeatCount), [null, null, null, null]);
    });

    it('does not coalesce consecutive identical console.group messages', async () => {
      for (let i = 0; i < 3; i++) {
        dispatchConsoleAPICall(
            Protocol.Runtime.ConsoleAPICalledEventType.StartGroup,
            'One of several groups which shouldn\'t be coalesced.',
            23,
        );
      }
      dispatchConsoleAPICall(Protocol.Runtime.ConsoleAPICalledEventType.Log, 'Message inside third group', 25);
      for (let i = 0; i < 3; i++) {
        dispatchConsoleAPICall(Protocol.Runtime.ConsoleAPICalledEventType.EndGroup, 'console.groupEnd', 27);
      }

      const rendered = await readRenderedGroupMessages();
      assert.deepEqual(rendered.map(m => m.message), [
        'One of several groups which shouldn\'t be coalesced.',
        'One of several groups which shouldn\'t be coalesced.',
        'One of several groups which shouldn\'t be coalesced.',
        'Message inside third group',
      ]);
      assert.deepEqual(rendered.map(m => m.source), [
        'console-nested-group.js:24',
        'console-nested-group.js:24',
        'console-nested-group.js:24',
        'console-nested-group.js:26',
      ]);
      assert.deepEqual(rendered.map(m => m.wrapperClasses), [
        'console-message-wrapper console-group-title console-from-api console-info-level',
        'console-message-wrapper console-group-title console-from-api console-info-level',
        'console-message-wrapper console-group-title console-from-api console-info-level',
        'console-message-wrapper console-from-api console-info-level',
      ]);
      assert.deepEqual(rendered.map(m => m.messageClasses), [
        'console-message',
        'console-message',
        'console-message',
        'console-message',
      ]);
      assert.deepEqual(rendered.map(m => m.nestingLevel), [0, 1, 2, 3]);
      assert.deepEqual(rendered.map(m => m.closedGroupCount), [0, 0, 0, 3]);
      assert.deepEqual(rendered.map(m => m.repeatCount), [null, null, null, null]);
    });
  });

  describe('group click handling', () => {
    function getRenderedGroupMessages() {
      const messagesElement = consoleView.element.querySelector('#console-messages');
      assert.exists(messagesElement);
      return [...messagesElement.querySelectorAll<HTMLElement>('.console-message-wrapper')].map(
          wrapper => ({
            wrapper,
            isGroupTitle: wrapper.classList.contains('console-group-title'),
            iconName: wrapper.querySelector('.expand-group-icon')?.getAttribute('name') ?? null,
            text: wrapper.querySelector('.console-message-text')?.deepTextContent().trim() ?? null,
          }));
    }

    it('expands a collapsed group and inline object on click without collapsing the group', async () => {
      const target = universe.createTarget();
      universe.targetManager.setScopeTarget(target);
      const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
      assert.exists(consoleModel);
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(runtimeModel);
      renderElementIntoDOM(consoleView, {height: 400});

      const groupMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          Protocol.Log.LogEntryLevel.Info,
          'group with object',
          {
            type: Protocol.Runtime.ConsoleAPICalledEventType.StartGroupCollapsed,
            parameters: ['group with object', SDK.RemoteObject.RemoteObject.fromLocalObject({x: 1})],
          },
      );
      groupMessage.timestamp = ++globalMessageTimestamp;
      consoleModel.addMessage(groupMessage);
      addMessage(consoleModel, target, 'Message inside group', Protocol.Runtime.ConsoleAPICalledEventType.Log,
                 Protocol.Log.LogEntryLevel.Info);
      addMessage(consoleModel, target, '', Protocol.Runtime.ConsoleAPICalledEventType.EndGroup,
                 Protocol.Log.LogEntryLevel.Info);

      await consoleView.getScheduledRefreshPromiseForTest();
      await UI.Widget.Widget.allUpdatesComplete;
      await doubleRaf();

      const beforeMessages = getRenderedGroupMessages();
      assert.deepEqual(
          beforeMessages.map(({isGroupTitle, iconName, text}) => ({isGroupTitle, iconName, text})),
          [
            {
              isGroupTitle: true,
              iconName: 'triangle-right',
              text: 'group with object {x: 1}',
            },
          ],
      );

      const objectWidgetEl = beforeMessages[0].wrapper.querySelector('.console-view-object-properties-section');
      assert.exists(objectWidgetEl);
      const section = UI.Widget.Widget.get(objectWidgetEl);
      assert.instanceOf(section, ObjectUI.ObjectPropertiesSection.ObjectPropertiesSectionWidget);
      assert.exists(section.objectTree);
      assert.isFalse(section.objectTree.expanded);

      beforeMessages[0].wrapper.click();
      await consoleView.getScheduledRefreshPromiseForTest();
      await UI.Widget.Widget.allUpdatesComplete;
      await doubleRaf();

      const afterGroupClick = getRenderedGroupMessages();
      assert.deepEqual(
          afterGroupClick.map(({isGroupTitle, iconName, text}) => ({isGroupTitle, iconName, text})),
          [
            {
              isGroupTitle: true,
              iconName: 'triangle-down',
              text: 'group with object {x: 1}',
            },
            {
              isGroupTitle: false,
              iconName: null,
              text: 'Message inside group',
            },
          ],
      );
      assert.isFalse(section.objectTree.expanded);

      const tree = afterGroupClick[0].wrapper.querySelector('devtools-tree');
      assert.exists(tree?.shadowRoot);
      const consoleObject = tree.shadowRoot.querySelector<HTMLElement>('.console-object');
      assert.exists(consoleObject);

      const expandedChanged =
          section.objectTree.once(ObjectUI.ObjectPropertiesSection.ObjectTreeNodeBase.Events.EXPANDED_CHANGED);
      consoleObject.click();
      await expandedChanged;
      await UI.Widget.Widget.allUpdatesComplete;
      await doubleRaf();

      assert.isTrue(section.objectTree.expanded);
      const afterObjectClick = getRenderedGroupMessages();
      assert.deepEqual(
          afterObjectClick.map(({isGroupTitle, iconName, text}) => ({isGroupTitle, iconName, text})),
          [
            {
              isGroupTitle: true,
              iconName: 'triangle-down',
              text: 'group with object {x: 1}x: 1',
            },
            {
              isGroupTitle: false,
              iconName: null,
              text: 'Message inside group',
            },
          ],
      );
    });
  });

  describe('editing expanded object properties', () => {
    it('keeps expanded tree element in editing mode after viewport refresh', async () => {
      const target = universe.createTarget();
      universe.targetManager.setScopeTarget(target);
      const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
      assert.exists(consoleModel);
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(runtimeModel);
      renderElementIntoDOM(consoleView, {height: 400});

      const a: Record<number, number> = {};
      for (let i = 0; i < 100; ++i) {
        a[i] = i;
      }
      const dirMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Common.Console.FrontendMessageSource.ConsoleAPI,
          Protocol.Log.LogEntryLevel.Info,
          '',
          {
            type: Protocol.Runtime.ConsoleAPICalledEventType.Dir,
            parameters: [SDK.RemoteObject.RemoteObject.fromLocalObject(a)],
          },
      );
      dirMessage.timestamp = ++globalMessageTimestamp;
      consoleModel.addMessage(dirMessage);

      await consoleView.getScheduledRefreshPromiseForTest();
      await UI.Widget.Widget.allUpdatesComplete;
      await doubleRaf();

      assert.strictEqual(consoleView.itemCount(), 1);
      const messageItem = consoleView.itemElement(0);
      assert.instanceOf(messageItem, Console.ConsoleViewMessage.ConsoleViewMessage);

      const sectionElement = messageItem.element().querySelector('.console-view-object-properties-section');
      assert.exists(sectionElement);
      const section = UI.Widget.Widget.get(sectionElement);
      assert.instanceOf(section, ObjectUI.ObjectPropertiesSection.ObjectPropertiesSectionWidget);
      assert.exists(section.objectTree);
      assert.isFalse(section.objectTree.expanded);

      const tree = messageItem.element().querySelector('devtools-tree');
      assert.exists(tree);
      const rootTreeElement = tree.getInternalTreeOutlineForTest().firstChild();
      assert.exists(rootTreeElement);
      const consoleObject = rootTreeElement.listItemElement.querySelector<HTMLElement>('.console-object');
      assert.exists(consoleObject);

      const expandedChanged =
          section.objectTree.once(ObjectUI.ObjectPropertiesSection.ObjectTreeNodeBase.Events.EXPANDED_CHANGED);
      consoleObject.click();
      await expandedChanged;
      await UI.Widget.Widget.allUpdatesComplete;
      await doubleRaf();
      tree.flushPendingUpdatesForTesting();

      assert.isTrue(section.objectTree.expanded);
      const propertyElements =
          rootTreeElement.childrenListElement.querySelectorAll('li[data-object-property-name-for-test]');
      assert.lengthOf(propertyElements, 100);
      const firstProperty = rootTreeElement.children().find(
          child => child.listItemElement.hasAttribute('data-object-property-name-for-test'));
      assert.exists(firstProperty);
      assert.strictEqual(firstProperty.listItemElement.getAttribute('data-object-property-name-for-test'), '0');
      assert.include(firstProperty.titleElement.textContent, '0: 0');

      const messagesElement = consoleView.element.querySelector<HTMLElement>('#console-messages');
      assert.exists(messagesElement);
      assert.isAbove(messagesElement.clientHeight, 0);
      assert.isAbove(messagesElement.scrollHeight, messagesElement.clientHeight);

      const propertyWidgetElement = firstProperty.listItemElement.querySelector('devtools-widget');
      assert.exists(propertyWidgetElement);
      const propertyWidget = UI.Widget.Widget.get(propertyWidgetElement);
      assert.instanceOf(propertyWidget, ObjectUI.ObjectPropertiesSection.ObjectPropertyWidget);
      assert.isFalse(propertyWidget.editing);
      assert.isFalse(UI.UIUtils.isEditing());

      const prompt = propertyWidget.element.querySelector('devtools-prompt');
      assert.exists(prompt);
      assert.isFalse(prompt.hasAttribute('editing'));
      const commitSpy = sinon.spy();
      const cancelSpy = sinon.spy();
      prompt.addEventListener('commit', commitSpy);
      prompt.addEventListener('cancel', cancelSpy);

      const valueElement = prompt.querySelector('.value');
      assert.exists(valueElement);
      valueElement.dispatchEvent(new MouseEvent('dblclick', {bubbles: true, cancelable: true}));
      await propertyWidget.updateComplete;
      await UI.Widget.Widget.allUpdatesComplete;

      assert.isTrue(propertyWidget.editing);
      assert.isTrue(prompt.hasAttribute('editing'));
      assert.isTrue(UI.UIUtils.isEditing());
      const activeEditor = UI.DOMUtilities.deepActiveElement(document);
      assert.isOk(activeEditor);
      assert.isTrue(activeEditor.classList.contains('text-prompt'));
      assert.strictEqual(activeEditor.textContent, '0');

      const refreshSpy = sinon.spy(Console.ConsoleViewport.ConsoleViewport.prototype, 'refresh');
      // Exercise ConsoleViewport.refresh() directly via ConsoleView's public API.
      const refreshCountBeforeSearchCancel = refreshSpy.callCount;
      consoleView.onSearchCanceled();
      await propertyWidget.updateComplete;
      await UI.Widget.Widget.allUpdatesComplete;
      assert.isAbove(refreshSpy.callCount, refreshCountBeforeSearchCancel);
      assert.isTrue(propertyWidget.editing);
      assert.isTrue(prompt.hasAttribute('editing'));
      assert.isTrue(UI.UIUtils.isEditing());
      assert.strictEqual(UI.DOMUtilities.deepActiveElement(document), activeEditor);

      const refreshCountBeforeMessage = refreshSpy.callCount;
      addMessage(consoleModel, target, 'after refresh', Protocol.Runtime.ConsoleAPICalledEventType.Log,
                 Protocol.Log.LogEntryLevel.Info);
      await consoleView.getScheduledRefreshPromiseForTest();
      await UI.Widget.Widget.allUpdatesComplete;
      await doubleRaf();

      assert.isAbove(refreshSpy.callCount, refreshCountBeforeMessage);
      assert.strictEqual(consoleView.itemCount(), 2);
      assert.strictEqual(consoleView.itemElement(0), messageItem);
      const followUpMessage = consoleView.itemElement(1);
      assert.instanceOf(followUpMessage, Console.ConsoleViewMessage.ConsoleViewMessage);
      assert.include(followUpMessage.element().deepTextContent(), 'after refresh');

      assert.isTrue(propertyWidget.editing);
      assert.isTrue(prompt.hasAttribute('editing'));
      assert.isTrue(UI.UIUtils.isEditing());
      assert.strictEqual(UI.DOMUtilities.deepActiveElement(document), activeEditor);
      assert.strictEqual(activeEditor.textContent, '0');
      sinon.assert.notCalled(commitSpy);
      sinon.assert.notCalled(cancelSpy);
    });
  });

  describe('collapse all and expand all', () => {
    let target: ReturnType<typeof createTarget>;
    let consoleModel: SDK.ConsoleModel.ConsoleModel|null;

    beforeEach(() => {
      target = createTarget();
      SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
      consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
      assert.exists(consoleModel);
      consoleView.markAsRoot();
      renderElementIntoDOM(consoleView);
    });

    it('collapseAll collapses expanded groups', async () => {
      addMessage(
          consoleModel!, target, 'group 1', Protocol.Runtime.ConsoleAPICalledEventType.StartGroup,
          Protocol.Log.LogEntryLevel.Info);
      addMessage(
          consoleModel!, target, 'inner message 1', Protocol.Runtime.ConsoleAPICalledEventType.Log,
          Protocol.Log.LogEntryLevel.Info);
      addMessage(
          consoleModel!, target, '', Protocol.Runtime.ConsoleAPICalledEventType.EndGroup,
          Protocol.Log.LogEntryLevel.Info);
      addMessage(
          consoleModel!, target, 'group 2', Protocol.Runtime.ConsoleAPICalledEventType.StartGroup,
          Protocol.Log.LogEntryLevel.Info);
      addMessage(
          consoleModel!, target, 'inner message 2', Protocol.Runtime.ConsoleAPICalledEventType.Log,
          Protocol.Log.LogEntryLevel.Info);
      addMessage(
          consoleModel!, target, '', Protocol.Runtime.ConsoleAPICalledEventType.EndGroup,
          Protocol.Log.LogEntryLevel.Info);
      await consoleView.getScheduledRefreshPromiseForTest();

      // Both groups are expanded by default, so all group headers and messages are visible.
      assert.strictEqual(consoleView.itemCount(), 4);

      consoleView.collapseAll();

      // After collapsing, only the two group headers should be visible.
      assert.strictEqual(consoleView.itemCount(), 2);
    });

    it('expandAll expands collapsed groups', async () => {
      addMessage(
          consoleModel!, target, 'group 1', Protocol.Runtime.ConsoleAPICalledEventType.StartGroupCollapsed,
          Protocol.Log.LogEntryLevel.Info);
      addMessage(
          consoleModel!, target, 'inner message 1', Protocol.Runtime.ConsoleAPICalledEventType.Log,
          Protocol.Log.LogEntryLevel.Info);
      addMessage(
          consoleModel!, target, '', Protocol.Runtime.ConsoleAPICalledEventType.EndGroup,
          Protocol.Log.LogEntryLevel.Info);
      addMessage(
          consoleModel!, target, 'group 2', Protocol.Runtime.ConsoleAPICalledEventType.StartGroupCollapsed,
          Protocol.Log.LogEntryLevel.Info);
      addMessage(
          consoleModel!, target, 'inner message 2', Protocol.Runtime.ConsoleAPICalledEventType.Log,
          Protocol.Log.LogEntryLevel.Info);
      addMessage(
          consoleModel!, target, '', Protocol.Runtime.ConsoleAPICalledEventType.EndGroup,
          Protocol.Log.LogEntryLevel.Info);
      await consoleView.getScheduledRefreshPromiseForTest();

      // Both groups are collapsed by default, so only group headers are visible.
      assert.strictEqual(consoleView.itemCount(), 2);

      consoleView.expandAll();

      // After expanding, all group headers and messages are visible.
      assert.strictEqual(consoleView.itemCount(), 4);
    });

    it('collapseAll then expandAll round-trips groups correctly', async () => {
      addMessage(
          consoleModel!, target, 'expanded group', Protocol.Runtime.ConsoleAPICalledEventType.StartGroup,
          Protocol.Log.LogEntryLevel.Info);
      addMessage(
          consoleModel!, target, 'expanded message', Protocol.Runtime.ConsoleAPICalledEventType.Log,
          Protocol.Log.LogEntryLevel.Info);
      addMessage(
          consoleModel!, target, '', Protocol.Runtime.ConsoleAPICalledEventType.EndGroup,
          Protocol.Log.LogEntryLevel.Info);
      addMessage(
          consoleModel!, target, 'collapsed group', Protocol.Runtime.ConsoleAPICalledEventType.StartGroupCollapsed,
          Protocol.Log.LogEntryLevel.Info);
      addMessage(
          consoleModel!, target, 'collapsed message', Protocol.Runtime.ConsoleAPICalledEventType.Log,
          Protocol.Log.LogEntryLevel.Info);
      addMessage(
          consoleModel!, target, '', Protocol.Runtime.ConsoleAPICalledEventType.EndGroup,
          Protocol.Log.LogEntryLevel.Info);
      await consoleView.getScheduledRefreshPromiseForTest();

      // Mixed state: one expanded group and one collapsed group.
      assert.strictEqual(consoleView.itemCount(), 3);

      consoleView.collapseAll();
      assert.strictEqual(consoleView.itemCount(), 2);

      consoleView.expandAll();
      assert.strictEqual(consoleView.itemCount(), 4);
    });

    it('collapseAll collapses nested groups', async () => {
      addMessage(
          consoleModel!, target, 'outer', Protocol.Runtime.ConsoleAPICalledEventType.StartGroup,
          Protocol.Log.LogEntryLevel.Info);
      addMessage(
          consoleModel!, target, 'inner', Protocol.Runtime.ConsoleAPICalledEventType.StartGroup,
          Protocol.Log.LogEntryLevel.Info);
      addMessage(
          consoleModel!, target, 'deep message', Protocol.Runtime.ConsoleAPICalledEventType.Log,
          Protocol.Log.LogEntryLevel.Info);
      addMessage(
          consoleModel!, target, '', Protocol.Runtime.ConsoleAPICalledEventType.EndGroup,
          Protocol.Log.LogEntryLevel.Info);
      addMessage(
          consoleModel!, target, '', Protocol.Runtime.ConsoleAPICalledEventType.EndGroup,
          Protocol.Log.LogEntryLevel.Info);
      await consoleView.getScheduledRefreshPromiseForTest();

      // All three are visible: outer, inner, deep message.
      assert.strictEqual(consoleView.itemCount(), 3);

      consoleView.collapseAll();

      // After collapse, only outer is visible.
      assert.strictEqual(consoleView.itemCount(), 1);
    });

    it('expandAll expands nested groups', async () => {
      addMessage(
          consoleModel!, target, 'outer', Protocol.Runtime.ConsoleAPICalledEventType.StartGroupCollapsed,
          Protocol.Log.LogEntryLevel.Info);
      addMessage(
          consoleModel!, target, 'inner', Protocol.Runtime.ConsoleAPICalledEventType.StartGroupCollapsed,
          Protocol.Log.LogEntryLevel.Info);
      addMessage(
          consoleModel!, target, 'deep message', Protocol.Runtime.ConsoleAPICalledEventType.Log,
          Protocol.Log.LogEntryLevel.Info);
      addMessage(
          consoleModel!, target, '', Protocol.Runtime.ConsoleAPICalledEventType.EndGroup,
          Protocol.Log.LogEntryLevel.Info);
      addMessage(
          consoleModel!, target, '', Protocol.Runtime.ConsoleAPICalledEventType.EndGroup,
          Protocol.Log.LogEntryLevel.Info);
      await consoleView.getScheduledRefreshPromiseForTest();

      // All collapsed, only outer visible.
      assert.strictEqual(consoleView.itemCount(), 1);

      consoleView.expandAll();

      // After expanding, all three are visible.
      assert.strictEqual(consoleView.itemCount(), 3);
    });
  });

  describe('filtering', () => {
    let target: ReturnType<typeof createTarget>;
    let consoleModel: SDK.ConsoleModel.ConsoleModel|null;

    beforeEach(() => {
      target = createTarget();
      SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
      consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
      assert.exists(consoleModel);
      consoleView.markAsRoot();
      renderElementIntoDOM(consoleView);

      addMessage(consoleModel, target, 'sample info', Protocol.Runtime.ConsoleAPICalledEventType.Info,
                 Protocol.Log.LogEntryLevel.Info);
      addMessage(consoleModel, target, 'sample log', Protocol.Runtime.ConsoleAPICalledEventType.Log,
                 Protocol.Log.LogEntryLevel.Info);
      addMessage(consoleModel, target, 'sample warning', Protocol.Runtime.ConsoleAPICalledEventType.Warning,
                 Protocol.Log.LogEntryLevel.Warning);
      addMessage(consoleModel, target, 'sample debug', Protocol.Runtime.ConsoleAPICalledEventType.Debug,
                 Protocol.Log.LogEntryLevel.Verbose);
      addMessage(consoleModel, target, 'sample error', Protocol.Runtime.ConsoleAPICalledEventType.Error,
                 Protocol.Log.LogEntryLevel.Error);
      addMessage(consoleModel, target, 'abc info', Protocol.Runtime.ConsoleAPICalledEventType.Info,
                 Protocol.Log.LogEntryLevel.Info);
      addMessage(consoleModel, target, 'def info', Protocol.Runtime.ConsoleAPICalledEventType.Info,
                 Protocol.Log.LogEntryLevel.Info);
      addMessage(consoleModel, target, 'abc warn', Protocol.Runtime.ConsoleAPICalledEventType.Warning,
                 Protocol.Log.LogEntryLevel.Warning);
      addMessage(consoleModel, target, 'def warn', Protocol.Runtime.ConsoleAPICalledEventType.Warning,
                 Protocol.Log.LogEntryLevel.Warning);
      consoleModel.addMessage(
          createConsoleMessage(target, '\'Should be always visible\'', SDK.ConsoleModel.FrontendMessageType.Command));
      consoleModel.addMessage(
          createConsoleMessage(target, '\'Should be always visible\'', SDK.ConsoleModel.FrontendMessageType.Result));
    });

    it('shows messages for all levels', async () => {
      const levels = Console.ConsoleFilter.ConsoleFilter.allLevelsFilterValue();
      Common.Settings.Settings.instance().createSetting('message-level-filters', levels).set(levels);
      await consoleView.getScheduledRefreshPromiseForTest();

      const messages = await getConsoleMessages();
      assert.deepEqual(messages, [
        'sample info',
        'sample log',
        'sample warning',
        'sample debug',
        'sample error',
        'abc info',
        'def info',
        'abc warn',
        'def warn',
        '"\'Should be always visible\'"',
      ]);
    });

    it('shows messages for default levels', async () => {
      const levels = Console.ConsoleFilter.ConsoleFilter.defaultLevelsFilterValue();
      Common.Settings.Settings.instance().createSetting('message-level-filters', levels).set(levels);
      await consoleView.getScheduledRefreshPromiseForTest();

      const messages = await getConsoleMessages();
      assert.deepEqual(messages, [
        'sample info',
        'sample log',
        'sample warning',
        'sample error',
        'abc info',
        'def info',
        'abc warn',
        'def warn',
        '"\'Should be always visible\'"',
      ]);
    });

    it('shows messages for verbose level', async () => {
      const levels = Console.ConsoleFilter.ConsoleFilter.singleLevelMask(Protocol.Log.LogEntryLevel.Verbose);
      Common.Settings.Settings.instance().createSetting('message-level-filters', levels).set(levels);
      await consoleView.getScheduledRefreshPromiseForTest();

      const messages = await getConsoleMessages();
      assert.deepEqual(messages, [
        'sample debug',
        '"\'Should be always visible\'"',
      ]);
    });

    it('shows messages for info level', async () => {
      const levels = Console.ConsoleFilter.ConsoleFilter.singleLevelMask(Protocol.Log.LogEntryLevel.Info);
      Common.Settings.Settings.instance().createSetting('message-level-filters', levels).set(levels);
      await consoleView.getScheduledRefreshPromiseForTest();

      const messages = await getConsoleMessages();
      assert.deepEqual(messages, [
        'sample info',
        'sample log',
        'abc info',
        'def info',
        '"\'Should be always visible\'"',
      ]);
    });

    it('shows messages for warning and error levels', async () => {
      const levels = {
        [Protocol.Log.LogEntryLevel.Warning]: true,
        [Protocol.Log.LogEntryLevel.Error]: true,
      };
      Common.Settings.Settings.instance().createSetting('message-level-filters', levels).set(levels);
      await consoleView.getScheduledRefreshPromiseForTest();

      const messages = await getConsoleMessages();
      assert.deepEqual(messages, [
        'sample warning',
        'sample error',
        'abc warn',
        'def warn',
        '"\'Should be always visible\'"',
      ]);
    });

    it('filters messages by text', async () => {
      const levels = Console.ConsoleFilter.ConsoleFilter.singleLevelMask(Protocol.Log.LogEntryLevel.Verbose);
      Common.Settings.Settings.instance().createSetting('message-level-filters', levels).set(levels);
      interface ConsoleViewFilter {
        textFilterUI: {setValue: (arg: string) => void};
        onFilterChanged: () => void;
      }
      const filter = (consoleView as unknown as {filter: ConsoleViewFilter}).filter;
      filter.textFilterUI.setValue('abc');
      filter.onFilterChanged();
      await consoleView.getScheduledRefreshPromiseForTest();

      const messages = await getConsoleMessages();
      assert.deepEqual(messages, [
        '"\'Should be always visible\'"',
      ]);
    });

    it('filters messages by regex', async () => {
      const levels = Console.ConsoleFilter.ConsoleFilter.singleLevelMask(Protocol.Log.LogEntryLevel.Verbose);
      Common.Settings.Settings.instance().createSetting('message-level-filters', levels).set(levels);
      interface ConsoleViewFilter {
        textFilterUI: {setValue: (arg: string) => void};
        onFilterChanged: () => void;
      }
      const filter = (consoleView as unknown as {filter: ConsoleViewFilter}).filter;
      filter.textFilterUI.setValue('/ab[a-z]/');
      filter.onFilterChanged();
      await consoleView.getScheduledRefreshPromiseForTest();

      const messages = await getConsoleMessages();
      assert.deepEqual(messages, [
        '"\'Should be always visible\'"',
      ]);
    });

    it('filters messages by regex and warning level', async () => {
      const levels = Console.ConsoleFilter.ConsoleFilter.singleLevelMask(Protocol.Log.LogEntryLevel.Warning);
      Common.Settings.Settings.instance().createSetting('message-level-filters', levels).set(levels);
      interface ConsoleViewFilter {
        textFilterUI: {setValue: (arg: string) => void};
        onFilterChanged: () => void;
      }
      const filter = (consoleView as unknown as {filter: ConsoleViewFilter}).filter;
      filter.textFilterUI.setValue('/ab[a-z]/');
      filter.onFilterChanged();
      await consoleView.getScheduledRefreshPromiseForTest();

      const messages = await getConsoleMessages();
      assert.deepEqual(messages, [
        'abc warn',
        '"\'Should be always visible\'"',
      ]);
    });
  });

  describe('scroll preservation', () => {
    it('preserves scroll position when hidden and shown again', async () => {
      const tabTarget = createTarget({type: SDK.Target.Type.TAB});
      const target = createTarget({parentTarget: tabTarget});
      const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
      assert.exists(consoleModel);

      // Render consoleView into DOM with fixed height container.
      renderElementIntoDOM(consoleView, {height: 100});
      consoleView.element.style.height = '100%';
      const parentElement = consoleView.element.parentElement;
      assert.exists(parentElement);

      for (let i = 0; i < 100; i++) {
        consoleModel.addMessage(createConsoleMessage(target, `message ${i}`));
      }

      await consoleView.getScheduledRefreshPromiseForTest();

      const messagesElement = consoleView.element.querySelector('#console-messages') as HTMLElement;
      assert.exists(messagesElement);

      // Scroll to 10 and trigger wheel to update stickToBottom.
      messagesElement.scrollTop = 10;
      messagesElement.dispatchEvent(new Event('wheel'));

      assert.isTrue(messagesElement.scrollHeight > messagesElement.clientHeight, 'Viewport is not scrollable');
      assert.strictEqual(messagesElement.scrollTop, 10);

      // Hide and show again.
      consoleView.detach();
      consoleView.markAsRoot();
      consoleView.show(parentElement);

      assert.strictEqual(messagesElement.scrollTop, 10);
    });
  });

  it('renders console messages with invalid stacktraces', async () => {
    void env.universe.debuggerWorkspaceBinding;

    const target = createTarget();
    const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
    assert.exists(consoleModel);

    // Add invalid message.
    const badStackTrace = {
      callFrames: [
        {
          functionName: '',
          scriptId: 'invalid-ScriptId' as Protocol.Runtime.ScriptId,
          url: '',
          lineNumber: 0,
          columnNumber: 0,
        },
      ],
    };

    const badStackTraceMessage = new SDK.ConsoleModel.ConsoleMessage(
        target.model(SDK.RuntimeModel.RuntimeModel),
        Protocol.Log.LogEntrySource.Javascript,
        Protocol.Log.LogEntryLevel.Error,
        'This should be visible',
        {
          type: Protocol.Runtime.ConsoleAPICalledEventType.Error,
          stackTrace: badStackTrace,
        },
    );

    consoleView.markAsRoot();
    renderElementIntoDOM(consoleView);

    consoleModel.addMessage(badStackTraceMessage);

    await consoleView.getScheduledRefreshPromiseForTest();
    await UI.Widget.Widget.allUpdatesComplete;

    assert.strictEqual(consoleView.itemCount(), 1);
    const messageView = consoleView.itemElement(0) as Console.ConsoleViewMessage.ConsoleViewMessage;
    assert.exists(messageView);

    const contentElement = messageView.contentElement();
    const messageTextElement = contentElement.querySelector('.console-message-text');
    assert.exists(messageTextElement);
    assert.strictEqual(messageTextElement.textContent?.trim(), 'This should be visible');

    const stackTraceWrapper = contentElement.querySelector('.console-message-stack-trace-wrapper');
    assert.exists(stackTraceWrapper);

    const stackTraceElement = stackTraceWrapper.querySelector('.hidden-stack-trace');
    assert.exists(stackTraceElement);

    const previewWidgetElement = stackTraceElement.firstElementChild as HTMLElement;
    assert.exists(previewWidgetElement);
    assert.exists(previewWidgetElement.shadowRoot);

    const shadowRoot = previewWidgetElement.shadowRoot;
    const table = shadowRoot.querySelector('.stack-preview-container');
    assert.exists(table);

    const row = table.querySelector('tbody tr');
    assert.exists(row);

    const functionName = row.querySelector('.function-name')?.textContent?.trim();
    assert.strictEqual(functionName, '(anonymous)');

    const link = row.querySelector('.link')?.textContent?.trim();
    assert.strictEqual(link, '(unknown)');
  });

  it('shows timestamps when console-timestamps-enabled setting is toggled', async () => {
    const target = createTarget();
    SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
    consoleView.markAsRoot();
    renderElementIntoDOM(consoleView);

    const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
    assert.exists(consoleModel);

    const timestampsSetting =
        Common.Settings.Settings.instance().resolve(Settings.ConsoleSettings.consoleTimestampsEnabledSettingDescriptor);
    timestampsSetting.set(false);

    const timestamp = 1400000000789;
    const message = new SDK.ConsoleModel.ConsoleMessage(
        target.model(SDK.RuntimeModel.RuntimeModel),
        Protocol.Log.LogEntrySource.Other,
        Protocol.Log.LogEntryLevel.Info,
        'Message with timestamp',
        {
          type: Protocol.Runtime.ConsoleAPICalledEventType.Log,
          timestamp,
        },
    );

    consoleModel.addMessage(message);
    await consoleView.getScheduledRefreshPromiseForTest();
    await UI.Widget.Widget.allUpdatesComplete;

    assert.strictEqual(consoleView.itemCount(), 1);
    let itemElement = consoleView.itemElement(0) as Console.ConsoleViewMessage.ConsoleViewMessage;
    assert.exists(itemElement);
    assert.isNull(itemElement.contentElement().querySelector('.console-timestamp'));

    timestampsSetting.set(true);

    itemElement = consoleView.itemElement(0) as Console.ConsoleViewMessage.ConsoleViewMessage;
    let timestampElement = itemElement.contentElement().querySelector('.console-timestamp');
    assert.exists(timestampElement);
    const expectedFormattedTimestamp = UI.UIUtils.formatTimestamp(timestamp, false) + ' ';
    assert.strictEqual(timestampElement.textContent, expectedFormattedTimestamp);

    timestampsSetting.set(false);

    itemElement = consoleView.itemElement(0) as Console.ConsoleViewMessage.ConsoleViewMessage;
    timestampElement = itemElement.contentElement().querySelector('.console-timestamp');
    assert.isNull(timestampElement);
  });

  it('updates search match ranges and active highlight when toggling timestamps', async () => {
    const target = createTarget();
    SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
    consoleView.markAsRoot();
    renderElementIntoDOM(consoleView);

    const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
    assert.exists(consoleModel);

    const timestampsSetting =
        Common.Settings.Settings.instance().resolve(Settings.ConsoleSettings.consoleTimestampsEnabledSettingDescriptor);
    timestampsSetting.set(true);
    try {
      const timestamp = 1400000000789;
      const message = new SDK.ConsoleModel.ConsoleMessage(
          target.model(SDK.RuntimeModel.RuntimeModel),
          Protocol.Log.LogEntrySource.Javascript,
          Protocol.Log.LogEntryLevel.Info,
          'Message 789',
          {
            type: Protocol.Runtime.ConsoleAPICalledEventType.Log,
            timestamp,
          },
      );

      consoleModel.addMessage(message);
      await consoleView.getScheduledRefreshPromiseForTest();
      await UI.Widget.Widget.allUpdatesComplete;

      const itemElement = consoleView.itemElement(0) as Console.ConsoleViewMessage.ConsoleViewMessage;
      assert.exists(itemElement);

      consoleView.performSearch(new UI.SearchableView.SearchConfig('789', false, false, false), true);
      assert.strictEqual(itemElement.searchCount(), 2);
      assert.isTrue(itemElement.searchHighlightNode(0).classList.contains('current-search-result'));

      consoleView.jumpToNextSearchResult();
      assert.isFalse(itemElement.searchHighlightNode(0).classList.contains('current-search-result'));
      assert.isTrue(itemElement.searchHighlightNode(1).classList.contains('current-search-result'));

      // Disabling timestamps shrinks regexMatchRanges from 2 to 1 while currentMatchRangeIndex is 1.
      timestampsSetting.set(false);
      assert.strictEqual(itemElement.searchCount(), 1);
      assert.isTrue(itemElement.searchHighlightNode(0).classList.contains('current-search-result'));

      timestampsSetting.set(true);
      assert.strictEqual(itemElement.searchCount(), 2);
      assert.isTrue(itemElement.searchHighlightNode(0).classList.contains('current-search-result'));
      consoleView.jumpToNextSearchResult();
      assert.isFalse(itemElement.searchHighlightNode(0).classList.contains('current-search-result'));
      assert.isTrue(itemElement.searchHighlightNode(1).classList.contains('current-search-result'));
    } finally {
      timestampsSetting.set(false);
    }
  });

  it('preserves active search highlight when toggling a stack trace', async () => {
    const target = createTarget();
    SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
    consoleView.markAsRoot();
    renderElementIntoDOM(consoleView);

    const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
    assert.exists(consoleModel);

    const stackTrace = {
      callFrames: [
        {
          functionName: 'foo',
          scriptId: '1' as Protocol.Runtime.ScriptId,
          url: 'http://example.com/a.js',
          lineNumber: 0,
          columnNumber: 0,
        },
      ],
    };
    const message = new SDK.ConsoleModel.ConsoleMessage(
        target.model(SDK.RuntimeModel.RuntimeModel),
        Protocol.Log.LogEntrySource.Javascript,
        Protocol.Log.LogEntryLevel.Error,
        'First 789 and second 789',
        {
          type: Protocol.Runtime.ConsoleAPICalledEventType.Error,
          stackTrace,
        },
    );

    consoleModel.addMessage(message);
    await consoleView.getScheduledRefreshPromiseForTest();
    await UI.Widget.Widget.allUpdatesComplete;

    const itemElement = consoleView.itemElement(0) as Console.ConsoleViewMessage.ConsoleViewMessage;
    assert.exists(itemElement);

    consoleView.performSearch(new UI.SearchableView.SearchConfig('789', false, false, false), true);
    assert.strictEqual(itemElement.searchCount(), 2);
    consoleView.jumpToNextSearchResult();
    assert.isFalse(itemElement.searchHighlightNode(0).classList.contains('current-search-result'));
    assert.isTrue(itemElement.searchHighlightNode(1).classList.contains('current-search-result'));

    const stackTraceToggle =
        itemElement.contentElement().querySelector<HTMLElement>('.console-message-stack-trace-wrapper > div');
    assert.exists(stackTraceToggle);
    stackTraceToggle.click();
    assert.isFalse(itemElement.searchHighlightNode(0).classList.contains('current-search-result'));
    assert.isTrue(itemElement.searchHighlightNode(1).classList.contains('current-search-result'));
  });

  async function setupChunkedSearchTest(messages: string[], query: string) {
    const target = createTarget();
    SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
    consoleView.markAsRoot();
    renderElementIntoDOM(consoleView);

    const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
    assert.exists(consoleModel);

    for (const message of messages) {
      consoleModel.addMessage(createConsoleMessage(target, message));
    }
    await consoleView.getScheduledRefreshPromiseForTest();
    await UI.Widget.Widget.allUpdatesComplete;

    const baseTime = Date.now() + 1000;
    const clock = sinon.useFakeTimers({toFake: ['setTimeout', 'clearTimeout'], shouldClearNativeTimers: true});
    const nowStub = sinon.stub(Date, 'now');
    // Chunk 1 processes indices 0 and 1, then exceeds the 100ms budget before index 2.
    nowStub.onCall(0).returns(baseTime);
    nowStub.onCall(1).returns(baseTime);
    nowStub.onCall(2).returns(baseTime);
    nowStub.onCall(3).returns(baseTime + 100);
    nowStub.returns(baseTime + 200);

    const searchableView = consoleView.searchableView();
    assert.exists(searchableView);
    searchableView.showSearchField();
    const searchInput = searchableView.contentElement.querySelector<HTMLInputElement>('#search-input-field');
    assert.exists(searchInput);
    searchInput.value = query;
    searchInput.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter'}));

    const matchesEl = searchableView.contentElement.querySelector<HTMLElement>('.search-results-matches');
    assert.exists(matchesEl);
    return {target, consoleModel, clock, matchesEl};
  }

  it('preserves current match index display across chunked searches', async () => {
    const {clock, matchesEl} = await setupChunkedSearchTest(
        ['Message #0', 'Message #1', 'Message #2', 'Message #3'],
        'Message',
    );

    assert.strictEqual(matchesEl.textContent, '1 of 2');
    const firstMessage = consoleView.itemElement(0) as Console.ConsoleViewMessage.ConsoleViewMessage;
    assert.isTrue(firstMessage.searchHighlightNode(0).classList.contains('current-search-result'));

    clock.tick(100);

    assert.strictEqual(matchesEl.textContent, '1 of 4');
    assert.isTrue(firstMessage.searchHighlightNode(0).classList.contains('current-search-result'));
  });

  it('cancels in-progress chunked search when updateMessageList runs', async () => {
    const {clock, matchesEl} = await setupChunkedSearchTest(
        ['Message #0', 'Message #1', 'Message #2', 'Message #3'],
        'Message',
    );

    assert.strictEqual(matchesEl.textContent, '1 of 2');
    interface ConsoleViewWithTestHook {
      searchFinishedForTests(): void;
    }
    const searchFinished = sinon.stub(consoleView as unknown as ConsoleViewWithTestHook, 'searchFinishedForTests');

    // Trigger updateMessageList() while chunk 2 is still queued.
    const groupSimilarSetting =
        Common.Settings.Settings.instance().resolve(Settings.ConsoleSettings.consoleGroupSimilarSettingDescriptor);
    groupSimilarSetting.set(!groupSimilarSetting.get());
    assert.strictEqual(matchesEl.textContent, '1 of 4');

    // The previously scheduled chunk must not run and push duplicate matches.
    clock.tick(200);
    assert.strictEqual(matchesEl.textContent, '1 of 4');
    // The search still reports completion.
    sinon.assert.calledOnce(searchFinished);

    const firstMessage = consoleView.itemElement(0) as Console.ConsoleViewMessage.ConsoleViewMessage;
    assert.isTrue(firstMessage.searchHighlightNode(0).classList.contains('current-search-result'));
    consoleView.jumpToNextSearchResult();
    assert.strictEqual(matchesEl.textContent, '2 of 4');
  });

  it('does not double-count messages appended during a chunked search', async () => {
    const {target, consoleModel, clock, matchesEl} = await setupChunkedSearchTest(
        ['Message #0', 'Message #1', 'Message #2', 'Message #3'],
        'Message',
    );

    assert.strictEqual(matchesEl.textContent, '1 of 2');

    // Append a matching message while chunk 2 is still queued.
    consoleModel.addMessage(createConsoleMessage(target, 'Message #4'));
    clock.tick(100);

    assert.strictEqual(matchesEl.textContent, '1 of 5');
    const firstMessage = consoleView.itemElement(0) as Console.ConsoleViewMessage.ConsoleViewMessage;
    assert.isTrue(firstMessage.searchHighlightNode(0).classList.contains('current-search-result'));
  });

  it('highlights first match when updateMessageList interrupts a chunked search with no prior matches', async () => {
    const {clock, matchesEl} = await setupChunkedSearchTest(
        ['Other #0', 'Other #1', 'Needle #0', 'Needle #1'],
        'Needle',
    );

    const firstNeedle = consoleView.itemElement(2) as Console.ConsoleViewMessage.ConsoleViewMessage;
    const secondNeedle = consoleView.itemElement(3) as Console.ConsoleViewMessage.ConsoleViewMessage;
    assert.strictEqual(firstNeedle.searchCount(), 0);

    const groupSimilarSetting =
        Common.Settings.Settings.instance().resolve(Settings.ConsoleSettings.consoleGroupSimilarSettingDescriptor);
    groupSimilarSetting.set(!groupSimilarSetting.get());

    assert.strictEqual(matchesEl.textContent, '1 of 2');
    assert.isTrue(firstNeedle.searchHighlightNode(0).classList.contains('current-search-result'));
    assert.isFalse(secondNeedle.searchHighlightNode(0).classList.contains('current-search-result'));

    clock.tick(200);
    assert.strictEqual(matchesEl.textContent, '1 of 2');
  });

  it('verifies viewport stick-to-bottom behavior when Console is opened', async () => {
    const tabTarget = createTarget({type: SDK.Target.Type.TAB});
    const target = createTarget({parentTarget: tabTarget});
    const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
    assert.exists(consoleModel);

    for (let i = 0; i < 150; ++i) {
      consoleModel.addMessage(createConsoleMessage(target, `Message #${i}`));
    }

    consoleView.markAsRoot();
    renderElementIntoDOM(consoleView, {height: 200});

    await consoleView.getScheduledRefreshPromiseForTest();

    const viewport = (consoleView as unknown as {viewport: Console.ConsoleViewport.ConsoleViewport}).viewport;
    assert.exists(viewport);

    assert.isTrue(UI.UIUtils.isScrolledToBottom(viewport.element));
    assert.isTrue(viewport.stickToBottom());
  });

  describe('keyboard navigation', () => {
    let target: SDK.Target.Target;
    let consoleModel: SDK.ConsoleModel.ConsoleModel;

    beforeEach(() => {
      target = universe.createTarget();
      universe.targetManager.setScopeTarget(target);
      consoleView.markAsRoot();
      renderElementIntoDOM(consoleView);
      const model = target.model(SDK.ConsoleModel.ConsoleModel);
      assert.exists(model);
      consoleModel = model;
    });

    it('can navigate links by keyboard', async () => {
      const url = urlString`http://example.test/script.js`;
      dispatchEvent(target, 'Debugger.scriptParsed', {
        scriptId: '1' as Protocol.Runtime.ScriptId,
        url: 'http://example.test/script.js',
        startLine: 0,
        startColumn: 0,
        endLine: 100,
        endColumn: 0,
        executionContextId: 1 as Protocol.Runtime.ExecutionContextId,
        hash: '',
        buildId: '',
      });

      const m1 = new SDK.ConsoleModel.ConsoleMessage(
          target.model(SDK.RuntimeModel.RuntimeModel),
          Protocol.Log.LogEntrySource.Javascript,
          Protocol.Log.LogEntryLevel.Info,
          'Before',
          {url, line: 10, column: 1},
      );
      const m2 = new SDK.ConsoleModel.ConsoleMessage(
          target.model(SDK.RuntimeModel.RuntimeModel),
          Protocol.Log.LogEntrySource.Javascript,
          Protocol.Log.LogEntryLevel.Info,
          'Text around www.chromium.org/1a multiple links, www.chromium.org/1b',
          {url, line: 20, column: 1},
      );
      const m3 = new SDK.ConsoleModel.ConsoleMessage(
          target.model(SDK.RuntimeModel.RuntimeModel),
          Protocol.Log.LogEntrySource.Javascript,
          Protocol.Log.LogEntryLevel.Info,
          'www.chromium.org/2',
          {url, line: 30, column: 1},
      );

      consoleModel.addMessage(m1);
      consoleModel.addMessage(m2);
      consoleModel.addMessage(m3);

      await consoleView.getScheduledRefreshPromiseForTest();

      consoleView.focus();

      const viewport = (consoleView as unknown as {viewport: Console.ConsoleViewport.ConsoleViewport}).viewport;
      const contentElement = viewport.contentElement() as HTMLElement;
      contentElement.focus();

      const getActiveElement = (): HTMLElement => {
        const el = UI.DOMUtilities.deepActiveElement(document);
        if (!el) {
          throw new Error('Active element is null');
        }
        return el as HTMLElement;
      };

      let activeElement = getActiveElement();
      assert.strictEqual(activeElement.tagName, 'BUTTON');
      assert.include(activeElement.textContent || '', 'script.js:31');

      activeElement.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowUp', bubbles: true}));
      activeElement = getActiveElement();
      assert.strictEqual(activeElement.tagName, 'BUTTON');
      assert.include(activeElement.textContent || '', 'www.chromium.org/2');

      activeElement.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowUp', bubbles: true}));
      activeElement = getActiveElement();
      assert.strictEqual(activeElement.tagName, 'DIV');
      assert.isTrue(activeElement.classList.contains('console-message-wrapper'));

      activeElement.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowUp', bubbles: true}));
      activeElement = getActiveElement();
      assert.strictEqual(activeElement.tagName, 'BUTTON');
      assert.include(activeElement.textContent || '', 'script.js:21');

      activeElement.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowUp', bubbles: true}));
      activeElement = getActiveElement();
      assert.strictEqual(activeElement.tagName, 'BUTTON');
      assert.include(activeElement.textContent || '', 'www.chromium.org/1b');

      activeElement.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowUp', bubbles: true}));
      activeElement = getActiveElement();
      assert.strictEqual(activeElement.tagName, 'BUTTON');
      assert.include(activeElement.textContent || '', 'www.chromium.org/1a');

      activeElement.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowUp', bubbles: true}));
      activeElement = getActiveElement();
      assert.strictEqual(activeElement.tagName, 'DIV');
      assert.isTrue(activeElement.classList.contains('console-message-wrapper'));

      activeElement.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowDown', bubbles: true}));
      activeElement = getActiveElement();
      assert.include(activeElement.textContent || '', 'www.chromium.org/1a');

      activeElement.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowDown', bubbles: true}));
      activeElement = getActiveElement();
      assert.include(activeElement.textContent || '', 'www.chromium.org/1b');

      activeElement.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowDown', bubbles: true}));
      activeElement = getActiveElement();
      assert.include(activeElement.textContent || '', 'script.js:21');

      activeElement.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowDown', bubbles: true}));
      activeElement = getActiveElement();
      assert.strictEqual(activeElement.tagName, 'DIV');
      assert.isTrue(activeElement.classList.contains('console-message-wrapper'));

      activeElement.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowDown', bubbles: true}));
      activeElement = getActiveElement();
      assert.include(activeElement.textContent || '', 'www.chromium.org/2');

      activeElement.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowDown', bubbles: true}));
      activeElement = getActiveElement();
      assert.include(activeElement.textContent || '', 'script.js:31');
    });

    it('can navigate stack trace links by keyboard', async () => {
      dispatchEvent(target, 'Debugger.scriptParsed', {
        scriptId: '1' as Protocol.Runtime.ScriptId,
        url: 'http://example.test/foo.js',
        startLine: 0,
        startColumn: 0,
        endLine: 100,
        endColumn: 0,
        executionContextId: 1 as Protocol.Runtime.ExecutionContextId,
        hash: '',
        buildId: '',
      });
      dispatchEvent(target, 'Debugger.scriptParsed', {
        scriptId: '2' as Protocol.Runtime.ScriptId,
        url: 'http://example.test/console-key-links.js',
        startLine: 0,
        startColumn: 0,
        endLine: 100,
        endColumn: 0,
        executionContextId: 1 as Protocol.Runtime.ExecutionContextId,
        hash: '',
        buildId: '',
      });

      const stackTrace: Protocol.Runtime.StackTrace = {
        callFrames: [
          {
            functionName: 'fn1',
            scriptId: '1' as Protocol.Runtime.ScriptId,
            url: 'http://example.test/foo.js',
            lineNumber: 22,
            columnNumber: 0,
          },
          {
            functionName: '',
            scriptId: '2' as Protocol.Runtime.ScriptId,
            url: 'http://example.test/console-key-links.js',
            lineNumber: 75,
            columnNumber: 0,
          },
        ],
      };

      const message = new SDK.ConsoleModel.ConsoleMessage(
          target.model(SDK.RuntimeModel.RuntimeModel),
          Protocol.Log.LogEntrySource.Javascript,
          Protocol.Log.LogEntryLevel.Error,
          'Custom error with link www.chromium.org/linkInErrMsg',
          {
            type: Protocol.Runtime.ConsoleAPICalledEventType.Error,
            stackTrace,
          },
      );

      consoleModel.addMessage(message);

      await consoleView.getScheduledRefreshPromiseForTest();

      const messageView = consoleView.itemElement(0) as Console.ConsoleViewMessage.ConsoleViewMessage;
      assert.exists(messageView);

      // Wait for stack trace to be formatted.
      await messageView.formatErrorStackPromiseForTest();
      await UI.Widget.Widget.allUpdatesComplete;

      consoleView.focus();

      const viewport = (consoleView as unknown as {viewport: Console.ConsoleViewport.ConsoleViewport}).viewport;
      const contentElement = viewport.contentElement() as HTMLElement;
      contentElement.focus();

      const getActiveElement = (): HTMLElement => {
        const el = UI.DOMUtilities.deepActiveElement(document);
        if (!el) {
          throw new Error('Active element is null');
        }
        return el as HTMLElement;
      };

      let activeElement = getActiveElement();
      assert.strictEqual(activeElement.tagName, 'BUTTON');
      assert.include(activeElement.textContent || '',
                     'foo.js:23');  // The active element should be the message source link.

      activeElement.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowUp', bubbles: true, composed: true}));
      activeElement = getActiveElement();
      assert.strictEqual(activeElement.tagName, 'BUTTON');
      assert.include(activeElement.textContent || '', 'www.chromium.org/linkInErrMsg');

      activeElement.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowUp', bubbles: true, composed: true}));
      activeElement = getActiveElement();
      assert.strictEqual(activeElement.tagName, 'DIV');
      assert.isTrue(activeElement.classList.contains('console-message-wrapper'));

      activeElement.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowRight', bubbles: true, composed: true}));
      await UI.Widget.Widget.allUpdatesComplete;  // Wait for the expand rendering to complete.
      // ArrowDown should move focus to the link in the error message.
      activeElement.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowDown', bubbles: true, composed: true}));
      activeElement = getActiveElement();
      assert.strictEqual(activeElement.tagName, 'BUTTON');
      assert.include(activeElement.textContent || '', 'www.chromium.org/linkInErrMsg');

      // ArrowDown should move focus to the source link.
      activeElement.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowDown', bubbles: true, composed: true}));
      activeElement = getActiveElement();
      assert.strictEqual(activeElement.tagName, 'BUTTON');
      assert.include(activeElement.textContent || '', 'foo.js:23');

      // ArrowDown should move focus to the first frame of the stack trace.
      activeElement.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowDown', bubbles: true, composed: true}));
      activeElement = getActiveElement();
      assert.strictEqual(activeElement.tagName, 'BUTTON');
      assert.include(activeElement.textContent || '', 'foo.js:23');

      // ArrowDown should move focus to the second frame of the stack trace.
      activeElement.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowDown', bubbles: true, composed: true}));
      activeElement = getActiveElement();
      assert.strictEqual(activeElement.tagName, 'BUTTON');
      assert.include(activeElement.textContent || '', 'console-key-links.js:76');

      // ArrowDown should stay on the second frame of the stack trace.
      activeElement.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowDown', bubbles: true, composed: true}));
      activeElement = getActiveElement();
      assert.include(activeElement.textContent || '', 'console-key-links.js:76');

      // Collapse the stack trace.
      const wrapper = messageView.element();
      wrapper.focus();
      assert.strictEqual(getActiveElement(), wrapper);

      wrapper.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowLeft', bubbles: true, composed: true}));
      await UI.Widget.Widget.allUpdatesComplete;

      // Verify it collapsed by navigating down.
      wrapper.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowDown', bubbles: true, composed: true}));
      activeElement = getActiveElement();
      assert.include(activeElement.textContent || '', 'www.chromium.org/linkInErrMsg');

      activeElement.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowDown', bubbles: true, composed: true}));
      activeElement = getActiveElement();
      assert.include(activeElement.textContent || '', 'foo.js:23');  // The active element should be the source link.

      // Next ArrowDown should NOT go to stack trace, so it should stay on source link.
      activeElement.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowDown', bubbles: true, composed: true}));
      activeElement = getActiveElement();
      assert.include(activeElement.textContent || '', 'foo.js:23');

      messageView.willHide();
      await UI.Widget.Widget.allUpdatesComplete;
      await doubleRaf();
    });
  });

  it('insertIntoPrompt delegates to prompt and focuses', () => {
    const focusPromptSpy = sinon.spy(consoleView, 'focusPrompt');

    consoleView.insertIntoPrompt('await fetch("https://example.com")');

    // Verify prompt contains the injected text
    const editor = consoleView.element.querySelector('devtools-text-editor') as TextEditor.TextEditor.TextEditor;
    assert.exists(editor);
    assert.strictEqual(editor.state.doc.toString(), 'await fetch("https://example.com")');

    // Verify focusPrompt was called
    sinon.assert.calledOnce(focusPromptSpy);
  });
  describe('logged object screenshot and context menu', () => {
    it('screenshots how ConsoleView logs an object', async () => {
      const target = createTarget();
      SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
      const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
      assert.exists(consoleModel);

      renderElementIntoDOM(consoleView, {includeCommonStyles: true, width: 800, height: 600});

      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(runtimeModel);
      const remoteObject = runtimeModel.createRemoteObject({
        type: Protocol.Runtime.RemoteObjectType.Object,
        objectId: '1' as Protocol.Runtime.RemoteObjectId,
        description: 'Object',
        preview: {
          type: Protocol.Runtime.ObjectPreviewType.Object,
          description: 'Object',
          overflow: false,
          properties: [
            {name: 'foo', type: Protocol.Runtime.PropertyPreviewType.String, value: 'bar'},
            {name: 'number', type: Protocol.Runtime.PropertyPreviewType.Number, value: '42'},
          ],
        },
      });
      const properties = [
        new SDK.RemoteObject.RemoteObjectProperty('foo', SDK.RemoteObject.RemoteObject.fromLocalObject('bar')),
        new SDK.RemoteObject.RemoteObjectProperty('number', SDK.RemoteObject.RemoteObject.fromLocalObject(42)),
      ];
      sinon.stub(remoteObject, 'getOwnProperties').resolves({properties, internalProperties: null});
      sinon.stub(remoteObject, 'getAllProperties').resolves({properties, internalProperties: null});

      const consoleMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Protocol.Log.LogEntrySource.Javascript,
          Protocol.Log.LogEntryLevel.Info,
          '',
          {
            type: Protocol.Runtime.ConsoleAPICalledEventType.Log,
            parameters: [remoteObject],
          },
      );
      consoleModel.addMessage(consoleMessage);

      await consoleView.getScheduledRefreshPromiseForTest();
      await UI.Widget.Widget.allUpdatesComplete;
      await doubleRaf();

      const messagesElement = consoleView.element.querySelector('#console-messages');
      assert.exists(messagesElement);

      const objectElement = messagesElement.querySelector('.console-view-object-properties-section');
      assert.exists(objectElement);

      await assertScreenshot('console/console_view_logged_object.png');
    });

    it('screenshots how ConsoleView logs an object expanded recursively', async () => {
      const target = createTarget();
      SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
      const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
      assert.exists(consoleModel);

      renderElementIntoDOM(consoleView, {includeCommonStyles: true, width: 800, height: 600});

      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(runtimeModel);
      const remoteObject = runtimeModel.createRemoteObject({
        type: Protocol.Runtime.RemoteObjectType.Object,
        objectId: '1' as Protocol.Runtime.RemoteObjectId,
        description: 'Object',
        preview: {
          type: Protocol.Runtime.ObjectPreviewType.Object,
          description: 'Object',
          overflow: false,
          properties: [
            {name: 'foo', type: Protocol.Runtime.PropertyPreviewType.String, value: 'bar'},
            {name: 'number', type: Protocol.Runtime.PropertyPreviewType.Number, value: '42'},
          ],
        },
      });
      const properties = [
        new SDK.RemoteObject.RemoteObjectProperty('foo', SDK.RemoteObject.RemoteObject.fromLocalObject('bar')),
        new SDK.RemoteObject.RemoteObjectProperty('number', SDK.RemoteObject.RemoteObject.fromLocalObject(42)),
      ];
      sinon.stub(remoteObject, 'getOwnProperties').resolves({properties, internalProperties: null});
      sinon.stub(remoteObject, 'getAllProperties').resolves({properties, internalProperties: null});

      const consoleMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Protocol.Log.LogEntrySource.Javascript,
          Protocol.Log.LogEntryLevel.Info,
          '',
          {
            type: Protocol.Runtime.ConsoleAPICalledEventType.Log,
            parameters: [remoteObject],
          },
      );
      consoleModel.addMessage(consoleMessage);

      await consoleView.getScheduledRefreshPromiseForTest();
      await UI.Widget.Widget.allUpdatesComplete;
      await doubleRaf();

      const messagesElement = consoleView.element.querySelector('#console-messages');
      assert.exists(messagesElement);

      const objectElement = messagesElement.querySelector('.console-view-object-properties-section');
      assert.exists(objectElement);

      const targetElement =
          objectElement.querySelector('devtools-tree')?.shadowRoot?.querySelector('li') || objectElement;
      const contextMenu = getContextMenuForElement(targetElement);
      const expandItem =
          contextMenu.viewSection().items.find(item => item.buildDescriptor().label === 'Expand recursively');
      if (expandItem) {
        contextMenu.invokeHandler(expandItem.id());
        await UI.Widget.Widget.allUpdatesComplete;
        await doubleRaf();
      }

      await assertScreenshot('console/console_view_logged_object_expanded.png');
    });

    it('verifies context menu contents of a logged object', async () => {
      const target = createTarget();
      SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
      const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
      assert.exists(consoleModel);

      renderElementIntoDOM(consoleView, {includeCommonStyles: true, width: 800, height: 600});

      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(runtimeModel);
      const remoteObject = runtimeModel.createRemoteObject({
        type: Protocol.Runtime.RemoteObjectType.Object,
        objectId: '2' as Protocol.Runtime.RemoteObjectId,
        description: 'Object',
        preview: {
          type: Protocol.Runtime.ObjectPreviewType.Object,
          description: 'Object',
          overflow: false,
          properties: [
            {name: 'foo', type: Protocol.Runtime.PropertyPreviewType.String, value: 'bar'},
            {name: 'number', type: Protocol.Runtime.PropertyPreviewType.Number, value: '42'},
          ],
        },
      });

      const consoleMessage = new SDK.ConsoleModel.ConsoleMessage(
          runtimeModel,
          Protocol.Log.LogEntrySource.Javascript,
          Protocol.Log.LogEntryLevel.Info,
          '',
          {
            type: Protocol.Runtime.ConsoleAPICalledEventType.Log,
            parameters: [remoteObject],
          },
      );
      consoleModel.addMessage(consoleMessage);

      await consoleView.getScheduledRefreshPromiseForTest();
      await UI.Widget.Widget.allUpdatesComplete;
      await doubleRaf();

      const messagesElement = consoleView.element.querySelector('#console-messages');
      assert.exists(messagesElement);

      const objectElement = messagesElement.querySelector('.console-view-object-properties-section');
      assert.exists(objectElement);

      const targetElement =
          objectElement.querySelector('devtools-tree')?.shadowRoot?.querySelector('li') || objectElement;
      const contextMenu = getContextMenuForElement(targetElement);

      const allSections = [
        contextMenu.headerSection(),
        contextMenu.clipboardSection(),
        contextMenu.viewSection(),
        contextMenu.defaultSection(),
        contextMenu.saveSection(),
        contextMenu.footerSection(),
      ];
      const allLabels = allSections.flatMap(section => getMenuItemLabels(section));
      assert.deepEqual(allLabels, [
        'Expand recursively',
        'Collapse children',
        'Sort properties alphabetically',
        'Show all',
      ]);
    });
  });

  describe('accessibility', () => {
    it('has no aXe violations', async () => {
      const target = createTarget();
      SDK.TargetManager.TargetManager.instance().setScopeTarget(target);

      renderElementIntoDOM(consoleView, {includeCommonStyles: true, width: 800, height: 600});
      consoleView.focus();
      await consoleView.getScheduledRefreshPromiseForTest();
      await UI.Widget.Widget.allUpdatesComplete;

      assert.exists(consoleView.element.querySelector('.console-main-toolbar'));
      assert.exists(consoleView.element.querySelector('#console-messages'));
      assert.exists(consoleView.element.querySelector('#console-prompt'));
      assert.isEmpty(await getAxeViolations(consoleView.element));
    });
  });

  describe('lifecycle and filtering', () => {
    it('defers filter updates while detached until shown again', async () => {
      const target = createTarget();
      SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
      const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
      assert.exists(consoleModel);

      const networkSetting =
          Common.Settings.Settings.instance().resolve(Settings.ConsoleSettings.networkMessagesSettingDescriptor);
      networkSetting.set(true);
      renderElementIntoDOM(consoleView);

      addMessage(consoleModel, target, 'js info', Protocol.Runtime.ConsoleAPICalledEventType.Info,
                 Protocol.Log.LogEntryLevel.Info);
      consoleModel.addMessage(new SDK.ConsoleModel.ConsoleMessage(target.model(SDK.RuntimeModel.RuntimeModel),
                                                                  Protocol.Log.LogEntrySource.Network,
                                                                  Protocol.Log.LogEntryLevel.Info, 'network info'));
      await consoleView.getScheduledRefreshPromiseForTest();
      assert.strictEqual(consoleView.itemCount(), 2);

      consoleView.detach();
      await doubleRaf();

      networkSetting.set(false);
      assert.strictEqual(consoleView.itemCount(), 2);

      renderElementIntoDOM(consoleView);
      await consoleView.getScheduledRefreshPromiseForTest();
      assert.strictEqual(consoleView.itemCount(), 1);
    });

    it('cancels pending buildHiddenCache on detach and refilters when shown again', async () => {
      const target = createTarget();
      SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
      const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
      assert.exists(consoleModel);

      const networkSetting =
          Common.Settings.Settings.instance().resolve(Settings.ConsoleSettings.networkMessagesSettingDescriptor);
      networkSetting.set(true);
      renderElementIntoDOM(consoleView);

      addMessage(consoleModel, target, 'js info', Protocol.Runtime.ConsoleAPICalledEventType.Info,
                 Protocol.Log.LogEntryLevel.Info);
      consoleModel.addMessage(new SDK.ConsoleModel.ConsoleMessage(target.model(SDK.RuntimeModel.RuntimeModel),
                                                                  Protocol.Log.LogEntrySource.Network,
                                                                  Protocol.Log.LogEntryLevel.Info, 'network info'));
      await consoleView.getScheduledRefreshPromiseForTest();
      await doubleRaf();
      assert.strictEqual(consoleView.itemCount(), 2);

      let fakeTime = 1000;
      const dateNowStub = sinon.stub(Date, 'now').callsFake(() => {
        fakeTime += 20;
        return fakeTime;
      });
      const rafSpy = sinon.spy(window, 'requestAnimationFrame');
      const cancelRafSpy = sinon.spy(window, 'cancelAnimationFrame');

      networkSetting.set(false);
      dateNowStub.restore();
      sinon.assert.calledOnce(rafSpy);

      consoleView.detach();
      sinon.assert.calledWithExactly(cancelRafSpy, rafSpy.firstCall.returnValue);
      await doubleRaf();
      assert.strictEqual(consoleView.itemCount(), 2);

      renderElementIntoDOM(consoleView);
      await consoleView.getScheduledRefreshPromiseForTest();
      assert.strictEqual(consoleView.itemCount(), 1);
    });

    it('unsubscribes global listeners and disposes linkifier on dispose', () => {
      const target = createTarget();
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(runtimeModel);
      runtimeModel.executionContextCreated({
        id: 1 as Protocol.Runtime.ExecutionContextId,
        origin: 'https://example.com',
        name: 'top',
        uniqueId: 'top',
      });
      const executionContext = runtimeModel.executionContexts()[0];
      assert.exists(executionContext);

      const linkifierDisposeSpy = sinon.spy(Components.Linkifier.Linkifier.prototype, 'dispose');
      const requestUpdateSpy = sinon.spy(consoleView, 'requestUpdate');

      consoleView.dispose();
      sinon.assert.calledOnce(linkifierDisposeSpy);

      Common.Settings.Settings.instance().resolve(Settings.ConsoleSettings.networkMessagesSettingDescriptor).set(false);
      Common.Settings.Settings.instance()
          .resolve(Settings.ConsoleSettings.consoleGroupSimilarSettingDescriptor)
          .set(false);
      Common.Settings.Settings.instance()
          .resolve(Settings.ConsoleSettings.consoleShowsCorsErrorsSettingDescriptor)
          .set(false);
      Common.Settings.Settings.instance()
          .resolve(SDK.SDKSettings.consoleShowsFetchAndXhr4xxErrorsSettingDescriptor)
          .set(true);
      Common.Settings.Settings.instance()
          .resolve(Settings.ConsoleSettings.selectedContextFilterEnabledSettingDescriptor)
          .set(true);
      Common.Settings.Settings.instance().createSetting('console-show-settings-toolbar', false).set(true);
      Common.Console.Console.instance().addMessage('after dispose');
      UI.Context.Context.instance().setFlavor(SDK.RuntimeModel.ExecutionContext, executionContext);

      sinon.assert.notCalled(requestUpdateSpy);
      assert.strictEqual(consoleView.itemCount(), 0);
    });

    it('skips performUpdate after dispose even when ActionRegistry has been reset', async () => {
      consoleView.requestUpdate();
      consoleView.dispose();
      UI.ActionRegistry.ActionRegistry.reset();
      assert.doesNotThrow(() => consoleView.performUpdate());
      await UI.Widget.Widget.allUpdatesComplete;
    });
  });

  describe('main toolbar and live status', () => {
    it('toggles the sidebar, announces via LiveAnnouncer, and shows the level-override info icon', async () => {
      const alertStub = sinon.stub(UI.ARIAUtils.LiveAnnouncer, 'alert');
      renderElementIntoDOM(consoleView);
      await consoleView.updateComplete;

      const sidebarButton =
          consoleView.element.querySelector<Buttons.Button.Button>('devtools-button[jslog*="console-sidebar"]');
      const levelsInfoIcon = consoleView.element.querySelector<HTMLElement>('.console-sidebar-levels-info');
      assert.exists(sidebarButton);
      assert.exists(levelsInfoIcon);
      assert.strictEqual(sidebarButton.title, 'Show Console sidebar');
      assert.isTrue(levelsInfoIcon.hidden);

      sidebarButton.click();
      await consoleView.updateComplete;

      sinon.assert.calledOnceWithExactly(alertStub, 'Console sidebar shown');
      assert.strictEqual(sidebarButton.title, 'Hide Console sidebar');
      assert.strictEqual(sidebarButton.iconName, 'left-panel-close');
      assert.isFalse(levelsInfoIcon.hidden);

      sidebarButton.click();
      await consoleView.updateComplete;

      sinon.assert.calledTwice(alertStub);
      sinon.assert.calledWithExactly(alertStub.secondCall, 'Console sidebar hidden');
      assert.strictEqual(sidebarButton.title, 'Show Console sidebar');
      assert.strictEqual(sidebarButton.iconName, 'left-panel-open');
      assert.isTrue(levelsInfoIcon.hidden);
    });

    it('toggles the collapse-all button icon and title for console groups', async () => {
      const target = createTarget();
      SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
      const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
      assert.exists(consoleModel);
      renderElementIntoDOM(consoleView);

      addMessage(consoleModel, target, 'group', Protocol.Runtime.ConsoleAPICalledEventType.StartGroup,
                 Protocol.Log.LogEntryLevel.Info);
      addMessage(consoleModel, target, 'inside', Protocol.Runtime.ConsoleAPICalledEventType.Log,
                 Protocol.Log.LogEntryLevel.Info);
      addMessage(consoleModel, target, '', Protocol.Runtime.ConsoleAPICalledEventType.EndGroup,
                 Protocol.Log.LogEntryLevel.Info);
      await consoleView.getScheduledRefreshPromiseForTest();
      await consoleView.updateComplete;

      const collapseButton =
          consoleView.element.querySelector<Buttons.Button.Button>('devtools-button[title="Collapse all"]');
      assert.exists(collapseButton);
      assert.strictEqual(collapseButton.iconName, 'compress');

      collapseButton.click();
      await consoleView.updateComplete;

      assert.strictEqual(collapseButton.title, 'Expand all');
      assert.strictEqual(collapseButton.iconName, 'expand');

      collapseButton.click();
      await consoleView.updateComplete;

      assert.strictEqual(collapseButton.title, 'Collapse all');
      assert.strictEqual(collapseButton.iconName, 'compress');
    });

    it('updates hidden-by-filter status text and live message-count aria-label', async () => {
      const target = createTarget();
      SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
      const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
      assert.exists(consoleModel);
      renderElementIntoDOM(consoleView);

      addMessage(consoleModel, target, 'visible message', Protocol.Runtime.ConsoleAPICalledEventType.Log,
                 Protocol.Log.LogEntryLevel.Info);
      addMessage(consoleModel, target, 'filtered out', Protocol.Runtime.ConsoleAPICalledEventType.Log,
                 Protocol.Log.LogEntryLevel.Info);
      await consoleView.getScheduledRefreshPromiseForTest();
      await consoleView.updateComplete;

      const hiddenStatus = consoleView.element.querySelector<HTMLElement>('.console-main-toolbar .toolbar-text.dimmed');
      const messageCount = consoleView.element.querySelector<HTMLElement>('.message-count');
      assert.exists(hiddenStatus);
      assert.exists(messageCount);
      assert.isTrue(hiddenStatus.hidden);
      assert.strictEqual(messageCount.getAttribute('aria-label'), '2 messages in console');

      const filterInput = consoleView.element.querySelector<HTMLElement>('.console-main-toolbar .toolbar-input-prompt');
      assert.exists(filterInput);
      filterInput.textContent = 'visible';
      filterInput.dispatchEvent(new Event('input', {bubbles: true}));
      await consoleView.getScheduledRefreshPromiseForTest();
      await consoleView.updateComplete;

      assert.isFalse(hiddenStatus.hidden);
      assert.strictEqual(hiddenStatus.textContent.trim(), '1 hidden');
      assert.strictEqual(messageCount.getAttribute('aria-label'), '1 messages in console');
    });

    it('hides fetch and XHR 4xx errors by default without counting them as hidden and toggles live', async () => {
      const target = createTarget();
      SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
      const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(consoleModel);
      assert.exists(runtimeModel);
      renderElementIntoDOM(consoleView, {width: 800, height: 600});

      const setting = Common.Settings.Settings.instance().resolve(
          SDK.SDKSettings.consoleShowsFetchAndXhr4xxErrorsSettingDescriptor);
      assert.isFalse(setting.get());

      try {
        consoleModel.addMessage(new SDK.ConsoleModel.ConsoleMessage(
            runtimeModel, Protocol.Log.LogEntrySource.Network, Protocol.Log.LogEntryLevel.Error, 'Fetch 404',
            {category: Protocol.Log.LogEntryCategory.Fetch4xx}));
        consoleModel.addMessage(new SDK.ConsoleModel.ConsoleMessage(runtimeModel, Protocol.Log.LogEntrySource.Network,
                                                                    Protocol.Log.LogEntryLevel.Error, 'XHR 404',
                                                                    {category: Protocol.Log.LogEntryCategory.Xhr4xx}));
        consoleModel.addMessage(new SDK.ConsoleModel.ConsoleMessage(
            runtimeModel, Protocol.Log.LogEntrySource.Javascript, Protocol.Log.LogEntryLevel.Error, 'Uncaught Error'));
        await consoleView.getScheduledRefreshPromiseForTest();
        await consoleView.updateComplete;

        const hiddenStatus =
            consoleView.element.querySelector<HTMLElement>('.console-main-toolbar .toolbar-text.dimmed');
        const messageCount = consoleView.element.querySelector<HTMLElement>('.message-count');
        assert.exists(hiddenStatus);
        assert.exists(messageCount);
        assert.strictEqual(consoleView.itemCount(), 1);
        assert.isTrue(hiddenStatus.hidden);
        assert.strictEqual(messageCount.getAttribute('aria-label'), '1 messages in console');

        setting.set(true);
        await doubleRaf();
        await consoleView.getScheduledRefreshPromiseForTest();
        await consoleView.updateComplete;

        assert.strictEqual(consoleView.itemCount(), 3);
        assert.isTrue(hiddenStatus.hidden);
        assert.strictEqual(messageCount.getAttribute('aria-label'), '3 messages in console');

        setting.set(false);
        await doubleRaf();
        await consoleView.getScheduledRefreshPromiseForTest();
        await consoleView.updateComplete;

        assert.strictEqual(consoleView.itemCount(), 1);
        assert.isTrue(hiddenStatus.hidden);
        assert.strictEqual(messageCount.getAttribute('aria-label'), '1 messages in console');
      } finally {
        setting.set(false);
      }
    });

    it('does not leak hidden fetch 4xx errors inside matching console groups', async () => {
      const target = createTarget();
      SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
      const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(consoleModel);
      assert.exists(runtimeModel);
      renderElementIntoDOM(consoleView, {width: 800, height: 600});

      const setting = Common.Settings.Settings.instance().resolve(
          SDK.SDKSettings.consoleShowsFetchAndXhr4xxErrorsSettingDescriptor);

      try {
        consoleModel.addMessage(new SDK.ConsoleModel.ConsoleMessage(
            runtimeModel, Protocol.Log.LogEntrySource.Javascript, Protocol.Log.LogEntryLevel.Info, 'fetch group',
            {type: Protocol.Runtime.ConsoleAPICalledEventType.StartGroup}));
        consoleModel.addMessage(new SDK.ConsoleModel.ConsoleMessage(
            runtimeModel, Protocol.Log.LogEntrySource.Network, Protocol.Log.LogEntryLevel.Error, 'Fetch 404 in group',
            {category: Protocol.Log.LogEntryCategory.Fetch4xx}));
        consoleModel.addMessage(new SDK.ConsoleModel.ConsoleMessage(
            runtimeModel, Protocol.Log.LogEntrySource.Javascript, Protocol.Log.LogEntryLevel.Info, '',
            {type: Protocol.Runtime.ConsoleAPICalledEventType.EndGroup}));

        const filterInput =
            consoleView.element.querySelector<HTMLElement>('.console-main-toolbar .toolbar-input-prompt');
        assert.exists(filterInput);
        filterInput.textContent = 'fetch';
        filterInput.dispatchEvent(new Event('input', {bubbles: true}));

        await consoleView.getScheduledRefreshPromiseForTest();
        await consoleView.updateComplete;

        const textsWhenHidden =
            Array.from(consoleView.element.querySelectorAll('.console-message-text'), el => el.textContent);
        assert.notInclude(textsWhenHidden, 'Fetch 404 in group');

        setting.set(true);
        await doubleRaf();
        await consoleView.getScheduledRefreshPromiseForTest();
        await consoleView.updateComplete;

        const textsWhenShown =
            Array.from(consoleView.element.querySelectorAll('.console-message-text'), el => el.textContent);
        assert.include(textsWhenShown, 'Fetch 404 in group');
      } finally {
        setting.set(false);
      }
    });

    it('rebuilds ConsoleSidebar counts live on toggle and across close and reopen without double-counting',
       async () => {
         const target = createTarget();
         SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
         const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
         const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
         assert.exists(consoleModel);
         assert.exists(runtimeModel);
         renderElementIntoDOM(consoleView, {width: 800, height: 600});

         const setting = Common.Settings.Settings.instance().resolve(
             SDK.SDKSettings.consoleShowsFetchAndXhr4xxErrorsSettingDescriptor);

         const readSidebarTexts = async(): Promise<string[]> => {
           await consoleView.getScheduledRefreshPromiseForTest();
           await consoleView.updateComplete;
           await UI.Widget.Widget.allUpdatesComplete;
           await doubleRaf();
           const sidebarElement = consoleView.element.querySelector('[slot="sidebar"]');
           assert.exists(sidebarElement?.shadowRoot);
           const tree = sidebarElement.shadowRoot.querySelector('devtools-tree');
           assert.exists(tree);
           tree.flushPendingUpdatesForTesting();
           assert.exists(tree.shadowRoot);
           return Array.from(tree.shadowRoot.querySelectorAll('li'), li => li.innerText.split('\n')[0].trim());
         };

         const assertSidebarHasItem = (texts: string[], label: string): void => {
           assert.include(texts, label);
         };

         try {
           consoleModel.addMessage(new SDK.ConsoleModel.ConsoleMessage(
               runtimeModel, Protocol.Log.LogEntrySource.Network, Protocol.Log.LogEntryLevel.Error, 'Fetch 404',
               {category: Protocol.Log.LogEntryCategory.Fetch4xx}));
           consoleModel.addMessage(new SDK.ConsoleModel.ConsoleMessage(
               runtimeModel, Protocol.Log.LogEntrySource.Network, Protocol.Log.LogEntryLevel.Error, 'XHR 404',
               {category: Protocol.Log.LogEntryCategory.Xhr4xx}));
           consoleModel.addMessage(
               new SDK.ConsoleModel.ConsoleMessage(runtimeModel, Protocol.Log.LogEntrySource.Javascript,
                                                   Protocol.Log.LogEntryLevel.Error, 'Uncaught Error'));
           await consoleView.getScheduledRefreshPromiseForTest();
           await consoleView.updateComplete;

           const sidebarButton =
               consoleView.element.querySelector<Buttons.Button.Button>('devtools-button[jslog*="console-sidebar"]');
           assert.exists(sidebarButton);
           sidebarButton.click();

           let sidebarTexts = await readSidebarTexts();
           assertSidebarHasItem(sidebarTexts, '1 message');
           assertSidebarHasItem(sidebarTexts, '1 error');

           setting.set(true);
           sidebarTexts = await readSidebarTexts();
           assertSidebarHasItem(sidebarTexts, '3 messages');
           assertSidebarHasItem(sidebarTexts, '3 errors');

           sidebarButton.click();
           await consoleView.updateComplete;

           consoleModel.addMessage(new SDK.ConsoleModel.ConsoleMessage(
               runtimeModel, Protocol.Log.LogEntrySource.Network, Protocol.Log.LogEntryLevel.Error, 'Second Fetch 404',
               {category: Protocol.Log.LogEntryCategory.Fetch4xx}));
           setting.set(false);
           await consoleView.getScheduledRefreshPromiseForTest();

           sidebarButton.click();

           sidebarTexts = await readSidebarTexts();
           assertSidebarHasItem(sidebarTexts, '1 message');
           assertSidebarHasItem(sidebarTexts, '1 error');

           sidebarButton.click();
           await consoleView.updateComplete;

           setting.set(true);
           await consoleView.getScheduledRefreshPromiseForTest();

           sidebarButton.click();

           sidebarTexts = await readSidebarTexts();
           assertSidebarHasItem(sidebarTexts, '4 messages');
           assertSidebarHasItem(sidebarTexts, '4 errors');
         } finally {
           setting.set(false);
         }
       });

    it('updates issue counter title and data and skips redundant updates when unchanged', async () => {
      renderElementIntoDOM(consoleView);
      await consoleView.getScheduledRefreshPromiseForTest();
      await UI.Widget.Widget.allUpdatesComplete;

      const issueCounter = consoleView.element.querySelector<HTMLElement>('#console-issues-counter');
      assert.exists(issueCounter);
      assert.include(issueCounter.title, 'Click to go to the Issues tab');

      const requestUpdateSpy = sinon.spy(consoleView, 'requestUpdate');
      universe.issuesManager.dispatchEventToListeners(IssuesManager.IssuesManager.Events.ISSUES_COUNT_UPDATED);
      await consoleView.getScheduledIssueToolbarUpdatePromiseForTest();
      await consoleView.updateComplete;
      sinon.assert.notCalled(requestUpdateSpy);

      sinon.stub(universe.issuesManager, 'numberOfIssues').returns(2);
      universe.issuesManager.dispatchEventToListeners(IssuesManager.IssuesManager.Events.ISSUES_COUNT_UPDATED);
      await consoleView.getScheduledIssueToolbarUpdatePromiseForTest();
      await consoleView.updateComplete;

      sinon.assert.calledOnce(requestUpdateSpy);
      assert.include(issueCounter.title, 'Click to view');
    });
  });

  describe('clearing console messages', () => {
    afterEach(() => {
      UI.Context.Context.instance().setFlavor(SDK.RuntimeModel.ExecutionContext, null);
    });

    it('clears console messages via clearConsole and sends CDP clear commands', async () => {
      const connection = new MockCDPConnection([]);
      mockResourceTree(connection);
      const logClearSpy = sinon.spy();
      const discardEntriesSpy = sinon.spy();
      const releaseObjectGroupSpy = sinon.spy();
      connection.setSuccessHandler('Log.clear', params => {
        logClearSpy(params);
        return {};
      });
      connection.setSuccessHandler('Runtime.discardConsoleEntries', params => {
        discardEntriesSpy(params);
        return {};
      });
      connection.setSuccessHandler('Runtime.releaseObjectGroup', params => {
        releaseObjectGroupSpy(params);
        return {};
      });

      const target = universe.createTarget({connection});
      await getInitializedResourceTreeModel(target);
      universe.targetManager.setScopeTarget(target);
      const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
      assert.exists(consoleModel);

      const scriptUrl = 'http://localhost:8000/devtools/console/console-clear.js';
      connection.dispatchEvent('Runtime.executionContextCreated', {
        context: {
          id: 1 as Protocol.Runtime.ExecutionContextId,
          origin: 'http://localhost:8000',
          name: 'top',
          uniqueId: 'c1',
          auxData: {frameId: MAIN_FRAME_ID, isDefault: true},
        },
      },
                               target.sessionId);
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(runtimeModel);
      const executionContext = runtimeModel.executionContext(1);
      assert.exists(executionContext);
      UI.Context.Context.instance().setFlavor(SDK.RuntimeModel.ExecutionContext, executionContext);
      connection.dispatchEvent('Debugger.scriptParsed', {
        scriptId: '1' as Protocol.Runtime.ScriptId,
        url: scriptUrl,
        startLine: 0,
        startColumn: 0,
        endLine: 30,
        endColumn: 0,
        executionContextId: 1 as Protocol.Runtime.ExecutionContextId,
        hash: '',
        buildId: '',
      },
                               target.sessionId);

      consoleView.markAsRoot();
      renderElementIntoDOM(consoleView, {width: 800, height: 600});

      for (const [index, text] of ['one', 'two', 'three'].entries()) {
        connection.dispatchEvent('Runtime.consoleAPICalled', {
          type: Protocol.Runtime.ConsoleAPICalledEventType.Log,
          args: [{type: Protocol.Runtime.RemoteObjectType.String, value: text}],
          executionContextId: 1 as Protocol.Runtime.ExecutionContextId,
          timestamp: index + 1,
          stackTrace: createStackTrace([`1::::${scriptUrl}::${15 + index}::12`]),
        },
                                 target.sessionId);
      }

      await consoleView.getScheduledRefreshPromiseForTest();
      await universe.debuggerWorkspaceBinding.pendingLiveLocationChangesPromise();
      await UI.Widget.Widget.allUpdatesComplete;
      await doubleRaf();

      const readRenderedMessages =
          (): string[] => [...consoleView.element.querySelectorAll('#console-messages .console-message-wrapper')].map(
              element => element.deepTextContent().replace(/\u200b/g, ''),
          );

      assert.lengthOf(consoleModel.messages(), 3);
      assert.strictEqual(consoleView.itemCount(), 3);
      assert.deepEqual(readRenderedMessages(), [
        'console-clear.js:16 one',
        'console-clear.js:17 two',
        'console-clear.js:18 three',
      ]);

      consoleView.clearConsole();
      await consoleView.getScheduledRefreshPromiseForTest();
      await UI.Widget.Widget.allUpdatesComplete;
      await doubleRaf();

      assert.lengthOf(consoleModel.messages(), 0);
      assert.strictEqual(consoleView.itemCount(), 0);
      assert.deepEqual(readRenderedMessages(), []);
      sinon.assert.calledOnce(logClearSpy);
      sinon.assert.calledOnce(discardEntriesSpy);
      sinon.assert.calledOnceWithExactly(releaseObjectGroupSpy, {objectGroup: 'live-expression'});
    });
  });

  async function renderConsoleMessages(
      buildMessages: (runtimeModel: SDK.RuntimeModel.RuntimeModel|null) => SDK.ConsoleModel.ConsoleMessage[],
      ): Promise<void> {
    universe.settings.resolve(Settings.ConsoleSettings.consoleGroupSimilarSettingDescriptor).set(false);
    const target = universe.createTarget();
    const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
    assert.exists(consoleModel);
    renderElementIntoDOM(consoleView);

    const messages = buildMessages(target.model(SDK.RuntimeModel.RuntimeModel));
    for (const message of messages) {
      message.timestamp = ++globalMessageTimestamp;
      consoleModel.addMessage(message);
    }

    await consoleView.getScheduledRefreshPromiseForTest();
    await UI.Widget.Widget.allUpdatesComplete;
    assert.strictEqual(consoleView.itemCount(), messages.length);
  }

  describe('copying truncated text from selections', () => {
    const LONG_URL = 'www.' +
        'z123456789'.repeat(15) + '.com';
    const TRUNCATED_LONG_URL = 'www.' +
        'z123456789'.repeat(7) + 'z\u2026' +
        'z123456789'.repeat(7) + '.com';
    const SHORT_URL = 'www.bar.com';
    const MIXED_URL = `${LONG_URL} ${SHORT_URL} ${LONG_URL}`;
    const SHORT_URL_WITH_HASHES = 'www.' +
        '0123456789'.repeat(2) + 'zfoobarz' +
        '0123456789'.repeat(2);
    const TRUNCATED_SHORT_URL_WITH_HASHES = 'www.0123456\u2026zfoobarz0123456\u2026';
    const URL_WITH_HASHES = 'www.' +
        '0123456789'.repeat(2) + 'z'.repeat(150) + '0123456789'.repeat(2);
    const TRUNCATED_URL_WITH_HASHES = 'www.0123456\u2026' +
        'z'.repeat(51) + '\u2026' +
        'z'.repeat(54) + '0123456\u2026';
    const HIGHLIGHTED_URL = 'www.' +
        'z'.repeat(200) + '.com';

    async function setupTruncatedUrlMessages(
        texts: string[] =
            [
              LONG_URL,
              SHORT_URL,
              LONG_URL,
              MIXED_URL,
              SHORT_URL_WITH_HASHES,
              URL_WITH_HASHES,
              HIGHLIGHTED_URL,
            ],
        ): Promise<void> {
      const sourceUrl = urlString`http://example.test/truncation.js`;
      await renderConsoleMessages(runtimeModel => texts.map((text, index) => {
        return new SDK.ConsoleModel.ConsoleMessage(
            runtimeModel,
            Protocol.Log.LogEntrySource.Javascript,
            Protocol.Log.LogEntryLevel.Info,
            text,
            {
              type: Protocol.Runtime.ConsoleAPICalledEventType.Log,
              url: sourceUrl,
              line: index,
              column: 0,
            },
        );
      }));
    }

    function messageTextContent(index: number): string {
      const item = consoleView.itemElement(index) as Console.ConsoleViewMessage.ConsoleViewMessage | null;
      assert.exists(item);
      const textEl = item.element().querySelector('.console-message-text');
      assert.exists(textEl);
      return textEl.deepTextContent();
    }

    function selectionContainerAndOffset(container: Node, targetOffset: number): {node: Node, offset: number} {
      const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
      let charCount = 0;
      let current = walker.nextNode();
      while (current) {
        const length = current.textContent?.length ?? 0;
        if (charCount + length >= targetOffset) {
          return {node: current, offset: targetOffset - charCount};
        }
        charCount += length;
        current = walker.nextNode();
      }
      throw new Error(`Offset ${targetOffset} exceeds container text length ${charCount}`);
    }

    function copySelectionBetweenMessages(
        fromMessageIndex: number,
        fromTextOffset: number,
        toMessageIndex: number,
        toTextOffset: number,
        ): string {
      const fromItem =
          consoleView.itemElement(fromMessageIndex) as Console.ConsoleViewMessage.ConsoleViewMessage | null;
      const toItem = consoleView.itemElement(toMessageIndex) as Console.ConsoleViewMessage.ConsoleViewMessage | null;
      assert.exists(fromItem);
      assert.exists(toItem);
      const fromElement = fromItem.element();
      const toElement = toItem.element();
      const fromAnchor = fromElement.querySelector('.console-message-anchor');
      const toAnchor = toElement.querySelector('.console-message-anchor');
      const startOffset = fromTextOffset + (fromAnchor ? fromAnchor.deepTextContent().length : 0);
      const endOffset = toTextOffset + (toAnchor ? toAnchor.deepTextContent().length : 0);

      const fromPoint = selectionContainerAndOffset(fromElement, startOffset);
      const toPoint = selectionContainerAndOffset(toElement, endOffset);
      const selection = window.getSelection();
      assert.exists(selection);
      selection.setBaseAndExtent(fromPoint.node, fromPoint.offset, toPoint.node, toPoint.offset);

      const messagesElement = consoleView.element.querySelector('#console-messages');
      assert.exists(messagesElement);
      const clipboardData = new DataTransfer();
      const copyEvent = new ClipboardEvent('copy', {bubbles: true, cancelable: true, clipboardData});
      messagesElement.dispatchEvent(copyEvent);
      assert.isTrue(copyEvent.defaultPrevented);
      return clipboardData.getData('text/plain');
    }

    afterEach(() => {
      window.getSelection()?.removeAllRanges();
    });

    it('copies single and cross-message truncated URLs', async () => {
      await setupTruncatedUrlMessages();

      const longUrlDomText = messageTextContent(0);
      assert.strictEqual(longUrlDomText, TRUNCATED_LONG_URL);
      assert.lengthOf(longUrlDomText, 150);

      // Single truncated URL boundaries around the middle ellipsis (offset 75..76).
      assert.strictEqual(
          copySelectionBetweenMessages(0, 0, 0, 75),
          'www.' +
              'z123456789'.repeat(7) + 'z',
      );
      assert.strictEqual(
          copySelectionBetweenMessages(0, 0, 0, 76),
          'www.' +
              'z123456789'.repeat(8),
      );
      assert.strictEqual(copySelectionBetweenMessages(0, 0, 0, 150), LONG_URL);
      assert.strictEqual(copySelectionBetweenMessages(0, 75, 0, 76), '123456789');
      assert.strictEqual(
          copySelectionBetweenMessages(0, 75, 0, 150),
          '123456789' +
              'z123456789'.repeat(7) + '.com',
      );
      assert.strictEqual(
          copySelectionBetweenMessages(0, 76, 0, 150),
          'z123456789'.repeat(7) + '.com',
      );

      // Across truncated URL message -> short URL message.
      assert.strictEqual(
          copySelectionBetweenMessages(0, 0, 1, 11),
          `${LONG_URL}\nexample.test/truncation.js:2 ${SHORT_URL}`,
      );
      assert.strictEqual(
          copySelectionBetweenMessages(0, 75, 1, 11),
          `${
          '123456789' +
              'z123456789'.repeat(7) + '.com'}\nexample.test/truncation.js:2 ${SHORT_URL}`,
      );
      assert.strictEqual(
          copySelectionBetweenMessages(0, 76, 1, 11),
          `${'z123456789'.repeat(7) + '.com'}\nexample.test/truncation.js:2 ${SHORT_URL}`,
      );

      // Across truncated URL -> short URL -> second truncated URL.
      assert.strictEqual(
          copySelectionBetweenMessages(0, 0, 2, 75),
          `${LONG_URL}\nexample.test/truncation.js:2 ${SHORT_URL}\nexample.test/truncation.js:3 ${
          'www.' +
              'z123456789'.repeat(7) + 'z'}`,
      );
      assert.strictEqual(
          copySelectionBetweenMessages(0, 0, 2, 76),
          `${LONG_URL}\nexample.test/truncation.js:2 ${SHORT_URL}\nexample.test/truncation.js:3 ${
          'www.' +
              'z123456789'.repeat(8)}`,
      );
      assert.strictEqual(
          copySelectionBetweenMessages(0, 0, 2, 150),
          `${LONG_URL}\nexample.test/truncation.js:2 ${SHORT_URL}\nexample.test/truncation.js:3 ${LONG_URL}`,
      );
    });

    it('copies selections within a message containing multiple truncated URLs', async () => {
      await setupTruncatedUrlMessages();

      const expectedByPair: Array<[number, number, string]> = [
        [
          0,
          75,
          'www.' +
              'z123456789'.repeat(7) + 'z',
        ],
        [
          0,
          76,
          'www.' +
              'z123456789'.repeat(8),
        ],
        [0, 163, `${LONG_URL} ${SHORT_URL} `],
        [
          0,
          238,
          `${LONG_URL} ${SHORT_URL} ${
          'www.' +
              'z123456789'.repeat(7) + 'z'}`,
        ],
        [
          0,
          239,
          `${LONG_URL} ${SHORT_URL} ${
          'www.' +
              'z123456789'.repeat(8)}`,
        ],
        [0, 313, MIXED_URL],
        [75, 76, '123456789'],
        [
          75,
          163,
          `${
          '123456789' +
              'z123456789'.repeat(7) + '.com'} ${SHORT_URL} `,
        ],
        [
          75,
          238,
          `${
          '123456789' +
              'z123456789'.repeat(7) + '.com'} ${SHORT_URL} ${
                                       'www.' +
              'z123456789'.repeat(7) + 'z'}`,
        ],
        [
          75,
          239,
          `${
          '123456789' +
              'z123456789'.repeat(7) + '.com'} ${SHORT_URL} ${
                                       'www.' +
              'z123456789'.repeat(8)}`,
        ],
        [
          75,
          313,
          `${
          '123456789' +
              'z123456789'.repeat(7) + '.com'} ${SHORT_URL} ${LONG_URL}`,
        ],
        [76, 163, `${'z123456789'.repeat(7) + '.com'} ${SHORT_URL} `],
        [
          76,
          238,
          `${'z123456789'.repeat(7) + '.com'} ${SHORT_URL} ${
                                      'www.' +
              'z123456789'.repeat(7) + 'z'}`,
        ],
        [
          76,
          239,
          `${'z123456789'.repeat(7) + '.com'} ${SHORT_URL} ${
                                      'www.' +
              'z123456789'.repeat(8)}`,
        ],
        [76, 313, `${'z123456789'.repeat(7) + '.com'} ${SHORT_URL} ${LONG_URL}`],
        [
          163,
          238,
          'www.' +
              'z123456789'.repeat(7) + 'z',
        ],
        [
          163,
          239,
          'www.' +
              'z123456789'.repeat(8),
        ],
        [163, 313, LONG_URL],
        [238, 239, '123456789'],
        [
          238,
          313,
          '123456789' +
              'z123456789'.repeat(7) + '.com',
        ],
        [239, 313, 'z123456789'.repeat(7) + '.com'],
      ];

      for (const [start, end, expected] of expectedByPair) {
        assert.strictEqual(
            copySelectionBetweenMessages(3, start, 3, end),
            expected,
            `Selection (3, ${start}, 3, ${end})`,
        );
      }
    });

    it('copies truncated URLs containing hashes from selections', async () => {
      await setupTruncatedUrlMessages();

      assert.strictEqual(messageTextContent(4), TRUNCATED_SHORT_URL_WITH_HASHES);
      assert.lengthOf(messageTextContent(4), 28);
      assert.strictEqual(messageTextContent(5), TRUNCATED_URL_WITH_HASHES);
      assert.lengthOf(messageTextContent(5), 126);

      // Short URL with two hashes (displayed length 28, midpoint 14).
      assert.strictEqual(copySelectionBetweenMessages(4, 0, 4, 14), 'www.01234567890123456789zf');
      assert.strictEqual(copySelectionBetweenMessages(4, 0, 4, 28), SHORT_URL_WITH_HASHES);
      assert.strictEqual(copySelectionBetweenMessages(4, 14, 4, 28), 'oobarz01234567890123456789');

      // Long URL with two hashes + middle ellipsis (displayed length 126, midpoint 63).
      assert.strictEqual(copySelectionBetweenMessages(5, 0, 5, 63),
                         'www.01234567890123456789' +
                             'z'.repeat(51));
      assert.strictEqual(copySelectionBetweenMessages(5, 0, 5, 64),
                         'www.01234567890123456789' +
                             'z'.repeat(96));
      assert.strictEqual(copySelectionBetweenMessages(5, 0, 5, 126), URL_WITH_HASHES);
      assert.strictEqual(copySelectionBetweenMessages(5, 63, 5, 64), 'z'.repeat(45));
      assert.strictEqual(copySelectionBetweenMessages(5, 63, 5, 126), 'z'.repeat(99) + '01234567890123456789');
      assert.strictEqual(copySelectionBetweenMessages(5, 64, 5, 126), 'z'.repeat(54) + '01234567890123456789');
    });

    it('copies truncated URLs with highlighted search matches', async () => {
      await setupTruncatedUrlMessages([HIGHLIGHTED_URL]);

      const item = consoleView.itemElement(0) as Console.ConsoleViewMessage.ConsoleViewMessage | null;
      assert.exists(item);

      const searchQueries = [
        {query: 'www.', expectedHighlightedCount: 1},
        {query: 'zzzzz', expectedHighlightedCount: 28},
        {query: '.com', expectedHighlightedCount: 1},
      ];

      for (const {query, expectedHighlightedCount} of searchQueries) {
        window.getSelection()?.removeAllRanges();
        consoleView.performSearch(new UI.SearchableView.SearchConfig(query, false, false, false), true);
        assert.strictEqual(item.searchCount(), expectedHighlightedCount, `Query "${query}" match count`);
        assert.strictEqual(
            item.element().querySelector('.highlighted-search-result')?.textContent,
            query,
            `Query "${query}" highlight node`,
        );

        assert.strictEqual(copySelectionBetweenMessages(0, 0, 0, 75),
                           'www.' +
                               'z'.repeat(71),
                           `Query "${query}" (0..75)`);
        assert.strictEqual(
            copySelectionBetweenMessages(0, 0, 0, 76),
            'www.' +
                'z'.repeat(130),
            `Query "${query}" (0..76)`,
        );
        assert.strictEqual(copySelectionBetweenMessages(0, 0, 0, 150), HIGHLIGHTED_URL, `Query "${query}" (0..150)`);
        assert.strictEqual(copySelectionBetweenMessages(0, 75, 0, 76), 'z'.repeat(59), `Query "${query}" (75..76)`);
        assert.strictEqual(
            copySelectionBetweenMessages(0, 75, 0, 150),
            'z'.repeat(129) + '.com',
            `Query "${query}" (75..150)`,
        );
        assert.strictEqual(
            copySelectionBetweenMessages(0, 76, 0, 150),
            'z'.repeat(70) + '.com',
            `Query "${query}" (76..150)`,
        );
      }
    });
  });

  describe('clicking messages', () => {
    async function renderConsoleAPIMessage(options: {
      text: string,
      type: SDK.ConsoleModel.MessageType,
      level: Protocol.Log.LogEntryLevel,
      parameters?: Array<string|SDK.RemoteObject.RemoteObject>,
      stackTrace?: Protocol.Runtime.StackTrace,
    }): Promise<{
      messageItem: Console.ConsoleViewMessage.ConsoleViewMessage,
      wrapper: HTMLElement,
    }> {
      await renderConsoleMessages(runtimeModel => {
        return [new SDK.ConsoleModel.ConsoleMessage(
            runtimeModel,
            Common.Console.FrontendMessageSource.ConsoleAPI,
            options.level,
            options.text,
            {
              type: options.type,
              parameters: options.parameters,
              stackTrace: options.stackTrace,
            },
            )];
      });
      if (options.stackTrace) {
        await universe.debuggerWorkspaceBinding.pendingLiveLocationChangesPromise();
        await UI.Widget.Widget.allUpdatesComplete;
      }

      const messageItem = consoleView.itemElement(0) as Console.ConsoleViewMessage.ConsoleViewMessage | null;
      assert.exists(messageItem);
      const wrapper = messageItem.element();
      assert.deepEqual({
        selection: readUnselectedState(wrapper),
        flavor: UI.Context.Context.instance().flavor(Console.ConsoleViewMessage.ConsoleViewMessage),
        activeElement: UI.DOMUtilities.deepActiveElement(document),
      },
                       {
                         selection: {hasSelectedClass: false, anySelectedElement: null},
                         flavor: null,
                         activeElement: document.body,
                       });
      return {messageItem, wrapper};
    }

    function readUnselectedState(wrapper: HTMLElement): {
      hasSelectedClass: boolean,
      anySelectedElement: Element|null,
    } {
      return {
        hasSelectedClass: wrapper.classList.contains('console-selected'),
        anySelectedElement: consoleView.element.querySelector('.console-selected'),
      };
    }

    function readSelectionState(wrapper: HTMLElement): {
      hasSelectedClass: boolean,
      anySelectedElement: Element|null,
      flavor: Console.ConsoleViewMessage.ConsoleViewMessage|null,
    } {
      return {
        ...readUnselectedState(wrapper),
        flavor: UI.Context.Context.instance().flavor(Console.ConsoleViewMessage.ConsoleViewMessage),
      };
    }

    async function clickAndFocus(element: HTMLElement): Promise<void> {
      element.focus();
      element.click();
      await consoleView.getScheduledRefreshPromiseForTest();
      await UI.Widget.Widget.allUpdatesComplete;
    }

    async function resetFocusAndSelection(wrapper: HTMLElement): Promise<void> {
      consoleView.focusPrompt();
      await consoleView.getScheduledRefreshPromiseForTest();
      await UI.Widget.Widget.allUpdatesComplete;
      assert.deepEqual({
        selection: readUnselectedState(wrapper),
        wrapperContainsActiveElement: wrapper.contains(UI.DOMUtilities.deepActiveElement(document)),
        promptHasFocus: consoleView.prompt.hasFocus(),
      },
                       {
                         selection: {hasSelectedClass: false, anySelectedElement: null},
                         wrapperContainsActiveElement: false,
                         promptHasFocus: true,
                       });
    }

    function getObjectControls(wrapper: HTMLElement): {
      section: ObjectUI.ObjectPropertiesSection.ObjectPropertiesSectionWidget,
      consoleObject: HTMLElement,
      rootTreeElement: UI.TreeOutline.TreeElement,
      rootItem: HTMLElement,
    } {
      const objectWidgetEl = wrapper.querySelector('.console-view-object-properties-section');
      assert.exists(objectWidgetEl);
      const section = UI.Widget.Widget.get(objectWidgetEl);
      assert.instanceOf(section, ObjectUI.ObjectPropertiesSection.ObjectPropertiesSectionWidget);
      assert.exists(section.objectTree);
      const tree = wrapper.querySelector('devtools-tree');
      assert.exists(tree);
      const rootTreeElement = tree.getInternalTreeOutlineForTest().firstChild();
      assert.exists(rootTreeElement);
      const rootItem = rootTreeElement.listItemElement;
      const consoleObject = rootItem.querySelector<HTMLElement>('.console-object');
      assert.exists(consoleObject);
      return {section, consoleObject, rootTreeElement, rootItem};
    }

    function readObjectState(wrapper: HTMLElement): {
      expanded: boolean,
      rootHasExpandedClass: boolean,
      rootAriaExpanded: string|null,
      hasPropertyX: boolean,
      propertyIncludes1: boolean,
    } {
      const {section, rootTreeElement, rootItem} = getObjectControls(wrapper);
      const propertyEl = rootTreeElement.childrenListElement.querySelector('[data-object-property-name-for-test="x"]');
      return {
        expanded: section.objectTree!.expanded,
        rootHasExpandedClass: rootItem.classList.contains('expanded'),
        rootAriaExpanded: rootItem.getAttribute('aria-expanded'),
        hasPropertyX: propertyEl !== null,
        propertyIncludes1: propertyEl !== null && Boolean(propertyEl.textContent?.includes('1')),
      };
    }

    const COLLAPSED_OBJECT_STATE = {
      expanded: false,
      rootHasExpandedClass: false,
      rootAriaExpanded: 'false',
      hasPropertyX: false,
      propertyIncludes1: false,
    };

    const EXPANDED_OBJECT_STATE = {
      expanded: true,
      rootHasExpandedClass: true,
      rootAriaExpanded: 'true',
      hasPropertyX: true,
      propertyIncludes1: true,
    };

    async function clickObject(wrapper: HTMLElement): Promise<HTMLElement> {
      const {section, consoleObject, rootItem} = getObjectControls(wrapper);
      const expandedChanged =
          section.objectTree!.once(ObjectUI.ObjectPropertiesSection.ObjectTreeNodeBase.Events.EXPANDED_CHANGED);
      consoleObject.dispatchEvent(
          new MouseEvent('mousedown', {bubbles: true, cancelable: true, composed: true, button: 0}));
      consoleObject.click();
      await expandedChanged;
      await consoleView.getScheduledRefreshPromiseForTest();
      await UI.Widget.Widget.allUpdatesComplete;
      return rootItem;
    }

    function readTraceState(wrapper: HTMLElement): {
      toggle: HTMLElement,
      state: {ariaExpanded: string|null, hiddenClass: boolean, iconName: string|null},
    } {
      const toggle = wrapper.querySelector<HTMLElement>('.console-message-stack-trace-wrapper > div');
      assert.exists(toggle);
      const body = wrapper.querySelector<HTMLElement>('.console-message-stack-trace-wrapper > [role="group"]');
      assert.exists(body);
      const icon = toggle.querySelector('devtools-icon.console-message-expand-icon');
      assert.exists(icon);
      return {
        toggle,
        state: {
          ariaExpanded: toggle.getAttribute('aria-expanded'),
          hiddenClass: body.classList.contains('hidden-stack-trace'),
          iconName: icon.getAttribute('name'),
        },
      };
    }

    function readGroupState(
        groupMessage: Console.ConsoleViewMessage.ConsoleGroupViewMessage,
        wrapper: HTMLElement,
        ): {collapsed: boolean, iconName: string|null} {
      const icon = wrapper.querySelector('devtools-icon.expand-group-icon');
      assert.exists(icon);
      return {
        collapsed: groupMessage.collapsed(),
        iconName: icon.getAttribute('name'),
      };
    }

    it('selects and focuses wrapper when clicking a plain log message', async () => {
      const {messageItem, wrapper} = await renderConsoleAPIMessage({
        text: '1',
        type: Protocol.Runtime.ConsoleAPICalledEventType.Log,
        level: Protocol.Log.LogEntryLevel.Info,
      });

      await clickAndFocus(wrapper);

      assert.deepEqual({
        isGroupMessage: messageItem instanceof Console.ConsoleViewMessage.ConsoleGroupViewMessage,
        objectSection: wrapper.querySelector('.console-view-object-properties-section'),
        stackTraceAriaExpanded: wrapper.querySelector('.console-message-stack-trace-wrapper > [aria-expanded]'),
        stackTraceTabIndex: wrapper.querySelector('.console-message-stack-trace-wrapper > [tabindex]'),
        selection: readSelectionState(wrapper),
        className: wrapper.className,
        messageText: wrapper.querySelector('.console-message-text')?.textContent?.trim(),
        activeElement: UI.DOMUtilities.deepActiveElement(document),
      },
                       {
                         isGroupMessage: false,
                         objectSection: null,
                         stackTraceAriaExpanded: null,
                         stackTraceTabIndex: null,
                         selection: {hasSelectedClass: true, anySelectedElement: wrapper, flavor: messageItem},
                         className: 'console-message-wrapper console-from-api console-info-level console-selected',
                         messageText: '1',
                         activeElement: wrapper,
                       });
    });

    it('selects, focuses message text, and collapses group when clicking an expanded group', async () => {
      const {messageItem, wrapper} = await renderConsoleAPIMessage({
        text: 'group1',
        type: Protocol.Runtime.ConsoleAPICalledEventType.StartGroup,
        level: Protocol.Log.LogEntryLevel.Info,
      });
      assert.instanceOf(messageItem, Console.ConsoleViewMessage.ConsoleGroupViewMessage);
      const groupMessage = messageItem as Console.ConsoleViewMessage.ConsoleGroupViewMessage;
      assert.deepEqual(readGroupState(groupMessage, wrapper), {collapsed: false, iconName: 'triangle-down'});

      const messageElement = wrapper.querySelector<HTMLElement>('.console-message');
      assert.exists(messageElement);
      await clickAndFocus(messageElement);

      assert.deepEqual({
        objectSection: wrapper.querySelector('.console-view-object-properties-section'),
        groupState: readGroupState(groupMessage, wrapper),
        selection: readSelectionState(wrapper),
        activeElement: UI.DOMUtilities.deepActiveElement(document),
      },
                       {
                         objectSection: null,
                         groupState: {collapsed: true, iconName: 'triangle-right'},
                         selection: {hasSelectedClass: true, anySelectedElement: wrapper, flavor: messageItem},
                         activeElement: messageElement,
                       });
    });

    it('selects, focuses toggle, and expands trace when clicking a warning stack trace', async () => {
      const {messageItem, wrapper} = await renderConsoleAPIMessage({
        text: 'warning1',
        type: Protocol.Runtime.ConsoleAPICalledEventType.Warning,
        level: Protocol.Log.LogEntryLevel.Warning,
        stackTrace: createStackTrace(['1::::https://example.com/a.js::1::0']),
      });
      const {toggle, state: initialTraceState} = readTraceState(wrapper);
      assert.deepEqual(initialTraceState, {ariaExpanded: 'false', hiddenClass: true, iconName: 'triangle-right'});

      await clickAndFocus(toggle);

      assert.deepEqual({
        objectSection: wrapper.querySelector('.console-view-object-properties-section'),
        traceState: readTraceState(wrapper).state,
        selection: readSelectionState(wrapper),
        activeElement: UI.DOMUtilities.deepActiveElement(document),
      },
                       {
                         objectSection: null,
                         traceState: {ariaExpanded: 'true', hiddenClass: false, iconName: 'triangle-down'},
                         selection: {hasSelectedClass: true, anySelectedElement: wrapper, flavor: messageItem},
                         activeElement: toggle,
                       });
    });

    it('selects, focuses tree item, and expands object when clicking an object preview', async () => {
      const {messageItem, wrapper} = await renderConsoleAPIMessage({
        text: '',
        type: Protocol.Runtime.ConsoleAPICalledEventType.Log,
        level: Protocol.Log.LogEntryLevel.Info,
        parameters: [SDK.RemoteObject.RemoteObject.fromLocalObject({x: 1})],
      });
      assert.deepEqual(readObjectState(wrapper), COLLAPSED_OBJECT_STATE);

      const rootItem = await clickObject(wrapper);

      assert.deepEqual({
        objectState: readObjectState(wrapper),
        rootItemSelected: rootItem.classList.contains('selected'),
        activeElement: UI.DOMUtilities.deepActiveElement(document),
        selection: readSelectionState(wrapper),
      },
                       {
                         objectState: EXPANDED_OBJECT_STATE,
                         rootItemSelected: true,
                         activeElement: rootItem,
                         selection: {hasSelectedClass: true, anySelectedElement: wrapper, flavor: messageItem},
                       });
    });

    it('toggles object and warning stack trace independently with prompt reset in between', async () => {
      const {messageItem, wrapper} = await renderConsoleAPIMessage({
        text: '',
        type: Protocol.Runtime.ConsoleAPICalledEventType.Warning,
        level: Protocol.Log.LogEntryLevel.Warning,
        parameters: ['warn', SDK.RemoteObject.RemoteObject.fromLocalObject({x: 1})],
        stackTrace: createStackTrace(['1::::https://example.com/a.js::1::0']),
      });
      const {toggle, state: initialTraceState} = readTraceState(wrapper);
      assert.deepEqual({objectState: readObjectState(wrapper), traceState: initialTraceState}, {
        objectState: COLLAPSED_OBJECT_STATE,
        traceState: {ariaExpanded: 'false', hiddenClass: true, iconName: 'triangle-right'},
      });

      const rootItem = await clickObject(wrapper);

      assert.deepEqual({
        objectState: readObjectState(wrapper),
        rootItemSelected: rootItem.classList.contains('selected'),
        activeElement: UI.DOMUtilities.deepActiveElement(document),
        traceState: readTraceState(wrapper).state,
        selection: readSelectionState(wrapper),
      },
                       {
                         objectState: EXPANDED_OBJECT_STATE,
                         rootItemSelected: true,
                         activeElement: rootItem,
                         traceState: {ariaExpanded: 'false', hiddenClass: true, iconName: 'triangle-right'},
                         selection: {hasSelectedClass: true, anySelectedElement: wrapper, flavor: messageItem},
                       });

      await resetFocusAndSelection(wrapper);

      await clickAndFocus(toggle);

      assert.deepEqual({
        objectState: readObjectState(wrapper),
        traceState: readTraceState(wrapper).state,
        selection: readSelectionState(wrapper),
        activeElement: UI.DOMUtilities.deepActiveElement(document),
      },
                       {
                         objectState: EXPANDED_OBJECT_STATE,
                         traceState: {ariaExpanded: 'true', hiddenClass: false, iconName: 'triangle-down'},
                         selection: {hasSelectedClass: true, anySelectedElement: wrapper, flavor: messageItem},
                         activeElement: toggle,
                       });
    });

    it('toggles object and expanded group independently with prompt reset in between', async () => {
      const {messageItem, wrapper} = await renderConsoleAPIMessage({
        text: '',
        type: Protocol.Runtime.ConsoleAPICalledEventType.StartGroup,
        level: Protocol.Log.LogEntryLevel.Info,
        parameters: ['group', SDK.RemoteObject.RemoteObject.fromLocalObject({x: 1})],
      });
      assert.instanceOf(messageItem, Console.ConsoleViewMessage.ConsoleGroupViewMessage);
      const groupMessage = messageItem as Console.ConsoleViewMessage.ConsoleGroupViewMessage;
      assert.deepEqual({objectState: readObjectState(wrapper), groupState: readGroupState(groupMessage, wrapper)}, {
        objectState: COLLAPSED_OBJECT_STATE,
        groupState: {collapsed: false, iconName: 'triangle-down'},
      });

      const rootItem = await clickObject(wrapper);

      assert.deepEqual({
        objectState: readObjectState(wrapper),
        rootItemSelected: rootItem.classList.contains('selected'),
        activeElement: UI.DOMUtilities.deepActiveElement(document),
        groupState: readGroupState(groupMessage, wrapper),
        selection: readSelectionState(wrapper),
      },
                       {
                         objectState: EXPANDED_OBJECT_STATE,
                         rootItemSelected: true,
                         activeElement: rootItem,
                         groupState: {collapsed: false, iconName: 'triangle-down'},
                         selection: {hasSelectedClass: true, anySelectedElement: wrapper, flavor: messageItem},
                       });

      await resetFocusAndSelection(wrapper);

      const messageElement = wrapper.querySelector<HTMLElement>('.console-message');
      assert.exists(messageElement);
      await clickAndFocus(messageElement);

      assert.deepEqual({
        objectState: readObjectState(wrapper),
        groupState: readGroupState(groupMessage, wrapper),
        selection: readSelectionState(wrapper),
        activeElement: UI.DOMUtilities.deepActiveElement(document),
      },
                       {
                         objectState: EXPANDED_OBJECT_STATE,
                         groupState: {collapsed: true, iconName: 'triangle-right'},
                         selection: {hasSelectedClass: true, anySelectedElement: wrapper, flavor: messageItem},
                         activeElement: messageElement,
                       });
    });
  });

  describe('screenshots', () => {
    async function populateConsoleMessages(): Promise<void> {
      const target = createTarget();
      SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
      const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(consoleModel);
      assert.exists(runtimeModel);

      Common.Settings.Settings.instance().createSetting('console-show-settings-toolbar', false).set(true);
      renderElementIntoDOM(consoleView, {includeCommonStyles: true, width: 800, height: 600});

      let timestamp = 1;
      const addTimedMessage = (
          text: string,
          type: SDK.ConsoleModel.MessageType,
          level: Protocol.Log.LogEntryLevel|null,
          parameters?: SDK.RemoteObject.RemoteObject[],
          ): void => {
        consoleModel.addMessage(new SDK.ConsoleModel.ConsoleMessage(
            runtimeModel,
            Protocol.Log.LogEntrySource.Javascript,
            level,
            text,
            {type, parameters, timestamp: timestamp++},
            ));
      };

      addTimedMessage('Hello console', Protocol.Runtime.ConsoleAPICalledEventType.Log, Protocol.Log.LogEntryLevel.Info);
      addTimedMessage('Repeated log', Protocol.Runtime.ConsoleAPICalledEventType.Log, Protocol.Log.LogEntryLevel.Info);
      addTimedMessage('Repeated log', Protocol.Runtime.ConsoleAPICalledEventType.Log, Protocol.Log.LogEntryLevel.Info);
      addTimedMessage('Warning message', Protocol.Runtime.ConsoleAPICalledEventType.Warning,
                      Protocol.Log.LogEntryLevel.Warning);
      addTimedMessage('Error message', Protocol.Runtime.ConsoleAPICalledEventType.Error,
                      Protocol.Log.LogEntryLevel.Error);
      addTimedMessage('Group title', Protocol.Runtime.ConsoleAPICalledEventType.StartGroup,
                      Protocol.Log.LogEntryLevel.Info);
      addTimedMessage('Grouped log', Protocol.Runtime.ConsoleAPICalledEventType.Log, Protocol.Log.LogEntryLevel.Info);
      addTimedMessage('', Protocol.Runtime.ConsoleAPICalledEventType.EndGroup, Protocol.Log.LogEntryLevel.Info);
      addTimedMessage('', Protocol.Runtime.ConsoleAPICalledEventType.Log, Protocol.Log.LogEntryLevel.Info, [
        SDK.RemoteObject.RemoteObject.fromLocalObject('\x1b[31mred\x1b[0m \x1b[32mgreen\x1b[0m \x1b[34mblue\x1b[0m'),
      ]);
      addTimedMessage('const answer = 42;', SDK.ConsoleModel.FrontendMessageType.Command, null);
      addTimedMessage('', SDK.ConsoleModel.FrontendMessageType.Result, Protocol.Log.LogEntryLevel.Info, [
        SDK.RemoteObject.RemoteObject.fromLocalObject(42),
      ]);

      await consoleView.getScheduledRefreshPromiseForTest();
      await UI.Widget.Widget.allUpdatesComplete;
      await doubleRaf();
      await UI.Widget.Widget.allUpdatesComplete;
      await doubleRaf();
      (document.activeElement as HTMLElement | null)?.blur();
    }

    it('renders toolbar, settings pane, log levels, groups, ANSI colors, and commands in light mode', async () => {
      await populateConsoleMessages();
      await assertScreenshot('console/console_view_messages_light.png');
    });

    it('renders toolbar, settings pane, log levels, groups, ANSI colors, and commands in dark mode', async () => {
      setColorScheme('dark');
      try {
        await populateConsoleMessages();
        await assertScreenshot('console/console_view_messages_dark.png');
      } finally {
        setColorScheme('light');
      }
    });
  });

  describe('revoked promise rejections in workers', () => {
    it('updates the message level, hides it under default filter, and shows it under verbose filter', async () => {
      const frameTarget = universe.createTarget({type: SDK.Target.Type.FRAME});
      universe.targetManager.setScopeTarget(frameTarget);

      const workerUrl = 'http://127.0.0.1:8000/devtools/console/resources/worker-with-defer-handled-promise.js';
      const workerTarget = universe.createTarget({
        name: workerUrl,
        parentTarget: frameTarget,
        type: SDK.Target.Type.Worker,
      });
      const workerConsoleModel = workerTarget.model(SDK.ConsoleModel.ConsoleModel);
      assert.exists(workerConsoleModel);
      const workerRuntimeModel = workerTarget.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(workerRuntimeModel);

      const levelFilterSetting = Console.ConsoleView.ConsoleViewFilter.levelFilterSetting();
      levelFilterSetting.set(Console.ConsoleFilter.ConsoleFilter.defaultLevelsFilterValue());
      renderElementIntoDOM(consoleView, {width: 800, height: 600});

      const message = new SDK.ConsoleModel.ConsoleMessage(workerRuntimeModel, Protocol.Log.LogEntrySource.Javascript,
                                                          Protocol.Log.LogEntryLevel.Error,
                                                          'Uncaught (in promise) Error: Handled error', {
                                                            type: Protocol.Runtime.ConsoleAPICalledEventType.Log,
                                                            url: urlString`${workerUrl}`,
                                                          });
      workerConsoleModel.addMessage(message);
      await consoleView.getScheduledRefreshPromiseForTest();
      await UI.Widget.Widget.allUpdatesComplete;

      const errorWrappers = consoleView.contentElement.querySelectorAll('.console-message-wrapper');
      assert.lengthOf(errorWrappers, 1);
      assert.isTrue(errorWrappers[0].classList.contains('console-error-level'));
      assert.isFalse(errorWrappers[0].classList.contains('console-verbose-level'));

      message.level = Protocol.Log.LogEntryLevel.Verbose;
      workerConsoleModel.dispatchEventToListeners(SDK.ConsoleModel.Events.MessageUpdated, message);
      await consoleView.getScheduledRefreshPromiseForTest();
      await UI.Widget.Widget.allUpdatesComplete;

      assert.lengthOf(consoleView.contentElement.querySelectorAll('.console-message-wrapper'), 0);

      levelFilterSetting.set(Console.ConsoleFilter.ConsoleFilter.allLevelsFilterValue());
      await consoleView.getScheduledRefreshPromiseForTest();
      await UI.Widget.Widget.allUpdatesComplete;

      const verboseWrappers = consoleView.contentElement.querySelectorAll('.console-message-wrapper');
      assert.lengthOf(verboseWrappers, 1);
      assert.isTrue(verboseWrappers[0].classList.contains('console-verbose-level'));
      assert.isFalse(verboseWrappers[0].classList.contains('console-error-level'));
    });
  });
});

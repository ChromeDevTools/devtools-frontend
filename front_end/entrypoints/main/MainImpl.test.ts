// Copyright 2022 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import * as Host from '../../core/host/host.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as Root from '../../core/root/root.js';
import * as SDK from '../../core/sdk/sdk.js';
import type * as Protocol from '../../generated/protocol.js';
import * as Logs from '../../models/logs/logs.js';
import * as PanelCommon from '../../panels/common/common.js';
import {getMenuForToolbarButton} from '../../testing/ContextMenuHelpers.js';
import {dispatchKeyDownEvent, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {createTarget} from '../../testing/EnvironmentHelpers.js';
import {expectCall} from '../../testing/ExpectStubCall.js';
import {resetGlobalUISingletons, setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {registerTestTeardown} from '../../testing/TestTeardown.js';
import {checkForPendingActivity} from '../../testing/TrackAsyncOperations.js';
import {getVeHash} from '../../testing/VisualLoggingHelpers.js';
import * as Components from '../../ui/legacy/components/utils/utils.js';
import * as UI from '../../ui/legacy/legacy.js';
import * as SettingsUI from '../../ui/settings/settings.js';
import * as VisualLogging from '../../ui/visual_logging/visual_logging.js';

import * as Main from './main.js';

describe('MainMenuItem', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  setupRuntimeHooks();
  beforeEach(async () => {
    sinon.stub(UI.ShortcutRegistry.ShortcutRegistry, 'instance').returns({
      keyAndModifiersForAction: () => {},
      shortcutTitleForAction: () => {},
      shortcutsForAction: () => [{title: () => 'Ctrl+Shift+D'}] as unknown as UI.KeyboardShortcut.KeyboardShortcut[],
    } as unknown as UI.ShortcutRegistry.ShortcutRegistry);
    const tabTaget = createTarget({type: SDK.Target.Type.TAB});
    createTarget({parentTarget: tabTaget, subtype: 'prerender'});
    createTarget({parentTarget: tabTaget});

    sinon.stub(UI.ActionRegistry.ActionRegistry.instance(), 'hasAction')
        .withArgs(sinon.match(/inspector-main.focus-debuggee|main.toggle-drawer|freestyler.main-menu/))
        .returns(true);
    sinon.stub(UI.ActionRegistry.ActionRegistry.instance(), 'getAction')
        .withArgs(sinon.match(/inspector-main.focus-debuggee|main.toggle-drawer|freestyler.main-menu/))
        .returns(sinon.createStubInstance(UI.ActionRegistration.Action));
  });

  it('includes focus debuggee item when undocked', async () => {
    UI.DockController.DockController.instance().setDockSide(UI.DockController.DockState.UNDOCKED);

    const item = new Main.MainImpl.MainMenuItem().item() as UI.Toolbar.ToolbarMenuButton;
    const menu = getMenuForToolbarButton(item);
    assert.exists(
        menu.defaultSection().items.find((item: UI.ContextMenu.Item) => item.buildDescriptor().label === 'Focus page'));
  });

  it('does not include focus debuggee item when docked', async () => {
    UI.DockController.DockController.instance().setDockSide(UI.DockController.DockState.BOTTOM);

    const item = new Main.MainImpl.MainMenuItem().item() as UI.Toolbar.ToolbarMenuButton;
    assert.exists(item);

    const contextMenuShow = sinon.stub(UI.ContextMenu.ContextMenu.prototype, 'show').resolves();
    item.clicked(new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
    }));

    sinon.assert.calledOnce(contextMenuShow);
    assert.notExists(contextMenuShow.thisValues[0].defaultSection().items.find(
        (item: UI.ContextMenu.Item) => item.buildDescriptor().label === 'Focus page'));
  });

  it('does not focus main menu button when undocking or re-docking', async () => {
    const dockController = UI.DockController.DockController.instance({forceNew: true, canDock: true});
    dockController.setDockSide(UI.DockController.DockState.UNDOCKED);

    const mainMenuItem = new Main.MainImpl.MainMenuItem();
    const item = mainMenuItem.item() as UI.Toolbar.ToolbarMenuButton;
    const focusSpy = sinon.spy(item.element, 'focus');

    const menu = getMenuForToolbarButton(item);
    const dockSideItem = menu.headerSection().items.find(
        (item: UI.ContextMenu.Item) => item.buildDescriptor().jslogContext === 'dock-side',
    );
    assert.exists(dockSideItem);

    // Trigger re-docking from UNDOCKED to LEFT.
    const customElement = dockSideItem.customElement as HTMLElement;
    const leftButton = customElement.querySelector('devtools-button[aria-label="Dock to left"]') as HTMLElement;
    assert.exists(leftButton);
    leftButton.click();

    // Verify focus is not scheduled on AFTER_DOCK_SIDE_CHANGED.
    sinon.assert.notCalled(focusSpy);
  });

  it('passes dock state and shortcut title to the view when docking is supported', () => {
    const dockController = UI.DockController.DockController.instance({forceNew: true, canDock: true});
    dockController.setDockSide(UI.DockController.DockState.RIGHT);

    const view = sinon.spy((_input: Main.MainImpl.ViewInput, _output: undefined, _target: HTMLElement) => {});
    const item = new Main.MainImpl.MainMenuItem(view).item();
    assert.instanceOf(item, UI.Toolbar.ToolbarMenuButton);

    getMenuForToolbarButton(item);

    sinon.assert.calledOnce(view);
    const [input, output, target] = view.firstCall.args;
    assert.strictEqual(input.dockSide, UI.DockController.DockState.RIGHT);
    assert.strictEqual(input.toggleDockSideShortcutTitle, 'Ctrl+Shift+D');
    assert.isUndefined(output);
    assert.instanceOf(target, HTMLDivElement);
  });

  it('omits dock side header item when docking is not supported', () => {
    UI.DockController.DockController.instance({forceNew: true, canDock: false});

    const view = sinon.spy((_input: Main.MainImpl.ViewInput, _output: undefined, _target: HTMLElement) => {});
    const item = new Main.MainImpl.MainMenuItem(view).item();
    assert.instanceOf(item, UI.Toolbar.ToolbarMenuButton);

    const menu = getMenuForToolbarButton(item);

    sinon.assert.notCalled(view);
    assert.isEmpty(menu.headerSection().items);
  });

  it('focuses main menu button after switching between docked sides', async () => {
    const dockController = UI.DockController.DockController.instance({forceNew: true, canDock: true});
    dockController.setDockSide(UI.DockController.DockState.BOTTOM);

    const view = sinon.spy((_input: Main.MainImpl.ViewInput, _output: undefined, _target: HTMLElement) => {});
    const item = new Main.MainImpl.MainMenuItem(view).item();
    assert.instanceOf(item, UI.Toolbar.ToolbarMenuButton);
    renderElementIntoDOM(item.element);
    const focusStub = sinon.stub(item.element, 'focus');
    const focused = new Promise<void>(resolve => focusStub.callsFake(() => resolve()));

    const menu = getMenuForToolbarButton(item);
    const discardSpy = sinon.spy(menu, 'discard');

    sinon.assert.calledOnce(view);
    view.firstCall.args[0].onSelectDockSide(UI.DockController.DockState.LEFT);

    assert.strictEqual(dockController.dockSide(), UI.DockController.DockState.LEFT);
    sinon.assert.calledOnce(discardSpy);
    await focused;
    sinon.assert.calledOnce(focusStub);
  });
});

describe('MainMenuItem view', () => {
  setupLocaleHooks();

  function renderView(
      overrides: Partial<Main.MainImpl.ViewInput> = {},
      parent?: HTMLElement,
      ): HTMLElement {
    const target = document.createElement('div');
    if (parent) {
      parent.appendChild(target);
      renderElementIntoDOM(parent);
    } else {
      renderElementIntoDOM(target);
    }
    Main.MainImpl.DEFAULT_VIEW({
      dockSide: UI.DockController.DockState.BOTTOM,
      toggleDockSideShortcutTitle: 'Ctrl+Shift+D',
      onSelectDockSide: () => {},
      ...overrides,
    },
                               undefined, target);
    return target;
  }

  it('renders dock buttons and active state', () => {
    const target = renderView();
    assert.isTrue(target.classList.contains('location-menu'));
    assert.strictEqual(
        target.getAttribute('aria-label'),
        'Dock side Use left and right arrow keys to navigate the options',
    );
    const buttons = Array.from(target.querySelectorAll('devtools-button'));
    assert.deepEqual(
        buttons.map(b => b.getAttribute('aria-label')),
        ['Undock into separate window', 'Dock to left', 'Dock to bottom', 'Dock to right'],
    );
    assert.deepEqual(buttons.map(b => b.toggled), [false, false, true, false]);
  });

  it('invokes onSelectDockSide when a dock button is clicked', () => {
    const onSelectDockSide = sinon.spy();
    const target = renderView({onSelectDockSide});
    target.querySelector<HTMLElement>('devtools-button[aria-label="Dock to right"]')?.click();
    sinon.assert.calledOnceWithExactly(onSelectDockSide, UI.DockController.DockState.RIGHT);
  });

  it('navigates dock buttons with ArrowLeft and ArrowRight', () => {
    const target = renderView();
    const buttons = Array.from(target.querySelectorAll('devtools-button'));
    dispatchKeyDownEvent(target, {key: 'ArrowRight'});
    assert.isTrue(buttons[0].hasFocus());
    dispatchKeyDownEvent(target, {key: 'ArrowRight'});
    assert.isTrue(buttons[1].hasFocus());
    dispatchKeyDownEvent(target, {key: 'ArrowLeft'});
    assert.isTrue(buttons[0].hasFocus());
  });

  it('forwards ArrowDown to soft context menu', () => {
    const softContextMenu = document.createElement('div');
    softContextMenu.classList.add('soft-context-menu');
    const target = renderView({}, softContextMenu);
    const menuKeyDownSpy = sinon.spy();
    softContextMenu.addEventListener('keydown', menuKeyDownSpy);
    dispatchKeyDownEvent(target, {key: 'ArrowDown'});
    sinon.assert.calledOnce(menuKeyDownSpy);
  });
});

describe('ConsoleProfileFinishedListener', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  setupRuntimeHooks();
  it('reveals profile finished data on console profile finished event', async () => {
    const revealStub = sinon.stub(Common.Revealer.RevealerRegistry.instance(), 'reveal').resolves();
    // Class created to register the listener since we need to verify reveal is called
    new Main.MainImpl.ConsoleProfileFinishedListener();
    const target = createTarget({type: SDK.Target.Type.FRAME});
    const cpuProfilerModel = target.model(SDK.CPUProfilerModel.CPUProfilerModel);
    assert.exists(cpuProfilerModel);

    cpuProfilerModel.consoleProfileFinished({
      id: 'profile1',
      location: {lineNumber: 0, columnNumber: 0, scriptId: '1' as Protocol.Runtime.ScriptId},
      profile: {nodes: [], startTime: 0, endTime: 1000},
      title: 'my-profile',
    });

    sinon.assert.calledOnce(revealStub);
    const [revealable] = revealStub.getCall(0).args;
    assert.instanceOf(revealable, SDK.CPUProfilerModel.ProfileFinishedData);
  });
});

let loadAppProviderForTest: (() => Promise<UI.AppProvider.AppProvider>)|null = null;

UI.AppProvider.registerAppProvider({
  condition: () => loadAppProviderForTest !== null,
  loadAppProvider: () => loadAppProviderForTest!(),
  order: -1,
});

function setupMainImplStubs(): void {
  registerTestTeardown(() => {
    Root.DevToolsContext.setGlobalInstance(null);
    resetGlobalUISingletons();
  });
  Root.Runtime.experiments.clearForTest();
  sinon.stub(Main.MainImpl.MainImpl.prototype, 'requestAndRegisterLocaleData').resolves();
  sinon.stub(UI.ContextMenu.ContextMenu, 'installHandler');
  sinon.stub(UI.ARIAUtils.LiveAnnouncer, 'initializeAnnouncerElements');
  // The link decorator can't be unregistered, so it would otherwise leak into subsequent tests.
  sinon.stub(Components.Linkifier.Linkifier, 'setLinkDecorator');
}

async function teardownMainImpl(): Promise<void> {
  loadAppProviderForTest = null;
  await checkForPendingActivity();
  VisualLogging.setVeDebugLoggingEnabled(false);
  await VisualLogging.stopLogging();
  for (const style of document.body.querySelectorAll(':scope > style')) {
    style.remove();
  }
  document.body.classList.remove('overlay-scrollbar-enabled');
  document.documentElement.classList.remove('platform-' + Host.Platform.platform());
  Main.MainImpl.MainImpl.instanceForTest?.disposeForTest();
  Main.MainImpl.MainImpl.instanceForTest = null;
  Reflect.deleteProperty(globalThis, 'universe');
  PanelCommon.ExtensionServer.ExtensionServer.removeInstance();
  Reflect.deleteProperty(self, 'Extensions');
}

describe('MainImpl clipboard forwarding', () => {
  setupLocaleHooks();
  setupRuntimeHooks();
  beforeEach(() => {
    setupMainImplStubs();
    loadAppProviderForTest = async () => ({
      createApp: () => ({presentUI: () => {}}),
    });
    sinon.stub(UI.InspectorView.InspectorView.prototype, 'createToolbars').resolves();
  });

  afterEach(teardownMainImpl);

  it('dispatches a composed clipboard event when a clipboard event is triggered on an active element inside shadow DOM',
     async () => {
       const main = new Main.MainImpl.MainImpl();
       await main.readyForTest();

       const container = document.createElement('div');
       const shadowRoot = container.attachShadow({mode: 'open'});
       const input = document.createElement('input');
       shadowRoot.appendChild(input);
       renderElementIntoDOM(container);

       input.focus();

       let receivedEvent: CustomEvent|null = null;
       container.addEventListener('clipboard-copy', (e: Event) => {
         receivedEvent = e as CustomEvent;
       });

       const copyEvent = new Event('copy', {bubbles: true});
       Object.defineProperty(copyEvent, 'target', {value: document.body});
       main.redispatchClipboardEventForTest(copyEvent);

       assert.exists(receivedEvent);
       assert.isTrue((receivedEvent as CustomEvent).composed);
       assert.isTrue((receivedEvent as CustomEvent).bubbles);
     });

  it('disposes the previous instance listeners when a new MainImpl is constructed', async () => {
    const first = new Main.MainImpl.MainImpl();
    await first.readyForTest();
    const disposeSpy = sinon.spy(first, 'disposeForTest');

    const container = document.createElement('div');
    const input = document.createElement('input');
    container.appendChild(input);
    renderElementIntoDOM(container);
    input.focus();

    let copyEventsCount = 0;
    container.addEventListener('clipboard-copy', () => {
      copyEventsCount++;
    });

    Root.Runtime.experiments.clearForTest();
    const second = new Main.MainImpl.MainImpl();
    await second.readyForTest();

    sinon.assert.calledOnce(disposeSpy);
    assert.strictEqual(Main.MainImpl.MainImpl.instanceForTest, second);

    // Disposing the second instance leaves no active document copy listeners from the first instance.
    second.disposeForTest();
    const copyEvent = new Event('copy', {bubbles: true});
    Object.defineProperty(copyEvent, 'target', {value: document.body});
    document.dispatchEvent(copyEvent);
    assert.strictEqual(copyEventsCount, 0);
  });
});

describe('MainImpl VE logging startup', () => {
  setupLocaleHooks();
  setupRuntimeHooks();
  beforeEach(setupMainImplStubs);

  afterEach(teardownMainImpl);

  it('starts VE logging only after app UI and toolbars are rendered', async () => {
    sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'getHostConfig')
        .callsFake(cb => cb({devToolsVeLogging: {enabled: true}}));
    const readyForTest = sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'readyForTest');
    const recordImpression = sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'recordImpression');

    const presentUI = sinon.spy((doc: Document) => {
      const panel = doc.createElement('div');
      panel.id = 'initial-panel';
      panel.setAttribute('jslog', 'Panel; context: elements');
      panel.style.width = '300px';
      panel.style.height = '300px';
      renderElementIntoDOM(panel, {allowMultipleChildren: true});
      VisualLogging.registerLoggable({}, `${VisualLogging.expand()}`, panel, new DOMRect(0, 0, 16, 16));
    });
    loadAppProviderForTest = async () => ({
      createApp: () => ({presentUI}),
    });

    const createToolbarsCalled = Promise.withResolvers<void>();
    const toolbarsResolvers = Promise.withResolvers<void>();
    sinon.stub(UI.InspectorView.InspectorView.prototype, 'createToolbars').callsFake(() => {
      const toolbar = document.createElement('div');
      toolbar.id = 'main-toolbar';
      toolbar.setAttribute('jslog', 'Toolbar; context: main');
      toolbar.style.width = '300px';
      toolbar.style.height = '30px';
      renderElementIntoDOM(toolbar, {allowMultipleChildren: true});
      createToolbarsCalled.resolve();
      return toolbarsResolvers.promise;
    });

    const main = new Main.MainImpl.MainImpl();

    await createToolbarsCalled.promise;
    sinon.assert.calledOnce(presentUI);
    sinon.assert.notCalled(recordImpression);
    sinon.assert.notCalled(readyForTest);

    toolbarsResolvers.resolve();
    await main.readyForTest();

    sinon.assert.calledOnce(readyForTest);
    sinon.assert.calledOnce(recordImpression);
    const impressions =
        recordImpression.firstCall.firstArg.impressions as Host.InspectorFrontendHostAPI.VisualElementImpression[];
    const contexts = impressions.map(i => i.context);
    assert.includeMembers(contexts, [await getVeHash('elements'), await getVeHash('main')]);
    assert.isTrue(impressions.some(i => i.width === 16 && i.height === 16));

    // Changes after startup are still logged.
    recordImpression.resetHistory();
    const panelContent = document.createElement('div');
    panelContent.id = 'panel-content';
    panelContent.setAttribute('jslog', 'TreeItem; context: 42');
    panelContent.style.width = '100px';
    panelContent.style.height = '100px';
    renderElementIntoDOM(panelContent, {allowMultipleChildren: true});
    const [impressionEvent] = await expectCall(recordImpression);
    assert.lengthOf(impressionEvent.impressions, 1);
    assert.deepInclude(impressionEvent.impressions[0], {type: 1, context: 42, width: 100, height: 100});
  });

  it('enables VE debug logging early in test mode before app UI loads', async () => {
    sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'getHostConfig')
        .callsFake(cb => cb({devToolsVeLogging: {enabled: true, testing: true}}));
    const recordImpression = sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'recordImpression');

    const loadAppProviderCalled = Promise.withResolvers<void>();
    const appProviderResolvers = Promise.withResolvers<UI.AppProvider.AppProvider>();
    let debugFormatDuringAppLoad: string|null = null;
    loadAppProviderForTest = () => {
      debugFormatDuringAppLoad = localStorage.getItem('veDebugLoggingEnabled');
      loadAppProviderCalled.resolve();
      return appProviderResolvers.promise;
    };
    sinon.stub(UI.InspectorView.InspectorView.prototype, 'createToolbars').resolves();

    const main = new Main.MainImpl.MainImpl();

    await loadAppProviderCalled.promise;
    assert.strictEqual(debugFormatDuringAppLoad, VisualLogging.DebugLoggingFormat.TEST);
    sinon.assert.notCalled(recordImpression);

    appProviderResolvers.resolve({
      createApp: () => ({
        presentUI: () => {
          const panel = document.createElement('div');
          panel.setAttribute('jslog', 'Panel; context: console');
          panel.style.width = '300px';
          panel.style.height = '300px';
          renderElementIntoDOM(panel, {allowMultipleChildren: true});
        },
      }),
    });
    await main.readyForTest();

    sinon.assert.calledOnce(recordImpression);
  });

  it('resolves readyForTest cleanly when VE logging is disabled', async () => {
    sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'getHostConfig')
        .callsFake(cb => cb({devToolsVeLogging: {enabled: false}}));
    const recordImpression = sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'recordImpression');

    loadAppProviderForTest = async () => ({
      createApp: () => ({
        presentUI: () => {
          const panel = document.createElement('div');
          panel.setAttribute('jslog', 'Panel; context: elements');
          panel.style.width = '300px';
          panel.style.height = '300px';
          renderElementIntoDOM(panel, {allowMultipleChildren: true});
        },
      }),
    });
    sinon.stub(UI.InspectorView.InspectorView.prototype, 'createToolbars').resolves();

    const main = new Main.MainImpl.MainImpl();
    await main.readyForTest();

    sinon.assert.notCalled(recordImpression);
  });
});

describe('ClearConsoleAndNetworkActionDelegate', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();

  it('clears both Console messages and Network log and announces completion', () => {
    const requestClearMessagesSpy = sinon.spy(SDK.ConsoleModel.ConsoleModel, 'requestClearMessages');
    const resetNetworkLogSpy = sinon.spy(Logs.NetworkLog.NetworkLog.instance(), 'reset');
    const alertSpy = sinon.spy(UI.ARIAUtils.LiveAnnouncer, 'alert');

    const delegate = new Main.MainImpl.ClearConsoleAndNetworkActionDelegate();
    assert.isTrue(delegate.handleAction(UI.Context.Context.instance(), 'main.clear-console-and-network'));

    sinon.assert.calledOnceWithExactly(requestClearMessagesSpy, SDK.TargetManager.TargetManager.instance());
    sinon.assert.calledOnceWithExactly(resetNetworkLogSpy, true);
    sinon.assert.calledOnceWithExactly(alertSpy, 'Console and Network cleared');
  });

  it('returns false for unrelated action IDs', () => {
    const requestClearMessagesSpy = sinon.spy(SDK.ConsoleModel.ConsoleModel, 'requestClearMessages');
    const resetNetworkLogSpy = sinon.spy(Logs.NetworkLog.NetworkLog.instance(), 'reset');

    const delegate = new Main.MainImpl.ClearConsoleAndNetworkActionDelegate();
    assert.isFalse(delegate.handleAction(UI.Context.Context.instance(), 'main.debug-reload'));

    sinon.assert.notCalled(requestClearMessagesSpy);
    sinon.assert.notCalled(resetNetworkLogSpy);
  });
});

describe('MainImpl.requestAndRegisterLocaleData', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();

  beforeEach(() => {
    i18n.i18n.resetLocaleDataForTest();
    registerTestTeardown(() => i18n.i18n.resetLocaleDataForTest());
  });

  it('fetches only the requested non-en-US locale when it succeeds', async () => {
    Common.Settings.Settings.instance().resolve(SettingsUI.MainSettings.languageSettingDescriptor).set('de');
    const fetchStub = sinon.stub(window, 'fetch').resolves(new Response('{}'));

    await Main.MainImpl.MainImpl.prototype.requestAndRegisterLocaleData();

    sinon.assert.calledOnce(fetchStub);
    assert.include(String(fetchStub.firstCall.args[0]), '/de.json');
    assert.strictEqual(i18n.DevToolsLocale.DevToolsLocale.instance().locale, 'de');
  });

  it('falls back to en-US and fetches en-US when a non-en-US locale fails', async () => {
    Common.Settings.Settings.instance().resolve(SettingsUI.MainSettings.languageSettingDescriptor).set('de');
    sinon.stub(console, 'warn');
    const fetchStub = sinon.stub(window, 'fetch');
    fetchStub.onFirstCall().rejects(new Error('network error'));
    fetchStub.onSecondCall().resolves(new Response('{}'));

    await Main.MainImpl.MainImpl.prototype.requestAndRegisterLocaleData();

    sinon.assert.calledTwice(fetchStub);
    assert.include(String(fetchStub.firstCall.args[0]), '/de.json');
    assert.include(String(fetchStub.secondCall.args[0]), '/en-US.json');
    assert.strictEqual(i18n.DevToolsLocale.DevToolsLocale.instance().locale, 'en-US');
  });

  it('does not retry en-US when fetching en-US itself fails', async () => {
    Common.Settings.Settings.instance().resolve(SettingsUI.MainSettings.languageSettingDescriptor).set('en-US');
    sinon.stub(console, 'warn');
    const fetchStub = sinon.stub(window, 'fetch').rejects(new Error('network error'));

    await Main.MainImpl.MainImpl.prototype.requestAndRegisterLocaleData();

    sinon.assert.calledOnce(fetchStub);
    assert.include(String(fetchStub.firstCall.args[0]), '/en-US.json');
    assert.strictEqual(i18n.DevToolsLocale.DevToolsLocale.instance().locale, 'en-US');
  });
});

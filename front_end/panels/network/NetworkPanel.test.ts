// Copyright 2023 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as Protocol from '../../generated/protocol.js';
import * as Logs from '../../models/logs/logs.js';
import * as NetworkTimeCalculator from '../../models/network_time_calculator/network_time_calculator.js';
import * as Trace from '../../models/trace/trace.js';
import * as Tracing from '../../services/tracing/tracing.js';
import {
  assertScreenshot,
  dispatchClickEvent,
  doubleRaf,
  renderElementIntoDOM,
  setColorScheme,
} from '../../testing/DOMHelpers.js';
import {
  createTarget,
  updateHostConfig,
} from '../../testing/EnvironmentHelpers.js';
import {spyCall} from '../../testing/ExpectStubCall.js';
import {registerActions, setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {MockCDPConnection} from '../../testing/MockCDPConnection.js';
import {createNetworkPanelForMockConnection, registerNetworkPanelActions} from '../../testing/NetworkHelpers.js';
import {createNetworkRequest} from '../../testing/NetworkRequestHelpers.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {createViewFunctionStub} from '../../testing/ViewFunctionHelpers.js';
import * as PerfUI from '../../ui/legacy/components/perf_ui/perf_ui.js';
import * as UI from '../../ui/legacy/legacy.js';
import * as ThemeSupport from '../../ui/legacy/theme_support/theme_support.js';
import * as Settings from '../../ui/settings/settings.js';
import * as PanelUtils from '../utils/utils.js';

import * as NetworkForward from './forward/forward.js';
import * as Network from './network.js';

function makeScreenshot(ts: number): Trace.Types.Events.Screenshot {
  return {
    cat: 'disabled-by-default-devtools.screenshot',
    name: Trace.Types.Events.Name.SCREENSHOT,
    ph: Trace.Types.Events.Phase.INSTANT,
    pid: Trace.Types.Events.ProcessID(1),
    tid: Trace.Types.Events.ThreadID(1),
    ts: Trace.Types.Timing.Micro(ts),
    s: Trace.Types.Events.Scope.GLOBAL,
    args: {
      snapshot: `frame-${ts}`,
      source_id: 1,
      frame_sequence: ts,
      expected_display_time: ts,
    },
  };
}

async function recordFilmStrip(
    recorder: Network.NetworkPanel.FilmStripRecorder,
    tracingManager: Tracing.TracingManager.TracingManager,
    events: Trace.Types.Events.Screenshot[],
    ): Promise<Trace.Extras.FilmStrip.Data> {
  recorder.startRecording();
  tracingManager.eventsCollected(events);
  const filmStripPromise = new Promise<Trace.Extras.FilmStrip.Data>(resolve => {
    recorder.stopRecording(resolve);
  });
  tracingManager.tracingComplete();
  return await filmStripPromise;
}

function screenshotTimestamps(filmStrip: Trace.Extras.FilmStrip.Data): number[] {
  return filmStrip.frames.map(frame => frame.screenshotEvent.ts);
}

describe('NetworkPanel', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  setupRuntimeHooks();
  let target: SDK.Target.Target;

  beforeEach(() => {
    registerNetworkPanelActions();
    const connection = new MockCDPConnection();
    connection.setSuccessHandler('Tracing.start', () => ({}));
    connection.setSuccessHandler('Tracing.end', () => ({}));
    target = createTarget({connection});
  });

  afterEach(async () => {
    for (const activeTarget of SDK.TargetManager.TargetManager.instance().targets()) {
      activeTarget.dispose('afterEach');
    }
    await UI.Widget.Widget.allUpdatesComplete;
  });

  describe('integration', () => {
    let networkPanel: Network.NetworkPanel.NetworkPanel;

    beforeEach(async () => {
      networkPanel = await createNetworkPanelForMockConnection();
    });

    afterEach(() => {
      networkPanel.detach();
    });

    const tracingTests = (inScope: boolean) => () => {
      it('starts recording on page reload', async () => {
        SDK.TargetManager.TargetManager.instance().setScopeTarget(inScope ? target : null);
        Common.Settings.Settings.instance().createSetting('network-record-film-strip-setting', false).set(true);
        const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
        assert.exists(resourceTreeModel);
        const tracingManager = target.model(Tracing.TracingManager.TracingManager);
        assert.exists(tracingManager);
        const tracingStart = sinon.spy(tracingManager, 'start');
        resourceTreeModel.dispatchEventToListeners(SDK.ResourceTreeModel.Events.WillReloadPage);
        assert.strictEqual(tracingStart.called, inScope);
      });

      it('stops recording on page load', async () => {
        SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
        Common.Settings.Settings.instance().createSetting('network-record-film-strip-setting', false).set(true);
        const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
        assert.exists(resourceTreeModel);
        const tracingManager = target.model(Tracing.TracingManager.TracingManager);
        assert.exists(tracingManager);
        resourceTreeModel.dispatchEventToListeners(SDK.ResourceTreeModel.Events.WillReloadPage);
        SDK.TargetManager.TargetManager.instance().setScopeTarget(inScope ? target : null);

        const tracingStop = sinon.spy(tracingManager, 'stop');
        const clock = sinon.useFakeTimers({toFake: ['setTimeout', 'clearTimeout']});
        resourceTreeModel.dispatchEventToListeners(SDK.ResourceTreeModel.Events.Load,
                                                   {resourceTreeModel, loadTime: 42});
        // Recording stops after `displayScreenshotDelay`, which is 0 in tests.
        await clock.tickAsync(0);
        assert.strictEqual(tracingStop.called, inScope);
      });
    };

    describe('in scope', tracingTests(true));
    describe('out of scpe', tracingTests(false));

    it('disposes the fallback network log view after the first render', async () => {
      const panel = Network.NetworkPanel.NetworkPanel.instance({forceNew: true, displayScreenshotDelay: 0});
      const fallback = panel.networkLogView;
      const dispose = sinon.spy(fallback, 'dispose');
      renderElementIntoDOM(panel, {allowMultipleChildren: true});
      await panel.updateComplete;
      sinon.assert.calledOnce(dispose);
      assert.notStrictEqual(panel.networkLogView, fallback);
      panel.detach();
    });

    it('returns overviewPane when overview is shown and null when hidden', async () => {
      const showOverviewSetting = Common.Settings.Settings.instance().createSetting('network-log-show-overview', true);
      showOverviewSetting.set(true);
      await networkPanel.updateComplete;
      assert.instanceOf(networkPanel.overviewPane, PerfUI.TimelineOverviewPane.TimelineOverviewPane);

      showOverviewSetting.set(false);
      await networkPanel.updateComplete;
      assert.isNull(networkPanel.overviewPane);
    });

    it('filters network log when a film strip frame is selected', async () => {
      Common.Settings.Settings.instance().createSetting('network-record-film-strip-setting', false).set(true);
      await networkPanel.updateComplete;
      const filmStripElement = networkPanel.element.querySelector('.network-film-strip');
      assert.instanceOf(filmStripElement, HTMLElement);
      const filmStripView = UI.Widget.Widget.get(filmStripElement) as PerfUI.FilmStripView.FilmStripView;
      assert.exists(filmStripView);

      const request = createNetworkRequest({
        requestId: '1',
        url: 'https://example.com',
      });
      request.setIssueTime(0, 0);
      request.endTime = 10;
      Logs.NetworkLog.NetworkLog.instance().dispatchEventToListeners(Logs.NetworkLog.Events.RequestUpdated, {request});

      const setWindowSpy = sinon.spy(networkPanel.networkLogView, 'setWindow');
      filmStripView.dispatchEventToListeners(PerfUI.FilmStripView.Events.FRAME_SELECTED, 5000);

      sinon.assert.calledOnce(setWindowSpy);
      sinon.assert.calledWith(setWindowSpy, 0, 5);
    });

    it('clears network log on button click', async () => {
      const networkLogResetSpy = sinon.spy(Logs.NetworkLog.NetworkLog.instance(), 'reset');
      const button = networkPanel.element.querySelector('[aria-label="Clear network log"]');
      assert.instanceOf(button, HTMLElement);
      button.click();
      await doubleRaf();
      sinon.assert.called(networkLogResetSpy);
    });

    it('toggles overview pane visibility independently of film strip view', async () => {
      const showOverviewSetting = Common.Settings.Settings.instance().createSetting('network-log-show-overview', true);
      const showFilmstripSetting =
          Common.Settings.Settings.instance().createSetting('network-record-film-strip-setting', false);

      const isOverviewShowing = (): boolean => {
        const overviewElement = networkPanel.element.querySelector('#network-overview-pane');
        const widget = overviewElement ? UI.Widget.Widget.get(overviewElement) : undefined;
        return widget instanceof PerfUI.TimelineOverviewPane.TimelineOverviewPane && widget.isShowing();
      };

      const isFilmstripShowing = (): boolean => {
        const filmStripElement = networkPanel.element.querySelector('.network-film-strip');
        const widget = filmStripElement ? UI.Widget.Widget.get(filmStripElement) : undefined;
        return widget instanceof PerfUI.FilmStripView.FilmStripView && widget.isShowing();
      };

      showOverviewSetting.set(false);
      showFilmstripSetting.set(false);
      await UI.Widget.Widget.allUpdatesComplete;
      assert.isFalse(isOverviewShowing());
      assert.isFalse(isFilmstripShowing());

      showOverviewSetting.set(true);
      showFilmstripSetting.set(false);
      await UI.Widget.Widget.allUpdatesComplete;
      assert.isTrue(isOverviewShowing());
      assert.isFalse(isFilmstripShowing());

      showOverviewSetting.set(false);
      showFilmstripSetting.set(true);
      await UI.Widget.Widget.allUpdatesComplete;
      assert.isFalse(isOverviewShowing());
      assert.isTrue(isFilmstripShowing());

      showOverviewSetting.set(true);
      showFilmstripSetting.set(true);
      await UI.Widget.Widget.allUpdatesComplete;
      assert.isTrue(isOverviewShowing());
      assert.isTrue(isFilmstripShowing());
    });

    it('reveals the network throttling select', async () => {
      const showViewStub = sinon.stub(UI.ViewManager.ViewManager.instance(), 'showView').resolves();
      const highlightStub = sinon.stub(PanelUtils.PanelUtils, 'highlightElement');
      const throttlingSelect =
          networkPanel.element.querySelector<HTMLSelectElement>('select.network-throttling-select');
      assert.isOk(throttlingSelect);

      const revealer = new Network.NetworkPanel.NetworkThrottlingRevealer();
      await revealer.reveal();

      sinon.assert.calledOnceWithExactly(showViewStub, 'network');
      assert.strictEqual(document.activeElement, throttlingSelect);
      sinon.assert.calledOnceWithExactly(highlightStub, throttlingSelect);
    });
    it('keeps filter bar styles and all filter controls inside .filter-bar', async () => {
      await UI.Widget.Widget.allUpdatesComplete;
      const filterBar = networkPanel.element.querySelector<HTMLElement>('.filter-bar');
      assert.isNotNull(filterBar);
      assert.isNotNull(filterBar.querySelector('style'));
      assert.isNotNull(filterBar.querySelector('.text-filter'));
      assert.isNotNull(filterBar.querySelector('.filter-checkbox-filter'));
      assert.isNotNull(filterBar.querySelector('.dropdown-filterbar'));
      assert.isNotNull(filterBar.querySelector('.filter-bitset-filter'));
      assert.strictEqual(getComputedStyle(filterBar).flexWrap, 'wrap');
    });

    it('suppresses Escape drawer toggle when hide-request-details is triggered by Escape', () => {
      const inspectorView = UI.InspectorView.InspectorView.instance({forceNew: true});
      try {
        const suppressSpy = sinon.spy(inspectorView, 'suppressEscapeDrawerToggle');
        const request = createNetworkRequest({requestId: '1', url: 'https://example.com'});
        networkPanel.onRequestSelected({data: request});
        networkPanel.showRequestPanel();
        assert.isTrue(networkPanel.isRequestPanelShown());

        UI.Context.Context.instance().setFlavor(Network.NetworkPanel.NetworkPanel, networkPanel);
        const delegate = new Network.NetworkPanel.ActionDelegate();
        const escapeEvent = new KeyboardEvent('keydown', {key: 'Escape'});
        assert.isTrue(delegate.handleAction(UI.Context.Context.instance(), 'network.hide-request-details',
                                            {keyboardEvent: escapeEvent}));
        assert.isFalse(networkPanel.isRequestPanelShown());
        sinon.assert.calledOnce(suppressSpy);
      } finally {
        UI.Context.Context.instance().setFlavor(Network.NetworkPanel.NetworkPanel, null);
        UI.InspectorView.InspectorView.removeInstance();
      }
    });

    it('does not suppress Escape drawer toggle when hide-request-details is triggered without Escape', () => {
      const inspectorView = UI.InspectorView.InspectorView.instance({forceNew: true});
      try {
        const suppressSpy = sinon.spy(inspectorView, 'suppressEscapeDrawerToggle');
        const request = createNetworkRequest({requestId: '1', url: 'https://example.com'});
        networkPanel.onRequestSelected({data: request});
        networkPanel.showRequestPanel();
        assert.isTrue(networkPanel.isRequestPanelShown());

        UI.Context.Context.instance().setFlavor(Network.NetworkPanel.NetworkPanel, networkPanel);
        const delegate = new Network.NetworkPanel.ActionDelegate();
        assert.isTrue(delegate.handleAction(UI.Context.Context.instance(), 'network.hide-request-details'));
        assert.isFalse(networkPanel.isRequestPanelShown());
        sinon.assert.notCalled(suppressSpy);
      } finally {
        UI.Context.Context.instance().setFlavor(Network.NetworkPanel.NetworkPanel, null);
        UI.InspectorView.InspectorView.removeInstance();
      }
    });
  });

  describe('view', () => {
    function createViewInput(overrides: Partial<Network.NetworkPanel.ViewInput> = {}): Network.NetworkPanel.ViewInput {
      const setting = Common.Settings.Settings.instance().createSetting('network-view-test', true);
      const noop = (): void => {};
      return {
        recording: true,
        isSidebarOpen: false,
        showSettingsPane: false,
        showOverview: false,
        overviewControls: [],
        overviewBounds: null,
        showFilmStrip: false,
        filmStripModel: null,
        filmStripStatusText: '',
        showRequestPanel: false,
        requestDetailsConfig: null,
        largeRows: false,
        showOptionsToGenerateHarWithSensitiveData: true,
        preserveLogSetting: setting,
        disableCacheSetting: setting,
        showSettingsPaneSetting: setting,
        largeRowsSetting: setting,
        groupByFrameSetting: setting,
        showOverviewSetting: setting,
        recordFilmStripSetting: setting,
        createProgressIndicator: () => new Common.Progress.Progress(),
        onSidebarSplitChange: noop,
        onFilterChanged: noop,
        onOverviewWindowChanged: noop,
        onFilmFrameSelected: noop,
        onFilmFrameEnter: noop,
        onFilmFrameExit: noop,
        onRequestSelected: noop,
        onRequestActivated: noop,
        onSearchToggleClick: noop,
        onOpenNetworkConditions: noop,
        onImportHarClick: noop,
        onLoadFromFile: noop,
        onExportHarSanitized: noop,
        onPopulateExportHarMenu: noop,
        progress: null,
        ...overrides,
      };
    }

    it('renders main and right toolbars', () => {
      const target = document.createElement('div');
      const output: Network.NetworkPanel.ViewOutput = {};
      Network.NetworkPanel.DEFAULT_VIEW(createViewInput(), output, target);
      const toolbars = target.querySelectorAll('.network-toolbar-container > devtools-toolbar');
      assert.lengthOf(toolbars, 2);
      assert.isNotNull(target.querySelector('devtools-menu-button'));
      assert.isNull(toolbars[1].querySelector('.toolbar-divider'));
      assert.isFunction(output.focusSearchToggle);
      assert.isFunction(output.focusAndHighlightThrottling);
      assert.isFunction(output.createSidebarTabbedLocation);
    });

    it('marks default autofocus chain across split view, main pane, and filter bar', () => {
      const target = document.createElement('div');
      const output: Network.NetworkPanel.ViewOutput = {};
      Network.NetworkPanel.DEFAULT_VIEW(createViewInput(), output, target);
      assert.isTrue(target.querySelector('devtools-split-view')?.hasAttribute('autofocus'));
      assert.isTrue(target.querySelector('devtools-split-view > [slot="main"]')?.hasAttribute('autofocus'));
      assert.isTrue(target.querySelector('.filter-bar')?.hasAttribute('autofocus'));
    });

    it('renders settings pane and file selector when showSettingsPane is true', () => {
      const target = document.createElement('div');
      const output: Network.NetworkPanel.ViewOutput = {};
      Network.NetworkPanel.DEFAULT_VIEW(createViewInput({showSettingsPane: true}), output, target);
      const settingsPane = target.querySelector<HTMLElement>('.network-settings-pane');
      assert.isNotNull(settingsPane);
      assert.isFalse(settingsPane.hidden);
      assert.lengthOf(settingsPane.querySelectorAll('devtools-checkbox'), 4);
      assert.isFunction(output.openFileSelector);
    });

    it('renders export progress indicator and invokes onCancel on canceled event', () => {
      // The view contains shadow DOM widgets that the test DOM cleanup can't detach, so keep the target detached.
      const target = document.createElement('div');
      const onCancel = sinon.spy();
      const output: Network.NetworkPanel.ViewOutput = {};
      Network.NetworkPanel.DEFAULT_VIEW(
          createViewInput({progress: {title: 'Exporting', worked: 3, totalWork: 10, onCancel}}),
          output,
          target,
      );
      const toolbars = target.querySelectorAll('.network-toolbar-container > devtools-toolbar');
      assert.isNotNull(toolbars[1].querySelector('.toolbar-divider'));
      const indicator = target.querySelector('devtools-progress');
      assert.isNotNull(indicator);
      indicator.dispatchEvent(new Event('canceled'));
      sinon.assert.calledOnce(onCancel);
    });

    it('closes the network sidebar via onSidebarSplitChange with fromEscape on Escape', () => {
      const onSidebarSplitChange = sinon.spy();
      const target = document.createElement('div');
      const output: Network.NetworkPanel.ViewOutput = {};
      Network.NetworkPanel.DEFAULT_VIEW(createViewInput({isSidebarOpen: true, onSidebarSplitChange}), output, target);

      const sidebarPane = target.querySelector<HTMLElement>('devtools-tabbed-pane[slot="sidebar"]');
      assert.exists(sidebarPane);
      const event = new KeyboardEvent('keydown', {key: 'Escape', bubbles: true, cancelable: true});
      sidebarPane.dispatchEvent(event);

      sinon.assert.calledOnceWithExactly(onSidebarSplitChange, false, true);
      assert.isTrue(event.defaultPrevented);
    });
  });

  describe('presenter', () => {
    let panel: Network.NetworkPanel.NetworkPanel|undefined;

    afterEach(() => {
      panel?.detach();
      panel = undefined;
    });

    async function createMountedPanel(overrides: Network.NetworkPanel.ViewOutput = {}) {
      const view = createViewFunctionStub(Network.NetworkPanel.NetworkPanel, overrides);
      const mountedPanel = new Network.NetworkPanel.NetworkPanel(0, view);
      panel = mountedPanel;
      renderElementIntoDOM(mountedPanel);
      await mountedPanel.updateComplete;
      return {panel: mountedPanel, view};
    }

    it('projects initial state to the view', async () => {
      const {view} = await createMountedPanel();
      assert.isFalse(view.input.isSidebarOpen);
      assert.isFalse(view.input.showSettingsPane);
      assert.isTrue(view.input.showOverview);
      assert.isFalse(view.input.showFilmStrip);
      assert.isFalse(view.input.showRequestPanel);
      assert.isNull(view.input.requestDetailsConfig);
      assert.isFalse(view.input.largeRows);
      assert.isFalse(view.input.showOptionsToGenerateHarWithSensitiveData);
    });

    it('shows the settings pane when its setting changes', async () => {
      const {view} = await createMountedPanel();
      Common.Settings.Settings.instance().createSetting('network-show-settings-toolbar', false).set(true);
      assert.isTrue((await view.nextInput).showSettingsPane);
    });

    it('suppresses Escape drawer toggle only when closing sidebar from Escape', async () => {
      const inspectorView = UI.InspectorView.InspectorView.instance({forceNew: true});
      try {
        const suppressSpy = sinon.spy(inspectorView, 'suppressEscapeDrawerToggle');
        const {view} = await createMountedPanel();

        view.input.onSidebarSplitChange(false);
        sinon.assert.notCalled(suppressSpy);

        view.input.onSidebarSplitChange(false, true);
        sinon.assert.calledOnce(suppressSpy);
      } finally {
        UI.InspectorView.InspectorView.removeInstance();
      }
    });

    it('hides the overview when its setting changes', async () => {
      const {view} = await createMountedPanel();
      Common.Settings.Settings.instance().createSetting('network-log-show-overview', true).set(false);
      assert.isFalse((await view.nextInput).showOverview);
    });

    it('flushes pending updates when legacy web_test child-widget getters are read while showing', async () => {
      const {panel: mountedPanel, view} = await createMountedPanel();
      view.resetHistory();
      Common.Settings.Settings.instance().createSetting('network-log-show-overview', true).set(false);
      assert.isNull(mountedPanel.overviewPane);
      sinon.assert.calledOnce(view);
      assert.isFalse(view.input.showOverview);
    });

    it('uses large rows when their setting changes', async () => {
      const {view} = await createMountedPanel();
      Common.Settings.Settings.instance().createSetting('network-log-large-rows', false).set(true);
      assert.isTrue((await view.nextInput).largeRows);
    });

    it('shows the HAR export menu when its setting changes', async () => {
      const {view} = await createMountedPanel();
      Common.Settings.Settings.instance()
          .resolve(Settings.NetworkSettings.showOptionsToGenerateHarWithSensitiveDataSettingDescriptor)
          .set(true);
      assert.isTrue((await view.nextInput).showOptionsToGenerateHarWithSensitiveData);
    });

    it('enables showFilmStrip when screenshot recording is enabled', async () => {
      const {view} = await createMountedPanel();
      Common.Settings.Settings.instance().createSetting('network-record-film-strip-setting', false).set(true);
      assert.isTrue((await view.nextInput).showFilmStrip);
    });

    it('disables showFilmStrip when screenshot recording is disabled', async () => {
      const setting = Common.Settings.Settings.instance().createSetting('network-record-film-strip-setting', false);
      setting.set(true);
      const {view} = await createMountedPanel();
      assert.isTrue(view.input.showFilmStrip);
      setting.set(false);
      assert.isFalse((await view.nextInput).showFilmStrip);
    });

    it('opens the search sidebar without moving focus', async () => {
      const focusSearchToggle = sinon.spy();
      const {view} = await createMountedPanel({focusSearchToggle});
      view.input.onSidebarSplitChange(true);
      assert.isTrue((await view.nextInput).isSidebarOpen);
      sinon.assert.notCalled(focusSearchToggle);
    });

    it('opens the search sidebar when network-sidebar location is revealed', async () => {
      let revealCallback: (() => void)|undefined;
      const createSidebarTabbedLocation = sinon.spy((viewManager: UI.ViewManager.ViewManager, reveal: () => void) => {
        revealCallback = reveal;
        return viewManager.createTabbedLocation(reveal, 'network-sidebar', true);
      });
      const {panel: mountedPanel, view} = await createMountedPanel({createSidebarTabbedLocation});
      sinon.stub(UI.ViewManager.ViewManager.instance(), 'showView').resolves();
      assert.isNotNull(mountedPanel.resolveLocation('network-sidebar'));
      assert.exists(revealCallback);
      revealCallback();
      assert.isTrue(view.input.isSidebarOpen);
    });

    it('restores focus to the search toggle when the search sidebar closes', async () => {
      const focusSearchToggle = sinon.spy();
      const {panel: mountedPanel, view} = await createMountedPanel({focusSearchToggle});
      view.input.onSidebarSplitChange(true);
      await mountedPanel.updateComplete;
      view.input.onSidebarSplitChange(false);
      assert.isFalse((await view.nextInput).isSidebarOpen);
      await mountedPanel.updateComplete;
      sinon.assert.calledOnce(focusSearchToggle);
    });

    it('persists search sidebar split state across panel instances', async () => {
      const {panel: mountedPanel, view} = await createMountedPanel();
      view.input.onSidebarSplitChange(true);
      await mountedPanel.updateComplete;

      const reloadedView = createViewFunctionStub(Network.NetworkPanel.NetworkPanel);
      const reloadedPanel = new Network.NetworkPanel.NetworkPanel(0, reloadedView);
      try {
        renderElementIntoDOM(reloadedPanel, {allowMultipleChildren: true});
        assert.isTrue((await reloadedView.nextInput).isSidebarOpen);
      } finally {
        reloadedPanel.detach();
      }
    });

    it('shows request details when a selected request is activated', async () => {
      const {view} = await createMountedPanel();
      const request = createNetworkRequest({requestId: '1', url: 'https://example.com/1'});
      view.input.onRequestSelected(request);
      view.input.onRequestActivated({
        showPanel: Network.NetworkDataGridNode.RequestPanelBehavior.ShowPanel,
      });
      const next = await view.nextInput;
      assert.isTrue(next.showRequestPanel);
      assert.strictEqual(next.requestDetailsConfig?.request, request);
    });

    it('updates request details when another request is selected', async () => {
      const {panel: mountedPanel, view} = await createMountedPanel();
      const request1 = createNetworkRequest({requestId: '1', url: 'https://example.com/1'});
      const request2 = createNetworkRequest({requestId: '2', url: 'https://example.com/2'});
      view.input.onRequestSelected(request1);
      view.input.onRequestActivated({
        showPanel: Network.NetworkDataGridNode.RequestPanelBehavior.ShowPanel,
      });
      await mountedPanel.updateComplete;
      view.input.onRequestSelected(request2);
      assert.strictEqual((await view.nextInput).requestDetailsConfig?.request, request2);
    });

    it('hides request details', async () => {
      const {panel: mountedPanel, view} = await createMountedPanel();
      const request = createNetworkRequest({requestId: '1', url: 'https://example.com/1'});
      view.input.onRequestSelected(request);
      view.input.onRequestActivated({
        showPanel: Network.NetworkDataGridNode.RequestPanelBehavior.ShowPanel,
      });
      await mountedPanel.updateComplete;
      mountedPanel.hideRequestPanel();
      const next = await view.nextInput;
      assert.isFalse(next.showRequestPanel);
      assert.isNull(next.requestDetailsConfig);
    });

    it('executes network.search action on search toggle click', async () => {
      const {view} = await createMountedPanel();
      const searchAction = UI.ActionRegistry.ActionRegistry.instance().getAction('network.search');
      const searchExecuteStub = sinon.stub(searchAction, 'execute').resolves(true);
      view.input.onSearchToggleClick();
      sinon.assert.calledOnce(searchExecuteStub);
    });

    it('opens network.config view when network conditions button is clicked', async () => {
      const {view} = await createMountedPanel();
      const showViewStub = sinon.stub(UI.ViewManager.ViewManager.instance(), 'showView').resolves();
      view.input.onOpenNetworkConditions();
      sinon.assert.calledOnceWithExactly(showViewStub, 'network.config');
    });

    it('opens the file selector on HAR import click', async () => {
      const openFileSelector = sinon.spy();
      const {view} = await createMountedPanel({openFileSelector});
      view.input.onImportHarClick();
      sinon.assert.calledOnce(openFileSelector);
    });

    it('forwards imported HAR file to importHarFile output callback', async () => {
      const importHarFile = sinon.stub<[File], Promise<void>>().resolves();
      const {view} = await createMountedPanel({importHarFile});
      const file = new File(['{}'], 'test.har', {type: 'application/json'});
      view.input.onLoadFromFile(file);
      sinon.assert.calledOnceWithExactly(importHarFile, file);
    });

    it('exports a sanitized HAR archive from the toolbar button', async () => {
      const exportHar = sinon.stub<[{sanitize: boolean}], Promise<void>>().resolves();
      const {view} = await createMountedPanel({exportHar});
      view.input.onExportHarSanitized();
      sinon.assert.calledOnceWithExactly(exportHar, {sanitize: true});
    });

    it('exports a sanitized HAR archive from the export menu', async () => {
      const exportHar = sinon.stub<[{sanitize: boolean}], Promise<void>>().resolves();
      const {view} = await createMountedPanel({exportHar});
      const contextMenu = new UI.ContextMenu.ContextMenu(new MouseEvent('contextmenu'));
      view.input.onPopulateExportHarMenu(contextMenu);
      const items = contextMenu.defaultSection().items;
      assert.lengthOf(items, 2);
      contextMenu.invokeHandler(items[0].id());
      sinon.assert.calledOnceWithExactly(exportHar, {sanitize: true});
    });

    it('exports an unsanitized HAR archive from the export menu', async () => {
      const exportHar = sinon.stub<[{sanitize: boolean}], Promise<void>>().resolves();
      const {view} = await createMountedPanel({exportHar});
      const contextMenu = new UI.ContextMenu.ContextMenu(new MouseEvent('contextmenu'));
      view.input.onPopulateExportHarMenu(contextMenu);
      const items = contextMenu.defaultSection().items;
      assert.lengthOf(items, 2);
      contextMenu.invokeHandler(items[1].id());
      sinon.assert.calledOnceWithExactly(exportHar, {sanitize: false});
    });

    it('focuses and highlights network throttling via focusAndHighlightThrottling output callback', async () => {
      const focusAndHighlightThrottling = sinon.spy();
      const {panel: mountedPanel} = await createMountedPanel({focusAndHighlightThrottling});
      mountedPanel.revealNetworkThrottling();
      sinon.assert.calledOnce(focusAndHighlightThrottling);
    });
  });

  it('deletes parsed screenshot traces after each film strip recording', async () => {
    SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
    const tracingManager = target.model(Tracing.TracingManager.TracingManager);
    assert.exists(tracingManager);

    const createModelSpy = sinon.spy(Trace.TraceModel.Model, 'createWithSubsetOfHandlers');
    const timeCalculator = new NetworkTimeCalculator.NetworkTimeCalculator(true);
    const filmStripView = new PerfUI.FilmStripView.FilmStripView();
    const recorder = new Network.NetworkPanel.FilmStripRecorder(timeCalculator, filmStripView);

    sinon.assert.calledOnce(createModelSpy);
    const traceModel = createModelSpy.firstCall.returnValue;

    const firstFilmStrip = await recordFilmStrip(recorder, tracingManager, [makeScreenshot(1)]);
    assert.deepEqual(screenshotTimestamps(firstFilmStrip), [1]);
    assert.strictEqual(traceModel.size(), 0);

    const secondFilmStrip = await recordFilmStrip(recorder, tracingManager, [makeScreenshot(2), makeScreenshot(3)]);
    assert.deepEqual(screenshotTimestamps(secondFilmStrip), [2, 3]);
    assert.strictEqual(traceModel.size(), 0);
  });
});

describe('NetworkPanel request details view', () => {
  setupLocaleHooks();
  const env = setupGlobalTestUniverseHooks();
  setupRuntimeHooks();

  let target: SDK.Target.Target;
  let connection: MockCDPConnection;
  let networkPanel: Network.NetworkPanel.NetworkPanel;

  beforeEach(async () => {
    connection = new MockCDPConnection();
    target = env.universe.createTarget({connection});
    registerActions([
      {
        actionId: 'network.hide-request-details',
        category: UI.ActionRegistration.ActionCategory.NETWORK,
        title: () => 'Hide request details' as Platform.UIString.LocalizedString,
        contextTypes() {
          return [Network.NetworkPanel.NetworkPanel];
        },
        async loadActionDelegate() {
          return new Network.NetworkPanel.ActionDelegate();
        },
      },
    ]);
    networkPanel = await createNetworkPanelForMockConnection();
  });

  afterEach(async () => {
    networkPanel.detach();
    for (const activeTarget of env.universe.targetManager.targets()) {
      activeTarget.dispose('afterEach');
    }
    await UI.Widget.Widget.allUpdatesComplete;
  });

  async function addRequest(
      requestId: string,
      type: Protocol.Network.ResourceType,
      url: string,
      ): Promise<SDK.NetworkRequest.NetworkRequest> {
    const networkManager = target.model(SDK.NetworkManager.NetworkManager);
    assert.exists(networkManager);
    const requestUrl = Platform.DevToolsPath.urlString`${url}`;
    connection.dispatchEvent(
        'Network.requestWillBeSent',
        {
          requestId: requestId as Protocol.Network.RequestId,
          loaderId: 'loaderId' as Protocol.Network.LoaderId,
          documentURL: requestUrl,
          request: {
            url: requestUrl,
            method: 'GET',
            headers: {},
            initialPriority: Protocol.Network.ResourcePriority.High,
            referrerPolicy: Protocol.Network.RequestReferrerPolicy.StrictOriginWhenCrossOrigin,
          },
          timestamp: 1 as Protocol.Network.MonotonicTime,
          wallTime: 1 as Protocol.Network.TimeSinceEpoch,
          initiator: {type: Protocol.Network.InitiatorType.Other},
          redirectHasExtraInfo: false,
          type,
        },
        target.sessionId,
    );
    const request = networkManager.requestForId(requestId as Protocol.Network.RequestId);
    assert.exists(request);
    await doubleRaf();
    return request;
  }

  function getNetworkItemView(): Network.NetworkItemView.NetworkItemView|null {
    return networkPanel.networkItemView;
  }

  async function openRequestDetails(request: SDK.NetworkRequest.NetworkRequest):
      Promise<Network.NetworkItemView.NetworkItemView> {
    const node = networkPanel.networkLogView.nodeForRequest(request);
    assert.exists(node);
    const nameCell = node.element().querySelector('td');
    assert.instanceOf(nameCell, HTMLTableCellElement);
    nameCell.dispatchEvent(new MouseEvent('mousedown', {button: 0, bubbles: true}));
    await UI.Widget.Widget.allUpdatesComplete;
    const itemView = getNetworkItemView();
    assert.isNotNull(itemView);
    return itemView;
  }

  async function closeRequestDetailsViaButton(): Promise<void> {
    const closeButton = networkPanel.element.querySelector('.network-item-view dt-close-button');
    assert.instanceOf(closeButton, HTMLElement);
    const hidden = spyCall(networkPanel, 'hideRequestPanel');
    dispatchClickEvent(closeButton);
    await hidden;
    await UI.Widget.Widget.allUpdatesComplete;
  }

  it('shows and hides NetworkItemView for a selected request', async () => {
    const request = await addRequest('foo', Protocol.Network.ResourceType.XHR, 'http://example.com/foo');
    assert.isNull(getNetworkItemView());

    const itemView = await openRequestDetails(request);
    assert.isTrue(itemView.isShowing());
    assert.strictEqual(itemView.request(), request);
    assert.strictEqual(UI.Context.Context.instance().flavor(SDK.NetworkRequest.NetworkRequest), request);
    assert.isNotNull(networkPanel.element.querySelector('.network-item-view'));

    networkPanel.hideRequestPanel();
    await UI.Widget.Widget.allUpdatesComplete;
    assert.isNull(getNetworkItemView());
    assert.isNull(networkPanel.element.querySelector('.network-item-view'));
  });

  it('reopens and closes NetworkItemView via the close button', async () => {
    const request = await addRequest('foo', Protocol.Network.ResourceType.XHR, 'http://example.com/foo');

    const firstItemView = await openRequestDetails(request);
    assert.isTrue(firstItemView.isShowing());

    await closeRequestDetailsViaButton();
    assert.isNull(getNetworkItemView());
    assert.isNull(networkPanel.element.querySelector('.network-item-view'));

    const secondItemView = await openRequestDetails(request);
    assert.notStrictEqual(secondItemView, firstItemView);
    assert.isTrue(secondItemView.isShowing());

    await closeRequestDetailsViaButton();
    assert.isNull(getNetworkItemView());
  });

  it('hides NetworkItemView when resource type filter changes', async () => {
    const docRequest = await addRequest('doc', Protocol.Network.ResourceType.Document, 'http://example.com/page.html');
    const xhrRequest = await addRequest('xhr', Protocol.Network.ResourceType.XHR, 'http://example.com/data.json');

    const firstItemView = await openRequestDetails(xhrRequest);
    assert.isTrue(firstItemView.isShowing());

    const xhrCategoryTitle = Common.ResourceType.resourceTypes.XHR.category().title();
    const xhrFilterOption =
        networkPanel.element.querySelector(`.filter-bitset-filter [role="option"][title="${xhrCategoryTitle}"]`);
    assert.instanceOf(xhrFilterOption, HTMLElement);
    dispatchClickEvent(xhrFilterOption);
    assert.strictEqual(xhrFilterOption.getAttribute('aria-selected'), 'true');
    assert.isNull(getNetworkItemView());

    const docNode = networkPanel.networkLogView.nodeForRequest(docRequest);
    const xhrNode = networkPanel.networkLogView.nodeForRequest(xhrRequest);
    assert.exists(docNode);
    assert.exists(xhrNode);
    assert.isTrue(Network.NetworkLogView.isRequestFilteredOut(docNode));
    assert.isFalse(Network.NetworkLogView.isRequestFilteredOut(xhrNode));

    const secondItemView = await openRequestDetails(xhrRequest);
    assert.isTrue(secondItemView.isShowing());

    const allFilterOption = networkPanel.element.querySelector('.filter-bitset-filter [role="option"].all');
    assert.instanceOf(allFilterOption, HTMLElement);
    dispatchClickEvent(allFilterOption);
    assert.strictEqual(allFilterOption.getAttribute('aria-selected'), 'true');
    assert.isNull(getNetworkItemView());
    assert.isFalse(Network.NetworkLogView.isRequestFilteredOut(docNode));
    assert.isFalse(Network.NetworkLogView.isRequestFilteredOut(xhrNode));
  });

  describe('RequestRevealer', () => {
    async function addFinishedRequest(requestId: string, url: string): Promise<SDK.NetworkRequest.NetworkRequest> {
      const request = await addRequest(requestId, Protocol.Network.ResourceType.Script, url);
      connection.dispatchEvent(
          'Network.loadingFinished',
          {
            requestId: requestId as Protocol.Network.RequestId,
            timestamp: 2 as Protocol.Network.MonotonicTime,
            encodedDataLength: 12,
          },
          target.sessionId,
      );
      await doubleRaf();
      return request;
    }

    it('reveals and highlights a finished request', async () => {
      const showViewStub = sinon.stub(UI.ViewManager.ViewManager.instance(), 'showView').resolves();
      const request = await addFinishedRequest('bar-req', 'http://example.com/bar.js');
      assert.isTrue(request.finished);

      await new Network.NetworkPanel.RequestRevealer().reveal(request);
      await UI.Widget.Widget.allUpdatesComplete;

      const node = networkPanel.networkLogView.nodeForRequest(request);
      assert.exists(node);
      assert.deepEqual(
          {
            showViewCalls: showViewStub.args,
            itemView: getNetworkItemView(),
            highlighted: node.element().classList.contains('highlighted-row'),
          },
          {showViewCalls: [['network']], itemView: null, highlighted: true},
      );
    });

    it('reveals and highlights a failed request and clears the prior highlight', async () => {
      const showViewStub = sinon.stub(UI.ViewManager.ViewManager.instance(), 'showView').resolves();
      const barRequest = await addFinishedRequest('bar-req', 'http://example.com/bar.js');
      const missingRequest =
          await addRequest('missing-req', Protocol.Network.ResourceType.Script, 'http://example.com/missing.js');
      connection.dispatchEvent(
          'Network.loadingFailed',
          {
            requestId: 'missing-req' as Protocol.Network.RequestId,
            timestamp: 2 as Protocol.Network.MonotonicTime,
            type: Protocol.Network.ResourceType.Script,
            errorText: 'net::ERR_ABORTED',
            canceled: false,
          },
          target.sessionId,
      );
      await doubleRaf();
      assert.isTrue(missingRequest.failed);

      // Reveal a prior request first so the second reveal verifies it clears the previous highlight.
      const revealer = new Network.NetworkPanel.RequestRevealer();
      await revealer.reveal(barRequest);
      await UI.Widget.Widget.allUpdatesComplete;

      const barNode = networkPanel.networkLogView.nodeForRequest(barRequest);
      const missingNode = networkPanel.networkLogView.nodeForRequest(missingRequest);
      assert.exists(barNode);
      assert.exists(missingNode);
      assert.isTrue(barNode.element().classList.contains('highlighted-row'));

      await revealer.reveal(missingRequest);
      await UI.Widget.Widget.allUpdatesComplete;

      assert.deepEqual(
          {
            showViewCalls: showViewStub.args,
            barHighlighted: barNode.element().classList.contains('highlighted-row'),
            missingHighlighted: missingNode.element().classList.contains('highlighted-row'),
          },
          {
            showViewCalls: [['network'], ['network']],
            barHighlighted: false,
            missingHighlighted: true,
          },
      );
    });
  });
});

describe('BackendLinking', () => {
  setupGlobalTestUniverseHooks();
  setupRuntimeHooks();
  let setting: Common.Settings.Setting<NetworkForward.BackendLinking.BackendLinkingRule[]>;
  let backendLinking: Network.NetworkPanel.BackendLinking;

  beforeEach(() => {
    updateHostConfig({
      devToolsNetworkBackendLinking: {enabled: true},
    });
    const res = Common.Settings.Settings.instance().maybeResolve(
        NetworkForward.BackendLinking.backendLinkingRulesSettingDescriptor);
    if (!('setting' in res)) {
      assert.fail('Expected setting to be available');
    }
    setting = res.setting;
    setting.set([]);
    backendLinking = new Network.NetworkPanel.BackendLinking(setting);
  });

  describe('rule parsing', () => {
    it('parses valid rules and extracts placeholders', () => {
      setting.set([
        {
          urlPattern: 'https://example.com/api/*',
          targetUrlTemplate: 'https://trace.example.com/trace/${traceId}/${spanId}',
          label: 'Trace Link',
        },
      ]);
      assert.lengthOf(backendLinking.rules, 1);
      const rule = backendLinking.rules[0];
      assert.strictEqual(rule.label, 'Trace Link');
      assert.strictEqual(rule.template, 'https://trace.example.com/trace/${traceId}/${spanId}');
      assert.deepEqual(rule.placeholders, ['${traceId}', '${spanId}']);
      assert.isTrue(rule.urlPattern.test('https://example.com/api/test'));
      assert.isFalse(rule.urlPattern.test('https://example.com/other'));
    });

    it('ignores rules with invalid URL patterns', () => {
      setting.set([
        {
          urlPattern: ':::invalid-pattern[',
          targetUrlTemplate: 'https://trace.example.com/trace/${traceId}',
          label: 'Invalid Pattern Rule',
        },
        {
          urlPattern: 'https://example.com/api/*',
          targetUrlTemplate: 'https://trace.example.com/trace/${traceId}',
          label: 'Valid Rule',
        },
      ]);
      assert.lengthOf(backendLinking.rules, 1);
      assert.strictEqual(backendLinking.rules[0].label, 'Valid Rule');
    });

    it('ignores rules without any recognized placeholders in targetUrlTemplate', () => {
      setting.set([
        {
          urlPattern: 'https://example.com/api/*',
          targetUrlTemplate: 'https://trace.example.com/no-placeholders',
          label: 'Static Link',
        },
      ]);
      assert.lengthOf(backendLinking.rules, 0);
    });

    it('updates rules dynamically when setting changes', () => {
      setting.set([
        {
          urlPattern: 'https://example.com/v1/*',
          targetUrlTemplate: 'https://dashboard.example.com/v1?id=${requestId}',
          label: 'V1 Dashboard',
        },
      ]);
      assert.lengthOf(backendLinking.rules, 1);
      assert.strictEqual(backendLinking.rules[0].label, 'V1 Dashboard');

      setting.set([
        {
          urlPattern: 'https://example.com/v2/*',
          targetUrlTemplate: 'https://dashboard.example.com/v2?id=${requestId}',
          label: 'V2 Dashboard',
        },
      ]);
      assert.lengthOf(backendLinking.rules, 1);
      assert.strictEqual(backendLinking.rules[0].label, 'V2 Dashboard');
      assert.isTrue(backendLinking.rules[0].urlPattern.test('https://example.com/v2/foo'));
      assert.isFalse(backendLinking.rules[0].urlPattern.test('https://example.com/v1/foo'));
    });
  });

  describe('link construction', () => {
    it('respects rule precedence when multiple rules match', () => {
      setting.set([
        {
          urlPattern: 'https://example.com/api/*',
          targetUrlTemplate: 'https://first.example.com/${requestId}',
          label: 'First Rule',
        },
        {
          urlPattern: 'https://example.com/api/*',
          targetUrlTemplate: 'https://second.example.com/${requestId}',
          label: 'Second Rule',
        },
      ]);
      const request = createNetworkRequest(
          {url: 'https://example.com/api/test', responseHeaders: [{name: 'X-Request-ID', value: 'abc'}]});
      const link = backendLinking.getLink(request);
      assert.exists(link);
      assert.strictEqual(link.label, 'First Rule');
      assert.strictEqual(link.url.toString(), 'https://first.example.com/abc');
    });

    it('matches requests by URL pattern and returns null for non-matching URLs', () => {
      setting.set([
        {
          urlPattern: 'https://example.com/api/v1/*',
          targetUrlTemplate: 'https://trace.example.com/${requestId}',
          label: 'API V1',
        },
      ]);
      const matchingRequest = createNetworkRequest(
          {url: 'https://example.com/api/v1/users', responseHeaders: [{name: 'X-Request-ID', value: '1'}]});
      const nonMatchingRequest = createNetworkRequest(
          {url: 'https://example.com/api/v2/users', responseHeaders: [{name: 'X-Request-ID', value: '1'}]});

      assert.exists(backendLinking.getLink(matchingRequest));
      assert.isNull(backendLinking.getLink(nonMatchingRequest));
    });

    describe('placeholder matching', () => {
      it('skips rule when required placeholders are missing from the request', () => {
        setting.set([
          {
            urlPattern: 'https://example.com/*',
            targetUrlTemplate: 'https://trace.example.com/${traceId}/${spanId}',
            label: 'Trace and Span',
          },
          {
            urlPattern: 'https://example.com/*',
            targetUrlTemplate: 'https://trace.example.com/fallback/${traceId}',
            label: 'Trace Fallback',
          },
        ]);
        const request = createNetworkRequest(
            {url: 'https://example.com/api', responseHeaders: [{name: 'trace-id', value: 'trace-abc'}]});
        const link = backendLinking.getLink(request);
        assert.exists(link);
        assert.strictEqual(link.label, 'Trace Fallback');
        assert.strictEqual(link.url.toString(), 'https://trace.example.com/fallback/trace-abc');
      });

      it('extracts devtoolsDebugId from Server-Timing header', () => {
        setting.set([
          {
            urlPattern: 'https://example.com/*',
            targetUrlTemplate: 'https://debug.example.com/session/${devtoolsDebugId}',
            label: 'Debug Session',
          },
        ]);
        const request = createNetworkRequest({
          url: 'https://example.com/test',
          responseHeaders: [{name: 'Server-Timing', value: 'devtools-debug-id;desc="session-42"'}],
        });
        const link = backendLinking.getLink(request);
        assert.exists(link);
        assert.strictEqual(link.url.toString(), 'https://debug.example.com/session/session-42');
      });

      it('extracts traceId and spanId from Server-Timing traceparent', () => {
        setting.set([
          {
            urlPattern: 'https://example.com/*',
            targetUrlTemplate: 'https://trace.example.com/${traceId}/${spanId}',
            label: 'APM Trace',
          },
        ]);
        const request = createNetworkRequest({
          url: 'https://example.com/test',
          responseHeaders: [{name: 'Server-Timing', value: 'traceparent;desc="00-abcabcabc-defdefdef-01"'}],
        });
        const link = backendLinking.getLink(request);
        assert.exists(link);
        assert.strictEqual(link.url.toString(), 'https://trace.example.com/abcabcabc/defdefdef');
      });

      it('extracts traceId and spanId from traceparent response header', () => {
        setting.set([
          {
            urlPattern: 'https://example.com/*',
            targetUrlTemplate: 'https://trace.example.com/${traceId}/${spanId}',
            label: 'APM Trace',
          },
        ]);
        const request = createNetworkRequest({
          url: 'https://example.com/test',
          responseHeaders: [{name: 'traceparent', value: '00-abcabcabc-defdefdef-01'}],
        });
        const link = backendLinking.getLink(request);
        assert.exists(link);
        assert.strictEqual(link.url.toString(), 'https://trace.example.com/abcabcabc/defdefdef');
      });

      it('extracts traceId from trace-id response header as fallback', () => {
        setting.set([
          {
            urlPattern: 'https://example.com/*',
            targetUrlTemplate: 'https://trace.example.com/${traceId}',
            label: 'Trace Link',
          },
        ]);
        const request = createNetworkRequest({
          url: 'https://example.com/test',
          responseHeaders: [{name: 'trace-id', value: 'trace-xyz'}],
        });
        const link = backendLinking.getLink(request);
        assert.exists(link);
        assert.strictEqual(link.url.toString(), 'https://trace.example.com/trace-xyz');
      });

      it('extracts requestId from X-Request-ID or Request-ID response headers', () => {
        setting.set([
          {
            urlPattern: 'https://example.com/*',
            targetUrlTemplate: 'https://dash.example.com/?req=${requestId}',
            label: 'Dashboard',
          },
        ]);
        const request1 = createNetworkRequest(
            {url: 'https://example.com/test', responseHeaders: [{name: 'X-Request-ID', value: 'x-req-123'}]});
        const link1 = backendLinking.getLink(request1);
        assert.exists(link1);
        assert.strictEqual(link1.url.toString(), 'https://dash.example.com/?req=x-req-123');

        const request2 = createNetworkRequest(
            {url: 'https://example.com/test', responseHeaders: [{name: 'Request-ID', value: 'req-456'}]});
        const link2 = backendLinking.getLink(request2);
        assert.exists(link2);
        assert.strictEqual(link2.url.toString(), 'https://dash.example.com/?req=req-456');
      });

      it('extracts correlationId from X-Correlation-ID or Correlation-ID response headers', () => {
        setting.set([
          {
            urlPattern: 'https://example.com/*',
            targetUrlTemplate: 'https://dash.example.com/?cor=${correlationId}',
            label: 'Dashboard',
          },
        ]);
        const request1 = createNetworkRequest(
            {url: 'https://example.com/test', responseHeaders: [{name: 'X-Correlation-ID', value: 'x-cor-123'}]});
        const link1 = backendLinking.getLink(request1);
        assert.exists(link1);
        assert.strictEqual(link1.url.toString(), 'https://dash.example.com/?cor=x-cor-123');

        const request2 = createNetworkRequest(
            {url: 'https://example.com/test', responseHeaders: [{name: 'Correlation-ID', value: 'cor-456'}]});
        const link2 = backendLinking.getLink(request2);
        assert.exists(link2);
        assert.strictEqual(link2.url.toString(), 'https://dash.example.com/?cor=cor-456');
      });
    });

    describe('placeholder sanitization and URL encoding', () => {
      it('URL-encodes header values to prevent path traversal', () => {
        setting.set([
          {
            urlPattern: 'https://example.com/*',
            targetUrlTemplate: 'https://trace.example.com/api/trace/${traceId}',
            label: 'Trace Link',
          },
        ]);
        const request = createNetworkRequest({
          url: 'https://example.com/test',
          responseHeaders: [{name: 'trace-id', value: '../delete'}],
        });
        const link = backendLinking.getLink(request);
        assert.exists(link);
        assert.strictEqual(link.url.pathname, '/api/trace/..%2Fdelete');
      });

      it('URL-encodes header values to prevent query parameter injection', () => {
        setting.set([
          {
            urlPattern: 'https://example.com/*',
            targetUrlTemplate: 'https://dash.example.com/?req=${requestId}',
            label: 'Dashboard',
          },
        ]);
        const request = createNetworkRequest({
          url: 'https://example.com/test',
          responseHeaders: [{name: 'X-Request-ID', value: '123&action=delete'}],
        });
        const link = backendLinking.getLink(request);
        assert.exists(link);
        assert.strictEqual(link.url.search, '?req=123%26action%3Ddelete');
        assert.strictEqual(link.url.searchParams.get('req'), '123&action=delete');
        assert.isFalse(link.url.searchParams.has('action'));
      });

      it('URL-encodes delimiter characters to prevent fragment or query breakout', () => {
        setting.set([
          {
            urlPattern: 'https://example.com/*',
            targetUrlTemplate: 'https://dash.example.com/trace/${traceId}?view=full',
            label: 'Trace Link',
          },
        ]);
        const request = createNetworkRequest({
          url: 'https://example.com/test',
          responseHeaders: [{name: 'trace-id', value: 'id#secret?injected=true'}],
        });
        const link = backendLinking.getLink(request);
        assert.exists(link);
        assert.strictEqual(link.url.pathname, '/trace/id%23secret%3Finjected%3Dtrue');
        assert.strictEqual(link.url.search, '?view=full');
        assert.strictEqual(link.url.hash, '');
      });

      it('URL-encodes multiple occurrences of the same placeholder', () => {
        setting.set([
          {
            urlPattern: 'https://example.com/*',
            targetUrlTemplate: 'https://trace.example.com/api/${traceId}?id=${traceId}',
            label: 'Trace Link',
          },
        ]);
        const request = createNetworkRequest({
          url: 'https://example.com/test',
          responseHeaders: [{name: 'trace-id', value: 'a/b'}],
        });
        const link = backendLinking.getLink(request);
        assert.exists(link);
        assert.strictEqual(link.url.pathname, '/api/a%2Fb');
        assert.strictEqual(link.url.search, '?id=a%2Fb');
      });

      it('handles dollar signs in placeholder values correctly without replacement pattern expansion', () => {
        setting.set([
          {
            urlPattern: 'https://example.com/*',
            targetUrlTemplate: 'https://dash.example.com/?req=${requestId}',
            label: 'Dashboard',
          },
        ]);
        const request = createNetworkRequest({
          url: 'https://example.com/test',
          responseHeaders: [{name: 'X-Request-ID', value: '$1$$$\''}],
        });
        const link = backendLinking.getLink(request);
        assert.exists(link);
        assert.strictEqual(link.url.searchParams.get('req'), '$1$$$\'');
      });
    });

    it('substitutes multiple placeholders in targetUrlTemplate', () => {
      setting.set([
        {
          urlPattern: 'https://example.com/*',
          targetUrlTemplate:
              'https://observability.example.com/trace/${traceId}?span=${spanId}&req=${requestId}&cor=${correlationId}',
          label: 'Full Observability',
        },
      ]);
      const request = createNetworkRequest({
        url: 'https://example.com/api',
        responseHeaders: [
          {name: 'traceparent', value: '00-abcabcabc-defdefdef-01'},
          {name: 'X-Request-ID', value: 'req-999'},
          {name: 'X-Correlation-ID', value: 'cor-888'},
        ],
      });
      const link = backendLinking.getLink(request);
      assert.exists(link);
      assert.strictEqual(link.url.toString(),
                         'https://observability.example.com/trace/abcabcabc?span=defdefdef&req=req-999&cor=cor-888');
    });
  });
});

describe('NetworkPanel screenshots', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  setupRuntimeHooks();

  let networkPanel: Network.NetworkPanel.NetworkPanel;
  let connection: MockCDPConnection;
  let screenshotTarget: SDK.Target.Target;

  beforeEach(() => {
    registerNetworkPanelActions();
    sinon.stub(UI.ViewManager.ViewManager.instance(), 'showView').resolves();
    connection = new MockCDPConnection();
    connection.setSuccessHandler('Tracing.start', () => ({}));
    connection.setSuccessHandler('Tracing.end', () => ({}));
    screenshotTarget = createTarget({connection});
    SDK.TargetManager.TargetManager.instance().setScopeTarget(screenshotTarget);
    Common.Settings.Settings.instance().createSetting('network-show-settings-toolbar', false).set(true);
    Common.Settings.Settings.instance().createSetting('network-log-show-overview', true).set(true);
  });

  afterEach(async () => {
    setColorScheme('light');
    ThemeSupport.ThemeSupport.clearThemeCache();
    networkPanel?.detach();
    for (const activeTarget of SDK.TargetManager.TargetManager.instance().targets()) {
      activeTarget.dispose('afterEach');
    }
    await UI.Widget.Widget.allUpdatesComplete;
  });

  function mountNetworkPanel(scheme: 'light'|'dark'): void {
    setColorScheme(scheme);
    ThemeSupport.ThemeSupport.clearThemeCache();
    networkPanel = Network.NetworkPanel.NetworkPanel.instance({forceNew: true, displayScreenshotDelay: 0});
    renderElementIntoDOM(networkPanel, {includeCommonStyles: true, width: 900, height: 500});
    assert.instanceOf(networkPanel.element.parentElement, HTMLElement);
    networkPanel.element.parentElement.style.position = 'relative';
    networkPanel.doResize();
  }

  async function populatePanelWithRequests(): Promise<void> {
    const networkManager = screenshotTarget.model(SDK.NetworkManager.NetworkManager);
    assert.exists(networkManager);
    const addFinishedRequest = (
                                   requestId: string,
                                   type: Protocol.Network.ResourceType,
                                   url: string,
                                   startTs: number,
                                   endTs: number,
                                   ): SDK.NetworkRequest.NetworkRequest => {
      const requestUrl = Platform.DevToolsPath.urlString`${url}`;
      connection.dispatchEvent(
          'Network.requestWillBeSent',
          {
            requestId: requestId as Protocol.Network.RequestId,
            loaderId: 'loader-1' as Protocol.Network.LoaderId,
            documentURL: requestUrl,
            request: {
              url: requestUrl,
              method: 'GET',
              headers: {},
              initialPriority: Protocol.Network.ResourcePriority.High,
              referrerPolicy: Protocol.Network.RequestReferrerPolicy.StrictOriginWhenCrossOrigin,
            },
            timestamp: startTs as Protocol.Network.MonotonicTime,
            wallTime: startTs as Protocol.Network.TimeSinceEpoch,
            initiator: {type: Protocol.Network.InitiatorType.Other},
            redirectHasExtraInfo: false,
            type,
          },
          screenshotTarget.sessionId,
      );
      const request = networkManager.requestForId(requestId as Protocol.Network.RequestId);
      assert.exists(request);
      request.statusCode = 200;
      request.statusText = 'OK';
      request.mimeType = type === Protocol.Network.ResourceType.Document ? 'text/html' : 'application/json';
      request.timing = {
        requestTime: startTs,
        proxyStart: -1,
        proxyEnd: -1,
        dnsStart: 2,
        dnsEnd: 12,
        connectStart: 12,
        connectEnd: 35,
        sslStart: 20,
        sslEnd: 35,
        workerStart: -1,
        workerReady: -1,
        workerFetchStart: -1,
        workerRespondWithSettled: -1,
        sendStart: 35,
        sendEnd: 40,
        pushStart: 0,
        pushEnd: 0,
        receiveHeadersStart: 85,
        receiveHeadersEnd: 95,
      };
      request.endTime = endTs;
      request.finished = true;
      Logs.NetworkLog.NetworkLog.instance().dispatchEventToListeners(Logs.NetworkLog.Events.RequestUpdated, {request});
      return request;
    };

    addFinishedRequest('req-1', Protocol.Network.ResourceType.Document, 'https://example.com/index.html', 1, 1.15);
    const apiRequest =
        addFinishedRequest('req-2', Protocol.Network.ResourceType.XHR, 'https://example.com/api/data.json', 1.1, 1.35);
    await UI.Widget.Widget.allUpdatesComplete;
    await doubleRaf();

    await networkPanel.selectAndActivateRequest(apiRequest, NetworkForward.UIRequestLocation.UIRequestTabs.TIMING);
    await UI.Widget.Widget.allUpdatesComplete;
    await doubleRaf();
    (document.activeElement as HTMLElement | null)?.blur();
  }

  it('renders in light mode with overview, settings pane, and timing details', async () => {
    mountNetworkPanel('light');
    await populatePanelWithRequests();
    await assertScreenshot('network/network_panel_light.png');
  });

  it('renders in dark mode with overview, settings pane, and timing details', async () => {
    mountNetworkPanel('dark');
    await populatePanelWithRequests();
    await assertScreenshot('network/network_panel_dark.png');
  });
});

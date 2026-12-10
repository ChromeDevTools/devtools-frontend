// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import type * as CommentManager from '../../models/comment_manager/comment_manager.js';
import * as DevToolsState from '../../models/devtools_state/devtools_state.js';
import * as Persistence from '../../models/persistence/persistence.js';
import {findMenuItemWithLabel, getMenu, getMenuItemLabels} from '../../testing/ContextMenuHelpers.js';
import {assertScreenshot, doubleRaf, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {MockCDPConnection} from '../../testing/MockCDPConnection.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {setupSettingsHooks} from '../../testing/SettingsHelpers.js';
import {TestUniverse} from '../../testing/TestUniverse.js';
import {createFileSystemUISourceCode} from '../../testing/UISourceCodeHelpers.js';
import {createViewFunctionStub} from '../../testing/ViewFunctionHelpers.js';
import type * as Buttons from '../../ui/components/buttons/buttons.js';
import * as UI from '../../ui/legacy/legacy.js';

import * as PanelCommon from './common.js';

const {StateChangesStatusBarPills, DEFAULT_VIEW} = PanelCommon.StateChangesStatusBarPills;
const {urlString} = Platform.DevToolsPath;

describe('StateChangesStatusBarPills', () => {
  setupLocaleHooks();
  setupRuntimeHooks();

  let universe: TestUniverse;
  let cacheDisabledSetting: Common.Settings.Setting<boolean>;

  beforeEach(() => {
    universe = new TestUniverse();
    cacheDisabledSetting = universe.settings.resolve(SDK.SDKSettings.cacheDisabledSettingDescriptor);
  });

  afterEach(() => {
    universe.dispose();
  });

  async function enableLocalOverrides(): Promise<void> {
    const connection = new MockCDPConnection();
    connection.setSuccessHandler('Fetch.enable', () => ({}));
    connection.setSuccessHandler('Fetch.disable', () => ({}));
    const target = universe.createTarget({connection, url: urlString`https://www.google.com/`});
    target.setInspectedURL(urlString`https://www.google.com/`);
    const manager = universe.networkPersistenceManager;
    universe.settings.resolve(Persistence.NetworkPersistenceManager.persistenceNetworkOverridesEnabledSettingDescriptor)
        .set(true);
    const projectChanged = manager.once(Persistence.NetworkPersistenceManager.Events.PROJECT_CHANGED);
    const {project} = createFileSystemUISourceCode({
      url: urlString`file:///path/to/devtools-overrides/www.google.com/index.html`,
      mimeType: 'text/html',
      fileSystemPath: 'file:///path/to/devtools-overrides',
      type: Persistence.PlatformFileSystem.PlatformFileSystemType.OVERRIDES,
      universe,
    });
    project.addUISourceCode(
        project.createUISourceCode(urlString`file:///path/to/devtools-overrides/www.google.com/.headers`,
                                   Common.ResourceType.resourceTypes.Document));
    project.addUISourceCode(
        project.createUISourceCode(urlString`file:///path/to/devtools-overrides/other.example.com/ignored.js`,
                                   Common.ResourceType.resourceTypes.Script));
    await projectChanged;
  }

  async function createWidget(outputValues?: PanelCommon.StateChangesStatusBarPills.ViewOutput) {
    const view = createViewFunctionStub(StateChangesStatusBarPills, outputValues);
    const widget = new StateChangesStatusBarPills(undefined, [universe.stateManager], view);
    renderElementIntoDOM(widget);
    await view.nextInput;
    return {view, widget};
  }

  function pillTitles(input: PanelCommon.StateChangesStatusBarPills.ViewInput): string[] {
    return input.pills.map(pill => pill.title);
  }

  it('shows no pills when the state is default', async () => {
    const {view} = await createWidget();

    assert.isEmpty(view.input.pills);
  });

  it('shows a pill for each state change', async () => {
    universe.cpuThrottlingManager.setCPUThrottlingRate(4);
    universe.multitargetNetworkManager.setNetworkConditions(SDK.NetworkManager.Slow3GConditions);
    universe.multitargetNetworkManager.setCustomUserAgentOverride(
        'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)');
    await enableLocalOverrides();
    cacheDisabledSetting.set(true);
    universe.settings.resolve(SDK.SDKSettings.javaScriptDisabledSettingDescriptor).set(true);
    universe.settings.resolve(SDK.SDKSettings.emulatedCSSMediaFeaturePrefersColorSchemeSettingDescriptor).set('dark');

    const {view} = await createWidget();

    assert.deepEqual(view.input.pills.map(({id, title, resetTitle}) => ({id, title, resetTitle})), [
      {id: 'cpu-throttling', title: 'CPU (4×)', resetTitle: 'Stop CPU throttling'},
      {id: 'network-throttling', title: 'Network (3G)', resetTitle: 'Reset network throttling'},
      {id: 'user-agent', title: 'User agent (Googlebot)', resetTitle: 'Reset user agent'},
      {id: 'local-overrides', title: 'Overrides (2)', resetTitle: 'Disable local overrides'},
      {id: 'cache-disabled', title: 'Cache disabled', resetTitle: 'Enable cache'},
      {id: 'java-script-disabled', title: 'JavaScript disabled', resetTitle: 'Enable JavaScript'},
      {id: 'rendering', title: 'Rendering (1)', resetTitle: 'Reset rendering'},
    ]);
  });

  it('groups multiple active rendering settings into one Rendering pill', async () => {
    universe.settings.resolve(SDK.SDKSettings.emulateAutoDarkModeSettingDescriptor).set(true);
    universe.settings.resolve(SDK.SDKSettings.emulatedCSSMediaFeaturePrefersColorSchemeSettingDescriptor).set('dark');
    universe.settings.resolve(SDK.SDKSettings.emulatedCSSMediaFeatureForcedColorsSettingDescriptor).set('active');
    universe.settings.resolve(SDK.SDKSettings.emulatedCSSMediaFeaturePrefersContrastSettingDescriptor).set('more');
    universe.settings.resolve(SDK.SDKSettings.emulatedCSSMediaFeaturePrefersReducedMotionSettingDescriptor)
        .set('reduce');

    const {view} = await createWidget();

    assert.deepEqual(pillTitles(view.input), ['Rendering (5)']);
  });

  it('lists active rendering settings in the Rendering pill menu', async () => {
    universe.settings.resolve(SDK.SDKSettings.emulateAutoDarkModeSettingDescriptor).set(true);
    universe.settings.resolve(SDK.SDKSettings.emulatedCSSMediaFeaturePrefersColorSchemeSettingDescriptor).set('dark');
    universe.settings.resolve(SDK.SDKSettings.emulatedCSSMediaFeatureForcedColorsSettingDescriptor).set('active');
    universe.settings.resolve(SDK.SDKSettings.emulatedCSSMediaFeaturePrefersContrastSettingDescriptor).set('more');
    universe.settings.resolve(SDK.SDKSettings.emulatedCSSMediaFeaturePrefersReducedMotionSettingDescriptor)
        .set('reduce');

    const {view} = await createWidget();

    const renderingPill = view.input.pills[0];
    assert.isOk(renderingPill);
    assert.deepEqual(
        renderingPill.menuItems.map(({title, jslogContext}) => ({title, jslogContext})),
        [
          {
            title: 'Enable automatic dark mode',
            jslogContext: 'emulate-auto-dark-mode',
          },
          {
            title: 'Emulate CSS media feature prefers-color-scheme',
            jslogContext: 'emulated-css-media-feature-prefers-color-scheme',
          },
          {
            title: 'Emulate CSS media feature forced-colors',
            jslogContext: 'emulated-css-media-feature-forced-colors',
          },
          {
            title: 'Emulate CSS media feature prefers-contrast',
            jslogContext: 'emulated-css-media-feature-prefers-contrast',
          },
          {
            title: 'Emulate CSS media feature prefers-reduced-motion',
            jslogContext: 'emulated-css-media-feature-prefers-reduced-motion',
          },
        ],
    );
  });

  it('reveals the selected rendering setting from the Rendering pill menu', async () => {
    const revealStub = sinon.stub(universe.stateManager, 'reveal').resolves();
    universe.settings.resolve(SDK.SDKSettings.emulatedCSSMediaFeaturePrefersColorSchemeSettingDescriptor).set('dark');
    universe.settings.resolve(SDK.SDKSettings.emulatedCSSMediaFeatureForcedColorsSettingDescriptor).set('active');

    const {view} = await createWidget();

    const renderingPill = view.input.pills[0];
    assert.isOk(renderingPill);
    renderingPill.menuItems[1].onSelect();
    sinon.assert.calledOnceWithExactly(revealStub, DevToolsState.State.StateKind.FORCED_COLORS);
  });

  it('resets all active rendering settings when resetting the Rendering pill', async () => {
    const autoDarkMode = universe.settings.resolve(SDK.SDKSettings.emulateAutoDarkModeSettingDescriptor);
    const colorScheme =
        universe.settings.resolve(SDK.SDKSettings.emulatedCSSMediaFeaturePrefersColorSchemeSettingDescriptor);
    const forcedColors =
        universe.settings.resolve(SDK.SDKSettings.emulatedCSSMediaFeatureForcedColorsSettingDescriptor);
    autoDarkMode.set(true);
    colorScheme.set('dark');
    forcedColors.set('active');

    const {view} = await createWidget();

    view.input.pills[0].onReset();

    assert.isEmpty((await view.nextInput).pills);
    assert.isFalse(autoDarkMode.get());
    assert.strictEqual(colorScheme.get(), '');
    assert.strictEqual(forcedColors.get(), '');
  });

  it('populates override file menu items for the current domain that reveal individual files', async () => {
    const revealStub = sinon.stub(universe.stateManager, 'reveal').resolves();
    await enableLocalOverrides();

    const {view} = await createWidget();

    const overridesPill = view.input.pills[0];
    assert.isOk(overridesPill);
    assert.strictEqual(overridesPill.title, 'Overrides (2)');
    assert.deepEqual(overridesPill.menuItems?.map(item => item.title), [
      'devtools-overrides/www.google.com/index.html',
      'devtools-overrides/www.google.com/.headers',
    ]);

    overridesPill.menuItems?.[0].onSelect();
    sinon.assert.calledOnceWithExactly(revealStub, DevToolsState.State.StateKind.LOCAL_OVERRIDES,
                                       'devtools-overrides/www.google.com/index.html');
  });

  it('shows the network throttling pill for Slow 4G', async () => {
    universe.multitargetNetworkManager.setNetworkConditions(SDK.NetworkManager.Slow4GConditions);
    const {view} = await createWidget();

    assert.deepEqual(pillTitles(view.input), ['Network (Slow 4G)']);
  });

  it('shows the network throttling pill for Offline', async () => {
    universe.multitargetNetworkManager.setNetworkConditions(SDK.NetworkManager.OfflineConditions);
    const {view} = await createWidget();

    assert.deepEqual(pillTitles(view.input), ['Network (Offline)']);
  });

  it('shows the preset name when the user agent matches a preset', async () => {
    universe.multitargetNetworkManager.setCustomUserAgentOverride(
        'Mozilla/5.0 (Linux; U; Android 4.0.2; en-us; Galaxy Nexus Build/ICL53F) AppleWebKit/534.30 (KHTML, like Gecko) Version/4.0 Mobile Safari/534.30');

    const {view} = await createWidget();

    assert.deepEqual(pillTitles(view.input), ['User agent (Android (4.0.2) Browser \u2014 Galaxy Nexus)']);
  });

  it('shows Custom when the user agent does not match a preset', async () => {
    universe.multitargetNetworkManager.setCustomUserAgentOverride('MyCustomAgent/1.0');

    const {view} = await createWidget();

    assert.deepEqual(pillTitles(view.input), ['User agent (Custom)']);
  });

  it('shows one fraction digit of a fractional CPU throttling rate', async () => {
    universe.cpuThrottlingManager.setCPUThrottlingRate(2.74);

    const {view} = await createWidget();

    assert.deepEqual(pillTitles(view.input), ['CPU (2.7×)']);
  });

  it('updates the pills when the state changes', async () => {
    const {view} = await createWidget();

    universe.cpuThrottlingManager.setCPUThrottlingRate(4);
    assert.deepEqual(pillTitles(await view.nextInput), ['CPU (4×)']);

    universe.cpuThrottlingManager.setCPUThrottlingRate(6);
    assert.deepEqual(pillTitles(await view.nextInput), ['CPU (6×)']);
  });

  it('resets the state change of a pill', async () => {
    universe.cpuThrottlingManager.setCPUThrottlingRate(4);
    cacheDisabledSetting.set(true);
    const {view} = await createWidget();

    view.input.pills[0].onReset();

    assert.deepEqual(pillTitles(await view.nextInput), ['Cache disabled']);
    assert.strictEqual(universe.cpuThrottlingManager.cpuThrottlingRate(), 1);
  });

  it('resets all state changes', async () => {
    universe.cpuThrottlingManager.setCPUThrottlingRate(4);
    cacheDisabledSetting.set(true);
    const {view} = await createWidget();

    view.input.onResetAll();

    assert.isEmpty((await view.nextInput).pills);
    assert.strictEqual(universe.cpuThrottlingManager.cpuThrottlingRate(), 1);
    assert.isFalse(cacheDisabledSetting.get());
  });

  it('reveals the state change of a pill', async () => {
    const revealStub = sinon.stub(universe.stateManager, 'reveal').resolves();
    universe.cpuThrottlingManager.setCPUThrottlingRate(4);
    const {view} = await createWidget();

    view.input.pills[0].onReveal();

    sinon.assert.calledOnceWithExactly(revealStub, DevToolsState.State.StateKind.CPU_THROTTLING);
  });

  it('stops listening to state changes when it is hidden', async () => {
    const {widget} = await createWidget();

    widget.detach();

    assert.isFalse(universe.stateManager.hasEventListeners(DevToolsState.State.Events.STATE_CHANGED));
  });

  it('updates visiblePillCount when fewer pills fit', async () => {
    universe.cpuThrottlingManager.setCPUThrottlingRate(4);
    cacheDisabledSetting.set(true);
    // |<-------------------- 210 -------------------->|
    // [pill 100] (8) [pill 100]   (8) [more 24] (8) [reset 50]
    // Space without "more": 210 - 50 - 8 = 152 (< 208 for 2 pills).
    // Space with "more": 152 - 24 - 8 = 120 (fits 1 pill of 100).
    const {view} = await createWidget({
      containerWidth: () => 210,
      containerColumnGap: () => 8,
      pillsColumnGap: () => 8,
      pillWidths: [() => 100, () => 100],
      moreButtonWidth: () => 24,
      resetAllButtonWidth: () => 50,
    });

    assert.strictEqual(view.input.visiblePillCount, 1);
  });

  it('reserves space for the overflow button when pills overflow', async () => {
    universe.cpuThrottlingManager.setCPUThrottlingRate(4);
    cacheDisabledSetting.set(true);
    universe.settings.resolve(SDK.SDKSettings.javaScriptDisabledSettingDescriptor).set(true);
    // |<------------------------- 278 ------------------------->|
    // [pill 100] (8) [pill 100] (8) [pill 100]   (8) [more 24] (8) [reset 50]
    // Space without "more": 278 - 50 - 8 = 220 (fits 2 pills = 208, not 3 = 316).
    // Space with "more": 220 - 24 - 8 = 188 (fits only 1 pill, since 2 need 208).
    const {view} = await createWidget({
      containerWidth: () => 278,
      containerColumnGap: () => 8,
      pillsColumnGap: () => 8,
      pillWidths: [() => 100, () => 100, () => 100],
      moreButtonWidth: () => 24,
      resetAllButtonWidth: () => 50,
    });

    assert.strictEqual(view.input.visiblePillCount, 1);
  });

  it('collapses pills that do not fit into the overflow menu', async () => {
    universe.cpuThrottlingManager.setCPUThrottlingRate(4);
    cacheDisabledSetting.set(true);
    const widget = new StateChangesStatusBarPills(undefined, [universe.stateManager]);
    renderElementIntoDOM(widget, {includeCommonStyles: true, width: 300});
    await widget.updateComplete;

    assert.lengthOf(widget.contentElement.querySelectorAll('.pill:not(.collapsed)'), 1);
    assert.lengthOf(widget.contentElement.querySelectorAll('.pill.collapsed'), 1);
    assert.exists(widget.contentElement.querySelector('devtools-button.more-pills:not(.collapsed)'));
  });

  it('updates visiblePillCount when the widget is resized', async () => {
    universe.cpuThrottlingManager.setCPUThrottlingRate(4);
    cacheDisabledSetting.set(true);
    const widget = new StateChangesStatusBarPills(undefined, [universe.stateManager]);
    renderElementIntoDOM(widget, {includeCommonStyles: true, width: 600});
    await widget.updateComplete;

    assert.lengthOf(widget.contentElement.querySelectorAll('.pill:not(.collapsed)'), 2);

    assert.exists(widget.element.parentElement);
    widget.element.parentElement.style.width = '300px';
    await doubleRaf();
    await widget.updateComplete;

    assert.lengthOf(widget.contentElement.querySelectorAll('.pill:not(.collapsed)'), 1);
    assert.lengthOf(widget.contentElement.querySelectorAll('.pill.collapsed'), 1);
  });

  it('sets showMoreMenuOpen to true when the show more menu opens', async () => {
    const {view} = await createWidget();
    assert.isFalse(view.input.showMoreMenuOpen);

    view.input.onShowMoreMenuOpen();

    assert.isTrue((await view.nextInput).showMoreMenuOpen);
  });

  it('sets showMoreMenuOpen to false when the show more menu closes', async () => {
    const {view} = await createWidget();
    view.input.onShowMoreMenuOpen();
    await view.nextInput;

    view.input.onShowMoreMenuClosed();

    assert.isFalse((await view.nextInput).showMoreMenuOpen);
  });

  it('sets openMenuPillId when a pill menu opens', async () => {
    const {view} = await createWidget();
    assert.isUndefined(view.input.openMenuPillId);

    view.input.onPillMenuOpen?.('cache-disabled');

    assert.strictEqual((await view.nextInput).openMenuPillId, 'cache-disabled');
  });

  it('clears openMenuPillId when a pill menu closes', async () => {
    const {view} = await createWidget();
    view.input.onPillMenuOpen?.('cache-disabled');
    await view.nextInput;

    view.input.onPillMenuClosed?.();

    assert.isUndefined((await view.nextInput).openMenuPillId);
  });

  describe('view', () => {
    function createPill(
        id: string,
        title: string,
        onReset: () => void = sinon.spy(),
        onReveal: () => void = sinon.spy(),
        resetTitle = 'Enable cache',
        ): PanelCommon.StateChangesStatusBarPills.Pill {
      return {
        id,
        title: i18n.i18n.lockedString(title),
        resetTitle: i18n.i18n.lockedString(resetTitle),
        onReveal,
        onReset,
        menuItems: [],
      };
    }

    function renderView(
        pills: PanelCommon.StateChangesStatusBarPills.Pill[],
        onResetAll = sinon.spy(),
        width = 600,
        visiblePillCount = pills.length,
        output: PanelCommon.StateChangesStatusBarPills.ViewOutput = {},
        showMoreMenuOpen = false,
        onShowMoreMenuOpen = sinon.spy(),
        onShowMoreMenuClosed = sinon.spy(),
        ): HTMLElement {
      const target = renderElementIntoDOM(document.createElement('div'), {includeCommonStyles: true, width});
      DEFAULT_VIEW({pills, visiblePillCount, showMoreMenuOpen, onResetAll, onShowMoreMenuOpen, onShowMoreMenuClosed},
                   output, target);
      return target;
    }

    it('renders only the styles when there are no pills', () => {
      const target = renderView([]);

      assert.isNull(target.querySelector(':scope > :not(style)'));
    });

    it('sets the tooltip and accessible name of the reset button', () => {
      const target =
          renderView([createPill('cache-disabled', 'Cache disabled', sinon.spy(), sinon.spy(), 'Enable cache')]);

      const resetButton = target.querySelector<Buttons.Button.Button>('.pill devtools-button');
      assert.exists(resetButton);
      assert.strictEqual(resetButton.title, 'Enable cache');
      assert.strictEqual(resetButton.accessibleLabel, 'Enable cache');
    });

    it('reveals a pill when the user clicks its label without resetting it', () => {
      const onReset = sinon.spy();
      const onReveal = sinon.spy();
      const target = renderView([createPill('cache-disabled', 'Cache disabled', onReset, onReveal)]);

      target.querySelector<HTMLButtonElement>('.pill-label')?.click();

      sinon.assert.calledOnce(onReveal);
      sinon.assert.notCalled(onReset);
    });

    it('resets a pill when the user clicks its reset button', () => {
      const onReset = sinon.spy();
      const onReveal = sinon.spy();
      const target = renderView([createPill('cache-disabled', 'Cache disabled', onReset, onReveal)]);

      target.querySelector<Buttons.Button.Button>('.pill devtools-button')?.click();

      sinon.assert.calledOnce(onReset);
      sinon.assert.notCalled(onReveal);
    });

    it('moves focus to the next pill when resetting a focused pill', () => {
      const secondPill = createPill('cache-disabled', 'Cache disabled');
      const target = renderElementIntoDOM(document.createElement('div'), {includeCommonStyles: true});
      const firstPill = createPill('cpu-throttling', 'CPU (4×)', () => {
        DEFAULT_VIEW({
          pills: [secondPill],
          visiblePillCount: 1,
          showMoreMenuOpen: false,
          onResetAll: sinon.spy(),
          onShowMoreMenuOpen: sinon.spy(),
          onShowMoreMenuClosed: sinon.spy(),
        },
                     {}, target);
      });
      DEFAULT_VIEW({
        pills: [firstPill, secondPill],
        visiblePillCount: 2,
        showMoreMenuOpen: false,
        onResetAll: sinon.spy(),
        onShowMoreMenuOpen: sinon.spy(),
        onShowMoreMenuClosed: sinon.spy(),
      },
                   {}, target);

      const [firstResetButton] = target.querySelectorAll<Buttons.Button.Button>('.pill devtools-button');
      const [, secondPillLabel] = target.querySelectorAll<HTMLButtonElement>('.pill .pill-label');
      firstResetButton.focus();
      firstResetButton.click();

      assert.strictEqual(document.activeElement, secondPillLabel);
    });

    it('moves focus to "Reset all" when resetting the last focused pill', () => {
      const firstPill = createPill('cpu-throttling', 'CPU (4×)');
      const target = renderElementIntoDOM(document.createElement('div'), {includeCommonStyles: true});
      const secondPill = createPill('cache-disabled', 'Cache disabled', () => {
        DEFAULT_VIEW({
          pills: [firstPill],
          visiblePillCount: 1,
          showMoreMenuOpen: false,
          onResetAll: sinon.spy(),
          onShowMoreMenuOpen: sinon.spy(),
          onShowMoreMenuClosed: sinon.spy(),
        },
                     {}, target);
      });
      DEFAULT_VIEW({
        pills: [firstPill, secondPill],
        visiblePillCount: 2,
        showMoreMenuOpen: false,
        onResetAll: sinon.spy(),
        onShowMoreMenuOpen: sinon.spy(),
        onShowMoreMenuClosed: sinon.spy(),
      },
                   {}, target);

      const [, secondButton] = target.querySelectorAll<Buttons.Button.Button>('.pill devtools-button');
      const resetAllButton = target.querySelector<Buttons.Button.Button>('.reset-all');
      secondButton.focus();
      secondButton.click();

      assert.strictEqual(document.activeElement, resetAllButton);
    });

    it('moves focus to "Reset all" when resetting the last visible pill with overflow', () => {
      const secondPill = createPill('cache-disabled', 'Cache disabled');
      const target = renderElementIntoDOM(document.createElement('div'), {includeCommonStyles: true});
      const firstPill = createPill('cpu-throttling', 'CPU (4×)', () => {
        DEFAULT_VIEW({
          pills: [secondPill],
          visiblePillCount: 1,
          showMoreMenuOpen: false,
          onResetAll: sinon.spy(),
          onShowMoreMenuOpen: sinon.spy(),
          onShowMoreMenuClosed: sinon.spy(),
        },
                     {}, target);
      });
      DEFAULT_VIEW({
        pills: [firstPill, secondPill],
        visiblePillCount: 1,
        showMoreMenuOpen: false,
        onResetAll: sinon.spy(),
        onShowMoreMenuOpen: sinon.spy(),
        onShowMoreMenuClosed: sinon.spy(),
      },
                   {}, target);

      const [firstButton] = target.querySelectorAll<Buttons.Button.Button>('.pill devtools-button');
      const resetAllButton = target.querySelector<Buttons.Button.Button>('.reset-all');
      firstButton.focus();
      firstButton.click();

      assert.strictEqual(document.activeElement, resetAllButton);
    });

    it('resets all pills when the user clicks "Reset all"', () => {
      const onResetAll = sinon.spy();
      const target = renderView([createPill('cache-disabled', 'Cache disabled')], onResetAll);

      const resetAllButton = target.querySelector<Buttons.Button.Button>('devtools-button.reset-all');
      assert.exists(resetAllButton);
      assert.strictEqual(resetAllButton.textContent, 'Reset all');
      resetAllButton.click();

      sinon.assert.calledOnce(onResetAll);
    });

    it('logs the pills and the buttons', () => {
      const target = renderView([createPill('cache-disabled', 'Cache disabled')]);

      assert.strictEqual(target.getAttribute('jslog'), 'Section; context: state-changes');
      const pill = target.querySelector('.pill');
      assert.exists(pill);
      assert.strictEqual(pill.getAttribute('jslog'), 'Item; context: cache-disabled');
      assert.strictEqual(pill.querySelector('.pill-label')?.getAttribute('jslog'),
                         'Action; context: reveal; track: click');
      assert.strictEqual(pill.querySelector('devtools-button')?.jslogContext, 'reset');
      assert.strictEqual(target.querySelector<Buttons.Button.Button>('.reset-all')?.jslogContext, 'state-reset-all');
    });

    it('renders the pills at the start and "Reset all" at the end', async () => {
      renderView([createPill('cpu-throttling', 'CPU (4×)'), createPill('cache-disabled', 'Cache disabled')]);

      await assertScreenshot('status_bar/state_changes_pills.png');
    });

    it('returns layout callbacks on output', () => {
      const output: PanelCommon.StateChangesStatusBarPills.ViewOutput = {};
      const pills = [createPill('cpu-throttling', 'CPU (4×)'), createPill('cache-disabled', 'Cache disabled')];

      renderView(pills, sinon.spy(), 300, 1, output);

      assert.strictEqual(output.containerWidth?.(), 300);
      assert.isAbove(output.containerColumnGap?.() ?? 0, 0);
      assert.isAbove(output.pillsColumnGap?.() ?? 0, 0);
      assert.lengthOf(output.pillWidths ?? [], 2);
      assert.isAbove(output.pillWidths?.[0]() ?? 0, 0);
      assert.isAbove(output.moreButtonWidth?.() ?? 0, 0);
      assert.isAbove(output.resetAllButtonWidth?.() ?? 0, 0);
    });

    it('shows collapsed pills as submenus in the overflow menu', async () => {
      const onReset = sinon.spy();
      const onReveal = sinon.spy();
      const onShowMoreMenuOpen = sinon.spy();
      const pills = [
        createPill('cpu-throttling', 'CPU (4×)'),
        createPill('cache-disabled', 'Cache disabled', onReset, onReveal),
      ];
      const target = renderView(pills, sinon.spy(), 300, 1, {}, false, onShowMoreMenuOpen);

      const moreButton = target.querySelector<Buttons.Button.Button>('devtools-button.more-pills:not(.collapsed)');
      assert.exists(moreButton);
      assert.strictEqual(moreButton.title, 'Show more');
      assert.strictEqual(moreButton.accessibleLabel, 'Show more');
      assert.isFalse(moreButton.accessibleExpanded);

      const menu = getMenu(() => moreButton.click());
      sinon.assert.calledOnce(onShowMoreMenuOpen);
      assert.deepEqual(getMenuItemLabels(menu.defaultSection()), ['Cache disabled']);
      const subMenu = findMenuItemWithLabel(menu.defaultSection(), 'Cache disabled');
      assert.instanceOf(subMenu, UI.ContextMenu.SubMenu);
      assert.deepEqual(getMenuItemLabels(subMenu.defaultSection()), ['Inspect', 'Reset']);

      const inspectItem = findMenuItemWithLabel(subMenu.defaultSection(), 'Inspect');
      assert.exists(inspectItem);
      menu.invokeHandler(inspectItem.id());
      sinon.assert.calledOnce(onReveal);
      sinon.assert.notCalled(onReset);

      const resetItem = findMenuItemWithLabel(subMenu.defaultSection(), 'Reset');
      assert.exists(resetItem);
      menu.invokeHandler(resetItem.id());
      sinon.assert.calledOnce(onReset);

      await assertScreenshot('status_bar/state_changes_pills_narrow.png');
    });

    it('marks the overflow button as expanded when showMoreMenuOpen is true', () => {
      const pills = [createPill('cpu-throttling', 'CPU (4×)'), createPill('cache-disabled', 'Cache disabled')];
      const target = renderView(pills, sinon.spy(), 300, 1, {}, true);

      const moreButton = target.querySelector<Buttons.Button.Button>('devtools-button.more-pills:not(.collapsed)');
      assert.exists(moreButton);
      assert.isTrue(moreButton.accessibleExpanded);
    });

    it('opens a context menu with items when clicking a pill with menuItems', () => {
      const onSelectFile = sinon.spy();
      const onReveal = sinon.spy();
      const onPillMenuOpen = sinon.spy();
      const pill = createPill('cache-disabled', 'Overrides (2)', sinon.spy(), onReveal);
      pill.menuItems = [
        {
          title: 'devtools-overrides/www.google.com/index.html',
          jslogContext: 'devtools-override',
          onSelect: onSelectFile,
        },
        {title: 'devtools-overrides/www.google.com/.headers', jslogContext: 'devtools-override', onSelect: sinon.spy()},
      ];
      const target = renderElementIntoDOM(document.createElement('div'), {includeCommonStyles: true});
      DEFAULT_VIEW({
        pills: [pill],
        visiblePillCount: 1,
        showMoreMenuOpen: false,
        onResetAll: sinon.spy(),
        onShowMoreMenuOpen: sinon.spy(),
        onShowMoreMenuClosed: sinon.spy(),
        onPillMenuOpen,
      },
                   {}, target);

      const labelButton = target.querySelector<HTMLButtonElement>('.pill-label');
      assert.isOk(labelButton);
      assert.strictEqual(labelButton.getAttribute('aria-haspopup'), 'menu');
      assert.strictEqual(labelButton.getAttribute('aria-expanded'), 'false');

      const menu = getMenu(() => labelButton.click());
      sinon.assert.calledOnceWithExactly(onPillMenuOpen, 'cache-disabled');
      assert.deepEqual(getMenuItemLabels(menu.defaultSection()), [
        'devtools-overrides/www.google.com/index.html',
        'devtools-overrides/www.google.com/.headers',
      ]);
      assert.isEmpty(getMenuItemLabels(menu.footerSection()));

      const fileItem = findMenuItemWithLabel(menu.defaultSection(), 'devtools-overrides/www.google.com/index.html');
      assert.isOk(fileItem);
      menu.invokeHandler(fileItem.id());
      sinon.assert.calledOnce(onSelectFile);
      sinon.assert.notCalled(onReveal);
    });

    it('marks a pill label as expanded when openMenuPillId matches', () => {
      const pill = createPill('cache-disabled', 'Overrides (1)');
      pill.menuItems = [
        {
          title: 'devtools-overrides/www.google.com/index.html',
          jslogContext: 'devtools-override',
          onSelect: sinon.spy(),
        },
      ];
      const target = renderElementIntoDOM(document.createElement('div'), {includeCommonStyles: true});
      DEFAULT_VIEW({
        pills: [pill],
        visiblePillCount: 1,
        showMoreMenuOpen: false,
        openMenuPillId: 'cache-disabled',
        onResetAll: sinon.spy(),
        onShowMoreMenuOpen: sinon.spy(),
        onShowMoreMenuClosed: sinon.spy(),
      },
                   {}, target);

      assert.strictEqual(target.querySelector('.pill-label')?.getAttribute('aria-expanded'), 'true');
    });

    it('includes pill menuItems above Reset in the overflow submenu', () => {
      const onSelectFile = sinon.spy();
      const onReveal = sinon.spy();
      const onReset = sinon.spy();
      const menuPill = createPill('cache-disabled', 'Overrides (1)', onReset, onReveal);
      menuPill.menuItems = [
        {
          title: 'devtools-overrides/www.google.com/index.html',
          jslogContext: 'devtools-override',
          onSelect: onSelectFile,
        },
      ];
      const target = renderView([createPill('cpu-throttling', 'CPU (4×)'), menuPill], sinon.spy(), 300, 1);

      const moreButton = target.querySelector<Buttons.Button.Button>('devtools-button.more-pills:not(.collapsed)');
      assert.isOk(moreButton);
      const menu = getMenu(() => moreButton.click());
      const subMenu = findMenuItemWithLabel(menu.defaultSection(), 'Overrides (1)');
      assert.instanceOf(subMenu, UI.ContextMenu.SubMenu);
      assert.deepEqual(getMenuItemLabels(subMenu.defaultSection()),
                       ['devtools-overrides/www.google.com/index.html', 'Reset']);
    });

    it('uses each menu item jslogContext in the pill menu', () => {
      const pill = createPill('rendering', 'Rendering (1)');
      pill.menuItems = [
        {
          title: 'prefers-color-scheme: dark',
          jslogContext: 'emulated-css-media-feature-prefers-color-scheme',
          onSelect: sinon.spy(),
        },
      ];
      const target = renderView([pill]);

      const labelButton = target.querySelector<HTMLButtonElement>('.pill-label');
      assert.isOk(labelButton);
      const menu = getMenu(() => labelButton.click());
      const item = findMenuItemWithLabel(menu.defaultSection(), 'prefers-color-scheme: dark');
      assert.isOk(item);
      assert.strictEqual(item.buildDescriptor().jslogContext, 'emulated-css-media-feature-prefers-color-scheme');
    });

    it('uses each menu item jslogContext in the overflow submenu', () => {
      const menuPill = createPill('rendering', 'Rendering (1)');
      menuPill.menuItems = [
        {
          title: 'prefers-color-scheme: dark',
          jslogContext: 'emulated-css-media-feature-prefers-color-scheme',
          onSelect: sinon.spy(),
        },
      ];
      const target = renderView([createPill('cpu-throttling', 'CPU (4×)'), menuPill], sinon.spy(), 300, 1);

      const moreButton = target.querySelector<Buttons.Button.Button>('devtools-button.more-pills:not(.collapsed)');
      assert.isOk(moreButton);
      const menu = getMenu(() => moreButton.click());
      const subMenu = findMenuItemWithLabel(menu.defaultSection(), 'Rendering (1)');
      assert.instanceOf(subMenu, UI.ContextMenu.SubMenu);
      const item = findMenuItemWithLabel(subMenu.defaultSection(), 'prefers-color-scheme: dark');
      assert.isOk(item);
      assert.strictEqual(item.buildDescriptor().jslogContext, 'emulated-css-media-feature-prefers-color-scheme');
    });
  });

  describe('in the status bar', () => {
    setupSettingsHooks();

    beforeEach(() => {
      UI.ViewManager.resetViewRegistration();
    });

    afterEach(() => {
      UI.ViewManager.ViewManager.removeInstance();
      UI.ViewManager.resetViewRegistration();
    });

    function registerStatusBarItem(id: Lowercase<string>, widget: UI.Widget.Widget): void {
      UI.ViewManager.registerViewExtension({
        id,
        location: UI.ViewManager.ViewLocationValues.STATUS_BAR,
        commandPrompt: i18n.i18n.lockedLazyString(id),
        title: i18n.i18n.lockedLazyString(id),
        loadView: async () => widget,
      });
    }

    async function renderStatusBar(): Promise<void> {
      const commentsPill =
          new PanelCommon.CommentsStatusBarPill.CommentsStatusBarPill(undefined, [universe.commentManager]);
      const stateChangesPills = new StateChangesStatusBarPills(undefined, [universe.stateManager]);
      registerStatusBarItem('comments', commentsPill);
      registerStatusBarItem('state-changes', stateChangesPills);
      UI.ViewManager.ViewManager.instance({forceNew: true, universe});

      const statusBar = new UI.StatusBar.StatusBarWidget(undefined);
      renderElementIntoDOM(statusBar, {includeCommonStyles: true, width: 700});
      await statusBar.updateComplete;
      await statusBar.viewsLoadedForTest();
      await Promise.all([commentsPill.updateComplete, stateChangesPills.updateComplete]);
    }

    it('renders after the Comments pill', async () => {
      const {commentManager} = universe;
      commentManager.setAgentAttached(true);
      commentManager.createCommentThread({} as CommentManager.CommentManager.CommentAnchorSignature, 'comment')
          .sendToAgent();
      universe.cpuThrottlingManager.setCPUThrottlingRate(4);
      cacheDisabledSetting.set(true);

      await renderStatusBar();

      await assertScreenshot('status_bar/status_bar_state_changes.png');
    });

    it('renders at the start when the Comments pill is hidden', async () => {
      cacheDisabledSetting.set(true);

      await renderStatusBar();

      await assertScreenshot('status_bar/status_bar_state_changes_without_comments.png');
    });
  });
});

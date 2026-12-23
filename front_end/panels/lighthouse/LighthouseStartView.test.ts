// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as Protocol from '../../generated/protocol.js';
import * as LighthouseModel from '../../models/lighthouse/lighthouse.js';
import {assertNoAxeViolations} from '../../testing/AxeHelpers.js';
import {assertScreenshot, raf, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {MockCDPConnection} from '../../testing/MockCDPConnection.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {beforeEachWithTeardown} from '../../testing/TestTeardown.js';
import {createViewFunctionStub} from '../../testing/ViewFunctionHelpers.js';
import * as UI from '../../ui/legacy/legacy.js';
import * as Lit from '../../ui/lit/lit.js';
import * as SettingsUI from '../../ui/settings/settings.js';

import type * as LighthouseModule from './lighthouse.js';

const {urlString} = Platform.DevToolsPath;

describe('LighthouseStartView accessibility', () => {
  setupLocaleHooks();
  setupRuntimeHooks();
  const env = setupGlobalTestUniverseHooks({
    overrideAutoStartModels: new Set([SDK.ServiceWorkerManager.ServiceWorkerManager]),
  });

  let lighthouse: typeof LighthouseModule;
  let panel: LighthouseModule.LighthousePanel.LighthousePanel|null = null;

  beforeEachWithTeardown(
      async () => {
        lighthouse = await import('./lighthouse.js');
        lighthouse.LighthouseController.clearSettingsCacheForTest();
      },
      async () => {
        panel?.detach(true);
        panel = null;
        for (const target of SDK.TargetManager.TargetManager.instance().targets()) {
          target.dispose('test teardown');
        }
        await UI.Widget.Widget.allUpdatesComplete;
        await raf();
        lighthouse.LighthouseController.clearSettingsCacheForTest();
        LighthouseModel.ReportOriginTracker.ReportOriginTracker.removeInstance();
      });

  async function mountPanelWithStorageResponse(
      usageBreakdown: Protocol.Storage.UsageForType[],
      ): Promise<{
    panel: LighthouseModule.LighthousePanel.LighthousePanel,
    startView: LighthouseModule.LighthouseStartView.StartView,
  }> {
    const connection = new MockCDPConnection();
    connection.setSuccessHandler('ServiceWorker.enable', () => ({}));
    connection.setSuccessHandler('Storage.getUsageAndQuota', params => {
      assert.strictEqual(params.origin, 'https://example.com/');
      return {
        usage: usageBreakdown.reduce((total, entry) => total + entry.usage, 0),
        quota: 200_000_000,
        overrideActive: false,
        usageBreakdown,
      };
    });

    const target = env.universe.createTarget({url: 'https://example.com/', connection});
    target.setInspectedURL(Platform.DevToolsPath.urlString`https://example.com/`);
    const protocolService = new lighthouse.LighthouseProtocolService.ProtocolService();
    const controller = new lighthouse.LighthouseController.LighthouseController(protocolService);
    panel = lighthouse.LighthousePanel.LighthousePanel.instance({forceNew: true, protocolService, controller});
    const pageWarningsChanged = controller.once(lighthouse.LighthouseController.Events.PageWarningsChanged);
    renderElementIntoDOM(panel, {includeCommonStyles: true, width: 800, height: 600});
    assert.instanceOf(panel.element.parentElement, HTMLElement);
    panel.element.parentElement.style.position = 'relative';
    panel.doResize();
    await pageWarningsChanged;
    await panel.updateComplete;
    await UI.Widget.Widget.allUpdatesComplete;
    await raf();

    const startViewHost = panel.contentElement.querySelector('devtools-widget[autofocus]');
    assert.instanceOf(startViewHost, HTMLElement);
    const startView = UI.Widget.Widget.get(startViewHost);
    assert.instanceOf(startView, lighthouse.LighthouseStartView.StartView);

    return {
      panel,
      startView,
    };
  }

  it('has no accessibility violations in the default Lighthouse panel start view', async () => {
    const {panel: mountedPanel, startView} = await mountPanelWithStorageResponse([]);

    assert.isTrue(mountedPanel.isShowing());
    const panelRect = mountedPanel.element.getBoundingClientRect();
    assert.isAbove(panelRect.width, 0);
    assert.isAbove(panelRect.height, 0);

    const toolbarButtons = mountedPanel.contentElement.querySelectorAll<HTMLButtonElement>(
        '.lighthouse-toolbar-container devtools-button');
    assert.lengthOf(toolbarButtons, 3);
    assert.strictEqual(toolbarButtons[0].title, 'Perform an audit…');
    assert.isTrue(toolbarButtons[0].disabled);
    assert.strictEqual(toolbarButtons[1].title, 'Clear all');
    assert.isTrue(toolbarButtons[1].disabled);
    assert.strictEqual(toolbarButtons[2].title, 'Lighthouse settings');
    assert.isFalse(toolbarButtons[2].disabled);

    const reportsSelect = mountedPanel.contentElement.querySelector<HTMLSelectElement>(
        '.lighthouse-toolbar-container select.lighthouse-report');
    assert.instanceOf(reportsSelect, HTMLSelectElement);
    assert.strictEqual(reportsSelect.getAttribute('aria-label'), 'Reports');
    assert.isTrue(reportsSelect.disabled);
    assert.deepEqual([...reportsSelect.options].map(option => option.textContent), ['(new report)']);

    const settingsPane = mountedPanel.contentElement.querySelector<HTMLElement>('.lighthouse-settings-pane');
    assert.instanceOf(settingsPane, HTMLElement);
    assert.isTrue(settingsPane.hasAttribute('hidden'));

    assert.isTrue(startView.isShowing());
    const startViewRect = startView.element.getBoundingClientRect();
    assert.isAbove(startViewRect.width, 0);
    assert.isAbove(startViewRect.height, 0);

    const title = startView.contentElement.querySelector('h1.lighthouse-title');
    assert.instanceOf(title, HTMLHeadingElement);
    assert.strictEqual(title.textContent, 'Generate a Lighthouse report');

    const startButton =
        startView.contentElement.querySelector<HTMLButtonElement>('.lighthouse-start-button-container devtools-button');
    assert.instanceOf(startButton, HTMLElement);
    assert.strictEqual(startButton.textContent, 'Analyze page load');
    assert.isFalse(startButton.disabled);

    const helpText = startView.contentElement.querySelector('.lighthouse-help-text');
    assert.instanceOf(helpText, HTMLElement);
    assert.isTrue(helpText.hasAttribute('hidden'));

    const warningText = startView.contentElement.querySelector('.lighthouse-warning-text');
    assert.instanceOf(warningText, HTMLElement);
    assert.isTrue(warningText.hasAttribute('hidden'));

    const radioGroups = [...startView.contentElement.querySelectorAll('[role="radiogroup"]')];
    assert.deepEqual(
        radioGroups.map(group => group.getAttribute('aria-label')),
        ['Mode', 'Device'],
    );
    assert.deepEqual(
        [...radioGroups[0].querySelectorAll('label.lighthouse-radio')].map(label => label.textContent?.trim()),
        ['Navigation (default)', 'Timespan', 'Snapshot'],
    );
    assert.deepEqual(
        [...radioGroups[1].querySelectorAll('label.lighthouse-radio')].map(label => label.textContent?.trim()),
        ['Mobile', 'Desktop'],
    );

    const legend = startView.contentElement.querySelector('fieldset legend');
    assert.instanceOf(legend, HTMLLegendElement);
    assert.strictEqual(legend.textContent, 'Categories');

    const categoryCheckboxes =
        [...startView.contentElement.querySelectorAll('.lighthouse-launcher-row devtools-checkbox')];
    assert.deepEqual(
        categoryCheckboxes.map(checkbox => checkbox.textContent),
        ['Performance', 'Accessibility', 'Best practices', 'SEO', 'Agentic browsing'],
    );

    await assertNoAxeViolations(mountedPanel.contentElement);
  });

  it('has no accessibility violations with the settings pane expanded and storage warning shown', async () => {
    const {panel: mountedPanel, startView} = await mountPanelWithStorageResponse([
      {storageType: Protocol.Storage.StorageType.Indexeddb, usage: 1024},
    ]);

    const settingsButton = mountedPanel.contentElement.querySelector<HTMLElement>(
        '.lighthouse-toolbar-container devtools-button[title="Lighthouse settings"]',
    );
    assert.instanceOf(settingsButton, HTMLElement);
    settingsButton.click();
    await mountedPanel.updateComplete;
    await UI.Widget.Widget.allUpdatesComplete;
    await raf();

    const settingsPane = mountedPanel.contentElement.querySelector<HTMLElement>('.lighthouse-settings-pane');
    assert.instanceOf(settingsPane, HTMLElement);
    assert.isFalse(settingsPane.hasAttribute('hidden'));
    assert.isAbove(settingsPane.getBoundingClientRect().height, 0);

    const throttlingSelect = settingsPane.querySelector<HTMLSelectElement>('select[aria-label="Throttling method"]');
    assert.instanceOf(throttlingSelect, HTMLSelectElement);
    assert.strictEqual(throttlingSelect.value, 'simulate');
    assert.deepEqual(
        [...throttlingSelect.options].map(option => option.textContent),
        ['Simulated throttling (default)', 'DevTools throttling (advanced)'],
    );

    const settingsCheckboxes = [...settingsPane.querySelectorAll('.lighthouse-settings-toolbar devtools-checkbox')];
    assert.deepEqual(
        settingsCheckboxes.map(checkbox => checkbox.textContent),
        ['Clear storage', 'Enable JS sampling'],
    );

    const warningText = startView.contentElement.querySelector('.lighthouse-warning-text');
    assert.instanceOf(warningText, HTMLElement);
    assert.isFalse(warningText.hasAttribute('hidden'));
    assert.isAbove(warningText.getBoundingClientRect().height, 0);
    assert.strictEqual(
        warningText.textContent,
        'There may be stored data affecting loading performance in this location: IndexedDB. ' +
            'Audit this page in an incognito window to stop those resources from affecting your scores.',
    );

    await assertNoAxeViolations(mountedPanel.contentElement);
  });
});

describe('LighthouseStartView', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  let lighthouse: typeof LighthouseModule;

  beforeEach(async () => {
    lighthouse = await import('./lighthouse.js');
    lighthouse.LighthouseController.clearSettingsCacheForTest();
  });

  it('renders correctly', async () => {
    const view = new lighthouse.LighthouseStartView.StartView();
    renderElementIntoDOM(view, {includeCommonStyles: true});
    await UI.Widget.Widget.allUpdatesComplete;
    await raf();
    (document.activeElement as HTMLElement | null)?.blur();

    await assertScreenshot('lighthouse/LighthouseStartView.png');
  });

  it('renders the title as a level-1 heading for accessibility', async () => {
    const view = new lighthouse.LighthouseStartView.StartView();
    renderElementIntoDOM(view);
    await view.updateComplete;

    const heading = view.contentElement.querySelector('h1.lighthouse-title');
    assert.isOk(heading);
    assert.strictEqual(heading.textContent?.trim(), 'Generate a Lighthouse report');
  });

  describe('presenter', () => {
    async function createPresenter(mode = 'navigation', width?: number) {
      const view = createViewFunctionStub(lighthouse.LighthouseStartView.StartView);
      const startView = new lighthouse.LighthouseStartView.StartView(undefined, view);
      startView.mode = mode;
      renderElementIntoDOM(startView, {width});
      const input = await view.nextInput;
      return {view, input, startView};
    }

    it('passes the runtime settings and categories for navigation mode', async () => {
      const {input} = await createPresenter();

      assert.strictEqual(input.startButtonLabel, 'Analyze page load');
      assert.isTrue(input.startButtonEnabled);
      assert.isNull(input.unauditableExplanation);
      assert.isNull(input.warningText);
      assert.strictEqual(input.modeSetting.label, 'Mode');
      assert.strictEqual(input.modeSetting.setting.name, 'lighthouse.mode');
      assert.deepEqual(input.modeSetting.options.map(option => option.value), ['navigation', 'timespan', 'snapshot']);
      assert.strictEqual(input.modeSetting.learnMore,
                         urlString`https://github.com/GoogleChrome/lighthouse/blob/HEAD/docs/user-flows.md`);
      assert.strictEqual(input.deviceTypeSetting.label, 'Device');
      assert.strictEqual(input.deviceTypeSetting.setting.name, 'lighthouse.device-type');
      assert.deepEqual(input.deviceTypeSetting.options.map(option => option.value), ['mobile', 'desktop']);
      assert.isUndefined(input.deviceTypeSetting.learnMore);
      assert.deepEqual(input.categories.map(category => [category.configID, category.supported]), [
        ['performance', true],
        ['accessibility', true],
        ['best-practices', true],
        ['seo', true],
        ['agentic-browsing', true],
      ]);
    });

    it('marks categories that the timespan mode does not support as unsupported', async () => {
      const {input} = await createPresenter('timespan');

      assert.strictEqual(input.startButtonLabel, 'Start timespan');
      assert.deepEqual(input.categories.map(category => [category.configID, category.supported]), [
        ['performance', true],
        ['accessibility', false],
        ['best-practices', true],
        ['seo', false],
        ['agentic-browsing', false],
      ]);
    });

    it('uses the snapshot label in snapshot mode', async () => {
      const {input} = await createPresenter('snapshot');

      assert.strictEqual(input.startButtonLabel, 'Analyze page state');
    });

    it('calls onStart when the start button is clicked', async () => {
      const {input, startView} = await createPresenter();
      const onStart = sinon.stub();
      startView.onStart = onStart;

      input.onStart();

      sinon.assert.calledOnce(onStart);
    });

    it('passes the start button enabled state', async () => {
      const {view, startView} = await createPresenter();
      startView.startButtonEnabled = false;
      assert.isFalse((await view.nextInput).startButtonEnabled);
    });

    it('passes the unauditable explanation', async () => {
      const {view, startView} = await createPresenter();
      startView.unauditableExplanation = 'Can only audit pages on HTTP or HTTPS.';
      assert.strictEqual((await view.nextInput).unauditableExplanation, 'Can only audit pages on HTTP or HTTPS.');
    });

    it('passes the warning text', async () => {
      const {view, startView} = await createPresenter();
      startView.warningText = 'There may be stored data affecting loading performance.';
      assert.strictEqual((await view.nextInput).warningText, 'There may be stored data affecting loading performance.');
    });

    it('focuses the autofocus start button when focus is called after update', async () => {
      const startView = new lighthouse.LighthouseStartView.StartView();
      renderElementIntoDOM(startView);
      await startView.updateComplete;
      const button = startView.contentElement.querySelector('.lighthouse-start-button-container devtools-button');
      assert.instanceOf(button, HTMLElement);
      const focus = sinon.spy(button, 'focus');

      startView.focus();

      sinon.assert.calledOnce(focus);
    });

    it('uses the narrow layout when the widget is narrower than 500px', async () => {
      const {input} = await createPresenter('navigation', 400);

      assert.strictEqual(input.layout, lighthouse.LighthouseStartView.Layout.NARROW);
    });

    it('uses the default layout when resized between 500px and 800px wide', async () => {
      const {view, startView, input} = await createPresenter('navigation', 400);
      assert.strictEqual(input.layout, lighthouse.LighthouseStartView.Layout.NARROW);

      assert.instanceOf(startView.element.parentElement, HTMLElement);
      startView.element.parentElement.style.width = '600px';
      startView.onResize();

      assert.strictEqual((await view.nextInput).layout, lighthouse.LighthouseStartView.Layout.DEFAULT);
    });

    it('uses the wide layout when the widget is wider than 800px', async () => {
      const {input} = await createPresenter('navigation', 900);

      assert.strictEqual(input.layout, lighthouse.LighthouseStartView.Layout.WIDE);
    });

    it('re-renders when the mode changes', async () => {
      const {view, startView} = await createPresenter();

      startView.mode = 'timespan';
      const input = await view.nextInput;

      assert.strictEqual(input.startButtonLabel, 'Start timespan');
      assert.isFalse(input.categories.find(category => category.configID === 'seo')?.supported);
    });
  });

  describe('view', () => {
    function createInput(overrides: Partial<LighthouseModule.LighthouseStartView.ViewInput> = {}):
        LighthouseModule.LighthouseStartView.ViewInput {
      const settings = Common.Settings.Settings.instance();
      return {
        layout: lighthouse.LighthouseStartView.Layout.DEFAULT,
        modeSetting: {
          label: 'Mode' as Platform.UIString.LocalizedString,
          setting: settings.createSetting('test-mode', 'navigation', Common.Settings.SettingStorageType.LOCAL),
          description: 'Mode description' as Platform.UIString.LocalizedString,
          options: [
            {value: 'navigation', label: () => 'Navigation' as Platform.UIString.LocalizedString},
            {value: 'snapshot', label: () => 'Snapshot' as Platform.UIString.LocalizedString},
          ],
          learnMore: urlString`https://example.com/mode`,
        },
        deviceTypeSetting: {
          label: 'Device' as Platform.UIString.LocalizedString,
          setting: settings.createSetting('test-device', 'mobile', Common.Settings.SettingStorageType.LOCAL),
          description: 'Device description' as Platform.UIString.LocalizedString,
          options: [
            {value: 'mobile', label: () => 'Mobile' as Platform.UIString.LocalizedString},
            {value: 'desktop', label: () => 'Desktop' as Platform.UIString.LocalizedString},
          ],
        },
        categories: [
          {
            configID: 'performance',
            setting: settings.createSetting('test-perf', true, Common.Settings.SettingStorageType.LOCAL),
            title: 'Performance' as Platform.UIString.LocalizedString,
            description: 'Performance description' as Platform.UIString.LocalizedString,
            supported: true,
          },
          {
            configID: 'seo',
            setting: settings.createSetting('test-seo', false, Common.Settings.SettingStorageType.LOCAL),
            title: 'SEO' as Platform.UIString.LocalizedString,
            description: 'SEO description' as Platform.UIString.LocalizedString,
            supported: false,
          },
        ],
        startButtonLabel: 'Analyze page load' as Platform.UIString.LocalizedString,
        startButtonEnabled: true,
        unauditableExplanation: null,
        warningText: null,
        onStart: sinon.stub(),
        ...overrides,
      };
    }

    function renderView(input: LighthouseModule.LighthouseStartView.ViewInput): HTMLElement {
      const target = document.createElement('div');
      renderElementIntoDOM(target);
      lighthouse.LighthouseStartView.DEFAULT_VIEW(input, undefined, target);
      return target;
    }

    it('renders the start button with its label and autofocus', () => {
      const input = createInput();
      const target = renderView(input);

      const button = target.querySelector('.lighthouse-start-button-container devtools-button');
      assert.instanceOf(button, HTMLElement);
      assert.strictEqual(button.textContent, 'Analyze page load');
      assert.isFalse((button as HTMLButtonElement).disabled);
      assert.isTrue(button.hasAttribute('autofocus'));
    });

    it('calls onStart when the start button is clicked', () => {
      const input = createInput();
      const target = renderView(input);

      const button = target.querySelector<HTMLElement>('.lighthouse-start-button-container devtools-button');
      button?.click();
      sinon.assert.calledOnce(input.onStart as sinon.SinonStub);
    });

    it('disables the start button and shows the unauditable explanation', () => {
      const target = renderView(createInput({
        startButtonEnabled: false,
        unauditableExplanation: 'Can only audit pages on HTTP or HTTPS.',
      }));

      const button = target.querySelector('.lighthouse-start-button-container devtools-button');
      assert.isTrue((button as HTMLButtonElement).disabled);
      assert.isFalse(button?.hasAttribute('autofocus'));
      const helpText = target.querySelector('.lighthouse-help-text');
      assert.isOk(helpText);
      assert.isFalse(helpText.hasAttribute('hidden'));
      assert.strictEqual(helpText.textContent, 'Can only audit pages on HTTP or HTTPS.');
    });

    it('hides the help text when the start button is enabled', () => {
      const target = renderView(createInput());

      const helpText = target.querySelector('.lighthouse-help-text');
      assert.isOk(helpText);
      assert.isTrue(helpText.hasAttribute('hidden'));
      assert.strictEqual(helpText.textContent, '');
    });

    it('hides the warning text when there is no warning', () => {
      const target = renderView(createInput());

      const warningText = target.querySelector('.lighthouse-warning-text');
      assert.isOk(warningText);
      assert.isTrue(warningText.hasAttribute('hidden'));
      assert.strictEqual(warningText.textContent, '');
    });

    it('shows the warning text when warningText is provided', () => {
      const target = renderView(createInput({warningText: 'There may be stored data affecting loading performance.'}));

      const warningText = target.querySelector('.lighthouse-warning-text');
      assert.isOk(warningText);
      assert.isFalse(warningText.hasAttribute('hidden'));
      assert.strictEqual(warningText.textContent, 'There may be stored data affecting loading performance.');
    });

    it('uses a vertical header and narrow options in the narrow layout', () => {
      const target = renderView(createInput({layout: lighthouse.LighthouseStartView.Layout.NARROW}));

      const header = target.querySelector('.lighthouse-start-view header');
      assert.isOk(header);
      assert.deepEqual([...header.classList], ['vbox']);
      const options = target.querySelector('.lighthouse-options');
      assert.isOk(options);
      assert.deepEqual([...options.classList], ['lighthouse-options', 'hbox', 'narrow']);
    });

    it('uses a horizontal header and wide options in the wide layout', () => {
      const target = renderView(createInput({layout: lighthouse.LighthouseStartView.Layout.WIDE}));

      const header = target.querySelector('.lighthouse-start-view header');
      assert.isOk(header);
      assert.deepEqual([...header.classList], ['hbox']);
      const options = target.querySelector('.lighthouse-options');
      assert.isOk(options);
      assert.deepEqual([...options.classList], ['lighthouse-options', 'hbox', 'wide']);
    });

    it('renders a checkbox per category and disables unsupported categories', () => {
      const target = renderView(createInput());

      const checkboxes = [...target.querySelectorAll('.lighthouse-launcher-row devtools-checkbox')];
      assert.deepEqual(checkboxes.map(checkbox => checkbox.getAttribute('data-lh-category')), ['performance', 'seo']);
      assert.deepEqual(checkboxes.map(checkbox => checkbox.textContent), ['Performance', 'SEO']);
      assert.deepEqual(checkboxes.map(checkbox => checkbox.getAttribute('title')), [
        'Performance description',
        'SEO description',
      ]);
      const [performance, seo] = checkboxes as UI.UIUtils.CheckboxLabel[];
      assert.isTrue(performance.checked);
      assert.isFalse(performance.disabled);
      assert.isFalse(performance.indeterminate);
      assert.isTrue(seo.disabled);
      assert.isTrue(seo.indeterminate);
    });

    it('renders the mode and device settings as RadioSetting widgets', async () => {
      const input = createInput();
      const target = renderView(input);
      await UI.Widget.Widget.allUpdatesComplete;

      const labels = [...target.querySelectorAll('.lighthouse-form-elements > .lighthouse-form-section-label')];
      assert.deepEqual(labels.map(label => label.textContent), ['ModeLearn more', 'Device']);
      const link = labels[0].querySelector('devtools-link');
      assert.isOk(link);
      assert.strictEqual(link.getAttribute('href'), 'https://example.com/mode');
      assert.strictEqual(link.getAttribute('jslogcontext'), 'learn-more');

      const widgets = [...target.querySelectorAll<UI.Widget.WidgetElement<UI.Widget.Widget>>(
          '.lighthouse-form-elements > devtools-widget')];
      assert.lengthOf(widgets, 2);
      assert.instanceOf(widgets[0].getWidget(), lighthouse.RadioSetting.RadioSetting);
      assert.instanceOf(widgets[1].getWidget(), lighthouse.RadioSetting.RadioSetting);
      assert.strictEqual(widgets[0].getAttribute('aria-label'), 'Mode');
      assert.strictEqual(widgets[1].getAttribute('aria-label'), 'Device');
      const checkedValues = widgets.map(widget => widget.querySelector<HTMLInputElement>('input:checked')?.value);
      assert.deepEqual(checkedValues, ['navigation', 'mobile']);
    });
  });

  describe('renderSettingsToolbar', () => {
    it('builds checkbox and dropdown inputs from runtime settings', () => {
      const checkboxes = lighthouse.LighthouseStartView.TOOLBAR_CHECKBOX_SETTINGS.map(
          lighthouse.LighthouseStartView.getToolbarCheckboxInput);
      assert.deepEqual(checkboxes.map(c => c.setting.name), [
        'lighthouse.clear-storage',
        'lighthouse.enable-sampling',
      ]);
      const [throttling] = lighthouse.LighthouseStartView.TOOLBAR_DROPDOWN_SETTINGS.map(
          lighthouse.LighthouseStartView.getToolbarDropdownInput);
      assert.strictEqual(throttling.name, 'lighthouse.throttling');
      assert.deepEqual(throttling.options.map(o => o.value), ['simulate', 'devtools']);
      throttling.onChange('devtools');
      assert.strictEqual(
          Common.Settings.Settings.instance().resolve(SettingsUI.LighthouseSettings.throttlingSettingDescriptor).get(),
          'devtools');
    });

    it('renders checkboxes, dropdown options, and learn-more links in a toolbar', () => {
      const settings = Common.Settings.Settings.instance();
      const onChange = sinon.stub();
      const container = document.createElement('div');
      renderElementIntoDOM(container);
      Lit.render(
          lighthouse.LighthouseStartView.renderSettingsToolbar(
              [{
                setting: settings.createSetting('test-clear-storage', true, Common.Settings.SettingStorageType.LOCAL),
                title: 'Clear storage' as Platform.UIString.LocalizedString,
                description: 'Clear storage description' as Platform.UIString.LocalizedString,
              }],
              [{
                name: 'test-throttling',
                title: 'Throttling method' as Platform.UIString.LocalizedString,
                description: 'Throttling description' as Platform.UIString.LocalizedString,
                options: [
                  {label: 'Simulated' as Platform.UIString.LocalizedString, value: 'simulate'},
                  {label: 'DevTools' as Platform.UIString.LocalizedString, value: 'devtools'},
                ],
                value: 'devtools',
                learnMore: urlString`https://example.com/throttling`,
                onChange,
              }],
              ),
          container);

      const toolbar = container.querySelector('devtools-toolbar');
      assert.isOk(toolbar);
      assert.isTrue(toolbar.classList.contains('lighthouse-settings-toolbar'));
      const checkbox = toolbar.querySelector<UI.UIUtils.CheckboxLabel>('devtools-checkbox');
      assert.isOk(checkbox);
      assert.strictEqual(checkbox.textContent?.trim(), 'Clear storage');
      assert.isTrue(checkbox.checked);
      const select = toolbar.querySelector('select');
      assert.isOk(select);
      assert.strictEqual(select.getAttribute('aria-label'), 'Throttling method');
      assert.strictEqual(select.getAttribute('title'), 'Throttling description');
      assert.strictEqual(select.value, 'devtools');
      assert.strictEqual(toolbar.querySelector('devtools-link')?.getAttribute('href'),
                         'https://example.com/throttling');
      select.value = 'simulate';
      select.dispatchEvent(new Event('change'));
      sinon.assert.calledOnceWithExactly(onChange, 'simulate');
    });
  });
});

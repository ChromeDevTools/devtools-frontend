// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import * as Platform from '../../core/platform/platform.js';
import {assertScreenshot, raf, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {createViewFunctionStub} from '../../testing/ViewFunctionHelpers.js';
import * as UI from '../../ui/legacy/legacy.js';
import * as SettingsUI from '../../ui/settings/settings.js';

import type * as LighthouseModule from './lighthouse.js';

const {urlString} = Platform.DevToolsPath;

describe('LighthouseStartView', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  let lighthouse: typeof LighthouseModule;

  beforeEach(async () => {
    lighthouse = await import('./lighthouse.js');
    lighthouse.LighthouseController.clearSettingsCacheForTest();
  });

  function createController(mode = 'navigation'):
      sinon.SinonStubbedInstance<LighthouseModule.LighthouseController.LighthouseController> {
    const controller = sinon.createStubInstance(lighthouse.LighthouseController.LighthouseController);
    controller.getFlags.returns({formFactor: undefined, mode});
    return controller;
  }

  function createPanel(): sinon.SinonStubbedInstance<LighthouseModule.LighthousePanel.LighthousePanel> {
    const panel = sinon.createStubInstance(lighthouse.LighthousePanel.LighthousePanel);
    panel.handleTimespanStart.resolves();
    panel.handleCompleteRun.resolves({status: 'cancelled'});
    return panel;
  }

  function createStartView(): LighthouseModule.LighthouseStartView.StartView {
    return new lighthouse.LighthouseStartView.StartView(createController(), createPanel());
  }

  it('renders correctly', async () => {
    const view = createStartView();
    renderElementIntoDOM(view, {includeCommonStyles: true});
    await UI.Widget.Widget.allUpdatesComplete;
    await raf();
    (document.activeElement as HTMLElement | null)?.blur();

    await assertScreenshot('lighthouse/LighthouseStartView.png');
  });

  it('renders the title as a level-1 heading for accessibility', async () => {
    const view = createStartView();
    renderElementIntoDOM(view);
    await view.updateComplete;

    const heading = view.contentElement.querySelector('h1.lighthouse-title');
    assert.isOk(heading);
    assert.strictEqual(heading.textContent?.trim(), 'Generate a Lighthouse report');
  });

  describe('presenter', () => {
    async function createPresenter(mode = 'navigation', width?: number) {
      const view = createViewFunctionStub(lighthouse.LighthouseStartView.StartView);
      const panel = createPanel();
      const controller = createController(mode);
      const recomputePageAuditability = controller.recomputePageAuditability;
      const startView = new lighthouse.LighthouseStartView.StartView(controller, panel, view);
      renderElementIntoDOM(startView, {width});
      const input = await view.nextInput;
      return {view, input, panel, startView, recomputePageAuditability};
    }

    it('passes the runtime settings and categories for navigation mode', async () => {
      const {input, recomputePageAuditability} = await createPresenter();

      sinon.assert.calledOnce(recomputePageAuditability);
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

    it('starts a timespan in timespan mode', async () => {
      const {input, panel} = await createPresenter('timespan');

      input.onStart();

      sinon.assert.calledOnce(panel.handleTimespanStart);
      sinon.assert.notCalled(panel.handleCompleteRun);
    });

    it('starts a complete run in snapshot mode', async () => {
      const {input, panel} = await createPresenter('snapshot');

      assert.strictEqual(input.startButtonLabel, 'Analyze page state');
      input.onStart();

      sinon.assert.calledOnce(panel.handleCompleteRun);
      sinon.assert.notCalled(panel.handleTimespanStart);
    });

    it('starts a complete run in navigation mode', async () => {
      const {input, panel} = await createPresenter('navigation');

      input.onStart();

      sinon.assert.calledOnce(panel.handleCompleteRun);
      sinon.assert.notCalled(panel.handleTimespanStart);
    });

    it('passes the start button enabled state', async () => {
      const {view, startView} = await createPresenter();
      startView.setStartButtonEnabled(false);
      assert.isFalse((await view.nextInput).startButtonEnabled);
    });

    it('passes the unauditable explanation', async () => {
      const {view, startView} = await createPresenter();
      startView.setUnauditableExplanation('Can only audit pages on HTTP or HTTPS.');
      assert.strictEqual((await view.nextInput).unauditableExplanation, 'Can only audit pages on HTTP or HTTPS.');
    });

    it('passes the warning text', async () => {
      const {view, startView} = await createPresenter();
      startView.setWarningText('There may be stored data affecting loading performance.');
      assert.strictEqual((await view.nextInput).warningText, 'There may be stored data affecting loading performance.');
    });

    it('focuses the autofocus start button when focus is called after update', async () => {
      const startView = createStartView();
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

    it('re-renders when refreshed', async () => {
      const {view, startView} = await createPresenter();

      startView.refresh();

      assert.strictEqual((await view.nextInput).startButtonLabel, 'Analyze page load');
    });

    it('updates settingsToolbar on throttling changes while shown and stops after detach', async () => {
      const throttlingSetting =
          Common.Settings.Settings.instance().resolve(SettingsUI.LighthouseSettings.throttlingSettingDescriptor);
      throttlingSetting.set('simulate');
      const {startView} = await createPresenter();
      const select = startView.settingsToolbar().querySelector('select');
      assert.instanceOf(select, HTMLSelectElement);
      assert.strictEqual(select.value, 'simulate');

      throttlingSetting.set('devtools');
      assert.strictEqual(select.value, 'devtools');

      startView.detach();
      throttlingSetting.set('simulate');
      assert.strictEqual(select.value, 'devtools');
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

  describe('renderSettingsToolbarInto', () => {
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
      const toolbar = document.createElement('devtools-toolbar');
      renderElementIntoDOM(toolbar);
      lighthouse.LighthouseStartView.renderSettingsToolbarInto({
        checkboxes: [{
          setting: settings.createSetting('test-clear-storage', true, Common.Settings.SettingStorageType.LOCAL),
          title: 'Clear storage' as Platform.UIString.LocalizedString,
          description: 'Clear storage description' as Platform.UIString.LocalizedString,
        }],
        dropdowns: [{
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
      },
                                                               undefined, toolbar);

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

// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import * as Platform from '../../core/platform/platform.js';
import {assertScreenshot, raf, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {describeWithEnvironment} from '../../testing/EnvironmentHelpers.js';
import * as UI from '../../ui/legacy/legacy.js';
import * as SettingsUI from '../../ui/settings/settings.js';

import type * as LighthouseModule from './lighthouse.js';

const {urlString} = Platform.DevToolsPath;

describeWithEnvironment('LighthouseStartView', () => {
  let lighthouse: typeof LighthouseModule;

  beforeEach(async () => {
    lighthouse = await import('./lighthouse.js');
    lighthouse.LighthouseController.clearSettingsCacheForTest();
  });

  function createStartView(): LighthouseModule.LighthouseStartView.StartView {
    const controller = {
      getFlags: () => ({mode: 'navigation'}),
      recomputePageAuditability: () => {},
    } as unknown as LighthouseModule.LighthouseController.LighthouseController;

    const panel = {
      handleTimespanStart: () => {},
      handleCompleteRun: () => {},
    } as unknown as LighthouseModule.LighthousePanel.LighthousePanel;

    return new lighthouse.LighthouseStartView.StartView(controller, panel);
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

    it('disables the start button and shows the unauditable explanation when disabled', () => {
      const target = renderView(createInput({
        startButtonEnabled: false,
        unauditableExplanation: 'Cannot audit this page',
      }));

      const button = target.querySelector<HTMLButtonElement>('.lighthouse-start-button-container devtools-button');
      assert.exists(button);
      assert.isTrue(button.disabled);
      assert.isFalse(button.hasAttribute('autofocus'));
      const helpText = target.querySelector<HTMLElement>('.lighthouse-help-text');
      assert.exists(helpText);
      assert.isFalse(helpText.hidden);
      assert.strictEqual(helpText.textContent?.trim(), 'Cannot audit this page');
    });

    it('shows the warning text banner when warningText is present', () => {
      const target = renderView(createInput({warningText: 'Storage quota warning'}));

      const warningText = target.querySelector<HTMLElement>('.lighthouse-warning-text');
      assert.exists(warningText);
      assert.isFalse(warningText.hidden);
      assert.strictEqual(warningText.textContent?.trim(), 'Storage quota warning');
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

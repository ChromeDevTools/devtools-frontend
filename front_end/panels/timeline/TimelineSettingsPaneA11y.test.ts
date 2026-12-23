// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import * as Common from '../../core/common/common.js';
import {assertNoAxeViolations} from '../../testing/AxeHelpers.js';
import {doubleRaf, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import * as UI from '../../ui/legacy/legacy.js';
import * as SettingsUI from '../../ui/settings/settings.js';

import * as Timeline from './timeline.js';
import timelinePanelStyles from './timelinePanel.css.js';

interface ExpectedCheckbox {
  label: string;
  tooltip: string;
  checked: boolean;
  disabled: boolean;
}

function assertPositiveBounds(element: Element, description: string): void {
  const rect = element.getBoundingClientRect();
  assert.isAbove(rect.width, 0, `${description} must have non-zero width`);
  assert.isAbove(rect.height, 0, `${description} must have non-zero height`);
}

function assertSettingsCheckboxes(pane: Element, expectedCheckboxes: ExpectedCheckbox[]): void {
  const checkboxes = [...pane.querySelectorAll<UI.UIUtils.CheckboxLabel>('devtools-checkbox')];
  assert.lengthOf(checkboxes, expectedCheckboxes.length);
  checkboxes.forEach((checkbox, index) => {
    const expected = expectedCheckboxes[index];
    assertPositiveBounds(checkbox, `checkbox "${expected.label}"`);
    assert.strictEqual(checkbox.textContent?.trim(), expected.label);
    assert.strictEqual(checkbox.ariaLabel, expected.label);
    assert.strictEqual(checkbox.title, expected.tooltip);
    assert.strictEqual(checkbox.checked, expected.checked, `checked state for "${expected.label}"`);
    assert.strictEqual(checkbox.disabled, expected.disabled, `disabled state for "${expected.label}"`);
  });
}

describe('TimelinePanel settings pane accessibility', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();

  async function renderSettingsPane(overrides: Partial<Timeline.TimelinePanel.SettingsPaneViewInput> = {}): Promise<{
    container: HTMLElement,
    pane: HTMLElement,
    selects: HTMLSelectElement[],
  }> {
    const settings = Common.Settings.Settings.instance();
    const captureSelectorStatsSetting =
        settings.resolve(SettingsUI.TimelineSettings.timelineCaptureSelectorStatsSettingDescriptor);
    const captureLayersAndPicturesSetting =
        settings.resolve(SettingsUI.TimelineSettings.timelineCaptureLayersAndPicturesSettingDescriptor);
    const disableCaptureJSProfileSetting =
        settings.resolve(SettingsUI.TimelineSettings.timelineDisableJsSamplingSettingDescriptor);
    const thirdPartyTracksSetting =
        settings.resolve(SettingsUI.TimelineSettings.timelineShowExtensionDataSettingDescriptor);
    const noop = (): void => {};

    const container = document.createElement('div');
    renderElementIntoDOM(container, {
      includeCommonStyles: true,
      extraStyles: [timelinePanelStyles],
      width: 800,
      height: 600,
    });

    const output: Timeline.TimelinePanel.SettingsPaneViewOutput = {};
    Timeline.TimelinePanel.DEFAULT_SETTINGS_PANE_VIEW(
        {
          isNode: false,
          canRecord: true,
          uiControlsEnabled: true,
          showSettingsPane: true,
          showScreenshots: true,
          captureSelectorStatsSetting,
          captureSelectorStatsTitle: 'Enable CSS selector stats (slow)',
          captureLayersAndPicturesSetting,
          captureLayersAndPicturesTitle: 'Enable advanced paint instrumentation (slow)',
          disableCaptureJSProfileSetting,
          disableCaptureJSProfileTitle: 'Disable JavaScript samples',
          screenshotCaptureModeTitle: 'Screenshot capture',
          selectedScreenshotCaptureMode: '250-1800',
          thirdPartyTracksSetting,
          thirdPartyTracksTitle: 'Show custom tracks',
          onScreenshotPresetChange: noop,
          onLoadFromFile: noop,
          ...overrides,
        },
        output,
        container,
    );

    await UI.Widget.Widget.allUpdatesComplete;
    await doubleRaf();

    const pane = container.querySelector<HTMLElement>('.timeline-settings-pane');
    assert.isOk(pane);
    assert.isFalse(pane.hidden);
    assert.strictEqual(getComputedStyle(pane).display, 'grid');
    assertPositiveBounds(pane, 'capture settings pane');
    assert.isFunction(output.openFileSelector);
    assert.isFunction(output.focusAndHighlightCPUThrottling);

    const selects = [...pane.querySelectorAll('select')];
    assert.lengthOf(selects, 3);
    assertPositiveBounds(selects[0], 'CPU throttling selector');
    assert.strictEqual(selects[0].getAttribute('aria-label'), 'CPU throttling: No throttling');
    assert.isFalse(selects[0].disabled);
    assertPositiveBounds(selects[1], 'network throttling selector');
    assert.strictEqual(selects[1].getAttribute('aria-label'), 'Network:');
    assert.isFalse(selects[1].disabled);

    const link = pane.querySelector('devtools-link');
    assert.isOk(link);
    assertPositiveBounds(link, 'extension data learn more link');
    assert.strictEqual(link.getAttribute('role'), 'link');
    assert.strictEqual(link.getAttribute('tabindex'), '0');
    assert.strictEqual(link.getAttribute('href'), 'https://developer.chrome.com/docs/devtools/performance/extension');
    assert.strictEqual(link.textContent?.trim(), 'Learn more');

    const fileInput = container.querySelector<HTMLInputElement>('input[type="file"]');
    assert.isOk(fileInput);
    assert.isTrue(fileInput.hidden);
    assert.strictEqual(fileInput.tabIndex, -1);
    assert.strictEqual(fileInput.accept, '.json,.gz,.gzip,.cpuprofile');

    return {container, pane, selects};
  }

  it('has no axe violations when the capture settings pane is open with screenshots enabled', async () => {
    const settings = Common.Settings.Settings.instance();
    settings.resolve(SettingsUI.TimelineSettings.timelineCaptureSelectorStatsSettingDescriptor).set(true);
    settings.resolve(SettingsUI.TimelineSettings.timelineCaptureLayersAndPicturesSettingDescriptor).set(false);
    settings.resolve(SettingsUI.TimelineSettings.timelineDisableJsSamplingSettingDescriptor).set(true);
    settings.resolve(SettingsUI.TimelineSettings.timelineShowExtensionDataSettingDescriptor).set(true);

    const {container, pane, selects} = await renderSettingsPane({
      showScreenshots: true,
      selectedScreenshotCaptureMode: '250-1800',
      uiControlsEnabled: true,
    });

    const screenshotSelect = selects[2];
    const screenshotRow = screenshotSelect.parentElement;
    assert.isOk(screenshotRow);
    assert.isFalse(screenshotRow.hidden);
    assertPositiveBounds(screenshotSelect, 'screenshot capture preset selector');
    assert.strictEqual(screenshotSelect.getAttribute('aria-label'), 'Screenshot capture');
    assert.strictEqual(screenshotSelect.value, '250-1800');
    assert.deepEqual([...screenshotSelect.options].map(option => option.textContent?.trim()), [
      '500 x 500 px, up to 450 frames',
      '250 x 250 px, up to 1800 frames',
      '1000 x 1000 px, up to 100 frames',
      '100 x 100 px, up to 11250 frames',
    ]);

    assertSettingsCheckboxes(pane, [
      {
        label: 'Enable CSS selector stats (slow)',
        tooltip: 'Captures CSS selector statistics',
        checked: true,
        disabled: false,
      },
      {
        label: 'Enable advanced paint instrumentation (slow)',
        tooltip: 'Captures advanced paint instrumentation, introduces significant performance overhead',
        checked: false,
        disabled: false,
      },
      {
        label: 'Disable JavaScript samples',
        tooltip: 'Disables JavaScript sampling, reduces overhead when running against mobile devices',
        checked: true,
        disabled: false,
      },
      {
        label: 'Show custom tracks',
        tooltip: 'Show data added by extensions of the Performance panel',
        checked: true,
        disabled: false,
      },
    ]);

    await assertNoAxeViolations(container);
  });

  it('has no axe violations when screenshots are hidden and extension data toggle is disabled', async () => {
    const settings = Common.Settings.Settings.instance();
    settings.resolve(SettingsUI.TimelineSettings.timelineCaptureSelectorStatsSettingDescriptor).set(false);
    settings.resolve(SettingsUI.TimelineSettings.timelineCaptureLayersAndPicturesSettingDescriptor).set(true);
    settings.resolve(SettingsUI.TimelineSettings.timelineDisableJsSamplingSettingDescriptor).set(false);
    settings.resolve(SettingsUI.TimelineSettings.timelineShowExtensionDataSettingDescriptor).set(false);

    const {container, pane, selects} = await renderSettingsPane({
      showScreenshots: false,
      selectedScreenshotCaptureMode: '500-450',
      uiControlsEnabled: false,
    });

    const screenshotSelect = selects[2];
    const screenshotRow = screenshotSelect.parentElement;
    assert.isOk(screenshotRow);
    assert.isTrue(screenshotRow.hidden);
    assert.strictEqual(screenshotSelect.getBoundingClientRect().height, 0);

    assertSettingsCheckboxes(pane, [
      {
        label: 'Enable CSS selector stats (slow)',
        tooltip: 'Captures CSS selector statistics',
        checked: false,
        disabled: false,
      },
      {
        label: 'Enable advanced paint instrumentation (slow)',
        tooltip: 'Captures advanced paint instrumentation, introduces significant performance overhead',
        checked: true,
        disabled: false,
      },
      {
        label: 'Disable JavaScript samples',
        tooltip: 'Disables JavaScript sampling, reduces overhead when running against mobile devices',
        checked: false,
        disabled: false,
      },
      {
        label: 'Show custom tracks',
        tooltip: 'Show data added by extensions of the Performance panel',
        checked: false,
        disabled: true,
      },
    ]);

    await assertNoAxeViolations(container);
  });
});

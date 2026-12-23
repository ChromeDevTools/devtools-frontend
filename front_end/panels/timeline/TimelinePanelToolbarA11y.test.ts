// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import * as Common from '../../core/common/common.js';
import * as i18n from '../../core/i18n/i18n.js';
import {assertNoAxeViolations} from '../../testing/AxeHelpers.js';
import {doubleRaf, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {registerActions, setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import type * as Buttons from '../../ui/components/buttons/buttons.js';
import * as UI from '../../ui/legacy/legacy.js';
import * as SettingsUI from '../../ui/settings/settings.js';

import * as TimelineComponents from './components/components.js';
import * as Timeline from './timeline.js';

interface ExpectedButton {
  label: string;
  disabled: boolean;
  toggled?: boolean;
}

interface ExpectedCheckbox {
  label: string;
  checked: boolean;
  disabled: boolean;
  indeterminate: boolean;
}

function registerToolbarActions(): void {
  registerActions([
    {
      actionId: 'timeline.toggle-recording',
      category: UI.ActionRegistration.ActionCategory.PERFORMANCE,
      iconClass: UI.ActionRegistration.IconClass.START_RECORDING,
      toggleable: true,
      toggledIconClass: UI.ActionRegistration.IconClass.STOP_RECORDING,
      toggleWithRedColor: true,
      loadActionDelegate: async () => new Timeline.TimelinePanel.ActionDelegate(),
      options: [
        {
          value: true,
          title: () => i18n.i18n.lockedString('Record'),
        },
        {
          value: false,
          title: () => i18n.i18n.lockedString('Stop'),
        },
      ],
    },
    {
      actionId: 'timeline.record-reload',
      category: UI.ActionRegistration.ActionCategory.PERFORMANCE,
      iconClass: UI.ActionRegistration.IconClass.REFRESH,
      title: () => i18n.i18n.lockedString('Record and reload'),
      loadActionDelegate: async () => new Timeline.TimelinePanel.ActionDelegate(),
    },
    {
      actionId: 'components.collect-garbage',
      category: UI.ActionRegistration.ActionCategory.PERFORMANCE,
      iconClass: UI.ActionRegistration.IconClass.MOP,
      title: () => i18n.i18n.lockedString('Collect garbage'),
    },
  ]);
  UI.ActionRegistry.ActionRegistry.instance().getAction('components.collect-garbage').setEnabled(true);
}

function assertPositiveBounds(element: Element, description: string): void {
  const rect = element.getBoundingClientRect();
  assert.isAbove(rect.width, 0, `${description} must have non-zero width`);
  assert.isAbove(rect.height, 0, `${description} must have non-zero height`);
}

function assertToolbarButtons(toolbar: Element, expectedButtons: ExpectedButton[]): void {
  const buttons = [...toolbar.querySelectorAll<Buttons.Button.Button>(':scope > devtools-button')];
  assert.lengthOf(buttons, expectedButtons.length);
  buttons.forEach((button, index) => {
    const expected = expectedButtons[index];
    assertPositiveBounds(button, `button "${expected.label}"`);
    assert.strictEqual(button.accessibleLabel || button.title, expected.label);
    assert.strictEqual(button.disabled, expected.disabled, `disabled state for "${expected.label}"`);
    if (expected.toggled !== undefined) {
      assert.strictEqual(button.toggled, expected.toggled, `toggled state for "${expected.label}"`);
    }
  });
}

function assertWidgetDialogs(toolbar: Element, expectedExportDisabled: boolean,
                             expectedAnnotationsExist: boolean): void {
  const widgets = [...toolbar.querySelectorAll(':scope > devtools-widget')].map(el => UI.Widget.Widget.get(el));
  const exportWidget = widgets.find(w => w instanceof TimelineComponents.ExportTraceOptions.ExportTraceOptions);
  assert.isOk(exportWidget, 'ExportTraceOptions widget must exist');
  assertPositiveBounds(exportWidget.element, 'ExportTraceOptions widget');
  assert.strictEqual(exportWidget.buttonEnabled, !expectedExportDisabled);
  assert.strictEqual(exportWidget.annotationsExist, expectedAnnotationsExist);
  const exportDialog = exportWidget.contentElement.querySelector('devtools-button-dialog');
  assert.isOk(exportDialog, 'devtools-button-dialog for ExportTraceOptions must exist');
  assert.strictEqual(exportDialog.disabled, expectedExportDisabled);

  const ignoreListWidget = widgets.find(w => w instanceof TimelineComponents.IgnoreListSetting.IgnoreListSetting);
  assert.isOk(ignoreListWidget, 'IgnoreListSetting widget must exist');
  assertPositiveBounds(ignoreListWidget.element, 'IgnoreListSetting widget');
  const ignoreListDialog = ignoreListWidget.contentElement.querySelector('devtools-button-dialog');
  assert.isOk(ignoreListDialog, 'devtools-button-dialog for IgnoreListSetting must exist');
  assert.isFalse(ignoreListDialog.disabled);
}

function assertToolbarCheckboxes(toolbar: Element, expectedCheckboxes: ExpectedCheckbox[]): void {
  const checkboxes = [...toolbar.querySelectorAll<UI.UIUtils.CheckboxLabel>(':scope > devtools-checkbox')];
  assert.lengthOf(checkboxes, expectedCheckboxes.length);
  checkboxes.forEach((checkbox, index) => {
    const expected = expectedCheckboxes[index];
    assertPositiveBounds(checkbox, `checkbox "${expected.label}"`);
    assert.strictEqual(checkbox.textContent?.trim(), expected.label);
    assert.strictEqual(checkbox.ariaLabel, expected.label);
    assert.strictEqual(checkbox.checked, expected.checked, `checked state for "${expected.label}"`);
    assert.strictEqual(checkbox.disabled, expected.disabled, `disabled state for "${expected.label}"`);
    assert.strictEqual(checkbox.indeterminate, expected.indeterminate, `indeterminate state for "${expected.label}"`);
  });
}

describe('TimelinePanel toolbar accessibility', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();

  async function renderToolbar(overrides: Partial<Timeline.TimelinePanel.MainToolbarViewInput> = {}): Promise<{
    container: HTMLElement,
    toolbar: HTMLElement,
  }> {
    registerToolbarActions();
    const settings = Common.Settings.Settings.instance();
    const showScreenshotsSetting =
        settings.resolve(SettingsUI.TimelineSettings.timelineShowScreenshotsSettingDescriptor);
    const showMemorySetting = settings.resolve(SettingsUI.TimelineSettings.timelineShowMemorySettingDescriptor);
    const dimThirdPartiesSetting =
        settings.resolve(SettingsUI.TimelineSettings.timelineDimThirdPartiesSettingDescriptor);
    const noop = (): void => {};

    const container = document.createElement('div');
    container.className = 'timeline-toolbar-container';
    container.setAttribute('role', 'toolbar');
    renderElementIntoDOM(container, {includeCommonStyles: true, width: 800, height: 600});

    Timeline.TimelinePanel.DEFAULT_MAIN_TOOLBAR_VIEW({
      isNode: false,
      canRecord: true,
      isIdle: true,
      isLoading: false,
      isViewingTrace: true,
      showSidebarToggleButton: true,
      sidebarShown: false,
      onToggleSidebar: noop,
      historyButton: {
        title: '127.0.0.1 #1',
        ariaLabel: 'Current session: 127.0.0.1 #1. Show recent timeline sessions',
        tooltip: 'Show recent timeline sessions',
        enabled: true,
      },
      onHistoryClick: noop,
      isolateSelector: null,
      uiControlsEnabled: true,
      showScreenshotsSetting,
      showScreenshotsTitle: 'Screenshots',
      showMemorySetting,
      showMemoryTitle: 'Memory',
      dimThirdPartiesSetting,
      dimThirdPartiesTitle: 'Dim 3rd parties',
      thirdPartyCheckboxDisabled: false,
      thirdPartyCheckboxIndeterminate: false,
      annotationsExist: true,
      onClearClick: noop,
      onLoadClick: noop,
      onSaveToFile: async () => {},
      onHomeClick: noop,
      ...overrides,
    },
                                                     undefined, container);

    await UI.Widget.Widget.allUpdatesComplete;
    await doubleRaf();

    const toolbar = container.querySelector<HTMLElement>('devtools-toolbar.timeline-main-toolbar');
    assert.isOk(toolbar);
    assert.strictEqual(toolbar.getAttribute('role'), 'presentation');
    assertPositiveBounds(container, 'toolbar container');
    assertPositiveBounds(toolbar, 'main toolbar');
    return {container, toolbar};
  }

  it('has no axe violations when viewing a recorded trace', async () => {
    const showMemorySetting =
        Common.Settings.Settings.instance().resolve(SettingsUI.TimelineSettings.timelineShowMemorySettingDescriptor);
    showMemorySetting.set(true);

    const {container, toolbar} = await renderToolbar();

    assertToolbarButtons(toolbar, [
      {label: 'Show sidebar', disabled: false},
      {label: 'Record', disabled: false, toggled: false},
      {label: 'Record and reload', disabled: false},
      {label: 'Clear', disabled: false},
      {label: 'Load trace…', disabled: false},
      {label: 'Go back to the live metrics page', disabled: false},
      {label: 'Collect garbage', disabled: false},
    ]);

    assertWidgetDialogs(toolbar, /* expectedExportDisabled= */ false, /* expectedAnnotationsExist= */ true);

    const historyButton = toolbar.querySelector<HTMLButtonElement>('button.history-dropdown-button');
    assert.isOk(historyButton);
    assertPositiveBounds(historyButton, 'history dropdown button');
    assert.isFalse(historyButton.disabled);
    assert.strictEqual(historyButton.getAttribute('aria-haspopup'), 'true');
    assert.strictEqual(historyButton.getAttribute('aria-label'),
                       'Current session: 127.0.0.1 #1. Show recent timeline sessions');
    assert.strictEqual(historyButton.textContent?.trim(), '127.0.0.1 #1');

    assertToolbarCheckboxes(toolbar, [
      {label: 'Screenshots', checked: true, disabled: false, indeterminate: false},
      {label: 'Memory', checked: true, disabled: false, indeterminate: false},
      {label: 'Dim 3rd parties', checked: false, disabled: false, indeterminate: false},
    ]);

    await assertNoAxeViolations(container);
  });

  it('has no axe violations with open sidebar, indeterminate 3rd-party toggle, and disabled controls during recording',
     async () => {
       const settings = Common.Settings.Settings.instance();
       settings.resolve(SettingsUI.TimelineSettings.timelineShowScreenshotsSettingDescriptor).set(false);
       settings.resolve(SettingsUI.TimelineSettings.timelineDimThirdPartiesSettingDescriptor).set(true);

       const {container, toolbar} = await renderToolbar({
         isIdle: false,
         isLoading: true,
         isViewingTrace: false,
         sidebarShown: true,
         uiControlsEnabled: false,
         thirdPartyCheckboxDisabled: true,
         thirdPartyCheckboxIndeterminate: true,
         annotationsExist: false,
         historyButton: {
           title: 'Tracing…',
           ariaLabel: 'Tracing…',
           tooltip: 'Tracing…',
           enabled: false,
         },
       });

       const actionRegistry = UI.ActionRegistry.ActionRegistry.instance();
       actionRegistry.getAction('timeline.toggle-recording').setToggled(true);
       actionRegistry.getAction('timeline.record-reload').setEnabled(false);
       await UI.Widget.Widget.allUpdatesComplete;
       await doubleRaf();

       assertToolbarButtons(toolbar, [
         {label: 'Hide sidebar', disabled: true},
         {label: 'Stop', disabled: false, toggled: true},
         {label: 'Record and reload', disabled: true},
         {label: 'Clear', disabled: true},
         {label: 'Load trace…', disabled: true},
         {label: 'Go back to the live metrics page', disabled: true},
         {label: 'Collect garbage', disabled: true},
       ]);

       assertWidgetDialogs(toolbar, /* expectedExportDisabled= */ true, /* expectedAnnotationsExist= */ false);

       const historyButton = toolbar.querySelector<HTMLButtonElement>('button.history-dropdown-button');
       assert.isOk(historyButton);
       assertPositiveBounds(historyButton, 'history dropdown button');
       assert.isTrue(historyButton.disabled);
       assert.strictEqual(historyButton.textContent?.trim(), 'Tracing…');

       assertToolbarCheckboxes(toolbar, [
         {label: 'Screenshots', checked: false, disabled: true, indeterminate: false},
         {label: 'Memory', checked: false, disabled: true, indeterminate: false},
         {label: 'Dim 3rd parties', checked: true, disabled: true, indeterminate: true},
       ]);

       await assertNoAxeViolations(container);
     });

  it('has no axe violations in Node.js mode with an isolate selector', async () => {
    const {container, toolbar} = await renderToolbar({
      isNode: true,
      canRecord: false,
      showSidebarToggleButton: false,
      isViewingTrace: true,
      dimThirdPartiesSetting: null,
      historyButton: {
        title: 'New recording',
        ariaLabel: 'Current session: New recording. Show recent timeline sessions',
        tooltip: 'Show recent timeline sessions',
        enabled: true,
      },
      isolateSelector: {
        title: 'Select JavaScript VM instance',
        options: [{id: 'iso-1', title: 'worker.example.com'}],
        selectedId: 'iso-1',
        onSelect: () => {},
      },
    });

    assertToolbarButtons(toolbar, [
      {label: 'Record', disabled: false, toggled: false},
      {label: 'Clear', disabled: false},
      {label: 'Load trace…', disabled: false},
    ]);
    assertWidgetDialogs(toolbar, /* expectedExportDisabled= */ false, /* expectedAnnotationsExist= */ true);
    assertToolbarCheckboxes(toolbar, []);

    const select = toolbar.querySelector<HTMLSelectElement>('select');
    assert.isOk(select);
    assertPositiveBounds(select, 'Node isolate selector');
    assert.strictEqual(select.getAttribute('aria-label'), 'Select JavaScript VM instance');
    assert.strictEqual(select.value, 'iso-1');
    assert.deepEqual([...select.options].map(option => option.text),
                     ['Select JavaScript VM instance', 'worker.example.com']);

    await assertNoAxeViolations(container);
  });
});

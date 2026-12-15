// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../../core/common/common.js';
import * as Host from '../../../core/host/host.js';
import {
  assertScreenshot,
  doubleRaf,
  renderElementIntoDOM,
} from '../../../testing/DOMHelpers.js';
import {waitFor} from '../../../testing/EnvironmentHelpers.js';
import {setupLocaleHooks} from '../../../testing/LocaleHelpers.js';
import {setupSettingsHooks} from '../../../testing/SettingsHelpers.js';
import {createViewFunctionStub} from '../../../testing/ViewFunctionHelpers.js';
import * as Dialogs from '../../../ui/components/dialogs/dialogs.js';
import * as RenderCoordinator from '../../../ui/components/render_coordinator/render_coordinator.js';
import * as UI from '../../../ui/legacy/legacy.js';

import * as TimelineComponents from './components.js';

const {ExportTraceOptions} = TimelineComponents.ExportTraceOptions;

describe('ExportTraceOptions', () => {
  setupLocaleHooks();
  setupSettingsHooks();

  afterEach(async () => {
    await RenderCoordinator.done();
  });

  describe('presenter', () => {
    async function createPresenter(onExport?: (config: TimelineComponents.ExportTraceOptions.ExportTraceConfig) =>
                                       Promise<void>) {
      const view = createViewFunctionStub(ExportTraceOptions);
      const widget = new ExportTraceOptions(undefined, view);
      if (onExport) {
        widget.onExport = onExport;
      }
      renderElementIntoDOM(widget);
      await view.nextInput;
      return {view, widget};
    }

    it('renders initial state from settings', async () => {
      const settings = Common.Settings.Settings.instance();
      settings
          .createSetting('export-performance-trace-include-annotations', true,
                         Common.Settings.SettingStorageType.SESSION)
          .set(false);
      settings
          .createSetting('export-performance-trace-include-resources', false,
                         Common.Settings.SettingStorageType.SESSION)
          .set(true);
      settings
          .createSetting('export-performance-trace-include-sourcemaps', false,
                         Common.Settings.SettingStorageType.SESSION)
          .set(true);
      settings
          .createSetting('export-performance-trace-should-compress', true, Common.Settings.SettingStorageType.SYNCED)
          .set(false);

      const {view} = await createPresenter();
      assert.isFalse(view.input.buttonEnabled);
      assert.isFalse(view.input.annotationsExist);
      assert.strictEqual(view.input.dialogState, Dialogs.Dialog.DialogState.COLLAPSED);
      assert.isFalse(view.input.includeAnnotations);
      assert.isTrue(view.input.includeResourceContent);
      assert.isTrue(view.input.includeSourceMaps);
      assert.isFalse(view.input.shouldCompress);
    });

    it('cascades disabling resource content to source maps', async () => {
      const {view, widget} = await createPresenter();
      const settings = Common.Settings.Settings.instance();

      view.input.onOptionChange('resource-content', true);
      let nextInput = await view.nextInput;
      assert.isTrue(nextInput.includeResourceContent);
      assert.isTrue(settings.settingForTest('export-performance-trace-include-resources').get());

      view.input.onOptionChange('script-source-maps', true);
      nextInput = await view.nextInput;
      assert.isTrue(nextInput.includeSourceMaps);
      assert.isTrue(widget.state.includeSourceMaps);
      assert.isTrue(settings.settingForTest('export-performance-trace-include-sourcemaps').get());

      view.input.onOptionChange('resource-content', false);
      nextInput = await view.nextInput;
      assert.isFalse(nextInput.includeResourceContent);
      assert.isFalse(nextInput.includeSourceMaps);
      assert.isFalse(widget.state.includeSourceMaps);
      assert.isFalse(settings.settingForTest('export-performance-trace-include-resources').get());
      assert.isFalse(settings.settingForTest('export-performance-trace-include-sourcemaps').get());
    });

    it('expands dialog on button click and exports and collapses on save', async () => {
      const onExport = sinon.stub().resolves();
      const actionTakenSpy = sinon.spy(Host.userMetrics, 'actionTaken');
      const {view} = await createPresenter(onExport);
      const settings = Common.Settings.Settings.instance();

      view.input.onButtonDialogClick();
      let nextInput = await view.nextInput;
      assert.strictEqual(nextInput.dialogState, Dialogs.Dialog.DialogState.EXPANDED);

      view.input.onOptionChange('annotations', false);
      nextInput = await view.nextInput;
      assert.isFalse(nextInput.includeAnnotations);
      assert.isFalse(settings.settingForTest('export-performance-trace-include-annotations').get());

      view.input.onOptionChange('compress-with-gzip', false);
      nextInput = await view.nextInput;
      assert.isFalse(nextInput.shouldCompress);
      assert.isFalse(settings.settingForTest('export-performance-trace-should-compress').get());

      nextInput.onExportClick();
      nextInput = await view.nextInput;
      assert.strictEqual(nextInput.dialogState, Dialogs.Dialog.DialogState.COLLAPSED);

      sinon.assert.calledOnceWithExactly(onExport, {
        includeResourceContent: false,
        includeSourceMaps: false,
        addModifications: false,
        shouldCompress: false,
      });
      sinon.assert.calledWithExactly(actionTakenSpy, Host.UserMetrics.Action.PerfPanelTraceExported);
    });
  });

  const initialCallback = (args: TimelineComponents.ExportTraceOptions.ExportTraceConfig) => {
    args.addModifications = true;
    return Promise.resolve();
  };

  async function renderExportTraceOptionsDialog(
      callback: typeof initialCallback = initialCallback,
      buttonEnabled = true): Promise<TimelineComponents.ExportTraceOptions.ExportTraceOptions> {
    const exportTraceOptions = new ExportTraceOptions();
    exportTraceOptions.onExport = callback;
    exportTraceOptions.buttonEnabled = buttonEnabled;
    exportTraceOptions.annotationsExist = true;

    renderElementIntoDOM(exportTraceOptions);
    await exportTraceOptions.updateComplete;
    await RenderCoordinator.done();
    return exportTraceOptions;
  }

  async function openDialog(component: TimelineComponents.ExportTraceOptions.ExportTraceOptions): Promise<HTMLElement> {
    const buttonDialog = await waitFor('devtools-button-dialog', component.contentElement);
    assert.instanceOf(buttonDialog, Dialogs.ButtonDialog.ButtonDialog);
    buttonDialog.click();
    await component.updateComplete;
    assert.isTrue(buttonDialog.open);
    const dialogContent = await waitFor('.export-trace-options-content', component.contentElement);
    assert.instanceOf(dialogContent, HTMLElement);
    return dialogContent;
  }

  it('should render dialog button', async () => {
    const component = await renderExportTraceOptionsDialog();
    assert.isNotNull(component.contentElement.querySelector('devtools-button-dialog'));
  });

  it('should disable dialog button when buttonEnabled is false', async () => {
    const component = await renderExportTraceOptionsDialog(initialCallback, false);
    const buttonDialog = await waitFor('devtools-button-dialog', component.contentElement);
    assert.instanceOf(buttonDialog, Dialogs.ButtonDialog.ButtonDialog);
    assert.isTrue(buttonDialog.disabled);
    buttonDialog.click();
    await RenderCoordinator.done();
    assert.isFalse(buttonDialog.open);

    component.buttonEnabled = true;
    await component.updateComplete;
    await RenderCoordinator.done();
    assert.isFalse(buttonDialog.disabled);
  });

  it('should render all checkbox options', async () => {
    const component = await renderExportTraceOptionsDialog();
    const dialogContent = await openDialog(component);
    const regexRows = dialogContent.querySelectorAll('devtools-checkbox');
    assert.lengthOf(regexRows, 4);
    assert.isTrue(regexRows[0].checked);
    assert.isFalse(regexRows[1].checked);
    assert.isFalse(regexRows[2].checked);
  });

  it('should show include annotations checkbox only when annotations are present', async () => {
    const component = await renderExportTraceOptionsDialog();
    component.annotationsExist = false;
    await component.updateComplete;

    const dialogContent = await openDialog(component);
    assert.isNull(dialogContent.querySelector('devtools-checkbox[title="Include annotations"]'));
    const resultElement = await waitFor('devtools-checkbox[title="Include resource content"]', dialogContent);
    assert.isNotNull(resultElement);
  });

  it('should disable sourcemaps checkbox when resource content is disabled', async () => {
    const component = await renderExportTraceOptionsDialog();
    const dialogContent = await openDialog(component);
    let regexRows = dialogContent.querySelectorAll('devtools-checkbox');
    assert.lengthOf(regexRows, 4);
    assert.isTrue(regexRows[0].checked);
    assert.isFalse(regexRows[1].checked);
    assert.isFalse(regexRows[2].checked);
    assert.isTrue(regexRows[2].disabled);
    regexRows[1].click();
    await waitFor('devtools-checkbox[title="Include resource content"][checked]', dialogContent);
    await component.updateComplete;
    regexRows = dialogContent.querySelectorAll('devtools-checkbox');
    assert.isTrue(regexRows[0].checked);
    assert.isTrue(regexRows[1].checked);
    assert.isFalse(regexRows[2].checked);
    assert.isFalse(regexRows[2].disabled);
  });

  it('should uncheck and disable sourcemaps and update settings when resource content is unchecked', async () => {
    const component = await renderExportTraceOptionsDialog();
    const dialogContent = await openDialog(component);
    let checkboxes = dialogContent.querySelectorAll('devtools-checkbox');
    assert.lengthOf(checkboxes, 4);

    checkboxes[1].click();
    await waitFor('devtools-checkbox[title="Include resource content"][checked]', dialogContent);
    checkboxes[2].click();
    await waitFor('devtools-checkbox[title="Include script source maps"][checked]', dialogContent);
    assert.isTrue(component.state.includeResourceContent);
    assert.isTrue(component.state.includeSourceMaps);
    const settings = Common.Settings.Settings.instance();
    assert.isTrue(settings.settingForTest('export-performance-trace-include-resources').get());
    assert.isTrue(settings.settingForTest('export-performance-trace-include-sourcemaps').get());

    checkboxes[1].click();
    await component.updateComplete;
    await RenderCoordinator.done();
    checkboxes = dialogContent.querySelectorAll('devtools-checkbox');
    assert.isFalse(checkboxes[1].checked);
    assert.isFalse(checkboxes[2].checked);
    assert.isTrue(checkboxes[2].disabled);
    assert.isFalse(component.state.includeResourceContent);
    assert.isFalse(component.state.includeSourceMaps);
    assert.isFalse(settings.settingForTest('export-performance-trace-include-resources').get());
    assert.isFalse(settings.settingForTest('export-performance-trace-include-sourcemaps').get());
  });

  it('should toggle annotations checkbox and update settings', async () => {
    const component = await renderExportTraceOptionsDialog();
    const dialogContent = await openDialog(component);
    let checkboxes = dialogContent.querySelectorAll('devtools-checkbox');
    assert.lengthOf(checkboxes, 4);
    assert.isTrue(checkboxes[0].checked);

    checkboxes[0].click();
    await RenderCoordinator.done();
    checkboxes = dialogContent.querySelectorAll('devtools-checkbox');
    assert.isFalse(checkboxes[0].checked);
    assert.isFalse(component.state.includeAnnotations);
    assert.isFalse(
        Common.Settings.Settings.instance().settingForTest('export-performance-trace-include-annotations').get());
  });

  it('should toggle compression checkbox and update settings', async () => {
    const component = await renderExportTraceOptionsDialog();
    const dialogContent = await openDialog(component);
    let checkboxes = dialogContent.querySelectorAll('devtools-checkbox');
    assert.lengthOf(checkboxes, 4);
    assert.isTrue(checkboxes[3].checked);

    checkboxes[3].click();
    await RenderCoordinator.done();
    checkboxes = dialogContent.querySelectorAll('devtools-checkbox');
    assert.isFalse(checkboxes[3].checked);
    assert.isFalse(component.state.shouldCompress);
    assert.isFalse(
        Common.Settings.Settings.instance().settingForTest('export-performance-trace-should-compress').get());
  });

  it('should set accessible labels on info buttons', async () => {
    const component = await renderExportTraceOptionsDialog();
    const dialogContent = await openDialog(component);
    const resourceInfoButton =
        dialogContent.querySelector('devtools-button[aria-details="export-trace-tooltip-resource-content"]');
    const sourceMapsInfoButton =
        dialogContent.querySelector('devtools-button[aria-details="export-trace-tooltip-script-source-maps"]');
    assert.strictEqual(
        resourceInfoButton?.getAttribute('accessibleLabel'),
        'More information: Includes the full content of all loaded HTML, CSS, and scripts (except extensions)');
    assert.strictEqual(sourceMapsInfoButton?.getAttribute('accessibleLabel'),
                       'More information: Includes available source maps, which may expose authored code');
  });

  it('should execute callback with correct parameters when save button is clicked', async () => {
    let callbackExecuted = false;
    let passedArgs: TimelineComponents.ExportTraceOptions.ExportTraceConfig|null = null;

    // Override callback to capture arguments passed from component
    const overridenCallback = (args: TimelineComponents.ExportTraceOptions.ExportTraceConfig) => {
      callbackExecuted = true;
      passedArgs = args;
      return Promise.resolve();
    };

    const component = await renderExportTraceOptionsDialog(overridenCallback);
    const dialogContent = await openDialog(component);

    const saveButton = dialogContent.querySelector<HTMLElement>('devtools-button[data-export-button]');
    let regexRows = dialogContent.querySelectorAll('devtools-checkbox');
    assert.lengthOf(regexRows, 4);
    // Initial checkbox states: annotations=true, resource=false, sourcemaps=false
    assert.isTrue(regexRows[0].checked);
    assert.isFalse(regexRows[1].checked);
    assert.isFalse(regexRows[2].checked);
    assert.isTrue(regexRows[2].disabled);
    regexRows[1].click();  // Enable resource content checkbox
    await waitFor('devtools-checkbox[title="Include resource content"][checked]', dialogContent);
    await component.updateComplete;
    regexRows = dialogContent.querySelectorAll('devtools-checkbox');
    assert.isTrue(regexRows[0].checked);
    assert.isTrue(regexRows[1].checked);
    assert.isFalse(regexRows[2].checked);
    assert.isFalse(regexRows[2].disabled);
    assert.isFalse(callbackExecuted);
    saveButton?.click();  // Trigger export callback
    assert.isTrue(callbackExecuted, 'The export callback was not called.');

    assert.deepEqual(passedArgs, {
      addModifications: true,
      includeResourceContent: true,
      includeSourceMaps: false,
      shouldCompress: true,
    });
  });

  it('renders button and expanded dialog', async () => {
    const container = renderElementIntoDOM(new UI.Widget.Widget(), {includeCommonStyles: true});
    container.element.style.cssText =
        'width: 600px; height: 400px; display: flex; justify-content: center; align-items: flex-start;';

    const component = new ExportTraceOptions();
    component.buttonEnabled = true;
    component.annotationsExist = true;
    component.show(container.contentElement);
    await component.updateComplete;
    await RenderCoordinator.done();

    const buttonDialog = await waitFor('devtools-button-dialog', component.contentElement);
    assert.instanceOf(buttonDialog, Dialogs.ButtonDialog.ButtonDialog);
    buttonDialog.setBoundingElementForTesting(container.element);

    const animated = new Promise<void>(resolve => {
      buttonDialog.addEventListener(Dialogs.Dialog.AnimationEndedEvent.eventName, () => resolve(), {once: true});
    });
    buttonDialog.click();
    await animated;
    await component.updateComplete;
    await RenderCoordinator.done();
    await doubleRaf();

    await assertScreenshot('timeline/export_trace_options.png');
  });

  it('focuses the first checkbox when opening from collapsed state', async () => {
    const component = await renderExportTraceOptionsDialog();
    const dialogContent = await openDialog(component);
    const firstCheckbox = dialogContent.querySelector('devtools-checkbox');
    assert.exists(firstCheckbox);
    assert.strictEqual(document.activeElement, firstCheckbox);
  });
});

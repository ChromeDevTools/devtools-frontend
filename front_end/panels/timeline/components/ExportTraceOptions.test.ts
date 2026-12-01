// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, describe, it} from 'mocha';

import * as Common from '../../../core/common/common.js';
import {
  renderElementIntoDOM,
} from '../../../testing/DOMHelpers.js';
import {waitFor} from '../../../testing/EnvironmentHelpers.js';
import {setupLocaleHooks} from '../../../testing/LocaleHelpers.js';
import {setupSettingsHooks} from '../../../testing/SettingsHelpers.js';
import * as Dialogs from '../../../ui/components/dialogs/dialogs.js';
import * as RenderCoordinator from '../../../ui/components/render_coordinator/render_coordinator.js';

import * as TimelineComponents from './components.js';

const {ExportTraceOptions} = TimelineComponents.ExportTraceOptions;

describe('ExportTraceOptions', () => {
  setupLocaleHooks();
  setupSettingsHooks();

  afterEach(async () => {
    await RenderCoordinator.done();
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

    // Render component and wait for completion
    renderElementIntoDOM(exportTraceOptions);
    await RenderCoordinator.done();
    return exportTraceOptions;
  }

  async function openDialog(component: TimelineComponents.ExportTraceOptions.ExportTraceOptions): Promise<HTMLElement> {
    assert.isNotNull(component.shadowRoot);
    const buttonDialog = await waitFor('devtools-button-dialog', component.shadowRoot);
    assert.instanceOf(buttonDialog, Dialogs.ButtonDialog.ButtonDialog);
    buttonDialog.click();
    await RenderCoordinator.done();
    assert.isTrue(buttonDialog.open);
    const dialogContent = await waitFor('.export-trace-options-content', component.shadowRoot);
    assert.instanceOf(dialogContent, HTMLElement);
    return dialogContent;
  }

  it('should render dialog button', async () => {
    const component = await renderExportTraceOptionsDialog();
    assert.isNotNull(component.shadowRoot);
  });

  it('should disable dialog button when buttonEnabled is false', async () => {
    const component = await renderExportTraceOptionsDialog(initialCallback, false);
    assert.isNotNull(component.shadowRoot);
    const buttonDialog = await waitFor('devtools-button-dialog', component.shadowRoot);
    assert.instanceOf(buttonDialog, Dialogs.ButtonDialog.ButtonDialog);
    assert.isTrue(buttonDialog.disabled);
    buttonDialog.click();
    await RenderCoordinator.done();
    assert.isFalse(buttonDialog.open);

    component.buttonEnabled = true;
    await RenderCoordinator.done();
    assert.isFalse(buttonDialog.disabled);
  });

  it('should render all checkbox options when experiments are enabled', async () => {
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
    await RenderCoordinator.done();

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
});

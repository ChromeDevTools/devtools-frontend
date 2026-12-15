// Copyright 2024 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import {assertScreenshot, renderElementIntoDOM} from '../../../testing/DOMHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../../testing/LocaleHelpers.js';
import * as Buttons from '../buttons/buttons.js';

import * as Dialogs from './dialogs.js';

describe('ButtonDialog', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  const containerCss = `
    width: 800px;
    height: 400px;
    margin: 0 auto;
    display: flex;
    align-items: center;
    justify-content: center;
  `;

  function getButtonDialog(fieldToTest?: Partial<Dialogs.ButtonDialog.ButtonDialogData>) {
    const defaultMinimumButtonDialogData: Dialogs.ButtonDialog.ButtonDialogData = {
      openOnRender: false,
      iconName: 'help',
      variant: Buttons.Button.Variant.TOOLBAR,
      dialogTitle: '',
    };
    const buttonDialog = new Dialogs.ButtonDialog.ButtonDialog();
    buttonDialog.data = Object.assign(defaultMinimumButtonDialogData, fieldToTest);

    return buttonDialog;
  }

  function getButtonFromButtonDialog(buttonDialog: Dialogs.ButtonDialog.ButtonDialog): Buttons.Button.Button {
    assert.isNotNull(buttonDialog.shadowRoot);
    const button = buttonDialog.shadowRoot.querySelector('devtools-button');
    assert.isOk(button, 'devtools-button not found');
    assert.instanceOf(button, HTMLElement);
    return button;
  }

  function getDialogFromButtonDialog(buttonDialog: Dialogs.ButtonDialog.ButtonDialog): Dialogs.Dialog.Dialog {
    assert.isNotNull(buttonDialog.shadowRoot);
    const dialog = buttonDialog.shadowRoot.querySelector('devtools-dialog');
    assert.isOk(dialog, 'devtools-dialog not found');
    assert.instanceOf(dialog, HTMLElement);
    return dialog;
  }

  it('should display dialog on initial render when provided prop', () => {
    const buttonDialog = getButtonDialog({
      openOnRender: true,
    });
    renderElementIntoDOM(buttonDialog);
    const dialog = getDialogFromButtonDialog(buttonDialog);

    assert.isTrue(dialog.hasAttribute('open'));
  });

  it('should not display dialog on initial render by default', () => {
    const buttonDialog = getButtonDialog({
      openOnRender: false,
    });
    renderElementIntoDOM(buttonDialog);
    const dialog = getDialogFromButtonDialog(buttonDialog);

    assert.isFalse(dialog.hasAttribute('open'));
  });

  it('Opens if button is clicked', () => {
    const buttonDialog = getButtonDialog({});
    renderElementIntoDOM(buttonDialog);
    const dialog = getDialogFromButtonDialog(buttonDialog);
    assert.isFalse(dialog.hasAttribute('open'));

    const button = getButtonFromButtonDialog(buttonDialog);
    button.click();
    assert.isTrue(dialog.hasAttribute('open'));
  });

  it('exposes disabled state and ignores click() when disabled', () => {
    const buttonDialog = getButtonDialog({disabled: true});
    renderElementIntoDOM(buttonDialog);
    assert.isTrue(buttonDialog.disabled);

    buttonDialog.click();
    assert.isFalse(buttonDialog.open);
  });

  it('opens dialog on host click() when enabled', () => {
    const buttonDialog = getButtonDialog({disabled: false});
    renderElementIntoDOM(buttonDialog);
    assert.isFalse(buttonDialog.disabled);

    buttonDialog.click();
    assert.isTrue(buttonDialog.open);
  });

  it('forwards setBoundingElementForTesting to dialog', () => {
    const {buttonDialog, container} = prepareButtonDialogForScreenshot();
    renderElementIntoDOM(container, {includeCommonStyles: true});

    const dialog = getDialogFromButtonDialog(buttonDialog);
    let boundingElement: HTMLElement|null = null;
    const originalSetBoundingElement = dialog.setBoundingElementForTesting.bind(dialog);
    dialog.setBoundingElementForTesting = (element: HTMLElement) => {
      boundingElement = element;
      originalSetBoundingElement(element);
    };

    buttonDialog.setBoundingElementForTesting(container);
    assert.strictEqual(boundingElement, container);
  });

  function prepareButtonDialogForScreenshot(): {
    buttonDialog: Dialogs.ButtonDialog.ButtonDialog,
    container: HTMLDivElement,
  } {
    const buttonDialog = new Dialogs.ButtonDialog.ButtonDialog();
    buttonDialog.data = {
      openOnRender: false,
      variant: Buttons.Button.Variant.TOOLBAR,
      iconName: 'help',
      position: Dialogs.Dialog.DialogVerticalPosition.AUTO,
      horizontalAlignment: Dialogs.Dialog.DialogHorizontalAlignment.AUTO,
      closeOnESC: true,
      closeOnScroll: false,
      closeButton: true,
      dialogTitle: 'Button dialog example',
    };

    const div = document.createElement('div');
    div.style.padding = '0 var(--sys-size-8)';
    div.createChild('div').innerText = 'Hello, World';
    div.createChild('div').innerText = 'This is a super long content. This is a super long content';
    buttonDialog.appendChild(div);

    const container = document.createElement('div');
    container.style.cssText = containerCss;
    container.appendChild(buttonDialog);

    return {buttonDialog, container};
  }

  it('renders the dialog button (with the dialog closed)', async () => {
    const {container} = prepareButtonDialogForScreenshot();

    renderElementIntoDOM(container, {includeCommonStyles: true});
    await assertScreenshot('dialog/button_dialog_closed.png');
  });

  it('renders the button dialog', async () => {
    const {buttonDialog, container} = prepareButtonDialogForScreenshot();

    renderElementIntoDOM(container, {includeCommonStyles: true});

    const dialog = getDialogFromButtonDialog(buttonDialog);
    const animated = new Promise(resolve => {
      dialog.addEventListener(Dialogs.Dialog.AnimationEndedEvent.eventName, resolve, {
        once: true,
      });
    });

    const button = getButtonFromButtonDialog(buttonDialog);
    button.click();
    await animated;

    await assertScreenshot('dialog/button_dialog_open.png');
  });

  it('click the close button and close the button dialog', async () => {
    const {buttonDialog, container} = prepareButtonDialogForScreenshot();

    renderElementIntoDOM(container, {includeCommonStyles: true});

    const dialog = getDialogFromButtonDialog(buttonDialog);
    const animated = new Promise(resolve => {
      dialog.addEventListener(Dialogs.Dialog.AnimationEndedEvent.eventName, resolve, {
        once: true,
      });
    });

    const button = getButtonFromButtonDialog(buttonDialog);
    button.click();
    await animated;

    const closeButton = dialog.shadowRoot?.querySelector('devtools-button');
    assert.isOk(closeButton);
    closeButton.click();

    await assertScreenshot('dialog/button_dialog_closed_after_open.png');
  });
});

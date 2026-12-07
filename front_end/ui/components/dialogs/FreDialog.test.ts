// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as i18n from '../../../core/i18n/i18n.js';
import {assertScreenshot, dispatchClickEvent, raf, renderElementIntoDOM} from '../../../testing/DOMHelpers.js';
import {setupLocaleHooks} from '../../../testing/LocaleHelpers.js';
import * as UI from '../../legacy/legacy.js';
import * as Lit from '../../lit/lit.js';
import * as Buttons from '../buttons/buttons.js';
import * as RenderCoordinator from '../render_coordinator/render_coordinator.js';

import * as Dialogs from './dialogs.js';

const {html} = Lit;

describe('FreDialog', () => {
  setupLocaleHooks();

  let previousGlassPaneContainer: Element|undefined;
  let target: HTMLDivElement;

  beforeEach(() => {
    previousGlassPaneContainer = UI.GlassPane.GlassPane.container(document);
    target = document.createElement('div');
    target.style.width = '100%';
    target.style.height = '100%';
    renderElementIntoDOM(target, {includeCommonStyles: true, width: 600, height: 500});
    UI.GlassPane.GlassPane.setContainer(target);

    const inspectorViewStub = sinon.createStubInstance(UI.InspectorView.InspectorView);
    Object.assign(inspectorViewStub, {element: target});
    sinon.stub(UI.InspectorView.InspectorView, 'instance').returns(inspectorViewStub);
  });

  afterEach(() => {
    while (UI.Dialog.Dialog.hasInstance()) {
      UI.Dialog.Dialog.getInstance()?.hide();
    }
    UI.GlassPane.GlassPane.setContainer(previousGlassPaneContainer ?? document.body);
  });

  async function showFreDialog(overrides?: Partial<Dialogs.FreDialog.FreDialogOptions>) {
    const onLearnMoreClick = overrides?.onLearnMoreClick ?? sinon.spy();
    const resultPromise = Dialogs.FreDialog.FreDialog.show({
      header: {
        iconName: 'pen-spark',
        text: i18n.i18n.lockedString('Feature reminder'),
      },
      reminderItems: [
        {
          iconName: 'info',
          content: i18n.i18n.lockedString('First reminder item explaining how this feature works.'),
        },
        {
          iconName: 'code',
          content: html`Second item with a <span class="link">learn more link</span> inside.`,
        },
      ],
      onLearnMoreClick,
      ariaLabel: 'Feature reminder dialog',
      learnMoreButtonText: 'Learn more',
      learnMoreButtonAriaLabel: 'Learn more about this feature',
      ...overrides,
    });

    await RenderCoordinator.done();
    await raf();

    const dialog = UI.Dialog.Dialog.getInstance();
    assert.exists(dialog);
    return {dialog, resultPromise, onLearnMoreClick};
  }

  function getDialogButton(dialog: UI.Dialog.Dialog, jslogContext: string): Buttons.Button.Button {
    const button = [...dialog.contentElement.querySelectorAll('devtools-button')].find(
        element => element.jslogContext === jslogContext,
    );
    assert.instanceOf(button, Buttons.Button.Button);
    return button;
  }

  it('renders correctly', async () => {
    const {dialog} = await showFreDialog();

    const disclaimer = dialog.contentElement.querySelector('.fre-disclaimer');
    assert.exists(disclaimer);
    assert.strictEqual(disclaimer.querySelector('h2')?.textContent?.trim(), 'Feature reminder');
    assert.lengthOf(disclaimer.querySelectorAll('.reminder-item'), 2);
    assert.lengthOf(disclaimer.querySelectorAll('footer devtools-button'), 3);

    await assertScreenshot('dialog/fre_dialog.png');
  });

  it('resolves to true when clicking Got it', async () => {
    const {dialog, resultPromise} = await showFreDialog();
    const gotItButton = getDialogButton(dialog, 'fre-disclaimer.continue');

    dispatchClickEvent(gotItButton, {bubbles: true, composed: true});

    assert.isTrue(await resultPromise);
    assert.isFalse(dialog.isShowing());
  });

  it('resolves to false when clicking Cancel', async () => {
    const {dialog, resultPromise} = await showFreDialog();
    const cancelButton = getDialogButton(dialog, 'fre-disclaimer.cancel');

    dispatchClickEvent(cancelButton, {bubbles: true, composed: true});

    assert.isFalse(await resultPromise);
    assert.isFalse(dialog.isShowing());
  });

  it('calls onLearnMoreClick when clicking Learn more', async () => {
    const onLearnMoreClick = sinon.spy();
    const {dialog} = await showFreDialog({onLearnMoreClick});
    const learnMoreButton = getDialogButton(dialog, 'fre-disclaimer.learn-more');

    dispatchClickEvent(learnMoreButton, {bubbles: true, composed: true});

    sinon.assert.calledOnce(onLearnMoreClick);
    assert.isTrue(dialog.isShowing());
  });

  it('resolves to false on outside click', async () => {
    const {dialog, resultPromise} = await showFreDialog();

    dialog.element.ownerDocument.body.dispatchEvent(new MouseEvent('mousedown', {bubbles: true, cancelable: true}));

    assert.isFalse(await resultPromise);
    assert.isFalse(dialog.isShowing());
  });

  it('sets jslog attribute on the dialog when jslogContext is provided', async () => {
    const {dialog} = await showFreDialog({jslogContext: 'test-fre-dialog'});

    assert.include(
        dialog.contentElement.getAttribute('jslog') ?? '',
        'Dialog; context: test-fre-dialog',
    );
  });

  it('omits jslog attribute on the dialog when jslogContext is omitted', async () => {
    const {dialog} = await showFreDialog();

    assert.isFalse(dialog.contentElement.hasAttribute('jslog'));
  });

  it('uses learnMoreButtonText as title when learnMoreButtonAriaLabel is omitted', async () => {
    const {dialog} = await showFreDialog({
      learnMoreButtonText: 'Manage in settings',
      learnMoreButtonAriaLabel: undefined,
    });
    const learnMoreButton = getDialogButton(dialog, 'fre-disclaimer.learn-more');

    assert.strictEqual(learnMoreButton.title, 'Manage in settings');
  });

  it('resolves to false when Escape is pressed', async () => {
    const {dialog, resultPromise} = await showFreDialog();

    dialog.element.ownerDocument.dispatchEvent(
        new KeyboardEvent('keydown', {keyCode: UI.KeyboardShortcut.Keys.Esc.code}));

    assert.isFalse(await resultPromise);
    assert.isFalse(dialog.isShowing());
  });

  it('hides the dialog, resolves false, and calls onLearnMoreClick when closeOnLearnMore is true', async () => {
    let dialogInstanceOnClick: UI.Dialog.Dialog|null|undefined;
    const onLearnMoreClick = sinon.spy(() => {
      dialogInstanceOnClick = UI.Dialog.Dialog.getInstance();
    });
    const {dialog, resultPromise} = await showFreDialog({
      onLearnMoreClick,
      closeOnLearnMore: true,
    });
    const learnMoreButton = getDialogButton(dialog, 'fre-disclaimer.learn-more');

    dispatchClickEvent(learnMoreButton, {bubbles: true, composed: true});

    sinon.assert.calledOnce(onLearnMoreClick);
    assert.isNull(dialogInstanceOnClick);
    assert.isFalse(await resultPromise);
    assert.isFalse(dialog.isShowing());
  });

  it('keeps header and footer unclipped while reminder list scrolls in a short container', async () => {
    target.style.position = 'relative';
    target.style.width = '600px';
    target.style.height = '200px';

    const {dialog} = await showFreDialog({
      reminderItems: Array.from(
          {length: 6},
          (_, index) => ({
            iconName: 'info',
            content: i18n.i18n.lockedString(
                `Reminder item ${index + 1} with multiple lines of disclaimer copy that overflows a short viewport`),
          }),
          ),
    });

    const header = dialog.contentElement.querySelector('header');
    const footer = dialog.contentElement.querySelector('footer');
    const reminderContainer = dialog.contentElement.querySelector('.reminder-container');
    assert.instanceOf(header, HTMLElement);
    assert.instanceOf(footer, HTMLElement);
    assert.instanceOf(reminderContainer, HTMLElement);

    const headerRect = header.getBoundingClientRect();
    const footerRect = footer.getBoundingClientRect();
    const contentRect = dialog.contentElement.getBoundingClientRect();
    assert.isAbove(headerRect.height, 0);
    assert.isAtLeast(headerRect.height, header.scrollHeight);
    assert.isAbove(footerRect.height, 0);
    assert.isAtLeast(footerRect.height, footer.scrollHeight);
    assert.isAtMost(footerRect.bottom, contentRect.bottom + 1);
    assert.isAbove(reminderContainer.scrollHeight, reminderContainer.clientHeight);
  });
});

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

  async function showFreDialog(onLearnMoreClick = sinon.spy()) {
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
    });

    await RenderCoordinator.done();
    await raf();

    const dialog = UI.Dialog.Dialog.getInstance();
    assert.exists(dialog);
    return {dialog, resultPromise, onLearnMoreClick};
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
    const gotItButton = dialog.contentElement.querySelectorAll('footer devtools-button')[2];
    assert.instanceOf(gotItButton, Buttons.Button.Button);

    dispatchClickEvent(gotItButton, {bubbles: true, composed: true});

    assert.isTrue(await resultPromise);
    assert.isFalse(dialog.isShowing());
  });

  it('resolves to false when clicking Cancel', async () => {
    const {dialog, resultPromise} = await showFreDialog();
    const cancelButton = dialog.contentElement.querySelectorAll('footer devtools-button')[1];
    assert.instanceOf(cancelButton, Buttons.Button.Button);

    dispatchClickEvent(cancelButton, {bubbles: true, composed: true});

    assert.isFalse(await resultPromise);
    assert.isFalse(dialog.isShowing());
  });

  it('calls onLearnMoreClick when clicking Learn more', async () => {
    const onLearnMoreClick = sinon.spy();
    const {dialog} = await showFreDialog(onLearnMoreClick);
    const learnMoreButton = dialog.contentElement.querySelectorAll('footer devtools-button')[0];
    assert.instanceOf(learnMoreButton, Buttons.Button.Button);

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
});

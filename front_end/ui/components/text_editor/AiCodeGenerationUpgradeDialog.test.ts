// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import {assertScreenshot, dispatchClickEvent, raf, renderElementIntoDOM} from '../../../testing/DOMHelpers.js';
import {setupLocaleHooks} from '../../../testing/LocaleHelpers.js';
import * as UI from '../../legacy/legacy.js';
import * as Buttons from '../buttons/buttons.js';
import * as RenderCoordinator from '../render_coordinator/render_coordinator.js';

import * as TextEditor from './text_editor.js';

describe('AiCodeGenerationUpgradeDialog', () => {
  setupLocaleHooks();

  let previousGlassPaneContainer: Element|undefined;
  let target: HTMLDivElement;

  beforeEach(() => {
    previousGlassPaneContainer = UI.GlassPane.GlassPane.container(document);
    target = document.createElement('div');
    target.style.width = '100%';
    target.style.height = '100%';
    renderElementIntoDOM(target, {includeCommonStyles: true, width: 600, height: 550});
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

  async function showUpgradeDialog(noLogging = false) {
    const resultPromise = TextEditor.AiCodeGenerationUpgradeDialog.AiCodeGenerationUpgradeDialog.show({noLogging});

    await RenderCoordinator.done();
    await raf();

    const dialog = UI.Dialog.Dialog.getInstance();
    assert.exists(dialog);
    return {dialog, resultPromise};
  }

  it('renders correctly', async () => {
    const {dialog} = await showUpgradeDialog(false);

    const container = dialog.contentElement.querySelector('.ai-code-generation-upgrade-dialog');
    assert.exists(container);
    assert.strictEqual(container.querySelector('h2')?.textContent?.trim(), 'Code completion just got better');
    assert.lengthOf(container.querySelectorAll('.reminder-item'), 3);
    assert.lengthOf(container.querySelectorAll('footer devtools-button'), 2);
    assert.include(container.textContent ?? '', 'This data may be seen by human reviewers to improve this feature.');

    await assertScreenshot('text_editor/ai_code_generation_upgrade_dialog.png');
  });

  it('renders no-logging privacy text when noLogging is true', async () => {
    const {dialog} = await showUpgradeDialog(true);

    const container = dialog.contentElement.querySelector('.ai-code-generation-upgrade-dialog');
    assert.exists(container);
    assert.include(container.textContent ?? '', 'Your organization may change these settings at any time.');
  });

  it('resolves to true and hides dialog when clicking Generate code', async () => {
    const {dialog, resultPromise} = await showUpgradeDialog();
    const generateCodeButton = dialog.contentElement.querySelectorAll('footer devtools-button')[1];
    assert.instanceOf(generateCodeButton, Buttons.Button.Button);

    dispatchClickEvent(generateCodeButton, {bubbles: true, composed: true});

    assert.isTrue(await resultPromise);
    assert.isFalse(dialog.isShowing());
  });

  it('resolves to false and opens AI settings when clicking Manage in settings', async () => {
    const viewManagerStub = sinon.createStubInstance(UI.ViewManager.ViewManager);
    sinon.stub(UI.ViewManager.ViewManager, 'instance').returns(viewManagerStub);

    const {resultPromise} = await showUpgradeDialog();
    const dialog = UI.Dialog.Dialog.getInstance();
    assert.exists(dialog);
    const manageInSettingsButton = dialog.contentElement.querySelectorAll('footer devtools-button')[0];
    assert.instanceOf(manageInSettingsButton, Buttons.Button.Button);

    dispatchClickEvent(manageInSettingsButton, {bubbles: true, composed: true});

    assert.isFalse(await resultPromise);
    sinon.assert.calledOnceWithExactly(viewManagerStub.showView, 'chrome-ai');
  });

  it('ignores outside clicks', async () => {
    const {dialog} = await showUpgradeDialog();

    dialog.element.ownerDocument.body.dispatchEvent(new MouseEvent('mousedown', {bubbles: true, cancelable: true}));

    assert.isTrue(dialog.isShowing());
  });
});

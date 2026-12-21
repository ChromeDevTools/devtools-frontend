// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, describe, it} from 'mocha';
import sinon from 'sinon';

import {
  assertScreenshot,
  doubleRaf,
  querySelectorErrorOnMissing,
  renderElementIntoDOM,
} from '../../../testing/DOMHelpers.js';
import {setupLocaleHooks} from '../../../testing/LocaleHelpers.js';
import {setupSettingsHooks} from '../../../testing/SettingsHelpers.js';
import type * as Buttons from '../../../ui/components/buttons/buttons.js';
import * as UI from '../../../ui/legacy/legacy.js';
import * as AiAssistance from '../ai_assistance.js';

describe('OptInChangeDialog', () => {
  setupLocaleHooks();
  setupSettingsHooks();

  it('renders correctly', async () => {
    const component = new AiAssistance.OptInChangeDialog.OptInChangeDialog({
      onGotIt: () => {},
      onManageSettings: () => {},
    });
    renderElementIntoDOM(component);
    await component.updateComplete;

    await assertScreenshot('ai_assistance/opt_in_change_dialog.png');

    const h1 = querySelectorErrorOnMissing<HTMLElement>(component.element, 'h1');
    assert.strictEqual(h1.textContent?.trim(), 'AI assistance just got better');

    const items = component.element.querySelectorAll('main .item');
    assert.lengthOf(items, 3);

    const buttons = component.element.querySelectorAll('footer devtools-button');
    assert.lengthOf(buttons, 2);
    assert.strictEqual(buttons[0].textContent?.trim(), 'Manage in settings');
    assert.strictEqual(buttons[1].textContent?.trim(), 'Got it');
  });

  it('calls onGotIt when "Got it" button is clicked', async () => {
    const onGotIt = sinon.stub();
    const component = new AiAssistance.OptInChangeDialog.OptInChangeDialog({
      onGotIt,
      onManageSettings: () => {},
    });
    renderElementIntoDOM(component);
    await component.updateComplete;

    const buttons = Array.from(component.element.querySelectorAll('devtools-button'));
    const gotItButton =
        buttons.find(button => (button as Buttons.Button.Button).jslogContext === 'ai-assistance-v2-opt-in.got-it');
    assert.exists(gotItButton);
    (gotItButton as HTMLElement).click();

    sinon.assert.calledOnce(onGotIt);
  });

  it('calls onManageSettings when "Manage in settings" button is clicked', async () => {
    const onManageSettings = sinon.stub();
    const component = new AiAssistance.OptInChangeDialog.OptInChangeDialog({
      onGotIt: () => {},
      onManageSettings,
    });
    renderElementIntoDOM(component);
    await component.updateComplete;

    const buttons = Array.from(component.element.querySelectorAll('devtools-button'));
    const manageSettingsButton = buttons.find(
        button => (button as Buttons.Button.Button).jslogContext === 'ai-assistance-v2-opt-in.manage-settings');
    assert.exists(manageSettingsButton);
    (manageSettingsButton as HTMLElement).click();

    sinon.assert.calledOnce(onManageSettings);
  });

  describe('in a short container', () => {
    let previousGlassPaneContainer: Element|undefined;

    afterEach(() => {
      while (UI.Dialog.Dialog.hasInstance()) {
        UI.Dialog.Dialog.getInstance()?.hide();
      }
      if (previousGlassPaneContainer !== undefined) {
        UI.GlassPane.GlassPane.setContainer(previousGlassPaneContainer);
        previousGlassPaneContainer = undefined;
      }
    });

    it('renders correctly in a short container', async () => {
      previousGlassPaneContainer = UI.GlassPane.GlassPane.container(document) ?? document.body;
      const target = document.createElement('div');
      target.style.position = 'relative';
      target.style.width = '600px';
      target.style.height = '220px';
      renderElementIntoDOM(target, {includeCommonStyles: true, width: 600, height: 220});
      UI.GlassPane.GlassPane.setContainer(target);

      const inspectorViewStub = sinon.createStubInstance(UI.InspectorView.InspectorView);
      Object.assign(inspectorViewStub, {element: target});
      sinon.stub(UI.InspectorView.InspectorView, 'instance').returns(inspectorViewStub);

      AiAssistance.OptInChangeDialog.OptInChangeDialog.show({
        onGotIt: () => {},
        onManageSettings: () => {},
      });

      await doubleRaf();

      await assertScreenshot('ai_assistance/opt_in_change_dialog_short_viewport.png');
    });
  });
});

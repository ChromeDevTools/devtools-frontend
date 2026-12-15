// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import '../../ui/components/text_editor/text_editor.js';

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import * as Root from '../../core/root/root.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as Protocol from '../../generated/protocol.js';
import {
  assertScreenshot,
  dispatchInputEvent,
  dispatchPasteEvent,
  doubleRaf,
  raf,
  renderElementIntoDOM,
} from '../../testing/DOMHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import * as Buttons from '../../ui/components/buttons/buttons.js';
import * as UI from '../../ui/legacy/legacy.js';

import * as Console from './console.js';

describe('ConsolePinPane', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  it('correctly deletes the second pin when three pins exist', async () => {
    const consolePinPane = new Console.ConsolePinPane.ConsolePinPane();
    renderElementIntoDOM(consolePinPane);
    consolePinPane.wasShown();

    consolePinPane.addPin('1');
    consolePinPane.addPin('2');
    consolePinPane.addPin('3');

    await UI.Widget.Widget.allUpdatesComplete;

    const pins = consolePinPane.element.shadowRoot?.querySelectorAll('.console-pin');
    assert.strictEqual(pins?.length, 3, 'There should be 3 pins');

    const secondPinDeleteButton = pins?.[1].querySelector('.close-button');
    assert.exists(secondPinDeleteButton, 'Second pin should have a delete button');

    (secondPinDeleteButton as HTMLElement).click();

    await UI.Widget.Widget.allUpdatesComplete;

    const remainingPins = consolePinPane.element.shadowRoot?.querySelectorAll('.console-pin');
    assert.strictEqual(remainingPins?.length, 2, 'There should be 2 pins remaining');

    const pinTexts = Array.from(remainingPins || []).map(p => {
      return p.querySelector('devtools-text-editor')?.state.doc.toString();
    });
    assert.deepEqual(pinTexts, ['1', '3'], 'Remaining pins should have expressions "1" and "3"');
  });

  it('renders live expression pins with normal and error previews', async () => {
    const schedule = sinon.stub(Common.Throttler.Throttler.prototype, 'schedule').callThrough();
    const executionContext = sinon.createStubInstance(SDK.RuntimeModel.ExecutionContext);
    const debuggerModel = sinon.createStubInstance(SDK.DebuggerModel.DebuggerModel);
    debuggerModel.selectedCallFrame.returns(null);
    executionContext.runtimeModel = sinon.createStubInstance(SDK.RuntimeModel.RuntimeModel);
    executionContext.debuggerModel = debuggerModel;

    const evaluated = Promise.withResolvers<void>();
    const evaluatedExpressions = new Set<string>();
    executionContext.evaluateWithSelectedFrameFallback.callsFake(async options => {
      try {
        switch (options.expression) {
          case '\'hello\'':
            return {object: SDK.RemoteObject.RemoteObject.fromLocalObject('hello')};
          case '1 + 2':
            return {object: SDK.RemoteObject.RemoteObject.fromLocalObject(3)};
          case 'missingVar':
            return {
              object: SDK.RemoteObject.RemoteObject.fromLocalObject(undefined),
              exceptionDetails: {
                exceptionId: 1,
                text: 'Uncaught',
                lineNumber: 0,
                columnNumber: 0,
                exception: {
                  type: Protocol.Runtime.RemoteObjectType.Object,
                  subtype: Protocol.Runtime.RemoteObjectSubtype.Error,
                  className: 'ReferenceError',
                  description: 'ReferenceError: missingVar is not defined',
                },
              },
            };
          default:
            return {object: SDK.RemoteObject.RemoteObject.fromLocalObject(undefined)};
        }
      } finally {
        if (options.expression) {
          evaluatedExpressions.add(options.expression);
          if (evaluatedExpressions.size === 3) {
            evaluated.resolve();
          }
        }
      }
    });
    UI.Context.Context.instance().setFlavor(SDK.RuntimeModel.ExecutionContext, executionContext);

    const consolePinPane = new Console.ConsolePinPane.ConsolePinPane();
    consolePinPane.addPin('\'hello\'');
    consolePinPane.addPin('1 + 2');
    consolePinPane.addPin('missingVar');
    renderElementIntoDOM(consolePinPane, {includeCommonStyles: true, width: 500, height: 200});

    await evaluated.promise;
    // Stop further 250ms periodic ticks once all 3 pins have evaluated so
    // assertScreenshot()'s checkForPendingActivity() settles.
    schedule.resolves();
    await raf();
    await UI.Widget.Widget.allUpdatesComplete;
    await doubleRaf();
    (document.activeElement as HTMLElement | null)?.blur();

    await assertScreenshot('console/console_pin_pane.png');
  });

  describe('keyboard navigation', () => {
    it('does not add a redundant tabindex on the text editor host', async () => {
      const consolePinPane = new Console.ConsolePinPane.ConsolePinPane();
      renderElementIntoDOM(consolePinPane);
      consolePinPane.wasShown();

      consolePinPane.addPin('1 + 1');
      await UI.Widget.Widget.allUpdatesComplete;

      const editor = consolePinPane.element.shadowRoot?.querySelector('devtools-text-editor');
      assert.exists(editor);
      assert.isFalse(editor.hasAttribute('tabindex'));
    });

    it('allows Tab and Shift+Tab to move focus natively without discarding edits', async () => {
      const focusOut = sinon.spy();
      const consolePinPane = new Console.ConsolePinPane.ConsolePinPane();
      consolePinPane.focusOut = focusOut;
      renderElementIntoDOM(consolePinPane);
      consolePinPane.wasShown();

      consolePinPane.addPin('1');
      await UI.Widget.Widget.allUpdatesComplete;

      const editor = consolePinPane.element.shadowRoot?.querySelector('devtools-text-editor');
      assert.exists(editor);
      const codeMirror = editor.editor.contentDOM;

      editor.focus();
      editor.dispatch({changes: {from: 0, to: editor.state.doc.length, insert: ' 1 + 2 '}});

      const tabEvent = new KeyboardEvent('keydown', {key: 'Tab', bubbles: true, cancelable: true});
      codeMirror.dispatchEvent(tabEvent);
      assert.isFalse(tabEvent.defaultPrevented, 'Tab should allow native browser focus traversal');
      assert.strictEqual(editor.state.doc.toString(), ' 1 + 2 ', 'Tab should not discard uncommitted edits');
      sinon.assert.notCalled(focusOut);

      const shiftTabEvent = new KeyboardEvent('keydown', {key: 'Tab', shiftKey: true, bubbles: true, cancelable: true});
      codeMirror.dispatchEvent(shiftTabEvent);
      assert.isFalse(shiftTabEvent.defaultPrevented, 'Shift+Tab should allow native browser focus traversal');
      assert.strictEqual(editor.state.doc.toString(), ' 1 + 2 ', 'Shift+Tab should not discard uncommitted edits');
      sinon.assert.notCalled(focusOut);

      codeMirror.blur();
      await UI.Widget.Widget.allUpdatesComplete;
      assert.strictEqual(editor.state.doc.toString(), '1 + 2', 'Blurring should commit and trim the edited expression');
      assert.deepEqual(Common.Settings.Settings.instance().createLocalSetting('console-pins', []).get(), ['1 + 2']);
    });

    it('reverts uncommitted edits and focuses out on Escape', async () => {
      const focusOut = sinon.spy();
      const consolePinPane = new Console.ConsolePinPane.ConsolePinPane();
      consolePinPane.focusOut = focusOut;
      renderElementIntoDOM(consolePinPane);
      consolePinPane.wasShown();

      consolePinPane.addPin('1');
      await UI.Widget.Widget.allUpdatesComplete;

      const editor = consolePinPane.element.shadowRoot?.querySelector('devtools-text-editor');
      assert.exists(editor);
      const codeMirror = editor.editor.contentDOM;

      editor.focus();
      editor.dispatch({changes: {from: 0, to: editor.state.doc.length, insert: 'unsaved'}});

      const escapeEvent = new KeyboardEvent('keydown', {key: 'Escape', bubbles: true, cancelable: true});
      codeMirror.dispatchEvent(escapeEvent);
      assert.isTrue(escapeEvent.defaultPrevented);
      assert.strictEqual(editor.state.doc.toString(), '1');
      sinon.assert.calledOnce(focusOut);
    });
  });

  describe('Self-XSS Protection', () => {
    let setting: Common.Settings.Setting<boolean>;

    beforeEach(() => {
      setting = Common.Settings.Settings.instance().createSetting(
          'disable-self-xss-warning', false, Common.Settings.SettingStorageType.SYNCED);
      setting.set(false);
    });

    async function pasteIntoLiveExpression(consolePinPane: Console.ConsolePinPane.ConsolePinPane):
        Promise<{codeMirror: HTMLDivElement, dataTransfer: DataTransfer}> {
      const pins = consolePinPane.element.shadowRoot?.querySelectorAll('.console-pin');
      const codeMirror =
          pins?.[0]?.querySelector('devtools-text-editor')?.shadowRoot?.querySelector('.cm-content') || null;
      assert.instanceOf(codeMirror, HTMLDivElement);

      const dataTransfer = new DataTransfer();
      dataTransfer.setData('text/plain', 'foo');
      dispatchPasteEvent(codeMirror, {clipboardData: dataTransfer, bubbles: true});
      return {codeMirror, dataTransfer};
    }

    it('shows self-XSS warning which the user can disable', async () => {
      const consolePinPane = new Console.ConsolePinPane.ConsolePinPane();
      renderElementIntoDOM(consolePinPane);
      consolePinPane.wasShown();

      consolePinPane.addPin('1');
      await UI.Widget.Widget.allUpdatesComplete;

      const {codeMirror, dataTransfer} = await pasteIntoLiveExpression(consolePinPane);
      const dialogShadowRoot = document.body.querySelector<HTMLDivElement>('[data-devtools-glass-pane]')
                                   ?.shadowRoot?.querySelector('.widget')
                                   ?.shadowRoot ||
          null;
      assert.isNotNull(dialogShadowRoot);

      const title = dialogShadowRoot.querySelector('.title');
      assert.instanceOf(title, HTMLDivElement);
      assert.strictEqual(title.textContent, 'Do you trust this code?');

      const input = dialogShadowRoot.querySelector('input');
      assert.instanceOf(input, HTMLInputElement);
      input.value = 'allow pasting';
      dispatchInputEvent(input, {inputType: 'insertText', data: 'allow pasting', bubbles: true, composed: true});

      const allowButton = dialogShadowRoot.querySelector('.button')?.children[0];
      assert.deepEqual(allowButton?.textContent, 'Allow');
      assert.instanceOf(allowButton, Buttons.Button.Button);
      const settingChanged = new Promise(resolve => setting.addChangeListener(resolve));
      allowButton.click();
      await settingChanged;

      assert.isTrue(setting.get());

      dispatchPasteEvent(codeMirror, {clipboardData: dataTransfer, bubbles: true});
      const dialogContainer = document.body.querySelector<HTMLDivElement>('[data-devtools-glass-pane]');
      assert.isNull(dialogContainer);
    });

    it('does not show self-XSS warning when disabled via command line', async () => {
      const stub = sinon.stub(Root.Runtime.Runtime, 'queryParam');
      stub.withArgs('disableSelfXssWarnings').returns('true');

      const consolePinPane = new Console.ConsolePinPane.ConsolePinPane();
      renderElementIntoDOM(consolePinPane);
      consolePinPane.wasShown();

      consolePinPane.addPin('1');
      await UI.Widget.Widget.allUpdatesComplete;

      await pasteIntoLiveExpression(consolePinPane);
      const dialogContainer = document.body.querySelector<HTMLDivElement>('[data-devtools-glass-pane]');
      assert.isNull(dialogContainer);
    });
  });
});

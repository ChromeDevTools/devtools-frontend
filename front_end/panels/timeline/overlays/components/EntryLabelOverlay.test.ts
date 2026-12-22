// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import {
  dispatchClickEvent,
  dispatchFocusOutEvent,
  dispatchInputEvent,
  dispatchKeyDownEvent,
  dispatchPasteEvent,
  renderElementIntoDOM,
} from '../../../../testing/DOMHelpers.js';
import {setupLocaleHooks} from '../../../../testing/LocaleHelpers.js';

import * as Components from './components.js';

const {EntryLabelOverlay, DEFAULT_VIEW} = Components.EntryLabelOverlay;
type ViewInput = Components.EntryLabelOverlay.ViewInput;
type ViewOutput = Components.EntryLabelOverlay.ViewOutput;

describe('EntryLabelOverlay', () => {
  setupLocaleHooks();

  describe('view', () => {
    function createInput(input: Partial<ViewInput> = {}): ViewInput {
      return {
        inputText: '',
        label: '',
        isLabelEditable: true,
        inAIConsentDialogFlow: false,
        shouldDrawBelowEntry: false,
        entryHighlight: null,
        connectorColor: 'rgb(0, 0, 0)',
        aiButtonState: Components.EntryLabelOverlay.AIButtonState.HIDDEN,
        noLogging: false,
        isOffline: false,
        tooltipId: 'test-entry-label-tooltip',
        onStartEditing: sinon.spy(),
        onLabelInput: sinon.spy(),
        onLabelPaste: sinon.spy(),
        onEditComplete: sinon.spy(),
        onFocusOut: sinon.spy(),
        onDelete: sinon.spy(),
        onAIButtonClick: sinon.spy(),
        onLearnMoreClick: sinon.spy(),
        ...input,
      };
    }

    function createOutput(): ViewOutput {
      return {
        placeCursorAtInputEnd: () => {},
        logInputChange: () => {},
        inputFieldHeight: () => null,
      };
    }

    function renderView(input: ViewInput, output = createOutput()): {target: HTMLElement, inputField: HTMLElement} {
      const target = document.createElement('div');
      renderElementIntoDOM(target);
      DEFAULT_VIEW(input, output, target);
      const inputField = target.querySelector<HTMLElement>('.input-field');
      assert.isOk(inputField);
      return {target, inputField};
    }

    it('renders the label text and its aria-label', () => {
      const {inputField} = renderView(createInput({inputText: 'my label', label: 'my label', isLabelEditable: false}));
      assert.strictEqual(inputField.textContent, 'my label');
      assert.strictEqual(inputField.getAttribute('aria-label'), 'my label');
      assert.strictEqual(inputField.getAttribute('contenteditable'), 'false');
    });

    it('prompts for a label in the aria-label of an empty label', () => {
      const {inputField} = renderView(createInput());
      assert.strictEqual(inputField.getAttribute('aria-label'), 'Enter an annotation label');
      assert.strictEqual(inputField.getAttribute('contenteditable'), 'plaintext-only');
    });

    it('sets data-user-editing-label and autofocus only while the label is editable', () => {
      const output = createOutput();
      const {target, inputField} = renderView(createInput(), output);
      assert.strictEqual(target.getAttribute('data-user-editing-label'), 'true');
      assert.isTrue(inputField.hasAttribute('autofocus'));

      DEFAULT_VIEW(createInput({isLabelEditable: false}), output, target);
      assert.isFalse(target.hasAttribute('data-user-editing-label'));
      assert.isFalse(inputField.hasAttribute('autofocus'));
    });

    it('does not replace the text the user typed when it re-renders with that text', () => {
      const output = createOutput();
      const {target, inputField} = renderView(createInput(), output);
      // The user types into the input, and the presenter re-renders with the typed text.
      inputField.textContent = 'typed ';
      const typedText = inputField.firstChild;

      DEFAULT_VIEW(createInput({inputText: 'typed ', label: 'typed'}), output, target);

      // Replacing the text would move the caret to the start.
      assert.strictEqual(inputField.firstChild, typedText);
      assert.strictEqual(inputField.textContent, 'typed ');
    });

    it('applies the fake focus styling while the consent dialog is shown', () => {
      const {inputField} = renderView(createInput({inAIConsentDialogFlow: true}));
      assert.isTrue(inputField.classList.contains('fake-focus-state'));
    });

    it('calls onStartEditing on focus', () => {
      const input = createInput({isLabelEditable: false});
      const {inputField} = renderView(input);

      inputField.dispatchEvent(new FocusEvent('focus'));

      sinon.assert.calledOnce(input.onStartEditing as sinon.SinonSpy);
    });

    it('calls onStartEditing on double click', () => {
      const input = createInput({isLabelEditable: false});
      const {inputField} = renderView(input);

      inputField.dispatchEvent(new MouseEvent('dblclick'));

      sinon.assert.calledOnce(input.onStartEditing as sinon.SinonSpy);
    });

    it('calls onLabelInput with the text on input', () => {
      const input = createInput();
      const {inputField} = renderView(input);

      inputField.textContent = 'typed';
      dispatchInputEvent(inputField);

      sinon.assert.calledOnceWithExactly(input.onLabelInput as sinon.SinonSpy, 'typed');
    });

    it('calls onLabelPaste with the single-line text, limited to the max length', () => {
      const input = createInput({inputText: 'start ', label: 'start'});
      const {inputField} = renderView(input);
      const clipboardData = new DataTransfer();
      clipboardData.setData('text', `pasted\nlabel${'x'.repeat(200)}`);

      dispatchPasteEvent(inputField, {clipboardData, cancelable: true});

      const pasted = (input.onLabelPaste as sinon.SinonSpy).firstCall.args[0];
      assert.strictEqual(pasted, `start pastedlabel${'x'.repeat(84)}`);
      assert.lengthOf(pasted, EntryLabelOverlay.MAX_LABEL_LENGTH + 1);
    });

    for (const key of ['Enter', 'Escape']) {
      it(`blurs the input and calls onEditComplete when ${key} is pressed`, () => {
        const input = createInput({inputText: 'label', label: 'label'});
        const {inputField} = renderView(input);
        inputField.focus();
        assert.strictEqual(document.activeElement, inputField);

        dispatchKeyDownEvent(inputField, {key, bubbles: true});

        sinon.assert.calledOnce(input.onEditComplete as sinon.SinonSpy);
        assert.notStrictEqual(document.activeElement, inputField);
      });
    }

    it('does not call onEditComplete when Enter is pressed during composition', () => {
      const input = createInput({inputText: 'label', label: 'label'});
      const {inputField} = renderView(input);

      dispatchKeyDownEvent(inputField, {key: 'Enter', isComposing: true});

      sinon.assert.notCalled(input.onEditComplete as sinon.SinonSpy);
    });

    it('prevents typing once the label is longer than the max length', () => {
      const text = 'x'.repeat(EntryLabelOverlay.MAX_LABEL_LENGTH + 1);
      const {inputField} = renderView(createInput({inputText: text, label: text}));

      const typing = new KeyboardEvent('keydown', {key: 'a', cancelable: true});
      inputField.dispatchEvent(typing);
      const deleting = new KeyboardEvent('keydown', {key: 'Backspace', cancelable: true});
      inputField.dispatchEvent(deleting);

      const cmdSelectAll = new KeyboardEvent('keydown', {key: 'a', metaKey: true, cancelable: true});
      inputField.dispatchEvent(cmdSelectAll);

      assert.isTrue(typing.defaultPrevented);
      assert.isFalse(deleting.defaultPrevented);
      assert.isFalse(cmdSelectAll.defaultPrevented);
    });

    it('calls onFocusOut when the focus leaves the label', () => {
      const input = createInput();
      const {inputField} = renderView(input);

      dispatchFocusOutEvent(inputField, {bubbles: true, relatedTarget: document.body});

      sinon.assert.calledOnce(input.onFocusOut as sinon.SinonSpy);
    });

    it('does not call onFocusOut when the focus moves to the AI button', () => {
      const input = createInput({aiButtonState: Components.EntryLabelOverlay.AIButtonState.ENABLED});
      const {target, inputField} = renderView(input);
      const aiButton = target.querySelector<HTMLElement>('.ai-label-button');
      assert.isOk(aiButton);

      dispatchFocusOutEvent(inputField, {bubbles: true, relatedTarget: aiButton});

      sinon.assert.notCalled(input.onFocusOut as sinon.SinonSpy);
    });

    it('shows the delete button only for an editable, non-empty label', () => {
      const input = createInput({inputText: 'label', label: 'label'});
      const output = createOutput();
      const {target} = renderView(input, output);
      const deleteButton = target.querySelector<HTMLElement>('.delete-button');
      assert.isOk(deleteButton);
      dispatchClickEvent(deleteButton);
      sinon.assert.calledOnce(input.onDelete as sinon.SinonSpy);

      DEFAULT_VIEW(createInput(), output, target);
      assert.isNull(target.querySelector('.delete-button'));

      DEFAULT_VIEW(createInput({inputText: 'label', label: 'label', isLabelEditable: false}), output, target);
      assert.isNull(target.querySelector('.delete-button'));
    });

    it('renders the enabled AI button with a tooltip', () => {
      const input = createInput({aiButtonState: Components.EntryLabelOverlay.AIButtonState.ENABLED});
      const {target} = renderView(input);

      const aiButton = target.querySelector<HTMLElement>('.ai-label-button.enabled');
      assert.isOk(aiButton);
      dispatchClickEvent(aiButton);
      sinon.assert.calledOnce(input.onAIButtonClick as sinon.SinonSpy);

      const tooltip = target.querySelector('devtools-tooltip');
      assert.isOk(tooltip);
      assert.strictEqual(tooltip.id, 'test-entry-label-tooltip');
      assert.isOk(target.querySelector('devtools-button[aria-details="test-entry-label-tooltip"]'));
      assert.include(tooltip.textContent, 'This data may be seen by human reviewers');

      const learnMore = tooltip.querySelector<HTMLElement>('.tooltip-link');
      assert.isOk(learnMore);
      dispatchClickEvent(learnMore);
      sinon.assert.calledOnce(input.onLearnMoreClick as sinon.SinonSpy);
    });

    it('renders the logging-off disclaimer in the AI tooltip', () => {
      const {target} =
          renderView(createInput({aiButtonState: Components.EntryLabelOverlay.AIButtonState.ENABLED, noLogging: true}));
      const tooltip = target.querySelector('devtools-tooltip');
      assert.isOk(tooltip);
      assert.include(tooltip.textContent, 'This data won’t be used to improve Google’s AI models.');
    });

    it('renders the disabled AI button with the offline disclaimer and no settings link', () => {
      const {target} = renderView(
          createInput({aiButtonState: Components.EntryLabelOverlay.AIButtonState.DISABLED, isOffline: true}));
      const aiButton = target.querySelector<HTMLButtonElement>('.ai-label-button.disabled');
      assert.isOk(aiButton);
      assert.isTrue(aiButton.disabled);
      const tooltip = target.querySelector('devtools-tooltip');
      assert.isOk(tooltip);
      assert.include(tooltip.textContent, 'Auto annotations aren’t available because you are offline');
      assert.isNull(tooltip.querySelector('.tooltip-link'));
    });

    it('renders the loading state while the label is generated', () => {
      const {target} =
          renderView(createInput({aiButtonState: Components.EntryLabelOverlay.AIButtonState.GENERATING_LABEL}));
      const loading = target.querySelector<HTMLElement>('.ai-label-loading');
      assert.isOk(loading);
      assert.strictEqual(loading.textContent?.trim(), 'Generating label');
    });

    it('renders the error state when the generation failed', () => {
      const {target} =
          renderView(createInput({aiButtonState: Components.EntryLabelOverlay.AIButtonState.GENERATION_FAILED}));
      const error = target.querySelector<HTMLElement>('.ai-label-error');
      assert.isOk(error);
      assert.strictEqual(error.textContent?.trim(), 'Generation failed');
    });

    it('does not render the AI button when it is hidden', () => {
      const {target} = renderView(createInput());
      assert.isNull(target.querySelector('.ai-label-button'));
      assert.isNull(target.querySelector('devtools-tooltip'));
    });

    it('draws the connector and the box around the entry', () => {
      const {target, inputField} = renderView(createInput({
        connectorColor: 'rgb(1, 2, 3)',
        entryHighlight: {width: 50, height: 17, cutOffTop: true, cutOffBottom: false, cutOffRight: true},
      }));

      const line = target.querySelector('.connectorContainer line');
      assert.isOk(line);
      assert.strictEqual(line.getAttribute('x2'), '8');
      assert.strictEqual(line.getAttribute('y2'), '7');
      assert.strictEqual(line.getAttribute('stroke'), 'rgb(1, 2, 3)');
      const circle = target.querySelector('.connectorContainer circle');
      assert.isOk(circle);
      assert.strictEqual(circle.getAttribute('cy'), '8');
      assert.strictEqual(circle.getAttribute('fill'), 'rgb(1, 2, 3)');

      const entryHighlight = target.querySelector<HTMLElement>('.entry-highlight-wrapper');
      assert.isOk(entryHighlight);
      assert.strictEqual(entryHighlight.style.width, '50px');
      assert.strictEqual(entryHighlight.style.height, '17px');
      assert.isTrue(entryHighlight.classList.contains('cut-off-top'));
      assert.isTrue(entryHighlight.classList.contains('cut-off-right'));
      assert.isFalse(entryHighlight.classList.contains('cut-off-bottom'));

      // The label is drawn above the entry and shifted to the left.
      assert.strictEqual(inputField.style.transform, 'translateX(-8px)');
    });

    it('moves the label and the connector below the entry', () => {
      const {target, inputField} = renderView(createInput({
        shouldDrawBelowEntry: true,
        entryHighlight: {width: 50, height: 17, cutOffTop: false, cutOffBottom: false, cutOffRight: false},
      }));

      const connector = target.querySelector<SVGElement>('.connectorContainer');
      assert.isOk(connector);
      assert.strictEqual(connector.style.transform, 'translateY(24px) rotate(180deg)');
      // The label moves down by the visible height of the entry, twice the
      // connector height (17 + 2 * 7 = 31px) and its own height (100%).
      assert.match(inputField.style.transform, /^translateX\(8px\) translateY\(calc\((100% \+ 31px|31px \+ 100%)\)\)$/);
    });

    it('fills in the output callbacks', () => {
      const output = createOutput();
      const {inputField} = renderView(createInput({inputText: 'label', label: 'label'}), output);

      assert.isAbove(output.inputFieldHeight() ?? 0, 0);

      const onChange = sinon.spy();
      inputField.addEventListener('change', onChange);
      output.logInputChange();
      sinon.assert.calledOnce(onChange);

      output.placeCursorAtInputEnd();
      const range = window.getSelection()?.getRangeAt(0);
      assert.isOk(range);
      assert.isTrue(range.collapsed);
      assert.strictEqual(range.startContainer, inputField);
      assert.strictEqual(range.startOffset, inputField.childNodes.length);
    });
  });
});

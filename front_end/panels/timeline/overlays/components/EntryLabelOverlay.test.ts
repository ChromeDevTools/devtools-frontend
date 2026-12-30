// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../../../core/common/common.js';
import * as AiAssistanceModels from '../../../../models/ai_assistance/ai_assistance.js';
import {
  assertScreenshot,
  dispatchClickEvent,
  dispatchFocusOutEvent,
  dispatchInputEvent,
  dispatchKeyDownEvent,
  dispatchPasteEvent,
  raf,
  renderElementIntoDOM,
} from '../../../../testing/DOMHelpers.js';
import {updateHostConfig} from '../../../../testing/EnvironmentHelpers.js';
import {setupLocaleHooks} from '../../../../testing/LocaleHelpers.js';
import {setupSettingsHooks} from '../../../../testing/SettingsHelpers.js';
import {createViewFunctionStub, type ViewFunctionStub} from '../../../../testing/ViewFunctionHelpers.js';
import * as Dialogs from '../../../../ui/components/dialogs/dialogs.js';

import * as Components from './components.js';

const {EntryLabelOverlay, DEFAULT_VIEW} = Components.EntryLabelOverlay;
type ViewInput = Components.EntryLabelOverlay.ViewInput;
type ViewOutput = Components.EntryLabelOverlay.ViewOutput;

function enableAiLabels(): void {
  updateHostConfig({
    devToolsAiGeneratedTimelineLabels: {
      enabled: true,
    },
    aidaAvailability: {
      enabled: true,
    },
  });
}

function createCallTree(): AiAssistanceModels.AICallTree.AICallTree {
  return sinon.createStubInstance(AiAssistanceModels.AICallTree.AICallTree);
}

describe('EntryLabelOverlay', () => {
  describe('presenter', () => {
    setupLocaleHooks();
    setupSettingsHooks();
    function createViewOutput(): ViewOutput {
      return {
        placeCursorAtInputEnd: sinon.spy(),
        logInputChange: sinon.spy(),
        inputFieldHeight: sinon.stub<[], number|null>().returns(25),
      };
    }

    async function createOverlay(label = ''): Promise<{
      view: ViewFunctionStub<typeof EntryLabelOverlay>,
      output: ViewOutput,
      overlay: Components.EntryLabelOverlay.EntryLabelOverlay,
    }> {
      const output = createViewOutput();
      const view = createViewFunctionStub(EntryLabelOverlay, output);
      const overlay = new EntryLabelOverlay(undefined, view);
      overlay.label = label;
      renderElementIntoDOM(overlay, {allowMultipleChildren: true});
      await overlay.updateComplete;
      return {view, output, overlay};
    }

    it('makes an empty label editable', async () => {
      const {view} = await createOverlay();
      assert.strictEqual(view.input.inputText, '');
      assert.strictEqual(view.input.label, '');
      assert.isTrue(view.input.isLabelEditable);
    });

    it('makes a label that is loaded from the trace non-editable', async () => {
      const {view, overlay} = await createOverlay('loaded label');
      assert.strictEqual(view.input.inputText, 'loaded label');
      assert.strictEqual(view.input.label, 'loaded label');
      assert.isFalse(view.input.isLabelEditable);
      assert.isFalse(overlay.isLabelEditable);
    });

    it('gives each overlay a different tooltip id', async () => {
      const {view: view1} = await createOverlay();
      const {view: view2} = await createOverlay();
      assert.notStrictEqual(view1.input.tooltipId, view2.input.tooltipId);
    });

    it('passes shouldDrawBelowEntry to the view', async () => {
      const {view, overlay} = await createOverlay();
      overlay.shouldDrawBelowEntry = true;
      const input = await view.nextInput;
      assert.isTrue(input.shouldDrawBelowEntry);
    });

    it('trims the label, calls onLabelChange and logs the change on input', async () => {
      const {view, output, overlay} = await createOverlay();
      const onLabelChange = sinon.spy();
      overlay.onLabelChange = onLabelChange;

      view.input.onLabelInput('new label ');
      const input = await view.nextInput;

      sinon.assert.calledOnceWithExactly(onLabelChange, 'new label');
      sinon.assert.calledOnce(output.logInputChange as sinon.SinonSpy);
      assert.strictEqual(input.inputText, 'new label ');
      assert.strictEqual(input.label, 'new label');
    });

    it('does not call onLabelChange when only whitespace changes', async () => {
      const {view, output, overlay} = await createOverlay('label');
      const onLabelChange = sinon.spy();
      overlay.onLabelChange = onLabelChange;

      view.input.onLabelInput('label ');
      await view.nextInput;

      sinon.assert.notCalled(onLabelChange);
      sinon.assert.notCalled(output.logInputChange as sinon.SinonSpy);
    });

    it('updates the label and places the cursor at the end on paste', async () => {
      const {view, output, overlay} = await createOverlay();
      const onLabelChange = sinon.spy();
      overlay.onLabelChange = onLabelChange;

      view.input.onLabelPaste('pasted label');
      const input = await view.nextInput;

      sinon.assert.calledOnceWithExactly(onLabelChange, 'pasted label');
      assert.strictEqual(input.inputText, 'pasted label');
      sinon.assert.calledOnce(output.placeCursorAtInputEnd as sinon.SinonSpy);
    });

    it('makes the label editable, focuses it and places the cursor at the end when the user starts editing',
       async () => {
         const {view, output, overlay} = await createOverlay('label');
         const focus = sinon.spy(overlay, 'focus');

         view.input.onStartEditing();
         const input = await view.nextInput;

         assert.isTrue(input.isLabelEditable);
         sinon.assert.calledOnce(output.placeCursorAtInputEnd as sinon.SinonSpy);
         sinon.assert.calledOnce(focus);
         sinon.assert.callOrder(output.placeCursorAtInputEnd as sinon.SinonSpy, focus);
       });

    it('makes a non-empty label non-editable when editing is complete', async () => {
      const {view, overlay} = await createOverlay('label');
      const onRemove = sinon.spy();
      overlay.onRemove = onRemove;
      view.input.onStartEditing();
      await view.nextInput;

      view.input.onEditComplete();
      const input = await view.nextInput;

      assert.isFalse(input.isLabelEditable);
      sinon.assert.notCalled(onRemove);
    });

    it('calls onRemove once when an empty label loses focus', async () => {
      const {view, overlay} = await createOverlay();
      const onRemove = sinon.spy();
      overlay.onRemove = onRemove;

      view.input.onFocusOut();
      view.input.onFocusOut();
      await view.nextInput;

      sinon.assert.calledOnce(onRemove);
    });

    it('calls onRemove when the delete button is clicked', async () => {
      const {view, overlay} = await createOverlay('label');
      const onRemove = sinon.spy();
      overlay.onRemove = onRemove;

      view.input.onDelete();

      sinon.assert.calledOnce(onRemove);
    });

    it('focuses an editable label once the entry highlight is set', async () => {
      const {view, overlay} = await createOverlay();
      const focus = sinon.spy(overlay, 'focus');
      const entryHighlight = {width: 50, height: 17, cutOffTop: true, cutOffBottom: false, cutOffRight: false};

      overlay.entryHighlight = entryHighlight;
      const input = await view.nextInput;

      assert.deepEqual(input.entryHighlight, entryHighlight);
      sinon.assert.calledOnce(focus);
    });

    it('does not focus a non-editable label when the entry highlight is set', async () => {
      const {view, overlay} = await createOverlay('label');
      const focus = sinon.spy(overlay, 'focus');

      overlay.entryHighlight = {width: 50, height: 17, cutOffTop: false, cutOffBottom: false, cutOffRight: false};
      await view.nextInput;

      sinon.assert.notCalled(focus);
    });

    it('does not update when the same entry highlight is set again', async () => {
      const {view, overlay} = await createOverlay();
      overlay.entryHighlight = {width: 50, height: 17, cutOffTop: false, cutOffBottom: false, cutOffRight: false};
      await view.nextInput;
      const callCount = view.callCount;

      overlay.entryHighlight = {width: 50, height: 17, cutOffTop: false, cutOffBottom: false, cutOffRight: false};
      await overlay.updateComplete;

      sinon.assert.callCount(view, callCount);
    });

    it('returns the input field height from the view', async () => {
      const {overlay} = await createOverlay();
      assert.strictEqual(overlay.inputFieldHeight(), 25);
    });

    it('hides the AI button when the entry has no call tree', async () => {
      enableAiLabels();
      const {view} = await createOverlay();
      assert.strictEqual(view.input.aiButtonState, Components.EntryLabelOverlay.AIButtonState.HIDDEN);
    });

    it('shows the AI button when the label is empty and AI is available', async () => {
      enableAiLabels();
      const {view, overlay} = await createOverlay();
      overlay.callTree = createCallTree();
      const input = await view.nextInput;
      assert.strictEqual(input.aiButtonState, Components.EntryLabelOverlay.AIButtonState.ENABLED);
    });

    it('hides the AI button once the label is not empty', async () => {
      enableAiLabels();
      const {view, overlay} = await createOverlay();
      overlay.callTree = createCallTree();
      await view.nextInput;

      view.input.onLabelInput('label');
      const input = await view.nextInput;

      assert.strictEqual(input.aiButtonState, Components.EntryLabelOverlay.AIButtonState.HIDDEN);
    });

    it('shows a disabled AI button when AI is not available', async () => {
      updateHostConfig({
        devToolsAiGeneratedTimelineLabels: {
          enabled: true,
        },
        aidaAvailability: {
          enabled: false,
          blockedByAge: true,
        },
      });
      const {view, overlay} = await createOverlay();
      overlay.callTree = createCallTree();
      const input = await view.nextInput;
      assert.strictEqual(input.aiButtonState, Components.EntryLabelOverlay.AIButtonState.DISABLED);
    });

    it('generates a label when the AI button is clicked and the setting is enabled', async () => {
      enableAiLabels();
      Common.Settings.Settings.instance().createSetting('ai-annotations-enabled', false).set(true);
      const {view, output, overlay} = await createOverlay();
      const focus = sinon.spy(overlay, 'focus');
      const performanceAnnotations =
          sinon.createStubInstance(AiAssistanceModels.PerformanceAnnotations.PerformanceAnnotations);
      const generatedLabel = Promise.withResolvers<string>();
      performanceAnnotations.generateAIEntryLabel.returns(generatedLabel.promise);
      overlay.overridePerformanceAnnotationsForTest(performanceAnnotations);
      const callTree = createCallTree();
      overlay.callTree = callTree;
      await view.nextInput;
      const onLabelChange = sinon.spy();
      const labelChanged = new Promise<void>(resolve => {
        overlay.onLabelChange = label => {
          onLabelChange(label);
          resolve();
        };
      });

      view.input.onAIButtonClick();
      const generatingInput = await view.nextInput;
      assert.strictEqual(generatingInput.aiButtonState, Components.EntryLabelOverlay.AIButtonState.GENERATING_LABEL);
      sinon.assert.calledOnce(focus);
      generatedLabel.resolve('generated label');
      await labelChanged;
      const input = await view.nextInput;

      sinon.assert.calledOnceWithExactly(performanceAnnotations.generateAIEntryLabel, callTree);
      sinon.assert.calledOnceWithExactly(onLabelChange, 'generated label');
      assert.strictEqual(input.inputText, 'generated label');
      assert.strictEqual(input.aiButtonState, Components.EntryLabelOverlay.AIButtonState.HIDDEN);
      sinon.assert.called(output.placeCursorAtInputEnd as sinon.SinonSpy);
    });

    it('shows the consent dialog when the AI button is clicked and the setting is disabled', async () => {
      enableAiLabels();
      Common.Settings.Settings.instance().createSetting('ai-annotations-enabled', false).set(false);
      const userConsented = Promise.withResolvers<boolean>();
      const showFreDialog = sinon.stub(Dialogs.FreDialog.FreDialog, 'show').returns(userConsented.promise);
      const {view, overlay} = await createOverlay();
      overlay.callTree = createCallTree();
      await view.nextInput;
      const onRemove = sinon.spy();
      overlay.onRemove = onRemove;
      const onConsentDialogVisibilityChange = sinon.spy();
      overlay.onConsentDialogVisibilityChange = onConsentDialogVisibilityChange;

      view.input.onAIButtonClick();
      const input = await view.nextInput;

      sinon.assert.calledOnce(showFreDialog);
      sinon.assert.calledOnceWithExactly(onConsentDialogVisibilityChange, true);
      assert.isTrue(input.inAIConsentDialogFlow);
      // The empty label is not removed when the dialog takes the focus.
      input.onFocusOut();
      sinon.assert.notCalled(onRemove);

      userConsented.resolve(false);
      const inputAfterDialog = await view.nextInput;
      sinon.assert.calledTwice(onConsentDialogVisibilityChange);
      sinon.assert.calledWithExactly(onConsentDialogVisibilityChange.secondCall, false);
      assert.isFalse(inputAfterDialog.inAIConsentDialogFlow);
      assert.isTrue(inputAfterDialog.isLabelEditable);
    });
  });

  describe('view', () => {
    setupLocaleHooks();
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

    function renderViewForScreenshot(input: Partial<ViewInput>, options: {alignLeft?: boolean} = {}):
        {target: HTMLElement, inputField: HTMLElement} {
      const container = document.createElement('div');
      container.style.position = 'relative';
      container.style.width = '460px';
      container.style.height = '120px';
      container.style.display = 'flex';
      container.style.alignItems = 'center';
      if (options.alignLeft) {
        container.style.justifyContent = 'flex-start';
        container.style.paddingLeft = '60px';
      } else {
        container.style.justifyContent = 'center';
      }

      const target = document.createElement('div');
      target.style.width = '60px';
      container.appendChild(target);
      renderElementIntoDOM(container, {includeCommonStyles: true});

      const connectorColor = getComputedStyle(document.documentElement).getPropertyValue('--color-text-primary');
      DEFAULT_VIEW(createInput({
                     connectorColor,
                     entryHighlight: {
                       width: 60,
                       height: 17,
                       cutOffTop: false,
                       cutOffBottom: false,
                       cutOffRight: false,
                     },
                     ...input,
                   }),
                   createOutput(), target);

      const inputField = target.querySelector<HTMLElement>('.input-field');
      assert.isOk(inputField);
      // Hide the blinking text caret so screenshot tests remain deterministic.
      inputField.style.caretColor = 'transparent';
      inputField.focus();
      return {target, inputField};
    }

    it('renders an editable label with the delete button positioned at the top-right corner', async () => {
      const {target, inputField} = renderViewForScreenshot({inputText: 'Evaluate script', label: 'Evaluate script'});
      await raf();

      const deleteButton = target.querySelector<HTMLButtonElement>('.delete-button');
      assert.isOk(deleteButton);
      const inputRect = inputField.getBoundingClientRect();
      const deleteRect = deleteButton.getBoundingClientRect();
      assert.isBelow(deleteRect.top, inputRect.top);

      await assertScreenshot('timeline/entry_label_overlay_editing.png');
    });

    it('shows a focus outline on the delete button when focus-visible', () => {
      const {target} = renderViewForScreenshot({inputText: 'Evaluate script', label: 'Evaluate script'});
      const deleteButton = target.querySelector<HTMLButtonElement>('.delete-button');
      assert.isOk(deleteButton);

      deleteButton.focus({focusVisible: true});

      assert.isTrue(deleteButton.matches(':focus-visible'));
      const style = getComputedStyle(deleteButton);
      assert.strictEqual(style.outlineStyle, 'solid');
      assert.strictEqual(style.outlineWidth, '2px');
    });

    it('renders an empty label with the collapsed AI button centered vertically', async () => {
      const {target, inputField} =
          renderViewForScreenshot({aiButtonState: Components.EntryLabelOverlay.AIButtonState.ENABLED});
      await raf();

      const aiWrapper = target.querySelector<HTMLElement>('.ai-label-button-wrapper');
      assert.isOk(aiWrapper);
      const inputRect = inputField.getBoundingClientRect();
      const aiRect = aiWrapper.getBoundingClientRect();
      const inputCenterY = inputRect.top + inputRect.height / 2;
      const aiCenterY = aiRect.top + aiRect.height / 2;
      assert.closeTo(aiCenterY, inputCenterY, 1);

      await assertScreenshot('timeline/entry_label_overlay_ai_button.png');
    });

    it('renders the expanded AI label button centered vertically on focus', async () => {
      const {target, inputField} = renderViewForScreenshot(
          {aiButtonState: Components.EntryLabelOverlay.AIButtonState.ENABLED}, {alignLeft: true});
      await raf();

      const aiWrapper = target.querySelector<HTMLElement>('.ai-label-button-wrapper');
      const aiButton = target.querySelector<HTMLButtonElement>('.ai-label-button');
      assert.isOk(aiWrapper);
      assert.isOk(aiButton);
      // Disable the CSS transition so the expanded state settles immediately.
      aiWrapper.style.transition = 'none';
      aiButton.focus();
      await raf();

      const inputRect = inputField.getBoundingClientRect();
      const aiRect = aiWrapper.getBoundingClientRect();
      const inputCenterY = inputRect.top + inputRect.height / 2;
      const aiCenterY = aiRect.top + aiRect.height / 2;
      assert.closeTo(aiCenterY, inputCenterY, 1);

      await assertScreenshot('timeline/entry_label_overlay_ai_button_expanded.png');
    });
  });
});

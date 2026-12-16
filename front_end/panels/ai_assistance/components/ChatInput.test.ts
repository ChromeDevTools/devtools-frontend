// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import '../../../ui/kit/kit.js';

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import type * as Platform from '../../../core/platform/platform.js';
import * as SDK from '../../../core/sdk/sdk.js';
import * as AiAssistanceModel from '../../../models/ai_assistance/ai_assistance.js';
import {assertScreenshot, doubleRaf, renderElementIntoDOM} from '../../../testing/DOMHelpers.js';
import {createTarget} from '../../../testing/EnvironmentHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../../testing/LocaleHelpers.js';
import {createViewFunctionStub, type ViewFunctionStub} from '../../../testing/ViewFunctionHelpers.js';
import * as Snackbars from '../../../ui/components/snackbars/snackbars.js';
import * as AiAssistance from '../ai_assistance.js';

describe('ChatInput', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  function createComponent():
      [ViewFunctionStub<typeof AiAssistance.ChatInput.ChatInput>, AiAssistance.ChatInput.ChatInput] {
    const view = createViewFunctionStub(AiAssistance.ChatInput.ChatInput);
    const component = new AiAssistance.ChatInput.ChatInput(undefined, view);
    component.wasShown();
    component.performUpdate();
    return [view, component];
  }

  it('should disable the send button when the input is empty', async () => {
    const [view, component] = createComponent();

    sinon.assert.callCount(view, 1);
    const mockTextArea = document.createElement('textarea');
    assert.isDefined(view.input.textAreaRef);
    (view.input.textAreaRef as {value: HTMLTextAreaElement}).value = mockTextArea;
    assert.isTrue(view.input.isTextInputEmpty);

    component.setInputValue('test');

    sinon.assert.callCount(view, 2);
    assert.isFalse(view.input.isTextInputEmpty);

    component.setInputValue('');

    sinon.assert.callCount(view, 3);
    assert.isTrue(view.input.isTextInputEmpty);

    component.setInputValue('test');

    sinon.assert.callCount(view, 4);
    assert.isFalse(view.input.isTextInputEmpty);
  });

  it('should render read-only state correctly', async () => {
    const [view, component] = createComponent();
    component.isReadOnly = true;
    component.performUpdate();

    sinon.assert.callCount(view, 2);
    assert.isTrue(view.input.isReadOnly);
  });

  it('should truncate input value to maxlength in setInputValue', async () => {
    const [view, component] = createComponent();
    const mockTextArea = document.createElement('textarea');
    mockTextArea.maxLength = 10;
    assert.isDefined(view.input.textAreaRef);
    (view.input.textAreaRef as {value: HTMLTextAreaElement}).value = mockTextArea;

    component.setInputValue('a'.repeat(20));
    assert.strictEqual(mockTextArea.value, 'a'.repeat(10));
  });

  describe('multimodal input', () => {
    let target: SDK.Target.Target;
    let model: SDK.ScreenCaptureModel.ScreenCaptureModel;

    async function triggerImageUpload(view: ViewFunctionStub<typeof AiAssistance.ChatInput.ChatInput>, file: File) {
      const mockInput = document.createElement('input');
      const createElementStub = sinon.stub(document, 'createElement');
      createElementStub.callThrough();
      createElementStub.withArgs('input').returns(mockInput);
      view.input.onImageUpload(new Event('click'));
      createElementStub.restore();

      Object.defineProperty(mockInput, 'files', {
        value: [file],
        writable: false,
      });
      const nextInput = view.nextInput;
      mockInput.dispatchEvent(new Event('change'));
      if (file.size <= 10 * 1024 * 1024) {
        await nextInput;
      }
    }

    beforeEach(() => {
      target = createTarget();
      const maybeModel = target.model(SDK.ScreenCaptureModel.ScreenCaptureModel);
      assert.exists(maybeModel);
      model = maybeModel;
      SDK.TargetManager.TargetManager.instance().setScopeTarget(target);

      AiAssistance.ImageResize.setCompressImplementationForTest(async () => {
        return {data: 'dGVzdA==', mimeType: 'image/jpeg'};
      });
    });

    afterEach(() => {
      AiAssistance.ImageResize.setCompressImplementationForTest(null);
    });

    it('handles screenshot capture', async () => {
      const captureScreenshotStub = sinon.stub(model, 'captureScreenshot').resolves('screenshot-data');
      sinon.stub(SDK.TargetManager.TargetManager.instance(), 'primaryPageTarget').returns(target);
      const [view] = createComponent();

      // Simulate screenshot button click
      const nextInput = view.nextInput;
      view.input.onTakeScreenshot();

      // Wait for async operations
      await nextInput;

      sinon.assert.calledOnce(captureScreenshotStub);
      assert.deepEqual(view.input.imageInput, {
        isLoading: false,
        data: 'screenshot-data',
        mimeType: 'image/jpeg',
        inputType: AiAssistanceModel.AiAgent.MultimodalInputType.SCREENSHOT,
      });
    });

    it('handles image upload', async () => {
      const [view] = createComponent();
      const file = new File(['dummy'], 'dummy.jpg', {type: 'image/jpeg'});

      await triggerImageUpload(view, file);

      assert.exists(view.input.imageInput);
      assert.isFalse(view.input.imageInput.isLoading);
      assert.strictEqual(view.input.imageInput.data, 'dGVzdA==');
      assert.strictEqual(view.input.imageInput.mimeType, 'image/jpeg');
      assert.strictEqual(view.input.imageInput.inputType, AiAssistanceModel.AiAgent.MultimodalInputType.UPLOADED_IMAGE);
    });

    it('removes image input', async () => {
      const [view] = createComponent();
      const file = new File(['dummy'], 'dummy.jpg', {type: 'image/jpeg'});

      await triggerImageUpload(view, file);
      assert.isDefined(view.input.imageInput);

      view.input.onRemoveImageInput();
      assert.isUndefined(view.input.imageInput);
    });

    it('clears image input on submit', async () => {
      const [view, component] = createComponent();
      const file = new File(['dummy'], 'dummy.jpg', {type: 'image/jpeg'});

      await triggerImageUpload(view, file);
      component.setInputValue('test');

      const submitEvent = new SubmitEvent('submit', {cancelable: true});
      view.input.onSubmit(submitEvent);

      assert.isUndefined(view.input.imageInput);
    });

    it('preserves text and image input when onTextSubmit resolves to false', async () => {
      const [view, component] = createComponent();
      const mockTextArea = document.createElement('textarea');
      (view.input.textAreaRef as {value: HTMLTextAreaElement}).value = mockTextArea;
      const file = new File(['dummy'], 'dummy.jpg', {type: 'image/jpeg'});
      await triggerImageUpload(view, file);
      component.setInputValue('Explain this image');
      const submitDeferred = Promise.withResolvers<boolean>();
      component.onTextSubmit = () => submitDeferred.promise;

      view.input.onSubmit(new SubmitEvent('submit', {cancelable: true}));
      assert.strictEqual(mockTextArea.value, 'Explain this image');
      assert.isDefined(view.input.imageInput);

      submitDeferred.resolve(false);
      await submitDeferred.promise;

      assert.strictEqual(mockTextArea.value, 'Explain this image');
      assert.isDefined(view.input.imageInput);
    });

    it('clears text and image input when onTextSubmit resolves to true', async () => {
      const [view, component] = createComponent();
      const mockTextArea = document.createElement('textarea');
      (view.input.textAreaRef as {value: HTMLTextAreaElement}).value = mockTextArea;
      const file = new File(['dummy'], 'dummy.jpg', {type: 'image/jpeg'});
      await triggerImageUpload(view, file);
      component.setInputValue('Explain this image');
      const submitDeferred = Promise.withResolvers<boolean>();
      component.onTextSubmit = () => submitDeferred.promise;

      const enterEvent = new KeyboardEvent('keydown', {key: 'Enter', cancelable: true});
      Object.defineProperty(enterEvent, 'target', {value: mockTextArea});
      view.input.onTextAreaKeyDown(enterEvent);
      assert.strictEqual(mockTextArea.value, 'Explain this image');
      assert.isDefined(view.input.imageInput);

      submitDeferred.resolve(true);
      await submitDeferred.promise;

      assert.strictEqual(mockTextArea.value, '');
      assert.isUndefined(view.input.imageInput);
    });

    function createImageTransferEvents(): {paste: ClipboardEvent, dragOver: DragEvent, drop: DragEvent} {
      const file = new File(['dummy'], 'dummy.jpg', {type: 'image/jpeg'});
      const dataTransfer = new DataTransfer();
      dataTransfer.items.add(file);
      return {
        paste: new ClipboardEvent('paste', {
          clipboardData: dataTransfer,
          cancelable: true,
        }),
        dragOver: new DragEvent('dragover', {
          dataTransfer,
          cancelable: true,
        }),
        drop: new DragEvent('drop', {
          dataTransfer,
          cancelable: true,
        }),
      };
    }

    it('handles image paste from clipboard', async () => {
      const [view, component] = createComponent();
      component.conversationType = AiAssistanceModel.AiHistoryStorage.ConversationType.STYLING;
      component.multimodalInputEnabled = true;
      component.uploadImageInputEnabled = true;

      const {paste} = createImageTransferEvents();

      const nextInput = view.nextInput;
      view.input.onImagePaste(paste);
      await nextInput;

      assert.isTrue(paste.defaultPrevented);
      assert.deepEqual(view.input.imageInput, {
        isLoading: false,
        data: 'dGVzdA==',
        mimeType: 'image/jpeg',
        inputType: AiAssistanceModel.AiAgent.MultimodalInputType.UPLOADED_IMAGE,
      });
    });

    it('handles drag-and-drop image upload', async () => {
      const [view, component] = createComponent();
      component.multimodalInputEnabled = true;
      component.uploadImageInputEnabled = true;

      const {dragOver, drop} = createImageTransferEvents();

      view.input.onImageDragOver(dragOver);
      assert.isTrue(dragOver.defaultPrevented);
      const nextInput = view.nextInput;
      view.input.onImageDrop(drop);
      await nextInput;

      assert.isTrue(drop.defaultPrevented);
      assert.deepEqual(view.input.imageInput, {
        isLoading: false,
        data: 'dGVzdA==',
        mimeType: 'image/jpeg',
        inputType: AiAssistanceModel.AiAgent.MultimodalInputType.UPLOADED_IMAGE,
      });
    });

    it('accepts paste on non-styling conversation when upload is enabled', async () => {
      const [view, component] = createComponent();
      component.conversationType = AiAssistanceModel.AiHistoryStorage.ConversationType.NONE;
      component.multimodalInputEnabled = true;
      component.uploadImageInputEnabled = true;

      const {paste} = createImageTransferEvents();

      const pasteNextInput = view.nextInput;
      view.input.onImagePaste(paste);
      const pasteInput = await pasteNextInput;

      assert.isTrue(paste.defaultPrevented);
      assert.deepEqual(pasteInput.imageInput, {
        isLoading: false,
        data: 'dGVzdA==',
        mimeType: 'image/jpeg',
        inputType: AiAssistanceModel.AiAgent.MultimodalInputType.UPLOADED_IMAGE,
      });
    });

    it('accepts drop on non-styling conversation when upload is enabled', async () => {
      const [view, component] = createComponent();
      component.conversationType = AiAssistanceModel.AiHistoryStorage.ConversationType.NONE;
      component.multimodalInputEnabled = true;
      component.uploadImageInputEnabled = true;

      const {dragOver, drop} = createImageTransferEvents();

      view.input.onImageDragOver(dragOver);
      assert.isTrue(dragOver.defaultPrevented);

      const dropNextInput = view.nextInput;
      view.input.onImageDrop(drop);
      const dropInput = await dropNextInput;

      assert.isTrue(drop.defaultPrevented);
      assert.deepEqual(dropInput.imageInput, {
        isLoading: false,
        data: 'dGVzdA==',
        mimeType: 'image/jpeg',
        inputType: AiAssistanceModel.AiAgent.MultimodalInputType.UPLOADED_IMAGE,
      });
    });

    const ignoredImageTransferCases = [
      {
        reason: 'uploadImageInputEnabled is false',
        multimodalInputEnabled: true,
        uploadImageInputEnabled: false,
        blockedByCrossOrigin: false,
        isTextInputDisabled: false,
      },
      {
        reason: 'multimodalInputEnabled is false',
        multimodalInputEnabled: false,
        uploadImageInputEnabled: true,
        blockedByCrossOrigin: false,
        isTextInputDisabled: false,
      },
      {
        reason: 'default first-run flags are false',
        multimodalInputEnabled: false,
        uploadImageInputEnabled: false,
        blockedByCrossOrigin: false,
        isTextInputDisabled: false,
      },
      {
        reason: 'blockedByCrossOrigin is true',
        multimodalInputEnabled: true,
        uploadImageInputEnabled: true,
        blockedByCrossOrigin: true,
        isTextInputDisabled: false,
      },
      {
        reason: 'isTextInputDisabled is true',
        multimodalInputEnabled: true,
        uploadImageInputEnabled: true,
        blockedByCrossOrigin: false,
        isTextInputDisabled: true,
      },
    ];

    for (const {
           reason,
           multimodalInputEnabled,
           uploadImageInputEnabled,
           blockedByCrossOrigin,
           isTextInputDisabled,
         } of ignoredImageTransferCases) {
      it(`ignores paste and drop when ${reason}`, () => {
        const [view, component] = createComponent();
        component.conversationType = AiAssistanceModel.AiHistoryStorage.ConversationType.STYLING;
        component.multimodalInputEnabled = multimodalInputEnabled;
        component.uploadImageInputEnabled = uploadImageInputEnabled;
        component.blockedByCrossOrigin = blockedByCrossOrigin;
        component.isTextInputDisabled = isTextInputDisabled;

        const {paste, dragOver, drop} = createImageTransferEvents();
        view.input.onImagePaste(paste);
        view.input.onImageDragOver(dragOver);
        view.input.onImageDrop(drop);

        assert.isFalse(paste.defaultPrevented);
        assert.isFalse(dragOver.defaultPrevented);
        assert.isFalse(drop.defaultPrevented);
        assert.isUndefined(view.input.imageInput);
      });
    }

    it('ignores paste and drop while an image is already loading', async () => {
      const clock = sinon.useFakeTimers();
      const deferred = Promise.withResolvers<{data: string, mimeType: string}>();
      const compressStub = sinon.stub().returns(deferred.promise);
      AiAssistance.ImageResize.setCompressImplementationForTest(compressStub);

      const [view, component] = createComponent();
      component.multimodalInputEnabled = true;
      component.uploadImageInputEnabled = true;

      const {paste: initialPaste} = createImageTransferEvents();
      view.input.onImagePaste(initialPaste);
      assert.isTrue(initialPaste.defaultPrevented);
      sinon.assert.calledOnce(compressStub);

      await clock.tickAsync(100);
      assert.deepEqual(view.input.imageInput, {isLoading: true});

      const {paste, dragOver, drop} = createImageTransferEvents();
      view.input.onImagePaste(paste);
      view.input.onImageDragOver(dragOver);
      view.input.onImageDrop(drop);

      assert.isFalse(paste.defaultPrevented);
      assert.isFalse(dragOver.defaultPrevented);
      assert.isFalse(drop.defaultPrevented);
      sinon.assert.calledOnce(compressStub);

      const nextInput = view.nextInput;
      deferred.resolve({data: 'dGVzdA==', mimeType: 'image/jpeg'});
      await nextInput;
    });

    it('should clear image input on primary page change', async () => {
      const target = createTarget();
      const [view] = createComponent();

      // Set up initial state with an image and non-empty conversation
      const file = new File(['dummy'], 'dummy.jpg', {type: 'image/jpeg'});

      await triggerImageUpload(view, file);

      // Verify image input is present
      assert.isDefined(view.input.imageInput);

      // Trigger primary page changed
      const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
      assert.exists(resourceTreeModel);
      resourceTreeModel.dispatchEventToListeners(SDK.ResourceTreeModel.Events.PrimaryPageChanged, {
        frame: {url: 'https://example.com/new'} as SDK.ResourceTreeModel.ResourceTreeFrame,
        type: SDK.ResourceTreeModel.PrimaryPageChangeType.NAVIGATION,
      });

      // Verify image input is cleared
      assert.isUndefined(view.input.imageInput);
    });

    it('rejects image files larger than 10MB', async () => {
      const [view] = createComponent();
      const largeFile = new File([new ArrayBuffer(11 * 1024 * 1024)], 'large.png', {type: 'image/png'});
      const snackbarSpy = sinon.spy(Snackbars.Snackbar.Snackbar, 'show');

      await triggerImageUpload(view, largeFile);

      assert.isUndefined(view.input.imageInput);
      sinon.assert.calledOnce(snackbarSpy);
      assert.include(snackbarSpy.firstCall.args[0].message, 'File is too large');
    });

    it('handles image compression failures gracefully', async () => {
      AiAssistance.ImageResize.setCompressImplementationForTest(async () => {
        throw new Error('Failed to compress image');
      });
      const consoleErrorStub = sinon.stub(console, 'error');
      const [view] = createComponent();
      const file = new File(['test'], 'image.png', {type: 'image/png'});
      const snackbarSpy = sinon.spy(Snackbars.Snackbar.Snackbar, 'show');

      await triggerImageUpload(view, file);

      assert.isUndefined(view.input.imageInput);
      sinon.assert.calledOnce(snackbarSpy);
      assert.include(snackbarSpy.firstCall.args[0].message, 'Failed to upload image');
      sinon.assert.calledOnce(consoleErrorStub);
    });
  });

  describe('history navigation', () => {
    it('should navigate through prompts using ArrowUp and ArrowDown', async () => {
      const storage = AiAssistanceModel.AiHistoryStorage.AiHistoryStorage.instance();
      sinon.stub(storage, 'getRecentPrompts').returns(['prompt 2', 'prompt 1']);
      const [view] = createComponent();

      const mockTextArea = document.createElement('textarea');
      (view.input.textAreaRef as {value: HTMLTextAreaElement}).value = mockTextArea;

      // Type something uncommitted
      mockTextArea.value = 'uncommitted';
      mockTextArea.setSelectionRange(mockTextArea.value.length, mockTextArea.value.length);

      // Press ArrowUp
      const upEvent = new KeyboardEvent('keydown', {key: 'ArrowUp'});
      Object.defineProperty(upEvent, 'target', {value: mockTextArea});
      view.input.onTextAreaKeyDown(upEvent);
      assert.strictEqual(mockTextArea.value, 'prompt 2');

      // Press ArrowUp again (cursor is at the end of 'prompt 2', but it's a single line)
      view.input.onTextAreaKeyDown(upEvent);
      assert.strictEqual(mockTextArea.value, 'prompt 1');

      // Press ArrowDown
      const downEvent = new KeyboardEvent('keydown', {key: 'ArrowDown'});
      Object.defineProperty(downEvent, 'target', {value: mockTextArea});
      mockTextArea.setSelectionRange(mockTextArea.value.length, mockTextArea.value.length);
      view.input.onTextAreaKeyDown(downEvent);
      assert.strictEqual(mockTextArea.value, 'prompt 2');

      // Press ArrowDown again
      mockTextArea.setSelectionRange(mockTextArea.value.length, mockTextArea.value.length);
      view.input.onTextAreaKeyDown(downEvent);
      assert.strictEqual(mockTextArea.value, 'uncommitted');
    });

    it('should not navigate history if text is selected', async () => {
      const storage = AiAssistanceModel.AiHistoryStorage.AiHistoryStorage.instance();
      sinon.stub(storage, 'getRecentPrompts').returns(['prompt 2', 'prompt 1']);
      const [view] = createComponent();

      const mockTextArea = document.createElement('textarea');
      (view.input.textAreaRef as {value: HTMLTextAreaElement}).value = mockTextArea;

      mockTextArea.value = 'some text';
      mockTextArea.setSelectionRange(0, 4);  // 'some' is selected

      // Press ArrowUp
      const upEvent = new KeyboardEvent('keydown', {key: 'ArrowUp'});
      Object.defineProperty(upEvent, 'target', {value: mockTextArea});
      view.input.onTextAreaKeyDown(upEvent);
      assert.strictEqual(mockTextArea.value, 'some text');  // Should NOT have navigated
    });

    it('should not navigate history if cursor is not on the first/last line', async () => {
      const storage = AiAssistanceModel.AiHistoryStorage.AiHistoryStorage.instance();
      sinon.stub(storage, 'getRecentPrompts').returns(['prompt 2', 'prompt 1']);
      const [view] = createComponent();

      const mockTextArea = document.createElement('textarea');
      (view.input.textAreaRef as {value: HTMLTextAreaElement}).value = mockTextArea;

      mockTextArea.value = 'line 1\nline 2';
      mockTextArea.setSelectionRange(10, 10);  // Cursor at the end of line 2

      // Press ArrowUp
      const upEvent = new KeyboardEvent('keydown', {key: 'ArrowUp'});
      Object.defineProperty(upEvent, 'target', {value: mockTextArea});
      view.input.onTextAreaKeyDown(upEvent);
      assert.strictEqual(mockTextArea.value, 'line 1\nline 2');  // Should not have changed, just moves cursor up

      // Move cursor to line 1
      mockTextArea.setSelectionRange(2, 2);
      view.input.onTextAreaKeyDown(upEvent);
      assert.strictEqual(mockTextArea.value, 'prompt 2');

      // Now it's a single line 'prompt 2'. Cursor is at the end.
      // Press ArrowDown when cursor is at the end of line 1 (only line)
      const downEvent = new KeyboardEvent('keydown', {key: 'ArrowDown'});
      Object.defineProperty(downEvent, 'target', {value: mockTextArea});
      mockTextArea.setSelectionRange(mockTextArea.value.length, mockTextArea.value.length);
      view.input.onTextAreaKeyDown(downEvent);
      assert.strictEqual(mockTextArea.value, 'line 1\nline 2');  // Restored uncommitted
    });
  });

  describe('view', () => {
    class MockContext extends AiAssistanceModel.AiAgent.ConversationContext<string> {
      override readonly jslogContext = 'ai-context-file' as const;
      getIcon() {
        return document.createElement('span');
      }
      getTitle() {
        return 'test';
      }
      getItem() {
        return 'test';
      }
      override getOrigin(): SDK.SecurityOrigin.SecurityOrigin {
        return SDK.SecurityOrigin.SecurityOrigin.createUniqueOpaque();
      }
    }

    function createDefaultViewInput(): AiAssistance.ChatInput.ViewInput {
      return {
        isLoading: false,
        isTextInputEmpty: true,
        blockedByCrossOrigin: false,
        isTextInputDisabled: false,
        inputPlaceholder: 'Type a message...' as Platform.UIString.LocalizedString,
        textInputValue: '',
        context: null,
        isContextSelected: false,
        inspectElementToggled: false,
        disclaimerText: 'Disclaimer text',
        conversationType: AiAssistanceModel.AiHistoryStorage.ConversationType.STYLING,
        multimodalInputEnabled: false,
        uploadImageInputEnabled: false,
        isReadOnly: false,
        textAreaRef: {value: undefined},
        onContextClick: () => {},
        onInspectElementClick: () => {},
        onSubmit: () => {},
        onTextAreaKeyDown: () => {},
        onCancel: () => {},
        onNewConversation: () => {},
        onTextInputChange: () => {},
        onTakeScreenshot: () => {},
        onRemoveImageInput: () => {},
        onImageUpload: () => {},
        onImagePaste: () => {},
        onImageDragOver: () => {},
        onImageDrop: () => {},
        onContextRemoved: null,
        onContextAdd: null,
      };
    }

    it('renders correctly when multimodal is enabled', async () => {
      const target = document.createElement('div');
      renderElementIntoDOM(target, {includeCommonStyles: true});
      AiAssistance.ChatInput.DEFAULT_VIEW(
          {
            ...createDefaultViewInput(),
            multimodalInputEnabled: true,
            uploadImageInputEnabled: true,
          },
          undefined, target);
      await assertScreenshot('ai_assistance/chat_input_multimodal_enabled.png');
    });

    it('renders correctly when multimodal is disabled', async () => {
      const target = document.createElement('div');
      renderElementIntoDOM(target, {includeCommonStyles: true});
      AiAssistance.ChatInput.DEFAULT_VIEW(
          {
            ...createDefaultViewInput(),
          },
          undefined, target);
      await assertScreenshot('ai_assistance/chat_input_multimodal_disabled.png');
    });

    it('renders correctly with selected DOM node context and text', async () => {
      const target = document.createElement('div');
      renderElementIntoDOM(target, {includeCommonStyles: true});
      const node = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      node.nodeType.returns(Node.ELEMENT_NODE);
      node.nodeNameInCorrectCase.returns('div');
      node.getAttribute.withArgs('id').returns('main');
      node.getAttribute.withArgs('class').returns('card');
      node.classNames.returns(['card']);
      const context = new AiAssistanceModel.DOMNodeContext.DOMNodeContext(node);
      AiAssistance.ChatInput.DEFAULT_VIEW({
        ...createDefaultViewInput(),
        context,
        isContextSelected: true,
        inspectElementToggled: true,
        textInputValue: 'Explain this element',
        isTextInputEmpty: false,
        multimodalInputEnabled: true,
        uploadImageInputEnabled: true,
        onContextRemoved: () => {},
      },
                                          undefined, target);
      await doubleRaf();
      await assertScreenshot('ai_assistance/chat_input_with_context.png');
    });

    it('renders correctly when disabled with unselected context', async () => {
      const target = document.createElement('div');
      renderElementIntoDOM(target, {includeCommonStyles: true});
      const context = new MockContext();
      AiAssistance.ChatInput.DEFAULT_VIEW({
        ...createDefaultViewInput(),
        isTextInputDisabled: true,
        context,
        isContextSelected: false,
        onContextAdd: () => {},
        multimodalInputEnabled: true,
        uploadImageInputEnabled: true,
      },
                                          undefined, target);
      await doubleRaf();
      await assertScreenshot('ai_assistance/chat_input_disabled.png');
    });

    it('renders correctly in read-only state', async () => {
      const target = document.createElement('div');
      renderElementIntoDOM(target, {includeCommonStyles: true});
      AiAssistance.ChatInput.DEFAULT_VIEW({
        ...createDefaultViewInput(),
        isReadOnly: true,
      },
                                          undefined, target);
      await doubleRaf();
      await assertScreenshot('ai_assistance/chat_input_read_only.png');
    });

    it('renders correctly when blocked by cross-origin', async () => {
      const target = document.createElement('div');
      renderElementIntoDOM(target, {includeCommonStyles: true});
      AiAssistance.ChatInput.DEFAULT_VIEW({
        ...createDefaultViewInput(),
        blockedByCrossOrigin: true,
        isTextInputDisabled: true,
        multimodalInputEnabled: true,
        uploadImageInputEnabled: true,
      },
                                          undefined, target);
      await doubleRaf();
      await assertScreenshot('ai_assistance/chat_input_cross_origin_blocked.png');
    });

    it('shows the context pill and calls onContextClick', async () => {
      const target = document.createElement('div');
      renderElementIntoDOM(target);
      const onContextClick = sinon.stub();
      const context = new MockContext();
      AiAssistance.ChatInput.DEFAULT_VIEW(
          {
            ...createDefaultViewInput(),
            context,
            isContextSelected: true,
            onContextClick,
          },
          undefined, target);

      const pill = target.querySelector('.title') as HTMLElement;
      assert.isNotNull(pill);
      pill.click();
      sinon.assert.calledOnce(onContextClick);
    });

    it('calls onContextRemoved when the remove button is clicked', async () => {
      const target = document.createElement('div');
      renderElementIntoDOM(target);
      const onContextRemoved = sinon.stub();
      const context = new MockContext();
      AiAssistance.ChatInput.DEFAULT_VIEW(
          {
            ...createDefaultViewInput(),
            context,
            isContextSelected: true,
            onContextRemoved,
          },
          undefined, target);

      const removeButton = target.querySelector('.remove-context') as HTMLElement;
      assert.isNotNull(removeButton);
      removeButton.click();
      sinon.assert.calledOnce(onContextRemoved);
    });

    it('calls onContextAdd when the add button is clicked', async () => {
      const target = document.createElement('div');
      renderElementIntoDOM(target);
      const onContextAdd = sinon.stub();
      const context = new MockContext();
      AiAssistance.ChatInput.DEFAULT_VIEW(
          {
            ...createDefaultViewInput(),
            context,
            isContextSelected: false,
            onContextAdd,
          },
          undefined, target);

      const addButton = target.querySelector('.add-context') as HTMLElement;
      assert.isNotNull(addButton);
      addButton.click();
      sinon.assert.calledOnce(onContextAdd);
    });
    it('does not trigger onTextSubmit on submit event when input is empty', async () => {
      const [, component] = createComponent();
      const onTextSubmit = sinon.stub().returns(true);
      component.onTextSubmit = onTextSubmit;

      const event = new SubmitEvent('submit', {cancelable: true});
      component.onSubmit(event);

      sinon.assert.notCalled(onTextSubmit);
    });
  });
});

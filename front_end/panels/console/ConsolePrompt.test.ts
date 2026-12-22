// Copyright 2023 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import '../../ui/kit/kit.js';

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import * as Host from '../../core/host/host.js';
import * as SDK from '../../core/sdk/sdk.js';
import type * as Protocol from '../../generated/protocol.js';
import {assertScreenshot, doubleRaf, raf, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {createTarget} from '../../testing/EnvironmentHelpers.js';
import {expectCall} from '../../testing/ExpectStubCall.js';
import {registerNoopActions, setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {dispatchEvent} from '../../testing/MockConnection.js';
import * as CodeMirror from '../../third_party/codemirror.next/codemirror.next.js';
import * as TextEditor from '../../ui/components/text_editor/text_editor.js';
import * as UI from '../../ui/legacy/legacy.js';
import * as Settings from '../../ui/settings/settings.js';

import * as Console from './console.js';

function compileScriptResponse(exception?: string): Protocol.Runtime.CompileScriptResponse {
  const exceptionDetails = exception ? {exception: {description: exception}} : undefined;
  return {exceptionDetails, getError: () => {}} as unknown as Protocol.Runtime.CompileScriptResponse;
}

describe('ConsoleContextSelector', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks({overrideAutoStartModels: new Set([SDK.RuntimeModel.RuntimeModel])});
  let target: SDK.Target.Target;
  let targetContext: SDK.RuntimeModel.ExecutionContext;
  let consolePrompt: Console.ConsolePrompt.ConsolePrompt;
  let evaluateOnTarget: sinon.SinonStub;
  let compileScript: sinon.SinonStub;
  let editor: TextEditor.TextEditor.TextEditor;

  beforeEach(() => {
    sinon.stub(Host.AidaClient.HostConfigTracker.instance(), 'pollAidaAvailability').callsFake(async () => {});
    sinon.stub(Host.AidaClient.AidaClient, 'checkAccessPreconditions')
        .resolves(Host.AidaClient.AidaAccessPreconditions.AVAILABLE);
    registerNoopActions(['console.clear', 'console.clear.history', 'console.create-pin']);

    Common.Settings.Settings.instance().resolve(Settings.ConsoleSettings.consoleEagerEvalSettingDescriptor).set(false);
    consolePrompt = new Console.ConsolePrompt.ConsolePrompt();
    editor = consolePrompt.element.querySelector('devtools-text-editor')!;
    setCodeMirrorContent('foo');

    target = createTarget();
    targetContext = createExecutionContext(target);
    UI.Context.Context.instance().setFlavor(SDK.RuntimeModel.ExecutionContext, targetContext);
    evaluateOnTarget = sinon.stub(target.runtimeAgent(), 'invoke_evaluate');
    compileScript = sinon.stub(target.runtimeAgent(), 'invoke_compileScript').resolves(compileScriptResponse());

    Common.Settings.Settings.instance().createSetting('ai-code-completion-enabled', false);
  });

  let id = 0;

  function createExecutionContext(target: SDK.Target.Target): SDK.RuntimeModel.ExecutionContext {
    ++id;
    dispatchEvent(target, 'Runtime.executionContextCreated', {
      context: {
        id: id as Protocol.Runtime.ExecutionContextId,
        origin: 'http://example.com',
        name: `c${id}`,
        uniqueId: `c${id}`,
        auxData: {
          frameId: 'f2',
        },
      },
    });
    const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
    assert.exists(runtimeModel);
    const executionContext = runtimeModel.executionContext(id);
    assert.exists(executionContext);
    return executionContext;
  }

  function dispatchKeydown(key: string, options: Omit<KeyboardEventInit, 'key'> = {}): void {
    editor.editor.contentDOM.dispatchEvent(new KeyboardEvent('keydown', {
      key,
      bubbles: true,
      ...options,
    }));
  }

  function setCodeMirrorContent(
      content: string, {selectionHead}: {selectionHead: number} = {selectionHead: content.length}) {
    editor.dispatch({
      changes: {from: 0, to: editor.state.doc.length, insert: content},
      selection: {anchor: selectionHead},
    });
  }

  it('evaluates on enter', async () => {
    const evaluated = expectCall(evaluateOnTarget);
    dispatchKeydown('Enter');
    await evaluated;

    sinon.assert.calledOnce(evaluateOnTarget);
    const args = evaluateOnTarget.firstCall.args[0];
    assert.strictEqual(args.expression, 'foo');
    assert.strictEqual(args.uniqueContextId, targetContext.uniqueId);

    const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
    assert.exists(consoleModel);
    const messages = consoleModel.messages();
    assert.lengthOf(messages, 1);
    assert.strictEqual(messages[0].messageText, 'foo');
  });

  it('evaluates object literal on enter', async () => {
    setCodeMirrorContent('{a: 1, b: 2}');
    const evaluated = expectCall(evaluateOnTarget);
    dispatchKeydown('Enter');
    await evaluated;

    sinon.assert.calledOnce(evaluateOnTarget);
    const args = evaluateOnTarget.firstCall.args[0];
    assert.strictEqual(args.expression, '({a: 1, b: 2})');
    assert.strictEqual(args.uniqueContextId, targetContext.uniqueId);

    const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
    assert.exists(consoleModel);
    const messages = consoleModel.messages();
    assert.lengthOf(messages, 1);
    assert.strictEqual(messages[0].messageText, '{a: 1, b: 2}');
  });

  for (const {label, input} of [{label: 'unquoted phrase', input: 'allow pasting'},
                                {label: 'double-quoted phrase', input: '"allow pasting"'},
                                {label: 'single-quoted phrase', input: '\'allow pasting\''},
                                {label: 'curly-quoted phrase', input: '“allow pasting”'},
  ]) {
    it(`allows pasting for ${label}`, async () => {
      const setting = Common.Settings.Settings.instance().createSetting('disable-self-xss-warning', false,
                                                                        Common.Settings.SettingStorageType.SYNCED);
      setting.set(false);

      consolePrompt.showSelfXssWarning();
      setCodeMirrorContent(input);
      dispatchKeydown('Enter');
      await raf();

      assert.isTrue(setting.get());
      sinon.assert.notCalled(evaluateOnTarget);
    });
  }

  for (const {label,
              input,
              evaluates} of [{label: 'arbitrary expression', input: 'foo', evaluates: true},
                             {label: 'partial quoted phrase', input: '"allow"', evaluates: true},
                             {label: 'empty input', input: '', evaluates: false},
                             {label: 'unclosed single-quoted phrase', input: '\'allow pasting', evaluates: true},
  ]) {
    it(`rejects ${label} when confirming self-XSS warning`, async () => {
      const setting = Common.Settings.Settings.instance().createSetting('disable-self-xss-warning', false,
                                                                        Common.Settings.SettingStorageType.SYNCED);
      setting.set(false);

      consolePrompt.showSelfXssWarning();
      setCodeMirrorContent(input);
      const evaluated = evaluates ? expectCall(evaluateOnTarget) : raf();
      dispatchKeydown('Enter');
      await evaluated;

      assert.isFalse(setting.get());
    });
  }

  it('does not evaluate incomplete expression', async () => {
    compileScript.resolves(compileScriptResponse('SyntaxError: Unexpected end of input'));

    // An incomplete expression gets a new line instead of being evaluated.
    const newLineInserted = consolePrompt.once(Console.ConsolePrompt.Events.TEXT_CHANGED);
    dispatchKeydown('Enter');
    await newLineInserted;

    assert.strictEqual(editor.state.doc.toString(), 'foo\n');
    sinon.assert.notCalled(evaluateOnTarget);
  });

  it('evaluate incomplete expression if forced', async () => {
    compileScript.resolves(compileScriptResponse('SyntaxError: Unexpected end of input'));

    const evaluated = expectCall(evaluateOnTarget);
    dispatchKeydown('Ctrl-Enter');
    await evaluated;

    sinon.assert.called(evaluateOnTarget);
  });

  it('does not evaluate if the current context has changed', async () => {
    const anotherTarget = createTarget();
    const anotherTargetContext = createExecutionContext(target);
    const evaluateOnAnotherTarget = sinon.stub(anotherTarget.runtimeAgent(), 'invoke_evaluate');

    sinon.stub(anotherTarget.runtimeAgent(), 'invoke_compileScript').resolves(compileScriptResponse());

    // When the context changes, the prompt gets a new line instead of evaluating.
    const newLineInserted = consolePrompt.once(Console.ConsolePrompt.Events.TEXT_CHANGED);
    dispatchKeydown('Enter');

    UI.Context.Context.instance().setFlavor(SDK.RuntimeModel.ExecutionContext, anotherTargetContext);
    await newLineInserted;

    sinon.assert.notCalled(evaluateOnAnotherTarget);
    sinon.assert.notCalled(evaluateOnTarget);
  });

  it('handles event sequence correctly', async () => {
    const stub = sinon.stub(TextEditor.TextEditorHistory.TextEditorHistory.prototype, 'moveHistory');
    // Verify that ArrowUp with repeat does not move history.
    dispatchKeydown('ArrowUp', {repeat: true});
    sinon.assert.notCalled(stub);

    // Verify that ArrowUp does move history.
    dispatchKeydown('ArrowUp');
    sinon.assert.calledOnceWithExactly(stub, TextEditor.TextEditorHistory.Direction.BACKWARD);
    stub.resetHistory();

    // Verify that ArrowDown with repeat does not move history.
    dispatchKeydown('ArrowDown', {repeat: true});
    sinon.assert.notCalled(stub);

    // Verify that ArrowDown does move history.
    dispatchKeydown('ArrowDown');
    sinon.assert.calledOnceWithExactly(stub, TextEditor.TextEditorHistory.Direction.FORWARD);
  });

  it('insertText replaces content, places caret at end, and scrolls into view', () => {
    // editor already has 'foo' from beforeEach
    assert.strictEqual(editor.state.doc.toString(), 'foo');

    const dispatchSpy = sinon.spy(editor, 'dispatch');
    const text = 'await fetch("https://example.com")';
    consolePrompt.insertText(text);

    // Replaces existing content
    assert.strictEqual(editor.state.doc.toString(), text);

    // Caret is at the end
    const selection = editor.state.selection.main;
    assert.strictEqual(selection.anchor, text.length);

    // scrollIntoView was requested
    sinon.assert.calledOnce(dispatchSpy);
    const transaction = dispatchSpy.firstCall.args[0] as {scrollIntoView?: boolean};
    assert.isTrue(transaction.scrollIntoView);
  });

  it('preserves editor content across performUpdate after reconnecting to the DOM', () => {
    renderElementIntoDOM(consolePrompt);
    consolePrompt.detach();
    renderElementIntoDOM(consolePrompt);

    setCodeMirrorContent('inspect(document.body)');
    consolePrompt.performUpdate();

    assert.strictEqual(consolePrompt.text(), 'inspect(document.body)');
  });

  it('disposes previous AiCodeCompletionProvider when aiCodeCompletionConfig changes', () => {
    const firstProvider = sinon.createStubInstance(TextEditor.AiCodeCompletionProvider.AiCodeCompletionProvider);
    firstProvider.extension.returns([]);
    const secondProvider = sinon.createStubInstance(TextEditor.AiCodeCompletionProvider.AiCodeCompletionProvider);
    secondProvider.extension.returns([]);
    const createInstanceStub =
        sinon.stub(TextEditor.AiCodeCompletionProvider.AiCodeCompletionProvider, 'createInstance');
    createInstanceStub.onFirstCall().returns(firstProvider);
    createInstanceStub.onSecondCall().returns(secondProvider);

    const configA = {} as TextEditor.AiCodeCompletionProvider.AiCodeCompletionConfig;
    const configB = {} as TextEditor.AiCodeCompletionProvider.AiCodeCompletionConfig;
    consolePrompt.aiCodeCompletionConfig = configA;
    sinon.assert.notCalled(firstProvider.dispose);

    consolePrompt.aiCodeCompletionConfig = configB;
    sinon.assert.calledOnce(firstProvider.dispose);
    sinon.assert.notCalled(secondProvider.dispose);

    consolePrompt.aiCodeCompletionConfig = undefined;
    sinon.assert.calledOnce(secondProvider.dispose);
  });
});

describe('view', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();

  function renderPromptView(
      {doc, previewText, eagerEvalEnabled = true, isIncomplete = false}:
          {doc: string, previewText?: string, eagerEvalEnabled?: boolean, isIncomplete?: boolean}): void {
    const promptContainer = document.createElement('div');
    promptContainer.id = 'console-prompt';
    promptContainer.className = 'source-code';
    promptContainer.style.position = 'relative';
    promptContainer.style.margin = '0 var(--sys-size-10) 0 var(--sys-size-9)';

    const target = document.createElement('devtools-widget');
    target.classList.add('widget');
    promptContainer.appendChild(target);

    renderElementIntoDOM(promptContainer, {
      includeCommonStyles: true,
      width: 400,
      height: 120,
    });

    const preview = previewText !== undefined ? document.createDocumentFragment() : null;
    if (preview && previewText !== undefined) {
      const span = document.createElement('span');
      span.textContent = previewText;
      preview.appendChild(span);
    }

    const editorState = CodeMirror.EditorState.create({
      doc,
      extensions: [TextEditor.Config.baseConfiguration(doc)],
    });

    Console.ConsolePrompt.DEFAULT_VIEW(
        {
          editorState,
          eagerEvalEnabled,
          preview,
          isIncomplete,
          onBelowEditorClick: () => {},
        },
        {},
        target,
    );
  }

  it('renders prompt icon and eager preview aligned in the left gutter', async () => {
    renderPromptView({doc: '1 + 2', previewText: '3'});
    await doubleRaf();
    await assertScreenshot('console/console_prompt_eager_preview.png');
  });

  it('renders incomplete prompt icon state', async () => {
    renderPromptView({doc: '1 +', isIncomplete: true});
    await doubleRaf();
    await assertScreenshot('console/console_prompt_incomplete.png');
  });

  it('applies scoped objectValueStyles to eager preview values', async () => {
    const promptContainer = document.createElement('div');
    const target = document.createElement('devtools-widget');
    target.classList.add('widget');
    promptContainer.appendChild(target);
    renderElementIntoDOM(promptContainer, {includeCommonStyles: true, width: 400, height: 120});

    const preview = document.createDocumentFragment();
    const span = document.createElement('span');
    span.className = 'object-value-number';
    span.textContent = '42';
    preview.appendChild(span);

    const editorState = CodeMirror.EditorState.create({
      doc: '40 + 2',
      extensions: [TextEditor.Config.baseConfiguration('40 + 2')],
    });
    Console.ConsolePrompt.DEFAULT_VIEW(
        {editorState, eagerEvalEnabled: true, preview, isIncomplete: false, onBelowEditorClick: () => {}},
        {},
        target,
    );
    await doubleRaf();

    const previewContainer = target.querySelector<HTMLElement>('.console-eager-inner-preview');
    const valueSpan = target.querySelector<HTMLElement>('.object-value-number');
    assert.exists(previewContainer);
    assert.exists(valueSpan);
    // Verify objectValue.css applies --sys-color-token-number rather than inheriting preview text color.
    assert.notStrictEqual(getComputedStyle(valueSpan).color, getComputedStyle(previewContainer).color);
  });
});

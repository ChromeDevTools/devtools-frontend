// Copyright 2023 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../../../core/common/common.js';
import * as Host from '../../../../core/host/host.js';
import * as Platform from '../../../../core/platform/platform.js';
import * as Root from '../../../../core/root/root.js';
import * as SDK from '../../../../core/sdk/sdk.js';
import * as TextUtils from '../../../../core/text_utils/text_utils.js';
import {
  dispatchInputEvent,
  dispatchPasteEvent,
  doubleRaf,
  renderElementIntoDOM,
} from '../../../../testing/DOMHelpers.js';
import {expectConsoleLogs, updateHostConfig} from '../../../../testing/EnvironmentHelpers.js';
import {expectCall, spyCall} from '../../../../testing/ExpectStubCall.js';
import {setupGlobalTestUniverseHooks} from '../../../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../../../testing/LocaleHelpers.js';
import {setupRuntimeHooks} from '../../../../testing/RuntimeHelpers.js';
import {createViewFunctionStub} from '../../../../testing/ViewFunctionHelpers.js';
import * as Buttons from '../../../components/buttons/buttons.js';
import * as TextEditor from '../../../components/text_editor/text_editor.js';
import {render} from '../../../lit/lit.js';
import * as UI from '../../legacy.js';

import * as SourceFrame from './source_frame.js';

const {urlString} = Platform.DevToolsPath;

describe('SourceFrame', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  setupRuntimeHooks();
  expectConsoleLogs({warn: ['Measure loop restarted more than 5 times']});

  let setting: Common.Settings.Setting<boolean>;

  beforeEach(() => {
    setting = Common.Settings.Settings.instance().createSetting('disable-self-xss-warning', false,
                                                                Common.Settings.SettingStorageType.SYNCED);
    setting.set(false);
  });

  async function createSourceFrame(content: string): Promise<SourceFrame.SourceFrame.SourceFrameImpl> {
    const sourceFrame =
        new SourceFrame.SourceFrame.SourceFrameImpl(async () => TextUtils.ContentData.EMPTY_TEXT_CONTENT_DATA);
    await sourceFrame.setContent(content);
    return sourceFrame;
  }

  async function pasteIntoSourceFrame(): Promise<{codeMirror: HTMLDivElement, dataTransfer: DataTransfer}> {
    const sourceFrame = await createSourceFrame('Example');
    const codeMirror =
        sourceFrame.element.querySelector('devtools-text-editor')?.shadowRoot?.querySelector('.cm-content') || null;
    assert.instanceOf(codeMirror, HTMLDivElement);

    const dataTransfer = new DataTransfer();
    dataTransfer.setData('text/plain', 'foo');
    dispatchPasteEvent(codeMirror, {clipboardData: dataTransfer, bubbles: true});
    return {codeMirror, dataTransfer};
  }

  it('finds string by simple regex', async () => {
    const sourceFrame = await createSourceFrame('Example');

    sourceFrame.performSearch(
        new UI.SearchableView.SearchConfig('xa', /* caseSensitive */ false, /* wholeWord */ false, /* isRegex */ true),
        true);
    sourceFrame.jumpToSearchResult(0);

    assert.strictEqual(sourceFrame.textEditor.state.selection.main.from, 1);
    assert.strictEqual(sourceFrame.textEditor.state.selection.main.to, 3);
  });

  it('does not match always-empty match regex', async () => {
    const sourceFrame = await createSourceFrame('Example');

    sourceFrame.performSearch(
        new UI.SearchableView.SearchConfig('Z*', /* caseSensitive */ false, /* wholeWord */ false, /* isRegex */ true),
        true);

    // Check that the search did not find anything.
    // We do this in a roundabout way: select the whole document, then try to select
    // the search result and finally verify that the whole document selection
    // has not changed.
    const dummySelection =
        sourceFrame.textEditor.createSelection({lineNumber: 0, columnNumber: 0}, {lineNumber: 0, columnNumber: 7});
    sourceFrame.textEditor.dispatch({selection: dummySelection});
    sourceFrame.jumpToSearchResult(1);

    assert.strictEqual(sourceFrame.textEditor.state.selection.main.from, 0);
    assert.strictEqual(sourceFrame.textEditor.state.selection.main.to, 7);
  });

  it('skips empty matches and finds non-empty match by regex', async () => {
    const sourceFrame = await createSourceFrame('Example');

    sourceFrame.performSearch(
        new UI.SearchableView.SearchConfig('a?', /* caseSensitive */ false, /* wholeWord */ false, /* isRegex */ true),
        true);

    sourceFrame.jumpToSearchResult(0);

    assert.strictEqual(sourceFrame.textEditor.state.selection.main.from, 2);
    assert.strictEqual(sourceFrame.textEditor.state.selection.main.to, 3);
  });

  describe('search horizontal scrolling', () => {
    async function createScrollableSourceFrame(content: string): Promise<SourceFrame.SourceFrame.SourceFrameImpl> {
      const sourceFrame = new SourceFrame.SourceFrame.SourceFrameImpl(
          async () => new TextUtils.ContentData.ContentData(content, false, 'text/javascript'));
      sourceFrame.element.style.display = 'block';
      sourceFrame.element.style.width = '500px';
      sourceFrame.element.style.height = '150px';
      sourceFrame.textEditor.style.display = 'block';
      sourceFrame.textEditor.style.width = '500px';
      sourceFrame.textEditor.style.height = '150px';
      const originalSetContent = sourceFrame.setContent.bind(sourceFrame);
      let resolveContent!: () => void;
      const contentLoaded = new Promise<void>(resolve => {
        resolveContent = resolve;
      });
      sinon.stub(sourceFrame, 'setContent').callsFake(async text => {
        await originalSetContent(text);
        resolveContent();
      });
      renderElementIntoDOM(sourceFrame);
      await contentLoaded;
      await doubleRaf();
      return sourceFrame;
    }

    function getVisibleBounds(sourceFrame: SourceFrame.SourceFrame.SourceFrameImpl): {
      scrollLeft: number,
      visibleLeft: number,
      visibleRight: number,
      matchLeft: number,
      matchRight: number,
    } {
      const view = sourceFrame.textEditor.editor;
      const {scrollDOM} = view;
      const scrollerRect = scrollDOM.getBoundingClientRect();
      const gutters = scrollDOM.querySelector('.cm-gutters');
      const guttersRect = gutters ? gutters.getBoundingClientRect() : null;
      const visibleLeft = guttersRect ? guttersRect.right : scrollerRect.left;
      const visibleRight = scrollerRect.left + scrollDOM.clientWidth;
      const {from, to} = view.state.selection.main;
      const fromCoords = view.coordsAtPos(from, 1);
      const toCoords = view.coordsAtPos(to, -1);
      assert.exists(fromCoords);
      assert.exists(toCoords);
      return {
        scrollLeft: scrollDOM.scrollLeft,
        visibleLeft,
        visibleRight,
        matchLeft: Math.min(fromCoords.left, toCoords.left),
        matchRight: Math.max(fromCoords.right, toCoords.right),
      };
    }

    it('scrolls back to the left edge when jumping to a short-line match', async () => {
      const content = [
        `const padding = "${'x'.repeat(120)}"; boardToString(padding);`,
        '  const output = boardToString(board);',
      ].join('\n');
      const sourceFrame = await createScrollableSourceFrame(content);

      sourceFrame.performSearch(new UI.SearchableView.SearchConfig('boardToString', /* caseSensitive */ false,
                                                                   /* wholeWord */ false, /* isRegex */ false),
                                true);
      await doubleRaf();

      const first = getVisibleBounds(sourceFrame);
      assert.isAbove(first.scrollLeft, 0);
      assert.isAtLeast(first.matchLeft, first.visibleLeft);
      assert.isAtMost(first.matchRight, first.visibleRight);

      sourceFrame.jumpToNextSearchResult();
      await doubleRaf();

      const second = getVisibleBounds(sourceFrame);
      assert.strictEqual(second.scrollLeft, 0);
      assert.isAtLeast(second.matchLeft, second.visibleLeft);
      assert.isAtMost(second.matchRight, second.visibleRight);

      sourceFrame.detach();
    });

    it('scrolls back to the left edge when canceling search on a short-line match', async () => {
      const content = [
        `const padding = "${'x'.repeat(120)}";`,
        '  const output = boardToString(board);',
      ].join('\n');
      const sourceFrame = await createScrollableSourceFrame(content);

      sourceFrame.performSearch(new UI.SearchableView.SearchConfig('boardToString', /* caseSensitive */ false,
                                                                   /* wholeWord */ false, /* isRegex */ false),
                                true);
      await doubleRaf();

      sourceFrame.textEditor.editor.scrollDOM.scrollLeft = 500;
      sourceFrame.onSearchCanceled();
      await doubleRaf();

      const afterCancel = getVisibleBounds(sourceFrame);
      assert.strictEqual(afterCancel.scrollLeft, 0);
      assert.isAtLeast(afterCancel.matchLeft, afterCancel.visibleLeft);
      assert.isAtMost(afterCancel.matchRight, afterCancel.visibleRight);

      sourceFrame.detach();
    });

    it('scrolls back to the left edge when jumping to a short-line match outside the initial viewport', async () => {
      const fillerLines = Array.from({length: 250}, (_, i) => `const line${i} = ${i};`);
      const content = [
        `const padding = "${'x'.repeat(120)}"; boardToString(padding);`,
        ...fillerLines,
        '  const output = boardToString(board);',
      ].join('\n');
      const sourceFrame = await createScrollableSourceFrame(content);

      sourceFrame.performSearch(new UI.SearchableView.SearchConfig('boardToString', /* caseSensitive */ false,
                                                                   /* wholeWord */ false, /* isRegex */ false),
                                true);
      await doubleRaf();

      const first = getVisibleBounds(sourceFrame);
      assert.isAbove(first.scrollLeft, 0);
      const secondMatchPos = content.lastIndexOf('boardToString');
      assert.isNull(sourceFrame.textEditor.editor.coordsAtPos(secondMatchPos, 1));

      sourceFrame.jumpToNextSearchResult();
      await doubleRaf();

      const second = getVisibleBounds(sourceFrame);
      assert.strictEqual(second.scrollLeft, 0);
      assert.isAtLeast(second.matchLeft, second.visibleLeft);
      assert.isAtMost(second.matchRight, second.visibleRight);

      sourceFrame.detach();
    });

    it('reveals the full match without clipping when jumping left to another long-line match', async () => {
      const content = [
        `const a = "${'x'.repeat(200)}"; boardToString(a);`,
        `const b = "${'y'.repeat(80)}"; boardToString(b);`,
      ].join('\n');
      const sourceFrame = await createScrollableSourceFrame(content);

      sourceFrame.performSearch(new UI.SearchableView.SearchConfig('boardToString', /* caseSensitive */ false,
                                                                   /* wholeWord */ false, /* isRegex */ false),
                                true);
      await doubleRaf();

      const first = getVisibleBounds(sourceFrame);
      assert.isAbove(first.scrollLeft, 0);

      sourceFrame.jumpToNextSearchResult();
      await doubleRaf();

      const second = getVisibleBounds(sourceFrame);
      assert.isAbove(second.scrollLeft, 0);
      assert.isBelow(second.scrollLeft, first.scrollLeft);
      assert.isAtLeast(second.matchLeft, second.visibleLeft);
      assert.isAtMost(second.matchRight, second.visibleRight);

      sourceFrame.detach();
    });
  });

  it('shows self-XSS warning which the user can disable', async () => {
    const {codeMirror, dataTransfer} = await pasteIntoSourceFrame();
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
    await pasteIntoSourceFrame();
    const dialogContainer = document.body.querySelector<HTMLDivElement>('[data-devtools-glass-pane]');
    assert.isNull(dialogContainer);
  });

  it('disassembles wasm', async () => {
    const contentData = new TextUtils.ContentData.ContentData(
        'AGFzbQEAAAABBQFgAAF/AwIBAAcHAQNiYXIAAAoGAQQAQQILACQEbmFtZQAQD3Nob3ctd2FzbS0yLndhdAEGAQADYmFyAgMBAAA=', true,
        'application/wasm');
    const sourceFrame = new SourceFrame.SourceFrame.SourceFrameImpl(async () => contentData);

    const setContentStub = sinon.stub(sourceFrame, 'setContent');
    renderElementIntoDOM(sourceFrame);
    const content = await expectCall(setContentStub);

    assert.strictEqual(content.toString(),
                       '(module\n  (func $bar (;0;) (export \"bar\") (result i32)\n    i32.const 2\n  )\n)');

    sourceFrame.detach();
  });

  it('passes textEditor and onKeyDown handler to injected view function', () => {
    const view = createViewFunctionStub(SourceFrame.SourceFrame.SourceFrameImpl);
    const sourceFrame = new SourceFrame.SourceFrame.SourceFrameImpl(
        async () => TextUtils.ContentData.EMPTY_TEXT_CONTENT_DATA, {}, undefined, view);

    assert.strictEqual(view.input.textEditor, sourceFrame.textEditor);

    const nonPreventedStopPropagationSpy = sinon.spy();
    const nonPreventedEvent = new KeyboardEvent('keydown', {cancelable: true});
    nonPreventedEvent.stopPropagation = nonPreventedStopPropagationSpy;
    view.input.onKeyDown(nonPreventedEvent);
    sinon.assert.notCalled(nonPreventedStopPropagationSpy);

    const stopPropagationSpy = sinon.spy();
    const defaultPreventedEvent = new KeyboardEvent('keydown', {cancelable: true});
    defaultPreventedEvent.preventDefault();
    defaultPreventedEvent.stopPropagation = stopPropagationSpy;
    view.input.onKeyDown(defaultPreventedEvent);
    sinon.assert.calledOnce(stopPropagationSpy);

    sourceFrame.disposeView();
  });

  it('configures the text editor caret blink interval from hostConfig and live updates', async () => {
    updateHostConfig({caretBlinkInterval: 0});
    const sourceFrame = await createSourceFrame('Example');
    renderElementIntoDOM(sourceFrame);

    assert.strictEqual(TextEditor.Config.drawSelectionCompartment.get(sourceFrame.textEditor.state),
                       TextEditor.Config.getDrawSelectionExtension(0));

    Host.InspectorFrontendHost.InspectorFrontendHostInstance.events.dispatchEventToListeners(
        Host.InspectorFrontendHostAPI.Events.CaretBlinkIntervalChanged, 500);
    assert.strictEqual(TextEditor.Config.drawSelectionCompartment.get(sourceFrame.textEditor.state),
                       TextEditor.Config.getDrawSelectionExtension(500));

    sourceFrame.detach();
  });

  describe('toolbarItems', () => {
    async function renderToolbar(sourceFrame: SourceFrame.SourceFrame.SourceFrameImpl): Promise<HTMLElement> {
      const container = document.createElement('devtools-toolbar');
      renderElementIntoDOM(container);
      const items = await sourceFrame.toolbarItems();
      render(items, container);
      return container;
    }

    it('renders and toggles the pretty print button when canPrettyPrint is enabled', async () => {
      const sourceFrame = await createSourceFrame('{"a":1,"b":2}');
      const toolbar = await renderToolbar(sourceFrame);

      const prettyButton = toolbar.querySelector<Buttons.Button.Button>('[aria-label="Pretty print"]');
      assert.exists(prettyButton);
      assert.isTrue(prettyButton.classList.contains('hidden'));

      sourceFrame.setCanPrettyPrint(true);
      assert.isFalse(prettyButton.classList.contains('hidden'));
      assert.isFalse(prettyButton.toggled);

      prettyButton.click();
      assert.isTrue(sourceFrame.pretty);
      assert.isTrue(prettyButton.toggled);

      toolbar.remove();
    });

    it('updates the source position text when selection changes', async () => {
      const sourceFrame = await createSourceFrame('first line\nsecond line');
      const toolbar = await renderToolbar(sourceFrame);

      sourceFrame.textEditor.dispatch({
        selection: sourceFrame.textEditor.createSelection({lineNumber: 1, columnNumber: 3}),
      });
      const positionText = toolbar.querySelector('.toolbar-text');
      assert.strictEqual(positionText?.textContent, 'Line 2, column 4');

      sourceFrame.textEditor.dispatch({
        selection:
            sourceFrame.textEditor.createSelection({lineNumber: 0, columnNumber: 0}, {lineNumber: 0, columnNumber: 5}),
      });
      assert.strictEqual(positionText?.textContent, '5 characters selected');

      sourceFrame.textEditor.dispatch({
        selection:
            sourceFrame.textEditor.createSelection({lineNumber: 0, columnNumber: 0}, {lineNumber: 1, columnNumber: 6}),
      });
      assert.strictEqual(positionText?.textContent, '2 lines, 17 characters selected');

      toolbar.remove();
    });

    it('shows a progress indicator while content is loading and removes it when done', async () => {
      let resolveContent!: (data: TextUtils.ContentData.ContentDataOrError) => void;
      const contentPromise = new Promise<TextUtils.ContentData.ContentDataOrError>(resolve => {
        resolveContent = resolve;
      });
      const sourceFrame = new SourceFrame.SourceFrame.SourceFrameImpl(() => contentPromise);
      const toolbar = await renderToolbar(sourceFrame);
      renderElementIntoDOM(sourceFrame, {allowMultipleChildren: true});

      const progress = toolbar.querySelector('devtools-progress');
      assert.exists(progress);
      assert.strictEqual(progress.title, 'Loading\u2026');

      const contentSet = spyCall(sourceFrame, 'setContent');
      resolveContent(new TextUtils.ContentData.ContentData('loaded', false, 'text/plain'));
      await contentSet;

      assert.isNull(toolbar.querySelector('devtools-progress'));

      sourceFrame.detach();
      toolbar.remove();
    });
  });

  describe('indent setting', () => {
    function countIndentSettingListeners(): number {
      return Common.Settings.Settings.instance().eventTargetForTest.listeners?.get('text-editor-indent')?.size ?? 0;
    }

    it('only listens to changes of the indent setting while shown', async () => {
      const initialCount = countIndentSettingListeners();
      const sourceFrame =
          new SourceFrame.SourceFrame.SourceFrameImpl(async () => TextUtils.ContentData.EMPTY_TEXT_CONTENT_DATA);
      // Stub `setContent()`, as the text editor listens to the indent setting on its own once it has content.
      const setContentStub = sinon.stub(sourceFrame, 'setContent');
      assert.strictEqual(countIndentSettingListeners(), initialCount);

      renderElementIntoDOM(sourceFrame);
      await expectCall(setContentStub);
      assert.strictEqual(countIndentSettingListeners(), initialCount + 1);

      sourceFrame.detach();
      assert.strictEqual(countIndentSettingListeners(), initialCount);
    });

    it('stops listening to changes of the indent setting when disposed', async () => {
      const initialCount = countIndentSettingListeners();
      const sourceFrame =
          new SourceFrame.SourceFrame.SourceFrameImpl(async () => TextUtils.ContentData.EMPTY_TEXT_CONTENT_DATA);
      const setContentStub = sinon.stub(sourceFrame, 'setContent');
      renderElementIntoDOM(sourceFrame);
      await expectCall(setContentStub);

      sourceFrame.disposeView();
      assert.strictEqual(countIndentSettingListeners(), initialCount);

      sourceFrame.detach();
      sourceFrame.disposeView();
      assert.strictEqual(countIndentSettingListeners(), initialCount);
    });

    it('re-formats with an indent that changed while hidden when shown again', async () => {
      const indentSetting =
          Common.Settings.Settings.instance().resolve(SDK.SDKSettings.textEditorIndentSettingDescriptor);
      indentSetting.set('  ');
      // Long enough for the content to be considered minified, so that it is pretty printed automatically.
      const value = 'x'.repeat(100);
      const sourceFrame = new SourceFrame.ResourceSourceFrame.ResourceSourceFrame(
          TextUtils.StaticContentProvider.StaticContentProvider.fromString(
              urlString`https://example.com/data.json`, Common.ResourceType.resourceTypes.XHR, `{"a":"${value}"}`),
          'application/json');
      sourceFrame.setCanPrettyPrint(true, /* autoPrettyPrint */ true);
      const setContentStub = sinon.stub(sourceFrame, 'setContent');

      renderElementIntoDOM(sourceFrame);
      let [content] = await expectCall(setContentStub);
      assert.strictEqual(content, `{\n  "a": "${value}"\n}`);

      sourceFrame.detach();
      indentSetting.set('\t');
      sinon.assert.calledOnce(setContentStub);

      // Showing the frame again first restores the raw content and then pretty prints it with the new indent.
      const reformatted = expectCall(setContentStub, {callCount: 3});
      renderElementIntoDOM(sourceFrame);
      [content] = await reformatted;
      assert.strictEqual(content, `{\n\t"a": "${value}"\n}`);

      sourceFrame.detach();
    });

    async function createShownPrettyJsonFrame(): Promise<{
      sourceFrame: SourceFrame.ResourceSourceFrame.ResourceSourceFrame,
      indentSetting: Common.Settings.Setting<string>,
      bPropertyRawColumn: number,
    }> {
      const indentSetting =
          Common.Settings.Settings.instance().resolve(SDK.SDKSettings.textEditorIndentSettingDescriptor);
      indentSetting.set('  ');
      const value = 'x'.repeat(100);
      const rawJson = `{"a":"${value}","b":1}`;
      const bPropertyRawColumn = rawJson.indexOf('"b"');
      const sourceFrame = new SourceFrame.ResourceSourceFrame.ResourceSourceFrame(
          TextUtils.StaticContentProvider.StaticContentProvider.fromString(
              urlString`https://example.com/data.json`, Common.ResourceType.resourceTypes.XHR, rawJson),
          'application/json');
      sourceFrame.setCanPrettyPrint(true, /* autoPrettyPrint */ true);

      const originalRevealPosition = sourceFrame.textEditor.revealPosition.bind(sourceFrame.textEditor);
      const revealPositionStub = sinon.stub(sourceFrame.textEditor, 'revealPosition');
      const initialReveal = expectCall(revealPositionStub, {fakeFn: originalRevealPosition});
      sourceFrame.revealPosition({lineNumber: 0, columnNumber: 0});
      renderElementIntoDOM(sourceFrame);
      await initialReveal;
      revealPositionStub.restore();

      return {sourceFrame, indentSetting, bPropertyRawColumn};
    }

    it('preserves the cursor position when re-formatting after an indent change while hidden', async () => {
      const {sourceFrame, indentSetting} = await createShownPrettyJsonFrame();
      // Place the cursor on `"b": 1` (line 2, column 2 with 2-space indent).
      sourceFrame.textEditor.dispatch({
        selection: sourceFrame.textEditor.createSelection({lineNumber: 2, columnNumber: 2}),
      });

      sourceFrame.detach();
      indentSetting.set('\t');

      const originalRevealPosition = sourceFrame.textEditor.revealPosition.bind(sourceFrame.textEditor);
      const revealPositionStub = sinon.stub(sourceFrame.textEditor, 'revealPosition');
      const reformatted = expectCall(revealPositionStub, {fakeFn: originalRevealPosition, callCount: 2});
      renderElementIntoDOM(sourceFrame);
      await reformatted;

      // With a tab indent, `"b": 1` moves to line 2, column 1.
      const cursor = sourceFrame.textEditor.toLineColumn(sourceFrame.textEditor.state.selection.main.head);
      assert.deepEqual(cursor, {lineNumber: 2, columnNumber: 1});

      sourceFrame.detach();
    });

    it('reveals a pending position with the new indent when shown after an indent change', async () => {
      const {sourceFrame, indentSetting, bPropertyRawColumn} = await createShownPrettyJsonFrame();
      sourceFrame.detach();
      indentSetting.set('\t');

      const originalRevealPosition = sourceFrame.textEditor.revealPosition.bind(sourceFrame.textEditor);
      const revealPositionStub = sinon.stub(sourceFrame.textEditor, 'revealPosition');
      const revealed = expectCall(revealPositionStub, {fakeFn: originalRevealPosition, callCount: 3});
      sourceFrame.revealPosition({lineNumber: 0, columnNumber: bPropertyRawColumn}, true);
      renderElementIntoDOM(sourceFrame);
      const [, shouldHighlight] = await revealed;

      const cursor = sourceFrame.textEditor.toLineColumn(sourceFrame.textEditor.state.selection.main.head);
      assert.deepEqual(cursor, {lineNumber: 2, columnNumber: 1});
      assert.isTrue(shouldHighlight);

      sourceFrame.detach();
    });

    it('reveals a position requested right after showing when re-formatting for an indent change', async () => {
      const {sourceFrame, indentSetting, bPropertyRawColumn} = await createShownPrettyJsonFrame();
      sourceFrame.detach();
      indentSetting.set('\t');

      const originalRevealPosition = sourceFrame.textEditor.revealPosition.bind(sourceFrame.textEditor);
      const revealPositionStub = sinon.stub(sourceFrame.textEditor, 'revealPosition');
      const revealed = expectCall(revealPositionStub, {fakeFn: originalRevealPosition, callCount: 3});
      renderElementIntoDOM(sourceFrame);
      sourceFrame.revealPosition({lineNumber: 0, columnNumber: bPropertyRawColumn}, true);
      const [, shouldHighlight] = await revealed;

      const cursor = sourceFrame.textEditor.toLineColumn(sourceFrame.textEditor.state.selection.main.head);
      assert.deepEqual(cursor, {lineNumber: 2, columnNumber: 1});
      assert.isTrue(shouldHighlight);

      sourceFrame.detach();
    });
  });
});

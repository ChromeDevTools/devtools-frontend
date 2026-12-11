// Copyright 2022 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {after, afterEach, before, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Host from '../../core/host/host.js';
import * as Platform from '../../core/platform/platform.js';
import * as ProtocolClient from '../../core/protocol_client/protocol_client.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as TextUtils from '../../core/text_utils/text_utils.js';
import {findMenuItemWithLabel} from '../../testing/ContextMenuHelpers.js';
import {getCellByIndexes} from '../../testing/DataGridHelpers.js';
import {assertScreenshot, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {createFakeSetting, deinitializeGlobalVars, initializeGlobalVars} from '../../testing/EnvironmentHelpers.js';
import {expectCall} from '../../testing/ExpectStubCall.js';
import {stubFileManager} from '../../testing/FileManagerHelpers.js';
import {createViewFunctionStub, type ViewFunctionStub} from '../../testing/ViewFunctionHelpers.js';
import * as UI from '../../ui/legacy/legacy.js';

import * as ProtocolMonitor from './protocol_monitor.js';

const {InspectorBackend} = ProtocolClient;
const {ProtocolMonitorImpl} = ProtocolMonitor.ProtocolMonitor;
type ProtocolMonitorImpl = ProtocolMonitor.ProtocolMonitor.ProtocolMonitorImpl;
const {JSONEditor} = ProtocolMonitor.JSONEditor;
type JSONEditor = ProtocolMonitor.JSONEditor.JSONEditor;

let view!: ViewFunctionStub<typeof ProtocolMonitorImpl>;
let protocolMonitor!: ProtocolMonitorImpl;
let jsonEditor!: JSONEditor;
let sendRawMessageStub!: sinon.SinonStub;

describe('ProtocolMonitor', () => {
  before(async () => {
    await initializeGlobalVars();
  });

  after(async () => {
    await deinitializeGlobalVars();
  });

  let originalSendRawMessage: typeof InspectorBackend.test.sendRawMessage;
  beforeEach(() => {
    sendRawMessageStub = sinon.stub();
    originalSendRawMessage = InspectorBackend.test.sendRawMessage;
    InspectorBackend.test.sendRawMessage = sendRawMessageStub;
    jsonEditor = new JSONEditor(document.createElement('div'));
    view = createViewFunctionStub(ProtocolMonitorImpl, {editorWidget: jsonEditor});
    protocolMonitor = new ProtocolMonitorImpl(view);
  });

  afterEach(() => {
    InspectorBackend.test.sendRawMessage = originalSendRawMessage;
  });

  it('sends commands', async () => {
    view.input.onCommandSubmitted('{"command":"Test.test","parameters":{"test":"test"}}');
    sinon.assert.calledOnce(sendRawMessageStub);
    sinon.assert.calledOnce(sendRawMessageStub);
    assert.strictEqual(sendRawMessageStub.getCall(0).args[0], 'Test.test');
    assert.deepEqual(sendRawMessageStub.getCall(0).args[1], {test: 'test'});
    assert.deepEqual(sendRawMessageStub.getCall(0).args[3], '');
  });

  it('includes previous commands into autocomplete', async () => {
    view.input.onCommandSubmitted('Test.test1');
    view.input.onCommandSubmitted('Test.test2');
    protocolMonitor.requestUpdate();
    assert.includeOrderedMembers(
        (await view.nextInput).commandSuggestions, ['Test.test2', 'Test.test1', 'Accessibility.disable']);
  });

  it('records commands', async () => {
    protocolMonitor.wasShown();
    InspectorBackend.test.onMessageSent?.({domain: 'Test', method: 'Test.test', params: {test: 'test'}, id: 1});
    assert.deepEqual((await view.nextInput).messages.map(m => ({method: m.method, params: m.params, id: m.id})), [
      {
        method: 'Test.test',
        params: {test: 'test'},
        id: 1,
      },
    ]);

    InspectorBackend.test.onMessageReceived?.({
      id: 1,
      method: 'Test.test',
      params: {test: 'test'},
      requestTime: 0,
      result: {test: 'test'},
    });
    assert.deepEqual(
        (await view.nextInput).messages.map(m => ({method: m.method, params: m.params, id: m.id, result: m.result})), [
          {
            method: 'Test.test',
            params: {test: 'test'},
            id: 1,
            result: {test: 'test'},
          },
        ]);
  });

  it('only records commands if recording is enabled', async () => {
    InspectorBackend.test.onMessageSent?.({domain: 'Test', method: 'Test.test', params: {test: 'test'}, id: 1});

    protocolMonitor.wasShown();
    InspectorBackend.test.onMessageSent?.({domain: 'Test', method: 'Test.test', params: {test: 'test'}, id: 2});
    assert.deepEqual((await view.nextInput).messages.map(m => ({method: m.method, params: m.params, id: m.id})), [
      {
        method: 'Test.test',
        params: {test: 'test'},
        id: 2,
      },
    ]);

    view.input.onRecord(false);
    InspectorBackend.test.onMessageSent?.({domain: 'Test', method: 'Test.test', params: {test: 'test'}, id: 3});
    view.input.onRecord(true);
    InspectorBackend.test.onMessageSent?.({domain: 'Test', method: 'Test.test', params: {test: 'test'}, id: 4});
    assert.deepEqual((await view.nextInput).messages.map(m => ({method: m.method, params: m.params, id: m.id})), [
      {
        method: 'Test.test',
        params: {test: 'test'},
        id: 2,
      },
      {
        method: 'Test.test',
        params: {test: 'test'},
        id: 4,
      },
    ]);
  });

  it('clears messages', async () => {
    protocolMonitor.wasShown();
    InspectorBackend.test.onMessageSent?.({domain: 'Test', method: 'Test.test', params: {test: 'test'}, id: 2});
    assert.lengthOf((await view.nextInput).messages, 1);

    view.input.onClear();
    assert.lengthOf((await view.nextInput).messages, 0);
  });

  it('saves to file', async () => {
    const fileManager = stubFileManager();
    const fileManagerCloseCall = expectCall(fileManager.close);

    protocolMonitor.wasShown();
    InspectorBackend.test.onMessageSent?.({domain: 'Test', method: 'Test.test', params: {test: 'test'}, id: 2});

    const TIMESTAMP = 42;
    const clock = sinon.useFakeTimers();
    clock.tick(TIMESTAMP);
    const FILENAME = 'ProtocolMonitor-' + Platform.DateUtilities.toISO8601Compact(new Date(TIMESTAMP)) + '.json' as
        Platform.DevToolsPath.RawPathString;

    (await view.nextInput).onSave();

    sinon.assert.calledOnce(fileManager.save);
    assert.isTrue(fileManager.save.calledOnceWith(
        FILENAME, TextUtils.ContentData.EMPTY_TEXT_CONTENT_DATA, /* forceSaveAs=*/ true));
    await fileManagerCloseCall;
    assert.isTrue(fileManager.append.calledOnceWith(FILENAME, sinon.match('"method": "Test.test"')));
  });

  describe('context menu', () => {
    let menu!: UI.ContextMenu.ContextMenu;

    function triggerContextMenu(message: ProtocolMonitor.ProtocolMonitor.Message): void {
      menu = new UI.ContextMenu.ContextMenu(new Event('contextmenu'));
      view.input.onSelect(message);
      view.input.onContextMenu(message, menu);
    }
    const MESSAGES = [
      {
        domain: 'Test',
        method: 'Test.test1',
        params: {test: 'test'},
        id: 1,
        requestTime: 0,
      },
      {
        domain: 'Test',
        method: 'Test.test2',
        params: {test: 'test'},
        id: 2,
        requestTime: 1,
      },
    ];

    beforeEach(() => {
      menu = new UI.ContextMenu.ContextMenu(new Event('contextmenu'));
      protocolMonitor.wasShown();
      InspectorBackend.test.onMessageSent?.(MESSAGES[0]);
      InspectorBackend.test.onMessageSent?.(MESSAGES[1]);
      triggerContextMenu(MESSAGES[1]);
    });

    it('priovides edit and resend context menu item', async () => {
      assert.isFalse(view.input.sidebarVisible);

      let editAndResend = findMenuItemWithLabel(menu.editSection(), 'Edit and resend');
      assert.exists(editAndResend);
      menu.invokeHandler(editAndResend.id());

      assert.strictEqual((await view.nextInput).command, '{"command":"Test.test2","parameters":{"test":"test"}}');
      assert.isTrue(view.input.sidebarVisible);

      const displayCommandStub = sinon.stub(jsonEditor, 'displayCommand');

      triggerContextMenu(MESSAGES[0]);
      editAndResend = findMenuItemWithLabel(menu.editSection(), 'Edit and resend');
      assert.exists(editAndResend);
      menu.invokeHandler(editAndResend.id());

      assert.isTrue(displayCommandStub.calledOnceWith('Test.test1', {test: 'test'}, ''));
    });

    it('priovides filter context menu item', async () => {
      const filter = findMenuItemWithLabel(menu.editSection(), 'Filter');
      assert.exists(filter);
      menu.invokeHandler(filter.id());

      assert.strictEqual((await view.nextInput).filter, 'method:Test.test2');
    });

    it('priovides documentation context menu item', async () => {
      const documentation = findMenuItemWithLabel(menu.footerSection(), 'Documentation');
      assert.exists(documentation);

      const openInNewTabStub = sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'openInNewTab');
      menu.invokeHandler(documentation.id());

      assert.isTrue(
          openInNewTabStub.calledOnceWith('https://chromedevtools.github.io/devtools-protocol/tot/Test#method-test2'));
    });
  });

  describe('Display command written in editor inside input bar', () => {
    it('should display the command edited inside the CDP editor into the input bar', async () => {
      jsonEditor.command = 'Test.test';
      jsonEditor.parameters = [
        {
          name: 'test',
          type: ProtocolMonitor.JSONEditor.ParameterType.STRING,
          description: 'test',
          optional: false,
          value: 'test',
        },
      ];
      view.input.onSplitChange(true);
      assert.deepEqual((await view.nextInput).command, '{"command":"Test.test","parameters":{"test":"test"}}');
    });

    it('should update the selected target inside the input bar', async () => {
      jsonEditor.targetId = 'value2';
      sinon.stub(SDK.TargetManager.TargetManager.instance(), 'targets').returns([
        {id: () => 'value1'} as SDK.Target.Target,
        {id: () => 'value2'} as SDK.Target.Target,
      ]);
      view.input.onSplitChange(true);
      assert.deepEqual((await view.nextInput).selectedTargetId, 'value2');
    });

    it('should not display the command into the input bar if the command is empty string', async () => {
      jsonEditor.command = '';
      view.input.onSplitChange(true);

      assert.deepEqual((await view.nextInput).command, '');
    });
  });

  describe('parseCommandInput', () => {
    it('parses various JSON formats', async () => {
      const input = {
        command: 'Input.dispatchMouseEvent',
        parameters: {parameter1: 'value1'},
      };
      // "command" variations.
      assert.deepEqual(
          ProtocolMonitor.ProtocolMonitor.parseCommandInput(JSON.stringify({
            command: input.command,
            parameters: input.parameters,
          })),
          input);
      assert.deepEqual(
          ProtocolMonitor.ProtocolMonitor.parseCommandInput(JSON.stringify({
            cmd: input.command,
            parameters: input.parameters,
          })),
          input);
      assert.deepEqual(
          ProtocolMonitor.ProtocolMonitor.parseCommandInput(JSON.stringify({
            method: input.command,
            parameters: input.parameters,
          })),
          input);

      // "parameters" variations.
      assert.deepEqual(
          ProtocolMonitor.ProtocolMonitor.parseCommandInput(JSON.stringify({
            command: input.command,
            params: input.parameters,
          })),
          input);
      assert.deepEqual(
          ProtocolMonitor.ProtocolMonitor.parseCommandInput(JSON.stringify({
            cmd: input.command,
            args: input.parameters,
          })),
          input);
      assert.deepEqual(
          ProtocolMonitor.ProtocolMonitor.parseCommandInput(JSON.stringify({
            method: input.command,
            arguments: input.parameters,
          })),
          input);
    });

    it('parses non-JSON data as a command name', async () => {
      assert.deepEqual(ProtocolMonitor.ProtocolMonitor.parseCommandInput('Input.dispatchMouseEvent'), {
        command: 'Input.dispatchMouseEvent',
        parameters: {},
      });
    });
  });

  describe('HistoryAutocompleteDataProvider', () => {
    it('should create completions with no history', async () => {
      const provider = new ProtocolMonitor.ProtocolMonitor.CommandAutocompleteSuggestionProvider();
      assert.deepEqual(await provider.buildTextPromptCompletions('test', 'test'), []);
    });

    it('should build completions in the reverse insertion order', async () => {
      const provider = new ProtocolMonitor.ProtocolMonitor.CommandAutocompleteSuggestionProvider();

      provider.addEntry('test1');
      provider.addEntry('test2');
      provider.addEntry('test3');
      assert.deepEqual(await provider.buildTextPromptCompletions('test', 'test'), [
        {text: 'test3'},
        {text: 'test2'},
        {text: 'test1'},
      ]);

      provider.addEntry('test1');
      assert.deepEqual(await provider.buildTextPromptCompletions('test', 'test'), [
        {text: 'test1'},
        {text: 'test3'},
        {text: 'test2'},
      ]);
    });

    it('should limit the number of completions', async () => {
      const provider = new ProtocolMonitor.ProtocolMonitor.CommandAutocompleteSuggestionProvider(2);

      provider.addEntry('test1');
      provider.addEntry('test2');
      provider.addEntry('test3');

      assert.deepEqual(await provider.buildTextPromptCompletions('test', 'test'), [
        {text: 'test3'},
        {text: 'test2'},
      ]);
    });
  });

  describe('view', () => {
    let target!: HTMLElement;
    const view = ProtocolMonitor.ProtocolMonitor.DEFAULT_VIEW;
    const defaultViewOutput = {set editorWidget(_value: JSONEditor) {}};

    beforeEach(async () => {
      const container = document.createElement('div');
      renderElementIntoDOM(container);
      const widget = new UI.Widget.Widget();
      widget.markAsRoot();
      widget.show(container);
      target = widget.element;
      target.style.display = 'flex';
      target.style.width = '780px';
      target.style.height = '400px';
    });

    type ViewInput = ProtocolMonitor.ProtocolMonitor.ViewInput;
    function makeViewInput(overrides: Partial<ViewInput> = {}): ViewInput {
      return {
        messages: [],
        selectedMessage: undefined,
        sidebarVisible: false,
        command: '',
        commandSuggestions: [],
        filterKeys: [],
        filter: '',
        parseFilter: (_: string) => [],
        onSplitChange: (_: boolean) => {},
        onRecord: (_: boolean) => {},
        onClear: () => {},
        onSave: () => {},
        onSelect: (_: ProtocolMonitor.ProtocolMonitor.Message|undefined) => {},
        onContextMenu: (_1: ProtocolMonitor.ProtocolMonitor.Message, _2: UI.ContextMenu.ContextMenu) => {},
        onCommandChange: (_: string) => {},
        onCommandSubmitted: (_: string) => {},
        onFilterChanged: (_: string) => {},
        onTargetChange: (_: string) => {},
        onToggleSidebar: () => {},
        onEditorSubmit: () => {},
        columnsVisibilitySetting: createFakeSetting<Record<string, {visible: boolean}>>('protocol-monitor-columns', {}),
        targets: [],
        selectedTargetId: 'main',
        ...overrides,
      };
    }

    it('basic', async () => {
      const viewInput = {
        messages: [
          {
            id: 1,
            method: 'Test.test1',
            result: {result: 'Test1'},
            params: {test: 'Test'},
            requestTime: 1,
            elapsedTime: 2,
          },
          {
            id: 2,
            method: 'Test.test2',
            params: {test: 'Test'},
            requestTime: 1,
            elapsedTime: 2,
          },
          {
            method: 'Test.test2',
            result: {test: 'Test'},
            requestTime: 1,
            elapsedTime: 2,
          },
        ],
        selectedMessage: undefined,
        sidebarVisible: false,
        command: 'Test.test3',
        commandSuggestions: [],
        filterKeys: ['method', 'request', 'response', 'target', 'session'],
        filter: '',
        parseFilter: (_: string) => [],
        onSplitChange: (_: boolean) => {},
        onRecord: (_: boolean) => {},
        onClear: () => {},
        onSave: () => {},
        onSelect: (_: ProtocolMonitor.ProtocolMonitor.Message|undefined) => {},
        onContextMenu: (_1: ProtocolMonitor.ProtocolMonitor.Message, _2: UI.ContextMenu.ContextMenu) => {},
        onCommandChange: (_: string) => {},
        onCommandSubmitted: (_: string) => {},
        onFilterChanged: (_: string) => {},
        onTargetChange: (_: string) => {},
        onToggleSidebar: () => {},
        onEditorSubmit: () => {},
        columnsVisibilitySetting: createFakeSetting<Record<string, {visible: boolean}>>('protocol-monitor-columns', {}),
        targets: [],
        selectedTargetId: 'main',
      };

      view(viewInput, defaultViewOutput, target);
      await assertScreenshot('protocol_monitor/basic.png');
    });

    it('advanced', async () => {
      const messages = [
        {
          id: 1,
          method: 'Test.test1',
          result: {result: 'Test1'},
          params: {test: 'Test'},
          requestTime: 1,
          elapsedTime: 2,
        },
        {
          id: 2,
          method: 'Test.test2',
          params: {test: 'Test'},
          requestTime: 1,
          elapsedTime: 2,
        },
        {
          method: 'Test.test3',
          result: {test: 'Test'},
          requestTime: 1,
          elapsedTime: 2,
        },
      ];

      const viewInput = {
        messages,
        selectedMessage: messages[2],
        sidebarVisible: false,
        command: '{"command": "Test.test3"}',
        commandSuggestions: [],
        filterKeys: ['method', 'request', 'response', 'target', 'session'],
        filter: 'method:Test.test3',
        parseFilter: (_: string) => [{key: 'method', text: 'test3', negative: false}],
        onSplitChange: (_: boolean) => {},
        onRecord: (_: boolean) => {},
        onClear: () => {},
        onSave: () => {},
        onSelect: (_: ProtocolMonitor.ProtocolMonitor.Message|undefined) => {},
        onContextMenu: (_1: ProtocolMonitor.ProtocolMonitor.Message, _2: UI.ContextMenu.ContextMenu) => {},
        onCommandChange: (_: string) => {},
        onCommandSubmitted: (_: string) => {},
        onFilterChanged: (_: string) => {},
        onTargetChange: (_: string) => {},
        onToggleSidebar: () => {},
        onEditorSubmit: () => {},
        columnsVisibilitySetting: createFakeSetting<Record<string, {visible: boolean}>>('protocol-monitor-columns', {}),
        targets: [
          {id: () => 'main', name: () => 'Main', inspectedURL: () => 'www.example.com'},
          {id: () => 'prerender', name: () => 'Prerender', inspectedURL: () => 'www.example.com/prerender'},
        ] as SDK.Target.Target[],
        selectedTargetId: 'prerender',
      };

      view(viewInput, defaultViewOutput, target);
      await assertScreenshot('protocol_monitor/advanced.png');
    });

    it('passes generated command metadata and types to JSONEditor', () => {
      let editorWidget: ProtocolMonitor.JSONEditor.JSONEditor|undefined;
      const viewInput = makeViewInput();
      const viewOutput = {
        set editorWidget(value: ProtocolMonitor.JSONEditor.JSONEditor) {
          editorWidget = value;
        },
      };

      view(viewInput, viewOutput, target);

      assert.isDefined(editorWidget);
      const getDocument = editorWidget.metadataByCommand.get('DOM.getDocument');
      assert.isDefined(getDocument);
      assert.isAbove(getDocument.parameters.length, 0);
      assert.isDefined(editorWidget.typesByName.get('DOM.Node'));
    });

    const elapsedTimeCases = [
      {
        description: 'an immediate response',
        message: {id: 1, method: 'Test.test', requestTime: 0, elapsedTime: 0, result: {}},
        expected: '0 ms',
      },
      {
        description: 'a request awaiting a response',
        message: {id: 1, method: 'Test.test', requestTime: 0},
        expected: '(pending)',
      },
    ];
    for (const {description, message, expected} of elapsedTimeCases) {
      it(`shows ${expected} for ${description}`, () => {
        view(makeViewInput({messages: [message]}), defaultViewOutput, target);
        assert.strictEqual(getCellByIndexes(target, {row: 1, column: 4}).textContent, expected);
      });
    }
  });
});

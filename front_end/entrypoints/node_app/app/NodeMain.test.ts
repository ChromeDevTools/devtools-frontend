// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import * as SDK from '../../../core/sdk/sdk.js';
import type * as Protocol from '../../../generated/protocol.js';
import {assertScreenshot, renderElementIntoDOM} from '../../../testing/DOMHelpers.js';
import {createTarget} from '../../../testing/EnvironmentHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../../testing/LocaleHelpers.js';
import {MockCDPConnection} from '../../../testing/MockCDPConnection.js';
import {setupRuntimeHooks} from '../../../testing/RuntimeHelpers.js';
import {createViewFunctionStub} from '../../../testing/ViewFunctionHelpers.js';
import * as UI from '../../../ui/legacy/legacy.js';

import * as App from './app.js';

describe('NodeChildTargetManager', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks({overrideAutoStartModels: new Set([SDK.DebuggerModel.DebuggerModel])});
  setupRuntimeHooks();
  function setupNodeTargetTest() {
    const connection = new MockCDPConnection();
    const browserTarget = createTarget({type: SDK.Target.Type.BROWSER, connection});
    const childTargetManager = browserTarget.model(App.NodeMain.NodeChildTargetManager);
    assert.exists(childTargetManager);
    const sendMessageToTarget = sinon.spy();
    connection.setSuccessHandler('Target.sendMessageToTarget', request => {
      const {id, method} = JSON.parse(request.message);
      if (method === 'Storage.getStorageKey' && request.sessionId) {
        childTargetManager.receivedMessageFromTarget({
          sessionId: request.sessionId,
          message: JSON.stringify({
            id,
            result: {storageKey: 'https://example.com/'},
          }),
        });
      }
      sendMessageToTarget(request);
      return {};
    });
    return {childTargetManager, sendMessageToTarget};
  }

  it('attaches Node.js targets without a parent target', async () => {
    const {childTargetManager} = setupNodeTargetTest();

    await childTargetManager.attachedToTarget({
      sessionId: 'session ID' as Protocol.Target.SessionID,
      targetInfo: {
        attached: true,
        targetId: 'node js target' as Protocol.Target.TargetID,
        type: 'other',
        title: 'my node target',
        url: 'file:///some/script.js',
        canAccessOpener: false,
      },
      waitingForDebugger: true,
    });

    const target = SDK.TargetManager.TargetManager.instance().targetById('node js target');
    assert.exists(target);
    assert.isNull(target.parentTarget());
    assert.strictEqual(target.sessionId, '');
  });

  it('sends CDP messages via "sendMessageToTarget"', async () => {
    const {childTargetManager, sendMessageToTarget} = setupNodeTargetTest();

    await childTargetManager.attachedToTarget({
      sessionId: 'session ID' as Protocol.Target.SessionID,
      targetInfo: {
        attached: true,
        targetId: 'node js target' as Protocol.Target.TargetID,
        type: 'other',
        title: 'my node target',
        url: 'file:///some/script.js',
        canAccessOpener: false,
      },
      waitingForDebugger: true,
    });

    const target = SDK.TargetManager.TargetManager.instance().targetById('node js target');
    assert.exists(target);

    // Creating the target should have already sent a bunch of messages, like Debugger.enable
    sinon.assert.calledWithMatch(sendMessageToTarget, sinon.match((request: {message: string}) => {
      const {method} = JSON.parse(request.message);
      return method === 'Debugger.enable';
    }));
  });
});

describe('NodeConnectionsView', () => {
  it('passes initial discovery config to the view', async () => {
    const view = createViewFunctionStub(App.NodeConnectionsPanel.NodeConnectionsView);
    const widget = new App.NodeConnectionsPanel.NodeConnectionsView(undefined, view);

    const nextInputPromise = view.nextInput;
    widget.discoveryConfig = ['localhost:9229', '127.0.0.1:9230'];
    const input = await nextInputPromise;

    assert.deepEqual(input.connections, ['localhost:9229', '127.0.0.1:9230']);
    assert.isNull(input.editingIndex);
  });

  it('adds a new connection when committed', async () => {
    const callback = sinon.spy();
    const view = createViewFunctionStub(App.NodeConnectionsPanel.NodeConnectionsView);
    const widget = new App.NodeConnectionsPanel.NodeConnectionsView(undefined, view);
    widget.callback = callback;
    widget.discoveryConfig = ['localhost:9229', '127.0.0.1:9230'];
    await view.nextInput;

    const addInputPromise = view.nextInput;
    view.input.onAddClick();
    const addInput = await addInputPromise;
    assert.strictEqual(addInput.editingIndex, 2);

    const commitInputPromise = view.nextInput;
    view.input.onCommitEdit(2, 'localhost:9231');
    const commitInput = await commitInputPromise;
    assert.isNull(commitInput.editingIndex);
    assert.deepEqual(commitInput.connections, ['localhost:9229', '127.0.0.1:9230', 'localhost:9231']);
    sinon.assert.calledOnceWithExactly(callback, ['localhost:9229', '127.0.0.1:9230', 'localhost:9231']);
  });

  it('removes a connection when deleted', async () => {
    const callback = sinon.spy();
    const view = createViewFunctionStub(App.NodeConnectionsPanel.NodeConnectionsView);
    const widget = new App.NodeConnectionsPanel.NodeConnectionsView(undefined, view);
    widget.callback = callback;
    widget.discoveryConfig = ['localhost:9229', '127.0.0.1:9230'];
    await view.nextInput;

    const deleteInputPromise = view.nextInput;
    view.input.onDelete(0);
    const deleteInput = await deleteInputPromise;
    assert.deepEqual(deleteInput.connections, ['127.0.0.1:9230']);
    sinon.assert.calledOnceWithExactly(callback, ['127.0.0.1:9230']);
  });

  it('focuses the editing prompt when re-triggering add or edit on the active row', async () => {
    const focusEditingPrompt = sinon.spy();
    const view = createViewFunctionStub(App.NodeConnectionsPanel.NodeConnectionsView, {focusEditingPrompt});
    const widget = new App.NodeConnectionsPanel.NodeConnectionsView(undefined, view);
    widget.discoveryConfig = ['localhost:9229'];
    await view.nextInput;

    const addInputPromise = view.nextInput;
    view.input.onAddClick();
    assert.strictEqual((await addInputPromise).editingIndex, 1);
    sinon.assert.notCalled(focusEditingPrompt);

    view.input.onAddClick();
    sinon.assert.calledOnce(focusEditingPrompt);

    const editInputPromise = view.nextInput;
    view.input.onBeginEdit(0);
    assert.strictEqual((await editInputPromise).editingIndex, 0);

    view.input.onBeginEdit(0);
    sinon.assert.calledTwice(focusEditingPrompt);
  });
});

describe('NodeConnectionsPanel', () => {
  setupLocaleHooks();

  it('renders connections view', async () => {
    const widget = renderElementIntoDOM(new UI.Widget.VBox(), {
      includeCommonStyles: true,
      width: 600,
      height: 400,
    });
    App.NodeConnectionsPanel.DEFAULT_VIEW(
        {
          connections: ['localhost:9229', '127.0.0.1:9230'],
          editingIndex: null,
          onAddClick: () => {},
          onBeginEdit: () => {},
          onCommitEdit: () => {},
          onCancelEdit: () => {},
          onDelete: () => {},
          validator: App.NodeConnectionsPanel.NodeConnectionsView.validateAddress,
        },
        {},
        widget.contentElement,
    );
    await UI.Widget.Widget.allUpdatesComplete;
    await assertScreenshot('node_app/node_connections_view.png');
  });

  it('renders an editing prompt as block and focuses it when slotted asynchronously', async () => {
    const widget = renderElementIntoDOM(new UI.Widget.VBox(), {includeCommonStyles: true});
    const baseInput = {
      connections: ['localhost:9229'],
      onAddClick: () => {},
      onBeginEdit: () => {},
      onCommitEdit: () => {},
      onCancelEdit: () => {},
      onDelete: () => {},
      validator: App.NodeConnectionsPanel.NodeConnectionsView.validateAddress,
    };
    App.NodeConnectionsPanel.DEFAULT_VIEW({...baseInput, editingIndex: null}, {}, widget.contentElement);
    await UI.Widget.Widget.allUpdatesComplete;

    App.NodeConnectionsPanel.DEFAULT_VIEW({...baseInput, editingIndex: 1}, {}, widget.contentElement);
    await UI.Widget.Widget.allUpdatesComplete;
    await Promise.resolve();

    const prompt = widget.contentElement.querySelector('devtools-prompt[editing]');
    assert.exists(prompt);
    assert.isTrue(prompt.hasAttribute('render-as-block'));
    assert.isTrue(prompt.hasAttribute('editing'));
    assert.isTrue(prompt.hasFocus());
  });

  it('focuses the active editing prompt via output.focusEditingPrompt', async () => {
    const widget = renderElementIntoDOM(new UI.Widget.VBox(), {includeCommonStyles: true});
    const output: App.NodeConnectionsPanel.ViewOutput = {};
    App.NodeConnectionsPanel.DEFAULT_VIEW(
        {
          connections: ['localhost:9229'],
          editingIndex: 1,
          onAddClick: () => {},
          onBeginEdit: () => {},
          onCommitEdit: () => {},
          onCancelEdit: () => {},
          onDelete: () => {},
          validator: App.NodeConnectionsPanel.NodeConnectionsView.validateAddress,
        },
        output,
        widget.contentElement,
    );
    await UI.Widget.Widget.allUpdatesComplete;
    await Promise.resolve();

    const prompt = widget.contentElement.querySelector('devtools-prompt[editing]');
    assert.exists(prompt);
    assert.isTrue(prompt.hasFocus());

    const addButton = widget.contentElement.querySelector<HTMLElement>('.add-network-target-button');
    assert.exists(addButton);
    addButton.focus();
    assert.isFalse(prompt.hasFocus());

    output.focusEditingPrompt?.();
    assert.isTrue(prompt.hasFocus());
  });

  it('forwards prompt commit and cancel events to callbacks', async () => {
    const onCommitEdit = sinon.spy();
    const onCancelEdit = sinon.spy();
    const widget = renderElementIntoDOM(new UI.Widget.VBox(), {includeCommonStyles: true});
    App.NodeConnectionsPanel.DEFAULT_VIEW(
        {
          connections: ['localhost:9229'],
          editingIndex: 1,
          onAddClick: () => {},
          onBeginEdit: () => {},
          onCommitEdit,
          onCancelEdit,
          onDelete: () => {},
          validator: App.NodeConnectionsPanel.NodeConnectionsView.validateAddress,
        },
        {},
        widget.contentElement,
    );
    await UI.Widget.Widget.allUpdatesComplete;

    const prompt = widget.contentElement.querySelector('devtools-prompt[editing]');
    assert.exists(prompt);
    prompt.dispatchEvent(new UI.TextPrompt.TextPromptElement.CommitEvent('localhost:9230'));
    sinon.assert.calledOnceWithExactly(onCommitEdit, 1, 'localhost:9230');

    prompt.dispatchEvent(new UI.TextPrompt.TextPromptElement.CancelEvent());
    sinon.assert.calledOnce(onCancelEdit);
  });
});

// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';

import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as Protocol from '../../generated/protocol.js';
import {MockCDPConnection} from '../../testing/MockCDPConnection.js';
import {TestUniverse} from '../../testing/TestUniverse.js';

import * as Logs from './logs.js';

const {urlString} = Platform.DevToolsPath;

describe('LogManager', () => {
  let universe: TestUniverse;
  let connection: MockCDPConnection;
  let target: SDK.Target.Target;
  let consoleModel: SDK.ConsoleModel.ConsoleModel;
  let addedMessages: SDK.ConsoleModel.ConsoleMessage[];

  beforeEach(() => {
    universe = new TestUniverse();
    void universe.logManager;
    connection = new MockCDPConnection([]);
    target = universe.createTarget({connection});
    const model = target.model(SDK.ConsoleModel.ConsoleModel);
    assert.exists(model);
    consoleModel = model;
    addedMessages = [];
    consoleModel.addEventListener(SDK.ConsoleModel.Events.MessageAdded, event => {
      addedMessages.push(event.data);
    });
  });

  afterEach(() => {
    universe.dispose();
  });

  it('associates network log entries with their request and copies initiator metadata', () => {
    const scriptId = '1' as Protocol.Runtime.ScriptId;
    const requestId = 'req-1' as Protocol.Network.RequestId;
    const loaderId = 'loader-1' as Protocol.Network.LoaderId;
    const scriptUrl = urlString`http://127.0.0.1:8000/app.js`;
    const requestUrl = urlString`http://127.0.0.1:8000/resource.js`;
    const initiatorStack: Protocol.Runtime.StackTrace = {
      callFrames: [
        {
          functionName: 'loadScript',
          scriptId,
          url: scriptUrl,
          lineNumber: 16,
          columnNumber: 18,
        },
        {
          functionName: '',
          scriptId,
          url: scriptUrl,
          lineNumber: 20,
          columnNumber: 3,
        },
      ],
    };

    connection.dispatchEvent(
        'Network.requestWillBeSent',
        {
          requestId,
          loaderId,
          documentURL: 'http://127.0.0.1:8000/index.html',
          request: {
            url: requestUrl,
            method: 'GET',
            headers: {},
            initialPriority: Protocol.Network.ResourcePriority.High,
            referrerPolicy: Protocol.Network.RequestReferrerPolicy.NoReferrer,
          },
          timestamp: 1,
          wallTime: 1,
          initiator: {
            type: Protocol.Network.InitiatorType.Script,
            url: scriptUrl,
            lineNumber: 16,
            columnNumber: 18,
            stack: initiatorStack,
          },
          redirectHasExtraInfo: false,
          type: Protocol.Network.ResourceType.Script,
        },
        target.sessionId,
    );

    const [request] = universe.networkLog.requestsForId(requestId);
    assert.exists(request);

    connection.dispatchEvent(
        'Log.entryAdded',
        {
          entry: {
            source: Protocol.Log.LogEntrySource.Network,
            level: Protocol.Log.LogEntryLevel.Error,
            text: 'Failed to load resource: the server responded with a status of 404 (Not Found)',
            timestamp: 1.03,
            networkRequestId: requestId,
          },
        },
        target.sessionId,
    );

    assert.lengthOf(addedMessages, 1);
    const consoleMessage = addedMessages[0];
    assert.strictEqual(consoleModel.messages()[0], consoleMessage);
    assert.strictEqual(consoleMessage.source, Protocol.Log.LogEntrySource.Network);
    assert.strictEqual(consoleMessage.level, Protocol.Log.LogEntryLevel.Error);
    assert.strictEqual(
        consoleMessage.messageText,
        'Failed to load resource: the server responded with a status of 404 (Not Found)',
    );
    assert.deepEqual(consoleMessage.getAffectedResources(), {requestId});
    assert.strictEqual(Logs.NetworkLog.NetworkLog.requestForConsoleMessage(consoleMessage), request);
    assert.strictEqual(consoleMessage.url, scriptUrl);
    assert.strictEqual(consoleMessage.line, 16);
    assert.deepEqual(consoleMessage.stackTrace, initiatorStack);
  });

  it('does not associate a log entry without a networkRequestId', () => {
    const entryUrl = urlString`http://127.0.0.1:8000/app.js`;
    connection.dispatchEvent(
        'Log.entryAdded',
        {
          entry: {
            source: Protocol.Log.LogEntrySource.Other,
            level: Protocol.Log.LogEntryLevel.Warning,
            text: 'Generic warning without network request id',
            timestamp: 2.0,
            url: entryUrl,
            lineNumber: 5,
          },
        },
        target.sessionId,
    );

    assert.lengthOf(addedMessages, 1);
    const consoleMessage = addedMessages[0];
    assert.strictEqual(consoleModel.messages()[0], consoleMessage);
    assert.isUndefined(consoleMessage.getAffectedResources());
    assert.isNull(Logs.NetworkLog.NetworkLog.requestForConsoleMessage(consoleMessage));
    assert.strictEqual(consoleMessage.url, entryUrl);
    assert.strictEqual(consoleMessage.line, 5);
    assert.isUndefined(consoleMessage.stackTrace);
  });

  it('leaves request association null when networkRequestId is unknown', () => {
    const unknownRequestId = 'unknown-request' as Protocol.Network.RequestId;
    connection.dispatchEvent(
        'Log.entryAdded',
        {
          entry: {
            source: Protocol.Log.LogEntrySource.Network,
            level: Protocol.Log.LogEntryLevel.Error,
            text: 'Failed to load resource with unknown request id',
            timestamp: 3.0,
            networkRequestId: unknownRequestId,
          },
        },
        target.sessionId,
    );

    assert.lengthOf(addedMessages, 1);
    const consoleMessage = addedMessages[0];
    assert.strictEqual(consoleModel.messages()[0], consoleMessage);
    assert.deepEqual(consoleMessage.getAffectedResources(), {requestId: unknownRequestId});
    assert.isNull(Logs.NetworkLog.NetworkLog.requestForConsoleMessage(consoleMessage));
    assert.isUndefined(consoleMessage.url);
    assert.strictEqual(consoleMessage.line, 0);
    assert.isUndefined(consoleMessage.stackTrace);
  });
});

// Copyright 2021 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Protocol from '../../generated/protocol.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {MockCDPConnection} from '../../testing/MockCDPConnection.js';
import {
  FRAME_URL,
  getInitializedResourceTreeModel,
  getMainFrame,
  navigate,
} from '../../testing/ResourceTreeHelpers.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {setupSettingsHooks} from '../../testing/SettingsHelpers.js';
import {TestUniverse} from '../../testing/TestUniverse.js';
import * as Common from '../common/common.js';
import * as Platform from '../platform/platform.js';

import * as SDK from './sdk.js';

const {urlString} = Platform.DevToolsPath;

describe('ConsoleMessage', () => {
  setupLocaleHooks();
  setupSettingsHooks();
  setupRuntimeHooks();

  let universe: TestUniverse;

  beforeEach(() => {
    universe = new TestUniverse({
      overrideAutoStartModels: new Set([SDK.ConsoleModel.ConsoleModel]),
    });
  });

  afterEach(() => {
    universe.dispose();
  });
  const scriptId1 = '1' as Protocol.Runtime.ScriptId;
  const scriptId2 = '2' as Protocol.Runtime.ScriptId;

  function newMessage({
    source = Common.Console.FrontendMessageSource.ConsoleAPI,
    message = 'Message',
    url,
    scriptId,
    executionContextId,
    stackTrace,
  }: {
    source?: SDK.ConsoleModel.MessageSource,
    message?: string,
    url?: Platform.DevToolsPath.UrlString,
    scriptId?: Protocol.Runtime.ScriptId,
    executionContextId?: number,
    stackTrace?: Protocol.Runtime.StackTrace,
  }) {
    return new SDK.ConsoleModel.ConsoleMessage(
        null, source, null, message, {url, executionContextId, scriptId, stackTrace});
  }

  it('compares using message', () => {
    const a = newMessage({});
    const b = newMessage({});
    const c = newMessage({message: 'DifferentMessage'});
    assert.isTrue(a.isEqual(b));
    assert.isFalse(b.isEqual(c));
    assert.isFalse(c.isEqual(a));
    assert.isTrue(c.isEqual(c));
  });

  it('compares using source', () => {
    const a = newMessage({});
    const b = newMessage({});
    const c = newMessage({source: Common.Console.FrontendMessageSource.CSS});
    assert.isTrue(a.isEqual(b));
    assert.isFalse(b.isEqual(c));
    assert.isFalse(c.isEqual(a));
  });

  it('compares using url', () => {
    const a = newMessage({});
    const b = newMessage({url: urlString`http://a.b/c`});
    const c = newMessage({url: urlString`http://a.b/c`});
    const d = newMessage({url: urlString`http://a.b/d`});
    assert.isFalse(a.isEqual(b));
    assert.isTrue(b.isEqual(c));
    assert.isFalse(c.isEqual(d));
    assert.isFalse(d.isEqual(a));
  });

  it('compares using execution context and script id', () => {
    const a = newMessage({});
    const b = newMessage({executionContextId: 5, scriptId: scriptId1});
    const c = newMessage({executionContextId: 5, scriptId: scriptId1});
    const d = newMessage({executionContextId: 6, scriptId: scriptId1});
    const e = newMessage({executionContextId: 5, scriptId: scriptId2});
    assert.isFalse(a.isEqual(b));
    assert.isFalse(b.isEqual(a));
    assert.isTrue(b.isEqual(c));
    assert.isFalse(c.isEqual(d));
    assert.isFalse(c.isEqual(e));
  });

  it('compares using script ids in stack traces', () => {
    const functionName = 'foo';
    const url = 'http://localhost/foo.js';
    const lineNumber = 1;
    const columnNumber = 1;
    const a =
        newMessage({stackTrace: {callFrames: [{functionName, scriptId: scriptId1, url, lineNumber, columnNumber}]}});
    const b =
        newMessage({stackTrace: {callFrames: [{functionName, scriptId: scriptId2, url, lineNumber, columnNumber}]}});
    assert.isFalse(a.isEqual(b));
  });

  it('logs a message on main frame navigation', async () => {
    universe.settings.resolve(SDK.SDKSettings.preserveConsoleLogSettingDescriptor).set(true);
    const consoleLog = sinon.spy(universe.console, 'log');
    const tabTarget = universe.createTarget({type: SDK.Target.Type.TAB});
    const mainFrameTarget = universe.createTarget({type: SDK.Target.Type.FRAME, parentTarget: tabTarget});
    const subframeTarget = universe.createTarget({type: SDK.Target.Type.FRAME, parentTarget: mainFrameTarget});
    await getInitializedResourceTreeModel(subframeTarget);
    navigate(getMainFrame(subframeTarget));
    sinon.assert.notCalled(consoleLog);

    await getInitializedResourceTreeModel(mainFrameTarget);
    navigate(getMainFrame(mainFrameTarget));
    sinon.assert.calledOnce(consoleLog);
    assert.isTrue(consoleLog.calledOnceWith(`Navigated to ${FRAME_URL}`));
  });

  it('logs a message on main frame navigation via bfcache', async () => {
    universe.settings.resolve(SDK.SDKSettings.preserveConsoleLogSettingDescriptor).set(true);
    const consoleLog = sinon.spy(universe.console, 'log');
    const tabTarget = universe.createTarget({type: SDK.Target.Type.TAB});
    const mainFrameTarget = universe.createTarget({type: SDK.Target.Type.FRAME, parentTarget: tabTarget});
    const subframeTarget = universe.createTarget({type: SDK.Target.Type.FRAME, parentTarget: mainFrameTarget});
    await getInitializedResourceTreeModel(subframeTarget);
    navigate(getMainFrame(subframeTarget), {}, Protocol.Page.NavigationType.BackForwardCacheRestore);
    sinon.assert.notCalled(consoleLog);

    await getInitializedResourceTreeModel(mainFrameTarget);
    navigate(getMainFrame(mainFrameTarget), {}, Protocol.Page.NavigationType.BackForwardCacheRestore);
    sinon.assert.calledOnce(consoleLog);
    assert.isTrue(consoleLog.calledOnceWith(
        `Navigation to ${FRAME_URL} was restored from back/forward cache (see https://web.dev/bfcache/)`));
  });

  it('discards duplicate console messages with identical timestamps', async () => {
    const target = universe.createTarget({type: SDK.Target.Type.FRAME});
    const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
    assert.exists(runtimeModel);
    const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
    assert.exists(resourceTreeModel);
    const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
    assert.exists(consoleModel);
    const addMessage = sinon.spy(consoleModel, 'addMessage');
    resourceTreeModel.dispatchEventToListeners(SDK.ResourceTreeModel.Events.CachedResourcesLoaded, resourceTreeModel);

    const consoleAPICall = {
      type: Protocol.Runtime.ConsoleAPICalledEventType.Log,
      args: [{type: Protocol.Runtime.RemoteObjectType.String, value: 'log me'}],
      executionContextId: 1,
      timestamp: 123456.789,
    };

    runtimeModel.dispatchEventToListeners(SDK.RuntimeModel.Events.ConsoleAPICalled, consoleAPICall);
    sinon.assert.calledOnce(addMessage);
    assert.isTrue(addMessage.calledOnceWith(sinon.match({messageText: 'log me'})));

    runtimeModel.dispatchEventToListeners(SDK.RuntimeModel.Events.ConsoleAPICalled, consoleAPICall);
    sinon.assert.calledOnce(addMessage);

    runtimeModel.dispatchEventToListeners(
        SDK.RuntimeModel.Events.ConsoleAPICalled, {...consoleAPICall, timestamp: 123457.000});
    sinon.assert.calledTwice(addMessage);
    sinon.assert.calledWith(addMessage.secondCall, sinon.match({messageText: 'log me'}));
  });

  it('clears when main frame global object cleared', async () => {
    universe.settings.resolve(SDK.SDKSettings.preserveConsoleLogSettingDescriptor).set(false);
    const tabTarget = universe.createTarget({type: SDK.Target.Type.TAB});
    const mainFrameTarget = universe.createTarget({type: SDK.Target.Type.FRAME, parentTarget: tabTarget});
    const subframeTarget = universe.createTarget({type: SDK.Target.Type.FRAME, parentTarget: mainFrameTarget});
    const clearGlobalObjectOnTarget = (target: SDK.Target.Target) => {
      const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
      assert.exists(resourceTreeModel);
      resourceTreeModel.dispatchEventToListeners(SDK.ResourceTreeModel.Events.CachedResourcesLoaded, resourceTreeModel);

      const debuggerModel = target.model(SDK.DebuggerModel.DebuggerModel);
      assert.exists(debuggerModel);
      debuggerModel.dispatchEventToListeners(SDK.DebuggerModel.Events.GlobalObjectCleared, debuggerModel);
    };

    let consoleClearEventsTabTarget = 0;
    let consoleClearEventsMainFrameTarget = 0;
    let consoleClearEventsSubframeTarget = 0;
    tabTarget.model(SDK.ConsoleModel.ConsoleModel)
        ?.addEventListener(SDK.ConsoleModel.Events.ConsoleCleared, () => ++consoleClearEventsTabTarget);
    mainFrameTarget.model(SDK.ConsoleModel.ConsoleModel)
        ?.addEventListener(SDK.ConsoleModel.Events.ConsoleCleared, () => ++consoleClearEventsMainFrameTarget);
    subframeTarget.model(SDK.ConsoleModel.ConsoleModel)
        ?.addEventListener(SDK.ConsoleModel.Events.ConsoleCleared, () => ++consoleClearEventsSubframeTarget);

    clearGlobalObjectOnTarget(subframeTarget);
    assert.strictEqual(consoleClearEventsTabTarget, 0);
    assert.strictEqual(consoleClearEventsMainFrameTarget, 0);
    assert.strictEqual(consoleClearEventsSubframeTarget, 0);

    clearGlobalObjectOnTarget(mainFrameTarget);
    assert.strictEqual(consoleClearEventsTabTarget, 0);
    assert.strictEqual(consoleClearEventsMainFrameTarget, 1);
    assert.strictEqual(consoleClearEventsSubframeTarget, 0);
  });

  it('does not clear when main frame global object cleared if preserve-console-log is true', async () => {
    universe.settings.resolve(SDK.SDKSettings.preserveConsoleLogSettingDescriptor).set(true);
    const tabTarget = universe.createTarget({type: SDK.Target.Type.TAB});
    const mainFrameTarget = universe.createTarget({type: SDK.Target.Type.FRAME, parentTarget: tabTarget});
    const subframeTarget = universe.createTarget({type: SDK.Target.Type.FRAME, parentTarget: mainFrameTarget});
    const clearGlobalObjectOnTarget = (target: SDK.Target.Target) => {
      const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
      assert.exists(resourceTreeModel);
      resourceTreeModel.dispatchEventToListeners(SDK.ResourceTreeModel.Events.CachedResourcesLoaded, resourceTreeModel);

      const debuggerModel = target.model(SDK.DebuggerModel.DebuggerModel);
      assert.exists(debuggerModel);
      debuggerModel.dispatchEventToListeners(SDK.DebuggerModel.Events.GlobalObjectCleared, debuggerModel);
    };

    let consoleClearEventsTabTarget = 0;
    let consoleClearEventsMainFrameTarget = 0;
    let consoleClearEventsSubframeTarget = 0;
    tabTarget.model(SDK.ConsoleModel.ConsoleModel)
        ?.addEventListener(SDK.ConsoleModel.Events.ConsoleCleared, () => ++consoleClearEventsTabTarget);
    mainFrameTarget.model(SDK.ConsoleModel.ConsoleModel)
        ?.addEventListener(SDK.ConsoleModel.Events.ConsoleCleared, () => ++consoleClearEventsMainFrameTarget);
    subframeTarget.model(SDK.ConsoleModel.ConsoleModel)
        ?.addEventListener(SDK.ConsoleModel.Events.ConsoleCleared, () => ++consoleClearEventsSubframeTarget);

    clearGlobalObjectOnTarget(subframeTarget);
    assert.strictEqual(consoleClearEventsTabTarget, 0);
    assert.strictEqual(consoleClearEventsMainFrameTarget, 0);
    assert.strictEqual(consoleClearEventsSubframeTarget, 0);

    clearGlobalObjectOnTarget(mainFrameTarget);
    assert.strictEqual(consoleClearEventsTabTarget, 0);
    assert.strictEqual(consoleClearEventsMainFrameTarget, 0);
    assert.strictEqual(consoleClearEventsSubframeTarget, 0);
  });

  it('revokes lazily handled promise rejections', async () => {
    const target = universe.createTarget({type: SDK.Target.Type.FRAME});
    const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
    assert.exists(runtimeModel);
    const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
    assert.exists(resourceTreeModel);
    const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
    assert.exists(consoleModel);

    // Initializing ConsoleModel on a frame target normally waits for CachedResourcesLoaded.
    resourceTreeModel.dispatchEventToListeners(SDK.ResourceTreeModel.Events.CachedResourcesLoaded, resourceTreeModel);

    const exceptionDetails = {
      exceptionId: 1,
      text: 'Uncaught (in promise)',
      lineNumber: 0,
      columnNumber: 0,
    };

    runtimeModel.dispatchEventToListeners(
        SDK.RuntimeModel.Events.ExceptionThrown,
        {timestamp: 0, details: exceptionDetails} as unknown as SDK.RuntimeModel.ExceptionWithTimestamp);

    assert.lengthOf(consoleModel.messages(), 1);
    assert.strictEqual(consoleModel.messages()[0].level, Protocol.Log.LogEntryLevel.Error);
    assert.strictEqual(consoleModel.errors(), 1);

    let messageUpdatedCalled = false;
    consoleModel.addEventListener(SDK.ConsoleModel.Events.MessageUpdated, () => {
      messageUpdatedCalled = true;
    });

    runtimeModel.dispatchEventToListeners(SDK.RuntimeModel.Events.ExceptionRevoked, 1);

    assert.isTrue(messageUpdatedCalled);
    assert.strictEqual(consoleModel.messages()[0].level, Protocol.Log.LogEntryLevel.Verbose);
    assert.strictEqual(consoleModel.errors(), 0);
  });

  it('revokes lazily handled promise rejections in worker targets', () => {
    const connection = new MockCDPConnection();
    const frameTarget = universe.createTarget({connection, type: SDK.Target.Type.FRAME});
    const workerUrl = 'http://127.0.0.1:8000/devtools/console/resources/worker-with-defer-handled-promise.js';
    const workerTarget = universe.createTarget({
      id: '3A4F6C298ABFF9FB8C9FF321484AF8C9' as Protocol.Target.TargetID,
      name: workerUrl,
      parentTarget: frameTarget,
      type: SDK.Target.Type.Worker,
    });
    const workerConsoleModel = workerTarget.model(SDK.ConsoleModel.ConsoleModel);
    assert.exists(workerConsoleModel);

    const addedMessages: SDK.ConsoleModel.ConsoleMessage[] = [];
    const updatedMessages: SDK.ConsoleModel.ConsoleMessage[] = [];
    workerConsoleModel.addEventListener(SDK.ConsoleModel.Events.MessageAdded, event => {
      addedMessages.push(event.data);
    });
    workerConsoleModel.addEventListener(SDK.ConsoleModel.Events.MessageUpdated, event => {
      updatedMessages.push(event.data);
    });

    connection.dispatchEvent('Runtime.exceptionThrown', {
      timestamp: 1798623848597.788,
      exceptionDetails: {
        exceptionId: 1,
        text: 'Uncaught (in promise)',
        lineNumber: 0,
        columnNumber: 23,
        scriptId: '4' as Protocol.Runtime.ScriptId,
        url: workerUrl,
        stackTrace: {
          callFrames: [{
            functionName: '',
            scriptId: '4' as Protocol.Runtime.ScriptId,
            url: workerUrl,
            lineNumber: 0,
            columnNumber: 23,
          }],
        },
        exception: {
          type: Protocol.Runtime.RemoteObjectType.Object,
          subtype: Protocol.Runtime.RemoteObjectSubtype.Error,
          className: 'Error',
          description: `Error: Handled error\n    at ${workerUrl}:1:24`,
          objectId: '158977900577154445.1.1' as Protocol.Runtime.RemoteObjectId,
        },
        executionContextId: 1 as Protocol.Runtime.ExecutionContextId,
      },
    },
                             workerTarget.sessionId);

    assert.lengthOf(addedMessages, 1);
    assert.strictEqual(addedMessages[0].level, Protocol.Log.LogEntryLevel.Error);
    assert.strictEqual(addedMessages[0].type, Protocol.Runtime.ConsoleAPICalledEventType.Log);
    assert.strictEqual(SDK.ConsoleModel.ConsoleModel.allErrors(universe.targetManager), 1);

    connection.dispatchEvent('Runtime.exceptionRevoked', {
      reason: 'Handler added to rejected promise',
      exceptionId: 1,
    },
                             workerTarget.sessionId);

    assert.lengthOf(updatedMessages, 1);
    assert.strictEqual(updatedMessages[0], addedMessages[0]);
    assert.strictEqual(updatedMessages[0].level, Protocol.Log.LogEntryLevel.Verbose);
    assert.strictEqual(SDK.ConsoleModel.ConsoleModel.allErrors(universe.targetManager), 0);
  });

  it('creates an error message from exceptionDetails and tracks its originating command', () => {
    const target = universe.createTarget();
    const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
    assert.exists(consoleModel);
    const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
    assert.exists(runtimeModel);

    const executionContextId = 1 as Protocol.Runtime.ExecutionContextId;
    const executionContext = new SDK.RuntimeModel.ExecutionContext(
        runtimeModel,
        executionContextId,
        'ctx-1',
        '',
        urlString`http://example.com`,
        true,
    );
    const commandMessage = consoleModel.addCommandMessage(executionContext, 'localObj.func()');
    const description = [
      'Error: localObj.func',
      '    at Object.func (test.js:12:19)',
      '    at eval (eval at testFunction (test.js:15:11), <anonymous>:1:10)',
      '    at testFunction (test.js:15:11)',
    ].join('\n');
    const exceptionDetails: Protocol.Runtime.ExceptionDetails = {
      exceptionId: 1,
      text: 'Uncaught',
      lineNumber: 0,
      columnNumber: 9,
      scriptId: scriptId2,
      url: 'test.js',
      exception: {
        type: Protocol.Runtime.RemoteObjectType.Object,
        subtype: Protocol.Runtime.RemoteObjectSubtype.Error,
        className: 'Error',
        description,
      },
    };

    const errorMessage = SDK.ConsoleModel.ConsoleMessage.fromException(runtimeModel, exceptionDetails,
                                                                       SDK.ConsoleModel.FrontendMessageType.Result);
    errorMessage.setOriginatingMessage(commandMessage);

    assert.strictEqual(errorMessage.level, Protocol.Log.LogEntryLevel.Error);
    assert.strictEqual(errorMessage.messageText, 'Uncaught Error: localObj.func');
    assert.strictEqual(errorMessage.originatingMessage(), commandMessage);
    assert.strictEqual(errorMessage.getExecutionContextId(), executionContextId);
    assert.exists(errorMessage.parameters);
    assert.lengthOf(errorMessage.parameters, 2);
    assert.strictEqual((errorMessage.parameters[0] as SDK.RemoteObject.RemoteObject).value, 'Uncaught');
    assert.strictEqual((errorMessage.parameters[1] as Protocol.Runtime.RemoteObject).description, description);
  });

  it('tracks fetch and XHR 4xx error counts separately and updates errors() dynamically', () => {
    const target = universe.createTarget({type: SDK.Target.Type.FRAME});
    const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
    assert.exists(consoleModel);
    const setting = universe.settings.resolve(SDK.SDKSettings.consoleShowsFetchAndXhr4xxErrorsSettingDescriptor);
    assert.isFalse(setting.get());

    const fetch4xxMessage =
        new SDK.ConsoleModel.ConsoleMessage(null, Protocol.Log.LogEntrySource.Network, Protocol.Log.LogEntryLevel.Error,
                                            'Fetch 404', {category: Protocol.Log.LogEntryCategory.Fetch4xx});
    const xhr4xxMessage =
        new SDK.ConsoleModel.ConsoleMessage(null, Protocol.Log.LogEntrySource.Network, Protocol.Log.LogEntryLevel.Error,
                                            'XHR 404', {category: Protocol.Log.LogEntryCategory.Xhr4xx});
    const corsMessage =
        new SDK.ConsoleModel.ConsoleMessage(null, Protocol.Log.LogEntrySource.Network, Protocol.Log.LogEntryLevel.Error,
                                            'CORS error', {category: Protocol.Log.LogEntryCategory.Cors});
    const uncaughtMessage = new SDK.ConsoleModel.ConsoleMessage(null, Protocol.Log.LogEntrySource.Javascript,
                                                                Protocol.Log.LogEntryLevel.Error, 'TypeError');

    assert.isTrue(fetch4xxMessage.isFetchOrXhr4xx());
    assert.isTrue(xhr4xxMessage.isFetchOrXhr4xx());
    assert.isFalse(corsMessage.isFetchOrXhr4xx());
    assert.isFalse(uncaughtMessage.isFetchOrXhr4xx());

    consoleModel.addMessage(fetch4xxMessage);
    consoleModel.addMessage(xhr4xxMessage);
    consoleModel.addMessage(corsMessage);
    consoleModel.addMessage(uncaughtMessage);

    assert.strictEqual(consoleModel.errors(), 2);
    assert.strictEqual(SDK.ConsoleModel.ConsoleModel.allErrors(universe.targetManager), 2);

    setting.set(true);
    assert.strictEqual(consoleModel.errors(), 4);
    assert.strictEqual(SDK.ConsoleModel.ConsoleModel.allErrors(universe.targetManager), 4);

    setting.set(false);
    assert.strictEqual(consoleModel.errors(), 2);
    assert.strictEqual(SDK.ConsoleModel.ConsoleModel.allErrors(universe.targetManager), 2);

    SDK.ConsoleModel.ConsoleModel.requestClearMessages(universe.targetManager);
    assert.strictEqual(consoleModel.errors(), 0);
    setting.set(true);
    assert.strictEqual(consoleModel.errors(), 0);
    assert.strictEqual(SDK.ConsoleModel.ConsoleModel.allErrors(universe.targetManager), 0);
  });

  describe('evaluateCommandInConsole', () => {
    function setup() {
      const target = universe.createTarget();
      const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel)!;
      const executionContext = sinon.createStubInstance(SDK.RuntimeModel.ExecutionContext);
      executionContext.runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel)!;
      executionContext.debuggerModel = sinon.createStubInstance(SDK.DebuggerModel.DebuggerModel);
      const invalidateScopeChains = executionContext.debuggerModel.invalidateScopeChains as sinon.SinonStub;
      const commandMessage = consoleModel.addCommandMessage(executionContext, 'x = 42');
      return {consoleModel, executionContext, commandMessage, invalidateScopeChains};
    }

    it('invalidates the scope chains of the debugger, as the command could have assigned to variables', async () => {
      const {consoleModel, executionContext, commandMessage, invalidateScopeChains} = setup();
      executionContext.evaluateWithSelectedFrameFallback.resolves({object: new SDK.RemoteObject.LocalJSONObject(42)});

      await consoleModel.evaluateCommandInConsole(executionContext, commandMessage, 'x = 42', false);

      sinon.assert.calledOnce(invalidateScopeChains);
    });

    it('does not invalidate the scope chains if the command could not be evaluated', async () => {
      const {consoleModel, executionContext, commandMessage, invalidateScopeChains} = setup();
      executionContext.evaluateWithSelectedFrameFallback.resolves({error: 'Execution context was destroyed'});

      await consoleModel.evaluateCommandInConsole(executionContext, commandMessage, 'x = 42', false);

      sinon.assert.notCalled(invalidateScopeChains);
    });

    it('passes allowUnsafeEvalBlockedByCSP false when evaluating a console command', async () => {
      const connection = new MockCDPConnection();
      let capturedRequest: Protocol.Runtime.EvaluateRequest|undefined;
      connection.setSuccessHandler('Runtime.evaluate', request => {
        capturedRequest = request;
        return {
          result: {type: Protocol.Runtime.RemoteObjectType.Number, value: 3},
        };
      });

      const target = universe.createTarget({connection});
      const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
      assert.exists(consoleModel);
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(runtimeModel);

      connection.dispatchEvent(
          'Runtime.executionContextCreated',
          {
            context: {
              id: 1 as Protocol.Runtime.ExecutionContextId,
              origin: 'http://example.com',
              name: '',
              uniqueId: 'ctx-1',
              auxData: {isDefault: true, type: 'default'},
            },
          },
          target.sessionId,
      );
      const executionContext = runtimeModel.executionContext(1);
      assert.exists(executionContext);
      const commandMessage = consoleModel.addCommandMessage(executionContext, 'eval("1+2")');

      const commandEvaluated = consoleModel.once(SDK.ConsoleModel.Events.CommandEvaluated);
      await consoleModel.evaluateCommandInConsole(executionContext, commandMessage, 'eval("1+2")', true);
      const {result, commandMessage: evaluatedMessage, exceptionDetails} = await commandEvaluated;

      assert.exists(capturedRequest);
      assert.strictEqual(capturedRequest.expression, 'eval("1+2")');
      assert.isFalse(capturedRequest.allowUnsafeEvalBlockedByCSP);
      assert.isTrue(capturedRequest.replMode);
      assert.isTrue(capturedRequest.includeCommandLineAPI);
      assert.isFalse(capturedRequest.silent);
      assert.isFalse(capturedRequest.returnByValue);
      assert.isTrue(capturedRequest.generatePreview);
      assert.isFalse(capturedRequest.awaitPromise);
      assert.strictEqual(capturedRequest.objectGroup, 'console');
      assert.strictEqual(capturedRequest.uniqueContextId, 'ctx-1');
      assert.strictEqual(evaluatedMessage, commandMessage);
      assert.strictEqual(result.value, 3);
      assert.isUndefined(exceptionDetails);
    });

    it('routes paused command evaluation through Debugger.evaluateOnCallFrame and forwards exceptionDetails',
       async () => {
         const connection = new MockCDPConnection();
         const description = [
           'Error: localObj.func',
           '    at Object.func (test.js:12:19)',
           '    at eval (eval at testFunction (test.js:15:11), <anonymous>:1:10)',
           '    at testFunction (test.js:15:11)',
         ].join('\n');
         const exception: Protocol.Runtime.RemoteObject = {
           type: Protocol.Runtime.RemoteObjectType.Object,
           subtype: Protocol.Runtime.RemoteObjectSubtype.Error,
           className: 'Error',
           description,
         };
         const returnedExceptionDetails: Protocol.Runtime.ExceptionDetails = {
           exceptionId: 1,
           text: 'Uncaught',
           lineNumber: 0,
           columnNumber: 9,
           scriptId: scriptId2,
           url: 'test.js',
           exception,
         };
         let capturedRequest: Protocol.Debugger.EvaluateOnCallFrameRequest|undefined;
         connection.setSuccessHandler('Debugger.evaluateOnCallFrame', request => {
           capturedRequest = request;
           return {
             result: exception,
             exceptionDetails: returnedExceptionDetails,
           };
         });
         const runtimeEvaluate = sinon.stub();
         connection.setSuccessHandler('Runtime.evaluate', runtimeEvaluate);

         const target = universe.createTarget({connection});
         const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
         assert.exists(consoleModel);
         const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
         assert.exists(runtimeModel);
         const debuggerModel = target.model(SDK.DebuggerModel.DebuggerModel);
         assert.exists(debuggerModel);

         connection.dispatchEvent(
             'Debugger.scriptParsed',
             {
               scriptId: scriptId1,
               url: 'test.js',
               startLine: 0,
               startColumn: 0,
               endLine: 20,
               endColumn: 0,
               executionContextId: 1 as Protocol.Runtime.ExecutionContextId,
               hash: 'hash-1',
               buildId: '',
             },
             target.sessionId,
         );
         connection.dispatchEvent(
             'Runtime.executionContextCreated',
             {
               context: {
                 id: 1 as Protocol.Runtime.ExecutionContextId,
                 origin: 'http://example.com',
                 name: '',
                 uniqueId: 'ctx-1',
                 auxData: {isDefault: true, type: 'default'},
               },
             },
             target.sessionId,
         );

         const callFrameSelected = debuggerModel.once(SDK.DebuggerModel.Events.CallFrameSelected);
         connection.dispatchEvent(
             'Debugger.paused',
             {
               callFrames: [{
                 callFrameId: 'frame-0' as Protocol.Debugger.CallFrameId,
                 functionName: 'testFunction',
                 location: {scriptId: scriptId1, lineNumber: 14, columnNumber: 10},
                 url: 'test.js',
                 scopeChain: [],
                 this: {type: Protocol.Runtime.RemoteObjectType.Object},
               }],
               reason: Protocol.Debugger.PausedEventReason.Other,
             },
             target.sessionId,
         );
         await callFrameSelected;

         const executionContext = runtimeModel.executionContext(1);
         assert.exists(executionContext);
         const commandMessage = consoleModel.addCommandMessage(executionContext, 'localObj.func()');

         const commandEvaluated = consoleModel.once(SDK.ConsoleModel.Events.CommandEvaluated);
         await consoleModel.evaluateCommandInConsole(executionContext, commandMessage, 'localObj.func()', true);
         const {result, commandMessage: evaluatedMessage, exceptionDetails} = await commandEvaluated;

         sinon.assert.notCalled(runtimeEvaluate);
         assert.deepEqual(capturedRequest, {
           callFrameId: 'frame-0' as Protocol.Debugger.CallFrameId,
           expression: 'localObj.func()',
           objectGroup: 'console',
           includeCommandLineAPI: true,
           silent: false,
           returnByValue: false,
           generatePreview: true,
           throwOnSideEffect: undefined,
           timeout: undefined,
           scopeNumber: undefined,
         });
         assert.strictEqual(evaluatedMessage, commandMessage);
         assert.strictEqual(result.subtype, Protocol.Runtime.RemoteObjectSubtype.Error);
         assert.strictEqual(result.description, description);
         assert.exists(exceptionDetails);
         assert.strictEqual(exceptionDetails.text, 'Uncaught');
       });
  });
});

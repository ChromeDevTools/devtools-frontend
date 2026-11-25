// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';

import {describe, type InspectedPage, it} from '../../../test/api/mocha-interface.js';
import * as Protocol from '../../generated/protocol.js';
import * as Bindings from '../../models/bindings/bindings.js';

import * as SDK from './sdk.js';

const FOO_SCRIPT = '\n'.repeat(11) + [
  '      function throwError()',
  '      {',
  '          throw new Error("error_text");',
  '      }',
  '',
  '      function throwObject()',
  '      {',
  '          throw {a: 42};',
  '      }',
  '',
  '      function throwNumber()',
  '      {',
  '          throw 42;',
  '      }',
  '',
  '      function rejectWithError()',
  '      {',
  '          Promise.reject(new Error("promise_error"));',
  '      }',
  '',
  '      function rejectWithObject()',
  '      {',
  '          Promise.reject({b: 42});',
  '      }',
  '      //# sourceURL=foo.js',
].join('\n');

interface TestContext {
  target: SDK.Target.Target;
  consoleModel: SDK.ConsoleModel.ConsoleModel;
  runtimeModel: SDK.RuntimeModel.RuntimeModel;
  executionContext: SDK.RuntimeModel.ExecutionContext;
  debuggerWorkspaceBinding: Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding;
}

interface ExpectedExceptionReport {
  expression: string;
  messageText: string;
  url: string|undefined;
  line: number;
  column?: number;
  label: 'Uncaught'|'Uncaught (in promise)';
  paramType: 'object'|'number';
  paramSubtype?: 'error';
  paramClassName?: string;
  paramValue?: number;
  paramDescription: string;
  previewProperties?: Protocol.Runtime.PropertyPreview[];
  frameName: string;
  frameLine: number;
  frameColumn?: number;
  hasSetTimeoutParent: boolean;
  symbolizedError?: {
    message: string,
    line: number,
    column: number,
  };
}

function toRemoteObject(
    runtimeModel: SDK.RuntimeModel.RuntimeModel,
    param: string|Protocol.Runtime.RemoteObject|SDK.RemoteObject.RemoteObject,
    ): SDK.RemoteObject.RemoteObject {
  assert.notTypeOf(param, 'string');
  if (typeof param === 'string') {
    assert.fail('Expected RemoteObject or Protocol.Runtime.RemoteObject');
  }
  return param instanceof SDK.RemoteObject.RemoteObject ? param : runtimeModel.createRemoteObject(param);
}

function expectSymbolizedErrorObject(
    err: Bindings.SymbolizedError.SymbolizedError|null,
    ): Bindings.SymbolizedError.SymbolizedErrorObject {
  assert.instanceOf(err, Bindings.SymbolizedError.SymbolizedErrorObject);
  if (!(err instanceof Bindings.SymbolizedError.SymbolizedErrorObject)) {
    assert.fail('Expected SymbolizedErrorObject instance');
  }
  return err;
}

async function setupConsoleExceptionTest(
    inspectedPage: InspectedPage,
    primaryTarget: SDK.Target.Target|null,
    debuggerWorkspaceBinding: Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding,
    ): Promise<TestContext> {
  assert.isNotNull(primaryTarget);
  const consoleModel = primaryTarget.model(SDK.ConsoleModel.ConsoleModel);
  assert.isNotNull(consoleModel);
  const runtimeModel = primaryTarget.model(SDK.RuntimeModel.RuntimeModel);
  assert.isNotNull(runtimeModel);
  const debuggerModel = primaryTarget.model(SDK.DebuggerModel.DebuggerModel);
  assert.isNotNull(debuggerModel);
  const resourceTreeModel = primaryTarget.model(SDK.ResourceTreeModel.ResourceTreeModel);
  assert.isNotNull(resourceTreeModel);

  await inspectedPage.goToResource('empty.html');
  if (!resourceTreeModel.cachedResourcesLoaded()) {
    await resourceTreeModel.once(SDK.ResourceTreeModel.Events.CachedResourcesLoaded);
  }
  if (!debuggerModel.isReadyToPause()) {
    await debuggerModel.once(SDK.DebuggerModel.Events.DebuggerIsReadyToPause);
  }

  let executionContext = runtimeModel.defaultExecutionContext();
  while (!executionContext || !executionContext.origin.startsWith('https://')) {
    await runtimeModel.once(SDK.RuntimeModel.Events.ExecutionContextCreated);
    executionContext = runtimeModel.defaultExecutionContext();
  }

  const setupResult = await executionContext.evaluate(
      {
        expression: FOO_SCRIPT,
        objectGroup: 'setup',
        includeCommandLineAPI: false,
        silent: true,
        returnByValue: false,
        generatePreview: true,
      },
      /* userGesture */ false,
      /* awaitPromise */ false,
  );
  assert.notProperty(setupResult, 'error');
  if ('error' in setupResult) {
    assert.fail(setupResult.error);
  }
  assert.isUndefined(setupResult.exceptionDetails);

  return {
    target: primaryTarget,
    consoleModel,
    runtimeModel,
    executionContext,
    debuggerWorkspaceBinding,
  };
}

async function evaluateSyncExceptionCommand(
    {consoleModel, runtimeModel, executionContext}: TestContext,
    expression: string,
    ): Promise<SDK.ConsoleModel.ConsoleMessage> {
  const commandMessage = consoleModel.addCommandMessage(executionContext, expression);
  assert.strictEqual(commandMessage.type, SDK.ConsoleModel.FrontendMessageType.Command);
  assert.strictEqual(commandMessage.messageText, expression);

  const evaluatedPromise = consoleModel.once(SDK.ConsoleModel.Events.CommandEvaluated);
  await consoleModel.evaluateCommandInConsole(executionContext, commandMessage, expression, true);
  const {commandMessage: evaluatedCommandMessage, exceptionDetails} = await evaluatedPromise;
  assert.strictEqual(evaluatedCommandMessage, commandMessage);
  assert.isOk(exceptionDetails);

  return SDK.ConsoleModel.ConsoleMessage.fromException(
      runtimeModel,
      exceptionDetails,
      SDK.ConsoleModel.FrontendMessageType.Result,
  );
}

async function evaluateAsyncExceptionCommand(
    {consoleModel, executionContext}: TestContext,
    expression: string,
    ): Promise<SDK.ConsoleModel.ConsoleMessage> {
  const commandMessage = consoleModel.addCommandMessage(executionContext, expression);
  assert.strictEqual(commandMessage.type, SDK.ConsoleModel.FrontendMessageType.Command);
  assert.strictEqual(commandMessage.messageText, expression);

  const evaluatedPromise = consoleModel.once(SDK.ConsoleModel.Events.CommandEvaluated);
  const errorMessagePromise = new Promise<SDK.ConsoleModel.ConsoleMessage>(resolve => {
    const onMessageAdded = (event: {data: SDK.ConsoleModel.ConsoleMessage}): void => {
      const msg = event.data;
      if (msg.source === Protocol.Log.LogEntrySource.Javascript && msg.level === Protocol.Log.LogEntryLevel.Error) {
        consoleModel.removeEventListener(SDK.ConsoleModel.Events.MessageAdded, onMessageAdded);
        resolve(msg);
      }
    };
    consoleModel.addEventListener(SDK.ConsoleModel.Events.MessageAdded, onMessageAdded);
  });

  await consoleModel.evaluateCommandInConsole(executionContext, commandMessage, expression, true);
  const [{result, commandMessage: evaluatedCommandMessage, exceptionDetails}, errorMessage] = await Promise.all([
    evaluatedPromise,
    errorMessagePromise,
  ]);
  assert.strictEqual(evaluatedCommandMessage, commandMessage);
  assert.isUndefined(exceptionDetails);
  assert.strictEqual(result.type, 'undefined');

  return errorMessage;
}

async function assertReportedException(
    ctx: TestContext,
    msg: SDK.ConsoleModel.ConsoleMessage,
    expected: ExpectedExceptionReport,
    ): Promise<void> {
  assert.strictEqual(msg.source, Protocol.Log.LogEntrySource.Javascript);
  assert.strictEqual(msg.level, Protocol.Log.LogEntryLevel.Error);
  assert.strictEqual(msg.messageText, expected.messageText);
  assert.strictEqual(msg.url, expected.url);
  assert.strictEqual(msg.line, expected.line);
  if (expected.column !== undefined) {
    assert.strictEqual(msg.column, expected.column);
  }
  assert.isOk(msg.parameters);
  assert.lengthOf(msg.parameters, 2);
  assert.strictEqual(toRemoteObject(ctx.runtimeModel, msg.parameters[0]).value, expected.label);

  const exceptionParam = toRemoteObject(ctx.runtimeModel, msg.parameters[1]);
  assert.strictEqual(exceptionParam.type, expected.paramType);
  assert.strictEqual(exceptionParam.subtype, expected.paramSubtype);
  if (expected.paramClassName !== undefined) {
    assert.strictEqual(exceptionParam.className, expected.paramClassName);
  }
  if (expected.paramValue !== undefined) {
    assert.strictEqual(exceptionParam.value, expected.paramValue);
  }
  assert.strictEqual(exceptionParam.description, expected.paramDescription);
  if (expected.previewProperties !== undefined) {
    assert.deepEqual(exceptionParam.preview?.properties, expected.previewProperties);
  }

  assert.isOk(msg.stackTrace);
  const stackTrace = await ctx.debuggerWorkspaceBinding.createStackTraceFromProtocolRuntime(msg.stackTrace, ctx.target);
  assert.strictEqual(stackTrace.syncFragment.frames[0].name, expected.frameName);
  assert.strictEqual(stackTrace.syncFragment.frames[0].uiSourceCode?.name(), 'foo.js');
  assert.strictEqual(stackTrace.syncFragment.frames[0].line, expected.frameLine);
  if (expected.frameColumn !== undefined) {
    assert.strictEqual(stackTrace.syncFragment.frames[0].column, expected.frameColumn);
  }
  if (expected.hasSetTimeoutParent) {
    assert.isNotEmpty(stackTrace.asyncFragments);
    assert.strictEqual(stackTrace.asyncFragments[0].description, 'setTimeout');
    assert.strictEqual(stackTrace.asyncFragments[0].frames[0].line, 0);
  } else {
    assert.isEmpty(stackTrace.asyncFragments);
  }

  const symbolized = await ctx.debuggerWorkspaceBinding.createSymbolizedError(exceptionParam, msg.exceptionDetails);
  if (expected.symbolizedError) {
    const symbolizedError = expectSymbolizedErrorObject(symbolized);
    assert.strictEqual(symbolizedError.message, expected.symbolizedError.message);
    assert.strictEqual(symbolizedError.stackTrace.syncFragment.frames[0].name, expected.frameName);
    assert.strictEqual(symbolizedError.stackTrace.syncFragment.frames[0].uiSourceCode?.name(), 'foo.js');
    assert.strictEqual(symbolizedError.stackTrace.syncFragment.frames[0].line, expected.symbolizedError.line);
    assert.strictEqual(symbolizedError.stackTrace.syncFragment.frames[0].column, expected.symbolizedError.column);
  } else {
    assert.isNull(symbolized);
  }
}

describe('ConsoleModel API Test', () => {
  it('reports synchronous exceptions thrown from evaluated console commands', async ({inspectedPage, universe}) => {
    const ctx = await setupConsoleExceptionTest(
        inspectedPage,
        universe.targetManager.primaryPageTarget(),
        universe.debuggerWorkspaceBinding,
    );

    const cases: ExpectedExceptionReport[] = [
      {
        expression: 'throwError();',
        messageText: 'Uncaught Error: error_text',
        url: undefined,
        line: 13,
        column: 10,
        label: 'Uncaught',
        paramType: 'object',
        paramSubtype: 'error',
        paramClassName: 'Error',
        paramDescription: 'Error: error_text\n    at throwError (foo.js:14:17)\n    at <anonymous>:1:1',
        frameName: 'throwError',
        frameLine: 13,
        frameColumn: 16,
        hasSetTimeoutParent: false,
        symbolizedError: {message: 'Error: error_text', line: 13, column: 16},
      },
      {
        expression: 'throwObject();',
        messageText: 'Uncaught Object',
        url: undefined,
        line: 18,
        label: 'Uncaught',
        paramType: 'object',
        paramSubtype: undefined,
        paramDescription: 'Object',
        previewProperties: [{name: 'a', type: Protocol.Runtime.PropertyPreviewType.Number, value: '42'}],
        frameName: 'throwObject',
        frameLine: 18,
        hasSetTimeoutParent: false,
      },
      {
        expression: 'throwNumber();',
        messageText: 'Uncaught 42',
        url: undefined,
        line: 23,
        label: 'Uncaught',
        paramType: 'number',
        paramSubtype: undefined,
        paramValue: 42,
        paramDescription: '42',
        frameName: 'throwNumber',
        frameLine: 23,
        hasSetTimeoutParent: false,
      },
    ];

    for (const expected of cases) {
      const msg = await evaluateSyncExceptionCommand(ctx, expected.expression);
      await assertReportedException(ctx, msg, expected);
    }
  });

  it('reports asynchronous exceptions thrown inside setTimeout callbacks', async ({inspectedPage, universe}) => {
    const ctx = await setupConsoleExceptionTest(
        inspectedPage,
        universe.targetManager.primaryPageTarget(),
        universe.debuggerWorkspaceBinding,
    );

    const cases: ExpectedExceptionReport[] = [
      {
        expression: 'setTimeout(throwError, 0); undefined',
        messageText: 'Uncaught Error: error_text',
        url: 'foo.js',
        line: 13,
        column: 16,
        label: 'Uncaught',
        paramType: 'object',
        paramSubtype: 'error',
        paramClassName: 'Error',
        paramDescription: 'Error: error_text\n    at throwError (foo.js:14:17)',
        frameName: 'throwError',
        frameLine: 13,
        frameColumn: 16,
        hasSetTimeoutParent: true,
        symbolizedError: {message: 'Error: error_text', line: 13, column: 16},
      },
      {
        expression: 'setTimeout(throwObject, 0); undefined',
        messageText: 'Uncaught Object',
        url: 'foo.js',
        line: 18,
        label: 'Uncaught',
        paramType: 'object',
        paramSubtype: undefined,
        paramDescription: 'Object',
        previewProperties: [{name: 'a', type: Protocol.Runtime.PropertyPreviewType.Number, value: '42'}],
        frameName: 'throwObject',
        frameLine: 18,
        hasSetTimeoutParent: true,
      },
      {
        expression: 'setTimeout(throwNumber, 0); undefined',
        messageText: 'Uncaught 42',
        url: 'foo.js',
        line: 23,
        label: 'Uncaught',
        paramType: 'number',
        paramSubtype: undefined,
        paramValue: 42,
        paramDescription: '42',
        frameName: 'throwNumber',
        frameLine: 23,
        hasSetTimeoutParent: true,
      },
    ];

    for (const expected of cases) {
      const msg = await evaluateAsyncExceptionCommand(ctx, expected.expression);
      await assertReportedException(ctx, msg, expected);
    }
    assert.strictEqual(ctx.consoleModel.errors(), 3);
  });

  it('reports unhandled promise rejections synchronously and from setTimeout callbacks',
     async ({inspectedPage, universe}) => {
       const ctx = await setupConsoleExceptionTest(
           inspectedPage,
           universe.targetManager.primaryPageTarget(),
           universe.debuggerWorkspaceBinding,
       );

       const cases: ExpectedExceptionReport[] = [
         {
           expression: 'setTimeout(rejectWithError, 0); undefined',
           messageText: 'Uncaught (in promise) Error: promise_error',
           url: 'foo.js',
           line: 28,
           column: 25,
           label: 'Uncaught (in promise)',
           paramType: 'object',
           paramSubtype: 'error',
           paramClassName: 'Error',
           paramDescription: 'Error: promise_error\n    at rejectWithError (foo.js:29:26)',
           frameName: 'rejectWithError',
           frameLine: 28,
           frameColumn: 25,
           hasSetTimeoutParent: true,
           symbolizedError: {message: 'Error: promise_error', line: 28, column: 25},
         },
         {
           expression: 'rejectWithError();',
           messageText: 'Uncaught (in promise) Error: promise_error',
           url: 'foo.js',
           line: 28,
           column: 25,
           label: 'Uncaught (in promise)',
           paramType: 'object',
           paramSubtype: 'error',
           paramClassName: 'Error',
           paramDescription: 'Error: promise_error\n    at rejectWithError (foo.js:29:26)\n    at <anonymous>:1:1',
           frameName: 'rejectWithError',
           frameLine: 28,
           frameColumn: 25,
           hasSetTimeoutParent: false,
           symbolizedError: {message: 'Error: promise_error', line: 28, column: 25},
         },
         {
           expression: 'setTimeout(rejectWithObject, 0); undefined',
           messageText: 'Uncaught (in promise) Object',
           url: 'foo.js',
           line: 33,
           label: 'Uncaught (in promise)',
           paramType: 'object',
           paramSubtype: undefined,
           paramDescription: 'Object',
           previewProperties: [{name: 'b', type: Protocol.Runtime.PropertyPreviewType.Number, value: '42'}],
           frameName: 'rejectWithObject',
           frameLine: 33,
           hasSetTimeoutParent: true,
         },
         {
           expression: 'rejectWithObject();',
           messageText: 'Uncaught (in promise) Object',
           url: 'foo.js',
           line: 33,
           label: 'Uncaught (in promise)',
           paramType: 'object',
           paramSubtype: undefined,
           paramDescription: 'Object',
           previewProperties: [{name: 'b', type: Protocol.Runtime.PropertyPreviewType.Number, value: '42'}],
           frameName: 'rejectWithObject',
           frameLine: 33,
           hasSetTimeoutParent: false,
         },
       ];

       for (const expected of cases) {
         const msg = await evaluateAsyncExceptionCommand(ctx, expected.expression);
         await assertReportedException(ctx, msg, expected);
       }
       assert.strictEqual(ctx.consoleModel.errors(), 4);
     });
});

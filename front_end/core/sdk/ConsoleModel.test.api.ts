// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';

import {describe, type InspectedPage, it} from '../../../test/api/mocha-interface.js';
import * as Protocol from '../../generated/protocol.js';
import * as Bindings from '../../models/bindings/bindings.js';
import * as Common from '../common/common.js';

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

  await inspectedPage.goToResource('empty.html');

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

  it('reports exceptions thrown while paused on a call frame', async ({universe}) => {
    const primaryTarget = universe.targetManager.primaryPageTarget();
    assert.isNotNull(primaryTarget);
    const consoleModel = primaryTarget.model(SDK.ConsoleModel.ConsoleModel);
    assert.isNotNull(consoleModel);
    const runtimeModel = primaryTarget.model(SDK.RuntimeModel.RuntimeModel);
    assert.isNotNull(runtimeModel);
    const debuggerModel = primaryTarget.model(SDK.DebuggerModel.DebuggerModel);
    assert.isNotNull(debuggerModel);

    const executionContext = runtimeModel.defaultExecutionContext();
    assert.isNotNull(executionContext);

    const testScript = [
      'var globalObj = {',
      '  func: function() {',
      '    throw new Error("globalObj.func");',
      '  }',
      '};',
      'function testFunction() {',
      '  var localObj = {',
      '    func: function() {',
      '      throw new Error("localObj.func");',
      '    }',
      '  };',
      '  debugger;',
      '}',
      'function scheduleTestFunction() {',
      '  setTimeout(testFunction, 0);',
      '}',
      '//# sourceURL=test.js',
    ].join('\n');

    const loadScript = await executionContext.evaluate(
        {
          expression: testScript,
          objectGroup: 'setup',
          includeCommandLineAPI: false,
          silent: true,
          returnByValue: false,
          generatePreview: false,
        },
        false,
        false,
    );
    assert.notProperty(loadScript, 'error');
    if ('error' in loadScript) {
      assert.fail(loadScript.error);
    }
    assert.isUndefined(loadScript.exceptionDetails);

    const paused = debuggerModel.once(SDK.DebuggerModel.Events.DebuggerPaused);
    const triggerPause = await executionContext.evaluate(
        {
          expression: 'scheduleTestFunction()',
          objectGroup: 'setup',
          includeCommandLineAPI: false,
          silent: true,
          returnByValue: false,
          generatePreview: false,
        },
        false,
        false,
    );
    assert.notProperty(triggerPause, 'error');
    if ('error' in triggerPause) {
      assert.fail(triggerPause.error);
    }
    assert.isUndefined(triggerPause.exceptionDetails);
    await paused;

    try {
      const selectedFrame = debuggerModel.selectedCallFrame();
      assert.isNotNull(selectedFrame);
      assert.strictEqual(selectedFrame.functionName, 'testFunction');

      const injectedSource = [
        'function injectedFunction() {',
        '  var injectedObj = {',
        '    func: function() {',
        '      throw new Error("injectedObj.func");',
        '    }',
        '  };',
        '  return injectedObj.func();',
        '}',
        '//# sourceURL=injected.js',
      ].join('\n');
      const injectResult = await executionContext.evaluate(
          {
            expression: injectedSource,
            objectGroup: 'setup',
            includeCommandLineAPI: false,
            silent: true,
            returnByValue: false,
            generatePreview: false,
          },
          false,
          false,
      );
      assert.notProperty(injectResult, 'error');
      if ('error' in injectResult) {
        assert.fail(injectResult.error);
      }
      assert.isUndefined(injectResult.exceptionDetails);

      const ctx: TestContext = {
        target: primaryTarget,
        consoleModel,
        runtimeModel,
        executionContext,
        debuggerWorkspaceBinding: universe.debuggerWorkspaceBinding,
      };

      const cases = [
        {
          expression: 'injectedFunction()',
          messageText: 'Uncaught Error: injectedObj.func',
          errorMessage: 'Error: injectedObj.func',
          paramDescription: [
            'Error: injectedObj.func',
            '    at Object.func (injected.js:4:13)',
            '    at injectedFunction (injected.js:7:22)',
            '    at eval (eval at testFunction (:12:3), <anonymous>:1:1)',
            '    at testFunction (test.js:12:3)',
          ].join('\n'),
          topFrameName: 'func',
          topFrameFile: 'injected.js',
          topFrameLine: 3,
          topFrameColumn: 12,
          expectedSyncFrames: [
            {name: 'func', file: 'injected.js', line: 3, column: 12},
            {name: 'injectedFunction', file: 'injected.js', line: 6, column: 21},
            {name: 'eval', file: 'VM', line: 0, column: 0},
            {name: 'testFunction', file: 'test.js', line: 11, column: 2},
          ],
        },
        {
          expression: 'localObj.func()',
          messageText: 'Uncaught Error: localObj.func',
          errorMessage: 'Error: localObj.func',
          paramDescription: [
            'Error: localObj.func',
            '    at Object.func (test.js:9:13)',
            '    at eval (eval at testFunction (:12:3), <anonymous>:1:10)',
            '    at testFunction (test.js:12:3)',
          ].join('\n'),
          topFrameName: 'func',
          topFrameFile: 'test.js',
          topFrameLine: 8,
          topFrameColumn: 12,
          expectedSyncFrames: [
            {name: 'func', file: 'test.js', line: 8, column: 12},
            {name: 'eval', file: 'VM', line: 0, column: 9},
            {name: 'testFunction', file: 'test.js', line: 11, column: 2},
          ],
        },
        {
          expression: 'globalObj.func()',
          messageText: 'Uncaught Error: globalObj.func',
          errorMessage: 'Error: globalObj.func',
          paramDescription: [
            'Error: globalObj.func',
            '    at Object.func (test.js:3:11)',
            '    at eval (eval at testFunction (:12:3), <anonymous>:1:11)',
            '    at testFunction (test.js:12:3)',
          ].join('\n'),
          topFrameName: 'func',
          topFrameFile: 'test.js',
          topFrameLine: 2,
          topFrameColumn: 10,
          expectedSyncFrames: [
            {name: 'func', file: 'test.js', line: 2, column: 10},
            {name: 'eval', file: 'VM', line: 0, column: 10},
            {name: 'testFunction', file: 'test.js', line: 11, column: 2},
          ],
        },
      ];

      for (const testCase of cases) {
        const msg = await evaluateSyncExceptionCommand(ctx, testCase.expression);
        assert.strictEqual(msg.source, Protocol.Log.LogEntrySource.Javascript);
        assert.strictEqual(msg.level, Protocol.Log.LogEntryLevel.Error);
        assert.strictEqual(msg.messageText, testCase.messageText);
        assert.isOk(msg.parameters);
        assert.lengthOf(msg.parameters, 2);
        assert.strictEqual(toRemoteObject(runtimeModel, msg.parameters[0]).value, 'Uncaught');

        const exceptionParam = toRemoteObject(runtimeModel, msg.parameters[1]);
        assert.strictEqual(exceptionParam.type, 'object');
        assert.strictEqual(exceptionParam.subtype, 'error');
        assert.strictEqual(exceptionParam.className, 'Error');
        assert.strictEqual(exceptionParam.description, testCase.paramDescription);

        assert.isOk(msg.stackTrace);
        const stackTrace =
            await universe.debuggerWorkspaceBinding.createStackTraceFromProtocolRuntime(msg.stackTrace, primaryTarget);
        assert.deepEqual(
            stackTrace.syncFragment.frames.map(frame => ({
                                                 name: frame.name,
                                                 file: frame.uiSourceCode?.name().replace(/^VM\d+$/, 'VM'),
                                                 line: frame.line,
                                                 column: frame.column,
                                               })),
            testCase.expectedSyncFrames,
        );

        assert.isNotEmpty(stackTrace.asyncFragments);
        assert.strictEqual(stackTrace.asyncFragments[0].description, 'setTimeout');
        assert.strictEqual(stackTrace.asyncFragments[0].frames[0].name, 'scheduleTestFunction');
        assert.strictEqual(stackTrace.asyncFragments[0].frames[0].uiSourceCode?.name(), 'test.js');
        assert.strictEqual(stackTrace.asyncFragments[0].frames[0].line, 14);

        const symbolized =
            await universe.debuggerWorkspaceBinding.createSymbolizedError(exceptionParam, msg.exceptionDetails);
        const symbolizedError = expectSymbolizedErrorObject(symbolized);
        assert.strictEqual(symbolizedError.message, testCase.errorMessage);
        assert.strictEqual(symbolizedError.stackTrace.syncFragment.frames[0].name, `Object.${testCase.topFrameName}`);
        assert.strictEqual(symbolizedError.stackTrace.syncFragment.frames[0].uiSourceCode?.name(),
                           testCase.topFrameFile);
        assert.strictEqual(symbolizedError.stackTrace.syncFragment.frames[0].line, testCase.topFrameLine);
        assert.strictEqual(symbolizedError.stackTrace.syncFragment.frames[0].column, testCase.topFrameColumn);
      }
    } finally {
      if (debuggerModel.isPaused()) {
        const resumed = debuggerModel.once(SDK.DebuggerModel.Events.DebuggerResumed);
        debuggerModel.resume();
        await resumed;
      }
    }
  });

  it('reports uncaught exceptions thrown from eval with and without sourceURL', async ({universe}) => {
    const target = universe.targetManager.primaryPageTarget();
    assert.exists(target);
    const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
    assert.exists(consoleModel);
    const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
    assert.exists(runtimeModel);
    const executionContext = runtimeModel.defaultExecutionContext();
    assert.exists(executionContext);
    const ctx: TestContext = {
      target,
      consoleModel,
      runtimeModel,
      executionContext,
      debuggerWorkspaceBinding: universe.debuggerWorkspaceBinding,
    };

    const evalHelperScript = [
      'function evalSource(name) {',
      '  function b() {',
      '    throw new Error("Exception in eval:" + name);',
      '  }',
      '  function a() {',
      '    b();',
      '  }',
      '  a();',
      '}',
      'function doEvalWithSourceURL() {',
      '  var source = "(" + evalSource + ")(\\"with sourceURL\\")//# sourceURL=evalURL.js";',
      '  setTimeout(() => eval?.(source), 0);',
      '}',
      'function doAnonymousEvalWith() {',
      '  var source = "(" + evalSource + ")(\\"anonymous\\")";',
      '  setTimeout(() => eval?.(source), 0);',
      '}',
    ].join('\n');

    const setupResult = await ctx.executionContext.evaluate(
        {
          expression: evalHelperScript,
          objectGroup: 'eval-setup',
          includeCommandLineAPI: false,
          silent: true,
          returnByValue: false,
          generatePreview: false,
        },
        false,
        false,
    );
    assert.notProperty(setupResult, 'error');
    if ('error' in setupResult) {
      assert.fail(setupResult.error);
    }
    assert.isUndefined(setupResult.exceptionDetails);

    const withSourceUrlMsg = await evaluateAsyncExceptionCommand(ctx, 'doEvalWithSourceURL()');
    assert.strictEqual(withSourceUrlMsg.url, 'evalURL.js');
    assert.strictEqual(withSourceUrlMsg.messageText, 'Uncaught Error: Exception in eval:with sourceURL');
    assert.strictEqual(withSourceUrlMsg.line, 2);
    assert.strictEqual(withSourceUrlMsg.column, 10);
    assert.isOk(withSourceUrlMsg.parameters);
    const withSourceUrlErr = toRemoteObject(ctx.runtimeModel, withSourceUrlMsg.parameters[1]);
    assert.include(withSourceUrlErr.description ?? '', 'at b (evalURL.js:3:11)');
    assert.isOk(withSourceUrlMsg.stackTrace);
    const withSourceUrlStack =
        await ctx.debuggerWorkspaceBinding.createStackTraceFromProtocolRuntime(withSourceUrlMsg.stackTrace, ctx.target);
    assert.deepEqual(
        withSourceUrlStack.syncFragment.frames.slice(0, 4).map(frame => [frame.name, frame.uiSourceCode?.name()]),
        [
          ['b', 'evalURL.js'],
          ['a', 'evalURL.js'],
          ['evalSource', 'evalURL.js'],
          ['eval', 'evalURL.js'],
        ],
    );
    assert.strictEqual(withSourceUrlStack.asyncFragments[0]?.description, 'setTimeout');
    assert.strictEqual(withSourceUrlStack.asyncFragments[0]?.frames[0].name, 'doEvalWithSourceURL');
    const withSourceUrlSymbolized = expectSymbolizedErrorObject(
        await ctx.debuggerWorkspaceBinding.createSymbolizedError(withSourceUrlErr, withSourceUrlMsg.exceptionDetails));
    assert.strictEqual(withSourceUrlSymbolized.message, 'Error: Exception in eval:with sourceURL');
    assert.strictEqual(withSourceUrlSymbolized.stackTrace.syncFragment.frames[0].name, 'b');
    assert.strictEqual(withSourceUrlSymbolized.stackTrace.syncFragment.frames[0].uiSourceCode?.name(), 'evalURL.js');
    assert.strictEqual(withSourceUrlSymbolized.stackTrace.syncFragment.frames[0].line, 2);
    assert.strictEqual(withSourceUrlSymbolized.stackTrace.syncFragment.frames[0].column, 10);

    const anonymousMsg = await evaluateAsyncExceptionCommand(ctx, 'doAnonymousEvalWith()');
    assert.isUndefined(anonymousMsg.url);
    assert.strictEqual(anonymousMsg.messageText, 'Uncaught Error: Exception in eval:anonymous');
    assert.strictEqual(anonymousMsg.line, 2);
    assert.strictEqual(anonymousMsg.column, 10);
    assert.isOk(anonymousMsg.parameters);
    const anonymousErr = toRemoteObject(ctx.runtimeModel, anonymousMsg.parameters[1]);
    assert.include(anonymousErr.description ?? '', 'at b (eval at <anonymous>');
    assert.isOk(anonymousMsg.stackTrace);
    const anonymousStack =
        await ctx.debuggerWorkspaceBinding.createStackTraceFromProtocolRuntime(anonymousMsg.stackTrace, ctx.target);
    assert.deepEqual(
        anonymousStack.syncFragment.frames.slice(0, 4).map(frame => frame.name),
        ['b', 'a', 'evalSource', 'eval'],
    );
    const anonymousUISourceCode = anonymousStack.syncFragment.frames[0].uiSourceCode;
    assert.isOk(anonymousUISourceCode);
    assert.match(anonymousUISourceCode?.url() ?? '', /^debugger:\/\/\/VM\d+$/);
    for (const frame of anonymousStack.syncFragment.frames.slice(0, 4)) {
      assert.isEmpty(frame.url ?? '');
      assert.strictEqual(frame.uiSourceCode, anonymousUISourceCode);
    }
    assert.strictEqual(anonymousStack.asyncFragments[0]?.description, 'setTimeout');
    assert.strictEqual(anonymousStack.asyncFragments[0]?.frames[0].name, 'doAnonymousEvalWith');
    const anonymousSymbolized = expectSymbolizedErrorObject(
        await ctx.debuggerWorkspaceBinding.createSymbolizedError(anonymousErr, anonymousMsg.exceptionDetails));
    assert.strictEqual(anonymousSymbolized.message, 'Error: Exception in eval:anonymous');
    const anonymousSymbolizedFrame = anonymousSymbolized.stackTrace.syncFragment.frames[0];
    assert.strictEqual(anonymousSymbolizedFrame.name, 'b');
    assert.strictEqual(anonymousSymbolizedFrame.line, 2);
    assert.strictEqual(anonymousSymbolizedFrame.column, 10);
    assert.isTrue(anonymousSymbolizedFrame.isEval);
    assert.isOk(anonymousSymbolizedFrame.evalOrigin);

    assert.strictEqual(ctx.consoleModel.errors(), 2);
  });
});

const XHR_LOGGING_SCRIPT = [
  'function makeXHR(method, url) {',
  '  const xhr = new XMLHttpRequest();',
  '  xhr.open(method, url, false);',
  '  try {',
  '    xhr.send(null);',
  '  } catch {',
  '  }',
  '}',
  'function makeSimpleXHRWithPayload(method, url) {',
  '  makeXHR(method, url);',
  '}',
  'function makeSimpleXHR(method, url) {',
  '  makeSimpleXHRWithPayload(method, url);',
  '}',
  'function requestHelper(method, url) {',
  '  console.log(\'sending a %s request to %s\', method, url);',
  '  makeSimpleXHR(method, url);',
  '}',
  '//# sourceURL=xhr-logging.js',
].join('\n');

interface XhrLoggingContext {
  target: SDK.Target.Target;
  consoleModel: SDK.ConsoleModel.ConsoleModel;
  networkManager: SDK.NetworkManager.NetworkManager;
  runtimeModel: SDK.RuntimeModel.RuntimeModel;
  executionContext: SDK.RuntimeModel.ExecutionContext;
  monitoringXHREnabled: Common.Settings.Setting<boolean>;
}

async function setupXhrLoggingContext(
    targetManager: SDK.TargetManager.TargetManager,
    settings: Common.Settings.Settings,
    ): Promise<XhrLoggingContext> {
  const target = targetManager.primaryPageTarget();
  assert.exists(target);
  const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
  assert.exists(consoleModel);
  const networkManager = target.model(SDK.NetworkManager.NetworkManager);
  assert.exists(networkManager);
  const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
  assert.exists(runtimeModel);
  const executionContext = runtimeModel.defaultExecutionContext();
  assert.exists(executionContext);

  const setupResult = await executionContext.evaluate(
      {
        expression: XHR_LOGGING_SCRIPT,
        objectGroup: 'setup',
        includeCommandLineAPI: false,
        silent: true,
        returnByValue: false,
        generatePreview: false,
      },
      /* userGesture */ false,
      /* awaitPromise */ false,
  );
  assert.notProperty(setupResult, 'error');
  if ('error' in setupResult) {
    assert.fail(setupResult.error);
  }
  assert.isUndefined(setupResult.exceptionDetails);

  const monitoringXHREnabled = settings.resolve(SDK.SDKSettings.monitoringXHREnabledSettingDescriptor);
  return {
    target,
    consoleModel,
    networkManager,
    runtimeModel,
    executionContext,
    monitoringXHREnabled,
  };
}

async function runSyncXhrAndCollectMessages(
    ctx: XhrLoggingContext,
    targetManager: SDK.TargetManager.TargetManager,
    method: 'GET'|'POST',
    url: string,
    expectedCount: number,
    expectedErrors: number,
    ): Promise<SDK.ConsoleModel.ConsoleMessage[]> {
  const messages: SDK.ConsoleModel.ConsoleMessage[] = [];
  const messagesDone = Promise.withResolvers<void>();
  const requestFinished = Promise.withResolvers<void>();

  const onMessageAdded = (event: Common.EventTarget.EventTargetEvent<SDK.ConsoleModel.ConsoleMessage>): void => {
    messages.push(event.data);
    if (messages.length >= expectedCount) {
      messagesDone.resolve();
    }
  };
  const onRequestFinished = (event: Common.EventTarget.EventTargetEvent<SDK.NetworkRequest.NetworkRequest>): void => {
    if (event.data.url() === url) {
      requestFinished.resolve();
    }
  };

  ctx.consoleModel.addEventListener(SDK.ConsoleModel.Events.MessageAdded, onMessageAdded);
  ctx.networkManager.addEventListener(SDK.NetworkManager.Events.RequestFinished, onRequestFinished);
  try {
    const evalResult = await ctx.executionContext.evaluate(
        {
          expression: `requestHelper(${JSON.stringify(method)}, ${JSON.stringify(url)})`,
          objectGroup: 'xhr-test',
          includeCommandLineAPI: false,
          silent: true,
          returnByValue: false,
          generatePreview: false,
        },
        /* userGesture */ false,
        /* awaitPromise */ false,
    );
    assert.notProperty(evalResult, 'error');
    if ('error' in evalResult) {
      assert.fail(evalResult.error);
    }
    assert.isUndefined(evalResult.exceptionDetails);

    await Promise.all([messagesDone.promise, requestFinished.promise]);
    // Flush any queued Runtime/Log CDP events already emitted by Blink before asserting total count.
    await ctx.target.runtimeAgent().invoke_evaluate({expression: 'undefined'});
  } finally {
    ctx.consoleModel.removeEventListener(SDK.ConsoleModel.Events.MessageAdded, onMessageAdded);
    ctx.networkManager.removeEventListener(SDK.NetworkManager.Events.RequestFinished, onRequestFinished);
  }

  assert.lengthOf(messages, expectedCount);
  assert.lengthOf(ctx.consoleModel.messages(), expectedCount);
  assert.strictEqual(ctx.consoleModel.errors(), expectedErrors);
  const sorted = [...messages].sort((a, b) => a.messageText.localeCompare(b.messageText));
  SDK.ConsoleModel.ConsoleModel.requestClearMessages(targetManager);
  assert.isEmpty(ctx.consoleModel.messages());
  assert.strictEqual(ctx.consoleModel.errors(), 0);
  return sorted;
}

function assertSendingConsoleMessage(
    ctx: XhrLoggingContext,
    msg: SDK.ConsoleModel.ConsoleMessage,
    method: 'GET'|'POST',
    url: string,
    ): void {
  assert.strictEqual(msg.source, Common.Console.FrontendMessageSource.ConsoleAPI);
  assert.strictEqual(msg.level, Protocol.Log.LogEntryLevel.Info);
  assert.strictEqual(msg.messageText, 'sending a %s request to %s');
  assert.isOk(msg.parameters);
  assert.lengthOf(msg.parameters, 3);
  assert.deepEqual(
      msg.parameters.map(param => toRemoteObject(ctx.runtimeModel, param).value),
      ['sending a %s request to %s', method, url],
  );
  assert.strictEqual(msg.url, 'xhr-logging.js');
  assert.deepEqual(
      msg.stackTrace?.callFrames.slice(0, 1).map(frame => frame.functionName),
      ['requestHelper'],
  );
}

function assertXhrRequestStack(msg: SDK.ConsoleModel.ConsoleMessage): void {
  assert.deepEqual(
      msg.stackTrace?.callFrames.slice(0, 4).map(frame => ({functionName: frame.functionName, url: frame.url})),
      [
        {functionName: 'makeXHR', url: 'xhr-logging.js'},
        {functionName: 'makeSimpleXHRWithPayload', url: 'xhr-logging.js'},
        {functionName: 'makeSimpleXHR', url: 'xhr-logging.js'},
        {functionName: 'requestHelper', url: 'xhr-logging.js'},
      ],
  );
}

function assertXhrStatusMessage(
    msg: SDK.ConsoleModel.ConsoleMessage,
    status: 'finished'|'failed',
    method: 'GET'|'POST',
    url: string,
    ): void {
  assert.strictEqual(msg.source, Protocol.Log.LogEntrySource.Network);
  assert.strictEqual(msg.level, Protocol.Log.LogEntryLevel.Info);
  assert.strictEqual(msg.messageText, `XHR ${status} loading: ${method} "${url}"`);
  assertXhrRequestStack(msg);
}

function assertMissingXhrMessages(
    ctx: XhrLoggingContext,
    messages: SDK.ConsoleModel.ConsoleMessage[],
    missingUrl: string,
    xhrLoggingEnabled: boolean,
    ): void {
  assert.strictEqual(messages[0].source, Protocol.Log.LogEntrySource.Network);
  assert.strictEqual(messages[0].level, Protocol.Log.LogEntryLevel.Error);
  assert.strictEqual(messages[0].category, Protocol.Log.LogEntryCategory.Xhr4xx);
  assert.strictEqual(
      messages[0].messageText,
      'Failed to load resource: the server responded with a status of 404 (Not Found)',
  );
  assert.strictEqual(messages[0].url, 'xhr-logging.js');
  const missingRequestId = messages[0].getAffectedResources()?.requestId;
  assert.isOk(missingRequestId);
  assert.strictEqual(ctx.networkManager.dispatcher.requestForId(missingRequestId)?.url(), missingUrl);
  assertXhrRequestStack(messages[0]);
  assertSendingConsoleMessage(ctx, messages[1], 'GET', missingUrl);
  if (xhrLoggingEnabled) {
    assertXhrStatusMessage(messages[2], 'failed', 'GET', missingUrl);
  }
}

function assertCorsXhrMessages(
    ctx: XhrLoggingContext,
    messages: SDK.ConsoleModel.ConsoleMessage[],
    corsUrl: string,
    origin: string,
    xhrLoggingEnabled: boolean,
    ): void {
  assert.strictEqual(messages[0].source, Protocol.Log.LogEntrySource.Javascript);
  assert.strictEqual(messages[0].level, Protocol.Log.LogEntryLevel.Error);
  assert.strictEqual(
      messages[0].messageText,
      `Access to XMLHttpRequest at '${corsUrl}' from origin '${origin}' has been blocked by CORS policy: ` +
          'No \'Access-Control-Allow-Origin\' header is present on the requested resource.',
  );
  assertXhrRequestStack(messages[0]);
  assert.strictEqual(messages[1].source, Protocol.Log.LogEntrySource.Network);
  assert.strictEqual(messages[1].level, Protocol.Log.LogEntryLevel.Error);
  assert.strictEqual(messages[1].messageText, 'Failed to load resource: net::ERR_FAILED');
  assert.strictEqual(messages[1].url, 'xhr-logging.js');
  const corsRequestId = messages[1].getAffectedResources()?.requestId;
  assert.isOk(corsRequestId);
  assert.strictEqual(ctx.networkManager.dispatcher.requestForId(corsRequestId)?.url(), corsUrl);
  assertXhrRequestStack(messages[1]);
  assertSendingConsoleMessage(ctx, messages[2], 'GET', corsUrl);
  if (xhrLoggingEnabled) {
    assertXhrStatusMessage(messages[3], 'failed', 'GET', corsUrl);
  }
}

describe('ConsoleModel XHR logging API Test', () => {
  it('logs XHR completion and failure when monitoring-xhr-enabled is enabled', async ({inspectedPage, universe}) => {
    const ctx = await setupXhrLoggingContext(universe.targetManager, universe.settings);
    assert.isFalse(ctx.monitoringXHREnabled.get());
    ctx.monitoringXHREnabled.set(true);

    const existsUrl = `${inspectedPage.getResourcesPath()}/console/xhr-exists.html`;
    const missingUrl = `${inspectedPage.getResourcesPath()}/console/xhr-does-not-exist.html`;
    const postUrl = `${inspectedPage.getResourcesPath()}/console/post-target.rawresponse`;
    const corsUrl = `${inspectedPage.getOopifResourcesPath()}/console/xhr-exists.html`;

    const existsMessages = await runSyncXhrAndCollectMessages(ctx, universe.targetManager, 'GET', existsUrl, 2, 0);
    assertSendingConsoleMessage(ctx, existsMessages[0], 'GET', existsUrl);
    assertXhrStatusMessage(existsMessages[1], 'finished', 'GET', existsUrl);

    // XHR 4xx errors are still emitted as messages but excluded from errors() by default.
    const missingMessages = await runSyncXhrAndCollectMessages(ctx, universe.targetManager, 'GET', missingUrl, 3, 0);
    assertMissingXhrMessages(ctx, missingMessages, missingUrl, true);

    const postMessages = await runSyncXhrAndCollectMessages(ctx, universe.targetManager, 'POST', postUrl, 2, 0);
    assertSendingConsoleMessage(ctx, postMessages[0], 'POST', postUrl);
    assertXhrStatusMessage(postMessages[1], 'finished', 'POST', postUrl);

    const corsMessages = await runSyncXhrAndCollectMessages(ctx, universe.targetManager, 'GET', corsUrl, 4, 2);
    assertCorsXhrMessages(ctx, corsMessages, corsUrl, inspectedPage.domain(), true);
  });

  it('does not log XHR completion or failure when monitoring-xhr-enabled is disabled',
     async ({inspectedPage, universe}) => {
       const ctx = await setupXhrLoggingContext(universe.targetManager, universe.settings);
       assert.isFalse(ctx.monitoringXHREnabled.get());
       ctx.monitoringXHREnabled.set(true);
       ctx.monitoringXHREnabled.set(false);

       const existsUrl = `${inspectedPage.getResourcesPath()}/console/xhr-exists.html`;
       const missingUrl = `${inspectedPage.getResourcesPath()}/console/xhr-does-not-exist.html`;
       const postUrl = `${inspectedPage.getResourcesPath()}/console/post-target.rawresponse`;
       const corsUrl = `${inspectedPage.getOopifResourcesPath()}/console/xhr-exists.html`;

       const existsMessages = await runSyncXhrAndCollectMessages(ctx, universe.targetManager, 'GET', existsUrl, 1, 0);
       assertSendingConsoleMessage(ctx, existsMessages[0], 'GET', existsUrl);

       // XHR 4xx errors are still emitted as messages but excluded from errors() by default.
       const missingMessages = await runSyncXhrAndCollectMessages(ctx, universe.targetManager, 'GET', missingUrl, 2, 0);
       assertMissingXhrMessages(ctx, missingMessages, missingUrl, false);

       const postMessages = await runSyncXhrAndCollectMessages(ctx, universe.targetManager, 'POST', postUrl, 1, 0);
       assertSendingConsoleMessage(ctx, postMessages[0], 'POST', postUrl);

       const corsMessages = await runSyncXhrAndCollectMessages(ctx, universe.targetManager, 'GET', corsUrl, 3, 2);
       assertCorsXhrMessages(ctx, corsMessages, corsUrl, inspectedPage.domain(), false);
     });
});

describe('ConsoleModel Command Line API Test', () => {
  it('evaluates Command Line API helpers, $0, and queryObjects without leaking globals',
     async ({inspectedPage, universe}) => {
       const primaryTarget = universe.targetManager.primaryPageTarget();
       assert.isNotNull(primaryTarget);
       const consoleModel = primaryTarget.model(SDK.ConsoleModel.ConsoleModel);
       assert.isNotNull(consoleModel);
       const runtimeModel = primaryTarget.model(SDK.RuntimeModel.RuntimeModel);
       assert.isNotNull(runtimeModel);
       const domModel = primaryTarget.model(SDK.DOMModel.DOMModel);
       assert.isNotNull(domModel);

       const executionContext = runtimeModel.defaultExecutionContext();
       assert.isNotNull(executionContext);

       await inspectedPage.evaluate(() => {
         document.body.innerHTML = `<p id='foo'>Tests that command line api works.</p><p id='bar'></p>`;
       });
       const setupResult = await executionContext.evaluate(
           {
             expression: 'function Foo() {}\nfoo = new Foo();',
             objectGroup: 'setup',
             includeCommandLineAPI: false,
             silent: true,
             returnByValue: false,
             generatePreview: false,
           },
           false,
           false,
       );
       assert.notProperty(setupResult, 'error');
       if ('error' in setupResult) {
         assert.fail(setupResult.error);
       }
       try {
         assert.isUndefined(setupResult.exceptionDetails);
       } finally {
         setupResult.object.release();
       }

       const documentNode = await domModel.requestDocument();
       assert.isNotNull(documentNode);
       await documentNode.getSubtree(5, true);
       const fooNodeId = await domModel.querySelector(documentNode.id, '#foo');
       assert.isNotNull(fooNodeId);
       const fooNode = domModel.nodeForId(fooNodeId);
       assert.isNotNull(fooNode);
       await fooNode.setAsInspectedNode();

       const consoleAssertions: Array<{expression: string, expectedType: string, expectedValue?: string}> = [
         {expression: 'String($0)', expectedType: 'string', expectedValue: '[object HTMLParagraphElement]'},
         {expression: '$3', expectedType: 'undefined'},
         {expression: 'String(keys([3,4]))', expectedType: 'string', expectedValue: '0,1'},
         {expression: 'String(values([3,4]))', expectedType: 'string', expectedValue: '3,4'},
         {expression: `String($('#foo'))`, expectedType: 'string', expectedValue: '[object HTMLParagraphElement]'},
         {
           expression: `String($('#foo', document.body))`,
           expectedType: 'string',
           expectedValue: '[object HTMLParagraphElement]',
         },
         {
           expression: `String($('#foo', 'non-node'))`,
           expectedType: 'string',
           expectedValue: '[object HTMLParagraphElement]',
         },
         {expression: `String($('#foo', $('#bar')))`, expectedType: 'string', expectedValue: 'null'},
         {
           expression: `String($$('p'))`,
           expectedType: 'string',
           expectedValue: '[object HTMLParagraphElement],[object HTMLParagraphElement]',
         },
         {
           expression: `String($$('p', document.body))`,
           expectedType: 'string',
           expectedValue: '[object HTMLParagraphElement],[object HTMLParagraphElement]',
         },
         {expression: `String($('foo'))`, expectedType: 'string', expectedValue: 'null'},
         {
           expression: `console.assert(keys(window).indexOf('__commandLineAPI') === -1)`,
           expectedType: 'undefined',
         },
       ];

       for (const {expression, expectedType, expectedValue} of consoleAssertions) {
         const commandMessage = consoleModel.addCommandMessage(executionContext, expression);
         const evaluatedPromise = consoleModel.once(SDK.ConsoleModel.Events.CommandEvaluated);
         await consoleModel.evaluateCommandInConsole(executionContext, commandMessage, expression, true);
         const {result, commandMessage: evaluatedCommandMessage, exceptionDetails} = await evaluatedPromise;
         assert.strictEqual(evaluatedCommandMessage, commandMessage);
         assert.isUndefined(exceptionDetails);
         assert.strictEqual(result.type, expectedType);
         if (expectedValue !== undefined) {
           assert.strictEqual(result.value, expectedValue);
         }
       }

       let onMessageAdded: ((event: Common.EventTarget.EventTargetEvent<SDK.ConsoleModel.ConsoleMessage>) => void)|
           undefined;
       const queryObjectMessagePromise = new Promise<SDK.ConsoleModel.ConsoleMessage>(resolve => {
         onMessageAdded = (event: Common.EventTarget.EventTargetEvent<SDK.ConsoleModel.ConsoleMessage>): void => {
           const msg = event.data;
           if (msg.type === SDK.ConsoleModel.FrontendMessageType.QueryObjectResult) {
             resolve(msg);
           }
         };
         consoleModel.addEventListener(SDK.ConsoleModel.Events.MessageAdded, onMessageAdded);
       });

       const queryExpr = 'queryObjects(Foo)';
       const queryCommand = consoleModel.addCommandMessage(executionContext, queryExpr);
       const queryEvaluatedPromise = consoleModel.once(SDK.ConsoleModel.Events.CommandEvaluated);
       let queryObjectMessage: SDK.ConsoleModel.ConsoleMessage;
       try {
         await consoleModel.evaluateCommandInConsole(executionContext, queryCommand, queryExpr, true);
         const queryEvaluated = await queryEvaluatedPromise;
         assert.strictEqual(queryEvaluated.commandMessage, queryCommand);
         assert.isUndefined(queryEvaluated.exceptionDetails);
         assert.strictEqual(queryEvaluated.result.type, 'undefined');

         queryObjectMessage = await queryObjectMessagePromise;
       } finally {
         if (onMessageAdded) {
           consoleModel.removeEventListener(SDK.ConsoleModel.Events.MessageAdded, onMessageAdded);
         }
       }
       assert.strictEqual(queryObjectMessage.source, Common.Console.FrontendMessageSource.ConsoleAPI);
       assert.strictEqual(queryObjectMessage.level, Protocol.Log.LogEntryLevel.Info);
       assert.strictEqual(queryObjectMessage.type, SDK.ConsoleModel.FrontendMessageType.QueryObjectResult);
       assert.include(consoleModel.messages(), queryObjectMessage);
       assert.isOk(queryObjectMessage.parameters);
       assert.lengthOf(queryObjectMessage.parameters, 1);
       const queryResultArray = toRemoteObject(runtimeModel, queryObjectMessage.parameters[0]);
       try {
         assert.strictEqual(queryResultArray.type, 'object');
         assert.strictEqual(queryResultArray.subtype, 'array');
         assert.strictEqual(queryResultArray.className, 'Array');
         assert.strictEqual(queryResultArray.description, 'Array(1)');
         const queriedConstructors = await queryResultArray.callFunctionJSON(
             function(this: object[]) {
               return this.map(instance => instance.constructor.name);
             },
             undefined,
         );
         assert.deepEqual(queriedConstructors, ['Foo']);
       } finally {
         queryResultArray.release();
       }

       assert.strictEqual(consoleModel.errors(), 0);

       const leakedBindingsResult = await executionContext.evaluate(
           {
             expression: `['__commandLineAPI', '__scopeChainForEval'].filter(name => name in window)`,
             objectGroup: 'console',
             includeCommandLineAPI: false,
             silent: false,
             returnByValue: true,
             generatePreview: false,
           },
           false,
           false,
       );
       assert.notProperty(leakedBindingsResult, 'error');
       if ('error' in leakedBindingsResult) {
         assert.fail(leakedBindingsResult.error);
       }
       assert.isUndefined(leakedBindingsResult.exceptionDetails);
       assert.deepEqual(leakedBindingsResult.object.value, []);
     });
});

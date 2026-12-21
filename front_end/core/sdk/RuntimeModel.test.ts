// Copyright 2022 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Protocol from '../../generated/protocol.js';
import {MockCDPConnection} from '../../testing/MockCDPConnection.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {TestUniverse} from '../../testing/TestUniverse.js';
import * as Platform from '../platform/platform.js';

import * as SDK from './sdk.js';

const {urlString} = Platform.DevToolsPath;

describe('ExecutionContext', () => {
  setupRuntimeHooks();

  let universe: TestUniverse;

  beforeEach(() => {
    universe = new TestUniverse();
  });

  afterEach(() => {
    universe.dispose();
  });

  function createExecutionContext(target: SDK.Target.Target, name?: string, isDefault?: boolean) {
    const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
    assert.exists(runtimeModel);
    return new SDK.RuntimeModel.ExecutionContext(
        runtimeModel, 42 as Protocol.Runtime.ExecutionContextId, 'uniqueId', name ?? 'name',
        urlString`http://www.example.com`, Boolean(isDefault));
  }

  it('can be compared based on target type', () => {
    const tabTarget = universe.createTarget({type: SDK.Target.Type.TAB});
    const mainFrameTargetUnderTab = universe.createTarget({type: SDK.Target.Type.FRAME, parentTarget: tabTarget});
    assert.strictEqual(SDK.RuntimeModel.ExecutionContext.comparator(
                           createExecutionContext(mainFrameTargetUnderTab),
                           createExecutionContext(universe.createTarget(
                               {type: SDK.Target.Type.FRAME, parentTarget: mainFrameTargetUnderTab}))),
                       -1);

    assert.strictEqual(SDK.RuntimeModel.ExecutionContext.comparator(
                           createExecutionContext(universe.createTarget(
                               {type: SDK.Target.Type.FRAME, parentTarget: mainFrameTargetUnderTab})),
                           createExecutionContext(universe.createTarget(
                               {type: SDK.Target.Type.ServiceWorker, parentTarget: mainFrameTargetUnderTab}))),
                       -1);

    assert.strictEqual(SDK.RuntimeModel.ExecutionContext.comparator(
                           createExecutionContext(universe.createTarget(
                               {type: SDK.Target.Type.ServiceWorker, parentTarget: mainFrameTargetUnderTab})),
                           createExecutionContext(universe.createTarget(
                               {type: SDK.Target.Type.SHARED_WORKER, parentTarget: mainFrameTargetUnderTab}))),
                       -1);

    assert.strictEqual(SDK.RuntimeModel.ExecutionContext.comparator(
                           createExecutionContext(universe.createTarget(
                               {type: SDK.Target.Type.ServiceWorker, parentTarget: mainFrameTargetUnderTab})),
                           createExecutionContext(universe.createTarget(
                               {type: SDK.Target.Type.Worker, parentTarget: mainFrameTargetUnderTab}))),
                       -1);
  });

  it('can be compared based on target depth', () => {
    const tabTarget = universe.createTarget({type: SDK.Target.Type.TAB});
    const mainFrameTarget = universe.createTarget({type: SDK.Target.Type.FRAME, parentTarget: tabTarget});
    const subframeTarget = universe.createTarget({type: SDK.Target.Type.FRAME, parentTarget: mainFrameTarget});
    assert.strictEqual(
        SDK.RuntimeModel.ExecutionContext.comparator(
            createExecutionContext(mainFrameTarget), createExecutionContext(subframeTarget)),
        -1);
  });

  it('can be compared based on defaultness', () => {
    const target = universe.createTarget({type: SDK.Target.Type.FRAME});
    const defaultExecutionContext = createExecutionContext(target, 'name', /* isDefault=*/ true);
    const notDefaultExecutionContext = createExecutionContext(target, 'name', /* isDefault=*/ false);
    assert.strictEqual(
        SDK.RuntimeModel.ExecutionContext.comparator(defaultExecutionContext, notDefaultExecutionContext), -1);
  });

  it('can be compared based on name', () => {
    const target = universe.createTarget({type: SDK.Target.Type.FRAME});
    const executionContextA = createExecutionContext(target, /* name=*/ 'a');
    const executionContextB = createExecutionContext(target, /* name=*/ 'b');
    assert.strictEqual(SDK.RuntimeModel.ExecutionContext.comparator(executionContextA, executionContextB), -1);
  });

  describe('evaluateWithSelectedFrameFallback', () => {
    it('routes evaluation to DebuggerModel.evaluateOnSelectedCallFrame when paused on a call frame', async () => {
      const connection = new MockCDPConnection();
      connection.setSuccessHandler('Debugger.enable',
                                   () => ({debuggerId: 'debugger-id' as Protocol.Runtime.UniqueDebuggerId}));
      let capturedRequest: Protocol.Debugger.EvaluateOnCallFrameRequest|undefined;
      connection.setSuccessHandler('Debugger.evaluateOnCallFrame', request => {
        capturedRequest = request;
        return {
          result: {type: Protocol.Runtime.RemoteObjectType.Number, value: 2012},
        };
      });
      const runtimeEvaluate = sinon.stub().returns({
        result: {type: Protocol.Runtime.RemoteObjectType.Number, value: 0},
      });
      connection.setSuccessHandler('Runtime.evaluate', runtimeEvaluate);

      const target = universe.createTarget({connection});
      const debuggerModel = target.model(SDK.DebuggerModel.DebuggerModel);
      assert.exists(debuggerModel);
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(runtimeModel);

      if (!debuggerModel.isReadyToPause()) {
        await debuggerModel.once(SDK.DebuggerModel.Events.DebuggerIsReadyToPause);
      }

      const scriptId = '1' as Protocol.Runtime.ScriptId;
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
      connection.dispatchEvent(
          'Debugger.scriptParsed',
          {
            scriptId,
            url: 'http://example.com/test.js',
            startLine: 0,
            startColumn: 0,
            endLine: 3,
            endColumn: 0,
            executionContextId: 1 as Protocol.Runtime.ExecutionContextId,
            hash: '',
            buildId: '',
            hasSourceURL: false,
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
              location: {scriptId, lineNumber: 1, columnNumber: 2},
              url: 'http://example.com/test.js',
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
      assert.strictEqual(debuggerModel.selectedCallFrame()?.id, 'frame-0');

      const result = await executionContext.evaluateWithSelectedFrameFallback(
          {
            expression: 'foo',
            objectGroup: 'console',
            includeCommandLineAPI: true,
            silent: false,
            returnByValue: false,
            generatePreview: true,
            throwOnSideEffect: true,
            timeout: 500,
            scopeNumber: 1,
            allowUnsafeEvalBlockedByCSP: false,
          },
          true,
          true,
      );

      sinon.assert.notCalled(runtimeEvaluate);
      assert.deepEqual(capturedRequest, {
        callFrameId: 'frame-0' as Protocol.Debugger.CallFrameId,
        expression: 'foo',
        objectGroup: 'console',
        includeCommandLineAPI: true,
        silent: false,
        returnByValue: false,
        generatePreview: true,
        throwOnSideEffect: true,
        timeout: 500,
        scopeNumber: 1,
      });
      if ('error' in result) {
        assert.fail(`Unexpected evaluation error: ${result.error}`);
      }
      assert.strictEqual(result.object.value, 2012);
      assert.isUndefined(result.exceptionDetails);
    });

    it('falls back to Runtime.evaluate and forwards options when no call frame is selected', async () => {
      const connection = new MockCDPConnection();
      let capturedRequest: Protocol.Runtime.EvaluateRequest|undefined;
      connection.setSuccessHandler('Runtime.evaluate', request => {
        capturedRequest = request;
        return {
          result: {type: Protocol.Runtime.RemoteObjectType.Number, value: 42},
        };
      });
      const debuggerEvaluate = sinon.stub().returns({
        result: {type: Protocol.Runtime.RemoteObjectType.Number, value: 0},
      });
      connection.setSuccessHandler('Debugger.evaluateOnCallFrame', debuggerEvaluate);

      const target = universe.createTarget({connection});
      const debuggerModel = target.model(SDK.DebuggerModel.DebuggerModel);
      assert.exists(debuggerModel);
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
      assert.isNull(debuggerModel.selectedCallFrame());

      const result = await executionContext.evaluateWithSelectedFrameFallback(
          {
            expression: '1+2',
            objectGroup: 'console',
            includeCommandLineAPI: false,
            silent: true,
            returnByValue: true,
            generatePreview: false,
            throwOnSideEffect: true,
            timeout: 1000,
            disableBreaks: true,
            replMode: true,
            allowUnsafeEvalBlockedByCSP: false,
          },
          true,
          true,
      );

      sinon.assert.notCalled(debuggerEvaluate);
      assert.deepEqual(capturedRequest, {
        expression: '1+2',
        objectGroup: 'console',
        includeCommandLineAPI: false,
        silent: true,
        returnByValue: true,
        generatePreview: false,
        userGesture: true,
        awaitPromise: true,
        throwOnSideEffect: true,
        timeout: 1000,
        disableBreaks: true,
        replMode: true,
        allowUnsafeEvalBlockedByCSP: false,
        uniqueContextId: 'ctx-1',
      });
      if ('error' in result) {
        assert.fail(`Unexpected evaluation error: ${result.error}`);
      }
      assert.strictEqual(result.object.value, 42);
      assert.isUndefined(result.exceptionDetails);
    });
  });

  describe('evaluate', () => {
    it('forwards throwOnSideEffect false and returns evaluated object result', async () => {
      const connection = new MockCDPConnection();
      let capturedRequest: Protocol.Runtime.EvaluateRequest|undefined;
      connection.setSuccessHandler('Runtime.evaluate', request => {
        capturedRequest = request;
        return {
          result: {
            type: Protocol.Runtime.RemoteObjectType.Object,
            className: 'Promise',
            description: 'Promise',
          },
        };
      });
      const executionContext = createExecutionContext(universe.createTarget({connection}));

      const result = await executionContext.evaluate(
          {
            expression: '(async function(){ await 1; })()',
            throwOnSideEffect: false,
          },
          false,
          false,
      );

      assert.deepEqual(capturedRequest, {
        expression: '(async function(){ await 1; })()',
        objectGroup: undefined,
        includeCommandLineAPI: undefined,
        silent: undefined,
        returnByValue: undefined,
        generatePreview: undefined,
        userGesture: false,
        awaitPromise: false,
        throwOnSideEffect: false,
        timeout: undefined,
        disableBreaks: undefined,
        replMode: undefined,
        allowUnsafeEvalBlockedByCSP: undefined,
        uniqueContextId: 'uniqueId',
      });
      if ('error' in result) {
        assert.fail(`Unexpected evaluation error: ${result.error}`);
      }
      assert.strictEqual(result.object.description, 'Promise');
      assert.isUndefined(result.exceptionDetails);
      assert.isFalse(SDK.RuntimeModel.RuntimeModel.isSideEffectFailure(result));
    });

    it('returns side-effect exceptionDetails when throwOnSideEffect is true', async () => {
      const connection = new MockCDPConnection();
      let capturedRequest: Protocol.Runtime.EvaluateRequest|undefined;
      connection.setSuccessHandler('Runtime.evaluate', request => {
        capturedRequest = request;
        return {
          result: {type: Protocol.Runtime.RemoteObjectType.Undefined},
          exceptionDetails: {
            exceptionId: 1,
            text: 'Uncaught',
            lineNumber: 0,
            columnNumber: 0,
            exception: {
              type: Protocol.Runtime.RemoteObjectType.Object,
              subtype: Protocol.Runtime.RemoteObjectSubtype.Error,
              className: 'EvalError',
              description: 'EvalError: Possible side-effect in debug-evaluate\n    at <anonymous>:1:2',
            },
          },
        };
      });
      const executionContext = createExecutionContext(universe.createTarget({connection}));

      const result = await executionContext.evaluate(
          {
            expression: '(async function(){ await 1; })()',
            throwOnSideEffect: true,
          },
          false,
          false,
      );

      assert.deepEqual(capturedRequest, {
        expression: '(async function(){ await 1; })()',
        objectGroup: undefined,
        includeCommandLineAPI: undefined,
        silent: undefined,
        returnByValue: undefined,
        generatePreview: undefined,
        userGesture: false,
        awaitPromise: false,
        throwOnSideEffect: true,
        timeout: undefined,
        disableBreaks: undefined,
        replMode: undefined,
        allowUnsafeEvalBlockedByCSP: undefined,
        uniqueContextId: 'uniqueId',
      });
      if ('error' in result) {
        assert.fail(`Unexpected evaluation error: ${result.error}`);
      }
      assert.strictEqual(result.object.type, Protocol.Runtime.RemoteObjectType.Undefined);
      assert.strictEqual(
          result.exceptionDetails?.exception?.description,
          'EvalError: Possible side-effect in debug-evaluate\n    at <anonymous>:1:2',
      );
      assert.isTrue(SDK.RuntimeModel.RuntimeModel.isSideEffectFailure(result));
    });
  });
});

describe('RuntimeModel', () => {
  it('identifies side-effect EvalError failures via isSideEffectFailure', () => {
    const object = new SDK.RemoteObject.LocalJSONObject(undefined);
    assert.isTrue(SDK.RuntimeModel.RuntimeModel.isSideEffectFailure({
      object,
      exceptionDetails: {
        exceptionId: 1,
        text: 'Uncaught',
        lineNumber: 0,
        columnNumber: 0,
        exception: {
          type: Protocol.Runtime.RemoteObjectType.Object,
          description: 'EvalError: Possible side-effect in debug-evaluate\n    at <anonymous>:1:1',
        },
      },
    }));
    assert.isFalse(SDK.RuntimeModel.RuntimeModel.isSideEffectFailure({
      object,
      exceptionDetails: {
        exceptionId: 1,
        text: 'Uncaught',
        lineNumber: 0,
        columnNumber: 0,
        exception: {
          type: Protocol.Runtime.RemoteObjectType.Object,
          description: 'EvalError: Invalid expression',
        },
      },
    }));
    assert.isFalse(SDK.RuntimeModel.RuntimeModel.isSideEffectFailure({
      object,
      exceptionDetails: {
        exceptionId: 1,
        text: 'Uncaught',
        lineNumber: 0,
        columnNumber: 0,
        exception: {
          type: Protocol.Runtime.RemoteObjectType.Object,
          description: 'ReferenceError: x is not defined',
        },
      },
    }));
    assert.isFalse(SDK.RuntimeModel.RuntimeModel.isSideEffectFailure({
      object,
      exceptionDetails: {
        exceptionId: 1,
        text: 'Uncaught',
        lineNumber: 0,
        columnNumber: 0,
      },
    }));
    assert.isFalse(SDK.RuntimeModel.RuntimeModel.isSideEffectFailure({object}));
    assert.isFalse(SDK.RuntimeModel.RuntimeModel.isSideEffectFailure({error: 'Failed'}));
  });
  it('removes customFormatters setting listener when disposed via Symbol.dispose', () => {
    const universe = new TestUniverse();
    const target = universe.createTarget();
    const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
    assert.exists(runtimeModel);

    const setFormatterSpy = sinon.stub(target.runtimeAgent(), 'invoke_setCustomObjectFormatterEnabled');
    const setting = universe.settings.resolve(SDK.SDKSettings.customFormattersSettingDescriptor);
    setting.set(true);
    sinon.assert.calledOnce(setFormatterSpy);

    setFormatterSpy.resetHistory();
    runtimeModel[Symbol.dispose]();

    setting.set(false);
    sinon.assert.notCalled(setFormatterSpy);
  });
});

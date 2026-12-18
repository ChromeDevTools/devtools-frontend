// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';
import * as sinon from 'sinon';

import * as Platform from '../../../core/platform/platform.js';
import * as Tracing from '../../../services/tracing/tracing.js';
import {
  assertIsError,
  assertIsResult,
  makeFakeParsedTrace,
  stubPerformanceTraceFormatter,
} from '../../../testing/AiAssistanceHelpers.js';
import {setupLocaleHooks} from '../../../testing/LocaleHelpers.js';
import {MockDebuggerBackend} from '../../../testing/MockScopeChain.js';
import {setupRuntimeHooks} from '../../../testing/RuntimeHelpers.js';
import {setupSettingsHooks} from '../../../testing/SettingsHelpers.js';
import {encodeSourceMap} from '../../../testing/SourceMapEncoder.js';
import {TestUniverse} from '../../../testing/TestUniverse.js';
import * as Formatter from '../../formatter/formatter.js';
import type * as SourceMapScopes from '../../source_map_scopes/source_map_scopes.js';
import * as AiAssistance from '../ai_assistance.js';

const GetTraceFunctionCodeTool = AiAssistance.GetTraceFunctionCode.GetTraceFunctionCodeTool;

const {urlString} = Platform.DevToolsPath;

describe('GetTraceFunctionCodeTool', () => {
  setupLocaleHooks();
  setupSettingsHooks();
  setupRuntimeHooks();

  let universe: TestUniverse;

  beforeEach(() => {
    universe = new TestUniverse();
  });

  it('returns display info', () => {
    const tool = new GetTraceFunctionCodeTool();
    const displayInfo = tool.displayInfoFromArgs({scriptUrl: 'https://example.com/app.js', line: 10, column: 5});
    assert.strictEqual(displayInfo.title, 'Looking up function code');
    assert.deepEqual(
        displayInfo.action,
        {kind: 'call', code: 'getTraceFunctionCode(\'https://example.com/app.js\', 10, 5)'},
    );
  });

  it('returns error when PerformanceTraceContext is not available', async () => {
    const context: AiAssistance.Tool.BaseToolCapability&AiAssistance.Tool.PerformanceTraceCapability = {
      getPerformanceTraceContext: () => null,
    };

    const tool = new GetTraceFunctionCodeTool();
    const result = await tool.handler({scriptUrl: 'https://example.com/app.js', line: 10, column: 5}, context);

    assertIsError(result);
    assert.strictEqual(result.error, 'Performance trace context is not available.');
  });

  it('returns error when trace is imported', async () => {
    const parsedTrace = makeFakeParsedTrace();
    const tracker = new Tracing.FreshRecording.Tracker();

    const traceContext = AiAssistance.PerformanceTraceContext.PerformanceTraceContext.fromParsedTrace(
        parsedTrace,
        universe.targetManager,
        tracker,
        universe.debuggerWorkspaceBinding,
    );

    const capabilities: AiAssistance.Tool.BaseToolCapability&AiAssistance.Tool.PerformanceTraceCapability = {
      getPerformanceTraceContext: () => traceContext,
    };

    const tool = new GetTraceFunctionCodeTool();
    const result = await tool.handler({scriptUrl: 'https://example.com/app.js', line: 10, column: 5}, capabilities);

    assertIsError(result);
    assert.strictEqual(result.error, 'Cannot use this tool on an imported file.');
  });

  it('returns error when script URL is cross-origin', async () => {
    const parsedTrace = makeFakeParsedTrace();
    const tracker = new Tracing.FreshRecording.Tracker();
    tracker.registerFreshRecording(parsedTrace);

    const traceContext = AiAssistance.PerformanceTraceContext.PerformanceTraceContext.fromParsedTrace(
        parsedTrace,
        universe.targetManager,
        tracker,
        universe.debuggerWorkspaceBinding,
    );

    const capabilities: AiAssistance.Tool.BaseToolCapability&AiAssistance.Tool.PerformanceTraceCapability = {
      getPerformanceTraceContext: () => traceContext,
    };

    const tool = new GetTraceFunctionCodeTool();
    const result =
        await tool.handler({scriptUrl: 'https://cross-origin.com/app.js', line: 10, column: 5}, capabilities);

    assertIsError(result);
    assert.strictEqual(result.error, 'Resource not found');
  });

  it('returns error when script URL is a file:// URL', async () => {
    const parsedTrace = makeFakeParsedTrace();
    const tracker = new Tracing.FreshRecording.Tracker();
    tracker.registerFreshRecording(parsedTrace);

    const traceContext = AiAssistance.PerformanceTraceContext.PerformanceTraceContext.fromParsedTrace(
        parsedTrace,
        universe.targetManager,
        tracker,
        universe.debuggerWorkspaceBinding,
    );

    const capabilities: AiAssistance.Tool.BaseToolCapability&AiAssistance.Tool.PerformanceTraceCapability = {
      getPerformanceTraceContext: () => traceContext,
    };

    const tool = new GetTraceFunctionCodeTool();
    const result = await tool.handler({scriptUrl: 'file:///tmp/app.js', line: 10, column: 5}, capabilities);

    assertIsError(result);
    assert.strictEqual(result.error, 'Resource not found');
  });

  it('returns error when scriptUrl is missing', async () => {
    const parsedTrace = makeFakeParsedTrace();
    const tracker = new Tracing.FreshRecording.Tracker();
    tracker.registerFreshRecording(parsedTrace);

    const traceContext = AiAssistance.PerformanceTraceContext.PerformanceTraceContext.fromParsedTrace(
        parsedTrace,
        universe.targetManager,
        tracker,
        universe.debuggerWorkspaceBinding,
    );

    const capabilities: AiAssistance.Tool.BaseToolCapability&AiAssistance.Tool.PerformanceTraceCapability = {
      getPerformanceTraceContext: () => traceContext,
    };

    const tool = new GetTraceFunctionCodeTool();
    const result = await tool.handler({scriptUrl: '', line: 10, column: 5}, capabilities);

    assertIsError(result);
    assert.strictEqual(result.error, 'Missing arg: scriptUrl');
  });

  it('returns error when line is missing', async () => {
    const parsedTrace = makeFakeParsedTrace();
    const tracker = new Tracing.FreshRecording.Tracker();
    tracker.registerFreshRecording(parsedTrace);

    const traceContext = AiAssistance.PerformanceTraceContext.PerformanceTraceContext.fromParsedTrace(
        parsedTrace,
        universe.targetManager,
        tracker,
        universe.debuggerWorkspaceBinding,
    );

    const capabilities: AiAssistance.Tool.BaseToolCapability&AiAssistance.Tool.PerformanceTraceCapability = {
      getPerformanceTraceContext: () => traceContext,
    };

    const tool = new GetTraceFunctionCodeTool();
    const result = await tool.handler(
        {scriptUrl: 'https://example.com/app.js', line: undefined as unknown as number, column: 5}, capabilities);

    assertIsError(result);
    assert.strictEqual(result.error, 'Missing arg: line');
  });

  it('returns error when column is missing', async () => {
    const parsedTrace = makeFakeParsedTrace();
    const tracker = new Tracing.FreshRecording.Tracker();
    tracker.registerFreshRecording(parsedTrace);

    const traceContext = AiAssistance.PerformanceTraceContext.PerformanceTraceContext.fromParsedTrace(
        parsedTrace,
        universe.targetManager,
        tracker,
        universe.debuggerWorkspaceBinding,
    );

    const capabilities: AiAssistance.Tool.BaseToolCapability&AiAssistance.Tool.PerformanceTraceCapability = {
      getPerformanceTraceContext: () => traceContext,
    };

    const tool = new GetTraceFunctionCodeTool();
    const result = await tool.handler(
        {scriptUrl: 'https://example.com/app.js', line: 10, column: undefined as unknown as number}, capabilities);

    assertIsError(result);
    assert.strictEqual(result.error, 'Missing arg: column');
  });

  it('returns error when function code cannot be resolved', async () => {
    const parsedTrace = makeFakeParsedTrace();
    const tracker = new Tracing.FreshRecording.Tracker();
    tracker.registerFreshRecording(parsedTrace);

    const traceContext = AiAssistance.PerformanceTraceContext.PerformanceTraceContext.fromParsedTrace(
        parsedTrace,
        universe.targetManager,
        tracker,
        universe.debuggerWorkspaceBinding,
    );

    stubPerformanceTraceFormatter(traceContext, {
      resolveFunctionCodeAtLocation: sinon.stub().resolves(null),
    });

    const capabilities: AiAssistance.Tool.BaseToolCapability&AiAssistance.Tool.PerformanceTraceCapability = {
      getPerformanceTraceContext: () => traceContext,
    };

    const tool = new GetTraceFunctionCodeTool();
    const result = await tool.handler({scriptUrl: 'https://example.com/app.js', line: 10, column: 5}, capabilities);

    assertIsError(result);
    assert.strictEqual(result.error, 'Could not find code');
  });

  it('returns formatted function code and widget on success', async () => {
    const parsedTrace = makeFakeParsedTrace();
    const tracker = new Tracing.FreshRecording.Tracker();
    tracker.registerFreshRecording(parsedTrace);

    const traceContext = AiAssistance.PerformanceTraceContext.PerformanceTraceContext.fromParsedTrace(
        parsedTrace,
        universe.targetManager,
        tracker,
        universe.debuggerWorkspaceBinding,
    );

    const mockFunctionCode = {
      code: 'function test() { return 42; }',
      functionBounds: {
        uiSourceCode: {url: () => urlString`https://example.com/app.js`},
        range: {toString: () => '10:5'},
      },
    } as unknown as SourceMapScopes.FunctionCodeResolver.FunctionCode;

    stubPerformanceTraceFormatter(traceContext, {
      resolveFunctionCodeAtLocation: sinon.stub().resolves(mockFunctionCode),
      formatFunctionCode: sinon.stub().returns('mock formatted function code with annotations'),
    });

    const capabilities: AiAssistance.Tool.BaseToolCapability&AiAssistance.Tool.PerformanceTraceCapability = {
      getPerformanceTraceContext: () => traceContext,
    };

    const tool = new GetTraceFunctionCodeTool();
    const result = await tool.handler({scriptUrl: 'https://example.com/app.js', line: 10, column: 5}, capabilities);

    assertIsResult(result);
    assert.strictEqual(result.result, 'mock formatted function code with annotations');
    assert.deepEqual(result.widgets, [{
                       name: 'SOURCE_CODE',
                       data: {
                         url: urlString`https://example.com/app.js`,
                         line: 10,
                         column: 5,
                         code: 'function test() { return 42; }',
                       },
                     }]);
  });

  it('resolves source-mapped bundler URLs such as webpack:// on a fresh same-origin trace', async () => {
    const backend = new MockDebuggerBackend();
    try {
      void backend.universe.debuggerWorkspaceBinding;
      const target = backend.createTarget({url: urlString`https://example.com/page.html`});
      await backend.addScript(target, {
        url: 'https://example.com/bundle.js',
        content: 'function f() { return 1; }',
      },
                              {
                                url: 'https://example.com/bundle.js.map',
                                content: {
                                  ...encodeSourceMap(['0:10 => app.ts:0:12@app', '0:26 => app.ts:2:1']),
                                  sources: ['webpack:///src/app.ts'],
                                  sourcesContent: ['function app() {\n  return 1;\n}'],
                                },
                              });

      const parsedTrace = makeFakeParsedTrace();
      const tracker = new Tracing.FreshRecording.Tracker();
      tracker.registerFreshRecording(parsedTrace);

      const traceContext = AiAssistance.PerformanceTraceContext.PerformanceTraceContext.fromParsedTrace(
          parsedTrace,
          backend.universe.targetManager,
          tracker,
          backend.universe.debuggerWorkspaceBinding,
      );

      const tool = new GetTraceFunctionCodeTool();
      const result = await tool.handler(
          {scriptUrl: 'webpack:///src/app.ts', line: 0, column: 12},
          {getPerformanceTraceContext: () => traceContext},
      );

      assertIsResult(result);
      assert.include(result.result, 'return 1;');
    } finally {
      backend.universe.dispose();
      Formatter.FormatterWorkerPool.FormatterWorkerPool.removeInstance();
    }
  });
});

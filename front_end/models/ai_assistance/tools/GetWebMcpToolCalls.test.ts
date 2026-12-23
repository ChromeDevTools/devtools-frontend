// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Platform from '../../../core/platform/platform.js';
import * as SDK from '../../../core/sdk/sdk.js';
import * as Protocol from '../../../generated/protocol.js';
import {
  assertIsError,
  assertIsResult,
} from '../../../testing/AiAssistanceHelpers.js';
import {setupLocaleHooks} from '../../../testing/LocaleHelpers.js';
import {setupRuntimeHooks} from '../../../testing/RuntimeHelpers.js';
import {setupSettingsHooks} from '../../../testing/SettingsHelpers.js';
import {StubParsedErrorStackTrace} from '../../../testing/StackTraceHelpers.js';
import {TestUniverse} from '../../../testing/TestUniverse.js';
import {createContentProviderUISourceCode} from '../../../testing/UISourceCodeHelpers.js';
import * as Bindings from '../../bindings/bindings.js';
import * as WebMCP from '../../web_mcp/web_mcp.js';
import * as AiAssistance from '../ai_assistance.js';

const {urlString} = Platform.DevToolsPath;

function registerFrameTool(
    target: SDK.Target.Target,
    opts: {toolId: string, name?: string, frameId?: string, url?: string, securityOrigin?: string},
    ): void {
  const {toolId, name = toolId, frameId = 'frame-main', url = 'https://example.com/app', securityOrigin} = opts;
  const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
  assert.isNotNull(resourceTreeModel);
  resourceTreeModel.frameNavigated({
    id: frameId as Protocol.Page.FrameId,
    loaderId: 'loader-1' as Protocol.Network.LoaderId,
    url,
    domainAndRegistry: '',
    securityOrigin: securityOrigin ?? new URL(url).origin,
    mimeType: 'text/html',
    secureContextType: Protocol.Page.SecureContextType.Secure,
    crossOriginIsolatedContextType: Protocol.Page.CrossOriginIsolatedContextType.NotIsolated,
    gatedAPIFeatures: [],
  },
                                   undefined);
  const model = target.model(WebMCP.WebMCPModel.WebMCPModel);
  assert.isNotNull(model);
  model.toolsAdded({
    tools: [{
      toolId: toolId as Protocol.WebMCP.ToolId,
      frameId: frameId as Protocol.Page.FrameId,
      name,
      description: 'Tool description',
    }],
  });
}

function createContext(target: SDK.Target.Target|null): AiAssistance.Tool.BaseToolCapability&
    AiAssistance.Tool.TargetCapability&AiAssistance.Tool.OriginLockCapability {
  const originLock: AiAssistance.Tool.OriginLockState = {
    status: 'ESTABLISHED_ORIGIN',
    origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
  };
  return {
    getTarget: () => target,
    getOriginLock: () => originLock,
  };
}

describe('GetWebMcpToolCallsTool', () => {
  setupLocaleHooks();
  setupSettingsHooks();
  setupRuntimeHooks();

  let universe: TestUniverse;
  let primaryTarget: SDK.Target.Target;
  let tool: AiAssistance.GetWebMcpToolCalls.GetWebMcpToolCallsTool;
  let nextInvocationId: number;

  function recordCall(
      target: SDK.Target.Target,
      opts: {
        invocationId?: string,
        toolId?: string,
        frameId?: string,
        input?: string,
        status?: Protocol.WebMCP.InvocationStatus,
        output?: unknown,
        errorText?: string,
        exception?: Protocol.Runtime.RemoteObject,
      } = {},
      ): void {
    const invocationId = opts.invocationId ?? `inv-${nextInvocationId++}`;
    const model = target.model(WebMCP.WebMCPModel.WebMCPModel);
    assert.isNotNull(model);
    model.toolInvoked({
      frameId: (opts.frameId ?? 'frame-main') as Protocol.Page.FrameId,
      invocationId,
      input: opts.input ?? '{}',
      toolId: (opts.toolId ?? 'tool-1') as Protocol.WebMCP.ToolId,
    });
    if (opts.status !== undefined) {
      model.toolResponded({
        invocationId,
        status: opts.status,
        output: opts.output,
        errorText: opts.errorText,
        exception: opts.exception,
      });
    }
  }

  beforeEach(() => {
    universe = new TestUniverse();
    primaryTarget = universe.createTarget({url: 'https://example.com'});
    tool = new AiAssistance.GetWebMcpToolCalls.GetWebMcpToolCallsTool();
    nextInvocationId = 1;
  });

  it('returns Completed, Error, Canceled, and InProgress calls across same-origin targets', async () => {
    registerFrameTool(primaryTarget, {toolId: 'tool-1', name: 'search'});
    recordCall(primaryTarget, {
      input: '{"query":"cats"}',
      status: Protocol.WebMCP.InvocationStatus.Completed,
      output: {count: 2},
    });
    recordCall(primaryTarget, {
      input: '{"query":"bad"}',
      status: Protocol.WebMCP.InvocationStatus.Error,
      errorText: 'Request failed',
    });
    recordCall(primaryTarget, {
      input: '{"query":"abort"}',
      status: Protocol.WebMCP.InvocationStatus.Canceled,
    });

    const childTarget = universe.createTarget({parentTarget: primaryTarget, url: 'https://example.com/widget'});
    registerFrameTool(childTarget, {
      frameId: 'frame-child',
      url: 'https://example.com/widget',
      toolId: 'tool-2',
      name: 'submit',
    });
    recordCall(childTarget, {frameId: 'frame-child', toolId: 'tool-2', input: '{"step":1}'});

    const response = await tool.handler({}, createContext(primaryTarget));

    assertIsResult(response);
    assert.deepEqual(response.result, {
      calls: [
        {
          invocationId: 'inv-4',
          toolId: 'tool-2' as Protocol.WebMCP.ToolId,
          toolName: 'submit',
          status: 'InProgress',
          input: '{"step":1}',
        },
        {
          invocationId: 'inv-3',
          toolId: 'tool-1' as Protocol.WebMCP.ToolId,
          toolName: 'search',
          status: Protocol.WebMCP.InvocationStatus.Canceled,
          input: '{"query":"abort"}',
        },
        {
          invocationId: 'inv-2',
          toolId: 'tool-1' as Protocol.WebMCP.ToolId,
          toolName: 'search',
          status: Protocol.WebMCP.InvocationStatus.Error,
          input: '{"query":"bad"}',
          errorText: 'Request failed',
        },
        {
          invocationId: 'inv-1',
          toolId: 'tool-1' as Protocol.WebMCP.ToolId,
          toolName: 'search',
          status: Protocol.WebMCP.InvocationStatus.Completed,
          input: '{"query":"cats"}',
          output: '{"count":2}',
        },
      ],
      totalMatchingCalls: 4,
    });
  });

  const filterCases: Array<{
    label: string,
    args: AiAssistance.GetWebMcpToolCalls.GetWebMcpToolCallsArgs,
    expectedInputs: string[],
  }> =
      [
        {label: 'toolId', args: {toolId: 'tool-2'}, expectedInputs: ['second']},
        {label: 'status', args: {status: Protocol.WebMCP.InvocationStatus.Error}, expectedInputs: ['second']},
        {label: 'InProgress status', args: {status: 'InProgress'}, expectedInputs: ['third']},
        {label: 'invocationId', args: {invocationId: 'inv-2'}, expectedInputs: ['second']},
      ];

  for (const {label, args, expectedInputs} of filterCases) {
    it(`filters calls by ${label}`, async () => {
      registerFrameTool(primaryTarget, {toolId: 'tool-1'});
      registerFrameTool(primaryTarget, {toolId: 'tool-2'});
      recordCall(primaryTarget, {input: 'first', status: Protocol.WebMCP.InvocationStatus.Completed});
      recordCall(
          primaryTarget,
          {toolId: 'tool-2', input: 'second', status: Protocol.WebMCP.InvocationStatus.Error, errorText: 'Failed'});
      recordCall(primaryTarget, {input: 'third'});

      const response = await tool.handler(args, createContext(primaryTarget));

      assertIsResult(response);
      assert.deepEqual(response.result.calls.map(c => c.input), expectedInputs);
      assert.strictEqual(response.result.totalMatchingCalls, expectedInputs.length);
    });
  }

  it('returns an error for an invalid status filter', async () => {
    const response = await tool.handler(
        {status: 'Unknown' as AiAssistance.GetWebMcpToolCalls.WebMcpToolCallStatus},
        createContext(primaryTarget),
    );

    assertIsError(response, 'Invalid status filter. Expected one of: Completed, Error, Canceled, InProgress.');
  });

  it('formats SymbolizedErrorObject frames with 1-based locations, cause chain, and unknown columns', async () => {
    const {uiSourceCode} = createContentProviderUISourceCode({
      url: urlString`https://example.com/src/tool.ts`,
      mimeType: 'text/typescript',
      universe,
    });
    const stackTrace = StubParsedErrorStackTrace.create([
      {name: 'handleTool', uiSourceCode, url: 'https://example.com/bundle.js', line: 9, column: 4},
      {url: 'https://example.com/bundle.js', line: 1, column: -1},
    ]);
    const cause = new Bindings.SymbolizedError.UnparsableError('Raw cause stack', null);
    const symbolizedError = new Bindings.SymbolizedError.SymbolizedErrorObject('Error: failed', stackTrace, cause);
    sinon.stub(universe.debuggerWorkspaceBinding, 'createSymbolizedError').resolves(symbolizedError);

    registerFrameTool(primaryTarget, {toolId: 'tool-1'});
    recordCall(primaryTarget, {
      status: Protocol.WebMCP.InvocationStatus.Error,
      exception: {
        type: Protocol.Runtime.RemoteObjectType.Object,
        subtype: Protocol.Runtime.RemoteObjectSubtype.Error,
        description: 'Error: failed',
      },
    });

    const response = await tool.handler({}, createContext(primaryTarget));

    assertIsResult(response);
    assert.lengthOf(response.result.calls, 1);
    assert.strictEqual(
        response.result.calls[0].symbolizedError,
        'Error: failed\n    at handleTool (https://example.com/src/tool.ts:10:5)\n    at https://example.com/bundle.js:2\nCaused by: Raw cause stack',
    );
  });

  it('preserves errorText and omits symbolizedError when error symbolization rejects', async () => {
    const rejectedError = Promise.reject(new Error('Symbolization failed'));
    rejectedError.catch(() => {});
    sinon.stub(universe.debuggerWorkspaceBinding, 'createSymbolizedError').returns(rejectedError);

    registerFrameTool(primaryTarget, {toolId: 'tool-1'});
    recordCall(primaryTarget, {
      status: Protocol.WebMCP.InvocationStatus.Error,
      errorText: 'Tool threw',
      exception: {
        type: Protocol.Runtime.RemoteObjectType.Object,
        subtype: Protocol.Runtime.RemoteObjectSubtype.Error,
        description: 'Error: boom',
      },
    });

    const response = await tool.handler({}, createContext(primaryTarget));

    assertIsResult(response);
    assert.lengthOf(response.result.calls, 1);
    assert.strictEqual(response.result.calls[0].errorText, 'Tool threw');
    assert.notProperty(response.result.calls[0], 'symbolizedError');
  });

  it('truncates input, output, and errorText fields at 4,000 characters', async () => {
    registerFrameTool(primaryTarget, {toolId: 'tool-1'});
    recordCall(primaryTarget, {
      input: 'i'.repeat(5000),
      status: Protocol.WebMCP.InvocationStatus.Error,
      output: 'o'.repeat(5000),
      errorText: 'e'.repeat(5000),
    });

    const response = await tool.handler({}, createContext(primaryTarget));

    assertIsResult(response);
    assert.lengthOf(response.result.calls, 1);
    assert.strictEqual(response.result.calls[0].input, `${'i'.repeat(3999)}…`);
    assert.strictEqual(response.result.calls[0].output, `${'o'.repeat(3999)}…`);
    assert.strictEqual(response.result.calls[0].errorText, `${'e'.repeat(3999)}…`);
  });

  it('returns the newest 50 calls newest-first when more than 50 match', async () => {
    registerFrameTool(primaryTarget, {toolId: 'tool-1'});
    for (let i = 1; i <= 55; i++) {
      recordCall(primaryTarget, {input: `call-${i}`, status: Protocol.WebMCP.InvocationStatus.Completed});
    }

    const response = await tool.handler({}, createContext(primaryTarget));

    assertIsResult(response);
    assert.strictEqual(response.result.totalMatchingCalls, 55);
    assert.lengthOf(response.result.calls, 50);
    assert.strictEqual(response.result.calls[0].input, 'call-55');
    assert.strictEqual(response.result.calls.at(-1)?.input, 'call-6');
  });

  it('truncates to the newest subset fitting within MAX_FUNCTION_RESULT_BYTE_LENGTH', async () => {
    registerFrameTool(primaryTarget, {toolId: 'tool-1'});
    for (let i = 0; i < 20; i++) {
      const marker = String(i).padStart(2, '0');
      recordCall(primaryTarget, {
        input: `${marker}:${'a'.repeat(3997)}`,
        status: Protocol.WebMCP.InvocationStatus.Completed,
        output: 'b'.repeat(4000),
      });
    }

    const response = await tool.handler({}, createContext(primaryTarget));

    assertIsResult(response);
    assert.strictEqual(response.result.totalMatchingCalls, 20);
    assert.isAbove(response.result.calls.length, 0);
    assert.isBelow(response.result.calls.length, 20);
    assert.isAtMost(JSON.stringify(response.result).length, AiAssistance.Tool.MAX_FUNCTION_RESULT_BYTE_LENGTH);
    const oldestKeptMarker = String(20 - response.result.calls.length).padStart(2, '0');
    assert.isTrue(response.result.calls[0].input.startsWith('19:'));
    assert.isTrue(response.result.calls.at(-1)?.input.startsWith(`${oldestKeptMarker}:`));
  });

  it('filters out cross-origin and opaque-origin calls and returns empty for cross-origin toolId queries', async () => {
    registerFrameTool(primaryTarget, {toolId: 'tool-same'});
    recordCall(primaryTarget, {toolId: 'tool-same', status: Protocol.WebMCP.InvocationStatus.Completed});

    const crossOriginTarget = universe.createTarget({parentTarget: primaryTarget, url: 'https://other.example'});
    registerFrameTool(crossOriginTarget,
                      {frameId: 'frame-cross', url: 'https://other.example/frame', toolId: 'tool-cross'});
    recordCall(crossOriginTarget,
               {frameId: 'frame-cross', toolId: 'tool-cross', status: Protocol.WebMCP.InvocationStatus.Completed});

    const sandboxedTarget = universe.createTarget({parentTarget: primaryTarget, url: 'https://example.com/sandboxed'});
    registerFrameTool(sandboxedTarget, {
      frameId: 'frame-opaque',
      url: 'https://example.com/sandboxed',
      securityOrigin: 'null',
      toolId: 'tool-opaque',
    });
    recordCall(sandboxedTarget,
               {frameId: 'frame-opaque', toolId: 'tool-opaque', status: Protocol.WebMCP.InvocationStatus.Completed});

    const allResponse = await tool.handler({}, createContext(primaryTarget));
    assertIsResult(allResponse);
    assert.deepEqual(allResponse.result.calls.map(c => c.toolId), ['tool-same' as Protocol.WebMCP.ToolId]);
    assert.strictEqual(allResponse.result.totalMatchingCalls, 1);

    const crossResponse = await tool.handler({toolId: 'tool-cross'}, createContext(primaryTarget));
    assertIsResult(crossResponse);
    assert.deepEqual(crossResponse.result, {calls: [], totalMatchingCalls: 0});
  });

  it('excludes prior cross-origin navigation calls while keeping unregistered same-origin calls', async () => {
    registerFrameTool(primaryTarget, {url: 'https://other.example/before', toolId: 'tool-before-nav'});
    recordCall(primaryTarget, {toolId: 'tool-before-nav', status: Protocol.WebMCP.InvocationStatus.Completed});

    registerFrameTool(primaryTarget, {url: 'https://example.com/app', toolId: 'tool-same-removed'});
    recordCall(primaryTarget, {toolId: 'tool-same-removed', status: Protocol.WebMCP.InvocationStatus.Completed});
    const model = primaryTarget.model(WebMCP.WebMCPModel.WebMCPModel);
    assert.isNotNull(model);
    model.toolsRemoved({
      tools: [{
        toolId: 'tool-same-removed' as Protocol.WebMCP.ToolId,
        name: 'tool-same-removed',
        frameId: 'frame-main' as Protocol.Page.FrameId,
      }],
    });

    const response = await tool.handler({}, createContext(primaryTarget));

    assertIsResult(response);
    assert.deepEqual(response.result.calls.map(c => c.toolId), ['tool-same-removed' as Protocol.WebMCP.ToolId]);
    assert.strictEqual(response.result.totalMatchingCalls, 1);
  });

  it('returns an error when no active primary page target is available', async () => {
    const response = await tool.handler({}, createContext(null));

    assertIsError(response, 'Error: Cannot inspect WebMCP tools because no active page target was found.');
  });

  it('rejects if originLock becomes blocked while enabling WebMCP models', async () => {
    registerFrameTool(primaryTarget, {toolId: 'tool-1'});
    const model = primaryTarget.model(WebMCP.WebMCPModel.WebMCPModel);
    assert.isNotNull(model);
    let originLock: AiAssistance.Tool.OriginLockState = {
      status: 'ESTABLISHED_ORIGIN',
      origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
    };
    const context = {getTarget: () => primaryTarget, getOriginLock: () => originLock};
    sinon.stub(model, 'enable').callsFake(async () => {
      await Promise.resolve();
      originLock = {status: 'BLOCKED_BY_NAVIGATION'};
    });

    const response = await tool.handler({}, context);

    assertIsError(response, 'Cross-origin access blocked due to navigation.');
  });

  it('rejects if the primary page target is disposed while enabling WebMCP models', async () => {
    registerFrameTool(primaryTarget, {toolId: 'tool-1'});
    const model = primaryTarget.model(WebMCP.WebMCPModel.WebMCPModel);
    assert.isNotNull(model);
    sinon.stub(model, 'enable').callsFake(async () => {
      await Promise.resolve();
      primaryTarget.dispose('navigation');
    });

    const response = await tool.handler({}, createContext(primaryTarget));

    assertIsError(response, 'Error: Cannot inspect WebMCP tools because no active page target was found.');
  });

  it('rejects if the primary page target swaps while enabling WebMCP models', async () => {
    registerFrameTool(primaryTarget, {toolId: 'tool-1'});
    const replacementTarget = universe.createTarget({url: 'https://example.com/next'});
    const model = primaryTarget.model(WebMCP.WebMCPModel.WebMCPModel);
    assert.isNotNull(model);
    let activeTarget: SDK.Target.Target = primaryTarget;
    const originLock: AiAssistance.Tool.OriginLockState = {
      status: 'ESTABLISHED_ORIGIN',
      origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
    };
    sinon.stub(model, 'enable').callsFake(async () => {
      await Promise.resolve();
      activeTarget = replacementTarget;
    });

    const response = await tool.handler({}, {getTarget: () => activeTarget, getOriginLock: () => originLock});

    assertIsError(response, 'Error: Active page target changed while inspecting WebMCP tools.');
  });

  it('omits a subframe model disposed while enabling WebMCP models', async () => {
    registerFrameTool(primaryTarget, {toolId: 'tool-main'});
    recordCall(primaryTarget, {toolId: 'tool-main', status: Protocol.WebMCP.InvocationStatus.Completed});
    const subframeTarget = universe.createTarget({parentTarget: primaryTarget, url: 'https://example.com/sub'});
    registerFrameTool(subframeTarget, {frameId: 'frame-sub', url: 'https://example.com/sub', toolId: 'tool-sub'});
    recordCall(subframeTarget,
               {frameId: 'frame-sub', toolId: 'tool-sub', status: Protocol.WebMCP.InvocationStatus.Completed});
    const subModel = subframeTarget.model(WebMCP.WebMCPModel.WebMCPModel);
    assert.isNotNull(subModel);
    sinon.stub(subModel, 'enable').callsFake(async () => {
      await Promise.resolve();
      subframeTarget.dispose('subframe closed');
    });

    const response = await tool.handler({}, createContext(primaryTarget));

    assertIsResult(response);
    assert.deepEqual(response.result.calls.map(c => c.toolId), ['tool-main' as Protocol.WebMCP.ToolId]);
  });

  it('formats display info', () => {
    assert.deepEqual(
        tool.displayInfoFromArgs({toolId: 'tool-1', status: Protocol.WebMCP.InvocationStatus.Error}),
        {
          title: 'Getting WebMCP tool calls',
          action: {kind: 'call', code: 'getWebMcpToolCalls({"toolId":"tool-1","status":"Error"})'},
        },
    );
  });
});

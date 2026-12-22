// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import type {JSONSchema7} from 'json-schema';
import {beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as SDK from '../../core/sdk/sdk.js';
import * as Protocol from '../../generated/protocol.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {setupSettingsHooks} from '../../testing/SettingsHelpers.js';
import {TestUniverse} from '../../testing/TestUniverse.js';

import * as WebMCP from './web_mcp.js';

function createTool(
    name: string,
    frameId: Protocol.Page.FrameId,
    toolId: Protocol.WebMCP.ToolId = `${frameId}-${name}` as Protocol.WebMCP.ToolId,
    ): Protocol.WebMCP.Tool {
  return {
    toolId,
    name,
    description: `Description for ${name}`,
    inputSchema: {type: 'object'},
    frameId,
  };
}

function navigateFrame(
    target: SDK.Target.Target,
    frameId: Protocol.Page.FrameId,
    url: string,
    securityOrigin: string,
    ): void {
  const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
  assert.isNotNull(resourceTreeModel);
  resourceTreeModel.frameNavigated({
    id: frameId,
    loaderId: 'loader-1' as Protocol.Network.LoaderId,
    url,
    domainAndRegistry: '',
    securityOrigin,
    mimeType: 'text/html',
    secureContextType: Protocol.Page.SecureContextType.Secure,
    crossOriginIsolatedContextType: Protocol.Page.CrossOriginIsolatedContextType.NotIsolated,
    gatedAPIFeatures: [],
  },
                                   undefined);
}

describe('WebMCPModel', () => {
  setupLocaleHooks();
  setupSettingsHooks();
  setupRuntimeHooks();

  let universe: TestUniverse;
  let target: SDK.Target.Target;
  let webMCPModel: WebMCP.WebMCPModel.WebMCPModel;

  beforeEach(() => {
    universe = new TestUniverse();
    target = universe.createTarget();
    const model = target.model(WebMCP.WebMCPModel.WebMCPModel);
    assert.isNotNull(model);
    webMCPModel = model;
  });

  it('initially has no tools', () => {
    assert.isEmpty([...webMCPModel.tools]);
  });

  it('updates tools and dispatches event on toolsAdded', async () => {
    const toolsAddedPromise = webMCPModel.once(WebMCP.WebMCPModel.Events.TOOLS_ADDED);

    const tool = createTool('test-tool', 'frame-1' as Protocol.Page.FrameId);

    webMCPModel.toolsAdded({tools: [tool]});

    // Check state
    const tools = [...webMCPModel.tools];
    assert.lengthOf(tools, 1);
    assert.strictEqual(tools[0].name, tool.name);

    // Check event
    const eventTools = await toolsAddedPromise;
    assert.strictEqual(eventTools[0].name, tool.name);
  });

  it('updates tools and dispatches event on toolsRemoved', async () => {
    const tool1 = createTool('test-tool-1', 'frame-1' as Protocol.Page.FrameId);
    const tool2 = createTool('test-tool-2', 'frame-1' as Protocol.Page.FrameId);

    webMCPModel.toolsAdded({tools: [tool1, tool2]});
    assert.lengthOf([...webMCPModel.tools], 2);

    const toolsRemovedPromise = webMCPModel.once(WebMCP.WebMCPModel.Events.TOOLS_REMOVED);

    webMCPModel.toolsRemoved({tools: [tool1]});

    // Check state
    const tools = [...webMCPModel.tools];
    assert.lengthOf(tools, 1);
    assert.strictEqual(tools[0].name, tool2.name);

    // Check event
    const eventTools = await toolsRemovedPromise;
    assert.strictEqual(eventTools[0].name, tool1.name);
  });

  it('cleans up tools when the corresponding execution context is destroyed', async () => {
    const tool1 = createTool('test-tool', 'frame-1' as Protocol.Page.FrameId);
    const tool2 = createTool('test-tool', 'frame-2' as Protocol.Page.FrameId);

    webMCPModel.toolsAdded({tools: [tool1, tool2]});
    assert.lengthOf([...webMCPModel.tools], 2);

    const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
    assert.isNotNull(runtimeModel);

    const toolsRemovedPromise = webMCPModel.once(WebMCP.WebMCPModel.Events.TOOLS_REMOVED);

    const executionContext = {
      isDefault: true,
      frameId: 'frame-1' as Protocol.Page.FrameId,
    } as SDK.RuntimeModel.ExecutionContext;

    runtimeModel.dispatchEventToListeners(SDK.RuntimeModel.Events.ExecutionContextDestroyed, executionContext);

    // Check state - should only have tool2
    const tools = [...webMCPModel.tools];
    assert.lengthOf(tools, 1);
    assert.strictEqual(tools[0].toolId, tool2.toolId);

    // Check event
    const eventTools = await toolsRemovedPromise;
    assert.strictEqual(eventTools[0].toolId, tool1.toolId);
  });

  it('clears the call log when clearCalls is called', async () => {
    const tool = createTool('test-tool', 'frame-1' as Protocol.Page.FrameId);
    webMCPModel.toolsAdded({tools: [tool]});

    const toolInvokedPromise = webMCPModel.once(WebMCP.WebMCPModel.Events.TOOL_INVOKED);
    const invokedEvent: Protocol.WebMCP.ToolInvokedEvent = {
      toolId: tool.toolId,
      toolName: 'test-tool',
      frameId: 'frame-1' as Protocol.Page.FrameId,
      invocationId: '1',
      input: 'test input',
    };
    webMCPModel.toolInvoked(invokedEvent);
    await toolInvokedPromise;

    assert.lengthOf(webMCPModel.toolCalls, 1);

    webMCPModel.clearCalls();

    assert.isEmpty(webMCPModel.toolCalls);
  });

  it('provides a cancel method for in-progress tool calls', async () => {
    const tool = createTool('test-tool', 'frame-1' as Protocol.Page.FrameId);
    webMCPModel.toolsAdded({tools: [tool]});

    const toolInvokedPromise = webMCPModel.once(WebMCP.WebMCPModel.Events.TOOL_INVOKED);
    const invokedEvent: Protocol.WebMCP.ToolInvokedEvent = {
      toolId: tool.toolId,
      toolName: 'test-tool',
      frameId: 'frame-1' as Protocol.Page.FrameId,
      invocationId: 'cancelable-invocation',
      input: 'test input',
    };
    webMCPModel.toolInvoked(invokedEvent);
    const call = await toolInvokedPromise;

    assert.isDefined(call.cancel);

    const invokeCancelStub = sinon.stub(target.webMCPAgent(), 'invoke_cancelInvocation');
    call.cancel();
    sinon.assert.calledOnceWithExactly(invokeCancelStub, {invocationId: 'cancelable-invocation'});
  });

  it('extracts and sorts annotation flags correctly', () => {
    const protocolTool: Protocol.WebMCP.Tool = {
      toolId: 'test-tool-id' as Protocol.WebMCP.ToolId,
      name: 'test-tool',
      description: 'description',
      inputSchema: {},
      frameId: 'frame-1' as Protocol.Page.FrameId,
      annotations: {
        untrustedContent: true,
        readOnly: true,
        autosubmit: false,
      },
    };
    webMCPModel.toolsAdded({tools: [protocolTool]});
    const tool = [...webMCPModel.tools][0];
    assert.deepEqual(tool.flags, ['readOnly', 'untrustedContent']);
  });

  it('exposes the output schema when provided', () => {
    const outputSchema: JSONSchema7 = {type: 'object', properties: {result: {type: 'string'}}, required: ['result']};
    webMCPModel.toolsAdded({
      tools: [{
        toolId: 'test-tool-id' as Protocol.WebMCP.ToolId,
        name: 'test-tool',
        description: 'description',
        outputSchema,
        frameId: 'frame-1' as Protocol.Page.FrameId,
      }],
    });
    const tool = [...webMCPModel.tools][0];
    assert.deepEqual(tool.outputSchema, outputSchema);
    assert.deepEqual(tool.inputSchema, {});
  });

  it('returns undefined output schema when omitted', () => {
    webMCPModel.toolsAdded({tools: [createTool('test-tool', 'frame-1' as Protocol.Page.FrameId)]});
    const tool = [...webMCPModel.tools][0];
    assert.isUndefined(tool.outputSchema);
  });

  it('returns a stable output schema reference when provided as a JSON string', () => {
    const outputSchema: JSONSchema7 = {type: 'object', properties: {result: {type: 'string'}}};
    webMCPModel.toolsAdded({
      tools: [{
        toolId: 'test-tool-id' as Protocol.WebMCP.ToolId,
        name: 'test-tool',
        description: 'description',
        outputSchema: JSON.stringify(outputSchema),
        frameId: 'frame-1' as Protocol.Page.FrameId,
      }],
    });
    const tool = [...webMCPModel.tools][0];
    assert.deepEqual(tool.outputSchema, outputSchema);
    assert.strictEqual(tool.outputSchema, tool.outputSchema);
  });

  it('exposes toolId and looks up tools via toolForId', () => {
    const protocolTool = createTool('search', 'frame-1' as Protocol.Page.FrameId, 'id-1' as Protocol.WebMCP.ToolId);
    webMCPModel.toolsAdded({tools: [protocolTool]});

    const tool = webMCPModel.toolForId('id-1' as Protocol.WebMCP.ToolId);
    assert.isDefined(tool);
    assert.strictEqual(tool.toolId, 'id-1');
    assert.strictEqual(tool.frameId, 'frame-1');
    assert.isUndefined(webMCPModel.toolForId('missing' as Protocol.WebMCP.ToolId));
  });

  it('keeps distinct toolId entries when a tool is re-registered with the same name', () => {
    const frameId = 'frame-1' as Protocol.Page.FrameId;
    const staleTool = createTool('search', frameId, 'id-1' as Protocol.WebMCP.ToolId);
    const replacementTool = createTool('search', frameId, 'id-2' as Protocol.WebMCP.ToolId);

    webMCPModel.toolsAdded({tools: [staleTool]});
    webMCPModel.toolsAdded({tools: [replacementTool]});
    webMCPModel.toolsRemoved({tools: [staleTool]});

    assert.isUndefined(webMCPModel.toolForId('id-1' as Protocol.WebMCP.ToolId));
    const activeTool = webMCPModel.toolForId('id-2' as Protocol.WebMCP.ToolId);
    assert.isDefined(activeTool);
    assert.strictEqual(activeTool.toolId, 'id-2');
    assert.lengthOf([...webMCPModel.tools], 1);
  });

  it('invokes a tool by toolId without toolName', async () => {
    const frameId = 'frame-1' as Protocol.Page.FrameId;
    const protocolTool = createTool('search', frameId, 'id-1' as Protocol.WebMCP.ToolId);
    webMCPModel.toolsAdded({tools: [protocolTool]});

    const tool = webMCPModel.toolForId('id-1' as Protocol.WebMCP.ToolId);
    assert.isDefined(tool);

    const invokeStub = sinon.stub(target.webMCPAgent(), 'invoke_invokeTool').resolves({
      invocationId: 'inv-1',
      getError: () => undefined,
    });

    const invocationId = await tool.invoke({q: 'tokyo'});

    sinon.assert.calledOnceWithExactly(invokeStub, {
      toolId: 'id-1' as Protocol.WebMCP.ToolId,
      frameId,
      input: {q: 'tokyo'},
    });
    assert.strictEqual(invocationId, 'inv-1');
  });

  it('matches toolInvoked events by toolId', () => {
    const frameId = 'frame-1' as Protocol.Page.FrameId;
    const protocolTool = createTool('search', frameId, 'id-1' as Protocol.WebMCP.ToolId);
    webMCPModel.toolsAdded({tools: [protocolTool]});

    webMCPModel.toolInvoked({
      frameId,
      invocationId: '1',
      input: '{}',
      toolId: protocolTool.toolId,
    });

    assert.lengthOf(webMCPModel.toolCalls, 1);
    assert.strictEqual(webMCPModel.toolCalls[0].tool, webMCPModel.toolForId(protocolTool.toolId));
  });

  it('ignores toolInvoked events without toolId', () => {
    const frameId = 'frame-1' as Protocol.Page.FrameId;
    const protocolTool = createTool('search', frameId, 'id-1' as Protocol.WebMCP.ToolId);
    webMCPModel.toolsAdded({tools: [protocolTool]});

    webMCPModel.toolInvoked({
      frameId,
      invocationId: '2',
      input: '{}',
      toolName: protocolTool.name,
    });

    assert.isEmpty(webMCPModel.toolCalls);
    assert.isUndefined(webMCPModel.toolCallForId('2'));
  });

  it('snapshots the frame securityOrigin at tool creation', () => {
    const frameId = 'frame-1' as Protocol.Page.FrameId;
    navigateFrame(target, frameId, 'https://example.com/app', 'https://example.com');
    webMCPModel.toolsAdded({tools: [createTool('search', frameId, 'id-1' as Protocol.WebMCP.ToolId)]});

    const tool = webMCPModel.toolForId('id-1' as Protocol.WebMCP.ToolId);
    assert.isDefined(tool);
    assert.isTrue(
        tool.securityOrigin().isSameOriginWith(SDK.SecurityOrigin.SecurityOrigin.create('https://example.com')));
  });

  it('keeps securityOrigin immutable after cross-origin frame navigation', () => {
    const frameId = 'frame-1' as Protocol.Page.FrameId;
    navigateFrame(target, frameId, 'https://example.com/app', 'https://example.com');
    webMCPModel.toolsAdded({tools: [createTool('search', frameId, 'id-1' as Protocol.WebMCP.ToolId)]});

    const tool = webMCPModel.toolForId('id-1' as Protocol.WebMCP.ToolId);
    assert.isDefined(tool);

    navigateFrame(target, frameId, 'https://attacker.example/', 'https://attacker.example');

    assert.isTrue(
        tool.securityOrigin().isSameOriginWith(SDK.SecurityOrigin.SecurityOrigin.create('https://example.com')));
    assert.isFalse(
        tool.securityOrigin().isSameOriginWith(SDK.SecurityOrigin.SecurityOrigin.create('https://attacker.example')));
  });

  it('snapshots an opaque securityOrigin for a sandboxed iframe', () => {
    const frameId = 'frame-1' as Protocol.Page.FrameId;
    navigateFrame(target, frameId, 'https://example.com/sandboxed', 'null');
    webMCPModel.toolsAdded({tools: [createTool('search', frameId, 'id-1' as Protocol.WebMCP.ToolId)]});

    const tool = webMCPModel.toolForId('id-1' as Protocol.WebMCP.ToolId);
    assert.isDefined(tool);
    assert.isTrue(tool.securityOrigin().isOpaque());
    assert.isFalse(
        tool.securityOrigin().isSameOriginWith(SDK.SecurityOrigin.SecurityOrigin.create('https://example.com')));
  });

  it('falls back to a unique opaque securityOrigin when the frame is missing', () => {
    const missingFrameId = 'missing-frame' as Protocol.Page.FrameId;
    webMCPModel.toolsAdded({
      tools: [
        createTool('tool-1', missingFrameId, 'id-1' as Protocol.WebMCP.ToolId),
        createTool('tool-2', missingFrameId, 'id-2' as Protocol.WebMCP.ToolId),
      ],
    });

    const tool1 = webMCPModel.toolForId('id-1' as Protocol.WebMCP.ToolId);
    const tool2 = webMCPModel.toolForId('id-2' as Protocol.WebMCP.ToolId);
    assert.isDefined(tool1);
    assert.isDefined(tool2);
    assert.isTrue(tool1.securityOrigin().isOpaque());
    assert.isTrue(tool2.securityOrigin().isOpaque());
    assert.isFalse(tool1.securityOrigin().isSameOriginWith(tool2.securityOrigin()));
  });

  it('clears tools and calls and dispatches toolsRemoved on dispose', () => {
    const frameId = 'frame-1' as Protocol.Page.FrameId;
    const protocolTool = createTool('test-tool', frameId);
    webMCPModel.toolsAdded({tools: [protocolTool]});
    const addedTool = webMCPModel.toolForId(protocolTool.toolId);
    assert.exists(addedTool);
    webMCPModel.toolInvoked({
      frameId,
      invocationId: 'inv-1',
      input: '{}',
      toolId: protocolTool.toolId,
    });
    assert.lengthOf(webMCPModel.toolCalls, 1);

    const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
    assert.exists(runtimeModel);
    const removedSpy = sinon.spy();
    webMCPModel.addEventListener(WebMCP.WebMCPModel.Events.TOOLS_REMOVED, removedSpy);

    target.dispose('test');

    sinon.assert.calledOnce(removedSpy);
    assert.deepEqual(removedSpy.firstCall.args[0].data, [addedTool]);
    assert.isEmpty([...webMCPModel.tools]);
    assert.isEmpty(webMCPModel.toolCalls);

    webMCPModel.toolsAdded({tools: [protocolTool]});
    runtimeModel.dispatchEventToListeners(SDK.RuntimeModel.Events.ExecutionContextDestroyed, {
      isDefault: true,
      frameId,
    } as SDK.RuntimeModel.ExecutionContext);
    assert.exists(webMCPModel.toolForId(protocolTool.toolId));
    sinon.assert.calledOnce(removedSpy);
  });
});

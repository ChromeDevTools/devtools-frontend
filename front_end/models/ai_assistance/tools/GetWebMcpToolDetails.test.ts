// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import type {JSONSchema7} from 'json-schema';
import {beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as SDK from '../../../core/sdk/sdk.js';
import * as Protocol from '../../../generated/protocol.js';
import {
  assertIsError,
  assertIsResult,
} from '../../../testing/AiAssistanceHelpers.js';
import {setupLocaleHooks} from '../../../testing/LocaleHelpers.js';
import {setupRuntimeHooks} from '../../../testing/RuntimeHelpers.js';
import {setupSettingsHooks} from '../../../testing/SettingsHelpers.js';
import {stubFrame, StubStackTrace} from '../../../testing/StackTraceHelpers.js';
import {TestUniverse} from '../../../testing/TestUniverse.js';
import * as WebMCP from '../../web_mcp/web_mcp.js';
import * as AiAssistance from '../ai_assistance.js';

function navigateFrame(
    target: SDK.Target.Target,
    frameId: string,
    url: string,
    securityOrigin: string = new URL(url).origin,
    ): void {
  const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
  assert.isNotNull(resourceTreeModel);
  resourceTreeModel.frameNavigated({
    id: frameId as Protocol.Page.FrameId,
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

function registerFrameTool(
    target: SDK.Target.Target,
    opts: Partial<Omit<Protocol.WebMCP.Tool, 'toolId'|'frameId'>>&
    {toolId: string, frameId?: string, url?: string, securityOrigin?: string},
    ): void {
  const {toolId, frameId = 'frame-main', url = 'https://example.com/app', securityOrigin, ...toolFields} = opts;
  navigateFrame(target, frameId, url, securityOrigin);
  const model = target.model(WebMCP.WebMCPModel.WebMCPModel);
  assert.isNotNull(model);
  model.toolsAdded({
    tools: [{
      ...toolFields,
      toolId: toolId as Protocol.WebMCP.ToolId,
      frameId: frameId as Protocol.Page.FrameId,
      name: toolFields.name ?? toolId,
      description: toolFields.description ?? 'Tool description',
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

describe('GetWebMcpToolDetailsTool', () => {
  setupLocaleHooks();
  setupSettingsHooks();
  setupRuntimeHooks();

  let universe: TestUniverse;
  let primaryTarget: SDK.Target.Target;
  let tool: AiAssistance.GetWebMcpToolDetails.GetWebMcpToolDetailsTool;

  beforeEach(() => {
    universe = new TestUniverse();
    primaryTarget = universe.createTarget({url: 'https://example.com'});
    tool = new AiAssistance.GetWebMcpToolDetails.GetWebMcpToolDetailsTool();
  });

  it('returns full details with schemas, flags, frame URL, and 1-based registration location', async () => {
    sinon.stub(universe.debuggerWorkspaceBinding, 'createStackTraceFromProtocolRuntime')
        .resolves(new StubStackTrace({
          frames: [stubFrame({
            url: 'https://example.com/register.js',
            line: 9,
            column: 4,
            name: 'registerTools',
          })],
        },
                                     []));

    const inputSchema: JSONSchema7 = {
      type: 'object',
      properties: {query: {type: 'string'}},
      required: ['query'],
    };
    const outputSchema: JSONSchema7 = {
      type: 'object',
      properties: {count: {type: 'number'}},
    };
    registerFrameTool(primaryTarget, {
      toolId: 'tool-1',
      name: 'search',
      description: 'Search items',
      inputSchema,
      outputSchema,
      annotations: {readOnly: true, debugging: true},
      stackTrace: {callFrames: []},
    });

    const response = await tool.handler({toolIds: ['tool-1']}, createContext(primaryTarget));

    assertIsResult(response);
    assert.deepEqual(response.result, {
      tools: [{
        toolId: 'tool-1' as Protocol.WebMCP.ToolId,
        name: 'search',
        description: 'Search items',
        frameId: 'frame-main' as Protocol.Page.FrameId,
        frameUrl: 'https://example.com/app',
        flags: ['debugging', 'readOnly'],
        isDeclarative: false,
        inputSchema,
        outputSchema,
        registrationLocation: {
          url: 'https://example.com/register.js',
          lineNumber: 10,
          columnNumber: 5,
          functionName: 'registerTools',
        },
      }],
    });
  });

  it('formats declarative tools without optional fields and skips empty-URL frames or unknown columns', async () => {
    sinon.stub(universe.debuggerWorkspaceBinding, 'createStackTraceFromProtocolRuntime')
        .resolves(new StubStackTrace({
          frames: [
            stubFrame({url: '', line: 3, column: 2, name: 'anonymous'}),
            stubFrame({url: 'https://example.com/main.js', line: 0, column: -1}),
          ],
        },
                                     []));

    registerFrameTool(primaryTarget, {
      url: 'https://example.com/form',
      toolId: 'tool-decl',
      name: 'submit-form',
      description: 'Declarative form tool',
      backendNodeId: 42 as Protocol.DOM.BackendNodeId,
    });
    registerFrameTool(primaryTarget, {
      url: 'https://example.com/form',
      toolId: 'tool-imp',
      name: 'run-action',
      description: 'Imperative tool with unknown column',
      inputSchema: {type: 'object'},
      stackTrace: {callFrames: []},
    });

    const response = await tool.handler({toolIds: ['tool-decl', 'tool-imp']}, createContext(primaryTarget));

    assertIsResult(response);
    assert.deepEqual(response.result, {
      tools: [
        {
          toolId: 'tool-decl' as Protocol.WebMCP.ToolId,
          name: 'submit-form',
          description: 'Declarative form tool',
          frameId: 'frame-main' as Protocol.Page.FrameId,
          frameUrl: 'https://example.com/form',
          flags: [],
          isDeclarative: true,
          inputSchema: {},
        },
        {
          toolId: 'tool-imp' as Protocol.WebMCP.ToolId,
          name: 'run-action',
          description: 'Imperative tool with unknown column',
          frameId: 'frame-main' as Protocol.Page.FrameId,
          frameUrl: 'https://example.com/form',
          flags: [],
          isDeclarative: false,
          inputSchema: {type: 'object'},
          registrationLocation: {
            url: 'https://example.com/main.js',
            lineNumber: 1,
          },
        },
      ],
    });
  });

  it('deduplicates tool IDs and resolves tools across primary and same-origin subframe targets', async () => {
    registerFrameTool(primaryTarget, {toolId: 'tool-1'});

    const childTarget = universe.createTarget({parentTarget: primaryTarget, url: 'https://example.com/widget'});
    registerFrameTool(childTarget, {
      frameId: 'frame-child',
      url: 'https://example.com/widget',
      toolId: 'tool-2',
    });

    const response = await tool.handler({toolIds: ['tool-1', 'tool-2', 'tool-1']}, createContext(primaryTarget));

    assertIsResult(response);
    assert.deepEqual(
        response.result.tools.map(t => ({toolId: t.toolId, frameId: t.frameId, frameUrl: t.frameUrl})),
        [
          {
            toolId: 'tool-1' as Protocol.WebMCP.ToolId,
            frameId: 'frame-main' as Protocol.Page.FrameId,
            frameUrl: 'https://example.com/app',
          },
          {
            toolId: 'tool-2' as Protocol.WebMCP.ToolId,
            frameId: 'frame-child' as Protocol.Page.FrameId,
            frameUrl: 'https://example.com/widget',
          },
        ],
    );
    assert.isUndefined(response.result.notFoundToolIds);
  });

  it('omits registrationLocation when stackTrace resolution rejects', async () => {
    const rejectedStackTrace = Promise.reject(new Error('Stack trace resolution failed'));
    rejectedStackTrace.catch(() => {});
    sinon.stub(universe.debuggerWorkspaceBinding, 'createStackTraceFromProtocolRuntime').returns(rejectedStackTrace);

    registerFrameTool(primaryTarget, {toolId: 'tool-1', stackTrace: {callFrames: []}});

    const response = await tool.handler({toolIds: ['tool-1']}, createContext(primaryTarget));

    assertIsResult(response);
    assert.lengthOf(response.result.tools, 1);
    assert.strictEqual(response.result.tools[0].toolId, 'tool-1' as Protocol.WebMCP.ToolId);
    assert.notProperty(response.result.tools[0], 'registrationLocation');
    assert.isUndefined(response.result.notFoundToolIds);
  });

  it('omits frameUrl after post-registration cross-origin frame navigation', async () => {
    registerFrameTool(primaryTarget, {toolId: 'tool-1'});
    navigateFrame(primaryTarget, 'frame-main', 'https://other.example/secret');

    const response = await tool.handler({toolIds: ['tool-1']}, createContext(primaryTarget));

    assertIsResult(response);
    assert.lengthOf(response.result.tools, 1);
    assert.strictEqual(response.result.tools[0].toolId, 'tool-1' as Protocol.WebMCP.ToolId);
    assert.notProperty(response.result.tools[0], 'frameUrl');
    assert.isUndefined(response.result.notFoundToolIds);
  });

  it('reports cross-origin, opaque-origin, and missing tool IDs uniformly in notFoundToolIds', async () => {
    registerFrameTool(primaryTarget, {toolId: 'tool-same'});

    const crossOriginTarget = universe.createTarget({parentTarget: primaryTarget, url: 'https://other.example'});
    registerFrameTool(crossOriginTarget, {
      frameId: 'frame-cross',
      url: 'https://other.example/frame',
      toolId: 'tool-cross',
    });

    const sandboxedTarget = universe.createTarget({parentTarget: primaryTarget, url: 'https://example.com/sandboxed'});
    registerFrameTool(sandboxedTarget, {
      frameId: 'frame-opaque',
      url: 'https://example.com/sandboxed',
      securityOrigin: 'null',
      toolId: 'tool-opaque',
    });

    const response = await tool.handler(
        {toolIds: ['tool-same', 'tool-cross', 'tool-opaque', 'tool-missing']},
        createContext(primaryTarget),
    );

    assertIsResult(response);
    assert.deepEqual(response.result.tools.map(t => t.toolId), ['tool-same' as Protocol.WebMCP.ToolId]);
    assert.deepEqual(response.result.notFoundToolIds, ['tool-cross', 'tool-opaque', 'tool-missing']);
  });

  for (const {label, toolIds} of [{label: 'is empty', toolIds: []},
                                  {label: 'contains only empty strings', toolIds: ['']},
  ]) {
    it(`returns an error when toolIds ${label}`, async () => {
      const response = await tool.handler({toolIds}, createContext(primaryTarget));

      assertIsError(response, 'No tool IDs provided.');
    });
  }

  it('returns an error when no active primary page target is available', async () => {
    const response = await tool.handler({toolIds: ['tool-1']}, createContext(null));

    assertIsError(response, 'Error: Cannot inspect WebMCP tools because no active page target was found.');
  });

  it('formats display info', () => {
    assert.deepEqual(tool.displayInfoFromArgs({toolIds: ['tool-1', 'tool-2']}), {
      title: 'Getting WebMCP tool details',
      action: {kind: 'call', code: 'getWebMcpToolDetails(["tool-1","tool-2"])'},
    });
  });
});

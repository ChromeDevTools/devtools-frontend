// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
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
import {TestUniverse} from '../../../testing/TestUniverse.js';
import * as WebMCP from '../../web_mcp/web_mcp.js';
import * as AiAssistance from '../ai_assistance.js';

function registerFrameTool(
    target: SDK.Target.Target,
    opts: {
      frameId: string,
      url: string,
      toolId: string,
      name: string,
      description: string,
      securityOrigin?: string,
      annotations?: Protocol.WebMCP.Annotation,
    },
    ): void {
  const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
  assert.isNotNull(resourceTreeModel);
  resourceTreeModel.frameNavigated({
    id: opts.frameId as Protocol.Page.FrameId,
    loaderId: 'loader-1' as Protocol.Network.LoaderId,
    url: opts.url,
    domainAndRegistry: '',
    securityOrigin: opts.securityOrigin ?? new URL(opts.url).origin,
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
      toolId: opts.toolId as Protocol.WebMCP.ToolId,
      name: opts.name,
      description: opts.description,
      inputSchema: {type: 'object'},
      frameId: opts.frameId as Protocol.Page.FrameId,
      annotations: opts.annotations,
    }],
  });
}

function establishedOrigin(rawUrl: string): AiAssistance.Tool.OriginLockState {
  return {
    status: 'ESTABLISHED_ORIGIN',
    origin: SDK.SecurityOrigin.SecurityOrigin.create(rawUrl),
  };
}

function createContext(
    target: SDK.Target.Target|null,
    originLock: AiAssistance.Tool.OriginLockState = establishedOrigin('https://example.com'),
    ): AiAssistance.Tool.BaseToolCapability&AiAssistance.Tool.TargetCapability&AiAssistance.Tool.OriginLockCapability {
  return {
    getTarget: () => target,
    getOriginLock: () => originLock,
  };
}

describe('ListWebMcpToolsTool', () => {
  setupLocaleHooks();
  setupSettingsHooks();
  setupRuntimeHooks();

  let universe: TestUniverse;
  let tool: AiAssistance.ListWebMcpTools.ListWebMcpToolsTool;

  beforeEach(() => {
    universe = new TestUniverse();
    tool = new AiAssistance.ListWebMcpTools.ListWebMcpToolsTool();
  });

  it('lists same-origin tools from the primary target and same-origin subframe target', async () => {
    const primaryTarget = universe.createTarget({url: 'https://example.com'});
    const mainFrameId = 'frame-main' as Protocol.Page.FrameId;
    registerFrameTool(primaryTarget, {
      frameId: mainFrameId,
      url: 'https://example.com/app',
      toolId: 'tool-1',
      name: 'search',
      description: 'Search items',
      annotations: {readOnly: true, debugging: true},
    });

    const childTarget = universe.createTarget({parentTarget: primaryTarget, url: 'https://example.com/widget'});
    const childFrameId = 'frame-child' as Protocol.Page.FrameId;
    registerFrameTool(childTarget, {
      frameId: childFrameId,
      url: 'https://example.com/widget',
      toolId: 'tool-2',
      name: 'submit',
      description: 'Submit form',
    });

    const response = await tool.handler({}, createContext(primaryTarget));

    assertIsResult(response);
    assert.deepEqual(response.result, {
      tools: [
        {
          toolId: 'tool-1' as Protocol.WebMCP.ToolId,
          name: 'search',
          description: 'Search items',
          frameId: mainFrameId,
          flags: ['debugging', 'readOnly'],
        },
        {
          toolId: 'tool-2' as Protocol.WebMCP.ToolId,
          name: 'submit',
          description: 'Submit form',
          frameId: childFrameId,
          flags: [],
        },
      ],
    });
  });

  it('awaits model.enable() before reading registered tools', async () => {
    const primaryTarget = universe.createTarget({url: 'https://example.com'});
    const model = primaryTarget.model(WebMCP.WebMCPModel.WebMCPModel);
    assert.isNotNull(model);
    const mainFrameId = 'frame-main' as Protocol.Page.FrameId;
    sinon.stub(model, 'enable').callsFake(async () => {
      await Promise.resolve();
      registerFrameTool(primaryTarget, {
        frameId: mainFrameId,
        url: 'https://example.com/app',
        toolId: 'tool-async',
        name: 'async-tool',
        description: 'Registered during enable',
        annotations: {readOnly: true},
      });
    });

    const response = await tool.handler({}, createContext(primaryTarget));

    assertIsResult(response);
    assert.deepEqual(response.result, {
      tools: [
        {
          toolId: 'tool-async' as Protocol.WebMCP.ToolId,
          name: 'async-tool',
          description: 'Registered during enable',
          frameId: mainFrameId,
          flags: ['readOnly'],
        },
      ],
    });
  });

  it('filters out cross-origin and opaque-origin tools', async () => {
    const primaryTarget = universe.createTarget({url: 'https://example.com'});
    const mainFrameId = 'frame-main' as Protocol.Page.FrameId;
    registerFrameTool(primaryTarget, {
      frameId: mainFrameId,
      url: 'https://example.com/app',
      toolId: 'tool-same',
      name: 'same-origin-tool',
      description: 'Allowed tool',
      annotations: {readOnly: true},
    });

    const crossOriginTarget = universe.createTarget({parentTarget: primaryTarget, url: 'https://other.example'});
    registerFrameTool(crossOriginTarget, {
      frameId: 'frame-cross',
      url: 'https://other.example/frame',
      toolId: 'tool-cross',
      name: 'cross-origin-tool',
      description: 'Blocked cross-origin tool',
    });

    const sandboxedTarget = universe.createTarget({parentTarget: primaryTarget, url: 'https://example.com/sandboxed'});
    registerFrameTool(sandboxedTarget, {
      frameId: 'frame-opaque',
      url: 'https://example.com/sandboxed',
      securityOrigin: 'null',
      toolId: 'tool-opaque',
      name: 'opaque-tool',
      description: 'Blocked sandboxed tool',
    });

    const response = await tool.handler({}, createContext(primaryTarget));

    assertIsResult(response);
    assert.deepEqual(response.result, {
      tools: [
        {
          toolId: 'tool-same' as Protocol.WebMCP.ToolId,
          name: 'same-origin-tool',
          description: 'Allowed tool',
          frameId: mainFrameId,
          flags: ['readOnly'],
        },
      ],
    });
  });

  it('filters out tools from unrelated outermost targets without querying WebMCPModel', async () => {
    const primaryTarget = universe.createTarget({url: 'https://example.com'});
    const primaryFrameId = 'frame-primary' as Protocol.Page.FrameId;
    registerFrameTool(primaryTarget, {
      frameId: primaryFrameId,
      url: 'https://example.com/a',
      toolId: 'tool-primary',
      name: 'primary-tool',
      description: 'Primary target tool',
    });

    const otherOutermostTarget = universe.createTarget({parentTarget: undefined, url: 'https://example.com'});
    registerFrameTool(otherOutermostTarget, {
      frameId: 'frame-other',
      url: 'https://example.com/b',
      toolId: 'tool-other',
      name: 'other-tab-tool',
      description: 'Unrelated target tool',
    });
    const otherModelSpy = sinon.spy(otherOutermostTarget, 'model');

    const response = await tool.handler({}, createContext(primaryTarget));

    sinon.assert.neverCalledWith(otherModelSpy, WebMCP.WebMCPModel.WebMCPModel);
    assertIsResult(response);
    assert.deepEqual(response.result, {
      tools: [
        {
          toolId: 'tool-primary' as Protocol.WebMCP.ToolId,
          name: 'primary-tool',
          description: 'Primary target tool',
          frameId: primaryFrameId,
          flags: [],
        },
      ],
    });
  });

  it('returns an empty list when no tools are registered', async () => {
    const primaryTarget = universe.createTarget({url: 'https://example.com'});

    const response = await tool.handler({}, createContext(primaryTarget));

    assertIsResult(response);
    assert.deepEqual(response.result, {tools: []});
  });

  it('returns an empty list when only cross-origin tools are registered', async () => {
    const primaryTarget = universe.createTarget({url: 'https://example.com'});
    const crossOriginTarget = universe.createTarget({parentTarget: primaryTarget, url: 'https://other.example'});
    registerFrameTool(crossOriginTarget, {
      frameId: 'frame-cross',
      url: 'https://other.example/frame',
      toolId: 'tool-cross',
      name: 'cross-origin-tool',
      description: 'Cross-origin tool',
    });

    const response = await tool.handler({}, createContext(primaryTarget));

    assertIsResult(response);
    assert.deepEqual(response.result, {tools: []});
  });

  const originLockErrorCases: Array<{
    name: string,
    getOriginLock: () => AiAssistance.Tool.OriginLockState,
    expectedError: string,
  }> =
      [
        {
          name: 'returns an error when the origin lock is uninitialized',
          getOriginLock: () => ({status: 'UNINITIALIZED'}),
          expectedError: 'No origin established for this conversation.',
        },
        {
          name: 'returns an error when the origin lock is blocked by navigation',
          getOriginLock: () => ({status: 'BLOCKED_BY_NAVIGATION'}),
          expectedError: 'Cross-origin access blocked due to navigation.',
        },
        {
          name: 'returns an error when the established origin lock is opaque',
          getOriginLock: () => ({
            status: 'ESTABLISHED_ORIGIN',
            origin: SDK.SecurityOrigin.SecurityOrigin.createUniqueOpaque(),
          }),
          expectedError: 'No origin available or not allowed.',
        },
        {
          name: 'returns an error on an imported origin',
          getOriginLock: () => establishedOrigin('imported-trace://example.com'),
          expectedError: 'Error: Cannot inspect WebMCP tools on an imported file.',
        },
      ];

  for (const {name, getOriginLock, expectedError} of originLockErrorCases) {
    it(name, async () => {
      const primaryTarget = universe.createTarget({url: 'https://example.com'});

      const response = await tool.handler({}, createContext(primaryTarget, getOriginLock()));

      assertIsError(response, expectedError);
    });
  }

  it('returns an error when no active primary page target is available', async () => {
    const response = await tool.handler({}, createContext(null));

    assertIsError(response, 'Error: Cannot inspect WebMCP tools because no active page target was found.');
  });

  it('formats display info', () => {
    assert.deepEqual(tool.displayInfoFromArgs(), {
      title: 'Listing WebMCP tools',
      action: {kind: 'call', code: 'listWebMcpTools()'},
    });
  });
});

// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as Host from '../../../core/host/host.js';
import * as i18n from '../../../core/i18n/i18n.js';
import type * as Protocol from '../../../generated/protocol.js';
import * as WebMCP from '../../web_mcp/web_mcp.js';

import {
  type BaseToolCapability,
  type DataHandlerResult,
  type DataTool,
  isOriginAllowedByLock,
  type OriginLockCapability,
  PermissionPrompt,
  resolveOriginFromLock,
  type TargetCapability,
  ToolName,
} from './Tool.js';

const lockedString = i18n.i18n.lockedString;

export interface ListedWebMcpTool {
  readonly toolId: Protocol.WebMCP.ToolId;
  readonly name: string;
  readonly description: string;
  readonly frameId: Protocol.Page.FrameId;
  readonly flags: ReadonlyArray<keyof Protocol.WebMCP.Annotation>;
}

export interface ListWebMcpToolsResult {
  readonly tools: readonly ListedWebMcpTool[];
}

export class ListWebMcpToolsTool implements
    DataTool<Record<string, never>, ListWebMcpToolsResult, BaseToolCapability&TargetCapability&OriginLockCapability> {
  readonly name: ToolName = ToolName.LIST_WEBMCP_TOOLS;
  readonly permissionPrompt: PermissionPrompt = PermissionPrompt.NEVER;
  readonly description: string =
      'Lists WebMCP tools currently registered on the inspected page for the conversation\'s origin, returning each tool\'s internal toolId, name, description, internal frameId, and annotation flags.';

  readonly parameters: Host.AidaClient.FunctionObjectParam<never> = {
    type: Host.AidaClient.ParametersTypes.OBJECT,
    description: '',
    nullable: false,
    properties: {},
    required: [],
  };

  displayInfoFromArgs(): {
    title: string,
    action: string,
  } {
    return {
      title: lockedString('Listing WebMCP tools'),
      action: 'listWebMcpTools()',
    };
  }

  /**
   * Lists WebMCP tools registered within the primary page's target tree that
   * match the conversation's established origin lock.
   */
  async handler(
      _args: Record<string, never>,
      context: BaseToolCapability&TargetCapability&OriginLockCapability,
      ): Promise<DataHandlerResult<ListWebMcpToolsResult>> {
    const originLock = context.getOriginLock();
    const originResult = resolveOriginFromLock(originLock);
    if ('error' in originResult) {
      return originResult;
    }
    if (originResult.origin.isImported()) {
      return {error: 'Error: Cannot list WebMCP tools on an imported file.'};
    }
    const primaryPageTarget = context.getTarget();
    if (!primaryPageTarget) {
      return {error: 'Error: Cannot list WebMCP tools because no active page target was found.'};
    }

    const models: WebMCP.WebMCPModel.WebMCPModel[] = [];
    for (const target of primaryPageTarget.targetManager().targets()) {
      if (target.outermostTarget() !== primaryPageTarget) {
        continue;
      }
      const model = target.model(WebMCP.WebMCPModel.WebMCPModel);
      if (model) {
        models.push(model);
      }
    }
    await Promise.all(models.map(model => model.enable()));

    const tools: ListedWebMcpTool[] = [];
    for (const model of models) {
      for (const tool of model.tools) {
        if (!isOriginAllowedByLock(originLock, tool.securityOrigin())) {
          continue;
        }
        tools.push({
          toolId: tool.toolId,
          name: tool.name,
          description: tool.description,
          frameId: tool.frameId,
          flags: tool.flags,
        });
      }
    }
    return {result: {tools}};
  }
}

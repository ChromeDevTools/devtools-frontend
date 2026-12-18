// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import type {JSONSchema7} from 'json-schema';

import * as Host from '../../../core/host/host.js';
import * as i18n from '../../../core/i18n/i18n.js';
import type * as Protocol from '../../../generated/protocol.js';
import type * as WebMCP from '../../web_mcp/web_mcp.js';

import {
  type BaseToolCapability,
  type DataHandlerResult,
  type DataTool,
  isOriginAllowedByLock,
  type OriginLockCapability,
  PermissionPrompt,
  type StepAction,
  type TargetCapability,
  type ToolArgs,
  ToolName,
} from './Tool.js';
import {resolveWebMcpModels} from './WebMcpUtils.js';

const lockedString = i18n.i18n.lockedString;

export interface GetWebMcpToolDetailsArgs extends ToolArgs {
  toolIds: string[];
}

export interface WebMcpRegistrationLocation {
  readonly url: string;
  readonly lineNumber: number;
  readonly columnNumber?: number;
  readonly functionName?: string;
}

export interface WebMcpToolDetails {
  readonly toolId: Protocol.WebMCP.ToolId;
  readonly name: string;
  readonly description: string;
  readonly frameId: Protocol.Page.FrameId;
  readonly frameUrl?: string;
  readonly flags: ReadonlyArray<keyof Protocol.WebMCP.Annotation>;
  readonly isDeclarative: boolean;
  readonly inputSchema: JSONSchema7;
  readonly outputSchema?: JSONSchema7;
  readonly registrationLocation?: WebMcpRegistrationLocation;
}

export interface GetWebMcpToolDetailsResult {
  readonly tools: readonly WebMcpToolDetails[];
  readonly notFoundToolIds?: readonly string[];
}

/**
 * Resolves a tool's registration stack trace to a 1-based source location,
 * omitting unknown column numbers and returning `undefined` on failure.
 */
async function resolveRegistrationLocation(tool: WebMCP.WebMCPModel.Tool):
    Promise<WebMcpRegistrationLocation|undefined> {
  if (!tool.stackTrace) {
    return undefined;
  }
  try {
    const stackTrace = await tool.stackTrace;
    for (const frame of stackTrace.syncFragment.frames) {
      const url = frame.uiSourceCode?.url() || frame.url;
      if (!url) {
        continue;
      }
      return {
        url,
        lineNumber: frame.line + 1,
        ...(frame.column >= 0 ? {columnNumber: frame.column + 1} : {}),
        ...(frame.name ? {functionName: frame.name} : {}),
      };
    }
    return undefined;
  } catch {
    // Stack trace resolution is best-effort; omit registrationLocation on failure.
    return undefined;
  }
}

export class GetWebMcpToolDetailsTool implements DataTool<GetWebMcpToolDetailsArgs, GetWebMcpToolDetailsResult,
                                                          BaseToolCapability&TargetCapability&OriginLockCapability> {
  readonly name: ToolName = ToolName.GET_WEBMCP_TOOL_DETAILS;
  readonly permissionPrompt: PermissionPrompt = PermissionPrompt.NEVER;
  readonly description: string =
      'Retrieves the input and output JSON schemas, registration type, frame URL, annotation flags, and registration source location for WebMCP tools.';

  readonly parameters: Host.AidaClient.FunctionObjectParam<keyof GetWebMcpToolDetailsArgs> = {
    type: Host.AidaClient.ParametersTypes.OBJECT,
    description: '',
    nullable: false,
    properties: {
      toolIds: {
        type: Host.AidaClient.ParametersTypes.ARRAY,
        description: 'One or more internal toolId values for the WebMCP tools to inspect.',
        items: {
          type: Host.AidaClient.ParametersTypes.STRING,
          description: 'An internal WebMCP toolId.',
        },
        nullable: false,
      },
    },
    required: ['toolIds'],
  };

  displayInfoFromArgs(args: GetWebMcpToolDetailsArgs): {
    title: string,
    action: StepAction,
  } {
    return {
      title: lockedString('Getting WebMCP tool details'),
      action: {kind: 'call', code: `getWebMcpToolDetails(${JSON.stringify(args?.toolIds ?? [])})`},
    };
  }

  /**
   * Resolves detailed metadata for the requested WebMCP tool IDs within the
   * primary page's target tree, reporting missing or cross-origin IDs uniformly
   * in `notFoundToolIds`.
   */
  async handler(
      args: GetWebMcpToolDetailsArgs,
      context: BaseToolCapability&TargetCapability&OriginLockCapability,
      ): Promise<DataHandlerResult<GetWebMcpToolDetailsResult>> {
    const uniqueToolIds = new Set(args?.toolIds?.filter(Boolean));
    if (uniqueToolIds.size === 0) {
      return {error: 'No tool IDs provided.'};
    }

    const resolved = await resolveWebMcpModels(context);
    if ('error' in resolved) {
      return resolved;
    }
    const {originLock, models} = resolved;

    const tools: WebMcpToolDetails[] = [];
    const notFoundToolIds: string[] = [];
    for (const toolId of uniqueToolIds) {
      let tool: WebMCP.WebMCPModel.Tool|undefined;
      for (const model of models) {
        tool = model.toolForId(toolId as Protocol.WebMCP.ToolId);
        if (tool) {
          break;
        }
      }
      if (!tool || !isOriginAllowedByLock(originLock, tool.securityOrigin())) {
        notFoundToolIds.push(toolId);
        continue;
      }
      const frame = tool.frame;
      const frameUrl =
          frame && frame.url && isOriginAllowedByLock(originLock, frame.securityOrigin()) ? frame.url : undefined;
      const outputSchema = tool.outputSchema;
      const registrationLocation = await resolveRegistrationLocation(tool);
      tools.push({
        toolId: tool.toolId,
        name: tool.name,
        description: tool.description,
        frameId: tool.frameId,
        ...(frameUrl !== undefined ? {frameUrl} : {}),
        flags: tool.flags,
        isDeclarative: tool.isDeclarative,
        inputSchema: tool.inputSchema,
        ...(outputSchema !== undefined ? {outputSchema} : {}),
        ...(registrationLocation !== undefined ? {registrationLocation} : {}),
      });
    }

    return {
      result: {
        tools,
        ...(notFoundToolIds.length > 0 ? {notFoundToolIds} : {}),
      },
    };
  }
}

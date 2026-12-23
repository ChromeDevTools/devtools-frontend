// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as Host from '../../../core/host/host.js';
import * as i18n from '../../../core/i18n/i18n.js';
import * as Protocol from '../../../generated/protocol.js';

import {
  type BaseToolCapability,
  type DataHandlerResult,
  type DataTool,
  isOriginAllowedByLock,
  MAX_FUNCTION_RESULT_BYTE_LENGTH,
  type OriginLockCapability,
  PermissionPrompt,
  type StepAction,
  type TargetCapability,
  type ToolArgs,
  ToolName,
} from './Tool.js';
import {
  type FormattedWebMcpResultFields,
  formatWebMcpResultFields,
  resolveWebMcpModels,
  truncateWebMcpField,
  type WebMcpToolCallStatus,
} from './WebMcpUtils.js';

export type {WebMcpToolCallStatus};

const lockedString = i18n.i18n.lockedString;

const MAX_RETURNED_CALLS = 50;

const VALID_STATUSES: ReadonlySet<string> = new Set<WebMcpToolCallStatus>([
  Protocol.WebMCP.InvocationStatus.Completed,
  Protocol.WebMCP.InvocationStatus.Error,
  Protocol.WebMCP.InvocationStatus.Canceled,
  'InProgress',
]);

export interface GetWebMcpToolCallsArgs extends ToolArgs {
  toolId?: string;
  status?: WebMcpToolCallStatus;
  invocationId?: string;
}

export interface WebMcpToolCallEntry extends FormattedWebMcpResultFields {
  readonly invocationId: string;
  readonly toolId: Protocol.WebMCP.ToolId;
  readonly toolName: string;
  readonly input: string;
}

export interface GetWebMcpToolCallsResult {
  readonly calls: readonly WebMcpToolCallEntry[];
  readonly totalMatchingCalls: number;
}

export class GetWebMcpToolCallsTool implements DataTool<GetWebMcpToolCallsArgs, GetWebMcpToolCallsResult,
                                                        BaseToolCapability&TargetCapability&OriginLockCapability> {
  readonly name: ToolName = ToolName.GET_WEBMCP_TOOL_CALLS;
  readonly permissionPrompt: PermissionPrompt = PermissionPrompt.NEVER;
  readonly description: string =
      'Retrieves recorded WebMCP tool invocations (newest first), including their status, input arguments, outputs, error messages, and symbolized error stack traces.';

  readonly parameters: Host.AidaClient.FunctionObjectParam<keyof GetWebMcpToolCallsArgs> = {
    type: Host.AidaClient.ParametersTypes.OBJECT,
    description: '',
    nullable: false,
    properties: {
      toolId: {
        type: Host.AidaClient.ParametersTypes.STRING,
        description: 'Filter calls by internal toolId.',
        nullable: true,
      },
      status: {
        type: Host.AidaClient.ParametersTypes.STRING,
        description: 'Filter by invocation status: Completed, Error, Canceled, or InProgress.',
        nullable: true,
      },
      invocationId: {
        type: Host.AidaClient.ParametersTypes.STRING,
        description: 'Filter calls by internal invocationId.',
        nullable: true,
      },
    },
    required: [],
  };

  displayInfoFromArgs(args?: GetWebMcpToolCallsArgs): {
    title: string,
    action: StepAction,
  } {
    return {
      title: lockedString('Getting WebMCP tool calls'),
      action: {kind: 'call', code: `getWebMcpToolCalls(${JSON.stringify(args ?? {})})`},
    };
  }

  /**
   * Lists recorded WebMCP tool calls within the primary page's target tree
   * that match the conversation's origin lock and optional filters, bounded by
   * `MAX_RETURNED_CALLS` and `MAX_FUNCTION_RESULT_BYTE_LENGTH`.
   */
  async handler(
      args: GetWebMcpToolCallsArgs,
      context: BaseToolCapability&TargetCapability&OriginLockCapability,
      ): Promise<DataHandlerResult<GetWebMcpToolCallsResult>> {
    const statusFilter = args?.status ?? undefined;
    if (statusFilter !== undefined && !VALID_STATUSES.has(statusFilter)) {
      return {error: 'Invalid status filter. Expected one of: Completed, Error, Canceled, InProgress.'};
    }

    const resolved = await resolveWebMcpModels(context);
    if ('error' in resolved) {
      return resolved;
    }
    const {originLock, models} = resolved;

    const matchingCalls = models.flatMap(model => model.toolCalls).filter(call => {
      if (!isOriginAllowedByLock(originLock, call.tool.securityOrigin())) {
        return false;
      }
      if (args?.toolId && call.tool.toolId !== args.toolId) {
        return false;
      }
      if (args?.invocationId && call.invocationId !== args.invocationId) {
        return false;
      }
      const status = call.result?.status ?? 'InProgress';
      if (statusFilter && status !== statusFilter) {
        return false;
      }
      return true;
    });

    const totalMatchingCalls = matchingCalls.length;
    let totalLength = JSON.stringify({calls: [], totalMatchingCalls}).length;
    const calls: WebMcpToolCallEntry[] = [];

    // Walk newest-first, stopping at whichever cap hits first (always keeping the newest call).
    for (const call of matchingCalls.reverse()) {
      if (calls.length >= MAX_RETURNED_CALLS) {
        break;
      }
      const entry: WebMcpToolCallEntry = {
        invocationId: call.invocationId,
        toolId: call.tool.toolId,
        toolName: call.tool.name,
        input: truncateWebMcpField(call.input),
        ...(await formatWebMcpResultFields(call.result)),
      };
      const entryLength = JSON.stringify(entry).length + (calls.length > 0 ? 1 : 0);
      if (calls.length > 0 && totalLength + entryLength > MAX_FUNCTION_RESULT_BYTE_LENGTH) {
        break;
      }
      calls.push(entry);
      totalLength += entryLength;
    }

    return {
      result: {
        calls,
        totalMatchingCalls,
      },
    };
  }
}

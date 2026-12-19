// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import * as Host from '../../../core/host/host.js';
import * as i18n from '../../../core/i18n/i18n.js';
import * as Platform from '../../../core/platform/platform.js';
import * as Bindings from '../../bindings/bindings.js';
import { isOriginAllowedByLock, MAX_FUNCTION_RESULT_BYTE_LENGTH, } from './Tool.js';
import { resolveWebMcpModels } from './WebMcpUtils.js';
const lockedString = i18n.i18n.lockedString;
const MAX_FIELD_CHAR_LENGTH = 4000;
const MAX_RETURNED_CALLS = 50;
const MAX_CAUSE_DEPTH = 3;
const VALID_STATUSES = new Set([
    "Completed" /* Protocol.WebMCP.InvocationStatus.Completed */,
    "Error" /* Protocol.WebMCP.InvocationStatus.Error */,
    "Canceled" /* Protocol.WebMCP.InvocationStatus.Canceled */,
    'InProgress',
]);
function truncate(value) {
    return value !== undefined ? Platform.StringUtilities.trimEndWithMaxLength(value, MAX_FIELD_CHAR_LENGTH) : undefined;
}
/**
 * Resolves and formats a symbolized error and its `cause` chain iteratively up
 * to `MAX_CAUSE_DEPTH` using 1-based frame locations, omitting unknown columns
 * and returning `undefined` on symbolization failure.
 */
async function formatSymbolizedError(result) {
    let current;
    try {
        current = await result.symbolizedError;
    }
    catch {
        // Error symbolization is best-effort; omit symbolizedError on failure.
        return undefined;
    }
    if (!current) {
        return undefined;
    }
    const sections = [];
    for (let depth = 0; current && depth <= MAX_CAUSE_DEPTH; depth++) {
        let section;
        if (current instanceof Bindings.SymbolizedError.SymbolizedErrorObject) {
            const lines = [current.message];
            for (const frame of current.stackTrace.syncFragment.frames) {
                const source = frame.uiSourceCode?.url() || frame.url || '<anonymous>';
                let location = source;
                if (frame.line >= 0) {
                    location =
                        frame.column >= 0 ? `${source}:${frame.line + 1}:${frame.column + 1}` : `${source}:${frame.line + 1}`;
                }
                lines.push(frame.name ? `    at ${frame.name} (${location})` : `    at ${location}`);
            }
            section = lines.join('\n');
        }
        else {
            section = current.errorStack;
        }
        sections.push(depth === 0 ? section : `Caused by: ${section}`);
        current = current.cause;
    }
    const formatted = sections.join('\n');
    return formatted ? truncate(formatted) : undefined;
}
export class GetWebMcpToolCallsTool {
    name = "getWebMcpToolCalls" /* ToolName.GET_WEBMCP_TOOL_CALLS */;
    permissionPrompt = "never" /* PermissionPrompt.NEVER */;
    description = 'Retrieves recorded WebMCP tool invocations (newest first), including their status, input arguments, outputs, error messages, and symbolized error stack traces.';
    parameters = {
        type: 6 /* Host.AidaClient.ParametersTypes.OBJECT */,
        description: '',
        nullable: false,
        properties: {
            toolId: {
                type: 1 /* Host.AidaClient.ParametersTypes.STRING */,
                description: 'Filter calls by internal toolId.',
                nullable: true,
            },
            status: {
                type: 1 /* Host.AidaClient.ParametersTypes.STRING */,
                description: 'Filter by invocation status: Completed, Error, Canceled, or InProgress.',
                nullable: true,
            },
        },
        required: [],
    };
    displayInfoFromArgs(args) {
        return {
            title: lockedString('Getting WebMCP tool calls'),
            action: { kind: 'call', code: `getWebMcpToolCalls(${JSON.stringify(args ?? {})})` },
        };
    }
    /**
     * Lists recorded WebMCP tool calls within the primary page's target tree
     * that match the conversation's origin lock and optional filters, bounded by
     * `MAX_RETURNED_CALLS` and `MAX_FUNCTION_RESULT_BYTE_LENGTH`.
     */
    async handler(args, context) {
        const statusFilter = args?.status ?? undefined;
        if (statusFilter !== undefined && !VALID_STATUSES.has(statusFilter)) {
            return { error: 'Invalid status filter. Expected one of: Completed, Error, Canceled, InProgress.' };
        }
        const resolved = await resolveWebMcpModels(context);
        if ('error' in resolved) {
            return resolved;
        }
        const { originLock, models } = resolved;
        const matchingCalls = models.flatMap(model => model.toolCalls).filter(call => {
            if (!isOriginAllowedByLock(originLock, call.tool.securityOrigin())) {
                return false;
            }
            if (args?.toolId && call.tool.toolId !== args.toolId) {
                return false;
            }
            const status = call.result?.status ?? 'InProgress';
            if (statusFilter && status !== statusFilter) {
                return false;
            }
            return true;
        });
        const totalMatchingCalls = matchingCalls.length;
        let totalLength = JSON.stringify({ calls: [], totalMatchingCalls }).length;
        const calls = [];
        // Walk newest-first, stopping at whichever cap hits first (always keeping the newest call).
        for (const call of matchingCalls.reverse()) {
            if (calls.length >= MAX_RETURNED_CALLS) {
                break;
            }
            const result = call.result;
            const rawOutput = result?.output;
            const serializedOutput = rawOutput === undefined ? undefined : (typeof rawOutput === 'string' ? rawOutput : JSON.stringify(rawOutput));
            const output = truncate(serializedOutput);
            const errorText = truncate(result?.errorText);
            const symbolizedError = result ? await formatSymbolizedError(result) : undefined;
            const entry = {
                toolId: call.tool.toolId,
                toolName: call.tool.name,
                status: result?.status ?? 'InProgress',
                input: Platform.StringUtilities.trimEndWithMaxLength(call.input, MAX_FIELD_CHAR_LENGTH),
                ...(output !== undefined ? { output } : {}),
                ...(errorText !== undefined ? { errorText } : {}),
                ...(symbolizedError !== undefined ? { symbolizedError } : {}),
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
//# sourceMappingURL=GetWebMcpToolCalls.js.map
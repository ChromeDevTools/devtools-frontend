// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import * as Host from '../../../core/host/host.js';
import * as i18n from '../../../core/i18n/i18n.js';
import { isOriginAllowedByLock, } from './Tool.js';
import { resolveWebMcpModels } from './WebMcpUtils.js';
const lockedString = i18n.i18n.lockedString;
/**
 * Resolves a tool's registration stack trace to a 1-based source location,
 * omitting unknown column numbers and returning `undefined` on failure.
 */
async function resolveRegistrationLocation(tool) {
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
                ...(frame.column >= 0 ? { columnNumber: frame.column + 1 } : {}),
                ...(frame.name ? { functionName: frame.name } : {}),
            };
        }
        return undefined;
    }
    catch {
        // Stack trace resolution is best-effort; omit registrationLocation on failure.
        return undefined;
    }
}
export class GetWebMcpToolDetailsTool {
    name = "getWebMcpToolDetails" /* ToolName.GET_WEBMCP_TOOL_DETAILS */;
    permissionPrompt = "never" /* PermissionPrompt.NEVER */;
    description = 'Retrieves the input and output JSON schemas, registration type, frame URL, annotation flags, and registration source location for WebMCP tools.';
    parameters = {
        type: 6 /* Host.AidaClient.ParametersTypes.OBJECT */,
        description: '',
        nullable: false,
        properties: {
            toolIds: {
                type: 5 /* Host.AidaClient.ParametersTypes.ARRAY */,
                description: 'One or more internal toolId values for the WebMCP tools to inspect.',
                items: {
                    type: 1 /* Host.AidaClient.ParametersTypes.STRING */,
                    description: 'An internal WebMCP toolId.',
                },
                nullable: false,
            },
        },
        required: ['toolIds'],
    };
    displayInfoFromArgs(args) {
        return {
            title: lockedString('Getting WebMCP tool details'),
            action: { kind: 'call', code: `getWebMcpToolDetails(${JSON.stringify(args?.toolIds ?? [])})` },
        };
    }
    /**
     * Resolves detailed metadata for the requested WebMCP tool IDs within the
     * primary page's target tree, reporting missing or cross-origin IDs uniformly
     * in `notFoundToolIds`.
     */
    async handler(args, context) {
        const uniqueToolIds = new Set(args?.toolIds?.filter(Boolean));
        if (uniqueToolIds.size === 0) {
            return { error: 'No tool IDs provided.' };
        }
        const resolved = await resolveWebMcpModels(context);
        if ('error' in resolved) {
            return resolved;
        }
        const { originLock, models } = resolved;
        const tools = [];
        const notFoundToolIds = [];
        for (const toolId of uniqueToolIds) {
            let tool;
            for (const model of models) {
                tool = model.toolForId(toolId);
                if (tool) {
                    break;
                }
            }
            if (!tool || !isOriginAllowedByLock(originLock, tool.securityOrigin())) {
                notFoundToolIds.push(toolId);
                continue;
            }
            const frame = tool.frame;
            const frameUrl = frame && frame.url && isOriginAllowedByLock(originLock, frame.securityOrigin()) ? frame.url : undefined;
            const outputSchema = tool.outputSchema;
            const registrationLocation = await resolveRegistrationLocation(tool);
            tools.push({
                toolId: tool.toolId,
                name: tool.name,
                description: tool.description,
                frameId: tool.frameId,
                ...(frameUrl !== undefined ? { frameUrl } : {}),
                flags: tool.flags,
                isDeclarative: tool.isDeclarative,
                inputSchema: tool.inputSchema,
                ...(outputSchema !== undefined ? { outputSchema } : {}),
                ...(registrationLocation !== undefined ? { registrationLocation } : {}),
            });
        }
        return {
            result: {
                tools,
                ...(notFoundToolIds.length > 0 ? { notFoundToolIds } : {}),
            },
        };
    }
}
//# sourceMappingURL=GetWebMcpToolDetails.js.map
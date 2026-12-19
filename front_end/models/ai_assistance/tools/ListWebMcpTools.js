// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import * as Host from '../../../core/host/host.js';
import * as i18n from '../../../core/i18n/i18n.js';
import { isOriginAllowedByLock, } from './Tool.js';
import { resolveWebMcpModels } from './WebMcpUtils.js';
const lockedString = i18n.i18n.lockedString;
export class ListWebMcpToolsTool {
    name = "listWebMcpTools" /* ToolName.LIST_WEBMCP_TOOLS */;
    permissionPrompt = "never" /* PermissionPrompt.NEVER */;
    description = 'Lists WebMCP tools currently registered on the inspected page for the conversation\'s origin, returning each tool\'s internal toolId, name, description, internal frameId, and annotation flags.';
    parameters = {
        type: 6 /* Host.AidaClient.ParametersTypes.OBJECT */,
        description: '',
        nullable: false,
        properties: {},
        required: [],
    };
    displayInfoFromArgs() {
        return {
            title: lockedString('Listing WebMCP tools'),
            action: { kind: 'call', code: 'listWebMcpTools()' },
        };
    }
    /**
     * Lists WebMCP tools registered within the primary page's target tree that
     * match the conversation's established origin lock.
     */
    async handler(_args, context) {
        const resolved = await resolveWebMcpModels(context);
        if ('error' in resolved) {
            return resolved;
        }
        const { originLock, models } = resolved;
        const tools = [];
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
        return { result: { tools } };
    }
}
//# sourceMappingURL=ListWebMcpTools.js.map
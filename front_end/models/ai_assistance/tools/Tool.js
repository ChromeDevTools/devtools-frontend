// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import * as Platform from '../../../core/platform/platform.js';
import * as SDK from '../../../core/sdk/sdk.js';
const CONTROL_AND_BIDI_CHARACTERS = /[\p{Cc}\p{Bidi_Control}]/gu;
const MAX_PAGE_TOOL_NAME_LENGTH = 128;
/**
 * Sanitizes a page-controlled tool name for display and Markdown export.
 *
 * Strips `\p{Cc}` control characters and `\p{Bidi_Control}` directional
 * controls first, then caps the result at 128 UTF-16 code units with
 * `Platform.StringUtilities.truncateToCodeUnitLength` and a trailing `'…'`.
 */
export function sanitizePageToolName(name) {
    const cleaned = name.replace(CONTROL_AND_BIDI_CHARACTERS, '');
    return cleaned.length <= MAX_PAGE_TOOL_NAME_LENGTH ?
        cleaned :
        Platform.StringUtilities.truncateToCodeUnitLength(cleaned, MAX_PAGE_TOOL_NAME_LENGTH - 1) + '…';
}
/**
 * Checks whether a target origin matches the established conversation origin lock.
 * Returns `false` if the lock is not established, either origin is opaque, or the
 * target origin does not match the established origin.
 */
export function isOriginAllowedByLock(originLock, targetOrigin) {
    if (originLock.status !== 'ESTABLISHED_ORIGIN') {
        return false;
    }
    if (originLock.origin.isOpaque()) {
        return false;
    }
    if (!targetOrigin || targetOrigin.isOpaque()) {
        return false;
    }
    return targetOrigin.isSameOriginWith(originLock.origin);
}
/**
 * Resolves the conversation's established origin from the origin lock state.
 * Returns an error object if origin access is blocked by navigation, the lock
 * is uninitialized, or the established origin is opaque.
 */
export function resolveOriginFromLock(originLock) {
    if (originLock.status === 'BLOCKED_BY_NAVIGATION') {
        return { error: 'Cross-origin access blocked due to navigation.' };
    }
    if (originLock.status === 'UNINITIALIZED') {
        return { error: 'No origin established for this conversation.' };
    }
    if (originLock.origin.isOpaque()) {
        return { error: 'No origin available or not allowed.' };
    }
    return { origin: originLock.origin };
}
/**
 * Resolves the security origin of a live page target.
 *
 * Prefers `mainFrame.securityOrigin()` over `target.inspectedSecurityOrigin()` so
 * CSP-sandboxed HTTP(S) frames remain opaque. For local `file://` URLs, Chromium
 * CDP reports `framePayload.securityOrigin` as `'file://'` (which parses as opaque),
 * so path-scoped `file://` origins are derived from `mainFrame.url` instead.
 */
export function resolveTargetSecurityOrigin(target) {
    const mainFrame = target.model(SDK.ResourceTreeModel.ResourceTreeModel)?.mainFrame;
    if (!mainFrame) {
        return target.inspectedSecurityOrigin();
    }
    const urlOrigin = mainFrame.url ? SDK.SecurityOrigin.SecurityOrigin.create(mainFrame.url) : null;
    return urlOrigin?.isFile() ? urlOrigin : mainFrame.securityOrigin();
}
/**
 * Validates that the conversation has an established, non-imported origin lock and
 * that a live primary page target exists matching that origin.
 */
export function resolveLiveTargetForOriginLock(capabilities, actionDescription) {
    const originLock = capabilities.getOriginLock();
    const originResult = resolveOriginFromLock(originLock);
    if ('error' in originResult) {
        return originResult;
    }
    if (originResult.origin.isImported()) {
        return { error: `Error: Cannot ${actionDescription} on an imported file.` };
    }
    const target = capabilities.getTarget();
    if (!target) {
        return { error: `Error: Cannot ${actionDescription} because no active page target was found.` };
    }
    if (!isOriginAllowedByLock(originLock, resolveTargetSecurityOrigin(target))) {
        return { error: `Error: Cannot ${actionDescription} on a cross-origin page.` };
    }
    return { target };
}
// The maximum size (in bytes) of a function execution result.
// Approximately 16k tokens at ~4 characters per token, designed to limit
// result sizes to prevent overloading the LLM's context window.
export const MAX_FUNCTION_RESULT_BYTE_LENGTH = 16384 * 4;
export var ToolName;
(function (ToolName) {
    ToolName["EXECUTE_JAVASCRIPT"] = "executeJavaScript";
    ToolName["GET_STYLES"] = "getStyles";
    ToolName["LIST_NETWORK_REQUESTS"] = "listNetworkRequests";
    ToolName["GET_NETWORK_REQUEST_DETAILS"] = "getNetworkRequestDetails";
    ToolName["GET_LIGHTHOUSE_AUDITS"] = "getLighthouseAudits";
    ToolName["RESOLVE_DEVTOOLS_NODE_PATH"] = "resolveDevtoolsNodePath";
    ToolName["GET_ELEMENT_ACCESSIBILITY_DETAILS"] = "getElementAccessibilityDetails";
    ToolName["RECORD_PERFORMANCE_TRACE"] = "recordPerformanceTrace";
    ToolName["LIST_PAGE_ORIGINS"] = "listPageOrigins";
    ToolName["LIST_STORAGE_KEYS"] = "listStorageKeys";
    ToolName["GET_STORAGE_VALUES"] = "getStorageValues";
    ToolName["LIST_COOKIES"] = "listCookies";
    ToolName["GET_COOKIE_VALUES"] = "getCookieValues";
    ToolName["GET_TRACE_EVENT_BY_KEY"] = "getTraceEventByKey";
    ToolName["SELECT_TRACE_EVENT_BY_KEY"] = "selectTraceEventByKey";
    ToolName["LIST_SOURCES"] = "listSources";
    ToolName["GET_SOURCE_CONTENT"] = "getSourceContent";
    ToolName["SEARCH_IN_SOURCES"] = "searchInSources";
    ToolName["GET_TRACE_MAIN_THREAD_SUMMARY"] = "getTraceMainThreadSummary";
    ToolName["GET_TRACE_NETWORK_SUMMARY"] = "getTraceNetworkSummary";
    ToolName["RUN_LIGHTHOUSE"] = "runLighthouse";
    ToolName["GET_DETAILED_CALL_TREE"] = "getDetailedCallTree";
    ToolName["GET_TRACE_FUNCTION_CODE"] = "getTraceFunctionCode";
    ToolName["GET_TRACE_RESOURCE_CONTENT"] = "getTraceResourceContent";
    ToolName["GET_INSIGHT_DETAILS"] = "getInsightDetails";
    ToolName["GET_STORAGE_BREAKDOWN"] = "getStorageBreakdown";
    ToolName["SET_ELEMENT_STYLES"] = "setElementStyles";
    ToolName["LIST_WEBMCP_TOOLS"] = "listWebMcpTools";
    ToolName["GET_WEBMCP_TOOL_DETAILS"] = "getWebMcpToolDetails";
    ToolName["GET_WEBMCP_TOOL_CALLS"] = "getWebMcpToolCalls";
})(ToolName || (ToolName = {}));
/**
 * Choices the permission prompt offers when a tool asks for approval.
 *
 * The tool still decides whether a given call needs approval by returning a
 * `ToolApprovalResult`. This enum decides what the user can choose and whether
 * a stored "always allow" decision can skip the prompt.
 */
export var PermissionPrompt;
(function (PermissionPrompt) {
    /**
     * No permission prompt is shown. Should be used for tools which don't require
     * user permission to run.
     */
    PermissionPrompt["NEVER"] = "never";
    /**
     * The prompt offers: Skip / Allow Once.
     * A stored "always allow" decision is ignored, so the user is asked on every call.
     */
    PermissionPrompt["ALLOW_ONCE"] = "allow-once";
    /**
     * The prompt offers: Skip / Always Allow / Allow Once.
     * If the user previously chose "always allow" for this tool, the prompt is skipped.
     */
    PermissionPrompt["ALLOW_ONCE_OR_ALWAYS"] = "allow-once-or-always";
})(PermissionPrompt || (PermissionPrompt = {}));
/**
 * The user's answer to a permission prompt.
 */
export var PermissionDecision;
(function (PermissionDecision) {
    /**
     * Don't call the tool.
     */
    PermissionDecision["REJECT"] = "reject";
    /**
     * Allow to call the tool.
     */
    PermissionDecision["ALLOW_ONCE"] = "allow-once";
    /**
     * Allow to call the tool, and the tool is added to the allowed tools list so
     * future calls do not prompt. Only offered for `PermissionPrompt.ALLOW_ONCE_OR_ALWAYS`.
     */
    PermissionDecision["ALLOW_ALWAYS"] = "allow-always";
})(PermissionDecision || (PermissionDecision = {}));
export var ToolAnnotation;
(function (ToolAnnotation) {
    ToolAnnotation["REDACT_FROM_HISTORY"] = "redact-from-history";
})(ToolAnnotation || (ToolAnnotation = {}));
//# sourceMappingURL=Tool.js.map
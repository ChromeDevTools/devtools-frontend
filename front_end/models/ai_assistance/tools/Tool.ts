// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import type * as Host from '../../../core/host/host.js';
import * as Platform from '../../../core/platform/platform.js';
import * as SDK from '../../../core/sdk/sdk.js';
import type * as LHModel from '../../lighthouse/lighthouse.js';
import type * as Trace from '../../trace/trace.js';
import type {AiWidget, ConversationContext, FunctionHandlerOptions} from '../agents/AiAgent.js';
import type {executeJsCode} from '../agents/ExecuteJavascript.js';
import type {ChangeManager} from '../ChangeManager.js';
import type {PerformanceTraceContext} from '../contexts/PerformanceTraceContext.js';

/**
 * Action payload for a call to a page-defined tool.
 */
export interface PageToolAction {
  kind: 'page-tool';
  /** Tool name chosen by the inspected page (untrusted). */
  name: string;
  /** Serialized security origin of the frame that registered the tool. */
  origin: string;
  /** JSON text of the arguments the tool sends, supplied by the model. */
  argumentsJson: string;
}

/**
 * Structured representation of a tool call's displayed action:
 * - `'call'`: Readable form of the tool call (for example
 *   `getInsightDetails('NAVIGATION_0', 'LCPBreakdown')`), never executed and
 *   hidden in NLI permission prompts.
 * - `'javascript'`: Exact JavaScript the tool runs in the page, shown in both
 *   approval prompts.
 * - `'page-tool'`: Call to a page-defined tool, shown with a sanitized name,
 *   origin, and JSON arguments in both approval prompts.
 */
export type StepAction = {
  kind: 'call',
  code: string,
}|{
  kind: 'javascript',
  code: string,
}|PageToolAction;

const CONTROL_AND_BIDI_CHARACTERS = /[\p{Cc}\p{Bidi_Control}]/gu;
const MAX_PAGE_TOOL_NAME_LENGTH = 128;

/**
 * Sanitizes a page-controlled tool name for display and Markdown export.
 *
 * Strips `\p{Cc}` control characters and `\p{Bidi_Control}` directional
 * controls first, then caps the result at 128 UTF-16 code units with
 * `Platform.StringUtilities.truncateToCodeUnitLength` and a trailing `'…'`.
 */
export function sanitizePageToolName(name: string): string {
  const cleaned = name.replace(CONTROL_AND_BIDI_CHARACTERS, '');
  return cleaned.length <= MAX_PAGE_TOOL_NAME_LENGTH ?
      cleaned :
      Platform.StringUtilities.truncateToCodeUnitLength(cleaned, MAX_PAGE_TOOL_NAME_LENGTH - 1) + '…';
}

/**
 * Result indicating an error occurred during tool execution.
 */
export interface ToolErrorResult {
  error: string;
}

/**
 * Result indicating user approval is required before running the tool.
 */
export interface ToolApprovalResult {
  requiresApproval: true;
  /**
   * Text for the approval prompt. The prompt parses backtick code spans in it,
   * so text that the page fully controls, such as a tool name, must go in a
   * `'page-tool'` `action`.
   */
  description: string|null;
  /**
   * Overrides any action from `displayInfoFromArgs` for the approval prompt
   * and walkthrough step.
   */
  action?: StepAction;
}

/**
 * Result produced by a DataTool (`DataTool`). Contains a structured data payload (`result`)
 * returned to answer the AI query without altering the conversation's active focus target.
 * May optionally include UI widgets to render in the panel.
 */
export interface ToolDataResult<DataType> {
  result: DataType;
  widgets?: AiWidget[];
  /**
   * Skills newly activated by this tool execution. Used to emit UI telemetry.
   */
  loadedSkills?: string[];
}

/**
 * Result produced by a ContextTool (`ContextTool`). Switches or introduces a new active focal entity
 * (`context`) into the conversation session (e.g., attaching a performance trace or selecting a DOM node)
 * along with a human-readable `description` explaining the context switch and optional UI widgets.
 */
export interface ToolContextResult<ContextType = unknown> {
  context: ConversationContext<ContextType>;
  description: string;
  widgets?: AiWidget[];
}

/**
 * Union for tools that produce data output (`DataTool`).
 */
export type DataHandlerResult<DataType> = ToolDataResult<DataType>|ToolApprovalResult|ToolErrorResult;

/**
 * Union for tools that switch or return conversation context (`ContextTool`).
 */
export type ContextHandlerResult<ContextType = unknown> =
    ToolContextResult<ContextType>|ToolApprovalResult|ToolErrorResult;

/**
 * Base capability interface for all tool contexts.
 * This interface is intentionally empty: tools must explicitly declare any
 * capabilities they require (e.g. `TargetCapability`, `PerformanceTraceCapability`)
 * rather than relying on implicitly provided context.
 */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface BaseToolCapability {}

/**
 * Capability for tools that need to execute JavaScript code on the inspected page.
 */
export interface PageExecutionCapability {
  /**
   * Function to execute JavaScript code in the page context.
   */
  execJs: typeof executeJsCode;

  /**
   * Returns the DOM node that acts as the execution context (i.e. `$0` inside the execution context)
   * for running JavaScript.
   */
  getExecutionContextNode(): SDK.DOMModel.DOMNode|null;
}

/**
 * Capability for tools that need to manage and apply style mutations to the page.
 */
export interface StyleMutationCapability {
  /**
   * The change manager for tracking and applying style changes.
   */
  changeManager: ChangeManager;

  /**
   * Creates an extension scope for applying V1 page-injected style changes,
   * ensuring it is uninstalled when done. Omitted in V2 where style changes
   * go through `SetElementStylesTool` directly.
   */
  createExtensionScope?: (changes: ChangeManager) => {
    install(): Promise<void>,
    uninstall(): Promise<void>,
  };
}

/**
 * Capability for tools that need access to the current SDK Target of the inspected page.
 */
export interface TargetCapability {
  /**
   * Returns the primary SDK Target for the inspected page.
   *
   * WARNING: This method does not perform a security origin check. When a conversation
   * is locked to an iframe or subframe origin, this still returns the primary page target
   * so tools can resolve DOM nodes and frame hierarchies across frames.
   *
   * Tools that consume this target must independently validate the security origin of
   * any resolved entities (e.g. via `node.securityOrigin()`) against `getOriginLock()`.
   */
  getTarget(): SDK.Target.Target|null;
}

/**
 * Origin-locking state for AI Assistance:
 * - `ESTABLISHED_ORIGIN`: The conversation is bound to a specific origin. Operations are
 *   limited to this origin.
 * - `BLOCKED_BY_NAVIGATION`: An unapproved cross-origin navigation occurred during the
 *   active run. Origin-restricted operations are blocked and must return an error.
 * - `UNINITIALIZED`: No origin lock has been established yet. Operations requiring a locked
 *   origin must return an error.
 */
export type OriginLockState = {
  status: 'ESTABLISHED_ORIGIN',
  origin: SDK.SecurityOrigin.SecurityOrigin,
}|{
  status: 'BLOCKED_BY_NAVIGATION',
}|{
  status: 'UNINITIALIZED',
};

/**
 * Capability for tools that enforce conversation origin boundaries.
 */
export interface OriginLockCapability {
  /**
   * Returns the current origin-locking state for the active conversation.
   */
  getOriginLock(): OriginLockState;
}

/**
 * Checks whether a target origin matches the established conversation origin lock.
 * Returns `false` if the lock is not established, either origin is opaque, or the
 * target origin does not match the established origin.
 */
export function isOriginAllowedByLock(
    originLock: OriginLockState,
    targetOrigin: SDK.SecurityOrigin.SecurityOrigin|null|undefined,
    ): boolean {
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
export function resolveOriginFromLock(
    originLock: OriginLockState,
    ): {origin: SDK.SecurityOrigin.SecurityOrigin}|{
  error: string,
}
{
  if (originLock.status === 'BLOCKED_BY_NAVIGATION') {
    return {error: 'Cross-origin access blocked due to navigation.'};
  }
  if (originLock.status === 'UNINITIALIZED') {
    return {error: 'No origin established for this conversation.'};
  }
  if (originLock.origin.isOpaque()) {
    return {error: 'No origin available or not allowed.'};
  }
  return {origin: originLock.origin};
}

/**
 * Resolves the security origin of a live page target.
 *
 * Prefers `mainFrame.securityOrigin()` over `target.inspectedSecurityOrigin()` so
 * CSP-sandboxed HTTP(S) frames remain opaque. For local `file://` URLs, Chromium
 * CDP reports `framePayload.securityOrigin` as `'file://'` (which parses as opaque),
 * so path-scoped `file://` origins are derived from `mainFrame.url` instead.
 */
export function resolveTargetSecurityOrigin(target: SDK.Target.Target): SDK.SecurityOrigin.SecurityOrigin {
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
export function resolveLiveTargetForOriginLock(
    capabilities: TargetCapability&OriginLockCapability,
    actionDescription: string,
    ): {target: SDK.Target.Target}|ToolErrorResult {
  const originLock = capabilities.getOriginLock();
  const originResult = resolveOriginFromLock(originLock);
  if ('error' in originResult) {
    return originResult;
  }
  if (originResult.origin.isImported()) {
    return {error: `Error: Cannot ${actionDescription} on an imported file.`};
  }
  const target = capabilities.getTarget();
  if (!target) {
    return {error: `Error: Cannot ${actionDescription} because no active page target was found.`};
  }
  if (!isOriginAllowedByLock(originLock, resolveTargetSecurityOrigin(target))) {
    return {error: `Error: Cannot ${actionDescription} on a cross-origin page.`};
  }
  return {target};
}

/**
 * Capability for tools that need to inspect an active Lighthouse report from context.
 */
export interface LighthouseReportCapability {
  getLighthouseReport(): LHModel.ReporterTypes.ReportJSON|null;
}

/**
 * Capability for tools that trigger new Lighthouse audit runs.
 */
export interface LighthouseRecordingCapability {
  runLighthouse(overrides?: LHModel.RunTypes.RunOverrides): Promise<LHModel.RunTypes.RunResult>;
}

/**
 * Capability for tools that need access to the active performance trace context.
 */
export interface PerformanceTraceCapability {
  getPerformanceTraceContext(): PerformanceTraceContext|null;
}

/**
 * Capability for tools that need to record performance traces.
 */
export interface PerformanceRecordingCapability {
  performanceRecordAndReload?: () => Promise<Trace.TraceModel.ParsedTrace>;
}

/**
 * Unified context interface providing all capabilities available in the project.
 * Used by the agent to pass a complete context to any tool type-safely.
 */
export type AllToolsCapabilities = BaseToolCapability&PageExecutionCapability&StyleMutationCapability&TargetCapability&
    OriginLockCapability&LighthouseReportCapability&LighthouseRecordingCapability&PerformanceRecordingCapability&
    PerformanceTraceCapability&ServerLoggingCapability;

/**
 * Base argument type for AI Tools.
 */
export type ToolArgs = Record<string, unknown>;

// The maximum size (in bytes) of a function execution result.
// Approximately 16k tokens at ~4 characters per token, designed to limit
// result sizes to prevent overloading the LLM's context window.
export const MAX_FUNCTION_RESULT_BYTE_LENGTH: number = 16384 * 4;

export const enum ToolName {
  EXECUTE_JAVASCRIPT = 'executeJavaScript',
  GET_STYLES = 'getStyles',
  LIST_NETWORK_REQUESTS = 'listNetworkRequests',
  GET_NETWORK_REQUEST_DETAILS = 'getNetworkRequestDetails',
  GET_LIGHTHOUSE_AUDITS = 'getLighthouseAudits',
  RESOLVE_DEVTOOLS_NODE_PATH = 'resolveDevtoolsNodePath',
  GET_ELEMENT_ACCESSIBILITY_DETAILS = 'getElementAccessibilityDetails',
  RECORD_PERFORMANCE_TRACE = 'recordPerformanceTrace',
  LIST_PAGE_ORIGINS = 'listPageOrigins',
  LIST_STORAGE_KEYS = 'listStorageKeys',
  GET_STORAGE_VALUES = 'getStorageValues',
  LIST_COOKIES = 'listCookies',
  GET_COOKIE_VALUES = 'getCookieValues',
  GET_TRACE_EVENT_BY_KEY = 'getTraceEventByKey',
  SELECT_TRACE_EVENT_BY_KEY = 'selectTraceEventByKey',
  LIST_SOURCES = 'listSources',
  GET_SOURCE_CONTENT = 'getSourceContent',
  SEARCH_IN_SOURCES = 'searchInSources',
  GET_TRACE_MAIN_THREAD_SUMMARY = 'getTraceMainThreadSummary',
  GET_TRACE_NETWORK_SUMMARY = 'getTraceNetworkSummary',
  RUN_LIGHTHOUSE = 'runLighthouse',
  GET_DETAILED_CALL_TREE = 'getDetailedCallTree',
  GET_TRACE_FUNCTION_CODE = 'getTraceFunctionCode',
  GET_TRACE_RESOURCE_CONTENT = 'getTraceResourceContent',
  GET_INSIGHT_DETAILS = 'getInsightDetails',
  GET_STORAGE_BREAKDOWN = 'getStorageBreakdown',
  SET_ELEMENT_STYLES = 'setElementStyles',
  LIST_WEBMCP_TOOLS = 'listWebMcpTools',
  GET_WEBMCP_TOOL_DETAILS = 'getWebMcpToolDetails',
  GET_WEBMCP_TOOL_CALLS = 'getWebMcpToolCalls',
}

/**
 * Choices the permission prompt offers when a tool asks for approval.
 *
 * The tool still decides whether a given call needs approval by returning a
 * `ToolApprovalResult`. This enum decides what the user can choose and whether
 * a stored "always allow" decision can skip the prompt.
 */
export const enum PermissionPrompt {
  /**
   * No permission prompt is shown. Should be used for tools which don't require
   * user permission to run.
   */
  NEVER = 'never',
  /**
   * The prompt offers: Skip / Allow Once.
   * A stored "always allow" decision is ignored, so the user is asked on every call.
   */
  ALLOW_ONCE = 'allow-once',
  /**
   * The prompt offers: Skip / Always Allow / Allow Once.
   * If the user previously chose "always allow" for this tool, the prompt is skipped.
   */
  ALLOW_ONCE_OR_ALWAYS = 'allow-once-or-always',
}

/**
 * The user's answer to a permission prompt.
 */
export const enum PermissionDecision {
  /**
   * Don't call the tool.
   */
  REJECT = 'reject',
  /**
   * Allow to call the tool.
   */
  ALLOW_ONCE = 'allow-once',
  /**
   * Allow to call the tool, and the tool is added to the allowed tools list so
   * future calls do not prompt. Only offered for `PermissionPrompt.ALLOW_ONCE_OR_ALWAYS`.
   */
  ALLOW_ALWAYS = 'allow-always',
}

/**
 * Base metadata interface for a Tool.
 * Provides parameter schema and display info formatting for tool argument types.
 *
 * @template ArgsType The expected object schema for tool arguments. Defaults to `ToolArgs`.
 */
export interface BaseTool<ArgsType extends ToolArgs = ToolArgs> {
  readonly name: ToolName;
  readonly description: string;
  /**
   * The permission prompt shown when this tool returns a `ToolApprovalResult`.
   */
  readonly permissionPrompt: PermissionPrompt;
  /**
   * Title of the permission prompt, e.g. "Allow reading cookie values?".
   * Required for tools that require user permission to run.
   */
  readonly permissionTitle?: string;
  /**
   * Short user-facing name of the tool, e.g. "Read cookie values".
   * Shown in the "Allowed tools" list in Settings.
   * Required for tools that require user permission to run.
   */
  readonly displayName?: string;
  /**
   * JSON schema representing the parameters this tool accepts.
   */
  readonly parameters: Host.AidaClient.FunctionObjectParam<keyof ArgsType>;
  /**
   * Converts the tool arguments into the text the UI shows for a call to
   * this tool. The agent calls it before the tool runs.
   *
   * - `title`: the step heading, sent as `TITLE`.
   * - `thought`: optional explanation shown in the step, sent as `THOUGHT`.
   * - `action`: the action shown in the step and approval prompts, sent as
   *   `ACTION.action`. A plain string is normalized to `{kind: 'call', code}`
   *   (a readable form of the call, for example
   *   `getInsightDetails('NAVIGATION_0', 'LCPBreakdown')`, that is never
   *   executed). Tools that run JavaScript in the page return
   *   `{kind: 'javascript', code}`.
   * - `suggestions`: `AiAgent` does not use this field.
   */
  readonly displayInfoFromArgs?: (
      args: ArgsType,
      ) => {
    title?: string, thought?: string, action?: string|StepAction, suggestions?: [string, ...string[]],
  };
  readonly annotations?: ToolAnnotation[];
}

/**
 * Generic tool interface for tools that process inputs and return structured data results.
 *
 * @template ArgsType The expected object schema for tool arguments.
 * @template ReturnType The concrete type of data payload returned in the result.
 * @template CapabilitiesType The capabilities interface required by this tool. Defaults to `BaseToolCapability`.
 */
export interface DataTool<
    ArgsType extends ToolArgs = ToolArgs,
    ReturnType = unknown,
    CapabilitiesType extends BaseToolCapability = BaseToolCapability,
    > extends BaseTool<ArgsType> {
  /**
   * The implementation function called when the AI invokes this tool.
   *
   * @param args The arguments provided by the AI model matching the tool's parameter schema.
   * @param capabilities The context object providing the capabilities requested by `CapabilitiesType`.
   * @param options Additional runtime options for the handler execution.
   */
  handler(
      args: ArgsType,
      capabilities: CapabilitiesType,
      options?: FunctionHandlerOptions,
      ): Promise<DataHandlerResult<ReturnType>>;
}

/**
 * Generic tool interface for tools that yield a new `ConversationContext` rather than plain data.
 *
 * @template ArgsType The expected object schema for tool arguments.
 * @template ContextClass The concrete item type wrapped by the returned `ConversationContext`.
 * @template CapabilitiesType The capabilities interface required by this tool. Defaults to `BaseToolCapability`.
 */
export interface ContextTool<
    ArgsType extends ToolArgs = ToolArgs,
    ContextClass = unknown,
    CapabilitiesType extends BaseToolCapability = BaseToolCapability,
    > extends BaseTool<ArgsType> {
  /**
   * The implementation function called when the AI invokes this tool.
   *
   * @param args The arguments provided by the AI model matching the tool's parameter schema.
   * @param capabilities The context object providing the capabilities requested by `CapabilitiesType`.
   * @param options Additional runtime options for the handler execution.
   */
  handler(
      args: ArgsType,
      capabilities: CapabilitiesType,
      options?: FunctionHandlerOptions,
      ): Promise<ContextHandlerResult<ContextClass>>;
}

/**
 * Represents any AI Assistance tool: either a `DataTool` (returns data/widgets) or a `ContextTool` (switches active context).
 */
export type Tool<
    ArgsType extends ToolArgs = ToolArgs,
    ReturnType = unknown,
    CapabilitiesType extends BaseToolCapability = BaseToolCapability,
    > = DataTool<ArgsType, ReturnType, CapabilitiesType>|ContextTool<ArgsType, ReturnType, CapabilitiesType>;

/**
 * Capability provided to tools that handle sensitive user data (e.g. cookies or storage values).
 * Calling `disableLogging()` irreversibly disables server-side logging for the remainder of
 * the conversation session to prevent sensitive data from being logged on future turns.
 */
export interface ServerLoggingCapability {
  disableLogging(): void;
}

export const enum ToolAnnotation {
  REDACT_FROM_HISTORY = 'redact-from-history',
}

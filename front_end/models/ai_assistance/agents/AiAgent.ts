// Copyright 2024 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as Host from '../../../core/host/host.js';
import * as Platform from '../../../core/platform/platform.js';
import * as Root from '../../../core/root/root.js';
import * as SDK from '../../../core/sdk/sdk.js';
import type * as TextUtils from '../../../core/text_utils/text_utils.js';
import type * as Protocol from '../../../generated/protocol.js';
import * as AiUtils from '../../ai-utils/ai-utils.js';
import type * as LHModel from '../../lighthouse/lighthouse.js';
import type * as Trace from '../../trace/trace.js';
import type * as Workspace from '../../workspace/workspace.js';
import type {AlwaysAllowedTools} from '../AlwaysAllowedTools.js';
import {dispatchAiAssistanceDoneEvent} from '../DOMHelpers.js';
import {
  type ContextHandlerResult,
  type DataHandlerResult,
  PermissionDecision,
  PermissionPrompt,
  type StepAction,
  type ToolName,
} from '../tools/Tool.js';

const {debugLog, isDebugMode} = AiUtils.Debug;

type UrlString = Platform.DevToolsPath.UrlString;
const MAX_SUGGESTION_LENGTH = 200;
export const SUGGEST_FOLLOW_UPS_FUNCTION_NAME = 'suggestFollowUps';
const SUGGEST_FOLLOW_UPS_RECORDED_RESULT = 'Suggestions recorded.';
const SUGGEST_FOLLOW_UPS_MISSING_TEXT_RESULT =
    'Suggestions recorded, but your response text was empty. Provide your final Markdown answer to the user now.';
const SUGGEST_FOLLOW_UPS_PREMATURE_RESULT =
    'Ignored: call suggestFollowUps only in the final response after all other tool calls complete.';

/**
 * The types of event in the response stream that `AiConversation#run()`
 * yields to the AI assistance panel. The same events, minus a few, are saved
 * as the conversation history and replayed when a saved conversation opens.
 *
 * ## Order of events in one run
 *
 * ```
 * USER_QUERY                    (AiConversation, first run of a query only)
 * CONTEXT*                      (agent's handleContextDetails())
 * repeated for each model request, up to MAX_STEPS:
 *   QUERYING
 *   one of:
 *     ANSWER (complete: false)*, ANSWER (complete: true)   text-only reply; the run ends
 *     ANSWER (complete: false)*, [ANSWER (complete: true)],
 *       <tool call events>+                                one or more function calls, optionally with text
 *     ERROR                                                the run ends
 * if step MAX_STEPS ran tool calls (final tool-free step):
 *   QUERYING
 *   one of:
 *     ANSWER (complete: false)*, ANSWER (complete: true)
 *     [ANSWER (complete: false)*,] ERROR (MAX_STEPS | ABORT | BLOCK)
 * ```
 *
 * When a model response contains several function calls,
 * `AiAgent#runFunctionCalls()` runs them one after another, so each call's
 * events finish before the next call's events start. A denied call does not
 * stop the calls after it, and neither does a failed call: an unknown tool
 * name or an error thrown by the handler becomes an error result for that
 * call.
 *
 * An `ERROR` can also follow the tool call events, for example when the user
 * aborts or the page navigates cross-origin. The remaining calls in that model
 * response do not run after an abort or a cross-origin navigation. If step
 * `MAX_STEPS` still requests tool calls, `AiAgent` executes them and issues
 * one final tool-free request; it yields `ERROR` with `ErrorType.MAX_STEPS`
 * only if that last request fails (other than abort or block) or returns no
 * usable text.
 *
 * ## Events for one tool call
 *
 * `AiAgent#callFunction()` yields these. All events for one call carry the
 * same `callId`. The `suggestFollowUps` function never yields tool call UI
 * events (`TITLE`, `THOUGHT`, `ACTION`).
 *
 * ```
 * TITLE?, THOUGHT?              from the tool's displayInfoFromArgs()
 * if the tool needs approval:
 *   ACTION {code}               code only, shown above the approval prompt;
 *                               skipped if displayInfoFromArgs() has no action
 *   SIDE_EFFECT                 the panel shows the prompt and calls confirm()
 *   if denied: ACTION {code, output, canceled: true}, and the call ends
 * ACTION {code, output, widgets, toolName}   result or error
 * ```
 *
 * If the tool switches context instead of returning a result, there is no
 * result `ACTION`. `AiAgent#runFunctionCalls()` yields `CONTEXT_CHANGE` and
 * the run ends, and `AiConversation` starts a new run with the agent for the
 * new context. The remaining calls in that model response do not run.
 *
 * ## Model history for function calls
 *
 * Model history is sent to the model, separate from the saved history below.
 * `AiAgent` records non-empty text and `functionCall` parts in one `MODEL`
 * turn, followed by matching `ROLE_UNSPECIFIED` `functionResponse` parts in
 * order:
 * - Standard tools: `AiAgent#runFunctionCalls()` executes each handler and
 *   records its result or error.
 * - Denied calls: When approval is rejected, `AiAgent#callFunction()` returns
 *   `{denied: string}` stating that the call did not run and instructing the
 *   model not to retry, keeping user rejections distinct from `{error}` tool
 *   failures in logs.
 * - Context changes: `AiAgent#contextChangeResponses()` gives the switching
 *   call its description and each remaining call a `"Not executed"` response.
 * - `suggestFollowUps` with final text: `AiAgent#handleFinalResponse()`
 *   records the answer and all `suggestFollowUps` calls verbatim, plus
 *   matching synthetic `"Suggestions recorded."` responses.
 * - `suggestFollowUps` alone with empty text: `AiAgent#run()` retains valid
 *   suggestions for the run, and `AiAgent#runFunctionCalls()` requests the
 *   final Markdown answer. When the run ends, `AiAgent#handleFinalResponse()`
 *   removes the empty-text call and its response from history and records the
 *   call with the answer instead, so the model does not repeat the empty-text
 *   call in later turns.
 * - `suggestFollowUps` alongside other tools: `AiAgent#run()` discards the
 *   premature suggestions, and `AiAgent#runFunctionCalls()` instructs the
 *   model to call `suggestFollowUps` only in the final response.
 *
 * ## Saved history
 *
 * `AiConversation` saves every event except `CONTEXT_CHANGE` and partial
 * `ANSWER`s. `AiConversation#serialize()` removes `confirm`, `validationUrl`,
 * images and widgets, and redacts the `ACTION` output of tools annotated with
 * `REDACT_FROM_HISTORY`. Saved data has no version field, so new fields must
 * be optional.
 *
 * ## How the panel renders events
 *
 * `AiAssistancePanel#consumeResponseStream()` builds one chat message per
 * `USER_QUERY` and one step per tool call:
 * - `QUERYING` starts a new step with a spinner. The panel shows the step only
 *   if it is the first part of the message. Otherwise, the step stays hidden
 *   until a tool call fills it in.
 * - `TITLE`, `THOUGHT`, `ACTION` and `SIDE_EFFECT` update the step for their
 *   `callId`. Events saved before `callId` existed update the current step.
 * - `ANSWER` adds the answer text. `ERROR` sets the message error.
 */
export const enum ResponseType {
  CONTEXT = 'context',
  TITLE = 'title',
  THOUGHT = 'thought',
  ACTION = 'action',
  SIDE_EFFECT = 'side-effect',
  SUGGESTIONS = 'suggestions',
  ANSWER = 'answer',
  ERROR = 'error',
  QUERYING = 'querying',
  USER_QUERY = 'user-query',
  CONTEXT_CHANGE = 'context-change',
}

export const enum ErrorType {
  UNKNOWN = 'unknown',
  ABORT = 'abort',
  MAX_STEPS = 'max-steps',
  BLOCK = 'block',
  CROSS_ORIGIN = 'cross-origin',
  QUOTA = 'quota',
  PAYLOAD_TOO_LARGE = 'payload-too-large',
  VALIDATION_REQUIRED = 'validation-required',
}

export const enum MultimodalInputType {
  SCREENSHOT = 'screenshot',
  UPLOADED_IMAGE = 'uploaded-image',
}

export interface MultimodalInput {
  input: Host.AidaClient.Part;
  type: MultimodalInputType;
  id: string;
}

export interface AnswerResponse {
  type: ResponseType.ANSWER;
  text: string;
  // Whether this is the complete answer or only a part of it (for streaming reasons)
  complete: boolean;
  rpcId?: Host.AidaClient.RpcGlobalId;
  suggestions?: [string, ...string[]];
  widgets?: AiWidget[];
}

/**
 * No agent yields this event. The panel still handles it by attaching the
 * suggestions to the last answer.
 */
export interface SuggestionsResponse {
  type: ResponseType.SUGGESTIONS;
  suggestions: [string, ...string[]];
}

export interface ErrorResponse {
  type: ResponseType.ERROR;
  error: ErrorType;
  validationUrl?: Platform.DevToolsPath.UrlString;
}

export interface ContextDetail {
  title: string;
  text: string;
  codeLang?: string;
}

/**
 * Describes the context sent with the user's query, such as the selected
 * element. The agent's `handleContextDetails()` yields it before the first
 * model request. The panel shows it as a completed "Analyzing data" step.
 */
export interface ContextResponse {
  type: ResponseType.CONTEXT;
  details: [ContextDetail, ...ContextDetail[]];
  widgets?: AiWidget[];
  /**
   * Skills pre-loaded automatically from the selected context during `enhanceQuery()`.
   * Attached to `ContextResponse` for `'ai-v2-auto-learn-skill'` telemetry rather than
   * emitted as a separate walkthrough step, because `selectedContext` is attached
   * before the model evaluates whether the user's question requires that skill.
   */
  autoLearnedSkills?: string[];
}

/**
 * Identifies the tool call that an event belongs to. `AiAgent#callFunction()`
 * generates one per call and sets it on every event for that call. Only the
 * UI reads it; the agent never sends it to the model.
 *
 * Conversations saved before this field existed do not have it. The panel
 * applies events without a `callId` to the current step.
 */
interface ToolCallEvent {
  callId?: string;
}

/**
 * The heading of a tool call's step, from `displayInfoFromArgs().title`.
 */
export interface TitleResponse extends ToolCallEvent {
  type: ResponseType.TITLE;
  title: string;
  /**
   * No agent sets this field.
   */
  rpcId?: Host.AidaClient.RpcGlobalId;
}

/**
 * Explanation text for a tool call's step, from
 * `displayInfoFromArgs().thought`. The panel marks the step as completed when
 * it receives a thought, even though the tool has not run yet.
 */
export interface ThoughtResponse extends ToolCallEvent {
  type: ResponseType.THOUGHT;
  thought: string;
  /**
   * No agent sets this field.
   */
  rpcId?: Host.AidaClient.RpcGlobalId;
}

/**
 * Asks the user to approve a tool call that has side effects. The agent waits
 * until `confirm()` is called. If `displayInfoFromArgs()` returns an
 * `action`, the agent yields it in a code-only `ACTION` just before this
 * event.
 */
export interface SideEffectResponse extends ToolCallEvent {
  type: ResponseType.SIDE_EFFECT;
  description: string|null;
  confirm: (decision: PermissionDecision) => void;
  permissionPrompt?: PermissionPrompt;
  permissionTitle?: string;
  toolName?: string;
}

/**
 * Yielded when a tool selects a new context, for example a network request.
 * `AiConversation` switches to the agent for that context and starts a new
 * run. `AiConversation` does not save this event in the history.
 */
export interface ContextChangeResponse {
  type: ResponseType.CONTEXT_CHANGE;
  /**
   * Information to pass down what was selected
   * Use to make the LLM understand the the user
   * already selected something.
   */
  description: string;
  context: ConversationContext<unknown>;
  widgets?: AiWidget[];
  /**
   * The name of the tool that triggered this context change. Used by the panel
   * to emit UI telemetry.
   */
  toolName?: string;
  /**
   * True when the call skipped a permission prompt via `AlwaysAllowedTools`.
   */
  autoApproved?: boolean;
}

interface SerializedSideEffectResponse extends Omit<SideEffectResponse, 'confirm'> {}

/**
 * The code and result of a tool call. A call yields one or two:
 * - Calls that need approval and have code first yield a code-only `ACTION`
 *   (no `output`), so the panel can show the code above the approval prompt.
 * - Every call that runs, fails or is denied ends with an `ACTION` that has
 *   an `output`.
 */
export interface ActionResponse extends ToolCallEvent {
  type: ResponseType.ACTION;
  /**
   * The structured action shown in the step and approval prompts, normalized
   * from `displayInfoFromArgs().action`.
   */
  action?: StepAction;
  /**
   * The tool's result, error message, or the denial message. Missing on the
   * code-only `ACTION` that precedes an approval prompt.
   */
  output?: string;
  /**
   * True if the user denied the call, so the tool did not run.
   */
  canceled: boolean;
  widgets?: AiWidget[];
  /**
   * The name of the tool. Set on the result `ACTION` but not on the code-only
   * or denied `ACTION`. `AiConversation#serialize()` uses it to redact the
   * output of tools annotated with `REDACT_FROM_HISTORY`.
   */
  toolName?: string;
  /**
   * Skills newly loaded by a `learnSkills` call. Used by the panel to emit
   * `ai-v2-learn-skill` visual logging events.
   */
  loadedSkills?: string[];
  /**
   * True when the call skipped a permission prompt via `AlwaysAllowedTools`.
   */
  autoApproved?: boolean;
}

/**
 * Yielded before each model request. The panel starts a new step for it.
 */
export interface QueryingResponse {
  type: ResponseType.QUERYING;
}

/**
 * The user's query. Yielded by `AiConversation`, not by the agent, before
 * the first run for the query. The panel starts a new chat message for it.
 */
export interface UserQuery {
  type: ResponseType.USER_QUERY;
  query: string;
  imageInput?: Host.AidaClient.Part;
  imageId?: string;
}

export type ResponseData = AnswerResponse|SuggestionsResponse|ErrorResponse|ActionResponse|SideEffectResponse|
    ThoughtResponse|TitleResponse|QueryingResponse|ContextResponse|UserQuery|ContextChangeResponse;

export type SerializedResponseData = AnswerResponse|SuggestionsResponse|ErrorResponse|ActionResponse|
    SerializedSideEffectResponse|ThoughtResponse|TitleResponse|QueryingResponse|ContextResponse|UserQuery;

export type FunctionCallResponseData =
    TitleResponse|ThoughtResponse|ActionResponse|SideEffectResponse|SuggestionsResponse|ContextChangeResponse;

export interface BuildRequestOptions {
  text: string;
}

export interface RequestOptions {
  temperature?: number;
  modelId?: string;
}

export type AllowedOriginResult = {
  origin: SDK.SecurityOrigin.SecurityOrigin|undefined,
}|{
  blocked: true,
};

/**
 * Controls whether server-side logging is allowed (defaults to `false`).
 *
 * Once `disable()` runs, `isAllowed()` stays `false`.
 */
export class ServerSideLoggingPolicy {
  #allowed: boolean;

  constructor(allowed = false) {
    this.#allowed = allowed;
  }

  isAllowed(): boolean {
    return this.#allowed;
  }

  disable(): void {
    // Irreversible: earlier turns remain in history and would leak if re-enabled.
    this.#allowed = false;
  }
}

export interface AgentOptions {
  aidaClient: Host.AidaClient.AidaClient;
  /** Disables server-side logging when omitted. */
  serverSideLogging?: ServerSideLoggingPolicy;
  sessionId?: string;
  confirmSideEffectForTest?: typeof Promise.withResolvers;
  onInspectElement?: () => Promise<SDK.DOMModel.DOMNode|null>;
  history?: Host.AidaClient.Content[];
  allowedOrigin?: () => AllowedOriginResult;
  lighthouseRecording?: (overrides?: LHModel.RunTypes.RunOverrides) => Promise<LHModel.RunTypes.RunResult>;
  targetManager?: SDK.TargetManager.TargetManager;
  alwaysAllowedTools?: AlwaysAllowedTools;
}

export interface ParsedAnswer {
  answer: string;
  suggestions?: [string, ...string[]];
}

export type ParsedResponse = ParsedAnswer;

export const MAX_STEPS = 20;

/**
 * The response sent for each function call that did not run because an
 * earlier call in the same model response switched the context. Every
 * `functionCall` in the history needs a matching `functionResponse`.
 */
const NOT_EXECUTED_AFTER_CONTEXT_CHANGE =
    'Not executed: the conversation switched to a new context before this call ran.';

/**
 * The response sent to the model for a call that the user denied. Returned
 * under `{denied}` instead of `{error}` so logs distinguish user rejections
 * from tool failures. Instructs the model not to retry the denied tool in the
 * same turn, and points it to other calls' responses because they still run.
 */
const USER_DENIED_CALL =
    'The user denied this call, so it did not run. Do not retry this call or issue another call to the same tool in this turn—even with modified arguments or rephrased reasoning—unless the user explicitly asks you to in a later message. Instead, respond to the user directly (for example, explain what was skipped or provide manual steps). Other calls in the same response were handled separately; check their responses.';

/**
 * Appended to the final tool step's `functionResponse` turn when a run reaches
 * `MAX_STEPS`, instructing the model to summarize its findings without calling
 * more tools.
 */
const MAX_STEPS_FINAL_PROMPT =
    'You have reached the tool-call limit for this turn. Do NOT call any tools. Respond directly to the user ' +
    'with your final Markdown answer based on what you have gathered so far, and note anything that remains ' +
    'unverified.';

export interface ConversationSuggestion {
  title: string;
  jslogContext?: string;
}

/** At least one. */
export type ConversationSuggestions = [ConversationSuggestion, ...ConversationSuggestion[]];

export type ConversationContextJslog = 'ai-context-dom-node'|'ai-context-network-request'|'ai-context-file'|
    'ai-context-performance-trace'|'ai-context-accessibility'|'ai-context-storage';

/**
 * A persistent fact about the context or skill that is only sent to the model once
 * per conversation to save tokens.
 *
 * `AiAgent2` deduplicates facts by object reference identity (`Set<PromptFact>`),
 * so callers must return stable constant references rather than inline object literals.
 */
export interface PromptFact {
  readonly title: string;
  /**
   * Omit custom markdown headings because AiAgent2 renders `# References` and `## ${title}` automatically.
   */
  readonly description: string;
}

export abstract class ConversationContext<T> {
  abstract readonly jslogContext: ConversationContextJslog;
  abstract getItem(): T;
  abstract getTitle(): string;

  /**
   * Returns true if the server-side logging is enabled when this context is active.
   * Currently only used for AI v2.
   */
  isLoggingEnabled(): boolean {
    return true;
  }

  /**
   * Returns the security origin that owns this context data.
   *
   * The AI Assistance panel locks each conversation to the origin of the initial
   * context. If the user selects a context with a different origin, DevTools
   * blocks access to prevent unauthorized cross-origin data exposure.
   *
   * Subclasses must implement this method. If a context is detached, invalid,
   * or anonymous, the method must return a unique opaque origin
   * (`SDK.SecurityOrigin.SecurityOrigin.createUniqueOpaque()`).
   *
   * @returns The {@link SDK.SecurityOrigin.SecurityOrigin} that owns this context.
   */
  abstract getOrigin(): SDK.SecurityOrigin.SecurityOrigin;

  /**
   * Checks whether this context can participate in a conversation locked to `establishedOrigin`.
   *
   * Evaluation rules:
   * 1. Returns `false` if this context origin is opaque. Opaque contexts can never
   *    participate in AI conversations.
   * 2. Returns `true` if `establishedOrigin` is `undefined` (conversation is not yet locked).
   * 3. Returns `true` if this context origin is same-origin with `establishedOrigin`.
   *
   * @param establishedOrigin The locked origin of the current conversation, or `undefined`
   * if the conversation has not made its first query.
   */
  isOriginAllowed(establishedOrigin: SDK.SecurityOrigin.SecurityOrigin|undefined): boolean {
    const origin = this.getOrigin();

    if (origin.isOpaque()) {
      return false;
    }
    if (!establishedOrigin) {
      return true;
    }
    return origin.isSameOriginWith(establishedOrigin);
  }

  /**
   * This method is called at the start of `AiAgent.run`.
   * It will be overridden in subclasses to fetch data related to the context item.
   */
  async refresh(): Promise<void> {
    return;
  }

  async getSuggestions(): Promise<ConversationSuggestions|undefined> {
    return;
  }

  /**
   * Returns a detailed description of the context item for inclusion in the AI model prompt.
   * Currently only used by AiAgent2.
   */
  async getPromptDetails(): Promise<string|null> {
    return null;
  }

  /**
   * Returns persistent facts about the context that are only sent to the model
   * once per conversation, reducing token usage in subsequent turns.
   * Return stable constant `PromptFact` references so `AiAgent2` can deduplicate them.
   * Currently only used by AiAgent2 (V1 agents use `addFact()`).
   */
  getPromptFacts(): readonly PromptFact[] {
    return [];
  }

  /**
   * Returns a list of context details to display to the user in the UI.
   * Currently only used by AiAgent2.
   */
  async getUserFacingDetails(): Promise<[ContextDetail, ...ContextDetail[]]|null> {
    return null;
  }

  /**
   * Returns initial UI widgets to display in the conversation context header
   * when this context is active (e.g. Core Web Vitals summary for a performance trace).
   * Used by PerformanceAgent and AiAgent2.
   */
  async getWidgets(): Promise<AiWidget[]> {
    return [];
  }
}

export interface ComputedStyleAiWidget {
  name: 'COMPUTED_STYLES';
  data: {
    computedStyles: Map<string, string>,
    backendNodeId: Protocol.DOM.BackendNodeId,
    matchedCascade: SDK.CSSMatchedStyles.CSSMatchedStyles,
    // The subset of CSS properties that the AI looked up.
    properties: string[],
  };
}
export interface CoreVitalsAiWidget {
  name: 'CORE_VITALS';
  data: {
    insightSetKey: string,
    parsedTrace: Trace.TraceModel.ParsedTrace,
  };
}

export interface StylePropertiesAiWidget {
  name: 'STYLE_PROPERTIES';
  data: {
    backendNodeId: Protocol.DOM.BackendNodeId,
    selector?: string,
  };
}

export interface DomTreeAiWidget {
  name: 'DOM_TREE';
  data: {
    root: SDK.DOMModel.DOMNodeSnapshot,
    title: Platform.UIString.LocalizedString,
    accessibleRevealLabel: Platform.UIString.LocalizedString,
    networkRequest?: {
      url: string,
      size: number,
      resourceType: Protocol.Network.ResourceType,
      mimeType: string,
      imageContent?: TextUtils.ContentData.ContentData,
    },
  };
}

export interface PerformanceTraceAiWidget {
  name: 'PERFORMANCE_TRACE';
  data: {
    parsedTrace: Trace.TraceModel.ParsedTrace,
  };
}

export interface PerfInsightAiWidget {
  name: 'PERF_INSIGHT';
  data: {
    insight: Trace.Insights.Types.InsightKeys,
    insightData: Trace.Insights.Types.InsightModel,
  };
}

export interface TimelineRangeSummaryAiWidget {
  name: 'TIMELINE_RANGE_SUMMARY';
  data: {
    bounds: Trace.Types.Timing.TraceWindowMicro,
    parsedTrace: Trace.TraceModel.ParsedTrace,
    // We can use this component for other tracks summaries later, so
    // we include the track in the data.
    track: 'main',
  };
}

export interface BottomUpTreeAiWidget {
  name: 'BOTTOM_UP_TREE';
  data: {
    bounds: Trace.Types.Timing.TraceWindowMicro,
    parsedTrace: Trace.TraceModel.ParsedTrace,
  };
}

export interface SourceFileAiWidget {
  name: 'SOURCE_FILE';
  data: {
    uiSourceCode: Workspace.UISourceCode.UISourceCode,
  };
}

export interface SourceFilesListAiWidget {
  name: 'SOURCE_FILES_LIST';
  data: {
    uiSourceCodes: Workspace.UISourceCode.UISourceCode[],
  };
}

export interface NetworkRequestsListAiWidget {
  name: 'NETWORK_REQUESTS_LIST';
  data: {
    requests: SDK.NetworkRequest.NetworkRequest[],
    pagination?: {
      startIndex: number,
      totalCount: number,
    },
  };
}
export interface NetworkTrackAiWidget {
  name: 'NETWORK_TRACK';
  data: {
    parsedTrace: Trace.TraceModel.ParsedTrace,
    bounds: Trace.Types.Timing.TraceWindowMicro,
  };
}

export interface LighthouseReportAiWidget {
  name: 'LIGHTHOUSE_REPORT';
  data: {
    report: LHModel.ReporterTypes.ReportJSON,
    snapshotReport?: boolean,
  };
}

export interface TimelineEventSummaryAiWidget {
  name: 'TIMELINE_EVENT_SUMMARY';
  data: {
    event: Trace.Types.Events.Event,
    parsedTrace: Trace.TraceModel.ParsedTrace,
  };
}

export interface NetworkRequestGeneralHeadersAiWidget {
  name: 'NETWORK_REQUEST_GENERAL_HEADERS';
  data: {
    request: SDK.NetworkRequest.NetworkRequest,
  };
}

// If the line and column are not provided, we assume the whole file was sent to the agent.s
export interface SourceCodeAiWidget {
  name: 'SOURCE_CODE';
  data: {
    url: UrlString,
    code: string,
    line?: number,
    column?: number,
  };
}

export interface StorageBreakdownAiWidget {
  name: 'STORAGE_BREAKDOWN';
  data: {
    totalUsageBytes: number,
    totalQuotaBytes: number,
    usageBreakdown: Array<{
      storageType: string,
      bytes: number,
    }>,
  };
}

export type AiWidget = ComputedStyleAiWidget|CoreVitalsAiWidget|StylePropertiesAiWidget|DomTreeAiWidget|
    PerformanceTraceAiWidget|PerfInsightAiWidget|TimelineRangeSummaryAiWidget|BottomUpTreeAiWidget|SourceFileAiWidget|
    LighthouseReportAiWidget|TimelineEventSummaryAiWidget|NetworkRequestGeneralHeadersAiWidget|SourceCodeAiWidget|
    SourceFilesListAiWidget|NetworkRequestsListAiWidget|NetworkTrackAiWidget|StorageBreakdownAiWidget;

/**
 * @deprecated Used for v1 agents. Once v2 is shipped, this can be removed.
 * Use `DataHandlerResult` or `ContextHandlerResult` from `Tool.js` instead.
 */
export type ToolResult<ResultType> = DataHandlerResult<ResultType>|ContextHandlerResult;

export interface FunctionHandlerOptions {
  /**
   * Shows that the user approved
   * the execution if it was required
   */
  approved?: boolean;
  signal?: AbortSignal;
}

export interface FunctionDeclaration<Args extends Record<string, unknown>, ReturnType> {
  /**
   * Description of function, this is send to the LLM
   * to explain what will the function do.
   */
  description: string;
  /**
   * JSON schema like representation of the parameters
   * the function needs to be called with.
   * Provide description to all parameters as this is
   * send to the LLM.
   */
  parameters: Host.AidaClient.FunctionObjectParam<keyof Args>;
  /**
   * Returns the text the UI shows for a call to this function. The agent
   * calls it before the handler runs.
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
  displayInfoFromArgs?: (
      args: Args,
      ) => {
    title?: string, thought?: string, action?: string|StepAction, suggestions?: [string, ...string[]],
  };
  /**
   * Choices the permission prompt offers when the handler returns
   * `requiresApproval`. Behaves as `ALLOW_ONCE` when unset.
   */
  permissionPrompt?: PermissionPrompt;
  /**
   * Title of the permission prompt, e.g. "Allow reading cookie values?".
   */
  permissionTitle?: string;
  /**
   * Function implementation that the LLM will try to execute,
   */
  handler(args: Args, options?: FunctionHandlerOptions): Promise<ToolResult<ReturnType>>;
}

/**
 * The function calls in one model response. A response that has function
 * calls has at least one.
 */
type FunctionCalls = [Host.AidaClient.AidaFunctionCall, ...Host.AidaClient.AidaFunctionCall[]];

/**
 * What happened after `AiAgent#runFunctionCalls()` ran the calls in one model
 * response:
 * - `responses`: every call ran. `functionResponses` go to the model in the
 *   next request.
 * - `contextChanged`: a call switched the context. The run ends, and
 *   `AiConversation` starts a new run in the new context.
 * - `stopped`: an abort, a cross-origin navigation or an unexpected error
 *   stopped the run. The ERROR response has already been yielded.
 */
type FunctionCallsOutcome = {
  type: 'responses',
  functionResponses: Host.AidaClient.Part[],
}|{
  type: 'contextChanged',
}|{
  type: 'stopped',
};

interface AidaFetchResult {
  text?: string;
  functionCalls?: FunctionCalls;
  completed: boolean;
  rpcId?: Host.AidaClient.RpcGlobalId;
}

class CrossOriginError extends Error {
  constructor() {
    super('Cross-origin navigation detected');
    this.name = 'CrossOriginError';
  }
}

/**
 * AiAgent is a base class for implementing an interaction with AIDA
 * that involves one or more requests being sent to AIDA optionally
 * utilizing function calling.
 *
 * TODO: missing a test that action code is yielded before the
 * confirmation dialog.
 */
export abstract class AiAgent<T> {
  /**
   * WARNING: preamble defined in code is only used when userTier is
   * TESTERS. Otherwise, a server-side preamble is used (see
   * chrome_preambles.gcl).
   */
  abstract readonly preamble: string|undefined;
  abstract readonly options: RequestOptions;
  abstract readonly clientFeature: Host.AidaClient.ClientFeature;
  abstract readonly userTier: string|undefined;
  abstract handleContextDetails(select: ConversationContext<T>|null): AsyncGenerator<ContextResponse, void, void>;

  readonly #sessionId: string;
  readonly #aidaClient: Host.AidaClient.AidaClient;
  readonly #serverSideLogging: ServerSideLoggingPolicy;
  readonly confirmSideEffect: typeof Promise.withResolvers;
  readonly #functionDeclarations = new Map<string, FunctionDeclaration<Record<string, unknown>, unknown>>();
  readonly #allowedOrigin?: () => AllowedOriginResult;
  readonly #targetManager: SDK.TargetManager.TargetManager;
  readonly #alwaysAllowedTools?: AlwaysAllowedTools;

  /**
   * Used in the debug mode and evals.
   */
  readonly #structuredLog: Array<{
    request: Host.AidaClient.DoConversationRequest,
    aidaResponse: Host.AidaClient.DoConversationResponse,
    requestTimestamp: number,
    responseTimestamp: number,
  }> = [];

  /**
   * `context` does not change during `AiAgent.run()`, ensuring that calls to JS
   * have the correct `context`. We don't want element selection by the user to
   * change the `context` during an `AiAgent.run()`.
   */
  protected context?: ConversationContext<T>;

  #history: Host.AidaClient.Content[];

  #facts: Set<Host.AidaClient.RequestFact> = new Set<Host.AidaClient.RequestFact>();

  constructor(opts: AgentOptions) {
    this.#aidaClient = opts.aidaClient;
    this.#serverSideLogging = opts.serverSideLogging ?? new ServerSideLoggingPolicy();
    this.#sessionId = opts.sessionId ?? crypto.randomUUID();
    this.confirmSideEffect = opts.confirmSideEffectForTest ?? (() => Promise.withResolvers());
    this.#history = opts.history ?? [];
    this.#allowedOrigin = opts.allowedOrigin;
    // eslint-disable-next-line @devtools/no-instance-of-migrated-singletons
    this.#targetManager = opts.targetManager ?? SDK.TargetManager.TargetManager.instance();
    this.#alwaysAllowedTools = opts.alwaysAllowedTools;
  }

  async enhanceQuery(query: string, selected: ConversationContext<T>|null,
                     multimodalInputType?: MultimodalInputType): Promise<string>;
  async enhanceQuery(query: string): Promise<string> {
    return query;
  }

  currentFacts(): ReadonlySet<Host.AidaClient.RequestFact> {
    return this.#facts;
  }

  get history(): Host.AidaClient.Content[] {
    return [...this.#history];
  }

  get targetManager(): SDK.TargetManager.TargetManager {
    return this.#targetManager;
  }

  /**
   * Add a fact which will be sent for any subsequent requests.
   * Returns the new list of all facts.
   * Facts are never automatically removed.
   */
  addFact(fact: Host.AidaClient.RequestFact): ReadonlySet<Host.AidaClient.RequestFact> {
    this.#facts.add(fact);
    return this.#facts;
  }

  removeFact(fact: Host.AidaClient.RequestFact): boolean {
    return this.#facts.delete(fact);
  }

  clearFacts(): void {
    this.#facts.clear();
  }

  /**
   * Clears subclass-specific caches after a non-`MAX_STEPS` error (such as
   * cross-origin navigation, abort, or execution failure) when uncommitted
   * `runEntries` are discarded instead of committed to `#history`.
   */
  clearCache(): void {
  }

  /** Permanently disables server-side logging for subsequent requests. */
  protected disableServerSideLogging(): void {
    this.#serverSideLogging.disable();
  }

  /**
   * Preamble features appended to the `client_version` in metadata.
   * This is required ONLY for the Styling Agent for legacy reasons to serve
   * different server-side preambles based on the Chrome version.
   * Other agents should NOT set or override this.
   * If you are curious about this, look for `do_conversation_handler.cc` in
   * Google3 or chat to @jacktfranklin.
   */
  preambleFeatures(): string[] {
    return [];
  }

  buildRequest(part: Host.AidaClient.Part|Host.AidaClient.Part[],
               role: Host.AidaClient.Role.USER|
               Host.AidaClient.Role.ROLE_UNSPECIFIED): Host.AidaClient.DoConversationRequest {
    return this.#buildRequest(part, role, this.#history);
  }

  /**
   * Constructs the AIDA conversation request, accepting an explicit `history`
   * array so active runs can include uncommitted `runEntries` alongside `#history`.
   */
  #buildRequest(part: Host.AidaClient.Part|Host.AidaClient.Part[],
                role: Host.AidaClient.Role.USER|Host.AidaClient.Role.ROLE_UNSPECIFIED,
                history: readonly Host.AidaClient.Content[]): Host.AidaClient.DoConversationRequest {
    const parts = Array.isArray(part) ? part : [part];
    const currentMessage: Host.AidaClient.Content = {
      parts,
      role,
    };
    const historicalContexts = history.length ? [...history] : undefined;
    const declarations: Host.AidaClient.FunctionDeclaration[] = [];
    for (const [name, definition] of this.#functionDeclarations.entries()) {
      declarations.push({
        name,
        description: definition.description,
        parameters: definition.parameters,
      });
    }
    function validTemperature(temperature: number|undefined): number|undefined {
      return typeof temperature === 'number' && temperature >= 0 ? temperature : undefined;
    }
    const enableAidaFunctionCalling = declarations.length;
    const userTier = Host.AidaClient.convertToUserTierEnum(this.userTier);
    const preamble = userTier === Host.AidaClient.UserTier.TESTERS ? this.preamble : undefined;
    const facts = Array.from(this.#facts);
    const request: Host.AidaClient.DoConversationRequest = {
      client: Host.AidaClient.CLIENT_NAME,
      current_message: currentMessage,
      preamble,

      historical_contexts: historicalContexts,
      facts: facts.length ? facts : undefined,

      ...(enableAidaFunctionCalling ? {function_declarations: declarations} : {}),
      options: {
        temperature: validTemperature(this.options.temperature),
        model_id: this.options.modelId || undefined,
      },
      metadata: {
        disable_user_content_logging: !this.#serverSideLogging.isAllowed(),
        string_session_id: this.#sessionId,
        user_tier: userTier,
        client_version:
            Root.Runtime.getChromeVersion() + this.preambleFeatures().map(feature => `+${feature}`).join(''),
      },

      functionality_type: enableAidaFunctionCalling ? Host.AidaClient.FunctionalityType.AGENTIC_CHAT :
                                                      Host.AidaClient.FunctionalityType.CHAT,

      client_feature: this.clientFeature,
    };
    return request;
  }

  get sessionId(): string {
    return this.#sessionId;
  }

  /**
   * The AI has instructions to emit structured suggestions in their response. This
   * function parses for that.
   *
   * Note: currently only StylingAgent and PerformanceAgent utilize this, but
   * eventually all agents should support this.
   */
  parseTextResponseForSuggestions(text: string): ParsedResponse {
    if (!text) {
      return {answer: ''};
    }

    const lines = text.split('\n');
    const answerLines: string[] = [];
    let suggestions: [string, ...string[]]|undefined;

    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed.startsWith('SUGGESTIONS:')) {
        suggestions = sanitizeSuggestions(trimmed.substring('SUGGESTIONS:'.length).trim());
      } else {
        answerLines.push(line);
      }
    }

    // Sometimes the model fails to put the SUGGESTIONS text on its own line. Handle
    // the case where the suggestions are part of the last line of the answer.
    if (!suggestions && answerLines.at(-1)?.includes('SUGGESTIONS:')) {
      const [answer, suggestionsText] = answerLines[answerLines.length - 1].split('SUGGESTIONS:', 2);
      suggestions = sanitizeSuggestions(suggestionsText.trim());
      answerLines[answerLines.length - 1] = answer;
    }

    const response: ParsedResponse = {
      // If we could not parse the parts, consider the response to be an
      // answer.
      answer: answerLines.join('\n'),
    };

    if (suggestions) {
      response.suggestions = suggestions;
    }

    return response;
  }

  /**
   * Parses a partial or completed model text response into answer text and
   * optional follow-up suggestions.
   *
   * By default, extracts `SUGGESTIONS:` text directives for V1 agents
   * (`StylingAgent`, `PerformanceAgent`). `AiAgent2` overrides this method
   * because V2 receives suggestions from `suggestFollowUps` tool calls.
   */
  parseTextResponse(response: string): ParsedResponse {
    return this.parseTextResponseForSuggestions(response.trim());
  }

  protected async finalizeAnswer(answer: AnswerResponse): Promise<AnswerResponse> {
    return answer;
  }

  /**
   * Declare a function that the AI model can call.
   * @param name The name of the function
   * @param declaration the function declaration. Currently functions must:
   * 1. Return an object of serializable key/value pairs. You cannot return
   *    anything other than a plain JavaScript object that can be serialized.
   * 2. Take one parameter which is an object that can have
   *    multiple keys and values. For example, rather than a function being called
   *    with two args, `foo` and `bar`, you should instead have the function be
   *    called with one object with `foo` and `bar` keys.
   */
  protected declareFunction<Args extends Record<string, unknown>, ReturnType = unknown>(
      name: string,
      declaration: FunctionDeclaration<Args, ReturnType>,
      ): void {
    if (this.#functionDeclarations.has(name)) {
      throw new Error(`Duplicate function declaration ${name}`);
    }
    this.#functionDeclarations.set(name, declaration as FunctionDeclaration<Record<string, unknown>, ReturnType>);
  }

  protected clearDeclaredFunctions(): void {
    this.#functionDeclarations.clear();
  }

  /**
   * Executed immediately after the current context is populated with the selected
   * context and before the request is built.
   */
  protected async preRun(): Promise<void> {
  }

  /**
   * Appends the completed run's messages to `#history` and notifies subclasses
   * to promote their in-flight run drafts.
   */
  #commitRun(runEntries: readonly Host.AidaClient.Content[]): void {
    this.#history.push(...runEntries);
    this.onRunCommitted();
  }

  /**
   * Called after `#commitRun()` appends a run's messages to `#history` on final
   * answers, `CONTEXT_CHANGE`, and `MAX_STEPS`, and skipped on aborts, errors,
   * or early generator exits. Subclasses can override this method to promote
   * per-run draft state to session state.
   */
  protected onRunCommitted(): void {
  }

  async *
      run(
          initialQuery: string,
          options: {
            selected: ConversationContext<T>|null,
            signal?: AbortSignal,
          },
          multimodalInput?: MultimodalInput,
          ): AsyncGenerator<ResponseData, void, void> {
    await options.selected?.refresh();
    // Reset context on each run so cleared selections (`null`) do not leave
    // stale context references on long-lived agent instances (e.g. `AiAgent2`).
    this.context = options.selected ?? undefined;
    await this.preRun();

    const enhancedQuery = await this.enhanceQuery(initialQuery, options.selected, multimodalInput?.type);
    if (!enhancedQuery.trim() && !multimodalInput) {
      return;
    }
    Host.userMetrics.freestylerQueryLength(enhancedQuery.length);

    const query: Host.AidaClient.Part[] =
        multimodalInput ? [{text: enhancedQuery}, multimodalInput.input] : [{text: enhancedQuery}];
    const runEntries: Host.AidaClient.Content[] = [];
    let latestSuggestions: [string, ...string[]]|undefined;
    // Request is built here to capture history up to this point.
    let request = this.#buildRequest(query, Host.AidaClient.Role.USER, [...this.#history, ...runEntries]);

    const clientFeatureName = Host.AidaClient.getClientFeatureName(this.clientFeature);
    debugLog(`[AiAgent] Starting conversation with client ${clientFeatureName}, userTier ${this.userTier}`);

    yield* this.handleContextDetails(options.selected);

    // Iterations 0..MAX_STEPS - 1 may call tools; iteration MAX_STEPS is a tool-free final step.
    for (let i = 0; i <= MAX_STEPS; i++) {
      const isLastStep = i === MAX_STEPS;
      yield {
        type: ResponseType.QUERYING,
      };

      if (i === 0) {
        debugLog('[AiAgent] Step 1: Sending user prompt to model:', enhancedQuery);
      } else {
        debugLog(`[AiAgent] Step ${i + 1}: Sending request to model:`, request.current_message);
      }

      let rpcId: Host.AidaClient.RpcGlobalId|undefined;
      let textResponse = '';
      let functionCalls: FunctionCalls|undefined;
      const fetchOptions: Host.AidaClient.DoConversationOptions = {
        signal: options.signal,
        ...(isLastStep ? {disableFunctionCalling: true} : {}),
      };

      try {
        for await (const fetchResult of this.#aidaFetch(request, fetchOptions)) {
          rpcId = fetchResult.rpcId;
          textResponse = fetchResult.text ?? '';
          functionCalls = fetchResult.functionCalls;

          if (!functionCalls && !fetchResult.completed) {
            const parsed = this.parseTextResponse(textResponse);
            const partialAnswer = 'answer' in parsed ? parsed.answer : '';
            if (!partialAnswer) {
              continue;
            }
            // Only yield partial responses here and do not add partial answers to the history.
            yield {
              type: ResponseType.ANSWER,
              text: partialAnswer,
              complete: false,
            };
          }
        }
      } catch (err) {
        debugLog('Error calling the AIDA API', err);
        const error = aidaErrorToErrorType(err);
        if (isLastStep && error !== ErrorType.ABORT && error !== ErrorType.BLOCK &&
            error !== ErrorType.VALIDATION_REQUIRED) {
          yield this.#commitAndCreateMaxStepsError(runEntries, request.current_message);
        } else {
          const validationUrl =
              err instanceof Host.AidaClient.AidaValidationRequiredError ? err.validationUrl : undefined;
          yield this.#createErrorResponse(error, validationUrl);
        }

        break;
      }

      const hasTextResponse = Boolean(textResponse.trim());
      // `FunctionCalls` is non-empty when defined, so `functionCalls?.every(...)` is true
      // only when the model called `suggestFollowUps` without any other tools.
      const onlySuggestFollowUps =
          Boolean(functionCalls?.every(call => call.name === SUGGEST_FOLLOW_UPS_FUNCTION_NAME));
      const hasActionCalls = Boolean(functionCalls && !onlySuggestFollowUps);
      if (isLastStep && (!hasTextResponse || hasActionCalls)) {
        debugLog('[AiAgent] Last step returned no usable answer; yielding MAX_STEPS error:', {rpcId, functionCalls});
        yield this.#commitAndCreateMaxStepsError(runEntries, request.current_message);
        break;
      }

      runEntries.push(isLastStep ? withoutMaxStepsFinalPrompt(request.current_message) : request.current_message);

      // Save valid suggestions now so they survive into the next step if `textResponse` is
      // empty and `#runFunctionCalls()` has to request the final Markdown answer. Calls made
      // alongside other tools are premature and ignored here.
      if (onlySuggestFollowUps && functionCalls) {
        for (const call of functionCalls) {
          latestSuggestions = sanitizeSuggestionsList(call.args?.suggestions) ?? latestSuggestions;
        }
      }
      // Finish the run when no tools were called, or when `suggestFollowUps` arrived with
      // the final text answer. Standalone empty-text `suggestFollowUps` falls through to
      // `#runFunctionCalls()` to prompt the model for text.
      if (!functionCalls || (onlySuggestFollowUps && hasTextResponse)) {
        yield* this.#handleFinalResponse(i, textResponse, functionCalls, rpcId, runEntries, latestSuggestions);
        break;
      }

      if (hasTextResponse) {
        const parsedResponse = this.parseTextResponse(textResponse);
        yield await this.#createCompletedAnswer(parsedResponse.answer, rpcId);
      }

      debugLog(`[AiAgent] Step ${i + 1}: Model requested function calls:`, functionCalls);
      const outcome = yield* this.#runFunctionCalls(functionCalls, textResponse, options, runEntries);
      if (outcome.type === 'contextChanged') {
        return;
      }
      if (outcome.type === 'stopped') {
        break;
      }

      const nextParts = i === MAX_STEPS - 1 ? [...outcome.functionResponses, {text: MAX_STEPS_FINAL_PROMPT}] :
                                              outcome.functionResponses;

      request = this.#buildRequest(nextParts, Host.AidaClient.Role.ROLE_UNSPECIFIED, [...this.#history, ...runEntries]);
    }

    if (isDebugMode()) {
      dispatchAiAssistanceDoneEvent();
    }
    return;
  }

  /**
   * Commits step `MAX_STEPS`'s `functionResponse` parts (omitting
   * `MAX_STEPS_FINAL_PROMPT`) so the last `functionCall` turn is not left
   * unpaired in `#history`, then returns `ErrorType.MAX_STEPS`.
   */
  #commitAndCreateMaxStepsError(
      runEntries: Host.AidaClient.Content[],
      lastStepMessage: Host.AidaClient.Content,
      ): ResponseData {
    runEntries.push(withoutMaxStepsFinalPrompt(lastStepMessage));
    this.#commitRun(runEntries);
    return this.#createErrorResponse(ErrorType.MAX_STEPS);
  }

  /**
   * Handles the final model response of a run when no further tool calls need
   * to execute.
   *
   * - If `textResponse` is empty or whitespace-only, yields an `UNKNOWN` error
   *   without committing `runEntries`.
   * - Otherwise, records the answer (and any `suggestFollowUps` calls verbatim
   *   with matching synthetic `functionResponse` parts) in `#history` and yields
   *   a completed `ANSWER` with follow-up suggestions. Empty-text
   *   `suggestFollowUps` steps from earlier in the run are left out of the
   *   saved history; if the answer has no `suggestFollowUps` call, the last
   *   removed call is recorded with the answer.
   */
  async *
      #handleFinalResponse(
          stepIndex: number,
          textResponse: string,
          functionCalls: FunctionCalls|undefined,
          rpcId: Host.AidaClient.RpcGlobalId|undefined,
          runEntries: Host.AidaClient.Content[],
          latestSuggestions: [string, ...string[]]|undefined,
          ): AsyncGenerator<ResponseData, void, void> {
    if (!textResponse.trim()) {
      debugLog('[AiAgent] Model returned an empty text response without tool calls:',
               {step: stepIndex + 1, rpcId, functionCalls});
      yield this.#createErrorResponse(ErrorType.UNKNOWN);
      return;
    }

    const parsedResponse = this.parseTextResponse(textResponse);
    debugLog(`[AiAgent] Step ${stepIndex + 1}: Model returned text response:`, parsedResponse.answer);
    const {entries, removedCall} = removeEmptyTextFollowUpSteps(runEntries);
    const finalCalls: FunctionCalls|undefined = functionCalls ?? (removedCall ? [removedCall] : undefined);
    const modelParts: Host.AidaClient.Part[] = [{text: parsedResponse.answer}];
    if (finalCalls) {
      modelParts.push(...finalCalls.map(functionCall => ({functionCall})));
    }
    entries.push({
      parts: modelParts,
      role: Host.AidaClient.Role.MODEL,
    });
    if (finalCalls) {
      // Pair every `functionCall` with a synthetic `functionResponse` so `historical_contexts`
      // stays valid before the next `USER` turn and retains `[text, suggestFollowUps]` examples.
      entries.push({
        parts: finalCalls.map(functionCall => ({
                                functionResponse: {
                                  name: functionCall.name,
                                  response: {result: SUGGEST_FOLLOW_UPS_RECORDED_RESULT},
                                },
                              })),
        role: Host.AidaClient.Role.ROLE_UNSPECIFIED,
      });
    }
    this.#commitRun(entries);
    // The `parsedResponse.suggestions` fallback for text-parsed `SUGGESTIONS:`
    // remains only while V1 agents (`StylingAgent`, `PerformanceAgent`) exist.
    const suggestions = latestSuggestions ?? parsedResponse.suggestions;
    yield await this.#createCompletedAnswer(parsedResponse.answer, rpcId, suggestions);
  }

  /**
   * Records the `AiAssistanceAnswerReceived` user metric and builds a
   * completed `ANSWER` response through `finalizeAnswer()`.
   */
  async #createCompletedAnswer(
      text: string,
      rpcId?: Host.AidaClient.RpcGlobalId,
      suggestions?: [string, ...string[]],
      ): Promise<AnswerResponse> {
    Host.userMetrics.actionTaken(Host.UserMetrics.Action.AiAssistanceAnswerReceived);
    return await this.finalizeAnswer({
      type: ResponseType.ANSWER,
      text,
      suggestions,
      complete: true,
      rpcId,
    });
  }

  /**
   * Runs every function call in one model response, one after another, in the
   * order the model returned them. `suggestFollowUps` calls do not run a
   * handler or yield UI events; instead, they receive a synthetic
   * `functionResponse` that rejects premature calls (when other tools are
   * present) or asks for the missing Markdown answer.
   *
   * Non-empty `textResponse` and all calls are stored in history as one `MODEL`
   * turn. Every `functionCall` in history gets a matching `functionResponse`:
   * in the returned `functionResponses`, or, after a context change, in history
   * directly. When the run stops, uncommitted `runEntries` are discarded.
   */
  async *
      #runFunctionCalls(
          functionCalls: FunctionCalls,
          textResponse: string,
          options: {signal?: AbortSignal},
          runEntries: Host.AidaClient.Content[],
          ): AsyncGenerator<ResponseData, FunctionCallsOutcome, void> {
    // Each call keeps its own `thoughtSignature`, if it has one.
    const modelParts: Host.AidaClient.Part[] = textResponse.trim() ? [{text: textResponse}] : [];
    modelParts.push(...functionCalls.map(functionCall => ({functionCall})));
    runEntries.push({
      parts: modelParts,
      role: Host.AidaClient.Role.MODEL,
    });

    const onlySuggestFollowUps = functionCalls.every(call => call.name === SUGGEST_FOLLOW_UPS_FUNCTION_NAME);
    const functionResponses: Host.AidaClient.Part[] = [];
    try {
      for (const [index, functionCall] of functionCalls.entries()) {
        if (functionCall.name === SUGGEST_FOLLOW_UPS_FUNCTION_NAME) {
          // Reaching `#runFunctionCalls()` with `onlySuggestFollowUps` means `textResponse` was empty;
          // otherwise other tools are present and `suggestFollowUps` was called prematurely.
          functionResponses.push({
            functionResponse: {
              name: functionCall.name,
              response: {
                result: onlySuggestFollowUps ? SUGGEST_FOLLOW_UPS_MISSING_TEXT_RESULT :
                                               SUGGEST_FOLLOW_UPS_PREMATURE_RESULT,
              },
            },
          });
          continue;
        }

        const allowedOriginResult = this.#allowedOrigin?.();
        if (allowedOriginResult && 'blocked' in allowedOriginResult) {
          // Stop if the page navigated before the origin was locked.
          // This prevents the AI from accessing data from the new page.
          throw new CrossOriginError();
        }

        const result = yield* this.#callFunction(functionCall.name, functionCall.args, options);

        if (options.signal?.aborted) {
          // The remaining calls do not run. The ABORT response discards the uncommitted `runEntries`.
          yield this.#createErrorResponse(ErrorType.ABORT);
          return {type: 'stopped'};
        }

        if ('context' in result) {
          functionResponses.push(
              ...this.#contextChangeResponses(functionCall, functionCalls.slice(index + 1), result.description));
          runEntries.push({
            parts: functionResponses,
            role: Host.AidaClient.Role.ROLE_UNSPECIFIED,
          });
          this.#commitRun(runEntries);
          yield {
            type: ResponseType.CONTEXT_CHANGE,
            description: result.description,
            context: result.context,
            widgets: result.widgets,
            toolName: functionCall.name,
            autoApproved: result.autoApproved,
          };
          return {type: 'contextChanged'};
        }

        functionResponses.push({
          functionResponse: {
            name: functionCall.name,
            // Widgets and UI telemetry metadata are not sent back to the LLM.
            response: {
              ...result,
              widgets: undefined,
              ...('loadedSkills' in result ? {loadedSkills: undefined} : {}),
            },
          },
        });
      }
    } catch (err) {
      if (err instanceof CrossOriginError) {
        yield this.#createErrorResponse(ErrorType.CROSS_ORIGIN);
        return {type: 'stopped'};
      }
      debugLog('Error handling function call', err);
      yield this.#createErrorResponse(ErrorType.UNKNOWN);
      return {type: 'stopped'};
    }

    return {type: 'responses', functionResponses};
  }

  /**
   * Returns the function responses for `switchingCall`, which switched the
   * context, and for `skippedCalls`, which come after it and do not run.
   *
   * Pairing every `functionCall` with a `functionResponse` keeps the history
   * valid if this agent instance runs again after the context change
   * (`AiAgent2`). The new context reaches the model through the next USER
   * query.
   */
  #contextChangeResponses(switchingCall: Host.AidaClient.AidaFunctionCall,
                          skippedCalls: Host.AidaClient.AidaFunctionCall[],
                          description: string): Host.AidaClient.Part[] {
    return [
      {
        functionResponse: {
          name: switchingCall.name,
          response: {result: description},
        },
      },
      ...skippedCalls.map(skippedCall => ({
                            functionResponse: {
                              name: skippedCall.name,
                              response: {result: NOT_EXECUTED_AFTER_CONTEXT_CHANGE},
                            },
                          })),
    ];
  }

  async *
      #callFunction(
          name: string,
          args: Record<string, unknown>,
          options?: FunctionHandlerOptions,
          ): AsyncGenerator<FunctionCallResponseData, {
        result: unknown,
        widgets?: AiWidget[],
        loadedSkills?: string[],
      }|{error: string}|{denied: string}|{
        context: ConversationContext<unknown>,
        description: string,
        widgets?: AiWidget[],
        autoApproved?: boolean,
      }> {
    const callId = crypto.randomUUID();
    const call = this.#functionDeclarations.get(name);
    if (!call) {
      // Answer with an error instead of throwing, so the other calls in the
      // same model response still run and the history keeps their results.
      const error = `Error: Function ${name} is not found.`;
      debugLog(`[AiAgent] Tool '${name}' is not declared.`);
      yield {
        type: ResponseType.ACTION,
        callId,
        output: error,
        canceled: false,
      };
      return {error};
    }
    debugLog(`[AiAgent] Executing tool '${name}' with args:`, args);

    let action: StepAction|undefined;
    if (call.displayInfoFromArgs) {
      const {title, thought, action: callAction} = call.displayInfoFromArgs(args);
      action =
          typeof callAction === 'string' ? (callAction ? {kind: 'call', code: callAction} : undefined) : callAction;
      if (title) {
        yield {
          type: ResponseType.TITLE,
          callId,
          title,
        };
      }

      if (thought) {
        yield {
          type: ResponseType.THOUGHT,
          callId,
          thought,
        };
      }
    }

    const isOriginBlocked = (): boolean => {
      const allowedOriginResult = this.#allowedOrigin?.();
      return Boolean(allowedOriginResult && 'blocked' in allowedOriginResult);
    };

    const isAlwaysAllowed = call.permissionPrompt === PermissionPrompt.ALLOW_ONCE_OR_ALWAYS &&
        Boolean(this.#alwaysAllowedTools?.isAllowed(name as ToolName));

    // Turns an error thrown by the handler into an error result, so the other
    // calls in the same model response still run and the history keeps their
    // results. Races the handler against the abort signal so a hung tool call
    // does not block the agent loop after the user aborts the run.
    const runHandler = async(handlerOptions?: FunctionHandlerOptions): Promise<ToolResult<unknown>> => {
      const signal = handlerOptions?.signal;
      if (signal?.aborted) {
        return {error: 'Aborted'};
      }
      try {
        const handlerPromise =
            call.handler(args, isAlwaysAllowed ? {...handlerOptions, approved: true} : handlerOptions);
        if (!signal) {
          return await handlerPromise;
        }
        if (signal.aborted) {
          return {error: 'Aborted'};
        }
        return await new Promise<ToolResult<unknown>>((resolve, reject) => {
          const onAbort = (): void => {
            resolve({error: 'Aborted'});
          };
          signal.addEventListener('abort', onAbort, {once: true});
          handlerPromise.then(
              value => {
                signal.removeEventListener('abort', onAbort);
                resolve(value);
              },
              err => {
                signal.removeEventListener('abort', onAbort);
                reject(err);
              },
          );
        });
      } catch (err) {
        debugLog(`[AiAgent] Tool '${name}' threw:`, err);
        return {error: `Error: ${err instanceof Error ? err.message : String(err)}`};
      }
    };

    let result = await runHandler(options);
    if (options?.signal?.aborted) {
      return {error: 'Aborted'};
    }

    // Check 1: After first handler execution.
    // Navigation could have occurred during the async handler execution.
    if (isOriginBlocked()) {
      throw new CrossOriginError();
    }

    if ('requiresApproval' in result) {
      action = result.action ?? action;
      if (action) {
        yield {
          type: ResponseType.ACTION,
          callId,
          action,
          canceled: false,
        };
      }

      const sideEffectConfirmationPromiseWithResolvers = this.confirmSideEffect<PermissionDecision>();

      void sideEffectConfirmationPromiseWithResolvers.promise.then(decision => {
        Host.userMetrics.actionTaken(
            decision === PermissionDecision.REJECT ? Host.UserMetrics.Action.AiAssistanceSideEffectRejected :
                                                     Host.UserMetrics.Action.AiAssistanceSideEffectConfirmed,
        );
      });

      if (options?.signal?.aborted) {
        sideEffectConfirmationPromiseWithResolvers.resolve(PermissionDecision.REJECT);
      }

      const onAbort = (): void => {
        sideEffectConfirmationPromiseWithResolvers.resolve(PermissionDecision.REJECT);
      };

      options?.signal?.addEventListener('abort', onAbort, {once: true});

      yield {
        type: ResponseType.SIDE_EFFECT,
        callId,
        confirm: sideEffectConfirmationPromiseWithResolvers.resolve,
        description: result.description,
        permissionPrompt: call.permissionPrompt,
        permissionTitle: call.permissionTitle,
        toolName: name,
      };

      let decision = PermissionDecision.REJECT;
      try {
        decision = await sideEffectConfirmationPromiseWithResolvers.promise;
      } finally {
        options?.signal?.removeEventListener('abort', onAbort);
      }
      if (decision === PermissionDecision.ALLOW_ALWAYS) {
        this.#alwaysAllowedTools?.allow(name as ToolName);
      }
      if (decision === PermissionDecision.REJECT) {
        yield {
          type: ResponseType.ACTION,
          callId,
          action,
          output: 'Error: User denied code execution with side effects.',
          canceled: true,
        };
        debugLog(`[AiAgent] Tool '${name}' denied by user.`);
        return {
          denied: USER_DENIED_CALL,
        };
      }

      // Re-check allowed origin after the approval await to prevent a TOCTOU (Time-of-Check
      // to Time-of-Use) race condition where the page might have navigated cross-origin
      // while the user was confirming the action.
      // Check 2: After waiting for user approval.
      if (isOriginBlocked()) {
        throw new CrossOriginError();
      }

      result = await runHandler({
        ...options,
        approved: true,
      });
      if (options?.signal?.aborted) {
        return {error: 'Aborted'};
      }

      // Check 3: After second handler execution (approved run).
      // Navigation could have occurred during the async execution of the approved action.
      if (isOriginBlocked()) {
        throw new CrossOriginError();
      }
    }

    if ('result' in result) {
      yield {
        type: ResponseType.ACTION,
        callId,
        action,
        output: typeof result.result === 'string' ? result.result : JSON.stringify(result.result),
        widgets: result.widgets,
        canceled: false,
        toolName: name,
        autoApproved: isAlwaysAllowed,
        ...(result.loadedSkills ? {loadedSkills: result.loadedSkills} : {}),
      };
    }

    if ('error' in result) {
      yield {
        type: ResponseType.ACTION,
        callId,
        action,
        output: result.error,
        canceled: false,
        toolName: name,
      };
    }

    debugLog(`[AiAgent] Tool '${name}' result:`, result);

    if ('context' in result) {
      return {
        ...result,
        autoApproved: isAlwaysAllowed,
      };
    }

    return result as {result: unknown, widgets?: AiWidget[]};
  }

  async *
      #aidaFetch(request: Host.AidaClient.DoConversationRequest, options?: Host.AidaClient.DoConversationOptions):
          AsyncGenerator<AidaFetchResult, void, void> {
    let aidaResponse: Host.AidaClient.DoConversationResponse|undefined = undefined;
    let rpcId: Host.AidaClient.RpcGlobalId|undefined;

    const requestTimestamp = Math.floor(Date.now() * 1000);
    for await (aidaResponse of this.#aidaClient.doConversation(request, options)) {
      rpcId = aidaResponse.metadata.rpcGlobalId ?? rpcId;
      yield {
        rpcId,
        text: aidaResponse.explanation,
        functionCalls: aidaResponse.functionCalls,
        completed: aidaResponse.completed,
      };
    }

    if (isDebugMode() && aidaResponse) {
      const responseTimestamp = Math.floor(Date.now() * 1000);
      this.#structuredLog.push({
        request: structuredClone(request),
        aidaResponse,
        requestTimestamp,
        responseTimestamp,
      });
      try {
        Platform.HostRuntime.HOST_RUNTIME.getLocalStorage()?.setItem('aiAssistanceStructuredLog',
                                                                     JSON.stringify(this.#structuredLog));
      } catch (err) {
        console.warn('Failed to write to local storage "aiAssistanceStructuredLog":', err);
      }
    }
  }

  #createErrorResponse(error: ErrorType, validationUrl?: Platform.DevToolsPath.UrlString): ResponseData {
    // MAX_STEPS runs commit their history before yielding this error, so preserve subclass caches for follow-up requests.
    if (error !== ErrorType.MAX_STEPS) {
      this.clearCache();
    }
    if (error !== ErrorType.ABORT) {
      Host.userMetrics.actionTaken(Host.UserMetrics.Action.AiAssistanceError);
    }

    return {
      type: ResponseType.ERROR,
      error,
      ...(validationUrl ? {validationUrl} : {}),
    };
  }
}

/**
 * Validates and sanitizes raw follow-up suggestions from the model. Used for
 * `args.suggestions` from `suggestFollowUps` tool calls, and for parsed
 * `SUGGESTIONS:` text directives while V1 agents (`StylingAgent`,
 * `PerformanceAgent`) exist.
 *
 * Expects `parsed` to be a `string[]`, but accepts `unknown` because model
 * output is untrusted. Returns non-empty string items with whitespace
 * collapsed and each item truncated to `MAX_SUGGESTION_LENGTH`, or
 * `undefined` if `parsed` is not an array or no valid items remain.
 */
export function sanitizeSuggestionsList(parsed: unknown): [string, ...string[]]|undefined {
  if (!Array.isArray(parsed)) {
    return undefined;
  }
  const sanitized: string[] = [];
  for (const item of parsed) {
    if (typeof item !== 'string') {
      continue;
    }
    // Collapse multiple whitespace/newlines into a single space.
    const noExtraWhitespace = item.replace(/\s+/g, ' ').trim();
    if (noExtraWhitespace.length === 0) {
      continue;
    }
    sanitized.push(noExtraWhitespace.substring(0, MAX_SUGGESTION_LENGTH));
  }
  if (sanitized.length === 0) {
    return undefined;
  }
  return sanitized as [string, ...string[]];
}

function isSuggestFollowUpsCall(part: Host.AidaClient.Part): part is {functionCall: Host.AidaClient.AidaFunctionCall} {
  return 'functionCall' in part && part.functionCall.name === SUGGEST_FOLLOW_UPS_FUNCTION_NAME;
}

function isSuggestFollowUpsResponse(part: Host.AidaClient.Part): boolean {
  return 'functionResponse' in part && part.functionResponse.name === SUGGEST_FOLLOW_UPS_FUNCTION_NAME;
}

/**
 * Returns whether `content` exists, has at least one part, and every part
 * matches `predicate`. The length check is needed because `Array#every()`
 * returns `true` for an empty array, which would treat a message with no
 * parts as matching.
 */
function consistsOnlyOf(content: Host.AidaClient.Content|undefined,
                        predicate: (part: Host.AidaClient.Part) => boolean): boolean {
  return content !== undefined && content.parts.length > 0 && content.parts.every(predicate);
}

function withoutMaxStepsFinalPrompt(message: Host.AidaClient.Content): Host.AidaClient.Content {
  return {
    ...message,
    parts: message.parts.filter(part => !('text' in part && part.text === MAX_STEPS_FINAL_PROMPT)),
  };
}

/**
 * Returns whether `current` and `next` form an empty-text `suggestFollowUps`
 * step: a `MODEL` entry with only `suggestFollowUps` calls (no text), followed
 * by an entry with only their `functionResponse` parts.
 */
function isEmptyTextFollowUpStep(current: Host.AidaClient.Content, next: Host.AidaClient.Content|undefined): boolean {
  if (current.role !== Host.AidaClient.Role.MODEL) {
    return false;
  }
  return consistsOnlyOf(current, isSuggestFollowUpsCall) && consistsOnlyOf(next, isSuggestFollowUpsResponse);
}

/**
 * Returns `runEntries` without empty-text `suggestFollowUps` steps, and the
 * `suggestFollowUps` call from the last removed step.
 *
 * If history keeps these steps, the model treats them as examples and repeats
 * the empty-text call in later turns.
 */
function removeEmptyTextFollowUpSteps(runEntries: Host.AidaClient.Content[]):
    {entries: Host.AidaClient.Content[], removedCall?: Host.AidaClient.AidaFunctionCall} {
  const entries: Host.AidaClient.Content[] = [];
  let removedCall: Host.AidaClient.AidaFunctionCall|undefined;
  for (let i = 0; i < runEntries.length; i++) {
    if (isEmptyTextFollowUpStep(runEntries[i], runEntries[i + 1])) {
      removedCall = runEntries[i].parts.findLast(isSuggestFollowUpsCall)?.functionCall;
      i++;  // Also skip the step's `functionResponse` entry.
      continue;
    }
    entries.push(runEntries[i]);
  }
  return {entries, removedCall};
}

/**
 * Parses `suggestions` as a JSON array and returns its non-empty string items,
 * with whitespace collapsed and each item truncated to `MAX_SUGGESTION_LENGTH`.
 * Returns `undefined` if `suggestions` is not valid JSON, not an array, or no
 * items remain.
 *
 * This JSON-string sanitization wrapper remains only while V1 agents
 * (`StylingAgent`, `PerformanceAgent`) exist.
 */
export function sanitizeSuggestions(suggestions: string): [string, ...string[]]|undefined {
  try {
    return sanitizeSuggestionsList(JSON.parse(suggestions));
  } catch {
    return undefined;
  }
}

/**
 * Maps AIDA-specific client error instances to user-facing ErrorType enums.
 * This handles AIDA API failure modes such as quota exhaustion or blockages.
 * Other application-level errors (like CROSS_ORIGIN or MAX_STEPS) are handled separately.
 */
export function aidaErrorToErrorType(err: unknown): ErrorType {
  if (err instanceof Host.AidaClient.AidaAbortError) {
    return ErrorType.ABORT;
  }
  if (err instanceof Host.AidaClient.AidaBlockError) {
    return ErrorType.BLOCK;
  }
  if (err instanceof Host.AidaClient.AidaQuotaError) {
    return ErrorType.QUOTA;
  }
  if (err instanceof Host.AidaClient.AidaPayloadTooLargeError) {
    return ErrorType.PAYLOAD_TOO_LARGE;
  }
  if (err instanceof Host.AidaClient.AidaValidationRequiredError) {
    return ErrorType.VALIDATION_REQUIRED;
  }
  return ErrorType.UNKNOWN;
}

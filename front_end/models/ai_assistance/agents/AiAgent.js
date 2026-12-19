// Copyright 2024 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import * as Host from '../../../core/host/host.js';
import * as Platform from '../../../core/platform/platform.js';
import * as Root from '../../../core/root/root.js';
import * as SDK from '../../../core/sdk/sdk.js';
import * as AiUtils from '../../ai-utils/ai-utils.js';
import { dispatchAiAssistanceDoneEvent } from '../DOMHelpers.js';
const { debugLog, isDebugMode } = AiUtils.Debug;
const MAX_SUGGESTION_LENGTH = 200;
export const SUGGEST_FOLLOW_UPS_FUNCTION_NAME = 'suggestFollowUps';
const SUGGEST_FOLLOW_UPS_RECORDED_RESULT = 'Suggestions recorded.';
const SUGGEST_FOLLOW_UPS_MISSING_TEXT_RESULT = 'Suggestions recorded, but your response text was empty. Provide your final Markdown answer to the user now.';
const SUGGEST_FOLLOW_UPS_PREMATURE_RESULT = 'Ignored: call suggestFollowUps only in the final response after all other tool calls complete.';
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
export var ResponseType;
(function (ResponseType) {
    ResponseType["CONTEXT"] = "context";
    ResponseType["TITLE"] = "title";
    ResponseType["THOUGHT"] = "thought";
    ResponseType["ACTION"] = "action";
    ResponseType["SIDE_EFFECT"] = "side-effect";
    ResponseType["SUGGESTIONS"] = "suggestions";
    ResponseType["ANSWER"] = "answer";
    ResponseType["ERROR"] = "error";
    ResponseType["QUERYING"] = "querying";
    ResponseType["USER_QUERY"] = "user-query";
    ResponseType["CONTEXT_CHANGE"] = "context-change";
})(ResponseType || (ResponseType = {}));
export var ErrorType;
(function (ErrorType) {
    ErrorType["UNKNOWN"] = "unknown";
    ErrorType["ABORT"] = "abort";
    ErrorType["MAX_STEPS"] = "max-steps";
    ErrorType["BLOCK"] = "block";
    ErrorType["CROSS_ORIGIN"] = "cross-origin";
    ErrorType["QUOTA"] = "quota";
    ErrorType["PAYLOAD_TOO_LARGE"] = "payload-too-large";
    ErrorType["VALIDATION_REQUIRED"] = "validation-required";
})(ErrorType || (ErrorType = {}));
export var MultimodalInputType;
(function (MultimodalInputType) {
    MultimodalInputType["SCREENSHOT"] = "screenshot";
    MultimodalInputType["UPLOADED_IMAGE"] = "uploaded-image";
})(MultimodalInputType || (MultimodalInputType = {}));
/**
 * Controls whether server-side logging is allowed (defaults to `false`).
 *
 * Once `disable()` runs, `isAllowed()` stays `false`.
 */
export class ServerSideLoggingPolicy {
    #allowed;
    constructor(allowed = false) {
        this.#allowed = allowed;
    }
    isAllowed() {
        return this.#allowed;
    }
    disable() {
        // Irreversible: earlier turns remain in history and would leak if re-enabled.
        this.#allowed = false;
    }
}
export const MAX_STEPS = 20;
/**
 * The response sent for each function call that did not run because an
 * earlier call in the same model response switched the context. Every
 * `functionCall` in the history needs a matching `functionResponse`.
 */
const NOT_EXECUTED_AFTER_CONTEXT_CHANGE = 'Not executed: the conversation switched to a new context before this call ran.';
/**
 * The response sent to the model for a call that the user denied. Returned
 * under `{denied}` instead of `{error}` so logs distinguish user rejections
 * from tool failures. Instructs the model not to retry the denied tool in the
 * same turn, and points it to other calls' responses because they still run.
 */
const USER_DENIED_CALL = 'The user denied this call, so it did not run. Do not retry this call or issue another call to the same tool in this turn—even with modified arguments or rephrased reasoning—unless the user explicitly asks you to in a later message. Instead, respond to the user directly (for example, explain what was skipped or provide manual steps). Other calls in the same response were handled separately; check their responses.';
/**
 * Appended to the final tool step's `functionResponse` turn when a run reaches
 * `MAX_STEPS`, instructing the model to summarize its findings without calling
 * more tools.
 */
const MAX_STEPS_FINAL_PROMPT = 'You have reached the tool-call limit for this turn. Do NOT call any tools. Respond directly to the user ' +
    'with your final Markdown answer based on what you have gathered so far, and note anything that remains ' +
    'unverified.';
export class ConversationContext {
    /**
     * Returns true if the server-side logging is enabled when this context is active.
     * Currently only used for AI v2.
     */
    isLoggingEnabled() {
        return true;
    }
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
    isOriginAllowed(establishedOrigin) {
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
    async refresh() {
        return;
    }
    async getSuggestions() {
        return;
    }
    /**
     * Returns a detailed description of the context item for inclusion in the AI model prompt.
     * Currently only used by AiAgent2.
     */
    async getPromptDetails() {
        return null;
    }
    /**
     * Returns persistent facts about the context that are only sent to the model
     * once per conversation, reducing token usage in subsequent turns.
     * Return stable constant `PromptFact` references so `AiAgent2` can deduplicate them.
     * Currently only used by AiAgent2 (V1 agents use `addFact()`).
     */
    getPromptFacts() {
        return [];
    }
    /**
     * Returns a list of context details to display to the user in the UI.
     * Currently only used by AiAgent2.
     */
    async getUserFacingDetails() {
        return null;
    }
    /**
     * Returns initial UI widgets to display in the conversation context header
     * when this context is active (e.g. Core Web Vitals summary for a performance trace).
     * Used by PerformanceAgent and AiAgent2.
     */
    async getWidgets() {
        return [];
    }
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
export class AiAgent {
    #sessionId;
    #aidaClient;
    #serverSideLogging;
    confirmSideEffect;
    #functionDeclarations = new Map();
    #allowedOrigin;
    #targetManager;
    #alwaysAllowedTools;
    /**
     * Used in the debug mode and evals.
     */
    #structuredLog = [];
    /**
     * `context` does not change during `AiAgent.run()`, ensuring that calls to JS
     * have the correct `context`. We don't want element selection by the user to
     * change the `context` during an `AiAgent.run()`.
     */
    context;
    #history;
    #facts = new Set();
    constructor(opts) {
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
    async enhanceQuery(query) {
        return query;
    }
    currentFacts() {
        return this.#facts;
    }
    get history() {
        return [...this.#history];
    }
    get targetManager() {
        return this.#targetManager;
    }
    /**
     * Add a fact which will be sent for any subsequent requests.
     * Returns the new list of all facts.
     * Facts are never automatically removed.
     */
    addFact(fact) {
        this.#facts.add(fact);
        return this.#facts;
    }
    removeFact(fact) {
        return this.#facts.delete(fact);
    }
    clearFacts() {
        this.#facts.clear();
    }
    /**
     * Clears subclass-specific caches after a non-`MAX_STEPS` error (such as
     * cross-origin navigation, abort, or execution failure) when uncommitted
     * `runEntries` are discarded instead of committed to `#history`.
     */
    clearCache() {
    }
    /** Permanently disables server-side logging for subsequent requests. */
    disableServerSideLogging() {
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
    preambleFeatures() {
        return [];
    }
    buildRequest(part, role) {
        return this.#buildRequest(part, role, this.#history);
    }
    /**
     * Constructs the AIDA conversation request, accepting an explicit `history`
     * array so active runs can include uncommitted `runEntries` alongside `#history`.
     */
    #buildRequest(part, role, history) {
        const parts = Array.isArray(part) ? part : [part];
        const currentMessage = {
            parts,
            role,
        };
        const historicalContexts = history.length ? [...history] : undefined;
        const declarations = [];
        for (const [name, definition] of this.#functionDeclarations.entries()) {
            declarations.push({
                name,
                description: definition.description,
                parameters: definition.parameters,
            });
        }
        function validTemperature(temperature) {
            return typeof temperature === 'number' && temperature >= 0 ? temperature : undefined;
        }
        const enableAidaFunctionCalling = declarations.length;
        const userTier = Host.AidaClient.convertToUserTierEnum(this.userTier);
        const preamble = userTier === Host.AidaClient.UserTier.TESTERS ? this.preamble : undefined;
        const facts = Array.from(this.#facts);
        const request = {
            client: Host.AidaClient.CLIENT_NAME,
            current_message: currentMessage,
            preamble,
            historical_contexts: historicalContexts,
            facts: facts.length ? facts : undefined,
            ...(enableAidaFunctionCalling ? { function_declarations: declarations } : {}),
            options: {
                temperature: validTemperature(this.options.temperature),
                model_id: this.options.modelId || undefined,
            },
            metadata: {
                disable_user_content_logging: !this.#serverSideLogging.isAllowed(),
                string_session_id: this.#sessionId,
                user_tier: userTier,
                client_version: Root.Runtime.getChromeVersion() + this.preambleFeatures().map(feature => `+${feature}`).join(''),
            },
            functionality_type: enableAidaFunctionCalling ? Host.AidaClient.FunctionalityType.AGENTIC_CHAT :
                Host.AidaClient.FunctionalityType.CHAT,
            client_feature: this.clientFeature,
        };
        return request;
    }
    get sessionId() {
        return this.#sessionId;
    }
    /**
     * The AI has instructions to emit structured suggestions in their response. This
     * function parses for that.
     *
     * Note: currently only StylingAgent and PerformanceAgent utilize this, but
     * eventually all agents should support this.
     */
    parseTextResponseForSuggestions(text) {
        if (!text) {
            return { answer: '' };
        }
        const lines = text.split('\n');
        const answerLines = [];
        let suggestions;
        for (const line of lines) {
            const trimmed = line.trim();
            if (trimmed.startsWith('SUGGESTIONS:')) {
                suggestions = sanitizeSuggestions(trimmed.substring('SUGGESTIONS:'.length).trim());
            }
            else {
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
        const response = {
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
    parseTextResponse(response) {
        return this.parseTextResponseForSuggestions(response.trim());
    }
    async finalizeAnswer(answer) {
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
    declareFunction(name, declaration) {
        if (this.#functionDeclarations.has(name)) {
            throw new Error(`Duplicate function declaration ${name}`);
        }
        this.#functionDeclarations.set(name, declaration);
    }
    clearDeclaredFunctions() {
        this.#functionDeclarations.clear();
    }
    /**
     * Executed immediately after the current context is populated with the selected
     * context and before the request is built.
     */
    async preRun() {
    }
    /**
     * Appends the completed run's messages to `#history` and notifies subclasses
     * to promote their in-flight run drafts.
     */
    #commitRun(runEntries) {
        this.#history.push(...runEntries);
        this.onRunCommitted();
    }
    /**
     * Called after `#commitRun()` appends a run's messages to `#history` on final
     * answers, `CONTEXT_CHANGE`, and `MAX_STEPS`, and skipped on aborts, errors,
     * or early generator exits. Subclasses can override this method to promote
     * per-run draft state to session state.
     */
    onRunCommitted() {
    }
    async *run(initialQuery, options, multimodalInput) {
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
        const query = multimodalInput ? [{ text: enhancedQuery }, multimodalInput.input] : [{ text: enhancedQuery }];
        const runEntries = [];
        let latestSuggestions;
        // Request is built here to capture history up to this point.
        let request = this.#buildRequest(query, Host.AidaClient.Role.USER, [...this.#history, ...runEntries]);
        const clientFeatureName = Host.AidaClient.getClientFeatureName(this.clientFeature);
        debugLog(`[AiAgent] Starting conversation with client ${clientFeatureName}, userTier ${this.userTier}`);
        yield* this.handleContextDetails(options.selected);
        // Iterations 0..MAX_STEPS - 1 may call tools; iteration MAX_STEPS is a tool-free final step.
        for (let i = 0; i <= MAX_STEPS; i++) {
            const isLastStep = i === MAX_STEPS;
            yield {
                type: "querying" /* ResponseType.QUERYING */,
            };
            if (i === 0) {
                debugLog('[AiAgent] Step 1: Sending user prompt to model:', enhancedQuery);
            }
            else {
                debugLog(`[AiAgent] Step ${i + 1}: Sending request to model:`, request.current_message);
            }
            let rpcId;
            let textResponse = '';
            let functionCalls;
            const fetchOptions = {
                signal: options.signal,
                ...(isLastStep ? { disableFunctionCalling: true } : {}),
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
                            type: "answer" /* ResponseType.ANSWER */,
                            text: partialAnswer,
                            complete: false,
                        };
                    }
                }
            }
            catch (err) {
                debugLog('Error calling the AIDA API', err);
                const error = aidaErrorToErrorType(err);
                if (isLastStep && error !== "abort" /* ErrorType.ABORT */ && error !== "block" /* ErrorType.BLOCK */ &&
                    error !== "validation-required" /* ErrorType.VALIDATION_REQUIRED */) {
                    yield this.#commitAndCreateMaxStepsError(runEntries, request.current_message);
                }
                else {
                    const validationUrl = err instanceof Host.AidaClient.AidaValidationRequiredError ? err.validationUrl : undefined;
                    yield this.#createErrorResponse(error, validationUrl);
                }
                break;
            }
            const hasTextResponse = Boolean(textResponse.trim());
            // `FunctionCalls` is non-empty when defined, so `functionCalls?.every(...)` is true
            // only when the model called `suggestFollowUps` without any other tools.
            const onlySuggestFollowUps = Boolean(functionCalls?.every(call => call.name === SUGGEST_FOLLOW_UPS_FUNCTION_NAME));
            const hasActionCalls = Boolean(functionCalls && !onlySuggestFollowUps);
            if (isLastStep && (!hasTextResponse || hasActionCalls)) {
                debugLog('[AiAgent] Last step returned no usable answer; yielding MAX_STEPS error:', { rpcId, functionCalls });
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
            const nextParts = i === MAX_STEPS - 1 ? [...outcome.functionResponses, { text: MAX_STEPS_FINAL_PROMPT }] :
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
    #commitAndCreateMaxStepsError(runEntries, lastStepMessage) {
        runEntries.push(withoutMaxStepsFinalPrompt(lastStepMessage));
        this.#commitRun(runEntries);
        return this.#createErrorResponse("max-steps" /* ErrorType.MAX_STEPS */);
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
    async *#handleFinalResponse(stepIndex, textResponse, functionCalls, rpcId, runEntries, latestSuggestions) {
        if (!textResponse.trim()) {
            debugLog('[AiAgent] Model returned an empty text response without tool calls:', { step: stepIndex + 1, rpcId, functionCalls });
            yield this.#createErrorResponse("unknown" /* ErrorType.UNKNOWN */);
            return;
        }
        const parsedResponse = this.parseTextResponse(textResponse);
        debugLog(`[AiAgent] Step ${stepIndex + 1}: Model returned text response:`, parsedResponse.answer);
        const { entries, removedCall } = removeEmptyTextFollowUpSteps(runEntries);
        const finalCalls = functionCalls ?? (removedCall ? [removedCall] : undefined);
        const modelParts = [{ text: parsedResponse.answer }];
        if (finalCalls) {
            modelParts.push(...finalCalls.map(functionCall => ({ functionCall })));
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
                        response: { result: SUGGEST_FOLLOW_UPS_RECORDED_RESULT },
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
    async #createCompletedAnswer(text, rpcId, suggestions) {
        Host.userMetrics.actionTaken(Host.UserMetrics.Action.AiAssistanceAnswerReceived);
        return await this.finalizeAnswer({
            type: "answer" /* ResponseType.ANSWER */,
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
    async *#runFunctionCalls(functionCalls, textResponse, options, runEntries) {
        // Each call keeps its own `thoughtSignature`, if it has one.
        const modelParts = textResponse.trim() ? [{ text: textResponse }] : [];
        modelParts.push(...functionCalls.map(functionCall => ({ functionCall })));
        runEntries.push({
            parts: modelParts,
            role: Host.AidaClient.Role.MODEL,
        });
        const onlySuggestFollowUps = functionCalls.every(call => call.name === SUGGEST_FOLLOW_UPS_FUNCTION_NAME);
        const functionResponses = [];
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
                    yield this.#createErrorResponse("abort" /* ErrorType.ABORT */);
                    return { type: 'stopped' };
                }
                if ('context' in result) {
                    functionResponses.push(...this.#contextChangeResponses(functionCall, functionCalls.slice(index + 1), result.description));
                    runEntries.push({
                        parts: functionResponses,
                        role: Host.AidaClient.Role.ROLE_UNSPECIFIED,
                    });
                    this.#commitRun(runEntries);
                    yield {
                        type: "context-change" /* ResponseType.CONTEXT_CHANGE */,
                        description: result.description,
                        context: result.context,
                        widgets: result.widgets,
                        toolName: functionCall.name,
                        autoApproved: result.autoApproved,
                    };
                    return { type: 'contextChanged' };
                }
                functionResponses.push({
                    functionResponse: {
                        name: functionCall.name,
                        // Widgets and UI telemetry metadata are not sent back to the LLM.
                        response: {
                            ...result,
                            widgets: undefined,
                            ...('loadedSkills' in result ? { loadedSkills: undefined } : {}),
                        },
                    },
                });
            }
        }
        catch (err) {
            if (err instanceof CrossOriginError) {
                yield this.#createErrorResponse("cross-origin" /* ErrorType.CROSS_ORIGIN */);
                return { type: 'stopped' };
            }
            debugLog('Error handling function call', err);
            yield this.#createErrorResponse("unknown" /* ErrorType.UNKNOWN */);
            return { type: 'stopped' };
        }
        return { type: 'responses', functionResponses };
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
    #contextChangeResponses(switchingCall, skippedCalls, description) {
        return [
            {
                functionResponse: {
                    name: switchingCall.name,
                    response: { result: description },
                },
            },
            ...skippedCalls.map(skippedCall => ({
                functionResponse: {
                    name: skippedCall.name,
                    response: { result: NOT_EXECUTED_AFTER_CONTEXT_CHANGE },
                },
            })),
        ];
    }
    async *#callFunction(name, args, options) {
        const callId = crypto.randomUUID();
        const call = this.#functionDeclarations.get(name);
        if (!call) {
            // Answer with an error instead of throwing, so the other calls in the
            // same model response still run and the history keeps their results.
            const error = `Error: Function ${name} is not found.`;
            debugLog(`[AiAgent] Tool '${name}' is not declared.`);
            yield {
                type: "action" /* ResponseType.ACTION */,
                callId,
                output: error,
                canceled: false,
            };
            return { error };
        }
        debugLog(`[AiAgent] Executing tool '${name}' with args:`, args);
        let action;
        if (call.displayInfoFromArgs) {
            const { title, thought, action: callAction } = call.displayInfoFromArgs(args);
            action = callAction;
            if (title) {
                yield {
                    type: "title" /* ResponseType.TITLE */,
                    callId,
                    title,
                };
            }
            if (thought) {
                yield {
                    type: "thought" /* ResponseType.THOUGHT */,
                    callId,
                    thought,
                };
            }
        }
        const isOriginBlocked = () => {
            const allowedOriginResult = this.#allowedOrigin?.();
            return Boolean(allowedOriginResult && 'blocked' in allowedOriginResult);
        };
        const isAlwaysAllowed = call.permissionPrompt === "allow-once-or-always" /* PermissionPrompt.ALLOW_ONCE_OR_ALWAYS */ &&
            Boolean(this.#alwaysAllowedTools?.isAllowed(name));
        // Turns an error thrown by the handler into an error result, so the other
        // calls in the same model response still run and the history keeps their
        // results. Races the handler against the abort signal so a hung tool call
        // does not block the agent loop after the user aborts the run.
        const runHandler = async (handlerOptions) => {
            const signal = handlerOptions?.signal;
            if (signal?.aborted) {
                return { error: 'Aborted' };
            }
            try {
                const handlerPromise = call.handler(args, isAlwaysAllowed ? { ...handlerOptions, approved: true } : handlerOptions);
                if (!signal) {
                    return await handlerPromise;
                }
                if (signal.aborted) {
                    return { error: 'Aborted' };
                }
                return await new Promise((resolve, reject) => {
                    const onAbort = () => {
                        resolve({ error: 'Aborted' });
                    };
                    signal.addEventListener('abort', onAbort, { once: true });
                    handlerPromise.then(value => {
                        signal.removeEventListener('abort', onAbort);
                        resolve(value);
                    }, err => {
                        signal.removeEventListener('abort', onAbort);
                        reject(err);
                    });
                });
            }
            catch (err) {
                debugLog(`[AiAgent] Tool '${name}' threw:`, err);
                return { error: `Error: ${err instanceof Error ? err.message : String(err)}` };
            }
        };
        let result = await runHandler(options);
        if (options?.signal?.aborted) {
            return { error: 'Aborted' };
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
                    type: "action" /* ResponseType.ACTION */,
                    callId,
                    action,
                    canceled: false,
                };
            }
            const sideEffectConfirmationPromiseWithResolvers = this.confirmSideEffect();
            void sideEffectConfirmationPromiseWithResolvers.promise.then(decision => {
                Host.userMetrics.actionTaken(decision === "reject" /* PermissionDecision.REJECT */ ? Host.UserMetrics.Action.AiAssistanceSideEffectRejected :
                    Host.UserMetrics.Action.AiAssistanceSideEffectConfirmed);
            });
            if (options?.signal?.aborted) {
                sideEffectConfirmationPromiseWithResolvers.resolve("reject" /* PermissionDecision.REJECT */);
            }
            const onAbort = () => {
                sideEffectConfirmationPromiseWithResolvers.resolve("reject" /* PermissionDecision.REJECT */);
            };
            options?.signal?.addEventListener('abort', onAbort, { once: true });
            yield {
                type: "side-effect" /* ResponseType.SIDE_EFFECT */,
                callId,
                confirm: sideEffectConfirmationPromiseWithResolvers.resolve,
                description: result.description,
                permissionPrompt: call.permissionPrompt,
                permissionTitle: call.permissionTitle,
                toolName: name,
            };
            let decision = "reject" /* PermissionDecision.REJECT */;
            try {
                decision = await sideEffectConfirmationPromiseWithResolvers.promise;
            }
            finally {
                options?.signal?.removeEventListener('abort', onAbort);
            }
            if (decision === "allow-always" /* PermissionDecision.ALLOW_ALWAYS */) {
                this.#alwaysAllowedTools?.allow(name);
            }
            if (decision === "reject" /* PermissionDecision.REJECT */) {
                yield {
                    type: "action" /* ResponseType.ACTION */,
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
                return { error: 'Aborted' };
            }
            // Check 3: After second handler execution (approved run).
            // Navigation could have occurred during the async execution of the approved action.
            if (isOriginBlocked()) {
                throw new CrossOriginError();
            }
        }
        if ('result' in result) {
            yield {
                type: "action" /* ResponseType.ACTION */,
                callId,
                action,
                output: typeof result.result === 'string' ? result.result : JSON.stringify(result.result),
                widgets: result.widgets,
                canceled: false,
                toolName: name,
                autoApproved: isAlwaysAllowed,
                ...(result.loadedSkills ? { loadedSkills: result.loadedSkills } : {}),
            };
        }
        if ('error' in result) {
            yield {
                type: "action" /* ResponseType.ACTION */,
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
        return result;
    }
    async *#aidaFetch(request, options) {
        let aidaResponse = undefined;
        let rpcId;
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
                Platform.HostRuntime.HOST_RUNTIME.getLocalStorage()?.setItem('aiAssistanceStructuredLog', JSON.stringify(this.#structuredLog));
            }
            catch (err) {
                console.warn('Failed to write to local storage "aiAssistanceStructuredLog":', err);
            }
        }
    }
    #createErrorResponse(error, validationUrl) {
        // MAX_STEPS runs commit their history before yielding this error, so preserve subclass caches for follow-up requests.
        if (error !== "max-steps" /* ErrorType.MAX_STEPS */) {
            this.clearCache();
        }
        if (error !== "abort" /* ErrorType.ABORT */) {
            Host.userMetrics.actionTaken(Host.UserMetrics.Action.AiAssistanceError);
        }
        return {
            type: "error" /* ResponseType.ERROR */,
            error,
            ...(validationUrl ? { validationUrl } : {}),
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
export function sanitizeSuggestionsList(parsed) {
    if (!Array.isArray(parsed)) {
        return undefined;
    }
    const sanitized = [];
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
    return sanitized;
}
function isSuggestFollowUpsCall(part) {
    return 'functionCall' in part && part.functionCall.name === SUGGEST_FOLLOW_UPS_FUNCTION_NAME;
}
function isSuggestFollowUpsResponse(part) {
    return 'functionResponse' in part && part.functionResponse.name === SUGGEST_FOLLOW_UPS_FUNCTION_NAME;
}
/**
 * Returns whether `content` exists, has at least one part, and every part
 * matches `predicate`. The length check is needed because `Array#every()`
 * returns `true` for an empty array, which would treat a message with no
 * parts as matching.
 */
function consistsOnlyOf(content, predicate) {
    return content !== undefined && content.parts.length > 0 && content.parts.every(predicate);
}
function withoutMaxStepsFinalPrompt(message) {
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
function isEmptyTextFollowUpStep(current, next) {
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
function removeEmptyTextFollowUpSteps(runEntries) {
    const entries = [];
    let removedCall;
    for (let i = 0; i < runEntries.length; i++) {
        if (isEmptyTextFollowUpStep(runEntries[i], runEntries[i + 1])) {
            removedCall = runEntries[i].parts.findLast(isSuggestFollowUpsCall)?.functionCall;
            i++; // Also skip the step's `functionResponse` entry.
            continue;
        }
        entries.push(runEntries[i]);
    }
    return { entries, removedCall };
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
export function sanitizeSuggestions(suggestions) {
    try {
        return sanitizeSuggestionsList(JSON.parse(suggestions));
    }
    catch {
        return undefined;
    }
}
/**
 * Maps AIDA-specific client error instances to user-facing ErrorType enums.
 * This handles AIDA API failure modes such as quota exhaustion or blockages.
 * Other application-level errors (like CROSS_ORIGIN or MAX_STEPS) are handled separately.
 */
export function aidaErrorToErrorType(err) {
    if (err instanceof Host.AidaClient.AidaAbortError) {
        return "abort" /* ErrorType.ABORT */;
    }
    if (err instanceof Host.AidaClient.AidaBlockError) {
        return "block" /* ErrorType.BLOCK */;
    }
    if (err instanceof Host.AidaClient.AidaQuotaError) {
        return "quota" /* ErrorType.QUOTA */;
    }
    if (err instanceof Host.AidaClient.AidaPayloadTooLargeError) {
        return "payload-too-large" /* ErrorType.PAYLOAD_TOO_LARGE */;
    }
    if (err instanceof Host.AidaClient.AidaValidationRequiredError) {
        return "validation-required" /* ErrorType.VALIDATION_REQUIRED */;
    }
    return "unknown" /* ErrorType.UNKNOWN */;
}
//# sourceMappingURL=AiAgent.js.map
// Copyright 2023 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as Common from '../common/common.js';
import * as Platform from '../platform/platform.js';
import * as Root from '../root/root.js';

import {
  AidaAccessPreconditions,
  type AidaChunkResponse,
  type AidaFunctionCall,
  AidaInferenceLanguage,
  type AidaRegisterClientEvent,
  ClientFeature,
  type CompletionRequest,
  type CompletionResponse,
  debugLog,
  type DoConversationOptions,
  type DoConversationRequest,
  type DoConversationResponse,
  FunctionalityType,
  type GenerateCodeRequest,
  type GenerateCodeResponse,
  type GenerationSample,
  RecitationAction,
  type ResponseMetadata,
  Role,
  UserTier,
} from './AidaClientTypes.js';
import {
  AidaAbortError,
  AidaBlockError,
  classifyRequestError,
  mapError,
  StreamChunkParseError,
} from './AidaErrors.js';
import {gcaChunkResponseToAidaChunkResponse} from './AidaGcaTranslation.js';
import * as DispatchHttpRequestClient from './DispatchHttpRequestClient.js';
import * as GcaClient from './GcaClient.js';
import type {GenerateContentResponse} from './GcaTypes.js';
import {InspectorFrontendHostInstance} from './InspectorFrontendHost.js';
import {
  type AidaClientResult,
  type AidaCodeCompleteResult,
  EnumeratedHistogram,
  type SyncInformation,
} from './InspectorFrontendHostAPI.js';
import {bindOutputStream, discardOutputStream} from './ResourceLoader.js';
import * as UserMetrics from './UserMetrics.js';

export * from './AidaClientTypes.js';
export {
  AidaAbortError,
  AidaBlockError,
  AidaClientError,
  AidaInvalidJsonResponseError,
  AidaPayloadTooLargeError,
  AidaPermissionDeniedError,
  AidaQuotaError,
  AidaTimeoutError,
  AidaUnknownError,
  AidaValidationRequiredError,
  isPayloadTooLargeError,
  isQuotaError,
  mapError,
} from './AidaErrors.js';

export const CLIENT_NAME = 'CHROME_DEVTOOLS';
export const SERVICE_NAME = 'aidaService';

const CODE_CHUNK_SEPARATOR = (lang = ''): string => ('\n`````' + lang + '\n');

const AidaLanguageToMarkdown: Record<AidaInferenceLanguage, string> = {
  [AidaInferenceLanguage.CPP]: 'cpp',
  [AidaInferenceLanguage.PYTHON]: 'py',
  [AidaInferenceLanguage.KOTLIN]: 'kt',
  [AidaInferenceLanguage.JAVA]: 'java',
  [AidaInferenceLanguage.JAVASCRIPT]: 'js',
  [AidaInferenceLanguage.GO]: 'go',
  [AidaInferenceLanguage.TYPESCRIPT]: 'ts',
  [AidaInferenceLanguage.HTML]: 'html',
  [AidaInferenceLanguage.BASH]: 'sh',
  [AidaInferenceLanguage.CSS]: 'css',
  [AidaInferenceLanguage.DART]: 'dart',
  [AidaInferenceLanguage.JSON]: 'json',
  [AidaInferenceLanguage.MARKDOWN]: 'md',
  [AidaInferenceLanguage.VUE]: 'vue',
  [AidaInferenceLanguage.XML]: 'xml',
  [AidaInferenceLanguage.UNKNOWN]: 'unknown',
};

function conversationSurfaceHistogram(feature: ClientFeature): UserMetrics.AiClientSurfaceHistogram|undefined {
  switch (feature) {
    case ClientFeature.CHROME_DEVTOOLS_V2_AGENT:
      return EnumeratedHistogram.AiClientRequestResultAiAssistance;
    case ClientFeature.CHROME_CONSOLE_INSIGHTS:
      return EnumeratedHistogram.AiClientRequestResultConsoleInsights;
    case ClientFeature.CHROME_CONVERSATION_SUMMARY_AGENT:
      return EnumeratedHistogram.AiClientRequestResultConversationSummary;
    case ClientFeature.CHROME_PERFORMANCE_ANNOTATIONS_AGENT:
      return EnumeratedHistogram.AiClientRequestResultPerformanceAnnotations;
    default:
      // Legacy V1 per-panel agents intentionally omit surface slices and record only to the aggregate histogram.
      return undefined;
  }
}

/**
 * Returns a closure that records the request outcome histogram once per call.
 * One-shot recording prevents inner validation branches and outer catch blocks from double-counting outcomes.
 */
function createOutcomeRecorder(surfaceHistogram?: UserMetrics.AiClientSurfaceHistogram):
    (result: UserMetrics.AiClientRequestResult) => void {
  let recorded = false;
  return (result: UserMetrics.AiClientRequestResult): void => {
    if (recorded) {
      return;
    }
    recorded = true;
    UserMetrics.userMetrics.aiClientRequestResult(result, surfaceHistogram);
  };
}

interface AiStream {
  write: (data: string) => Promise<void>;
  close: () => Promise<void>;
  read: () => Promise<string|null>;
  fail: (e: Error) => void;
}

const STREAM_DELIMITER_CHARS = new Set([' ', '\t', '\r', '\n', '[', ',', ']']);

/**
 * Reads complete `{...}` JSON objects from a stream that can split text anywhere.
 *
 * The browser sends raw network pieces, so one JSON object can arrive across
 * multiple `push()` calls. For example:
 *   push('[{"text":"Hi"}, {"text":"if (x) {') -> returns [{text: 'Hi'}], keeps '{"text":"if (x) {'
 *   push(' return 1; }"}]')                   -> returns [{text: 'if (x) { return 1; }'}]
 *
 * We count `{` and `}` outside quotes so braces inside text (like `"if (x) {"`)
 * do not close an object early. Call `finish()` when the stream ends to catch
 * any cut-off object still left in the buffer.
 */
export class JsonObjectStreamParser {
  // Unfinished object text waiting for the next chunk.
  #buffer = '';
  // Count of open `{` minus `}` outside strings. 0 means we are between objects.
  #braceDepth = 0;
  // True while reading inside `"..."`, where `{` and `}` are plain text.
  #inString = false;
  // True right after `\` inside a string so `\"` does not end the string.
  #escaped = false;

  push(chunk: string): unknown[] {
    // Start scanning at the new text; everything before it was already scanned.
    const startIndex = this.#buffer.length;
    this.#buffer += chunk;
    const parsed: unknown[] = [];
    // Index right after the last parsed object or skipped `[`, `,`, `]`, or space.
    // When `{` starts an object, `consumedUntil` already points at that `{`.
    let consumedUntil = 0;

    for (let i = startIndex; i < this.#buffer.length; ++i) {
      const ch = this.#buffer[i];
      if (this.#inString) {
        // Inside quotes, only `\` escapes and the closing `"` matter.
        if (this.#escaped) {
          this.#escaped = false;
        } else if (ch === '\\') {
          this.#escaped = true;
        } else if (ch === '"') {
          this.#inString = false;
        }
        continue;
      }
      if (this.#braceDepth === 0) {
        // Outside an object, skip whitespace and array brackets/commas (`[`, `,`, `]`).
        if (ch === '{') {
          this.#braceDepth = 1;
        } else if (STREAM_DELIMITER_CHARS.has(ch)) {
          consumedUntil = i + 1;
        } else {
          throw new StreamChunkParseError('Cannot parse chunk: ' + this.#buffer.slice(consumedUntil));
        }
        continue;
      }
      if (ch === '"') {
        this.#inString = true;
      } else if (ch === '{') {
        ++this.#braceDepth;
      } else if (ch === '}' && --this.#braceDepth === 0) {
        const raw = this.#buffer.slice(consumedUntil, i + 1);
        consumedUntil = i + 1;
        try {
          parsed.push(JSON.parse(raw));
        } catch (error) {
          throw new StreamChunkParseError('Cannot parse chunk: ' + raw, {cause: error});
        }
      }
    }

    // Keep only an unfinished object for the next `push()`.
    if (consumedUntil > 0) {
      this.#buffer = this.#buffer.slice(consumedUntil);
    }
    return parsed;
  }

  finish(): void {
    // `push()` removes every complete object and skipped delimiter, so any
    // text left here means the stream ended mid-object.
    if (this.#buffer.length > 0) {
      throw new StreamChunkParseError('Cannot parse chunk: ' + this.#buffer);
    }
  }
}

export class AidaClient {
  // Delegate client
  #gcaClient = new GcaClient.GcaClient();

  static buildConsoleInsightsRequest(input: string): DoConversationRequest {
    const disallowLogging = Root.Runtime.hostConfig.aidaAvailability?.disallowLogging ?? true;
    const chromeVersion = Root.Runtime.getChromeVersion();
    if (!chromeVersion) {
      throw new Error('Cannot determine Chrome version');
    }
    const request: DoConversationRequest = {
      current_message: {parts: [{text: input}], role: Role.USER},
      client: CLIENT_NAME,
      functionality_type: FunctionalityType.EXPLAIN_ERROR,
      client_feature: ClientFeature.CHROME_CONSOLE_INSIGHTS,
      metadata: {
        disable_user_content_logging: disallowLogging,
        client_version: chromeVersion,
      },
    };

    let temperature = -1;
    let modelId;
    if (Root.Runtime.hostConfig.devToolsConsoleInsights?.enabled) {
      temperature = Root.Runtime.hostConfig.devToolsConsoleInsights.temperature ?? -1;
      modelId = Root.Runtime.hostConfig.devToolsConsoleInsights.modelId;
    }
    if (temperature >= 0) {
      request.options ??= {};
      request.options.temperature = temperature;
    }
    if (modelId) {
      request.options ??= {};
      request.options.model_id = modelId;
    }
    return request;
  }

  static async checkAccessPreconditions(): Promise<AidaAccessPreconditions> {
    if (!Platform.HostRuntime.HOST_RUNTIME.getOnLine()) {
      return AidaAccessPreconditions.NO_INTERNET;
    }

    const syncInfo = await new Promise<SyncInformation>(
        resolve => InspectorFrontendHostInstance.getSyncInformation(syncInfo => resolve(syncInfo)));
    if (!syncInfo.accountEmail) {
      return AidaAccessPreconditions.NO_ACCOUNT_EMAIL;
    }

    if (syncInfo.isSyncPaused) {
      return AidaAccessPreconditions.SYNC_IS_PAUSED;
    }

    return AidaAccessPreconditions.AVAILABLE;
  }

  async *
      doConversation(request: DoConversationRequest, options?: DoConversationOptions):
          AsyncGenerator<DoConversationResponse, void, void> {
    if (!InspectorFrontendHostInstance.dispatchHttpRequest) {
      throw new Error('dispatchHttpRequest is not available');
    }

    // Defaults to ABORTED so early caller exits (`break` / `return`) before `completed: true` record as aborted.
    let outcome = UserMetrics.AiClientRequestResult.ABORTED;
    let abortListener: (() => void)|undefined;
    let streamId: number|undefined;
    try {
      if (options?.signal?.aborted) {
        throw new AidaAbortError();
      }

      const stream = (() => {
        let {promise, resolve, reject} = Promise.withResolvers<string|null>();
        // Prevent unhandled promise rejections if stream.fail() is called after
        // doConversation has already exited early (e.g. on recitation block or abort).
        // Active readers calling await stream.read() will still receive the rejection.
        promise.catch(() => {});
        abortListener = () => {
          reject(new AidaAbortError());
        };
        options?.signal?.addEventListener('abort', abortListener, {once: true});
        return {
          write: async(data: string): Promise<void> => {
            resolve(data);
            ({promise, resolve, reject} = Promise.withResolvers<string|null>());
            promise.catch(() => {});
          },
          close: async(): Promise<void> => {
            resolve(null);
          },
          read: (): Promise<string|null> => {
            return promise;
          },
          fail: (e: Error) => reject(e),
        };
      })();
      streamId = bindOutputStream(stream);

      let response;
      if (this.#gcaClient.enabled()) {
        // Inline and remove the else clause after migration
        response = this.#gcaClient.conversationRequest(request, streamId, options);
      } else {
        response = DispatchHttpRequestClient.makeHttpRequest({
          service: SERVICE_NAME,
          path: '/v1/aida:doConversation',
          method: 'POST',
          body: JSON.stringify(request),
          streamId,
        },
                                                             options);
      }
      response.then(
          () => {
            void stream.close();
          },
          err => {
            debugLog('doConversation failed with error:', JSON.stringify(err));
            stream.fail(mapError(err));
          });
      for await (const chunk of this.#handleResponseStream(stream)) {
        if (chunk.completed) {
          outcome = UserMetrics.AiClientRequestResult.SUCCESS;
        }
        yield chunk;
      }
    } catch (err) {
      outcome = classifyRequestError(err);
      throw err;
    } finally {
      UserMetrics.userMetrics.aiClientRequestResult(outcome, conversationSurfaceHistogram(request.client_feature));
      if (options?.signal && abortListener) {
        options.signal.removeEventListener('abort', abortListener);
      }
      if (streamId !== undefined) {
        discardOutputStream(streamId);
      }
    }
  }

  async * #handleResponseStream(stream: AiStream): AsyncGenerator<DoConversationResponse, void, void> {
    let chunk;
    const text = [];
    let inCodeChunk = false;
    const functionCalls: AidaFunctionCall[] = [];
    let metadata: ResponseMetadata = {rpcGlobalId: 0};
    let finishReason: string|undefined;
    const parser = new JsonObjectStreamParser();
    while ((chunk = await stream.read()) !== null) {
      debugLog('doConversation stream chunk:', chunk);
      let textUpdated = false;
      const rawObjects = parser.push(chunk);
      const results: AidaChunkResponse[] = this.#gcaClient.enabled() ?
          (rawObjects as GenerateContentResponse[]).flatMap(gcaChunkResponseToAidaChunkResponse) :
          rawObjects as AidaChunkResponse[];

      for (const result of results) {
        // Later chunks (e.g. a trailing metadata-only chunk) may omit `finishReason`, so keep the previous one.
        finishReason = result.finishReason ?? finishReason;
        if (result.metadata) {
          metadata = {
            ...metadata,
            ...result.metadata,
          };
          if (metadata?.attributionMetadata?.attributionAction === RecitationAction.BLOCK) {
            throw new AidaBlockError(result.blockMessage);
          }
        }
        if (result.textChunk) {
          if (inCodeChunk) {
            text.push(CODE_CHUNK_SEPARATOR());
            inCodeChunk = false;
          }

          text.push(result.textChunk.text);
          textUpdated = true;
        } else if (result.codeChunk) {
          if (!inCodeChunk) {
            const language = AidaLanguageToMarkdown[result.codeChunk.inferenceLanguage as AidaInferenceLanguage] ?? '';
            text.push(CODE_CHUNK_SEPARATOR(language));
            inCodeChunk = true;
          }

          text.push(result.codeChunk.code);
          textUpdated = true;
        } else if (result.functionCallChunk) {
          functionCalls.push({
            name: result.functionCallChunk.functionCall.name,
            args: result.functionCallChunk.functionCall.args,
            thoughtSignature: result.functionCallChunk.functionCall.thoughtSignature,
          });
        } else if ('error' in result) {
          throw mapError(result.error);
        } else if (!result.metadata) {
          // Chunks from thought-only parts or trailing metadata-only chunks lack text or function calls
          // and carry only metadata.
          throw new Error(`Unknown chunk result ${JSON.stringify(result)}`);
        }
      }
      if (textUpdated) {
        yield {
          explanation: text.join('') + (inCodeChunk ? CODE_CHUNK_SEPARATOR() : ''),
          metadata,
          completed: false,
        };
      }
    }
    parser.finish();
    // A non-block reason, e.g. MAX_TOKENS, fails the request only if the stream produced no output.
    if (finishReason && !text.length && !functionCalls.length) {
      throw mapError({status: finishReason, message: `GCA response finished with ${finishReason}`});
    }
    yield {
      explanation: text.join('') + (inCodeChunk ? CODE_CHUNK_SEPARATOR() : ''),
      metadata,
      functionCalls: functionCalls.length ? functionCalls as [AidaFunctionCall, ...AidaFunctionCall[]] : undefined,
      completed: true,
    };
  }

  registerClientEvent(clientEvent: AidaRegisterClientEvent): Promise<AidaClientResult> {
    if (this.#gcaClient.enabled()) {
      return this.#gcaClient.registerClientEvent(clientEvent);
    }
    const {promise, resolve} = Promise.withResolvers<AidaClientResult>();

    InspectorFrontendHostInstance.registerAidaClientEvent(
        JSON.stringify({
          client: CLIENT_NAME,
          event_time: new Date().toISOString(),
          ...clientEvent,
        }),
        resolve,
    );

    return promise;
  }

  async completeCode(request: CompletionRequest): Promise<CompletionResponse|null> {
    if (!InspectorFrontendHostInstance.aidaCodeComplete) {
      throw new Error('aidaCodeComplete is not available');
    }

    const recordOutcome = createOutcomeRecorder(EnumeratedHistogram.AiClientRequestResultCodeComplete);
    try {
      if (this.#gcaClient.enabled()) {
        try {
          const result = await this.#gcaClient.completeCode(request);
          recordOutcome(UserMetrics.AiClientRequestResult.SUCCESS);
          return result;
        } catch (err) {
          recordOutcome(classifyRequestError(err));
          throw mapError(err);
        }
      }
      const {promise, resolve} = Promise.withResolvers<AidaCodeCompleteResult>();
      InspectorFrontendHostInstance.aidaCodeComplete(JSON.stringify(request), resolve);
      const completeCodeResult = await promise;

      if (completeCodeResult.error) {
        recordOutcome(classifyRequestError(completeCodeResult.error, completeCodeResult.detail));
        throw mapError(completeCodeResult.error, completeCodeResult.detail);
      }
      const response = completeCodeResult.response;
      if (!response?.length) {
        recordOutcome(UserMetrics.AiClientRequestResult.INVALID_JSON_RESPONSE);
        throw new Error('Empty response');
      }
      let parsedResponse;
      try {
        parsedResponse = JSON.parse(response);
      } catch (error) {
        recordOutcome(UserMetrics.AiClientRequestResult.INVALID_JSON_RESPONSE);
        throw new Error('Cannot parse response: ' + response, {cause: error});
      }

      const generatedSamples: GenerationSample[] = [];
      let metadata: ResponseMetadata = {rpcGlobalId: 0};
      if ('metadata' in parsedResponse) {
        metadata = parsedResponse.metadata;
      }

      if ('generatedSamples' in parsedResponse) {
        for (const generatedSample of parsedResponse.generatedSamples) {
          const sample: GenerationSample = {
            generationString: generatedSample.generationString,
            score: generatedSample.score,
            sampleId: generatedSample.sampleId,
          };
          if ('metadata' in generatedSample && 'attributionMetadata' in generatedSample.metadata) {
            sample.attributionMetadata = generatedSample.metadata.attributionMetadata;
          }
          generatedSamples.push(sample);
        }
      } else {
        recordOutcome(UserMetrics.AiClientRequestResult.SUCCESS);
        return null;
      }

      recordOutcome(UserMetrics.AiClientRequestResult.SUCCESS);
      return {generatedSamples, metadata};
    } catch (err) {
      recordOutcome(classifyRequestError(err));
      throw err;
    }
  }

  async generateCode(request: GenerateCodeRequest, options?: {signal?: AbortSignal}): Promise<GenerateCodeResponse> {
    const surfaceHistogram = EnumeratedHistogram.AiClientRequestResultCodeGenerate;
    try {
      const response = this.#gcaClient.enabled() ?
          await this.#gcaClient.generateCode(request, options) :
          await DispatchHttpRequestClient.makeHttpRequest<GenerateCodeResponse>({
            service: SERVICE_NAME,
            path: '/v1/aida:generateCode',
            method: 'POST',
            body: JSON.stringify(request),
          },
                                                                                options);
      UserMetrics.userMetrics.aiClientRequestResult(UserMetrics.AiClientRequestResult.SUCCESS, surfaceHistogram);
      return response;
    } catch (err) {
      UserMetrics.userMetrics.aiClientRequestResult(classifyRequestError(err), surfaceHistogram);
      throw mapError(err);
    }
  }
}

export function convertToUserTierEnum(userTier: string|undefined): UserTier {
  if (userTier) {
    switch (userTier) {
      case 'TESTERS':
        return UserTier.TESTERS;
      case 'BETA':
        return UserTier.BETA;
      case 'PUBLIC':
        return UserTier.PUBLIC;
    }
  }
  return UserTier.PUBLIC;
}

export function getClientFeatureName(feature: ClientFeature): string {
  const name = ClientFeature[feature];
  if (typeof name !== 'string') {
    throw new Error(`Invalid ClientFeature: ${feature}`);
  }
  return name;
}

export class HostConfigTracker extends Common.ObjectWrapper.ObjectWrapper<EventTypes> implements Disposable {
  #pollTimer?: ReturnType<typeof setTimeout>;
  #aidaAvailability?: AidaAccessPreconditions;

  get aidaAvailability(): AidaAccessPreconditions|undefined {
    return this.#aidaAvailability;
  }

  static instance({forceNew}: {
    forceNew: boolean,
  } = {forceNew: false}): HostConfigTracker {
    if (!Root.DevToolsContext.globalInstance().has(HostConfigTracker) || forceNew) {
      if (Root.DevToolsContext.globalInstance().has(HostConfigTracker)) {
        Root.DevToolsContext.globalInstance().get(HostConfigTracker)[Symbol.dispose]();
      }
      Root.DevToolsContext.globalInstance().set(
          HostConfigTracker,
          new HostConfigTracker(),
      );
    }
    return Root.DevToolsContext.globalInstance().get(HostConfigTracker);
  }

  [Symbol.dispose](): void {
    clearTimeout(this.#pollTimer);
    this.listeners = undefined;
  }

  static removeInstance(): void {
    if (Root.DevToolsContext.globalInstance().has(HostConfigTracker)) {
      Root.DevToolsContext.globalInstance().get(HostConfigTracker)[Symbol.dispose]();
      Root.DevToolsContext.globalInstance().delete(HostConfigTracker);
    }
  }

  override addEventListener(eventType: Events, listener: Common.EventTarget.EventListener<EventTypes, Events>):
      Common.EventTarget.EventDescriptor<EventTypes> {
    const isFirst = !this.hasEventListeners(eventType);
    const eventDescriptor = super.addEventListener(eventType, listener);
    if (isFirst) {
      clearTimeout(this.#pollTimer);
      void this.pollAidaAvailability();
    }
    return eventDescriptor;
  }

  override removeEventListener(eventType: Events,
                               listener: Common.EventTarget.EventListener<EventTypes, Events>): void {
    super.removeEventListener(eventType, listener);
    if (!this.hasEventListeners(eventType)) {
      clearTimeout(this.#pollTimer);
    }
  }

  async pollAidaAvailability(): Promise<void> {
    this.#pollTimer = setTimeout(() => this.pollAidaAvailability(), 2000);
    const currentAidaAvailability = await AidaClient.checkAccessPreconditions();
    if (currentAidaAvailability !== this.#aidaAvailability) {
      this.#aidaAvailability = currentAidaAvailability;
      const config =
          await new Promise<Root.Runtime.HostConfig>(resolve => InspectorFrontendHostInstance.getHostConfig(resolve));
      Object.assign(Root.Runtime.hostConfig, config);
      this.dispatchEventToListeners(Events.AIDA_AVAILABILITY_CHANGED, currentAidaAvailability);
    }
  }
}

export const enum Events {
  AIDA_AVAILABILITY_CHANGED = 'aidaAvailabilityChanged',
}

export interface EventTypes {
  [Events.AIDA_AVAILABILITY_CHANGED]: AidaAccessPreconditions;
}

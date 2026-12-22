// Copyright 2024 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import type * as Common from '../../core/common/common.js';
import * as Host from '../../core/host/host.js';
import * as Platform from '../../core/platform/platform.js';
import * as Root from '../../core/root/root.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as TextUtilsMarkdown from '../../core/text_utils/markdown/markdown.js';
import type * as LHModel from '../../models/lighthouse/lighthouse.js';
import type * as Trace from '../../models/trace/trace.js';
import * as AiUtils from '../ai-utils/ai-utils.js';
import type * as NetworkTimeCalculator from '../network_time_calculator/network_time_calculator.js';

import {AccessibilityAgent} from './agents/AccessibilityAgent.js';
import {
  type ActionResponse,
  type AgentOptions,
  type AiAgent,
  type AllowedOriginResult,
  type ContextDetail,
  type ConversationContext,
  ErrorType,
  type MultimodalInput,
  type ResponseData,
  ResponseType,
  type SerializedResponseData,
  ServerSideLoggingPolicy,
  type UserQuery,
} from './agents/AiAgent.js';
import {ContextSelectionAgent} from './agents/ContextSelectionAgent.js';
import {FileAgent} from './agents/FileAgent.js';
import {NetworkAgent} from './agents/NetworkAgent.js';
import {PerformanceAgent} from './agents/PerformanceAgent.js';
import {StorageAgent} from './agents/StorageAgent.js';
import {StylingAgent} from './agents/StylingAgent.js';
import {AiAgent2} from './AiAgent2.js';
import type {AlwaysAllowedTools} from './AlwaysAllowedTools.js';
import type {ChangeManager} from './ChangeManager.js';
import {DOMNodeContext} from './contexts/DOMNodeContext.js';
import {FileContext} from './contexts/FileContext.js';
import {LighthouseContext} from './contexts/LighthouseContext.js';
import {PerformanceTraceContext} from './contexts/PerformanceTraceContext.js';
import {RequestContext} from './contexts/RequestContext.js';
import {StorageContext} from './contexts/StorageContext.js';
import {type OriginLockState, sanitizePageToolName, type StepAction, ToolAnnotation} from './tools/Tool.js';
import {ToolRegistry} from './tools/ToolRegistry.js';

type AiHistoryStorage = AiUtils.AiHistoryStorage.AiHistoryStorage;
type ConversationType = AiUtils.AiHistoryStorage.ConversationType;
type SerializedConversation = AiUtils.AiHistoryStorage.SerializedConversation;

export const NOT_FOUND_IMAGE_DATA = '';
export const CONTEXT_TITLE = 'Analyzing data';
const MAX_TITLE_LENGTH = 80;
/**
 * Page URL prefixes permitted during an AI agent run.
 * Agents trigger these navigations internally:
 * - `about:blank`: Used before recording a performance trace to ensure a clean state.
 * - `chrome://terms`: Used by Lighthouse during Back-Forward Cache audits.
 */
export const ALLOWED_PAGE_NAVIGATIONS: Platform.DevToolsPath.UrlString[] = [
  Platform.DevToolsPath.urlString`about:blank`,
  Platform.DevToolsPath.urlString`chrome://terms`,
];

export function generateContextDetailsMarkdown(details: ContextDetail[]): string {
  const detailsMarkdown: string[] = [];
  for (const detail of details) {
    const text = `\`\`\`\`${detail.codeLang || ''}\n${detail.text.trim()}\n\`\`\`\``;
    detailsMarkdown.push(`**${detail.title}:**\n${text}`);
  }
  return detailsMarkdown.join('\n\n');
}

function longestBacktickRun(text: string): number {
  const runs = text.match(/`+/g);
  return runs ? runs.reduce((max, run) => Math.max(max, run.length), 0) : 0;
}

/**
 * Formats a string as a CommonMark inline code span using a delimiter longer
 * than any backtick run in `text`.
 */
function formatInlineCodeSpan(text: string): string {
  const delimiter = '`'.repeat(longestBacktickRun(text) + 1);
  const startsOrEndsWithBacktick = text.startsWith('`') || text.endsWith('`');
  const wrappedInSpaces = text.startsWith(' ') && text.endsWith(' ') && text.trim().length > 0;
  const needsPadding = startsOrEndsWithBacktick || wrappedInSpaces;
  return `${delimiter}${needsPadding ? ` ${text} ` : text}${delimiter}`;
}

export function formatStepActionForMarkdown(action: StepAction): string {
  switch (action.kind) {
    case 'call':
    case 'javascript':
      return `**Code executed:**\n\`\`\`\n${action.code.trim()}\n\`\`\``;
    case 'page-tool': {
      const formattedName = formatInlineCodeSpan(sanitizePageToolName(action.name));
      const args = action.argumentsJson.trim();
      const fence = '`'.repeat(Math.max(3, longestBacktickRun(args) + 1));
      return `**Tool called:** ${formattedName} on ${action.origin}\n${fence}json\n${args}\n${fence}`;
    }
    default:
      Platform.assertNever(action, 'Unknown StepAction kind');
  }
}
export interface AiConversationOptions {
  type: ConversationType;
  data?: ResponseData[];
  id?: string;
  isReadOnly?: boolean;
  aidaClient?: Host.AidaClient.AidaClient;
  changeManager?: ChangeManager;
  performanceRecordAndReload?: () => Promise<Trace.TraceModel.ParsedTrace>;
  onInspectElement?: () => Promise<SDK.DOMModel.DOMNode|null>;
  networkTimeCalculator?: NetworkTimeCalculator.NetworkTransferTimeCalculator;
  lighthouseRecording?: (overrides?: LHModel.RunTypes.RunOverrides) => Promise<LHModel.RunTypes.RunResult>;
  aiHistoryStorage?: AiHistoryStorage;
  alwaysAllowedTools?: AlwaysAllowedTools;
  targetManager?: SDK.TargetManager.TargetManager;
  /**
   * Whether server-side logging starts enabled (default `true`).
   *
   * Global `disallowLogging` in `hostConfig` at construction overrides `true`.
   */
  serverSideLoggingAllowed?: boolean;
}

export class AiConversation {
  /** Restores a read-only conversation with server-side logging disabled. */
  static fromSerializedConversation(serializedConversation: SerializedConversation): AiConversation {
    const history = (serializedConversation.history as SerializedResponseData[]).map(entry => {
      if (entry.type === ResponseType.SIDE_EFFECT) {
        return {...entry, confirm: () => {}};
      }
      if (entry.type === ResponseType.ACTION) {
        // Normalize legacy entries that stored `code: string` or `action: string`
        // into `StepAction`.
        const {code, action, ...rest} = entry as Omit<ActionResponse, 'action'>& {
          code?: string,
          action?: string | StepAction,
        };
        const rawAction = action ?? code;
        const normalizedAction: StepAction|undefined =
            typeof rawAction === 'string' ? (rawAction ? {kind: 'call', code: rawAction} : undefined) : rawAction;
        return normalizedAction ? {...rest, action: normalizedAction} : rest;
      }
      return entry;
    });
    return new AiConversation({
      type: serializedConversation.type,
      data: history,
      id: serializedConversation.id,
      isReadOnly: true,
      // Serialized history does not track prior sensitive tool calls; keep logging off.
      serverSideLoggingAllowed: false,
    });
  }

  readonly id: string;
  // Handled in #updateAgent
  #type!: ConversationType;
  // Handled in #updateAgent
  #agent!: AiAgent<unknown>;

  #isReadOnly: boolean;
  readonly history: ResponseData[];

  #aidaClient: Host.AidaClient.AidaClient;
  #changeManager: ChangeManager|undefined;
  #origin?: SDK.SecurityOrigin.SecurityOrigin;
  #navigationOccurredDuringRun = false;

  #contexts: Array<ConversationContext<unknown>> = [];

  #performanceRecordAndReload?: () => Promise<Trace.TraceModel.ParsedTrace>;
  #lighthouseRecording?: (overrides?: LHModel.RunTypes.RunOverrides) => Promise<LHModel.RunTypes.RunResult>;
  #onInspectElement?: () => Promise<SDK.DOMModel.DOMNode|null>;
  #networkTimeCalculator?: NetworkTimeCalculator.NetworkTransferTimeCalculator;
  readonly #aiHistoryStorage: AiHistoryStorage;
  readonly #targetManager: SDK.TargetManager.TargetManager;
  readonly #alwaysAllowedTools?: AlwaysAllowedTools;
  readonly #serverSideLogging: ServerSideLoggingPolicy;

  constructor(options: AiConversationOptions) {
    const {
      type,
      data = [],
      id = crypto.randomUUID(),
      isReadOnly = true,
      aidaClient = new Host.AidaClient.AidaClient(),
      changeManager,
      performanceRecordAndReload,
      onInspectElement,
      networkTimeCalculator,
      lighthouseRecording,
      aiHistoryStorage = AiUtils.AiHistoryStorage.AiHistoryStorage.instance(),
      // eslint-disable-next-line @devtools/no-instance-of-migrated-singletons
      targetManager = SDK.TargetManager.TargetManager.instance(),
      alwaysAllowedTools,
      serverSideLoggingAllowed = true,
    } = options;
    this.#changeManager = changeManager;
    this.#aidaClient = aidaClient;
    this.#performanceRecordAndReload = performanceRecordAndReload;
    this.#onInspectElement = onInspectElement;
    this.#networkTimeCalculator = networkTimeCalculator;
    this.#lighthouseRecording = lighthouseRecording;
    this.#aiHistoryStorage = aiHistoryStorage;
    this.#targetManager = targetManager;
    this.#alwaysAllowedTools = alwaysAllowedTools;
    // For the duration of the conversation, we don't re-check `hostConfig`.
    this.#serverSideLogging =
        new ServerSideLoggingPolicy(serverSideLoggingAllowed && isAiAssistanceServerSideLoggingAllowed());

    this.id = id;
    this.#isReadOnly = isReadOnly;
    this.history = this.#reconstructHistory(data);
    // Needs to be last
    this.#updateAgent(type);
  }

  get isReadOnly(): boolean {
    return this.#isReadOnly;
  }

  /**
   * Whether server-side logging is allowed for this conversation.
   *
   * Reads `hostConfig` once at construction and flips permanently to `false`
   * when an agent disables logging.
   */
  get serverSideLoggingAllowed(): boolean {
    return this.#serverSideLogging.isAllowed();
  }

  static titleForSerialized(serialized: SerializedConversation): string|undefined {
    const query =
        (serialized.history as SerializedResponseData[]).find(item => item.type === ResponseType.USER_QUERY)?.query;
    if (!query) {
      return undefined;
    }
    return AiConversation.title(query);
  }

  static title(query: string): string {
    return `${query.substring(0, MAX_TITLE_LENGTH)}${query.length > MAX_TITLE_LENGTH ? '…' : ''}`;
  }

  get title(): string|undefined {
    const query = this.history.find(response => response.type === ResponseType.USER_QUERY)?.query;

    if (!query) {
      return;
    }

    return AiConversation.title(query);
  }

  get isEmpty(): boolean {
    return this.history.length === 0;
  }

  #setOriginIfEmpty(newOrigin: SDK.SecurityOrigin.SecurityOrigin|undefined): void {
    if (!this.#origin) {
      this.#origin = newOrigin;
    }
  }

  setContext(updateContext: ConversationContext<unknown>|null): void {
    if (!updateContext) {
      this.#contexts = [];
      if (AiUtils.AiUtils.isContextSelectionEnabled()) {
        this.#updateAgent(AiUtils.AiHistoryStorage.ConversationType.NONE);
      }

      return;
    }

    this.#contexts = [updateContext];

    if (AiUtils.AiUtils.isContextSelectionEnabled()) {
      if (updateContext instanceof FileContext) {
        this.#updateAgent(AiUtils.AiHistoryStorage.ConversationType.FILE);
      } else if (updateContext instanceof DOMNodeContext) {
        this.#updateAgent(AiUtils.AiHistoryStorage.ConversationType.STYLING);
      } else if (updateContext instanceof RequestContext) {
        this.#updateAgent(AiUtils.AiHistoryStorage.ConversationType.NETWORK);
      } else if (updateContext instanceof PerformanceTraceContext) {
        this.#updateAgent(AiUtils.AiHistoryStorage.ConversationType.PERFORMANCE);
      } else if (updateContext instanceof LighthouseContext) {
        this.#updateAgent(AiUtils.AiHistoryStorage.ConversationType.ACCESSIBILITY);
      } else if (updateContext instanceof StorageContext) {
        this.#updateAgent(AiUtils.AiHistoryStorage.ConversationType.STORAGE);
      }
    }
  }

  get selectedContext(): ConversationContext<unknown>|undefined {
    return this.#contexts.at(0);
  }

  #reconstructHistory(historyWithoutImages: ResponseData[]): ResponseData[] {
    const imageHistory = this.#aiHistoryStorage.getImageHistory();
    if (imageHistory && imageHistory.length > 0) {
      const history: ResponseData[] = [];
      for (const data of historyWithoutImages) {
        if (data.type === ResponseType.USER_QUERY && data.imageId) {
          const image = imageHistory.find(item => item.id === data.imageId);
          const inlineData = image ? {data: image.data, mimeType: image.mimeType} :
                                     {data: NOT_FOUND_IMAGE_DATA, mimeType: 'image/jpeg'};
          history.push({...data, imageInput: {inlineData}});
        } else {
          history.push(data);
        }
      }
      return history;
    }
    return historyWithoutImages;
  }

  getConversationMarkdown(): string {
    const contentParts: string[] = [];
    contentParts.push(
        '# Exported Chat from Chrome DevTools AI Assistance\n\n' +
            `**Export Timestamp (UTC):** ${new Date().toISOString()}\n\n` +
            '---',
    );
    for (const item of this.history) {
      switch (item.type) {
        case ResponseType.USER_QUERY: {
          contentParts.push(`## User\n\n${item.query}`);
          if (item.imageInput) {
            contentParts.push('User attached an image');
          }
          contentParts.push('## AI');
          break;
        }
        case ResponseType.CONTEXT: {
          contentParts.push(`### ${CONTEXT_TITLE}`);
          if (item.details && item.details.length > 0) {
            contentParts.push(generateContextDetailsMarkdown(item.details));
          }
          break;
        }
        case ResponseType.TITLE: {
          contentParts.push(`### ${item.title}`);
          break;
        }
        case ResponseType.THOUGHT: {
          contentParts.push(TextUtilsMarkdown.normalizeOverIndentedClosingFences(item.thought));
          break;
        }
        case ResponseType.ACTION: {
          // We want to export only actions with output field
          if (!item.output) {
            break;
          }
          if (item.action) {
            contentParts.push(formatStepActionForMarkdown(item.action));
          }
          contentParts.push(`**Data returned:**\n\`\`\`\n${item.output}\n\`\`\``);
          break;
        }
        case ResponseType.ANSWER: {
          if (item.complete) {
            const normalizedText = TextUtilsMarkdown.normalizeOverIndentedClosingFences(item.text.trim());
            contentParts.push(`### Answer\n\n${normalizedText}`);
          }
          break;
        }
      }
    }
    return contentParts.join('\n\n');
  }

  archiveConversation(): void {
    this.#isReadOnly = true;
  }

  async addHistoryItem(item: ResponseData): Promise<void> {
    this.history.push(item);
    await this.#aiHistoryStorage.upsertHistoryEntry(this.serialize());
    if (item.type === ResponseType.USER_QUERY) {
      void this.#aiHistoryStorage.addRecentPrompt(item.query);
      if (item.imageId && item.imageInput && 'inlineData' in item.imageInput) {
        const inlineData = item.imageInput.inlineData;
        await this.#aiHistoryStorage.upsertImage({
          id: item.imageId,
          data: inlineData.data,
          mimeType: inlineData.mimeType,
        });
      }
    }
  }

  serialize(): SerializedConversation {
    return {
      id: this.id,
      history: this.history
                   .map(item => {
                     switch (item.type) {
                       case ResponseType.CONTEXT_CHANGE: {
                         return null;
                       }
                       case ResponseType.USER_QUERY: {
                         return {...item, imageInput: undefined};
                       }
                       case ResponseType.SIDE_EFFECT: {
                         return {...item, confirm: undefined};
                       }
                       case ResponseType.ERROR: {
                         // Strip short-lived verification URLs so stale session challenges are not persisted.
                         return {...item, validationUrl: undefined};
                       }
                       case ResponseType.CONTEXT: {
                         return {...item, widgets: undefined, autoLearnedSkills: undefined};
                       }
                       case ResponseType.ACTION: {
                         const tool = item.toolName ? ToolRegistry.get(item.toolName) : undefined;
                         const shouldRedact = tool?.annotations?.includes(ToolAnnotation.REDACT_FROM_HISTORY);
                         return {
                           ...item,
                           output: shouldRedact ? '<redacted>' : item.output,
                           widgets: undefined,
                           loadedSkills: undefined,
                           autoApproved: undefined,
                         };
                       }
                       default:
                         return item;
                     }
                   })
                   .filter(history => !!history),
      type: this.#type,
    };
  }

  #filterHistoryForNewAgent(): Host.AidaClient.Content[] {
    return this.#agent?.history
               .map(content => {
                 return {
                   ...content,
                   parts: content.parts.filter(part => !('functionCall' in part) && !('functionResponse' in part)),
                 };
               })
               .filter(content => content.parts.length > 0) ??
        [];
  }

  #updateAgent(type: ConversationType): void {
    if (this.#type === type) {
      return;
    }

    const previousType = this.#type;
    this.#type = type;

    // In AI Architecture V2, DevTools uses a single unified agent (AiAgent2) that
    // dynamically loads skills on demand. Reusing the existing agent instance across
    // context changes preserves its loaded activeSkills and declared tools so the model
    // does not need to re-learn skills it already acquired earlier in the conversation.
    if (Root.Runtime.hostConfig.devToolsAiV2Architecture?.enabled && this.#agent instanceof AiAgent2) {
      return;
    }

    // In legacy V1 architecture, agents are recreated when switching conversation types.
    // Discard conversation history when transitioning away from Storage to prevent
    // sensitive data (e.g. cookies or storage items) from leaking into subsequent agent queries.
    const isTransitioningFromStorage = previousType === AiUtils.AiHistoryStorage.ConversationType.STORAGE &&
        type !== AiUtils.AiHistoryStorage.ConversationType.STORAGE;
    const history = isTransitioningFromStorage ? [] : this.#filterHistoryForNewAgent();

    const baseOptions = {
      aidaClient: this.#aidaClient,
      serverSideLogging: this.#serverSideLogging,
      sessionId: this.id,
      changeManager: this.#changeManager,
      performanceRecordAndReload: this.#performanceRecordAndReload,
      onInspectElement: this.#onInspectElement,
      networkTimeCalculator: this.#networkTimeCalculator,
      lighthouseRecording: this.#lighthouseRecording,
      history,
      targetManager: this.#targetManager,
      alwaysAllowedTools: this.#alwaysAllowedTools,
    };

    this.#agent = Root.Runtime.hostConfig.devToolsAiV2Architecture?.enabled ? new AiAgent2({
      ...baseOptions,
      originLock: this.getOriginLock,
    }) :
                                                                              this.#createV1Agent(type, {
                                                                                ...baseOptions,
                                                                                allowedOrigin: this.allowedOrigin,
                                                                              });
  }

  #createV1Agent(type: ConversationType, options: AgentOptions): AiAgent<unknown> {
    switch (type) {
      case AiUtils.AiHistoryStorage.ConversationType.STYLING:
        return new StylingAgent(options);
      case AiUtils.AiHistoryStorage.ConversationType.NETWORK:
        return new NetworkAgent(options);
      case AiUtils.AiHistoryStorage.ConversationType.FILE:
        return new FileAgent(options);
      case AiUtils.AiHistoryStorage.ConversationType.PERFORMANCE:
        return new PerformanceAgent(options);
      case AiUtils.AiHistoryStorage.ConversationType.ACCESSIBILITY:
        return new AccessibilityAgent(options);
      case AiUtils.AiHistoryStorage.ConversationType.STORAGE:
        return new StorageAgent(options);
      case AiUtils.AiHistoryStorage.ConversationType.NONE:
        return new ContextSelectionAgent(options);
      default:
        Platform.assertNever(type, 'Unknown conversation type');
    }
  }

  async *
      run(
          initialQuery: string,
          options: {
            signal?: AbortSignal,
            multimodalInput?: MultimodalInput,
          } = {},
          ): AsyncGenerator<ResponseData, void, void> {
    if (options.signal?.aborted) {
      return;
    }
    this.#navigationOccurredDuringRun = false;
    const originAtRunStart = this.#origin ?? getPrimaryPageSecurityOrigin(this.#targetManager);
    const listener = (event: Common.EventTarget.EventTargetEvent<
                      SDK.ResourceTreeModel.EventTypes[SDK.ResourceTreeModel.Events.PrimaryPageChanged]>): void => {
      // Prevent the agent from executing tools or reading data from an untrusted origin
      // if the page navigates unexpectedly during execution.
      const frame = event.data.frame;
      if (frame.resourceTreeModel().target() !== this.#targetManager.primaryPageTarget()) {
        return;
      }
      const newOrigin = frame.securityOrigin();
      const newInspectedURL = frame.url;
      const isSameOrigin = Boolean(originAtRunStart && newOrigin && originAtRunStart.isSameOriginWith(newOrigin));
      const isAllowedNavigation =
          Boolean(newInspectedURL && ALLOWED_PAGE_NAVIGATIONS.some(allowed => newInspectedURL.startsWith(allowed)));

      if (!isSameOrigin && !isAllowedNavigation) {
        this.#navigationOccurredDuringRun = true;
      }
    };
    const targetManager = this.#targetManager;
    targetManager.addModelListener(SDK.ResourceTreeModel.ResourceTreeModel,
                                   SDK.ResourceTreeModel.Events.PrimaryPageChanged, listener, this);

    try {
      if (this.isBlockedByOrigin) {
        // This error should not be reached. If it happens, some
        // invariants do not hold anymore.
        throw new Error('cross-origin context data should not be included');
      }

      yield* this.#runAgent(initialQuery, options, {isInitialCall: true});
    } finally {
      targetManager.removeModelListener(SDK.ResourceTreeModel.ResourceTreeModel,
                                        SDK.ResourceTreeModel.Events.PrimaryPageChanged, listener, this);
    }
  }

  #getQueryAfterSelection(initialQuery: string, selection: string): string {
    return `${selection}\nOriginal user query: ${initialQuery}`;
  }

  async *
      #runAgent(
          initialQuery: string,
          options: {
            signal?: AbortSignal,
            multimodalInput?: MultimodalInput,
          } = {},
          runOptions: {isInitialCall?: boolean} = {},
          ): AsyncGenerator<ResponseData, void, void> {
    this.#setOriginIfEmpty(this.selectedContext?.getOrigin());
    if (this.isBlockedByOrigin) {
      yield {
        type: ResponseType.ERROR,
        error: ErrorType.CROSS_ORIGIN,
      };
      return;
    }

    if (runOptions.isInitialCall) {
      const userQuery: UserQuery = {
        type: ResponseType.USER_QUERY,
        query: initialQuery,
        imageInput: options.multimodalInput?.input,
        imageId: options.multimodalInput?.id,
      };
      void this.addHistoryItem(userQuery);
      yield userQuery;
    }

    function shouldAddToHistory(data: ResponseData): boolean {
      if (data.type === ResponseType.CONTEXT_CHANGE) {
        return false;
      }

      // We don't want to save partial responses to the conversation history.
      // TODO(crbug.com/463325400): We should save interleaved answers to the history as well.
      if (data.type === ResponseType.ANSWER && !data.complete) {
        return false;
      }

      return true;
    }

    for await (const data of this.#agent.run(
        initialQuery,
        {
          signal: options.signal,
          selected: this.selectedContext ?? null,
        },
        options.multimodalInput,
        )) {
      // Add to history if relevant
      if (shouldAddToHistory(data)) {
        void this.addHistoryItem(data);
      }
      // Always yield the data
      yield data;

      // If we change the context
      // requery with the specialized agent.
      if (data.type === ResponseType.CONTEXT_CHANGE) {
        this.setContext(data.context);
        yield*
            this.#runAgent(this.#getQueryAfterSelection(initialQuery, data.description), options,
                           {isInitialCall: false});
        return;
      }
    }
  }

  /**
   * Indicates whether the new conversation context is blocked due to cross-origin restrictions.
   * This happens when the conversation's context has a different
   * origin than the selected context.
   */
  get isBlockedByOrigin(): boolean {
    return !this.#contexts.every(context => context.isOriginAllowed(this.#origin));
  }

  get origin(): SDK.SecurityOrigin.SecurityOrigin|undefined {
    return this.#origin;
  }

  get type(): ConversationType {
    return this.#type;
  }

  /**
   * Returns the conversation's origin-locking state:
   * - `BLOCKED_BY_NAVIGATION`: An unapproved cross-origin navigation occurred during the active run.
   * - `ESTABLISHED_ORIGIN`: The conversation is locked to the established origin.
   * - `UNINITIALIZED`: No origin lock has been established yet.
   */
  getOriginLock = (): OriginLockState => {
    if (this.#navigationOccurredDuringRun) {
      return {status: 'BLOCKED_BY_NAVIGATION'};
    }
    if (this.#origin) {
      return {status: 'ESTABLISHED_ORIGIN', origin: this.#origin};
    }
    const pageOrigin = getPrimaryPageSecurityOrigin(this.#targetManager);
    if (pageOrigin) {
      this.#origin = pageOrigin;
      return {status: 'ESTABLISHED_ORIGIN', origin: this.#origin};
    }

    return {status: 'UNINITIALIZED'};
  };

  /**
   * Returns the permitted origin for legacy V1 agent tool execution.
   * Maps the OriginLockState to the AllowedOriginResult format expected by V1 agents.
   */
  allowedOrigin = (): AllowedOriginResult => {
    const lock = this.getOriginLock();
    if (lock.status === 'BLOCKED_BY_NAVIGATION') {
      return {blocked: true};
    }
    if (lock.status === 'ESTABLISHED_ORIGIN') {
      return {origin: lock.origin};
    }
    return {origin: undefined};
  };
}

/** Returns whether `hostConfig` allows server-side logging (`true` if unset). */
function isAiAssistanceServerSideLoggingAllowed(): boolean {
  return !Root.Runtime.hostConfig.aidaAvailability?.disallowLogging;
}

/**
 * Returns the security origin of the primary page target.
 *
 * Resolves the canonical SecurityOrigin from the main frame, falling back to
 * the inspected URL as a last resort in test environments where no frame exists.
 *
 * @param targetManager Target manager used to locate the primary page target.
 * @returns The parsed SecurityOrigin, or undefined if no target or inspected URL exists.
 */
function getPrimaryPageSecurityOrigin(
    targetManager: SDK.TargetManager.TargetManager,
    ): SDK.SecurityOrigin.SecurityOrigin|undefined {
  const target = targetManager.primaryPageTarget();
  const frameOrigin = target?.model(SDK.ResourceTreeModel.ResourceTreeModel)?.mainFrame?.securityOrigin();
  if (frameOrigin) {
    return frameOrigin;
  }
  const inspectedURL = target?.inspectedURL();
  return inspectedURL ? SDK.SecurityOrigin.SecurityOrigin.create(inspectedURL) : undefined;
}

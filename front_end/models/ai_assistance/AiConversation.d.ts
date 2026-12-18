import * as Host from '../../core/host/host.js';
import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import type * as LHModel from '../../models/lighthouse/lighthouse.js';
import type * as Trace from '../../models/trace/trace.js';
import * as AiUtils from '../ai-utils/ai-utils.js';
import type * as NetworkTimeCalculator from '../network_time_calculator/network_time_calculator.js';
import { type AllowedOriginResult, type ContextDetail, type ConversationContext, type MultimodalInput, type ResponseData } from './agents/AiAgent.js';
import type { AlwaysAllowedTools } from './AlwaysAllowedTools.js';
import type { ChangeManager } from './ChangeManager.js';
import { type OriginLockState, type StepAction } from './tools/Tool.js';
type AiHistoryStorage = AiUtils.AiHistoryStorage.AiHistoryStorage;
type ConversationType = AiUtils.AiHistoryStorage.ConversationType;
type SerializedConversation = AiUtils.AiHistoryStorage.SerializedConversation;
export declare const NOT_FOUND_IMAGE_DATA = "";
export declare const CONTEXT_TITLE = "Analyzing data";
/**
 * Page URL prefixes permitted during an AI agent run.
 * Agents trigger these navigations internally:
 * - `about:blank`: Used before recording a performance trace to ensure a clean state.
 * - `chrome://terms`: Used by Lighthouse during Back-Forward Cache audits.
 */
export declare const ALLOWED_PAGE_NAVIGATIONS: Platform.DevToolsPath.UrlString[];
export declare function generateContextDetailsMarkdown(details: ContextDetail[]): string;
export declare function formatStepActionForMarkdown(action: StepAction): string;
export interface AiConversationOptions {
    type: ConversationType;
    data?: ResponseData[];
    id?: string;
    isReadOnly?: boolean;
    aidaClient?: Host.AidaClient.AidaClient;
    changeManager?: ChangeManager;
    performanceRecordAndReload?: () => Promise<Trace.TraceModel.ParsedTrace>;
    onInspectElement?: () => Promise<SDK.DOMModel.DOMNode | null>;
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
export declare class AiConversation {
    #private;
    /** Restores a read-only conversation with server-side logging disabled. */
    static fromSerializedConversation(serializedConversation: SerializedConversation): AiConversation;
    readonly id: string;
    readonly history: ResponseData[];
    constructor(options: AiConversationOptions);
    get isReadOnly(): boolean;
    /**
     * Whether server-side logging is allowed for this conversation.
     *
     * Reads `hostConfig` once at construction and flips permanently to `false`
     * when an agent disables logging.
     */
    get serverSideLoggingAllowed(): boolean;
    static titleForSerialized(serialized: SerializedConversation): string | undefined;
    static title(query: string): string;
    get title(): string | undefined;
    get isEmpty(): boolean;
    setContext(updateContext: ConversationContext<unknown> | null): void;
    get selectedContext(): ConversationContext<unknown> | undefined;
    getConversationMarkdown(): string;
    archiveConversation(): void;
    addHistoryItem(item: ResponseData): Promise<void>;
    serialize(): SerializedConversation;
    run(initialQuery: string, options?: {
        signal?: AbortSignal;
        multimodalInput?: MultimodalInput;
    }): AsyncGenerator<ResponseData, void, void>;
    /**
     * Indicates whether the new conversation context is blocked due to cross-origin restrictions.
     * This happens when the conversation's context has a different
     * origin than the selected context.
     */
    get isBlockedByOrigin(): boolean;
    get origin(): SDK.SecurityOrigin.SecurityOrigin | undefined;
    get type(): ConversationType;
    /**
     * Returns the conversation's origin-locking state:
     * - `BLOCKED_BY_NAVIGATION`: An unapproved cross-origin navigation occurred during the active run.
     * - `ESTABLISHED_ORIGIN`: The conversation is locked to the established origin.
     * - `UNINITIALIZED`: No origin lock has been established yet.
     */
    getOriginLock: () => OriginLockState;
    /**
     * Returns the permitted origin for legacy V1 agent tool execution.
     * Maps the OriginLockState to the AllowedOriginResult format expected by V1 agents.
     */
    allowedOrigin: () => AllowedOriginResult;
}
export {};

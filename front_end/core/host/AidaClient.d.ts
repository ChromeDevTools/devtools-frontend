import * as Common from '../common/common.js';
import { AidaAccessPreconditions, type AidaRegisterClientEvent, ClientFeature, type CompletionRequest, type CompletionResponse, type DoConversationOptions, type DoConversationRequest, type DoConversationResponse, type GenerateCodeRequest, type GenerateCodeResponse, UserTier } from './AidaClientTypes.js';
import { type AidaClientResult } from './InspectorFrontendHostAPI.js';
export * from './AidaClientTypes.js';
export { AidaAbortError, AidaBlockError, AidaClientError, AidaInvalidJsonResponseError, AidaPayloadTooLargeError, AidaPermissionDeniedError, AidaQuotaError, AidaTimeoutError, AidaUnknownError, AidaValidationRequiredError, isPayloadTooLargeError, isQuotaError, mapError, } from './AidaErrors.js';
export declare const CLIENT_NAME = "CHROME_DEVTOOLS";
export declare const SERVICE_NAME = "aidaService";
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
export declare class JsonObjectStreamParser {
    #private;
    push(chunk: string): unknown[];
    finish(): void;
}
export declare class AidaClient {
    #private;
    static buildConsoleInsightsRequest(input: string): DoConversationRequest;
    static checkAccessPreconditions(): Promise<AidaAccessPreconditions>;
    doConversation(request: DoConversationRequest, options?: DoConversationOptions): AsyncGenerator<DoConversationResponse, void, void>;
    registerClientEvent(clientEvent: AidaRegisterClientEvent): Promise<AidaClientResult>;
    completeCode(request: CompletionRequest): Promise<CompletionResponse | null>;
    generateCode(request: GenerateCodeRequest, options?: {
        signal?: AbortSignal;
    }): Promise<GenerateCodeResponse>;
}
export declare function convertToUserTierEnum(userTier: string | undefined): UserTier;
export declare function getClientFeatureName(feature: ClientFeature): string;
export declare class HostConfigTracker extends Common.ObjectWrapper.ObjectWrapper<EventTypes> implements Disposable {
    #private;
    get aidaAvailability(): AidaAccessPreconditions | undefined;
    static instance({ forceNew }?: {
        forceNew: boolean;
    }): HostConfigTracker;
    [Symbol.dispose](): void;
    static removeInstance(): void;
    addEventListener(eventType: Events, listener: Common.EventTarget.EventListener<EventTypes, Events>): Common.EventTarget.EventDescriptor<EventTypes>;
    removeEventListener(eventType: Events, listener: Common.EventTarget.EventListener<EventTypes, Events>): void;
    pollAidaAvailability(): Promise<void>;
}
export declare const enum Events {
    AIDA_AVAILABILITY_CHANGED = "aidaAvailabilityChanged"
}
export interface EventTypes {
    [Events.AIDA_AVAILABILITY_CHANGED]: AidaAccessPreconditions;
}

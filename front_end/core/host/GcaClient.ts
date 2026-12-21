// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as Root from '../root/root.js';

import {
  type AidaRegisterClientEvent,
  type CompletionRequest,
  type CompletionResponse,
  debugLog,
  type DoConversationOptions,
  type DoConversationRequest,
  type GenerateCodeRequest,
  type GenerateCodeResponse,
} from './AidaClientTypes.js';
import {
  aidaCompletionRequestToGcaRequest,
  aidaDoConversationRequestToGcaRequest,
  aidaEventToGcaTelemetryRequest,
  aidaGenerateCodeRequestToGcaRequest,
  gcaResponseToAidaCompletionResponse,
  gcaResponseToAidaGenerateCodeResponse,
} from './AidaGcaTranslation.js';
import * as DispatchHttpRequestClient from './DispatchHttpRequestClient.js';
import type {GenerateContentRequest, GenerateContentResponse} from './GcaTypes.js';
import type {AidaClientResult} from './InspectorFrontendHostAPI.js';

const SERVICE_NAME = 'gcaService';
// Structured User-Agent tokens defined by go/aidevt-user-agent#format-specification.
// `aidev_client` opts the header into structured parsing on AICode/GCA backends.
const USER_AGENT_CLIENT_TOKEN = 'aidev_client';
// Disables server-side payload logging for the request immediately. When logging
// is allowed, omit this directive (do not send `true`) so GCA runs its standard
// eligibility and preference checks.
const DATA_COLLECTION_OPT_OUT_DIRECTIVE = 'datacollection_opt_in=false';

const ENDPOINTS = {
  CONTENT: '/v1beta:generateContent',
  SEND_TELEMETRY: '/v1beta:sendTelemetry',
  STREAM_CONTENT: '/v1beta:streamGenerateContent',
};

export class GcaClient {
  enabled(): boolean|undefined {
    return Root.Runtime.hostConfig.devToolsUseGcaApi?.enabled;
  }

  #getHeaders({allowUserContentLogging}: {allowUserContentLogging: boolean}): Record<string, string> {
    const version = Root.Runtime.getChromeVersion();
    const product = version ? `Chrome/${version}` : 'Chrome';
    const directives = allowUserContentLogging ? [USER_AGENT_CLIENT_TOKEN] :
                                                 [USER_AGENT_CLIENT_TOKEN, DATA_COLLECTION_OPT_OUT_DIRECTIVE];
    return {'User-Agent': `${product} (${directives.join('; ')})`};
  }

  async conversationRequest(request: DoConversationRequest, streamId: number,
                            options?: DoConversationOptions): Promise<void> {
    try {
      const gcaRequest = aidaDoConversationRequestToGcaRequest(request, options);
      const response = await DispatchHttpRequestClient.makeHttpRequest<GenerateContentResponse>({
        service: SERVICE_NAME,
        path: ENDPOINTS.STREAM_CONTENT,
        method: 'POST',
        body: JSON.stringify(gcaRequest),
        headers: this.#getHeaders({allowUserContentLogging: !request.metadata.disable_user_content_logging}),
        streamId,
      },
                                                                                                options);
      debugLog('GCA conversation request succeeded:', JSON.stringify(request), JSON.stringify(response));
    } catch (err) {
      debugLog('GCA request failed:', JSON.stringify(request), err);
      throw err;
    }
  }

  registerClientEvent(clientEvent: AidaRegisterClientEvent): Promise<AidaClientResult> {
    const gcaEvent = aidaEventToGcaTelemetryRequest(clientEvent);
    const response = DispatchHttpRequestClient.makeHttpRequest({
      service: SERVICE_NAME,
      path: ENDPOINTS.SEND_TELEMETRY,
      method: 'POST',
      body: JSON.stringify(gcaEvent),
      headers: this.#getHeaders({allowUserContentLogging: !clientEvent.disable_user_content_logging}),
    });
    return response.then(
        result => {
          debugLog('GCA register event succeeded:', JSON.stringify(gcaEvent), JSON.stringify(result));
          return {} as AidaClientResult;
        },
        err => {
          debugLog('GCA register event failed:', JSON.stringify(gcaEvent), err);
          return {error: JSON.stringify(err)} as AidaClientResult;
        });
  }

  async completeCode(request: CompletionRequest): Promise<CompletionResponse> {
    const gcaRequest = aidaCompletionRequestToGcaRequest(request);
    const result = await this.#requestContent(
        gcaRequest, this.#getHeaders({allowUserContentLogging: !request.metadata.disable_user_content_logging}));
    return gcaResponseToAidaCompletionResponse(result);
  }

  async generateCode(request: GenerateCodeRequest, options?: {signal?: AbortSignal}): Promise<GenerateCodeResponse> {
    const gcaRequest = aidaGenerateCodeRequestToGcaRequest(request);
    const result = await this.#requestContent(
        gcaRequest, this.#getHeaders({allowUserContentLogging: !request.metadata.disable_user_content_logging}),
        options);
    return gcaResponseToAidaGenerateCodeResponse(result);
  }

  async #requestContent(request: GenerateContentRequest, headers: Record<string, string>,
                        options?: {signal?: AbortSignal}): Promise<GenerateContentResponse> {
    try {
      const response = await DispatchHttpRequestClient.makeHttpRequest<GenerateContentResponse>({
        service: SERVICE_NAME,
        path: ENDPOINTS.CONTENT,
        method: 'POST',
        body: JSON.stringify(request),
        headers,
      },
                                                                                                options);
      debugLog('GCA request succeeded:', JSON.stringify(request), JSON.stringify(response));
      return response;
    } catch (err) {
      debugLog('GCA request failed:', JSON.stringify(request), err);
      throw err;
    }
  }
}

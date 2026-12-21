// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import * as Platform from '../platform/platform.js';

import * as Host from './host.js';

type DispatchHttpRequestRequest = Host.InspectorFrontendHostAPI.DispatchHttpRequestRequest;

type DispatchHttpRequestResult = Host.InspectorFrontendHostAPI.DispatchHttpRequestResult;

describe('GcaClient', () => {
  setupLocaleHooks();
  let gcaClient: Host.GcaClient.GcaClient;

  beforeEach(() => {
    gcaClient = new Host.GcaClient.GcaClient();
  });

  async function getConversationRequestHeaders(disableUserContentLogging: boolean):
      Promise<Record<string, string>|undefined> {
    let capturedRequest: DispatchHttpRequestRequest|undefined;
    sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'dispatchHttpRequest')
        .callsFake((request: DispatchHttpRequestRequest, callback: (result: DispatchHttpRequestResult) => void) => {
          capturedRequest = request;
          callback({statusCode: 200, response: '{}'});
        });

    await gcaClient.conversationRequest({
      client: 'test',
      client_feature: Host.AidaClient.ClientFeature.CHROME_CONSOLE_INSIGHTS,
      current_message: {parts: [{text: 'test'}], role: Host.AidaClient.Role.USER},
      metadata: {disable_user_content_logging: disableUserContentLogging, client_version: '1.2.3'},
    },
                                        1);
    return capturedRequest?.headers;
  }

  it('includes Chrome version without opt-out directive when disable_user_content_logging is false', async () => {
    sinon.stub(Platform.HostRuntime.HOST_RUNTIME, 'getUserAgent').returns('Mozilla/5.0 Chrome/162.0.0.0 Safari/537.36');
    assert.deepEqual(await getConversationRequestHeaders(false), {'User-Agent': 'Chrome/162.0.0.0 (aidev_client)'});
  });

  it('includes Chrome version and opt-out directive when disable_user_content_logging is true', async () => {
    sinon.stub(Platform.HostRuntime.HOST_RUNTIME, 'getUserAgent').returns('Mozilla/5.0 Chrome/162.0.0.0 Safari/537.36');
    assert.deepEqual(await getConversationRequestHeaders(true),
                     {'User-Agent': 'Chrome/162.0.0.0 (aidev_client; datacollection_opt_in=false)'});
  });

  it('omits Chrome version from User-Agent header when version is unavailable', async () => {
    sinon.stub(Platform.HostRuntime.HOST_RUNTIME, 'getUserAgent').returns('');
    assert.deepEqual(await getConversationRequestHeaders(false), {'User-Agent': 'Chrome (aidev_client)'});
  });

  it('throws for completeCode when request fails', async () => {
    sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'dispatchHttpRequest')
        .callsFake((_request: DispatchHttpRequestRequest, callback: (result: DispatchHttpRequestResult) => void) => {
          callback({statusCode: 500, error: 'Internal Server Error'});
        });

    let threw = false;
    try {
      await gcaClient.completeCode(
          {client: 'test', prefix: 'test', metadata: {disable_user_content_logging: true, client_version: '1.2.3'}});
    } catch (err) {
      threw = true;
      assert.instanceOf(err, Error);
    }
    assert.isTrue(threw, 'completeCode did not throw');
  });

  it('throws for generateCode when request fails', async () => {
    sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'dispatchHttpRequest')
        .callsFake((_request: DispatchHttpRequestRequest, callback: (result: DispatchHttpRequestResult) => void) => {
          callback({statusCode: 500, error: 'Internal Server Error'});
        });

    let threw = false;
    try {
      await gcaClient.generateCode({
        client: 'test',
        preamble: 'test',
        current_message: {parts: [{text: 'test'}], role: Host.AidaClient.Role.USER},
        use_case: Host.AidaClient.UseCase.CODE_GENERATION,
        metadata: {disable_user_content_logging: true, client_version: '1.2.3'},
      });
    } catch (err) {
      threw = true;
      assert.instanceOf(err, Error);
    }
    assert.isTrue(threw, 'generateCode did not throw');
  });

  it('handles successful completeCode', async () => {
    const mockResponse = {
      candidates: [{
        index: 0,
        content: {role: 'model', parts: [{text: 'result'}]},
      }],
      responseId: '123',
    };
    sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'dispatchHttpRequest')
        .callsFake((_request: DispatchHttpRequestRequest, callback: (result: DispatchHttpRequestResult) => void) => {
          callback({statusCode: 200, response: JSON.stringify(mockResponse)});
        });

    const result = await gcaClient.completeCode(
        {client: 'test', prefix: 'test', metadata: {disable_user_content_logging: true, client_version: '1.2.3'}});

    assert.isNotNull(result);
    assert.strictEqual(result.generatedSamples[0].generationString, 'result');
    assert.strictEqual(result.metadata.rpcGlobalId, '123');
  });

  it('handles successful generateCode', async () => {
    const mockResponse = {
      candidates: [{
        index: 0,
        content: {role: 'model', parts: [{text: 'generated code'}]},
      }],
      responseId: '456',
    };
    sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'dispatchHttpRequest')
        .callsFake((_request: DispatchHttpRequestRequest, callback: (result: DispatchHttpRequestResult) => void) => {
          callback({statusCode: 200, response: JSON.stringify(mockResponse)});
        });

    const result = await gcaClient.generateCode({
      client: 'test',
      preamble: 'test',
      current_message: {parts: [{text: 'test'}], role: Host.AidaClient.Role.USER},
      use_case: Host.AidaClient.UseCase.CODE_GENERATION,
      metadata: {disable_user_content_logging: true, client_version: '1.2.3'},
    });

    assert.isNotNull(result);
    assert.strictEqual(result.samples[0].generationString, 'generated code');
    assert.strictEqual(result.metadata.rpcGlobalId, '456');
  });

  it('handles successful conversationRequest', async () => {
    sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'dispatchHttpRequest')
        .callsFake((_request: DispatchHttpRequestRequest, callback: (result: DispatchHttpRequestResult) => void) => {
          callback({statusCode: 200, response: '{}'});
        });

    await gcaClient.conversationRequest({
      client: 'test',
      client_feature: Host.AidaClient.ClientFeature.CHROME_CONSOLE_INSIGHTS,
      current_message: {parts: [{text: 'test'}], role: Host.AidaClient.Role.USER},
      metadata: {disable_user_content_logging: true, client_version: '1.2.3'},
    },
                                        1);
  });

  it('forwards disableFunctionCalling into GCA request body', async () => {
    let capturedBody: string|undefined;
    sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'dispatchHttpRequest')
        .callsFake((request: DispatchHttpRequestRequest, callback: (result: DispatchHttpRequestResult) => void) => {
          capturedBody = request.body;
          callback({statusCode: 200, response: '{}'});
        });

    await gcaClient.conversationRequest({
      client: 'test',
      client_feature: Host.AidaClient.ClientFeature.CHROME_CONSOLE_INSIGHTS,
      current_message: {parts: [{text: 'test'}], role: Host.AidaClient.Role.USER},
      function_declarations: [{
        name: 'test_tool',
        description: 'desc',
        parameters: {type: Host.AidaClient.ParametersTypes.OBJECT, description: '', properties: {}, required: []},
      }],
      metadata: {disable_user_content_logging: true, client_version: '1.2.3'},
    },
                                        1, {disableFunctionCalling: true});

    assert.isDefined(capturedBody);
    const body = JSON.parse(capturedBody) as Host.GcaTypes.GenerateContentRequest;
    assert.strictEqual(body.toolConfig?.functionCallingConfig?.mode, Host.GcaTypes.Mode.NONE);
    assert.lengthOf(body.tools?.[0].functionDeclarations ?? [], 1);
  });

  it('throws for conversationRequest when request fails', async () => {
    sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'dispatchHttpRequest')
        .callsFake((_request: DispatchHttpRequestRequest, callback: (result: DispatchHttpRequestResult) => void) => {
          callback({statusCode: 500, error: 'Internal Server Error'});
        });

    try {
      await gcaClient.conversationRequest({
        client: 'test',
        client_feature: Host.AidaClient.ClientFeature.CHROME_CONSOLE_INSIGHTS,
        current_message: {parts: [{text: 'test'}], role: Host.AidaClient.Role.USER},
        metadata: {disable_user_content_logging: true, client_version: '1.2.3'},
      },
                                          1);
      assert.fail('Should have thrown');
    } catch (err) {
      assert.instanceOf(err, Error);
    }
  });

  it('handles successful registerClientEvent', async () => {
    sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'dispatchHttpRequest')
        .callsFake((_request: DispatchHttpRequestRequest, callback: (result: DispatchHttpRequestResult) => void) => {
          callback({statusCode: 200, response: '{}'});
        });

    const result = await gcaClient.registerClientEvent({
      corresponding_aida_rpc_global_id: '123',
      disable_user_content_logging: true,
    });

    assert.deepEqual(result, {});
  });

  it('returns error for registerClientEvent when request fails', async () => {
    sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'dispatchHttpRequest')
        .callsFake((_request: DispatchHttpRequestRequest, callback: (result: DispatchHttpRequestResult) => void) => {
          callback({statusCode: 500, error: 'Internal Server Error'});
        });

    const result = await gcaClient.registerClientEvent({
      corresponding_aida_rpc_global_id: '123',
      disable_user_content_logging: true,
    });

    assert.property(result, 'error');
  });
});

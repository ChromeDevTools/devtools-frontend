// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {after, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as SDK from '../../../core/sdk/sdk.js';
import * as TextUtils from '../../../core/text_utils/text_utils.js';
import {
  assertIsError,
  assertIsResult,
} from '../../../testing/AiAssistanceHelpers.js';
import {deinitializeGlobalVars} from '../../../testing/EnvironmentHelpers.js';
import {createNetworkRequest} from '../../../testing/NetworkRequestHelpers.js';
import {TestUniverse} from '../../../testing/TestUniverse.js';
import type * as Logs from '../../logs/logs.js';
import * as AiAssistance from '../ai_assistance.js';

describe('GetNetworkRequestDetailsTool', () => {
  let universe: TestUniverse;
  let networkLog: Logs.NetworkLog.NetworkLog;

  beforeEach(() => {
    universe = new TestUniverse();
    networkLog = universe.networkLog;
  });

  after(async () => {
    await deinitializeGlobalVars();
  });

  it('returns displayInfoFromArgs correctly', () => {
    const tool = new AiAssistance.GetNetworkRequestDetails.GetNetworkRequestDetailsTool(networkLog);
    const displayInfo = tool.displayInfoFromArgs({id: 'req123'});

    assert.strictEqual(displayInfo.title, 'Getting network request details');
    assert.deepEqual(displayInfo.action, {kind: 'call', code: 'getNetworkRequestDetails(req123)'});
  });

  it('retrieves details successfully', async () => {
    const request = createNetworkRequest({
      url: 'https://example.com/api/users',
      documentURL: 'https://example.com/',
      requestMethod: 'POST',
      statusCode: 200,
      responseHeaders: [{name: 'Content-Type', value: 'application/json'}],
      requestHeaders: [{name: 'Accept', value: 'application/json'}],
      finished: true,
      contentData: new TextUtils.ContentData.ContentData('{}', false, 'application/json', 'utf-8'),
    });

    sinon.stub(networkLog, 'requests').returns([request]);

    const tool = new AiAssistance.GetNetworkRequestDetails.GetNetworkRequestDetailsTool(networkLog);
    const context = {
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
      }),
    };

    const response = await tool.handler({id: 'requestId'}, context);
    assertIsResult(response);
    assert.exists(response.widgets);
    assert.strictEqual(response.widgets![0].name, 'NETWORK_REQUEST_GENERAL_HEADERS');

    assert.include(response.result as string, 'Request: https://example.com/api/users');
    assert.include(response.result as string, 'Request method: POST');
    assert.include(response.result as string, 'Response status: 200');
  });

  it('returns error if request is not found', async () => {
    sinon.stub(networkLog, 'requests').returns([]);

    const tool = new AiAssistance.GetNetworkRequestDetails.GetNetworkRequestDetailsTool(networkLog);
    const context = {
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
      }),
    };

    const response = await tool.handler({id: 'requestId'}, context);
    assertIsError(response, 'No request found');
  });

  it('returns error if request origin does not match established origin', async () => {
    const request = createNetworkRequest({
      url: 'https://another.com/api/users',
      documentURL: 'https://another.com/',
    });

    sinon.stub(networkLog, 'requests').returns([request]);

    const tool = new AiAssistance.GetNetworkRequestDetails.GetNetworkRequestDetailsTool(networkLog);
    const context = {
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
      }),
    };

    const response = await tool.handler({id: 'requestId'}, context);
    assertIsError(response, 'No request found');
  });

  it('returns error for opaque origins', async () => {
    const tool = new AiAssistance.GetNetworkRequestDetails.GetNetworkRequestDetailsTool(networkLog);
    const context = {
      getOriginLock: (): AiAssistance.Tool.OriginLockState =>
          ({status: 'ESTABLISHED_ORIGIN', origin: SDK.SecurityOrigin.SecurityOrigin.create('null')}),
    };

    const response = await tool.handler({id: 'requestId'}, context);
    assertIsError(response, 'No origin available or not allowed.');
  });

  it('redacts cross-origin response body and non-safelisted headers for opaque cross-origin requests', async () => {
    const request = createNetworkRequest({
      url: 'https://victim.com/sensitive-data',
      documentURL: 'https://attacker.com/index.html',
      statusCode: 200,
      responseHeaders: [
        {name: 'Content-Type', value: 'application/json'},
        {name: 'Location', value: '/secret-redirect'},
        {name: 'WWW-Authenticate', value: 'Bearer realm="secret"'},
      ],
      requestHeaders: [{name: 'Accept', value: 'application/json'}],
      finished: true,
      contentData: new TextUtils.ContentData.ContentData('{"sensitive":"secret"}', false, 'application/json', 'utf-8'),
    });

    sinon.stub(networkLog, 'requests').returns([request]);

    const tool = new AiAssistance.GetNetworkRequestDetails.GetNetworkRequestDetailsTool(networkLog);
    const context = {
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('https://attacker.com'),
      }),
    };

    const response = await tool.handler({id: 'requestId'}, context);
    assertIsResult(response);
    assert.exists(response.widgets);

    const result = response.result as string;
    assert.include(result, 'Request: https://victim.com/sensitive-data');
    assert.include(result, 'Content-Type: application/json');
    assert.include(result, SDK.NetworkRequestAccess.REDACTED_RESPONSE_BODY);
    assert.notInclude(result, '{"sensitive":"secret"}');
    assert.notInclude(result, 'Location');
    assert.notInclude(result, 'secret-redirect');
    assert.notInclude(result, 'WWW-Authenticate');
  });

  it('includes response body and exposed headers for CORS_ALLOWED cross-origin requests', async () => {
    const request = createNetworkRequest({
      url: 'https://victim.com/api/data',
      documentURL: 'https://attacker.com/index.html',
      statusCode: 200,
      responseHeaders: [
        {name: 'Content-Type', value: 'application/json'},
        {name: 'Access-Control-Allow-Origin', value: 'https://attacker.com'},
        {name: 'Access-Control-Expose-Headers', value: 'Location'},
        {name: 'Location', value: '/allowed-redirect'},
      ],
      requestHeaders: [{name: 'Accept', value: 'application/json'}],
      finished: true,
      contentData: new TextUtils.ContentData.ContentData('{"user":"alice"}', false, 'application/json', 'utf-8'),
    });

    sinon.stub(networkLog, 'requests').returns([request]);

    const tool = new AiAssistance.GetNetworkRequestDetails.GetNetworkRequestDetailsTool(networkLog);
    const context = {
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('https://attacker.com'),
      }),
    };

    const response = await tool.handler({id: 'requestId'}, context);
    assertIsResult(response);

    const result = response.result as string;
    assert.include(result, '{"user":"alice"}');
    assert.include(result, 'Location: /allowed-redirect');
    assert.notInclude(result, SDK.NetworkRequestAccess.REDACTED_RESPONSE_BODY);
  });

  it('allows inspecting same-origin requests in an imported HAR session', async () => {
    const request = createNetworkRequest({
      requestId: 'harRequestId',
      url: 'https://example.com/api/users',
      documentURL: 'https://example.com/index.html',
      statusCode: 200,
      responseHeaders: [{name: 'Content-Type', value: 'application/json'}],
      finished: true,
      contentData: new TextUtils.ContentData.ContentData('{"har":"data"}', false, 'application/json', 'utf-8'),
      isImportedHar: true,
    });

    sinon.stub(networkLog, 'requests').returns([request]);

    const tool = new AiAssistance.GetNetworkRequestDetails.GetNetworkRequestDetailsTool(networkLog);
    const context = {
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('imported-har://example.com'),
      }),
    };

    const response = await tool.handler({id: 'harRequestId'}, context);
    assertIsResult(response);

    const result = response.result as string;
    assert.include(result, '{"har":"data"}');
    assert.notInclude(result, SDK.NetworkRequestAccess.REDACTED_RESPONSE_BODY);
  });

  it('redacts cross-origin requests in an imported HAR session without CORS', async () => {
    const request = createNetworkRequest({
      requestId: 'harRequestId',
      url: 'https://third-party.com/api/data',
      documentURL: 'https://example.com/index.html',
      statusCode: 200,
      responseHeaders: [{name: 'Content-Type', value: 'application/json'}],
      finished: true,
      contentData: new TextUtils.ContentData.ContentData('{"secret":"har-leak"}', false, 'application/json', 'utf-8'),
      isImportedHar: true,
    });

    sinon.stub(networkLog, 'requests').returns([request]);

    const tool = new AiAssistance.GetNetworkRequestDetails.GetNetworkRequestDetailsTool(networkLog);
    const context = {
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('imported-har://example.com'),
      }),
    };

    const response = await tool.handler({id: 'harRequestId'}, context);
    assertIsResult(response);

    const result = response.result as string;
    assert.include(result, SDK.NetworkRequestAccess.REDACTED_RESPONSE_BODY);
    assert.notInclude(result, '{"secret":"har-leak"}');
  });

  it('returns error when request documentURL is empty', async () => {
    const request = createNetworkRequest({
      url: 'https://example.com/api/data',
      documentURL: '',
      statusCode: 200,
      responseHeaders: [{name: 'Content-Type', value: 'application/json'}],
      finished: true,
      contentData: new TextUtils.ContentData.ContentData('{"data":"ok"}', false, 'application/json', 'utf-8'),
    });

    sinon.stub(networkLog, 'requests').returns([request]);

    const tool = new AiAssistance.GetNetworkRequestDetails.GetNetworkRequestDetailsTool(networkLog);
    const context = {
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
      }),
    };

    const response = await tool.handler({id: 'requestId'}, context);
    assertIsError(response, 'No request found');
  });

  it('returns error if origin lock is uninitialized', async () => {
    const request = createNetworkRequest({
      url: 'https://example.com/api/users',
      documentURL: 'https://example.com/',
      statusCode: 200,
      responseHeaders: [{name: 'Content-Type', value: 'application/json'}],
      requestHeaders: [{name: 'Accept', value: 'application/json'}],
      finished: true,
      contentData: new TextUtils.ContentData.ContentData('{}', false, 'application/json', 'utf-8'),
    });

    sinon.stub(networkLog, 'requests').returns([request]);

    const tool = new AiAssistance.GetNetworkRequestDetails.GetNetworkRequestDetailsTool(networkLog);
    const context = {
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({status: 'UNINITIALIZED'}),
    };

    const response = await tool.handler({id: 'requestId'}, context);
    assertIsError(response, 'No origin established for this conversation.');
  });

  it('returns error when cross-origin navigation occurred during run', async () => {
    const request = createNetworkRequest({
      url: 'https://example.com/api/users',
      documentURL: 'https://example.com/',
      statusCode: 200,
      responseHeaders: [{name: 'Content-Type', value: 'application/json'}],
      requestHeaders: [{name: 'Accept', value: 'application/json'}],
      finished: true,
      contentData: new TextUtils.ContentData.ContentData('{}', false, 'application/json', 'utf-8'),
    });

    sinon.stub(networkLog, 'requests').returns([request]);

    const tool = new AiAssistance.GetNetworkRequestDetails.GetNetworkRequestDetailsTool(networkLog);
    const context = {
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({status: 'BLOCKED_BY_NAVIGATION'}),
    };

    const response = await tool.handler({id: 'requestId'}, context);
    assertIsError(response, 'Cross-origin access blocked due to navigation.');
  });

  it('rejects inspecting imported HAR requests from a live web session origin', async () => {
    const request = createNetworkRequest({
      requestId: 'harRequestId',
      url: 'https://example.com/api/users',
      documentURL: 'https://example.com/index.html',
      isImportedHar: true,
    });
    sinon.stub(networkLog, 'requests').returns([request]);

    const tool = new AiAssistance.GetNetworkRequestDetails.GetNetworkRequestDetailsTool(networkLog);
    const context = {
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
      }),
    };

    const response = await tool.handler({id: 'harRequestId'}, context);
    assertIsError(response, 'No request found');
  });

  function createEstablishedOriginContext(origin = 'https://example.com'):
      AiAssistance.Tool.BaseToolCapability&AiAssistance.Tool.OriginLockCapability {
    return {
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create(origin),
      }),
    };
  }

  it('returns an eventKey hint error when a trace eventKey is passed and no request matches', async () => {
    sinon.stub(networkLog, 'requests').returns([]);
    const tool = new AiAssistance.GetNetworkRequestDetails.GetNetworkRequestDetailsTool(networkLog);

    const response = await tool.handler({id: 's-760'}, createEstablishedOriginContext());
    assertIsError(
        response,
        'No request found. "s-760" is a performance trace eventKey, not a network request ID. Use getTraceEventByKey to inspect trace events, or call listNetworkRequests to find network request IDs.',
    );
  });

  it('returns the request normally when a live request has an eventKey-shaped requestId', async () => {
    const request = createNetworkRequest({
      requestId: 's-760',
      url: 'https://example.com/api/users',
      documentURL: 'https://example.com/',
      statusCode: 200,
      finished: true,
    });
    sinon.stub(networkLog, 'requests').returns([request]);
    const tool = new AiAssistance.GetNetworkRequestDetails.GetNetworkRequestDetailsTool(networkLog);

    const response = await tool.handler({id: 's-760'}, createEstablishedOriginContext());
    assertIsResult(response);
    assert.isString(response.result);
    assert.include(response.result, 'Request: https://example.com/api/users');
  });

  it('returns the generic not-found error when a non-eventKey unknown id is passed', async () => {
    sinon.stub(networkLog, 'requests').returns([]);
    const tool = new AiAssistance.GetNetworkRequestDetails.GetNetworkRequestDetailsTool(networkLog);

    const response = await tool.handler({id: 'unknown-id'}, createEstablishedOriginContext());
    assertIsError(response, 'No request found');
  });
});

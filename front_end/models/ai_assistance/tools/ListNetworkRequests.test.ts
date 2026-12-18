// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../../core/common/common.js';
import * as SDK from '../../../core/sdk/sdk.js';
import {
  assertIsError,
  assertIsResult,
} from '../../../testing/AiAssistanceHelpers.js';
import {createNetworkRequest} from '../../../testing/NetworkRequestHelpers.js';
import * as Logs from '../../logs/logs.js';
import * as AiAssistance from '../ai_assistance.js';

describe('ListNetworkRequestsTool', () => {
  let networkLog: sinon.SinonStubbedInstance<Logs.NetworkLog.NetworkLog>;

  beforeEach(() => {
    networkLog = sinon.createStubInstance(Logs.NetworkLog.NetworkLog);
  });

  it('lists same-origin root, path, and third-party subresource requests successfully', async () => {
    const request1 = createNetworkRequest({
      requestId: 'requestId1',
      url: 'https://example.com/',
      documentURL: 'https://example.com/',
      statusCode: 200,
      resourceType: Common.ResourceType.resourceTypes.Document,
    });
    request1.setTransferSize(3000);
    request1.setIssueTime(0, 0);
    request1.endTime = 2;

    const request2 = createNetworkRequest({
      requestId: 'requestId2',
      url: 'https://example.com/ads.js',
      documentURL: 'https://example.com/',
      statusCode: 404,
      resourceType: Common.ResourceType.resourceTypes.Script,
    });
    request2.setTransferSize(1500);
    request2.setIssueTime(0, 0);
    request2.endTime = 1;

    const request3 = createNetworkRequest({
      requestId: 'requestId3',
      url: 'https://3rdparty.com/jquery.js',
      documentURL: 'https://example.com/',
      statusCode: 200,
      resourceType: Common.ResourceType.resourceTypes.Script,
    });
    request3.setTransferSize(5000);
    request3.setIssueTime(0, 0);
    request3.endTime = 3;

    networkLog.requests.returns([request1, request2, request3]);

    const tool = new AiAssistance.ListNetworkRequests.ListNetworkRequestsTool(networkLog);
    const context = {
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
      }),
    };

    const response = await tool.handler({}, context);
    assertIsResult(response);

    const expectedResult = `origin: https://example.com (omitted from same-origin /... URLs)
id;type;method;url;status;duration;size
requestId1;document;-;/;200;2\xA0s;3.0\xA0kB
requestId2;script;-;/ads.js;404;1\xA0s;1.5\xA0kB
requestId3;script;-;https://3rdparty.com/jquery.js;200;3\xA0s;5.0\xA0kB`;
    assert.strictEqual(response.result, expectedResult);
    assert.deepEqual(response.widgets, [{
                       name: 'NETWORK_REQUESTS_LIST',
                       data: {
                         requests: [request1, request2, request3],
                       },
                     }]);
  });

  it('formats request durations across in-flight, missing-timing, and zero-duration states', async () => {
    const req1 = createNetworkRequest({
      requestId: 'req1',
      url: 'https://example.com/inflight',
      documentURL: 'https://example.com/',
      statusCode: 0,
    });
    req1.setIssueTime(1, 1);

    const req2 = createNetworkRequest({
      requestId: 'req2',
      url: 'https://example.com/aborted',
      documentURL: 'https://example.com/',
      statusCode: 0,
      finished: true,
    });

    const req3 = createNetworkRequest({
      requestId: 'req3',
      url: 'https://example.com/preserved',
      documentURL: 'https://example.com/',
      statusCode: 0,
    });
    req3.setIssueTime(1, 1);
    req3.preserved = true;

    const req4 = createNetworkRequest({
      requestId: 'req4',
      url: 'https://example.com/zero',
      documentURL: 'https://example.com/',
      statusCode: 200,
      finished: true,
    });
    req4.setIssueTime(1, 1);
    req4.endTime = 1;

    networkLog.requests.returns([req1, req2, req3, req4]);

    const tool = new AiAssistance.ListNetworkRequests.ListNetworkRequestsTool(networkLog);
    const context = {
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
      }),
    };

    const response = await tool.handler({}, context);
    assertIsResult(response);

    const expectedResult = `origin: https://example.com (omitted from same-origin /... URLs)
id;type;method;url;status;duration;size
req1;other;-;/inflight;0;pending;0.0\xA0kB
req2;other;-;/aborted;0;-;0.0\xA0kB
req3;other;-;/preserved;0;-;0.0\xA0kB
req4;other;-;/zero;200;0\xA0s;0.0\xA0kB`;
    assert.strictEqual(response.result, expectedResult);
  });

  it('filters out cross-origin requests', async () => {
    const request1 = createNetworkRequest({
      requestId: 'requestId1',
      url: 'https://example.com/',
      documentURL: 'https://example.com/',
      statusCode: 200,
    });
    request1.setTransferSize(0);
    request1.setIssueTime(0, 0);
    request1.endTime = 0;

    const request2 = createNetworkRequest({
      requestId: 'requestId2',
      url: 'https://another.com/',
      documentURL: 'https://another.com/',
      statusCode: 200,
    });

    networkLog.requests.returns([request1, request2]);

    const tool = new AiAssistance.ListNetworkRequests.ListNetworkRequestsTool(networkLog);
    const context = {
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
      }),
    };

    const response = await tool.handler({}, context);
    assertIsResult(response);

    const expectedResult = `origin: https://example.com (omitted from same-origin /... URLs)
id;type;method;url;status;duration;size
requestId1;other;-;/;200;0\xA0s;0.0\xA0kB`;
    assert.strictEqual(response.result, expectedResult);
    assert.deepEqual(response.widgets, [{
                       name: 'NETWORK_REQUESTS_LIST',
                       data: {
                         requests: [request1],
                       },
                     }]);
  });

  it('maintains boundary safety (different port, host suffix, scheme, blob:)', async () => {
    const urls = [
      'https://example.com:8443/api',
      'https://example.com.evil.com/x',
      'http://example.com/mixed.js',
      'wss://example.com/ws',
      'blob:https://example.com/id',
    ];
    const requests = urls.map((url, i) => {
      const request = createNetworkRequest({
        requestId: `requestId${i}`,
        url,
        documentURL: 'https://example.com/',
        statusCode: 200,
      });
      request.setTransferSize(0);
      request.setIssueTime(0, 0);
      request.endTime = 0;
      return request;
    });

    networkLog.requests.returns(requests);

    const tool = new AiAssistance.ListNetworkRequests.ListNetworkRequestsTool(networkLog);
    const context = {
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
      }),
    };

    const response = await tool.handler({}, context);
    assertIsResult(response);

    const expectedResult = `origin: https://example.com (omitted from same-origin /... URLs)
id;type;method;url;status;duration;size
requestId0;other;-;https://example.com:8443/api;200;0\xA0s;0.0\xA0kB
requestId1;other;-;https://example.com.evil.com/x;200;0\xA0s;0.0\xA0kB
requestId2;other;-;http://example.com/mixed.js;200;0\xA0s;0.0\xA0kB
requestId3;other;-;wss://example.com/ws;200;0\xA0s;0.0\xA0kB
requestId4;other;-;blob:https://example.com/id;200;0\xA0s;0.0\xA0kB`;
    assert.strictEqual(response.result, expectedResult);
  });

  it('handles imported HAR origin resolution', async () => {
    const request1 = createNetworkRequest({
      requestId: 'requestId1',
      url: 'https://example.com/api/users',
      documentURL: 'https://example.com/index.html',
      statusCode: 200,
      isImportedHar: true,
    });
    request1.setTransferSize(0);
    request1.setIssueTime(0, 0);
    request1.endTime = 0;

    networkLog.requests.returns([request1]);

    const tool = new AiAssistance.ListNetworkRequests.ListNetworkRequestsTool(networkLog);
    const context = {
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('imported-har://example.com'),
      }),
    };

    const response = await tool.handler({}, context);
    assertIsResult(response);

    const expectedResult = `origin: https://example.com (omitted from same-origin /... URLs)
id;type;method;url;status;duration;size
requestId1;other;-;/api/users;200;0\xA0s;0.0\xA0kB`;
    assert.strictEqual(response.result, expectedResult);
  });

  it('handles local file:// origin', async () => {
    const request1 = createNetworkRequest({
      requestId: 'requestId1',
      url: 'file:///Users/dev/app.js',
      documentURL: 'file:///Users/dev/index.html',
      statusCode: 200,
    });
    request1.setTransferSize(0);
    request1.setIssueTime(0, 0);
    request1.endTime = 0;

    networkLog.requests.returns([request1]);

    const tool = new AiAssistance.ListNetworkRequests.ListNetworkRequestsTool(networkLog);
    const context = {
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('file:///Users/dev/index.html'),
      }),
    };

    const response = await tool.handler({}, context);
    assertIsResult(response);

    const expectedResult = `id;type;method;url;status;duration;size
requestId1;other;-;file:///Users/dev/app.js;200;0\xA0s;0.0\xA0kB`;
    assert.strictEqual(response.result, expectedResult);
  });

  it('truncates long ?query or #fragment suffix', async () => {
    const querySuffix = 'a'.repeat(120);
    const request1 = createNetworkRequest({
      requestId: 'requestId1',
      url: `https://example.com/api/search?${querySuffix}`,
      documentURL: 'https://example.com/',
      statusCode: 200,
    });
    request1.setTransferSize(0);
    request1.setIssueTime(0, 0);
    request1.endTime = 0;

    networkLog.requests.returns([request1]);

    const tool = new AiAssistance.ListNetworkRequests.ListNetworkRequestsTool(networkLog);
    const context = {
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
      }),
    };

    const response = await tool.handler({}, context);
    assertIsResult(response);

    const truncatedSuffix = 'a'.repeat(99);
    const expectedResult = `origin: https://example.com (omitted from same-origin /... URLs)
id;type;method;url;status;duration;size
requestId1;other;-;/api/search?${truncatedSuffix}...<truncated>;200;0\xA0s;0.0\xA0kB`;
    assert.strictEqual(response.result, expectedResult);
  });

  it('applies long path safety cap and omits query', async () => {
    const longPath = 'p'.repeat(310);
    const request1 = createNetworkRequest({
      requestId: 'requestId1',
      url: `https://3rdparty.com/${longPath}?cb=1`,
      documentURL: 'https://example.com/',
      statusCode: 200,
    });
    request1.setTransferSize(0);
    request1.setIssueTime(0, 0);
    request1.endTime = 0;

    networkLog.requests.returns([request1]);

    const tool = new AiAssistance.ListNetworkRequests.ListNetworkRequestsTool(networkLog);
    const context = {
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
      }),
    };

    const response = await tool.handler({}, context);
    assertIsResult(response);

    const expectedPrefix = `https://3rdparty.com/${longPath}`.slice(0, 300);
    const expectedResult = `origin: https://example.com (omitted from same-origin /... URLs)
id;type;method;url;status;duration;size
requestId1;other;-;${expectedPrefix}...<truncated>;200;0\xA0s;0.0\xA0kB`;
    assert.strictEqual(response.result, expectedResult);
  });

  it('handles uppercase same-origin scheme and host', async () => {
    const request1 = createNetworkRequest({
      requestId: 'requestId1',
      url: 'HTTPS://EXAMPLE.COM/upper.js',
      documentURL: 'https://example.com/',
      statusCode: 200,
    });
    request1.setTransferSize(0);
    request1.setIssueTime(0, 0);
    request1.endTime = 0;

    networkLog.requests.returns([request1]);

    const tool = new AiAssistance.ListNetworkRequests.ListNetworkRequestsTool(networkLog);
    const context = {
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
      }),
    };

    const response = await tool.handler({}, context);
    assertIsResult(response);

    const expectedResult = `origin: https://example.com (omitted from same-origin /... URLs)
id;type;method;url;status;duration;size
requestId1;other;-;/upper.js;200;0\xA0s;0.0\xA0kB`;
    assert.strictEqual(response.result, expectedResult);
  });

  it('handles short vs. long data: URLs', async () => {
    const request1 = createNetworkRequest({
      requestId: 'requestId1',
      url: 'data:text/plain,hello',
      documentURL: 'https://example.com/',
      statusCode: 200,
    });
    request1.setTransferSize(0);
    request1.setIssueTime(0, 0);
    request1.endTime = 0;

    const request2 = createNetworkRequest({
      requestId: 'requestId2',
      url: `data:image/png;base64,${'A'.repeat(100)}`,
      documentURL: 'https://example.com/',
      statusCode: 200,
    });
    request2.setTransferSize(0);
    request2.setIssueTime(0, 0);
    request2.endTime = 0;

    const request3 = createNetworkRequest({
      requestId: 'requestId3',
      url: `data:text/plain;charset=utf-8;${'x'.repeat(60)},payload`,
      documentURL: 'https://example.com/',
      statusCode: 200,
    });
    request3.setTransferSize(0);
    request3.setIssueTime(0, 0);
    request3.endTime = 0;

    networkLog.requests.returns([request1, request2, request3]);

    const tool = new AiAssistance.ListNetworkRequests.ListNetworkRequestsTool(networkLog);
    const context = {
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
      }),
    };

    const response = await tool.handler({}, context);
    assertIsResult(response);

    const expectedResult = `origin: https://example.com (omitted from same-origin /... URLs)
id;type;method;url;status;duration;size
requestId1;other;-;data:text/plain,hello;200;0\xA0s;0.0\xA0kB
requestId2;other;-;data:image/png;base64,...<truncated>;200;0\xA0s;0.0\xA0kB
requestId3;other;-;data:text/plain;charset=utf-8;xxxxxxxxxxxxxxxxxxxxxxxxxxxxxx...<truncated>;200;0\xA0s;0.0\xA0kB`;
    assert.strictEqual(response.result, expectedResult);
  });

  it('sanitizes control characters in URL and ID', async () => {
    const request1 = createNetworkRequest({
      requestId: 'req\r\nuestId1',
      url: 'https://example.com/foo\r\nbar',
      documentURL: 'https://example.com/',
      statusCode: 200,
    });
    request1.setTransferSize(0);
    request1.setIssueTime(0, 0);
    request1.endTime = 0;

    networkLog.requests.returns([request1]);

    const tool = new AiAssistance.ListNetworkRequests.ListNetworkRequestsTool(networkLog);
    const context = {
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
      }),
    };

    const response = await tool.handler({}, context);
    assertIsResult(response);

    const expectedResult = `origin: https://example.com (omitted from same-origin /... URLs)
id;type;method;url;status;duration;size
requestId1;other;-;/foobar;200;0\xA0s;0.0\xA0kB`;
    assert.strictEqual(response.result, expectedResult);
  });

  it('returns an error telling the model to ask the user to reload when no requests are recorded', async () => {
    networkLog.requests.returns([]);

    const tool = new AiAssistance.ListNetworkRequests.ListNetworkRequestsTool(networkLog);
    const context = {
      conversationContext: null,
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
      }),
    };

    const response = await tool.handler({}, context);
    assertIsError(
        response,
        'No network requests have been recorded. DevTools only records requests made while DevTools is open and network recording is enabled (and the log has not been cleared). Ask the user to ensure network recording is enabled, reload the page or repeat the action that triggers the request, and try again.');
    assert.notProperty(response, 'widgets');
  });

  it('returns error for opaque origins', async () => {
    const tool = new AiAssistance.ListNetworkRequests.ListNetworkRequestsTool(networkLog);
    const context = {
      getOriginLock: (): AiAssistance.Tool.OriginLockState =>
          ({status: 'ESTABLISHED_ORIGIN', origin: SDK.SecurityOrigin.SecurityOrigin.create('null')}),
    };

    const response = await tool.handler({}, context);
    assertIsError(response, 'No origin available or not allowed.');
  });

  it('returns error when requests exist but none match established origin', async () => {
    const request = createNetworkRequest({
      requestId: 'requestId',
      url: 'https://cross-origin.com/api',
      documentURL: 'https://cross-origin.com/',
    });
    networkLog.requests.returns([request]);

    const tool = new AiAssistance.ListNetworkRequests.ListNetworkRequestsTool(networkLog);
    const context = {
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
      }),
    };

    const response = await tool.handler({}, context);
    assertIsError(
        response,
        'No requests showing with origin https://example.com. This conversation is locked to https://example.com (for example from a selected cross-origin file in Sources or an earlier page). Ask the user to start a new chat and remove the cross-origin file from context (or select a resource from the current page first).');
    assert.notProperty(response, 'widgets');
  });

  it('returns error if origin lock is uninitialized', async () => {
    const request = createNetworkRequest({
      requestId: 'requestId',
      url: 'https://example.com/api',
      documentURL: 'https://example.com/',
    });
    networkLog.requests.returns([request]);

    const tool = new AiAssistance.ListNetworkRequests.ListNetworkRequestsTool(networkLog);
    const context = {
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({status: 'UNINITIALIZED'}),
    };

    const response = await tool.handler({}, context);
    assertIsError(response, 'No origin established for this conversation.');
  });

  it('returns error when cross-origin navigation occurred during run', async () => {
    const request = createNetworkRequest({
      requestId: 'requestId',
      url: 'https://example.com/api',
      documentURL: 'https://example.com/',
    });
    networkLog.requests.returns([request]);

    const tool = new AiAssistance.ListNetworkRequests.ListNetworkRequestsTool(networkLog);
    const context = {
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({status: 'BLOCKED_BY_NAVIGATION'}),
    };

    const response = await tool.handler({}, context);
    assertIsError(response, 'Cross-origin access blocked due to navigation.');
  });

  function createTypedRequest(
      requestId: string,
      url: string,
      resourceType: Common.ResourceType.ResourceType,
      requestMethod?: string,
      ): SDK.NetworkRequest.NetworkRequest {
    const request = createNetworkRequest({
      requestId,
      url,
      documentURL: 'https://example.com/',
      statusCode: 200,
      resourceType,
      requestMethod,
    });
    request.setTransferSize(0);
    request.setIssueTime(0, 0);
    request.endTime = 0;
    return request;
  }

  function createEstablishedOriginContext(): {
    getOriginLock: () => AiAssistance.Tool.OriginLockState,
  } {
    return {
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({
        status: 'ESTABLISHED_ORIGIN',
        origin: SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'),
      }),
    };
  }

  function untrustedArgs(raw: unknown): AiAssistance.ListNetworkRequests.ListNetworkRequestsArgs {
    return raw as AiAssistance.ListNetworkRequests.ListNetworkRequestsArgs;
  }

  function createSequentialRequests(
      count: number,
      resourceType: Common.ResourceType.ResourceType = Common.ResourceType.resourceTypes.Fetch,
      ): SDK.NetworkRequest.NetworkRequest[] {
    return Array.from(
        {length: count},
        (_, i) => createTypedRequest(`req${i}`, `https://example.com/req/${i}`, resourceType),
    );
  }

  const filterCases = [
    {
      name: 'emits resource type column for varied request types',
      requestSpecs: [
        {id: 'req1', url: 'https://example.com/', resourceType: Common.ResourceType.resourceTypes.Document},
        {id: 'req2', url: 'https://example.com/app.js', resourceType: Common.ResourceType.resourceTypes.Script},
        {id: 'req3', url: 'https://example.com/api/data', resourceType: Common.ResourceType.resourceTypes.Fetch},
        {
          id: 'req4',
          url: 'https://example.com/captions.vtt',
          resourceType: Common.ResourceType.resourceTypes.TextTrack,
        },
      ],
      args: {},
      expectedResult: `origin: https://example.com (omitted from same-origin /... URLs)
id;type;method;url;status;duration;size
req1;document;-;/;200;0\xA0s;0.0\xA0kB
req2;script;-;/app.js;200;0\xA0s;0.0\xA0kB
req3;fetch;-;/api/data;200;0\xA0s;0.0\xA0kB
req4;texttrack;-;/captions.vtt;200;0\xA0s;0.0\xA0kB`,
      expectedWidgetIndices: [0, 1, 2, 3],
    },
    {
      name: 'returns all requests when resourceTypes is empty',
      requestSpecs: [
        {id: 'req1', url: 'https://example.com/', resourceType: Common.ResourceType.resourceTypes.Document},
        {id: 'req2', url: 'https://example.com/app.js', resourceType: Common.ResourceType.resourceTypes.Script},
      ],
      args: {resourceTypes: []},
      expectedResult: `origin: https://example.com (omitted from same-origin /... URLs)
id;type;method;url;status;duration;size
req1;document;-;/;200;0\xA0s;0.0\xA0kB
req2;script;-;/app.js;200;0\xA0s;0.0\xA0kB`,
      expectedWidgetIndices: [0, 1],
    },
    {
      name: 'returns all requests when resourceTypes is null',
      requestSpecs: [
        {id: 'req1', url: 'https://example.com/', resourceType: Common.ResourceType.resourceTypes.Document},
        {id: 'req2', url: 'https://example.com/app.js', resourceType: Common.ResourceType.resourceTypes.Script},
      ],
      args: untrustedArgs({resourceTypes: null}),
      expectedResult: `origin: https://example.com (omitted from same-origin /... URLs)
id;type;method;url;status;duration;size
req1;document;-;/;200;0\xA0s;0.0\xA0kB
req2;script;-;/app.js;200;0\xA0s;0.0\xA0kB`,
      expectedWidgetIndices: [0, 1],
    },
    {
      name: 'filters by a single resourceTypes value',
      requestSpecs: [
        {id: 'req1', url: 'https://example.com/', resourceType: Common.ResourceType.resourceTypes.Document},
        {id: 'req2', url: 'https://example.com/app.js', resourceType: Common.ResourceType.resourceTypes.Script},
        {id: 'req3', url: 'https://example.com/api/data', resourceType: Common.ResourceType.resourceTypes.Fetch},
      ],
      args: {resourceTypes: ['fetch']},
      expectedResult: `origin: https://example.com (omitted from same-origin /... URLs)
id;type;method;url;status;duration;size
req3;fetch;-;/api/data;200;0\xA0s;0.0\xA0kB`,
      expectedWidgetIndices: [2],
    },
    {
      name: 'filters by multiple resourceTypes case-insensitively',
      requestSpecs: [
        {id: 'req1', url: 'https://example.com/', resourceType: Common.ResourceType.resourceTypes.Document},
        {id: 'req2', url: 'https://example.com/legacy', resourceType: Common.ResourceType.resourceTypes.XHR},
        {id: 'req3', url: 'https://example.com/api/data', resourceType: Common.ResourceType.resourceTypes.Fetch},
        {
          id: 'req4',
          url: 'https://example.com/captions.vtt',
          resourceType: Common.ResourceType.resourceTypes.TextTrack,
        },
        {id: 'req5', url: 'https://example.com/logo.png', resourceType: Common.ResourceType.resourceTypes.Image},
      ],
      args: {resourceTypes: ['XHR', ' Fetch ', 'texttrack']},
      expectedResult: `origin: https://example.com (omitted from same-origin /... URLs)
id;type;method;url;status;duration;size
req2;xhr;-;/legacy;200;0\xA0s;0.0\xA0kB
req3;fetch;-;/api/data;200;0\xA0s;0.0\xA0kB
req4;texttrack;-;/captions.vtt;200;0\xA0s;0.0\xA0kB`,
      expectedWidgetIndices: [1, 2, 3],
    },
  ];

  for (const testCase of filterCases) {
    it(testCase.name, async () => {
      const requests = testCase.requestSpecs.map(spec => createTypedRequest(spec.id, spec.url, spec.resourceType));
      networkLog.requests.returns(requests);

      const tool = new AiAssistance.ListNetworkRequests.ListNetworkRequestsTool(networkLog);
      const response = await tool.handler(testCase.args, createEstablishedOriginContext());
      assertIsResult(response);

      assert.strictEqual(response.result, testCase.expectedResult);
      assert.deepEqual(response.widgets, [{
                         name: 'NETWORK_REQUESTS_LIST',
                         data: {
                           requests: testCase.expectedWidgetIndices.map(index => requests[index]),
                         },
                       }]);
    });
  }

  it('returns recorded type counts sorted by count and code unit when filter matches zero requests', async () => {
    const script1 = createTypedRequest('req1', 'https://example.com/a.js', Common.ResourceType.resourceTypes.Script);
    const script2 = createTypedRequest('req2', 'https://example.com/b.js', Common.ResourceType.resourceTypes.Script);
    const image1 = createTypedRequest('req3', 'https://example.com/logo.png', Common.ResourceType.resourceTypes.Image);
    const fetch1 = createTypedRequest('req4', 'https://example.com/api/data', Common.ResourceType.resourceTypes.Fetch);
    networkLog.requests.returns([script1, script2, image1, fetch1]);

    const tool = new AiAssistance.ListNetworkRequests.ListNetworkRequestsTool(networkLog);
    const response = await tool.handler({resourceTypes: ['media']}, createEstablishedOriginContext());
    assertIsResult(response);

    assert.strictEqual(
        response.result,
        'No network requests matched resourceTypes [media]. Recorded types for this origin: script (2), fetch (1), image (1). Omit resourceTypes or filter by one of the recorded types to inspect them.');
    assert.notProperty(response, 'widgets');
  });

  it('excludes cross-origin requests from resourceTypes filter and recorded type counts', async () => {
    const script1 = createTypedRequest('req1', 'https://example.com/a.js', Common.ResourceType.resourceTypes.Script);
    const fetch1 = createTypedRequest('req2', 'https://example.com/api/data', Common.ResourceType.resourceTypes.Fetch);
    const crossOriginMedia = createNetworkRequest({
      requestId: 'req3',
      url: 'https://another.com/video.mp4',
      documentURL: 'https://another.com/',
      statusCode: 200,
      resourceType: Common.ResourceType.resourceTypes.Media,
    });
    const crossOriginFont = createNetworkRequest({
      requestId: 'req4',
      url: 'https://another.com/font.woff2',
      documentURL: 'https://another.com/',
      statusCode: 200,
      resourceType: Common.ResourceType.resourceTypes.Font,
    });
    networkLog.requests.returns([script1, fetch1, crossOriginMedia, crossOriginFont]);

    const tool = new AiAssistance.ListNetworkRequests.ListNetworkRequestsTool(networkLog);
    const response = await tool.handler({resourceTypes: ['media']}, createEstablishedOriginContext());
    assertIsResult(response);

    assert.strictEqual(
        response.result,
        'No network requests matched resourceTypes [media]. Recorded types for this origin: fetch (1), script (1). Omit resourceTypes or filter by one of the recorded types to inspect them.');
    assert.notProperty(response, 'widgets');
  });

  it('returns validation error for unknown or source-map resourceTypes', async () => {
    const tool = new AiAssistance.ListNetworkRequests.ListNetworkRequestsTool(networkLog);
    const response =
        await tool.handler({resourceTypes: ['fetch', 'bogus', 'sm-script']}, createEstablishedOriginContext());
    assertIsError(response);

    const [prefix, validValues] = response.error.split('Valid values: ');
    assert.strictEqual(prefix, 'Invalid resourceTypes: bogus, sm-script. ');
    assert.include(validValues, 'texttrack');
    assert.notInclude(validValues, 'sm-script');
  });

  it('returns validation error when resourceTypes is a string instead of an array', async () => {
    const tool = new AiAssistance.ListNetworkRequests.ListNetworkRequestsTool(networkLog);
    const response = await tool.handler(untrustedArgs({resourceTypes: 'fetch'}), createEstablishedOriginContext());
    assertIsError(response);

    const [prefix, validValues] = response.error.split('Valid values: ');
    assert.strictEqual(prefix, 'Invalid resourceTypes: expected an array of strings. ');
    assert.include(validValues, 'fetch');
    assert.notInclude(validValues, 'sm-script');
  });

  it('returns validation error when resourceTypes is a number instead of an array', async () => {
    const tool = new AiAssistance.ListNetworkRequests.ListNetworkRequestsTool(networkLog);
    const response = await tool.handler(untrustedArgs({resourceTypes: 123}), createEstablishedOriginContext());
    assertIsError(response);

    const [prefix, validValues] = response.error.split('Valid values: ');
    assert.strictEqual(prefix, 'Invalid resourceTypes: expected an array of strings. ');
    assert.include(validValues, 'fetch');
    assert.notInclude(validValues, 'sm-script');
  });

  it('deduplicates and formats non-string, blank, and control-character resourceTypes errors', async () => {
    const tool = new AiAssistance.ListNetworkRequests.ListNetworkRequestsTool(networkLog);
    const response = await tool.handler(untrustedArgs({resourceTypes: ['', '   ', 'bogus', 'bogus', 'foo\nbar', null]}),
                                        createEstablishedOriginContext());
    assertIsError(response);

    const [prefix, validValues] = response.error.split('Valid values: ');
    assert.strictEqual(prefix, 'Invalid resourceTypes: "", "   ", bogus, "foo\\nbar", null. ');
    assert.include(validValues, 'texttrack');
  });

  it('prioritizes origin lock error over invalid resourceTypes', async () => {
    const tool = new AiAssistance.ListNetworkRequests.ListNetworkRequestsTool(networkLog);
    const context = {
      getOriginLock: (): AiAssistance.Tool.OriginLockState => ({status: 'BLOCKED_BY_NAVIGATION'}),
    };

    const response = await tool.handler({resourceTypes: ['bogus']}, context);
    assertIsError(response, 'Cross-origin access blocked due to navigation.');
  });

  it('formats displayInfoFromArgs as unfiltered when resourceTypes is omitted or empty', () => {
    const tool = new AiAssistance.ListNetworkRequests.ListNetworkRequestsTool(networkLog);

    assert.deepEqual(tool.displayInfoFromArgs(), {
      title: 'Listing network requests',
      action: {kind: 'call', code: 'listNetworkRequests()'},
    });
    assert.deepEqual(tool.displayInfoFromArgs({}), {
      title: 'Listing network requests',
      action: {kind: 'call', code: 'listNetworkRequests()'},
    });
    assert.deepEqual(tool.displayInfoFromArgs({resourceTypes: []}), {
      title: 'Listing network requests',
      action: {kind: 'call', code: 'listNetworkRequests()'},
    });
  });

  it('formats displayInfoFromArgs with normalized deduplicated resourceTypes', () => {
    const tool = new AiAssistance.ListNetworkRequests.ListNetworkRequestsTool(networkLog);

    assert.deepEqual(tool.displayInfoFromArgs({resourceTypes: ['Fetch', ' xhr ', 'fetch']}), {
      title: 'Listing network requests (fetch, xhr)',
      action: {kind: 'call', code: 'listNetworkRequests({resourceTypes: ["fetch","xhr"]})'},
    });
  });

  it('sanitizes malformed and control-character resourceTypes in displayInfoFromArgs', () => {
    const tool = new AiAssistance.ListNetworkRequests.ListNetworkRequestsTool(networkLog);

    assert.deepEqual(tool.displayInfoFromArgs(untrustedArgs({resourceTypes: 'fetch'})), {
      title: 'Listing network requests',
      action: {kind: 'call', code: 'listNetworkRequests()'},
    });
    assert.deepEqual(tool.displayInfoFromArgs(untrustedArgs({resourceTypes: [null, 'fetch']})), {
      title: 'Listing network requests (fetch)',
      action: {kind: 'call', code: 'listNetworkRequests({resourceTypes: ["fetch"]})'},
    });
    assert.deepEqual(tool.displayInfoFromArgs(untrustedArgs({resourceTypes: ['fetch\nbar']})), {
      title: 'Listing network requests (fetchbar)',
      action: {kind: 'call', code: 'listNetworkRequests({resourceTypes: ["fetchbar"]})'},
    });
  });

  it('includes HTTP method column for GET, POST, and OPTIONS requests', async () => {
    const req1 = createTypedRequest('req1', 'https://example.com/', Common.ResourceType.resourceTypes.Document, 'GET');
    const req2 =
        createTypedRequest('req2', 'https://example.com/submit', Common.ResourceType.resourceTypes.Fetch, 'POST');
    const req3 =
        createTypedRequest('req3', 'https://example.com/preflight', Common.ResourceType.resourceTypes.XHR, 'OPTIONS');
    networkLog.requests.returns([req1, req2, req3]);

    const tool = new AiAssistance.ListNetworkRequests.ListNetworkRequestsTool(networkLog);
    const response = await tool.handler({}, createEstablishedOriginContext());
    assertIsResult(response);

    const expectedResult = `origin: https://example.com (omitted from same-origin /... URLs)
id;type;method;url;status;duration;size
req1;document;GET;/;200;0\xA0s;0.0\xA0kB
req2;fetch;POST;/submit;200;0\xA0s;0.0\xA0kB
req3;xhr;OPTIONS;/preflight;200;0\xA0s;0.0\xA0kB`;
    assert.strictEqual(response.result, expectedResult);
  });

  it('emits a dash when requestMethod is empty or whitespace and control characters only', async () => {
    const req1 = createTypedRequest('req1', 'https://example.com/empty', Common.ResourceType.resourceTypes.Other, '');
    const req2 =
        createTypedRequest('req2', 'https://example.com/ctrl', Common.ResourceType.resourceTypes.Other, ' \r\n\t ');
    networkLog.requests.returns([req1, req2]);

    const tool = new AiAssistance.ListNetworkRequests.ListNetworkRequestsTool(networkLog);
    const response = await tool.handler({}, createEstablishedOriginContext());
    assertIsResult(response);

    const expectedResult = `origin: https://example.com (omitted from same-origin /... URLs)
id;type;method;url;status;duration;size
req1;other;-;/empty;200;0\xA0s;0.0\xA0kB
req2;other;-;/ctrl;200;0\xA0s;0.0\xA0kB`;
    assert.strictEqual(response.result, expectedResult);
  });

  it('strips control characters and semicolons from requestMethod', async () => {
    const req1 =
        createTypedRequest('req1', 'https://example.com/submit', Common.ResourceType.resourceTypes.Fetch, 'PO\r\n;ST');
    networkLog.requests.returns([req1]);

    const tool = new AiAssistance.ListNetworkRequests.ListNetworkRequestsTool(networkLog);
    const response = await tool.handler({}, createEstablishedOriginContext());
    assertIsResult(response);

    const expectedResult = `origin: https://example.com (omitted from same-origin /... URLs)
id;type;method;url;status;duration;size
req1;fetch;POST;/submit;200;0\xA0s;0.0\xA0kB`;
    assert.strictEqual(response.result, expectedResult);
  });

  it('paginates page 0 past PAGE_SIZE with footer and page-scoped widget', async () => {
    const requests = createSequentialRequests(120);
    networkLog.requests.returns(requests);

    const tool = new AiAssistance.ListNetworkRequests.ListNetworkRequestsTool(networkLog);
    const response = await tool.handler({}, createEstablishedOriginContext());
    assertIsResult(response);

    const lines = response.result.split('\n');
    assert.lengthOf(lines, 103);
    assert.strictEqual(lines[0], 'origin: https://example.com (omitted from same-origin /... URLs)');
    assert.strictEqual(lines[1], 'id;type;method;url;status;duration;size');
    assert.strictEqual(lines[2], 'req0;fetch;-;/req/0;200;0\xA0s;0.0\xA0kB');
    assert.strictEqual(lines[101], 'req99;fetch;-;/req/99;200;0\xA0s;0.0\xA0kB');
    assert.strictEqual(
        lines[102],
        '(Showing requests 1-100 of 120, page 1 of 2; pass pageIdx: 1 to listNetworkRequests for the next page.)');
    assert.deepEqual(response.widgets, [{
                       name: 'NETWORK_REQUESTS_LIST',
                       data: {
                         requests: requests.slice(0, 100),
                         pagination: {startIndex: 0, totalCount: 120},
                       },
                     }]);
  });

  it('returns subsequent page rows and marks end of list on the final page', async () => {
    const requests = createSequentialRequests(120);
    networkLog.requests.returns(requests);

    const tool = new AiAssistance.ListNetworkRequests.ListNetworkRequestsTool(networkLog);
    const response = await tool.handler({pageIdx: 1}, createEstablishedOriginContext());
    assertIsResult(response);

    const lines = response.result.split('\n');
    assert.lengthOf(lines, 23);
    assert.strictEqual(lines[0], 'origin: https://example.com (omitted from same-origin /... URLs)');
    assert.strictEqual(lines[1], 'id;type;method;url;status;duration;size');
    assert.strictEqual(lines[2], 'req100;fetch;-;/req/100;200;0\xA0s;0.0\xA0kB');
    assert.strictEqual(lines[21], 'req119;fetch;-;/req/119;200;0\xA0s;0.0\xA0kB');
    assert.strictEqual(lines[22], '(Showing requests 101-120 of 120, page 2 of 2; end of list.)');
    assert.deepEqual(response.widgets, [{
                       name: 'NETWORK_REQUESTS_LIST',
                       data: {
                         requests: requests.slice(100),
                         pagination: {startIndex: 100, totalCount: 120},
                       },
                     }]);
  });

  it('omits pagination footer when request count equals PAGE_SIZE', async () => {
    const requests = createSequentialRequests(100);
    networkLog.requests.returns(requests);

    const tool = new AiAssistance.ListNetworkRequests.ListNetworkRequestsTool(networkLog);
    const response = await tool.handler({}, createEstablishedOriginContext());
    assertIsResult(response);

    const lines = response.result.split('\n');
    assert.lengthOf(lines, 102);
    assert.strictEqual(lines[0], 'origin: https://example.com (omitted from same-origin /... URLs)');
    assert.strictEqual(lines[1], 'id;type;method;url;status;duration;size');
    assert.strictEqual(lines[2], 'req0;fetch;-;/req/0;200;0\xA0s;0.0\xA0kB');
    assert.strictEqual(lines[101], 'req99;fetch;-;/req/99;200;0\xA0s;0.0\xA0kB');
    assert.notInclude(response.result, '(Showing requests');
    assert.deepEqual(response.widgets, [{
                       name: 'NETWORK_REQUESTS_LIST',
                       data: {
                         requests,
                       },
                     }]);
  });

  it('paginates requests after applying resourceTypes filtering', async () => {
    const imageRequests = createSequentialRequests(25, Common.ResourceType.resourceTypes.Image);
    const fetchRequests = createSequentialRequests(110, Common.ResourceType.resourceTypes.Fetch);
    networkLog.requests.returns([...imageRequests, ...fetchRequests]);

    const tool = new AiAssistance.ListNetworkRequests.ListNetworkRequestsTool(networkLog);
    const response = await tool.handler({resourceTypes: ['fetch'], pageIdx: 1}, createEstablishedOriginContext());
    assertIsResult(response);

    const lines = response.result.split('\n');
    assert.lengthOf(lines, 13);
    assert.strictEqual(lines[2], 'req100;fetch;-;/req/100;200;0\xA0s;0.0\xA0kB');
    assert.strictEqual(lines[11], 'req109;fetch;-;/req/109;200;0\xA0s;0.0\xA0kB');
    assert.strictEqual(lines[12], '(Showing requests 101-110 of 110, page 2 of 2; end of list.)');
    assert.deepEqual(response.widgets, [{
                       name: 'NETWORK_REQUESTS_LIST',
                       data: {
                         requests: fetchRequests.slice(100),
                         pagination: {startIndex: 100, totalCount: 110},
                       },
                     }]);
  });

  it('reminds the caller to keep resourceTypes in filtered multi-page footers', async () => {
    const fetchRequests = createSequentialRequests(110, Common.ResourceType.resourceTypes.Fetch);
    networkLog.requests.returns(fetchRequests);

    const tool = new AiAssistance.ListNetworkRequests.ListNetworkRequestsTool(networkLog);
    const response = await tool.handler({resourceTypes: ['fetch']}, createEstablishedOriginContext());
    assertIsResult(response);

    const lines = response.result.split('\n');
    assert.strictEqual(
        lines.at(-1),
        '(Showing requests 1-100 of 110, page 1 of 2; pass pageIdx: 1 with the same resourceTypes to listNetworkRequests for the next page.)',
    );
  });

  it('treats null pageIdx as page 0', async () => {
    const requests = createSequentialRequests(1);
    networkLog.requests.returns(requests);

    const tool = new AiAssistance.ListNetworkRequests.ListNetworkRequestsTool(networkLog);
    const response = await tool.handler({pageIdx: null}, createEstablishedOriginContext());
    assertIsResult(response);

    const expectedResult = `origin: https://example.com (omitted from same-origin /... URLs)
id;type;method;url;status;duration;size
req0;fetch;-;/req/0;200;0\xA0s;0.0\xA0kB`;
    assert.strictEqual(response.result, expectedResult);
  });

  it('ignores pageIdx when no requests are recorded', async () => {
    networkLog.requests.returns([]);

    const tool = new AiAssistance.ListNetworkRequests.ListNetworkRequestsTool(networkLog);
    const response = await tool.handler({pageIdx: 1}, createEstablishedOriginContext());
    assertIsError(
        response,
        'No network requests have been recorded. DevTools only records requests made while DevTools is open and network recording is enabled (and the log has not been cleared). Ask the user to ensure network recording is enabled, reload the page or repeat the action that triggers the request, and try again.');
  });

  it('ignores pageIdx when resourceTypes matches zero requests', async () => {
    const scriptRequest =
        createTypedRequest('req1', 'https://example.com/app.js', Common.ResourceType.resourceTypes.Script);
    networkLog.requests.returns([scriptRequest]);

    const tool = new AiAssistance.ListNetworkRequests.ListNetworkRequestsTool(networkLog);
    const response = await tool.handler({resourceTypes: ['media'], pageIdx: 1}, createEstablishedOriginContext());
    assertIsResult(response);

    assert.strictEqual(
        response.result,
        'No network requests matched resourceTypes [media]. Recorded types for this origin: script (1). Omit resourceTypes or filter by one of the recorded types to inspect them.');
    assert.notProperty(response, 'widgets');
  });

  const invalidPageIdxCases = [
    {label: 'negative integer', args: {pageIdx: -1}},
    {label: 'fractional number', args: {pageIdx: 1.5}},
    {label: 'string', args: untrustedArgs({pageIdx: '1'})},
    {label: 'out-of-range integer', args: {pageIdx: 1}},
  ];

  for (const testCase of invalidPageIdxCases) {
    it(`returns validation error for ${testCase.label} pageIdx`, async () => {
      networkLog.requests.returns(createSequentialRequests(1));

      const tool = new AiAssistance.ListNetworkRequests.ListNetworkRequestsTool(networkLog);
      const response = await tool.handler(testCase.args, createEstablishedOriginContext());
      assertIsError(response, 'Invalid pageIdx. Must be an integer between 0 and 0.');
    });
  }

  it('omits pageIdx from displayInfoFromArgs when omitted, null, negative, or invalid', () => {
    const tool = new AiAssistance.ListNetworkRequests.ListNetworkRequestsTool(networkLog);
    const expected: {title: string, action: AiAssistance.Tool.StepAction} = {
      title: 'Listing network requests',
      action: {kind: 'call', code: 'listNetworkRequests()'},
    };

    assert.deepEqual(tool.displayInfoFromArgs({}), expected);
    assert.deepEqual(tool.displayInfoFromArgs({pageIdx: null}), expected);
    assert.deepEqual(tool.displayInfoFromArgs({pageIdx: -1}), expected);
    assert.deepEqual(tool.displayInfoFromArgs({pageIdx: 1.5}), expected);
    assert.deepEqual(tool.displayInfoFromArgs(untrustedArgs({pageIdx: '1'})), expected);
  });

  it('formats displayInfoFromArgs with non-negative integer pageIdx alone and combined with resourceTypes', () => {
    const tool = new AiAssistance.ListNetworkRequests.ListNetworkRequestsTool(networkLog);

    assert.deepEqual(tool.displayInfoFromArgs({pageIdx: 0}), {
      title: 'Listing network requests (page 1)',
      action: {kind: 'call', code: 'listNetworkRequests({pageIdx: 0})'},
    });
    assert.deepEqual(tool.displayInfoFromArgs({pageIdx: 1}), {
      title: 'Listing network requests (page 2)',
      action: {kind: 'call', code: 'listNetworkRequests({pageIdx: 1})'},
    });
    assert.deepEqual(tool.displayInfoFromArgs({resourceTypes: ['fetch'], pageIdx: 1}), {
      title: 'Listing network requests (fetch, page 2)',
      action: {kind: 'call', code: 'listNetworkRequests({resourceTypes: ["fetch"], pageIdx: 1})'},
    });
  });
});

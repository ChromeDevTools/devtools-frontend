// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';

import * as Host from './host.js';

interface LoadResourceResult {
  success: boolean;
  headers: Record<string, string>;
  content: string;
  errorDescription: Host.ResourceLoader.LoadErrorDescription;
}

function loadResource(
    url: string,
    headers: Record<string, string>|null,
    allowRemoteFilePaths = false,
    ): Promise<LoadResourceResult> {
  return new Promise(resolve => {
    Host.ResourceLoader.load(url, headers, (success, responseHeaders, content, errorDescription) => {
      resolve({success, headers: responseHeaders, content, errorDescription});
    }, allowRemoteFilePaths);
  });
}

describe('ResourceLoader', () => {
  setupLocaleHooks();

  it('loads a file resource for the frontend', async () => {
    const url = 'file:///resources/file-resource-to-load-for-frontend.txt';
    const loadNetworkResourceStub =
        sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'loadNetworkResource')
            .callsFake((_url, _headers, streamId, callback) => {
              Host.ResourceLoader.streamWrite(streamId, 'SUCCESS\n');
              callback({
                statusCode: 200,
                netError: 0,
                netErrorName: 'net::OK',
                headers: {},
              });
            });

    const result = await loadResource(url, null, false);

    sinon.assert.calledOnceWithExactly(loadNetworkResourceStub, url, '', sinon.match.number, sinon.match.func);
    assert.isTrue(result.success);
    assert.deepEqual(result.headers, {});
    assert.strictEqual(result.content, 'SUCCESS\n');
    assert.deepEqual(result.errorDescription, {
      statusCode: 200,
      netError: 0,
      netErrorName: 'net::OK',
      urlValid: undefined,
      message: '',
    });
  });

  it('forwards HTTP URLs and returns streamed chunks and response headers', async () => {
    const url = 'http://localhost:8080/devtools/network/resources/resource.php';
    const loadNetworkResourceStub =
        sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'loadNetworkResource')
            .callsFake((_url, _headers, streamId, callback) => {
              Host.ResourceLoader.streamWrite(streamId, 'Hello ');
              Host.ResourceLoader.streamWrite(streamId, 'world');
              callback({
                statusCode: 200,
                netError: 0,
                netErrorName: 'net::OK',
                headers: {
                  'cache-control': 'no-cache, max-age=0',
                  expires: 'Thu, 01 Dec 1994 16:00:00 GMT',
                  pragma: 'no-cache',
                },
              });
            });

    const result = await loadResource(url, null);

    sinon.assert.calledOnceWithExactly(loadNetworkResourceStub, url, '', sinon.match.number, sinon.match.func);
    assert.isTrue(result.success);
    assert.deepEqual(result.headers, {
      'cache-control': 'no-cache, max-age=0',
      expires: 'Thu, 01 Dec 1994 16:00:00 GMT',
      pragma: 'no-cache',
    });
    assert.strictEqual(result.content, 'Hello world');
    assert.deepEqual(result.errorDescription, {
      statusCode: 200,
      netError: 0,
      netErrorName: 'net::OK',
      urlValid: undefined,
      message: '',
    });
  });

  it('formats request headers and reports HTTP 304 for conditional requests', async () => {
    const url = 'http://localhost:8080/devtools/network/resources/resource.php?cached=1';
    const loadNetworkResourceStub =
        sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'loadNetworkResource')
            .callsFake((_url, _headers, _streamId, callback) => {
              callback({
                statusCode: 304,
                netError: -379,
                netErrorName: 'net::ERR_HTTP_RESPONSE_CODE_FAILURE',
                headers: {},
              });
            });

    const result = await loadResource(url, {
      'if-modified-since': 'Wed, 21 Oct 2015 07:28:00 GMT',
      'x-test': '1',
    });

    sinon.assert.calledOnceWithExactly(
        loadNetworkResourceStub,
        url,
        'if-modified-since: Wed, 21 Oct 2015 07:28:00 GMT\r\nx-test: 1',
        sinon.match.number,
        sinon.match.func,
    );
    assert.isFalse(result.success);
    assert.deepEqual(result.headers, {});
    assert.strictEqual(result.content, '');
    assert.deepEqual(result.errorDescription, {
      statusCode: 304,
      netError: -379,
      netErrorName: 'net::ERR_HTTP_RESPONSE_CODE_FAILURE',
      urlValid: undefined,
      message: 'HTTP error: status code 304, net::ERR_HTTP_RESPONSE_CODE_FAILURE',
    });
  });

  it('reports an invalid URL error when loading an incorrect URL', async () => {
    const url = 'resource.php';
    const loadNetworkResourceStub =
        sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'loadNetworkResource')
            .callsFake((_url, _headers, _streamId, callback) => {
              callback({
                statusCode: 404,
                urlValid: false,
              });
            });

    const result = await loadResource(url, null);

    sinon.assert.calledOnceWithExactly(loadNetworkResourceStub, url, '', sinon.match.number, sinon.match.func);
    assert.isFalse(result.success);
    assert.deepEqual(result.headers, {});
    assert.strictEqual(result.content, '');
    assert.deepEqual(result.errorDescription, {
      statusCode: 404,
      netError: undefined,
      netErrorName: undefined,
      urlValid: false,
      message: 'Invalid URL',
    });
  });
});

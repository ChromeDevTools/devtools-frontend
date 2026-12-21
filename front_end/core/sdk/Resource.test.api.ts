// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import sinon from 'sinon';

import {describe, it} from '../../../test/api/mocha-interface.js';
import * as Common from '../common/common.js';
import * as Platform from '../platform/platform.js';
import * as TextUtils from '../text_utils/text_utils.js';

import * as SDK from './sdk.js';

const {urlString} = Platform.DevToolsPath;

const EXPECTED_STYLESHEET_CONTENT = [
  '/**',
  ' * Copyright 2022 The Chromium Authors',
  ' * Use of this source code is governed by a BSD-style license that can be',
  ' * found in the LICENSE file.',
  ' */',
  '',
  'p {',
  '  color: red;',
  '}',
  '',
].join('\n');

describe('Resource API Test', () => {
  it('waits until an in-flight stylesheet request finishes before fetching response content', async ({
                                                                                                inspectedPage,
                                                                                                universe,
                                                                                              }) => {
    const primaryTarget = universe.targetManager.primaryPageTarget();
    assert.exists(primaryTarget);
    const networkManager = primaryTarget.model(SDK.NetworkManager.NetworkManager);
    assert.exists(networkManager);
    const resourceTreeModel = primaryTarget.model(SDK.ResourceTreeModel.ResourceTreeModel);
    assert.exists(resourceTreeModel);
    const mainFrame = resourceTreeModel.mainFrame;
    assert.exists(mainFrame);

    const stylesheetUrl = urlString`${inspectedPage.getResourcesPath()}/network/style.css?waitBeforeHeaders=150`;

    const networkAgent = primaryTarget.networkAgent();
    let stylesheetRequest: SDK.NetworkRequest.NetworkRequest|null = null;
    const getResponseBodyRequestFinishedStates: boolean[] = [];
    const getResponseBodySpy = sinon.stub(networkAgent, 'invoke_getResponseBody');
    getResponseBodySpy.callsFake(params => {
      if (stylesheetRequest && params.requestId === stylesheetRequest.backendRequestId()) {
        getResponseBodyRequestFinishedStates.push(Boolean(stylesheetRequest.finished));
      }
      return getResponseBodySpy.wrappedMethod.call(networkAgent, params);
    });
    const getResourceContentSpy = sinon.spy(primaryTarget.pageAgent(), 'invoke_getResourceContent');

    let inFlightStarted = false;
    let inFlightContentResolved = false;

    const {
      promise: requestStartedSeen,
      resolve: resolveRequestStarted,
      reject: rejectRequestStarted,
    } = Promise.withResolvers<{
      request: SDK.NetworkRequest.NetworkRequest,
      resource: SDK.Resource.Resource,
      contentPromise: Promise<TextUtils.ContentProvider.DeferredContent>,
      requestFinishedOnStart: boolean,
      hasFinishedLoadingListenerOnStart: boolean,
      getResponseBodyCalledOnStart: boolean,
      getResourceContentCalledOnStart: boolean,
    }>();
    const {
      promise: requestFinishedSeen,
      resolve: resolveRequestFinished,
      reject: rejectRequestFinished,
    } = Promise.withResolvers<{
      requestFinishedAtFinishedEvent: boolean,
      resolvedAtFinishedEvent: boolean,
      getResourceContentCalledAtFinishedEvent: boolean,
    }>();
    const {
      promise: resourceAddedSeen,
      resolve: resolveResourceAdded,
      reject: rejectResourceAdded,
    } = Promise.withResolvers<SDK.Resource.Resource>();

    const onRequestStarted = (
        event: Common.EventTarget
            .EventTargetEvent<SDK.NetworkManager.EventTypes[SDK.NetworkManager.Events.RequestStarted]>,
        ): void => {
      const request = event.data.request;
      if (request.url() !== stylesheetUrl || inFlightStarted) {
        return;
      }
      inFlightStarted = true;
      stylesheetRequest = request;
      try {
        const requestFinishedOnStart = request.finished;
        const resource = new SDK.Resource.Resource(
            resourceTreeModel,
            request,
            request.url(),
            request.documentURL,
            request.frameId,
            request.loaderId,
            request.resourceType(),
            request.mimeType || 'text/css',
            null,
            null,
        );
        const contentPromise =
            resource.requestContentData().then(TextUtils.ContentData.ContentData.asDeferredContent).then(deferred => {
              inFlightContentResolved = true;
              return deferred;
            });
        resolveRequestStarted({
          request,
          resource,
          contentPromise,
          requestFinishedOnStart,
          hasFinishedLoadingListenerOnStart: request.hasEventListeners(SDK.NetworkRequest.Events.FINISHED_LOADING),
          getResponseBodyCalledOnStart: getResponseBodySpy.called,
          getResourceContentCalledOnStart: getResourceContentSpy.called,
        });
      } catch (error) {
        rejectRequestStarted(error);
      }
    };

    const onRequestFinished = (event: Common.EventTarget.EventTargetEvent<SDK.NetworkRequest.NetworkRequest>): void => {
      const request = event.data;
      if (request.url() !== stylesheetUrl) {
        return;
      }
      try {
        resolveRequestFinished({
          requestFinishedAtFinishedEvent: request.finished,
          resolvedAtFinishedEvent: inFlightContentResolved,
          getResourceContentCalledAtFinishedEvent: getResourceContentSpy.called,
        });
      } catch (error) {
        rejectRequestFinished(error);
      }
    };

    const onResourceAdded = (event: Common.EventTarget.EventTargetEvent<SDK.Resource.Resource>): void => {
      const resource = event.data;
      if (resource.url !== stylesheetUrl) {
        return;
      }
      try {
        resolveResourceAdded(resource);
      } catch (error) {
        rejectResourceAdded(error);
      }
    };

    networkManager.addEventListener(SDK.NetworkManager.Events.RequestStarted, onRequestStarted);
    networkManager.addEventListener(SDK.NetworkManager.Events.RequestFinished, onRequestFinished);
    resourceTreeModel.addEventListener(SDK.ResourceTreeModel.Events.ResourceAdded, onResourceAdded);

    try {
      await inspectedPage.evaluate(url => {
        const styleElement = document.createElement('link');
        styleElement.rel = 'stylesheet';
        styleElement.href = url;
        document.head.appendChild(styleElement);
      }, stylesheetUrl);

      const started = await requestStartedSeen;
      assert.isNotTrue(started.requestFinishedOnStart);
      assert.isTrue(started.hasFinishedLoadingListenerOnStart);
      assert.isFalse(started.getResponseBodyCalledOnStart);
      assert.isFalse(started.getResourceContentCalledOnStart);

      const [inFlightDeferred, finishedEvent, addedResource] = await Promise.all([
        started.contentPromise,
        requestFinishedSeen,
        resourceAddedSeen,
      ]);

      assert.isTrue(inFlightContentResolved);
      assert.isTrue(started.request.finished);
      assert.isTrue(finishedEvent.requestFinishedAtFinishedEvent);
      assert.isFalse(finishedEvent.resolvedAtFinishedEvent);
      assert.isFalse(finishedEvent.getResourceContentCalledAtFinishedEvent);

      sinon.assert.calledOnceWithMatch(getResponseBodySpy, {requestId: started.request.backendRequestId()});
      assert.deepEqual(getResponseBodyRequestFinishedStates, [true]);
      sinon.assert.notCalled(getResourceContentSpy);

      assert.strictEqual(started.resource.url, stylesheetUrl);
      assert.deepEqual(inFlightDeferred, {
        content: EXPECTED_STYLESHEET_CONTENT,
        isEncoded: false,
      });

      assert.strictEqual(addedResource.url, stylesheetUrl);
      assert.exists(addedResource.request);
      assert.strictEqual(addedResource.request, started.request);
      assert.isTrue(addedResource.request.finished);
      assert.strictEqual(addedResource.frame(), mainFrame);
      assert.strictEqual(mainFrame.resourceForURL(addedResource.url), addedResource);
      assert.strictEqual(addedResource.resourceType(), Common.ResourceType.resourceTypes.Stylesheet);

      const addedContentData = await addedResource.requestContentData();
      assert.isFalse(TextUtils.ContentData.ContentData.isError(addedContentData));
      assert.deepEqual(TextUtils.ContentData.ContentData.asDeferredContent(addedContentData), {
        content: EXPECTED_STYLESHEET_CONTENT,
        isEncoded: false,
      });
      sinon.assert.calledOnce(getResponseBodySpy);
      sinon.assert.notCalled(getResourceContentSpy);
    } finally {
      networkManager.removeEventListener(SDK.NetworkManager.Events.RequestStarted, onRequestStarted);
      networkManager.removeEventListener(SDK.NetworkManager.Events.RequestFinished, onRequestFinished);
      resourceTreeModel.removeEventListener(SDK.ResourceTreeModel.Events.ResourceAdded, onResourceAdded);
      getResponseBodySpy.restore();
      getResourceContentSpy.restore();
    }
  });
});

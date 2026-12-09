// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';

import {describe, it} from '../../../test/api/mocha-interface.js';
import type * as Common from '../../core/common/common.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as Protocol from '../../generated/protocol.js';

import * as Logs from './logs.js';

const IMAGE_RESOURCE_PATH = '/test/e2e/resources/network/memory-cached-resource/abe.png';

const TEST_SCRIPT = [
  'function testFunction() {',
  '  const image = document.createElement("img");',
  `  image.src = "${IMAGE_RESOURCE_PATH}";`,
  '  document.body.appendChild(image);',
  '}',
  '//# sourceURL=async-callstack-network-initiator-image.js',
].join('\n');

describe('NetworkLog API Test', () => {
  it('resolves the asynchronous script initiator location for an image loaded from JS', async ({universe}) => {
    const primaryTarget = universe.targetManager.primaryPageTarget();
    assert.isNotNull(primaryTarget, 'Primary page target should exist');

    const debuggerModel = primaryTarget.model(SDK.DebuggerModel.DebuggerModel);
    assert.isNotNull(debuggerModel, 'DebuggerModel should exist');
    const networkManager = primaryTarget.model(SDK.NetworkManager.NetworkManager);
    assert.isNotNull(networkManager, 'NetworkManager should exist');

    const runtimeModel = primaryTarget.model(SDK.RuntimeModel.RuntimeModel);
    assert.isNotNull(runtimeModel, 'RuntimeModel should exist');
    const executionContext = runtimeModel.defaultExecutionContext();
    assert.isNotNull(executionContext, 'Expected default execution context');

    const setupResult = await executionContext.evaluate(
        {
          expression: TEST_SCRIPT,
          objectGroup: 'setup',
          includeCommandLineAPI: false,
          silent: true,
          returnByValue: false,
          generatePreview: false,
        },
        /* userGesture */ false,
        /* awaitPromise */ false,
    );
    assert.notProperty(setupResult, 'error');
    if ('error' in setupResult) {
      assert.fail(setupResult.error);
    }
    assert.isUndefined(setupResult.exceptionDetails);

    let onRequestFinished: ((event: Common.EventTarget.EventTargetEvent<SDK.NetworkRequest.NetworkRequest>) => void)|
        undefined;
    const imageRequestPromise = new Promise<SDK.NetworkRequest.NetworkRequest>(resolve => {
      onRequestFinished = event => {
        if (event.data.url().endsWith(IMAGE_RESOURCE_PATH)) {
          resolve(event.data);
        }
      };
      networkManager.addEventListener(SDK.NetworkManager.Events.RequestFinished, onRequestFinished);
    });

    let imageRequest: SDK.NetworkRequest.NetworkRequest;
    try {
      const evalResult = await executionContext.evaluate(
          {
            expression: 'testFunction()',
            objectGroup: 'test',
            includeCommandLineAPI: false,
            silent: false,
            returnByValue: false,
            generatePreview: false,
          },
          /* userGesture */ false,
          /* awaitPromise */ false,
      );
      assert.notProperty(evalResult, 'error');
      if ('error' in evalResult) {
        assert.fail(evalResult.error);
      }
      assert.isUndefined(evalResult.exceptionDetails);
      imageRequest = await imageRequestPromise;
    } finally {
      if (onRequestFinished) {
        networkManager.removeEventListener(SDK.NetworkManager.Events.RequestFinished, onRequestFinished);
      }
    }

    const protocolInitiator = imageRequest.initiator();
    assert.exists(protocolInitiator);
    assert.strictEqual(protocolInitiator.type, Protocol.Network.InitiatorType.Script);
    assert.exists(protocolInitiator.stack);
    assert.isEmpty(protocolInitiator.stack.callFrames);
    assert.exists(protocolInitiator.stack.parent);
    assert.strictEqual(protocolInitiator.stack.parent.description, 'Image');
    assert.isNotEmpty(protocolInitiator.stack.parent.callFrames);
    assert.include(protocolInitiator.stack.parent.callFrames[0], {
      functionName: 'testFunction',
      url: 'async-callstack-network-initiator-image.js',
      lineNumber: 2,
      columnNumber: 12,
    });

    const networkLog = universe.get(Logs.NetworkLog.NetworkLog);
    const initiatorInfo = networkLog.initiatorInfoForRequest(imageRequest);
    assert.strictEqual(initiatorInfo.type, SDK.NetworkRequest.InitiatorType.SCRIPT);
    assert.strictEqual(initiatorInfo.url, 'async-callstack-network-initiator-image.js');
    assert.strictEqual(initiatorInfo.lineNumber, 2);
    if (initiatorInfo.lineNumber === undefined) {
      assert.fail('Expected initiatorInfo.lineNumber to be defined');
    }
    assert.strictEqual(initiatorInfo.columnNumber, 12);
    assert.isNotNull(initiatorInfo.scriptId);
    if (initiatorInfo.scriptId === null) {
      assert.fail('Expected initiatorInfo.scriptId to be non-null');
    }
    assert.strictEqual(initiatorInfo.scriptId, protocolInitiator.stack.parent.callFrames[0].scriptId);
    assert.isNull(initiatorInfo.stack);
    assert.isNull(initiatorInfo.initiatorRequest);

    const script = debuggerModel.scriptForId(initiatorInfo.scriptId);
    assert.isNotNull(script, 'Expected DebuggerModel script for initiator scriptId');
    assert.strictEqual(script.sourceURL, 'async-callstack-network-initiator-image.js');

    const rawLocation = debuggerModel.createRawLocationByScriptId(
        initiatorInfo.scriptId,
        initiatorInfo.lineNumber,
        initiatorInfo.columnNumber,
    );
    assert.isNotNull(rawLocation, 'Expected raw location for initiator scriptId');

    await universe.debuggerWorkspaceBinding.pendingLiveLocationChangesPromise();
    const uiLocation = await universe.debuggerWorkspaceBinding.rawLocationToUILocation(rawLocation);
    assert.isNotNull(uiLocation, 'Expected UILocation for initiator raw location');
    assert.strictEqual(uiLocation.uiSourceCode.name(), 'async-callstack-network-initiator-image.js');
    assert.strictEqual(uiLocation.lineNumber, 2);
    assert.strictEqual(uiLocation.columnNumber, 12);
  });
});

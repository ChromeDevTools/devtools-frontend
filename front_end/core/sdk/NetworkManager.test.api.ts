// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';

import {describe, it} from '../../../test/api/mocha-interface.js';
import * as Protocol from '../../generated/protocol.js';
import * as Common from '../common/common.js';

import * as SDK from './sdk.js';

describe('NetworkManager API Test', () => {
  it('disables cache when request interception is enabled', async ({universe}) => {
    const multitargetNetworkManager = universe.get(SDK.NetworkManager.MultitargetNetworkManager);
    const cacheDisabledSetting = universe.settings.resolve(SDK.SDKSettings.cacheDisabledSettingDescriptor);
    assert.isFalse(cacheDisabledSetting.get());
    assert.isFalse(multitargetNetworkManager.isIntercepting());

    const events: string[] = [];
    const onCacheDisabledChanged = ({data: enabled}: Common.EventTarget.EventTargetEvent<boolean>): void => {
      assert.strictEqual(enabled, cacheDisabledSetting.get());
      events.push(`Cache Settings changed to: ${cacheDisabledSetting.get()}`);
    };
    cacheDisabledSetting.addChangeListener(onCacheDisabledChanged);

    try {
      events.push('Enabling Interception');
      await multitargetNetworkManager.setInterceptionHandlerForPatterns(
          [{urlPattern: '*', requestStage: Protocol.Fetch.RequestStage.Request}],
          () => Promise.resolve(),
      );
      events.push('Interception Enabled');

      assert.deepEqual(events, [
        'Enabling Interception',
        'Cache Settings changed to: true',
        'Interception Enabled',
      ]);
      assert.isTrue(cacheDisabledSetting.get());
      assert.isTrue(multitargetNetworkManager.isIntercepting());
    } finally {
      cacheDisabledSetting.removeChangeListener(onCacheDisabledChanged);
    }
  });

  it('blocks matching fetch requests in dedicated workers', async ({inspectedPage, universe}) => {
    const primaryTarget = universe.targetManager.primaryPageTarget();
    assert.exists(primaryTarget);
    // ChildTargetManager.install() does not run in TargetUniverse, so instantiate it on primaryTarget
    // to auto-attach dedicated worker targets before spawning the worker.
    const childTargetManager = new SDK.ChildTargetManager.ChildTargetManager(primaryTarget);
    const multitargetNetworkManager = universe.get(SDK.NetworkManager.MultitargetNetworkManager);

    const observedManagers = new Set<SDK.NetworkManager.NetworkManager>();
    const workerScriptWaiter = Promise.withResolvers<SDK.NetworkRequest.NetworkRequest>();
    const blockedFetchWaiter = Promise.withResolvers<SDK.NetworkRequest.NetworkRequest>();

    const onRequestFinished = (event: Common.EventTarget.EventTargetEvent<SDK.NetworkRequest.NetworkRequest>): void => {
      const request = event.data;
      if (request.url().endsWith('/fetch-worker.js')) {
        workerScriptWaiter.resolve(request);
      } else if (request.url().endsWith('/coffees.json')) {
        blockedFetchWaiter.resolve(request);
      }
    };
    const networkObserver: SDK.TargetManager.SDKModelObserver<SDK.NetworkManager.NetworkManager> = {
      modelAdded(networkManager: SDK.NetworkManager.NetworkManager): void {
        observedManagers.add(networkManager);
        networkManager.addEventListener(SDK.NetworkManager.Events.RequestFinished, onRequestFinished);
      },
      modelRemoved(networkManager: SDK.NetworkManager.NetworkManager): void {
        observedManagers.delete(networkManager);
        networkManager.removeEventListener(SDK.NetworkManager.Events.RequestFinished, onRequestFinished);
      },
    };

    try {
      await childTargetManager.getTargetInfo();
      await inspectedPage.goToResource('network/hello.html');

      multitargetNetworkManager.requestConditions.conditionsEnabled = true;
      multitargetNetworkManager.requestConditions.add(SDK.NetworkManager.RequestCondition.createFromSetting(
          {url: '*://*:*/*/coffees.json', enabled: true}, universe.settings));
      await multitargetNetworkManager.requestConditions.conditionsAppliedForTest();

      universe.targetManager.observeModels(SDK.NetworkManager.NetworkManager, networkObserver);

      const [workerScriptRequest, blockedFetchRequest, workerResult] = await Promise.all([
        workerScriptWaiter.promise,
        blockedFetchWaiter.promise,
        inspectedPage.evaluate(async () => {
          const worker = new Worker('fetch-worker.js');
          try {
            return await new Promise<string>((resolve, reject) => {
              worker.onmessage = event => resolve(String(event.data));
              worker.onerror = event => reject(new Error(event.message || 'Worker error'));
              worker.postMessage({url: 'coffees.json', init: {}});
            });
          } finally {
            worker.terminate();
          }
        }),
      ]);

      const resourcesPath = inspectedPage.getResourcesPath();
      assert.strictEqual(workerResult, 'FETCH_FAILED');
      assert.strictEqual(workerScriptRequest.url(), `${resourcesPath}/network/fetch-worker.js`);
      assert.strictEqual(workerScriptRequest.resourceType(), Common.ResourceType.resourceTypes.Script);
      assert.isFalse(Boolean(workerScriptRequest.failed));
      assert.strictEqual(workerScriptRequest.statusCode, 200);
      assert.strictEqual(blockedFetchRequest.url(), `${resourcesPath}/network/coffees.json`);
      assert.strictEqual(blockedFetchRequest.resourceType(), Common.ResourceType.resourceTypes.Fetch);
      assert.isTrue(blockedFetchRequest.failed);
      assert.strictEqual(blockedFetchRequest.blockedReason(), Protocol.Network.BlockedReason.Inspector);
    } finally {
      universe.targetManager.unobserveModels(SDK.NetworkManager.NetworkManager, networkObserver);
      for (const networkManager of observedManagers) {
        networkManager.removeEventListener(SDK.NetworkManager.Events.RequestFinished, onRequestFinished);
      }
      observedManagers.clear();
      multitargetNetworkManager.requestConditions.clear();
      multitargetNetworkManager.requestConditions.conditionsEnabled = false;
      await multitargetNetworkManager.requestConditions.conditionsAppliedForTest();
      childTargetManager[Symbol.dispose]();
    }
  });
});

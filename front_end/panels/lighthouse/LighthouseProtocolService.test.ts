// Copyright 2022 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Platform from '../../core/platform/platform.js';
import type * as ProtocolClient from '../../core/protocol_client/protocol_client.js';
import * as SDK from '../../core/sdk/sdk.js';
import type * as Protocol from '../../generated/protocol.js';
import * as LiveMetrics from '../../models/live-metrics/live-metrics.js';
import {createTarget} from '../../testing/EnvironmentHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {MockCDPConnection} from '../../testing/MockCDPConnection.js';

import type * as LighthouseModule from './lighthouse.js';

const {urlString} = Platform.DevToolsPath;

describe('LighthouseProtocolService', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  // eslint-disable-next-line @typescript-eslint/naming-convention
  let Lighthouse: typeof LighthouseModule;
  let primaryTarget: SDK.Target.Target;
  let rootTarget: SDK.Target.Target;
  let suspendAllTargets: sinon.SinonStub;
  let resumeAllTargets: sinon.SinonStub;
  let connection: MockCDPConnection;

  beforeEach(async () => {
    Lighthouse = await import('./lighthouse.js');
    connection = new MockCDPConnection();
    rootTarget = createTarget({type: SDK.Target.Type.TAB, connection});
    createTarget({parentTarget: rootTarget, subtype: 'prerender'});
    primaryTarget = createTarget({parentTarget: rootTarget});

    const targetManager = SDK.TargetManager.TargetManager.instance();

    suspendAllTargets = sinon.stub(targetManager, 'suspendAllTargets').resolves();
    resumeAllTargets = sinon.stub(targetManager, 'resumeAllTargets').resolves();
    SDK.ChildTargetManager.ChildTargetManager.install();
    const childTargetManager = primaryTarget.model(SDK.ChildTargetManager.ChildTargetManager);
    assert.exists(childTargetManager);

    sinon.stub(childTargetManager, 'getParentTargetId').resolves(primaryTarget.targetInfo()?.targetId);
    if (rootTarget !== primaryTarget) {
      const rootChildTargetManager = rootTarget.model(SDK.ChildTargetManager.ChildTargetManager);
      assert.exists(rootChildTargetManager);
      sinon.stub(rootChildTargetManager, 'getParentTargetId').resolves(rootTarget.targetInfo()?.targetId);
    }
  });

  it('suspends all targets', async () => {
    const service = new Lighthouse.LighthouseProtocolService.ProtocolService();
    await service.attach(urlString`https://example.com/page`);
    sinon.assert.calledOnce(suspendAllTargets);
  });

  it('attaches to to the root target', async () => {
    const attachedToTargetStub = sinon.stub().returns({});
    connection.setSuccessHandler('Target.attachToTarget', attachedToTargetStub);
    const service = new Lighthouse.LighthouseProtocolService.ProtocolService();

    await service.attach(urlString`https://example.com/page`);

    sinon.assert.calledOnce(attachedToTargetStub);
    sinon.assert.calledWith(attachedToTargetStub, {targetId: rootTarget.targetInfo()?.targetId, flatten: true});
  });

  it('resumes all targets', async () => {
    const service = new Lighthouse.LighthouseProtocolService.ProtocolService();
    await service.attach(urlString`https://example.com/page`);
    await service.detach();
    sinon.assert.calledOnce(resumeAllTargets);
  });

  it('disables live metrics on attach and re-enables on detach', async () => {
    const liveMetrics = LiveMetrics.LiveMetrics.instance();
    const disableStub = sinon.stub(liveMetrics, 'disable').resolves();
    const enableStub = sinon.stub(liveMetrics, 'enable').resolves();

    const service = new Lighthouse.LighthouseProtocolService.ProtocolService();
    await service.attach(urlString`https://example.com/page`);
    sinon.assert.calledOnce(disableStub);
    sinon.assert.notCalled(enableStub);

    await service.detach();
    sinon.assert.calledOnce(enableStub);
  });

  it('rejects pending requests when detached', async () => {
    // Mock Worker to avoid starting a real Lighthouse worker.
    const mockWorker = new EventTarget() as unknown as Worker;
    mockWorker.postMessage = sinon.stub() as unknown as typeof mockWorker.postMessage;
    mockWorker.terminate = sinon.stub() as unknown as typeof mockWorker.terminate;
    const workerStub = sinon.stub(globalThis, 'Worker').returns(mockWorker);

    try {
      connection.setSuccessHandler('Target.attachToTarget',
                                   () => ({sessionId: 'mock-session-id' as Protocol.Target.SessionID}));
      const service = new Lighthouse.LighthouseProtocolService.ProtocolService();
      await service.attach(urlString`https://example.com/page`);

      // Start a request. It will wait for the worker to be ready.
      const requestPromise = service.startTimespan({
        inspectedURL: urlString`https://example.com`,
        categoryIDs: ['performance'],
        flags: {formFactor: 'mobile', mode: 'timespan'},
      });

      // Simulate worker becoming ready.
      mockWorker.dispatchEvent(new MessageEvent('message', {data: 'workerReady'}));
      await service.ensureWorkerExists();
      // Now the request is sent to the worker and waiting for a
      // response.
      // We detach the service before the worker responds.
      await service.detach();

      // The request should be rejected with CancelledError.
      let error: Error|undefined;
      try {
        await requestPromise;
      } catch (err) {
        error = err as Error;
      }

      assert.exists(error);
      assert.instanceOf(error, Lighthouse.LighthouseProtocolService.CancelledError);
      assert.strictEqual(error.message, 'Lighthouse run cancelled');
    } finally {
      workerStub.restore();
    }
  });

  it('rejects requests that are still waiting for the worker when detached', async () => {
    // Mock Worker to avoid starting a real Lighthouse worker.
    const mockWorker = new EventTarget() as unknown as Worker;
    mockWorker.postMessage = sinon.stub() as unknown as typeof mockWorker.postMessage;
    mockWorker.terminate = sinon.stub() as unknown as typeof mockWorker.terminate;
    sinon.stub(globalThis, 'Worker').returns(mockWorker);

    connection.setSuccessHandler('Target.attachToTarget',
                                 () => ({sessionId: 'mock-session-id' as Protocol.Target.SessionID}));
    const service = new Lighthouse.LighthouseProtocolService.ProtocolService();
    await service.attach(urlString`https://example.com/page`);

    // Start collecting results. The request waits for the worker to report that it is ready.
    const requestOutcome = service
                               .collectLighthouseResults({
                                 inspectedURL: urlString`https://example.com`,
                                 categoryIDs: ['accessibility'],
                                 flags: {formFactor: 'mobile', mode: 'snapshot'},
                               })
                               .then(() => 'resolved', (err: unknown) => err);

    // The user cancels while the worker is still loading.
    const detachPromise = service.detach();
    mockWorker.dispatchEvent(new MessageEvent('message', {data: 'workerReady'}));
    await detachPromise;

    const outcome = await requestOutcome;

    assert.instanceOf(outcome, Lighthouse.LighthouseProtocolService.CancelledError);
  });

  it('auto-accepts same-origin dialogs and blocks cross-origin dialogs', async () => {
    const consoleWarnStub = sinon.stub(console, 'warn');
    sinon.stub(primaryTarget, 'inspectedURL').returns(urlString`https://example.com/page`);
    const service = new Lighthouse.LighthouseProtocolService.ProtocolService();
    await service.attach(urlString`https://example.com/page`);

    const resourceTreeModel = primaryTarget.model(SDK.ResourceTreeModel.ResourceTreeModel);
    assert.exists(resourceTreeModel);

    const pageAgent = primaryTarget.pageAgent();
    const handleDialogStub = sinon.stub(pageAgent, 'invoke_handleJavaScriptDialog');

    // Same origin
    resourceTreeModel.dispatchEventToListeners(SDK.ResourceTreeModel.Events.JavaScriptDialogOpening, {
      url: urlString`https://example.com/another-page`,
      message: 'test',
      type: 'alert',
      hasBrowserHandler: true,
    } as unknown as Protocol.Page.JavascriptDialogOpeningEvent);

    sinon.assert.calledOnce(handleDialogStub);

    // Cross origin
    handleDialogStub.resetHistory();
    resourceTreeModel.dispatchEventToListeners(SDK.ResourceTreeModel.Events.JavaScriptDialogOpening, {
      url: urlString`https://attacker.com/page`,
      message: 'test',
      type: 'alert',
      hasBrowserHandler: true,
    } as unknown as Protocol.Page.JavascriptDialogOpeningEvent);

    sinon.assert.notCalled(handleDialogStub);
    sinon.assert.calledWith(consoleWarnStub,
                            sinon.match(/Lighthouse auto-accept for dialog on https:\/\/attacker\.com\/page blocked/));
  });

  it('forwards configForTesting to the worker', async () => {
    const mockWorker = new EventTarget() as unknown as Worker;
    const workerPostMessage = sinon.stub();
    mockWorker.postMessage = workerPostMessage as unknown as typeof mockWorker.postMessage;
    mockWorker.terminate = sinon.stub() as unknown as typeof mockWorker.terminate;
    sinon.stub(globalThis, 'Worker').returns(mockWorker);

    connection.setSuccessHandler('Target.attachToTarget',
                                 () => ({sessionId: 'mock-session-id' as Protocol.Target.SessionID}));
    const service = new Lighthouse.LighthouseProtocolService.ProtocolService();
    const controller = new Lighthouse.LighthouseController.LighthouseController(service);
    await service.attach(urlString`https://example.com/page`);

    const customConfig = {extends: 'lighthouse:default', settings: {onlyAudits: ['first-contentful-paint']}};
    controller.setConfigForTesting(customConfig);

    const workerReady = service.ensureWorkerExists();
    mockWorker.dispatchEvent(new MessageEvent('message', {data: 'workerReady'}));
    await workerReady;

    const startPromise = service.startTimespan({
      inspectedURL: urlString`https://example.com`,
      categoryIDs: ['performance'],
      flags: {formFactor: 'mobile', mode: 'timespan'},
    });
    await service.ensureWorkerExists();
    const startMessage = workerPostMessage.lastCall.args[0];
    assert.strictEqual(startMessage.action, 'startTimespan');
    assert.deepEqual(startMessage.args.config, customConfig);
    mockWorker.dispatchEvent(new MessageEvent('message', {data: {id: startMessage.id, result: {}}}));
    await startPromise;

    const collectPromise = service.collectLighthouseResults({
      inspectedURL: urlString`https://example.com`,
      categoryIDs: ['performance'],
      flags: {formFactor: 'mobile', mode: 'navigation'},
    });
    await service.ensureWorkerExists();
    const collectMessage = workerPostMessage.lastCall.args[0];
    assert.strictEqual(collectMessage.action, 'navigation');
    assert.deepEqual(collectMessage.args.config, customConfig);
    mockWorker.dispatchEvent(new MessageEvent('message', {data: {id: collectMessage.id, result: {}}}));
    await collectPromise;
  });

  describe('worker protocol proxying', () => {
    const MAIN_SESSION_ID = 'LH_MAIN_SESSION' as Protocol.Target.SessionID;
    const CHILD_SESSION_ID = 'LH_CHILD_SESSION' as Protocol.Target.SessionID;
    const OTHER_SESSION_ID = 'OTHER_SESSION' as Protocol.Target.SessionID;

    let connection: MockCDPConnection;
    let connectionSend: sinon.SinonStub;
    let workerPostMessage: sinon.SinonStub;
    let mockWorker: Worker;
    let service: LighthouseModule.LighthouseProtocolService.ProtocolService;

    function workerSend(payload: {id: number, method: string, params?: object, sessionId?: string}): void {
      mockWorker.dispatchEvent(new MessageEvent('message', {
        data: {action: 'sendProtocolMessage', args: {message: JSON.stringify(payload)}},
      }));
    }

    function attachedToTargetEvent(outerSessionId: string, innerSessionId: string):
        ProtocolClient.CDPConnection.CDPEvent<'Target.attachedToTarget'> {
      return {
        method: 'Target.attachedToTarget',
        params: {
          sessionId: innerSessionId as Protocol.Target.SessionID,
          targetInfo: {
            targetId: 'x' as Protocol.Target.TargetID,
            type: 'page',
            title: '',
            url: 'http://example.com/',
            attached: true,
            canAccessOpener: false,
          },
          waitingForDebugger: true,
        },
        sessionId: outerSessionId,
      };
    }

    beforeEach(async () => {
      mockWorker = new EventTarget() as unknown as Worker;
      workerPostMessage = sinon.stub();
      mockWorker.postMessage = workerPostMessage as unknown as typeof mockWorker.postMessage;
      mockWorker.terminate = sinon.stub() as unknown as typeof mockWorker.terminate;
      sinon.stub(globalThis, 'Worker').returns(mockWorker);

      const router = rootTarget.router();
      assert.exists(router);
      connection = router.connection as MockCDPConnection;

      connection.setSuccessHandler('Target.attachToTarget', () => ({sessionId: MAIN_SESSION_ID}));

      service = new Lighthouse.LighthouseProtocolService.ProtocolService();
      await service.attach(urlString`https://example.com/page`);

      connectionSend = sinon.stub(connection, 'send').resolves({result: {}});

      // Ensure the worker promise is resolved so that send() does not queue.
      const workerReady = service.ensureWorkerExists();
      mockWorker.dispatchEvent(new MessageEvent('message', {data: 'workerReady'}));
      await workerReady;
      workerPostMessage.resetHistory();
    });

    it('only relays worker commands targeting sessions created for the run', () => {
      workerSend({id: 1, method: 'Runtime.enable', sessionId: MAIN_SESSION_ID});
      sinon.assert.calledOnceWithExactly(connectionSend, 'Runtime.enable', undefined, MAIN_SESSION_ID);

      connectionSend.resetHistory();
      workerSend({id: 2, method: 'Target.setAutoAttach', params: {autoAttach: true}});
      workerSend({id: 3, method: 'Target.setAutoAttach', params: {autoAttach: true}, sessionId: ''});
      workerSend({id: 4, method: 'Runtime.enable', sessionId: OTHER_SESSION_ID});
      sinon.assert.notCalled(connectionSend);
    });

    it('relays worker commands targeting auto-attached child sessions', () => {
      service.onEvent(attachedToTargetEvent(MAIN_SESSION_ID, CHILD_SESSION_ID));

      workerSend({id: 1, method: 'Runtime.enable', sessionId: CHILD_SESSION_ID});
      sinon.assert.calledOnceWithExactly(connectionSend, 'Runtime.enable', undefined, CHILD_SESSION_ID);

      connectionSend.resetHistory();
      service.onEvent({
        method: 'Target.detachedFromTarget',
        params: {sessionId: CHILD_SESSION_ID, targetId: 'x' as Protocol.Target.TargetID},
        sessionId: MAIN_SESSION_ID,
      });
      workerSend({id: 2, method: 'Runtime.enable', sessionId: CHILD_SESSION_ID});
      sinon.assert.notCalled(connectionSend);
    });

    it('does not adopt empty child session ids from attachedToTarget', () => {
      service.onEvent(attachedToTargetEvent(MAIN_SESSION_ID, ''));
      workerSend({id: 1, method: 'Target.setAutoAttach', sessionId: ''});
      workerSend({id: 2, method: 'Target.setAutoAttach'});
      sinon.assert.notCalled(connectionSend);
    });

    it('only forwards events from sessions created for the run', async () => {
      service.onEvent({method: 'Runtime.executionContextsCleared', params: undefined, sessionId: MAIN_SESSION_ID} as
                      ProtocolClient.CDPConnection.CDPEvent<'Runtime.executionContextsCleared'>);
      service.onEvent({method: 'Runtime.executionContextsCleared', params: undefined, sessionId: OTHER_SESSION_ID} as
                      ProtocolClient.CDPConnection.CDPEvent<'Runtime.executionContextsCleared'>);
      service.onEvent(attachedToTargetEvent(OTHER_SESSION_ID, CHILD_SESSION_ID));
      // Forwarded events are posted once the worker promise resolves.
      await service.ensureWorkerExists();

      const forwarded = workerPostMessage.getCalls()
                            .map(call => call.args[0])
                            .filter(message => message.action === 'dispatchProtocolMessage');
      assert.lengthOf(forwarded, 1);
      assert.strictEqual(forwarded[0].args.message.sessionId, MAIN_SESSION_ID);

      // Child session ids introduced by events on unrelated sessions are not adopted.
      workerSend({id: 1, method: 'Runtime.enable', sessionId: CHILD_SESSION_ID});
      sinon.assert.notCalled(connectionSend);
    });
  });
});

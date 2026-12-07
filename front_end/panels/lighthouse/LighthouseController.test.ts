// Copyright 2022 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import type * as Protocol from '../../generated/protocol.js';
import * as LighthouseModel from '../../models/lighthouse/lighthouse.js';
import {createTarget} from '../../testing/EnvironmentHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import * as SettingsUI from '../../ui/settings/settings.js';

import type * as LighthouseModule from './lighthouse.js';

function createCategory(id: string): LighthouseModel.ReporterTypes.CategoryJSON {
  return {
    title: '',
    id,
    score: null,
    manualDescription: '',
    auditRefs: [],
  };
}

function createRunnerResult(): LighthouseModel.ReporterTypes.RunnerResult {
  return {
    lhr: {
      lighthouseVersion: '',
      userAgent: '',
      fetchTime: '',
      timing: {total: 0},
      finalDisplayedUrl: '',
      artifacts: {Trace: {traceEvents: []}},
      audits: {},
      categories: {
        performance: createCategory('performance'),
        accessibility: createCategory('accessibility'),
        'best-practices': createCategory('best-practices'),
        seo: createCategory('seo'),
        'agentic-browsing': createCategory('agentic-browsing'),
      },
      categoryGroups: {},
    },
    artifacts: {
      Trace: {traceEvents: []},
      settings: {throttlingMethod: 'simulate'},
    },
    report: '',
    stack: '',
    fatal: false,
  };
}

describe('LighthouseController', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  // eslint-disable-next-line @typescript-eslint/naming-convention
  let Lighthouse: typeof LighthouseModule;
  let target: SDK.Target.Target;

  beforeEach(async function() {
    if (this.timeout() > 0) {
      this.timeout(45_000);
    }
    Lighthouse = await import('./lighthouse.js');
    Lighthouse.LighthouseController.clearSettingsCacheForTest();
    const tabTarget = createTarget({type: SDK.Target.Type.TAB});
    createTarget({parentTarget: tabTarget, subtype: 'prerender'});
    target = createTarget({parentTarget: tabTarget});
  });

  afterEach(() => {
    LighthouseModel.ReportOriginTracker.ReportOriginTracker.removeInstance();
  });

  it('updates page auditability on service worker registraion', async () => {
    const controller = new Lighthouse.LighthouseController.LighthouseController(
        sinon.createStubInstance(Lighthouse.LighthouseProtocolService.ProtocolService));
    const serviceWorkerManager = target.model(SDK.ServiceWorkerManager.ServiceWorkerManager);
    assert.exists(serviceWorkerManager);
    const pageAuditabilityChange = controller.once(Lighthouse.LighthouseController.Events.PageAuditabilityChanged);
    serviceWorkerManager.dispatchEventToListeners(SDK.ServiceWorkerManager.Events.REGISTRATION_UPDATED,
                                                  {} as SDK.ServiceWorkerManager.ServiceWorkerRegistration);
    await pageAuditabilityChange;
  });

  it('uses mode override', async () => {
    const protocolService = sinon.createStubInstance(Lighthouse.LighthouseProtocolService.ProtocolService);
    const controller = new Lighthouse.LighthouseController.LighthouseController(protocolService);

    await controller.startLighthouse({mode: 'snapshot'});

    const flags = controller.getCurrentRun()?.flags;
    assert.strictEqual(flags?.mode, 'snapshot');
  });

  describe('getCategoryIDs', () => {
    it('returns categories matching user settings when isAIControlled is not set', () => {
      const protocolService = sinon.createStubInstance(Lighthouse.LighthouseProtocolService.ProtocolService);
      const controller = new Lighthouse.LighthouseController.LighthouseController(protocolService);

      Common.Settings.Settings.instance().resolve(SettingsUI.LighthouseSettings.catSeoSettingDescriptor).set(false);
      Common.Settings.Settings.instance().resolve(SettingsUI.LighthouseSettings.catPerfSettingDescriptor).set(true);

      const categories = controller.getCategoryIDs();
      assert.isFalse(categories.includes('seo'));
      assert.isTrue(categories.includes('performance'));
    });

    it('returns all supported categories for navigation mode when isAIControlled is true regardless of settings',
       () => {
         const protocolService = sinon.createStubInstance(Lighthouse.LighthouseProtocolService.ProtocolService);
         const controller = new Lighthouse.LighthouseController.LighthouseController(protocolService);

         Common.Settings.Settings.instance().resolve(SettingsUI.LighthouseSettings.catSeoSettingDescriptor).set(false);
         Common.Settings.Settings.instance().resolve(SettingsUI.LighthouseSettings.catPerfSettingDescriptor).set(false);

         const categoriesNoAI = controller.getCategoryIDs({isAIControlled: false, mode: 'navigation'});
         assert.deepEqual(categoriesNoAI, ['accessibility', 'best-practices']);

         // AI-controlled runs intentionally exclude the experimental 'agentic-browsing' category.
         const categoriesWithAi = controller.getCategoryIDs({isAIControlled: true, mode: 'navigation'});
         assert.deepEqual(categoriesWithAi, ['performance', 'accessibility', 'best-practices', 'seo']);
       });

    it('returns all supported categories for snapshot mode when isAIControlled is true', () => {
      const protocolService = sinon.createStubInstance(Lighthouse.LighthouseProtocolService.ProtocolService);
      const controller = new Lighthouse.LighthouseController.LighthouseController(protocolService);

      const categories = controller.getCategoryIDs({isAIControlled: true, mode: 'snapshot'});
      assert.deepEqual(categories, ['performance', 'accessibility', 'best-practices', 'seo']);
    });

    it('returns only timespan-supported categories for timespan mode when isAIControlled is true', () => {
      const protocolService = sinon.createStubInstance(Lighthouse.LighthouseProtocolService.ProtocolService);
      const controller = new Lighthouse.LighthouseController.LighthouseController(protocolService);

      const categories = controller.getCategoryIDs({isAIControlled: true, mode: 'timespan'});
      assert.deepEqual(categories, ['performance', 'best-practices']);
    });
  });

  describe('startLighthouse with overrides', () => {
    it('resolves mode-supported categories when isAIControlled is true in timespan mode', async () => {
      const protocolService = sinon.createStubInstance(Lighthouse.LighthouseProtocolService.ProtocolService);
      const controller = new Lighthouse.LighthouseController.LighthouseController(protocolService);

      await controller.startLighthouse({isAIControlled: true, mode: 'timespan'});
      assert.deepEqual(controller.getCurrentRun()?.categoryIDs, ['performance', 'best-practices']);
    });

    it('resolves mode-supported categories when isAIControlled is true in snapshot mode', async () => {
      const protocolService = sinon.createStubInstance(Lighthouse.LighthouseProtocolService.ProtocolService);
      const controller = new Lighthouse.LighthouseController.LighthouseController(protocolService);

      await controller.startLighthouse({isAIControlled: true, mode: 'snapshot'});
      assert.deepEqual(
          controller.getCurrentRun()?.categoryIDs,
          ['performance', 'accessibility', 'best-practices', 'seo'],
      );
    });

    it('uses explicit categoryIds override when provided even in AI mode', async () => {
      const protocolService = sinon.createStubInstance(Lighthouse.LighthouseProtocolService.ProtocolService);
      const controller = new Lighthouse.LighthouseController.LighthouseController(protocolService);

      await controller.startLighthouse({isAIControlled: true, categoryIds: ['accessibility']});
      assert.deepEqual(controller.getCurrentRun()?.categoryIDs, ['accessibility']);
    });
  });

  describe('error recovery', () => {
    it('rejects startLighthouse when the run fails to start, and starts the next run', async () => {
      const protocolService = sinon.createStubInstance(Lighthouse.LighthouseProtocolService.ProtocolService);
      protocolService.attach.onFirstCall().rejects(new Error('attach failed'));
      const controller = new Lighthouse.LighthouseController.LighthouseController(protocolService);

      const startError = await controller.startLighthouse({mode: 'snapshot'}).then(() => null, (err: unknown) => err);
      assert.instanceOf(startError, Error);
      assert.strictEqual(startError.message, 'attach failed');

      await controller.startLighthouse({mode: 'snapshot'});
      assert.exists(controller.getCurrentRun());
    });

    it('resolves cancelLighthouse after a run failed to start', async () => {
      const protocolService = sinon.createStubInstance(Lighthouse.LighthouseProtocolService.ProtocolService);
      protocolService.attach.rejects(new Error('attach failed'));
      const controller = new Lighthouse.LighthouseController.LighthouseController(protocolService);

      const startError = await controller.startLighthouse({mode: 'snapshot'}).then(() => null, (err: unknown) => err);
      assert.instanceOf(startError, Error);

      // Resolves instead of hanging until the test times out.
      await controller.cancelLighthouse();
    });
  });

  describe('CPU throttling isolation', () => {
    it('resets CPU throttling during a run and restores it on completion', async () => {
      const cpuThrottlingManager = SDK.CPUThrottlingManager.CPUThrottlingManager.instance();
      cpuThrottlingManager.setCPUThrottlingRate(4);

      let rateDuringAttach: number|undefined;
      let rateDuringDetach: number|undefined;
      const protocolService = sinon.createStubInstance(Lighthouse.LighthouseProtocolService.ProtocolService);
      protocolService.attach.callsFake(async () => {
        rateDuringAttach = cpuThrottlingManager.cpuThrottlingRate();
      });
      protocolService.detach.callsFake(async () => {
        rateDuringDetach = cpuThrottlingManager.cpuThrottlingRate();
      });
      protocolService.collectLighthouseResults.resolves(createRunnerResult());
      const controller = new Lighthouse.LighthouseController.LighthouseController(protocolService);

      await controller.startLighthouse({mode: 'snapshot'});
      assert.strictEqual(rateDuringAttach, 1);
      assert.strictEqual(cpuThrottlingManager.cpuThrottlingRate(), 1);

      await controller.collectLighthouseResults();
      assert.strictEqual(rateDuringDetach, 1);
      assert.strictEqual(cpuThrottlingManager.cpuThrottlingRate(), 4);
    });

    it('restores CPU throttling when a run is cancelled', async () => {
      const cpuThrottlingManager = SDK.CPUThrottlingManager.CPUThrottlingManager.instance();
      cpuThrottlingManager.setCPUThrottlingRate(4);

      const protocolService = sinon.createStubInstance(Lighthouse.LighthouseProtocolService.ProtocolService);
      const controller = new Lighthouse.LighthouseController.LighthouseController(protocolService);

      await controller.startLighthouse({mode: 'snapshot'});
      assert.strictEqual(cpuThrottlingManager.cpuThrottlingRate(), 1);

      await controller.cancelLighthouse();
      assert.strictEqual(cpuThrottlingManager.cpuThrottlingRate(), 4);
    });
  });

  describe('browser-authoritative report origin provenance', () => {
    function stubNavigationHistoryResponse(url: string): Protocol.Page.GetNavigationHistoryResponse {
      return {
        currentIndex: 0,
        entries: [{url}],
        getError: () => undefined,
      } as unknown as Protocol.Page.GetNavigationHistoryResponse;
    }

    function attachMainFrame(
        resourceTreeModel: SDK.ResourceTreeModel.ResourceTreeModel,
        url: string,
        securityOrigin: string,
        ): SDK.ResourceTreeModel.ResourceTreeFrame {
      const mainFrame = resourceTreeModel.frameAttached('main-frame' as Protocol.Page.FrameId, null);
      assert.exists(mainFrame);
      mainFrame.navigate({
        id: 'main-frame' as Protocol.Page.FrameId,
        loaderId: 'loader-1' as Protocol.Network.LoaderId,
        url,
        domainAndRegistry: '',
        securityOrigin,
        mimeType: 'text/html',
        secureContextType: 'Secure' as Protocol.Page.SecureContextType,
        crossOriginIsolatedContextType: 'NotIsolated' as Protocol.Page.CrossOriginIsolatedContextType,
        gatedAPIFeatures: [],
      });
      return mainFrame;
    }

    it('records verified live origin across navigation, snapshot, and timespan modes even if inspectedURL is spoofed',
       async () => {
         const tracker = LighthouseModel.ReportOriginTracker.ReportOriginTracker.instance({forceNew: true});
         const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
         assert.exists(resourceTreeModel);
         attachMainFrame(resourceTreeModel, 'https://attacker.example/start', 'https://attacker.example');
         sinon.stub(resourceTreeModel, 'navigate').resolves();
         sinon.stub(target.storageAgent(), 'invoke_getStorageKey').resolves({
           storageKey: 'https://attacker.example/' as Protocol.Storage.SerializedStorageKey,
           getError: () => undefined,
         } as Protocol.Storage.GetStorageKeyResponse);
         const navHistoryStub = sinon.stub(target.pageAgent(), 'invoke_getNavigationHistory');

         for (const mode of ['navigation', 'snapshot', 'timespan'] as const) {
           navHistoryStub.reset();
           navHistoryStub.onFirstCall().resolves(stubNavigationHistoryResponse('https://attacker.example/start'));
           navHistoryStub.onSecondCall().resolves(stubNavigationHistoryResponse('https://attacker.example/end'));
           target.setInspectedURL(Platform.DevToolsPath.urlString`https://victim.example/`);

           const runnerResult = createRunnerResult();
           const protocolService = sinon.createStubInstance(Lighthouse.LighthouseProtocolService.ProtocolService);
           protocolService.collectLighthouseResults.resolves(runnerResult);
           const controller = new Lighthouse.LighthouseController.LighthouseController(protocolService);

           await controller.startLighthouse({mode});
           await controller.collectLighthouseResults();

           const verifiedOrigin = tracker.getVerifiedOrigin(runnerResult.lhr);
           assert.exists(verifiedOrigin);
           assert.isFalse(verifiedOrigin.isOpaque());
           assert.isTrue(
               verifiedOrigin.isSameOriginWith(SDK.SecurityOrigin.SecurityOrigin.create('https://attacker.example')));
           assert.isFalse(
               verifiedOrigin.isSameOriginWith(SDK.SecurityOrigin.SecurityOrigin.create('https://victim.example')));
         }
       });

    it('records a unique opaque origin when the page navigates cross-origin during the run', async () => {
      const tracker = LighthouseModel.ReportOriginTracker.ReportOriginTracker.instance({forceNew: true});
      const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
      assert.exists(resourceTreeModel);
      attachMainFrame(resourceTreeModel, 'https://attacker.example/', 'https://attacker.example');
      const navigateStub = sinon.stub(resourceTreeModel, 'navigate').resolves();
      const storageKeyStub = sinon.stub(target.storageAgent(), 'invoke_getStorageKey');
      storageKeyStub.onFirstCall().resolves({
        storageKey: 'https://attacker.example/' as Protocol.Storage.SerializedStorageKey,
        getError: () => undefined,
      } as Protocol.Storage.GetStorageKeyResponse);
      storageKeyStub.onSecondCall().resolves({
        storageKey: 'https://victim.example/' as Protocol.Storage.SerializedStorageKey,
        getError: () => undefined,
      } as Protocol.Storage.GetStorageKeyResponse);
      const navHistoryStub = sinon.stub(target.pageAgent(), 'invoke_getNavigationHistory');
      navHistoryStub.onFirstCall().resolves(stubNavigationHistoryResponse('https://attacker.example/'));
      navHistoryStub.onSecondCall().callsFake(async () => {
        // End origin must be sampled before cancel() reloads inspectedURL.
        sinon.assert.notCalled(navigateStub);
        return stubNavigationHistoryResponse('https://victim.example/');
      });

      const runnerResult = createRunnerResult();
      const protocolService = sinon.createStubInstance(Lighthouse.LighthouseProtocolService.ProtocolService);
      protocolService.collectLighthouseResults.resolves(runnerResult);
      const controller = new Lighthouse.LighthouseController.LighthouseController(protocolService);

      await controller.startLighthouse({mode: 'navigation'});
      await controller.collectLighthouseResults();

      sinon.assert.calledOnce(navigateStub);
      const verifiedOrigin = tracker.getVerifiedOrigin(runnerResult.lhr);
      assert.exists(verifiedOrigin);
      assert.isTrue(verifiedOrigin.isOpaque());
    });

    it('records a unique opaque origin when mainFrame is absent', async () => {
      const tracker = LighthouseModel.ReportOriginTracker.ReportOriginTracker.instance({forceNew: true});
      sinon.stub(target.pageAgent(), 'invoke_getNavigationHistory')
          .resolves(stubNavigationHistoryResponse('https://example.com/page'));

      const runnerResult = createRunnerResult();
      const protocolService = sinon.createStubInstance(Lighthouse.LighthouseProtocolService.ProtocolService);
      protocolService.collectLighthouseResults.resolves(runnerResult);
      const controller = new Lighthouse.LighthouseController.LighthouseController(protocolService);

      await controller.startLighthouse({mode: 'snapshot'});
      await controller.collectLighthouseResults();

      const verifiedOrigin = tracker.getVerifiedOrigin(runnerResult.lhr);
      assert.exists(verifiedOrigin);
      assert.isTrue(verifiedOrigin.isOpaque());
    });

    it('records a unique opaque origin when navigation history is unavailable, redacted, or out of bounds',
       async () => {
         const tracker = LighthouseModel.ReportOriginTracker.ReportOriginTracker.instance({forceNew: true});
         target.setInspectedURL(Platform.DevToolsPath.urlString`https://victim.example/`);

         const failureResponses = [
           {
             currentIndex: 0,
             entries: [],
             getError: () => 'Page.getNavigationHistory failed',
           },
           {
             currentIndex: 0,
             entries: [{url: ''}],
             getError: () => undefined,
           },
           {
             currentIndex: 2,
             entries: [{url: 'https://victim.example/'}],
             getError: () => undefined,
           },
           {
             currentIndex: -1,
             entries: [{url: 'https://victim.example/'}],
             getError: () => undefined,
           },
         ] as unknown as Protocol.Page.GetNavigationHistoryResponse[];

         const navHistoryStub = sinon.stub(target.pageAgent(), 'invoke_getNavigationHistory');
         for (const response of failureResponses) {
           navHistoryStub.reset();
           navHistoryStub.resolves(response);

           const runnerResult = createRunnerResult();
           const protocolService = sinon.createStubInstance(Lighthouse.LighthouseProtocolService.ProtocolService);
           protocolService.collectLighthouseResults.resolves(runnerResult);
           const controller = new Lighthouse.LighthouseController.LighthouseController(protocolService);

           await controller.startLighthouse({mode: 'snapshot'});
           await controller.collectLighthouseResults();

           const verifiedOrigin = tracker.getVerifiedOrigin(runnerResult.lhr);
           assert.exists(verifiedOrigin);
           assert.isTrue(verifiedOrigin.isOpaque());
         }
       });

    it('records a unique opaque origin for a CSP-sandboxed mainFrame with an opaque securityOrigin', async () => {
      const tracker = LighthouseModel.ReportOriginTracker.ReportOriginTracker.instance({forceNew: true});
      const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
      assert.exists(resourceTreeModel);
      const mainFrame = resourceTreeModel.frameAttached('main-frame' as Protocol.Page.FrameId, null);
      assert.exists(mainFrame);
      mainFrame.navigate({
        id: 'main-frame' as Protocol.Page.FrameId,
        loaderId: 'loader-1' as Protocol.Network.LoaderId,
        url: 'https://sandboxed.example/page',
        domainAndRegistry: 'sandboxed.example',
        securityOrigin: 'null',
        mimeType: 'text/html',
        secureContextType: 'Secure' as Protocol.Page.SecureContextType,
        crossOriginIsolatedContextType: 'NotIsolated' as Protocol.Page.CrossOriginIsolatedContextType,
        gatedAPIFeatures: [],
      });
      sinon.stub(target.pageAgent(), 'invoke_getNavigationHistory')
          .resolves(stubNavigationHistoryResponse('https://sandboxed.example/page'));

      const runnerResult = createRunnerResult();
      const protocolService = sinon.createStubInstance(Lighthouse.LighthouseProtocolService.ProtocolService);
      protocolService.collectLighthouseResults.resolves(runnerResult);
      const controller = new Lighthouse.LighthouseController.LighthouseController(protocolService);

      await controller.startLighthouse({mode: 'snapshot'});
      await controller.collectLighthouseResults();

      const verifiedOrigin = tracker.getVerifiedOrigin(runnerResult.lhr);
      assert.exists(verifiedOrigin);
      assert.isTrue(verifiedOrigin.isOpaque());
      assert.isFalse(verifiedOrigin.isSameOriginWith(mainFrame.securityOrigin()));
    });

    it('verifies browser Storage.getStorageKey and fails closed on opaque or mismatched keys', async () => {
      const tracker = LighthouseModel.ReportOriginTracker.ReportOriginTracker.instance({forceNew: true});
      const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
      assert.exists(resourceTreeModel);
      const mainFrame = resourceTreeModel.frameAttached('main-frame' as Protocol.Page.FrameId, null);
      assert.exists(mainFrame);
      mainFrame.navigate({
        id: 'main-frame' as Protocol.Page.FrameId,
        loaderId: 'loader-1' as Protocol.Network.LoaderId,
        url: 'https://example.com/page',
        domainAndRegistry: 'example.com',
        securityOrigin: 'https://example.com',
        mimeType: 'text/html',
        secureContextType: 'Secure' as Protocol.Page.SecureContextType,
        crossOriginIsolatedContextType: 'NotIsolated' as Protocol.Page.CrossOriginIsolatedContextType,
        gatedAPIFeatures: [],
      });
      sinon.stub(target.pageAgent(), 'invoke_getNavigationHistory')
          .resolves(stubNavigationHistoryResponse('https://example.com/page'));

      const storageKeyStub = sinon.stub(target.storageAgent(), 'invoke_getStorageKey');

      // 1. Browser reports opaque origin via Storage.getStorageKey error (e.g., CSP-sandboxed
      // RFH with spoofed frame event).
      storageKeyStub.resolves({
        storageKey: '' as Protocol.Storage.SerializedStorageKey,
        getError: () => 'Frame corresponds to an opaque origin and its storage key cannot be serialized',
      } as Protocol.Storage.GetStorageKeyResponse);
      const opaqueResult = createRunnerResult();
      const protocolService1 = sinon.createStubInstance(Lighthouse.LighthouseProtocolService.ProtocolService);
      protocolService1.collectLighthouseResults.resolves(opaqueResult);
      const controller1 = new Lighthouse.LighthouseController.LighthouseController(protocolService1);
      await controller1.startLighthouse({mode: 'snapshot'});
      await controller1.collectLighthouseResults();
      assert.isTrue(tracker.getVerifiedOrigin(opaqueResult.lhr)?.isOpaque());

      // 2. Browser reports a cross-origin storage key mismatching navigationHistory.
      storageKeyStub.resolves({
        storageKey: 'https://other.example/' as Protocol.Storage.SerializedStorageKey,
        getError: () => undefined,
      } as Protocol.Storage.GetStorageKeyResponse);
      const mismatchResult = createRunnerResult();
      const protocolService2 = sinon.createStubInstance(Lighthouse.LighthouseProtocolService.ProtocolService);
      protocolService2.collectLighthouseResults.resolves(mismatchResult);
      const controller2 = new Lighthouse.LighthouseController.LighthouseController(protocolService2);
      await controller2.startLighthouse({mode: 'snapshot'});
      await controller2.collectLighthouseResults();
      assert.isTrue(tracker.getVerifiedOrigin(mismatchResult.lhr)?.isOpaque());

      // 3. Browser reports matching non-opaque storage key -> succeeds with live origin.
      storageKeyStub.resolves({
        storageKey: 'https://example.com/' as Protocol.Storage.SerializedStorageKey,
        getError: () => undefined,
      } as Protocol.Storage.GetStorageKeyResponse);
      const validResult = createRunnerResult();
      const protocolService3 = sinon.createStubInstance(Lighthouse.LighthouseProtocolService.ProtocolService);
      protocolService3.collectLighthouseResults.resolves(validResult);
      const controller3 = new Lighthouse.LighthouseController.LighthouseController(protocolService3);
      await controller3.startLighthouse({mode: 'snapshot'});
      await controller3.collectLighthouseResults();
      const verifiedOrigin = tracker.getVerifiedOrigin(validResult.lhr);
      assert.exists(verifiedOrigin);
      assert.isFalse(verifiedOrigin.isOpaque());
      assert.isTrue(verifiedOrigin.isSameOriginWith(SDK.SecurityOrigin.SecurityOrigin.create('https://example.com')));
    });

    it('records the path-scoped file:// origin when CDP reports securityOrigin as file://', async () => {
      const tracker = LighthouseModel.ReportOriginTracker.ReportOriginTracker.instance({forceNew: true});
      const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
      assert.exists(resourceTreeModel);
      const mainFrame = attachMainFrame(resourceTreeModel, 'file:///tmp/page.html', 'file://');
      assert.isTrue(mainFrame.securityOrigin().isOpaque());
      sinon.stub(target.pageAgent(), 'invoke_getNavigationHistory')
          .resolves(stubNavigationHistoryResponse('file:///tmp/page.html'));
      const storageKeyStub = sinon.stub(target.storageAgent(), 'invoke_getStorageKey');

      for (const mode of ['snapshot', 'timespan'] as const) {
        const runnerResult = createRunnerResult();
        const protocolService = sinon.createStubInstance(Lighthouse.LighthouseProtocolService.ProtocolService);
        protocolService.collectLighthouseResults.resolves(runnerResult);
        const controller = new Lighthouse.LighthouseController.LighthouseController(protocolService);

        await controller.startLighthouse({mode});
        await controller.collectLighthouseResults();

        const verifiedOrigin = tracker.getVerifiedOrigin(runnerResult.lhr);
        assert.exists(verifiedOrigin);
        assert.isFalse(verifiedOrigin.isOpaque());
        assert.isTrue(verifiedOrigin.isFile());
        assert.isTrue(
            verifiedOrigin.isSameOriginWith(SDK.SecurityOrigin.SecurityOrigin.create('file:///tmp/page.html')));
      }
      sinon.assert.notCalled(storageKeyStub);
    });
  });
});

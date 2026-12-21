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
import {assertScreenshot, raf, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {createTarget} from '../../testing/EnvironmentHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {createViewFunctionStub} from '../../testing/ViewFunctionHelpers.js';
import * as UI from '../../ui/legacy/legacy.js';
import * as SettingsUI from '../../ui/settings/settings.js';

import type * as LighthouseModule from './lighthouse.js';

const {urlString} = Platform.DevToolsPath;

describe('LighthousePanel', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  // eslint-disable-next-line @typescript-eslint/naming-convention
  let Lighthouse: typeof LighthouseModule;
  let target: SDK.Target.Target;
  let prerenderTarget: SDK.Target.Target;
  let resourceTreeModelNavigate: sinon.SinonStub;
  let protocolService: LighthouseModule.LighthouseProtocolService.ProtocolService;
  let controller: LighthouseModule.LighthouseController.LighthouseController;

  const URL = 'http://example.com';
  const LH_REPORT = {
    lhr: {
      finalDisplayedUrl: URL,
      configSettings: {},
      audits: {},
      categories: {_: {auditRefs: [], id: ''}},
      lighthouseVersion: '',
      userAgent: '',
      fetchTime: 0,
      environment: {benchmarkIndex: 0},
      i18n: {rendererFormattedStrings: {}},
    },
  } as unknown as LighthouseModel.ReporterTypes.RunnerResult;

  beforeEach(async () => {
    Lighthouse = await import('./lighthouse.js');
    Lighthouse.LighthouseController.clearSettingsCacheForTest();
    const tabTarget = createTarget({type: SDK.Target.Type.TAB});
    prerenderTarget = createTarget({parentTarget: tabTarget, subtype: 'prerender'});
    target = createTarget({parentTarget: tabTarget});
    target.setInspectedURL(urlString`${URL}`);
    sinon.stub(target.pageAgent(), 'invoke_getNavigationHistory').resolves({
      currentIndex: 0,
      entries: [{url: URL}],
      getError: () => null,
    } as unknown as Protocol.Page.GetNavigationHistoryResponse);

    const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
    assert.exists(resourceTreeModel);
    const mainFrame = resourceTreeModel.frameAttached('main-frame' as Protocol.Page.FrameId, null);
    assert.exists(mainFrame);
    mainFrame.navigate({
      id: 'main-frame' as Protocol.Page.FrameId,
      loaderId: 'loader-1' as Protocol.Network.LoaderId,
      url: URL,
      domainAndRegistry: 'example.com',
      securityOrigin: URL,
      mimeType: 'text/html',
      secureContextType: 'InsecureScheme' as Protocol.Page.SecureContextType,
      crossOriginIsolatedContextType: 'NotIsolated' as Protocol.Page.CrossOriginIsolatedContextType,
      gatedAPIFeatures: [],
    });
    sinon.stub(target.storageAgent(), 'invoke_getStorageKey').resolves({
      storageKey: `${URL}/` as Protocol.Storage.SerializedStorageKey,
      getError: () => undefined,
    } as Protocol.Storage.GetStorageKeyResponse);
    resourceTreeModelNavigate = sinon.stub(resourceTreeModel, 'navigate').resolves();

    protocolService = new Lighthouse.LighthouseProtocolService.ProtocolService();
    sinon.stub(protocolService, 'attach').resolves();
    sinon.stub(protocolService, 'detach').resolves();
    sinon.stub(protocolService, 'collectLighthouseResults').resolves(LH_REPORT);

    controller = new Lighthouse.LighthouseController.LighthouseController(protocolService);
    sinon.stub(controller, 'getFlags').returns({formFactor: 'desktop', mode: 'navigation'});
  });

  afterEach(async () => {
    for (const activeTarget of SDK.TargetManager.TargetManager.instance().targets()) {
      activeTarget.dispose('afterEach');
    }
    await UI.Widget.Widget.allUpdatesComplete;
    LighthouseModel.ReportOriginTracker.ReportOriginTracker.removeInstance();
  });

  it('restores the original URL when done', async () => {
    const instance = Lighthouse.LighthousePanel.LighthousePanel.instance({forceNew: true, protocolService, controller});
    void instance.handleCompleteRun();

    await new Promise<void>(resolve => resourceTreeModelNavigate.withArgs(URL).callsFake(() => {
      resolve();
      return Promise.resolve();
    }));
  });

  it('stores the report in the UI Context when done', async () => {
    const context = UI.Context.Context.instance();
    const instance = Lighthouse.LighthousePanel.LighthousePanel.instance({forceNew: true, protocolService, controller});
    assert.isNull(context.flavor(LighthouseModel.ReporterTypes.ActiveLighthouseReport));
    await instance.handleCompleteRun();
    assert.instanceOf(context.flavor(LighthouseModel.ReporterTypes.ActiveLighthouseReport),
                      LighthouseModel.ReporterTypes.ActiveLighthouseReport);
  });

  it('linkifies report nodes on render and re-linkifies on primary target load', async () => {
    const linkifyStub =
        sinon.stub(Lighthouse.LighthouseReportRenderer.LighthouseReportRenderer, 'linkifyNodeDetails').resolves();
    const instance = Lighthouse.LighthousePanel.LighthousePanel.instance({forceNew: true, protocolService, controller});
    renderElementIntoDOM(instance);

    await instance.handleCompleteRun();
    await UI.Widget.Widget.allUpdatesComplete;
    sinon.assert.calledOnce(linkifyStub);

    const prerenderResourceTreeModel = prerenderTarget.model(SDK.ResourceTreeModel.ResourceTreeModel);
    assert.exists(prerenderResourceTreeModel);
    prerenderResourceTreeModel.dispatchEventToListeners(SDK.ResourceTreeModel.Events.Load,
                                                        {resourceTreeModel: prerenderResourceTreeModel, loadTime: 0});
    await raf();
    sinon.assert.calledOnce(linkifyStub);

    const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
    assert.exists(resourceTreeModel);
    resourceTreeModel.dispatchEventToListeners(SDK.ResourceTreeModel.Events.Load, {resourceTreeModel, loadTime: 0});
    await raf();
    sinon.assert.calledTwice(linkifyStub);
    assert.isTrue(linkifyStub.firstCall.args[2]?.aborted);
    instance.detach();
  });

  it('aborts linkification on detach and re-linkifies when shown again', async () => {
    const linkifyStub =
        sinon.stub(Lighthouse.LighthouseReportRenderer.LighthouseReportRenderer, 'linkifyNodeDetails').resolves();
    const instance = Lighthouse.LighthousePanel.LighthousePanel.instance({forceNew: true, protocolService, controller});
    renderElementIntoDOM(instance);

    await instance.handleCompleteRun();
    await UI.Widget.Widget.allUpdatesComplete;
    sinon.assert.calledOnce(linkifyStub);

    instance.detach();
    assert.isTrue(linkifyStub.firstCall.args[2]?.aborted);

    const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
    assert.exists(resourceTreeModel);
    resourceTreeModel.dispatchEventToListeners(SDK.ResourceTreeModel.Events.Load, {resourceTreeModel, loadTime: 0});
    await raf();
    sinon.assert.calledOnce(linkifyStub);

    renderElementIntoDOM(instance);
    await raf();
    sinon.assert.calledTwice(linkifyStub);
    instance.detach();
  });

  it('unlinks report nodes when primary target loads an unrelated URL', async () => {
    const linkifyStub =
        sinon.stub(Lighthouse.LighthouseReportRenderer.LighthouseReportRenderer, 'linkifyNodeDetails').resolves();
    const unlinkSpy = sinon.spy(Lighthouse.LighthouseReportRenderer.LighthouseReportRenderer, 'unlinkNodeDetails');
    const instance = Lighthouse.LighthousePanel.LighthousePanel.instance({forceNew: true, protocolService, controller});
    renderElementIntoDOM(instance);

    await instance.handleCompleteRun();
    await UI.Widget.Widget.allUpdatesComplete;
    sinon.assert.calledOnce(linkifyStub);

    target.setInspectedURL(urlString`http://other.example.com`);
    const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
    assert.exists(resourceTreeModel);
    resourceTreeModel.dispatchEventToListeners(SDK.ResourceTreeModel.Events.Load, {resourceTreeModel, loadTime: 0});
    await raf();

    sinon.assert.calledOnce(linkifyStub);
    sinon.assert.calledOnce(unlinkSpy);
    instance.detach();
  });

  it('defers linkifying until shown when report renders while hidden', async () => {
    const linkifyStub =
        sinon.stub(Lighthouse.LighthouseReportRenderer.LighthouseReportRenderer, 'linkifyNodeDetails').resolves();
    const instance = Lighthouse.LighthousePanel.LighthousePanel.instance({forceNew: true, protocolService, controller});

    await instance.handleCompleteRun();
    await UI.Widget.Widget.allUpdatesComplete;
    sinon.assert.notCalled(linkifyStub);

    renderElementIntoDOM(instance);
    await raf();
    sinon.assert.calledOnce(linkifyStub);
    instance.detach();
  });

  it('shows the report widget only once when completing a run', async () => {
    const performUpdateSpy =
        sinon.spy(Lighthouse.LighthouseReportRenderer.LighthouseReportRenderer.prototype, 'performUpdate');
    const detachSpy = sinon.spy(Lighthouse.LighthouseReportRenderer.LighthouseReportRenderer.prototype, 'detach');

    const instance = Lighthouse.LighthousePanel.LighthousePanel.instance({forceNew: true, protocolService, controller});
    renderElementIntoDOM(instance);
    await instance.handleCompleteRun();
    await UI.Widget.Widget.allUpdatesComplete;

    sinon.assert.calledOnce(performUpdateSpy);
    sinon.assert.notCalled(detachSpy);
    instance.detach();
  });

  it('can receive an external request and trigger a recording', async () => {
    const REPORT_JSON = {} as LighthouseModel.ReporterTypes.ReportJSON;
    sinon.stub(Lighthouse.LighthousePanel.LighthousePanel.prototype, 'handleCompleteRun').callsFake(() => {
      return Promise.resolve({status: 'completed', report: REPORT_JSON});
    });
    const viewManager = UI.ViewManager.ViewManager.instance();
    const showViewStub = sinon.stub(viewManager, 'showView');
    const result = await Lighthouse.LighthousePanel.LighthousePanel.executeLighthouseRecording();
    sinon.assert.calledOnceWithExactly(showViewStub, 'lighthouse');
    assert.deepEqual(result, {status: 'completed', report: REPORT_JSON});
  });

  it('cancels the recording when the abort signal fires during an external request', async () => {
    const instance = Lighthouse.LighthousePanel.LighthousePanel.instance({forceNew: true, protocolService, controller});
    const handleRunCancelSpy = sinon.spy(instance, 'handleRunCancel');
    const abortController = new AbortController();
    sinon.stub(instance, 'handleCompleteRun').callsFake(async () => {
      abortController.abort();
      return {status: 'cancelled'};
    });
    sinon.stub(UI.ViewManager.ViewManager.instance(), 'showView').resolves();

    const result = await Lighthouse.LighthousePanel.LighthousePanel.executeLighthouseRecording(
        undefined, {signal: abortController.signal});

    sinon.assert.calledOnce(handleRunCancelSpy);
    assert.deepEqual(result, {status: 'cancelled'});
  });

  it('returns the report when the run completes', async () => {
    const instance = Lighthouse.LighthousePanel.LighthousePanel.instance({forceNew: true, protocolService, controller});
    const result = await instance.handleCompleteRun();
    assert.deepEqual(result, {status: 'completed', report: LH_REPORT.lhr});
  });

  it('returns a cancelled result when the user cancels the run', async () => {
    (protocolService.collectLighthouseResults as sinon.SinonStub)
        .rejects(new Lighthouse.LighthouseProtocolService.CancelledError());
    const instance = Lighthouse.LighthousePanel.LighthousePanel.instance({forceNew: true, protocolService, controller});
    const result = await instance.handleCompleteRun();
    assert.deepEqual(result, {status: 'cancelled'});
  });

  it('returns a failed result when the run fails to start, and can run again afterwards', async () => {
    const consoleErrorStub = sinon.stub(console, 'error');
    (protocolService.attach as sinon.SinonStub).onFirstCall().rejects(new Error('attach failed'));
    const instance = Lighthouse.LighthousePanel.LighthousePanel.instance({forceNew: true, protocolService, controller});

    const failedResult = await instance.handleCompleteRun();
    assert.deepEqual(failedResult, {status: 'failed'});
    sinon.assert.calledWith(consoleErrorStub, sinon.match({message: 'attach failed'}));

    const secondResult = await instance.handleCompleteRun();
    assert.deepEqual(secondResult, {status: 'completed', report: LH_REPORT.lhr});
  });

  it('can select a specific report', async () => {
    const instance = Lighthouse.LighthousePanel.LighthousePanel.instance({forceNew: true, protocolService, controller});
    await instance.handleCompleteRun();

    const secondReport = {
      ...LH_REPORT.lhr,
      fetchTime: 100,
    } as unknown as LighthouseModel.ReporterTypes.ReportJSON;
    (protocolService.collectLighthouseResults as sinon.SinonStub).resolves({
      lhr: secondReport,
    } as unknown as LighthouseModel.ReporterTypes.RunnerResult);
    await instance.handleCompleteRun();

    const context = UI.Context.Context.instance();
    assert.strictEqual(context.flavor(LighthouseModel.ReporterTypes.ActiveLighthouseReport)?.report, secondReport);

    instance.selectReport(LH_REPORT.lhr);
    assert.strictEqual(context.flavor(LighthouseModel.ReporterTypes.ActiveLighthouseReport)?.report, LH_REPORT.lhr);
  });

  it('focuses the report topbar URL after the report widget finishes rendering', async () => {
    const instance = Lighthouse.LighthousePanel.LighthousePanel.instance({forceNew: true, protocolService, controller});
    renderElementIntoDOM(instance);

    await instance.handleCompleteRun();
    await UI.Widget.Widget.allUpdatesComplete;

    const topbarUrl = instance.contentElement.querySelector<HTMLElement>('.lh-topbar__url');
    assert.exists(topbarUrl);
    assert.strictEqual(document.activeElement, topbarUrl);
    instance.detach();
  });

  it('can re-select and detach a report containing DOM node links', async () => {
    const domModel = target.model(SDK.DOMModel.DOMModel);
    assert.exists(domModel);
    const nodeId = 42 as Protocol.DOM.NodeId;
    const node = sinon.createStubInstance(SDK.DOMModel.DOMNode);
    node.id = nodeId;
    sinon.stub(domModel, 'pushNodeByPathToFrontend').resolves(nodeId);
    sinon.stub(domModel, 'nodeForId').withArgs(nodeId).returns(node);

    const firstReport = {
      ...LH_REPORT.lhr,
      audits: {
        'node-audit': {
          id: 'node-audit',
          title: 'Node Audit',
          description: 'Audit with a DOM node',
          scoreDisplayMode: 'binary',
          score: 0,
          details: {
            type: 'list',
            items: [{type: 'node', path: '1,HTML,1,BODY', snippet: '<body>'}],
          },
        },
      },
      categories: {_: {auditRefs: [{id: 'node-audit', weight: 1}], id: ''}},
    } as unknown as LighthouseModel.ReporterTypes.ReportJSON;
    (protocolService.collectLighthouseResults as sinon.SinonStub).resolves({
      lhr: firstReport,
    } as unknown as LighthouseModel.ReporterTypes.RunnerResult);

    const instance = Lighthouse.LighthousePanel.LighthousePanel.instance({forceNew: true, protocolService, controller});
    renderElementIntoDOM(instance);

    await instance.handleCompleteRun();
    await UI.Widget.Widget.allUpdatesComplete;
    await raf();
    assert.isNotNull(instance.contentElement.querySelector('.lh-node devtools-widget'));

    const secondReport = {
      ...LH_REPORT.lhr,
      fetchTime: 100,
    } as unknown as LighthouseModel.ReporterTypes.ReportJSON;
    (protocolService.collectLighthouseResults as sinon.SinonStub).resolves({
      lhr: secondReport,
    } as unknown as LighthouseModel.ReporterTypes.RunnerResult);

    await instance.handleCompleteRun();
    await UI.Widget.Widget.allUpdatesComplete;
    await raf();

    instance.selectReport(firstReport);
    await UI.Widget.Widget.allUpdatesComplete;
    await raf();
    assert.isNotNull(instance.contentElement.querySelector('.lh-node devtools-widget'));
    instance.selectReport(secondReport);
    await UI.Widget.Widget.allUpdatesComplete;

    const context = UI.Context.Context.instance();
    assert.strictEqual(context.flavor(LighthouseModel.ReporterTypes.ActiveLighthouseReport)?.report, secondReport);

    instance.selectReport(firstReport);
    await UI.Widget.Widget.allUpdatesComplete;
    await raf();
    assert.isNotNull(instance.contentElement.querySelector('.lh-node devtools-widget'));
    const clearButton = instance.contentElement.querySelector<HTMLElement>('devtools-button[title="Clear all"]');
    assert.exists(clearButton);
    clearButton.click();
    await UI.Widget.Widget.allUpdatesComplete;
    assert.isNull(context.flavor(LighthouseModel.ReporterTypes.ActiveLighthouseReport));
    instance.detach();
  });

  describe('ActiveLighthouseReport primary page navigation clearing', () => {
    function dispatchPrimaryPageChanged(
        eventTarget: SDK.Target.Target,
        navigationUrl: string,
        securityOrigin = SDK.SecurityOrigin.SecurityOrigin.create(navigationUrl),
        ): void {
      const resourceTreeModel = eventTarget.model(SDK.ResourceTreeModel.ResourceTreeModel);
      assert.exists(resourceTreeModel);
      const mockFrame = sinon.createStubInstance(SDK.ResourceTreeModel.ResourceTreeFrame);
      mockFrame.resourceTreeModel.returns(resourceTreeModel);
      sinon.stub(mockFrame, 'url').get(() => urlString`${navigationUrl}`);
      mockFrame.securityOrigin.returns(securityOrigin);
      resourceTreeModel.dispatchEventToListeners(SDK.ResourceTreeModel.Events.PrimaryPageChanged, {
        frame: mockFrame,
        type: SDK.ResourceTreeModel.PrimaryPageChangeType.NAVIGATION,
      });
    }

    it('clears ActiveLighthouseReport on cross-origin primary page navigation while keeping rendered UI visible',
       async () => {
         const context = UI.Context.Context.instance();
         const instance =
             Lighthouse.LighthousePanel.LighthousePanel.instance({forceNew: true, protocolService, controller});
         renderElementIntoDOM(instance);

         await instance.handleCompleteRun();
         await UI.Widget.Widget.allUpdatesComplete;
         assert.strictEqual(context.flavor(LighthouseModel.ReporterTypes.ActiveLighthouseReport)?.report,
                            LH_REPORT.lhr);
         assert.exists(instance.contentElement.querySelector('.lh-topbar__url'));

         dispatchPrimaryPageChanged(target, 'https://victim.example/');

         assert.isNull(context.flavor(LighthouseModel.ReporterTypes.ActiveLighthouseReport));
         assert.exists(instance.contentElement.querySelector('.lh-topbar__url'));
         instance.detach();
       });

    it('preserves ActiveLighthouseReport on same-origin primary page navigation', async () => {
      const context = UI.Context.Context.instance();
      const instance =
          Lighthouse.LighthousePanel.LighthousePanel.instance({forceNew: true, protocolService, controller});
      await instance.handleCompleteRun();
      assert.strictEqual(context.flavor(LighthouseModel.ReporterTypes.ActiveLighthouseReport)?.report, LH_REPORT.lhr);

      dispatchPrimaryPageChanged(target, `${URL}/other-page`);

      assert.strictEqual(context.flavor(LighthouseModel.ReporterTypes.ActiveLighthouseReport)?.report, LH_REPORT.lhr);
    });

    it('ignores PrimaryPageChanged events from non-primary targets', async () => {
      const context = UI.Context.Context.instance();
      const instance =
          Lighthouse.LighthousePanel.LighthousePanel.instance({forceNew: true, protocolService, controller});
      await instance.handleCompleteRun();
      assert.strictEqual(context.flavor(LighthouseModel.ReporterTypes.ActiveLighthouseReport)?.report, LH_REPORT.lhr);

      dispatchPrimaryPageChanged(prerenderTarget, 'https://victim.example/');

      assert.strictEqual(context.flavor(LighthouseModel.ReporterTypes.ActiveLighthouseReport)?.report, LH_REPORT.lhr);
    });

    it('does not clear ActiveLighthouseReport while a Lighthouse run is in progress', async () => {
      const context = UI.Context.Context.instance();
      const instance =
          Lighthouse.LighthousePanel.LighthousePanel.instance({forceNew: true, protocolService, controller});
      await instance.handleCompleteRun();
      assert.strictEqual(context.flavor(LighthouseModel.ReporterTypes.ActiveLighthouseReport)?.report, LH_REPORT.lhr);

      sinon.stub(controller, 'getCurrentRun').returns({
        inspectedURL: urlString`${URL}`,
        categoryIDs: ['accessibility'],
        flags: {formFactor: 'desktop', mode: 'navigation'},
        isAIControlled: false,
      });

      dispatchPrimaryPageChanged(target, 'https://victim.example/');

      assert.strictEqual(context.flavor(LighthouseModel.ReporterTypes.ActiveLighthouseReport)?.report, LH_REPORT.lhr);
    });

    it('preserves ActiveLighthouseReport on cross-origin navigation when the report is imported', () => {
      const context = UI.Context.Context.instance();
      Lighthouse.LighthousePanel.LighthousePanel.instance({forceNew: true, protocolService, controller});
      const importedReport: LighthouseModel.ReporterTypes.ReportJSON = {
        ...LH_REPORT.lhr,
        isImported: true,
      };
      context.setFlavor(
          LighthouseModel.ReporterTypes.ActiveLighthouseReport,
          new LighthouseModel.ReporterTypes.ActiveLighthouseReport(importedReport),
      );

      dispatchPrimaryPageChanged(target, 'https://victim.example/');

      assert.strictEqual(context.flavor(LighthouseModel.ReporterTypes.ActiveLighthouseReport)?.report, importedReport);
    });

    it('clears ActiveLighthouseReport on navigation when the live report has no verified origin', () => {
      const context = UI.Context.Context.instance();
      Lighthouse.LighthousePanel.LighthousePanel.instance({forceNew: true, protocolService, controller});
      const unregisteredReport: LighthouseModel.ReporterTypes.ReportJSON = {
        ...LH_REPORT.lhr,
      };
      context.setFlavor(
          LighthouseModel.ReporterTypes.ActiveLighthouseReport,
          new LighthouseModel.ReporterTypes.ActiveLighthouseReport(unregisteredReport),
      );

      dispatchPrimaryPageChanged(target, `${URL}/same-origin-page`);

      assert.isNull(context.flavor(LighthouseModel.ReporterTypes.ActiveLighthouseReport));
    });

    it('clears ActiveLighthouseReport when navigating to an opaque URL such as about:blank', async () => {
      const context = UI.Context.Context.instance();
      const instance =
          Lighthouse.LighthousePanel.LighthousePanel.instance({forceNew: true, protocolService, controller});
      await instance.handleCompleteRun();
      assert.strictEqual(context.flavor(LighthouseModel.ReporterTypes.ActiveLighthouseReport)?.report, LH_REPORT.lhr);

      dispatchPrimaryPageChanged(target, 'about:blank');

      assert.isNull(context.flavor(LighthouseModel.ReporterTypes.ActiveLighthouseReport));
    });

    it('removes the previous panel listener on forceNew so the replaced panel cannot clear the flavor', async () => {
      const context = UI.Context.Context.instance();
      const oldController = new Lighthouse.LighthouseController.LighthouseController(protocolService);
      Lighthouse.LighthousePanel.LighthousePanel.instance({forceNew: true, protocolService, controller: oldController});

      const newInstance =
          Lighthouse.LighthousePanel.LighthousePanel.instance({forceNew: true, protocolService, controller});
      await newInstance.handleCompleteRun();
      assert.strictEqual(context.flavor(LighthouseModel.ReporterTypes.ActiveLighthouseReport)?.report, LH_REPORT.lhr);

      // New panel has an active run while oldController does not.
      sinon.stub(controller, 'getCurrentRun').returns({
        inspectedURL: urlString`${URL}`,
        categoryIDs: ['accessibility'],
        flags: {formFactor: 'desktop', mode: 'navigation'},
        isAIControlled: false,
      });

      dispatchPrimaryPageChanged(target, 'https://victim.example/');

      assert.strictEqual(context.flavor(LighthouseModel.ReporterTypes.ActiveLighthouseReport)?.report, LH_REPORT.lhr);
    });

    it('preserves ActiveLighthouseReport on same-file file:// navigation and clears on different file:// path', () => {
      const context = UI.Context.Context.instance();
      Lighthouse.LighthousePanel.LighthousePanel.instance({forceNew: true, protocolService, controller});
      const fileReport: LighthouseModel.ReporterTypes.ReportJSON = {
        ...LH_REPORT.lhr,
        finalDisplayedUrl: 'file:///tmp/page.html',
      };
      LighthouseModel.ReportOriginTracker.ReportOriginTracker.instance().registerReportOrigin(
          fileReport, SDK.SecurityOrigin.SecurityOrigin.create('file:///tmp/page.html'));
      context.setFlavor(
          LighthouseModel.ReporterTypes.ActiveLighthouseReport,
          new LighthouseModel.ReporterTypes.ActiveLighthouseReport(fileReport),
      );

      // Chromium CDP reports securityOrigin as 'file://' (opaque) for local files.
      dispatchPrimaryPageChanged(target, 'file:///tmp/page.html', SDK.SecurityOrigin.SecurityOrigin.create('file://'));
      assert.strictEqual(context.flavor(LighthouseModel.ReporterTypes.ActiveLighthouseReport)?.report, fileReport);

      dispatchPrimaryPageChanged(target, 'file:///tmp/other.html', SDK.SecurityOrigin.SecurityOrigin.create('file://'));
      assert.isNull(context.flavor(LighthouseModel.ReporterTypes.ActiveLighthouseReport));
    });
  });

  it('updates settings toolbar on throttling changes while shown and stops after detach', async () => {
    const throttlingSetting =
        Common.Settings.Settings.instance().resolve(SettingsUI.LighthouseSettings.throttlingSettingDescriptor);
    throttlingSetting.set('simulate');
    const instance = Lighthouse.LighthousePanel.LighthousePanel.instance({forceNew: true, protocolService, controller});
    renderElementIntoDOM(instance);
    await UI.Widget.Widget.allUpdatesComplete;
    const select = instance.contentElement.querySelector<HTMLSelectElement>('.lighthouse-settings-toolbar select');
    assert.instanceOf(select, HTMLSelectElement);
    assert.strictEqual(select.value, 'simulate');

    throttlingSetting.set('devtools');
    await UI.Widget.Widget.allUpdatesComplete;
    assert.strictEqual(select.value, 'devtools');

    instance.detach();
    throttlingSetting.set('simulate');
    await UI.Widget.Widget.allUpdatesComplete;
    assert.strictEqual(select.value, 'devtools');
  });

  it('toggles the settings pane via the toolbar button and setting while shown, and stops after detach', async () => {
    const showSettingsSetting =
        Common.Settings.Settings.instance().createSetting('lighthouse-show-settings-toolbar', false);
    showSettingsSetting.set(false);
    const instance = Lighthouse.LighthousePanel.LighthousePanel.instance({forceNew: true, protocolService, controller});
    renderElementIntoDOM(instance);
    await UI.Widget.Widget.allUpdatesComplete;

    const settingsPane = instance.contentElement.querySelector<HTMLElement>('.lighthouse-settings-pane');
    const settingsButton = [...instance.contentElement.querySelectorAll('devtools-button')].find(
        button => button.accessibleLabel === 'Lighthouse settings');
    assert.instanceOf(settingsPane, HTMLElement);
    assert.exists(settingsButton);
    assert.isTrue(settingsPane.hidden);

    settingsButton.click();
    await UI.Widget.Widget.allUpdatesComplete;
    assert.isTrue(showSettingsSetting.get());
    assert.isFalse(settingsPane.hidden);

    showSettingsSetting.set(false);
    await UI.Widget.Widget.allUpdatesComplete;
    assert.isTrue(settingsPane.hidden);

    instance.detach();
    showSettingsSetting.set(true);
    await UI.Widget.Widget.allUpdatesComplete;
    assert.isTrue(settingsPane.hidden);
  });

  it('hides the right toolbar and settings pane when showing a report and restores start view on new report click',
     async () => {
       const showSettingsSetting =
           Common.Settings.Settings.instance().createSetting('lighthouse-show-settings-toolbar', false);
       showSettingsSetting.set(true);
       const instance =
           Lighthouse.LighthousePanel.LighthousePanel.instance({forceNew: true, protocolService, controller});
       renderElementIntoDOM(instance);
       await UI.Widget.Widget.allUpdatesComplete;

       const toolbars = instance.contentElement.querySelectorAll<HTMLElement>('devtools-toolbar[role="presentation"]');
       const rightToolbar = toolbars[1];
       const settingsPane = instance.contentElement.querySelector<HTMLElement>('.lighthouse-settings-pane');
       assert.exists(rightToolbar);
       assert.exists(settingsPane);
       assert.isFalse(rightToolbar.hidden);
       assert.isFalse(settingsPane.hidden);

       await instance.handleCompleteRun();
       await UI.Widget.Widget.allUpdatesComplete;
       assert.isTrue(rightToolbar.hidden);
       assert.isTrue(settingsPane.hidden);

       const newReportButton = [...instance.contentElement.querySelectorAll('devtools-button')].find(
           button => button.accessibleLabel === 'Perform an audit…');
       assert.exists(newReportButton);
       newReportButton.click();
       await UI.Widget.Widget.allUpdatesComplete;
       assert.isFalse(rightToolbar.hidden);
       assert.isFalse(settingsPane.hidden);
       instance.detach();
     });

  it('styles the report selector as a direct toolbar select item without shrinking relative to a wrapper', async () => {
    (protocolService.collectLighthouseResults as sinon.SinonStub).resolves({
      ...LH_REPORT,
      lhr: {
        ...LH_REPORT.lhr,
        finalDisplayedUrl: 'http://very-long-example-domain-name-for-testing.example.com',
      },
    });
    const instance = Lighthouse.LighthousePanel.LighthousePanel.instance({forceNew: true, protocolService, controller});
    renderElementIntoDOM(instance, {includeCommonStyles: true});

    await instance.handleCompleteRun();
    await UI.Widget.Widget.allUpdatesComplete;

    const toolbar = instance.element.querySelector('devtools-toolbar');
    assert.exists(toolbar);
    const select = toolbar.querySelector<HTMLSelectElement>('select.lighthouse-report');
    assert.exists(select);

    const clearButton = toolbar.querySelector<HTMLElement>('devtools-button[title="Clear all"]');
    assert.exists(clearButton);
    const style = window.getComputedStyle(select);
    const height = style.height;
    const borderTopStyle = style.borderTopStyle;
    const selectRect = select.getBoundingClientRect();
    const clearButtonRect = clearButton.getBoundingClientRect();
    instance.detach();

    assert.strictEqual(height, '20px');
    assert.strictEqual(borderTopStyle, 'none');
    assert.strictEqual(selectRect.width, 176);
    assert.strictEqual(clearButtonRect.left, selectRect.right);
  });

  function getStartButton(panel: LighthouseModule.LighthousePanel.LighthousePanel): HTMLElement {
    for (const el of panel.contentElement.querySelectorAll('*')) {
      const button = el.shadowRoot?.querySelector<HTMLElement>('.lighthouse-start-button-container devtools-button');
      if (button) {
        return button;
      }
    }
    assert.fail('Could not find Lighthouse start button');
  }

  it('starts a complete run when StartView triggers start in navigation mode', async () => {
    const instance = Lighthouse.LighthousePanel.LighthousePanel.instance({forceNew: true, protocolService, controller});
    const completeRunStub = sinon.stub(instance, 'handleCompleteRun').resolves({status: 'cancelled'});
    const timespanStartStub = sinon.stub(instance, 'handleTimespanStart').resolves();
    renderElementIntoDOM(instance);
    await UI.Widget.Widget.allUpdatesComplete;

    getStartButton(instance).click();

    sinon.assert.calledOnce(completeRunStub);
    sinon.assert.notCalled(timespanStartStub);
    instance.detach();
  });

  it('starts a timespan run when StartView triggers start in timespan mode', async () => {
    (controller.getFlags as sinon.SinonStub).returns({formFactor: 'desktop', mode: 'timespan'});
    const instance = Lighthouse.LighthousePanel.LighthousePanel.instance({forceNew: true, protocolService, controller});
    const completeRunStub = sinon.stub(instance, 'handleCompleteRun').resolves({status: 'cancelled'});
    const timespanStartStub = sinon.stub(instance, 'handleTimespanStart').resolves();
    renderElementIntoDOM(instance);
    await UI.Widget.Widget.allUpdatesComplete;

    getStartButton(instance).click();

    sinon.assert.calledOnce(timespanStartStub);
    sinon.assert.notCalled(completeRunStub);
    instance.detach();
  });

  it('recomputes page auditability when shown on the start view', async () => {
    const recomputeSpy = sinon.spy(controller, 'recomputePageAuditability');
    const instance = Lighthouse.LighthousePanel.LighthousePanel.instance({forceNew: true, protocolService, controller});
    sinon.assert.notCalled(recomputeSpy);

    renderElementIntoDOM(instance);
    sinon.assert.calledOnce(recomputeSpy);

    await instance.handleCompleteRun();
    instance.detach();
    recomputeSpy.resetHistory();
    renderElementIntoDOM(instance);
    sinon.assert.notCalled(recomputeSpy);
    instance.detach();
  });

  it('recomputes page auditability after cancelling a run from the start view', async () => {
    const recomputeSpy = sinon.spy(controller, 'recomputePageAuditability');
    const instance = Lighthouse.LighthousePanel.LighthousePanel.instance({forceNew: true, protocolService, controller});
    renderElementIntoDOM(instance);
    await UI.Widget.Widget.allUpdatesComplete;
    recomputeSpy.resetHistory();

    await instance.handleRunCancel();

    sinon.assert.calledOnce(recomputeSpy);
    instance.detach();
  });

  it('renders start view with settings pane expanded', async () => {
    const showSettingsSetting =
        Common.Settings.Settings.instance().createSetting('lighthouse-show-settings-toolbar', false);
    showSettingsSetting.set(true);
    const instance = Lighthouse.LighthousePanel.LighthousePanel.instance({forceNew: true, protocolService, controller});
    renderElementIntoDOM(instance, {includeCommonStyles: true, width: 800, height: 400});
    // `.panel` sets `position: absolute; inset: 0;`, so anchor it to the test container and re-measure.
    assert.instanceOf(instance.element.parentElement, HTMLElement);
    instance.element.parentElement.style.position = 'relative';
    instance.doResize();
    await UI.Widget.Widget.allUpdatesComplete;
    await raf();
    (document.activeElement as HTMLElement | null)?.blur();

    const settingsPane = instance.contentElement.querySelector<HTMLElement>('.lighthouse-settings-pane');
    assert.instanceOf(settingsPane, HTMLElement);
    assert.isFalse(settingsPane.hidden);

    await assertScreenshot('lighthouse/lighthouse_panel_start_view_settings.png');
    instance.detach();
  });

  it('renders a completed report', async () => {
    // Keep the report logo and selector label deterministic across dates and timezones.
    sinon.useFakeTimers({now: new Date('2026-01-01T00:00:00Z'), toFake: ['Date']});
    sinon.stub(Date.prototype, 'toLocaleTimeString').returns('12:00:00 PM');
    const fcpAudit: LighthouseModel.ReporterTypes.AuditResultJSON = {
      id: 'first-contentful-paint',
      title: 'First Contentful Paint',
      description: 'First Contentful Paint marks the time at which the first text or image is painted.',
      score: 0.9,
      scoreDisplayMode: 'numeric',
      displayValue: '0.8 s',
      error: false,
    };
    const categories: Partial<LighthouseModel.ReporterTypes.ReportJSON['categories']> = {
      performance: {
        id: 'performance',
        title: 'Performance',
        score: 0.9,
        manualDescription: '',
        auditRefs: [{id: fcpAudit.id, score: fcpAudit.score, weight: 1, group: 'metrics', result: fcpAudit}],
      },
    };
    const runnerResult: LighthouseModel.ReporterTypes.RunnerResult = {
      ...LH_REPORT,
      lhr: {
        ...LH_REPORT.lhr,
        finalDisplayedUrl: 'https://example.com/report',
        audits: {[fcpAudit.id]: fcpAudit},
        categories: categories as LighthouseModel.ReporterTypes.ReportJSON['categories'],
        categoryGroups: {
          metrics: {title: 'Metrics'},
        },
      },
    };
    (protocolService.collectLighthouseResults as sinon.SinonStub).resolves(runnerResult);

    const instance = Lighthouse.LighthousePanel.LighthousePanel.instance({forceNew: true, protocolService, controller});
    renderElementIntoDOM(instance, {includeCommonStyles: true, width: 800, height: 400});
    // `.panel` sets `position: absolute; inset: 0;`, so anchor it to the test container and re-measure.
    assert.instanceOf(instance.element.parentElement, HTMLElement);
    instance.element.parentElement.style.position = 'relative';
    instance.doResize();
    await instance.handleCompleteRun();
    await UI.Widget.Widget.allUpdatesComplete;

    const lhRoot = instance.contentElement.querySelector<HTMLElement>('.lighthouse-results-container .lh-root');
    assert.instanceOf(lhRoot, HTMLElement);
    // Override third-party Lighthouse report fonts with Karma's deterministic ahem font.
    lhRoot.style.setProperty('--report-font-family', 'ahem');
    lhRoot.style.setProperty('--report-font-family-monospace', 'ahem');
    await raf();
    (document.activeElement as HTMLElement | null)?.blur();

    await assertScreenshot('lighthouse/lighthouse_panel_report.png');
    instance.detach();
  });

  async function renderDiagnosticsReport(audits: LighthouseModel.ReporterTypes.AuditResultJSON[]):
      Promise<LighthouseModule.LighthousePanel.LighthousePanel> {
    const emptyCategory: LighthouseModel.ReporterTypes.CategoryJSON = {
      id: '',
      title: '',
      score: null,
      manualDescription: '',
      auditRefs: [],
    };
    const runnerResult: LighthouseModel.ReporterTypes.RunnerResult = {
      ...LH_REPORT,
      lhr: {
        ...LH_REPORT.lhr,
        finalDisplayedUrl: 'https://example.com/report',
        audits: Object.fromEntries(audits.map(audit => [audit.id, audit])),
        categories: {
          performance: {
            id: 'performance',
            title: 'Performance',
            score: 0.3,
            manualDescription: '',
            auditRefs: audits.map(audit => ({
                                    id: audit.id,
                                    score: audit.score,
                                    weight: 1,
                                    group: 'diagnostics',
                                    result: audit,
                                  })),
          },
          accessibility: {...emptyCategory, id: 'accessibility', title: 'Accessibility'},
          'best-practices': {...emptyCategory, id: 'best-practices', title: 'Best Practices'},
          seo: {...emptyCategory, id: 'seo', title: 'SEO'},
          'agentic-browsing': {...emptyCategory, id: 'agentic-browsing', title: 'Agentic Browsing'},
        },
        categoryGroups: {
          diagnostics: {title: 'Diagnostics'},
        },
      },
    };
    (protocolService.collectLighthouseResults as sinon.SinonStub).resolves(runnerResult);

    const instance = Lighthouse.LighthousePanel.LighthousePanel.instance({forceNew: true, protocolService, controller});
    renderElementIntoDOM(instance, {includeCommonStyles: true, width: 800, height: 400});
    assert.instanceOf(instance.element.parentElement, HTMLElement);
    instance.element.parentElement.style.position = 'relative';
    instance.doResize();
    await instance.handleCompleteRun();
    await UI.Widget.Widget.allUpdatesComplete;
    await raf();
    return instance;
  }

  it('scrolls an overflowing report vertically', async () => {
    const audits: LighthouseModel.ReporterTypes.AuditResultJSON[] =
        Array.from({length: 15}, (_, i) => ({
                                   id: `extra-audit-${i}`,
                                   title: `Diagnostic audit ${i}`,
                                   description: 'Extra audit to ensure the report overflows vertically.',
                                   score: 0.4,
                                   scoreDisplayMode: 'numeric',
                                   displayValue: `${i}00 ms`,
                                   error: false,
                                 }));

    const instance = await renderDiagnosticsReport(audits);
    const lhContainer = instance.contentElement.querySelector<HTMLElement>('.lh-container');
    assert.instanceOf(lhContainer, HTMLElement);
    assert.isAbove(lhContainer.scrollHeight, lhContainer.clientHeight, 'Expected report to overflow vertically');
    lhContainer.scrollTop = 100;
    assert.isAbove(lhContainer.scrollTop, 0, 'Expected .lh-container to be scrollable');
    instance.detach();
  });

  it('renders 3rd-party filter checkboxes inline with a single focus ring', async () => {
    const tableAudit: LighthouseModel.ReporterTypes.AuditResultJSON = {
      id: 'total-byte-weight',
      title: 'Avoid enormous network payloads',
      description: 'Large network payloads cost users real money.',
      score: 0.2,
      scoreDisplayMode: 'numeric',
      displayValue: 'Total size was 5,000 KiB',
      error: false,
      details: {
        type: 'table',
        headings: [
          {key: 'url', valueType: 'url', label: 'URL'},
          {key: 'totalBytes', valueType: 'bytes', label: 'Transfer Size'},
        ],
        items: [
          {url: 'https://example.com/app.js', totalBytes: 1000000},
          {url: 'https://cdn.other.test/lib.js', totalBytes: 4000000},
        ],
      },
    };

    const instance = await renderDiagnosticsReport([tableAudit]);
    const details = instance.contentElement.querySelector<HTMLDetailsElement>('#total-byte-weight details');
    assert.instanceOf(details, HTMLDetailsElement);
    details.open = true;
    await raf();

    const checkbox = instance.contentElement.querySelector<HTMLInputElement>('.lh-3p-filter-input');
    assert.instanceOf(checkbox, HTMLInputElement);
    const labelText = instance.contentElement.querySelector<HTMLElement>('.lh-3p-ui-string');
    assert.instanceOf(labelText, HTMLElement);

    assert.strictEqual(getComputedStyle(checkbox).display, 'inline-flex');
    const checkboxRect = checkbox.getBoundingClientRect();
    const labelRect = labelText.getBoundingClientRect();
    assert.isBelow(Math.abs(checkboxRect.top - labelRect.top), Math.max(checkboxRect.height, labelRect.height),
                   'Expected 3rd-party checkbox to render inline beside its label');

    // Focus with keyboard visibility if supported.
    (checkbox as HTMLElement & {focus: (opts?: {focusVisible?: boolean}) => void}).focus({focusVisible: true});
    await raf();
    assert.isTrue(checkbox.matches(':focus-visible'));
    assert.strictEqual(getComputedStyle(checkbox).outlineStyle, 'none');
    assert.strictEqual(getComputedStyle(checkbox, '::before').boxSizing, 'content-box');

    instance.detach();
  });

  describe('presenter', () => {
    let recomputePageAuditability: sinon.SinonStub;

    beforeEach(() => {
      // Stub on the prototype before construction because LighthouseController binds
      // `this.recomputePageAuditability` onto runtime setting listeners in its constructor.
      recomputePageAuditability =
          sinon.stub(Lighthouse.LighthouseController.LighthouseController.prototype, 'recomputePageAuditability');
      controller = new Lighthouse.LighthouseController.LighthouseController(protocolService);
      sinon.stub(controller, 'getFlags').returns({formFactor: 'desktop', mode: 'navigation'});
      recomputePageAuditability.resetHistory();
    });

    async function createPanel(mount = true) {
      const view = createViewFunctionStub(Lighthouse.LighthousePanel.LighthousePanel);
      const panel =
          Lighthouse.LighthousePanel.LighthousePanel.instance({forceNew: true, protocolService, controller, view});
      if (mount) {
        renderElementIntoDOM(panel);
      }
      await panel.updateComplete;
      return {panel, view};
    }

    it('renders the start view without reports initially', async () => {
      const {view} = await createPanel();

      const {input} = view;
      assert.strictEqual(input.contentView, Lighthouse.LighthousePanel.ContentView.START);
      assert.isFalse(input.inProgress);
      assert.deepEqual(input.reports.items, []);
      assert.isNull(input.reports.selectedId);
      assert.isNull(input.report);
      assert.isFalse(input.showSettingsPane);
      assert.strictEqual(input.mode, 'navigation');
    });

    it('passes the page auditability to the start view', async () => {
      const {panel, view} = await createPanel();
      controller.dispatchEventToListeners(Lighthouse.LighthouseController.Events.PageAuditabilityChanged,
                                          {helpText: 'Cannot audit this page.'});
      await panel.updateComplete;
      assert.isFalse(view.input.startButtonEnabled);
      assert.strictEqual(view.input.unauditableExplanation, 'Cannot audit this page.');

      controller.dispatchEventToListeners(Lighthouse.LighthouseController.Events.PageAuditabilityChanged,
                                          {helpText: ''});
      await panel.updateComplete;
      assert.isTrue(view.input.startButtonEnabled);
    });

    it('passes the page warnings to the start view', async () => {
      const {panel, view} = await createPanel();
      controller.dispatchEventToListeners(Lighthouse.LighthouseController.Events.PageWarningsChanged,
                                          {warning: 'Stored data may affect results.'});
      await panel.updateComplete;
      assert.strictEqual(view.input.warningText, 'Stored data may affect results.');
    });

    it('shows the report and selects it in the report selector when a run completes', async () => {
      const {panel, view} = await createPanel();

      await panel.handleCompleteRun();
      await panel.updateComplete;

      const {input} = view;
      assert.strictEqual(input.contentView, Lighthouse.LighthousePanel.ContentView.REPORT);
      assert.isFalse(input.inProgress);
      assert.lengthOf(input.reports.items, 1);
      assert.match(input.reports.items[0].label, / - example\.com$/);
      assert.strictEqual(input.reports.selectedId, input.reports.items[0].id);
      assert.strictEqual(input.report, LH_REPORT.lhr);
    });

    it('shows the start view when a new report is requested', async () => {
      const {panel, view} = await createPanel();
      await panel.handleCompleteRun();
      await panel.updateComplete;

      view.input.onNewReport();
      await panel.updateComplete;

      assert.strictEqual(view.input.contentView, Lighthouse.LighthousePanel.ContentView.START);
      assert.isNull(view.input.reports.selectedId);
      assert.isNull(UI.Context.Context.instance().flavor(LighthouseModel.ReporterTypes.ActiveLighthouseReport));
    });

    it('shows the selected report or the start view when the report selection changes', async () => {
      const {panel, view} = await createPanel();
      await panel.handleCompleteRun();
      await panel.updateComplete;
      const [{id}] = view.input.reports.items;

      view.input.reports.onSelect(null);
      await panel.updateComplete;

      assert.strictEqual(view.input.contentView, Lighthouse.LighthousePanel.ContentView.START);

      view.input.reports.onSelect(id);
      await panel.updateComplete;

      assert.strictEqual(view.input.contentView, Lighthouse.LighthousePanel.ContentView.REPORT);
      assert.strictEqual(view.input.reports.selectedId, id);
      assert.strictEqual(view.input.report, LH_REPORT.lhr);
    });

    it('removes all reports and shows the start view when all reports are cleared', async () => {
      const {panel, view} = await createPanel();
      await panel.handleCompleteRun();
      await panel.updateComplete;

      view.input.onClearAll();
      await panel.updateComplete;

      assert.deepEqual(view.input.reports.items, []);
      assert.isNull(view.input.reports.selectedId);
      assert.isNull(view.input.report);
      assert.strictEqual(view.input.contentView, Lighthouse.LighthousePanel.ContentView.START);
    });

    it('starts a timespan in timespan mode', async () => {
      (controller.getFlags as sinon.SinonStub).returns({formFactor: 'desktop', mode: 'timespan'});
      const {panel, view} = await createPanel();
      const handleTimespanStart = sinon.stub(panel, 'handleTimespanStart').resolves();
      const handleCompleteRun = sinon.stub(panel, 'handleCompleteRun').resolves({status: 'cancelled'});

      assert.strictEqual(view.input.mode, 'timespan');
      view.input.onStart();

      sinon.assert.calledOnce(handleTimespanStart);
      sinon.assert.notCalled(handleCompleteRun);
    });

    it('starts a complete run in navigation mode', async () => {
      const {panel, view} = await createPanel();
      const handleTimespanStart = sinon.stub(panel, 'handleTimespanStart').resolves();
      const handleCompleteRun = sinon.stub(panel, 'handleCompleteRun').resolves({status: 'cancelled'});

      view.input.onStart();

      sinon.assert.calledOnce(handleCompleteRun);
      sinon.assert.notCalled(handleTimespanStart);
    });

    it('focuses the panel when the start view is shown for an auditable page', async () => {
      const {panel, view} = await createPanel();
      controller.dispatchEventToListeners(Lighthouse.LighthouseController.Events.PageAuditabilityChanged,
                                          {helpText: ''});
      await panel.handleCompleteRun();
      await panel.updateComplete;
      const focus = sinon.spy(panel, 'focus');

      view.input.onNewReport();
      await panel.updateComplete;

      sinon.assert.calledOnce(focus);
    });

    it('does not focus the panel when the page cannot be audited', async () => {
      const {panel, view} = await createPanel();
      controller.dispatchEventToListeners(Lighthouse.LighthouseController.Events.PageAuditabilityChanged,
                                          {helpText: 'Cannot audit this page.'});
      await panel.handleCompleteRun();
      await panel.updateComplete;
      const focus = sinon.spy(panel, 'focus');

      view.input.onNewReport();
      await panel.updateComplete;

      sinon.assert.notCalled(focus);
    });

    it('recomputes the page auditability when the start view is shown', async () => {
      const {panel, view} = await createPanel(false);
      sinon.assert.notCalled(recomputePageAuditability);

      renderElementIntoDOM(panel);
      sinon.assert.calledOnce(recomputePageAuditability);

      await panel.handleCompleteRun();
      await panel.updateComplete;
      recomputePageAuditability.resetHistory();
      view.input.onNewReport();
      sinon.assert.calledOnce(recomputePageAuditability);
    });

    it('shows and hides the settings pane when the setting changes', async () => {
      const {panel, view} = await createPanel();

      view.input.onShowSettingsPaneChanged(true);
      await panel.updateComplete;

      assert.isTrue(view.input.showSettingsPane);

      view.input.onShowSettingsPaneChanged(false);
      await panel.updateComplete;

      assert.isFalse(view.input.showSettingsPane);
    });

    it('passes the settings toolbar checkboxes and throttling dropdown to the view', async () => {
      const {view} = await createPanel();
      const {input} = view;

      assert.deepEqual(input.settingsCheckboxes.map(checkbox => checkbox.setting.name), [
        'lighthouse.clear-storage',
        'lighthouse.enable-sampling',
      ]);
      assert.deepEqual(input.settingsCheckboxes.map(checkbox => checkbox.title),
                       ['Clear storage', 'Enable JS sampling']);
      assert.lengthOf(input.settingsDropdowns, 1);
      const [throttling] = input.settingsDropdowns;
      assert.strictEqual(throttling.name, 'lighthouse.throttling');
      assert.deepEqual(throttling.options.map(option => option.value), ['simulate', 'devtools']);
      assert.strictEqual(throttling.value, 'simulate');
    });

    it('updates the throttling setting when the dropdown changes', async () => {
      const {panel, view} = await createPanel();
      const [throttling] = view.input.settingsDropdowns;

      throttling.onChange('devtools');
      await panel.updateComplete;

      assert.strictEqual(
          Common.Settings.Settings.instance().resolve(SettingsUI.LighthouseSettings.throttlingSettingDescriptor).get(),
          'devtools');
      assert.strictEqual(view.input.settingsDropdowns[0].value, 'devtools');
    });

    it('stops listening to throttling setting changes when hidden', async () => {
      const {panel, view} = await createPanel();

      const callCount = view.callCount;
      panel.detach();
      Common.Settings.Settings.instance()
          .resolve(SettingsUI.LighthouseSettings.throttlingSettingDescriptor)
          .set('devtools');
      await panel.updateComplete;

      sinon.assert.callCount(view, callCount);
    });
  });

  describe('view', () => {
    type ViewInput = LighthouseModule.LighthousePanel.ViewInput;

    function createInput(overrides: Partial<ViewInput> = {}): ViewInput {
      return {
        contentView: Lighthouse.LighthousePanel.ContentView.START,
        inProgress: false,
        reports: {items: [], selectedId: null, onSelect: sinon.stub()},
        report: null,
        showSettingsPane: false,
        settingsCheckboxes: [],
        settingsDropdowns: [],
        mode: 'navigation',
        startButtonEnabled: true,
        unauditableExplanation: null,
        warningText: null,
        onStart: sinon.stub(),
        onNewReport: sinon.stub(),
        onClearAll: sinon.stub(),
        onShowSettingsPaneChanged: sinon.stub(),
        onBeforePrint: sinon.stub(),
        onAfterPrint: sinon.stub(),
        onDrop: sinon.stub(),
        ...overrides,
      };
    }

    function renderView(input: ViewInput, output: LighthouseModule.LighthousePanel.ViewOutput = {}): HTMLElement {
      const target = document.createElement('div');
      renderElementIntoDOM(target);
      Lighthouse.LighthousePanel.DEFAULT_VIEW(input, output, target);
      return target;
    }

    function getToolbarButtons(target: HTMLElement): {
      newReportButton: HTMLButtonElement,
      clearAllButton: HTMLButtonElement,
      settingsButton: HTMLButtonElement,
    } {
      const [newReportButton, clearAllButton, settingsButton] =
          target.querySelectorAll<HTMLButtonElement>('.lighthouse-toolbar-container devtools-button');
      assert.strictEqual(newReportButton.title, 'Perform an audit…');
      assert.strictEqual(clearAllButton.title, 'Clear all');
      return {newReportButton, clearAllButton, settingsButton};
    }

    function getReportsSelect(target: HTMLElement): HTMLSelectElement {
      const select = target.querySelector<HTMLSelectElement>('.lighthouse-toolbar-container select.lighthouse-report');
      assert.isOk(select);
      return select;
    }

    function getSettingsPane(target: HTMLElement): HTMLElement {
      const settingsPane = target.querySelector<HTMLElement>('.lighthouse-settings-pane');
      assert.isOk(settingsPane);
      return settingsPane;
    }

    it('renders the toolbar for the start view', () => {
      const target = renderView(createInput());

      const {newReportButton, clearAllButton, settingsButton} = getToolbarButtons(target);
      assert.isTrue(newReportButton.disabled);
      assert.isTrue(clearAllButton.disabled);
      const select = getReportsSelect(target);
      assert.isTrue(select.disabled);
      assert.deepEqual([...select.options].map(option => option.textContent), ['(new report)']);
      const gearToolbar = settingsButton.closest('devtools-toolbar');
      assert.isOk(gearToolbar);
      assert.isFalse(gearToolbar.hasAttribute('hidden'));
      assert.isTrue(getSettingsPane(target).hasAttribute('hidden'));
      const startViewElement = target.querySelector('devtools-widget[autofocus]');
      assert.isOk(startViewElement?.parentElement);
      assert.isFalse(startViewElement.parentElement.hasAttribute('hidden'));
      assert.isFalse(target.classList.contains('in-progress'));
    });

    it('renders the reports and hides the settings for a report', () => {
      const target = renderView(createInput({
        contentView: Lighthouse.LighthousePanel.ContentView.REPORT,
        reports: {
          items: [{id: 2, label: 'Second report'}, {id: 1, label: 'First report'}],
          selectedId: 1,
          onSelect: sinon.stub(),
        },
        showSettingsPane: true,
      }));

      const {newReportButton, clearAllButton, settingsButton} = getToolbarButtons(target);
      assert.isFalse(newReportButton.disabled);
      assert.isFalse(clearAllButton.disabled);
      const select = getReportsSelect(target);
      assert.isFalse(select.disabled);
      assert.deepEqual([...select.options].map(option => option.textContent),
                       ['Second report', 'First report', '(new report)']);
      assert.strictEqual(select.value, '1');
      const gearToolbar = settingsButton.closest('devtools-toolbar');
      assert.isOk(gearToolbar);
      assert.isTrue(gearToolbar.hasAttribute('hidden'));
      assert.isTrue(getSettingsPane(target).hasAttribute('hidden'));
      assert.isNull(target.querySelector('devtools-widget'));
    });

    it('calls onSelect with the id of the selected report, or null for a new report', () => {
      const onSelect = sinon.stub();
      const target = renderView(createInput({
        contentView: Lighthouse.LighthousePanel.ContentView.REPORT,
        reports: {items: [{id: 7, label: 'Report'}], selectedId: 7, onSelect},
      }));
      const select = getReportsSelect(target);

      select.value = '';
      select.dispatchEvent(new Event('change'));
      select.value = '7';
      select.dispatchEvent(new Event('change'));

      assert.deepEqual(onSelect.args, [[null], [7]]);
    });

    it('calls the toolbar callbacks', () => {
      const input = createInput({
        contentView: Lighthouse.LighthousePanel.ContentView.REPORT,
        reports: {items: [{id: 1, label: 'Report'}], selectedId: 1, onSelect: sinon.stub()},
      });
      const target = renderView(input);

      const {newReportButton, clearAllButton, settingsButton} = getToolbarButtons(target);
      newReportButton.click();
      clearAllButton.click();
      settingsButton.click();

      sinon.assert.calledOnce(input.onNewReport as sinon.SinonStub);
      sinon.assert.calledOnce(input.onClearAll as sinon.SinonStub);
      sinon.assert.calledOnceWithExactly(input.onShowSettingsPaneChanged as sinon.SinonStub, true);
    });

    it('shows the settings toolbar in the settings pane of the start view', () => {
      const settings = Common.Settings.Settings.instance();
      const onChange = sinon.stub();
      const target = renderView(createInput({
        showSettingsPane: true,
        settingsCheckboxes: [{
          setting: settings.createSetting('test-clear-storage', true, Common.Settings.SettingStorageType.LOCAL),
          title: 'Clear storage' as Platform.UIString.LocalizedString,
          description: 'Clear storage description' as Platform.UIString.LocalizedString,
        }],
        settingsDropdowns: [{
          name: 'test-throttling',
          title: 'Throttling method' as Platform.UIString.LocalizedString,
          description: 'Throttling description' as Platform.UIString.LocalizedString,
          options: [
            {label: 'Simulated' as Platform.UIString.LocalizedString, value: 'simulate'},
            {label: 'DevTools' as Platform.UIString.LocalizedString, value: 'devtools'},
          ],
          value: 'devtools',
          learnMore: urlString`https://example.com/throttling`,
          onChange,
        }],
      }));

      const settingsPane = getSettingsPane(target);
      assert.isFalse(settingsPane.hasAttribute('hidden'));
      const toolbar = settingsPane.querySelector('devtools-toolbar.lighthouse-settings-toolbar');
      assert.isOk(toolbar);
      const checkbox = toolbar.querySelector<UI.UIUtils.CheckboxLabel>('devtools-checkbox');
      assert.isOk(checkbox);
      assert.strictEqual(checkbox.textContent, 'Clear storage');
      assert.strictEqual(checkbox.getAttribute('title'), 'Clear storage description');
      assert.isTrue(checkbox.checked);

      const select = toolbar.querySelector('select');
      assert.isOk(select);
      assert.strictEqual(select.getAttribute('aria-label'), 'Throttling method');
      assert.strictEqual(select.getAttribute('title'), 'Throttling description');
      assert.deepEqual([...select.options].map(option => option.value), ['simulate', 'devtools']);
      assert.strictEqual(select.value, 'devtools');
      const link = toolbar.querySelector('devtools-link');
      assert.isOk(link);
      assert.strictEqual(link.getAttribute('href'), 'https://example.com/throttling');

      select.value = 'simulate';
      select.dispatchEvent(new Event('change'));
      sinon.assert.calledOnceWithExactly(onChange, 'simulate');
    });

    it('passes the start view params to the start view widget', async () => {
      const onStart = sinon.spy();
      const input = createInput({
        mode: 'timespan',
        startButtonEnabled: false,
        unauditableExplanation: 'Cannot audit this page.',
        warningText: 'Stored data may affect results.',
        onStart,
      });
      const target = renderView(input);
      await UI.Widget.Widget.allUpdatesComplete;

      const startViewElement =
          target.querySelector<UI.Widget.WidgetElement<UI.Widget.Widget>>('devtools-widget[autofocus]');
      assert.isOk(startViewElement);
      const startView = startViewElement.getWidget();
      assert.instanceOf(startView, Lighthouse.LighthouseStartView.StartView);
      const startButton = startView.contentElement.querySelector<HTMLButtonElement>(
          '.lighthouse-start-button-container devtools-button');
      assert.isOk(startButton);
      assert.strictEqual(startButton.textContent, 'Start timespan');
      assert.isTrue(startButton.disabled);
      assert.strictEqual(startView.contentElement.querySelector('.lighthouse-help-text')?.textContent,
                         'Cannot audit this page.');
      assert.strictEqual(startView.contentElement.querySelector('.lighthouse-warning-text')?.textContent,
                         'Stored data may affect results.');

      Lighthouse.LighthousePanel.DEFAULT_VIEW(createInput({startButtonEnabled: true, onStart}), {}, target);
      await UI.Widget.Widget.allUpdatesComplete;
      assert.isFalse(startButton.disabled);
      startButton.click();
      sinon.assert.calledOnce(onStart);
    });

    it('sets autofocus on the start view widget only when the start view is shown', async () => {
      const target = renderView(createInput());
      await UI.Widget.Widget.allUpdatesComplete;
      const startViewElement =
          target.querySelector<UI.Widget.WidgetElement<UI.Widget.Widget>>('devtools-widget[autofocus]');
      assert.isOk(startViewElement);
      const startButton = startViewElement.getWidget()?.contentElement.querySelector(
          '.lighthouse-start-button-container devtools-button[autofocus]');
      assert.instanceOf(startButton, HTMLElement);

      Lighthouse.LighthousePanel.DEFAULT_VIEW(createInput({contentView: Lighthouse.LighthousePanel.ContentView.REPORT}),
                                              {}, target);
      assert.isNull(target.querySelector('devtools-widget[autofocus]'));
    });

    it('renders and clears the report widget based on contentView and report', () => {
      const output: LighthouseModule.LighthousePanel.ViewOutput = {};
      const target = renderView(createInput({
                                  contentView: Lighthouse.LighthousePanel.ContentView.REPORT,
                                  report: LH_REPORT.lhr,
                                }),
                                output);
      const resultsContainer = target.querySelector('.lighthouse-results-container');
      assert.isOk(resultsContainer);
      const reportWidgetEl = resultsContainer.querySelector<
          UI.Widget.WidgetElement<LighthouseModule.LighthouseReportRenderer.LighthouseReportRenderer>>(
          'devtools-widget');
      assert.isOk(reportWidgetEl);
      assert.strictEqual(reportWidgetEl.getWidget()?.report, LH_REPORT.lhr);
      assert.isFunction(output.focusReportUrl);

      Lighthouse.LighthousePanel.DEFAULT_VIEW(
          createInput({contentView: Lighthouse.LighthousePanel.ContentView.START, report: LH_REPORT.lhr}), {}, target);
      assert.lengthOf(resultsContainer.children, 0);
    });

    it('handles Escape in the results when the report tools menu is open', () => {
      const target = renderView(createInput({contentView: Lighthouse.LighthousePanel.ContentView.REPORT}));
      const resultsContainer = target.querySelector('.lighthouse-results-container');
      assert.isOk(resultsContainer);
      const toolsButton = resultsContainer.appendChild(document.createElement('button'));
      toolsButton.classList.add('lh-tools__button');

      const closedMenuEvent = new KeyboardEvent('keydown', {key: 'Escape', bubbles: true});
      toolsButton.dispatchEvent(closedMenuEvent);
      assert.isNotOk(closedMenuEvent.handled);

      toolsButton.classList.add('lh-active');
      const openMenuEvent = new KeyboardEvent('keydown', {key: 'Escape', bubbles: true});
      toolsButton.dispatchEvent(openMenuEvent);
      assert.isTrue(openMenuEvent.handled);
    });

    it('marks the target while a run is in progress', () => {
      const target = renderView(createInput({inProgress: true}));
      assert.isTrue(target.classList.contains('in-progress'));

      Lighthouse.LighthousePanel.DEFAULT_VIEW(createInput({inProgress: false}), {}, target);
      assert.isFalse(target.classList.contains('in-progress'));
    });
  });
});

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
    // Keep the report selector label deterministic across timezones.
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
});

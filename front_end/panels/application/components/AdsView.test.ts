// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import * as sinon from 'sinon';

import * as Common from '../../../core/common/common.js';
import * as Platform from '../../../core/platform/platform.js';
import * as SDK from '../../../core/sdk/sdk.js';
import type * as Protocol from '../../../generated/protocol.js';
import {findMenuItemWithLabel, getMenuItemLabels} from '../../../testing/ContextMenuHelpers.js';
import {raf, renderElementIntoDOM} from '../../../testing/DOMHelpers.js';
import {cleanTestDOM} from '../../../testing/DOMHooks.js';
import {createTarget} from '../../../testing/EnvironmentHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../../testing/LocaleHelpers.js';
import {MockCDPConnection} from '../../../testing/MockCDPConnection.js';
import {setUpEnvironment} from '../../../testing/OverridesHelpers.js';
import {
  activate,
  FRAME,
  getEffectivePayload,
  getInitializedResourceTreeModel,
  getMainFrame,
  MAIN_FRAME_ID,
  navigate,
} from '../../../testing/ResourceTreeHelpers.js';
import {setupRuntimeHooks} from '../../../testing/RuntimeHelpers.js';
import {createViewFunctionStub, type ViewFunctionStub} from '../../../testing/ViewFunctionHelpers.js';
import * as RenderCoordinator from '../../../ui/components/render_coordinator/render_coordinator.js';
import type * as Components from '../../../ui/legacy/components/utils/utils.js';
import * as UI from '../../../ui/legacy/legacy.js';

import * as ApplicationComponents from './components.js';

const {urlString} = Platform.DevToolsPath;

type MaybePromise<T> = T|Promise<T>;
type AdsViewStub = ViewFunctionStub<typeof ApplicationComponents.AdsView.AdsView>;
type ViewInput = ApplicationComponents.AdsView.ViewInput;

describe('AdsView', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  setupRuntimeHooks();
  const NO_AD_METRICS: Protocol.Ads.AdMetrics = {
    viewportAdDensityByArea: 0,
    averageViewportAdDensityByArea: 0,
    viewportAdCount: 0,
    averageViewportAdCount: 0,
    totalAdCpuTime: 0,
    totalAdNetworkBytes: 0,
    updateAdFrames: [],
    removeAdFrames: [],
  };

  let target: SDK.Target.Target;
  let prerenderTarget: SDK.Target.Target;
  let connection: MockCDPConnection;
  let clock: sinon.SinonFakeTimers;
  let getFrameStub: sinon.SinonStubbedMember<SDK.FrameManager.FrameManager['getFrame']>;

  let originalResizeObserver: typeof ResizeObserver;

  // Creates the node of an element with the given ID, which its DOM model tracks.
  function createTrackedNode(elementId: string): {
    node: sinon.SinonStubbedInstance<SDK.DOMModel.DOMNode>,
    domModel: sinon.SinonStubbedInstance<SDK.DOMModel.DOMModel>,
  } {
    const node = sinon.createStubInstance(SDK.DOMModel.DOMNode);
    node.getAttribute.withArgs('id').returns(elementId);
    const domModel = sinon.createStubInstance(SDK.DOMModel.DOMModel);
    domModel.nodeForId.returns(node);
    node.domModel.returns(domModel);
    return {node, domModel};
  }

  beforeEach(() => {
    // Stub ResizeObserver to prevent errors in tests caused by the data grid's internal
    // size monitoring, which relies on a functional ResizeObserver.
    originalResizeObserver = globalThis.ResizeObserver;
    globalThis.ResizeObserver = (class {
                                  observe(): void {
                                  }
                                  unobserve(): void {
                                  }
                                  disconnect(): void {
                                  }
                                }) as unknown as typeof ResizeObserver;

    clock = sinon.useFakeTimers({
      toFake: ['setTimeout', 'clearTimeout'],
    });
    connection = new MockCDPConnection();
    connection.setSuccessHandler('Ads.getAdMetrics', () => ({
                                                       metrics: {
                                                         viewportAdDensityByArea: 10,
                                                         averageViewportAdDensityByArea: 5,
                                                         viewportAdCount: 5,
                                                         averageViewportAdCount: 2,
                                                         totalAdCpuTime: 150,
                                                         totalAdNetworkBytes: 2048,
                                                         updateAdFrames: [],
                                                         removeAdFrames: [],
                                                       },
                                                     }));
    connection.setSuccessHandler('Ads.getAdScripts', () => ({
                                                       newScripts: [],
                                                     }));

    setUpEnvironment();
    const tabTarget = createTarget({type: SDK.Target.Type.TAB, connection});
    prerenderTarget = createTarget({parentTarget: tabTarget, subtype: 'prerender'});
    target = createTarget({parentTarget: tabTarget});

    getFrameStub = sinon.stub(SDK.FrameManager.FrameManager.instance(), 'getFrame').callsFake((frameId: string) => {
      const {node: ownerNode} = createTrackedNode(`ad-iframe-${frameId}`);
      return {
        id: frameId,
        resourceTreeModel: () => ({
          target: () => target,
        }),
        getOwnerDeferredDOMNode: async () => {
          return {
            resolvePromise: async () => ownerNode,
          } as unknown as SDK.DOMModel.DeferredDOMNode;
        },
      } as unknown as SDK.ResourceTreeModel.ResourceTreeFrame;
    });
  });

  afterEach(async () => {
    cleanTestDOM();
    await raf();
    await RenderCoordinator.done();
    // Flush RenderCoordinator's DEADLOCK_TIMEOUT (1500ms).
    // RenderCoordinator sets a 1500ms timeout to detect deadlocks. When using fake timers,
    // this timeout is tracked by TrackAsyncOperations. If we don't advance the clock,
    // the test runner will fail, complaining about a dangling setTimeout promise.
    clock.tick(1500);
    globalThis.ResizeObserver = originalResizeObserver;
  });

  it('renders initial state correctly', async () => {
    const panel = new ApplicationComponents.AdsView.AdsView();
    await panel.updateComplete;
    await RenderCoordinator.done();
    assert.include(panel.contentElement.textContent, 'Viewport ad density');
    assert.include(panel.contentElement.textContent, '0%');
    assert.include(panel.contentElement.textContent, '0.00%');
    assert.include(panel.contentElement.textContent, '0');
    assert.include(panel.contentElement.textContent, '0.00');
    assert.include(panel.contentElement.textContent, '0\xa0B');
    assert.include(panel.contentElement.textContent, '0\xa0ms');
  });

  it('polls and renders ad metrics', async () => {
    const panel = new ApplicationComponents.AdsView.AdsView();
    renderElementIntoDOM(panel);

    // Wait for the initial poll to resolve
    await panel.updateComplete;
    await RenderCoordinator.done();

    assert.include(panel.contentElement.textContent, '10%');
    assert.include(panel.contentElement.textContent, '5.00%');
    assert.include(panel.contentElement.textContent, '5');
    assert.include(panel.contentElement.textContent, '2.00');
    assert.include(panel.contentElement.textContent, '2.0\xa0kB');
    assert.include(panel.contentElement.textContent, '150\xa0ms');

    panel.detach();
  });

  it('clears metrics on primary page changed', async () => {
    const panel = new ApplicationComponents.AdsView.AdsView();
    renderElementIntoDOM(panel);

    const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
    assert.exists(resourceTreeModel);

    // Wait for the initial poll to resolve
    await panel.updateComplete;
    await RenderCoordinator.done();
    assert.include(panel.contentElement.textContent, '10%');  // verify data was loaded

    // Simulate primary page changed, but first update the mock to return 0
    connection.setHandler('Ads.getAdMetrics', null);
    connection.setSuccessHandler('Ads.getAdMetrics', () => ({
                                                       metrics: {
                                                         viewportAdDensityByArea: 0,
                                                         averageViewportAdDensityByArea: 0,
                                                         viewportAdCount: 0,
                                                         averageViewportAdCount: 0,
                                                         totalAdCpuTime: 0,
                                                         totalAdNetworkBytes: 0,
                                                         updateAdFrames: [],
                                                         removeAdFrames: [],
                                                       },
                                                     }));
    connection.setHandler('Ads.getAdScripts', null);
    connection.setSuccessHandler('Ads.getAdScripts', () => ({
                                                       newScripts: [],
                                                     }));

    resourceTreeModel.dispatchEventToListeners(SDK.ResourceTreeModel.Events.PrimaryPageChanged, {
      frame: {} as SDK.ResourceTreeModel.ResourceTreeFrame,
      type: SDK.ResourceTreeModel.PrimaryPageChangeType.NAVIGATION,
    });

    await panel.updateComplete;
    await RenderCoordinator.done();
    // Should be reset to 0s
    assert.include(panel.contentElement.textContent, 'Viewport ad density');
    assert.include(panel.contentElement.textContent, '0%');
    assert.include(panel.contentElement.textContent, '0.00%');
    assert.include(panel.contentElement.textContent, '0');
    assert.include(panel.contentElement.textContent, '0.00');
    assert.include(panel.contentElement.textContent, '0\xa0B');
    assert.include(panel.contentElement.textContent, '0\xa0ms');

    panel.detach();
  });

  it('renders ad frames in data grid and handles updates/removals', async () => {
    let callCount = 0;
    connection.setHandler('Ads.getAdMetrics', null);
    connection.setSuccessHandler('Ads.getAdMetrics', () => {
      callCount++;
      if (callCount === 1) {
        return {
          metrics: {
            viewportAdDensityByArea: 0,
            averageViewportAdDensityByArea: 0,
            viewportAdCount: 0,
            averageViewportAdCount: 0,
            totalAdCpuTime: 0,
            totalAdNetworkBytes: 0,
            updateAdFrames: [
              {
                frameId: 'frame-1' as Protocol.Page.FrameId,
                initialOrigin: 'https://example.com',
                cpuTime: 100,
                networkBytes: 1024,
              },
              {
                frameId: 'frame-2' as Protocol.Page.FrameId,
                initialOrigin: 'https://example2.com',
                cpuTime: 50,
                networkBytes: 1024,
              },
            ],
            removeAdFrames: [],
          },
        };
      }
      return {
        metrics: {
          viewportAdDensityByArea: 0,
          averageViewportAdDensityByArea: 0,
          viewportAdCount: 0,
          averageViewportAdCount: 0,
          totalAdCpuTime: 0,
          totalAdNetworkBytes: 0,
          updateAdFrames: [],
          removeAdFrames: ['frame-1' as Protocol.Page.FrameId],
        },
      };
    });

    const panel = new ApplicationComponents.AdsView.AdsView();
    renderElementIntoDOM(panel);

    // Wait for the initial poll and subsequent async element ID fetches to resolve
    await panel.updateComplete;
    await RenderCoordinator.done();

    assert.include(panel.contentElement.textContent, 'Ad iframes (total 2)');
    assert.include(panel.contentElement.textContent, 'ad-iframe-frame-1');
    assert.include(panel.contentElement.textContent, 'https://example.com');
    assert.include(panel.contentElement.textContent, '100\xa0ms');
    assert.include(panel.contentElement.textContent, '1.0\xa0kB');
    assert.include(panel.contentElement.textContent, 'ad-iframe-frame-2');
    assert.include(panel.contentElement.textContent, 'https://example2.com');
    assert.include(panel.contentElement.textContent, '50\xa0ms');

    // Wait for the next poll
    await clock.tickAsync(600);
    await panel.updateComplete;
    await RenderCoordinator.done();

    assert.include(panel.contentElement.textContent, 'Ad iframes (total 1)');
    assert.notInclude(panel.contentElement.textContent, 'https://example.com');
    assert.include(panel.contentElement.textContent, 'https://example2.com');

    panel.detach();
  });

  it('sorts ad frames when data grid header is clicked', async () => {
    let callCount = 0;
    connection.setHandler('Ads.getAdMetrics', null);
    connection.setSuccessHandler('Ads.getAdMetrics', () => {
      callCount++;
      if (callCount === 1) {
        return {
          metrics: {
            viewportAdDensityByArea: 0,
            averageViewportAdDensityByArea: 0,
            viewportAdCount: 0,
            averageViewportAdCount: 0,
            totalAdCpuTime: 0,
            totalAdNetworkBytes: 0,
            updateAdFrames: [
              {
                frameId: 'frame-1' as Protocol.Page.FrameId,
                initialOrigin: 'https://example.com',
                cpuTime: 100,
                networkBytes: 1024,
              },
              {
                frameId: 'frame-2' as Protocol.Page.FrameId,
                initialOrigin: 'https://example2.com',
                cpuTime: 50,
                networkBytes: 2048,
              },
            ],
            removeAdFrames: [],
          },
        };
      }
      return {
        metrics: {
          viewportAdDensityByArea: 0,
          averageViewportAdDensityByArea: 0,
          viewportAdCount: 0,
          averageViewportAdCount: 0,
          totalAdCpuTime: 0,
          totalAdNetworkBytes: 0,
          updateAdFrames: [],
          removeAdFrames: [],
        },
      };
    });

    const panel = new ApplicationComponents.AdsView.AdsView();
    renderElementIntoDOM(panel);

    // Wait for the initial poll and subsequent async element ID fetches to resolve
    await panel.updateComplete;
    await RenderCoordinator.done();

    const dataGrid = panel.contentElement.querySelector('devtools-data-grid');
    assert.isNotNull(dataGrid);

    // Initial order: frame-1, then frame-2 (based on data returned)
    assert.isNotNull(dataGrid.shadowRoot);
    const internalDataGrid = dataGrid.shadowRoot.querySelector('.data-grid');
    assert.isNotNull(internalDataGrid);
    let rows = Array.from(internalDataGrid.querySelectorAll('tbody tr.data-grid-data-grid-node'));
    assert.include(rows[0].textContent, 'frame-1');
    assert.include(rows[1].textContent, 'frame-2');

    const cpuTimeHeader = internalDataGrid.querySelector('th.cpuTime-column');
    assert.isNotNull(cpuTimeHeader);

    // First click sorts ascending by default (50, 100, meaning frame-2 then frame-1)
    cpuTimeHeader.dispatchEvent(new MouseEvent('click', {bubbles: true, composed: true}));
    await panel.updateComplete;
    await RenderCoordinator.done({waitForWork: true});
    rows = Array.from(internalDataGrid.querySelectorAll('tbody tr.data-grid-data-grid-node'));
    assert.include(rows[0].textContent, 'frame-2');
    assert.include(rows[1].textContent, 'frame-1');

    // Second click sorts descending (100, 50, meaning frame-1 then frame-2)
    cpuTimeHeader.dispatchEvent(new MouseEvent('click', {bubbles: true, composed: true}));
    await panel.updateComplete;
    await RenderCoordinator.done({waitForWork: true});
    rows = Array.from(internalDataGrid.querySelectorAll('tbody tr.data-grid-data-grid-node'));
    assert.include(rows[0].textContent, 'frame-1');
    assert.include(rows[1].textContent, 'frame-2');

    panel.detach();
  });

  it('toggles ad highlights when the checkbox is clicked', async () => {
    const panel = new ApplicationComponents.AdsView.AdsView();
    renderElementIntoDOM(panel);
    await panel.updateComplete;
    await RenderCoordinator.done();

    const setting = Common.Settings.Settings.instance().resolve(SDK.SDKSettings.showAdHighlightsSettingDescriptor);
    setting.set(false);
    await panel.updateComplete;
    await RenderCoordinator.done();

    const devtoolsCheckbox = panel.contentElement.querySelector('devtools-checkbox');
    assert.isNotNull(devtoolsCheckbox);
    assert.isFalse(devtoolsCheckbox.checked, 'Checkbox should initially be unchecked');

    // Click the checkbox
    devtoolsCheckbox.click();
    await panel.updateComplete;
    await RenderCoordinator.done();

    assert.isTrue(setting.get(), 'Setting should be true after checking the box');
    assert.isTrue(devtoolsCheckbox.checked, 'Checkbox should be checked after click');

    panel.detach();
  });

  describe('ad frame row', () => {
    const FRAME_ID = 'frame-1' as Protocol.Page.FrameId;

    let frame: sinon.SinonStubbedInstance<SDK.ResourceTreeModel.ResourceTreeFrame>;
    let ownerNode: sinon.SinonStubbedInstance<SDK.DOMModel.DOMNode>;
    let ownerDomModel: sinon.SinonStubbedInstance<SDK.DOMModel.DOMModel>;

    function setOwnerNode(node: SDK.DOMModel.DOMNode|null): sinon.SinonStubbedInstance<SDK.DOMModel.DeferredDOMNode> {
      const deferredNode = sinon.createStubInstance(SDK.DOMModel.DeferredDOMNode);
      deferredNode.resolvePromise.resolves(node);
      frame.getOwnerDeferredDOMNode.resolves(deferredNode);
      return deferredNode;
    }

    beforeEach(() => {
      ({node: ownerNode, domModel: ownerDomModel} = createTrackedNode('ad-iframe'));
      frame = sinon.createStubInstance(SDK.ResourceTreeModel.ResourceTreeFrame);
      setOwnerNode(ownerNode);
      getFrameStub.withArgs(FRAME_ID).returns(frame);

      const metrics: Protocol.Ads.AdMetrics = {
        ...NO_AD_METRICS,
        updateAdFrames: [{frameId: FRAME_ID, initialOrigin: 'https://example.com', cpuTime: 100, networkBytes: 1024}],
      };
      connection.setHandler('Ads.getAdMetrics', null);
      connection.setSuccessHandler('Ads.getAdMetrics', () => ({metrics}));
    });

    async function showAdsView() {
      const view = createViewFunctionStub(ApplicationComponents.AdsView.AdsView);
      const adsView = new ApplicationComponents.AdsView.AdsView(view);
      renderElementIntoDOM(adsView);
      // The owner element is resolved asynchronously, once the first poll has reported the ad frame.
      let input = await view.nextInput;
      while (!input.adFrames.some(adFrame => adFrame.elementId)) {
        input = await view.nextInput;
      }
      return {adsView, view, input};
    }

    it('passes the owner element of an ad frame to the view', async () => {
      const {input} = await showAdsView();

      assert.strictEqual(input.adFrames[0].elementId, 'ad-iframe');
      assert.strictEqual(input.adFrames[0].ownerNode, ownerNode);
    });

    it('passes no owner element to the view for an ad frame that has none', async () => {
      frame.getOwnerDeferredDOMNode.resolves(null);

      const {input} = await showAdsView();

      assert.strictEqual(input.adFrames[0].elementId, '<unnamed>');
      assert.isNull(input.adFrames[0].ownerNode);
    });

    it('retries resolving the owner element of an ad frame when resolvePromise returns null', async () => {
      const deferredNode = setOwnerNode(ownerNode);
      deferredNode.resolvePromise.onFirstCall().resolves(null);

      const view = createViewFunctionStub(ApplicationComponents.AdsView.AdsView);
      const adsView = new ApplicationComponents.AdsView.AdsView(view);
      renderElementIntoDOM(adsView);
      await adsView.updateComplete;
      await clock.tickAsync(0);

      assert.strictEqual(view.input.adFrames[0].elementId, '');
      assert.isNull(view.input.adFrames[0].ownerNode);

      await clock.tickAsync(500);
      let input = view.input;
      while (!input.adFrames[0].elementId) {
        input = await view.nextInput;
      }

      assert.strictEqual(input.adFrames[0].elementId, 'ad-iframe');
      assert.strictEqual(input.adFrames[0].ownerNode, ownerNode);
      sinon.assert.calledTwice(deferredNode.resolvePromise);
    });

    it('stops retrying to resolve the owner element of an ad frame after capped retries', async () => {
      const deferredNode = setOwnerNode(null);

      const view = createViewFunctionStub(ApplicationComponents.AdsView.AdsView);
      const adsView = new ApplicationComponents.AdsView.AdsView(view);
      renderElementIntoDOM(adsView);
      await adsView.updateComplete;
      await clock.tickAsync(0);

      assert.strictEqual(view.input.adFrames[0].elementId, '');

      // First two retries (polls at 500 ms and 1000 ms) keep waiting.
      await clock.tickAsync(1000);
      await adsView.updateComplete;
      assert.strictEqual(view.input.adFrames[0].elementId, '');

      // Third retry (poll at 1500 ms) hits the cap and falls back to <unnamed>.
      await clock.tickAsync(500);
      let input = view.input;
      while (!input.adFrames[0].elementId) {
        input = await view.nextInput;
      }
      assert.strictEqual(input.adFrames[0].elementId, '<unnamed>');
      assert.isNull(input.adFrames[0].ownerNode);
      sinon.assert.callCount(deferredNode.resolvePromise, 4);

      // Subsequent polls make no further CDP calls for this frame.
      await clock.tickAsync(1000);
      sinon.assert.callCount(frame.getOwnerDeferredDOMNode, 4);
      sinon.assert.callCount(deferredNode.resolvePromise, 4);
    });

    it('resolves the owner element of an ad frame again when the DOM model stops tracking its node', async () => {
      const {view} = await showAdsView();
      const {node: newOwnerNode} = createTrackedNode('ad-iframe');
      setOwnerNode(newOwnerNode);

      // The DOM model does this when the ad iframe navigates.
      ownerDomModel.nodeForId.returns(null);
      await clock.tickAsync(500);

      let input = view.input;
      while (input.adFrames[0].ownerNode === ownerNode) {
        input = await view.nextInput;
      }
      assert.strictEqual(input.adFrames[0].ownerNode, newOwnerNode);
    });

    it('passes the number of frames nested under an ad frame to the view', async () => {
      const CHILD_ID = 'child' as Protocol.Page.FrameId;
      const OOPIF_ID = 'oopif' as Protocol.Page.FrameId;
      const model = await getInitializedResourceTreeModel(target);
      model.frameAttached(MAIN_FRAME_ID, null);
      model.frameAttached(FRAME_ID, MAIN_FRAME_ID);
      model.frameAttached('sibling' as Protocol.Page.FrameId, MAIN_FRAME_ID);
      model.frameAttached(CHILD_ID, FRAME_ID);
      // An out-of-process iframe is the main frame of its own target.
      const oopifModel = await getInitializedResourceTreeModel(createTarget({parentTarget: target}));
      oopifModel.frameAttached(OOPIF_ID, CHILD_ID);
      oopifModel.frameAttached('oopif-child' as Protocol.Page.FrameId, OOPIF_ID);

      const {adsView, view, input} = await showAdsView();

      assert.strictEqual(input.adFrames[0].subframeCount, 3);

      // The next poll picks up changes to the frame tree.
      oopifModel.frameDetached(OOPIF_ID, false);
      await clock.tickAsync(500);
      await adsView.updateComplete;

      assert.strictEqual(view.input.adFrames[0].subframeCount, 1);
    });

    it('hides the node highlight when the mouse leaves a row or the ad iframes table', async () => {
      const hideDOMNodeHighlight = sinon.stub(SDK.OverlayModel.OverlayModel, 'hideDOMNodeHighlight');
      const {input} = await showAdsView();

      input.onAdFramesMouseLeave();

      sinon.assert.calledOnce(hideDOMNodeHighlight);
    });

    it('shows the details of an ad frame from the context menu', async () => {
      const {input} = await showAdsView();
      const reveal = sinon.stub(Common.Revealer.RevealerRegistry.instance(), 'reveal').resolves();
      const contextMenu = new UI.ContextMenu.ContextMenu(new MouseEvent('contextmenu'));

      input.onAdFrameContextMenu(contextMenu, FRAME_ID);

      assert.deepEqual(getMenuItemLabels(contextMenu.viewSection()), ['Show iframe details']);
      const item = findMenuItemWithLabel(contextMenu.viewSection(), 'Show iframe details');
      assert.exists(item);
      contextMenu.invokeHandler(item.id());
      sinon.assert.calledOnceWithExactly(reveal, frame, false);
    });
  });

  describe('polling', () => {
    const FRAME_ID = 'frame-1' as Protocol.Page.FrameId;
    const OTHER_FRAME_ID = 'frame-2' as Protocol.Page.FrameId;
    const AD_FRAME: Protocol.Ads.AdFrameData = {
      frameId: FRAME_ID,
      initialOrigin: 'https://ads.example',
      cpuTime: 100,
      networkBytes: 1024,
    };
    // A later update for AD_FRAME, which comes without the initial origin.
    const AD_FRAME_UPDATE: Protocol.Ads.AdFrameData = {
      frameId: FRAME_ID,
      cpuTime: 250,
      networkBytes: 4096,
    };
    const OTHER_AD_FRAME: Protocol.Ads.AdFrameData = {
      frameId: OTHER_FRAME_ID,
      initialOrigin: 'https://other-ads.example',
      cpuTime: 10,
      networkBytes: 20,
    };

    // Answers the `Ads.getAdMetrics` requests with the given metrics, in order.
    // A promise delays its response.
    function respondToAdMetricsRequests(...responses: Array<MaybePromise<Partial<Protocol.Ads.AdMetrics>>>): void {
      connection.setHandler('Ads.getAdMetrics', null);
      connection.setSuccessHandler('Ads.getAdMetrics',
                                   async () => ({metrics: {...NO_AD_METRICS, ...await responses.shift()}}));
    }

    // Does the same for the `Ads.getAdScripts` requests.
    function respondToAdScriptsRequests(...responses: Array<MaybePromise<Protocol.Ads.AdScript[]>>): void {
      connection.setHandler('Ads.getAdScripts', null);
      connection.setSuccessHandler('Ads.getAdScripts', async () => ({newScripts: await responses.shift() ?? []}));
    }

    function adScript(scriptId: string): Protocol.Ads.AdScript {
      return {scriptId: scriptId as Protocol.Runtime.ScriptId, provenance: {}};
    }

    function showAdsView(): {adsView: ApplicationComponents.AdsView.AdsView, view: AdsViewStub} {
      const view = createViewFunctionStub(ApplicationComponents.AdsView.AdsView);
      const adsView = new ApplicationComponents.AdsView.AdsView(view);
      renderElementIntoDOM(adsView);
      return {adsView, view};
    }

    // Returns the view input once the pending responses have been processed.
    async function settledViewInput(adsView: ApplicationComponents.AdsView.AdsView,
                                    view: AdsViewStub): Promise<ViewInput> {
      await clock.tickAsync(0);
      await adsView.updateComplete;
      return view.input;
    }

    function shownFrameIds(input: ViewInput): Protocol.Page.FrameId[] {
      return input.adFrames.map(frame => frame.frameId);
    }

    function shownScriptIds(input: ViewInput): Protocol.Runtime.ScriptId[] {
      return input.adScripts.map(script => script.scriptId);
    }

    function navigatePrimaryPage(): void {
      navigate(getMainFrame(target));
    }

    // The target of the prerendered page replaces `target` as the primary page target.
    function activatePrerenderedPage(): void {
      const targetInfo = prerenderTarget.targetInfo();
      assert.exists(targetInfo);
      target.dispose('target terminated');
      prerenderTarget.updateTargetInfo({...targetInfo, subtype: undefined});
      activate(prerenderTarget);
    }

    beforeEach(() => {
      // The debugger model of either page knows every ad script, as an external script.
      for (const pageTarget of [target, prerenderTarget]) {
        const debuggerModel = pageTarget.model(SDK.DebuggerModel.DebuggerModel);
        assert.exists(debuggerModel);
        sinon.stub(debuggerModel, 'scriptForId').callsFake((scriptId: string) => {
          const script = sinon.createStubInstance(SDK.Script.Script);
          script.sourceURL = urlString`https://ads.example/${scriptId}.js`;
          return script;
        });
      }
    });

    it('shows the ad metrics while the ad scripts are still pending', async () => {
      const adScripts = Promise.withResolvers<Protocol.Ads.AdScript[]>();
      respondToAdMetricsRequests({totalAdCpuTime: 150, updateAdFrames: [AD_FRAME]});
      respondToAdScriptsRequests(adScripts.promise);

      const {adsView, view} = showAdsView();
      const input = await settledViewInput(adsView, view);

      assert.strictEqual(input.metrics.totalAdCpuTime, 150);
      assert.deepEqual(shownFrameIds(input), [FRAME_ID]);

      // Let the poll finish.
      adScripts.resolve([]);
    });

    it('processes the ad metrics and ad scripts that arrive while the view is hidden', async () => {
      const adMetrics = Promise.withResolvers<Partial<Protocol.Ads.AdMetrics>>();
      const adScripts = Promise.withResolvers<Protocol.Ads.AdScript[]>();
      // The backend reports an ad script, and an ad frame's initial origin, only once.
      respondToAdMetricsRequests(adMetrics.promise, {updateAdFrames: [AD_FRAME_UPDATE]});
      respondToAdScriptsRequests(adScripts.promise);
      const {adsView, view} = showAdsView();

      adsView.hideWidget();
      adMetrics.resolve({updateAdFrames: [AD_FRAME]});
      adScripts.resolve([adScript('script-1')]);
      await clock.tickAsync(0);
      adsView.showWidget();
      const input = await settledViewInput(adsView, view);

      assert.deepEqual(shownFrameIds(input), [FRAME_ID]);
      assert.strictEqual(input.adFrames[0].initialOrigin, 'https://ads.example');
      assert.strictEqual(input.adFrames[0].rawCpuTime, 250);
      assert.deepEqual(shownScriptIds(input), ['script-1']);
    });

    it('does not show the ad frames of the previous page when the ad scripts arrive after a navigation', async () => {
      // While the page navigates, `Ads.getAdMetrics` is answered right away, but
      // `Ads.getAdScripts` only after `Page.frameNavigated`.
      const adScriptsOfNewPage = Promise.withResolvers<Protocol.Ads.AdScript[]>();
      respondToAdMetricsRequests({updateAdFrames: [AD_FRAME]}, {updateAdFrames: [AD_FRAME_UPDATE]});
      respondToAdScriptsRequests([adScript('script-1')], adScriptsOfNewPage.promise);
      const {adsView, view} = showAdsView();
      assert.deepEqual(shownFrameIds(await settledViewInput(adsView, view)), [FRAME_ID]);
      // The second poll, which is sent while the page navigates.
      await clock.tickAsync(500);

      navigatePrimaryPage();
      adScriptsOfNewPage.resolve([adScript('script-2')]);
      const input = await settledViewInput(adsView, view);

      assert.isEmpty(input.adFrames);
      assert.deepEqual(shownScriptIds(input), ['script-2']);
    });

    it('ignores the ad metrics of the previous page that arrive after a navigation', async () => {
      // The browser can still answer for the previous page after `Page.frameNavigated`.
      const adMetricsOfPreviousPage = Promise.withResolvers<Partial<Protocol.Ads.AdMetrics>>();
      respondToAdMetricsRequests({updateAdFrames: [AD_FRAME]}, adMetricsOfPreviousPage.promise);
      const {adsView, view} = showAdsView();
      assert.deepEqual(shownFrameIds(await settledViewInput(adsView, view)), [FRAME_ID]);
      await clock.tickAsync(500);

      navigatePrimaryPage();
      // The update for the dropped ad frame marks the whole response as stale.
      adMetricsOfPreviousPage.resolve({totalAdCpuTime: 150, updateAdFrames: [AD_FRAME_UPDATE, OTHER_AD_FRAME]});
      const input = await settledViewInput(adsView, view);

      assert.strictEqual(input.metrics.totalAdCpuTime, 0);
      assert.isEmpty(input.adFrames);
    });

    it('shows the ad frames that are reported along with the removal of an unknown ad frame', async () => {
      // `document.open()` clears the view but not the browser's state, so the
      // browser still reports that the ad frames of the old document are gone.
      respondToAdMetricsRequests({updateAdFrames: [AD_FRAME]},
                                 {removeAdFrames: [FRAME_ID], updateAdFrames: [OTHER_AD_FRAME]});
      const {adsView, view} = showAdsView();
      assert.deepEqual(shownFrameIds(await settledViewInput(adsView, view)), [FRAME_ID]);

      const mainFrame = getMainFrame(target);
      mainFrame.resourceTreeModel().documentOpened(getEffectivePayload(mainFrame.id, FRAME));
      await clock.tickAsync(500);
      const input = await settledViewInput(adsView, view);

      assert.deepEqual(shownFrameIds(input), [OTHER_FRAME_ID]);
    });

    it('ignores the responses of a target that is no longer the primary page target', async () => {
      const adMetrics = Promise.withResolvers<Partial<Protocol.Ads.AdMetrics>>();
      const adScripts = Promise.withResolvers<Protocol.Ads.AdScript[]>();
      respondToAdMetricsRequests(adMetrics.promise);
      respondToAdScriptsRequests(adScripts.promise);
      const {adsView, view} = showAdsView();

      activatePrerenderedPage();
      adMetrics.resolve({totalAdCpuTime: 150, updateAdFrames: [AD_FRAME]});
      adScripts.resolve([adScript('script-1')]);
      const input = await settledViewInput(adsView, view);

      assert.strictEqual(input.metrics.totalAdCpuTime, 0);
      assert.isEmpty(input.adFrames);
      assert.isEmpty(input.adScripts);
    });

    it('clears the data of the previous page when the page changes while the view is hidden', async () => {
      respondToAdMetricsRequests({updateAdFrames: [AD_FRAME]});
      respondToAdScriptsRequests([adScript('script-1')]);
      const {adsView, view} = showAdsView();
      assert.deepEqual(shownFrameIds(await settledViewInput(adsView, view)), [FRAME_ID]);

      adsView.hideWidget();
      navigatePrimaryPage();
      adsView.showWidget();
      const input = await settledViewInput(adsView, view);

      assert.isEmpty(input.adFrames);
      assert.isEmpty(input.adScripts);
    });

    it('keeps the ad scripts of the new page that arrive while the view is hidden', async () => {
      const adScriptsOfNewPage = Promise.withResolvers<Protocol.Ads.AdScript[]>();
      respondToAdMetricsRequests({updateAdFrames: [AD_FRAME]});
      respondToAdScriptsRequests([adScript('script-1')], adScriptsOfNewPage.promise);
      const {adsView, view} = showAdsView();
      assert.deepEqual(shownFrameIds(await settledViewInput(adsView, view)), [FRAME_ID]);
      // The second poll, which is sent while the page navigates.
      await clock.tickAsync(500);

      adsView.hideWidget();
      navigatePrimaryPage();
      adScriptsOfNewPage.resolve([adScript('script-2')]);
      await clock.tickAsync(0);
      adsView.showWidget();
      const input = await settledViewInput(adsView, view);

      assert.isEmpty(input.adFrames);
      assert.deepEqual(shownScriptIds(input), ['script-2']);
    });

    it('clears the ad scripts that arrived while the view was hidden when the page changes again', async () => {
      const adScripts = Promise.withResolvers<Protocol.Ads.AdScript[]>();
      respondToAdScriptsRequests(adScripts.promise);
      const {adsView, view} = showAdsView();

      adsView.hideWidget();
      navigatePrimaryPage();
      adScripts.resolve([adScript('script-1')]);
      await clock.tickAsync(0);
      navigatePrimaryPage();
      adsView.showWidget();
      const input = await settledViewInput(adsView, view);

      assert.isEmpty(input.adScripts);
    });

    it('stops listening for page changes once one has cleared the hidden view', async () => {
      const {adsView, view} = showAdsView();
      await settledViewInput(adsView, view);
      adsView.hideWidget();
      navigatePrimaryPage();
      await adsView.updateComplete;
      const {callCount} = view;

      // The view updates on every page change that it listens for.
      navigatePrimaryPage();
      await adsView.updateComplete;

      sinon.assert.callCount(view, callCount);
    });
  });

  describe('DEFAULT_VIEW', () => {
    const FRAME_ID = 'frame-1' as Protocol.Page.FrameId;

    let container: HTMLElement;

    beforeEach(() => {
      container = document.createElement('div');
      renderElementIntoDOM(container);
    });

    // Renders an ad frame into `container`, and returns its row in the ad iframes table.
    async function renderAdFrameRow(
        ownerNode: SDK.DOMModel.DOMNode|null,
        callbacks: Partial<ApplicationComponents.AdsView.ViewInput> = {}): Promise<Element> {
      const input: ApplicationComponents.AdsView.ViewInput = {
        metrics: NO_AD_METRICS,
        adFrames: [{
          frameId: FRAME_ID,
          elementId: 'ad-iframe',
          ownerNode,
          initialOrigin: 'https://example.com',
          cpuTime: '100\xa0ms',
          rawCpuTime: 100,
          networkBytes: '1.0\xa0kB',
          rawNetworkBytes: 1024,
          subframeCount: 3,
        }],
        adScripts: [],
        target: null,
        getLinkElement: () => document.createElement('span'),
        onAdFramesMouseLeave: () => {},
        onAdFrameContextMenu: () => {},
        ...callbacks,
      };
      ApplicationComponents.AdsView.DEFAULT_VIEW(input, undefined, container);
      // The data grids set up their columns asynchronously, in response to a
      // mutation observer. Wait for that to settle before the test ends.
      await raf();

      const row = container.querySelector('.ad-frames-data-grid table tr:nth-child(2)');
      assert.exists(row);
      return row;
    }

    // The data grid shows a copy of each row. Returns the copy of the given
    // row, which is the row that the user sees.
    async function shownAdFrameRow(row: Element): Promise<Element> {
      await RenderCoordinator.done();
      const shownRow = row.closest('devtools-data-grid')?.shadowRoot?.querySelector('tr.data-grid-data-grid-node');
      assert.exists(shownRow);
      return shownRow;
    }

    async function shownElementIdLink(row: Element): Promise<HTMLButtonElement> {
      const shownRow = await shownAdFrameRow(row);
      const link = shownRow.querySelector('td devtools-widget')?.shadowRoot?.querySelector('button');
      assert.exists(link);
      return link;
    }

    it('links the Element ID of an ad frame to its owner element', async () => {
      const ownerNode = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      const reveal = sinon.stub(Common.Revealer.RevealerRegistry.instance(), 'reveal').resolves();
      const row = await renderAdFrameRow(ownerNode);

      const link = await shownElementIdLink(row);
      assert.strictEqual(link.textContent?.trim(), 'ad-iframe');
      link.click();

      sinon.assert.calledOnceWithExactly(reveal, ownerNode, false);
      sinon.assert.calledOnce(ownerNode.scrollIntoView);
    });

    it('links the Element ID of an ad frame to its new owner element after that was resolved again', async () => {
      const newOwnerNode = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      const reveal = sinon.stub(Common.Revealer.RevealerRegistry.instance(), 'reveal').resolves();
      const row = await renderAdFrameRow(sinon.createStubInstance(SDK.DOMModel.DOMNode));
      await shownElementIdLink(row);

      await renderAdFrameRow(newOwnerNode);
      (await shownElementIdLink(row)).click();

      // The stubs of the two nodes are deeply equal, so compare by identity.
      sinon.assert.calledOnceWithExactly(reveal, sinon.match.same(newOwnerNode), false);
    });

    it('shows the Element ID of an ad frame without an owner element as plain text', async () => {
      const row = await renderAdFrameRow(null);

      const cell = (await shownAdFrameRow(row)).querySelector('td');
      assert.strictEqual(cell?.textContent, 'ad-iframe');
      assert.notExists(cell?.querySelector('devtools-widget'));
    });

    it('shows the subframe count of an ad frame', async () => {
      const row = await renderAdFrameRow(null);

      const cell = (await shownAdFrameRow(row)).querySelector('td.subframeCount-column');
      assert.strictEqual(cell?.textContent, '3');
    });

    it('forwards the mouse leaving the ad iframes table to onAdFramesMouseLeave', async () => {
      const onAdFramesMouseLeave = sinon.spy();
      const row = await renderAdFrameRow(null, {onAdFramesMouseLeave});
      const dataGrid = row.closest('devtools-data-grid');
      assert.exists(dataGrid);

      dataGrid.dispatchEvent(new MouseEvent('mouseleave'));

      sinon.assert.calledOnce(onAdFramesMouseLeave);
    });

    it('forwards the mouse leaving an ad frame row to onAdFramesMouseLeave', async () => {
      const onAdFramesMouseLeave = sinon.spy();
      const row = await renderAdFrameRow(null, {onAdFramesMouseLeave});

      (await shownAdFrameRow(row)).dispatchEvent(new MouseEvent('mouseleave'));

      sinon.assert.calledOnce(onAdFramesMouseLeave);
    });

    it('forwards the context menu of an ad frame row to onAdFrameContextMenu', async () => {
      const onAdFrameContextMenu = sinon.spy();
      const row = await renderAdFrameRow(null, {onAdFrameContextMenu});
      const contextMenu = new UI.ContextMenu.ContextMenu(new MouseEvent('contextmenu'));

      row.dispatchEvent(new CustomEvent('contextmenu', {detail: contextMenu}));

      sinon.assert.calledOnceWithExactly(onAdFrameContextMenu, contextMenu, FRAME_ID);
    });
  });

  it('renders ad scripts in data grid, dedupes by URL, and filters inline/anonymous/content scripts', async () => {
    let callCount = 0;
    connection.setHandler('Ads.getAdScripts', null);
    connection.setSuccessHandler('Ads.getAdScripts', () => {
      callCount++;
      if (callCount === 1) {
        return {
          newScripts: [
            {scriptId: 'script-1' as Protocol.Runtime.ScriptId},
            {scriptId: 'script-2' as Protocol.Runtime.ScriptId},
            {scriptId: 'script-3' as Protocol.Runtime.ScriptId},
            {scriptId: 'script-4' as Protocol.Runtime.ScriptId},
            {scriptId: 'script-5' as Protocol.Runtime.ScriptId},
          ] as Protocol.Ads.AdScript[],
        };
      }
      return {newScripts: []};
    });

    const debuggerModel = target.model(SDK.DebuggerModel.DebuggerModel);
    assert.exists(debuggerModel);
    sinon.stub(debuggerModel, 'scriptForId').callsFake((scriptId: string) => {
      const mockScript = {
        scriptId,
        sourceURL: '',
        isInlineScript: () => false,
        isContentScript: () => false,
      } as unknown as SDK.Script.Script;

      if (scriptId === 'script-1') {
        mockScript.sourceURL = urlString`https://example.com/ad.js`;
      } else if (scriptId === 'script-2') {
        mockScript.sourceURL = urlString`https://example.com/ad.js`;  // Duplicate URL
      } else if (scriptId === 'script-3') {
        mockScript.sourceURL = urlString`https://example.com/other-ad.js`;
      } else if (scriptId === 'script-4') {
        mockScript.sourceURL = urlString`https://example.com/index.html`;
        mockScript.isInlineScript = () => true;  // Inline script, should be filtered
      } else if (scriptId === 'script-5') {
        mockScript.sourceURL = urlString`https://example.com/content-script.js`;
        mockScript.isContentScript = () => true;  // Content script, should be filtered
      }
      return mockScript;
    });

    const panel = new ApplicationComponents.AdsView.AdsView();
    renderElementIntoDOM(panel);

    await panel.updateComplete;
    await RenderCoordinator.done();

    assert.include(panel.contentElement.textContent, 'Ad scripts (total 2)');
    assert.include(panel.contentElement.textContent, 'https://example.com/ad.js');
    assert.include(panel.contentElement.textContent, 'https://example.com/other-ad.js');
    assert.notInclude(panel.contentElement.textContent, 'https://example.com/index.html');
    assert.notInclude(panel.contentElement.textContent, 'https://example.com/content-script.js');

    panel.detach();
  });

  it('renders ad script provenance scenarios', async () => {
    let callCount = 0;
    connection.setHandler('Ads.getAdScripts', null);
    connection.setSuccessHandler('Ads.getAdScripts', () => {
      callCount++;
      if (callCount === 1) {
        return {
          newScripts: [
            {
              scriptId: 'script-4' as Protocol.Runtime.ScriptId,
              provenance: {
                adScriptAncestry: {
                  ancestryChain: [
                    {scriptId: 'script-2' as Protocol.Runtime.ScriptId},
                  ],
                },
              } as Protocol.Network.AdProvenance,
            },
            {
              scriptId: 'script-2' as Protocol.Runtime.ScriptId,
              provenance: {
                adScriptAncestry: {
                  ancestryChain: [
                    {scriptId: 'script-1' as Protocol.Runtime.ScriptId},
                  ],
                },
              } as Protocol.Network.AdProvenance,
            },
            {
              scriptId: 'script-3' as Protocol.Runtime.ScriptId,
            },
            {
              scriptId: 'script-1' as Protocol.Runtime.ScriptId,
              provenance: {
                filterlistRule: 'easylist-rule-1',
              } as Protocol.Network.AdProvenance,
            },
          ] as Protocol.Ads.AdScript[],
        };
      }
      return {newScripts: []};
    });

    const debuggerModel = target.model(SDK.DebuggerModel.DebuggerModel);
    assert.exists(debuggerModel);
    sinon.stub(debuggerModel, 'scriptForId').callsFake((scriptId: string) => {
      const mockScript = {
        scriptId,
        sourceURL: urlString`https://example.com/${scriptId}.js`,
        isInlineScript: () => false,
        isContentScript: () => false,
      } as unknown as SDK.Script.Script;
      return mockScript;
    });

    const panel = new ApplicationComponents.AdsView.AdsView();
    renderElementIntoDOM(panel);

    await panel.updateComplete;
    await RenderCoordinator.done({waitForWork: true});

    const dataGrid = panel.contentElement.querySelector('.ad-scripts-data-grid');
    assert.isNotNull(dataGrid);
    assert.isNotNull(dataGrid.shadowRoot);

    // Check that we have an aria-details element for each script
    const ariaDetailsDivs = panel.contentElement.querySelectorAll('div[aria-details]');
    assert.lengthOf(ariaDetailsDivs, 4, 'Should have one aria-details div per ad script');

    // Scenario 1: Filter list rule
    const script1Details = panel.contentElement.querySelector('div[aria-details="ad-tooltip-script-1"]');
    assert.isNotNull(script1Details);
    assert.include(script1Details.textContent, 'easylist-rule-1');

    // Scenario 2: Ad script ancestry and filter list rule
    const script2Details = panel.contentElement.querySelector('div[aria-details="ad-tooltip-script-2"]');
    assert.isNotNull(script2Details);
    assert.isDefined(script2Details.textContent);

    const script2Tooltip = panel.contentElement.querySelector('devtools-tooltip[id="ad-tooltip-script-2"]');
    assert.isNotNull(script2Tooltip);
    assert.include(script2Tooltip.textContent, 'Creator ad script ancestry');
    assert.include(script2Tooltip.textContent, 'Root script filter list rule');
    assert.include(script2Tooltip.textContent, 'easylist-rule-1');

    // The ancestry link should be rendered via the ScriptLocationLink widget (wrapped in devtools-widget).
    const widget = script2Details.querySelector<UI.Widget.WidgetElement<Components.Linkifier.ScriptLocationLink>>(
        'devtools-widget');
    assert.isNotNull(widget);
    const linkComponent = widget.getWidget();
    assert.exists(linkComponent);
    assert.strictEqual(linkComponent.scriptId, 'script-1');

    // Scenario 3: No provenance
    const script3Details = panel.contentElement.querySelector('div[aria-details="ad-tooltip-script-3"]');
    assert.isNotNull(script3Details);
    assert.include(script3Details.textContent, '<no provenance>');

    const script3Tooltip = panel.contentElement.querySelector('devtools-tooltip[id="ad-tooltip-script-3"]');
    assert.isNotNull(script3Tooltip);
    assert.include(script3Tooltip.textContent, 'No provenance data is available');

    // Scenario 4: Recursive Ad script ancestry and filter list rule
    const script4Details = panel.contentElement.querySelector('div[aria-details="ad-tooltip-script-4"]');
    assert.isNotNull(script4Details);

    const script4Tooltip = panel.contentElement.querySelector('devtools-tooltip[id="ad-tooltip-script-4"]');
    assert.isNotNull(script4Tooltip);
    assert.include(script4Tooltip.textContent, 'Creator ad script ancestry');
    assert.include(script4Tooltip.textContent, 'Root script filter list rule');
    assert.include(script4Tooltip.textContent, 'easylist-rule-1');

    // It should have two ancestors rendered in the tooltip
    const script4Widgets =
        script4Tooltip.querySelectorAll<UI.Widget.WidgetElement<Components.Linkifier.ScriptLocationLink>>(
            'devtools-widget');
    assert.lengthOf(script4Widgets, 2);
    const linkComponent1 = script4Widgets[0].getWidget();
    assert.exists(linkComponent1);
    assert.strictEqual(linkComponent1.scriptId, 'script-2');
    const linkComponent2 = script4Widgets[1].getWidget();
    assert.exists(linkComponent2);
    assert.strictEqual(linkComponent2.scriptId, 'script-1');

    // Verify clicking the ancestor script links inside the rendered DataGrid shadow DOM tooltip triggers the link action.
    await Promise.all([linkComponent1.updateComplete, linkComponent2.updateComplete]);
    await RenderCoordinator.done();

    const linkifierClass = linkComponent1.linkifier.constructor as typeof Components.Linkifier.Linkifier;
    const invokeFirstActionStub = sinon.stub(linkifierClass, 'invokeFirstAction').returns(true);
    const shadowTooltip = dataGrid.shadowRoot.querySelector('devtools-tooltip[id="ad-tooltip-script-4"]');
    assert.isNotNull(shadowTooltip);
    const tooltipLinks = shadowTooltip.querySelectorAll<HTMLElement>('.devtools-link');
    assert.lengthOf(tooltipLinks, 2);

    tooltipLinks[0].click();
    sinon.assert.calledOnce(invokeFirstActionStub);

    tooltipLinks[1].click();
    sinon.assert.calledTwice(invokeFirstActionStub);

    panel.detach();
  });

  it('verifies tooltip styles are in the datagrid shadow dom', async () => {
    const panel = new ApplicationComponents.AdsView.AdsView();
    renderElementIntoDOM(panel);

    await panel.updateComplete;
    await RenderCoordinator.done();

    const dataGrid = panel.contentElement.querySelector('.ad-scripts-data-grid');
    const styles = dataGrid!.shadowRoot!.querySelectorAll('style');

    let found = false;
    for (const style of styles) {
      if (style.textContent.includes('ad-provenance-tooltip-content')) {
        found = true;
      }
    }
    assert.isTrue(found, 'Style not found in DataGrid shadow root');
  });
});

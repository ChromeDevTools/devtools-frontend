// Copyright 2022 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as Protocol from '../../generated/protocol.js';
import * as ComputedStyle from '../../models/computed_style/computed_style.js';
import {getAxeViolations} from '../../testing/AxeHelpers.js';
import {
  assertScreenshot,
  doubleRaf,
  raf,
  renderElementIntoDOM,
  setTestUniverseForWidgets,
} from '../../testing/DOMHelpers.js';
import {createTarget, updateHostConfig} from '../../testing/EnvironmentHelpers.js';
import {expectCall, expectCalled} from '../../testing/ExpectStubCall.js';
import {registerActions, setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {MockCDPConnection} from '../../testing/MockCDPConnection.js';
import {dispatchEvent} from '../../testing/MockConnection.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {createCSSStyle, mockGetEnvironmentVariables, ruleMatch} from '../../testing/StyleHelpers.js';
import type {TestUniverse} from '../../testing/TestUniverse.js';
import * as UI from '../../ui/legacy/legacy.js';
import * as SettingsUI from '../../ui/settings/settings.js';

import * as Elements from './elements.js';

describe('ElementsPanel', () => {
  setupLocaleHooks();
  const env = setupGlobalTestUniverseHooks();
  setupRuntimeHooks();
  let target: SDK.Target.Target;
  let connection: MockCDPConnection;
  let universe: TestUniverse;

  beforeEach(() => {
    universe = env.universe;
    setTestUniverseForWidgets(universe);
    void universe.debuggerWorkspaceBinding;
    void universe.cssWorkspaceBinding;
    connection = new MockCDPConnection();
    target = createTarget({connection});
    connection.setSuccessHandler('DOM.requestChildNodes', () => ({}));
    connection.setSuccessHandler('DOM.getDocument', () => ({
                                                      root: {
                                                        nodeId: 1 as Protocol.DOM.NodeId,
                                                        backendNodeId: 2 as Protocol.DOM.BackendNodeId,
                                                        nodeType: Node.DOCUMENT_NODE,
                                                        nodeName: '#document',
                                                        childNodeCount: 1,
                                                        children: [{
                                                          nodeId: 4 as Protocol.DOM.NodeId,
                                                          parentId: 1 as Protocol.DOM.NodeId,
                                                          backendNodeId: 5 as Protocol.DOM.BackendNodeId,
                                                          nodeType: Node.ELEMENT_NODE,
                                                          nodeName: 'HTML',
                                                          childNodeCount: 1,
                                                          children: [{
                                                            nodeId: 6 as Protocol.DOM.NodeId,
                                                            parentId: 4 as Protocol.DOM.NodeId,
                                                            backendNodeId: 7 as Protocol.DOM.BackendNodeId,
                                                            nodeType: Node.ELEMENT_NODE,
                                                            nodeName: 'BODY',
                                                            childNodeCount: 1,
                                                          } as Protocol.DOM.Node],
                                                        } as Protocol.DOM.Node],
                                                      },
                                                    } as Protocol.DOM.GetDocumentResponse));
    connection.setSuccessHandler('DOM.copyTo', () => {
      dispatchEvent(target, 'DOM.childNodeInserted', {
        parentNodeId: 4 as Protocol.DOM.NodeId,
        previousNodeId: 6 as Protocol.DOM.NodeId,
        node: {
          nodeId: 7 as Protocol.DOM.NodeId,
          parentId: 4 as Protocol.DOM.NodeId,
          backendNodeId: 8 as Protocol.DOM.BackendNodeId,
          nodeType: Node.ELEMENT_NODE,
          nodeName: 'BODY',
          childNodeCount: 1,
        } as Protocol.DOM.Node,
      });
      return {nodeId: 7 as Protocol.DOM.NodeId};
    });
  });

  afterEach(() => {
    UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, null);
  });

  // Causes unit test execution to abort
  it('expands the tree even when target added later', async () => {
    SDK.TargetManager.TargetManager.instance().setScopeTarget(null);
    const model = target.model(SDK.DOMModel.DOMModel);
    assert.exists(model);
    await model.requestDocument();

    const panel = Elements.ElementsPanel.ElementsPanel.instance({forceNew: true});
    renderElementIntoDOM(panel);

    SDK.TargetManager.TargetManager.instance().setScopeTarget(target);

    const domTree = panel.getDOMTreeWidgetForTesting();
    assert.exists(domTree);
    const selectedNode = domTree.selectedDOMNode();
    assert.exists(selectedNode);
    assert.isTrue(domTree.isNodeExpanded(selectedNode));
    panel.detach();
  });

  // Causes unit test execution to abort
  it('restores the focused node after reload when it becomes available later', async () => {
    const clock = sinon.useFakeTimers();
    try {
      let includeDivInDocument = true;

      const documentResponse = (includeDiv: boolean): Protocol.DOM.GetDocumentResponse => ({
        root: {
          nodeId: 1 as Protocol.DOM.NodeId,
          backendNodeId: 2 as Protocol.DOM.BackendNodeId,
          nodeType: Node.DOCUMENT_NODE,
          nodeName: '#document',
          childNodeCount: 1,
          children: [{
            nodeId: 4 as Protocol.DOM.NodeId,
            parentId: 1 as Protocol.DOM.NodeId,
            backendNodeId: 5 as Protocol.DOM.BackendNodeId,
            nodeType: Node.ELEMENT_NODE,
            nodeName: 'HTML',
            childNodeCount: 1,
            children: [{
              nodeId: 6 as Protocol.DOM.NodeId,
              parentId: 4 as Protocol.DOM.NodeId,
              backendNodeId: 7 as Protocol.DOM.BackendNodeId,
              nodeType: Node.ELEMENT_NODE,
              nodeName: 'BODY',
              childNodeCount: includeDiv ? 1 : 0,
              children: includeDiv ? [{
                nodeId: 8 as Protocol.DOM.NodeId,
                parentId: 6 as Protocol.DOM.NodeId,
                backendNodeId: 9 as Protocol.DOM.BackendNodeId,
                nodeType: Node.ELEMENT_NODE,
                nodeName: 'DIV',
                childNodeCount: 0,
                attributes: ['id', 'target'],
              } as Protocol.DOM.Node] :
                                     [],
            } as Protocol.DOM.Node],
          } as Protocol.DOM.Node],
        },
      } as Protocol.DOM.GetDocumentResponse);

      connection.setHandler('DOM.getDocument', null);
      connection.setSuccessHandler('DOM.getDocument', () => documentResponse(includeDivInDocument));
      connection.setSuccessHandler('DOM.pushNodeByPathToFrontend', () => ({
                                                                     nodeId: 8 as Protocol.DOM.NodeId,
                                                                   }));

      SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
      const model = target.model(SDK.DOMModel.DOMModel);
      assert.exists(model);

      const panel = Elements.ElementsPanel.ElementsPanel.instance({forceNew: true});
      panel.markAsRoot();
      renderElementIntoDOM(panel);

      await model.requestDocument();

      const inspectedDocument = model.existingDocument();
      assert.exists(inspectedDocument);
      const body = inspectedDocument.body;
      assert.exists(body);
      const bodyChildren = body.children();
      assert.exists(bodyChildren);
      const div = bodyChildren[0];
      assert.exists(div);

      panel.selectDOMNode(div, true);
      assert.strictEqual(panel.selectedDOMNode()?.nodeName(), 'DIV');

      // Simulate a reload where the selected node appears later.
      includeDivInDocument = false;
      dispatchEvent(target, 'DOM.documentUpdated');

      // Wait for the new document to arrive.
      await model.requestDocument();
      await clock.tickAsync(0);

      assert.strictEqual(panel.selectedDOMNode()?.nodeName(), 'BODY');

      // Insert the node later and let the retry logic pick it up.
      await clock.tickAsync(300);
      dispatchEvent(target, 'DOM.childNodeInserted', {
        parentNodeId: 6 as Protocol.DOM.NodeId,
        previousNodeId: 0 as Protocol.DOM.NodeId,
        node: {
          nodeId: 8 as Protocol.DOM.NodeId,
          parentId: 6 as Protocol.DOM.NodeId,
          backendNodeId: 9 as Protocol.DOM.BackendNodeId,
          nodeType: Node.ELEMENT_NODE,
          nodeName: 'DIV',
          childNodeCount: 0,
          attributes: ['id', 'target'],
        } as Protocol.DOM.Node,
      });

      await clock.tickAsync(600);

      assert.strictEqual(panel.selectedDOMNode()?.nodeName(), 'DIV');
      panel.detach();

      // Ensure all pending tasks triggered via the fake timers have a chance to
      // complete before the test ends.
      await clock.runAllAsync();
    } finally {
      clock.restore();
    }
  });

  it('searches in in scope models', () => {
    const anotherTarget = createTarget({connection});
    SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
    const inScopeModel = target.model(SDK.DOMModel.DOMModel);
    assert.exists(inScopeModel);
    const inScopeSearch = sinon.spy(inScopeModel, 'performSearch');
    const outOfScopeModel = anotherTarget.model(SDK.DOMModel.DOMModel);
    assert.exists(outOfScopeModel);
    const outOfScopeSearch = sinon.spy(outOfScopeModel, 'performSearch');

    const panel = Elements.ElementsPanel.ElementsPanel.instance({forceNew: true});
    panel.performSearch({query: 'foo'} as UI.SearchableView.SearchConfig, false);

    sinon.assert.called(inScopeSearch);
    sinon.assert.notCalled(outOfScopeSearch);
    anotherTarget.dispose('test');
  });

  for (const query of ['div', 'span']) {
    it(`keeps the match count when a canceled div search finishes after searching for ${query}`, async () => {
      SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
      const domModel = target.model(SDK.DOMModel.DOMModel);
      assert.exists(domModel);
      const pending = Promise.withResolvers<number>();
      const search = sinon.stub(domModel, 'performSearch');
      search.onFirstCall().returns(pending.promise);
      search.onSecondCall().resolves(2);
      const panel = Elements.ElementsPanel.ElementsPanel.instance({forceNew: true});

      panel.performSearch(new UI.SearchableView.SearchConfig('div', false, false, false), false);
      if (query === 'div') {
        panel.onSearchCanceled();
      }
      panel.performSearch(new UI.SearchableView.SearchConfig(query, false, false, false), false);
      await raf();
      assert.strictEqual(panel.searchableView().searchProvider?.currentSearchMatches, 2);

      pending.resolve(0);
      await raf();
      assert.strictEqual(panel.searchableView().searchProvider?.currentSearchMatches, 2);
    });
  }

  it('advances twice when two next-match searches overlap', async () => {
    SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
    const domModel = target.model(SDK.DOMModel.DOMModel);
    assert.exists(domModel);
    const first = Promise.withResolvers<number>();
    const second = Promise.withResolvers<number>();
    const search = sinon.stub(domModel, 'performSearch').resolves(3);
    search.onSecondCall().returns(first.promise);
    search.onThirdCall().returns(second.promise);
    const result = sinon.stub(domModel, 'searchResult').resolves(null);
    const panel = Elements.ElementsPanel.ElementsPanel.instance({forceNew: true});

    panel.performSearch(new UI.SearchableView.SearchConfig('div', false, false, false), true);
    await raf();
    panel.jumpToNextSearchResult();
    panel.jumpToNextSearchResult();
    first.resolve(3);
    second.resolve(3);
    await raf();

    assert.deepEqual(result.args, [[0], [1], [2]]);
  });

  it('hides DOM node highlight on search canceled and when navigating search results', async () => {
    SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
    const domModel = target.model(SDK.DOMModel.DOMModel)!;
    const node1 = sinon.createStubInstance(SDK.DOMModel.DOMNode, {domModel});
    const node2 = sinon.createStubInstance(SDK.DOMModel.DOMNode, {domModel});
    sinon.stub(domModel, 'performSearch').resolves(2);
    const searchResultStub = sinon.stub(domModel, 'searchResult');
    searchResultStub.withArgs(0).resolves(node1);
    searchResultStub.withArgs(1).resolves(node2);

    const hideStub = sinon.stub(SDK.OverlayModel.OverlayModel, 'hideDOMNodeHighlight');
    const panel = Elements.ElementsPanel.ElementsPanel.instance({forceNew: true});

    const node1Scrolled = expectCall(node1.scrollIntoView);
    panel.performSearch({query: 'div'} as UI.SearchableView.SearchConfig, true);
    await node1Scrolled;
    sinon.assert.calledOnce(node1.scrollIntoView);

    hideStub.resetHistory();
    const node2Scrolled = expectCall(node2.scrollIntoView);
    panel.jumpToNextSearchResult();
    sinon.assert.calledWith(hideStub, SDK.TargetManager.TargetManager.instance());
    await node2Scrolled;
    sinon.assert.calledOnce(node2.scrollIntoView);

    hideStub.resetHistory();
    panel.onSearchCanceled();
    sinon.assert.calledWith(hideStub, SDK.TargetManager.TargetManager.instance());
  });

  // Causes unit test execution to abort
  it('deleting a node unhides it if it was hidden', async () => {
    SDK.TargetManager.TargetManager.instance().setScopeTarget(null);
    const model = target.model(SDK.DOMModel.DOMModel);
    assert.exists(model);
    await model.requestDocument();

    const panel = Elements.ElementsPanel.ElementsPanel.instance({forceNew: true});
    panel.markAsRoot();
    renderElementIntoDOM(panel);

    SDK.TargetManager.TargetManager.instance().setScopeTarget(target);

    const domTree = panel.getDOMTreeWidgetForTesting();
    assert.exists(domTree);
    const selectedNode = domTree.selectedDOMNode();
    assert.exists(selectedNode);
    assert.isTrue(domTree.isNodeExpanded(selectedNode));

    assert.strictEqual(selectedNode.nodeName(), 'BODY');

    assert.isFalse(domTree.isToggledToHidden(selectedNode));

    const mockResolveToObject = sinon.mock().twice().returns({callFunction: () => {}, release: () => {}});
    selectedNode.resolveToObject = mockResolveToObject;

    await domTree.toggleHideElement(selectedNode);
    assert.isTrue(domTree.isToggledToHidden(selectedNode));

    await domTree.removeNode(selectedNode);
    assert.isFalse(domTree.isToggledToHidden(selectedNode));

    panel.detach();
  });

  // Causes unit test execution to abort
  it('duplicating a hidden node results in a hidden copy', async () => {
    SDK.TargetManager.TargetManager.instance().setScopeTarget(null);
    const model = target.model(SDK.DOMModel.DOMModel);
    assert.exists(model);
    await model.requestDocument();

    const panel = Elements.ElementsPanel.ElementsPanel.instance({forceNew: true});
    panel.markAsRoot();
    renderElementIntoDOM(panel);

    SDK.TargetManager.TargetManager.instance().setScopeTarget(target);

    const domTree = panel.getDOMTreeWidgetForTesting();
    assert.exists(domTree);
    const selectedNode = domTree.selectedDOMNode();
    assert.exists(selectedNode);
    assert.isTrue(domTree.isNodeExpanded(selectedNode));

    assert.strictEqual(selectedNode.nodeName(), 'BODY');

    assert.isFalse(domTree.isToggledToHidden(selectedNode));

    const mockResolveToObject = sinon.mock().twice().returns({callFunction: () => {}, release: () => {}});
    selectedNode.resolveToObject = mockResolveToObject;

    // Mock out a few things in the UI that's not necessary for this test.
    const stylesSidebarPaneUpdate = sinon.mock().atLeast(1).returns(undefined);
    panel.stylesWidget.performUpdate = stylesSidebarPaneUpdate;

    await domTree.toggleHideElement(selectedNode);
    assert.isTrue(domTree.isToggledToHidden(selectedNode));

    domTree.duplicateNode(selectedNode);
    await raf();

    const copiedNode = selectedNode.nextSibling;
    assert.exists(copiedNode);
    assert.strictEqual(copiedNode.nodeName(), 'BODY');
    assert.isTrue(copiedNode !== null && domTree.isToggledToHidden(copiedNode));

    domTree.runPendingUpdates();

    panel.detach();
  });

  it('updates elements tree after bfcache navigation', async () => {
    SDK.TargetManager.TargetManager.instance().setScopeTarget(null);
    const model = target.model(SDK.DOMModel.DOMModel);
    assert.exists(model);

    const page1Document = {
      root: {
        nodeId: 1 as Protocol.DOM.NodeId,
        backendNodeId: 2 as Protocol.DOM.BackendNodeId,
        nodeType: Node.DOCUMENT_NODE,
        nodeName: '#document',
        childNodeCount: 1,
        children: [{
          nodeId: 4 as Protocol.DOM.NodeId,
          parentId: 1 as Protocol.DOM.NodeId,
          backendNodeId: 5 as Protocol.DOM.BackendNodeId,
          nodeType: Node.ELEMENT_NODE,
          nodeName: 'HTML',
          childNodeCount: 1,
          children: [{
            nodeId: 6 as Protocol.DOM.NodeId,
            parentId: 4 as Protocol.DOM.NodeId,
            backendNodeId: 7 as Protocol.DOM.BackendNodeId,
            nodeType: Node.ELEMENT_NODE,
            nodeName: 'BODY',
            childNodeCount: 1,
            children: [{
              nodeId: 8 as Protocol.DOM.NodeId,
              parentId: 6 as Protocol.DOM.NodeId,
              backendNodeId: 9 as Protocol.DOM.BackendNodeId,
              nodeType: Node.ELEMENT_NODE,
              nodeName: 'DIV',
              childNodeCount: 0,
              attributes: ['id', 'page1'],
            } as Protocol.DOM.Node],
          } as Protocol.DOM.Node],
        } as Protocol.DOM.Node],
      },
    } as Protocol.DOM.GetDocumentResponse;

    const page2Document = {
      root: {
        nodeId: 11 as Protocol.DOM.NodeId,
        backendNodeId: 12 as Protocol.DOM.BackendNodeId,
        nodeType: Node.DOCUMENT_NODE,
        nodeName: '#document',
        childNodeCount: 1,
        children: [{
          nodeId: 14 as Protocol.DOM.NodeId,
          parentId: 11 as Protocol.DOM.NodeId,
          backendNodeId: 15 as Protocol.DOM.BackendNodeId,
          nodeType: Node.ELEMENT_NODE,
          nodeName: 'HTML',
          childNodeCount: 1,
          children: [{
            nodeId: 16 as Protocol.DOM.NodeId,
            parentId: 14 as Protocol.DOM.NodeId,
            backendNodeId: 17 as Protocol.DOM.BackendNodeId,
            nodeType: Node.ELEMENT_NODE,
            nodeName: 'BODY',
            childNodeCount: 1,
            children: [{
              nodeId: 18 as Protocol.DOM.NodeId,
              parentId: 16 as Protocol.DOM.NodeId,
              backendNodeId: 19 as Protocol.DOM.BackendNodeId,
              nodeType: Node.ELEMENT_NODE,
              nodeName: 'DIV',
              childNodeCount: 0,
              attributes: ['id', 'page2'],
            } as Protocol.DOM.Node],
          } as Protocol.DOM.Node],
        } as Protocol.DOM.Node],
      },
    } as Protocol.DOM.GetDocumentResponse;

    let currentDocument = page1Document;
    connection.setHandler('DOM.getDocument', null);
    connection.setSuccessHandler('DOM.getDocument', () => currentDocument);

    const panel = Elements.ElementsPanel.ElementsPanel.instance({forceNew: true});
    panel.markAsRoot();
    renderElementIntoDOM(panel);

    SDK.TargetManager.TargetManager.instance().setScopeTarget(target);

    await model.requestDocument();
    const domTree = panel.getDOMTreeWidgetForTesting();
    assert.exists(domTree);

    // Verify Page 1 is loaded
    assert.strictEqual(domTree.rootDOMNode?.nodeName(), '#document');
    const doc1 = domTree.rootDOMNode as SDK.DOMModel.DOMDocument;
    const body = doc1?.body;
    assert.exists(body);
    const children1 = body!.children();
    assert.exists(children1);
    assert.strictEqual(children1![0].getAttribute('id'), 'page1');

    // Simulate navigation to Page 2
    currentDocument = page2Document;
    dispatchEvent(target, 'DOM.documentUpdated');
    await model.requestDocument();

    // Verify Page 2 is loaded
    const doc2 = domTree.rootDOMNode as SDK.DOMModel.DOMDocument;
    assert.exists(doc2?.body);
    const children2 = doc2.body!.children();
    assert.exists(children2);
    assert.strictEqual(children2![0].getAttribute('id'), 'page2');

    // Simulate BFCache navigation back to Page 1
    currentDocument = page1Document;
    dispatchEvent(target, 'DOM.documentUpdated');
    await model.requestDocument();

    // Verify Page 1 is restored
    const doc3 = domTree.rootDOMNode as SDK.DOMModel.DOMDocument;
    assert.exists(doc3?.body);
    const children3 = doc3.body!.children();
    assert.exists(children3);
    assert.strictEqual(children3![0].getAttribute('id'), 'page1');

    panel.detach();
  });

  describe('tracking and updating Computed styles', () => {
    const StylesSidebarPane = Elements.StylesSidebarPane.StylesSidebarPane;
    const ComputedStyleModel = ComputedStyle.ComputedStyleModel.ComputedStyleModel;

    let computedStyleNodeSpy: {
      get: sinon.SinonSpy,
      set: sinon.SinonSpy,
    };
    let computedStyleFetchStylesSpy: sinon.SinonStub;
    let computedStyleFetchCascadeSpy: sinon.SinonStub;
    let panel: Elements.ElementsPanel.ElementsPanel;
    let node: SDK.DOMModel.DOMNode;
    let cssModel: sinon.SinonStubbedInstance<SDK.CSSModel.CSSModel>;

    beforeEach(() => {
      computedStyleFetchStylesSpy = sinon.stub(ComputedStyleModel.prototype, 'fetchComputedStyle').resolves(null);
      computedStyleFetchCascadeSpy = sinon.stub(ComputedStyleModel.prototype, 'fetchMatchedCascade').resolves(null);
      const viewManager = UI.ViewManager.ViewManager.instance({forceNew: true});
      sinon.stub(viewManager, 'showView');
      panel = Elements.ElementsPanel.ElementsPanel.instance({forceNew: true});
      computedStyleNodeSpy = sinon.spy(panel.stylesWidget.computedStyleModel(), 'node', ['get', 'set']);

      cssModel = sinon.createStubInstance(SDK.CSSModel.CSSModel, {
        target: sinon.createStubInstance(SDK.Target.Target, {
          model: null,
        }),
      });

      const domModel = sinon.createStubInstance(SDK.DOMModel.DOMModel, {
        cssModel,
      });
      node = sinon.createStubInstance(SDK.DOMModel.DOMNode, {
        domModel,
      });
      node.id = 1 as Protocol.DOM.NodeId;
    });

    afterEach(() => {
      UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, null);
      UI.Context.Context.instance().setFlavor(StylesSidebarPane, null);
      panel.detach();
    });

    it('updates the model when the selected DOM node changes', async () => {
      UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, node);
      sinon.assert.calledOnceWithExactly(computedStyleNodeSpy.set, node);
    });

    it('fetches the styles from the computed style model when the dom node changes', async () => {
      UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, node);
      await expectCalled(computedStyleFetchStylesSpy);
      await expectCalled(computedStyleFetchCascadeSpy);
    });

    it('enables tracking when the ComputedStyleWidget is shown', () => {
      renderElementIntoDOM(panel);
      UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, node);
      cssModel.trackComputedStyleUpdatesForNode.resetHistory();

      panel.selectAndShowSidebarTab(Elements.ElementsPanel.SidebarPaneTabId.COMPUTED);
      sinon.assert.calledOnceWithExactly(cssModel.trackComputedStyleUpdatesForNode, node.id);
    });

    it('stops tracking when the ComputedStyleWidget is removed', () => {
      renderElementIntoDOM(panel);
      UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, node);
      cssModel.trackComputedStyleUpdatesForNode.resetHistory();
      panel.selectAndShowSidebarTab(Elements.ElementsPanel.SidebarPaneTabId.COMPUTED);

      sinon.assert.calledOnceWithExactly(cssModel.trackComputedStyleUpdatesForNode, node.id);

      cssModel.trackComputedStyleUpdatesForNode.resetHistory();
      panel.selectAndShowSidebarTab(Elements.ElementsPanel.SidebarPaneTabId.STYLES);
      sinon.assert.calledOnceWithExactly(cssModel.trackComputedStyleUpdatesForNode, undefined);
    });

    it('stops tracking when the ElementsPanel is hidden while the Computed tab is selected', () => {
      renderElementIntoDOM(panel);
      UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, node);
      cssModel.trackComputedStyleUpdatesForNode.resetHistory();
      panel.selectAndShowSidebarTab(Elements.ElementsPanel.SidebarPaneTabId.COMPUTED);
      sinon.assert.calledOnceWithExactly(cssModel.trackComputedStyleUpdatesForNode, node.id);

      cssModel.trackComputedStyleUpdatesForNode.resetHistory();
      panel.detach();
      sinon.assert.calledOnceWithExactly(cssModel.trackComputedStyleUpdatesForNode, undefined);
    });

    it('tracks and stops tracking when toggling the Computed sidebar in the Styles tab', () => {
      renderElementIntoDOM(panel);
      UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, node);
      cssModel.trackComputedStyleUpdatesForNode.resetHistory();

      const stylesSplitWidget = panel.stylesWidget.parentWidget()?.parentWidget();
      assert.instanceOf(stylesSplitWidget, UI.SplitWidget.SplitWidget);

      stylesSplitWidget.showBoth();
      sinon.assert.calledOnceWithExactly(cssModel.trackComputedStyleUpdatesForNode, node.id);

      cssModel.trackComputedStyleUpdatesForNode.resetHistory();
      stylesSplitWidget.hideSidebar();
      sinon.assert.calledOnceWithExactly(cssModel.trackComputedStyleUpdatesForNode, undefined);
    });

    it('enables tracking with a StylesSidebarPane and the DevToolsAnimationStylesInStylesTab experiment is enabled',
       () => {
         UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, node);
         cssModel.trackComputedStyleUpdatesForNode.resetHistory();
         updateHostConfig({
           devToolsAnimationStylesInStylesTab: {
             enabled: true,
           },
         });

         const stylesSidebarPane = sinon.createStubInstance(StylesSidebarPane);
         UI.Context.Context.instance().setFlavor(StylesSidebarPane, stylesSidebarPane);

         sinon.assert.calledOnceWithExactly(cssModel.trackComputedStyleUpdatesForNode, node.id);
       });

    it('stops tracking when the StylesSidebarPane is removed', () => {
      UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, node);
      cssModel.trackComputedStyleUpdatesForNode.resetHistory();
      updateHostConfig({
        devToolsAnimationStylesInStylesTab: {
          enabled: true,
        },
      });

      const stylesSidebarPane = sinon.createStubInstance(StylesSidebarPane);
      UI.Context.Context.instance().setFlavor(StylesSidebarPane, stylesSidebarPane);

      sinon.assert.calledOnceWithExactly(cssModel.trackComputedStyleUpdatesForNode, node.id);
      cssModel.trackComputedStyleUpdatesForNode.resetHistory();

      UI.Context.Context.instance().setFlavor(StylesSidebarPane, null);
      sinon.assert.calledOnceWithExactly(cssModel.trackComputedStyleUpdatesForNode, undefined);
    });

    it('does not enabled tracking with a StylesSidebarPane but the DevToolsAnimationStylesInStylesTab experiment is disabled',
       () => {
         UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, node);
         cssModel.trackComputedStyleUpdatesForNode.resetHistory();
         updateHostConfig({
           devToolsAnimationStylesInStylesTab: {
             enabled: false,
           },
         });
         const stylesSidebarPane = sinon.createStubInstance(StylesSidebarPane);
         UI.Context.Context.instance().setFlavor(StylesSidebarPane, stylesSidebarPane);

         sinon.assert.calledOnceWithExactly(cssModel.trackComputedStyleUpdatesForNode, undefined);
       });
  });

  function makeElementNode(nodeId: number, nodeName: string,
                           extra: Partial<Protocol.DOM.Node> = {}): Protocol.DOM.Node {
    return {
      nodeId: nodeId as Protocol.DOM.NodeId,
      parentId: 6 as Protocol.DOM.NodeId,
      backendNodeId: (nodeId + 100) as Protocol.DOM.BackendNodeId,
      nodeType: Node.ELEMENT_NODE,
      nodeName,
      childNodeCount: extra.children?.length ?? 0,
      ...extra,
    } as Protocol.DOM.Node;
  }

  function createDocumentResponse(bodyChildren: Protocol.DOM.Node[],
                                  frameId?: Protocol.Page.FrameId): Protocol.DOM.GetDocumentResponse {
    return {
      root: {
        nodeId: 1 as Protocol.DOM.NodeId,
        backendNodeId: 2 as Protocol.DOM.BackendNodeId,
        nodeType: Node.DOCUMENT_NODE,
        nodeName: '#document',
        frameId,
        childNodeCount: 1,
        children: [makeElementNode(4, 'HTML', {
          parentId: 1 as Protocol.DOM.NodeId,
          children: [makeElementNode(6, 'BODY', {parentId: 4 as Protocol.DOM.NodeId, children: bodyChildren})],
        })],
      },
    } as Protocol.DOM.GetDocumentResponse;
  }

  it('restores selected node path when node resolves asynchronously after document update', async () => {
    const clock = sinon.useFakeTimers();
    try {
      let nodeResolved = true;
      const requestedPaths: string[] = [];
      const asyncSpanNode = makeElementNode(9, 'SPAN', {attributes: ['id', 'async-node']});

      connection.setHandler('DOM.getDocument', null);
      connection.setSuccessHandler('DOM.getDocument',
                                   () => createDocumentResponse(nodeResolved ? [asyncSpanNode] : []));
      connection.setSuccessHandler('DOM.pushNodeByPathToFrontend', params => {
        requestedPaths.push(params.path);
        return {nodeId: (nodeResolved ? 9 : 0) as Protocol.DOM.NodeId};
      });

      SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
      const model = target.model(SDK.DOMModel.DOMModel)!;
      const panel = Elements.ElementsPanel.ElementsPanel.instance({forceNew: true});
      panel.markAsRoot();
      renderElementIntoDOM(panel);

      await model.requestDocument();
      const span = model.existingDocument()!.body!.children()![0];
      panel.selectDOMNode(span, true);
      assert.strictEqual(panel.selectedDOMNode(), span);

      // Simulate document update where the node is not yet present on the first restoration check.
      nodeResolved = false;
      dispatchEvent(target, 'DOM.documentUpdated');
      await model.requestDocument();
      await clock.tickAsync(0);
      assert.strictEqual(panel.selectedDOMNode()?.nodeName(), 'BODY');

      // Resolve the node asynchronously before the retry timer fires.
      nodeResolved = true;
      dispatchEvent(target, 'DOM.childNodeInserted', {
        parentNodeId: 6 as Protocol.DOM.NodeId,
        previousNodeId: 0 as Protocol.DOM.NodeId,
        node: asyncSpanNode,
      });
      await clock.tickAsync(300);

      assert.strictEqual(panel.selectedDOMNode()?.getAttribute('id'), 'async-node');
      assert.include(requestedPaths, '0,HTML,0,BODY,0,SPAN');
      panel.detach();
      await clock.runAllAsync();
    } finally {
      clock.restore();
    }
  });

  it('selects parent element when revealing a whitespace-only text node', async () => {
    connection.setHandler('DOM.getDocument', null);
    connection.setSuccessHandler('DOM.getDocument', () => createDocumentResponse([
                                                      makeElementNode(8, 'DIV', {
                                                        children: [makeElementNode(10, '#text', {
                                                          parentId: 8 as Protocol.DOM.NodeId,
                                                          nodeType: Node.TEXT_NODE,
                                                          nodeValue: '   \n   ',
                                                        })],
                                                      }),
                                                    ]));

    SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
    const model = target.model(SDK.DOMModel.DOMModel)!;
    await model.requestDocument();

    const panel = Elements.ElementsPanel.ElementsPanel.instance({forceNew: true});
    panel.markAsRoot();
    renderElementIntoDOM(panel);

    const parentDiv = model.nodeForId(8 as Protocol.DOM.NodeId)!;
    const whitespaceTextNode = model.nodeForId(10 as Protocol.DOM.NodeId)!;
    await panel.revealAndSelectNode(whitespaceTextNode, {showPanel: false, highlightInOverlay: false});

    assert.strictEqual(panel.selectedDOMNode(), parentDiv);
    panel.detach();
  });

  // Regression test for crbug.com/581467760.
  it('selects and focuses a revealed DOM node when adopted style sheets are present', async () => {
    const targetDiv = makeElementNode(8, 'DIV', {attributes: ['id', 'target']});
    connection.setHandler('DOM.getDocument', null);
    connection.setSuccessHandler(
        'DOM.getDocument',
        () => ({
          root: {
            nodeId: 1 as Protocol.DOM.NodeId,
            backendNodeId: 2 as Protocol.DOM.BackendNodeId,
            nodeType: Node.DOCUMENT_NODE,
            nodeName: '#document',
            childNodeCount: 1,
            adoptedStyleSheets: ['sheet-id' as Protocol.DOM.StyleSheetId],
            children: [makeElementNode(4, 'HTML', {
              parentId: 1 as Protocol.DOM.NodeId,
              children: [makeElementNode(6, 'BODY', {parentId: 4 as Protocol.DOM.NodeId, children: [targetDiv]})],
            })],
          },
        } as Protocol.DOM.GetDocumentResponse));

    SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
    const model = target.model(SDK.DOMModel.DOMModel)!;
    await model.requestDocument();

    const panel = Elements.ElementsPanel.ElementsPanel.instance({forceNew: true});
    const viewManager = UI.ViewManager.ViewManager.instance({forceNew: true});
    sinon.stub(viewManager, 'showView').callsFake(async (_viewId, _userGesture, omitFocus) => {
      panel.markAsRoot();
      renderElementIntoDOM(panel);
      if (!omitFocus) {
        panel.focus();
      }
    });

    const node = model.nodeForId(8 as Protocol.DOM.NodeId)!;
    assert.exists(node);

    await panel.revealAndSelectNode(node, {showPanel: true, focusNode: true, highlightInOverlay: false});
    assert.strictEqual(panel.selectedDOMNode(), node);

    panel.detach();
  });

  it('updates execution context flavor to match the selected DOMNode frame', async () => {
    const mainFrameId = 'main-frame' as Protocol.Page.FrameId;
    const childFrameId = 'child-frame' as Protocol.Page.FrameId;

    for (const [id, frameId] of [[101, mainFrameId], [102, childFrameId]] as const) {
      dispatchEvent(target, 'Runtime.executionContextCreated', {
        context: {
          id: id as Protocol.Runtime.ExecutionContextId,
          origin: 'http://example.com',
          name: String(frameId),
          uniqueId: `ctx-${id}`,
          auxData: {frameId, isDefault: true},
        },
      });
    }

    connection.setHandler('DOM.getDocument', null);
    connection.setSuccessHandler(
        'DOM.getDocument',
        () => createDocumentResponse([makeElementNode(8, 'DIV', {frameId: childFrameId})], mainFrameId));

    SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
    const panel = Elements.ElementsPanel.ElementsPanel.instance({forceNew: true});
    panel.markAsRoot();
    renderElementIntoDOM(panel);

    const model = target.model(SDK.DOMModel.DOMModel)!;
    await model.requestDocument();

    const mainNode = model.nodeForId(6 as Protocol.DOM.NodeId)!;
    const childNode = model.nodeForId(8 as Protocol.DOM.NodeId)!;
    sinon.stub(mainNode, 'frameId').returns(mainFrameId);
    sinon.stub(childNode, 'frameId').returns(childFrameId);

    panel.selectDOMNode(mainNode, true);
    assert.strictEqual(UI.Context.Context.instance().flavor(SDK.RuntimeModel.ExecutionContext)?.frameId, mainFrameId);

    panel.selectDOMNode(childNode, true);
    assert.strictEqual(UI.Context.Context.instance().flavor(SDK.RuntimeModel.ExecutionContext)?.frameId, childFrameId);

    panel.detach();
  });

  it('maps iframe owner elements to the parent frame context and content documents to the child frame context',
     async () => {
       // Mirrors legacy elements/selected-element-changes-execution-context, without stubbing frameId().
       const mainFrameId = 'main-frame' as Protocol.Page.FrameId;
       const childFrameId = 'child-frame' as Protocol.Page.FrameId;
       for (const [id, frameId] of [[101, mainFrameId], [102, childFrameId]] as const) {
         dispatchEvent(target, 'Runtime.executionContextCreated', {
           context: {
             id: id as Protocol.Runtime.ExecutionContextId,
             origin: 'http://example.com',
             name: String(frameId),
             uniqueId: `ctx-${id}`,
             auxData: {frameId, isDefault: true},
           },
         });
       }

       const contentDocument = {
         nodeId: 20 as Protocol.DOM.NodeId,
         backendNodeId: 120 as Protocol.DOM.BackendNodeId,
         nodeType: Node.DOCUMENT_NODE,
         nodeName: '#document',
         childNodeCount: 1,
         children: [makeElementNode(21, 'HTML', {
           parentId: 20 as Protocol.DOM.NodeId,
           children: [makeElementNode(22, 'HEAD', {parentId: 21 as Protocol.DOM.NodeId, attributes: ['id', 'head']})],
         })],
       } as Protocol.DOM.Node;
       connection.setHandler('DOM.getDocument', null);
       connection.setSuccessHandler(
           'DOM.getDocument',
           () => createDocumentResponse(
               [
                 makeElementNode(8, 'IFRAME',
                                 {attributes: ['id', 'iframe-per-se'], frameId: childFrameId, contentDocument}),
                 makeElementNode(9, 'DIV', {attributes: ['id', 'element']}),
               ],
               mainFrameId));

       SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
       const panel = Elements.ElementsPanel.ElementsPanel.instance({forceNew: true});
       panel.markAsRoot();
       renderElementIntoDOM(panel);

       const model = target.model(SDK.DOMModel.DOMModel)!;
       await model.requestDocument();

       const iframeNode = model.nodeForId(8 as Protocol.DOM.NodeId)!;
       const mainDiv = model.nodeForId(9 as Protocol.DOM.NodeId)!;
       const iframeDocument = iframeNode.contentDocument()!;
       const iframeHead = model.nodeForId(22 as Protocol.DOM.NodeId)!;
       assert.strictEqual(iframeDocument.id, 20);

       const selectAndGetContextFrameId = (node: SDK.DOMModel.DOMNode) => {
         panel.selectDOMNode(node, true);
         const context = UI.Context.Context.instance().flavor(SDK.RuntimeModel.ExecutionContext);
         assert.exists(context);
         // The selected context always matches the selected node's frame.
         assert.strictEqual(context.frameId, node.frameId());
         return context.frameId;
       };

       assert.strictEqual(selectAndGetContextFrameId(iframeHead), childFrameId);
       assert.strictEqual(selectAndGetContextFrameId(mainDiv), mainFrameId);
       // The <iframe> owner element itself lives in the main frame...
       assert.strictEqual(selectAndGetContextFrameId(iframeNode), mainFrameId);
       // ...while its content document belongs to the child frame.
       assert.strictEqual(selectAndGetContextFrameId(iframeDocument), childFrameId);

       panel.detach();
     });

  it('selects body after all restoration retries fail and restores the node on a later document update', async () => {
    // Mirrors legacy elements/elements-panel-restore-selection-when-node-comes-later.
    const clock = sinon.useFakeTimers();
    try {
      let nodeInDOM = true;
      const requestedPaths: string[] = [];
      const spanNode = makeElementNode(9, 'SPAN', {attributes: ['id', 'inspected']});

      connection.setHandler('DOM.getDocument', null);
      connection.setSuccessHandler('DOM.getDocument', () => createDocumentResponse(nodeInDOM ? [spanNode] : []));
      connection.setSuccessHandler('DOM.pushNodeByPathToFrontend', params => {
        requestedPaths.push(params.path);
        return {nodeId: (nodeInDOM ? 9 : 0) as Protocol.DOM.NodeId};
      });

      SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
      const model = target.model(SDK.DOMModel.DOMModel)!;
      const panel = Elements.ElementsPanel.ElementsPanel.instance({forceNew: true});
      panel.markAsRoot();
      renderElementIntoDOM(panel);

      await model.requestDocument();
      panel.selectDOMNode(model.existingDocument()!.body!.children()![0], true);
      assert.strictEqual(panel.selectedDOMNode()?.getAttribute('id'), 'inspected');

      // First reload: the node never shows up, so every retry fails.
      nodeInDOM = false;
      dispatchEvent(target, 'DOM.documentUpdated');
      await model.requestDocument();
      await clock.tickAsync(0);
      assert.strictEqual(panel.selectedDOMNode()?.nodeName(), 'BODY');
      await clock.tickAsync(5000);
      assert.strictEqual(panel.selectedDOMNode()?.nodeName(), 'BODY');
      assert.deepEqual(requestedPaths, Array(5).fill('0,HTML,0,BODY,0,SPAN'));

      // Second reload: the node is present and gets restored.
      requestedPaths.length = 0;
      nodeInDOM = true;
      dispatchEvent(target, 'DOM.documentUpdated');
      await model.requestDocument();
      await clock.tickAsync(0);
      assert.strictEqual(panel.selectedDOMNode()?.getAttribute('id'), 'inspected');
      assert.deepEqual(requestedPaths, ['0,HTML,0,BODY,0,SPAN']);

      panel.detach();
      await clock.runAllAsync();
    } finally {
      clock.restore();
    }
  });

  it('reveals host or user-agent shadow node depending on show-ua-shadow-dom setting', async () => {
    connection.setHandler('DOM.getDocument', null);
    connection.setSuccessHandler(
        'DOM.getDocument', () => createDocumentResponse([
                             makeElementNode(8, 'INPUT', {
                               shadowRoots: [makeElementNode(10, '#document-fragment', {
                                 parentId: 8 as Protocol.DOM.NodeId,
                                 nodeType: Node.DOCUMENT_FRAGMENT_NODE,
                                 shadowRootType: 'user-agent' as Protocol.DOM.ShadowRootType,
                                 children: [makeElementNode(
                                     12, 'DIV', {parentId: 10 as Protocol.DOM.NodeId, attributes: ['id', 'ua-inner']})],
                               })],
                             }),
                           ]));

    SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
    const panel =
        new Elements.ElementsPanel.ElementsPanel(SDK.TargetManager.TargetManager.instance(), universe.settings);
    panel.markAsRoot();
    renderElementIntoDOM(panel);

    const model = target.model(SDK.DOMModel.DOMModel)!;
    await model.requestDocument();

    const hostInput = model.nodeForId(8 as Protocol.DOM.NodeId)!;
    const uaShadowRoot = hostInput.shadowRoots()[0];
    const uaInnerDiv = uaShadowRoot.children()![0];
    sinon.stub(uaInnerDiv, 'ancestorUserAgentShadowRoot').returns(uaShadowRoot);
    const showUASetting = universe.settings.resolve(
        SettingsUI.ElementsSettings.showUAShadowDOMSettingDescriptor,
    );
    const selectStub = sinon.stub(panel, 'selectDOMNode');

    showUASetting.set(false);
    selectStub.resetHistory();
    await panel.revealAndSelectNode(uaInnerDiv, {showPanel: false, highlightInOverlay: false});
    assert.strictEqual((selectStub.lastCall.args[0] as SDK.DOMModel.DOMNode).id, hostInput.id);

    showUASetting.set(true);
    selectStub.resetHistory();
    await panel.revealAndSelectNode(uaInnerDiv, {showPanel: false, highlightInOverlay: false});
    assert.strictEqual((selectStub.lastCall.args[0] as SDK.DOMModel.DOMNode).id, uaInnerDiv.id);

    panel.detach();
  });

  it('inspects author shadow elements and keeps the host inspected when selecting a UA shadow root', async () => {
    const inspectedNodeStub = sinon.stub<[Protocol.DOM.SetInspectedNodeRequest], void>();
    connection.setSuccessHandler('DOM.setInspectedNode', params => {
      inspectedNodeStub(params);
      return {};
    });
    connection.setHandler('DOM.getDocument', null);
    connection.setSuccessHandler(
        'DOM.getDocument', () => createDocumentResponse([
                             makeElementNode(8, 'DIV', {
                               attributes: ['id', 'host'],
                               shadowRoots: [makeElementNode(10, '#document-fragment', {
                                 parentId: 8 as Protocol.DOM.NodeId,
                                 nodeType: Node.DOCUMENT_FRAGMENT_NODE,
                                 shadowRootType: Protocol.DOM.ShadowRootType.Open,
                                 children: [makeElementNode(12, 'DIV', {
                                   parentId: 10 as Protocol.DOM.NodeId,
                                   attributes: ['id', 'shadow'],
                                   children: [makeElementNode(14, 'INPUT', {
                                     parentId: 12 as Protocol.DOM.NodeId,
                                     attributes: ['id', 'user-agent-host', 'type', 'range'],
                                     shadowRoots: [makeElementNode(16, '#document-fragment', {
                                       parentId: 14 as Protocol.DOM.NodeId,
                                       nodeType: Node.DOCUMENT_FRAGMENT_NODE,
                                       shadowRootType: Protocol.DOM.ShadowRootType.UserAgent,
                                       children: [makeElementNode(18, 'DIV', {parentId: 16 as Protocol.DOM.NodeId})],
                                     })],
                                   })],
                                 })],
                               })],
                             }),
                           ]));

    SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
    const model = target.model(SDK.DOMModel.DOMModel)!;
    const panel =
        new Elements.ElementsPanel.ElementsPanel(SDK.TargetManager.TargetManager.instance(), universe.settings);
    panel.markAsRoot();
    renderElementIntoDOM(panel);
    try {
      await model.requestDocument();
      await UI.Widget.Widget.allUpdatesComplete;

      const authorShadowDiv = model.nodeForId(12 as Protocol.DOM.NodeId)!;
      const uaHostInput = model.nodeForId(14 as Protocol.DOM.NodeId)!;
      const uaShadowRoot = uaHostInput.shadowRoots()[0];
      assert.exists(authorShadowDiv);
      assert.exists(uaHostInput);
      assert.exists(uaShadowRoot);

      const showUASetting = universe.settings.resolve(
          SettingsUI.ElementsSettings.showUAShadowDOMSettingDescriptor,
      );
      showUASetting.set(true);

      inspectedNodeStub.resetHistory();
      let setInspectedNodeCalled = expectCall(inspectedNodeStub);
      await panel.revealAndSelectNode(authorShadowDiv, {showPanel: false, highlightInOverlay: false});
      await setInspectedNodeCalled;
      assert.strictEqual(panel.selectedDOMNode(), authorShadowDiv);
      sinon.assert.calledOnceWithExactly(inspectedNodeStub, {nodeId: authorShadowDiv.id});

      inspectedNodeStub.resetHistory();
      setInspectedNodeCalled = expectCall(inspectedNodeStub);
      await panel.revealAndSelectNode(uaHostInput, {showPanel: false, highlightInOverlay: false});
      await setInspectedNodeCalled;
      assert.strictEqual(panel.selectedDOMNode(), uaHostInput);
      sinon.assert.calledOnceWithExactly(inspectedNodeStub, {nodeId: uaHostInput.id});

      // Selecting the UA shadow root keeps $0 bound to its host because UA shadow roots are not inspectable.
      inspectedNodeStub.resetHistory();
      await panel.revealAndSelectNode(uaShadowRoot, {showPanel: false, highlightInOverlay: false});
      await UI.Widget.Widget.allUpdatesComplete;
      assert.strictEqual(panel.selectedDOMNode(), uaShadowRoot);
      sinon.assert.notCalled(inspectedNodeStub);
    } finally {
      panel.detach();
    }
  });

  it('does not accumulate STYLES_UPDATE_COMPLETED listeners when switching sidebar tabs', () => {
    const panel =
        new Elements.ElementsPanel.ElementsPanel(SDK.TargetManager.TargetManager.instance(), universe.settings);
    panel.markAsRoot();
    renderElementIntoDOM(panel);

    assert.exists(panel.sidebarPaneView);
    panel.sidebarPaneView.appendView(
        new UI.View.SimpleView({title: 'Extra' as Common.UIString.LocalizedString, viewId: 'extra'}));
    const tabbedPane = panel.sidebarPaneView.tabbedPane();

    tabbedPane.selectTab(Elements.ElementsPanel.SidebarPaneTabId.STYLES);
    const addSpy = sinon.spy(panel.stylesWidget, 'addEventListener');
    const removeSpy = sinon.spy(panel.stylesWidget, 'removeEventListener');
    const eventName = Elements.StylesSidebarPane.Events.STYLES_UPDATE_COMPLETED;
    const isStylesUpdateCompleted = (call: sinon.SinonSpyCall): boolean => call.args[0] === eventName;

    for (let i = 0; i < 3; i++) {
      tabbedPane.selectTab('extra');
      tabbedPane.selectTab(Elements.ElementsPanel.SidebarPaneTabId.STYLES);
    }

    assert.strictEqual(addSpy.getCalls().filter(isStylesUpdateCompleted).length,
                       removeSpy.getCalls().filter(isStylesUpdateCompleted).length);
    panel.detach();
  });

  it('initializes vertical sidebar mode without flipping on first show when window is wide', () => {
    universe.settings.resolve(SettingsUI.MainSettings.sidebarPositionSettingDescriptor).set('auto');
    sinon.stub(window, 'innerWidth').value(1000);
    const setVerticalSpy = sinon.spy(UI.SplitWidget.SplitWidget.prototype, 'setVertical');

    const panel =
        new Elements.ElementsPanel.ElementsPanel(SDK.TargetManager.TargetManager.instance(), universe.settings);
    const splitWidget = panel.children()[0] as UI.SplitWidget.SplitWidget;
    assert.isTrue(splitWidget.isVertical());

    const container = document.createElement('div');
    container.style.width = '1000px';
    container.style.height = '600px';
    renderElementIntoDOM(container);
    panel.markAsRoot();
    setVerticalSpy.resetHistory();
    panel.show(container);

    assert.isTrue(splitWidget.isVertical());
    sinon.assert.notCalled(setVerticalSpy);
    panel.detach();
  });

  it('updates sidebar orientation synchronously when resized across the 680px threshold', () => {
    universe.settings.resolve(SettingsUI.MainSettings.sidebarPositionSettingDescriptor).set('auto');
    sinon.stub(window, 'innerWidth').value(1000);

    const panel =
        new Elements.ElementsPanel.ElementsPanel(SDK.TargetManager.TargetManager.instance(), universe.settings);
    const splitWidget = panel.children()[0] as UI.SplitWidget.SplitWidget;

    const container = document.createElement('div');
    container.style.width = '1000px';
    container.style.height = '600px';
    renderElementIntoDOM(container);
    panel.markAsRoot();
    panel.show(container);
    assert.isTrue(splitWidget.isVertical());

    container.style.width = '500px';
    panel.onResize();
    assert.isFalse(splitWidget.isVertical());

    container.style.width = '800px';
    panel.onResize();
    assert.isTrue(splitWidget.isVertical());
    panel.detach();
  });

  it('enforces a 100px minimum width on the main pane', () => {
    universe.settings.resolve(SettingsUI.MainSettings.sidebarPositionSettingDescriptor).set('right');
    registerActions([{
      actionId: 'elements.toggle-a11y-tree',
      category: UI.ActionRegistration.ActionCategory.ELEMENTS,
      title: () => 'Toggle accessibility tree' as Platform.UIString.LocalizedString,
      toggleable: true,
    }]);
    sinon.stub(Elements.AccessibilityTreeView.AccessibilityTreeView.prototype, 'refreshAccessibilityTree').resolves();
    const panel =
        new Elements.ElementsPanel.ElementsPanel(SDK.TargetManager.TargetManager.instance(), universe.settings);
    const splitWidget = panel.children()[0] as UI.SplitWidget.SplitWidget;
    renderElementIntoDOM(panel, {includeCommonStyles: true, width: 800, height: 400});
    assert.instanceOf(panel.element.parentElement, HTMLElement);
    panel.element.parentElement.style.position = 'relative';
    panel.doResize();

    assert.isTrue(splitWidget.isVertical());

    const mainWidget = splitWidget.mainWidget();
    assert.exists(mainWidget);
    assert.strictEqual(mainWidget.constraints().minimum.width, 100);
    assert.strictEqual(mainWidget.constraints().minimum.height, 28);

    splitWidget.setSidebarSize(800);
    assert.strictEqual(splitWidget.sidebarSize(), 700);
    assert.strictEqual(mainWidget.element.getBoundingClientRect().width, 100);

    panel.toggleAccessibilityTree();
    const a11yMainWidget = splitWidget.mainWidget();
    assert.exists(a11yMainWidget);
    assert.notStrictEqual(a11yMainWidget, mainWidget);
    assert.strictEqual(a11yMainWidget.constraints().minimum.width, 100);
    assert.strictEqual(a11yMainWidget.constraints().minimum.height, 28);

    splitWidget.setSidebarSize(400);
    splitWidget.setSidebarSize(800);
    assert.strictEqual(splitWidget.sidebarSize(), 700);
    assert.strictEqual(a11yMainWidget.element.getBoundingClientRect().width, 100);
    panel.detach();
  });

  it('renders the DOM tree, breadcrumbs, and styles sidebar', async () => {
    connection.setHandler('DOM.getDocument', null);
    connection.setSuccessHandler(
        'DOM.getDocument',
        () => createDocumentResponse([
          makeElementNode(8, 'DIV', {
            attributes: ['id', 'app', 'class', 'container'],
            children: [
              makeElementNode(9, 'SPAN', {parentId: 8 as Protocol.DOM.NodeId, attributes: ['class', 'label']}),
            ],
          }),
        ]));
    connection.setSuccessHandler('CSS.getMatchedStylesForNode', () => ({}));
    connection.setSuccessHandler('CSS.getComputedStyleForNode',
                                 () => ({computedStyle: [], extraFields: {isAppearanceBase: false}}));
    connection.setSuccessHandler('CSS.getInlineStylesForNode', () => ({}));
    connection.setSuccessHandler('CSS.getBackgroundColors', () => ({}));
    connection.setSuccessHandler('CSS.getPlatformFontsForNode', () => ({fonts: []}));
    connection.setSuccessHandler('CSS.trackComputedStyleUpdatesForNode', () => ({}));
    connection.setSuccessHandler('Overlay.hideHighlight', () => ({}));

    SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
    const panel =
        new Elements.ElementsPanel.ElementsPanel(SDK.TargetManager.TargetManager.instance(), universe.settings);
    renderElementIntoDOM(panel, {includeCommonStyles: true, width: 800, height: 400});
    assert.instanceOf(panel.element.parentElement, HTMLElement);
    panel.element.parentElement.style.position = 'relative';
    panel.doResize();

    const model = target.model(SDK.DOMModel.DOMModel);
    assert.exists(model);
    await model.requestDocument();
    const divNode = model.nodeForId(8 as Protocol.DOM.NodeId);
    assert.exists(divNode);
    panel.selectDOMNode(divNode, false);

    await UI.Widget.Widget.allUpdatesComplete;
    await doubleRaf();

    await assertScreenshot('elements/elements_panel.png');
    panel.detach();
  });

  it('selects template content document fragment and sets it as the inspected node', async () => {
    const inspectedNodeStub = sinon.stub<[Protocol.DOM.SetInspectedNodeRequest], void>();
    connection.setSuccessHandler('DOM.setInspectedNode', params => {
      inspectedNodeStub(params);
      return {};
    });
    connection.setHandler('DOM.getDocument', null);
    connection.setSuccessHandler('DOM.getDocument', () => createDocumentResponse([
                                                      makeElementNode(8, 'TEMPLATE', {
                                                        localName: 'template',
                                                        attributes: ['id', 'tpl'],
                                                        templateContent: {
                                                          nodeId: 9 as Protocol.DOM.NodeId,
                                                          backendNodeId: 109 as Protocol.DOM.BackendNodeId,
                                                          nodeType: Node.DOCUMENT_FRAGMENT_NODE,
                                                          nodeName: '#document-fragment',
                                                          localName: '',
                                                          nodeValue: '',
                                                          childNodeCount: 1,
                                                          children: [
                                                            makeElementNode(10, 'DIV', {
                                                              parentId: 9 as Protocol.DOM.NodeId,
                                                              children: [makeElementNode(11, '#text', {
                                                                parentId: 10 as Protocol.DOM.NodeId,
                                                                nodeType: Node.TEXT_NODE,
                                                                nodeValue: 'Hello!',
                                                              })],
                                                            }),
                                                          ],
                                                        },
                                                      }),
                                                    ]));

    SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
    const model = target.model(SDK.DOMModel.DOMModel)!;
    const panel = Elements.ElementsPanel.ElementsPanel.instance({forceNew: true});
    panel.markAsRoot();
    renderElementIntoDOM(panel);
    try {
      await model.requestDocument();
      await UI.Widget.Widget.allUpdatesComplete;
      inspectedNodeStub.resetHistory();

      const templateNode = model.nodeForId(8 as Protocol.DOM.NodeId)!;
      const contentNode = templateNode.templateContent();
      assert.exists(contentNode);

      const setInspectedNodeCalled = expectCall(inspectedNodeStub);
      panel.selectDOMNode(contentNode, true);
      await setInspectedNodeCalled;
      await UI.Widget.Widget.allUpdatesComplete;
      await UI.Widget.Widget.allUpdatesComplete;

      const domTree = panel.getDOMTreeWidgetForTesting();
      assert.isTrue(domTree?.isNodeExpanded(templateNode));
      const tree = domTree?.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
      const contentTreeItem = tree?.getInternalTreeOutlineForTest().contentElement.querySelector(
          'li[role="treeitem"][data-backend-node-id="109"]');
      assert.exists(contentTreeItem);
      assert.strictEqual(contentTreeItem.querySelector('.webkit-html-fragment')?.textContent, '#document-fragment');
      assert.strictEqual(panel.selectedDOMNode(), contentNode);
      assert.strictEqual(UI.Context.Context.instance().flavor(SDK.DOMModel.DOMNode), contentNode);
      sinon.assert.calledOnceWithExactly(inspectedNodeStub, {nodeId: 9 as Protocol.DOM.NodeId});
    } finally {
      panel.detach();
    }
  });

  describe('DOMNodeRevealer', () => {
    const NODE_CANNOT_BE_FOUND = 'Node can’t be found in the current page';

    async function withElementsPanelDocument(
        getDocument: () => Protocol.DOM.GetDocumentResponse,
        fn: (domModel: SDK.DOMModel.DOMModel, panel: Elements.ElementsPanel.ElementsPanel) => Promise<void>,
        ): Promise<void> {
      connection.setHandler('DOM.getDocument', null);
      connection.setSuccessHandler('DOM.getDocument', getDocument);
      connection.setSuccessHandler('Overlay.highlightNode', () => ({}));
      connection.setSuccessHandler('Overlay.hideHighlight', () => ({}));

      SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
      const domModel = target.model(SDK.DOMModel.DOMModel);
      assert.exists(domModel);
      const panel = Elements.ElementsPanel.ElementsPanel.instance({forceNew: true});
      panel.markAsRoot();
      renderElementIntoDOM(panel);
      try {
        await domModel.requestDocument();
        await UI.Widget.Widget.allUpdatesComplete;
        await fn(domModel, panel);
      } finally {
        domModel.overlayModel().highlightInOverlay({clear: true});
        panel.detach();
      }
    }

    function buildRevealDocumentResponse(): Protocol.DOM.GetDocumentResponse {
      return createDocumentResponse([
        makeElementNode(8, 'DIV', {attributes: ['id', 'targetnode']}),
        makeElementNode(10, 'SPAN', {attributes: ['id', 'toremove']}),
        makeElementNode(12, 'DIV', {
          attributes: ['id', 'grandparent'],
          children: [makeElementNode(14, 'SPAN', {
            parentId: 12 as Protocol.DOM.NodeId,
            attributes: ['id', 'containertoremove'],
            children: [makeElementNode(16, 'SPAN', {
              parentId: 14 as Protocol.DOM.NodeId,
              attributes: ['id', 'child'],
            })],
          })],
        }),
      ]);
    }

    function installRemoveNodeHandler(domModel: SDK.DOMModel.DOMModel): void {
      connection.setSuccessHandler('DOM.removeNode', ({nodeId}) => {
        const node = domModel.nodeForId(nodeId);
        if (node?.parentNode?.id) {
          dispatchEvent(target, 'DOM.childNodeRemoved', {
            parentNodeId: node.parentNode.id,
            nodeId,
          });
        }
        return {};
      });
    }

    async function assertRevealRejectedAsDetached(
        panel: Elements.ElementsPanel.ElementsPanel,
        nodeToReveal: SDK.DOMModel.DOMNode,
        expectedSelected: SDK.DOMModel.DOMNode,
        ): Promise<void> {
      const showViewStub = sinon.stub(UI.ViewManager.ViewManager.instance(), 'showView').resolves();
      const revealAndSelectSpy = sinon.spy(panel, 'revealAndSelectNode');
      const consoleWarnSpy = sinon.spy(Common.Console.Console.instance(), 'warn');

      let caughtError: unknown;
      try {
        await new Elements.ElementsPanel.DOMNodeRevealer().reveal(nodeToReveal);
      } catch (error) {
        caughtError = error;
      }

      assert.deepEqual(
          {
            isUserVisibleError: Platform.UserVisibleError.isUserVisibleError(caughtError),
            message: caughtError instanceof Error ? caughtError.message : null,
            warnCalls: consoleWarnSpy.args,
            revealAndSelectCalls: revealAndSelectSpy.callCount,
            showViewCalls: showViewStub.callCount,
            selectedNode: panel.selectedDOMNode(),
          },
          {
            isUserVisibleError: true,
            message: NODE_CANNOT_BE_FOUND,
            warnCalls: [[NODE_CANNOT_BE_FOUND]],
            revealAndSelectCalls: 0,
            showViewCalls: 0,
            selectedNode: expectedSelected,
          },
      );
    }

    it('reveals an attached DOM node in ElementsPanel', async () => {
      await withElementsPanelDocument(buildRevealDocumentResponse, async (domModel, panel) => {
        const targetDiv = domModel.nodeForId(8 as Protocol.DOM.NodeId);
        assert.exists(targetDiv);
        assert.strictEqual(targetDiv.getAttribute('id'), 'targetnode');

        const showViewStub = sinon.stub(UI.ViewManager.ViewManager.instance(), 'showView').resolves();
        const revealAndSelectSpy = sinon.spy(panel, 'revealAndSelectNode');

        await new Elements.ElementsPanel.DOMNodeRevealer().reveal(targetDiv);

        assert.deepEqual(
            {
              showViewCalls: showViewStub.args,
              revealAndSelectCalls: revealAndSelectSpy.args,
              selectedNode: panel.selectedDOMNode(),
            },
            {
              showViewCalls: [['elements', false, false]],
              revealAndSelectCalls: [[targetDiv, {showPanel: true, focusNode: true}]],
              selectedNode: targetDiv,
            },
        );
      });
    });

    it('rejects and does not reveal a directly removed DOM node', async () => {
      await withElementsPanelDocument(buildRevealDocumentResponse, async (domModel, panel) => {
        installRemoveNodeHandler(domModel);
        const targetDiv = domModel.nodeForId(8 as Protocol.DOM.NodeId);
        const spanToRemove = domModel.nodeForId(10 as Protocol.DOM.NodeId);
        assert.exists(targetDiv);
        assert.exists(spanToRemove);
        panel.selectDOMNode(targetDiv, true);
        assert.strictEqual(panel.selectedDOMNode(), targetDiv);

        await spanToRemove.removeNode();
        assert.isNull(spanToRemove.parentNode);

        await assertRevealRejectedAsDetached(panel, spanToRemove, targetDiv);
      });
    });

    it('rejects and does not reveal a DOM node whose ancestor was removed', async () => {
      await withElementsPanelDocument(buildRevealDocumentResponse, async (domModel, panel) => {
        installRemoveNodeHandler(domModel);
        const targetDiv = domModel.nodeForId(8 as Protocol.DOM.NodeId);
        const containerSpan = domModel.nodeForId(14 as Protocol.DOM.NodeId);
        const childSpan = domModel.nodeForId(16 as Protocol.DOM.NodeId);
        assert.exists(targetDiv);
        assert.exists(containerSpan);
        assert.exists(childSpan);
        const containerParent = containerSpan.parentNode;
        assert.exists(containerParent);
        panel.selectDOMNode(targetDiv, true);

        await containerParent.removeNode();
        assert.isNull(containerParent.parentNode);
        assert.strictEqual(containerSpan.parentNode, containerParent);
        assert.strictEqual(childSpan.parentNode, containerSpan);

        await assertRevealRejectedAsDetached(panel, childSpan, targetDiv);
      });
    });
  });

  describe('accessibility', () => {
    async function withRenderedElementsPanel(
        fn: (panel: Elements.ElementsPanel.ElementsPanel) => Promise<void>,
        ): Promise<void> {
      const styleSheetId = '0' as Protocol.DOM.StyleSheetId;
      connection.setHandler('DOM.getDocument', null);
      connection.setSuccessHandler(
          'DOM.getDocument',
          () => createDocumentResponse([
            makeElementNode(8, 'DIV', {
              attributes: ['id', 'app', 'class', 'container', 'style', 'color: red'],
              children: [
                makeElementNode(9, 'SPAN', {parentId: 8 as Protocol.DOM.NodeId, attributes: ['class', 'label']}),
              ],
            }),
          ]));
      connection.setSuccessHandler('DOM.setInspectedNode', () => ({}));
      mockGetEnvironmentVariables(connection);
      connection.setSuccessHandler(
          'CSS.getMatchedStylesForNode',
          () => ({
            inlineStyle: createCSSStyle(
                [{name: 'color', value: 'red', range: {startLine: 0, startColumn: 0, endLine: 0, endColumn: 10}}],
                {startLine: 0, startColumn: 0, endLine: 0, endColumn: 10},
                styleSheetId,
                ),
            matchedCSSRules: [
              ruleMatch('div.container',
                        [
                          {
                            name: 'display',
                            value: 'block',
                            range: {startLine: 0, startColumn: 16, endLine: 0, endColumn: 30},
                          },
                        ],
                        {
                          styleSheetId,
                          range: {startLine: 0, startColumn: 0, endLine: 0, endColumn: 30},
                        }),
            ],
          }));
      connection.setSuccessHandler('CSS.getComputedStyleForNode', () => ({
                                                                    computedStyle: [
                                                                      {name: 'color', value: 'rgb(255, 0, 0)'},
                                                                      {name: 'display', value: 'block'},
                                                                      {name: 'width', value: '800px'},
                                                                    ],
                                                                    extraFields: {isAppearanceBase: false},
                                                                  }));
      connection.setSuccessHandler('CSS.getInlineStylesForNode', () => ({}));
      connection.setSuccessHandler('CSS.getBackgroundColors', () => ({}));
      connection.setSuccessHandler('CSS.getPlatformFontsForNode', () => ({fonts: []}));
      connection.setSuccessHandler('CSS.trackComputedStyleUpdatesForNode', () => ({}));
      connection.setSuccessHandler('Overlay.hideHighlight', () => ({}));

      SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
      const cssModel = target.model(SDK.CSSModel.CSSModel);
      assert.exists(cssModel);
      cssModel.styleSheetAdded({
        styleSheetId,
        frameId: '' as Protocol.Page.FrameId,
        sourceURL: 'https://example.com/styles.css',
        origin: Protocol.CSS.StyleSheetOrigin.Regular,
        title: '',
        disabled: false,
        isInline: false,
        isMutable: false,
        isConstructed: false,
        startLine: 0,
        startColumn: 0,
        length: 30,
        endLine: 0,
        endColumn: 30,
      });

      const domModel = target.model(SDK.DOMModel.DOMModel);
      assert.exists(domModel);
      const panel =
          new Elements.ElementsPanel.ElementsPanel(SDK.TargetManager.TargetManager.instance(), universe.settings);
      panel.markAsRoot();
      renderElementIntoDOM(panel, {includeCommonStyles: true, width: 800, height: 600});
      assert.instanceOf(panel.element.parentElement, HTMLElement);
      panel.element.parentElement.style.position = 'relative';
      panel.doResize();
      try {
        await domModel.requestDocument();
        const divNode = domModel.nodeForId(8 as Protocol.DOM.NodeId);
        assert.exists(divNode);
        const stylesUpdated = panel.stylesWidget.once(Elements.StylesSidebarPane.Events.STYLES_UPDATE_COMPLETED);
        panel.selectDOMNode(divNode, false);
        await stylesUpdated;
        await UI.Widget.Widget.allUpdatesComplete;
        await doubleRaf();
        await fn(panel);
      } finally {
        domModel.overlayModel().highlightInOverlay({clear: true});
        UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, null);
        UI.Context.Context.instance().setFlavor(Elements.StylesSidebarPane.StylesSidebarPane, null);
        panel.detach(true);
        await UI.Widget.Widget.allUpdatesComplete;
      }
    }

    it('has no axe-core violations in the DOM tree', async () => {
      await withRenderedElementsPanel(async panel => {
        const elementsContent = panel.element.querySelector('#elements-content');
        assert.exists(elementsContent);
        const rect = elementsContent.getBoundingClientRect();
        assert.isAbove(rect.width, 0);
        assert.isAbove(rect.height, 0);
        const domTree = panel.getDOMTreeWidgetForTesting();
        const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
        assert.exists(tree);
        assert.isAbove(
            tree.getInternalTreeOutlineForTest().contentElement.querySelectorAll('li[role="treeitem"]').length, 0);
        assert.isEmpty(await getAxeViolations(elementsContent));
      });
    });

    it('has no axe-core violations in the DOM breadcrumbs', async () => {
      await withRenderedElementsPanel(async panel => {
        const elementsCrumbs = panel.element.querySelector('#elements-crumbs');
        assert.exists(elementsCrumbs);
        const rect = elementsCrumbs.getBoundingClientRect();
        assert.isAbove(rect.width, 0);
        assert.isAbove(rect.height, 0);
        assert.exists(elementsCrumbs.querySelector('nav.crumbs'));
        assert.isAbove(elementsCrumbs.querySelectorAll('li.crumb').length, 0);
        assert.isEmpty(await getAxeViolations(elementsCrumbs));
      });
    });

    it('has no axe-core violations in the Styles pane', async () => {
      await withRenderedElementsPanel(async panel => {
        const stylesElement = panel.stylesWidget.element;
        const rect = stylesElement.getBoundingClientRect();
        assert.isAbove(rect.width, 0);
        assert.isAbove(rect.height, 0);
        assert.deepEqual(panel.stylesWidget.allSections().map(section => section.headerText()), [
          'element.style',
          'div.container',
        ]);
        assert.isEmpty(await getAxeViolations(stylesElement));
      });
    });

    it('has no axe-core violations in the Computed Styles pane', async () => {
      await withRenderedElementsPanel(async panel => {
        panel.selectAndShowSidebarTab(Elements.ElementsPanel.SidebarPaneTabId.COMPUTED);
        const computedWidget = panel.getComputedStyleWidget();
        computedWidget.requestUpdate();
        await computedWidget.updateComplete;
        await UI.Widget.Widget.allUpdatesComplete;
        await doubleRaf();

        const rect = computedWidget.element.getBoundingClientRect();
        assert.isAbove(rect.width, 0);
        assert.isAbove(rect.height, 0);
        const tree = computedWidget.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
        assert.exists(tree);
        assert.isFalse(tree.hidden);
        assert.isNull(computedWidget.contentElement.querySelector('.gray-info-message'));
        assert.isEmpty(await getAxeViolations(computedWidget.element));
      });
    });
  });
});

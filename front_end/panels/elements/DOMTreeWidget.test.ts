// Copyright 2023 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import * as Host from '../../core/host/host.js';
import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as Protocol from '../../generated/protocol.js';
import type * as ChangeTracker from '../../models/change_tracker/change_tracker.js';
import * as IssuesManager from '../../models/issues_manager/issues_manager.js';
import {assertScreenshot, renderElementIntoDOM, setTestUniverseForWidgets} from '../../testing/DOMHelpers.js';
import {createTarget, updateHostConfig} from '../../testing/EnvironmentHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {MockCDPConnection} from '../../testing/MockCDPConnection.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {createCSSStyle, getMatchedStyles, ruleMatch} from '../../testing/StyleHelpers.js';
import type {TestUniverse} from '../../testing/TestUniverse.js';
import {createViewFunctionStub} from '../../testing/ViewFunctionHelpers.js';
import * as Highlighting from '../../ui/components/highlighting/highlighting.js';
import * as Components from '../../ui/legacy/components/utils/utils.js';
import * as UI from '../../ui/legacy/legacy.js';
import * as SettingsUI from '../../ui/settings/settings.js';

import * as Elements from './elements.js';

describe('DOMTreeWidget', () => {
  setupLocaleHooks();
  const env = setupGlobalTestUniverseHooks();
  setupRuntimeHooks();
  let target: SDK.Target.Target;
  let universe: TestUniverse;

  beforeEach(() => {
    universe = env.universe;
    setTestUniverseForWidgets(universe);
    target = createTarget();
  });

  describe('node highlighting', () => {
    function createDomTree() {
      const view = createViewFunctionStub(Elements.DOMTreeWidget.DOMTreeWidget);
      const domTree = new Elements.DOMTreeWidget.DOMTreeWidget(undefined, [], view);
      renderElementIntoDOM(domTree);
      domTree.modelAdded(target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel);
      return {view, domTree};
    }

    const highlightsNodeOnRequestEvent = (inScope: boolean) => async () => {
      const {view} = createDomTree();
      SDK.TargetManager.TargetManager.instance().setScopeTarget(inScope ? target : null);

      const model = target.model(SDK.OverlayModel.OverlayModel);
      assert.exists(model);
      const node = new SDK.DOMModel.DOMNode(target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel);

      assert.isNull(view.input.currentHighlightedNode);
      const viewCallCount = view.callCount;
      model.dispatchEventToListeners(SDK.OverlayModel.Events.HIGHLIGHT_NODE_REQUESTED, node);
      if (inScope) {
        await view.nextInput;
        assert.strictEqual(view.input.currentHighlightedNode, node);
        sinon.assert.callCount(view, viewCallCount + 1);
      } else {
        assert.isNull(view.input.currentHighlightedNode);
        sinon.assert.callCount(view, viewCallCount);
      }
    };

    it('highlights node on in scope request event', highlightsNodeOnRequestEvent(true));
    it('does not highlight node on out of scope request event', highlightsNodeOnRequestEvent(false));

    it('listens to overlay model events only while showing', () => {
      const targetManager = SDK.TargetManager.TargetManager.instance();
      const addModelListener = sinon.spy(targetManager, 'addModelListener');
      const removeModelListener = sinon.spy(targetManager, 'removeModelListener');
      const domTree = new Elements.DOMTreeWidget.DOMTreeWidget(
          undefined, [], createViewFunctionStub(Elements.DOMTreeWidget.DOMTreeWidget));
      const registered = (spy: sinon.SinonSpy, eventType: SDK.OverlayModel.Events): number =>
          spy.getCalls()
              .filter(call => call.args[0] === SDK.OverlayModel.OverlayModel && call.args[1] === eventType &&
                          call.args[3] === domTree)
              .length;
      const HIGHLIGHT_NODE_REQUESTED = SDK.OverlayModel.Events.HIGHLIGHT_NODE_REQUESTED;
      const INSPECT_MODE_WILL_BE_TOGGLED = SDK.OverlayModel.Events.INSPECT_MODE_WILL_BE_TOGGLED;

      // Creating a tree (e.g. for a node logged to the Console that is never
      // shown) must not register anything that keeps it alive.
      sinon.assert.notCalled(addModelListener);

      renderElementIntoDOM(domTree);
      assert.strictEqual(registered(addModelListener, HIGHLIGHT_NODE_REQUESTED), 1);
      assert.strictEqual(registered(addModelListener, INSPECT_MODE_WILL_BE_TOGGLED), 1);
      sinon.assert.notCalled(removeModelListener);

      domTree.detach();
      assert.strictEqual(registered(removeModelListener, HIGHLIGHT_NODE_REQUESTED), 1);
      assert.strictEqual(registered(removeModelListener, INSPECT_MODE_WILL_BE_TOGGLED), 1);
    });
  });

  describe('show-html-comments setting', () => {
    it('updates showComments when setting changes', async () => {
      const view = createViewFunctionStub(Elements.DOMTreeWidget.DOMTreeWidget);
      const domTree = new Elements.DOMTreeWidget.DOMTreeWidget(undefined, [], view);
      renderElementIntoDOM(domTree);

      assert.isTrue(domTree.showComments);
      assert.isTrue(view.input.showComments);

      const setting =
          Common.Settings.Settings.instance().resolve(SettingsUI.ElementsSettings.showHTMLCommentsSettingDescriptor);
      setting.set(false);

      assert.isFalse(domTree.showComments);
      assert.isFalse(view.input.showComments);
    });

    it('removes change listener on detach', async () => {
      const view = createViewFunctionStub(Elements.DOMTreeWidget.DOMTreeWidget);
      const domTree = new Elements.DOMTreeWidget.DOMTreeWidget(undefined, [], view);
      renderElementIntoDOM(domTree);

      domTree.detach();
      const setting =
          Common.Settings.Settings.instance().resolve(SettingsUI.ElementsSettings.showHTMLCommentsSettingDescriptor);
      const viewCallCount = view.callCount;
      setting.set(false);

      sinon.assert.callCount(view, viewCallCount);
      assert.isTrue(domTree.showComments);
    });

    it('applies a setting change made while hidden once shown again', async () => {
      const view = createViewFunctionStub(Elements.DOMTreeWidget.DOMTreeWidget);
      const domTree = new Elements.DOMTreeWidget.DOMTreeWidget(undefined, [], view);
      renderElementIntoDOM(domTree);
      domTree.detach();

      const setting =
          Common.Settings.Settings.instance().resolve(SettingsUI.ElementsSettings.showHTMLCommentsSettingDescriptor);
      setting.set(false);
      assert.isTrue(domTree.showComments);

      renderElementIntoDOM(domTree);
      assert.isFalse(domTree.showComments);
      assert.isFalse(view.input.showComments);
    });

    it('retains an explicit showComments=false override when shown if the setting has not changed', () => {
      const setting =
          Common.Settings.Settings.instance().resolve(SettingsUI.ElementsSettings.showHTMLCommentsSettingDescriptor);
      setting.set(true);

      const domTree = new Elements.DOMTreeWidget.DOMTreeWidget();
      domTree.showComments = false;
      assert.isFalse(domTree.showComments);

      renderElementIntoDOM(domTree);
      assert.isFalse(domTree.showComments);
      domTree.detach();
    });
  });

  describe('image preview popover', () => {
    it('shows preview when hovering over a link', async () => {
      const clock = sinon.useFakeTimers();
      try {
        const domTree = new Elements.DOMTreeWidget.DOMTreeWidget();
        domTree.markAsRoot();
        renderElementIntoDOM(domTree);
        domTree.performUpdate();

        const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
        assert.exists(tree);

        const link = tree.createChild('span');
        link.boxInWindow = () => new AnchorBox(0, 0, 10, 10);
        const imageUrl = Platform.DevToolsPath.urlString`http://example.com/image.png`;
        Elements.ImagePreviewPopover.ImagePreviewPopover.setImageUrl(link, imageUrl);

        const buildStub =
            sinon.stub(Components.ImagePreview.ImagePreview, 'build').resolves(document.createElement('div'));

        const event = new MouseEvent('mousemove', {
          bubbles: true,
          cancelable: true,
          composed: true,
          clientX: 5,
          clientY: 5,
        });
        link.dispatchEvent(event);

        for (let i = 0; i < 20; i++) {
          if (buildStub.called) {
            break;
          }
          clock.tick(1);
          await Promise.resolve();
        }

        sinon.assert.calledWith(buildStub, imageUrl, true);
        domTree.detach();
      } finally {
        clock.restore();
      }
    });
  });

  describe('issue tooltip popover', () => {
    it('shows issue tooltip when hovering over a violating element', async () => {
      const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
      sinon.stub(domModel, 'requestDocument').resolves(null);
      const {domTree} = setupDOMTreeWidget(target);

      try {
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'DIV',
        });
        domTree.rootDOMNode = rootNode;
        domTree.performUpdate();
        await waitForTreeUpdates();

        const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
        assert.exists(tree);
        const widgetElement = tree.shadowRoot?.querySelector('devtools-widget');
        assert.exists(widgetElement);
        const widget = UI.Widget.Widget.get(widgetElement) as Elements.DOMTreeElementWidget.DOMTreeElementWidget;
        assert.exists(widget);

        const mockIssue = new IssuesManager.GenericIssue.GenericIssue({
          errorType: Protocol.Audits.GenericIssueErrorType.FormLabelForNameError,
          frameId: '1' as Protocol.Page.FrameId,
        },
                                                                      null);

        sinon.stub(widget, 'issues').get(() => [mockIssue]);

        const violatingTag = widget.contentElement.querySelector('.webkit-html-tag-name');
        assert.exists(violatingTag);
        violatingTag.classList.add('violating-element');
        violatingTag.boxInWindow = () => new AnchorBox(0, 0, 10, 10);

        const issueHelper = domTree.issuePopoverHelperForTest();
        assert.exists(issueHelper);

        const event = new MouseEvent('mousemove', {
          bubbles: true,
          cancelable: true,
          composed: true,
        });
        Object.defineProperty(event, 'composedPath', {
          value: () => [violatingTag],
        });

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const request = (issueHelper as any).getRequest(event);
        assert.exists(request);
        assert.deepEqual(request.box, new AnchorBox(0, 0, 10, 10));

        const popover = new UI.GlassPane.GlassPane();
        const shown = await request.show(popover);
        assert.isTrue(shown);
        const content = popover.contentElement.querySelector('.squiggles-content');
        assert.exists(content);
        assert.include(content.textContent, 'Incorrect use of <label for=FORM_ELEMENT>');
      } finally {
        domTree.detach();
      }
    });

    it('shows issue tooltip when hovering over an attribute violating element', async () => {
      const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
      sinon.stub(domModel, 'requestDocument').resolves(null);
      const {domTree} = setupDOMTreeWidget(target);

      try {
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'DIV',
          attributes: ['id', 'test-id'],
        });
        domTree.rootDOMNode = rootNode;
        domTree.performUpdate();
        await waitForTreeUpdates();

        const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
        assert.exists(tree);
        const widgetElement = tree.shadowRoot?.querySelector('devtools-widget');
        assert.exists(widgetElement);
        const widget = UI.Widget.Widget.get(widgetElement) as Elements.DOMTreeElementWidget.DOMTreeElementWidget;
        assert.exists(widget);

        const mockIssue = new IssuesManager.GenericIssue.GenericIssue({
          errorType: Protocol.Audits.GenericIssueErrorType.FormLabelForNameError,
          frameId: '1' as Protocol.Page.FrameId,
          violatingNodeAttribute: 'id',
        },
                                                                      null);

        sinon.stub(widget, 'issues').get(() => [mockIssue]);

        const violatingAttr = widget.contentElement.querySelector('.webkit-html-attribute-name');
        assert.exists(violatingAttr);
        violatingAttr.classList.add('violating-element');
        violatingAttr.boxInWindow = () => new AnchorBox(0, 0, 10, 10);

        const issueHelper = domTree.issuePopoverHelperForTest();
        assert.exists(issueHelper);

        const event = new MouseEvent('mousemove', {
          bubbles: true,
          cancelable: true,
          composed: true,
        });
        Object.defineProperty(event, 'composedPath', {
          value: () => [violatingAttr],
        });

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const request = (issueHelper as any).getRequest(event);
        assert.exists(request);
        assert.deepEqual(request.box, new AnchorBox(0, 0, 10, 10));

        const popover = new UI.GlassPane.GlassPane();
        const shown = await request.show(popover);
        assert.isTrue(shown);
        const content = popover.contentElement.querySelector('.squiggles-content');
        assert.exists(content);
        assert.include(content.textContent, 'Incorrect use of <label for=FORM_ELEMENT>');
      } finally {
        domTree.detach();
      }
    });

    it('shows issue tooltip when hovering over a violating text node or its entity span', async () => {
      const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
      sinon.stub(domModel, 'requestDocument').resolves(null);
      const {domTree} = setupDOMTreeWidget(target);
      const previousGlassPaneContainer = UI.GlassPane.GlassPane.container(document);
      let clock: sinon.SinonFakeTimers|undefined;

      try {
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'SELECT',
          children: [
            {
              nodeId: 2,
              nodeName: 'OPTION',
            },
            {
              nodeId: 3,
              backendNodeId: 3,
              nodeName: '#text',
              nodeValue: 'Stray\u00a0select text',
            },
          ],
        });
        domTree.expandRoot = true;
        domTree.rootDOMNode = rootNode;
        domTree.performUpdate();
        await waitForTreeUpdates();

        const textNode = rootNode.children()?.[1];
        assert.exists(textNode);
        const textNodeTreeElement = requireTreeElement(domTree, textNode);
        const widget = treeWidgetOf(textNodeTreeElement);
        assert.exists(widget);

        const accessibilityIssue = new IssuesManager.ElementAccessibilityIssue.ElementAccessibilityIssue({
          nodeId: 3 as Protocol.DOM.BackendNodeId,
          elementAccessibilityIssueReason: Protocol.Audits.ElementAccessibilityIssueReason.DisallowedSelectChild,
          hasDisallowedAttributes: false,
        },
                                                                                                         null);
        const unsupportedIssue = new IssuesManager.ContentSecurityPolicyIssue.ContentSecurityPolicyIssue({
          violatedDirective: 'script-src',
          isReportOnly: false,
          contentSecurityPolicyViolationType: Protocol.Audits.ContentSecurityPolicyViolationType.KInlineViolation,
        },
                                                                                                         null);

        sinon.stub(widget, 'issues').get(() => [accessibilityIssue, unsupportedIssue]);
        widget.performUpdate();

        const violatingText = widget.contentElement.querySelector('.webkit-html-text-node');
        assert.exists(violatingText);
        assert.isTrue(violatingText.classList.contains('violating-element'));

        UI.GlassPane.GlassPane.setContainer(domTree.element);
        clock = sinon.useFakeTimers();
        const createPopoverSpy = sinon.spy(UI.PopoverHelper.PopoverHelper, 'createPopover');

        const getHoveredTargets = [
          () => widget.contentElement.querySelector('.webkit-html-text-node'),
          () => widget.contentElement.querySelector('.webkit-html-text-node .webkit-html-entity-value'),
        ];

        for (const getHoveredTarget of getHoveredTargets) {
          const hoveredTarget = getHoveredTarget();
          assert.exists(hoveredTarget);
          createPopoverSpy.resetHistory();
          hoveredTarget.dispatchEvent(new MouseEvent('mousemove', {
            bubbles: true,
            cancelable: true,
            composed: true,
          }));
          await clock.tickAsync(300);

          sinon.assert.calledOnce(createPopoverSpy);
          const popover = createPopoverSpy.firstCall.returnValue;
          const items = popover.contentElement.querySelectorAll('.squiggles-content-item');
          assert.lengthOf(items, 1);
          assert.include(items[0].textContent, 'Invalid element or text node within <select>');

          domTree.selectDOMNode(null);
        }
      } finally {
        clock?.restore();
        domTree.detach();
        if (previousGlassPaneContainer) {
          UI.GlassPane.GlassPane.setContainer(previousGlassPaneContainer);
        }
      }
    });

    it('renders screenshot of multi-issue tooltip popover', async () => {
      const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
      sinon.stub(domModel, 'requestDocument').resolves(null);
      const {domTree} = setupDOMTreeWidget(target, {includeCommonStyles: true, width: 800, height: 100});
      const previousGlassPaneContainer = UI.GlassPane.GlassPane.container(document);
      let clock: sinon.SinonFakeTimers|undefined;

      try {
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'INPUT',
          attributes: ['type', 'text', 'id', 'email'],
        });
        domTree.rootDOMNode = rootNode;
        domTree.performUpdate();
        await waitForTreeUpdates();

        const widget = findElementsTreeWidget(domTree, rootNode);
        assert.exists(widget);

        const autocompleteIssue = new IssuesManager.GenericIssue.GenericIssue({
          errorType: Protocol.Audits.GenericIssueErrorType.FormInputAssignedAutocompleteValueToIdOrNameAttributeError,
          frameId: '1' as Protocol.Page.FrameId,
          violatingNodeAttribute: 'id',
        },
                                                                              null);
        const duplicateIdIssue = new IssuesManager.GenericIssue.GenericIssue({
          errorType: Protocol.Audits.GenericIssueErrorType.FormDuplicateIdForInputError,
          frameId: '1' as Protocol.Page.FrameId,
          violatingNodeAttribute: 'id',
        },
                                                                             null);

        sinon.stub(widget, 'issues').get(() => [autocompleteIssue, duplicateIdIssue]);
        widget.performUpdate();

        const violatingAttr = widget.contentElement.querySelector('.webkit-html-attribute-name.violating-element');
        assert.exists(violatingAttr);

        UI.GlassPane.GlassPane.setContainer(domTree.element);
        clock = sinon.useFakeTimers();
        const createPopoverSpy = sinon.spy(UI.PopoverHelper.PopoverHelper, 'createPopover');
        violatingAttr.dispatchEvent(new MouseEvent('mousemove', {
          bubbles: true,
          cancelable: true,
          composed: true,
        }));
        await clock.tickAsync(300);
        clock.restore();
        clock = undefined;

        sinon.assert.calledOnce(createPopoverSpy);
        const popover = createPopoverSpy.firstCall.returnValue;
        const items = popover.contentElement.querySelectorAll('.squiggles-content-item');
        assert.lengthOf(items, 2);

        await assertScreenshot('elements/dom_tree_widget_issue_tooltip_popover.png');
      } finally {
        clock?.restore();
        domTree.detach();
        if (previousGlassPaneContainer) {
          UI.GlassPane.GlassPane.setContainer(previousGlassPaneContainer);
        }
      }
    });

    it('hides popovers when selectDOMNode, hideImagePreview, and detach are called', () => {
      const domTree = new Elements.DOMTreeWidget.DOMTreeWidget();
      domTree.markAsRoot();
      renderElementIntoDOM(domTree);
      domTree.performUpdate();

      const imagePopover = domTree.imagePreviewPopoverForTest();
      assert.exists(imagePopover);
      const imageHideSpy = sinon.spy(imagePopover, 'hide');

      const issueHelper = domTree.issuePopoverHelperForTest();
      assert.exists(issueHelper);
      const issueHideSpy = sinon.spy(issueHelper, 'hidePopover');

      domTree.hideImagePreview();
      sinon.assert.calledOnce(imageHideSpy);

      domTree.selectDOMNode(null);
      sinon.assert.calledTwice(imageHideSpy);
      sinon.assert.calledOnce(issueHideSpy);

      domTree.detach();
      sinon.assert.calledThrice(imageHideSpy);
      sinon.assert.calledTwice(issueHideSpy);
    });
  });

  interface TestDOMNodeConfig {
    nodeId: number;
    backendNodeId?: number;
    nodeName: string;
    nodeType?: number;
    attributes?: string[];
    nodeValue?: string;
    children?: TestDOMNodeConfig[];
    adoptedStyleSheets?: Protocol.DOM.StyleSheetId[];
  }

  function createTestDOMTree(domModel: SDK.DOMModel.DOMModel, config: TestDOMNodeConfig,
                             parentId?: Protocol.DOM.NodeId): SDK.DOMModel.DOMNode {
    const convertNode = (nodeConfig: TestDOMNodeConfig, pId?: Protocol.DOM.NodeId): Protocol.DOM.Node => {
      const isText = nodeConfig.nodeName === '#text';
      return {
        nodeId: nodeConfig.nodeId as Protocol.DOM.NodeId,
        parentId: pId,
        backendNodeId: nodeConfig.backendNodeId as Protocol.DOM.BackendNodeId,
        nodeType: nodeConfig.nodeType ?? (isText ? Node.TEXT_NODE : Node.ELEMENT_NODE),
        nodeName: nodeConfig.nodeName,
        localName: isText ? '#text' : nodeConfig.nodeName.toLowerCase(),
        nodeValue: nodeConfig.nodeValue ?? '',
        attributes: nodeConfig.attributes,
        // eslint-disable-next-line @devtools/no-adopted-style-sheets
        adoptedStyleSheets: nodeConfig.adoptedStyleSheets,
        childNodeCount: nodeConfig.children?.length ?? 0,
        children: nodeConfig.children?.map(child => convertNode(child, nodeConfig.nodeId as Protocol.DOM.NodeId)),
      };
    };

    const payload = convertNode(config, parentId);
    const node = (payload.nodeName === '#document' || payload.nodeType === Node.DOCUMENT_NODE) ?
        new SDK.DOMModel.DOMDocument(domModel, payload) :
        SDK.DOMModel.DOMNode.create(domModel, null, false, payload);
    assert.isNotNull(node);
    return node;
  }

  function setupDOMTreeWidget(target: SDK.Target.Target,
                              options?: {includeCommonStyles?: boolean, width?: number, height?: number}):
      {domTree: Elements.DOMTreeWidget.DOMTreeWidget, domModel: SDK.DOMModel.DOMModel} {
    const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
    if (!('restore' in domModel.requestDocument)) {
      sinon.stub(domModel, 'requestDocument').resolves(null);
    }
    const domTree = new Elements.DOMTreeWidget.DOMTreeWidget();
    domTree.markAsRoot();
    renderElementIntoDOM(domTree, options);
    domTree.performUpdate();
    domTree.modelAdded(domModel);
    return {domTree, domModel};
  }

  // Updating DOMTreeWidget renders the outer devtools-tree element.
  // When devtools-tree connects the child devtools-widget elements, their internal
  // ElementsTreeWidgets schedule their render updates in a subsequent microtask.
  // We wait for DOMTreeWidget, and then await all child widget updates.
  async function waitForTreeUpdates(): Promise<void> {
    await UI.Widget.Widget.allUpdatesComplete;
    await UI.Widget.Widget.allUpdatesComplete;
  }

  /** Runs throttled processes at once so that tests do not wait on wall-clock time. */
  function runThrottledProcessesImmediately(): void {
    sinon.stub(Common.Throttler.Throttler.prototype, 'schedule').callsFake(async process => {
      await process();
    });
  }

  function findElementsTreeWidget(domTree: Elements.DOMTreeWidget.DOMTreeWidget, node: SDK.DOMModel.DOMNode,
                                  isClosingTag = false): Elements.DOMTreeElementWidget.DOMTreeElementWidget|null {
    const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
    if (!tree) {
      return null;
    }
    for (const el of tree.getInternalTreeOutlineForTest().contentElement.querySelectorAll('devtools-widget')) {
      const widget = UI.Widget.Widget.get(el);
      if (widget instanceof Elements.DOMTreeElementWidget.DOMTreeElementWidget && widget.node === node &&
          widget.isClosingTag === isClosingTag) {
        return widget;
      }
    }
    return null;
  }
  describe('context menu', () => {
    async function setupTextNodeTree():
        Promise<{domTree: Elements.DOMTreeWidget.DOMTreeWidget, textNodeContainer: Element}> {
      const {domTree, domModel} = setupDOMTreeWidget(target);
      const rootNode = createTestDOMTree(domModel, {
        nodeId: 1,
        nodeName: 'BODY',
        children: [{nodeId: 2, nodeName: '#text', nodeValue: 'Some text'}],
      });
      domTree.rootDOMNode = rootNode;
      domTree.selectDOMNode(rootNode.children()![0]);
      domTree.performUpdate();
      await waitForTreeUpdates();

      // A single text child is rendered inline in the parent's widget.
      const widget = findElementsTreeWidget(domTree, rootNode);
      assert.exists(widget);
      const textNodeContainer = widget.contentElement.querySelector('.webkit-html-text-node');
      assert.exists(textNodeContainer);
      return {domTree, textNodeContainer};
    }

    it('allows default context menu on text selection when editing', async () => {
      const {domTree, textNodeContainer} = await setupTextNodeTree();
      try {
        assert.isFalse(UI.UIUtils.isEditing());
        UI.UIUtils.markBeingEdited(textNodeContainer, true);
        assert.isTrue(UI.UIUtils.isEditing());

        const event = new MouseEvent('contextmenu', {bubbles: true, composed: true, cancelable: true});
        const preventDefaultSpy = sinon.spy(event, 'preventDefault');
        textNodeContainer.dispatchEvent(event);
        sinon.assert.notCalled(preventDefaultSpy);
        UI.UIUtils.markBeingEdited(textNodeContainer, false);
      } finally {
        domTree.detach();
      }
    });

    it('prevents default context menu on node selection and no edit', async () => {
      const {domTree, textNodeContainer} = await setupTextNodeTree();
      try {
        assert.isFalse(UI.UIUtils.isEditing());

        const event = new MouseEvent('contextmenu', {bubbles: true, composed: true, cancelable: true});
        const preventDefaultSpy = sinon.spy(event, 'preventDefault');
        textNodeContainer.dispatchEvent(event);
        sinon.assert.called(preventDefaultSpy);
      } finally {
        domTree.detach();
      }
    });

    it('invokes showContextMenu with (node, event) on opening and closing tag gutter clicks for MouseEvent only',
       async () => {
         const {domTree, domModel} = setupDOMTreeWidget(target);
         try {
           const rootNode = createTestDOMTree(domModel, {
             nodeId: 1,
             nodeName: 'DIV',
             children: [{nodeId: 2, nodeName: 'P'}],
           });
           domTree.rootDOMNode = rootNode;
           domTree.setNodeExpanded(rootNode, true);
           domTree.performUpdate();
           await waitForTreeUpdates();

           const openingWidget = findElementsTreeWidget(domTree, rootNode, false);
           const closingWidget = findElementsTreeWidget(domTree, rootNode, true);
           assert.exists(openingWidget);
           assert.exists(closingWidget);

           const openingGutter = openingWidget.contentElement.querySelector('.gutter-container');
           const closingGutter = closingWidget.contentElement.querySelector('.gutter-container');
           assert.exists(openingGutter);
           assert.exists(closingGutter);

           const showContextMenuStub = sinon.stub(domTree, 'showContextMenu').resolves();

           const openMouseEvent = new MouseEvent('click', {bubbles: true, cancelable: true});
           openingGutter.dispatchEvent(openMouseEvent);
           sinon.assert.calledOnceWithExactly(showContextMenuStub, rootNode, openMouseEvent);

           showContextMenuStub.resetHistory();
           const closeMouseEvent = new MouseEvent('click', {bubbles: true, cancelable: true});
           closingGutter.dispatchEvent(closeMouseEvent);
           sinon.assert.calledOnceWithExactly(showContextMenuStub, rootNode, closeMouseEvent);

           showContextMenuStub.resetHistory();
           openingGutter.dispatchEvent(new Event('click', {bubbles: true, cancelable: true}));
           closingGutter.dispatchEvent(new Event('click', {bubbles: true, cancelable: true}));
           sinon.assert.notCalled(showContextMenuStub);
         } finally {
           domTree.detach();
         }
       });
  });

  describe('rendering and interactions', () => {
    it('renders DOM tree using <devtools-tree> and ElementsTreeWidget', async () => {
      const {domTree, domModel} = setupDOMTreeWidget(target);
      try {
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'DIV',
          children: [{nodeId: 2, nodeName: '#text', nodeValue: 'Hello world'}],
        });
        domTree.rootDOMNode = rootNode;
        domTree.performUpdate();

        // Wait for devtools-tree to render its template.
        await UI.Widget.Widget.allUpdatesComplete;

        const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
        assert.exists(tree);

        const internalTree = tree.getInternalTreeOutlineForTest();
        const rootTreeElements = internalTree.rootElement().children();
        assert.lengthOf(rootTreeElements, 1);

        // Verify ElementsTreeWidget is rendered for the root node.
        const widgetElement = rootTreeElements[0].listItemElement.querySelector('devtools-widget');
        assert.exists(widgetElement);
        const widget = UI.Widget.Widget.get(widgetElement);
        assert.instanceOf(widget, Elements.DOMTreeElementWidget.DOMTreeElementWidget);
        assert.strictEqual((widget as Elements.DOMTreeElementWidget.DOMTreeElementWidget).node, rootNode);
      } finally {
        domTree.detach();
      }
    });

    it('renders exactly one selection fill element on tree element level for DOM nodes, shortcuts, and adopted style sheets',
       async () => {
         const {domTree, domModel} = setupDOMTreeWidget(target);
         const sheetId = 'sheet-selection-test' as Protocol.DOM.StyleSheetId;
         try {
           const rootNode = createTestDOMTree(domModel, {
             nodeId: 1,
             nodeName: '#document',
             adoptedStyleSheets: [sheetId],
             children: [
               {
                 nodeId: 2,
                 nodeName: 'HTML',
                 children: [
                   {
                     nodeId: 3,
                     nodeName: 'BODY',
                     children: [{nodeId: 4, nodeName: 'DIALOG'}],
                   },
                 ],
               },
             ],
           });
           const adoptedSheet = rootNode.adoptedStyleSheetsForNode[0];
           sinon.stub(adoptedSheet.cssModel, 'getStyleSheetText').resolves('.a {}');
           adoptedSheet.cssModel.styleSheetAdded({
             styleSheetId: sheetId,
             frameId: '' as Protocol.Page.FrameId,
             sourceURL: '',
             title: '',
             origin: 'regular' as Protocol.CSS.StyleSheetOrigin,
             disabled: false,
             isInline: false,
             isMutable: true,
             isConstructed: true,
             startLine: 0,
             startColumn: 0,
             endLine: 0,
             endColumn: 5,
             length: 5,
             loadingFailed: false,
           });

           const dialogNode = rootNode.children()![0].children()![0].children()![0];
           const shortcut = new SDK.DOMModel.DOMNodeShortcut(domModel.target(), dialogNode.backendNodeId(),
                                                             Node.ELEMENT_NODE, 'DIALOG');
           domModel.dispatchEventToListeners(SDK.DOMModel.Events.TopLayerElementsChanged, {
             document: rootNode as SDK.DOMModel.DOMDocument,
             documentShortcuts: [shortcut],
           });

           domTree.rootDOMNode = rootNode;
           domTree.setNodeExpanded(rootNode, true);
           domTree.setNodeExpanded(rootNode.children()![0], true);
           domTree.setNodeExpanded(rootNode.children()![0].children()![0], true);
           domTree.setAdoptedStyleSheetsExpanded(rootNode, true);
           domTree.setAdoptedStyleSheetExpanded(adoptedSheet, true);
           domTree.setTopLayerExpanded(rootNode as SDK.DOMModel.DOMDocument, true);
           domTree.performUpdate();
           await waitForTreeUpdates();

           const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
           assert.exists(tree);

           const listItems = tree.shadowRoot?.querySelectorAll('li');
           assert.exists(listItems);
           assert.isAbove(listItems.length, 5);

           for (const li of listItems) {
             const selections = li.querySelectorAll('.selection');
             assert.lengthOf(selections, 1, `Expected exactly 1 .selection element in row: ${li.textContent}`);
             assert.exists(li.querySelector(':scope > .selection.fill'),
                           `Expected selection fill at tree element level in row: ${li.textContent}`);
             assert.isNull(li.querySelector('.tree-element-title .selection'),
                           `Expected no selection fill inside title/widget in row: ${li.textContent}`);
           }
         } finally {
           domTree.detach();
         }
       });

    it('handles selection and expansion', async () => {
      const {domTree, domModel} = setupDOMTreeWidget(target);
      try {
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'DIV',
          children: [{nodeId: 2, nodeName: 'SPAN'}],
        });
        domTree.rootDOMNode = rootNode;

        const childNode = rootNode.children()![0];
        domTree.selectDOMNode(childNode);
        assert.strictEqual(domTree.selectedDOMNode(), childNode);
        assert.isTrue(domTree.isNodeExpanded(rootNode));

        domTree.setNodeExpanded(rootNode, false);
        assert.isFalse(domTree.isNodeExpanded(rootNode));
      } finally {
        domTree.detach();
      }
    });

    it('expands a collapsed node when its expand button is clicked', async () => {
      const {domTree, domModel} = setupDOMTreeWidget(target);
      try {
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'DIV',
          children: [{nodeId: 2, nodeName: 'SPAN'}],
        });
        domTree.rootDOMNode = rootNode;
        domTree.performUpdate();
        await waitForTreeUpdates();
        assert.isFalse(domTree.isNodeExpanded(rootNode));

        const devtoolsTree = domTree.contentElement.querySelector('devtools-tree');
        assert.exists(devtoolsTree?.shadowRoot);
        const widgetEl = devtoolsTree.shadowRoot.querySelector('devtools-widget');
        assert.exists(widgetEl);
        const widget = UI.Widget.Widget.get(widgetEl) as Elements.DOMTreeElementWidget.DOMTreeElementWidget;
        const button = widget.contentElement.querySelector<HTMLButtonElement>('button.expand-button');
        assert.exists(button);
        button.click();

        assert.isTrue(domTree.isNodeExpanded(rootNode));
      } finally {
        domTree.detach();
      }
    });

    it('collapses children of a node', async () => {
      const {domTree, domModel} = setupDOMTreeWidget(target);
      try {
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'DIV',
          children: [
            {
              nodeId: 2,
              nodeName: 'DIV',
              children: [
                {
                  nodeId: 3,
                  nodeName: 'SPAN',
                  children: [{nodeId: 4, nodeName: 'B'}],
                },
              ],
            },
          ],
        });
        domTree.rootDOMNode = rootNode;
        domTree.setNodeExpanded(rootNode, true);
        const childNode = rootNode.children()![0];
        const grandChildNode = childNode.children()![0];
        domTree.setNodeExpanded(childNode, true);
        domTree.setNodeExpanded(grandChildNode, true);
        domTree.performUpdate();
        await waitForTreeUpdates();

        assert.isTrue(domTree.isNodeExpanded(rootNode));
        assert.isTrue(domTree.isNodeExpanded(childNode));
        assert.isTrue(domTree.isNodeExpanded(grandChildNode));

        domTree.collapseChildren(rootNode);
        await waitForTreeUpdates();

        assert.isTrue(domTree.isNodeExpanded(rootNode));
        assert.isFalse(domTree.isNodeExpanded(childNode));
        assert.isFalse(domTree.isNodeExpanded(grandChildNode));

        const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree')!;
        const internalTree = tree.getInternalTreeOutlineForTest();
        const rootTreeElement = internalTree.rootElement().children()[0];
        const childTreeElement = rootTreeElement.children()[0];
        assert.isFalse(childTreeElement.expanded);
      } finally {
        domTree.detach();
      }
    });

    it('supports omitRootDOMNode', async () => {
      const {domTree, domModel} = setupDOMTreeWidget(target);
      try {
        domTree.omitRootDOMNode = true;
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'BODY',
          children: [{nodeId: 2, nodeName: 'H1'}],
        });
        domTree.rootDOMNode = rootNode;
        domTree.performUpdate();

        // Wait for devtools-tree to render its template.
        await UI.Widget.Widget.allUpdatesComplete;

        const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
        assert.exists(tree);

        const internalTree = tree.getInternalTreeOutlineForTest();
        const children = internalTree.rootElement().children();
        assert.lengthOf(children, 1);

        const widgetElement = children[0].listItemElement.querySelector('devtools-widget');
        assert.exists(widgetElement);
        const widget = UI.Widget.Widget.get(widgetElement) as Elements.DOMTreeElementWidget.DOMTreeElementWidget;
        assert.exists(widget);
        assert.strictEqual(widget.node, rootNode.children()![0]);
      } finally {
        domTree.detach();
      }
    });

    it('fetches children asynchronously when children are not loaded initially', async () => {
      const {domTree, domModel} = setupDOMTreeWidget(target);
      try {
        domTree.omitRootDOMNode = true;
        const rootNode = SDK.DOMModel.DOMNode.create(domModel, null, false, {
          nodeId: 1 as Protocol.DOM.NodeId,
          backendNodeId: 1 as Protocol.DOM.BackendNodeId,
          nodeType: Node.DOCUMENT_NODE,
          nodeName: '#document',
          localName: '',
          nodeValue: '',
          childNodeCount: 1,
        });
        assert.isNotNull(rootNode);

        let getChildNodesCallback: ((children: SDK.DOMModel.DOMNode[]|null) => void)|undefined;
        sinon.stub(rootNode, 'getChildNodes').callsFake(callback => {
          getChildNodesCallback = callback;
          const htmlNode = createTestDOMTree(domModel, {nodeId: 2, nodeName: 'HTML'});
          rootNode.childrenInternal = [htmlNode];
        });

        domTree.rootDOMNode = rootNode;
        domTree.performUpdate();

        assert.isDefined(getChildNodesCallback);
        getChildNodesCallback?.(rootNode.childrenInternal);
        domTree.performUpdate();

        await UI.Widget.Widget.allUpdatesComplete;

        const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
        assert.exists(tree);

        const internalTree = tree.getInternalTreeOutlineForTest();
        const children = internalTree.rootElement().children();
        assert.lengthOf(children, 1);
      } finally {
        domTree.detach();
      }
    });

    it('automatically expands html element and renders its children when root is document',
       async () => {
         const {domTree, domModel} = setupDOMTreeWidget(target);
         try {
           domTree.omitRootDOMNode = true;
           const docNode = createTestDOMTree(domModel, {
             nodeId: 1,
             nodeType: Node.DOCUMENT_NODE,
             nodeName: '#document',
             children: [
               {
                 nodeId: 2,
                 nodeName: 'HTML',
                 attributes: ['lang', 'en'],
                 children: [
                   {nodeId: 3, nodeName: 'HEAD'},
                   {nodeId: 4, nodeName: 'BODY'},
                 ],
               },
             ],
           });
           const htmlNode = docNode.children()![0];

           domTree.rootDOMNode = docNode;
           domTree.performUpdate();

           await waitForTreeUpdates();

           assert.isTrue(domTree.isNodeExpanded(htmlNode));

           const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
           assert.exists(tree);

           const internalTree = tree.getInternalTreeOutlineForTest();
           const rootElements = internalTree.rootElement().children();
           assert.lengthOf(rootElements, 1);
           const htmlTreeElement = rootElements[0];
           assert.isTrue(htmlTreeElement.expanded);
           assert.isTrue(htmlTreeElement.listItemElement.classList.contains('always-parent'));
           assert.lengthOf(htmlTreeElement.children(), 3);
         } finally {
           domTree.detach();
         }
       });

    it('fetches and renders children of the document element when the document root is expanded manually', async () => {
      // Models the Console case: the root is a document, it is rendered
      // (omitRootDOMNode = false) and not expanded by default
      // (expandRoot = false). Children are fetched lazily.
      const {domTree, domModel} = setupDOMTreeWidget(target);
      try {
        const docNode = SDK.DOMModel.DOMNode.create(domModel, null, false, {
          nodeId: 1 as Protocol.DOM.NodeId,
          backendNodeId: 1 as Protocol.DOM.BackendNodeId,
          nodeType: Node.DOCUMENT_NODE,
          nodeName: '#document',
          localName: '',
          nodeValue: '',
          childNodeCount: 1,
        });
        const rootElementNode = SDK.DOMModel.DOMNode.create(domModel, null, false, {
          nodeId: 2 as Protocol.DOM.NodeId,
          backendNodeId: 2 as Protocol.DOM.BackendNodeId,
          parentId: 1 as Protocol.DOM.NodeId,
          nodeType: Node.ELEMENT_NODE,
          nodeName: 'root',
          localName: 'root',
          nodeValue: '',
          childNodeCount: 1,
        });
        rootElementNode.parentNode = docNode;
        sinon.stub(docNode, 'getChildNodes').callsFake(callback => {
          docNode.childrenInternal = [rootElementNode];
          callback(docNode.childrenInternal);
        });
        const getRootElementChildNodes = sinon.stub(rootElementNode, 'getChildNodes').callsFake(callback => {
          const childNode = createTestDOMTree(domModel, {nodeId: 3, nodeName: 'child'});
          childNode.parentNode = rootElementNode;
          rootElementNode.childrenInternal = [childNode];
          callback(rootElementNode.childrenInternal);
        });

        domTree.rootDOMNode = docNode;
        domTree.performUpdate();
        await waitForTreeUpdates();

        domTree.setNodeExpanded(docNode, true);
        await waitForTreeUpdates();

        sinon.assert.calledOnce(getRootElementChildNodes);
        assert.isTrue(domTree.isNodeExpanded(rootElementNode));

        const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
        assert.exists(tree);
        const internalTree = tree.getInternalTreeOutlineForTest();
        const docTreeElement = internalTree.rootElement().children()[0];
        assert.lengthOf(docTreeElement.children(), 1);
        const rootTreeElement = docTreeElement.children()[0];
        assert.isTrue(rootTreeElement.expanded);
        // The child element and the closing tag.
        assert.lengthOf(rootTreeElement.children(), 2);
      } finally {
        domTree.detach();
      }
    });

    it('renders screenshot', async () => {
      const {domTree, domModel} = setupDOMTreeWidget(target, {includeCommonStyles: true});
      try {
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'DIV',
          attributes: ['id', 'container', 'class', 'main-view'],
          children: [
            {nodeId: 2, nodeName: 'H1', children: [{nodeId: 3, nodeName: '#text', nodeValue: 'Title'}]},
            {nodeId: 4, nodeName: 'SPAN', children: [{nodeId: 5, nodeName: '#text', nodeValue: 'Description'}]},
          ],
        });
        domTree.rootDOMNode = rootNode;
        domTree.setNodeExpanded(rootNode, true);
        domTree.performUpdate();

        await UI.Widget.Widget.allUpdatesComplete;

        await assertScreenshot('elements/elements_tree_outline_declarative.png');
      } finally {
        domTree.detach();
      }
    });

    it('supports maxTreeDepth', async () => {
      const {domTree, domModel} = setupDOMTreeWidget(target);
      try {
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'DIV',
          children: [{
            nodeId: 2,
            nodeName: 'P',
            children: [{nodeId: 3, nodeName: 'SPAN'}],
          }],
        });
        domTree.rootDOMNode = rootNode;
        domTree.maxTreeDepth = 1;
        domTree.setNodeExpanded(rootNode, true);
        domTree.performUpdate();

        await UI.Widget.Widget.allUpdatesComplete;

        const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
        assert.exists(tree);
        const internalTree = tree.getInternalTreeOutlineForTest();
        const rootTreeElements = internalTree.rootElement().children();
        assert.lengthOf(rootTreeElements, 1);
      } finally {
        domTree.detach();
      }
    });

    it('filters comment nodes based on showComments setting', async () => {
      const {domTree, domModel} = setupDOMTreeWidget(target);
      try {
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'DIV',
          children: [
            {nodeId: 2, nodeName: '#comment', nodeType: Node.COMMENT_NODE, nodeValue: 'comment text'},
            {nodeId: 3, nodeName: 'SPAN'},
          ],
        });
        domTree.rootDOMNode = rootNode;
        domTree.showComments = false;
        domTree.setNodeExpanded(rootNode, true);
        domTree.performUpdate();

        await UI.Widget.Widget.allUpdatesComplete;

        const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
        assert.exists(tree);
        const internalTree = tree.getInternalTreeOutlineForTest();
        const rootTreeElements = internalTree.rootElement().children();
        assert.isNotEmpty(rootTreeElements);
        // With comments filtered out, child elements are [SPAN, </DIV>].
        const childTreeElements = rootTreeElements[0].children();
        assert.lengthOf(childTreeElements, 2);
        const spanWidgetElement = childTreeElements[0].listItemElement.querySelector('devtools-widget');
        assert.exists(spanWidgetElement);
        const widget = UI.Widget.Widget.get(spanWidgetElement) as Elements.DOMTreeElementWidget.DOMTreeElementWidget;
        assert.strictEqual(widget.node?.nodeName(), 'SPAN');
      } finally {
        domTree.detach();
      }
    });

    it('sets correct jslog attributes on treeitems', async () => {
      const {domTree, domModel} = setupDOMTreeWidget(target);
      try {
        const rootNode = createTestDOMTree(domModel, {nodeId: 1, nodeName: 'DIV'});
        domTree.rootDOMNode = rootNode;
        domTree.performUpdate();

        await UI.Widget.Widget.allUpdatesComplete;

        const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
        assert.exists(tree);
        const internalTree = tree.getInternalTreeOutlineForTest();
        const rootTreeElements = internalTree.rootElement().children();
        assert.lengthOf(rootTreeElements, 1);

        const jslog = rootTreeElements[0].listItemElement.getAttribute('jslog');
        assert.isNotNull(jslog);
        assert.include(jslog, 'TreeItem');
        assert.include(jslog, 'elementsTreeOutline');
      } finally {
        domTree.detach();
      }
    });

    it('computes left indent correctly across nesting levels', async () => {
      const {domTree, domModel} = setupDOMTreeWidget(target);
      try {
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'DIV',
          children: [
            {
              nodeId: 2,
              nodeName: 'SECTION',
              children: [{nodeId: 3, nodeName: 'SPAN'}],
            },
          ],
        });
        domTree.rootDOMNode = rootNode;
        domTree.setNodeExpanded(rootNode, true);
        const sectionNode = rootNode.children()![0];
        domTree.setNodeExpanded(sectionNode, true);
        domTree.performUpdate();

        await UI.Widget.Widget.allUpdatesComplete;

        const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
        assert.exists(tree);
        const internalTree = tree.getInternalTreeOutlineForTest();
        const rootTreeElements = internalTree.rootElement().children();
        assert.lengthOf(rootTreeElements, 1);

        // Root DIV (depth 0, expandable): 12 * (0 - 1) + 1 = -11.
        const rootWidgetElement = rootTreeElements[0].listItemElement.querySelector('devtools-widget');
        const rootWidget =
            UI.Widget.Widget.get(rootWidgetElement!) as Elements.DOMTreeElementWidget.DOMTreeElementWidget;
        assert.strictEqual(rootWidget.computeLeftIndent, -11);

        // Section (depth 1, expandable): 12 * (1 - 1) + 1 = 1.
        const sectionTreeElement = rootTreeElements[0].children()[0];
        const sectionWidgetElement = sectionTreeElement.listItemElement.querySelector('devtools-widget');
        const sectionWidget =
            UI.Widget.Widget.get(sectionWidgetElement!) as Elements.DOMTreeElementWidget.DOMTreeElementWidget;
        assert.strictEqual(sectionWidget.computeLeftIndent, 1);

        // Span (depth 2, not expandable): 12 * (2 - 1) + 12 = 24.
        const spanTreeElement = sectionTreeElement.children()[0];
        const spanWidgetElement = spanTreeElement.listItemElement.querySelector('devtools-widget');
        const spanWidget =
            UI.Widget.Widget.get(spanWidgetElement!) as Elements.DOMTreeElementWidget.DOMTreeElementWidget;
        assert.strictEqual(spanWidget.computeLeftIndent, 24);

        // Closing DIV (depth 1 in tree hierarchy, not expandable): 12 * (1 - 1) + 12 = 12.
        const closingDivTreeElement = rootTreeElements[0].children()[1];
        const closingDivWidgetElement = closingDivTreeElement.listItemElement.querySelector('devtools-widget');
        const closingDivWidget =
            UI.Widget.Widget.get(closingDivWidgetElement!) as Elements.DOMTreeElementWidget.DOMTreeElementWidget;
        assert.strictEqual(closingDivWidget.computeLeftIndent, 12);
      } finally {
        domTree.detach();
      }
    });

    it('highlights and reveals node when highlighted in overlay', async () => {
      runThrottledProcessesImmediately();
      SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
      const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
      sinon.stub(domModel, 'requestDocument').resolves(null);
      const {domTree} = setupDOMTreeWidget(target);
      try {
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'DIV',
          children: [
            {
              nodeId: 2,
              nodeName: 'P',
              children: [{nodeId: 3, nodeName: 'SPAN'}],
            },
          ],
        });
        domTree.rootDOMNode = rootNode;
        // Keep root node and P collapsed initially.
        domTree.performUpdate();

        await UI.Widget.Widget.allUpdatesComplete;

        const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
        assert.exists(tree);
        const internalTree = tree.getInternalTreeOutlineForTest();
        const rootTreeElements = internalTree.rootElement().children();
        assert.lengthOf(rootTreeElements, 1);
        assert.isFalse(rootTreeElements[0].expanded);

        const overlayModel = target.model(SDK.OverlayModel.OverlayModel);
        assert.exists(overlayModel);
        const pNode = rootNode.children()![0];
        const spanNode = pNode.children()![0];
        assert.strictEqual(spanNode.parentNode, pNode);
        assert.strictEqual(pNode.parentNode, rootNode);
        const scrollIntoViewSpy = sinon.spy(Element.prototype, 'scrollIntoViewIfNeeded');

        // Trigger overlay highlight on spanNode.
        overlayModel.dispatchEventToListeners(SDK.OverlayModel.Events.HIGHLIGHT_NODE_REQUESTED, spanNode);
        await waitForTreeUpdates();

        assert.isNull(domTree.selectedDOMNode());

        // Ancestors should be auto-expanded to reveal the highlighted node.
        const currentRootTreeElements = internalTree.rootElement().children();
        assert.isNotEmpty(currentRootTreeElements);
        const rootTreeElement = currentRootTreeElements[0];
        assert.isTrue(rootTreeElement.expanded);

        const pTreeElements = rootTreeElement.children();
        assert.isNotEmpty(pTreeElements);
        const pTreeElement = pTreeElements[0];
        assert.isTrue(pTreeElement.expanded);

        const spanTreeElement = pTreeElement.children()[0];
        assert.exists(spanTreeElement);
        assert.isTrue(spanTreeElement.listItemElement.classList.contains('hovered'));
        // The highlighted node scrolls into view.
        sinon.assert.calledOnceWithExactly(scrollIntoViewSpy, true);
        sinon.assert.calledOn(scrollIntoViewSpy, spanTreeElement.listItemElement);

        const spanWidgetElement = spanTreeElement.listItemElement.querySelector('devtools-widget');
        const spanWidget =
            UI.Widget.Widget.get(spanWidgetElement!) as Elements.DOMTreeElementWidget.DOMTreeElementWidget;
        assert.isTrue(spanWidget.hovered);

        // Clear overlay highlight.
        overlayModel.dispatchEventToListeners(SDK.OverlayModel.Events.INSPECT_MODE_WILL_BE_TOGGLED, overlayModel);
        await waitForTreeUpdates();

        // The ancestors that were expanded for the highlight collapse again,
        // which removes the highlighted row from the tree.
        assert.isFalse(domTree.isNodeExpanded(rootNode));
        assert.isFalse(domTree.isNodeExpanded(pNode));
        assert.isFalse(rootTreeElement.expanded);
        assert.lengthOf(rootTreeElement.children(), 0);
      } finally {
        domTree.detach();
      }
    });

    it('keeps the new highlight when the ancestors of the previous highlight collapse', async () => {
      runThrottledProcessesImmediately();
      SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
      const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
      sinon.stub(domModel, 'requestDocument').resolves(null);
      const {domTree} = setupDOMTreeWidget(target);
      try {
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'DIV',
          children: [
            {nodeId: 2, nodeName: 'P', children: [{nodeId: 3, nodeName: 'SPAN'}]},
            {nodeId: 4, nodeName: 'UL', children: [{nodeId: 5, nodeName: 'LI'}]},
          ],
        });
        domTree.rootDOMNode = rootNode;
        domTree.setNodeExpanded(rootNode, true);
        domTree.performUpdate();
        await waitForTreeUpdates();
        const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
        assert.exists(tree);
        const internalTree = tree.getInternalTreeOutlineForTest();
        const overlayModel = target.model(SDK.OverlayModel.OverlayModel);
        assert.exists(overlayModel);
        const [pNode, ulNode] = rootNode.children()!;
        const spanNode = pNode.children()![0];
        const liNode = ulNode.children()![0];

        overlayModel.dispatchEventToListeners(SDK.OverlayModel.Events.HIGHLIGHT_NODE_REQUESTED, spanNode);
        await waitForTreeUpdates();
        const scrollIntoViewSpy = sinon.spy(Element.prototype, 'scrollIntoViewIfNeeded');
        overlayModel.dispatchEventToListeners(SDK.OverlayModel.Events.HIGHLIGHT_NODE_REQUESTED, liNode);
        await waitForTreeUpdates();

        const [pTreeElement, ulTreeElement] = internalTree.rootElement().children()[0].children();
        assert.isFalse(pTreeElement.expanded, 'P collapsed');
        assert.isTrue(ulTreeElement.expanded, 'UL expanded');
        const liTreeElement = ulTreeElement.children()[0];
        assert.isTrue(liTreeElement.listItemElement.classList.contains('hovered'), 'LI hovered');
        sinon.assert.calledOnceWithExactly(scrollIntoViewSpy, true);
        sinon.assert.calledOn(scrollIntoViewSpy, liTreeElement.listItemElement);
      } finally {
        domTree.detach();
      }
    });

    it('raises the children limit to reveal a paginated node highlighted in overlay', async () => {
      runThrottledProcessesImmediately();
      SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
      const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
      sinon.stub(domModel, 'requestDocument').resolves(null);
      const {domTree} = setupDOMTreeWidget(target);
      try {
        const childNodes = Array.from({length: 10}, (_, i) => ({nodeId: i + 2, nodeName: 'SPAN'}));
        const rootNode = createTestDOMTree(domModel, {nodeId: 1, nodeName: 'DIV', children: childNodes});
        domTree.setExpandedChildrenLimit(rootNode, 5);
        domTree.rootDOMNode = rootNode;
        domTree.setNodeExpanded(rootNode, true);
        domTree.performUpdate();
        await waitForTreeUpdates();

        const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
        assert.exists(tree);
        const internalTree = tree.getInternalTreeOutlineForTest();
        const scrollIntoViewSpy = sinon.spy(Element.prototype, 'scrollIntoViewIfNeeded');

        const overlayModel = target.model(SDK.OverlayModel.OverlayModel);
        assert.exists(overlayModel);
        const eighthChild = rootNode.children()![7];
        overlayModel.dispatchEventToListeners(SDK.OverlayModel.Events.HIGHLIGHT_NODE_REQUESTED, eighthChild);
        await waitForTreeUpdates();

        assert.strictEqual(domTree.expandedChildrenLimit(rootNode), 8);
        const childTreeElements = internalTree.rootElement().children()[0].children();
        // 8 children plus 1 expand-all item plus 1 closing tag tree element = 10
        assert.lengthOf(childTreeElements, 10);
        const highlightedTreeElement = childTreeElements[7];
        assert.isTrue(highlightedTreeElement.listItemElement.classList.contains('hovered'));
        sinon.assert.calledOnceWithExactly(scrollIntoViewSpy, true);
        sinon.assert.calledOn(scrollIntoViewSpy, highlightedTreeElement.listItemElement);
      } finally {
        domTree.detach();
      }
    });

    it('highlights the parent row when an inlined text node is highlighted in overlay', async () => {
      runThrottledProcessesImmediately();
      SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
      const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
      sinon.stub(domModel, 'requestDocument').resolves(null);
      const {domTree} = setupDOMTreeWidget(target);
      try {
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'DIV',
          children: [{nodeId: 2, nodeName: 'P', children: [{nodeId: 3, nodeName: '#text', nodeValue: 'Hello'}]}],
        });
        domTree.rootDOMNode = rootNode;
        domTree.performUpdate();
        await waitForTreeUpdates();

        const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
        assert.exists(tree);
        const internalTree = tree.getInternalTreeOutlineForTest();
        const scrollIntoViewSpy = sinon.spy(Element.prototype, 'scrollIntoViewIfNeeded');

        const overlayModel = target.model(SDK.OverlayModel.OverlayModel);
        assert.exists(overlayModel);
        const pNode = rootNode.children()![0];
        const textNode = pNode.children()![0];
        overlayModel.dispatchEventToListeners(SDK.OverlayModel.Events.HIGHLIGHT_NODE_REQUESTED, textNode);
        await waitForTreeUpdates();

        const pTreeElement = internalTree.rootElement().children()[0].children()[0];
        assert.isTrue(pTreeElement.listItemElement.classList.contains('hovered'));
        sinon.assert.calledOnceWithExactly(scrollIntoViewSpy, true);
        sinon.assert.calledOn(scrollIntoViewSpy, pTreeElement.listItemElement);
      } finally {
        domTree.detach();
      }
    });

    it('handles keyboard shortcuts (h to toggle hide, Delete to remove, Ctrl+ArrowUp/Down to reorder)',
       async () => {
         SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
         const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
         sinon.stub(domModel, 'requestDocument').resolves(null);
         const {domTree} = setupDOMTreeWidget(target);
         try {
           const rootNode = createTestDOMTree(domModel, {
             nodeId: 1,
             nodeName: 'DIV',
             children: [
               {nodeId: 2, nodeName: 'P'},
               {nodeId: 3, nodeName: 'SPAN'},
             ],
           });
           domTree.rootDOMNode = rootNode;
           domTree.expandRoot = true;
           domTree.performUpdate();

           await UI.Widget.Widget.allUpdatesComplete;

           const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
           assert.exists(tree);

           const pNode = rootNode.children()![0];
           const spanNode = rootNode.children()![1];

           // 1. Select pNode and press 'h' to toggle hide.
           domTree.selectDOMNode(pNode);
           await UI.Widget.Widget.allUpdatesComplete;

           const toggleHideSpy = sinon.spy(pNode, 'toggleHideElement');
           tree.dispatchEvent(new KeyboardEvent('keydown', {key: 'h', bubbles: true}));
           sinon.assert.calledOnce(toggleHideSpy);

           // 2. Press Ctrl+ArrowDown (Cmd+ArrowDown on Mac) to move pNode down.
           const moveToSpy = sinon.spy(pNode, 'moveTo');
           const isMac = Host.Platform.isMac();
           tree.dispatchEvent(new KeyboardEvent('keydown', {
             key: 'ArrowDown',
             ctrlKey: !isMac,
             metaKey: isMac,
             bubbles: true,
           }));
           sinon.assert.calledOnce(moveToSpy);

           // 3. Select spanNode and press 'Delete' to remove.
           domTree.selectDOMNode(spanNode);
           await UI.Widget.Widget.allUpdatesComplete;

           const removeSpy = sinon.spy(spanNode, 'removeNode');
           tree.dispatchEvent(new KeyboardEvent('keydown', {key: 'Delete', bubbles: true}));
           sinon.assert.calledOnce(removeSpy);

           // 4. Press 'Backspace' on pNode to remove.
           domTree.selectDOMNode(pNode);
           await UI.Widget.Widget.allUpdatesComplete;

           const removePSpy = sinon.spy(pNode, 'removeNode');
           tree.dispatchEvent(new KeyboardEvent('keydown', {key: 'Backspace', bubbles: true}));
           sinon.assert.calledOnce(removePSpy);

           // 5. Verify selectNodeAfterEdit selects node and restores expansion.
           domTree.selectNodeAfterEdit(/* wasExpanded= */ true, /* error= */ null, pNode);
           assert.strictEqual(domTree.selectedDOMNode(), pNode);
           assert.isTrue(domTree.isNodeExpanded(pNode));
         } finally {
           domTree.detach();
         }
       });

    it('removes the node when Delete is pressed with its closing tag selected', async () => {
      SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
      const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
      sinon.stub(domModel, 'requestDocument').resolves(null);
      const {domTree} = setupDOMTreeWidget(target);
      try {
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'DIV',
          children: [
            {nodeId: 2, nodeName: 'SECTION', children: [{nodeId: 3, nodeName: 'SPAN'}]},
          ],
        });
        domTree.rootDOMNode = rootNode;
        domTree.expandRoot = true;
        const sectionNode = rootNode.children()![0];
        domTree.setNodeExpanded(sectionNode, true);
        domTree.performUpdate();
        await UI.Widget.Widget.allUpdatesComplete;

        const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
        assert.exists(tree);

        domTree.selectDOMNode(sectionNode, /* focus= */ false, /* isClosingTag= */ true);
        await UI.Widget.Widget.allUpdatesComplete;
        assert.isTrue(domTree.selectedClosingTag());

        const removeSpy = sinon.spy(sectionNode, 'removeNode');
        tree.dispatchEvent(new KeyboardEvent('keydown', {key: 'Delete', bubbles: true}));
        sinon.assert.calledOnce(removeSpy);
      } finally {
        domTree.detach();
      }
    });

    it('supports copying paths (CSS path, JS path, XPath, full XPath, outerHTML) and styles in DOMTreeWidget',
       async () => {
         SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
         const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
         sinon.stub(domModel, 'requestDocument').resolves(null);
         const {domTree} = setupDOMTreeWidget(target);
         try {
           const rootNode = createTestDOMTree(domModel, {
             nodeId: 1,
             nodeName: 'DIV',
             children: [
               {
                 nodeId: 2,
                 nodeName: 'P',
                 attributes: ['id', 'test-p'],
                 children: [
                   {nodeId: 3, nodeType: Node.TEXT_NODE, nodeName: '#text', nodeValue: ' Bar'},
                 ],
               },
             ],
           });
           domTree.rootDOMNode = rootNode;
           domTree.expandRoot = true;
           domTree.performUpdate();

           await UI.Widget.Widget.allUpdatesComplete;

           const pNode = rootNode.children()![0];
           const textNode = pNode.children()![0];
           const copyTextStub = sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'copyText');

           // 1. Copy CSS path
           domTree.copyCSSPath(pNode);
           sinon.assert.calledWith(copyTextStub, sinon.match('#test-p'));

           // 2. Copy JS path
           copyTextStub.resetHistory();
           domTree.copyJSPath(pNode);
           sinon.assert.calledWith(copyTextStub, sinon.match('document.querySelector'));

           // 3. Copy XPath
           copyTextStub.resetHistory();
           await domTree.copyXPath(pNode);
           sinon.assert.calledWith(copyTextStub, '//*[@id="test-p"]');

           // 4. Copy full XPath
           copyTextStub.resetHistory();
           await domTree.copyFullXPath(pNode);
           sinon.assert.calledWith(copyTextStub, sinon.match('/p'));

           // 4b. Copy XPath and full XPath for a text node with leading whitespace sibling in live DOM
           sinon.stub(textNode, 'callFunction').resolves({value: 2});
           copyTextStub.resetHistory();
           await domTree.copyXPath(textNode);
           sinon.assert.calledWith(copyTextStub, '//*[@id="test-p"]/text()[2]');

           copyTextStub.resetHistory();
           await domTree.copyFullXPath(textNode);
           sinon.assert.calledWith(copyTextStub, '/div/p/text()[2]');

           // 5. Copy outer HTML
           copyTextStub.resetHistory();
           sinon.stub(pNode, 'getOuterHTML').resolves('<p id="test-p"></p>');
           await domTree.copyOuterHTML(pNode);
           sinon.assert.calledWith(copyTextStub, '<p id="test-p"></p>');

           // 6. Copy styles
           const cssModel = domModel.cssModel();
           sinon.stub(cssModel, 'cachedMatchedCascadeForNode').resolves(null);
           await domTree.copyStyles(pNode);
         } finally {
           domTree.detach();
         }
       });

    it('does not start dragging a DOM node while inline editing is active', async () => {
      const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
      sinon.stub(domModel, 'requestDocument').resolves(null);
      const {domTree} = setupDOMTreeWidget(target);
      let pWidget: Elements.DOMTreeElementWidget.DOMTreeElementWidget|null = null;

      try {
        window.getSelection()?.removeAllRanges();
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'DIV',
          children: [
            {nodeId: 2, nodeName: 'P', attributes: ['class', 'intro']},
            {nodeId: 3, nodeName: 'SPAN'},
          ],
        });
        const pNode = rootNode.children()![0];

        domTree.rootDOMNode = rootNode;
        domTree.selectEnabled = true;
        domTree.setNodeExpanded(rootNode, true);
        domTree.selectDOMNode(pNode);
        domTree.performUpdate();

        await waitForTreeUpdates();

        const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
        assert.exists(tree);
        const treeElement = tree.getInternalTreeOutlineForTest().rootElement().children()[0].children()[0];
        assert.exists(treeElement);
        assert.isTrue(treeElement.selected);
        pWidget = findElementsTreeWidget(domTree, pNode);
        assert.exists(pWidget);

        domTree.startEditing(pNode, 'class');
        await waitForTreeUpdates();
        assert.isTrue(pWidget.isEditing);

        const editingElement = treeElement.listItemElement.querySelector('.being-edited');
        assert.exists(editingElement);

        const selection = editingElement.getComponentSelection();
        assert.exists(selection);
        selection.collapseToStart();

        editingElement.dispatchEvent(new MouseEvent('mousedown', {bubbles: true, composed: true, cancelable: true}));
        assert.isTrue(pWidget.isEditing, 'mousedown inside the editor must not close the editor');
        const dataTransfer = new DataTransfer();
        const dragStartEvent =
            new DragEvent('dragstart', {bubbles: true, composed: true, cancelable: true, dataTransfer});
        treeElement.listItemElement.dispatchEvent(dragStartEvent);
        assert.isTrue(dragStartEvent.defaultPrevented);
        assert.isNull(domTree.nodeBeingDragged());

        // Dragging an active non-collapsed text selection inside the editor should not call preventDefault().
        const range = document.createRange();
        range.selectNodeContents(editingElement);
        selection.removeAllRanges();
        selection.addRange(range);

        const selectionDragEvent =
            new DragEvent('dragstart', {bubbles: true, composed: true, cancelable: true, dataTransfer});
        editingElement.dispatchEvent(selectionDragEvent);
        assert.isFalse(selectionDragEvent.defaultPrevented);
        assert.isNull(domTree.nodeBeingDragged());
      } finally {
        window.getSelection()?.removeAllRanges();
        pWidget?.editing?.cancel();
        domTree.detach();
      }
    });

    describe('mouse interaction with an active inline attribute editor', () => {
      async function setupEditingTree() {
        const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
        sinon.stub(domModel, 'requestDocument').resolves(null);
        const {domTree} = setupDOMTreeWidget(target);
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'DIV',
          children: [
            {nodeId: 2, nodeName: 'P', attributes: ['class', 'foo bar baz']},
            {nodeId: 3, nodeName: 'SPAN'},
          ],
        });
        const children = rootNode.children();
        assert.exists(children);
        const pNode = children[0];

        domTree.rootDOMNode = rootNode;
        domTree.selectEnabled = true;
        domTree.setNodeExpanded(rootNode, true);
        domTree.selectDOMNode(pNode);
        domTree.performUpdate();
        await waitForTreeUpdates();

        const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
        assert.exists(tree);
        const rootTreeElement = tree.getInternalTreeOutlineForTest().rootElement().children()[0];
        const [pTreeElement, spanTreeElement] = rootTreeElement.children();
        assert.isTrue(pTreeElement.selected);
        const pWidget = findElementsTreeWidget(domTree, pNode);
        assert.exists(pWidget);

        domTree.startEditing(pNode, 'class');
        await waitForTreeUpdates();
        assert.isTrue(pWidget.isEditing);

        const editingElement = pTreeElement.listItemElement.querySelector<HTMLElement>('.being-edited');
        assert.exists(editingElement);
        assert.strictEqual((editingElement.getRootNode() as ShadowRoot).activeElement, editingElement,
                           'precondition: the editor must own the focus');
        return {domTree, pWidget, pTreeElement, spanTreeElement, editingElement};
      }

      it('keeps the editor open and focused on mousedown inside the editor', async () => {
        const {domTree, pWidget, pTreeElement, editingElement} = await setupEditingTree();
        try {
          const event = new MouseEvent('mousedown', {bubbles: true, composed: true, cancelable: true});
          editingElement.dispatchEvent(event);

          assert.isTrue(pWidget.isEditing);
          assert.isTrue(pTreeElement.selected);
          assert.isFalse(event.defaultPrevented, 'the browser must place the caret');
          assert.strictEqual((editingElement.getRootNode() as ShadowRoot).activeElement, editingElement);
          assert.isTrue(UI.UIUtils.isEditing());
        } finally {
          pWidget.editing?.cancel();
          domTree.detach();
        }
      });

      it('allows the native word selection on double click inside the editor', async () => {
        const {domTree, pWidget, editingElement} = await setupEditingTree();
        try {
          const event = new MouseEvent('mousedown', {bubbles: true, composed: true, cancelable: true, detail: 2});
          editingElement.dispatchEvent(event);

          assert.isTrue(pWidget.isEditing);
          assert.isFalse(event.defaultPrevented);
          assert.strictEqual((editingElement.getRootNode() as ShadowRoot).activeElement, editingElement);
        } finally {
          pWidget.editing?.cancel();
          domTree.detach();
        }
      });

      it('commits the editor on mousedown on another row', async () => {
        const {domTree, pWidget, pTreeElement, spanTreeElement} = await setupEditingTree();
        try {
          spanTreeElement.listItemElement.dispatchEvent(
              new MouseEvent('mousedown', {bubbles: true, composed: true, cancelable: true}));

          assert.isFalse(pWidget.isEditing);
          assert.isFalse(pTreeElement.selected);
          assert.isTrue(spanTreeElement.selected);
          assert.isTrue(spanTreeElement.listItemElement.hasFocus());
        } finally {
          pWidget.editing?.cancel();
          domTree.detach();
        }
      });
    });

    it('prevents the native word selection on double click outside of an inline editor', async () => {
      const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
      sinon.stub(domModel, 'requestDocument').resolves(null);
      const {domTree} = setupDOMTreeWidget(target);
      try {
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'DIV',
          attributes: ['class', 'foo bar'],
        });
        domTree.rootDOMNode = rootNode;
        domTree.selectEnabled = true;
        domTree.performUpdate();
        await waitForTreeUpdates();

        const widget = findElementsTreeWidget(domTree, rootNode);
        assert.exists(widget);
        const attrElement = widget.contentElement.querySelector('.webkit-html-attribute');
        assert.exists(attrElement);

        const singleClick = new MouseEvent('mousedown', {bubbles: true, composed: true, cancelable: true, detail: 1});
        attrElement.dispatchEvent(singleClick);
        assert.isFalse(singleClick.defaultPrevented);

        const doubleClick = new MouseEvent('mousedown', {bubbles: true, composed: true, cancelable: true, detail: 2});
        attrElement.dispatchEvent(doubleClick);
        assert.isTrue(doubleClick.defaultPrevented);
      } finally {
        domTree.detach();
      }
    });

    it('handles clipboard operations (cut, copy, paste, .in-clipboard styling, and events)',
       async () => {
         SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
         const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
         sinon.stub(domModel, 'requestDocument').resolves(null);
         const {domTree} = setupDOMTreeWidget(target);
         try {
           const rootNode = createTestDOMTree(domModel, {
             nodeId: 1,
             nodeName: 'DIV',
             children: [
               {nodeId: 2, nodeName: 'P'},
               {nodeId: 3, nodeName: 'SPAN'},
             ],
           });
           domTree.rootDOMNode = rootNode;
           domTree.setNodeExpanded(rootNode, true);
           domTree.expandRoot = true;
           domTree.performUpdate();

           await UI.Widget.Widget.allUpdatesComplete;

           const pNode = rootNode.children()![0];
           const spanNode = rootNode.children()![1];

           sinon.stub(pNode, 'getOuterHTML').resolves('<p></p>');
           sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'copyText');

           // 1. Cut pNode: verify clipboard state and in-clipboard class
           domTree.performCopyOrCut(/* isCut= */ true, pNode);
           assert.isTrue(domTree.isNodeInClipboard(pNode));
           assert.isFalse(domTree.isNodeInClipboard(spanNode));

           await UI.Widget.Widget.allUpdatesComplete;
           const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
           assert.exists(tree);

           const internalTree = tree.getInternalTreeOutlineForTest();
           const rootTreeElements = internalTree.rootElement().children();
           const pTreeElement = rootTreeElements[0].children()[0];
           assert.isTrue(pTreeElement.listItemElement.classList.contains('in-clipboard'));

           // 2. Paste cut pNode into spanNode
           assert.isTrue(domTree.canPaste(spanNode));
           const moveToSpy = sinon.spy(pNode, 'moveTo');
           domTree.pasteNode(spanNode);
           sinon.assert.calledOnce(moveToSpy);
           assert.isNull(domTree.clipboardData());

           // 3. Copy pNode (not cut)
           domTree.performCopyOrCut(/* isCut= */ false, pNode);
           assert.isFalse(domTree.isNodeInClipboard(pNode));
           assert.isTrue(domTree.canPaste(spanNode));
           const copyToSpy = sinon.spy(pNode, 'copyTo');
           domTree.pasteNode(spanNode);
           sinon.assert.calledOnce(copyToSpy);

           // 4. Reset clipboard on removed node
           domTree.setClipboardData({node: pNode, isCut: true});
           assert.isTrue(domTree.isNodeInClipboard(pNode));
           domTree.resetClipboardIfNeeded(pNode);
           assert.isFalse(domTree.isNodeInClipboard(pNode));

           // 5. Test clipboard events dispatched on <devtools-tree>
           domTree.selectDOMNode(pNode);
           await UI.Widget.Widget.allUpdatesComplete;

           const cutEvent = new CustomEvent('clipboard-cut', {bubbles: true});
           Object.defineProperty(cutEvent, 'target', {value: tree});
           tree.dispatchEvent(cutEvent);
           assert.isTrue(domTree.isNodeInClipboard(pNode));

           const pasteEvent = new CustomEvent('clipboard-paste', {bubbles: true});
           Object.defineProperty(pasteEvent, 'target', {value: tree});
           domTree.selectDOMNode(spanNode);
           tree.dispatchEvent(pasteEvent);
           sinon.assert.calledTwice(moveToSpy);
         } finally {
           domTree.detach();
         }
       });

    it('handles setHoveredNode to highlight node in overlay and clear highlight on null', async () => {
      SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
      const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
      sinon.stub(domModel, 'requestDocument').resolves(null);
      const {domTree} = setupDOMTreeWidget(target);
      try {
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'DIV',
          children: [
            {nodeId: 2, nodeName: 'P'},
          ],
        });
        domTree.rootDOMNode = rootNode;
        domTree.expandRoot = true;
        domTree.performUpdate();

        await UI.Widget.Widget.allUpdatesComplete;

        const pNode = rootNode.children()![0];
        const highlightSpy = sinon.spy(domModel.overlayModel(), 'highlightInOverlay');
        const hideSpy = sinon.spy(SDK.OverlayModel.OverlayModel, 'hideDOMNodeHighlight');

        // Hover over pNode.
        domTree.setHoveredNode(pNode, /* showInfo= */ true);
        sinon.assert.calledWith(highlightSpy, sinon.match({node: pNode, selectorList: undefined}), 'all', true);
        assert.strictEqual(domTree.hoveredDOMNode(), pNode);

        // Hovering again with the same node should be a no-op.
        highlightSpy.resetHistory();
        domTree.setHoveredNode(pNode, /* showInfo= */ true);
        sinon.assert.notCalled(highlightSpy);

        // Hover over null to hide highlight.
        domTree.setHoveredNode(null);
        sinon.assert.calledOnce(hideSpy);
        assert.isNull(domTree.hoveredDOMNode());
      } finally {
        domTree.detach();
      }
    });

    it('dispatches mousemove and mouseleave to trigger overlay highlight and .hovered styling',
       async () => {
         SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
         const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
         sinon.stub(domModel, 'requestDocument').resolves(null);
         const {domTree} = setupDOMTreeWidget(target);
         try {
           const rootNode = createTestDOMTree(domModel, {
             nodeId: 1,
             nodeName: 'DIV',
             children: [
               {nodeId: 2, nodeName: 'P'},
             ],
           });
           domTree.omitRootDOMNode = true;
           domTree.rootDOMNode = rootNode;
           domTree.performUpdate();

           await UI.Widget.Widget.allUpdatesComplete;

           const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
           assert.exists(tree);
           const internalTree = tree.getInternalTreeOutlineForTest();
           const rootElement = internalTree.rootElement().children()[0];
           const pItem = rootElement.listItemElement;

           const pNode = rootNode.children()![0];
           const highlightSpy = sinon.spy(domModel.overlayModel(), 'highlightInOverlay');
           const hideSpy = sinon.spy(SDK.OverlayModel.OverlayModel, 'hideDOMNodeHighlight');

           // 1. Dispatch mousemove over P item.
           pItem.dispatchEvent(new MouseEvent('mousemove', {bubbles: true}));
           sinon.assert.calledWith(highlightSpy, sinon.match({node: pNode}), 'all', true);
           assert.strictEqual(domTree.hoveredDOMNode(), pNode);

           await UI.Widget.Widget.allUpdatesComplete;
           assert.isTrue(pItem.classList.contains('hovered'));

           // 2. Dispatch mouseleave on devtools-tree.
           tree.dispatchEvent(new MouseEvent('mouseleave', {bubbles: true}));
           sinon.assert.calledOnce(hideSpy);
           assert.isNull(domTree.hoveredDOMNode());

           await UI.Widget.Widget.allUpdatesComplete;
           assert.isFalse(pItem.classList.contains('hovered'));
         } finally {
           domTree.detach();
         }
       });

    it('highlights the newly selected node in the overlay on keyboard navigation', async () => {
      SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
      const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
      sinon.stub(domModel, 'requestDocument').resolves(null);
      const {domTree} = setupDOMTreeWidget(target);
      try {
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'DIV',
          children: [
            {nodeId: 2, nodeName: 'P'},
            {nodeId: 3, nodeName: 'SPAN'},
          ],
        });
        domTree.omitRootDOMNode = true;
        domTree.rootDOMNode = rootNode;
        domTree.selectEnabled = true;
        domTree.performUpdate();

        await waitForTreeUpdates();

        const pNode = rootNode.children()![0];
        const spanNode = rootNode.children()![1];

        // Select pNode programmatically (e.g. via "Inspect element"). This
        // must not highlight the node in the overlay by itself.
        const highlightSpy = sinon.spy(domModel.overlayModel(), 'highlightInOverlay');
        domTree.selectDOMNode(pNode);
        await waitForTreeUpdates();
        sinon.assert.notCalled(highlightSpy);

        const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
        assert.exists(tree);
        const internalTree = tree.getInternalTreeOutlineForTest();
        const selectedWidget =
            UI.Widget.Widget.get(internalTree.selectedTreeElement!.listItemElement.querySelector('devtools-widget')!) as
            Elements.DOMTreeElementWidget.DOMTreeElementWidget;
        assert.strictEqual(selectedWidget.node, pNode);

        // Press ArrowDown to move the selection to spanNode via the keyboard.
        internalTree.contentElement.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowDown', bubbles: true}));
        await waitForTreeUpdates();

        assert.strictEqual(domTree.selectedDOMNode(), spanNode);
        sinon.assert.calledOnce(highlightSpy);
        sinon.assert.calledWith(highlightSpy, sinon.match({node: spanNode}));

        // Press ArrowUp to move the selection back to pNode.
        highlightSpy.resetHistory();
        internalTree.contentElement.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowUp', bubbles: true}));
        await waitForTreeUpdates();

        assert.strictEqual(domTree.selectedDOMNode(), pNode);
        sinon.assert.calledOnce(highlightSpy);
        sinon.assert.calledWith(highlightSpy, sinon.match({node: pNode}));
      } finally {
        domTree.detach();
      }
    });

    it('highlights search match and clears match highlights', async () => {
      SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
      const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
      sinon.stub(domModel, 'requestDocument').resolves(null);
      const {domTree} = setupDOMTreeWidget(target);
      try {
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'DIV',
          children: [
            {nodeId: 2, nodeName: 'P', attributes: ['id', 'test-paragraph']},
          ],
        });
        domTree.omitRootDOMNode = true;
        domTree.rootDOMNode = rootNode;
        domTree.performUpdate();

        await UI.Widget.Widget.allUpdatesComplete;

        const pNode = rootNode.children()![0];

        // 1. Highlight search match
        domTree.highlightMatch(pNode, 'test-paragraph');
        assert.strictEqual(domTree.searchMatchNode(), pNode);
        assert.strictEqual(domTree.searchMatchQuery(), 'test-paragraph');
        assert.strictEqual(domTree.selectedDOMNode(), pNode);

        await UI.Widget.Widget.allUpdatesComplete;

        const highlights = CSS.highlights.get(Highlighting.HighlightManager.HIGHLIGHT_REGISTRY);
        assert.exists(highlights);
        assert.isAbove(highlights.size, 0);
        assert.isTrue(Array.from(highlights).some(range => range.toString() === 'test-paragraph'));

        // 2. Hide match highlights
        domTree.hideMatchHighlights(pNode);
        assert.isNull(domTree.searchMatchNode());
        assert.isNull(domTree.searchMatchQuery());

        await UI.Widget.Widget.allUpdatesComplete;

        assert.strictEqual(highlights.size, 0);
      } finally {
        domTree.detach();
      }
    });

    it('expands ancestors and selects node when highlightMatch is called on a nested node',
       async () => {
         SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
         const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
         sinon.stub(domModel, 'requestDocument').resolves(null);
         const {domTree} = setupDOMTreeWidget(target);
         try {
           const rootNode = createTestDOMTree(domModel, {
             nodeId: 1,
             nodeName: 'DIV',
             children: [
               {
                 nodeId: 2,
                 nodeName: 'SECTION',
                 children: [
                   {nodeId: 3, nodeName: 'SPAN', attributes: ['class', 'highlight-me']},
                 ],
               },
             ],
           });
           domTree.rootDOMNode = rootNode;
           domTree.performUpdate();

           await UI.Widget.Widget.allUpdatesComplete;

           const sectionNode = rootNode.children()![0];
           const spanNode = sectionNode.children()![0];

           assert.isFalse(domTree.isNodeExpanded(sectionNode));

           domTree.highlightMatch(spanNode, 'highlight-me');

           assert.isTrue(domTree.isNodeExpanded(sectionNode));
           assert.strictEqual(domTree.selectedDOMNode(), spanNode);

           await UI.Widget.Widget.allUpdatesComplete;

           const highlights = CSS.highlights.get(Highlighting.HighlightManager.HIGHLIGHT_REGISTRY);
           assert.exists(highlights);
           assert.isAbove(highlights.size, 0);
           assert.isTrue(Array.from(highlights).some(range => range.toString() === 'highlight-me'));
         } finally {
           domTree.detach();
         }
       });

    it('highlights search match when node is already selected', async () => {
      SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
      const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
      sinon.stub(domModel, 'requestDocument').resolves(null);
      const {domTree} = setupDOMTreeWidget(target);
      try {
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'DIV',
          children: [
            {nodeId: 2, nodeName: 'P', attributes: ['id', 'already-selected']},
          ],
        });
        domTree.omitRootDOMNode = true;
        domTree.rootDOMNode = rootNode;
        domTree.performUpdate();

        await UI.Widget.Widget.allUpdatesComplete;

        const pNode = rootNode.children()![0];
        domTree.selectDOMNode(pNode);
        assert.strictEqual(domTree.selectedDOMNode(), pNode);

        // Highlight search match on the already selected node
        domTree.highlightMatch(pNode, 'already-selected');
        assert.strictEqual(domTree.searchMatchNode(), pNode);
        assert.strictEqual(domTree.searchMatchQuery(), 'already-selected');

        await UI.Widget.Widget.allUpdatesComplete;

        const highlights = CSS.highlights.get(Highlighting.HighlightManager.HIGHLIGHT_REGISTRY);
        assert.exists(highlights);
        assert.isAbove(highlights.size, 0);
        assert.isTrue(Array.from(highlights).some(range => range.toString() === 'already-selected'));
      } finally {
        domTree.detach();
      }
    });

    it('clears previous search match highlights when navigating to a new match',
       async () => {
         SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
         const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
         sinon.stub(domModel, 'requestDocument').resolves(null);
         const {domTree} = setupDOMTreeWidget(target);
         try {
           const rootNode = createTestDOMTree(domModel, {
             nodeId: 1,
             nodeName: 'DIV',
             children: [
               {nodeId: 2, nodeName: 'P', attributes: ['id', 'match-one']},
               {nodeId: 3, nodeName: 'P', attributes: ['id', 'match-two']},
             ],
           });
           domTree.omitRootDOMNode = true;
           domTree.rootDOMNode = rootNode;
           domTree.performUpdate();

           await UI.Widget.Widget.allUpdatesComplete;

           const p1 = rootNode.children()![0];
           const p2 = rootNode.children()![1];

           // 1. Highlight first match
           domTree.highlightMatch(p1, 'match');
           await UI.Widget.Widget.allUpdatesComplete;

           let highlights = CSS.highlights.get(Highlighting.HighlightManager.HIGHLIGHT_REGISTRY);
           assert.exists(highlights);
           assert.strictEqual(highlights.size, 1);

           const widget1 = findElementsTreeWidget(domTree, p1);
           assert.exists(widget1);
           assert.strictEqual(widget1.searchQuery, 'match');

           // 2. Navigate to second match (which deselects widget1 and triggers its performUpdate)
           domTree.highlightMatch(p2, 'match');
           await UI.Widget.Widget.allUpdatesComplete;

           assert.isNull(widget1.searchQuery);
           highlights = CSS.highlights.get(Highlighting.HighlightManager.HIGHLIGHT_REGISTRY);
           assert.exists(highlights);
           assert.strictEqual(highlights.size, 1);

           const widget2 = findElementsTreeWidget(domTree, p2);
           assert.exists(widget2);
           assert.strictEqual(widget2.searchQuery, 'match');
           const activeRange = Array.from(highlights)[0];
           assert.isTrue(widget2.contentElement.contains(activeRange.startContainer));
         } finally {
           domTree.detach();
         }
       });

    it('updates rendered attributes on AttrModified and AttrRemoved without duplicates',
       async () => {
         const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
         sinon.stub(domModel, 'requestDocument').resolves(null);
         const {domTree} = setupDOMTreeWidget(target);
         try {
           const rootNode = createTestDOMTree(domModel, {
             nodeId: 1,
             nodeName: 'DIV',
             attributes: ['id', 'test-div'],
             children: [
               {nodeId: 2, nodeName: 'P', attributes: ['class', 'intro']},
             ],
           });
           const pNode = rootNode.children()![0];
           domTree.rootDOMNode = rootNode;
           domTree.setNodeExpanded(rootNode, true);
           domTree.performUpdate();

           await waitForTreeUpdates();

           const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
           assert.exists(tree);
           const internalTree = tree.getInternalTreeOutlineForTest();
           const rootTreeElements = internalTree.rootElement().children();
           assert.lengthOf(rootTreeElements, 1);

           const getText = (el: Element): string => el.textContent?.replace(/\u200B/g, '') ?? '';

           const rootWidgetElement = rootTreeElements[0].listItemElement.querySelector('devtools-widget');
           const rootWidget =
               UI.Widget.Widget.get(rootWidgetElement!) as Elements.DOMTreeElementWidget.DOMTreeElementWidget;
           assert.exists(rootWidget);
           const rootAttrs = rootWidget.contentElement.querySelectorAll('.webkit-html-attribute');
           assert.lengthOf(rootAttrs, 1);
           assert.strictEqual(getText(rootAttrs[0]), 'id="test-div"');

           const pTreeElement = rootTreeElements[0].children()[0];
           const pWidgetElement = pTreeElement.listItemElement.querySelector('devtools-widget');
           const pWidget = UI.Widget.Widget.get(pWidgetElement!) as Elements.DOMTreeElementWidget.DOMTreeElementWidget;
           assert.exists(pWidget);
           let pAttrs = pWidget.contentElement.querySelectorAll('.webkit-html-attribute');
           assert.lengthOf(pAttrs, 1);
           assert.strictEqual(getText(pAttrs[0]), 'class="intro"');

           // 1. Add a new attribute via domModel.attributeModified
           domModel.attributeModified(pNode.id, 'data-test', '123');
           domTree.updateModifiedNodes();
           await waitForTreeUpdates();

           // Verify attributes on pWidget are updated without duplicates
           pAttrs = pWidget.contentElement.querySelectorAll('.webkit-html-attribute');
           assert.lengthOf(pAttrs, 2);
           assert.strictEqual(getText(pAttrs[0]), 'class="intro"');
           assert.strictEqual(getText(pAttrs[1]), 'data-test="123"');

           // 2. Remove attribute via domModel.attributeRemoved
           domModel.attributeRemoved(pNode.id, 'class');
           domTree.updateModifiedNodes();
           await waitForTreeUpdates();

           // Verify only remaining attribute is rendered
           pAttrs = pWidget.contentElement.querySelectorAll('.webkit-html-attribute');
           assert.lengthOf(pAttrs, 1);
           assert.strictEqual(getText(pAttrs[0]), 'data-test="123"');
         } finally {
           domTree.detach();
         }
       });

    it('applies DOM update highlight animation on attribute modified and fires onElementsTreeUpdated',
       async () => {
         const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
         sinon.stub(domModel, 'requestDocument').resolves(null);
         const {domTree} = setupDOMTreeWidget(target);
         try {
           const rootNode = createTestDOMTree(domModel, {
             nodeId: 1,
             nodeName: 'DIV',
             children: [
               {nodeId: 2, nodeName: 'P', attributes: ['class', 'intro']},
             ],
           });
           const pNode = rootNode.children()![0];
           domTree.rootDOMNode = rootNode;
           domTree.setNodeExpanded(rootNode, true);
           domTree.performUpdate();

           await waitForTreeUpdates();

           const updatedNodesPromise = new Promise<SDK.DOMModel.DOMNode[]>(resolve => {
             domTree.onElementsTreeUpdated = (event: Common.EventTarget.EventTargetEvent<SDK.DOMModel.DOMNode[]>) => {
               resolve(event.data);
             };
           });

           // Modify attribute
           domModel.attributeModified(pNode.id, 'class', 'updated');
           assert.isTrue(domTree.updateRecordsForTest().has(pNode));
           domTree.updateModifiedNodes();
           assert.strictEqual(domTree.updateRecordsForTest().size, 0);

           const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
           assert.exists(tree);
           const internalTree = tree.getInternalTreeOutlineForTest();
           const pTreeElement = internalTree.rootElement().children()[0].children()[0];
           const pWidgetElement = pTreeElement.listItemElement.querySelector('devtools-widget');
           const pWidget = UI.Widget.Widget.get(pWidgetElement!) as Elements.DOMTreeElementWidget.DOMTreeElementWidget;
           assert.exists(pWidget);

           await pWidget.updateComplete;
           const highlighted = pWidget.contentElement.querySelectorAll('.dom-update-highlight');
           assert.isAtLeast(highlighted.length, 1);

           const updatedNodes = await updatedNodesPromise;
           assert.deepEqual(updatedNodes, [pNode]);
         } finally {
           domTree.detach();
         }
       });

    it('applies DOM update highlight animation on character data modified', async () => {
      const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
      sinon.stub(domModel, 'requestDocument').resolves(null);
      const {domTree} = setupDOMTreeWidget(target);
      try {
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'DIV',
          children: [
            {nodeId: 2, nodeName: '#text', nodeValue: 'Hello'},
          ],
        });
        const textNode = rootNode.children()![0];
        domTree.rootDOMNode = rootNode;
        domTree.setNodeExpanded(rootNode, true);
        domTree.performUpdate();

        await waitForTreeUpdates();

        // Modify character data
        domModel.characterDataModified(textNode.id, 'World');
        assert.isTrue(domTree.updateRecordsForTest().has(textNode));
        domTree.updateModifiedNodes();
        assert.strictEqual(domTree.updateRecordsForTest().size, 0);

        const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
        assert.exists(tree);
        const internalTree = tree.getInternalTreeOutlineForTest();
        const rootTreeElement = internalTree.rootElement().children()[0];
        const rootWidgetElement = rootTreeElement.listItemElement.querySelector('devtools-widget');
        const rootWidget =
            UI.Widget.Widget.get(rootWidgetElement!) as Elements.DOMTreeElementWidget.DOMTreeElementWidget;
        assert.exists(rootWidget);

        await rootWidget.updateComplete;
        const highlighted = rootWidget.contentElement.querySelectorAll('.dom-update-highlight');
        assert.isAtLeast(highlighted.length, 1);
      } finally {
        domTree.detach();
      }
    });

    it('continues receiving DOMModel updates after detach and re-show', async () => {
      const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
      sinon.stub(domModel, 'requestDocument').resolves(null);
      const {domTree} = setupDOMTreeWidget(target);
      try {
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'DIV',
          children: [
            {nodeId: 2, nodeName: 'P', attributes: ['class', 'intro']},
          ],
        });
        const pNode = rootNode.children()![0];
        domTree.rootDOMNode = rootNode;
        domTree.setNodeExpanded(rootNode, true);
        domTree.performUpdate();
        await waitForTreeUpdates();

        // Simulate panel switch: detach, then show again
        domTree.detach();
        renderElementIntoDOM(domTree);
        await waitForTreeUpdates();

        // Modify attribute
        domModel.attributeModified(pNode.id, 'class', 'updated');
        assert.isTrue(domTree.updateRecordsForTest().has(pNode));
        domTree.updateModifiedNodes();
        await waitForTreeUpdates();

        const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
        assert.exists(tree);
        const internalTree = tree.getInternalTreeOutlineForTest();
        const pTreeElement = internalTree.rootElement().children()[0].children()[0];
        const pWidgetElement = pTreeElement.listItemElement.querySelector('devtools-widget');
        const pWidget = UI.Widget.Widget.get(pWidgetElement!) as Elements.DOMTreeElementWidget.DOMTreeElementWidget;
        assert.exists(pWidget);

        const getText = (el: Element): string => el.textContent?.replace(/\u200B/g, '') ?? '';
        const pAttrs = pWidget.contentElement.querySelectorAll('.webkit-html-attribute');
        assert.lengthOf(pAttrs, 1);
        assert.strictEqual(getText(pAttrs[0]), 'class="updated"');
      } finally {
        domTree.detach();
      }
    });

    it('starts editing attribute or new attribute on selectNodeAfterEdit with moveDirection',
       async () => {
         const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
         sinon.stub(domModel, 'requestDocument').resolves(null);
         const {domTree} = setupDOMTreeWidget(target);

         try {
           const rootNode = createTestDOMTree(domModel, {
             nodeId: 1,
             nodeName: 'DIV',
             attributes: ['id', 'test-div', 'class', 'main'],
             children: [
               {nodeId: 2, nodeName: 'SPAN', attributes: []},
             ],
           });
           const spanNode = rootNode.children()![0];
           domTree.rootDOMNode = rootNode;
           domTree.setNodeExpanded(rootNode, true);
           domTree.performUpdate();

           await waitForTreeUpdates();

           // 1. selectNodeAfterEdit on rootNode with forward moveDirection -> starts editing first attribute ('id')
           domTree.selectNodeAfterEdit(true, null, rootNode, 'forward');

           await waitForTreeUpdates();

           const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
           assert.exists(tree);
           const internalTree = tree.getInternalTreeOutlineForTest();
           const rootTreeElements = internalTree.rootElement().children();
           const rootWidgetElement = rootTreeElements[0].listItemElement.querySelector('devtools-widget');
           const rootWidget =
               UI.Widget.Widget.get(rootWidgetElement!) as Elements.DOMTreeElementWidget.DOMTreeElementWidget;
           assert.exists(rootWidget);
           assert.isTrue(rootWidget.isEditing);
           rootWidget.editing?.cancel();
           assert.isFalse(rootWidget.isEditing);

           // 2. selectNodeAfterEdit on spanNode (no attributes) with forward moveDirection -> starts adding new attribute
           domTree.selectNodeAfterEdit(false, null, spanNode, 'forward');

           await waitForTreeUpdates();

           const spanTreeElement = rootTreeElements[0].children()[0];
           const spanWidgetElement = spanTreeElement.listItemElement.querySelector('devtools-widget');
           const spanWidget =
               UI.Widget.Widget.get(spanWidgetElement!) as Elements.DOMTreeElementWidget.DOMTreeElementWidget;
           assert.exists(spanWidget);
           assert.isTrue(spanWidget.isEditing);
           spanWidget.editing?.cancel();
           assert.isFalse(spanWidget.isEditing);
         } finally {
           domTree.detach();
         }
       });

    it('starts editing inlined text node on selectNodeAfterEdit with backward moveDirection', async () => {
      const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
      sinon.stub(domModel, 'requestDocument').resolves(null);
      const {domTree} = setupDOMTreeWidget(target);

      try {
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'DIV',
          children: [
            {
              nodeId: 2,
              nodeName: 'H1',
              children: [{nodeId: 3, nodeType: Node.TEXT_NODE, nodeName: '#text', nodeValue: 'Hello'}],
            },
            {nodeId: 4, nodeName: 'SPAN'},
          ],
        });
        const h1Node = rootNode.children()![0];
        const spanNode = rootNode.children()![1];
        domTree.rootDOMNode = rootNode;
        domTree.setNodeExpanded(rootNode, true);
        domTree.performUpdate();
        await waitForTreeUpdates();

        // Backward moveDirection on element with inlined text starts editing the text node.
        domTree.selectNodeAfterEdit(false, null, h1Node, 'backward');
        await waitForTreeUpdates();

        const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
        assert.exists(tree);
        const rootChildren = tree.getInternalTreeOutlineForTest().rootElement().children()[0].children();
        const h1Widget = UI.Widget.Widget.get(rootChildren[0].listItemElement.querySelector('devtools-widget')!) as
            Elements.DOMTreeElementWidget.DOMTreeElementWidget;
        assert.isTrue(h1Widget.isEditing);
        assert.isTrue(h1Widget.contentElement.querySelector('.editing')?.classList.contains('webkit-html-text-node'));
        h1Widget.editing?.cancel();

        // Backward moveDirection on element without inlined text starts adding a new attribute.
        domTree.selectNodeAfterEdit(false, null, spanNode, 'backward');
        await waitForTreeUpdates();

        const spanWidget = UI.Widget.Widget.get(rootChildren[1].listItemElement.querySelector('devtools-widget')!) as
            Elements.DOMTreeElementWidget.DOMTreeElementWidget;
        assert.isTrue(spanWidget.isEditing);
        assert.isTrue(spanWidget.contentElement.querySelector('.editing')?.classList.contains('webkit-html-attribute'));
        spanWidget.editing?.cancel();
      } finally {
        domTree.detach();
      }
    });

    it('supports toggleEditAsHTML and multiline editing', async () => {
      const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
      sinon.stub(domModel, 'requestDocument').resolves(null);
      const {domTree} = setupDOMTreeWidget(target);

      try {
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'DIV',
          attributes: ['id', 'test-div'],
          children: [
            {nodeId: 2, nodeName: 'P', attributes: ['class', 'intro']},
          ],
        });
        const pNode = rootNode.children()![0];
        sinon.stub(pNode, 'getOuterHTML').resolves('<p class="intro"></p>');

        domTree.rootDOMNode = rootNode;
        domTree.setNodeExpanded(rootNode, true);
        domTree.performUpdate();

        await waitForTreeUpdates();

        // Start Edit as HTML on pNode
        domTree.toggleEditAsHTML(pNode);

        await waitForTreeUpdates();

        const multiline = domTree.multilineEditing();
        assert.exists(multiline);

        const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
        assert.exists(tree);
        const internalTree = tree.getInternalTreeOutlineForTest();
        const rootTreeElements = internalTree.rootElement().children();
        const pTreeElement = rootTreeElements[0].children()[0];
        const pWidgetElement = pTreeElement.listItemElement.querySelector('devtools-widget');
        const pWidget = UI.Widget.Widget.get(pWidgetElement!) as Elements.DOMTreeElementWidget.DOMTreeElementWidget;
        assert.exists(pWidget);
        const editorContainer = pWidgetElement?.querySelector('.elements-tree-editor');
        assert.exists(editorContainer);
        let mousedownBubbled = false;
        pTreeElement.listItemElement.addEventListener('mousedown', () => {
          mousedownBubbled = true;
        });
        editorContainer.dispatchEvent(new MouseEvent('mousedown', {bubbles: true, cancelable: true}));
        assert.isFalse(mousedownBubbled);
        assert.isTrue(pWidget.isEditing);

        // Cancel editing
        multiline.cancel();
        assert.isNull(domTree.multilineEditing());
        assert.isFalse(pWidget.isEditing);
      } finally {
        domTree.detach();
      }
    });

    it('hides children and closing tag when editing an element with children as HTML', async () => {
      const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
      sinon.stub(domModel, 'requestDocument').resolves(null);
      const {domTree} = setupDOMTreeWidget(target);

      try {
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'DIV',
          attributes: ['id', 'test-div'],
          children: [
            {nodeId: 2, nodeName: 'P', attributes: ['class', 'intro']},
          ],
        });
        sinon.stub(rootNode, 'getOuterHTML').resolves('<div id="test-div"><p class="intro"></p></div>');

        domTree.rootDOMNode = rootNode;
        domTree.setNodeExpanded(rootNode, true);
        domTree.performUpdate();

        await waitForTreeUpdates();

        const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
        assert.exists(tree);
        const internalTree = tree.getInternalTreeOutlineForTest();
        const rootTreeElement = internalTree.rootElement().children()[0];
        assert.exists(rootTreeElement);

        // Before edit: root has 2 children (p child and closing tag) and is a parent
        assert.lengthOf(rootTreeElement.children(), 2);
        assert.isTrue(rootTreeElement.listItemElement.classList.contains('parent'));

        // Start Edit as HTML on rootNode
        domTree.toggleEditAsHTML(rootNode);

        await waitForTreeUpdates();

        const multiline = domTree.multilineEditing();
        assert.exists(multiline);
        assert.strictEqual(domTree.multilineEditingNode(), rootNode);

        // While editing: children and closing tag are hidden, parent disclosure styling is removed, and editor is present
        assert.lengthOf(rootTreeElement.children(), 0);
        assert.isFalse(rootTreeElement.listItemElement.classList.contains('parent'));
        const editor = rootTreeElement.listItemElement.querySelector('.elements-tree-editor');
        assert.exists(editor);

        // Cancel editing restores children and closing tag
        multiline.cancel();
        await waitForTreeUpdates();

        assert.isNull(domTree.multilineEditing());
        assert.isNull(domTree.multilineEditingNode());
        assert.lengthOf(rootTreeElement.children(), 2);
        assert.isTrue(rootTreeElement.listItemElement.classList.contains('parent'));
        assert.isNull(rootTreeElement.listItemElement.querySelector('.elements-tree-editor'));
      } finally {
        domTree.detach();
      }
    });

    it('cleans up multilineEditingNode when Edit as HTML is requested during active inline edit',
       async () => {
         const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
         sinon.stub(domModel, 'requestDocument').resolves(null);
         const {domTree} = setupDOMTreeWidget(target);

         try {
           const rootNode = createTestDOMTree(domModel, {
             nodeId: 1,
             nodeName: 'DIV',
             attributes: ['id', 'test-div'],
             children: [
               {nodeId: 2, nodeName: 'P', attributes: ['class', 'intro']},
             ],
           });
           sinon.stub(rootNode, 'getOuterHTML').resolves('<div id="test-div"><p class="intro"></p></div>');

           domTree.rootDOMNode = rootNode;
           domTree.setNodeExpanded(rootNode, true);
           domTree.performUpdate();

           await waitForTreeUpdates();

           const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
           assert.exists(tree);
           const internalTree = tree.getInternalTreeOutlineForTest();
           const rootTreeElement = internalTree.rootElement().children()[0];
           const rootWidgetElement = rootTreeElement.listItemElement.querySelector('devtools-widget');
           const rootWidget =
               UI.Widget.Widget.get(rootWidgetElement!) as Elements.DOMTreeElementWidget.DOMTreeElementWidget;
           assert.exists(rootWidget);

           // Start inline attribute editing on rootWidget
           rootWidget.triggerEditAttribute('id');
           await waitForTreeUpdates();
           assert.isTrue(rootWidget.isEditing);

           // Trigger Edit as HTML while inline editing is active
           domTree.toggleEditAsHTML(rootNode);
           await waitForTreeUpdates();

           // Editing aborts, multilineEditingNode should be cleaned up, and children should remain visible
           assert.isNull(domTree.multilineEditingNode());
           assert.lengthOf(rootTreeElement.children(), 2);

           rootWidget.editing?.cancel();
         } finally {
           domTree.detach();
         }
       });

    it('cleans up multilineEditingNode when getOuterHTML fails', async () => {
      const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
      sinon.stub(domModel, 'requestDocument').resolves(null);
      const {domTree} = setupDOMTreeWidget(target);

      try {
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'DIV',
          attributes: ['id', 'test-div'],
          children: [
            {nodeId: 2, nodeName: 'P', attributes: ['class', 'intro']},
          ],
        });
        // Simulate backend error returning undefined
        sinon.stub(rootNode, 'getOuterHTML').resolves(undefined as unknown as string);

        domTree.rootDOMNode = rootNode;
        domTree.setNodeExpanded(rootNode, true);
        domTree.performUpdate();

        await waitForTreeUpdates();

        const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
        assert.exists(tree);
        const internalTree = tree.getInternalTreeOutlineForTest();
        const rootTreeElement = internalTree.rootElement().children()[0];

        // Trigger Edit as HTML
        domTree.toggleEditAsHTML(rootNode);
        await waitForTreeUpdates();

        // multilineEditingNode should be cleaned up and children restored
        assert.isNull(domTree.multilineEditingNode());
        assert.lengthOf(rootTreeElement.children(), 2);
      } finally {
        domTree.detach();
      }
    });

    it('handles drag and drop reordering and class styling', async () => {
      const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
      sinon.stub(domModel, 'requestDocument').resolves(null);
      const {domTree} = setupDOMTreeWidget(target);

      try {
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'DIV',
          children: [
            {nodeId: 2, nodeName: 'P'},
            {nodeId: 3, nodeName: 'SPAN'},
          ],
        });
        const pNode = rootNode.children()![0];
        const spanNode = rootNode.children()![1];
        const moveToStub = sinon.stub(pNode, 'moveTo');

        domTree.rootDOMNode = rootNode;
        domTree.setNodeExpanded(rootNode, true);
        domTree.performUpdate();

        await waitForTreeUpdates();

        const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
        assert.exists(tree);
        const internalTree = tree.getInternalTreeOutlineForTest();
        const rootTreeElements = internalTree.rootElement().children();
        const pTreeElement = rootTreeElements[0].children()[0];
        const spanTreeElement = rootTreeElements[0].children()[1];

        assert.isTrue(pTreeElement.listItemElement.draggable);

        // 1. Drag start on pNode via DOM event dispatch (verifying bubbling is stopped)
        const dataTransfer = new DataTransfer();
        const dragStartEvent = new DragEvent('dragstart', {dataTransfer, bubbles: true, cancelable: true});
        pTreeElement.listItemElement.dispatchEvent(dragStartEvent);
        assert.strictEqual(domTree.nodeBeingDragged(), pNode);

        // 2. Drag over spanNode -> verify elements-drag-over class in DOM
        const dragOverEvent = new DragEvent('dragover', {dataTransfer, bubbles: true, cancelable: true});
        spanTreeElement.listItemElement.dispatchEvent(dragOverEvent);

        await waitForTreeUpdates();
        assert.isTrue(spanTreeElement.listItemElement.classList.contains('elements-drag-over'));

        // 3. Drag leave
        const dragLeaveEvent = new DragEvent('dragleave', {dataTransfer, bubbles: true, cancelable: true});
        spanTreeElement.listItemElement.dispatchEvent(dragLeaveEvent);

        await waitForTreeUpdates();
        assert.isFalse(spanTreeElement.listItemElement.classList.contains('elements-drag-over'));

        // 4. Drop onto spanNode
        spanTreeElement.listItemElement.dispatchEvent(dragOverEvent);
        const dropEvent = new DragEvent('drop', {dataTransfer, bubbles: true, cancelable: true});
        spanTreeElement.listItemElement.dispatchEvent(dropEvent);

        await waitForTreeUpdates();
        assert.isNull(domTree.nodeBeingDragged());
        assert.isNull(domTree.dragOverNode());
        assert.isFalse(spanTreeElement.listItemElement.classList.contains('elements-drag-over'));
        sinon.assert.calledWith(moveToStub, rootNode, spanNode);
      } finally {
        domTree.detach();
      }
    });

    it('triggers in-place editing on Enter and edit-as-html on F2', async () => {
      const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
      sinon.stub(domModel, 'requestDocument').resolves(null);
      const {domTree} = setupDOMTreeWidget(target);

      try {
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'DIV',
          attributes: ['id', 'test-div'],
          children: [
            {nodeId: 2, nodeName: 'SPAN'},
            {nodeId: 3, nodeName: '#text', nodeValue: 'Hello world', nodeType: Node.TEXT_NODE},
          ],
        });
        const spanNode = rootNode.children()![0];
        const textNode = rootNode.children()![1];

        domTree.rootDOMNode = rootNode;
        domTree.expandRoot = true;
        domTree.performUpdate();

        await waitForTreeUpdates();

        const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
        assert.exists(tree);

        // 1. Enter on element with attributes -> edits first attribute
        domTree.selectDOMNode(rootNode);
        await waitForTreeUpdates();

        tree.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true}));
        await waitForTreeUpdates();

        const internalTree = tree.getInternalTreeOutlineForTest();
        const rootTreeElement = internalTree.rootElement().children()[0];
        const rootWidgetElement = rootTreeElement.listItemElement.querySelector('devtools-widget');
        const rootWidget =
            UI.Widget.Widget.get(rootWidgetElement!) as Elements.DOMTreeElementWidget.DOMTreeElementWidget;
        assert.exists(rootWidget);
        assert.isTrue(rootWidget.isEditing);

        // End editing
        rootWidget.editing?.cancel();

        // 2. Enter on element with no attributes -> adds new attribute
        domTree.selectDOMNode(spanNode);
        await waitForTreeUpdates();

        tree.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true}));
        await waitForTreeUpdates();

        const spanTreeElement = rootTreeElement.children()[0];
        const spanWidgetElement = spanTreeElement.listItemElement.querySelector('devtools-widget');
        const spanWidget =
            UI.Widget.Widget.get(spanWidgetElement!) as Elements.DOMTreeElementWidget.DOMTreeElementWidget;
        assert.exists(spanWidget);
        assert.isTrue(spanWidget.isEditing);

        // End editing
        spanWidget.editing?.cancel();

        // 3. Enter on text node -> edits text node
        domTree.selectDOMNode(textNode);
        await waitForTreeUpdates();

        tree.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true}));
        await waitForTreeUpdates();

        const textTreeElement = rootTreeElement.children()[1];
        const textWidgetElement = textTreeElement.listItemElement.querySelector('devtools-widget');
        const textWidget =
            UI.Widget.Widget.get(textWidgetElement!) as Elements.DOMTreeElementWidget.DOMTreeElementWidget;
        assert.exists(textWidget);
        assert.isTrue(textWidget.isEditing);

        // End editing
        textWidget.editing?.cancel();

        // 4. Enter on element with boolean attribute (no value) -> edits attribute
        const btnNode = createTestDOMTree(domModel, {
          nodeId: 4,
          nodeName: 'BUTTON',
          attributes: ['disabled', ''],
        });
        btnNode.parentNode = rootNode;
        rootNode.childrenInternal!.push(btnNode);
        domTree.performUpdate();
        await waitForTreeUpdates();

        domTree.selectDOMNode(btnNode);
        await waitForTreeUpdates();

        tree.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true}));
        await waitForTreeUpdates();

        const btnTreeElement = rootTreeElement.children()[2];
        const btnWidgetElement = btnTreeElement.listItemElement.querySelector('devtools-widget');
        const btnWidget = UI.Widget.Widget.get(btnWidgetElement!) as Elements.DOMTreeElementWidget.DOMTreeElementWidget;
        assert.exists(btnWidget);
        assert.isTrue(btnWidget.isEditing);
        btnWidget.editing?.cancel();

        // 5. F2 on element -> triggers toggleEditAsHTML
        const toggleEditAsHTMLSpy = sinon.spy(domTree, 'toggleEditAsHTML');
        domTree.selectDOMNode(rootNode);
        await waitForTreeUpdates();

        tree.dispatchEvent(new KeyboardEvent('keydown', {key: 'F2', bubbles: true}));
        sinon.assert.calledWith(toggleEditAsHTMLSpy, rootNode);
      } finally {
        domTree.detach();
      }
    });

    it('triggers in-place editing on double click', async () => {
      const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
      sinon.stub(domModel, 'requestDocument').resolves(null);
      const {domTree} = setupDOMTreeWidget(target);

      try {
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'DIV',
          attributes: ['id', 'test-div'],
          children: [],
        });

        domTree.rootDOMNode = rootNode;
        domTree.expandRoot = true;
        domTree.performUpdate();

        await waitForTreeUpdates();

        const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
        assert.exists(tree);

        const internalTree = tree.getInternalTreeOutlineForTest();
        const rootTreeElement = internalTree.rootElement().children()[0];
        const rootWidgetElement = rootTreeElement.listItemElement.querySelector('devtools-widget');
        const rootWidget =
            UI.Widget.Widget.get(rootWidgetElement!) as Elements.DOMTreeElementWidget.DOMTreeElementWidget;
        assert.exists(rootWidget);

        domTree.selectDOMNode(rootNode);
        await waitForTreeUpdates();

        const attrElement = rootWidget.contentElement.querySelector('.webkit-html-attribute');
        assert.exists(attrElement);

        const dblClickEvent = new MouseEvent('dblclick', {bubbles: true, cancelable: true});
        attrElement.dispatchEvent(dblClickEvent);
        await waitForTreeUpdates();

        assert.isTrue(rootWidget.isEditing);
        assert.isTrue(dblClickEvent.defaultPrevented,
                      'dblclick event should be prevented to stop tree expansion toggle');

        rootWidget.editing?.cancel();
      } finally {
        domTree.detach();
      }
    });

    it('does not abort in-place editing on second double click on expandable node', async () => {
      const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
      sinon.stub(domModel, 'requestDocument').resolves(null);
      const {domTree} = setupDOMTreeWidget(target);

      try {
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'DIV',
          attributes: ['class', 'foo'],
          children: [
            {nodeId: 2, nodeName: 'SPAN'},
          ],
        });

        domTree.rootDOMNode = rootNode;
        domTree.performUpdate();

        await waitForTreeUpdates();

        const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
        assert.exists(tree);

        const internalTree = tree.getInternalTreeOutlineForTest();
        const rootTreeElement = internalTree.rootElement().children()[0];
        assert.isFalse(rootTreeElement.expanded);

        const rootWidgetElement = rootTreeElement.listItemElement.querySelector('devtools-widget');
        const rootWidget =
            UI.Widget.Widget.get(rootWidgetElement!) as Elements.DOMTreeElementWidget.DOMTreeElementWidget;
        assert.exists(rootWidget);

        domTree.selectDOMNode(rootNode);
        await waitForTreeUpdates();

        const attrElement = rootWidget.contentElement.querySelector('.webkit-html-attribute');
        assert.exists(attrElement);

        // First double-click starts editing
        const firstDblClick = new MouseEvent('dblclick', {bubbles: true, cancelable: true});
        attrElement.dispatchEvent(firstDblClick);
        await waitForTreeUpdates();

        assert.isTrue(rootWidget.isEditing);
        assert.isFalse(rootTreeElement.expanded);

        // Second double-click (e.g. word selection) must not steal focus and abort editing
        const activeBefore = (rootTreeElement.listItemElement.getRootNode() as ShadowRoot).activeElement as HTMLElement;
        const secondDblClick = new MouseEvent('dblclick', {bubbles: true, cancelable: true});
        (activeBefore ?? attrElement).dispatchEvent(secondDblClick);

        assert.isTrue(rootWidget.isEditing);

        rootWidget.editing?.cancel();
      } finally {
        domTree.detach();
      }
    });

    it('renders and reveals top layer shortcuts', async () => {
      const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
      sinon.stub(domModel, 'requestDocument').resolves(null);
      const {domTree} = setupDOMTreeWidget(target);

      try {
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: '#document',
          children: [
            {
              nodeId: 2,
              nodeName: 'HTML',
              children: [
                {
                  nodeId: 3,
                  nodeName: 'BODY',
                  children: [
                    {nodeId: 4, nodeName: 'DIALOG', attributes: ['open', '']},
                  ],
                },
              ],
            },
          ],
        });
        const dialogNode = rootNode.children()![0].children()![0].children()![0];

        domTree.rootDOMNode = rootNode;
        domTree.setNodeExpanded(rootNode, true);
        domTree.performUpdate();
        const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
        assert.exists(tree);

        // 1. Initially no top-layer container because no shortcuts exist
        assert.isNull(tree.shadowRoot?.querySelector('.elements-tree-top-layer-container'));

        // 2. Dispatch TopLayerElementsChanged
        const shortcut = new SDK.DOMModel.DOMNodeShortcut(domModel.target(), dialogNode.backendNodeId(),
                                                          Node.ELEMENT_NODE, 'DIALOG');
        domModel.dispatchEventToListeners(SDK.DOMModel.Events.TopLayerElementsChanged, {
          document: rootNode as SDK.DOMModel.DOMDocument,
          documentShortcuts: [shortcut],
        });
        await waitForTreeUpdates();

        // Top layer container is now rendered
        const topLayerContainer = tree.shadowRoot?.querySelector('.elements-tree-top-layer-container');
        assert.exists(topLayerContainer);

        // 3. Expand top layer container
        domTree.setTopLayerExpanded(rootNode as SDK.DOMModel.DOMDocument, true);
        await waitForTreeUpdates();

        const shortcutElement = tree.shadowRoot?.querySelector('.elements-tree-shortcut');
        assert.exists(shortcutElement);
        assert.include(shortcutElement.textContent, '<dialog>');

        // 4. Reveal top layer element via revealInTopLayer
        domTree.revealInTopLayer(dialogNode);
        await waitForTreeUpdates();
        assert.isTrue(domTree.isTopLayerExpanded(rootNode as SDK.DOMModel.DOMDocument));

        // 5. Click reveal adorner
        sinon.stub(shortcut.deferredNode, 'resolvePromise').resolves(dialogNode);
        const revealAdorner = shortcutElement.querySelector('devtools-adorner');
        assert.exists(revealAdorner);

        const selectDOMNodeSpy = sinon.spy(domTree, 'selectDOMNode');
        revealAdorner.dispatchEvent(new MouseEvent('click', {bubbles: true}));
        await waitForTreeUpdates();

        sinon.assert.calledWith(selectDOMNodeSpy, dialogNode, true);
      } finally {
        domTree.detach();
      }
    });

    it('renders and reveals adopted style sheets', async () => {
      const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
      sinon.stub(domModel, 'requestDocument').resolves(null);
      const sheetId = 'sheet-id' as Protocol.DOM.StyleSheetId;
      const initialCSS = '.button { color: blue; }';

      const {domTree} = setupDOMTreeWidget(target);
      domTree.selectEnabled = true;

      try {
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: '#document',
          adoptedStyleSheets: [sheetId],
          children: [
            {
              nodeId: 2,
              nodeName: 'HTML',
              children: [],
            },
          ],
        });
        const adoptedSheet = rootNode.adoptedStyleSheetsForNode[0];
        assert.exists(adoptedSheet);

        sinon.stub(adoptedSheet.cssModel, 'getStyleSheetText').resolves(initialCSS);
        adoptedSheet.cssModel.styleSheetAdded({
          styleSheetId: sheetId,
          frameId: '' as Protocol.Page.FrameId,
          sourceURL: '',
          title: '',
          origin: 'regular' as Protocol.CSS.StyleSheetOrigin,
          disabled: false,
          isInline: false,
          isMutable: true,
          isConstructed: true,
          startLine: 0,
          startColumn: 0,
          endLine: 0,
          endColumn: initialCSS.length,
          length: initialCSS.length,
          loadingFailed: false,
        });

        domTree.rootDOMNode = rootNode;
        domTree.setNodeExpanded(rootNode, true);
        domTree.performUpdate();
        await waitForTreeUpdates();

        const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
        assert.exists(tree);

        // 1. #adopted-style-sheets container is rendered, but children are not yet rendered (lazy ifExpanded)
        const adoptedStyleSheetsContainer = tree.shadowRoot?.querySelector('.elements-tree-adopted-style-sheets');
        assert.exists(adoptedStyleSheetsContainer);
        assert.include(adoptedStyleSheetsContainer.textContent, '#adopted-style-sheets');
        assert.isNull(tree.shadowRoot?.querySelector('.elements-tree-adopted-style-sheet'));

        // 2. Expand #adopted-style-sheets container
        domTree.setAdoptedStyleSheetsExpanded(rootNode, true);
        await waitForTreeUpdates();

        const adoptedStyleSheetElement = tree.shadowRoot?.querySelector('.elements-tree-adopted-style-sheet');
        assert.exists(adoptedStyleSheetElement);
        assert.include(adoptedStyleSheetElement.textContent, '#adopted-style-sheet');
        assert.isNull(tree.shadowRoot?.querySelector('.elements-tree-adopted-style-sheet-contents'));

        // 3. Expand #adopted-style-sheet item
        domTree.setAdoptedStyleSheetExpanded(adoptedSheet, true);
        await waitForTreeUpdates();

        const contentsElement = tree.shadowRoot?.querySelector('.elements-tree-adopted-style-sheet-contents');
        assert.exists(contentsElement);
        const textSpan = contentsElement.querySelector('.webkit-html-text-node');
        assert.exists(textSpan);
        assert.include(textSpan.textContent, '.button { color: blue; }');
        assert.strictEqual(window.getComputedStyle(textSpan).whiteSpace, 'pre-wrap');

        // 4. Select adopted style sheet
        domTree.selectDOMNode(adoptedSheet);
        await waitForTreeUpdates();
        assert.isTrue(domTree.isAdoptedStyleSheetsExpanded(rootNode));
        assert.isNull(domTree.selectedDOMNode());
        assert.isTrue(
            tree.shadowRoot?.querySelector('.elements-tree-adopted-style-sheet')?.classList.contains('selected'));

        // 5. Selecting a DOM node deselects the adopted style sheet
        domTree.selectDOMNode(rootNode.children()![0]);
        await waitForTreeUpdates();
        assert.isFalse(
            tree.shadowRoot?.querySelector('.elements-tree-adopted-style-sheet')?.classList.contains('selected'));
      } finally {
        domTree.detach();
      }
    });

    it('renders adopted style sheets when omitRootDOMNode is true', async () => {
      const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
      sinon.stub(domModel, 'requestDocument').resolves(null);
      const sheetId = 'sheet-id' as Protocol.DOM.StyleSheetId;

      const {domTree} = setupDOMTreeWidget(target);
      domTree.omitRootDOMNode = true;

      try {
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: '#document',
          adoptedStyleSheets: [sheetId],
          children: [
            {
              nodeId: 2,
              nodeName: 'HTML',
              children: [],
            },
          ],
        });
        const adoptedSheet = rootNode.adoptedStyleSheetsForNode[0];
        assert.exists(adoptedSheet);

        domTree.rootDOMNode = rootNode;
        domTree.performUpdate();
        await waitForTreeUpdates();

        const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
        assert.exists(tree);

        const adoptedStyleSheetsContainer = tree.shadowRoot?.querySelector('.elements-tree-adopted-style-sheets');
        assert.exists(adoptedStyleSheetsContainer);
        assert.include(adoptedStyleSheetsContainer.textContent, '#adopted-style-sheets');
      } finally {
        domTree.detach();
      }
    });

    it('renders gutter marker decorations', async () => {
      runThrottledProcessesImmediately();
      const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
      sinon.stub(domModel, 'requestDocument').resolves(null);
      const {domTree} = setupDOMTreeWidget(target);

      try {
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: '#document',
          children: [
            {
              nodeId: 2,
              nodeName: 'DIV',
              attributes: ['id', 'marker-test'],
              children: [],
            },
          ],
        });
        const divNode = rootNode.children()![0];
        assert.exists(divNode);
        divNode.setMarker('breakpoint-marker', true);

        domTree.rootDOMNode = rootNode;
        domTree.performUpdate();
        await waitForTreeUpdates();

        const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
        assert.exists(tree);
        const internalTree = tree.getInternalTreeOutlineForTest();
        const rootTreeElements = internalTree.rootElement().children();
        assert.lengthOf(rootTreeElements, 1);

        const divTreeElement = rootTreeElements[0];
        assert.exists(divTreeElement);
        const divWidgetElement = divTreeElement.listItemElement.querySelector('devtools-widget');
        const divWidget = UI.Widget.Widget.get(divWidgetElement!) as Elements.DOMTreeElementWidget.DOMTreeElementWidget;
        assert.exists(divWidget);

        const gutter = divWidget.contentElement.querySelector('.gutter-container.has-decorations');
        assert.exists(gutter);
        const decoration = gutter.querySelector('.elements-gutter-decoration');
        assert.exists(decoration);
        const container = gutter.querySelector('.elements-gutter-decoration-container');
        assert.exists(container);
        assert.include(container.getAttribute('title'), 'DOM breakpoint');
      } finally {
        domTree.detach();
      }
    });

    it('renders descendant gutter marker decorations for collapsed nodes', async () => {
      runThrottledProcessesImmediately();
      const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
      sinon.stub(domModel, 'requestDocument').resolves(null);
      const {domTree} = setupDOMTreeWidget(target);

      try {
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: '#document',
          children: [
            {
              nodeId: 2,
              nodeName: 'DIV',
              attributes: ['id', 'parent-div'],
              children: [
                {
                  nodeId: 3,
                  nodeName: 'SPAN',
                  attributes: ['id', 'child-span'],
                  children: [],
                },
              ],
            },
          ],
        });
        const divNode = rootNode.children()![0];
        assert.exists(divNode);
        const spanNode = divNode.children()![0];
        assert.exists(spanNode);
        spanNode.setMarker('breakpoint-marker', true);

        domTree.rootDOMNode = rootNode;
        domTree.performUpdate();
        await waitForTreeUpdates();

        const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
        assert.exists(tree);
        const internalTree = tree.getInternalTreeOutlineForTest();
        const rootTreeElements = internalTree.rootElement().children();
        assert.lengthOf(rootTreeElements, 1);

        const divTreeElement = rootTreeElements[0];
        assert.exists(divTreeElement);
        const divWidgetElement = divTreeElement.listItemElement.querySelector('devtools-widget');
        const divWidget = UI.Widget.Widget.get(divWidgetElement!) as Elements.DOMTreeElementWidget.DOMTreeElementWidget;
        assert.exists(divWidget);

        const gutter = divWidget.contentElement.querySelector('.gutter-container.has-decorations');
        assert.exists(gutter);
        const descendantDecoration =
            gutter.querySelector('.elements-gutter-decoration.elements-has-decorated-children');
        assert.exists(descendantDecoration);
        const container = gutter.querySelector('.elements-gutter-decoration-container');
        assert.exists(container);
        assert.include(container.getAttribute('title'), 'Children');
        assert.include(container.getAttribute('title'), 'DOM breakpoint');
      } finally {
        domTree.detach();
      }
    });

    it('limits expanded children and renders "Show all nodes" button', async () => {
      const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
      sinon.stub(domModel, 'requestDocument').resolves(null);
      const {domTree} = setupDOMTreeWidget(target);

      try {
        const childNodes = Array.from({length: 10}, (_, i) => ({
                                                      nodeId: i + 2,
                                                      nodeName: 'SPAN',
                                                      attributes: ['id', `child-${i + 1}`],
                                                    }));
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'DIV',
          children: childNodes,
        });

        domTree.setExpandedChildrenLimit(rootNode, 5);
        domTree.rootDOMNode = rootNode;
        domTree.setNodeExpanded(rootNode, true);
        domTree.performUpdate();

        await waitForTreeUpdates();

        const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
        assert.exists(tree);

        // Find the expand all button in shadow root.
        const expandAllItem = tree.shadowRoot?.querySelector('.elements-tree-expand-all');
        assert.exists(expandAllItem);
        const button = expandAllItem.querySelector('devtools-button');
        assert.exists(button);
        assert.include(button.textContent, 'Show all nodes (5 more)');

        const internalTree = tree.getInternalTreeOutlineForTest();
        const rootTreeElements = internalTree.rootElement().children();
        assert.lengthOf(rootTreeElements, 1);
        const childTreeElements = rootTreeElements[0].children();
        // 5 children plus 1 expand-all item plus 1 closing tag tree element = 7
        assert.lengthOf(childTreeElements, 7);
      } finally {
        domTree.detach();
      }
    });

    it('expands children limit when "Show all nodes" button is clicked', async () => {
      const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
      sinon.stub(domModel, 'requestDocument').resolves(null);
      const {domTree} = setupDOMTreeWidget(target);

      try {
        const childNodes = Array.from({length: 10}, (_, i) => ({
                                                      nodeId: i + 2,
                                                      nodeName: 'SPAN',
                                                      attributes: ['id', `child-${i + 1}`],
                                                    }));
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'DIV',
          children: childNodes,
        });

        domTree.setExpandedChildrenLimit(rootNode, 5);
        domTree.rootDOMNode = rootNode;
        domTree.setNodeExpanded(rootNode, true);
        domTree.performUpdate();

        await waitForTreeUpdates();

        const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
        assert.exists(tree);

        const expandAllItem = tree.shadowRoot?.querySelector('.elements-tree-expand-all');
        assert.exists(expandAllItem);
        const button = expandAllItem.querySelector('devtools-button');
        assert.exists(button);

        button.click();
        await waitForTreeUpdates();

        // Verify the limit was expanded.
        assert.isAtLeast(domTree.expandedChildrenLimit(rootNode), 10);

        // Verify the expand-all button is now gone.
        const updatedExpandAllItem = tree.shadowRoot?.querySelector('.elements-tree-expand-all');
        assert.isNull(updatedExpandAllItem);

        const internalTree = tree.getInternalTreeOutlineForTest();
        const rootTreeElements = internalTree.rootElement().children();
        assert.lengthOf(rootTreeElements, 1);
        const childTreeElements = rootTreeElements[0].children();
        // 10 children plus 1 closing tag tree element = 11
        assert.lengthOf(childTreeElements, 11);
      } finally {
        domTree.detach();
      }
    });

    it('auto-expands children limit when hidden child beyond limit is selected', async () => {
      const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
      sinon.stub(domModel, 'requestDocument').resolves(null);
      const {domTree} = setupDOMTreeWidget(target);

      try {
        const childNodes = Array.from({length: 10}, (_, i) => ({
                                                      nodeId: i + 2,
                                                      nodeName: 'SPAN',
                                                      attributes: ['id', `child-${i + 1}`],
                                                    }));
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'DIV',
          children: childNodes,
        });

        const tenthChild = rootNode.children()![9];
        assert.exists(tenthChild);

        domTree.setExpandedChildrenLimit(rootNode, 5);
        domTree.rootDOMNode = rootNode;
        domTree.setNodeExpanded(rootNode, true);
        domTree.performUpdate();

        await waitForTreeUpdates();

        const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
        assert.exists(tree);

        // Check before selection that expand all item is present.
        assert.exists(tree.shadowRoot?.querySelector('.elements-tree-expand-all'));

        // Select 10th child, which should reveal and auto-expand the limit.
        domTree.selectDOMNode(tenthChild);
        await waitForTreeUpdates();

        // Verify the limit was expanded to at least 10.
        assert.isAtLeast(domTree.expandedChildrenLimit(rootNode), 10);

        // Verify the expand-all button is gone.
        assert.isNull(tree.shadowRoot?.querySelector('.elements-tree-expand-all'));

        // Verify the 10th child is selected.
        assert.strictEqual(domTree.selectedDOMNode(), tenthChild);
      } finally {
        domTree.detach();
      }
    });

    it('renders "Show all nodes" button with depth 0 indent when omitRootDOMNode is true',
       async () => {
         const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
         sinon.stub(domModel, 'requestDocument').resolves(null);
         const {domTree} = setupDOMTreeWidget(target);

         try {
           const childNodes = Array.from({length: 10}, (_, i) => ({
                                                         nodeId: i + 2,
                                                         nodeName: 'DIV',
                                                         attributes: ['id', `child-${i + 1}`],
                                                       }));
           const rootNode = createTestDOMTree(domModel, {
             nodeId: 1,
             nodeName: 'BODY',
             children: childNodes,
           });

           domTree.omitRootDOMNode = true;
           domTree.setExpandedChildrenLimit(rootNode, 5);
           domTree.rootDOMNode = rootNode;
           domTree.performUpdate();

           await waitForTreeUpdates();

           const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
           assert.exists(tree);

           const internalTree = tree.getInternalTreeOutlineForTest();
           const rootTreeElements = internalTree.rootElement().children();
           // 5 child root elements plus 1 expand-all element = 6
           assert.lengthOf(rootTreeElements, 6);

           const expandAllTreeElement =
               rootTreeElements[5] as UI.TreeOutline.TreeElement & {configElement?: HTMLElement};
           assert.exists(expandAllTreeElement.listItemElement.querySelector('.elements-tree-expand-all') ??
                         expandAllTreeElement.listItemElement.classList.contains('elements-tree-expand-all'));
           // Indent for depth 0 without children should be 12 * (0 - 1) + 12 = 0px.
           assert.strictEqual(expandAllTreeElement.configElement?.style.getPropertyValue('--indent'), '0px');
         } finally {
           domTree.detach();
         }
       });

    it('auto-expands children limit when ancestor children are loaded asynchronously', async () => {
      const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
      sinon.stub(domModel, 'requestDocument').resolves(null);
      const {domTree} = setupDOMTreeWidget(target);

      try {
        const childNodes = Array.from({length: 10}, (_, i) => ({
                                                      nodeId: i + 2,
                                                      nodeName: 'SPAN',
                                                      attributes: ['id', `child-${i + 1}`],
                                                    }));
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'DIV',
          children: childNodes,
        });

        const tenthChild = rootNode.children()![9];
        assert.exists(tenthChild);

        // Simulate children not yet loaded initially on rootNode.
        sinon.stub(rootNode, 'children').callsFake(() => null);
        sinon.stub(rootNode, 'getChildNodes').callsFake(callback => {
          (rootNode.children as sinon.SinonStub).restore();
          if (callback) {
            callback(rootNode.children());
          }
        });

        domTree.setExpandedChildrenLimit(rootNode, 5);
        domTree.rootDOMNode = rootNode;
        domTree.performUpdate();

        await waitForTreeUpdates();

        // Select 10th child while rootNode children() was initially null.
        domTree.selectDOMNode(tenthChild);
        await waitForTreeUpdates();

        // Verify that getChildNodes loaded children and expanded the limit.
        assert.isAtLeast(domTree.expandedChildrenLimit(rootNode), 10);
      } finally {
        domTree.detach();
      }
    });

    it('separates hover highlight between opening tag and closing tag', async () => {
      SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
      const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
      sinon.stub(domModel, 'requestDocument').resolves(null);
      const {domTree} = setupDOMTreeWidget(target);
      try {
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'DIV',
          children: [
            {
              nodeId: 2,
              nodeName: 'P',
            },
          ],
        });
        domTree.rootDOMNode = rootNode;
        domTree.setNodeExpanded(rootNode, true);
        domTree.performUpdate();

        await waitForTreeUpdates();

        const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
        assert.exists(tree);
        const internalTree = tree.getInternalTreeOutlineForTest();
        const rootTreeElements = internalTree.rootElement().children();
        assert.lengthOf(rootTreeElements, 1);

        const openingDivTreeElement = rootTreeElements[0];
        const closingDivTreeElement = rootTreeElements[0].children()[1];
        assert.exists(openingDivTreeElement);
        assert.exists(closingDivTreeElement);

        // 1. Hover opening tag
        domTree.setHoveredNode(rootNode, /* showInfo= */ true, /* isClosingTag= */ false);
        await waitForTreeUpdates();

        assert.strictEqual(domTree.hoveredDOMNode(), rootNode);
        assert.isFalse(domTree.hoveredClosingTag());
        assert.isTrue(openingDivTreeElement.listItemElement.classList.contains('hovered'));
        assert.isFalse(closingDivTreeElement.listItemElement.classList.contains('hovered'));

        const openingWidgetElement = openingDivTreeElement.listItemElement.querySelector('devtools-widget');
        const openingWidget =
            UI.Widget.Widget.get(openingWidgetElement!) as Elements.DOMTreeElementWidget.DOMTreeElementWidget;
        assert.isTrue(openingWidget.hovered);

        const closingWidgetElement = closingDivTreeElement.listItemElement.querySelector('devtools-widget');
        const closingWidget =
            UI.Widget.Widget.get(closingWidgetElement!) as Elements.DOMTreeElementWidget.DOMTreeElementWidget;
        assert.isFalse(closingWidget.hovered);

        // 2. Hover closing tag
        domTree.setHoveredNode(rootNode, /* showInfo= */ true, /* isClosingTag= */ true);
        await waitForTreeUpdates();

        assert.strictEqual(domTree.hoveredDOMNode(), rootNode);
        assert.isTrue(domTree.hoveredClosingTag());
        assert.isFalse(openingDivTreeElement.listItemElement.classList.contains('hovered'));
        assert.isTrue(closingDivTreeElement.listItemElement.classList.contains('hovered'));
        assert.isFalse(openingWidget.hovered);
        assert.isTrue(closingWidget.hovered);

        // 3. Clear hover
        domTree.setHoveredNode(null);
        await waitForTreeUpdates();

        assert.isNull(domTree.hoveredDOMNode());
        assert.isFalse(domTree.hoveredClosingTag());
        assert.isFalse(openingDivTreeElement.listItemElement.classList.contains('hovered'));
        assert.isFalse(closingDivTreeElement.listItemElement.classList.contains('hovered'));

        // 4. Hover closing tag via mousemove event
        closingDivTreeElement.listItemElement.dispatchEvent(new MouseEvent('mousemove', {bubbles: true}));
        await waitForTreeUpdates();

        assert.strictEqual(domTree.hoveredDOMNode(), rootNode);
        assert.isTrue(domTree.hoveredClosingTag());
        assert.isFalse(openingDivTreeElement.listItemElement.classList.contains('hovered'));
        assert.isTrue(closingDivTreeElement.listItemElement.classList.contains('hovered'));
        assert.isFalse(openingWidget.hovered);
        assert.isTrue(closingWidget.hovered);

        // 5. Hover opening tag via mousemove event
        openingDivTreeElement.listItemElement.dispatchEvent(new MouseEvent('mousemove', {bubbles: true}));
        await waitForTreeUpdates();

        assert.strictEqual(domTree.hoveredDOMNode(), rootNode);
        assert.isFalse(domTree.hoveredClosingTag());
        assert.isTrue(openingDivTreeElement.listItemElement.classList.contains('hovered'));
        assert.isFalse(closingDivTreeElement.listItemElement.classList.contains('hovered'));
        assert.isTrue(openingWidget.hovered);
        assert.isFalse(closingWidget.hovered);
      } finally {
        domTree.detach();
      }
    });

    it('attaches dragstart and dragend listeners to closing tags', async () => {
      const {domTree, domModel} = setupDOMTreeWidget(target);
      try {
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'BODY',
          children: [
            {
              nodeId: 2,
              nodeName: 'DIV',
              children: [
                {
                  nodeId: 3,
                  nodeName: 'SPAN',
                },
              ],
            },
          ],
        });
        domTree.rootDOMNode = rootNode;
        const divNode = rootNode.children()![0];
        domTree.setNodeExpanded(rootNode, true);
        domTree.setNodeExpanded(divNode, true);
        domTree.performUpdate();

        await waitForTreeUpdates();

        const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
        assert.exists(tree);
        const internalTree = tree.getInternalTreeOutlineForTest();
        const rootTreeElements = internalTree.rootElement().children();
        const divTreeElement = rootTreeElements[0].children()[0];
        const closingDivTreeElement = divTreeElement.children()[1];
        assert.exists(closingDivTreeElement);

        assert.strictEqual(closingDivTreeElement.listItemElement.getAttribute('draggable'), 'true');

        const dragStartSpy = sinon.spy(domTree, 'onDragStart');
        const dragEndSpy = sinon.spy(domTree, 'onDragEnd');

        const dragEvent = new DragEvent('dragstart', {bubbles: true, cancelable: true});
        closingDivTreeElement.listItemElement.dispatchEvent(dragEvent);
        sinon.assert.calledOnce(dragStartSpy);
        assert.strictEqual(dragStartSpy.firstCall.args[0], divNode);

        const dragEndEvent = new DragEvent('dragend', {bubbles: true, cancelable: true});
        closingDivTreeElement.listItemElement.dispatchEvent(dragEndEvent);
        sinon.assert.calledOnce(dragEndSpy);
      } finally {
        domTree.detach();
      }
    });

    it('supports closing tag selection and clones style attribute with --indent', async () => {
      const {domTree, domModel} = setupDOMTreeWidget(target);
      try {
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'DIV',
          children: [
            {
              nodeId: 2,
              nodeName: 'SECTION',
              children: [
                {
                  nodeId: 3,
                  nodeName: 'P',
                },
              ],
            },
          ],
        });
        domTree.rootDOMNode = rootNode;
        domTree.selectEnabled = true;
        domTree.setNodeExpanded(rootNode, true);
        const sectionNode = rootNode.children()![0];
        domTree.setNodeExpanded(sectionNode, true);
        domTree.performUpdate();

        await waitForTreeUpdates();

        const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
        assert.exists(tree);
        const internalTree = tree.getInternalTreeOutlineForTest();
        const rootTreeElements = internalTree.rootElement().children();
        assert.lengthOf(rootTreeElements, 1);

        const openingDivTreeElement = rootTreeElements[0];
        const sectionTreeElement = rootTreeElements[0].children()[0];
        const closingSectionTreeElement = sectionTreeElement.children()[1];
        const closingDivTreeElement = rootTreeElements[0].children()[1];

        // Verify style attribute containing --indent is cloned to listItemElement in shadow DOM
        assert.isNotEmpty(openingDivTreeElement.listItemElement.style.getPropertyValue('--indent'));
        assert.strictEqual(closingDivTreeElement.listItemElement.style.getPropertyValue('--indent'), '12px');

        // Root node is not draggable (no parent element)
        assert.strictEqual(closingDivTreeElement.listItemElement.getAttribute('draggable'), 'false');
        // SECTION node is draggable (has parent element)
        assert.strictEqual(closingSectionTreeElement.listItemElement.getAttribute('draggable'), 'true');

        // Programmatic SelectEvent with selectedByUser: false should be ignored
        closingDivTreeElement.listItemElement.dispatchEvent(
            new UI.TreeOutline.TreeViewElement.SelectEvent({selectedByUser: false}));
        assert.isFalse(domTree.selectedClosingTag());

        // Select closing tag via user SelectEvent
        closingDivTreeElement.listItemElement.dispatchEvent(
            new UI.TreeOutline.TreeViewElement.SelectEvent({selectedByUser: true}));
        await waitForTreeUpdates();

        assert.strictEqual(domTree.selectedDOMNode(), rootNode);
        assert.isTrue(domTree.selectedClosingTag());

        const openingWidget =
            UI.Widget.Widget.get(openingDivTreeElement.listItemElement.querySelector('devtools-widget')!) as
            Elements.DOMTreeElementWidget.DOMTreeElementWidget;
        const closingWidget =
            UI.Widget.Widget.get(closingDivTreeElement.listItemElement.querySelector('devtools-widget')!) as
            Elements.DOMTreeElementWidget.DOMTreeElementWidget;
        assert.isFalse(openingWidget.selected);
        assert.isTrue(closingWidget.selected);
        assert.isFalse(openingDivTreeElement.listItemElement.classList.contains('selected'));
        assert.isTrue(closingDivTreeElement.listItemElement.classList.contains('selected'));
      } finally {
        domTree.detach();
      }
    });

    it('does not lose selection when node with selected closing tag transitions to inline text', async () => {
      const {domTree, domModel} = setupDOMTreeWidget(target);

      try {
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'DIV',
          children: [{nodeId: 2, nodeName: 'SPAN'}],
        });

        domTree.rootDOMNode = rootNode;
        domTree.selectEnabled = true;
        domTree.performUpdate();
        await waitForTreeUpdates();

        // Select the closing tag
        domTree.selectDOMNode(rootNode, false, /* isClosingTag= */ true);
        await waitForTreeUpdates();
        assert.strictEqual(domTree.selectedDOMNode(), rootNode);
        assert.isTrue(domTree.selectedClosingTag());

        // Replace children with a short text child, causing the node to become inline (no closing tag rendered)
        rootNode.setChildren([]);
        const textPayload: Protocol.DOM.Node = {
          nodeId: 3 as Protocol.DOM.NodeId,
          parentId: 1 as Protocol.DOM.NodeId,
          backendNodeId: 3 as Protocol.DOM.BackendNodeId,
          nodeType: Node.TEXT_NODE,
          nodeName: '#text',
          localName: '',
          nodeValue: 'short text',
          childNodeCount: 0,
        };
        rootNode.insertChild(undefined, textPayload);

        domTree.performUpdate();
        await waitForTreeUpdates();

        assert.isFalse(domTree.selectedClosingTag());
        const devtoolsTree = domTree.contentElement.querySelector('devtools-tree');
        assert.exists(devtoolsTree?.shadowRoot);
        const widgetEls = Array.from(devtoolsTree.shadowRoot.querySelectorAll('devtools-widget'));
        const widgets = widgetEls.map(el => UI.Widget.Widget.get(el))
                            .filter((w): w is Elements.DOMTreeElementWidget.DOMTreeElementWidget =>
                                        w instanceof Elements.DOMTreeElementWidget.DOMTreeElementWidget);
        const openingWidget = widgets.find(w => w.node === rootNode && !w.isClosingTag);
        assert.exists(openingWidget);
        assert.isTrue(openingWidget.selected);
        const openingLi = openingWidget.element.closest('li');
        assert.exists(openingLi);
        assert.isTrue(openingLi.classList.contains('selected'),
                      'Opening tag should be selected after closing tag disappears');
      } finally {
        domTree.detach();
      }
    });

    it('focuses devtools-tree when focus() is called and when selecting with focus', async () => {
      const {domTree, domModel} = setupDOMTreeWidget(target);

      try {
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'DIV',
          children: [{nodeId: 2, nodeName: '#text', nodeValue: 'text'}],
        });

        domTree.rootDOMNode = rootNode;
        domTree.performUpdate();
        await waitForTreeUpdates();

        const devtoolsTree = domTree.contentElement.querySelector('devtools-tree');
        assert.exists(devtoolsTree);
        const focusSpy = sinon.spy(devtoolsTree, 'focus');

        domTree.focus();
        sinon.assert.calledOnce(focusSpy);

        // Also test selectDOMNode with focus=true
        focusSpy.resetHistory();
        domTree.selectDOMNode(rootNode, /* focus= */ true);
        sinon.assert.calledOnce(focusSpy);
      } finally {
        domTree.detach();
      }
    });

    // Regression test for crbug.com/581467760.
    it('selects and focuses a target DOM node when adopted style sheets are present', async () => {
      const {domTree, domModel} = setupDOMTreeWidget(target);
      domTree.omitRootDOMNode = true;
      domTree.selectEnabled = true;

      try {
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: '#document',
          adoptedStyleSheets: ['sheet-id' as Protocol.DOM.StyleSheetId],
          children: [
            {
              nodeId: 2,
              nodeName: 'HTML',
              children: [
                {
                  nodeId: 3,
                  nodeName: 'BODY',
                  children: [{nodeId: 4, nodeName: 'DIV'}],
                },
              ],
            },
          ],
        });
        const divNode = rootNode.children()![0].children()![0].children()![0];
        assert.exists(divNode);

        domTree.rootDOMNode = rootNode;
        domTree.performUpdate();
        await waitForTreeUpdates();

        domTree.selectDOMNode(divNode, /* focus= */ true);
        await waitForTreeUpdates();

        assert.strictEqual(domTree.selectedDOMNode(), divNode);
        const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
        assert.exists(tree);
        const selectedTreeElement = tree.getInternalTreeOutlineForTest().selectedTreeElement;
        assert.exists(selectedTreeElement);
        const selectedWidget =
            UI.Widget.Widget.get(selectedTreeElement.listItemElement.querySelector('devtools-widget')!);
        assert.instanceOf(selectedWidget, Elements.DOMTreeElementWidget.DOMTreeElementWidget);
        assert.strictEqual(selectedWidget.node, divNode);
      } finally {
        domTree.detach();
      }
    });

    it('selects DOM node without expanding ancestors in selectDOMNodeWithoutReveal', async () => {
      const {domTree, domModel} = setupDOMTreeWidget(target);

      try {
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'DIV',
          children: [{
            nodeId: 2,
            nodeName: 'P',
            children: [{nodeId: 3, nodeName: '#text', nodeValue: 'text'}],
          }],
        });

        const pNode = rootNode.children()![0];
        domTree.rootDOMNode = rootNode;
        domTree.performUpdate();
        await waitForTreeUpdates();

        assert.isFalse(domTree.isNodeExpanded(rootNode));

        const selectedChangedSpy = sinon.spy(domTree, 'onSelectedNodeChanged');

        domTree.selectDOMNodeWithoutReveal(pNode);
        await waitForTreeUpdates();
        assert.strictEqual(domTree.selectedDOMNode(), pNode);
        assert.isFalse(domTree.isNodeExpanded(rootNode));
        sinon.assert.calledOnce(selectedChangedSpy);
        assert.deepEqual(selectedChangedSpy.firstCall.args[0].data, {node: pNode, focus: false});

        // Calling again with same node is idempotent (does not emit SelectedNodeChanged)
        selectedChangedSpy.resetHistory();
        domTree.selectDOMNodeWithoutReveal(pNode);
        sinon.assert.notCalled(selectedChangedSpy);

        // If closing tag is selected, selectDOMNodeWithoutReveal resets closing tag and emits event
        domTree.selectDOMNode(rootNode, false, true);
        assert.isTrue(domTree.selectedClosingTag());
        selectedChangedSpy.resetHistory();
        domTree.selectDOMNodeWithoutReveal(rootNode);
        assert.isFalse(domTree.selectedClosingTag());
        sinon.assert.calledOnce(selectedChangedSpy);
      } finally {
        domTree.detach();
      }
    });

    it('calculates truncated lines accurately with adopted style sheets and top-layer shortcuts', async () => {
      const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
      sinon.stub(domModel, 'requestDocument').resolves(null);
      const {domTree} = setupDOMTreeWidget(target);

      try {
        const sheetId = 'sheet-1' as Protocol.DOM.StyleSheetId;
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: '#document',
          nodeType: Node.DOCUMENT_NODE,
          adoptedStyleSheets: [sheetId],
          children: [
            {
              nodeId: 2,
              nodeName: 'HTML',
              children: [],
            },
          ],
        });
        const adoptedSheet = rootNode.adoptedStyleSheetsForNode[0];
        assert.exists(adoptedSheet);
        sinon.stub(adoptedSheet.cssModel, 'getStyleSheetText').resolves('');
        adoptedSheet.cssModel.styleSheetAdded({
          styleSheetId: sheetId,
          frameId: '' as Protocol.Page.FrameId,
          sourceURL: '',
          title: '',
          origin: 'regular' as Protocol.CSS.StyleSheetOrigin,
          disabled: false,
          isInline: false,
          isMutable: true,
          isConstructed: true,
          startLine: 0,
          startColumn: 0,
          endLine: 0,
          endColumn: 0,
          length: 0,
          loadingFailed: false,
        });

        const shortcutChild = new SDK.DOMModel.DOMNodeShortcut(domModel.target(), 99 as Protocol.DOM.BackendNodeId,
                                                               Node.ELEMENT_NODE, 'SPAN');
        const shortcutParent = new SDK.DOMModel.DOMNodeShortcut(domModel.target(), 98 as Protocol.DOM.BackendNodeId,
                                                                Node.ELEMENT_NODE, 'DIALOG');
        shortcutParent.childShortcuts.push(shortcutChild);

        domTree.rootDOMNode = rootNode;
        domTree.setNodeExpanded(rootNode, true);
        domTree.maxRows = 1;

        domModel.dispatchEventToListeners(SDK.DOMModel.Events.TopLayerElementsChanged, {
          document: rootNode as SDK.DOMModel.DOMDocument,
          documentShortcuts: [shortcutParent],
        });

        // Initially:
        // 1. #document (1 row)
        // 2. #adopted-style-sheets collapsed (1 row)
        // 3. <html></html> (1 row)
        // 4. #top-layer collapsed (1 row)
        // Total = 4 rows. With maxRows = 1, truncated = 3 lines.
        domTree.performUpdate();
        await waitForTreeUpdates();

        let showAllButton = domTree.contentElement.querySelector('.elements-tree-show-all') as HTMLElement;
        assert.exists(showAllButton);
        assert.include(showAllButton.textContent, 'Show all (3 lines)');

        // Expand #adopted-style-sheets (+1 row for sheet) and the sheet itself (+1 row for content) -> Total = 6 rows (5 truncated)
        domTree.setAdoptedStyleSheetsExpanded(rootNode, true);
        domTree.setAdoptedStyleSheetExpanded(adoptedSheet, true);
        domTree.performUpdate();
        await waitForTreeUpdates();

        showAllButton = domTree.contentElement.querySelector('.elements-tree-show-all') as HTMLElement;
        assert.include(showAllButton.textContent, 'Show all (5 lines)');

        // Expand #top-layer (+1 row for <dialog>) and the <dialog> shortcut (+1 row for <span>) -> Total = 8 rows (7 truncated)
        domTree.setTopLayerExpanded(rootNode as SDK.DOMModel.DOMDocument, true);
        domTree.setTopLayerShortcutExpanded(shortcutParent, true);
        domTree.performUpdate();
        await waitForTreeUpdates();

        showAllButton = domTree.contentElement.querySelector('.elements-tree-show-all') as HTMLElement;
        assert.include(showAllButton.textContent, 'Show all (7 lines)');
      } finally {
        domTree.detach();
      }
    });

    it('updates adorners via updateNodeAdorners', async () => {
      const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
      sinon.stub(domModel, 'requestDocument').resolves(null);
      const {domTree} = setupDOMTreeWidget(target);

      try {
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'DIV',
          children: [{nodeId: 2, nodeName: '#text', nodeValue: 'text'}],
        });

        domTree.rootDOMNode = rootNode;
        domTree.performUpdate();
        await waitForTreeUpdates();

        const devtoolsTree = domTree.contentElement.querySelector('devtools-tree');
        assert.exists(devtoolsTree?.shadowRoot);
        const widgetEl = devtoolsTree.shadowRoot.querySelector('devtools-widget');
        assert.exists(widgetEl);
        const widget = UI.Widget.Widget.get(widgetEl) as Elements.DOMTreeElementWidget.DOMTreeElementWidget;
        assert.exists(widget);
        const updateAdornersSpy = sinon.spy(widget, 'updateAdorners');

        domTree.updateNodeAdorners(rootNode);
        await waitForTreeUpdates();
        sinon.assert.calledOnce(updateAdornersSpy);

        // Swapping node on bound widget should not call clearView.
        const clearViewSpy = sinon.spy(widget, 'clearView');
        const otherNode = createTestDOMTree(domModel, {
          nodeId: 3,
          nodeName: 'SPAN',
          children: [],
        });
        widget.node = otherNode;
        sinon.assert.notCalled(clearViewSpy);
      } finally {
        domTree.detach();
      }
    });

    it('selects node and highlights attribute in highlightNodeAttribute', async () => {
      const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
      sinon.stub(domModel, 'requestDocument').resolves(null);
      const {domTree} = setupDOMTreeWidget(target);

      try {
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'DIV',
          attributes: ['class', 'test-class'],
          children: [{nodeId: 2, nodeName: '#text', nodeValue: 'text'}],
        });

        domTree.rootDOMNode = rootNode;
        domTree.performUpdate();
        await waitForTreeUpdates();

        const devtoolsTree = domTree.contentElement.querySelector('devtools-tree');
        assert.exists(devtoolsTree?.shadowRoot);
        const widgetEl = devtoolsTree.shadowRoot.querySelector('devtools-widget');
        assert.exists(widgetEl);
        const widget = UI.Widget.Widget.get(widgetEl) as Elements.DOMTreeElementWidget.DOMTreeElementWidget;
        assert.exists(widget);
        const highlightSpy = sinon.spy(widget, 'highlightAttribute');

        domTree.highlightNodeAttribute(rootNode, 'class');
        assert.strictEqual(domTree.selectedDOMNode(), rootNode);
        await waitForTreeUpdates();
        sinon.assert.calledOnceWithExactly(highlightSpy, 'class');
      } finally {
        domTree.detach();
      }
    });

    it('handles maxRows truncation and clears on show all click', async () => {
      const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
      sinon.stub(domModel, 'requestDocument').resolves(null);
      const {domTree} = setupDOMTreeWidget(target);

      try {
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'DIV',
          children: [
            {nodeId: 2, nodeName: 'SPAN', children: [{nodeId: 3, nodeName: '#text', nodeValue: '1'}]},
            {nodeId: 4, nodeName: 'SPAN', children: [{nodeId: 5, nodeName: '#text', nodeValue: '2'}]},
            {nodeId: 6, nodeName: 'SPAN', children: [{nodeId: 7, nodeName: '#text', nodeValue: '3'}]},
          ],
        });

        domTree.rootDOMNode = rootNode;
        domTree.setNodeExpanded(rootNode, true);
        domTree.maxRows = 2;
        domTree.performUpdate();
        await waitForTreeUpdates();

        const disclosure = domTree.contentElement.querySelector('.elements-disclosure') as HTMLElement;
        assert.exists(disclosure);
        assert.isTrue(disclosure.classList.contains('elements-tree-truncated'));
        assert.strictEqual(disclosure.style.getPropertyValue('--max-rows'), '2');

        const showAllButton = domTree.contentElement.querySelector('.elements-tree-show-all') as HTMLElement;
        assert.exists(showAllButton);
        assert.include(showAllButton.textContent, 'Show all (3 lines)');

        showAllButton.click();
        assert.isUndefined(domTree.maxRows);

        await waitForTreeUpdates();
        assert.isNull(domTree.contentElement.querySelector('.elements-tree-show-all'));
        assert.isFalse(disclosure.classList.contains('elements-tree-truncated'));
      } finally {
        domTree.detach();
      }
    });

    it('recovers selection to next sibling, previous sibling, or parent when selected node is removed', async () => {
      const {domTree, domModel} = setupDOMTreeWidget(target);

      try {
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'DIV',
          children: [
            {nodeId: 2, nodeName: 'SPAN'},
            {nodeId: 3, nodeName: 'P'},
            {nodeId: 4, nodeName: 'A'},
          ],
        });

        domTree.rootDOMNode = rootNode;
        domTree.setNodeExpanded(rootNode, true);
        domTree.performUpdate();
        await waitForTreeUpdates();

        const [spanNode, pNode, aNode] = rootNode.children()!;

        // 1. Remove first child (SPAN) -> selects next sibling (P)
        domTree.selectDOMNode(spanNode);
        assert.strictEqual(domTree.selectedDOMNode(), spanNode);
        rootNode.childrenInternal = [pNode, aNode];
        pNode.previousSibling = null;
        domModel.dispatchEventToListeners(SDK.DOMModel.Events.NodeRemoved, {node: spanNode, parent: rootNode});
        assert.strictEqual(domTree.selectedDOMNode(), pNode);

        // 2. Remove last child (A) -> selects previous sibling (P)
        domTree.selectDOMNode(aNode);
        assert.strictEqual(domTree.selectedDOMNode(), aNode);
        rootNode.childrenInternal = [pNode];
        pNode.nextSibling = null;
        domModel.dispatchEventToListeners(SDK.DOMModel.Events.NodeRemoved, {node: aNode, parent: rootNode});
        assert.strictEqual(domTree.selectedDOMNode(), pNode);

        // 3. Remove only child (P) -> selects parent (DIV)
        rootNode.childrenInternal = [];
        domModel.dispatchEventToListeners(SDK.DOMModel.Events.NodeRemoved, {node: pNode, parent: rootNode});
        assert.strictEqual(domTree.selectedDOMNode(), rootNode);
      } finally {
        domTree.detach();
      }
    });

    it('validates and updates selected node when showComments is toggled off', async () => {
      const {domTree, domModel} = setupDOMTreeWidget(target);

      try {
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'DIV',
          children: [
            {nodeId: 2, nodeName: '#comment', nodeValue: 'test comment', nodeType: Node.COMMENT_NODE},
            {nodeId: 3, nodeName: 'SPAN'},
          ],
        });

        domTree.showComments = true;
        domTree.rootDOMNode = rootNode;
        domTree.setNodeExpanded(rootNode, true);
        domTree.performUpdate();
        await waitForTreeUpdates();

        const [commentNode, spanNode] = rootNode.children()!;
        domTree.selectDOMNode(commentNode);
        assert.strictEqual(domTree.selectedDOMNode(), commentNode);

        // Hiding comments should validate selection and fall back to next visible sibling (SPAN)
        domTree.showComments = false;
        assert.strictEqual(domTree.selectedDOMNode(), spanNode);
      } finally {
        domTree.detach();
      }
    });

    it('guards focusout during editAsHTML and stops click propagation on editor container', async () => {
      const {domTree, domModel} = setupDOMTreeWidget(target);

      try {
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'DIV',
        });
        sinon.stub(rootNode, 'getOuterHTML').resolves('<div>hello</div>');
        const setOuterHTMLStub = sinon.stub(rootNode, 'setOuterHTML').resolves();

        domTree.rootDOMNode = rootNode;
        domTree.performUpdate();
        await waitForTreeUpdates();

        await domTree.toggleEditAsHTML(rootNode, true);
        await waitForTreeUpdates();

        const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
        assert.exists(tree);
        const widgetEl = tree.shadowRoot?.querySelector('devtools-widget');
        assert.exists(widgetEl);
        const widget = UI.Widget.Widget.get(widgetEl) as Elements.DOMTreeElementWidget.DOMTreeElementWidget;
        assert.exists(widget);
        assert.isTrue(widget.isEditing);

        const editorContainer = widget.contentElement.querySelector('.elements-tree-editor') as HTMLElement;
        assert.exists(editorContainer);

        // 1. Click inside editorContainer does not bubble up
        const parentClickSpy = sinon.spy();
        widget.contentElement.addEventListener('click', parentClickSpy);
        editorContainer.dispatchEvent(new MouseEvent('click', {bubbles: true}));
        sinon.assert.notCalled(parentClickSpy);

        // 2. focusout with relatedTarget inside widget.contentElement should NOT commit edit
        const textEditor = editorContainer.querySelector('devtools-text-editor') as HTMLElement;
        assert.exists(textEditor);
        const cmContent = textEditor.shadowRoot?.querySelector('.cm-content') as HTMLElement;
        assert.exists(cmContent);
        cmContent.dispatchEvent(
            new FocusEvent('focusout', {bubbles: true, composed: true, relatedTarget: widget.contentElement}));
        assert.isTrue(widget.isEditing);
        sinon.assert.notCalled(setOuterHTMLStub);

        // 3. focusout with relatedTarget outside widget.contentElement SHOULD commit edit
        const outsideEl = document.createElement('div');
        cmContent.dispatchEvent(new FocusEvent('focusout', {bubbles: true, composed: true, relatedTarget: outsideEl}));
        assert.isFalse(widget.isEditing);
      } finally {
        domTree.detach();
      }
    });

    it('triggers showContextMenu on opening and closing tag right-click', async () => {
      const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
      sinon.stub(domModel, 'requestDocument').resolves(null);
      const {domTree} = setupDOMTreeWidget(target);

      try {
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'DIV',
          attributes: ['id', 'test'],
          children: [{
            nodeId: 2,
            nodeName: 'SPAN',
            children: [{nodeId: 3, nodeName: '#text', nodeValue: 'text'}],
          }],
        });

        domTree.rootDOMNode = rootNode;
        domTree.setNodeExpanded(rootNode, true);
        domTree.performUpdate();
        await waitForTreeUpdates();

        const showContextMenuStub = sinon.stub(domTree, 'showContextMenu').resolves(undefined);

        const devtoolsTree = domTree.contentElement.querySelector('devtools-tree');
        assert.exists(devtoolsTree?.shadowRoot);
        const widgetEls = Array.from(devtoolsTree.shadowRoot.querySelectorAll('devtools-widget'));
        const widgets = widgetEls.map(el => UI.Widget.Widget.get(el))
                            .filter((w): w is Elements.DOMTreeElementWidget.DOMTreeElementWidget =>
                                        w instanceof Elements.DOMTreeElementWidget.DOMTreeElementWidget);
        const openingWidget = widgets.find(w => w.node === rootNode && !w.isClosingTag);
        assert.exists(openingWidget);
        const closingWidget = widgets.find(w => w.node === rootNode && w.isClosingTag);
        assert.exists(closingWidget);

        // 1. Right-click opening tag li
        const openingLi = openingWidget.element.closest('li');
        assert.exists(openingLi);

        openingLi.dispatchEvent(new MouseEvent('contextmenu', {bubbles: true, composed: true}));
        sinon.assert.calledOnce(showContextMenuStub);
        assert.strictEqual(showContextMenuStub.firstCall.args[0], rootNode);
        assert.instanceOf(showContextMenuStub.firstCall.args[1], MouseEvent);

        // 2. Right-click closing tag li
        showContextMenuStub.resetHistory();
        const closingLi = closingWidget.element.closest('li');
        assert.exists(closingLi);

        closingLi.dispatchEvent(new MouseEvent('contextmenu', {bubbles: true, composed: true}));
        sinon.assert.calledOnce(showContextMenuStub);
        assert.strictEqual(showContextMenuStub.firstCall.args[0], rootNode);
        assert.instanceOf(showContextMenuStub.firstCall.args[1], MouseEvent);
      } finally {
        domTree.detach();
      }
    });
  });

  describe('removing nodes', () => {
    it('removes a hidden node only after unhiding it has completed', async () => {
      const testDomModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
      const rootNode = SDK.DOMModel.DOMNode.create(testDomModel, null, false, {
        nodeId: 1 as Protocol.DOM.NodeId,
        backendNodeId: 1 as Protocol.DOM.BackendNodeId,
        nodeType: Node.ELEMENT_NODE,
        nodeName: 'DIV',
        localName: 'div',
        nodeValue: '',
        childNodeCount: 1,
        children: [{
          nodeId: 2 as Protocol.DOM.NodeId,
          parentId: 1 as Protocol.DOM.NodeId,
          backendNodeId: 2 as Protocol.DOM.BackendNodeId,
          nodeType: Node.ELEMENT_NODE,
          nodeName: 'P',
          localName: 'p',
          nodeValue: '',
          childNodeCount: 0,
        }],
      }) as SDK.DOMModel.DOMNode;
      const node = rootNode.children()![0];

      const domTree = new Elements.DOMTreeWidget.DOMTreeWidget();
      try {
        domTree.rootDOMNode = rootNode;
        domTree.performUpdate();

        sinon.stub(node, 'isToggledToHidden').returns(true);
        let finishUnhiding!: () => void;
        sinon.stub(node, 'toggleHideElement').returns(new Promise<void>(resolve => {
          finishUnhiding = resolve;
        }));
        const removeNodeStub = sinon.stub(node, 'removeNode').resolves();

        const removal = domTree.removeNode(node);
        // The node must stay in the tree until it is visible again, so that an undo restores it in a
        // consistent state.
        sinon.assert.notCalled(removeNodeStub);

        finishUnhiding();
        await removal;

        sinon.assert.calledOnce(removeNodeStub);
      } finally {
        domTree.detach();
      }
    });
  });

  describe('screenshots', () => {
    function disableEditorCursor(root: Node|null): void {
      if (!root) {
        return;
      }
      if (root instanceof HTMLElement && root.tagName.toLowerCase() === 'devtools-text-editor') {
        if (root.shadowRoot) {
          const style = document.createElement('style');
          style.textContent = '.cm-cursorLayer { display: none !important; animation: none !important; }';
          root.shadowRoot.appendChild(style);
        }
      }
      if (root instanceof HTMLElement && root.shadowRoot) {
        disableEditorCursor(root.shadowRoot);
      }
      for (const child of root.childNodes) {
        disableEditorCursor(child);
      }
    }

    describe('expanding', () => {
      it('renders screenshot of deeply nested expanded tree', async () => {
        const {domTree, domModel} = setupDOMTreeWidget(target, {includeCommonStyles: true});
        try {
          const rootNode = createTestDOMTree(domModel, {
            nodeId: 1,
            nodeName: 'DIV',
            attributes: ['id', 'container', 'class', 'main-view'],
            children: [
              {
                nodeId: 2,
                nodeName: 'UL',
                attributes: ['class', 'item-list'],
                children: [
                  {
                    nodeId: 3,
                    nodeName: 'LI',
                    attributes: ['class', 'item active'],
                    children: [{
                      nodeId: 4,
                      nodeName: 'A',
                      attributes: ['href', '#section1'],
                      children: [{nodeId: 5, nodeName: '#text', nodeValue: 'First Link'}],
                    }],
                  },
                  {
                    nodeId: 6,
                    nodeName: 'LI',
                    attributes: ['class', 'item'],
                    children: [{
                      nodeId: 7,
                      nodeName: 'A',
                      attributes: ['href', '#section2'],
                      children: [{nodeId: 8, nodeName: '#text', nodeValue: 'Second Link'}],
                    }],
                  },
                ],
              },
            ],
          });
          domTree.rootDOMNode = rootNode;
          domTree.performUpdate();
          await waitForTreeUpdates();

          await domTree.expandRecursively(rootNode);

          await waitForTreeUpdates();

          await assertScreenshot('elements/dom_tree_widget_expanded_nested.png');
        } finally {
          domTree.detach();
        }
      });

      it('renders screenshot of expanded node with "Show all nodes" limit', async () => {
        const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
        sinon.stub(domModel, 'requestDocument').resolves(null);
        const {domTree} = setupDOMTreeWidget(target, {includeCommonStyles: true});

        try {
          const childNodes = Array.from({length: 10}, (_, i) => ({
                                                        nodeId: i + 2,
                                                        nodeName: 'SPAN',
                                                        attributes: ['id', `child-${i + 1}`],
                                                      }));
          const rootNode = createTestDOMTree(domModel, {
            nodeId: 1,
            nodeName: 'DIV',
            attributes: ['id', 'list-container'],
            children: childNodes,
          });

          domTree.setExpandedChildrenLimit(rootNode, 5);
          domTree.rootDOMNode = rootNode;
          domTree.performUpdate();
          await waitForTreeUpdates();

          domTree.setNodeExpanded(rootNode, true);
          domTree.performUpdate();

          await waitForTreeUpdates();

          await assertScreenshot('elements/dom_tree_widget_expand_all.png');
        } finally {
          domTree.detach();
        }
      });
    });

    describe('collapsing', () => {
      it('renders screenshot of collapsed root node with children', async () => {
        const {domTree, domModel} = setupDOMTreeWidget(target, {includeCommonStyles: true});
        try {
          const rootNode = createTestDOMTree(domModel, {
            nodeId: 1,
            nodeName: 'DIV',
            attributes: ['id', 'container', 'class', 'main-view'],
            children: [
              {nodeId: 2, nodeName: 'H1', children: [{nodeId: 3, nodeName: '#text', nodeValue: 'Title'}]},
              {nodeId: 4, nodeName: 'SPAN', children: [{nodeId: 5, nodeName: '#text', nodeValue: 'Description'}]},
            ],
          });
          domTree.rootDOMNode = rootNode;
          domTree.performUpdate();
          await waitForTreeUpdates();

          domTree.setNodeExpanded(rootNode, false);
          domTree.performUpdate();

          await waitForTreeUpdates();

          await assertScreenshot('elements/dom_tree_widget_collapsed_root.png');
        } finally {
          domTree.detach();
        }
      });

      it('renders screenshot of partially collapsed tree', async () => {
        const {domTree, domModel} = setupDOMTreeWidget(target, {includeCommonStyles: true});
        try {
          const rootNode = createTestDOMTree(domModel, {
            nodeId: 1,
            nodeName: 'DIV',
            attributes: ['id', 'app-root'],
            children: [
              {
                nodeId: 2,
                nodeName: 'HEADER',
                attributes: ['class', 'header-bar'],
                children: [
                  {nodeId: 3, nodeName: 'H1', children: [{nodeId: 4, nodeName: '#text', nodeValue: 'Site Header'}]},
                ],
              },
              {
                nodeId: 5,
                nodeName: 'MAIN',
                attributes: ['class', 'content-area'],
                children: [
                  {
                    nodeId: 6,
                    nodeName: 'P',
                    children: [{nodeId: 7, nodeName: '#text', nodeValue: 'Main content paragraph'}],
                  },
                ],
              },
              {
                nodeId: 8,
                nodeName: 'FOOTER',
                attributes: ['class', 'footer-bar'],
                children: [
                  {nodeId: 9, nodeName: 'SPAN', children: [{nodeId: 10, nodeName: '#text', nodeValue: 'Footer text'}]},
                ],
              },
            ],
          });
          const headerNode = rootNode.children()![0];
          const mainNode = rootNode.children()![1];
          const footerNode = rootNode.children()![2];

          domTree.rootDOMNode = rootNode;
          domTree.performUpdate();
          await waitForTreeUpdates();

          domTree.setNodeExpanded(rootNode, true);
          domTree.performUpdate();
          await waitForTreeUpdates();

          domTree.setNodeExpanded(headerNode, false);
          domTree.setNodeExpanded(mainNode, true);
          domTree.setNodeExpanded(footerNode, false);
          domTree.performUpdate();

          await waitForTreeUpdates();

          await assertScreenshot('elements/dom_tree_widget_partially_collapsed.png');
        } finally {
          domTree.detach();
        }
      });
    });

    describe('highlighting', () => {
      it('renders screenshot of selected element node', async () => {
        const {domTree, domModel} = setupDOMTreeWidget(target, {includeCommonStyles: true});
        try {
          const rootNode = createTestDOMTree(domModel, {
            nodeId: 1,
            nodeName: 'DIV',
            attributes: ['id', 'container', 'class', 'main-view'],
            children: [
              {nodeId: 2, nodeName: 'H1', children: [{nodeId: 3, nodeName: '#text', nodeValue: 'Title'}]},
            ],
          });
          domTree.rootDOMNode = rootNode;
          domTree.performUpdate();
          await waitForTreeUpdates();

          domTree.setNodeExpanded(rootNode, true);
          domTree.selectDOMNode(rootNode, true);
          domTree.performUpdate();

          await waitForTreeUpdates();

          await assertScreenshot('elements/dom_tree_widget_selected_node.png');
        } finally {
          domTree.detach();
        }
      });

      it('renders screenshot of search match highlighting', async () => {
        SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
        const {domTree, domModel} = setupDOMTreeWidget(target, {includeCommonStyles: true});
        try {
          const rootNode = createTestDOMTree(domModel, {
            nodeId: 1,
            nodeName: 'DIV',
            attributes: ['id', 'container'],
            children: [
              {nodeId: 2, nodeName: 'P', attributes: ['class', 'search-target']},
            ],
          });
          domTree.rootDOMNode = rootNode;
          domTree.performUpdate();
          await waitForTreeUpdates();

          domTree.setNodeExpanded(rootNode, true);
          domTree.performUpdate();
          await waitForTreeUpdates();

          const pNode = rootNode.children()![0];
          domTree.highlightMatch(pNode, 'search-target');
          domTree.performUpdate();
          await waitForTreeUpdates();

          await assertScreenshot('elements/dom_tree_widget_search_match.png');
        } finally {
          domTree.detach();
        }
      });

      it('renders screenshot of selected closing tag', async () => {
        const {domTree, domModel} = setupDOMTreeWidget(target, {includeCommonStyles: true});
        try {
          const rootNode = createTestDOMTree(domModel, {
            nodeId: 1,
            nodeName: 'DIV',
            attributes: ['id', 'container', 'class', 'main-view'],
            children: [
              {nodeId: 2, nodeName: 'H1', children: [{nodeId: 3, nodeName: '#text', nodeValue: 'Title'}]},
              {nodeId: 4, nodeName: 'SPAN', children: [{nodeId: 5, nodeName: '#text', nodeValue: 'Description'}]},
            ],
          });
          domTree.rootDOMNode = rootNode;
          domTree.performUpdate();
          await waitForTreeUpdates();

          domTree.setNodeExpanded(rootNode, true);
          domTree.performUpdate();
          await waitForTreeUpdates();

          domTree.selectDOMNode(rootNode, /* focus= */ true, /* isClosingTag= */ true);
          domTree.performUpdate();
          await waitForTreeUpdates();

          await assertScreenshot('elements/dom_tree_widget_selected_closing_tag.png');
        } finally {
          domTree.detach();
        }
      });

      it('renders screenshot of hovered opening tag', async () => {
        SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
        const {domTree, domModel} = setupDOMTreeWidget(target, {includeCommonStyles: true});
        try {
          const rootNode = createTestDOMTree(domModel, {
            nodeId: 1,
            nodeName: 'DIV',
            attributes: ['id', 'container', 'class', 'main-view'],
            children: [
              {nodeId: 2, nodeName: 'P', attributes: ['class', 'text']},
            ],
          });
          domTree.rootDOMNode = rootNode;
          domTree.performUpdate();
          await waitForTreeUpdates();

          domTree.setNodeExpanded(rootNode, true);
          domTree.performUpdate();
          await waitForTreeUpdates();

          domTree.setHoveredNode(rootNode, /* showInfo= */ true, /* isClosingTag= */ false);
          domTree.performUpdate();
          await waitForTreeUpdates();

          await assertScreenshot('elements/dom_tree_widget_hovered_opening_tag.png');
        } finally {
          domTree.detach();
        }
      });

      it('renders screenshot of hovered closing tag', async () => {
        SDK.TargetManager.TargetManager.instance().setScopeTarget(target);
        const {domTree, domModel} = setupDOMTreeWidget(target, {includeCommonStyles: true});
        try {
          const rootNode = createTestDOMTree(domModel, {
            nodeId: 1,
            nodeName: 'DIV',
            attributes: ['id', 'container', 'class', 'main-view'],
            children: [
              {nodeId: 2, nodeName: 'P', attributes: ['class', 'text']},
            ],
          });
          domTree.rootDOMNode = rootNode;
          domTree.performUpdate();
          await waitForTreeUpdates();

          domTree.setNodeExpanded(rootNode, true);
          domTree.performUpdate();
          await waitForTreeUpdates();

          domTree.setHoveredNode(rootNode, /* showInfo= */ true, /* isClosingTag= */ true);
          domTree.performUpdate();
          await waitForTreeUpdates();

          await assertScreenshot('elements/dom_tree_widget_hovered_closing_tag.png');
        } finally {
          domTree.detach();
        }
      });
    });

    describe('editing', () => {
      function cancelActiveEditing(domTree: Elements.DOMTreeWidget.DOMTreeWidget): void {
        const tree = domTree.contentElement.querySelector('devtools-tree');
        if (!tree) {
          return;
        }
        for (const el of tree.getInternalTreeOutlineForTest().contentElement.querySelectorAll('devtools-widget')) {
          const widget = UI.Widget.Widget.get(el) as Elements.DOMTreeElementWidget.DOMTreeElementWidget | undefined;
          widget?.editing?.cancel();
        }
      }

      it('renders screenshot of in-place attribute editing', async () => {
        const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
        sinon.stub(domModel, 'requestDocument').resolves(null);
        const {domTree} = setupDOMTreeWidget(target, {includeCommonStyles: true});

        try {
          const rootNode = createTestDOMTree(domModel, {
            nodeId: 1,
            nodeName: 'DIV',
            attributes: ['id', 'test-div', 'class', 'main'],
            children: [],
          });
          domTree.rootDOMNode = rootNode;
          domTree.performUpdate();
          await waitForTreeUpdates();

          domTree.selectDOMNode(rootNode);
          await waitForTreeUpdates();

          domTree.startEditing(rootNode);
          await waitForTreeUpdates();

          await assertScreenshot('elements/dom_tree_widget_editing_attribute.png');
        } finally {
          cancelActiveEditing(domTree);
          domTree.detach();
        }
      });

      it('renders screenshot of multiline Edit as HTML', async () => {
        const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
        sinon.stub(domModel, 'requestDocument').resolves(null);
        const {domTree} = setupDOMTreeWidget(target, {includeCommonStyles: true});

        try {
          const rootNode = createTestDOMTree(domModel, {
            nodeId: 1,
            nodeName: 'DIV',
            attributes: ['id', 'html-edit-div', 'class', 'container'],
            children: [
              {
                nodeId: 2,
                nodeName: 'HEADER',
                children: [
                  {
                    nodeId: 3,
                    nodeName: 'H1',
                    children: [{nodeId: 4, nodeName: '#text', nodeValue: 'Title'}],
                  },
                ],
              },
              {
                nodeId: 5,
                nodeName: 'P',
                children: [{nodeId: 6, nodeName: '#text', nodeValue: 'Some content'}],
              },
            ],
          });
          sinon.stub(rootNode, 'getOuterHTML')
              .resolves(
                  '<div id="html-edit-div" class="container">\n  <header>\n    <h1>Title</h1>\n  </header>\n  <p>Some content</p>\n</div>');

          domTree.rootDOMNode = rootNode;
          domTree.performUpdate();
          await waitForTreeUpdates();

          domTree.toggleEditAsHTML(rootNode);
          await waitForTreeUpdates();
          disableEditorCursor(domTree.contentElement);

          await assertScreenshot('elements/dom_tree_widget_edit_as_html.png');
        } finally {
          domTree.multilineEditing()?.cancel();
          domTree.detach();
        }
      });

      it('renders screenshot of adding new attribute', async () => {
        const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
        sinon.stub(domModel, 'requestDocument').resolves(null);
        const {domTree} = setupDOMTreeWidget(target, {includeCommonStyles: true});

        try {
          const rootNode = createTestDOMTree(domModel, {
            nodeId: 1,
            nodeName: 'DIV',
            attributes: [],
            children: [],
          });
          domTree.rootDOMNode = rootNode;
          domTree.performUpdate();
          await waitForTreeUpdates();

          domTree.selectNodeAfterEdit(false, null, rootNode, 'forward');
          await waitForTreeUpdates();

          await assertScreenshot('elements/dom_tree_widget_editing_new_attribute.png');
        } finally {
          cancelActiveEditing(domTree);
          domTree.detach();
        }
      });

      it('renders screenshot of in-place text node editing', async () => {
        const domModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
        sinon.stub(domModel, 'requestDocument').resolves(null);
        const {domTree} = setupDOMTreeWidget(target, {includeCommonStyles: true});

        try {
          const rootNode = createTestDOMTree(domModel, {
            nodeId: 1,
            nodeName: 'DIV',
            children: [
              {nodeId: 2, nodeName: '#text', nodeValue: 'Editable text content', nodeType: Node.TEXT_NODE},
            ],
          });
          const textNode = rootNode.children()![0];
          domTree.rootDOMNode = rootNode;
          domTree.performUpdate();
          await waitForTreeUpdates();

          domTree.setNodeExpanded(rootNode, true);
          domTree.performUpdate();
          await waitForTreeUpdates();

          domTree.selectDOMNode(textNode);
          await waitForTreeUpdates();

          domTree.startEditing(rootNode);
          await waitForTreeUpdates();

          await assertScreenshot('elements/dom_tree_widget_editing_text_node.png');
        } finally {
          cancelActiveEditing(domTree);
          domTree.detach();
        }
      });
    });
  });

  describe('DOM change tracking', () => {
    let tracker: ChangeTracker.ChangeTracker.ChangeTracker;
    let domTree: Elements.DOMTreeWidget.DOMTreeWidget;
    let rootNode: SDK.DOMModel.DOMNode;
    let childNode1: SDK.DOMModel.DOMNode;
    let childNode2: SDK.DOMModel.DOMNode;

    beforeEach(() => {
      updateHostConfig({
        devToolsComments: {
          enabled: true,
        },
      });
      universe.commentManager.setAgentAttached(true);
      tracker = universe.changeTracker;
      const testDomModel = target.model(SDK.DOMModel.DOMModel) as SDK.DOMModel.DOMModel;
      rootNode = SDK.DOMModel.DOMNode.create(testDomModel, null, false, {
        nodeId: 1 as Protocol.DOM.NodeId,
        backendNodeId: 1 as Protocol.DOM.BackendNodeId,
        nodeType: Node.ELEMENT_NODE,
        nodeName: 'DIV',
        localName: 'div',
        nodeValue: '',
        childNodeCount: 2,
        children: [
          {
            nodeId: 2 as Protocol.DOM.NodeId,
            parentId: 1 as Protocol.DOM.NodeId,
            backendNodeId: 2 as Protocol.DOM.BackendNodeId,
            nodeType: Node.ELEMENT_NODE,
            nodeName: 'P',
            localName: 'p',
            nodeValue: '',
            childNodeCount: 0,
          },
          {
            nodeId: 3 as Protocol.DOM.NodeId,
            parentId: 1 as Protocol.DOM.NodeId,
            backendNodeId: 3 as Protocol.DOM.BackendNodeId,
            nodeType: Node.ELEMENT_NODE,
            nodeName: 'SPAN',
            localName: 'span',
            nodeValue: '',
            childNodeCount: 0,
          },
        ],
      }) as SDK.DOMModel.DOMNode;
      childNode1 = rootNode.children()![0];
      childNode2 = rootNode.children()![1];

      domTree = new Elements.DOMTreeWidget.DOMTreeWidget(undefined, [tracker]);
      domTree.omitRootDOMNode = true;
      domTree.rootDOMNode = rootNode;
      domTree.performUpdate();
    });

    afterEach(() => {
      domTree.detach();
    });

    /**
     * `ChangeTracker` records changes on comment threads in `CommentManager`.
     */
    function lastChangeBackendNodeId(): number|undefined {
      return universe.commentManager.getCommentThreads().at(-1)?.anchor.node?.backendNodeId;
    }

    function lastChange(): string|undefined {
      return universe.commentManager.getCommentThreads().at(-1)?.comments[0]?.text;
    }

    it('records a change when removeNode is called', async () => {
      sinon.stub(childNode1, 'removeNode').callsFake(async callback => {
        callback?.(null);
      });
      await domTree.removeNode(childNode1);

      assert.strictEqual(lastChange(), 'Removed node <p>');
      assert.strictEqual(lastChangeBackendNodeId(), 2);
    });

    it('does not record a change when removeNode fails with an error', async () => {
      sinon.stub(childNode1, 'removeNode').callsFake(async callback => {
        callback?.('Could not remove node');
      });
      await domTree.removeNode(childNode1);

      assert.isUndefined(lastChange());
    });

    it('unhides hidden node before removal without emitting a visibility change', async () => {
      sinon.stub(childNode1, 'isToggledToHidden').returns(true);
      const toggleHideStub = sinon.stub(childNode1, 'toggleHideElement').resolves();
      sinon.stub(childNode1, 'removeNode').callsFake(async callback => {
        callback?.(null);
      });
      await domTree.removeNode(childNode1);

      sinon.assert.calledOnce(toggleHideStub);
      const threads = universe.commentManager.getCommentThreads();
      assert.lengthOf(threads, 1);
      assert.strictEqual(threads[0].comments[0].text, 'Removed node <p>');
    });

    it('records a change when duplicateNode is called', async () => {
      const duplicatedNode = SDK.DOMModel.DOMNode.create(childNode1.domModel(), null, false, {
        nodeId: 4 as Protocol.DOM.NodeId,
        parentId: 1 as Protocol.DOM.NodeId,
        backendNodeId: 4 as Protocol.DOM.BackendNodeId,
        nodeType: Node.ELEMENT_NODE,
        nodeName: 'P',
        localName: 'p',
        nodeValue: '',
        childNodeCount: 0,
      });
      const duplicate = sinon.stub(childNode1, 'duplicate').resolves({error: null, node: duplicatedNode});
      domTree.duplicateNode(childNode1);
      // `duplicateNode` handles the result in a `then` callback of the promise returned by `duplicate`.
      await duplicate.firstCall.returnValue;

      assert.strictEqual(lastChange(), 'Duplicated node <p>');
      assert.strictEqual(lastChangeBackendNodeId(), 4);
    });

    it('does not record a change when duplicateNode fails with an error', async () => {
      const duplicate = sinon.stub(childNode1, 'duplicate').resolves({error: 'Error duplicating node', node: null});
      domTree.duplicateNode(childNode1);
      // `duplicateNode` handles the result in a `then` callback of the promise returned by `duplicate`.
      await duplicate.firstCall.returnValue;

      assert.isUndefined(lastChange());
    });

    it('does not record a change when duplicateNode resolves with a null node', async () => {
      const duplicate = sinon.stub(childNode1, 'duplicate').resolves({error: null, node: null});
      domTree.duplicateNode(childNode1);
      // `duplicateNode` handles the result in a `then` callback of the promise returned by `duplicate`.
      await duplicate.firstCall.returnValue;

      assert.isUndefined(lastChange());
    });

    it('records a change when pasteNode is called with copied node', () => {
      const clonedNode = SDK.DOMModel.DOMNode.create(childNode1.domModel(), null, false, {
        nodeId: 4 as Protocol.DOM.NodeId,
        parentId: 3 as Protocol.DOM.NodeId,
        backendNodeId: 4 as Protocol.DOM.BackendNodeId,
        nodeType: Node.ELEMENT_NODE,
        nodeName: 'P',
        localName: 'p',
        nodeValue: '',
        childNodeCount: 0,
      });
      sinon.stub(childNode1, 'copyTo').callsFake((_targetNode, _anchorNode, callback) => {
        callback?.(null, clonedNode);
      });
      domTree.setClipboardData({node: childNode1, isCut: false});

      domTree.pasteNode(childNode2);

      assert.strictEqual(lastChange(), 'Pasted node <p>');
      assert.strictEqual(lastChangeBackendNodeId(), 4);
    });

    it('does not record a change when pasteNode copyTo fails with an error', () => {
      sinon.stub(childNode1, 'copyTo').callsFake((_targetNode, _anchorNode, callback) => {
        callback?.('Error copying node', null);
      });
      domTree.setClipboardData({node: childNode1, isCut: false});

      domTree.pasteNode(childNode2);

      assert.isUndefined(lastChange());
    });

    it('does not record a change when pasteNode copyTo yields a null node', () => {
      sinon.stub(childNode1, 'copyTo').callsFake((_targetNode, _anchorNode, callback) => {
        callback?.(null, null);
      });
      domTree.setClipboardData({node: childNode1, isCut: false});

      domTree.pasteNode(childNode2);

      assert.isUndefined(lastChange());
    });

    it('records a change when pasteNode is called with cut node', () => {
      sinon.stub(childNode1, 'moveTo').callsFake((_targetNode, _anchorNode, callback) => {
        callback?.(null, childNode1);
      });
      domTree.setClipboardData({node: childNode1, isCut: true});

      domTree.pasteNode(childNode2);

      assert.strictEqual(lastChange(), 'Pasted (moved) node <p>');
      assert.strictEqual(lastChangeBackendNodeId(), 2);
    });

    it('does not record a change when pasteNode with cut node fails with an error', () => {
      sinon.stub(childNode1, 'moveTo').callsFake((_targetNode, _anchorNode, callback) => {
        callback?.('Error moving node', null);
      });
      domTree.setClipboardData({node: childNode1, isCut: true});

      domTree.pasteNode(childNode2);

      assert.isUndefined(lastChange());
    });

    it('does not record a change when pasteNode with cut node yields a null node', () => {
      sinon.stub(childNode1, 'moveTo').callsFake((_targetNode, _anchorNode, callback) => {
        callback?.(null, null);
      });
      domTree.setClipboardData({node: childNode1, isCut: true});

      domTree.pasteNode(childNode2);

      assert.isUndefined(lastChange());
    });

    it('records a change when reordering nodes with Ctrl+Up and Ctrl+Down', () => {
      sinon.stub(childNode2, 'moveTo').callsFake((_targetNode, _anchorNode, callback) => {
        callback?.(null, childNode2);
      });
      domTree.selectDOMNode(childNode2);

      const isMac = Host.Platform.isMac();
      const upEvent = new KeyboardEvent('keydown', {key: 'ArrowUp', ctrlKey: !isMac, metaKey: isMac, bubbles: true});
      domTree.onKeyDown(upEvent);

      assert.strictEqual(lastChange(), 'Moved node <span> up');
      assert.strictEqual(lastChangeBackendNodeId(), 3);

      sinon.stub(childNode1, 'moveTo').callsFake((_targetNode, _anchorNode, callback) => {
        callback?.(null, childNode1);
      });
      domTree.selectDOMNode(childNode1);

      const downEvent =
          new KeyboardEvent('keydown', {key: 'ArrowDown', ctrlKey: !isMac, metaKey: isMac, bubbles: true});
      domTree.onKeyDown(downEvent);

      assert.strictEqual(lastChange(), 'Moved node <p> down');
      assert.strictEqual(lastChangeBackendNodeId(), 2);
    });

    it('does not record a change when reordering nodes fails with an error', () => {
      sinon.stub(childNode2, 'moveTo').callsFake((_targetNode, _anchorNode, callback) => {
        callback?.('Error moving node', null);
      });
      domTree.selectDOMNode(childNode2);

      const isMac = Host.Platform.isMac();
      const upEvent = new KeyboardEvent('keydown', {key: 'ArrowUp', ctrlKey: !isMac, metaKey: isMac, bubbles: true});
      domTree.onKeyDown(upEvent);

      assert.isUndefined(lastChange());
    });

    it('does not record a change when reordering nodes yields a null node', () => {
      sinon.stub(childNode2, 'moveTo').callsFake((_targetNode, _anchorNode, callback) => {
        callback?.(null, null);
      });
      domTree.selectDOMNode(childNode2);

      const isMac = Host.Platform.isMac();
      const upEvent = new KeyboardEvent('keydown', {key: 'ArrowUp', ctrlKey: !isMac, metaKey: isMac, bubbles: true});
      domTree.onKeyDown(upEvent);

      assert.isUndefined(lastChange());
    });

    it('records a change when drag and drop moves a node', () => {
      sinon.stub(childNode1, 'moveTo').callsFake((_targetNode, _anchorNode, callback) => {
        callback?.(null, childNode1);
      });

      domTree.moveNode(childNode1, childNode2, /* isClosingTag= */ false);

      assert.strictEqual(lastChange(), 'Moved node <p> via drag and drop');
      assert.strictEqual(lastChangeBackendNodeId(), 2);
    });

    it('does not record a change when drag and drop move fails with an error', () => {
      sinon.stub(childNode1, 'moveTo').callsFake((_targetNode, _anchorNode, callback) => {
        callback?.('Error moving node', null);
      });

      domTree.moveNode(childNode1, childNode2, /* isClosingTag= */ false);

      assert.isUndefined(lastChange());
    });

    it('does not record a change when drag and drop move yields a null node', () => {
      sinon.stub(childNode1, 'moveTo').callsFake((_targetNode, _anchorNode, callback) => {
        callback?.(null, null);
      });

      domTree.moveNode(childNode1, childNode2, /* isClosingTag= */ false);

      assert.isUndefined(lastChange());
    });

    it('records a change when toggleHideElement is called', async () => {
      sinon.stub(childNode1, 'toggleHideElement').resolves();
      sinon.stub(childNode1, 'isToggledToHidden').onFirstCall().returns(false).onSecondCall().returns(true);

      await domTree.toggleHideElement(childNode1);

      assert.strictEqual(lastChange(), 'Hid element <p>');
      assert.strictEqual(lastChangeBackendNodeId(), 2);
    });

    it('does not record a change when toggleHideElement fails to change hidden state', async () => {
      sinon.stub(childNode1, 'toggleHideElement').resolves();
      sinon.stub(childNode1, 'isToggledToHidden').returns(false);

      await domTree.toggleHideElement(childNode1);

      assert.isUndefined(lastChange());
    });

    it('ignores late requestDocument resolution for a DOMModel that was removed via modelRemoved', async () => {
      const {domTree, domModel: primaryDomModel} = setupDOMTreeWidget(target);
      const prerenderTarget = createTarget({type: SDK.Target.Type.FRAME, subtype: 'prerender'});
      const prerenderDomModel = prerenderTarget.model(SDK.DOMModel.DOMModel)!;

      try {
        const primaryDoc = createTestDOMTree(primaryDomModel, {
                             nodeId: 1,
                             nodeType: Node.DOCUMENT_NODE,
                             nodeName: '#document',
                             children: [{nodeId: 2, nodeName: 'HTML'}],
                           }) as SDK.DOMModel.DOMDocument;
        const prerenderDoc = createTestDOMTree(prerenderDomModel, {
                               nodeId: 10,
                               nodeType: Node.DOCUMENT_NODE,
                               nodeName: '#document',
                               children: [{nodeId: 11, nodeName: 'HTML'}],
                             }) as SDK.DOMModel.DOMDocument;

        let resolvePrerenderDocument!: (doc: SDK.DOMModel.DOMDocument|null) => void;
        const prerenderExistingDocStub = sinon.stub(prerenderDomModel, 'existingDocument').returns(null);
        sinon.stub(prerenderDomModel, 'requestDocument').returns(new Promise(resolve => {
          resolvePrerenderDocument = resolve;
        }));

        sinon.stub(primaryDomModel, 'existingDocument').returns(primaryDoc);

        // Wire prerenderDomModel and then remove it before its requestDocument() resolves.
        domTree.modelAdded(prerenderDomModel);
        domTree.modelRemoved(prerenderDomModel);

        // Wire primaryDomModel which sets rootDOMNode to primaryDoc.
        domTree.modelAdded(primaryDomModel);
        assert.strictEqual(domTree.rootDOMNode, primaryDoc);

        const onDocumentUpdatedSpy = sinon.spy(domTree, 'onDocumentUpdated');

        // Resolve the stale prerender requestDocument() promise.
        resolvePrerenderDocument(prerenderDoc);
        await new Promise<void>(resolve => queueMicrotask(resolve));

        // Ensure rootDOMNode remains primaryDoc and onDocumentUpdated was not called for prerenderDomModel.
        assert.strictEqual(domTree.rootDOMNode, primaryDoc);
        sinon.assert.notCalled(onDocumentUpdatedSpy);

        // Removing the active primaryDomModel clears rootDOMNode.
        domTree.modelRemoved(primaryDomModel);
        assert.isNull(domTree.rootDOMNode);

        // Manually switching to prerenderDomModel (e.g. via target selector) renders prerenderDoc.
        prerenderExistingDocStub.returns(prerenderDoc);
        domTree.modelAdded(prerenderDomModel);
        assert.strictEqual(domTree.rootDOMNode, prerenderDoc);
      } finally {
        domTree.detach();
        prerenderTarget.dispose('test cleanup');
      }
    });
  });

  it('preserves syntax highlighting colors when a tree element is selected and focused',
     async () => {
       const {domTree, domModel} = setupDOMTreeWidget(target, {includeCommonStyles: true});
       try {
         const rootNode = createTestDOMTree(domModel, {
           nodeId: 1,
           nodeName: 'DIV',
           children: [{nodeId: 2, nodeName: 'SPAN', attributes: ['id', 'main', 'class', 'container']}],
         });
         const childNode = rootNode.children()![0];
         domTree.rootDOMNode = rootNode;
         domTree.selectEnabled = true;
         domTree.setNodeExpanded(rootNode, true);
         domTree.performUpdate();
         await waitForTreeUpdates();

         const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree')!;
         const internalTree = tree.getInternalTreeOutlineForTest();
         const initialChildElement = internalTree.rootElement().children()[0].children()[0];
         assert.exists(initialChildElement);
         assert.isFalse(initialChildElement.selected);

         const initialTagEl = initialChildElement.listItemElement.querySelector('.webkit-html-tag-name')!;
         const initialAttrNameEl = initialChildElement.listItemElement.querySelector('.webkit-html-attribute-name')!;
         const initialAttrValueEl = initialChildElement.listItemElement.querySelector('.webkit-html-attribute-value')!;
         const unselectedTagColor = window.getComputedStyle(initialTagEl).color;
         const unselectedAttrNameColor = window.getComputedStyle(initialAttrNameEl).color;
         const unselectedAttrValueColor = window.getComputedStyle(initialAttrValueEl).color;

         // Select and focus the child tree element.
         domTree.selectDOMNode(childNode, /* focus= */ true);
         await waitForTreeUpdates();

         const selectedChildElement = internalTree.rootElement().children()[0].children()[0];
         selectedChildElement.listItemElement.focus();
         assert.isTrue(selectedChildElement.selected);
         assert.strictEqual(tree.shadowRoot?.activeElement, selectedChildElement.listItemElement);

         const tagNameEl = selectedChildElement.listItemElement.querySelector('.webkit-html-tag-name')!;
         const attrNameEl = selectedChildElement.listItemElement.querySelector('.webkit-html-attribute-name')!;
         const attrValueEl = selectedChildElement.listItemElement.querySelector('.webkit-html-attribute-value')!;

         // Syntax highlighting token colors must remain unchanged when selected and focused.
         assert.strictEqual(window.getComputedStyle(tagNameEl).color, unselectedTagColor);
         assert.strictEqual(window.getComputedStyle(attrNameEl).color, unselectedAttrNameColor);
         assert.strictEqual(window.getComputedStyle(attrValueEl).color, unselectedAttrValueColor);
       } finally {
         domTree.detach();
       }
     });

  it('sets data-backend-node-id and data-target-id on tree item li elements', async () => {
    const {domTree, domModel} = setupDOMTreeWidget(target);
    try {
      const rootNode = createTestDOMTree(domModel, {
        nodeId: 1,
        backendNodeId: 101,
        nodeName: 'DIV',
        children: [{nodeId: 2, backendNodeId: 202, nodeName: 'SPAN'}],
      });
      domTree.rootDOMNode = rootNode;
      domTree.setNodeExpanded(rootNode, true);
      domTree.performUpdate();
      await waitForTreeUpdates();

      const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree')!;
      const internalTree = tree.getInternalTreeOutlineForTest();
      const rootTreeElement = internalTree.rootElement().children()[0];
      const childTreeElement = rootTreeElement.children()[0];
      const closingTagTreeElement = rootTreeElement.children()[1];

      assert.strictEqual(rootTreeElement.listItemElement.getAttribute('data-backend-node-id'), '101');
      assert.strictEqual(rootTreeElement.listItemElement.getAttribute('data-target-id'), target.id());

      assert.strictEqual(childTreeElement.listItemElement.getAttribute('data-backend-node-id'), '202');
      assert.strictEqual(childTreeElement.listItemElement.getAttribute('data-target-id'), target.id());

      assert.strictEqual(closingTagTreeElement.listItemElement.getAttribute('data-backend-node-id'), '101');
      assert.strictEqual(closingTagTreeElement.listItemElement.getAttribute('data-target-id'), target.id());
    } finally {
      domTree.detach();
    }
  });

  it('copies matched CSS declarations for a DOMNode via copyStyles', async () => {
    const {domTree, domModel} = setupDOMTreeWidget(target);
    try {
      const rootNode = createTestDOMTree(domModel, {nodeId: 1, nodeName: 'DIV'});
      const mockStyle = {
        leadingProperties: () =>
            [{
              name: 'display',
              value: 'block',
              parsedOk: true,
              disabled: false,
              implicit: false,
              activeInStyle: () => true,
            },
             {name: 'color', value: 'red', parsedOk: true, disabled: false, implicit: false, activeInStyle: () => true},
             {name: 'margin', value: '0px', parsedOk: true, disabled: true, implicit: false, activeInStyle: () => true},
      ],
        parentRule: {isUserAgent: () => false},
      };
      sinon.stub(domModel.cssModel(), 'cachedMatchedCascadeForNode').resolves({
        nodeStyles: () => [mockStyle],
        isInherited: () => false,
        propertyState: () => SDK.CSSMatchedStyles.PropertyState.ACTIVE,
      } as unknown as SDK.CSSMatchedStyles.CSSMatchedStyles);
      const copySpy = sinon.spy(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'copyText');

      await domTree.copyStyles(rootNode);

      sinon.assert.calledOnceWithExactly(copySpy, '    display: block;\n    color: red;');
    } finally {
      domTree.detach();
    }
  });

  it('copies only active, non-UA, inheritable styles from a real matched styles cascade', async () => {
    // Mirrors legacy elements/copy-styles.
    const connection = new MockCDPConnection();
    const cdpTarget = createTarget({connection});
    const {domTree, domModel} = setupDOMTreeWidget(cdpTarget);
    try {
      const cssModel = domModel.cssModel();
      const bodyNode = createTestDOMTree(domModel, {
        nodeId: 1,
        nodeName: 'BODY',
        children: [
          {nodeId: 2, nodeName: 'DIV', attributes: ['style', 'padding: 5px']},
          {nodeId: 3, nodeName: 'BUTTON'},
          {nodeId: 4, nodeName: 'BUTTON', attributes: ['style', 'color: green']},
        ],
      });
      const [divNode, redButtonNode, greenButtonNode] = bodyNode.children()!;
      const UA = Protocol.CSS.StyleSheetOrigin.UserAgent;
      const uaBody = ruleMatch('body', {display: 'block', margin: '8px'}, {origin: UA});
      const authorBody = ruleMatch('body', {border: '1px solid black', 'font-weight': 'bold'});
      const uaDiv = ruleMatch('div', {display: 'block'}, {origin: UA});
      const uaButton =
          ruleMatch('button', {display: 'inline-block', 'font-weight': '400', color: 'buttontext'}, {origin: UA});
      const authorButton = ruleMatch('button', {color: 'red'});
      const inheritedFromBody = () => [{matchedCSSRules: [uaBody, authorBody]}];

      const cascades = new Map<SDK.DOMModel.DOMNode, SDK.CSSMatchedStyles.CSSMatchedStyles>([
        [
          bodyNode,
          await getMatchedStyles({connection, cssModel, node: bodyNode, matchedPayload: [uaBody, authorBody]}),
        ],
        [
          divNode,
          await getMatchedStyles({
            connection,
            cssModel,
            node: divNode,
            inlinePayload: createCSSStyle([{name: 'padding', value: '5px'}]),
            matchedPayload: [uaDiv],
            inheritedPayload: inheritedFromBody(),
          }),
        ],
        [
          redButtonNode,
          await getMatchedStyles({
            connection,
            cssModel,
            node: redButtonNode,
            matchedPayload: [uaButton, authorButton],
            inheritedPayload: inheritedFromBody(),
          }),
        ],
        [
          greenButtonNode,
          await getMatchedStyles({
            connection,
            cssModel,
            node: greenButtonNode,
            inlinePayload: createCSSStyle([{name: 'color', value: 'green'}]),
            matchedPayload: [uaButton, authorButton],
            inheritedPayload: inheritedFromBody(),
          }),
        ],
      ]);
      sinon.stub(cssModel, 'cachedMatchedCascadeForNode').callsFake(async node => cascades.get(node) ?? null);
      const copyStub = sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'copyText');

      const copied: string[] = [];
      for (const node of [bodyNode, divNode, redButtonNode, greenButtonNode]) {
        copyStub.resetHistory();
        await domTree.copyStyles(node);
        sinon.assert.calledOnce(copyStub);
        copied.push(copyStub.firstCall.args[0] as string);
      }

      assert.deepEqual(copied, [
        // UA display/margin are dropped.
        '    border: 1px solid black;\n    font-weight: bold;',
        // Inherited non-inheritable border is dropped; inherited font-weight is kept before own styles.
        '    font-weight: bold;\n    padding: 5px;',
        // Inherited font-weight is overloaded by the UA button rule, UA properties are dropped.
        '    color: red;',
        // The author rule color is overloaded by the inline style.
        '    color: green;',
      ]);
    } finally {
      domTree.detach();
    }
  });

  it('hides and shows HTML comment DOMNodes when toggling show-html-comments setting', async () => {
    const setting =
        Common.Settings.Settings.instance().resolve(SettingsUI.ElementsSettings.showHTMLCommentsSettingDescriptor);
    setting.set(true);
    const {domTree, domModel} = setupDOMTreeWidget(target);
    try {
      const rootNode = createTestDOMTree(domModel, {
        nodeId: 1,
        nodeName: 'DIV',
        children: [
          {nodeId: 2, nodeName: '#comment', nodeType: Node.COMMENT_NODE, nodeValue: ' hidden comment '},
          {nodeId: 3, nodeName: 'SPAN'},
        ],
      });
      domTree.rootDOMNode = rootNode;
      domTree.setNodeExpanded(rootNode, true);
      domTree.performUpdate();
      await waitForTreeUpdates();

      const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
      assert.exists(tree);
      const rootChildCount = (): number =>
          tree.getInternalTreeOutlineForTest().rootElement().children()[0].children().length;

      // comment + span + closing tag
      assert.strictEqual(rootChildCount(), 3);

      setting.set(false);
      await waitForTreeUpdates();
      assert.strictEqual(rootChildCount(), 2);

      setting.set(true);
      await waitForTreeUpdates();
      assert.strictEqual(rootChildCount(), 3);
    } finally {
      setting.set(true);
      domTree.detach();
    }
  });

  it('paginates children via expandedChildrenLimit and expands all children via expandAllChildren', async () => {
    const {domTree, domModel} = setupDOMTreeWidget(target);
    try {
      const children = Array.from({length: 8}, (_, i) => ({nodeId: i + 2, nodeName: 'SPAN'}));
      const rootNode = createTestDOMTree(domModel, {nodeId: 1, nodeName: 'DIV', children});
      domTree.rootDOMNode = rootNode;
      domTree.setExpandedChildrenLimit(rootNode, 3);
      domTree.setNodeExpanded(rootNode, true);
      domTree.performUpdate();
      await waitForTreeUpdates();

      const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
      assert.exists(tree);
      const rootChildCount = (): number =>
          tree.getInternalTreeOutlineForTest().rootElement().children()[0].children().length;

      assert.strictEqual(domTree.expandedChildrenLimit(rootNode), 3);
      assert.exists(tree.shadowRoot?.querySelector('.elements-tree-expand-all'));
      // 3 children + expand-all item + closing tag
      assert.strictEqual(rootChildCount(), 5);

      domTree.expandAllChildren(rootNode);
      await waitForTreeUpdates();
      assert.isAtLeast(domTree.expandedChildrenLimit(rootNode), 8);
      assert.isNull(tree.shadowRoot?.querySelector('.elements-tree-expand-all'));
      // 8 children + closing tag
      assert.strictEqual(rootChildCount(), 9);
    } finally {
      domTree.detach();
    }
  });

  it('toggles hide-marker and injects visibility: hidden rule via toggleHideElement', async () => {
    const {domTree, domModel} = setupDOMTreeWidget(target);
    try {
      const rootNode = createTestDOMTree(domModel, {
        nodeId: 1,
        nodeName: 'DIV',
        children: [{nodeId: 2, nodeName: 'P'}],
      });
      domTree.rootDOMNode = rootNode;
      const pNode = rootNode.children()![0];
      const callFunctionStub = sinon.stub().resolves({});
      sinon.stub(pNode, 'resolveToObject').resolves({
        callFunction: callFunctionStub,
        release: sinon.stub(),
      } as unknown as SDK.RemoteObject.RemoteObject);

      assert.isFalse(domTree.isToggledToHidden(pNode));
      await domTree.toggleHideElement(pNode);

      assert.isTrue(domTree.isToggledToHidden(pNode));
      assert.isTrue(pNode.marker('hidden-marker'));
      sinon.assert.calledOnce(callFunctionStub);
      assert.include(callFunctionStub.firstCall.args[0].toString(), 'visibility: hidden');
      assert.deepEqual(callFunctionStub.firstCall.args[1], [{value: null}, {value: true}]);

      await domTree.toggleHideElement(pNode);
      assert.isFalse(domTree.isToggledToHidden(pNode));
    } finally {
      domTree.detach();
    }
  });

  it('updates text node when CharacterDataModified event fires', async () => {
    const {domTree, domModel} = setupDOMTreeWidget(target);
    try {
      const rootNode = createTestDOMTree(domModel, {
        nodeId: 1,
        nodeName: 'DIV',
        children: [{nodeId: 2, nodeName: '#text', nodeValue: 'initial text'}],
      });
      domTree.rootDOMNode = rootNode;
      domTree.setNodeExpanded(rootNode, true);
      domTree.performUpdate();
      await waitForTreeUpdates();

      // A single text child is rendered inline in the parent's widget.
      const rootWidget = findElementsTreeWidget(domTree, rootNode);
      assert.exists(rootWidget);
      assert.strictEqual(rootWidget.contentElement.querySelector('.webkit-html-text-node')?.textContent,
                         'initial text');

      domModel.characterDataModified(2 as Protocol.DOM.NodeId, 'updated text content');
      domTree.runPendingUpdates();
      await waitForTreeUpdates();

      assert.strictEqual(rootNode.children()![0].nodeValue(), 'updated text content');
      const textEl = rootWidget.contentElement.querySelector('.webkit-html-text-node');
      assert.strictEqual(textEl?.textContent, 'updated text content');
    } finally {
      domTree.detach();
    }
  });

  it('preserves current selectedDOMNode when ChildNodeInserted fires on an unselected sibling', () => {
    const {domTree, domModel} = setupDOMTreeWidget(target);
    try {
      const rootNode = createTestDOMTree(domModel, {
        nodeId: 1,
        nodeName: 'BODY',
        children: [
          {nodeId: 2, nodeName: 'DIV'},
          {nodeId: 3, nodeName: 'DIV', children: []},
        ],
      });
      domTree.rootDOMNode = rootNode;
      const firstDiv = rootNode.children()![0];
      domTree.selectDOMNode(firstDiv);
      assert.strictEqual(domTree.selectedDOMNode(), firstDiv);

      domModel.childNodeInserted(3 as Protocol.DOM.NodeId, 0 as Protocol.DOM.NodeId, {
        nodeId: 4 as Protocol.DOM.NodeId,
        parentId: 3 as Protocol.DOM.NodeId,
        backendNodeId: 4 as Protocol.DOM.BackendNodeId,
        nodeType: Node.ELEMENT_NODE,
        nodeName: 'SPAN',
        localName: 'span',
        nodeValue: '',
        childNodeCount: 0,
      });
      domTree.runPendingUpdates();

      assert.strictEqual(domTree.selectedDOMNode(), firstDiv);
    } finally {
      domTree.detach();
    }
  });

  it('does not start editing text or processing instruction nodes exceeding MaxEditableTextSize', async () => {
    const {domTree, domModel} = setupDOMTreeWidget(target);
    try {
      const truncatedValue = 'a'.repeat(Elements.DOMTreeElementWidget.MaxEditableTextSize) + '\u2026';
      const rootNode = createTestDOMTree(domModel, {
        nodeId: 1,
        nodeName: 'DIV',
        children: [
          {nodeId: 2, nodeName: '#text', nodeType: Node.TEXT_NODE, nodeValue: truncatedValue},
          {
            nodeId: 3,
            nodeName: 'xml-stylesheet',
            nodeType: Node.PROCESSING_INSTRUCTION_NODE,
            nodeValue: truncatedValue,
          },
        ],
      });
      const [truncatedTextNode, truncatedPiNode] = rootNode.children()!;
      domTree.rootDOMNode = rootNode;
      domTree.setNodeExpanded(rootNode, true);
      domTree.performUpdate();
      await waitForTreeUpdates();

      domTree.selectDOMNode(truncatedTextNode);
      await waitForTreeUpdates();
      domTree.startEditing(truncatedTextNode);
      domTree.startEditingTextNode(truncatedTextNode);
      await waitForTreeUpdates();
      assert.isNull(findElementsTreeWidget(domTree, truncatedTextNode)?.editing);

      domTree.selectDOMNode(truncatedPiNode);
      await waitForTreeUpdates();
      domTree.startEditing(truncatedPiNode);
      domTree.startEditingTextNode(truncatedPiNode);
      await waitForTreeUpdates();
      assert.isNull(findElementsTreeWidget(domTree, truncatedPiNode)?.editing);
    } finally {
      domTree.detach();
    }
  });

  // Helpers for the structural tests below. They describe the rendered
  // <devtools-tree> in the same spirit as the legacy
  // `ElementsTestRunner.dumpElementsTree` output.
  function makeNodePayload(nodeId: number, nodeName: string, opts: Partial<Protocol.DOM.Node> = {}): Protocol.DOM.Node {
    return {
      nodeId: nodeId as Protocol.DOM.NodeId,
      backendNodeId: nodeId as Protocol.DOM.BackendNodeId,
      nodeType: opts.nodeType ?? Node.ELEMENT_NODE,
      nodeName,
      localName: opts.localName ?? nodeName.toLowerCase(),
      nodeValue: opts.nodeValue ?? '',
      childNodeCount: opts.children?.length ?? opts.childNodeCount ?? 0,
      children: opts.children ?? [],
      attributes: opts.attributes ?? [],
      ...opts,
    };
  }

  function makeDocumentPayload(nodeId: number, children: Protocol.DOM.Node[]): Protocol.DOM.Node {
    return makeNodePayload(nodeId, '#document', {nodeType: Node.DOCUMENT_NODE, localName: '', children});
  }

  function getInternalTree(domTree: Elements.DOMTreeWidget.DOMTreeWidget): UI.TreeOutline.TreeOutlineInShadow {
    const tree = domTree.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
    assert.exists(tree);
    return tree.getInternalTreeOutlineForTest();
  }

  function treeWidgetOf(treeElement: UI.TreeOutline.TreeElement): Elements.DOMTreeElementWidget.DOMTreeElementWidget|
      null {
    const widgetElement = treeElement.listItemElement.querySelector('devtools-widget');
    const widget = widgetElement ? UI.Widget.Widget.get(widgetElement) : null;
    return widget instanceof Elements.DOMTreeElementWidget.DOMTreeElementWidget ? widget : null;
  }

  function findTreeElement(domTree: Elements.DOMTreeWidget.DOMTreeWidget,
                           node: SDK.DOMModel.DOMNode): UI.TreeOutline.TreeElement|null {
    const visit = (parent: UI.TreeOutline.TreeElement): UI.TreeOutline.TreeElement|null => {
      for (const child of parent.children()) {
        const widget = treeWidgetOf(child);
        if (widget?.node === node && !widget.isClosingTag) {
          return child;
        }
        const found = visit(child);
        if (found) {
          return found;
        }
      }
      return null;
    };
    return visit(getInternalTree(domTree).rootElement());
  }

  function requireTreeElement(domTree: Elements.DOMTreeWidget.DOMTreeWidget,
                              node: SDK.DOMModel.DOMNode): UI.TreeOutline.TreeElement {
    const treeElement = findTreeElement(domTree, node);
    assert.exists(treeElement, `Expected a tree element for ${node.nodeNameInCorrectCase()}`);
    return treeElement;
  }

  async function expandAndFind(domTree: Elements.DOMTreeWidget.DOMTreeWidget,
                               node: SDK.DOMModel.DOMNode): Promise<UI.TreeOutline.TreeElement> {
    domTree.setNodeExpanded(node, true);
    await waitForTreeUpdates();
    return requireTreeElement(domTree, node);
  }

  function describeChildren(treeElement: UI.TreeOutline.TreeElement): string[] {
    return treeElement.children().map(child => {
      const li = child.listItemElement;
      const shortcutTitle = li.querySelector('.elements-tree-shortcut-title');
      if (shortcutTitle) {
        return `${shortcutTitle.textContent?.trim()} ${li.textContent?.includes('reveal') ? 'reveal' : ''}`.trim();
      }
      if (li.classList.contains('elements-tree-expand-all')) {
        return `[${li.querySelector('devtools-button')?.textContent?.trim()}]`;
      }
      const widget = treeWidgetOf(child);
      if (!widget) {
        return '<other>';
      }
      const node = widget.node;
      if (widget.isClosingTag) {
        return `</${node.nodeNameInCorrectCase()}>`;
      }
      if (node.nodeType() === Node.TEXT_NODE) {
        return `"${node.nodeValue()}"`;
      }
      const attrs = node.attributes().map(attr => ` ${attr.name}="${attr.value}"`).join('');
      return node.nodeType() === Node.ELEMENT_NODE ? `<${node.nodeNameInCorrectCase()}${attrs}>` :
                                                     node.nodeNameInCorrectCase();
    });
  }

  function widgetText(widget: Elements.DOMTreeElementWidget.DOMTreeElementWidget|null): string {
    return widget?.contentElement.textContent?.replace(/\u200B/g, '') ?? '';
  }

  describe('DOM structure updates', () => {
    const pseudoElementCases = [
      {
        name: '::checkmark',
        hostName: 'option',
        pseudoType: Protocol.DOM.PseudoType.Checkmark,
        getPseudoElement: (node: SDK.DOMModel.DOMNode) => node.checkmarkPseudoElement(),
      },
      {
        name: '::picker-icon',
        hostName: 'select',
        pseudoType: Protocol.DOM.PseudoType.PickerIcon,
        getPseudoElement: (node: SDK.DOMModel.DOMNode) => node.pickerIconPseudoElement(),
      },
      {
        name: '::interest-button',
        hostName: 'button',
        pseudoType: Protocol.DOM.PseudoType.InterestButton,
        getPseudoElement: (node: SDK.DOMModel.DOMNode) => node.interestButtonPseudoElement(),
      },
    ];
    for (const {name, hostName, pseudoType, getPseudoElement} of pseudoElementCases) {
      it(`renders the ${name} pseudo element as a child of its originating element`, async () => {
        const {domTree, domModel} = setupDOMTreeWidget(target);
        try {
          const hostNode = SDK.DOMModel.DOMNode.create(domModel, null, false, makeNodePayload(1, hostName, {
                                                         pseudoElements: [makeNodePayload(2, name, {
                                                           parentId: 1 as Protocol.DOM.NodeId,
                                                           pseudoType,
                                                           pseudoIdentifier: name,
                                                           nodeValue: '*',
                                                         })],
                                                       }));
          const pseudoNode = getPseudoElement(hostNode);
          assert.exists(pseudoNode);

          domTree.rootDOMNode = hostNode;
          domTree.setNodeExpanded(hostNode, true);
          domTree.performUpdate();
          await waitForTreeUpdates();

          const hostTreeElement = requireTreeElement(domTree, hostNode);
          assert.isTrue(hostTreeElement.isExpandable());
          const pseudoTreeElement = requireTreeElement(domTree, pseudoNode);
          assert.strictEqual(pseudoTreeElement.parent, hostTreeElement);
          assert.include(widgetText(treeWidgetOf(pseudoTreeElement)), name);
        } finally {
          domTree.detach();
        }
      });
    }

    it('updates rendered namespaced attributes on AttrModified and AttrRemoved', async () => {
      const {domTree, domModel} = setupDOMTreeWidget(target);
      try {
        const rootNode = SDK.DOMModel.DOMNode.create(domModel, null, false, makeNodePayload(1, 'svg', {
                                                       children: [makeNodePayload(2, 'a', {
                                                         parentId: 1 as Protocol.DOM.NodeId,
                                                         attributes: ['id', 'node', 'xlink:href', 'http://localhost'],
                                                       })],
                                                     }));
        domTree.rootDOMNode = rootNode;
        domTree.setNodeExpanded(rootNode, true);
        domTree.performUpdate();
        await waitForTreeUpdates();

        const aNode = rootNode.children()![0];
        const getAttributeValue = (name: string): string|null => {
          const widget = findElementsTreeWidget(domTree, aNode);
          assert.exists(widget);
          for (const attribute of widget.contentElement.querySelectorAll('.webkit-html-attribute')) {
            const nameElement = attribute.querySelector('.webkit-html-attribute-name');
            if (nameElement?.textContent === name) {
              return attribute.querySelector('.webkit-html-attribute-value')?.textContent?.replace(/\u200B/g, '') ?? '';
            }
          }
          return null;
        };

        assert.strictEqual(aNode.getAttribute('xlink:href'), 'http://localhost');
        assert.strictEqual(getAttributeValue('xlink:href'), 'http://localhost');

        domModel.attributeModified(aNode.id, 'xlink:href', 'changed-url');
        domTree.updateModifiedNodes();
        await waitForTreeUpdates();
        assert.strictEqual(aNode.getAttribute('xlink:href'), 'changed-url');
        assert.strictEqual(getAttributeValue('xlink:href'), 'changed-url');

        domModel.attributeRemoved(aNode.id, 'xlink:href');
        domTree.updateModifiedNodes();
        await waitForTreeUpdates();
        assert.isUndefined(aNode.getAttribute('xlink:href'));
        assert.isNull(getAttributeValue('xlink:href'));
        assert.strictEqual(getAttributeValue('id'), 'node');
      } finally {
        domTree.detach();
      }
    });

    it('updates the rendered title when setting an attribute on a non-HTML SVG element', async () => {
      const {domTree, domModel} = setupDOMTreeWidget(target);
      try {
        const rootNode = SDK.DOMModel.DOMNode.create(
            domModel, null, false, makeNodePayload(1, 'svg', {
              children:
                  [makeNodePayload(2, 'rect', {parentId: 1 as Protocol.DOM.NodeId, attributes: ['width', '100']})],
            }));
        domTree.rootDOMNode = rootNode;
        domTree.setNodeExpanded(rootNode, true);
        domTree.performUpdate();
        await waitForTreeUpdates();

        const rectNode = domModel.nodeForId(2 as Protocol.DOM.NodeId)!;
        assert.include(widgetText(findElementsTreeWidget(domTree, rectNode)), 'width');
        assert.notInclude(widgetText(findElementsTreeWidget(domTree, rectNode)), 'viewBox');

        domModel.attributeModified(2 as Protocol.DOM.NodeId, 'viewBox', '0 0 50 50');
        domTree.updateModifiedNodes();
        await waitForTreeUpdates();

        assert.strictEqual(rectNode.getAttribute('viewBox'), '0 0 50 50');
        const text = widgetText(findElementsTreeWidget(domTree, rectNode));
        assert.include(text, 'viewBox');
        assert.include(text, '0 0 50 50');
      } finally {
        domTree.detach();
      }
    });

    it('populates children fetched after ChildNodeCountUpdated and keeps the node selectable', async () => {
      const {domTree, domModel} = setupDOMTreeWidget(target);
      try {
        domTree.omitRootDOMNode = true;
        domTree.selectEnabled = true;
        sinon.stub(domModel.target().domAgent(), 'invoke_requestChildNodes').callsFake(async payload => {
          if (payload.nodeId === 3) {
            // Simulate the backend pushing the children to the model.
            domModel.setChildNodes(3 as Protocol.DOM.NodeId, [
              makeNodePayload(4, 'DIV', {parentId: 3 as Protocol.DOM.NodeId}),
              makeNodePayload(5, 'DIV', {parentId: 3 as Protocol.DOM.NodeId}),
            ]);
          }
          return {getError: () => undefined} as Protocol.ProtocolResponseWithError;
        });

        // The BODY has children on the backend, but they are not loaded yet.
        const bodyPayload = {
          nodeId: 3 as Protocol.DOM.NodeId,
          parentId: 2 as Protocol.DOM.NodeId,
          backendNodeId: 3 as Protocol.DOM.BackendNodeId,
          nodeType: Node.ELEMENT_NODE,
          nodeName: 'BODY',
          localName: 'body',
          nodeValue: '',
          childNodeCount: 2,
        } as Protocol.DOM.Node;
        const rootNode = SDK.DOMModel.DOMNode.create(
            domModel, null, false,
            makeDocumentPayload(
                1, [makeNodePayload(2, 'HTML', {parentId: 1 as Protocol.DOM.NodeId, children: [bodyPayload]})]));
        domTree.rootDOMNode = rootNode;
        domTree.performUpdate();
        await waitForTreeUpdates();

        const bodyNode = rootNode.children()![0].children()![0];
        domTree.selectDOMNode(bodyNode);
        await waitForTreeUpdates();
        assert.strictEqual(domTree.selectedDOMNode(), bodyNode);
        assert.isNull(bodyNode.children());
        assert.strictEqual(bodyNode.childNodeCount(), 2);

        // Any operation that modifies the node, followed by an immediate, synchronous update.
        domModel.childNodeCountUpdated(bodyNode.id, 3);
        domTree.updateModifiedNodes();
        await waitForTreeUpdates();

        assert.isNull(bodyNode.children());
        assert.strictEqual(bodyNode.childNodeCount(), 3);
        let bodyTreeElement = requireTreeElement(domTree, bodyNode);
        assert.isTrue(bodyTreeElement.isExpandable());
        assert.isFalse(bodyTreeElement.expanded);

        // Expanding fetches the children and renders them.
        bodyTreeElement = await expandAndFind(domTree, bodyNode);
        assert.isTrue(bodyTreeElement.expanded);
        assert.deepEqual(describeChildren(bodyTreeElement), ['<div>', '<div>', '</body>']);

        domTree.selectDOMNode(bodyNode, true);
        await waitForTreeUpdates();
        assert.strictEqual(domTree.selectedDOMNode(), bodyNode);
        assert.isTrue(requireTreeElement(domTree, bodyNode).listItemElement.classList.contains('selected'));
      } finally {
        domTree.detach();
      }
    });

    it('expands elements recursively', async () => {
      const {domTree, domModel} = setupDOMTreeWidget(target);
      try {
        domTree.omitRootDOMNode = true;
        let childPayload =
            makeNodePayload(10, 'DIV', {parentId: 9 as Protocol.DOM.NodeId, attributes: ['id', 'depth-10']});
        for (let i = 9; i >= 1; i--) {
          childPayload = makeNodePayload(
              i, 'DIV',
              {parentId: (i - 1) as Protocol.DOM.NodeId, attributes: ['id', `depth-${i}`], children: [childPayload]});
        }
        const rootNode = SDK.DOMModel.DOMNode.create(domModel, null, false, makeDocumentPayload(100, [childPayload]));
        domTree.rootDOMNode = rootNode;
        domTree.performUpdate();
        await waitForTreeUpdates();

        const depth1Node = rootNode.children()![0];
        assert.isNull(findTreeElement(domTree, domModel.nodeForId(3 as Protocol.DOM.NodeId)!));

        // The tree outline dispatches an `expand` event for every node rendered
        // with the `open` attribute. These events must not trigger a re-render
        // per node, which is quadratic in the size of the expanded subtree.
        const performUpdateSpy = sinon.spy(domTree, 'performUpdate');
        await domTree.expandRecursively(depth1Node);
        await waitForTreeUpdates();
        sinon.assert.callCount(performUpdateSpy, 1);
        performUpdateSpy.restore();

        let currentNode = depth1Node;
        let currentTreeElement = requireTreeElement(domTree, depth1Node);
        for (let i = 1; i < 10; i++) {
          assert.isTrue(domTree.isNodeExpanded(currentNode), `depth-${i} should be expanded`);
          assert.isTrue(currentTreeElement.expanded, `depth-${i} tree element should be expanded`);
          assert.deepEqual(describeChildren(currentTreeElement), [`<div id="depth-${i + 1}">`, '</div>']);
          currentNode = currentNode.children()![0];
          currentTreeElement = currentTreeElement.children()[0];
        }
        assert.strictEqual(currentNode.getAttribute('id'), 'depth-10');
        assert.isFalse(currentTreeElement.isExpandable(), 'depth-10 should not be expandable');
        assert.isFalse(currentTreeElement.expanded, 'depth-10 should not be expanded');
      } finally {
        domTree.detach();
      }
    });

    it('updates the DOM tree structure upon node insertion', async () => {
      const {domTree, domModel} = setupDOMTreeWidget(target);
      try {
        domTree.omitRootDOMNode = true;
        const containerPayload = makeNodePayload(2, 'DIV', {
          parentId: 1 as Protocol.DOM.NodeId,
          attributes: ['id', 'container'],
          children: [
            makeNodePayload(3, 'DIV', {parentId: 2 as Protocol.DOM.NodeId, attributes: ['id', 'child1']}),
            makeNodePayload(4, 'DIV', {parentId: 2 as Protocol.DOM.NodeId, attributes: ['id', 'child2']}),
            makeNodePayload(5, 'DIV', {parentId: 2 as Protocol.DOM.NodeId, attributes: ['id', 'child3']}),
          ],
        });
        const rootNode = SDK.DOMModel.DOMNode.create(domModel, null, false, makeDocumentPayload(1, [containerPayload]));
        domTree.rootDOMNode = rootNode;
        domTree.performUpdate();
        await waitForTreeUpdates();

        const containerNode = rootNode.children()![0];
        await expandAndFind(domTree, containerNode);
        const containerChildren = (): string[] => describeChildren(requireTreeElement(domTree, containerNode));
        const insert = async(prevId: number, payload: Protocol.DOM.Node): Promise<void> => {
          domModel.childNodeInserted(2 as Protocol.DOM.NodeId, prevId as Protocol.DOM.NodeId, payload);
          domTree.updateModifiedNodes();
          await waitForTreeUpdates();
        };

        assert.deepEqual(containerChildren(),
                         ['<div id="child1">', '<div id="child2">', '<div id="child3">', '</div>']);

        // Insert before first child.
        await insert(
            0, makeNodePayload(6, 'DIV', {parentId: 2 as Protocol.DOM.NodeId, attributes: ['id', 'child-before']}));
        assert.deepEqual(containerChildren(), [
          '<div id="child-before">',
          '<div id="child1">',
          '<div id="child2">',
          '<div id="child3">',
          '</div>',
        ]);

        // Insert middle child (before child2, after child1).
        await insert(
            3, makeNodePayload(7, 'DIV', {parentId: 2 as Protocol.DOM.NodeId, attributes: ['id', 'child-middle']}));
        assert.deepEqual(containerChildren(), [
          '<div id="child-before">',
          '<div id="child1">',
          '<div id="child-middle">',
          '<div id="child2">',
          '<div id="child3">',
          '</div>',
        ]);

        // Append child (after child3).
        await insert(
            5, makeNodePayload(8, 'DIV', {parentId: 2 as Protocol.DOM.NodeId, attributes: ['id', 'child-after']}));
        assert.deepEqual(containerChildren(), [
          '<div id="child-before">',
          '<div id="child1">',
          '<div id="child-middle">',
          '<div id="child2">',
          '<div id="child3">',
          '<div id="child-after">',
          '</div>',
        ]);

        // Append child with a text node, which is rendered inline.
        await insert(
            8, makeNodePayload(9, 'DIV', {
              parentId: 2 as Protocol.DOM.NodeId,
              attributes: ['id', 'child-with-text', 'style', 'display: none;'],
              children: [makeNodePayload(
                  10, '#text', {parentId: 9 as Protocol.DOM.NodeId, nodeType: Node.TEXT_NODE, nodeValue: 'Text'})],
            }));
        assert.deepEqual(containerChildren(), [
          '<div id="child-before">',
          '<div id="child1">',
          '<div id="child-middle">',
          '<div id="child2">',
          '<div id="child3">',
          '<div id="child-after">',
          '<div id="child-with-text" style="display: none;">',
          '</div>',
        ]);
        const childWithTextNode = domModel.nodeForId(9 as Protocol.DOM.NodeId)!;
        const childWithTextTreeElement = requireTreeElement(domTree, childWithTextNode);
        assert.isFalse(childWithTextTreeElement.isExpandable());
        assert.strictEqual(
            treeWidgetOf(childWithTextTreeElement)?.contentElement.querySelector('.webkit-html-text-node')?.textContent,
            'Text');

        // Insert first text node into child3.
        domModel.childNodeInserted(
            5 as Protocol.DOM.NodeId, 0 as Protocol.DOM.NodeId,
            makeNodePayload(11, '#text',
                            {parentId: 5 as Protocol.DOM.NodeId, nodeType: Node.TEXT_NODE, nodeValue: 'First text'}));
        domTree.updateModifiedNodes();
        await waitForTreeUpdates();
        const child3Node = domModel.nodeForId(5 as Protocol.DOM.NodeId)!;
        const child3TreeElement = requireTreeElement(domTree, child3Node);
        assert.isFalse(child3TreeElement.isExpandable());
        assert.strictEqual(
            treeWidgetOf(child3TreeElement)?.contentElement.querySelector('.webkit-html-text-node')?.textContent,
            'First text');
      } finally {
        domTree.detach();
      }
    });

    it('updates the DOM tree structure upon node removal', async () => {
      const {domTree, domModel} = setupDOMTreeWidget(target);
      try {
        domTree.omitRootDOMNode = true;
        const containerPayload = makeNodePayload(2, 'DIV', {
          parentId: 1 as Protocol.DOM.NodeId,
          attributes: ['id', 'container'],
          children: [
            makeNodePayload(3, 'DIV', {
              parentId: 2 as Protocol.DOM.NodeId,
              attributes: ['id', 'child1'],
              children: [makeNodePayload(
                  7, '#text', {parentId: 3 as Protocol.DOM.NodeId, nodeType: Node.TEXT_NODE, nodeValue: 'Text'})],
            }),
            makeNodePayload(4, 'DIV', {parentId: 2 as Protocol.DOM.NodeId, attributes: ['id', 'child2']}),
            makeNodePayload(5, 'DIV', {parentId: 2 as Protocol.DOM.NodeId, attributes: ['id', 'child3']}),
            makeNodePayload(6, 'DIV', {parentId: 2 as Protocol.DOM.NodeId, attributes: ['id', 'child4']}),
          ],
        });
        const rootNode = SDK.DOMModel.DOMNode.create(domModel, null, false, makeDocumentPayload(1, [containerPayload]));
        domTree.rootDOMNode = rootNode;
        domTree.performUpdate();
        await waitForTreeUpdates();

        const containerNode = rootNode.children()![0];
        const child1Node = domModel.nodeForId(3 as Protocol.DOM.NodeId)!;
        const child2Node = domModel.nodeForId(4 as Protocol.DOM.NodeId)!;
        await expandAndFind(domTree, containerNode);
        const containerChildren = (): string[] => describeChildren(requireTreeElement(domTree, containerNode));
        const remove = async(parentId: number, nodeId: number): Promise<void> => {
          domModel.childNodeRemoved(parentId as Protocol.DOM.NodeId, nodeId as Protocol.DOM.NodeId);
          domTree.updateModifiedNodes();
          await waitForTreeUpdates();
          assert.isNull(domModel.nodeForId(nodeId as Protocol.DOM.NodeId));
        };

        assert.deepEqual(
            containerChildren(),
            ['<div id="child1">', '<div id="child2">', '<div id="child3">', '<div id="child4">', '</div>']);
        assert.strictEqual(treeWidgetOf(requireTreeElement(domTree, child1Node))
                               ?.contentElement.querySelector('.webkit-html-text-node')
                               ?.textContent,
                           'Text');

        // Remove the inline text node of child1.
        await remove(3, 7);
        assert.deepEqual(
            containerChildren(),
            ['<div id="child1">', '<div id="child2">', '<div id="child3">', '<div id="child4">', '</div>']);
        assert.strictEqual(child1Node.childNodeCount(), 0);
        assert.isNull(treeWidgetOf(requireTreeElement(domTree, child1Node))
                          ?.contentElement.querySelector('.webkit-html-text-node'));

        // Remove first child.
        await remove(2, 3);
        assert.deepEqual(containerChildren(),
                         ['<div id="child2">', '<div id="child3">', '<div id="child4">', '</div>']);
        assert.isNull(findTreeElement(domTree, child1Node));

        // Remove middle child (child3).
        await remove(2, 5);
        assert.deepEqual(containerChildren(), ['<div id="child2">', '<div id="child4">', '</div>']);

        // Remove last child (child4).
        await remove(2, 6);
        assert.deepEqual(containerChildren(), ['<div id="child2">', '</div>']);

        // Remove the only remaining child (child2).
        await remove(2, 4);
        assert.deepEqual(containerChildren(), []);
        assert.isFalse(requireTreeElement(domTree, containerNode).isExpandable());
        assert.isNull(findTreeElement(domTree, child2Node));
        assert.isEmpty(containerNode.children() ?? []);
      } finally {
        domTree.detach();
      }
    });

    it('removes doctype and document element from #document via ChildNodeRemoved without crashing', async () => {
      const {domTree, domModel} = setupDOMTreeWidget(target);
      try {
        domTree.omitRootDOMNode = true;
        const rootNode = SDK.DOMModel.DOMNode.create(domModel, null, false, makeDocumentPayload(1, [
                                                       makeNodePayload(2, 'html', {
                                                         parentId: 1 as Protocol.DOM.NodeId,
                                                         nodeType: Node.DOCUMENT_TYPE_NODE,
                                                         publicId: '',
                                                         systemId: '',
                                                       }),
                                                       makeNodePayload(3, 'HTML', {parentId: 1 as Protocol.DOM.NodeId}),
                                                     ]));
        domTree.rootDOMNode = rootNode;
        domTree.performUpdate();
        await waitForTreeUpdates();

        const doctypeNode = domModel.nodeForId(2 as Protocol.DOM.NodeId)!;
        const htmlNode = domModel.nodeForId(3 as Protocol.DOM.NodeId)!;
        const topLevelNodeIds = (): Array<number|undefined> =>
            getInternalTree(domTree).rootElement().children().map(child => treeWidgetOf(child)?.node.id);
        assert.deepEqual(topLevelNodeIds(), [2, 3]);
        assert.include(widgetText(findElementsTreeWidget(domTree, doctypeNode)), 'DOCTYPE');

        domModel.childNodeRemoved(1 as Protocol.DOM.NodeId, 2 as Protocol.DOM.NodeId);
        domTree.updateModifiedNodes();
        await waitForTreeUpdates();
        assert.isNull(domModel.nodeForId(2 as Protocol.DOM.NodeId));
        // The doctype tree element must be gone from the rendered tree.
        assert.deepEqual(topLevelNodeIds(), [3]);
        assert.isNull(findTreeElement(domTree, doctypeNode));
        assert.exists(findTreeElement(domTree, htmlNode));

        domModel.childNodeRemoved(1 as Protocol.DOM.NodeId, 3 as Protocol.DOM.NodeId);
        domTree.updateModifiedNodes();
        await waitForTreeUpdates();
        assert.isNull(domModel.nodeForId(3 as Protocol.DOM.NodeId));
        assert.isEmpty(rootNode.children() ?? []);
        assert.deepEqual(topLevelNodeIds(), []);
      } finally {
        domTree.detach();
      }
    });

    it('makes a collapsed element expandable when ChildNodeCountUpdated fires', async () => {
      const {domTree, domModel} = setupDOMTreeWidget(target);
      try {
        const rootNode = SDK.DOMModel.DOMNode.create(
            domModel, null, false, makeNodePayload(1, 'BODY', {
              children: [makeNodePayload(2, 'DIV',
                                         {parentId: 1 as Protocol.DOM.NodeId, attributes: ['id', 'collapsed-target']})],
            }));
        domTree.rootDOMNode = rootNode;
        domTree.setNodeExpanded(rootNode, true);
        domTree.performUpdate();
        await waitForTreeUpdates();

        const childNode = domModel.nodeForId(2 as Protocol.DOM.NodeId)!;
        let childTreeElement = requireTreeElement(domTree, childNode);
        assert.isFalse(childTreeElement.isExpandable());
        assert.isFalse(childTreeElement.expanded);
        assert.deepEqual(describeChildren(requireTreeElement(domTree, rootNode)),
                         ['<div id="collapsed-target">', '</body>']);

        domModel.childNodeCountUpdated(2 as Protocol.DOM.NodeId, 1);
        domTree.updateModifiedNodes();
        await waitForTreeUpdates();

        childTreeElement = requireTreeElement(domTree, childNode);
        assert.isTrue(childTreeElement.isExpandable());
        assert.isFalse(childTreeElement.expanded);
        assert.isFalse(domTree.isNodeExpanded(childNode));
      } finally {
        domTree.detach();
      }
    });

    it('displays author shadow roots and hides user-agent ones unless show-ua-shadow-dom is enabled', async () => {
      const setting =
          Common.Settings.Settings.instance().resolve(SettingsUI.ElementsSettings.showUAShadowDOMSettingDescriptor);
      const {domTree, domModel} = setupDOMTreeWidget(target);
      try {
        setting.set(false);
        domTree.omitRootDOMNode = true;
        const shadowRoot = (nodeId: number, shadowRootType: Protocol.DOM.ShadowRootType): Protocol.DOM.Node =>
            makeNodePayload(nodeId, '#shadow-root', {
              parentId: 2 as Protocol.DOM.NodeId,
              nodeType: Node.DOCUMENT_FRAGMENT_NODE,
              localName: '',
              shadowRootType,
              children: [makeNodePayload(nodeId + 10, '#text', {
                parentId: nodeId as Protocol.DOM.NodeId,
                nodeType: Node.TEXT_NODE,
                localName: '',
              })],
            });
        const rootNode = SDK.DOMModel.DOMNode.create(domModel, null, false, makeDocumentPayload(1, [
                                                       makeNodePayload(2, 'DIV', {
                                                         parentId: 1 as Protocol.DOM.NodeId,
                                                         attributes: ['id', 'container'],
                                                         shadowRoots: [
                                                           shadowRoot(3, Protocol.DOM.ShadowRootType.Open),
                                                           shadowRoot(5, Protocol.DOM.ShadowRootType.Closed),
                                                           shadowRoot(7, Protocol.DOM.ShadowRootType.UserAgent),
                                                         ],
                                                       }),
                                                     ]));
        domTree.rootDOMNode = rootNode;
        domTree.performUpdate();
        await waitForTreeUpdates();

        const containerNode = rootNode.children()![0];
        const containerTreeElement = await expandAndFind(domTree, containerNode);
        assert.deepEqual(describeChildren(containerTreeElement),
                         ['#shadow-root (open)', '#shadow-root (closed)', '</div>']);
        const shadowRootNodes = containerTreeElement.children()
                                    .map(child => treeWidgetOf(child))
                                    .filter(widget => widget && !widget.isClosingTag && widget.node.isShadowRoot())
                                    .map(widget => widget!.node);
        assert.deepEqual(shadowRootNodes.map(node => node.id), [3, 5]);
        assert.deepEqual(shadowRootNodes.map(node => node.shadowRootType()),
                         [Protocol.DOM.ShadowRootType.Open, Protocol.DOM.ShadowRootType.Closed]);

        setting.set(true);
        domTree.performUpdate();
        await waitForTreeUpdates();
        assert.deepEqual(describeChildren(requireTreeElement(domTree, containerNode)),
                         ['#shadow-root (open)', '#shadow-root (closed)', '#shadow-root (user-agent)', '</div>']);
      } finally {
        setting.set(false);
        domTree.detach();
      }
    });

    it('creates open and closed #shadow-root tree elements when ShadowRootPushed fires', async () => {
      const {domTree, domModel} = setupDOMTreeWidget(target);
      try {
        const rootNode =
            SDK.DOMModel.DOMNode.create(domModel, null, false, makeNodePayload(1, 'BODY', {
                                          children: [
                                            makeNodePayload(2, 'DIV', {parentId: 1 as Protocol.DOM.NodeId}),
                                            makeNodePayload(3, 'DIV', {parentId: 1 as Protocol.DOM.NodeId}),
                                          ],
                                        }));
        domTree.rootDOMNode = rootNode;
        domTree.setNodeExpanded(rootNode, true);
        domTree.performUpdate();
        await waitForTreeUpdates();

        const openHostNode = domModel.nodeForId(2 as Protocol.DOM.NodeId)!;
        const closedHostNode = domModel.nodeForId(3 as Protocol.DOM.NodeId)!;
        assert.isFalse(requireTreeElement(domTree, openHostNode).isExpandable());
        assert.isFalse(requireTreeElement(domTree, closedHostNode).isExpandable());

        domModel.shadowRootPushed(2 as Protocol.DOM.NodeId, makeNodePayload(4, '#shadow-root', {
                                    parentId: 2 as Protocol.DOM.NodeId,
                                    nodeType: Node.DOCUMENT_FRAGMENT_NODE,
                                    shadowRootType: Protocol.DOM.ShadowRootType.Open,
                                  }));
        domModel.shadowRootPushed(3 as Protocol.DOM.NodeId, makeNodePayload(5, '#shadow-root', {
                                    parentId: 3 as Protocol.DOM.NodeId,
                                    nodeType: Node.DOCUMENT_FRAGMENT_NODE,
                                    shadowRootType: Protocol.DOM.ShadowRootType.Closed,
                                  }));
        domTree.updateModifiedNodes();
        await waitForTreeUpdates();

        const openHostTreeElement = await expandAndFind(domTree, openHostNode);
        const closedHostTreeElement = await expandAndFind(domTree, closedHostNode);
        assert.deepEqual(describeChildren(openHostTreeElement), ['#shadow-root (open)', '</div>']);
        assert.deepEqual(describeChildren(closedHostTreeElement), ['#shadow-root (closed)', '</div>']);
        assert.strictEqual(treeWidgetOf(openHostTreeElement.children()[0])?.node.nodeNameInCorrectCase(),
                           '#shadow-root (open)');
        assert.strictEqual(treeWidgetOf(closedHostTreeElement.children()[0])?.node.nodeNameInCorrectCase(),
                           '#shadow-root (closed)');
        assert.strictEqual(widgetText(treeWidgetOf(openHostTreeElement.children()[0])).trim(), '#shadow-root (open)');
        assert.strictEqual(widgetText(treeWidgetOf(closedHostTreeElement.children()[0])).trim(),
                           '#shadow-root (closed)');
      } finally {
        domTree.detach();
      }
    });

    it('adds the shadow-root class only to #shadow-root rows for the nesting guide line', async () => {
      const {domTree, domModel} = setupDOMTreeWidget(target);
      try {
        domTree.omitRootDOMNode = true;
        const shadowPayload = makeNodePayload(3, '#shadow-root', {
          parentId: 2 as Protocol.DOM.NodeId,
          nodeType: Node.DOCUMENT_FRAGMENT_NODE,
          shadowRootType: Protocol.DOM.ShadowRootType.Open,
          children:
              [makeNodePayload(4, 'DIV', {parentId: 3 as Protocol.DOM.NodeId, attributes: ['id', 'shadow-child']})],
        });
        const hostPayload =
            makeNodePayload(2, 'DIV', {parentId: 1 as Protocol.DOM.NodeId, shadowRoots: [shadowPayload]});
        const rootNode = SDK.DOMModel.DOMNode.create(domModel, null, false, makeDocumentPayload(1, [hostPayload]));
        domTree.rootDOMNode = rootNode;
        domTree.performUpdate();
        await waitForTreeUpdates();

        const hostNode = domModel.nodeForId(2 as Protocol.DOM.NodeId)!;
        const shadowRootNode = domModel.nodeForId(3 as Protocol.DOM.NodeId)!;
        const hostTreeElement = await expandAndFind(domTree, hostNode);
        const shadowRootTreeElement = await expandAndFind(domTree, shadowRootNode);

        assert.isFalse(hostTreeElement.listItemElement.classList.contains('shadow-root'));
        assert.isTrue(shadowRootTreeElement.listItemElement.classList.contains('shadow-root'));
        const childrenList = shadowRootTreeElement.listItemElement.nextElementSibling;
        assert.instanceOf(childrenList, HTMLOListElement);
        assert.isTrue(childrenList.classList.contains('children'));
        assert.isTrue(childrenList.matches('li.shadow-root + ol.children'));
      } finally {
        domTree.detach();
      }
    });

    it('renders one nested guide line per shadow root level inside an iframe', async () => {
      const {domTree, domModel} = setupDOMTreeWidget(target, {includeCommonStyles: true});
      try {
        domTree.omitRootDOMNode = true;
        const levels = 5;
        // Node ids: host N uses 10*N, shadow root N uses 10*N+1.
        const buildHost = (level: number, parentId: number): Protocol.DOM.Node => {
          const hostId = 10 * level;
          const shadowRootId = hostId + 1;
          const shadowChildren = level < levels ?
              [buildHost(level + 1, shadowRootId)] :
              [makeNodePayload(shadowRootId + 5, 'SPAN', {parentId: shadowRootId as Protocol.DOM.NodeId})];
          return makeNodePayload(hostId, 'DIV', {
            parentId: parentId as Protocol.DOM.NodeId,
            attributes: ['id', `host-${level}`],
            shadowRoots: [makeNodePayload(shadowRootId, '#shadow-root', {
              parentId: hostId as Protocol.DOM.NodeId,
              nodeType: Node.DOCUMENT_FRAGMENT_NODE,
              shadowRootType: Protocol.DOM.ShadowRootType.Open,
              children: shadowChildren,
            })],
          });
        };
        const iframeDocumentPayload = makeDocumentPayload(3, [buildHost(1, 3)]);
        const iframePayload = makeNodePayload(2, 'IFRAME', {
          parentId: 1 as Protocol.DOM.NodeId,
          frameId: 'child-frame' as Protocol.Page.FrameId,
          contentDocument: iframeDocumentPayload,
        });
        const rootNode = SDK.DOMModel.DOMNode.create(domModel, null, false, makeDocumentPayload(1, [iframePayload]));
        domTree.rootDOMNode = rootNode;
        domTree.performUpdate();
        await waitForTreeUpdates();

        const iframeNode = domModel.nodeForId(2 as Protocol.DOM.NodeId)!;
        assert.isTrue(iframeNode.isIframe());
        await expandAndFind(domTree, iframeNode);
        await expandAndFind(domTree, iframeNode.contentDocument()!);

        const guideLineLists: HTMLOListElement[] = [];
        for (let level = 1; level <= levels; level++) {
          const hostNode = domModel.nodeForId(10 * level as Protocol.DOM.NodeId)!;
          const shadowRootNode = domModel.nodeForId((10 * level + 1) as Protocol.DOM.NodeId)!;
          assert.isTrue(shadowRootNode.isShadowRoot());
          const hostTreeElement = await expandAndFind(domTree, hostNode);
          const shadowRootTreeElement = await expandAndFind(domTree, shadowRootNode);
          assert.isFalse(hostTreeElement.listItemElement.classList.contains('shadow-root'));
          assert.isTrue(shadowRootTreeElement.listItemElement.classList.contains('shadow-root'));
          const childrenList = shadowRootTreeElement.listItemElement.nextElementSibling;
          assert.instanceOf(childrenList, HTMLOListElement);
          assert.isTrue(childrenList.matches('li.shadow-root + ol.children.expanded'));
          guideLineLists.push(childrenList);
        }
        assert.lengthOf(guideLineLists, levels);

        // Each level nests inside the previous one and starts further to the
        // right, so the five guide lines render side by side.
        for (let i = 1; i < guideLineLists.length; i++) {
          assert.isTrue(guideLineLists[i - 1].contains(guideLineLists[i]));
          assert.isAbove(guideLineLists[i].getBoundingClientRect().left,
                         guideLineLists[i - 1].getBoundingClientRect().left);
        }
        for (const list of guideLineLists) {
          assert.notStrictEqual(getComputedStyle(list).backgroundImage, 'none');
        }
      } finally {
        domTree.detach();
      }
    });

    it('renders shadow host with <slot> and distributed nodes in tree children', async () => {
      const {domTree, domModel} = setupDOMTreeWidget(target);
      try {
        domTree.omitRootDOMNode = true;
        const slotPayload = makeNodePayload(5, 'SLOT', {
          parentId: 4 as Protocol.DOM.NodeId,
          distributedNodes:
              [{nodeType: Node.ELEMENT_NODE, nodeName: 'SPAN', backendNodeId: 3 as Protocol.DOM.BackendNodeId}],
        });
        const shadowPayload = makeNodePayload(4, '#shadow-root', {
          parentId: 2 as Protocol.DOM.NodeId,
          nodeType: Node.DOCUMENT_FRAGMENT_NODE,
          shadowRootType: Protocol.DOM.ShadowRootType.Open,
          children: [slotPayload],
        });
        const hostPayload = makeNodePayload(2, 'DIV', {
          parentId: 1 as Protocol.DOM.NodeId,
          children: [makeNodePayload(3, 'SPAN', {parentId: 2 as Protocol.DOM.NodeId})],
          shadowRoots: [shadowPayload],
        });
        const rootNode = SDK.DOMModel.DOMNode.create(domModel, null, false, makeDocumentPayload(1, [hostPayload]));
        domTree.rootDOMNode = rootNode;
        domTree.performUpdate();
        await waitForTreeUpdates();

        const hostNode = domModel.nodeForId(2 as Protocol.DOM.NodeId)!;
        const shadowRootNode = hostNode.shadowRoots()[0];
        const slotNode = domModel.nodeForId(5 as Protocol.DOM.NodeId)!;
        const hostTreeElement = await expandAndFind(domTree, hostNode);
        assert.deepEqual(describeChildren(hostTreeElement), ['#shadow-root (open)', '<span>', '</div>']);
        const shadowTreeElement = await expandAndFind(domTree, shadowRootNode);
        assert.deepEqual(describeChildren(shadowTreeElement), ['<slot>']);
        const slotTreeElement = await expandAndFind(domTree, slotNode);

        assert.isTrue(slotTreeElement.isExpandable());
        assert.lengthOf(slotNode.distributedNodes(), 1);
        assert.deepEqual(describeChildren(slotTreeElement), ['\u21AA <span> reveal', '</slot>']);
      } finally {
        domTree.detach();
      }
    });

    it('refreshes slot links when slot attributes and DistributedNodesUpdated fire', async () => {
      const {domTree, domModel} = setupDOMTreeWidget(target);
      try {
        domTree.omitRootDOMNode = true;
        const slotPayload = makeNodePayload(4, 'SLOT', {
          parentId: 3 as Protocol.DOM.NodeId,
          attributes: ['name', 's1'],
          distributedNodes: [],
        });
        const shadowPayload = makeNodePayload(3, '#shadow-root', {
          parentId: 2 as Protocol.DOM.NodeId,
          nodeType: Node.DOCUMENT_FRAGMENT_NODE,
          shadowRootType: Protocol.DOM.ShadowRootType.Open,
          children: [slotPayload],
        });
        const hostPayload =
            makeNodePayload(2, 'DIV', {parentId: 1 as Protocol.DOM.NodeId, shadowRoots: [shadowPayload]});
        const rootNode = SDK.DOMModel.DOMNode.create(domModel, null, false, makeDocumentPayload(1, [hostPayload]));
        domTree.rootDOMNode = rootNode;
        domTree.performUpdate();
        await waitForTreeUpdates();

        const hostNode = domModel.nodeForId(2 as Protocol.DOM.NodeId)!;
        const slotNode = domModel.nodeForId(4 as Protocol.DOM.NodeId)!;
        await expandAndFind(domTree, hostNode);
        await expandAndFind(domTree, hostNode.shadowRoots()[0]);
        let slotTreeElement = await expandAndFind(domTree, slotNode);
        assert.deepEqual(describeChildren(slotTreeElement), ['</slot>']);
        assert.include(widgetText(treeWidgetOf(slotTreeElement)), 's1');

        domModel.attributeModified(4 as Protocol.DOM.NodeId, 'name', 's2');
        domModel.distributedNodesUpdated(4 as Protocol.DOM.NodeId, [
          {nodeType: Node.ELEMENT_NODE, nodeName: 'DIV', backendNodeId: 10 as Protocol.DOM.BackendNodeId},
          {nodeType: Node.TEXT_NODE, nodeName: '#text', backendNodeId: 11 as Protocol.DOM.BackendNodeId},
        ]);
        domTree.updateModifiedNodes();
        await waitForTreeUpdates();

        slotTreeElement = requireTreeElement(domTree, slotNode);
        assert.strictEqual(slotNode.getAttribute('name'), 's2');
        assert.include(widgetText(treeWidgetOf(slotTreeElement)), 's2');
        assert.lengthOf(slotNode.distributedNodes(), 2);
        assert.deepEqual(describeChildren(slotTreeElement), ['\u21AA <div> reveal', '\u21AA #text reveal', '</slot>']);
      } finally {
        domTree.detach();
      }
    });

    it('removes child tree element inside a shadow root when ChildNodeRemoved fires', async () => {
      const {domTree, domModel} = setupDOMTreeWidget(target);
      try {
        domTree.omitRootDOMNode = true;
        const shadowPayload = makeNodePayload(3, '#shadow-root', {
          parentId: 2 as Protocol.DOM.NodeId,
          nodeType: Node.DOCUMENT_FRAGMENT_NODE,
          shadowRootType: Protocol.DOM.ShadowRootType.Open,
          children:
              [makeNodePayload(4, 'DIV', {parentId: 3 as Protocol.DOM.NodeId, attributes: ['id', 'shadow-child']})],
        });
        const hostPayload =
            makeNodePayload(2, 'DIV', {parentId: 1 as Protocol.DOM.NodeId, shadowRoots: [shadowPayload]});
        const rootNode = SDK.DOMModel.DOMNode.create(domModel, null, false, makeDocumentPayload(1, [hostPayload]));
        domTree.rootDOMNode = rootNode;
        domTree.performUpdate();
        await waitForTreeUpdates();

        const hostNode = domModel.nodeForId(2 as Protocol.DOM.NodeId)!;
        const shadowRootNode = hostNode.shadowRoots()[0];
        const shadowChildNode = domModel.nodeForId(4 as Protocol.DOM.NodeId)!;
        await expandAndFind(domTree, hostNode);
        const shadowTreeElement = await expandAndFind(domTree, shadowRootNode);
        assert.deepEqual(describeChildren(shadowTreeElement), ['<div id="shadow-child">']);
        assert.exists(findTreeElement(domTree, shadowChildNode));

        domModel.childNodeRemoved(3 as Protocol.DOM.NodeId, 4 as Protocol.DOM.NodeId);
        domTree.updateModifiedNodes();
        await waitForTreeUpdates();

        assert.isNull(domModel.nodeForId(4 as Protocol.DOM.NodeId));
        assert.isNull(findTreeElement(domTree, shadowChildNode));
        assert.deepEqual(describeChildren(requireTreeElement(domTree, shadowRootNode)), []);
        assert.isFalse(requireTreeElement(domTree, shadowRootNode).isExpandable());
      } finally {
        domTree.detach();
      }
    });

    it('keeps #shadow-root first and appends new light children last, rendering slot fallback content', async () => {
      // Mirrors legacy shadow/shadow-host-display-modes.
      const {domTree, domModel} = setupDOMTreeWidget(target);
      try {
        domTree.omitRootDOMNode = true;
        const fallbackPayload =
            makeNodePayload(13, 'DIV', {parentId: 12 as Protocol.DOM.NodeId, attributes: ['id', 'fallbackOldest']});
        const slotPayload = makeNodePayload(12, 'SLOT', {
          parentId: 11 as Protocol.DOM.NodeId,
          attributes: ['name', '.distributeMeToOldest'],
          distributedNodes: [],
          children: [fallbackPayload],
        });
        const mainPayload = makeNodePayload(11, 'DIV', {
          parentId: 10 as Protocol.DOM.NodeId,
          attributes: ['class', 'oldestShadowMain'],
          children: [slotPayload],
        });
        const hostPayload = makeNodePayload(2, 'DIV', {
          parentId: 1 as Protocol.DOM.NodeId,
          attributes: ['id', 'shadowHost'],
          children: [
            makeNodePayload(3, 'DIV',
                            {parentId: 2 as Protocol.DOM.NodeId, attributes: ['slot', 'distributeMeToYoungest']}),
            makeNodePayload(4, 'DIV',
                            {parentId: 2 as Protocol.DOM.NodeId, attributes: ['slot', 'distributeMeToOldest']}),
          ],
        });
        const rootNode = SDK.DOMModel.DOMNode.create(domModel, null, false, makeDocumentPayload(1, [hostPayload]));
        domTree.rootDOMNode = rootNode;
        domTree.performUpdate();
        await waitForTreeUpdates();

        const hostNode = domModel.nodeForId(2 as Protocol.DOM.NodeId)!;
        await expandAndFind(domTree, hostNode);
        const hostChildren = (): string[] => describeChildren(requireTreeElement(domTree, hostNode));
        assert.deepEqual(hostChildren(), [
          '<div slot="distributeMeToYoungest">',
          '<div slot="distributeMeToOldest">',
          '</div>',
        ]);

        domModel.shadowRootPushed(2 as Protocol.DOM.NodeId, makeNodePayload(10, '#shadow-root', {
                                    parentId: 2 as Protocol.DOM.NodeId,
                                    nodeType: Node.DOCUMENT_FRAGMENT_NODE,
                                    shadowRootType: Protocol.DOM.ShadowRootType.Open,
                                    children: [mainPayload],
                                  }));
        domTree.updateModifiedNodes();
        await waitForTreeUpdates();

        assert.deepEqual(hostChildren(), [
          '#shadow-root (open)',
          '<div slot="distributeMeToYoungest">',
          '<div slot="distributeMeToOldest">',
          '</div>',
        ]);
        const shadowRootNode = hostNode.shadowRoots()[0];
        const mainNode = domModel.nodeForId(11 as Protocol.DOM.NodeId)!;
        const slotNode = domModel.nodeForId(12 as Protocol.DOM.NodeId)!;
        const shadowTreeElement = await expandAndFind(domTree, shadowRootNode);
        assert.deepEqual(describeChildren(shadowTreeElement), ['<div class="oldestShadowMain">']);
        const mainTreeElement = await expandAndFind(domTree, mainNode);
        assert.deepEqual(describeChildren(mainTreeElement), ['<slot name=".distributeMeToOldest">', '</div>']);
        const slotTreeElement = await expandAndFind(domTree, slotNode);
        // With no distributed nodes, the slot shows its fallback child and no shortcut links.
        assert.deepEqual(describeChildren(slotTreeElement), ['<div id="fallbackOldest">', '</slot>']);

        domModel.childNodeInserted(
            2 as Protocol.DOM.NodeId, 4 as Protocol.DOM.NodeId,
            makeNodePayload(5, 'DIV',
                            {parentId: 2 as Protocol.DOM.NodeId, attributes: ['slot', 'distributeMeAsWell_1']}));
        domTree.updateModifiedNodes();
        await waitForTreeUpdates();
        assert.deepEqual(hostChildren(), [
          '#shadow-root (open)',
          '<div slot="distributeMeToYoungest">',
          '<div slot="distributeMeToOldest">',
          '<div slot="distributeMeAsWell_1">',
          '</div>',
        ]);

        domModel.childNodeInserted(
            2 as Protocol.DOM.NodeId, 5 as Protocol.DOM.NodeId,
            makeNodePayload(6, 'DIV',
                            {parentId: 2 as Protocol.DOM.NodeId, attributes: ['slot', 'distributeMeAsWell_2']}));
        domTree.updateModifiedNodes();
        await waitForTreeUpdates();
        assert.deepEqual(hostChildren(), [
          '#shadow-root (open)',
          '<div slot="distributeMeToYoungest">',
          '<div slot="distributeMeToOldest">',
          '<div slot="distributeMeAsWell_1">',
          '<div slot="distributeMeAsWell_2">',
          '</div>',
        ]);
        // The shadow subtree stays expanded and keeps rendering the fallback content.
        assert.strictEqual(treeWidgetOf(requireTreeElement(domTree, hostNode).children()[0])?.node, shadowRootNode);
        assert.isTrue(requireTreeElement(domTree, shadowRootNode).expanded);
        assert.deepEqual(describeChildren(requireTreeElement(domTree, slotNode)),
                         ['<div id="fallbackOldest">', '</slot>']);
      } finally {
        domTree.detach();
      }
    });

    for (const [mode, expectedTitle] of [[Protocol.DOM.ShadowRootType.Open, '#shadow-root (open)'],
                                         [Protocol.DOM.ShadowRootType.Closed, '#shadow-root (closed)'],
    ] as const) {
      it(`inserts a ${mode} #shadow-root before existing light children of an expanded host`, async () => {
        // Mirrors legacy shadow/create-shadow-root.
        const {domTree, domModel} = setupDOMTreeWidget(target);
        try {
          domTree.omitRootDOMNode = true;
          const hostPayload = makeNodePayload(2, 'DIV', {
            parentId: 1 as Protocol.DOM.NodeId,
            attributes: ['id', 'container'],
            children: [makeNodePayload(3, 'DIV', {parentId: 2 as Protocol.DOM.NodeId, attributes: ['id', 'child']})],
          });
          const rootNode = SDK.DOMModel.DOMNode.create(domModel, null, false, makeDocumentPayload(1, [hostPayload]));
          domTree.rootDOMNode = rootNode;
          domTree.performUpdate();
          await waitForTreeUpdates();

          const hostNode = domModel.nodeForId(2 as Protocol.DOM.NodeId)!;
          const lightChildNode = domModel.nodeForId(3 as Protocol.DOM.NodeId)!;
          const hostTreeElement = await expandAndFind(domTree, hostNode);
          assert.deepEqual(describeChildren(hostTreeElement), ['<div id="child">', '</div>']);

          domModel.shadowRootPushed(
              2 as Protocol.DOM.NodeId, makeNodePayload(4, '#shadow-root', {
                parentId: 2 as Protocol.DOM.NodeId,
                nodeType: Node.DOCUMENT_FRAGMENT_NODE,
                shadowRootType: mode,
                children:
                    [makeNodePayload(5, 'DIV', {parentId: 4 as Protocol.DOM.NodeId, attributes: ['id', 'shadow-1']})],
              }));
          domTree.updateModifiedNodes();
          await waitForTreeUpdates();

          assert.deepEqual(describeChildren(requireTreeElement(domTree, hostNode)),
                           [expectedTitle, '<div id="child">', '</div>']);
          const shadowRootNode = hostNode.shadowRoots()[0];
          assert.strictEqual(treeWidgetOf(requireTreeElement(domTree, hostNode).children()[0])?.node, shadowRootNode);
          assert.strictEqual(treeWidgetOf(requireTreeElement(domTree, hostNode).children()[1])?.node, lightChildNode);
          assert.strictEqual(widgetText(findElementsTreeWidget(domTree, shadowRootNode)).trim(), expectedTitle);

          const shadowTreeElement = await expandAndFind(domTree, shadowRootNode);
          assert.deepEqual(describeChildren(shadowTreeElement), ['<div id="shadow-1">']);
          assert.include(widgetText(treeWidgetOf(shadowTreeElement.children()[0])), 'shadow-1');
        } finally {
          domTree.detach();
        }
      });
    }

    it('renders slot shortcut links in distributed nodes order and removes them when unassigned', async () => {
      // Mirrors legacy shadow/shadow-slot-assignment.
      const {domTree, domModel} = setupDOMTreeWidget(target);
      try {
        domTree.omitRootDOMNode = true;
        const shadowPayload = makeNodePayload(3, '#shadow-root', {
          parentId: 2 as Protocol.DOM.NodeId,
          nodeType: Node.DOCUMENT_FRAGMENT_NODE,
          shadowRootType: Protocol.DOM.ShadowRootType.Open,
          children: [
            makeNodePayload(4, 'SLOT',
                            {parentId: 3 as Protocol.DOM.NodeId, attributes: ['name', 'slot1'], distributedNodes: []}),
            makeNodePayload(5, 'SLOT',
                            {parentId: 3 as Protocol.DOM.NodeId, attributes: ['name', 'slot2'], distributedNodes: []}),
          ],
        });
        const hostPayload = makeNodePayload(
            2, 'DIV', {parentId: 1 as Protocol.DOM.NodeId, attributes: ['id', 'host1'], shadowRoots: [shadowPayload]});
        const rootNode = SDK.DOMModel.DOMNode.create(domModel, null, false, makeDocumentPayload(1, [hostPayload]));
        domTree.rootDOMNode = rootNode;
        domTree.performUpdate();
        await waitForTreeUpdates();

        const hostNode = domModel.nodeForId(2 as Protocol.DOM.NodeId)!;
        const slot1Node = domModel.nodeForId(4 as Protocol.DOM.NodeId)!;
        const slot2Node = domModel.nodeForId(5 as Protocol.DOM.NodeId)!;
        await expandAndFind(domTree, hostNode);
        await expandAndFind(domTree, hostNode.shadowRoots()[0]);
        await expandAndFind(domTree, slot1Node);
        await expandAndFind(domTree, slot2Node);
        const slot1Children = (): string[] => describeChildren(requireTreeElement(domTree, slot1Node));
        const slot2Children = (): string[] => describeChildren(requireTreeElement(domTree, slot2Node));
        assert.deepEqual(slot1Children(), ['</slot>']);
        assert.deepEqual(slot2Children(), ['</slot>']);

        const span = {nodeType: Node.ELEMENT_NODE, nodeName: 'SPAN', backendNodeId: 6 as Protocol.DOM.BackendNodeId};
        const h1 = {nodeType: Node.ELEMENT_NODE, nodeName: 'H1', backendNodeId: 7 as Protocol.DOM.BackendNodeId};
        const text = {nodeType: Node.TEXT_NODE, nodeName: '#text', backendNodeId: 8 as Protocol.DOM.BackendNodeId};

        domModel.childNodeInserted(
            2 as Protocol.DOM.NodeId, 0 as Protocol.DOM.NodeId,
            makeNodePayload(6, 'SPAN', {parentId: 2 as Protocol.DOM.NodeId, attributes: ['slot', 'slot2']}));
        domModel.distributedNodesUpdated(5 as Protocol.DOM.NodeId, [span]);
        domTree.updateModifiedNodes();
        await waitForTreeUpdates();
        assert.deepEqual(slot1Children(), ['</slot>']);
        assert.deepEqual(slot2Children(), ['\u21AA <span> reveal', '</slot>']);

        domModel.distributedNodesUpdated(5 as Protocol.DOM.NodeId, [span, h1, text]);
        domTree.updateModifiedNodes();
        await waitForTreeUpdates();
        assert.deepEqual(slot2Children(),
                         ['\u21AA <span> reveal', '\u21AA <h1> reveal', '\u21AA #text reveal', '</slot>']);

        // Order follows the distributedNodes order reported by the backend.
        domModel.distributedNodesUpdated(5 as Protocol.DOM.NodeId, [h1, span]);
        domTree.updateModifiedNodes();
        await waitForTreeUpdates();
        assert.deepEqual(slot2Children(), ['\u21AA <h1> reveal', '\u21AA <span> reveal', '</slot>']);

        // Reassigning to slot1 moves the links over.
        domModel.distributedNodesUpdated(5 as Protocol.DOM.NodeId, []);
        domModel.distributedNodesUpdated(4 as Protocol.DOM.NodeId, [span]);
        domTree.updateModifiedNodes();
        await waitForTreeUpdates();
        assert.deepEqual(slot2Children(), ['</slot>']);
        assert.deepEqual(slot1Children(), ['\u21AA <span> reveal', '</slot>']);
      } finally {
        domTree.detach();
      }
    });

    it('updates the "Show all nodes" label on DOM mutations while paginated and loads all via the button', async () => {
      // Mirrors legacy elements/elements-panel-limited-children.
      const {domTree, domModel} = setupDOMTreeWidget(target);
      try {
        domTree.omitRootDOMNode = true;
        const children = Array.from({length: 10}, (_, i) => makeNodePayload(10 + i, 'DIV', {
                                                    parentId: 2 as Protocol.DOM.NodeId,
                                                    attributes: ['id', `id${i + 1}`],
                                                    children: [makeNodePayload(30 + i, '#text', {
                                                      parentId: (10 + i) as Protocol.DOM.NodeId,
                                                      nodeType: Node.TEXT_NODE,
                                                      nodeValue: String(i + 1),
                                                    })],
                                                  }));
        const dataPayload =
            makeNodePayload(2, 'DIV', {parentId: 3 as Protocol.DOM.NodeId, attributes: ['id', 'data'], children});
        const bodyPayload = makeNodePayload(3, 'BODY', {parentId: 1 as Protocol.DOM.NodeId, children: [dataPayload]});
        const rootNode = SDK.DOMModel.DOMNode.create(domModel, null, false, makeDocumentPayload(1, [bodyPayload]));
        domTree.rootDOMNode = rootNode;
        domTree.performUpdate();
        await waitForTreeUpdates();

        const dataNode = domModel.nodeForId(2 as Protocol.DOM.NodeId)!;
        domTree.setExpandedChildrenLimit(dataNode, 5);
        await expandAndFind(domTree, dataNode);
        const dataChildren = (): string[] => describeChildren(requireTreeElement(domTree, dataNode));
        assert.deepEqual(dataChildren(), [
          '<div id="id1">',
          '<div id="id2">',
          '<div id="id3">',
          '<div id="id4">',
          '<div id="id5">',
          '[Show all nodes (5 more)]',
          '</div>',
        ]);

        // Protocol events produced by the legacy insertNode() page function:
        // append <a>#50, remove #id2, insert <a>#51 before #id1, move #51 to the end, then back before #id1.
        const anchor = (id: number): Protocol.DOM.Node =>
            makeNodePayload(id, 'A', {parentId: 2 as Protocol.DOM.NodeId});
        domModel.childNodeInserted(2 as Protocol.DOM.NodeId, 19 as Protocol.DOM.NodeId, anchor(50));
        domModel.childNodeRemoved(2 as Protocol.DOM.NodeId, 11 as Protocol.DOM.NodeId);
        domModel.childNodeInserted(2 as Protocol.DOM.NodeId, 0 as Protocol.DOM.NodeId, anchor(51));
        domModel.childNodeRemoved(2 as Protocol.DOM.NodeId, 51 as Protocol.DOM.NodeId);
        domModel.childNodeInserted(2 as Protocol.DOM.NodeId, 50 as Protocol.DOM.NodeId, anchor(51));
        domModel.childNodeRemoved(2 as Protocol.DOM.NodeId, 51 as Protocol.DOM.NodeId);
        domModel.childNodeInserted(2 as Protocol.DOM.NodeId, 0 as Protocol.DOM.NodeId, anchor(51));
        domTree.updateModifiedNodes();
        await waitForTreeUpdates();

        assert.deepEqual(dataChildren(), [
          '<a>',
          '<div id="id1">',
          '<div id="id3">',
          '<div id="id4">',
          '<div id="id5">',
          '[Show all nodes (6 more)]',
          '</div>',
        ]);

        const expandAllTreeElement =
            requireTreeElement(domTree, dataNode)
                .children()
                .find(child => child.listItemElement.classList.contains('elements-tree-expand-all'));
        assert.exists(expandAllTreeElement);
        const button = expandAllTreeElement.listItemElement.querySelector('devtools-button');
        assert.exists(button);
        button.click();
        await waitForTreeUpdates();

        assert.isAtLeast(domTree.expandedChildrenLimit(dataNode), 11);
        assert.deepEqual(dataChildren(), [
          '<a>',
          '<div id="id1">',
          '<div id="id3">',
          '<div id="id4">',
          '<div id="id5">',
          '<div id="id6">',
          '<div id="id7">',
          '<div id="id8">',
          '<div id="id9">',
          '<div id="id10">',
          '<a>',
          '</div>',
        ]);
      } finally {
        domTree.detach();
      }
    });

    it('switches an inline text element to separate child tree elements after a Range split', async () => {
      // Mirrors legacy elements/modify-chardata (testModifyViaRange).
      const {domTree, domModel} = setupDOMTreeWidget(target);
      try {
        const textPayload = makeNodePayload(3, '#text', {
          parentId: 2 as Protocol.DOM.NodeId,
          nodeType: Node.TEXT_NODE,
          nodeValue: 'Lorem ipsum dolor sit amet',
        });
        const divPayload = makeNodePayload(
            2, 'DIV', {parentId: 1 as Protocol.DOM.NodeId, attributes: ['id', 'rangenode'], children: [textPayload]});
        const rootNode =
            SDK.DOMModel.DOMNode.create(domModel, null, false, makeNodePayload(1, 'BODY', {children: [divPayload]}));
        domTree.rootDOMNode = rootNode;
        domTree.setNodeExpanded(rootNode, true);
        domTree.performUpdate();
        await waitForTreeUpdates();

        const divNode = domModel.nodeForId(2 as Protocol.DOM.NodeId)!;
        let divTreeElement = requireTreeElement(domTree, divNode);
        // Initially, the single text child is rendered inline in the element title.
        assert.isFalse(divTreeElement.isExpandable());
        assert.lengthOf(divTreeElement.children(), 0);
        assert.strictEqual(
            treeWidgetOf(divTreeElement)?.contentElement.querySelector('.webkit-html-text-node')?.textContent,
            'Lorem ipsum dolor sit amet');

        // range.deleteContents() + range.insertNode(span) produce these protocol events.
        domModel.characterDataModified(3 as Protocol.DOM.NodeId, 'Lorem ipslor sit amet');
        domModel.characterDataModified(3 as Protocol.DOM.NodeId, 'Lorem ips');
        domModel.childNodeInserted(
            2 as Protocol.DOM.NodeId, 3 as Protocol.DOM.NodeId,
            makeNodePayload(4, '#text',
                            {parentId: 2 as Protocol.DOM.NodeId, nodeType: Node.TEXT_NODE, nodeValue: 'lor sit amet'}));
        domModel.childNodeInserted(2 as Protocol.DOM.NodeId, 3 as Protocol.DOM.NodeId, makeNodePayload(5, 'SPAN', {
                                     parentId: 2 as Protocol.DOM.NodeId,
                                     children: [makeNodePayload(6, '#text', {
                                       parentId: 5 as Protocol.DOM.NodeId,
                                       nodeType: Node.TEXT_NODE,
                                       nodeValue: 'test',
                                     })],
                                   }));
        domTree.updateModifiedNodes();
        await waitForTreeUpdates();

        divTreeElement = requireTreeElement(domTree, divNode);
        assert.isTrue(divTreeElement.isExpandable());
        divTreeElement = await expandAndFind(domTree, divNode);
        assert.isNull(treeWidgetOf(divTreeElement)?.contentElement.querySelector('.webkit-html-text-node'));
        assert.deepEqual(describeChildren(divTreeElement), ['"Lorem ips"', '<span>', '"lor sit amet"', '</div>']);
        const spanTreeElement = divTreeElement.children()[1];
        assert.isFalse(spanTreeElement.isExpandable());
        assert.strictEqual(
            treeWidgetOf(spanTreeElement)?.contentElement.querySelector('.webkit-html-text-node')?.textContent, 'test');
      } finally {
        domTree.detach();
      }
    });

    it('does not fire onSelectedNodeChanged when a child is appended to the parent of the selected node', async () => {
      // Mirrors legacy elements/node-reselect-on-append-child.
      const {domTree, domModel} = setupDOMTreeWidget(target);
      try {
        domTree.selectEnabled = true;
        const firstPayload = makeNodePayload(3, 'DIV', {
          parentId: 2 as Protocol.DOM.NodeId,
          attributes: ['id', 'first'],
          children: [makeNodePayload(
              4, '#text', {parentId: 3 as Protocol.DOM.NodeId, nodeType: Node.TEXT_NODE, nodeValue: 'First Child'})],
        });
        const parentPayload = makeNodePayload(2, 'DIV', {parentId: 1 as Protocol.DOM.NodeId, children: [firstPayload]});
        const rootNode =
            SDK.DOMModel.DOMNode.create(domModel, null, false, makeNodePayload(1, 'BODY', {children: [parentPayload]}));
        domTree.rootDOMNode = rootNode;
        domTree.setNodeExpanded(rootNode, true);
        domTree.performUpdate();
        await waitForTreeUpdates();

        const parentNode = domModel.nodeForId(2 as Protocol.DOM.NodeId)!;
        const firstNode = domModel.nodeForId(3 as Protocol.DOM.NodeId)!;
        await expandAndFind(domTree, parentNode);
        domTree.selectDOMNode(firstNode);
        await waitForTreeUpdates();
        assert.strictEqual(domTree.selectedDOMNode(), firstNode);
        assert.isTrue(requireTreeElement(domTree, firstNode).listItemElement.classList.contains('selected'));

        const selectionChanged = sinon.spy();
        domTree.onSelectedNodeChanged = selectionChanged;

        domModel.childNodeInserted(2 as Protocol.DOM.NodeId, 3 as Protocol.DOM.NodeId,
                                   makeNodePayload(5, 'DIV', {parentId: 2 as Protocol.DOM.NodeId}));
        domTree.updateModifiedNodes();
        await waitForTreeUpdates();

        // The parent's children were re-rendered...
        assert.deepEqual(describeChildren(requireTreeElement(domTree, parentNode)),
                         ['<div id="first">', '<div>', '</div>']);
        // ...but the selection was preserved without an onSelectedNodeChanged notification.
        sinon.assert.notCalled(selectionChanged);
        assert.strictEqual(domTree.selectedDOMNode(), firstNode);
        assert.isTrue(requireTreeElement(domTree, firstNode).listItemElement.classList.contains('selected'));
      } finally {
        domTree.detach();
      }
    });

    it('starts dragging the node and hides the overlay highlight on dragstart', async () => {
      const {domTree, domModel} = setupDOMTreeWidget(target);
      const hideHighlight = sinon.stub(SDK.OverlayModel.OverlayModel, 'hideDOMNodeHighlight');
      try {
        const rootNode =
            SDK.DOMModel.DOMNode.create(domModel, null, false, makeNodePayload(1, 'BODY', {
                                          children: [
                                            makeNodePayload(2, 'SPAN', {parentId: 1 as Protocol.DOM.NodeId}),
                                            makeNodePayload(3, 'P', {parentId: 1 as Protocol.DOM.NodeId}),
                                          ],
                                        }));
        domTree.rootDOMNode = rootNode;
        domTree.setNodeExpanded(rootNode, true);
        domTree.performUpdate();
        await waitForTreeUpdates();

        const spanNode = rootNode.children()![0];
        const spanTreeElement = requireTreeElement(domTree, spanNode);
        assert.isTrue(spanTreeElement.listItemElement.draggable);

        const dataTransfer = new DataTransfer();
        const setData = sinon.spy(dataTransfer, 'setData');
        spanTreeElement.listItemElement.dispatchEvent(
            new DragEvent('dragstart', {dataTransfer, bubbles: true, cancelable: true}));
        assert.strictEqual(domTree.nodeBeingDragged(), spanNode);
        sinon.assert.calledOnceWithExactly(setData, 'text/plain', sinon.match.string);
        assert.include(dataTransfer.getData('text/plain'), '<span>');
        sinon.assert.calledOnce(hideHighlight);
      } finally {
        domTree.detach();
      }
    });
  });

  describe('snapshot mode', () => {
    // Mirrors the configuration used for DOM snapshots rendered in the AI
    // assistance chat.
    function setupSnapshotDOMTreeWidget(target: SDK.Target.Target, {expandRoot = true} = {}):
        {domTree: Elements.DOMTreeWidget.DOMTreeWidget, domModel: SDK.DOMModel.DOMModel} {
      const {domTree, domModel} = setupDOMTreeWidget(target);
      domTree.selectEnabled = true;
      domTree.hideGutter = true;
      domTree.maxTreeDepth = 2;
      domTree.enableContextMenu = false;
      domTree.showComments = false;
      domTree.showAIButton = false;
      domTree.disableEdits = true;
      domTree.expandRoot = expandRoot;
      return {domTree, domModel};
    }

    it('auto-expands the root node in snapshot mode', async () => {
      const {domTree, domModel} = setupSnapshotDOMTreeWidget(target);
      try {
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'BODY',
          children: [{nodeId: 2, nodeName: 'DIV'}],
        });
        const snapshot = await rootNode.takeSnapshot();
        domTree.rootDOMNode = snapshot;
        domTree.performUpdate();
        await waitForTreeUpdates();

        assert.isTrue(domTree.isNodeExpanded(snapshot));
        const rootTreeElements = getInternalTree(domTree).rootElement().children();
        assert.lengthOf(rootTreeElements, 1);
        assert.strictEqual(treeWidgetOf(rootTreeElements[0])?.node, snapshot);
        assert.isTrue(rootTreeElements[0].expanded, 'Root element should be expanded in snapshot mode');
        assert.deepEqual(describeChildren(rootTreeElements[0]), ['<div>', '</body>']);
      } finally {
        domTree.detach();
      }
    });

    it('limits depth to root + 1 level in snapshot mode', async () => {
      const {domTree, domModel} = setupSnapshotDOMTreeWidget(target);
      try {
        // Root -> Child -> GrandChild
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'BODY',
          children: [{nodeId: 2, nodeName: 'DIV', children: [{nodeId: 3, nodeName: 'SPAN'}]}],
        });
        const snapshot = await rootNode.takeSnapshot();
        const childSnapshot = snapshot.children()![0];
        const grandChildSnapshot = childSnapshot.children()![0];
        assert.strictEqual(grandChildSnapshot.nodeName(), 'SPAN');

        domTree.rootDOMNode = snapshot;
        domTree.performUpdate();
        await waitForTreeUpdates();

        const rootTreeElement = requireTreeElement(domTree, snapshot);
        assert.isTrue(rootTreeElement.isExpandable(), 'Root should be expandable');
        const childTreeElement = requireTreeElement(domTree, childSnapshot);
        assert.isFalse(childTreeElement.isExpandable(), 'Child should NOT be expandable due to depth limit');
        assert.lengthOf(childTreeElement.children(), 0, 'Child should not have children populated');
        // No closing tag is rendered for the depth-limited child.
        assert.deepEqual(describeChildren(rootTreeElement), ['<div>', '</body>']);

        // Explicitly expanding the child does not reveal the grandchild either.
        domTree.setNodeExpanded(childSnapshot, true);
        await waitForTreeUpdates();
        assert.isNull(findTreeElement(domTree, grandChildSnapshot));
      } finally {
        domTree.detach();
      }
    });

    it('allows ShadowRoot to exceed depth limit', async () => {
      const {domTree, domModel} = setupSnapshotDOMTreeWidget(target, {expandRoot: false});
      try {
        // Root -> ShadowRoot -> Child -> GrandChild
        const rootNode =
            SDK.DOMModel.DOMNode.create(domModel, null, false, makeNodePayload(1, 'DIV', {
                                          shadowRoots: [makeNodePayload(2, '#shadow-root', {
                                            parentId: 1 as Protocol.DOM.NodeId,
                                            nodeType: Node.DOCUMENT_FRAGMENT_NODE,
                                            shadowRootType: Protocol.DOM.ShadowRootType.Open,
                                            children: [makeNodePayload(3, 'SPAN', {
                                              parentId: 2 as Protocol.DOM.NodeId,
                                              children: [makeNodePayload(4, 'B', {parentId: 3 as Protocol.DOM.NodeId})],
                                            })],
                                          })],
                                        }));
        const snapshot = await rootNode.takeSnapshot();
        const shadowRootSnapshot = snapshot.shadowRoots()[0];
        assert.strictEqual(shadowRootSnapshot.nodeName(), '#shadow-root');
        const childSnapshot = shadowRootSnapshot.children()![0];
        const grandChildSnapshot = childSnapshot.children()![0];

        domTree.rootDOMNode = snapshot;
        domTree.setNodeExpanded(snapshot, true);
        domTree.setNodeExpanded(shadowRootSnapshot, true);
        domTree.setNodeExpanded(childSnapshot, true);
        domTree.performUpdate();
        await waitForTreeUpdates();

        const rootTreeElement = requireTreeElement(domTree, snapshot);
        assert.isTrue(rootTreeElement.isExpandable(), 'Host should be expandable');
        assert.deepEqual(describeChildren(rootTreeElement), ['#shadow-root (open)', '</div>']);

        const shadowRootTreeElement = requireTreeElement(domTree, shadowRootSnapshot);
        assert.isTrue(shadowRootTreeElement.isExpandable(), 'ShadowRoot should be expandable (exception)');
        assert.deepEqual(describeChildren(shadowRootTreeElement), ['<span>']);

        const childTreeElement = requireTreeElement(domTree, childSnapshot);
        assert.isFalse(childTreeElement.isExpandable(), 'Child inside ShadowRoot should NOT be expandable');
        assert.isNull(findTreeElement(domTree, grandChildSnapshot));
      } finally {
        domTree.detach();
      }
    });

    it('disables drag and drop and the context menu for snapshot nodes', async () => {
      const {domTree, domModel} = setupSnapshotDOMTreeWidget(target);
      try {
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'BODY',
          children: [{nodeId: 2, nodeName: 'DIV'}],
        });
        const snapshot = await rootNode.takeSnapshot();
        const childSnapshot = snapshot.children()![0];
        domTree.rootDOMNode = snapshot;
        domTree.performUpdate();
        await waitForTreeUpdates();

        const rootTreeElement = requireTreeElement(domTree, snapshot);
        const childTreeElement = requireTreeElement(domTree, childSnapshot);
        assert.isFalse(rootTreeElement.listItemElement.draggable);
        assert.isFalse(childTreeElement.listItemElement.draggable);
        assert.isFalse(domTree.isValidDragSource(childSnapshot));

        const dataTransfer = new DataTransfer();
        const setData = sinon.spy(dataTransfer, 'setData');
        childTreeElement.listItemElement.dispatchEvent(
            new DragEvent('dragstart', {dataTransfer, bubbles: true, cancelable: true}));
        assert.isNull(domTree.nodeBeingDragged());
        sinon.assert.notCalled(setData);

        const contextMenu = await domTree.showContextMenu(
            childSnapshot, new MouseEvent('contextmenu', {bubbles: true, cancelable: true}));
        assert.isUndefined(contextMenu);
      } finally {
        domTree.detach();
      }
    });
  });

  it('expands nodes recursively on recursive expand event', async () => {
    const {domTree, domModel} = setupDOMTreeWidget(target);
    try {
      const rootNode = createTestDOMTree(domModel, {
        nodeId: 1,
        nodeName: 'DIV',
        children: [
          {
            nodeId: 2,
            nodeName: 'SECTION',
            children: [
              {
                nodeId: 3,
                nodeName: 'SPAN',
                children: [
                  {nodeId: 4, nodeName: 'B'},
                ],
              },
            ],
          },
        ],
      });
      const sectionChildren = rootNode.children();
      assert.exists(sectionChildren);
      const sectionNode = sectionChildren[0];
      const spanChildren = sectionNode.children();
      assert.exists(spanChildren);
      const spanNode = spanChildren[0];

      domTree.rootDOMNode = rootNode;
      domTree.performUpdate();
      await waitForTreeUpdates();

      assert.isFalse(domTree.isNodeExpanded(rootNode));
      assert.isFalse(domTree.isNodeExpanded(sectionNode));
      assert.isFalse(domTree.isNodeExpanded(spanNode));

      const rootTreeElement = requireTreeElement(domTree, rootNode);
      await rootTreeElement.expandRecursively();
      await waitForTreeUpdates();

      assert.isTrue(domTree.isNodeExpanded(rootNode));
      assert.isTrue(domTree.isNodeExpanded(sectionNode));
      assert.isTrue(domTree.isNodeExpanded(spanNode));
    } finally {
      domTree.detach();
    }
  });

  it('fires onElementExpanded when expanding nodes recursively', async () => {
    const {domTree, domModel} = setupDOMTreeWidget(target);
    try {
      const rootNode = createTestDOMTree(domModel, {
        nodeId: 1,
        nodeName: 'DIV',
        children: [
          {
            nodeId: 2,
            nodeName: 'SECTION',
            children: [
              {nodeId: 3, nodeName: 'SPAN'},
            ],
          },
        ],
      });
      domTree.rootDOMNode = rootNode;
      domTree.performUpdate();
      await waitForTreeUpdates();

      const onElementExpanded = sinon.spy(domTree, 'onElementExpanded');
      await domTree.expandRecursively(rootNode);
      await waitForTreeUpdates();

      sinon.assert.called(onElementExpanded);
    } finally {
      domTree.detach();
    }
  });

  describe('Edit as HTML preservation across tree updates', () => {
    async function setupEditAsHTML() {
      const {domTree, domModel} = setupDOMTreeWidget(target);
      const rootNode = createTestDOMTree(domModel, {
        nodeId: 1,
        nodeName: 'DIV',
        attributes: ['id', 'root'],
        children: [
          {nodeId: 2, nodeName: 'P', attributes: ['class', 'a'], children: [{nodeId: 4, nodeName: 'B'}]},
          {nodeId: 3, nodeName: 'SPAN', attributes: ['class', 'b']},
        ],
      });
      const [pNode, spanNode] = rootNode.children()!;
      const getOuterHTMLStub = sinon.stub(pNode, 'getOuterHTML').resolves('<p class="a"><b></b></p>');
      const setOuterHTMLSpy = sinon.stub(pNode, 'setOuterHTML');

      domTree.rootDOMNode = rootNode;
      domTree.selectEnabled = true;
      domTree.setNodeExpanded(rootNode, true);
      domTree.selectDOMNode(pNode);
      domTree.performUpdate();
      await waitForTreeUpdates();

      const pWidget = findElementsTreeWidget(domTree, pNode);
      assert.exists(pWidget);

      domTree.toggleEditAsHTML(pNode);
      await waitForTreeUpdates();

      const editorEl = pWidget.contentElement.querySelector('devtools-text-editor');
      assert.exists(editorEl);
      editorEl.dispatch({changes: {from: 0, to: editorEl.state.doc.length, insert: '<p class="edited"></p>'}});
      assert.strictEqual(editorEl.state.doc.toString(), '<p class="edited"></p>');

      return {domTree, pNode, spanNode, pWidget, editorEl, getOuterHTMLStub, setOuterHTMLSpy};
    }

    it('preserves edits when hovering nodes or leaving the tree', async () => {
      const {domTree, pNode, spanNode, pWidget, editorEl} = await setupEditAsHTML();
      try {
        domTree.setHoveredNode(spanNode);
        await waitForTreeUpdates();
        assert.strictEqual(findElementsTreeWidget(domTree, pNode), pWidget);
        assert.isTrue(pWidget.isEditing);
        assert.strictEqual(editorEl.state.doc.toString(), '<p class="edited"></p>');

        domTree.setHoveredNode(pNode);
        await waitForTreeUpdates();
        assert.strictEqual(editorEl.state.doc.toString(), '<p class="edited"></p>');

        domTree.setHoveredNode(null);
        await waitForTreeUpdates();
        assert.strictEqual(editorEl.state.doc.toString(), '<p class="edited"></p>');
      } finally {
        domTree.multilineEditing()?.cancel();
        domTree.detach();
      }
    });

    it('preserves edits when resizing the tree', async () => {
      const {domTree, pWidget, editorEl} = await setupEditAsHTML();
      try {
        domTree.visibleWidth = 500;
        domTree.onResize();
        await waitForTreeUpdates();
        assert.isTrue(pWidget.isEditing);
        assert.strictEqual(editorEl.state.doc.toString(), '<p class="edited"></p>');
      } finally {
        domTree.multilineEditing()?.cancel();
        domTree.detach();
      }
    });

    it('preserves edits when re-selecting the edited node', async () => {
      const {domTree, pNode, pWidget, editorEl} = await setupEditAsHTML();
      try {
        domTree.selectDOMNode(pNode);
        await waitForTreeUpdates();
        assert.strictEqual(findElementsTreeWidget(domTree, pNode), pWidget);
        assert.isTrue(pWidget.isEditing);
        assert.strictEqual(editorEl.state.doc.toString(), '<p class="edited"></p>');
      } finally {
        domTree.multilineEditing()?.cancel();
        domTree.detach();
      }
    });

    it('commits edited markup when clicking another row', async () => {
      const {domTree, spanNode, pWidget, setOuterHTMLSpy} = await setupEditAsHTML();
      try {
        const spanTreeEl = requireTreeElement(domTree, spanNode);
        spanTreeEl.listItemElement.dispatchEvent(
            new MouseEvent('mousedown', {bubbles: true, composed: true, cancelable: true}));
        await waitForTreeUpdates();
        assert.isFalse(pWidget.isEditing);
        sinon.assert.calledOnceWithMatch(setOuterHTMLSpy, '<p class="edited"></p>');
      } finally {
        domTree.multilineEditing()?.cancel();
        domTree.detach();
      }
    });

    it('commits edited markup when another node is selected programmatically', async () => {
      const {domTree, spanNode, pWidget, setOuterHTMLSpy} = await setupEditAsHTML();
      try {
        domTree.selectDOMNode(spanNode);
        await waitForTreeUpdates();
        assert.isFalse(pWidget.isEditing);
        sinon.assert.calledOnceWithMatch(setOuterHTMLSpy, '<p class="edited"></p>');
      } finally {
        domTree.multilineEditing()?.cancel();
        domTree.detach();
      }
    });

    it('loads fresh outerHTML when reopening Edit as HTML', async () => {
      const {domTree, pNode, pWidget, getOuterHTMLStub} = await setupEditAsHTML();
      try {
        domTree.multilineEditing()?.cancel();
        await waitForTreeUpdates();

        getOuterHTMLStub.resolves('<p class="fresh"></p>');
        domTree.toggleEditAsHTML(pNode);
        await waitForTreeUpdates();
        const reopenedEditorEl = pWidget.contentElement.querySelector('devtools-text-editor');
        assert.exists(reopenedEditorEl);
        assert.strictEqual(reopenedEditorEl.state.doc.toString(), '<p class="fresh"></p>');
      } finally {
        domTree.multilineEditing()?.cancel();
        domTree.detach();
      }
    });
  });

  describe('inline attribute editing preservation across tree updates', () => {
    async function setupInlineAttributeEditing() {
      const {domTree, domModel} = setupDOMTreeWidget(target);
      const rootNode = createTestDOMTree(domModel, {
        nodeId: 1,
        nodeName: 'DIV',
        attributes: ['id', 'root'],
        children: [
          {nodeId: 2, nodeName: 'P', attributes: ['class', 'a'], children: [{nodeId: 4, nodeName: 'B'}]},
          {nodeId: 3, nodeName: 'SPAN', attributes: ['class', 'b']},
        ],
      });
      const [pNode, spanNode] = rootNode.children()!;
      const setAttributeSpy = sinon.stub(pNode, 'setAttribute');

      domTree.rootDOMNode = rootNode;
      domTree.selectEnabled = true;
      domTree.setNodeExpanded(rootNode, true);
      domTree.setNodeExpanded(pNode, true);
      domTree.selectDOMNode(pNode);
      domTree.performUpdate();
      await waitForTreeUpdates();

      const pWidget = findElementsTreeWidget(domTree, pNode);
      assert.exists(pWidget);

      domTree.startEditing(pNode, 'class');
      await waitForTreeUpdates();
      assert.isTrue(pWidget.isEditing);
      const editingEl = pWidget.contentElement.querySelector<HTMLElement>('.being-edited');
      assert.exists(editingEl);
      editingEl.textContent = 'class="edited"';

      return {domTree, domModel, pNode, spanNode, pWidget, editingEl, setAttributeSpy};
    }

    it('preserves inline edits when hovering another row', async () => {
      const {domTree, pNode, spanNode, pWidget, editingEl} = await setupInlineAttributeEditing();
      try {
        const spanTreeEl = requireTreeElement(domTree, spanNode);
        spanTreeEl.listItemElement.dispatchEvent(new MouseEvent('mousemove', {bubbles: true, composed: true}));
        await waitForTreeUpdates();
        assert.strictEqual(findElementsTreeWidget(domTree, pNode), pWidget);
        assert.isTrue(pWidget.isEditing);
        assert.strictEqual(editingEl.textContent, 'class="edited"');
      } finally {
        pWidget.editing?.cancel();
        domTree.detach();
      }
    });

    it('preserves inline edits when a child node is inserted into the edited element', async () => {
      const {domTree, domModel, pNode, pWidget, editingEl} = await setupInlineAttributeEditing();
      try {
        domModel.childNodeInserted(pNode.id, 4 as Protocol.DOM.NodeId, {
          nodeId: 5 as Protocol.DOM.NodeId,
          backendNodeId: 5 as Protocol.DOM.BackendNodeId,
          nodeType: Node.ELEMENT_NODE,
          nodeName: 'I',
          localName: 'i',
          nodeValue: '',
          childNodeCount: 0,
        });
        domTree.updateModifiedNodes();
        await waitForTreeUpdates();
        assert.strictEqual(findElementsTreeWidget(domTree, pNode), pWidget);
        assert.isTrue(pWidget.isEditing);
        assert.strictEqual(editingEl.textContent, 'class="edited"');
      } finally {
        pWidget.editing?.cancel();
        domTree.detach();
      }
    });

    it('commits the edited attribute when clicking another row', async () => {
      const {domTree, spanNode, pWidget, setAttributeSpy} = await setupInlineAttributeEditing();
      try {
        const spanTreeEl = requireTreeElement(domTree, spanNode);
        spanTreeEl.listItemElement.dispatchEvent(
            new MouseEvent('mousedown', {bubbles: true, composed: true, cancelable: true}));
        await waitForTreeUpdates();
        assert.isFalse(pWidget.isEditing);
        sinon.assert.calledOnceWithMatch(setAttributeSpy, 'class', 'class="edited"');
      } finally {
        pWidget.editing?.cancel();
        domTree.detach();
      }
    });
  });

  describe('row update isolation', () => {
    it('does not call requestUpdate on unchanged sibling rows when a sibling changes or tree re-renders', async () => {
      const {domTree, domModel} = setupDOMTreeWidget(target);
      try {
        const rootNode = createTestDOMTree(domModel, {
          nodeId: 1,
          nodeName: 'DIV',
          children: [
            {nodeId: 2, nodeName: 'P', attributes: ['class', 'initial']},
            {nodeId: 3, nodeName: 'SPAN'},
          ],
        });
        const [pNode, spanNode] = rootNode.children()!;
        domTree.rootDOMNode = rootNode;
        domTree.setNodeExpanded(rootNode, true);
        domTree.performUpdate();
        await waitForTreeUpdates();

        const pWidget = findElementsTreeWidget(domTree, pNode);
        const spanWidget = findElementsTreeWidget(domTree, spanNode);
        const closingWidget = findElementsTreeWidget(domTree, rootNode, true);
        assert.exists(pWidget);
        assert.exists(spanWidget);
        assert.exists(closingWidget);

        const pRequestUpdateSpy = sinon.spy(pWidget, 'requestUpdate');
        const spanRequestUpdateSpy = sinon.spy(spanWidget, 'requestUpdate');
        const closingRequestUpdateSpy = sinon.spy(closingWidget, 'requestUpdate');

        // A plain tree re-render should not trigger updates on unchanged rows.
        domTree.performUpdate();
        await waitForTreeUpdates();
        sinon.assert.notCalled(pRequestUpdateSpy);
        sinon.assert.notCalled(spanRequestUpdateSpy);
        sinon.assert.notCalled(closingRequestUpdateSpy);

        // Modifying one sibling should update only that row, not the unchanged sibling or closing tag.
        domModel.attributeModified(pNode.id, 'class', 'updated');
        domTree.updateModifiedNodes();
        await waitForTreeUpdates();
        sinon.assert.called(pRequestUpdateSpy);
        sinon.assert.notCalled(spanRequestUpdateSpy);
        sinon.assert.notCalled(closingRequestUpdateSpy);
      } finally {
        domTree.detach();
      }
    });

    it('toggles the starting-style adorner on AffectedByStartingStylesFlagUpdated without updating unchanged siblings',
       async () => {
         const {domTree, domModel} = setupDOMTreeWidget(target);
         try {
           const rootNode = createTestDOMTree(domModel, {
             nodeId: 1,
             nodeName: 'DIV',
             children: [
               {nodeId: 2, nodeName: 'P'},
               {nodeId: 3, nodeName: 'SPAN'},
             ],
           });
           const [pNode, spanNode] = rootNode.children()!;
           domTree.rootDOMNode = rootNode;
           domTree.setNodeExpanded(rootNode, true);
           domTree.performUpdate();
           await waitForTreeUpdates();

           const pWidget = findElementsTreeWidget(domTree, pNode);
           const spanWidget = findElementsTreeWidget(domTree, spanNode);
           assert.exists(pWidget);
           assert.exists(spanWidget);
           assert.isNull(pWidget.contentElement.querySelector('.starting-style'));

           const spanRequestUpdateSpy = sinon.spy(spanWidget, 'requestUpdate');

           domModel.affectedByStartingStylesFlagUpdated(pNode.id, true);
           await waitForTreeUpdates();
           assert.exists(pWidget.contentElement.querySelector('.starting-style'));
           sinon.assert.notCalled(spanRequestUpdateSpy);

           domModel.affectedByStartingStylesFlagUpdated(pNode.id, false);
           await waitForTreeUpdates();
           assert.isNull(pWidget.contentElement.querySelector('.starting-style'));
           sinon.assert.notCalled(spanRequestUpdateSpy);
         } finally {
           domTree.detach();
         }
       });
  });

  describe('DocumentUpdated', () => {
    it('resets selection and expansion on DocumentUpdated', async () => {
      const {domTree, domModel} = setupDOMTreeWidget(target);
      try {
        const doc = createTestDOMTree(domModel, {
                      nodeId: 1,
                      nodeType: Node.DOCUMENT_NODE,
                      nodeName: '#document',
                      children: [
                        {
                          nodeId: 2,
                          nodeName: 'HTML',
                          children: [
                            {
                              nodeId: 3,
                              nodeName: 'BODY',
                              children: [
                                {
                                  nodeId: 4,
                                  nodeName: 'DIV',
                                  children: [{nodeId: 5, nodeName: 'SPAN'}],
                                },
                              ],
                            },
                          ],
                        },
                      ],
                    }) as SDK.DOMModel.DOMDocument;
        sinon.stub(domModel, 'existingDocument').returns(doc);
        const body = doc.children()![0].children()![0];
        const div = body.children()![0];
        const span = div.children()![0];

        domTree.rootDOMNode = doc;
        domTree.selectDOMNode(span);
        domTree.setNodeExpanded(body, true);
        domTree.setNodeExpanded(div, true);
        domTree.performUpdate();
        await waitForTreeUpdates();

        assert.strictEqual(domTree.selectedDOMNode(), span);
        assert.isTrue(domTree.isNodeExpanded(body));
        assert.isTrue(domTree.isNodeExpanded(div));

        domModel.dispatchEventToListeners(SDK.DOMModel.Events.DocumentUpdated, domModel);
        domTree.performUpdate();
        await waitForTreeUpdates();

        assert.isNull(domTree.selectedDOMNode());
        assert.isFalse(domTree.isNodeExpanded(body));
        assert.isFalse(domTree.isNodeExpanded(div));
        assert.strictEqual(domTree.rootDOMNode, doc);
        assert.isFalse(domTree.empty());
      } finally {
        domTree.detach();
      }
    });
  });

  describe('OOPIF child DOMModel', () => {
    function makeProtocolNode(
        nodeId: number,
        nodeName: string,
        {
          parentId,
          backendNodeId = nodeId + 1000,
          nodeType = nodeName === '#text' ? Node.TEXT_NODE :
              nodeName === '#document'    ? Node.DOCUMENT_NODE :
                                            Node.ELEMENT_NODE,
          attributes,
          nodeValue = '',
          documentURL,
          frameId,
          children,
        }: {
          parentId?: number,
          backendNodeId?: number,
          nodeType?: number,
          attributes?: string[],
          nodeValue?: string,
          documentURL?: string,
          frameId?: string,
          children?: Protocol.DOM.Node[],
        } = {},
        ): Protocol.DOM.Node {
      return {
        nodeId: nodeId as Protocol.DOM.NodeId,
        parentId: parentId as Protocol.DOM.NodeId | undefined,
        backendNodeId: backendNodeId as Protocol.DOM.BackendNodeId,
        nodeType,
        nodeName,
        localName: nodeType === Node.TEXT_NODE || nodeType === Node.DOCUMENT_NODE ? '' : nodeName.toLowerCase(),
        nodeValue,
        attributes,
        documentURL,
        frameId: frameId as Protocol.Page.FrameId | undefined,
        childNodeCount: children?.length ?? 0,
        children,
      };
    }

    function makeFramePayload(id: string, url: string, parentId?: string): Protocol.Page.Frame {
      const parsed = new URL(url);
      return {
        id: id as Protocol.Page.FrameId,
        parentId: parentId as Protocol.Page.FrameId | undefined,
        loaderId: 'LOADER_ID' as Protocol.Network.LoaderId,
        url,
        domainAndRegistry: parsed.hostname,
        securityOrigin: parsed.origin,
        mimeType: 'text/html',
        secureContextType: Protocol.Page.SecureContextType.Secure,
        crossOriginIsolatedContextType: Protocol.Page.CrossOriginIsolatedContextType.Isolated,
        gatedAPIFeatures: [],
      };
    }

    const pageUrl = 'http://127.0.0.1:8000/devtools/oopif/resources/page.html';
    const childUrl = 'http://devtools.oopif.test:8000/devtools/oopif/resources/iframe.html';

    async function setupParentAndChildModels(): Promise<{
      domTree: Elements.DOMTreeWidget.DOMTreeWidget,
      rootDoc: SDK.DOMModel.DOMDocument,
      pageDomModel: SDK.DOMModel.DOMModel,
      childDomModel: SDK.DOMModel.DOMModel,
      childTarget: SDK.Target.Target,
      childDocumentRequested: Promise<void>,
      releaseChildDocument: () => void,
    }> {
      const pageFrameId = 'FRAME_PAGE';
      const childFrameId = 'FRAME_PAGE_IFRAME';
      const childSessionId = 'oopif-child';

      const pageDocument = makeProtocolNode(1, '#document', {
        documentURL: pageUrl,
        frameId: pageFrameId,
        children: [
          makeProtocolNode(2, 'HTML', {
            parentId: 1,
            children: [
              makeProtocolNode(3, 'HEAD', {parentId: 2}),
              makeProtocolNode(4, 'BODY', {
                parentId: 2,
                children: [
                  makeProtocolNode(5, 'DIV', {
                    parentId: 4,
                    children: [
                      makeProtocolNode(6, 'IFRAME', {
                        parentId: 5,
                        attributes: ['id', 'page-iframe', 'src', childUrl],
                        frameId: childFrameId,
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        ],
      });

      const childDocument = makeProtocolNode(1, '#document', {
        documentURL: childUrl,
        frameId: childFrameId,
        children: [
          makeProtocolNode(2, 'HTML', {
            parentId: 1,
            children: [
              makeProtocolNode(3, 'HEAD', {parentId: 2}),
              makeProtocolNode(4, 'BODY', {
                parentId: 2,
                children: [
                  makeProtocolNode(5, '#text', {parentId: 4, nodeValue: 'IFRAME'}),
                ],
              }),
            ],
          }),
        ],
      });

      const childDocRequested = Promise.withResolvers<void>();
      const childDocGate = Promise.withResolvers<void>();

      const connection = new MockCDPConnection();
      connection.setSuccessHandler('Page.enable', () => ({}));
      connection.setSuccessHandler('DOM.enable', () => ({}));
      connection.setSuccessHandler('DOM.requestChildNodes', () => ({}));
      connection.setSuccessHandler('Page.getResourceTree', (_params, sessionId) => {
        if (sessionId === childSessionId) {
          return {frameTree: {frame: makeFramePayload(childFrameId, childUrl, pageFrameId), resources: []}};
        }
        return {frameTree: {frame: makeFramePayload(pageFrameId, pageUrl), resources: []}};
      });
      connection.setSuccessHandler('DOM.getDocument', async (_params, sessionId) => {
        if (sessionId === childSessionId) {
          childDocRequested.resolve();
          await childDocGate.promise;
          return {root: childDocument};
        }
        return {root: pageDocument};
      });
      connection.setSuccessHandler('DOM.getFrameOwner', (params, sessionId) => {
        if (!sessionId && params.frameId === childFrameId) {
          return {nodeId: 6 as Protocol.DOM.NodeId, backendNodeId: 1006 as Protocol.DOM.BackendNodeId};
        }
        throw new Error(`Unexpected getFrameOwner(${params.frameId}) on session ${sessionId}`);
      });

      const pageTarget = createTarget({
        id: 'page-parent' as Protocol.Target.TargetID,
        url: pageUrl,
        connection,
      });
      const childTarget = createTarget({
        id: childSessionId as Protocol.Target.TargetID,
        parentTarget: pageTarget,
        url: childUrl,
      });

      const waitForResources = (frameTarget: SDK.Target.Target): Promise<unknown> => {
        const model = frameTarget.model(SDK.ResourceTreeModel.ResourceTreeModel)!;
        return model.cachedResourcesLoaded() ? Promise.resolve() :
                                               model.once(SDK.ResourceTreeModel.Events.CachedResourcesLoaded);
      };
      await Promise.all([waitForResources(pageTarget), waitForResources(childTarget)]);

      const pageDomModel = pageTarget.model(SDK.DOMModel.DOMModel)!;
      const childDomModel = childTarget.model(SDK.DOMModel.DOMModel)!;

      const domTree = new Elements.DOMTreeWidget.DOMTreeWidget();
      domTree.markAsRoot();
      renderElementIntoDOM(domTree);
      domTree.performUpdate();
      assert.isTrue(domTree.empty());

      domTree.modelAdded(pageDomModel);
      await pageDomModel.requestDocument();
      domTree.modelAdded(childDomModel);

      const rootDoc = pageDomModel.existingDocument()!;
      assert.strictEqual(domTree.rootDOMNode, rootDoc);
      assert.isFalse(domTree.empty());
      await waitForTreeUpdates();

      return {
        domTree,
        rootDoc,
        pageDomModel,
        childDomModel,
        childTarget,
        childDocumentRequested: childDocRequested.promise,
        releaseChildDocument: () => childDocGate.resolve(),
      };
    }

    it('renders a late cross-model contentDocument attached via NodeInserted', async () => {
      const {
        domTree,
        pageDomModel,
        childDomModel,
        childTarget,
        childDocumentRequested,
        releaseChildDocument,
      } = await setupParentAndChildModels();
      try {
        await childDocumentRequested;

        const pageHtml = pageDomModel.nodeForId(2 as Protocol.DOM.NodeId)!;
        const pageBody = pageDomModel.nodeForId(4 as Protocol.DOM.NodeId)!;
        const pageDiv = pageDomModel.nodeForId(5 as Protocol.DOM.NodeId)!;
        const pageIframe = pageDomModel.nodeForId(6 as Protocol.DOM.NodeId)!;

        domTree.selectDOMNode(pageHtml);
        domTree.expand();
        domTree.setNodeExpanded(pageBody, true);
        domTree.setNodeExpanded(pageDiv, true);
        domTree.setNodeExpanded(pageIframe, true);
        domTree.performUpdate();
        await waitForTreeUpdates();

        assert.isNull(pageIframe.contentDocument());
        assert.deepEqual(describeChildren(requireTreeElement(domTree, pageIframe)), ['</iframe>']);

        const nodeInsertedPromise = childDomModel.once(SDK.DOMModel.Events.NodeInserted);
        releaseChildDocument();
        const insertedNode = await nodeInsertedPromise;
        const childDoc = childDomModel.existingDocument()!;
        assert.strictEqual(insertedNode, childDoc);
        assert.strictEqual(pageIframe.contentDocument(), childDoc);

        domTree.updateModifiedNodes();
        await waitForTreeUpdates();

        assert.deepEqual(describeChildren(requireTreeElement(domTree, pageIframe)), ['#document', '</iframe>']);
        assert.strictEqual(widgetText(findElementsTreeWidget(domTree, childDoc)), `#document (${childUrl})`);
      } finally {
        releaseChildDocument();
        domTree.detach();
        childTarget.dispose('test cleanup');
      }
    });

    it('awaits childDocumentPromiseForTesting in expandRecursively and renders cross-model contentDocument',
       async () => {
         const {
           domTree,
           rootDoc,
           pageDomModel,
           childDomModel,
           childTarget,
           childDocumentRequested,
           releaseChildDocument,
         } = await setupParentAndChildModels();
         try {
           await childDocumentRequested;

           const pageIframe = pageDomModel.nodeForId(6 as Protocol.DOM.NodeId)!;
           assert.exists(pageIframe.childDocumentPromiseForTesting);
           assert.isNull(pageIframe.contentDocument());

           let expandFinished = false;
           const expandPromise = domTree.expandRecursively(rootDoc).then(() => {
             expandFinished = true;
           });
           await Promise.resolve();
           await Promise.resolve();
           assert.isFalse(expandFinished);

           releaseChildDocument();
           await expandPromise;
           await waitForTreeUpdates();

           const childDoc = childDomModel.existingDocument()!;
           const childHtml = childDomModel.nodeForId(2 as Protocol.DOM.NodeId)!;
           const childBody = childDomModel.nodeForId(4 as Protocol.DOM.NodeId)!;
           assert.strictEqual(pageIframe.contentDocument(), childDoc);
           assert.deepEqual(describeChildren(requireTreeElement(domTree, pageIframe)), ['#document', '</iframe>']);
           assert.strictEqual(widgetText(findElementsTreeWidget(domTree, childDoc)), `#document (${childUrl})`);
           assert.deepEqual(describeChildren(requireTreeElement(domTree, childDoc)), ['<html>']);
           assert.deepEqual(describeChildren(requireTreeElement(domTree, childHtml)), ['<head>', '<body>', '</html>']);
           assert.isFalse(requireTreeElement(domTree, childBody).isExpandable());
           assert.strictEqual(findElementsTreeWidget(domTree, childBody)
                                  ?.contentElement.querySelector('.webkit-html-text-node')
                                  ?.textContent,
                              'IFRAME');
         } finally {
           releaseChildDocument();
           domTree.detach();
           childTarget.dispose('test cleanup');
         }
       });

    it('preserves root tree on child modelRemoved and clears it on root modelRemoved', async () => {
      const {
        domTree,
        rootDoc,
        pageDomModel,
        childDomModel,
        childTarget,
        childDocumentRequested,
        releaseChildDocument,
      } = await setupParentAndChildModels();
      try {
        await childDocumentRequested;
        releaseChildDocument();
        await childDomModel.requestDocument();

        // Removing the child OOPIF DOMModel must not clear the root document.
        domTree.modelRemoved(childDomModel);
        assert.strictEqual(domTree.rootDOMNode, rootDoc);
        assert.isFalse(domTree.empty());

        // Removing the root DOMModel clears the tree.
        domTree.modelRemoved(pageDomModel);
        assert.isNull(domTree.rootDOMNode);
        assert.isTrue(domTree.empty());
      } finally {
        releaseChildDocument();
        domTree.detach();
        childTarget.dispose('test cleanup');
      }
    });
  });
});

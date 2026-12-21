// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as Protocol from '../../generated/protocol.js';
import {assertScreenshot, renderElementIntoDOM, setTestUniverseForWidgets} from '../../testing/DOMHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {MockCDPConnection} from '../../testing/MockCDPConnection.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {setupSettingsHooks} from '../../testing/SettingsHelpers.js';
import {TestUniverse} from '../../testing/TestUniverse.js';
import {createViewFunctionStub} from '../../testing/ViewFunctionHelpers.js';
import * as UI from '../../ui/legacy/legacy.js';

import * as Accessibility from './accessibility.js';

const BACKEND_NODE_ID = 42 as Protocol.DOM.BackendNodeId;

describe('AXNodeSubPane', () => {
  setupLocaleHooks();
  setupSettingsHooks();
  setupRuntimeHooks();

  let universe: TestUniverse;
  let domModel: SDK.DOMModel.DOMModel;
  let accessibilityModel: SDK.AccessibilityModel.AccessibilityModel;

  beforeEach(() => {
    universe = new TestUniverse();
    setTestUniverseForWidgets(universe);
    sinon.stub(SDK.TargetManager.TargetManager, 'instance').returns(universe.targetManager);
    const target = universe.createTarget({connection: new MockCDPConnection()});
    const maybeDomModel = target.model(SDK.DOMModel.DOMModel);
    assert.exists(maybeDomModel);
    domModel = maybeDomModel;
    const maybeAccessibilityModel = target.model(SDK.AccessibilityModel.AccessibilityModel);
    assert.exists(maybeAccessibilityModel);
    accessibilityModel = maybeAccessibilityModel;
  });

  afterEach(() => {
    universe.dispose();
    Common.Revealer.RevealerRegistry.removeInstance();
  });

  it('passes empty state when shown', async () => {
    const viewFunction = createViewFunctionStub(Accessibility.AccessibilityNodeView.AXNodeSubPane);
    const pane = new Accessibility.AccessibilityNodeView.AXNodeSubPane(undefined, viewFunction);
    pane.markAsRoot();
    renderElementIntoDOM(pane);
    assert.strictEqual((await viewFunction.nextInput).state, 'no-node');
    pane.detach();
  });

  it('resets to no-node state when DOMNode changes', async () => {
    const viewFunction = createViewFunctionStub(Accessibility.AccessibilityNodeView.AXNodeSubPane);
    const pane = new Accessibility.AccessibilityNodeView.AXNodeSubPane(undefined, viewFunction);
    pane.axNode = new SDK.AccessibilityModel.AccessibilityNode(
        accessibilityModel, {nodeId: 'n1' as Protocol.Accessibility.AXNodeId, ignored: false, properties: []});
    await viewFunction.nextInput;

    pane.node = new SDK.DOMModel.DOMNode(domModel);
    assert.strictEqual((await viewFunction.nextInput).state, 'no-node');
  });

  it('passes ignored reasons to the view', async () => {
    const viewFunction = createViewFunctionStub(Accessibility.AccessibilityNodeView.AXNodeSubPane);
    const pane = new Accessibility.AccessibilityNodeView.AXNodeSubPane(undefined, viewFunction);
    pane.axNode = new SDK.AccessibilityModel.AccessibilityNode(accessibilityModel, {
      nodeId: 'ig' as Protocol.Accessibility.AXNodeId,
      ignored: true,
      role: {type: Protocol.Accessibility.AXValueType.Role, value: 'presentation'},
      ignoredReasons: [{
        name: Protocol.Accessibility.AXPropertyName.Hidden,
        value: {type: Protocol.Accessibility.AXValueType.Boolean, value: true},
      }],
    });
    const ignoredInput = await viewFunction.nextInput;
    assert.strictEqual(ignoredInput.state, 'ignored');
  });

  it('passes exposed properties to the view', async () => {
    const viewFunction = createViewFunctionStub(Accessibility.AccessibilityNodeView.AXNodeSubPane);
    const pane = new Accessibility.AccessibilityNodeView.AXNodeSubPane(undefined, viewFunction);
    pane.axNode = new SDK.AccessibilityModel.AccessibilityNode(accessibilityModel, {
      nodeId: 'ex' as Protocol.Accessibility.AXNodeId,
      ignored: false,
      name: {type: Protocol.Accessibility.AXValueType.ComputedString, value: 'Submit'},
      role: {type: Protocol.Accessibility.AXValueType.Role, value: 'button'},
      properties: [],
    });
    const exposedInput = await viewFunction.nextInput;
    if (exposedInput.state !== 'exposed') {
      assert.fail(`Expected exposed state, got ${exposedInput.state}`);
    }
    assert.deepEqual(exposedInput.properties.map(p => p.name), ['name', 'role']);
  });

  it('resolves related DOM nodes and reveals them via onRevealNode', async () => {
    const relatedDomNode = new SDK.DOMModel.DOMNode(domModel);
    sinon.stub(domModel, 'pushNodesByBackendIdsToFrontend').withArgs(new Set([BACKEND_NODE_ID])).resolves(new Map([
      [BACKEND_NODE_ID, relatedDomNode],
    ]));
    const revealStub = sinon.stub(Common.Revealer.RevealerRegistry.instance(), 'reveal').resolves();

    const viewFunction = createViewFunctionStub(Accessibility.AccessibilityNodeView.AXNodeSubPane);
    const pane = new Accessibility.AccessibilityNodeView.AXNodeSubPane(undefined, viewFunction);
    pane.axNode = new SDK.AccessibilityModel.AccessibilityNode(accessibilityModel, {
      nodeId: 'rel' as Protocol.Accessibility.AXNodeId,
      ignored: false,
      properties: [{
        name: Protocol.Accessibility.AXPropertyName.Labelledby,
        value: {
          type: Protocol.Accessibility.AXValueType.NodeList,
          relatedNodes: [{backendDOMNodeId: BACKEND_NODE_ID, text: 'Label'}],
        },
      }],
    });
    let input = await viewFunction.nextInput;
    if (input.state === 'exposed' && !input.resolvedNodes.has(BACKEND_NODE_ID)) {
      input = await viewFunction.nextInput;
    }
    if (input.state !== 'exposed') {
      assert.fail(`Expected exposed state, got ${input.state}`);
    }
    assert.strictEqual(input.resolvedNodes.get(BACKEND_NODE_ID), relatedDomNode);
    input.onRevealNode(BACKEND_NODE_ID);
    sinon.assert.calledOnceWithExactly(revealStub, relatedDomNode, false);
  });
});

describe('AccessibilityNodeView view', () => {
  setupLocaleHooks();

  it('renders empty state when state is no-node', () => {
    const container = document.createElement('div');
    renderElementIntoDOM(container);
    Accessibility.AccessibilityNodeView.DEFAULT_VIEW({state: 'no-node'}, undefined, container);
    assert.isTrue(container.classList.contains('ax-subpane'));
    assert.isTrue(container.classList.contains('accessibility-computed'));
    assert.isTrue(container.classList.contains('ax-ignored-node-pane'));
    const emptyWidget = container.querySelector('devtools-widget');
    assert.exists(emptyWidget);
    const widgetInstance = UI.Widget.Widget.get(emptyWidget);
    assert.instanceOf(widgetInstance, UI.EmptyWidget.EmptyWidget);
    assert.include(widgetInstance.contentElement.textContent, 'No accessibility node');
  });

  function renderSampleIgnoredView(onRevealNode: sinon.SinonStub = sinon.stub()): HTMLDivElement {
    const container = document.createElement('div');
    renderElementIntoDOM(container);
    Accessibility.AccessibilityNodeView.DEFAULT_VIEW(
        {
          state: 'ignored',
          roleName: 'presentation',
          ignoredReasons: [
            {
              name: 'ariaHiddenElement' as Protocol.Accessibility.AXPropertyName,
              value: {type: Protocol.Accessibility.AXValueType.Boolean, value: true},
            },
            {
              name: 'presentationalRole' as Protocol.Accessibility.AXPropertyName,
              value: {type: Protocol.Accessibility.AXValueType.Boolean, value: true},
            },
            {
              name: 'activeModalDialog' as Protocol.Accessibility.AXPropertyName,
              value: {
                type: Protocol.Accessibility.AXValueType.Idref,
                value: 'dialog-1',
                relatedNodes: [{backendDOMNodeId: BACKEND_NODE_ID, text: 'Modal dialog'}],
              },
            },
          ],
          resolvedNodes: new Map(),
          onRevealNode,
        },
        undefined,
        container,
    );
    return container;
  }

  it('renders ignored state empty widget', () => {
    const container = renderSampleIgnoredView();

    const emptyWidget = container.querySelector('devtools-widget');
    assert.exists(emptyWidget);
    const widgetInstance = UI.Widget.Widget.get(emptyWidget);
    assert.instanceOf(widgetInstance, UI.EmptyWidget.EmptyWidget);
    assert.include(widgetInstance.contentElement.textContent, 'Accessibility node not exposed');
  });

  it('renders ignored reasons in devtools-tree', () => {
    const container = renderSampleIgnoredView();

    const tree = container.querySelector('devtools-tree');
    assert.exists(tree);
    tree.flushPendingUpdatesForTesting();

    const rootChildren = tree.getInternalTreeOutlineForTest().rootElement().children();
    assert.lengthOf(rootChildren, 3);
    assert.strictEqual(rootChildren[0].listItemElement.textContent, 'Element is aria-hidden');
    assert.strictEqual(rootChildren[1].listItemElement.textContent, 'Element has role=presentation');
  });

  it('reveals related node on Enter', () => {
    const onRevealNode = sinon.stub();
    const container = renderSampleIgnoredView(onRevealNode);

    const tree = container.querySelector('devtools-tree');
    assert.exists(tree);
    tree.flushPendingUpdatesForTesting();

    const rootChildren = tree.getInternalTreeOutlineForTest().rootElement().children();
    const modalChildren = rootChildren[2].children();
    assert.lengthOf(modalChildren, 1);
    modalChildren[0].onenter();
    sinon.assert.calledOnceWithExactly(onRevealNode, BACKEND_NODE_ID);
  });

  it('renders properties, value sources, and IDRefs in DEFAULT_VIEW', () => {
    const container = document.createElement('div');
    renderElementIntoDOM(container);
    Accessibility.AccessibilityNodeView.DEFAULT_VIEW(
        {
          state: 'exposed',
          properties: [
            {
              name: 'name',
              value: {
                type: Protocol.Accessibility.AXValueType.ComputedString,
                value: 'Line 1\nLine 2',
                sources: [
                  {
                    type: Protocol.Accessibility.AXValueSourceType.Attribute,
                    attribute: 'aria-labelledby',
                    attributeValue: {
                      type: Protocol.Accessibility.AXValueType.IdrefList,
                      value: 'label-1 missing-id',
                      relatedNodes: [{backendDOMNodeId: BACKEND_NODE_ID, idref: 'label-1', text: 'Line 1'}],
                    },
                  },
                  {
                    type: Protocol.Accessibility.AXValueSourceType.Attribute,
                    attribute: 'aria-label',
                    value: {type: Protocol.Accessibility.AXValueType.ComputedString, value: 'Ignored label'},
                    superseded: true,
                  },
                  {type: Protocol.Accessibility.AXValueSourceType.Placeholder, attribute: 'placeholder', invalid: true},
                ],
              },
            },
            {name: 'role', value: {type: Protocol.Accessibility.AXValueType.Role, value: 'button'}},
          ],
          resolvedNodes: new Map(),
          onRevealNode: sinon.stub(),
        },
        undefined,
        container,
    );

    const tree = container.querySelector('devtools-tree');
    assert.exists(tree);
    tree.flushPendingUpdatesForTesting();
    const [nameElement] = tree.getInternalTreeOutlineForTest().rootElement().children();
    assert.isTrue(nameElement.selected);
    assert.isTrue(nameElement.expanded);
    assert.strictEqual(nameElement.listItemElement.textContent, 'Name:\xA0"Line 1\u21B5Line 2"');

    const sourceChildren = nameElement.children();
    assert.lengthOf(sourceChildren, 3);
    assert.isTrue(sourceChildren[1].listItemElement.classList.contains('ax-value-source-superseded'));
    assert.isTrue(sourceChildren[2].listItemElement.classList.contains('ax-value-source-invalid'));
    assert.include(sourceChildren[2].listItemElement.textContent, 'Not specified');
    const idrefChildren = sourceChildren[0].children();
    assert.lengthOf(idrefChildren, 2);
    assert.include(idrefChildren[0].listItemElement.textContent, '"Line 1"');
    assert.exists(idrefChildren[1].listItemElement.querySelector('.invalid'));
  });

  it('updates an existing value source with warning icon, value, and invalid styling in DEFAULT_VIEW', () => {
    const container = document.createElement('div');
    renderElementIntoDOM(container, {includeCommonStyles: true});

    Accessibility.AccessibilityNodeView.DEFAULT_VIEW(
        {
          state: 'exposed',
          properties: [
            {
              name: 'name',
              value: {
                type: Protocol.Accessibility.AXValueType.ComputedString,
                value: '',
                sources: [
                  {
                    type: Protocol.Accessibility.AXValueSourceType.RelatedElement,
                    attribute: 'aria-labelledby',
                  },
                ],
              },
            },
          ],
          resolvedNodes: new Map(),
          onRevealNode: sinon.stub(),
        },
        undefined,
        container,
    );

    const tree = container.querySelector('devtools-tree');
    assert.exists(tree);
    tree.flushPendingUpdatesForTesting();
    let [sourceElement] = tree.getInternalTreeOutlineForTest().rootElement().children()[0].children();
    assert.notExists(sourceElement.listItemElement.querySelector('devtools-icon'));
    assert.include(sourceElement.listItemElement.textContent, 'Not specified');

    Accessibility.AccessibilityNodeView.DEFAULT_VIEW(
        {
          state: 'exposed',
          properties: [
            {
              name: 'name',
              value: {
                type: Protocol.Accessibility.AXValueType.ComputedString,
                value: 'Click me',
                sources: [
                  {
                    type: Protocol.Accessibility.AXValueSourceType.RelatedElement,
                    attribute: 'aria-labelledby',
                    attributeValue: {
                      type: Protocol.Accessibility.AXValueType.String,
                      value: 'does-not-exist',
                    },
                    invalid: true,
                  },
                  {
                    type: Protocol.Accessibility.AXValueSourceType.Attribute,
                    attribute: 'aria-label',
                    value: {
                      type: Protocol.Accessibility.AXValueType.ComputedString,
                      value: 'Click me',
                    },
                  },
                ],
              },
            },
          ],
          resolvedNodes: new Map(),
          onRevealNode: sinon.stub(),
        },
        undefined,
        container,
    );
    tree.flushPendingUpdatesForTesting();

    const sourceChildren = tree.getInternalTreeOutlineForTest().rootElement().children()[0].children();
    sourceElement = sourceChildren[0];
    assert.isTrue(sourceElement.listItemElement.classList.contains('ax-value-source-invalid'));
    assert.isFalse(sourceElement.listItemElement.classList.contains('ax-value-source-unused'));
    assert.strictEqual(sourceElement.listItemElement.textContent, 'aria-labelledby:\xA0"does-not-exist"\xA0');
    const icon = sourceElement.listItemElement.querySelector('devtools-icon');
    assert.exists(icon);
    assert.strictEqual(icon.getAttribute('name'), 'warning-filled');
    assert.strictEqual(getComputedStyle(icon).left, '0px');
    assert.strictEqual(getComputedStyle(icon).marginRight, '4px');
    const nameSpan = sourceElement.listItemElement.querySelector('.ax-name');
    assert.exists(nameSpan);
    assert.strictEqual(getComputedStyle(nameSpan).marginLeft, '0px');
    const siblingNameSpan = sourceChildren[1].listItemElement.querySelector('.ax-name');
    assert.exists(siblingNameSpan);
    assert.strictEqual(icon.getBoundingClientRect().left, siblingNameSpan.getBoundingClientRect().left);
    assert.include(getComputedStyle(sourceElement.listItemElement).textDecorationLine, 'line-through');
    assert.strictEqual(getComputedStyle(sourceElement.listItemElement).display, 'flex');
    assert.strictEqual(getComputedStyle(sourceElement.listItemElement).alignItems, 'center');
  });

  it('renders exposed properties screenshot', async () => {
    const widget = renderElementIntoDOM(new UI.Widget.VBox(), {
      includeCommonStyles: true,
      width: 600,
      height: 400,
    });
    Accessibility.AccessibilityNodeView.DEFAULT_VIEW(
        {
          state: 'exposed',
          properties: [
            {
              name: 'name',
              value: {
                type: Protocol.Accessibility.AXValueType.ComputedString,
                value: 'Submit',
                sources: [
                  {
                    type: Protocol.Accessibility.AXValueSourceType.Attribute,
                    attribute: 'aria-labelledby',
                    attributeValue: {
                      type: Protocol.Accessibility.AXValueType.IdrefList,
                      value: 'missing-id',
                    },
                  },
                  {
                    type: Protocol.Accessibility.AXValueSourceType.Attribute,
                    attribute: 'aria-label',
                    value: {type: Protocol.Accessibility.AXValueType.ComputedString, value: 'Ignored label'},
                    superseded: true,
                  },
                  {
                    type: Protocol.Accessibility.AXValueSourceType.Placeholder,
                    attribute: 'placeholder',
                    invalid: true,
                  },
                ],
              },
            },
            {name: 'role', value: {type: Protocol.Accessibility.AXValueType.Role, value: 'button'}},
            {name: 'focusable', value: {type: Protocol.Accessibility.AXValueType.Boolean, value: true}},
          ],
          resolvedNodes: new Map(),
          onRevealNode: sinon.stub(),
        },
        undefined,
        widget.contentElement,
    );
    const tree = widget.contentElement.querySelector('devtools-tree');
    assert.exists(tree);
    tree.flushPendingUpdatesForTesting();
    await UI.Widget.Widget.allUpdatesComplete;
    await assertScreenshot('accessibility/accessibility_node_view.png');
  });
});

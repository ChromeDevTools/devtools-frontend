// Copyright 2023 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as SDK from '../../core/sdk/sdk.js';
import * as Protocol from '../../generated/protocol.js';
import {assertScreenshot, raf, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {render} from '../../ui/lit/lit.js';

import * as PanelsCommon from './common.js';

describe('DOMLinkifier', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  describe('linking view transition pseudo nodes', () => {
    let viewTransitionNode: sinon.SinonStubbedInstance<SDK.DOMModel.DOMNode>;
    beforeEach(() => {
      viewTransitionNode = sinon.createStubInstance(SDK.DOMModel.DOMNode, {
        nodeType: Node.ELEMENT_NODE,
        pseudoType: Protocol.DOM.PseudoType.ViewTransitionGroup,
        localName: '::view-transition-group',
        nodeName: '::view-transition-group',
        pseudoIdentifier: 'root',
        shadowRootType: null,
        nodeNameInCorrectCase: '::view-transition-group',
      });
      viewTransitionNode.isViewTransitionPseudoNode.returns(true);
    });
    it('includes pseudo identifier in the label', async () => {
      const domLinkifier = PanelsCommon.DOMLinkifier.Linkifier.instance({forceNew: true});
      const container = document.createElement('div');
      render(domLinkifier.linkify(viewTransitionNode), container);
      renderElementIntoDOM(container);
      await raf();

      const el = container.firstElementChild as HTMLElement;
      assert.strictEqual(el.deepInnerText(), '::view-transition-group(root)');
    });

    it('does not include ancestor name for a view transition pseudo', async () => {
      const domLinkifier = PanelsCommon.DOMLinkifier.Linkifier.instance({forceNew: true});

      const container = document.createElement('div');
      render(domLinkifier.linkify(viewTransitionNode), container);
      renderElementIntoDOM(container);
      await raf();

      const el = container.firstElementChild as HTMLElement;
      const nodeLabel = el.shadowRoot?.querySelector('.node-label-name');
      assert.isNull(nodeLabel);
    });
  });

  it('can linkify DOM node with text content correctly', async () => {
    const domLinkifier = PanelsCommon.DOMLinkifier.Linkifier.instance({forceNew: true});
    const node = sinon.createStubInstance(SDK.DOMModel.DOMNode, {
      nodeType: Node.ELEMENT_NODE,
    });

    const container = document.createElement('div');
    render(
        domLinkifier.linkify(node, {
          textContent: 'sample content',
        }),
        container);
    renderElementIntoDOM(container);
    await raf();

    const el = container.firstElementChild as HTMLElement;
    assert.strictEqual(el.deepInnerText(), 'sample content');
  });

  describe('DOMNodeLink screenshots', () => {
    function createLongDOMNode(): sinon.SinonStubbedInstance<SDK.DOMModel.DOMNode> {
      const node = sinon.createStubInstance(SDK.DOMModel.DOMNode, {
        nodeType: Node.ELEMENT_NODE,
        nodeNameInCorrectCase: 'div',
      });
      node.getAttribute.withArgs('id').returns('application-workspace-layout-shell-container');
      node.getAttribute.withArgs('class').returns(
          'surface-elevated theme-default spacing-comfortable responsive-grid-wrapper primary-navigation-region');
      return node;
    }

    it('truncates a long DOM node label at max-width in a wide container', async () => {
      const widget = new PanelsCommon.DOMLinkifier.DOMNodeLink(undefined, createLongDOMNode());
      renderElementIntoDOM(widget, {includeCommonStyles: true, width: 640, height: 60});
      await raf();

      await assertScreenshot('panels/common/dom-linkifier-long-label.png');
    });

    it('clamps a long DOM node label to a narrow container', async () => {
      const widget = new PanelsCommon.DOMLinkifier.DOMNodeLink(undefined, createLongDOMNode());
      renderElementIntoDOM(widget, {includeCommonStyles: true, width: 240, height: 60});
      await raf();

      await assertScreenshot('panels/common/dom-linkifier-narrow-container.png');
    });
  });
});

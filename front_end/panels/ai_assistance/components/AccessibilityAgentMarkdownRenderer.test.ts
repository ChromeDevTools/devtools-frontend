// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import * as Platform from '../../../core/platform/platform.js';
import * as SDK from '../../../core/sdk/sdk.js';
import type * as Protocol from '../../../generated/protocol.js';
import {renderElementIntoDOM} from '../../../testing/DOMHelpers.js';
import {expectCall, expectCalled} from '../../../testing/ExpectStubCall.js';
import {setupGlobalTestUniverseHooks} from '../../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../../testing/LocaleHelpers.js';
import {someMutations} from '../../../testing/MutationHelpers.js';
import * as Marked from '../../../third_party/marked/marked.js';
import * as MarkdownView from '../../../ui/components/markdown_view/markdown_view.js';
import {html} from '../../../ui/lit/lit.js';
import * as PanelsCommon from '../../common/common.js';
import * as AiAssistance from '../ai_assistance.js';

const {urlString} = Platform.DevToolsPath;

describe('AccessibilityAgentMarkdownRenderer', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  describe('link', () => {
    const renderToElem = (string: string): Element => {
      const component = new MarkdownView.MarkdownView.MarkdownView();
      renderElementIntoDOM(component, {allowMultipleChildren: true});
      component.data = {
        tokens: Marked.Marked.lexer(string),
        renderer: new AiAssistance.AccessibilityAgentMarkdownRenderer(urlString`https://example.com`),
      };
      for (const el of component.shadowRoot?.children ?? []) {
        if (el.nodeType === Node.ELEMENT_NODE && el.tagName !== 'STYLE') {
          return el;
        }
      }

      assert.fail('No Element node found');
    };

    it('linkifies nodes using #node-ID', async () => {
      const targetManager = SDK.TargetManager.TargetManager.instance();
      const mockDomModel = sinon.createStubInstance(SDK.DOMModel.DOMModel);

      const mockTarget = {
        model: (modelClass: unknown) => {
          if (modelClass === SDK.DOMModel.DOMModel) {
            return mockDomModel;
          }
          return null;
        },
      } as unknown as SDK.Target.Target;

      sinon.stub(targetManager, 'primaryPageTarget').returns(mockTarget);

      const mockNode = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      mockNode.securityOrigin.returns(SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'));

      mockDomModel.pushNodesByBackendIdsToFrontend.resolves(new Map([
        [23 as Protocol.DOM.BackendNodeId, mockNode],
      ]));

      const linkifyStub =
          sinon.stub(PanelsCommon.DOMLinkifier.Linkifier.instance(), 'linkify').returns(html`<span>LINKIFIED</span>`);

      const el = renderToElem('[text](#node-23)');

      // Wait for the `until` directive to render the linkified node.
      await someMutations(el);

      sinon.assert.calledOnce(mockDomModel.pushNodesByBackendIdsToFrontend);
      sinon.assert.calledOnce(linkifyStub);
      assert.include(el.textContent, 'LINKIFIED');
    });

    it('does not linkify nodes if the node belongs to a different origin', async () => {
      const targetManager = SDK.TargetManager.TargetManager.instance();
      const mockDomModel = sinon.createStubInstance(SDK.DOMModel.DOMModel);

      const mockTarget = {
        model: (modelClass: unknown) => {
          if (modelClass === SDK.DOMModel.DOMModel) {
            return mockDomModel;
          }
          return null;
        },
      } as unknown as SDK.Target.Target;

      sinon.stub(targetManager, 'primaryPageTarget').returns(mockTarget);

      const mockNode = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      const originChecked =
          expectCall(mockNode.securityOrigin,
                     {fakeFn: () => SDK.SecurityOrigin.SecurityOrigin.create('https://cross-origin.com')});

      mockDomModel.pushNodesByBackendIdsToFrontend.resolves(new Map([
        [23 as Protocol.DOM.BackendNodeId, mockNode],
      ]));

      const linkifyStub =
          sinon.stub(PanelsCommon.DOMLinkifier.Linkifier.instance(), 'linkify').returns(html`<span>LINKIFIED</span>`);

      const el = renderToElem('[text](#node-23)');

      await originChecked;

      sinon.assert.calledOnce(mockDomModel.pushNodesByBackendIdsToFrontend);
      sinon.assert.notCalled(linkifyStub);
      assert.include(el.textContent, 'text');
      assert.notInclude(el.textContent, 'LINKIFIED');
    });

    it('does not linkify nodes if the document is a data URL', async () => {
      const targetManager = SDK.TargetManager.TargetManager.instance();
      const mockDomModel = sinon.createStubInstance(SDK.DOMModel.DOMModel);

      const mockTarget = {
        model: (modelClass: unknown) => {
          if (modelClass === SDK.DOMModel.DOMModel) {
            return mockDomModel;
          }
          return null;
        },
      } as unknown as SDK.Target.Target;

      sinon.stub(targetManager, 'primaryPageTarget').returns(mockTarget);

      const mockNode = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      const originChecked = expectCall(mockNode.securityOrigin,
                                       {fakeFn: () => SDK.SecurityOrigin.SecurityOrigin.create('data:text/html,foo')});

      mockDomModel.pushNodesByBackendIdsToFrontend.resolves(new Map([
        [23 as Protocol.DOM.BackendNodeId, mockNode],
      ]));

      const linkifyStub =
          sinon.stub(PanelsCommon.DOMLinkifier.Linkifier.instance(), 'linkify').returns(html`<span>LINKIFIED</span>`);

      const component = new MarkdownView.MarkdownView.MarkdownView();
      renderElementIntoDOM(component, {allowMultipleChildren: true});

      component.data = {
        tokens: Marked.Marked.lexer('[text](#node-23)'),
        renderer: new AiAssistance.AccessibilityAgentMarkdownRenderer(urlString`data:text/html,foo`),
      };

      await originChecked;

      sinon.assert.notCalled(linkifyStub);
    });

    it('does not linkify nodes if they are different data URLs', async () => {
      const targetManager = SDK.TargetManager.TargetManager.instance();
      const mockDomModel = sinon.createStubInstance(SDK.DOMModel.DOMModel);

      const mockTarget = {
        model: (modelClass: unknown) => {
          if (modelClass === SDK.DOMModel.DOMModel) {
            return mockDomModel;
          }
          return null;
        },
      } as unknown as SDK.Target.Target;

      sinon.stub(targetManager, 'primaryPageTarget').returns(mockTarget);

      const mockNode = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      mockNode.securityOrigin.returns(SDK.SecurityOrigin.SecurityOrigin.create('data:text/html,bar'));

      mockDomModel.pushNodesByBackendIdsToFrontend.resolves(new Map([
        [23 as Protocol.DOM.BackendNodeId, mockNode],
      ]));

      const linkifyStub =
          sinon.stub(PanelsCommon.DOMLinkifier.Linkifier.instance(), 'linkify').returns(html`<span>LINKIFIED</span>`);

      const component = new MarkdownView.MarkdownView.MarkdownView();
      renderElementIntoDOM(component, {allowMultipleChildren: true});

      const pushNodesPromise = expectCalled(mockDomModel.pushNodesByBackendIdsToFrontend);

      component.data = {
        tokens: Marked.Marked.lexer('[text](#node-23)'),
        renderer: new AiAssistance.AccessibilityAgentMarkdownRenderer(urlString`data:text/html,foo`),
      };

      await pushNodesPromise;

      sinon.assert.notCalled(linkifyStub);
      assert.include(component.shadowRoot?.textContent, 'text');
    });

    it('falls back to text if node is not found', async () => {
      const targetManager = SDK.TargetManager.TargetManager.instance();
      const mockDomModel = sinon.createStubInstance(SDK.DOMModel.DOMModel);

      const mockTarget = {
        model: (modelClass: unknown) => {
          if (modelClass === SDK.DOMModel.DOMModel) {
            return mockDomModel;
          }
          return null;
        },
      } as unknown as SDK.Target.Target;
      sinon.stub(targetManager, 'primaryPageTarget').returns(mockTarget);
      const nodesMap = new Map<Protocol.DOM.BackendNodeId, SDK.DOMModel.DOMNode|null>();
      // The renderer gives up synchronously once the lookup in the result map misses.
      const nodeLookedUp = expectCall(sinon.stub(nodesMap, 'get'));
      mockDomModel.pushNodesByBackendIdsToFrontend.resolves(nodesMap);
      const linkifyStub =
          sinon.stub(PanelsCommon.DOMLinkifier.Linkifier.instance(), 'linkify').returns(html`<span>LINKIFIED</span>`);
      const el = renderToElem('[text](#node-23)');
      await nodeLookedUp;
      sinon.assert.notCalled(linkifyStub);
      assert.include(el.textContent, 'text');
    });

    it('linkifies paths using #path-PATH', async () => {
      const targetManager = SDK.TargetManager.TargetManager.instance();
      const mockDomModel = sinon.createStubInstance(SDK.DOMModel.DOMModel);

      const mockTarget = {
        model: (modelClass: unknown) => {
          if (modelClass === SDK.DOMModel.DOMModel) {
            return mockDomModel;
          }
          return null;
        },
      } as unknown as SDK.Target.Target;

      sinon.stub(targetManager, 'primaryPageTarget').returns(mockTarget);

      const mockNode = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      mockNode.securityOrigin.returns(SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'));

      mockDomModel.pushNodeByPathToFrontend.resolves(42 as Protocol.DOM.NodeId);
      mockDomModel.nodeForId.returns(mockNode);

      const linkifyStub = sinon.stub(PanelsCommon.DOMLinkifier.Linkifier.instance(), 'linkify')
                              .returns(html`<span>LINKIFIED_PATH</span>`);

      const el = renderToElem('[text](#path-1,HTML,1,BODY)');

      await someMutations(el);

      sinon.assert.calledOnce(mockDomModel.pushNodeByPathToFrontend);
      sinon.assert.calledOnce(linkifyStub);
      assert.include(el.textContent, 'LINKIFIED_PATH');
    });

    it('linkifies paths using #1,HTML (without #path- prefix)', async () => {
      const targetManager = SDK.TargetManager.TargetManager.instance();
      const mockDomModel = sinon.createStubInstance(SDK.DOMModel.DOMModel);

      const mockTarget = {
        model: (modelClass: unknown) => {
          if (modelClass === SDK.DOMModel.DOMModel) {
            return mockDomModel;
          }
          return null;
        },
      } as unknown as SDK.Target.Target;

      sinon.stub(targetManager, 'primaryPageTarget').returns(mockTarget);

      const mockNode = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      mockNode.securityOrigin.returns(SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'));

      mockDomModel.pushNodeByPathToFrontend.resolves(42 as Protocol.DOM.NodeId);
      mockDomModel.nodeForId.returns(mockNode);

      const linkifyStub = sinon.stub(PanelsCommon.DOMLinkifier.Linkifier.instance(), 'linkify')
                              .returns(html`<span>LINKIFIED_PATH</span>`);

      const el = renderToElem('[text](#1,HTML,1,BODY)');

      await someMutations(el);

      sinon.assert.calledOnce(mockDomModel.pushNodeByPathToFrontend);
      sinon.assert.calledWith(mockDomModel.pushNodeByPathToFrontend, '1,HTML,1,BODY');
      sinon.assert.calledOnce(linkifyStub);
      assert.include(el.textContent, 'LINKIFIED_PATH');
    });

    it('does not linkify paths if the node belongs to a different origin', async () => {
      const targetManager = SDK.TargetManager.TargetManager.instance();
      const mockDomModel = sinon.createStubInstance(SDK.DOMModel.DOMModel);

      const mockTarget = {
        model: (modelClass: unknown) => {
          if (modelClass === SDK.DOMModel.DOMModel) {
            return mockDomModel;
          }
          return null;
        },
      } as unknown as SDK.Target.Target;

      sinon.stub(targetManager, 'primaryPageTarget').returns(mockTarget);

      const mockNode = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      const originChecked =
          expectCall(mockNode.securityOrigin,
                     {fakeFn: () => SDK.SecurityOrigin.SecurityOrigin.create('https://cross-origin.com')});

      mockDomModel.pushNodeByPathToFrontend.resolves(42 as Protocol.DOM.NodeId);
      mockDomModel.nodeForId.returns(mockNode);

      const component = new MarkdownView.MarkdownView.MarkdownView();
      renderElementIntoDOM(component, {allowMultipleChildren: true});
      component.data = {
        tokens: Marked.Marked.lexer('[text](#path-1,HTML,1,BODY)'),
        renderer: new AiAssistance.AccessibilityAgentMarkdownRenderer(urlString`https://example.com`),
      };

      await originChecked;

      const el = component.shadowRoot?.querySelector('span');
      assert.exists(el);
      assert.include(el.textContent, 'text');
      assert.notInclude(el.textContent, 'LINKIFIED_PATH');
    });

    it('does not linkify non-integer node IDs', async () => {
      const targetManager = SDK.TargetManager.TargetManager.instance();
      const mockDomModel = sinon.createStubInstance(SDK.DOMModel.DOMModel);

      const mockTarget = {
        model: (modelClass: unknown) => {
          if (modelClass === SDK.DOMModel.DOMModel) {
            return mockDomModel;
          }
          return null;
        },
      } as unknown as SDK.Target.Target;

      sinon.stub(targetManager, 'primaryPageTarget').returns(mockTarget);

      const el = renderToElem('[text](#node-1.5)');

      sinon.assert.notCalled(mockDomModel.pushNodesByBackendIdsToFrontend);
      assert.include(el.textContent, 'text');
      assert.notInclude(el.textContent, 'LINKIFIED');
    });
  });
});

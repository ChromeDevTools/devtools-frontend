// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as SDK from '../../../core/sdk/sdk.js';
import {setupLocaleHooks} from '../../../testing/LocaleHelpers.js';
import {SnapshotTester} from '../../../testing/SnapshotTester.js';
import * as AiAssistance from '../ai_assistance.js';

describe('DOMNodeContext', function() {
  setupLocaleHooks();
  const snapshotTester = new SnapshotTester(this, import.meta);

  let element: sinon.SinonStubbedInstance<SDK.DOMModel.DOMNode>;
  let target: sinon.SinonStubbedInstance<SDK.Target.Target>;
  let domModel: sinon.SinonStubbedInstance<SDK.DOMModel.DOMModel>;

  beforeEach(() => {
    target = sinon.createStubInstance(SDK.Target.Target);
    target.model.returns(null);

    domModel = sinon.createStubInstance(SDK.DOMModel.DOMModel);
    domModel.target.returns(target);

    element = sinon.createStubInstance(SDK.DOMModel.DOMNode);
    element.domModel.returns(domModel);
    element.backendNodeId.returns(99 as unknown as ReturnType<SDK.DOMModel.DOMNode['backendNodeId']>);
  });

  it('getPromptDetails describes the node correctly', async function() {
    element.simpleSelector.returns('div#myElement');
    element.getChildNodesPromise.resolves(null);

    const nodeContext = new AiAssistance.DOMNodeContext.DOMNodeContext(element);
    const promptDetails = await nodeContext.getPromptDetails();

    assert.isNotNull(promptDetails);
    snapshotTester.assert(this, promptDetails!);
  });

  it('getUserFacingDetails returns details with Data Used title', async function() {
    element.simpleSelector.returns('div#myElement');
    element.getChildNodesPromise.resolves(null);

    const nodeContext = new AiAssistance.DOMNodeContext.DOMNodeContext(element);
    const details = await nodeContext.getUserFacingDetails();

    assert.isNotNull(details);
    assert.notInclude(details[0].text, 'executeJavaScript');
    assert.notInclude(details[0].text, '$0');
    snapshotTester.assert(this, JSON.stringify(details, null, 2));
  });

  it('describes an element with child nodes not loaded', async function() {
    element.simpleSelector.returns('div#myElement');
    element.getChildNodesPromise.resolves(null);

    const nodeContext = new AiAssistance.DOMNodeContext.DOMNodeContext(element);
    const result = await nodeContext.describe();

    snapshotTester.assert(this, result);
  });

  it('describes an element with no children, siblings, or parent', async function() {
    element.simpleSelector.returns('div#myElement');
    element.getChildNodesPromise.resolves([]);

    const nodeContext = new AiAssistance.DOMNodeContext.DOMNodeContext(element);
    const result = await nodeContext.describe();

    snapshotTester.assert(this, result);
  });

  it('describes an element with child element and text nodes', async function() {
    const childNodes: Array<sinon.SinonStubbedInstance<SDK.DOMModel.DOMNode>> = [
      sinon.createStubInstance(SDK.DOMModel.DOMNode),
      sinon.createStubInstance(SDK.DOMModel.DOMNode),
      sinon.createStubInstance(SDK.DOMModel.DOMNode),
    ];
    childNodes[0].nodeType.returns(1);
    childNodes[0].simpleSelector.returns('span.child1');
    childNodes[1].nodeType.returns(3);
    childNodes[2].nodeType.returns(1);
    childNodes[2].simpleSelector.returns('span.child2');

    element.simpleSelector.returns('div#parentElement');
    element.getChildNodesPromise.resolves(childNodes);
    element.nextSibling = null;
    element.previousSibling = null;
    element.parentNode = null;

    const nodeContext = new AiAssistance.DOMNodeContext.DOMNodeContext(element);
    const result = await nodeContext.describe();

    snapshotTester.assert(this, result);
  });

  it('describes an element with a single child element node including its uid', async function() {
    const childNode = sinon.createStubInstance(SDK.DOMModel.DOMNode);
    childNode.nodeType.returns(1);
    childNode.simpleSelector.returns('span.only-child');
    childNode.backendNodeId.returns(42 as unknown as ReturnType<SDK.DOMModel.DOMNode['backendNodeId']>);

    element.simpleSelector.returns('div#parentElement');
    element.getChildNodesPromise.resolves([childNode]);
    element.nextSibling = null;
    element.previousSibling = null;
    element.parentNode = null;

    const nodeContext = new AiAssistance.DOMNodeContext.DOMNodeContext(element);
    const result = await nodeContext.describe();

    assert.include(result, '* It only has 1 child element node: `span.only-child` (uid=42)');
  });

  it('describes an element with siblings and a parent', async function() {
    const nextSibling = sinon.createStubInstance(SDK.DOMModel.DOMNode);
    nextSibling.nodeType.returns(1);
    const previousSibling = sinon.createStubInstance(SDK.DOMModel.DOMNode);
    previousSibling.nodeType.returns(3);

    const parentNode = sinon.createStubInstance(SDK.DOMModel.DOMNode);
    parentNode.simpleSelector.returns('div#grandparentElement');
    const parentChildNodes: Array<sinon.SinonStubbedInstance<SDK.DOMModel.DOMNode>> = [
      sinon.createStubInstance(SDK.DOMModel.DOMNode),
      sinon.createStubInstance(SDK.DOMModel.DOMNode),
    ];
    parentChildNodes[0].nodeType.returns(1);
    parentChildNodes[0].simpleSelector.returns('span.sibling1');
    parentChildNodes[1].nodeType.returns(3);
    parentNode.getChildNodesPromise.resolves(parentChildNodes);

    element.simpleSelector.returns('div#parentElement');
    element.getChildNodesPromise.resolves(null);
    element.nextSibling = nextSibling;
    element.previousSibling = previousSibling;
    element.parentNode = parentNode;

    const nodeContext = new AiAssistance.DOMNodeContext.DOMNodeContext(element);
    const result = await nodeContext.describe();

    snapshotTester.assert(this, result);
  });

  describe('getOrigin', () => {
    it('returns the security origin reported by the node', () => {
      const origin = SDK.SecurityOrigin.SecurityOrigin.create('https://example.com');
      element.securityOrigin.returns(origin);

      const nodeContext = new AiAssistance.DOMNodeContext.DOMNodeContext(element);
      assert.strictEqual(nodeContext.getOrigin(), origin);
    });

    it('returns the opaque origin reported by the node rather than minting a new one', () => {
      const origin = SDK.SecurityOrigin.SecurityOrigin.createUniqueOpaque();
      element.securityOrigin.returns(origin);

      const nodeContext = new AiAssistance.DOMNodeContext.DOMNodeContext(element);
      assert.strictEqual(nodeContext.getOrigin(), origin);
    });

    it('returns a stable opaque origin when the node has no security origin', () => {
      element.securityOrigin.returns(null);

      const nodeContext = new AiAssistance.DOMNodeContext.DOMNodeContext(element);
      const origin1 = nodeContext.getOrigin();
      const origin2 = nodeContext.getOrigin();

      assert.isTrue(origin1.isOpaque());
      assert.isTrue(origin1.isSameOriginWith(origin2));
    });
  });
});

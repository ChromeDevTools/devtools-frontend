// Copyright 2023 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as SDK from '../../core/sdk/sdk.js';
import * as TextUtils from '../../core/text_utils/text_utils.js';
import type * as Protocol from '../../generated/protocol.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {MockCDPConnection} from '../../testing/MockCDPConnection.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {setupSettingsHooks} from '../../testing/SettingsHelpers.js';
import {getMatchedStyles, ruleMatch} from '../../testing/StyleHelpers.js';
import {TestUniverse} from '../../testing/TestUniverse.js';

import * as ComputedStyle from './computed_style.js';

function createNode(target: SDK.Target.Target, {nodeId}: {nodeId: Protocol.DOM.NodeId}): SDK.DOMModel.DOMNode {
  const domModel = target.model(SDK.DOMModel.DOMModel);
  assert.exists(domModel);

  const node = SDK.DOMModel.DOMNode.create(domModel, null, false, {
    nodeId,
    backendNodeId: 2 as Protocol.DOM.BackendNodeId,
    nodeType: SDK.DOMModel.NodeType.ELEMENT_NODE,
    nodeName: 'div',
    localName: 'div',
    nodeValue: '',
  });

  return node;
}

describe('ComputedStyleModel', () => {
  setupLocaleHooks();
  setupSettingsHooks();
  setupRuntimeHooks();

  let target: SDK.Target.Target;
  let computedStyleModel: ComputedStyle.ComputedStyleModel.ComputedStyleModel;
  let domNode1: SDK.DOMModel.DOMNode;
  let connection: MockCDPConnection;
  let universe: TestUniverse;

  beforeEach(() => {
    universe = new TestUniverse();
    connection = new MockCDPConnection();
    target = universe.createTarget({connection});
    domNode1 = createNode(target, {nodeId: 1 as Protocol.DOM.NodeId});
    const cssModel = target.model(SDK.CSSModel.CSSModel);
    sinon.stub(ComputedStyle.ComputedStyleModel.ComputedStyleModel.prototype, 'cssModel').returns(cssModel);
    computedStyleModel = new ComputedStyle.ComputedStyleModel.ComputedStyleModel();
  });

  it('listens to events on the CSS Model when there is a node given', async () => {
    const cssModel = domNode1.domModel().cssModel();
    assert.isOk(cssModel);
    const listenerSpy = sinon.spy(cssModel, 'addEventListener');
    computedStyleModel.node = domNode1;

    // Feels silly to assert each individual call; but assert 1 to verify that
    // code path was executed as expected.
    sinon.assert.calledWith(listenerSpy, SDK.CSSModel.Events.StyleSheetAdded);
  });

  it('does not listen to events when there is no node given', async () => {
    const cssModel = domNode1.domModel().cssModel();
    assert.isOk(cssModel);
    const listenerSpy = sinon.spy(SDK.CSSModel.CSSModel.prototype, 'addEventListener');
    computedStyleModel.node = null;
    sinon.assert.callCount(listenerSpy, 0);
  });

  it('emits the CSS_MODEL_CHANGED event when there is a change', async () => {
    const cssModel = domNode1.domModel().cssModel();
    assert.isOk(cssModel);
    computedStyleModel.node = domNode1;

    const modelChangedListener = sinon.spy();
    computedStyleModel.addEventListener(
        ComputedStyle.ComputedStyleModel.Events.CSS_MODEL_CHANGED, event => modelChangedListener(event.data));

    const FAKE_CSS_STYLESHEET_HEADER = {} as SDK.CSSStyleSheetHeader.CSSStyleSheetHeader;
    cssModel.dispatchEventToListeners(SDK.CSSModel.Events.StyleSheetAdded, FAKE_CSS_STYLESHEET_HEADER);

    sinon.assert.calledOnceWithExactly(modelChangedListener, FAKE_CSS_STYLESHEET_HEADER);
  });

  it('discards cached matched cascade on non-edit CSS model changes', () => {
    const cssModel = domNode1.domModel().cssModel();
    assert.isOk(cssModel);
    computedStyleModel.node = domNode1;

    const discardSpy = sinon.spy(cssModel, 'discardCachedMatchedCascade');
    cssModel.dispatchEventToListeners(SDK.CSSModel.Events.StyleSheetChanged,
                                      {styleSheetId: '1' as Protocol.DOM.StyleSheetId});

    sinon.assert.calledOnce(discardSpy);
  });

  it('preserves cached matched cascade on in-place StyleSheetChanged edits', () => {
    const cssModel = domNode1.domModel().cssModel();
    assert.isOk(cssModel);
    computedStyleModel.node = domNode1;

    const discardSpy = sinon.spy(cssModel, 'discardCachedMatchedCascade');
    const edit = new SDK.CSSModel.Edit('1', new TextUtils.TextRange.TextRange(0, 0, 0, 0), 'color: red;', null);
    cssModel.dispatchEventToListeners(SDK.CSSModel.Events.StyleSheetChanged,
                                      {styleSheetId: '1' as Protocol.DOM.StyleSheetId, edit});

    sinon.assert.notCalled(discardSpy);
  });

  it('emits the COMPUTED_STYLE_CHANGED event when the node ID matches', async () => {
    const cssModel = domNode1.domModel().cssModel();
    assert.isOk(cssModel);
    computedStyleModel.node = domNode1;

    const computedStyleListener = sinon.spy();
    computedStyleModel.addEventListener(
        ComputedStyle.ComputedStyleModel.Events.COMPUTED_STYLE_CHANGED, computedStyleListener);
    cssModel.dispatchEventToListeners(SDK.CSSModel.Events.ComputedStyleUpdated, {nodeId: domNode1.id});

    sinon.assert.callCount(computedStyleListener, 1);
  });

  it('does not emit the COMPUTED_STYLE_CHANGED event if the Node ID is different', async () => {
    const cssModel = domNode1.domModel().cssModel();
    assert.isOk(cssModel);
    computedStyleModel.node = domNode1;

    const computedStyleListener = sinon.spy();
    computedStyleModel.addEventListener(
        ComputedStyle.ComputedStyleModel.Events.COMPUTED_STYLE_CHANGED, computedStyleListener);

    cssModel.dispatchEventToListeners(
        SDK.CSSModel.Events.ComputedStyleUpdated, {nodeId: (domNode1.id + 1) as Protocol.DOM.NodeId});
    sinon.assert.callCount(computedStyleListener, 0);
  });

  it('fetchMatchedCascade returns null for matchedStyles if the node does not match', async () => {
    const cssModel = domNode1.domModel().cssModel();
    assert.isOk(cssModel);
    computedStyleModel.node = domNode1;

    const domNode2 = createNode(target, {nodeId: 2 as Protocol.DOM.NodeId});
    const mockMatchedStylesForNode2 = await getMatchedStyles({
      node: domNode2,
      connection,
    });
    const cachedMatchedCascadeForNodeStub =
        sinon.stub(cssModel, 'cachedMatchedCascadeForNode').resolves(mockMatchedStylesForNode2);

    const matchedStyles = await computedStyleModel.fetchMatchedCascade();
    sinon.assert.calledOnce(cachedMatchedCascadeForNodeStub);
    assert.isNull(matchedStyles);
  });

  it('fetchComputedStyle returns null if the node has become outdated', async () => {
    const cssModel = domNode1.domModel().cssModel();
    assert.isOk(cssModel);
    computedStyleModel.node = domNode1;

    const domNode2 = createNode(target, {nodeId: 2 as Protocol.DOM.NodeId});
    // We need to control when this promise resolves, hence using callsFake and
    // providing the promise manually.
    const computedStylePromise = Promise.withResolvers<Map<string, string>>();
    const getComputedStyleStub = sinon.stub(cssModel, 'getComputedStyle').callsFake(() => {
      return computedStylePromise.promise;
    });

    // To emulate this scenario we need to:
    // 1. Set the node to ID=1, and make the fetchComputedStyle() call.
    const stylesPromise = computedStyleModel.fetchComputedStyle();
    // 2. Before that resolves, set the node to ID = 2
    computedStyleModel.node = domNode2;
    // 3. Resolve the getComputedStyle promise, at which point the node check
    //    will see that the nodes are different.
    const mockComputedStyle = new Map([['color', 'red']]);
    computedStylePromise.resolve(mockComputedStyle);
    const styles = await stylesPromise;
    sinon.assert.calledOnce(getComputedStyleStub);
    assert.isNull(styles);
  });

  describe('onDOMModelChanged', () => {
    let cssModel: SDK.CSSModel.CSSModel;
    let domModel: SDK.DOMModel.DOMModel;
    let parentNode: sinon.SinonStubbedInstance<SDK.DOMModel.DOMNode>;
    let fooNode: sinon.SinonStubbedInstance<SDK.DOMModel.DOMNode>;
    let siblingNode: sinon.SinonStubbedInstance<SDK.DOMModel.DOMNode>;
    let childNode: sinon.SinonStubbedInstance<SDK.DOMModel.DOMNode>;
    let childOfSiblingNode: sinon.SinonStubbedInstance<SDK.DOMModel.DOMNode>;
    let modelChangedListener: sinon.SinonSpy;

    beforeEach(() => {
      cssModel = domNode1.domModel().cssModel() as SDK.CSSModel.CSSModel;
      assert.isOk(cssModel);
      domModel = domNode1.domModel();

      parentNode = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      fooNode = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      siblingNode = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      childNode = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      childOfSiblingNode = sinon.createStubInstance(SDK.DOMModel.DOMNode);

      fooNode.domModel.returns(domModel);

      // Hierarchical structure:
      // parent
      //   foo
      //     child
      //   sibling
      //     child-of-sibling
      (fooNode as unknown as {parentNode: SDK.DOMModel.DOMNode | null}).parentNode =
          parentNode as unknown as SDK.DOMModel.DOMNode;
      (siblingNode as unknown as {parentNode: SDK.DOMModel.DOMNode | null}).parentNode =
          parentNode as unknown as SDK.DOMModel.DOMNode;
      (childNode as unknown as {parentNode: SDK.DOMModel.DOMNode | null}).parentNode =
          fooNode as unknown as SDK.DOMModel.DOMNode;
      (childOfSiblingNode as unknown as {parentNode: SDK.DOMModel.DOMNode | null}).parentNode =
          siblingNode as unknown as SDK.DOMModel.DOMNode;

      parentNode.isAncestor.withArgs(fooNode as unknown as SDK.DOMModel.DOMNode).returns(true);
      fooNode.isAncestor.returns(false);
      siblingNode.isAncestor.returns(false);
      childNode.isAncestor.returns(false);
      childOfSiblingNode.isAncestor.returns(false);

      computedStyleModel.node = fooNode as unknown as SDK.DOMModel.DOMNode;

      modelChangedListener = sinon.spy();
      computedStyleModel.addEventListener(ComputedStyle.ComputedStyleModel.Events.CSS_MODEL_CHANGED,
                                          modelChangedListener);
    });

    it('emits CSS_MODEL_CHANGED when a sibling node is mutated', () => {
      domModel.dispatchEventToListeners(SDK.DOMModel.Events.DOMMutated, siblingNode as unknown as SDK.DOMModel.DOMNode);
      sinon.assert.calledOnce(modelChangedListener);
    });

    it('does not emit CSS_MODEL_CHANGED when a sibling\'s child node is mutated', () => {
      domModel.dispatchEventToListeners(SDK.DOMModel.Events.DOMMutated,
                                        childOfSiblingNode as unknown as SDK.DOMModel.DOMNode);
      sinon.assert.notCalled(modelChangedListener);
    });

    it('emits CSS_MODEL_CHANGED when a parent node is mutated', () => {
      domModel.dispatchEventToListeners(SDK.DOMModel.Events.DOMMutated, parentNode as unknown as SDK.DOMModel.DOMNode);
      sinon.assert.calledOnce(modelChangedListener);
    });

    it('does not emit CSS_MODEL_CHANGED when a child node is mutated', () => {
      domModel.dispatchEventToListeners(SDK.DOMModel.Events.DOMMutated, childNode as unknown as SDK.DOMModel.DOMNode);
      sinon.assert.notCalled(modelChangedListener);
    });
  });

  describe('computePropertyTraces', () => {
    it('should return a map of property traces from the matched styles', async () => {
      const mockMatchedStyles = await getMatchedStyles({
        matchedPayload: [ruleMatch('div', [{name: 'color', value: 'red'}, {name: 'font-size', value: '12px'}])],
        connection,
      });
      const traces = computedStyleModel.computePropertyTraces(mockMatchedStyles);
      assert.sameMembers(Array.from(traces.keys()), ['color', 'font-size']);
      assert.strictEqual(traces.get('color')?.length, 1);
      assert.strictEqual(traces.get('font-size')?.length, 1);
      assert.strictEqual(traces.get('color')?.[0].value, 'red');
      assert.strictEqual(traces.get('font-size')?.[0].value, '12px');
    });

    it('should not include properties that are not active in the style', async () => {
      const mockMatchedStyles = await getMatchedStyles({
        matchedPayload: [ruleMatch('div', [{name: 'color', value: 'red'}])],
        connection,
      });
      const colorProperty = mockMatchedStyles.nodeStyles()[0].allProperties()[0];
      sinon.stub(colorProperty, 'activeInStyle').returns(false);

      const traces = computedStyleModel.computePropertyTraces(mockMatchedStyles);
      assert.isFalse(traces.has('color'));
    });

    it('should not include properties whose state is not determined', async () => {
      const mockMatchedStyles = await getMatchedStyles({
        matchedPayload: [ruleMatch('div', [{name: 'color', value: 'red'}])],
        connection,
      });
      sinon.stub(mockMatchedStyles, 'propertyState').returns(null);

      const traces = computedStyleModel.computePropertyTraces(mockMatchedStyles);
      assert.isFalse(traces.has('color'));
    });
  });

  describe('propertySorter', () => {
    it('sorts standard properties first, then -webkit prefixed, then custom properties', () => {
      const props = [
        '--custom-b',
        '-webkit-appearance',
        'z-index',
        '--custom-a',
        'color',
        '-webkit-align-items',
        'align-items',
      ];
      props.sort(ComputedStyle.ComputedStyleModel.propertySorter);
      assert.deepEqual(props, [
        'align-items',
        'color',
        'z-index',
        '-webkit-align-items',
        '-webkit-appearance',
        '--custom-a',
        '--custom-b',
      ]);
    });
  });

  describe('computeNonInheritedProperties', () => {
    it('collects canonical names of properties with a determined state on the node', async () => {
      const mockMatchedStyles = await getMatchedStyles({
        matchedPayload: [
          ruleMatch('div',
                    [
                      {name: 'color', value: 'red'},
                      {name: '-webkit-transition', value: 'all 1s'},
                    ]),
        ],
        connection,
      });

      const nonInherited = ComputedStyle.ComputedStyleModel.computeNonInheritedProperties(mockMatchedStyles);
      assert.isTrue(nonInherited.has('color'));
      assert.isTrue(nonInherited.has('transition'));
    });

    it('excludes properties whose propertyState is null', async () => {
      const mockMatchedStyles = await getMatchedStyles({
        matchedPayload: [ruleMatch('div', [{name: 'color', value: 'red'}])],
        connection,
      });
      sinon.stub(mockMatchedStyles, 'propertyState').returns(null);

      const nonInherited = ComputedStyle.ComputedStyleModel.computeNonInheritedProperties(mockMatchedStyles);
      assert.isFalse(nonInherited.has('color'));
    });
  });

  describe('filterComputedStyleProperties', () => {
    it('filters inherited and custom properties by default while keeping always-shown properties', async () => {
      const mockMatchedStyles = await getMatchedStyles({
        matchedPayload:
            [ruleMatch('div', [{name: 'color', value: 'rgb(255, 0, 0)'}, {name: '--local-var', value: '1'}])],
        connection,
      });
      const computedStyle = new Map<string, string>([
        ['--inherited-var', '2'],
        ['--local-var', '1'],
        ['color', 'rgb(255, 0, 0)'],
        ['display', 'block'],
        ['font-size', '16px'],
        ['height', '100px'],
        ['width', '200px'],
      ]);

      const filtered = ComputedStyle.ComputedStyleModel.filterComputedStyleProperties(computedStyle, mockMatchedStyles);
      assert.deepEqual(filtered, [
        {name: 'color', value: 'rgb(255, 0, 0)', inherited: false},
        {name: 'display', value: 'block', inherited: true},
        {name: 'height', value: '100px', inherited: true},
        {name: 'width', value: '200px', inherited: true},
      ]);
    });

    it('deduplicates non-canonical vendor-prefixed properties when their value matches the canonical property',
       async () => {
         const mockMatchedStyles = await getMatchedStyles({
           matchedPayload: [ruleMatch('div', [{name: 'transition', value: 'opacity 0.2s'}])],
           connection,
         });
         const computedStyle = new Map<string, string>([
           ['transition', 'opacity 0.2s'],
           ['-webkit-transition', 'opacity 0.2s'],
           ['-webkit-user-select', 'none'],
           ['user-select', 'auto'],
         ]);

         const filtered = ComputedStyle.ComputedStyleModel.filterComputedStyleProperties(
             computedStyle, mockMatchedStyles, {showAll: true});
         assert.deepEqual(filtered, [
           {name: 'transition', value: 'opacity 0.2s', inherited: false},
           {name: 'user-select', value: 'auto', inherited: true},
           {name: '-webkit-user-select', value: 'none', inherited: true},
         ]);
       });

    it('includes inherited and custom properties when showAll is true', async () => {
      const mockMatchedStyles = await getMatchedStyles({
        matchedPayload: [ruleMatch('div', [{name: 'color', value: 'rgb(255, 0, 0)'}])],
        connection,
      });
      const computedStyle = new Map<string, string>([
        ['--theme', 'dark'],
        ['font-size', '16px'],
        ['color', 'rgb(255, 0, 0)'],
      ]);

      const filtered = ComputedStyle.ComputedStyleModel.filterComputedStyleProperties(computedStyle, mockMatchedStyles,
                                                                                      {showAll: true});
      assert.deepEqual(filtered, [
        {name: 'color', value: 'rgb(255, 0, 0)', inherited: false},
        {name: 'font-size', value: '16px', inherited: true},
        {name: '--theme', value: 'dark', inherited: true},
      ]);
    });

    it('includes extraProperties even when showAll is false', async () => {
      const mockMatchedStyles = await getMatchedStyles({
        matchedPayload: [ruleMatch('div', [{name: 'padding-top', value: '8px'}])],
        connection,
      });
      const computedStyle = new Map<string, string>([
        ['--theme', 'dark'],
        ['color', 'rgb(0, 0, 0)'],
        ['font-size', '16px'],
        ['padding-top', '8px'],
      ]);

      const filtered = ComputedStyle.ComputedStyleModel.filterComputedStyleProperties(
          computedStyle, mockMatchedStyles, {showAll: false, extraProperties: ['font-size', '--theme']});
      assert.deepEqual(filtered, [
        {name: 'font-size', value: '16px', inherited: true},
        {name: 'padding-top', value: '8px', inherited: false},
        {name: '--theme', value: 'dark', inherited: true},
      ]);
    });

    it('preserves Map insertion order when sort is false', async () => {
      const mockMatchedStyles = await getMatchedStyles({
        matchedPayload: [ruleMatch('div', [{name: 'z-index', value: '2'}, {name: 'color', value: 'red'}])],
        connection,
      });
      const computedStyle = new Map<string, string>([
        ['--theme', 'dark'],
        ['z-index', '2'],
        ['width', '200px'],
        ['color', 'red'],
      ]);

      const filtered = ComputedStyle.ComputedStyleModel.filterComputedStyleProperties(computedStyle, mockMatchedStyles,
                                                                                      {showAll: true, sort: false});
      assert.deepEqual(filtered, [
        {name: '--theme', value: 'dark', inherited: true},
        {name: 'z-index', value: '2', inherited: false},
        {name: 'width', value: '200px', inherited: true},
        {name: 'color', value: 'red', inherited: false},
      ]);
    });
  });
});

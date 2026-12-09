// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import type * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import {renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {createViewFunctionStub} from '../../testing/ViewFunctionHelpers.js';
import * as UI from '../../ui/legacy/legacy.js';
import {html, render} from '../../ui/lit/lit.js';

import * as Accessibility from './accessibility.js';

describe('AccessibilitySubPane view and helpers', () => {
  setupLocaleHooks();

  it('renders nothing when infoText is undefined', () => {
    const container = document.createElement('div');
    renderElementIntoDOM(container);

    Accessibility.AccessibilitySubPane.DEFAULT_VIEW({}, undefined, container);

    assert.isNull(container.querySelector('devtools-widget'));
  });

  it('renders EmptyWidget with default gray-info-message class when infoText is provided', () => {
    const container = document.createElement('div');
    renderElementIntoDOM(container);

    Accessibility.AccessibilitySubPane.DEFAULT_VIEW({infoText: 'No accessibility node'}, undefined, container);

    const emptyWidget = container.querySelector('devtools-widget');
    assert.exists(emptyWidget);
    assert.isTrue(emptyWidget.classList.contains('gray-info-message'));
    assert.isTrue(emptyWidget.classList.contains('info-message-overflow'));
    const widgetInstance = UI.Widget.Widget.get(emptyWidget);
    assert.instanceOf(widgetInstance, UI.EmptyWidget.EmptyWidget);
    assert.include(widgetInstance.contentElement.textContent, 'No accessibility node');
  });

  it('renders EmptyWidget with custom classes when infoClassNames are provided', () => {
    const container = document.createElement('div');
    renderElementIntoDOM(container);

    Accessibility.AccessibilitySubPane.DEFAULT_VIEW(
        {infoText: 'Accessibility node not exposed', infoClassNames: ['ax-ignored-info']},
        undefined,
        container,
    );

    const emptyWidget = container.querySelector('devtools-widget');
    assert.exists(emptyWidget);
    assert.isFalse(emptyWidget.classList.contains('gray-info-message'));
    assert.isTrue(emptyWidget.classList.contains('ax-ignored-info'));
    assert.isTrue(emptyWidget.classList.contains('info-message-overflow'));
    const widgetInstance = UI.Widget.Widget.get(emptyWidget);
    assert.instanceOf(widgetInstance, UI.EmptyWidget.EmptyWidget);
    assert.include(widgetInstance.contentElement.textContent, 'Accessibility node not exposed');
  });

  it('renderTreeOutline renders a devtools-tree with the provided items', () => {
    const container = document.createElement('div');
    renderElementIntoDOM(container);

    render(
        Accessibility.AccessibilitySubPane.renderTreeOutline(html`
          <li role="treeitem">Item 1</li>
          <li role="treeitem">Item 2</li>
        `),
        container,
    );

    const tree = container.querySelector('devtools-tree');
    assert.exists(tree);
    assert.isTrue(tree.hasAttribute('hide-overflow'));
    tree.flushPendingUpdatesForTesting();

    const rootChildren = tree.getInternalTreeOutlineForTest().rootElement().children();
    assert.lengthOf(rootChildren, 2);
    assert.strictEqual(rootChildren[0].listItemElement.textContent, 'Item 1');
    assert.strictEqual(rootChildren[1].listItemElement.textContent, 'Item 2');
  });
});

describe('AccessibilitySubPane', () => {
  setupLocaleHooks();

  it('updates view input when setInfo is called', async () => {
    const view = createViewFunctionStub(Accessibility.AccessibilitySubPane.AccessibilitySubPane);
    const pane = new Accessibility.AccessibilitySubPane.AccessibilitySubPane(
        undefined, {title: 'Test SubPane' as Platform.UIString.LocalizedString, viewId: 'test-subpane'}, view);

    pane.setInfo('Test message', 'custom-class');
    const input = await view.nextInput;
    assert.strictEqual(input.infoText, 'Test message');
    assert.deepEqual(input.infoClassNames, ['custom-class']);
  });

  it('skips redundant updates when setInfo is called with identical arguments', async () => {
    const view = createViewFunctionStub(Accessibility.AccessibilitySubPane.AccessibilitySubPane);
    const pane = new Accessibility.AccessibilitySubPane.AccessibilitySubPane(
        undefined, {title: 'Test SubPane' as Platform.UIString.LocalizedString, viewId: 'test-subpane'}, view);

    pane.setInfo('Test message', 'custom-class');
    await view.nextInput;

    const requestUpdateSpy = sinon.spy(pane, 'requestUpdate');
    pane.setInfo('Test message', 'custom-class');
    sinon.assert.notCalled(requestUpdateSpy);
  });

  it('updates node property and triggers requestUpdate only when changed', () => {
    const view = createViewFunctionStub(Accessibility.AccessibilitySubPane.AccessibilitySubPane);
    const pane = new Accessibility.AccessibilitySubPane.AccessibilitySubPane(
        undefined, {title: 'Test SubPane' as Platform.UIString.LocalizedString, viewId: 'test-subpane'}, view);
    const requestUpdateSpy = sinon.spy(pane, 'requestUpdate');

    const node = sinon.createStubInstance(SDK.DOMModel.DOMNode);
    pane.node = node;
    assert.strictEqual(pane.node, node);
    sinon.assert.calledOnce(requestUpdateSpy);

    pane.node = node;
    sinon.assert.calledOnce(requestUpdateSpy);
  });

  it('updates axNode property and triggers requestUpdate only when changed', () => {
    const view = createViewFunctionStub(Accessibility.AccessibilitySubPane.AccessibilitySubPane);
    const pane = new Accessibility.AccessibilitySubPane.AccessibilitySubPane(
        undefined, {title: 'Test SubPane' as Platform.UIString.LocalizedString, viewId: 'test-subpane'}, view);
    const requestUpdateSpy = sinon.spy(pane, 'requestUpdate');

    const axNode = sinon.createStubInstance(SDK.AccessibilityModel.AccessibilityNode);
    pane.axNode = axNode;
    assert.strictEqual(pane.axNode, axNode);
    sinon.assert.calledOnce(requestUpdateSpy);

    pane.axNode = axNode;
    sinon.assert.calledOnce(requestUpdateSpy);
  });
});

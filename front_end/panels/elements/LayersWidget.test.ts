// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import * as SDK from '../../core/sdk/sdk.js';
import type * as Protocol from '../../generated/protocol.js';
import {assertScreenshot, doubleRaf, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {beforeEachWithTeardown, createTarget} from '../../testing/EnvironmentHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import * as UI from '../../ui/legacy/legacy.js';

import * as Elements from './elements.js';

function getTreeRoot(widget: Elements.LayersWidget.LayersWidget): ShadowRoot {
  const treeOutline = widget.contentElement.querySelector('devtools-tree-outline');
  assert.exists(treeOutline, 'Expected tree element to be rendered');
  assert.exists(treeOutline.shadowRoot, 'Expected tree shadow root');
  return treeOutline.shadowRoot;
}

function getTreeItemLabel(item: HTMLLIElement): string {
  const label = item.querySelector(':scope > .arrow-and-key-wrapper .tree-node-key');
  return (label?.textContent ?? '').trim();
}

function getVisibleLayerLabels(widget: Elements.LayersWidget.LayersWidget): string[] {
  const items = getTreeRoot(widget).querySelectorAll<HTMLLIElement>('li[role="treeitem"]');
  return [...items].map(getTreeItemLabel);
}

function findTreeItemByLabel(widget: Elements.LayersWidget.LayersWidget, label: string): HTMLLIElement {
  const items = getTreeRoot(widget).querySelectorAll<HTMLLIElement>('li[role="treeitem"]');
  const match = [...items].find(item => getTreeItemLabel(item) === label);
  assert.exists(match, `Expected tree item with label "${label}"`);
  return match;
}

function getSelectedLayerLabel(widget: Elements.LayersWidget.LayersWidget): string|null {
  const selected = getTreeRoot(widget).querySelector<HTMLLIElement>('li[role="treeitem"].selected');
  return selected ? getTreeItemLabel(selected) : null;
}

function isLayerExpanded(widget: Elements.LayersWidget.LayersWidget, label: string): boolean {
  return findTreeItemByLabel(widget, label).getAttribute('aria-expanded') === 'true';
}

async function setLayerExpanded(widget: Elements.LayersWidget.LayersWidget, label: string,
                                expanded: boolean): Promise<void> {
  if (isLayerExpanded(widget, label) === expanded) {
    return;
  }
  const item = findTreeItemByLabel(widget, label);
  const arrow = item.querySelector<HTMLElement>(':scope > .arrow-and-key-wrapper > .arrow-icon');
  assert.exists(arrow, `Expected disclosure arrow for "${label}"`);
  arrow.click();
  await doubleRaf();
}

async function focusFirstTreeItem(widget: Elements.LayersWidget.LayersWidget): Promise<{
  label: string,
  isFocused: boolean,
}> {
  const shadowRoot = getTreeRoot(widget);
  const firstItem = shadowRoot.querySelector<HTMLLIElement>('li[role="treeitem"]');
  assert.exists(firstItem, 'Expected first tree item');
  firstItem.click();
  await doubleRaf();
  return {
    label: getTreeItemLabel(firstItem),
    isFocused: shadowRoot.activeElement === firstItem,
  };
}

function createNestedLayers(depth: number): Protocol.CSS.CSSLayerData {
  let current: Protocol.CSS.CSSLayerData = {name: `level${depth}`, order: 1};
  for (let i = depth - 1; i >= 1; i--) {
    current = {name: `level${i}`, order: 1, subLayers: [current]};
  }
  return {name: 'implicit outer layer', order: 0, subLayers: [current]};
}

describe('LayersWidget', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  let node: SDK.DOMModel.DOMNode;
  let cssModel: SDK.CSSModel.CSSModel;
  let getRootLayerStub: sinon.SinonStub;

  beforeEachWithTeardown(
      () => {
        const target = createTarget();
        const domModel = target.model(SDK.DOMModel.DOMModel);
        assert.exists(domModel);
        cssModel = domModel.cssModel();
        getRootLayerStub = sinon.stub(cssModel, 'getRootLayer').resolves({name: '', order: 0});
        node = new SDK.DOMModel.DOMNode(domModel);
        sinon.stub(node, 'enclosingElementOrSelf').returns(node);
      },
      () => {
        UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, null);
      });

  it('tracks the selected DOM node while shown', () => {
    const addEventListenerSpy = sinon.spy(cssModel, 'addEventListener');
    const widget = new Elements.LayersWidget.LayersWidget(sinon.stub());
    renderElementIntoDOM(widget);

    UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, node);

    sinon.assert.calledOnce(addEventListenerSpy.withArgs(SDK.CSSModel.Events.StyleSheetChanged));
    widget.detach();
  });

  it('stops tracking the selected DOM node when hidden', () => {
    const addEventListenerSpy = sinon.spy(cssModel, 'addEventListener');
    const widget = new Elements.LayersWidget.LayersWidget(sinon.stub());
    renderElementIntoDOM(widget);
    widget.detach();
    renderElementIntoDOM(widget);
    widget.detach();

    UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, node);

    sinon.assert.notCalled(addEventListenerSpy.withArgs(SDK.CSSModel.Events.StyleSheetChanged));
  });

  it('renders nothing when no DOM node is selected', async () => {
    const widget = new Elements.LayersWidget.LayersWidget();
    renderElementIntoDOM(widget);
    await widget.updateComplete;

    assert.isNull(widget.contentElement.querySelector('.layers-widget'));
    widget.detach();
  });

  it('sorts sublayers by order', async () => {
    getRootLayerStub.resolves({
      name: 'implicit outer layer',
      order: 0,
      subLayers: [
        {name: 'third', order: 3},
        {name: 'first', order: 1},
        {name: 'second', order: 2},
      ],
    });

    const widget = new Elements.LayersWidget.LayersWidget();
    renderElementIntoDOM(widget);
    UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, node);
    await widget.updateComplete;
    await doubleRaf();

    assert.deepEqual(getVisibleLayerLabels(widget), [
      '0: implicit outer layer',
      '1: first',
      '2: second',
      '3: third',
    ]);
    widget.detach();
  });

  it('expands the first 5 levels by default and keeps deeper levels collapsed', async () => {
    getRootLayerStub.resolves(createNestedLayers(7));

    const widget = new Elements.LayersWidget.LayersWidget();
    renderElementIntoDOM(widget);
    UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, node);
    await widget.updateComplete;
    await doubleRaf();

    assert.isTrue(isLayerExpanded(widget, '0: implicit outer layer'));
    assert.isTrue(isLayerExpanded(widget, '1: level5'));
    assert.isFalse(isLayerExpanded(widget, '1: level6'));
    assert.include(getVisibleLayerLabels(widget), '1: level6');
    assert.notInclude(getVisibleLayerLabels(widget), '1: level7');

    await setLayerExpanded(widget, '1: level6', true);
    assert.isTrue(isLayerExpanded(widget, '1: level6'));
    assert.include(getVisibleLayerLabels(widget), '1: level7');

    await setLayerExpanded(widget, '1: level6', false);
    assert.isFalse(isLayerExpanded(widget, '1: level6'));
    assert.notInclude(getVisibleLayerLabels(widget), '1: level7');
    widget.detach();
  });

  it('reveals and selects a deeply nested layer via revealLayer', async () => {
    getRootLayerStub.resolves(createNestedLayers(7));

    const widget = new Elements.LayersWidget.LayersWidget();
    renderElementIntoDOM(widget);
    UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, node);
    await widget.updateComplete;
    await doubleRaf();

    assert.notInclude(getVisibleLayerLabels(widget), '1: level7');

    await widget.revealLayer('level1.level2.level3.level4.level5.level6.level7');
    await doubleRaf();

    assert.include(getVisibleLayerLabels(widget), '1: level7');
    assert.strictEqual(getSelectedLayerLabel(widget), '1: level7');
    widget.detach();
  });

  it('updates the tree when a stylesheet changes', async () => {
    getRootLayerStub.onFirstCall().resolves({
      name: 'implicit outer layer',
      order: 0,
      subLayers: [{name: 'initial', order: 1}],
    });
    getRootLayerStub.onSecondCall().resolves({
      name: 'implicit outer layer',
      order: 0,
      subLayers: [{name: 'updated', order: 1}],
    });

    const widget = new Elements.LayersWidget.LayersWidget();
    renderElementIntoDOM(widget);
    UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, node);
    await widget.updateComplete;
    await doubleRaf();

    assert.deepEqual(getVisibleLayerLabels(widget), [
      '0: implicit outer layer',
      '1: initial',
    ]);

    cssModel.dispatchEventToListeners(SDK.CSSModel.Events.StyleSheetChanged,
                                      {styleSheetId: '1' as Protocol.DOM.StyleSheetId});
    await widget.updateComplete;
    await doubleRaf();

    assert.deepEqual(getVisibleLayerLabels(widget), [
      '0: implicit outer layer',
      '1: updated',
    ]);
    widget.detach();
  });

  it('supports focusing the first tree item', async () => {
    getRootLayerStub.resolves({
      name: 'implicit outer layer',
      order: 0,
      subLayers: [{name: 'base', order: 1}],
    });

    const widget = new Elements.LayersWidget.LayersWidget();
    renderElementIntoDOM(widget);
    UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, node);
    await widget.updateComplete;
    await doubleRaf();

    const focused = await focusFirstTreeItem(widget);
    assert.strictEqual(focused.label, '0: implicit outer layer');
    assert.isTrue(focused.isFocused);
    assert.strictEqual(getSelectedLayerLabel(widget), '0: implicit outer layer');
    widget.detach();
  });

  it('renders the CSS layers tree', async () => {
    getRootLayerStub.resolves({
      name: '',
      order: 0,
      subLayers: [
        {name: 'base', order: 1},
        {
          name: 'components',
          order: 2,
          subLayers: [{name: 'buttons', order: 1}],
        },
      ],
    });

    const widget = new Elements.LayersWidget.LayersWidget();
    renderElementIntoDOM(widget, {includeCommonStyles: true});
    UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, node);
    await widget.updateComplete;

    widget.element.style.width = '300px';
    widget.element.style.height = '150px';

    await assertScreenshot('elements/layers_widget.png');
    widget.detach();
  });
});

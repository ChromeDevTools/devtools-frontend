// Copyright 2020 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Host from '../../core/host/host.js';
import {dispatchKeyDownEvent, raf, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import * as Lit from '../../ui/lit/lit.js';

import * as UI from './legacy.js';

describe('TreeOutline', () => {
  setupLocaleHooks();
  describe('correctly reacts to Enter key', () => {
    it('by expanding collapsed parent nodes', () => {
      const tree = new UI.TreeOutline.TreeOutlineInShadow();
      renderElementIntoDOM(tree.element);

      const parent = new UI.TreeOutline.TreeElement('parent', true);
      parent.appendChild(new UI.TreeOutline.TreeElement('child', false));
      tree.appendChild(parent);
      parent.select();

      dispatchKeyDownEvent(parent.listItemNode, {bubbles: true, key: 'Enter'});
      assert.isTrue(parent.expanded, 'Enter key was supposed to expand the parent node');
    });

    it('by collapsing expanded parent nodes', () => {
      const tree = new UI.TreeOutline.TreeOutlineInShadow();
      renderElementIntoDOM(tree.element);

      const parent = new UI.TreeOutline.TreeElement('parent', true);
      parent.appendChild(new UI.TreeOutline.TreeElement('child', false));
      tree.appendChild(parent);
      parent.select();
      parent.expand();

      dispatchKeyDownEvent(parent.listItemNode, {bubbles: true, key: 'Enter'});
      assert.isFalse(parent.expanded, 'Enter key was supposed to collapse the parent node');
    });
  });

  it('responds correctly to navigation keys', () => {
    const treeOutline = new UI.TreeOutline.TreeOutlineInShadow();
    renderElementIntoDOM(treeOutline.element);

    for (let i = 0; i < 10; i++) {
      const treeElement = new UI.TreeOutline.TreeElement(String(i), true);
      treeElement.appendChild(new UI.TreeOutline.TreeElement(String(i) + ' child'));
      treeOutline.appendChild(treeElement);
    }

    let selectedTitles: string[] = [];
    treeOutline.addEventListener(UI.TreeOutline.Events.ElementSelected, event => {
      selectedTitles.push(String(event.data.title));
    });

    treeOutline.firstChild()!.select(false, true);

    const distance = 25;

    assert.deepEqual(selectedTitles, ['0']);
    selectedTitles = [];

    function sendKeyMultipleTimes(key: string, n: number) {
      for (let i = 0; i < n; i++) {
        sendKey(key);
      }
    }

    sendKeyMultipleTimes('ArrowDown', distance);
    assert.deepEqual(selectedTitles, ['1', '2', '3', '4', '5', '6', '7', '8', '9']);
    selectedTitles = [];

    sendKeyMultipleTimes('ArrowUp', distance);
    assert.deepEqual(selectedTitles, ['8', '7', '6', '5', '4', '3', '2', '1', '0']);
    selectedTitles = [];

    sendKey('End');
    assert.deepEqual(selectedTitles, ['9']);
    selectedTitles = [];

    sendKey('Home');
    assert.deepEqual(selectedTitles, ['0']);
    selectedTitles = [];

    sendKeyMultipleTimes('ArrowRight', distance);
    assert.deepEqual(selectedTitles, ['0 child']);
    selectedTitles = [];

    sendKeyMultipleTimes('ArrowLeft', distance);
    assert.deepEqual(selectedTitles, ['0']);
    selectedTitles = [];

    const innerTreeOutline = new UI.TreeOutline.TreeOutlineInShadow();
    const firstInnerChild = new UI.TreeOutline.TreeElement('First inner child');
    const firstInnerGrandChild = new UI.TreeOutline.TreeElement('First inner grandchild');
    innerTreeOutline.appendChild(firstInnerChild);
    firstInnerChild.appendChild(firstInnerGrandChild);

    const treeElementForNestedTree = new UI.TreeOutline.TreeElement(innerTreeOutline.element);
    treeOutline.appendChild(treeElementForNestedTree);

    innerTreeOutline.firstChild()!.select(false, true);

    sendKey('ArrowRight');

    assert.isTrue(innerTreeOutline.firstChild()!.expanded, 'child is not expanded');

    function sendKey(key: string) {
      const deepActiveElement = UI.DOMUtilities.deepActiveElement(document);
      deepActiveElement!.dispatchEvent(new KeyboardEvent('keydown', {bubbles: true, cancelable: true, key}));
    }
  });

  describe('announces expand/collapse state to screen readers', () => {
    let alertStub: sinon.SinonStub;
    let statusStub: sinon.SinonStub;

    beforeEach(() => {
      Host.Platform.setPlatformForTests('mac');
      alertStub = sinon.stub(UI.ARIAUtils.LiveAnnouncer, 'alert').returns();
      statusStub = sinon.stub(UI.ARIAUtils.LiveAnnouncer, 'status').returns();
    });

    afterEach(() => {
      Host.Platform.setPlatformForTests('');
    });

    function makeFocusedParent(): UI.TreeOutline.TreeElement {
      const tree = new UI.TreeOutline.TreeOutlineInShadow();
      renderElementIntoDOM(tree.element);
      const parent = new UI.TreeOutline.TreeElement('parent', true);
      parent.appendChild(new UI.TreeOutline.TreeElement('child', false));
      tree.appendChild(parent);
      parent.select();
      assert.isTrue(parent.listItemElement.hasFocus(), 'precondition: the tree item should be focused');
      return parent;
    }

    it('announces when the focused tree item is expanded', () => {
      const parent = makeFocusedParent();

      dispatchKeyDownEvent(parent.listItemNode, {bubbles: true, key: 'ArrowRight'});

      sinon.assert.calledOnceWithExactly(statusStub, 'expanded');
      sinon.assert.notCalled(alertStub);
    });

    it('announces when the focused tree item is collapsed', () => {
      const parent = makeFocusedParent();
      parent.expand();
      statusStub.resetHistory();

      dispatchKeyDownEvent(parent.listItemNode, {bubbles: true, key: 'ArrowLeft'});

      sinon.assert.calledOnceWithExactly(statusStub, 'collapsed');
    });

    it('announces a keyboard state change when the tree owner has focus', () => {
      const tree = new UI.TreeOutline.TreeOutlineInShadow();
      renderElementIntoDOM(tree.element);
      const parent = new UI.TreeOutline.TreeElement('parent', true);
      parent.appendChild(new UI.TreeOutline.TreeElement('child', false));
      tree.appendChild(parent);
      parent.select(/* omitFocus */ true, /* selectedByUser */ true);
      tree.contentElement.focus();
      assert.isFalse(parent.listItemElement.hasFocus(), 'precondition: the tree item should not own DOM focus');

      dispatchKeyDownEvent(tree.contentElement, {bubbles: true, key: 'ArrowRight'});

      sinon.assert.calledOnceWithExactly(statusStub, 'expanded');
    });

    it('does not announce when a focused tree item is expanded programmatically', () => {
      const parent = makeFocusedParent();

      parent.expand();

      sinon.assert.notCalled(statusStub);
    });

    it('does not announce on non-macOS platforms', () => {
      Host.Platform.setPlatformForTests('windows');
      const parent = makeFocusedParent();

      dispatchKeyDownEvent(parent.listItemNode, {bubbles: true, key: 'ArrowRight'});

      assert.isTrue(parent.expanded, 'precondition: the tree item should be expanded');
      sinon.assert.notCalled(statusStub);
    });
  });

  describe('deferredScrollIntoView', () => {
    function createScrollableTree(): {scroller: HTMLElement, items: UI.TreeOutline.TreeElement[]} {
      // This structure matches the Elements panel: the scroll container has a
      // top padding and a positioned element is between it and the tree.
      const scroller = document.createElement('div');
      scroller.style.cssText = 'overflow: auto; height: 100px; padding: 2px 0 0;';
      const positionedWrapper = document.createElement('div');
      positionedWrapper.style.position = 'relative';
      scroller.appendChild(positionedWrapper);
      const tree = new UI.TreeOutline.TreeOutlineInShadow();
      positionedWrapper.appendChild(tree.element);
      renderElementIntoDOM(scroller);
      const items = [];
      for (let i = 0; i < 50; i++) {
        const item = new UI.TreeOutline.TreeElement(`item ${i}`, false);
        tree.appendChild(item);
        items.push(item);
      }
      return {scroller, items};
    }

    function isVisible(scroller: HTMLElement, item: UI.TreeOutline.TreeElement): boolean {
      const itemRect = item.listItemElement.getBoundingClientRect();
      const viewRect = scroller.getBoundingClientRect();
      return itemRect.top >= viewRect.top && itemRect.top < viewRect.bottom;
    }

    it('does not scroll when the item is visible', async () => {
      const {scroller, items} = createScrollableTree();
      scroller.scrollTop = 100;
      const visibleItem = items.find(item => isVisible(scroller, item) && item !== items[0]);
      assert.exists(visibleItem);
      // Skip the first visible item: it can be partially above the viewport.
      const target = items[items.indexOf(visibleItem) + 1];
      assert.isTrue(isVisible(scroller, target), 'precondition: the item should be visible');

      for (let i = 0; i < 3; i++) {
        target.reveal();
        await raf();
        assert.strictEqual(scroller.scrollTop, 100);
      }
    });

    it('scrolls when the item is not visible', async () => {
      const {scroller, items} = createScrollableTree();
      const target = items[40];
      assert.isFalse(isVisible(scroller, target), 'precondition: the item should not be visible');

      target.reveal();
      await raf();

      assert.isTrue(isVisible(scroller, target));
    });
  });

  describe('forced-colors high contrast support', () => {
    function promoteForcedColorsRules(shadowRoot: ShadowRoot): void {
      const promoted: string[] = [];
      for (const styleElement of shadowRoot.querySelectorAll('style')) {
        const sheet = styleElement.sheet;
        if (!sheet) {
          continue;
        }
        for (const rule of sheet.cssRules) {
          if (rule instanceof CSSMediaRule && rule.media.mediaText.includes('forced-colors')) {
            for (const nestedRule of rule.cssRules) {
              promoted.push(nestedRule.cssText);
            }
          }
        }
      }
      assert.isNotEmpty(promoted, 'Expected forced-colors media rules in treeoutline.css');
      const simulatedHcStyle = document.createElement('style');
      simulatedHcStyle.textContent = promoted.join('\n');
      shadowRoot.append(simulatedHcStyle);
    }

    function expectedHighlightTextColor(container: HTMLElement): string {
      const probe = document.createElement('span');
      probe.style.color = 'HighlightText';
      container.append(probe);
      const color = getComputedStyle(probe).color;
      probe.remove();
      return color;
    }

    function createFocusedTree(darkTheme = false):
        {container: HTMLElement, tree: UI.TreeOutline.TreeOutlineInShadow, item: UI.TreeOutline.TreeElement} {
      const container = document.createElement('div');
      if (darkTheme) {
        container.classList.add('theme-with-dark-background');
      }
      container.style.setProperty('--sys-color-on-tonal-container', 'rgb(4, 30, 73)');
      container.style.setProperty('--app-color-navigation-drawer-label-selected', 'rgb(10, 20, 30)');
      const tree = new UI.TreeOutline.TreeOutlineInShadow(UI.TreeOutline.TreeVariant.NAVIGATION_TREE);
      container.append(tree.element);
      renderElementIntoDOM(container);

      const item = new UI.TreeOutline.TreeElement('index.html', false);
      tree.appendChild(item);
      item.select(/* omitFocus= */ false, /* selectedByUser= */ true);
      assert.isTrue(item.listItemElement.hasFocus());
      return {container, tree, item};
    }

    it('uses HighlightText for focused selected rows in light forced-colors mode', () => {
      const {container, tree, item} = createFocusedTree();
      promoteForcedColorsRules(tree.shadowRoot);

      const highlightText = expectedHighlightTextColor(container);
      assert.instanceOf(item.titleElement, HTMLElement);
      assert.strictEqual(getComputedStyle(item.listItemElement).color, highlightText);
      assert.strictEqual(getComputedStyle(item.titleElement).color, highlightText);
    });

    it('uses HighlightText for focused selected rows in dark forced-colors mode', () => {
      const {container, tree, item} = createFocusedTree(/* darkTheme= */ true);
      promoteForcedColorsRules(tree.shadowRoot);

      const highlightText = expectedHighlightTextColor(container);
      assert.instanceOf(item.titleElement, HTMLElement);
      assert.strictEqual(getComputedStyle(item.listItemElement).color, highlightText);
      assert.strictEqual(getComputedStyle(item.titleElement).color, highlightText);
    });

    it('preserves normal focused selected row color when forced-colors is inactive', () => {
      const {item} = createFocusedTree();

      assert.instanceOf(item.titleElement, HTMLElement);
      assert.strictEqual(getComputedStyle(item.listItemElement).color, 'rgb(4, 30, 73)');
      assert.strictEqual(getComputedStyle(item.titleElement).color, 'rgb(4, 30, 73)');
    });
  });
});

describe('TreeViewElement', () => {
  const {html, render} = Lit;
  async function makeTree(template: Lit.LitTemplate) {
    const container = document.createElement('div');
    renderElementIntoDOM(container);

    render(template, container);
    const component = container.querySelector('devtools-tree');
    assert.isNotNull(component);

    // Let the mutation observers process the rendered template.
    component.flushPendingUpdatesForTesting();
    return component;
  }

  it('renders the tree structure based on the template', async () => {
    const component = await makeTree(html`<devtools-tree .template=${html`
      <ul role="tree">
         <li role="treeitem">
           Tree Node Text
           <ul role="group">
             <li role="treeitem">
               Node with subtree
               <ul role="group">
                 <li role="treeitem">Tree Node Text in collapsed subtree 1</li>
                 <li role="treeitem">Tree Node Text in collapsed subtree 2</li>
               </ul>
            </li>
            <li role="treeitem">Tree Node Text in a selected-by-default node</li>
          </ul>
        </li>
      </ul>
    `}></devtools-tree>`);
    const treeOutline = component.getInternalTreeOutlineForTest();
    const rootChildren = treeOutline.rootElement().children();
    assert.lengthOf(rootChildren, 1);
    assert.strictEqual(rootChildren[0].titleElement.textContent?.trim(), 'Tree Node Text');

    const firstLevel = rootChildren[0].children();
    assert.lengthOf(firstLevel, 2);
    assert.strictEqual(firstLevel[0].titleElement.textContent?.trim(), 'Node with subtree');
    assert.strictEqual(firstLevel[1].titleElement.textContent?.trim(), 'Tree Node Text in a selected-by-default node');

    const secondLevel = firstLevel[0].children();
    assert.lengthOf(secondLevel, 2);
    assert.strictEqual(secondLevel[0].titleElement.textContent?.trim(), 'Tree Node Text in collapsed subtree 1');
    assert.strictEqual(secondLevel[1].titleElement.textContent?.trim(), 'Tree Node Text in collapsed subtree 2');
  });

  it('clones style attribute to shadow DOM listItemElement', async () => {
    const component = await makeTree(html`<devtools-tree .template=${html`
      <ul role="tree">
        <li role="treeitem" style="--indent: 24px;">Node with custom style</li>
      </ul>
    `}></devtools-tree>`);
    const treeOutline = component.getInternalTreeOutlineForTest();
    const rootChildren = treeOutline.rootElement().children();
    assert.lengthOf(rootChildren, 1);
    assert.strictEqual(rootChildren[0].listItemElement.style.getPropertyValue('--indent'), '24px');
  });

  it('selects `selected` config elements', async () => {
    const component = await makeTree(html`<devtools-tree .template=${html`
      <ul role="tree">
        <li role="treeitem">first node</li>
        <li role="treeitem" selected>second node</li>
      </ul>`}></devtools-tree>`);

    const nodes = component.getInternalTreeOutlineForTest().rootElement().children();
    assert.lengthOf(nodes, 2);
    assert.isFalse(nodes[0].selected);
    assert.isTrue(nodes[1].selected);
  });

  it('resolves `clonedRef` on a config element to the rendered list item', () => {
    const container = document.createElement('div');
    renderElementIntoDOM(container);
    const callback = sinon.spy();
    const template = (withRef: boolean) => html`<devtools-tree .template=${html`
      <ul role="tree">
        <li role="treeitem">first node</li>
        <li role="treeitem" ${withRef ? UI.UIUtils.clonedRef(callback) : Lit.nothing}>second node</li>
      </ul>`}></devtools-tree>`;

    // The ref is set before the tree element exists: it resolves on insertion.
    render(template(true), container);
    const component = container.querySelector('devtools-tree');
    assert.isNotNull(component);
    sinon.assert.notCalled(callback);
    component.flushPendingUpdatesForTesting();
    const nodes = component.getInternalTreeOutlineForTest().rootElement().children();
    assert.lengthOf(nodes, 2);
    sinon.assert.calledOnceWithExactly(callback, nodes[1].listItemElement);

    // The ref stays: no further calls.
    render(template(true), container);
    component.flushPendingUpdatesForTesting();
    sinon.assert.calledOnce(callback);

    // The ref disappears: it resets.
    render(template(false), container);
    component.flushPendingUpdatesForTesting();
    sinon.assert.calledTwice(callback);
    sinon.assert.calledWithExactly(callback.secondCall, undefined);

    // The ref appears again on an existing tree element: it resolves at once.
    render(template(true), container);
    sinon.assert.calledThrice(callback);
    sinon.assert.calledWithExactly(callback.thirdCall, nodes[1].listItemElement);
  });

  it('expands subtrees based on the `open` attribute', async () => {
    const component = await makeTree(html`<devtools-tree .template=${html`
      <ul role="tree">
        <li role="treeitem">first subtree
          <ul role="group">
            <li role="treeitem">in first subtree</li>
          </ul>
        </li>
        <li role="treeitem" open>second subtree
          <ul role="group">
            <li role="treeitem">in second subtree</li>
          </ul>
        </li>
      </ul>`}></devtools-tree>`);

    const nodes = component.getInternalTreeOutlineForTest().rootElement().children();
    assert.lengthOf(nodes, 2);
    assert.isFalse(nodes[0].expanded);
    assert.isTrue(nodes[1].expanded);
  });

  it('keeps the node expanded after re-rendering initially expanded', async () => {
    const component = await makeTree(html`<devtools-tree .template=${html`
      <ul role="tree">
        <li role="treeitem" open>subtree
          <ul role="group">
            <li role="treeitem">in subtree</li>
          </ul>
        </li>
      </ul>`}></devtools-tree>`);

    const node = component.getInternalTreeOutlineForTest().rootElement().children()[0];
    assert.isTrue(node.expanded);

    // Re-render with the same template (simulating an update that doesn't change 'open')
    component.template = html`
      <ul role="tree">
        <li role="treeitem" open class="some-change">subtree
          <ul role="group">
            <li role="treeitem">in subtree</li>
          </ul>
        </li>
      </ul>`;
    component.flushPendingUpdatesForTesting();

    assert.isTrue(node.expanded, 'Node should remain expanded after re-render');
  });

  it('keeps the node collapsed after re-rendering if the user has manually collapsed it', async () => {
    const component = await makeTree(html`<devtools-tree .template=${html`
      <ul role="tree">
        <li role="treeitem" open>subtree
          <ul role="group">
            <li role="treeitem">in subtree</li>
          </ul>
        </li>
      </ul>`}></devtools-tree>`);

    const node = component.getInternalTreeOutlineForTest().rootElement().children()[0];
    assert.isTrue(node.expanded);

    node.collapse();
    assert.isFalse(node.expanded);

    // Re-render with the same template (simulating an update that doesn't change 'open')
    component.template = html`
      <ul role="tree">
        <li role="treeitem" open class="some-change">subtree
          <ul role="group">
            <li role="treeitem">in subtree</li>
          </ul>
        </li>
      </ul>`;
    component.flushPendingUpdatesForTesting();

    assert.isFalse(node.expanded, 'Node should remain collapsed after re-render');
  });

  it('collapses the node after re-rendering without open attribute', async () => {
    let isOpen = true;
    const makeTemplate = () => html`
      <ul role="tree">
        <li role="treeitem" ?open=${isOpen}>subtree
          <ul role="group">
            <li role="treeitem">in subtree</li>
          </ul>
        </li>
      </ul>`;
    const component = await makeTree(html`<devtools-tree .template=${makeTemplate()}></devtools-tree>`);

    const node = component.getInternalTreeOutlineForTest().rootElement().children()[0];
    assert.isTrue(node.expanded);

    // Re-render without the 'open' attribute
    isOpen = false;
    component.template = makeTemplate();
    component.flushPendingUpdatesForTesting();

    const updatedNode = component.getInternalTreeOutlineForTest().rootElement().children()[0];
    assert.isFalse(updatedNode.expanded, 'Node should collapse when open attribute is removed');
  });

  it('sends a `select` event when a node is selected', async () => {
    const onSelectFirst = sinon.stub<[UI.TreeOutline.TreeViewElement.SelectEvent]>();
    const onSelectSecond = sinon.stub<[UI.TreeOutline.TreeViewElement.SelectEvent]>();
    let firstConfigElement, secondConfigElement;
    // clang-format off
    const component = await makeTree(html`
      <devtools-tree .template=${html`
        <ul role="tree">
          <li ${Lit.Directives.ref(e => { firstConfigElement = e; })}
              role="treeitem"
              @select=${onSelectFirst}>
            first node
          </li>
          <li ${Lit.Directives.ref(e => { secondConfigElement = e; })}
              role="treeitem"
              @select=${onSelectSecond}>
            second node
          </li>
        </ul>`}>
      </devtools-tree>`);
    // clang-format on

    assert.exists(firstConfigElement);
    assert.exists(secondConfigElement);
    component.getInternalTreeOutlineForTest().rootElement().lastChild()?.select();

    sinon.assert.notCalled(onSelectFirst);
    sinon.assert.calledOnce(onSelectSecond);
    assert.isFalse(onSelectSecond.firstCall.args[0].detail?.selectedByUser);

    component.getInternalTreeOutlineForTest().rootElement().firstChild()?.select(/* omitFocus= */ false,
                                                                                 /* selectedByUser= */ true);
    sinon.assert.calledOnce(onSelectFirst);
    assert.isTrue(onSelectFirst.firstCall.args[0].detail?.selectedByUser);
  });

  it('applies disclosure-class attribute to the tree outline disclosure element', async () => {
    const component = await makeTree(html`
      <devtools-tree disclosure-class="custom-disclosure-style" .template=${html`
        <ul role="tree">
          <li role="treeitem">node</li>
        </ul>`}>
      </devtools-tree>`);
    const disclosureElement = component.shadowRoot?.querySelector('.tree-outline-disclosure');
    assert.exists(disclosureElement);
    assert.isTrue(disclosureElement?.classList.contains('custom-disclosure-style'));
  });

  it('propagates tree ul class names to internal tree outline contentElement without overwriting internal classes',
     async () => {
       const component = await makeTree(html`
      <devtools-tree dense .template=${html`
        <ul role="tree" class="custom-tree-class">
          <li role="treeitem">node</li>
        </ul>`}>
      </devtools-tree>`);
       const treeOutline = component.getInternalTreeOutlineForTest();
       assert.isTrue(treeOutline.contentElement.classList.contains('custom-tree-class'));
       assert.isTrue(treeOutline.contentElement.classList.contains('tree-outline-dense'));
       assert.isTrue(treeOutline.contentElement.classList.contains('tree-outline'));
     });

  it('preserves focus on listItemElement when TreeViewTreeElement is refreshed', async () => {
    const component = await makeTree(html`
      <devtools-tree .template=${html`
        <ul role="tree">
          <li role="treeitem">node</li>
        </ul>`}>
      </devtools-tree>`);
    const treeElement =
        component.getInternalTreeOutlineForTest().rootElement().firstChild() as UI.TreeOutline.TreeElement;
    assert.exists(treeElement);
    treeElement.select();
    assert.isTrue(treeElement.listItemElement.hasFocus());

    (treeElement as unknown as {refresh: () => void}).refresh();
    assert.isTrue(treeElement.listItemElement.hasFocus());
  });

  it('sends an `expand` event when a node is expanded or collapsed', async () => {
    const onExpand1 = sinon.stub<[UI.TreeOutline.TreeViewElement.ExpandEvent]>();
    const onExpand2 = sinon.stub<[UI.TreeOutline.TreeViewElement.ExpandEvent]>();
    const component = await makeTree(html`
     <devtools-tree
       .template=${html`
         <ul role="tree">
           <li @expand=${onExpand1} role="treeitem">first subtree
             <ul role="group">
               <li role="treeitem">in first subtree</li>
             </ul>
           </li>
           <li @expand=${onExpand2} role="treeitem">second subtree
             <ul role="group">
               <li role="treeitem">in second subtree</li>
             </ul>
           </li>
         </ul>`}></devtools-tree>`);

    component.getInternalTreeOutlineForTest().rootElement().lastChild()?.expand();
    sinon.assert.calledOnce(onExpand2);
    assert.deepEqual(onExpand2.args[0][0].detail, {expanded: true});

    component.getInternalTreeOutlineForTest().rootElement().lastChild()?.collapse();
    sinon.assert.calledTwice(onExpand2);
    assert.deepEqual(onExpand2.args[1][0].detail, {expanded: false});
    sinon.assert.notCalled(onExpand1);
  });

  it('sends an `expand` event with `recursively: true` when a node is expanded recursively', async () => {
    const onExpand = sinon.stub<[UI.TreeOutline.TreeViewElement.ExpandEvent]>();
    const component = await makeTree(html`
     <devtools-tree
       .template=${html`
         <ul role="tree">
           <li @expand=${onExpand} role="treeitem">first subtree
             <ul role="group">
               <li role="treeitem">in first subtree</li>
             </ul>
           </li>
         </ul>`}></devtools-tree>`);

    const firstChild = component.getInternalTreeOutlineForTest().rootElement().firstChild();
    assert.exists(firstChild);
    await firstChild.expandRecursively();
    assert.deepEqual(onExpand.args.map(arg => arg[0].detail), [
      {expanded: true},
      {expanded: true, recursively: true},
    ]);
  });

  it('clones event handlers from the `ul` onto list item elements', async () => {
    const onExpand = sinon.stub<[UI.TreeOutline.TreeViewElement.ExpandEvent]>();
    const component = await makeTree(html`
     <devtools-tree
       .template=${html`
         <ul role="tree">
           <li role="treeitem">first subtree
             <ul role="group" @expand=${onExpand}>
               <li role="treeitem">in first subtree</li>
             </ul>
           </li>
         </ul>`}></devtools-tree>`);

    component.getInternalTreeOutlineForTest().rootElement().firstChild()?.expand();
    sinon.assert.calledOnce(onExpand);
    assert.deepEqual(onExpand.args[0][0].detail, {expanded: true});
  });

  it('sends an `enter` event and suppresses expansion when canceled', async () => {
    const onEnter = sinon.stub<[UI.TreeOutline.TreeViewElement.EnterEvent]>().callsFake(e => e.preventDefault());
    const component = await makeTree(html`<devtools-tree @enter=${onEnter} .template=${html`
      <ul role="tree">
         <li role="treeitem">
           Parent Node
           <ul role="group">
             <li role="treeitem">Child Node</li>
           </ul>
         </li>
      </ul>
    `}></devtools-tree>`);
    const treeOutline = component.getInternalTreeOutlineForTest();
    const parentNode = treeOutline.rootElement().children()[0];
    parentNode.select();
    assert.isFalse(parentNode.expanded);

    dispatchKeyDownEvent(parentNode.listItemElement, {bubbles: true, key: 'Enter'});
    sinon.assert.calledOnce(onEnter);
    assert.isFalse(parentNode.expanded, 'Node should not expand on Enter when enter event is canceled');
  });

  it('expands nodes on Enter when enter event is not canceled', async () => {
    const onEnter = sinon.stub<[UI.TreeOutline.TreeViewElement.EnterEvent]>();
    const component = await makeTree(html`<devtools-tree @enter=${onEnter} .template=${html`
      <ul role="tree">
         <li role="treeitem">
           Parent Node
           <ul role="group">
             <li role="treeitem">Child Node</li>
           </ul>
         </li>
      </ul>
    `}></devtools-tree>`);
    const treeOutline = component.getInternalTreeOutlineForTest();
    const parentNode = treeOutline.rootElement().children()[0];
    parentNode.select();
    assert.isFalse(parentNode.expanded);

    dispatchKeyDownEvent(parentNode.listItemElement, {bubbles: true, key: 'Enter'});
    sinon.assert.calledOnce(onEnter);
    assert.isTrue(parentNode.expanded, 'Node should expand on Enter when enter event is not canceled');
  });

  it('does not toggle node expansion on double click if event is defaultPrevented', async () => {
    const component = await makeTree(html`<devtools-tree .template=${html`
      <ul role="tree">
         <li role="treeitem">
           Parent Node
           <ul role="group">
             <li role="treeitem">Child Node</li>
           </ul>
         </li>
      </ul>
    `}></devtools-tree>`);
    const treeOutline = component.getInternalTreeOutlineForTest();
    const parentNode = treeOutline.rootElement().children()[0];
    assert.isFalse(parentNode.expanded);

    const event = new MouseEvent('dblclick', {bubbles: true, cancelable: true});
    event.preventDefault();
    parentNode.listItemElement.dispatchEvent(event);
    assert.isFalse(parentNode.expanded, 'Node should not expand on double click when default is prevented');
  });

  it('focuses listItemElement on double click expansion if focus was elsewhere', async () => {
    const component = await makeTree(html`<devtools-tree .template=${html`
      <ul role="tree">
         <li role="treeitem">
           Parent Node
           <ul role="group">
             <li role="treeitem">Child Node</li>
           </ul>
         </li>
      </ul>
    `}></devtools-tree>`);
    const treeOutline = component.getInternalTreeOutlineForTest();
    const parentNode = treeOutline.rootElement().children()[0];
    assert.isFalse(parentNode.expanded);

    parentNode.select();
    assert.isTrue(parentNode.listItemElement.hasFocus());
    parentNode.listItemElement.blur();
    assert.isFalse(parentNode.listItemElement.hasFocus());

    const event = new MouseEvent('dblclick', {bubbles: true, cancelable: true});
    parentNode.listItemElement.dispatchEvent(event);
    assert.isTrue(parentNode.expanded);
    assert.isTrue(parentNode.listItemElement.hasFocus());
  });

  it('does not steal focus from focused child inside listItemElement on double click', async () => {
    const component = await makeTree(html`<devtools-tree .template=${html`
      <ul role="tree">
         <li role="treeitem">
           <input type="text" />
           Parent Node
           <ul role="group">
             <li role="treeitem">Child Node</li>
           </ul>
         </li>
      </ul>
    `}></devtools-tree>`);
    const treeOutline = component.getInternalTreeOutlineForTest();
    const parentNode = treeOutline.rootElement().children()[0];
    assert.isFalse(parentNode.expanded);

    const input = parentNode.listItemElement.querySelector('input');
    assert.isNotNull(input);
    input.focus();
    assert.isTrue(parentNode.listItemElement.hasFocus());

    const event = new MouseEvent('dblclick', {bubbles: true, cancelable: true});
    input.dispatchEvent(event);
    assert.isTrue(parentNode.expanded);
    assert.isTrue(parentNode.listItemElement.hasFocus());
    assert.strictEqual((input.getRootNode() as Document | ShadowRoot).activeElement, input);
  });

  it('does not steal focus from focused child inside selected listItemElement on mousedown', async () => {
    const component = await makeTree(html`<devtools-tree .template=${html`
      <ul role="tree">
         <li role="treeitem">
           <input type="text" />
           Node
         </li>
      </ul>
    `}></devtools-tree>`);
    const treeOutline = component.getInternalTreeOutlineForTest();
    const node = treeOutline.rootElement().children()[0];
    node.select();
    assert.isTrue(node.selected);

    const input = node.listItemElement.querySelector('input');
    assert.isNotNull(input);
    input.focus();
    assert.strictEqual((input.getRootNode() as Document | ShadowRoot).activeElement, input);

    const event = new MouseEvent('mousedown', {bubbles: true, composed: true, cancelable: true});
    input.dispatchEvent(event);
    assert.isTrue(node.selected);
    assert.strictEqual((input.getRootNode() as Document | ShadowRoot).activeElement, input);
  });

  it('moves focus to another row on mousedown while a child of the selected row has focus', async () => {
    const component = await makeTree(html`<devtools-tree .template=${html`
      <ul role="tree">
         <li role="treeitem">
           <input type="text" />
           First Node
         </li>
         <li role="treeitem">Second Node</li>
      </ul>
    `}></devtools-tree>`);
    const treeOutline = component.getInternalTreeOutlineForTest();
    const [firstNode, secondNode] = treeOutline.rootElement().children();
    firstNode.select();

    const input = firstNode.listItemElement.querySelector('input');
    assert.isNotNull(input);
    input.focus();
    assert.strictEqual((input.getRootNode() as Document | ShadowRoot).activeElement, input);

    const event = new MouseEvent('mousedown', {bubbles: true, composed: true, cancelable: true});
    secondNode.listItemElement.dispatchEvent(event);
    assert.isFalse(firstNode.selected);
    assert.isTrue(secondNode.selected);
    assert.isTrue(secondNode.listItemElement.hasFocus());
    assert.strictEqual((input.getRootNode() as Document | ShadowRoot).activeElement, secondNode.listItemElement);
  });

  it('applies jslog contexts to tree elements', async () => {
    const component = await makeTree(html`
      <devtools-tree
        .template=${html`
          <ul role="tree">
            <li role="treeitem" jslog-context="first">first node</li>
            <li role="treeitem" jslog-context="second">second node</li>
          </ul>
        `}></devtools-tree>`);
    assert.deepEqual(
        component.getInternalTreeOutlineForTest().rootElement().children().map(
            element => element.listItemElement.getAttribute('jslog')),
        [
          'TreeItem; parent: parentTreeItem; context: first; track: click, resize, keydown: ArrowUp|ArrowDown|ArrowLeft|ArrowRight|Backspace|Delete|Enter|Space|Home|End',
          'TreeItem; parent: parentTreeItem; context: second; track: click, resize, keydown: ArrowUp|ArrowDown|ArrowLeft|ArrowRight|Backspace|Delete|Enter|Space|Home|End',
        ]);
  });

  it('applies aria attributes to tree eleemnts', async () => {
    function attributes(element: UI.TreeOutline.TreeElement): Record<string, string> {
      const attributes: Record<string, string> = {};
      for (let i = 0; i < element.listItemElement.attributes.length; ++i) {
        const attributeNode = element.listItemElement.attributes.item(i);
        if (attributeNode && attributeNode.name !== 'jslog') {
          attributes[attributeNode.name] = attributeNode.value;
        }
      }
      return attributes;
    }
    const component = await makeTree(html`
      <devtools-tree
        .template=${html`
          <ul role="tree">
            <li role="treeitem" aria-checked="true" aria-live="off" aria-bogus="false">first node</li>
            <li role="treeitem" aria-modal="true" aria-unknown="true">second node</li>
          </ul>
        `}></devtools-tree>`);
    assert.deepEqual(component.getInternalTreeOutlineForTest().rootElement().children().map(attributes), [
      {
        'aria-checked': 'true',
        'aria-live': 'off',
        role: 'treeitem',
      },
      {
        'aria-modal': 'true',
        role: 'treeitem',
      },
    ]);
  });

  it('applies classes to tree elements', async () => {
    const component = await makeTree(html`
      <devtools-tree
        .template=${html`
          <ul role="tree">
            <li role="treeitem" class="first">first node</li>
            <li role="treeitem" class="second">second node</li>
          </ul>
        `}></devtools-tree>`);
    assert.deepEqual(
        component.getInternalTreeOutlineForTest().rootElement().children().map(
            element => [...element.listItemElement.classList]),
        [
          ['first'],
          ['second'],
        ]);
  });

  it('applies event listeners to tree elements', async () => {
    const onClick = sinon.stub();
    const component = await makeTree(html`
      <devtools-tree
        .template=${html`
          <ul role="tree">
            <li role="treeitem">
              <button @click=${onClick}>click me</button>
            </li>
          </ul>
        `}></devtools-tree>`);
    component.getInternalTreeOutlineForTest()
        .rootElement()
        .children()[0]
        .listItemElement.querySelector('button')
        ?.click();
    sinon.assert.calledOnce(onClick);
  });

  it('handles adding tree elements in the middle', async () => {
    const makeTemplate = (items: string[]): Lit.TemplateResult => {
      return html`
        <ul role="tree">
          <li role="treeitem">node
            <ul role="group">
              ${items.map(item => html`<li role="treeitem">${item}</li>`)}
              <li role="treeitem">extra node</li>
            </ul>
          </li>
        </ul>
      `;
    };
    const component =
        await makeTree(html`<devtools-tree .template=${makeTemplate(['first child', 'third child'])}></devtools-tree>`);
    component.template = makeTemplate(['first child', 'second child', 'third child']);
    component.flushPendingUpdatesForTesting();
    const treeOutline = component.getInternalTreeOutlineForTest();
    const children = treeOutline.rootElement().childAt(0)!.children();
    assert.lengthOf(children, 4);
    assert.strictEqual(children[0].titleElement.textContent?.trim(), 'first child');
    assert.strictEqual(children[1].titleElement.textContent?.trim(), 'second child');
    assert.strictEqual(children[2].titleElement.textContent?.trim(), 'third child');
    assert.strictEqual(children[3].titleElement.textContent?.trim(), 'extra node');
  });

  it('handles batching multiple tree elements inserted in the middle', async () => {
    const makeTemplate = (items: string[]): Lit.TemplateResult => {
      return html`
        <ul role="tree">
          <li role="treeitem">node
            <ul role="group">
              ${items.map(item => html`<li role="treeitem">${item}</li>`)}
              <li role="treeitem">extra node</li>
            </ul>
          </li>
        </ul>
      `;
    };
    const component = await makeTree(
        html`<devtools-tree .template=${makeTemplate(['first child', 'fourth child'])}></devtools-tree>`);
    component.template = makeTemplate(['first child', 'second child', 'third child', 'fourth child']);
    component.flushPendingUpdatesForTesting();
    const treeOutline = component.getInternalTreeOutlineForTest();
    const children = treeOutline.rootElement().childAt(0)!.children();
    assert.lengthOf(children, 5);
    assert.strictEqual(children[0].titleElement.textContent?.trim(), 'first child');
    assert.strictEqual(children[1].titleElement.textContent?.trim(), 'second child');
    assert.strictEqual(children[2].titleElement.textContent?.trim(), 'third child');
    assert.strictEqual(children[3].titleElement.textContent?.trim(), 'fourth child');
    assert.strictEqual(children[4].titleElement.textContent?.trim(), 'extra node');
  });

  it('avoids selecting removed siblings when batch-removing multiple tree elements', async () => {
    const {repeat} = Lit.Directives;
    const makeTemplate = (items: string[]): Lit.TemplateResult => {
      return html`
        <ul role="tree">
          ${repeat(items, item => item, item => html`<li role="treeitem">${item}</li>`)}
        </ul>
      `;
    };

    const component =
        await makeTree(html`<devtools-tree .template=${makeTemplate(['first', 'second', 'third'])}></devtools-tree>`);
    const treeOutline = component.getInternalTreeOutlineForTest();
    const [firstNode, secondNode, thirdNode] = treeOutline.rootElement().children();
    assert.exists(firstNode);
    assert.exists(secondNode);
    assert.exists(thirdNode);

    firstNode.select();
    assert.strictEqual(treeOutline.selectedTreeElement, firstNode);

    const secondSelectSpy = sinon.spy(secondNode, 'select');
    const thirdSelectSpy = sinon.spy(thirdNode, 'select');

    component.template = makeTemplate(['third']);
    component.flushPendingUpdatesForTesting();

    sinon.assert.notCalled(secondSelectSpy);
    sinon.assert.called(thirdSelectSpy);
    assert.strictEqual(treeOutline.selectedTreeElement, thirdNode);
  });

  it('avoids selecting removed siblings when batch-removing nested tree elements', async () => {
    const makeTemplate = (hasFolders: boolean): Lit.TemplateResult => {
      return html`
        <ul role="tree">
          ${
          hasFolders ? html`
            <li role="treeitem" open>d
              <ul role="group">
                <li role="treeitem">a</li>
              </ul>
            </li>
            <li role="treeitem" open>e
              <ul role="group">
                <li role="treeitem">b</li>
              </ul>
            </li>
          ` :
                       Lit.nothing}
          <li role="treeitem">c</li>
        </ul>
      `;
    };

    const component = await makeTree(html`<devtools-tree .template=${makeTemplate(true)}></devtools-tree>`);
    const treeOutline = component.getInternalTreeOutlineForTest();
    const [nodeD, nodeE, nodeC] = treeOutline.rootElement().children();
    assert.exists(nodeD);
    assert.exists(nodeE);
    assert.exists(nodeC);
    const nodeA = nodeD.children()[0];
    const nodeB = nodeE.children()[0];
    assert.exists(nodeA);
    assert.exists(nodeB);

    nodeA.select();
    assert.strictEqual(treeOutline.selectedTreeElement, nodeA);

    const nodeESelectSpy = sinon.spy(nodeE, 'select');
    const nodeBSelectSpy = sinon.spy(nodeB, 'select');
    const nodeCSelectSpy = sinon.spy(nodeC, 'select');

    component.template = makeTemplate(false);
    component.flushPendingUpdatesForTesting();

    sinon.assert.notCalled(nodeESelectSpy);
    sinon.assert.notCalled(nodeBSelectSpy);
    sinon.assert.called(nodeCSelectSpy);
    assert.strictEqual(treeOutline.selectedTreeElement, nodeC);
  });

  it('marks a node as expandable even if it has empty subtree', async () => {
    const component = await makeTree(html`<devtools-tree .template=${html`
      <ul role="tree">
        <li role="treeitem">node
          <ul role="group">
          </ul>
        </li>
      </ul>
    `}></devtools-tree>`);
    const treeOutline = component.getInternalTreeOutlineForTest();
    assert.isTrue(treeOutline.rootElement().childAt(0)!.isExpandable());
  });

  it('expands a node with open attribute when children are added dynamically', async () => {
    const makeTemplate = (hasChildren: boolean): Lit.TemplateResult => html`
      <ul role="tree">
        <li role="treeitem" open>parent node
          ${
        hasChildren ? html`
            <ul role="group">
              <li role="treeitem">child node</li>
            </ul>
          ` :
                      Lit.nothing}
        </li>
      </ul>
    `;
    const component = await makeTree(html`<devtools-tree .template=${makeTemplate(false)}></devtools-tree>`);
    const treeOutline = component.getInternalTreeOutlineForTest();
    const parent = treeOutline.rootElement().childAt(0)!;
    assert.isFalse(parent.isExpandable());
    assert.isFalse(parent.expanded);

    // Dynamically add children while open attribute remains set
    component.template = makeTemplate(true);
    component.flushPendingUpdatesForTesting();
    assert.isTrue(parent.isExpandable());
    assert.isTrue(parent.expanded);

    // Dynamically remove children and re-add them
    component.template = makeTemplate(false);
    component.flushPendingUpdatesForTesting();
    assert.isFalse(parent.isExpandable());
    assert.isFalse(parent.expanded);

    component.template = makeTemplate(true);
    component.flushPendingUpdatesForTesting();
    assert.isTrue(parent.isExpandable());
    assert.isTrue(parent.expanded);
  });

  it('preserves imperative expansion state when open attribute is not set', async () => {
    const makeTemplate = (label: string): Lit.TemplateResult => html`
      <ul role="tree">
        <li role="treeitem">${label}
          <ul role="group">
            <li role="treeitem">child node</li>
          </ul>
        </li>
      </ul>
    `;
    const component = await makeTree(html`<devtools-tree .template=${makeTemplate('initial')}></devtools-tree>`);
    const treeOutline = component.getInternalTreeOutlineForTest();
    const parent = treeOutline.rootElement().childAt(0)!;
    assert.isTrue(parent.isExpandable());
    assert.isFalse(parent.expanded);

    parent.expand();
    assert.isTrue(parent.expanded);

    // Updating the template without setting `open` attribute should not collapse the imperatively expanded node.
    component.template = makeTemplate('updated');
    component.flushPendingUpdatesForTesting();
    assert.isTrue(parent.expanded);
  });

  it('respects selectable="false" on tree items', async () => {
    const component = await makeTree(html`<devtools-tree .template=${html`
      <ul role="tree">
        <li role="treeitem" selectable="false">Non-selectable node</li>
        <li role="treeitem">Selectable node</li>
      </ul>
    `}></devtools-tree>`);
    const treeOutline = component.getInternalTreeOutlineForTest();
    const children = treeOutline.rootElement().children();
    assert.lengthOf(children, 2);
    assert.isFalse(children[0].selectable);
    assert.isTrue(children[1].selectable);
    assert.isFalse(children[0].select());
    assert.isFalse(children[0].selected);
  });

  it('deselects a selected item when its selectable attribute dynamically changes to false', async () => {
    const {html, render} = Lit;
    const container = document.createElement('div');
    renderElementIntoDOM(container);

    const renderTree = (selectable: boolean) => {
      render(html`<devtools-tree .template=${html`
          <ul role="tree">
            <li role="treeitem" selectable=${selectable ? 'true' : 'false'}>Node</li>
          </ul>`}></devtools-tree>`,
             container);
    };

    renderTree(true);
    const component = container.querySelector('devtools-tree')!;
    component.flushPendingUpdatesForTesting();
    const treeOutline = component.getInternalTreeOutlineForTest();
    const children = treeOutline.rootElement().children();
    assert.lengthOf(children, 1);

    assert.isTrue(children[0].selectable);
    children[0].select();
    assert.isTrue(children[0].selected);
    assert.strictEqual(treeOutline.selectedTreeElement, children[0]);

    renderTree(false);
    component.flushPendingUpdatesForTesting();

    assert.isFalse(children[0].selectable);
    assert.isFalse(children[0].selected);
    assert.isNull(treeOutline.selectedTreeElement);
  });

  it('refreshes a tree item when direct child elements are added or replaced', () => {
    const container = document.createElement('div');
    renderElementIntoDOM(container);

    const renderTree = (showIcon: boolean, showAlt: boolean) => {
      render(html`<devtools-tree .template=${
                 html`
            <ul role="tree">
              <li role="treeitem">${showIcon ? html`<span class="icon">!</span>` : Lit.nothing}${
                     showAlt ? html`<span class="alt">after</span>` : html`<span class="initial">before</span>`}</li>
            </ul>`}></devtools-tree>`,
             container);
    };

    renderTree(false, false);
    const component = container.querySelector('devtools-tree')!;
    component.flushPendingUpdatesForTesting();
    const [item] = component.getInternalTreeOutlineForTest().rootElement().children();
    assert.notExists(item.listItemElement.querySelector('.icon'));
    assert.strictEqual(item.listItemElement.textContent, 'before');

    renderTree(true, true);
    component.flushPendingUpdatesForTesting();
    assert.exists(item.listItemElement.querySelector('.icon'));
    assert.notExists(item.listItemElement.querySelector('.initial'));
    assert.exists(item.listItemElement.querySelector('.alt'));
    assert.strictEqual(item.listItemElement.textContent, '!after');

    renderTree(false, false);
    component.flushPendingUpdatesForTesting();
    assert.notExists(item.listItemElement.querySelector('.icon'));
    assert.strictEqual(item.listItemElement.textContent, 'before');
  });

  it('does not re-clone title elements when only a child group list is added or removed', () => {
    const container = document.createElement('div');
    renderElementIntoDOM(container);

    const renderTree = (hasGroup: boolean) => {
      render(html`<devtools-tree .template=${
                 html`
            <ul role="tree">
              <li role="treeitem"><span class="title-span">Title</span>${
                     hasGroup ? html`<ul role="group"><li role="treeitem">Child</li></ul>` : Lit.nothing}</li>
            </ul>`}></devtools-tree>`,
             container);
    };

    renderTree(true);
    const component = container.querySelector('devtools-tree')!;
    component.flushPendingUpdatesForTesting();
    const [item] = component.getInternalTreeOutlineForTest().rootElement().children();
    const initialTitleSpan = item.listItemElement.querySelector('.title-span');
    assert.exists(initialTitleSpan);
    assert.isTrue(item.isExpandable());

    renderTree(false);
    component.flushPendingUpdatesForTesting();
    assert.isFalse(item.isExpandable());
    assert.strictEqual(item.listItemElement.querySelector('.title-span'), initialTitleSpan);

    renderTree(true);
    component.flushPendingUpdatesForTesting();
    assert.isTrue(item.isExpandable());
    assert.strictEqual(item.listItemElement.querySelector('.title-span'), initialTitleSpan);
  });

  it('does not re-clone parent title elements when children are added or removed inside a child group list', () => {
    const container = document.createElement('div');
    renderElementIntoDOM(container);

    const renderTree = (children: string[]) => {
      render(html`<devtools-tree .template=${
                 html`
            <ul role="tree">
              <li role="treeitem" open><span class="title-span">Parent</span><ul role="group">${
                     children.map(child => html`<li role="treeitem">${child}</li>`)}</ul></li>
            </ul>`}></devtools-tree>`,
             container);
    };

    renderTree(['Child 1']);
    const component = container.querySelector('devtools-tree')!;
    component.flushPendingUpdatesForTesting();
    const [item] = component.getInternalTreeOutlineForTest().rootElement().children();
    const initialTitleSpan = item.listItemElement.querySelector('.title-span');
    assert.exists(initialTitleSpan);
    assert.lengthOf(item.children(), 1);

    renderTree(['Child 1', 'Child 2']);
    component.flushPendingUpdatesForTesting();
    assert.lengthOf(item.children(), 2);
    assert.strictEqual(item.listItemElement.querySelector('.title-span'), initialTitleSpan);

    renderTree(['Child 2']);
    component.flushPendingUpdatesForTesting();
    assert.lengthOf(item.children(), 1);
    assert.strictEqual(item.listItemElement.querySelector('.title-span'), initialTitleSpan);
  });
});

type NodeSpec = {
  [key: string]: NodeSpec,
}|string;

class TestTreeNode {
  #children: TestTreeNode[] = [];

  constructor(readonly contents: string, private readonly contentsMap: Map<string, TestTreeNode>) {
    assert.isUndefined(contentsMap.get(contents), 'Test expects contents to be unique');
    contentsMap.set(contents, this);
  }

  get(contents: string): TestTreeNode|undefined {
    return this.contentsMap.get(contents);
  }

  static make(spec: NodeSpec, root = new TestTreeNode('', new Map())): TestTreeNode {
    if (typeof spec === 'string') {
      root.children().push(new TestTreeNode(spec, root.contentsMap));
      return root;
    }
    for (const key of Object.keys(spec)) {
      const child = new TestTreeNode(key, root.contentsMap);
      root.children().push(child);
      TestTreeNode.make(spec[key], child);
    }
    return root;
  }

  children() {
    return this.#children;
  }

  treeNodeChildren(): Iterable<TestTreeNode> {
    return this.children();
  }

  match(regex: RegExp) {
    const matches = this.contents.matchAll(regex);
    return matches
        .map((match, matchIndexInNode) => ({
               node: this,
               matchIndexInNode,
               isPostOrderMatch: false,
             }))
        .toArray();
  }
}

describe('TreeSearch', () => {
  const tree = TestTreeNode.make({
    level1_child1: {
      level2_child1_1: 'foo bar baz',
      level2_child1_2: 'match 0',
    },
    level1_child2: {
      'match 1': 'level2_child2_1',
      level2_child2_2: 'bar',
    },
    level1_child3: 'match 2',
  });

  it('collects search results', () => {
    const search = new UI.TreeOutline.TreeSearch<TestTreeNode>();
    assert.isNotOk(search.currentMatch());
    search.search(tree, false, (node, isPostOrder) => (isPostOrder && []) || node.match(/match/gi));

    const viewStub = sinon.createStubInstance(UI.SearchableView.SearchableView);
    search.updateSearchableView(viewStub);
    sinon.assert.calledOnceWithExactly(viewStub.updateSearchMatchesCount, 3);
    sinon.assert.calledOnceWithExactly(viewStub.updateCurrentMatchIndex, 0);
    assert.strictEqual(search.currentMatch()?.node?.contents, 'match 0');

    search.reset();
    search.updateSearchableView(viewStub);
    sinon.assert.calledTwice(viewStub.updateSearchMatchesCount);
    sinon.assert.calledTwice(viewStub.updateCurrentMatchIndex);
    assert.deepEqual(viewStub.updateSearchMatchesCount.args, [[3], [0]]);
    assert.deepEqual(viewStub.updateCurrentMatchIndex.args, [[0], [0]]);
    assert.notExists(search.currentMatch());
  });

  it('supports multiple matches per node', () => {
    const search = new UI.TreeOutline.TreeSearch<TestTreeNode>();
    search.search(tree, false, (node, isPostOrder) => (isPostOrder && []) || node.match(/ba/gi));

    const viewStub = sinon.createStubInstance(UI.SearchableView.SearchableView);
    search.updateSearchableView(viewStub);
    sinon.assert.calledOnceWithExactly(viewStub.updateSearchMatchesCount, 3);
    sinon.assert.calledOnceWithExactly(viewStub.updateCurrentMatchIndex, 0);

    assert.strictEqual(search.currentMatch()?.node?.contents, 'foo bar baz');
  });

  it('supports forward and backward iteration which wraps around', () => {
    const search = new UI.TreeOutline.TreeSearch<TestTreeNode>();

    search.search(tree, false, (node, isPostOrder) => (isPostOrder && []) || node.match(/match/gi));

    assert.strictEqual(search.currentMatch()?.node?.contents, 'match 0');
    search.next();
    assert.strictEqual(search.currentMatch()?.node?.contents, 'match 1');
    search.next();
    assert.strictEqual(search.currentMatch()?.node?.contents, 'match 2');
    search.next();
    assert.strictEqual(search.currentMatch()?.node?.contents, 'match 0');

    search.next();
    assert.strictEqual(search.currentMatch()?.node?.contents, 'match 1');
    search.prev();
    assert.strictEqual(search.currentMatch()?.node?.contents, 'match 0');
    search.prev();
    assert.strictEqual(search.currentMatch()?.node?.contents, 'match 2');
    search.prev();
    assert.strictEqual(search.currentMatch()?.node?.contents, 'match 1');
    search.prev();
    assert.strictEqual(search.currentMatch()?.node?.contents, 'match 0');
  });

  it('groups results by node', () => {
    const search = new UI.TreeOutline.TreeSearch<TestTreeNode>();
    search.search(tree, false, (node, isPostOrder) => (isPostOrder && []) || node.match(/ba/gi));

    const node = tree.get('foo bar baz');
    assert.exists(node);
    const results = search.getResults(node);
    assert.deepEqual(
        results,
        [{node, isPostOrderMatch: false, matchIndexInNode: 0}, {node, isPostOrderMatch: false, matchIndexInNode: 1}]);
  });

  it('correctly maintains the cursor position when updating the search', () => {
    const search = new UI.TreeOutline.TreeSearch<TestTreeNode>();
    search.search(tree, false, (node, isPostOrder) => (isPostOrder && []) || node.match(/ba/gi));

    const firstNode = tree.get('foo bar baz');
    assert.exists(firstNode);
    const secondNode = tree.get('bar');
    assert.exists(secondNode);

    // If the current result still matches, cursor stays
    assert.deepEqual(search.currentMatch(), {node: firstNode, isPostOrderMatch: false, matchIndexInNode: 0});
    search.search(tree, false, (node, isPostOrder) => (isPostOrder && []) || node.match(/bar/gi));
    assert.deepEqual(search.currentMatch(), {node: firstNode, isPostOrderMatch: false, matchIndexInNode: 0});
    search.next();
    assert.deepEqual(search.currentMatch(), {node: secondNode, isPostOrderMatch: false, matchIndexInNode: 0});
    search.search(tree, false, (node, isPostOrder) => (isPostOrder && []) || node.match(/ba/gi));
    assert.deepEqual(search.currentMatch(), {node: secondNode, isPostOrderMatch: false, matchIndexInNode: 0});

    // If the current result does not match, cursor moves forward
    search.reset();
    search.search(tree, false, (node, isPostOrder) => (isPostOrder && []) || node.match(/ba/gi));
    search.next();
    assert.deepEqual(search.currentMatch(), {node: firstNode, isPostOrderMatch: false, matchIndexInNode: 1});
    search.search(tree, false, (node, isPostOrder) => (isPostOrder && []) || node.match(/bar/gi));
    assert.deepEqual(search.currentMatch(), {node: secondNode, isPostOrderMatch: false, matchIndexInNode: 0});

    // If the current result does not match, cursor moves backward if moveBackward is passed
    search.reset();
    search.search(tree, false, (node, isPostOrder) => (isPostOrder && []) || node.match(/ba/gi));
    search.next();
    assert.deepEqual(search.currentMatch(), {node: firstNode, isPostOrderMatch: false, matchIndexInNode: 1});
    search.search(tree, true, (node, isPostOrder) => (isPostOrder && []) || node.match(/bar/gi));
    assert.deepEqual(search.currentMatch(), {node: firstNode, isPostOrderMatch: false, matchIndexInNode: 0});
  });
});

// Copyright 2023 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import {assert} from 'chai';
import {afterEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import type * as Protocol from '../../generated/protocol.js';
import * as ComputedStyle from '../../models/computed_style/computed_style.js';
import {assertScreenshot, doubleRaf, raf, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {createStubbedDomNodeWithModels} from '../../testing/StyleHelpers.js';
import {createViewFunctionStub, type ViewFunctionStub} from '../../testing/ViewFunctionHelpers.js';
import * as Buttons from '../../ui/components/buttons/buttons.js';
import * as Components from '../../ui/legacy/components/utils/utils.js';
import * as UI from '../../ui/legacy/legacy.js';
import {html} from '../../ui/lit/lit.js';

import * as Elements from './elements.js';

const {urlString} = Platform.DevToolsPath;

async function expandAndWaitForTraceElement(tree: UI.TreeOutline.TreeViewElement): Promise<HTMLElement> {
  const internalTree = tree.getInternalTreeOutlineForTest();
  await internalTree.rootElement().expandRecursively(5);
  await UI.Widget.Widget.allUpdatesComplete;
  const element = internalTree.shadowRoot.querySelector<HTMLElement>('devtools-widget.computed-style-trace');
  assert.exists(element, 'Expected trace element to be rendered');
  await UI.Widget.Widget.get(element)?.updateComplete;
  return element;
}

function getTree(widget: Elements.ComputedStyleWidget.ComputedStyleWidget): UI.TreeOutline.TreeViewElement {
  const tree = widget.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
  assert.exists(tree, 'Tree not found');
  return tree;
}

function getTopLevelTreeItems(widget: Elements.ComputedStyleWidget.ComputedStyleWidget): UI.TreeOutline.TreeElement[] {
  return getTree(widget).getInternalTreeOutlineForTest().rootElement().children();
}

function isTopLevelTreeItemExpanded(widget: Elements.ComputedStyleWidget.ComputedStyleWidget, index: number): boolean {
  const item = getTopLevelTreeItems(widget)[index];
  assert.exists(item, `Expected top-level tree item at index ${index}`);
  return item.expanded;
}

function getVisibleCategoryPropertyCount(widget: Elements.ComputedStyleWidget.ComputedStyleWidget,
                                         index: number): number {
  const item = getTopLevelTreeItems(widget)[index];
  assert.exists(item, `Expected top-level tree item at index ${index}`);
  return item.childrenListElement.classList.contains('expanded') ?
      item.childrenListElement.querySelectorAll('devtools-widget.computed-style-property').length :
      0;
}

function setTopLevelTreeItemExpanded(widget: Elements.ComputedStyleWidget.ComputedStyleWidget, index: number,
                                     expanded: boolean): void {
  const item = getTopLevelTreeItems(widget)[index];
  assert.exists(item, `Expected top-level tree item at index ${index}`);
  if (expanded) {
    item.expand();
  } else {
    item.collapse();
  }
}

async function expandAllTreeItems(widget: Elements.ComputedStyleWidget.ComputedStyleWidget): Promise<void> {
  for (const child of getTopLevelTreeItems(widget)) {
    if (child.isExpandable()) {
      child.expand();
    }
  }
}

function queryTraceElement(widget: Elements.ComputedStyleWidget.ComputedStyleWidget): HTMLElement|null {
  return getTree(widget).getInternalTreeOutlineForTest().shadowRoot.querySelector<HTMLElement>(
      'devtools-widget.computed-style-trace');
}

function queryPropertyValueLink(widget: Elements.ComputedStyleWidget.ComputedStyleWidget): HTMLElement|null {
  return getTree(widget).getInternalTreeOutlineForTest().shadowRoot.querySelector<HTMLElement>(
      'devtools-widget.computed-style-property [slot="value"] .devtools-link');
}

async function waitForWidget(widget: Elements.ComputedStyleWidget.ComputedStyleWidget): Promise<void> {
  await widget.updateComplete;
  await UI.Widget.Widget.allUpdatesComplete;
  await doubleRaf();
}

function createWidgetWithMultipleProperties(
    properties: Map<string, string>,
    group = false,
    view?: ViewFunctionStub<typeof Elements.ComputedStyleWidget.ComputedStyleWidget>,
    ): Elements.ComputedStyleWidget.ComputedStyleWidget {
  Common.Settings.Settings.instance().createSetting('group-computed-styles', false).set(group);

  const {node} = createStubbedDomNodeWithModels({nodeId: 1});

  const cssMatchedStyles = sinon.createStubInstance(SDK.CSSMatchedStyles.CSSMatchedStyles, {
    node,
    propertyState: SDK.CSSMatchedStyles.PropertyState.ACTIVE,
    nodeStyles: [],
  });

  const computedStyleModel = new ComputedStyle.ComputedStyleModel.ComputedStyleModel(node);
  sinon.stub(computedStyleModel, 'fetchComputedStyle').callsFake(() => {
    return Promise.resolve({node, computedStyle: properties});
  });
  sinon.stub(computedStyleModel, 'cssModel').callsFake(() => {
    return sinon.createStubInstance(
        SDK.CSSModel.CSSModel, {cachedMatchedCascadeForNode: Promise.resolve(cssMatchedStyles)});
  });
  const widget = new Elements.ComputedStyleWidget.ComputedStyleWidget(undefined, view);
  widget.nodeStyle = {node, computedStyle: properties};
  widget.matchedStyles = cssMatchedStyles;
  if (!view) {
    renderElementIntoDOM(widget);
  }
  return widget;
}

type ComputedStylesTreeData =
    ViewFunctionStub<typeof Elements.ComputedStyleWidget.ComputedStyleWidget>['input']['treeData'];

function getDisplayedProperties(widgetOrTreeData: Elements.ComputedStyleWidget.ComputedStyleWidget|
                                ComputedStylesTreeData): string[] {
  if (widgetOrTreeData instanceof Elements.ComputedStyleWidget.ComputedStyleWidget) {
    const tree = widgetOrTreeData.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
    assert.exists(tree, 'Tree not found');
    const propertyElements =
        tree.getInternalTreeOutlineForTest().shadowRoot.querySelectorAll('devtools-widget.computed-style-property');
    return Array.from(propertyElements, el => el.querySelector('[slot="name"]')?.textContent?.trim() ?? '');
  }
  const matchedPropertyNames: string[] = [];
  for (const node of widgetOrTreeData.tree) {
    const data = node.treeNodeData;
    if (data.tag === 'property') {
      matchedPropertyNames.push(data.propertyName);
      continue;
    }
    if (data.tag === 'category' && node.children) {
      for (const child of node.children) {
        if (child.treeNodeData.tag === 'property') {
          matchedPropertyNames.push(child.treeNodeData.propertyName);
        }
      }
    }
  }
  return matchedPropertyNames;
}

describe('ComputedStyleWidget', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  let computedStyleWidget: Elements.ComputedStyleWidget.ComputedStyleWidget|undefined;

  afterEach(() => {
    computedStyleWidget?.detach();
    computedStyleWidget = undefined;
  });

  describe('view', () => {
    function createDefaultViewInput(overrides: Partial<Elements.ComputedStyleWidget.ComputedStyleWidgetInput> = {}):
        Elements.ComputedStyleWidget.ComputedStyleWidgetInput {
      return {
        treeData: {tree: [], renderNode: node => html`${node.id}`},
        expandedNodeIds: new Set(),
        collapsedCategoryIds: new Set(),
        onToggleExpand: () => {},
        isNarrow: false,
        hasMatches: true,
        showInheritedComputedStylePropertiesSetting:
            Common.Settings.Settings.instance().createSetting('show-inherited-computed-style-properties', false),
        groupComputedStylesSetting: Common.Settings.Settings.instance().createSetting('group-computed-styles', false),
        onFilterChanged: () => {},
        filterText: '',
        filterIsRegex: false,
        onRegexToggled: () => {},
        includeToolbar: true,
        ...overrides,
      };
    }

    it('renders container class and toolbar when includeToolbar is true', () => {
      const target = document.createElement('div');
      renderElementIntoDOM(target);
      Elements.ComputedStyleWidget.DEFAULT_VIEW(createDefaultViewInput({includeToolbar: true, hasMatches: true}),
                                                undefined, target);
      assert.isTrue(target.classList.contains('styles-sidebar-computed-style-widget'));
      assert.isNotNull(target.querySelector('devtools-toolbar'));
      assert.isNull(target.querySelector('.gray-info-message'));
    });

    it('hides toolbar and shows no-matches message when hasMatches is false', () => {
      const target = document.createElement('div');
      renderElementIntoDOM(target);
      Elements.ComputedStyleWidget.DEFAULT_VIEW(createDefaultViewInput({includeToolbar: false, hasMatches: false}),
                                                undefined, target);
      assert.isNull(target.querySelector('devtools-toolbar'));
      assert.isNotNull(target.querySelector('.gray-info-message'));
    });

    it('forwards filter change events from the toolbar input', () => {
      const target = document.createElement('div');
      renderElementIntoDOM(target);
      const onFilterChanged = sinon.spy();
      Elements.ComputedStyleWidget.DEFAULT_VIEW(createDefaultViewInput({onFilterChanged}), undefined, target);

      const toolbarInput = target.querySelector('devtools-toolbar-input')!;
      toolbarInput.dispatchEvent(new CustomEvent('change', {detail: 'color'}));
      sinon.assert.calledOnceWithExactly(onFilterChanged, 'color');
    });

    it('forwards regex toggle events from the toolbar input', () => {
      const target = document.createElement('div');
      renderElementIntoDOM(target);
      const onRegexToggled = sinon.spy();
      Elements.ComputedStyleWidget.DEFAULT_VIEW(createDefaultViewInput({onRegexToggled}), undefined, target);

      const toolbarInput = target.querySelector('devtools-toolbar-input')!;
      toolbarInput.dispatchEvent(new CustomEvent('regextoggle', {detail: true}));
      sinon.assert.calledOnceWithExactly(onRegexToggled, true);
    });

    it('applies computed-narrow class when isNarrow is true', () => {
      const target = document.createElement('div');
      renderElementIntoDOM(target);
      Elements.ComputedStyleWidget.DEFAULT_VIEW(createDefaultViewInput({isNarrow: true}), undefined, target);

      const tree = target.querySelector('devtools-tree')!;
      assert.isTrue(tree.classList.contains('computed-narrow'));
    });
  });

  describe('trace element', () => {
    function createComputedStyleWidgetForTest(
        cssStyleDeclarationType: SDK.CSSStyleDeclaration.Type, cssStyleDeclarationName?: string,
        parentRule?: SDK.CSSRule.CSSRule): Elements.ComputedStyleWidget.ComputedStyleWidget {
      const {node} = createStubbedDomNodeWithModels({nodeId: 1});

      const stubCSSStyle = {
        styleSheetId: 'STYLE_SHEET_ID' as Protocol.DOM.StyleSheetId,
        cssProperties: [{
          name: 'color',
          value: 'red',
          disabled: false,
          implicit: false,
          longhandProperties: [],
          range: {startLine: 1, startColumn: 4, endLine: 1, endColumn: 20},
          text: 'color: red;',
        }],
        shorthandEntries: [],
      } as Protocol.CSS.CSSStyle;

      const cssMatchedStyles = sinon.createStubInstance(SDK.CSSMatchedStyles.CSSMatchedStyles, {
        node,
        propertyState: SDK.CSSMatchedStyles.PropertyState.ACTIVE,
        nodeStyles: [
          new SDK.CSSStyleDeclaration.CSSStyleDeclaration({} as SDK.CSSModel.CSSModel, parentRule ?? null, stubCSSStyle,
                                                          cssStyleDeclarationType, cssStyleDeclarationName),
        ],
      });

      const computedStyleModel = new ComputedStyle.ComputedStyleModel.ComputedStyleModel(node);
      sinon.stub(computedStyleModel, 'fetchComputedStyle').callsFake(() => {
        return Promise.resolve({node, computedStyle: new Map([['color', 'red']])});
      });
      sinon.stub(computedStyleModel, 'cssModel').callsFake(() => {
        return sinon.createStubInstance(
            SDK.CSSModel.CSSModel, {cachedMatchedCascadeForNode: Promise.resolve(cssMatchedStyles)});
      });
      const computedStyleWidget = new Elements.ComputedStyleWidget.ComputedStyleWidget();
      renderElementIntoDOM(computedStyleWidget);

      computedStyleWidget.nodeStyle = {node, computedStyle: new Map([['color', 'red']])};
      computedStyleWidget.matchedStyles = cssMatchedStyles;
      computedStyleWidget.propertyTraces = computedStyleModel.computePropertyTraces(cssMatchedStyles);

      return computedStyleWidget;
    }

    it('renders colors correctly', async () => {
      computedStyleWidget =
          createComputedStyleWidgetForTest(SDK.CSSStyleDeclaration.Type.Animation, '--animation-name');

      computedStyleWidget.requestUpdate();
      await computedStyleWidget.updateComplete;

      const tree = computedStyleWidget.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree')!;
      const traceElement = await expandAndWaitForTraceElement(tree);
      await UI.Widget.Widget.allUpdatesComplete;
      assert.strictEqual(traceElement?.innerText, 'red');
    });

    it('renders trace element with correct selector for declarations coming from animations', async () => {
      computedStyleWidget =
          createComputedStyleWidgetForTest(SDK.CSSStyleDeclaration.Type.Animation, '--animation-name');

      computedStyleWidget.requestUpdate();
      await computedStyleWidget.updateComplete;

      const tree = computedStyleWidget.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree')!;
      const traceElement = await expandAndWaitForTraceElement(tree);
      const traceSelector = traceElement.shadowRoot?.querySelector('.trace-selector');
      assert.strictEqual(traceSelector?.textContent, '--animation-name animation');
    });

    it('renders trace element with correct selector for declarations coming from WAAPI animations', async () => {
      computedStyleWidget = createComputedStyleWidgetForTest(SDK.CSSStyleDeclaration.Type.Animation);

      computedStyleWidget.requestUpdate();
      await computedStyleWidget.updateComplete;

      const tree = computedStyleWidget.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree')!;
      const traceElement = await expandAndWaitForTraceElement(tree);
      const traceSelector = traceElement.shadowRoot?.querySelector('.trace-selector');
      assert.strictEqual(traceSelector?.textContent, 'animation style');
    });

    it('renders trace element with correct selector for declarations transitions', async () => {
      computedStyleWidget = createComputedStyleWidgetForTest(SDK.CSSStyleDeclaration.Type.Transition);

      computedStyleWidget.requestUpdate();
      await computedStyleWidget.updateComplete;

      const tree = computedStyleWidget.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree')!;
      const traceElement = await expandAndWaitForTraceElement(tree);
      const traceSelector = traceElement.shadowRoot?.querySelector('.trace-selector');
      assert.strictEqual(traceSelector?.textContent, 'transitions style');
    });

    it('renders trace element with correct selector for declarations coming from CSS rules', async () => {
      computedStyleWidget = createComputedStyleWidgetForTest(
          SDK.CSSStyleDeclaration.Type.Regular, undefined,
          SDK.CSSRule.CSSStyleRule.createDummyRule({} as SDK.CSSModel.CSSModel, '.container'));

      computedStyleWidget.requestUpdate();
      await computedStyleWidget.updateComplete;

      const tree = computedStyleWidget.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree')!;
      const traceElement = await expandAndWaitForTraceElement(tree);
      const traceSelector = traceElement.shadowRoot?.querySelector('.trace-selector');
      assert.strictEqual(traceSelector?.textContent, '.container');
    });

    it('renders trace element with correct selector for declarations coming from inline styles', async () => {
      computedStyleWidget = createComputedStyleWidgetForTest(SDK.CSSStyleDeclaration.Type.Inline);

      computedStyleWidget.requestUpdate();
      await computedStyleWidget.updateComplete;

      const tree = computedStyleWidget.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree')!;
      const traceElement = await expandAndWaitForTraceElement(tree);
      const traceSelector = traceElement.shadowRoot?.querySelector('.trace-selector');
      assert.strictEqual(traceSelector?.textContent, 'element.style');
    });
  });

  describe('filtering', () => {
    it('can take a filter that is passed as a string', async () => {
      const properties = new Map([
        ['display', 'block'],
        ['height', '100px'],
        ['width', '200px'],
      ]);
      computedStyleWidget = createWidgetWithMultipleProperties(properties);
      computedStyleWidget.requestUpdate();
      computedStyleWidget.filterText = 'display|height';
      await computedStyleWidget.updateComplete;
      await UI.Widget.Widget.allUpdatesComplete;
      const matchedPropertyNames = await getDisplayedProperties(computedStyleWidget);
      // We filtered for the exact string `display|height`, not the regex
      assert.lengthOf(matchedPropertyNames, 0);
      assert.isFalse(computedStyleWidget.filterIsRegex);
    });

    it('can take a filter that is passed as a regexp', async () => {
      const properties = new Map([
        ['display', 'block'],
        ['height', '100px'],
        ['width', '200px'],
      ]);
      computedStyleWidget = createWidgetWithMultipleProperties(properties);
      computedStyleWidget.requestUpdate();
      computedStyleWidget.filterText = new RegExp('display|height');
      await computedStyleWidget.updateComplete;
      await UI.Widget.Widget.allUpdatesComplete;
      const matchedPropertyNames = await getDisplayedProperties(computedStyleWidget);
      assert.sameMembers(matchedPropertyNames, ['display', 'height']);
      assert.isTrue(computedStyleWidget.filterIsRegex);
    });

    function regexButtonOf(widget: Elements.ComputedStyleWidget.ComputedStyleWidget): Buttons.Button.Button {
      // The clear button is also a devtools-button, so match on the jslog context.
      const buttons = [...widget.contentElement.querySelectorAll('devtools-button')];
      const button = buttons.find(candidate => candidate.jslogContext === 'regular-expression');
      assert.instanceOf(button, Buttons.Button.Button);
      return button;
    }

    it('turns the regex toggle off when filterComputedStyles is called with display text', async () => {
      // This is the path 'View computed value' takes: it applies a regex filter alongside
      // plain display text, which switches the regex toggle back off without losing the regex.
      const properties = new Map([
        ['display', 'block'],
        ['height', '100px'],
      ]);
      computedStyleWidget = createWidgetWithMultipleProperties(properties);
      computedStyleWidget.filterText = new RegExp('display|height');
      computedStyleWidget.requestUpdate();
      await computedStyleWidget.updateComplete;
      await UI.Widget.Widget.allUpdatesComplete;
      assert.isTrue(regexButtonOf(computedStyleWidget).toggled);

      await computedStyleWidget.filterComputedStyles(/^display$/i, 'display');
      await UI.Widget.Widget.allUpdatesComplete;

      assert.isFalse(computedStyleWidget.filterIsRegex);
      assert.isFalse(regexButtonOf(computedStyleWidget).toggled);
      assert.strictEqual<RegExp|string>(computedStyleWidget.filterText, 'display');
    });

    it('re-evaluates the active filter when filterIsRegex changes', async () => {
      const properties = new Map([
        ['display', 'block'],
        ['height', '100px'],
        ['width', '200px'],
      ]);
      computedStyleWidget = createWidgetWithMultipleProperties(properties);
      computedStyleWidget.filterText = 'display|height';
      computedStyleWidget.requestUpdate();
      await computedStyleWidget.updateComplete;
      await UI.Widget.Widget.allUpdatesComplete;
      assert.lengthOf(await getDisplayedProperties(computedStyleWidget), 0);

      computedStyleWidget.filterIsRegex = true;
      await computedStyleWidget.updateComplete;
      await UI.Widget.Widget.allUpdatesComplete;
      assert.sameMembers(await getDisplayedProperties(computedStyleWidget), ['display', 'height']);
      assert.isTrue(regexButtonOf(computedStyleWidget).toggled);

      computedStyleWidget.filterIsRegex = false;
      await computedStyleWidget.updateComplete;
      await UI.Widget.Widget.allUpdatesComplete;
      assert.lengthOf(await getDisplayedProperties(computedStyleWidget), 0);
      assert.isFalse(regexButtonOf(computedStyleWidget).toggled);
    });

    it('notifies onFilterTextChanged on filter, regex toggle, and programmatic filterComputedStyles updates',
       async () => {
         const properties = new Map([['display', 'block']]);
         const view = createViewFunctionStub(Elements.ComputedStyleWidget.ComputedStyleWidget);
         computedStyleWidget = createWidgetWithMultipleProperties(properties, false, view);
         const onFilterTextChanged = sinon.spy();
         computedStyleWidget.onFilterTextChanged = onFilterTextChanged;
         computedStyleWidget.requestUpdate();
         const initialInput = await view.nextInput;

         initialInput.onFilterChanged('disp');
         const afterFilterInput = await view.nextInput;
         sinon.assert.calledOnceWithExactly(onFilterTextChanged, 'disp', false);

         afterFilterInput.onRegexToggled(true);
         await view.nextInput;
         sinon.assert.calledTwice(onFilterTextChanged);
         sinon.assert.calledWithExactly(onFilterTextChanged.secondCall, 'disp', true);

         await computedStyleWidget.filterComputedStyles(/^display$/i, 'display');
         sinon.assert.calledThrice(onFilterTextChanged);
         sinon.assert.calledWithExactly(onFilterTextChanged.thirdCall, 'display', false);
       });

    it('renders a regex toggle button that is off by default', async () => {
      const properties = new Map([
        ['display', 'block'],
        ['height', '100px'],
      ]);
      computedStyleWidget = createWidgetWithMultipleProperties(properties);
      computedStyleWidget.requestUpdate();
      await computedStyleWidget.updateComplete;
      await UI.Widget.Widget.allUpdatesComplete;

      const regexButton = computedStyleWidget.contentElement.querySelector('devtools-button');
      assert.exists(regexButton);
    });

    it('filters with plain text by default (pipe is literal, not OR)', async () => {
      const properties = new Map([
        ['display', 'block'],
        ['height', '100px'],
        ['width', '200px'],
      ]);
      computedStyleWidget = createWidgetWithMultipleProperties(properties);
      computedStyleWidget.requestUpdate();
      await computedStyleWidget.updateComplete;

      // In plain text mode, "display|height" is escaped and treated as a literal string.
      // No property name contains the literal character "|", so nothing matches.
      await computedStyleWidget.filterComputedStyles(new RegExp('display\\|height', 'i'));
      assert.lengthOf(getDisplayedProperties(computedStyleWidget), 0);
    });

    it('filters with regex OR when given a real regex', async () => {
      const properties = new Map([
        ['display', 'block'],
        ['height', '100px'],
        ['width', '200px'],
      ]);
      computedStyleWidget = createWidgetWithMultipleProperties(properties);
      computedStyleWidget.requestUpdate();
      await computedStyleWidget.updateComplete;

      // When regex mode is on, "display|width" is a real regex OR.
      await computedStyleWidget.filterComputedStyles(new RegExp('display|width', 'i'));
      const matchedPropertyNames = getDisplayedProperties(computedStyleWidget);
      assert.sameMembers(matchedPropertyNames, ['display', 'width']);
    });
  });

  describe('grouping', () => {
    it('renders a property in every category it belongs to', async () => {
      Common.Settings.Settings.instance().createSetting('show-inherited-computed-style-properties', false).set(true);
      const view = createViewFunctionStub(Elements.ComputedStyleWidget.ComputedStyleWidget);
      computedStyleWidget = createWidgetWithMultipleProperties(new Map([['order', '1']]), true, view);
      computedStyleWidget.requestUpdate();
      await computedStyleWidget.updateComplete;

      const propertyNames = getDisplayedProperties(view.input.treeData);
      assert.deepEqual(propertyNames, ['order', 'order', 'order']);

      const propertyNodeIds: string[] = [];
      for (const category of view.input.treeData.tree) {
        for (const child of category.children ?? []) {
          propertyNodeIds.push(child.id);
        }
      }
      assert.deepEqual(propertyNodeIds, ['Layout:order', 'Grid:order', 'Flex:order']);
    });
  });

  describe('settings', () => {
    const SETTING_NAMES = ['show-inherited-computed-style-properties', 'group-computed-styles'];

    function countSettingListeners(): number[] {
      const {listeners} = Common.Settings.Settings.instance().eventTargetForTest;
      return SETTING_NAMES.map(name => listeners?.get(name)?.size ?? 0);
    }

    it('only listens to setting changes while shown', () => {
      const initialCounts = countSettingListeners();

      // Stub the view, as its toolbar checkboxes listen to the settings on their own.
      const view = createViewFunctionStub(Elements.ComputedStyleWidget.ComputedStyleWidget);
      computedStyleWidget = new Elements.ComputedStyleWidget.ComputedStyleWidget(undefined, view);
      assert.deepEqual(countSettingListeners(), initialCounts);

      renderElementIntoDOM(computedStyleWidget);
      assert.deepEqual(countSettingListeners(), initialCounts.map(count => count + 1));

      computedStyleWidget.detach();
      assert.deepEqual(countSettingListeners(), initialCounts);
    });

    it('re-renders when a setting changes while shown', async () => {
      Common.Settings.Settings.instance().createSetting('show-inherited-computed-style-properties', false).set(true);
      const view = createViewFunctionStub(Elements.ComputedStyleWidget.ComputedStyleWidget);
      computedStyleWidget = createWidgetWithMultipleProperties(new Map([['order', '1']]), false, view);
      renderElementIntoDOM(computedStyleWidget);
      await computedStyleWidget.updateComplete;
      assert.deepEqual(getDisplayedProperties(view.input.treeData), ['order']);

      Common.Settings.Settings.instance().createSetting('group-computed-styles', false).set(true);
      await computedStyleWidget.updateComplete;

      assert.deepEqual(getDisplayedProperties(view.input.treeData), ['order', 'order', 'order']);
    });
  });

  describe('narrow view', () => {
    it('applies the computed-narrow class when width is less than 260px by default', async () => {
      const properties = new Map([
        ['display', 'block'],
      ]);
      computedStyleWidget = createWidgetWithMultipleProperties(properties);
      await computedStyleWidget.updateComplete;
      const tree = computedStyleWidget.contentElement.querySelector('devtools-tree');
      assert.exists(tree);

      // Set width to 200px
      sinon.stub(computedStyleWidget.contentElement, 'offsetWidth').get(() => 200);
      computedStyleWidget.onResize();
      await computedStyleWidget.updateComplete;
      assert.isTrue(tree.classList.contains('computed-narrow'));

      // Set width to 300px
      sinon.stub(computedStyleWidget.contentElement, 'offsetWidth').get(() => 300);
      computedStyleWidget.onResize();
      await computedStyleWidget.updateComplete;
      assert.isFalse(tree.classList.contains('computed-narrow'));
    });

    it('does not apply the computed-narrow class when enableNarrowViewResizing is false', async () => {
      const properties = new Map([
        ['display', 'block'],
      ]);
      computedStyleWidget = createWidgetWithMultipleProperties(properties);
      computedStyleWidget.enableNarrowViewResizing = false;
      await computedStyleWidget.updateComplete;
      const tree = computedStyleWidget.contentElement.querySelector('devtools-tree');
      assert.exists(tree);

      // Set width to 200px
      sinon.stub(computedStyleWidget.contentElement, 'offsetWidth').get(() => 200);
      computedStyleWidget.onResize();
      await computedStyleWidget.updateComplete;
      assert.isFalse(tree.classList.contains('computed-narrow'));
    });
  });

  it('keeps the first tree item keyboard-focusable when styles arrive after the initial empty render', async () => {
    const {node} = createStubbedDomNodeWithModels({nodeId: 1});
    const cssMatchedStyles = sinon.createStubInstance(SDK.CSSMatchedStyles.CSSMatchedStyles, {
      node,
      propertyState: SDK.CSSMatchedStyles.PropertyState.ACTIVE,
      nodeStyles: [],
    });

    computedStyleWidget = new Elements.ComputedStyleWidget.ComputedStyleWidget();
    renderElementIntoDOM(computedStyleWidget);
    await computedStyleWidget.updateComplete;
    await raf();

    computedStyleWidget.nodeStyle = {node, computedStyle: new Map([['display', 'block'], ['color', 'red']])};
    computedStyleWidget.matchedStyles = cssMatchedStyles;
    await computedStyleWidget.updateComplete;
    await raf();

    const tree = computedStyleWidget.contentElement.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
    assert.exists(tree);
    const internalTree = tree.getInternalTreeOutlineForTest();
    const treeItems = internalTree.shadowRoot.querySelectorAll<HTMLLIElement>('li[role="treeitem"]');
    assert.isNotEmpty(treeItems);
    internalTree.focus();
    assert.isTrue(treeItems[0].classList.contains('selected'));
    assert.strictEqual(internalTree.shadowRoot.activeElement, treeItems[0]);
  });

  function createDeclaration(
      cssModel: SDK.CSSModel.CSSModel,
      name: string,
      value: string,
      {rule = null, type = SDK.CSSStyleDeclaration.Type.Inline, styleSheetId = 'SHEET_1'}: {
        rule?: SDK.CSSRule.CSSRule|null,
        type?: SDK.CSSStyleDeclaration.Type,
        styleSheetId?: string,
      } = {},
      ): SDK.CSSStyleDeclaration.CSSStyleDeclaration {
    const text = `${name}: ${value};`;
    return new SDK.CSSStyleDeclaration.CSSStyleDeclaration(cssModel, rule, {
      styleSheetId: styleSheetId as Protocol.DOM.StyleSheetId,
      cssProperties: [{
        name,
        value,
        disabled: false,
        implicit: false,
        longhandProperties: [],
        range: {startLine: 0, startColumn: 0, endLine: 0, endColumn: text.length},
        text,
      }],
      shorthandEntries: [],
    } as Protocol.CSS.CSSStyle,
                                                           type);
  }

  function createWidgetWithTrace({selector}: {selector?: string} = {}):
      Elements.ComputedStyleWidget.ComputedStyleWidget {
    const {node} = createStubbedDomNodeWithModels({nodeId: 1});
    const cssModel = sinon.createStubInstance(SDK.CSSModel.CSSModel);
    const rule = selector ? SDK.CSSRule.CSSStyleRule.createDummyRule(cssModel, selector) : null;
    const type = selector ? SDK.CSSStyleDeclaration.Type.Regular : SDK.CSSStyleDeclaration.Type.Inline;
    const decl = createDeclaration(cssModel, 'color', 'red', {rule, type});
    const cssMatchedStyles = sinon.createStubInstance(SDK.CSSMatchedStyles.CSSMatchedStyles, {
      node,
      propertyState: SDK.CSSMatchedStyles.PropertyState.ACTIVE,
      nodeStyles: [decl],
    });

    const widget = new Elements.ComputedStyleWidget.ComputedStyleWidget();
    renderElementIntoDOM(widget);
    widget.nodeStyle = {node, computedStyle: new Map([['color', 'red']])};
    widget.matchedStyles = cssMatchedStyles;
    widget.propertyTraces = new Map([['color', [decl.leadingProperties()[0]]]]);
    return widget;
  }

  describe('screenshots', () => {
    function createRichWidget(
        {width = 400, height = 320, group = false, showAll = true}:
            {width?: number, height?: number, group?: boolean, showAll?: boolean} = {},
        ): Elements.ComputedStyleWidget.ComputedStyleWidget {
      Common.Settings.Settings.instance().createSetting('show-inherited-computed-style-properties', false).set(showAll);
      Common.Settings.Settings.instance().createSetting('group-computed-styles', false).set(group);

      const {node} = createStubbedDomNodeWithModels({nodeId: 1});
      const cssModel = sinon.createStubInstance(SDK.CSSModel.CSSModel);
      const containerRule = SDK.CSSRule.CSSStyleRule.createDummyRule(cssModel, '.container');
      const divRule = SDK.CSSRule.CSSStyleRule.createDummyRule(cssModel, 'div');

      const activeColorDecl = createDeclaration(cssModel, 'color', 'rgb(255, 0, 0)', {
        rule: containerRule,
        type: SDK.CSSStyleDeclaration.Type.Regular,
        styleSheetId: 'SHEET_1',
      });
      const overloadedColorDecl = createDeclaration(cssModel, 'color', 'rgb(0, 0, 255)', {
        rule: divRule,
        type: SDK.CSSStyleDeclaration.Type.Regular,
        styleSheetId: 'SHEET_2',
      });
      const inlineDisplayDecl = createDeclaration(cssModel, 'display', 'block', {styleSheetId: 'SHEET_3'});

      const activeColorProp = activeColorDecl.leadingProperties()[0];
      const overloadedColorProp = overloadedColorDecl.leadingProperties()[0];
      const inlineDisplayProp = inlineDisplayDecl.leadingProperties()[0];

      const cssMatchedStyles = sinon.createStubInstance(SDK.CSSMatchedStyles.CSSMatchedStyles, {
        node,
        nodeStyles: [activeColorDecl, overloadedColorDecl, inlineDisplayDecl],
      });
      cssMatchedStyles.propertyState.callsFake(prop => {
        return prop === overloadedColorProp ? SDK.CSSMatchedStyles.PropertyState.OVERLOADED :
                                              SDK.CSSMatchedStyles.PropertyState.ACTIVE;
      });

      const widget = new Elements.ComputedStyleWidget.ComputedStyleWidget();
      renderElementIntoDOM(widget, {width, height});
      widget.nodeStyle = {
        node,
        computedStyle: new Map([
          ['--accent', 'rgb(0, 128, 0)'],
          ['color', 'rgb(255, 0, 0)'],
          ['display', 'block'],
          ['font-size', '14px'],
          ['order', '1'],
        ]),
      };
      widget.matchedStyles = cssMatchedStyles;
      widget.propertyTraces = new Map<string, SDK.CSSProperty.CSSProperty[]>([
        ['color', [activeColorProp, overloadedColorProp]],
        ['display', [inlineDisplayProp]],
      ]);
      return widget;
    }

    it('renders alphabetical computed styles', async () => {
      computedStyleWidget = createRichWidget();
      await waitForWidget(computedStyleWidget);
      await assertScreenshot('elements/computed_style_widget_alphabetical.png');
    });

    it('renders expanded property trace', async () => {
      computedStyleWidget = createRichWidget();
      await waitForWidget(computedStyleWidget);

      await expandAllTreeItems(computedStyleWidget);
      await waitForWidget(computedStyleWidget);
      await assertScreenshot('elements/computed_style_widget_expanded_trace.png');
    });

    it('renders grouped computed styles', async () => {
      computedStyleWidget = createRichWidget({group: true, height: 350});
      await waitForWidget(computedStyleWidget);
      await assertScreenshot('elements/computed_style_widget_grouped.png');
    });

    it('renders narrow view', async () => {
      computedStyleWidget = createRichWidget({width: 220, height: 320});
      computedStyleWidget.onResize();
      await waitForWidget(computedStyleWidget);
      await assertScreenshot('elements/computed_style_widget_narrow.png');
    });

    it('renders no matching property message', async () => {
      computedStyleWidget = createRichWidget({height: 200});
      computedStyleWidget.filterText = 'nonexistent-property';
      await waitForWidget(computedStyleWidget);
      await raf();
      await assertScreenshot('elements/computed_style_widget_no_matches.png');
    });
  });

  describe('tree expansion and edge cases', () => {
    it('keeps a collapsed category collapsed across re-renders in grouped mode', async () => {
      Common.Settings.Settings.instance().createSetting('show-inherited-computed-style-properties', false).set(true);
      computedStyleWidget = createWidgetWithMultipleProperties(new Map([
                                                                 ['display', 'block'],
                                                                 ['color', 'red'],
                                                               ]),
                                                               true);
      await waitForWidget(computedStyleWidget);

      assert.lengthOf(getTopLevelTreeItems(computedStyleWidget), 2);
      assert.isTrue(isTopLevelTreeItemExpanded(computedStyleWidget, 0));
      assert.strictEqual(getVisibleCategoryPropertyCount(computedStyleWidget, 0), 1);

      setTopLevelTreeItemExpanded(computedStyleWidget, 0, false);
      await waitForWidget(computedStyleWidget);
      assert.isFalse(isTopLevelTreeItemExpanded(computedStyleWidget, 0));
      assert.strictEqual(getVisibleCategoryPropertyCount(computedStyleWidget, 0), 0);

      // Trigger an unrelated re-render and confirm the category stays collapsed.
      computedStyleWidget.requestUpdate();
      await waitForWidget(computedStyleWidget);
      assert.isFalse(isTopLevelTreeItemExpanded(computedStyleWidget, 0));
      assert.strictEqual(getVisibleCategoryPropertyCount(computedStyleWidget, 0), 0);

      // Re-expanding restores its children.
      setTopLevelTreeItemExpanded(computedStyleWidget, 0, true);
      await waitForWidget(computedStyleWidget);
      assert.isTrue(isTopLevelTreeItemExpanded(computedStyleWidget, 0));
      assert.strictEqual(getVisibleCategoryPropertyCount(computedStyleWidget, 0), 1);
    });

    it('preserves expanded property trace across re-renders and removes trace when collapsed', async () => {
      computedStyleWidget = createWidgetWithTrace();
      await waitForWidget(computedStyleWidget);

      assert.isNull(queryTraceElement(computedStyleWidget));

      setTopLevelTreeItemExpanded(computedStyleWidget, 0, true);
      await waitForWidget(computedStyleWidget);
      assert.isNotNull(queryTraceElement(computedStyleWidget));

      // Re-render preserves expanded trace.
      computedStyleWidget.requestUpdate();
      await waitForWidget(computedStyleWidget);
      assert.isTrue(isTopLevelTreeItemExpanded(computedStyleWidget, 0));
      assert.isNotNull(queryTraceElement(computedStyleWidget));

      // Collapsing removes the rendered trace child.
      setTopLevelTreeItemExpanded(computedStyleWidget, 0, false);
      await waitForWidget(computedStyleWidget);
      assert.isFalse(isTopLevelTreeItemExpanded(computedStyleWidget, 0));
      assert.isNull(queryTraceElement(computedStyleWidget));
    });

    it('filters grouped categories, hides empty categories, and restores when cleared', async () => {
      Common.Settings.Settings.instance().createSetting('show-inherited-computed-style-properties', false).set(true);
      computedStyleWidget = createWidgetWithMultipleProperties(new Map([
                                                                 ['display', 'block'],
                                                                 ['color', 'red'],
                                                                 ['font-size', '14px'],
                                                               ]),
                                                               true);
      await waitForWidget(computedStyleWidget);

      assert.lengthOf(getTopLevelTreeItems(computedStyleWidget), 3);

      computedStyleWidget.filterText = 'color';
      await waitForWidget(computedStyleWidget);
      assert.lengthOf(getTopLevelTreeItems(computedStyleWidget), 1);
      assert.deepEqual(await getDisplayedProperties(computedStyleWidget), ['color']);

      computedStyleWidget.filterText = 'no-such-prop';
      await waitForWidget(computedStyleWidget);
      assert.lengthOf(getTopLevelTreeItems(computedStyleWidget), 0);
      assert.isNotNull(computedStyleWidget.contentElement.querySelector('.gray-info-message'));

      computedStyleWidget.filterText = '';
      await waitForWidget(computedStyleWidget);
      assert.lengthOf(getTopLevelTreeItems(computedStyleWidget), 3);
      assert.isNull(computedStyleWidget.contentElement.querySelector('.gray-info-message'));
    });

    it('clears the tree when nodeStyle is set to null', async () => {
      computedStyleWidget = createWidgetWithMultipleProperties(new Map([['display', 'block']]));
      await waitForWidget(computedStyleWidget);
      assert.deepEqual(await getDisplayedProperties(computedStyleWidget), ['display']);

      computedStyleWidget.nodeStyle = null;
      await waitForWidget(computedStyleWidget);
      assert.deepEqual(await getDisplayedProperties(computedStyleWidget), []);
      assert.isNotNull(computedStyleWidget.contentElement.querySelector('.gray-info-message'));
    });

    it('preserves Linkifier metadata and click handling on trace rule-origin links', async () => {
      const liveLink = Components.Linkifier.Linkifier.linkifyURL(urlString`https://example.com/styles.css`,
                                                                 {text: 'styles.css:1', lineNumber: 0});
      sinon.stub(Elements.StylePropertiesSection.StylePropertiesSection, 'createRuleOriginNode')
          .returns(html`${liveLink}`);

      computedStyleWidget = createWidgetWithTrace({selector: '.linked'});
      await waitForWidget(computedStyleWidget);

      await expandAllTreeItems(computedStyleWidget);
      await waitForWidget(computedStyleWidget);
      const traceElement = queryTraceElement(computedStyleWidget);
      assert.exists(traceElement, 'Expected trace element to be rendered');
      const renderedLink = traceElement.shadowRoot?.querySelector<HTMLElement>('.trace-link .devtools-link');
      assert.exists(renderedLink, 'Expected linkified rule origin element in trace-link');
      assert.strictEqual(renderedLink, liveLink, 'Expected live Linkifier element');
      const linkInfo = Components.Linkifier.Linkifier.linkInfo(renderedLink);
      assert.exists(linkInfo, 'Expected Linkifier WeakMap metadata to be preserved');

      const invokeSpy = sinon.stub(Components.Linkifier.Linkifier, 'invokeFirstAction').returns(true);
      renderedLink.click();
      sinon.assert.calledOnceWithExactly(invokeSpy, linkInfo);
    });

    it('preserves live URLRenderer link elements inside computed property values', async () => {
      Common.Settings.Settings.instance().createSetting('show-inherited-computed-style-properties', false).set(true);
      computedStyleWidget =
          createWidgetWithMultipleProperties(new Map([['background-image', 'url("https://example.com/a.png")']]));
      await waitForWidget(computedStyleWidget);

      const renderedLink = queryPropertyValueLink(computedStyleWidget);
      assert.exists(renderedLink, 'Expected URLRenderer link inside computed-style-property');
      const linkInfo = Components.Linkifier.Linkifier.linkInfo(renderedLink);
      assert.exists(linkInfo, 'Expected Linkifier WeakMap metadata to be preserved on URLRenderer link');

      const invokeSpy = sinon.stub(Components.Linkifier.Linkifier, 'invokeFirstAction').returns(true);
      renderedLink.click();
      sinon.assert.calledOnceWithExactly(invokeSpy, linkInfo);
    });

    it('re-expands a collapsed category when filtering in grouped mode', async () => {
      Common.Settings.Settings.instance().createSetting('show-inherited-computed-style-properties', false).set(true);
      computedStyleWidget = createWidgetWithMultipleProperties(new Map([
                                                                 ['display', 'block'],
                                                                 ['color', 'red'],
                                                               ]),
                                                               true);
      await waitForWidget(computedStyleWidget);

      setTopLevelTreeItemExpanded(computedStyleWidget, 0, false);
      await waitForWidget(computedStyleWidget);
      assert.isFalse(isTopLevelTreeItemExpanded(computedStyleWidget, 0));
      assert.strictEqual(getVisibleCategoryPropertyCount(computedStyleWidget, 0), 0);

      computedStyleWidget.filterText = 'display';
      await waitForWidget(computedStyleWidget);
      assert.lengthOf(getTopLevelTreeItems(computedStyleWidget), 1);
      assert.isTrue(isTopLevelTreeItemExpanded(computedStyleWidget, 0));
      assert.strictEqual(getVisibleCategoryPropertyCount(computedStyleWidget, 0), 1);
    });

    it('preserves expanded property trace state when traces disappear and reappear', async () => {
      const {node} = createStubbedDomNodeWithModels({nodeId: 1});
      const cssModel = sinon.createStubInstance(SDK.CSSModel.CSSModel);
      const decl = createDeclaration(cssModel, 'color', 'red');
      const savedTraces = new Map([['color', [decl.leadingProperties()[0]]]]);
      const cssMatchedStyles = sinon.createStubInstance(SDK.CSSMatchedStyles.CSSMatchedStyles, {
        node,
        propertyState: SDK.CSSMatchedStyles.PropertyState.ACTIVE,
        nodeStyles: [decl],
      });

      computedStyleWidget = new Elements.ComputedStyleWidget.ComputedStyleWidget();
      renderElementIntoDOM(computedStyleWidget);
      computedStyleWidget.nodeStyle = {node, computedStyle: new Map([['color', 'red']])};
      computedStyleWidget.matchedStyles = cssMatchedStyles;
      computedStyleWidget.propertyTraces = savedTraces;
      await waitForWidget(computedStyleWidget);

      setTopLevelTreeItemExpanded(computedStyleWidget, 0, true);
      await waitForWidget(computedStyleWidget);
      assert.isTrue(isTopLevelTreeItemExpanded(computedStyleWidget, 0));
      assert.isNotNull(queryTraceElement(computedStyleWidget));

      // Rebuild without a trace (e.g. switching to a node without a trace for this property).
      computedStyleWidget.propertyTraces = new Map();
      await waitForWidget(computedStyleWidget);
      assert.isNull(queryTraceElement(computedStyleWidget));

      // Rebuild with the trace restored: the property should still be expanded.
      computedStyleWidget.propertyTraces = savedTraces;
      await waitForWidget(computedStyleWidget);
      assert.isTrue(isTopLevelTreeItemExpanded(computedStyleWidget, 0));
      assert.isNotNull(queryTraceElement(computedStyleWidget));
    });

    it('renders multiple animation traces without rules or ranges with unique keys', async () => {
      const {node} = createStubbedDomNodeWithModels({nodeId: 1});
      const cssModel = sinon.createStubInstance(SDK.CSSModel.CSSModel);
      const makeAnimationDecl = (value: string) =>
          new SDK.CSSStyleDeclaration.CSSStyleDeclaration(cssModel, null, {
            cssProperties: [{name: 'color', value, disabled: false, implicit: false, longhandProperties: []}],
            shorthandEntries: [],
          } as Protocol.CSS.CSSStyle,
                                                          SDK.CSSStyleDeclaration.Type.Animation);
      const decl1 = makeAnimationDecl('red');
      const decl2 = makeAnimationDecl('blue');
      const cssMatchedStyles = sinon.createStubInstance(SDK.CSSMatchedStyles.CSSMatchedStyles, {
        node,
        propertyState: SDK.CSSMatchedStyles.PropertyState.ACTIVE,
        nodeStyles: [decl1, decl2],
      });

      const view = createViewFunctionStub(Elements.ComputedStyleWidget.ComputedStyleWidget);
      computedStyleWidget = new Elements.ComputedStyleWidget.ComputedStyleWidget(undefined, view);
      computedStyleWidget.nodeStyle = {node, computedStyle: new Map([['color', 'red']])};
      computedStyleWidget.matchedStyles = cssMatchedStyles;
      computedStyleWidget.propertyTraces =
          new Map([['color', [decl1.leadingProperties()[0], decl2.leadingProperties()[0]]]]);
      await view.nextInput;

      const children = view.input.treeData.tree[0].children ?? [];
      assert.lengthOf(children, 2);
      assert.strictEqual(new Set(children.map(c => c.id)).size, 2);
    });
  });
});

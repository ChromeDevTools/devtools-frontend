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
import type * as TreeOutline from '../../ui/components/tree_outline/tree_outline.js';
import * as Components from '../../ui/legacy/components/utils/utils.js';
import * as UI from '../../ui/legacy/legacy.js';
import {html} from '../../ui/lit/lit.js';

import * as Elements from './elements.js';

const {urlString} = Platform.DevToolsPath;

async function waitForTraceElement(treeOutline: TreeOutline.TreeOutline.TreeOutline<unknown>): Promise<HTMLElement> {
  const element = treeOutline.shadowRoot?.querySelector<HTMLElement>('devtools-widget.computed-style-trace');
  if (element) {
    await UI.Widget.Widget.get(element)?.updateComplete;
    return element;
  }

  return await new Promise<HTMLElement>(resolve => {
    requestAnimationFrame(async () => {
      const result = await waitForTraceElement(treeOutline);
      resolve(result);
    });
  });
}

function getTreeOutline(widget: Elements.ComputedStyleWidget.ComputedStyleWidget):
    TreeOutline.TreeOutline.TreeOutline<unknown> {
  const treeOutline =
      widget.contentElement.querySelector<TreeOutline.TreeOutline.TreeOutline<unknown>>('devtools-tree-outline');
  assert.exists(treeOutline, 'TreeOutline not found');
  return treeOutline;
}

function getTopLevelTreeItems(widget: Elements.ComputedStyleWidget.ComputedStyleWidget): HTMLLIElement[] {
  return [...getTreeOutline(widget).shadowRoot!.querySelectorAll<HTMLLIElement>(
      'ul[role="tree"] > li[role="treeitem"]')];
}

function isTopLevelTreeItemExpanded(widget: Elements.ComputedStyleWidget.ComputedStyleWidget, index: number): boolean {
  const item = getTopLevelTreeItems(widget)[index];
  assert.exists(item, `Expected top-level tree item at index ${index}`);
  return item.getAttribute('aria-expanded') === 'true';
}

function getVisibleCategoryPropertyCount(widget: Elements.ComputedStyleWidget.ComputedStyleWidget,
                                         index: number): number {
  const item = getTopLevelTreeItems(widget)[index];
  assert.exists(item, `Expected top-level tree item at index ${index}`);
  return item.querySelectorAll('devtools-widget.computed-style-property').length;
}

function setTopLevelTreeItemExpanded(widget: Elements.ComputedStyleWidget.ComputedStyleWidget, index: number,
                                     expanded: boolean): void {
  if (isTopLevelTreeItemExpanded(widget, index) === expanded) {
    return;
  }
  const item = getTopLevelTreeItems(widget)[index];
  assert.exists(item, `Expected top-level tree item at index ${index}`);
  item.querySelector<HTMLElement>('.arrow-icon')!.click();
}

async function expandAllTreeItems(widget: Elements.ComputedStyleWidget.ComputedStyleWidget): Promise<void> {
  await getTreeOutline(widget).expandRecursively(2);
}

function queryTraceElement(widget: Elements.ComputedStyleWidget.ComputedStyleWidget): HTMLElement|null {
  return getTreeOutline(widget).shadowRoot!.querySelector<HTMLElement>('devtools-widget.computed-style-trace');
}

function queryPropertyValueLink(widget: Elements.ComputedStyleWidget.ComputedStyleWidget): HTMLElement|null {
  return getTreeOutline(widget).shadowRoot!.querySelector<HTMLElement>(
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

async function getDisplayedProperties(widgetOrTreeData: Elements.ComputedStyleWidget.ComputedStyleWidget|
                                      ComputedStylesTreeData): Promise<string[]> {
  let treeData: ComputedStylesTreeData;
  if (widgetOrTreeData instanceof Elements.ComputedStyleWidget.ComputedStyleWidget) {
    const treeOutline = widgetOrTreeData.contentElement.querySelector('devtools-tree-outline');
    assert.exists(treeOutline, 'Tree outline not found');
    treeData = treeOutline.data as ComputedStylesTreeData;
  } else {
    treeData = widgetOrTreeData;
  }
  type TreeNodeData = {tag: 'property', propertyName: string}|{tag: 'category'};
  const matchedPropertyNames: string[] = [];
  for (const node of treeData.tree) {
    const data = node.treeNodeData as TreeNodeData;
    if (data.tag === 'property') {
      matchedPropertyNames.push(data.propertyName);
      continue;
    }
    if (data.tag === 'category' && node.children) {
      const children = await node.children();
      for (const child of children) {
        const childData = child.treeNodeData as TreeNodeData;
        if (childData.tag === 'property') {
          matchedPropertyNames.push(childData.propertyName);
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
        treeData: {tree: [], compact: true, defaultRenderer: node => html`${node.id}`},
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
      Elements.ComputedStyleWidget.DEFAULT_VIEW(createDefaultViewInput({includeToolbar: true, hasMatches: true}), {},
                                                target);
      assert.isTrue(target.classList.contains('styles-sidebar-computed-style-widget'));
      assert.isNotNull(target.querySelector('devtools-toolbar'));
      assert.isNull(target.querySelector('.gray-info-message'));
    });

    it('hides toolbar and shows no-matches message when hasMatches is false', () => {
      const target = document.createElement('div');
      renderElementIntoDOM(target);
      Elements.ComputedStyleWidget.DEFAULT_VIEW(createDefaultViewInput({includeToolbar: false, hasMatches: false}), {},
                                                target);
      assert.isNull(target.querySelector('devtools-toolbar'));
      assert.isNotNull(target.querySelector('.gray-info-message'));
    });

    it('forwards filter change events from the toolbar input', () => {
      const target = document.createElement('div');
      renderElementIntoDOM(target);
      const onFilterChanged = sinon.spy();
      Elements.ComputedStyleWidget.DEFAULT_VIEW(createDefaultViewInput({onFilterChanged}), {}, target);

      const toolbarInput = target.querySelector('devtools-toolbar-input')!;
      toolbarInput.dispatchEvent(new CustomEvent('change', {detail: 'color'}));
      sinon.assert.calledOnceWithExactly(onFilterChanged, 'color');
    });

    it('forwards regex toggle events from the toolbar input', () => {
      const target = document.createElement('div');
      renderElementIntoDOM(target);
      const onRegexToggled = sinon.spy();
      Elements.ComputedStyleWidget.DEFAULT_VIEW(createDefaultViewInput({onRegexToggled}), {}, target);

      const toolbarInput = target.querySelector('devtools-toolbar-input')!;
      toolbarInput.dispatchEvent(new CustomEvent('regextoggle', {detail: true}));
      sinon.assert.calledOnceWithExactly(onRegexToggled, true);
    });

    it('applies computed-narrow class when isNarrow is true', () => {
      const target = document.createElement('div');
      renderElementIntoDOM(target);
      Elements.ComputedStyleWidget.DEFAULT_VIEW(createDefaultViewInput({isNarrow: true}), {}, target);

      const treeOutline = target.querySelector('devtools-tree-outline')!;
      assert.isTrue(treeOutline.classList.contains('computed-narrow'));
    });

    it('populates expandGroupLists callback on ViewOutput', async () => {
      const target = document.createElement('div');
      renderElementIntoDOM(target);
      const output: Elements.ComputedStyleWidget.ViewOutput = {};
      Elements.ComputedStyleWidget.DEFAULT_VIEW(createDefaultViewInput(), output, target);

      const treeOutline = target.querySelector('devtools-tree-outline')!;
      assert.isFunction(output.expandGroupLists);
      const expandSpy = sinon.spy(treeOutline, 'expandRecursively');
      await output.expandGroupLists?.();
      sinon.assert.calledOnceWithExactly(expandSpy, 0);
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

      const treeOutline = computedStyleWidget.contentElement.querySelector('devtools-tree-outline') as
          TreeOutline.TreeOutline.TreeOutline<unknown>;
      await treeOutline.expandRecursively(2);

      const traceElement = await waitForTraceElement(treeOutline);
      await UI.Widget.Widget.allUpdatesComplete;
      assert.strictEqual(traceElement?.innerText, 'red');
    });

    it('renders trace element with correct selector for declarations coming from animations', async () => {
      computedStyleWidget =
          createComputedStyleWidgetForTest(SDK.CSSStyleDeclaration.Type.Animation, '--animation-name');

      computedStyleWidget.requestUpdate();
      await computedStyleWidget.updateComplete;

      const treeOutline = computedStyleWidget.contentElement.querySelector('devtools-tree-outline') as
          TreeOutline.TreeOutline.TreeOutline<unknown>;
      await treeOutline.expandRecursively(2);

      const traceElement = await waitForTraceElement(treeOutline);
      const traceSelector = traceElement.shadowRoot?.querySelector('.trace-selector');
      assert.strictEqual(traceSelector?.textContent, '--animation-name animation');
    });

    it('renders trace element with correct selector for declarations coming from WAAPI animations', async () => {
      computedStyleWidget = createComputedStyleWidgetForTest(SDK.CSSStyleDeclaration.Type.Animation);

      computedStyleWidget.requestUpdate();
      await computedStyleWidget.updateComplete;

      const treeOutline = computedStyleWidget.contentElement.querySelector('devtools-tree-outline') as
          TreeOutline.TreeOutline.TreeOutline<unknown>;
      await treeOutline.expandRecursively(2);

      const traceElement = await waitForTraceElement(treeOutline);
      const traceSelector = traceElement.shadowRoot?.querySelector('.trace-selector');
      assert.strictEqual(traceSelector?.textContent, 'animation style');
    });

    it('renders trace element with correct selector for declarations transitions', async () => {
      computedStyleWidget = createComputedStyleWidgetForTest(SDK.CSSStyleDeclaration.Type.Transition);

      computedStyleWidget.requestUpdate();
      await computedStyleWidget.updateComplete;

      const treeOutline = computedStyleWidget.contentElement.querySelector('devtools-tree-outline') as
          TreeOutline.TreeOutline.TreeOutline<unknown>;
      await treeOutline.expandRecursively(2);

      const traceElement = await waitForTraceElement(treeOutline);
      const traceSelector = traceElement.shadowRoot?.querySelector('.trace-selector');
      assert.strictEqual(traceSelector?.textContent, 'transitions style');
    });

    it('renders trace element with correct selector for declarations coming from CSS rules', async () => {
      computedStyleWidget = createComputedStyleWidgetForTest(
          SDK.CSSStyleDeclaration.Type.Regular, undefined,
          SDK.CSSRule.CSSStyleRule.createDummyRule({} as SDK.CSSModel.CSSModel, '.container'));

      computedStyleWidget.requestUpdate();
      await computedStyleWidget.updateComplete;

      const treeOutline = computedStyleWidget.contentElement.querySelector('devtools-tree-outline') as
          TreeOutline.TreeOutline.TreeOutline<unknown>;
      await treeOutline.expandRecursively(5);

      const traceElement = await waitForTraceElement(treeOutline);
      const traceSelector = traceElement.shadowRoot?.querySelector('.trace-selector');
      assert.strictEqual(traceSelector?.textContent, '.container');
    });

    it('renders trace element with correct selector for declarations coming from inline styles', async () => {
      computedStyleWidget = createComputedStyleWidgetForTest(SDK.CSSStyleDeclaration.Type.Inline);

      computedStyleWidget.requestUpdate();
      await computedStyleWidget.updateComplete;

      const treeOutline = computedStyleWidget.contentElement.querySelector('devtools-tree-outline') as
          TreeOutline.TreeOutline.TreeOutline<unknown>;
      await treeOutline.expandRecursively(5);

      const traceElement = await waitForTraceElement(treeOutline);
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

    it('turns the regex toggle off when a plain-text filter is assigned', async () => {
      // This is the path 'View computed value' takes: it applies a regex filter and then
      // assigns a plain string to filterText, which switches filtering back to plain text.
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

      computedStyleWidget.filterText = 'display';
      await computedStyleWidget.updateComplete;
      await UI.Widget.Widget.allUpdatesComplete;

      assert.isFalse(computedStyleWidget.filterIsRegex);
      assert.isFalse(regexButtonOf(computedStyleWidget).toggled);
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
      const treeOutline = computedStyleWidget.contentElement.querySelector('devtools-tree-outline') as
          TreeOutline.TreeOutline.TreeOutline<unknown>;
      assert.lengthOf(treeOutline.data.tree, 0);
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
      const matchedPropertyNames = await getDisplayedProperties(computedStyleWidget);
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

      const propertyNames = await getDisplayedProperties(view.input.treeData);
      assert.deepEqual(propertyNames, ['order', 'order', 'order']);

      const propertyNodeIds: string[] = [];
      for (const category of view.input.treeData.tree) {
        const children = await category.children?.() ?? [];
        for (const child of children) {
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
      assert.deepEqual(await getDisplayedProperties(view.input.treeData), ['order']);

      Common.Settings.Settings.instance().createSetting('group-computed-styles', false).set(true);
      await computedStyleWidget.updateComplete;

      assert.deepEqual(await getDisplayedProperties(view.input.treeData), ['order', 'order', 'order']);
    });
  });

  describe('narrow view', () => {
    it('applies the computed-narrow class when width is less than 260px by default', async () => {
      const properties = new Map([
        ['display', 'block'],
      ]);
      computedStyleWidget = createWidgetWithMultipleProperties(properties);
      await computedStyleWidget.updateComplete;
      const treeOutline = computedStyleWidget.contentElement.querySelector('devtools-tree-outline');
      assert.exists(treeOutline);

      // Set width to 200px
      sinon.stub(computedStyleWidget.contentElement, 'offsetWidth').get(() => 200);
      computedStyleWidget.onResize();
      await computedStyleWidget.updateComplete;
      assert.isTrue(treeOutline.classList.contains('computed-narrow'));

      // Set width to 300px
      sinon.stub(computedStyleWidget.contentElement, 'offsetWidth').get(() => 300);
      computedStyleWidget.onResize();
      await computedStyleWidget.updateComplete;
      assert.isFalse(treeOutline.classList.contains('computed-narrow'));
    });

    it('does not apply the computed-narrow class when enableNarrowViewResizing is false', async () => {
      const properties = new Map([
        ['display', 'block'],
      ]);
      computedStyleWidget = createWidgetWithMultipleProperties(properties);
      computedStyleWidget.enableNarrowViewResizing = false;
      await computedStyleWidget.updateComplete;
      const treeOutline = computedStyleWidget.contentElement.querySelector('devtools-tree-outline');
      assert.exists(treeOutline);

      // Set width to 200px
      sinon.stub(computedStyleWidget.contentElement, 'offsetWidth').get(() => 200);
      computedStyleWidget.onResize();
      await computedStyleWidget.updateComplete;
      assert.isFalse(treeOutline.classList.contains('computed-narrow'));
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

    const treeOutline = computedStyleWidget.contentElement.querySelector('devtools-tree-outline');
    assert.exists(treeOutline);
    const treeItems = treeOutline.shadowRoot?.querySelectorAll('li[role="treeitem"]');
    assert.isNotEmpty(treeItems);
    const focusableItem = treeOutline.shadowRoot?.querySelector('li[role="treeitem"][tabindex="0"]');
    assert.isOk(focusableItem);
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
      const renderedLink = traceElement.querySelector<HTMLElement>('[slot="trace-link"] .devtools-link');
      assert.exists(renderedLink, 'Expected linkified rule origin element in trace-link slot');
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
  });
});

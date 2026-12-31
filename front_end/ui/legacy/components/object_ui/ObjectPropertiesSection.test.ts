// Copyright 2022 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../../../core/common/common.js';
import * as Host from '../../../../core/host/host.js';
import * as SDK from '../../../../core/sdk/sdk.js';
import * as Protocol from '../../../../generated/protocol.js';
import {
  assertScreenshot,
  dispatchClickEvent,
  raf,
  renderElementIntoDOM,
  setColorScheme,
} from '../../../../testing/DOMHelpers.js';
import {createTarget} from '../../../../testing/EnvironmentHelpers.js';
import {expectCall} from '../../../../testing/ExpectStubCall.js';
import {setupGlobalTestUniverseHooks} from '../../../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../../../testing/LocaleHelpers.js';
import {MockCDPConnection} from '../../../../testing/MockCDPConnection.js';
import {setupRuntimeHooks} from '../../../../testing/RuntimeHelpers.js';
import {setupSettingsHooks} from '../../../../testing/SettingsHelpers.js';
import {html, render} from '../../../lit/lit.js';
import * as UI from '../../legacy.js';
import * as Components from '../utils/utils.js';

import * as ObjectUI from './object_ui.js';

function getRootTreeElement(section: ObjectUI.ObjectPropertiesSection.ObjectPropertiesSectionWidget):
    UI.TreeOutline.TreeElement {
  const tree = section.element.querySelector('devtools-tree') as UI.TreeOutline.TreeViewElement;
  assert.exists(tree);
  const outline = tree.getInternalTreeOutlineForTest();
  const child = outline.firstChild();
  assert.exists(child);
  return child;
}

/**
 * Dumps the text of a tree element and its descendants, one line per element,
 * indenting each nesting level by four spaces.
 */
function dumpTree(element: UI.TreeOutline.TreeElement, indent = ''): string[] {
  return [
    `${indent}${element.listItemElement.textContent}`,
    ...element.children().flatMap(child => dumpTree(child, `${indent}    `)),
  ];
}

export type MockPropertyValue = number|string|MockPropertyValue[]|RecursiveObjectDefinition;

export interface RecursiveObjectDefinition {
  [key: string]: MockPropertyValue;
}

/**
 * Creates a mocked `SDK.RemoteObject.RemoteObject` from a plain JavaScript object.
 * Deeply parses nested objects and automatically routes properties wrapped in `[[...]]`
 * to the object's `internalProperties`.
 *
 * Example Usage:
 * ```typescript
 * const target = createTarget(); // from EnvironmentHelpers
 * const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
 * const myRemoteObject = createDeepRemoteObjectMock(runtimeModel, {
 *   id: 123,
 *   name: 'Root Node',
 *   config: {
 *     status: 'active',
 *     count: 10
 *   },
 *   '[[PromiseState]]': 'fulfilled',
 *   '[[Target]]': {
 *     nodeName: 'DIV',
 *     '[[ConnectionId]]': 42
 *   }
 * });
 * ```
 */
export function createDeepRemoteObjectMock(
    runtimeModel: SDK.RuntimeModel.RuntimeModel,
    definition: MockPropertyValue,
    ): SDK.RemoteObject.RemoteObject {
  // Base Case: Primitives
  if (typeof definition === 'string' || typeof definition === 'number') {
    return runtimeModel.createRemoteObjectFromPrimitiveValue(definition);
  }

  // Recursive Case: Object or Array
  const isArray = Array.isArray(definition);
  const payload: Protocol.Runtime.RemoteObject = {
    type: Protocol.Runtime.RemoteObjectType.Object,
    // Add the array subtype if applicable
    subtype: isArray ? Protocol.Runtime.RemoteObjectSubtype.Array : undefined,
    // Assign a mock ID so the SDK treats it as a distinct object
    objectId: `mock-id-${Math.random()}` as Protocol.Runtime.RemoteObjectId,
  };

  const remoteObject = runtimeModel.createRemoteObject(payload);

  const properties: SDK.RemoteObject.RemoteObjectProperty[] = [];
  const internalProperties: SDK.RemoteObject.RemoteObjectProperty[] = [];

  for (const [key, value] of Object.entries(definition)) {
    const valueObject = createDeepRemoteObjectMock(runtimeModel, value);
    const property = new SDK.RemoteObject.RemoteObjectProperty(key, valueObject);

    // Automatically route to internalProperties if the key is formatted like [[Name]]
    if (key.startsWith('[[') && key.endsWith(']]')) {
      internalProperties.push(property);
    } else {
      properties.push(property);
    }
  }

  // Inject the 'length' property and arrayLength stub for arrays, matching V8 behavior
  if (isArray) {
    const lengthObject = runtimeModel.createRemoteObjectFromPrimitiveValue(definition.length);
    properties.push(new SDK.RemoteObject.RemoteObjectProperty('length', lengthObject));
    sinon.stub(remoteObject, 'arrayLength').returns(definition.length);

    if (definition.length > 100) {
      // Stub callFunctionJSON for array groups (see arrayRangeGroups in ObjectPropertiesSection.ts)
      const stub = sinon.stub(remoteObject, 'callFunctionJSON');
      stub.callsFake((fn, args) => {
        if (fn.name === 'packArrayRanges') {
          return Promise.resolve({ranges: [[0, definition.length - 1, definition.length]]});
        }
        return stub.wrappedMethod.call(remoteObject, fn, args);
      });
    }
  }

  sinon.stub(remoteObject, 'getAllProperties').resolves({properties, internalProperties});
  sinon.stub(remoteObject, 'getOwnProperties').resolves({properties, internalProperties});

  return remoteObject;
}

describe('ObjectPropertiesSection', () => {
  setupLocaleHooks();
  setupRuntimeHooks();
  const env = setupGlobalTestUniverseHooks();
  const expandedPropertyNames =
      async(value: unknown, options?: {sortPropertiesAlphabetically?: boolean}): Promise<string[]> => {
    const object = SDK.RemoteObject.RemoteObject.fromLocalObject(value);
    const tree = new ObjectUI.ObjectPropertiesSection.ObjectTree(object, {
      readOnly: true,
      propertiesMode: ObjectUI.ObjectPropertiesSection.ObjectPropertiesMode.OWN_AND_INTERNAL_AND_INHERITED,
    });
    if (options?.sortPropertiesAlphabetically !== undefined) {
      tree.sortPropertiesAlphabetically = options.sortPropertiesAlphabetically;
    }
    const children = await tree.populateChildrenIfNeeded();
    return (children.properties ?? []).map(p => p.name);
  };

  it('properties with null and undefined values are shown by default', async () => {
    const object = SDK.RemoteObject.RemoteObject.fromLocalObject({
      s: 'string',
      n: null,
      u: undefined,
    });
    const section = new ObjectUI.ObjectPropertiesSection.ObjectPropertiesSectionWidget();
    section.root = object;
    section.title = html`title`;
    assert.exists(section.objectTree);
    section.objectTree.expanded = true;
    renderElementIntoDOM(section);
    await UI.Widget.Widget.allUpdatesComplete;
    await raf();
    const rootElement = getRootTreeElement(section);

    assert.strictEqual(rootElement.childCount(), 3);
    const properties = rootElement.children();
    const n = properties.find(p => p.listItemElement.dataset.objectPropertyNameForTest === 'n');
    const s = properties.find(p => p.listItemElement.dataset.objectPropertyNameForTest === 's');
    const u = properties.find(p => p.listItemElement.dataset.objectPropertyNameForTest === 'u');

    assert.exists(n);
    assert.exists(s);
    assert.exists(u);
    assert.isFalse(n.hidden);
    assert.isFalse(s.hidden);
    assert.isFalse(u.hidden);
  });

  it('properties with null and undefined values are hidden when the setting is disabled', async () => {
    const object = SDK.RemoteObject.RemoteObject.fromLocalObject({
      s: 'string',
      n: null,
      u: undefined,
    });
    const section = new ObjectUI.ObjectPropertiesSection.ObjectPropertiesSectionWidget();
    section.root = object;
    section.title = html`title`;
    assert.exists(section.objectTree);
    section.objectTree.includeNullOrUndefinedValues = false;
    section.objectTree.expanded = true;
    renderElementIntoDOM(section);
    await UI.Widget.Widget.allUpdatesComplete;
    await raf();
    const rootElement = getRootTreeElement(section);

    const properties = rootElement.children();
    const n = properties.find(p => p.listItemElement.dataset.objectPropertyNameForTest === 'n');
    const s = properties.find(p => p.listItemElement.dataset.objectPropertyNameForTest === 's');
    const u = properties.find(p => p.listItemElement.dataset.objectPropertyNameForTest === 'u');

    assert.exists(n);
    assert.exists(s);
    assert.exists(u);
    assert.isTrue(n.hidden);
    assert.isFalse(s.hidden);
    assert.isTrue(u.hidden);
  });

  it('sorts expanded properties alphabetically by default', async () => {
    const propertyNames = await expandedPropertyNames({
      _a: 1,
      beta: 2,
      _z: 3,
      alpha: 4,
    },
                                                      {sortPropertiesAlphabetically: true});
    assert.deepEqual(propertyNames, ['alpha', 'beta', '_a', '_z']);
  });

  it('preserves insertion order when the setting is disabled', async () => {
    const propertyNames = await expandedPropertyNames({
      _a: 1,
      beta: 2,
      _z: 3,
      alpha: 4,
    },
                                                      {sortPropertiesAlphabetically: false});
    assert.deepEqual(propertyNames, ['_a', 'beta', '_z', 'alpha']);
  });

  it('compareProperties sorts enumerable properties before non-enumerable in alphabetical mode', () => {
    const properties = [
      new SDK.RemoteObject.RemoteObjectProperty('hiddenA', SDK.RemoteObject.RemoteObject.fromLocalObject(1), false,
                                                true, true),
      new SDK.RemoteObject.RemoteObjectProperty('visibleA', SDK.RemoteObject.RemoteObject.fromLocalObject(2), true,
                                                true, true),
      new SDK.RemoteObject.RemoteObjectProperty('hiddenB', SDK.RemoteObject.RemoteObject.fromLocalObject(3), false,
                                                true, true),
      new SDK.RemoteObject.RemoteObjectProperty('visibleB', SDK.RemoteObject.RemoteObject.fromLocalObject(4), true,
                                                true, true),
    ];

    properties.sort(ObjectUI.ObjectPropertiesSection.compareProperties);
    assert.deepEqual(properties.map(property => property.name), ['visibleA', 'visibleB', 'hiddenA', 'hiddenB']);
  });

  it('compareProperties preserves insertion order within enumerable buckets when alphabetical sorting is disabled',
     () => {
       const properties = [
         new SDK.RemoteObject.RemoteObjectProperty('hiddenB', SDK.RemoteObject.RemoteObject.fromLocalObject(1), false,
                                                   true, true),
         new SDK.RemoteObject.RemoteObjectProperty('visibleB', SDK.RemoteObject.RemoteObject.fromLocalObject(2), true,
                                                   true, true),
         new SDK.RemoteObject.RemoteObjectProperty('hiddenA', SDK.RemoteObject.RemoteObject.fromLocalObject(3), false,
                                                   true, true),
         new SDK.RemoteObject.RemoteObjectProperty('visibleA', SDK.RemoteObject.RemoteObject.fromLocalObject(4), true,
                                                   true, true),
       ];

       properties.sort((a, b) => ObjectUI.ObjectPropertiesSection.compareProperties(a, b, false));
       assert.deepEqual(properties.map(property => property.name), ['visibleB', 'visibleA', 'hiddenB', 'hiddenA']);
     });

  it('shows sorting and "Show all" toggles in context menu', async () => {
    const object = SDK.RemoteObject.RemoteObject.fromLocalObject({});
    const section = new ObjectUI.ObjectPropertiesSection.ObjectPropertiesSectionWidget();
    section.root = object;
    section.title = html`title`;
    renderElementIntoDOM(section);
    await UI.Widget.Widget.allUpdatesComplete;
    const tree = section.element.querySelector('devtools-tree') as UI.TreeOutline.TreeViewElement;
    assert.exists(tree);
    const rootElement = tree.shadowRoot?.querySelector('.object-properties-section-root-element') ??
        section.element.querySelector('.object-properties-section-root-element');
    assert.exists(rootElement);
    const event = new MouseEvent('contextmenu');

    sinon.stub(UI.ContextMenu.ContextMenu.prototype, 'show').resolves();
    const appendCheckboxItemSpy = sinon.spy(UI.ContextMenu.Section.prototype, 'appendCheckboxItem');

    rootElement.dispatchEvent(event);

    sinon.assert.called(appendCheckboxItemSpy);
    const sortPropertiesItem = appendCheckboxItemSpy.args.find(args => args[0] === 'Sort properties alphabetically');
    assert.exists(sortPropertiesItem);
    assert.exists(section.objectTree);
    assert.strictEqual(sortPropertiesItem[2]?.checked, section.objectTree.sortPropertiesAlphabetically);

    const showAllItem = appendCheckboxItemSpy.args.find(args => args[0] === 'Show all');
    assert.exists(showAllItem);
    assert.isTrue(showAllItem[2]?.checked);
  });

  describe('getMemoryIcon', () => {
    it('returns a memory icon for inspectable object types', () => {
      const object = sinon.createStubInstance(SDK.RemoteObject.RemoteObject);
      object.isLinearMemoryInspectable.returns(true);

      const div = document.createElement('div');
      assert.isFalse(div.hasChildNodes());
      render(ObjectUI.ObjectPropertiesSection.getMemoryIcon(object), div);
      assert.isTrue(div.hasChildNodes());
      const icon = div.querySelector('devtools-icon');
      assert.isNotNull(icon);
    });

    it('returns nothing for non-inspectable object types', () => {
      const object = sinon.createStubInstance(SDK.RemoteObject.RemoteObject);
      object.isLinearMemoryInspectable.returns(false);

      const div = document.createElement('div');
      assert.isFalse(div.hasChildNodes());
      render(ObjectUI.ObjectPropertiesSection.getMemoryIcon(object), div);
      assert.strictEqual(div.childElementCount, 0);
    });

    it('triggers the correct revealer upon \'click\'', () => {
      const object = sinon.createStubInstance(SDK.RemoteObject.RemoteObject);
      object.isLinearMemoryInspectable.returns(true);
      const expression = 'foo';

      const div = document.createElement('div');
      render(ObjectUI.ObjectPropertiesSection.getMemoryIcon(object, expression), div);
      const icon = div.querySelector('devtools-icon');
      assert.exists(icon);
      const reveal = sinon.stub(Common.Revealer.RevealerRegistry.prototype, 'reveal');

      dispatchClickEvent(icon);

      sinon.assert.calledOnceWithMatch(reveal, sinon.match({object, expression}), false);
    });
  });

  describe('ArrayGrouping', () => {
    function createLocalArrayRemoteObject(array: unknown[]|Uint8Array): SDK.RemoteObject.RemoteObject {
      const remoteObject = SDK.RemoteObject.RemoteObject.fromLocalObject(array);
      sinon.stub(remoteObject, 'arrayLength').returns(array.length);
      const isTypedArray = ArrayBuffer.isView(array);
      if (isTypedArray) {
        sinon.stub(remoteObject, 'subtype').get(() => 'typedarray');
      } else {
        sinon.stub(remoteObject, 'subtype').get(() => 'array');
      }

      const originalGetOwnProperties = remoteObject.getOwnProperties;
      sinon.stub(remoteObject, 'getOwnProperties').callsFake(async (generatePreview, nonIndexedPropertiesOnly) => {
        let properties: SDK.RemoteObject.RemoteObjectProperty[] = [];

        if (isTypedArray && array.length > 1000) {
          // For large typed arrays, avoid Object.entries which is very slow.
        } else {
          const result = await originalGetOwnProperties.call(remoteObject, generatePreview, nonIndexedPropertiesOnly);
          properties = result.properties ? [...result.properties] : [];
        }

        if (!properties.some(p => p.name === 'length')) {
          const lengthObject = SDK.RemoteObject.RemoteObject.fromLocalObject(array.length);
          properties.push(new SDK.RemoteObject.RemoteObjectProperty('length', lengthObject, false, false, false));
        }
        return {properties, internalProperties: null};
      });
      return remoteObject;
    }

    it('formats sparse array', async () => {
      const array = [];
      for (let i = 0; i < 202; ++i) {
        array[i] = i;
      }
      array[300] = 300;
      const object = createLocalArrayRemoteObject(array);
      const section = new ObjectUI.ObjectPropertiesSection.ObjectPropertiesSectionWidget();
      section.root = object;
      section.title = html`title`;
      assert.exists(section.objectTree);
      section.objectTree.expanded = true;
      renderElementIntoDOM(section);
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();
      const rootElement = getRootTreeElement(section);

      const children = rootElement.children();
      const childTexts = children.map(c => c.listItemElement.textContent || '');

      assert.deepEqual(childTexts, [
        '[0 … 99]',
        '[100 … 199]',
        '[200 … 300]',
        'length: 301',
      ]);

      const group1 = children[0];
      group1.expand();
      await raf();
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();
      const group1Children = group1.children().map(c => c.listItemElement.textContent || '');
      assert.lengthOf(group1Children, 100);
      assert.strictEqual(group1Children[0], '0: 0');
      assert.strictEqual(group1Children[99], '99: 99');

      const group3 = children[2];
      group3.expand();
      await raf();
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();
      const group3Children = group3.children().map(c => c.listItemElement.textContent || '');
      assert.deepEqual(group3Children, [
        '200: 200',
        '201: 201',
        '300: 300',
      ]);
    });

    it('does not group arrays smaller than threshold', async () => {
      const array = [];
      for (let i = 0; i < 10; ++i) {
        array[i] = undefined;
      }
      const object = createLocalArrayRemoteObject(array);
      const section = new ObjectUI.ObjectPropertiesSection.ObjectPropertiesSectionWidget();
      section.root = object;
      section.title = html`title`;
      assert.exists(section.objectTree);
      section.objectTree.expanded = true;
      renderElementIntoDOM(section);
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();
      const rootElement = getRootTreeElement(section);

      const children = rootElement.children();
      const childTexts = children.map(c => c.listItemElement.textContent || '');

      assert.deepEqual(childTexts, [
        '0: undefined',
        '1: undefined',
        '2: undefined',
        '3: undefined',
        '4: undefined',
        '5: undefined',
        '6: undefined',
        '7: undefined',
        '8: undefined',
        '9: undefined',
        'length: 10',
      ]);
    });

    it('does not group sparse arrays if total element count is below threshold', async () => {
      const array = [];
      for (let i = 0; i < 10; ++i) {
        array[i] = i;
      }
      array[100] = 100;
      const object = createLocalArrayRemoteObject(array);
      const section = new ObjectUI.ObjectPropertiesSection.ObjectPropertiesSectionWidget();
      section.root = object;
      section.title = html`title`;
      assert.exists(section.objectTree);
      section.objectTree.expanded = true;
      renderElementIntoDOM(section);
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();
      const rootElement = getRootTreeElement(section);

      const children = rootElement.children();
      const childTexts = children.map(c => c.listItemElement.textContent || '');

      assert.deepEqual(childTexts, [
        '0: 0',
        '1: 1',
        '2: 2',
        '3: 3',
        '4: 4',
        '5: 5',
        '6: 6',
        '7: 7',
        '8: 8',
        '9: 9',
        '100: 100',
        'length: 101',
      ]);
    });

    it('formats large dense arrays with multi-level grouping', async () => {
      const array = [];
      for (let i = 0; i < 10005; ++i) {
        array[i] = i;
      }
      const object = createLocalArrayRemoteObject(array);
      const section = new ObjectUI.ObjectPropertiesSection.ObjectPropertiesSectionWidget();
      section.root = object;
      section.title = html`title`;
      assert.exists(section.objectTree);
      section.objectTree.expanded = true;
      renderElementIntoDOM(section);
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();
      const rootElement = getRootTreeElement(section);

      const children = rootElement.children();
      const childTexts = children.map(c => c.listItemElement.textContent || '');

      assert.deepEqual(childTexts, [
        '[0 … 9999]',
        '[10000 … 10004]',
        'length: 10005',
      ]);

      const group1 = children[0];
      group1.expand();
      await raf();
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();
      const group1Children = group1.children().map(c => c.listItemElement.textContent || '');
      assert.lengthOf(group1Children, 100);
      assert.strictEqual(group1Children[0], '[0 … 99]');
      assert.strictEqual(group1Children[99], '[9900 … 9999]');

      const group2 = children[1];
      group2.expand();
      await raf();
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();
      const group2Children = group2.children().map(c => c.listItemElement.textContent || '');
      assert.deepEqual(group2Children, [
        '10000: 10000',
        '10001: 10001',
        '10002: 10002',
        '10003: 10003',
        '10004: 10004',
      ]);
    });

    it('formats arrays with non-index properties', async () => {
      const array = [];
      for (let i = 0; i < 10; ++i) {
        array[i] = i;
      }
      array[123] = 123;
      const arrayObj = array as unknown as Record<string, unknown>;
      arrayObj['-123'] = -123;
      arrayObj['3.14'] = 3.14;
      arrayObj['4294967295'] = 4294967295;
      arrayObj['4294967296'] = 4294967296;
      arrayObj['Infinity'] = Infinity;
      arrayObj['-Infinity'] = -Infinity;
      arrayObj['NaN'] = NaN;

      const object = createLocalArrayRemoteObject(array);
      const section = new ObjectUI.ObjectPropertiesSection.ObjectPropertiesSectionWidget();
      section.root = object;
      section.title = html`title`;
      assert.exists(section.objectTree);
      section.objectTree.expanded = true;
      renderElementIntoDOM(section);
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();
      const rootElement = getRootTreeElement(section);

      const children = rootElement.children();
      const childTexts = children.map(c => c.listItemElement.textContent || '');

      assert.include(childTexts, '0: 0');
      assert.include(childTexts, '9: 9');
      assert.include(childTexts, '123: 123');
      assert.include(childTexts, '-123: -123');
      assert.include(childTexts, '3.14: 3.14');
      assert.include(childTexts, '4294967295: 4294967295');
      assert.include(childTexts, '4294967296: 4294967296');
      assert.include(childTexts, 'Infinity: Infinity');
      assert.include(childTexts, '-Infinity: -Infinity');
      assert.include(childTexts, 'NaN: NaN');
      assert.include(childTexts, 'length: 124');
    });

    it('formats very large sparse arrays', async () => {
      const array: unknown[] = [];
      const arrayObj = array as unknown as Record<string, unknown>;
      array[4294967294] = 4294967294;
      for (let i = 176; i >= 0; i -= 2) {
        array[i] = i;
      }
      for (let i = 2, n = 33; n--; i *= 2) {
        if (i <= 4294967294) {
          array[i] = i;
        } else {
          arrayObj[String(i)] = i;
        }
      }
      for (let i = 1; i <= 177; i += 2) {
        array[i] = i;
      }

      const object = createLocalArrayRemoteObject(array);
      const section = new ObjectUI.ObjectPropertiesSection.ObjectPropertiesSectionWidget();
      section.root = object;
      section.title = html`title`;
      assert.exists(section.objectTree);
      section.objectTree.expanded = true;
      renderElementIntoDOM(section);
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();
      const rootElement = getRootTreeElement(section);

      const children = rootElement.children();
      const childTexts = children.map(c => c.listItemElement.textContent || '');

      assert.deepEqual(childTexts, [
        '[0 … 99]',
        '[100 … 536870912]',
        '[1073741824 … 4294967294]',
        '4294967296: 4294967296',
        '8589934592: 8589934592',
        'length: 4294967295',
      ]);
    });

    it('formats large typed arrays with consecutive range grouping', async () => {
      const array = new Uint8Array(1005003);
      const object = createLocalArrayRemoteObject(array);
      const section = new ObjectUI.ObjectPropertiesSection.ObjectPropertiesSectionWidget();
      section.root = object;
      section.title = html`title`;
      assert.exists(section.objectTree);
      section.objectTree.expanded = true;
      renderElementIntoDOM(section);
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();
      const rootElement = getRootTreeElement(section);

      const children = rootElement.children();
      const childTexts = children.map(c => c.listItemElement.textContent || '');

      assert.deepEqual(childTexts, [
        '[0 … 999999]',
        '[1000000 … 1005002]',
        'length: 1005003',
      ]);
    });

    it('expands and collapses when the underlying node is expanded and collapsed', async () => {
      const array = [];
      for (let i = 0; i < 202; ++i) {
        array[i] = i;
      }
      array[300] = 300;
      const object = createLocalArrayRemoteObject(array);
      const objectTree = new ObjectUI.ObjectPropertiesSection.ObjectTree(object, {
        readOnly: false,
        propertiesMode: ObjectUI.ObjectPropertiesSection.ObjectPropertiesMode.OWN_AND_INTERNAL_AND_INHERITED,
      });

      const rootChildren = await objectTree.populateChildrenIfNeeded();
      objectTree.expanded = true;
      const node = rootChildren.arrayRanges?.[0];
      assert.exists(node);

      const container = document.createElement('div');
      ObjectUI.ObjectPropertiesSection.OBJECT_PROPERTIES_SECTION_DEFAULT_VIEW({
        objectTree,
        skipProto: false,
        showOverflow: false,
        onRootItemContextMenu: () => {},
        onExpand: () => {},
      },
                                                                              undefined, container);
      renderElementIntoDOM(container);
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();

      const tree = container.querySelector<UI.TreeOutline.TreeViewElement>('devtools-tree');
      assert.exists(tree);
      assert.exists(tree.shadowRoot);
      const groupElement =
          Array.from(tree.shadowRoot.querySelectorAll('li')).find(el => el.textContent?.includes('[0 … 99]'));
      assert.exists(groupElement);

      node.expanded = true;
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();
      assert.isTrue(groupElement.classList.contains('expanded'));

      node.expanded = false;
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();
      assert.isFalse(groupElement.classList.contains('expanded'));
    });
  });

  it('works with local remote objects', async () => {
    const array = [];
    for (let i = 1000; i < 1256; ++i) {
      array.push(i);
    }
    const object = SDK.RemoteObject.RemoteObject.fromLocalObject({a: 'b', c: array});
    const section = new ObjectUI.ObjectPropertiesSection.ObjectPropertiesSectionWidget();
    section.root = object;
    const titleSpan = document.createElement('span');
    titleSpan.textContent = 'local object';
    section.title = titleSpan;
    renderElementIntoDOM(section);
    assert.exists(section.objectTree);
    section.objectTree.expanded = true;
    await UI.Widget.Widget.allUpdatesComplete;

    const rootElement = getRootTreeElement(section);
    const arrayElement = rootElement.childAt(1);
    assert.exists(arrayElement);
    arrayElement.expand();
    await UI.Widget.Widget.allUpdatesComplete;

    assert.deepEqual(dumpTree(rootElement), [
      'local object',
      '    a: "b"',
      '    c: [1000, 1001, 1002, 1003, 1004, 1005, 1006, 1007, 1008, 1009, 1010, 1011, 1012, 1013, 1014, 1015, 1016,…]',
      '        [0 … 99]',
      '        [100 … 199]',
      '        [200 … 255]',
    ]);
  });

  it('populates the context menu with a copy option for LocalJSONObjects', async () => {
    const objectTree =
        new ObjectUI.ObjectPropertiesSection.ObjectTree(SDK.RemoteObject.RemoteObject.fromLocalObject({foo: 'bar'}), {
          readOnly: false,
          propertiesMode: ObjectUI.ObjectPropertiesSection.ObjectPropertiesMode.OWN_AND_INTERNAL_AND_INHERITED,
        });
    await objectTree.populateChildrenIfNeeded();
    objectTree.expanded = true;

    const container = document.createElement('div');
    ObjectUI.ObjectPropertiesSection.OBJECT_PROPERTIES_SECTION_DEFAULT_VIEW({
      objectTree,
      skipProto: false,
      showOverflow: false,
      onRootItemContextMenu: () => {},
      onExpand: () => {},
    },
                                                                            undefined, container);
    renderElementIntoDOM(container);
    await UI.Widget.Widget.allUpdatesComplete;
    await raf();

    const tree = container.querySelector('devtools-tree') as UI.TreeOutline.TreeViewElement;
    assert.exists(tree);
    const fooElement = tree.shadowRoot?.querySelector('[data-object-property-name-for-test="foo"]');
    assert.exists(fooElement);

    sinon.stub(UI.ContextMenu.ContextMenu.prototype, 'show').resolves();
    const appendItemSpy = sinon.spy(UI.ContextMenu.Section.prototype, 'appendItem');

    fooElement.dispatchEvent(new MouseEvent('contextmenu'));

    const copyValueCall = appendItemSpy.args.find(args => args[0] === 'Copy value');
    assert.exists(copyValueCall);

    const copyText = sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'copyText');
    copyValueCall[1]();
    sinon.assert.calledWith(copyText, 'bar');
  });

  it('expands and collapses when the underlying node is expanded and collapsed', async () => {
    const objectTree = new ObjectUI.ObjectPropertiesSection.ObjectTree(
        SDK.RemoteObject.RemoteObject.fromLocalObject({nested: {foo: 'bar'}}), {
          readOnly: false,
          propertiesMode: ObjectUI.ObjectPropertiesSection.ObjectPropertiesMode.OWN_AND_INTERNAL_AND_INHERITED,
        });
    const children = await objectTree.populateChildrenIfNeeded();
    objectTree.expanded = true;
    const nestedNode = children.properties?.[0];
    assert.exists(nestedNode);

    const container = document.createElement('div');
    ObjectUI.ObjectPropertiesSection.OBJECT_PROPERTIES_SECTION_DEFAULT_VIEW({
      objectTree,
      skipProto: false,
      showOverflow: false,
      onRootItemContextMenu: () => {},
      onExpand: () => {},
    },
                                                                            undefined, container);
    renderElementIntoDOM(container);
    await UI.Widget.Widget.allUpdatesComplete;
    await raf();

    const tree = container.querySelector('devtools-tree') as UI.TreeOutline.TreeViewElement;
    assert.exists(tree);
    const nestedElement = tree.shadowRoot?.querySelector('[data-object-property-name-for-test="nested"]');
    assert.exists(nestedElement);

    nestedNode.expanded = true;
    await UI.Widget.Widget.allUpdatesComplete;
    await raf();
    assert.isTrue(nestedElement.classList.contains('expanded'));

    nestedNode.expanded = false;
    await UI.Widget.Widget.allUpdatesComplete;
    await raf();
    assert.isFalse(nestedElement.classList.contains('expanded'));
  });

  it('omits [[Prototype]] at the root level but keeps it at nested levels when skipProto is true', async () => {
    const target = createTarget();
    const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
    assert.exists(runtimeModel);
    const object = createDeepRemoteObjectMock(runtimeModel, {
      nested: {
        bar: 1,
        '[[Prototype]]': {nestedProto: 2},
      },
      '[[Prototype]]': {rootProto: 3},
    });

    const section = new ObjectUI.ObjectPropertiesSection.ObjectPropertiesSectionWidget();
    section.root = object;
    section.title = html`Object`;
    section.skipProto = false;
    assert.exists(section.objectTree);
    section.objectTree.expanded = true;
    renderElementIntoDOM(section);
    await section.objectTree.expandRecursively(2);
    await UI.Widget.Widget.allUpdatesComplete;
    await raf();

    let rootElement = getRootTreeElement(section);
    assert.exists(
        rootElement.children().find(c => c.listItemElement.dataset.objectPropertyNameForTest === '[[Prototype]]'));
    let nestedElement =
        rootElement.children().find(c => c.listItemElement.dataset.objectPropertyNameForTest === 'nested');
    assert.exists(nestedElement);
    assert.exists(
        nestedElement.children().find(c => c.listItemElement.dataset.objectPropertyNameForTest === '[[Prototype]]'));

    section.skipProto = true;
    await UI.Widget.Widget.allUpdatesComplete;
    await raf();

    rootElement = getRootTreeElement(section);
    assert.isUndefined(
        rootElement.children().find(c => c.listItemElement.dataset.objectPropertyNameForTest === '[[Prototype]]'));
    nestedElement = rootElement.children().find(c => c.listItemElement.dataset.objectPropertyNameForTest === 'nested');
    assert.exists(nestedElement);
    assert.exists(nestedElement.children().find(c => c.listItemElement.dataset.objectPropertyNameForTest === 'bar'));
    assert.exists(
        nestedElement.children().find(c => c.listItemElement.dataset.objectPropertyNameForTest === '[[Prototype]]'));
  });

  it('omits getter and setter accessor rows when skipGettersAndSetters is true', async () => {
    const object = SDK.RemoteObject.RemoteObject.fromLocalObject({});
    const getter = SDK.RemoteObject.RemoteObject.fromLocalObject(() => 1);
    const setter = SDK.RemoteObject.RemoteObject.fromLocalObject(() => {});
    const accessorProp = new SDK.RemoteObject.RemoteObjectProperty('foo', null, /* enumerable= */ true,
                                                                   /* writable= */ false, /* isOwn= */ true);
    accessorProp.getter = getter;
    accessorProp.setter = setter;
    sinon.stub(object, 'getOwnProperties').resolves({properties: [accessorProp], internalProperties: []});
    sinon.stub(object, 'getAllProperties').resolves({properties: [accessorProp], internalProperties: []});

    const objectTree = new ObjectUI.ObjectPropertiesSection.ObjectTree(object, {
      readOnly: true,
      propertiesMode: ObjectUI.ObjectPropertiesSection.ObjectPropertiesMode.OWN_AND_INTERNAL_AND_INHERITED,
    });
    objectTree.expanded = true;

    const treeWidget = new ObjectUI.ObjectPropertiesSection.ObjectTreeWidget();
    treeWidget.objectTree = objectTree;
    treeWidget.skipGettersAndSetters = false;
    renderElementIntoDOM(treeWidget);
    await UI.Widget.Widget.allUpdatesComplete;
    await raf();

    assert.exists(treeWidget.contentElement.querySelector('[data-object-property-name-for-test="foo"]'));
    assert.exists(treeWidget.contentElement.querySelector('[data-object-property-name-for-test="get foo"]'));
    assert.exists(treeWidget.contentElement.querySelector('[data-object-property-name-for-test="set foo"]'));

    treeWidget.skipGettersAndSetters = true;
    await UI.Widget.Widget.allUpdatesComplete;
    await raf();

    assert.exists(treeWidget.contentElement.querySelector('[data-object-property-name-for-test="foo"]'));
    assert.isNull(treeWidget.contentElement.querySelector('[data-object-property-name-for-test="get foo"]'));
    assert.isNull(treeWidget.contentElement.querySelector('[data-object-property-name-for-test="set foo"]'));
    treeWidget.detach();
  });

  it('removes root and child node listeners when ObjectTreeWidget is hidden or switched to another tree', async () => {
    const object = SDK.RemoteObject.RemoteObject.fromLocalObject({foo: 1});
    const objectTree = new ObjectUI.ObjectPropertiesSection.ObjectTree(object, {
      readOnly: true,
      propertiesMode: ObjectUI.ObjectPropertiesSection.ObjectPropertiesMode.OWN_AND_INTERNAL_AND_INHERITED,
    });
    objectTree.expanded = true;

    const treeWidget = new ObjectUI.ObjectPropertiesSection.ObjectTreeWidget();
    treeWidget.objectTree = objectTree;
    renderElementIntoDOM(treeWidget);
    await UI.Widget.Widget.allUpdatesComplete;
    await raf();

    const child = objectTree.children?.properties?.[0];
    assert.exists(child);
    const hasWidgetListener = (node: ObjectUI.ObjectPropertiesSection.ObjectTreeNodeBase): boolean =>
        Boolean(node.listeners?.get(ObjectUI.ObjectPropertiesSection.ObjectTreeNodeBase.Events.EXPANDED_CHANGED)) &&
        Array
            .from(node.listeners?.get(ObjectUI.ObjectPropertiesSection.ObjectTreeNodeBase.Events.EXPANDED_CHANGED) ??
                  [])
            .some(tuple => tuple.thisObject === treeWidget);

    assert.isTrue(hasWidgetListener(objectTree));
    assert.isTrue(hasWidgetListener(child));

    const secondObject = SDK.RemoteObject.RemoteObject.fromLocalObject({bar: 2});
    const secondObjectTree = new ObjectUI.ObjectPropertiesSection.ObjectTree(secondObject, {
      readOnly: true,
      propertiesMode: ObjectUI.ObjectPropertiesSection.ObjectPropertiesMode.OWN_AND_INTERNAL_AND_INHERITED,
    });
    secondObjectTree.expanded = true;
    treeWidget.objectTree = secondObjectTree;
    await UI.Widget.Widget.allUpdatesComplete;
    await raf();

    assert.isFalse(hasWidgetListener(objectTree));
    assert.isFalse(hasWidgetListener(child));

    const secondChild = secondObjectTree.children?.properties?.[0];
    assert.exists(secondChild);
    assert.isTrue(hasWidgetListener(secondObjectTree));
    assert.isTrue(hasWidgetListener(secondChild));

    treeWidget.setHideOnDetach();
    treeWidget.detach();

    assert.isFalse(hasWidgetListener(secondObjectTree));
    assert.isFalse(hasWidgetListener(secondChild));
  });

  it('removes stale child node listeners when children are re-populated', async () => {
    const object = SDK.RemoteObject.RemoteObject.fromLocalObject({b: 1, a: 2});
    const objectTree = new ObjectUI.ObjectPropertiesSection.ObjectTree(object, {
      readOnly: true,
      propertiesMode: ObjectUI.ObjectPropertiesSection.ObjectPropertiesMode.OWN_AND_INTERNAL_AND_INHERITED,
    });
    objectTree.expanded = true;

    const treeWidget = new ObjectUI.ObjectPropertiesSection.ObjectTreeWidget();
    treeWidget.objectTree = objectTree;
    renderElementIntoDOM(treeWidget);
    await UI.Widget.Widget.allUpdatesComplete;
    await raf();

    const firstChild = objectTree.children?.properties?.[0];
    assert.exists(firstChild);
    const hasWidgetListener = (node: ObjectUI.ObjectPropertiesSection.ObjectTreeNodeBase): boolean =>
        Boolean(node.listeners?.get(ObjectUI.ObjectPropertiesSection.ObjectTreeNodeBase.Events.EXPANDED_CHANGED)) &&
        Array
            .from(node.listeners?.get(ObjectUI.ObjectPropertiesSection.ObjectTreeNodeBase.Events.EXPANDED_CHANGED) ??
                  [])
            .some(tuple => tuple.thisObject === treeWidget);

    assert.isTrue(hasWidgetListener(firstChild));

    treeWidget.sortPropertiesAlphabetically(objectTree);
    await UI.Widget.Widget.allUpdatesComplete;
    await raf();

    const replacementChild = objectTree.children?.properties?.[0];
    assert.exists(replacementChild);
    assert.notStrictEqual(replacementChild, firstChild);
    assert.isTrue(hasWidgetListener(replacementChild));
    assert.isFalse(hasWidgetListener(firstChild),
                   'Expected orphaned child node listeners to be removed when children are re-populated');

    treeWidget.detach();
  });

  it('does not edit readonly values', async () => {
    const property = new SDK.RemoteObject.RemoteObjectProperty(
        'name', SDK.RemoteObject.RemoteObject.fromLocalObject(42), true, true);
    const container = document.createElement('div');
    const startEditing = sinon.spy();
    const input: ObjectUI.ObjectPropertiesSection.ObjectPropertyViewInput = {
      editable: false,
      startEditing,
      invokeGetter: sinon.spy(),
      onAutoComplete: sinon.spy(),
      linkifier: undefined,
      completions: [],
      expanded: false,
      editing: false,
      editingEnded: sinon.spy(),
      editingCommitted: sinon.spy(),
      node: new ObjectUI.ObjectPropertiesSection.ObjectTreeNode(property, undefined, {
        readOnly: false,
        propertiesMode: ObjectUI.ObjectPropertiesSection.ObjectPropertiesMode.OWN_AND_INTERNAL_AND_INHERITED,
      }),
    };
    ObjectUI.ObjectPropertiesSection.OBJECT_PROPERTY_DEFAULT_VIEW(input, undefined, container);

    sinon.assert.notCalled(startEditing);
    const event = new MouseEvent('dblclick', {bubbles: true, cancelable: true});
    const valueElement = container.querySelector('.value');
    assert.exists(valueElement);
    valueElement.dispatchEvent(event);
    sinon.assert.notCalled(startEditing);
  });

  it('can edit values', async () => {
    const property = new SDK.RemoteObject.RemoteObjectProperty(
        'name', SDK.RemoteObject.RemoteObject.fromLocalObject(42), true, true);
    const container = document.createElement('div');
    const startEditing = sinon.spy();
    const input: ObjectUI.ObjectPropertiesSection.ObjectPropertyViewInput = {
      editable: true,
      startEditing,
      invokeGetter: sinon.spy(),
      onAutoComplete: sinon.spy(),
      linkifier: undefined,
      completions: [],
      expanded: false,
      editing: false,
      editingEnded: sinon.spy(),
      editingCommitted: sinon.spy(),
      node: new ObjectUI.ObjectPropertiesSection.ObjectTreeNode(property, undefined, {
        readOnly: false,
        propertiesMode: ObjectUI.ObjectPropertiesSection.ObjectPropertiesMode.OWN_AND_INTERNAL_AND_INHERITED,
      }),
    };
    ObjectUI.ObjectPropertiesSection.OBJECT_PROPERTY_DEFAULT_VIEW(input, undefined, container);

    sinon.assert.notCalled(startEditing);
    const event = new MouseEvent('dblclick', {bubbles: true, cancelable: true});
    const valueElement = container.querySelector('.value');
    assert.exists(valueElement);
    valueElement.dispatchEvent(event);
    sinon.assert.calledOnce(startEditing);

    const viewFunction =
        sinon.stub<[ObjectUI.ObjectPropertiesSection.ObjectPropertyViewInput, undefined, HTMLElement]>();
    const section = new ObjectUI.ObjectPropertiesSection.ObjectPropertyWidget(undefined, viewFunction);
    section.property = new ObjectUI.ObjectPropertiesSection.ObjectTreeNode(property, undefined, {
      readOnly: false,
      propertiesMode: ObjectUI.ObjectPropertiesSection.ObjectPropertiesMode.OWN_AND_INTERNAL_AND_INHERITED,
    });

    renderElementIntoDOM(section);
    const firstExpectedCall = expectCall(viewFunction);
    section.performUpdate();
    const [firstInput] = await firstExpectedCall;
    assert.isFalse(firstInput.editing);

    const secondExpectedCall = expectCall(viewFunction);
    firstInput.startEditing();
    const [secondInput] = await secondExpectedCall;
    assert.isTrue(secondInput.editing);
    section.detach();
  });

  it('uses unique datalist IDs per element only while editing', () => {
    const property1 = new SDK.RemoteObject.RemoteObjectProperty(
        'handler', SDK.RemoteObject.RemoteObject.fromLocalObject(() => {}), true, true);
    const property2 = new SDK.RemoteObject.RemoteObjectProperty(
        'handler', SDK.RemoteObject.RemoteObject.fromLocalObject(() => {}), true, true);
    const mode = ObjectUI.ObjectPropertiesSection.ObjectPropertiesMode.OWN_AND_INTERNAL_AND_INHERITED;
    const makeInput = (property: SDK.RemoteObject.RemoteObjectProperty, editing: boolean,
                       completions: string[]): ObjectUI.ObjectPropertiesSection.ObjectPropertyViewInput => ({
      editable: true,
      startEditing: sinon.spy(),
      invokeGetter: sinon.spy(),
      onAutoComplete: sinon.spy(),
      linkifier: undefined,
      completions,
      expanded: false,
      editing,
      editingEnded: sinon.spy(),
      editingCommitted: sinon.spy(),
      node: new ObjectUI.ObjectPropertiesSection.ObjectTreeNode(property, undefined, {
        readOnly: false,
        propertiesMode: mode,
      }),
    });

    const wrapper = document.createElement('div');
    const container1 = document.createElement('div');
    const container2 = document.createElement('div');
    wrapper.append(container1, container2);
    renderElementIntoDOM(wrapper);

    ObjectUI.ObjectPropertiesSection.OBJECT_PROPERTY_DEFAULT_VIEW(makeInput(property1, false, ['alpha', 'beta']),
                                                                  undefined, container1);
    ObjectUI.ObjectPropertiesSection.OBJECT_PROPERTY_DEFAULT_VIEW(makeInput(property2, false, ['gamma']), undefined,
                                                                  container2);

    assert.isNull(wrapper.querySelector('datalist'));
    const prompt1 = container1.querySelector('devtools-prompt');
    const prompt2 = container2.querySelector('devtools-prompt');
    assert.exists(prompt1);
    assert.exists(prompt2);
    assert.isNull(prompt1.getAttribute('completions'));
    assert.isNull(prompt2.getAttribute('completions'));

    ObjectUI.ObjectPropertiesSection.OBJECT_PROPERTY_DEFAULT_VIEW(makeInput(property1, true, ['alpha', 'beta']),
                                                                  undefined, container1);
    const datalist1 = container1.querySelector('datalist');
    assert.exists(datalist1);
    assert.match(datalist1.id, /^completions-\d+$/);
    assert.strictEqual(prompt1.getAttribute('completions'), datalist1.id);
    assert.deepEqual(Array.from(datalist1.querySelectorAll('option'), option => option.textContent), ['alpha', 'beta']);

    ObjectUI.ObjectPropertiesSection.OBJECT_PROPERTY_DEFAULT_VIEW(makeInput(property2, true, ['gamma']), undefined,
                                                                  container2);
    const datalist2 = container2.querySelector('datalist');
    assert.exists(datalist2);
    assert.match(datalist2.id, /^completions-\d+$/);
    assert.strictEqual(prompt2.getAttribute('completions'), datalist2.id);
    assert.deepEqual(Array.from(datalist2.querySelectorAll('option'), option => option.textContent), ['gamma']);
    assert.notStrictEqual(datalist1.id, datalist2.id);

    ObjectUI.ObjectPropertiesSection.OBJECT_PROPERTY_DEFAULT_VIEW(makeInput(property1, true, ['alpha']), undefined,
                                                                  container1);
    assert.strictEqual(container1.querySelector('datalist')?.id, datalist1.id);
    assert.deepEqual(Array.from(datalist1.querySelectorAll('option'), option => option.textContent), ['alpha']);

    ObjectUI.ObjectPropertiesSection.OBJECT_PROPERTY_DEFAULT_VIEW(makeInput(property1, false, []), undefined,
                                                                  container1);
    ObjectUI.ObjectPropertiesSection.OBJECT_PROPERTY_DEFAULT_VIEW(makeInput(property2, false, []), undefined,
                                                                  container2);
    assert.isNull(wrapper.querySelector('datalist'));
    assert.isNull(prompt1.getAttribute('completions'));
    assert.isNull(prompt2.getAttribute('completions'));
  });

  it('only listens to property node events while ObjectPropertyWidget is shown', () => {
    const property = new SDK.RemoteObject.RemoteObjectProperty(
        'name', SDK.RemoteObject.RemoteObject.fromLocalObject(42), true, true);
    const node = new ObjectUI.ObjectPropertiesSection.ObjectTreeNode(property, undefined, {
      readOnly: false,
      propertiesMode: ObjectUI.ObjectPropertiesSection.ObjectPropertiesMode.OWN_AND_INTERNAL_AND_INHERITED,
    });
    const section = new ObjectUI.ObjectPropertiesSection.ObjectPropertyWidget();
    section.property = node;
    assert.isFalse(node.hasEventListeners(ObjectUI.ObjectPropertiesSection.ObjectTreeNodeBase.Events.VALUE_CHANGED));

    renderElementIntoDOM(section);
    assert.isTrue(node.hasEventListeners(ObjectUI.ObjectPropertiesSection.ObjectTreeNodeBase.Events.VALUE_CHANGED));

    section.setHideOnDetach();
    section.detach();
    assert.isFalse(node.hasEventListeners(ObjectUI.ObjectPropertiesSection.ObjectTreeNodeBase.Events.VALUE_CHANGED));
  });

  function createAndRenderPropertyValue(value: SDK.RemoteObject.RemoteObject, wasThrown: boolean,
                                        showPreview: boolean): HTMLElement {
    const fragment = document.createDocumentFragment();
    render(ObjectUI.ObjectPropertiesSection.renderPropertyValue(value, wasThrown, showPreview), fragment);
    assert.exists(fragment.firstElementChild);
    return fragment.firstElementChild as HTMLElement;
  }

  it('shows expandable text contents for lengthy strings', async () => {
    const longString = `l${'o'.repeat(15000)}ng`;
    const value = createAndRenderPropertyValue(SDK.RemoteObject.RemoteObject.fromLocalObject(longString), false, true);

    renderElementIntoDOM(value, {includeCommonStyles: true});

    await assertScreenshot('object_ui/expandable_strings.png');

    const copyStub = sinon.stub(Host.InspectorFrontendHost.InspectorFrontendHostInstance, 'copyText');
    const copyButton = value.querySelector<HTMLButtonElement>('[data-text="Copy"]');
    assert.exists(copyButton);
    const expandButton = value.querySelector<HTMLButtonElement>('[data-text="Show more (15.0\xA0kB)"]');
    assert.exists(expandButton);

    sinon.assert.notCalled(copyStub);
    copyButton.click();
    sinon.assert.calledOnceWithExactly(copyStub, `"${longString}"`);

    assert.notStrictEqual(value.textContent, `"${longString}"`);
    expandButton.click();
    await assertScreenshot('object_ui/expanded_strings.png');
    assert.strictEqual(value.textContent, `"${longString}"`);
  });

  it('escapes bidi characters in string titles', async () => {
    const object = SDK.RemoteObject.RemoteObject.fromLocalObject({});
    const section = new ObjectUI.ObjectPropertiesSection.ObjectPropertiesSectionWidget();
    section.root = object;
    section.title = html`title_with_\\u202Ebidi`;
    renderElementIntoDOM(section);
    await UI.Widget.Widget.allUpdatesComplete;
    await raf();

    const tree = section.element.querySelector('devtools-tree') as UI.TreeOutline.TreeViewElement;
    assert.exists(tree);
    const rootItem = tree.shadowRoot?.querySelector('.object-properties-section-root-element') ??
        section.element.querySelector('.object-properties-section-root-element');
    assert.exists(rootItem);
    assert.strictEqual(rootItem.textContent?.trim(), 'title_with_\\u202Ebidi');
  });

  it('escapes bidi characters in standalone string values', () => {
    const object = SDK.RemoteObject.RemoteObject.fromLocalObject('\u202Ereversed_string');
    const value = createAndRenderPropertyValue(object, false, false);

    renderElementIntoDOM(value, {
      includeCommonStyles: true,
      extraStyles: [ObjectUI.ObjectPropertiesSection.objectValueStyles],
    });

    assert.strictEqual(value.textContent, '"\\u202Ereversed_string"');
  });

  it('escapes bidi characters in object descriptions when hasPreview is false', () => {
    const target = createTarget();
    const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel)!;
    const object = createDeepRemoteObjectMock(runtimeModel, {});
    sinon.stub(object, 'description').get(() => 'description_with_\u202Ebidi');
    // Ensure preview is undefined so hasPreview is false
    sinon.stub(object, 'preview').get(() => undefined);

    const value = createAndRenderPropertyValue(object, false, true);

    renderElementIntoDOM(value, {
      includeCommonStyles: true,
      extraStyles: [ObjectUI.ObjectPropertiesSection.objectValueStyles],
    });

    assert.strictEqual(value.textContent, 'description_with_\\u202Ebidi');
  });

  it('escapes bidi characters in DOM node previews', () => {
    const nodeTitle = 'div#\u202Ereversed_id.\u202Ereversed_class';
    const result = ObjectUI.RemoteObjectPreviewFormatter.renderNodeTitle(nodeTitle);
    assert.exists(result);

    const container = document.createElement('div');
    render(result, container);

    const tagSpan = container.querySelector('.webkit-html-tag-name');
    assert.exists(tagSpan);
    assert.strictEqual(tagSpan.textContent, 'div');

    const valueSpan = container.querySelector('.webkit-html-attribute-value');
    assert.exists(valueSpan);
    assert.strictEqual(valueSpan.textContent, '#\\u202Ereversed_id');

    const nameSpan = container.querySelector('.webkit-html-attribute-name');
    assert.exists(nameSpan);
    assert.strictEqual(nameSpan.textContent, '.\\u202Ereversed_class');
  });

  it('escapes bidi characters in OBJECT_PROPERTY_DEFAULT_VIEW for expanded values', () => {
    const target = createTarget();
    const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel)!;
    const propertyValue = createDeepRemoteObjectMock(runtimeModel, {});
    sinon.stub(propertyValue, 'hasChildren').get(() => true);
    sinon.stub(propertyValue, 'description').get(() => 'Object_with_\u202Ebidi');
    sinon.stub(propertyValue, 'type').get(() => 'object');
    sinon.stub(propertyValue, 'subtype').get(() => undefined);

    const property = new SDK.RemoteObject.RemoteObjectProperty('\u202Ereversed_name', propertyValue, true, true);
    const container = document.createElement('div');
    const input: ObjectUI.ObjectPropertiesSection.ObjectPropertyViewInput = {
      editable: false,
      startEditing: sinon.spy(),
      invokeGetter: sinon.spy(),
      onAutoComplete: sinon.spy(),
      linkifier: undefined,
      completions: [],
      expanded: true,
      editing: false,
      editingEnded: sinon.spy(),
      editingCommitted: sinon.spy(),
      node: new ObjectUI.ObjectPropertiesSection.ObjectTreeNode(property, undefined, {
        readOnly: false,
        propertiesMode: ObjectUI.ObjectPropertiesSection.ObjectPropertiesMode.OWN_AND_INTERNAL_AND_INHERITED,
      }),
    };
    ObjectUI.ObjectPropertiesSection.OBJECT_PROPERTY_DEFAULT_VIEW(input, undefined, container);

    const nameElement = container.querySelector('.name');
    assert.exists(nameElement);
    assert.strictEqual(nameElement.textContent, '\\u202Ereversed_name');

    const valueElement = container.querySelector('.value');
    assert.exists(valueElement);
    assert.strictEqual(valueElement.textContent, 'Object_with_\\u202Ebidi');
  });

  it('escapes bidi characters in names created via renderPropertyName', () => {
    const name = '\u202Ereversed_name';
    const result = ObjectUI.ObjectPropertiesSection.renderPropertyName(name);
    const container = document.createElement('div');
    render(result, container);
    assert.strictEqual(container.textContent, '\\u202Ereversed_name');
  });

  it('escapes bidi characters in names with whitespace created via renderPropertyName', () => {
    const name = ' \u202Ereversed_name ';
    const result = ObjectUI.ObjectPropertiesSection.renderPropertyName(name);
    const container = document.createElement('div');
    render(result, container);
    assert.strictEqual(container.textContent, '" \\u202Ereversed_name "');
  });

  it('escapes bidi characters in private names created via renderPropertyName', () => {
    const name = '#\u202Ereversed_name';
    const result = ObjectUI.ObjectPropertiesSection.renderPropertyName(name, true);
    const container = document.createElement('div');
    render(result, container);
    assert.strictEqual(container.textContent, '#\\u202Ereversed_name');
  });

  it('escapes unpaired surrogates in object property names and values', () => {
    const target = createTarget();
    const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel)!;
    const object = createDeepRemoteObjectMock(runtimeModel, {});
    const brokenSurrogate = '  \uD835\uDC14\uD835\uDC0D\uD835\uDC08\uD835\uDC02\uD835\uDC0E\uD835\uDC03\uD835';

    sinon.stub(object, 'preview').get(() => ({
                                        type: Protocol.Runtime.ObjectPreviewType.Object,
                                        overflow: false,
                                        properties: [
                                          {
                                            name: 'foo',
                                            type: Protocol.Runtime.PropertyPreviewType.String,
                                            value: brokenSurrogate,
                                          },
                                          {
                                            name: brokenSurrogate,
                                            type: Protocol.Runtime.PropertyPreviewType.String,
                                            value: 'foo',
                                          },
                                        ],
                                      }));

    const value = createAndRenderPropertyValue(object, false, true);

    renderElementIntoDOM(value, {
      includeCommonStyles: true,
      extraStyles: [ObjectUI.ObjectPropertiesSection.objectValueStyles],
    });

    const nameElements = value.querySelectorAll('.name');
    const valueElements = value.querySelectorAll('.object-value-string');

    assert.lengthOf(nameElements, 2);
    assert.lengthOf(valueElements, 2);

    assert.strictEqual(nameElements[0].textContent, 'foo');
    assert.strictEqual(valueElements[0].textContent,
                       '\'  \uD835\uDC14\uD835\uDC0D\uD835\uDC08\uD835\uDC02\uD835\uDC0E\uD835\uDC03\\uD835\'');

    assert.strictEqual(nameElements[1].textContent,
                       '"  \uD835\uDC14\uD835\uDC0D\uD835\uDC08\uD835\uDC02\uD835\uDC0E\uD835\uDC03\\uD835"');
    assert.strictEqual(valueElements[1].textContent, '\'foo\'');
  });

  describe('ES6 Map and Set iterators', () => {
    interface MockObjectProperties {
      own: Protocol.Runtime.PropertyDescriptor[];
      inheritedAccessors?: Protocol.Runtime.PropertyDescriptor[];
      internal?: Protocol.Runtime.InternalPropertyDescriptor[];
    }

    let propertyMap: Map<string, MockObjectProperties>;
    let runtimeModel: SDK.RuntimeModel.RuntimeModel;

    const ownProp = (name: string, value: Protocol.Runtime.RemoteObject,
                     enumerable = true): Protocol.Runtime.PropertyDescriptor => ({
      name,
      value,
      writable: enumerable,
      configurable: true,
      enumerable,
      isOwn: true,
    });
    const numRemote = (value: number): Protocol.Runtime.RemoteObject => ({
      type: Protocol.Runtime.RemoteObjectType.Number,
      value,
      description: String(value),
    });
    const boolRemote = (value: boolean): Protocol.Runtime.RemoteObject => ({
      type: Protocol.Runtime.RemoteObjectType.Boolean,
      value,
      description: String(value),
    });
    const strRemote = (value: string): Protocol.Runtime.RemoteObject => ({
      type: Protocol.Runtime.RemoteObjectType.String,
      value,
      description: value,
    });
    const fnRemote = (id: string, description: string): Protocol.Runtime.RemoteObject => ({
      type: Protocol.Runtime.RemoteObjectType.Function,
      className: 'Function',
      description,
      objectId: id as Protocol.Runtime.RemoteObjectId,
    });
    const numPreview = (value: string): Protocol.Runtime.ObjectPreview => ({
      type: Protocol.Runtime.ObjectPreviewType.Number,
      description: value,
      overflow: false,
      properties: [],
    });
    const objPreview: Protocol.Runtime.ObjectPreview = {
      type: Protocol.Runtime.ObjectPreviewType.Object,
      description: 'Object',
      overflow: false,
      properties: [],
    };

    const createFooObject = (id: string, fooValue: number): Protocol.Runtime.RemoteObject => {
      propertyMap.set(id, {
        own: [ownProp('foo', numRemote(fooValue))],
        internal: [{
          name: '[[Prototype]]',
          value: {
            type: Protocol.Runtime.RemoteObjectType.Object,
            className: 'Object',
            description: 'Object',
            objectId: 'empty-object-proto' as Protocol.Runtime.RemoteObjectId,
          },
        }],
      });
      return {
        type: Protocol.Runtime.RemoteObjectType.Object,
        className: 'Object',
        description: 'Object',
        objectId: id as Protocol.Runtime.RemoteObjectId,
        preview: {
          type: Protocol.Runtime.ObjectPreviewType.Object,
          description: 'Object',
          overflow: false,
          properties: [{
            name: 'foo',
            type: Protocol.Runtime.PropertyPreviewType.Number,
            value: String(fooValue),
          }],
        },
      };
    };

    const createEntryObject = (
                                  id: string,
                                  description: string,
                                  key: Protocol.Runtime.RemoteObject,
                                  value: Protocol.Runtime.RemoteObject,
                                  ): Protocol.Runtime.RemoteObject => {
      propertyMap.set(id, {
        own: [ownProp('key', key), ownProp('value', value)],
      });
      return {
        type: Protocol.Runtime.RemoteObjectType.Object,
        subtype: 'internal#entry' as Protocol.Runtime.RemoteObjectSubtype,
        description,
        objectId: id as Protocol.Runtime.RemoteObjectId,
        preview: {
          type: Protocol.Runtime.ObjectPreviewType.Object,
          subtype: 'internal#entry' as Protocol.Runtime.ObjectPreviewSubtype,
          description,
          overflow: false,
          properties: [],
        },
      };
    };

    const createIteratorObject = (options: {
                                   id: string,
                                   description: 'MapIterator'|'SetIterator',
                                   kind: 'keys'|'values'|'entries',
                                   index: number,
                                   protoId: 'map-iter-proto'|'set-iter-proto',
                                   previewEntries: Protocol.Runtime.EntryPreview[],
                                   entryDescriptors: Protocol.Runtime.PropertyDescriptor[],
                                 }): SDK.RemoteObject.RemoteObjectImpl => {
      const entriesId = `${options.id}-entries`;
      propertyMap.set(entriesId, {
        own: [
          ...options.entryDescriptors,
          ownProp('length', numRemote(options.entryDescriptors.length), false),
        ],
      });
      const iteratorPreview: Protocol.Runtime.ObjectPreview = {
        type: Protocol.Runtime.ObjectPreviewType.Object,
        subtype: Protocol.Runtime.ObjectPreviewSubtype.Iterator,
        description: options.description,
        overflow: false,
        properties: [],
        entries: options.previewEntries,
      };
      propertyMap.set(options.id, {
        own: [],
        // Iterator.prototype.constructor is an inherited side-effect-free builtin getter; V8 invokes it
        // during Runtime.getProperties({accessorPropertiesOnly: true}) and omits get/set when value is set.
        inheritedAccessors: [{
          name: 'constructor',
          value: fnRemote('fn-iterator', 'function Iterator() { [native code] }'),
          writable: false,
          configurable: true,
          enumerable: false,
          isOwn: false,
        }],
        internal: [
          {
            name: '[[Entries]]',
            value: {
              type: Protocol.Runtime.RemoteObjectType.Object,
              subtype: Protocol.Runtime.RemoteObjectSubtype.Array,
              className: 'Array',
              description: `Array(${options.entryDescriptors.length})`,
              objectId: entriesId as Protocol.Runtime.RemoteObjectId,
            },
          },
          {
            name: '[[Prototype]]',
            value: {
              type: Protocol.Runtime.RemoteObjectType.Object,
              className: 'Object',
              description: options.protoId === 'map-iter-proto' ? 'Map Iterator' : 'Set Iterator',
              objectId: options.protoId as Protocol.Runtime.RemoteObjectId,
            },
          },
          {name: '[[IteratorHasMore]]', value: boolRemote(true)},
          {name: '[[IteratorIndex]]', value: numRemote(options.index)},
          {name: '[[IteratorKind]]', value: strRemote(options.kind)},
        ],
      });
      return new SDK.RemoteObject.RemoteObjectImpl(
          runtimeModel,
          options.id as Protocol.Runtime.RemoteObjectId,
          'object',
          'iterator',
          undefined,
          undefined,
          options.description,
          iteratorPreview,
      );
    };

    const expandAndFlush = async(
        remoteObject: SDK.RemoteObject.RemoteObject,
        options: {expandEntriesChildren?: boolean} = {},
        ): Promise<ObjectUI.ObjectPropertiesSection.ObjectPropertiesSectionWidget> => {
      const section = new ObjectUI.ObjectPropertiesSection.ObjectPropertiesSectionWidget();
      section.root = remoteObject;
      section.title =
          html`<span>${ObjectUI.ObjectPropertiesSection.renderPropertyValue(remoteObject, false, true)}</span>`;
      assert.exists(section.objectTree);
      section.objectTree.expanded = true;
      renderElementIntoDOM(section);
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();

      if (options.expandEntriesChildren) {
        const internalProps = section.objectTree.children?.internalProperties;
        const entriesNode = internalProps?.find(p => p.name === '[[Entries]]');
        assert.exists(entriesNode);
        await entriesNode.expandRecursively(3);
        await UI.Widget.Widget.allUpdatesComplete;
        await raf();
      }
      return section;
    };

    beforeEach(() => {
      propertyMap = new Map();
      const connection = new MockCDPConnection();
      connection.setSuccessHandler('Runtime.getProperties', ({objectId, ownProperties, accessorPropertiesOnly}) => {
        const entry = propertyMap.get(objectId);
        if (accessorPropertiesOnly) {
          return {result: entry?.inheritedAccessors ?? []};
        }
        if (!ownProperties) {
          return {
            result: [...(entry?.inheritedAccessors ?? []), ...(entry?.own ?? [])],
            internalProperties: entry?.internal ?? [],
          };
        }
        return {
          result: entry?.own ?? [],
          internalProperties: entry?.internal ?? [],
        };
      });

      const target = env.universe.createTarget({connection});
      const model = target.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(model);
      runtimeModel = model;
    });

    it('auto-expands [[Entries]] without synthetic length on MapIterator', async () => {
      const objFoo1 = createFooObject('obj-foo-1', 1);
      const iteratorRemote = createIteratorObject({
        id: 'iter-map-keys',
        description: 'MapIterator',
        kind: 'keys',
        index: 0,
        protoId: 'map-iter-proto',
        previewEntries: [{value: numPreview('41')}, {value: objPreview}],
        entryDescriptors: [ownProp('0', numRemote(41)), ownProp('1', objFoo1)],
      });

      const section = await expandAndFlush(iteratorRemote);
      const entriesNode = section.objectTree?.children?.internalProperties?.find(p => p.name === '[[Entries]]');
      assert.exists(entriesNode);
      assert.isTrue(entriesNode.expanded);

      const treeLines = dumpTree(getRootTreeElement(section)).map(line => line.replace(/\xa0/g, ' '));
      assert.deepEqual(treeLines, [
        'MapIterator {41, {…}}',
        '    [[Entries]]',
        '        0: 41',
        '        1: {foo: 1}',
        '    constructor: ƒ Iterator()',
        '    [[Prototype]]: Map Iterator',
        '    [[IteratorHasMore]]: true',
        '    [[IteratorIndex]]: 0',
        '    [[IteratorKind]]: "keys"',
      ]);
    });

    it('expands internal#entry key and value children for MapIterator.entries()', async () => {
      const objFoo1 = createFooObject('obj-foo-1', 1);
      const objFoo2 = createFooObject('obj-foo-2', 2);
      const entryMapPrimitive = createEntryObject('entry-map-prim', '{41 => 42}', numRemote(41), numRemote(42));
      const entryMapObject = createEntryObject('entry-map-obj', '{Object => Object}', objFoo1, objFoo2);
      const iteratorRemote = createIteratorObject({
        id: 'iter-map-entries',
        description: 'MapIterator',
        kind: 'entries',
        index: 0,
        protoId: 'map-iter-proto',
        previewEntries: [
          {key: numPreview('41'), value: numPreview('42')},
          {key: objPreview, value: objPreview},
        ],
        entryDescriptors: [ownProp('0', entryMapPrimitive), ownProp('1', entryMapObject)],
      });

      const section = await expandAndFlush(iteratorRemote, {expandEntriesChildren: true});
      const treeLines = dumpTree(getRootTreeElement(section)).map(line => line.replace(/\xa0/g, ' '));
      assert.deepEqual(treeLines, [
        'MapIterator {41 => 42, {…} => {…}}',
        '    [[Entries]]',
        '        0: {41 => 42}',
        '            key: 41',
        '            value: 42',
        '        1: {Object => Object}',
        '            key: ',
        '                foo: 1',
        '                [[Prototype]]: Object',
        '            value: ',
        '                foo: 2',
        '                [[Prototype]]: Object',
        '    constructor: ƒ Iterator()',
        '    [[Prototype]]: Map Iterator',
        '    [[IteratorHasMore]]: true',
        '    [[IteratorIndex]]: 0',
        '    [[IteratorKind]]: "entries"',
      ]);
    });

    it('renders non-zero [[IteratorIndex]] and remaining entry for MapIterator', async () => {
      const objFoo2 = createFooObject('obj-foo-2', 2);
      const iteratorRemote = createIteratorObject({
        id: 'iter-map-next',
        description: 'MapIterator',
        kind: 'values',
        index: 1,
        protoId: 'map-iter-proto',
        previewEntries: [{value: objPreview}],
        entryDescriptors: [ownProp('0', objFoo2)],
      });

      const section = await expandAndFlush(iteratorRemote, {expandEntriesChildren: true});
      const treeLines = dumpTree(getRootTreeElement(section)).map(line => line.replace(/\xa0/g, ' '));
      assert.deepEqual(treeLines, [
        'MapIterator {{…}}',
        '    [[Entries]]',
        '        0: ',
        '            foo: 2',
        '            [[Prototype]]: Object',
        '    constructor: ƒ Iterator()',
        '    [[Prototype]]: Map Iterator',
        '    [[IteratorHasMore]]: true',
        '    [[IteratorIndex]]: 1',
        '    [[IteratorKind]]: "values"',
      ]);
    });

    it('expands SetIterator [[Entries]] with inherited constructor and internal properties', async () => {
      const objFoo1 = createFooObject('obj-foo-1', 1);
      const iteratorRemote = createIteratorObject({
        id: 'iter-set-values',
        description: 'SetIterator',
        kind: 'values',
        index: 0,
        protoId: 'set-iter-proto',
        previewEntries: [{value: numPreview('41')}, {value: objPreview}],
        entryDescriptors: [ownProp('0', numRemote(41)), ownProp('1', objFoo1)],
      });

      const section = await expandAndFlush(iteratorRemote, {expandEntriesChildren: true});
      const treeLines = dumpTree(getRootTreeElement(section)).map(line => line.replace(/\xa0/g, ' '));
      assert.deepEqual(treeLines, [
        'SetIterator {41, {…}}',
        '    [[Entries]]',
        '        0: 41',
        '        1: ',
        '            foo: 1',
        '            [[Prototype]]: Object',
        '    constructor: ƒ Iterator()',
        '    [[Prototype]]: Set Iterator',
        '    [[IteratorHasMore]]: true',
        '    [[IteratorIndex]]: 0',
        '    [[IteratorKind]]: "values"',
      ]);
    });

    it('renders an iterator element inside an expanded Array property tree', async () => {
      const iteratorPreview: Protocol.Runtime.ObjectPreview = {
        type: Protocol.Runtime.ObjectPreviewType.Object,
        subtype: Protocol.Runtime.ObjectPreviewSubtype.Iterator,
        description: 'MapIterator',
        overflow: false,
        properties: [],
        entries: [{value: numPreview('41')}, {value: objPreview}],
      };
      propertyMap.set('array-iter-map', {
        own: [
          ownProp('0', {
            type: Protocol.Runtime.RemoteObjectType.Object,
            subtype: Protocol.Runtime.RemoteObjectSubtype.Iterator,
            description: 'MapIterator',
            objectId: 'iter-map-keys' as Protocol.Runtime.RemoteObjectId,
            preview: iteratorPreview,
          }),
          ownProp('length', numRemote(1), false),
        ],
        internal: [{
          name: '[[Prototype]]',
          value: {
            type: Protocol.Runtime.RemoteObjectType.Object,
            subtype: Protocol.Runtime.RemoteObjectSubtype.Array,
            className: 'Array',
            description: 'Array(0)',
            objectId: 'array-proto' as Protocol.Runtime.RemoteObjectId,
          },
        }],
      });

      const arrayPreview: Protocol.Runtime.ObjectPreview = {
        type: Protocol.Runtime.ObjectPreviewType.Object,
        subtype: Protocol.Runtime.ObjectPreviewSubtype.Array,
        description: 'Array(1)',
        overflow: false,
        properties: [{
          name: '0',
          type: Protocol.Runtime.PropertyPreviewType.Object,
          subtype: Protocol.Runtime.PropertyPreviewSubtype.Iterator,
          value: 'MapIterator',
        }],
      };
      const arrayRemote = new SDK.RemoteObject.RemoteObjectImpl(
          runtimeModel,
          'array-iter-map' as Protocol.Runtime.RemoteObjectId,
          'object',
          'array',
          undefined,
          undefined,
          'Array(1)',
          arrayPreview,
      );

      const section = await expandAndFlush(arrayRemote);
      const treeLines = dumpTree(getRootTreeElement(section)).map(line => line.replace(/\xa0/g, ' '));
      assert.deepEqual(treeLines, [
        '[MapIterator]',
        '    0: MapIterator {41, {…}}',
        '    length: 1',
        '    [[Prototype]]: Array(0)',
      ]);
    });
  });
});

describe('ObjectTreeNode', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  it('prevents recursive expansion for [[Prototype]]', () => {
    const property = new SDK.RemoteObject.RemoteObjectProperty(
        '[[Prototype]]', SDK.RemoteObject.RemoteObject.fromLocalObject({}), true, true);
    const node = new ObjectUI.ObjectPropertiesSection.ObjectTreeNode(property, undefined, {
      readOnly: false,
      propertiesMode: ObjectUI.ObjectPropertiesSection.ObjectPropertiesMode.OWN_AND_INTERNAL_AND_INHERITED,
    });

    assert.isFalse(node.canExpandRecursively);
  });

  it('allows recursive expansion for regular properties', () => {
    const property =
        new SDK.RemoteObject.RemoteObjectProperty('foo', SDK.RemoteObject.RemoteObject.fromLocalObject({}), true, true);
    const node = new ObjectUI.ObjectPropertiesSection.ObjectTreeNode(property, undefined, {
      readOnly: false,
      propertiesMode: ObjectUI.ObjectPropertiesSection.ObjectPropertiesMode.OWN_AND_INTERNAL_AND_INHERITED,
    });

    assert.isTrue(node.canExpandRecursively);
  });

  it('only matches string and number property values, cutting off long strings to 50 chars', () => {
    const hugeString = 'findme' +
        'a'.repeat(10000) + 'findme_end';
    const stringProperty = new SDK.RemoteObject.RemoteObjectProperty(
        'str', SDK.RemoteObject.RemoteObject.fromLocalObject(hugeString), true, true);
    const stringNode = new ObjectUI.ObjectPropertiesSection.ObjectTreeNode(stringProperty, undefined, {
      readOnly: true,
      propertiesMode: ObjectUI.ObjectPropertiesSection.ObjectPropertiesMode.OWN_AND_INTERNAL_AND_INHERITED,
    });

    const startMatches = stringNode.match(/findme/);
    assert.lengthOf(startMatches, 1);
    assert.strictEqual(startMatches[0].range.offset, 1);

    const endMatches = stringNode.match(/findme_end/);
    assert.lengthOf(endMatches, 0);

    const funcProperty = new SDK.RemoteObject.RemoteObjectProperty(
        'fn', SDK.RemoteObject.RemoteObject.fromLocalObject(function myFunc() {}), true, true);
    const funcNode = new ObjectUI.ObjectPropertiesSection.ObjectTreeNode(funcProperty, undefined, {
      readOnly: true,
      propertiesMode: ObjectUI.ObjectPropertiesSection.ObjectPropertiesMode.OWN_AND_INTERNAL_AND_INHERITED,
    });
    assert.lengthOf(funcNode.match(/myFunc/), 0);
  });
});

describe('ObjectTree with TreeSearch', () => {
  setupLocaleHooks();
  setupSettingsHooks();
  const cleanHighlights = () => {
    CSS.highlights.get('highlighted-search-result')?.clear();
    CSS.highlights.get('current-search-result')?.clear();
  };
  beforeEach(cleanHighlights);
  afterEach(cleanHighlights);

  it('highlights search results in rendered section cleanly within cropped string when unexpanded', async () => {
    const hugeString = 'findme' +
        'a'.repeat(10000);
    const object = SDK.RemoteObject.RemoteObject.fromLocalObject({
      str: hugeString,
    });
    const search = new UI.TreeOutline.TreeSearch<ObjectUI.ObjectPropertiesSection.ObjectTreeNodeBase>();
    const section = new ObjectUI.ObjectPropertiesSection.ObjectPropertiesSectionWidget();
    section.objectTree = new ObjectUI.ObjectPropertiesSection.ObjectTree(object, {
      readOnly: true,
      propertiesMode: ObjectUI.ObjectPropertiesSection.ObjectPropertiesMode.OWN_AND_INTERNAL_AND_INHERITED,
      search,
    });
    section.title = html`title`;

    section.objectTree.expanded = true;
    renderElementIntoDOM(section);
    await UI.Widget.Widget.allUpdatesComplete;
    await raf();

    const regex = /findme/;
    assert.exists(section.objectTree);
    search.search(section.objectTree, false,
                  (node, isPostOrder) => isPostOrder ?
                      [] :
                      (node.match(regex) as ObjectUI.ObjectPropertiesSection.ObjectPropertySearchResult[]));
    await UI.Widget.Widget.allUpdatesComplete;
    await raf();

    const tree = section.element.querySelector('devtools-tree') as UI.TreeOutline.TreeViewElement;
    assert.exists(tree);
    assert.exists(tree.shadowRoot);
    const highlights = tree.shadowRoot.querySelectorAll('devtools-highlight');
    assert.isAbove(highlights.length, 0);
  });
});

describe('ObjectTreeExpansionTracker', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  let target: SDK.Target.Target;
  let runtimeModel: SDK.RuntimeModel.RuntimeModel;

  beforeEach(() => {
    target = createTarget();
    runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel)!;
  });

  /**
   * Test tree structure:
   *
   * root (ObjectTree)
   * ├── p1 (ObjectTreeNode, "properties")
   * │   └── p2 (ObjectTreeNode, "properties")
   * │       └── p3 (ObjectTreeNode, "properties")
   * │           └── p4 (ObjectTreeNode, "properties")
   * │               └── p5 (ObjectTreeNode, "properties")
   * ├── [[i1]] (ObjectTreeNode, "internalProperties")
   * └── r1 (ArrayGroupTreeNode, "arrayRanges" [0 … 10])
   */
  async function buildTestTree(tracker: ObjectUI.ObjectPropertiesSection.ObjectTreeExpansionTracker) {
    const rootObj = createDeepRemoteObjectMock(runtimeModel, {
      p1: {p2: {p3: {p4: {p5: 42}}}},
      '[[i1]]': 42,
    });

    // Inject array behavior into rootObj to get arrayRanges
    sinon.stub(rootObj, 'subtype').get(() => Protocol.Runtime.RemoteObjectSubtype.Array);
    sinon.stub(rootObj, 'arrayLength').returns(1000);
    sinon.stub(rootObj, 'callFunctionJSON').resolves({ranges: [[0, 10, 11]]});

    const root = new ObjectUI.ObjectPropertiesSection.ObjectTree(rootObj, {
      readOnly: false,
      propertiesMode: ObjectUI.ObjectPropertiesSection.ObjectPropertiesMode.OWN_AND_INTERNAL_AND_INHERITED,
      expansionTracker: tracker,
    });

    const rootChildren = await root.populateChildrenIfNeeded();
    const p1 = rootChildren.properties?.find(p => p.name === 'p1')!;
    const i1 = rootChildren.internalProperties?.find(p => p.name === '[[i1]]')!;
    const r1 = rootChildren.arrayRanges?.[0]!;

    const p1Children = await p1.populateChildrenIfNeeded();
    const p2 = p1Children.properties?.find(p => p.name === 'p2')!;

    const p2Children = await p2.populateChildrenIfNeeded();
    const p3 = p2Children.properties?.find(p => p.name === 'p3')!;

    const p3Children = await p3.populateChildrenIfNeeded();
    const p4 = p3Children.properties?.find(p => p.name === 'p4')!;

    const p4Children = await p4.populateChildrenIfNeeded();
    const p5 = p4Children.properties?.find(p => p.name === 'p5')!;

    return {root, p1, i1, r1, p2, p3, p4, p5};
  }

  it('expands everything', async () => {
    const tracker = new ObjectUI.ObjectPropertiesSection.ObjectTreeExpansionTracker();
    const {p5, i1, r1} = await buildTestTree(tracker);

    tracker.expand(p5);
    tracker.expand(i1);
    tracker.expand(r1);

    // Create a fresh tree
    const {root: freshRoot, p1: freshP1, i1: freshI1, r1: freshR1, p2: freshP2, p3: freshP3, p4: freshP4, p5: freshP5} =
        await buildTestTree(tracker);

    await tracker.apply(freshRoot);

    assert.isTrue(freshRoot.expanded);
    assert.isTrue(freshP1.expanded);
    assert.isTrue(freshI1.expanded);
    assert.isTrue(freshR1.expanded);
    assert.isTrue(freshP2.expanded);
    assert.isTrue(freshP3.expanded);
    assert.isTrue(freshP4.expanded);
    assert.isTrue(freshP5.expanded);
  });

  it('collapses a leaf', async () => {
    const tracker = new ObjectUI.ObjectPropertiesSection.ObjectTreeExpansionTracker();
    const {p5} = await buildTestTree(tracker);

    tracker.expand(p5);
    tracker.collapse(p5);

    // Create a fresh tree
    const {root: freshRoot, p1: freshP1, p2: freshP2, p3: freshP3, p4: freshP4, p5: freshP5} =
        await buildTestTree(tracker);

    await tracker.apply(freshRoot);

    assert.isTrue(freshRoot.expanded);
    assert.isTrue(freshP1.expanded);
    assert.isTrue(freshP2.expanded);
    assert.isTrue(freshP3.expanded);
    assert.isTrue(freshP4.expanded);
    assert.isFalse(freshP5.expanded);
  });

  it('collapses something in the middle', async () => {
    const tracker = new ObjectUI.ObjectPropertiesSection.ObjectTreeExpansionTracker();
    const {p5, p3} = await buildTestTree(tracker);

    tracker.expand(p5);
    tracker.collapse(p3);

    // Create a fresh tree
    const {root: freshRoot, p1: freshP1, p2: freshP2, p3: freshP3, p4: freshP4, p5: freshP5} =
        await buildTestTree(tracker);

    await tracker.apply(freshRoot);

    assert.isTrue(freshRoot.expanded);
    assert.isTrue(freshP1.expanded);
    assert.isTrue(freshP2.expanded);
    assert.isFalse(freshP3.expanded);
    assert.isFalse(freshP4.expanded);
    assert.isFalse(freshP5.expanded);
  });

  it('collapses a root child', async () => {
    const tracker = new ObjectUI.ObjectPropertiesSection.ObjectTreeExpansionTracker();
    const {p5, p1} = await buildTestTree(tracker);

    tracker.expand(p5);
    tracker.collapse(p1);

    // Create a fresh tree
    const {root: freshRoot, p1: freshP1, p2: freshP2, p3: freshP3, p4: freshP4, p5: freshP5} =
        await buildTestTree(tracker);

    await tracker.apply(freshRoot);

    assert.isTrue(freshRoot.expanded);
    assert.isFalse(freshP1.expanded);
    assert.isFalse(freshP2.expanded);
    assert.isFalse(freshP3.expanded);
    assert.isFalse(freshP4.expanded);
    assert.isFalse(freshP5.expanded);
  });

  it('preserves expansion state for nodes inside [[Prototype]] and ArrayGroups', async () => {
    const tracker = new ObjectUI.ObjectPropertiesSection.ObjectTreeExpansionTracker();

    async function buildComplexTree(expansionTracker: ObjectUI.ObjectPropertiesSection.ObjectTreeExpansionTracker) {
      // root -> [[Prototype]] -> myArray -> 0 -> foo
      const rootObj = createDeepRemoteObjectMock(runtimeModel, {
        '[[Prototype]]': {
          myArray: [
            {foo: {bar: 'baz'}},
          ],
        },
      });

      const root = new ObjectUI.ObjectPropertiesSection.ObjectTree(rootObj, {
        readOnly: false,
        propertiesMode: ObjectUI.ObjectPropertiesSection.ObjectPropertiesMode.OWN_AND_INTERNAL_AND_INHERITED,
        expansionTracker,
      });

      return {root};
    }

    const {root} = await buildComplexTree(tracker);

    // Populate the tree: root -> [[Prototype]] -> myArray -> 0 -> foo
    const rootChildren = await root.populateChildrenIfNeeded();
    const protoNode = rootChildren.internalProperties?.[0] as ObjectUI.ObjectPropertiesSection.ObjectTreeNode;
    assert.exists(protoNode);

    const protoChildren = await protoNode.populateChildrenIfNeeded();
    const arrayNode = protoChildren.properties?.[0] as ObjectUI.ObjectPropertiesSection.ObjectTreeNode;
    assert.exists(arrayNode);

    const arrayChildren = await arrayNode.populateChildrenIfNeeded();
    const indexNode = arrayChildren.properties?.[0] as ObjectUI.ObjectPropertiesSection.ObjectTreeNode;
    assert.exists(indexNode);

    const indexChildren = await indexNode.populateChildrenIfNeeded();
    const fooNode = indexChildren.properties?.[0] as ObjectUI.ObjectPropertiesSection.ObjectTreeNode;
    assert.exists(fooNode);

    // Expand all of them
    protoNode.expanded = true;
    arrayNode.expanded = true;
    indexNode.expanded = true;
    fooNode.expanded = true;

    // Apply to a fresh tree
    const {root: freshRoot} = await buildComplexTree(tracker);
    await tracker.apply(freshRoot);

    // Re-populate and check states
    const freshRootChildren = await freshRoot.populateChildrenIfNeeded();
    const freshProtoNode = freshRootChildren.internalProperties?.[0] as ObjectUI.ObjectPropertiesSection.ObjectTreeNode;
    assert.isTrue(freshProtoNode.expanded, '[[Prototype]] should be expanded');

    const freshProtoChildren = await freshProtoNode.populateChildrenIfNeeded();
    const freshArrayNode = freshProtoChildren.properties?.[0] as ObjectUI.ObjectPropertiesSection.ObjectTreeNode;
    assert.isTrue(freshArrayNode.expanded, 'Array node should be expanded');

    const freshArrayChildren = await freshArrayNode.populateChildrenIfNeeded();
    const freshIndexNode = freshArrayChildren.properties?.[0] as ObjectUI.ObjectPropertiesSection.ObjectTreeNode;
    assert.isTrue(freshIndexNode.expanded, 'Index node should be expanded');

    const freshIndexChildren = await freshIndexNode.populateChildrenIfNeeded();
    const freshFooNode = freshIndexChildren.properties?.[0] as ObjectUI.ObjectPropertiesSection.ObjectTreeNode;
    assert.isTrue(freshFooNode.expanded, 'Foo node inside [[Prototype]] and ArrayGroup should be expanded');
  });

  it('expands the root', async () => {
    const tracker = new ObjectUI.ObjectPropertiesSection.ObjectTreeExpansionTracker();
    const {root} = await buildTestTree(tracker);

    tracker.expand(root);

    const {root: freshRoot} = await buildTestTree(tracker);
    await tracker.apply(freshRoot);

    assert.isTrue(freshRoot.expanded);
  });

  it('collapses the root', async () => {
    const tracker = new ObjectUI.ObjectPropertiesSection.ObjectTreeExpansionTracker();
    const {root} = await buildTestTree(tracker);

    tracker.expand(root);
    tracker.collapse(root);

    const {root: freshRoot} = await buildTestTree(tracker);
    await tracker.apply(freshRoot);

    assert.isFalse(freshRoot.expanded);
  });

  it('expands properties recursively', async () => {
    const object = SDK.RemoteObject.RemoteObject.fromLocalObject({
      foo: {
        bar: {
          baz: {
            quux: {
              corge: 'plugh',
            },
          },
        },
        quuz: {
          garply: 'xyzzy',
          thud: {
            wibble: 'wobble',
          },
        },
      },
    });

    const section = new ObjectUI.ObjectPropertiesSection.ObjectPropertiesSectionWidget();
    section.root = object;
    section.title = html`JSON`;
    assert.exists(section.objectTree);
    section.objectTree.expanded = true;
    renderElementIntoDOM(section);
    await section.updateComplete;
    await raf();
    const rootElement = getRootTreeElement(section);
    await section.objectTree.expandRecursively(10);
    await UI.Widget.Widget.allUpdatesComplete;
    await new Promise(requestAnimationFrame);

    assert.strictEqual(rootElement.childCount(), 1);
    const foo = rootElement.childAt(0)!;
    assert.isTrue(foo.expanded);

    assert.strictEqual(foo.childCount(), 2);
    const bar = foo.childAt(0)!;
    const quuz = foo.childAt(1)!;
    assert.isTrue(bar.expanded);
    assert.isTrue(quuz.expanded);

    assert.strictEqual(bar.childCount(), 1);
    const baz = bar.childAt(0)!;
    assert.isTrue(baz.expanded);

    assert.strictEqual(baz.childCount(), 1);
    const quux = baz.childAt(0)!;
    assert.isTrue(quux.expanded);

    assert.strictEqual(quux.childCount(), 1);
    const corge = quux.childAt(0)!;
    assert.isFalse(corge.expanded);

    assert.strictEqual(quuz.childCount(), 2);
    const garply = quuz.childAt(0)!;
    const thud = quuz.childAt(1)!;
    assert.isFalse(garply.expanded);
    assert.isTrue(thud.expanded);

    assert.strictEqual(thud.childCount(), 1);
    const wibble = thud.childAt(0)!;
    assert.isFalse(wibble.expanded);
  });

  it('expands root and child tree elements recursively via TreeOutline', async () => {
    const object = SDK.RemoteObject.RemoteObject.fromLocalObject({
      foo: {
        bar: {
          baz: {
            quux: {
              corge: 'plugh',
            },
          },
        },
      },
    });

    const section = new ObjectUI.ObjectPropertiesSection.ObjectPropertiesSectionWidget();
    section.root = object;
    section.title = html`JSON`;
    assert.exists(section.objectTree);
    renderElementIntoDOM(section);
    await section.updateComplete;
    await raf();

    const rootElement = getRootTreeElement(section);
    assert.isFalse(rootElement.expanded);

    await rootElement.expandRecursively();
    await UI.Widget.Widget.allUpdatesComplete;
    await raf();

    assert.isTrue(rootElement.expanded);
    assert.strictEqual(rootElement.childCount(), 1);
    const foo = rootElement.childAt(0);
    assert.exists(foo);
    assert.isTrue(foo.expanded);

    assert.strictEqual(foo.childCount(), 1);
    const bar = foo.childAt(0);
    assert.exists(bar);
    assert.isTrue(bar.expanded);

    assert.strictEqual(bar.childCount(), 1);
    const baz = bar.childAt(0);
    assert.exists(baz);
    assert.isTrue(baz.expanded);

    assert.strictEqual(baz.childCount(), 1);
    const quux = baz.childAt(0);
    assert.exists(quux);
    assert.isFalse(quux.expanded);

    await quux.expandRecursively();
    await UI.Widget.Widget.allUpdatesComplete;
    await raf();

    assert.isTrue(quux.expanded);
    assert.strictEqual(quux.childCount(), 1);
  });

  it('preserves objectTree when re-assigned a RemoteObject wrapper with the same objectId', () => {
    const target = createTarget();
    const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
    assert.exists(runtimeModel);
    const rawObject: Protocol.Runtime.RemoteObject = {
      type: Protocol.Runtime.RemoteObjectType.Object,
      className: 'Object',
      description: 'Object',
      objectId: 'same-obj-id' as Protocol.Runtime.RemoteObjectId,
    };
    const firstWrapper = runtimeModel.createRemoteObject(rawObject);
    const secondWrapper = runtimeModel.createRemoteObject(rawObject);

    const section = new ObjectUI.ObjectPropertiesSection.ObjectPropertiesSectionWidget();
    section.root = firstWrapper;
    const initialTree = section.objectTree;
    assert.exists(initialTree);

    section.root = secondWrapper;
    assert.strictEqual(section.objectTree, initialTree);
  });
});

describe('ObjectTree auto-expand and search helpers', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();

  const createLocalTree =
      (value: unknown, search?: UI.TreeOutline.TreeSearch<ObjectUI.ObjectPropertiesSection.ObjectTreeNodeBase>) =>
          new ObjectUI.ObjectPropertiesSection.ObjectTree(
              SDK.RemoteObject.RemoteObject.fromLocalObject(value),
              {
                readOnly: true,
                propertiesMode: ObjectUI.ObjectPropertiesSection.ObjectPropertiesMode.OWN_AND_INTERNAL_AND_INHERITED,
                search,
              },
          );

  const findProperty = (node: ObjectUI.ObjectPropertiesSection.ObjectTreeNodeBase, name: string) =>
      node.children?.properties?.find(p => p.name === name);

  it('auto-expands single-child wrapper chains up to maxDepth', async () => {
    const tree = createLocalTree({a: {b: {c: {d: {leaf: 1}}}}});
    tree.expanded = true;

    const completed = await ObjectUI.ObjectPropertiesSection.autoExpandObjectTree(tree);
    assert.isTrue(completed);

    const a = findProperty(tree, 'a');
    assert.exists(a);
    assert.isTrue(a.expanded);
    const b = findProperty(a, 'b');
    assert.exists(b);
    assert.isTrue(b.expanded);
    const c = findProperty(b, 'c');
    assert.exists(c);
    assert.isTrue(c.expanded);
    const d = findProperty(c, 'd');
    assert.exists(d);
    assert.isFalse(d.expanded);
  });

  it('expands small levels atomically within the row budget', async () => {
    const smallTree = createLocalTree({first: {x: 1, y: 2}, second: {z: 3}});
    smallTree.expanded = true;

    assert.isTrue(await ObjectUI.ObjectPropertiesSection.autoExpandObjectTree(smallTree));
    assert.isTrue(findProperty(smallTree, 'first')?.expanded);
    assert.isTrue(findProperty(smallTree, 'second')?.expanded);
  });

  it('stops expanding a level when it exceeds the row budget', async () => {
    const largeItems = Array.from({length: 35}, (_, i) => ({id: i}));
    const largeTree = createLocalTree({items: largeItems, meta: {total: 35}});
    largeTree.expanded = true;

    assert.isTrue(await ObjectUI.ObjectPropertiesSection.autoExpandObjectTree(largeTree));
    assert.isFalse(findProperty(largeTree, 'items')?.expanded);
    assert.isFalse(findProperty(largeTree, 'meta')?.expanded);
  });

  it('aborts auto-expand when canceled', async () => {
    const tree = createLocalTree({data: {user: {id: 1}}});
    tree.expanded = true;

    const completed = await ObjectUI.ObjectPropertiesSection.autoExpandObjectTree(tree, {
      isCanceled: () => true,
    });
    assert.isFalse(completed);
    assert.isFalse(findProperty(tree, 'data')?.expanded);
  });

  it('matches bracket paths in nested branches and reveals ancestors', async () => {
    const search = new UI.TreeOutline.TreeSearch<ObjectUI.ObjectPropertiesSection.ObjectTreeNodeBase>();
    const tree = createLocalTree({items: [{id: 'first'}, {id: 'target'}]}, search);

    const config = new UI.SearchableView.SearchConfig('items[1].id', false, false, false);
    const completed = await ObjectUI.ObjectPropertiesSection.searchObjectTree(tree, search, config);
    assert.isTrue(completed);

    const match = search.currentMatch();
    assert.exists(match);
    assert.instanceOf(match.node, ObjectUI.ObjectPropertiesSection.ObjectTreeNode);
    assert.strictEqual((match.node as ObjectUI.ObjectPropertiesSection.ObjectTreeNode).path, 'items[1].id');

    ObjectUI.ObjectPropertiesSection.revealObjectTreeNode(match.node);
    const items = findProperty(tree, 'items');
    assert.exists(items);
    assert.isTrue(tree.expanded);
    assert.isTrue(items.expanded);
    assert.isTrue(items.showAllChildren);
    const secondItem = findProperty(items, '1');
    assert.exists(secondItem);
    assert.isTrue(secondItem.expanded);
    assert.isTrue(secondItem.showAllChildren);
  });

  it('matches dot-notation array index paths', async () => {
    const search = new UI.TreeOutline.TreeSearch<ObjectUI.ObjectPropertiesSection.ObjectTreeNodeBase>();
    const tree = createLocalTree({items: [{id: 'first'}, {id: 'target'}]}, search);

    const dotConfig = new UI.SearchableView.SearchConfig('items.1.id', false, false, false);
    assert.isTrue(await ObjectUI.ObjectPropertiesSection.searchObjectTree(tree, search, dotConfig));
    assert.strictEqual(
        (search.currentMatch()?.node as ObjectUI.ObjectPropertiesSection.ObjectTreeNode | undefined)?.path,
        'items[1].id');
  });

  it('aborts search when canceled', async () => {
    const search = new UI.TreeOutline.TreeSearch<ObjectUI.ObjectPropertiesSection.ObjectTreeNodeBase>();
    const tree = createLocalTree({outer: {needle: 'found'}}, search);
    const config = new UI.SearchableView.SearchConfig('found', false, false, false);

    const completed = await ObjectUI.ObjectPropertiesSection.searchObjectTree(tree, search, config, {
      isCanceled: () => true,
    });
    assert.isFalse(completed);
    assert.isUndefined(search.currentMatch());
  });

  describe('singleOwnDataPropertyOnly (Console envelope unwrap)', () => {
    function createFakeRemoteObject(options: {
      objectId?: string,
      subtype?: string,
      className?: string|null,
      arrayLength?: number,
      properties?: SDK.RemoteObject.RemoteObjectProperty[],
      getOwnPropertiesSpy?: sinon.SinonSpy,
    }): sinon.SinonStubbedInstance<SDK.RemoteObject.RemoteObjectImpl> {
      const stub = sinon.createStubInstance(SDK.RemoteObject.RemoteObjectImpl);
      stub.customPreview.returns(null);
      stub.arrayLength.returns(options.arrayLength ?? 0);
      stub.getOwnProperties.callsFake(async () => {
        options.getOwnPropertiesSpy?.();
        return {properties: options.properties ?? [], internalProperties: null};
      });
      stub.getAllProperties.resolves({properties: [], internalProperties: null});
      sinon.stub(stub, 'type').get(() => 'object');
      sinon.stub(stub, 'subtype').get(() => options.subtype);
      sinon.stub(stub, 'className').get(() => options.className === undefined ? 'Object' : options.className);
      sinon.stub(stub, 'objectId').get(() => options.objectId as Protocol.Runtime.RemoteObjectId | undefined);
      sinon.stub(stub, 'hasChildren').get(() => true);
      return stub;
    }

    it('unwraps chains of single own enumerable data properties on plain Objects and Arrays', async () => {
      const leaf = createLocalTree({data: [{user: {id: 1, name: 'Ada'}}]});
      leaf.expanded = true;

      const applied =
          await ObjectUI.ObjectPropertiesSection.autoExpandObjectTree(leaf, {singleOwnDataPropertyOnly: true});
      assert.isTrue(applied);

      const data = findProperty(leaf, 'data');
      assert.isTrue(data?.expanded);
      const first = findProperty(data!, '0');
      assert.isTrue(first?.expanded);
      const user = findProperty(first!, 'user');
      assert.isTrue(user?.expanded);
      assert.exists(findProperty(user!, 'id'));
      assert.exists(findProperty(user!, 'name'));
    });

    it('does not unwrap objects with multiple own properties', async () => {
      const tree = createLocalTree({meta: 'ok', data: {user: {id: 1}}});
      tree.expanded = true;

      const applied =
          await ObjectUI.ObjectPropertiesSection.autoExpandObjectTree(tree, {singleOwnDataPropertyOnly: true});
      assert.isTrue(applied);

      assert.isFalse(findProperty(tree, 'data')?.expanded);
    });

    it('does not populate or unwrap proxy children', async () => {
      const proxyPopulateSpy = sinon.spy();
      const proxyChild = createFakeRemoteObject({
        objectId: 'proxy-1',
        subtype: 'proxy',
        className: 'Proxy',
        getOwnPropertiesSpy: proxyPopulateSpy,
      });
      const proxyWrapper = createFakeRemoteObject({
        objectId: 'wrap-proxy',
        properties: [new SDK.RemoteObject.RemoteObjectProperty('data', proxyChild, true, true, true)],
      });
      const proxyTree = new ObjectUI.ObjectPropertiesSection.ObjectTree(proxyWrapper, {
        readOnly: true,
        propertiesMode: ObjectUI.ObjectPropertiesSection.ObjectPropertiesMode.OWN_AND_INTERNAL_AND_INHERITED,
      });
      proxyTree.expanded = true;
      await ObjectUI.ObjectPropertiesSection.autoExpandObjectTree(proxyTree, {singleOwnDataPropertyOnly: true});
      sinon.assert.notCalled(proxyPopulateSpy);
      assert.isFalse(findProperty(proxyTree, 'data')?.expanded);
    });

    it('does not populate or unwrap custom class instances', async () => {
      const customClassPopulateSpy = sinon.spy();
      const customChild = createFakeRemoteObject({
        objectId: 'custom-1',
        className: 'CustomWidget',
        getOwnPropertiesSpy: customClassPopulateSpy,
      });
      const customWrapper = createFakeRemoteObject({
        objectId: 'wrap-custom',
        properties: [new SDK.RemoteObject.RemoteObjectProperty('widget', customChild, true, true, true)],
      });
      const customTree = new ObjectUI.ObjectPropertiesSection.ObjectTree(customWrapper, {
        readOnly: true,
        propertiesMode: ObjectUI.ObjectPropertiesSection.ObjectPropertiesMode.OWN_AND_INTERNAL_AND_INHERITED,
      });
      customTree.expanded = true;
      await ObjectUI.ObjectPropertiesSection.autoExpandObjectTree(customTree, {singleOwnDataPropertyOnly: true});
      sinon.assert.notCalled(customClassPopulateSpy);
    });

    it('does not unwrap or invoke getter accessor properties', async () => {
      const getterFn = createFakeRemoteObject({objectId: 'getter-fn', className: 'Function'});
      const getterProp = new SDK.RemoteObject.RemoteObjectProperty('secret', null, true, false, true);
      getterProp.getter = getterFn;
      const getterWrapper = createFakeRemoteObject({
        objectId: 'wrap-getter',
        properties: [getterProp],
      });
      getterWrapper.getAllProperties.resolves({properties: [getterProp], internalProperties: null});
      const getterTree = new ObjectUI.ObjectPropertiesSection.ObjectTree(getterWrapper, {
        readOnly: true,
        propertiesMode: ObjectUI.ObjectPropertiesSection.ObjectPropertiesMode.OWN_AND_INTERNAL_AND_INHERITED,
      });
      getterTree.expanded = true;
      await ObjectUI.ObjectPropertiesSection.autoExpandObjectTree(getterTree, {singleOwnDataPropertyOnly: true});
      const secret = findProperty(getterTree, 'secret');
      assert.exists(secret);
      assert.isFalse(secret.expanded);
      sinon.assert.notCalled(getterWrapper.callFunction);
    });

    it('halts on cyclic object references', async () => {
      const cycleObj = createFakeRemoteObject({objectId: 'cycle-1', properties: []});
      const selfProp = new SDK.RemoteObject.RemoteObjectProperty('self', cycleObj, true, true, true);
      cycleObj.getOwnProperties.resolves({properties: [selfProp], internalProperties: null});
      const cycleTree = new ObjectUI.ObjectPropertiesSection.ObjectTree(cycleObj, {
        readOnly: true,
        propertiesMode: ObjectUI.ObjectPropertiesSection.ObjectPropertiesMode.OWN_AND_INTERNAL_AND_INHERITED,
      });
      cycleTree.expanded = true;
      await ObjectUI.ObjectPropertiesSection.autoExpandObjectTree(cycleTree, {singleOwnDataPropertyOnly: true});
      assert.isFalse(findProperty(cycleTree, 'self')?.expanded);
    });

    it('stops unwrapping when leaf exceeds the row budget', async () => {
      const bigLeaf: Record<string, number> = {};
      for (let i = 0; i < 40; i++) {
        bigLeaf[`k${i}`] = i;
      }
      const budgetedTree = createLocalTree({data: bigLeaf});
      budgetedTree.expanded = true;
      await ObjectUI.ObjectPropertiesSection.autoExpandObjectTree(budgetedTree,
                                                                  {singleOwnDataPropertyOnly: true, rowBudget: 30});
      assert.isFalse(findProperty(budgetedTree, 'data')?.expanded);
    });

    it('auto-unwraps on user expand of ObjectPropertiesSectionWidget when opted in', async () => {
      const section = new ObjectUI.ObjectPropertiesSection.ObjectPropertiesSectionWidget();
      section.autoExpandSingleChildChain = true;
      section.root = SDK.RemoteObject.RemoteObject.fromLocalObject({data: {user: {id: 7}}});
      section.title = html`root`;
      renderElementIntoDOM(section);
      await UI.Widget.Widget.allUpdatesComplete;

      section.onExpand(true);
      await raf();
      await UI.Widget.Widget.allUpdatesComplete;

      const data = findProperty(section.objectTree!, 'data');
      assert.isTrue(data?.expanded);
      const user = findProperty(data!, 'user');
      assert.isTrue(user?.expanded);
    });
  });

  describe('inline property filter', () => {
    function createObjectWithKeys(count: number): Record<string, number|string> {
      const obj: Record<string, number|string> = {};
      for (let i = 0; i < count; i++) {
        obj[`key${i}`] = i;
      }
      return obj;
    }

    async function mountExpandedSection(
        obj: Record<string, number|string>,
        options?: {width?: number, height?: number},
        ): Promise<ObjectUI.ObjectPropertiesSection.ObjectPropertiesSectionWidget> {
      const section = new ObjectUI.ObjectPropertiesSection.ObjectPropertiesSectionWidget();
      section.enableInlineFilter = true;
      section.root = SDK.RemoteObject.RemoteObject.fromLocalObject(obj);
      section.title = html`<span>Object</span>`;
      section.objectTree!.expanded = true;
      renderElementIntoDOM(section, {includeCommonStyles: true, ...options});
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();
      await UI.Widget.Widget.allUpdatesComplete;
      return section;
    }

    function queryInTree<T extends Element>(
        section: ObjectUI.ObjectPropertiesSection.ObjectPropertiesSectionWidget,
        selector: string,
        ): T|null {
      return section.element.querySelector<T>(selector);
    }

    it('does not show inline filter for objects with 15 or fewer keys', async () => {
      const section = await mountExpandedSection(createObjectWithKeys(15));
      assert.isNull(queryInTree(section, '.object-properties-filter-input'));
    });

    it('shows inline filter for expanded objects with more than 15 keys', async () => {
      const section = await mountExpandedSection(createObjectWithKeys(16));
      const filterInput = queryInTree<UI.Toolbar.ToolbarInputElement>(section, '.object-properties-filter-input');
      assert.exists(filterInput);
      const prompt = filterInput.querySelector<HTMLElement>('.toolbar-input-prompt');
      assert.exists(prompt);
      assert.strictEqual(prompt.getAttribute('aria-label'), 'Filter properties');
    });

    it('renders the filter as a non-selectable first tree element before properties', async () => {
      const section = await mountExpandedSection(createObjectWithKeys(16));
      const rootElement = getRootTreeElement(section);
      const filterItem = rootElement.firstChild();
      assert.exists(filterItem);
      assert.isFalse(filterItem.selectable);
      assert.isTrue(filterItem.listItemElement.classList.contains('object-properties-filter-item'));

      const firstProperty = rootElement.childAt(1);
      assert.exists(firstProperty);
      assert.strictEqual(firstProperty.listItemElement.dataset.objectPropertyNameForTest, 'key0');
      assert.instanceOf(firstProperty.titleElement, Element);
      const propertyWidgetEl = firstProperty.titleElement.querySelector('devtools-widget');
      assert.instanceOf(propertyWidgetEl, HTMLElement);
      assert.instanceOf(UI.Widget.Widget.get(propertyWidgetEl), ObjectUI.ObjectPropertiesSection.ObjectPropertyWidget);

      const filterContainer = section.element.querySelector('[role="search"]');
      assert.exists(filterContainer);
      assert.instanceOf(filterItem.titleElement, Element);
      const filterSlot = filterItem.titleElement.querySelector<HTMLSlotElement>('slot[name="filter"]');
      assert.exists(filterSlot);
      assert.deepEqual(filterSlot.assignedElements(), [filterContainer]);
      assert.lengthOf(filterContainer.querySelectorAll('li'), 0);
      const textNodes: string[] = [];
      const walker = document.createTreeWalker(filterContainer, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (node.parentNode?.nodeName !== 'STYLE') {
          textNodes.push(node.nodeValue ?? '');
        }
      }
      assert.deepEqual(textNodes, []);
    });

    it('filters properties live on input while keeping focus in the filter field', async () => {
      const obj = createObjectWithKeys(16);
      obj['targetKey'] = 'match-value';
      const section = await mountExpandedSection(obj);

      const filterInput = queryInTree<UI.Toolbar.ToolbarInputElement>(section, '.object-properties-filter-input');
      assert.exists(filterInput);
      const prompt = filterInput.querySelector<HTMLElement>('.toolbar-input-prompt');
      assert.exists(prompt);
      filterInput.focus();

      filterInput.value = 'targetKey';
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();

      assert.strictEqual(UI.DOMUtilities.deepActiveElement(document), prompt);
      const visibleChildren =
          getRootTreeElement(section).children().filter(child => !child.hidden && child.listItemElement.textContent);
      assert.isTrue(visibleChildren.some(child => child.listItemElement.textContent?.includes('targetKey')));
      assert.isFalse(visibleChildren.some(child => child.listItemElement.textContent?.includes('key0: 0')));
    });

    it('shows an empty-state message when no properties match the filter', async () => {
      const section = await mountExpandedSection(createObjectWithKeys(16));
      const filterInput = queryInTree<UI.Toolbar.ToolbarInputElement>(section, '.object-properties-filter-input');
      assert.exists(filterInput);

      filterInput.value = 'doesNotExist';
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();

      assert.isTrue(getRootTreeElement(section).children().some(
          child => child.listItemElement.textContent?.includes('No matching properties')));
    });

    it('filters own accessor nodes and shows empty state when no accessors match', async () => {
      const object = SDK.RemoteObject.RemoteObject.fromLocalObject({});
      const props = Array.from({length: 16},
                               (_, i) => new SDK.RemoteObject.RemoteObjectProperty(
                                   `key${i}`, SDK.RemoteObject.RemoteObject.fromLocalObject(i), true, true, true));
      const getter = SDK.RemoteObject.RemoteObject.fromLocalObject(() => 1);
      const accessorProp = new SDK.RemoteObject.RemoteObjectProperty('accessorProp', null, true, false, true);
      accessorProp.getter = getter;
      props.push(accessorProp);
      sinon.stub(object, 'getOwnProperties').resolves({properties: props, internalProperties: []});
      sinon.stub(object, 'getAllProperties').resolves({properties: props, internalProperties: []});

      const section = new ObjectUI.ObjectPropertiesSection.ObjectPropertiesSectionWidget();
      section.enableInlineFilter = true;
      section.root = object;
      section.title = html`<span>Object</span>`;
      section.objectTree!.expanded = true;
      renderElementIntoDOM(section, {includeCommonStyles: true});
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();
      await UI.Widget.Widget.allUpdatesComplete;

      const filterInput = queryInTree<UI.Toolbar.ToolbarInputElement>(section, '.object-properties-filter-input');
      assert.exists(filterInput);

      filterInput.value = 'doesNotExist';
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();

      const accessorNode = getRootTreeElement(section).children().find(
          child => child.listItemElement.dataset.objectPropertyNameForTest === 'get accessorProp');
      assert.exists(accessorNode);
      assert.isTrue(accessorNode.hidden);
      assert.isTrue(getRootTreeElement(section).children().some(
          child => child.listItemElement.textContent?.includes('No matching properties')));
    });

    it('does not show empty state when [[Entries]] matches the filter', async () => {
      const object = SDK.RemoteObject.RemoteObject.fromLocalObject({});
      const props = Array.from({length: 16},
                               (_, i) => new SDK.RemoteObject.RemoteObjectProperty(
                                   `key${i}`, SDK.RemoteObject.RemoteObject.fromLocalObject(i), true, true, true));
      const entriesProp = new SDK.RemoteObject.RemoteObjectProperty(
          '[[Entries]]', SDK.RemoteObject.RemoteObject.fromLocalObject([]), false, false, false, false, null, true);
      sinon.stub(object, 'getOwnProperties').resolves({properties: props, internalProperties: [entriesProp]});
      sinon.stub(object, 'getAllProperties').resolves({properties: props, internalProperties: [entriesProp]});

      const section = new ObjectUI.ObjectPropertiesSection.ObjectPropertiesSectionWidget();
      section.enableInlineFilter = true;
      section.root = object;
      section.title = html`<span>Map</span>`;
      section.objectTree!.expanded = true;
      renderElementIntoDOM(section, {includeCommonStyles: true});
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();
      await UI.Widget.Widget.allUpdatesComplete;

      const filterInput = queryInTree<UI.Toolbar.ToolbarInputElement>(section, '.object-properties-filter-input');
      assert.exists(filterInput);

      filterInput.value = 'Entries';
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();

      const entriesNode = getRootTreeElement(section).children().find(
          child => child.listItemElement.dataset.objectPropertyNameForTest === '[[Entries]]');
      assert.exists(entriesNode);
      assert.isFalse(entriesNode.hidden);
      assert.isFalse(getRootTreeElement(section).children().some(
          child => child.listItemElement.textContent?.includes('No matching properties')));
    });

    it('clears the active filter and restores properties on Escape', async () => {
      const obj = createObjectWithKeys(16);
      obj['targetKey'] = 'match-value';
      const section = await mountExpandedSection(obj);
      const filterInput = queryInTree<UI.Toolbar.ToolbarInputElement>(section, '.object-properties-filter-input');
      assert.exists(filterInput);
      const prompt = filterInput.querySelector<HTMLElement>('.toolbar-input-prompt');
      assert.exists(prompt);

      filterInput.value = 'targetKey';
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();

      prompt.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true, cancelable: true}));
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();

      assert.strictEqual(filterInput.value, '');
      assert.isTrue(getRootTreeElement(section).children().some(
          child => !child.hidden && child.listItemElement.textContent?.includes('key0: 0')));
    });

    it('clears the active filter and restores focus via the clear button', async () => {
      const obj = createObjectWithKeys(16);
      obj['targetKey'] = 'match-value';
      const section = await mountExpandedSection(obj);
      const filterInput = queryInTree<UI.Toolbar.ToolbarInputElement>(section, '.object-properties-filter-input');
      assert.exists(filterInput);
      const prompt = filterInput.querySelector<HTMLElement>('.toolbar-input-prompt');
      assert.exists(prompt);

      filterInput.value = 'targetKey';
      await UI.Widget.Widget.allUpdatesComplete;
      const clearButton = filterInput.querySelector<HTMLElement>('.toolbar-input-clear-button');
      assert.exists(clearButton);
      clearButton.click();
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();

      assert.strictEqual(filterInput.value, '');
      assert.strictEqual(UI.DOMUtilities.deepActiveElement(document), prompt);
      assert.isTrue(getRootTreeElement(section).children().some(
          child => !child.hidden && child.listItemElement.textContent?.includes('key0: 0')));
    });

    it('does not collapse the tree on Enter from the clear button', async () => {
      const obj = createObjectWithKeys(16);
      obj['targetKey'] = 'match-value';
      const section = await mountExpandedSection(obj);
      const filterInput = queryInTree<UI.Toolbar.ToolbarInputElement>(section, '.object-properties-filter-input');
      assert.exists(filterInput);

      filterInput.value = 'targetKey';
      await UI.Widget.Widget.allUpdatesComplete;

      const rootElement = getRootTreeElement(section);
      rootElement.select(true);
      const clearButton = filterInput.querySelector<HTMLElement>('.toolbar-input-clear-button');
      assert.exists(clearButton);

      const enterEvent = new KeyboardEvent('keydown', {key: 'Enter', bubbles: true, cancelable: true});
      clearButton.dispatchEvent(enterEvent);
      await UI.Widget.Widget.allUpdatesComplete;

      assert.isFalse(enterEvent.defaultPrevented);
      assert.isTrue(rootElement.expanded);
    });

    it('clears the active filter when the object is collapsed and re-expanded', async () => {
      const obj = createObjectWithKeys(16);
      obj['targetKey'] = 'match-value';
      const section = await mountExpandedSection(obj);
      const filterInput = queryInTree<UI.Toolbar.ToolbarInputElement>(section, '.object-properties-filter-input');
      assert.exists(filterInput);

      filterInput.value = 'targetKey';
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();

      section.objectTree!.expanded = false;
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();

      section.objectTree!.expanded = true;
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();

      assert.isFalse(section.objectTree!.hasActiveRegexFilter);
      assert.isTrue(getRootTreeElement(section).children().some(
          child => !child.hidden && child.listItemElement.textContent?.includes('key0: 0')));
    });

    it('preserves the active filter when the widget is hidden and shown again', async () => {
      const obj = createObjectWithKeys(16);
      obj['targetKey'] = 'match-value';
      const section = await mountExpandedSection(obj);
      const filterInput = queryInTree<UI.Toolbar.ToolbarInputElement>(section, '.object-properties-filter-input');
      assert.exists(filterInput);

      filterInput.value = 'targetKey';
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();

      section.hideWidget();
      section.showWidget();
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();

      assert.isTrue(section.objectTree!.hasActiveRegexFilter);
      assert.strictEqual(filterInput.value, 'targetKey');
      assert.isFalse(getRootTreeElement(section).children().some(
          child => !child.hidden && child.listItemElement.textContent?.includes('key0: 0')));
    });

    it('preserves the active filter when ObjectTree children reload', async () => {
      const obj = createObjectWithKeys(16);
      obj['targetKey'] = 'match-value';
      const section = await mountExpandedSection(obj);
      const filterInput = queryInTree<UI.Toolbar.ToolbarInputElement>(section, '.object-properties-filter-input');
      assert.exists(filterInput);

      filterInput.value = 'targetKey';
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();

      section.objectTree!.sortPropertiesAlphabetically = true;
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();
      await UI.Widget.Widget.allUpdatesComplete;

      const updatedFilterInput =
          queryInTree<UI.Toolbar.ToolbarInputElement>(section, '.object-properties-filter-input');
      assert.exists(updatedFilterInput);
      assert.strictEqual(updatedFilterInput, filterInput);
      assert.strictEqual(updatedFilterInput.value, 'targetKey');
      assert.isTrue(section.objectTree!.hasActiveRegexFilter);
      assert.isTrue(getRootTreeElement(section).children().some(
          child => !child.hidden && child.listItemElement.textContent?.includes('targetKey')));
      assert.isFalse(getRootTreeElement(section).children().some(
          child => !child.hidden && child.listItemElement.textContent?.includes('key0: 0')));
    });

    it('renders inline filter screenshot for a large expanded object', async () => {
      const obj = createObjectWithKeys(18);
      obj['targetAlpha'] = 'hello';
      obj['targetBeta'] = 'world';
      const section = await mountExpandedSection(obj, {width: 420, height: 220});

      const filterInput = queryInTree<UI.Toolbar.ToolbarInputElement>(section, '.object-properties-filter-input')!;
      filterInput.value = 'target';
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();

      await assertScreenshot('object_ui/object-properties-inline-filter.png');
    });
  });
});

describe('defaultObjectPresentation', () => {
  setupLocaleHooks();
  setupSettingsHooks();

  afterEach(() => {
    setColorScheme('light');
  });

  function renderPrimitivePresentation(): HTMLElement {
    const container = document.createElement('div');
    container.style.display = 'flex';
    container.style.flexDirection = 'column';
    container.style.gap = '4px';
    container.style.padding = '8px';
    render(html`
          ${
               ObjectUI.ObjectPropertiesSection.defaultObjectPresentation(
                   SDK.RemoteObject.RemoteObject.fromLocalObject(42))}
          ${
               ObjectUI.ObjectPropertiesSection.defaultObjectPresentation(
                   SDK.RemoteObject.RemoteObject.fromLocalObject(true))}
          ${
               ObjectUI.ObjectPropertiesSection.defaultObjectPresentation(
                   SDK.RemoteObject.RemoteObject.fromLocalObject('hello'))}
          ${
               ObjectUI.ObjectPropertiesSection.defaultObjectPresentation(
                   SDK.RemoteObject.RemoteObject.fromLocalObject(() => 1))}
        `,
           container);
    renderElementIntoDOM(container, {includeCommonStyles: true});
    return container;
  }

  it('renders primitive values in light theme', async () => {
    const container = renderPrimitivePresentation();
    setColorScheme('light');
    await raf();

    const numberEl = container.querySelector('.object-value-number');
    const booleanEl = container.querySelector('.object-value-boolean');
    const functionEl = container.querySelector('.object-value-function');
    assert.exists(numberEl);
    assert.exists(booleanEl);
    assert.exists(functionEl);
    assert.strictEqual(getComputedStyle(functionEl).fontStyle, 'italic');
    assert.strictEqual(getComputedStyle(numberEl).color, getComputedStyle(booleanEl).color);

    await assertScreenshot('object_ui/default_object_presentation_light.png');
  });

  it('renders primitive values in dark theme', async () => {
    const container = renderPrimitivePresentation();
    setColorScheme('dark');
    await raf();

    const numberEl = container.querySelector('.object-value-number');
    const booleanEl = container.querySelector('.object-value-boolean');
    const functionEl = container.querySelector('.object-value-function');
    assert.exists(numberEl);
    assert.exists(booleanEl);
    assert.exists(functionEl);
    assert.strictEqual(getComputedStyle(functionEl).fontStyle, 'italic');
    assert.strictEqual(getComputedStyle(numberEl).color, 'rgb(153, 128, 255)');
    assert.strictEqual(getComputedStyle(booleanEl).color, 'rgb(153, 128, 255)');

    await assertScreenshot('object_ui/default_object_presentation_dark.png');
  });
});

describe('function formatting', () => {
  setupLocaleHooks();
  setupRuntimeHooks();
  setupGlobalTestUniverseHooks();

  function renderFunctionElement(description: string, includePreview?: boolean, defaultName?: string): HTMLElement {
    const fragment = document.createDocumentFragment();
    render(
        ObjectUI.ObjectPropertiesSection.valueElementForFunctionDescription(description, includePreview, defaultName),
        fragment,
    );
    assert.instanceOf(fragment.firstElementChild, HTMLElement);
    return fragment.firstElementChild;
  }

  it('formats all function kinds with and without previews', () => {
    const cases: Array<{description: string, withPreview: string, withoutPreview: string, withAnonymous?: string}> = [
      {description: 'function simple() {}', withPreview: 'ƒ simple() {}', withoutPreview: 'ƒ simple()'},
      {
        description: 'async function asyncSimple() {}',
        withPreview: 'async ƒ asyncSimple() {}',
        withoutPreview: 'async ƒ asyncSimple()',
      },
      {description: 'function* genSimple() {}', withPreview: 'ƒ* genSimple() {}', withoutPreview: 'ƒ* genSimple()'},
      {description: 'function(){}', withPreview: 'ƒ (){}', withoutPreview: 'ƒ ()', withAnonymous: 'ƒ anonymous()'},
      {
        description: 'function(x, y){}',
        withPreview: 'ƒ (x, y){}',
        withoutPreview: 'ƒ (x, y)',
        withAnonymous: 'ƒ anonymous(x, y)',
      },
      {description: 'function namedArgs(x) {}', withPreview: 'ƒ namedArgs(x) {}', withoutPreview: 'ƒ namedArgs(x)'},
      {
        description: 'function namedArgs2(x, y) {}',
        withPreview: 'ƒ namedArgs2(x, y) {}',
        withoutPreview: 'ƒ namedArgs2(x, y)',
      },
      {
        description: 'function ({}) {}',
        withPreview: 'ƒ ({}) {}',
        withoutPreview: 'ƒ ({})',
        withAnonymous: 'ƒ anonymous({})',
      },
      {
        description: 'function   *    whitespace   (  x  )    {   }',
        withPreview: 'ƒ *    whitespace   (  x  )    {   }',
        withoutPreview: 'ƒ *    whitespace(  x  )',
      },
      {
        description: 'async    function    whitespace2   (  x  ,  y  ,  z  )    {   }',
        withPreview: 'async ƒ whitespace2   (  x  ,  y  ,  z  )    {   }',
        withoutPreview: 'async ƒ whitespace2(  x  ,  y  ,  z  )',
      },
    ];

    for (const {description, withPreview, withoutPreview} of cases) {
      const previewEl = renderFunctionElement(description, true);
      assert.strictEqual(previewEl.textContent, withPreview, `preview for ${description}`);
      assert.strictEqual(previewEl.getAttribute('title'), description);

      const compactEl = renderFunctionElement(description, false);
      assert.strictEqual(compactEl.textContent, withoutPreview, `compact for ${description}`);
      assert.strictEqual(compactEl.getAttribute('title'), description);
    }

    const anonymousCases = cases.filter(
        (entry): entry is {description: string, withPreview: string, withoutPreview: string, withAnonymous: string} =>
            entry.withAnonymous !== undefined,
    );
    assert.lengthOf(anonymousCases, 3);
    for (const {description, withAnonymous} of anonymousCases) {
      const anonEl = renderFunctionElement(description, false, 'anonymous');
      assert.strictEqual(anonEl.textContent, withAnonymous, `anonymous fallback for ${description}`);
    }
  });

  it('formats RemoteObject functions via formatObjectAsFunction and linkifies locations', async () => {
    const target = createTarget();
    const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
    const debuggerModel = target.model(SDK.DebuggerModel.DebuggerModel);
    assert.exists(runtimeModel);
    assert.exists(debuggerModel);
    const location = new SDK.DebuggerModel.Location(debuggerModel, '1' as Protocol.Runtime.ScriptId, 14, 4);
    const detailsStub = sinon.stub(debuggerModel, 'functionDetailsPromise');
    detailsStub.onCall(0).resolves({functionName: 'simple', location});
    detailsStub.onCall(1).resolves({functionName: '', location});
    detailsStub.onCall(2).resolves(null);
    const revealStub = sinon.stub(Common.Revealer.RevealerRegistry.instance(), 'reveal').resolves();

    const renderFormatted = async(objectId: string, description: string, linkify: boolean): Promise<HTMLElement> => {
      const remoteObject = runtimeModel.createRemoteObject({
        type: Protocol.Runtime.RemoteObjectType.Function,
        objectId: objectId as Protocol.Runtime.RemoteObjectId,
        description,
      });
      const fragment = document.createDocumentFragment();
      render(await ObjectUI.ObjectPropertiesSection.formatObjectAsFunction(remoteObject, linkify, false), fragment);
      assert.instanceOf(fragment.firstElementChild, HTMLElement);
      return fragment.firstElementChild;
    };

    const linkedSimple = await renderFormatted('fn-simple', 'function simple() {}', true);
    assert.strictEqual(linkedSimple.textContent, 'ƒ simple()');
    assert.isTrue(linkedSimple.classList.contains('linkified'));
    dispatchClickEvent(linkedSimple);
    sinon.assert.calledOnceWithExactly(revealStub, location, false);

    const emptyNameAnon = await renderFormatted('fn-empty', 'function(){}', false);
    assert.strictEqual(emptyNameAnon.textContent, 'ƒ ()');
    assert.isFalse(emptyNameAnon.classList.contains('linkified'));

    const missingDetailsAnon = await renderFormatted('fn-null', 'function(){}', false);
    assert.strictEqual(missingDetailsAnon.textContent, 'ƒ anonymous()');
  });

  it('renders internal [[FunctionLocation]] values with and without a linkifier', () => {
    const target = createTarget();
    const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
    const debuggerModel = target.model(SDK.DebuggerModel.DebuggerModel);
    assert.exists(runtimeModel);
    assert.exists(debuggerModel);
    const rawLocation = new SDK.DebuggerModel.Location(debuggerModel, '42' as Protocol.Runtime.ScriptId, 14, 0);
    const createLocationStub = sinon.stub(debuggerModel, 'createRawLocationByScriptId').returns(rawLocation);
    const locationObject = runtimeModel.createRemoteObject({
      type: Protocol.Runtime.RemoteObjectType.Object,
      subtype: 'internal#location' as Protocol.Runtime.RemoteObjectSubtype,
      description: 'Object',
      value: {scriptId: '42', lineNumber: 14, columnNumber: 0},
    });

    const unlinkedFragment = document.createDocumentFragment();
    render(ObjectUI.ObjectPropertiesSection.renderPropertyValue(locationObject, false, false), unlinkedFragment);
    assert.strictEqual(unlinkedFragment.textContent, '<unknown>');

    const linkElement = document.createElement('button');
    linkElement.textContent = 'console-functions.js:15';
    const linkifier = sinon.createStubInstance(Components.Linkifier.Linkifier);
    linkifier.linkifyRawLocation.returns(linkElement);
    const valueRef = sinon.spy();

    const linkedFragment = document.createDocumentFragment();
    render(
        ObjectUI.ObjectPropertiesSection.renderPropertyValue(locationObject, false, false, linkifier, false, undefined,
                                                             undefined, false, valueRef),
        linkedFragment,
    );
    assert.strictEqual(linkedFragment.firstElementChild, linkElement);
    assert.strictEqual(linkedFragment.textContent, 'console-functions.js:15');
    sinon.assert.calledTwice(createLocationStub);
    sinon.assert.calledOnceWithExactly(valueRef, linkElement);
  });
});

describe('special properties', () => {
  setupLocaleHooks();
  setupRuntimeHooks();
  setupGlobalTestUniverseHooks();

  function setupModels() {
    const target = createTarget();
    const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
    const debuggerModel = target.model(SDK.DebuggerModel.DebuggerModel);
    assert.exists(runtimeModel);
    assert.exists(debuggerModel);
    return {runtimeModel, debuggerModel};
  }

  function createObjectWithProperties(
      runtimeModel: SDK.RuntimeModel.RuntimeModel,
      payload: Protocol.Runtime.RemoteObject,
      options: {
        ownProperties?: SDK.RemoteObject.RemoteObjectProperty[],
        accessorProperties?: SDK.RemoteObject.RemoteObjectProperty[],
        internalProperties?: SDK.RemoteObject.RemoteObjectProperty[],
      },
      ): SDK.RemoteObject.RemoteObject {
    const remoteObject = runtimeModel.createRemoteObject(payload);
    sinon.stub(remoteObject, 'getOwnProperties').resolves({
      properties: options.ownProperties ?? [],
      internalProperties: options.internalProperties ?? [],
    });
    sinon.stub(remoteObject, 'getAllProperties').resolves({
      properties: options.accessorProperties ?? [],
      internalProperties: [],
    });
    return remoteObject;
  }

  function createAccessorProperty(
      runtimeModel: SDK.RuntimeModel.RuntimeModel,
      name: string,
      getterId: string,
      ): SDK.RemoteObject.RemoteObjectProperty {
    const property = new SDK.RemoteObject.RemoteObjectProperty(name, null, false, false, false);
    property.getter = runtimeModel.createRemoteObject({
      type: Protocol.Runtime.RemoteObjectType.Function,
      className: 'Function',
      description: 'function () { [native code] }',
      objectId: getterId as Protocol.Runtime.RemoteObjectId,
    });
    return property;
  }

  function createInternalProperty(
      runtimeModel: SDK.RuntimeModel.RuntimeModel,
      name: string,
      payload: Protocol.Runtime.RemoteObject,
      ): SDK.RemoteObject.RemoteObjectProperty {
    return new SDK.RemoteObject.RemoteObjectProperty(
        name,
        runtimeModel.createRemoteObject(payload),
        true,
        false,
        undefined,
        undefined,
        undefined,
        true,
    );
  }

  async function expandSection(
      remoteObject: SDK.RemoteObject.RemoteObject,
      title: ReturnType<typeof html>,
      linkifier?: Components.Linkifier.Linkifier,
      ): Promise<ObjectUI.ObjectPropertiesSection.ObjectPropertiesSectionWidget> {
    const section = new ObjectUI.ObjectPropertiesSection.ObjectPropertiesSectionWidget();
    section.root = remoteObject;
    section.title = title;
    if (linkifier) {
      section.linkifier = linkifier;
    }
    assert.exists(section.objectTree);
    section.objectTree.expanded = true;
    renderElementIntoDOM(section);
    await UI.Widget.Widget.allUpdatesComplete;
    await raf();
    return section;
  }

  function getGetterButtons(section: ObjectUI.ObjectPropertiesSection.ObjectPropertiesSectionWidget): Element[] {
    return getRootTreeElement(section).children().flatMap(
        child => Array.from(child.listItemElement.querySelectorAll('.object-value-calculate-value-button')));
  }

  function createStubLinkifier(
      debuggerModel: SDK.DebuggerModel.DebuggerModel,
      scriptId: Protocol.Runtime.ScriptId,
      lineNumber: number,
      columnNumber: number,
      label: string,
      ): {
    rawLocation: SDK.DebuggerModel.Location,
    linkifier: sinon.SinonStubbedInstance<Components.Linkifier.Linkifier>,
  } {
    const rawLocation = new SDK.DebuggerModel.Location(debuggerModel, scriptId, lineNumber, columnNumber);
    sinon.stub(debuggerModel, 'createRawLocationByScriptId')
        .withArgs(scriptId, lineNumber, columnNumber)
        .returns(rawLocation);
    const linkifier = sinon.createStubInstance(Components.Linkifier.Linkifier);
    const linkElement = document.createElement('button');
    linkElement.textContent = label;
    linkifier.linkifyRawLocation.returns(linkElement);
    return {rawLocation, linkifier};
  }

  it('renders [[Prototype]] without preview and [[PrimitiveValue]] for Boolean wrappers', async () => {
    const {runtimeModel} = setupModels();
    const booleanWrapper = createObjectWithProperties(
        runtimeModel,
        {
          type: Protocol.Runtime.RemoteObjectType.Object,
          className: 'Boolean',
          description: 'Boolean',
          objectId: 'bool-wrapper' as Protocol.Runtime.RemoteObjectId,
        },
        {
          internalProperties: [
            createInternalProperty(runtimeModel, '[[Prototype]]', {
              type: Protocol.Runtime.RemoteObjectType.Object,
              className: 'Boolean',
              description: 'Boolean',
              objectId: 'bool-proto' as Protocol.Runtime.RemoteObjectId,
              preview: {
                type: Protocol.Runtime.ObjectPreviewType.Object,
                description: 'Boolean',
                overflow: false,
                properties: [{name: 'extra', type: Protocol.Runtime.PropertyPreviewType.Boolean, value: 'false'}],
              },
            }),
            createInternalProperty(runtimeModel, '[[PrimitiveValue]]', {
              type: Protocol.Runtime.RemoteObjectType.Boolean,
              value: true,
              description: 'true',
            }),
          ],
        },
    );

    const section = await expandSection(booleanWrapper, html`<span>Boolean</span>`);
    const lines = dumpTree(getRootTreeElement(section));
    assert.deepEqual(lines, [
      'Boolean',
      '    [[Prototype]]: Boolean',
      '    [[PrimitiveValue]]: true',
    ]);
  });

  it('renders own, inherited, and internal properties of a regular function', async () => {
    const {runtimeModel, debuggerModel} = setupModels();
    const scriptId = '1' as Protocol.Runtime.ScriptId;
    const {rawLocation, linkifier} = createStubLinkifier(debuggerModel, scriptId, 13, 18, 'script.js:14');
    const fnDescription = 'function(a,b) { return a + b; }';
    const fnObject = createObjectWithProperties(
        runtimeModel,
        {
          type: Protocol.Runtime.RemoteObjectType.Function,
          className: 'Function',
          description: fnDescription,
          objectId: 'regular-fn' as Protocol.Runtime.RemoteObjectId,
        },
        {
          ownProperties: [
            new SDK.RemoteObject.RemoteObjectProperty('length', runtimeModel.createRemoteObjectFromPrimitiveValue(2),
                                                      false, false, true),
            new SDK.RemoteObject.RemoteObjectProperty('name', runtimeModel.createRemoteObjectFromPrimitiveValue(''),
                                                      false, false, true),
            new SDK.RemoteObject.RemoteObjectProperty('prototype', runtimeModel.createRemoteObject({
              type: Protocol.Runtime.RemoteObjectType.Object,
              className: 'Object',
              description: 'Object',
              objectId: 'regular-fn-proto' as Protocol.Runtime.RemoteObjectId,
              preview: {
                type: Protocol.Runtime.ObjectPreviewType.Object,
                description: 'Object',
                overflow: false,
                properties: [],
              },
            }),
                                                      false, true, true),
          ],
          accessorProperties: [
            new SDK.RemoteObject.RemoteObjectProperty('arguments', runtimeModel.createRemoteObject({
              type: Protocol.Runtime.RemoteObjectType.Object,
              subtype: Protocol.Runtime.RemoteObjectSubtype.Null,
              value: null,
              description: 'null',
            }),
                                                      false, false, false),
            new SDK.RemoteObject.RemoteObjectProperty('caller', runtimeModel.createRemoteObject({
              type: Protocol.Runtime.RemoteObjectType.Object,
              subtype: Protocol.Runtime.RemoteObjectSubtype.Null,
              value: null,
              description: 'null',
            }),
                                                      false, false, false),
          ],
          internalProperties: [
            createInternalProperty(runtimeModel, '[[FunctionLocation]]', {
              type: Protocol.Runtime.RemoteObjectType.Object,
              subtype: 'internal#location' as Protocol.Runtime.RemoteObjectSubtype,
              description: 'Object',
              value: {scriptId, lineNumber: 13, columnNumber: 18},
            }),
            createInternalProperty(runtimeModel, '[[Prototype]]', {
              type: Protocol.Runtime.RemoteObjectType.Function,
              className: 'Function',
              description: 'function () { [native code] }',
              objectId: 'fn-proto' as Protocol.Runtime.RemoteObjectId,
            }),
            createInternalProperty(runtimeModel, '[[Scopes]]', {
              type: Protocol.Runtime.RemoteObjectType.Object,
              subtype: 'internal#scopeList' as Protocol.Runtime.RemoteObjectSubtype,
              className: 'Array',
              description: 'Scopes[1]',
              objectId: 'regular-fn-scopes' as Protocol.Runtime.RemoteObjectId,
            }),
          ],
        },
    );
    sinon.stub(debuggerModel, 'functionDetailsPromise').withArgs(fnObject).resolves(null);

    const title = await ObjectUI.ObjectPropertiesSection.formatObjectAsFunction(fnObject, false, false);
    const section = await expandSection(fnObject, html`<span>${title}</span>`, linkifier);
    const lines = dumpTree(getRootTreeElement(section));
    assert.deepEqual(lines, [
      'ƒ anonymous(a,b)',
      '    length: 2',
      '    name: ""',
      '    prototype: {}',
      '    arguments: null',
      '    caller: null',
      '    [[FunctionLocation]]: script.js:14',
      '    [[Prototype]]: ƒ ()',
      '    [[Scopes]]: Scopes[1]',
    ]);
    sinon.assert.calledOnceWithMatch(linkifier.linkifyRawLocation, sinon.match.same(rawLocation), '', 'value');
  });

  it('renders bound function getter placeholders and internal properties', async () => {
    const {runtimeModel, debuggerModel} = setupModels();
    const fnObject = createObjectWithProperties(
        runtimeModel,
        {
          type: Protocol.Runtime.RemoteObjectType.Function,
          className: 'Function',
          description: 'function () { [native code] }',
          objectId: 'bound-fn' as Protocol.Runtime.RemoteObjectId,
        },
        {
          ownProperties: [
            new SDK.RemoteObject.RemoteObjectProperty('length', runtimeModel.createRemoteObjectFromPrimitiveValue(1),
                                                      false, false, true),
            new SDK.RemoteObject.RemoteObjectProperty(
                'name', runtimeModel.createRemoteObjectFromPrimitiveValue('bound '), false, false, true),
          ],
          accessorProperties: [
            createAccessorProperty(runtimeModel, 'arguments', 'bound-arguments-getter'),
            createAccessorProperty(runtimeModel, 'caller', 'bound-caller-getter'),
          ],
          internalProperties: [
            createInternalProperty(runtimeModel, '[[Prototype]]', {
              type: Protocol.Runtime.RemoteObjectType.Function,
              className: 'Function',
              description: 'function () { [native code] }',
              objectId: 'bound-fn-proto' as Protocol.Runtime.RemoteObjectId,
            }),
            createInternalProperty(runtimeModel, '[[TargetFunction]]', {
              type: Protocol.Runtime.RemoteObjectType.Function,
              className: 'Function',
              description: 'function(a,b) { return a + b; }',
              objectId: 'bound-target-fn' as Protocol.Runtime.RemoteObjectId,
            }),
            createInternalProperty(runtimeModel, '[[BoundThis]]', {
              type: Protocol.Runtime.RemoteObjectType.Object,
              className: 'Object',
              description: 'Object',
              objectId: 'bound-this' as Protocol.Runtime.RemoteObjectId,
            }),
            createInternalProperty(runtimeModel, '[[BoundArgs]]', {
              type: Protocol.Runtime.RemoteObjectType.Object,
              subtype: Protocol.Runtime.RemoteObjectSubtype.Array,
              className: 'Array',
              description: 'Array(1)',
              objectId: 'bound-args' as Protocol.Runtime.RemoteObjectId,
            }),
          ],
        },
    );
    sinon.stub(debuggerModel, 'functionDetailsPromise').withArgs(fnObject).resolves({
      functionName: 'bound ',
      location: null,
    });

    const title = await ObjectUI.ObjectPropertiesSection.formatObjectAsFunction(fnObject, false, false);
    const section = await expandSection(fnObject, html`<span>${title}</span>`);
    const lines = dumpTree(getRootTreeElement(section));
    assert.deepEqual(lines, [
      'ƒ bound ()',
      '    length: 1',
      '    name: "bound "',
      '    arguments: (...)',
      '    caller: (...)',
      '    [[Prototype]]: ƒ ()',
      '    [[TargetFunction]]: ƒ (a,b)',
      '    [[BoundThis]]: Object',
      '    [[BoundArgs]]: Array(1)',
    ]);
    const getterButtons = getGetterButtons(section);
    assert.lengthOf(getterButtons, 2);
    for (const button of getterButtons) {
      assert.strictEqual(button.textContent, '(...)');
      assert.strictEqual(button.getAttribute('title'), 'Invoke property getter');
    }
  });

  it('renders generator function getter placeholders and internal properties', async () => {
    const {runtimeModel, debuggerModel} = setupModels();
    const scriptId = '1' as Protocol.Runtime.ScriptId;
    const {rawLocation, linkifier} = createStubLinkifier(debuggerModel, scriptId, 15, 18, 'script.js:16');
    const fnObject = createObjectWithProperties(
        runtimeModel,
        {
          type: Protocol.Runtime.RemoteObjectType.Function,
          className: 'GeneratorFunction',
          description: 'function*() { yield [1,2,3] }',
          objectId: 'generator-fn' as Protocol.Runtime.RemoteObjectId,
        },
        {
          ownProperties: [
            new SDK.RemoteObject.RemoteObjectProperty('length', runtimeModel.createRemoteObjectFromPrimitiveValue(0),
                                                      false, false, true),
            new SDK.RemoteObject.RemoteObjectProperty('name', runtimeModel.createRemoteObjectFromPrimitiveValue(''),
                                                      false, false, true),
            new SDK.RemoteObject.RemoteObjectProperty('prototype', runtimeModel.createRemoteObject({
              type: Protocol.Runtime.RemoteObjectType.Object,
              className: 'Object',
              description: 'Generator',
              objectId: 'generator-fn-proto' as Protocol.Runtime.RemoteObjectId,
              preview: {
                type: Protocol.Runtime.ObjectPreviewType.Object,
                description: 'Generator',
                overflow: false,
                properties: [],
              },
            }),
                                                      false, true, true),
          ],
          accessorProperties: [
            createAccessorProperty(runtimeModel, 'arguments', 'generator-arguments-getter'),
            createAccessorProperty(runtimeModel, 'caller', 'generator-caller-getter'),
          ],
          internalProperties: [
            createInternalProperty(runtimeModel, '[[FunctionLocation]]', {
              type: Protocol.Runtime.RemoteObjectType.Object,
              subtype: 'internal#location' as Protocol.Runtime.RemoteObjectSubtype,
              description: 'Object',
              value: {scriptId, lineNumber: 15, columnNumber: 18},
            }),
            createInternalProperty(runtimeModel, '[[IsGenerator]]', {
              type: Protocol.Runtime.RemoteObjectType.Boolean,
              value: true,
              description: 'true',
            }),
            createInternalProperty(runtimeModel, '[[Prototype]]', {
              type: Protocol.Runtime.RemoteObjectType.Object,
              className: 'GeneratorFunction',
              description: 'GeneratorFunction',
              objectId: 'generator-ctor-proto' as Protocol.Runtime.RemoteObjectId,
            }),
            createInternalProperty(runtimeModel, '[[Scopes]]', {
              type: Protocol.Runtime.RemoteObjectType.Object,
              subtype: 'internal#scopeList' as Protocol.Runtime.RemoteObjectSubtype,
              className: 'Array',
              description: 'Scopes[1]',
              objectId: 'generator-fn-scopes' as Protocol.Runtime.RemoteObjectId,
            }),
          ],
        },
    );
    sinon.stub(debuggerModel, 'functionDetailsPromise').withArgs(fnObject).resolves(null);

    const title = await ObjectUI.ObjectPropertiesSection.formatObjectAsFunction(fnObject, false, false);
    const section = await expandSection(fnObject, html`<span>${title}</span>`, linkifier);
    const lines = dumpTree(getRootTreeElement(section));
    assert.deepEqual(lines, [
      'ƒ* anonymous()',
      '    length: 0',
      '    name: ""',
      '    prototype: Generator\u00a0{}',
      '    arguments: (...)',
      '    caller: (...)',
      '    [[FunctionLocation]]: script.js:16',
      '    [[IsGenerator]]: true',
      '    [[Prototype]]: GeneratorFunction',
      '    [[Scopes]]: Scopes[1]',
    ]);
    sinon.assert.calledOnceWithMatch(linkifier.linkifyRawLocation, sinon.match.same(rawLocation), '', 'value');
    const getterButtons = getGetterButtons(section);
    assert.lengthOf(getterButtons, 2);
    for (const button of getterButtons) {
      assert.strictEqual(button.textContent, '(...)');
      assert.strictEqual(button.getAttribute('title'), 'Invoke property getter');
    }
  });
});

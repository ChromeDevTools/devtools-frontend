// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import type * as Protocol from '../../generated/protocol.js';
import * as HeapSnapshotModel from '../../models/heap_snapshot/heap_snapshot.js';
import {raf, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {createTarget} from '../../testing/EnvironmentHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import * as Components from '../../ui/legacy/components/utils/utils.js';
import * as UI from '../../ui/legacy/legacy.js';

import * as Profiler from './profiler.js';

const {DEFAULT_VIEW} = Profiler.HeapSnapshotGridNodes;

function createSnapshot(totalSize: number):
    sinon.SinonStubbedInstance<HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProxy> {
  const snapshot = sinon.createStubInstance(HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProxy);
  snapshot.staticData = new HeapSnapshotModel.HeapSnapshotModel.StaticData(10, 0, totalSize, 100);
  return snapshot;
}

function createDataDisplayDelegate(createLink: () => Element | null = () =>
                                       null): Profiler.ProfileHeader.DataDisplayDelegate {
  return {
    showProfile: () => null,
    showObject: () => {},
    linkifyObject: () => Promise.resolve(createLink()),
  };
}

function objectCellInput(overrides: Partial<Profiler.HeapSnapshotGridNodes.ObjectCellViewInput>):
    Profiler.HeapSnapshotGridNodes.ObjectCellViewInput {
  return {
    type: 'object',
    value: 'Foo',
    valueStyle: 'object',
    snapshotNodeId: 42,
    prefix: null,
    isCycledWithAncestor: false,
    isUnreachable: false,
    reachableFromWindow: false,
    detachedFromDOMTree: false,
    sourceLink: Promise.resolve(null),
    indent: 0,
    ...overrides,
  };
}

describe('HeapSnapshotGridNodes', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();

  describe('view', () => {
    function renderSingleCell(cell: Profiler.HeapSnapshotGridNodes.CellViewInput): HTMLTableCellElement {
      const table = document.createElement('table');
      const row = table.createTBody().insertRow();
      renderElementIntoDOM(table);
      DEFAULT_VIEW({cells: [cell]}, undefined, row);
      return row.cells[0];
    }

    it('renders a value cell with a percentage', () => {
      const target = renderSingleCell(
          {type: 'value', value: '1.5 kB', percent: '25 %', tooltip: '1,536 B', accessibleName: '1.5 kB, 25 %'});

      assert.deepEqual([...target.classList], ['numeric-column']);
      assert.strictEqual(target.getAttribute('aria-label'), '1.5 kB, 25 %');
      assert.isTrue(target.hasAttribute('jslog'));
      const container = target.querySelector<HTMLElement>('.profile-multiple-values');
      assert.exists(container);
      assert.strictEqual(container.getAttribute('aria-hidden'), 'true');
      const [value, percent] = container.querySelectorAll('span');
      assert.strictEqual(value.textContent, '1.5 kB');
      assert.strictEqual(value.title, '1,536 B');
      assert.strictEqual(percent.textContent, '25 %');
      assert.isTrue(percent.classList.contains('percent-column'));
    });

    it('renders a value cell without a percentage', () => {
      const target = renderSingleCell({type: 'value', value: '7', tooltip: undefined});

      assert.isNull(target.getAttribute('aria-label'));
      assert.isNull(target.querySelector('.profile-multiple-values'));
      const value = target.querySelector<HTMLElement>('div > span');
      assert.exists(value);
      assert.strictEqual(value.textContent, '7');
      assert.isFalse(value.hasAttribute('title'));
    });

    it('leaves the value cell empty if the snapshot has no total size', () => {
      const target = renderSingleCell({type: 'value', value: null});

      assert.deepEqual([...target.classList], ['numeric-column']);
      assert.strictEqual(target.textContent, '');
      assert.strictEqual(target.childElementCount, 0);
    });

    it('renders an object cell with a prefix and tags', () => {
      const target = renderSingleCell(objectCellInput({
        value: '"text"',
        prefix: {name: 'foo', nameClass: 'object-value-null', separator: '::'},
        reachableFromWindow: true,
        detachedFromDOMTree: true,
      }));

      assert.strictEqual(target.textContent, 'foo::"text"@42');
      const tags = [...target.querySelectorAll('devtools-icon')];
      assert.deepEqual(tags.map(tag => tag.getAttribute('title')),
                       ['User object reachable from window', 'Detached from DOM tree']);
    });

    it('renders an object cell without a prefix or tags', () => {
      const target = renderSingleCell(objectCellInput({}));

      assert.isNull(target.querySelector('devtools-icon'));
      assert.strictEqual(target.textContent, 'Foo@42');
    });

    it('shows an empty source link container until the source link resolves', async () => {
      const link = document.createElement('button');
      link.textContent = 'script.js:10';
      const {promise, resolve} = Promise.withResolvers<Element|null>();
      const target = renderSingleCell(objectCellInput({sourceLink: promise}));

      const pendingContainer = target.querySelector('.heap-object-source-link');
      assert.exists(pendingContainer);
      assert.strictEqual(pendingContainer.childElementCount, 0);

      resolve(link);
      await raf();

      const container = target.querySelector('.heap-object-source-link');
      assert.exists(container);
      assert.strictEqual(container.firstElementChild, link);
    });

    it('removes the source link container if there is no source link', async () => {
      const target = renderSingleCell(objectCellInput({sourceLink: Promise.resolve(null)}));
      await raf();

      assert.isNull(target.querySelector('.heap-object-source-link'));
    });

    it('renders a text cell with an objects count', () => {
      const target = renderSingleCell({
        type: 'text',
        columnId: 'object',
        text: 'Foo',
        numeric: false,
        disclosure: true,
        indent: 0,
        objectsCount: '3',
      });

      assert.deepEqual([...target.classList], ['object-column', 'disclosure']);
      assert.strictEqual(target.textContent, 'Foo×3');
      assert.strictEqual(target.querySelector('.objects-count')?.textContent, '×3');
    });

    it('renders a numeric text cell', () => {
      const target = renderSingleCell({
        type: 'text',
        columnId: 'countDelta',
        text: '+12',
        numeric: true,
        disclosure: false,
        indent: 0,
        objectsCount: null,
      });

      assert.deepEqual([...target.classList], ['countDelta-column', 'numeric-column']);
      assert.strictEqual(target.textContent, '+12');
      assert.isNull(target.querySelector('.objects-count'));
    });

    it('renders an allocation name cell without a script location', () => {
      const target = renderSingleCell({type: 'allocation-name', name: 'foo', scriptLocation: null, indent: 0});

      assert.strictEqual(target.textContent, 'foo');
      assert.isNull(target.querySelector('devtools-widget'));
    });

    it('renders the script location link before the allocation function name', async () => {
      const scriptLocation = {
        target: undefined,
        scriptId: '1' as Protocol.Runtime.ScriptId,
        sourceURL: Platform.DevToolsPath.urlString`https://example.com/script.js`,
        lineNumber: 9,
        options: {
          columnNumber: 4,
          className: 'profile-node-file',
        },
      };
      const target = renderSingleCell({
        type: 'allocation-name',
        name: 'foo',
        scriptLocation,
        indent: 0,
      });
      await UI.Widget.Widget.allUpdatesComplete;

      const widgetElement = target.firstElementChild;
      assert.strictEqual(widgetElement?.localName, 'devtools-widget');
      assert.strictEqual(target.childElementCount, 1);
      const linkWidget = UI.Widget.Widget.get(widgetElement!);
      assert.instanceOf(linkWidget, Components.Linkifier.ScriptLocationLink);
      assert.strictEqual(linkWidget.target, scriptLocation.target);
      assert.strictEqual(linkWidget.scriptId, scriptLocation.scriptId);
      assert.strictEqual(linkWidget.sourceURL, scriptLocation.sourceURL);
      assert.strictEqual(linkWidget.lineNumber, scriptLocation.lineNumber);
      assert.strictEqual(linkWidget.options, scriptLocation.options);
      const link = widgetElement?.querySelector('.devtools-link');
      assert.exists(link);
      assert.isTrue(link.classList.contains('profile-node-file'));
      assert.strictEqual(link.textContent, 'example.com/script.js:10');
      assert.strictEqual(target.textContent, 'example.com/script.js:10foo');
    });
  });

  describe('HeapSnapshotConstructorNode', () => {
    async function createNode(count: number): Promise<Profiler.HeapSnapshotGridNodes.HeapSnapshotConstructorNode> {
      const dataGrid =
          new Profiler.HeapSnapshotDataGrids.HeapSnapshotConstructorsDataGrid(null, createDataDisplayDelegate());
      const widget = dataGrid.asWidget();
      renderElementIntoDOM(widget);
      dataGrid.element.style.height = '150px';
      widget.element.style.height = '100%';
      dataGrid.snapshot = createSnapshot(2048);
      const node = new Profiler.HeapSnapshotGridNodes.HeapSnapshotConstructorNode(
          dataGrid, 'Foo', {count, distance: 2, self: 512, maxRet: 1024, name: 'Foo', idxs: []},
          new HeapSnapshotModel.HeapSnapshotModel.NodeFilter());
      node.populated = true;
      dataGrid.appendNode(dataGrid.rootNode(), node);
      await dataGrid.revealTreeNode([node]);
      return node;
    }

    it('renders the objects count after the constructor name', async () => {
      const node = await createNode(3);
      const row = node.element() as HTMLTableRowElement;
      const cell = row.cells[0];

      assert.isTrue(cell.classList.contains('object-column'));
      assert.strictEqual(cell.textContent, 'Foo×3');
      assert.strictEqual(cell.querySelector('.objects-count')?.textContent, '×3');
    });

    it('does not render the objects count for a single object', async () => {
      const node = await createNode(1);
      const row = node.element() as HTMLTableRowElement;
      const cell = row.cells[0];

      assert.strictEqual(cell.textContent, 'Foo');
      assert.isNull(cell.querySelector('.objects-count'));
    });

    it('renders the shallow size with its percentage and accessible name', async () => {
      const node = await createNode(3);
      const row = node.element() as HTMLTableRowElement;
      const shallowSizeIndex = node.dataGrid!.visibleColumnsArray.findIndex(col => col.id === 'shallowSize');
      const cell = row.cells[shallowSizeIndex];

      assert.deepEqual([...cell.classList], ['numeric-column']);
      assert.strictEqual(cell.querySelector('.percent-column')?.textContent, '25\xa0%');
      assert.match(cell.getAttribute('aria-label') ?? '', /, 25\xa0%$/);
      assert.strictEqual(node.cellAccessibleTextMap.get('shallowSize'), cell.getAttribute('aria-label'));
      assert.include(node.nodeAccessibleText, 'Constructor: Foo×3');
      assert.include(
          node.nodeAccessibleText,
          `Shallow size: ${cell.getAttribute('aria-label')}`,
      );
    });

    it('renders nested rows with leftPadding indentation and Level prefix in nodeAccessibleText', async () => {
      const parentNode = await createNode(2);
      const dataGrid = parentNode.dataGrid as Profiler.HeapSnapshotDataGrids.HeapSnapshotConstructorsDataGrid;
      parentNode.setHasChildren(true);
      parentNode.expand();
      const childNode = new Profiler.HeapSnapshotGridNodes.HeapSnapshotConstructorNode(
          dataGrid, 'Bar', {count: 1, distance: 3, self: 256, maxRet: 512, name: 'Bar', idxs: []},
          new HeapSnapshotModel.HeapSnapshotModel.NodeFilter());
      childNode.populated = true;
      dataGrid.appendNode(parentNode, childNode);
      await dataGrid.revealTreeNode([parentNode, childNode]);
      const childRow = childNode.element() as HTMLTableRowElement;
      const childCell = childRow.cells[0];

      assert.isAbove(childNode.leftPadding, 0);
      assert.strictEqual(childCell.style.paddingLeft, `${childNode.leftPadding}px`);
      assert.match(childNode.nodeAccessibleText, /^Level 2, Constructor: Bar/);
    });
  });

  describe('HeapSnapshotDiffNode', () => {
    function createNode(): Profiler.HeapSnapshotGridNodes.HeapSnapshotDiffNode {
      const dataGrid = new Profiler.HeapSnapshotDataGrids.HeapSnapshotDiffDataGrid(null, createDataDisplayDelegate());
      const diff = new HeapSnapshotModel.HeapSnapshotModel.Diff('Bar');
      diff.addedCount = 2;
      diff.removedCount = 5;
      diff.countDelta = -3;
      diff.addedSize = 100;
      diff.removedSize = 40;
      diff.sizeDelta = 60;
      const node = new Profiler.HeapSnapshotGridNodes.HeapSnapshotDiffNode(dataGrid, 'Bar', diff);
      dataGrid.rootNode().appendChild(node);
      return node;
    }

    it('marks the count and size cells as numeric', () => {
      const node = createNode();
      const row = node.element() as HTMLTableRowElement;
      const columns = node.dataGrid!.visibleColumnsArray;

      for (const columnId of ['addedCount', 'removedCount', 'countDelta', 'addedSize', 'removedSize', 'sizeDelta']) {
        const index = columns.findIndex(col => col.id === columnId);
        assert.isAtLeast(index, 0, `expected column ${columnId}`);
        const cell = row.cells[index];
        assert.isTrue(cell.classList.contains(`${columnId}-column`), columnId);
        assert.isTrue(cell.classList.contains('numeric-column'), columnId);
      }

      const countDeltaIndex = columns.findIndex(col => col.id === 'countDelta');
      assert.strictEqual(row.cells[countDeltaIndex].textContent, '\u22123');
      const sizeDeltaIndex = columns.findIndex(col => col.id === 'sizeDelta');
      assert.strictEqual(row.cells[sizeDeltaIndex].textContent, '+60\xA0B');
    });

    it('does not mark the constructor cell as numeric', () => {
      const node = createNode();
      const row = node.element() as HTMLTableRowElement;
      const objectIndex = node.dataGrid!.visibleColumnsArray.findIndex(col => col.id === 'object');
      const cell = row.cells[objectIndex];

      assert.isFalse(cell.classList.contains('numeric-column'));
      assert.strictEqual(cell.textContent, 'Bar');
    });
  });

  describe('HeapSnapshotRetainingObjectNode', () => {
    function createNode(link: Element|null,
                        distance: number): Profiler.HeapSnapshotGridNodes.HeapSnapshotRetainingObjectNode {
      const dataGrid = new Profiler.HeapSnapshotDataGrids.HeapSnapshotContainmentDataGrid(
          null, createDataDisplayDelegate(() => link), 'Retainers');
      const snapshot = createSnapshot(2048);
      const provider = sinon.createStubInstance(HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProviderProxy);
      provider.isEmpty.resolves(true);
      snapshot.createRetainingEdgesProvider.returns(provider);
      dataGrid.snapshot = snapshot;
      const node = new HeapSnapshotModel.HeapSnapshotModel.Node(42, 'Foo', distance, 7, 1024, 512, 'object');
      const edge = new HeapSnapshotModel.HeapSnapshotModel.Edge('foo', node, 'property', 3);
      const gridNode =
          new Profiler.HeapSnapshotGridNodes.HeapSnapshotRetainingObjectNode(dataGrid, snapshot, edge, null);
      dataGrid.rootNode().appendChild(gridNode);
      return gridNode;
    }

    it('renders the retaining edge and the source link', async () => {
      const link = document.createElement('button');
      const node = createNode(link, 2);
      const row = node.element() as HTMLTableRowElement;
      renderElementIntoDOM(row);
      const cell = row.cells[0];
      await raf();

      const div = cell.querySelector<HTMLElement>('div.source-code');
      assert.exists(div);
      assert.isFalse(div.classList.contains('unreachable-ancestor-node'));
      assert.strictEqual(div.querySelector('.property-name.name')?.textContent, 'foo');
      assert.strictEqual(div.querySelector('.grayed')?.textContent, 'in');
      assert.strictEqual(div.querySelector('.object-value-id')?.textContent, '@42');
      assert.strictEqual(cell.querySelector('.heap-object-source-link')?.firstElementChild, link);
      assert.strictEqual(node.linkElement, link);
      assert.strictEqual(link.getAttribute('tabindex'), '0');
    });

    it('marks unreachable retainers', async () => {
      const node = createNode(null, HeapSnapshotModel.HeapSnapshotModel.baseUnreachableDistance);
      const row = node.element() as HTMLTableRowElement;
      renderElementIntoDOM(row);
      const cell = row.cells[0];
      await raf();

      const div = cell.querySelector<HTMLElement>('div.source-code');
      assert.exists(div);
      assert.isTrue(div.classList.contains('unreachable-ancestor-node'));
      assert.isNull(cell.querySelector('.heap-object-source-link'));
      assert.isUndefined(node.linkElement);
    });
  });

  describe('AllocationGridNode', () => {
    function createNode(scriptId: number, heapProfilerModel: SDK.HeapProfilerModel.HeapProfilerModel|null = null):
        Profiler.HeapSnapshotGridNodes.AllocationGridNode {
      const dataGrid =
          new Profiler.HeapSnapshotDataGrids.AllocationDataGrid(heapProfilerModel, createDataDisplayDelegate());
      dataGrid.snapshot = createSnapshot(2048);
      const allocationNode = new HeapSnapshotModel.HeapSnapshotModel.SerializedAllocationNode(
          1, 'allocFoo', 'https://example.com/app.js', scriptId, 10, 5, 3, 512, 2, 256, false);
      const node = new Profiler.HeapSnapshotGridNodes.AllocationGridNode(dataGrid, allocationNode);
      dataGrid.rootNode().appendChild(node);
      return node;
    }

    it('produces an allocation-name cell with 0-based line and column when scriptId is present', () => {
      const target = createTarget();
      const heapProfilerModel = target.model(SDK.HeapProfilerModel.HeapProfilerModel);
      assert.exists(heapProfilerModel);
      const node = createNode(7, heapProfilerModel);

      assert.deepEqual(node.cellViewInput('name'), {
        type: 'allocation-name',
        name: 'allocFoo',
        scriptLocation: {
          target,
          scriptId: '7' as Protocol.Runtime.ScriptId,
          sourceURL: Platform.DevToolsPath.urlString`https://example.com/app.js`,
          lineNumber: 9,
          options: {
            columnNumber: 4,
            className: 'profile-node-file',
          },
        },
        indent: node.leftPadding,
      });
    });

    it('omits scriptLocation when scriptId is 0', () => {
      const node = createNode(0);

      assert.deepEqual(node.cellViewInput('name'), {
        type: 'allocation-name',
        name: 'allocFoo',
        scriptLocation: null,
        indent: node.leftPadding,
      });
    });

    it('produces a value cell for non-name columns', () => {
      const node = createNode(0);

      assert.deepEqual(node.cellViewInput('size'), {
        type: 'value',
        value: '512\xA0B',
        tooltip: undefined,
      });
    });
  });
});

// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import * as HeapSnapshotModel from '../../models/heap_snapshot/heap_snapshot.js';
import {raf, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {registerTestTeardown} from '../../testing/TestTeardown.js';
import * as UI from '../../ui/legacy/legacy.js';

import * as Profiler from './profiler.js';

function createDataDisplayDelegate(): Profiler.ProfileHeader.DataDisplayDelegate {
  return {
    showProfile: () => null,
    showObject: () => {},
    linkifyObject: () => Promise.resolve(null),
  };
}

function renderDataGrid<T extends Profiler.HeapSnapshotDataGrids.HeapSnapshotViewportDataGrid>(dataGrid: T,
                                                                                               height = '150px'): T {
  const widget = dataGrid.asWidget();
  renderElementIntoDOM(widget);
  dataGrid.element.style.width = '100%';
  dataGrid.element.style.height = height;
  widget.element.style.width = '100%';
  widget.element.style.height = '100%';
  return dataGrid;
}

interface SnapshotGraphBuilder {
  addNode: (typeName: string, name: string, id: number, selfSize: number) => number;
  addEdge: (fromOrdinal: number, typeName: string, nameOrIndex: string|number, toOrdinal: number) => void;
}

function buildSnapshotJson(populate: (graph: SnapshotGraphBuilder) => void): string {
  const nodeTypes = [
    'hidden',
    'array',
    'string',
    'object',
    'code',
    'closure',
    'regexp',
    'number',
    'native',
    'synthetic',
    'bigint',
  ];
  const edgeTypes = ['context', 'element', 'property', 'internal', 'hidden', 'shortcut', 'weak'];
  const nodeFieldCount = 7;

  const strings = [''];
  const stringIds = new Map<string, number>([['', 0]]);
  const stringIndex = (value: string): number => {
    const existing = stringIds.get(value);
    if (existing !== undefined) {
      return existing;
    }
    const index = strings.length;
    strings.push(value);
    stringIds.set(value, index);
    return index;
  };

  interface SpecEdge {
    type: number;
    nameOrIndex: number;
    toOrdinal: number;
  }
  interface SpecNode {
    type: number;
    name: number;
    id: number;
    selfSize: number;
    edges: SpecEdge[];
  }
  const specNodes: SpecNode[] = [];
  const addNode = (typeName: string, name: string, id: number, selfSize: number): number => {
    const ordinal = specNodes.length;
    specNodes.push({
      type: nodeTypes.indexOf(typeName),
      name: stringIndex(name),
      id,
      selfSize,
      edges: [],
    });
    return ordinal;
  };
  const addEdge = (fromOrdinal: number, typeName: string, nameOrIndex: string|number, toOrdinal: number): void => {
    specNodes[fromOrdinal].edges.push({
      type: edgeTypes.indexOf(typeName),
      nameOrIndex: typeof nameOrIndex === 'string' ? stringIndex(nameOrIndex) : nameOrIndex,
      toOrdinal,
    });
  };

  populate({addNode, addEdge});

  const nodes: number[] = [];
  const edges: number[] = [];
  for (const node of specNodes) {
    nodes.push(node.type, node.name, node.id, node.selfSize, 0, 0, node.edges.length);
    for (const edge of node.edges) {
      edges.push(edge.type, edge.nameOrIndex, edge.toOrdinal * nodeFieldCount);
    }
  }

  return JSON.stringify({
    snapshot: {
      meta: {
        node_fields: ['type', 'name', 'id', 'self_size', 'retained_size', 'dominator', 'edge_count'],
        node_types: [nodeTypes, 'string', 'number', 'number', 'number', 'number', 'number'],
        edge_fields: ['type', 'name_or_index', 'to_node'],
        edge_types: [edgeTypes, 'string_or_number', 'node'],
      },
      node_count: specNodes.length,
      edge_count: edges.length / 3,
      extra_native_bytes: 0,
    },
    nodes,
    edges,
    locations: [],
    strings,
  });
}

describe('HeapSnapshotViewportDataGrid', () => {
  setupLocaleHooks();

  function createDataGrid(): Profiler.HeapSnapshotDataGrids.HeapSnapshotConstructorsDataGrid {
    return renderDataGrid(
        new Profiler.HeapSnapshotDataGrids.HeapSnapshotConstructorsDataGrid(null, createDataDisplayDelegate()),
    );
  }

  it('attaches node to grid in revealTreeNode when within viewport', async () => {
    const dataGrid = createDataGrid();
    const rootNode = dataGrid.rootNode();
    const node1 = new Profiler.HeapSnapshotGridNodes.HeapSnapshotGridNode(dataGrid, true);
    node1.populated = true;
    const node2 = new Profiler.HeapSnapshotGridNodes.HeapSnapshotGridNode(dataGrid, false);

    dataGrid.appendNode(rootNode, node1);
    node1.expand();
    dataGrid.appendNode(node1, node2);

    assert.isNull(node2.dataGrid);

    const resultNode = await dataGrid.revealTreeNode([node1, node2]);

    assert.strictEqual(resultNode, node2);
    assert.strictEqual(resultNode.dataGrid, dataGrid);
  });

  it('attaches node to grid in revealTreeNode when scrolling is required', async () => {
    const dataGrid = createDataGrid();
    const rootNode = dataGrid.rootNode();
    const node1 = new Profiler.HeapSnapshotGridNodes.HeapSnapshotGridNode(dataGrid, true);
    node1.populated = true;

    dataGrid.appendNode(rootNode, node1);
    node1.expand();

    const children: Profiler.HeapSnapshotGridNodes.HeapSnapshotGridNode[] = [];
    for (let i = 0; i < 50; i++) {
      const child = new Profiler.HeapSnapshotGridNodes.HeapSnapshotGridNode(dataGrid, false);
      dataGrid.appendNode(node1, child);
      children.push(child);
    }

    const targetNode = children[49];
    assert.isNull(targetNode.dataGrid);

    const resultNode = await dataGrid.revealTreeNode([node1, targetNode]);

    assert.strictEqual(resultNode, targetNode);
    assert.strictEqual(resultNode.dataGrid, dataGrid);
  });
});

describe('HeapSnapshotDiffDataGrid', () => {
  setupLocaleHooks();

  // Mirrors http/tests/devtools/profiler/heap-snapshot-comparison-dom-groups-change.js:
  // native nodes @20, @30, @40 in the base snapshot vs @20, @30 retained, @40 deleted,
  // and @5, @15, @25, @35 added (below the base max id 40).
  const baseSnapshotData = {
    snapshot: {
      meta: {
        node_fields: ['type', 'name', 'id', 'self_size', 'retained_size', 'dominator', 'edge_count'],
        node_types: [['hidden', 'object', 'native'], '', '', '', '', '', ''],
        edge_fields: ['type', 'name_or_index', 'to_node'],
        edge_types: [['shortcut'], '', ''],
      },
      node_count: 4,
      edge_count: 3,
    },
    nodes: [
      0, 0, 1, 0, 21, 0, 3, 2, 1, 20, 7, 7, 0, 0, 2, 1, 30, 7, 7, 0, 0, 2, 1, 40, 7, 7, 0, 0,
    ],
    edges: [0, 0, 7, 0, 1, 14, 0, 2, 21],
    strings: ['', 'A'],
  };

  const targetSnapshotData = {
    snapshot: {
      meta: {
        node_fields: ['type', 'name', 'id', 'self_size', 'retained_size', 'dominator', 'edge_count'],
        node_types: [['hidden', 'object', 'native'], '', '', '', '', '', ''],
        edge_fields: ['type', 'name_or_index', 'to_node'],
        edge_types: [['shortcut'], '', ''],
      },
      node_count: 7,
      edge_count: 6,
    },
    nodes: [
      0, 0, 1, 0, 42, 0,  6, 2, 1, 20, 7, 7, 0,  0, 2, 1, 30, 7, 7, 0,  0, 2, 1, 5, 7,
      7, 0, 0, 2, 1,  15, 7, 7, 0, 0,  2, 1, 25, 7, 7, 0, 0,  2, 1, 35, 7, 7, 0, 0,
    ],
    edges: [0, 1, 7, 0, 2, 14, 0, 3, 21, 0, 4, 28, 0, 5, 35, 0, 6, 42],
    strings: ['', 'A'],
  };

  async function loadSnapshot(
      uid: number, snapshotData: object|string): Promise<HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProxy> {
    const worker =
        new HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotWorkerProxy(() => {}, new Common.Console.Console());
    registerTestTeardown(() => {
      worker.dispose();
    });
    const {promise, resolve} = Promise.withResolvers<HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProxy>();
    const loader = worker.createLoader(uid, resolve);
    await loader.write(typeof snapshotData === 'string' ? snapshotData : JSON.stringify(snapshotData));
    await loader.close();
    return await promise;
  }

  it('expands diff row to show deleted and added native nodes when added ids are below base max id', async () => {
    const baseSnapshot = await loadSnapshot(1, baseSnapshotData);
    const snapshot = await loadSnapshot(2, targetSnapshotData);

    const dataGrid = renderDataGrid(
        new Profiler.HeapSnapshotDataGrids.HeapSnapshotDiffDataGrid(null, createDataDisplayDelegate()),
        '300px',
    );
    registerTestTeardown(() => {
      dataGrid.disposeAllNodes();
    });

    const sortingComplete =
        dataGrid.once(Profiler.HeapSnapshotDataGrids.HeapSnapshotSortableDataGridEvents.SortingComplete);
    await dataGrid.setDataSource(snapshot, 0);
    dataGrid.setBaseDataSource(baseSnapshot);
    await sortingComplete;

    const topLevelNodes = dataGrid.topLevelNodes();
    assert.lengthOf(topLevelNodes, 1);
    const diffNode = topLevelNodes[0];
    assert.instanceOf(diffNode, Profiler.HeapSnapshotGridNodes.HeapSnapshotDiffNode);
    assert.strictEqual(diffNode.name, 'A');
    assert.deepEqual(
        {
          addedCount: diffNode.addedCount,
          removedCount: diffNode.removedCount,
          countDelta: diffNode.countDelta,
          addedSize: diffNode.addedSize,
          removedSize: diffNode.removedSize,
          sizeDelta: diffNode.sizeDelta,
        },
        {
          addedCount: 4,
          removedCount: 1,
          countDelta: 3,
          addedSize: 28,
          removedSize: 7,
          sizeDelta: 21,
        },
    );

    const columnTexts = (node: Profiler.HeapSnapshotGridNodes.HeapSnapshotGridNode): string[] => {
      const row = node.element() as HTMLTableRowElement;
      return [...row.cells].filter(cell => !cell.classList.contains('corner')).map(cell => cell.textContent ?? '');
    };
    assert.deepEqual(columnTexts(diffNode), ['A', '4', '1', '+3', '28\xA0B', '7\xA0B', '+21\xA0B']);

    const populateComplete = diffNode.once(Profiler.HeapSnapshotGridNodes.HeapSnapshotGridNode.Events.PopulateComplete);
    diffNode.expand();
    await populateComplete;

    const children = diffNode.allChildren();
    assert.lengthOf(children, 5);
    const instanceChildren: Profiler.HeapSnapshotGridNodes.HeapSnapshotInstanceNode[] = [];
    for (const child of children) {
      assert.instanceOf(child, Profiler.HeapSnapshotGridNodes.HeapSnapshotInstanceNode);
      instanceChildren.push(child);
    }
    // Drain pending constructor updateHasChildren() worker RPCs before teardown.
    await Promise.all(instanceChildren.map(child => child.updateHasChildren()));
    await raf();

    const addedIds = instanceChildren.filter(child => !child.isDeletedNode).map(child => child.snapshotNodeId);
    const deletedIds = instanceChildren.filter(child => child.isDeletedNode).map(child => child.snapshotNodeId);
    assert.deepEqual(addedIds, [5, 15, 25, 35]);
    assert.deepEqual(deletedIds, [40]);

    assert.lengthOf(diffNode.children, 5);
    assert.deepEqual(
        diffNode.children.map(child => columnTexts(child as Profiler.HeapSnapshotGridNodes.HeapSnapshotGridNode)),
        [
          ['A@5', '\u2022', '', '', '0.0\xA0kB', '', ''],
          ['A@15', '\u2022', '', '', '0.0\xA0kB', '', ''],
          ['A@25', '\u2022', '', '', '0.0\xA0kB', '', ''],
          ['A@35', '\u2022', '', '', '0.0\xA0kB', '', ''],
          ['A@40', '', '\u2022', '', '', '0.0\xA0kB', ''],
        ],
    );
  });

  function createComparisonSnapshotJson(instanceCount: number, firstId: number): string {
    return buildSnapshotJson(({addNode, addEdge}) => {
      // Root -> (GC roots) -> Window -> instanceCount * (B -> A with self edge A.a -> A).
      const root = addNode('synthetic', '', 1, 0);
      const gcRoots = addNode('synthetic', '(GC roots)', 2, 0);
      const win = addNode('object', 'Window', 3, 0);
      addEdge(root, 'internal', '(GC roots)', gcRoots);
      addEdge(gcRoots, 'element', 0, win);

      for (let i = 0; i < instanceCount; ++i) {
        const nodeB = addNode('object', 'B', firstId + i * 2, 32);
        const nodeA = addNode('object', 'A', firstId + i * 2 + 1, 16);
        addEdge(win, 'element', i, nodeB);
        addEdge(nodeB, 'property', 'a', nodeA);
        addEdge(nodeA, 'property', 'a', nodeA);
      }
    });
  }

  it('expands all remaining added and deleted nodes when clicking Show all', async () => {
    const baseSnapshot = await loadSnapshot(10, createComparisonSnapshotJson(55, 100));
    const targetSnapshot = await loadSnapshot(20, createComparisonSnapshotJson(60, 220));

    const dataGrid = renderDataGrid(
        new Profiler.HeapSnapshotDataGrids.HeapSnapshotDiffDataGrid(null, createDataDisplayDelegate()),
        '3500px',
    );
    registerTestTeardown(() => dataGrid.disposeAllNodes());

    const sortingComplete =
        dataGrid.once(Profiler.HeapSnapshotDataGrids.HeapSnapshotSortableDataGridEvents.SortingComplete);
    await dataGrid.setDataSource(targetSnapshot, 0);
    dataGrid.setBaseDataSource(baseSnapshot);
    await sortingComplete;

    const diffNode = dataGrid.topLevelNodes().find(
        (node): node is Profiler.HeapSnapshotGridNodes.HeapSnapshotDiffNode =>
            node instanceof Profiler.HeapSnapshotGridNodes.HeapSnapshotDiffNode && node.name === 'A',
    );
    assert.isOk(diffNode);
    assert.strictEqual(diffNode.addedCount, 60);
    assert.strictEqual(diffNode.removedCount, 55);
    assert.strictEqual(dataGrid.defaultPopulateCount(), 50);

    const initialPopulate = diffNode.once(Profiler.HeapSnapshotGridNodes.HeapSnapshotGridNode.Events.PopulateComplete);
    diffNode.expand();
    await initialPopulate;

    assert.lengthOf(diffNode.allChildren(), 51);
    const initialInstances = diffNode.allChildren().slice(0, 50);
    for (const child of initialInstances) {
      assert.instanceOf(child, Profiler.HeapSnapshotGridNodes.HeapSnapshotInstanceNode);
      assert.isFalse(child.isDeletedNode);
    }

    const showMoreNode = diffNode.allChildren()[50];
    assert.instanceOf(showMoreNode, Profiler.ShowMoreDataGridNode.ShowMoreDataGridNode);
    const buttons = [...showMoreNode.element().querySelectorAll<HTMLElement>('devtools-button')];
    assert.deepEqual(buttons.map(button => button.textContent?.trim()),
                     ['Show 50 before', 'Show all 65', 'Show 50 after']);
    assert.deepEqual(buttons.map(button => button.hidden), [false, false, false]);

    const expandAllPopulate =
        diffNode.once(Profiler.HeapSnapshotGridNodes.HeapSnapshotGridNode.Events.PopulateComplete);
    buttons[1].click();
    await expandAllPopulate;

    const remainingButtonsNode = diffNode.allChildren().find(
        child => child instanceof Profiler.ShowMoreDataGridNode.ShowMoreDataGridNode,
    );
    assert.isUndefined(remainingButtonsNode);
    assert.lengthOf(diffNode.allChildren(), 115);
    assert.lengthOf(diffNode.children, 115);

    const expandedInstances = diffNode.children.map(child => {
      assert.instanceOf(child, Profiler.HeapSnapshotGridNodes.HeapSnapshotInstanceNode);
      return child;
    });
    const addedNodes = expandedInstances.filter(node => !node.isDeletedNode);
    const removedNodes = expandedInstances.filter(node => node.isDeletedNode);
    assert.lengthOf(addedNodes, 60);
    assert.lengthOf(removedNodes, 55);
    assert.deepEqual(
        addedNodes.map(node => node.snapshotNodeId ?? -1).sort((a, b) => a - b),
        Array.from({length: 60}, (_, i) => 221 + i * 2),
    );
    assert.deepEqual(
        removedNodes.map(node => node.snapshotNodeId ?? -1).sort((a, b) => a - b),
        Array.from({length: 55}, (_, i) => 101 + i * 2),
    );

    const rowsTexts = expandedInstances.map(
        child => Array.from(child.element().querySelectorAll('td'), cell => cell.textContent?.trim() ?? ''),
    );
    assert.lengthOf(rowsTexts.filter(cols => cols[1] === '\u2022' && cols[2] === ''), 60);
    assert.lengthOf(rowsTexts.filter(cols => cols[1] === '' && cols[2] === '\u2022'), 55);

    await Promise.all(expandedInstances.map(child => child.updateHasChildren()));
    await raf();
  });
});

describe('HeapSnapshotConstructorsDataGrid', () => {
  setupLocaleHooks();

  const workerProxies: HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotWorkerProxy[] = [];

  afterEach(() => {
    while (workerProxies.length) {
      workerProxies.pop()?.dispose();
    }
  });

  function createSummarySnapshotJson(): string {
    return buildSnapshotJson(({addNode, addEdge}) => {
      // Build a connected object graph with distinct distance, shallow, and retained orderings.
      const root = addNode('synthetic', 'root', 1, 0);
      const gcRoots = addNode('synthetic', '(GC roots)', 2, 0);
      const win = addNode('object', 'Window', 3, 2000);
      const gamma = [4, 5, 6].map(id => addNode('object', 'Gamma', id, 1000));
      const alpha = [7, 8].map(id => addNode('object', 'Alpha', id, 2500));
      const beta = [9, 10, 11, 12, 13].map(id => addNode('object', 'Beta', id, 800));
      const delta = [14, 15, 16, 17].map(id => addNode('object', 'Delta', id, 1500));

      addEdge(root, 'element', 0, gcRoots);
      addEdge(root, 'shortcut', 'window', win);
      addEdge(gcRoots, 'element', 0, win);

      gamma.forEach((g, i) => addEdge(win, 'property', `g${i}`, g));
      // Two Gamma instances reference Alpha and two reference Delta, so Window dominates both.
      alpha.forEach((a, i) => {
        addEdge(gamma[0], 'property', `a${i}`, a);
        addEdge(gamma[1], 'property', `a${i}`, a);
      });
      beta.forEach((b, i) => addEdge(alpha[0], 'property', `b${i}`, b));
      delta.forEach((d, i) => {
        addEdge(gamma[1], 'property', `d${i}`, d);
        addEdge(gamma[2], 'property', `d${i}`, d);
      });
    });
  }

  function createInstanceSortingSnapshotJson(): string {
    return buildSnapshotJson(({addNode, addEdge}) => {
      const root = addNode('synthetic', 'root', 1, 0);
      const gcRoots = addNode('synthetic', '(GC roots)', 2, 0);
      const win = addNode('object', 'Window', 3, 2000);

      addEdge(root, 'element', 0, gcRoots);
      addEdge(root, 'shortcut', 'window', win);
      addEdge(gcRoots, 'element', 0, win);

      // Ten B instances inserted out of ID order, including shallowSize (103, 107) and
      // retainedSize (102, 110) ties so ascending ID tie-breakers are exercised against array order.
      const instances = [
        {id: 108, self: 500, aSelf: 600, distance: 2},
        {id: 110, self: 600, aSelf: 900, distance: 3},
        {id: 105, self: 100, aSelf: 1900, distance: 2},
        {id: 107, self: 300, aSelf: 1500, distance: 2},
        {id: 109, self: 400, aSelf: 200, distance: 3},
        {id: 101, self: 700, aSelf: 200, distance: 2},
        {id: 103, self: 300, aSelf: 400, distance: 2},
        {id: 104, self: 900, aSelf: 100, distance: 2},
        {id: 102, self: 200, aSelf: 1300, distance: 2},
        {id: 106, self: 800, aSelf: 800, distance: 2},
      ];

      let nextAId = 201;
      instances.forEach((spec, index) => {
        const nodeB = addNode('object', 'B', spec.id, spec.self);
        if (spec.distance === 2) {
          addEdge(win, 'element', index, nodeB);
        } else {
          const holder = addNode('object', 'A', nextAId++, 100);
          addEdge(win, 'element', index, holder);
          addEdge(holder, 'property', 'b', nodeB);
        }
        const nodeA = addNode('object', 'A', nextAId++, spec.aSelf);
        addEdge(nodeB, 'property', 'a', nodeA);
        addEdge(nodeA, 'property', 'a', nodeA);
      });
    });
  }

  function createWindowFieldsSortingSnapshotJson(): string {
    return buildSnapshotJson(({addNode, addEdge}) => {
      const root = addNode('object', 'root', 1, 0);
      const gcRoots = addNode('synthetic', '(GC roots)', 3, 0);
      const win = addNode('object', 'Window', 5, 20);

      addEdge(root, 'element', 0, gcRoots);
      addEdge(root, 'shortcut', 1, win);
      addEdge(gcRoots, 'element', 0, win);

      // Fixed node sizes including a shallowSize tie on B@11 and B@31 (both 18 B)
      // so ascending edge-name tie-breaking is exercised in both directions, plus
      // direct root shortcuts to B@15 and B@35 so distance sorting mixes 1 and 2.
      const fields = [
        {id: 7, self: 4, aId: 9, aSelf: 6, shortcutFromRoot: false},
        {id: 11, self: 18, aId: 13, aSelf: 38, shortcutFromRoot: false},
        {id: 15, self: 9, aId: 17, aSelf: 23, shortcutFromRoot: true},
        {id: 19, self: 13, aId: 21, aSelf: 48, shortcutFromRoot: false},
        {id: 23, self: 20, aId: 25, aSelf: 16, shortcutFromRoot: false},
        {id: 27, self: 17, aId: 29, aSelf: 9, shortcutFromRoot: false},
        {id: 31, self: 18, aId: 33, aSelf: 24, shortcutFromRoot: false},
        {id: 35, self: 12, aId: 37, aSelf: 27, shortcutFromRoot: true},
        {id: 39, self: 7, aId: 41, aSelf: 45, shortcutFromRoot: false},
        {id: 43, self: 19, aId: 45, aSelf: 25, shortcutFromRoot: false},
      ];

      let nextRootEdge = 2;
      fields.forEach((spec, index) => {
        const nodeB = addNode('object', 'B', spec.id, spec.self);
        const nodeA = addNode('object', 'A', spec.aId, spec.aSelf);
        if (spec.shortcutFromRoot) {
          addEdge(root, 'shortcut', nextRootEdge++, nodeB);
        }
        addEdge(win, 'element', index, nodeB);
        addEdge(nodeB, 'property', 'a', nodeA);
        addEdge(nodeA, 'property', 'a', nodeA);
      });
    });
  }

  function createExpandCollapseSnapshotJson(): string {
    return buildSnapshotJson(({addNode, addEdge}) => {
      const root = addNode('synthetic', 'root', 1, 0);
      const gcRoots = addNode('synthetic', '(GC roots)', 2, 0);
      const win = addNode('object', 'Window', 3, 20);

      addEdge(root, 'element', 0, gcRoots);
      addEdge(root, 'shortcut', 'window', win);
      addEdge(gcRoots, 'element', 0, win);

      // Exceed defaultPopulateCount() (100) so expansion creates 100 instances plus ShowMoreDataGridNode.
      const instanceCount = 105;
      let nextId = 4;
      for (let i = 0; i < instanceCount; i++) {
        const nodeB = addNode('object', 'B', nextId++, 16);
        addEdge(win, 'element', i, nodeB);
        const nodeA = addNode('object', 'A', nextId++, 32);
        addEdge(nodeB, 'property', 'a', nodeA);
        addEdge(nodeA, 'property', 'a', nodeA);
      }
    });
  }

  async function createMountedSummaryGrid(snapshotJson = createSummarySnapshotJson(), height = 400): Promise<{
    dataGrid: Profiler.HeapSnapshotDataGrids.HeapSnapshotConstructorsDataGrid,
    populate: () => Promise<void>,
    snapshot: HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProxy,
  }> {
    const dataDisplayDelegate: Profiler.ProfileHeader.DataDisplayDelegate = {
      showProfile: () => null,
      showObject: () => {},
      linkifyObject: () => Promise.resolve(null),
    };

    const dataGrid = new Profiler.HeapSnapshotDataGrids.HeapSnapshotConstructorsDataGrid(null, dataDisplayDelegate);
    dataGrid.setNameFilter(new UI.Toolbar.ToolbarFilter());
    renderElementIntoDOM(dataGrid.asWidget(), {width: 600, height});

    const {promise, resolve, reject} = Promise.withResolvers<HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProxy>();
    const workerProxy = new HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotWorkerProxy(
        (eventName, data) => {
          if (eventName === HeapSnapshotModel.HeapSnapshotModel.HeapSnapshotProgressEvent.BrokenSnapshot) {
            reject(new Error(`Broken synthetic snapshot: ${data}`));
          }
        },
        new Common.Console.Console(),
    );
    workerProxies.push(workerProxy);

    const loader = workerProxy.createLoader(1, resolve);
    await loader.write(snapshotJson);
    await loader.close();
    const snapshot = await promise;

    const populate = async () => {
      const sortingComplete =
          dataGrid.once(Profiler.HeapSnapshotDataGrids.HeapSnapshotSortableDataGridEvents.SortingComplete);
      await dataGrid.setDataSource(snapshot, -1);
      await sortingComplete;
    };

    return {dataGrid, populate, snapshot};
  }

  type SummaryColumnId = 'object'|'distance'|'shallowSize'|'retainedSize';
  type SortStep = [
    columnId: SummaryColumnId,
    ascending: boolean,
    expectedRows: Array<string|[string, string]>,
  ];

  function getRenderedRows(dataGrid: Profiler.HeapSnapshotDataGrids.HeapSnapshotConstructorsDataGrid): Array<{
    object: string,
    distance: string,
    shallowSize: string,
    retainedSize: string,
  }> {
    const rows = Array.from(dataGrid.dataTableBody.querySelectorAll('tr.data-grid-data-grid-node'));
    return rows.map(row => {
      const cells = row.querySelectorAll('td');
      return {
        object: cells[0]?.textContent?.trim() ?? '',
        distance: cells[1]?.textContent?.trim() ?? '',
        shallowSize: cells[2]?.querySelector('span')?.textContent?.trim() ?? '',
        retainedSize: cells[3]?.querySelector('span')?.textContent?.trim() ?? '',
      };
    });
  }

  function clickColumnHeader(
      dataGrid: Profiler.HeapSnapshotDataGrids.HeapSnapshotConstructorsDataGrid,
      columnId: SummaryColumnId,
      ): void {
    const header = dataGrid.headerTableHeader(columnId);
    assert.instanceOf(header, HTMLElement);
    header.click();
  }

  function assertSortState(
      dataGrid: Profiler.HeapSnapshotDataGrids.HeapSnapshotConstructorsDataGrid,
      columnId: SummaryColumnId,
      ascending: boolean,
      expectedRows: Array<string|[string, string]>,
      rows = getRenderedRows(dataGrid),
      ): void {
    assert.strictEqual(dataGrid.sortColumnId(), columnId);
    assert.strictEqual(dataGrid.isSortOrderAscending(), ascending);
    assert.isTrue(
        dataGrid.headerTableHeader(columnId)?.classList.contains(ascending ? 'sort-ascending' : 'sort-descending'),
    );
    assert.deepEqual(
        rows.map(row => columnId === 'object' ? row.object : [row.object, row[columnId]]),
        expectedRows,
    );
  }

  it('sorts Summary columns in ascending and descending order via column header clicks', async () => {
    const {dataGrid, populate} = await createMountedSummaryGrid();
    await populate();

    const columnIds: SummaryColumnId[] = ['object', 'distance', 'shallowSize', 'retainedSize'];
    for (const columnId of columnIds) {
      assert.exists(dataGrid.headerTableHeader(columnId), `Expected header for ${columnId}`);
    }

    assertSortState(dataGrid, 'retainedSize', false, [
      ['Window', '20.0\xA0kB'],
      ['Alpha×2', '9.0\xA0kB'],
      ['Delta×4', '6.0\xA0kB'],
      ['Beta×5', '4.0\xA0kB'],
      ['Gamma×3', '3.0\xA0kB'],
    ]);

    const sortCases: SortStep[] = [
      ['object', true, ['Alpha×2', 'Beta×5', 'Delta×4', 'Gamma×3', 'Window']],
      ['object', false, ['Window', 'Gamma×3', 'Delta×4', 'Beta×5', 'Alpha×2']],
      ['distance', true, [['Window', '1'], ['Gamma×3', '2'], ['Alpha×2', '3'], ['Delta×4', '3'], ['Beta×5', '4']]],
      ['distance', false, [['Beta×5', '4'], ['Alpha×2', '3'], ['Delta×4', '3'], ['Gamma×3', '2'], ['Window', '1']]],
      [
        'shallowSize',
        true,
        [
          ['Window', '2.0\xA0kB'],
          ['Gamma×3', '3.0\xA0kB'],
          ['Beta×5', '4.0\xA0kB'],
          ['Alpha×2', '5.0\xA0kB'],
          ['Delta×4', '6.0\xA0kB'],
        ],
      ],
      [
        'shallowSize',
        false,
        [
          ['Delta×4', '6.0\xA0kB'],
          ['Alpha×2', '5.0\xA0kB'],
          ['Beta×5', '4.0\xA0kB'],
          ['Gamma×3', '3.0\xA0kB'],
          ['Window', '2.0\xA0kB'],
        ],
      ],
      [
        'retainedSize',
        true,
        [
          ['Gamma×3', '3.0\xA0kB'],
          ['Beta×5', '4.0\xA0kB'],
          ['Delta×4', '6.0\xA0kB'],
          ['Alpha×2', '9.0\xA0kB'],
          ['Window', '20.0\xA0kB'],
        ],
      ],
      [
        'retainedSize',
        false,
        [
          ['Window', '20.0\xA0kB'],
          ['Alpha×2', '9.0\xA0kB'],
          ['Delta×4', '6.0\xA0kB'],
          ['Beta×5', '4.0\xA0kB'],
          ['Gamma×3', '3.0\xA0kB'],
        ],
      ],
    ];

    for (const [columnId, ascending, expectedRows] of sortCases) {
      clickColumnHeader(dataGrid, columnId);
      assertSortState(dataGrid, columnId, ascending, expectedRows);
    }
  });

  it('skips redundant re-sort on unchanged column', async () => {
    const {dataGrid, populate} = await createMountedSummaryGrid();
    await populate();

    clickColumnHeader(dataGrid, 'object');
    assert.deepEqual(
        getRenderedRows(dataGrid).map(row => row.object),
        ['Alpha×2', 'Beta×5', 'Delta×4', 'Gamma×3', 'Window'],
    );

    let sortingCompleteEvents = 0;
    dataGrid.addEventListener(
        Profiler.HeapSnapshotDataGrids.HeapSnapshotSortableDataGridEvents.SortingComplete,
        () => {
          sortingCompleteEvents++;
        },
    );

    // Triggering sortingChanged without changing column/order preserves existing nodes without re-sorting.
    dataGrid.sortingChanged();
    assert.strictEqual(sortingCompleteEvents, 0);
    assert.deepEqual(
        getRenderedRows(dataGrid).map(row => row.object),
        ['Alpha×2', 'Beta×5', 'Delta×4', 'Gamma×3', 'Window'],
    );
  });

  it('skips reloading when populateChildren receives an equal filter', async () => {
    const {dataGrid, populate, snapshot} = await createMountedSummaryGrid();
    const aggregatesSpy = sinon.spy(snapshot, 'aggregatesWithFilter');
    await populate();
    sinon.assert.calledOnce(aggregatesSpy);

    const currentFilter = dataGrid.nodeFilter();
    assert.exists(currentFilter);
    await dataGrid.populateChildren(currentFilter);
    sinon.assert.calledOnce(aggregatesSpy);
    assert.lengthOf(dataGrid.topLevelNodes(), 5);
  });

  it('disposes prior nodes and preserves sort order on selection range updates', async () => {
    const {dataGrid, populate, snapshot} = await createMountedSummaryGrid();
    const aggregatesSpy = sinon.spy(snapshot, 'aggregatesWithFilter');
    await populate();

    clickColumnHeader(dataGrid, 'object');
    clickColumnHeader(dataGrid, 'object');
    assert.deepEqual(
        getRenderedRows(dataGrid).map(row => row.object),
        ['Window', 'Gamma×3', 'Delta×4', 'Beta×5', 'Alpha×2'],
    );

    const disposeSpies = dataGrid.topLevelNodes().map(node => sinon.spy(node, 'dispose'));
    assert.lengthOf(disposeSpies, 5);

    // Selecting a new node-id range reloads real filtered aggregates, disposes previous nodes, and preserves sort.
    const sortingComplete =
        dataGrid.once(Profiler.HeapSnapshotDataGrids.HeapSnapshotSortableDataGridEvents.SortingComplete);
    dataGrid.setSelectionRange(6, 17);
    await sortingComplete;
    sinon.assert.calledTwice(aggregatesSpy);
    for (const spy of disposeSpies) {
      sinon.assert.calledOnce(spy);
    }
    assert.lengthOf(dataGrid.topLevelNodes(), 3);
    assert.deepEqual(
        getRenderedRows(dataGrid).map(row => row.object),
        ['Delta×4', 'Beta×5', 'Alpha×2'],
    );
  });

  it('sorts expanded constructor instances across all columns in ascending and descending order', async () => {
    const {dataGrid, populate} = await createMountedSummaryGrid(createInstanceSortingSnapshotJson(), 600);
    await populate();

    const columnIds: SummaryColumnId[] = ['object', 'distance', 'shallowSize', 'retainedSize'];
    for (const columnId of columnIds) {
      assert.exists(dataGrid.headerTableHeader(columnId), `Expected header for ${columnId}`);
    }

    const constructorB = dataGrid.topLevelNodes().find(
        (node): node is Profiler.HeapSnapshotGridNodes.HeapSnapshotConstructorNode =>
            node instanceof Profiler.HeapSnapshotGridNodes.HeapSnapshotConstructorNode && node.name === 'B',
    );
    assert.isOk(constructorB, 'Expected "B" constructor row');
    assert.strictEqual(constructorB.count, 10);

    const populateComplete =
        constructorB.once(Profiler.HeapSnapshotGridNodes.HeapSnapshotGridNode.Events.PopulateComplete);
    constructorB.expand();
    await populateComplete;

    const assertExpandedInstanceSort = (
        columnId: SummaryColumnId,
        ascending: boolean,
        expectedInstances: Array<string|[string, string]>,
        ): void => {
      const renderedRows = getRenderedRows(dataGrid);
      const bIndex = renderedRows.findIndex(row => row.object === 'B×10');
      assert.isAbove(bIndex, -1, 'Expected rendered "B×10" constructor row');
      assert.lengthOf(renderedRows, 13);

      const instanceRows = renderedRows.slice(bIndex + 1, bIndex + 11);
      assert.lengthOf(instanceRows, 10);
      assertSortState(dataGrid, columnId, ascending, expectedInstances, instanceRows);
    };

    const initialRetainedDesc: Array<[string, string]> = [
      ['B@105', '2.0\xA0kB'],
      ['B@107', '1.8\xA0kB'],
      ['B@106', '1.6\xA0kB'],
      ['B@102', '1.5\xA0kB'],
      ['B@110', '1.5\xA0kB'],
      ['B@108', '1.1\xA0kB'],
      ['B@104', '1.0\xA0kB'],
      ['B@101', '0.9\xA0kB'],
      ['B@103', '0.7\xA0kB'],
      ['B@109', '0.6\xA0kB'],
    ];
    assertExpandedInstanceSort('retainedSize', false, initialRetainedDesc);

    const instanceSortCases: SortStep[] = [
      [
        'object',
        true,
        ['B@101', 'B@102', 'B@103', 'B@104', 'B@105', 'B@106', 'B@107', 'B@108', 'B@109', 'B@110'],
      ],
      [
        'object',
        false,
        ['B@101', 'B@102', 'B@103', 'B@104', 'B@105', 'B@106', 'B@107', 'B@108', 'B@109', 'B@110'],
      ],
      [
        'distance',
        true,
        [
          ['B@105', '2'],
          ['B@107', '2'],
          ['B@106', '2'],
          ['B@102', '2'],
          ['B@108', '2'],
          ['B@104', '2'],
          ['B@101', '2'],
          ['B@103', '2'],
          ['B@110', '3'],
          ['B@109', '3'],
        ],
      ],
      [
        'distance',
        false,
        [
          ['B@110', '3'],
          ['B@109', '3'],
          ['B@105', '2'],
          ['B@107', '2'],
          ['B@106', '2'],
          ['B@102', '2'],
          ['B@108', '2'],
          ['B@104', '2'],
          ['B@101', '2'],
          ['B@103', '2'],
        ],
      ],
      [
        'shallowSize',
        true,
        [
          ['B@105', '0.1\xA0kB'],
          ['B@102', '0.2\xA0kB'],
          ['B@103', '0.3\xA0kB'],
          ['B@107', '0.3\xA0kB'],
          ['B@109', '0.4\xA0kB'],
          ['B@108', '0.5\xA0kB'],
          ['B@110', '0.6\xA0kB'],
          ['B@101', '0.7\xA0kB'],
          ['B@106', '0.8\xA0kB'],
          ['B@104', '0.9\xA0kB'],
        ],
      ],
      [
        'shallowSize',
        false,
        [
          ['B@104', '0.9\xA0kB'],
          ['B@106', '0.8\xA0kB'],
          ['B@101', '0.7\xA0kB'],
          ['B@110', '0.6\xA0kB'],
          ['B@108', '0.5\xA0kB'],
          ['B@109', '0.4\xA0kB'],
          ['B@103', '0.3\xA0kB'],
          ['B@107', '0.3\xA0kB'],
          ['B@102', '0.2\xA0kB'],
          ['B@105', '0.1\xA0kB'],
        ],
      ],
      [
        'retainedSize',
        true,
        [
          ['B@109', '0.6\xA0kB'],
          ['B@103', '0.7\xA0kB'],
          ['B@101', '0.9\xA0kB'],
          ['B@104', '1.0\xA0kB'],
          ['B@108', '1.1\xA0kB'],
          ['B@102', '1.5\xA0kB'],
          ['B@110', '1.5\xA0kB'],
          ['B@106', '1.6\xA0kB'],
          ['B@107', '1.8\xA0kB'],
          ['B@105', '2.0\xA0kB'],
        ],
      ],
      ['retainedSize', false, initialRetainedDesc],
    ];

    for (const [columnId, ascending, expectedInstances] of instanceSortCases) {
      const sortingComplete =
          dataGrid.once(Profiler.HeapSnapshotDataGrids.HeapSnapshotSortableDataGridEvents.SortingComplete);
      clickColumnHeader(dataGrid, columnId);
      await sortingComplete;
      assertExpandedInstanceSort(columnId, ascending, expectedInstances);
    }

    // Drain pending HeapSnapshotInstanceNode.updateHasChildren() worker RPCs before teardown.
    await Promise.all(
        constructorB.allChildren().map(
            child => (child as Profiler.HeapSnapshotGridNodes.HeapSnapshotInstanceNode).updateHasChildren()),
    );
    await raf();
  });

  it('sorts expanded instance object fields across all columns in ascending and descending order', async () => {
    const {dataGrid, populate} = await createMountedSummaryGrid(createWindowFieldsSortingSnapshotJson(), 600);
    await populate();

    const columnIds: SummaryColumnId[] = ['object', 'distance', 'shallowSize', 'retainedSize'];
    for (const columnId of columnIds) {
      assert.exists(dataGrid.headerTableHeader(columnId), `Expected header for ${columnId}`);
    }

    const constructorWindow = dataGrid.topLevelNodes().find(
        (node): node is Profiler.HeapSnapshotGridNodes.HeapSnapshotConstructorNode =>
            node instanceof Profiler.HeapSnapshotGridNodes.HeapSnapshotConstructorNode && node.name === 'Window',
    );
    assert.isOk(constructorWindow, 'Expected "Window" constructor row');
    assert.strictEqual(constructorWindow.count, 1);

    const windowPopulateComplete =
        constructorWindow.once(Profiler.HeapSnapshotGridNodes.HeapSnapshotGridNode.Events.PopulateComplete);
    constructorWindow.expand();
    await windowPopulateComplete;

    assert.lengthOf(constructorWindow.children, 1);
    const windowRow = constructorWindow.children[0];
    assert.instanceOf(windowRow, Profiler.HeapSnapshotGridNodes.HeapSnapshotInstanceNode);
    // Wait for HeapSnapshotInstanceNode.updateHasChildren() worker RPC before expanding.
    await windowRow.updateHasChildren();
    assert.isTrue(windowRow.hasChildren());

    const fieldsPopulateComplete =
        windowRow.once(Profiler.HeapSnapshotGridNodes.HeapSnapshotGridNode.Events.PopulateComplete);
    windowRow.expand();
    await fieldsPopulateComplete;
    assert.lengthOf(windowRow.children, 10);

    const getFieldRows = (): Array<{
      object: string,
      distance: string,
      shallowSize: string,
      shallowSizeTooltip: string,
      retainedSize: string,
      retainedSizeTooltip: string,
    }> => {
      const domRows = Array.from(dataGrid.dataTableBody.querySelectorAll('tr.data-grid-data-grid-node'));
      assert.lengthOf(domRows, 14);
      const parsed = domRows.map(row => {
        const cells = row.querySelectorAll('td');
        const shallowSpan = cells[2]?.querySelector('span');
        const retainedSpan = cells[3]?.querySelector('span');
        return {
          object: cells[0]?.textContent?.trim() ?? '',
          distance: cells[1]?.textContent?.trim() ?? '',
          shallowSize: shallowSpan?.textContent?.trim() ?? '',
          shallowSizeTooltip: shallowSpan?.getAttribute('title') ?? '',
          retainedSize: retainedSpan?.textContent?.trim() ?? '',
          retainedSizeTooltip: retainedSpan?.getAttribute('title') ?? '',
        };
      });
      const windowIndex = parsed.findIndex(row => row.object === 'Window@5');
      assert.isAbove(windowIndex, -1, 'Expected rendered "Window@5" instance row');
      return parsed.slice(windowIndex + 1, windowIndex + 11);
    };

    const retainedDesc: Array<[string, string, string]> = [
      ['[3]::B@19', '0.1\xA0kB', '61\xA0B'],
      ['[1]::B@11', '0.1\xA0kB', '56\xA0B'],
      ['[8]::B@39', '0.1\xA0kB', '52\xA0B'],
      ['[9]::B@43', '0.0\xA0kB', '44\xA0B'],
      ['[6]::B@31', '0.0\xA0kB', '42\xA0B'],
      ['[7]::B@35', '0.0\xA0kB', '39\xA0B'],
      ['[4]::B@23', '0.0\xA0kB', '36\xA0B'],
      ['[2]::B@15', '0.0\xA0kB', '32\xA0B'],
      ['[5]::B@27', '0.0\xA0kB', '26\xA0B'],
      ['[0]::B@7', '0.0\xA0kB', '10\xA0B'],
    ];

    const assertFieldSort = (
        columnId: SummaryColumnId,
        ascending: boolean,
        expected: Array<string|[string, string]|[string, string, string]>,
        ): void => {
      assert.strictEqual(dataGrid.sortColumnId(), columnId);
      assert.strictEqual(dataGrid.isSortOrderAscending(), ascending);
      assert.isTrue(
          dataGrid.headerTableHeader(columnId)?.classList.contains(ascending ? 'sort-ascending' : 'sort-descending'),
      );
      const fieldRows = getFieldRows();
      assert.lengthOf(fieldRows, 10);
      assert.deepEqual(
          fieldRows.map(row => {
            if (columnId === 'object') {
              return row.object;
            }
            if (columnId === 'distance') {
              return [row.object, row.distance];
            }
            if (columnId === 'shallowSize') {
              return [row.object, row.shallowSize, row.shallowSizeTooltip];
            }
            return [row.object, row.retainedSize, row.retainedSizeTooltip];
          }),
          expected,
      );
    };

    assertFieldSort('retainedSize', false, retainedDesc);

    const fieldSortCases: Array<[
      columnId: SummaryColumnId,
      ascending: boolean,
      expected: Array<string|[string, string]|[string, string, string]>,
    ]> =
        [
          [
            'object',
            true,
            [
              '[0]::B@7',
              '[1]::B@11',
              '[2]::B@15',
              '[3]::B@19',
              '[4]::B@23',
              '[5]::B@27',
              '[6]::B@31',
              '[7]::B@35',
              '[8]::B@39',
              '[9]::B@43',
            ],
          ],
          [
            'object',
            false,
            [
              '[9]::B@43',
              '[8]::B@39',
              '[7]::B@35',
              '[6]::B@31',
              '[5]::B@27',
              '[4]::B@23',
              '[3]::B@19',
              '[2]::B@15',
              '[1]::B@11',
              '[0]::B@7',
            ],
          ],
          [
            'distance',
            true,
            [
              ['[7]::B@35', '1'],
              ['[2]::B@15', '1'],
              ['[3]::B@19', '2'],
              ['[1]::B@11', '2'],
              ['[8]::B@39', '2'],
              ['[9]::B@43', '2'],
              ['[6]::B@31', '2'],
              ['[4]::B@23', '2'],
              ['[5]::B@27', '2'],
              ['[0]::B@7', '2'],
            ],
          ],
          [
            'distance',
            false,
            [
              ['[3]::B@19', '2'],
              ['[1]::B@11', '2'],
              ['[8]::B@39', '2'],
              ['[9]::B@43', '2'],
              ['[6]::B@31', '2'],
              ['[4]::B@23', '2'],
              ['[5]::B@27', '2'],
              ['[0]::B@7', '2'],
              ['[7]::B@35', '1'],
              ['[2]::B@15', '1'],
            ],
          ],
          [
            'shallowSize',
            true,
            [
              ['[0]::B@7', '0.0\xA0kB', '4\xA0B'],
              ['[8]::B@39', '0.0\xA0kB', '7\xA0B'],
              ['[2]::B@15', '0.0\xA0kB', '9\xA0B'],
              ['[7]::B@35', '0.0\xA0kB', '12\xA0B'],
              ['[3]::B@19', '0.0\xA0kB', '13\xA0B'],
              ['[5]::B@27', '0.0\xA0kB', '17\xA0B'],
              ['[1]::B@11', '0.0\xA0kB', '18\xA0B'],
              ['[6]::B@31', '0.0\xA0kB', '18\xA0B'],
              ['[9]::B@43', '0.0\xA0kB', '19\xA0B'],
              ['[4]::B@23', '0.0\xA0kB', '20\xA0B'],
            ],
          ],
          [
            'shallowSize',
            false,
            [
              ['[4]::B@23', '0.0\xA0kB', '20\xA0B'],
              ['[9]::B@43', '0.0\xA0kB', '19\xA0B'],
              ['[1]::B@11', '0.0\xA0kB', '18\xA0B'],
              ['[6]::B@31', '0.0\xA0kB', '18\xA0B'],
              ['[5]::B@27', '0.0\xA0kB', '17\xA0B'],
              ['[3]::B@19', '0.0\xA0kB', '13\xA0B'],
              ['[7]::B@35', '0.0\xA0kB', '12\xA0B'],
              ['[2]::B@15', '0.0\xA0kB', '9\xA0B'],
              ['[8]::B@39', '0.0\xA0kB', '7\xA0B'],
              ['[0]::B@7', '0.0\xA0kB', '4\xA0B'],
            ],
          ],
          [
            'retainedSize',
            true,
            [
              ['[0]::B@7', '0.0\xA0kB', '10\xA0B'],
              ['[5]::B@27', '0.0\xA0kB', '26\xA0B'],
              ['[2]::B@15', '0.0\xA0kB', '32\xA0B'],
              ['[4]::B@23', '0.0\xA0kB', '36\xA0B'],
              ['[7]::B@35', '0.0\xA0kB', '39\xA0B'],
              ['[6]::B@31', '0.0\xA0kB', '42\xA0B'],
              ['[9]::B@43', '0.0\xA0kB', '44\xA0B'],
              ['[8]::B@39', '0.1\xA0kB', '52\xA0B'],
              ['[1]::B@11', '0.1\xA0kB', '56\xA0B'],
              ['[3]::B@19', '0.1\xA0kB', '61\xA0B'],
            ],
          ],
          ['retainedSize', false, retainedDesc],
        ];

    for (const [columnId, ascending, expected] of fieldSortCases) {
      const sortingComplete =
          dataGrid.once(Profiler.HeapSnapshotDataGrids.HeapSnapshotSortableDataGridEvents.SortingComplete);
      clickColumnHeader(dataGrid, columnId);
      await sortingComplete;
      assertFieldSort(columnId, ascending, expected);
    }

    // Drain pending updateHasChildren() worker RPCs before teardown.
    await Promise.all([
      windowRow.updateHasChildren(),
      ...windowRow.allChildren().map(
          child => (child as Profiler.HeapSnapshotGridNodes.HeapSnapshotObjectNode).updateHasChildren()),
    ]);
    await raf();
  });

  it('preserves revealed children across collapse and re-expand', async () => {
    const {dataGrid, populate} = await createMountedSummaryGrid(createExpandCollapseSnapshotJson(), 3000);
    dataGrid.scrollContainer.style.height = '3000px';
    await populate();

    const constructorA = dataGrid.topLevelNodes().find(
        (node): node is Profiler.HeapSnapshotGridNodes.HeapSnapshotConstructorNode =>
            node instanceof Profiler.HeapSnapshotGridNodes.HeapSnapshotConstructorNode && node.name === 'A',
    );
    assert.isOk(constructorA, 'Expected "A" constructor row');
    assert.strictEqual(constructorA.count, 105);

    const assertExpandedState = (): void => {
      assert.isTrue(constructorA.expanded);
      assert.lengthOf(constructorA.children, 101);
      const revealedChildren = constructorA.children.filter(child => child.element().classList.contains('revealed'));
      assert.lengthOf(revealedChildren, 101);

      const showMoreNode = constructorA.children[100];
      assert.instanceOf(showMoreNode, Profiler.ShowMoreDataGridNode.ShowMoreDataGridNode);
      assert.strictEqual(showMoreNode.showAll.textContent, 'Show all 5');

      const revealedDomRows = dataGrid.dataTableBody.querySelectorAll('tr.data-grid-data-grid-node.revealed');
      assert.lengthOf(revealedDomRows, 104);
    };

    const assertCollapsedState = (): void => {
      assert.isFalse(constructorA.expanded);
      assert.lengthOf(constructorA.children, 0);
      const revealedDomRows = dataGrid.dataTableBody.querySelectorAll('tr.data-grid-data-grid-node.revealed');
      assert.lengthOf(revealedDomRows, 3);
      assert.deepEqual(
          getRenderedRows(dataGrid).map(row => row.object),
          ['Window', 'B×105', 'A×105'],
      );
    };

    const populateComplete =
        constructorA.once(Profiler.HeapSnapshotGridNodes.HeapSnapshotGridNode.Events.PopulateComplete);
    constructorA.expand();
    await populateComplete;
    assertExpandedState();

    constructorA.collapse();
    assertCollapsedState();
    constructorA.expand();
    assertExpandedState();

    constructorA.collapse();
    assertCollapsedState();
    constructorA.expand();
    assertExpandedState();

    // Drain pending HeapSnapshotInstanceNode.updateHasChildren() worker RPCs before teardown.
    const instanceChildren = constructorA.allChildren().filter(
        (child): child is Profiler.HeapSnapshotGridNodes.HeapSnapshotInstanceNode =>
            child instanceof Profiler.HeapSnapshotGridNodes.HeapSnapshotInstanceNode,
    );
    await Promise.all(instanceChildren.map(child => child.updateHasChildren()));
    await raf();
  });

  it('expands a single Window instance row and reveals it by heap snapshot ID', async () => {
    const snapshotJson = buildSnapshotJson(({addNode, addEdge}) => {
      const root = addNode('synthetic', 'root', 1, 0);
      const gcRoots = addNode('synthetic', '(GC roots)', 3, 0);
      const win = addNode('object', 'Window', 5, 20);
      const child = addNode('object', 'Child', 7, 16);
      addEdge(root, 'element', 0, gcRoots);
      addEdge(root, 'shortcut', 'window', win);
      addEdge(gcRoots, 'element', 0, win);
      addEdge(win, 'property', 'child', child);
    });
    const {dataGrid, populate} = await createMountedSummaryGrid(snapshotJson);
    await populate();

    const windowConstructor = dataGrid.topLevelNodes().find(
        (node): node is Profiler.HeapSnapshotGridNodes.HeapSnapshotConstructorNode =>
            node instanceof Profiler.HeapSnapshotGridNodes.HeapSnapshotConstructorNode && node.name === 'Window',
    );
    assert.exists(windowConstructor);
    assert.strictEqual(windowConstructor.count, 1);

    const windowPopulateComplete =
        windowConstructor.once(Profiler.HeapSnapshotGridNodes.HeapSnapshotGridNode.Events.PopulateComplete);
    windowConstructor.expand();
    await windowPopulateComplete;

    assert.lengthOf(windowConstructor.children, 1);
    const windowInstance = windowConstructor.children[0];
    assert.instanceOf(windowInstance, Profiler.HeapSnapshotGridNodes.HeapSnapshotInstanceNode);
    assert.strictEqual(windowInstance.snapshotNodeId, 5);

    await windowInstance.updateHasChildren();
    const childPopulateComplete =
        windowInstance.once(Profiler.HeapSnapshotGridNodes.HeapSnapshotGridNode.Events.PopulateComplete);
    windowInstance.expand();
    await childPopulateComplete;
    assert.isTrue(windowInstance.expanded);
    assert.lengthOf(windowInstance.children, 1);

    // Collapse and verify revealObjectByHeapSnapshotId expands back to Window@5.
    windowConstructor.collapse();
    assert.isFalse(windowConstructor.expanded);
    const revealedNode = await dataGrid.revealObjectByHeapSnapshotId('5');
    assert.instanceOf(revealedNode, Profiler.HeapSnapshotGridNodes.HeapSnapshotInstanceNode);
    assert.strictEqual(revealedNode.snapshotNodeId, 5);
    assert.strictEqual(revealedNode.parent, windowConstructor);
    assert.isTrue(windowConstructor.expanded);

    // Drain pending HeapSnapshotInstanceNode.updateHasChildren() worker RPCs before teardown.
    await (revealedNode as Profiler.HeapSnapshotGridNodes.HeapSnapshotInstanceNode).updateHasChildren();
    await raf();
  });
});

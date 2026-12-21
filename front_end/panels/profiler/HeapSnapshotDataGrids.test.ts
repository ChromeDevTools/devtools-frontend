// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import * as Common from '../../core/common/common.js';
import * as HeapSnapshotModel from '../../models/heap_snapshot/heap_snapshot.js';
import {raf, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {registerTestTeardown} from '../../testing/TestTeardown.js';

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

  async function loadSnapshot(uid: number,
                              snapshotData: object): Promise<HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProxy> {
    const worker =
        new HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotWorkerProxy(() => {}, new Common.Console.Console());
    registerTestTeardown(() => {
      worker.dispose();
    });
    const {promise, resolve} = Promise.withResolvers<HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProxy>();
    const loader = worker.createLoader(uid, resolve);
    await loader.write(JSON.stringify(snapshotData));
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
});

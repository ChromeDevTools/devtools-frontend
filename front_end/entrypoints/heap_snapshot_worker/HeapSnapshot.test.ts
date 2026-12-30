// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import * as HeapSnapshotModel from '../../models/heap_snapshot/heap_snapshot.js';

import * as HeapSnapshotWorker from './heap_snapshot_worker.js';

describe('HeapSnapshot', () => {
  class MockArray extends Uint32Array {
    getValue(i: number): number {
      return this[i];
    }
    setValue(i: number, value: number): void {
      this[i] = value;
    }
  }

  /* eslint-disable @typescript-eslint/naming-convention */
  interface RawMock {
    snapshot: {
      meta: {
        node_fields: string[],
        node_types: Array<string[]|string>,
        edge_fields: string[],
        edge_types: Array<string[]|string>,
        location_fields?: string[],
        trace_function_info_fields?: string[],
        trace_node_fields?: string[],
        scope_fields?: string[],
        scope_context_var_fields?: string[],
        scope_use_fields?: string[],
      },
      node_count: number,
      edge_count: number,
      trace_function_count?: number,
    };
    nodes: number[]|Uint32Array;
    edges: number[]|Uint32Array;
    trace_function_infos?: number[]|Uint32Array;
    trace_tree?: unknown[];
    locations?: number[];
    strings: string[];
  }
  /* eslint-enable @typescript-eslint/naming-convention */

  /* eslint-disable @typescript-eslint/naming-convention */
  interface SerializationTarget {
    nodes: number[];
    edges: number[];
    snapshot: {
      meta: {
        node_fields: string[],
        node_types: Array<string[]|string>,
        edge_fields: string[],
        edge_types: Array<string[]|string>,
      },
      edge_count?: number,
      node_count?: number,
      extra_native_bytes?: number,
    };
    locations: number[];
    strings: string[];
  }
  /* eslint-enable @typescript-eslint/naming-convention */

  // Mock Utilities extracted from legacy_test_runner/heap_profiler_test_runner/heap_profiler_test_runner.js

  function createJSHeapSnapshotMockObject() {
    const result = {
      rootNodeIndex: 0,
      nodeTypeOffset: 0,
      nodeNameOffset: 1,
      nodeEdgeCountOffset: 2,
      nodeFieldCount: 3,
      edgeFieldsCount: 3,
      edgeTypeOffset: 0,
      edgeNameOffset: 1,
      edgeToNodeOffset: 2,
      nodeTypes: ['hidden', 'object'],
      edgeTypes: ['element', 'property', 'shortcut'],
      edgeShortcutType: -1,
      edgeHiddenType: -1,
      edgeElementType: 0,
      realNodesLength: 18,
      nodes: new MockArray([0, 0, 2, 1, 1, 2, 1, 2, 2, 1, 3, 1, 1, 4, 0, 1, 5, 0]),
      containmentEdges: new MockArray([2, 6, 3, 1, 7, 6, 0, 1, 6, 1, 8, 9, 1, 9, 9, 1, 10, 12, 1, 11, 15]),
      strings: ['', 'A', 'B', 'C', 'D', 'E', 'a', 'b', 'ac', 'bc', 'bd', 'ce'],
      firstEdgeIndexes: new MockArray([0, 6, 12, 18, 21, 21, 21]),
      createNode: HeapSnapshotWorker.HeapSnapshot.JSHeapSnapshot.prototype.createNode,
      createEdge: HeapSnapshotWorker.HeapSnapshot.JSHeapSnapshot.prototype.createEdge,
      createRetainingEdge: HeapSnapshotWorker.HeapSnapshot.JSHeapSnapshot.prototype.createRetainingEdge,
    };
    return result as unknown as HeapSnapshotWorker.HeapSnapshot.JSHeapSnapshot;
  }

  function createHeapSnapshotMockRaw() {
    return {
      snapshot: {
        meta: {
          node_fields: ['type', 'name', 'id', 'self_size', 'retained_size', 'dominator', 'edge_count'],
          node_types: [['hidden', 'object'], '', '', '', '', '', ''],
          edge_fields: ['type', 'name_or_index', 'to_node'],
          edge_types: [['element', 'property', 'shortcut'], '', ''],
          location_fields: ['object_index', 'script_id', 'line', 'column'],
          trace_function_info_fields: ['function_id', 'name', 'script_name', 'script_id', 'line', 'column'],
          trace_node_fields: ['id', 'function_info_index', 'count', 'size', 'children'],
        },
        node_count: 6,
        edge_count: 7,
        trace_function_count: 1,
      },

      nodes: [
        0, 0, 1, 0, 20, 0, 2, 1, 1, 2, 2, 2, 0,  2, 1, 2, 3, 3, 8, 0,  2,
        1, 3, 4, 4, 10, 0, 1, 1, 4, 5, 5, 5, 14, 0, 1, 5, 6, 6, 6, 21, 0,
      ],

      edges: [1, 6, 7, 1, 7, 14, 0, 1, 14, 1, 8, 21, 1, 9, 21, 1, 10, 28, 1, 11, 35],

      trace_function_infos: [0, 2, 1, 0, 0, 0],

      trace_tree: [1, 0, 0, 0, []],

      locations: [0, 1, 2, 3, 18, 2, 3, 4],

      strings: ['', 'A', 'B', 'C', 'D', 'E', 'a', 'b', 'ac', 'bc', 'bd', 'ce'],
    };
  }

  function postprocessHeapSnapshotMock(mock: RawMock) {
    mock.nodes = new MockArray(mock.nodes as number[]);
    mock.edges = new MockArray(mock.edges as number[]);
    if (mock.trace_function_infos) {
      mock.trace_function_infos = new MockArray(mock.trace_function_infos as number[]);
    }
    return mock as unknown as HeapSnapshotWorker.HeapSnapshot.Profile;
  }

  function createHeapSnapshotMock() {
    return postprocessHeapSnapshotMock(createHeapSnapshotMockRaw());
  }

  function createHeapSnapshotMockWithDetachedness() {
    return postprocessHeapSnapshotMock({
      snapshot: {
        meta: {
          node_fields: ['type', 'name', 'id', 'self_size', 'retained_size', 'dominator', 'edge_count', 'detachedness'],
          node_types: [['hidden', 'object'], '', '', '', '', '', '', ''],
          edge_fields: ['type', 'name_or_index', 'to_node'],
          edge_types: [['element', 'property', 'shortcut'], '', ''],
          location_fields: ['object_index', 'script_id', 'line', 'column'],
          trace_function_info_fields: ['function_id', 'name', 'script_name', 'script_id', 'line', 'column'],
          trace_node_fields: ['id', 'function_info_index', 'count', 'size', 'children'],
        },
        node_count: 2,
        edge_count: 1,
        trace_function_count: 0,
      },
      nodes: [
        // Root node: type=hidden (0), name="" (0), id=1, self_size=0, retained_size=0, dominator=0, edge_count=1, detachedness=unknown (0)
        0,
        0,
        1,
        0,
        0,
        0,
        1,
        0,
        // Window node: type=object (1), name="Window" (1), id=2, self_size=8, retained_size=8, dominator=0, edge_count=0, detachedness=detached (2)
        1,
        1,
        2,
        8,
        8,
        0,
        0,
        2,
      ],
      edges: [
        // Property edge from Root to Window: type=property (1), name="window" (2), to_node=8 (Window)
        1,
        2,
        8,
      ],
      trace_function_infos: [],
      trace_tree: [],
      locations: [],
      strings: ['', 'Window', 'window'],
    });
  }

  function createHeapSnapshotMockWithDOM() {
    return postprocessHeapSnapshotMock({
      snapshot: {
        meta: {
          node_fields: ['type', 'name', 'id', 'edge_count'],
          node_types: [['hidden', 'object', 'synthetic'], '', '', ''],
          edge_fields: ['type', 'name_or_index', 'to_node'],
          edge_types: [['element', 'hidden', 'internal'], '', ''],
          location_fields: ['object_index', 'script_id', 'line', 'column'],
        },

        node_count: 13,
        edge_count: 13,
      },

      nodes: [
        2, 0, 1, 4, 1, 11, 2, 2, 1, 11, 3, 3, 2,  5, 4, 0, 2,  6, 5, 1,  1,  1, 6, 0, 1,  2,
        7, 1, 1, 4, 8, 2,  1, 8, 9, 0,  1, 7, 10, 0, 1, 3, 11, 0, 1, 10, 12, 0, 1, 9, 13, 0,
      ],

      edges: [
        0,  1, 4, 0,  2, 8, 0,  3, 12, 0,  4, 16, 0,  1, 20, 0,  2, 24, 0,  1,
        24, 0, 2, 28, 1, 3, 32, 0, 1,  36, 0, 1,  40, 2, 12, 44, 2, 1,  48,
      ],

      locations: [0, 2, 1, 1, 6, 2, 2, 2],

      strings: ['', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'M', 'N', 'Window', 'native'],
    });
  }

  class HeapNode {
    type: string;
    name: string;
    selfSize: number;
    builder: HeapSnapshotBuilder|null;
    edges: Record<string, HeapEdge>;
    edgesCount: number;
    id: number|undefined;
    ordinal: number|undefined;

    constructor(name: string, selfSize?: number, type?: string, id?: number) {
      this.type = type || 'object';
      this.name = name;
      this.selfSize = selfSize || 0;
      this.builder = null;
      this.edges = {};
      this.edgesCount = 0;
      this.id = id;
    }

    linkNode(node: HeapNode, type: string, nameOrIndex?: string|number) {
      if (!this.builder) {
        throw new Error('parent node is not connected to a snapshot');
      }

      if (!node.builder) {
        node.setBuilder(this.builder);
      }

      if (nameOrIndex === undefined) {
        nameOrIndex = this.edgesCount;
      }

      ++this.edgesCount;

      const key = String(nameOrIndex);
      if (key in this.edges) {
        throw new Error(
            'Can\'t add edge with the same nameOrIndex. nameOrIndex: ' + nameOrIndex +
            ' oldNodeName: ' + this.edges[key].targetNode.name + ' newNodeName: ' + node.name);
      }

      this.edges[key] = new HeapEdge(node, type, nameOrIndex);
    }

    setBuilder(builder: HeapSnapshotBuilder) {
      if (this.builder) {
        throw new Error('node reusing is prohibited');
      }

      this.builder = builder;
      this.ordinal = this.builder.registerNode(this);
    }

    serialize(rawSnapshot: SerializationTarget) {
      if (!this.builder) {
        throw new Error('No builder');
      }
      rawSnapshot.nodes.push(this.builder.lookupNodeType(this.type));
      rawSnapshot.nodes.push(this.builder.lookupOrAddString(this.name));
      rawSnapshot.nodes.push(this.id || (this.ordinal !== undefined ? this.ordinal * 2 + 1 : 0));
      rawSnapshot.nodes.push(this.selfSize);
      rawSnapshot.nodes.push(0);
      rawSnapshot.nodes.push(0);
      rawSnapshot.nodes.push(Object.keys(this.edges).length);

      for (const i in this.edges) {
        this.edges[i].serialize(rawSnapshot);
      }
    }
  }

  class HeapEdge {
    targetNode: HeapNode;
    type: string;
    nameOrIndex: string|number;

    constructor(targetNode: HeapNode, type: string, nameOrIndex: string|number) {
      this.targetNode = targetNode;
      this.type = type;
      this.nameOrIndex = nameOrIndex;
    }

    serialize(rawSnapshot: SerializationTarget) {
      if (!this.targetNode.builder) {
        throw new Error('Inconsistent state of node: ' + this.targetNode.name + ' no builder assigned');
      }

      const builder = this.targetNode.builder;
      rawSnapshot.edges.push(builder.lookupEdgeType(this.type));
      rawSnapshot.edges.push(
          (typeof this.nameOrIndex === 'string' ? builder.lookupOrAddString(this.nameOrIndex) : this.nameOrIndex));
      rawSnapshot.edges.push(this.targetNode.ordinal! * builder.nodeFieldsCount);
    }
  }

  class HeapSnapshotBuilder {
    nodes: HeapNode[];
    string2id: Record<string, number>;
    strings: string[];
    nodeFieldsCount: number;
    nodeTypesMap: Record<string, number>;
    nodeTypesArray: string[];
    edgeTypesMap: Record<string, number>;
    edgeTypesArray: string[];
    extraNativeBytes: number;
    rootNode: HeapNode;

    constructor() {
      this.nodes = [];
      this.string2id = {};
      this.strings = [];
      this.nodeFieldsCount = 7;
      this.nodeTypesMap = {};
      this.nodeTypesArray = [];
      this.edgeTypesMap = {};
      this.edgeTypesArray = [];
      this.extraNativeBytes = 0;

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
      for (let i = 0; i < nodeTypes.length; i++) {
        this.nodeTypesMap[nodeTypes[i]] = i;
        this.nodeTypesArray.push(nodeTypes[i]);
      }

      const edgeTypes = ['context', 'element', 'property', 'internal', 'hidden', 'shortcut', 'weak'];
      for (let i = 0; i < edgeTypes.length; i++) {
        this.edgeTypesMap[edgeTypes[i]] = i;
        this.edgeTypesArray.push(edgeTypes[i]);
      }

      this.rootNode = new HeapNode('root', 0, 'object');
      this.rootNode.setBuilder(this);
    }

    generateSnapshot(): RawMock {
      const rawSnapshot: SerializationTarget = {
        snapshot: {
          meta: {
            node_fields: ['type', 'name', 'id', 'self_size', 'retained_size', 'dominator', 'edge_count'],
            node_types: [this.nodeTypesArray, 'string', 'number', 'number', 'number', 'number', 'number'],
            edge_fields: ['type', 'name_or_index', 'to_node'],
            edge_types: [this.edgeTypesArray, 'string_or_number', 'node'],
          },
          extra_native_bytes: this.extraNativeBytes,
        },

        nodes: [],
        edges: [],
        locations: [],
        strings: [],
      };

      for (let i = 0; i < this.nodes.length; ++i) {
        this.nodes[i].serialize(rawSnapshot);
      }

      rawSnapshot.strings = this.strings.slice();
      const meta = rawSnapshot.snapshot.meta;
      rawSnapshot.snapshot.edge_count = rawSnapshot.edges.length / meta.edge_fields.length;
      rawSnapshot.snapshot.node_count = rawSnapshot.nodes.length / meta.node_fields.length;
      return rawSnapshot as unknown as RawMock;
    }

    async createJSHeapSnapshot() {
      const parsedSnapshot = postprocessHeapSnapshotMock(this.generateSnapshot());
      return await HeapSnapshotWorker.HeapSnapshot.createJSHeapSnapshotForTesting(parsedSnapshot);
    }

    registerNode(node: HeapNode) {
      this.nodes.push(node);
      return this.nodes.length - 1;
    }

    lookupNodeType(typeName: string) {
      if (typeName === undefined) {
        throw new Error('wrong node type: ' + typeName);
      }

      if (!(typeName in this.nodeTypesMap)) {
        throw new Error('wrong node type name: ' + typeName);
      }

      return this.nodeTypesMap[typeName];
    }

    lookupEdgeType(typeName: string) {
      if (!(typeName in this.edgeTypesMap)) {
        throw new Error('wrong edge type name: ' + typeName);
      }

      return this.edgeTypesMap[typeName];
    }

    lookupOrAddString(string: string) {
      if (string in this.string2id) {
        return this.string2id[string];
      }

      this.string2id[string] = this.strings.length;
      this.strings.push(string);
      return this.strings.length - 1;
    }
  }

  function addIntEdge(node: HeapNode, name: string, value: number) {
    const intNode = new HeapNode('int', 0, 'number');
    node.linkNode(intNode, 'internal', name);
    intNode.linkNode(new HeapNode(String(value), 0, 'string'), 'internal', 'value');
  }

  // Test Cases

  it('heapSnapshotNodeSimple', () => {
    const snapshot = createJSHeapSnapshotMockObject();
    const nodeRoot = snapshot.createNode(snapshot.rootNodeIndex);
    assert.strictEqual(nodeRoot.name(), '', 'root name');
    assert.strictEqual(nodeRoot.type(), 'hidden', 'root type');
    assert.strictEqual(nodeRoot.edgesCount(), 2, 'root edges');
    const nodeE = snapshot.createNode(15);
    assert.strictEqual(nodeE.name(), 'E', 'E name');
    assert.strictEqual(nodeE.type(), 'object', 'E type');
    assert.strictEqual(nodeE.edgesCount(), 0, 'E edges');
  });

  it('heapSnapshotNodeIterator', () => {
    const snapshot = createJSHeapSnapshotMockObject();
    const nodeRoot = snapshot.createNode(snapshot.rootNodeIndex);
    const iterator = new HeapSnapshotWorker.HeapSnapshot.HeapSnapshotNodeIterator(nodeRoot);
    const names: string[] = [];
    for (; iterator.hasNext(); iterator.next()) {
      names.push(iterator.item().name());
    }
    assert.strictEqual(names.join(','), ',A,B,C,D,E', 'node iterator');
  });

  it('heapSnapshotEdgeSimple', () => {
    const snapshot = createJSHeapSnapshotMockObject();
    const nodeRoot = snapshot.createNode(snapshot.rootNodeIndex);
    const edgeIterator = new HeapSnapshotWorker.HeapSnapshot.HeapSnapshotEdgeIterator(nodeRoot);
    assert.isTrue(edgeIterator.hasNext(), 'has edges');
    const edge = edgeIterator.item();
    assert.strictEqual(edge.type(), 'shortcut', 'edge type');
    assert.strictEqual(edge.name(), 'a', 'edge name');
    assert.strictEqual(edge.node().name(), 'A', 'edge node name');

    let edgesCount = 0;
    for (; edgeIterator.hasNext(); edgeIterator.next()) {
      ++edgesCount;
    }
    assert.strictEqual(edgesCount, nodeRoot.edgesCount(), 'edges count');
  });

  it('heapSnapshotEdgeIterator', () => {
    const snapshot = createJSHeapSnapshotMockObject();
    const nodeRoot = snapshot.createNode(snapshot.rootNodeIndex);
    const names: string[] = [];
    for (const iterator = nodeRoot.edges(); iterator.hasNext(); iterator.next()) {
      names.push(iterator.item().name());
    }
    assert.strictEqual(names.join(','), 'a,b', 'edge iterator');
    const nodeE = snapshot.createNode(15);
    assert.isFalse(nodeE.edges().hasNext(), 'empty edge iterator');
  });

  it('heapSnapshotNodeAndEdge', async () => {
    const snapshotMock = createJSHeapSnapshotMockObject();
    const nodeRoot = snapshotMock.createNode(snapshotMock.rootNodeIndex);
    let names: string[] = [];

    function depthFirstTraversal(node: HeapSnapshotWorker.HeapSnapshot.HeapSnapshotNode) {
      names.push(node.name());
      for (const edges = node.edges(); edges.hasNext(); edges.next()) {
        names.push(edges.item().name());
        depthFirstTraversal(edges.item().node());
      }
    }

    depthFirstTraversal(nodeRoot);
    const reference = ',a,A,1,B,bc,C,ce,E,bd,D,ac,C,ce,E,b,B,bc,C,ce,E,bd,D';
    assert.strictEqual(names.join(','), reference, 'mock traversal');

    names = [];
    const snapshot = await HeapSnapshotWorker.HeapSnapshot.createJSHeapSnapshotForTesting(createHeapSnapshotMock());
    depthFirstTraversal(snapshot.rootNode());
    assert.strictEqual(names.join(','), reference, 'snapshot traversal');
  });

  it('heapSnapshotSimple', async () => {
    const snapshot = await HeapSnapshotWorker.HeapSnapshot.createJSHeapSnapshotForTesting(createHeapSnapshotMock());
    assert.strictEqual(snapshot.nodeCount, 6, 'node count');
    assert.strictEqual(snapshot.totalSize, 20, 'total size');
  });

  it('heapSnapshotContainmentEdgeIndexes', async () => {
    const snapshot = await HeapSnapshotWorker.HeapSnapshot.createJSHeapSnapshotForTesting(createHeapSnapshotMock());
    const actual = snapshot.firstEdgeIndexes;
    const expected = [0, 6, 12, 18, 21, 21, 21];
    assert.strictEqual(actual.length, expected.length, 'Edge indexes size');
    for (let i = 0; i < expected.length; ++i) {
      assert.strictEqual(actual[i], expected[i], 'Edge indexes');
    }
  });

  it('heapSnapshotDominatorsTree', async () => {
    const snapshot = await HeapSnapshotWorker.HeapSnapshot.createJSHeapSnapshotForTesting(createHeapSnapshotMock());
    const dominatorsTree = snapshot.dominatorsTree;
    const expected = [0, 0, 0, 0, 2, 3];
    for (let i = 0; i < expected.length; ++i) {
      assert.strictEqual(dominatorsTree[i], expected[i], 'Dominators Tree');
    }
  });

  it('heapSnapshotLocations', async () => {
    const snapshot = await HeapSnapshotWorker.HeapSnapshot.createJSHeapSnapshotForTesting(createHeapSnapshotMock());
    const expected = new Map([
      [0, {scriptId: 1, lineNumber: 2, columnNumber: 3}],
      [18, {scriptId: 2, lineNumber: 3, columnNumber: 4}],
    ]);

    for (const [index, expectedLocation] of expected) {
      const location = snapshot.getLocation(index);
      assert.isNotNull(location);
      assert.strictEqual(location.scriptId, expectedLocation.scriptId, 'Locations scriptId');
      assert.strictEqual(location.lineNumber, expectedLocation.lineNumber, 'Locations lineNumber');
      assert.strictEqual(location.columnNumber, expectedLocation.columnNumber, 'Locations columnNumber');
    }
  });

  it('heapSnapshotRetainedSize', async () => {
    const snapshot = await HeapSnapshotWorker.HeapSnapshot.createJSHeapSnapshotForTesting(createHeapSnapshotMock());
    const actualRetainedSizes = new Array(snapshot.nodeCount);
    for (let nodeOrdinal = 0; nodeOrdinal < snapshot.nodeCount; ++nodeOrdinal) {
      actualRetainedSizes[nodeOrdinal] = snapshot.retainedSizes[nodeOrdinal];
    }
    const expectedRetainedSizes = [20, 2, 8, 10, 5, 6];
    assert.strictEqual(JSON.stringify(actualRetainedSizes), JSON.stringify(expectedRetainedSizes), 'Retained sizes');
  });

  it('heapSnapshotLargeRetainedSize', async () => {
    const builder = new HeapSnapshotBuilder();
    let node = builder.rootNode;

    const iterations = 6;
    const nodeSize = 1000 * 1000 * 1000;
    for (let i = 0; i < 6; i++) {
      const newNode = new HeapNode('Node' + i, nodeSize);
      node.linkNode(newNode, 'element');
      node = newNode;
    }

    const snapshot = await builder.createJSHeapSnapshot();
    assert.strictEqual(
        snapshot.rootNode().retainedSize(), iterations * nodeSize,
        'Ensure that root node retained size supports values exceeding 2^32 bytes.');
  });

  it('heapSnapshotDominatedNodes', async () => {
    const snapshot = await HeapSnapshotWorker.HeapSnapshot.createJSHeapSnapshotForTesting(createHeapSnapshotMock());

    const expectedDominatedNodes = [21, 14, 7, 28, 35];
    const actualDominatedNodes = snapshot.dominatedNodes;
    assert.strictEqual(actualDominatedNodes.length, expectedDominatedNodes.length, 'Dominated Nodes length');
    for (let i = 0; i < expectedDominatedNodes.length; ++i) {
      assert.strictEqual(actualDominatedNodes[i], expectedDominatedNodes[i], 'Dominated Nodes');
    }

    const expectedDominatedNodeIndex = [0, 3, 3, 4, 5, 5, 5];
    const actualDominatedNodeIndex = snapshot.firstDominatedNodeIndex;
    assert.strictEqual(
        actualDominatedNodeIndex.length, expectedDominatedNodeIndex.length, 'Dominated Nodes Index length');
    for (let i = 0; i < expectedDominatedNodeIndex.length; ++i) {
      assert.strictEqual(actualDominatedNodeIndex[i], expectedDominatedNodeIndex[i], 'Dominated Nodes Index');
    }
  });

  it('heapSnapshotPageOwned', async () => {
    const builder = new HeapSnapshotBuilder();
    const rootNode = builder.rootNode;

    const debuggerNode = new HeapNode('Debugger');
    rootNode.linkNode(debuggerNode, 'element');

    const windowNode = new HeapNode('Window');
    rootNode.linkNode(windowNode, 'shortcut');

    const pageOwnedNode = new HeapNode('PageOwnedNode');
    windowNode.linkNode(pageOwnedNode, 'element');
    debuggerNode.linkNode(pageOwnedNode, 'property', 'debugger2pageOwnedNode');

    const debuggerOwnedNode = new HeapNode('debuggerOwnedNode');
    debuggerNode.linkNode(debuggerOwnedNode, 'element');

    const snapshot = await builder.createJSHeapSnapshot();
    const result = snapshot.userObjectsMapAndFlag();
    assert.isNotNull(result);
    const flags = result.map;
    const flag = result.flag;

    const actualPageObjects = Array.from(flags).map(f => (f & flag) === flag ? flag : 0);
    const expectedPageObjects = [0, 0, 4, 4, 0];
    assert.strictEqual(
        JSON.stringify(actualPageObjects), JSON.stringify(expectedPageObjects),
        'We are expecting that only window(third element) and PageOwnedNode(forth element) have the pageObject flag.');
  });

  it('heapSnapshotRetainers', async () => {
    const snapshot = await HeapSnapshotWorker.HeapSnapshot.createJSHeapSnapshotForTesting(createHeapSnapshotMock());
    const expectedRetainers:
        Record<string, string[]> = {'': [], A: [''], B: ['', 'A'], C: ['A', 'B'], D: ['B'], E: ['C']};
    const nodeIterator = new HeapSnapshotWorker.HeapSnapshot.HeapSnapshotNodeIterator(snapshot.createNode(0));
    for (; nodeIterator.hasNext(); nodeIterator.next()) {
      const node = nodeIterator.item();
      const names: string[] = [];
      for (const retainers = node.retainers(); retainers.hasNext(); retainers.next()) {
        names.push(retainers.item().node().name());
      }
      names.sort();
      assert.strictEqual(
          names.join(','), expectedRetainers[node.name()].join(','), 'retainers of "' + node.name() + '"');
    }
  });

  async function createMockSnapshotWithGCRoots() {
    //                  [ root ]
    //                     |
    //                     v
    //                [ (GC roots) ]
    //                     |
    //                     v
    //              [ (Stack roots) ]
    //               /               \
    //              /                 \
    //             v                   v
    //           [ A ]               [ B ]
    //             |                 /   \
    //             v                /     \
    //          [ A1 ]             /       \
    //             |              /         \
    //             v             /           \
    //          [ A2 ]          /             \
    //             \           /               \
    //              v         v                 v
    //                [ C ]                  [ D ]
    //                  |
    //                  v
    //                [ E ]
    //
    const builder = new HeapSnapshotBuilder();
    const root = builder.rootNode;

    const gcRoots = new HeapNode('(GC roots)', 0, 'synthetic');
    const stackRoots = new HeapNode('(Stack roots)', 0, 'synthetic');
    const aNode = new HeapNode('A');
    const a1Node = new HeapNode('A1');
    const a2Node = new HeapNode('A2');
    const bNode = new HeapNode('B');
    const cNode = new HeapNode('C');
    const dNode = new HeapNode('D');
    const eNode = new HeapNode('E');

    root.linkNode(gcRoots, 'element', 1);
    gcRoots.linkNode(stackRoots, 'element', 1);
    stackRoots.linkNode(aNode, 'element', 1);
    stackRoots.linkNode(bNode, 'element', 2);

    aNode.linkNode(a1Node, 'property', 'aa1');
    a1Node.linkNode(a2Node, 'property', 'a1a2');
    a2Node.linkNode(cNode, 'property', 'a2c');
    bNode.linkNode(cNode, 'property', 'bc');
    bNode.linkNode(dNode, 'property', 'bd');
    cNode.linkNode(eNode, 'property', 'ce');

    return await builder.createJSHeapSnapshot();
  }

  function findNodeIndexByName(snapshot: HeapSnapshotWorker.HeapSnapshot.JSHeapSnapshot, name: string): number {
    const nodeIterator = new HeapSnapshotWorker.HeapSnapshot.HeapSnapshotNodeIterator(snapshot.createNode(0));
    for (; nodeIterator.hasNext(); nodeIterator.next()) {
      const node = nodeIterator.item();
      if (node.name() === name) {
        return node.nodeIndex;
      }
    }
    throw new Error(`Node with name "${name}" not found in snapshot`);
  }

  it('heapSnapshotRetainingPaths', async () => {
    const snapshot = await createMockSnapshotWithGCRoots();

    const eNodeIndex = findNodeIndexByName(snapshot, 'E');
    const {paths: forest, limitsReached} = snapshot.getRetainingPaths(eNodeIndex);
    assert.deepEqual(limitsReached, {});
    assert.lengthOf(forest, 1);

    const cNode = forest[0];
    assert.strictEqual(cNode.nodeName, 'C');
    // Target E (5) -> C (4) -> B (3) -> stackRoots (2) -> gcRoots (1)
    // The other path is E (5) -> C (4) -> A2 (5) -> A1 (4) -> A (3) -> stackRoots (2) -> gcRoots (1)
    assert.strictEqual(cNode.distance, 4);
    assert.strictEqual(cNode.edgeName, 'ce');
    assert.isNumber(cNode.edgeIndex);
    assert.lengthOf(cNode.children, 2);

    cNode.children.sort((a, b) => a.nodeName.localeCompare(b.nodeName));

    // A2 Node (direct child of C, alphabetically first) - distance 5
    const a2Node = cNode.children[0];
    assert.strictEqual(a2Node.nodeName, 'A2');
    assert.strictEqual(a2Node.distance, 5);
    assert.strictEqual(a2Node.edgeName, 'a2c');
    assert.lengthOf(a2Node.children, 1);

    // A2's child: A1 Node - distance 4
    const a1Node = a2Node.children[0];
    assert.strictEqual(a1Node.nodeName, 'A1');
    assert.strictEqual(a1Node.distance, 4);
    assert.strictEqual(a1Node.edgeName, 'a1a2');
    assert.lengthOf(a1Node.children, 1);

    // A1's child: A Node - distance 3
    const aNode = a1Node.children[0];
    assert.strictEqual(aNode.nodeName, 'A');
    assert.strictEqual(aNode.distance, 3);
    assert.strictEqual(aNode.edgeName, 'aa1');
    assert.lengthOf(aNode.children, 1);

    // A's child: (Stack roots) (dist 2)
    const stackRootsFromA = aNode.children[0];
    assert.strictEqual(stackRootsFromA.nodeName, '(Stack roots)');
    assert.strictEqual(stackRootsFromA.distance, 2);
    assert.strictEqual(stackRootsFromA.edgeName, '1');
    assert.lengthOf(stackRootsFromA.children, 0);

    // B Node (direct child of C) - distance 3
    const bNode = cNode.children[1];
    assert.strictEqual(bNode.nodeName, 'B');
    assert.strictEqual(bNode.distance, 3);
    assert.strictEqual(bNode.edgeName, 'bc');
    assert.lengthOf(bNode.children, 1);  // B has 1 child: stackRoots (dist 2)

    // B's child 1: (Stack roots) (dist 2)
    const stackRootsFromB = bNode.children[0];
    assert.strictEqual(stackRootsFromB.nodeName, '(Stack roots)');
    assert.strictEqual(stackRootsFromB.distance, 2);
    assert.strictEqual(stackRootsFromB.edgeName, '2');
    assert.lengthOf(stackRootsFromB.children, 0);
  });

  it('heapSnapshotRetainingPathsIgnoresWeakEdges', async () => {
    const builder = new HeapSnapshotBuilder();
    const root = builder.rootNode;

    const gcRootsNode = new HeapNode('(GC roots)', 0, 'synthetic');
    const stackRootsNode = new HeapNode('(Stack roots)', 0, 'synthetic');
    const aNode = new HeapNode('A');
    const bNode = new HeapNode('B');
    const cNode = new HeapNode('C');
    const weakParent = new HeapNode('WeakParent');
    const target = new HeapNode('Target');

    root.linkNode(gcRootsNode, 'shortcut', 'gc_roots');

    // Strong path: gcRoots -> stackRoots -> A -> B -> C -> target
    gcRootsNode.linkNode(stackRootsNode, 'element', 1);
    stackRootsNode.linkNode(aNode, 'element', 1);
    aNode.linkNode(bNode, 'property', 'strong_to_b');
    bNode.linkNode(cNode, 'property', 'strong_to_c');
    cNode.linkNode(target, 'property', 'strong_to_target');

    // Weak shortcut path: stackRootsNode -> weakParent -> target (weak link to target)
    stackRootsNode.linkNode(weakParent, 'property', 'weak_to_parent_retaining_edge');
    weakParent.linkNode(target, 'weak', 'weak_shortcut_to_target');

    const snapshot = await builder.createJSHeapSnapshot();

    const targetNodeIndex = findNodeIndexByName(snapshot, 'Target');

    const {paths: forest, limitsReached} = snapshot.getRetainingPaths(targetNodeIndex);
    assert.deepEqual(limitsReached, {});

    // Target -> C -> B -> A -> stackRoots
    assert.lengthOf(forest, 1);

    const cRetainer = forest[0];
    assert.strictEqual(cRetainer.nodeName, 'C');
    assert.strictEqual(cRetainer.distance, 5);
    assert.strictEqual(cRetainer.edgeName, 'strong_to_target');
    assert.lengthOf(cRetainer.children, 1);

    const bRetainer = cRetainer.children[0];
    assert.strictEqual(bRetainer.nodeName, 'B');
    assert.strictEqual(bRetainer.distance, 4);
    assert.strictEqual(bRetainer.edgeName, 'strong_to_c');
    assert.lengthOf(bRetainer.children, 1);

    const aRetainer = bRetainer.children[0];
    assert.strictEqual(aRetainer.nodeName, 'A');
    assert.strictEqual(aRetainer.distance, 3);
    assert.strictEqual(aRetainer.edgeName, 'strong_to_b');
    assert.lengthOf(aRetainer.children, 1);

    const stackRootsRetainer = aRetainer.children[0];
    assert.strictEqual(stackRootsRetainer.nodeName, '(Stack roots)');
    assert.strictEqual(stackRootsRetainer.distance, 2);
    assert.strictEqual(stackRootsRetainer.edgeName, '1');
    assert.lengthOf(stackRootsRetainer.children, 0);
  });

  it('heapSnapshotRetainingPathsMaxNodes', async () => {
    const snapshot = await createMockSnapshotWithGCRoots();
    const targetNodeIndex = findNodeIndexByName(snapshot, 'E');

    // Set maxNodes limit to 4.
    // E (1) -> C (2) -> B (3) -> stackRoots (4) are allowed.
    // A2 (5) is reached but truncated.
    //
    // Forest produced:
    //
    //          [ C (4) ] (edge: ce)
    //            /
    //    (bc)   /
    //          v
    //      [ B (3) ]
    //        /
    //       v
    //  [ (Stack roots) (2) ]
    //
    const {paths: forest, limitsReached} = snapshot.getRetainingPaths(targetNodeIndex, 15, 4);
    assert.deepEqual(limitsReached, {nodes: true});

    assert.lengthOf(forest, 1);

    const cNode = forest[0];
    assert.strictEqual(cNode.nodeName, 'C');
    assert.strictEqual(cNode.distance, 4);
    assert.lengthOf(cNode.children, 1, 'C should only have B as child, A2 should be truncated');

    const bNode = cNode.children[0];
    assert.strictEqual(bNode.nodeName, 'B');
    assert.strictEqual(bNode.distance, 3);
    assert.lengthOf(bNode.children, 1);

    const stackRoots = bNode.children[0];
    assert.strictEqual(stackRoots.nodeName, '(Stack roots)');
    assert.strictEqual(stackRoots.distance, 2);
    assert.lengthOf(stackRoots.children, 0);
  });

  it('heapSnapshotRetainingPathsMaxDepth', async () => {
    const snapshot = await createMockSnapshotWithGCRoots();
    const targetNodeIndex = findNodeIndexByName(snapshot, 'E');

    // 1. With maxDepth = 3, the path E -> C -> B -> stackRoots (3 edges) should be found.
    const {paths: forest, limitsReached} = snapshot.getRetainingPaths(targetNodeIndex, 3);
    assert.deepEqual(limitsReached, {depth: true});
    assert.lengthOf(forest, 1, 'Should find the path with maxDepth = 3');

    const cNode = forest[0];
    assert.strictEqual(cNode.nodeName, 'C');
    assert.lengthOf(cNode.children, 1);
    const bNode = cNode.children[0];
    assert.strictEqual(bNode.nodeName, 'B');
    assert.lengthOf(bNode.children, 1);
    const stackRoots = bNode.children[0];
    assert.strictEqual(stackRoots.nodeName, '(Stack roots)');

    // 2. With maxDepth = 2, the path should be truncated (empty forest because C is rejected at depth 0).
    const {paths: truncatedForest, limitsReached: truncatedLimits} = snapshot.getRetainingPaths(targetNodeIndex, 2);
    assert.deepEqual(truncatedLimits, {depth: true});
    assert.lengthOf(truncatedForest, 0, 'Should not find the path with maxDepth = 2');
  });

  it('heapSnapshotRetainingPathsMaxSiblings', async () => {
    const builder = new HeapSnapshotBuilder();
    const root = builder.rootNode;
    const gcRoots = new HeapNode('(GC roots)', 0, 'synthetic');
    const stackRoots = new HeapNode('(Stack roots)', 0, 'synthetic');
    root.linkNode(gcRoots, 'element', 1);
    gcRoots.linkNode(stackRoots, 'element', 1);
    const target = new HeapNode('Target');

    const siblingCount = 105;
    for (let i = 0; i < siblingCount; i++) {
      const parentNode = new HeapNode('Parent' + i);
      stackRoots.linkNode(parentNode, 'property', 'stack_to_p' + i);
      parentNode.linkNode(target, 'property', 'p' + i + '_to_target');
    }

    const snapshot = await builder.createJSHeapSnapshot();

    const targetNodeIndex = findNodeIndexByName(snapshot, 'Target');

    // 1. Test Default Sibling Limit (should be 100)
    const {paths: defaultForest, limitsReached: defaultLimits} = snapshot.getRetainingPaths(targetNodeIndex);
    assert.deepEqual(defaultLimits, {siblings: true});
    assert.lengthOf(defaultForest, 100, 'Children count should be capped at default 100');

    // 2. Test Custom Sibling Limit (setting maxSiblings explicitly to 5)
    const {paths: customForest, limitsReached: customLimits} = snapshot.getRetainingPaths(targetNodeIndex, 15, 5000, 5);
    assert.deepEqual(customLimits, {siblings: true});
    assert.lengthOf(customForest, 5, 'Children count should be capped at custom 5');
  });

  it('heapSnapshotRetainingPathsMaxSiblingsWithMiddle', async () => {
    const builder = new HeapSnapshotBuilder();
    const root = builder.rootNode;
    const gcRoots = new HeapNode('(GC roots)', 0, 'synthetic');
    const stackRoots = new HeapNode('(Stack roots)', 0, 'synthetic');
    root.linkNode(gcRoots, 'element', 1);
    gcRoots.linkNode(stackRoots, 'element', 1);
    const target = new HeapNode('Target');
    const middle = new HeapNode('Middle');
    stackRoots.linkNode(middle, 'property', 'stack_to_middle');

    const siblingCount = 105;
    for (let i = 0; i < siblingCount; i++) {
      const parentNode = new HeapNode('Parent' + i);
      middle.linkNode(parentNode, 'property', 'middle_to_p' + i);
      parentNode.linkNode(target, 'property', 'p' + i + '_to_target');
    }

    const snapshot = await builder.createJSHeapSnapshot();

    const targetNodeIndex = findNodeIndexByName(snapshot, 'Target');

    const {paths: forest, limitsReached} = snapshot.getRetainingPaths(targetNodeIndex);
    assert.deepEqual(limitsReached, {siblings: true});
    // Here we should only have one retaining path. Non-root edges get deduplicated.
    assert.lengthOf(forest, 1, 'Should only get 1 retaining path due to shared Middle node');

    const parentNode = forest[0];
    assert.strictEqual(parentNode.nodeName, 'Parent104');
    assert.lengthOf(parentNode.children, 1);

    const middleNode = parentNode.children[0];
    assert.strictEqual(middleNode.nodeName, 'Middle');
    assert.lengthOf(middleNode.children, 1);

    const stackRootsNode = middleNode.children[0];
    assert.strictEqual(stackRootsNode.nodeName, '(Stack roots)');
    assert.lengthOf(stackRootsNode.children, 0);
  });

  it('heapSnapshotAggregates', async () => {
    const snapshot = await HeapSnapshotWorker.HeapSnapshot.createJSHeapSnapshotForTesting(createHeapSnapshotMock());
    const expectedAggregates: Record<string, Partial<HeapSnapshotModel.HeapSnapshotModel.AggregatedInfo>> = {
      A: {count: 1, self: 2, maxRet: 2, name: 'A'},
      B: {count: 1, self: 3, maxRet: 8, name: 'B'},
      C: {count: 1, self: 4, maxRet: 10, name: 'C'},
      D: {count: 1, self: 5, maxRet: 5, name: 'D'},
      E: {count: 1, self: 6, maxRet: 6, name: 'E'},
    };
    const aggregates = snapshot.getAggregatesByClassKey(false);
    for (const key in aggregates) {
      const aggregate = aggregates[key];
      const expectedAggregate = expectedAggregates[aggregate.name];
      for (const parameter in expectedAggregate) {
        assert.strictEqual(
            aggregate[parameter as keyof HeapSnapshotModel.HeapSnapshotModel.AggregatedInfo],
            expectedAggregate[parameter as keyof HeapSnapshotModel.HeapSnapshotModel.AggregatedInfo],
            'parameter ' + parameter + ' of "' + aggregate.name + '"',
        );
      }
    }
    const expectedIndexes: Record<string, number[]> = {A: [7], B: [14], C: [21], D: [28], E: [35]};
    snapshot.getAggregatesByClassKey(true);
    for (const key in aggregates) {
      const aggregate = aggregates[key];
      const expectedIndex = expectedIndexes[aggregate.name];
      assert.strictEqual(aggregate.idxs.join(','), expectedIndex.join(','), 'indexes of "' + aggregate.name + '"');
    }
  });

  it('heapSnapshotFlags', async () => {
    const snapshot =
        await HeapSnapshotWorker.HeapSnapshot.createJSHeapSnapshotForTesting(createHeapSnapshotMockWithDOM());
    const expectedCanBeQueried: Record<string, boolean> = {
      '': false,
      A: true,
      B: true,
      C: true,
      D: true,
      E: false,
      F: false,
      G: false,
      H: false,
      M: false,
      N: false,
      Window: true,
    };
    const nodeIterator = new HeapSnapshotWorker.HeapSnapshot.HeapSnapshotNodeIterator(snapshot.createNode(0));
    for (; nodeIterator.hasNext(); nodeIterator.next()) {
      const node = nodeIterator.item() as HeapSnapshotWorker.HeapSnapshot.JSHeapSnapshotNode;
      assert.strictEqual(
          node.canBeQueried(), expectedCanBeQueried[node.name()], 'canBeQueried of "' + node.name() + '"');
    }
  });

  it('heapSnapshotNodesProvider', async () => {
    const snapshot = await HeapSnapshotWorker.HeapSnapshot.createJSHeapSnapshotForTesting(createHeapSnapshotMock());

    const allNodeIndexes: number[] = [];
    for (let i = 0; i < snapshot.nodes.length; i += snapshot.nodeFieldCount) {
      allNodeIndexes.push(i);
    }
    const provider = new HeapSnapshotWorker.HeapSnapshot.HeapSnapshotNodesProvider(snapshot, allNodeIndexes);
    provider.sortAndRewind({fieldName1: 'name', ascending1: false, fieldName2: 'id', ascending2: false});
    const range = provider.serializeItemsRange(0, 6);
    assert.strictEqual(range.totalLength, 6, 'Node range total length');
    assert.strictEqual(range.startPosition, 0, 'Node range start position');
    assert.strictEqual(range.endPosition, 6, 'Node range end position');
    const names = range.items.map(item => item.name);
    assert.strictEqual(names.join(','), 'E,D,C,B,A,', 'nodes provider names');
  });

  it('heapSnapshotEdgesProvider', async () => {
    const snapshot = await HeapSnapshotWorker.HeapSnapshot.createJSHeapSnapshotForTesting(createHeapSnapshotMock());

    function edgeFilter(edge: HeapSnapshotWorker.HeapSnapshot.HeapSnapshotEdge) {
      return edge.name() === 'b';
    }

    const provider = snapshot.createEdgesProviderForTest(snapshot.rootNodeIndex, edgeFilter);
    provider.sortAndRewind({fieldName1: '!edgeName', ascending1: false, fieldName2: 'id', ascending2: false});
    const range = provider.serializeItemsRange(0, 10);
    assert.strictEqual(range.totalLength, 1, 'Edge range total length');
    assert.strictEqual(range.startPosition, 0, 'Edge range start position');
    assert.strictEqual(range.endPosition, 1, 'Edge range end position');
    const names = range.items.map(item => item.name);
    assert.strictEqual(names.join(','), 'b', 'edges provider names');
  });

  describe('heapSnapshotEdgesProvider query options', () => {
    async function createTestSnapshotForEdgesProviderOptions() {
      const mock = {
        snapshot: {
          meta: {
            node_fields: ['type', 'name', 'id', 'self_size', 'retained_size', 'dominator', 'edge_count'],
            node_types: [['hidden', 'object', 'native', 'number'], '', '', '', '', '', ''],
            edge_fields: ['type', 'name_or_index', 'to_node'],
            edge_types: [['element', 'property', 'shortcut'], '', ''],
            location_fields: ['object_index', 'script_id', 'line', 'column'],
            trace_function_info_fields: ['function_id', 'name', 'script_name', 'script_id', 'line', 'column'],
            trace_node_fields: ['id', 'function_info_index', 'count', 'size', 'children'],
          },
          node_count: 7,
          edge_count: 6,
          trace_function_count: 1,
        },
        nodes: [
          1, 1, 1, 100, 100, 0, 6,  // Node 0 (Root, self_size 100, edge_count 6)
          3, 6, 2, 4,   4,   0, 0,  // Node 1 (number type, self_size 4, edge_count 0)
          2, 7, 3, 4,   4,   0, 0,  // Node 2 (native type, name 'null', self_size 4, edge_count 0)
          2, 8, 4, 4,   4,   0, 0,  // Node 3 (native type, name 'undefined', self_size 4, edge_count 0)
          2, 3, 5, 4,   4,   0, 0,  // Node 4 (native type, name 'true', self_size 4, edge_count 0)
          1, 9, 6, 50,  50,  0, 0,  // Node 5 (object type, name 'A', self_size 50, edge_count 0)
          1, 2, 7, 40,  40,  0, 0,  // Node 6 (object type, name 'B', self_size 40, edge_count 0)
        ],
        edges: [
          1,
          6,
          7,  // Edge to Node 1 (numEdge)
          1,
          7,
          14,  // Edge to Node 2 (nullEdge)
          1,
          8,
          21,  // Edge to Node 3 (undefinedEdge)
          1,
          3,
          28,  // Edge to Node 4 (trueEdge)
          1,
          10,
          35,  // Edge to Node 5 (objAEdge)
          1,
          11,
          42,  // Edge to Node 6 (realObjEdge)
        ],
        trace_function_infos: [0, 2, 1, 0, 0, 0],
        trace_tree: [1, 0, 0, 0, []],
        locations: [],
        strings: ['', 'Root', 'B', 'true', '', '', 'numEdge', 'null', 'undefined', 'A', 'objAEdge', 'realObjEdge'],
      };

      return await HeapSnapshotWorker.HeapSnapshot.createJSHeapSnapshotForTesting(postprocessHeapSnapshotMock(mock));
    }

    it('includes all edges by default when no options are provided', async () => {
      const snapshot = await createTestSnapshotForEdgesProviderOptions();
      const provider = snapshot.createEdgesProvider(0);
      const range = provider.serializeItemsRange(0, 10);
      assert.strictEqual(range.totalLength, 6, 'All edges included by default');
    });

    it('filters out primitive edges when excludePrimitives is true', async () => {
      const snapshot = await createTestSnapshotForEdgesProviderOptions();
      const provider = snapshot.createEdgesProvider(0, {excludePrimitives: true});
      const range = provider.serializeItemsRange(0, 10);
      assert.strictEqual(range.totalLength, 2, 'Primitives excluded');
      const filteredEdgeNames = range.items.map(item => item.name);
      assert.deepEqual(filteredEdgeNames, ['objAEdge', 'realObjEdge'], 'Excluded number, null, undefined, and true');
    });

    it('filters edges by minimum retained size when minRetainedSize is specified', async () => {
      const snapshot = await createTestSnapshotForEdgesProviderOptions();
      const provider = snapshot.createEdgesProvider(0, {minRetainedSize: 30});
      const range = provider.serializeItemsRange(0, 10);
      assert.strictEqual(range.totalLength, 2, 'Edges with retained size < 30 excluded');
      const minRetainedEdgeNames = range.items.map(item => item.name);
      assert.deepEqual(minRetainedEdgeNames, ['objAEdge', 'realObjEdge']);
    });

    it('sorts edges when sortBy option is specified', async () => {
      const snapshot = await createTestSnapshotForEdgesProviderOptions();
      const provider = snapshot.createEdgesProvider(0, {sortBy: 'retainedSize'});
      const range = provider.serializeItemsRange(0, 10);
      const sortedEdgeNames = range.items.map(item => item.name);
      assert.deepEqual(sortedEdgeNames, ['objAEdge', 'realObjEdge', 'null', 'numEdge', 'true', 'undefined'],
                       'Sorted by retainedSize descending');
    });
  });

  it('heapSnapshotLoader', async () => {
    const source = createHeapSnapshotMockRaw();
    const sourceStringified = JSON.stringify(source);
    const partSize = sourceStringified.length >> 3;

    const dispatcher = new HeapSnapshotWorker.HeapSnapshotWorkerDispatcher.HeapSnapshotWorkerDispatcher(() => {});
    const loader = new HeapSnapshotWorker.HeapSnapshotLoader.HeapSnapshotLoader(dispatcher);
    for (let i = 0, l = sourceStringified.length; i < l; i += partSize) {
      loader.write(sourceStringified.slice(i, i + partSize));
    }
    loader.close();
    await loader.parsingComplete;
    const channel = new MessageChannel();
    new HeapSnapshotWorker.HeapSnapshot.SecondaryInitManager(channel.port2);
    const result = await loader.buildSnapshot(channel.port1);
    channel.port1.close();
    channel.port2.close();
    const reference = await HeapSnapshotWorker.HeapSnapshot.createJSHeapSnapshotForTesting(createHeapSnapshotMock());

    const resultToCompare = {
      nodes: Array.from(result.nodes.asUint32ArrayOrFail()),
      containmentEdges: Array.from(result.containmentEdges.asUint32ArrayOrFail()),
    };
    const referenceToCompare = {
      nodes: Array.from(reference.nodes as unknown as number[]),
      containmentEdges: Array.from(reference.containmentEdges as unknown as number[]),
    };

    assert.strictEqual(JSON.stringify(referenceToCompare), JSON.stringify(resultToCompare));
  });

  it('heapSnapshotLoader parses negative values in scope arrays', async () => {
    const {strings, ...raw} = createHeapSnapshotMockRaw();
    const source = {
      ...raw,
      snapshot: {
        ...raw.snapshot,
        meta: {
          ...raw.snapshot.meta,
          scope_fields: ['script_node_index', 'scope_id', 'depth', 'scope_context_vars_count', 'scope_uses_count'],
          scope_context_var_fields: ['name'],
          scope_use_fields: ['declaring_scope_id', 'slot_index'],
        },
      },
      scopes: [0, -1, 0, 1, 1, 0, -12345, 1, 0, 0, 0, 2147483648, 2, 0, 1],
      scope_context_vars: [6, 7],
      scope_uses: [-1, 0, -12345, 3, 2147483648, 12],
      // The loader expects `strings` to be the last field.
      strings,
    };
    const sourceStringified = JSON.stringify(source);

    // Use various chunk sizes so that numbers (and minus signs) get split across chunk boundaries.
    // The header is written as a single chunk as the loader expects `"snapshot":` to be in one chunk.
    const headerEnd = sourceStringified.indexOf('"nodes"');
    for (const partSize of [1, 2, 3, 7, sourceStringified.length]) {
      const dispatcher = new HeapSnapshotWorker.HeapSnapshotWorkerDispatcher.HeapSnapshotWorkerDispatcher(() => {});
      const loader = new HeapSnapshotWorker.HeapSnapshotLoader.HeapSnapshotLoader(dispatcher);
      loader.write(sourceStringified.slice(0, headerEnd));
      for (let i = headerEnd, l = sourceStringified.length; i < l; i += partSize) {
        loader.write(sourceStringified.slice(i, i + partSize));
      }
      loader.close();
      const channel = new MessageChannel();
      new HeapSnapshotWorker.HeapSnapshot.SecondaryInitManager(channel.port2);
      const result = await loader.buildSnapshot(channel.port1);
      channel.port1.close();
      channel.port2.close();

      assert.deepEqual(result.profile.scopes, source.scopes, `scopes (partSize=${partSize})`);
      assert.deepEqual(result.profile.scope_context_vars, source.scope_context_vars,
                       `scope_context_vars (partSize=${partSize})`);
      assert.deepEqual(result.profile.scope_uses, source.scope_uses, `scope_uses (partSize=${partSize})`);
    }
  });

  it('heapSnapshotLoaderThrowsOnMalformedSnapshot', async () => {
    const dispatcher = new HeapSnapshotWorker.HeapSnapshotWorkerDispatcher.HeapSnapshotWorkerDispatcher(() => {});
    const loader = new HeapSnapshotWorker.HeapSnapshotLoader.HeapSnapshotLoader(dispatcher);
    loader.write('{"invalid_snapshot": true}');
    loader.close();

    const channel = new MessageChannel();
    new HeapSnapshotWorker.HeapSnapshot.SecondaryInitManager(channel.port2);
    try {
      await loader.buildSnapshot(channel.port1);
      assert.fail('Expected buildSnapshot to throw on invalid input');
    } catch (error) {
      assert.instanceOf(error, Error);
      assert.include((error as Error).message, 'Token "snapshot" not found');
    } finally {
      channel.port1.close();
      channel.port2.close();
    }
  });

  it('heapSnapshotLoaderThrowsOnTruncatedData', async () => {
    const dispatcher = new HeapSnapshotWorker.HeapSnapshotWorkerDispatcher.HeapSnapshotWorkerDispatcher(() => {});
    const loader = new HeapSnapshotWorker.HeapSnapshotLoader.HeapSnapshotLoader(dispatcher);
    const truncatedSnapshot = JSON.stringify({
      snapshot: {
        meta: {
          node_fields: ['type', 'name', 'id', 'self_size', 'retained_size', 'dominator', 'edge_count'],
          node_types: [['hidden', 'object'], '', '', '', '', '', ''],
          edge_fields: ['type', 'name_or_index', 'to_node'],
          edge_types: [['element', 'property'], '', ''],
        },
        node_count: 5,
        edge_count: 5,
      },
      nodes: [0, 1, 2],
    });
    loader.write(truncatedSnapshot);
    loader.close();

    const channel = new MessageChannel();
    new HeapSnapshotWorker.HeapSnapshot.SecondaryInitManager(channel.port2);
    try {
      await loader.buildSnapshot(channel.port1);
      assert.fail('Expected buildSnapshot to throw on truncated input');
    } catch (error) {
      assert.instanceOf(error, Error);
      assert.include((error as Error).message, 'unexpected end of input');
    } finally {
      channel.port1.close();
      channel.port2.close();
    }
  });

  it('heapSnapshotNodeIndexForId', async () => {
    const builder = new HeapSnapshotBuilder();
    const root = builder.rootNode;

    const zeroSizeNode = new HeapNode('ZeroSizeNode', 0, 'object', 42);
    root.linkNode(zeroSizeNode, 'element');

    const normalNode = new HeapNode('NormalNode', 100, 'object', 99);
    root.linkNode(normalNode, 'element');

    const snapshot = await builder.createJSHeapSnapshot();

    const zeroSizeIndex = snapshot.nodeIndexForId(42);
    assert.isDefined(zeroSizeIndex);
    const resolvedZeroSizeNode = snapshot.createNode(zeroSizeIndex!);
    assert.strictEqual(resolvedZeroSizeNode.name(), 'ZeroSizeNode');
    assert.strictEqual(resolvedZeroSizeNode.id(), 42);

    const normalIndex = snapshot.nodeIndexForId(99);
    assert.isDefined(normalIndex);
    const resolvedNormalNode = snapshot.createNode(normalIndex!);
    assert.strictEqual(resolvedNormalNode.name(), 'NormalNode');
    assert.strictEqual(resolvedNormalNode.id(), 99);

    const nonExistentIndex = snapshot.nodeIndexForId(999);
    assert.isUndefined(nonExistentIndex);
  });

  it('heapSnapshotGetDominatorsOf', async () => {
    const builder = new HeapSnapshotBuilder();
    const root = builder.rootNode;

    // Create a chain: Root -> A -> B
    const nodeA = new HeapNode('A', 10, 'object', 100);
    const nodeB = new HeapNode('B', 20, 'object', 200);

    root.linkNode(nodeA, 'property', 'a');
    nodeA.linkNode(nodeB, 'property', 'b');

    const snapshot = await builder.createJSHeapSnapshot();

    const nodeAIndex = snapshot.nodeIndexForId(100)!;
    const nodeBIndex = snapshot.nodeIndexForId(200)!;

    const dominatorsB = snapshot.getDominatorsOf(nodeBIndex);
    assert.lengthOf(dominatorsB, 3);
    assert.strictEqual(dominatorsB[0].nodeIndex, nodeBIndex);
    assert.strictEqual(dominatorsB[0].nodeName, 'B');
    assert.strictEqual(dominatorsB[1].nodeIndex, nodeAIndex);
    assert.strictEqual(dominatorsB[1].nodeName, 'A');
    assert.strictEqual(dominatorsB[2].nodeIndex, 0);
    assert.strictEqual(dominatorsB[2].nodeName, 'root');

    const dominatorsA = snapshot.getDominatorsOf(nodeAIndex);
    assert.lengthOf(dominatorsA, 2);
    assert.strictEqual(dominatorsA[0].nodeIndex, nodeAIndex);
    assert.strictEqual(dominatorsA[0].nodeName, 'A');
    assert.strictEqual(dominatorsA[1].nodeIndex, 0);
    assert.strictEqual(dominatorsA[1].nodeName, 'root');
  });

  it('heapSnapshotGetDominatorsOfDiamond', async () => {
    const builder = new HeapSnapshotBuilder();
    const root = builder.rootNode;

    // Create a diamond: Root -> A -> C, Root -> B -> C
    const nodeA = new HeapNode('A', 10, 'object', 100);
    const nodeB = new HeapNode('B', 20, 'object', 200);
    const nodeC = new HeapNode('C', 30, 'object', 300);

    root.linkNode(nodeA, 'property', 'a');
    root.linkNode(nodeB, 'property', 'b');
    nodeA.linkNode(nodeC, 'property', 'c');
    nodeB.linkNode(nodeC, 'property', 'c');

    const snapshot = await builder.createJSHeapSnapshot();

    const nodeCIndex = snapshot.nodeIndexForId(300)!;

    const dominatorsC = snapshot.getDominatorsOf(nodeCIndex);
    // Root dominates C, because both A and B lead to C.
    // So the chain should be C -> Root.
    assert.lengthOf(dominatorsC, 2);
    assert.strictEqual(dominatorsC[0].nodeIndex, nodeCIndex);
    assert.strictEqual(dominatorsC[0].nodeName, 'C');
    assert.strictEqual(dominatorsC[1].nodeIndex, 0);
    assert.strictEqual(dominatorsC[1].nodeName, 'root');
  });

  it('heapSnapshotRetainedByContext', async () => {
    sinon.stub(console, 'warn');
    const builder = new HeapSnapshotBuilder();
    const root = builder.rootNode;

    const context1 = new HeapNode('system / Context', 10, 'hidden', 10);
    const context2 = new HeapNode('system / Context / Foo', 20, 'hidden', 20);
    const nodeA = new HeapNode('NodeA', 30, 'object', 30);
    const nodeB = new HeapNode('NodeB', 40, 'object', 40);
    const nodeC = new HeapNode('NodeC', 50, 'object', 50);

    root.linkNode(context1, 'property', 'context1');
    root.linkNode(context2, 'property', 'context2');
    root.linkNode(nodeB, 'property', 'nodeB');

    context1.linkNode(nodeA, 'property', 'a');
    context2.linkNode(nodeB, 'property', 'b');

    nodeC.setBuilder(builder);

    const snapshot = await builder.createJSHeapSnapshot();

    const filter = new HeapSnapshotModel.HeapSnapshotModel.NodeFilter();
    filter.filterName = 'objectsRetainedByContexts';
    const aggregates = snapshot.aggregatesWithFilter(filter);
    const filteredNodeIndexes = new Set(Object.values(aggregates).flatMap(aggregate => aggregate.idxs));

    const context1Index = snapshot.nodeIndexForId(10)!;
    const context2Index = snapshot.nodeIndexForId(20)!;
    const nodeAIndex = snapshot.nodeIndexForId(30)!;
    const nodeBIndex = snapshot.nodeIndexForId(40)!;
    const nodeCIndex = snapshot.nodeIndexForId(50)!;

    // The three covered nodes should be context1, context2, and nodeA.
    // nodeB is not covered because it is also reachable directly from root (not only via contexts).
    // nodeC is not covered because it is unreachable from root.
    assert.strictEqual(filteredNodeIndexes.size, 3, 'only three nodes should be covered');

    assert.isTrue(filteredNodeIndexes.has(context1Index), 'context1 should be covered');
    assert.isTrue(filteredNodeIndexes.has(context2Index), 'context2 should be covered');
    assert.isTrue(filteredNodeIndexes.has(nodeAIndex), 'nodeA should be covered');
    assert.isFalse(filteredNodeIndexes.has(nodeBIndex), 'nodeB should NOT be covered');
    assert.isFalse(filteredNodeIndexes.has(nodeCIndex), 'nodeC (unreachable) should NOT be covered');
  });

  it('ignores weak edges when calculating dominators and retained sizes', async () => {
    // Mocking results of running the following code:
    // root = [new Uint8Array(1000), new Uint8Array(1000), new Uint8Array(1000)]
    const builder = new HeapSnapshotBuilder();
    const rootNode = builder.rootNode;

    const gcRootsNode = new HeapNode('(GC roots)');
    rootNode.linkNode(gcRootsNode, 'element');

    const windowNode = new HeapNode('Window', 20);
    rootNode.linkNode(windowNode, 'shortcut');
    gcRootsNode.linkNode(windowNode, 'element');

    const arrayNode = new HeapNode('Array', 10);
    windowNode.linkNode(arrayNode, 'property', 'root');
    let prevBufferNode: HeapNode|null = null;
    for (let i = 0; i < 3; i++) {
      const typedArrayNode = new HeapNode('Uint8Array', 100);
      arrayNode.linkNode(typedArrayNode, 'element');

      const bufferNode = new HeapNode('ArrayBuffer', 1000);
      typedArrayNode.linkNode(bufferNode, 'internal');
      if (prevBufferNode) {
        prevBufferNode.linkNode(bufferNode, 'weak', 'weak_next');
      }
      prevBufferNode = bufferNode;
    }

    const snapshot = await builder.createJSHeapSnapshot();
    const nodeFilter = new HeapSnapshotModel.HeapSnapshotModel.NodeFilter();
    const aggregates = snapshot.aggregatesWithFilter(nodeFilter);
    const arrayEntry = Object.entries(aggregates).find(([, aggregate]) => aggregate.name === 'Array');
    assert.exists(arrayEntry, '"Array" row');
    const [arrayClassKey, arrayAggregate] = arrayEntry;
    assert.strictEqual(arrayAggregate.count, 1);
    assert.strictEqual(arrayAggregate.maxRet, 3310);
    assert.strictEqual(arrayAggregate.self, 10);

    const arrayInstances =
        snapshot.createNodesProviderForClass(arrayClassKey, nodeFilter).serializeItemsRange(0, 100).items as
        HeapSnapshotModel.HeapSnapshotModel.Node[];
    assert.lengthOf(arrayInstances, 1);
    const arrayInstance = arrayInstances[0];
    assert.strictEqual(arrayInstance.distance, 2);
    assert.strictEqual(arrayInstance.retainedSize, 3310);
    assert.strictEqual(arrayInstance.selfSize, 10);

    const children = snapshot.createEdgesProvider(arrayInstance.nodeIndex).serializeItemsRange(0, 100).items as
        HeapSnapshotModel.HeapSnapshotModel.Edge[];
    assert.lengthOf(children, 3);
    for (const child of children) {
      assert.strictEqual(child.node.name, 'Uint8Array');
      assert.strictEqual(child.node.selfSize, 100);
      assert.strictEqual(child.node.retainedSize, 1100);
    }
  });

  it('ignores weak-only orphan nodes and shortcut links when calculating retained sizes', async () => {
    const builder = new HeapSnapshotBuilder();
    const rootNode = builder.rootNode;

    const gcRootsNode = new HeapNode('(GC roots)');
    rootNode.linkNode(gcRootsNode, 'element');

    const windowNode = new HeapNode('Window', 10);
    rootNode.linkNode(windowNode, 'shortcut');
    gcRootsNode.linkNode(windowNode, 'element');

    const orphanNode = new HeapNode('Orphan', 2000);
    windowNode.linkNode(orphanNode, 'weak', 'weak_ref');

    const orphanChildNode = new HeapNode('OrphanChild', 2000);
    orphanNode.linkNode(orphanChildNode, 'property', 'child');

    const aNode = new HeapNode('A', 300);
    windowNode.linkNode(aNode, 'property', 'a');

    const bNode = new HeapNode('B', 300);
    aNode.linkNode(bNode, 'property', 'b');
    orphanChildNode.linkNode(bNode, 'property', 'b');

    // Shortcut links should not affect retained sizes.
    rootNode.linkNode(windowNode, 'shortcut', 'w');
    rootNode.linkNode(aNode, 'shortcut', 'a');
    rootNode.linkNode(bNode, 'shortcut', 'b');
    rootNode.linkNode(orphanNode, 'shortcut', 'o');

    const snapshot = await builder.createJSHeapSnapshot();
    const statistics = snapshot.getStatistics();
    assert.strictEqual(statistics.total, 4610);
    assert.strictEqual(statistics.v8heap.total, 4610);

    const nodeFilter = new HeapSnapshotModel.HeapSnapshotModel.NodeFilter();
    const aggregates = snapshot.aggregatesWithFilter(nodeFilter);
    const expectedRows = [
      {name: 'A', count: 1, retainedSize: 300, selfSize: 300},
      {name: 'B', count: 1, retainedSize: 300, selfSize: 300},
      {name: 'Orphan', count: 1, retainedSize: 4000, selfSize: 2000},
      {name: 'OrphanChild', count: 1, retainedSize: 2000, selfSize: 2000},
    ];
    for (const expected of expectedRows) {
      const entry = Object.entries(aggregates).find(([, aggregate]) => aggregate.name === expected.name);
      assert.exists(entry, `"${expected.name}" row`);
      const [classKey, aggregate] = entry;
      assert.strictEqual(aggregate.count, expected.count, `${expected.name} count`);
      assert.strictEqual(aggregate.maxRet, expected.retainedSize, `${expected.name} aggregate retainedSize`);
      assert.strictEqual(aggregate.self, expected.selfSize, `${expected.name} aggregate selfSize`);

      const instances = snapshot.createNodesProviderForClass(classKey, nodeFilter).serializeItemsRange(0, 100).items as
          HeapSnapshotModel.HeapSnapshotModel.Node[];
      assert.lengthOf(instances, expected.count, `${expected.name} instances`);
      assert.strictEqual(instances[0].retainedSize, expected.retainedSize, `${expected.name} retainedSize`);
      assert.strictEqual(instances[0].selfSize, expected.selfSize, `${expected.name} selfSize`);
    }
  });

  describe('getDuplicateStrings', () => {
    it('finds duplicate strings and groups them', async () => {
      const builder = new HeapSnapshotBuilder();
      const root = builder.rootNode;

      const str1a = new HeapNode('str1', 10, 'string');
      const str1b = new HeapNode('str1', 10, 'string');
      root.linkNode(str1a, 'element');
      root.linkNode(str1b, 'element');

      const str2a = new HeapNode('str2', 20, 'string');
      const str2b = new HeapNode('str2', 20, 'string');
      root.linkNode(str2a, 'element');
      root.linkNode(str2b, 'element');

      const str3 = new HeapNode('str3', 30, 'string');
      root.linkNode(str3, 'element');

      const snapshot = await builder.createJSHeapSnapshot();
      const duplicates = snapshot.getDuplicateStrings();

      assert.lengthOf(duplicates, 2);

      assert.strictEqual(duplicates[0].value, 'str2');
      assert.strictEqual(duplicates[0].count, 2);
      assert.strictEqual(duplicates[0].totalSelfSize, 40);
      assert.strictEqual(duplicates[0].totalRetainedSize, 40);
      assert.lengthOf(duplicates[0].nodes, 2);

      assert.strictEqual(duplicates[1].value, 'str1');
      assert.strictEqual(duplicates[1].count, 2);
      assert.strictEqual(duplicates[1].totalSelfSize, 20);
      assert.strictEqual(duplicates[1].totalRetainedSize, 20);
      assert.lengthOf(duplicates[1].nodes, 2);
    });

    function markTruncated(node: HeapNode) {
      const truncNode = new HeapNode('bool', 0, 'number');
      const valueNode = new HeapNode('true', 0, 'number');
      node.linkNode(truncNode, 'internal', 'truncated');
      truncNode.linkNode(valueNode, 'internal', 'value');
    }

    it('groups truncated strings if they have same prefix, length and hash', async () => {
      const builder = new HeapSnapshotBuilder();
      const root = builder.rootNode;

      const str1 = new HeapNode('prefix...', 10, 'string');
      root.linkNode(str1, 'element');
      markTruncated(str1);
      addIntEdge(str1, 'length', 100);
      addIntEdge(str1, 'hash', 12345);

      const str2 = new HeapNode('prefix...', 10, 'string');
      root.linkNode(str2, 'element');
      markTruncated(str2);
      addIntEdge(str2, 'length', 100);
      addIntEdge(str2, 'hash', 12345);

      const snapshot = await builder.createJSHeapSnapshot();
      const duplicates = snapshot.getDuplicateStrings();

      assert.lengthOf(duplicates, 1);
      assert.strictEqual(duplicates[0].value, 'prefix...');
      assert.isTrue(duplicates[0].truncated);
      assert.strictEqual(duplicates[0].count, 2);
      assert.lengthOf(duplicates[0], 100);
      assert.strictEqual(duplicates[0].hash, 12345);
    });

    it('does not group truncated strings if they have different length', async () => {
      const builder = new HeapSnapshotBuilder();
      const root = builder.rootNode;

      const str1 = new HeapNode('prefix...', 10, 'string');
      root.linkNode(str1, 'element');
      markTruncated(str1);
      addIntEdge(str1, 'length', 100);
      addIntEdge(str1, 'hash', 12345);

      const str2 = new HeapNode('prefix...', 10, 'string');
      root.linkNode(str2, 'element');
      markTruncated(str2);
      addIntEdge(str2, 'length', 200);
      addIntEdge(str2, 'hash', 12345);

      const snapshot = await builder.createJSHeapSnapshot();
      const duplicates = snapshot.getDuplicateStrings();

      assert.lengthOf(duplicates, 0);
    });

    it('does not group truncated strings if they have different hash', async () => {
      const builder = new HeapSnapshotBuilder();
      const root = builder.rootNode;

      const str1 = new HeapNode('prefix...', 10, 'string');
      root.linkNode(str1, 'element');
      markTruncated(str1);
      addIntEdge(str1, 'length', 100);
      addIntEdge(str1, 'hash', 12345);

      const str2 = new HeapNode('prefix...', 10, 'string');
      root.linkNode(str2, 'element');
      markTruncated(str2);
      addIntEdge(str2, 'length', 100);
      addIntEdge(str2, 'hash', 54321);

      const snapshot = await builder.createJSHeapSnapshot();
      const duplicates = snapshot.getDuplicateStrings();

      assert.lengthOf(duplicates, 0);
    });

    it('does not group truncated strings with non-truncated strings', async () => {
      const builder = new HeapSnapshotBuilder();
      const root = builder.rootNode;

      const str1a = new HeapNode('prefix...', 10, 'string');
      root.linkNode(str1a, 'element');
      markTruncated(str1a);
      addIntEdge(str1a, 'length', 100);
      addIntEdge(str1a, 'hash', 12345);
      const str1b = new HeapNode('prefix...', 10, 'string');
      root.linkNode(str1b, 'element');
      markTruncated(str1b);
      addIntEdge(str1b, 'length', 100);
      addIntEdge(str1b, 'hash', 12345);

      const str2a = new HeapNode('prefix...', 10, 'string');
      root.linkNode(str2a, 'element');
      const str2b = new HeapNode('prefix...', 10, 'string');
      root.linkNode(str2b, 'element');

      const snapshot = await builder.createJSHeapSnapshot();
      const duplicates = snapshot.getDuplicateStrings();

      assert.lengthOf(duplicates, 2);

      assert.strictEqual(duplicates[0].value, 'prefix...');
      assert.isNotTrue(duplicates[0].truncated);
      assert.strictEqual(duplicates[0].count, 2);

      assert.strictEqual(duplicates[1].value, 'prefix...');
      assert.isTrue(duplicates[1].truncated);
      assert.strictEqual(duplicates[1].count, 2);
      assert.lengthOf(duplicates[1], 100);
      assert.strictEqual(duplicates[1].hash, 12345);
    });

    it('groups truncated strings with same prefix and length if hash is missing on both', async () => {
      const builder = new HeapSnapshotBuilder();
      const root = builder.rootNode;

      const str1 = new HeapNode('prefix...', 10, 'string');
      root.linkNode(str1, 'element');
      markTruncated(str1);
      addIntEdge(str1, 'length', 100);

      const str2 = new HeapNode('prefix...', 10, 'string');
      root.linkNode(str2, 'element');
      markTruncated(str2);
      addIntEdge(str2, 'length', 100);

      const str3 = new HeapNode('prefix...', 10, 'string');
      root.linkNode(str3, 'element');
      markTruncated(str3);
      addIntEdge(str3, 'length', 100);
      addIntEdge(str3, 'hash', 12345);

      const snapshot = await builder.createJSHeapSnapshot();
      const duplicates = snapshot.getDuplicateStrings();

      assert.lengthOf(duplicates, 1);
      assert.strictEqual(duplicates[0].value, 'prefix...');
      assert.isTrue(duplicates[0].truncated);
      assert.strictEqual(duplicates[0].count, 2);
      assert.lengthOf(duplicates[0], 100);
      assert.isUndefined(duplicates[0].hash);
    });

    it('groups truncated strings with same prefix if length and hash are missing on both', async () => {
      const builder = new HeapSnapshotBuilder();
      const root = builder.rootNode;

      const str1 = new HeapNode('prefix...', 10, 'string');
      root.linkNode(str1, 'element');
      markTruncated(str1);
      // No length, no hash

      const str2 = new HeapNode('prefix...', 10, 'string');
      root.linkNode(str2, 'element');
      markTruncated(str2);
      // No length, no hash

      const str3 = new HeapNode('prefix...', 10, 'string');
      root.linkNode(str3, 'element');
      markTruncated(str3);
      addIntEdge(str3, 'length', 100);

      const snapshot = await builder.createJSHeapSnapshot();
      const duplicates = snapshot.getDuplicateStrings();

      assert.lengthOf(duplicates, 1);
      assert.strictEqual(duplicates[0].value, 'prefix...');
      assert.isTrue(duplicates[0].truncated);
      assert.strictEqual(duplicates[0].count, 2);
      assert.isUndefined(duplicates[0].length);
      assert.isUndefined(duplicates[0].hash);
    });
  });

  it('nativeContextAttribution', async () => {
    const builder = new HeapSnapshotBuilder();
    const root = builder.rootNode;

    // Native Context 1
    const nc1 = new HeapNode('system / NativeContext / url1', 10, 'object', 10);
    root.linkNode(nc1, 'element');

    // Native Context 2
    const nc2 = new HeapNode('system / NativeContext / url2', 20, 'object', 20);
    root.linkNode(nc2, 'element');

    // Node owned by nc1
    const nodeA = new HeapNode('NodeA', 100, 'object', 100);
    nc1.linkNode(nodeA, 'property', 'a');

    // Node owned by nc2
    const nodeB = new HeapNode('NodeB', 200, 'object', 200);
    nc2.linkNode(nodeB, 'property', 'b');

    // Node shared by nc1 and nc2
    const nodeShared = new HeapNode('NodeShared', 300, 'object', 300);
    nc1.linkNode(nodeShared, 'property', 'shared');
    nc2.linkNode(nodeShared, 'property', 'shared');

    // Unattributed node (only reachable from root, not via native contexts)
    const nodeUnattributed = new HeapNode('NodeUnattributed', 400, 'object', 400);
    root.linkNode(nodeUnattributed, 'element');

    // Context chain attribution
    const context = new HeapNode('system / Context', 50, 'object', 50);
    context.setBuilder(builder);
    context.linkNode(nc1, 'internal', 'previous');
    nc1.linkNode(context, 'internal', 'context');

    const nodeViaContext = new HeapNode('NodeViaContext', 500, 'object', 500);
    context.linkNode(nodeViaContext, 'property', 'var');

    const snapshot = await builder.createJSHeapSnapshot();

    const nc1Index = snapshot.nodeIndexForId(10)!;
    const nc2Index = snapshot.nodeIndexForId(20)!;
    const nodeAIndex = snapshot.nodeIndexForId(100)!;
    const nodeBIndex = snapshot.nodeIndexForId(200)!;
    const nodeSharedIndex = snapshot.nodeIndexForId(300)!;
    const nodeUnattributedIndex = snapshot.nodeIndexForId(400)!;
    const contextIndex = snapshot.nodeIndexForId(50)!;
    const nodeViaContextIndex = snapshot.nodeIndexForId(500)!;

    // NC1 should own itself
    assert.strictEqual(snapshot.nodeNativeContext(nc1Index), nc1Index, 'NC1 owns itself');
    // NC2 should own itself
    assert.strictEqual(snapshot.nodeNativeContext(nc2Index), nc2Index, 'NC2 owns itself');

    // NodeA should be owned by NC1
    assert.strictEqual(snapshot.nodeNativeContext(nodeAIndex), nc1Index, 'NodeA owned by NC1');
    // NodeB should be owned by NC2
    assert.strictEqual(snapshot.nodeNativeContext(nodeBIndex), nc2Index, 'NodeB owned by NC2');

    // NodeShared should be SHARED (-2)
    assert.strictEqual(snapshot.nodeNativeContext(nodeSharedIndex), -2, 'NodeShared is shared');

    // NodeUnattributed should be UNATTRIBUTED (-1)
    assert.strictEqual(snapshot.nodeNativeContext(nodeUnattributedIndex), -1, 'NodeUnattributed is unattributed');

    // Context should be owned by NC1 (via fixed owner/context owner map)
    assert.strictEqual(snapshot.nodeNativeContext(contextIndex), nc1Index, 'Context owned by NC1');

    // NodeViaContext should be owned by NC1 (propagated from Context)
    assert.strictEqual(snapshot.nodeNativeContext(nodeViaContextIndex), nc1Index, 'NodeViaContext owned by NC1');
  });

  it('nativeContextAttributionViaMetaMap', async () => {
    const builder = new HeapSnapshotBuilder();
    const root = builder.rootNode;

    // Native Context
    const nc = new HeapNode('system / NativeContext', 10, 'object', 10);
    root.linkNode(nc, 'element');

    // MapMap (meta-map)
    const mm = new HeapNode('MapMap', 20, 'object', 20);
    root.linkNode(mm, 'element');
    mm.linkNode(nc, 'internal', 'native_context');

    // Map
    const m = new HeapNode('Map', 30, 'object', 30);
    root.linkNode(m, 'element');
    m.linkNode(mm, 'internal', 'map');

    // JSObject
    const o = new HeapNode('JSObject', 100, 'object', 100);
    root.linkNode(o, 'element');
    o.linkNode(m, 'internal', 'map');

    const snapshot = await builder.createJSHeapSnapshot();

    const ncIndex = snapshot.nodeIndexForId(10)!;
    const oIndex = snapshot.nodeIndexForId(100)!;

    // O should be owned by NC because O -> M -> MM -> NC
    assert.strictEqual(snapshot.nodeNativeContext(oIndex), ncIndex, 'JSObject owned by NC via meta-map');
  });

  it('attributes objects to detached native contexts via meta-map links', async () => {
    const builder = new HeapSnapshotBuilder();
    const root = builder.rootNode;

    const nc = new HeapNode('Detached system / NativeContext', 10, 'object', 10);
    root.linkNode(nc, 'element');

    const mm = new HeapNode('MapMap', 20, 'object', 20);
    root.linkNode(mm, 'element');
    mm.linkNode(nc, 'internal', 'native_context');

    const m = new HeapNode('Map', 30, 'object', 30);
    root.linkNode(m, 'element');
    m.linkNode(mm, 'internal', 'map');

    const o = new HeapNode('JSObject', 100, 'object', 100);
    root.linkNode(o, 'element');
    o.linkNode(m, 'internal', 'map');

    const snapshot = await builder.createJSHeapSnapshot();
    const ncIndex = snapshot.nodeIndexForId(10)!;
    const oIndex = snapshot.nodeIndexForId(100)!;

    assert.strictEqual(snapshot.nodeNativeContext(oIndex), ncIndex, 'JSObject owned by detached NC via meta-map');

    const info = snapshot.getNativeContextSizes();
    assert.deepEqual(info.nativeContexts, [
      {
        nodeId: 10,
        nodeIndex: ncIndex,
        nodeName: 'Detached system / NativeContext',
        attributedSize: 160,
        retainedSize: 10,
        selfSize: 10,
      },
    ]);
  });

  it('correctly calculates getRetainedByContextSummary', async () => {
    const builder = new HeapSnapshotBuilder();
    const root = builder.rootNode;

    const context1 = new HeapNode('system / Context', 10, 'object', 10);
    const context2 = new HeapNode('system / Context', 20, 'object', 20);
    const nodeA = new HeapNode('NodeA', 30, 'object', 30);
    const nodeB = new HeapNode('NodeB', 40, 'object', 40);

    // Zero self-size nodes should be excluded from counts and sizes
    const zeroSizeRetainedNode = new HeapNode('ZeroSizeRetained', 0, 'object', 0);
    const zeroSizeNotRetainedNode = new HeapNode('ZeroSizeNotRetained', 0, 'object', 0);
    const zeroSizeContext = new HeapNode('system / Context', 0, 'object', 0);

    root.linkNode(context1, 'property', 'context1');
    root.linkNode(context2, 'property', 'context2');
    root.linkNode(nodeB, 'property', 'nodeB');
    root.linkNode(zeroSizeNotRetainedNode, 'property', 'zeroNotRetained');
    root.linkNode(zeroSizeContext, 'property', 'zeroContext');

    context1.linkNode(nodeA, 'property', 'a');
    context1.linkNode(zeroSizeRetainedNode, 'property', 'zeroRetained');
    context2.linkNode(nodeB, 'property', 'b');

    const snapshot = await builder.createJSHeapSnapshot();

    const summary = snapshot.getRetainedByContextSummary();
    assert.strictEqual(summary.contextCount, 2);
    assert.strictEqual(summary.retainedByContextSize, 60);  // context1 (10) + context2 (20) + nodeA (30)
    assert.strictEqual(summary.retainedByContextCount, 3);
    assert.strictEqual(summary.notRetainedByContextSize, 40);  // nodeB (40)
    assert.strictEqual(summary.notRetainedByContextCount, 1);
    assert.strictEqual(summary.totalSize, 100);
  });

  it('does not attribute objects to non-native contexts via meta-map links', async () => {
    const builder = new HeapSnapshotBuilder();
    const root = builder.rootNode;

    const nc = new HeapNode('system / NativeContext', 10, 'object', 10);
    root.linkNode(nc, 'element');

    const notNativeContext = new HeapNode('NotNativeContext', 20, 'object', 20);
    root.linkNode(notNativeContext, 'element');

    const mm = new HeapNode('MapMap', 30, 'object', 30);
    root.linkNode(mm, 'element');
    mm.linkNode(notNativeContext, 'internal', 'native_context');

    const m = new HeapNode('Map', 40, 'object', 40);
    root.linkNode(m, 'element');
    m.linkNode(mm, 'internal', 'map');

    const o = new HeapNode('JSObject', 100, 'object', 100);
    root.linkNode(o, 'element');
    o.linkNode(m, 'internal', 'map');

    const snapshot = await builder.createJSHeapSnapshot();
    const ncIndex = snapshot.nodeIndexForId(10)!;
    const oIndex = snapshot.nodeIndexForId(100)!;

    assert.strictEqual(snapshot.nodeNativeContext(oIndex), -1, 'JSObject should not be owned by a non-native context');

    const info = snapshot.getNativeContextSizes();
    assert.deepEqual(info.nativeContexts, [
      {
        nodeId: 10,
        nodeIndex: ncIndex,
        nodeName: 'system / NativeContext',
        attributedSize: 10,
        retainedSize: 10,
        selfSize: 10,
      },
    ]);
    assert.isAtLeast(info.noAttributionSize, 100, 'Unattributed size should include JSObject');
  });

  it('can calculate native contexts and their sizes', async () => {
    const builder = new HeapSnapshotBuilder();
    const root = builder.rootNode;

    // Native Context 1
    const nc1 = new HeapNode('system / NativeContext', 10, 'object', 10);
    root.linkNode(nc1, 'element');

    // Native Context 2 (starts with prefix)
    const nc2 = new HeapNode('system / NativeContext / https://example.com', 20, 'object', 20);
    root.linkNode(nc2, 'element');

    // Meta-map pointing to NC1
    const mm1 = new HeapNode('MapMap1', 30, 'object', 30);
    root.linkNode(mm1, 'element');
    mm1.linkNode(nc1, 'internal', 'native_context');

    // Map pointing to MM1
    const m1 = new HeapNode('Map1', 40, 'object', 40);
    root.linkNode(m1, 'element');
    m1.linkNode(mm1, 'internal', 'map');

    // JSObject pointing to Map1 (attributed to NC1)
    const o1 = new HeapNode('JSObject1', 100, 'object', 100);
    root.linkNode(o1, 'element');
    o1.linkNode(m1, 'internal', 'map');

    // Unattributed node (size 300, not linked to any map or native context)
    const unattributedNode = new HeapNode('UnattributedNode', 300, 'object', 300);
    root.linkNode(unattributedNode, 'element');

    // Shared object (size 400, linked from both NC1 and NC2)
    const sharedObj = new HeapNode('SharedObject', 400, 'object', 400);
    nc1.linkNode(sharedObj, 'element');
    nc2.linkNode(sharedObj, 'element');

    const snapshot = await builder.createJSHeapSnapshot();

    // 1. Verify getNativeContextSizes returns native contexts with correct sizes
    const info = snapshot.getNativeContextSizes();
    assert.lengthOf(info.nativeContexts, 2, 'Should find 2 native contexts');

    const nc1Index = snapshot.nodeIndexForId(10)!;
    const nc2Index = snapshot.nodeIndexForId(20)!;
    assert.deepEqual(info.nativeContexts, [
      {
        nodeId: 10,
        nodeIndex: nc1Index,
        nodeName: 'system / NativeContext',
        attributedSize: 180,
        retainedSize: 10,
        selfSize: 10,
      },
      {
        nodeId: 20,
        nodeIndex: nc2Index,
        nodeName: 'system / NativeContext / https://example.com',
        attributedSize: 20,
        retainedSize: 20,
        selfSize: 20,
      },
    ]);

    assert.strictEqual(info.sharedSize, 400, 'Shared size should be 400');
    assert.strictEqual(info.noAttributionSize, 300, 'No attribution size should be 300');
  });

  it('can filter objects by native context', async () => {
    const builder = new HeapSnapshotBuilder();
    const root = builder.rootNode;

    // Native Context 1
    const nc1 = new HeapNode('system / NativeContext', 10, 'object', 10);
    root.linkNode(nc1, 'element');

    // Native Context 2 (starts with prefix)
    const nc2 = new HeapNode('system / NativeContext / https://example.com', 20, 'object', 20);
    root.linkNode(nc2, 'element');

    // Meta-map pointing to NC1
    const mm1 = new HeapNode('MapMap1', 30, 'object', 30);
    root.linkNode(mm1, 'element');
    mm1.linkNode(nc1, 'internal', 'native_context');

    // Map pointing to MM1
    const m1 = new HeapNode('Map1', 40, 'object', 40);
    root.linkNode(m1, 'element');
    m1.linkNode(mm1, 'internal', 'map');

    // JSObject pointing to Map1 (attributed to NC1)
    const o1 = new HeapNode('JSObject1', 100, 'object', 100);
    root.linkNode(o1, 'element');
    o1.linkNode(m1, 'internal', 'map');

    // Unattributed node (size 300, not linked to any map or native context)
    const unattributedNode = new HeapNode('UnattributedNode', 300, 'object', 300);
    root.linkNode(unattributedNode, 'element');

    // Shared object (size 400, linked from both NC1 and NC2)
    const sharedObj = new HeapNode('SharedObject', 400, 'object', 400);
    nc1.linkNode(sharedObj, 'element');
    nc2.linkNode(sharedObj, 'element');

    const snapshot = await builder.createJSHeapSnapshot();
    const nc1Index = snapshot.nodeIndexForId(10)!;

    // Filter for NC1
    const filter1 = new HeapSnapshotModel.HeapSnapshotModel.NodeFilter();
    filter1.filterName = `nativeContext_${nc1Index}`;
    const aggregates1 = snapshot.aggregatesWithFilter(filter1);
    const indexes1 = new Set(Object.values(aggregates1).flatMap(a => a.idxs));

    assert.isTrue(indexes1.has(snapshot.nodeIndexForId(10)!), 'NC1 should be in NC1 aggregates');
    assert.isTrue(indexes1.has(snapshot.nodeIndexForId(100)!), 'JSObject1 should be in NC1 aggregates');
    assert.isTrue(indexes1.has(snapshot.nodeIndexForId(40)!), 'Map1 should be in NC1 aggregates (propagated)');
    assert.isFalse(indexes1.has(snapshot.nodeIndexForId(20)!), 'NC2 should NOT be in NC1 aggregates');
    assert.isFalse(indexes1.has(snapshot.rootNodeIndex), 'Root should NOT be in NC1 aggregates');

    // Filter for noNativeContext
    const filterNoNc = new HeapSnapshotModel.HeapSnapshotModel.NodeFilter();
    filterNoNc.filterName = 'noNativeContext';
    const aggregatesNoNc = snapshot.aggregatesWithFilter(filterNoNc);
    const indexesNoNc = new Set(Object.values(aggregatesNoNc).flatMap(a => a.idxs));

    assert.isTrue(indexesNoNc.has(snapshot.nodeIndexForId(300)!),
                  'UnattributedNode should be in noNativeContext aggregates');
    assert.isFalse(indexesNoNc.has(snapshot.nodeIndexForId(100)!),
                   'JSObject1 should NOT be in noNativeContext aggregates');

    // Filter for sharedNativeContext
    const filterShared = new HeapSnapshotModel.HeapSnapshotModel.NodeFilter();
    filterShared.filterName = 'sharedNativeContext';
    const aggregatesShared = snapshot.aggregatesWithFilter(filterShared);
    const indexesShared = new Set(Object.values(aggregatesShared).flatMap(a => a.idxs));

    assert.isTrue(indexesShared.has(snapshot.nodeIndexForId(400)!),
                  'SharedObject should be in sharedNativeContext aggregates');
    assert.isFalse(indexesShared.has(snapshot.nodeIndexForId(100)!),
                   'JSObject1 should NOT be in sharedNativeContext aggregates');
  });

  it('heapSnapshotGetObjectInfo', async () => {
    const snapshot =
        await HeapSnapshotWorker.HeapSnapshot.createJSHeapSnapshotForTesting(createHeapSnapshotMockWithDetachedness());

    // Root node
    const rootInfo = snapshot.getObjectInfo(0);

    // Window node
    const windowInfo = snapshot.getObjectInfo(8);

    assert.deepEqual(rootInfo, {
      id: 1,
      name: '',
      type: 'hidden',
      nodeIndex: 0,
      detachedness: HeapSnapshotModel.HeapSnapshotModel.DOMLinkState.UNKNOWN,
      selfSize: 0,
      retainedSize: 8,
      distance: HeapSnapshotModel.HeapSnapshotModel.baseSystemDistance,
      edgeCount: 1,
      retainerCount: 0,
    });

    assert.deepEqual(windowInfo, {
      id: 2,
      name: 'Window',
      type: 'object',
      nodeIndex: 8,
      detachedness: HeapSnapshotModel.HeapSnapshotModel.DOMLinkState.DETACHED,
      selfSize: 8,
      retainedSize: 8,
      distance: 1,
      edgeCount: 0,
      retainerCount: 1,
    });

    assert.throws(() => snapshot.getObjectInfo(5), 'Invalid nodeIndex 5');
  });

  describe('analyzeContexts', () => {
    interface EmbeddedScopeMock {
      scopeId: number;
      depth?: number;
      contextVars?: string[];
      uses?: Array<{declaringScopeId: number, slotIndex: number}>;
    }

    interface ScriptMock {
      /** Name identifying the script within the snapshot, also used as its script name. */
      name: string;
      /** Embedded scope metadata of this script. The script has none when undefined. */
      scopes?: EmbeddedScopeMock[];
    }

    /**
     * Edges whose absence changes how the analysis treats an object are required, so that every
     * fixture spells out whether such an edge exists.
     */
    interface ScopeInfoMock {
      /** Name identifying this object within the snapshot. */
      name: string;
      /** `scope_id` edge, which ties the ScopeInfo to its embedded scope. */
      scopeId: number;
      /** Name of the ScopeInfo linked through `outer_scope_info`. */
      outerScopeInfo: string|undefined;
      /** Defaults to `name`. */
      functionName?: string;
      startPosition?: number;
      endPosition?: number;
    }

    interface SharedFunctionInfoMock {
      /** Name identifying this object within the snapshot. */
      name: string;
      /** Name of the ScopeInfo linked through `name_or_scope_info`. */
      scopeInfo: string;
      /**
       * Name of the script linked through `script`. The script also lists this SharedFunctionInfo
       * in its `infos`. These are the only edges tying any of the objects below to a script.
       */
      script: string;
      /** `scope_id` edge, which is how closures of this function are attributed to a scope. */
      scopeId: number;
    }

    interface ContextMock {
      /** Name identifying this object within the snapshot. */
      name: string;
      /** Name of the ScopeInfo linked through `scope_info`. */
      scopeInfo: string;
      /** Name of the Context linked through `previous`. */
      previous?: string;
      /** Context-typed fields of the Context object. */
      fields: Array<{name: string, value: string, type?: string}>;
    }

    interface ClosureMock {
      /** Name identifying this object within the snapshot. */
      name: string;
      /** Name of the SharedFunctionInfo linked through `shared`. */
      sfi: string;
      /** Name of the Context linked through `context`. */
      context: string;
    }

    interface SnapshotMock {
      scripts: ScriptMock[];
      scopeInfos: ScopeInfoMock[];
      sfis: SharedFunctionInfoMock[];
      contexts: ContextMock[];
      closures: ClosureMock[];
    }

    /**
     * Builds a snapshot out of explicitly declared objects. Names must be unique across the whole
     * snapshot and are how objects reference each other. Embedded scope metadata is only emitted
     * when at least one script declares scopes, so a snapshot taken by a V8 version without scope
     * metadata can be simulated by omitting `scopes` everywhere.
     *
     * Returns the snapshot along with a lookup from object name to node id.
     */
    async function createContextSnapshot(snapshotMock: SnapshotMock) {
      const builder = new HeapSnapshotBuilder();
      const nodesByName = new Map<string, HeapNode>();
      let nextNodeId = 300;

      function addNode(name: string, objectName: string, type: string, selfSize = 0): HeapNode {
        assert.isFalse(nodesByName.has(name), `Object names must be unique, but '${name}' is used twice`);
        const heapNode = new HeapNode(objectName, selfSize, type, nextNodeId++);
        builder.rootNode.linkNode(heapNode, 'element');
        nodesByName.set(name, heapNode);
        return heapNode;
      }

      function node(name: string): HeapNode {
        const heapNode = nodesByName.get(name);
        assert.isDefined(heapNode, `Snapshot has no object named '${name}'`);
        return heapNode!;
      }

      // Create every object first, so that references between them can be resolved by name below.
      for (const scriptMock of snapshotMock.scripts) {
        addNode(scriptMock.name, `system / Script / ${scriptMock.name}`, 'code');
      }
      for (const scopeInfoMock of snapshotMock.scopeInfos) {
        addNode(scopeInfoMock.name, 'system / ScopeInfo', 'code');
      }
      for (const sfiMock of snapshotMock.sfis) {
        addNode(sfiMock.name, `system / SharedFunctionInfo / ${sfiMock.name}`, 'code');
      }
      for (const contextMock of snapshotMock.contexts) {
        addNode(contextMock.name, `system / Context / ${contextMock.name}`, 'object', contextMock.fields.length);
      }
      for (const closureMock of snapshotMock.closures) {
        addNode(closureMock.name, closureMock.name, 'closure');
      }

      snapshotMock.scripts.forEach((scriptMock, scriptIndex) => {
        addIntEdge(node(scriptMock.name), 'id', scriptIndex + 1);
      });

      for (const scopeInfoMock of snapshotMock.scopeInfos) {
        const scopeInfo = node(scopeInfoMock.name);
        addIntEdge(scopeInfo, 'scope_id', scopeInfoMock.scopeId);
        addIntEdge(scopeInfo, 'start_position', scopeInfoMock.startPosition ?? 14);
        addIntEdge(scopeInfo, 'end_position', scopeInfoMock.endPosition ?? 67);
        const functionName = scopeInfoMock.functionName ?? scopeInfoMock.name;
        scopeInfo.linkNode(new HeapNode(functionName, 0, 'string'), 'internal', 'function_name');
        if (scopeInfoMock.outerScopeInfo !== undefined) {
          scopeInfo.linkNode(node(scopeInfoMock.outerScopeInfo), 'internal', 'outer_scope_info');
        }
      }

      // Script lists the SharedFunctionInfos of its functions in `infos`.
      const infosByScript = new Map<string, HeapNode>();
      function infosOf(scriptName: string): HeapNode {
        let infos = infosByScript.get(scriptName);
        if (!infos) {
          infos = new HeapNode('system / WeakFixedArray', 0, 'array');
          node(scriptName).linkNode(infos, 'internal', 'infos');
          infosByScript.set(scriptName, infos);
        }
        return infos;
      }

      for (const sfiMock of snapshotMock.sfis) {
        const sfi = node(sfiMock.name);
        sfi.linkNode(node(sfiMock.scopeInfo), 'internal', 'name_or_scope_info');
        sfi.linkNode(node(sfiMock.script), 'internal', 'script');
        addIntEdge(sfi, 'scope_id', sfiMock.scopeId);
        infosOf(sfiMock.script).linkNode(sfi, 'weak');
      }

      for (const contextMock of snapshotMock.contexts) {
        const context = node(contextMock.name);
        context.linkNode(node(contextMock.scopeInfo), 'internal', 'scope_info');
        if (contextMock.previous !== undefined) {
          context.linkNode(node(contextMock.previous), 'internal', 'previous');
        }
        for (const field of contextMock.fields) {
          context.linkNode(new HeapNode(field.value, 0, field.type ?? 'number'), 'context', field.name);
        }
      }

      for (const closureMock of snapshotMock.closures) {
        const closure = node(closureMock.name);
        closure.linkNode(node(closureMock.sfi), 'internal', 'shared');
        closure.linkNode(node(closureMock.context), 'internal', 'context');
      }

      const rawSnapshot = builder.generateSnapshot();

      const scopesArray: number[] = [];
      const varsArray: number[] = [];
      const usesArray: number[] = [];
      let hasScopeMetadata = false;

      for (const scriptMock of snapshotMock.scripts) {
        if (!scriptMock.scopes) {
          continue;
        }
        hasScopeMetadata = true;
        const scriptNodeIndex = builder.nodes.indexOf(node(scriptMock.name)) * builder.nodeFieldsCount;
        for (const scope of scriptMock.scopes) {
          const vars = scope.contextVars ?? [];
          const uses = scope.uses ?? [];
          scopesArray.push(
              scriptNodeIndex,
              scope.scopeId,
              scope.depth ?? 0,
              vars.length,
              uses.length,
          );
          for (const varName of vars) {
            varsArray.push(builder.lookupOrAddString(varName));
          }
          for (const use of uses) {
            usesArray.push(use.declaringScopeId, use.slotIndex);
          }
        }
      }

      if (hasScopeMetadata) {
        rawSnapshot.snapshot.meta.scope_fields = [
          'script_node_index',
          'scope_id',
          'depth',
          'scope_context_vars_count',
          'scope_uses_count',
        ];
        rawSnapshot.snapshot.meta.scope_context_var_fields = ['name'];
        rawSnapshot.snapshot.meta.scope_use_fields = ['declaring_scope_id', 'slot_index'];

        rawSnapshot.strings = builder.strings.slice();
        const profile = rawSnapshot as unknown as HeapSnapshotWorker.HeapSnapshot.Profile;
        profile.scopes = scopesArray;
        profile.scope_context_vars = varsArray;
        profile.scope_uses = usesArray;
      }

      const parsedSnapshot = postprocessHeapSnapshotMock(rawSnapshot);
      const snapshot = await HeapSnapshotWorker.HeapSnapshot.createJSHeapSnapshotForTesting(parsedSnapshot);
      return {snapshot, nodeId: (name: string): number => node(name).id!};
    }

    function expectedScriptWithoutScopes(
        snapshot: HeapSnapshotWorker.HeapSnapshot.JSHeapSnapshot, scriptNodeId: number, scriptName: string,
        contextCount: number): HeapSnapshotModel.HeapSnapshotModel.ScriptWithoutScopes {
      return {
        scriptNodeIndex: snapshot.nodeIndexForId(scriptNodeId)!,
        scriptNodeId,
        scriptName,
        contextCount,
      };
    }

    function deadFieldNamesOfSingleContext(scope: HeapSnapshotModel.HeapSnapshotModel.ScopeAnalysis): string[] {
      assert.lengthOf(scope.contexts, 1);
      return scope.contexts[0].deadFields.map(field => field.name);
    }

    /** Target of the internal edge named `edgeName` of the node with `nodeId`, for fixture self-checks. */
    function internalEdgeTarget(snapshot: HeapSnapshotWorker.HeapSnapshot.JSHeapSnapshot, nodeId: number,
                                edgeName: string): HeapSnapshotWorker.HeapSnapshot.HeapSnapshotNode|undefined {
      const nodeIndex = snapshot.nodeIndexForId(nodeId);
      assert.isDefined(nodeIndex, `Snapshot has no node with id ${nodeId}`);
      return snapshot.createNode(nodeIndex!).findInternalEdgeTarget(edgeName);
    }

    /**
     * A heap for one script whose function captures two variables in its context. Two sibling
     * functions each read one of them, but only the function reading `liveVar` has been
     * instantiated, so `deadVar` is the only dead field.
     *
     * Tests derive their fixture from this heap by overriding or dropping the parts they are about,
     * so that each test only spells out what makes it different.
     */
    function baseSnapshotMock(): SnapshotMock {
      return {
        scripts: [{
          name: 'test.js',
          scopes: [
            {scopeId: 100, contextVars: ['liveVar', 'deadVar']},
            {scopeId: 101, depth: 1, uses: [{declaringScopeId: 100, slotIndex: 0}]},
            {scopeId: 102, depth: 1, uses: [{declaringScopeId: 100, slotIndex: 1}]},
          ],
        }],
        scopeInfos: [
          {name: 'fn', scopeId: 100, outerScopeInfo: undefined},
          {name: 'liveReader', scopeId: 101, outerScopeInfo: 'fn'},
          {name: 'deadReader', scopeId: 102, outerScopeInfo: 'fn'},
        ],
        sfis: [
          {name: 'fnSfi', scopeInfo: 'fn', script: 'test.js', scopeId: 100},
          {name: 'liveReaderSfi', scopeInfo: 'liveReader', script: 'test.js', scopeId: 101},
          {name: 'deadReaderSfi', scopeInfo: 'deadReader', script: 'test.js', scopeId: 102},
        ],
        contexts: [{
          name: 'fnCall',
          scopeInfo: 'fn',
          fields: [
            {name: 'liveVar', value: '1'},
            {name: 'deadVar', value: '2'},
          ],
        }],
        closures: [{name: 'liveReaderClosure', sfi: 'liveReaderSfi', context: 'fnCall'}],
      };
    }

    /** Looks up a declared object of the base snapshot, so that a test can override it. */
    function byName<T extends {name: string}>(mocks: T[], name: string): T {
      const mock = mocks.find(candidate => candidate.name === name);
      assert.isDefined(mock, `Base snapshot has no object named '${name}'`);
      return mock!;
    }

    /** Adds a second script with a single context, used to tell scripts apart in the analysis. */
    function addSecondScript(snapshotMock: SnapshotMock, scriptName: string) {
      snapshotMock.scripts.push({name: scriptName});
      snapshotMock.scopeInfos.push({name: 'otherFn', scopeId: 200, outerScopeInfo: undefined});
      snapshotMock.sfis.push({name: 'otherFnSfi', scopeInfo: 'otherFn', script: scriptName, scopeId: 200});
      snapshotMock.contexts.push({name: 'otherCall', scopeInfo: 'otherFn', fields: []});
      snapshotMock.closures.push({name: 'otherClosure', sfi: 'otherFnSfi', context: 'otherCall'});
    }

    it('reports a field as dead when only an uninstantiated function reads it', async () => {
      const {snapshot} = await createContextSnapshot(baseSnapshotMock());
      const analysis = snapshot.analyzeContexts();

      assert.lengthOf(analysis.scopes, 1);
      assert.deepEqual(deadFieldNamesOfSingleContext(analysis.scopes[0]), ['deadVar']);
    });

    it('resolves the script of a block ScopeInfo through outer_scope_info', async () => {
      const snapshotMock = baseSnapshotMock();
      snapshotMock.scripts[0].scopes!.push({scopeId: 103, depth: 1, contextVars: ['blockDead']});
      // Blocks have no SharedFunctionInfo, so the script of the block ScopeInfo can only be
      // resolved by walking `outer_scope_info`.
      snapshotMock.scopeInfos.push({name: 'block', scopeId: 103, outerScopeInfo: 'fn'});
      snapshotMock.contexts.push(
          {name: 'blockEntry', scopeInfo: 'block', previous: 'fnCall', fields: [{name: 'blockDead', value: '3'}]});
      const {snapshot, nodeId} = await createContextSnapshot(snapshotMock);
      assert.isDefined(internalEdgeTarget(snapshot, nodeId('block'), 'outer_scope_info'),
                       'Fixture is expected to have a ScopeInfo with outer_scope_info');

      const analysis = snapshot.analyzeContexts();

      assert.lengthOf(analysis.scopes, 2);
      const blockScope = analysis.scopes.find(scope => scope.scopeInfoNodeId === nodeId('block'));
      assert.isDefined(blockScope, 'Block scope is expected to be analyzed');
      assert.strictEqual(blockScope!.scriptName, 'test.js');
      assert.strictEqual(blockScope!.scriptNodeId, nodeId('test.js'));
      assert.deepEqual(deadFieldNamesOfSingleContext(blockScope!), ['blockDead']);
      assert.isEmpty(analysis.scriptsWithoutScopes);
    });

    it('ignores context fields missing from variable definitions', async () => {
      const snapshotMock = baseSnapshotMock();
      byName(snapshotMock.contexts, 'fnCall').fields.push({name: 'missingVar', value: '3'});
      const {snapshot} = await createContextSnapshot(snapshotMock);
      const analysis = snapshot.analyzeContexts();

      assert.isEmpty(analysis.scriptsWithoutScopes);
      assert.lengthOf(analysis.scopes, 1);
      assert.deepEqual(deadFieldNamesOfSingleContext(analysis.scopes[0]), ['deadVar']);
    });

    it('does not report scripts whose scope metadata lacks the matching scope', async () => {
      const snapshotMock = baseSnapshotMock();
      snapshotMock.scopeInfos.push({name: 'unmatchedFn', scopeId: 999, outerScopeInfo: undefined});
      snapshotMock.sfis.push({name: 'unmatchedFnSfi', scopeInfo: 'unmatchedFn', script: 'test.js', scopeId: 999});
      snapshotMock.contexts.push(
          {name: 'unmatchedCall', scopeInfo: 'unmatchedFn', fields: [{name: 'unmatchedVar', value: '3'}]});
      snapshotMock.closures.push({name: 'unmatchedClosure', sfi: 'unmatchedFnSfi', context: 'unmatchedCall'});
      const {snapshot} = await createContextSnapshot(snapshotMock);
      const analysis = snapshot.analyzeContexts();

      assert.lengthOf(analysis.scopes, 1);
      assert.deepEqual(deadFieldNamesOfSingleContext(analysis.scopes[0]), ['deadVar']);
      assert.isEmpty(analysis.scriptsWithoutScopes);
    });

    it('reports every script when the snapshot has no scope metadata', async () => {
      const snapshotMock = baseSnapshotMock();
      delete snapshotMock.scripts[0].scopes;
      addSecondScript(snapshotMock, 'other.js');
      const {snapshot, nodeId} = await createContextSnapshot(snapshotMock);
      const analysis = snapshot.analyzeContexts();

      assert.isEmpty(analysis.scopes);
      assert.deepEqual(analysis.scriptsWithoutScopes, [
        expectedScriptWithoutScopes(snapshot, nodeId('test.js'), 'test.js', 1),
        expectedScriptWithoutScopes(snapshot, nodeId('other.js'), 'other.js', 1),
      ]);
    });

    it('reports only the scripts that lack embedded scopes', async () => {
      const snapshotMock = baseSnapshotMock();
      addSecondScript(snapshotMock, 'without-scopes.js');
      const {snapshot, nodeId} = await createContextSnapshot(snapshotMock);
      const analysis = snapshot.analyzeContexts();

      assert.lengthOf(analysis.scopes, 1);
      assert.strictEqual(analysis.scopes[0].scriptName, 'test.js');
      assert.deepEqual(deadFieldNamesOfSingleContext(analysis.scopes[0]), ['deadVar']);
      assert.deepEqual(analysis.scriptsWithoutScopes,
                       [expectedScriptWithoutScopes(snapshot, nodeId('without-scopes.js'), 'without-scopes.js', 1)]);
    });

    it('counts every context of a script without scope metadata', async () => {
      const snapshotMock = baseSnapshotMock();
      delete snapshotMock.scripts[0].scopes;
      snapshotMock.contexts.push({name: 'secondCall', scopeInfo: 'fn', fields: []});
      snapshotMock.closures.push({name: 'secondCallClosure', sfi: 'fnSfi', context: 'secondCall'});
      const {snapshot, nodeId} = await createContextSnapshot(snapshotMock);
      const analysis = snapshot.analyzeContexts();

      // Both `fnCall` and `secondCall` are counted.
      assert.deepEqual(analysis.scriptsWithoutScopes,
                       [expectedScriptWithoutScopes(snapshot, nodeId('test.js'), 'test.js', 2)]);
    });
  });

  describe('getStatistics', () => {
    it('calculates heap snapshot statistics across node types', async () => {
      const builder = new HeapSnapshotBuilder();
      let size = 1;
      let multiplier = 1;
      for (const type of builder.nodeTypesArray) {
        if (type === 'synthetic' || type === 'number') {
          continue;
        }
        const node = new HeapNode(type, size * multiplier, type);
        builder.rootNode.linkNode(node, 'internal', type + 'Link');
        ++multiplier;
        size *= 10;
      }

      const jsArrayNode = new HeapNode('Array', 8, 'object');
      builder.rootNode.linkNode(jsArrayNode, 'internal', 'JSArrayLink');
      const jsArrayElementsNode = new HeapNode('', 12, 'array');
      jsArrayNode.linkNode(jsArrayElementsNode, 'internal', 'elements');

      const gcRootsNode = new HeapNode('(GC roots)', 0, 'synthetic');
      builder.rootNode.linkNode(gcRootsNode, 'internal', '0');
      const strongRootsNode = new HeapNode('(Strong roots)', 0, 'synthetic');
      gcRootsNode.linkNode(strongRootsNode, 'internal', '0');
      const systemObjectNode = new HeapNode('SystemObject', 900000000, 'object');
      strongRootsNode.linkNode(systemObjectNode, 'internal', '0');

      builder.extraNativeBytes = 10;
      const snapshot = await builder.createJSHeapSnapshot();

      assert.deepEqual(snapshot.getStatistics(), {
        total: 1887654351,
        native: {
          total: 80000010,
          typedArrays: 0,
        },
        v8heap: {
          total: 1807654341,
          code: 50000,
          jsArrays: 20,
          strings: 300,
          system: 1,
        },
      });
    });

    it('tracks JSArrayBufferData native nodes as typedArrays without extra_native_bytes', async () => {
      const builder = new HeapSnapshotBuilder();
      const bufferDataNode = new HeapNode('system / JSArrayBufferData', 64, 'native');
      builder.rootNode.linkNode(bufferDataNode, 'internal', 'bufferData');
      const otherNativeNode = new HeapNode('system / BackingStore', 36, 'native');
      builder.rootNode.linkNode(otherNativeNode, 'internal', 'backingStore');

      const profile = postprocessHeapSnapshotMock(builder.generateSnapshot());
      delete profile.snapshot.extra_native_bytes;
      const snapshot = await HeapSnapshotWorker.HeapSnapshot.createJSHeapSnapshotForTesting(profile);

      assert.deepEqual(snapshot.getStatistics(), {
        total: 100,
        native: {
          total: 100,
          typedArrays: 64,
        },
        v8heap: {
          total: 0,
          code: 0,
          jsArrays: 0,
          strings: 0,
          system: 0,
        },
      });
    });
  });

  describe('queryObjects', () => {
    async function createTestSnapshotForQueryObjects() {
      const parsedSnapshot = postprocessHeapSnapshotMock({
        snapshot: {
          meta: {
            node_fields:
                ['type', 'name', 'id', 'self_size', 'retained_size', 'dominator', 'edge_count', 'detachedness'],
            node_types: [
              [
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
              ],
              'string',
              'number',
              'number',
              'number',
              'number',
              'number',
              'number',
            ],
            edge_fields: ['type', 'name_or_index', 'to_node'],
            edge_types: [
              ['context', 'element', 'property', 'internal', 'hidden', 'shortcut', 'weak'],
              'string_or_number',
              'node',
            ],
            location_fields: ['object_index', 'script_id', 'line', 'column'],
            trace_function_info_fields: ['function_id', 'name', 'script_name', 'script_id', 'line', 'column'],
            trace_node_fields: ['id', 'function_info_index', 'count', 'size', 'children'],
          },
          node_count: 5,
          edge_count: 4,
          trace_function_count: 0,
        },
        nodes: [
          // root: type=object (3), name="root" (1), id=1, self_size=0, retained_size=0, dominator=0, edge_count=1, detachedness=unknown (0)
          3,
          1,
          1,
          0,
          0,
          0,
          1,
          0,
          // node1: type=native (8), name="HTMLDivElement" (2), id=10, self_size=10, retained_size=0, dominator=0, edge_count=1, detachedness=detached (2)
          8,
          2,
          10,
          10,
          0,
          0,
          1,
          2,
          // node2: type=object (3), name="MyClass" (3), id=20, self_size=50, retained_size=0, dominator=0, edge_count=1, detachedness=unknown (0)
          3,
          3,
          20,
          50,
          0,
          0,
          1,
          0,
          // node3: type=closure (5), name="OtherClass" (4), id=30, self_size=100, retained_size=0, dominator=0, edge_count=1, detachedness=unknown (0)
          5,
          4,
          30,
          100,
          0,
          0,
          1,
          0,
          // node4: type=native (8), name="AttachedNode" (5), id=40, self_size=5, retained_size=0, dominator=0, edge_count=0, detachedness=attached (1)
          8,
          5,
          40,
          5,
          0,
          0,
          0,
          1,
        ],
        edges: [
          // root -> node1: type=element (1), name="edge0" (6), to_node=8
          1,
          6,
          8,
          // node1 -> node2: type=property (2), name="divProp" (7), to_node=16
          2,
          7,
          16,
          // node2 -> node3: type=property (2), name="foo" (8), to_node=24
          2,
          8,
          24,
          // node3 -> node4: type=property (2), name="bar" (9), to_node=32
          2,
          9,
          32,
        ],
        trace_function_infos: [],
        trace_tree: [],
        locations: [],
        strings:
            ['', 'root', 'HTMLDivElement', 'MyClass', 'OtherClass', 'AttachedNode', 'edge0', 'divProp', 'foo', 'bar'],
      });
      return await HeapSnapshotWorker.HeapSnapshot.createJSHeapSnapshotForTesting(parsedSnapshot);
    }

    it('filters by className', async () => {
      const snapshot = await createTestSnapshotForQueryObjects();

      const provider = snapshot.queryObjects({className: 'Class'});
      const items = provider.serializeItemsRange(0, 100).items;
      assert.deepEqual(items.map(i => i.name), ['MyClass', 'OtherClass']);

      const providerCi = snapshot.queryObjects({className: 'myclass'});
      const itemsCi = providerCi.serializeItemsRange(0, 100).items;
      assert.deepEqual(itemsCi.map(i => i.name), ['MyClass']);

      const providerRegex = snapshot.queryObjects({className: '^Detached'});
      const itemsRegex = providerRegex.serializeItemsRange(0, 100).items;
      assert.deepEqual(itemsRegex.map(i => i.name), ['Detached HTMLDivElement']);
    });

    it('filters by propertyName', async () => {
      const snapshot = await createTestSnapshotForQueryObjects();

      const provider = snapshot.queryObjects({propertyName: 'divProp'});
      const items = provider.serializeItemsRange(0, 100).items;
      assert.deepEqual(items.map(i => i.name), ['Detached HTMLDivElement']);

      const providerCi = snapshot.queryObjects({propertyName: 'FOO'});
      const itemsCi = providerCi.serializeItemsRange(0, 100).items;
      assert.deepEqual(itemsCi.map(i => i.name), ['MyClass']);

      const providerEmpty = snapshot.queryObjects({propertyName: 'nonExistent'});
      const itemsEmpty = providerEmpty.serializeItemsRange(0, 100).items;
      assert.lengthOf(itemsEmpty, 0);
    });

    it('accepts className RegExp filters and preserves their flags', async () => {
      const snapshot = await createTestSnapshotForQueryObjects();

      const insensitive = snapshot.queryObjects({className: /^myclass$/i});
      assert.deepEqual(insensitive.serializeItemsRange(0, 100).items.map(i => i.name), ['MyClass']);

      const sensitive = snapshot.queryObjects({className: /^myclass$/});
      assert.isEmpty(sensitive.serializeItemsRange(0, 100).items);
    });

    it('accepts propertyName RegExp filters and preserves their flags', async () => {
      const snapshot = await createTestSnapshotForQueryObjects();

      const insensitive = snapshot.queryObjects({propertyName: /^FOO$/i});
      assert.deepEqual(insensitive.serializeItemsRange(0, 100).items.map(i => i.name), ['MyClass']);

      const sensitive = snapshot.queryObjects({propertyName: /^FOO$/});
      assert.isEmpty(sensitive.serializeItemsRange(0, 100).items);
    });

    for (const flags of ['g', 'y', 'gy', 'giy']) {
      it(`matches each class name independently with the ${flags} flag`, async () => {
        const snapshot = await createTestSnapshotForQueryObjects();
        const className = new RegExp('Class', flags);
        className.lastIndex = 100;

        const provider = snapshot.queryObjects({className});
        assert.deepEqual(provider.serializeItemsRange(0, 100).items.map(i => i.name), ['MyClass', 'OtherClass']);
        assert.strictEqual(className.lastIndex, 100);
      });

      it(`matches each property name independently with the ${flags} flag`, async () => {
        const snapshot = await createTestSnapshotForQueryObjects();
        const propertyName = new RegExp('o', flags);
        propertyName.lastIndex = 100;

        const provider = snapshot.queryObjects({propertyName});
        assert.deepEqual(provider.serializeItemsRange(0, 100).items.map(i => i.name),
                         ['Detached HTMLDivElement', 'MyClass']);
        assert.strictEqual(propertyName.lastIndex, 100);
      });
    }

    it('treats empty string filters as absent', async () => {
      const snapshot = await createTestSnapshotForQueryObjects();
      const provider = snapshot.queryObjects({className: '', propertyName: ''});

      assert.deepEqual(provider.serializeItemsRange(0, 100).items.map(i => i.name),
                       ['root', 'Detached HTMLDivElement', 'MyClass', 'OtherClass', 'AttachedNode']);
    });

    it('filters by nodeType', async () => {
      const snapshot = await createTestSnapshotForQueryObjects();

      const providerClosure = snapshot.queryObjects({nodeType: 'closure'});
      const itemsClosure = providerClosure.serializeItemsRange(0, 100).items;
      assert.deepEqual(itemsClosure.map(i => i.name), ['OtherClass']);

      const providerNative = snapshot.queryObjects({nodeType: 'NATIVE'});
      const itemsNative = providerNative.serializeItemsRange(0, 100).items;
      assert.deepEqual(itemsNative.map(i => i.name), ['Detached HTMLDivElement', 'AttachedNode']);
    });

    it('filters by minSelfSize and maxSelfSize', async () => {
      const snapshot = await createTestSnapshotForQueryObjects();

      const providerMin = snapshot.queryObjects({minSelfSize: 50});
      const itemsMin = providerMin.serializeItemsRange(0, 100).items;
      assert.deepEqual(itemsMin.map(i => i.name), ['MyClass', 'OtherClass']);

      const providerMax = snapshot.queryObjects({maxSelfSize: 10});
      const itemsMax = providerMax.serializeItemsRange(0, 100).items;
      assert.deepEqual(itemsMax.map(i => i.name), ['root', 'Detached HTMLDivElement', 'AttachedNode']);

      const providerRange = snapshot.queryObjects({minSelfSize: 5, maxSelfSize: 50});
      const itemsRange = providerRange.serializeItemsRange(0, 100).items;
      assert.deepEqual(itemsRange.map(i => i.name), ['Detached HTMLDivElement', 'MyClass', 'AttachedNode']);
    });

    it('filters by minRetainedSize and maxRetainedSize', async () => {
      const snapshot = await createTestSnapshotForQueryObjects();

      const providerMin = snapshot.queryObjects({minRetainedSize: 150});
      const itemsMin = providerMin.serializeItemsRange(0, 100).items;
      assert.deepEqual(itemsMin.map(i => i.name), ['root', 'Detached HTMLDivElement', 'MyClass']);

      const providerMax = snapshot.queryObjects({maxRetainedSize: 105});
      const itemsMax = providerMax.serializeItemsRange(0, 100).items;
      assert.deepEqual(itemsMax.map(i => i.name), ['OtherClass', 'AttachedNode']);
    });

    it('filters by isDetached', async () => {
      const snapshot = await createTestSnapshotForQueryObjects();

      const providerDetached = snapshot.queryObjects({isDetached: true});
      const itemsDetached = providerDetached.serializeItemsRange(0, 100).items;
      assert.deepEqual(itemsDetached.map(i => i.name), ['Detached HTMLDivElement']);

      const providerAttached = snapshot.queryObjects({isDetached: false});
      const itemsAttached = providerAttached.serializeItemsRange(0, 100).items;
      assert.deepEqual(itemsAttached.map(i => i.name), ['root', 'MyClass', 'OtherClass', 'AttachedNode']);
    });

    it('sorts by retainedSize, selfSize, and id', async () => {
      const snapshot = await createTestSnapshotForQueryObjects();

      const providerRetained = snapshot.queryObjects({sortBy: 'retainedSize'});
      const itemsRetained =
          providerRetained.serializeItemsRange(0, 100).items as HeapSnapshotModel.HeapSnapshotModel.Node[];
      assert.deepEqual(itemsRetained.map(i => i.retainedSize), [165, 165, 155, 105, 5]);

      const providerSelf = snapshot.queryObjects({sortBy: 'selfSize'});
      const itemsSelf = providerSelf.serializeItemsRange(0, 100).items as HeapSnapshotModel.HeapSnapshotModel.Node[];
      assert.deepEqual(itemsSelf.map(i => i.selfSize), [100, 50, 10, 5, 0]);

      const providerId = snapshot.queryObjects({sortBy: 'id'});
      const itemsId = providerId.serializeItemsRange(0, 100).items as HeapSnapshotModel.HeapSnapshotModel.Node[];
      assert.deepEqual(itemsId.map(i => i.id), [1, 10, 20, 30, 40]);
    });

    it('supports complex regex patterns for className and propertyName', async () => {
      const builder = new HeapSnapshotBuilder();
      const root = builder.rootNode;

      const nodeA = new HeapNode('FooBarService', 10, 'object', 10);
      const nodeB = new HeapNode('FooBazController', 20, 'object', 20);
      const nodeC = new HeapNode('CustomWidget_123', 30, 'object', 30);
      const nodeD = new HeapNode('UnrelatedNode', 40, 'object', 40);

      root.linkNode(nodeA, 'element', 'rootEdge');
      nodeA.linkNode(nodeB, 'property', 'barProp');
      nodeB.linkNode(nodeC, 'property', 'dataField_1');
      nodeC.linkNode(nodeD, 'property', 'dataField_2');

      const snapshot = await builder.createJSHeapSnapshot();

      // Test className regex alternation & character classes: ^Foo(Bar|Baz)
      const providerClass = snapshot.queryObjects({className: '^Foo(Bar|Baz)'});
      const itemsClass = providerClass.serializeItemsRange(0, 100).items;
      assert.deepEqual(itemsClass.map(i => i.name), ['FooBarService', 'FooBazController']);

      // Test className regex with digits & end anchor: _\d+$
      const providerDigits = snapshot.queryObjects({className: '_\\d+$'});
      const itemsDigits = providerDigits.serializeItemsRange(0, 100).items;
      assert.deepEqual(itemsDigits.map(i => i.name), ['CustomWidget_123']);

      // Test propertyName regex: ^dataField_\d+$ (nodes having outgoing edges matching pattern)
      const providerPropRegex = snapshot.queryObjects({propertyName: '^dataField_\\d+$'});
      const itemsPropRegex = providerPropRegex.serializeItemsRange(0, 100).items;
      assert.deepEqual(itemsPropRegex.map(i => i.name), ['FooBazController', 'CustomWidget_123']);

      // Test propertyName regex: barProp
      const providerPropAlt = snapshot.queryObjects({propertyName: 'barProp'});
      const itemsPropAlt = providerPropAlt.serializeItemsRange(0, 100).items;
      assert.deepEqual(itemsPropAlt.map(i => i.name), ['FooBarService']);
    });

    it('handles numeric element edge indices when filtering by propertyName', async () => {
      const builder = new HeapSnapshotBuilder();
      const root = builder.rootNode;

      const arrayNode = new HeapNode('Array', 20, 'object', 10);
      const element0 = new HeapNode('Element0', 10, 'object', 20);
      const element42 = new HeapNode('Element42', 10, 'object', 30);

      root.linkNode(arrayNode, 'property', 'myArray');
      arrayNode.linkNode(element0, 'element', 0);
      arrayNode.linkNode(element42, 'element', 42);

      const snapshot = await builder.createJSHeapSnapshot();

      // Filter propertyName by exact index string "0"
      const providerIndex0 = snapshot.queryObjects({propertyName: '^0$'});
      const itemsIndex0 = providerIndex0.serializeItemsRange(0, 100).items;
      assert.deepEqual(itemsIndex0.map(i => i.name), ['Array']);

      // Filter propertyName by exact index string "42"
      const providerIndex42 = snapshot.queryObjects({propertyName: '^42$'});
      const itemsIndex42 = providerIndex42.serializeItemsRange(0, 100).items;
      assert.deepEqual(itemsIndex42.map(i => i.name), ['Array']);

      // Filter propertyName by digit regex matching numeric element indices
      const providerDigits = snapshot.queryObjects({propertyName: '^\\d+$'});
      const itemsDigits = providerDigits.serializeItemsRange(0, 100).items;
      assert.deepEqual(itemsDigits.map(i => i.name), ['Array']);
    });
  });

  it('calculates snapshot diff when added native nodes have ids below base max id', async () => {
    const builderA = new HeapSnapshotBuilder();
    for (const id of [20, 30, 40]) {
      builderA.rootNode.linkNode(new HeapNode('A', 7, 'native', id), 'shortcut');
    }
    const snapshotA = await builderA.createJSHeapSnapshot();

    const builderB = new HeapSnapshotBuilder();
    for (const id of [20, 30, 5, 15, 25, 35]) {
      builderB.rootNode.linkNode(new HeapNode('A', 7, 'native', id), 'shortcut');
    }
    const snapshotB = await builderB.createJSHeapSnapshot();

    const interfaceDefinitions = snapshotB.interfaceDefinitions();
    const baseAggregates = snapshotA.aggregatesForDiff(interfaceDefinitions);
    const baseSnapshotId = 1;
    const diffByClassKey = snapshotB.calculateSnapshotDiff(baseSnapshotId, baseAggregates);

    assert.deepEqual(Object.keys(diffByClassKey), [',A']);
    const diff = diffByClassKey[',A'];
    assert.deepEqual({
      name: diff.name,
      addedCount: diff.addedCount,
      removedCount: diff.removedCount,
      countDelta: diff.countDelta,
      addedSize: diff.addedSize,
      removedSize: diff.removedSize,
      sizeDelta: diff.sizeDelta,
    },
                     {
                       name: 'A',
                       addedCount: 4,
                       removedCount: 1,
                       countDelta: 3,
                       addedSize: 28,
                       removedSize: 7,
                       sizeDelta: 21,
                     });

    const addedProvider = snapshotB.createAddedNodesProvider(baseSnapshotId, ',A');
    const addedRange = addedProvider.serializeItemsRange(0, 100);
    const addedIds = (addedRange.items as HeapSnapshotModel.HeapSnapshotModel.Node[]).map(item => item.id);
    assert.deepEqual({totalLength: addedRange.totalLength, ids: addedIds}, {totalLength: 4, ids: [5, 15, 25, 35]});

    const deletedProvider = snapshotA.createDeletedNodesProvider(diff.deletedIndexes);
    const deletedRange = deletedProvider.serializeItemsRange(0, 100);
    const deletedIds = (deletedRange.items as HeapSnapshotModel.HeapSnapshotModel.Node[]).map(item => item.id);
    assert.deepEqual({totalLength: deletedRange.totalLength, ids: deletedIds}, {totalLength: 1, ids: [40]});
  });

  describe('search', () => {
    it('matches node names case-insensitively and returns empty for missing queries', async () => {
      const builder = new HeapSnapshotBuilder();
      const rootNode = builder.rootNode;
      const gcRootsNode = new HeapNode('(GC roots)');
      rootNode.linkNode(gcRootsNode, 'element');
      const windowNode = new HeapNode('Window', 20, 'object', 5);
      rootNode.linkNode(windowNode, 'shortcut');
      gcRootsNode.linkNode(windowNode, 'element');
      const itemNode = new HeapNode('Item', 10, 'object', 7);
      windowNode.linkNode(itemNode, 'property', 'item');
      const snapshot = await builder.createJSHeapSnapshot();
      const nodeFilter = new HeapSnapshotModel.HeapSnapshotModel.NodeFilter();

      assert.deepEqual(snapshot.search(new HeapSnapshotModel.HeapSnapshotModel.SearchConfig('window', false, false,
                                                                                            false, true, false),
                                       nodeFilter),
                       [5]);
      assert.deepEqual(
          snapshot.search(new HeapSnapshotModel.HeapSnapshotModel.SearchConfig('foo', false, false, false, true, false),
                          nodeFilter),
          []);
    });
  });
});

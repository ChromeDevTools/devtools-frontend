// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {after, before, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Trace from '../../models/trace/trace.js';
import {assertScreenshot, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {deinitializeGlobalVars, initializeGlobalVars} from '../../testing/EnvironmentHelpers.js';
import {TraceLoader} from '../../testing/TraceLoader.js';
import * as UI from '../../ui/legacy/legacy.js';

import * as Timeline from './timeline.js';

describe('Third party tree', function() {
  before(async () => {
    await initializeGlobalVars();
  });

  after(async () => {
    await deinitializeGlobalVars();
  });
  it('does not select the first row by default', async function() {
    const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz');
    const treeView = new Timeline.ThirdPartyTreeView.ThirdPartyTreeViewWidget();
    const mapper = new Trace.EntityMapper.EntityMapper(parsedTrace);
    const events = [...mapper.mappings().eventsByEntity.values()].flat().sort((a, b) => a.ts - b.ts);
    treeView.model = {selectedEvents: events, parsedTrace, entityMapper: mapper};
    const sel: Timeline.TimelineSelection.TimeRangeSelection = {
      bounds: parsedTrace.data.Meta.traceBounds,
    };
    renderElementIntoDOM(treeView);
    treeView.activeSelection = sel;
    assert.isNull(treeView.dataGrid.selectedNode);
  });

  it('hides the table if there are no events', async function() {
    const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz');
    const mapper = new Trace.EntityMapper.EntityMapper(parsedTrace);
    const treeView = new Timeline.ThirdPartyTreeView.ThirdPartyTreeViewWidget();
    renderElementIntoDOM(treeView, {includeCommonStyles: true});
    treeView.model = {selectedEvents: null, parsedTrace, entityMapper: mapper};
    await UI.Widget.Widget.allUpdatesComplete;
    assert.isTrue(treeView.element.classList.contains('empty-table'));
    assert.strictEqual(getComputedStyle(treeView.element).display, 'none');

    const events = [...mapper.mappings().eventsByEntity.values()].flat().sort((a, b) => a.ts - b.ts);
    treeView.model = {selectedEvents: events, parsedTrace, entityMapper: mapper};
    await UI.Widget.Widget.allUpdatesComplete;
    assert.isFalse(treeView.element.classList.contains('empty-table'));
    assert.strictEqual(getComputedStyle(treeView.element).display, 'flex');

    treeView.model = {selectedEvents: [], parsedTrace, entityMapper: mapper};
    await UI.Widget.Widget.allUpdatesComplete;
    assert.isTrue(treeView.element.classList.contains('empty-table'));
    assert.strictEqual(getComputedStyle(treeView.element).display, 'none');
  });

  it('includes 1p and extension badges', async function() {
    // This trace creates 3 nodes in the tree: first party (localhost), a chrome extension,
    // and a third-party image request (wikimedia.org) with transfer size but 0 main-thread selfTime.
    const parsedTrace = await TraceLoader.traceEngine(this, 'extension-tracks-and-marks.json.gz');
    const treeView = new Timeline.ThirdPartyTreeView.ThirdPartyTreeViewWidget();
    const mapper = new Trace.EntityMapper.EntityMapper(parsedTrace);
    const events = [...mapper.mappings().eventsByEntity.values()].flat().sort((a, b) => a.ts - b.ts);

    treeView.model = {selectedEvents: events, parsedTrace, entityMapper: mapper};
    const sel: Timeline.TimelineSelection.TimeRangeSelection = {
      bounds: parsedTrace.data.Meta.traceBounds,
    };
    treeView.activeSelection = sel;
    const tree = treeView.buildTree() as Trace.Extras.TraceTree.BottomUpRootNode;
    const topNodesIterator = [...tree.children().values()].flat().sort((a, b) => b.selfTime - a.selfTime);

    function renderSiteCell(gridNode: Timeline.TimelineTreeView.TreeGridNode): HTMLElement {
      gridNode.dataGrid = treeView.dataGrid;
      gridNode.parent = treeView.dataGrid.rootNode();
      const tr = document.createElement('tr');
      gridNode.createCells(tr);
      const cell = tr.querySelector<HTMLElement>('td.site-column');
      assert.exists(cell);
      return cell;
    }

    // Node with first party
    let node = topNodesIterator[0];
    assert.strictEqual(node.id.toString(), 'localhost');
    assert.strictEqual(node.selfTime, 1008451);
    let gridNode =
        new Timeline.TimelineTreeView.TreeGridNode(node, node.totalTime, node.selfTime, node.totalTime, treeView);
    let entity = renderSiteCell(gridNode);
    let gotBadgeName = entity.querySelector<HTMLTableRowElement>('.entity-badge')?.textContent || '';
    assert.strictEqual(gotBadgeName, '1st party');

    // Node with ext
    node = topNodesIterator[1];
    assert.strictEqual(node.id.toString(), 'ienfalfjdbdpebioblfackkekamfmbnh');
    assert.strictEqual(node.selfTime, 2532);
    gridNode =
        new Timeline.TimelineTreeView.TreeGridNode(node, node.totalTime, node.selfTime, node.totalTime, treeView);
    entity = renderSiteCell(gridNode);
    gotBadgeName = entity.querySelector<HTMLTableRowElement>('.entity-badge')?.textContent || '';
    assert.strictEqual(gotBadgeName, 'Extension');

    // Node for third party origin (network request only, so 0 CPU selfTime)
    node = topNodesIterator[2];
    assert.strictEqual(node.id.toString(), 'wikimedia.org');
    assert.strictEqual(node.selfTime, 0);
    assert.isAbove(node.transferSize, 0);
    gridNode =
        new Timeline.TimelineTreeView.TreeGridNode(node, node.totalTime, node.selfTime, node.totalTime, treeView);
    entity = renderSiteCell(gridNode);
    gotBadgeName = entity.querySelector<HTMLTableRowElement>('.entity-badge')?.textContent || '';
    assert.strictEqual(gotBadgeName, '');  // no badge
  });

  it('allows setting maxRows', async function() {
    const treeView = new Timeline.ThirdPartyTreeView.ThirdPartyTreeViewWidget();
    treeView.maxRows = 5;
    assert.strictEqual(treeView.element.style.getPropertyValue('--max-rows'), '5');
    assert.isTrue(treeView.element.classList.contains('has-max-rows'));
  });

  it('allows setting onRowHovered', async function() {
    const treeView = new Timeline.ThirdPartyTreeView.ThirdPartyTreeViewWidget();
    let hoveredNode: Trace.Extras.TraceTree.Node|null|undefined;
    treeView.onRowHovered = node => {
      hoveredNode = node;
    };
    treeView.dispatchEventToListeners(Timeline.TimelineTreeView.TimelineTreeView.Events.TREE_ROW_HOVERED, {node: null});
    assert.isNull(hoveredNode);
  });

  it('allows setting onRowClicked', async function() {
    const treeView = new Timeline.ThirdPartyTreeView.ThirdPartyTreeViewWidget();
    let clickedNode: Trace.Extras.TraceTree.Node|null|undefined;
    treeView.onRowClicked = node => {
      clickedNode = node;
    };
    treeView.dispatchEventToListeners(Timeline.TimelineTreeView.TimelineTreeView.Events.TREE_ROW_CLICKED, {node: null});
    assert.isNull(clickedNode);
  });

  it('allows setting onBottomUpButtonClicked', async function() {
    const treeView = new Timeline.ThirdPartyTreeView.ThirdPartyTreeViewWidget();
    let bottomUpNode: Trace.Extras.TraceTree.Node|null|undefined;
    treeView.onBottomUpButtonClicked = node => {
      bottomUpNode = node;
    };
    treeView.dispatchEventToListeners(Timeline.TimelineTreeView.TimelineTreeView.Events.BOTTOM_UP_BUTTON_CLICKED, null);
    assert.isNull(bottomUpNode);
  });

  it('does not build tree with undefined bounds when model is set before activeSelection', async function() {
    const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz');
    const treeView = new Timeline.ThirdPartyTreeView.ThirdPartyTreeViewWidget();
    const mapper = new Trace.EntityMapper.EntityMapper(parsedTrace);
    const events = [...mapper.mappings().eventsByEntity.values()].flat().sort((a, b) => a.ts - b.ts);
    renderElementIntoDOM(treeView);

    const buildSpy = sinon.spy(treeView, 'buildTree');
    treeView.model = {selectedEvents: events, parsedTrace, entityMapper: mapper};
    sinon.assert.callCount(buildSpy, 0);

    const sel: Timeline.TimelineSelection.TimeRangeSelection = {
      bounds: parsedTrace.data.Meta.traceBounds,
    };
    treeView.activeSelection = sel;
    sinon.assert.callCount(buildSpy, 1);
  });

  async function renderThirdPartyTreeView(
      context: Mocha.Context,
      traceName: string,
      options: {width: number, height: number, maxRows?: number, isInAIWidget?: boolean} = {width: 600, height: 240},
      ): Promise<Timeline.ThirdPartyTreeView.ThirdPartyTreeViewWidget> {
    const parsedTrace = await TraceLoader.traceEngine(context, traceName);
    const mapper = new Trace.EntityMapper.EntityMapper(parsedTrace);
    const events = [...mapper.mappings().eventsByEntity.values()].flat().sort((a, b) => a.ts - b.ts);
    // Mount inside a shadow-DOM host so :host-scoped rules in thirdPartyTreeView.css apply,
    // matching how TimelineRangeSummaryView hosts ThirdPartyTreeViewWidget.
    const host = new UI.Widget.VBox({useShadowDom: true});
    const treeView = new Timeline.ThirdPartyTreeView.ThirdPartyTreeViewWidget();
    if (options.maxRows !== undefined) {
      treeView.maxRows = options.maxRows;
    }
    if (options.isInAIWidget !== undefined) {
      treeView.isInAIWidget = options.isInAIWidget;
    }
    treeView.model = {selectedEvents: events, parsedTrace, entityMapper: mapper};
    treeView.activeSelection = {bounds: parsedTrace.data.Meta.traceBounds};
    renderElementIntoDOM(host, {
      includeCommonStyles: true,
      width: options.width,
      height: options.height,
    });
    treeView.show(host.contentElement);
    await UI.Widget.Widget.allUpdatesComplete;
    return treeView;
  }

  it('renders a non-empty third-party table', async function() {
    const treeView = await renderThirdPartyTreeView(this, 'lantern/paul/trace.json.gz', {width: 600, height: 180});
    assert.isAbove(treeView.dataGrid.rootNode().children.length, 3);
    (document.activeElement as HTMLElement | null)?.blur();
    await assertScreenshot('timeline/third_party_tree_view.png');
  });

  it('clamps the rendered table height when maxRows is set', async function() {
    const treeView =
        await renderThirdPartyTreeView(this, 'lantern/paul/trace.json.gz', {width: 600, height: 140, maxRows: 3});
    assert.isTrue(treeView.element.classList.contains('has-max-rows'));
    assert.lengthOf(treeView.dataGrid.rootNode().children, 3);
    const dataContainer = treeView.element.querySelector<HTMLElement>('.data-container');
    assert.exists(dataContainer);
    assert.isBelow(treeView.element.getBoundingClientRect().height, 140);
    assert.strictEqual(dataContainer.clientHeight, dataContainer.scrollHeight);
    assert.strictEqual(dataContainer.clientWidth, dataContainer.scrollWidth);
    (document.activeElement as HTMLElement | null)?.blur();
    await assertScreenshot('timeline/third_party_tree_view_max_rows.png');
  });

  it('fits all clamped rows with top padding inside an AI widget', async function() {
    const treeView = await renderThirdPartyTreeView(this, 'lantern/paul/trace.json.gz',
                                                    {width: 432, height: 140, maxRows: 3, isInAIWidget: true});
    const dataContainer = treeView.element.querySelector<HTMLElement>('.data-container');
    assert.exists(dataContainer);
    assert.isBelow(treeView.element.getBoundingClientRect().height, 140);
    assert.strictEqual(dataContainer.clientHeight, dataContainer.scrollHeight);
    assert.strictEqual(dataContainer.clientWidth, dataContainer.scrollWidth);
  });
});

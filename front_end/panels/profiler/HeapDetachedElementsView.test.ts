// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';

import * as SDK from '../../core/sdk/sdk.js';
import type * as Protocol from '../../generated/protocol.js';
import {getAllRows, getHeaderCells} from '../../testing/DataGridHelpers.js';
import {assertScreenshot, raf, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {createViewFunctionStub} from '../../testing/ViewFunctionHelpers.js';
import * as UI from '../../ui/legacy/legacy.js';
import * as Elements from '../elements/elements.js';

import * as Profiler from './profiler.js';

const {DetachedElementsProfileView, DetachedElementsProfileType, DetachedElementsProfileHeader} =
    Profiler.HeapDetachedElementsView;

describe('DetachedElementsProfileView', () => {
  setupLocaleHooks();
  const env = setupGlobalTestUniverseHooks();

  let target: SDK.Target.Target;

  beforeEach(() => {
    void env.universe.debuggerWorkspaceBinding;
    void env.universe.cssWorkspaceBinding;
    target = env.universe.createTarget();
  });

  function createDetachedElementInfo(): Protocol.DOM.DetachedElementInfo {
    return {
      treeNode: {
        nodeId: 1 as Protocol.DOM.NodeId,
        backendNodeId: 1 as Protocol.DOM.BackendNodeId,
        nodeType: Node.ELEMENT_NODE,
        nodeName: 'DIV',
        localName: 'div',
        nodeValue: '',
        childNodeCount: 1,
        children: [
          {
            nodeId: 2 as Protocol.DOM.NodeId,
            backendNodeId: 2 as Protocol.DOM.BackendNodeId,
            nodeType: Node.TEXT_NODE,
            nodeName: '#text',
            localName: '',
            nodeValue: 'foo',
          },
        ],
      },
      retainedNodeIds: [1, 2] as Protocol.DOM.NodeId[],
    };
  }

  function createNestedDetachedElementInfo(): Protocol.DOM.DetachedElementInfo {
    const elementInfo = createDetachedElementInfo();
    elementInfo.treeNode.childNodeCount = 2;
    elementInfo.treeNode.children = [
      {
        nodeId: 2 as Protocol.DOM.NodeId,
        backendNodeId: 2 as Protocol.DOM.BackendNodeId,
        nodeType: Node.ELEMENT_NODE,
        nodeName: 'DIV',
        localName: 'div',
        nodeValue: '',
      },
      {
        nodeId: 3 as Protocol.DOM.NodeId,
        backendNodeId: 3 as Protocol.DOM.BackendNodeId,
        nodeType: Node.ELEMENT_NODE,
        nodeName: 'SPAN',
        localName: 'span',
        nodeValue: '',
        childNodeCount: 1,
        children: [
          {
            nodeId: 4 as Protocol.DOM.NodeId,
            backendNodeId: 4 as Protocol.DOM.BackendNodeId,
            nodeType: Node.TEXT_NODE,
            nodeName: '#text',
            localName: '',
            nodeValue: 'Hello',
          },
        ],
      },
    ];
    return elementInfo;
  }

  const dataDisplayDelegate: Profiler.ProfileHeader.DataDisplayDelegate = {
    showProfile: () => null,
    showObject: () => {},
    linkifyObject: async () => null,
  };

  function createProfile(detachedElements: Protocol.DOM.DetachedElementInfo[]|null) {
    const heapProfilerModel = target.model(SDK.HeapProfilerModel.HeapProfilerModel);
    assert.isOk(heapProfilerModel);
    return new DetachedElementsProfileHeader(heapProfilerModel, new DetachedElementsProfileType(), detachedElements);
  }

  describe('presenter', () => {
    async function createView(detachedElements: Protocol.DOM.DetachedElementInfo[]|null) {
      const view = createViewFunctionStub(DetachedElementsProfileView);
      const widget = new DetachedElementsProfileView(dataDisplayDelegate, createProfile(detachedElements), view);
      renderElementIntoDOM(widget);
      return await view.nextInput;
    }

    it('parses the profile\'s detached elements into detached DOM nodes', async () => {
      const elementInfo = createDetachedElementInfo();
      const input = await createView([elementInfo]);

      assert.lengthOf(input.parsedElements, 1);
      const [parsed] = input.parsedElements;
      assert.strictEqual(parsed.elementInfo, elementInfo);
      assert.instanceOf(parsed.node, SDK.DOMModel.DOMNode);
      assert.strictEqual(parsed.node.domModel(), target.model(SDK.DOMModel.DOMModel));
      assert.strictEqual(parsed.node.backendNodeId(), elementInfo.treeNode.backendNodeId);
      assert.isTrue(parsed.node.detached);
      assert.strictEqual(parsed.nodeCount, 2);  // 1 root + 1 child
    });

    it('counts nested child nodes', async () => {
      const input = await createView([createNestedDetachedElementInfo()]);

      assert.lengthOf(input.parsedElements, 1);
      assert.strictEqual(input.parsedElements[0].nodeCount, 4);  // 1 root + 2 children + 1 grandchild
    });

    it('passes no elements to the view if the profile has no detached elements', async () => {
      const input = await createView(null);

      assert.lengthOf(input.parsedElements, 0);
    });
  });

  describe('default view', () => {
    async function renderView(detachedElements: Protocol.DOM.DetachedElementInfo[]|null) {
      const widget = new DetachedElementsProfileView(dataDisplayDelegate, createProfile(detachedElements));
      renderElementIntoDOM(widget, {includeCommonStyles: true, width: 600, height: 240});
      await widget.updateComplete;

      const dataGrid = widget.contentElement.querySelector('devtools-data-grid');
      assert.isNotNull(dataGrid);
      dataGrid.flushPendingMutationsForTesting();
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();

      const shadowRoot = dataGrid.shadowRoot;
      assert.isNotNull(shadowRoot);
      return shadowRoot;
    }

    it('renders a DOM tree widget and the node count for each detached element', async () => {
      const shadowRoot = await renderView([createDetachedElementInfo(), createNestedDetachedElementInfo()]);

      const rows = getAllRows(shadowRoot);
      assert.lengthOf(rows, 2);

      const expectedCounts = ['2', '4'];
      for (const [index, row] of rows.entries()) {
        const cells = row.querySelectorAll('td:not(.corner)');
        assert.lengthOf(cells, 2);
        const widgetElement = cells[0].querySelector('devtools-widget');
        assert.isNotNull(widgetElement);
        assert.instanceOf(UI.Widget.Widget.get(widgetElement), Elements.DOMTreeWidget.DOMTreeWidget);
        assert.lengthOf(widgetElement.querySelectorAll('.elements-disclosure'), 1);
        assert.strictEqual(cells[1].textContent, expectedCounts[index]);
      }

      await assertScreenshot('profiler/detached_elements_view.png');
    });

    it('renders only the header row if there are no detached elements', async () => {
      const shadowRoot = await renderView([]);

      assert.lengthOf(getHeaderCells(shadowRoot), 2);
      assert.lengthOf(getAllRows(shadowRoot), 0);
    });

    it('preserves DOMTreeWidget instances across re-renders', async () => {
      const widget = new DetachedElementsProfileView(
          dataDisplayDelegate, createProfile([createDetachedElementInfo(), createNestedDetachedElementInfo()]));
      renderElementIntoDOM(widget, {includeCommonStyles: true, width: 600, height: 240});
      await widget.updateComplete;

      const dataGrid = widget.contentElement.querySelector('devtools-data-grid');
      assert.isNotNull(dataGrid);
      dataGrid.flushPendingMutationsForTesting();
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();

      const shadowRoot = dataGrid.shadowRoot;
      assert.isNotNull(shadowRoot);
      const getRowWidgets = () => getAllRows(shadowRoot).map(row => {
        const widgetElement = row.querySelector('devtools-widget');
        assert.isNotNull(widgetElement);
        return UI.Widget.Widget.get(widgetElement);
      });
      const initialWidgets = getRowWidgets();
      assert.lengthOf(initialWidgets, 2);

      widget.wasShown();
      await widget.updateComplete;
      dataGrid.flushPendingMutationsForTesting();
      await UI.Widget.Widget.allUpdatesComplete;
      await raf();

      const updatedWidgets = getRowWidgets();
      assert.lengthOf(updatedWidgets, 2);
      for (const [index, rowWidget] of updatedWidgets.entries()) {
        assert.strictEqual(rowWidget, initialWidgets[index]);
      }
    });
  });
});

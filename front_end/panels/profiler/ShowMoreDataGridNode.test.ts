// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import * as i18n from '../../core/i18n/i18n.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import * as DataGrid from '../../ui/legacy/components/data_grid/data_grid.js';

import * as Profiler from './profiler.js';

const {DEFAULT_VIEW, ShowMoreDataGridNode} = Profiler.ShowMoreDataGridNode;
type View = Profiler.ShowMoreDataGridNode.View;
type ViewInput = Profiler.ShowMoreDataGridNode.ViewInput;

function createViewInput(overrides: Partial<ViewInput> = {}): ViewInput {
  return {
    showButtons: true,
    indent: 0,
    chunkSize: 10,
    totalSize: 25,
    onShowNextChunk: sinon.stub(),
    onShowAll: sinon.stub(),
    onShowLastChunk: sinon.stub(),
    ...overrides,
  };
}

function getButtons(target: Element): HTMLElement[] {
  return [...target.querySelectorAll<HTMLElement>('devtools-button')];
}

// The grid is not attached to the DOM: the nodes create their cells without
// it, and a detached grid cannot receive focus events after the test ends.
function createDataGrid(): DataGrid.DataGrid.DataGridImpl<unknown> {
  // eslint-disable-next-line @devtools/no-imperative-data-grid
  return new DataGrid.DataGrid.DataGridImpl({
    displayName: 'Test',
    columns: [
      {id: 'name', title: i18n.i18n.lockedString('Name'), sortable: false},
      {id: 'size', title: i18n.i18n.lockedString('Size'), sortable: false},
    ],
  });
}

describe('ShowMoreDataGridNode', () => {
  setupLocaleHooks();

  describe('DEFAULT_VIEW', () => {
    it('renders the three buttons with their labels', () => {
      const target = document.createElement('td');
      DEFAULT_VIEW(createViewInput(), undefined, target);

      assert.isTrue(target.classList.contains('show-more'));
      assert.deepEqual(getButtons(target).map(button => button.textContent),
                       ['Show 10 before', 'Show all 25', 'Show 10 after']);
      assert.deepEqual(getButtons(target).map(button => button.hidden), [false, false, false]);
      assert.isFalse(target.hasAttribute('style'));
    });

    it('hides the chunk buttons when the hidden rows fit in one chunk', () => {
      const target = document.createElement('td');
      DEFAULT_VIEW(createViewInput({totalSize: 10}), undefined, target);

      assert.deepEqual(getButtons(target).map(button => button.textContent),
                       ['Show 10 before', 'Show all 10', 'Show 10 after']);
      assert.deepEqual(getButtons(target).map(button => button.hidden), [true, false, true]);
    });

    it('sets the left padding of the cell', () => {
      const target = document.createElement('td');
      DEFAULT_VIEW(createViewInput({indent: 30}), undefined, target);

      assert.strictEqual(target.style.paddingLeft, '30px');
    });

    it('renders no buttons when showButtons is false while still adding the show-more class', () => {
      const target = document.createElement('td');
      DEFAULT_VIEW(createViewInput({showButtons: false}), undefined, target);

      assert.isTrue(target.classList.contains('show-more'));
      assert.lengthOf(getButtons(target), 0);
    });

    it('calls the callbacks when the buttons are clicked', () => {
      const input = createViewInput();
      const target = document.createElement('td');
      DEFAULT_VIEW(input, undefined, target);
      const [showNext, showAll, showLast] = getButtons(target);

      showNext.click();
      sinon.assert.calledOnce(input.onShowNextChunk as sinon.SinonStub);
      showAll.click();
      sinon.assert.calledOnce(input.onShowAll as sinon.SinonStub);
      showLast.click();
      sinon.assert.calledOnce(input.onShowLastChunk as sinon.SinonStub);
    });
  });

  describe('presenter', () => {
    function createNode(start: number, end: number, chunkSize: number) {
      const callback = sinon.stub<[number, number], Promise<void>>().resolves();
      const view = sinon.stub<Parameters<View>, ReturnType<View>>();
      const node = new ShowMoreDataGridNode(callback, start, end, chunkSize, view);
      return {callback, view, node};
    }

    it('renders the buttons into the first cell only', () => {
      const dataGrid = createDataGrid();
      const {view, node} = createNode(20, 70, 10);
      dataGrid.rootNode().appendChild(node);
      const cells = node.element().querySelectorAll('td:not(.corner)');

      sinon.assert.calledTwice(view);
      assert.strictEqual(view.firstCall.args[2], cells[0]);
      assert.include(view.firstCall.args[0], {showButtons: true, indent: 0, chunkSize: 10, totalSize: 50});
      assert.strictEqual(view.secondCall.args[2], cells[1]);
      assert.isFalse(view.secondCall.args[0].showButtons);
    });

    it('indents the buttons of nested nodes', () => {
      const dataGrid = createDataGrid();
      const parent = new DataGrid.DataGrid.DataGridNode<unknown>({name: 'parent'});
      dataGrid.rootNode().appendChild(parent);
      const {view, node} = createNode(0, 50, 10);
      parent.appendChild(node);
      node.element();

      assert.strictEqual(view.firstCall.args[0].indent, dataGrid.indentWidth);
    });

    it('re-renders the buttons cell when the range changes', () => {
      const dataGrid = createDataGrid();
      const {view, node} = createNode(20, 70, 10);
      dataGrid.rootNode().appendChild(node);
      node.element();
      const buttonsCell = view.firstCall.args[2];
      view.resetHistory();

      node.setStartPosition(30);
      sinon.assert.calledOnce(view);
      assert.strictEqual(view.lastCall.args[2], buttonsCell);
      assert.include(view.lastCall.args[0], {showButtons: true, totalSize: 40});

      node.setEndPosition(35);
      sinon.assert.calledTwice(view);
      assert.strictEqual(view.lastCall.args[2], buttonsCell);
      assert.include(view.lastCall.args[0], {showButtons: true, totalSize: 5});
    });

    it('does not render before the cells are created', () => {
      const {view, node} = createNode(20, 70, 10);
      node.setStartPosition(30);
      sinon.assert.notCalled(view);
    });

    it('requests the chunks through the callback', () => {
      const dataGrid = createDataGrid();
      const {callback, view, node} = createNode(20, 70, 10);
      dataGrid.rootNode().appendChild(node);
      node.element();
      const input = view.firstCall.args[0];

      input.onShowNextChunk();
      sinon.assert.calledWithExactly(callback.lastCall, 20, 30);
      input.onShowAll();
      sinon.assert.calledWithExactly(callback.lastCall, 20, 70);
      input.onShowLastChunk();
      sinon.assert.calledWithExactly(callback.lastCall, 60, 70);
    });
  });

  it('exposes the button labels and actions to the heap profiler web tests', () => {
    const callback = sinon.stub<[number, number], Promise<void>>().resolves();
    const node = new ShowMoreDataGridNode(callback, 20, 70, 10);

    assert.strictEqual(node.showNext.textContent, 'Show 10 before');
    assert.strictEqual(node.showAll.textContent, 'Show all 50');
    assert.strictEqual(node.showLast.textContent, 'Show 10 after');

    node.showNext.click();
    sinon.assert.calledWithExactly(callback.lastCall, 20, 30);
    node.showAll.click();
    sinon.assert.calledWithExactly(callback.lastCall, 20, 70);
    node.showLast.click();
    sinon.assert.calledWithExactly(callback.lastCall, 60, 70);
  });

  it('renders working buttons in a data grid', () => {
    const dataGrid = createDataGrid();
    const callback = sinon.stub<[number, number], Promise<void>>().resolves();
    const node = new ShowMoreDataGridNode(callback, 0, 50, 10);
    dataGrid.rootNode().appendChild(node);
    const [firstCell, secondCell] = node.element().querySelectorAll('td.show-more');

    assert.deepEqual(getButtons(firstCell).map(button => button.textContent),
                     ['Show 10 before', 'Show all 50', 'Show 10 after']);
    assert.lengthOf(getButtons(secondCell), 0);

    getButtons(firstCell)[1].click();
    sinon.assert.calledOnceWithExactly(callback, 0, 50);
  });
});

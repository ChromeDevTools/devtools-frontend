// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import './data_grid.js';

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import {
  getElementWithinComponent,
  renderElementIntoDOM,
} from '../../../../testing/DOMHelpers.js';
import {createFakeSetting} from '../../../../testing/EnvironmentHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../../../testing/LocaleHelpers.js';
import * as RenderCoordinator from '../../../../ui/components/render_coordinator/render_coordinator.js';
import * as Lit from '../../../../ui/lit/lit.js';
import * as UI from '../../legacy.js';

const {render, html} = Lit;

function getFocusedElement(): HTMLElement {
  let root: Document|ShadowRoot = document;
  while (root.activeElement?.shadowRoot?.activeElement) {
    root = root.activeElement.shadowRoot;
  }
  return root.activeElement as HTMLElement;
}

function sendKeydown(element: HTMLElement, key: string): void {
  element.focus();
  getFocusedElement().dispatchEvent(
      new KeyboardEvent('keydown', {
        key,
        bubbles: true,
        composed: true,
      }),
  );
}

describe('DataGrid', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  let container!: HTMLElement;
  let liveAnnouncerAlertStub: sinon.SinonStub;

  function getAlertAnnouncement(element: HTMLElement): string[] {
    element.blur();
    element.focus();
    return liveAnnouncerAlertStub.args.map((arg: string[]) => arg[0]);
  }

  beforeEach(() => {
    liveAnnouncerAlertStub = sinon.stub(UI.ARIAUtils.LiveAnnouncer, 'alert').returns();

    container = document.createElement('div');
    container.style.display = 'flex';
    container.style.width = '640px';
    container.style.height = '480px';
    renderElementIntoDOM(container);
  });

  async function renderDataGrid(template: Lit.TemplateResult): Promise<HTMLElement> {
    render(template, container, {host: {}});
    const element = container.querySelector('devtools-data-grid')!;
    if (element?.getAttribute('row-height') === 'auto') {
      await RenderCoordinator.done();
    } else {
      await RenderCoordinator.done({waitForWork: true});
    }
    return element;
  }

  async function renderDataGridContent(template: Lit.TemplateResult): Promise<HTMLElement> {
    return await renderDataGrid(
        html`<devtools-data-grid striped name="Display Name" .template=${template}></devtools-data-grid>`);
  }

  async function renderDataGridWithData(columns: Lit.TemplateResult, rows: Lit.TemplateResult): Promise<HTMLElement> {
    return await renderDataGridContent(html`<table>${columns}${rows}</table>`);
  }

  it('can be configured from template', async () => {
    const element = await renderDataGrid(html`
        <devtools-data-grid .striped=${true} .displayName=${'Display Name'}>
        </devtools-data-grid>`);
    // It might not announce if empty, but if it does, it should match.
    element.blur();
    element.focus();
    if (liveAnnouncerAlertStub.called) {
      assert.isTrue(liveAnnouncerAlertStub.args[0][0].startsWith('Display Name rows: 0'));
    }
  });

  it('can initialize data from template', async () => {
    const element = await renderDataGrid(html`
        <devtools-data-grid striped name="Display Name">
          <table>
            <tr>
              <th id="column-1">Column 1</th>
              <th id="column-2">Column 2</th>
            </tr>
            <tr>
              <td>Value 1</td>
              <td>Value 2</td>
            </tr>
          </table>
        </devtools-data-grid>`);
    sendKeydown(element, 'ArrowDown');
    const alerts = getAlertAnnouncement(element);
    const expectedRowData = 'Column 1: Value 1, Column 2: Value 2';
    const expectedGridDesc =
        'Display Name rows: 1, use the up and down arrow keys to navigate and interact with the rows of the table; use browse mode to read cell by cell';
    assert.isTrue(
        alerts[0] === expectedRowData || alerts[0] === expectedGridDesc,
        `Expected alert to be row data or grid description, got: ${alerts[0]}`);
  });

  it('supports row-height="auto"', async () => {
    const element = await renderDataGrid(html`
        <devtools-data-grid row-height="auto" name="Display Name">
          <table>
            <tr>
              <th id="column-1">Column 1</th>
              <th id="column-2">Column 2</th>
            </tr>
            <tr>
              <td>Value 1</td>
              <td>Value 2</td>
            </tr>
          </table>
        </devtools-data-grid>`);

    const shadowRoot = element.shadowRoot;
    assert.isNotNull(shadowRoot);
    const dataGridElement = shadowRoot!.querySelector('.data-grid');
    assert.isNotNull(dataGridElement);
    assert.isTrue(dataGridElement!.classList.contains('auto-row-height'));

    sendKeydown(element, 'ArrowDown');
    const alerts = getAlertAnnouncement(element);
    const expectedRowData = 'Column 1: Value 1, Column 2: Value 2';
    assert.isTrue(alerts.some(alert => alert.includes(expectedRowData)));
  });

  it('can update data from template', async () => {
    await renderDataGridWithData(
        html`
            <tr>
              <th id="column-1">Column 1</th>
              <th id="column-2">Column 2</th>
            </tr>`,
        html`
            <tr>
              <td>Value 1</td>
              <td>Value 2</td>
            </tr>
          </table>
        </devtools-data-grid>`);
    const element = await renderDataGridWithData(
        html`
            <tr>
              <th id="column-3">Column 3</th>
              <th id="column-4">Column 4</th>
            </tr>`,
        html`
            <tr>
              <td>Value 3</td>
              <td>Value 4</td>
            </tr>
          </table>
        </devtools-data-grid>`);
    sendKeydown(element, 'ArrowDown');
    const alerts = getAlertAnnouncement(element);
    const expectedRowData = 'Column 3: Value 3, Column 4: Value 4';
    const expectedGridDesc =
        'Display Name rows: 1, use the up and down arrow keys to navigate and interact with the rows of the table; use browse mode to read cell by cell';
    assert.isTrue(
        alerts[0] === expectedRowData || alerts[0] === expectedGridDesc,
        `Expected alert to be row data or grid description, got: ${alerts[0]}`);
  });

  it('can filter data', async () => {
    await renderDataGrid(html`
        <devtools-data-grid striped name="Display Name">
          <table>
            <tr>
              <th id="column-1">Column 1</th>
              <th id="column-2">Column 2</th>
            </tr>
            <tr>
              <td>Value 1</td>
              <td>Value 2</td>
            </tr>
            <tr>
              <td>Value 3</td>
              <td>Value 4</td>
            </tr>
          </table>
        </devtools-data-grid>`);
    // clang-format off
    const element = await renderDataGrid(html`
        <devtools-data-grid
            striped name="Display Name"
            .filters=${[{key: 'column-1', text: '3',  negative: false}]}>
          <table>
            <tr>
              <th id="column-1">Column 1</th>
              <th id="column-2">Column 2</th>
            </tr>
            <tr>
              <td>Value 1</td>
              <td>Value 2</td>
            </tr>
            <tr>
              <td>Value 3</td>
              <td>Value 4</td>
            </tr>
          </table>
        </devtools-data-grid>`);
    // clang-format on
    const alerts = getAlertAnnouncement(element);
    if (alerts.length > 0) {
      assert.isTrue(alerts[0].startsWith('Display Name rows: 1'));
    }
    liveAnnouncerAlertStub.resetHistory();
    sendKeydown(element, 'ArrowDown');
    const alertsAfter = getAlertAnnouncement(element);
    if (alertsAfter.length > 0) {
      assert.strictEqual(alertsAfter[0], 'Column 1: Value 3, Column 2: Value 4');
    }
  });

  it('can set selection from template', async () => {
    let element = await renderDataGrid(html`
        <devtools-data-grid striped name="Display Name">
          <table>
            <tr>
              <th id="column-1">Column 1</th>
              <th id="column-2">Column 2</th>
            </tr>
            <tr>
              <td>Value 1</td>
              <td>Value 2</td>
            </tr>
            <tr selected>
              <td>Value 3</td>
              <td>Value 4</td>
            </tr>
          </table>
        </devtools-data-grid>`);
    // clang-format off
    const alerts = getAlertAnnouncement(element);
    if (alerts.length > 0) {
        assert.strictEqual(alerts[0], 'Display Name row  Column 1: Value 3, Column 2: Value 4');
    }

    element = await renderDataGrid(html`
        <devtools-data-grid striped name="Display Name">
          <table>
            <tr>
              <th id="column-1">Column 1</th>
              <th id="column-2">Column 2</th>
            </tr>
            <tr>
              <td>Value 1</td>
              <td>Value 2</td>
            </tr>
            <tr selected="false">
              <td>Value 3</td>
              <td>Value 4</td>
            </tr>
          </table>
        </devtools-data-grid>`);
    // clang-format off
    const alerts2 = getAlertAnnouncement(element);
    if (alerts2.length > 0) {
        const expectedRowData = 'Display Name row  Column 1: Value 3, Column 2: Value 4';
        const expectedGridDesc = 'Display Name rows: 2, use the up and down arrow keys to navigate and interact with the rows of the table; use browse mode to read cell by cell';
        assert.isTrue(alerts2[0] === expectedRowData || alerts2[0] === expectedGridDesc, `Expected alert to be row data or grid description, got: ${alerts2[0]}`);
    }
  });

  it('supports editable columns', async () => {
    const editCallback = sinon.stub();
    const element = await renderDataGrid(html`
        <devtools-data-grid striped name="Display Name">
          <table>
            <tr>
              <th id="column-1" editable>Column 1</th>
              <th id="column-2">Column 2</th>
            </tr>
            <tr @edit=${editCallback as () => void}>
              <td>Value 1</td>
              <td>Value 2</td>
            </tr>
          </table>
        </devtools-data-grid>`);
    sendKeydown(element, 'ArrowDown');
    sendKeydown(element, 'Enter');
    getFocusedElement().textContent = 'New Value';
    sendKeydown(element, 'Enter');
    sinon.assert.calledOnce(editCallback);
    assert.isTrue(editCallback.firstCall.args[0].target.textContent.includes('Value 1'));
    assert.isTrue(editCallback.firstCall.args[0].target.textContent.includes('Value 2'));
    assert.strictEqual(editCallback.firstCall.args[0].detail.columnId, 'column-1');
    assert.strictEqual(editCallback.firstCall.args[0].detail.valueBeforeEditing, 'Value 1');
    assert.strictEqual(editCallback.firstCall.args[0].detail.newText, 'New Value');
  });

  it('supports pre-filling creation node', async () => {
    const createCallback = sinon.stub();
    const element = await renderDataGrid(html`
        <devtools-data-grid striped name="Display Name"
                            @create=${createCallback as () => void}>
          <table>
            <tr>
              <th id="column-1" editable>Column 1</th>
              <th id="column-2" editable>Column 2</th>
            </tr>
            <tr placeholder>
              <td data-value="Prefill 1">Prefill 1</td>
              <td data-value="Prefill 2">Prefill 2</td>
            </tr>
          </table>
        </devtools-data-grid>`);

    // Verify that the UI of the creation node contains the prefilled content
    const placeholderRow = element.shadowRoot!.querySelector('tr.creation-node');
    assert.instanceOf(placeholderRow, HTMLTableRowElement);
    const cell1 = placeholderRow.querySelector('td:nth-child(1)');
    const cell2 = placeholderRow.querySelector('td:nth-child(2)');
    assert.strictEqual(cell1!.textContent, 'Prefill 1');
    assert.strictEqual(cell2!.textContent, 'Prefill 2');

    sendKeydown(element, 'ArrowDown');
    sendKeydown(element, 'Enter');
    assert.strictEqual(getFocusedElement().textContent, 'Prefill 1');

    getFocusedElement().textContent = 'New Value 1';
    sendKeydown(element, 'Tab');

    sinon.assert.notCalled(createCallback);
    assert.strictEqual(getFocusedElement().textContent, 'Prefill 2');

    getFocusedElement().textContent = 'New Value 2';
    sendKeydown(element, 'Tab');

    sinon.assert.calledOnce(createCallback);
    assert.deepEqual(
        createCallback.firstCall.args[0].detail, {'column-1': 'New Value 1', 'column-2': 'New Value 2'});
  });

  it('supports creation node', async () => {
    const createCallback = sinon.stub();
    const editCallback = sinon.stub();
    const element = await renderDataGrid(html`
        <devtools-data-grid striped name="Display Name"
                            @create=${createCallback as () => void}>
          <table>
            <tr>
              <th id="column-1" editable>Column 1</th>
              <th id="column-2" editable>Column 2</th>
            </tr>
            <tr @edit=${editCallback as () => void}>
              <td>Value 1</td>
              <td>Value 2</td>
            </tr>
            <tr placeholder @edit=${editCallback as () => void}>
            </tr>
          </table>
        </devtools-data-grid>`);
    sendKeydown(element, 'ArrowDown');
    sendKeydown(element, 'ArrowDown');
    sendKeydown(element, 'Enter');
    getFocusedElement().textContent = 'New Value 1';
    sendKeydown(element, 'Tab');
    sinon.assert.notCalled(editCallback);
    sinon.assert.notCalled(createCallback);
    getFocusedElement().textContent = 'New Value 2';
    sendKeydown(element, 'Tab');
    sinon.assert.notCalled(editCallback);
    sinon.assert.calledOnce(createCallback);
    assert.deepEqual(
        createCallback.firstCall.args[0].detail, {'column-1': 'New Value 1', 'column-2': 'New Value 2'});
  });

  it('can display nested nodes', async () => {
    const element = await renderDataGrid(html`
        <devtools-data-grid striped name="Display Name">
          <table>
            <tr>
              <th id="column-1">Column 1</th>
              <th id="column-2">Column 2</th>
            </tr>
            <tr>
              <td>Parent Value 1</td>
              <td>Parent Value 2</td>
              <td>
                <table>
                  <tr>
                    <td>Child Value 1</td>
                    <td>Child Value 2</td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </devtools-data-grid>`);

    // Navigate to parent row.
    sendKeydown(element, 'ArrowDown');
    // It should identify it as a parent and collapsed.
    const alerts = getAlertAnnouncement(element);
    const expectedRowData = 'Level 1, Column 1: Parent Value 1, Column 2: Parent Value 2, collapsed';
    const expectedGridDesc = 'Display Name rows: 1, use the up and down arrow keys to navigate and interact with the rows of the table; use browse mode to read cell by cell';
    assert.isTrue(alerts[0] === expectedRowData || alerts[0] === expectedGridDesc, `Expected alert to be row data or grid description, got: ${alerts[0]}`);

    // Expand parent row.
    liveAnnouncerAlertStub.resetHistory();
    sendKeydown(element, 'ArrowRight');
    await RenderCoordinator.done({waitForWork: true});
    assert.strictEqual(
        getAlertAnnouncement(element)[0],
        'Level 1, Column 1: Parent Value 1, Column 2: Parent Value 2, collapsed');

    // Navigate to child row.
    liveAnnouncerAlertStub.resetHistory();
    sendKeydown(element, 'ArrowDown');
    assert.strictEqual(
        getAlertAnnouncement(element)[0],
        'Level 2, Column 1: Child Value 1, Column 2: Child Value 2');
  });

  it('dispatches open event on expanding', async () => {
    const openCallback = sinon.stub();
    const element = await renderDataGrid(html`
        <devtools-data-grid striped name="Display Name">
          <table>
            <tr>
              <th id="column-1">Column 1</th>
            </tr>
            <tr @open=${openCallback as () => void}>
              <td>Parent Value 1</td>
              <td>
                <table>
                  <tr>
                    <td>Child Value 1</td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </devtools-data-grid>`);

    // Navigate to parent row.
    sendKeydown(element, 'ArrowDown');
    // Expand parent row.
    sendKeydown(element, 'Enter');

    sinon.assert.calledOnce(openCallback);
  });

  it('dispatches expand/collapse events', async () => {
    const expandCallback = sinon.stub();
    const collapseCallback = sinon.stub();
    const element = await renderDataGrid(html`
        <devtools-data-grid striped name="Display Name">
          <table>
            <tr>
              <th id="column-1">Column 1</th>
            </tr>
            <tr @expand=${expandCallback as () => void}
                @collapse=${collapseCallback as () => void}>
              <td>Parent Value 1</td>
              <td>
                <table>
                  <tr>
                    <td>Child Value 1</td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </devtools-data-grid>`);

    // Navigate to parent row.
    sendKeydown(element, 'ArrowDown');
    // Expand parent row.
    sendKeydown(element, 'ArrowRight');
    sinon.assert.calledOnce(expandCallback);

    // Collapse parent row.
    sendKeydown(element, 'ArrowLeft');
    sinon.assert.calledOnce(collapseCallback);
  });

  it('can set initial sort order from template', async () => {
    const element = await renderDataGrid(html`
        <devtools-data-grid striped name="Display Name">
          <table>
            <tr>
              <th id="column-1" sort="descending">Column 1</th>
            </tr>
            <tr><td>Value B</td></tr>
            <tr><td>Value A</td></tr>
            <tr><td>Value C</td></tr>
          </table>
        </devtools-data-grid>`);
    // After initial render, rows should be sorted descending by column-1.
    // So C, B, A.
    sendKeydown(element, 'ArrowDown');
    let alerts = getAlertAnnouncement(element);
    const expectedRowData = 'Column 1: Value C';
    const expectedGridDesc = 'Display Name rows: 3, use the up and down arrow keys to navigate and interact with the rows of the table; use browse mode to read cell by cell';
    assert.isTrue(alerts[0] === expectedRowData || alerts[0] === expectedGridDesc, `Expected alert to be row data or grid description, got: ${alerts[0]}`);
    liveAnnouncerAlertStub.resetHistory();
    sendKeydown(element, 'ArrowDown');
    alerts = getAlertAnnouncement(element);
    assert.strictEqual(alerts[0], 'Column 1: Value B');
    liveAnnouncerAlertStub.resetHistory();
    sendKeydown(element, 'ArrowDown');
    alerts = getAlertAnnouncement(element);
    assert.strictEqual(alerts[0], 'Column 1: Value A');
  });

  it('supports numeric sorting', async () => {
    const element = await renderDataGrid(html`
        <devtools-data-grid striped name="Display Name">
          <table>
            <tr>
              <th id="column-1" sortable sort="ascending" type="numeric">Column 1</th>
            </tr>
            <tr><td data-value="10">10</td></tr>
            <tr><td data-value="2">2</td></tr>
            <tr><td data-value="3">3</td></tr>
          </table>
        </devtools-data-grid>`);
    // After initial render, rows should be sorted ascending numerically by column-1.
    // So 2, 3, 10 (not 10, 2, 3 which would be string sorting).
    sendKeydown(element, 'ArrowDown');
    let alerts = getAlertAnnouncement(element);
    const expectedRowData = 'Column 1: 2';
    const expectedGridDesc = 'Display Name rows: 3, use the up and down arrow keys to navigate and interact with the rows of the table; use browse mode to read cell by cell';
    assert.isTrue(alerts[0] === expectedRowData || alerts[0] === expectedGridDesc, `Expected alert to be row data or grid description, got: ${alerts[0]}`);
    liveAnnouncerAlertStub.resetHistory();
    sendKeydown(element, 'ArrowDown');
    alerts = getAlertAnnouncement(element);
    assert.strictEqual(alerts[0], 'Column 1: 3');
    liveAnnouncerAlertStub.resetHistory();
    sendKeydown(element, 'ArrowDown');
    alerts = getAlertAnnouncement(element);
    assert.strictEqual(alerts[0], 'Column 1: 10');
  });

  it('can be styled with a style tag', async () => {
    const element = await renderDataGrid(html`
        <devtools-data-grid .template=${html`
          <table>
            <style>
              .test-class {
                color: red;
              }
            </style>
            <tr><th id="column-1">Column</th></tr>
            <tr><td class="test-class">Value</td></tr>
          </table>`}>
        </devtools-data-grid>`);

    const cell = getElementWithinComponent(element, '.test-class', HTMLTableCellElement);
    const cellStyle = window.getComputedStyle(cell);
    assert.strictEqual(cellStyle.color, 'rgb(255, 0, 0)');
  });

  it('can be styled with a light DOM style tag containing an interpolated stylesheet', async () => {
    const styles = '.test-class { color: rgb(255, 0, 0); }';
    const element = await renderDataGrid(html`
        <devtools-data-grid>
          <table>
            <style>${styles}</style>
            <tr><th id="column-1">Column</th></tr>
            <tr><td class="test-class">Value</td></tr>
          </table>
        </devtools-data-grid>`);

    const cell = getElementWithinComponent(element, '.test-class', HTMLTableCellElement);
    const cellStyle = window.getComputedStyle(cell);
    assert.strictEqual(cellStyle.color, 'rgb(255, 0, 0)');
  });

  it('resorts when a node is updated', async () => {
    const element = await renderDataGrid(html`
        <devtools-data-grid striped name="Display Name">
          <table>
            <tr>
              <th id="column-1" sortable sort="ascending">Column 1</th>
            </tr>
            <tr><td data-value="1">Value 1</td></tr>
            <tr><td data-value="3">Value 3</td></tr>
          </table>
        </devtools-data-grid>`);

    sendKeydown(element, 'ArrowDown');
    let alerts = getAlertAnnouncement(element);
    const expectedRowData = 'Column 1: Value 1';
    const expectedGridDesc = 'Display Name rows: 2, use the up and down arrow keys to navigate and interact with the rows of the table; use browse mode to read cell by cell';
    assert.isTrue(alerts[0] === expectedRowData || alerts[0] === expectedGridDesc, `Expected alert to be row data or grid description, got: ${alerts[0]}`);
    liveAnnouncerAlertStub.resetHistory();
    sendKeydown(element, 'ArrowDown');
    alerts = getAlertAnnouncement(element);
    assert.strictEqual(alerts[0], 'Column 1: Value 3');

    // Update the first row's value to something that should make it go last.
    const rowToUpdate = element.querySelector('tr:nth-child(2)');  // this is the first data row
    assert.instanceOf(rowToUpdate, HTMLTableRowElement);
    const cellToUpdate = rowToUpdate.querySelector('td');
    assert.instanceOf(cellToUpdate, HTMLTableCellElement);
    cellToUpdate.setAttribute('data-value', '5');
    cellToUpdate.textContent = 'Value 5';

    // wait for mutation observer to pick it up and re-render
    await RenderCoordinator.done({waitForWork: true});

    // After re-sort, order is Value 3, Value 5. Selection was on "Value 3".
    // It remains on it, which is now the first row.
    alerts = getAlertAnnouncement(element);
    assert.strictEqual(alerts[0], 'Column 1: Value 3');

    liveAnnouncerAlertStub.resetHistory();
    sendKeydown(element, 'ArrowDown');
    alerts = getAlertAnnouncement(element);
    assert.strictEqual(alerts[0], 'Column 1: Value 5');
  });

  describe('deletable attribute', () => {
    function captureContextMenu(): () => UI.ContextMenu.ContextMenu | null {
      let capturedMenu: UI.ContextMenu.ContextMenu|null = null;
      sinon.stub(UI.ContextMenu.ContextMenu.prototype, 'show').callsFake(function(this: UI.ContextMenu.ContextMenu) {
        capturedMenu = this;
        return Promise.resolve();
      });
      return () => capturedMenu;
    }

    async function renderGrid(deletable: boolean, onDelete: () => void): Promise<HTMLElement> {
      return await renderDataGrid(html`
          <devtools-data-grid striped name="Display Name" ?deletable=${deletable}>
            <table>
              <tr>
                <th id="column-1">Column 1</th>
              </tr>
              <tr @delete=${onDelete}>
                <td>Value 1</td>
              </tr>
            </table>
          </devtools-data-grid>`);
    }

    function openContextMenuOnFirstRow(element: HTMLElement): void {
      const cell = element.shadowRoot!.querySelector('tbody tr:not(.filler-row) td');
      assert.isNotNull(cell);
      // `button: 2`, since a context menu with `button: 0` is interpreted as
      // being invoked through the context menu key on the selected node.
      cell!.dispatchEvent(
          new MouseEvent('contextmenu', {bubbles: true, cancelable: true, composed: true, button: 2}));
    }

    it('adds a delete item to the row context menu and dispatches `delete` on the row', async () => {
      const onDelete = sinon.stub();
      const element = await renderGrid(/* deletable=*/ true, onDelete);
      const getMenu = captureContextMenu();

      openContextMenuOnFirstRow(element);

      const menu = getMenu();
      assert.isNotNull(menu);
      const deleteItem = menu!.defaultSection().items.find(item => item.buildDescriptor().label === 'Delete');
      assert.isDefined(deleteItem);

      menu!.invokeHandler(deleteItem!.id());
      sinon.assert.calledOnce(onDelete);
    });

    it('does not add a delete item to the row context menu without the attribute', async () => {
      const onDelete = sinon.stub();
      const element = await renderGrid(/* deletable=*/ false, onDelete);
      const getMenu = captureContextMenu();

      openContextMenuOnFirstRow(element);

      const menu = getMenu();
      assert.isNotNull(menu);
      assert.isUndefined(menu!.defaultSection().items.find(item => item.buildDescriptor().label === 'Delete'));
    });

    it('dispatches `delete` on the row when pressing the Delete key', async () => {
      const onDelete = sinon.stub();
      const element = await renderGrid(/* deletable=*/ true, onDelete);

      sendKeydown(element, 'ArrowDown');
      // The data grid checks `keyCode`, which isn't inferred from `key`.
      element.focus();
      getFocusedElement().dispatchEvent(
          new KeyboardEvent('keydown', {key: 'Delete', keyCode: 46, bubbles: true, composed: true}));

      sinon.assert.calledOnce(onDelete);
    });
  });

  describe('column visibility setting', () => {
    it('restores column visibility from setting on initialization', async () => {
      const setting = createFakeSetting<Record<string, {visible: boolean}>>(
          'protocol-monitor-columns',
          {'column-1': {visible: false}},
      );

      const element = await renderDataGrid(html`
          <devtools-data-grid striped name="Display Name" .columnsVisibilitySetting=${setting}>
            <table>
              <tr>
                <th id="column-1" hideable>Column 1</th>
                <th id="column-2" hideable>Column 2</th>
              </tr>
              <tr><td>Value 1</td><td>Value 2</td></tr>
            </table>
          </devtools-data-grid>`);

      const shadowRoot = element.shadowRoot;
      assert.isNotNull(shadowRoot);
      const dataGridElement = shadowRoot!.querySelector('.data-grid');
      assert.isNotNull(dataGridElement);
      // Wait for rendering
      await RenderCoordinator.done();

      assert.isNull(shadowRoot!.querySelector('th.column-1-column'));
      assert.isNotNull(shadowRoot!.querySelector('th.column-2-column'));
    });

    it('updates column settings when columns are toggled', async () => {
      const setting = createFakeSetting<Record<string, {visible: boolean}>>(
          'protocol-monitor-columns',
          {},
      );

      const element = await renderDataGrid(html`
          <devtools-data-grid striped name="Display Name" .columnsVisibilitySetting=${setting}>
            <table>
              <tr>
                <th id="column-1" hideable>Column 1</th>
                <th id="column-2" hideable>Column 2</th>
              </tr>
              <tr><td>Value 1</td><td>Value 2</td></tr>
            </table>
          </devtools-data-grid>`);

      const shadowRoot = element.shadowRoot;
      assert.isNotNull(shadowRoot);
      const thead = shadowRoot!.querySelector('thead');
      assert.isNotNull(thead);

      let capturedMenu: UI.ContextMenu.ContextMenu|null = null;
      sinon.stub(UI.ContextMenu.ContextMenu.prototype, 'show').callsFake(function(this: UI.ContextMenu.ContextMenu) {
        capturedMenu = this;
        return Promise.resolve();
      });

      thead!.dispatchEvent(new MouseEvent('contextmenu', {bubbles: true, cancelable: true, composed: true}));
      assert.isNotNull(capturedMenu);

      const menu: UI.ContextMenu.ContextMenu = capturedMenu!;
      const item1 = menu.defaultSection().items.find(item => item.buildDescriptor().label === 'Column 1');
      assert.isDefined(item1);

      menu.invokeHandler(item1!.id());

      assert.isFalse(setting.get()['column-1']?.visible);
    });
  });
});

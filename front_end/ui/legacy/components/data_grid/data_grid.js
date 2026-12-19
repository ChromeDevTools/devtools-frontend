var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// ../../front_end/ui/legacy/components/data_grid/DataGrid.ts
var DataGrid_exports = {};
__export(DataGrid_exports, {
  Align: () => Align,
  CenterResizerOverBorderAdjustment: () => CenterResizerOverBorderAdjustment,
  ColumnResizePadding: () => ColumnResizePadding,
  CornerWidth: () => CornerWidth,
  CreationDataGridNode: () => CreationDataGridNode,
  DataGridImpl: () => DataGridImpl,
  DataGridNode: () => DataGridNode,
  DataGridWidget: () => DataGridWidget,
  DataType: () => DataType,
  Events: () => Events,
  Order: () => Order,
  ResizeMethod: () => ResizeMethod,
  dataGridStyles: () => dataGrid_css_default
});
import * as Common from "../../../../core/common/common.js";
import * as Host from "../../../../core/host/host.js";
import * as i18n from "../../../../core/i18n/i18n.js";
import * as Platform2 from "../../../../core/platform/platform.js";
import * as VisualLogging from "../../../visual_logging/visual_logging.js";
import * as UI from "../../legacy.js";

// gen/front_end/ui/legacy/components/data_grid/dataGrid.css.js
var dataGrid_css_default = `/*
 * Copyright 2021 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  .data-grid {
    position: relative;
    /* stylelint-disable-next-line declaration-no-important */
    border: var(--sys-size-1) solid var(--sys-color-divider) !important;
    /* See: crbug.com/1152736 for color variable migration. */
    line-height: 120%;

    :focus-visible {
      outline: var(--sys-size-2) solid var(--sys-color-state-focus-ring);
      outline-offset: calc(-1 * var(--sys-size-2));
    }
  }

  .data-grid table {
    table-layout: fixed;
    border-spacing: 0;
    border-collapse: separate;
    height: 100%;
    width: 100%;
  }

  .data-grid .data-container {
    position: absolute;
    inset: 0;
    overflow: hidden auto;
    transform: translateZ(0);
    background-color: var(--sys-color-cdt-base-container);
  }

  .data-grid thead {
    position: sticky;
    top: 0;
    /* 20px (--sys-size-9) row height + 1px (--sys-size-1) th bottom border */
    height: calc(var(--sys-size-9) + var(--sys-size-1));
    z-index: 2;
  }

  .data-grid .aria-live-label {
    width: var(--sys-size-1);
    height: var(--sys-size-1);
    overflow: hidden;
  }

  .data-grid.inline .data-container {
    position: static;
  }

  .data-grid .corner {
    width: var(--sys-size-7);
    padding-right: 0;
    padding-left: 0;
    /* stylelint-disable-next-line declaration-no-important */
    border-left: 0 none transparent !important;
  }

  .data-grid.inline .corner {
    display: none;
  }

  .data-grid.data-grid-fits-viewport .corner {
    display: none;
  }

  .data-grid .top-filler-td,
  .data-grid .bottom-filler-td {
    /* stylelint-disable-next-line declaration-no-important */
    height: auto !important;
    /* stylelint-disable-next-line declaration-no-important */
    padding: 0 !important;
  }

  .data-grid table.data {
    position: absolute;
    inset: 0;
    border-top: 0 none transparent;
    table-layout: fixed;
  }

  .data-grid.inline table.data {
    position: static;
  }

  .data-grid tbody tr {
    display: none;
    height: var(--sys-size-9);

    &:has(td.show-more) {
      height: var(--sys-size-13);
    }
  }

  .data-grid tbody tr.revealed {
    display: table-row;
  }

  .striped-data-grid .revealed.data-grid-data-grid-node:nth-child(odd):not(.dirty, .selected),
  .striped-data-grid-starts-with-odd .revealed.data-grid-data-grid-node:nth-child(even):not(.dirty, .selected) {
    background-color: var(--sys-color-surface1);
  }

  .data-grid td,
  .data-grid th {
    white-space: nowrap;
    text-overflow: ellipsis;
    overflow: hidden;
    line-height: var(--sys-typescale-body3-5-line-height);
    /* 20px (--sys-size-9) row height minus 2x 1px (--sys-size-1) vertical cell padding */
    height: calc(var(--sys-size-9) - 2 * var(--sys-size-1));
    border-left: var(--sys-size-1) solid var(--sys-color-divider);
    padding: var(--sys-size-1) var(--sys-size-3);
  }

  .data-grid.auto-row-height tbody tr {
    height: auto;
  }

  .data-grid.auto-row-height td {
    white-space: normal;
    height: auto;
  }

  .data-grid td {
    vertical-align: top;
    user-select: text;
  }

  .data-grid tr {
    background-color: var(--sys-color-surface);

    &:has(th) {
      background-color: var(--sys-color-surface1);
    }
  }

  .data-grid th {
    border-bottom: var(--sys-size-1) solid var(--sys-color-divider);
    text-align: left;
    font-weight: normal;
    vertical-align: middle;
  }

  .data-grid th:first-child,
  .data-grid td:first-child {
    border-left-width: 0;
  }

  .data-grid:focus-within tr.selected td,
  .data-grid:focus-within tr.selected th {
    border-left-color: var(--sys-color-divider-on-tonal-container);
  }

  .data-grid td > div,
  .data-grid th > div {
    white-space: nowrap;
    text-overflow: ellipsis;
    overflow: hidden;
    min-width: var(--sys-size-5);
  }

  .data-grid td.editing > div {
    text-overflow: clip;
  }

  .data-grid .center {
    text-align: center;
  }

  .data-grid .right {
    text-align: right;
  }

  .data-grid th.sortable {
    position: relative;
  }

  .data-grid th .sort-order-icon-container {
    min-width: 0;
    position: absolute;
    top: var(--sys-size-1);
    right: 0;
    bottom: var(--sys-size-1);
    display: flex;
    align-items: center;
  }

  .data-grid th .sort-order-icon {
    margin-right: var(--sys-size-3);
    margin-bottom: calc(-1 * var(--sys-size-2));
    width: var(--sys-size-7);
    height: var(--sys-size-7);
    display: none;
    background-color: var(--icon-default);
  }

  .data-grid th.sort-ascending .sort-order-icon {
    display: inline-block;
    mask-image: var(--image-file-triangle-up);
  }

  .data-grid th.sort-descending .sort-order-icon {
    display: inline-block;
    mask-image: var(--image-file-triangle-down);
  }

  .data-grid th.sort-ascending,
  .data-grid th.sort-descending {
    padding-right: var(--sys-size-7);
  }

  .data-grid th.sortable:hover,
  .data-grid th.sortable:focus-within {
    background-color: var(--sys-color-state-hover-on-subtle);
  }

  .data-grid .top-filler-td {
    border-bottom: 0 none transparent;
    line-height: 0;
  }

  .data-grid button {
    line-height: var(--sys-typescale-body3-5-line-height);
    color: inherit;
  }

  .data-grid td.disclosure::before {
    user-select: none;
    mask-image: var(--image-file-triangle-right);
    float: left;
    width: var(--sys-size-7);
    height: var(--sys-size-7);
    margin-right: var(--sys-size-2);
    content: "";
    position: relative;
    top: var(--sys-size-2);
    background-color: var(--icon-default);
    transition: transform 200ms;
  }

  .data-grid tr:not(.parent) td.disclosure::before {
    background-color: transparent;
  }

  .data-grid tr.expanded td.disclosure::before {
    transform: rotate(90deg);
  }

  .data-grid tbody tr.revealed.selected {
    background-color: var(--sys-color-neutral-container);
    color: inherit;
    outline: var(--sys-size-1) solid var(--sys-color-on-surface-subtle);
    outline-offset: calc(-1 * var(--sys-size-1));

    & ::selection {
      background-color: var(--sys-color-state-focus-select);
      color: currentcolor;
    }
  }

  .data-grid:focus-within tbody tr.revealed.selected {
    background-color: var(--sys-color-tonal-container);
  }

  .data-grid:focus-visible tbody tr.revealed.selected {
    outline: var(--sys-size-2) solid var(--sys-color-state-focus-ring);
    outline-offset: calc(-1 * var(--sys-size-2));
  }

  .data-grid tbody tr.revealed:not(.data-grid-filler-row, .selected):hover {
    background-color: var(--sys-color-state-hover-on-subtle);
  }

  .data-grid tbody tr.revealed.selected.dirty {
    color: var(--sys-color-on-tonal-container);
  }

  .data-grid.no-selection:focus-visible {
    outline: var(--sys-size-2) solid var(--sys-color-state-focus-ring);
    outline-offset: calc(-1 * var(--sys-size-2));
  }

  .data-grid:focus tbody tr.selected {
    background-color: var(--sys-color-tonal-container);
    color: var(--sys-color-on-tonal-container);

    --text-link: var(--sys-color-on-tonal-container);
  }

  .data-grid tbody tr.selected.dirty {
    --override-data-grid-dirty-background-color: var(--sys-color-error);

    background-color: var(--override-data-grid-dirty-background-color);
  }

  .data-grid:focus tr.selected.dirty {
    --override-data-grid-dirty-background-color: var(--sys-color-error-container);
  }

  .data-grid:focus tr.selected .devtools-link {
    color: var(--sys-color-on-tonal-container);
  }

  .data-grid:focus tr.parent.selected td.disclosure::before {
    background-color: var(--sys-color-on-tonal-container);
  }

  .data-grid tr.inactive {
    color: var(--sys-color-state-disabled);
    font-style: italic;
  }

  .data-grid tr.dirty {
    --override-data-grid-dirty-background-color: var(--sys-color-surface-error);

    background-color: var(--override-data-grid-dirty-background-color);
    color: var(--sys-color-error);
    font-style: normal;
  }

  .data-grid tr.highlighted:not(.selected) {
    background-color: var(--sys-color-surface-yellow);
  }

  .striped-data-grid
  .revealed.data-grid-data-grid-node.highlighted:nth-child(odd):not(.dirty, .selected),
  .striped-data-grid-starts-with-odd
  .revealed.data-grid-data-grid-node.highlighted:nth-child(even):not(.dirty, .selected) {
    background-color: var(--sys-color-surface-yellow-high);
  }

  .data-grid td.show-more {
    white-space: normal;
    gap: var(--sys-size-3);

    devtools-button {
      margin-right: var(--sys-size-6);
      position: relative;
      /* 2px (--sys-size-2) focus outline + 2px (--sys-size-2) outline-offset
       * minus 1px (--sys-size-1) cell padding. */
      margin-block: calc(2 * var(--sys-size-2) - var(--sys-size-1));
    }
  }

  .data-grid td.show-more::before {
    display: none;
  }

  .data-grid-resizer {
    position: absolute;
    top: 0;
    bottom: 0;
    width: var(--sys-size-3);
    z-index: 500;
  }

  @media (forced-colors: active) {
    .sort-order-icon-container .sort-order-icon {
      forced-color-adjust: none;
      background-color: ButtonText;
    }

    .data-grid td.disclosure::before {
      forced-color-adjust: none;
      color: ButtonText;
    }

    .data-grid.no-selection:focus-visible * {
      color: ButtonText;
    }

    .data-grid tbody tr.revealed:not(.data-grid-filler-row, .selected):hover,
    .data-grid:focus-within tbody tr.revealed.selected {
      background-color: Highlight;
    }

    .data-grid th.sortable:hover *,
    .data-grid tr.parent.selected td.disclosure::before,
    .data-grid:focus tr.parent.selected td.disclosure::before,
    .data-grid tbody tr.parent.revealed:hover td.disclosure::before {
      color: HighlightText;
    }

    .data-grid th.sortable:hover .sort-order-icon-container .sort-order-icon {
      background-color: HighlightText;
    }

    .striped-data-grid .revealed.data-grid-data-grid-node:nth-child(odd):not(.dirty, .selected),
    .striped-data-grid-starts-with-odd .revealed.data-grid-data-grid-node:nth-child(even):not(.dirty, .selected) {
      background-color: canvas;
    }

    .data-grid.no-selection:focus-visible {
      forced-color-adjust: none;
      border-color: Highlight;
    }

    .data-grid th.sortable:hover,
    .data-grid tbody tr.revealed:hover,
    .data-grid tbody tr.revealed.selected,
    .striped-data-grid .revealed:hover.data-grid-data-grid-node:nth-child(odd):not(.dirty, .selected),
    .striped-data-grid-starts-with-odd
    .revealed:hover.data-grid-data-grid-node:nth-child(even):not(.dirty, .selected) {
      forced-color-adjust: none;
      background-color: Highlight;
    }

    .data-grid tbody tr.revealed:hover *,
    .data-grid tbody tr.revealed.selected *,
    .data-grid tbody tr.revealed:focus *,
    .data-grid tbody tr.revealed:hover .heap-object-tag {
      color: HighlightText;
    }

    .data-grid tbody tr.revealed.selected,
    .data-grid:focus-visible tbody tr.revealed.selected {
      outline-color: HighlightText;
    }

    .data-grid th {
      background-color: canvas;
      border-color: Highlight;
    }
  }
}

/*# sourceURL=${import.meta.resolve("./dataGrid.css")} */`;

// ../../front_end/ui/legacy/components/data_grid/DataGrid.ts
var UIStrings = {
  /**
   * @description Accessible text label for expanded rows in a datagrid. Lowercase because it is inserted into the middle of another sentence.
   */
  expanded: "expanded",
  /**
   * @description Accessible text label for collapsed rows in a datagrid. Lowercase because it is inserted into the middle of another sentence.
   */
  collapsed: "collapsed",
  /**
   * @description Accessible text for a row in a datagrid announced by screen readers.
   * @example {Coverage grid} PH1
   * @example {expanded} PH2
   */
  sRowS: "{PH1} row {PH2}",
  /**
   * @description Accessible text indicating the number of rows in a datagrid. Lowercase because it is inserted into the middle of another sentence.
   * @example {1} PH1
   */
  rowsS: "rows: {PH1}",
  /**
   * @description Accessible text for a datagrid announced by screen readers when focusing the table without a selected row.
   * @example {Network} PH1
   * @example {rows: 27} PH2
   */
  sSUseTheUpAndDownArrowKeysTo: "{PH1} {PH2}, use the up and down arrow keys to navigate and interact with the rows of the table; use browse mode to read cell by cell",
  /**
   * @description Context menu item label to sort the rows of a datagrid by a column.
   */
  sortByString: "Sort by",
  /**
   * @description Context menu item label in a datagrid to reset column widths to their default values.
   */
  resetColumns: "Reset columns",
  /**
   * @description Context menu submenu label in a datagrid containing column header options.
   */
  headerOptions: "Header options",
  /**
   * @description Context menu item label in a datagrid to refresh the table contents.
   */
  refresh: "Refresh",
  /**
   * @description Context menu item label in a datagrid to add a new row.
   */
  addNew: "Add new",
  /**
   * @description Context menu item label in a datagrid to edit a specific column value in a row.
   * @example {pattern} PH1
   */
  editS: 'Edit "{PH1}"',
  /**
   * @description Context menu item label in a datagrid to delete a selected row.
   */
  delete: "Delete",
  /**
   * @description Accessible text indicating the depth level of a row in a hierarchical datagrid.
   * @example {1} PH1
   */
  levelS: "Level {PH1}",
  /**
   * @description Accessible text announced by screen readers for checked boolean cells in a datagrid.
   */
  checked: "Checked",
  /**
   * @description Accessible text announced by screen readers when a new editable empty row is added to a datagrid.
   */
  emptyRowCreated: "An empty table row was added. Double-click or use the context menu to edit.",
  /**
   * @description Accessible text announced by screen readers when focusing on a sortable column header in a datagrid.
   * @example {ascending} PH1
   */
  enterToSort: "Column sort state: {PH1}. Press enter to sort.",
  /**
   * @description Accessible label for sortable column headers in a datagrid.
   */
  sortableColumn: "Sortable column. Press enter to sort."
};
var str_ = i18n.i18n.registerUIStrings("ui/legacy/components/data_grid/DataGrid.ts", UIStrings);
var i18nString = i18n.i18n.getLocalizedString.bind(void 0, str_);
var elementToLongTextMap = /* @__PURE__ */ new WeakMap();
var nodeToColumnIdMap = /* @__PURE__ */ new WeakMap();
var elementToPreferedWidthMap = /* @__PURE__ */ new WeakMap();
var elementToPositionMap = /* @__PURE__ */ new WeakMap();
var elementToIndexMap = /* @__PURE__ */ new WeakMap();
var DataGridImpl = class _DataGridImpl extends Common.ObjectWrapper.ObjectWrapper {
  element;
  displayName;
  editCallback;
  deleteCallback;
  refreshCallback;
  dataTableHeaders;
  scrollContainerInternal;
  #dataContainer;
  dataTable;
  inline;
  columnsArray;
  columns;
  visibleColumnsArray;
  cellClass;
  #dataTableHead;
  headerRow;
  dataTableColumnGroup;
  dataTableBody;
  topFillerRow;
  bottomFillerRow;
  editing;
  selectedNode;
  expandNodesWhenArrowing;
  indentWidth;
  resizers;
  columnWidthsInitialized;
  cornerWidth;
  resizeMethod;
  headerContextMenuCallback;
  rowContextMenuCallback;
  tableContextMenuCallback;
  elementToDataGridNode;
  disclosureColumnId;
  sortColumnCell;
  #rootNode;
  editingNode;
  columnWeightsSetting;
  creationNode;
  currentResizer;
  dataGridWidget;
  constructor(dataGridParameters) {
    super();
    const { displayName, columns: columnsArray, deleteCallback, refreshCallback } = dataGridParameters;
    this.element = document.createElement("div");
    this.element.classList.add("data-grid");
    this.element.tabIndex = 0;
    this.element.addEventListener("keydown", this.keyDown.bind(this), false);
    this.element.addEventListener("contextmenu", this.contextMenu.bind(this), true);
    this.element.addEventListener("focusin", (event) => {
      this.updateGridAccessibleNameOnFocus();
      event.consume(true);
    });
    this.element.addEventListener("focusout", (event) => {
      event.consume(true);
    });
    UI.ARIAUtils.markAsApplication(this.element);
    this.displayName = displayName;
    this.deleteCallback = deleteCallback;
    this.refreshCallback = refreshCallback;
    this.dataTableHeaders = {};
    this.#dataContainer = this.element.createChild("div", "data-container");
    this.dataTable = this.#dataContainer.createChild("table", "data");
    this.scrollContainerInternal = this.#dataContainer;
    this.dataTable.addEventListener("dblclick", this.ondblclick.bind(this), false);
    this.dataTable.addEventListener("mousedown", this.mouseDownInDataTable.bind(this));
    this.dataTable.addEventListener("click", this.clickInDataTable.bind(this), true);
    this.inline = false;
    this.columnsArray = [];
    this.columns = {};
    this.visibleColumnsArray = columnsArray;
    columnsArray.forEach((column) => this.#addColumn(column));
    this.cellClass = null;
    this.dataTableColumnGroup = this.dataTable.createChild("colgroup");
    this.#dataTableHead = this.dataTable.createChild("thead");
    this.#dataTableHead.setAttribute("data-sticky-occluder", "");
    this.headerRow = this.#dataTableHead.createChild("tr");
    this.dataTableBody = this.dataTable.createChild("tbody");
    this.topFillerRow = this.dataTableBody.createChild("tr", "data-grid-filler-row revealed");
    UI.ARIAUtils.setHidden(this.topFillerRow, true);
    this.bottomFillerRow = this.dataTableBody.createChild("tr", "data-grid-filler-row revealed");
    UI.ARIAUtils.setHidden(this.bottomFillerRow, true);
    this.setVerticalPadding(0, 0, true);
    this.refreshHeader();
    this.editing = false;
    this.selectedNode = null;
    this.expandNodesWhenArrowing = true;
    this.setRootNode(new DataGridNode());
    this.setHasSelection(false);
    this.indentWidth = 15;
    this.resizers = [];
    this.columnWidthsInitialized = false;
    this.cornerWidth = CornerWidth;
    this.resizeMethod = "nearest" /* NEAREST */;
    this.headerContextMenuCallback = null;
    this.rowContextMenuCallback = null;
    this.tableContextMenuCallback = null;
    this.elementToDataGridNode = /* @__PURE__ */ new WeakMap();
  }
  setEditCallback(editCallback, _internalToken) {
    this.editCallback = editCallback;
  }
  firstSelectableNode() {
    let firstSelectableNode = this.#rootNode;
    while (firstSelectableNode && !firstSelectableNode.selectable) {
      firstSelectableNode = firstSelectableNode.traverseNextNode(true) || void 0;
    }
    return firstSelectableNode;
  }
  lastSelectableNode() {
    let lastSelectableNode = this.#rootNode;
    let iterator = this.#rootNode;
    while (iterator) {
      if (iterator.selectable) {
        lastSelectableNode = iterator;
      }
      iterator = iterator.traverseNextNode(true) || void 0;
    }
    return lastSelectableNode;
  }
  setElementContent(element, value) {
    const columnId = this.columnIdFromNode(element);
    if (!columnId) {
      return;
    }
    const column = this.columns[columnId];
    const parentElement = element.parentElement;
    let gridNode;
    if (parentElement) {
      gridNode = this.elementToDataGridNode.get(parentElement);
    }
    if (column.dataType === "Boolean" /* BOOLEAN */) {
      _DataGridImpl.setElementBoolean(element, Boolean(value), gridNode);
    } else if (value !== null) {
      _DataGridImpl.setElementText(element, value, Boolean(column.longText), gridNode);
    }
  }
  static setElementText(element, newText, longText, gridNode) {
    if (longText && newText.length > 1e3) {
      element.textContent = Platform2.StringUtilities.trimEndWithMaxLength(newText, 1e3);
      UI.Tooltip.Tooltip.install(element, newText);
      elementToLongTextMap.set(element, newText);
    } else {
      element.textContent = newText;
      UI.Tooltip.Tooltip.install(element, "");
      elementToLongTextMap.delete(element);
    }
    if (gridNode) {
      _DataGridImpl.updateNodeAccessibleText(gridNode);
    }
  }
  static setElementBoolean(element, value, gridNode) {
    element.textContent = value ? "\u2713" : "";
    UI.Tooltip.Tooltip.install(element, "");
    if (gridNode) {
      _DataGridImpl.updateNodeAccessibleText(gridNode);
    }
  }
  static updateNodeAccessibleText(gridNode) {
    let accessibleText = "";
    let colElement = gridNode.elementInternal?.children[0] || null;
    if (!colElement) {
      return;
    }
    while (colElement && !colElement.classList.contains("corner")) {
      let columnClass = null;
      for (const cssClass of colElement.classList) {
        if (cssClass.includes("-column")) {
          columnClass = cssClass.substring(0, cssClass.indexOf("-column"));
          break;
        }
      }
      if (columnClass && gridNode.dataGrid) {
        const colName = gridNode.dataGrid.columns[columnClass];
        if (colName) {
          accessibleText += `${colName.title}: ${colElement.textContent}, `;
        }
      }
      colElement = colElement.nextElementSibling;
    }
    if (accessibleText.length > 0) {
      accessibleText = accessibleText.substring(0, accessibleText.length - 2);
    }
    gridNode.nodeAccessibleText = accessibleText;
  }
  setStriped(isStriped) {
    this.element.classList.toggle("striped-data-grid", isStriped);
  }
  setFocusable(focusable) {
    this.element.tabIndex = focusable ? 0 : -1;
    if (focusable === false) {
      UI.ARIAUtils.removeRole(this.element);
    }
  }
  setHasSelection(hasSelected) {
    this.element.classList.toggle("no-selection", !hasSelected);
  }
  announceSelectedGridNode() {
    if (this.element === UI.DOMUtilities.deepActiveElement(this.element.ownerDocument) && this.selectedNode?.existingElement()) {
      let expandText;
      if (this.selectedNode.hasChildren()) {
        expandText = this.selectedNode.expanded ? i18nString(UIStrings.expanded) : i18nString(UIStrings.collapsed);
      }
      const accessibleText = expandText ? `${this.selectedNode.nodeAccessibleText}, ${expandText}` : this.selectedNode.nodeAccessibleText;
      UI.ARIAUtils.LiveAnnouncer.alert(accessibleText);
    }
  }
  getNumberOfRows() {
    return this.#rootNode ? this.enumerateChildren(this.#rootNode, [], 1).length : 0;
  }
  updateGridAccessibleNameOnFocus() {
    let accessibleText;
    if (this.selectedNode?.existingElement()) {
      let expandText = "";
      if (this.selectedNode.hasChildren()) {
        expandText = this.selectedNode.expanded ? i18nString(UIStrings.expanded) : i18nString(UIStrings.collapsed);
      }
      const rowHeader = i18nString(UIStrings.sRowS, { PH1: this.displayName, PH2: expandText });
      accessibleText = `${rowHeader} ${this.selectedNode.nodeAccessibleText}`;
    } else {
      if (!this.#rootNode) {
        return;
      }
      const numberOfRows = this.getNumberOfRows();
      const items = i18nString(UIStrings.rowsS, { PH1: numberOfRows });
      accessibleText = i18nString(UIStrings.sSUseTheUpAndDownArrowKeysTo, { PH1: this.displayName, PH2: items });
    }
    UI.ARIAUtils.LiveAnnouncer.alert(accessibleText);
  }
  #addColumn(column, position) {
    column.defaultWeight = column.weight;
    const columnId = column.id;
    if (columnId in this.columns) {
      this.#removeColumn(columnId);
    }
    if (position === void 0) {
      position = this.columnsArray.length;
    }
    this.columnsArray.splice(position, 0, column);
    this.columns[columnId] = column;
    if (column.disclosure) {
      this.disclosureColumnId = columnId;
    }
    const cell = document.createElement("th");
    cell.setAttribute(
      "jslog",
      `${VisualLogging.tableHeader().track({ click: column.sortable, resize: true }).context(Platform2.StringUtilities.toKebabCase(columnId))}`
    );
    cell.className = columnId + "-column";
    cell.setAttribute("tabindex", "0");
    cell.setAttribute("role", "columnheader");
    nodeToColumnIdMap.set(cell, columnId);
    this.dataTableHeaders[columnId] = cell;
    const div = document.createElement("div");
    if (column.titleDOMFragment) {
      div.appendChild(column.titleDOMFragment);
    } else {
      div.textContent = column.title || null;
    }
    cell.appendChild(div);
    if (column.sort) {
      cell.classList.add(column.sort);
      this.sortColumnCell = cell;
    }
    if (column.sortable) {
      cell.addEventListener("click", this.clickInHeaderCell.bind(this), false);
      cell.addEventListener("keydown", this.keydownHeaderCell.bind(this), false);
      cell.classList.add("sortable");
      const icon = document.createElement("span");
      icon.className = "sort-order-icon";
      cell.createChild("div", "sort-order-icon-container").appendChild(icon);
      if (column.title) {
        const columnLabel = `${column.title} - ${i18nString(UIStrings.sortableColumn)}`;
        UI.ARIAUtils.setLabel(cell, columnLabel);
      }
    }
  }
  addColumn(column, position) {
    this.#addColumn(column, position);
  }
  #removeColumn(columnId) {
    const column = this.columns[columnId];
    if (!column) {
      return;
    }
    delete this.columns[columnId];
    const index = this.columnsArray.findIndex((columnConfig) => columnConfig.id === columnId);
    this.columnsArray.splice(index, 1);
    const cell = this.dataTableHeaders[columnId];
    if (cell.parentElement) {
      cell.parentElement.removeChild(cell);
    }
    delete this.dataTableHeaders[columnId];
  }
  removeColumn(columnId) {
    this.#removeColumn(columnId);
  }
  setCellClass(cellClass) {
    this.cellClass = cellClass;
  }
  refreshHeader() {
    this.dataTableColumnGroup.removeChildren();
    this.headerRow.removeChildren();
    this.topFillerRow.removeChildren();
    this.bottomFillerRow.removeChildren();
    for (let i = 0; i < this.visibleColumnsArray.length; ++i) {
      const column = this.visibleColumnsArray[i];
      const columnId = column.id;
      const dataColumn = this.dataTableColumnGroup.createChild("col");
      if (column.width) {
        dataColumn.style.width = column.width;
      }
      this.headerRow.appendChild(this.dataTableHeaders[columnId]);
      const topFillerRowCell = this.topFillerRow.createChild("th", "top-filler-td");
      topFillerRowCell.textContent = column.title || null;
      topFillerRowCell.scope = "col";
      const bottomFillerRowChild = this.bottomFillerRow.createChild("td", "bottom-filler-td");
      nodeToColumnIdMap.set(bottomFillerRowChild, columnId);
    }
    const headerCorner = this.headerRow.createChild("th", "corner");
    UI.ARIAUtils.setHidden(headerCorner, true);
    const topFillerRowCornerCell = this.topFillerRow.createChild("th", "corner");
    topFillerRowCornerCell.classList.add("top-filler-td");
    topFillerRowCornerCell.scope = "col";
    this.bottomFillerRow.createChild("td", "corner").classList.add("bottom-filler-td");
    this.dataTableColumnGroup.createChild("col", "corner");
  }
  setVerticalPadding(top, bottom, isConstructorTime = false) {
    const topPx = top + "px";
    const bottomPx = top || bottom ? bottom + "px" : "auto";
    if (this.topFillerRow.style.height === topPx && this.bottomFillerRow.style.height === bottomPx) {
      return;
    }
    this.topFillerRow.style.height = topPx;
    this.bottomFillerRow.style.height = bottomPx;
    if (!isConstructorTime) {
      this.dispatchEventToListeners("PaddingChanged" /* PADDING_CHANGED */);
    }
  }
  setRootNode(rootNode) {
    if (this.#rootNode) {
      this.#rootNode.removeChildren();
      this.#rootNode.dataGrid = null;
      this.#rootNode.isRoot = false;
    }
    this.#rootNode = rootNode;
    rootNode.isRoot = true;
    rootNode.setHasChildren(false);
    rootNode.expandedInternal = true;
    rootNode.revealedInternal = true;
    rootNode.selectable = false;
    rootNode.dataGrid = this;
  }
  rootNode() {
    let rootNode = this.#rootNode;
    if (!rootNode) {
      rootNode = new DataGridNode();
      this.setRootNode(rootNode);
    }
    return rootNode;
  }
  isColumnEditable(columnId) {
    const column = this.columns[columnId];
    return Boolean(column && column.editable && this.editCallback);
  }
  ondblclick(event) {
    if (!this.editCallback || this.editing || this.editingNode) {
      return;
    }
    const columnId = this.columnIdFromNode(event.target);
    if (!columnId || !this.isColumnEditable(columnId)) {
      return;
    }
    this.startEditing(event.target);
  }
  startEditingColumnOfDataGridNode(node, cellIndex) {
    this.editing = true;
    this.editingNode = node;
    this.editingNode.select();
    const editingNodeElement = this.editingNode.element();
    if (!editingNodeElement) {
      return;
    }
    const element = editingNodeElement.children[cellIndex];
    const elementLongText = elementToLongTextMap.get(element);
    if (elementLongText) {
      element.textContent = elementLongText;
    }
    const column = this.visibleColumnsArray[cellIndex];
    if (column.dataType === "Boolean" /* BOOLEAN */) {
      const checkboxElement = UI.UIUtils.CheckboxLabel.create(void 0, node.data[column.id]);
      UI.ARIAUtils.setLabel(checkboxElement, column.title || "");
      let hasChanged = false;
      checkboxElement.style.height = "100%";
      checkboxElement.classList.add("inside-datagrid");
      const initialValue = checkboxElement.checked;
      checkboxElement.addEventListener("change", () => {
        hasChanged = true;
        this.editingCommitted(element, checkboxElement.checked, initialValue, void 0, "forward");
      }, false);
      checkboxElement.addEventListener("keydown", (event) => {
        if (event.key === "Tab") {
          event.consume(true);
          hasChanged = true;
          return this.editingCommitted(
            element,
            checkboxElement.checked,
            initialValue,
            void 0,
            event.shiftKey ? "backward" : "forward"
          );
        }
        if (event.key === " ") {
          event.consume(true);
          checkboxElement.checked = !checkboxElement.checked;
        } else if (event.key === "Enter") {
          event.consume(true);
          hasChanged = true;
          this.editingCommitted(element, checkboxElement.checked, initialValue, void 0, "forward");
        }
      }, false);
      checkboxElement.addEventListener("blur", () => {
        if (hasChanged) {
          return;
        }
        this.editingCommitted(element, checkboxElement.checked, checkboxElement.checked, void 0, "next");
      }, false);
      element.innerHTML = "";
      element.appendChild(checkboxElement);
      checkboxElement.focus();
    } else {
      UI.InplaceEditor.InplaceEditor.startEditing(element, this.startEditingConfig(element));
      const componentSelection = element.getComponentSelection();
      if (componentSelection) {
        componentSelection.selectAllChildren(element);
      }
    }
  }
  startEditingNextEditableColumnOfDataGridNode(node, columnIdentifier, inclusive) {
    const column = this.columns[columnIdentifier];
    const cellIndex = this.visibleColumnsArray.indexOf(column);
    const nextEditableColumn = this.nextEditableColumn(cellIndex, false, inclusive);
    if (nextEditableColumn !== -1) {
      this.startEditingColumnOfDataGridNode(node, nextEditableColumn);
    }
  }
  startEditing(target) {
    const element = UI.UIUtils.enclosingNodeOrSelfWithNodeName(target, "td");
    if (!element) {
      return;
    }
    this.editingNode = this.dataGridNodeFromNode(target);
    if (!this.editingNode) {
      if (!this.creationNode) {
        return;
      }
      this.editingNode = this.creationNode;
    }
    if (this.editingNode instanceof CreationDataGridNode && this.editingNode.isCreationNode) {
      this.startEditingColumnOfDataGridNode(this.editingNode, this.nextEditableColumn(-1));
      return;
    }
    const columnId = this.columnIdFromNode(target);
    if (!columnId) {
      return;
    }
    const column = this.columns[columnId];
    const cellIndex = this.visibleColumnsArray.indexOf(column);
    if (this.editingNode) {
      this.startEditingColumnOfDataGridNode(this.editingNode, cellIndex);
    }
  }
  renderInline() {
    this.element.classList.add("inline");
    this.cornerWidth = 0;
    this.inline = true;
    this.updateWidths();
  }
  startEditingConfig(_element) {
    return new UI.InplaceEditor.Config(this.editingCommitted.bind(this), this.editingCancelled.bind(this), void 0);
  }
  editingCommitted(element, newText, _oldText, _context, moveDirection) {
    const columnId = this.columnIdFromNode(element);
    if (!columnId) {
      this.editingCancelled(element);
      return;
    }
    const column = this.columns[columnId];
    const cellIndex = this.visibleColumnsArray.indexOf(column);
    if (!this.editingNode) {
      return;
    }
    const valueBeforeEditing = this.editingNode.data[columnId];
    const currentEditingNode = this.editingNode;
    function moveToNextIfNeeded(wasChange) {
      if (!moveDirection) {
        return;
      }
      if (moveDirection === "forward") {
        const firstEditableColumn = this.nextEditableColumn(-1);
        const isCreationNode = currentEditingNode instanceof CreationDataGridNode && currentEditingNode.isCreationNode;
        if (isCreationNode && cellIndex === firstEditableColumn && !wasChange) {
          return;
        }
        const nextEditableColumn = this.nextEditableColumn(cellIndex);
        if (nextEditableColumn !== -1) {
          this.startEditingColumnOfDataGridNode(currentEditingNode, nextEditableColumn);
          return;
        }
        const nextDataGridNode = currentEditingNode.traverseNextNode(true, null, true);
        if (nextDataGridNode) {
          this.startEditingColumnOfDataGridNode(nextDataGridNode, firstEditableColumn);
          return;
        }
        if (isCreationNode && wasChange && this.creationNode) {
          this.addCreationNode(false);
          this.startEditingColumnOfDataGridNode(this.creationNode, firstEditableColumn);
          return;
        }
        return;
      }
      if (moveDirection === "backward") {
        const prevEditableColumn = this.nextEditableColumn(cellIndex, true);
        if (prevEditableColumn !== -1) {
          this.startEditingColumnOfDataGridNode(currentEditingNode, prevEditableColumn);
          return;
        }
        const lastEditableColumn = this.nextEditableColumn(this.visibleColumnsArray.length, true);
        const nextDataGridNode = currentEditingNode.traversePreviousNode(true, true);
        if (nextDataGridNode) {
          this.startEditingColumnOfDataGridNode(nextDataGridNode, lastEditableColumn);
        }
        return;
      }
    }
    this.setElementContent(element, newText);
    if (valueBeforeEditing === newText) {
      this.editingCancelled(element);
      moveToNextIfNeeded.call(this, false);
      return;
    }
    this.editingNode.data[columnId] = newText;
    if (!this.editCallback) {
      return;
    }
    this.editCallback(this.editingNode, columnId, valueBeforeEditing, newText, moveDirection);
    if (this.editingNode instanceof CreationDataGridNode && this.editingNode.isCreationNode) {
      this.addCreationNode(false);
    }
    this.editingCancelled(element);
    moveToNextIfNeeded.call(this, true);
  }
  editingCancelled(_element) {
    this.editing = false;
    this.editingNode = null;
  }
  nextEditableColumn(cellIndex, moveBackward, inclusive) {
    const increment = moveBackward ? -1 : 1;
    const start = inclusive ? cellIndex : cellIndex + increment;
    const columns = this.visibleColumnsArray;
    for (let i = start; i >= 0 && i < columns.length; i += increment) {
      if (this.isColumnEditable(columns[i].id)) {
        return i;
      }
    }
    return -1;
  }
  sortColumnId() {
    if (!this.sortColumnCell) {
      return null;
    }
    return nodeToColumnIdMap.get(this.sortColumnCell) || null;
  }
  sortOrder() {
    if (!this.sortColumnCell || this.sortColumnCell.classList.contains("sort-ascending" /* Ascending */)) {
      return "sort-ascending" /* Ascending */;
    }
    if (this.sortColumnCell.classList.contains("sort-descending" /* Descending */)) {
      return "sort-descending" /* Descending */;
    }
    return null;
  }
  isSortOrderAscending() {
    return !this.sortColumnCell || this.sortColumnCell.classList.contains("sort-ascending" /* Ascending */);
  }
  autoSizeWidths(widths, minPercent, maxPercent) {
    if (minPercent) {
      minPercent = Math.min(minPercent, Math.floor(100 / widths.length));
    }
    let totalWidth = 0;
    for (let i = 0; i < widths.length; ++i) {
      totalWidth += widths[i];
    }
    let totalPercentWidth = 0;
    for (let i = 0; i < widths.length; ++i) {
      let width = Math.round(100 * widths[i] / totalWidth);
      if (minPercent && width < minPercent) {
        width = minPercent;
      } else if (maxPercent && width > maxPercent) {
        width = maxPercent;
      }
      totalPercentWidth += width;
      widths[i] = width;
    }
    let recoupPercent = totalPercentWidth - 100;
    while (minPercent && recoupPercent > 0) {
      for (let i = 0; i < widths.length; ++i) {
        if (widths[i] > minPercent) {
          --widths[i];
          --recoupPercent;
          if (!recoupPercent) {
            break;
          }
        }
      }
    }
    while (maxPercent && recoupPercent < 0) {
      for (let i = 0; i < widths.length; ++i) {
        if (widths[i] < maxPercent) {
          ++widths[i];
          ++recoupPercent;
          if (!recoupPercent) {
            break;
          }
        }
      }
    }
    return widths;
  }
  /**
   * The range of |minPercent| and |maxPercent| is [0, 100].
   *
   * FYI: Only used in test: chromium/src/third_party/blink/web_tests/http/tests/devtools/components/datagrid.js
   */
  autoSizeColumns(minPercent, maxPercent, maxDescentLevel) {
    let widths = [];
    for (let i = 0; i < this.columnsArray.length; ++i) {
      widths.push((this.columnsArray[i].title || "").length);
    }
    maxDescentLevel = maxDescentLevel || 0;
    if (!this.#rootNode) {
      return;
    }
    const children = this.enumerateChildren(this.#rootNode, [], maxDescentLevel + 1);
    for (let i = 0; i < children.length; ++i) {
      const node = children[i];
      for (let j = 0; j < this.columnsArray.length; ++j) {
        const text = String(node.data[this.columnsArray[j].id]);
        if (text.length > widths[j]) {
          widths[j] = text.length;
        }
      }
    }
    widths = this.autoSizeWidths(widths, minPercent, maxPercent);
    for (let i = 0; i < this.columnsArray.length; ++i) {
      this.columnsArray[i].weight = widths[i];
    }
    this.columnWidthsInitialized = false;
    this.updateWidths();
  }
  enumerateChildren(rootNode, result, maxLevel) {
    if (!rootNode.isRoot) {
      result.push(rootNode);
    }
    if (!maxLevel) {
      return [];
    }
    for (let i = 0; i < rootNode.children.length; ++i) {
      this.enumerateChildren(rootNode.children[i], result, maxLevel - 1);
    }
    return result;
  }
  onResize() {
    this.updateWidths();
  }
  // Updates the widths of the table, including the positions of the column
  // resizers.
  //
  // IMPORTANT: This function MUST be called once after the element of the
  // DataGrid is attached to its parent element and every subsequent time the
  // width of the parent element is changed in order to make it possible to
  // resize the columns.
  //
  // If this function is not called after the DataGrid is attached to its
  // parent element, then the DataGrid's columns will not be resizable.
  updateWidths() {
    if (!this.columnWidthsInitialized && this.element.offsetWidth) {
      const tableWidth = this.element.offsetWidth - this.cornerWidth;
      const cells = this.#dataTableHead.rows[0].cells;
      const numColumns = cells.length - 1;
      for (let i = 0; i < numColumns; i++) {
        const column = this.visibleColumnsArray[i];
        if (!column.weight) {
          column.weight = 100 * this.getPreferredWidth(i) / tableWidth || 10;
        }
      }
      this.columnWidthsInitialized = true;
    }
    this.applyColumnWeights();
  }
  indexOfVisibleColumn(columnId) {
    return this.visibleColumnsArray.findIndex((column) => column.id === columnId);
  }
  setName(name) {
    this.columnWeightsSetting = Common.Settings.Settings.instance().createSetting("data-grid-" + name + "-column-weights", {});
    this.loadColumnWeights();
  }
  resetColumnWeights() {
    for (const column of this.columnsArray) {
      if (!column.defaultWeight) {
        continue;
      }
      column.weight = column.defaultWeight;
    }
    this.applyColumnWeights();
    this.saveColumnWeights();
  }
  loadColumnWeights() {
    if (!this.columnWeightsSetting) {
      return;
    }
    const weights = this.columnWeightsSetting.get();
    for (let i = 0; i < this.columnsArray.length; ++i) {
      const column = this.columnsArray[i];
      const weight = weights[column.id];
      if (weight) {
        column.weight = weight;
      }
    }
    this.applyColumnWeights();
  }
  saveColumnWeights() {
    if (!this.columnWeightsSetting) {
      return;
    }
    const weights = {};
    for (let i = 0; i < this.columnsArray.length; ++i) {
      const column = this.columnsArray[i];
      weights[column.id] = column.weight;
    }
    this.columnWeightsSetting.set(weights);
  }
  wasShown() {
    this.loadColumnWeights();
  }
  willHide() {
  }
  getPreferredWidth(columnIndex) {
    return elementToPreferedWidthMap.get(this.dataTableColumnGroup.children[columnIndex]) || this.#dataTableHead.rows[0].cells[columnIndex].offsetWidth;
  }
  applyColumnWeights() {
    let tableWidth = this.element.offsetWidth - this.cornerWidth - 1;
    if (tableWidth <= 0) {
      return;
    }
    let sumOfWeights = 0;
    const fixedColumnWidths = [];
    for (let i = 0; i < this.visibleColumnsArray.length; ++i) {
      const column = this.visibleColumnsArray[i];
      if (column.fixedWidth) {
        const width = this.getPreferredWidth(i);
        fixedColumnWidths[i] = width;
        tableWidth -= width;
      } else {
        sumOfWeights += this.visibleColumnsArray[i].weight || 0;
      }
    }
    let sum = 0;
    let lastOffset = 0;
    const minColumnWidth = ColumnResizePadding;
    for (let i = 0; i < this.visibleColumnsArray.length; ++i) {
      const column = this.visibleColumnsArray[i];
      let width;
      if (column.fixedWidth) {
        width = fixedColumnWidths[i];
      } else {
        sum += column.weight || 0;
        const offset = sum * tableWidth / sumOfWeights | 0;
        width = Math.max(offset - lastOffset, minColumnWidth);
        lastOffset = offset;
      }
      this.setPreferredWidth(i, width);
    }
    this.positionResizers();
  }
  setColumnsVisibility(columnsVisibility) {
    this.visibleColumnsArray = [];
    for (const column of this.columnsArray) {
      if (columnsVisibility.has(column.id)) {
        this.visibleColumnsArray.push(column);
      }
    }
    this.refreshHeader();
    this.applyColumnWeights();
    const nodes = this.enumerateChildren(this.rootNode(), [], -1);
    for (const node of nodes) {
      node.refresh();
    }
  }
  get scrollContainer() {
    return this.scrollContainerInternal;
  }
  positionResizers() {
    const headerTableColumns = this.dataTableColumnGroup.children;
    const numColumns = headerTableColumns.length - 1;
    const left = [];
    const resizers = this.resizers;
    while (resizers.length > numColumns - 1) {
      const resizer = resizers.pop();
      if (resizer) {
        resizer.remove();
      }
    }
    for (let i = 0; i < numColumns - 1; i++) {
      left[i] = (left[i - 1] || 0) + this.#dataTableHead.rows[0].cells[i].offsetWidth;
    }
    for (let i = 0; i < numColumns - 1; i++) {
      let resizer = resizers[i];
      if (!resizer) {
        resizer = document.createElement("div");
        elementToIndexMap.set(resizer, i);
        resizer.classList.add("data-grid-resizer");
        UI.UIUtils.installDragHandle(
          resizer,
          this.startResizerDragging.bind(this),
          this.resizerDragging.bind(this),
          this.endResizerDragging.bind(this),
          "col-resize"
        );
        this.element.appendChild(resizer);
        resizers.push(resizer);
      }
      if (elementToPositionMap.get(resizer) !== left[i]) {
        elementToPositionMap.set(resizer, left[i]);
        resizer.style.left = left[i] + "px";
      }
    }
  }
  addCreationNode(hasChildren) {
    if (this.creationNode) {
      this.creationNode.isCreationNode = false;
    }
    const emptyData = {};
    for (const column in this.columns) {
      emptyData[column] = null;
    }
    this.creationNode = new CreationDataGridNode(emptyData, hasChildren);
    UI.ARIAUtils.LiveAnnouncer.alert(i18nString(UIStrings.emptyRowCreated));
    this.rootNode().appendChild(this.creationNode);
  }
  keyDown(event) {
    if (!(event instanceof KeyboardEvent)) {
      return;
    }
    if (this.selectedNode) {
      if (this.selectedNode.element().tabIndex < 0) {
        void VisualLogging.logKeyDown(this.selectedNode.element(), event);
      }
    }
    if (event.shiftKey || event.metaKey || event.ctrlKey || this.editing || UI.UIUtils.isEditing()) {
      return;
    }
    let handled = false;
    let nextSelectedNode;
    if (!this.selectedNode) {
      if (event.key === "ArrowUp" && !event.altKey) {
        nextSelectedNode = this.lastSelectableNode();
      } else if (event.key === "ArrowDown" && !event.altKey) {
        nextSelectedNode = this.firstSelectableNode();
      }
      handled = nextSelectedNode ? true : false;
    } else if (event.key === "ArrowUp" && !event.altKey) {
      nextSelectedNode = this.selectedNode.traversePreviousNode(true);
      while (nextSelectedNode && !nextSelectedNode.selectable) {
        nextSelectedNode = nextSelectedNode.traversePreviousNode(true);
      }
      handled = nextSelectedNode ? true : false;
    } else if (event.key === "ArrowDown" && !event.altKey) {
      nextSelectedNode = this.selectedNode.traverseNextNode(true);
      while (nextSelectedNode && !nextSelectedNode.selectable) {
        nextSelectedNode = nextSelectedNode.traverseNextNode(true);
      }
      handled = nextSelectedNode ? true : false;
    } else if (event.key === "ArrowLeft") {
      if (this.selectedNode.expanded) {
        if (event.altKey) {
          this.selectedNode.collapseRecursively();
        } else {
          this.selectedNode.collapse();
        }
        handled = true;
      } else if (this.selectedNode.parent && !this.selectedNode.parent.isRoot) {
        handled = true;
        if (this.selectedNode.parent.selectable) {
          nextSelectedNode = this.selectedNode.parent;
          handled = nextSelectedNode ? true : false;
        } else if (this.selectedNode.parent) {
          this.selectedNode.parent.collapse();
        }
      }
    } else if (event.key === "ArrowRight") {
      if (!this.expandNodesWhenArrowing) {
        return;
      }
      if (!this.selectedNode.revealed) {
        this.selectedNode.reveal();
        handled = true;
      } else if (this.selectedNode.hasChildren()) {
        handled = true;
        if (this.selectedNode.expanded) {
          nextSelectedNode = this.selectedNode.children[0];
          handled = nextSelectedNode ? true : false;
        } else if (event.altKey) {
          this.selectedNode.expandRecursively();
        } else {
          this.selectedNode.expand();
        }
      }
    } else if (event.keyCode === 8 || event.keyCode === 46) {
      if (this.deleteCallback) {
        handled = true;
        this.deleteCallback(this.selectedNode);
      }
    } else if (event.key === "Enter") {
      if (this.editCallback) {
        handled = true;
        const selectedNodeElement = this.selectedNode.element();
        if (!selectedNodeElement) {
          return;
        }
        this.startEditing(selectedNodeElement.children[this.nextEditableColumn(-1)]);
      } else {
        this.dispatchEventToListeners("OpenedNode" /* OPENED_NODE */, this.selectedNode);
      }
    }
    if (nextSelectedNode) {
      nextSelectedNode.reveal();
      nextSelectedNode.select();
    }
    const activeElement = UI.DOMUtilities.deepActiveElement(this.element.ownerDocument);
    if (handled && this.element !== activeElement && !this.element.contains(activeElement)) {
      this.element.focus();
    }
    if (handled) {
      event.consume(true);
    }
  }
  updateSelectionBeforeRemoval(root, _onlyAffectsSubtree) {
    let ancestor = this.selectedNode;
    while (ancestor && ancestor !== root) {
      ancestor = ancestor.parent;
    }
    if (!ancestor) {
      return;
    }
    let nextSelectedNode;
    ancestor = root;
    while (ancestor && !ancestor.nextSibling) {
      ancestor = ancestor.parent;
    }
    if (ancestor) {
      nextSelectedNode = ancestor.nextSibling;
    }
    while (nextSelectedNode && !nextSelectedNode.selectable) {
      nextSelectedNode = nextSelectedNode.traverseNextNode(true);
    }
    if (!nextSelectedNode || nextSelectedNode.isCreationNode) {
      if (!root) {
        return;
      }
      nextSelectedNode = root.traversePreviousNode(true);
      while (nextSelectedNode && !nextSelectedNode.selectable) {
        nextSelectedNode = nextSelectedNode.traversePreviousNode(true);
      }
    }
    if (nextSelectedNode) {
      nextSelectedNode.reveal();
      nextSelectedNode.select();
    } else if (this.selectedNode) {
      this.selectedNode.deselect();
    }
  }
  dataGridNodeFromNode(target) {
    const rowElement = UI.UIUtils.enclosingNodeOrSelfWithNodeName(target, "tr");
    return rowElement && this.elementToDataGridNode.get(rowElement) || null;
  }
  columnIdFromNode(target) {
    const cellElement = UI.UIUtils.enclosingNodeOrSelfWithNodeName(target, "td");
    return cellElement && nodeToColumnIdMap.get(cellElement) || null;
  }
  /**
   * Mark the data-grid as inert, meaning that it will not capture any user interactions.
   * Useful in some panels where the empty state is actually an absolutely
   * positioned div put over the panel, and in that case we need to ensure the
   * hidden, empty data grid, does not capture any user interaction - in particular if they tab through the UI.
   */
  setInert(isInert) {
    if (isInert) {
      this.element.setAttribute("inert", "inert");
    } else {
      this.element.removeAttribute("inert");
    }
  }
  clickInHeaderCell(event) {
    const cell = UI.UIUtils.enclosingNodeOrSelfWithNodeName(event.target, "th");
    if (!cell) {
      return;
    }
    this.sortByColumnHeaderCell(cell);
  }
  keydownHeaderCell(event) {
    if (event.key === "Enter" || event.key === " ") {
      this.clickInHeaderCell(event);
    }
  }
  /**
   * Sorts by column header cell.
   * Additionally applies the aria-sort label to a column's th.
   * Guidance on values of attribute taken from
   * https://www.w3.org/TR/wai-aria-practices/examples/grid/dataGrids.html.
   */
  sortByColumnHeaderCell(cell) {
    if (!nodeToColumnIdMap.has(cell) || !cell.classList.contains("sortable")) {
      return;
    }
    let sortOrder = "sort-ascending" /* Ascending */;
    if (cell === this.sortColumnCell && this.isSortOrderAscending()) {
      sortOrder = "sort-descending" /* Descending */;
    }
    if (this.sortColumnCell) {
      this.sortColumnCell.classList.remove("sort-ascending" /* Ascending */, "sort-descending" /* Descending */);
      this.sortColumnCell.removeAttribute("aria-sort");
    }
    this.sortColumnCell = cell;
    cell.classList.add(sortOrder);
    const ariaLabel = this.isSortOrderAscending() ? "ascending" : "descending";
    cell.setAttribute("aria-sort", ariaLabel);
    UI.ARIAUtils.LiveAnnouncer.alert(i18nString(UIStrings.enterToSort, { PH1: ariaLabel || "" }));
    this.dispatchEventToListeners("SortingChanged" /* SORTING_CHANGED */);
  }
  markColumnAsSortedBy(columnId, sortOrder) {
    if (this.sortColumnCell) {
      this.sortColumnCell.classList.remove("sort-ascending" /* Ascending */, "sort-descending" /* Descending */);
    }
    this.sortColumnCell = this.dataTableHeaders[columnId];
    this.sortColumnCell.classList.add(sortOrder);
  }
  headerTableHeader(columnId) {
    return this.dataTableHeaders[columnId];
  }
  mouseDownInDataTable(event) {
    const target = event.target;
    const gridNode = this.dataGridNodeFromNode(target);
    if (!gridNode || !gridNode.selectable || gridNode.isEventWithinDisclosureTriangle(event)) {
      return;
    }
    const columnId = this.columnIdFromNode(target);
    if (columnId && this.columns[columnId].nonSelectable) {
      return;
    }
    const mouseEvent = event;
    const modifier = Host.Platform.platform() === "mac" ? mouseEvent.metaKey : mouseEvent.ctrlKey;
    if (modifier) {
      if (gridNode.selected) {
        gridNode.deselect();
      } else {
        gridNode.select();
      }
    } else {
      gridNode.select();
      this.dispatchEventToListeners("OpenedNode" /* OPENED_NODE */, gridNode);
    }
  }
  setTableContextMenuCallback(callback) {
    this.tableContextMenuCallback = callback;
  }
  setHeaderContextMenuCallback(callback) {
    this.headerContextMenuCallback = callback;
  }
  setRowContextMenuCallback(callback) {
    this.rowContextMenuCallback = callback;
  }
  contextMenu(event) {
    if (!(event instanceof MouseEvent)) {
      return;
    }
    const contextMenu = new UI.ContextMenu.ContextMenu(event);
    if (this.tableContextMenuCallback) {
      this.tableContextMenuCallback(contextMenu);
    }
    const target = event.target;
    const sortableVisibleColumns = this.visibleColumnsArray.filter((column) => {
      return column.sortable && column.title;
    });
    const sortableHiddenColumns = this.columnsArray.filter(
      (column) => sortableVisibleColumns.indexOf(column) === -1 && column.allowInSortByEvenWhenHidden
    );
    const sortableColumns = [...sortableVisibleColumns, ...sortableHiddenColumns];
    if (sortableColumns.length > 0) {
      const sortMenu = contextMenu.defaultSection().appendSubMenuItem(i18nString(UIStrings.sortByString), false, "sort-by");
      for (const column of sortableColumns) {
        const headerCell = this.dataTableHeaders[column.id];
        sortMenu.defaultSection().appendItem(
          column.title,
          this.sortByColumnHeaderCell.bind(this, headerCell),
          {
            jslogContext: Platform2.StringUtilities.toKebabCase(column.id)
          }
        );
      }
    }
    if (target.isSelfOrDescendant(this.#dataTableHead)) {
      if (this.headerContextMenuCallback) {
        this.headerContextMenuCallback(contextMenu);
      }
      contextMenu.defaultSection().appendItem(
        i18nString(UIStrings.resetColumns),
        this.resetColumnWeights.bind(this),
        { jslogContext: "reset-columns" }
      );
      void contextMenu.show();
      return;
    }
    const headerSubMenu = contextMenu.defaultSection().appendSubMenuItem(i18nString(UIStrings.headerOptions), false, "header-options");
    if (this.headerContextMenuCallback) {
      this.headerContextMenuCallback(headerSubMenu);
    }
    headerSubMenu.defaultSection().appendItem(
      i18nString(UIStrings.resetColumns),
      this.resetColumnWeights.bind(this),
      { jslogContext: "reset-columns" }
    );
    const isContextMenuKey = event.button === 0;
    const gridNode = isContextMenuKey ? this.selectedNode : this.dataGridNodeFromNode(target);
    const selectedNodeElement = this.selectedNode?.existingElement();
    if (isContextMenuKey && selectedNodeElement) {
      const boundingRowRect = selectedNodeElement.getBoundingClientRect();
      if (boundingRowRect) {
        const x = (boundingRowRect.right + boundingRowRect.left) / 2;
        const y = (boundingRowRect.bottom + boundingRowRect.top) / 2;
        contextMenu.setX(x);
        contextMenu.setY(y);
      }
    }
    if (this.refreshCallback && (!gridNode || gridNode !== this.creationNode)) {
      contextMenu.defaultSection().appendItem(
        i18nString(UIStrings.refresh),
        this.refreshCallback.bind(this),
        { jslogContext: "refresh" }
      );
    }
    if (gridNode && gridNode.selectable && !gridNode.isEventWithinDisclosureTriangle(event)) {
      if (this.editCallback) {
        if (gridNode === this.creationNode) {
          const firstEditColumnIndex = this.nextEditableColumn(-1);
          const tableCellElement = gridNode.element().children[firstEditColumnIndex];
          contextMenu.defaultSection().appendItem(
            i18nString(UIStrings.addNew),
            this.startEditing.bind(this, tableCellElement),
            { jslogContext: "add-new" }
          );
        } else if (isContextMenuKey) {
          const firstEditColumnIndex = this.nextEditableColumn(-1);
          if (firstEditColumnIndex > -1) {
            const firstColumn = this.visibleColumnsArray[firstEditColumnIndex];
            if (firstColumn && this.isColumnEditable(firstColumn.id)) {
              contextMenu.defaultSection().appendItem(
                i18nString(UIStrings.editS, { PH1: String(firstColumn.title) }),
                this.startEditingColumnOfDataGridNode.bind(this, gridNode, firstEditColumnIndex),
                { jslogContext: "edit" }
              );
            }
          }
        } else {
          const columnId = this.columnIdFromNode(target);
          if (columnId && this.isColumnEditable(columnId)) {
            contextMenu.defaultSection().appendItem(
              i18nString(UIStrings.editS, { PH1: String(this.columns[columnId].title) }),
              this.startEditing.bind(this, target),
              { jslogContext: "edit" }
            );
          }
        }
      }
      if (this.deleteCallback && gridNode !== this.creationNode) {
        contextMenu.defaultSection().appendItem(
          i18nString(UIStrings.delete),
          this.deleteCallback.bind(this, gridNode),
          { jslogContext: "delete" }
        );
      }
      if (this.rowContextMenuCallback) {
        this.rowContextMenuCallback(contextMenu, gridNode);
      }
    }
    void contextMenu.show();
  }
  clickInDataTable(event) {
    const gridNode = this.dataGridNodeFromNode(event.target);
    if (!gridNode || !gridNode.hasChildren() || !gridNode.isEventWithinDisclosureTriangle(event)) {
      return;
    }
    if (gridNode.expanded) {
      if (event.altKey) {
        gridNode.collapseRecursively();
      } else {
        gridNode.collapse();
      }
    } else if (event.altKey) {
      gridNode.expandRecursively();
    } else {
      gridNode.expand();
    }
  }
  setResizeMethod(method) {
    this.resizeMethod = method;
  }
  startResizerDragging(event) {
    this.currentResizer = event.target;
    return true;
  }
  endResizerDragging() {
    this.currentResizer = null;
    this.saveColumnWeights();
  }
  resizerDragging(event) {
    const resizer = this.currentResizer;
    if (!resizer) {
      return;
    }
    let dragPoint = event.clientX - this.element.getBoundingClientRect().left;
    let leftEdgeOfPreviousColumn = 0;
    let leftCellIndex = elementToIndexMap.get(resizer);
    if (leftCellIndex === void 0) {
      return;
    }
    let rightCellIndex = leftCellIndex + 1;
    for (let i = 0; i < leftCellIndex; i++) {
      leftEdgeOfPreviousColumn += this.getPreferredWidth(i);
    }
    if (this.resizeMethod === "last" /* LAST */) {
      rightCellIndex = this.resizers.length;
    } else if (this.resizeMethod === "first" /* FIRST */) {
      leftEdgeOfPreviousColumn += this.getPreferredWidth(leftCellIndex) - this.getPreferredWidth(0);
      leftCellIndex = 0;
    }
    const rightEdgeOfNextColumn = leftEdgeOfPreviousColumn + this.getPreferredWidth(leftCellIndex) + this.getPreferredWidth(rightCellIndex);
    const leftMinimum = leftEdgeOfPreviousColumn + ColumnResizePadding;
    const rightMaximum = rightEdgeOfNextColumn - ColumnResizePadding;
    if (leftMinimum > rightMaximum) {
      return;
    }
    dragPoint = Platform2.NumberUtilities.clamp(dragPoint, leftMinimum, rightMaximum);
    const position = dragPoint - CenterResizerOverBorderAdjustment;
    elementToPositionMap.set(resizer, position);
    resizer.style.left = position + "px";
    this.setPreferredWidth(leftCellIndex, dragPoint - leftEdgeOfPreviousColumn);
    this.setPreferredWidth(rightCellIndex, rightEdgeOfNextColumn - dragPoint);
    const leftColumn = this.visibleColumnsArray[leftCellIndex];
    const rightColumn = this.visibleColumnsArray[rightCellIndex];
    if (leftColumn.weight && rightColumn.weight) {
      const sumOfWeights = leftColumn.weight + rightColumn.weight;
      const delta = rightEdgeOfNextColumn - leftEdgeOfPreviousColumn;
      leftColumn.weight = (dragPoint - leftEdgeOfPreviousColumn) * sumOfWeights / delta;
      rightColumn.weight = (rightEdgeOfNextColumn - dragPoint) * sumOfWeights / delta;
    }
    this.positionResizers();
    this.updateWidths();
    event.preventDefault();
  }
  setPreferredWidth(columnIndex, width) {
    const dataTableChildElement = this.dataTableColumnGroup.children[columnIndex];
    elementToPreferedWidthMap.set(dataTableChildElement, width);
    dataTableChildElement.style.width = width + "px";
  }
  columnOffset(columnId) {
    if (!this.element.offsetWidth) {
      return 0;
    }
    for (let i = 1; i < this.visibleColumnsArray.length; ++i) {
      if (columnId === this.visibleColumnsArray[i].id) {
        if (this.resizers[i - 1]) {
          return elementToPositionMap.get(this.resizers[i - 1]) || 0;
        }
      }
    }
    return 0;
  }
  asWidget(element) {
    if (!this.dataGridWidget) {
      this.dataGridWidget = new DataGridWidget(this, element);
    }
    return this.dataGridWidget;
  }
  topFillerRowElement() {
    return this.topFillerRow;
  }
  // Note on the following methods:
  // The header row is a child of the scrollable container, and uses position: sticky
  // so it can visually obscure other elements below it in the grid. We need to manually
  // subtract the header's height when calculating the actual client area in which
  // data rows are visible. However, if a caller has set a different scroll container
  // then we report 0 height and the caller is expected to ensure their chosen scroll
  // container's height matches the visible scrollable data area as seen by the user.
  headerHeightInScroller() {
    return this.scrollContainer === this.#dataContainer ? this.headerHeight() : 0;
  }
  headerHeight() {
    return this.#dataTableHead.offsetHeight;
  }
  revealNode(element) {
    element.scrollIntoViewIfNeeded(false);
    if (element.offsetTop - this.scrollContainer.scrollTop < this.headerHeight()) {
      this.scrollContainer.scrollTop = element.offsetTop - this.headerHeight();
    }
  }
};
var CornerWidth = 14;
var Events = /* @__PURE__ */ ((Events3) => {
  Events3["SELECTED_NODE"] = "SelectedNode";
  Events3["DESELECTED_NODE"] = "DeselectedNode";
  Events3["OPENED_NODE"] = "OpenedNode";
  Events3["SORTING_CHANGED"] = "SortingChanged";
  Events3["PADDING_CHANGED"] = "PaddingChanged";
  Events3["EXPANDED_NODE"] = "ExpandedNode";
  Events3["COLLAPSED_NODE"] = "CollapsedNode";
  return Events3;
})(Events || {});
var Order = /* @__PURE__ */ ((Order2) => {
  Order2["Ascending"] = "sort-ascending";
  Order2["Descending"] = "sort-descending";
  return Order2;
})(Order || {});
var Align = /* @__PURE__ */ ((Align2) => {
  Align2["CENTER"] = "center";
  Align2["RIGHT"] = "right";
  return Align2;
})(Align || {});
var DataType = /* @__PURE__ */ ((DataType2) => {
  DataType2["STRING"] = "String";
  DataType2["BOOLEAN"] = "Boolean";
  DataType2["NUMBER"] = "Number";
  return DataType2;
})(DataType || {});
var ColumnResizePadding = 30;
var CenterResizerOverBorderAdjustment = 3;
var ResizeMethod = /* @__PURE__ */ ((ResizeMethod2) => {
  ResizeMethod2["NEAREST"] = "nearest";
  ResizeMethod2["FIRST"] = "first";
  ResizeMethod2["LAST"] = "last";
  return ResizeMethod2;
})(ResizeMethod || {});
var DataGridNode = class {
  elementInternal = null;
  expandedInternal = false;
  #selected = false;
  dirty = false;
  inactive = false;
  highlighted = false;
  #depth;
  revealedInternal;
  attachedInternal = false;
  savedPosition = null;
  #shouldRefreshChildren = true;
  children = [];
  dataGrid = null;
  parent = null;
  previousSibling = null;
  nextSibling = null;
  #disclosureToggleHitBoxWidth = 20;
  selectable = true;
  isRoot = false;
  nodeAccessibleText = "";
  cellAccessibleTextMap = /* @__PURE__ */ new Map();
  isCreationNode = false;
  #data;
  #hasChildren;
  constructor(data, hasChildren) {
    this.#data = data || {};
    this.#hasChildren = hasChildren || false;
  }
  element() {
    if (!this.elementInternal) {
      const element = this.createElement();
      this.createCells(element);
    }
    return this.elementInternal;
  }
  createElement() {
    this.elementInternal = document.createElement("tr");
    this.elementInternal.setAttribute("jslog", `${VisualLogging.tableRow().track({
      resize: true,
      keydown: "ArrowUp|ArrowDown|ArrowLeft|ArrowRight|Enter|Space"
    })}`);
    this.elementInternal.classList.add("data-grid-data-grid-node");
    if (this.dataGrid) {
      this.dataGrid.elementToDataGridNode.set(this.elementInternal, this);
    }
    if (this.#hasChildren) {
      this.elementInternal.classList.add("parent");
    }
    if (this.expanded) {
      this.elementInternal.classList.add("expanded");
    }
    if (this.selected) {
      this.elementInternal.classList.add("selected");
    }
    if (this.revealed) {
      this.elementInternal.classList.add("revealed");
    }
    if (this.dirty) {
      this.elementInternal.classList.add("dirty");
    }
    if (this.inactive) {
      this.elementInternal.classList.add("inactive");
    }
    if (this.highlighted) {
      this.elementInternal.classList.add("highlighted");
    }
    if (this.isCreationNode) {
      this.elementInternal.classList.add("creation-node");
    }
    return this.elementInternal;
  }
  existingElement() {
    return this.elementInternal || null;
  }
  resetElement() {
    this.elementInternal = null;
  }
  createCells(element) {
    element.removeChildren();
    if (!this.dataGrid || !this.parent) {
      return;
    }
    const columnsArray = this.dataGrid.visibleColumnsArray;
    const accessibleTextArray = [];
    if (this.#hasChildren || !this.parent.isRoot) {
      accessibleTextArray.push(i18nString(UIStrings.levelS, { PH1: this.depth + 1 }));
    }
    for (let i = 0; i < columnsArray.length; ++i) {
      const column = columnsArray[i];
      const cell = element.appendChild(this.createCell(column.id));
      if (column.dataType === "Boolean" /* BOOLEAN */ && this.data[column.id] === true) {
        this.setCellAccessibleName(i18nString(UIStrings.checked), cell, column.id);
      }
      accessibleTextArray.push(`${column.title}: ${this.cellAccessibleTextMap.get(column.id) || cell.textContent}`);
    }
    this.nodeAccessibleText = accessibleTextArray.join(", ");
    const cornerCell = this.createTDWithClass("corner");
    UI.ARIAUtils.setHidden(cornerCell, true);
    element.appendChild(cornerCell);
  }
  get data() {
    return this.#data;
  }
  set data(x) {
    this.#data = x || {};
    this.refresh();
  }
  get revealed() {
    if (this.revealedInternal !== void 0) {
      return this.revealedInternal;
    }
    let currentAncestor = this.parent;
    while (currentAncestor && !currentAncestor.isRoot) {
      if (!currentAncestor.expanded) {
        this.revealedInternal = false;
        return false;
      }
      currentAncestor = currentAncestor.parent;
    }
    this.revealed = true;
    return true;
  }
  set revealed(x) {
    if (this.revealedInternal === x) {
      return;
    }
    this.revealedInternal = x;
    if (this.elementInternal) {
      this.elementInternal.classList.toggle("revealed", this.revealedInternal);
    }
    for (let i = 0; i < this.children.length; ++i) {
      this.children[i].revealed = x && this.expanded;
    }
  }
  isDirty() {
    return this.dirty;
  }
  setDirty(dirty) {
    if (this.dirty === dirty) {
      return;
    }
    this.dirty = dirty;
    if (!this.elementInternal) {
      return;
    }
    if (dirty) {
      this.elementInternal.classList.add("dirty");
    } else {
      this.elementInternal.classList.remove("dirty");
    }
  }
  setInactive(inactive) {
    if (this.inactive === inactive) {
      return;
    }
    this.inactive = inactive;
    if (!this.elementInternal) {
      return;
    }
    if (inactive) {
      this.elementInternal.classList.add("inactive");
    } else {
      this.elementInternal.classList.remove("inactive");
    }
  }
  setHighlighted(highlighted) {
    if (this.highlighted === highlighted) {
      return;
    }
    this.highlighted = highlighted;
    if (!this.elementInternal) {
      return;
    }
    if (highlighted) {
      this.elementInternal.classList.add("highlighted");
    } else {
      this.elementInternal.classList.remove("highlighted");
    }
  }
  hasChildren() {
    return this.#hasChildren;
  }
  setHasChildren(x) {
    if (this.#hasChildren === x) {
      return;
    }
    this.#hasChildren = x;
    if (!this.elementInternal) {
      return;
    }
    this.elementInternal.classList.toggle("parent", this.#hasChildren);
    this.elementInternal.classList.toggle("expanded", this.#hasChildren && this.expanded);
  }
  get depth() {
    if (this.#depth !== void 0) {
      return this.#depth;
    }
    if (this.parent && !this.parent.isRoot) {
      this.#depth = this.parent.depth + 1;
    } else {
      this.#depth = 0;
    }
    return this.#depth;
  }
  get leftPadding() {
    return this.depth * (this.dataGrid ? this.dataGrid.indentWidth : 1);
  }
  get shouldRefreshChildren() {
    return this.#shouldRefreshChildren;
  }
  set shouldRefreshChildren(x) {
    this.#shouldRefreshChildren = x;
    if (x && this.expanded) {
      this.expand();
    }
  }
  get selected() {
    return this.#selected;
  }
  set selected(x) {
    if (x) {
      this.select();
    } else {
      this.deselect();
    }
  }
  get expanded() {
    return this.expandedInternal;
  }
  set expanded(x) {
    if (x) {
      this.expand();
    } else {
      this.collapse();
    }
  }
  refresh() {
    if (!this.dataGrid) {
      this.elementInternal = null;
    }
    if (!this.elementInternal) {
      return;
    }
    this.createCells(this.elementInternal);
  }
  createTDWithClass(className) {
    const cell = document.createElement("td");
    if (className) {
      cell.className = className;
    }
    const cellClass = this.dataGrid ? this.dataGrid.cellClass : null;
    if (cellClass) {
      cell.classList.add(cellClass);
    }
    return cell;
  }
  createTD(columnId) {
    const cell = this.createTDWithClass(columnId + "-column");
    nodeToColumnIdMap.set(cell, columnId);
    if (this.dataGrid) {
      const editableCell = this.dataGrid.isColumnEditable(columnId);
      cell.setAttribute(
        "jslog",
        `${VisualLogging.tableCell().track({
          click: true,
          keydown: editableCell ? "Enter|Space|Escape" : false,
          dblclick: editableCell,
          change: editableCell
        }).context(Platform2.StringUtilities.toKebabCase(columnId))}`
      );
      const alignment = this.dataGrid.columns[columnId].align;
      if (alignment) {
        cell.classList.add(alignment);
      }
      if (columnId === this.dataGrid.disclosureColumnId) {
        cell.classList.add("disclosure");
        if (this.leftPadding) {
          cell.style.setProperty("padding-left", this.leftPadding + "px");
        }
      }
      if (editableCell) {
        cell.tabIndex = 0;
        cell.ariaHasPopup = "true";
      }
    }
    return cell;
  }
  createCell(columnId) {
    const cell = this.createTD(columnId);
    const data = this.data[columnId];
    if (data instanceof Node) {
      cell.appendChild(data);
    } else if (data !== null && this.dataGrid) {
      this.dataGrid.setElementContent(cell, data);
    }
    return cell;
  }
  setCellAccessibleName(name, cell, columnId) {
    this.cellAccessibleTextMap.set(columnId, name);
    for (let i = 0; i < cell.children.length; i++) {
      UI.ARIAUtils.setHidden(cell.children[i], true);
    }
    UI.ARIAUtils.setLabel(cell, name);
  }
  nodeSelfHeight() {
    return 20;
  }
  appendChild(child) {
    this.insertChild(child, this.children.length);
  }
  resetNode(onlyCaches) {
    this.#depth = void 0;
    delete this.revealedInternal;
    if (onlyCaches) {
      return;
    }
    if (this.previousSibling) {
      this.previousSibling.nextSibling = this.nextSibling;
    }
    if (this.nextSibling) {
      this.nextSibling.previousSibling = this.previousSibling;
    }
    this.dataGrid = null;
    this.parent = null;
    this.nextSibling = null;
    this.previousSibling = null;
    this.attachedInternal = false;
  }
  insertChild(child, index) {
    if (!child) {
      throw new Error("insertChild: Node can't be undefined or null.");
    }
    if (child.parent === this) {
      const currentIndex = this.children.indexOf(child);
      if (currentIndex < 0) {
        console.assert(false, "Inconsistent DataGrid state");
      }
      if (currentIndex === index) {
        return;
      }
      if (currentIndex < index) {
        --index;
      }
    }
    child.remove();
    this.children.splice(index, 0, child);
    this.setHasChildren(true);
    child.parent = this;
    child.dataGrid = this.dataGrid;
    child.recalculateSiblings(index);
    child.#shouldRefreshChildren = true;
    let current = child.children[0];
    while (current) {
      current.resetNode(true);
      current.dataGrid = this.dataGrid;
      current.attachedInternal = false;
      current.#shouldRefreshChildren = true;
      current = current.traverseNextNode(false, child, true);
    }
    if (this.expanded) {
      child.attach();
    }
    if (!this.revealed) {
      child.revealed = false;
    }
  }
  remove() {
    if (this.parent) {
      this.parent.removeChild(this);
    }
  }
  removeChild(child) {
    if (!child) {
      throw new Error("removeChild: Node can't be undefined or null.");
    }
    if (child.parent !== this) {
      throw new Error("removeChild: Node is not a child of this node.");
    }
    const hadFocus = this.dataGrid?.element.hasFocus() ?? false;
    if (this.dataGrid) {
      this.dataGrid.updateSelectionBeforeRemoval(child, false);
    }
    child.detach();
    child.resetNode();
    Platform2.ArrayUtilities.removeElement(this.children, child, true);
    if (this.children.length <= 0) {
      this.setHasChildren(false);
    }
    if (hadFocus && this.dataGrid && !this.dataGrid.element.hasFocus()) {
      this.dataGrid.element.focus();
    }
  }
  removeChildren() {
    if (this.dataGrid) {
      this.dataGrid.updateSelectionBeforeRemoval(this, true);
    }
    for (let i = 0; i < this.children.length; ++i) {
      const child = this.children[i];
      child.detach();
      child.resetNode();
    }
    this.children = [];
    this.setHasChildren(false);
  }
  recalculateSiblings(myIndex) {
    if (!this.parent) {
      return;
    }
    const previousChild = this.parent.children[myIndex - 1] || null;
    if (previousChild) {
      previousChild.nextSibling = this;
    }
    this.previousSibling = previousChild;
    const nextChild = this.parent.children[myIndex + 1] || null;
    if (nextChild) {
      nextChild.previousSibling = this;
    }
    this.nextSibling = nextChild;
  }
  collapse() {
    if (this.isRoot) {
      return;
    }
    if (this.elementInternal) {
      this.elementInternal.classList.remove("expanded");
    }
    this.expandedInternal = false;
    if (this.selected && this.dataGrid) {
      this.dataGrid.announceSelectedGridNode();
    }
    for (let i = 0; i < this.children.length; ++i) {
      this.children[i].revealed = false;
    }
    this.dataGrid?.dispatchEventToListeners("CollapsedNode" /* COLLAPSED_NODE */, this);
  }
  collapseRecursively() {
    let item = this;
    while (item) {
      if (item.expanded) {
        item.collapse();
      }
      item = item.traverseNextNode(false, this, true);
    }
  }
  populate() {
  }
  expand() {
    if (!this.#hasChildren || this.expandedInternal) {
      return;
    }
    if (this.isRoot) {
      return;
    }
    if (this.revealed && !this.#shouldRefreshChildren) {
      for (let i = 0; i < this.children.length; ++i) {
        this.children[i].revealed = true;
      }
    }
    if (this.#shouldRefreshChildren) {
      for (let i = 0; i < this.children.length; ++i) {
        this.children[i].detach();
      }
      this.populate();
      if (this.attachedInternal) {
        for (let i = 0; i < this.children.length; ++i) {
          const child = this.children[i];
          if (this.revealed) {
            child.revealed = true;
          }
          child.attach();
        }
      }
      this.#shouldRefreshChildren = false;
    }
    if (this.elementInternal) {
      this.elementInternal.classList.add("expanded");
    }
    if (this.selected && this.dataGrid) {
      this.dataGrid.announceSelectedGridNode();
    }
    this.expandedInternal = true;
    this.dataGrid?.dispatchEventToListeners("ExpandedNode" /* EXPANDED_NODE */, this);
  }
  expandRecursively() {
    let item = this;
    while (item) {
      item.expand();
      item = item.traverseNextNode(false, this);
    }
  }
  reveal() {
    if (this.isRoot || !this.dataGrid) {
      return;
    }
    let currentAncestor = this.parent;
    while (currentAncestor && !currentAncestor.isRoot) {
      if (!currentAncestor.expanded) {
        currentAncestor.expand();
      }
      currentAncestor = currentAncestor.parent;
    }
    this.dataGrid.revealNode(this.element());
  }
  select(supressSelectedEvent) {
    if (!this.dataGrid || !this.selectable || this.selected) {
      return;
    }
    if (this.dataGrid.selectedNode) {
      this.dataGrid.selectedNode.deselect();
    }
    this.#selected = true;
    this.dataGrid.selectedNode = this;
    if (this.elementInternal) {
      this.elementInternal.classList.add("selected");
      this.elementInternal.focus();
      this.dataGrid.setHasSelection(true);
      this.dataGrid.announceSelectedGridNode();
    }
    if (!supressSelectedEvent) {
      this.dataGrid.dispatchEventToListeners("SelectedNode" /* SELECTED_NODE */, this);
    }
  }
  revealAndSelect() {
    if (this.isRoot) {
      return;
    }
    this.reveal();
    this.select();
  }
  deselect(supressDeselectedEvent) {
    if (this.dataGrid?.selectedNode !== this || !this.selected) {
      return;
    }
    this.#selected = false;
    this.dataGrid.selectedNode = null;
    if (this.elementInternal) {
      this.elementInternal.classList.remove("selected");
      this.dataGrid.setHasSelection(false);
    }
    if (!supressDeselectedEvent) {
      this.dataGrid.dispatchEventToListeners("DeselectedNode" /* DESELECTED_NODE */);
    }
  }
  traverseNextNode(skipHidden, stayWithin, dontPopulate, info) {
    if (!dontPopulate && this.#hasChildren) {
      this.populate();
    }
    if (info) {
      info.depthChange = 0;
    }
    let node = !skipHidden || this.revealed ? this.children[0] : null;
    if (node && (!skipHidden || this.expanded)) {
      if (info) {
        info.depthChange = 1;
      }
      return node;
    }
    if (this === stayWithin) {
      return null;
    }
    node = !skipHidden || this.revealed ? this.nextSibling : null;
    if (node) {
      return node;
    }
    node = this;
    while (node && !node.isRoot && !(!skipHidden || node.revealed ? node.nextSibling : null) && node.parent !== stayWithin) {
      if (info) {
        info.depthChange -= 1;
      }
      node = node.parent;
    }
    if (!node) {
      return null;
    }
    return !skipHidden || node.revealed ? node.nextSibling : null;
  }
  traversePreviousNode(skipHidden, dontPopulate) {
    let node = !skipHidden || this.revealed ? this.previousSibling : null;
    if (!dontPopulate && node && node.#hasChildren) {
      node.populate();
    }
    while (node && (!skipHidden || node.revealed && node.expanded ? node.children[node.children.length - 1] : null)) {
      if (!dontPopulate && node && node.#hasChildren) {
        node.populate();
      }
      node = !skipHidden || node.revealed && node.expanded ? node.children[node.children.length - 1] : null;
    }
    if (node) {
      return node;
    }
    if (!this.parent || this.parent.isRoot) {
      return null;
    }
    return this.parent;
  }
  isEventWithinDisclosureTriangle(event) {
    if (!this.#hasChildren) {
      return false;
    }
    const cell = UI.UIUtils.enclosingNodeOrSelfWithNodeName(event.target, "td");
    if (!cell || !(cell instanceof HTMLElement) || !cell.classList.contains("disclosure")) {
      return false;
    }
    const left = cell.getBoundingClientRect().left + this.leftPadding;
    return event.pageX >= left && event.pageX <= left + this.#disclosureToggleHitBoxWidth;
  }
  attach() {
    if (!this.dataGrid || this.attachedInternal) {
      return;
    }
    this.attachedInternal = true;
    const previousNode = this.traversePreviousNode(true, true);
    const previousElement = previousNode ? previousNode.element() : this.dataGrid.topFillerRow;
    this.dataGrid.dataTableBody.insertBefore(this.element(), previousElement.nextSibling);
    if (this.expandedInternal) {
      for (let i = 0; i < this.children.length; ++i) {
        this.children[i].attach();
      }
    }
  }
  detach() {
    if (!this.attachedInternal) {
      return;
    }
    this.attachedInternal = false;
    if (this.elementInternal) {
      this.elementInternal.remove();
    }
    for (let i = 0; i < this.children.length; ++i) {
      this.children[i].detach();
    }
  }
  savePosition() {
    if (this.savedPosition) {
      return;
    }
    if (!this.parent) {
      throw new Error("savePosition: Node must have a parent.");
    }
    this.savedPosition = { parent: this.parent, index: this.parent.children.indexOf(this) };
  }
  restorePosition() {
    if (!this.savedPosition) {
      return;
    }
    if (this.parent !== this.savedPosition.parent) {
      this.savedPosition.parent.insertChild(this, this.savedPosition.index);
    }
    this.savedPosition = null;
  }
};
var CreationDataGridNode = class extends DataGridNode {
  isCreationNode;
  constructor(data, hasChildren) {
    super(data, hasChildren);
    this.isCreationNode = true;
  }
};
var DataGridWidget = class extends UI.Widget.VBox {
  #dataGrid;
  #defaultFocused = true;
  constructor(dataGridOrElement, element) {
    super(dataGridOrElement instanceof HTMLElement ? dataGridOrElement : element);
    this.registerRequiredCSS(dataGrid_css_default);
    if (dataGridOrElement && !(dataGridOrElement instanceof HTMLElement)) {
      this.dataGrid = dataGridOrElement;
    }
  }
  get dataGrid() {
    return this.#dataGrid;
  }
  set dataGrid(dataGrid) {
    if (this.#dataGrid === dataGrid) {
      return;
    }
    if (this.#dataGrid) {
      if (this.isShowing()) {
        this.#dataGrid.willHide();
      }
      this.#dataGrid.element.remove();
      const prev = this.#dataGrid;
      if (prev.dataGridWidget === this) {
        prev.dataGridWidget = void 0;
      }
    }
    this.#dataGrid = dataGrid;
    dataGrid.dataGridWidget = this;
    this.element.appendChild(dataGrid.element);
    this.setDefaultFocusedElement(this.#defaultFocused ? dataGrid.element : null);
    if (this.isShowing()) {
      dataGrid.wasShown();
      dataGrid.onResize();
    }
  }
  get defaultFocused() {
    return this.#defaultFocused;
  }
  set defaultFocused(defaultFocused) {
    this.#defaultFocused = defaultFocused;
    this.setDefaultFocusedElement(defaultFocused && this.#dataGrid ? this.#dataGrid.element : null);
  }
  wasShown() {
    super.wasShown();
    this.#dataGrid?.wasShown();
  }
  willHide() {
    this.#dataGrid?.willHide();
    super.willHide();
  }
  onResize() {
    super.onResize();
    this.#dataGrid?.onResize();
  }
  elementsToRestoreScrollPositionsFor() {
    return this.#dataGrid ? [this.#dataGrid.scrollContainer] : [];
  }
};

// ../../front_end/ui/legacy/components/data_grid/ViewportDataGrid.ts
var ViewportDataGrid_exports = {};
__export(ViewportDataGrid_exports, {
  Events: () => Events2,
  ViewportDataGrid: () => ViewportDataGrid,
  ViewportDataGridNode: () => ViewportDataGridNode
});
import * as Common2 from "../../../../core/common/common.js";
import * as Platform3 from "../../../../core/platform/platform.js";
var ViewportDataGridBase = Common2.ObjectWrapper.eventMixin(
  DataGridImpl
);
var ViewportDataGrid = class extends ViewportDataGridBase {
  onScrollBound;
  visibleNodes;
  /**
   * A datagrid preference to express that the grid represents an updating log of rows (eg Network panel request log, websocket messages).
   * If `true`, the datagrid will mostly keep the scroll at the bottom, so new items are visible.
   * If the data is sorted descending (eg Performance Call Tree, heap snapshot), keep the default of `false`.
   */
  enableAutoScrollToBottom = false;
  /**
   * When true, the datagrid will manipulate the scrollTop to focus on the bottom, mostly so new additions are visible.
   * Some actions will unset this, like revealing or expanding a particular node.
   * Only matters if enableAutoScrollToBottom is true.
   */
  keepScrollingToBottom = false;
  updateIsFromUser;
  lastScrollTop;
  firstVisibleIsStriped;
  isStriped;
  filters = [];
  updateScheduled = false;
  updateGeneration = 0;
  constructor(dataGridParameters) {
    super(dataGridParameters);
    this.onScrollBound = this.onScroll.bind(this);
    this.scrollContainer.addEventListener("scroll", this.onScrollBound, true);
    this.visibleNodes = [];
    this.inline = false;
    this.updateIsFromUser = false;
    this.lastScrollTop = 0;
    this.firstVisibleIsStriped = false;
    this.isStriped = false;
    this.setRootNode(new ViewportDataGridNode());
  }
  setStriped(striped) {
    this.isStriped = striped;
    let startsWithOdd = true;
    if (this.visibleNodes.length) {
      const allChildren = this.filteredNodes();
      startsWithOdd = Boolean(allChildren.indexOf(this.visibleNodes[0]));
    }
    this.updateStripesClass(startsWithOdd);
  }
  setFilters(filters) {
    if (this.filters === filters) {
      return;
    }
    this.filters = filters;
    this.scheduleUpdate();
  }
  updateStripesClass(startsWithOdd) {
    this.element.classList.toggle("striped-data-grid", !startsWithOdd && this.isStriped);
    this.element.classList.toggle("striped-data-grid-starts-with-odd", startsWithOdd && this.isStriped);
  }
  setScrollContainer(scrollContainer) {
    this.scrollContainer.removeEventListener("scroll", this.onScrollBound, true);
    this.scrollContainerInternal = scrollContainer;
    this.scrollContainer.addEventListener("scroll", this.onScrollBound, true);
  }
  onResize() {
    if (this.keepScrollingToBottom) {
      this.scrollContainer.scrollTop = this.scrollContainer.scrollHeight - this.scrollContainer.clientHeight;
    }
    this.scheduleUpdate();
    super.onResize();
  }
  willHide() {
    this.updateScheduled = false;
    ++this.updateGeneration;
    super.willHide();
  }
  setEnableAutoScrollToBottom(stick) {
    this.keepScrollingToBottom = this.enableAutoScrollToBottom = stick;
  }
  onScroll(_event) {
    if (this.lastScrollTop !== this.scrollContainer.scrollTop) {
      this.scheduleUpdate(true);
    }
  }
  scheduleUpdateStructure() {
    this.scheduleUpdate();
  }
  scheduleUpdate(isFromUser) {
    this.updateIsFromUser = this.updateIsFromUser || Boolean(isFromUser);
    if (this.updateScheduled) {
      return;
    }
    this.updateScheduled = true;
    const generation = ++this.updateGeneration;
    window.requestAnimationFrame(() => {
      if (generation !== this.updateGeneration) {
        return;
      }
      this.updateScheduled = false;
      if (!this.element.isConnected) {
        return;
      }
      this.update();
    });
  }
  // TODO(allada) This should be fixed to never be needed. It is needed right now for network because removing
  // elements happens followed by a scheduleRefresh() which causes white space to be visible, but the waterfall
  // updates instantly.
  updateInstantly() {
    this.update();
  }
  renderInline() {
    this.inline = true;
    super.renderInline();
    this.update();
  }
  getStringifiedCellValues(data, columns) {
    return JSON.stringify(Object.entries(data).filter(([key]) => columns.has(key)).map(([, value]) => {
      if (value instanceof Node) {
        return value.textContent;
      }
      return String(value);
    })).toLowerCase();
  }
  testNodeWithFilter(node, filter) {
    let rowMatchesFilter = false;
    const { key, text, negative, regex } = filter;
    const dataToTest = this.getStringifiedCellValues(
      node.data,
      key ? new Set(key.split(",")) : new Set(this.visibleColumnsArray.map((column) => column.id))
    );
    if (regex) {
      rowMatchesFilter = regex.test(dataToTest);
    } else if (text) {
      rowMatchesFilter = dataToTest.includes(text.toLowerCase());
    }
    return negative ? !rowMatchesFilter : rowMatchesFilter;
  }
  testNodeWithFilters(node) {
    for (const filter of this.filters) {
      const nodeMatchesFilter = this.testNodeWithFilter(node, filter);
      if (!nodeMatchesFilter) {
        return false;
      }
    }
    return true;
  }
  calculateVisibleNodes(clientHeight, scrollTop) {
    const nodes = this.filteredNodes();
    if (this.inline) {
      return { topPadding: 0, bottomPadding: 0, contentHeight: 0, visibleNodes: nodes, offset: 0 };
    }
    const size = nodes.length;
    let i = 0;
    let y = 0;
    for (; i < size && y + nodes[i].nodeSelfHeight() < scrollTop; ++i) {
      y += nodes[i].nodeSelfHeight();
    }
    const start = i;
    const topPadding = y;
    for (; i < size && y < scrollTop + clientHeight; ++i) {
      y += nodes[i].nodeSelfHeight();
    }
    const end = i;
    let bottomPadding = 0;
    for (; i < size; ++i) {
      bottomPadding += nodes[i].nodeSelfHeight();
    }
    if (this.enableAutoScrollToBottom) {
      this.keepScrollingToBottom = end === nodes.length;
    }
    return {
      topPadding,
      bottomPadding,
      contentHeight: y - topPadding,
      visibleNodes: nodes.slice(start, end),
      offset: start
    };
  }
  getNumberOfRows() {
    return this.filteredNodes().length;
  }
  contentHeight() {
    const nodes = this.filteredNodes();
    let result = 0;
    for (let i = 0, size = nodes.length; i < size; ++i) {
      result += nodes[i].nodeSelfHeight();
    }
    return result;
  }
  // The datagrids assume a fixed height of rows, typically 20px. see nodeSelfHeight() and calculateVisibleNodes().
  update() {
    this.updateScheduled = false;
    ++this.updateGeneration;
    const clientHeight = this.scrollContainer.clientHeight - this.headerHeightInScroller();
    const contentHeight = this.contentHeight();
    const currentScrollTop = this.scrollContainer.scrollTop;
    const maxScrollTop = Math.max(0, contentHeight - clientHeight);
    let nextScrollTop = currentScrollTop;
    if (!this.updateIsFromUser && this.keepScrollingToBottom) {
      nextScrollTop = maxScrollTop;
    }
    this.updateIsFromUser = false;
    nextScrollTop = Math.min(maxScrollTop, nextScrollTop);
    const viewportState = this.calculateVisibleNodes(clientHeight, nextScrollTop);
    const visibleNodes = viewportState.visibleNodes;
    const visibleNodesSet = new Set(visibleNodes);
    for (let i = 0; i < this.visibleNodes.length; ++i) {
      const oldNode = this.visibleNodes[i];
      if (!visibleNodesSet.has(oldNode) && oldNode.attached()) {
        const element = oldNode.existingElement();
        if (element) {
          element.remove();
        }
      }
    }
    let previousElement = this.topFillerRowElement();
    const tBody = this.dataTableBody;
    let offset = viewportState.offset;
    if (visibleNodes.length) {
      const nodes = this.filteredNodes();
      const index = nodes.indexOf(visibleNodes[0]);
      this.updateStripesClass(Boolean(index % 2));
      if (this.keepScrollingToBottom && index !== -1 && Boolean(index % 2) !== this.firstVisibleIsStriped) {
        offset += 1;
      }
    }
    this.firstVisibleIsStriped = Boolean(offset % 2);
    for (let i = 0; i < visibleNodes.length; ++i) {
      const node = visibleNodes[i];
      const element = node.element();
      node.setStriped((offset + i) % 2 === 0);
      if (element !== previousElement.nextSibling) {
        tBody.insertBefore(element, previousElement.nextSibling);
      }
      node.revealed = true;
      previousElement = element;
    }
    this.setVerticalPadding(viewportState.topPadding, viewportState.bottomPadding);
    this.lastScrollTop = nextScrollTop;
    if (nextScrollTop !== currentScrollTop) {
      this.scrollContainer.scrollTop = nextScrollTop;
    }
    const contentFits = viewportState.contentHeight <= clientHeight && viewportState.topPadding + viewportState.bottomPadding === 0;
    if (contentFits !== this.element.classList.contains("data-grid-fits-viewport")) {
      this.element.classList.toggle("data-grid-fits-viewport", contentFits);
      this.updateWidths();
    }
    this.visibleNodes = visibleNodes;
    this.dispatchEventToListeners("ViewportCalculated" /* VIEWPORT_CALCULATED */);
  }
  revealViewportNode(node) {
    const nodes = this.filteredNodes();
    const index = nodes.indexOf(node);
    if (index === -1) {
      return;
    }
    let fromY = 0;
    for (let i = 0; i < index; ++i) {
      fromY += nodes[i].nodeSelfHeight();
    }
    const toY = fromY + node.nodeSelfHeight();
    let scrollTop = this.scrollContainer.scrollTop;
    const visibleHeight = this.scrollContainer.offsetHeight - this.headerHeightInScroller();
    if (scrollTop > fromY) {
      scrollTop = fromY;
      this.keepScrollingToBottom = false;
    } else if (scrollTop + visibleHeight < toY) {
      scrollTop = toY - visibleHeight;
    }
    this.scrollContainer.scrollTop = scrollTop;
  }
  filteredNodes() {
    return this.rootNode().flatChildren().filter(this.testNodeWithFilters.bind(this));
  }
};
var Events2 = /* @__PURE__ */ ((Events3) => {
  Events3["VIEWPORT_CALCULATED"] = "ViewportCalculated";
  return Events3;
})(Events2 || {});
var ViewportDataGridNode = class extends DataGridNode {
  stale;
  flatNodes;
  isStripedInternal;
  constructor(data, hasChildren) {
    super(data, hasChildren);
    this.stale = false;
    this.flatNodes = null;
    this.isStripedInternal = false;
  }
  element() {
    const existingElement = this.existingElement();
    const element = existingElement || this.createElement();
    if (!existingElement || this.stale) {
      this.createCells(element);
      this.stale = false;
    }
    return element;
  }
  nodeSelfHeight() {
    const firstVisibleRow = this.dataGrid?.topFillerRow?.nextElementSibling;
    const height = firstVisibleRow?.classList.contains("data-grid-data-grid-node") && firstVisibleRow.clientHeight;
    return height || super.nodeSelfHeight();
  }
  setStriped(isStriped) {
    this.isStripedInternal = isStriped;
    this.element().classList.toggle("odd", isStriped);
  }
  isStriped() {
    return this.isStripedInternal;
  }
  clearFlatNodes() {
    this.flatNodes = null;
    const parent = this.parent;
    if (parent) {
      parent.clearFlatNodes();
    }
  }
  flatChildren() {
    if (this.flatNodes) {
      return this.flatNodes;
    }
    const flatNodes = [];
    const children = [this.children];
    const counters = [0];
    let depth = 0;
    while (depth >= 0) {
      if (children[depth].length <= counters[depth]) {
        depth--;
        continue;
      }
      const node = children[depth][counters[depth]++];
      flatNodes.push(node);
      if (node.expanded && node.children.length) {
        depth++;
        children[depth] = node.children;
        counters[depth] = 0;
      }
    }
    this.flatNodes = flatNodes;
    return flatNodes;
  }
  insertChild(child, index) {
    this.clearFlatNodes();
    if (child.parent === this) {
      const currentIndex = this.children.indexOf(child);
      if (currentIndex < 0) {
        console.assert(false, "Inconsistent DataGrid state");
      }
      if (currentIndex === index) {
        return;
      }
      if (currentIndex < index) {
        --index;
      }
    }
    child.remove();
    child.parent = this;
    child.dataGrid = this.dataGrid;
    if (!this.children.length) {
      this.setHasChildren(true);
    }
    this.children.splice(index, 0, child);
    child.recalculateSiblings(index);
    if (this.expanded && this.dataGrid) {
      this.dataGrid.scheduleUpdateStructure();
    }
  }
  removeChild(child) {
    if (this.dataGrid) {
      this.dataGrid.updateSelectionBeforeRemoval(child, false);
    }
    this.clearFlatNodes();
    if (child.previousSibling) {
      child.previousSibling.nextSibling = child.nextSibling;
    }
    if (child.nextSibling) {
      child.nextSibling.previousSibling = child.previousSibling;
    }
    if (child.parent !== this) {
      throw new Error("removeChild: Node is not a child of this node.");
    }
    Platform3.ArrayUtilities.removeElement(this.children, child, true);
    child.unlink();
    if (!this.children.length) {
      this.setHasChildren(false);
    }
    if (this.expanded && this.dataGrid) {
      this.dataGrid.scheduleUpdateStructure();
    }
  }
  removeChildren() {
    if (this.dataGrid) {
      this.dataGrid.updateSelectionBeforeRemoval(this, true);
    }
    this.clearFlatNodes();
    for (let i = 0; i < this.children.length; ++i) {
      this.children[i].unlink();
    }
    this.children = [];
    if (this.expanded && this.dataGrid) {
      this.dataGrid.scheduleUpdateStructure();
    }
  }
  unlink() {
    const existingElement = this.existingElement();
    if (this.attached() && existingElement) {
      existingElement.remove();
    }
    this.resetNode();
  }
  collapse() {
    if (!this.expanded) {
      return;
    }
    this.clearFlatNodes();
    this.expandedInternal = false;
    const existingElement = this.existingElement();
    if (existingElement) {
      existingElement.classList.remove("expanded");
    }
    if (this.selected) {
      this.dataGrid.announceSelectedGridNode();
    }
    this.dataGrid.scheduleUpdateStructure();
    this.dataGrid?.dispatchEventToListeners("CollapsedNode" /* COLLAPSED_NODE */, this);
  }
  expand() {
    if (this.expanded) {
      return;
    }
    this.dataGrid.keepScrollingToBottom = false;
    this.clearFlatNodes();
    super.expand();
    this.dataGrid.scheduleUpdateStructure();
  }
  traverseNextNode(skipHidden, stayWithin, dontPopulate, info) {
    const result = super.traverseNextNode(skipHidden, stayWithin, dontPopulate, info);
    if (result && skipHidden && !this.dataGrid.testNodeWithFilters(result)) {
      return result.traverseNextNode(skipHidden, stayWithin, dontPopulate, info);
    }
    return result;
  }
  traversePreviousNode(skipHidden, dontPopulate) {
    const result = super.traversePreviousNode(skipHidden, dontPopulate);
    if (result && skipHidden && !this.dataGrid.testNodeWithFilters(result)) {
      return result.traversePreviousNode(skipHidden, dontPopulate);
    }
    return result;
  }
  attached() {
    const existingElement = this.existingElement();
    return Boolean(this.dataGrid && existingElement?.parentElement);
  }
  refresh() {
    if (this.attached()) {
      this.stale = true;
      this.dataGrid.scheduleUpdate();
    } else {
      this.resetElement();
    }
  }
  reveal() {
    this.dataGrid.revealViewportNode(this);
  }
  recalculateSiblings(index) {
    this.clearFlatNodes();
    super.recalculateSiblings(index);
  }
};

// ../../front_end/ui/legacy/components/data_grid/SortableDataGrid.ts
var SortableDataGrid_exports = {};
__export(SortableDataGrid_exports, {
  SortableDataGrid: () => SortableDataGrid,
  SortableDataGridNode: () => SortableDataGridNode
});
import * as Platform4 from "../../../../core/platform/platform.js";
var SortableDataGrid = class _SortableDataGrid extends ViewportDataGrid {
  sortingFunction;
  constructor(dataGridParameters) {
    super(dataGridParameters);
    this.sortingFunction = _SortableDataGrid.TrivialComparator;
    this.setRootNode(new SortableDataGridNode());
  }
  static TrivialComparator(_a, _b) {
    return 0;
  }
  static NumericComparator(columnId, a, b) {
    const aNumber = a.getNumericValue(columnId);
    const bNumber = b.getNumericValue(columnId);
    return aNumber < bNumber ? -1 : aNumber > bNumber ? 1 : 0;
  }
  static StringComparator(columnId, a, b) {
    const aValue = a.data[columnId];
    const bValue = b.data[columnId];
    const aString = aValue instanceof Node ? aValue.textContent : String(aValue);
    const bString = bValue instanceof Node ? bValue.textContent : String(bValue);
    if (!aString || !bString) {
      return 0;
    }
    return aString < bString ? -1 : aString > bString ? 1 : 0;
  }
  static Comparator(comparator, reverseMode, a, b) {
    if (a.isCreationNode && !b.isCreationNode) {
      return 1;
    }
    if (!a.isCreationNode && b.isCreationNode) {
      return -1;
    }
    return reverseMode ? comparator(b, a) : comparator(a, b);
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  static create(columnNames, values, displayName) {
    const numColumns = columnNames.length;
    if (!numColumns) {
      return null;
    }
    const columns = [];
    for (let i = 0; i < columnNames.length; ++i) {
      const id = String(i);
      columns.push({ id, title: columnNames[i], sortable: true });
    }
    const nodes = [];
    for (let i = 0; i < values.length / numColumns; ++i) {
      const data = {};
      for (let j = 0; j < columnNames.length; ++j) {
        data[j] = values[numColumns * i + j];
      }
      const node = new SortableDataGridNode(data);
      node.selectable = false;
      nodes.push(node);
    }
    const dataGrid = new _SortableDataGrid({ displayName, columns });
    const length = nodes.length;
    const rootNode = dataGrid.rootNode();
    for (let i = 0; i < length; ++i) {
      rootNode.appendChild(nodes[i]);
    }
    dataGrid.addEventListener("SortingChanged" /* SORTING_CHANGED */, sortDataGrid);
    function sortDataGrid() {
      const nodes2 = dataGrid.rootNode().children;
      const sortColumnId = dataGrid.sortColumnId();
      if (!sortColumnId) {
        return;
      }
      let columnIsNumeric = true;
      for (let i = 0; i < nodes2.length; i++) {
        if (nodes2[i].isCreationNode) {
          continue;
        }
        const value = nodes2[i].data[sortColumnId];
        if (isNaN(value instanceof Node ? value.textContent : value)) {
          columnIsNumeric = false;
          break;
        }
      }
      const comparator = columnIsNumeric ? _SortableDataGrid.NumericComparator : _SortableDataGrid.StringComparator;
      dataGrid.sortNodes(comparator.bind(null, sortColumnId), !dataGrid.isSortOrderAscending());
    }
    return dataGrid;
  }
  insertChild(node) {
    const root = this.rootNode();
    root.insertChildOrdered(node);
  }
  sortNodes(comparator, reverseMode) {
    this.sortingFunction = _SortableDataGrid.Comparator.bind(null, comparator, reverseMode);
    this.rootNode().recalculateSiblings(0);
    this.rootNode().sortChildren();
    this.scheduleUpdateStructure();
  }
};
var SortableDataGridNode = class extends ViewportDataGridNode {
  #numericData = /* @__PURE__ */ new Map();
  #childrenDirty = true;
  #lastSortingFunction = null;
  get data() {
    return super.data;
  }
  set data(x) {
    this.#numericData.clear();
    super.data = x;
  }
  getNumericValue(columnId) {
    let value = this.#numericData.get(columnId);
    if (value === void 0) {
      const rawValue = this.data[columnId];
      value = Number(rawValue instanceof Node ? rawValue.textContent : rawValue);
      this.#numericData.set(columnId, value);
    }
    return value;
  }
  insertChild(child, index) {
    super.insertChild(child, index);
    this.#childrenDirty = true;
  }
  removeChild(child) {
    super.removeChild(child);
    this.#childrenDirty = true;
  }
  refresh() {
    this.#numericData.clear();
    super.refresh();
    this.parent?.markChildrenDirty();
  }
  expand() {
    super.expand();
    this.sortChildren();
  }
  markChildrenDirty() {
    this.#childrenDirty = true;
  }
  insertChildOrdered(node) {
    const dataGrid = this.dataGrid;
    if (dataGrid) {
      this.insertChild(
        node,
        Platform4.ArrayUtilities.upperBound(
          this.children,
          node,
          dataGrid.sortingFunction
        )
      );
    }
  }
  sortChildren() {
    const dataGrid = this.dataGrid;
    if (!dataGrid || !this.expanded) {
      return;
    }
    if (this.#childrenDirty || this.#lastSortingFunction !== dataGrid.sortingFunction) {
      this.children.sort(dataGrid.sortingFunction);
      this.#childrenDirty = false;
      this.#lastSortingFunction = dataGrid.sortingFunction;
      for (let i = 0; i < this.children.length; ++i) {
        const child = this.children[i];
        child.recalculateSiblings(i);
      }
    }
    for (let i = 0; i < this.children.length; ++i) {
      const child = this.children[i];
      child.sortChildren();
    }
  }
};

// ../../front_end/ui/legacy/components/data_grid/ShowMoreDataGridNode.ts
var ShowMoreDataGridNode_exports = {};
__export(ShowMoreDataGridNode_exports, {
  ShowMoreDataGridNode: () => ShowMoreDataGridNode
});
import * as i18n3 from "../../../../core/i18n/i18n.js";
import * as UI2 from "../../legacy.js";
var UIStrings2 = {
  /**
   * @description Button label in a datagrid to show more rows before the current position.
   * @example {5} PH1
   */
  showDBefore: "Show {PH1} before",
  /**
   * @description Button label in a datagrid to show more rows after the current position.
   * @example {5} PH1
   */
  showDAfter: "Show {PH1} after",
  /**
   * @description Button label in a datagrid to show all remaining hidden rows.
   * @example {50} PH1
   */
  showAllD: "Show all {PH1}"
};
var str_2 = i18n3.i18n.registerUIStrings("ui/legacy/components/data_grid/ShowMoreDataGridNode.ts", UIStrings2);
var i18nString2 = i18n3.i18n.getLocalizedString.bind(void 0, str_2);
var ShowMoreDataGridNode = class extends DataGridNode {
  callback;
  startPosition;
  endPosition;
  chunkSize;
  showNext;
  showAll;
  showLast;
  selectable;
  hasCells;
  constructor(callback, startPosition, endPosition, chunkSize) {
    super({ summaryRow: true }, false);
    this.callback = callback;
    this.startPosition = startPosition;
    this.endPosition = endPosition;
    this.chunkSize = chunkSize;
    this.showNext = UI2.UIUtils.createTextButton(i18nString2(UIStrings2.showDBefore, { PH1: this.chunkSize }));
    this.showNext.addEventListener("click", this.showNextChunk.bind(this), false);
    this.showAll = UI2.UIUtils.createTextButton("");
    this.showAll.addEventListener("click", this.#showAll.bind(this), false);
    this.showLast = UI2.UIUtils.createTextButton(i18nString2(UIStrings2.showDAfter, { PH1: this.chunkSize }));
    this.showLast.addEventListener("click", this.showLastChunk.bind(this), false);
    this.updateLabels();
    this.selectable = false;
  }
  showNextChunk() {
    void this.callback(this.startPosition, this.startPosition + this.chunkSize);
  }
  #showAll() {
    void this.callback(this.startPosition, this.endPosition);
  }
  showLastChunk() {
    void this.callback(this.endPosition - this.chunkSize, this.endPosition);
  }
  updateLabels() {
    const totalSize = this.endPosition - this.startPosition;
    if (totalSize > this.chunkSize) {
      this.showNext.classList.remove("hidden");
      this.showLast.classList.remove("hidden");
    } else {
      this.showNext.classList.add("hidden");
      this.showLast.classList.add("hidden");
    }
    this.showAll.textContent = i18nString2(UIStrings2.showAllD, { PH1: totalSize });
  }
  createCells(element) {
    this.hasCells = false;
    super.createCells(element);
  }
  createCell(columnIdentifier) {
    const cell = this.createTD(columnIdentifier);
    cell.classList.add("show-more");
    if (!this.hasCells) {
      this.hasCells = true;
      if (this.depth && this.dataGrid) {
        cell.style.setProperty("padding-left", this.depth * this.dataGrid.indentWidth + "px");
      }
      cell.appendChild(this.showNext);
      cell.appendChild(this.showAll);
      cell.appendChild(this.showLast);
    }
    return cell;
  }
  setStartPosition(from) {
    this.startPosition = from;
    this.updateLabels();
  }
  setEndPosition(to) {
    this.endPosition = to;
    this.updateLabels();
  }
  nodeSelfHeight() {
    return 40;
  }
  dispose() {
  }
};

// ../../front_end/ui/legacy/components/data_grid/DataGridElement.ts
import * as Lit from "../../../lit/lit.js";
import * as UI3 from "../../legacy.js";
var DUMMY_COLUMN_ID = "dummy";
var elementToNode = /* @__PURE__ */ new WeakMap();
var DataGridElement = class extends UI3.UIUtils.HTMLElementWithLightDOMTemplate {
  static observedAttributes = ["striped", "name", "inline", "resize", "highlight", "deletable"];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  #dataGrid;
  #resizeObserver = new ResizeObserver(() => {
    if (!this.inline) {
      this.#dataGrid.onResize();
    }
  });
  #scrollResizeObserver = new ResizeObserver(() => {
    if (this.hasAttribute("autoscroll") && this.#stickToBottom) {
      const scroll = this.#dataGrid.scrollContainer;
      scroll.scrollTop = scroll.scrollHeight;
    }
  });
  #stickToBottom = true;
  #shadowRoot;
  #columns = [];
  #hideableColumns = /* @__PURE__ */ new Set();
  #hiddenColumns = /* @__PURE__ */ new Set();
  #styleClones = /* @__PURE__ */ new WeakMap();
  #usedCreationNode = null;
  #sortingChangedScheduled = false;
  #columnsVisibilitySetting;
  set columnsVisibilitySetting(setting) {
    this.#columnsVisibilitySetting = setting;
    this.#applyColumnVisibilitySetting();
  }
  get columnsVisibilitySetting() {
    return this.#columnsVisibilitySetting;
  }
  #applyColumnVisibilitySetting() {
    if (!this.#columnsVisibilitySetting) {
      return;
    }
    const settingValue = this.#columnsVisibilitySetting.get();
    let changed = false;
    for (const column of this.#columns) {
      if (this.#hideableColumns.has(column.id) && settingValue[column.id]?.visible === false) {
        if (!this.#hiddenColumns.has(column.id)) {
          this.#hiddenColumns.add(column.id);
          changed = true;
        }
      } else if (this.#hiddenColumns.has(column.id)) {
        this.#hiddenColumns.delete(column.id);
        changed = true;
      }
    }
    if (changed) {
      const visibleColumns = new Set(this.#columns.map(({ id }) => id).filter((id) => !this.#hiddenColumns.has(id)));
      this.#dataGrid.setColumnsVisibility(visibleColumns);
    }
  }
  constructor() {
    super();
    this.style.display = "flex";
    const autoRowHeight = this.getAttribute("row-height") === "auto";
    if (autoRowHeight) {
      this.#dataGrid = new DataGridImpl({
        displayName: this.getAttribute("name") ?? "",
        columns: []
      });
      this.#dataGrid.element.classList.add("auto-row-height");
    } else {
      this.#dataGrid = SortableDataGrid.create([DUMMY_COLUMN_ID], [], "");
    }
    this.#dataGrid.element.style.flex = "auto";
    this.#shadowRoot = UI3.UIUtils.createShadowRootWithCoreStyles(this, { delegatesFocus: true, cssFile: dataGrid_css_default });
    this.#shadowRoot.appendChild(this.#dataGrid.element);
    this.#dataGrid.addEventListener(
      "SelectedNode" /* SELECTED_NODE */,
      (e) => e.data.configElement.dispatchEvent(new CustomEvent("select"))
    );
    this.#dataGrid.addEventListener(
      "DeselectedNode" /* DESELECTED_NODE */,
      () => this.dispatchEvent(new CustomEvent("deselect"))
    );
    this.#dataGrid.addEventListener(
      "OpenedNode" /* OPENED_NODE */,
      (e) => e.data.configElement.dispatchEvent(new CustomEvent("open"))
    );
    this.#dataGrid.addEventListener(
      "ExpandedNode" /* EXPANDED_NODE */,
      (e) => e.data.configElement.dispatchEvent(new CustomEvent("expand"))
    );
    this.#dataGrid.addEventListener(
      "CollapsedNode" /* COLLAPSED_NODE */,
      (e) => e.data.configElement.dispatchEvent(new CustomEvent("collapse"))
    );
    this.#dataGrid.addEventListener("SortingChanged" /* SORTING_CHANGED */, () => this.dispatchEvent(new CustomEvent("sort", {
      detail: { columnId: this.#dataGrid.sortColumnId(), ascending: this.#dataGrid.isSortOrderAscending() }
    })));
    this.#dataGrid.setRowContextMenuCallback((menu, node) => {
      node.configElement.dispatchEvent(new CustomEvent("contextmenu", { detail: menu }));
    });
    this.#dataGrid.setHeaderContextMenuCallback((menu) => {
      for (const column of this.#columns) {
        if (this.#hideableColumns.has(column.id)) {
          menu.defaultSection().appendCheckboxItem(
            this.#dataGrid.columns[column.id].title,
            () => {
              if (this.#hiddenColumns.has(column.id)) {
                this.#hiddenColumns.delete(column.id);
              } else {
                this.#hiddenColumns.add(column.id);
              }
              this.#dataGrid.setColumnsVisibility(
                new Set(this.#columns.map(({ id }) => id).filter((column2) => !this.#hiddenColumns.has(column2)))
              );
              if (this.#columnsVisibilitySetting) {
                const settingValue = this.#columnsVisibilitySetting.get();
                settingValue[column.id] = { visible: !this.#hiddenColumns.has(column.id) };
                this.#columnsVisibilitySetting.set(settingValue);
              }
            },
            { checked: !this.#hiddenColumns.has(column.id) }
          );
        }
      }
    });
    this.#resizeObserver.observe(this);
    this.#updateColumns();
    this.addNodes(this.templateRoot.querySelectorAll("tr, style"));
  }
  connectedCallback() {
    const scroll = this.#dataGrid.scrollContainer;
    scroll.addEventListener("scroll", this.#onScroll);
    this.#scrollResizeObserver.observe(scroll.firstElementChild || scroll);
  }
  disconnectedCallback() {
    const scroll = this.#dataGrid.scrollContainer;
    scroll.removeEventListener("scroll", this.#onScroll);
    this.#scrollResizeObserver.disconnect();
  }
  #onScroll = () => {
    this.#stickToBottom = UI3.UIUtils.isScrolledToBottom(this.#dataGrid.scrollContainer);
  };
  attributeChangedCallback(name, oldValue, newValue) {
    if (oldValue === newValue) {
      return;
    }
    switch (name) {
      case "striped":
        this.#dataGrid.setStriped(newValue !== "true");
        break;
      case "name":
        this.#dataGrid.displayName = newValue ?? "";
        break;
      case "inline":
        this.#dataGrid.renderInline();
        break;
      case "resize":
        this.#dataGrid.setResizeMethod(newValue);
        break;
      case "highlight":
        queueMicrotask(() => {
          this.#revealHighlightedNode(Number(newValue));
        });
        break;
      case "deletable":
        this.#dataGrid.deleteCallback = this.deletable ? this.#deleteCallback.bind(this) : void 0;
        break;
    }
  }
  set striped(striped) {
    this.toggleAttribute("striped", striped);
  }
  get striped() {
    return hasBooleanAttribute(this, "striped");
  }
  set deletable(deletable) {
    this.toggleAttribute("deletable", deletable);
  }
  get deletable() {
    return hasBooleanAttribute(this, "deletable");
  }
  set inline(striped) {
    this.toggleAttribute("inline", striped);
  }
  get inline() {
    return hasBooleanAttribute(this, "inline");
  }
  set displayName(displayName) {
    this.setAttribute("name", displayName);
  }
  get displayName() {
    return this.getAttribute("name");
  }
  set resizeMethod(resizeMethod) {
    this.setAttribute("resize", resizeMethod);
  }
  get resizeMethod() {
    return this.getAttribute("resize");
  }
  set filters(filters) {
    if (this.#dataGrid instanceof SortableDataGrid) {
      this.#dataGrid.setFilters(filters);
      this.#dataGrid.element.setAttribute("aria-rowcount", String(this.#dataGrid.getNumberOfRows()));
    } else {
      this.#dataGrid.element.setAttribute("aria-rowcount", String(this.#dataGrid.rootNode().children.length));
    }
  }
  get columns() {
    return this.#columns;
  }
  #updateHasChildren(dataGridNode, dataRow) {
    let hasChildren = dataGridNode.children.length > 0;
    if (!hasChildren) {
      hasChildren = Boolean(dataRow.querySelector("td table"));
    }
    dataGridNode.setHasChildren(hasChildren);
  }
  #revealHighlightedNode(index) {
    if (isNaN(index) || index < 1) {
      return;
    }
    let count = 0;
    let node = this.#dataGrid.rootNode().traverseNextNode(true);
    while (node) {
      if (node.configElement.hasAttribute("highlighted")) {
        count++;
        if (count === index) {
          node.revealAndSelect();
          return;
        }
      }
      node = node.traverseNextNode(true);
    }
  }
  #updateColumns() {
    for (const column of Object.keys(this.#dataGrid.columns)) {
      this.#dataGrid.removeColumn(column);
    }
    this.#hideableColumns.clear();
    this.#columns = [];
    let hasEditableColumn = false;
    for (const column of this.templateRoot.querySelectorAll("th[id]") || []) {
      const id = column.id;
      let title = column.textContent?.trim() || "";
      const titleDOMFragment = column.firstElementChild ? document.createDocumentFragment() : void 0;
      if (titleDOMFragment) {
        title = "";
        for (const child of column.childNodes) {
          titleDOMFragment.appendChild(child.cloneNode(true));
          if (child instanceof Element && child.shadowRoot) {
            title += child.shadowRoot.textContent;
          } else if (child.nodeType !== Node.COMMENT_NODE) {
            title += child.textContent ?? "";
          }
        }
        title = title.trim();
      }
      const sortable = hasBooleanAttribute(column, "sortable");
      const width = column.getAttribute("width") ?? void 0;
      const fixedWidth = column.hasAttribute("fixed");
      let align = column.getAttribute("align") ?? void 0;
      if (align !== "center" /* CENTER */ && align !== "right" /* RIGHT */) {
        align = void 0;
      }
      const typeAttr = column.getAttribute("type");
      const dataType = typeAttr === "boolean" ? "Boolean" /* BOOLEAN */ : typeAttr === "numeric" ? "Number" /* NUMBER */ : "String" /* STRING */;
      const weight = parseFloat(column.getAttribute("weight") || "") ?? void 0;
      const editable = column.hasAttribute("editable");
      if (editable) {
        hasEditableColumn = true;
      }
      const sort = column.getAttribute("sort") === "descending" ? "sort-descending" /* Descending */ : column.getAttribute("sort") === "ascending" ? "sort-ascending" /* Ascending */ : void 0;
      const disclosure = hasBooleanAttribute(column, "disclosure");
      const columnDescriptor = {
        id,
        title,
        titleDOMFragment,
        sortable,
        sort,
        fixedWidth,
        width,
        align,
        weight,
        editable,
        dataType,
        disclosure
      };
      this.#dataGrid.addColumn(columnDescriptor);
      this.#columns.push(columnDescriptor);
      if (hasBooleanAttribute(column, "hideable")) {
        this.#hideableColumns.add(id);
      }
    }
    const visibleColumns = new Set(this.#columns.map(({ id }) => id).filter((id) => !this.#hiddenColumns.has(id)));
    this.#dataGrid.setColumnsVisibility(visibleColumns);
    this.#dataGrid.setEditCallback(hasEditableColumn ? this.#editCallback.bind(this) : void 0, INTERNAL_TOKEN);
    this.#applyColumnVisibilitySetting();
  }
  #needUpdateColumns(mutationList) {
    for (const mutation of mutationList) {
      for (const element of [...mutation.removedNodes, ...mutation.addedNodes]) {
        if (!(element instanceof HTMLElement)) {
          continue;
        }
        if (element.nodeName === "TH" || element.querySelector("th")) {
          return true;
        }
      }
      if (mutation.target instanceof HTMLElement && mutation.target.closest("th")) {
        return true;
      }
    }
    return false;
  }
  #getDataRows(nodes) {
    return [...nodes].flatMap((node) => {
      if (node instanceof HTMLTableRowElement) {
        return [node, ...node.querySelectorAll("table tr")];
      }
      if (node instanceof HTMLElement) {
        return [...node.querySelectorAll("tr")];
      }
      return [];
    }).filter((node) => node.querySelector("td") && !hasBooleanAttribute(node, "placeholder"));
  }
  #getStyleElements(nodes) {
    return [...nodes].flatMap((node) => {
      if (node instanceof HTMLStyleElement) {
        return [node];
      }
      if (node.parentElement instanceof HTMLStyleElement) {
        return [node.parentElement];
      }
      if (node instanceof HTMLElement) {
        return [...node.querySelectorAll("style")];
      }
      return [];
    });
  }
  #findNextExistingNode(element) {
    for (let e = element.nextElementSibling; e; e = e.nextElementSibling) {
      const nextNode = getNode(e);
      if (nextNode) {
        return nextNode;
      }
    }
    return null;
  }
  addNodes(nodes) {
    for (const element of this.#getDataRows(nodes)) {
      if (getNode(element)) {
        continue;
      }
      const parentRow = element.parentElement?.closest("td")?.closest("tr");
      const parentDataGridNode = parentRow ? getNode(parentRow) : void 0;
      if (parentRow && !parentDataGridNode) {
        continue;
      }
      const parentNode = parentDataGridNode || this.#dataGrid.rootNode();
      const nextNode = this.#findNextExistingNode(element);
      const index = nextNode ? parentNode.children.indexOf(nextNode) : parentNode.children.length;
      const node = this.#dataGrid instanceof SortableDataGrid ? new SortableNode(element, this) : new DynamicHeightNode(element, this);
      this.#updateHasChildren(node, element);
      if ((parentRow || node.hasChildren()) && !this.#dataGrid.disclosureColumnId) {
        this.#dataGrid.disclosureColumnId = this.#columns[0].id;
      }
      parentNode.insertChild(node, index);
      if (hasBooleanAttribute(element, "selected")) {
        node.select();
      }
      if (hasBooleanAttribute(element, "dirty")) {
        node.setDirty(true);
      }
      if (hasBooleanAttribute(element, "inactive")) {
        node.setInactive(true);
      }
      if (hasBooleanAttribute(element, "highlighted")) {
        node.setHighlighted(true);
      }
      if (hasBooleanAttribute(element, "expanded")) {
        node.expand();
      }
    }
    for (const element of new Set(this.#getStyleElements(nodes))) {
      const existingClone = this.#styleClones.get(element);
      if (existingClone) {
        if (existingClone.textContent !== element.textContent) {
          existingClone.textContent = element.textContent;
        }
      } else {
        const clone = element.cloneNode(true);
        this.#styleClones.set(element, clone);
        this.#shadowRoot.appendChild(clone);
      }
    }
    this.#scheduleSortingChanged();
  }
  removeNodes(nodes) {
    for (const element of this.#getDataRows(nodes)) {
      const node = getNode(element);
      if (node) {
        removeNode(node);
      }
    }
    for (const element of this.#getStyleElements(nodes)) {
      if (!this.templateRoot.contains(element)) {
        this.#styleClones.get(element)?.remove();
        this.#styleClones.delete(element);
      }
    }
  }
  updateNode(node, attributeName) {
    while (node?.parentNode && !(node instanceof HTMLElement)) {
      node = node.parentNode;
    }
    if (node instanceof HTMLStyleElement) {
      const clone = this.#styleClones.get(node);
      if (clone && clone.textContent !== node.textContent) {
        clone.textContent = node.textContent;
      }
      return;
    }
    const dataRow = node instanceof HTMLElement ? node.closest("tr") : null;
    const dataGridNode = dataRow ? getNode(dataRow) : null;
    if (dataGridNode && dataRow) {
      if (attributeName === "selected") {
        if (hasBooleanAttribute(dataRow, "selected")) {
          dataGridNode.select();
        } else {
          dataGridNode.deselect();
        }
      } else if (attributeName === "dirty") {
        dataGridNode.setDirty(hasBooleanAttribute(dataRow, "dirty"));
      } else if (attributeName === "inactive") {
        dataGridNode.setInactive(hasBooleanAttribute(dataRow, "inactive"));
      } else if (attributeName === "highlighted") {
        dataGridNode.setHighlighted(hasBooleanAttribute(dataRow, "highlighted"));
      } else if (attributeName === "expanded") {
        if (hasBooleanAttribute(dataRow, "expanded")) {
          dataGridNode.expand();
        } else {
          dataGridNode.collapse();
        }
      } else {
        this.#updateHasChildren(dataGridNode, dataRow);
        dataGridNode.refresh();
      }
    }
  }
  #scheduleSortingChanged() {
    if (this.#sortingChangedScheduled) {
      return;
    }
    this.#sortingChangedScheduled = true;
    queueMicrotask(() => {
      this.#sortingChangedScheduled = false;
      this.#dataGrid.dispatchEventToListeners("SortingChanged" /* SORTING_CHANGED */);
    });
  }
  deselectRow() {
    this.#dataGrid.selectedNode?.deselect();
  }
  #updateCreationNode() {
    if (this.#usedCreationNode) {
      removeNode(this.#usedCreationNode);
      this.#usedCreationNode = null;
      this.#dataGrid.creationNode = void 0;
    }
    const placeholder = this.templateRoot.querySelector("tr[placeholder]");
    if (!placeholder) {
      this.#dataGrid.creationNode?.remove();
      this.#dataGrid.creationNode = void 0;
    } else if (!getNode(placeholder)) {
      this.#dataGrid.creationNode?.remove();
      const node = this.#dataGrid instanceof SortableDataGrid ? new SortableNode(placeholder, this) : new DynamicHeightNode(placeholder, this);
      this.#dataGrid.creationNode = node;
      this.#dataGrid.rootNode().appendChild(node);
    }
  }
  onChange(mutationList) {
    if (this.#needUpdateColumns(mutationList)) {
      this.#updateColumns();
    }
    this.#updateCreationNode();
    const hadAddedNodes = mutationList.some((m) => m.addedNodes.length > 0);
    if (this.#dataGrid.sortColumnId() !== null && !hadAddedNodes) {
      this.#scheduleSortingChanged();
    }
  }
  #editCallback(node, columnId, valueBeforeEditing, newText, moveDirection) {
    if (node.isCreationNode) {
      this.#usedCreationNode = node;
      let hasNextEditableColumn = false;
      if (moveDirection) {
        const index = this.#columns.findIndex(({ id }) => id === columnId);
        const nextColumns = moveDirection === "forward" ? this.#columns.slice(index + 1) : this.#columns.slice(0, index);
        hasNextEditableColumn = nextColumns.some(({ editable }) => editable);
      }
      if (!hasNextEditableColumn) {
        node.deselect();
      }
      return;
    }
    node.configElement.dispatchEvent(new CustomEvent("edit", { detail: { columnId, valueBeforeEditing, newText } }));
  }
  #deleteCallback(node) {
    node.configElement.dispatchEvent(new CustomEvent("delete"));
  }
  addEventListener(...args) {
    super.addEventListener(...args);
    if (args[0] === "refresh") {
      this.#dataGrid.refreshCallback = this.#refreshCallback.bind(this);
    }
  }
  #refreshCallback() {
    this.dispatchEvent(new CustomEvent("refresh"));
  }
};
function nodeMixin(base) {
  return class extends base {
    #configElement;
    #dataGridElement;
    #addedClasses = /* @__PURE__ */ new Set();
    initElementNode(configElement, dataGridElement) {
      this.#configElement = configElement;
      this.#dataGridElement = dataGridElement;
      this.#updateData();
      this.isCreationNode = hasBooleanAttribute(this.#configElement, "placeholder");
    }
    get configElement() {
      return this.#configElement;
    }
    get dataGridElement() {
      return this.#dataGridElement;
    }
    #updateData() {
      const cells = [...this.#configElement.children].filter((c) => c.tagName === "TD");
      for (let i = 0; i < this.#dataGridElement.columns.length; ++i) {
        const cell = cells[i];
        if (!cell) {
          continue;
        }
        const column = this.#dataGridElement.columns[i];
        if (column.dataType === "Boolean" /* BOOLEAN */) {
          this.data[column.id] = hasBooleanAttribute(cell, "data-value") || cell.textContent === "true";
        } else {
          this.data[column.id] = cell.dataset.value ?? cell.textContent ?? "";
        }
      }
    }
    createElement() {
      const element = super.createElement();
      element.addEventListener("click", this.#onRowMouseEvent.bind(this), { capture: true });
      element.addEventListener("mouseenter", this.#onRowMouseEvent.bind(this));
      element.addEventListener("mouseleave", this.#onRowMouseEvent.bind(this));
      if (this.#configElement.hasAttribute("style")) {
        element.setAttribute("style", this.#configElement.getAttribute("style") || "");
      }
      for (const classToAdd of this.#configElement.classList) {
        element.classList.add(classToAdd);
      }
      return element;
    }
    refresh() {
      this.#updateData();
      super.refresh();
      const existingElement = this.existingElement();
      if (!existingElement) {
        return;
      }
      if (this.#configElement.hasAttribute("style")) {
        existingElement.setAttribute("style", this.#configElement.getAttribute("style") || "");
      }
      for (const addedClass of this.#addedClasses) {
        existingElement.classList.remove(addedClass);
      }
      for (const classToAdd of this.#configElement.classList) {
        existingElement.classList.add(classToAdd);
      }
    }
    #onRowMouseEvent(event) {
      if (!(event.target instanceof Element) || !(event.currentTarget instanceof HTMLElement)) {
        return;
      }
      const targetInConfigRow = UI3.UIUtils.HTMLElementWithLightDOMTemplate.findCorrespondingElement(
        event.target,
        event.currentTarget,
        this.#configElement
      );
      if (!targetInConfigRow) {
        return;
      }
      if (targetInConfigRow instanceof HTMLElement) {
        targetInConfigRow?.dispatchEvent(new MouseEvent(event.type, { bubbles: true, composed: true }));
      }
    }
    createCells(element) {
      const configCells = [...this.#configElement.querySelectorAll("td")];
      const hasCollspan = configCells.some((cell) => cell.hasAttribute("colspan"));
      if (!hasCollspan) {
        super.createCells(element);
      } else {
        for (const cell of configCells) {
          element.appendChild(cell.cloneNode(true));
        }
      }
    }
    createCell(columnId) {
      const index = this.#dataGridElement.columns.findIndex(({ id }) => id === columnId);
      if (this.#dataGridElement.columns[index].dataType === "Boolean" /* BOOLEAN */) {
        const cell2 = super.createCell(columnId);
        cell2.setAttribute("part", `${columnId}-column`);
        return cell2;
      }
      const cell = this.createTD(columnId);
      cell.setAttribute("part", `${columnId}-column`);
      const configCells = [...this.#configElement.children].filter((c) => c.tagName === "TD");
      const configCell = configCells[index];
      if (this.isCreationNode && !configCell) {
        return cell;
      }
      if (!configCell) {
        throw new Error(`Column ${columnId} not found in the data grid`);
      }
      for (const child of configCell.childNodes) {
        cell.appendChild(child.cloneNode(true));
      }
      for (const cssClass of configCell.classList) {
        cell.classList.add(cssClass);
      }
      cell.title = configCell.title;
      if (configCell.hasAttribute("aria-label")) {
        this.setCellAccessibleName(configCell.getAttribute("aria-label") || "", cell, columnId);
      }
      const style = configCell.getAttribute("style");
      if (style !== null) {
        cell.setAttribute("style", style);
      }
      return cell;
    }
    deselect() {
      super.deselect();
      if (this.isCreationNode) {
        this.#dataGridElement.dispatchEvent(new CustomEvent("create", { detail: this.data }));
      }
    }
  };
}
var SortableNode = class extends nodeMixin(SortableDataGridNode) {
  // clang-format on
  constructor(configElement, dataGridElement) {
    super();
    this.initElementNode(configElement, dataGridElement);
    elementToNode.set(configElement, this);
  }
};
var DynamicHeightNode = class extends nodeMixin(DataGridNode) {
  // clang-format on
  constructor(configElement, dataGridElement) {
    super();
    this.initElementNode(configElement, dataGridElement);
    elementToNode.set(configElement, this);
  }
};
customElements.define("devtools-data-grid", DataGridElement);
function hasBooleanAttribute(element, name) {
  return element.hasAttribute(name) && element.getAttribute(name) !== "false";
}
var INTERNAL_TOKEN = {
  token: "DataGridInternalToken"
};
var IfExpandedDirective = class extends Lit.Directive.Directive {
  #partInfo;
  constructor(partInfo) {
    if (partInfo.type !== Lit.Directive.PartType.CHILD) {
      throw new Error("ifExpanded directive must be used in a child node");
    }
    super(partInfo);
    this.#partInfo = partInfo;
  }
  render(content) {
    return this.#isInExpandedRow(this.#partInfo.startNode) ? content : Lit.nothing;
  }
  #isInExpandedRow(element) {
    if (!element) {
      return false;
    }
    if (!(element instanceof HTMLElement)) {
      element = element.parentNode;
    }
    if (!(element instanceof HTMLElement)) {
      return false;
    }
    const node = getNode(element.closest("tr") ?? void 0);
    if (!node) {
      return false;
    }
    return node.expanded;
  }
};
var ifExpanded = Lit.Directive.directive(IfExpandedDirective);
function getNode(element) {
  return element ? elementToNode.get(element) : void 0;
}
function removeNode(node) {
  const configElement = node.configElement;
  if (configElement) {
    elementToNode.delete(configElement);
  }
  node.remove();
}

// ../../front_end/ui/legacy/components/data_grid/DataGridExporter.ts
var DataGridExporter_exports = {};
__export(DataGridExporter_exports, {
  exportToCSV: () => exportToCSV,
  exportToMarkdown: () => exportToMarkdown
});
import * as Platform5 from "../../../../core/platform/platform.js";
function exportToMarkdown(dataGrid) {
  const grid = serializeGrid(dataGrid, escapeMarkdown);
  if (grid.length === 0) {
    return "";
  }
  const header = "| " + grid[0].join(" | ") + " |";
  const separator = "| " + grid[0].map(() => "---").join(" | ") + " |";
  const body = grid.slice(1).map((row) => "| " + row.join(" | ") + " |");
  return [header, separator, ...body].join("\n");
}
function exportToCSV(dataGrid) {
  const grid = serializeGrid(dataGrid, escapeCSV);
  return grid.map((row) => row.join(",")).join("\n");
}
function serializeGrid(dataGrid, cellEscaper) {
  const columns = dataGrid.visibleColumnsArray;
  if (columns.length === 0) {
    return [];
  }
  const rows = dataGrid.rootNode().children;
  const result = [];
  result.push(columns.map((col) => cellEscaper(String(col.title || ""))));
  for (const row of rows) {
    result.push(columns.map((col) => {
      const cellValue = row.data[col.id];
      const cellText = extractText(cellValue);
      return cellEscaper(cellText);
    }));
  }
  return result;
}
function extractText(value) {
  if (value instanceof Node) {
    return value.textContent || "";
  }
  if (value === void 0 || value === null) {
    return "";
  }
  return String(value);
}
function escapeMarkdown(val) {
  return val.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/([\\`*_{}[\]()#+\-.!|])/g, "\\$1").replace(/\r?\n/g, "<br>");
}
function escapeCSV(val) {
  return Platform5.StringUtilities.escapeCsvCell(val);
}
export {
  DataGrid_exports as DataGrid,
  DataGridExporter_exports as DataGridExporter,
  ShowMoreDataGridNode_exports as ShowMoreDataGridNode,
  SortableDataGrid_exports as SortableDataGrid,
  ViewportDataGrid_exports as ViewportDataGrid,
  dataGrid_css_default as dataGridStyles,
  ifExpanded
};
//# sourceMappingURL=data_grid.js.map

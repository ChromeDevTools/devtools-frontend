// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
/* eslint-disable @devtools/no-imperative-dom-api */
import * as Lit from '../../../lit/lit.js';
import * as UI from '../../legacy.js';
import dataGridStyles from './dataGrid.css.js';
import { DataGridImpl, DataGridNode, Order, } from './DataGrid.js';
import { SortableDataGrid, SortableDataGridNode } from './SortableDataGrid.js';
const DUMMY_COLUMN_ID = 'dummy'; // SortableDataGrid.create requires at least one column.
const elementToNode = new WeakMap();
export class DataGridElement extends UI.UIUtils.HTMLElementWithLightDOMTemplate {
    static observedAttributes = ['striped', 'name', 'inline', 'resize', 'highlight', 'deletable'];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    #dataGrid;
    #resizeObserver = new ResizeObserver(() => {
        if (!this.inline) {
            this.#dataGrid.onResize();
        }
    });
    #scrollResizeObserver = new ResizeObserver(() => {
        if (this.hasAttribute('autoscroll') && this.#stickToBottom) {
            const scroll = this.#dataGrid.scrollContainer;
            scroll.scrollTop = scroll.scrollHeight;
        }
    });
    #stickToBottom = true;
    #shadowRoot;
    #columns = [];
    #hideableColumns = new Set();
    #hiddenColumns = new Set();
    #styleClones = new WeakMap();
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
            }
            else if (this.#hiddenColumns.has(column.id)) {
                this.#hiddenColumns.delete(column.id);
                changed = true;
            }
        }
        if (changed) {
            const visibleColumns = new Set(this.#columns.map(({ id }) => id).filter(id => !this.#hiddenColumns.has(id)));
            this.#dataGrid.setColumnsVisibility(visibleColumns);
        }
    }
    constructor() {
        super();
        // TODO(dsv): Move this to the data_grid.css once all the data grid usage is migrated to this web component.
        this.style.display = 'flex';
        const autoRowHeight = this.getAttribute('row-height') === 'auto';
        if (autoRowHeight) {
            this.#dataGrid = new DataGridImpl({
                displayName: this.getAttribute('name') ?? '',
                columns: [],
            });
            this.#dataGrid.element.classList.add('auto-row-height');
        }
        else {
            this.#dataGrid = SortableDataGrid.create([DUMMY_COLUMN_ID], [], '');
        }
        this.#dataGrid.element.style.flex = 'auto';
        this.#shadowRoot = UI.UIUtils.createShadowRootWithCoreStyles(this, { delegatesFocus: true, cssFile: dataGridStyles });
        this.#shadowRoot.appendChild(this.#dataGrid.element);
        this.#dataGrid.addEventListener("SelectedNode" /* DataGridEvents.SELECTED_NODE */, e => e.data.configElement.dispatchEvent(new CustomEvent('select')));
        this.#dataGrid.addEventListener("DeselectedNode" /* DataGridEvents.DESELECTED_NODE */, () => this.dispatchEvent(new CustomEvent('deselect')));
        this.#dataGrid.addEventListener("OpenedNode" /* DataGridEvents.OPENED_NODE */, e => e.data.configElement.dispatchEvent(new CustomEvent('open')));
        this.#dataGrid.addEventListener("ExpandedNode" /* DataGridEvents.EXPANDED_NODE */, e => e.data.configElement.dispatchEvent(new CustomEvent('expand')));
        this.#dataGrid.addEventListener("CollapsedNode" /* DataGridEvents.COLLAPSED_NODE */, e => e.data.configElement.dispatchEvent(new CustomEvent('collapse')));
        this.#dataGrid.addEventListener("SortingChanged" /* DataGridEvents.SORTING_CHANGED */, () => this.dispatchEvent(new CustomEvent('sort', {
            detail: { columnId: this.#dataGrid.sortColumnId(), ascending: this.#dataGrid.isSortOrderAscending() },
        })));
        this.#dataGrid.setRowContextMenuCallback((menu, node) => {
            node.configElement.dispatchEvent(new CustomEvent('contextmenu', { detail: menu }));
        });
        this.#dataGrid.setHeaderContextMenuCallback(menu => {
            for (const column of this.#columns) {
                if (this.#hideableColumns.has(column.id)) {
                    menu.defaultSection().appendCheckboxItem(this.#dataGrid.columns[column.id].title, () => {
                        if (this.#hiddenColumns.has(column.id)) {
                            this.#hiddenColumns.delete(column.id);
                        }
                        else {
                            this.#hiddenColumns.add(column.id);
                        }
                        this.#dataGrid.setColumnsVisibility(new Set(this.#columns.map(({ id }) => id).filter(column => !this.#hiddenColumns.has(column))));
                        if (this.#columnsVisibilitySetting) {
                            const settingValue = this.#columnsVisibilitySetting.get();
                            settingValue[column.id] = { visible: !this.#hiddenColumns.has(column.id) };
                            this.#columnsVisibilitySetting.set(settingValue);
                        }
                    }, { checked: !this.#hiddenColumns.has(column.id) });
                }
            }
        });
        this.#resizeObserver.observe(this);
        this.#updateColumns();
        this.addNodes(this.templateRoot.querySelectorAll('tr, style'));
    }
    connectedCallback() {
        const scroll = this.#dataGrid.scrollContainer;
        scroll.addEventListener('scroll', this.#onScroll);
        this.#scrollResizeObserver.observe(scroll.firstElementChild || scroll);
    }
    disconnectedCallback() {
        const scroll = this.#dataGrid.scrollContainer;
        scroll.removeEventListener('scroll', this.#onScroll);
        this.#scrollResizeObserver.disconnect();
    }
    #onScroll = () => {
        this.#stickToBottom = UI.UIUtils.isScrolledToBottom(this.#dataGrid.scrollContainer);
    };
    attributeChangedCallback(name, oldValue, newValue) {
        if (oldValue === newValue) {
            return;
        }
        switch (name) {
            case 'striped':
                this.#dataGrid.setStriped(newValue !== 'true');
                break;
            case 'name':
                this.#dataGrid.displayName = newValue ?? '';
                break;
            case 'inline':
                this.#dataGrid.renderInline();
                break;
            case 'resize':
                this.#dataGrid.setResizeMethod(newValue);
                break;
            case 'highlight':
                queueMicrotask(() => {
                    this.#revealHighlightedNode(Number(newValue));
                });
                break;
            case 'deletable':
                this.#dataGrid.deleteCallback = this.deletable ? this.#deleteCallback.bind(this) : undefined;
                break;
        }
    }
    set striped(striped) {
        this.toggleAttribute('striped', striped);
    }
    get striped() {
        return hasBooleanAttribute(this, 'striped');
    }
    set deletable(deletable) {
        this.toggleAttribute('deletable', deletable);
    }
    get deletable() {
        return hasBooleanAttribute(this, 'deletable');
    }
    set inline(striped) {
        this.toggleAttribute('inline', striped);
    }
    get inline() {
        return hasBooleanAttribute(this, 'inline');
    }
    set displayName(displayName) {
        this.setAttribute('name', displayName);
    }
    get displayName() {
        return this.getAttribute('name');
    }
    set resizeMethod(resizeMethod) {
        this.setAttribute('resize', resizeMethod);
    }
    get resizeMethod() {
        return this.getAttribute('resize');
    }
    set filters(filters) {
        if (this.#dataGrid instanceof SortableDataGrid) {
            this.#dataGrid.setFilters(filters);
            this.#dataGrid.element.setAttribute('aria-rowcount', String(this.#dataGrid.getNumberOfRows()));
        }
        else {
            this.#dataGrid.element.setAttribute('aria-rowcount', String(this.#dataGrid.rootNode().children.length));
        }
    }
    get columns() {
        return this.#columns;
    }
    #updateHasChildren(dataGridNode, dataRow) {
        let hasChildren = dataGridNode.children.length > 0;
        if (!hasChildren) {
            hasChildren = Boolean(dataRow.querySelector('td table'));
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
            if (node.configElement.hasAttribute('highlighted')) {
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
        for (const column of this.templateRoot.querySelectorAll('th[id]') || []) {
            const id = column.id;
            let title = column.textContent?.trim() || '';
            const titleDOMFragment = column.firstElementChild ? document.createDocumentFragment() : undefined;
            if (titleDOMFragment) {
                title = '';
                for (const child of column.childNodes) {
                    titleDOMFragment.appendChild(child.cloneNode(true));
                    if (child instanceof Element && child.shadowRoot) {
                        title += child.shadowRoot.textContent;
                    }
                    else if (child.nodeType !== Node.COMMENT_NODE) {
                        title += child.textContent ?? '';
                    }
                }
                title = title.trim();
            }
            const sortable = hasBooleanAttribute(column, 'sortable');
            const width = column.getAttribute('width') ?? undefined;
            const fixedWidth = column.hasAttribute('fixed');
            let align = column.getAttribute('align') ?? undefined;
            if (align !== "center" /* Align.CENTER */ && align !== "right" /* Align.RIGHT */) {
                align = undefined;
            }
            const typeAttr = column.getAttribute('type');
            const dataType = typeAttr === 'boolean' ? "Boolean" /* DataType.BOOLEAN */ : (typeAttr === 'numeric' ? "Number" /* DataType.NUMBER */ : "String" /* DataType.STRING */);
            const weight = parseFloat(column.getAttribute('weight') || '') ?? undefined;
            const editable = column.hasAttribute('editable');
            if (editable) {
                hasEditableColumn = true;
            }
            const sort = column.getAttribute('sort') === 'descending' ? Order.Descending :
                column.getAttribute('sort') === 'ascending' ? Order.Ascending :
                    undefined;
            const disclosure = hasBooleanAttribute(column, 'disclosure');
            const columnDescriptor = {
                id,
                title: title,
                titleDOMFragment,
                sortable,
                sort,
                fixedWidth,
                width,
                align,
                weight,
                editable,
                dataType,
                disclosure,
            };
            this.#dataGrid.addColumn(columnDescriptor);
            this.#columns.push(columnDescriptor);
            if (hasBooleanAttribute(column, 'hideable')) {
                this.#hideableColumns.add(id);
            }
        }
        const visibleColumns = new Set(this.#columns.map(({ id }) => id).filter(id => !this.#hiddenColumns.has(id)));
        this.#dataGrid.setColumnsVisibility(visibleColumns);
        this.#dataGrid.setEditCallback(hasEditableColumn ? this.#editCallback.bind(this) : undefined, INTERNAL_TOKEN);
        this.#applyColumnVisibilitySetting();
    }
    #needUpdateColumns(mutationList) {
        for (const mutation of mutationList) {
            for (const element of [...mutation.removedNodes, ...mutation.addedNodes]) {
                if (!(element instanceof HTMLElement)) {
                    continue;
                }
                if (element.nodeName === 'TH' || element.querySelector('th')) {
                    return true;
                }
            }
            if (mutation.target instanceof HTMLElement && mutation.target.closest('th')) {
                return true;
            }
        }
        return false;
    }
    #getDataRows(nodes) {
        return [...nodes]
            .flatMap(node => {
            if (node instanceof HTMLTableRowElement) {
                return [node, ...node.querySelectorAll('table tr')];
            }
            if (node instanceof HTMLElement) {
                return [...node.querySelectorAll('tr')];
            }
            return [];
        })
            .filter(node => node.querySelector('td') && !hasBooleanAttribute(node, 'placeholder'));
    }
    #getStyleElements(nodes) {
        return [...nodes].flatMap(node => {
            if (node instanceof HTMLStyleElement) {
                return [node];
            }
            if (node.parentElement instanceof HTMLStyleElement) {
                return [node.parentElement];
            }
            if (node instanceof HTMLElement) {
                return [...node.querySelectorAll('style')];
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
            const parentRow = element.parentElement?.closest('td')?.closest('tr');
            const parentDataGridNode = parentRow ? getNode(parentRow) : undefined;
            if (parentRow && !parentDataGridNode) {
                continue;
            }
            const parentNode = parentDataGridNode || this.#dataGrid.rootNode();
            const nextNode = this.#findNextExistingNode(element);
            const index = nextNode ? parentNode.children.indexOf(nextNode) : parentNode.children.length;
            const node = this.#dataGrid instanceof SortableDataGrid ? new SortableNode(element, this) :
                new DynamicHeightNode(element, this);
            this.#updateHasChildren(node, element);
            if ((parentRow || node.hasChildren()) && !this.#dataGrid.disclosureColumnId) {
                this.#dataGrid.disclosureColumnId = this.#columns[0].id;
            }
            parentNode.insertChild(node, index);
            if (hasBooleanAttribute(element, 'selected')) {
                node.select();
            }
            if (hasBooleanAttribute(element, 'dirty')) {
                node.setDirty(true);
            }
            if (hasBooleanAttribute(element, 'inactive')) {
                node.setInactive(true);
            }
            if (hasBooleanAttribute(element, 'highlighted')) {
                node.setHighlighted(true);
            }
            if (hasBooleanAttribute(element, 'expanded')) {
                node.expand();
            }
        }
        for (const element of new Set(this.#getStyleElements(nodes))) {
            const existingClone = this.#styleClones.get(element);
            if (existingClone) {
                if (existingClone.textContent !== element.textContent) {
                    existingClone.textContent = element.textContent;
                }
            }
            else {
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
        const dataRow = node instanceof HTMLElement ? node.closest('tr') : null;
        const dataGridNode = dataRow ? getNode(dataRow) : null;
        if (dataGridNode && dataRow) {
            if (attributeName === 'selected') {
                if (hasBooleanAttribute(dataRow, 'selected')) {
                    dataGridNode.select();
                }
                else {
                    dataGridNode.deselect();
                }
            }
            else if (attributeName === 'dirty') {
                dataGridNode.setDirty(hasBooleanAttribute(dataRow, 'dirty'));
            }
            else if (attributeName === 'inactive') {
                dataGridNode.setInactive(hasBooleanAttribute(dataRow, 'inactive'));
            }
            else if (attributeName === 'highlighted') {
                dataGridNode.setHighlighted(hasBooleanAttribute(dataRow, 'highlighted'));
            }
            else if (attributeName === 'expanded') {
                if (hasBooleanAttribute(dataRow, 'expanded')) {
                    dataGridNode.expand();
                }
                else {
                    dataGridNode.collapse();
                }
            }
            else {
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
            this.#dataGrid.dispatchEventToListeners("SortingChanged" /* DataGridEvents.SORTING_CHANGED */);
        });
    }
    deselectRow() {
        this.#dataGrid.selectedNode?.deselect();
    }
    #updateCreationNode() {
        if (this.#usedCreationNode) {
            removeNode(this.#usedCreationNode);
            this.#usedCreationNode = null;
            this.#dataGrid.creationNode = undefined;
        }
        const placeholder = this.templateRoot.querySelector('tr[placeholder]');
        if (!placeholder) {
            this.#dataGrid.creationNode?.remove();
            this.#dataGrid.creationNode = undefined;
        }
        else if (!getNode(placeholder)) {
            this.#dataGrid.creationNode?.remove();
            const node = this.#dataGrid instanceof SortableDataGrid ? new SortableNode(placeholder, this) :
                new DynamicHeightNode(placeholder, this);
            this.#dataGrid.creationNode = node;
            this.#dataGrid.rootNode().appendChild(node);
        }
    }
    onChange(mutationList) {
        if (this.#needUpdateColumns(mutationList)) {
            this.#updateColumns();
        }
        this.#updateCreationNode();
        const hadAddedNodes = mutationList.some(m => m.addedNodes.length > 0);
        // If we got an update, and the data grid is sorted, we need to update the
        // columns to maintain the sort order as the data within has changed.
        // However, if we have nodes added, that will trigger a sort anyway so we
        // don't need to re-sort again.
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
                const nextColumns = moveDirection === 'forward' ? this.#columns.slice(index + 1) : this.#columns.slice(0, index);
                hasNextEditableColumn = nextColumns.some(({ editable }) => editable);
            }
            if (!hasNextEditableColumn) {
                node.deselect();
            }
            return;
        }
        node.configElement.dispatchEvent(new CustomEvent('edit', { detail: { columnId, valueBeforeEditing, newText } }));
    }
    #deleteCallback(node) {
        node.configElement.dispatchEvent(new CustomEvent('delete'));
    }
    addEventListener(...args) {
        super.addEventListener(...args);
        if (args[0] === 'refresh') {
            this.#dataGrid.refreshCallback = this.#refreshCallback.bind(this);
        }
    }
    #refreshCallback() {
        this.dispatchEvent(new CustomEvent('refresh'));
    }
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/explicit-function-return-type
function nodeMixin(base) {
    return class extends base {
        #configElement;
        #dataGridElement;
        #addedClasses = new Set();
        initElementNode(configElement, dataGridElement) {
            this.#configElement = configElement;
            this.#dataGridElement = dataGridElement;
            this.#updateData();
            this.isCreationNode = hasBooleanAttribute(this.#configElement, 'placeholder');
        }
        get configElement() {
            return this.#configElement;
        }
        get dataGridElement() {
            return this.#dataGridElement;
        }
        #updateData() {
            const cells = [...this.#configElement.children].filter(c => c.tagName === 'TD');
            for (let i = 0; i < this.#dataGridElement.columns.length; ++i) {
                const cell = cells[i];
                if (!cell) {
                    continue;
                }
                const column = this.#dataGridElement.columns[i];
                if (column.dataType === "Boolean" /* DataType.BOOLEAN */) {
                    this.data[column.id] = hasBooleanAttribute(cell, 'data-value') || cell.textContent === 'true';
                }
                else {
                    this.data[column.id] = cell.dataset.value ?? cell.textContent ?? '';
                }
            }
        }
        createElement() {
            const element = super.createElement();
            element.addEventListener('click', this.#onRowMouseEvent.bind(this), { capture: true });
            element.addEventListener('mouseenter', this.#onRowMouseEvent.bind(this));
            element.addEventListener('mouseleave', this.#onRowMouseEvent.bind(this));
            if (this.#configElement.hasAttribute('style')) {
                element.setAttribute('style', this.#configElement.getAttribute('style') || '');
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
            if (this.#configElement.hasAttribute('style')) {
                existingElement.setAttribute('style', this.#configElement.getAttribute('style') || '');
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
            const targetInConfigRow = UI.UIUtils.HTMLElementWithLightDOMTemplate.findCorrespondingElement(event.target, event.currentTarget, this.#configElement);
            if (!targetInConfigRow) {
                return;
            }
            if (targetInConfigRow instanceof HTMLElement) {
                targetInConfigRow?.dispatchEvent(new MouseEvent(event.type, { bubbles: true, composed: true }));
            }
        }
        createCells(element) {
            const configCells = [...this.#configElement.querySelectorAll('td')];
            const hasCollspan = configCells.some(cell => cell.hasAttribute('colspan'));
            if (!hasCollspan) {
                super.createCells(element);
            }
            else {
                for (const cell of configCells) {
                    element.appendChild(cell.cloneNode(true));
                }
            }
        }
        createCell(columnId) {
            const index = this.#dataGridElement.columns.findIndex(({ id }) => id === columnId);
            if (this.#dataGridElement.columns[index].dataType === "Boolean" /* DataType.BOOLEAN */) {
                const cell = super.createCell(columnId);
                cell.setAttribute('part', `${columnId}-column`);
                return cell;
            }
            const cell = this.createTD(columnId);
            cell.setAttribute('part', `${columnId}-column`);
            const configCells = [...this.#configElement.children].filter(c => c.tagName === 'TD');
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
            if (configCell.hasAttribute('aria-label')) {
                this.setCellAccessibleName(configCell.getAttribute('aria-label') || '', cell, columnId);
            }
            const style = configCell.getAttribute('style');
            if (style !== null) {
                cell.setAttribute('style', style);
            }
            return cell;
        }
        deselect() {
            super.deselect();
            if (this.isCreationNode) {
                this.#dataGridElement.dispatchEvent(new CustomEvent('create', { detail: this.data }));
            }
        }
    };
}
// clang-format off
class SortableNode extends nodeMixin(SortableDataGridNode) {
    // clang-format on
    constructor(configElement, dataGridElement) {
        super();
        this.initElementNode(configElement, dataGridElement);
        elementToNode.set(configElement, this);
    }
}
// clang-format off
class DynamicHeightNode extends nodeMixin(DataGridNode) {
    // clang-format on
    constructor(configElement, dataGridElement) {
        super();
        this.initElementNode(configElement, dataGridElement);
        elementToNode.set(configElement, this);
    }
}
customElements.define('devtools-data-grid', DataGridElement);
function hasBooleanAttribute(element, name) {
    return element.hasAttribute(name) && element.getAttribute(name) !== 'false';
}
const INTERNAL_TOKEN = {
    token: 'DataGridInternalToken',
};
class IfExpandedDirective extends Lit.Directive.Directive {
    #partInfo;
    constructor(partInfo) {
        if (partInfo.type !== Lit.Directive.PartType.CHILD) {
            throw new Error('ifExpanded directive must be used in a child node');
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
        const node = getNode(element.closest('tr') ?? undefined);
        if (!node) {
            return false;
        }
        return node.expanded;
    }
}
export const ifExpanded = Lit.Directive.directive(IfExpandedDirective);
function getNode(element) {
    return element ? elementToNode.get(element) : undefined;
}
function removeNode(node) {
    const configElement = node.configElement;
    if (configElement) {
        elementToNode.delete(configElement);
    }
    node.remove();
}
//# sourceMappingURL=DataGridElement.js.map
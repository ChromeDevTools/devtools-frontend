// Copyright 2011 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import '../../ui/kit/kit.js';

import * as Common from '../../core/common/common.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import type * as Protocol from '../../generated/protocol.js';
import * as HeapSnapshotModel from '../../models/heap_snapshot/heap_snapshot.js';
import * as DataGrid from '../../ui/legacy/components/data_grid/data_grid.js';
import * as Components from '../../ui/legacy/components/utils/utils.js';
import * as UI from '../../ui/legacy/legacy.js';
import {Directives, html, type LitTemplate, nothing, render} from '../../ui/lit/lit.js';
import * as VisualLogging from '../../ui/visual_logging/visual_logging.js';

import {
  type AllocationDataGrid,
  type HeapSnapshotConstructorsDataGrid,
  type HeapSnapshotDiffDataGrid,
  type HeapSnapshotSortableDataGrid,
  HeapSnapshotSortableDataGridEvents,
} from './HeapSnapshotDataGrids.js';
import type {DataDisplayDelegate} from './ProfileHeader.js';
import {ShowMoreDataGridNode} from './ShowMoreDataGridNode.js';

const UIStrings = {
  /**
   * @description Accessible name template combining a numeric value and its percentage (e.g. "1,613,680, 44%").
   * @example {1 613 680} PH1
   * @example {44 %} PH2
   */
  genericStringsTwoPlaceholders: '{PH1}, {PH2}',
  /**
   * @description Display text for internal array objects without a constructor name in heap snapshot trees.
   */
  internalArray: '(internal array)[]',
  /**
   * @description Tooltip for an icon indicating that an object is reachable from the global window object.
   */
  userObjectReachableFromWindow: 'User object reachable from window',
  /**
   * @description Tooltip for an icon indicating that a DOM node is detached from the DOM tree.
   */
  detachedFromDomTree: 'Detached from DOM tree',
  /**
   * @description Text displayed when a preview for a heap snapshot object cannot be retrieved.
   */
  previewIsNotAvailable: 'Preview isn’t available',
  /**
   * @description Context menu item to reveal the selected object in the summary perspective.
   */
  revealInSummaryView: 'Reveal in summary view',
  /**
   * @description Title of the perspective showing objects grouped by constructor.
   */
  summary: 'Summary',
  /**
   * @description Context menu item to reveal a specific object by name and snapshot ID in the summary perspective.
   * @example {SomeClassConstructor} PH1
   * @example {12345} PH2
   */
  revealObjectSWithIdSInSummary: 'Reveal object "{PH1}" with id @{PH2} in summary view',
  /**
   * @description Text to store an HTML element or JavaScript variable or expression result as a global variable.
   */
  storeAsGlobalVariable: 'Store as global variable',
  /**
   * @description Context menu item to ignore a reference in the retainers view.
   */
  ignoreThisRetainer: 'Ignore this retainer',
  /**
   * @description Text to undo the "Ignore this retainer" action.
   */
  stopIgnoringThisRetainer: 'Stop ignoring this retainer',
  /**
   * @description Text indicating that a node has been ignored with the "Ignore this retainer" action.
   */
  ignored: 'ignored',
  /**
   * @description Preposition used in object retaining paths to show containment relationships (e.g. "myProp in Object" or "HTMLDivElement in HTMLBodyElement").
   */
  inElement: 'in',
  /**
   * @description A short summary of the text at https://developer.chrome.com/docs/devtools/memory-problems/heap-snapshots#compiled-code.
   */
  compiledCodeSummary: 'Internal data which V8 uses to run functions defined by JavaScript or WebAssembly',
  /**
   * @description A short summary of the text at https://developer.chrome.com/docs/devtools/memory-problems/heap-snapshots#concatenated-string.
   */
  concatenatedStringSummary: 'A string which represents the contents of two other strings joined together',
  /**
   * @description A short summary of the text at https://developer.chrome.com/docs/devtools/memory-problems/heap-snapshots#system-context.
   */
  contextSummary:
      'An internal object containing variables from a JavaScript scope which may be needed by a function created within that scope',
  /**
   * @description A short description of the data type internal type DescriptorArray, which is described more fully at https://v8.dev/blog/fast-properties.
   */
  descriptorArraySummary: 'A list of the property names used by a JavaScript Object',
  /**
   * @description A short summary of the text at https://developer.chrome.com/docs/devtools/memory-problems/heap-snapshots#array.
   */
  internalArraySummary: 'An internal array-like data structure (not a JavaScript Array)',
  /**
   * @description A short summary of the text at https://developer.chrome.com/docs/devtools/memory-problems/heap-snapshots#internal-node.
   */
  internalNodeSummary: 'An object allocated by a component other than V8, such as C++ objects defined by Blink',
  /**
   * @description A short description of the data type "system / Map" described at https://developer.chrome.com/docs/devtools/memory-problems/heap-snapshots#object-shape.
   */
  mapSummary: 'An internal object representing the shape of a JavaScript Object (not a JavaScript Map)',
  /**
   * @description A short summary of the "(object elements)[]" described at https://developer.chrome.com/docs/devtools/memory-problems/heap-snapshots#array.
   */
  objectElementsSummary:
      'An internal object which stores the indexed properties in a JavaScript Object, such as the contents of an Array',
  /**
   * @description A short summary of the "(object properties)[]" described at https://developer.chrome.com/docs/devtools/memory-problems/heap-snapshots#array.
   */
  objectPropertiesSummary: 'An internal object which stores the named properties in a JavaScript Object',
  /**
   * @description A short summary of the text at https://developer.chrome.com/docs/devtools/memory-problems/heap-snapshots#sliced-string.
   */
  slicedStringSummary: 'A string which represents some of the characters from another string',
  /**
   * @description Accessible text indicating the depth level of a row in a hierarchical datagrid.
   * @example {1} PH1
   */
  levelS: 'Level {PH1}',
} as const;
const str_ = i18n.i18n.registerUIStrings('panels/profiler/HeapSnapshotGridNodes.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);

const {classMap, ifDefined, styleMap, until} = Directives;

/**
 * A numeric cell showing a value, optionally followed by its percentage of the snapshot total size.
 */
export interface ValueCellViewInput {
  type: 'value';
  /** `null` if the snapshot has no total size, in which case the cell stays empty. */
  value: string|null;
  percent?: string;
  tooltip?: string;
  accessibleName?: string;
}

/**
 * The edge name and separator shown before the object name in containment and retainer trees.
 */
export interface ObjectCellPrefix {
  name: string;
  nameClass: string;
  separator: string;
}

/**
 * The object cell of the heap snapshot object nodes.
 */
export interface ObjectCellViewInput {
  type: 'object';
  value: string;
  valueStyle: string;
  snapshotNodeId: number|undefined;
  prefix: ObjectCellPrefix|null;
  isCycledWithAncestor: boolean;
  isUnreachable: boolean;
  reachableFromWindow: boolean;
  detachedFromDOMTree: boolean;
  /**
   * Resolves to the source location link that the existing `DataDisplayDelegate.linkifyObject()`
   * API creates, or to `null` if the object has no source location.
   */
  sourceLink: Promise<Element|null>;
  indent: number;
}

/**
 * The part of the object cell input that differs between the object node subclasses.
 */
export type ObjectCellPrefixViewInput = Pick<ObjectCellViewInput, 'prefix'|'isCycledWithAncestor'|'isUnreachable'>;

/**
 * A plain text cell, used for the constructor and diff nodes.
 */
export interface TextCellViewInput {
  type: 'text';
  columnId: string;
  text: string;
  numeric: boolean;
  disclosure: boolean;
  indent: number;
  /** The number of objects shown after the constructor name, or `null` if it is not shown. */
  objectsCount: string|null;
}

export interface AllocationScriptLocation {
  target: SDK.Target.Target|undefined;
  scriptId: Protocol.Runtime.ScriptId;
  sourceURL: Platform.DevToolsPath.UrlString;
  lineNumber: number;
  options: Components.Linkifier.LinkifyOptions;
}

/**
 * The function name cell of the allocation tree.
 */
export interface AllocationNameCellViewInput {
  type: 'allocation-name';
  name: string;
  scriptLocation: AllocationScriptLocation|null;
  indent: number;
}

export type CellViewInput = ValueCellViewInput|ObjectCellViewInput|TextCellViewInput|AllocationNameCellViewInput;

export interface ViewInput {
  cells: readonly CellViewInput[];
}
export type View = (input: ViewInput, output: undefined, target: HTMLElement) => void;

function renderValueCell(input: ValueCellViewInput): LitTemplate {
  // clang-format off
  return html`<td class="numeric-column"
                  aria-label=${ifDefined(input.accessibleName)}
                  jslog=${VisualLogging.tableCell('numeric-column').track({click: true})}>${
    input.value === null ? nothing : input.percent ? html`
      <div class="profile-multiple-values" aria-hidden="true">
        <span aria-hidden="true" title=${ifDefined(input.tooltip)}>${input.value}</span>
        <span class="percent-column" aria-hidden="true">${input.percent}</span>
      </div>` : html`
      <div>
        <span title=${ifDefined(input.tooltip)}>${input.value}</span>
      </div>`}</td>`;
  // clang-format on
}

function renderSourceLink(sourceLink: Promise<Element|null>): LitTemplate {
  // While the link is being resolved, the empty container shows a loading indicator.
  return html`${
      until(sourceLink.then(link => link ? html`<span class="heap-object-source-link">${link}</span>` : nothing),
            html`<span class="heap-object-source-link"></span>`)}`;
}

function renderObjectCell(input: ObjectCellViewInput): LitTemplate {
  const classes = {
    'source-code': true,
    'event-properties': true,
    'cycled-ancestor-node': input.isCycledWithAncestor,
    'unreachable-ancestor-node': input.isUnreachable,
  };
  // clang-format off
  return html`<td class="object-column disclosure"
                  style=${styleMap({'padding-left': input.indent ? `${input.indent}px` : undefined})}
                  jslog=${VisualLogging.tableCell('object-column').track({click: true})}>
    <div class=${classMap(classes)} style="overflow: visible;">
      ${input.prefix ? html`
        <span class="property-name ${input.prefix.nameClass}">${input.prefix.name}</span><span class="grayed">${
            input.prefix.separator}</span>` : nothing}
      <span class="value object-value-${input.valueStyle}">${input.value}</span>
      <span class="object-value-id">@${input.snapshotNodeId}</span>
      ${input.reachableFromWindow ? html`
        <devtools-icon name="frame" class="heap-object-tag"
            title=${i18nString(UIStrings.userObjectReachableFromWindow)}></devtools-icon>` : nothing}
      ${input.detachedFromDOMTree ? html`
        <devtools-icon name="scissors" class="heap-object-tag"
            title=${i18nString(UIStrings.detachedFromDomTree)}></devtools-icon>` : nothing}
      ${renderSourceLink(input.sourceLink)}
    </div>
  </td>`;
  // clang-format on
}

function renderTextCell(input: TextCellViewInput): LitTemplate {
  const classes = {
    [`${input.columnId}-column`]: true,
    disclosure: input.disclosure,
    'numeric-column': input.numeric,
  };
  // clang-format off
  return html`<td class=${classMap(classes)}
                  style=${styleMap({'padding-left': input.disclosure && input.indent ? `${input.indent}px` : undefined})}
                  jslog=${VisualLogging.tableCell().track({click: true}).context(
                      Platform.StringUtilities.toKebabCase(input.columnId))}>${input.text}${
    input.objectsCount !== null ? html`
      <span class="objects-count">×${input.objectsCount}</span>` : nothing}</td>`;
  // clang-format on
}

function renderAllocationNameCell(input: AllocationNameCellViewInput): LitTemplate {
  const location = input.scriptLocation;
  // clang-format off
  return html`<td class="name-column disclosure"
                  style=${styleMap({'padding-left': input.indent ? `${input.indent}px` : undefined})}
                  jslog=${VisualLogging.tableCell().track({click: true}).context('name')}>${
    location ? html`<devtools-widget class="profile-node-file" ${
        UI.Widget.widget(Components.Linkifier.ScriptLocationLink, location)}></devtools-widget>`
      : nothing}${input.name}</td>`;
  // clang-format on
}

function renderCell(input: CellViewInput): LitTemplate {
  switch (input.type) {
    case 'value':
      return renderValueCell(input);
    case 'object':
      return renderObjectCell(input);
    case 'text':
      return renderTextCell(input);
    case 'allocation-name':
      return renderAllocationNameCell(input);
    default:
      Platform.assertNever(input, `Unknown cell type: ${JSON.stringify(input)}`);
  }
}

/**
 * Renders the cells of a heap snapshot grid row into the `<tr>` element of the grid node.
 */
export const DEFAULT_VIEW: View = (input, _output, target) => {
  // clang-format off
  render(
      input.cells.length === 0 ?
          nothing :
          html`${input.cells.map(renderCell)}<td class="corner" aria-hidden="true"></td>`,
      target);
  // clang-format on
};

class HeapSnapshotGridNodeRawBase extends DataGrid.DataGrid.DataGridNode<HeapSnapshotGridNode> {}

const HeapSnapshotGridNodeBase:
    Common.ObjectWrapper.EventMixin<HeapSnapshotGridNode.EventTypes, typeof HeapSnapshotGridNodeRawBase> =
    Common.ObjectWrapper.eventMixin(
        HeapSnapshotGridNodeRawBase,
    );

export class HeapSnapshotGridNode extends HeapSnapshotGridNodeBase {
  dataGridInternal: HeapSnapshotSortableDataGrid;
  instanceCount = 0;
  readonly savedChildren: Map<number, HeapSnapshotGridNode> = new Map();
  /**
   * List of position ranges for all visible nodes: [startPos1, endPos1),...,[startPosN, endPosN)
   * Position is an item position in the provider.
   */
  retrievedChildrenRanges: Array<{
    from: number,
    to: number,
  }> = [];
  providerObject: HeapSnapshotModel.ChildrenProvider.ChildrenProvider|null = null;
  reachableFromWindow = false;
  populated?: boolean;

  constructor(tree: HeapSnapshotSortableDataGrid, hasChildren: boolean) {
    super(null, hasChildren);
    this.dataGridInternal = tree;
  }

  get name(): string|undefined {
    return undefined;
  }

  createProvider(): HeapSnapshotModel.ChildrenProvider.ChildrenProvider {
    throw new Error('Not implemented.');
  }

  comparator(): HeapSnapshotModel.HeapSnapshotModel.ComparatorConfig {
    throw new Error('Not implemented.');
  }

  getHash(): number {
    throw new Error('Not implemented.');
  }
  createChildNode(_item: HeapSnapshotModel.HeapSnapshotModel.Node|
                  HeapSnapshotModel.HeapSnapshotModel.Edge): HeapSnapshotGridNode {
    throw new Error('Not implemented.');
  }

  retainersDataSource(): {
    snapshot: HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProxy,
    snapshotNodeIndex: number,
    snapshotNodeId: number|undefined,
  }|null {
    return null;
  }

  provider(): HeapSnapshotModel.ChildrenProvider.ChildrenProvider {
    if (!this.providerObject) {
      this.providerObject = this.createProvider();
    }
    return this.providerObject;
  }

  override collapse(): void {
    super.collapse();
    this.dataGridInternal.updateVisibleNodes(true);
  }

  override expand(): void {
    super.expand();
    this.dataGridInternal.updateVisibleNodes(true);
  }

  dispose(): void {
    if (this.providerObject) {
      this.providerObject.dispose();
    }
    for (let node: (HeapSnapshotGridNode|null) = (this.children[0] as HeapSnapshotGridNode | null); node;
         node = (node.traverseNextNode(true, this, true) as HeapSnapshotGridNode | null)) {
      node.dispose();
    }
  }

  queryObjectContent(_heapProfilerModel: SDK.HeapProfilerModel.HeapProfilerModel, _objectGroupName: string):
      Promise<SDK.RemoteObject.RemoteObject|{description: string, link: string}> {
    throw new Error('Not implemented.');
  }

  tryQueryObjectContent(_heapProfilerModel: SDK.HeapProfilerModel.HeapProfilerModel,
                        _objectGroupName: string): Promise<SDK.RemoteObject.RemoteObject|null> {
    throw new Error('Not implemented.');
  }

  populateContextMenu(_contextMenu: UI.ContextMenu.ContextMenu, _dataDisplayDelegate: DataDisplayDelegate,
                      _heapProfilerModel: SDK.HeapProfilerModel.HeapProfilerModel|null): void {
  }

  toPercentString(num: number): string {
    return num.toFixed(0) + '\xa0%';  // \xa0 is a non-breaking space.
  }

  toUIDistance(distance: number): string {
    const baseSystemDistance = HeapSnapshotModel.HeapSnapshotModel.baseSystemDistance;
    return distance >= 0 && distance < baseSystemDistance ? distance.toString() : '\u2212';
  }

  allChildren(): HeapSnapshotGridNode[] {
    return this.dataGridInternal.allChildren(this) as HeapSnapshotGridNode[];
  }

  removeChildByIndex(index: number): void {
    this.dataGridInternal.removeChildByIndex(this, index);
  }

  childForPosition(nodePosition: number): HeapSnapshotGridNode|null {
    let indexOfFirstChildInRange = 0;
    for (let i = 0; i < this.retrievedChildrenRanges.length; i++) {
      const range = this.retrievedChildrenRanges[i];
      if (range.from <= nodePosition && nodePosition < range.to) {
        const childIndex = indexOfFirstChildInRange + nodePosition - range.from;
        return this.allChildren()[childIndex];
      }
      indexOfFirstChildInRange += range.to - range.from + 1;
    }
    return null;
  }

  override createCells(element: Element): void {
    if (!this.dataGrid || !this.parent) {
      DEFAULT_VIEW({cells: []}, undefined, element as HTMLElement);
      return;
    }
    const columnsArray = this.dataGrid.visibleColumnsArray;
    const cells = columnsArray.map(column => {
      const cellInput = this.cellViewInput(column.id);
      if (cellInput.type === 'value' && cellInput.accessibleName) {
        this.cellAccessibleTextMap.set(column.id, cellInput.accessibleName);
      }
      return cellInput;
    });
    DEFAULT_VIEW({cells}, undefined, element as HTMLElement);

    const accessibleTextArray: string[] = [];
    if (this.hasChildren() || !this.parent.isRoot) {
      accessibleTextArray.push(i18nString(UIStrings.levelS, {PH1: this.depth + 1}));
    }
    for (let i = 0; i < columnsArray.length; ++i) {
      const column = columnsArray[i];
      const cell = element.children[i];
      accessibleTextArray.push(
          `${column.title}: ${this.cellAccessibleTextMap.get(column.id) || cell?.textContent || ''}`);
    }
    this.nodeAccessibleText = accessibleTextArray.join(', ');
  }

  cellViewInput(columnId: string): CellViewInput {
    return this.valueCellViewInput(columnId);
  }

  protected valueCellViewInput(columnId: string): ValueCellViewInput {
    const dataGrid = (this.dataGrid as HeapSnapshotSortableDataGrid);
    if (!dataGrid.snapshot || dataGrid.snapshot.totalSize === 0) {
      return {type: 'value', value: null};
    }
    const value: string = this.data[columnId];
    const percent: string|undefined = this.data[columnId + '-percent'];
    const tooltip: string|undefined = this.data[`${columnId}-tooltip`];
    if (!percent) {
      return {type: 'value', value, tooltip};
    }
    const accessibleName = i18nString(UIStrings.genericStringsTwoPlaceholders, {PH1: value, PH2: percent});
    return {type: 'value', value, percent, tooltip, accessibleName};
  }

  override populate(): void {
    if (this.populated) {
      return;
    }
    this.populated = true;
    void this.provider().sortAndRewind(this.comparator()).then(() => this.populateChildren());
  }

  expandWithoutPopulate(): Promise<void> {
    // Make sure default populate won't take action.
    this.populated = true;
    this.expand();
    return this.provider().sortAndRewind(this.comparator());
  }

  childHashForEntity(entity: HeapSnapshotModel.HeapSnapshotModel.Node|
                     HeapSnapshotModel.HeapSnapshotModel.Edge): number {
    if ('edgeIndex' in entity) {
      return entity.edgeIndex;
    }
    return entity.id;
  }

  populateChildren(fromPosition?: number|null, toPosition?: number|null): Promise<void> {
    return new Promise(resolve => {
      fromPosition = fromPosition || 0;
      toPosition = toPosition || fromPosition + this.dataGridInternal.defaultPopulateCount();
      let firstNotSerializedPosition: number = fromPosition;
      serializeNextChunk.call(this, toPosition);

      function serializeNextChunk(this: HeapSnapshotGridNode, toPosition: number): void {
        if (firstNotSerializedPosition >= toPosition) {
          return;
        }
        const end = Math.min(firstNotSerializedPosition + this.dataGridInternal.defaultPopulateCount(), toPosition);
        void this.provider()
            .serializeItemsRange(firstNotSerializedPosition, end)
            .then(itemsRange => childrenRetrieved.call(this, itemsRange, toPosition));
        firstNotSerializedPosition = end;
      }

      function insertRetrievedChild(
          this: HeapSnapshotGridNode,
          item: HeapSnapshotModel.HeapSnapshotModel.Node|HeapSnapshotModel.HeapSnapshotModel.Edge,
          insertionIndex: number): void {
        if (this.savedChildren) {
          const hash = this.childHashForEntity(item);
          const child = this.savedChildren.get(hash);
          if (child) {
            this.dataGridInternal.insertChild(this, child, insertionIndex);
            return;
          }
        }
        this.dataGridInternal.insertChild(this, this.createChildNode(item), insertionIndex);
      }

      function insertShowMoreButton(this: HeapSnapshotGridNode, from: number, to: number,
                                    insertionIndex: number): void {
        const button = (new ShowMoreDataGridNode(this.populateChildren.bind(this), from, to,
                                                 this.dataGridInternal.defaultPopulateCount()));
        this.dataGridInternal.insertChild(this, (button as unknown as HeapSnapshotGridNode), insertionIndex);
      }

      function childrenRetrieved(this: HeapSnapshotGridNode, itemsRange: HeapSnapshotModel.HeapSnapshotModel.ItemsRange,
                                 toPosition: number): void {
        let itemIndex = 0;
        let itemPosition: number = itemsRange.startPosition;
        const items = itemsRange.items;
        let insertionIndex = 0;

        if (!this.retrievedChildrenRanges.length) {
          if (itemsRange.startPosition > 0) {
            this.retrievedChildrenRanges.push({from: 0, to: 0});
            insertShowMoreButton.call(this, 0, itemsRange.startPosition, insertionIndex++);
          }
          this.retrievedChildrenRanges.push({from: itemsRange.startPosition, to: itemsRange.endPosition});
          for (let i = 0, l = items.length; i < l; ++i) {
            insertRetrievedChild.call(this, items[i], insertionIndex++);
          }
          if (itemsRange.endPosition < itemsRange.totalLength) {
            insertShowMoreButton.call(this, itemsRange.endPosition, itemsRange.totalLength, insertionIndex++);
          }
        } else {
          let rangeIndex = 0;
          let found = false;
          let range: {
            from: number,
            to: number,
          } = {from: 0, to: 0};
          while (rangeIndex < this.retrievedChildrenRanges.length) {
            range = this.retrievedChildrenRanges[rangeIndex];
            if (range.to >= itemPosition) {
              found = true;
              break;
            }
            insertionIndex += range.to - range.from;
            // Skip the button if there is one.
            if (range.to < itemsRange.totalLength) {
              insertionIndex += 1;
            }
            ++rangeIndex;
          }

          if (!found || itemsRange.startPosition < range.from) {
            // Update previous button.
            const button = this.allChildren()[insertionIndex - 1] as unknown as ShowMoreDataGridNode;
            button.setEndPosition(itemsRange.startPosition);
            insertShowMoreButton.call(this, itemsRange.startPosition, found ? range.from : itemsRange.totalLength,
                                      insertionIndex);
            range = {from: itemsRange.startPosition, to: itemsRange.startPosition};
            if (!found) {
              rangeIndex = this.retrievedChildrenRanges.length;
            }
            this.retrievedChildrenRanges.splice(rangeIndex, 0, range);
          } else {
            insertionIndex += itemPosition - range.from;
          }
          // At this point insertionIndex is always an index before button or between nodes.
          // Also it is always true here that range.from <= itemPosition <= range.to

          // Stretch the range right bound to include all new items.
          while (range.to < itemsRange.endPosition) {
            // Skip already added nodes.
            const skipCount = range.to - itemPosition;
            insertionIndex += skipCount;
            itemIndex += skipCount;
            itemPosition = range.to;

            // We're at the position before button: ...<?node>x<button>
            const nextRange = this.retrievedChildrenRanges[rangeIndex + 1];
            let newEndOfRange: number = nextRange ? nextRange.from : itemsRange.totalLength;
            if (newEndOfRange > itemsRange.endPosition) {
              newEndOfRange = itemsRange.endPosition;
            }
            while (itemPosition < newEndOfRange) {
              insertRetrievedChild.call(this, items[itemIndex++], insertionIndex++);
              ++itemPosition;
            }

            // Merge with the next range.
            if (newEndOfRange === nextRange?.from) {
              range.to = nextRange.to;
              // Remove "show next" button if there is one.
              this.removeChildByIndex(insertionIndex);
              this.retrievedChildrenRanges.splice(rangeIndex + 1, 1);
            } else {
              range.to = newEndOfRange;
              // Remove or update next button.
              if (newEndOfRange === itemsRange.totalLength) {
                this.removeChildByIndex(insertionIndex);
              } else {
                (this.allChildren()[insertionIndex] as unknown as ShowMoreDataGridNode)
                    .setStartPosition(itemsRange.endPosition);
              }
            }
          }
        }

        this.instanceCount += items.length;
        if (firstNotSerializedPosition < toPosition && firstNotSerializedPosition < itemsRange.totalLength) {
          serializeNextChunk.call(this, toPosition);
          return;
        }

        if (this.expanded) {
          this.dataGridInternal.updateVisibleNodes(true);
        }
        resolve();
        this.dispatchEventToListeners(HeapSnapshotGridNode.Events.PopulateComplete);
      }
    });
  }

  saveChildren(): void {
    this.savedChildren.clear();
    const children = this.allChildren();
    for (let i = 0, l = children.length; i < l; ++i) {
      const child = children[i];
      if (!child.expanded) {
        continue;
      }
      this.savedChildren.set(child.getHash(), child);
    }
  }

  async sort(): Promise<void> {
    this.dataGridInternal.recursiveSortingEnter();

    await this.provider().sortAndRewind(this.comparator());

    this.saveChildren();
    this.dataGridInternal.removeAllChildren(this);
    this.retrievedChildrenRanges = [];
    const instanceCount = this.instanceCount;
    this.instanceCount = 0;

    await this.populateChildren(0, instanceCount);

    for (const child of this.allChildren()) {
      if (child.expanded) {
        void child.sort();
      }
    }
    this.dataGridInternal.recursiveSortingLeave();
  }
}

export namespace HeapSnapshotGridNode {
  export enum Events {
    /* eslint-disable @typescript-eslint/naming-convention -- Used by web_tests. */
    PopulateComplete = 'PopulateComplete',
    /* eslint-enable @typescript-eslint/naming-convention */
  }

  export interface EventTypes {
    [Events.PopulateComplete]: void;
  }
}

export abstract class HeapSnapshotGenericObjectNode extends HeapSnapshotGridNode {
  referenceName?: string|null;
  readonly nameInternal: string|undefined;
  readonly type: string|undefined;
  readonly distance: number|undefined;
  shallowSize: number|undefined;
  readonly retainedSize: number|undefined;
  snapshotNodeId: number|undefined;
  snapshotNodeIndex: number|undefined;
  detachedDOMTreeNode: boolean|undefined;
  linkElement?: Element;

  constructor(dataGrid: HeapSnapshotSortableDataGrid, node: HeapSnapshotModel.HeapSnapshotModel.Node) {
    super(dataGrid, false);
    // node is null for DataGrid root nodes.
    if (!node) {
      return;
    }
    this.referenceName = null;
    this.nameInternal = node.name;
    this.type = node.type;
    this.distance = node.distance;
    this.shallowSize = node.selfSize;
    this.retainedSize = node.retainedSize;
    this.snapshotNodeId = node.id;
    this.snapshotNodeIndex = node.nodeIndex;
    if (this.type === 'string') {
      this.reachableFromWindow = true;
    } else if (this.type === 'object' && this.nameInternal.startsWith('Window')) {
      this.nameInternal = this.shortenWindowURL(this.nameInternal, false);
      this.reachableFromWindow = true;
    } else if (node.canBeQueried) {
      this.reachableFromWindow = true;
    }
    if (node.detachedDOMTreeNode) {
      this.detachedDOMTreeNode = true;
    }

    const snapshot = (dataGrid.snapshot as HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProxy);
    const shallowSizePercent = this.shallowSize / snapshot.totalSize * 100.0;
    const retainedSizePercent = this.retainedSize / snapshot.totalSize * 100.0;

    this.data = {
      distance: this.toUIDistance(this.distance),
      shallowSize: i18n.ByteUtilities.formatBytesToKb(this.shallowSize),
      retainedSize: i18n.ByteUtilities.formatBytesToKb(this.retainedSize),
      'shallowSize-percent': this.toPercentString(shallowSizePercent),
      'retainedSize-percent': this.toPercentString(retainedSizePercent),
      'shallowSize-tooltip': i18n.ByteUtilities.bytesToString(this.shallowSize),
      'retainedSize-tooltip': i18n.ByteUtilities.bytesToString(this.retainedSize),
    };
  }

  override get name(): string|undefined {
    return this.nameInternal;
  }

  override retainersDataSource(): {
    snapshot: HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProxy,
    snapshotNodeIndex: number,
    snapshotNodeId: number|undefined,
  }|null {
    return this.snapshotNodeIndex === undefined ? null : {
      snapshot: (this.dataGridInternal.snapshot as HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProxy),
      snapshotNodeIndex: this.snapshotNodeIndex,
      snapshotNodeId: this.snapshotNodeId,
    };
  }

  override cellViewInput(columnId: string): CellViewInput {
    return columnId !== 'object' ? this.valueCellViewInput(columnId) : this.#objectCellViewInput();
  }

  #objectCellViewInput(): ObjectCellViewInput {
    let value: string|(string | undefined) = this.nameInternal;
    let valueStyle = 'object';
    switch (this.type) {
      case 'concatenated string':
      case 'string':
        value = `"${value}"`;
        valueStyle = 'string';
        break;
      case 'regexp':
        value = `/${value}/`;
        valueStyle = 'string';
        break;
      case 'closure':
        value = `${value}()`;
        valueStyle = 'function';
        break;
      case 'bigint':
        valueStyle = 'bigint';
        break;
      case 'number':
        valueStyle = 'number';
        break;
      case 'hidden':
      case 'object shape':
        valueStyle = 'null';
        break;
      case 'array':
        value = value ? `${value}[]` : i18nString(UIStrings.internalArray);
        break;
    }
    return {
      type: 'object',
      value: value || '',
      valueStyle,
      snapshotNodeId: this.snapshotNodeId,
      ...this.prefixObjectCell(),
      reachableFromWindow: this.reachableFromWindow,
      detachedFromDOMTree: Boolean(this.detachedDOMTreeNode),
      sourceLink: this.linkifySourceLocation(),
      indent: this.leftPadding,
    };
  }

  prefixObjectCell(): ObjectCellPrefixViewInput {
    return {prefix: null, isCycledWithAncestor: false, isUnreachable: false};
  }

  async linkifySourceLocation(): Promise<Element|null> {
    const link = await this.dataGridInternal.dataDisplayDelegate().linkifyObject((this.snapshotNodeIndex as number));
    if (link) {
      // The link is created by the data display delegate, make it reachable with the keyboard.
      link.setAttribute('tabindex', '0');
      this.linkElement = link;
    }
    return link;
  }

  override async queryObjectContent(heapProfilerModel: SDK.HeapProfilerModel.HeapProfilerModel,
                                    objectGroupName: string):
      Promise<SDK.RemoteObject.RemoteObject|{description: string, link: string}> {
    const remoteObject = await this.tryQueryObjectContent(heapProfilerModel, objectGroupName);
    return remoteObject || this.tryGetTooltipDescription() ||
        heapProfilerModel.runtimeModel().createRemoteObjectFromPrimitiveValue(
            i18nString(UIStrings.previewIsNotAvailable));
  }

  override async tryQueryObjectContent(heapProfilerModel: SDK.HeapProfilerModel.HeapProfilerModel,
                                       objectGroupName: string): Promise<SDK.RemoteObject.RemoteObject|null> {
    if (this.type === 'string') {
      return heapProfilerModel.runtimeModel().createRemoteObjectFromPrimitiveValue(this.nameInternal);
    }
    return await heapProfilerModel.objectForSnapshotObjectId(
        String(this.snapshotNodeId) as Protocol.HeapProfiler.HeapSnapshotObjectId, objectGroupName);
  }

  tryGetTooltipDescription(): {description: string, link: string}|undefined {
    const baseLink = 'https://developer.chrome.com/docs/devtools/memory-problems/heap-snapshots#';
    switch (this.type) {
      case 'code':
        return {description: i18nString(UIStrings.compiledCodeSummary), link: baseLink + 'compiled-code'};
      case 'concatenated string':
        return {description: i18nString(UIStrings.concatenatedStringSummary), link: baseLink + 'concatenated-string'};
      case 'sliced string':
        return {description: i18nString(UIStrings.slicedStringSummary), link: baseLink + 'sliced-string'};
    }
    switch (this.type + ':' + this.nameInternal) {
      case 'array:':  // If nameInternal is empty, then the object is shown as "(internal array)[]".
        return {description: i18nString(UIStrings.internalArraySummary), link: baseLink + 'array'};
      case 'array:(object elements)':
        return {description: i18nString(UIStrings.objectElementsSummary), link: baseLink + 'array'};
      case 'array:(object properties)':
      case 'hidden:system / PropertyArray':
        return {description: i18nString(UIStrings.objectPropertiesSummary), link: baseLink + 'array'};
      case 'object:system / Context':
        return {description: i18nString(UIStrings.contextSummary), link: baseLink + 'system-context'};
      case 'object shape:system / DescriptorArray':
        return {description: i18nString(UIStrings.descriptorArraySummary), link: baseLink + 'object-shape'};
      case 'object shape:system / Map':
        return {description: i18nString(UIStrings.mapSummary), link: baseLink + 'object-shape'};
      case 'native:InternalNode':
        return {description: i18nString(UIStrings.internalNodeSummary), link: baseLink + 'internal-node'};
    }
    return undefined;
  }

  async updateHasChildren(): Promise<void> {
    const isEmpty = await this.provider().isEmpty();
    this.setHasChildren(!isEmpty);
  }

  shortenWindowURL(fullName: string, hasObjectId: boolean): string {
    const startPos = fullName.indexOf('/');
    const endPos = hasObjectId ? fullName.indexOf('@') : fullName.length;
    if (startPos === -1 || endPos === -1) {
      return fullName;
    }
    const fullURL = fullName.substring(startPos + 1, endPos).trimLeft();
    let url = Platform.StringUtilities.trimURL(fullURL);
    if (url.length > 40) {
      url = Platform.StringUtilities.trimMiddle(url, 40);
    }
    return fullName.substr(0, startPos + 2) + url + fullName.substr(endPos);
  }

  override populateContextMenu(contextMenu: UI.ContextMenu.ContextMenu, dataDisplayDelegate: DataDisplayDelegate,
                               heapProfilerModel: SDK.HeapProfilerModel.HeapProfilerModel|null): void {
    if (this.shallowSize !== 0) {
      contextMenu.revealSection().appendItem(i18nString(UIStrings.revealInSummaryView), () => {
        dataDisplayDelegate.showObject(String(this.snapshotNodeId), i18nString(UIStrings.summary));
      }, {jslogContext: 'reveal-in-summary'});
    }

    if (this.referenceName) {
      for (const match of this.referenceName.matchAll(/\((?<objectName>[^@)]*) @(?<snapshotNodeId>\d+)\)/g)) {
        const {objectName, snapshotNodeId} = (match.groups as {
          objectName: string,
          snapshotNodeId: string,
        });
        contextMenu.revealSection().appendItem(
            i18nString(UIStrings.revealObjectSWithIdSInSummary, {PH1: objectName, PH2: snapshotNodeId}), () => {
              dataDisplayDelegate.showObject(snapshotNodeId, i18nString(UIStrings.summary));
            }, {jslogContext: 'reveal-in-summary'});
      }
    }

    if (heapProfilerModel) {
      contextMenu.revealSection().appendItem(i18nString(UIStrings.storeAsGlobalVariable), async () => {
        const remoteObject = await this.tryQueryObjectContent((heapProfilerModel), '');
        if (!remoteObject) {
          Common.Console.Console.instance().error(i18nString(UIStrings.previewIsNotAvailable));
        } else {
          const consoleModel = heapProfilerModel.target().model(SDK.ConsoleModel.ConsoleModel);
          await consoleModel?.saveToTempVariable(
              UI.Context.Context.instance().flavor(SDK.RuntimeModel.ExecutionContext), remoteObject);
        }
      }, {jslogContext: 'store-as-global-variable'});
    }
  }
}

export class HeapSnapshotObjectNode extends HeapSnapshotGenericObjectNode {
  override referenceName: string;
  readonly referenceType: string;
  readonly edgeIndex: number;
  readonly snapshot: HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProxy;
  parentObjectNode: HeapSnapshotObjectNode|null;
  readonly cycledWithAncestorGridNode: HeapSnapshotObjectNode|null;

  constructor(dataGrid: HeapSnapshotSortableDataGrid, snapshot: HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProxy,
              edge: HeapSnapshotModel.HeapSnapshotModel.Edge, parentObjectNode: HeapSnapshotObjectNode|null) {
    super(dataGrid, edge.node);
    this.referenceName = edge.name;
    this.referenceType = edge.type;
    this.edgeIndex = edge.edgeIndex;
    this.snapshot = snapshot;

    this.parentObjectNode = parentObjectNode;
    this.cycledWithAncestorGridNode = this.findAncestorWithSameSnapshotNodeId();
    if (!this.cycledWithAncestorGridNode) {
      void this.updateHasChildren();
    }

    const data = this.data;
    data['count'] = '';
    data['addedCount'] = '';
    data['removedCount'] = '';
    data['countDelta'] = '';
    data['addedSize'] = '';
    data['removedSize'] = '';
    data['sizeDelta'] = '';
  }

  override retainersDataSource(): {
    snapshot: HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProxy,
    snapshotNodeIndex: number,
    snapshotNodeId: number|undefined,
  }|null {
    return this.snapshotNodeIndex === undefined ?
        null :
        {snapshot: this.snapshot, snapshotNodeIndex: this.snapshotNodeIndex, snapshotNodeId: this.snapshotNodeId};
  }

  override createProvider(): HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProviderProxy {
    if (this.snapshotNodeIndex === undefined) {
      throw new Error('Cannot create a provider on a root node');
    }
    return this.snapshot.createEdgesProvider(this.snapshotNodeIndex);
  }

  findAncestorWithSameSnapshotNodeId(): HeapSnapshotObjectNode|null {
    let ancestor: (HeapSnapshotObjectNode|null) = this.parentObjectNode;
    while (ancestor) {
      if (ancestor.snapshotNodeId === this.snapshotNodeId) {
        return ancestor;
      }
      ancestor = ancestor.parentObjectNode;
    }
    return null;
  }

  override createChildNode(item: HeapSnapshotModel.HeapSnapshotModel.Node|
                           HeapSnapshotModel.HeapSnapshotModel.Edge): HeapSnapshotObjectNode {
    return new HeapSnapshotObjectNode(this.dataGridInternal, this.snapshot,
                                      (item as HeapSnapshotModel.HeapSnapshotModel.Edge), this);
  }

  override getHash(): number {
    return this.edgeIndex;
  }

  override comparator(): HeapSnapshotModel.HeapSnapshotModel.ComparatorConfig {
    const sortAscending = this.dataGridInternal.isSortOrderAscending();
    const sortColumnId = this.dataGridInternal.sortColumnId();
    switch (sortColumnId) {
      case 'object':
        return new HeapSnapshotModel.HeapSnapshotModel.ComparatorConfig('!edgeName', sortAscending, 'retainedSize',
                                                                        false);
      case 'count':
        return new HeapSnapshotModel.HeapSnapshotModel.ComparatorConfig('!edgeName', true, 'retainedSize', false);
      case 'shallowSize':
        return new HeapSnapshotModel.HeapSnapshotModel.ComparatorConfig('selfSize', sortAscending, '!edgeName', true);
      case 'retainedSize':
        return new HeapSnapshotModel.HeapSnapshotModel.ComparatorConfig('retainedSize', sortAscending, '!edgeName',
                                                                        true);
      case 'distance':
        return new HeapSnapshotModel.HeapSnapshotModel.ComparatorConfig('distance', sortAscending, 'name', true);
      default:
        return new HeapSnapshotModel.HeapSnapshotModel.ComparatorConfig('!edgeName', true, 'retainedSize', false);
    }
  }

  override prefixObjectCell(): ObjectCellPrefixViewInput {
    let name: string = this.referenceName || '(empty)';
    let nameClass = 'name';
    switch (this.referenceType) {
      case 'context':
        nameClass = 'object-value-number';
        break;
      case 'internal':
      case 'hidden':
      case 'weak':
        nameClass = 'object-value-null';
        break;
      case 'element':
        name = `[${name}]`;
        break;
    }
    return {
      ...super.prefixObjectCell(),
      prefix: {name, nameClass, separator: this.edgeNodeSeparator()},
      isCycledWithAncestor: Boolean(this.cycledWithAncestorGridNode),
    };
  }

  edgeNodeSeparator(): string {
    return '::';
  }
}

export class HeapSnapshotRetainingObjectNode extends HeapSnapshotObjectNode {
  #ignored: boolean;
  constructor(dataGrid: HeapSnapshotSortableDataGrid, snapshot: HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProxy,
              edge: HeapSnapshotModel.HeapSnapshotModel.Edge,
              parentRetainingObjectNode: HeapSnapshotRetainingObjectNode|null) {
    super(dataGrid, snapshot, edge, parentRetainingObjectNode);
    this.#ignored = edge.node.ignored;
    if (this.#ignored) {
      this.data['distance'] = i18nString(UIStrings.ignored);
    }
  }

  override createProvider(): HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProviderProxy {
    if (this.snapshotNodeIndex === undefined) {
      throw new Error('Cannot create providers on root nodes');
    }
    return this.snapshot.createRetainingEdgesProvider(this.snapshotNodeIndex);
  }

  override createChildNode(item: HeapSnapshotModel.HeapSnapshotModel.Node|
                           HeapSnapshotModel.HeapSnapshotModel.Edge): HeapSnapshotRetainingObjectNode {
    return new HeapSnapshotRetainingObjectNode(this.dataGridInternal, this.snapshot,
                                               (item as HeapSnapshotModel.HeapSnapshotModel.Edge), this);
  }

  override edgeNodeSeparator(): string {
    // TODO(l10n): improve description or clarify intention.
    return i18nString(UIStrings.inElement);
  }

  override expand(): void {
    this.expandRetainersChain(20);
  }

  override populateContextMenu(contextMenu: UI.ContextMenu.ContextMenu, dataDisplayDelegate: DataDisplayDelegate,
                               heapProfilerModel: SDK.HeapProfilerModel.HeapProfilerModel|null): void {
    super.populateContextMenu(contextMenu, dataDisplayDelegate, heapProfilerModel);

    const snapshotNodeIndex = this.snapshotNodeIndex;
    if (snapshotNodeIndex === undefined) {
      return;
    }

    if (this.#ignored) {
      contextMenu.revealSection().appendItem(i18nString(UIStrings.stopIgnoringThisRetainer), async () => {
        await this.snapshot.unignoreNodeInRetainersView(snapshotNodeIndex);
        await this.dataGridInternal.dataSourceChanged();
      }, {jslogContext: 'stop-ignoring-this-retainer'});
    } else {
      contextMenu.revealSection().appendItem(i18nString(UIStrings.ignoreThisRetainer), async () => {
        await this.snapshot.ignoreNodeInRetainersView(snapshotNodeIndex);
        await this.dataGridInternal.dataSourceChanged();
      }, {jslogContext: 'ignore-this-retainer'});
    }
  }

  isReachable(): boolean {
    return (this.distance ?? 0) < HeapSnapshotModel.HeapSnapshotModel.baseUnreachableDistance;
  }

  override prefixObjectCell(): ObjectCellPrefixViewInput {
    return {...super.prefixObjectCell(), isUnreachable: !this.isReachable()};
  }

  expandRetainersChain(maxExpandLevels: number): void {
    if (!this.populated) {
      void this.once(HeapSnapshotGridNode.Events.PopulateComplete)
          .then(() => this.expandRetainersChain(maxExpandLevels));
      this.populate();
      return;
    }
    super.expand();
    if (--maxExpandLevels > 0 && this.children.length > 0) {
      const retainer = (this.children[0] as HeapSnapshotRetainingObjectNode);
      if ((retainer.distance || 0) > 1 && retainer.isReachable()) {
        retainer.expandRetainersChain(maxExpandLevels);
        return;
      }
    }
    this.dataGridInternal.dispatchEventToListeners(HeapSnapshotSortableDataGridEvents.ExpandRetainersComplete);
  }

  override comparator(): HeapSnapshotModel.HeapSnapshotModel.ComparatorConfig {
    const result = super.comparator();
    if (result.fieldName1 === 'distance') {
      result.fieldName1 = '!edgeDistance';
    }
    if (result.fieldName2 === 'distance') {
      result.fieldName2 = '!edgeDistance';
    }
    return result;
  }
}

export class HeapSnapshotInstanceNode extends HeapSnapshotGenericObjectNode {
  readonly baseSnapshotOrSnapshot: HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProxy;
  readonly isDeletedNode: boolean;
  constructor(dataGrid: HeapSnapshotSortableDataGrid, snapshot: HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProxy,
              node: HeapSnapshotModel.HeapSnapshotModel.Node, isDeletedNode: boolean) {
    super(dataGrid, node);
    this.baseSnapshotOrSnapshot = snapshot;
    this.isDeletedNode = isDeletedNode;
    void this.updateHasChildren();

    const data = this.data;
    data['count'] = '';
    data['countDelta'] = '';
    data['sizeDelta'] = '';
    if (this.isDeletedNode) {
      data['addedCount'] = '';
      data['addedSize'] = '';
      data['removedCount'] = '\u2022';
      data['removedSize'] = i18n.ByteUtilities.formatBytesToKb(this.shallowSize || 0);
    } else {
      data['addedCount'] = '\u2022';
      data['addedSize'] = i18n.ByteUtilities.formatBytesToKb(this.shallowSize || 0);
      data['removedCount'] = '';
      data['removedSize'] = '';
    }
  }

  override retainersDataSource(): {
    snapshot: HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProxy,
    snapshotNodeIndex: number,
    snapshotNodeId: number|undefined,
  }|null {
    return this.snapshotNodeIndex === undefined ? null : {
      snapshot: this.baseSnapshotOrSnapshot,
      snapshotNodeIndex: this.snapshotNodeIndex,
      snapshotNodeId: this.snapshotNodeId,
    };
  }

  override createProvider(): HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProviderProxy {
    if (this.snapshotNodeIndex === undefined) {
      throw new Error('Cannot create providers on root nodes');
    }
    return this.baseSnapshotOrSnapshot.createEdgesProvider(this.snapshotNodeIndex);
  }

  override createChildNode(item: HeapSnapshotModel.HeapSnapshotModel.Node|
                           HeapSnapshotModel.HeapSnapshotModel.Edge): HeapSnapshotObjectNode {
    return new HeapSnapshotObjectNode(this.dataGridInternal, this.baseSnapshotOrSnapshot,
                                      (item as HeapSnapshotModel.HeapSnapshotModel.Edge), null);
  }

  override getHash(): number {
    if (this.snapshotNodeId === undefined) {
      throw new Error('Cannot hash root nodes');
    }
    return this.snapshotNodeId;
  }

  override comparator(): HeapSnapshotModel.HeapSnapshotModel.ComparatorConfig {
    const sortAscending = this.dataGridInternal.isSortOrderAscending();
    const sortColumnId = this.dataGridInternal.sortColumnId();
    switch (sortColumnId) {
      case 'object':
        return new HeapSnapshotModel.HeapSnapshotModel.ComparatorConfig('!edgeName', sortAscending, 'retainedSize',
                                                                        false);
      case 'distance':
        return new HeapSnapshotModel.HeapSnapshotModel.ComparatorConfig('distance', sortAscending, 'retainedSize',
                                                                        false);
      case 'count':
        return new HeapSnapshotModel.HeapSnapshotModel.ComparatorConfig('!edgeName', true, 'retainedSize', false);
      case 'addedSize':
        return new HeapSnapshotModel.HeapSnapshotModel.ComparatorConfig('selfSize', sortAscending, '!edgeName', true);
      case 'removedSize':
        return new HeapSnapshotModel.HeapSnapshotModel.ComparatorConfig('selfSize', sortAscending, '!edgeName', true);
      case 'shallowSize':
        return new HeapSnapshotModel.HeapSnapshotModel.ComparatorConfig('selfSize', sortAscending, '!edgeName', true);
      case 'retainedSize':
        return new HeapSnapshotModel.HeapSnapshotModel.ComparatorConfig('retainedSize', sortAscending, '!edgeName',
                                                                        true);
      default:
        return new HeapSnapshotModel.HeapSnapshotModel.ComparatorConfig('!edgeName', true, 'retainedSize', false);
    }
  }
}

export class HeapSnapshotConstructorNode extends HeapSnapshotGridNode {
  readonly nameInternal: string;
  readonly nodeFilter: HeapSnapshotModel.HeapSnapshotModel.NodeFilter;
  readonly distance: number;
  readonly count: number;
  readonly shallowSize: number;
  readonly retainedSize: number;
  readonly classKey: string;

  #numberFormatter = new Intl.NumberFormat(i18n.DevToolsLocale.DevToolsLocale.instance().locale);

  constructor(dataGrid: HeapSnapshotConstructorsDataGrid, classKey: string,
              aggregate: HeapSnapshotModel.HeapSnapshotModel.AggregatedInfo,
              nodeFilter: HeapSnapshotModel.HeapSnapshotModel.NodeFilter) {
    super(dataGrid, aggregate.count > 0);
    this.nameInternal = aggregate.name;
    this.nodeFilter = nodeFilter;
    this.distance = aggregate.distance;
    this.count = aggregate.count;
    this.shallowSize = aggregate.self;
    this.retainedSize = aggregate.maxRet;
    this.classKey = classKey;

    const snapshot = (dataGrid.snapshot as HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProxy);
    const retainedSizePercent = this.retainedSize / snapshot.totalSize * 100.0;
    const shallowSizePercent = this.shallowSize / snapshot.totalSize * 100.0;
    this.data = {
      object: this.nameInternal,
      count: this.#numberFormatter.format(this.count),
      distance: this.toUIDistance(this.distance),
      shallowSize: i18n.ByteUtilities.formatBytesToKb(this.shallowSize),
      retainedSize: i18n.ByteUtilities.formatBytesToKb(this.retainedSize),
      'shallowSize-percent': this.toPercentString(shallowSizePercent),
      'retainedSize-percent': this.toPercentString(retainedSizePercent),
      'shallowSize-tooltip': i18n.ByteUtilities.bytesToString(this.shallowSize),
      'retainedSize-tooltip': i18n.ByteUtilities.bytesToString(this.retainedSize),
    };
  }

  override get name(): string|undefined {
    return this.nameInternal;
  }

  override createProvider(): HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProviderProxy {
    return (this.dataGridInternal.snapshot as HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProxy)
        .createNodesProviderForClass(this.classKey, this.nodeFilter);
  }

  async populateNodeBySnapshotObjectId(snapshotObjectId: number): Promise<HeapSnapshotGridNode[]> {
    this.dataGridInternal.resetNameFilter();
    await this.expandWithoutPopulate();

    const nodePosition = await this.provider().nodePosition(snapshotObjectId);
    if (nodePosition === -1) {
      this.collapse();
      return [];
    }

    await this.populateChildren(nodePosition, null);

    const node = (this.childForPosition(nodePosition));
    return node ? [this, node] : [];
  }

  filteredOut(filterValue: string): boolean {
    return this.nameInternal.toLowerCase().indexOf(filterValue) === -1;
  }

  override cellViewInput(columnId: string): CellViewInput {
    if (columnId !== 'object') {
      return this.valueCellViewInput(columnId);
    }
    return {
      type: 'text',
      columnId,
      text: this.data.object,
      numeric: false,
      disclosure: columnId === this.dataGrid?.disclosureColumnId,
      indent: this.leftPadding,
      objectsCount: this.count > 1 ? this.data.count : null,
    };
  }

  override createChildNode(item: HeapSnapshotModel.HeapSnapshotModel.Node|
                           HeapSnapshotModel.HeapSnapshotModel.Edge): HeapSnapshotInstanceNode {
    return new HeapSnapshotInstanceNode(
        this.dataGridInternal,
        (this.dataGridInternal.snapshot as HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProxy),
        (item as HeapSnapshotModel.HeapSnapshotModel.Node), false);
  }

  override comparator(): HeapSnapshotModel.HeapSnapshotModel.ComparatorConfig {
    const sortAscending = this.dataGridInternal.isSortOrderAscending();
    const sortColumnId = this.dataGridInternal.sortColumnId();
    switch (sortColumnId) {
      case 'object':
        return new HeapSnapshotModel.HeapSnapshotModel.ComparatorConfig('name', sortAscending, 'id', true);
      case 'distance':
        return new HeapSnapshotModel.HeapSnapshotModel.ComparatorConfig('distance', sortAscending, 'retainedSize',
                                                                        false);
      case 'shallowSize':
        return new HeapSnapshotModel.HeapSnapshotModel.ComparatorConfig('selfSize', sortAscending, 'id', true);
      case 'retainedSize':
        return new HeapSnapshotModel.HeapSnapshotModel.ComparatorConfig('retainedSize', sortAscending, 'id', true);
      default:
        throw new Error(`Invalid sort column id ${sortColumnId}`);
    }
  }
}

export class HeapSnapshotDiffNodesProvider implements HeapSnapshotModel.ChildrenProvider.ChildrenProvider {
  addedNodesProvider: HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProviderProxy;
  deletedNodesProvider: HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProviderProxy;
  addedCount: number;
  removedCount: number;
  constructor(addedNodesProvider: HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProviderProxy,
              deletedNodesProvider: HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProviderProxy, addedCount: number,
              removedCount: number) {
    this.addedNodesProvider = addedNodesProvider;
    this.deletedNodesProvider = deletedNodesProvider;
    this.addedCount = addedCount;
    this.removedCount = removedCount;
  }

  dispose(): void {
    this.addedNodesProvider.dispose();
    this.deletedNodesProvider.dispose();
  }

  nodePosition(_snapshotObjectId: number): Promise<number> {
    throw new Error('Unreachable');
  }

  isEmpty(): Promise<boolean> {
    return Promise.resolve(false);
  }

  async serializeItemsRange(beginPosition: number,
                            endPosition: number): Promise<HeapSnapshotModel.HeapSnapshotModel.ItemsRange> {
    let itemsRange;
    let addedItems;
    if (beginPosition < this.addedCount) {
      itemsRange = await this.addedNodesProvider.serializeItemsRange(beginPosition, endPosition);

      for (const item of itemsRange.items) {
        item.isAddedNotRemoved = true;
      }

      if (itemsRange.endPosition >= endPosition) {
        itemsRange.totalLength = this.addedCount + this.removedCount;
        return itemsRange;
      }

      addedItems = itemsRange;
      itemsRange = await this.deletedNodesProvider.serializeItemsRange(0, endPosition - itemsRange.endPosition);
    } else {
      addedItems = new HeapSnapshotModel.HeapSnapshotModel.ItemsRange(0, 0, 0, []);
      itemsRange = await this.deletedNodesProvider.serializeItemsRange(beginPosition - this.addedCount,
                                                                       endPosition - this.addedCount);
    }

    if (!addedItems.items.length) {
      addedItems.startPosition = this.addedCount + itemsRange.startPosition;
    }
    for (const item of itemsRange.items) {
      item.isAddedNotRemoved = false;
    }
    addedItems.items.push(...itemsRange.items);
    addedItems.endPosition = this.addedCount + itemsRange.endPosition;
    addedItems.totalLength = this.addedCount + this.removedCount;
    return addedItems;
  }

  async sortAndRewind(comparator: HeapSnapshotModel.HeapSnapshotModel.ComparatorConfig): Promise<void> {
    await this.addedNodesProvider.sortAndRewind(comparator);
    await this.deletedNodesProvider.sortAndRewind(comparator);
  }
}

export class HeapSnapshotDiffNode extends HeapSnapshotGridNode {
  readonly nameInternal: string;
  readonly addedCount: number;
  readonly removedCount: number;
  readonly countDelta: number;
  readonly addedSize: number;
  readonly removedSize: number;
  readonly sizeDelta: number;
  readonly deletedIndexes: number[];
  readonly classKey: string;

  constructor(
      dataGrid: HeapSnapshotDiffDataGrid,
      classKey: string,
      diffForClass: HeapSnapshotModel.HeapSnapshotModel.Diff,
  ) {
    super(dataGrid, true);
    this.nameInternal = diffForClass.name;
    this.addedCount = diffForClass.addedCount;
    this.removedCount = diffForClass.removedCount;
    this.countDelta = diffForClass.countDelta;
    this.addedSize = diffForClass.addedSize;
    this.removedSize = diffForClass.removedSize;
    this.sizeDelta = diffForClass.sizeDelta;
    this.deletedIndexes = diffForClass.deletedIndexes;
    this.classKey = classKey;
    this.data = {
      object: this.nameInternal,
      addedCount: Platform.NumberUtilities.withThousandsSeparator(this.addedCount),
      removedCount: Platform.NumberUtilities.withThousandsSeparator(this.removedCount),
      countDelta: this.signForDelta(this.countDelta) +
          Platform.NumberUtilities.withThousandsSeparator(Math.abs(this.countDelta)),
      addedSize: i18n.ByteUtilities.bytesToString(this.addedSize),
      removedSize: i18n.ByteUtilities.bytesToString(this.removedSize),
      sizeDelta: this.signForDelta(this.sizeDelta) + i18n.ByteUtilities.bytesToString(Math.abs(this.sizeDelta)),
    };
  }

  override get name(): string|undefined {
    return this.nameInternal;
  }

  override createProvider(): HeapSnapshotDiffNodesProvider {
    const tree = this.dataGridInternal as HeapSnapshotDiffDataGrid;
    if (tree.snapshot === null || tree.baseSnapshot?.uid === undefined) {
      throw new Error('Data sources have not been set correctly');
    }
    const addedNodesProvider = tree.snapshot.createAddedNodesProvider(tree.baseSnapshot.uid, this.classKey);
    const deletedNodesProvider = tree.baseSnapshot.createDeletedNodesProvider(this.deletedIndexes);
    if (!addedNodesProvider || !deletedNodesProvider) {
      throw new Error('Failed to create node providers');
    }
    return new HeapSnapshotDiffNodesProvider(addedNodesProvider, deletedNodesProvider, this.addedCount,
                                             this.removedCount);
  }

  override cellViewInput(columnId: string): CellViewInput {
    return {
      type: 'text',
      columnId,
      text: this.data[columnId],
      numeric: columnId !== 'object',
      disclosure: columnId === this.dataGrid?.disclosureColumnId,
      indent: this.leftPadding,
      objectsCount: null,
    };
  }

  override createChildNode(item: HeapSnapshotModel.HeapSnapshotModel.Node|
                           HeapSnapshotModel.HeapSnapshotModel.Edge): HeapSnapshotInstanceNode {
    const dataGrid = (this.dataGridInternal as HeapSnapshotDiffDataGrid);
    if (item.isAddedNotRemoved) {
      if (dataGrid.snapshot === null) {
        throw new Error('Data sources have not been set correctly');
      }
      return new HeapSnapshotInstanceNode(this.dataGridInternal, dataGrid.snapshot,
                                          (item as HeapSnapshotModel.HeapSnapshotModel.Node), false);
    }
    if (dataGrid.baseSnapshot === undefined) {
      throw new Error('Data sources have not been set correctly');
    }
    return new HeapSnapshotInstanceNode(this.dataGridInternal, dataGrid.baseSnapshot,
                                        (item as HeapSnapshotModel.HeapSnapshotModel.Node), true);
  }

  override comparator(): HeapSnapshotModel.HeapSnapshotModel.ComparatorConfig {
    const sortAscending = this.dataGridInternal.isSortOrderAscending();
    const sortColumnId = this.dataGridInternal.sortColumnId();
    switch (sortColumnId) {
      case 'object':
        return new HeapSnapshotModel.HeapSnapshotModel.ComparatorConfig('name', sortAscending, 'id', true);
      case 'addedCount':
        return new HeapSnapshotModel.HeapSnapshotModel.ComparatorConfig('name', true, 'id', true);
      case 'removedCount':
        return new HeapSnapshotModel.HeapSnapshotModel.ComparatorConfig('name', true, 'id', true);
      case 'countDelta':
        return new HeapSnapshotModel.HeapSnapshotModel.ComparatorConfig('name', true, 'id', true);
      case 'addedSize':
        return new HeapSnapshotModel.HeapSnapshotModel.ComparatorConfig('selfSize', sortAscending, 'id', true);
      case 'removedSize':
        return new HeapSnapshotModel.HeapSnapshotModel.ComparatorConfig('selfSize', sortAscending, 'id', true);
      case 'sizeDelta':
        return new HeapSnapshotModel.HeapSnapshotModel.ComparatorConfig('selfSize', sortAscending, 'id', true);
      default:
        throw new Error(`Invalid sort column ${sortColumnId}`);
    }
  }

  filteredOut(filterValue: string): boolean {
    return this.nameInternal.toLowerCase().indexOf(filterValue) === -1;
  }

  signForDelta(delta: number): ''|'+'|'−' {
    if (delta === 0) {
      return '';
    }
    if (delta > 0) {
      return '+';
    }
    return '\u2212';  // Math minus sign, same width as plus.
  }
}

export class AllocationGridNode extends HeapSnapshotGridNode {
  override populated: boolean;
  readonly allocationNode: HeapSnapshotModel.HeapSnapshotModel.SerializedAllocationNode;
  readonly #scriptLocationOptions: Components.Linkifier.LinkifyOptions;

  constructor(dataGrid: AllocationDataGrid, data: HeapSnapshotModel.HeapSnapshotModel.SerializedAllocationNode) {
    super(dataGrid, data.hasChildren);
    this.populated = false;
    this.allocationNode = data;
    this.#scriptLocationOptions = {
      columnNumber: data.column - 1,
      className: 'profile-node-file',
    };
    this.data = {
      liveCount: Platform.NumberUtilities.withThousandsSeparator(data.liveCount),
      count: Platform.NumberUtilities.withThousandsSeparator(data.count),
      liveSize: i18n.ByteUtilities.bytesToString(data.liveSize),
      size: i18n.ByteUtilities.bytesToString(data.size),
      name: data.name,
    };
  }

  override populate(): void {
    if (this.populated) {
      return;
    }
    void this.doPopulate();
  }

  async doPopulate(): Promise<void> {
    this.populated = true;

    const callers = await (this.dataGridInternal.snapshot as HeapSnapshotModel.HeapSnapshotProxy.HeapSnapshotProxy)
                        .allocationNodeCallers(this.allocationNode.id);

    const callersChain = callers.nodesWithSingleCaller;
    let parentNode: AllocationGridNode = this;
    const dataGrid = (this.dataGridInternal as AllocationDataGrid);
    for (const caller of callersChain) {
      const child = new AllocationGridNode(dataGrid, caller);
      dataGrid.appendNode(parentNode, child);
      parentNode = child;
      parentNode.populated = true;
      if (this.expanded) {
        parentNode.expand();
      }
    }

    const callersBranch = callers.branchingCallers;
    callersBranch.sort((this.dataGridInternal as AllocationDataGrid).createComparator());
    for (const caller of callersBranch) {
      dataGrid.appendNode(parentNode, new AllocationGridNode(dataGrid, caller));
    }
    dataGrid.updateVisibleNodes(true);
  }

  override expand(): void {
    super.expand();
    if (this.children.length === 1) {
      this.children[0].expand();
    }
  }

  override cellViewInput(columnId: string): CellViewInput {
    if (columnId !== 'name') {
      return this.valueCellViewInput(columnId);
    }

    return {
      type: 'allocation-name',
      name: this.data.name,
      scriptLocation: this.#scriptLocation(),
      indent: this.leftPadding,
    };
  }

  #scriptLocation(): AllocationScriptLocation|null {
    const allocationNode = this.allocationNode;
    if (!allocationNode.scriptId) {
      return null;
    }
    const heapProfilerModel = this.dataGridInternal.heapProfilerModel();
    return {
      target: heapProfilerModel?.target() ?? undefined,
      scriptId: String(allocationNode.scriptId) as Protocol.Runtime.ScriptId,
      sourceURL: allocationNode.scriptName as Platform.DevToolsPath.UrlString,
      lineNumber: allocationNode.line - 1,
      options: this.#scriptLocationOptions,
    };
  }

  allocationNodeId(): number {
    return this.allocationNode.id;
  }
}

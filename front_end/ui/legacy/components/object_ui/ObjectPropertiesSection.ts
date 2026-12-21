// Copyright 2020 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

/*
 * Copyright (C) 2008 Apple Inc. All Rights Reserved.
 * Copyright (C) 2009 Joseph Pecoraro
 *
 * Redistribution and use in source and binary forms, with or without
 * modification, are permitted provided that the following conditions
 * are met:
 * 1. Redistributions of source code must retain the above copyright
 *    notice, this list of conditions and the following disclaimer.
 * 2. Redistributions in binary form must reproduce the above copyright
 *    notice, this list of conditions and the following disclaimer in the
 *    documentation and/or other materials provided with the distribution.
 *
 * THIS SOFTWARE IS PROVIDED BY APPLE INC. ``AS IS'' AND ANY
 * EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
 * IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR
 * PURPOSE ARE DISCLAIMED.  IN NO EVENT SHALL APPLE INC. OR
 * CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL,
 * EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO,
 * PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR
 * PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY
 * OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
 * (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
 * OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
 */

import '../../../components/highlighting/highlighting.js';
import '../../../kit/kit.js';

import * as Common from '../../../../core/common/common.js';
import * as Host from '../../../../core/host/host.js';
import * as i18n from '../../../../core/i18n/i18n.js';
import * as Platform from '../../../../core/platform/platform.js';
import * as SDK from '../../../../core/sdk/sdk.js';
import * as TextUtils from '../../../../core/text_utils/text_utils.js';
import type * as Protocol from '../../../../generated/protocol.js';
import * as uiI18n from '../../../../ui/i18n/i18n.js';
import * as TextEditor from '../../../components/text_editor/text_editor.js';
import {
  type DirectiveResult,
  Directives,
  html,
  type LitTemplate,
  nothing,
  render,
  type TemplateResult,
} from '../../../lit/lit.js';
import * as VisualLogging from '../../../visual_logging/visual_logging.js';
import * as UI from '../../legacy.js';
import type * as Components from '../utils/utils.js';

import {CustomPreviewComponent} from './CustomPreviewComponent.js';
import {JavaScriptREPL} from './JavaScriptREPL.js';
import objectPropertiesSectionStyles from './objectPropertiesSection.css.js';
import objectValueStyles from './objectValue.css.js';
import {RemoteObjectPreviewFormatter, renderNodeTitle, renderTrustedType} from './RemoteObjectPreviewFormatter.js';

export {objectPropertiesSectionStyles, objectValueStyles};

export interface ObjectPropertySearchResult extends UI.TreeOutline.TreeSearchResult<ObjectTreeNodeBase> {
  matchType: 'name'|'value';
  range: TextUtils.TextRange.SourceRange;
}
const {widget, widgetRef} = UI.Widget;
const {ifExpanded} = UI.TreeOutline;
const {ref, repeat, ifDefined, classMap} = Directives;
const UIStrings = {
  /**
   * @description Text shown in an object properties tree when evaluating a property throws an exception.
   * @example {function alert()  [native code] } PH1
   */
  exceptionS: '[Exception: {PH1}]',
  /**
   * @description Placeholder text shown for a property value whose type or value is unknown.
   */
  unknown: 'unknown',
  /**
   * @description Context menu item to expand an object and all of its child properties recursively.
   */
  expandRecursively: 'Expand recursively',
  /**
   * @description Context menu item to collapse all child properties of an object.
   */
  collapseChildren: 'Collapse children',
  /**
   * @description Context menu item to sort object properties alphabetically.
   */
  sortPropertiesAlphabetically: 'Sort properties alphabetically',
  /**
   * @description Message displayed in an object properties tree when an object has no properties.
   */
  noProperties: 'No properties',
  /**
   * @description Placeholder text indicating more content or an invocable getter in an object properties tree.
   */
  // eslint-disable-next-line @devtools/l10n-uistrings-text-style
  dots: '(...)',
  /**
   * @description Tooltip text for the button that invokes an object property getter.
   */
  invokePropertyGetter: 'Invoke property getter',
  /**
   * @description Tooltip text on a button to expand and show all hidden child properties.
   * @example {50} PH1
   */
  showAllD: 'Show all {PH1}',
  /**
   * @description Context menu checkbox item to show all properties, including null and undefined values.
   */
  showAll: 'Show all',
  /**
   * @description Text shown when a variable or property value is unavailable, such as when optimized out by the JavaScript engine or missing a getter.
   */
  valueUnavailable: '<value unavailable>',
  /**
   * @description Tooltip text for property values that aren't accessible to the debugger.
   */
  valueNotAccessibleToTheDebugger: 'Value isn’t accessible to the debugger',
  /**
   * @description Context menu item to copy the value of a property to the clipboard.
   */
  copyValue: 'Copy value',
  /**
   * @description Context menu item to copy the property path of an object property to the clipboard.
   */
  copyPropertyPath: 'Copy property path',
  /**
   * @description Placeholder and accessible label for the inline filter input shown on expanded objects with many keys.
   */
  filterProperties: 'Filter properties',
  /**
   * @description Message shown when the inline object property filter matches no properties.
   */
  noMatchingProperties: 'No matching properties',
  /**
   * @description Placeholder text shown when a string property is too large to display in a text editor.
   */
  stringIsTooLargeToEdit: '<string is too large to edit>',
  /**
   * @description Context menu item and button text to expand truncated long text and show the remaining size.
   * @example {30 MB} PH1
   */
  showMoreS: 'Show more ({PH1})',
  /**
   * @description Button text indicating that a long text string was truncated and showing its total size.
   * @example {30 MB} PH1
   */
  longTextWasTruncatedS: 'Long text was truncated ({PH1})',
  /**
   * @description Button and context menu item to copy text to the clipboard.
   */
  copy: 'Copy',
  /**
   * @description Tooltip text for the button to open a memory buffer object in the Memory inspector panel.
   */
  openInMemoryInspector: 'Open in Memory inspector panel',
} as const;
const str_ = i18n.i18n.registerUIStrings('ui/legacy/components/object_ui/ObjectPropertiesSection.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);
export const EXPANDABLE_MAX_DEPTH = 100;

interface NodeChildren {
  properties?: ObjectTreeNode[];
  internalProperties?: ObjectTreeNode[];
  arrayRanges?: ArrayGroupTreeNode[];
  accessors?: ObjectTreeNode[];
}

interface ObjectTreeOptions {
  readonly propertiesMode: ObjectPropertiesMode;
  readonly readOnly: boolean;
  readonly expansionTracker?: ObjectTreeExpansionTracker;
  readonly search?: UI.TreeOutline.TreeSearch<ObjectTreeNodeBase>;
}

// WASM properties are index-based (e.g. locals[0], globals[1]); alphabetical
// reordering would break the correspondence between displayed index and actual
// index, so WASM objects are always shown in insertion order.
function isWasmObject(object: SDK.RemoteObject.RemoteObject|undefined): boolean {
  return object?.subtype === 'webassemblymemory' || object?.subtype === 'wasmvalue';
}

type KeyTypes = {
  [K in keyof Required<NodeChildren>]: Key<Required<NodeChildren>[K][0]>;
};

type Key<T> = T extends ObjectTreeNode ? string : T extends ArrayGroupTreeNode ? ArrayGroupRange : never;
interface TrackingKey {
  type: keyof KeyTypes;
  key: KeyTypes[keyof KeyTypes];
}

class NodeExpansionLog {
  properties = new Map<string, NodeExpansionLog>();
  internalProperties = new Map<string, NodeExpansionLog>();
  arrayRanges = new Map<string, NodeExpansionLog>();
  accessors = new Map<string, NodeExpansionLog>();

  remove(key: TrackingKey): boolean {
    return this[key.type].delete(NodeExpansionLog.#serializeKey(key));
  }

  get(key: TrackingKey): NodeExpansionLog|undefined {
    return this[key.type].get(NodeExpansionLog.#serializeKey(key));
  }

  getOrInsert(key: TrackingKey): NodeExpansionLog {
    const map = this[key.type];
    const serializedKey = NodeExpansionLog.#serializeKey(key);
    const log = map.get(serializedKey) ?? new NodeExpansionLog();
    if (!map.has(serializedKey)) {
      map.set(serializedKey, log);
    }
    return log;
  }

  clear(type: keyof KeyTypes): void {
    this[type].clear();
  }

  clearMissing(type: keyof KeyTypes, seen: TrackingKey[]): void {
    const seenSet = new Set(seen.map(NodeExpansionLog.#serializeKey));
    const map = this[type];
    for (const key of map.keys()) {
      if (!seenSet.has(key)) {
        map.delete(key);
      }
    }
  }

  get empty(): boolean {
    return this.properties.size === 0 && this.internalProperties.size === 0 && this.arrayRanges.size === 0 &&
        this.accessors.size === 0;
  }

  static #serializeKey(key: TrackingKey): string {
    if (typeof key.key === 'string') {
      return `${key.type}:${key.key}`;
    }
    return `${key.type}:${key.key.fromIndex}-${key.key.toIndex}`;
  }
}

export class ObjectTreeExpansionTracker {
  #log: NodeExpansionLog|null = null;

  /**
   * For nodes physically nested within a parent's [[Prototype]] internal property, the node's
   * parent property points to the logical parent (skipping the [[Prototype]] node). This helper
   * finds that skipped [[Prototype]] node if it contains the given node.
   */
  static #protoParent(node: ObjectTreeNodeBase): ObjectTreeNode|undefined {
    if (!(node instanceof ObjectTreeNode)) {
      return undefined;
    }
    return node.parent?.children?.internalProperties?.find(p => p.name === '[[Prototype]]' &&
                                                               p.children?.properties?.includes(node));
  }

  static #keyType(node: ObjectTreeNodeBase): keyof NodeChildren|null {
    if (node instanceof ObjectTreeNode) {
      if (node.parent?.children?.properties?.includes(node)) {
        return 'properties';
      }
      if (node.parent?.children?.internalProperties?.includes(node)) {
        return 'internalProperties';
      }
      if (node.parent?.children?.accessors?.includes(node)) {
        return 'accessors';
      }
      const proto = ObjectTreeExpansionTracker.#protoParent(node);
      if (proto) {
        return 'properties';
      }
    }
    if (node instanceof ArrayGroupTreeNode && node.parent?.children?.arrayRanges?.includes(node)) {
      return 'arrayRanges';
    }
    return null;
  }

  static #key(type: keyof KeyTypes, node: ObjectTreeNodeBase): TrackingKey|null {
    switch (type) {
      case 'arrayRanges':
        return node instanceof ArrayGroupTreeNode ? {type, key: node.range} : null;
      default:
        return node instanceof ObjectTreeNode ? {type, key: node.name} : null;
    }
  }

  clear(): void {
    this.#log = null;
  }

  async #apply(log: NodeExpansionLog, node: ObjectTreeNodeBase): Promise<void> {
    const apply = async<KeyType extends keyof KeyTypes>(type: KeyType): Promise<void> => {
      const nodes = node.children?.[type];
      if (!nodes) {
        log.clear(type);
        return;
      }
      const seen: TrackingKey[] = [];
      for (const childNode of nodes) {
        const key = ObjectTreeExpansionTracker.#key(type, childNode);
        if (!key) {
          continue;
        }
        const childLog = log.get(key);
        if (childLog) {
          await this.#apply(childLog, childNode);
          seen.push(key);
        }
      }
      log.clearMissing(type, seen);
    };

    node.expanded = true;
    await node.populateChildrenIfNeeded();
    await apply('properties');
    await apply('internalProperties');
    await apply('arrayRanges');
    await apply('accessors');
  }

  async apply(node: ObjectTree): Promise<void> {
    if (this.#log) {
      return await this.#apply(this.#log, node);
    }
  }

  static * #path(node: ObjectTreeNodeBase|undefined): Generator<TrackingKey> {
    if (!node) {
      return;
    }

    const proto = ObjectTreeExpansionTracker.#protoParent(node);
    if (proto) {
      yield* this.#path(proto);
    } else {
      yield* this.#path(node.parent);
    }

    const keyType = this.#keyType(node);
    const key = keyType && ObjectTreeExpansionTracker.#key(keyType, node);
    if (key) {
      yield key;
    }
  }

  collapse(node: ObjectTreeNodeBase): void {
    if (!this.#log) {
      return;
    }
    if (node instanceof ObjectTree) {
      this.#log = null;
      return;
    }

    let lastKey;
    let parent: NodeExpansionLog|null = null;
    let log: NodeExpansionLog = this.#log;
    for (const key of ObjectTreeExpansionTracker.#path(node)) {
      lastKey = key;
      parent = log;
      const nextLog = log.get(key);
      if (!nextLog) {
        return;
      }
      log = nextLog;
    }

    if (lastKey && parent) {
      parent.remove(lastKey);
    }
  }

  expand(node: ObjectTreeNodeBase): void {
    if (!this.#log) {
      this.#log = new NodeExpansionLog();
    }
    let log: NodeExpansionLog = this.#log;
    for (const key of ObjectTreeExpansionTracker.#path(node)) {
      log = log.getOrInsert(key);
    }
  }
}

const ARRAY_LOAD_THRESHOLD = 100;
const ARRAY_BUCKET_THRESHOLD = 100;
const ARRAY_SPARSE_ITERATION_THRESHOLD = 250000;

async function arrayRangeGroups(object: SDK.RemoteObject.RemoteObject, fromIndex: number,
                                toIndex: number): Promise<{ranges: number[][]}|null|undefined> {
  return await object.callFunctionJSON(packArrayRanges, [
    {value: fromIndex},
    {value: toIndex},
    {value: ARRAY_BUCKET_THRESHOLD},
    {value: ARRAY_SPARSE_ITERATION_THRESHOLD},
  ]);

  /**
   * This function is called on the RemoteObject.
   * Note: must declare params as optional.
   */
  function packArrayRanges(this: Object, fromIndex?: number, toIndex?: number, bucketThreshold?: number,
                           sparseIterationThreshold?: number): {
    ranges: number[][],
  }|undefined {
    if (fromIndex === undefined || toIndex === undefined || sparseIterationThreshold === undefined ||
        bucketThreshold === undefined) {
      return;
    }
    let ownPropertyNames: string[]|null = null;
    const consecutiveRange = (toIndex - fromIndex >= sparseIterationThreshold) && ArrayBuffer.isView(this);

    function* arrayIndexes(object: Object): Generator<number, void, unknown> {
      if (fromIndex === undefined || toIndex === undefined || sparseIterationThreshold === undefined) {
        return;
      }

      if (toIndex - fromIndex < sparseIterationThreshold) {
        for (let i = fromIndex; i <= toIndex; ++i) {
          if (i in object) {
            yield i;
          }
        }
      } else {
        ownPropertyNames = ownPropertyNames || Object.getOwnPropertyNames(object);
        for (let i = 0; i < ownPropertyNames.length; ++i) {
          const name = ownPropertyNames[i];

          const index = Number(name) >>> 0;
          if ((String(index)) === name && fromIndex <= index && index <= toIndex) {
            yield index;
          }
        }
      }
    }

    let count = 0;
    if (consecutiveRange) {
      count = toIndex - fromIndex + 1;
    } else {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      for (const ignored of arrayIndexes(this)) {
        ++count;
      }
    }

    let bucketSize: number = count;
    if (count <= bucketThreshold) {
      bucketSize = count;
    } else {
      bucketSize = Math.pow(bucketThreshold, Math.ceil(Math.log(count) / Math.log(bucketThreshold)) - 1);
    }

    const ranges = [];
    if (consecutiveRange) {
      for (let i = fromIndex; i <= toIndex; i += bucketSize) {
        const groupStart = i;
        let groupEnd: number = groupStart + bucketSize - 1;
        if (groupEnd > toIndex) {
          groupEnd = toIndex;
        }
        ranges.push([groupStart, groupEnd, groupEnd - groupStart + 1]);
      }
    } else {
      count = 0;
      let groupStart = -1;
      let groupEnd = 0;
      for (const i of arrayIndexes(this)) {
        if (groupStart === -1) {
          groupStart = i;
        }
        groupEnd = i;
        if (++count === bucketSize) {
          ranges.push([groupStart, groupEnd, count]);
          count = 0;
          groupStart = -1;
        }
      }
      if (count > 0) {
        ranges.push([groupStart, groupEnd, count]);
      }
    }

    return {ranges};
  }
}

/**
 * This function is called on the RemoteObject.
 */
function buildArrayFragment(
    this: Record<number, Object>,
    fromIndex?: number,
    toIndex?: number,
    sparseIterationThreshold?: number,
    ): unknown {
  const result = Object.create(null);

  if (fromIndex === undefined || toIndex === undefined || sparseIterationThreshold === undefined) {
    return;
  }

  if (toIndex - fromIndex < sparseIterationThreshold) {
    for (let i = fromIndex; i <= toIndex; ++i) {
      if (i in this) {
        result[i] = this[i];
      }
    }
  } else {
    const ownPropertyNames = Object.getOwnPropertyNames(this);
    for (let i = 0; i < ownPropertyNames.length; ++i) {
      const name = ownPropertyNames[i];
      const index = Number(name) >>> 0;
      if (String(index) === name && fromIndex <= index && index <= toIndex) {
        result[index] = this[index];
      }
    }
  }
  return result;
}

export abstract class ObjectTreeNodeBase extends Common.ObjectWrapper.ObjectWrapper<ObjectTreeNodeBase.EventTypes> {
  #children?: NodeChildren;
  protected readonly options: ObjectTreeOptions;
  protected filter: {includeNullOrUndefinedValues: boolean, regex: RegExp|null}|null = null;
  protected extraProperties: ObjectTreeNode[] = [];
  #expanded = false;
  #sortPropertiesAlphabeticallySetting: Common.Settings.Setting<boolean>;

  constructor(readonly parent: ObjectTreeNodeBase|undefined, options: ObjectTreeOptions) {
    super();
    this.filter = parent?.filter ?? null;
    this.options = {...options};
    this.#sortPropertiesAlphabeticallySetting = parent ?
        parent.#sortPropertiesAlphabeticallySetting :
        Common.Settings.Settings.instance().createSetting('object-properties-sort-alphabetically', true);
  }

  get isWasm(): boolean {
    return isWasmObject(this.object);
  }

  get expanded(): boolean {
    return this.#expanded;
  }

  set expanded(val: boolean) {
    if (val) {
      this.options.expansionTracker?.expand(this);
    } else {
      this.options.expansionTracker?.collapse(this);
    }
    if (this.#expanded !== val) {
      this.#expanded = val;
      this.dispatchEventToListeners(ObjectTreeNodeBase.Events.EXPANDED_CHANGED, val);
      if (val) {
        for (let ancestor = this.parent; ancestor; ancestor = ancestor.parent) {
          ancestor.dispatchEventToListeners(ObjectTreeNodeBase.Events.NODE_EXPANDED, this);
        }
      }
    }
  }

  get readOnly(): boolean {
    return this.options.readOnly;
  }

  get propertiesMode(): ObjectPropertiesMode {
    return this.options.propertiesMode;
  }

  get search(): UI.TreeOutline.TreeSearch<ObjectTreeNodeBase>|undefined {
    return this.options.search;
  }

  get includeNullOrUndefinedValues(): boolean {
    return this.filter?.includeNullOrUndefinedValues ?? true;
  }

  get hasActiveRegexFilter(): boolean {
    return Boolean(this.filter?.regex);
  }

  set includeNullOrUndefinedValues(value: boolean) {
    this.setFilter({includeNullOrUndefinedValues: value, regex: this.filter?.regex ?? null});
  }

  get canExpandRecursively(): boolean {
    return true;
  }

  get sortPropertiesAlphabetically(): boolean {
    if (this.isWasm) {
      return false;
    }
    return this.#sortPropertiesAlphabeticallySetting.get();
  }

  set sortPropertiesAlphabetically(value: boolean) {
    if (this.isWasm || this.#sortPropertiesAlphabeticallySetting.get() === value) {
      return;
    }
    this.#sortPropertiesAlphabeticallySetting.set(value);
    this.removeChildren();
  }
  * treeNodeChildren(): Generator<ObjectTreeNodeBase> {
    if (this.#children) {
      yield* this.#children.properties ?? [];
      yield* this.#children.arrayRanges ?? [];
      yield* this.#children.internalProperties ?? [];
    }
  }
  // Performs a pre-order tree traversal over the populated children. If any children need to be populated, callers must
  // do that while walking (pre-order visitation enables that).
  * #walk(maxDepth = -1, filter?: (node: ObjectTreeNodeBase) => boolean): Generator<ObjectTreeNodeBase> {
    if (filter && !filter(this)) {
      return;
    }
    yield this;
    if (maxDepth !== 0) {
      for (const child of this.treeNodeChildren()) {
        yield* child.#walk(Math.max(-1, maxDepth - 1), filter);
      }
    }
  }

  async expandRecursively(maxDepth = 3): Promise<void> {
    for (const node of this.#walk(maxDepth, n => n.canExpandRecursively)) {
      await node.populateChildrenIfNeeded();
      node.expanded = true;
    }
  }

  collapseRecursively(): void {
    for (const node of this.#walk()) {
      node.expanded = false;
    }
  }

  setFilter(filter: {includeNullOrUndefinedValues: boolean, regex: RegExp|null}|null): void {
    const applyFilter = (node: ObjectTreeNodeBase): void => {
      for (const c of node.#walk()) {
        c.filter = filter;
        c.dispatchEventToListeners(ObjectTreeNodeBase.Events.FILTER_CHANGED);
        for (const accessor of c.children?.accessors ?? []) {
          applyFilter(accessor);
        }
      }
    };
    applyFilter(this);
  }

  abstract get object(): SDK.RemoteObject.RemoteObject|undefined;

  removeChildren(): void {
    this.#children = undefined;
    this.dispatchEventToListeners(ObjectTreeNodeBase.Events.CHILDREN_CHANGED);
  }

  match(_regex: RegExp): ObjectPropertySearchResult[] {
    return [];
  }
  removeChild(child: ObjectTreeNodeBase): void {
    remove(this.#children?.arrayRanges, child);
    remove(this.#children?.internalProperties, child);
    remove(this.#children?.properties, child);
    this.dispatchEventToListeners(ObjectTreeNodeBase.Events.CHILDREN_CHANGED);

    function remove<T>(array: T[]|undefined, element: T): void {
      if (!array) {
        return;
      }
      const index = array.indexOf(element);
      if (index >= 0) {
        array.splice(index, 1);
      }
    }
  }

  protected selfOrParentIfInternal(): ObjectTreeNodeBase {
    return this;
  }

  get children(): NodeChildren|undefined {
    return this.#children;
  }

  #populatePromise?: Promise<NodeChildren>;
  async populateChildrenIfNeeded(): Promise<NodeChildren> {
    if (this.#children) {
      return this.#children;
    }
    if (!this.#populatePromise) {
      this.#populatePromise = this.populateChildrenIfNeededImpl()
                                  .then(children => {
                                    this.#children = children;
                                    this.dispatchEventToListeners(ObjectTreeNodeBase.Events.CHILDREN_CHANGED);
                                    return children;
                                  })
                                  .finally(() => {
                                    this.#populatePromise = undefined;
                                  });
    }
    return await this.#populatePromise;
  }

  protected async populateChildrenIfNeededImpl(): Promise<NodeChildren> {
    const object = this.object;
    if (!object) {
      return {};
    }

    const effectiveParent = this.selfOrParentIfInternal();

    if (this.arrayLength > ARRAY_LOAD_THRESHOLD) {
      const ranges = await arrayRangeGroups(object, 0, this.arrayLength - 1);
      const arrayRanges = ranges?.ranges.map(([fromIndex, toIndex, count]) => new ArrayGroupTreeNode(
                                                 object, {fromIndex, toIndex, count}, effectiveParent, {
                                                   ...this.options,
                                                 }));
      if (!arrayRanges) {
        return {};
      }

      const {properties: objectProperties, internalProperties: objectInternalProperties} =
          await SDK.RemoteObject.RemoteObject.loadFromObjectPerProto(this.object, true /* generatePreview */,
                                                                     true /* nonIndexedPropertiesOnly */);

      const properties = objectProperties?.map(p => new ObjectTreeNode(p, effectiveParent, {
                                                 ...this.options,
                                                 propertiesMode: ObjectPropertiesMode.OWN_AND_INTERNAL_AND_INHERITED,
                                               }));

      const internalProperties =
          objectInternalProperties?.map(p => new ObjectTreeNode(p, effectiveParent, {
                                          ...this.options,
                                          propertiesMode: ObjectPropertiesMode.OWN_AND_INTERNAL_AND_INHERITED,
                                        }));
      return {arrayRanges, properties, internalProperties};
    }

    let objectProperties: SDK.RemoteObject.RemoteObjectProperty[]|null = null;
    let objectInternalProperties: SDK.RemoteObject.RemoteObjectProperty[]|null = null;
    switch (this.propertiesMode) {
      case ObjectPropertiesMode.ALL:
        ({properties: objectProperties} =
             await object.getAllProperties(false /* accessorPropertiesOnly */, true /* generatePreview */));
        break;
      case ObjectPropertiesMode.OWN_AND_INTERNAL_AND_INHERITED:
        ({properties: objectProperties, internalProperties: objectInternalProperties} =
             await SDK.RemoteObject.RemoteObject.loadFromObjectPerProto(object, true /* generatePreview */));
        break;
    }

    const properties = objectProperties?.map(p => new ObjectTreeNode(p, effectiveParent, {
                                               ...this.options,
                                               propertiesMode: ObjectPropertiesMode.OWN_AND_INTERNAL_AND_INHERITED,
                                             }));
    properties?.push(...this.extraProperties);
    properties?.sort((a, b) => compareProperties(a, b, this.sortPropertiesAlphabetically));
    const accessors = properties && ObjectTreeNodeBase.getGettersAndSetters(properties, this.options);

    const internalProperties =
        objectInternalProperties?.map(p => new ObjectTreeNode(p, effectiveParent, {
                                        ...this.options,
                                        propertiesMode: ObjectPropertiesMode.OWN_AND_INTERNAL_AND_INHERITED,
                                      }));
    return {properties, internalProperties, accessors};
  }

  get hasChildren(): boolean {
    return this.object?.hasChildren ?? false;
  }

  get arrayLength(): number {
    return this.object?.arrayLength() ?? 0;
  }

  // This is used in web tests
  async setPropertyValue(name: string|Protocol.Runtime.CallArgument, value: string): Promise<string|undefined> {
    return await this.object?.setPropertyValue(name, value);
  }

  addExtraProperties(...properties: SDK.RemoteObject.RemoteObjectProperty[]): void {
    this.extraProperties.push(...properties.map(p => new ObjectTreeNode(p, this, {
                                                  ...this.options,
                                                  propertiesMode: ObjectPropertiesMode.OWN_AND_INTERNAL_AND_INHERITED,
                                                })));
  }

  static getGettersAndSetters(properties: ObjectTreeNode[], options: ObjectTreeOptions): ObjectTreeNode[] {
    const gettersAndSetters = [];
    for (const property of properties) {
      if (property.property.isOwn) {
        if (property.property.getter) {
          const getterProperty = new SDK.RemoteObject.RemoteObjectProperty('get ' + property.property.name,
                                                                           property.property.getter, false);
          gettersAndSetters.push(new ObjectTreeNode(getterProperty, property.parent, {
            ...options,
            propertiesMode: property.propertiesMode,
            readOnly: property.readOnly,
          }));
        }
        if (property.property.setter) {
          const setterProperty = new SDK.RemoteObject.RemoteObjectProperty('set ' + property.property.name,
                                                                           property.property.setter, false);
          gettersAndSetters.push(new ObjectTreeNode(setterProperty, property.parent, {
            ...options,
            propertiesMode: property.propertiesMode,
            readOnly: property.readOnly,
          }));
        }
      }
    }
    return gettersAndSetters;
  }
}

export namespace ObjectTreeNodeBase {
  export const enum Events {
    VALUE_CHANGED = 'value-changed',
    CHILDREN_CHANGED = 'children-changed',
    FILTER_CHANGED = 'filter-changed',
    EXPANDED_CHANGED = 'expanded-changed',
    NODE_EXPANDED = 'node-expanded',
  }
  export interface EventTypes {
    [Events.VALUE_CHANGED]: void;
    [Events.CHILDREN_CHANGED]: void;
    [Events.FILTER_CHANGED]: void;
    [Events.EXPANDED_CHANGED]: boolean;
    [Events.NODE_EXPANDED]: ObjectTreeNodeBase;
  }
}

export class ObjectTree extends ObjectTreeNodeBase {
  readonly #object: SDK.RemoteObject.RemoteObject;

  constructor(object: SDK.RemoteObject.RemoteObject, options: ObjectTreeOptions) {
    super(undefined, options);
    this.#object = object;
  }
  override get object(): SDK.RemoteObject.RemoteObject {
    return this.#object;
  }
}

export const AUTO_EXPAND_ROW_BUDGET = 30;
export const AUTO_EXPAND_MAX_DEPTH = 4;
export const MAX_SEARCH_NODES = 10000;
export const INLINE_FILTER_KEY_THRESHOLD = 15;

/**
 * Returns true only for plain JS Objects and Arrays whose own data properties
 * can be inspected via Runtime.getProperties without running proxy traps,
 * custom formatters, or exotic host-object behavior.
 */
export function isPlainObjectOrArray(object: SDK.RemoteObject.RemoteObject|undefined): boolean {
  if (!object || object.type !== 'object' || object.customPreview()) {
    return false;
  }
  if (object.subtype === undefined) {
    return object.className === 'Object' || object.className === null;
  }
  return object.subtype === 'array' && (object.className === 'Array' || object.className === null);
}

function singleOwnDataPropertyChild(
    node: ObjectTreeNodeBase,
    seenObjectIds: Set<string>,
    maxArrayLength: number,
    ): ObjectTreeNode|null {
  const isLocalJson = node.object instanceof SDK.RemoteObject.LocalJSONObject;
  const ownEnumerable = (node.children?.properties ?? []).filter(child => {
    const {property} = child;
    return (property.isOwn || isLocalJson) && property.enumerable && !property.synthetic && !property.private &&
        !property.symbol;
  });
  if (ownEnumerable.length !== 1) {
    return null;
  }
  const only = ownEnumerable[0];
  const {property} = only;
  if (property.isAccessorProperty() || property.wasThrown || !only.object) {
    return null;
  }
  if (!isPlainObjectOrArray(only.object) || !only.hasChildren || !only.canExpandRecursively ||
      only.arrayLength > maxArrayLength) {
    return null;
  }
  if (only.object.objectId && seenObjectIds.has(only.object.objectId)) {
    return null;
  }
  return only;
}

export interface AutoExpandOptions {
  rowBudget?: number;
  maxDepth?: number;
  singleOwnDataPropertyOnly?: boolean;
  isCanceled?: () => boolean;
}

export async function autoExpandObjectTree(
    root: ObjectTreeNodeBase,
    options?: AutoExpandOptions,
    ): Promise<boolean> {
  const rowBudget = options?.rowBudget ?? AUTO_EXPAND_ROW_BUDGET;
  const maxDepth = options?.maxDepth ?? AUTO_EXPAND_MAX_DEPTH;
  const isCanceled = options?.isCanceled;

  if (options?.singleOwnDataPropertyOnly) {
    const maxArrayLength = Math.min(rowBudget, ARRAY_LOAD_THRESHOLD);
    if (!isPlainObjectOrArray(root.object) || root.arrayLength > maxArrayLength) {
      return false;
    }
    const seenObjectIds = new Set<string>();
    if (root.object?.objectId) {
      seenObjectIds.add(root.object.objectId);
    }

    await root.populateChildrenIfNeeded();
    if (!root.expanded || isCanceled?.()) {
      return false;
    }

    let visibleRows = Math.max(Array.from(root.treeNodeChildren()).length, root.arrayLength);
    let current: ObjectTreeNodeBase = root;
    for (let depth = 1; depth < maxDepth; depth++) {
      const only = singleOwnDataPropertyChild(current, seenObjectIds, maxArrayLength);
      if (!only || visibleRows > rowBudget) {
        break;
      }
      await only.populateChildrenIfNeeded();
      if (!root.expanded || isCanceled?.()) {
        return false;
      }
      const onlyChildren = Array.from(only.treeNodeChildren());
      const added = Math.max(onlyChildren.length, only.arrayLength);
      if (visibleRows + added > rowBudget) {
        break;
      }
      only.expanded = true;
      visibleRows += added;
      if (only.object?.objectId) {
        seenObjectIds.add(only.object.objectId);
      }
      current = only;
    }

    root.dispatchEventToListeners(ObjectTreeNodeBase.Events.CHILDREN_CHANGED);
    return true;
  }

  await root.populateChildrenIfNeeded();
  if (!root.expanded || isCanceled?.()) {
    return false;
  }

  const rootChildren = Array.from(root.treeNodeChildren());
  let visibleRows = Math.max(rootChildren.length, root.arrayLength);
  let frontier = rootChildren.filter(n => n.hasChildren && n.canExpandRecursively);

  for (let depth = 1; depth < maxDepth && frontier.length > 0; depth++) {
    // Rule 1: always unwrap a single-child wrapper chain (e.g. {data: {user: ...}}).
    if (frontier.length === 1 && visibleRows <= rowBudget) {
      const only = frontier[0];
      await only.populateChildrenIfNeeded();
      if (!root.expanded || isCanceled?.()) {
        return false;
      }
      const onlyChildren = Array.from(only.treeNodeChildren());
      const added = Math.max(onlyChildren.length, only.arrayLength);
      if (added > 1 && visibleRows + added > rowBudget) {
        break;
      }
      only.expanded = true;
      visibleRows += added;
      frontier = onlyChildren.filter(n => n.hasChildren && n.canExpandRecursively);
      continue;
    }

    // Rule 2: level-atomic expansion — expand every node at this depth or none.
    let addedRows = 0;
    for (const node of frontier) {
      await node.populateChildrenIfNeeded();
      if (!root.expanded || isCanceled?.()) {
        return false;
      }
      const nodeChildren = Array.from(node.treeNodeChildren());
      addedRows += Math.max(nodeChildren.length, node.arrayLength);
      if (visibleRows + addedRows > rowBudget) {
        break;
      }
    }
    if (visibleRows + addedRows > rowBudget) {
      break;
    }

    const nextFrontier: ObjectTreeNodeBase[] = [];
    for (const node of frontier) {
      node.expanded = true;
      for (const child of node.treeNodeChildren()) {
        if (child.hasChildren && child.canExpandRecursively) {
          nextFrontier.push(child);
        }
      }
    }
    visibleRows += addedRows;
    frontier = nextFrontier;
  }

  root.dispatchEventToListeners(ObjectTreeNodeBase.Events.CHILDREN_CHANGED);
  return true;
}

export interface SearchObjectTreeOptions {
  jumpBackwards?: boolean;
  maxNodes?: number;
  isCanceled?: () => boolean;
}

export async function searchObjectTree(
    root: ObjectTree,
    search: UI.TreeOutline.TreeSearch<ObjectTreeNodeBase>,
    searchConfig: UI.SearchableView.SearchConfig,
    options?: SearchObjectTreeOptions,
    ): Promise<boolean> {
  const maxNodes = options?.maxNodes ?? MAX_SEARCH_NODES;
  const isCanceled = options?.isCanceled;
  const searchRegex = searchConfig.toSearchRegex(true).regex;

  const queue: ObjectTreeNodeBase[] = [root];
  let queueIndex = 0;
  let visited = 0;
  while (queueIndex < queue.length && visited < maxNodes) {
    if (isCanceled?.()) {
      return false;
    }
    const node = queue[queueIndex++];
    if (!node || !node.canExpandRecursively) {
      continue;
    }
    visited++;
    await node.populateChildrenIfNeeded();
    if (isCanceled?.()) {
      return false;
    }
    for (const child of node.treeNodeChildren()) {
      if (child.hasChildren) {
        queue.push(child);
      }
    }
  }
  if (isCanceled?.()) {
    return false;
  }

  search.search(root, options?.jumpBackwards ?? false, (node, closeTag) => {
    if (closeTag || !searchRegex) {
      return [];
    }
    return node.match(searchRegex);
  });
  return true;
}

export function revealObjectTreeNode(node: ObjectTreeNodeBase): void {
  let current = node.parent;
  while (current) {
    if (current instanceof ObjectTreeNode) {
      current.showAllChildren = true;
    }
    current.expanded = true;
    current = current.parent;
  }
}

interface ArrayGroupRange {
  fromIndex: number;
  toIndex: number;
  count: number;
}

class ArrayGroupTreeNode extends ObjectTreeNodeBase {
  readonly #object: SDK.RemoteObject.RemoteObject;
  readonly #range: ArrayGroupRange;
  constructor(object: SDK.RemoteObject.RemoteObject, range: ArrayGroupRange, parent: ObjectTreeNodeBase,
              options: ObjectTreeOptions) {
    super(parent, options);
    this.#object = object;
    this.#range = range;
  }

  override async populateChildrenIfNeededImpl(): Promise<NodeChildren> {
    if (this.#range.count > ARRAY_BUCKET_THRESHOLD) {
      const ranges = await arrayRangeGroups(this.object, this.#range.fromIndex, this.#range.toIndex);
      const arrayRanges = ranges?.ranges.map(
          ([fromIndex, toIndex, count]) => new ArrayGroupTreeNode(this.object, {fromIndex, toIndex, count}, this, {
            readOnly: this.readOnly,
            propertiesMode: this.propertiesMode,
            expansionTracker: this.options.expansionTracker,
          }));
      return {arrayRanges};
    }

    const result = await this.#object.callFunction(buildArrayFragment, [
      {value: this.#range.fromIndex},
      {value: this.#range.toIndex},
      {value: ARRAY_SPARSE_ITERATION_THRESHOLD},
    ]);
    if (!result.object || result.wasThrown) {
      return {};
    }
    const arrayFragment = result.object;
    const allProperties =
        await arrayFragment.getAllProperties(false /* accessorPropertiesOnly */, true /* generatePreview */);
    arrayFragment.release();
    const properties = allProperties.properties?.map(p => new ObjectTreeNode(p, this, {
                                                       ...this.options,
                                                     }));
    properties?.push(...this.extraProperties);
    properties?.sort((a, b) => compareProperties(a, b, this.sortPropertiesAlphabetically));
    const accessors = properties && ObjectTreeNodeBase.getGettersAndSetters(properties, this.options);
    return {properties, accessors};
  }

  get singular(): boolean {
    return this.#range.fromIndex === this.#range.toIndex;
  }

  get range(): ArrayGroupRange {
    return this.#range;
  }

  override get object(): SDK.RemoteObject.RemoteObject {
    return this.#object;
  }
}

export class ObjectTreeNode extends ObjectTreeNodeBase {
  #path?: string;
  #showAllChildren = false;
  constructor(
      readonly property: SDK.RemoteObject.RemoteObjectProperty,
      parent: ObjectTreeNodeBase|undefined,
      options: ObjectTreeOptions,
  ) {
    super(parent, options);
  }

  get showAllChildren(): boolean {
    return this.#showAllChildren;
  }

  set showAllChildren(value: boolean) {
    if (this.#showAllChildren !== value) {
      this.#showAllChildren = value;
      this.dispatchEventToListeners(ObjectTreeNodeBase.Events.CHILDREN_CHANGED);
    }
  }
  override get object(): SDK.RemoteObject.RemoteObject|undefined {
    return this.property.value;
  }

  get isFiltered(): boolean {
    return Boolean(this.filter && !this.property.match(this.filter));
  }

  override get canExpandRecursively(): boolean {
    return this.property.name !== '[[Prototype]]';
  }

  get name(): string {
    return this.property.name;
  }

  get path(): string {
    if (!this.#path) {
      if (this.property.synthetic) {
        this.#path = this.name;
        return this.name;
      }

      // https://tc39.es/ecma262/#prod-IdentifierName
      const useDotNotation = /^(?:[$_\p{ID_Start}])(?:[$_\u200C\u200D\p{ID_Continue}])*$/u;
      const isInteger = /^(?:0|[1-9]\d*)$/;

      const parentPath =
          (this.parent instanceof ObjectTreeNode && !this.parent.property.synthetic) ? this.parent.path : '';

      if (this.property.private || useDotNotation.test(this.name)) {
        this.#path = parentPath ? `${parentPath}.${this.name}` : this.name;
      } else if (isInteger.test(this.name)) {
        this.#path = `${parentPath}[${this.name}]`;
      } else {
        this.#path = `${parentPath}[${Platform.StringUtilities.formatAsJSLiteral(this.name)}]`;
      }
    }
    return this.#path;
  }

  override selfOrParentIfInternal(): ObjectTreeNodeBase {
    return this.name === '[[Prototype]]' ? (this.parent ?? this) : this;
  }

  async setValue(expression: string): Promise<void> {
    const property = SDK.RemoteObject.RemoteObject.toCallArgument(this.property.symbol || this.name);
    expression = JavaScriptREPL.wrapObjectLiteral(expression.trim());

    if (this.property.synthetic) {
      let invalidate = false;
      if (expression) {
        invalidate = await this.property.setSyntheticValue(expression);
      }
      if (invalidate) {
        this.parent?.removeChildren();
      } else {
        this.dispatchEventToListeners(ObjectTreeNodeBase.Events.VALUE_CHANGED);
      }
      return;
    }

    const parentObject = this.parent?.object as SDK.RemoteObject.RemoteObject;
    const errorPromise =
        expression ? parentObject.setPropertyValue(property, expression) : parentObject.deleteProperty(property);
    const error = await errorPromise;
    if (error) {
      this.dispatchEventToListeners(ObjectTreeNodeBase.Events.VALUE_CHANGED);
      return;
    }

    if (!expression) {
      this.parent?.removeChild(this);
    } else {
      this.parent?.removeChildren();
    }
  }

  async invokeGetter(getter: SDK.RemoteObject.RemoteObject): Promise<void> {
    const invokeGetter = `
          function invokeGetter(getter) {
            return Reflect.apply(getter, this, []);
          }`;
    // Also passing a string instead of a Function to avoid coverage implementation messing with it.
    const result = await this.parent
                       ?.object
                       // @ts-expect-error No way to teach TypeScript to preserve the Function-ness of `getter`.
                       ?.callFunction(invokeGetter, [SDK.RemoteObject.RemoteObject.toCallArgument(getter)]);
    if (!result?.object) {
      return;
    }
    this.property.value = result.object;
    this.property.wasThrown = result.wasThrown || false;
    this.dispatchEventToListeners(ObjectTreeNodeBase.Events.VALUE_CHANGED);
  }
  #getSearchableNameText(): string {
    return /^\s|\s$|^$|\n/.test(this.property.name) ? `"${this.property.name.replace(/\n/g, '\u21B5')}"` :
                                                      this.property.name;
  }

  #getSearchableValueText(): string {
    const value = this.property.value;
    if (!value || (value.type !== 'string' && value.type !== 'number') || value.description === undefined) {
      return '';
    }
    if (value.type === 'string' && typeof value.description === 'string') {
      const text = Platform.StringUtilities.safeEscapeUnicode(JSON.stringify(value.description));
      if (value.description.length > maxRenderableStringLength) {
        return text.slice(0, ExpandableTextPropertyValue.EXPANDABLE_MAX_LENGTH);
      }
      return text;
    }
    return value.description;
  }

  override match(regex: RegExp): ObjectPropertySearchResult[] {
    const results: ObjectPropertySearchResult[] = [];

    // 1. Match name against search text model
    const nameText = this.#getSearchableNameText();
    const nameGlobalRegex = regex.global ? regex : new RegExp(regex.source, regex.flags + 'g');
    for (const m of nameText.matchAll(nameGlobalRegex)) {
      results.push({
        node: this,
        isPostOrderMatch: false,
        matchIndexInNode: results.length,
        matchType: 'name',
        range: new TextUtils.TextRange.SourceRange(m.index ?? 0, m[0].length),
      });
    }

    // 2. Match value against search text model
    const valueText = this.#getSearchableValueText();
    if (valueText) {
      const valueGlobalRegex = regex.global ? regex : new RegExp(regex.source, regex.flags + 'g');
      for (const m of valueText.matchAll(valueGlobalRegex)) {
        results.push({
          node: this,
          isPostOrderMatch: false,
          matchIndexInNode: results.length,
          matchType: 'value',
          range: new TextUtils.TextRange.SourceRange(m.index ?? 0, m[0].length),
        });
      }
    }

    // 3. Fall back to matching the property path (e.g. items[1].id) if name and value did not match
    if (results.length === 0 && !this.property.synthetic && this.path !== this.name) {
      const parentPath =
          (this.parent instanceof ObjectTreeNode && !this.parent.property.synthetic) ? this.parent.path : '';
      const matchesLeafInPath = (candidatePath: string, candidateParentPath: string): boolean => {
        const leafStart = candidateParentPath.length + 1;
        for (const m of candidatePath.matchAll(nameGlobalRegex)) {
          const start = m.index ?? 0;
          const end = start + m[0].length;
          if (start < leafStart && end > leafStart) {
            return true;
          }
        }
        return false;
      };
      // Also support dot-notation array indexing by translating e.g. items[1].id into items.1.id.
      const normalizedPath = this.path.replace(/\[(\d+)\]/g, '.$1');
      const normalizedParentPath = parentPath.replace(/\[(\d+)\]/g, '.$1');
      if (matchesLeafInPath(this.path, parentPath) ||
          (normalizedPath !== this.path && matchesLeafInPath(normalizedPath, normalizedParentPath))) {
        results.push({
          node: this,
          isPostOrderMatch: false,
          matchIndexInNode: 0,
          matchType: 'name',
          range: new TextUtils.TextRange.SourceRange(0, nameText.length),
        });
      }
    }

    return results;
  }
}

// The RemoteObjectProperty overload is kept for web test compatibility for now.
export function compareProperties(propertyA: ObjectTreeNode|SDK.RemoteObject.RemoteObjectProperty,
                                  propertyB: ObjectTreeNode|SDK.RemoteObject.RemoteObjectProperty,
                                  sortPropertiesAlphabetically = true): number {
  if (propertyA instanceof ObjectTreeNode) {
    propertyA = propertyA.property;
  }
  if (propertyB instanceof ObjectTreeNode) {
    propertyB = propertyB.property;
  }

  if (!propertyA.synthetic && propertyB.synthetic) {
    return 1;
  }
  if (!propertyB.synthetic && propertyA.synthetic) {
    return -1;
  }
  if (!propertyA.isOwn && propertyB.isOwn) {
    return 1;
  }
  if (!propertyB.isOwn && propertyA.isOwn) {
    return -1;
  }
  if (!propertyA.enumerable && propertyB.enumerable) {
    return 1;
  }
  if (!propertyB.enumerable && propertyA.enumerable) {
    return -1;
  }
  if (propertyA.symbol && !propertyB.symbol) {
    return 1;
  }
  if (propertyB.symbol && !propertyA.symbol) {
    return -1;
  }
  if (propertyA.private && !propertyB.private) {
    return 1;
  }
  if (propertyB.private && !propertyA.private) {
    return -1;
  }

  if (sortPropertiesAlphabetically) {
    const nameA = propertyA.name;
    const nameB = propertyB.name;
    if (nameA.startsWith('_') && !nameB.startsWith('_')) {
      return 1;
    }
    if (nameB.startsWith('_') && !nameA.startsWith('_')) {
      return -1;
    }
    return Platform.StringUtilities.naturalOrderComparator(nameA, nameB);
  }

  return 0;
}

export function valueElementForFunctionDescription(description?: string, includePreview?: boolean, defaultName?: string,
                                                   details?: SDK.DebuggerModel.FunctionDetails|null,
                                                   linkify?: boolean): LitTemplate {
  const contents = (description: string, defaultName: string): {prefix: string, abbreviation: string, body: string} => {
    const text = description.replace(/^function [gs]et /, 'function ')
                     .replace(/^function [gs]et\(/, 'function\(')
                     .replace(/^[gs]et /, '');

    // This set of best-effort regular expressions captures common function descriptions.
    // Ideally, some parser would provide prefix, arguments, function body text separately.
    const asyncMatch = text.match(/^(async\s+function)/);
    const isGenerator = text.startsWith('function*');
    const isGeneratorShorthand = text.startsWith('*');
    const isBasic = !isGenerator && text.startsWith('function');
    const isClass = text.startsWith('class ') || text.startsWith('class{');
    const firstArrowIndex = text.indexOf('=>');
    const isArrow = !asyncMatch && !isGenerator && !isBasic && !isClass && firstArrowIndex > 0;

    if (isClass) {
      const body = text.substring('class'.length);
      const classNameMatch = /^[^{\s]+/.exec(body.trim());
      let className: string = defaultName;
      if (classNameMatch) {
        className = classNameMatch[0].trim() || defaultName;
      }
      return {prefix: 'class', body, abbreviation: className};
    }
    if (asyncMatch) {
      const body = text.substring(asyncMatch[1].length);
      return {prefix: 'async \u0192', body, abbreviation: nameAndArguments(body)};
    }
    if (isGenerator) {
      const body = text.substring('function*'.length);
      return {prefix: '\u0192*', body, abbreviation: nameAndArguments(body)};
    }
    if (isGeneratorShorthand) {
      const body = text.substring('*'.length);
      return {prefix: '\u0192*', body, abbreviation: nameAndArguments(body)};
    }
    if (isBasic) {
      const body = text.substring('function'.length);
      return {prefix: '\u0192', body, abbreviation: nameAndArguments(body)};
    }
    if (isArrow) {
      const maxArrowFunctionCharacterLength = 60;
      let abbreviation: string = text;
      if (defaultName) {
        abbreviation = defaultName + '()';
      } else if (text.length > maxArrowFunctionCharacterLength) {
        abbreviation = text.substring(0, firstArrowIndex + 2) + ' {…}';
      }
      return {prefix: '', body: text, abbreviation};
    }
    return {prefix: '\u0192', body: text, abbreviation: nameAndArguments(text)};
  };

  const {prefix, body, abbreviation} = contents(description ?? '', defaultName ?? '');
  const maxFunctionBodyLength = 200;

  const location = details?.location;
  const clickHandler = linkify && location ? (event: Event) => {
    void Common.Revealer.reveal(location);
    event.consume(true);
  } : undefined;

  const classes = classMap({
    'object-value-function': true,
    linkified: Boolean(linkify && location),
  });
  const title = description ? Platform.StringUtilities.trimEndWithMaxLength(description, 500) : undefined;

  return html`<span
    class=${classes}
    @click=${clickHandler || nothing}
    title=${ifDefined(title)}>${prefix && html`<span class=object-value-function-prefix>${prefix} </span>`}${
      includePreview ? Platform.StringUtilities.trimEndWithMaxLength(body.trim(), maxFunctionBodyLength) :
                       abbreviation.replace(/\n/g, ' ')}</span>`;

  function nameAndArguments(contents: string): string {
    const startOfArgumentsIndex = contents.indexOf('(');
    const endOfArgumentsMatch = contents.match(/\)\s*{/);
    if (startOfArgumentsIndex !== -1 && endOfArgumentsMatch?.index !== undefined &&
        endOfArgumentsMatch.index > startOfArgumentsIndex) {
      const name = contents.substring(0, startOfArgumentsIndex).trim() || (defaultName ?? '');
      const args = contents.substring(startOfArgumentsIndex, endOfArgumentsMatch.index + 1);
      return name + args;
    }
    return defaultName + '()';
  }
}

export function getMemoryIcon(object: SDK.RemoteObject.RemoteObject, expression?: string): LitTemplate {
  // Directly set styles on memory icon, so that the memory icon is also
  // styled within the context of code mirror.
  // clang-format off
  return !object.isLinearMemoryInspectable() ? nothing : html`<devtools-icon
    name=memory
    style="width: var(--sys-size-8); height: 13px; vertical-align: sub; cursor: pointer;"
    @click=${(event: Event) => {
      event.consume();
      void Common.Revealer.reveal(new SDK.RemoteObject.LinearMemoryInspectable(object, expression));
    }}
    jslog=${VisualLogging.action('open-memory-inspector').track({click: true})}
    title=${i18nString(UIStrings.openInMemoryInspector)}
    aria-label=${i18nString(UIStrings.openInMemoryInspector)}></devtools-icon>`;
  // clang-format on
}

function isDisplayableProperty(property: SDK.RemoteObject.RemoteObjectProperty,
                               parentProperty?: SDK.RemoteObject.RemoteObjectProperty): boolean {
  if (!parentProperty?.synthetic) {
    return true;
  }
  const name = property.name;
  const useless = (parentProperty.name === '[[Entries]]' && (name === 'length' || name === '__proto__'));
  return !useless;
}

export type ObjectPropertiesSectionTitle = Element|TemplateResult|
    ((options: {filterChanged: boolean, includeNullOrUndefinedValues: boolean}) => Element|TemplateResult);

export class ObjectPropertiesSectionWidget extends UI.Widget.Widget {
  #root?: ObjectTree;
  #title?: ObjectPropertiesSectionTitle;
  #filterChanged = false;
  #skipProto = false;
  #linkifier?: Components.Linkifier.Linkifier;
  #showOverflow = true;
  #autoExpandSingleChildChain = false;
  #enableInlineFilter = false;
  #expandGeneration = 0;
  onTreeResized?: (element: HTMLElement) => void;
  readonly #view: ObjectPropertiesSectionView = OBJECT_PROPERTIES_SECTION_DEFAULT_VIEW;

  constructor(element?: HTMLElement, view: ObjectPropertiesSectionView = OBJECT_PROPERTIES_SECTION_DEFAULT_VIEW) {
    super(element);
    this.#view = view;
  }

  get root(): SDK.RemoteObject.RemoteObject|undefined {
    return this.#root?.object;
  }

  set root(val: SDK.RemoteObject.RemoteObject) {
    const current = this.#root?.object;
    if (val === current ||
        (current && val.objectId !== undefined && val.objectId === current.objectId &&
         current instanceof SDK.RemoteObject.RemoteObjectImpl && val instanceof SDK.RemoteObject.RemoteObjectImpl &&
         current.runtimeModel() === val.runtimeModel())) {
      return;
    }
    this.objectTree = new ObjectTree(val, {
      readOnly: false,
      propertiesMode: ObjectPropertiesMode.OWN_AND_INTERNAL_AND_INHERITED,
    });
  }

  get objectTree(): ObjectTree|undefined {
    return this.#root;
  }

  set objectTree(val: ObjectTree|undefined) {
    if (val === this.#root) {
      return;
    }
    this.#unobserveRoot();
    this.#expandGeneration++;
    this.#root = val;
    this.#filterChanged = false;
    this.#observeRoot();
    this.requestUpdate();
  }

  #observeRoot(): void {
    this.#root?.addEventListener(ObjectTreeNodeBase.Events.CHILDREN_CHANGED, this.#onTreeResized, this);
    this.#root?.addEventListener(ObjectTreeNodeBase.Events.EXPANDED_CHANGED, this.#onTreeResized, this);
    this.#root?.addEventListener(ObjectTreeNodeBase.Events.FILTER_CHANGED, this.#onFilterChanged, this);
  }

  #unobserveRoot(): void {
    this.#root?.removeEventListener(ObjectTreeNodeBase.Events.CHILDREN_CHANGED, this.#onTreeResized, this);
    this.#root?.removeEventListener(ObjectTreeNodeBase.Events.EXPANDED_CHANGED, this.#onTreeResized, this);
    this.#root?.removeEventListener(ObjectTreeNodeBase.Events.FILTER_CHANGED, this.#onFilterChanged, this);
  }

  #onTreeResized(): void {
    this.requestUpdate();
    this.onTreeResized?.(this.element);
  }

  #onFilterChanged(): void {
    this.#filterChanged = true;
    this.requestUpdate();
  }

  get title(): ObjectPropertiesSectionTitle|undefined {
    return this.#title;
  }

  set title(val: ObjectPropertiesSectionTitle|undefined) {
    if (val === this.#title) {
      return;
    }
    this.#title = val;
    this.requestUpdate();
  }

  get skipProto(): boolean {
    return this.#skipProto;
  }

  set skipProto(val: boolean) {
    if (val === this.#skipProto) {
      return;
    }
    this.#skipProto = val;
    this.requestUpdate();
  }

  get linkifier(): Components.Linkifier.Linkifier|undefined {
    return this.#linkifier;
  }

  set linkifier(val: Components.Linkifier.Linkifier) {
    if (val === this.#linkifier) {
      return;
    }
    this.#linkifier = val;
    this.requestUpdate();
  }

  get showOverflow(): boolean {
    return this.#showOverflow;
  }

  set showOverflow(val: boolean) {
    if (val === this.#showOverflow) {
      return;
    }
    this.#showOverflow = val;
    this.requestUpdate();
  }

  get autoExpandSingleChildChain(): boolean {
    return this.#autoExpandSingleChildChain;
  }

  set autoExpandSingleChildChain(val: boolean) {
    this.#autoExpandSingleChildChain = val;
  }

  get enableInlineFilter(): boolean {
    return this.#enableInlineFilter;
  }

  set enableInlineFilter(val: boolean) {
    if (val === this.#enableInlineFilter) {
      return;
    }
    this.#enableInlineFilter = val;
    this.requestUpdate();
  }

  onExpand = (expanded: boolean, recursively = false): void => {
    if (!this.#root) {
      return;
    }
    const generation = ++this.#expandGeneration;
    if (expanded && recursively) {
      void this.#root.expandRecursively();
      return;
    }
    const root = this.#root;
    const shouldAutoUnwrap =
        expanded && this.#autoExpandSingleChildChain && !root.children && isPlainObjectOrArray(root.object);
    root.expanded = expanded;
    if (shouldAutoUnwrap) {
      void autoExpandObjectTree(root, {
        singleOwnDataPropertyOnly: true,
        isCanceled: () => this.#root !== root || this.#expandGeneration !== generation || !root.expanded,
      });
    }
  };
  override performUpdate(): void {
    if (!this.#root) {
      return;
    }
    const title = typeof this.#title === 'function' ? this.#title({
      filterChanged: this.#filterChanged,
      includeNullOrUndefinedValues: this.#root.includeNullOrUndefinedValues,
    }) :
                                                      this.#title;
    this.#view({
      objectTree: this.#root,
      title,
      linkifier: this.#linkifier,
      skipProto: this.#skipProto,
      showOverflow: this.#showOverflow,
      enableInlineFilter: this.#enableInlineFilter,
      onRootItemContextMenu: this.onRootItemContextMenu,
      onExpand: this.onExpand,
    },
               undefined, this.contentElement);
  }

  override onDetach(): void {
    this.#expandGeneration++;
    this.#unobserveRoot();
  }

  override wasShown(): void {
    super.wasShown();
    this.#unobserveRoot();
    this.#observeRoot();
  }

  override willHide(): void {
    super.willHide();
    this.#expandGeneration++;
    this.#unobserveRoot();
  }

  private onRootItemContextMenu = (contextMenu: UI.ContextMenu.ContextMenu): void => {
    const root = this.#root;
    if (!root) {
      return;
    }
    populateObjectTreeContextMenu(
        contextMenu,
        root,
        {
          expandRecursively: root.expandRecursively.bind(root, EXPANDABLE_MAX_DEPTH),
          collapseChildren: root.collapseRecursively.bind(root),
          sortPropertiesAlphabetically: root => {
            root.sortPropertiesAlphabetically = !root.sortPropertiesAlphabetically;
          },
          onShowAllToggled: root => {
            root.includeNullOrUndefinedValues = !root.includeNullOrUndefinedValues;
          },
        },
    );
  };
}

const maxRenderableStringLength = 10000;

export const enum ObjectPropertiesMode {
  ALL = 0,                             // All properties, including prototype properties
  OWN_AND_INTERNAL_AND_INHERITED = 1,  // Own, internal, and inherited properties
}

export interface ContextMenuHandlers {
  expandRecursively: (node: ObjectTreeNodeBase) => void;
  collapseChildren: (node: ObjectTreeNodeBase) => void;
  sortPropertiesAlphabetically: (node: ObjectTreeNodeBase) => void;
  onShowAllToggled: (node: ObjectTreeNodeBase) => void;
}

export function populateObjectTreeContextMenu(contextMenu: UI.ContextMenu.ContextMenu,
                                              objectOrProperty: ObjectTree|ObjectTreeNode,
                                              handlers: ContextMenuHandlers): void {
  contextMenu.appendApplicableItems(objectOrProperty);
  if (objectOrProperty instanceof ObjectTreeNode && objectOrProperty.property.symbol) {
    contextMenu.appendApplicableItems(objectOrProperty.property.symbol);
  }
  if (objectOrProperty.object) {
    contextMenu.appendApplicableItems(objectOrProperty.object);
  }

  const object = objectOrProperty instanceof ObjectTree ? objectOrProperty.object : objectOrProperty.parent?.object;
  if (objectOrProperty.object && object instanceof SDK.RemoteObject.LocalJSONObject) {
    const {value} = objectOrProperty.object;
    const propertyValue = typeof value === 'object' ?
        Platform.StringUtilities.escapeUnicodeAsText(JSON.stringify(value, null, 2)) :
        value;
    const copyValueHandler = (): void => {
      Host.userMetrics.actionTaken(Host.UserMetrics.Action.NetworkPanelCopyValue);
      Host.InspectorFrontendHost.InspectorFrontendHostInstance.copyText((propertyValue as string | undefined));
    };
    contextMenu.clipboardSection().appendItem(i18nString(UIStrings.copyValue), copyValueHandler,
                                              {jslogContext: 'copy-value'});
  }

  if (objectOrProperty instanceof ObjectTreeNode && !objectOrProperty.property.synthetic && objectOrProperty.path) {
    const copyPathHandler = Host.InspectorFrontendHost.InspectorFrontendHostInstance.copyText.bind(
        Host.InspectorFrontendHost.InspectorFrontendHostInstance, objectOrProperty.path);
    contextMenu.clipboardSection().appendItem(i18nString(UIStrings.copyPropertyPath), copyPathHandler,
                                              {jslogContext: 'copy-property-path'});
  }

  if (objectOrProperty instanceof ObjectTree || object instanceof SDK.RemoteObject.LocalJSONObject) {
    contextMenu.viewSection().appendItem(i18nString(UIStrings.expandRecursively),
                                         () => handlers.expandRecursively(objectOrProperty),
                                         {jslogContext: 'expand-recursively'});
    contextMenu.viewSection().appendItem(i18nString(UIStrings.collapseChildren),
                                         () => handlers.collapseChildren(objectOrProperty),
                                         {jslogContext: 'collapse-children'});
  }

  let root: ObjectTreeNodeBase = objectOrProperty;
  while (root.parent) {
    root = root.parent;
  }
  if (!root.isWasm) {
    contextMenu.viewSection().appendCheckboxItem(i18nString(UIStrings.sortPropertiesAlphabetically),
                                                 () => handlers.sortPropertiesAlphabetically(root), {
                                                   checked: objectOrProperty.sortPropertiesAlphabetically,
                                                   jslogContext: 'sort-properties-alphabetically',
                                                 });
  }
  contextMenu.viewSection().appendCheckboxItem(
      i18nString(UIStrings.showAll), () => handlers.onShowAllToggled(root),
      {checked: objectOrProperty.includeNullOrUndefinedValues, jslogContext: 'show-all'});
}

interface ObjectPropertiesFilterViewInput {
  query: string;
  onQueryChanged: (query: string) => void;
}

type ObjectPropertiesFilterView = (
    input: ObjectPropertiesFilterViewInput,
    output: undefined,
    target: HTMLElement,
    ) => void;

const OBJECT_PROPERTIES_FILTER_DEFAULT_VIEW: ObjectPropertiesFilterView = (input, _output, target) => {
  // clang-format off
  render(html`<style>@scope to (devtools-widget > *) { ${objectPropertiesSectionStyles} }</style><devtools-toolbar
      class="object-properties-filter-toolbar"
      role="presentation"
      @click=${(event: Event) => event.stopPropagation()}
      @mousedown=${(event: Event) => event.stopPropagation()}
      @keydown=${(event: Event) => event.stopPropagation()}><devtools-toolbar-input
      type="filter"
      id="object-properties-filter"
      class="object-properties-filter-input"
      placeholder=${i18nString(UIStrings.filterProperties)}
      .value=${input.query}
      @change=${(event: CustomEvent<string>) => input.onQueryChanged(event.detail)}
  ></devtools-toolbar-input></devtools-toolbar>`,
    target);
  // clang-format on
};

export class ObjectPropertiesFilterWidget extends UI.Widget.Widget {
  #objectTree?: ObjectTree;
  #query = '';
  readonly #view: ObjectPropertiesFilterView;

  constructor(element?: HTMLElement, view: ObjectPropertiesFilterView = OBJECT_PROPERTIES_FILTER_DEFAULT_VIEW) {
    super(element);
    this.#view = view;
  }

  get objectTree(): ObjectTree|undefined {
    return this.#objectTree;
  }

  set objectTree(val: ObjectTree|undefined) {
    if (val === this.#objectTree) {
      return;
    }
    this.#unobserveTree();
    this.#objectTree = val;
    this.#query = '';
    if (this.isShowing()) {
      this.#observeTree();
    }
    this.requestUpdate();
  }

  #observeTree(): void {
    this.#objectTree?.addEventListener(ObjectTreeNodeBase.Events.EXPANDED_CHANGED, this.#onExpandedChanged, this);
  }

  #unobserveTree(): void {
    this.#objectTree?.removeEventListener(ObjectTreeNodeBase.Events.EXPANDED_CHANGED, this.#onExpandedChanged, this);
  }

  #onExpandedChanged = (event: Common.EventTarget.EventTargetEvent<boolean>): void => {
    if (!event.data && this.#query) {
      this.#query = '';
      this.#objectTree?.setFilter({
        includeNullOrUndefinedValues: this.#objectTree.includeNullOrUndefinedValues,
        regex: null,
      });
      this.requestUpdate();
    }
  };

  #onQueryChanged = (query: string): void => {
    if (this.#query === query) {
      return;
    }
    this.#query = query;
    const regex = query ? Platform.StringUtilities.createPlainTextSearchRegex(query, 'i') : null;
    this.#objectTree?.setFilter({
      includeNullOrUndefinedValues: this.#objectTree.includeNullOrUndefinedValues,
      regex,
    });
    this.requestUpdate();
  };

  override wasShown(): void {
    super.wasShown();
    this.#unobserveTree();
    this.#observeTree();
  }

  override willHide(): void {
    super.willHide();
    this.#unobserveTree();
  }

  override onDetach(): void {
    this.#unobserveTree();
  }

  override performUpdate(): void {
    this.#view({
      query: this.#query,
      onQueryChanged: this.#onQueryChanged,
    },
               undefined, this.contentElement);
  }
}

interface ObjectTreeViewInput extends ContextMenuHandlers {
  onShowAllProperties: (node: ObjectTreeNode) => void;
  onExpand: (node: ObjectTreeNodeBase, expanded: boolean, recursively?: boolean) => void;
  renderAsSubtree: boolean;
  objectTree?: ObjectTree;
  linkifier?: Components.Linkifier.Linkifier;
  emptyPlaceholder?: LitTemplate;
  skipProto: boolean;
  skipGettersAndSetters: boolean;
  showInlineFilter?: boolean;
}
type ObjectTreeView = (input: ObjectTreeViewInput, output: undefined, target: HTMLElement) => void;
const OBJECT_TREE_DEFAULT_VIEW: ObjectTreeView = (input, output, target) => {
  const objectTree = input.objectTree;
  if (!objectTree) {
    render(nothing, target);
    return;
  }

  function renderProperty(property: ObjectTreeNode): LitTemplate {
    const onContextMenu = (e: Event): void => {
      const contextMenu = new UI.ContextMenu.ContextMenu(e);
      populateObjectTreeContextMenu(contextMenu, property, input);
      void contextMenu.show();
    };

    const onExpand = (e: UI.TreeOutline.TreeViewElement.ExpandEvent): void => {
      input.onExpand(property, e.detail.expanded, e.detail.recursively);
      e.consume(true);
    };
    const childCount = (property.children?.properties?.length ?? 0) +
        (property.children?.internalProperties?.length ?? 0) + (property.children?.accessors?.length ?? 0) +
        (property.children?.arrayRanges?.length ?? 0);

    const showAllChildren =
        childCount <= InitialVisibleChildrenLimit || property.showAllChildren || property.hasActiveRegexFilter;
    const children = (): Iterable<LitTemplate> => {
      const nodes = createNodes(property, false, false, undefined, p => !isDisplayableProperty(p, property.property));
      return showAllChildren ? nodes : nodes.take(InitialVisibleChildrenLimit);
    };

    const expandable = property.object && !property.object.customPreview() && property.object.hasChildren &&
        !property.property.wasThrown;

    // clang-format off
    return html`<li
      ?hidden=${property.isFiltered}
      ?open=${property.expanded}
      @contextmenu=${onContextMenu}
      @expand=${onExpand}
      data-object-property-name-for-test=${property.name}
      toggle-on-click
      role=treeitem>
        ${widget(ObjectPropertyWidget, {property, linkifier: input.linkifier, editable: !property.readOnly, expanded: property.expanded})}
        ${expandable ? html`
          <ul role=group>
            ${children()}
            ${showAllChildren ? nothing : html`
              <li role=treeitem @select=${() => input.onShowAllProperties(property)}>
                <div
                    class=object-value-calculate-value-button
                    title=${i18nString(UIStrings.showAllD, {PH1: childCount})}>
                  ${i18nString(UIStrings.dots)}
                </div>
              </li>`}
          </ul>` : nothing}
      </li>`;
    // clang-format on
  }

  function renderArrayGroup(child: ArrayGroupTreeNode): LitTemplate {
    const onExpand = (e: UI.TreeOutline.TreeViewElement.ExpandEvent): void => {
      input.onExpand(child, e.detail.expanded, e.detail.recursively);
      e.consume(true);
    };

    // clang-format off
    return html`<li
      class=object-properties-section-name
      role=treeitem
      toggle-on-click
      ?open=${child.expanded}
      @expand=${onExpand}>
        ${Platform.StringUtilities.sprintf('[%d … %d]', child.range.fromIndex, child.range.toIndex)}
        <ul role=group>
          ${ifExpanded(() => createNodes(child, false, false))}
        </ul>
      </li>`;
    // clang-format on
  }

  function*
      createNodes(
          value: ObjectTreeNodeBase,
          skipProto: boolean,
          skipGettersAndSetters: boolean,
          emptyPlaceholder?: LitTemplate,
          isNotDisplayablePropertyCallback?: (property: SDK.RemoteObject.RemoteObjectProperty) => boolean,
          ): Generator<LitTemplate> {
    const properties = value.children;
    if (!properties) {
      return;
    }
    if (properties.arrayRanges) {
      if (properties.arrayRanges.length === 1) {
        yield* createNodes(properties.arrayRanges[0], false, false, undefined, isNotDisplayablePropertyCallback);
      } else {
        for (const child of properties.arrayRanges) {
          if (child.singular) {
            yield* createNodes(child, false, false, undefined, isNotDisplayablePropertyCallback);
          } else {
            yield renderArrayGroup(child);
          }
        }
      }

      yield* createPropertyNodes(properties, false, false, undefined, isNotDisplayablePropertyCallback);
    } else {
      yield*
          createPropertyNodes(properties, skipProto, skipGettersAndSetters, emptyPlaceholder,
                              isNotDisplayablePropertyCallback);
    }
  }

  function*
      createPropertyNodes({properties, internalProperties, accessors, arrayRanges}: NodeChildren, skipProto: boolean,
                          skipGettersAndSetters: boolean, emptyPlaceholder?: LitTemplate,
                          isNotDisplayablePropertyCallback?: (property: SDK.RemoteObject.RemoteObjectProperty) =>
                              boolean): Generator<LitTemplate> {
    let empty = true;
    // Arrays with large numbers of elements are paginated into arrayRanges.
    // If we have array ranges, the object is not empty.
    if (arrayRanges && arrayRanges.length > 0) {
      empty = false;
    }

    const entriesProperty = internalProperties?.find(({property}) => property.name === '[[Entries]]');
    if (entriesProperty) {
      yield renderProperty(entriesProperty);
      empty = false;
    }

    for (const property of properties ?? []) {
      if (isNotDisplayablePropertyCallback?.(property.property)) {
        continue;
      }

      const canShowProperty = property.property.getter || !property.property.isAccessorProperty();
      if (canShowProperty) {
        yield renderProperty(property);
        empty = false;
      }
    }

    if (!skipGettersAndSetters) {
      for (const accessor of accessors ?? []) {
        yield renderProperty(accessor);
      }
    }

    for (const property of internalProperties ?? []) {
      if (property.property.name === '[[Entries]]') {
        continue;
      }
      if (property.property.name === '[[Prototype]]' && skipProto) {
        continue;
      }
      yield renderProperty(property);
      empty = false;
    }

    if (empty) {
      yield html`<li role=treeitem>
          <div class=gray-info-message>${emptyPlaceholder || i18nString(UIStrings.noProperties)}</div>
        </li>`;
    }
  }

  const nodes: LitTemplate[] = [];
  if (input.showInlineFilter) {
    nodes.push(html`<li role="treeitem" selectable="false" class="object-properties-filter-item">
        <slot name="filter"></slot>
      </li>`);
  }
  nodes.push(...createNodes(objectTree, input.skipProto, input.skipGettersAndSetters, input.emptyPlaceholder));
  if (input.showInlineFilter && objectTree.hasActiveRegexFilter) {
    const properties = objectTree.children?.properties ?? [];
    const accessors = input.skipGettersAndSetters ? [] : (objectTree.children?.accessors ?? []);
    const internalProperties = objectTree.children?.internalProperties ?? [];
    const hasVisibleMatch = Boolean(objectTree.children?.arrayRanges?.length) ||
        properties.some(property => (property.property.getter || !property.property.isAccessorProperty()) &&
                            !property.isFiltered) ||
        accessors.some(accessor => !accessor.isFiltered) ||
        internalProperties.some(property => !(property.property.name === '[[Prototype]]' && input.skipProto) &&
                                    !property.isFiltered);
    if (!hasVisibleMatch) {
      nodes.push(html`<li role="treeitem" selectable="false">
          <div class="gray-info-message">${i18nString(UIStrings.noMatchingProperties)}</div>
        </li>`);
    }
  }
  nodes.forEach(UI.UIUtils.HTMLElementWithLightDOMTemplate.patchLitTemplate);

  render(nodes, target, {
    container: {classes: input.renderAsSubtree ? ['source-code', 'object-properties-section'] : []},
  });
};

export class ObjectTreeWidget extends UI.Widget.Widget {
  #objectTree: ObjectTree|undefined = undefined;
  #linkifier: Components.Linkifier.Linkifier|undefined = undefined;
  #emptyPlaceholder?: LitTemplate;
  #renderAsSubtree = false;
  #skipProto = false;
  #skipGettersAndSetters = false;
  #showInlineFilter = false;
  #observedNodes = new Set<ObjectTreeNodeBase>();
  #wasConnectedToTemplateOrDocument = false;
  readonly #view: ObjectTreeView;

  constructor(element?: HTMLElement, view: ObjectTreeView = OBJECT_TREE_DEFAULT_VIEW) {
    super(element);
    this.#view = view;
  }

  async #populateChildrenIfNeeded(node: ObjectTreeNodeBase, activeNodes: Set<ObjectTreeNodeBase>): Promise<void> {
    const isFirstPopulation = !node.children;
    const children = await node.populateChildrenIfNeeded();

    if (isFirstPopulation) {
      const entriesProperty = children.internalProperties?.find(({property}) => property.name === '[[Entries]]');
      if (entriesProperty) {
        entriesProperty.expanded = true;
      }

      for (const property of children.properties ?? []) {
        const canShowProperty = property.property.getter || !property.property.isAccessorProperty();
        if (canShowProperty) {
          if (property.property.name === 'memories' && property.object?.className === 'Memories') {
            property.expanded = true;
          }
        }
      }
    }

    for (const child of node.treeNodeChildren()) {
      this.#observeNode(child);
      activeNodes.add(child);
      if (child.expanded) {
        await this.#populateChildrenIfNeeded(child, activeNodes);
      }
    }

    if (!children.arrayRanges) {
      return;
    }
    if (children.arrayRanges.length === 1) {
      await this.#populateChildrenIfNeeded(children.arrayRanges[0], activeNodes);
    } else {
      await Promise.all(children.arrayRanges.filter(child => child.singular)
                            .map(child => this.#populateChildrenIfNeeded(child, activeNodes)));
    }
  }

  onExpand = (node: ObjectTreeNodeBase, expanded: boolean, recursively = false): void => {
    if (expanded && recursively) {
      void node.expandRecursively().then(() => this.requestUpdate());
      return;
    }
    if (node.expanded !== expanded) {
      node.expanded = expanded;
      this.requestUpdate();
    }
  };
  expandRecursively = (node: ObjectTreeNodeBase): void => {
    void node.expandRecursively(EXPANDABLE_MAX_DEPTH);
    this.requestUpdate();
  };
  collapseChildren = (node: ObjectTreeNodeBase): void => {
    node.collapseRecursively();
    this.requestUpdate();
  };
  sortPropertiesAlphabetically = (node: ObjectTreeNodeBase): void => {
    node.sortPropertiesAlphabetically = !node.sortPropertiesAlphabetically;
    this.requestUpdate();
  };
  onShowAllToggled = (node: ObjectTreeNodeBase): void => {
    node.includeNullOrUndefinedValues = !node.includeNullOrUndefinedValues;
    this.requestUpdate();
  };
  onShowAllProperties = (node: ObjectTreeNode): void => {
    if (!node.showAllChildren) {
      node.showAllChildren = true;
      this.requestUpdate();
    }
  };

  get skipProto(): boolean {
    return this.#skipProto;
  }

  set skipProto(val: boolean) {
    this.#skipProto = val;
    this.requestUpdate();
  }

  get skipGettersAndSetters(): boolean {
    return this.#skipGettersAndSetters;
  }

  set skipGettersAndSetters(val: boolean) {
    if (this.#skipGettersAndSetters === val) {
      return;
    }
    this.#skipGettersAndSetters = val;
    this.requestUpdate();
  }

  get showInlineFilter(): boolean {
    return this.#showInlineFilter;
  }

  set showInlineFilter(val: boolean) {
    if (this.#showInlineFilter === val) {
      return;
    }
    this.#showInlineFilter = val;
    this.requestUpdate();
  }

  get objectTree(): ObjectTree|undefined {
    return this.#objectTree;
  }

  set objectTree(val: ObjectTree) {
    if (val === this.#objectTree) {
      return;
    }
    this.#unobserveAll();
    this.#objectTree = val;
    this.#objectTree?.addEventListener(ObjectTreeNodeBase.Events.CHILDREN_CHANGED, this.requestUpdate, this);
    this.#objectTree?.addEventListener(ObjectTreeNodeBase.Events.EXPANDED_CHANGED, this.requestUpdate, this);
    this.requestUpdate();
  }

  #observeNode(node: ObjectTreeNodeBase): void {
    if (this.#observedNodes.has(node)) {
      return;
    }
    node.addEventListener(ObjectTreeNodeBase.Events.FILTER_CHANGED, this.requestUpdate, this);
    node.addEventListener(ObjectTreeNodeBase.Events.EXPANDED_CHANGED, this.requestUpdate, this);
    node.addEventListener(ObjectTreeNodeBase.Events.VALUE_CHANGED, this.requestUpdate, this);
    node.addEventListener(ObjectTreeNodeBase.Events.CHILDREN_CHANGED, this.requestUpdate, this);
    this.#observedNodes.add(node);
  }

  #unobserveNode(node: ObjectTreeNodeBase): void {
    node.removeEventListener(ObjectTreeNodeBase.Events.FILTER_CHANGED, this.requestUpdate, this);
    node.removeEventListener(ObjectTreeNodeBase.Events.EXPANDED_CHANGED, this.requestUpdate, this);
    node.removeEventListener(ObjectTreeNodeBase.Events.VALUE_CHANGED, this.requestUpdate, this);
    node.removeEventListener(ObjectTreeNodeBase.Events.CHILDREN_CHANGED, this.requestUpdate, this);
    this.#observedNodes.delete(node);
  }

  #unobserveAll(): void {
    this.#objectTree?.removeEventListener(ObjectTreeNodeBase.Events.CHILDREN_CHANGED, this.requestUpdate, this);
    this.#objectTree?.removeEventListener(ObjectTreeNodeBase.Events.EXPANDED_CHANGED, this.requestUpdate, this);
    for (const child of this.#observedNodes) {
      this.#unobserveNode(child);
    }
  }

  get linkifier(): Components.Linkifier.Linkifier|undefined {
    return this.#linkifier;
  }

  set linkifier(val: Components.Linkifier.Linkifier) {
    if (val === this.#linkifier) {
      return;
    }
    this.#linkifier = val;
    this.requestUpdate();
  }

  get emptyPlaceholder(): LitTemplate|undefined {
    return this.#emptyPlaceholder;
  }

  set emptyPlaceholder(val: LitTemplate) {
    if (val === this.#emptyPlaceholder) {
      return;
    }
    this.#emptyPlaceholder = val;
    this.requestUpdate();
  }

  get renderAsSubtree(): boolean {
    return this.#renderAsSubtree;
  }

  set renderAsSubtree(val: boolean) {
    if (val === this.#renderAsSubtree) {
      return;
    }
    this.#renderAsSubtree = val;
    this.requestUpdate();
  }

  override async performUpdate(): Promise<void> {
    const root = this.contentElement.getRootNode();
    if (root instanceof Document || root instanceof DocumentFragment || root instanceof ShadowRoot) {
      this.#wasConnectedToTemplateOrDocument = true;
    } else if (this.#wasConnectedToTemplateOrDocument) {
      this.#unobserveAll();
      return;
    }
    const activeNodes = new Set<ObjectTreeNodeBase>();
    if (this.#objectTree?.expanded) {
      await this.#populateChildrenIfNeeded(this.#objectTree, activeNodes);
    }
    for (const child of this.#observedNodes) {
      if (!activeNodes.has(child)) {
        this.#unobserveNode(child);
      }
    }
    this.#view(this, undefined, this.contentElement);
  }

  override willHide(): void {
    super.willHide();
    this.#unobserveAll();
  }

  override onDetach(): void {
    this.#unobserveAll();
  }

  override wasShown(): void {
    super.wasShown();
    this.#objectTree?.removeEventListener(ObjectTreeNodeBase.Events.CHILDREN_CHANGED, this.requestUpdate, this);
    this.#objectTree?.removeEventListener(ObjectTreeNodeBase.Events.EXPANDED_CHANGED, this.requestUpdate, this);
    this.#objectTree?.addEventListener(ObjectTreeNodeBase.Events.CHILDREN_CHANGED, this.requestUpdate, this);
    this.#objectTree?.addEventListener(ObjectTreeNodeBase.Events.EXPANDED_CHANGED, this.requestUpdate, this);
    this.requestUpdate();
  }
}

export function renderObjectTree(
    objectTree: ObjectTree,
    linkifier?: Components.Linkifier.Linkifier,
    emptyPlaceholder?: LitTemplate,
    ): LitTemplate|DirectiveResult {
  return html`<ul role="group" ${
      widget(ObjectTreeWidget, {objectTree, linkifier, emptyPlaceholder, renderAsSubtree: true})} ${
      /* The empty widgetRef forces the widget to be materialized in the template DOM */
      widgetRef(ObjectTreeWidget, () => {})}></ul>`;
}

interface ObjectPropertiesSectionViewInput {
  objectTree: ObjectTree;
  title?: Element|TemplateResult;
  linkifier?: Components.Linkifier.Linkifier;
  skipProto: boolean;
  showOverflow: boolean;
  enableInlineFilter?: boolean;
  onRootItemContextMenu: (menu: UI.ContextMenu.ContextMenu) => void;
  onExpand: (expanded: boolean, recursively?: boolean) => void;
}

type ObjectPropertiesSectionView = (input: ObjectPropertiesSectionViewInput, output: undefined, target: HTMLElement) =>
    void;

export const OBJECT_PROPERTIES_SECTION_DEFAULT_VIEW: ObjectPropertiesSectionView = (input, _output, target) => {
  const onRootItemContextMenuHandler = (event: Event): void => {
    event.consume(true);
    const contextMenu = new UI.ContextMenu.ContextMenu(event);
    input.onRootItemContextMenu(contextMenu);
    void contextMenu.show();
  };
  const showInlineFilter = Boolean(input.enableInlineFilter) && input.objectTree.expanded &&
      ((input.objectTree.children?.properties?.length ?? 0) > INLINE_FILTER_KEY_THRESHOLD ||
       input.objectTree.hasActiveRegexFilter);

  render(html`
    <devtools-tree
        class="object-properties-section"
        ?hide-overflow=${!input.showOverflow}
        show-selection-on-keyboard-focus
        .template=${
             html`
      <style>${objectValueStyles}</style>
      <style>${objectPropertiesSectionStyles}</style>
      ${
                 input.title ?
                     html`
      <ul role="tree" class="source-code object-properties-section">
        <li role="treeitem" class="object-properties-section-root-element" toggle-on-click ?open=${
                         input.objectTree.expanded} @expand=${
                         (e: UI.TreeOutline.TreeViewElement.ExpandEvent) => input.onExpand(
                             e.detail.expanded, e.detail.recursively)} @contextmenu=${onRootItemContextMenuHandler}>
          ${input.title}
          <ul role="group" ${widget(ObjectTreeWidget, {
                       objectTree: input.objectTree,
                       linkifier: input.linkifier,
                       skipProto: input.skipProto,
                       showInlineFilter,
                     })} ${widgetRef(ObjectTreeWidget, () => {})}></ul>
        </li>
      </ul>` :
                     html`
      <ul role="tree" class="source-code object-properties-section title-less-mode" open ${widget(ObjectTreeWidget, {
                       objectTree: input.objectTree,
                       linkifier: input.linkifier,
                       skipProto: input.skipProto,
                       showInlineFilter,
                     })} ${
                         /* The empty widgetRef forces the widget to be materialized in the template DOM */
                         widgetRef(ObjectTreeWidget, () => {})}>
      </ul>`}`}>${
             showInlineFilter ? html`<div slot="filter" role="search">${
                                    widget(ObjectPropertiesFilterWidget, {objectTree: input.objectTree})}</div>` :
                                nothing}</devtools-tree>`,
         target);
};

export function renderPropertyName(name: string|null, isPrivate?: boolean, title?: string): TemplateResult {
  if (name === null) {
    return html`<span class="name" title=${ifDefined(title)}></span>`;
  }
  const escapedName = Platform.StringUtilities.escapeUnicodeAsText(name);
  if (/^\s|\s$|^$|\n/.test(escapedName)) {
    return html`<span class="name" title=${ifDefined(title)}>"${escapedName.replace(/\n/g, '\u21B5')}"</span>`;
  }
  if (isPrivate) {
    return html`<span class="name" title=${ifDefined(title)}><span class="private-property-hash">${
        escapedName[0]}</span>${escapedName.substring(1)}</span>`;
  }
  return html`<span class="name" title=${ifDefined(title)}>${escapedName}</span>`;
}

export async function formatObjectAsFunction(func: SDK.RemoteObject.RemoteObject, linkify: boolean,
                                             includePreview?: boolean): Promise<LitTemplate> {
  const details = await func.debuggerModel().functionDetailsPromise(func);

  // The includePreview flag is false for formats such as console.dir().
  const defaultName = details?.functionName ?? (includePreview ? '' : 'anonymous');

  return valueElementForFunctionDescription(func.description, includePreview, defaultName, details, linkify);
}

export function renderPropertyValue(value: SDK.RemoteObject.RemoteObject, wasThrown: boolean, showPreview: boolean,
                                    linkifier?: Components.Linkifier.Linkifier, isSyntheticProperty = false,
                                    variableName?: string, includeNullOrUndefined?: boolean, useCustomPreview = false,
                                    valueRef?: (element: Element|undefined) => void): LitTemplate {
  if (useCustomPreview && value.customPreview()) {
    return html`<devtools-widget class="object-properties-section-custom-section" ${
        UI.Widget.widget(CustomPreviewComponent,
                         {object: value})} ${valueRef ? Directives.ref(valueRef) : nothing}></devtools-widget>`;
  }

  const type = value.type;
  const subtype = value.subtype;
  const description = value.description || '';
  const className = value.className;

  const isInternalLocation = type === 'object' && subtype === 'internal#location';
  const isString = type === 'string' && typeof description === 'string';
  const isTrustedType = type === 'object' && subtype === 'trustedtype';
  const isFunction = type === 'function';
  const isNode = type === 'object' && subtype === 'node' && Boolean(description);
  const isDefault = !isInternalLocation && !isString && !isTrustedType && !isFunction && !isNode;
  const classes = classMap({
    value: true,
    [`object-value-${subtype || type}`]: isDefault,
    'object-value-string': isString,
    'object-value-trustedtype': isTrustedType,
    'object-value-node': isNode,
  });

  const onNodeClick = (event: Event): void => {
    void Common.Revealer.reveal(value);
    event.consume(true);
  };
  const onNodeMouseMove = (): void => SDK.OverlayModel.OverlayModel.highlightObjectAsDOMNode(value);
  const onNodeMouseLeave = (): void =>
      SDK.OverlayModel.OverlayModel.hideDOMNodeHighlight(SDK.TargetManager.TargetManager.instance());

  let title: string|undefined;
  let content: LitTemplate|string|Element|DirectiveResult|null = description;
  if (isNode) {
    content = renderNodeTitle(description);
  } else if (isInternalLocation) {
    const rawLocation = value.debuggerModel().createRawLocationByScriptId(value.value.scriptId, value.value.lineNumber,
                                                                          value.value.columnNumber);
    const linkifiedLocation = rawLocation && linkifier ?
        linkifier.linkifyRawLocation(rawLocation, Platform.DevToolsPath.EmptyUrlString, 'value') :
        null;
    if (linkifiedLocation) {
      valueRef?.(linkifiedLocation);
      return html`${linkifiedLocation}`;
    }
    title = description || undefined;
    content = '<' + i18nString(UIStrings.unknown) + '>';
  } else if (isString) {
    const text = Platform.StringUtilities.escapeUnicodeAsText(JSON.stringify(description));
    const tooLong = description.length > maxRenderableStringLength;
    title = tooLong ? undefined : description;
    content = tooLong ? widget(ExpandableTextPropertyValue, {text}) : text;
  } else if (isTrustedType) {
    const text = `${className} "${description}"`;
    const tooLong = text.length > maxRenderableStringLength;
    title = tooLong ? undefined : text;
    content = tooLong ? widget(ExpandableTextPropertyValue, {text}) : renderTrustedType(description, className);
  } else if (isFunction) {
    content = valueElementForFunctionDescription(description);
  } else if (description.length > maxRenderableStringLength) {
    title = description;
    content = widget(ExpandableTextPropertyValue, {text: description});
  } else {
    title = description;
    const hasPreview = value.preview && showPreview;
    const previewContent = hasPreview ?
        new RemoteObjectPreviewFormatter().renderObjectPreview(value.preview, includeNullOrUndefined) :
        description;
    content = html`${previewContent}${isSyntheticProperty ? nothing : getMemoryIcon(value, variableName)}`;
  }

  if (wasThrown) {
    return html`<span ${valueRef ? ref(valueRef) : nothing} class="error value">${
        uiI18n.getFormatLocalizedStringTemplate(str_, UIStrings.exceptionS, {
          PH1: html`<span
        class=${classes}
        title=${ifDefined(title)}
        @click=${isNode ? onNodeClick : nothing}
        @mousemove=${isNode ? onNodeMouseMove : nothing}
        @mouseleave=${isNode ? onNodeMouseLeave : nothing}>${content}</span>`,
        })}</span>`;
  }
  return html`<span
      ${valueRef ? ref(valueRef) : nothing}
      class=${classes}
      title=${ifDefined(title)}
      @click=${isNode ? onNodeClick : nothing}
      @mousemove=${isNode ? onNodeMouseMove : nothing}
      @mouseleave=${isNode ? onNodeMouseLeave : nothing}>${content}</span>`;
}

export function defaultObjectPresentation(objectOrTree: SDK.RemoteObject.RemoteObject|ObjectTree,
                                          linkifier?: Components.Linkifier.Linkifier, skipProto?: boolean,
                                          readOnly?: boolean, extraClasses?: Record<string, boolean>): LitTemplate {
  const objectTree = objectOrTree instanceof ObjectTree ? objectOrTree : new ObjectTree(objectOrTree, {
    readOnly: Boolean(readOnly),
    propertiesMode: ObjectPropertiesMode.OWN_AND_INTERNAL_AND_INHERITED,
  });
  const object = objectTree.object;
  const title = html`<span class=${classMap({
    'source-code': true,
    ...(!object.hasChildren ? extraClasses : undefined),
  })}><style>@scope to (devtools-widget > *) { ${objectValueStyles} }</style>${
      renderPropertyValue(object, /* wasThrown= */ false, /* showPreview= */ true)}</span>`;
  if (!object.hasChildren) {
    return title;
  }
  return html`<devtools-widget class=${classMap(extraClasses ?? {})} ${
      widget(
          ObjectPropertiesSectionWidget,
          {objectTree, title, linkifier, skipProto: Boolean(skipProto), showOverflow: !readOnly})}></devtools-widget>`;
}

/**
 * Number of initially visible children in an ObjectPropertyTreeElement.
 * Remaining children are shown as soon as requested via a show more properties button.
 **/
const InitialVisibleChildrenLimit = 200;

export interface ObjectPropertyViewInput {
  editable: boolean;
  startEditing(): unknown;
  invokeGetter(getter: SDK.RemoteObject.RemoteObject): unknown;
  onAutoComplete(expression: string, filter: string, force: boolean): unknown;
  linkifier: Components.Linkifier.Linkifier|undefined;
  completions: string[];
  expanded: boolean;
  editing: boolean;
  editingEnded(): unknown;
  editingCommitted(detail: string): unknown;
  node: ObjectTreeNode;
  search?: UI.TreeOutline.TreeSearch<ObjectTreeNodeBase>;
}
type ObjectPropertyView = (input: ObjectPropertyViewInput, output: undefined, target: HTMLElement) => void;
const completionsIds = new WeakMap<HTMLElement, string>();
let nextCompletionsId = 0;

function getCompletionsId(target: HTMLElement): string {
  let id = completionsIds.get(target);
  if (!id) {
    id = `completions-${++nextCompletionsId}`;
    completionsIds.set(target, id);
  }
  return id;
}

export const OBJECT_PROPERTY_DEFAULT_VIEW: ObjectPropertyView = (input, _output, target) => {
  const {property} = input.node;
  const isInternalEntries = property.synthetic && input.node.name === '[[Entries]]';
  const completionsId = input.editing ? getCompletionsId(target) : undefined;
  const onAutoComplete = async(e: UI.TextPrompt.TextPromptElement.BeforeAutoCompleteEvent): Promise<void> => {
    if (!(e.target instanceof UI.TextPrompt.TextPromptElement)) {
      return;
    }
    input.onAutoComplete(e.detail.expression, e.detail.filter, e.detail.force);
  };
  const nameClasses = classMap({
    name: true,
    'object-properties-section-dimmed': !property.enumerable,
    'own-property': property.isOwn,
    'synthetic-property': property.synthetic,
  });
  const quotedName =
      /^\s|\s$|^$|\n/.test(property.name) ? `"${property.name.replace(/\n/g, '\u21B5')}"` : property.name;
  const isExpandable = !isInternalEntries && property.value && !property.wasThrown && property.value.hasChildren &&
      !property.value.customPreview() && property.value.subtype !== 'node' && property.value.type !== 'function' &&
      (property.value.type !== 'object' || property.value.preview);

  const search = input.search;
  const entries = search?.getResults(input.node) as ObjectPropertySearchResult[] | undefined;
  const currentMatch = search?.currentMatch() as ObjectPropertySearchResult | undefined;
  const isCurrentNode = currentMatch?.node === input.node;
  const nameCurrent = (isCurrentNode && currentMatch?.matchType === 'name') ? currentMatch.range.cssValue() : '';
  const valueCurrent = (isCurrentNode && currentMatch?.matchType === 'value') ? currentMatch.range.cssValue() : '';

  const nameRanges =
      (entries ?? []).filter(e => e !== currentMatch && e.matchType === 'name').map(e => e.range.cssValue()).join(' ');
  const valueRanges =
      (entries ?? []).filter(e => e !== currentMatch && e.matchType === 'value').map(e => e.range.cssValue()).join(' ');
  const value = (): LitTemplate => {
    if (isInternalEntries) {
      return html`<span class=value></span>`;
    }
    if (property.value) {
      const showPreview = property.name !== '[[Prototype]]';
      return renderPropertyValue(property.value, property.wasThrown, showPreview, input.linkifier, property.synthetic,
                                 input.node.path /* variableName */, input.node.includeNullOrUndefinedValues,
                                 /* useCustomPreview */ true);
    }
    if (property.getter) {
      const getter = property.getter;
      const invokeGetter = (event: Event): void => {
        event.consume();
        input.invokeGetter(getter);
      };
      return html`<span><span
        class=object-value-calculate-value-button
        title=${i18nString(UIStrings.invokePropertyGetter)}
        @click=${invokeGetter}
        >${i18nString(UIStrings.dots)}</span></span>`;
    }
    return html`<span
        class=object-value-unavailable
        title=${i18nString(UIStrings.valueNotAccessibleToTheDebugger)}>${
        i18nString(UIStrings.valueUnavailable)}</span>`;
  };

  const onActivate = (event: MouseEvent|KeyboardEvent): void => {
    if (event instanceof KeyboardEvent && !Platform.KeyboardUtilities.isEnterOrSpaceKey(event)) {
      return;
    }
    event.consume(true);
    if (input.editable && property.value && !property.value.customPreview() && (property.writable || property.setter)) {
      input.startEditing();
    }
  };

  // clang-format off
  render(
        html`<span class=name-and-value><span
          class=${nameClasses}
          title=${input.node.path}><devtools-highlight ranges=${nameRanges} current-range=${nameCurrent}>${property.private ?
            html`<span class="private-property-hash">${property.name[0]}</span>${
            property.name.substring(1)}` : quotedName}</devtools-highlight></span>${
              isInternalEntries ? nothing :
              html`<span class='separator'>: </span><devtools-prompt
                @commit=${(e: UI.TextPrompt.TextPromptElement.CommitEvent) => input.editingCommitted(e.detail)}
                @cancel=${() => input.editingEnded()}
                @beforeautocomplete=${onAutoComplete}
                @dblclick=${onActivate}
                @keydown=${onActivate}
                completions=${ifDefined(completionsId)}
                placeholder=${i18nString(UIStrings.stringIsTooLargeToEdit)}
                ?editing=${input.editing}>
                  <devtools-highlight ranges=${valueRanges} current-range=${valueCurrent}>${
                    input.expanded && isExpandable && property.value ?
                    html`<span
                      class="value object-value-${property.value.subtype || property.value.type}"
                      title=${ifDefined(property.value.description)}>${
                        property.value.description === 'Object' ? '' :
                          Platform.StringUtilities.trimMiddle(property.value.description ?? '',
                                                              maxRenderableStringLength)}${
                      property.synthetic ? nothing :
                        getMemoryIcon(property.value)}</span>` :
                    value()
                  }</devtools-highlight>
                  ${completionsId ?
                    html`<datalist id=${completionsId}>${
                      repeat(input.completions, c => html`<option>${c}</option>`)}</datalist>` :
                    nothing}
                </devtools-prompt></span>`}</span>`,
          target);
  // clang-format on
};

export class ObjectPropertyWidget extends UI.Widget.Widget {
  #property?: ObjectTreeNode;
  #completions: string[] = [];
  #editing = false;
  readonly #view: ObjectPropertyView;
  #expanded = false;
  #linkifier: Components.Linkifier.Linkifier|undefined;
  #editable = false;
  #search?: UI.TreeOutline.TreeSearch<ObjectTreeNodeBase>;

  constructor(target?: HTMLElement, view: ObjectPropertyView = OBJECT_PROPERTY_DEFAULT_VIEW) {
    super(target);
    this.#view = view;
  }

  get property(): ObjectTreeNode|undefined {
    return this.#property;
  }

  set property(property: ObjectTreeNode) {
    if (property === this.#property) {
      return;
    }
    this.#removePropertyListeners();
    this.#property = property;
    this.#search = property.search;
    if (this.isShowing()) {
      this.#addPropertyListeners();
    }
    this.requestUpdate();
  }

  #addPropertyListeners(): void {
    this.#property?.addEventListener(ObjectTreeNodeBase.Events.VALUE_CHANGED, this.requestUpdate, this);
    this.#property?.addEventListener(ObjectTreeNodeBase.Events.CHILDREN_CHANGED, this.requestUpdate, this);
    this.#property?.addEventListener(ObjectTreeNodeBase.Events.FILTER_CHANGED, this.requestUpdate, this);
    this.#search?.addEventListener(UI.TreeOutline.TreeSearch.Events.SEARCH_CHANGED, this.requestUpdate, this);
  }

  #removePropertyListeners(): void {
    this.#property?.removeEventListener(ObjectTreeNodeBase.Events.VALUE_CHANGED, this.requestUpdate, this);
    this.#property?.removeEventListener(ObjectTreeNodeBase.Events.CHILDREN_CHANGED, this.requestUpdate, this);
    this.#property?.removeEventListener(ObjectTreeNodeBase.Events.FILTER_CHANGED, this.requestUpdate, this);
    this.#search?.removeEventListener(UI.TreeOutline.TreeSearch.Events.SEARCH_CHANGED, this.requestUpdate, this);
  }

  override willHide(): void {
    super.willHide();
    this.#removePropertyListeners();
  }

  override onDetach(): void {
    this.#removePropertyListeners();
  }

  override wasShown(): void {
    super.wasShown();
    this.#removePropertyListeners();
    this.#addPropertyListeners();
    this.requestUpdate();
  }

  get expanded(): boolean {
    return this.#expanded;
  }

  set expanded(expanded: boolean) {
    this.#expanded = expanded;
    this.requestUpdate();
  }

  get linkifier(): Components.Linkifier.Linkifier|undefined {
    return this.#linkifier;
  }

  set linkifier(linkifier: Components.Linkifier.Linkifier|undefined) {
    this.#linkifier = linkifier;
    this.requestUpdate();
  }

  get editable(): boolean {
    return this.#editable;
  }

  set editable(val: boolean) {
    this.#editable = val;
    this.requestUpdate();
  }

  override performUpdate(): void {
    if (!this.#property) {
      return;
    }
    const input: ObjectPropertyViewInput = {
      editable: this.#editable,
      expanded: this.#expanded,
      editing: this.#editing,
      editingEnded: this.#editingEnded.bind(this),
      editingCommitted: this.#editingCommitted.bind(this),
      node: this.#property,
      linkifier: this.#linkifier,
      completions: this.#editing ? this.#completions : [],
      onAutoComplete: this.#updateCompletions.bind(this),
      invokeGetter: this.#invokeGetter.bind(this),
      startEditing: this.startEditing.bind(this),
      search: this.#search,
    };
    this.#view(input, undefined, this.element);
  }

  async #updateCompletions(expression: string, filter: string, force: boolean): Promise<void> {
    const suggestions = await TextEditor.JavaScript.completeInContext(expression, filter, force);
    this.#completions = suggestions.map(v => v.text);
    this.requestUpdate();
  }

  get editing(): boolean {
    return this.#editing;
  }

  startEditing(): void {
    this.#editing = true;
    this.requestUpdate();
  }

  #editingEnded(): void {
    this.#completions = [];
    this.#editing = false;
    this.requestUpdate();
  }

  async #editingCommitted(newContent: string): Promise<void> {
    this.#editingEnded();
    await this.#property?.setValue(newContent);
  }

  #invokeGetter(getter: SDK.RemoteObject.RemoteObject): void {
    void this.#property?.invokeGetter(getter);
  }
}

interface ExpandableTextViewInput {
  copyText: () => void;
  expandText: () => void;
  expanded: boolean;
  maxLength: number;
  byteCount: number;
  text: string;
}
type ExpandableTextView = (input: ExpandableTextViewInput, output: undefined, target: HTMLElement) => void;
const EXPANDABLE_TEXT_DEFAULT_VIEW: ExpandableTextView = (input, output, target) => {
  const totalBytesText = i18n.ByteUtilities.bytesToString(input.byteCount);
  const canExpand = input.text.length < ExpandableTextPropertyValue.MAX_DISPLAYABLE_TEXT_LENGTH;
  const croppedText = input.text.slice(0, input.maxLength);

  render(
      // clang-format off
        html`<span title=${croppedText + '…'}>
               ${input.expanded ? input.text : croppedText}
               <button
                 ?hidden=${input.expanded}
                 @click=${canExpand ? input.expandText : undefined}
                 jslog=${ifDefined(canExpand ? VisualLogging.action('expand').track({click: true}) : undefined)}
                 class=${canExpand ? 'expandable-inline-button' : 'undisplayable-text'}
                 data-text=${canExpand ? i18nString(UIStrings.showMoreS, {PH1: totalBytesText}) :
                                           i18nString(UIStrings.longTextWasTruncatedS, {PH1: totalBytesText})}
                 ></button>
               <button
                 class=expandable-inline-button
                 @click=${input.copyText}
                 data-text=${i18nString(UIStrings.copy)}
                 jslog=${VisualLogging.action('copy').track({click: true})}
                 ></button>
              </span>`,
      // clang-format on
      target, {container: {classes: ['expandable-text-property-value']}});
};

export class ExpandableTextPropertyValue extends UI.Widget.Widget {
  static readonly MAX_DISPLAYABLE_TEXT_LENGTH = 10000000;
  static readonly EXPANDABLE_MAX_LENGTH = 50;
  #text = '';
  #byteCount = 0;
  #expanded = false;
  #maxLength = ExpandableTextPropertyValue.EXPANDABLE_MAX_LENGTH;
  readonly #view: ExpandableTextView;

  constructor(target?: HTMLElement, view: ExpandableTextView = EXPANDABLE_TEXT_DEFAULT_VIEW) {
    super(target);
    this.#view = view;
  }

  set text(text: string) {
    this.#text = text;
    this.#byteCount = Platform.StringUtilities.countWtf8Bytes(text);
    this.requestUpdate();
  }

  set maxLength(maxLength: number) {
    this.#maxLength = maxLength;
    this.requestUpdate();
  }

  #copyText = (): void => {
    Host.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(this.#text);
  };

  #expandText = (): void => {
    if (!this.#expanded) {
      this.#expanded = true;
      this.requestUpdate();
    }
  };

  appendApplicableItems(contextMenu: UI.ContextMenu.ContextMenu): void {
    const totalBytesText = i18n.ByteUtilities.bytesToString(this.#byteCount);
    const canExpand = this.#text.length < ExpandableTextPropertyValue.MAX_DISPLAYABLE_TEXT_LENGTH;
    if (canExpand && !this.#expanded) {
      contextMenu.clipboardSection().appendItem(i18nString(UIStrings.showMoreS, {PH1: totalBytesText}),
                                                this.#expandText, {jslogContext: 'show-more'});
    }
    contextMenu.clipboardSection().appendItem(i18nString(UIStrings.copy), this.#copyText, {jslogContext: 'copy'});
  }

  override performUpdate(): void {
    const input: ExpandableTextViewInput = {
      copyText: this.#copyText,
      expandText: this.#expandText,
      expanded: this.#expanded,
      byteCount: this.#byteCount,
      maxLength: this.#maxLength,
      text: this.#text,
    };
    this.#view(input, undefined, this.contentElement);
  }
}

UI.ContextMenu.registerProvider({
  contextTypes() {
    return [ObjectTreeNodeBase];
  },
  async loadProvider() {
    return {
      appendApplicableItems(event: Event, contextMenu: UI.ContextMenu.ContextMenu): void {
        const widgetElement = (event.target as Element | null)?.closest('.expandable-text-property-value');
        const widget = widgetElement && UI.Widget.Widget.get(widgetElement);
        if (widget instanceof ExpandableTextPropertyValue) {
          widget.appendApplicableItems(contextMenu);
        }
      },
    };
  },
});

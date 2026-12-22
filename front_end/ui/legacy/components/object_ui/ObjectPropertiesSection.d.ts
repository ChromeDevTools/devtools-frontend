import '../../../components/highlighting/highlighting.js';
import '../../../kit/kit.js';
import * as Common from '../../../../core/common/common.js';
import * as SDK from '../../../../core/sdk/sdk.js';
import * as TextUtils from '../../../../core/text_utils/text_utils.js';
import type * as Protocol from '../../../../generated/protocol.js';
import { type DirectiveResult, type LitTemplate, type TemplateResult } from '../../../lit/lit.js';
import * as UI from '../../legacy.js';
import type * as Components from '../utils/utils.js';
import objectPropertiesSectionStyles from './objectPropertiesSection.css.js';
import objectValueStyles from './objectValue.css.js';
export { objectPropertiesSectionStyles, objectValueStyles };
export interface ObjectPropertySearchResult extends UI.TreeOutline.TreeSearchResult<ObjectTreeNodeBase> {
    matchType: 'name' | 'value';
    range: TextUtils.TextRange.SourceRange;
}
export declare const EXPANDABLE_MAX_DEPTH = 100;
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
export declare class ObjectTreeExpansionTracker {
    #private;
    clear(): void;
    apply(node: ObjectTree): Promise<void>;
    collapse(node: ObjectTreeNodeBase): void;
    expand(node: ObjectTreeNodeBase): void;
}
export declare abstract class ObjectTreeNodeBase extends Common.ObjectWrapper.ObjectWrapper<ObjectTreeNodeBase.EventTypes> {
    #private;
    readonly parent: ObjectTreeNodeBase | undefined;
    protected readonly options: ObjectTreeOptions;
    protected filter: {
        includeNullOrUndefinedValues: boolean;
        regex: RegExp | null;
    } | null;
    protected extraProperties: ObjectTreeNode[];
    constructor(parent: ObjectTreeNodeBase | undefined, options: ObjectTreeOptions);
    get isWasm(): boolean;
    get expanded(): boolean;
    set expanded(val: boolean);
    get readOnly(): boolean;
    get propertiesMode(): ObjectPropertiesMode;
    get search(): UI.TreeOutline.TreeSearch<ObjectTreeNodeBase> | undefined;
    get includeNullOrUndefinedValues(): boolean;
    get hasActiveRegexFilter(): boolean;
    set includeNullOrUndefinedValues(value: boolean);
    get canExpandRecursively(): boolean;
    get sortPropertiesAlphabetically(): boolean;
    set sortPropertiesAlphabetically(value: boolean);
    treeNodeChildren(): Generator<ObjectTreeNodeBase>;
    expandRecursively(maxDepth?: number): Promise<void>;
    collapseRecursively(): void;
    setFilter(filter: {
        includeNullOrUndefinedValues: boolean;
        regex: RegExp | null;
    } | null): void;
    abstract get object(): SDK.RemoteObject.RemoteObject | undefined;
    removeChildren(): void;
    match(_regex: RegExp): ObjectPropertySearchResult[];
    removeChild(child: ObjectTreeNodeBase): void;
    protected selfOrParentIfInternal(): ObjectTreeNodeBase;
    get children(): NodeChildren | undefined;
    populateChildrenIfNeeded(): Promise<NodeChildren>;
    protected populateChildrenIfNeededImpl(): Promise<NodeChildren>;
    get hasChildren(): boolean;
    get arrayLength(): number;
    setPropertyValue(name: string | Protocol.Runtime.CallArgument, value: string): Promise<string | undefined>;
    addExtraProperties(...properties: SDK.RemoteObject.RemoteObjectProperty[]): void;
    static getGettersAndSetters(properties: ObjectTreeNode[], options: ObjectTreeOptions): ObjectTreeNode[];
}
export declare namespace ObjectTreeNodeBase {
    const enum Events {
        VALUE_CHANGED = "value-changed",
        CHILDREN_CHANGED = "children-changed",
        FILTER_CHANGED = "filter-changed",
        EXPANDED_CHANGED = "expanded-changed",
        NODE_EXPANDED = "node-expanded"
    }
    interface EventTypes {
        [Events.VALUE_CHANGED]: void;
        [Events.CHILDREN_CHANGED]: void;
        [Events.FILTER_CHANGED]: void;
        [Events.EXPANDED_CHANGED]: boolean;
        [Events.NODE_EXPANDED]: ObjectTreeNodeBase;
    }
}
export declare class ObjectTree extends ObjectTreeNodeBase {
    #private;
    constructor(object: SDK.RemoteObject.RemoteObject, options: ObjectTreeOptions);
    get object(): SDK.RemoteObject.RemoteObject;
}
export declare const AUTO_EXPAND_ROW_BUDGET = 30;
export declare const AUTO_EXPAND_MAX_DEPTH = 4;
export declare const MAX_SEARCH_NODES = 10000;
export declare const INLINE_FILTER_KEY_THRESHOLD = 15;
/**
 * Returns true only for plain JS Objects and Arrays whose own data properties
 * can be inspected via Runtime.getProperties without running proxy traps,
 * custom formatters, or exotic host-object behavior.
 */
export declare function isPlainObjectOrArray(object: SDK.RemoteObject.RemoteObject | undefined): boolean;
export interface AutoExpandOptions {
    rowBudget?: number;
    maxDepth?: number;
    singleOwnDataPropertyOnly?: boolean;
    isCanceled?: () => boolean;
}
export declare function autoExpandObjectTree(root: ObjectTreeNodeBase, options?: AutoExpandOptions): Promise<boolean>;
export interface SearchObjectTreeOptions {
    jumpBackwards?: boolean;
    maxNodes?: number;
    isCanceled?: () => boolean;
}
export declare function searchObjectTree(root: ObjectTree, search: UI.TreeOutline.TreeSearch<ObjectTreeNodeBase>, searchConfig: UI.SearchableView.SearchConfig, options?: SearchObjectTreeOptions): Promise<boolean>;
export declare function revealObjectTreeNode(node: ObjectTreeNodeBase): void;
interface ArrayGroupRange {
    fromIndex: number;
    toIndex: number;
    count: number;
}
declare class ArrayGroupTreeNode extends ObjectTreeNodeBase {
    #private;
    constructor(object: SDK.RemoteObject.RemoteObject, range: ArrayGroupRange, parent: ObjectTreeNodeBase, options: ObjectTreeOptions);
    populateChildrenIfNeededImpl(): Promise<NodeChildren>;
    get singular(): boolean;
    get range(): ArrayGroupRange;
    get object(): SDK.RemoteObject.RemoteObject;
}
export declare class ObjectTreeNode extends ObjectTreeNodeBase {
    #private;
    readonly property: SDK.RemoteObject.RemoteObjectProperty;
    constructor(property: SDK.RemoteObject.RemoteObjectProperty, parent: ObjectTreeNodeBase | undefined, options: ObjectTreeOptions);
    get showAllChildren(): boolean;
    set showAllChildren(value: boolean);
    get object(): SDK.RemoteObject.RemoteObject | undefined;
    get isFiltered(): boolean;
    get canExpandRecursively(): boolean;
    get name(): string;
    get path(): string;
    selfOrParentIfInternal(): ObjectTreeNodeBase;
    setValue(expression: string): Promise<void>;
    invokeGetter(getter: SDK.RemoteObject.RemoteObject): Promise<void>;
    match(regex: RegExp): ObjectPropertySearchResult[];
}
export declare function compareProperties(propertyA: ObjectTreeNode | SDK.RemoteObject.RemoteObjectProperty, propertyB: ObjectTreeNode | SDK.RemoteObject.RemoteObjectProperty, sortPropertiesAlphabetically?: boolean): number;
export declare function valueElementForFunctionDescription(description?: string, includePreview?: boolean, defaultName?: string, details?: SDK.DebuggerModel.FunctionDetails | null, linkify?: boolean): LitTemplate;
export declare function getMemoryIcon(object: SDK.RemoteObject.RemoteObject, expression?: string): LitTemplate;
export type ObjectPropertiesSectionTitle = Element | TemplateResult | ((options: {
    filterChanged: boolean;
    includeNullOrUndefinedValues: boolean;
}) => Element | TemplateResult);
export declare class ObjectPropertiesSectionWidget extends UI.Widget.Widget {
    #private;
    onTreeResized?: (element: HTMLElement) => void;
    constructor(element?: HTMLElement, view?: ObjectPropertiesSectionView);
    get root(): SDK.RemoteObject.RemoteObject | undefined;
    set root(val: SDK.RemoteObject.RemoteObject);
    get objectTree(): ObjectTree | undefined;
    set objectTree(val: ObjectTree | undefined);
    get title(): ObjectPropertiesSectionTitle | undefined;
    set title(val: ObjectPropertiesSectionTitle | undefined);
    get skipProto(): boolean;
    set skipProto(val: boolean);
    get linkifier(): Components.Linkifier.Linkifier | undefined;
    set linkifier(val: Components.Linkifier.Linkifier);
    get showOverflow(): boolean;
    set showOverflow(val: boolean);
    get autoExpandSingleChildChain(): boolean;
    set autoExpandSingleChildChain(val: boolean);
    get enableInlineFilter(): boolean;
    set enableInlineFilter(val: boolean);
    onExpand: (expanded: boolean, recursively?: boolean) => void;
    performUpdate(): void;
    onDetach(): void;
    wasShown(): void;
    willHide(): void;
    private onRootItemContextMenu;
}
export declare const enum ObjectPropertiesMode {
    ALL = 0,// All properties, including prototype properties
    OWN_AND_INTERNAL_AND_INHERITED = 1
}
export interface ContextMenuHandlers {
    expandRecursively: (node: ObjectTreeNodeBase) => void;
    collapseChildren: (node: ObjectTreeNodeBase) => void;
    sortPropertiesAlphabetically: (node: ObjectTreeNodeBase) => void;
    onShowAllToggled: (node: ObjectTreeNodeBase) => void;
}
export declare function populateObjectTreeContextMenu(contextMenu: UI.ContextMenu.ContextMenu, objectOrProperty: ObjectTree | ObjectTreeNode, handlers: ContextMenuHandlers): void;
interface ObjectPropertiesFilterViewInput {
    query: string;
    onQueryChanged: (query: string) => void;
}
type ObjectPropertiesFilterView = (input: ObjectPropertiesFilterViewInput, output: undefined, target: HTMLElement) => void;
export declare class ObjectPropertiesFilterWidget extends UI.Widget.Widget {
    #private;
    constructor(element?: HTMLElement, view?: ObjectPropertiesFilterView);
    get objectTree(): ObjectTree | undefined;
    set objectTree(val: ObjectTree | undefined);
    wasShown(): void;
    willHide(): void;
    onDetach(): void;
    performUpdate(): void;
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
export declare class ObjectTreeWidget extends UI.Widget.Widget {
    #private;
    constructor(element?: HTMLElement, view?: ObjectTreeView);
    onExpand: (node: ObjectTreeNodeBase, expanded: boolean, recursively?: boolean) => void;
    expandRecursively: (node: ObjectTreeNodeBase) => void;
    collapseChildren: (node: ObjectTreeNodeBase) => void;
    sortPropertiesAlphabetically: (node: ObjectTreeNodeBase) => void;
    onShowAllToggled: (node: ObjectTreeNodeBase) => void;
    onShowAllProperties: (node: ObjectTreeNode) => void;
    get skipProto(): boolean;
    set skipProto(val: boolean);
    get skipGettersAndSetters(): boolean;
    set skipGettersAndSetters(val: boolean);
    get showInlineFilter(): boolean;
    set showInlineFilter(val: boolean);
    get objectTree(): ObjectTree | undefined;
    set objectTree(val: ObjectTree);
    get linkifier(): Components.Linkifier.Linkifier | undefined;
    set linkifier(val: Components.Linkifier.Linkifier);
    get emptyPlaceholder(): LitTemplate | undefined;
    set emptyPlaceholder(val: LitTemplate);
    get renderAsSubtree(): boolean;
    set renderAsSubtree(val: boolean);
    performUpdate(): Promise<void>;
    willHide(): void;
    onDetach(): void;
    wasShown(): void;
}
export declare function renderObjectTree(objectTree: ObjectTree, linkifier?: Components.Linkifier.Linkifier, emptyPlaceholder?: LitTemplate): LitTemplate | DirectiveResult;
interface ObjectPropertiesSectionViewInput {
    objectTree: ObjectTree;
    title?: Element | TemplateResult;
    linkifier?: Components.Linkifier.Linkifier;
    skipProto: boolean;
    showOverflow: boolean;
    enableInlineFilter?: boolean;
    onRootItemContextMenu: (menu: UI.ContextMenu.ContextMenu) => void;
    onExpand: (expanded: boolean, recursively?: boolean) => void;
}
type ObjectPropertiesSectionView = (input: ObjectPropertiesSectionViewInput, output: undefined, target: HTMLElement) => void;
export declare const OBJECT_PROPERTIES_SECTION_DEFAULT_VIEW: ObjectPropertiesSectionView;
export declare function renderPropertyName(name: string | null, isPrivate?: boolean, title?: string): TemplateResult;
export declare function formatObjectAsFunction(func: SDK.RemoteObject.RemoteObject, linkify: boolean, includePreview?: boolean): Promise<LitTemplate>;
export declare function renderPropertyValue(value: SDK.RemoteObject.RemoteObject, wasThrown: boolean, showPreview: boolean, linkifier?: Components.Linkifier.Linkifier, isSyntheticProperty?: boolean, variableName?: string, includeNullOrUndefined?: boolean, useCustomPreview?: boolean, valueRef?: (element: Element | undefined) => void): LitTemplate;
export declare function defaultObjectPresentation(objectOrTree: SDK.RemoteObject.RemoteObject | ObjectTree, linkifier?: Components.Linkifier.Linkifier, skipProto?: boolean, readOnly?: boolean, extraClasses?: Record<string, boolean>): LitTemplate;
export interface ObjectPropertyViewInput {
    editable: boolean;
    startEditing(): unknown;
    invokeGetter(getter: SDK.RemoteObject.RemoteObject): unknown;
    onAutoComplete(expression: string, filter: string, force: boolean): unknown;
    linkifier: Components.Linkifier.Linkifier | undefined;
    completions: string[];
    expanded: boolean;
    editing: boolean;
    editingEnded(): unknown;
    editingCommitted(detail: string): unknown;
    node: ObjectTreeNode;
    search?: UI.TreeOutline.TreeSearch<ObjectTreeNodeBase>;
}
type ObjectPropertyView = (input: ObjectPropertyViewInput, output: undefined, target: HTMLElement) => void;
export declare const OBJECT_PROPERTY_DEFAULT_VIEW: ObjectPropertyView;
export declare class ObjectPropertyWidget extends UI.Widget.Widget {
    #private;
    constructor(target?: HTMLElement, view?: ObjectPropertyView);
    get property(): ObjectTreeNode | undefined;
    set property(property: ObjectTreeNode);
    willHide(): void;
    onDetach(): void;
    wasShown(): void;
    get expanded(): boolean;
    set expanded(expanded: boolean);
    get linkifier(): Components.Linkifier.Linkifier | undefined;
    set linkifier(linkifier: Components.Linkifier.Linkifier | undefined);
    get editable(): boolean;
    set editable(val: boolean);
    performUpdate(): void;
    get editing(): boolean;
    startEditing(): void;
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
export declare class ExpandableTextPropertyValue extends UI.Widget.Widget {
    #private;
    static readonly MAX_DISPLAYABLE_TEXT_LENGTH = 10000000;
    static readonly EXPANDABLE_MAX_LENGTH = 50;
    constructor(target?: HTMLElement, view?: ExpandableTextView);
    set text(text: string);
    set maxLength(maxLength: number);
    appendApplicableItems(contextMenu: UI.ContextMenu.ContextMenu): void;
    performUpdate(): void;
}

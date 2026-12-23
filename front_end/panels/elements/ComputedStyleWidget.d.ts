import '../../ui/legacy/components/inline_editor/inline_editor.js';
import '../../ui/legacy/legacy.js';
import * as Common from '../../core/common/common.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as ComputedStyleModule from '../../models/computed_style/computed_style.js';
import * as UI from '../../ui/legacy/legacy.js';
import { type TemplateResult } from '../../ui/lit/lit.js';
import { type Category } from './PropertyNameCategories.js';
export type ComputedStyleData = {
    tag: 'property';
    propertyName: string;
    propertyValue: string;
    inherited: boolean;
    category?: Category;
} | {
    tag: 'traceElement';
    property: SDK.CSSProperty.CSSProperty;
    rule: SDK.CSSRule.CSSRule | null;
} | {
    tag: 'category';
    name: string;
};
export interface ComputedStyleTreeNode {
    id: string;
    treeNodeData: ComputedStyleData;
    jslogContext?: string;
    children?: ComputedStyleTreeNode[];
}
export interface ComputedStyleTreeData {
    tree: ComputedStyleTreeNode[];
    renderNode: (node: ComputedStyleTreeNode) => TemplateResult;
}
export interface ComputedStyleWidgetInput {
    treeData: ComputedStyleTreeData;
    expandedNodeIds: ReadonlySet<string>;
    collapsedCategoryIds: ReadonlySet<string>;
    onToggleExpand: (nodeId: string, expanded: boolean, isCategory: boolean) => void;
    isNarrow: boolean;
    hasMatches: boolean;
    showInheritedComputedStylePropertiesSetting: Common.Settings.Setting<boolean>;
    groupComputedStylesSetting: Common.Settings.Setting<boolean>;
    onFilterChanged: (filterText: string) => void;
    filterText: string;
    filterIsRegex: boolean;
    onRegexToggled: (isRegex: boolean) => void;
    includeToolbar: boolean;
}
export type View = (input: ComputedStyleWidgetInput, output: undefined, target: HTMLElement) => void;
export declare const DEFAULT_VIEW: View;
export declare class ComputedStyleWidget extends UI.Widget.VBox {
    #private;
    private readonly linkifier;
    private readonly imagePreviewPopover;
    constructor(element?: HTMLElement, view?: View);
    wasShown(): void;
    willHide(): void;
    onResize(): void;
    get enableNarrowViewResizing(): boolean;
    set enableNarrowViewResizing(enable: boolean);
    get filterText(): RegExp | string;
    get filterIsRegex(): boolean;
    set filterText(newFilter: RegExp | string);
    set filterIsRegex(isRegex: boolean);
    set onFilterTextChanged(callback: ((filterText: string, isRegex: boolean) => void) | undefined);
    get allowUserControl(): boolean;
    set allowUserControl(inc: boolean);
    get nodeStyle(): ComputedStyleModule.ComputedStyleModel.ComputedStyle | null;
    set nodeStyle(nodeStyle: ComputedStyleModule.ComputedStyleModel.ComputedStyle | null);
    get matchedStyles(): SDK.CSSMatchedStyles.CSSMatchedStyles | null;
    set matchedStyles(matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles | null);
    set propertyTraces(propertyTraces: Map<string, SDK.CSSProperty.CSSProperty[]> | null);
    performUpdate(): void;
    private buildTraceNode;
    private createTreeNodeRenderer;
    private buildTreeNode;
    private handleContextMenuEvent;
    filterComputedStyles(regex: RegExp | null, filterText?: string): Promise<void>;
    private nodeFilter;
}

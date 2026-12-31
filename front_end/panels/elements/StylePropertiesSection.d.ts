import '../../ui/components/tooltips/tooltips.js';
import '../../ui/kit/kit.js';
import '../../ui/legacy/legacy.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as TextUtils from '../../core/text_utils/text_utils.js';
import * as Protocol from '../../generated/protocol.js';
import * as Tooltips from '../../ui/components/tooltips/tooltips.js';
import * as Components from '../../ui/legacy/components/utils/utils.js';
import * as UI from '../../ui/legacy/legacy.js';
import { type LitTemplate } from '../../ui/lit/lit.js';
import * as ElementsComponents from './components/components.js';
import { type Context, type StylePropertyData, StylePropertyTreeElement } from './StylePropertyTreeElement.js';
import type { StylesContainer } from './StylesContainer.js';
/**
 * Returns whether a Styles pane filter regex matches a formatted CSS `@layer`
 * name, or the `@layer <name>` form when the pattern includes `@`.
 */
export declare function matchesLayerFilter(layerName: string, regex: RegExp): boolean;
export interface ActiveAiSuggestionProperty {
    name: string;
    value: string;
}
export interface ActiveAiSuggestion {
    text: string;
    properties: ActiveAiSuggestionProperty[];
    cursorPosition: number;
    clearCachedRequest?: () => void;
    cssProperty: SDK.CSSProperty.CSSProperty;
}
/**
 * An at-rule, such as `@media` or `@container`, that contains the rule that a
 * section shows.
 */
/**
 * A simple selector of a rule, or of the parent rule of a nested rule.
 */
export interface SelectorData {
    text: string;
    matches: boolean;
    filterMatch: boolean;
    specificity?: Protocol.CSS.Specificity;
    tooltipId?: string;
}
export interface AncestorQuery {
    type: 'query';
    data: ElementsComponents.CSSQuery.CSSQueryData;
    styleQueryContext?: ElementsComponents.CSSQuery.StyleQueryContext;
}
/**
 * A parent style rule of a nested rule, which is shown with its selectors.
 */
export interface AncestorParentRule {
    type: 'parent-rule';
    selectors: SelectorData[];
    onMouseEnter: () => void;
}
/**
 * A parent style rule of a nested rule, which is shown with its nesting
 * selector text when the parent rule is not available.
 */
export interface AncestorNestingRule {
    type: 'nesting';
    text: string;
    onMouseEnter: () => void;
}
export type AncestorRule = AncestorQuery | AncestorParentRule | AncestorNestingRule;
/**
 * The container element of a container query, which is shown above the
 * ancestor rules.
 */
export interface QueryContainerItem {
    data: ElementsComponents.QueryContainer.QueryContainerData;
    onQueriedSizeRequested: (updateDetails: (details: SDK.CSSContainerQuery.ContainerQueriedSizeDetails) => void) => void;
}
export type SectionClickTarget = {
    type: 'header';
} | {
    type: 'after-property';
    propertyIndex: number;
} | {
    type: 'before-properties';
} | {
    type: 'empty-space';
};
export interface ViewInput {
    ariaLabel: string;
    navigable: boolean;
    editable: boolean;
    inactive: boolean;
    hovered: boolean;
    collapsible: boolean;
    collapsed: boolean;
    visible: boolean;
    blank: boolean;
    onKeyDown: (key: string, shiftKey: boolean, onSection: boolean) => boolean;
    onCopySelector: () => void;
    onCopyRule: () => void;
    onCopyAllDeclarations: () => void;
    onMouseDown: () => void;
    onSectionClick: (target: SectionClickTarget) => 'none' | 'consume' | 'consume-prevent-default';
    onMouseMove: (hasCtrlOrMeta: boolean, pageX: number, pageY: number) => void;
    onMouseLeave: () => void;
    ruleOrigin: LitTemplate;
    /** Changes when the ancestor rules are rebuilt, so that their widgets are recreated. */
    ancestorRulesKey: number;
    queryContainers: QueryContainerItem[];
    ancestorRules: AncestorRule[];
    indent: string;
    nestingLevel: number;
    hasHeaderText: boolean;
    hasRule: boolean;
    /** Whether the rule is a nested rule without a selector, whose header is shown in the ancestor rules. */
    isImplicitNestedRule: boolean;
    selectorClass: string;
    /** Changes when the selector stops being edited, so that the edited element is recreated. */
    selectorKey: number;
    selectorText: string;
    selectors: SelectorData[] | null;
    propertiesId: string;
    noAffect: boolean;
    showAllText: string | null;
    showNewRuleButton: boolean;
    onToggleCollapsed: () => void;
    onSelectorMouseEnter: () => void;
    onSelectorMouseLeave: () => void;
    onSelectorClick: (navigateSelectorIndex?: number) => boolean;
    onShowAll: () => void;
    onNewRule: () => void;
}
export interface ViewOutput {
    createPropertiesTreeOutline?: () => UI.TreeOutline.TreeOutlineInShadow;
}
export declare const DEFAULT_VIEW: (input: ViewInput, output: ViewOutput, target: HTMLElement) => void;
export type View = typeof DEFAULT_VIEW;
export interface FunctionConditionViewInput {
    condition: AncestorQuery | null;
    indent: string;
    nestingLevel: number;
}
/**
 * Renders a condition block of a `@function` rule, or the closing brace of
 * the block when `condition` is `null`, into a tree element of the section.
 */
export declare const FUNCTION_CONDITION_VIEW: (input: FunctionConditionViewInput, _output: undefined, target: HTMLElement) => void;
export type FunctionConditionView = typeof FUNCTION_CONDITION_VIEW;
export declare class StylePropertiesSection {
    #private;
    protected stylesContainer: StylesContainer;
    styleInternal: SDK.CSSStyleDeclaration.CSSStyleDeclaration;
    matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles;
    private computedStyles;
    private parentsComputedStyles;
    private computedStyleExtraFields;
    editable: boolean;
    private hoverTimer;
    private willCauseCancelEditing;
    private forceShowAll;
    private readonly originalPropertiesCount;
    element: HTMLDivElement;
    propertiesTreeOutline: UI.TreeOutline.TreeOutlineInShadow;
    private selectedSinceMouseDown;
    navigable: boolean | null | undefined;
    private hoverableSelectorsMode;
    protected customPopulateCallback: () => void;
    nestingLevel: number;
    nextEditorTriggerButtonIdx: number;
    private sectionIdx;
    readonly sectionTooltipIdFactory: Tooltips.Tooltip.IdFactory;
    private ghostStyleTreeElements;
    constructor(stylesContainer: StylesContainer, matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles, style: SDK.CSSStyleDeclaration.CSSStyleDeclaration, sectionIdx: number, computedStyles: Map<string, string> | null, parentsComputedStyles: Map<string, string> | null, computedStyleExtraFields: Protocol.CSS.ComputedStyleExtraFields | null, customHeaderText?: string, view?: View);
    protected get selectorElement(): HTMLElement;
    get showAllButton(): HTMLElement | undefined;
    protected selectorClassName(): string;
    protected isBlankSection(): boolean;
    setVisible(visible: boolean): void;
    protected setRuleOrigin(ruleOrigin: LitTemplate): void;
    protected setNoAffect(noAffect: boolean): void;
    setComputedStyles(computedStyles: Map<string, string> | null): void;
    setParentsComputedStyles(parentsComputedStyles: Map<string, string> | null): void;
    setComputedStyleExtraFields(computedStyleExtraFields: Protocol.CSS.ComputedStyleExtraFields | null): void;
    updateAuthoringHint(): void;
    setSectionIdx(sectionIdx: number): void;
    getSectionIdx(): number;
    setInactive(inactive: boolean): void;
    isInactive(): boolean;
    rebuildWithPayload(matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles, style: SDK.CSSStyleDeclaration.CSSStyleDeclaration, computedStyles: Map<string, string> | null, parentsComputedStyles: Map<string, string> | null, computedStyleExtraFields: Protocol.CSS.ComputedStyleExtraFields | null): void;
    inheritedNode(): SDK.DOMModel.DOMNode | null;
    treeScopeDistance(): number;
    static createRuleOriginNode(matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles, linkifier: Components.Linkifier.Linkifier, rule: SDK.CSSRule.CSSRule | null): LitTemplate;
    protected createRuleOriginNode(matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles, linkifier: Components.Linkifier.Linkifier, rule: SDK.CSSRule.CSSRule | null): LitTemplate;
    private static getRuleLocationFromCSSRule;
    static tryNavigateToRuleLocation(matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles, rule: SDK.CSSRule.CSSRule | null): void;
    protected static linkifyRuleLocation(cssModel: SDK.CSSModel.CSSModel, linkifier: Components.Linkifier.Linkifier, styleSheetHeader: SDK.CSSStyleSheetHeader.CSSStyleSheetHeader, ruleLocation: TextUtils.TextRange.TextRange): Node;
    private static getCSSSelectorLocation;
    private getFocused;
    private focusNext;
    /**
     * Moves focus between focusable elements inside this rule and returns true
     * when the key event was handled and should be consumed.
     */
    private ruleNavigation;
    private onKeyDown;
    private setSectionHovered;
    private onMouseLeave;
    private onMouseMove;
    style(): SDK.CSSStyleDeclaration.CSSStyleDeclaration;
    headerText(): string;
    private onMouseOutSelector;
    private onMouseEnterSelector;
    /**
     * Highlights the DOM node associated with this style section in the page overlay.
     * Use `selectorList` to highlight elements matching a specific parent/ancestor
     * rule or selector.
     *
     * @param mode Highlight mode (defaults to `'all'`).
     * @param selectorList Parent selector string to highlight.
     */
    highlight(mode: string | undefined, selectorList: string): void;
    firstSibling(): StylePropertiesSection | null;
    findCurrentOrNextVisible(willIterateForward: boolean, originalSection?: StylePropertiesSection): StylePropertiesSection | null;
    lastSibling(): StylePropertiesSection | null;
    nextSibling(): StylePropertiesSection | undefined;
    previousSibling(): StylePropertiesSection | undefined;
    set activeAiSuggestion(activeAiSuggestion: ActiveAiSuggestion | undefined);
    get activeAiSuggestion(): ActiveAiSuggestion | undefined;
    commitActiveAiSuggestion(): Promise<void>;
    styleSheetEdited(edit: SDK.CSSModel.Edit): void;
    protected createAncestorRules(rule: SDK.CSSRule.CSSStyleRule): void;
    protected createAtRuleAncestor(rule: SDK.CSSRule.CSSAtRule): void;
    protected maybeCreateAncestorRules(style: SDK.CSSStyleDeclaration.CSSStyleDeclaration): void;
    protected createMediaQuery(media: SDK.CSSMedia.CSSMedia): AncestorQuery | undefined;
    protected createContainerQuery(containerQuery: SDK.CSSContainerQuery.CSSContainerQuery, style?: SDK.CSSStyleDeclaration.CSSStyleDeclaration): AncestorQuery;
    protected createSupportsQuery(supports: SDK.CSSSupports.CSSSupports): AncestorQuery | undefined;
    protected createNavigationQuery(navigation: SDK.CSSNavigation.CSSNavigation): AncestorQuery | undefined;
    protected createScopeQuery(scope: SDK.CSSScope.CSSScope): AncestorQuery;
    protected createStartingStyleQuery(): AncestorQuery;
    protected createNestingRule(rule: SDK.CSSRule.CSSStyleRule, nestingIndex: number): AncestorParentRule | AncestorNestingRule | undefined;
    private addContainerForContainerQuery;
    private updateAncestorRuleList;
    isPropertyInherited(propertyName: string): boolean;
    nextEditableSibling(): StylePropertiesSection | null;
    previousEditableSibling(): StylePropertiesSection | null;
    findProperty(propertyOrName: SDK.CSSProperty.CSSProperty | string): StylePropertyData | undefined;
    refreshUpdate(editedProperty: StylePropertyData): void;
    updateVarFunctions(editedProperty: StylePropertyData): void;
    update(full: boolean): void;
    showAllItems(event?: Event): void;
    onpopulate(): void;
    populateStyle(style: SDK.CSSStyleDeclaration.CSSStyleDeclaration, parent: TreeElementParent): void;
    isPropertyOverloaded(property: SDK.CSSProperty.CSSProperty): boolean;
    updateFilter(): boolean;
    isHidden(): boolean;
    updateCollapsedState(): void;
    /**
     * Expand a collapsed section, e.g. when navigating to a property
     * via a var() link.
     */
    expand(): void;
    isCollapsed(): boolean;
    markSelectorMatches(): void;
    renderSelectors(selectors: Array<{
        text: string;
        specificity?: Protocol.CSS.Specificity;
    }>, matchingSelectors: boolean[]): void;
    markSelectorHighlights(): void;
    addNewBlankProperty(index?: number | undefined): StylePropertyTreeElement;
    private handleEmptySpaceMouseDown;
    private handleSectionClick;
    private handleQueryRuleClick;
    private editingMediaFinished;
    private editingMediaCancelled;
    private editingMediaBlurHandler;
    private editingMediaCommitted;
    /**
     * Replaces the text of the given at-rule query (`@media`, `@container`,
     * `@supports`, `@scope`, `@navigation`) in the stylesheet, records the
     * change with the change tracker and refreshes the section.
     *
     * @returns whether the stylesheet was updated.
     */
    setQueryText(query: SDK.CSSQuery.CSSQuery, newContent: string): Promise<boolean>;
    private editingMediaTextCommittedForTest;
    private handleSelectorClick;
    formatLeadingProperties(): {
        allDeclarationText: string;
        ruleText: string;
    };
    private navigateToSelectorSource;
    private static revealSelectorSource;
    isHeaderEditable(): boolean;
    private startEditingAtFirstPosition;
    startEditingSelector(): void;
    moveEditorFromSelector(moveDirection: string): void;
    editingSelectorCommitted(_element: Element, newContent: string, oldContent: string | null, _context: Context | undefined, moveDirection: string): void;
    setHeaderText(rule: SDK.CSSRule.CSSRule, newContent: string): Promise<void>;
    protected editingSelectorCommittedForTest(): void;
    protected updateRuleOrigin(): void;
    protected editingSelectorEnded(): void;
    editingSelectorCancelled(): void;
    /**
     * A property at or near an index and suitable for subsequent editing.
     * Either the last property, if index out-of-upper-bound,
     * or property at index, if such a property exists,
     * or otherwise, null.
     */
    closestPropertyForEditing(propertyIndex: number): UI.TreeOutline.TreeElement | null;
}
export declare class BlankStylePropertiesSection extends StylePropertiesSection {
    private normal;
    private readonly ruleLocation;
    private readonly styleSheetHeader;
    constructor(stylesContainer: StylesContainer, matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles, defaultSelectorText: string, styleSheetHeader: SDK.CSSStyleSheetHeader.CSSStyleSheetHeader, ruleLocation: TextUtils.TextRange.TextRange, insertAfterStyle: SDK.CSSStyleDeclaration.CSSStyleDeclaration, sectionIdx: number);
    private actualRuleLocation;
    private rulePrefix;
    get isBlank(): boolean;
    protected isBlankSection(): boolean;
    editingSelectorCommitted(element: Element, newContent: string, oldContent: string, context: Context | undefined, moveDirection: string): void;
    editingSelectorCancelled(): void;
    private makeNormal;
}
export declare class RegisteredPropertiesSection extends StylePropertiesSection {
    constructor(stylesContainer: StylesContainer, matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles, style: SDK.CSSStyleDeclaration.CSSStyleDeclaration, sectionIdx: number, propertyName: string, expandedByDefault: boolean);
    protected selectorClassName(): string;
    setHeaderText(rule: SDK.CSSRule.CSSRule, newContent: string): Promise<void>;
    createRuleOriginNode(matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles, linkifier: Components.Linkifier.Linkifier, rule: SDK.CSSRule.CSSRule | null): LitTemplate;
}
export declare class FunctionRuleSection extends StylePropertiesSection {
    #private;
    constructor(stylesContainer: StylesContainer, matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles, style: SDK.CSSStyleDeclaration.CSSStyleDeclaration, children: SDK.CSSRule.CSSNestedStyle[], sectionIdx: number, functionName: string, expandedByDefault: boolean, conditionView?: FunctionConditionView);
    protected selectorClassName(): string;
    isHeaderEditable(): boolean;
    moveEditorFromSelector(moveDirection: string): void;
    createConditionQuery(condition: SDK.CSSRule.CSSNestedStyleCondition): AncestorQuery | undefined;
    addChildren(children: SDK.CSSRule.CSSNestedStyle[], parent: TreeElementParent): void;
}
export declare class AtRuleSection extends StylePropertiesSection {
    constructor(stylesContainer: StylesContainer, matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles, style: SDK.CSSStyleDeclaration.CSSStyleDeclaration, sectionIdx: number, expandedByDefault: boolean);
    protected selectorClassName(): string;
    isHeaderEditable(): boolean;
}
export declare class PositionTryRuleSection extends StylePropertiesSection {
    constructor(stylesContainer: StylesContainer, matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles, style: SDK.CSSStyleDeclaration.CSSStyleDeclaration, sectionIdx: number, active: boolean);
    protected selectorClassName(): string;
    isHeaderEditable(): boolean;
}
export declare class KeyframePropertiesSection extends StylePropertiesSection {
    constructor(stylesContainer: StylesContainer, matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles, style: SDK.CSSStyleDeclaration.CSSStyleDeclaration, sectionIdx: number);
    protected selectorClassName(): string;
    headerText(): string;
    setHeaderText(rule: SDK.CSSRule.CSSRule, newContent: string): Promise<void>;
    isPropertyInherited(_propertyName: string): boolean;
    isPropertyOverloaded(_property: SDK.CSSProperty.CSSProperty): boolean;
    markSelectorHighlights(): void;
    highlight(): void;
}
export declare class HighlightPseudoStylePropertiesSection extends StylePropertiesSection {
    isPropertyInherited(_propertyName: string): boolean;
}
interface TreeElementParent {
    appendChild(child: UI.TreeOutline.TreeElement): void;
}
export {};

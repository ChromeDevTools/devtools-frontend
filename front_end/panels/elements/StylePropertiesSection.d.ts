import '../../ui/legacy/legacy.js';
import '../../ui/components/tooltips/tooltips.js';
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
export declare const renderSelectors: (selectors: SelectorData[]) => LitTemplate;
export declare const renderSpecificityTooltips: (selectors: SelectorData[]) => LitTemplate;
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
    private readonly titleElement;
    propertiesTreeOutline: UI.TreeOutline.TreeOutlineInShadow;
    private showAllButton;
    protected selectorElement: HTMLSpanElement;
    private readonly newStyleRuleToolbar;
    private selectedSinceMouseDown;
    navigable: boolean | null | undefined;
    protected readonly selectorRefElement: HTMLElement;
    private hoverableSelectorsMode;
    protected customPopulateCallback: () => void;
    nestingLevel: number;
    nextEditorTriggerButtonIdx: number;
    private sectionIdx;
    readonly sectionTooltipIdFactory: Tooltips.Tooltip.IdFactory;
    private ghostStyleTreeElements;
    constructor(stylesContainer: StylesContainer, matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles, style: SDK.CSSStyleDeclaration.CSSStyleDeclaration, sectionIdx: number, computedStyles: Map<string, string> | null, parentsComputedStyles: Map<string, string> | null, computedStyleExtraFields: Protocol.CSS.ComputedStyleExtraFields | null, customHeaderText?: string);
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
    private onNewRuleClick;
    styleSheetEdited(edit: SDK.CSSModel.Edit): void;
    protected createAncestorRules(rule: SDK.CSSRule.CSSStyleRule): void;
    protected createAtRuleAncestor(rule: SDK.CSSRule.CSSAtRule): void;
    protected maybeCreateAncestorRules(style: SDK.CSSStyleDeclaration.CSSStyleDeclaration): void;
    protected createClosingBrace(): HTMLElement;
    protected indentElement(element: HTMLElement, nestingLevel: number, clipboardOnly?: boolean): HTMLElement;
    protected createMediaQuery(media: SDK.CSSMedia.CSSMedia): AncestorQuery | undefined;
    protected createContainerQuery(containerQuery: SDK.CSSContainerQuery.CSSContainerQuery): AncestorQuery;
    protected createSupportsQuery(supports: SDK.CSSSupports.CSSSupports): AncestorQuery | undefined;
    protected createNavigationQuery(navigation: SDK.CSSNavigation.CSSNavigation): AncestorQuery | undefined;
    protected createMediaElement(media: SDK.CSSMedia.CSSMedia): ElementsComponents.CSSQuery.CSSQuery | undefined;
    protected createContainerQueryElement(containerQuery: SDK.CSSContainerQuery.CSSContainerQuery, style?: SDK.CSSStyleDeclaration.CSSStyleDeclaration): ElementsComponents.CSSQuery.CSSQuery;
    protected createScopeQuery(scope: SDK.CSSScope.CSSScope): AncestorQuery;
    protected createStartingStyleQuery(): AncestorQuery;
    protected createScopeElement(scope: SDK.CSSScope.CSSScope): ElementsComponents.CSSQuery.CSSQuery | undefined;
    protected createStartingStyleElement(): ElementsComponents.CSSQuery.CSSQuery | undefined;
    protected createSupportsElement(supports: SDK.CSSSupports.CSSSupports): ElementsComponents.CSSQuery.CSSQuery | undefined;
    protected createNavigationElement(navigation: SDK.CSSNavigation.CSSNavigation): ElementsComponents.CSSQuery.CSSQuery | undefined;
    protected createNestingRule(rule: SDK.CSSRule.CSSStyleRule, nestingIndex: number): AncestorParentRule | AncestorNestingRule | undefined;
    protected createNestingElement(rule: SDK.CSSRule.CSSStyleRule, nestingIndex: number): HTMLElement | undefined;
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
    private handleEmptySpaceClick;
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
    private handleContextMenuEvent;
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
    editingSelectorCommitted(element: Element, newContent: string, oldContent: string, context: Context | undefined, moveDirection: string): void;
    editingSelectorCancelled(): void;
    private makeNormal;
}
export declare class RegisteredPropertiesSection extends StylePropertiesSection {
    constructor(stylesContainer: StylesContainer, matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles, style: SDK.CSSStyleDeclaration.CSSStyleDeclaration, sectionIdx: number, propertyName: string, expandedByDefault: boolean);
    setHeaderText(rule: SDK.CSSRule.CSSRule, newContent: string): Promise<void>;
    createRuleOriginNode(matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles, linkifier: Components.Linkifier.Linkifier, rule: SDK.CSSRule.CSSRule | null): LitTemplate;
}
export declare class FunctionRuleSection extends StylePropertiesSection {
    #private;
    constructor(stylesContainer: StylesContainer, matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles, style: SDK.CSSStyleDeclaration.CSSStyleDeclaration, children: SDK.CSSRule.CSSNestedStyle[], sectionIdx: number, functionName: string, expandedByDefault: boolean, conditionView?: FunctionConditionView);
    isHeaderEditable(): boolean;
    moveEditorFromSelector(moveDirection: string): void;
    createConditionQuery(condition: SDK.CSSRule.CSSNestedStyleCondition): AncestorQuery | undefined;
    addChildren(children: SDK.CSSRule.CSSNestedStyle[], parent: TreeElementParent): void;
}
export declare class AtRuleSection extends StylePropertiesSection {
    constructor(stylesContainer: StylesContainer, matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles, style: SDK.CSSStyleDeclaration.CSSStyleDeclaration, sectionIdx: number, expandedByDefault: boolean);
    isHeaderEditable(): boolean;
}
export declare class PositionTryRuleSection extends StylePropertiesSection {
    constructor(stylesContainer: StylesContainer, matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles, style: SDK.CSSStyleDeclaration.CSSStyleDeclaration, sectionIdx: number, active: boolean);
    isHeaderEditable(): boolean;
}
export declare class KeyframePropertiesSection extends StylePropertiesSection {
    constructor(stylesContainer: StylesContainer, matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles, style: SDK.CSSStyleDeclaration.CSSStyleDeclaration, sectionIdx: number);
    headerText(): string;
    setHeaderText(rule: SDK.CSSRule.CSSRule, newContent: string): Promise<void>;
    isPropertyInherited(_propertyName: string): boolean;
    isPropertyOverloaded(_property: SDK.CSSProperty.CSSProperty): boolean;
    markSelectorHighlights(): void;
    markSelectorMatches(): void;
    highlight(): void;
}
export declare class HighlightPseudoStylePropertiesSection extends StylePropertiesSection {
    isPropertyInherited(_propertyName: string): boolean;
}
interface TreeElementParent {
    appendChild(child: UI.TreeOutline.TreeElement): void;
}
export {};

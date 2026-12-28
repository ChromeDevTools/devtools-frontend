import * as Common from '../../core/common/common.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as ComputedStyle from '../../models/computed_style/computed_style.js';
import * as ElementsModel from '../../models/elements/elements.js';
import type * as Adorners from '../../ui/components/adorners/adorners.js';
import * as UI from '../../ui/legacy/legacy.js';
import { ComputedStyleWidget } from './ComputedStyleWidget.js';
import { DOMTreeWidget } from './DOMTreeWidget.js';
import type { MarkerDecorator } from './MarkerDecorator.js';
import { StylesSidebarPane } from './StylesSidebarPane.js';
/**
 * These strings need to match the `SidebarPaneCodes` in UserMetrics.ts. DevTools
 * collects usage metrics for the different sidebar tabs.
 */
export declare const enum SidebarPaneTabId {
    COMPUTED = "computed",
    STYLES = "styles"
}
type RevealAndSelectNodeOptsSelectionAndFocus = {
    showPanel?: false;
    focusNode?: never;
} | {
    showPanel: true;
    focusNode?: boolean;
};
type RevealAndSelectNodeOpts = RevealAndSelectNodeOptsSelectionAndFocus & {
    highlightInOverlay?: boolean;
};
export interface ComputedTabViewInput {
    computedStyleModel: ComputedStyle.ComputedStyleModel.ComputedStyleModel;
    nodeStyle: ComputedStyle.ComputedStyleModel.ComputedStyle | null;
    matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles | null;
    propertyTraces: Map<string, SDK.CSSProperty.CSSProperty[]> | null;
    computedFilterText?: string;
    computedFilterIsRegex?: boolean;
    onComputedFilterTextChanged?: (filterText: string, isRegex: boolean) => void;
}
export interface ComputedTabViewOutput {
    computedStyleWidget?: ComputedStyleWidget;
}
export type ComputedTabView = (input: ComputedTabViewInput, output: ComputedTabViewOutput, target: HTMLElement) => void;
export interface StylesTabViewInput extends ComputedTabViewInput {
    showComputedSidebar: boolean;
    showMetricsInStylesPane: boolean;
    onShowModeChanged: (showComputedSidebar: boolean) => void;
    onTextSelectionHackChanged: (active: boolean) => void;
    onStylesInitialUpdateCompleted: () => void;
    onStylesUpdateCompleted: (hasMatchedStyles: boolean) => void;
}
export interface StylesTabViewOutput extends ComputedTabViewOutput {
    stylesWidget?: StylesSidebarPane;
}
export type StylesTabView = (input: StylesTabViewInput, output: StylesTabViewOutput, target: HTMLElement) => void;
export declare const DEFAULT_STYLES_TAB_VIEW: StylesTabView;
export declare const DEFAULT_COMPUTED_TAB_VIEW: ComputedTabView;
export interface ComputedSidebarToggleViewInput {
    showComputedSidebar: boolean;
    onToggle: () => void;
}
export type ComputedSidebarToggleView = (input: ComputedSidebarToggleViewInput, output: undefined, target: HTMLElement) => void;
export declare const DEFAULT_COMPUTED_SIDEBAR_TOGGLE_VIEW: ComputedSidebarToggleView;
export declare class ElementsPanel extends UI.Panel.Panel implements UI.SearchableView.Searchable, SDK.TargetManager.SDKModelObserver<SDK.DOMModel.DOMModel>, UI.View.ViewLocationResolver {
    #private;
    private splitWidget;
    private mainContainer;
    private domTreeContainer;
    private splitMode;
    private readonly accessibilityTreeView;
    private breadcrumbs;
    stylesWidget: StylesSidebarPane;
    private readonly metricsWidget;
    private searchResults;
    private currentSearchResultIndex;
    pendingNodeReveal: boolean;
    private readonly adornerManager;
    private readonly adornersByName;
    accessibilityTreeButton?: HTMLElement;
    domTreeButton?: HTMLElement;
    private selectedNodeOnReset?;
    private hasNonDefaultSelectedNode?;
    private searchConfig?;
    private omitDefaultSelection?;
    private notFirstInspectElement?;
    sidebarPaneView?: UI.View.TabbedViewLocation;
    private stylesViewToReveal?;
    private nodeInsertedTaskRunner;
    private cssStyleTrackerByCSSModel;
    get settings(): Common.Settings.Settings;
    get targetManager(): SDK.TargetManager.TargetManager;
    getDOMTreeWidgetForTesting(): DOMTreeWidget;
    constructor(targetManager?: SDK.TargetManager.TargetManager, settings?: Common.Settings.Settings);
    private evaluateTrackingComputedStyleUpdatesForNode;
    private showAccessibilityTree;
    private showDOMTree;
    toggleAccessibilityTree(): void;
    static instance(opts?: {
        forceNew: boolean | null;
        targetManager?: SDK.TargetManager.TargetManager;
        settings?: Common.Settings.Settings;
    } | undefined): ElementsPanel;
    revealProperty(cssProperty: SDK.CSSProperty.CSSProperty): Promise<void>;
    resolveLocation(_locationName: string): UI.View.ViewLocation | null;
    showToolbarPane(widget: UI.Widget.Widget | null, toggle: UI.Toolbar.ToolbarToggle | null): void;
    modelAdded(domModel: SDK.DOMModel.DOMModel): void;
    modelRemoved(domModel: SDK.DOMModel.DOMModel): void;
    private handleNodeInserted;
    private onPrimaryPageChanged;
    private updateTreeOutlineVisibleWidth;
    focus(): void;
    searchableView(): UI.SearchableView.SearchableView;
    wasShown(): void;
    willHide(): void;
    wasHidden(): void;
    onResize(): void;
    private selectedNodeChanged;
    private documentUpdatedEvent;
    private documentUpdated;
    /**
     * Best-effort restoration of the previously focused node after a reload.
     *
     * The CDP path-based mechanism works well for stable DOMs, but can be
     * unreliable for pages that render asynchronously after the initial
     * document update. To improve reliability we retry a few times, and also
     * fall back to evaluating a JS path (document.querySelector(...)) when
     * possible.
     *
     * Node resolution (computation) is separated from view state updates:
     * resolveNode returns a DOMNode|null, and this method handles selection.
     */
    private restoreSelectedNodeAfterUpdate;
    /**
     * Attempts to resolve a DOM node by its CDP path.
     * Pure computation -- does not modify view state.
     */
    private resolveNodeForRestoration;
    private trySetFallbackSelection;
    cancelPendingRestoration(): void;
    private lastSelectedNodeSelectedForTest;
    private setDefaultSelectedNode;
    onSearchClosed(): void;
    onSearchCanceled(): void;
    performSearch(searchConfig: UI.SearchableView.SearchConfig, shouldJump: boolean, jumpBackwards?: boolean): void;
    private domWordWrapSettingChanged;
    private jumpToSearchResult;
    jumpToNextSearchResult(): void;
    jumpToPreviousSearchResult(): void;
    supportsCaseSensitiveSearch(): boolean;
    supportsWholeWordSearch(): boolean;
    supportsRegexSearch(): boolean;
    private highlightCurrentSearchResult;
    private hideSearchHighlights;
    selectedDOMNode(): SDK.DOMModel.DOMNode | null;
    selectDOMNode(node: SDK.DOMModel.DOMNode | SDK.DOMModel.AdoptedStyleSheet, focus?: boolean): void;
    highlightNodeAttribute(node: SDK.DOMModel.DOMNode, attribute: string): void;
    selectAndShowSidebarTab(tabId: SidebarPaneTabId): void;
    private updateBreadcrumbIfNeeded;
    private crumbNodeSelected;
    private leaveUserAgentShadowDOM;
    revealAndSelectNode(nodeToReveal: SDK.DOMModel.DOMNode, opts?: RevealAndSelectNodeOpts): Promise<void>;
    revealAndSelectAdoptedStyleSheet(nodeToReveal: SDK.DOMModel.AdoptedStyleSheet, opts?: RevealAndSelectNodeOpts): Promise<void>;
    private showUAShadowDOMChanged;
    private setupTextSelectionHack;
    private initializeSidebarPanes;
    revealComputedStylesPane(): void;
    private updateSidebarPosition;
    private extensionSidebarPaneAdded;
    private addExtensionSidebarPane;
    getComputedStyleWidget(): ComputedStyleWidget;
    private setupStyleTracking;
    private removeStyleTracking;
    private trackedCSSPropertiesUpdated;
    populateAdornerSettingsContextMenu(contextMenu: UI.ContextMenu.ContextMenu): void;
    isAdornerEnabled(adornerText: string): boolean;
    registerAdorner(adorner: Adorners.Adorner.Adorner): void;
    deregisterAdorner(adorner: Adorners.Adorner.Adorner): void;
    toggleHideElement(node: SDK.DOMModel.DOMNode): void;
    toggleEditAsHTML(node: SDK.DOMModel.DOMNode): void;
    duplicateNode(node: SDK.DOMModel.DOMNode): void;
    copyStyles(node: SDK.DOMModel.DOMNode): void;
    protected static firstInspectElementCompletedForTest: () => void;
    protected static firstInspectElementNodeNameForTest: string;
}
export declare class ContextMenuProvider implements UI.ContextMenu.Provider<SDK.RemoteObject.RemoteObject | SDK.DOMModel.DOMNode | SDK.DOMModel.DeferredDOMNode> {
    appendApplicableItems(event: Event, contextMenu: UI.ContextMenu.ContextMenu, object: SDK.RemoteObject.RemoteObject | SDK.DOMModel.DOMNode | SDK.DOMModel.DeferredDOMNode): void;
}
export declare class DOMNodeRevealer implements Common.Revealer.Revealer<SDK.DOMModel.DOMNode | SDK.DOMModel.DeferredDOMNode | SDK.RemoteObject.RemoteObject | SDK.DOMModel.AdoptedStyleSheet | ElementsModel.NodeComputedStyles.NodeComputedStyles> {
    reveal(node: SDK.DOMModel.DOMNode | SDK.DOMModel.DeferredDOMNode | SDK.RemoteObject.RemoteObject | SDK.DOMModel.AdoptedStyleSheet | ElementsModel.NodeComputedStyles.NodeComputedStyles, omitFocus?: boolean): Promise<void>;
}
export declare class CSSPropertyRevealer implements Common.Revealer.Revealer<SDK.CSSProperty.CSSProperty> {
    reveal(property: SDK.CSSProperty.CSSProperty): Promise<void>;
}
export declare class ElementsActionDelegate implements UI.ActionRegistration.ActionDelegate {
    handleAction(context: UI.Context.Context, actionId: string): boolean;
}
export declare class PseudoStateMarkerDecorator implements MarkerDecorator {
    static instance(opts?: {
        forceNew: boolean | null;
    }): PseudoStateMarkerDecorator;
    decorate(node: SDK.DOMModel.DOMNode): {
        title: string;
        color: string;
    } | null;
}
export {};

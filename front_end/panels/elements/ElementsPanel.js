// Copyright 2021 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
/* eslint-disable @devtools/no-imperative-dom-api */
/*
 * Copyright (C) 2007, 2008 Apple Inc.  All rights reserved.
 * Copyright (C) 2008 Matt Lilek <webkit@mattlilek.com>
 * Copyright (C) 2009 Joseph Pecoraro
 *
 * Redistribution and use in source and binary forms, with or without
 * modification, are permitted provided that the following conditions
 * are met:
 *
 * 1.  Redistributions of source code must retain the above copyright
 *     notice, this list of conditions and the following disclaimer.
 * 2.  Redistributions in binary form must reproduce the above copyright
 *     notice, this list of conditions and the following disclaimer in the
 *     documentation and/or other materials provided with the distribution.
 * 3.  Neither the name of Apple Computer, Inc. ("Apple") nor the names of
 *     its contributors may be used to endorse or promote products derived
 *     from this software without specific prior written permission.
 *
 * THIS SOFTWARE IS PROVIDED BY APPLE AND ITS CONTRIBUTORS "AS IS" AND ANY
 * EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED
 * WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
 * DISCLAIMED. IN NO EVENT SHALL APPLE OR ITS CONTRIBUTORS BE LIABLE FOR ANY
 * DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES
 * (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES;
 * LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND
 * ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
 * (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF
 * THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
 */
import * as Common from '../../core/common/common.js';
import * as Host from '../../core/host/host.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as Platform from '../../core/platform/platform.js';
import * as Root from '../../core/root/root.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as ComputedStyle from '../../models/computed_style/computed_style.js';
import * as ElementsModel from '../../models/elements/elements.js';
import * as PanelCommon from '../../panels/common/common.js';
import * as Buttons from '../../ui/components/buttons/buttons.js';
import * as UI from '../../ui/legacy/legacy.js';
import { html, nothing, render } from '../../ui/lit/lit.js';
import * as SettingsUI from '../../ui/settings/settings.js';
import * as VisualLogging from '../../ui/visual_logging/visual_logging.js';
import { AccessibilityTreeView } from './AccessibilityTreeView.js';
import { ColorSwatchPopoverIcon } from './ColorSwatchPopoverIcon.js';
import * as ElementsComponents from './components/components.js';
import { ComputedStyleWidget } from './ComputedStyleWidget.js';
import { DOMTreeWidget } from './DOMTreeWidget.js';
import elementsPanelStyles from './elementsPanel.css.js';
import { LayoutPane } from './LayoutPane.js';
import { MetricsSidebarPane } from './MetricsSidebarPane.js';
import { PlatformFontsWidget } from './PlatformFontsWidget.js';
import { StylesSidebarPane, } from './StylesSidebarPane.js';
const UIStrings = {
    /**
     * @description Placeholder text for the search box in the Elements panel. Selector refers to CSS
     * selectors.
     */
    findByStringSelectorOrXpath: 'Find by string, selector, or `XPath`',
    /**
     * @description Tooltip for the computed styles sidebar toggle in the Styles tab of the Elements panel. Command to
     * open/show the sidebar.
     */
    showComputedStylesSidebar: 'Show Computed styles sidebar',
    /**
     * @description Tooltip for the computed styles sidebar toggle in the Styles tab of the Elements panel. Command to
     * close/hide the sidebar.
     */
    hideComputedStylesSidebar: 'Hide Computed styles sidebar',
    /**
     * @description Screen reader announcement when the computed styles sidebar is shown in the Elements panel.
     */
    computedStylesShown: 'Computed styles sidebar shown',
    /**
     * @description Screen reader announcement when the computed styles sidebar is hidden in the Elements panel.
     */
    computedStylesHidden: 'Computed styles sidebar hidden',
    /**
     * @description Title of a tab in the Elements panel sidebar that shows computed styles for the selected
     * HTML element. Computed styles are the final, actual styles of the element, including all
     * implicit and specified styles.
     */
    computed: 'Computed',
    /**
     * @description Title of a tab in the Elements panel sidebar that shows the CSS styles for the selected
     * HTML element.
     */
    styles: 'Styles',
    /**
     * @description A context menu item to reveal a node in the DOM tree of the Elements panel.
     */
    openInElementsPanel: 'Open in Elements panel',
    /**
     * @description Warning/error text displayed when a node cannot be found in the current page.
     */
    nodeCannotBeFoundInTheCurrent: 'Node can’t be found in the current page',
    /**
     * @description Console warning when a user tries to reveal a non-node type Remote Object. A remote
     * object is a JavaScript object that is not stored in DevTools, that DevTools has a connection to.
     * It should correspond to a local node.
     */
    theRemoteObjectCouldNotBe: 'The remote object couldn’t be resolved to a valid node',
    /**
     * @description Console warning when the user tries to reveal a deferred DOM Node that resolves as
     * null. A deferred DOM node is a node we know about but have not yet fetched from the backend (we
     * defer the work until later).
     */
    theDeferredDomNodeCouldNotBe: 'The deferred `DOM` Node couldn’t be resolved to a valid node',
    /**
     * @description Text in Elements Panel of the Elements panel. Shows the current CSS Pseudo-classes
     * applicable to the selected HTML element.
     * @example {::after, ::before} PH1
     */
    elementStateS: 'Element state: {PH1}',
    /**
     * @description Accessible name for side panel toolbar.
     */
    sidePanelToolbar: 'Side panel toolbar',
    /**
     * @description Accessible name for side panel contents.
     */
    sidePanelContent: 'Side panel content',
    /**
     * @description Accessible name for the DOM tree explorer view.
     */
    domTreeExplorer: 'DOM tree explorer',
    /**
     * @description A context menu item to reveal a submenu with badge settings.
     */
    adornerSettings: 'Badge settings',
};
const str_ = i18n.i18n.registerUIStrings('panels/elements/ElementsPanel.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);
/**
 * These strings need to match the `SidebarPaneCodes` in UserMetrics.ts. DevTools
 * collects usage metrics for the different sidebar tabs.
 */
export var SidebarPaneTabId;
(function (SidebarPaneTabId) {
    SidebarPaneTabId["COMPUTED"] = "computed";
    SidebarPaneTabId["STYLES"] = "styles";
})(SidebarPaneTabId || (SidebarPaneTabId = {}));
let elementsPanelInstance;
const { widget, widgetRef } = UI.Widget;
// Allow selecting styles text past the left edge of the sidebar pane without dragging the split resizer.
function startTextSelectionHack(event, onTextSelectionHackChanged) {
    if (event.button !== 0 || !(event.currentTarget instanceof HTMLElement)) {
        return;
    }
    const el = event.currentTarget;
    const abortController = new AbortController();
    const { signal } = abortController;
    const uninstallHack = () => {
        abortController.abort();
        onTextSelectionHackChanged(false);
        el.style.removeProperty('height');
        el.style.removeProperty('left');
        el.style.removeProperty('padding-left');
        el.style.removeProperty('width');
        el.style.removeProperty('position');
    };
    onTextSelectionHackChanged(true);
    const largeLength = 1000000;
    el.style.setProperty('height', `${el.offsetHeight}px`);
    el.style.setProperty('left', `${-largeLength}px`);
    el.style.setProperty('padding-left', `${largeLength}px`);
    el.style.setProperty('width', `calc(100% + ${largeLength}px)`);
    el.style.setProperty('position', 'fixed');
    const win = el.window();
    win.addEventListener('blur', uninstallHack, { signal });
    win.addEventListener('contextmenu', uninstallHack, { capture: true, signal });
    win.addEventListener('dragstart', uninstallHack, { capture: true, signal });
    win.addEventListener('mousemove', (e) => {
        if (e.buttons === 0) {
            uninstallHack();
        }
    }, { capture: true, signal });
    win.addEventListener('mouseup', uninstallHack, { capture: true, signal });
    win.document.addEventListener('visibilitychange', uninstallHack, { signal });
}
function renderComputedPanes(input, output) {
    // clang-format off
    return html `
    <div class="vbox flex-auto style-panes-wrapper computed-styles-pane-wrapper"
        jslog=${VisualLogging.pane('computed').track({ resize: true })}>
      ${widget(MetricsSidebarPane, { sharedModel: input.computedStyleModel })}
      <devtools-widget
          class="computed-styles-wrapper"
          ${widget(ComputedStyleWidget, {
        nodeStyle: input.nodeStyle,
        matchedStyles: input.matchedStyles,
        propertyTraces: input.propertyTraces,
        filterText: input.computedFilterText ?? '',
        filterIsRegex: input.computedFilterIsRegex ?? false,
        onFilterTextChanged: input.onComputedFilterTextChanged,
    })}
          ${widgetRef(ComputedStyleWidget, computedWidget => {
        output.computedStyleWidget = computedWidget;
    })}></devtools-widget>
      ${widget(PlatformFontsWidget, { sharedModel: input.computedStyleModel })}
    </div>`;
    // clang-format on
}
export const DEFAULT_STYLES_TAB_VIEW = (input, output, target) => {
    let isRendering = true;
    const onShowModeChanged = (event) => {
        // Native `change` events from controls inside the panes bubble up to the split view as well.
        // Ignore synchronous `change` events fired while `render()` updates the `show` attribute.
        if (!isRendering && event.target === event.currentTarget && event instanceof CustomEvent) {
            input.onShowModeChanged(event.detail === "Both" /* UI.SplitWidget.ShowMode.BOTH */);
        }
    };
    if (!input.showComputedSidebar) {
        output.computedStyleWidget = undefined;
    }
    try {
        // clang-format off
        render(html `
      <devtools-split-view
          direction="column"
          sidebar-position="second"
          name="elements.styles.sidebar.width"
          sidebar-initial-size="100"
          @change=${onShowModeChanged}
          show=${input.showComputedSidebar ? 'both' : 'main'}>
        <div slot="main"
            class="vbox flex-auto style-panes-wrapper"
            jslog=${VisualLogging.pane('styles').track({ resize: true })}
            @mousedown=${{
            handleEvent: (event) => startTextSelectionHack(event, input.onTextSelectionHackChanged),
            capture: true,
        }}>
          <devtools-widget
              ${widget(StylesSidebarPane, {
            sharedModel: input.computedStyleModel,
            onInitialUpdateCompleted: input.onStylesInitialUpdateCompleted,
            onStylesUpdateCompleted: input.onStylesUpdateCompleted,
        })}
              ${widgetRef(StylesSidebarPane, stylesPane => {
            output.stylesWidget = stylesPane;
        })}></devtools-widget>
          ${!input.showComputedSidebar && input.showMetricsInStylesPane ?
            widget(MetricsSidebarPane, { sharedModel: input.computedStyleModel }) : nothing}
        </div>
        <div slot="sidebar" class="vbox flex-auto">
          ${input.showComputedSidebar ? renderComputedPanes(input, output) : nothing}
        </div>
      </devtools-split-view>`, target);
        // clang-format on
    }
    finally {
        isRendering = false;
    }
};
export const DEFAULT_COMPUTED_TAB_VIEW = (input, output, target) => {
    render(renderComputedPanes(input, output), target);
};
export const DEFAULT_COMPUTED_SIDEBAR_TOGGLE_VIEW = (input, _output, target) => {
    const title = input.showComputedSidebar ? i18nString(UIStrings.hideComputedStylesSidebar) :
        i18nString(UIStrings.showComputedStylesSidebar);
    // clang-format off
    render(html `
    <devtools-button
        .iconName=${input.showComputedSidebar ? 'right-panel-close' : 'right-panel-open'}
        .variant=${"icon" /* Buttons.Button.Variant.ICON */}
        .title=${title}
        jslog=${VisualLogging.toggleSubpane().track({ click: true }).context('computed-styles')}
        @click=${input.onToggle}>
    </devtools-button>`, target, { container: { classes: ['toolbar-button'] } });
    // clang-format on
};
export class ElementsPanel extends UI.Panel.Panel {
    splitWidget;
    #searchableView;
    mainContainer;
    domTreeContainer;
    splitMode;
    accessibilityTreeView;
    breadcrumbs;
    stylesWidget;
    #computedStyleWidget;
    #stylesSplitWidget;
    metricsWidget;
    searchResults;
    currentSearchResultIndex;
    pendingNodeReveal;
    adornerManager;
    adornersByName;
    accessibilityTreeButton;
    domTreeButton;
    selectedNodeOnReset;
    hasNonDefaultSelectedNode;
    #restorationGeneration = 0;
    #searchGeneration = 0;
    searchConfig;
    omitDefaultSelection;
    notFirstInspectElement;
    sidebarPaneView;
    stylesViewToReveal;
    nodeInsertedTaskRunner = {
        queue: Promise.resolve(),
        run(task) {
            this.queue = this.queue.then(task);
        },
    };
    cssStyleTrackerByCSSModel;
    #domTreeWidget;
    #computedStyleModel;
    #targetManager;
    #settings;
    get settings() {
        return this.#settings;
    }
    get targetManager() {
        return this.#targetManager;
    }
    getDOMTreeWidgetForTesting() {
        return this.#domTreeWidget;
    }
    constructor(targetManager, settings) {
        super('elements');
        this.#targetManager = targetManager ?? SDK.TargetManager.TargetManager.instance();
        this.#settings = settings ?? Common.Settings.Settings.instance();
        this.registerRequiredCSS(elementsPanelStyles);
        this.splitWidget = new UI.SplitWidget.SplitWidget(true, true, 'elements-panel-split-view-state', 325, 325);
        this.splitWidget.addEventListener("SidebarSizeChanged" /* UI.SplitWidget.Events.SIDEBAR_SIZE_CHANGED */, this.updateTreeOutlineVisibleWidth.bind(this));
        this.splitWidget.show(this.element);
        this.#searchableView = new UI.SearchableView.SearchableView(this, null);
        this.#searchableView.setMinimalSearchQuerySize(0);
        this.#searchableView.setMinimumSize(100, 28);
        this.#searchableView.setPlaceholder(i18nString(UIStrings.findByStringSelectorOrXpath));
        const stackElement = this.#searchableView.element;
        this.mainContainer = document.createElement('div');
        this.domTreeContainer = document.createElement('div');
        const crumbsContainer = document.createElement('div');
        this.mainContainer.appendChild(this.domTreeContainer);
        stackElement.appendChild(this.mainContainer);
        stackElement.appendChild(crumbsContainer);
        UI.ARIAUtils.markAsMain(this.domTreeContainer);
        UI.ARIAUtils.setLabel(this.domTreeContainer, i18nString(UIStrings.domTreeExplorer));
        this.splitWidget.setMainWidget(this.#searchableView);
        this.splitMode = null;
        this.mainContainer.id = 'main-content';
        this.domTreeContainer.id = 'elements-content';
        this.domTreeContainer.tabIndex = -1;
        const domWordWrapSetting = this.#settings.resolve(SettingsUI.ElementsSettings.domWordWrapSettingDescriptor);
        if (domWordWrapSetting.get()) {
            this.domTreeContainer.classList.add('elements-wrap');
        }
        domWordWrapSetting.addChangeListener(this.domWordWrapSettingChanged.bind(this));
        crumbsContainer.id = 'elements-crumbs';
        this.accessibilityTreeView = new AccessibilityTreeView();
        this.accessibilityTreeView.setMinimumSize(100, 28);
        this.breadcrumbs = new ElementsComponents.ElementsBreadcrumbs.ElementsBreadcrumbs();
        this.breadcrumbs.element.addEventListener('breadcrumbsnodeselected', event => {
            this.crumbNodeSelected(event);
        });
        this.breadcrumbs.show(crumbsContainer);
        this.#computedStyleModel = new ComputedStyle.ComputedStyleModel.ComputedStyleModel(UI.Context.Context.instance().flavor(SDK.DOMModel.DOMNode));
        UI.Context.Context.instance().addFlavorChangeListener(SDK.DOMModel.DOMNode, event => {
            this.evaluateTrackingComputedStyleUpdatesForNode();
            this.#computedStyleModel.node = event.data;
        });
        UI.Context.Context.instance().addFlavorChangeListener(StylesSidebarPane, this.evaluateTrackingComputedStyleUpdatesForNode, this);
        this.stylesWidget = new StylesSidebarPane(this.#computedStyleModel);
        this.#computedStyleWidget = new ComputedStyleWidget();
        this.#computedStyleModel.addEventListener("ComputedStyleChanged" /* ComputedStyle.ComputedStyleModel.Events.COMPUTED_STYLE_CHANGED */, this.#updateComputedStyles, this);
        this.#computedStyleModel.addEventListener("CSSModelChanged" /* ComputedStyle.ComputedStyleModel.Events.CSS_MODEL_CHANGED */, this.#updateComputedStyles, this);
        this.metricsWidget = new MetricsSidebarPane(this.#computedStyleModel);
        this.#settings.resolve(SettingsUI.MainSettings.sidebarPositionSettingDescriptor)
            .addChangeListener(this.updateSidebarPosition.bind(this));
        this.updateSidebarPosition();
        this.cssStyleTrackerByCSSModel = new Map();
        this.currentSearchResultIndex = -1; // -1 represents the initial invalid state
        this.pendingNodeReveal = false;
        this.adornerManager = new ElementsComponents.AdornerManager.AdornerManager(this.#settings.resolve(SettingsUI.ElementsSettings.adornerSettingsSettingDescriptor));
        this.adornersByName = new Map();
        this.#domTreeWidget = new DOMTreeWidget();
        this.#domTreeWidget.omitRootDOMNode = true;
        this.#domTreeWidget.selectEnabled = true;
        this.#domTreeWidget.onSelectedNodeChanged = this.selectedNodeChanged.bind(this);
        this.#domTreeWidget.onElementsTreeUpdated = this.updateBreadcrumbIfNeeded.bind(this);
        this.#domTreeWidget.onDocumentUpdated = this.documentUpdated.bind(this);
        this.#domTreeWidget.setWordWrap(domWordWrapSetting.get());
        this.#targetManager.observeModels(SDK.DOMModel.DOMModel, this, { scoped: true });
        this.#targetManager.addModelListener(SDK.ResourceTreeModel.ResourceTreeModel, SDK.ResourceTreeModel.Events.PrimaryPageChanged, this.onPrimaryPageChanged, this, { scoped: true });
        this.#settings.resolve(SettingsUI.ElementsSettings.showUAShadowDOMSettingDescriptor)
            .addChangeListener(this.showUAShadowDOMChanged.bind(this));
        PanelCommon.ExtensionServer.ExtensionServer.instance().addEventListener("SidebarPaneAdded" /* PanelCommon.ExtensionServer.Events.SidebarPaneAdded */, this.extensionSidebarPaneAdded, this);
    }
    #isComputedStylePaneVisible() {
        if (!this.isShowing()) {
            return false;
        }
        const selectedTabId = this.sidebarPaneView?.tabbedPane().selectedTabId;
        if (selectedTabId === "computed" /* SidebarPaneTabId.COMPUTED */) {
            return true;
        }
        return selectedTabId === "styles" /* SidebarPaneTabId.STYLES */ &&
            this.#stylesSplitWidget?.showMode() === "Both" /* UI.SplitWidget.ShowMode.BOTH */;
    }
    evaluateTrackingComputedStyleUpdatesForNode() {
        const selectedNode = UI.Context.Context.instance().flavor(SDK.DOMModel.DOMNode);
        if (!selectedNode) {
            return;
        }
        const isComputedStyleWidgetVisible = this.#isComputedStylePaneVisible();
        const isStylesTabVisible = Boolean(UI.Context.Context.instance().flavor(StylesSidebarPane));
        const shouldTrackComputedStyleUpdates = isComputedStyleWidgetVisible ||
            (isStylesTabVisible && Root.Runtime.hostConfig.devToolsAnimationStylesInStylesTab?.enabled);
        void selectedNode.domModel()?.cssModel()?.trackComputedStyleUpdatesForNode(shouldTrackComputedStyleUpdates ? selectedNode.id : undefined);
    }
    async #updateComputedStyles() {
        const computedStyle = await this.#computedStyleModel.fetchComputedStyle();
        const matchedCascade = await this.#computedStyleModel.fetchMatchedCascade();
        this.#computedStyleWidget.nodeStyle = computedStyle;
        this.#computedStyleWidget.matchedStyles = matchedCascade;
        if (matchedCascade) {
            this.#computedStyleWidget.propertyTraces = this.#computedStyleModel.computePropertyTraces(matchedCascade);
        }
    }
    showAccessibilityTree() {
        if (this.accessibilityTreeView) {
            this.splitWidget.setMainWidget(this.accessibilityTreeView);
            const toggleAction = UI.ActionRegistry.ActionRegistry.instance().getAction('elements.toggle-a11y-tree');
            if (toggleAction) {
                toggleAction.setToggled(true);
            }
        }
    }
    showDOMTree() {
        this.splitWidget.setMainWidget(this.#searchableView);
        const toggleAction = UI.ActionRegistry.ActionRegistry.instance().getAction('elements.toggle-a11y-tree');
        if (toggleAction) {
            toggleAction.setToggled(false);
        }
        const selectedNode = this.selectedDOMNode();
        if (!selectedNode) {
            return;
        }
        this.#domTreeWidget.selectDOMNodeWithoutReveal(selectedNode);
    }
    toggleAccessibilityTree() {
        if (this.splitWidget.mainWidget() === this.accessibilityTreeView) {
            this.showDOMTree();
        }
        else {
            this.showAccessibilityTree();
        }
    }
    static instance(opts = { forceNew: null }) {
        const { forceNew, targetManager, settings } = opts || {};
        if (!elementsPanelInstance || forceNew) {
            elementsPanelInstance = new ElementsPanel(targetManager, settings);
        }
        return elementsPanelInstance;
    }
    revealProperty(cssProperty) {
        if (!this.sidebarPaneView || !this.stylesViewToReveal) {
            return Promise.resolve();
        }
        return this.sidebarPaneView.showView(this.stylesViewToReveal).then(() => {
            this.stylesWidget.revealProperty((cssProperty));
        });
    }
    resolveLocation(_locationName) {
        return this.sidebarPaneView || null;
    }
    showToolbarPane(widget, toggle) {
        // TODO(luoe): remove this function once its providers have an alternative way to reveal their views.
        this.stylesWidget.showToolbarPane(widget, toggle);
    }
    modelAdded(domModel) {
        this.setupStyleTracking(domModel.cssModel());
        this.#domTreeWidget.modelAdded(domModel);
        // Perform attach if necessary.
        if (this.isShowing()) {
            this.wasShown();
        }
        if (this.domTreeContainer.hasFocus()) {
            this.#domTreeWidget.focus();
        }
        domModel.addEventListener(SDK.DOMModel.Events.DocumentUpdated, this.documentUpdatedEvent, this);
        domModel.addEventListener(SDK.DOMModel.Events.NodeInserted, this.handleNodeInserted, this);
    }
    modelRemoved(domModel) {
        domModel.removeEventListener(SDK.DOMModel.Events.DocumentUpdated, this.documentUpdatedEvent, this);
        domModel.removeEventListener(SDK.DOMModel.Events.NodeInserted, this.handleNodeInserted, this);
        this.#domTreeWidget.modelRemoved(domModel);
        if (!domModel.parentModel()) {
            this.#domTreeWidget.detach();
        }
        this.removeStyleTracking(domModel.cssModel());
    }
    handleNodeInserted(event) {
        // Queue the task for the case when all the view transitions are added
        // around the same time. Otherwise there is a race condition on
        // accessing `cssText` of inspector stylesheet causing some rules
        // to be not added.
        this.nodeInsertedTaskRunner.run(async () => {
            const node = event.data;
            if (!node.isViewTransitionPseudoNode()) {
                return;
            }
            const cssModel = node.domModel().cssModel();
            const styleSheetHeader = await cssModel.requestViaInspectorStylesheet(node.frameId());
            if (!styleSheetHeader) {
                return;
            }
            const cssText = await cssModel.getStyleSheetText(styleSheetHeader.id);
            // Do not add a rule for the view transition pseudo if there already is a rule for it.
            if (cssText?.includes(`${node.simpleSelector()} {`)) {
                return;
            }
            await cssModel.setStyleSheetText(styleSheetHeader.id, `${cssText}\n${node.simpleSelector()} {}`, false);
        });
    }
    onPrimaryPageChanged(event) {
        const { frame, type } = event.data;
        if (type === "Activation" /* SDK.ResourceTreeModel.PrimaryPageChangeType.ACTIVATION */) {
            const domModel = frame.resourceTreeModel().target().model(SDK.DOMModel.DOMModel);
            if (domModel && !domModel.parentModel()) {
                this.#domTreeWidget.show(this.domTreeContainer);
            }
        }
    }
    updateTreeOutlineVisibleWidth() {
        let width = this.splitWidget.element.offsetWidth;
        if (this.splitWidget.isVertical()) {
            width -= this.splitWidget.sidebarSize();
        }
        this.#domTreeWidget.visibleWidth = width;
    }
    focus() {
        if (this.#domTreeWidget.empty()) {
            this.domTreeContainer.focus();
        }
        else {
            this.#domTreeWidget.focus();
        }
    }
    searchableView() {
        return this.#searchableView;
    }
    wasShown() {
        super.wasShown();
        UI.Context.Context.instance().setFlavor(ElementsPanel, this);
        this.#domTreeWidget.show(this.domTreeContainer);
        this.evaluateTrackingComputedStyleUpdatesForNode();
    }
    willHide() {
        SDK.OverlayModel.OverlayModel.hideDOMNodeHighlight(SDK.TargetManager.TargetManager.instance());
        this.#domTreeWidget.detach();
        super.willHide();
        UI.Context.Context.instance().setFlavor(ElementsPanel, null);
    }
    wasHidden() {
        super.wasHidden();
        this.evaluateTrackingComputedStyleUpdatesForNode();
    }
    onResize() {
        this.updateSidebarPosition();
        this.updateTreeOutlineVisibleWidth();
    }
    selectedNodeChanged(event) {
        let selectedNode = event.data.node;
        // If the selectedNode is a pseudoNode, we want to ensure that it has a valid parentNode
        if (selectedNode?.pseudoType() && !selectedNode.parentNode) {
            selectedNode = null;
        }
        const { focus } = event.data;
        if (!selectedNode) {
            this.#domTreeWidget.selectDOMNode(null);
        }
        this.breadcrumbs.selectedNode = selectedNode;
        if (selectedNode && this.accessibilityTreeView) {
            void this.accessibilityTreeView.selectedNodeChanged(selectedNode);
        }
        UI.Context.Context.instance().setFlavor(SDK.DOMModel.DOMNode, selectedNode);
        if (!selectedNode) {
            return;
        }
        if (selectedNode.canInspectNode()) {
            void selectedNode.setAsInspectedNode();
        }
        if (focus) {
            this.selectedNodeOnReset = selectedNode;
            this.hasNonDefaultSelectedNode = true;
            this.#restorationGeneration++;
        }
        const executionContexts = selectedNode.domModel().runtimeModel().executionContexts();
        const nodeFrameId = selectedNode.frameId();
        for (const context of executionContexts) {
            if (context.frameId === nodeFrameId) {
                UI.Context.Context.instance().setFlavor(SDK.RuntimeModel.ExecutionContext, context);
                break;
            }
        }
    }
    documentUpdatedEvent(event) {
        const domModel = event.data;
        this.documentUpdated(domModel);
        this.removeStyleTracking(domModel.cssModel());
        this.setupStyleTracking(domModel.cssModel());
    }
    documentUpdated(domModel) {
        this.#searchableView.cancelSearch();
        if (!domModel.existingDocument()) {
            if (this.isShowing()) {
                void domModel.requestDocument();
            }
            return;
        }
        this.hasNonDefaultSelectedNode = false;
        if (this.omitDefaultSelection) {
            return;
        }
        const savedSelectedNodeOnReset = this.selectedNodeOnReset;
        void this.restoreSelectedNodeAfterUpdate(domModel, this.selectedNodeOnReset || null, savedSelectedNodeOnReset);
    }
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
    async restoreSelectedNodeAfterUpdate(domModel, staleNode, savedSelectedNodeOnReset) {
        // Fast path: no previous node to restore -- just select the fallback
        // synchronously so callers that check selection immediately still work.
        if (!staleNode) {
            this.trySetFallbackSelection(domModel);
            return;
        }
        const nodePath = staleNode.path();
        // Keep the panel usable quickly by selecting a reasonable default node as
        // soon as we can, but continue trying to restore the stale node.
        let didSetFallbackSelection = false;
        // Retry with exponential-ish backoff, capping total wait at ~3s.
        // Most async-rendered pages settle well within this window.
        const attemptDelaysMs = [0, 250, 500, 1000, 1500];
        // Capture the restoration generation so any user interaction (node
        // selection, style editing, node reveal, etc.) cancels pending retries.
        const restorationGeneration = this.#restorationGeneration;
        for (let attempt = 0; attempt < attemptDelaysMs.length; ++attempt) {
            if (savedSelectedNodeOnReset !== this.selectedNodeOnReset) {
                return;
            }
            if (this.hasNonDefaultSelectedNode || this.pendingNodeReveal ||
                restorationGeneration !== this.#restorationGeneration) {
                return;
            }
            if (attemptDelaysMs[attempt]) {
                await new Promise(resolve => window.setTimeout(resolve, attemptDelaysMs[attempt]));
            }
            if (savedSelectedNodeOnReset !== this.selectedNodeOnReset) {
                return;
            }
            if (this.hasNonDefaultSelectedNode || this.pendingNodeReveal ||
                restorationGeneration !== this.#restorationGeneration) {
                return;
            }
            // Computation: resolve the node without touching view state.
            const restoredNode = await this.resolveNodeForRestoration(domModel, nodePath);
            if (restoredNode) {
                this.setDefaultSelectedNode(restoredNode);
                this.lastSelectedNodeSelectedForTest();
                return;
            }
            if (!didSetFallbackSelection) {
                // If we cannot compute a fallback selection yet, the document likely
                // has not been transmitted from the backend and isn't in a valid state
                // to have a default-selected node. Another document update should be
                // forthcoming. In the meantime, don't notify tests that selection is
                // ready, because it isn't.
                if (!this.trySetFallbackSelection(domModel)) {
                    return;
                }
                didSetFallbackSelection = true;
            }
        }
    }
    /**
     * Attempts to resolve a DOM node by its CDP path.
     * Pure computation -- does not modify view state.
     */
    async resolveNodeForRestoration(domModel, nodePath) {
        try {
            if (nodePath) {
                const restoredNodeId = await domModel.pushNodeByPathToFrontend(nodePath);
                const restoredNode = domModel.nodeForId(restoredNodeId);
                if (restoredNode) {
                    return restoredNode;
                }
            }
        }
        catch {
            // CDP calls (pushNodeByPathToFrontend) can reject when the target or
            // session is closed, e.g. if the page navigates again while we are
            // retrying. Safe to swallow: we either retry on the next iteration or
            // fall through to the fallback node.
        }
        return null;
    }
    trySetFallbackSelection(domModel) {
        const inspectedDocument = domModel.existingDocument();
        const fallbackNode = inspectedDocument ? inspectedDocument.body || inspectedDocument.documentElement : null;
        if (!fallbackNode) {
            return false;
        }
        this.setDefaultSelectedNode(fallbackNode);
        this.lastSelectedNodeSelectedForTest();
        return true;
    }
    cancelPendingRestoration() {
        this.#restorationGeneration++;
    }
    lastSelectedNodeSelectedForTest() {
    }
    setDefaultSelectedNode(node) {
        if (!node || this.hasNonDefaultSelectedNode || this.pendingNodeReveal) {
            return;
        }
        this.selectDOMNode(node);
        this.#domTreeWidget.expand();
    }
    onSearchClosed() {
        const selectedNode = this.selectedDOMNode();
        if (!selectedNode) {
            return;
        }
        this.#domTreeWidget.selectDOMNodeWithoutReveal(selectedNode);
    }
    onSearchCanceled() {
        this.#searchGeneration++;
        this.searchConfig = undefined;
        this.hideSearchHighlights();
        this.#searchableView.updateSearchMatchesCount(0);
        this.currentSearchResultIndex = -1;
        delete this.searchResults;
        SDK.DOMModel.DOMModel.cancelSearch(this.#targetManager);
    }
    performSearch(searchConfig, shouldJump, jumpBackwards) {
        const query = searchConfig.query;
        const whitespaceTrimmedQuery = query.trim();
        if (!whitespaceTrimmedQuery.length) {
            return;
        }
        if (this.searchConfig?.query !== query) {
            this.onSearchCanceled();
        }
        else {
            this.hideSearchHighlights();
        }
        this.searchConfig = searchConfig;
        const showUAShadowDOM = this.#settings.resolve(SettingsUI.ElementsSettings.showUAShadowDOMSettingDescriptor).get();
        const domModels = this.#targetManager.models(SDK.DOMModel.DOMModel, { scoped: true });
        const searchGeneration = this.#searchGeneration;
        const promises = domModels.map(domModel => domModel.performSearch(whitespaceTrimmedQuery, showUAShadowDOM));
        void Promise.all(promises).then(resultCounts => {
            if (searchGeneration !== this.#searchGeneration) {
                return;
            }
            this.searchResults = [];
            for (let i = 0; i < resultCounts.length; ++i) {
                const resultCount = resultCounts[i];
                for (let j = 0; j < resultCount; ++j) {
                    this.searchResults.push({ domModel: domModels[i], index: j, node: undefined });
                }
            }
            this.#searchableView.updateSearchMatchesCount(this.searchResults.length);
            if (!this.searchResults.length) {
                return;
            }
            if (this.currentSearchResultIndex >= this.searchResults.length) {
                this.currentSearchResultIndex = -1;
            }
            let index = this.currentSearchResultIndex;
            if (shouldJump) {
                if (this.currentSearchResultIndex === -1) {
                    index = jumpBackwards ? -1 : 0;
                }
                else {
                    index = jumpBackwards ? index - 1 : index + 1;
                }
                this.jumpToSearchResult(index);
            }
        });
    }
    domWordWrapSettingChanged(event) {
        this.domTreeContainer.classList.toggle('elements-wrap', event.data);
        this.#domTreeWidget.setWordWrap(event.data);
    }
    jumpToSearchResult(index) {
        if (!this.searchResults) {
            return;
        }
        this.currentSearchResultIndex = (index + this.searchResults.length) % this.searchResults.length;
        this.highlightCurrentSearchResult();
    }
    jumpToNextSearchResult() {
        if (!this.searchResults || !this.searchConfig) {
            return;
        }
        this.performSearch(this.searchConfig, true);
    }
    jumpToPreviousSearchResult() {
        if (!this.searchResults || !this.searchConfig) {
            return;
        }
        this.performSearch(this.searchConfig, true, true);
    }
    supportsCaseSensitiveSearch() {
        return false;
    }
    supportsWholeWordSearch() {
        return false;
    }
    supportsRegexSearch() {
        return false;
    }
    highlightCurrentSearchResult() {
        const index = this.currentSearchResultIndex;
        const searchResults = this.searchResults;
        if (!searchResults) {
            return;
        }
        const searchResult = searchResults[index];
        this.#searchableView.updateCurrentMatchIndex(index);
        if (searchResult.node === null) {
            return;
        }
        if (typeof searchResult.node === 'undefined') {
            // No data for slot, request it.
            void searchResult.domModel.searchResult(searchResult.index).then(node => {
                searchResult.node = node;
                // If any of these properties are undefined or reset to an invalid value,
                // this means the search/highlight request is outdated.
                const highlightRequestValid = this.searchConfig && this.searchResults && (this.currentSearchResultIndex === index);
                if (highlightRequestValid) {
                    this.highlightCurrentSearchResult();
                }
            });
            return;
        }
        void searchResult.node.scrollIntoView();
        this.#domTreeWidget.highlightMatch(searchResult.node, this.searchConfig?.query);
    }
    hideSearchHighlights() {
        SDK.OverlayModel.OverlayModel.hideDOMNodeHighlight(this.#targetManager);
        if (!this.searchResults?.length || this.currentSearchResultIndex === -1) {
            return;
        }
        const searchResult = this.searchResults[this.currentSearchResultIndex];
        if (!searchResult.node) {
            return;
        }
        this.#domTreeWidget.hideMatchHighlights(searchResult.node);
    }
    selectedDOMNode() {
        return this.#domTreeWidget.selectedDOMNode();
    }
    selectDOMNode(node, focus) {
        this.#domTreeWidget.selectDOMNode(node, focus);
    }
    highlightNodeAttribute(node, attribute) {
        this.#domTreeWidget.highlightNodeAttribute(node, attribute);
    }
    selectAndShowSidebarTab(tabId) {
        if (!this.sidebarPaneView) {
            return;
        }
        this.sidebarPaneView.tabbedPane().selectTab(tabId);
        if (this.isHidden()) {
            void UI.ViewManager.ViewManager.instance().showView('elements');
        }
    }
    updateBreadcrumbIfNeeded() {
        // The tree was updated, so the titles of the selected node or its ancestors may have changed.
        this.breadcrumbs.selectedNode = this.selectedDOMNode();
        this.breadcrumbs.requestUpdate();
    }
    crumbNodeSelected(event) {
        this.selectDOMNode(event.node, true);
    }
    leaveUserAgentShadowDOM(node) {
        let userAgentShadowRoot;
        while ((userAgentShadowRoot = node.ancestorUserAgentShadowRoot()) && userAgentShadowRoot.parentNode) {
            node = userAgentShadowRoot.parentNode;
        }
        return node;
    }
    async revealAndSelectNode(nodeToReveal, opts) {
        const { showPanel = true, focusNode = false, highlightInOverlay = true } = opts ?? {};
        this.omitDefaultSelection = true;
        const node = this.#settings.resolve(SettingsUI.ElementsSettings.showUAShadowDOMSettingDescriptor).get() ?
            nodeToReveal :
            this.leaveUserAgentShadowDOM(nodeToReveal);
        if (highlightInOverlay) {
            node.highlightForTwoSeconds();
        }
        if (this.accessibilityTreeView) {
            void this.accessibilityTreeView.revealAndSelectNode(nodeToReveal);
        }
        if (showPanel) {
            await UI.ViewManager.ViewManager.instance().showView('elements', false, !focusNode);
        }
        this.selectDOMNode(node, focusNode);
        delete this.omitDefaultSelection;
        if (!this.notFirstInspectElement) {
            ElementsPanel.firstInspectElementNodeNameForTest = node.nodeName();
            ElementsPanel.firstInspectElementCompletedForTest();
            Host.InspectorFrontendHost.InspectorFrontendHostInstance.inspectElementCompleted();
        }
        this.notFirstInspectElement = true;
    }
    async revealAndSelectAdoptedStyleSheet(nodeToReveal, opts) {
        const { showPanel = true, focusNode = false } = opts ?? {};
        this.omitDefaultSelection = true;
        if (showPanel) {
            await UI.ViewManager.ViewManager.instance().showView('elements', false, !focusNode);
        }
        this.selectDOMNode(nodeToReveal, focusNode);
        delete this.omitDefaultSelection;
    }
    showUAShadowDOMChanged() {
        this.#domTreeWidget.reload();
    }
    setupTextSelectionHack(stylePaneWrapperElement) {
        // We "extend" the sidebar area when dragging, in order to keep smooth text
        // selection. It should be replaced by 'user-select: contain' in the future.
        const uninstallHackBound = uninstallHack.bind(this);
        // Fallback to cover unforeseen cases where text selection has ended.
        const uninstallHackOnMousemove = (event) => {
            if (event.buttons === 0) {
                uninstallHack.call(this);
            }
        };
        stylePaneWrapperElement.addEventListener('mousedown', (event) => {
            if (event.button !== 0) {
                return;
            }
            this.splitWidget.element.classList.add('disable-resizer-for-elements-hack');
            stylePaneWrapperElement.style.setProperty('height', `${stylePaneWrapperElement.offsetHeight}px`);
            const largeLength = 1000000;
            stylePaneWrapperElement.style.setProperty('left', `${-1 * largeLength}px`);
            stylePaneWrapperElement.style.setProperty('padding-left', `${largeLength}px`);
            stylePaneWrapperElement.style.setProperty('width', `calc(100% + ${largeLength}px)`);
            stylePaneWrapperElement.style.setProperty('position', 'fixed');
            stylePaneWrapperElement.window().addEventListener('blur', uninstallHackBound);
            stylePaneWrapperElement.window().addEventListener('contextmenu', uninstallHackBound, true);
            stylePaneWrapperElement.window().addEventListener('dragstart', uninstallHackBound, true);
            stylePaneWrapperElement.window().addEventListener('mousemove', uninstallHackOnMousemove, true);
            stylePaneWrapperElement.window().addEventListener('mouseup', uninstallHackBound, true);
            stylePaneWrapperElement.window().addEventListener('visibilitychange', uninstallHackBound);
        }, true);
        function uninstallHack() {
            this.splitWidget.element.classList.remove('disable-resizer-for-elements-hack');
            stylePaneWrapperElement.style.removeProperty('left');
            stylePaneWrapperElement.style.removeProperty('padding-left');
            stylePaneWrapperElement.style.removeProperty('width');
            stylePaneWrapperElement.style.removeProperty('position');
            stylePaneWrapperElement.window().removeEventListener('blur', uninstallHackBound);
            stylePaneWrapperElement.window().removeEventListener('contextmenu', uninstallHackBound, true);
            stylePaneWrapperElement.window().removeEventListener('dragstart', uninstallHackBound, true);
            stylePaneWrapperElement.window().removeEventListener('mousemove', uninstallHackOnMousemove, true);
            stylePaneWrapperElement.window().removeEventListener('mouseup', uninstallHackBound, true);
            stylePaneWrapperElement.window().removeEventListener('visibilitychange', uninstallHackBound);
        }
    }
    initializeSidebarPanes(splitMode) {
        this.splitMode = splitMode;
        this.splitWidget.setVertical(splitMode === "Vertical" /* SplitMode.VERTICAL */);
        this.showToolbarPane(null /* widget */, null /* toggle */);
        const matchedStylePanesWrapper = new UI.Widget.VBox();
        matchedStylePanesWrapper.element.classList.add('style-panes-wrapper');
        matchedStylePanesWrapper.element.setAttribute('jslog', `${VisualLogging.pane('styles').track({ resize: true })}`);
        this.stylesWidget.show(matchedStylePanesWrapper.element);
        this.setupTextSelectionHack(matchedStylePanesWrapper.element);
        const computedStylePanesWrapper = new UI.Widget.VBox();
        computedStylePanesWrapper.element.classList.add('style-panes-wrapper', 'computed-styles-pane-wrapper');
        computedStylePanesWrapper.element.setAttribute('jslog', `${VisualLogging.pane('computed').track({ resize: true })}`);
        this.#computedStyleWidget.element.classList.add('computed-styles-wrapper');
        this.#computedStyleWidget.show(computedStylePanesWrapper.element);
        const platformFontsWidget = new PlatformFontsWidget();
        platformFontsWidget.element.classList.add('platform-fonts-wrapper');
        platformFontsWidget.sharedModel = this.#computedStyleModel;
        platformFontsWidget.show(computedStylePanesWrapper.element);
        const stylesSplitWidget = new UI.SplitWidget.SplitWidget(true /* isVertical */, true /* secondIsSidebar */, 'elements.styles.sidebar.width', 100);
        this.#stylesSplitWidget = stylesSplitWidget;
        stylesSplitWidget.setMainWidget(matchedStylePanesWrapper);
        stylesSplitWidget.hideSidebar();
        stylesSplitWidget.enableShowModeSaving();
        stylesSplitWidget.addEventListener("ShowModeChanged" /* UI.SplitWidget.Events.SHOW_MODE_CHANGED */, () => {
            showMetricsWidgetInStylesPane();
            this.evaluateTrackingComputedStyleUpdatesForNode();
        });
        this.stylesWidget.addEventListener("InitialUpdateCompleted" /* StylesSidebarPaneEvents.INITIAL_UPDATE_COMPLETED */, () => {
            this.stylesWidget.appendToolbarItem(stylesSplitWidget.createShowHideSidebarButton(i18nString(UIStrings.showComputedStylesSidebar), i18nString(UIStrings.hideComputedStylesSidebar), i18nString(UIStrings.computedStylesShown), i18nString(UIStrings.computedStylesHidden), 'computed-styles'));
        });
        const showMetricsWidgetInComputedPane = () => {
            this.metricsWidget.show(computedStylePanesWrapper.element, this.#computedStyleWidget.element);
            this.stylesWidget.removeEventListener("StylesUpdateCompleted" /* StylesSidebarPaneEvents.STYLES_UPDATE_COMPLETED */, toggleMetricsWidget);
        };
        const showMetricsWidgetInStylesPane = () => {
            const showMergedComputedPane = stylesSplitWidget.showMode() === "Both" /* UI.SplitWidget.ShowMode.BOTH */;
            if (showMergedComputedPane) {
                showMetricsWidgetInComputedPane();
            }
            else {
                this.metricsWidget.show(matchedStylePanesWrapper.element);
                if (!this.stylesWidget.hasMatchedStyles) {
                    this.metricsWidget.hideWidget();
                }
                this.stylesWidget.removeEventListener("StylesUpdateCompleted" /* StylesSidebarPaneEvents.STYLES_UPDATE_COMPLETED */, toggleMetricsWidget);
                this.stylesWidget.addEventListener("StylesUpdateCompleted" /* StylesSidebarPaneEvents.STYLES_UPDATE_COMPLETED */, toggleMetricsWidget);
            }
        };
        const toggleMetricsWidget = (event) => {
            if (event.data.hasMatchedStyles) {
                this.metricsWidget.showWidget();
            }
            else {
                this.metricsWidget.hideWidget();
            }
        };
        const tabSelected = (event) => {
            const { tabId } = event.data;
            this.evaluateTrackingComputedStyleUpdatesForNode();
            if (tabId === "computed" /* SidebarPaneTabId.COMPUTED */) {
                computedStylePanesWrapper.show(computedView.element);
                showMetricsWidgetInComputedPane();
            }
            else if (tabId === "styles" /* SidebarPaneTabId.STYLES */) {
                stylesSplitWidget.setSidebarWidget(computedStylePanesWrapper);
                showMetricsWidgetInStylesPane();
            }
        };
        this.sidebarPaneView = UI.ViewManager.ViewManager.instance().createTabbedLocation(() => UI.ViewManager.ViewManager.instance().showView('elements'), 'styles-pane-sidebar', true, true);
        const tabbedPane = this.sidebarPaneView.tabbedPane();
        tabbedPane.headerElement().setAttribute('jslog', `${VisualLogging.toolbar('sidebar').track({ keydown: 'ArrowUp|ArrowLeft|ArrowDown|ArrowRight|Enter|Space' })}`);
        if (this.splitMode !== "Vertical" /* SplitMode.VERTICAL */) {
            this.splitWidget.installResizer(tabbedPane.headerElement());
        }
        const headerElement = tabbedPane.headerElement();
        UI.ARIAUtils.markAsNavigation(headerElement);
        UI.ARIAUtils.setLabel(headerElement, i18nString(UIStrings.sidePanelToolbar));
        const contentElement = tabbedPane.tabbedPaneContentElement();
        UI.ARIAUtils.markAsComplementary(contentElement);
        UI.ARIAUtils.setLabel(contentElement, i18nString(UIStrings.sidePanelContent));
        const stylesView = new UI.View.SimpleView({
            title: i18nString(UIStrings.styles),
            viewId: "styles" /* SidebarPaneTabId.STYLES */,
        });
        this.sidebarPaneView.appendView(stylesView);
        stylesView.element.classList.add('flex-auto');
        stylesSplitWidget.show(stylesView.element);
        const computedView = new UI.View.SimpleView({
            title: i18nString(UIStrings.computed),
            viewId: "computed" /* SidebarPaneTabId.COMPUTED */,
        });
        computedView.element.classList.add('composite', 'fill');
        tabbedPane.addEventListener(UI.TabbedPane.Events.TabSelected, tabSelected, this);
        this.sidebarPaneView.appendView(computedView);
        this.stylesViewToReveal = stylesView;
        this.sidebarPaneView.appendApplicableItems('elements-sidebar');
        const extensionSidebarPanes = PanelCommon.ExtensionServer.ExtensionServer.instance().sidebarPanes();
        for (let i = 0; i < extensionSidebarPanes.length; ++i) {
            this.addExtensionSidebarPane(extensionSidebarPanes[i]);
        }
        this.splitWidget.setSidebarWidget(this.sidebarPaneView.tabbedPane());
    }
    revealComputedStylesPane() {
        this.sidebarPaneView?.tabbedPane().selectTab("computed" /* SidebarPaneTabId.COMPUTED */);
    }
    updateSidebarPosition() {
        if (this.sidebarPaneView?.tabbedPane().shouldHideOnDetach()) {
            return;
        } // We can't reparent extension iframes.
        const position = this.#settings.resolve(SettingsUI.MainSettings.sidebarPositionSettingDescriptor).get();
        const availableWidth = this.splitWidget.element.offsetWidth || this.element.window().innerWidth;
        let splitMode = "Horizontal" /* SplitMode.HORIZONTAL */;
        if (position === 'right' || (position === 'auto' && availableWidth > 680)) {
            splitMode = "Vertical" /* SplitMode.VERTICAL */;
        }
        if (!this.sidebarPaneView) {
            this.initializeSidebarPanes(splitMode);
            return;
        }
        if (splitMode === this.splitMode) {
            return;
        }
        this.splitMode = splitMode;
        const tabbedPane = this.sidebarPaneView.tabbedPane();
        this.splitWidget.uninstallResizer(tabbedPane.headerElement());
        this.splitWidget.setVertical(this.splitMode === "Vertical" /* SplitMode.VERTICAL */);
        this.showToolbarPane(null /* widget */, null /* toggle */);
        if (this.splitMode !== "Vertical" /* SplitMode.VERTICAL */) {
            this.splitWidget.installResizer(tabbedPane.headerElement());
        }
    }
    extensionSidebarPaneAdded(event) {
        this.addExtensionSidebarPane(event.data);
    }
    addExtensionSidebarPane(pane) {
        if (this.sidebarPaneView && pane.panelName() === this.name) {
            this.sidebarPaneView.appendView(pane);
        }
    }
    getComputedStyleWidget() {
        return this.#computedStyleWidget;
    }
    setupStyleTracking(cssModel) {
        const cssPropertyTracker = cssModel.createCSSPropertyTracker(TrackedCSSProperties);
        cssPropertyTracker.start();
        this.cssStyleTrackerByCSSModel.set(cssModel, cssPropertyTracker);
        cssPropertyTracker.addEventListener("TrackedCSSPropertiesUpdated" /* SDK.CSSModel.CSSPropertyTrackerEvents.TRACKED_CSS_PROPERTIES_UPDATED */, this.trackedCSSPropertiesUpdated, this);
    }
    removeStyleTracking(cssModel) {
        const cssPropertyTracker = this.cssStyleTrackerByCSSModel.get(cssModel);
        if (!cssPropertyTracker) {
            return;
        }
        cssPropertyTracker.stop();
        this.cssStyleTrackerByCSSModel.delete(cssModel);
        cssPropertyTracker.removeEventListener("TrackedCSSPropertiesUpdated" /* SDK.CSSModel.CSSPropertyTrackerEvents.TRACKED_CSS_PROPERTIES_UPDATED */, this.trackedCSSPropertiesUpdated, this);
    }
    trackedCSSPropertiesUpdated({ data: domNodes }) {
        for (const domNode of domNodes) {
            if (!domNode) {
                continue;
            }
            this.#domTreeWidget.updateNodeAdorners(domNode);
        }
        LayoutPane.instance().requestUpdate();
    }
    populateAdornerSettingsContextMenu(contextMenu) {
        const adornerSubMenu = contextMenu.viewSection().appendSubMenuItem(i18nString(UIStrings.adornerSettings), false, 'show-adorner-settings');
        const adornerSettings = this.adornerManager.getSettings();
        for (const [adorner, isEnabled] of adornerSettings) {
            adornerSubMenu.defaultSection().appendCheckboxItem(adorner, () => {
                const updatedIsEnabled = !isEnabled;
                const adornersToUpdate = this.adornersByName.get(adorner);
                if (adornersToUpdate) {
                    for (const adornerToUpdate of adornersToUpdate) {
                        updatedIsEnabled ? adornerToUpdate.show() : adornerToUpdate.hide();
                    }
                }
                this.adornerManager.getSettings().set(adorner, updatedIsEnabled);
                this.adornerManager.updateSettings(adornerSettings);
            }, { checked: isEnabled, jslogContext: adorner });
        }
    }
    isAdornerEnabled(adornerText) {
        return this.adornerManager.isAdornerEnabled(adornerText);
    }
    registerAdorner(adorner) {
        let adornerSet = this.adornersByName.get(adorner.name);
        if (!adornerSet) {
            adornerSet = new Set();
            this.adornersByName.set(adorner.name, adornerSet);
        }
        adornerSet.add(adorner);
        if (!this.isAdornerEnabled(adorner.name)) {
            adorner.hide();
        }
    }
    deregisterAdorner(adorner) {
        const adornerSet = this.adornersByName.get(adorner.name);
        if (!adornerSet) {
            return;
        }
        adornerSet.delete(adorner);
    }
    toggleHideElement(node) {
        void this.#domTreeWidget.toggleHideElement(node);
    }
    toggleEditAsHTML(node) {
        this.#domTreeWidget.toggleEditAsHTML(node);
    }
    duplicateNode(node) {
        this.#domTreeWidget.duplicateNode(node);
    }
    copyStyles(node) {
        void this.#domTreeWidget.copyStyles(node);
    }
    static firstInspectElementCompletedForTest = function () { };
    static firstInspectElementNodeNameForTest = '';
}
// @ts-expect-error exported for Tests.js
globalThis.Elements = globalThis.Elements || {};
// @ts-expect-error exported for Tests.js
globalThis.Elements.ElementsPanel = ElementsPanel;
var SplitMode;
(function (SplitMode) {
    SplitMode["VERTICAL"] = "Vertical";
    SplitMode["HORIZONTAL"] = "Horizontal";
})(SplitMode || (SplitMode = {}));
const TrackedCSSProperties = [
    {
        name: 'display',
        value: 'grid',
    },
    {
        name: 'display',
        value: 'inline-grid',
    },
    {
        name: 'display',
        value: 'flex',
    },
    {
        name: 'display',
        value: 'inline-flex',
    },
    {
        name: 'container-type',
        value: 'inline-size',
    },
    {
        name: 'container-type',
        value: 'block-size',
    },
    {
        name: 'container-type',
        value: 'size',
    },
];
export class ContextMenuProvider {
    appendApplicableItems(event, contextMenu, object) {
        if (object instanceof SDK.RemoteObject.RemoteObject && !object.isNode()) {
            return;
        }
        if (ElementsPanel.instance().element.isAncestor(event.target)) {
            return;
        }
        contextMenu.revealSection().appendItem(i18nString(UIStrings.openInElementsPanel), () => Common.Revealer.reveal(object), { jslogContext: 'elements.reveal-node' });
    }
}
export class DOMNodeRevealer {
    reveal(node, omitFocus) {
        const panel = ElementsPanel.instance();
        panel.pendingNodeReveal = true;
        panel.cancelPendingRestoration();
        return (new Promise(revealPromise)).catch((reason) => {
            let message;
            if (Platform.UserVisibleError.isUserVisibleError(reason)) {
                message = reason.message;
            }
            else {
                message = i18nString(UIStrings.nodeCannotBeFoundInTheCurrent);
            }
            Common.Console.Console.instance().warn(message);
            // Blink tests expect an exception to be raised and unhandled here to detect that the node
            // was actually not successfully viewed.
            throw reason;
        });
        function revealPromise(resolve, reject) {
            if (node instanceof SDK.DOMModel.DOMNode || node instanceof SDK.DOMModel.AdoptedStyleSheet) {
                onNodeResolved((node));
            }
            else if (node instanceof SDK.DOMModel.DeferredDOMNode) {
                (node).resolve(checkDeferredDOMNodeThenReveal);
            }
            else if (node instanceof ElementsModel.NodeComputedStyles.NodeComputedStyles) {
                const elements = ElementsPanel.instance();
                elements.revealComputedStylesPane();
                onNodeResolved(node.node);
            }
            else {
                const domModel = node.runtimeModel().target().model(SDK.DOMModel.DOMModel);
                if (domModel) {
                    void domModel.pushObjectAsNodeToFrontend(node).then(checkRemoteObjectThenReveal);
                }
                else {
                    const msg = i18nString(UIStrings.nodeCannotBeFoundInTheCurrent);
                    reject(new Platform.UserVisibleError.UserVisibleError(msg));
                }
            }
            function onNodeResolved(resolvedNode) {
                panel.pendingNodeReveal = false;
                // A detached node could still have a parent and ownerDocument
                // properties, which means stepping up through the hierarchy to ensure
                // that the root node is the document itself. Any break implies
                // detachment.
                let currentNode = resolvedNode instanceof SDK.DOMModel.AdoptedStyleSheet ? resolvedNode.parent : resolvedNode;
                while (currentNode.parentNode) {
                    currentNode = currentNode.parentNode;
                }
                const isDetached = !(currentNode instanceof SDK.DOMModel.DOMDocument);
                const isDocument = node instanceof SDK.DOMModel.DOMDocument;
                if (!isDocument && isDetached) {
                    const msg = i18nString(UIStrings.nodeCannotBeFoundInTheCurrent);
                    reject(new Platform.UserVisibleError.UserVisibleError(msg));
                    return;
                }
                if (resolvedNode) {
                    const opts = omitFocus ? { showPanel: false } : { showPanel: true, focusNode: true };
                    const promise = resolvedNode instanceof SDK.DOMModel.AdoptedStyleSheet ?
                        panel.revealAndSelectAdoptedStyleSheet(resolvedNode, opts) :
                        panel.revealAndSelectNode(resolvedNode, opts);
                    void promise.then(resolve);
                    return;
                }
                const msg = i18nString(UIStrings.nodeCannotBeFoundInTheCurrent);
                reject(new Platform.UserVisibleError.UserVisibleError(msg));
            }
            function checkRemoteObjectThenReveal(resolvedNode) {
                if (!resolvedNode) {
                    const msg = i18nString(UIStrings.theRemoteObjectCouldNotBe);
                    reject(new Platform.UserVisibleError.UserVisibleError(msg));
                    return;
                }
                onNodeResolved(resolvedNode);
            }
            function checkDeferredDOMNodeThenReveal(resolvedNode) {
                if (!resolvedNode) {
                    const msg = i18nString(UIStrings.theDeferredDomNodeCouldNotBe);
                    reject(new Platform.UserVisibleError.UserVisibleError(msg));
                    return;
                }
                onNodeResolved(resolvedNode);
            }
        }
    }
}
export class CSSPropertyRevealer {
    reveal(property) {
        const panel = ElementsPanel.instance();
        return panel.revealProperty(property);
    }
}
export class ElementsActionDelegate {
    handleAction(context, actionId) {
        const node = context.flavor(SDK.DOMModel.DOMNode);
        if (!node) {
            return true;
        }
        switch (actionId) {
            case 'elements.hide-element':
                ElementsPanel.instance().toggleHideElement(node);
                return true;
            case 'elements.edit-as-html':
                ElementsPanel.instance().toggleEditAsHTML(node);
                return true;
            case 'elements.duplicate-element':
                ElementsPanel.instance().duplicateNode(node);
                return true;
            case 'elements.copy-styles':
                ElementsPanel.instance().copyStyles(node);
                return true;
            case 'elements.undo':
                void SDK.DOMModel.DOMModelUndoStack.instance().undo();
                ElementsPanel.instance().stylesWidget.forceUpdate();
                return true;
            case 'elements.redo':
                void SDK.DOMModel.DOMModelUndoStack.instance().redo();
                ElementsPanel.instance().stylesWidget.forceUpdate();
                return true;
            case 'elements.toggle-a11y-tree':
                ElementsPanel.instance().toggleAccessibilityTree();
                return true;
            case 'elements.toggle-word-wrap': {
                const setting = ElementsPanel.instance().settings.resolve(SettingsUI.ElementsSettings.domWordWrapSettingDescriptor);
                setting.set(!setting.get());
                return true;
            }
            case 'elements.show-styles':
                ElementsPanel.instance().selectAndShowSidebarTab("styles" /* SidebarPaneTabId.STYLES */);
                return true;
            case 'elements.show-computed':
                ElementsPanel.instance().selectAndShowSidebarTab("computed" /* SidebarPaneTabId.COMPUTED */);
                return true;
            case 'elements.toggle-eye-dropper': {
                const colorSwatchPopoverIcon = UI.Context.Context.instance().flavor(ColorSwatchPopoverIcon);
                if (!colorSwatchPopoverIcon) {
                    return false;
                }
                void colorSwatchPopoverIcon.toggleEyeDropper();
            }
        }
        return false;
    }
}
let pseudoStateMarkerDecoratorInstance;
export class PseudoStateMarkerDecorator {
    static instance(opts = { forceNew: null }) {
        const { forceNew } = opts;
        if (!pseudoStateMarkerDecoratorInstance || forceNew) {
            pseudoStateMarkerDecoratorInstance = new PseudoStateMarkerDecorator();
        }
        return pseudoStateMarkerDecoratorInstance;
    }
    decorate(node) {
        const pseudoState = node.domModel().cssModel().pseudoState(node);
        if (!pseudoState) {
            return null;
        }
        return {
            color: 'var(--sys-color-orange-bright)',
            title: i18nString(UIStrings.elementStateS, { PH1: ':' + pseudoState.join(', :') }),
        };
    }
}
//# sourceMappingURL=ElementsPanel.js.map
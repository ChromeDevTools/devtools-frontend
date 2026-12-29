// Copyright 2011 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import * as Common from '../../core/common/common.js';
import * as Host from '../../core/host/host.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as Platform from '../../core/platform/platform.js';
import * as Root from '../../core/root/root.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as Buttons from '../../ui/components/buttons/buttons.js';
import { createIcon } from '../kit/kit.js';
import * as Lit from '../lit/lit.js';
import * as SettingsUI from '../settings/settings.js';
import * as VisualLogging from '../visual_logging/visual_logging.js';
import { ActionRegistry } from './ActionRegistry.js';
import * as ARIAUtils from './ARIAUtils.js';
import { Dialog } from './Dialog.js';
import { DockController } from './DockController.js';
import { GlassPane } from './GlassPane.js';
import { Infobar } from './Infobar.js';
import { InspectorDrawerView } from './InspectorDrawerView.js';
import { KeyboardShortcut } from './KeyboardShortcut.js';
import { SplitWidget } from './SplitWidget.js';
import { StatusBarWidget } from './StatusBar.js';
import { Events as TabbedPaneEvents } from './TabbedPane.js';
import { Tooltip } from './Tooltip.js';
import { UIUserMetrics } from './UIUserMetrics.js';
import { ViewManager } from './ViewManager.js';
import { VBox, widget, WidgetFocusRestorer, widgetRef } from './Widget.js';
const { Directives, html, nothing, render } = Lit;
const { repeat } = Directives;
const UIStrings = {
    /**
     * @description Announcement text for screen readers when the drawer is minimized.
     */
    drawerMinimized: 'Drawer minimized',
    /**
     * @description Announcement text for screen readers when the drawer is expanded.
     */
    drawerExpanded: 'Drawer expanded',
    /**
     * @description Accessible label for the main tab bar that contains panels.
     */
    panels: 'Panels',
    /**
     * @description Button text in an infobar to reload the inspected page.
     */
    reloadDebuggedTab: 'Reload page',
    /**
     * @description Button text in an infobar to reload DevTools.
     */
    reloadDevtools: 'Reload DevTools',
    /**
     * @description Button text in an infobar to restart Chrome.
     */
    restartChrome: 'Restart Chrome',
    /**
     * @description Confirmation prompt text when restarting Chrome.
     */
    areYouSureYouWantToRestartChrome: 'Are you sure you want to restart Chrome?',
    /**
     * @description Context menu item to move a tab to the main tab bar.
     */
    moveToMainTabBar: 'Move to main tab bar',
    /**
     * @description Context menu item to move a tab to the drawer.
     */
    moveToDrawer: 'Move to drawer',
    /**
     * @description Infobar message shown when the DevTools language does not match the browser language.
     * @example {German} PH1
     */
    devToolsLanguageMissmatch: 'DevTools is now available in {PH1}',
    /**
     * @description Button text in an infobar to configure DevTools to match the browser language.
     */
    setToBrowserLanguage: 'Always match Chrome’s language',
    /**
     * @description Button text in an infobar to switch DevTools to a specific language.
     * @example {German} PH1
     */
    setToSpecificLanguage: 'Switch DevTools to {PH1}',
    /**
     * @description Accessible label for the main toolbar.
     */
    mainToolbar: 'Main toolbar',
    /**
     * @description Accessible label for the drawer.
     */
    drawer: 'Drawer',
    /**
     * @description Announcement text for screen readers when the drawer is shown.
     */
    drawerShown: 'Drawer shown',
    /**
     * @description Announcement text for screen readers when the drawer is hidden.
     */
    drawerHidden: 'Drawer hidden',
    /**
     * @description Infobar message prompting the user to select a folder for local overrides.
     */
    selectOverrideFolder: 'Select a folder to store override files in',
    /**
     * @description Button text in an infobar to open a folder picker for local overrides.
     */
    selectFolder: 'Select folder',
};
const str_ = i18n.i18n.registerUIStrings('ui/legacy/InspectorView.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);
let inspectorViewInstance = null;
const MIN_MAIN_PANEL_WIDTH = 240;
const MIN_VERTICAL_DRAWER_WIDTH = 280;
// Inspector need to have space for both main panel and the drawer + some slack for borders
const MIN_INSPECTOR_WIDTH_HORIZONTAL_DRAWER = 250;
const MIN_INSPECTOR_WIDTH_VERTICAL_DRAWER = 530;
const MIN_INSPECTOR_HEIGHT = 72;
// Suppress Escape-triggered drawer toggles immediately after Escape closes
// an inline search bar or Network details/sidebar pane so accidental
// double-Escapes do not open or close the drawer.
export const ESCAPE_DRAWER_SUPPRESSION_WINDOW_MS = 500;
// Keep high-traffic core panels visible ahead of lower-traffic panels when
// the main tab bar overflows (for example when docked right), while preserving
// the user's left-to-right tab order.
const CORE_MAIN_PANEL_OVERFLOW_PRIORITY = [
    'elements',
    'console',
    'network',
    'sources',
    'resources',
];
export var DrawerOrientation;
(function (DrawerOrientation) {
    DrawerOrientation["VERTICAL"] = "vertical";
    DrawerOrientation["HORIZONTAL"] = "horizontal";
    DrawerOrientation["UNSET"] = "unset";
})(DrawerOrientation || (DrawerOrientation = {}));
export var DockMode;
(function (DockMode) {
    DockMode["BOTTOM"] = "bottom";
    DockMode["SIDE"] = "side";
    DockMode["UNDOCKED"] = "undocked";
})(DockMode || (DockMode = {}));
export const DEFAULT_VIEW = (input, output, target) => {
    let drawerSplitWidget;
    // clang-format off
    render(html `
    ${input.infobars.length > 0 ? html `
      <div class="flex-none">
        ${repeat(input.infobars, bar => bar.key, bar => widget(Infobar, {
        type: bar.type,
        text: bar.text,
        actions: bar.actions,
        disableSetting: bar.disableSetting,
        jslogContext: bar.jslogContext,
        onClose: bar.onClose,
    }))}
      </div>
    ` : nothing}
    <devtools-split-view
        autofocus
        direction=${input.isVerticalSplit ? 'column' : 'row'}
        sidebar-position="second"
        name="inspector.drawer-split-view-state"
        sidebar-initial-size="200"
        show=${input.isDrawerOpen ? 'both' : 'main'}
        @change=${(e) => {
        if (e.target === e.currentTarget && e instanceof CustomEvent) {
            input.onDrawerOpenChanged(e.detail !== "OnlyMain" /* ShowMode.ONLY_MAIN */);
        }
    }}
        ${widgetRef(SplitWidget, splitWidget => {
        drawerSplitWidget = splitWidget;
    })}>
    </devtools-split-view>
    ${input.statusBarVisible ? html `
      <devtools-widget class="flex-none" ${widget(StatusBarWidget)}></devtools-widget>
    ` : nothing}
  `, target);
    // clang-format on
    output.attachSplitPanels = (mainWidget, attachDrawer) => {
        if (!drawerSplitWidget) {
            return;
        }
        if (drawerSplitWidget.mainWidget() !== mainWidget) {
            drawerSplitWidget.setMainWidget(mainWidget);
            drawerSplitWidget.setDefaultFocusedChild(mainWidget);
        }
        attachDrawer(drawerSplitWidget);
    };
};
export class InspectorView extends VBox {
    #view;
    #drawerOrientationByDockSetting;
    #drawerSplitViewStateSetting;
    #drawerView;
    #tabDelegate;
    #tabbedLocation;
    tabbedPane;
    #keyDownBound;
    #isVerticalSplit;
    #drawerShowMode;
    #infobars = [];
    #statusBarVisible = false;
    #needsUpdate = true;
    #updatingDrawerState = false;
    #currentPanelLocked;
    #focusRestorer;
    #mainPanelAtDrawerFocus = null;
    #resizeObserver;
    #drawerShowModeBeforeDockSideChange = null;
    #drawerMinimizedBeforeDockSideChange = null;
    #lastEscapeDismissTime = null;
    constructor(element, view = DEFAULT_VIEW) {
        super(element);
        this.#view = view;
        GlassPane.setContainer(this.element);
        this.setMinimumSize(MIN_INSPECTOR_WIDTH_HORIZONTAL_DRAWER, MIN_INSPECTOR_HEIGHT);
        // DevTools sidebar is a vertical split of main tab bar panels and a drawer.
        this.#drawerOrientationByDockSetting =
            Common.Settings.Settings.instance().createSetting('inspector.drawer-orientation-by-dock-mode', {
                [DockMode.BOTTOM]: DrawerOrientation.UNSET,
                [DockMode.SIDE]: DrawerOrientation.UNSET,
                [DockMode.UNDOCKED]: DrawerOrientation.UNSET,
            });
        this.#drawerSplitViewStateSetting = Common.Settings.Settings.instance().createSetting('inspector.drawer-split-view-state', {});
        const initialOrientation = this.#getOrientationForDockMode();
        this.#isVerticalSplit = initialOrientation === DrawerOrientation.VERTICAL;
        this.#drawerShowMode = this.#readSavedDrawerShowMode(this.#isVerticalSplit) ?? "OnlyMain" /* ShowMode.ONLY_MAIN */;
        this.#tabDelegate = new InspectorViewTabDelegate();
        // Create drawer tabbed pane.
        this.#drawerView = new InspectorDrawerView({
            revealDrawer: this.showDrawer.bind(this, {
                focus: false,
                hasTargetDrawer: true,
            }),
            isVisible: () => Boolean(this.#drawerView?.isVisibleForEvents()),
            drawerLabel: i18nString(UIStrings.drawer),
            onToggleMinimized: this.toggleDrawerMinimized.bind(this),
            onHide: this.closeDrawer.bind(this),
            onToggleOrientation: this.toggleDrawerOrientation.bind(this),
            onExpandFromMinimized: this.#expandDrawerFromInteraction.bind(this),
            onMinimizeFromTabInteraction: this.minimizeDrawer.bind(this),
            onTabSelected: this.#tabSelected.bind(this),
            isConsoleOpenInMainAndDrawer: tabId => tabId === 'console-view' && this.tabbedPane.selectedTabId === 'console',
            tabDelegate: this.#tabDelegate,
            enableOrientationToggle: Boolean(Root.Runtime.hostConfig.devToolsFlexibleLayout?.verticalDrawerEnabled),
            isVertical: this.#isVerticalSplit,
            verticalExpandedMinimumWidth: MIN_VERTICAL_DRAWER_WIDTH,
            minimumSizes: {
                inspectorWidthWhenVertical: MIN_INSPECTOR_WIDTH_VERTICAL_DRAWER,
                inspectorWidthWhenHorizontal: MIN_INSPECTOR_WIDTH_HORIZONTAL_DRAWER,
                inspectorHeight: MIN_INSPECTOR_HEIGHT,
            },
            setInspectorMinimumSize: this.setMinimumSize.bind(this),
        });
        // Create main area tabbed pane.
        this.#tabbedLocation = this.#createMainTabbedLocation();
        this.tabbedPane = this.#tabbedLocation.tabbedPane();
        this.#keyDownBound = this.#keyDown.bind(this);
        Host.InspectorFrontendHost.InspectorFrontendHostInstance.events.addEventListener(Host.InspectorFrontendHostAPI.Events.ShowPanel, showPanel.bind(this));
        function showPanel({ data: panelName }) {
            void this.showPanel(panelName);
        }
        if (shouldShowLocaleInfobar()) {
            this.#infobars.push(createLocaleInfobarSpec(() => this.#removeInfobar('locale-mismatch')));
        }
        this.#resizeObserver = new ResizeObserver(this.#observedResize.bind(this));
        DockController.instance().addEventListener("BeforeDockSideChanged" /* DockControllerEvents.BEFORE_DOCK_SIDE_CHANGED */, this.#rememberDrawerStateBeforeDockSideChange, this);
        DockController.instance().addEventListener("DockSideChanged" /* DockControllerEvents.DOCK_SIDE_CHANGED */, this.#applyDrawerOrientationForDockSide, this);
        DockController.instance().addEventListener("AfterDockSideChanged" /* DockControllerEvents.AFTER_DOCK_SIDE_CHANGED */, this.#restoreDrawerStateAfterDockSideChange, this);
        this.#runWithDrawerStateUpdate(() => {
            // Restore minimized state before syncing non-ONLY_MAIN showMode so applyState(..., false)
            // does not clear the persisted 'inspector.drawer-minimized' local setting at startup.
            this.#drawerView.restoreMinimizedStateFromSettings();
            if (this.#drawerView.isMinimized()) {
                this.#drawerShowMode = this.#drawerView.showMode();
                this.#saveDrawerShowMode(this.#drawerShowMode);
            }
            else if (this.#drawerShowMode !== "OnlyMain" /* ShowMode.ONLY_MAIN */) {
                this.#drawerView.applyState(this.#drawerShowMode, false);
            }
        });
        this.performUpdate();
    }
    #runWithDrawerStateUpdate(fn) {
        const wasUpdating = this.#updatingDrawerState;
        this.#updatingDrawerState = true;
        try {
            fn();
        }
        finally {
            this.#updatingDrawerState = wasUpdating;
        }
    }
    requestUpdate() {
        this.#needsUpdate = true;
        super.requestUpdate();
    }
    performUpdate() {
        this.#needsUpdate = false;
        const input = {
            infobars: this.#infobars,
            isVerticalSplit: this.#isVerticalSplit,
            isDrawerOpen: this.#drawerShowMode !== "OnlyMain" /* ShowMode.ONLY_MAIN */,
            statusBarVisible: this.#statusBarVisible,
            onDrawerOpenChanged: this.#onDrawerOpenChanged,
        };
        const output = {};
        this.#view(input, output, this.contentElement);
        this.#runWithDrawerStateUpdate(() => {
            output.attachSplitPanels?.(this.tabbedPane, splitWidget => this.#drawerView.attachSplitWidget(splitWidget));
        });
    }
    #createMainTabbedLocation() {
        const tabbedLocation = ViewManager.instance().createTabbedLocation(Host.InspectorFrontendHost.InspectorFrontendHostInstance.bringToFront.bind(Host.InspectorFrontendHost.InspectorFrontendHostInstance), 'panel', true, true, {
            defaultTab: Root.Runtime.Runtime.queryParam('panel'),
            plusButton: { jslogContext: 'plus-button-panel' },
        });
        const tabbedPane = tabbedLocation.tabbedPane();
        tabbedPane.setMinimumSize(MIN_MAIN_PANEL_WIDTH, 0);
        if (!this.#hasCustomMainPanelOrder(tabbedPane.tabIds())) {
            tabbedPane.setOverflowPriorityTabIds(CORE_MAIN_PANEL_OVERFLOW_PRIORITY);
        }
        tabbedPane.element.classList.add('main-tabbed-pane');
        // The 'Inspect element' and 'Device mode' buttons in the tabs toolbar takes longer to load than
        // the tabs themselves, so a space equal to the buttons' total width is preemptively allocated
        // to prevent to prevent a shift in the tab layout. Note that when DevTools cannot be docked,
        // the Device mode button is not added and so the allocated space is smaller.
        const allocatedSpace = Root.Runtime.conditions.canDock() ? '69px' : '41px';
        tabbedPane.leftToolbar().style.minWidth = allocatedSpace;
        tabbedPane.addEventListener(TabbedPaneEvents.TabSelected, (event) => this.#tabSelected(event.data.tabId), this);
        const selectedTab = tabbedPane.selectedTabId;
        if (selectedTab) {
            UIUserMetrics.instance().panelShown(selectedTab, true);
        }
        tabbedPane.setAccessibleName(i18nString(UIStrings.panels));
        tabbedPane.setTabDelegate(this.#tabDelegate);
        const mainHeaderElement = tabbedPane.headerElement();
        ARIAUtils.markAsNavigation(mainHeaderElement);
        ARIAUtils.setLabel(mainHeaderElement, i18nString(UIStrings.mainToolbar));
        mainHeaderElement.setAttribute('jslog', `${VisualLogging.toolbar('main').track({
            drag: true,
            keydown: 'ArrowUp|ArrowLeft|ArrowDown|ArrowRight|Enter|Space',
        })}`);
        // Store the initial selected panel for use in launch histograms
        UIUserMetrics.instance().setLaunchPanel(tabbedPane.selectedTabId);
        if (Host.InspectorFrontendHost.isUnderTest()) {
            tabbedPane.setAutoSelectFirstItemOnShow(false);
        }
        return tabbedLocation;
    }
    #hasCustomMainPanelOrder(tabIds) {
        const persistedOrder = Common.Settings.Settings.instance().createSetting('panel-tab-order', {}).get();
        const views = ViewManager.instance().viewsForLocation('panel');
        const defaultIndexById = new Map();
        const closeableIds = new Set();
        views.forEach((view, index) => {
            const id = view.viewId();
            defaultIndexById.set(id, index);
            if (view.isCloseable()) {
                closeableIds.add(id);
            }
        });
        // Opening or reopening a closeable panel appends it to the end of
        // `panel-tab-order`, which can put closeable panels out of default order
        // without any manual reorder. Treat the order as customized only when a
        // permanent panel appears out of its default order or a closeable panel
        // was moved ahead of a permanent panel that defaults before it.
        let maxSeenDefaultIndex = -1;
        for (const id of tabIds) {
            if (!Object.hasOwn(persistedOrder, id)) {
                continue;
            }
            const defaultIndex = defaultIndexById.get(id);
            if (defaultIndex === undefined) {
                continue;
            }
            if (closeableIds.has(id)) {
                maxSeenDefaultIndex = Math.max(maxSeenDefaultIndex, defaultIndex);
            }
            else {
                if (defaultIndex < maxSeenDefaultIndex) {
                    return true;
                }
                maxSeenDefaultIndex = defaultIndex;
            }
        }
        return false;
    }
    static instance(opts = { forceNew: null }) {
        const { forceNew, element, view } = opts;
        if (!inspectorViewInstance || forceNew) {
            inspectorViewInstance = new InspectorView(element, view);
        }
        return inspectorViewInstance;
    }
    static maybeGetInspectorViewInstance() {
        return inspectorViewInstance;
    }
    static removeInstance() {
        inspectorViewInstance = null;
    }
    applyDrawerOrientationForDockSideForTest() {
    }
    #applyDrawerOrientationForDockSide() {
        const newOrientation = this.#getOrientationForDockMode();
        this.#applyDrawerOrientation(newOrientation);
        this.applyDrawerOrientationForDockSideForTest();
    }
    #getDockMode() {
        const dockSide = DockController.instance().dockSide();
        if (dockSide === "bottom" /* DockState.BOTTOM */) {
            return DockMode.BOTTOM;
        }
        if (dockSide === "undocked" /* DockState.UNDOCKED */) {
            return DockMode.UNDOCKED;
        }
        return DockMode.SIDE;
    }
    #getOrientationForDockMode() {
        const dockMode = this.#getDockMode();
        const orientationSetting = this.#drawerOrientationByDockSetting.get();
        let orientation = orientationSetting[dockMode];
        if (orientation === DrawerOrientation.UNSET) {
            // Apply defaults: horizontal for side-dock, vertical for bottom-dock.
            orientation = dockMode === DockMode.BOTTOM ? DrawerOrientation.VERTICAL : DrawerOrientation.HORIZONTAL;
        }
        return orientation;
    }
    #drawerOrientationKey(isVertical = this.#isVerticalSplit) {
        return isVertical ? 'vertical' : 'horizontal';
    }
    #readSavedDrawerShowMode(isVertical) {
        return this.#drawerSplitViewStateSetting.get()[this.#drawerOrientationKey(isVertical)]?.showMode;
    }
    #saveDrawerShowMode(showMode) {
        const key = this.#drawerOrientationKey();
        const state = this.#drawerSplitViewStateSetting.get();
        this.#drawerSplitViewStateSetting.set({
            ...state,
            [key]: {
                ...state[key],
                showMode,
            },
        });
    }
    #setDrawerShowMode(showMode) {
        if (this.#drawerShowMode === showMode) {
            return;
        }
        this.#drawerShowMode = showMode;
        this.#saveDrawerShowMode(showMode);
        this.requestUpdate();
    }
    #onDrawerOpenChanged = (isOpen) => {
        if (this.#updatingDrawerState) {
            return;
        }
        this.#applyDrawerState(isOpen ? "Both" /* ShowMode.BOTH */ : "OnlyMain" /* ShowMode.ONLY_MAIN */, this.isDrawerMinimized());
    };
    #applyDrawerOrientation(orientation) {
        const shouldBeVertical = orientation === DrawerOrientation.VERTICAL;
        if (shouldBeVertical === this.#isVerticalSplit && shouldBeVertical === this.#drawerView.isVertical()) {
            return;
        }
        this.#isVerticalSplit = shouldBeVertical;
        this.#runWithDrawerStateUpdate(() => {
            this.#drawerView.setVertical(shouldBeVertical);
        });
        this.#drawerShowMode = this.#drawerView.showMode();
        this.#saveDrawerShowMode(this.#drawerShowMode);
        this.requestUpdate();
    }
    #applyDrawerState(showMode, minimized) {
        this.#runWithDrawerStateUpdate(() => {
            this.#drawerView.applyState(showMode, minimized);
        });
        this.#setDrawerShowMode(this.#drawerView.showMode());
    }
    #observedResize() {
        const rect = this.element.getBoundingClientRect();
        // Set custom properties on the root element so top-layer elements
        // (such as native popovers inside Shadow DOM) can inherit them.
        // Top-layer popovers inside Shadow DOM roots inherit CSS custom properties
        // from documentElement rather than local parent elements or shadow hosts.
        const root = this.element.ownerDocument.documentElement;
        root.style.setProperty('--devtools-window-left', `${rect.left}px`);
        root.style.setProperty('--devtools-window-right', `${window.innerWidth - rect.right}px`);
        root.style.setProperty('--devtools-window-width', `${rect.width}px`);
        root.style.setProperty('--devtools-window-top', `${rect.top}px`);
        root.style.setProperty('--devtools-window-bottom', `${window.innerHeight - rect.bottom}px`);
        root.style.setProperty('--devtools-window-height', `${rect.height}px`);
    }
    #clearWindowLayoutProperties() {
        const root = this.element.ownerDocument.documentElement;
        root.style.removeProperty('--devtools-window-left');
        root.style.removeProperty('--devtools-window-right');
        root.style.removeProperty('--devtools-window-width');
        root.style.removeProperty('--devtools-window-top');
        root.style.removeProperty('--devtools-window-bottom');
        root.style.removeProperty('--devtools-window-height');
    }
    wasShown() {
        super.wasShown();
        if (this.#needsUpdate) {
            this.requestUpdate();
        }
        this.#resizeObserver.observe(this.element);
        this.#observedResize();
        this.element.ownerDocument.addEventListener('keydown', this.#keyDownBound, false);
        this.#applyDrawerOrientationForDockSide();
    }
    willHide() {
        super.willHide();
        this.#resizeObserver.unobserve(this.element);
        this.#clearWindowLayoutProperties();
        this.element.ownerDocument.removeEventListener('keydown', this.#keyDownBound, false);
    }
    #rememberDrawerStateBeforeDockSideChange() {
        this.#drawerShowModeBeforeDockSideChange = this.#drawerView.showMode();
        this.#drawerMinimizedBeforeDockSideChange = this.isDrawerMinimized();
    }
    #restoreDrawerStateAfterDockSideChange() {
        const showMode = this.#drawerShowModeBeforeDockSideChange;
        const minimized = this.#drawerMinimizedBeforeDockSideChange;
        this.#drawerShowModeBeforeDockSideChange = null;
        this.#drawerMinimizedBeforeDockSideChange = null;
        if (showMode === null || minimized === null) {
            return;
        }
        this.#applyDrawerState(showMode, minimized);
    }
    resolveLocation(locationName) {
        if (locationName === 'drawer-view') {
            return this.#drawerView.tabbedLocation;
        }
        if (locationName === 'panel') {
            return this.#tabbedLocation;
        }
        return null;
    }
    async createToolbars() {
        await Promise.all([
            this.tabbedPane.leftToolbar().appendItemsAtLocation('main-toolbar-left'),
            this.tabbedPane.rightToolbar().appendItemsAtLocation('main-toolbar-right'),
        ]);
    }
    addPanel(view) {
        this.#tabbedLocation.appendView(view);
    }
    hasPanel(panelName) {
        return this.tabbedPane.hasTab(panelName);
    }
    async panel(panelName) {
        const view = ViewManager.instance().view(panelName);
        if (!view) {
            throw new Error(`Expected view for panel '${panelName}'`);
        }
        return await view.widget();
    }
    onSuspendStateChanged(allTargetsSuspended) {
        this.#currentPanelLocked = allTargetsSuspended;
        this.tabbedPane.setCurrentTabLocked(this.#currentPanelLocked);
        this.tabbedPane.leftToolbar().setEnabled(!this.#currentPanelLocked);
        this.tabbedPane.rightToolbar().setEnabled(!this.#currentPanelLocked);
    }
    canSelectPanel(panelName) {
        return !this.#currentPanelLocked || this.tabbedPane.selectedTabId === panelName;
    }
    async showPanel(panelName) {
        await ViewManager.instance().showView(panelName);
    }
    setPanelWarnings(tabId, warnings) {
        // Find the tabbed location where the panel lives
        const tabbedPane = this.#getTabbedPaneForTabId(tabId);
        if (tabbedPane) {
            let icon = null;
            if (warnings.length !== 0) {
                const warning = warnings.length === 1 ? warnings[0] : '· ' + warnings.join('\n· ');
                icon = createIcon('warning-filled', 'small');
                icon.classList.add('warning');
                Tooltip.install(icon, warning);
            }
            tabbedPane.setTrailingTabIcon(tabId, icon);
        }
    }
    #getTabbedPaneForTabId(tabId) {
        // Tab exists in the main panel
        if (this.tabbedPane.hasTab(tabId)) {
            return this.tabbedPane;
        }
        // Tab exists in the drawer
        if (this.#drawerView.tabbedPane.hasTab(tabId)) {
            return this.#drawerView.tabbedPane;
        }
        // Tab is not open
        return null;
    }
    currentPanelDeprecated() {
        return (ViewManager.instance().materializedWidget(this.tabbedPane.selectedTabId || ''));
    }
    showDrawer({ focus, hasTargetDrawer }) {
        // Both checks are needed: during an animated hide, drawerVisible()
        // (tabbedPane.isShowing()) remains true until the animation completes and
        // the widget is detached, but sidebarIsShowing() turns false synchronously.
        if (this.#drawerView.drawerVisible() && this.#drawerView.sidebarIsShowing()) {
            // Only expand a minimized drawer when the user explicitly requested
            // focus (e.g. keyboard shortcut or direct action). Programmatic calls
            // (like tab switches) should not auto-expand.
            if (focus && this.isDrawerMinimized()) {
                this.setDrawerMinimized(false);
                ARIAUtils.LiveAnnouncer.alert(i18nString(UIStrings.drawerExpanded));
            }
            return;
        }
        this.#applyDrawerOrientationForDockSide();
        this.#runWithDrawerStateUpdate(() => {
            this.#drawerView.show(hasTargetDrawer);
        });
        this.#setDrawerShowMode(this.#drawerView.showMode());
        if (focus) {
            this.#focusRestorer = new WidgetFocusRestorer(this.#drawerView.tabbedPane);
            this.#mainPanelAtDrawerFocus = this.tabbedPane.selectedTabId;
        }
        else {
            this.#focusRestorer = null;
            this.#mainPanelAtDrawerFocus = null;
        }
        ARIAUtils.LiveAnnouncer.alert(i18nString(UIStrings.drawerShown));
    }
    drawerVisible() {
        return this.#drawerView.drawerVisible();
    }
    minimizeDrawer() {
        if (!this.#drawerView.drawerVisible()) {
            return;
        }
        this.#focusRestorer = null;
        this.#mainPanelAtDrawerFocus = null;
        this.setDrawerMinimized(true);
        ARIAUtils.LiveAnnouncer.alert(i18nString(UIStrings.drawerMinimized));
    }
    closeDrawer() {
        if (!this.#drawerView.drawerVisible()) {
            return;
        }
        // Preserve main panel scroll positions across the drawer layout change.
        const scrollState = this.#captureMainPanelScrollState();
        if (this.#focusRestorer && this.#mainPanelAtDrawerFocus === this.tabbedPane.selectedTabId) {
            this.#focusRestorer.restore();
        }
        this.#focusRestorer = null;
        this.#mainPanelAtDrawerFocus = null;
        this.#runWithDrawerStateUpdate(() => {
            this.#drawerView.hide();
        });
        this.#setDrawerShowMode(this.#drawerView.showMode());
        this.#restoreMainPanelScrollState(scrollState);
        ARIAUtils.LiveAnnouncer.alert(i18nString(UIStrings.drawerHidden));
    }
    toggleDrawerOrientation({ force } = {}) {
        if (!this.#drawerView.drawerVisible()) {
            return;
        }
        const dockMode = this.#getDockMode();
        const currentSettings = this.#drawerOrientationByDockSetting.get();
        let newOrientation;
        if (force) {
            newOrientation = force;
        }
        else {
            const currentOrientation = this.#getOrientationForDockMode();
            newOrientation =
                currentOrientation === DrawerOrientation.VERTICAL ? DrawerOrientation.HORIZONTAL : DrawerOrientation.VERTICAL;
        }
        currentSettings[dockMode] = newOrientation;
        this.#drawerOrientationByDockSetting.set(currentSettings);
        this.#applyDrawerOrientation(newOrientation);
    }
    isUserExplicitlyUpdatedDrawerOrientation() {
        const orientationSetting = this.#drawerOrientationByDockSetting.get();
        const dockMode = this.#getDockMode();
        return orientationSetting[dockMode] !== DrawerOrientation.UNSET;
    }
    setDrawerMinimized(minimized) {
        // Preserve main panel scroll positions across the drawer layout change.
        const scrollState = this.#captureMainPanelScrollState();
        this.#runWithDrawerStateUpdate(() => {
            this.#drawerView.setMinimized(minimized);
        });
        this.#restoreMainPanelScrollState(scrollState);
    }
    // Showing, hiding, or minimizing the drawer causes SplitWidget to
    // manipulate CSS classes and remove inline layout properties, triggering a
    // flexbox reflow that resets scroll positions in the main panel. We capture
    // them before the operation and restore them afterwards to preserve the
    // user's scroll position.
    #captureMainPanelScrollState() {
        const selectedTabId = this.tabbedPane.selectedTabId;
        if (!selectedTabId) {
            return [];
        }
        let panel = null;
        try {
            panel = ViewManager.instance().materializedWidget(selectedTabId);
        }
        catch {
            return [];
        }
        if (!panel) {
            return [];
        }
        const rootElement = panel.element;
        const scrollableElements = [
            rootElement,
            ...rootElement.querySelectorAll('*'),
        ];
        return scrollableElements.filter(element => element.scrollTop !== 0 || element.scrollLeft !== 0)
            .map(element => ({
            element,
            scrollTop: element.scrollTop,
            scrollLeft: element.scrollLeft,
        }));
    }
    #restoreMainPanelScrollState(scrollState) {
        if (!scrollState.length) {
            return;
        }
        this.element.window().requestAnimationFrame(() => {
            for (const { element, scrollTop, scrollLeft } of scrollState) {
                if (!element.isConnected) {
                    continue;
                }
                element.scrollTop = scrollTop;
                element.scrollLeft = scrollLeft;
            }
        });
    }
    drawerSize() {
        return this.#drawerView.drawerSize();
    }
    setDrawerSize(size) {
        this.#drawerView.setDrawerSize(size);
    }
    totalSize() {
        return this.#drawerView.totalSize();
    }
    isDrawerMinimized() {
        return this.#drawerView.isMinimized();
    }
    toggleDrawerMinimized() {
        if (!this.#drawerView.drawerVisible()) {
            // If the drawer is not visible at all, show and expand it.
            this.showDrawer({ focus: true, hasTargetDrawer: false });
            return;
        }
        const minimized = this.isDrawerMinimized();
        if (minimized && this.#drawerView.tabbedPane.selectedTabId === 'console-view' &&
            this.tabbedPane.selectedTabId === 'console') {
            return;
        }
        this.setDrawerMinimized(!minimized);
        if (!minimized) {
            ARIAUtils.LiveAnnouncer.alert(i18nString(UIStrings.drawerMinimized));
        }
        else {
            ARIAUtils.LiveAnnouncer.alert(i18nString(UIStrings.drawerExpanded));
        }
    }
    isDrawerOrientationVertical() {
        return this.#drawerView.isVertical();
    }
    #expandDrawerFromInteraction() {
        this.setDrawerMinimized(false);
        ARIAUtils.LiveAnnouncer.alert(i18nString(UIStrings.drawerExpanded));
    }
    #keyDown(event) {
        if (!KeyboardShortcut.eventHasCtrlEquivalentKey(event) || event.altKey || event.shiftKey) {
            return;
        }
        // Ctrl/Cmd + 1-9 should show corresponding panel.
        const panelShortcutEnabled = Common.Settings.Settings.instance().resolve(SettingsUI.MainSettings.shortcutPanelSwitchSettingDescriptor).get();
        if (panelShortcutEnabled) {
            let panelIndex = -1;
            if (event.keyCode > 0x30 && event.keyCode < 0x3A) {
                panelIndex = event.keyCode - 0x31;
            }
            else if (event.keyCode > 0x60 && event.keyCode < 0x6A && event.location === KeyboardEvent.DOM_KEY_LOCATION_NUMPAD) {
                panelIndex = event.keyCode - 0x61;
            }
            if (panelIndex !== -1) {
                const panelName = this.tabbedPane.tabIds()[panelIndex];
                if (panelName) {
                    if (!Dialog.hasInstance() && !this.#currentPanelLocked) {
                        void this.showPanel(panelName);
                        void VisualLogging.logKeyDown(null, event, `panel-by-index-${panelName}`);
                    }
                    event.consume(true);
                }
            }
        }
    }
    onResize() {
        GlassPane.containerMoved(this.element);
    }
    topResizerElement() {
        return this.tabbedPane.headerElement();
    }
    #tabSelected(tabId) {
        UIUserMetrics.instance().panelShown(tabId, false);
    }
    ownerSplit() {
        const parent = this.parentWidget();
        return parent instanceof SplitWidget ? parent : null;
    }
    minimize() {
        this.ownerSplit()?.setSidebarMinimized(true);
    }
    restore() {
        this.ownerSplit()?.setSidebarMinimized(false);
    }
    #hasInfobar(key) {
        return this.#infobars.some(bar => bar.key === key);
    }
    #addInfobar(spec) {
        this.#infobars = [...this.#infobars, spec];
        this.requestUpdate();
    }
    #removeInfobar(key) {
        if (!this.#hasInfobar(key)) {
            return;
        }
        this.#infobars = this.#infobars.filter(bar => bar.key !== key);
        if (key === 'debugged-tab-reload-required') {
            SDK.TargetManager.TargetManager.instance().removeModelListener(SDK.ResourceTreeModel.ResourceTreeModel, SDK.ResourceTreeModel.Events.PrimaryPageChanged, this.removeDebuggedTabReloadRequiredWarning, this);
        }
        this.requestUpdate();
    }
    displayDebuggedTabReloadRequiredWarning(message) {
        if (!this.#hasInfobar('debugged-tab-reload-required')) {
            this.#addInfobar({
                key: 'debugged-tab-reload-required',
                type: "info" /* InfobarType.INFO */,
                text: message,
                actions: [
                    {
                        text: i18nString(UIStrings.reloadDebuggedTab),
                        delegate: () => {
                            reloadDebuggedTab();
                            this.removeDebuggedTabReloadRequiredWarning();
                        },
                        dismiss: false,
                        buttonVariant: "primary" /* Buttons.Button.Variant.PRIMARY */,
                        jslogContext: 'main.debug-reload',
                    },
                ],
                disableSetting: null,
                jslogContext: 'reload-required',
                onClose: () => this.#removeInfobar('debugged-tab-reload-required'),
            });
            SDK.TargetManager.TargetManager.instance().addModelListener(SDK.ResourceTreeModel.ResourceTreeModel, SDK.ResourceTreeModel.Events.PrimaryPageChanged, this.removeDebuggedTabReloadRequiredWarning, this);
        }
    }
    removeDebuggedTabReloadRequiredWarning() {
        this.#removeInfobar('debugged-tab-reload-required');
    }
    displayReloadRequiredWarning(message) {
        if (!this.#hasInfobar('reload-required') && !this.#hasInfobar('chrome-restart-required')) {
            this.#addInfobar({
                key: 'reload-required',
                type: "info" /* InfobarType.INFO */,
                text: message,
                actions: [
                    {
                        text: i18nString(UIStrings.reloadDevtools),
                        delegate: () => reloadDevTools(),
                        dismiss: false,
                        buttonVariant: "primary" /* Buttons.Button.Variant.PRIMARY */,
                        jslogContext: 'main.debug-reload',
                    },
                ],
                disableSetting: null,
                jslogContext: 'reload-required',
                onClose: () => this.#removeInfobar('reload-required'),
            });
        }
    }
    displayChromeRestartRequiredWarning(message) {
        this.#removeInfobar('reload-required');
        if (!this.#hasInfobar('chrome-restart-required')) {
            this.#addInfobar({
                key: 'chrome-restart-required',
                type: "info" /* InfobarType.INFO */,
                text: message,
                actions: [
                    {
                        text: i18nString(UIStrings.restartChrome),
                        delegate: () => {
                            if (confirm(i18nString(UIStrings.areYouSureYouWantToRestartChrome))) {
                                Host.InspectorFrontendHost.InspectorFrontendHostInstance.requestRestart();
                            }
                        },
                        dismiss: false,
                        buttonVariant: "primary" /* Buttons.Button.Variant.PRIMARY */,
                        jslogContext: 'main.chrome-restart-chrome',
                    },
                ],
                disableSetting: null,
                jslogContext: 'reload-required',
                onClose: () => this.#removeInfobar('chrome-restart-required'),
            });
        }
    }
    displaySelectOverrideFolderInfobar(callback) {
        if (!this.#hasInfobar('select-override-folder')) {
            this.#addInfobar({
                key: 'select-override-folder',
                type: "info" /* InfobarType.INFO */,
                text: i18nString(UIStrings.selectOverrideFolder),
                actions: [
                    {
                        text: i18nString(UIStrings.selectFolder),
                        delegate: () => callback(),
                        dismiss: true,
                        buttonVariant: "tonal" /* Buttons.Button.Variant.TONAL */,
                        jslogContext: 'select-folder',
                    },
                ],
                disableSetting: null,
                jslogContext: 'select-override-folder',
                onClose: () => this.#removeInfobar('select-override-folder'),
            });
        }
    }
    renderStatusBar(visible = true) {
        if (this.#statusBarVisible === visible) {
            return;
        }
        this.#statusBarVisible = visible;
        this.requestUpdate();
        void this.updateComplete.then(() => this.doResize());
    }
    suppressEscapeDrawerToggle() {
        this.#lastEscapeDismissTime = performance.now();
    }
    isEscapeDrawerToggleSuppressed() {
        if (this.#lastEscapeDismissTime === null) {
            return false;
        }
        const elapsed = performance.now() - this.#lastEscapeDismissTime;
        return elapsed >= 0 && elapsed < ESCAPE_DRAWER_SUPPRESSION_WINDOW_MS;
    }
}
function getDisableLocaleInfoBarSetting() {
    return Common.Settings.Settings.instance().createSetting('disable-locale-info-bar', false);
}
function shouldShowLocaleInfobar() {
    if (getDisableLocaleInfoBarSetting().get()) {
        return false;
    }
    // If the language setting is different than 'en-US', the user already
    // used the setting before, so don't show the toolbar.
    const languageSettingValue = Common.Settings.Settings.instance().resolve(SettingsUI.MainSettings.languageSettingDescriptor).get();
    if (languageSettingValue !== 'en-US') {
        return false;
    }
    // When the selected DevTools locale differs from the locale of the browser UI, we want to notify
    // users only once, that they have the opportunity to adjust DevTools locale to match Chrome's locale.
    return !i18n.DevToolsLocale.localeLanguagesMatch(navigator.language, languageSettingValue) &&
        i18n.DevToolsLocale.DevToolsLocale.instance().languageIsSupportedByDevTools(navigator.language);
}
function createLocaleInfobarSpec(onDismiss) {
    const devtoolsLocale = i18n.DevToolsLocale.DevToolsLocale.instance();
    const closestSupportedLocale = devtoolsLocale.lookupClosestDevToolsLocale(navigator.language);
    const locale = new Intl.Locale(closestSupportedLocale);
    const closestSupportedLanguageInCurrentLocale = new Intl.DisplayNames([devtoolsLocale.locale], { type: 'language' }).of(locale.language || 'en') || 'English';
    const languageSetting = Common.Settings.Settings.instance().resolve(SettingsUI.MainSettings.languageSettingDescriptor);
    return {
        key: 'locale-mismatch',
        type: "info" /* InfobarType.INFO */,
        text: i18nString(UIStrings.devToolsLanguageMissmatch, { PH1: closestSupportedLanguageInCurrentLocale }),
        actions: [
            {
                text: i18nString(UIStrings.setToBrowserLanguage),
                delegate: () => {
                    languageSetting.set('browserLanguage');
                    getDisableLocaleInfoBarSetting().set(true);
                    reloadDevTools();
                },
                dismiss: true,
                jslogContext: 'set-to-browser-language',
            },
            {
                text: i18nString(UIStrings.setToSpecificLanguage, { PH1: closestSupportedLanguageInCurrentLocale }),
                delegate: () => {
                    languageSetting.set(closestSupportedLocale);
                    getDisableLocaleInfoBarSetting().set(true);
                    reloadDevTools();
                },
                dismiss: true,
                jslogContext: 'set-to-specific-language',
            },
        ],
        disableSetting: getDisableLocaleInfoBarSetting(),
        jslogContext: 'language-mismatch',
        // Closing the infobar with the close button or Esc also answers it, so that
        // we notify users only once.
        onClose: () => {
            getDisableLocaleInfoBarSetting().set(true);
            onDismiss();
        },
    };
}
function reloadDevTools() {
    if (DockController.instance().canDock() && DockController.instance().dockSide() === "undocked" /* DockState.UNDOCKED */) {
        Host.InspectorFrontendHost.InspectorFrontendHostInstance.setIsDocked(true, function () { });
    }
    Host.InspectorFrontendHost.InspectorFrontendHostInstance.reattach(() => window.location.reload());
}
function reloadDebuggedTab() {
    void ActionRegistry.instance().getAction('inspector-main.reload').execute();
}
export class ActionDelegate {
    handleAction(_context, actionId, opts) {
        switch (actionId) {
            case 'main.toggle-drawer': {
                const keyboardEvent = opts?.['keyboardEvent'];
                if (keyboardEvent instanceof KeyboardEvent && Platform.KeyboardUtilities.isEscKey(keyboardEvent) &&
                    InspectorView.instance().isEscapeDrawerToggleSuppressed()) {
                    return false;
                }
                if (InspectorView.instance().drawerVisible()) {
                    InspectorView.instance().closeDrawer();
                }
                else {
                    InspectorView.instance().showDrawer({
                        focus: true,
                        hasTargetDrawer: false,
                    });
                }
                return true;
            }
            case 'main.toggle-drawer-orientation':
                InspectorView.instance().toggleDrawerOrientation();
                return true;
            case 'main.next-tab':
                InspectorView.instance().tabbedPane.selectNextTab();
                InspectorView.instance().tabbedPane.focus();
                return true;
            case 'main.previous-tab':
                InspectorView.instance().tabbedPane.selectPrevTab();
                InspectorView.instance().tabbedPane.focus();
                return true;
        }
        return false;
    }
}
export class InspectorViewTabDelegate {
    closeTabs(tabbedPane, ids) {
        tabbedPane.closeTabs(ids, true);
    }
    moveToDrawer(tabId) {
        Host.userMetrics.actionTaken(Host.UserMetrics.Action.TabMovedToDrawer);
        ViewManager.instance().moveView(tabId, 'drawer-view');
    }
    moveToMainTabBar(tabId) {
        Host.userMetrics.actionTaken(Host.UserMetrics.Action.TabMovedToMainPanel);
        ViewManager.instance().moveView(tabId, 'panel');
    }
    onContextMenu(tabId, contextMenu) {
        // Special case for console, we don't show the movable context panel for this two tabs
        if (tabId === 'console' || tabId === 'console-view') {
            return;
        }
        const locationName = ViewManager.instance().locationNameForViewId(tabId);
        if (locationName === 'drawer-view') {
            contextMenu.defaultSection().appendItem(i18nString(UIStrings.moveToMainTabBar), this.moveToMainTabBar.bind(this, tabId), { jslogContext: 'move-to-top' });
        }
        else {
            contextMenu.defaultSection().appendItem(i18nString(UIStrings.moveToDrawer), this.moveToDrawer.bind(this, tabId), { jslogContext: 'move-to-bottom' });
        }
    }
}
//# sourceMappingURL=InspectorView.js.map
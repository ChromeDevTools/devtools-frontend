// Copyright 2019 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
/* eslint-disable @devtools/no-imperative-dom-api */
import './Toolbar.js';
import * as Common from '../../core/common/common.js';
import * as Host from '../../core/host/host.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as Platform from '../../core/platform/platform.js';
import * as Root from '../../core/root/root.js';
import { createIcon } from '../kit/kit.js';
import { nothing, render } from '../lit/lit.js';
import * as VisualLogging from '../visual_logging/visual_logging.js';
import * as ARIAUtils from './ARIAUtils.js';
import * as PlusButton from './PlusButton.js';
import { StackedPane } from './StackedPane.js';
import { Events as TabbedPaneEvents, TabbedPane } from './TabbedPane.js';
import { ToolbarMenuButton } from './Toolbar.js';
import { getLocalizedViewLocationCategory, getRegisteredLocationResolvers, getRegisteredViewExtensions, maybeRemoveViewExtension, registerLocationResolver, registerViewExtension, resetViewRegistration, ViewLocationCategory, ViewLocationValues, ViewPersistence, } from './ViewRegistration.js';
import { VBox } from './Widget.js';
const UIStrings = {
    /**
     * @description Accessible label for a panel view container.
     * @example {Sensors} PH1
     */
    sPanel: '{PH1} panel',
};
const str_ = i18n.i18n.registerUIStrings('ui/legacy/ViewManager.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);
export const defaultOptionsForTabs = {
    security: true,
    freestyler: true,
};
export class PreRegisteredView {
    viewRegistration;
    universe;
    widgetPromise;
    constructor(viewRegistration, universe) {
        this.viewRegistration = viewRegistration;
        this.universe = universe;
        this.widgetPromise = null;
    }
    title() {
        return this.viewRegistration.title();
    }
    commandPrompt() {
        return this.viewRegistration.commandPrompt();
    }
    isCloseable() {
        return this.viewRegistration.persistence === "closeable" /* ViewPersistence.CLOSEABLE */;
    }
    isPreviewFeature() {
        return Boolean(this.viewRegistration.isPreviewFeature);
    }
    featurePromotionId() {
        return this.viewRegistration.featurePromotionId;
    }
    iconName() {
        return this.viewRegistration.iconName;
    }
    isTransient() {
        return this.viewRegistration.persistence === "transient" /* ViewPersistence.TRANSIENT */;
    }
    viewId() {
        return this.viewRegistration.id;
    }
    location() {
        return this.viewRegistration.location;
    }
    order() {
        return this.viewRegistration.order;
    }
    settings() {
        return this.viewRegistration.settings;
    }
    tags() {
        if (this.viewRegistration.tags) {
            // Get localized keys and separate by null character to prevent fuzzy matching from matching across them.
            return this.viewRegistration.tags.map(tag => tag()).join('\0');
        }
        return undefined;
    }
    persistence() {
        return this.viewRegistration.persistence;
    }
    async toolbarItems() {
        if (!this.viewRegistration.hasToolbar) {
            return nothing;
        }
        const provider = await this.widget();
        return provider.toolbarItems();
    }
    widget() {
        if (this.widgetPromise === null) {
            if (!this.universe) {
                throw new Error(`Creating views via ViewManager requires a Foundation.Universe (view: ${this.viewRegistration.id})`);
            }
            this.widgetPromise = this.viewRegistration.loadView(this.universe);
        }
        return this.widgetPromise;
    }
    async disposeView() {
        if (this.widgetPromise === null) {
            return;
        }
        const widget = await this.widgetPromise;
        await widget.ownerViewDisposed();
    }
    experiment() {
        return this.viewRegistration.experiment;
    }
    condition() {
        return this.viewRegistration.condition;
    }
}
let viewManagerInstance;
export var Events;
(function (Events) {
    Events["VIEW_VISIBILITY_CHANGED"] = "ViewVisibilityChanged";
})(Events || (Events = {}));
export class ViewManager extends Common.ObjectWrapper.ObjectWrapper {
    views = new Map();
    locationNameByViewId = new Map();
    locationOverrideSetting;
    preRegisteredViews = [];
    // TODO(crbug.com/458180550): Pass the universe unconditionally once tests no longer rely
    //   on `instance()` to create ViewManagers lazily in after/afterEach blocks.
    constructor(universe) {
        super();
        // Read override setting for location
        this.locationOverrideSetting = Common.Settings.Settings.instance().createSetting('views-location-override', {});
        const preferredExtensionLocations = this.locationOverrideSetting.get();
        // Views may define their initial ordering within a location. When the user has not reordered, we use the
        // default ordering as defined by the views themselves.
        const viewsByLocation = new Map();
        for (const view of getRegisteredViewExtensions()) {
            const location = view.location || 'none';
            const views = viewsByLocation.get(location) || [];
            views.push(new PreRegisteredView(view, universe));
            viewsByLocation.set(location, views);
        }
        let sortedViewExtensions = [];
        for (const views of viewsByLocation.values()) {
            views.sort((firstView, secondView) => {
                const firstViewOrder = firstView.order();
                const secondViewOrder = secondView.order();
                if (firstViewOrder !== undefined && secondViewOrder !== undefined) {
                    return firstViewOrder - secondViewOrder;
                }
                return 0;
            });
            sortedViewExtensions = sortedViewExtensions.concat(views);
        }
        for (const view of sortedViewExtensions) {
            const viewId = view.viewId();
            const location = view.location();
            if (this.views.has(viewId)) {
                throw new Error(`Duplicate view id '${viewId}'`);
            }
            if (!Platform.StringUtilities.isExtendedKebabCase(viewId)) {
                throw new Error(`Invalid view ID '${viewId}'`);
            }
            this.views.set(viewId, view);
            this.preRegisteredViews.push(view);
            // Use the preferred user location if available
            const locationName = preferredExtensionLocations[viewId] || location;
            this.locationNameByViewId.set(viewId, locationName);
        }
    }
    static instance(opts = { forceNew: null }) {
        const { forceNew, universe } = opts;
        if (!viewManagerInstance || forceNew) {
            viewManagerInstance = new ViewManager(universe);
        }
        return viewManagerInstance;
    }
    static removeInstance() {
        viewManagerInstance = undefined;
    }
    static createToolbar(toolbarItems) {
        if (toolbarItems === nothing) {
            return null;
        }
        const toolbar = document.createElement('devtools-toolbar');
        // eslint-disable-next-line @devtools/no-lit-render-outside-of-view
        render(toolbarItems, toolbar);
        return toolbar;
    }
    static setWidgetForView(view, widget) {
        widgetForView.set(view, widget);
    }
    getRegisteredViewExtensions() {
        return this.preRegisteredViews;
    }
    locationNameForViewId(viewId) {
        const locationName = this.locationNameByViewId.get(viewId);
        if (!locationName) {
            throw new Error(`No location name for view with id ${viewId}`);
        }
        return locationName;
    }
    /**
     * Moves a view to a new location
     */
    moveView(viewId, locationName, options) {
        const defaultOptions = { shouldSelectTab: true, overrideSaving: false };
        const { shouldSelectTab, overrideSaving } = options || defaultOptions;
        if (!viewId || !locationName) {
            return;
        }
        const view = this.view(viewId);
        if (!view) {
            return;
        }
        if (!overrideSaving) {
            // Update the inner map of locations
            this.locationNameByViewId.set(viewId, locationName);
            // Update the settings of location overwrites
            const locations = this.locationOverrideSetting.get();
            locations[viewId] = locationName;
            this.locationOverrideSetting.set(locations);
        }
        // Find new location and show view there
        void this.resolveLocation(locationName).then(location => {
            if (!location) {
                throw new Error('Move view: Could not resolve location for view: ' + viewId);
            }
            location.reveal();
            return location.showView(view, undefined, /* userGesture*/ true, /* omitFocus*/ false, shouldSelectTab);
        });
    }
    revealView(view) {
        const location = locationForView.get(view);
        if (!location) {
            return Promise.resolve();
        }
        location.reveal();
        return location.showView(view);
    }
    /**
     * Show view in location
     */
    showViewInLocation(viewId, locationName, shouldSelectTab = true) {
        this.moveView(viewId, locationName, {
            shouldSelectTab,
            overrideSaving: true,
        });
    }
    view(viewId) {
        const view = this.views.get(viewId);
        if (!view) {
            throw new Error(`No view with id ${viewId} found!`);
        }
        return view;
    }
    materializedWidget(viewId) {
        const view = this.views.get(viewId);
        if (!view) {
            return null;
        }
        return widgetForView.get(view) || null;
    }
    hasView(viewId) {
        return this.views.has(viewId);
    }
    async showView(viewId, userGesture, omitFocus) {
        const view = this.views.get(viewId);
        if (!view) {
            console.error('Could not find view for id: \'' + viewId + '\' ' + new Error().stack);
            return;
        }
        const location = locationForView.get(view) ?? await this.resolveLocation(this.locationNameByViewId.get(viewId));
        if (!location) {
            throw new Error('Could not resolve location for view: ' + viewId);
        }
        location.reveal();
        await location.showView(view, undefined, userGesture, omitFocus);
    }
    isViewVisible(viewId) {
        const view = this.views.get(viewId);
        if (!view) {
            return false;
        }
        const location = locationForView.get(view);
        if (!location) {
            return false;
        }
        return location.isViewVisible(view);
    }
    async resolveLocation(location) {
        if (!location) {
            return null;
        }
        const registeredResolvers = getRegisteredLocationResolvers().filter(resolver => resolver.name === location);
        if (registeredResolvers.length > 1) {
            throw new Error('Duplicate resolver for location: ' + location);
        }
        if (registeredResolvers.length) {
            const resolver = await registeredResolvers[0].loadResolver();
            return resolver.resolveLocation(location);
        }
        throw new Error('Unresolved location: ' + location);
    }
    createTabbedLocation(revealCallback, location, restoreSelection, allowReorder, options) {
        return new TabbedLocation(this, revealCallback, location, restoreSelection, allowReorder, options);
    }
    createStackLocation(revealCallback, location, jslogContext) {
        return new StackLocation(this, revealCallback, location, jslogContext);
    }
    hasViewsForLocation(location) {
        return Boolean(this.viewsForLocation(location).length);
    }
    viewsForLocation(location) {
        const result = [];
        for (const [id, view] of this.views.entries()) {
            if (this.locationNameByViewId.get(id) === location) {
                result.push(view);
            }
        }
        return result;
    }
}
const widgetForView = new WeakMap();
export class ContainerWidget extends VBox {
    #view;
    materializePromise;
    constructor(element, view) {
        super(element instanceof HTMLElement ? element : undefined);
        this.element.classList.add('flex-auto', 'view-container', 'overflow-auto');
        this.element.tabIndex = -1;
        ARIAUtils.markAsTabpanel(this.element);
        this.setDefaultFocusedElement(this.element);
        if (element && !(element instanceof HTMLElement)) {
            this.view = element;
        }
        else if (view) {
            this.view = view;
        }
    }
    get view() {
        if (!this.#view) {
            throw new Error('ContainerWidget is missing a view');
        }
        return this.#view;
    }
    set view(view) {
        if (this.#view === view) {
            return;
        }
        this.#view = view;
        ARIAUtils.setLabel(this.element, i18nString(UIStrings.sPanel, { PH1: view.title() }));
    }
    materialize() {
        if (this.materializePromise) {
            return this.materializePromise;
        }
        const promises = [];
        // TODO(crbug.com/1006759): Transform to async-await
        promises.push(this.view.toolbarItems().then(toolbarItems => {
            const toolbarElement = ViewManager.createToolbar(toolbarItems);
            if (toolbarElement) {
                this.element.insertBefore(toolbarElement, this.element.firstChild);
            }
        }));
        promises.push(this.view.widget().then(widget => {
            // Move focus from |this| to loaded |widget| if any.
            const shouldFocus = this.element.hasFocus();
            this.setDefaultFocusedElement(null);
            ViewManager.setWidgetForView(this.view, widget);
            widget.show(this.element);
            if (shouldFocus) {
                widget.focus();
            }
        }));
        this.materializePromise = Promise.all(promises).then(() => { });
        return this.materializePromise;
    }
    wasShown() {
        super.wasShown();
        void this.materialize().then(() => {
            const widget = widgetForView.get(this.view);
            if (widget) {
                widget.show(this.element);
                this.wasShownForTest();
            }
        });
    }
    wasShownForTest() {
        // This method is sniffed in tests.
    }
}
class Location {
    manager;
    revealCallback;
    #widget;
    constructor(manager, widget, revealCallback) {
        this.manager = manager;
        this.revealCallback = revealCallback;
        this.#widget = widget;
    }
    widget() {
        return this.#widget;
    }
    reveal() {
        if (this.revealCallback) {
            this.revealCallback();
        }
    }
    showView(_view, _insertBefore, _userGesture, _omitFocus, _shouldSelectTab) {
        throw new Error('not implemented');
    }
    removeView(_view) {
        throw new Error('not implemented');
    }
    isViewVisible(_view) {
        throw new Error('not implemented');
    }
}
const locationForView = new WeakMap();
class TabbedLocation extends Location {
    #tabbedPane;
    location;
    allowReorder;
    closeableTabSetting;
    tabOrderSetting;
    lastSelectedTabSetting;
    defaultTab;
    isLocationVisible;
    views = new Map();
    constructor(manager, revealCallback, location, restoreSelection, allowReorder, options) {
        const tabbedPane = options?.tabbedPaneFactory ? options.tabbedPaneFactory() : new TabbedPane();
        if (allowReorder) {
            tabbedPane.setAllowTabReorder(true);
        }
        super(manager, tabbedPane, revealCallback);
        this.location = location;
        this.#tabbedPane = tabbedPane;
        this.allowReorder = allowReorder;
        this.#tabbedPane.addEventListener(TabbedPaneEvents.TabSelected, this.tabSelected, this);
        this.#tabbedPane.addEventListener(TabbedPaneEvents.TabClosed, this.tabClosed, this);
        this.#tabbedPane.addEventListener(TabbedPaneEvents.PaneVisibilityChanged, this.tabbedPaneVisibilityChanged, this);
        this.closeableTabSetting = Common.Settings.Settings.instance().createSetting('closeable-tabs', {});
        // As we give tabs the capability to be closed we also need to add them to the setting so they are still open
        // until the user decide to close them
        this.setOrUpdateCloseableTabsSetting();
        this.tabOrderSetting = Common.Settings.Settings.instance().createSetting(location + '-tab-order', {});
        this.#tabbedPane.addEventListener(TabbedPaneEvents.TabOrderChanged, this.persistTabOrder, this);
        if (restoreSelection) {
            this.lastSelectedTabSetting = Common.Settings.Settings.instance().createSetting(location + '-selected-tab', '');
        }
        this.defaultTab = options?.defaultTab;
        this.isLocationVisible = options?.isLocationVisible;
        // Install before `appendApplicableItems` so the very first layout pass
        // reserves width for the button and we avoid a reflow that snaps the
        // last tab into the overflow menu.
        if (options?.plusButton && Root.Runtime.hostConfig.devToolsPlusButton?.enabled) {
            PlusButton.installPlusButton({
                tabbedPane: this.#tabbedPane,
                location: this.location,
                // Use the local `views` map (not `manager.viewsForLocation`) so
                // cross-location moves added via `appendView` are reflected.
                views: () => this.views.values(),
                manager: this.manager,
                showView: view => {
                    this.showView(view, undefined, /* userGesture */ true).catch(err => console.error(err));
                },
            }, options.plusButton);
        }
        if (location) {
            this.appendApplicableItems(location);
        }
    }
    setOrUpdateCloseableTabsSetting() {
        // Update the setting value, we respect the closed state decided by the user
        // and append the new tabs with value of true so they are shown open
        const newClosable = {
            ...defaultOptionsForTabs,
            ...this.closeableTabSetting.get(),
        };
        this.closeableTabSetting.set(newClosable);
    }
    widget() {
        return this.#tabbedPane;
    }
    tabbedPane() {
        return this.#tabbedPane;
    }
    enableMoreTabsButton() {
        const moreTabsButton = new ToolbarMenuButton(this.appendTabsToMenu.bind(this), /* isIconDropdown */ true, undefined, 'more-tabs', 'dots-vertical');
        this.#tabbedPane.leftToolbar().appendToolbarItem(moreTabsButton);
        return moreTabsButton;
    }
    appendApplicableItems(locationName) {
        const views = this.manager.viewsForLocation(locationName);
        if (this.allowReorder) {
            let i = 0;
            const persistedOrders = this.tabOrderSetting.get();
            const orders = new Map();
            for (const view of views) {
                orders.set(view.viewId(), persistedOrders[view.viewId()] || (++i) * TabbedLocation.orderStep);
            }
            views.sort((a, b) => orders.get(a.viewId()) - orders.get(b.viewId()));
        }
        for (const view of views) {
            const id = view.viewId();
            this.views.set(id, view);
            locationForView.set(view, this);
            if (view.isTransient()) {
                continue;
            }
            if (!view.isCloseable()) {
                this.appendTab(view);
            }
            else if (this.closeableTabSetting.get()[id]) {
                this.appendTab(view);
            }
        }
        // If a default tab was provided we open or select it
        if (this.defaultTab) {
            if (this.#tabbedPane.hasTab(this.defaultTab)) {
                // If the tabbed pane already has the tab we just have to select it
                this.#tabbedPane.selectTab(this.defaultTab);
            }
            else {
                // If the tab is not present already it can be because:
                // it doesn't correspond to this tabbed location
                // or because it is closed
                const view = Array.from(this.views.values()).find(view => view.viewId() === this.defaultTab);
                if (view) {
                    // defaultTab is indeed part of the views for this tabbed location
                    void this.showView(view);
                }
            }
        }
        else if (this.lastSelectedTabSetting && this.#tabbedPane.hasTab(this.lastSelectedTabSetting.get())) {
            this.#tabbedPane.selectTab(this.lastSelectedTabSetting.get());
        }
    }
    appendTabsToMenu(contextMenu) {
        const views = Array.from(this.views.values());
        views.sort((viewa, viewb) => viewa.title().localeCompare(viewb.title()));
        for (const view of views) {
            const title = view.title();
            if (view.viewId() === 'issues-pane') {
                contextMenu.defaultSection().appendItem(title, () => {
                    Host.userMetrics.issuesPanelOpenedFrom(Host.UserMetrics.IssueOpener.HAMBURGER_MENU);
                    void this.showView(view, undefined, true);
                }, { jslogContext: 'issues-pane' });
                continue;
            }
            const isPreviewFeature = view.isPreviewFeature();
            contextMenu.defaultSection().appendItem(title, this.showView.bind(this, view, undefined, true), { isPreviewFeature, jslogContext: view.viewId() });
        }
    }
    appendTab(view, index) {
        this.#tabbedPane.appendTab(view.viewId(), view.title(), new ContainerWidget(view), undefined, false, view.isCloseable() || view.isTransient(), view.isPreviewFeature(), index);
        const iconName = view.iconName();
        if (iconName) {
            const icon = createIcon(iconName);
            this.#tabbedPane.setTabIcon(view.viewId(), icon);
        }
    }
    appendView(view, insertBefore) {
        if (this.#tabbedPane.hasTab(view.viewId())) {
            return;
        }
        const oldLocation = locationForView.get(view);
        if (oldLocation && oldLocation !== this) {
            oldLocation.removeView(view);
        }
        locationForView.set(view, this);
        this.manager.views.set(view.viewId(), view);
        this.views.set(view.viewId(), view);
        let index = undefined;
        const tabIds = this.#tabbedPane.tabIds();
        if (this.allowReorder) {
            const orderSetting = this.tabOrderSetting.get();
            const order = orderSetting[view.viewId()];
            for (let i = 0; order && i < tabIds.length; ++i) {
                if (orderSetting[tabIds[i]] && orderSetting[tabIds[i]] > order) {
                    index = i;
                    break;
                }
            }
        }
        else if (insertBefore) {
            for (let i = 0; i < tabIds.length; ++i) {
                if (tabIds[i] === insertBefore.viewId()) {
                    index = i;
                    break;
                }
            }
        }
        this.appendTab(view, index);
        if (view.isCloseable()) {
            const tabs = this.closeableTabSetting.get();
            const tabId = view.viewId();
            if (!tabs[tabId]) {
                tabs[tabId] = true;
                this.closeableTabSetting.set(tabs);
            }
        }
        this.persistTabOrder();
    }
    async showView(view, insertBefore, userGesture, omitFocus, shouldSelectTab = true) {
        this.appendView(view, insertBefore);
        if (shouldSelectTab) {
            this.#tabbedPane.selectTab(view.viewId(), userGesture);
        }
        if (!omitFocus) {
            this.#tabbedPane.focus();
        }
        const widget = this.#tabbedPane.tabView(view.viewId());
        await widget.materialize();
    }
    removeView(view) {
        if (!this.#tabbedPane.hasTab(view.viewId())) {
            return;
        }
        locationForView.delete(view);
        this.manager.views.delete(view.viewId());
        this.#tabbedPane.closeTab(view.viewId());
        this.views.delete(view.viewId());
    }
    isViewVisible(view) {
        const locationVisible = this.isLocationVisible ? this.isLocationVisible() : this.#tabbedPane.isShowing();
        return locationVisible && this.#tabbedPane.selectedTabId === view.viewId();
    }
    tabbedPaneVisibilityChanged(event) {
        if (!this.#tabbedPane.selectedTabId) {
            return;
        }
        this.manager.dispatchEventToListeners("ViewVisibilityChanged" /* Events.VIEW_VISIBILITY_CHANGED */, {
            location: this.location,
            revealedViewId: event.data.isVisible ? this.#tabbedPane.selectedTabId : undefined,
            hiddenViewId: event.data.isVisible ? undefined : this.#tabbedPane.selectedTabId,
        });
    }
    tabSelected(event) {
        const { tabId, prevTabId, isUserGesture } = event.data;
        if (this.lastSelectedTabSetting && isUserGesture) {
            this.lastSelectedTabSetting.set(tabId);
        }
        this.manager.dispatchEventToListeners("ViewVisibilityChanged" /* Events.VIEW_VISIBILITY_CHANGED */, {
            location: this.location,
            revealedViewId: tabId,
            hiddenViewId: prevTabId,
        });
    }
    tabClosed(event) {
        const { tabId } = event.data;
        const tabs = this.closeableTabSetting.get();
        if (tabs[tabId]) {
            tabs[tabId] = false;
            this.closeableTabSetting.set(tabs);
        }
        const view = this.views.get(tabId);
        if (view) {
            void view.disposeView();
        }
    }
    persistTabOrder() {
        const tabIds = this.#tabbedPane.tabIds();
        const tabOrders = {};
        for (let i = 0; i < tabIds.length; i++) {
            tabOrders[tabIds[i]] = (i + 1) * TabbedLocation.orderStep;
        }
        const oldTabOrder = this.tabOrderSetting.get();
        const oldTabArray = Object.keys(oldTabOrder);
        oldTabArray.sort((a, b) => oldTabOrder[a] - oldTabOrder[b]);
        let lastOrder = 0;
        for (const key of oldTabArray) {
            if (key in tabOrders) {
                lastOrder = tabOrders[key];
                continue;
            }
            tabOrders[key] = ++lastOrder;
        }
        this.tabOrderSetting.set(tabOrders);
    }
    static orderStep = 10; // Keep in sync with descriptors.
}
export class StackLocation extends Location {
    stackedPane;
    location;
    #isVisible;
    constructor(manager, revealCallback, location, jslogContext, initialVisibility = true) {
        const stackedPane = new StackedPane(ViewManager.createToolbar, ViewManager.setWidgetForView, (viewId, isExpanded) => {
            if (this.#isVisible) {
                manager.dispatchEventToListeners("ViewVisibilityChanged" /* Events.VIEW_VISIBILITY_CHANGED */, {
                    location: this.location,
                    revealedViewId: isExpanded ? viewId : undefined,
                    hiddenViewId: isExpanded ? undefined : viewId,
                });
            }
        });
        stackedPane.element.setAttribute('jslog', `${VisualLogging.pane(jslogContext || 'sidebar').track({ resize: true })}`);
        super(manager, stackedPane, revealCallback);
        this.location = location || '';
        this.stackedPane = stackedPane;
        this.#isVisible = initialVisibility;
        if (location) {
            this.appendApplicableItems(location);
        }
    }
    /**
     * Blink web tests read this map. It keeps the API of the former container
     * widgets. Do not use it in DevTools code.
     */
    get expandableContainers() {
        const containers = new Map();
        for (const [viewId, section] of this.stackedPane.expandableContainers) {
            containers.set(viewId, {
                element: section,
                contentElement: section.shadowRoot?.getElementById('container') ?? section,
                expand: async () => {
                    const view = this.manager.views.get(viewId);
                    if (view) {
                        await this.stackedPane.expandView(view);
                    }
                },
            });
        }
        return containers;
    }
    notifyVisibilityChanged(isVisible) {
        if (this.#isVisible === isVisible) {
            return;
        }
        this.#isVisible = isVisible;
        for (const [viewId, container] of this.stackedPane.expandableContainers) {
            if (container.open) {
                this.manager.dispatchEventToListeners("ViewVisibilityChanged" /* Events.VIEW_VISIBILITY_CHANGED */, {
                    location: this.location,
                    revealedViewId: isVisible ? viewId : undefined,
                    hiddenViewId: isVisible ? undefined : viewId,
                });
            }
        }
    }
    appendView(view, insertBefore) {
        const oldLocation = locationForView.get(view);
        if (oldLocation && oldLocation !== this) {
            oldLocation.removeView(view);
        }
        locationForView.set(view, this);
        this.manager.views.set(view.viewId(), view);
        this.stackedPane.appendView(view, insertBefore);
    }
    async showView(view, insertBefore) {
        this.appendView(view, insertBefore);
        await this.stackedPane.expandView(view);
    }
    removeView(view) {
        this.stackedPane.removeView(view);
        locationForView.delete(view);
        this.manager.views.delete(view.viewId());
    }
    isViewVisible(view) {
        return this.#isVisible && this.stackedPane.isViewExpanded(view.viewId());
    }
    appendApplicableItems(locationName) {
        for (const view of this.manager.viewsForLocation(locationName)) {
            this.appendView(view);
        }
    }
}
export { getLocalizedViewLocationCategory, getRegisteredLocationResolvers, maybeRemoveViewExtension, registerLocationResolver, registerViewExtension, resetViewRegistration, ViewLocationCategory, ViewLocationValues, ViewPersistence, };
//# sourceMappingURL=ViewManager.js.map
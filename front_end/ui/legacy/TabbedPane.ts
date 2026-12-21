// Copyright 2010 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

/* eslint-disable @devtools/no-imperative-dom-api, @devtools/no-lit-render-outside-of-view */

import * as Common from '../../core/common/common.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as Platform from '../../core/platform/platform.js';
import * as Buttons from '../../ui/components/buttons/buttons.js';
import {type LitTemplate, nothing, render} from '../../ui/lit/lit.js';
import * as VisualLogging from '../../ui/visual_logging/visual_logging.js';
import * as Geometry from '../geometry/geometry.js';
import {createIcon, Icon} from '../kit/kit.js';

import * as ARIAUtils from './ARIAUtils.js';
import {ContextMenu} from './ContextMenu.js';
import tabbedPaneStyles from './tabbedPane.css.js';
import type {Toolbar} from './Toolbar.js';
import {Tooltip} from './Tooltip.js';
import {installDragHandle} from './UIUtils.js';
import {type AnyWidget, registerWidgetConfig, VBox, Widget, widgetConfig, WidgetElement} from './Widget.js';
import {Events as ZoomManagerEvents, ZoomManager} from './ZoomManager.js';

const UIStrings = {
  /**
   * @description Tooltip and accessible label for the more tabs dropdown button in a tab strip.
   */
  moreTabs: 'More tabs',
  /**
   * @description Tooltip text and accessible label for the close button on a tab in a tab strip.
   * @example {Console} PH1
   */
  closeS: 'Close {PH1}',
  /**
   * @description Context menu item to close the selected tab in a tab strip.
   */
  close: 'Close',
  /**
   * @description Context menu item to close other tabs in a tab strip.
   */
  closeOthers: 'Close others',
  /**
   * @description Context menu item to close all tabs to the right of the selected tab in a tab strip.
   */
  closeTabsToTheRight: 'Close tabs to the right',
  /**
   * @description Context menu item to close all tabs in a tab strip.
   */
  closeAll: 'Close all',
  /**
   * @description Tooltip text and accessible label indicating that a tab contains a preview feature.
   */
  previewFeature: 'Preview feature',

  /**
   * @description Context menu item to move a tab to the right in a tab strip.
   */
  moveTabRight: 'Move right',
  /**
   * @description Context menu item to move a tab to the left in a tab strip.
   */
  moveTabLeft: 'Move left',
} as const;

const str_ = i18n.i18n.registerUIStrings('ui/legacy/TabbedPane.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);

export interface TabInfo {
  id: string;
  title: string;
  view: AnyWidget;
  tabTooltip?: string;
  badge?: string|null;
  isCloseable?: boolean;
  previewFeature?: boolean;
  index?: number;
  jslogContext?: string;
  enabled?: boolean;
  selected?: boolean;
}

const TabbedPaneBase: Common.ObjectWrapper.EventMixin<EventTypes, typeof VBox> = Common.ObjectWrapper.eventMixin(
    VBox,
);

export class TabbedPane extends TabbedPaneBase {
  readonly #headerElement: HTMLElement;
  protected readonly headerContentsElement: HTMLElement;
  tabSlider: HTMLDivElement;
  readonly tabsElement: HTMLElement;
  readonly #contentElement: HTMLElement;
  #tabs: TabbedPaneTab[];
  private readonly tabsHistory: TabbedPaneTab[];
  tabsById: Map<string, TabbedPaneTab>;
  private currentTabLocked: boolean;
  autoSelectFirstItemOnShow: boolean;
  private triggerDropDownTimeout: number|null;
  private dropDownButton: HTMLDivElement;
  private currentDevicePixelRatio: number;
  private shrinkableTabs?: boolean;
  private verticalTabLayout?: boolean;
  private closeableTabs?: boolean;
  private delegate?: TabbedPaneTabDelegate;
  private currentTab?: TabbedPaneTab;
  private sliderEnabled?: boolean;
  private placeholderElement?: Element|LitTemplate;
  private focusedPlaceholderElement?: Element;
  private placeholderContainerElement?: HTMLElement;
  private lastSelectedOverflowTab?: TabbedPaneTab;
  private measuredDropDownButtonWidth?: number;
  #leftToolbar?: Toolbar;
  #rightToolbar?: Toolbar;
  #trailingSlot!: HTMLSlotElement;
  #compactToolbar = false;
  #appliedCompactToolbar = false;
  #lastHeaderContentsWidth?: number;
  readonly #headerResizeObserver = new ResizeObserver(entries => {
    const entry = entries[entries.length - 1];
    const width = entry?.borderBoxSize?.[0]?.inlineSize ?? entry?.contentRect.width;
    const height = entry?.borderBoxSize?.[0]?.blockSize ?? entry?.contentRect.height;
    if (width !== undefined && (width > 0 || (height !== undefined && height > 0)) && !this.verticalTabLayout) {
      const compactThreshold = (this.measuredDropDownButtonWidth || 26) + 10;
      if (!this.#compactToolbar && width < compactThreshold) {
        this.#compactToolbar = true;
      } else if (this.#compactToolbar && width > compactThreshold + 200) {
        this.#compactToolbar = false;
      }
    }
    if (width !== undefined && width === this.#lastHeaderContentsWidth &&
        this.#compactToolbar === this.#appliedCompactToolbar) {
      return;
    }
    this.requestUpdate();
  });
  #lastDispatchedHiddenTabIds = '';
  #overflowPriorityTabIds: readonly string[] = [];
  #scrollSelectedTabIntoView = false;
  readonly #zoomManager = ZoomManager.instance();
  allowTabReorder?: boolean;
  private automaticReorder?: boolean;

  constructor(element?: HTMLElement) {
    super(element, {useShadowDom: true});
    this.registerRequiredCSS(tabbedPaneStyles);
    this.element.classList.add('tabbed-pane');
    this.contentElement.classList.add('tabbed-pane-shadow');
    this.element.classList.add('flex-auto', 'vbox');
    this.contentElement.classList.add('flex-auto', 'vbox');
    this.contentElement.tabIndex = -1;
    this.setDefaultFocusedElement(this.contentElement);
    this.#headerElement = this.contentElement.createChild('div', 'tabbed-pane-header');
    const leftSlot = document.createElement('slot');
    leftSlot.name = 'left';
    leftSlot.classList.add('tabbed-pane-left-toolbar');
    this.#headerElement.appendChild(leftSlot);

    this.headerContentsElement = this.#headerElement.createChild('div', 'tabbed-pane-header-contents');

    const rightSlot = document.createElement('slot');
    rightSlot.name = 'right';
    rightSlot.classList.add('tabbed-pane-right-toolbar');
    this.#headerElement.appendChild(rightSlot);

    this.tabSlider = document.createElement('div');
    this.tabSlider.classList.add('tabbed-pane-tab-slider');
    this.tabsElement = this.headerContentsElement.createChild('div', 'tabbed-pane-header-tabs');

    // Declarative slot for a trailing affordance (e.g. a plus button).
    // When something is assigned to this slot, the legacy overflow
    // chevron is suppressed and the slotted element's width is reserved
    // during overflow detection so it always stays visible. The slot
    // itself has `display: contents` and so contributes no layout box
    // when empty.
    this.#trailingSlot = document.createElement('slot');
    this.#trailingSlot.name = 'trailing-button';
    this.#trailingSlot.classList.add('tabbed-pane-trailing-button');
    this.headerContentsElement.appendChild(this.#trailingSlot);
    this.#trailingSlot.addEventListener('slotchange', () => this.requestUpdate());

    this.tabsElement.setAttribute('role', 'tablist');
    this.tabsElement.addEventListener('keydown', this.keyDown.bind(this), false);
    this.#contentElement = this.contentElement.createChild('div', 'tabbed-pane-content');
    this.#contentElement.createChild('slot');
    this.#tabs = [];
    this.tabsHistory = [];
    this.tabsById = new Map();
    this.currentTabLocked = false;
    this.autoSelectFirstItemOnShow = true;

    this.triggerDropDownTimeout = null;
    this.dropDownButton = this.createDropDownButton();
    this.currentDevicePixelRatio = window.devicePixelRatio;
    this.makeTabSlider();
  }

  setAccessibleName(name: string): void {
    ARIAUtils.setLabel(this.tabsElement, name);
  }

  setCurrentTabLocked(locked: boolean): void {
    this.currentTabLocked = locked;
    this.#headerElement.classList.toggle('locked', this.currentTabLocked);
  }

  setAutoSelectFirstItemOnShow(autoSelect: boolean): void {
    this.autoSelectFirstItemOnShow = autoSelect;
  }

  get visibleView(): AnyWidget|null {
    return this.currentTab ? this.currentTab.view : null;
  }

  tabIds(): string[] {
    return this.#tabs.map(tab => tab.id);
  }

  tabIndex(tabId: string): number {
    return this.#tabs.findIndex(tab => tab.id === tabId);
  }

  tabViews(): AnyWidget[] {
    return this.#tabs.map(tab => tab.view);
  }

  tabView(tabId: string): AnyWidget|null {
    const tab = this.tabsById.get(tabId);
    return tab ? tab.view : null;
  }

  get selectedTabId(): string|null {
    return this.currentTab ? this.currentTab.id : null;
  }

  setShrinkableTabs(shrinkableTabs: boolean): void {
    this.shrinkableTabs = shrinkableTabs;
  }

  makeVerticalTabLayout(): void {
    this.verticalTabLayout = true;
    this.setTabSlider(false);
    this.contentElement.classList.add('vertical-tab-layout');
    this.invalidateConstraints();
  }

  setCloseableTabs(closeableTabs: boolean): void {
    this.closeableTabs = closeableTabs;
  }

  #focusHeader = false;

  get focusHeader(): boolean {
    return this.#focusHeader;
  }

  set focusHeader(focusHeader: boolean) {
    this.#focusHeader = focusHeader;
  }

  override focus(): void {
    if (this.#focusHeader) {
      this.performUpdate();
      this.focusSelectedTabHeader();
      return;
    }
    if (this.visibleView) {
      this.visibleView.focus();
    } else {
      this.contentElement.focus();
    }
  }

  focusSelectedTabHeader(): void {
    const selectedTab = this.currentTab;
    if (selectedTab) {
      selectedTab.tabElement.focus();
    }
  }

  headerElement(): Element {
    return this.#headerElement;
  }

  tabbedPaneContentElement(): Element {
    return this.#contentElement;
  }

  setTabDelegate(delegate: TabbedPaneTabDelegate): void {
    const tabs = this.#tabs.slice();
    for (let i = 0; i < tabs.length; ++i) {
      tabs[i].setDelegate(delegate);
    }
    this.delegate = delegate;
  }

  appendTab(id: string, tabTitle: string, view: AnyWidget, tabTooltip?: string, userGesture?: boolean,
            isCloseable?: boolean, isPreviewFeature?: boolean, index?: number, jslogContext?: string): void {
    const closeable = typeof isCloseable === 'boolean' ? isCloseable : Boolean(this.closeableTabs);
    const tab =
        new TabbedPaneTab(this, id, tabTitle, closeable, Boolean(isPreviewFeature), view, tabTooltip, jslogContext);
    tab.setDelegate((this.delegate as TabbedPaneTabDelegate));
    console.assert(!this.tabsById.has(id), `Tabbed pane already contains a tab with id '${id}'`);
    this.tabsById.set(id, tab);
    tab.tabElement.tabIndex = -1;
    tab.tabElement.setAttribute(
        'jslog', `${VisualLogging.panelTabHeader().track({click: true, drag: true}).context(tab.jslogContext)}`);
    if (index !== undefined) {
      this.#tabs.splice(index, 0, tab);
    } else {
      this.#tabs.push(tab);
    }
    this.tabsHistory.push(tab);
    if (this.tabsHistory[0] === tab && this.isShowing() && this.autoSelectFirstItemOnShow) {
      this.selectTab(tab.id, userGesture);
    }
    this.requestUpdate();
  }

  closeTab(id: string, userGesture?: boolean): void {
    this.closeTabs([id], userGesture);
  }

  closeTabs(ids: string[], userGesture?: boolean): void {
    if (ids.length === 0) {
      return;
    }

    const focused = this.hasFocus();
    for (let i = 0; i < ids.length; ++i) {
      this.#closeTab(ids[i], userGesture);
    }
    this.requestUpdate();
    if (this.tabsHistory.length) {
      this.selectTab(this.tabsHistory[0].id, false);
    }
    if (focused) {
      this.focus();
    }
  }

  #closeTab(id: string, userGesture?: boolean): true|undefined {
    const tab = this.tabsById.get(id);
    if (!tab) {
      return;
    }
    if (userGesture && !tab.closeable) {
      return;
    }
    if (this.currentTab?.id === id) {
      this.hideCurrentTab();
    }

    this.tabsById.delete(id);

    this.tabsHistory.splice(this.tabsHistory.indexOf(tab), 1);
    this.#tabs.splice(this.#tabs.indexOf(tab), 1);
    if (this.lastSelectedOverflowTab === tab) {
      delete this.lastSelectedOverflowTab;
    }
    if (tab.shown) {
      this.hideTabElement(tab);
    }
    tab.clearSlots();

    const eventData: EventData = {tabId: id, view: tab.view, isUserGesture: userGesture};
    this.dispatchEventToListeners(Events.TabClosed, eventData);
    return true;
  }

  hasTab(tabId: string): boolean {
    return this.tabsById.has(tabId);
  }

  otherTabs(id: string): string[] {
    const result = [];
    for (let i = 0; i < this.#tabs.length; ++i) {
      if (this.#tabs[i].id !== id) {
        result.push(this.#tabs[i].id);
      }
    }
    return result;
  }

  tabsToTheRight(id: string): string[] {
    let index = -1;
    for (let i = 0; i < this.#tabs.length; ++i) {
      if (this.tabs[i].id === id) {
        index = i;
        break;
      }
    }
    if (index === -1) {
      return [];
    }
    return this.#tabs.slice(index + 1).map(function(tab) {
      return tab.id;
    });
  }

  private viewHasFocus(): boolean {
    if (this.visibleView?.hasFocus()) {
      return true;
    }
    const root = this.contentElement.getComponentRoot();
    return root instanceof Document && this.contentElement === root.activeElement;
  }

  selectTab(id: string, userGesture?: boolean, forceFocus?: boolean): boolean {
    if (this.currentTabLocked) {
      return false;
    }
    const focused = this.viewHasFocus();
    const tab = this.tabsById.get(id);
    if (!tab) {
      return false;
    }

    this.lastSelectedOverflowTab = tab;

    const eventData: EventData = {
      prevTabId: this.currentTab ? this.currentTab.id : undefined,
      tabId: id,
      view: tab.view,
      isUserGesture: userGesture,
    };
    this.dispatchEventToListeners(Events.TabInvoked, eventData);
    if (this.currentTab?.id === id) {
      return true;
    }

    this.suspendInvalidations();
    this.hideCurrentTab();
    this.showTab(tab);
    this.resumeInvalidations();
    this.currentTab = tab;
    this.#scrollSelectedTabIntoView = true;

    this.tabsHistory.splice(this.tabsHistory.indexOf(tab), 1);
    this.tabsHistory.splice(0, 0, tab);

    this.requestUpdate();
    if (focused || forceFocus) {
      this.focus();
    }

    this.dispatchEventToListeners(Events.TabSelected, eventData);
    return true;
  }

  selectNextTab(): void {
    const index = this.#tabs.indexOf((this.currentTab as TabbedPaneTab));
    const nextIndex = Platform.NumberUtilities.mod(index + 1, this.#tabs.length);
    this.selectTab(this.#tabs[nextIndex].id, true);
  }

  selectPrevTab(): void {
    const index = this.#tabs.indexOf((this.currentTab as TabbedPaneTab));
    const nextIndex = Platform.NumberUtilities.mod(index - 1, this.#tabs.length);
    this.selectTab(this.#tabs[nextIndex].id, true);
  }

  getTabIndex(id: string): number {
    const index = this.#tabs.indexOf((this.tabsById.get(id) as TabbedPaneTab));
    return index;
  }

  moveTabBackward(id: string, index: number): void {
    const tab = this.tabsById.get(id);
    if (!tab) {
      return;
    }
    this.insertBefore(tab, index - 1);
    this.updateTabSlider();
  }

  moveTabForward(id: string, index: number): void {
    const tab = this.tabsById.get(id);
    if (!tab) {
      return;
    }
    this.insertBefore(tab, index + 2);
    this.updateTabSlider();
  }

  lastOpenedTabIds(tabsCount: number): string[] {
    function tabToTabId(tab: TabbedPaneTab): string {
      return tab.id;
    }

    return this.tabsHistory.slice(0, tabsCount).map(tabToTabId);
  }

  setTabIcon(id: string, icon: Icon|null): void {
    const tab = this.tabsById.get(id);
    if (!tab) {
      return;
    }
    tab.setIcon(icon);
    this.requestUpdate();
  }

  setTrailingTabIcon(id: string, icon: Icon|LitTemplate|null): void {
    const tab = this.tabsById.get(id);
    if (!tab) {
      return;
    }
    tab.setSuffixElement(icon);
  }

  setSuffixElement(id: string, suffixElement: HTMLElement|LitTemplate|null): void {
    const tab = this.tabsById.get(id);
    if (!tab) {
      return;
    }
    tab.setSuffixElement(suffixElement);
    this.requestUpdate();
  }

  setBadge(id: string, content: string|null): void {
    const badge = document.createElement('span');
    badge.textContent = content;
    badge.classList.add('badge');
    this.setSuffixElement(id, content ? badge : null);
  }

  setTabEnabled(id: string, enabled: boolean): void {
    const tab = this.tabsById.get(id);
    if (tab) {
      tab.tabElement.classList.toggle('disabled', !enabled);
    }
  }

  tabIsDisabled(id: string): boolean {
    return !this.tabIsEnabled(id);
  }

  tabIsEnabled(id: string): boolean {
    const tab = this.tabsById.get(id);
    const disabled = tab?.tabElement.classList.contains('disabled') ?? false;
    return !disabled;
  }

  private zoomChanged(): void {
    this.clearMeasuredWidths();
    if (this.isShowing()) {
      this.requestUpdate();
    }
  }

  protected clearMeasuredWidths(): void {
    delete this.measuredDropDownButtonWidth;
    for (let i = 0; i < this.#tabs.length; ++i) {
      delete this.#tabs[i].measuredWidth;
    }
  }

  changeTabTitle(id: string, tabTitle: string, tabTooltip?: string): void {
    const tab = this.tabsById.get(id);
    if (tab && tabTooltip !== undefined) {
      tab.tooltip = tabTooltip;
    }
    if (tab && tab.title !== tabTitle) {
      tab.title = tabTitle;
      ARIAUtils.setLabel(tab.tabElement, tabTitle);
      this.requestUpdate();
    }
  }

  changeTabView(id: string, view: AnyWidget): void {
    const tab = this.tabsById.get(id);
    if (!tab || tab.view === view) {
      return;
    }

    this.suspendInvalidations();
    const isSelected = this.currentTab?.id === id;
    const shouldFocus = tab.view.hasFocus();
    if (isSelected) {
      this.hideTab(tab);
    }
    tab.view = view;
    if (isSelected) {
      this.showTab(tab);
    }
    if (shouldFocus) {
      tab.view.focus();
    }
    this.resumeInvalidations();
  }

  get tabs(): TabInfo[] {
    return this.#tabs.map(tab => ({
                            id: tab.id,
                            title: tab.title,
                            view: tab.view,
                            tabTooltip: tab.tooltip,
                            isCloseable: tab.closeable,
                            previewFeature: tab.previewFeature,
                            index: this.#tabs.indexOf(tab),
                            jslogContext: tab.jslogContext,
                            enabled: this.tabIsEnabled(tab.id),
                            selected: this.currentTab?.id === tab.id,
                          }));
  }

  override onResize(): void {
    if (this.currentDevicePixelRatio !== window.devicePixelRatio) {
      // Force recalculation of all tab widths on a DPI change
      this.clearMeasuredWidths();
      this.currentDevicePixelRatio = window.devicePixelRatio;
    }
    this.requestUpdate();
  }

  headerResized(): void {
    this.requestUpdate();
  }

  override wasShown(): void {
    super.wasShown();
    // Re-run overflow detection whenever the available space for tabs
    // changes while shown. Disconnecting on hide avoids firing post-detach
    // ResizeObserver updates after the pane leaves the DOM.
    this.#headerResizeObserver.observe(this.headerContentsElement);
    this.#zoomManager.addEventListener(ZoomManagerEvents.ZOOM_CHANGED, this.zoomChanged, this);
    // The zoom factor might have changed while the pane was hidden.
    this.clearMeasuredWidths();
    const effectiveTab = this.currentTab || this.tabsHistory[0];
    if (effectiveTab && this.autoSelectFirstItemOnShow) {
      this.selectTab(effectiveTab.id);
    }
    this.#scrollSelectedTabIntoView = Boolean(this.currentTab);
    this.requestUpdate();
    this.dispatchEventToListeners(Events.PaneVisibilityChanged, {isVisible: true});
  }

  override willHide(): void {
    super.willHide();
    this.#headerResizeObserver.disconnect();
    this.#compactToolbar = false;
    if (this.#appliedCompactToolbar) {
      this.#appliedCompactToolbar = false;
      this.#headerElement.style.removeProperty('--tabbed-pane-compact-toolbar');
    }
    this.#lastHeaderContentsWidth = undefined;
    this.#zoomManager.removeEventListener(ZoomManagerEvents.ZOOM_CHANGED, this.zoomChanged, this);
  }

  override wasHidden(): void {
    this.dispatchEventToListeners(Events.PaneVisibilityChanged, {isVisible: false});
  }

  makeTabSlider(): void {
    if (this.verticalTabLayout) {
      return;
    }
    this.setTabSlider(true);
  }

  private setTabSlider(enable: boolean): void {
    this.sliderEnabled = enable;
    this.tabSlider.classList.toggle('enabled', enable);
  }

  override calculateConstraints(): Geometry.Constraints {
    let constraints = super.calculateConstraints();
    const minContentConstraints = new Geometry.Constraints(new Geometry.Size(0, 0), new Geometry.Size(50, 50));
    constraints = constraints.widthToMax(minContentConstraints).heightToMax(minContentConstraints);
    if (this.verticalTabLayout) {
      constraints = constraints.addWidth(new Geometry.Constraints(new Geometry.Size(120, 0)));
    } else {
      constraints = constraints.addHeight(new Geometry.Constraints(new Geometry.Size(0, 30)));
    }
    return constraints;
  }

  setPlaceholderElement(element: Element|LitTemplate, focusedElement?: Element): void {
    this.placeholderElement = element;
    if (focusedElement) {
      this.focusedPlaceholderElement = focusedElement;
    }
    if (this.placeholderContainerElement) {
      if (element instanceof Element) {
        render(nothing, this.placeholderContainerElement);
        this.placeholderContainerElement.removeChildren();
        this.placeholderContainerElement.appendChild(element);
      } else {
        render(element, this.placeholderContainerElement);
      }
    }
  }

  async waitForTabElementUpdate(): Promise<void> {
    this.performUpdate();
  }

  override performUpdate(): void {
    if (this.isHidden()) {
      return;
    }

    // Apply compact toolbar state here (in rAF) rather than synchronously inside
    // #headerResizeObserver, which would resize headerContentsElement mid-delivery
    // and trigger "ResizeObserver loop completed with undelivered notifications".
    if (this.#compactToolbar !== this.#appliedCompactToolbar) {
      this.#appliedCompactToolbar = this.#compactToolbar;
      if (this.#compactToolbar) {
        this.#headerElement.style.setProperty('--tabbed-pane-compact-toolbar', '1');
      } else {
        this.#headerElement.style.removeProperty('--tabbed-pane-compact-toolbar');
      }
    }

    if (!this.#tabs.length) {
      this.#contentElement.classList.add('has-no-tabs');
      if (this.placeholderElement && !this.placeholderContainerElement) {
        this.placeholderContainerElement = this.#contentElement.createChild('div', 'tabbed-pane-placeholder fill');
        if (this.placeholderElement instanceof Element) {
          this.placeholderContainerElement.appendChild(this.placeholderElement);
        } else {
          render(this.placeholderElement, this.placeholderContainerElement);
        }
        if (this.focusedPlaceholderElement) {
          this.setDefaultFocusedElement(this.focusedPlaceholderElement);
        }
      }
    } else {
      this.#contentElement.classList.remove('has-no-tabs');
      if (this.placeholderContainerElement) {
        this.placeholderContainerElement.remove();
        this.setDefaultFocusedElement(this.contentElement);
        delete this.placeholderContainerElement;
      }
    }

    // Read container widths before any measurement/DOM writes to avoid forced reflows.
    const totalWidth = this.totalWidth();
    const slottedTrailing = this.#trailingSlot.assignedElements()[0];
    const slottedTrailingWidth = slottedTrailing ? slottedTrailing.getBoundingClientRect().width : undefined;

    const measuredWidths = this.measureDropDownAndTabWidths();
    this.#lastHeaderContentsWidth = totalWidth;

    this.updateWidths(measuredWidths, totalWidth);
    const reservedWidth = slottedTrailingWidth ?? (this.measuredDropDownButtonWidth || 0);
    this.updateTabsDropDown(totalWidth, reservedWidth);
    this.#scrollSelectedTabIntoViewIfNeeded();
    this.updateTabSlider();
  }

  #scrollSelectedTabIntoViewIfNeeded(): void {
    if (!this.#scrollSelectedTabIntoView) {
      return;
    }
    this.#scrollSelectedTabIntoView = false;
    if (!this.verticalTabLayout || !this.currentTab?.shown) {
      return;
    }
    const container = this.headerContentsElement;
    if (container.scrollHeight <= container.clientHeight) {
      return;
    }
    // Adjust scrollTop directly instead of calling scrollIntoView(), which
    // would also scroll outer ancestor containers. Include the tabs container's
    // padding so the focus outline is not clipped at the scroll edge.
    const tabsStyle = getComputedStyle(this.tabsElement);
    const paddingTop = parseFloat(tabsStyle.paddingTop) || 0;
    const paddingBottom = parseFloat(tabsStyle.paddingBottom) || 0;
    const containerRect = container.getBoundingClientRect();
    const tabRect = this.currentTab.tabElement.getBoundingClientRect();
    if (tabRect.top - paddingTop < containerRect.top) {
      container.scrollTop -= containerRect.top - (tabRect.top - paddingTop);
    } else if (tabRect.bottom + paddingBottom > containerRect.bottom) {
      container.scrollTop += (tabRect.bottom + paddingBottom) - containerRect.bottom;
    }
  }
  private hideTabElement(tab: TabbedPaneTab): void {
    this.tabsElement.removeChild(tab.tabElement);
    tab.shown = false;
  }

  private createDropDownButton(): HTMLDivElement {
    const dropDownContainer = document.createElement('div');
    dropDownContainer.classList.add('tabbed-pane-header-tabs-drop-down-container');
    dropDownContainer.setAttribute('jslog', `${VisualLogging.dropDown('more-tabs').track({click: true})}`);
    const chevronIcon = createIcon('chevron-double-right', 'chevron-icon');
    const moreTabsString = i18nString(UIStrings.moreTabs);
    dropDownContainer.title = moreTabsString;
    ARIAUtils.markAsMenuButton(dropDownContainer);
    ARIAUtils.setLabel(dropDownContainer, moreTabsString);
    ARIAUtils.setExpanded(dropDownContainer, false);
    dropDownContainer.tabIndex = 0;
    dropDownContainer.appendChild(chevronIcon);
    dropDownContainer.addEventListener('click', this.dropDownClicked.bind(this));
    dropDownContainer.addEventListener('keydown', this.dropDownKeydown.bind(this));
    dropDownContainer.addEventListener('mousedown', event => {
      if (event.button !== 0 || this.triggerDropDownTimeout) {
        return;
      }
      this.triggerDropDownTimeout = window.setTimeout(this.dropDownClicked.bind(this, event), 200);
    });
    return dropDownContainer;
  }

  private dropDownClicked(event: MouseEvent): void {
    if (event.button !== 0) {
      return;
    }
    if (this.triggerDropDownTimeout) {
      clearTimeout(this.triggerDropDownTimeout);
      this.triggerDropDownTimeout = null;
    }
    const rect = this.dropDownButton.getBoundingClientRect();
    const menu = new ContextMenu(event, {
      x: rect.left,
      y: rect.bottom,
      onSoftMenuClosed: () => {
        ARIAUtils.setExpanded(this.dropDownButton, false);
      },
    });
    for (const tab of this.#tabs) {
      if (tab.shown) {
        continue;
      }
      if (this.numberOfTabsShown() === 0 && this.tabsHistory[0] === tab) {
        menu.defaultSection().appendCheckboxItem(tab.title, this.dropDownMenuItemSelected.bind(this, tab),
                                                 {checked: true, jslogContext: tab.jslogContext});
      } else {
        menu.defaultSection().appendItem(tab.title, this.dropDownMenuItemSelected.bind(this, tab),
                                         {jslogContext: tab.jslogContext});
      }
    }
    void menu.show().then(() => ARIAUtils.setExpanded(this.dropDownButton, menu.isHostedMenuOpen()));
  }

  private dropDownKeydown(event: KeyboardEvent): void {
    if (Platform.KeyboardUtilities.isEnterOrSpaceKey(event)) {
      this.dropDownButton.click();
      event.consume(true);
    }
  }

  private dropDownMenuItemSelected(tab: TabbedPaneTab): void {
    this.selectTab(tab.id, true, true);
  }

  private totalWidth(): number {
    return this.headerContentsElement.getBoundingClientRect().width;
  }

  private numberOfTabsShown(): number {
    let numTabsShown = 0;
    for (const tab of this.#tabs) {
      if (tab.shown) {
        numTabsShown++;
      }
    }
    return numTabsShown;
  }

  private updateTabsDropDown(totalWidth: number, reservedWidth: number): void {
    const tabsToShowIndexes = this.tabsToShowIndexes(this.#tabs, this.tabsHistory, totalWidth, reservedWidth);
    if (this.lastSelectedOverflowTab && this.numberOfTabsShown() !== tabsToShowIndexes.length) {
      delete this.lastSelectedOverflowTab;
      this.updateTabsDropDown(totalWidth, reservedWidth);
      return;
    }

    for (let i = 0; i < this.#tabs.length; ++i) {
      if (this.#tabs[i].shown && tabsToShowIndexes.indexOf(i) === -1) {
        this.hideTabElement(this.#tabs[i]);
      }
    }
    // Synchronize the DOM order of the visible tab row to match
    // `tabsToShowIndexes`. `insertBefore` moves a node if it is
    // already in the DOM (preserving focus/selection) and inserts
    // it otherwise, so a single pass handles both newly-visible
    // tabs and reorderings of currently-visible tabs without any
    // imperative DOM manipulation from callers like `moveTab`.
    for (let i = 0; i < tabsToShowIndexes.length; ++i) {
      const tab = this.#tabs[tabsToShowIndexes[i]];
      if (this.tabsElement.children[i] !== tab.tabElement) {
        this.tabsElement.insertBefore(tab.tabElement, this.tabsElement.children[i] ?? null);
      }
      if (!tab.shown) {
        tab.shown = true;
        tab.slotsAttached();
      }
    }

    this.maybeShowDropDown(tabsToShowIndexes.length !== this.#tabs.length, totalWidth);
    this.#dispatchOverflowTabsChangedIfNeeded();
  }

  private maybeShowDropDown(hasMoreTabs: boolean, totalWidth: number): void {
    // The legacy chevron is suppressed when a trailing-button slot is
    // populated; the slotted element takes its place.
    const shouldShow = this.#trailingSlot.assignedElements().length === 0 && hasMoreTabs &&
        totalWidth >= (this.measuredDropDownButtonWidth || 0);
    if (shouldShow && !this.dropDownButton.parentElement) {
      this.headerContentsElement.appendChild(this.dropDownButton);
    } else if (!shouldShow && this.dropDownButton.parentElement) {
      this.headerContentsElement.removeChild(this.dropDownButton);
    }
  }

  /**
   * Dispatches an `overflow-tabs-changed` DOM event whenever the set of
   * hidden (overflowed) tabs changes. The event bubbles and is composed
   * so consumers slotted into `trailing-button` can listen via the
   * standard `addEventListener` / lit-html `@overflow-tabs-changed=`
   * syntax. Payload (`event.detail.hiddenTabs`) lists hidden tabs in
   * tab order.
   *
   * `updateTabsDropDown()` runs on every layout/resize tick (including
   * ResizeObserver callbacks on the toolbars), but in the steady state
   * the overflow set rarely changes. Dedup against the last dispatched
   * tab-id list so consumers (e.g. a plus button rendering the hidden
   * tabs in its menu) are not re-notified on every paint.
   */
  #dispatchOverflowTabsChangedIfNeeded(): void {
    const hidden = this.hiddenTabs();
    const key = hidden.map(t => t.id).join('\u0000');
    if (key === this.#lastDispatchedHiddenTabIds) {
      return;
    }
    this.#lastDispatchedHiddenTabIds = key;
    this.dispatchDOMEvent(new CustomEvent('overflow-tabs-changed', {
      bubbles: true,
      composed: true,
      detail: {hiddenTabs: hidden},
    }));
  }

  /**
   * Returns the tabs that are currently hidden because of overflow, in
   * tab order. Mirrors the payload of the `overflow-tabs-changed` event.
   */
  hiddenTabs(): Array<{id: string, title: string, jslogContext?: string}> {
    return this.#tabs.filter(tab => !tab.shown).map(tab => ({
                                                      id: tab.id,
                                                      title: tab.title,
                                                      jslogContext: tab.jslogContext,
                                                    }));
  }

  /**
   * Returns the index in tab order of the last currently-shown (visible) tab,
   * or -1 if no tab is currently shown.
   */
  lastShownTabIndex(): number {
    for (let i = this.#tabs.length - 1; i >= 0; --i) {
      if (this.#tabs[i].shown) {
        return i;
      }
    }
    return -1;
  }

  /**
   * Reorders `tabId` to position `newIndex` in the tab list. Unlike
   * {@link insertBefore}, this does not require the tab to currently be in
   * the DOM (overflowed tabs are detached). The change is persisted via the
   * {@link Events.TabOrderChanged} event so the new order survives across
   * DevTools reloads.
   */
  moveTab(tabId: string, newIndex: number): void {
    const tab = this.tabsById.get(tabId);
    if (!tab) {
      return;
    }
    const oldIndex = this.#tabs.indexOf(tab);
    if (oldIndex === -1) {
      return;
    }
    // `newIndex` is the desired final index of the tab. The maximum
    // valid final index for an existing item is `length - 1`; clamp
    // here so the no-op early return below catches calls like
    // `moveTab(lastTabId, 999)` instead of doing redundant work and
    // firing a spurious TabOrderChanged event.
    const targetIndex = Math.max(0, Math.min(newIndex, this.#tabs.length - 1));
    if (oldIndex === targetIndex && (this.#overflowPriorityTabIds.length === 0 || tab.shown)) {
      return;
    }
    if (oldIndex !== targetIndex) {
      this.#tabs.splice(oldIndex, 1);
      // After the splice-remove the array is one shorter, so inserting at
      // `targetIndex` lands the tab at exactly the requested final index
      // regardless of move direction.
      this.#tabs.splice(targetIndex, 0, tab);
    }
    this.#clearOverflowPriorityOnReorder(tab);
    // The visible row's DOM order is reconciled declaratively in
    // `updateTabsDropDown()` (scheduled by `requestUpdate()` below),
    // so no imperative DOM reordering is needed here.
    const eventData: EventData = {tabId: tab.id, view: tab.view};
    this.dispatchEventToListeners(Events.TabOrderChanged, eventData);
    this.requestUpdate();
  }

  private measureDropDownAndTabWidths(): number[] {
    const needsDropDownMeasure = !this.measuredDropDownButtonWidth;
    const tabsToMeasure = this.#tabs.filter(tab => typeof tab.measuredWidth !== 'number');

    if (needsDropDownMeasure || tabsToMeasure.length) {
      if (needsDropDownMeasure) {
        this.dropDownButton.classList.add('measuring');
        this.headerContentsElement.appendChild(this.dropDownButton);
      }

      const measuringTabElements = new Map<HTMLElement, TabbedPaneTab>();
      if (tabsToMeasure.length) {
        this.tabsElement.style.setProperty('width', '2000px');
        for (const tab of tabsToMeasure) {
          const measuringTabElement = tab.createTabElement(/* measure */ true);
          measuringTabElements.set(measuringTabElement, tab);
          this.tabsElement.appendChild(measuringTabElement);
        }
      }

      // Perform all measurements in a single layout pass.
      if (needsDropDownMeasure) {
        const width = this.dropDownButton.getBoundingClientRect().width;
        if (width > 0) {
          this.measuredDropDownButtonWidth = width;
        }
      }
      for (const [measuringTabElement, tab] of measuringTabElements) {
        const width = measuringTabElement.getBoundingClientRect().width;
        tab.measuredWidth = Math.ceil(width) || undefined;  // Don't cache 0
      }

      if (needsDropDownMeasure) {
        this.headerContentsElement.removeChild(this.dropDownButton);
        this.dropDownButton.classList.remove('measuring');
      }
      if (measuringTabElements.size) {
        for (const measuringTabElement of measuringTabElements.keys()) {
          measuringTabElement.remove();
        }
        this.tabsElement.style.removeProperty('width');
      }
    }

    return this.#tabs.map(tab => tab.measuredWidth || 0);
  }

  private updateWidths(measuredWidths: number[], totalWidth: number): void {
    const maxWidth =
        this.shrinkableTabs ? this.calculateMaxWidth(measuredWidths.slice(), totalWidth) : Number.MAX_VALUE;

    let i = 0;
    for (const tab of this.#tabs) {
      tab.setWidth(this.verticalTabLayout ? -1 : Math.min(maxWidth, measuredWidths[i++]));
    }
  }

  private calculateMaxWidth(measuredWidths: number[], totalWidth: number): number {
    if (!measuredWidths.length) {
      return 0;
    }

    measuredWidths.sort(function(x, y) {
      return x - y;
    });

    let totalMeasuredWidth = 0;
    for (let i = 0; i < measuredWidths.length; ++i) {
      totalMeasuredWidth += measuredWidths[i];
    }

    if (totalWidth >= totalMeasuredWidth) {
      return measuredWidths[measuredWidths.length - 1];
    }

    let totalExtraWidth = 0;
    for (let i = measuredWidths.length - 1; i > 0; --i) {
      const extraWidth = measuredWidths[i] - measuredWidths[i - 1];
      totalExtraWidth += (measuredWidths.length - i) * extraWidth;

      if (totalWidth + totalExtraWidth >= totalMeasuredWidth) {
        return measuredWidths[i - 1] +
            (totalWidth + totalExtraWidth - totalMeasuredWidth) / (measuredWidths.length - i);
      }
    }

    return totalWidth / measuredWidths.length;
  }

  #tabsInOverflowPriorityOrder(tabsOrdered: TabbedPaneTab[]): TabbedPaneTab[] {
    const tabsToLookAt = tabsOrdered.slice(0);
    if (this.#overflowPriorityTabIds.length > 0) {
      const priorityRank = new Map<string, number>();
      this.#overflowPriorityTabIds.forEach((id, index) => priorityRank.set(id, index));
      tabsToLookAt.sort((a, b) => {
        const rankA = priorityRank.get(a.id);
        const rankB = priorityRank.get(b.id);
        if (rankA !== undefined && rankB !== undefined) {
          return rankA - rankB;
        }
        if (rankA !== undefined) {
          return -1;
        }
        if (rankB !== undefined) {
          return 1;
        }
        return 0;
      });
    }
    if (this.currentTab !== undefined) {
      const index = tabsToLookAt.indexOf(this.currentTab);
      if (index !== -1) {
        tabsToLookAt.unshift(tabsToLookAt.splice(index, 1)[0]);
      }
    }
    if (this.lastSelectedOverflowTab !== undefined) {
      const index = tabsToLookAt.indexOf(this.lastSelectedOverflowTab);
      if (index !== -1) {
        tabsToLookAt.unshift(tabsToLookAt.splice(index, 1)[0]);
      }
    }
    return tabsToLookAt;
  }

  private tabsToShowIndexes(tabsOrdered: TabbedPaneTab[], tabsHistory: TabbedPaneTab[], totalWidth: number,
                            measuredDropDownButtonWidth: number): number[] {
    const tabsToShowIndexes = [];

    let totalTabsWidth = 0;
    const tabCount = tabsOrdered.length;
    const tabsToLookAt = this.automaticReorder ? tabsHistory : this.#tabsInOverflowPriorityOrder(tabsOrdered);
    // The trailing affordance only steals space when it is shown. The
    // legacy chevron is conditional on actual overflow (so it can be
    // skipped on the very last tab if everything fits), but a slotted
    // trailing button (e.g. a plus button) is always rendered and must
    // therefore always be reserved for — even when the last tab would
    // otherwise just barely fit by itself — otherwise it gets pushed
    // past the right edge and clipped by the surrounding
    // `overflow: hidden` containers.
    const reserveOnLastTab = this.#trailingSlot.assignedElements().length > 0;
    for (let i = 0; i < tabCount; ++i) {
      const tab = tabsToLookAt[i];
      totalTabsWidth += tab.width();
      let minimalRequiredWidth = totalTabsWidth;
      if (i !== tabCount - 1 || reserveOnLastTab) {
        minimalRequiredWidth += measuredDropDownButtonWidth;
      }
      if (!this.verticalTabLayout && minimalRequiredWidth > totalWidth) {
        break;
      }
      tabsToShowIndexes.push(tabsOrdered.indexOf(tab));
    }

    tabsToShowIndexes.sort(function(x, y) {
      return x - y;
    });

    return tabsToShowIndexes;
  }

  private hideCurrentTab(): void {
    if (!this.currentTab) {
      return;
    }

    this.hideTab(this.currentTab);
    delete this.currentTab;
  }

  private showTab(tab: TabbedPaneTab): void {
    tab.tabElement.tabIndex = 0;
    tab.tabElement.classList.add('selected');
    ARIAUtils.setSelected(tab.tabElement, true);
    tab.view.show(this.element);
    this.updateTabSlider();
  }

  updateTabSlider(): void {
    if (!this.sliderEnabled) {
      return;
    }
    if (!this.currentTab) {
      this.tabSlider.style.width = '0';
      return;
    }
    let left = 0;
    for (let i = 0; i < this.#tabs.length && this.currentTab !== this.#tabs[i]; i++) {
      if (this.#tabs[i].shown) {
        left += this.#tabs[i].measuredWidth || 0;
      }
    }
    const sliderWidth = this.currentTab.shown ? this.currentTab.measuredWidth : this.dropDownButton.offsetWidth;
    const scaleFactor = window.devicePixelRatio >= 1.5 ? ' scaleY(0.75)' : '';
    this.tabSlider.style.transform = 'translateX(' + left + 'px)' + scaleFactor;
    this.tabSlider.style.width = sliderWidth + 'px';

    if (this.tabSlider.parentElement !== this.headerContentsElement) {
      this.headerContentsElement.appendChild(this.tabSlider);
    }
  }

  private hideTab(tab: TabbedPaneTab): void {
    tab.tabElement.removeAttribute('tabIndex');
    tab.tabElement.classList.remove('selected');
    tab.tabElement.tabIndex = -1;
    tab.tabElement.setAttribute('aria-selected', 'false');
    tab.view.detach();
  }

  override elementsToRestoreScrollPositionsFor(): Element[] {
    return [this.#contentElement];
  }

  /**
   * Clears overflow priority once tabs are manually reordered so user-arranged
   * tabs follow left-to-right visibility. When hidden tabs were interleaved
   * among currently visible tabs, promotes the visible tabs (and `movedTab`)
   * ahead of hidden tabs before persisting so no visible tab jumps into
   * overflow on the next layout pass.
   */
  #clearOverflowPriorityOnReorder(movedTab: TabbedPaneTab): void {
    if (this.#overflowPriorityTabIds.length === 0) {
      return;
    }
    this.#overflowPriorityTabIds = [];
    if (this.#tabs.some(tab => tab.shown)) {
      const promoted: TabbedPaneTab[] = [];
      const hidden: TabbedPaneTab[] = [];
      for (const tab of this.#tabs) {
        if (tab.shown || tab === movedTab) {
          promoted.push(tab);
        } else {
          hidden.push(tab);
        }
      }
      this.#tabs = [...promoted, ...hidden];
    }
  }

  insertBefore(tab: TabbedPaneTab, index: number): void {
    const oldDomIndex = Array.prototype.indexOf.call(this.tabsElement.children, tab.tabElement);
    if (oldDomIndex !== -1) {
      const clampedIndex = Math.max(0, Math.min(index, this.tabsElement.children.length));
      if (clampedIndex === oldDomIndex || clampedIndex === oldDomIndex + 1) {
        return;
      }
      const movingRight = clampedIndex > oldDomIndex;
      const referenceNode = this.tabsElement.children[clampedIndex] ?? null;
      const anchorNode = this.tabsElement.children[movingRight ? clampedIndex - 1 : clampedIndex] ?? null;
      this.tabsElement.insertBefore(tab.tabElement, referenceNode);
      const oldModelIndex = this.#tabs.indexOf(tab);
      if (oldModelIndex !== -1) {
        this.#tabs.splice(oldModelIndex, 1);
        const anchorTab = anchorNode ? this.#tabs.find(t => t.tabElement === anchorNode) : undefined;
        const anchorModelIndex = anchorTab ? this.#tabs.indexOf(anchorTab) : -1;
        if (anchorModelIndex !== -1) {
          this.#tabs.splice(movingRight ? anchorModelIndex + 1 : anchorModelIndex, 0, tab);
        } else {
          this.#tabs.splice(movingRight ? this.#tabs.length : 0, 0, tab);
        }
      }
    } else {
      this.tabsElement.insertBefore(tab.tabElement, this.tabsElement.children[index] ?? null);
      const oldIndex = this.#tabs.indexOf(tab);
      this.#tabs.splice(oldIndex, 1);
      if (oldIndex < index) {
        --index;
      }
      this.#tabs.splice(index, 0, tab);
    }

    this.#clearOverflowPriorityOnReorder(tab);
    const eventData: EventData = {tabId: tab.id, view: tab.view};
    this.dispatchEventToListeners(Events.TabOrderChanged, eventData);
  }

  leftToolbar(): Toolbar {
    if (!this.#leftToolbar) {
      const leftSlot = this.#headerElement.querySelector('slot[name="left"]') as HTMLSlotElement | null;
      this.#leftToolbar = leftSlot?.assignedElements()[0] as Toolbar | undefined;
    }
    if (!this.#leftToolbar) {
      this.#leftToolbar = document.createElement('devtools-toolbar');
      this.#leftToolbar.classList.add('tabbed-pane-left-toolbar');
      this.#headerElement.insertBefore(this.#leftToolbar, this.#headerElement.firstChild);
    }
    return this.#leftToolbar;
  }

  rightToolbar(): Toolbar {
    if (!this.#rightToolbar) {
      const rightSlot = this.#headerElement.querySelector('slot[name="right"]') as HTMLSlotElement | null;
      this.#rightToolbar = rightSlot?.assignedElements()[0] as Toolbar | undefined;
    }
    if (!this.#rightToolbar) {
      this.#rightToolbar = document.createElement('devtools-toolbar');
      this.#rightToolbar.classList.add('tabbed-pane-right-toolbar');
      this.#headerElement.appendChild(this.#rightToolbar);
    }
    return this.#rightToolbar;
  }

  setAllowTabReorder(allow: boolean, automatic?: boolean): void {
    this.allowTabReorder = allow;
    this.automaticReorder = automatic;
  }

  /**
   * Sets tab IDs that stay visible ahead of other tabs when the header
   * overflows. Visible tabs are still rendered in their tab-strip order.
   * Reordering tabs clears this priority so manual tab order controls
   * left-to-right overflow visibility.
   */
  setOverflowPriorityTabIds(tabIds: readonly string[]): void {
    if (this.#overflowPriorityTabIds === tabIds ||
        (this.#overflowPriorityTabIds.length === tabIds.length &&
         this.#overflowPriorityTabIds.every((id, index) => id === tabIds[index]))) {
      return;
    }
    this.#overflowPriorityTabIds = tabIds;
    this.requestUpdate();
  }

  private keyDown(event: KeyboardEvent): void {
    if (!this.currentTab) {
      return;
    }
    let nextTabElement: (Element|null)|null = null;
    switch (event.key) {
      case 'ArrowUp':
      case 'ArrowLeft':
        nextTabElement = this.currentTab.tabElement.previousElementSibling;
        if (!nextTabElement && !this.dropDownButton.parentElement) {
          nextTabElement = this.currentTab.tabElement.parentElement ?
              this.currentTab.tabElement.parentElement.lastElementChild :
              null;
        }
        break;
      case 'ArrowDown':
      case 'ArrowRight':
        nextTabElement = this.currentTab.tabElement.nextElementSibling;
        if (!nextTabElement && !this.dropDownButton.parentElement) {
          nextTabElement = this.currentTab.tabElement.parentElement ?
              this.currentTab.tabElement.parentElement.firstElementChild :
              null;
        }
        break;
      case 'Enter':
      case ' ':
        this.currentTab.view.focus();
        return;
      default:
        return;
    }
    if (!nextTabElement) {
      this.dropDownButton.click();
      return;
    }
    const tab = this.#tabs.find(tab => tab.tabElement === nextTabElement);
    if (tab) {
      this.selectTab(tab.id, true);
    }
    (nextTabElement as HTMLElement).focus();
  }
}
export interface EventData {
  prevTabId?: string;
  tabId: string;
  view?: AnyWidget;
  isUserGesture?: boolean;
}

export enum Events {
  /* eslint-disable @typescript-eslint/naming-convention -- Used by web_tests. */
  TabInvoked = 'TabInvoked',
  TabSelected = 'TabSelected',
  TabClosed = 'TabClosed',
  TabOrderChanged = 'TabOrderChanged',
  PaneVisibilityChanged = 'PaneVisibilityChanged',
  /* eslint-enable @typescript-eslint/naming-convention */
}

export interface EventTypes {
  [Events.TabInvoked]: EventData;
  [Events.TabSelected]: EventData;
  [Events.TabClosed]: EventData;
  [Events.TabOrderChanged]: EventData;
  [Events.PaneVisibilityChanged]: {isVisible: boolean};
}

export class TabbedPaneTab {
  #closeable: boolean;
  previewFeature = false;
  private readonly tabbedPane: TabbedPane;
  #id: string;
  #title: string;
  #tooltip: string|undefined;
  #view: AnyWidget;
  shown: boolean;
  measuredWidth!: number|undefined;
  #tabElement!: HTMLElement|undefined;
  private icon: Icon|null = null;
  private suffixElement: HTMLElement|LitTemplate|null = null;
  // The containers of the `icon-<id>` and `suffix-<id>` slots of the tab header.
  readonly #slotContainers: {icon?: HTMLElement, suffix?: HTMLElement} = {};
  // Whether elements are assigned to these slots.
  readonly #hasSlottedContent = {icon: false, suffix: false};
  // Last known width of these containers.
  readonly #slotContainerWidths = {icon: 0, suffix: 0};

  #width?: number;
  private delegate?: TabbedPaneTabDelegate;
  private titleElement?: HTMLElement;
  private dragStartX?: number;
  #jslogContext?: string;
  constructor(tabbedPane: TabbedPane, id: string, title: string, closeable: boolean, previewFeature: boolean,
              view: AnyWidget, tooltip?: string, jslogContext?: string) {
    this.#closeable = closeable;
    this.previewFeature = previewFeature;
    this.tabbedPane = tabbedPane;
    this.#id = id;
    this.#title = title;
    this.#tooltip = tooltip;
    this.#view = view;
    this.shown = false;
    this.#jslogContext = jslogContext;
  }

  get closeable(): boolean {
    return this.#closeable;
  }

  set closeable(closeable: boolean) {
    if (this.#closeable === closeable) {
      return;
    }
    this.#closeable = closeable;
    if (this.#tabElement) {
      this.#tabElement.classList.toggle('closeable', closeable);
      const existingCloseButton = this.#tabElement.querySelector('.close-button');
      if (closeable && !existingCloseButton) {
        this.#tabElement.appendChild(this.createCloseIconButton());
      } else if (!closeable && existingCloseButton) {
        existingCloseButton.remove();
      }
    }
    delete this.measuredWidth;
    this.tabbedPane.requestUpdate();
  }

  get id(): string {
    return this.#id;
  }

  get title(): string {
    return this.#title;
  }

  set title(title: string) {
    if (title === this.#title) {
      return;
    }
    this.#title = title;
    if (this.titleElement) {
      this.titleElement.textContent = title;
      const closeIconContainer = this.#tabElement?.querySelector('.close-button');
      closeIconContainer?.setAttribute('title', i18nString(UIStrings.closeS, {PH1: title}));
      closeIconContainer?.setAttribute('aria-label', i18nString(UIStrings.closeS, {PH1: title}));
    }
    delete this.measuredWidth;
  }

  get jslogContext(): string {
    return this.#jslogContext ?? (this.#id === 'console-view' ? 'console' : this.#id);
  }

  set jslogContext(jslogContext: string|undefined) {
    this.#jslogContext = jslogContext;
  }

  isCloseable(): boolean {
    return this.closeable;
  }

  setIcon(icon: Icon|null): void {
    this.icon = icon;
    if (this.#tabElement && this.titleElement) {
      this.createIconElement(this.#tabElement, this.titleElement, false);
    }
    delete this.measuredWidth;
  }

  setSuffixElement(suffixElement: HTMLElement|LitTemplate|null): void {
    this.suffixElement = suffixElement;
    if (this.#tabElement && this.titleElement) {
      this.createSuffixElement(this.#tabElement, this.titleElement, false);
    }
    delete this.measuredWidth;
  }

  toggleClass(className: string, force?: boolean): boolean {
    const element = this.tabElement;
    const hasClass = element.classList.contains(className);
    if (hasClass === force) {
      return false;
    }
    element.classList.toggle(className, force);
    delete this.measuredWidth;
    return true;
  }

  get view(): AnyWidget {
    return this.#view;
  }

  set view(view: AnyWidget) {
    this.#view = view;
  }

  get tooltip(): string|undefined {
    return this.#tooltip;
  }

  set tooltip(tooltip: string|undefined) {
    this.#tooltip = tooltip;
    if (this.titleElement) {
      Tooltip.install(this.titleElement, tooltip || '');
    }
  }

  get tabElement(): HTMLElement {
    if (!this.#tabElement) {
      this.#tabElement = this.createTabElement(false);
    }

    return this.#tabElement;
  }

  width(): number {
    return this.#width || 0;
  }

  setWidth(width: number): void {
    this.tabElement.style.width = width === -1 ? '' : (width + 'px');
    this.#width = width;
  }

  setDelegate(delegate: TabbedPaneTabDelegate): void {
    this.delegate = delegate;
  }

  private createIconElement(tabElement: Element, titleElement: Element, measuring: boolean): void {
    const iconElement = tabIcons.get(tabElement);
    if (iconElement) {
      iconElement.remove();
      tabIcons.delete(tabElement);
    }
    if (!this.icon) {
      return;
    }

    const iconContainer = document.createElement('span');
    iconContainer.classList.add('tabbed-pane-header-tab-icon');
    const iconNode = measuring ? this.createMeasureClone(this.icon) : this.icon;
    iconContainer.appendChild(iconNode);
    titleElement.insertAdjacentElement('beforebegin', iconContainer);
    tabIcons.set(tabElement, iconContainer);
  }

  private createSuffixElement(tabElement: Element, titleElement: Element, measuring: boolean): void {
    const tabSuffixElement = tabSuffixElements.get(tabElement);
    if (tabSuffixElement) {
      tabSuffixElement.remove();
      tabSuffixElements.delete(tabElement);
    }
    if (!this.suffixElement) {
      return;
    }

    const suffixElementContainer = document.createElement('span');
    suffixElementContainer.classList.add('tabbed-pane-header-tab-suffix-element');
    if (this.suffixElement instanceof HTMLElement) {
      const suffixElement = measuring ? this.suffixElement.cloneNode(true) : this.suffixElement;
      suffixElementContainer.appendChild(suffixElement);
    } else {
      render(this.suffixElement, suffixElementContainer);
    }
    titleElement.insertAdjacentElement('afterend', suffixElementContainer);
    tabSuffixElements.set(tabElement, suffixElementContainer);
  }

  /**
   * Adds a slot for the `slot="icon-<id>"` or `slot="suffix-<id>"` children
   * of the TabbedPaneElement to the tab header. The container is hidden
   * while nothing is assigned to the slot.
   */
  #createSlotContainer(titleElement: Element, kind: 'icon'|'suffix', measuring: boolean): void {
    if (measuring && !this.#hasSlottedContent[kind]) {
      return;
    }
    const container = document.createElement('span');
    container.classList.add(kind === 'icon' ? 'tabbed-pane-header-tab-icon' : 'tabbed-pane-header-tab-suffix-element',
                            'tabbed-pane-header-tab-slot-container');
    titleElement.insertAdjacentElement(kind === 'icon' ? 'beforebegin' : 'afterend', container);
    if (measuring) {
      // Slotted content can't be cloned, so like `createMeasureClone`, give
      // the container the size of the real one instead.
      const width = this.#measureSlotContainer(kind);
      if (width > 0) {
        container.style.boxSizing = 'border-box';
        container.style.width = `${width}px`;
      }
      return;
    }
    const slot = container.createChild('slot');
    slot.name = `${kind}-${this.#id}`;
    this.#slotContainers[kind] = container;
    container.style.display = 'none';
    // Listen on the container (slotchange bubbles) rather than the slot itself:
    // Blink's SlotAssignment caches <slot> elements in its ShadowRoot until the
    // next slot assignment recalc, so anything retained by the <slot> stays
    // alive after the tab is closed if no recalc follows.
    container.addEventListener('slotchange', () => {
      // A detached <slot> has no assigned nodes, so `slotchange` also fires
      // when the tab header is removed from the DOM (e.g. moved into the
      // overflow drop-down). That doesn't reflect a change to the slotted
      // content, so keep the current state (and the cached width) so that
      // the tab keeps measuring the same while hidden. The state is synced
      // again in `slotsAttached` once the header is re-attached.
      if (!slot.isConnected) {
        return;
      }
      this.#updateSlottedContent(kind, container, slot);
      delete this.measuredWidth;
      this.tabbedPane.requestUpdate();
    });
  }

  #updateSlottedContent(kind: 'icon'|'suffix', container: HTMLElement, slot: HTMLSlotElement): boolean {
    const hasSlottedContent = slot.assignedElements().length > 0;
    if (hasSlottedContent === this.#hasSlottedContent[kind]) {
      return false;
    }
    this.#hasSlottedContent[kind] = hasSlottedContent;
    container.style.display = hasSlottedContent ? '' : 'none';
    return true;
  }

  /**
   * Called when the tab header is (re-)attached to the DOM. If the slotted
   * content changed while the header was detached, no `slotchange` fires
   * on re-attachment when the slot is still empty afterwards (its assigned
   * nodes were already cleared on detach), so sync the state explicitly.
   */
  slotsAttached(): void {
    let changed = false;
    for (const kind of ['icon', 'suffix'] as const) {
      const container = this.#slotContainers[kind];
      const slot = container?.querySelector('slot');
      if (container && slot?.isConnected) {
        const updated = this.#updateSlottedContent(kind, container, slot);
        changed = updated || changed;
      }
    }
    if (changed) {
      delete this.measuredWidth;
      this.tabbedPane.requestUpdate();
    }
  }

  clearSlots(): void {
    // Detach the <slot> elements from the tab header so that Blink's
    // SlotAssignment cache cannot retain the tab element (and through its
    // listeners, this TabbedPaneTab and its view) via parent pointers.
    this.#slotContainers.icon?.removeChildren();
    this.#slotContainers.suffix?.removeChildren();
  }

  #measureSlotContainer(kind: 'icon'|'suffix'): number {
    // The container isn't rendered while the tab header isn't shown.
    const width = this.#slotContainers[kind]?.getBoundingClientRect().width ?? 0;
    if (width > 0) {
      this.#slotContainerWidths[kind] = width;
    }
    return this.#slotContainerWidths[kind];
  }

  private createMeasureClone(original: Icon): Element {
    // Cloning doesn't work for the icon component because the shadow
    // root isn't copied, but it is sufficient to create a div styled
    // to be the same size.
    const fakeClone = document.createElement('div');
    fakeClone.style.width = original.style.width;
    fakeClone.style.height = original.style.height;
    return fakeClone;
  }

  createTabElement(measuring: boolean): HTMLElement {
    const tabElement = document.createElement('div');
    tabElement.classList.add('tabbed-pane-header-tab');
    tabElement.id = 'tab-' + this.#id;
    ARIAUtils.markAsTab(tabElement);
    ARIAUtils.setSelected(tabElement, false);
    ARIAUtils.setLabel(tabElement, this.title);

    const titleElement = tabElement.createChild('span', 'tabbed-pane-header-tab-title');
    titleElement.textContent = this.title;
    Tooltip.install(titleElement, this.tooltip || '');
    this.createIconElement(tabElement, titleElement, measuring);
    this.createSuffixElement(tabElement, titleElement, measuring);
    this.#createSlotContainer(titleElement, 'icon', measuring);
    this.#createSlotContainer(titleElement, 'suffix', measuring);
    if (!measuring) {
      this.titleElement = titleElement;
    }

    if (this.previewFeature) {
      const previewIcon = this.createPreviewIcon();
      tabElement.appendChild(previewIcon);
      tabElement.classList.add('preview');
    }

    if (this.closeable) {
      const closeIcon = this.createCloseIconButton();
      tabElement.appendChild(closeIcon);
      tabElement.classList.add('closeable');
    }

    if (measuring) {
      tabElement.classList.add('measuring');
    } else {
      tabElement.addEventListener('click', this.tabClicked.bind(this), false);
      tabElement.addEventListener('keydown', this.tabKeyDown.bind(this), false);
      tabElement.addEventListener('auxclick', this.tabClicked.bind(this), false);
      tabElement.addEventListener('mousedown', this.tabMouseDown.bind(this), false);
      tabElement.addEventListener('mouseup', this.tabMouseUp.bind(this), false);

      tabElement.addEventListener('contextmenu', this.tabContextMenu.bind(this), false);
      if (this.tabbedPane.allowTabReorder) {
        installDragHandle(tabElement, this.startTabDragging.bind(this), this.tabDragging.bind(this),
                          this.endTabDragging.bind(this), null, null, 200);
      }
    }

    return tabElement as HTMLElement;
  }

  private createCloseIconButton(): Buttons.Button.Button {
    const closeButton = new Buttons.Button.Button();
    closeButton.data = {
      variant: Buttons.Button.Variant.ICON,
      size: Buttons.Button.Size.MICRO,
      iconName: 'cross',
      title: i18nString(UIStrings.closeS, {PH1: this.title}),
    };
    closeButton.classList.add('close-button', 'tabbed-pane-close-button');
    closeButton.setAttribute('jslog', `${VisualLogging.close().track({click: true})}`);

    closeButton.setAttribute('aria-label', i18nString(UIStrings.closeS, {PH1: this.title}));
    return closeButton;
  }

  private createPreviewIcon(): HTMLDivElement {
    const iconContainer = document.createElement('div');
    iconContainer.classList.add('preview-icon');
    const previewIcon = new Icon();
    previewIcon.name = 'experiment';
    previewIcon.classList.add('small');
    iconContainer.appendChild(previewIcon);
    iconContainer.setAttribute('title', i18nString(UIStrings.previewFeature));
    iconContainer.setAttribute('aria-label', i18nString(UIStrings.previewFeature));
    return iconContainer;
  }

  private isCloseIconClicked(element: HTMLElement): boolean {
    return element?.classList.contains('tabbed-pane-close-button') ||
        element?.parentElement?.classList.contains('tabbed-pane-close-button') || false;
  }

  private tabKeyDown(ev: Event): void {
    const event = ev as KeyboardEvent;
    switch (event.key) {
      case 'Enter':
      case ' ':
        if (this.isCloseIconClicked(event.target as HTMLElement)) {
          this.closeTabs([this.id]);
          ev.consume(true);
          return;
        }
    }
  }

  private tabClicked(event: MouseEvent): void {
    const middleButton = event.button === 1;
    const shouldClose = this.closeable && (middleButton || this.isCloseIconClicked(event.target as HTMLElement));
    if (!shouldClose) {
      this.tabbedPane.focus();
      return;
    }
    this.closeTabs([this.id]);
    event.consume(true);
  }

  private tabMouseDown(event: MouseEvent): void {
    if (this.isCloseIconClicked(event.target as HTMLElement) || event.button !== 0) {
      return;
    }
    this.tabbedPane.selectTab(this.id, true);
  }

  private tabMouseUp(event: MouseEvent): void {
    // This is needed to prevent middle-click pasting on linux when tabs are clicked.
    if (event.button === 1) {
      event.consume(true);
    }
  }

  private closeTabs(ids: string[]): void {
    if (this.delegate) {
      this.delegate.closeTabs(this.tabbedPane, ids);
      return;
    }
    this.tabbedPane.closeTabs(ids, true);
  }

  private tabContextMenu(event: Event): void {
    function close(this: TabbedPaneTab): void {
      this.closeTabs([this.id]);
    }

    function closeOthers(this: TabbedPaneTab): void {
      this.closeTabs(this.tabbedPane.otherTabs(this.id));
    }

    function closeAll(this: TabbedPaneTab): void {
      this.closeTabs(this.tabbedPane.tabIds());
    }

    function closeToTheRight(this: TabbedPaneTab): void {
      this.closeTabs(this.tabbedPane.tabsToTheRight(this.id));
    }

    function moveTabForward(this: TabbedPaneTab, tabIndex: number): void {
      this.tabbedPane.moveTabForward(this.id, tabIndex);
    }

    function moveTabBackward(this: TabbedPaneTab, tabIndex: number): void {
      this.tabbedPane.moveTabBackward(this.id, tabIndex);
    }

    const contextMenu = new ContextMenu(event);
    if (this.closeable) {
      contextMenu.defaultSection().appendItem(i18nString(UIStrings.close), close.bind(this), {jslogContext: 'close'});
      contextMenu.defaultSection().appendItem(i18nString(UIStrings.closeOthers), closeOthers.bind(this),
                                              {jslogContext: 'close-others'});
      contextMenu.defaultSection().appendItem(i18nString(UIStrings.closeTabsToTheRight), closeToTheRight.bind(this),
                                              {jslogContext: 'close-tabs-to-the-right'});
      contextMenu.defaultSection().appendItem(i18nString(UIStrings.closeAll), closeAll.bind(this),
                                              {jslogContext: 'close-all'});
    }
    if (this.delegate) {
      this.delegate.onContextMenu(this.id, contextMenu);
    }
    const visibleIndex = Array.prototype.indexOf.call(this.tabbedPane.tabsElement.children, this.tabElement);
    if (visibleIndex > 0) {
      contextMenu.defaultSection().appendItem(i18nString(UIStrings.moveTabLeft),
                                              moveTabBackward.bind(this, visibleIndex),
                                              {jslogContext: 'move-tab-backward'});
    }
    if (visibleIndex !== -1 && visibleIndex < this.tabbedPane.tabsElement.children.length - 1) {
      contextMenu.defaultSection().appendItem(i18nString(UIStrings.moveTabRight),
                                              moveTabForward.bind(this, visibleIndex),
                                              {jslogContext: 'move-tab-forward'});
    }
    void contextMenu.show();
  }

  private startTabDragging(event: MouseEvent): boolean {
    if (this.isCloseIconClicked(event.target as HTMLElement)) {
      return false;
    }
    this.dragStartX = event.pageX;
    if (this.#tabElement) {
      this.#tabElement.classList.add('dragging');
    }
    this.tabbedPane.tabSlider.remove();
    return true;
  }

  private tabDragging(event: MouseEvent): void {
    const tabElements = this.tabbedPane.tabsElement.childNodes;
    for (let i = 0; i < tabElements.length; ++i) {
      let tabElement: HTMLElement = (tabElements[i] as HTMLElement);
      if (!this.#tabElement || tabElement === this.#tabElement) {
        continue;
      }

      const intersects = tabElement.offsetLeft + tabElement.clientWidth > this.#tabElement.offsetLeft &&
          this.#tabElement.offsetLeft + this.#tabElement.clientWidth > tabElement.offsetLeft;
      if (!intersects) {
        continue;
      }

      const dragStartX = (this.dragStartX as number);
      if (Math.abs(event.pageX - dragStartX) < tabElement.clientWidth / 2 + 5) {
        break;
      }

      if (event.pageX - dragStartX > 0) {
        tabElement = (tabElement.nextSibling as HTMLElement);
        ++i;
      }

      const oldOffsetLeft = this.#tabElement.offsetLeft;
      this.tabbedPane.insertBefore(this, i);
      this.dragStartX = dragStartX + this.#tabElement.offsetLeft - oldOffsetLeft;
      break;
    }

    const dragStartX = (this.dragStartX as number);
    const tabElement = (this.#tabElement as HTMLElement);
    if (!tabElement.previousSibling && event.pageX - dragStartX < 0) {
      tabElement.style.setProperty('left', '0px');
      return;
    }
    if (!tabElement.nextSibling && event.pageX - dragStartX > 0) {
      tabElement.style.setProperty('left', '0px');
      return;
    }

    tabElement.style.setProperty('left', (event.pageX - dragStartX) + 'px');
  }

  private endTabDragging(_event: Event): void {
    const tabElement = (this.#tabElement as HTMLElement);
    tabElement.classList.remove('dragging');
    tabElement.style.removeProperty('left');
    delete this.dragStartX;
    this.tabbedPane.updateTabSlider();
  }
}

const tabIcons = new WeakMap<Element, Element>();
const tabSuffixElements = new WeakMap<Element, Element>();

export interface TabbedPaneTabDelegate {
  closeTabs(tabbedPane: TabbedPane, ids: string[]): void;
  onContextMenu(tabId: string, contextMenu: ContextMenu): void;
}

/**
 * Declarative version of the TabbedPane. Each child element with an `id` is a
 * tab, e.g.
 *
 * ```html
 * <devtools-tabbed-pane>
 *   <div id="tab1" label="Tab 1" tab-tooltip="Full Tab 1 description">Content 1</div>
 *   <devtools-icon slot="icon-tab1" name="warning"></devtools-icon>
 *   <span slot="suffix-tab1">*</span>
 * </devtools-tabbed-pane>
 * ```
 *
 * The tab label is read from `label` (falling back to `title`, which is
 * deprecated for this purpose because it leaks a native tooltip onto the tab
 * content). An optional `tab-tooltip` attribute sets the tooltip (`title`)
 * shown on the tab header.
 *
 * Children with `slot="icon-<tab id>"` and `slot="suffix-<tab id>"` are shown
 * before and after the title in the header of that tab.
 */
export class TabbedPaneElement extends WidgetElement<TabbedPane> {
  static readonly observedAttributes: string[] = ['vertical', 'focus-header', 'selected-tab'];

  #closeableTabs = false;
  #allowTabReorder = false;
  #automaticReorder = false;
  #vertical = false;
  #focusHeader = false;
  #selectedTab?: string;

  get vertical(): boolean {
    return this.#vertical;
  }

  set vertical(vertical: boolean) {
    if (this.#vertical === vertical) {
      return;
    }
    this.#vertical = vertical;
    if (vertical) {
      this.getWidget()?.makeVerticalTabLayout();
    }
  }

  get focusHeader(): boolean {
    return this.#focusHeader;
  }

  set focusHeader(focusHeader: boolean) {
    this.#focusHeader = focusHeader;
    const widget = this.getWidget();
    if (widget) {
      widget.focusHeader = focusHeader;
    }
  }

  get selectedTab(): string|null {
    return this.getWidget()?.selectedTabId ?? this.#selectedTab ?? null;
  }

  set selectedTab(tabId: string|null) {
    this.#selectedTab = tabId ?? undefined;
    const widget = this.getWidget();
    if (widget && tabId) {
      this.#updateTabs(widget);
      if (widget.selectedTabId !== tabId) {
        widget.selectTab(tabId);
      }
    }
  }

  override controlsChildWidget(child: HTMLElement): boolean {
    return child.id !== '' && !child.hasAttribute('slot') && !child.classList.contains('tabbed-pane-header') &&
        !child.classList.contains('tabbed-pane-content');
  }

  override focus(): void {
    this.#updateTabs();
    super.focus();
  }

  set closeableTabs(closeable: boolean) {
    this.#closeableTabs = closeable;
    this.getWidget()?.setCloseableTabs(closeable);
  }

  set allowTabReorder(allow: boolean) {
    this.#allowTabReorder = allow;
    this.getWidget()?.setAllowTabReorder(this.#allowTabReorder, this.#automaticReorder);
  }

  set automaticReorder(automatic: boolean) {
    this.#automaticReorder = automatic;
    this.getWidget()?.setAllowTabReorder(this.#allowTabReorder, this.#automaticReorder);
  }

  get tabs(): TabInfo[] {
    const widget = Widget.getOrCreateWidget(this) as TabbedPane;
    if (widget) {
      this.#updateTabs(widget);
      return widget.tabs;
    }
    return [];
  }

  #delegate?: TabbedPaneTabDelegate;
  set tabDelegate(delegate: TabbedPaneTabDelegate) {
    this.#delegate = delegate;
    this.getWidget()?.setTabDelegate(delegate);
  }

  #placeholderElement?: Element|LitTemplate;
  #headerJslog?: string;
  #managedTabIds = new Set<string>();
  #tabBadges = new Map<string, string|null>();
  #updatingTabs = false;
  set placeholder(element: Element|LitTemplate) {
    this.#placeholderElement = element;
    this.getWidget()?.setPlaceholderElement(element);
  }

  set headerJslog(jslog: string) {
    this.#headerJslog = jslog;
    this.getWidget()?.headerElement().setAttribute('jslog', jslog);
  }

  readonly #tabObserver = new MutationObserver(() => this.#updateTabs());

  constructor() {
    super();

    registerWidgetConfig(
        this, widgetConfig(element => {
          const widget = new TabbedPane(element as TabbedPaneElement);
          if (this.#vertical) {
            widget.makeVerticalTabLayout();
          }
          widget.focusHeader = this.#focusHeader;
          widget.setCloseableTabs(this.#closeableTabs);
          widget.setAllowTabReorder(this.#allowTabReorder, this.#automaticReorder);
          if (this.#delegate) {
            widget.setTabDelegate(this.#delegate);
          }
          if (this.#headerJslog) {
            widget.headerElement().setAttribute('jslog', this.#headerJslog);
          }
          const slot = widget.contentElement.querySelector('slot:not([name])');
          if (slot) {
            slot.addEventListener('slotchange', () => this.#syncTabs());
          }
          widget.addEventListener(Events.TabInvoked, event => {
            this.dispatchEvent(new CustomEvent('tabinvoked', {
              detail: {
                tabId: event.data.tabId,
                prevTabId: event.data.prevTabId,
                isUserGesture: event.data.isUserGesture,
              },
            }));
          });
          widget.addEventListener(Events.TabSelected, event => {
            if (!this.#updatingTabs && this.#selectedTab !== undefined && widget.selectedTabId !== null) {
              this.#selectedTab = widget.selectedTabId;
            }
            const nodes = this.#getTabNodes(widget);
            for (const child of nodes) {
              const isSelected = child.id === widget.selectedTabId;
              if (isSelected !== child.hasAttribute('selected')) {
                child.toggleAttribute('selected', isSelected);
              }
            }
            this.dispatchEvent(new CustomEvent('select', {
              detail: {
                tabId: widget.selectedTabId,
                prevTabId: event.data?.prevTabId,
                isUserGesture: event.data?.isUserGesture,
              },
            }));
          });
          widget.addEventListener(Events.TabClosed, event => {
            this.dispatchEvent(
                new CustomEvent('close', {detail: {tabId: event.data.tabId, isUserGesture: event.data.isUserGesture}}));
          });
          widget.addEventListener(Events.TabOrderChanged, event => {
            this.dispatchEvent(
                new CustomEvent('taborderchanged', {detail: {tabId: event.data.tabId, tabIds: widget.tabIds()}}));
          });
          if (this.#placeholderElement) {
            widget.setPlaceholderElement(this.#placeholderElement);
          }
          this.#syncTabs(widget);
          return widget;
        }));
  }

  attributeChangedCallback(name: string, _oldValue: string|null, newValue: string|null): void {
    if (name === 'vertical') {
      this.vertical = newValue !== null;
    } else if (name === 'focus-header') {
      this.focusHeader = newValue !== null;
    } else if (name === 'selected-tab') {
      this.selectedTab = newValue;
    }
  }

  override resizerElement(): Element {
    const widget = Widget.getOrCreateWidget(this) as TabbedPane;
    return widget.headerElement();
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.#syncTabs();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#tabObserver.disconnect();
  }

  #syncTabs(widget = this.getWidget()): void {
    if (!widget) {
      return;
    }
    this.#updateObserver(widget);
    this.#updateTabs(widget);
  }

  #updateObserver(widget: TabbedPane): void {
    this.#tabObserver.disconnect();
    const nodes = this.#getTabNodes(widget);
    for (const child of nodes) {
      this.#tabObserver.observe(child, {
        attributes: true,
        attributeFilter: [
          'label',
          'title',
          'tab-tooltip',
          'badge',
          'jslogcontext',
          'selected',
          'disabled',
          'closeable',
          'uncloseable',
        ],
      });
    }
  }

  #getTabNodes(widget: TabbedPane): Element[] {
    return Array.from(widget.element.children)
        .filter(c => c.id !== '' && !c.hasAttribute('slot') && !c.classList.contains('tabbed-pane-header') &&
                    !c.classList.contains('tabbed-pane-content'));
  }

  #updateTabs(widget = this.getWidget()): void {
    if (!widget || this.#updatingTabs) {
      return;
    }
    this.#updatingTabs = true;
    try {
      const tabs: TabInfo[] = [];
      const nodes = this.#getTabNodes(widget);
      for (const child of nodes) {
        const id = child.id;
        const title = child.getAttribute('label') || child.getAttribute('title') || '';
        const tabTooltip = child.getAttribute('tab-tooltip') ?? undefined;
        const badge = child.getAttribute('badge');
        const jslogContext = child.getAttribute('jslogcontext') || undefined;
        const selected = this.#selectedTab !== undefined ? id === this.#selectedTab : child.hasAttribute('selected');
        const enabled = !child.hasAttribute('disabled');
        const isCloseable =
            child.hasAttribute('closeable') ? true : (child.hasAttribute('uncloseable') ? false : undefined);
        const view = Widget.getOrCreateWidget(child as HTMLElement);
        view.setHideOnDetach();
        if (widget.selectedTabId !== id) {
          child.classList.add('hidden');
        }
        tabs.push({
          id,
          title,
          view,
          tabTooltip,
          badge,
          jslogContext,
          selected,
          enabled,
          isCloseable,
        });
      }

      const newIds = new Set(tabs.map(tab => tab.id));
      for (const id of this.#managedTabIds) {
        if (!newIds.has(id)) {
          widget.closeTab(id);
          this.#tabBadges.delete(id);
        }
      }
      this.#managedTabIds = newIds;
      const selectedTabId = widget.selectedTabId;
      const autoSelect = widget.autoSelectFirstItemOnShow;
      if (tabs.some(tab => tab.selected)) {
        widget.setAutoSelectFirstItemOnShow(false);
      }
      let index = 0;
      for (const tab of tabs) {
        const existingTab = widget.tabsById.get(tab.id);
        if (existingTab) {
          widget.changeTabView(tab.id, tab.view);
          widget.changeTabTitle(tab.id, tab.title, tab.tabTooltip);
          if (tab.jslogContext !== undefined) {
            existingTab.jslogContext = tab.jslogContext;
          }
          existingTab.closeable = tab.isCloseable ?? this.#closeableTabs;
          if (tab.previewFeature !== undefined) {
            existingTab.previewFeature = tab.previewFeature;
          }
          const currentIndex = widget.tabIndex(tab.id);
          if (currentIndex !== index) {
            widget.moveTab(tab.id, index);
          }
        } else {
          widget.appendTab(tab.id, tab.title, tab.view, tab.tabTooltip, /* userGesture=*/ false, tab.isCloseable,
                           tab.previewFeature, index, tab.jslogContext);
        }
        const badge = tab.badge ?? null;
        if (this.#tabBadges.get(tab.id) !== badge && (badge !== null || this.#tabBadges.has(tab.id))) {
          this.#tabBadges.set(tab.id, badge);
          widget.setBadge(tab.id, badge);
        }
        if (tab.enabled !== undefined) {
          widget.setTabEnabled(tab.id, tab.enabled);
        }
        if (tab.selected && tab.id !== selectedTabId && widget.selectedTabId !== tab.id) {
          widget.selectTab(tab.id);
        }
        ++index;
      }
      widget.setAutoSelectFirstItemOnShow(autoSelect);
    } finally {
      this.#updatingTabs = false;
    }
  }
}

customElements.define('devtools-tabbed-pane', TabbedPaneElement);

declare global {
  interface HTMLElementTagNameMap {
    'devtools-tabbed-pane': TabbedPaneElement;
  }
}

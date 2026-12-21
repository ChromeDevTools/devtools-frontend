// Copyright 2016 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
/* eslint-disable @devtools/no-imperative-dom-api */

import * as Common from '../../core/common/common.js';
import * as i18n from '../../core/i18n/i18n.js';
import type * as NetworkTimeCalculator from '../../models/network_time_calculator/network_time_calculator.js';
import * as StackTrace from '../../models/stack_trace/stack_trace.js';
import {Icon} from '../../ui/kit/kit.js';
import * as DataGrid from '../../ui/legacy/components/data_grid/data_grid.js';
import * as Components from '../../ui/legacy/components/utils/utils.js';
import * as UI from '../../ui/legacy/legacy.js';
import * as ThemeSupport from '../../ui/legacy/theme_support/theme_support.js';
import * as VisualLogging from '../../ui/visual_logging/visual_logging.js';

import {type NetworkNode, NetworkRequestNode} from './NetworkDataGridNode.js';
import type {NetworkLogView} from './NetworkLogView.js';
import {NetworkManageCustomHeadersView} from './NetworkManageCustomHeadersView.js';
import {NetworkWaterfallColumn} from './NetworkWaterfallColumn.js';
import {RequestInitiatorView} from './RequestInitiatorView.js';

const UIStrings = {
  /**
   * @description Data grid name for network log data grids.
   */
  networkLog: 'Network Log',
  /**
   * @description Inner element text content in Network Log View Columns of the Network panel
   */
  waterfall: 'Waterfall',
  /**
   * @description A context menu item in the Network Log View Columns of the Network panel
   */
  responseHeaders: 'Response headers',
  /**
   * @description A context menu item in the Network Log View Columns of the Network panel
   */
  requestHeaders: 'Request headers',
  /**
   * @description Text in Network Log View Columns of the Network panel
   */
  manageHeaderColumns: 'Manage Header Columns…',
  /**
   * @description Column header for the request start time column in network log table of the Network panel.
   */
  startTime: 'Start time',
  /**
   * @description Column header for the response time column in network log table of the Network panel.
   */
  responseTime: 'Response time',
  /**
   * @description Column header for the request end time column in network log table of the Network panel.
   */
  endTime: 'End time',
  /**
   * @description Column header for the total request duration column in network log table of the Network panel.
   */
  totalDuration: 'Total duration',
  /**
   * @description Column header for the request latency column in network log table of the Network panel.
   */
  latency: 'Latency',
  /**
   * @description Column header for the request name column in network log table of the Network panel.
   */
  name: 'Name',
  /**
   * @description Column header for the request URL path column in network log table of the Network panel.
   */
  path: 'Path',
  /**
   * @description Column header for the full request URL column in network log table of the Network panel.
   */
  url: 'URL',
  /**
   * @description Column header for the request index number column in network log table of the Network panel.
   */
  requestNumber: 'Request #',
  /**
   * @description Column header for the HTTP request method column in network log table of the Network panel.
   */
  method: 'Method',
  /**
   * @description Column header for the HTTP response status code column in network log table of the Network panel.
   */
  status: 'Status',
  /**
   * @description Column header for the HTTP response status text column in network log table of the Network panel.
   */
  text: 'Text',
  /**
   * @description Column header for the network transport protocol column in network log table of the Network panel.
   */
  protocol: 'Protocol',
  /**
   * @description Column header for the URL scheme column in network log table of the Network panel.
   */
  scheme: 'Scheme',
  /**
   * @description Column header for the request target domain column in network log table of the Network panel.
   */
  domain: 'Domain',
  /**
   * @description Column header for the remote IP address column in network log table of the Network panel.
   */
  remoteAddress: 'Remote address',
  /**
   * @description Column header for the resource MIME type or category column in network log table of the Network panel.
   */
  type: 'Type',
  /**
   * @description Column header for the request initiator column in network log table of the Network panel.
   */
  initiator: 'Initiator',
  /**
   * @description Column header for the override status column in network log table of the Network panel.
   */
  hasOverrides: 'Has overrides',
  /**
   * @description Column header for the initiator IP address space column in network log table of the Network panel.
   */
  initiatorAddressSpace: 'Initiator address space',
  /**
   * @description Column header for the request cookie count column in network log table of the Network panel.
   */
  cookies: 'Cookies',
  /**
   * @description Column header for the set cookies count column in network log table of the Network panel.
   */
  setCookies: 'Set cookies',
  /**
   * @description Column header for the request transfer and resource size column in network log table of the Network panel.
   */
  size: 'Size',
  /**
   * @description Column header for the resource decoded content size column in network log table of the Network panel.
   */
  content: 'Content',
  /**
   * @description Column header for the total request duration column in network log table of the Network panel.
   */
  time: 'Time',
  /**
   * @description Column header for the request fetch priority column in network log table of the Network panel.
   */
  priority: 'Priority',
  /**
   * @description Column header for the connection ID column in network log table of the Network panel.
   */
  connectionId: 'Connection ID',
  /**
   * @description Column header for the remote IP address space column in network log table of the Network panel.
   */
  remoteAddressSpace: 'Remote address space',
  /**
   * @description Column header for the ad-related status column in network log table of the Network panel.
   */
  isAdRelated: 'Is ad-related',
  /**
   * @description Column header for the render-blocking status column in network log table of the Network panel.
   */
  renderBlocking: 'Render-blocking',
  /**
   * @description Column header for the preloaded status column in network log table of the Network panel.
   */
  isPreloaded: 'Preloaded',
  /**
   * @description Column header for the execution context column in network log table of the Network panel.
   */
  executionContext: 'Execution context',
} as const;
const str_ = i18n.i18n.registerUIStrings('panels/network/NetworkLogViewColumns.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);
const i18nLazyString = i18n.i18n.getLazilyComputedLocalizedString.bind(undefined, str_);

export class NetworkLogViewColumns {
  private networkLogView: NetworkLogView;
  private readonly persistentSettings: Common.Settings.Setting<Record<string, {
    visible: boolean,
    title: string,
  }>>;
  private readonly networkLogLargeRowsSetting: Common.Settings.Setting<boolean>;
  private readonly eventDividers: Map<string, number[]>;
  private eventDividersShown: boolean;
  private gridMode: boolean;
  private columns: Descriptor[];
  private waterfallRequestsAreStale: boolean;
  private waterfallScrollerWidthIsStale: boolean;
  private readonly popupLinkifier: Components.Linkifier.Linkifier;
  readonly #largeRowsListener: Common.EventTarget.EventDescriptor;
  readonly #onThemeChange = (): void => {
    this.scheduleRefresh();
  };
  private calculatorsMap: Map<string, NetworkTimeCalculator.NetworkTimeCalculator>;
  private lastWheelTime: number;
  #dataGrid!: DataGrid.SortableDataGrid.SortableDataGrid<NetworkNode>;
  #isWaterfallVisible = false;
  private waterfallColumn!: NetworkWaterfallColumn;
  private activeScroller!: Element;
  private dataGridScroller!: HTMLElement;
  private waterfallScroller!: HTMLElement;
  private waterfallScrollerContent!: HTMLDivElement;
  private waterfallHeaderElement!: HTMLElement;
  private waterfallColumnSortIcon!: Icon;
  private activeWaterfallSortId!: WaterfallSortIds;
  private popoverHelper?: UI.PopoverHelper.PopoverHelper;
  private hasScrollerTouchStarted?: boolean;
  private scrollerTouchStartPos?: number;
  constructor(
      networkLogView: NetworkLogView, timeCalculator: NetworkTimeCalculator.NetworkTransferTimeCalculator,
      durationCalculator: NetworkTimeCalculator.NetworkTransferDurationCalculator,
      networkLogLargeRowsSetting: Common.Settings.Setting<boolean>) {
    this.networkLogView = networkLogView;

    this.persistentSettings = Common.Settings.Settings.instance().createSetting('network-log-columns', {});

    this.networkLogLargeRowsSetting = networkLogLargeRowsSetting;
    this.#largeRowsListener = this.networkLogLargeRowsSetting.addChangeListener(this.updateRowsSize, this);

    this.eventDividers = new Map();
    this.eventDividersShown = false;

    this.gridMode = true;

    this.columns = [];

    this.waterfallRequestsAreStale = false;
    this.waterfallScrollerWidthIsStale = true;

    this.popupLinkifier = new Components.Linkifier.Linkifier();

    this.calculatorsMap = new Map();
    this.calculatorsMap.set(CalculatorTypes.TIME, timeCalculator);
    this.calculatorsMap.set(CalculatorTypes.DURATION, durationCalculator);

    this.lastWheelTime = 0;

    this.setupDataGrid();
    this.setupWaterfall();

    ThemeSupport.ThemeSupport.instance().addEventListener(ThemeSupport.ThemeChangeEvent.eventName, this.#onThemeChange);
  }

  /** Removes the listeners on settings and on the theme. */
  dispose(): void {
    Common.EventTarget.removeEventListeners([this.#largeRowsListener]);
    ThemeSupport.ThemeSupport.instance().removeEventListener(ThemeSupport.ThemeChangeEvent.eventName,
                                                             this.#onThemeChange);
    this.popupLinkifier.dispose();
  }

  private static convertToDataGridDescriptor(columnConfig: Descriptor): DataGrid.DataGrid.ColumnDescriptor {
    const title = columnConfig.title instanceof Function ? columnConfig.title() : columnConfig.title;
    return {
      id: columnConfig.id,
      title: title as Common.UIString.LocalizedString,
      sortable: columnConfig.sortable,
      align: columnConfig.align,
      nonSelectable: columnConfig.nonSelectable,
      weight: columnConfig.weight,
      allowInSortByEvenWhenHidden: columnConfig.allowInSortByEvenWhenHidden,
    };
  }

  wasShown(): void {
    this.updateWaterfallScroller();
    this.updateRowsSize();
  }

  willHide(): void {
    if (this.popoverHelper) {
      this.popoverHelper.hidePopover();
    }
  }

  reset(): void {
    if (this.popoverHelper) {
      this.popoverHelper.hidePopover();
    }
    this.eventDividers.clear();
  }

  private setupDataGrid(): void {
    const defaultColumns = DEFAULT_COLUMNS;
    const defaultColumnConfig = DEFAULT_COLUMN_CONFIG;
    this.columns = ([] as Descriptor[]);
    for (const currentConfigColumn of defaultColumns) {
      const descriptor = Object.assign({}, defaultColumnConfig, currentConfigColumn);
      const columnConfig = (descriptor as Descriptor);
      columnConfig.id = columnConfig.id;
      if (columnConfig.subtitle) {
        const title = columnConfig.title instanceof Function ? columnConfig.title() : columnConfig.title;
        const subtitle = columnConfig.subtitle instanceof Function ? columnConfig.subtitle() : columnConfig.subtitle;
        columnConfig.titleDOMFragment = this.makeHeaderFragment(title, subtitle);
      }
      this.columns.push(columnConfig);
    }
    this.loadCustomColumnsAndSettings();

    this.popoverHelper = new UI.PopoverHelper.PopoverHelper(
        this.networkLogView.element, this.getPopoverRequest.bind(this), 'network.initiator-stacktrace');
    this.popoverHelper.setTimeout(300, 300);
    this.#dataGrid = new DataGrid.SortableDataGrid.SortableDataGrid<NetworkNode>(({
      displayName: (i18nString(UIStrings.networkLog) as string),
      columns: this.columns.map(NetworkLogViewColumns.convertToDataGridDescriptor),
    }));
    this.dataGridScroller = (this.#dataGrid.scrollContainer as HTMLDivElement);

    this.updateColumns();
    this.#dataGrid.addEventListener(DataGrid.DataGrid.Events.SORTING_CHANGED, this.sortHandler, this);
    this.#dataGrid.setHeaderContextMenuCallback(this.#headerContextMenu.bind(this));

    this.activeWaterfallSortId = WaterfallSortIds.StartTime;
    this.#dataGrid.markColumnAsSortedBy(INITIAL_SORT_COLUMN, DataGrid.DataGrid.Order.Ascending);

    const widget = this.#dataGrid.asWidget();
    widget.setMinimumSize(150, 0);
  }

  private setupWaterfall(): void {
    this.waterfallColumn = new NetworkWaterfallColumn(this.networkLogView.calculator());

    this.waterfallColumn.element.addEventListener('contextmenu', handleContextMenu.bind(this));
    this.waterfallColumn.element.addEventListener('wheel', this.onMouseWheel.bind(this, false), {passive: true});
    this.waterfallColumn.element.addEventListener('touchstart', this.onTouchStart.bind(this));
    this.waterfallColumn.element.addEventListener('touchmove', this.onTouchMove.bind(this));
    this.waterfallColumn.element.addEventListener('touchend', this.onTouchEnd.bind(this));

    this.dataGridScroller.addEventListener('wheel', this.onMouseWheel.bind(this, true), true);
    this.dataGridScroller.addEventListener('touchstart', this.onTouchStart.bind(this));
    this.dataGridScroller.addEventListener('touchmove', this.onTouchMove.bind(this));
    this.dataGridScroller.addEventListener('touchend', this.onTouchEnd.bind(this));
    this.waterfallScroller = this.waterfallColumn.contentElement.createChild('div', 'network-waterfall-v-scroll');
    this.waterfallScrollerContent = this.waterfallScroller.createChild('div', 'network-waterfall-v-scroll-content');

    this.#dataGrid.addEventListener(DataGrid.DataGrid.Events.PADDING_CHANGED, () => {
      this.waterfallScrollerWidthIsStale = true;
      this.syncScrollers();
    });
    this.#dataGrid.addEventListener(
        DataGrid.ViewportDataGrid.Events.VIEWPORT_CALCULATED, this.redrawWaterfallColumn.bind(this));

    this.createWaterfallHeader();
    this.waterfallColumn.contentElement.classList.add('network-waterfall-view');

    this.waterfallColumn.setMinimumSize(100, 0);

    this.switchViewMode(false);

    function handleContextMenu(this: NetworkLogViewColumns, event: MouseEvent): void {
      const node = this.waterfallColumn.getNodeFromPoint(event.offsetY);
      if (!node) {
        return;
      }
      const request = node.request();
      if (!request) {
        return;
      }
      const contextMenu = new UI.ContextMenu.ContextMenu(event);
      this.networkLogView.handleContextMenuForRequest(contextMenu, request);
      void contextMenu.show();
    }
  }

  private onMouseWheel(shouldConsume: boolean, event: WheelEvent): void {
    if (shouldConsume) {
      event.consume(true);
    }
    const hasRecentWheel = Date.now() - this.lastWheelTime < 80;
    this.activeScroller.scrollBy({top: event.deltaY, behavior: hasRecentWheel ? 'auto' : 'smooth'});
    this.syncScrollers();
    this.lastWheelTime = Date.now();
  }

  private onTouchStart(event: TouchEvent): void {
    this.hasScrollerTouchStarted = true;
    this.scrollerTouchStartPos = event.changedTouches[0].pageY;
  }

  private onTouchMove(event: TouchEvent): void {
    if (!this.hasScrollerTouchStarted) {
      return;
    }

    const currentPos = event.changedTouches[0].pageY;
    const delta = (this.scrollerTouchStartPos as number) - currentPos;

    this.activeScroller.scrollBy({top: delta, behavior: 'auto'});
    this.syncScrollers();

    this.scrollerTouchStartPos = currentPos;
  }

  private onTouchEnd(): void {
    this.hasScrollerTouchStarted = false;
  }

  private syncScrollers(): void {
    if (this.waterfallColumn.isHidden()) {
      return;
    }
    this.waterfallScrollerContent.style.height =
        this.dataGridScroller.scrollHeight - this.#dataGrid.headerHeight() + 'px';
    this.updateScrollerWidthIfNeeded();
    this.dataGridScroller.scrollTop = this.waterfallScroller.scrollTop;
  }

  private updateScrollerWidthIfNeeded(): void {
    if (this.waterfallScrollerWidthIsStale) {
      this.waterfallScrollerWidthIsStale = false;
      this.waterfallColumn.setRightPadding(
          this.waterfallScroller.offsetWidth - this.waterfallScrollerContent.offsetWidth);
    }
  }

  private redrawWaterfallColumn(): void {
    if (!this.waterfallRequestsAreStale) {
      this.updateScrollerWidthIfNeeded();
      this.waterfallColumn.update(
          this.activeScroller.scrollTop, this.eventDividersShown ? this.eventDividers : undefined);
      return;
    }
    this.syncScrollers();
    const nodes = this.networkLogView.flatNodesList();
    this.waterfallColumn.update(this.activeScroller.scrollTop, this.eventDividers, nodes);
  }

  private createWaterfallHeader(): void {
    this.waterfallHeaderElement = this.waterfallColumn.contentElement.createChild('div', 'network-waterfall-header');
    this.waterfallHeaderElement.setAttribute(
        'jslog', `${VisualLogging.tableHeader('waterfall').track({click: true, resize: true})}`);
    this.waterfallHeaderElement.addEventListener('click', waterfallHeaderClicked.bind(this));
    this.waterfallHeaderElement.addEventListener('contextmenu', event => {
      const contextMenu = new UI.ContextMenu.ContextMenu(event);
      this.#headerContextMenu(contextMenu);
      void contextMenu.show();
    });
    this.waterfallHeaderElement.createChild('div', 'hover-layer');
    const innerElement = this.waterfallHeaderElement.createChild('div');
    innerElement.textContent = i18nString(UIStrings.waterfall);
    this.waterfallColumnSortIcon = new Icon();
    this.waterfallColumnSortIcon.className = 'sort-order-icon';
    this.waterfallHeaderElement.createChild('div', 'sort-order-icon-container')
        .appendChild(this.waterfallColumnSortIcon);

    function waterfallHeaderClicked(this: NetworkLogViewColumns): void {
      const sortOrders = DataGrid.DataGrid.Order;
      const wasSortedByWaterfall = this.#dataGrid.sortColumnId() === 'waterfall';
      const wasSortedAscending = this.#dataGrid.isSortOrderAscending();
      const sortOrder = wasSortedByWaterfall && wasSortedAscending ? sortOrders.Descending : sortOrders.Ascending;
      this.#dataGrid.markColumnAsSortedBy('waterfall', sortOrder);
      this.sortHandler();
    }
  }

  setCalculator(x: NetworkTimeCalculator.NetworkTimeCalculator): void {
    this.waterfallColumn.setCalculator(x);
  }

  scheduleRefresh(): void {
    this.waterfallColumn.scheduleDraw();
  }
  private updateRowsSize(): void {
    const largeRows = Boolean(this.networkLogLargeRowsSetting.get());

    this.#dataGrid.element.classList.toggle('small', !largeRows);
    this.#dataGrid.scheduleUpdate();

    this.waterfallScrollerWidthIsStale = true;
    this.waterfallColumn.setRowHeight(largeRows ? 41 : 21);
    this.waterfallScroller.classList.toggle('small', !largeRows);
    this.waterfallHeaderElement.classList.toggle('small', !largeRows);

    // Request an animation frame because under certain conditions
    // (see crbug.com/1019723) this.waterfallScroller.offsetTop does
    // not return the value it's supposed to return as of the applied
    // css classes.
    window.requestAnimationFrame(() => {
      this.waterfallColumn.setHeaderHeight(this.waterfallScroller.offsetTop);
      this.waterfallColumn.scheduleDraw();
    });
  }

  dataGrid(): DataGrid.SortableDataGrid.SortableDataGrid<NetworkNode> {
    return this.#dataGrid;
  }

  waterfall(): NetworkWaterfallColumn {
    return this.waterfallColumn;
  }

  isWaterfallVisible(): boolean {
    return this.#isWaterfallVisible;
  }

  sortByCurrentColumn(): void {
    this.sortHandler();
  }

  filterChanged(): void {
    // Request an animation frame because when the filter is cleared the
    // NetworkLogView can be empty until it has been invalidated (see
    // crbug.com/379762016).
    window.requestAnimationFrame(() => {
      this.#dataGrid.scheduleUpdate();
    });
  }

  private sortHandler(): void {
    const columnId = this.#dataGrid.sortColumnId();
    this.networkLogView.removeAllNodeHighlights();
    this.waterfallRequestsAreStale = true;
    if (columnId === 'waterfall') {
      if (this.#dataGrid.sortOrder() === DataGrid.DataGrid.Order.Ascending) {
        this.waterfallColumnSortIcon.name = 'triangle-up';
      } else {
        this.waterfallColumnSortIcon.name = 'triangle-down';
      }
      this.waterfallColumnSortIcon.hidden = false;

      const sortFunction =
          (NetworkRequestNode.RequestPropertyComparator.bind(null, this.activeWaterfallSortId) as
               (arg0: DataGrid.SortableDataGrid.SortableDataGridNode<NetworkNode>,
                arg1: DataGrid.SortableDataGrid.SortableDataGridNode<NetworkNode>) => number);
      this.#dataGrid.sortNodes(sortFunction, !this.#dataGrid.isSortOrderAscending());
      this.dataGridSortedForTest();
      return;
    }
    this.waterfallColumnSortIcon.hidden = true;
    this.waterfallColumnSortIcon.name = null;

    const columnConfig = this.columns.find(columnConfig => columnConfig.id === columnId);
    if (!columnConfig?.sortingFunction) {
      return;
    }
    const sortingFunction =
        (columnConfig.sortingFunction as
             ((arg0: DataGrid.SortableDataGrid.SortableDataGridNode<NetworkNode>,
               arg1: DataGrid.SortableDataGrid.SortableDataGridNode<NetworkNode>) => number) |
         undefined);
    if (!sortingFunction) {
      return;
    }
    this.#dataGrid.sortNodes(sortingFunction, !this.#dataGrid.isSortOrderAscending());
    this.dataGridSortedForTest();
  }

  private dataGridSortedForTest(): void {
  }

  private updateColumns(): void {
    if (!this.#dataGrid) {
      return;
    }
    const visibleColumns = new Set<string>();
    if (this.gridMode) {
      for (const columnConfig of this.columns) {
        if (columnConfig.id === 'waterfall') {
          this.setWaterfallVisibility(columnConfig.visible);
        } else if (columnConfig.visible) {
          visibleColumns.add(columnConfig.id);
        }
      }
    } else {
      // Find the first visible column from the path group
      const visibleColumn = this.columns.find(c => c.hideableGroup === 'path' && c.visible);
      if (visibleColumn) {
        visibleColumns.add(visibleColumn.id);
      } else {
        // This should not happen because inside a hideableGroup
        // there should always be at least one column visible
        // This is just in case.
        visibleColumns.add('name');
      }
      this.setWaterfallVisibility(false);
    }
    this.#dataGrid.setColumnsVisibility(visibleColumns);
  }

  switchViewMode(gridMode: boolean): void {
    if (this.gridMode === gridMode) {
      return;
    }
    this.gridMode = gridMode;
    this.updateColumns();
    this.updateRowsSize();
  }

  private toggleColumnVisibility(columnConfig: Descriptor): void {
    this.loadCustomColumnsAndSettings();
    columnConfig.visible = !columnConfig.visible;
    this.saveColumnsSettings();
    this.updateColumns();
    this.updateRowsSize();
  }

  private setWaterfallVisibility(visible: boolean): void {
    if (!this.waterfallScroller) {
      return;
    }
    const visibilityChanged = this.#isWaterfallVisible !== visible;
    this.#isWaterfallVisible = visible;
    if (!visible) {
      this.networkLogView.removeAllNodeHighlights();
    }
    this.updateWaterfallScroller();
    if (visibilityChanged) {
      this.networkLogView.requestUpdate();
    }
  }

  updateWaterfallScroller(): void {
    if (!this.waterfallScroller) {
      return;
    }
    if (this.#isWaterfallVisible) {
      if (this.waterfallColumn.isShowing() && this.activeScroller !== this.waterfallScroller) {
        this.activeScroller = this.waterfallScroller;
        this.waterfallScrollerContent.style.height =
            this.dataGridScroller.scrollHeight - this.#dataGrid.headerHeight() + 'px';
        this.waterfallScroller.scrollTop = this.dataGridScroller.scrollTop;
        this.#dataGrid.setScrollContainer(this.waterfallScroller);
      }
    } else if (this.activeScroller !== this.dataGridScroller) {
      if (this.waterfallColumn.isShowing()) {
        this.dataGridScroller.scrollTop = this.waterfallScroller.scrollTop;
      }
      this.activeScroller = this.dataGridScroller;
      this.#dataGrid.setScrollContainer(this.dataGridScroller);
    }
  }

  private saveColumnsSettings(): void {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const saveableSettings: Record<string, any> = {};
    for (const columnConfig of this.columns) {
      saveableSettings[columnConfig.id] = {
        visible: columnConfig.visible,
        title: columnConfig.title,
      };
    }

    this.persistentSettings.set(saveableSettings);
  }

  private loadCustomColumnsAndSettings(): void {
    const savedSettings = this.persistentSettings.get();
    const columnIds = Object.keys(savedSettings);
    for (const columnId of columnIds) {
      const setting = savedSettings[columnId];
      let columnConfig = this.columns.find(columnConfig => columnConfig.id === columnId);
      if (!columnConfig && setting.title) {
        columnConfig = this.registerCustomHeader(setting.title, columnId) || undefined;
      }

      if (columnConfig) {
        if (columnConfig.hideable && typeof setting.visible === 'boolean') {
          columnConfig.visible = Boolean(setting.visible);
        }
        if (typeof setting.title === 'string') {
          columnConfig.title = setting.title;
        }
      }
    }
  }

  private makeHeaderFragment(title: string, subtitle: string): DocumentFragment {
    const fragment = document.createDocumentFragment();
    UI.UIUtils.createTextChild(fragment, title);
    const subtitleDiv = fragment.createChild('div', 'network-header-subtitle');
    UI.UIUtils.createTextChild(subtitleDiv, subtitle);
    return fragment;
  }

  #headerContextMenu(contextMenu: UI.ContextMenu.SubMenu): void {
    const columnConfigs = this.columns.filter(columnConfig => columnConfig.hideable);
    const nonRequestResponseHeaders =
        columnConfigs.filter(columnConfig => !columnConfig.isRequestHeader && !columnConfig.isResponseHeader);

    const hideableGroups = new Map<string, Descriptor[]>();
    const nonRequestResponseHeadersWithoutGroup: Descriptor[] = [];

    // Sort columns into their groups
    for (const columnConfig of nonRequestResponseHeaders) {
      if (!columnConfig.hideableGroup) {
        nonRequestResponseHeadersWithoutGroup.push(columnConfig);
      } else {
        const name = columnConfig.hideableGroup;
        let hideableGroup = hideableGroups.get(name);
        if (!hideableGroup) {
          hideableGroup = [];
          hideableGroups.set(name, hideableGroup);
        }

        hideableGroup.push(columnConfig);
      }
    }

    // Add all the groups first
    for (const group of hideableGroups.values()) {
      const visibleColumns = group.filter(columnConfig => columnConfig.visible);

      for (const columnConfig of group) {
        // Make sure that at least one item in every group is enabled
        const disabled = visibleColumns.length === 1 && visibleColumns[0] === columnConfig;
        const title = columnConfig.title instanceof Function ? columnConfig.title() : columnConfig.title;

        contextMenu.headerSection().appendCheckboxItem(
            title, this.toggleColumnVisibility.bind(this, columnConfig),
            {checked: columnConfig.visible, disabled, jslogContext: columnConfig.id});
      }

      contextMenu.headerSection().appendSeparator();
    }

    // Add normal columns not belonging to any group
    for (const columnConfig of nonRequestResponseHeadersWithoutGroup) {
      const title = columnConfig.title instanceof Function ? columnConfig.title() : columnConfig.title;
      contextMenu.headerSection().appendCheckboxItem(
          title, this.toggleColumnVisibility.bind(this, columnConfig),
          {checked: columnConfig.visible, jslogContext: columnConfig.id});
    }

    const responseSubMenu =
        contextMenu.footerSection().appendSubMenuItem(i18nString(UIStrings.responseHeaders), false, 'response-headers');
    const responseHeaders = columnConfigs.filter(columnConfig => columnConfig.isResponseHeader);
    for (const columnConfig of responseHeaders) {
      const title = columnConfig.title instanceof Function ? columnConfig.title() : columnConfig.title;
      responseSubMenu.defaultSection().appendCheckboxItem(
          title, this.toggleColumnVisibility.bind(this, columnConfig),
          {checked: columnConfig.visible, jslogContext: columnConfig.id});
    }

    responseSubMenu.footerSection().appendItem(
        i18nString(UIStrings.manageHeaderColumns), this.manageResponseCustomHeaderDialog.bind(this),
        {jslogContext: 'manage-header-columns'});

    const requestSubMenu =
        contextMenu.footerSection().appendSubMenuItem(i18nString(UIStrings.requestHeaders), false, 'request-headers');
    const requestHeaders = columnConfigs.filter(columnConfig => columnConfig.isRequestHeader);
    for (const columnConfig of requestHeaders) {
      const title = columnConfig.title instanceof Function ? columnConfig.title() : columnConfig.title;
      requestSubMenu.defaultSection().appendCheckboxItem(
          title, this.toggleColumnVisibility.bind(this, columnConfig),
          {checked: columnConfig.visible, jslogContext: columnConfig.id});
    }

    requestSubMenu.footerSection().appendItem(
        i18nString(UIStrings.manageHeaderColumns), this.manageRequestCustomHeaderDialog.bind(this),
        {jslogContext: 'manage-header-columns'});

    const waterfallSortIds = WaterfallSortIds;
    const waterfallSubMenu =
        contextMenu.footerSection().appendSubMenuItem(i18nString(UIStrings.waterfall), false, 'waterfall');
    waterfallSubMenu.defaultSection().appendCheckboxItem(
        i18nString(UIStrings.startTime), setWaterfallMode.bind(this, waterfallSortIds.StartTime),
        {checked: this.activeWaterfallSortId === waterfallSortIds.StartTime, jslogContext: 'start-time'});
    waterfallSubMenu.defaultSection().appendCheckboxItem(
        i18nString(UIStrings.responseTime), setWaterfallMode.bind(this, waterfallSortIds.ResponseTime),
        {checked: this.activeWaterfallSortId === waterfallSortIds.ResponseTime, jslogContext: 'response-time'});
    waterfallSubMenu.defaultSection().appendCheckboxItem(
        i18nString(UIStrings.endTime), setWaterfallMode.bind(this, waterfallSortIds.EndTime),
        {checked: this.activeWaterfallSortId === waterfallSortIds.EndTime, jslogContext: 'end-time'});
    waterfallSubMenu.defaultSection().appendCheckboxItem(
        i18nString(UIStrings.totalDuration), setWaterfallMode.bind(this, waterfallSortIds.Duration),
        {checked: this.activeWaterfallSortId === waterfallSortIds.Duration, jslogContext: 'total-duration'});
    waterfallSubMenu.defaultSection().appendCheckboxItem(
        i18nString(UIStrings.latency), setWaterfallMode.bind(this, waterfallSortIds.Latency),
        {checked: this.activeWaterfallSortId === waterfallSortIds.Latency, jslogContext: 'latency'});

    function setWaterfallMode(this: NetworkLogViewColumns, sortId: WaterfallSortIds): void {
      let calculator = this.calculatorsMap.get(CalculatorTypes.TIME);
      const waterfallSortIds = WaterfallSortIds;
      if (sortId === waterfallSortIds.Duration || sortId === waterfallSortIds.Latency) {
        calculator = this.calculatorsMap.get(CalculatorTypes.DURATION);
      }
      this.networkLogView.setCalculator((calculator as NetworkTimeCalculator.NetworkTimeCalculator));

      this.activeWaterfallSortId = sortId;
      this.#dataGrid.markColumnAsSortedBy('waterfall', DataGrid.DataGrid.Order.Ascending);
      this.sortHandler();
    }
  }

  private async showCustomHeadersDialog(view: NetworkManageCustomHeadersView, jslogContext: string): Promise<void> {
    const dialog = new UI.Dialog.Dialog(jslogContext);
    view.show(dialog.contentElement);
    dialog.setSizeBehavior(UI.GlassPane.SizeBehavior.MEASURE_CONTENT);
    dialog.show(this.networkLogView.element);
    // The view renders asynchronously; MEASURE_CONTENT only measures on show().
    await view.updateComplete;
    dialog.positionContent();
  }

  private manageRequestCustomHeaderDialog(): void {
    const customHeadersRequest = [];
    for (const columnConfig of this.columns) {
      const title = columnConfig.title instanceof Function ? columnConfig.title() : columnConfig.title;
      if (columnConfig.isRequestHeader) {
        customHeadersRequest.push({title, editable: columnConfig.isCustomHeader});
      }
    }

    const manageCustomHeadersRequest = new NetworkManageCustomHeadersView(
        customHeadersRequest,
        headerTitle => Boolean(this.addCustomHeader(headerTitle, `request-header-${headerTitle}`)),
        (oldHeaderId, headerTitle) => Boolean(
            this.changeCustomHeader(`request-header-${oldHeaderId}`, headerTitle, `request-header-${headerTitle}`)),
        headerTitle => Boolean(this.removeCustomHeader(`request-header-${headerTitle}`)));
    void this.showCustomHeadersDialog(manageCustomHeadersRequest, 'manage-custom-request-headers');
  }

  private manageResponseCustomHeaderDialog(): void {
    const customHeadersResponse = [];

    for (const columnConfig of this.columns) {
      const title = columnConfig.title instanceof Function ? columnConfig.title() : columnConfig.title;
      if (columnConfig.isResponseHeader) {
        customHeadersResponse.push({title, editable: columnConfig.isCustomHeader});
      }
    }

    const manageCustomHeadersResponse = new NetworkManageCustomHeadersView(
        customHeadersResponse,
        headerTitle => Boolean(this.addCustomHeader(headerTitle, `response-header-${headerTitle}`)),
        (oldHeaderId, headerTitle) => Boolean(
            this.changeCustomHeader(`response-header-${oldHeaderId}`, headerTitle, `response-header-${headerTitle}`)),
        headerTitle => Boolean(this.removeCustomHeader(`response-header-${headerTitle}`)));
    void this.showCustomHeadersDialog(manageCustomHeadersResponse, 'manage-custom-response-headers');
  }

  private removeCustomHeader(headerId: string): boolean {
    headerId = headerId.toLowerCase();
    const index = this.columns.findIndex(columnConfig => columnConfig.id === headerId);
    if (index === -1) {
      return false;
    }

    this.columns.splice(index, 1);
    this.#dataGrid.removeColumn(headerId);
    this.saveColumnsSettings();
    this.updateColumns();
    return true;
  }

  private addCustomHeader(headerTitle: string, headerId?: string, index?: number): Descriptor|null {
    const columnConfig = this.registerCustomHeader(headerTitle, headerId, index);
    if (columnConfig) {
      this.saveColumnsSettings();
      this.updateColumns();
    }
    return columnConfig;
  }

  private registerCustomHeader(headerTitle: string, headerId?: string, index?: number): Descriptor|null {
    if (!headerId) {
      headerId = headerTitle;
    }
    headerId = headerId.toLowerCase();

    if (index === undefined) {
      index = this.columns.length - 1;
    }

    const currentColumnConfig = this.columns.find(columnConfig => columnConfig.id === headerId);
    if (currentColumnConfig) {
      return null;
    }

    const isRequestHeader = headerId.startsWith('request-header-');
    // The comparators look up the raw header value by its actual name, so strip
    // the 'request-header-'/'response-header-' prefix from the column id first.
    const headerName = headerId.replace(/^(?:request|response)-header-/, '');
    const sortingFunction = isRequestHeader ? NetworkRequestNode.RequestHeaderStringComparator.bind(null, headerName) :
                                              NetworkRequestNode.ResponseHeaderStringComparator.bind(null, headerName);

    const columnConfigBase = Object.assign({}, DEFAULT_COLUMN_CONFIG, {
      id: headerId,
      title: headerTitle,
      isRequestHeader,
      isResponseHeader: !isRequestHeader,
      isCustomHeader: true,
      visible: true,
      sortingFunction,
    });

    // Split out the column config from the typed version, as doing it in a single assignment causes
    // issues with Closure compiler.
    const columnConfig = columnConfigBase as Descriptor;

    this.columns.splice(index, 0, columnConfig);
    if (this.#dataGrid) {
      this.#dataGrid.addColumn(NetworkLogViewColumns.convertToDataGridDescriptor(columnConfig), index);
    }
    return columnConfig;
  }

  private changeCustomHeader(oldHeaderId: string, newHeaderTitle: string, newHeaderId?: string): boolean {
    const headerType = oldHeaderId.startsWith('request-header-') ? 'request' : 'response';
    if (!newHeaderId) {
      newHeaderId = `${headerType}-header-${newHeaderTitle.toLowerCase()}`;
    }
    oldHeaderId = oldHeaderId.toLowerCase();
    const oldIndex = this.columns.findIndex(columnConfig => columnConfig.id === oldHeaderId);
    const oldColumnConfig = this.columns[oldIndex];
    const currentColumnConfig = this.columns.find(columnConfig => columnConfig.id === newHeaderId);
    if (!oldColumnConfig || (currentColumnConfig && oldHeaderId !== newHeaderId)) {
      return false;
    }

    this.removeCustomHeader(oldHeaderId);
    this.addCustomHeader(newHeaderTitle, newHeaderId, oldIndex);
    return true;
  }

  private getPopoverRequest(event: Event): UI.PopoverHelper.PopoverRequest|null {
    if (!this.gridMode) {
      return null;
    }
    const hoveredNode = this.networkLogView.hoveredNode();
    if (!hoveredNode || !event.target) {
      return null;
    }

    const anchor = (event.target as HTMLElement).enclosingNodeOrSelfWithClass('network-script-initiated');
    if (!anchor) {
      return null;
    }
    const request = hoveredNode.request();
    if (!request) {
      return null;
    }
    let descriptor: Common.EventTarget.EventDescriptor|undefined = undefined;
    return {
      box: anchor.boxInWindow(),
      show: async (popover: UI.GlassPane.GlassPane) => {
        const content = await RequestInitiatorView.createStackTracePreview((request), this.popupLinkifier, false);
        if (!content) {
          return false;
        }
        descriptor = content.stackTrace?.addEventListener(StackTrace.StackTrace.Events.UPDATED, async () => {
          await content.preview.updateComplete;
          popover.setSizeBehavior(UI.GlassPane.SizeBehavior.MEASURE_CONTENT);
        });
        content.preview.show(popover.contentElement);
        await content.preview.updateComplete.then(() => {
          popover.setSizeBehavior(UI.GlassPane.SizeBehavior.MEASURE_CONTENT);
        });
        return true;
      },
      hide: () => {
        this.popupLinkifier.reset();
        if (descriptor) {
          Common.EventTarget.removeEventListeners([descriptor]);
        }
      },
    };
  }

  addEventDividers(times: number[], className: string): void {
    // TODO(allada) Remove this and pass in the color.
    let color = 'transparent';
    switch (className) {
      case 'network-dcl-divider':
        color = ThemeSupport.ThemeSupport.instance().getComputedValue('--sys-color-blue');
        break;
      case 'network-load-divider':
        color = ThemeSupport.ThemeSupport.instance().getComputedValue('--sys-color-error');
        break;
      default:
        return;
    }
    const currentTimes = this.eventDividers.get(color) || [];
    this.eventDividers.set(color, currentTimes.concat(times));
    this.networkLogView.scheduleRefresh();
  }

  hideEventDividers(): void {
    this.eventDividersShown = true;
    this.redrawWaterfallColumn();
  }

  showEventDividers(): void {
    this.eventDividersShown = false;
    this.redrawWaterfallColumn();
  }

  selectFilmStripFrame(time: number): void {
    this.eventDividers.set(FILM_STRIP_DIVIDER_COLOR, [time]);
    this.redrawWaterfallColumn();
  }

  clearFilmStripFrame(): void {
    this.eventDividers.delete(FILM_STRIP_DIVIDER_COLOR);
    this.redrawWaterfallColumn();
  }
}

const INITIAL_SORT_COLUMN = 'waterfall';

const enum CalculatorTypes {
  DURATION = 'Duration',
  TIME = 'Time',
}

const DEFAULT_COLUMN_CONFIG = {
  subtitle: null,
  visible: false,
  weight: 6,
  sortable: true,
  hideable: true,
  hideableGroup: null,
  nonSelectable: false,
  isRequestHeader: false,
  isResponseHeader: false,
  isCustomHeader: false,
  allowInSortByEvenWhenHidden: false,
};

const DEFAULT_COLUMNS = [
  {
    id: 'request-number',
    title: i18nLazyString(UIStrings.requestNumber),
    align: DataGrid.DataGrid.Align.RIGHT,
    sortingFunction: NetworkRequestNode.RequestNumberComparator,
  },
  {
    id: 'name',
    title: i18nLazyString(UIStrings.name),
    subtitle: i18nLazyString(UIStrings.path),
    visible: true,
    weight: 20,
    hideable: true,
    hideableGroup: 'path',
    sortingFunction: NetworkRequestNode.NameComparator,
  },
  {
    id: 'path',
    title: i18nLazyString(UIStrings.path),
    hideable: true,
    hideableGroup: 'path',
    sortingFunction: NetworkRequestNode.RequestPropertyComparator.bind(null, 'pathname'),
  },
  {
    id: 'url',
    title: i18nLazyString(UIStrings.url),
    hideable: true,
    hideableGroup: 'path',
    sortingFunction: NetworkRequestNode.RequestURLComparator,
  },
  {
    id: 'method',
    title: i18nLazyString(UIStrings.method),
    sortingFunction: NetworkRequestNode.RequestPropertyComparator.bind(null, 'requestMethod'),
  },
  {
    id: 'status',
    title: i18nLazyString(UIStrings.status),
    visible: true,
    subtitle: i18nLazyString(UIStrings.text),
    sortingFunction: NetworkRequestNode.RequestPropertyComparator.bind(null, 'statusCode'),
  },
  {
    id: 'protocol',
    title: i18nLazyString(UIStrings.protocol),
    sortingFunction: NetworkRequestNode.RequestPropertyComparator.bind(null, 'protocol'),
  },
  {
    id: 'scheme',
    title: i18nLazyString(UIStrings.scheme),
    sortingFunction: NetworkRequestNode.RequestPropertyComparator.bind(null, 'scheme'),
  },
  {
    id: 'domain',
    title: i18nLazyString(UIStrings.domain),
    sortingFunction: NetworkRequestNode.RequestPropertyComparator.bind(null, 'domain'),
  },
  {
    id: 'remote-address',
    title: i18nLazyString(UIStrings.remoteAddress),
    weight: 10,
    align: DataGrid.DataGrid.Align.RIGHT,
    sortingFunction: NetworkRequestNode.RemoteAddressComparator,
  },
  {
    id: 'remote-address-space',
    title: i18nLazyString(UIStrings.remoteAddressSpace),
    visible: false,
    weight: 10,
    sortingFunction: NetworkRequestNode.RemoteAddressSpaceComparator,
  },
  {
    id: 'type',
    title: i18nLazyString(UIStrings.type),
    visible: true,
    sortingFunction: NetworkRequestNode.TypeComparator,
  },
  {
    id: 'initiator',
    title: i18nLazyString(UIStrings.initiator),
    visible: true,
    weight: 10,
    sortingFunction: NetworkRequestNode.InitiatorComparator,
  },
  {
    id: 'initiator-address-space',
    title: i18nLazyString(UIStrings.initiatorAddressSpace),
    visible: false,
    weight: 10,
    sortingFunction: NetworkRequestNode.InitiatorAddressSpaceComparator,
  },
  {
    id: 'cookies',
    title: i18nLazyString(UIStrings.cookies),
    align: DataGrid.DataGrid.Align.RIGHT,
    sortingFunction: NetworkRequestNode.RequestCookiesCountComparator,
  },
  {
    id: 'set-cookies',
    title: i18nLazyString(UIStrings.setCookies),
    align: DataGrid.DataGrid.Align.RIGHT,
    sortingFunction: NetworkRequestNode.ResponseCookiesCountComparator,
  },
  {
    id: 'size',
    title: i18nLazyString(UIStrings.size),
    visible: true,
    subtitle: i18nLazyString(UIStrings.content),
    align: DataGrid.DataGrid.Align.RIGHT,
    sortingFunction: NetworkRequestNode.SizeComparator,
  },
  {
    id: 'time',
    title: i18nLazyString(UIStrings.time),
    visible: true,
    subtitle: i18nLazyString(UIStrings.latency),
    align: DataGrid.DataGrid.Align.RIGHT,
    sortingFunction: NetworkRequestNode.RequestPropertyComparator.bind(null, 'duration'),
  },
  {id: 'priority', title: i18nLazyString(UIStrings.priority), sortingFunction: NetworkRequestNode.PriorityComparator},
  {
    id: 'connection-id',
    title: i18nLazyString(UIStrings.connectionId),
    sortingFunction: NetworkRequestNode.RequestPropertyComparator.bind(null, 'connectionId'),
  },
  {
    id: 'response-header-cache-control',
    isResponseHeader: true,
    title: i18n.i18n.lockedLazyString('Cache-Control'),
    sortingFunction: NetworkRequestNode.ResponseHeaderStringComparator.bind(null, 'cache-control'),
  },
  {
    id: 'response-header-connection',
    isResponseHeader: true,
    title: i18n.i18n.lockedLazyString('Connection'),
    sortingFunction: NetworkRequestNode.ResponseHeaderStringComparator.bind(null, 'connection'),
  },
  {
    id: 'response-header-content-encoding',
    isResponseHeader: true,
    title: i18n.i18n.lockedLazyString('Content-Encoding'),
    sortingFunction: NetworkRequestNode.ResponseHeaderStringComparator.bind(null, 'content-encoding'),
  },
  {
    id: 'response-header-content-length',
    isResponseHeader: true,
    title: i18n.i18n.lockedLazyString('Content-Length'),
    align: DataGrid.DataGrid.Align.RIGHT,
    sortingFunction: NetworkRequestNode.ResponseHeaderNumberComparator.bind(null, 'content-length'),
  },
  {
    id: 'response-header-etag',
    isResponseHeader: true,
    title: i18n.i18n.lockedLazyString('ETag'),
    sortingFunction: NetworkRequestNode.ResponseHeaderStringComparator.bind(null, 'etag'),
  },
  {
    id: 'has-overrides',
    title: i18nLazyString(UIStrings.hasOverrides),
    sortingFunction: NetworkRequestNode.OverrideTypesComparator,
  },
  {
    id: 'response-header-keep-alive',
    isResponseHeader: true,
    title: i18n.i18n.lockedLazyString('Keep-Alive'),
    sortingFunction: NetworkRequestNode.ResponseHeaderStringComparator.bind(null, 'keep-alive'),
  },
  {
    id: 'response-header-last-modified',
    isResponseHeader: true,
    title: i18n.i18n.lockedLazyString('Last-Modified'),
    sortingFunction: NetworkRequestNode.ResponseHeaderDateComparator.bind(null, 'last-modified'),
  },
  {
    id: 'response-header-server',
    isResponseHeader: true,
    title: i18n.i18n.lockedLazyString('Server'),
    sortingFunction: NetworkRequestNode.ResponseHeaderStringComparator.bind(null, 'server'),
  },
  {
    id: 'response-header-vary',
    isResponseHeader: true,
    title: i18n.i18n.lockedLazyString('Vary'),
    sortingFunction: NetworkRequestNode.ResponseHeaderStringComparator.bind(null, 'vary'),
  },
  {
    id: 'request-header-accept',
    isRequestHeader: true,
    title: i18n.i18n.lockedLazyString('Accept'),
    sortingFunction: NetworkRequestNode.RequestHeaderStringComparator.bind(null, 'accept'),
  },
  {
    id: 'request-header-accept-encoding',
    isRequestHeader: true,
    title: i18n.i18n.lockedLazyString('Accept-Encoding'),
    sortingFunction: NetworkRequestNode.RequestHeaderStringComparator.bind(null, 'accept-encoding'),
  },
  {
    id: 'request-header-accept-language',
    isRequestHeader: true,
    title: i18n.i18n.lockedLazyString('Accept-Language'),
    sortingFunction: NetworkRequestNode.RequestHeaderStringComparator.bind(null, 'accept-language'),
  },
  {
    id: 'request-header-content-type',
    isRequestHeader: true,
    title: i18n.i18n.lockedLazyString('Content-Type'),
    sortingFunction: NetworkRequestNode.RequestHeaderStringComparator.bind(null, 'Content-Type'),
  },
  {
    id: 'request-header-origin',
    isRequestHeader: true,
    title: i18n.i18n.lockedLazyString('Origin'),
    sortingFunction: NetworkRequestNode.RequestHeaderStringComparator.bind(null, 'origin'),
  },
  {
    id: 'request-header-referer',
    isRequestHeader: true,
    title: i18n.i18n.lockedLazyString('Referer'),
    sortingFunction: NetworkRequestNode.RequestHeaderStringComparator.bind(null, 'referer'),
  },
  {
    id: 'request-header-sec-fetch-dest',
    isRequestHeader: true,
    title: i18n.i18n.lockedLazyString('Sec-Fetch-Dest'),
    sortingFunction: NetworkRequestNode.RequestHeaderStringComparator.bind(null, 'sec-fetch-dest'),
  },
  {
    id: 'request-header-sec-fetch-mode',
    isRequestHeader: true,
    title: i18n.i18n.lockedLazyString('Sec-Fetch-Mode'),
    sortingFunction: NetworkRequestNode.RequestHeaderStringComparator.bind(null, 'sec-fetch-mode'),
  },
  {
    id: 'request-header-user-agent',
    isRequestHeader: true,
    title: i18n.i18n.lockedLazyString('User-Agent'),
    sortingFunction: NetworkRequestNode.RequestHeaderStringComparator.bind(null, 'user-agent'),
  },
  {
    id: 'is-ad-related',
    title: i18nLazyString(UIStrings.isAdRelated),
    sortingFunction: NetworkRequestNode.IsAdRelatedComparator,
  },
  {
    id: 'render-blocking',
    title: i18nLazyString(UIStrings.renderBlocking),
    sortingFunction: NetworkRequestNode.RenderBlockingComparator,
  },
  {
    id: 'is-preloaded',
    title: i18nLazyString(UIStrings.isPreloaded),
    sortingFunction: NetworkRequestNode.IsPreloadedComparator,
  },
  {
    id: 'execution-context',
    title: i18nLazyString(UIStrings.executionContext),
    sortingFunction: NetworkRequestNode.ExecutionContextComparator,
  },
  // This header is a placeholder to let datagrid know that it can be sorted by this column, but never shown.
  {
    id: 'waterfall',
    title: i18nLazyString(UIStrings.waterfall),
    allowInSortByEvenWhenHidden: true,
  },
];

const FILM_STRIP_DIVIDER_COLOR = '#fccc49';

enum WaterfallSortIds {
  /* eslint-disable @typescript-eslint/naming-convention -- Used by web_tests. */
  StartTime = 'startTime',
  ResponseTime = 'responseReceivedTime',
  EndTime = 'endTime',
  Duration = 'duration',
  Latency = 'latency',
  /* eslint-enable @typescript-eslint/naming-convention */
}
export interface Descriptor {
  id: string;
  title: string|(() => string);
  titleDOMFragment?: DocumentFragment;
  subtitle: string|(() => string)|null;
  visible: boolean;
  weight: number;
  hideable: boolean;
  hideableGroup: string|null;
  nonSelectable: boolean;
  sortable: boolean;
  align?: DataGrid.DataGrid.Align|null;
  isResponseHeader: boolean;
  isRequestHeader: boolean;
  sortingFunction: (arg0: NetworkNode, arg1: NetworkNode) => number | undefined;
  isCustomHeader: boolean;
  allowInSortByEvenWhenHidden: boolean;
}

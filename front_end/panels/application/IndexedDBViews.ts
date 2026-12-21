// Copyright 2012 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import '../../ui/components/report_view/report_view.js';
import '../../ui/legacy/legacy.js';

import * as i18n from '../../core/i18n/i18n.js';
import * as SDK from '../../core/sdk/sdk.js';
import type * as Protocol from '../../generated/protocol.js';
import * as Buttons from '../../ui/components/buttons/buttons.js';
import * as ObjectUI from '../../ui/legacy/components/object_ui/object_ui.js';
import * as UI from '../../ui/legacy/legacy.js';
import {Directives, html, type LitTemplate, nothing, render} from '../../ui/lit/lit.js';
import * as VisualLogging from '../../ui/visual_logging/visual_logging.js';

import * as ApplicationComponents from './components/components.js';
import type {
  Database, DatabaseId, Entry, Index, IndexedDBModel, ObjectStore, ObjectStoreMetadata} from './IndexedDBModel.js';
import indexedDBViewsStyles from './indexedDBViews.css.js';
import indexedDBViewsGridStyles from './indexedDBViewsGrid.css.js';
import {
  isClearableStorageKey,
  renderClearOptionsButton,
  showClearOptionsMenu,
  showOriginSiteDataClearedSnackbar,
} from './StorageItemsToolbar.js';
import {AllStorageTypes, StorageView} from './StorageView.js';

type IDBKeyValue = number|string|Date|IDBKeyValue[];

const UIStrings = {
  /**
   * @description Label for database version in the IndexedDB view of the Application panel.
   */
  version: 'Version',
  /**
   * @description Label for the number of object stores in the IndexedDB view of the Application panel.
   */
  objectStores: 'Object stores',
  /**
   * @description Button text to delete a database in the IndexedDB view of the Application panel.
   */
  deleteDatabase: 'Delete database',
  /**
   * @description Button text to refresh a database in the IndexedDB view of the Application panel.
   */
  refreshDatabase: 'Refresh database',
  /**
   * @description Title of the confirmation dialog when deleting an IndexedDB database in the Application panel.
   * @example {my-database} PH1
   */
  confirmDeleteDatabase: 'Delete "{PH1}" database?',
  /**
   * @description Message in the confirmation dialog when deleting an IndexedDB database in the Application panel.
   */
  databaseWillBeRemoved: 'The selected database and contained data will be removed',
  /**
   * @description Title of the confirmation dialog when clearing an object store in the IndexedDB view of the Application panel.
   * @example {table1} PH1
   */
  confirmClearObjectStore: 'Clear "{PH1}" object store?',
  /**
   * @description Message in the confirmation dialog when clearing an object store in the IndexedDB view of the Application panel.
   */
  objectStoreWillBeCleared: 'The data contained in the selected object store will be removed',
  /**
   * @description Title of the IndexedDB tab in the Application panel.
   */
  idb: 'IDB',
  /**
   * @description Tooltip text for the refresh button in the IndexedDB view of the Application panel.
   */
  refresh: 'Refresh',
  /**
   * @description Tooltip text for the delete selected button in the IndexedDB view of the Application panel.
   */
  deleteSelected: 'Delete selected',
  /**
   * @description Tooltip text for the clear object store button in the IndexedDB view of the Application panel.
   */
  clearObjectStore: 'Clear object store',
  /**
   * @description Status text in the IndexedDB view of the Application panel indicating data may be stale.
   */
  dataMayBeStale: 'Data may be stale',
  /**
   * @description Tooltip text in the IndexedDB view of the Application panel explaining that entries may have been modified.
   */
  someEntriesMayHaveBeenModified: 'Some entries may have been modified',
  /**
   * @description Column header in the IndexedDB datagrid for the entry key.
   */
  keyString: 'Key',
  /**
   * @description Column header in the IndexedDB datagrid for the entry primary key.
   */
  primaryKey: 'Primary key',
  /**
   * @description Column header in the IndexedDB datagrid for the entry value.
   */
  valueString: 'Value',
  /**
   * @description Accessible name for the IndexedDB datagrid in the Application panel.
   */
  indexedDb: 'IndexedDB',
  /**
   * @description Label prefix for key path in the IndexedDB view of the Application panel.
   */
  keyPath: 'Key path: ',
  /**
   * @description Tooltip text for the previous page button in the IndexedDB view of the Application panel.
   */
  showPreviousPage: 'Show previous page',
  /**
   * @description Tooltip text for the next page button in the IndexedDB view of the Application panel.
   */
  showNextPage: 'Show next page',
  /**
   * @description Placeholder text in the key filter input of the IndexedDB view in the Application panel.
   */
  filterByKey: 'Filter by key (show keys greater or equal to)',
  /**
   * @description Context menu item to expand an object recursively in IndexedDB tables.
   */
  expandRecursively: 'Expand recursively',
  /**
   * @description Context menu item to collapse an object in IndexedDB tables.
   */
  collapse: 'Collapse',
  /**
   * @description Status text in the IndexedDB view of the Application panel showing the total number of entries.
   * @example {2} PH1
   */
  totalEntriesS: 'Total entries: {PH1}',
  /**
   * @description Status text in the IndexedDB view of the Application panel showing the key generator value.
   * @example {2} PH1
   */
  keyGeneratorValueS: 'Key generator value: {PH1}',
} as const;
const str_ = i18n.i18n.registerUIStrings('panels/application/IndexedDBViews.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);
const {repeat} = Directives;
const {widget} = UI.Widget;

export interface IndexedDBDatabaseViewInput {
  database: Database|null;
  storageKey: SDK.StorageKeyManager.StorageKey|null;
  storageBucket: Protocol.Storage.StorageBucketInfo|null;
  onDeleteDatabase: () => void;
  onRefreshDatabase: () => void;
}

export type IDBDatabaseViewView = (input: IndexedDBDatabaseViewInput, output: undefined, target: HTMLElement) => void;

export const IDB_DATABASE_VIEW_DEFAULT_VIEW: IDBDatabaseViewView = (input, _output, target) => {
  // clang-format off
  render(html`
    <style>${ApplicationComponents.StorageMetadataView.storageMetadataViewStyle}</style>
    <devtools-report .data=${{reportTitle: input.database?.databaseId.name ?? ''}}>
      ${input.database ? html`
        ${ApplicationComponents.StorageMetadataView.renderStorageMetadataReportContent(
            input.storageKey, input.storageBucket, /* showOnlyBucket= */ true)}
        <devtools-report-key>${i18nString(UIStrings.version)}</devtools-report-key>
        <devtools-report-value>${input.database.version.toString()}</devtools-report-value>
        <devtools-report-key>${i18nString(UIStrings.objectStores)}</devtools-report-key>
        <devtools-report-value>${input.database.objectStores.size.toString()}</devtools-report-value>
        <devtools-report-divider></devtools-report-divider>
        <devtools-report-section>
          <devtools-button
              aria-label=${i18nString(UIStrings.deleteDatabase)}
              .variant=${Buttons.Button.Variant.OUTLINED}
              @click=${input.onDeleteDatabase}
              jslog=${VisualLogging.action('delete-database').track({
          click: true,
        })}>
            ${i18nString(UIStrings.deleteDatabase)}
          </devtools-button>&nbsp;
          <devtools-button
              aria-label=${i18nString(UIStrings.refreshDatabase)}
              .variant=${Buttons.Button.Variant.OUTLINED}
              @click=${input.onRefreshDatabase}
              jslog=${VisualLogging.action('refresh-database').track({
          click: true,
        })}>
            ${i18nString(UIStrings.refreshDatabase)}
          </devtools-button>
        </devtools-report-section>
      ` : nothing}
    </devtools-report>
  `, target, {container: {attributes: {jslog: `${VisualLogging.pane('indexeddb-data')}`}}});
  // clang-format on
};

export class IDBDatabaseView extends UI.Widget.VBox {
  readonly #model: IndexedDBModel;
  #database: Database|null = null;
  #storageKey: SDK.StorageKeyManager.StorageKey|null = null;
  #storageBucket: Protocol.Storage.StorageBucketInfo|null = null;
  readonly #view: IDBDatabaseViewView;

  constructor(model: IndexedDBModel, database: Database|null, element?: HTMLElement,
              view: IDBDatabaseViewView = IDB_DATABASE_VIEW_DEFAULT_VIEW) {
    super(element, {useShadowDom: true});

    this.#view = view;
    this.#model = model;
    if (database) {
      this.update(database);
    }
  }

  override wasShown(): void {
    super.wasShown();
    this.requestUpdate();
  }

  get shadowRoot(): ShadowRoot|null {
    return this.element.shadowRoot;
  }

  override performUpdate(): void {
    this.#view({
      database: this.#database,
      storageKey: this.#storageKey,
      storageBucket: this.#storageBucket,
      onDeleteDatabase: () => {
        void this.#deleteDatabase();
      },
      onRefreshDatabase: () => {
        this.#refreshDatabaseButtonClicked();
      },
    },
               undefined, this.contentElement);
  }

  #refreshDatabaseButtonClicked(): void {
    if (!this.#database) {
      return;
    }
    this.#model.refreshDatabase(this.#database.databaseId);
  }

  update(database: Database): void {
    this.#database = database;
    const bucketInfo =
        this.#model.target()
            .model(SDK.StorageBucketsModel.StorageBucketsModel)
            ?.getBucketByName(database.databaseId.storageBucket.storageKey, database.databaseId.storageBucket.name) ??
        null;
    this.#storageBucket = bucketInfo;
    const storageKey = bucketInfo ? bucketInfo.bucket.storageKey : database.databaseId.storageBucket.storageKey;
    this.#storageKey = SDK.StorageKeyManager.parseStorageKey(storageKey);

    this.requestUpdate();
  }

  async #deleteDatabase(): Promise<void> {
    if (!this.#database) {
      return;
    }
    const ok = await UI.UIUtils.ConfirmDialog.show(
        i18nString(UIStrings.databaseWillBeRemoved),
        i18nString(UIStrings.confirmDeleteDatabase, {PH1: this.#database.databaseId.name}), this,
        {jslogContext: 'delete-database-confirmation'});
    if (ok) {
      void this.#model.deleteDatabase(this.#database.databaseId);
    }
  }
}
export interface IndexedDBDataViewInput {
  isIndex: boolean;
  index: Index|null;
  objectStore: ObjectStore;
  entries: Entry[];
  skipCount: number;
  selectedRowNumber: number;
  clearButtonEnabled: boolean;
  canClearOriginSiteData?: boolean;
  clearOptionsMenuOpen?: boolean;
  hasMore: boolean;
  keyFilter: string;
  needsRefreshVisible: boolean;
  metadata: ObjectStoreMetadata|null;

  refreshButtonClicked: () => void;
  clearButtonClicked: () => Promise<void>;
  onClearOriginSiteData?: () => void;
  onClearOptionsMenuOpen?: () => void;
  onClearOptionsMenuClosed?: () => void;
  deleteButtonClicked: () => Promise<void>;
  pageBackButtonClicked: () => void;
  pageForwardButtonClicked: () => void;
  onKeyFilterChange: (value: string) => void;
  onRowSelected: (rowNumber: number) => void;
  deleteEntry: (entry: Entry) => Promise<void>;
}

const renderKeyPathString = (keyPathString: string): LitTemplate => {
  return html`"<span class="source-code indexed-db-key-path">${keyPathString}</span>"`;
};

const renderKeyColumnHeader = (prefix: string, keyPath: string|string[]|null|undefined): LitTemplate => {
  if (keyPath === undefined || keyPath === null || keyPath === '') {
    return html`${prefix}`;
  }
  return html`
    ${prefix} (${i18nString(UIStrings.keyPath)}${
      Array.isArray(keyPath) ?
          html`[${keyPath.map((path, i) => html`${i > 0 ? ', ' : ''}${renderKeyPathString(path)}`)}]` :
          renderKeyPathString(keyPath)})`;
};

const populateContextMenu = (e: CustomEvent<UI.ContextMenu.ContextMenu>): void => {
  const row = e.currentTarget as HTMLElement;
  const widgetElement = row.querySelector('.value-column devtools-widget');
  const widget = widgetElement ? UI.Widget.Widget.get(widgetElement) as ObjectPropertiesSectionWidget : null;
  if (widget?.objectTree) {
    const contextMenu = e.detail;
    contextMenu.revealSection().appendItem(i18nString(UIStrings.expandRecursively), () => {
      void widget.expandRecursively();
    }, {jslogContext: 'expand-recursively'});
    contextMenu.revealSection().appendItem(i18nString(UIStrings.collapse), () => {
      widget.expanded = false;
    }, {jslogContext: 'collapse'});
  }
};

const renderDataGrid = (input: IndexedDBDataViewInput): LitTemplate => {
  const keyPath = input.isIndex && input.index ? input.index.keyPath : input.objectStore.keyPath;
  // clang-format off
  return html`<devtools-data-grid row-height="auto" striped deletable style="flex: auto;" name=${i18nString(UIStrings.indexedDb)} .template=${html`
    <style>${indexedDBViewsGridStyles}</style>
    <table>
      <tr>
        <th id="number" fixed width="50px">#</th>
        <th id="key" weight="2">${renderKeyColumnHeader(i18nString(UIStrings.keyString), keyPath)}</th>
        ${input.isIndex ? html`<th id="primary-key" weight="2">${renderKeyColumnHeader(i18nString(UIStrings.primaryKey), input.objectStore.keyPath)}</th>` : nothing}
        <th id="value" weight="8">${i18nString(UIStrings.valueString)}</th>
      </tr>
      ${repeat(input.entries, entry => entry, (entry, index) => {
        return html`
          <tr ?selected=${index + input.skipCount === input.selectedRowNumber}
              class="data-grid-data-row"
              @select=${() => input.onRowSelected(index + input.skipCount)}
              @delete=${() => input.deleteEntry(entry)}
              @contextmenu=${populateContextMenu}>
            <td>${index + input.skipCount}</td>
            <td>${widget(ObjectPropertiesSectionWidget, {value: entry.key})}</td>
            ${input.isIndex ? html`<td>${widget(ObjectPropertiesSectionWidget, {value: entry.primaryKey})}</td>`
                            : nothing}
            <td class="value-column">${widget(ObjectPropertiesSectionWidget, {value: entry.value})}</td>
          </tr>`;
      })}
    </table>`}>
  </devtools-data-grid>`;
  // clang-format on
};

const renderToolbar = (input: IndexedDBDataViewInput): LitTemplate => {
  // clang-format off
  return html`
    <devtools-toolbar class="data-view-toolbar" jslog=${VisualLogging.toolbar()}>
      <devtools-button
        class="toolbar-button"
        .iconName=${'refresh'}
        .title=${i18nString(UIStrings.refresh)}
        jslog=${VisualLogging.action('refresh').track({click: true})}
        @click=${input.refreshButtonClicked}
        .variant=${Buttons.Button.Variant.TOOLBAR}
      ></devtools-button>
      <devtools-button
        class="toolbar-button"
        .iconName=${'clear'}
        .title=${i18nString(UIStrings.clearObjectStore)}
        jslog=${VisualLogging.action('clear-all').track({click: true})}
        @click=${input.clearButtonClicked}
        .disabled=${input.isIndex || !input.clearButtonEnabled}
        .variant=${Buttons.Button.Variant.TOOLBAR}>
      </devtools-button>
      ${input.canClearOriginSiteData ? renderClearOptionsButton({
        open: Boolean(input.clearOptionsMenuOpen),
        onClick: (event: Event) => {
          showClearOptionsMenu(event, {
            primaryActionTitle: i18nString(UIStrings.clearObjectStore),
            primaryActionEnabled: !input.isIndex && input.clearButtonEnabled,
            primaryActionJslogContext: 'clear-all',
            onPrimaryAction: () => {
              void input.clearButtonClicked();
            },
            onClearOriginSiteData: () => {
              input.onClearOriginSiteData?.();
            },
            onOpen: input.onClearOptionsMenuOpen,
            onClosed: input.onClearOptionsMenuClosed,
          });
        },
      }) : nothing}
      <devtools-button
        class="toolbar-button"
        .iconName=${'bin'}
        .title=${i18nString(UIStrings.deleteSelected)}
        jslog=${VisualLogging.action('delete-selected').track({click: true})}
        @click=${input.deleteButtonClicked}
        .disabled=${input.selectedRowNumber < 0 || input.entries.length === 0}
        .variant=${Buttons.Button.Variant.TOOLBAR}>
      </devtools-button>

      <div class="toolbar-divider"></div>

      <devtools-button
        class="toolbar-button"
        .iconName=${'triangle-left'}
        .title=${i18nString(UIStrings.showPreviousPage)}
        .disabled=${input.skipCount <= 0}
        @click=${input.pageBackButtonClicked}
        .variant=${Buttons.Button.Variant.TOOLBAR}>
      </devtools-button>
      <devtools-button
        class="toolbar-button"
        .iconName=${'triangle-right'}
        .title=${i18nString(UIStrings.showNextPage)}
        .disabled=${!input.hasMore}
        @click=${input.pageForwardButtonClicked}
        .variant=${Buttons.Button.Variant.TOOLBAR}>
      </devtools-button>

      <devtools-toolbar-input
        type="filter"
        placeholder=${i18nString(UIStrings.filterByKey)}
        class="key-filter-input"
        .value=${input.keyFilter}
        @change=${(e: CustomEvent<string>) => {
          input.onKeyFilterChange(e.detail);
        }}>
      </devtools-toolbar-input>

      ${input.needsRefreshVisible ?  html`
        <div class="toolbar-divider"></div>
        <div class="toolbar-item stale-data-warning" title=${
          i18nString(
              UIStrings
                  .someEntriesMayHaveBeenModified)}>
          <devtools-icon name="warning" class="warning-icon"></devtools-icon>
          <span>${i18nString(UIStrings.dataMayBeStale)}</span>
        </div>
      ` : nothing}
    </devtools-toolbar>`;
  // clang-format on
};

const renderSummaryBar = (input: IndexedDBDataViewInput): LitTemplate => {
  const metadata = input.metadata;
  if (!metadata) {
    return nothing;
  }
  // clang-format off
  return html`
    <div class="object-store-summary-bar">
      <span>${i18nString(UIStrings.totalEntriesS, { PH1: String(metadata.entriesCount)})}</span>
      ${input.objectStore.autoIncrement ? html`
        <span class="separator">\u2758</span>
        <span>${i18nString(UIStrings.keyGeneratorValueS, {PH1: String(metadata.keyGeneratorValue)})}</span>`
        : nothing}
    </div>`;
  // clang-format on
};

export type IDBDataViewView = (input: IndexedDBDataViewInput, output: undefined, target: HTMLElement) => void;

// clang-format off
export const IDB_DATA_VIEW_DEFAULT_VIEW: IDBDataViewView = (input, _output, target) => {
  render(html`
    <style>${indexedDBViewsStyles}</style>
    ${renderToolbar(input)}
    <div class="data-grid-container">
      ${renderDataGrid(input)}
    </div>
    ${renderSummaryBar(input)}
  `, target, {
    container: {
      classes: ['indexed-db-data-view', 'storage-view'],
      attributes: {jslog: `${VisualLogging.pane('indexed-db-data-view')}`},
    },
  });
};
// clang-format on

export class IDBDataView extends UI.View.SimpleView {
  readonly #model: IndexedDBModel;
  readonly #databaseId: DatabaseId;
  #isIndex: boolean;
  readonly #refreshObjectStoreCallback: () => void;
  #clearingObjectStore: boolean;
  #pageSize: number;
  #skipCount: number;
  // Used in Web Tests
  protected entries: Entry[];
  #hasMore = false;
  #selectedRowNumber = -1;

  #needsRefreshVisible = false;
  #clearButtonEnabled = true;
  #clearOptionsMenuOpen = false;
  #metadata: ObjectStoreMetadata|null = null;
  #keyFilter = '';

  #objectStore!: ObjectStore;
  #index!: Index|null;
  #lastPageSize!: number;
  #lastSkipCount!: number;
  #lastKey?: IDBValidKey;
  readonly #view: IDBDataViewView;

  constructor(model: IndexedDBModel, databaseId: DatabaseId, objectStore: ObjectStore, index: Index|null,
              refreshObjectStoreCallback: () => void, view: IDBDataViewView = IDB_DATA_VIEW_DEFAULT_VIEW) {
    super({
      title: i18nString(UIStrings.idb),
      viewId: 'idb',
    });
    this.#view = view;

    this.#model = model;
    this.#databaseId = databaseId;
    this.#isIndex = Boolean(index);
    this.#refreshObjectStoreCallback = refreshObjectStoreCallback;

    this.#clearingObjectStore = false;

    this.#pageSize = 50;
    this.#skipCount = 0;
    this.entries = [];

    this.update(objectStore, index);
  }

  #pageBackButtonClicked(): void {
    this.#skipCount = Math.max(0, this.#skipCount - this.#pageSize);
    this.#updateData(false);
  }

  #pageForwardButtonClicked(): void {
    this.#skipCount = this.#skipCount + this.#pageSize;
    this.#updateData(false);
  }

  refreshData(): void {
    this.#updateData(true);
  }

  update(objectStore: ObjectStore|null = null, index: Index|null = null): void {
    if (!objectStore) {
      return;
    }
    this.#objectStore = objectStore;
    this.#index = index;

    this.#selectedRowNumber = -1;

    this.#skipCount = 0;
    this.#updateData(true);
    this.performUpdate();
  }

  #parseKey(keyString: string): IDBValidKey {
    let result;
    try {
      result = JSON.parse(keyString);
    } catch {
      result = keyString;
    }
    return result;
  }

  #updateData(force: boolean): void {
    const key = this.#parseKey(this.#keyFilter);

    const pageSize = this.#pageSize;
    let skipCount: 0|number = this.#skipCount;
    const selected = this.#selectedRowNumber !== -1 ? this.#selectedRowNumber : 0;
    this.#selectedRowNumber = Math.max(selected, this.#skipCount);  // Page forward should select top entry

    if (!force && this.#lastKey === key && this.#lastPageSize === pageSize && this.#lastSkipCount === skipCount) {
      return;
    }

    if (this.#lastKey !== key || this.#lastPageSize !== pageSize) {
      skipCount = 0;
      this.#skipCount = 0;
    }
    this.#lastKey = key;
    this.#lastPageSize = pageSize;
    this.#lastSkipCount = skipCount;

    function callback(this: IDBDataView, entries: Entry[], hasMore: boolean): void {
      this.entries = entries;
      this.#hasMore = hasMore;
      this.#needsRefreshVisible = false;
      if (this.entries.length === 0) {
        this.#selectedRowNumber = -1;
      } else {
        this.#selectedRowNumber = Math.min(this.#selectedRowNumber, this.#skipCount + this.entries.length - 1);
        if (this.#selectedRowNumber < this.#skipCount) {
          this.#selectedRowNumber = -1;
        }
      }
      this.performUpdate();
      this.updatedDataForTests();
    }

    const idbKeyRange = key ? window.IDBKeyRange.lowerBound(key) : null;
    if (this.#isIndex && this.#index) {
      this.#model.loadIndexData(this.#databaseId, this.#objectStore.name, this.#index.name, idbKeyRange, skipCount,
                                pageSize, callback.bind(this));
    } else {
      this.#model.loadObjectStoreData(this.#databaseId, this.#objectStore.name, idbKeyRange, skipCount, pageSize,
                                      callback.bind(this));
    }
    void this.#model.getMetadata(this.#databaseId, this.#objectStore).then(metadata => {
      this.#metadata = metadata;
      this.performUpdate();
    });
  }

  private updatedDataForTests(): void {
    // Sniffed in tests.
  }

  #refreshButtonClicked(): void {
    this.#updateData(true);
  }

  async #clearButtonClicked(): Promise<void> {
    const ok = await UI.UIUtils.ConfirmDialog.show(
        i18nString(UIStrings.objectStoreWillBeCleared),
        i18nString(UIStrings.confirmClearObjectStore, {PH1: this.#objectStore.name}), this,
        {jslogContext: 'clear-object-store-confirmation'});
    if (ok) {
      this.#clearButtonEnabled = false;
      this.performUpdate();
      this.#clearingObjectStore = true;
      await this.#model.clearObjectStore(this.#databaseId, this.#objectStore.name);
      this.#clearingObjectStore = false;
      this.#clearButtonEnabled = true;
      this.performUpdate();
      this.#updateData(true);
    }
  }

  markNeedsRefresh(): void {
    // We expect that calling clearObjectStore() will cause the backend to send us an update.
    if (this.#clearingObjectStore) {
      return;
    }
    this.#needsRefreshVisible = true;
    this.performUpdate();
  }

  async #resolveArrayKey(key: SDK.RemoteObject.RemoteObject): Promise<IDBKeyValue> {
    const {properties} = await key.getOwnProperties(false /* generatePreview */);
    if (!properties) {
      return [];
    }
    const result: IDBKeyValue = [];
    const propertyPromises = properties.filter(property => !isNaN(Number(property.name))).map(async property => {
      const value = property.value;
      if (!value) {
        return;
      }
      let propertyValue;
      if (value.subtype === 'array') {
        propertyValue = await this.#resolveArrayKey(value);
      } else {
        propertyValue = value.value;
      }
      result[Number(property.name)] = propertyValue;
    });
    await Promise.all(propertyPromises);
    return result;
  }

  async #deleteButtonClicked(): Promise<void> {
    if (this.#selectedRowNumber < 0) {
      return;
    }
    const entry = this.entries[this.#selectedRowNumber - this.#skipCount];
    if (entry) {
      await this.#deleteEntry(entry);
    }
  }

  async #deleteEntry(entry: Entry): Promise<void> {
    const key = (this.#isIndex ? entry.primaryKey : entry.key);
    const keyValue: IDBKeyValue = key.subtype === 'array' ? await this.#resolveArrayKey(key) : key.value;
    await this.#model.deleteEntries(this.#databaseId, this.#objectStore.name, window.IDBKeyRange.only(keyValue));
    this.#refreshObjectStoreCallback();
  }

  clear(): void {
    this.entries = [];
    this.#selectedRowNumber = -1;
    this.performUpdate();
  }

  #onRowSelected(rowNumber: number): void {
    this.#selectedRowNumber = rowNumber;
    this.performUpdate();
  }

  #clearOriginSiteData(): void {
    const storageKey = this.#databaseId.storageBucket.storageKey;
    if (!isClearableStorageKey(storageKey)) {
      return;
    }
    const origin = SDK.StorageKeyManager.parseStorageKey(storageKey).origin || null;
    StorageView.clear(this.#model.target(), storageKey, origin, AllStorageTypes, false);
    this.clear();
    showOriginSiteDataClearedSnackbar(origin);
  }

  override performUpdate(): void {
    this.#view({
      isIndex: this.#isIndex,
      index: this.#index,
      objectStore: this.#objectStore,
      entries: this.entries,
      skipCount: this.#skipCount,
      selectedRowNumber: this.#selectedRowNumber,
      clearButtonEnabled: this.#clearButtonEnabled,
      canClearOriginSiteData: isClearableStorageKey(this.#databaseId.storageBucket.storageKey),
      clearOptionsMenuOpen: this.#clearOptionsMenuOpen,
      hasMore: this.#hasMore,
      keyFilter: this.#keyFilter,
      needsRefreshVisible: this.#needsRefreshVisible,
      metadata: this.#metadata,
      refreshButtonClicked: this.#refreshButtonClicked.bind(this),
      clearButtonClicked: this.#clearButtonClicked.bind(this),
      onClearOriginSiteData: this.#clearOriginSiteData.bind(this),
      onClearOptionsMenuOpen: () => {
        if (this.#clearOptionsMenuOpen) {
          return;
        }
        this.#clearOptionsMenuOpen = true;
        this.requestUpdate();
      },
      onClearOptionsMenuClosed: () => {
        if (!this.#clearOptionsMenuOpen) {
          return;
        }
        this.#clearOptionsMenuOpen = false;
        this.requestUpdate();
      },
      deleteButtonClicked: this.#deleteButtonClicked.bind(this),
      pageBackButtonClicked: this.#pageBackButtonClicked.bind(this),
      pageForwardButtonClicked: this.#pageForwardButtonClicked.bind(this),
      onKeyFilterChange: (value: string) => {
        this.#keyFilter = value;
        this.#updateData(false);
      },
      onRowSelected: this.#onRowSelected.bind(this),
      deleteEntry: this.#deleteEntry.bind(this),
    },
               undefined, this.element);
  }
}

interface ObjectPropertiesSectionWidgetInput {
  objectTree: ObjectUI.ObjectPropertiesSection.ObjectTree|null;
}

type ObjectPropertiesSectionWidgetView = (
    input: ObjectPropertiesSectionWidgetInput,
    output: void,
    target: HTMLElement,
    ) => void;

const OBJECT_PROPERTIES_SECTION_WIDGET_DEFAULT_VIEW: ObjectPropertiesSectionWidgetView = (input, output, target) => {
  if (!input.objectTree) {
    render(nothing, target);
    return;
  }
  render(ObjectUI.ObjectPropertiesSection.defaultObjectPresentation(input.objectTree, undefined /* linkifier */,
                                                                    true /* skipProto */, true /* readOnly */),
         target);
};

export class ObjectPropertiesSectionWidget extends UI.Widget.Widget {
  #objectTree: ObjectUI.ObjectPropertiesSection.ObjectTree|null = null;
  readonly #view: ObjectPropertiesSectionWidgetView;

  constructor(element?: HTMLElement,
              view: ObjectPropertiesSectionWidgetView = OBJECT_PROPERTIES_SECTION_WIDGET_DEFAULT_VIEW) {
    super(element);
    this.#view = view;
  }

  set value(value: SDK.RemoteObject.RemoteObject|null) {
    if (value) {
      this.#objectTree = new ObjectUI.ObjectPropertiesSection.ObjectTree(value, {
        readOnly: true,
        propertiesMode: ObjectUI.ObjectPropertiesSection.ObjectPropertiesMode.OWN_AND_INTERNAL_AND_INHERITED,
      });
    } else {
      this.#objectTree = null;
    }
    this.requestUpdate();
  }

  get objectTree(): ObjectUI.ObjectPropertiesSection.ObjectTree|null {
    return this.#objectTree;
  }

  get expanded(): boolean {
    return this.#objectTree?.expanded ?? false;
  }

  set expanded(expanded: boolean) {
    if (this.#objectTree) {
      this.#objectTree.expanded = expanded;
      this.requestUpdate();
    }
  }

  async expandRecursively(): Promise<void> {
    if (this.#objectTree) {
      await this.#objectTree.expandRecursively(ObjectUI.ObjectPropertiesSection.EXPANDABLE_MAX_DEPTH);
      this.requestUpdate();
    }
  }

  override performUpdate(): void {
    this.#view({objectTree: this.#objectTree}, undefined, this.contentElement);
  }
}

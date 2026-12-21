// Copyright 2017 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import '../../ui/legacy/legacy.js';

import * as Common from '../../core/common/common.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as Buttons from '../../ui/components/buttons/buttons.js';
import * as Snackbars from '../../ui/components/snackbars/snackbars.js';
import * as UI from '../../ui/legacy/legacy.js';
import * as Lit from '../../ui/lit/lit.js';
import * as VisualLogging from '../../ui/visual_logging/visual_logging.js';

import * as ApplicationComponents from './components/components.js';
import storageItemsToolbarStyles from './storageItemsToolbar.css.js';

const UIStrings = {
  /**
   * @description Tooltip text for the refresh button in the storage items toolbar of the Application panel.
   */
  refresh: 'Refresh',
  /**
   * @description Tooltip text for the clear all button in the storage items toolbar of the Application panel.
   */
  clearAll: 'Clear all',
  /**
   * @description Tooltip text and accessible label for the menu button next to
   * the clear button in storage views of the Application panel.
   */
  moreClearOptions: 'Clear options (including all site data for origin)',
  /**
   * @description Menu item in storage views of the Application panel that clears
   * all storage types for the current origin.
   */
  clearAllSiteDataForOrigin: 'Clear all site data for origin',
  /**
   * @description Snackbar message shown after clearing all site data for an
   * origin from a storage view in the Application panel.
   * @example {https://example.com} PH1
   */
  clearedSiteDataForOrigin: 'Cleared site data for {PH1}',
  /**
   * @description Snackbar message shown after clearing all site data from a
   * storage view in the Application panel when the origin is unavailable.
   */
  siteDataCleared: 'Site data cleared',
  /**
   * @description Tooltip text for the delete selected button in the storage items toolbar of the Application panel.
   */
  deleteSelected: 'Delete selected',
  /**
   * @description Screen reader announcement when the storage table is refreshed.
   */
  refreshedStatus: 'Table refreshed',
} as const;

const str_ = i18n.i18n.registerUIStrings('panels/application/StorageItemsToolbar.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);
const {html, nothing, render} = Lit;

export interface ViewInput {
  onRefresh: () => void;
  onDeleteAll: () => void;
  onClearOriginSiteData: () => void;
  onClearOptionsMenuOpen: () => void;
  onClearOptionsMenuClosed: () => void;
  onDeleteSelected: () => void;
  metadataView: ApplicationComponents.StorageMetadataView.StorageMetadataView;
  onFilterChanged: (ev: CustomEvent<string|null>) => void;
  deleteAllButtonEnabled: boolean;
  canClearOriginSiteData: boolean;
  clearOptionsMenuOpen: boolean;
  deleteSelectedButtonDisabled: boolean;
  filterItemEnabled: boolean;
  deleteAllButtonIconName: string;
  deleteAllButtonTitle: string;
  mainToolbarItems: UI.Toolbar.ToolbarItem[];
}

export interface ClearOptionsMenuConfig {
  primaryActionTitle: string;
  primaryActionEnabled: boolean;
  primaryActionJslogContext: string;
  onPrimaryAction: () => void;
  onClearOriginSiteData: () => void;
  onOpen?: () => void;
  onClosed?: () => void;
}

export function isClearableStorageKey(storageKey: string|undefined): boolean {
  if (!storageKey) {
    return false;
  }
  const parsed = SDK.StorageKeyManager.parseStorageKey(storageKey);
  if (parsed.components.get(SDK.StorageKeyManager.StorageKeyComponent.NONCE_HIGH)) {
    return false;
  }
  const {origin} = parsed;
  return Boolean(origin && origin !== 'null' && !origin.startsWith('data:') && !origin.startsWith('file:'));
}

export function showOriginSiteDataClearedSnackbar(origin: string|null): void {
  const message =
      origin ? i18nString(UIStrings.clearedSiteDataForOrigin, {PH1: origin}) : i18nString(UIStrings.siteDataCleared);
  Snackbars.Snackbar.Snackbar.show({message});
}

export function showClearOptionsMenu(event: Event, config: ClearOptionsMenuConfig): void {
  const button = event.currentTarget as HTMLElement;
  const rect = button.getBoundingClientRect();
  const contextMenu = new UI.ContextMenu.ContextMenu(event, {
    useSoftMenu: true,
    x: rect.left,
    y: rect.bottom,
    onSoftMenuClosed: config.onClosed,
  });
  contextMenu.defaultSection().appendItem(
      config.primaryActionTitle,
      config.onPrimaryAction,
      {disabled: !config.primaryActionEnabled, jslogContext: config.primaryActionJslogContext},
  );
  contextMenu.defaultSection().appendItem(
      i18nString(UIStrings.clearAllSiteDataForOrigin),
      config.onClearOriginSiteData,
      {jslogContext: 'storage-items-view.clear-origin-site-data'},
  );
  config.onOpen?.();
  void contextMenu.show();
}

export function renderClearOptionsButton(options: {
  open: boolean,
  onClick: (event: Event) => void,
  id?: string,
}): Lit.TemplateResult {
  // clang-format off
  return html`
    <devtools-button .title=${i18nString(UIStrings.moreClearOptions)}
                     .accessibleLabel=${i18nString(UIStrings.moreClearOptions)}
                     .accessibleExpanded=${options.open}
                     aria-haspopup="menu"
                     @click=${options.onClick}
                     id=${options.id ?? 'storage-items-clear-options'}
                     jslog=${VisualLogging.dropDown('storage-items-view.clear-options').track({
      click: true,
    })}
                     .iconName=${'triangle-down'}
                     .size=${Buttons.Button.Size.MICRO}
                     .variant=${Buttons.Button.Variant.TOOLBAR}></devtools-button>`;
  // clang-format on
}

export const DEFAULT_VIEW = (input: ViewInput, _output: undefined, target: HTMLElement): void => {
  const openClearOptionsMenu = (event: Event): void => {
    showClearOptionsMenu(event, {
      primaryActionTitle: input.deleteAllButtonTitle,
      primaryActionEnabled: input.deleteAllButtonEnabled,
      primaryActionJslogContext: 'storage-items-view.clear-all',
      onPrimaryAction: input.onDeleteAll,
      onClearOriginSiteData: input.onClearOriginSiteData,
      onOpen: input.onClearOptionsMenuOpen,
      onClosed: input.onClearOptionsMenuClosed,
    });
  };

  render(
      // clang-format off
      html`
      <style>${storageItemsToolbarStyles}</style>
      <devtools-toolbar class="top-resources-toolbar"
                        jslog=${VisualLogging.toolbar()}>
        <devtools-button title=${i18nString(UIStrings.refresh)}
                         jslog=${VisualLogging.action('storage-items-view.refresh').track({
        click: true,
      })}
                         @click=${input.onRefresh}
                         .iconName=${'refresh'}
                         .variant=${Buttons.Button.Variant.TOOLBAR}></devtools-button>
        <devtools-toolbar-input type="filter"
                                ?disabled=${!input.filterItemEnabled}
                                @change=${input.onFilterChanged}
                                style="flex-grow:0.4"></devtools-toolbar-input>
        ${new UI.Toolbar.ToolbarSeparator().element}
        <devtools-button title=${input.deleteAllButtonTitle}
                         @click=${input.onDeleteAll}
                         id=storage-items-delete-all
                         ?disabled=${!input.deleteAllButtonEnabled}
                         jslog=${VisualLogging.action('storage-items-view.clear-all').track({
        click: true,
      })}
                         .iconName=${input.deleteAllButtonIconName}
                         .variant=${Buttons.Button.Variant.TOOLBAR}></devtools-button>
        ${input.canClearOriginSiteData ? renderClearOptionsButton({
          open: input.clearOptionsMenuOpen,
          onClick: openClearOptionsMenu,
        }) : nothing}
        <devtools-button title=${i18nString(UIStrings.deleteSelected)}
                         @click=${input.onDeleteSelected}
                         ?disabled=${!input.deleteSelectedButtonDisabled}
                         jslog=${VisualLogging.action('storage-items-view.delete-selected').track({
        click: true,
      })}
                         .iconName=${'cross'}
                         .variant=${Buttons.Button.Variant.TOOLBAR}></devtools-button>
        ${input.mainToolbarItems.map(item => item.element)}
      </devtools-toolbar>
      ${UI.Widget.widget(UI.Widget.WrapperWidget, {widget: input.metadataView})}`,
      // clang-format on
      target);
};

export type View = (input: ViewInput, output: undefined, target: HTMLElement) => void;

const StorageItemsToolbarBase: Common.ObjectWrapper.EventMixin<StorageItemsToolbar.EventTypes, typeof UI.Widget.VBox> =
    Common.ObjectWrapper.eventMixin(
        UI.Widget.VBox,
    );

export class StorageItemsToolbar extends StorageItemsToolbarBase {
  filterRegex: RegExp|null;
  #metadataView: ApplicationComponents.StorageMetadataView.StorageMetadataView|undefined;
  readonly #view: View;
  #deleteAllButtonEnabled = true;
  #canClearOriginSiteData = false;
  #clearOptionsMenuOpen = false;
  #deleteSelectedButtonDisabled = true;
  #filterItemEnabled = true;
  #deleteAllButtonIconName = 'clear';
  #deleteAllButtonTitle: string = i18nString(UIStrings.clearAll);
  #mainToolbarItems: UI.Toolbar.ToolbarItem[] = [];

  constructor(element?: HTMLElement, view: View = DEFAULT_VIEW) {
    super(element);
    this.#view = view;
    this.filterRegex = null;
  }

  set metadataView(view: ApplicationComponents.StorageMetadataView.StorageMetadataView) {
    this.#metadataView = view;
  }

  get metadataView(): ApplicationComponents.StorageMetadataView.StorageMetadataView {
    if (!this.#metadataView) {
      this.#metadataView = new ApplicationComponents.StorageMetadataView.StorageMetadataView();
    }
    return this.#metadataView;
  }

  override performUpdate(): void {
    const viewInput: ViewInput = {
      deleteAllButtonEnabled: this.#deleteAllButtonEnabled,
      canClearOriginSiteData: this.#canClearOriginSiteData,
      clearOptionsMenuOpen: this.#clearOptionsMenuOpen,
      deleteSelectedButtonDisabled: this.#deleteSelectedButtonDisabled,
      filterItemEnabled: this.#filterItemEnabled,
      deleteAllButtonIconName: this.#deleteAllButtonIconName,
      deleteAllButtonTitle: this.#deleteAllButtonTitle,
      mainToolbarItems: this.#mainToolbarItems,
      metadataView: this.metadataView,
      onFilterChanged: this.filterChanged.bind(this),
      onRefresh: () => {
        this.dispatchEventToListeners(StorageItemsToolbar.Events.REFRESH);
        UI.ARIAUtils.LiveAnnouncer.alert(i18nString(UIStrings.refreshedStatus));
      },
      onDeleteAll: () => {
        this.dispatchEventToListeners(StorageItemsToolbar.Events.DELETE_ALL);
      },
      onClearOriginSiteData: () => {
        this.dispatchEventToListeners(StorageItemsToolbar.Events.CLEAR_ORIGIN_SITE_DATA);
      },
      onClearOptionsMenuOpen: () => {
        if (!this.#clearOptionsMenuOpen) {
          this.#clearOptionsMenuOpen = true;
          this.requestUpdate();
        }
      },
      onClearOptionsMenuClosed: () => {
        if (this.#clearOptionsMenuOpen) {
          this.#clearOptionsMenuOpen = false;
          this.requestUpdate();
        }
      },
      onDeleteSelected: () => {
        this.dispatchEventToListeners(StorageItemsToolbar.Events.DELETE_SELECTED);
      },
    };
    this.#view(viewInput, undefined, this.contentElement);
  }

  setDeleteAllTitle(title: string): void {
    this.#deleteAllButtonTitle = title;
    this.requestUpdate();
  }

  setDeleteAllGlyph(glyph: string): void {
    this.#deleteAllButtonIconName = glyph;
    this.requestUpdate();
  }

  appendToolbarItem(item: UI.Toolbar.ToolbarItem): void {
    this.#mainToolbarItems.push(item);
    this.requestUpdate();
  }

  setStorageKey(storageKey: string): void {
    this.metadataView.storageKey = storageKey;
  }

  filterChanged({detail: text}: CustomEvent<string|null>): void {
    this.filterRegex = text ? new RegExp(Platform.StringUtilities.escapeForRegExp(text), 'i') : null;
    this.dispatchEventToListeners(StorageItemsToolbar.Events.REFRESH);
  }

  hasFilter(): boolean {
    return Boolean(this.filterRegex);
  }

  setCanDeleteAll(enabled: boolean): void {
    this.#deleteAllButtonEnabled = enabled;
    this.requestUpdate();
  }

  setCanClearOriginSiteData(enabled: boolean): void {
    if (this.#canClearOriginSiteData === enabled) {
      return;
    }
    this.#canClearOriginSiteData = enabled;
    if (!enabled) {
      this.#clearOptionsMenuOpen = false;
    }
    this.requestUpdate();
  }

  setCanDeleteSelected(enabled: boolean): void {
    this.#deleteSelectedButtonDisabled = enabled;
    this.requestUpdate();
  }

  setCanFilter(enabled: boolean): void {
    this.#filterItemEnabled = enabled;
    this.requestUpdate();
  }
}

export namespace StorageItemsToolbar {
  export const enum Events {
    REFRESH = 'Refresh',
    FILTER_CHANGED = 'FilterChanged',
    DELETE_ALL = 'DeleteAll',
    CLEAR_ORIGIN_SITE_DATA = 'ClearOriginSiteData',
    DELETE_SELECTED = 'DeleteSelected',
  }

  export interface EventTypes {
    [Events.REFRESH]: void;
    [Events.FILTER_CHANGED]: void;
    [Events.DELETE_ALL]: void;
    [Events.CLEAR_ORIGIN_SITE_DATA]: void;
    [Events.DELETE_SELECTED]: void;
  }
}

// Copyright 2021 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

/*
 * Copyright (C) 2008 Nokia Inc.  All rights reserved.
 * Copyright (C) 2013 Samsung Electronics. All rights reserved.
 *
 * Redistribution and use in source and binary forms, with or without
 * modification, are permitted provided that the following conditions
 * are met:
 * 1. Redistributions of source code must retain the above copyright
 *    notice, this list of conditions and the following disclaimer.
 * 2. Redistributions in binary form must reproduce the above copyright
 *    notice, this list of conditions and the following disclaimer in the
 *    documentation and/or other materials provided with the distribution.
 *
 * THIS SOFTWARE IS PROVIDED ``AS IS'' AND ANY
 * EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
 * IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR
 * PURPOSE ARE DISCLAIMED.  IN NO EVENT SHALL APPLE INC. OR
 * CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL,
 * EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO,
 * PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR
 * PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY
 * OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
 * (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
 * OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
 */

import * as Common from '../../core/common/common.js';
import * as i18n from '../../core/i18n/i18n.js';
import type * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as TextUtils from '../../core/text_utils/text_utils.js';
import * as AiAssistanceModel from '../../models/ai_assistance/ai_assistance.js';
import * as UI from '../../ui/legacy/legacy.js';
import * as VisualLogging from '../../ui/visual_logging/visual_logging.js';
import * as PanelsCommon from '../common/common.js';

import {KeyValueStorageItemsView} from './KeyValueStorageItemsView.js';
import {AllStorageTypes, StorageView} from './StorageView.js';

const UIStrings = {
  /**
   * @description Accessible name for the DOM storage items datagrid in the Application panel.
   */
  domStorageItems: 'DOM storage items',
  /**
   * @description Screen reader announcement when the DOM storage items table is cleared.
   */
  domStorageItemsCleared: 'DOM storage items cleared',
  /**
   * @description Screen reader announcement when a DOM storage key-value item is deleted.
   */
  domStorageItemDeleted: 'The storage item was deleted',
  /**
   * @description Screen reader announcement when all site data for the current origin is cleared from the DOM storage view toolbar.
   */
  siteDataCleared: 'Site data cleared',
} as const;
const str_ = i18n.i18n.registerUIStrings('panels/application/DOMStorageItemsView.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);
export class DOMStorageItemsView extends KeyValueStorageItemsView {
  #domStorage: SDK.DOMStorageModel.DOMStorage;
  #eventListeners: Common.EventTarget.EventDescriptor[];

  constructor(domStorage: SDK.DOMStorageModel.DOMStorage) {
    super(i18nString(UIStrings.domStorageItems), 'dom-storage', true, /* view=*/ undefined,
          /* metadataView=*/ undefined,
          /* jslog=*/ undefined, ['storage-view', 'table']);

    this.#domStorage = domStorage;
    if (domStorage.storageKey) {
      this.toolbar?.setStorageKey(domStorage.storageKey);
    }

    this.showPreview(null, null);

    this.#eventListeners = [];
    this.setStorage(domStorage);
  }

  protected createPreview(key: string, value: string): Promise<UI.Widget.AnyWidget|null> {
    const protocol = this.#domStorage.isLocalStorage ? 'localstorage' : 'sessionstorage';
    const url = `${protocol}://${key}` as Platform.DevToolsPath.UrlString;
    const provider = TextUtils.StaticContentProvider.StaticContentProvider.fromString(
        url,
        Common.ResourceType.resourceTypes.XHR,
        value,
    );
    return PanelsCommon.PreviewFactory.PreviewFactory.createPreview(
        provider,
        'text/plain',
    );
  }

  setStorage(domStorage: SDK.DOMStorageModel.DOMStorage): void {
    Common.EventTarget.removeEventListeners(this.#eventListeners);
    this.#domStorage = domStorage;
    const storageKind = domStorage.isLocalStorage ? 'local-storage-data' : 'session-storage-data';
    this.jslog = `${VisualLogging.pane().context(storageKind)}`;
    if (domStorage.storageKey) {
      this.toolbar?.setStorageKey(domStorage.storageKey);
    }
    this.toolbar?.setCanClearOriginSiteData(Boolean(domStorage.storageKey));
    this.#eventListeners = [
      this.#domStorage.addEventListener(SDK.DOMStorageModel.DOMStorage.Events.DOM_STORAGE_ITEMS_CLEARED,
                                        this.#domStorageItemsCleared, this),
      this.#domStorage.addEventListener(SDK.DOMStorageModel.DOMStorage.Events.DOM_STORAGE_ITEM_REMOVED,
                                        this.#domStorageItemRemoved, this),
      this.#domStorage.addEventListener(SDK.DOMStorageModel.DOMStorage.Events.DOM_STORAGE_ITEM_ADDED,
                                        this.#domStorageItemAdded, this),
      this.#domStorage.addEventListener(SDK.DOMStorageModel.DOMStorage.Events.DOM_STORAGE_ITEM_UPDATED,
                                        this.#domStorageItemUpdated, this),
    ];
    this.refreshItems();
  }

  #domStorageItemsCleared(): void {
    if (this.isHidden()) {
      return;
    }

    this.itemsCleared();
  }

  override itemsCleared(): void {
    super.itemsCleared();
    UI.ARIAUtils.LiveAnnouncer.alert(i18nString(UIStrings.domStorageItemsCleared));
  }

  #domStorageItemRemoved(
      event: Common.EventTarget.EventTargetEvent<SDK.DOMStorageModel.DOMStorage.DOMStorageItemRemovedEvent>): void {
    if (this.isHidden()) {
      return;
    }

    this.itemRemoved(event.data.key);
  }

  override itemRemoved(key: string): void {
    super.itemRemoved(key);
    UI.ARIAUtils.LiveAnnouncer.alert(i18nString(UIStrings.domStorageItemDeleted));
  }

  #domStorageItemAdded(
      event: Common.EventTarget.EventTargetEvent<SDK.DOMStorageModel.DOMStorage.DOMStorageItemAddedEvent>): void {
    if (this.isHidden()) {
      return;
    }

    this.itemAdded(event.data.key, event.data.value);
  }

  #domStorageItemUpdated(
      event: Common.EventTarget.EventTargetEvent<SDK.DOMStorageModel.DOMStorage.DOMStorageItemUpdatedEvent>): void {
    if (this.isHidden()) {
      return;
    }

    this.itemUpdated(event.data.key, event.data.value);
  }

  override refreshItems(): void {
    void this.#refreshItems();
  }

  async #refreshItems(): Promise<void> {
    const items = await this.#domStorage.getItems();
    if (!items || !this.toolbar) {
      return;
    }
    const {filterRegex} = this.toolbar;
    const filteredItems = items.map(item => ({key: item[0], value: item[1]}))
                              .filter(item => filterRegex?.test(`${item.key} ${item.value}`) ?? true);
    this.showItems(filteredItems);
  }

  #setAiStorageContext(item: {key: string, value: string}|null): void {
    const storageKey = this.#domStorage.storageKey;
    if (!storageKey) {
      return;
    }

    const parsedKey = SDK.StorageKeyManager.parseStorageKey(storageKey);
    const origin = parsedKey.origin;
    const storageType = this.#domStorage.isLocalStorage ? 'localStorage' : 'sessionStorage';

    const target = SDK.TargetManager.TargetManager.instance().primaryPageTarget();
    const mainPageOrigin =
        target?.inspectedURL() ? Common.ParsedURL.ParsedURL.extractOrigin(target.inspectedURL()) : '';

    if (!mainPageOrigin) {
      // If we don't have a primary target origin, we shouldn't allow the AI assistance context to be attached.
      UI.Context.Context.instance().setFlavor(AiAssistanceModel.StorageItem.StorageItem, null);
      return;
    }

    const storageItem = new AiAssistanceModel.StorageItem.DOMStorageItem(mainPageOrigin, origin, storageKey,
                                                                         storageType, item ? item.key : undefined);
    UI.Context.Context.instance().setFlavor(AiAssistanceModel.StorageItem.StorageItem, storageItem);
  }

  override deleteAllItems(): void {
    this.#domStorage.clear();
    // explicitly clear the view because the event won't be fired when it has no items
    this.#domStorageItemsCleared();
  }

  override clearOriginSiteData(): void {
    const storageKey = this.#domStorage.storageKey;
    if (!storageKey) {
      return;
    }
    const target =
        SDK.TargetManager.TargetManager.instance().targets().find(
            candidate => candidate.model(SDK.DOMStorageModel.DOMStorageModel)?.storageForId(this.#domStorage.id) ===
                this.#domStorage) ??
        SDK.TargetManager.TargetManager.instance().primaryPageTarget();
    if (!target) {
      return;
    }
    const origin = SDK.StorageKeyManager.parseStorageKey(storageKey).origin || null;
    StorageView.clear(target, storageKey, origin, AllStorageTypes, false);
    super.itemsCleared();
    UI.ARIAUtils.LiveAnnouncer.alert(i18nString(UIStrings.siteDataCleared));
  }

  protected override selectedItemChanged(item: {key: string, value: string}|null): void {
    this.#setAiStorageContext(item);
  }

  protected override isAiButtonEnabled(): boolean {
    return UI.ActionRegistry.ActionRegistry.instance().hasAction('ai-assistance.storage-floating-button');
  }

  protected override populateContextMenu(item: {key: string, value: string},
                                         contextMenu: UI.ContextMenu.ContextMenu): void {
    const openAiAssistanceId = 'ai-assistance.application-panel-context';
    const actionRegistry = UI.ActionRegistry.ActionRegistry.instance();
    if (actionRegistry.hasAction(openAiAssistanceId)) {
      this.#setAiStorageContext(item);
      contextMenu.footerSection().appendAction(openAiAssistanceId);
    }
  }

  protected override onAiButtonClick(item: {key: string, value: string}, _event: Event): void {
    this.#setAiStorageContext(item);
    const aiFloatingActionId = 'ai-assistance.storage-floating-button';
    const actionRegistry = UI.ActionRegistry.ActionRegistry.instance();
    if (actionRegistry.hasAction(aiFloatingActionId)) {
      void actionRegistry.getAction(aiFloatingActionId).execute();
    }
  }

  protected removeItem(key: string): void {
    this.#domStorage?.removeItem(key);
  }

  protected setItem(key: string, value: string): void {
    this.#domStorage?.setItem(key, value);
  }
}

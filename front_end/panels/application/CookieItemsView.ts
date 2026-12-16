// Copyright 2021 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

/*
 * Copyright (C) 2009 Apple Inc.  All rights reserved.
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
import * as i18n from '../../core/i18n/i18n.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as AiAssistanceModel from '../../models/ai_assistance/ai_assistance.js';
import * as IssuesManager from '../../models/issues_manager/issues_manager.js';
import * as Geometry from '../../ui/geometry/geometry.js';
import * as CookieTable from '../../ui/legacy/components/cookie_table/cookie_table.js';
import * as UI from '../../ui/legacy/legacy.js';
import {html, render} from '../../ui/lit/lit.js';
import * as VisualLogging from '../../ui/visual_logging/visual_logging.js';

import cookieItemsViewStyles from './cookieItemsView.css.js';
import {StorageItemsToolbar} from './StorageItemsToolbar.js';
import {AllStorageTypes, StorageView} from './StorageView.js';

const UIStrings = {
  /**
   * @description Checkbox label to show URL-decoded cookie values in the cookie preview of the Application panel.
   */
  showUrlDecoded: 'Show URL-decoded',
  /**
   * @description Empty state header in the cookie preview of the Application panel when no cookie is selected.
   */
  noCookieSelected: 'No cookie selected',
  /**
   * @description Empty state text in the cookie preview of the Application panel when no cookie is selected.
   */
  selectACookieToPreviewItsValue: 'Select a cookie to preview its value',
  /**
   * @description Checkbox label in the cookies view of the Application panel to filter cookies with issues.
   */
  onlyShowCookiesWithAnIssue: 'Only show cookies with an issue',
  /**
   * @description Tooltip text for the filter checkbox in the cookies view of the Application panel to filter cookies with issues.
   */
  onlyShowCookiesWhichHaveAn: 'Only show cookies that have an associated issue',
  /**
   * @description Tooltip text for the clear button in the cookies view of the Application panel to delete visible filtered cookies.
   */
  clearFilteredCookies: 'Clear filtered cookies',
  /**
   * @description Tooltip text for the clear button in the cookies view of the Application panel to delete all cookies.
   */
  clearAllCookies: 'Clear all cookies',
  /**
   * @description Tooltip text for the cookie value.
   */
  cookieValue: 'Cookie value',
  /**
   * @description Screen reader announcement for the number of cookies shown in the table of the Application panel.
   * @example {5} PH1
   */
  numberOfCookiesShownInTableS: 'Number of cookies shown in table: {PH1}',
  /**
   * @description Screen reader announcement when all site data for the current origin is cleared from the Cookies view toolbar.
   */
  siteDataCleared: 'Site data cleared',
} as const;
const str_ = i18n.i18n.registerUIStrings('panels/application/CookieItemsView.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);
const {Size} = Geometry;
const {widget} = UI.Widget;

interface CookiePreviewWidgetInput {
  cookie: SDK.Cookie.Cookie|null;
  showDecoded: boolean;
  onShowDecodedChanged: (showDecoded: boolean) => void;
}

type CookiePreviewWidgetView = (input: CookiePreviewWidgetInput, output: undefined, target: HTMLElement) => void;

export const DEFAULT_COOKIE_PREVIEW_WIDGET_VIEW: CookiePreviewWidgetView = (input, output, target) => {
  const cookieValue =
      input.cookie ? (input.showDecoded ? decodeURIComponent(input.cookie.value()) : input.cookie.value()) : '';

  function handleDblClickOnCookieValue(event: Event): void {
    event.preventDefault();
    const range = document.createRange();
    range.selectNode(event.currentTarget as Node);
    const selection = window.getSelection();
    if (!selection) {
      return;
    }
    selection.removeAllRanges();
    selection.addRange(range);
  }

  // clang-format off
  render(html`<style>${cookieItemsViewStyles}</style>
    <div class="cookie-preview-widget">
      <div class="cookie-preview-widget-header">
        <span class="cookie-preview-widget-header-label">${i18nString(UIStrings.cookieValue)}</span>
        <devtools-checkbox
          .checked=${input.showDecoded}
          @change=${(e: Event) => input.onShowDecodedChanged((e.target as HTMLInputElement).checked)}
          title=${i18nString(UIStrings.showUrlDecoded)}
          jslog=${VisualLogging.toggle('show-url-decoded').track({ click: true })}>
          ${i18nString(UIStrings.showUrlDecoded)}
        </devtools-checkbox>
      </div>
      <div class="cookie-preview-widget-cookie-value"
          @dblclick=${handleDblClickOnCookieValue}>
        ${cookieValue}
      </div>
    </div>
  `,
         // clang-format on
         target, {container: {attributes: {jslog: `${VisualLogging.pane('cookie-preview')}`}}});
};

class CookiePreviewWidget extends UI.Widget.VBox {
  #view: CookiePreviewWidgetView;
  #cookie: SDK.Cookie.Cookie|null;
  #showDecodedSetting: Common.Settings.Setting<boolean>;

  constructor(element?: HTMLElement, view: CookiePreviewWidgetView = DEFAULT_COOKIE_PREVIEW_WIDGET_VIEW) {
    super(element);
    this.#view = view;
    this.setMinimumSize(230, 45);
    this.#cookie = null;
    this.#showDecodedSetting = Common.Settings.Settings.instance().createSetting('cookie-view-show-decoded', false);
    this.requestUpdate();
  }

  set cookie(cookie: SDK.Cookie.Cookie|null) {
    this.#cookie = cookie;
    this.requestUpdate();
  }

  override performUpdate(): void {
    const input: CookiePreviewWidgetInput = {
      cookie: this.#cookie,
      showDecoded: this.#showDecodedSetting.get(),
      onShowDecodedChanged: (showDecoded: boolean) => {
        this.#showDecodedSetting.set(showDecoded);
        this.requestUpdate();
      },
    };
    this.#view(input, undefined, this.contentElement);
  }
}

interface CookieItemsViewInput {
  cookieDomain: string;
  cookiesData: CookieTable.CookiesTable.CookiesTableData;
  onSaveCookie: (arg0: SDK.Cookie.Cookie, arg1: SDK.Cookie.Cookie|null) => Promise<boolean>;
  onRefresh: () => void;
  onSelect: (arg0: SDK.Cookie.Cookie|null) => void;
  onDelete: (arg0: SDK.Cookie.Cookie, arg1: () => void) => void;
  onDeleteSelectedItems: () => void;
  onDeleteAllItems: () => void;
  onClearOriginSiteData: () => void;
  onRefreshItems: () => void;
  aiButtonIsEnabled: boolean;
  onPopulateAiContextMenu: (cookie: SDK.Cookie.Cookie, contextMenu: UI.ContextMenu.ContextMenu) => void;
  onAiButtonClick: (cookie: SDK.Cookie.Cookie, event: Event) => void;
  aiButtonTitle?: string;
  selectedCookie: SDK.Cookie.Cookie|null;
}

interface CookieItemsViewOutput {
  toolbar: StorageItemsToolbar;
}

type View = (input: CookieItemsViewInput, output: CookieItemsViewOutput, target: HTMLElement) => void;

export const DEFAULT_VIEW: View = (input, output, target) => {
  // clang-format off
  render(html`<style>${cookieItemsViewStyles}</style>
    <devtools-widget class="storage-view" ${widget(UI.Widget.VBox, {minimumSize: new Size(0, 50)})}>
      <devtools-widget ${widget(StorageItemsToolbar, {filterRegex: null})}
        class=flex-none
        @Refresh=${input.onRefreshItems}
        @DeleteAll=${input.onDeleteAllItems}
        @ClearOriginSiteData=${input.onClearOriginSiteData}
        @DeleteSelected=${input.onDeleteSelectedItems}
        ${UI.Widget.widgetRef(StorageItemsToolbar, toolbar => { output.toolbar = toolbar; })}
      ></devtools-widget>
      <devtools-split-view sidebar-position="second" name="cookie-items-split-view-state">
        <devtools-widget slot="main" ${widget(UI.Widget.VBox, {minimumSize: new Size(0, 50)})}>
          <devtools-widget slot="main" ${widget(CookieTable.CookiesTable.CookiesTable, {
            cookieDomain: input.cookieDomain,
            cookiesData: input.cookiesData,
            saveCallback: input.onSaveCookie,
            refreshCallback: input.onRefresh,
            selectedCallback: input.onSelect,
            deleteCallback: input.onDelete,
            aiButtonIsEnabled: input.aiButtonIsEnabled,
            onAiButtonClick: input.onAiButtonClick,
            onPopulateAiContextMenu: input.onPopulateAiContextMenu,
            aiButtonTitle: input.aiButtonTitle,
            editable: true,
          })}
          ></devtools-widget>
        </devtools-widget>
        <devtools-widget slot="sidebar" ${widget(UI.Widget.VBox, {minimumSize: new Size(0, 50)})}
          jslog=${VisualLogging.pane('preview').track({resize: true})}>
          ${input.selectedCookie ?
            html`<devtools-widget ${widget(CookiePreviewWidget, {cookie: input.selectedCookie})}>
                 </devtools-widget>` :
            html`<devtools-widget ${widget(UI.EmptyWidget.EmptyWidget, {
              header: i18nString(UIStrings.noCookieSelected),
              text: i18nString(UIStrings.selectACookieToPreviewItsValue),
            })}></devtools-widget>`}
        </devtools-widget>
      </devtools-split-view>
    </devtools-widget>
  `,
         // clang-format on
         target, {container: {attributes: {jslog: `${VisualLogging.pane('cookies-data')}`}}});
};

export class CookieItemsView extends UI.Widget.VBox {
  #view: View;
  #model: SDK.CookieModel.CookieModel;
  #cookieDomain: string;
  #onlyIssuesFilterUI: UI.Toolbar.ToolbarCheckbox;
  #allCookies: SDK.Cookie.Cookie[];
  #shownCookies: SDK.Cookie.Cookie[];
  #selectedCookie: SDK.Cookie.Cookie|null;
  #toolbar?: StorageItemsToolbar;

  constructor(model: SDK.CookieModel.CookieModel, cookieDomain: string, view: View = DEFAULT_VIEW) {
    super();

    this.#view = view;

    this.#model = model;
    this.#cookieDomain = cookieDomain;

    this.#onlyIssuesFilterUI = new UI.Toolbar.ToolbarCheckbox(i18nString(UIStrings.onlyShowCookiesWithAnIssue),
                                                              i18nString(UIStrings.onlyShowCookiesWhichHaveAn), () => {
                                                                this.#updateWithCookies(this.#allCookies);
                                                              }, 'only-show-cookies-with-issues');

    this.#allCookies = [];
    this.#shownCookies = [];
    this.#selectedCookie = null;

    this.setCookiesDomain(model, cookieDomain);
    this.requestUpdate();
  }

  setCookiesDomain(model: SDK.CookieModel.CookieModel, domain: string): void {
    this.#model.removeEventListener(SDK.CookieModel.Events.COOKIE_LIST_UPDATED, this.#onCookieListUpdate, this);
    this.#model = model;
    this.#cookieDomain = domain;
    this.#toolbar?.setCanClearOriginSiteData(Boolean(this.#clearableOrigin(domain)));
    this.refreshItems();
    this.#model.addEventListener(SDK.CookieModel.Events.COOKIE_LIST_UPDATED, this.#onCookieListUpdate, this);
  }

  override performUpdate(): void {
    const that = this;
    const output = {
      set toolbar(toolbar: StorageItemsToolbar) {
        if (that.#toolbar === toolbar) {
          return;
        }
        that.#toolbar = toolbar;
        that.#toolbar.appendToolbarItem(that.#onlyIssuesFilterUI);
        that.#toolbar.setCanClearOriginSiteData(Boolean(that.#clearableOrigin(that.#cookieDomain)));
        that.#updateWithCookies(that.#allCookies);
      },
    };

    const cookiesData: CookieTable.CookiesTable.CookiesTableData = {
      cookies: this.#shownCookies,
      cookieToBlockedReasons: this.#model.getCookieToBlockedReasonsMap(),
    };

    const parsedURL = Common.ParsedURL.ParsedURL.fromString(this.#cookieDomain);
    const host = parsedURL ? parsedURL.host : '';

    const input: CookieItemsViewInput = {
      cookieDomain: host,
      cookiesData,
      onSaveCookie: this.#saveCookie.bind(this),
      onRefresh: this.refreshItems.bind(this),
      onSelect: this.#handleCookieSelected.bind(this),
      onDelete: this.#deleteCookie.bind(this),
      onDeleteSelectedItems: this.deleteSelectedItem.bind(this),
      onDeleteAllItems: this.deleteAllItems.bind(this),
      onClearOriginSiteData: this.clearOriginSiteData.bind(this),
      onRefreshItems: this.refreshItems.bind(this),
      selectedCookie: this.#selectedCookie,
      aiButtonIsEnabled: this.#isAiButtonEnabled(),
      onPopulateAiContextMenu: this.#onPopulateAiContextMenu.bind(this),
      onAiButtonClick: this.#onAiButtonClick.bind(this),
      aiButtonTitle: this.#isAiButtonEnabled() ?
          UI.ActionRegistry.ActionRegistry.instance().getAction('ai-assistance.storage-floating-button').title() :
          undefined,
    };

    this.#view(input, output, this.contentElement);
  }

  override wasShown(): void {
    super.wasShown();
    this.refreshItems();
  }

  #showPreview(cookie: SDK.Cookie.Cookie|null): void {
    if (cookie === this.#selectedCookie) {
      return;
    }
    this.#selectedCookie = cookie;
    this.requestUpdate();
  }

  #updateAiAssistanceContext(cookie: SDK.Cookie.Cookie|null): void {
    if (cookie && cookie.httpOnly()) {
      UI.Context.Context.instance().setFlavor(AiAssistanceModel.StorageItem.StorageItem, null);
      return;
    }

    const target = SDK.TargetManager.TargetManager.instance().primaryPageTarget();
    const mainPageOrigin =
        target?.inspectedURL() ? Common.ParsedURL.ParsedURL.extractOrigin(target.inspectedURL()) : '';

    if (!mainPageOrigin) {
      // If we don't have a primary target origin, we shouldn't allow the AI assistance context to be attached.
      UI.Context.Context.instance().setFlavor(AiAssistanceModel.StorageItem.StorageItem, null);
      return;
    }

    const storageItem =
        new AiAssistanceModel.StorageItem.CookieItem(mainPageOrigin, this.#cookieDomain, cookie?.name());
    UI.Context.Context.instance().setFlavor(AiAssistanceModel.StorageItem.StorageItem, storageItem);
  }

  #handleCookieSelected(selectedCookie: SDK.Cookie.Cookie|null): void {
    if (!this.#toolbar) {
      return;
    }
    this.#toolbar.setCanDeleteSelected(Boolean(selectedCookie));
    this.#showPreview(selectedCookie);
    this.#updateAiAssistanceContext(selectedCookie);
  }

  async #saveCookie(newCookie: SDK.Cookie.Cookie, oldCookie: SDK.Cookie.Cookie|null): Promise<boolean> {
    if (oldCookie && newCookie.key() !== oldCookie.key()) {
      await this.#model.deleteCookie(oldCookie);
    }
    return await this.#model.saveCookie(newCookie);
  }

  #deleteCookie(cookie: SDK.Cookie.Cookie, callback: () => void): void {
    void this.#model.deleteCookie(cookie).then(callback);
  }

  #updateWithCookies(allCookies: SDK.Cookie.Cookie[]): void {
    if (!this.#toolbar) {
      return;
    }
    this.#allCookies = allCookies;
    this.#shownCookies = this.filter(allCookies, cookie => `${cookie.name()} ${cookie.value()} ${cookie.domain()}`);
    if (this.#toolbar.hasFilter()) {
      this.#toolbar.setDeleteAllTitle(i18nString(UIStrings.clearFilteredCookies));
      this.#toolbar.setDeleteAllGlyph('filter-clear');
    } else {
      this.#toolbar.setDeleteAllTitle(i18nString(UIStrings.clearAllCookies));
      this.#toolbar.setDeleteAllGlyph('clear-list');
    }
    UI.ARIAUtils.LiveAnnouncer.alert(
        i18nString(UIStrings.numberOfCookiesShownInTableS, {PH1: this.#shownCookies.length}));
    this.#toolbar.setCanFilter(true);
    this.#toolbar.setCanDeleteAll(this.#shownCookies.length > 0);
    this.#toolbar.setCanDeleteSelected(Boolean(this.#selectedCookie));
    this.requestUpdate();
  }

  filter<T>(items: T[], keyFunction: (arg0: T) => string): T[] {
    const predicate = (object: T|null): boolean => {
      if (!this.#onlyIssuesFilterUI.checked()) {
        return true;
      }
      if (object instanceof SDK.Cookie.Cookie) {
        return IssuesManager.RelatedIssue.hasIssues(object, IssuesManager.IssuesManager.IssuesManager.instance());
      }
      return false;
    };
    return items.filter(item => this.#toolbar?.filterRegex?.test(keyFunction(item)) ?? true).filter(predicate);
  }

  /**
   * This will only delete the currently visible cookies.
   */
  deleteAllItems(): void {
    UI.Context.Context.instance().setFlavor(AiAssistanceModel.StorageItem.StorageItem, null);
    this.#showPreview(null);
    void this.#model.deleteCookies(this.#shownCookies);
  }

  #clearableOrigin(domain: string): string|null {
    const parsedURL = Common.ParsedURL.ParsedURL.fromString(domain);
    if (!parsedURL || !parsedURL.host) {
      return null;
    }
    const origin = parsedURL.securityOrigin();
    if (!origin || origin === 'data:' || origin === 'null') {
      return null;
    }
    return origin;
  }

  clearOriginSiteData(): void {
    const origin = this.#clearableOrigin(this.#cookieDomain);
    if (!origin) {
      return;
    }
    const target = this.#model.target();
    const storageKeyManager = target.model(SDK.StorageKeyManager.StorageKeyManager);
    const storageKeys = storageKeyManager?.storageKeys() ?? [];
    const firstPartyKey = `${origin}/`;
    const storageKey = storageKeys.find(key => key === firstPartyKey) ??
        storageKeys.find(key => SDK.StorageKeyManager.parseStorageKey(key).origin === origin) ?? firstPartyKey;
    UI.Context.Context.instance().setFlavor(AiAssistanceModel.StorageItem.StorageItem, null);
    this.#showPreview(null);
    StorageView.clear(target, storageKey, origin, AllStorageTypes, false);
    UI.ARIAUtils.LiveAnnouncer.alert(i18nString(UIStrings.siteDataCleared));
  }

  deleteSelectedItem(): void {
    const cookie = this.#selectedCookie;
    if (cookie) {
      this.#showPreview(null);
      void this.#model.deleteCookie(cookie);
    }
  }

  #onCookieListUpdate(): void {
    void this.#model.getCookiesForDomain(this.#cookieDomain).then(this.#updateWithCookies.bind(this));
  }

  refreshItems(): void {
    void this.#model.getCookiesForDomain(this.#cookieDomain, true).then(this.#updateWithCookies.bind(this));
  }

  #isAiButtonEnabled(): boolean {
    return UI.ActionRegistry.ActionRegistry.instance().hasAction('ai-assistance.storage-floating-button');
  }

  #onPopulateAiContextMenu(cookie: SDK.Cookie.Cookie, contextMenu: UI.ContextMenu.ContextMenu): void {
    const openAiAssistanceId = 'ai-assistance.application-panel-context';
    if (this.#isAiButtonEnabled() && UI.ActionRegistry.ActionRegistry.instance().hasAction(openAiAssistanceId)) {
      this.#updateAiAssistanceContext(cookie);
      if (UI.Context.Context.instance().flavor(AiAssistanceModel.StorageItem.StorageItem)) {
        contextMenu.footerSection().appendAction(openAiAssistanceId);
      }
    }
  }

  #onAiButtonClick(cookie: SDK.Cookie.Cookie, _event: Event): void {
    this.#updateAiAssistanceContext(cookie);
    const actionRegistry = UI.ActionRegistry.ActionRegistry.instance();
    const storageFloatingButtonId = 'ai-assistance.storage-floating-button';
    if (actionRegistry.hasAction(storageFloatingButtonId)) {
      void actionRegistry.getAction(storageFloatingButtonId).execute();
    }
  }
}

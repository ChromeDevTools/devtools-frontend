// Copyright 2021 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

/*
 * Copyright (C) 2007, 2008 Apple Inc.  All rights reserved.
 * Copyright (C) IBM Corp. 2009  All rights reserved.
 * Copyright (C) 2010 Google Inc. All rights reserved.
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
import * as SDK from '../../core/sdk/sdk.js';
import * as TextUtils from '../../core/text_utils/text_utils.js';
import * as Buttons from '../../ui/components/buttons/buttons.js';
import * as ObjectUI from '../../ui/legacy/components/object_ui/object_ui.js';
import objectPropertiesSectionStyles from '../../ui/legacy/components/object_ui/objectPropertiesSection.css.js';
import objectValueStyles from '../../ui/legacy/components/object_ui/objectValue.css.js';
import * as UI from '../../ui/legacy/legacy.js';
import {Directives, html, type LitTemplate, nothing, render, type TemplateResult} from '../../ui/lit/lit.js';
import * as VisualLogging from '../../ui/visual_logging/visual_logging.js';

import {BinaryResourceView} from './BinaryResourceView.js';
import requestPayloadTreeStyles from './requestPayloadTree.css.js';
import requestPayloadViewStyles from './requestPayloadView.css.js';
import {ShowMoreDetailsWidget} from './ShowMoreDetailsWidget.js';

const {classMap} = Directives;
const {widget} = UI.Widget;
const {ifExpanded} = UI.TreeOutline;
const UIStrings = {
  /**
   * @description A context menu item Payload View of the Network panel to copy a parsed value.
   */
  copyValue: 'Copy value',
  /**
   * @description A context menu item Payload View of the Network panel to copy the payload.
   */
  copyPayload: 'Copy',
  /**
   * @description Text in Request Payload View of the Network panel. This is a noun-phrase meaning the
   * payload of a network request.
   */
  requestPayload: 'Request payload',
  /**
   * @description Text in Request Payload View of the Network panel
   */
  unableToDecodeValue: '(unable to decode value)',
  /**
   * @description Text in Request Payload View of the Network panel
   */
  queryStringParameters: 'Query string parameters',
  /**
   * @description Text in Request Payload View of the Network panel
   */
  formData: 'Form data',
  /**
   * @description Text for toggling the view of payload data (e.g. query string parameters) from source to parsed in the payload tab
   */
  viewParsed: 'View parsed',
  /**
   * @description Text to show an item is empty
   */
  empty: '(empty)',
  /**
   * @description Text for toggling the view of payload data (e.g. query string parameters) from parsed to source in the payload tab
   */
  viewSource: 'View source',
  /**
   * @description Text for toggling payload data (e.g. query string parameters) from decoded to
   * encoded in the payload tab or in the cookies preview. URL-encoded is a different data format for
   * the same data, which the user sees when they click this command.
   */
  viewUrlEncoded: 'View URL-encoded',
  /**
   * @description Text for toggling payload data (e.g. query string parameters) from encoded to decoded in the payload tab or in the cookies preview
   */
  viewDecoded: 'View decoded',
  /**
   * @description Placeholder text for the search input in the request payload section of the Network panel.
   */
  find: 'Find key, value, or path (e.g. `a.b[0]`)',
  /**
   * @description Tooltip and accessible label for the button that opens the
   * search bar in the request payload section of the Network panel.
   */
  findInPayload: 'Find in payload',
} as const;
const str_ = i18n.i18n.registerUIStrings('panels/network/RequestPayloadView.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);

export interface ViewInput {
  decodeQueryParameters: boolean;
  setDecodeQueryParameters(value: boolean): void;
  decodeFormParameters: boolean;
  setDecodeFormParameters(value: boolean): void;
  viewQueryParamSource: boolean;
  setViewQueryParamSource(value: boolean): void;
  viewFormParamSource: boolean;
  setViewFormParamSource(value: boolean): void;
  viewJSONPayloadSource: boolean;
  setViewJSONPayloadSource(value: boolean): void;
  queryStringExpanded: boolean;
  setQueryStringExpanded(value: boolean): void;
  formDataExpanded: boolean;
  setFormDataExpanded(value: boolean): void;
  requestPayloadExpanded: boolean;
  setRequestPayloadExpanded(value: boolean): void;
  copyValue(value: string): void;

  formData: string|undefined;
  formParameters: SDK.NetworkRequest.NameValue[]|undefined;
  queryString: string|null;
  queryParameters: SDK.NetworkRequest.NameValue[]|null;
  objectTree: ObjectUI.ObjectPropertiesSection.ObjectTree|null;
  onPayloadContextMenu(contextMenu: UI.ContextMenu.ContextMenu): void;
  onPayloadToggle(expanded: boolean, recursively?: boolean): void;

  /** Raw binary content data for the request body (when base64-encoded by backend). */
  binaryPayloadContentData: TextUtils.ContentData.ContentData|null;
  requestUrl: Platform.DevToolsPath.UrlString;
  searchProvider?: UI.SearchableView.Searchable|null;
  searchTarget?: UI.SearchableView.SearchTarget|null;
  onOpenSearch?: () => void;
}

export type View = (input: ViewInput, output: undefined, target: HTMLElement) => void;
export const DEFAULT_VIEW: View = (input, output, target) => {
  const createViewSourceToggle = (viewSource: boolean, callback: (value: boolean) => void): LitTemplate =>
      html`<devtools-button
      class="payload-toggle"
      jslog=${VisualLogging.action().track({click: true}).context('source-parse')}
      .variant=${Buttons.Button.Variant.OUTLINED}
      @click=${(e: Event) => {
        e.consume();
        callback(!viewSource);
      }}>
      ${viewSource ? i18nString(UIStrings.viewParsed) : i18nString(UIStrings.viewSource)}
    </devtools-button>`;

  const copyValueContextmenu = (title: string, value: () => string, jslogContext: string) => (e: Event) => {
    e.consume(true);
    const contextMenu = new UI.ContextMenu.ContextMenu(e);
    const copyValueHandler = (): void => input.copyValue(value());
    contextMenu.clipboardSection().appendItem(title, copyValueHandler, {jslogContext});
    void contextMenu.show();
  };

  const createSourceText = (text: string): TemplateResult => {
    const copy = (): void => input.copyValue(text);
    // clang-format off
    return html`<li role=treeitem
      @contextmenu=${copyValueContextmenu(i18nString(UIStrings.copyPayload), () => text, 'copy-payload')}>
        <devtools-widget class='payload-value source-code' ${widget(ShowMoreDetailsWidget, {text, copy})}>
        </devtools-widget>
      </li>`;
    // clang-format on
  };

  const createParsedParams = (params: SDK.NetworkRequest.NameValue[], decodeParameters: boolean): TemplateResult[] =>
      params.map(param => {
        // clang-format off
        return html`
        <li role=treeitem
            @contextmenu=${copyValueContextmenu(
                i18nString(UIStrings.copyValue),
                () => {
                  const {value, errorDecoding} =
                      RequestPayloadView.decodeParameter(param.value, decodeParameters);
                  return errorDecoding ? param.value : value;
                },
                'copy-value',
            )}>
          ${param.name !== '' ? html`
            ${RequestPayloadView.formatParameter(param.name, 'payload-name', decodeParameters)}
            ${RequestPayloadView.formatParameter(param.value, 'payload-value source-code', decodeParameters)}
          ` : RequestPayloadView.formatParameter(
              i18nString(UIStrings.empty),
              'empty-request-payload',
              decodeParameters,
          )}
        </li>
      `;
        // clang-format on
      });

  const createPayload = (objectTree: ObjectUI.ObjectPropertiesSection.ObjectTree): LitTemplate => {
    const onPayloadContextMenu = (event: Event): void => {
      event.consume(true);
      const contextMenu = new UI.ContextMenu.ContextMenu(event);
      input.onPayloadContextMenu(contextMenu);
      void contextMenu.show();
    };

    return html`
      <li role=treeitem class="source-code object-properties-section-root-element object-properties-section"
          toggle-on-click
          ?open=${objectTree.expanded}
          @expand=${
        (e: UI.TreeOutline.TreeViewElement.ExpandEvent) =>
            input.onPayloadToggle(e.detail.expanded, e.detail.recursively)}
          @contextmenu=${onPayloadContextMenu}>
        ${objectTree.object.description}
        ${objectTree.object.hasChildren ? ObjectUI.ObjectPropertiesSection.renderObjectTree(objectTree) : nothing}
      </li>
    `;
  };

  const onContextMenu = (
      viewSource: boolean,
      setViewSource: (value: boolean) => void,
      decoding?: {decode: boolean, toggleDecode: () => void},
      ) => (event: Event): void => {
    const contextMenu = new UI.ContextMenu.ContextMenu(event);
    const section = contextMenu.newSection();
    if (viewSource) {
      section.appendItem(i18nString(UIStrings.viewParsed), () => setViewSource(!viewSource),
                         {jslogContext: 'view-parsed'});
    } else {
      section.appendItem(i18nString(UIStrings.viewSource), () => setViewSource(!viewSource),
                         {jslogContext: 'view-source'});
      if (decoding) {
        const viewURLEncodedText =
            decoding.decode ? i18nString(UIStrings.viewUrlEncoded) : i18nString(UIStrings.viewDecoded);
        section.appendItem(viewURLEncodedText, () => decoding.toggleDecode(), {jslogContext: 'toggle-url-decoding'});
      }
    }
    void contextMenu.show();
  };

  // clang-format off
  const content = html`
   <devtools-tree dense show-selection-on-keyboard-focus class=request-payload-tree .template=${html`
     <style>${objectValueStyles}</style>
     <style>${objectPropertiesSectionStyles}</style>
     <style>${requestPayloadTreeStyles}</style>
     <ul role=tree>
      <li
          role=treeitem
          toggle-on-click
          ?hidden=${!input.queryParameters}
          jslog=${VisualLogging.section().context('query-string')}
          @contextmenu=${onContextMenu(
              input.viewQueryParamSource,
              input.setViewQueryParamSource,
              {
                decode: input.decodeQueryParameters,
                toggleDecode: () => input.setDecodeQueryParameters(!input.decodeQueryParameters),
              },
          )}
          @expand=${(e: UI.TreeOutline.TreeViewElement.ExpandEvent) =>
            input.setQueryStringExpanded(e.detail.expanded)}
          ?open=${input.queryStringExpanded}
        >
        <div class="selection fill"></div>${i18nString(UIStrings.queryStringParameters)}<span
          class=payload-count>${`\xA0(${input.queryParameters?.length ?? 0})`}</span>${
            createViewSourceToggle(input.viewQueryParamSource, input.setViewQueryParamSource)}
        <devtools-button
            class=payload-toggle
            ?hidden=${input.viewQueryParamSource}
            jslog=${VisualLogging.action().track({click: true}).context('decode-encode')}
            .variant=${Buttons.Button.Variant.OUTLINED}
            @click=${(e: Event) => { e.consume(); input.setDecodeQueryParameters(!input.decodeQueryParameters); }}>
          ${input.decodeQueryParameters ? i18nString(UIStrings.viewUrlEncoded) : i18nString(UIStrings.viewDecoded)}
        </devtools-button>
        <ul role=group>
          ${ifExpanded(input.viewQueryParamSource ? createSourceText(input.queryString ?? '')
                                                  : createParsedParams(input.queryParameters ?? [], input.decodeQueryParameters))}
        </ul>
      </li>
      <li
          role=treeitem
          toggle-on-click
          ?hidden=${!input.formData || !input.formParameters}
          jslog=${VisualLogging.section().context('form-data')}
          @contextmenu=${onContextMenu(
              input.viewFormParamSource,
              input.setViewFormParamSource,
              {
                decode: input.decodeFormParameters,
                toggleDecode: () => input.setDecodeFormParameters(!input.decodeFormParameters),
              },
          )}
          @expand=${(e: UI.TreeOutline.TreeViewElement.ExpandEvent) => input.setFormDataExpanded(e.detail.expanded)}
          ?open=${input.formDataExpanded}
        >
        <div class="selection fill"></div>${i18nString(UIStrings.formData)}<span
          class=payload-count>${`\xA0(${input.formParameters?.length ?? 0})`}</span>${
            createViewSourceToggle(input.viewFormParamSource, input.setViewFormParamSource)}
        <devtools-button
            class=payload-toggle
            ?hidden=${input.viewFormParamSource}
            jslog=${VisualLogging.action().track({click: true}).context('decode-encode')}
            .variant=${Buttons.Button.Variant.OUTLINED}
            @click=${(e: Event) => { e.consume(); input.setDecodeFormParameters(!input.decodeFormParameters); }}>
          ${input.decodeFormParameters ? i18nString(UIStrings.viewUrlEncoded) : i18nString(UIStrings.viewDecoded)}
        </devtools-button>
        <ul role=group>
          ${ifExpanded(input.viewFormParamSource ? createSourceText(input.formData ?? '')
                                                 : createParsedParams(input.formParameters ?? [], input.decodeFormParameters))}
        </ul>
      </li>
      <li
          role=treeitem
          toggle-on-click
          ?hidden=${!input.formData || Boolean(input.formParameters) || Boolean(input.binaryPayloadContentData)}
          jslog=${VisualLogging.section().context('request-payload')}
          @contextmenu=${onContextMenu(
              input.viewJSONPayloadSource,
              input.setViewJSONPayloadSource,
          )}
          @expand=${(e: UI.TreeOutline.TreeViewElement.ExpandEvent) =>
            input.setRequestPayloadExpanded(e.detail.expanded)}
          ?open=${input.requestPayloadExpanded}
        >
        <div class="selection fill"></div>${i18nString(UIStrings.requestPayload)}${
            createViewSourceToggle(input.viewJSONPayloadSource, input.setViewJSONPayloadSource)}${
            input.searchProvider ? html`<devtools-button
                class="payload-find-button"
                .iconName=${'search'}
                .size=${Buttons.Button.Size.SMALL}
                .variant=${Buttons.Button.Variant.ICON}
                .title=${i18nString(UIStrings.findInPayload)}
                .accessibleLabel=${i18nString(UIStrings.findInPayload)}
                jslog=${VisualLogging.action('search').track({click: true})}
                @click=${(e: Event) => {
                  e.consume();
                  input.onOpenSearch?.();
                }}></devtools-button>` : nothing}
        <ul role=group>
          ${ifExpanded(!input.objectTree || input.viewJSONPayloadSource ? createSourceText(input.formData ?? '')
                                                                        : createPayload(input.objectTree))}
        </ul>
      </li>
     </ul>
     `}></devtools-tree>
   ${input.binaryPayloadContentData ? html`
     <div class="raw-payload-section"
          jslog=${VisualLogging.section().context('binary-request-payload')}>
       ${widget(element => {
         const streamingContent = TextUtils.StreamingContentData.StreamingContentData.from(
             input.binaryPayloadContentData as TextUtils.ContentData.ContentData);
         return new BinaryResourceView(
             streamingContent,
             input.requestUrl,
             Common.ResourceType.resourceTypes.XHR,
             element);
       })}
     </div>` : nothing}
  `;

  render(html`<style>${requestPayloadViewStyles}</style>
   <div class="vbox flex-auto" tabindex="-1"
        ${widget(UI.SearchableView.SearchableView, {
          searchProvider: input.searchProvider ?? null,
          searchTarget: input.searchTarget ?? null,
          placeholder: i18nString(UIStrings.find),
          searchAriaLabel: i18nString(UIStrings.findInPayload),
        })}>
     ${content}
   </div>
   `, target, {
      container: {
        classes: ['request-payload-view'],
        attributes: {
          jslog: `${VisualLogging.pane('payload').track({resize: true})}`,
        },
      }});
  // clang-format on
};

export class RequestPayloadView extends UI.Widget.VBox implements UI.SearchableView.Searchable,
                                                                  UI.SearchableView.SearchTarget {
  #request?: SDK.NetworkRequest.NetworkRequest;
  #decodeQueryParameters = true;
  #decodeFormParameters = true;
  #formData?: string;
  #formParameters?: SDK.NetworkRequest.NameValue[];
  #objectTree: ObjectUI.ObjectPropertiesSection.ObjectTree|null = null;
  #objectTreeRequest?: SDK.NetworkRequest.NetworkRequest;
  #objectTreeFormData?: string;
  #binaryPayloadContentData: TextUtils.ContentData.ContentData|null = null;
  #view: View;
  #viewJSONPayloadSource = false;
  #viewFormParamSource = false;
  #viewQueryParamSource = false;
  #queryStringExpandedSetting: Common.Settings.Setting<boolean>;
  #formDataExpandedSetting: Common.Settings.Setting<boolean>;
  #requestPayloadExpandedSetting: Common.Settings.Setting<boolean>;
  #refreshFormDataPromiseForTest = Promise.resolve();
  readonly #search = new UI.TreeOutline.TreeSearch<ObjectUI.ObjectPropertiesSection.ObjectTreeNodeBase>();
  #searchableView: UI.SearchableView.SearchableView|null = null;
  #autoExpandCanceled = false;
  #hasJumpedToMatch = false;
  #searchGeneration = 0;
  #refreshGeneration = 0;

  constructor(target?: HTMLElement, view: View = DEFAULT_VIEW) {
    super(target);
    this.#view = view;
    this.#queryStringExpandedSetting =
        Common.Settings.Settings.instance().createSetting('request-info-query-string-category-expanded', true);
    this.#formDataExpandedSetting =
        Common.Settings.Settings.instance().createSetting('request-info-form-data-category-expanded', true);
    this.#requestPayloadExpandedSetting =
        Common.Settings.Settings.instance().createSetting('request-info-request-payload-category-expanded', true);
  }

  set request(request: SDK.NetworkRequest.NetworkRequest) {
    if (this.#request) {
      this.#request.removeEventListener(SDK.NetworkRequest.Events.REQUEST_HEADERS_CHANGED, this.#refreshFormData, this);
    }
    this.#request = request;
    this.#autoExpandCanceled = true;
    this.onSearchCanceled();

    this.#decodeQueryParameters = true;
    this.#decodeFormParameters = true;
    const contentType = request.requestContentType();
    if (contentType) {
      this.#decodeFormParameters = Boolean(contentType.match(/^application\/x-www-form-urlencoded\s*(;.*)?$/i));
    }

    if (this.isShowing()) {
      this.#request?.addEventListener(SDK.NetworkRequest.Events.REQUEST_HEADERS_CHANGED, this.#refreshFormData, this);
    }

    this.requestUpdate();
    this.#refreshFormData();
  }

  get request(): SDK.NetworkRequest.NetworkRequest|undefined {
    return this.#request;
  }

  get refreshFormDataPromiseForTest(): Promise<void> {
    return this.#refreshFormDataPromiseForTest;
  }

  override wasShown(): void {
    super.wasShown();
    this.request?.addEventListener(SDK.NetworkRequest.Events.REQUEST_HEADERS_CHANGED, this.#refreshFormData, this);

    this.#refreshFormData();
  }

  override willHide(): void {
    super.willHide();
    this.request?.removeEventListener(SDK.NetworkRequest.Events.REQUEST_HEADERS_CHANGED, this.#refreshFormData, this);
  }

  override performUpdate(): void {
    if (!this.request) {
      return;
    }

    const input: ViewInput = {
      queryString: this.request.queryString(),
      queryParameters: this.request.queryParameters,
      formData: this.#formData,
      formParameters: this.#formParameters,
      decodeQueryParameters: this.#decodeQueryParameters,
      setDecodeQueryParameters: (value: boolean): void => {
        this.#decodeQueryParameters = value;
        this.requestUpdate();
      },
      decodeFormParameters: this.#decodeFormParameters,
      setDecodeFormParameters: (value: boolean): void => {
        this.#decodeFormParameters = value;
        this.requestUpdate();
      },
      viewQueryParamSource: this.#viewQueryParamSource,
      setViewQueryParamSource: (value: boolean): void => {
        this.#viewQueryParamSource = value;
        this.requestUpdate();
      },
      viewFormParamSource: this.#viewFormParamSource,
      setViewFormParamSource: (value: boolean): void => {
        this.#viewFormParamSource = value;
        this.requestUpdate();
      },
      viewJSONPayloadSource: this.#viewJSONPayloadSource,
      setViewJSONPayloadSource: (value: boolean): void => {
        this.#viewJSONPayloadSource = value;
        if (value) {
          this.onSearchCanceled();
        }
        this.requestUpdate();
      },
      queryStringExpanded: this.#queryStringExpandedSetting.get(),
      setQueryStringExpanded: (value: boolean): void => {
        this.#queryStringExpandedSetting.set(value);
        this.requestUpdate();
      },
      formDataExpanded: this.#formDataExpandedSetting.get(),
      setFormDataExpanded: (value: boolean): void => {
        this.#formDataExpandedSetting.set(value);
        this.requestUpdate();
      },
      requestPayloadExpanded: this.#requestPayloadExpandedSetting.get(),
      setRequestPayloadExpanded: (value: boolean): void => {
        this.#requestPayloadExpandedSetting.set(value);
        this.requestUpdate();
      },
      copyValue: (value: string): void => {
        Host.userMetrics.actionTaken(Host.UserMetrics.Action.NetworkPanelCopyValue);
        Host.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(value);
      },
      objectTree: this.#objectTree,
      onPayloadContextMenu: (contextMenu: UI.ContextMenu.ContextMenu): void => {
        if (!this.#objectTree) {
          return;
        }
        const objectTree = this.#objectTree;
        ObjectUI.ObjectPropertiesSection.populateObjectTreeContextMenu(
            contextMenu,
            objectTree,
            {
              expandRecursively: async () => {
                await objectTree.expandRecursively(ObjectUI.ObjectPropertiesSection.EXPANDABLE_MAX_DEPTH);
                this.requestUpdate();
              },
              collapseChildren: () => {
                this.#autoExpandCanceled = true;
                objectTree.collapseRecursively();
                this.requestUpdate();
              },
              sortPropertiesAlphabetically: () => {
                objectTree.sortPropertiesAlphabetically = !objectTree.sortPropertiesAlphabetically;
                this.requestUpdate();
              },
              onShowAllToggled: () => {
                objectTree.includeNullOrUndefinedValues = !objectTree.includeNullOrUndefinedValues;
                this.requestUpdate();
              },
            },
        );
      },
      onPayloadToggle: (expanded: boolean, recursively = false): void => {
        if (!this.#objectTree) {
          return;
        }
        if (!expanded) {
          this.#autoExpandCanceled = true;
        }
        if (expanded && recursively) {
          void this.#objectTree.expandRecursively();
          return;
        }
        this.#objectTree.expanded = expanded;
      },
      binaryPayloadContentData: this.#binaryPayloadContentData,
      requestUrl: this.request?.url() ?? Platform.DevToolsPath.EmptyUrlString,
      searchProvider: this.#hasSearchableJsonPayload() ? this : null,
      searchTarget: this.#hasSearchableJsonPayload() ? this : null,
      onOpenSearch: () => {
        this.#searchableView?.showSearchField();
      },
    };
    this.#view(input, undefined, this.element);
  }

  #hasSearchableJsonPayload(): boolean {
    return Boolean(this.#objectTree && !this.#viewJSONPayloadSource);
  }

  setSearchableView(view: UI.SearchableView.SearchResultsListener|null): void {
    this.#searchableView = view instanceof UI.SearchableView.SearchableView ? view : null;
  }

  #jumpToMatch(): void {
    this.#hasJumpedToMatch = true;
    if (this.#searchableView) {
      this.#search.updateSearchableView(this.#searchableView);
    }
    const currentMatch = this.#search.currentMatch();
    if (currentMatch) {
      this.#requestPayloadExpandedSetting.set(true);
      ObjectUI.ObjectPropertiesSection.revealObjectTreeNode(currentMatch.node);
      this.requestUpdate();
    }
  }

  onSearchCanceled(): void {
    this.#searchGeneration++;
    this.#hasJumpedToMatch = false;
    this.#search.reset();
    if (this.#searchableView) {
      this.#search.updateSearchableView(this.#searchableView);
    }
  }

  async performSearch(searchConfig: UI.SearchableView.SearchConfig, shouldJump: boolean,
                      jumpBackwards?: boolean): Promise<void> {
    this.#autoExpandCanceled = true;
    this.onSearchCanceled();
    const generation = this.#searchGeneration;
    const tree = this.#objectTree;
    if (!tree || this.#viewJSONPayloadSource) {
      return;
    }

    const completed = await ObjectUI.ObjectPropertiesSection.searchObjectTree(tree, this.#search, searchConfig, {
      jumpBackwards,
      isCanceled: () =>
          this.#objectTree !== tree || this.#searchGeneration !== generation || this.#viewJSONPayloadSource,
    });
    if (!completed) {
      return;
    }

    if (shouldJump) {
      this.#jumpToMatch();
    } else if (this.#searchableView) {
      this.#search.updateSearchableView(this.#searchableView);
      this.#searchableView.updateCurrentMatchIndex(-1);
    }
  }

  jumpToNextSearchResult(): void {
    if (!this.#search.currentMatch()) {
      return;
    }
    if (this.#hasJumpedToMatch) {
      this.#search.next();
    }
    this.#jumpToMatch();
  }

  jumpToPreviousSearchResult(): void {
    if (!this.#search.currentMatch()) {
      return;
    }
    this.#search.prev();
    this.#jumpToMatch();
  }

  supportsMatchCounts(): boolean {
    return true;
  }

  supportsCaseSensitiveSearch(): boolean {
    return true;
  }

  supportsWholeWordSearch(): boolean {
    return true;
  }

  supportsRegexSearch(): boolean {
    return true;
  }

  #refreshFormData(): void {
    this.#refreshFormDataPromiseForTest = this.#doRefreshFormData();
  }

  async #doRefreshFormData(): Promise<void> {
    const generation = ++this.#refreshGeneration;
    const request = this.#request;
    const formData = await request?.requestFormData() ?? undefined;
    if (this.#refreshGeneration !== generation) {
      return;
    }
    const formParameters = formData ? (await request?.formParameters() ?? undefined) : undefined;
    if (this.#refreshGeneration !== generation) {
      return;
    }
    this.#formData = formData;
    this.#formParameters = formParameters;

    if (this.#objectTree && this.#objectTreeRequest === request && this.#objectTreeFormData === formData &&
        !this.#formParameters) {
      this.requestUpdate();
      return;
    }

    if (this.#objectTree) {
      this.#objectTree.removeEventListener(ObjectUI.ObjectPropertiesSection.ObjectTreeNodeBase.Events.CHILDREN_CHANGED,
                                           this.requestUpdate, this);
      this.#objectTree.removeEventListener(ObjectUI.ObjectPropertiesSection.ObjectTreeNodeBase.Events.EXPANDED_CHANGED,
                                           this.requestUpdate, this);
      this.#objectTree = null;
      this.#objectTreeRequest = undefined;
      this.#objectTreeFormData = undefined;
      this.onSearchCanceled();
    }
    if (this.#formData && !this.#formParameters) {
      try {
        const parsedFormData = JSON.parse(this.#formData);
        const object = new SDK.RemoteObject.LocalJSONObject(parsedFormData);
        const objectTree = new ObjectUI.ObjectPropertiesSection.ObjectTree(object, {
          readOnly: true,
          propertiesMode: ObjectUI.ObjectPropertiesSection.ObjectPropertiesMode.OWN_AND_INTERNAL_AND_INHERITED,
          search: this.#search,
        });
        this.#objectTree = objectTree;
        this.#autoExpandCanceled = false;
        objectTree.expanded = true;
        objectTree.addEventListener(ObjectUI.ObjectPropertiesSection.ObjectTreeNodeBase.Events.CHILDREN_CHANGED,
                                    this.requestUpdate, this);
        objectTree.addEventListener(ObjectUI.ObjectPropertiesSection.ObjectTreeNodeBase.Events.EXPANDED_CHANGED,
                                    this.requestUpdate, this);
        await ObjectUI.ObjectPropertiesSection.autoExpandObjectTree(objectTree, {
          isCanceled: () => this.#objectTree !== objectTree || this.#autoExpandCanceled,
        });
        if (this.#refreshGeneration !== generation) {
          return;
        }
        this.#objectTreeRequest = request;
        this.#objectTreeFormData = formData;
      } catch {
      }
    }

    // Fetch raw binary content data for the request body when the backend
    // returns base64-encoded data. This enables the binary viewer (hex,
    // base64, utf-8) in the Payload tab for compressed/binary bodies.
    this.#binaryPayloadContentData = null;
    if (request && !this.#formParameters) {
      const contentData = await request.requestFormDataContentData();
      if (this.#refreshGeneration !== generation) {
        return;
      }
      if (!TextUtils.ContentData.ContentData.isError(contentData) && !contentData.isTextContent &&
          contentData.createdFromBase64) {
        this.#binaryPayloadContentData = contentData;
      }
    }

    this.requestUpdate();
    this.#searchableView?.refreshSearch();
  }

  static decodeParameter(value: string, decodeParameters: boolean): {value: string, errorDecoding: boolean} {
    if (!decodeParameters) {
      return {value, errorDecoding: false};
    }
    value = value.replace(/\+/g, ' ');
    if (value.indexOf('%') >= 0) {
      try {
        return {value: decodeURIComponent(value), errorDecoding: false};
      } catch {
        return {value, errorDecoding: true};
      }
    }
    return {value, errorDecoding: false};
  }

  static formatParameter(value: string, className: string, decodeParameters: boolean): LitTemplate {
    const {value: decoded, errorDecoding} = RequestPayloadView.decodeParameter(value, decodeParameters);
    const classes = classMap({[className]: !!className, 'empty-value': decoded === ''});
    return html`<div class=${classes}>
      ${
        errorDecoding ? html`<span class=payload-decode-error>${i18nString(UIStrings.unableToDecodeValue)}</span>` :
                        decoded}
    </div>`;
  }
}

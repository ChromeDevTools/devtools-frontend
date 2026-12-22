// Copyright 2021 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

/*
 * Copyright (C) 2007, 2008 Apple Inc.  All rights reserved.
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

import '../../../kit/kit.js';

import * as Common from '../../../../core/common/common.js';
import * as Host from '../../../../core/host/host.js';
import * as i18n from '../../../../core/i18n/i18n.js';
import * as Platform from '../../../../core/platform/platform.js';
import * as SDK from '../../../../core/sdk/sdk.js';
import * as TextUtils from '../../../../core/text_utils/text_utils.js';
import * as Workspace from '../../../../models/workspace/workspace.js';
import {html, nothing, render, type TemplateResult} from '../../../lit/lit.js';
import * as VisualLogging from '../../../visual_logging/visual_logging.js';
import * as UI from '../../legacy.js';
import * as Components from '../utils/utils.js';

import imageViewStyles from './imageView.css.js';

const UIStrings = {
  /**
   * @description Title of the image view tab in the Sources panel.
   */
  image: 'Image',
  /**
   * @description Drop target message shown when dragging a file into the image view of the Sources panel.
   */
  dropImageFileHere: 'Drop image file here',
  /**
   * @description Alt text for the image preview in the image view of the Sources panel.
   * @example {https://example.com} PH1
   */
  imageFromS: 'Image from {PH1}',
  /**
   * @description Dimensions label in the toolbar of the image view showing width and height in pixels.
   * @example {200} PH1
   * @example {100} PH2
   */
  dD: '{PH1} × {PH2}',
  /**
   * @description Context menu item in the image view of the Sources panel to copy the image URL.
   */
  copyImageUrl: 'Copy image URL',
  /**
   * @description Context menu item in the image view of the Sources panel to copy the image as a data URI.
   */
  copyImageAsDataUri: 'Copy image as data URI',
  /**
   * @description Context menu item in the image view of the Sources panel to open the image in a new tab.
   */
  openImageInNewTab: 'Open image in new tab',
  /**
   * @description Context menu item in the image view of the Sources panel to save the image.
   */
  saveImageAs: 'Save image as…',
  /**
   * @description Default file name used when saving an image with a data URI.
   */
  download: 'download',
  /**
   * @description Link text shown in the image view of the Sources panel when an image is too large to display.
   */
  thisImageIsTooBig: 'This image is too big to display in DevTools. Click here to open it in a new tab.',
} as const;
const str_ = i18n.i18n.registerUIStrings('ui/legacy/components/source_frame/ImageView.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);

export interface ViewInput {
  url: Platform.DevToolsPath.UrlString;
  imageSrc: string|null;
  isUnavailable: boolean;
  showToolbar: boolean;
  size: string;
  dimensions: string;
  aspectRatio: string;
  mimeType: string;
  onImageLoad: (event: Event) => void;
  onImageError: (event: Event) => void;
  onContextMenu: (event: Event) => void;
  canDrop: boolean;
  onDrop: (dataTransfer: DataTransfer) => void;
}

export type View = (input: ViewInput, output: undefined, target: HTMLElement) => void;

// clang-format off
export const DEFAULT_VIEW: View = (input, _output, target) => {
  render(html`
    <style>${imageViewStyles}</style>
    <devtools-drop-target
        .transferTypes=${[UI.DropTarget.Type.ImageFile, UI.DropTarget.Type.URI]}
        message=${i18nString(UIStrings.dropImageFileHere)}
        ?disabled=${!input.canDrop}
        @droptargetdrop=${(e: CustomEvent<DataTransfer>) => input.onDrop(e.detail)}>
      <div class="image">
        ${input.imageSrc ? html`
          <img
            class="resource-image-view"
            src=${input.imageSrc}
            alt=${i18nString(UIStrings.imageFromS, {PH1: input.url})}
            @load=${input.onImageLoad}
            @error=${input.onImageError}
            @contextmenu=${{handleEvent: input.onContextMenu, capture: true}}
          >` : html`
          <img
            class="resource-image-view"
            alt=${i18nString(UIStrings.imageFromS, {PH1: input.url})}
            hidden
          >`}
        <devtools-link
          class="resource-image-unavailable ${
            // Do not offer an external link for privileged URLs (e.g. from an imported HAR).
            input.isUnavailable && !Common.ParsedURL.isPrivilegedScheme(input.url) ? '' : 'hidden'}"
          href=${input.url}
        >
          <devtools-icon name="open-externally"></devtools-icon>
          ${i18nString(UIStrings.thisImageIsTooBig)}
        </devtools-link>
      </div>
      ${input.showToolbar ? html`
        <devtools-toolbar>
          <div class="toolbar-text">${input.size}</div>
          <div class="toolbar-divider"></div>
          <div class="toolbar-text">${input.dimensions}</div>
          <div class="toolbar-divider"></div>
          <div class="toolbar-text">${input.aspectRatio}</div>
          <div class="toolbar-divider"></div>
          <div class="toolbar-text">${input.mimeType}</div>
        </devtools-toolbar>
      ` : nothing}
    </devtools-drop-target>
  `, target, {
    container: {
      classes: ['image-view'],
      attributes: {
        tabindex: '-1', jslog: `${VisualLogging.pane('image-view')}`,
      },
    },
  });
};
// clang-format on

export const enum Events {
  TOOLBAR_ITEMS_CHANGED = 'ToolbarItemsChanged',
}

export interface EventTypes {
  [Events.TOOLBAR_ITEMS_CHANGED]: void;
}

const ImageViewBase: Common.ObjectWrapper.EventMixin<EventTypes, typeof UI.View.SimpleView> =
    Common.ObjectWrapper.eventMixin(
        UI.View.SimpleView,
    );

export class ImageView extends ImageViewBase {
  #url: Platform.DevToolsPath.UrlString;
  #parsedURL: Common.ParsedURL.ParsedURL;

  readonly #contentProvider: TextUtils.ContentProvider.ContentProvider;
  #uiSourceCode: Workspace.UISourceCode.UISourceCode|null;
  #size = '';
  #dimensions = '';
  #aspectRatio = '';
  readonly #mimeType: string;
  #cachedContent?: TextUtils.ContentData.ContentData;
  readonly #view: View;
  #imageSrc: string|null = null;
  #isUnavailable = false;
  #showToolbar = false;
  #loadPromise?: Promise<void>;
  #loadResolve?: () => void;

  constructor(mimeType: string, contentProvider: TextUtils.ContentProvider.ContentProvider, element?: HTMLElement,
              view: View = DEFAULT_VIEW) {
    super(element, {
      title: i18nString(UIStrings.image),
      viewId: 'image',
    });
    this.#view = view;
    this.#url = contentProvider.contentURL();
    this.#parsedURL = new Common.ParsedURL.ParsedURL(this.#url);
    this.#contentProvider = contentProvider;
    this.#uiSourceCode = contentProvider instanceof Workspace.UISourceCode.UISourceCode ? contentProvider : null;
    this.#mimeType = mimeType;
    this.performUpdate();
  }

  get showToolbar(): boolean {
    return this.#showToolbar;
  }

  set showToolbar(showToolbar: boolean) {
    if (this.#showToolbar === showToolbar) {
      return;
    }
    this.#showToolbar = showToolbar;
    this.requestUpdate();
  }

  override performUpdate(): void {
    this.#view(
        {
          url: this.#url,
          imageSrc: this.#imageSrc,
          isUnavailable: this.#isUnavailable,
          showToolbar: this.#showToolbar,
          size: this.#size,
          dimensions: this.#dimensions,
          aspectRatio: this.#aspectRatio,
          mimeType: this.#mimeType,
          onImageLoad: this.#onImageLoad,
          onImageError: this.#onImageError,
          onContextMenu: this.#contextMenu.bind(this),
          canDrop: Boolean(this.#uiSourceCode),
          onDrop: this.#handleDrop.bind(this),
        },
        undefined,
        this.contentElement,
    );
  }

  #onImageLoad = (event: Event): void => {
    const img = event.target as HTMLImageElement;
    this.#dimensions = i18nString(UIStrings.dD, {PH1: img.naturalWidth, PH2: img.naturalHeight});
    this.#aspectRatio = Platform.NumberUtilities.aspectRatio(img.naturalWidth, img.naturalHeight);
    if (this.#showToolbar) {
      this.requestUpdate();
    }
    this.#loadResolve?.();
    this.#loadResolve = undefined;
    this.#loadPromise = undefined;
  };

  #onImageError = (): void => {
    this.#dimensions = '';
    this.#aspectRatio = '';
    if (this.#showToolbar) {
      this.requestUpdate();
    }
    this.#loadResolve?.();
    this.#loadResolve = undefined;
    this.#loadPromise = undefined;
  };

  override async toolbarItems(): Promise<TemplateResult> {
    await this.#updateContentIfNeeded();
    return html`
      <div class="toolbar-text">${this.#size}</div>
      <div class="toolbar-divider"></div>
      <div class="toolbar-text">${this.#dimensions}</div>
      <div class="toolbar-divider"></div>
      <div class="toolbar-text">${this.#aspectRatio}</div>
      <div class="toolbar-divider"></div>
      <div class="toolbar-text">${this.#mimeType}</div>
    `;
  }

  override wasShown(): void {
    super.wasShown();
    this.#uiSourceCode?.addEventListener(Workspace.UISourceCode.Events.WorkingCopyCommitted, this.#workingCopyCommitted,
                                         this);
    this.requestUpdate();
    void this.#updateContentIfNeeded();
  }

  override willHide(): void {
    super.willHide();
    this.#uiSourceCode?.removeEventListener(Workspace.UISourceCode.Events.WorkingCopyCommitted,
                                            this.#workingCopyCommitted, this);
  }

  override disposeView(): void {
    if (this.#uiSourceCode) {
      this.#uiSourceCode.removeEventListener(Workspace.UISourceCode.Events.WorkingCopyCommitted,
                                             this.#workingCopyCommitted, this);
    }
  }

  #workingCopyCommitted(): void {
    void this.#updateContentIfNeeded(true);
  }

  async #updateContentIfNeeded(notifyToolbarItemsChanged = false): Promise<void> {
    const content = await this.#contentProvider.requestContentData();
    if (TextUtils.ContentData.ContentData.isError(content) || this.#cachedContent?.contentEqualTo(content)) {
      await this.#loadPromise;
      return;
    }

    const shouldNotify = notifyToolbarItemsChanged || Boolean(this.#cachedContent);
    this.#cachedContent = content;
    this.#loadResolve?.();
    this.#loadResolve = undefined;
    this.#loadPromise = undefined;
    const imageSrc = content.asImagePreviewUrl();
    if (imageSrc === null) {
      this.#isUnavailable = true;
      this.#imageSrc = null;
      this.#size = '';
      this.#dimensions = '';
      this.#aspectRatio = '';
      this.performUpdate();
      if (shouldNotify) {
        this.dispatchEventToListeners(Events.TOOLBAR_ITEMS_CHANGED);
      }
      return;
    }
    this.#isUnavailable = false;
    this.#loadPromise = new Promise<void>(resolve => {
      this.#loadResolve = resolve;
    });
    this.#imageSrc = imageSrc;
    const size = content.isTextContent ? content.text.length : Platform.StringUtilities.base64ToSize(content.base64);
    this.#size = i18n.ByteUtilities.bytesToString(size);
    this.performUpdate();
    await this.#loadPromise;
    if (shouldNotify && this.#cachedContent === content) {
      this.dispatchEventToListeners(Events.TOOLBAR_ITEMS_CHANGED);
    }
  }

  #contextMenu(event: Event): void {
    const contextMenu = new UI.ContextMenu.ContextMenu(event);
    const parsedSrc = new Common.ParsedURL.ParsedURL(this.#imageSrc ?? '');
    if (!this.#parsedURL.isDataURL()) {
      contextMenu.clipboardSection().appendItem(i18nString(UIStrings.copyImageUrl), this.#copyImageURL.bind(this), {
        jslogContext: 'image-view.copy-image-url',
      });
    }
    if (parsedSrc.isDataURL()) {
      contextMenu.clipboardSection().appendItem(i18nString(UIStrings.copyImageAsDataUri),
                                                this.#copyImageAsDataURL.bind(this), {
                                                  jslogContext: 'image-view.copy-image-as-data-url',
                                                });
    }

    if (!Common.ParsedURL.isPrivilegedScheme(this.#url)) {
      contextMenu.clipboardSection().appendItem(i18nString(UIStrings.openImageInNewTab), this.#openInNewTab.bind(this),
                                                {
                                                  jslogContext: 'image-view.open-in-new-tab',
                                                });
    }
    contextMenu.clipboardSection().appendItem(i18nString(UIStrings.saveImageAs), this.#saveImage.bind(this), {
      jslogContext: 'image-view.save-image',
    });

    void contextMenu.show();
  }

  #copyImageAsDataURL(): void {
    Host.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(this.#imageSrc ?? '');
  }

  #copyImageURL(): void {
    Host.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(this.#url);
  }

  async #saveImage(): Promise<void> {
    if (!this.#cachedContent) {
      return;
    }

    let suggestedName = '';
    if (this.#parsedURL.isDataURL()) {
      suggestedName = i18nString(UIStrings.download);
      const {type, subtype} = this.#parsedURL.extractDataUrlMimeType();
      if (type === 'image' && subtype) {
        suggestedName += '.' + subtype;
      }
    } else {
      suggestedName = decodeURIComponent(this.#parsedURL.displayName);
    }

    const blob = this.#cachedContent.asBlob();
    if (!blob) {
      return;
    }
    try {
      const handle = await window.showSaveFilePicker({suggestedName});
      const writable = await handle.createWritable();
      await writable.write(blob);
      await writable.close();
    } catch (error) {
      // If the user aborts the action no need to report it, otherwise do.
      if (error.name === 'AbortError') {
        return;
      }
      throw error;
    }
  }

  #openInNewTab(): void {
    if (Common.ParsedURL.isPrivilegedScheme(this.#url)) {
      return;
    }
    Host.InspectorFrontendHost.InspectorFrontendHostInstance.openInNewTab(this.#url, this.#initiatorId());
  }

  /**
   * The frame or worker that the image belongs to, which the browser attributes opening it in a new tab to; see
   * {@link Components.Linkifier.openInNewTabInitiatorId}.
   */
  #initiatorId(): Components.Linkifier.OpenInNewTabInitiatorId|undefined {
    const contentProvider = this.#contentProvider;
    if (contentProvider instanceof SDK.NetworkRequest.NetworkRequest ||
        contentProvider instanceof SDK.Resource.Resource ||
        contentProvider instanceof Workspace.UISourceCode.UISourceCode) {
      return Components.Linkifier.openInNewTabInitiatorId(contentProvider);
    }
    return undefined;
  }

  async #handleDrop(dataTransfer: DataTransfer): Promise<void> {
    const items = dataTransfer.items;
    if (!items.length || items[0].kind !== 'file') {
      return;
    }

    const file = items[0].getAsFile();
    if (!file) {
      return;
    }
    const encoded = !file.name.endsWith('.svg');
    const fileCallback = (file: Blob): void => {
      const reader = new FileReader();
      reader.onloadend = () => {
        let result;
        try {
          result = (reader.result as string | null);
        } catch (e) {
          result = null;
          console.error('Can\'t read file: ' + e);
        }
        if (typeof result !== 'string' || !this.#uiSourceCode) {
          return;
        }
        this.#uiSourceCode.setContent(encoded ? btoa(result) : result, encoded);
      };
      if (encoded) {
        reader.readAsBinaryString(file);
      } else {
        reader.readAsText(file);
      }
    };
    fileCallback(file);
  }
}

// Copyright 2014 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import type * as Common from '../../core/common/common.js';
import type * as SDK from '../../core/sdk/sdk.js';
import * as ComputedStyle from '../../models/computed_style/computed_style.js';
import * as UI from '../../ui/legacy/legacy.js';

export class ElementsSidebarPane<ContentTypeT extends HTMLElement|DocumentFragment = HTMLElement> extends
    UI.Widget.VBox<ContentTypeT> {
  protected computedStyleModelInternal: ComputedStyle.ComputedStyleModel.ComputedStyleModel;
  #wasHidden = false;
  #lastKnownNode: SDK.DOMModel.DOMNode|null = null;
  constructor(computedStyleModel: ComputedStyle.ComputedStyleModel.ComputedStyleModel,
              options: UI.Widget.WidgetOptions<ContentTypeT>, element?: HTMLElement) {
    super(element, options);
    this.computedStyleModelInternal = computedStyleModel;
    this.#lastKnownNode = computedStyleModel.node;
  }

  set sharedModel(model: ComputedStyle.ComputedStyleModel.ComputedStyleModel) {
    if (model === this.computedStyleModelInternal) {
      return;
    }
    if (this.isShowing()) {
      this.#detachModelListeners(this.computedStyleModelInternal);
    }
    this.computedStyleModelInternal = model;
    this.#lastKnownNode = model.node;
    if (this.isShowing()) {
      this.#attachModelListeners(model);
    }
    this.requestUpdate();
  }

  override wasShown(): void {
    super.wasShown();
    this.#attachModelListeners(this.computedStyleModelInternal);
    const nodeChanged = this.#lastKnownNode !== this.computedStyleModelInternal.node;
    this.#lastKnownNode = this.computedStyleModelInternal.node;
    if (this.#wasHidden || nodeChanged) {
      this.#wasHidden = false;
      this.requestUpdate();
    }
  }

  override willHide(): void {
    super.willHide();
    this.#wasHidden = true;
    this.#lastKnownNode = this.computedStyleModelInternal.node;
    this.#detachModelListeners(this.computedStyleModelInternal);
  }

  #attachModelListeners(model: ComputedStyle.ComputedStyleModel.ComputedStyleModel): void {
    model.addEventListener(ComputedStyle.ComputedStyleModel.Events.CSS_MODEL_CHANGED, this.onCSSModelChanged, this);
    model.addEventListener(ComputedStyle.ComputedStyleModel.Events.COMPUTED_STYLE_CHANGED, this.onComputedStyleChanged,
                           this);
  }

  #detachModelListeners(model: ComputedStyle.ComputedStyleModel.ComputedStyleModel): void {
    model.removeEventListener(ComputedStyle.ComputedStyleModel.Events.CSS_MODEL_CHANGED, this.onCSSModelChanged, this);
    model.removeEventListener(ComputedStyle.ComputedStyleModel.Events.COMPUTED_STYLE_CHANGED,
                              this.onComputedStyleChanged, this);
  }

  node(): SDK.DOMModel.DOMNode|null {
    return this.computedStyleModelInternal.node;
  }

  cssModel(): SDK.CSSModel.CSSModel|null {
    return this.computedStyleModelInternal.cssModel();
  }

  computedStyleModel(): ComputedStyle.ComputedStyleModel.ComputedStyleModel {
    return this.computedStyleModelInternal;
  }

  override async performUpdate(): Promise<void> {
    return;
  }

  onCSSModelChanged(
      _event: Common.EventTarget.EventTargetEvent<ComputedStyle.ComputedStyleModel.CSSModelChangedEvent|null>): void {
  }

  onComputedStyleChanged(): void {
  }
}

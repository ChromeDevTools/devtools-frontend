// Copyright 2014 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import * as ComputedStyle from '../../models/computed_style/computed_style.js';
import * as UI from '../../ui/legacy/legacy.js';
export class ElementsSidebarPane extends UI.Widget.VBox {
    computedStyleModelInternal;
    #wasHidden = false;
    #lastKnownNode = null;
    constructor(computedStyleModel, options, element) {
        super(element, options);
        this.computedStyleModelInternal = computedStyleModel;
        this.#lastKnownNode = computedStyleModel.node;
    }
    set sharedModel(model) {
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
    wasShown() {
        super.wasShown();
        this.#attachModelListeners(this.computedStyleModelInternal);
        const nodeChanged = this.#lastKnownNode !== this.computedStyleModelInternal.node;
        this.#lastKnownNode = this.computedStyleModelInternal.node;
        if (this.#wasHidden || nodeChanged) {
            this.#wasHidden = false;
            this.requestUpdate();
        }
    }
    willHide() {
        super.willHide();
        this.#wasHidden = true;
        this.#lastKnownNode = this.computedStyleModelInternal.node;
        this.#detachModelListeners(this.computedStyleModelInternal);
    }
    #attachModelListeners(model) {
        model.addEventListener("CSSModelChanged" /* ComputedStyle.ComputedStyleModel.Events.CSS_MODEL_CHANGED */, this.onCSSModelChanged, this);
        model.addEventListener("ComputedStyleChanged" /* ComputedStyle.ComputedStyleModel.Events.COMPUTED_STYLE_CHANGED */, this.onComputedStyleChanged, this);
    }
    #detachModelListeners(model) {
        model.removeEventListener("CSSModelChanged" /* ComputedStyle.ComputedStyleModel.Events.CSS_MODEL_CHANGED */, this.onCSSModelChanged, this);
        model.removeEventListener("ComputedStyleChanged" /* ComputedStyle.ComputedStyleModel.Events.COMPUTED_STYLE_CHANGED */, this.onComputedStyleChanged, this);
    }
    node() {
        return this.computedStyleModelInternal.node;
    }
    cssModel() {
        return this.computedStyleModelInternal.cssModel();
    }
    computedStyleModel() {
        return this.computedStyleModelInternal;
    }
    async performUpdate() {
        return;
    }
    onCSSModelChanged(_event) {
    }
    onComputedStyleChanged() {
    }
}
//# sourceMappingURL=ElementsSidebarPane.js.map
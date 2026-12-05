// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import { ExpandableSection } from '../kit/kit.js';
import * as ARIAUtils from './ARIAUtils.js';
import { VBox } from './Widget.js';
export class StackedPane extends VBox {
    // Blink test(s) rely on this
    expandableContainers = new Map();
    #viewStates = new WeakMap();
    #createToolbar;
    #setWidgetForView;
    #onViewVisibilityChanged;
    constructor(createToolbar, setWidgetForView, onViewVisibilityChanged) {
        super();
        this.#createToolbar = createToolbar;
        this.#setWidgetForView = setWidgetForView;
        this.#onViewVisibilityChanged = onViewVisibilityChanged;
        ARIAUtils.markAsTree(this.element);
    }
    appendView(view, insertBefore) {
        if (this.expandableContainers.has(view.viewId())) {
            return;
        }
        const section = new ExpandableSection();
        section.heading = view.title();
        section.jslogContext = view.viewId();
        section.addEventListener('toggle', () => this.#onOpenChanged(section));
        section.addEventListener('focuscontent', () => this.#viewStates.get(section)?.widget?.focus());
        this.#viewStates.set(section, { view });
        const beforeElement = insertBefore ? this.expandableContainers.get(insertBefore.viewId()) ?? null : null;
        this.contentElement.insertBefore(section, beforeElement);
        this.expandableContainers.set(view.viewId(), section);
    }
    wasShown() {
        super.wasShown();
        for (const [viewId, section] of this.expandableContainers) {
            if (section.open) {
                this.#onViewVisibilityChanged?.(viewId, true);
            }
        }
    }
    willHide() {
        super.willHide();
        for (const [viewId, section] of this.expandableContainers) {
            if (section.open) {
                this.#onViewVisibilityChanged?.(viewId, false);
            }
        }
    }
    removeView(view) {
        const section = this.expandableContainers.get(view.viewId());
        if (section) {
            this.#viewStates.get(section)?.widget?.detach();
            section.remove();
            this.expandableContainers.delete(view.viewId());
        }
    }
    async expandView(view) {
        const section = this.expandableContainers.get(view.viewId());
        if (!section) {
            return;
        }
        if (section.open) {
            await this.#materialize(section);
            return;
        }
        section.open = true;
        await this.#onOpenChanged(section);
    }
    isViewExpanded(viewId) {
        return this.expandableContainers.get(viewId)?.open ?? false;
    }
    getContainerForView(view) {
        return this.expandableContainers.get(view.viewId());
    }
    #materialize(section) {
        const state = this.#viewStates.get(section);
        if (!state) {
            return Promise.resolve();
        }
        if (!state.materializePromise) {
            const toolbarPromise = state.view.toolbarItems().then(toolbarItems => {
                const toolbarElement = this.#createToolbar(toolbarItems);
                if (toolbarElement) {
                    toolbarElement.slot = 'actions';
                    section.appendChild(toolbarElement);
                }
            });
            const widgetPromise = state.view.widget().then(widget => {
                state.widget = widget;
                this.#setWidgetForView(state.view, widget);
            });
            state.materializePromise = Promise.all([toolbarPromise, widgetPromise]).then(() => { });
        }
        return state.materializePromise;
    }
    /** Shows or detaches the widget of the view after `section.open` changed. */
    async #onOpenChanged(section) {
        const state = this.#viewStates.get(section);
        if (!state) {
            return;
        }
        const open = section.open;
        this.#onViewVisibilityChanged?.(state.view.viewId(), open);
        await this.#materialize(section);
        // The view can be removed while the widget loads.
        if (!state.widget || this.expandableContainers.get(state.view.viewId()) !== section) {
            return;
        }
        if (!open) {
            state.widget.detach();
        }
        else if (section.open) {
            state.widget.show(section);
        }
    }
}
//# sourceMappingURL=StackedPane.js.map
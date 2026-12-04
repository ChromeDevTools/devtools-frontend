// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import type * as Lit from '../../ui/lit/lit.js';
import {ExpandableSection} from '../kit/kit.js';

import * as ARIAUtils from './ARIAUtils.js';
import type {View} from './View.js';
import {type AnyWidget, VBox} from './Widget.js';

type CreateToolbarFn = (toolbarItems: Lit.LitTemplate) => Element|null;
type SetWidgetForViewFn = (view: View, widget: AnyWidget) => void;

/** The lazy state of one view in the stack. */
interface ViewState {
  view: View;
  widget?: AnyWidget;
  materializePromise?: Promise<void>;
}

export class StackedPane extends VBox {
  // Blink test(s) rely on this
  readonly expandableContainers: Map<string, ExpandableSection> = new Map<string, ExpandableSection>();
  readonly #viewStates = new WeakMap<ExpandableSection, ViewState>();
  readonly #createToolbar: CreateToolbarFn;
  readonly #setWidgetForView: SetWidgetForViewFn;
  readonly #onViewVisibilityChanged?: (viewId: string, isExpanded: boolean) => void;

  constructor(
      createToolbar: CreateToolbarFn,
      setWidgetForView: SetWidgetForViewFn,
      onViewVisibilityChanged?: (viewId: string, isExpanded: boolean) => void,
  ) {
    super();
    this.#createToolbar = createToolbar;
    this.#setWidgetForView = setWidgetForView;
    this.#onViewVisibilityChanged = onViewVisibilityChanged;
    ARIAUtils.markAsTree(this.element);
  }

  appendView(view: View, insertBefore?: View|null): void {
    if (this.expandableContainers.has(view.viewId())) {
      return;
    }
    const section = new ExpandableSection();
    section.heading = view.title();
    section.jslogContext = view.viewId();
    section.addEventListener('toggle', () => this.#onOpenChanged(section));
    section.addEventListener('focuscontent', () => this.#viewStates.get(section)?.widget?.focus());
    this.#viewStates.set(section, {view});

    const beforeElement = insertBefore ? this.expandableContainers.get(insertBefore.viewId()) ?? null : null;
    this.contentElement.insertBefore(section, beforeElement);
    this.expandableContainers.set(view.viewId(), section);
  }

  override wasShown(): void {
    super.wasShown();
    for (const [viewId, section] of this.expandableContainers) {
      if (section.open) {
        this.#onViewVisibilityChanged?.(viewId, true);
      }
    }
  }

  override willHide(): void {
    super.willHide();
    for (const [viewId, section] of this.expandableContainers) {
      if (section.open) {
        this.#onViewVisibilityChanged?.(viewId, false);
      }
    }
  }

  removeView(view: View): void {
    const section = this.expandableContainers.get(view.viewId());
    if (section) {
      this.#viewStates.get(section)?.widget?.detach();
      section.remove();
      this.expandableContainers.delete(view.viewId());
    }
  }

  async expandView(view: View): Promise<void> {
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

  isViewExpanded(viewId: string): boolean {
    return this.expandableContainers.get(viewId)?.open ?? false;
  }

  getContainerForView(view: View): ExpandableSection|undefined {
    return this.expandableContainers.get(view.viewId());
  }

  #materialize(section: ExpandableSection): Promise<void> {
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
      state.materializePromise = Promise.all([toolbarPromise, widgetPromise]).then(() => {});
    }
    return state.materializePromise;
  }

  /** Shows or detaches the widget of the view after `section.open` changed. */
  async #onOpenChanged(section: ExpandableSection): Promise<void> {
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
    } else if (section.open) {
      state.widget.show(section);
    }
  }
}

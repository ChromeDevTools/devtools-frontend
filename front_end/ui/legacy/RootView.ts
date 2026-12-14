// Copyright 2014 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import type * as Foundation from '../../foundation/foundation.js';
import {html, render} from '../lit/lit.js';

import rootViewStyles from './rootView.css.js';
import {UniverseRequestEvent} from './UniverseRequestEvent.js';
import {VBox} from './Widget.js';
import {ZoomManager} from './ZoomManager.js';

export interface ViewInput {
  universe?: Foundation.Universe.Universe;
  marginRight?: number;
  marginBottom?: number;
}

export type View = (input: ViewInput, output: undefined, target: HTMLElement|ShadowRoot) => void;

export const DEFAULT_VIEW: View = (input, _output, target) => {
  const onUniverseRequest = (event: Event): void => {
    if (event instanceof UniverseRequestEvent) {
      event.universe = input.universe;
      event.stopPropagation();
    }
  };
  const style = input.marginRight !== undefined && input.marginBottom !== undefined ?
      `margin-right: ${input.marginRight}px; margin-bottom: ${input.marginBottom}px;` :
      undefined;
  // clang-format off
  render(html`
    <style>${rootViewStyles}</style>
    <slot></slot>`,
    target, {
      container: {
        classes: ['root-view'],
        attributes: {
          spellcheck: 'false',
          style,
        },
        listeners: {
          [UniverseRequestEvent.eventName]: onUniverseRequest,
        },
      },
    });
  // clang-format on
};

export class RootView extends VBox<ShadowRoot> {
  #window?: (Window&typeof globalThis)|null;
  readonly #onWindowResize = (): void => this.doResize();
  #universe?: Foundation.Universe.Universe;
  #marginRight?: number;
  #marginBottom?: number;
  readonly #view: View;

  constructor(universe: Foundation.Universe.Universe, view?: View);
  constructor(element?: HTMLElement, universe?: Foundation.Universe.Universe, view?: View);
  constructor(element?: HTMLElement, view?: View);
  constructor(
      elementOrUniverse?: HTMLElement|Foundation.Universe.Universe,
      universeOrView?: Foundation.Universe.Universe|View,
      view: View = DEFAULT_VIEW,
  ) {
    const element = elementOrUniverse instanceof HTMLElement ? elementOrUniverse : undefined;
    super(element, {useShadowDom: 'pure'});
    if (elementOrUniverse && !(elementOrUniverse instanceof HTMLElement)) {
      this.#universe = elementOrUniverse;
    } else if (universeOrView && typeof universeOrView !== 'function') {
      this.#universe = universeOrView;
    }
    this.#view = typeof universeOrView === 'function' ? universeOrView : view;
    if (!this.element.parentElement) {
      this.markAsRoot();
    }
    // Render synchronously so `.root-view`, `<slot>`, and the `universerequest`
    // listener are ready before `attachToDocument()` / `wasShown()`.
    this.performUpdate();
  }

  get universe(): Foundation.Universe.Universe|undefined {
    return this.#universe;
  }

  set universe(universe: Foundation.Universe.Universe|undefined) {
    if (this.#universe === universe) {
      return;
    }
    this.#universe = universe;
    this.requestUpdate();
  }

  override performUpdate(): void {
    this.#view(
        {
          universe: this.#universe,
          marginRight: this.#marginRight,
          marginBottom: this.#marginBottom,
        },
        undefined,
        this.contentElement,
    );
  }

  attachToDocument(document: Document): void {
    this.#window?.removeEventListener('resize', this.#onWindowResize, false);
    this.#window = document.defaultView;
    this.#window?.addEventListener('resize', this.#onWindowResize, false);
    this.doResize();
    this.show(document.body);
  }

  override onDetach(): void {
    this.#window?.removeEventListener('resize', this.#onWindowResize, false);
    this.#window = null;
    super.onDetach();
  }

  override doResize(): void {
    if (this.#window) {
      const size = this.constraints().minimum;
      const zoom = ZoomManager.instance().zoomFactor();
      const marginRight = Math.min(0, this.#window.innerWidth - size.width / zoom) || 0;
      const marginBottom = Math.min(0, this.#window.innerHeight - size.height / zoom) || 0;
      if (this.#marginRight !== marginRight || this.#marginBottom !== marginBottom) {
        this.#marginRight = marginRight;
        this.#marginBottom = marginBottom;
        // Flush margin styles synchronously before `super.doResize()` so child widgets
        // measure the updated `.root-view` bounds immediately.
        this.performUpdate();
      }
    }
    super.doResize();
  }
}

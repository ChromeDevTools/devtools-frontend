// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
/* eslint-disable @devtools/no-lit-render-outside-of-view */
import '../icons/Icon.js';
import { Directives, html, render } from '../../lit/lit.js';
import * as VisualLogging from '../../visual_logging/visual_logging.js';
import expandableSectionStyles from './expandableSection.css.js';
const { classMap } = Directives;
/**
 * A section with a header that expands and collapses its content.
 *
 * ```
 * html`
 *   <devtools-expandable-section heading="Breakpoints" jslogcontext="breakpoints" open>
 *     <devtools-toolbar slot="actions">...</devtools-toolbar>
 *     <div>content</div>
 *   </devtools-expandable-section>
 * `;
 * ```
 *
 * The default slot holds the content of the section. The `"actions"` slot holds
 * content on the right side of the header.
 *
 * The header reacts to a click and to the Enter, Space, ArrowLeft and
 * ArrowRight keys. The element hides the default slot and the `"actions"` slot
 * while it is collapsed.
 *
 * @property heading - Reflects the `"heading"` attribute.
 * @property open - Reflects the `"open"` attribute.
 * @property jslogContext - Reflects the `"jslogcontext"` attribute.
 * @event toggle - The user expanded or collapsed the section. Read `open` for the new state.
 * @event focuscontent - The user pressed ArrowRight on the header of an expanded section.
 * @attribute heading - The text and the accessible name of the header.
 * @attribute open - Present while the section is expanded.
 * @attribute jslogcontext - The visual logging context of the header.
 */
export class ExpandableSection extends HTMLElement {
    static observedAttributes = ['heading', 'open', 'jslogcontext'];
    #shadow = this.attachShadow({ mode: 'open' });
    connectedCallback() {
        this.#render();
    }
    get heading() {
        return this.getAttribute('heading');
    }
    set heading(heading) {
        if (heading) {
            this.setAttribute('heading', heading);
        }
        else {
            this.removeAttribute('heading');
        }
    }
    get open() {
        return this.hasAttribute('open');
    }
    set open(open) {
        this.toggleAttribute('open', open);
    }
    get jslogContext() {
        return this.getAttribute('jslogcontext');
    }
    set jslogContext(jslogContext) {
        if (jslogContext) {
            this.setAttribute('jslogcontext', jslogContext);
        }
        else {
            this.removeAttribute('jslogcontext');
        }
    }
    attributeChangedCallback(_name, oldValue, newValue) {
        if (oldValue !== newValue) {
            this.#render();
        }
    }
    #setOpenByUser(open) {
        if (this.open === open) {
            return;
        }
        this.open = open;
        this.dispatchEvent(new Event('toggle'));
    }
    #onClick(event) {
        // Ignore the clicks on the content of the "actions" slot.
        const isFromActions = event.composedPath().some(target => target instanceof HTMLSlotElement && target.name === 'actions');
        if (!isFromActions) {
            this.#setOpenByUser(!this.open);
        }
    }
    #onKeyDown(event) {
        // Ignore the keys from the content of the "actions" slot.
        if (event.target !== event.currentTarget || event.isComposing) {
            return;
        }
        switch (event.key) {
            case 'Enter':
            case ' ':
                this.#setOpenByUser(!this.open);
                break;
            case 'ArrowLeft':
                this.#setOpenByUser(false);
                break;
            case 'ArrowRight':
                if (this.open) {
                    this.dispatchEvent(new Event('focuscontent'));
                }
                else {
                    this.#setOpenByUser(true);
                }
                break;
            default:
                return;
        }
        // Prevent the default scroll of the handled keys.
        event.preventDefault();
    }
    #render() {
        const open = this.open;
        const heading = this.heading ?? '';
        const jslog = VisualLogging.sectionHeader().context(this.jslogContext ?? undefined).track({
            click: true,
            keydown: 'Enter|Space|ArrowLeft|ArrowRight',
        });
        // clang-format off
        render(html `
      <style>${expandableSectionStyles}</style>
      <div id="container">
        <div
            class=${classMap({ 'expandable-view-title': true, expanded: open })}
            role="treeitem"
            tabindex="0"
            aria-label=${heading}
            aria-expanded=${open ? 'true' : 'false'}
            aria-controls="content"
            jslog=${jslog}
            @click=${this.#onClick}
            @keydown=${this.#onKeyDown}>
          <devtools-icon
              class="title-expand-icon"
              name=${open ? 'triangle-down' : 'triangle-right'}>
          </devtools-icon>
          ${heading}
          <slot name="actions"></slot>
        </div>
        <slot id="content"></slot>
      </div>`, this.#shadow, { host: this });
        // clang-format on
    }
}
customElements.define('devtools-expandable-section', ExpandableSection);
//# sourceMappingURL=ExpandableSection.js.map
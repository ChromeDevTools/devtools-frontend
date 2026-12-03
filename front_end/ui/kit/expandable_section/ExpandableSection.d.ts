import '../icons/Icon.js';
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
export declare class ExpandableSection extends HTMLElement {
    #private;
    static readonly observedAttributes: string[];
    connectedCallback(): void;
    get heading(): string | null;
    set heading(heading: string | null);
    get open(): boolean;
    set open(open: boolean);
    get jslogContext(): string | null;
    set jslogContext(jslogContext: string | null);
    attributeChangedCallback(_name: string, oldValue: string | null, newValue: string | null): void;
}
declare global {
    interface HTMLElementTagNameMap {
        'devtools-expandable-section': ExpandableSection;
    }
}

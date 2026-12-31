export declare class HighlightElement extends HTMLElement {
    #private;
    static readonly observedAttributes: string[];
    attributeChangedCallback(name: string, oldValue: string | null, newValue: string | null): void;
}
declare global {
    interface HTMLElementTagNameMap {
        'devtools-highlight': HighlightElement;
    }
}

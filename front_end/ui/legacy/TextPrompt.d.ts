import * as Common from '../../core/common/common.js';
import * as Platform from '../../core/platform/platform.js';
import * as TextUtils from '../../core/text_utils/text_utils.js';
import { SuggestBox, type SuggestBoxDelegate, type Suggestion } from './SuggestBox.js';
/**
 * A custom element wrapper around TextPrompt that allows text-editing contents in-place.
 *
 * ## Usage ##
 *
 * ```
 * <devtools-prompt>
 *  <b>Structured</b> content
 * </devtools-prompt>
 *
 * ```
 *
 * @property completionTimeout Sets the delay for showing the autocomplete suggestion box.
 * @event commit Editing is done and the result was accepted.
 * @event cancel Editing was canceled.
 * @event beforeautocomplete This is sent before the autocomplete suggestion box is triggered and before the <datalist>
 *                           is read.
 * @attribute editing Setting/removing this attribute starts/stops editing.
 * @attribute completions Sets the `id` of the <datalist> containing the autocomplete options.
 * @attribute placeholder Sets a placeholder that's shown in place of the text contents when editing if the text is too
 *            large.
 * @attribute value Sets the initial text value that's edited when editing starts. If not provided, the slot's inner text is used.
 */
export declare class TextPromptElement extends HTMLElement {
    #private;
    static readonly observedAttributes: string[];
    static formAssociated: boolean;
    constructor();
    focus(options?: FocusOptions): void;
    set validator(v: (value: string) => (null | Platform.UIString.LocalizedString));
    get validator(): undefined | ((value: string) => (null | Platform.UIString.LocalizedString));
    set cancelOnBlur(cancelOnBlur: boolean);
    get cancelOnBlur(): boolean;
    set renderAsBlock(renderAsBlock: boolean);
    get renderAsBlock(): boolean;
    attributeChangedCallback(name: string, oldValue: string | null, newValue: string | null): void;
    connectedCallback(): void;
    disconnectedCallback(): void;
    set completionTimeout(timeout: number);
    cloneNode(): Node;
}
export declare namespace TextPromptElement {
    class CommitEvent extends CustomEvent<string> {
        constructor(detail: string);
    }
    class CancelEvent extends CustomEvent<void> {
        constructor();
    }
    class BeforeAutoCompleteEvent extends CustomEvent<{
        expression: string;
        filter: string;
        force: boolean;
    }> {
        constructor(detail: {
            expression: string;
            filter: string;
            force: boolean;
        });
    }
}
declare global {
    interface HTMLElementTagNameMap {
        'devtools-prompt': TextPromptElement;
    }
}
export declare class TextPrompt extends Common.ObjectWrapper.ObjectWrapper<EventTypes> implements SuggestBoxDelegate {
    #private;
    private proxyElement;
    private proxyElementDisplay;
    private autocompletionTimeout;
    protected queryRange: TextUtils.TextRange.TextRange | null;
    private previousText;
    private completionRequestId;
    private ghostTextElement;
    private leftParenthesesIndices;
    private loadCompletions?;
    private completionStopCharacters;
    private usesSuggestionBuilder;
    private boundOnKeyDown?;
    private boundOnInput?;
    private boundOnMouseWheel?;
    private boundClearAutocomplete?;
    private boundOnBlur?;
    private contentElement?;
    protected suggestBox?: SuggestBox;
    private isEditing?;
    private focusRestorer?;
    private blurListener?;
    private oldTabIndex?;
    private completeTimeout?;
    jslogContext: string | undefined;
    constructor();
    initialize(completions: (this: null, expression: string, filter: string, force: boolean) => Promise<Suggestion[]>, stopCharacters?: string, usesSuggestionBuilder?: boolean): void;
    setAutocompletionTimeout(timeout: number): void;
    renderAsBlock(): void;
    renderAsInlineBlock(): void;
    /**
     * Clients should never attach any event listeners to the |element|. Instead,
     * they should use the result of this method to attach listeners for bubbling events.
     */
    attach(element: Element): Element;
    /**
     * Clients should never attach any event listeners to the |element|. Instead,
     * they should use the result of this method to attach listeners for bubbling events
     * or the |blurListener| parameter to register a "blur" event listener on the |element|
     * (since the "blur" event does not bubble.)
     */
    attachAndStartEditing(element: Element, blurListener?: (arg0: Event) => void): Element;
    element(): HTMLElement;
    detach(): void;
    textWithCurrentSuggestion(): string;
    text(): string;
    setText(text: string): void;
    setSelectedRange(startIndex: number, endIndex: number): void;
    selectAll(): void;
    focus(): void;
    title(): string;
    setTitle(title: string): void;
    setPlaceholder(placeholder: string, ariaPlaceholder?: string): void;
    setEnabled(enabled: boolean): void;
    private removeFromElement;
    private startEditing;
    private stopEditing;
    onMouseWheel(_event: Event): void;
    onKeyDown(event: KeyboardEvent): void;
    private acceptSuggestionOnStopCharacters;
    onInput(ev: Event): void;
    acceptAutoComplete(): boolean;
    clearAutocomplete(): void;
    private onBlur;
    private refreshGhostText;
    private clearAutocompleteTimeout;
    autoCompleteSoon(force?: boolean): void;
    complete(force?: boolean): Promise<void>;
    disableDefaultSuggestionForEmptyInput(): void;
    private boxForAnchorAtStart;
    additionalCompletions(_query: string): Suggestion[];
    private completionsReady;
    applySuggestion(suggestion: Suggestion | null, isIntermediateSuggestion?: boolean): void;
    acceptSuggestion(): void;
    ownerElement(): Element;
    setDOMSelection(startColumn: number, endColumn: number): void;
    isSuggestBoxVisible(): boolean;
    private isCaretAtEndOfPrompt;
    moveCaretToEndOfPrompt(): void;
    /**
     * -1 if no caret can be found in text prompt
     */
    private getCaretPosition;
    tabKeyPressed(_event: Event): boolean;
    /**
     * Try matching the most recent open parenthesis with the given right
     * parenthesis, and closes the matched left parenthesis if found.
     * Return the result of the matching.
     */
    private tryMatchingLeftParenthesis;
    private updateLeftParenthesesIndices;
    suggestBoxForTest(): SuggestBox | undefined;
    currentSuggestion(): Suggestion | null;
}
export declare const enum Events {
    TEXT_CHANGED = "TextChanged"
}
export interface EventTypes {
    [Events.TEXT_CHANGED]: void;
}

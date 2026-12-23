export interface GetErrorStackOutput {
    message: string;
    stack?: string;
}
export declare function getErrorStackOnThePage(this: Error): GetErrorStackOutput;
/**
 * Options controlling element handle collection in `stringifyObjectOnThePage`.
 */
export interface StringifyObjectOptions {
    maxElements: number;
    uidPlaceholderPrefix: string;
}
/**
 * Snapshot of a page object serialized to JSON alongside collected DOM element
 * references.
 *
 * When `options` is passed to `stringifyObjectOnThePage`, each collected
 * element's tag in `json` is prefixed with `<uidPlaceholderPrefix><index>__`
 * matching its position in `elements`. For example, for `$0.children`
 * containing `<div id="a">` and `<span>`:
 * - `json`: `'{"0":"<prefix>0__<div id=\"a\"></div>","1":"<prefix>1__<span></span>"}'`
 * - `elements`: `[<div id="a">, <span>]`
 *
 * `elements` is typed as `unknown[]` so DOM types do not leak from
 * `DOMHelpers.d.ts` into the DOM-free `ai_assistance` foundation module.
 */
export interface StringifiedPageObject {
    json: string | undefined;
    elements: unknown[];
}
/**
 * Placeholder emitted instead of serializing `CSSStyleDeclaration` instances
 * (such as `getComputedStyle()` or `el.style`), whose hundreds of CSS
 * properties otherwise exceed the observation byte budget.
 *
 * Must not contain characters that `JSON.stringify()` escapes (such as `"`,
 * `\`, or newlines) so substring checks against raw JSON-encoded output
 * (for example `'{"styles":"CSSStyleDeclaration (...)"}'`) match verbatim.
 * Keep identical to the inline string literal in `stringifyObjectOnThePage()`.
 */
export declare const CSS_STYLE_DECLARATION_PLACEHOLDER: string;
/**
 * Serializes `this` to JSON inside the inspected page through
 * `RemoteObject#callFunction` with `throwOnSideEffect: true`.
 *
 * `RemoteObject#callFunction` sends `stringifyObjectOnThePage.toString()` to
 * the page, so the function body must remain self-contained (no module-scope
 * imports or helpers) and side-effect-free.
 *
 * Replaces repeated container object references with `"(cycle)"`. Non-recursive
 * leaf types — DOM `Element`, `CSSStyleDeclaration` (replaced with
 * `CSS_STYLE_DECLARATION_PLACEHOLDER`), and `SVGRect` (copied into plain
 * `{x, y, width, height}` objects) — serialize consistently on repeated
 * references instead of emitting `"(cycle)"`; repeated `Element` references
 * reuse their cached formatted string (including any UID placeholder prefix).
 *
 * When `options` is provided, collects up to `options.maxElements` unique DOM
 * `Element` handles in `JSON.stringify` traversal order and prefixes each
 * collected element tag with `${options.uidPlaceholderPrefix}${index}__`.
 */
export declare function stringifyObjectOnThePage(this: unknown, options?: StringifyObjectOptions): StringifiedPageObject;
/**
 * Result of `sanitizeStyleChanges()`. Every input property name appears in
 * exactly one field.
 */
export interface SanitizedStyleChanges {
    /** Accepted declarations keyed by normalized property name. */
    styles: Record<string, string>;
    /**
     * Malformed names and custom properties (as given), and names with empty or
     * unparsable values.
     */
    invalid: string[];
    /** Names whose values contain URL functions, backslash escapes, or comments. */
    disallowed: string[];
}
/**
 * Sanitizes a record of CSS property declarations against the browser's CSS
 * parser, rejects URL-referencing values, and classifies every rejected name.
 *
 * 1. Drops malformed property names and converts camelCase names to
 *    kebab-case, preserving vendor prefixes (`-webkit-*`). Rejects custom
 *    properties (`--*`) as invalid.
 * 2. Drops empty values and values containing CSS backslash escapes (`\`),
 *    comment openers (`/*`), or external URL functions (`url()`,
 *    `image-set()`, `-webkit-image-set()`, `src()`).
 * 3. Validates each remaining declaration with `CSSStyleSheet`, retains valid
 *    shorthands with empty Blink CSSOM serialization when expanded longhands
 *    exist, re-checks `cssRule.style.cssText` against
 *    `DISALLOWED_CSS_URL_FUNCTION_REGEX`, and preserves `!important` priority.
 */
export declare function sanitizeStyleChanges(selector: string, styles: Record<string, string>): Promise<SanitizedStyleChanges>;
/**
 * Removes inline `style` declarations that match the provided CSS properties.
 *
 * Pre-existing inline declarations for modified properties (which have higher
 * CSS specificity than class rules in `ChangeManager`) must be stripped so the
 * class rule takes effect. This mirrors `el.style[key] = null` in the
 * page-injected `setElementStyles` function (`injected.ts`). `styles` keys
 * must be kebab-case CSS property names.
 */
export declare function removeInlineStyleProperties(inlineStyle: string, styles: Record<string, string>): string;
/**
 * Adopts a `CSSStyleSheet` containing the `ChangeManager` rules into the
 * target element's enclosing `ShadowRoot`.
 *
 * `ChangeManager` injects rules into the document-level inspector stylesheet,
 * which does not pierce Shadow DOM. This function is evaluated on the target
 * element in the inspected page via `RemoteObject#callFunction` (mirroring the
 * `adoptedStyleSheets` logic in `injected.ts`), so it must remain completely
 * self-contained and cannot reference DevTools frontend state.
 */
export declare function adoptStyleSheetInShadowRoot(this: Object, prefix: string, styleChanges: string): void;
export declare function dispatchAiAssistanceDoneEvent(): void;

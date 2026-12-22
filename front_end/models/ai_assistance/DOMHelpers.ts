// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

/**
 * @file This file includes DOM helpers and page-evaluated serialization helpers
 * used by AI assistance that require DOM types. They are isolated in a separate
 * target so DOM types do not leak into the rest of models/ai_assistance.
 */

import * as Platform from '../../core/platform/platform.js';

export interface GetErrorStackOutput {
  message: string;
  stack?: string;
}

/* istanbul ignore next */
export function getErrorStackOnThePage(this: Error): GetErrorStackOutput {
  // Using this.stack causes side effect checks to throw.
  return {stack: '', message: this.message};
}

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
  json: string|undefined;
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
export const CSS_STYLE_DECLARATION_PLACEHOLDER: string =
    'CSSStyleDeclaration (not serialized; read specific properties such as style.display or style.getPropertyValue(...) instead)';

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
/* istanbul ignore next */
export function stringifyObjectOnThePage(this: unknown, options?: StringifyObjectOptions): StringifiedPageObject {
  const seenBefore = new Map<object, string>();
  const elements: Element[] = [];
  const json: string|undefined = JSON.stringify(this, function replacer(this: unknown, _key: string, value: unknown) {
    if (typeof value === 'object' && value !== null) {
      const seenValue = seenBefore.get(value);
      if (seenValue !== undefined) {
        return seenValue;
      }

      if (value instanceof Element) {
        let uidPrefix = '';
        if (options && elements.length < options.maxElements) {
          uidPrefix = `${options.uidPlaceholderPrefix}${elements.length}__`;
          elements.push(value);
        }
        const idAttribute = value.id ? ` id="${value.id}"` : '';
        // Read the raw attribute rather than `classList` to avoid allocating a
        // DOMTokenList under throwOnSideEffect, and to handle `SVGElement`
        // uniformly (where `className` is an `SVGAnimatedString`).
        const classAttr = value.getAttribute('class');
        const classAttribute = classAttr ? ` class="${classAttr}"` : '';
        const tag = value.nodeName.toLowerCase();

        const formatted =
            `${uidPrefix}<${tag}${idAttribute}${classAttribute}>${value.hasChildNodes() ? '...' : ''}</${tag}>`;
        seenBefore.set(value, formatted);
        return formatted;
      }

      if (value instanceof CSSStyleDeclaration) {
        // Keep inline and identical to `CSS_STYLE_DECLARATION_PLACEHOLDER`:
        // `stringifyObjectOnThePage.toString()` runs in the inspected page without module scope.
        return 'CSSStyleDeclaration (not serialized; read specific properties such as ' +
            'style.display or style.getPropertyValue(...) instead)';
      }

      if (value instanceof SVGRect) {
        // Guard against objects inheriting from `SVGRect.prototype` (or shadowed
        // properties) whose geometry fields are non-numeric or cyclic.
        const {x, y, width, height} = value;
        if (typeof x === 'number' && typeof y === 'number' && typeof width === 'number' && typeof height === 'number') {
          return {x, y, width, height};
        }
      }

      seenBefore.set(value, '(cycle)');
    }

    return value;
  });
  return {json, elements};
}

const DISALLOWED_CSS_URL_FUNCTION_REGEX = /(?:^|[^a-zA-Z0-9_-])(?:-webkit-image-set|image-set|url|src)\s*\(/i;
const IMPORTANT_SUFFIX_REGEX = /\s*!\s*important\s*$/i;

function isDisallowedCssValue(value: string): boolean {
  // Reject CSS backslash escapes (`\`) and comment openers (`/*`) outright.
  // Unparsed declarations (`var()`, `if()`) preserve raw escapes in CSSOM
  // serialization, and stripping `/*...*/` with a regex can join adjacent
  // tokens or delete text across quoted strings.
  return value.includes('\\') || value.includes('/*') || DISALLOWED_CSS_URL_FUNCTION_REGEX.test(value);
}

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
export async function sanitizeStyleChanges(selector: string,
                                           styles: Record<string, string>): Promise<SanitizedStyleChanges> {
  // Every input name in input order: raw when malformed, normalized otherwise.
  const recordedNames = new Set<string>();
  const kebabStyles: Record<string, string> = {};
  for (const [rawStyle, value] of Object.entries(styles)) {
    // Reject empty names and any key that `CSS.escape()` modifies (ASCII
    // syntax delimiters such as `:`, `;`, `}`, whitespace, control characters,
    // invalid leading digits, and lone `-`). Run this before name
    // normalization, which strips non-word characters and would otherwise
    // rewrite malformed keys like `'color: }'` into `'color'`.
    if (!rawStyle || (typeof CSS !== 'undefined' && CSS.escape(rawStyle) !== rawStyle)) {
      recordedNames.add(rawStyle);
      continue;
    }
    // Reject custom properties: page CSS can read their values through `var()`,
    // for example in `image-set(var(--x))`, which would let a style change
    // trigger a network request without a permission prompt.
    if (rawStyle.startsWith('--')) {
      recordedNames.add(rawStyle);
      continue;
    }
    const kebab = Platform.StringUtilities.toKebabCase(rawStyle);
    // Restore the vendor prefix hyphen when `toKebabCase()` strips it.
    const name = rawStyle.startsWith('-') && !kebab.startsWith('-') ? `-${kebab}` : kebab;
    recordedNames.add(name);
    kebabStyles[name] = value;
  }

  const disallowed = new Set<string>();
  const changedStyles: string[] = [];
  for (const [style, value] of Object.entries(kebabStyles)) {
    if (!value.trim()) {
      continue;
    }
    // Reject values that reference external URLs or use CSS escapes/comments
    // so style changes cannot trigger outbound network requests.
    if (isDisallowedCssValue(value)) {
      disallowed.add(style);
      continue;
    }
    // Keep track of what style changed to query later.
    changedStyles.push(style);
  }

  // Builds the result from the accepted declarations. Every recorded name that
  // was neither accepted nor disallowed is invalid.
  const createSanitizedStyleResult = (acceptedStyles: Record<string, string>): SanitizedStyleChanges => {
    // Use `Object.hasOwn()` rather than `in` so names such as `constructor` do
    // not match keys inherited from `Object.prototype`.
    const isAccepted = (name: string): boolean => Object.hasOwn(acceptedStyles, name);
    const invalid = [...recordedNames].filter(name => !isAccepted(name) && !disallowed.has(name));
    return {styles: acceptedStyles, invalid, disallowed: [...disallowed]};
  };

  // CSSStyleSheet is unavailable when foundation_unittests run in Node.js;
  // fall back to returning the filtered kebab-case styles without browser CSS
  // validation.
  if (typeof CSSStyleSheet === 'undefined' || typeof CSSStyleRule === 'undefined') {
    const unvalidatedStyles = Object.fromEntries(changedStyles.map(style => [style, kebabStyles[style]]));
    return createSanitizedStyleResult(unvalidatedStyles);
  }

  const styleSheet = new CSSStyleSheet({disabled: true});
  await styleSheet.replace(`${selector} {}`);

  const sanitizedStyles: Record<string, string> = {};
  for (const cssRule of styleSheet.cssRules) {
    if (!(cssRule instanceof CSSStyleRule)) {
      continue;
    }
    for (const style of changedStyles) {
      // Strip at most one trailing `;` and `!important` so interior semicolons
      // and duplicate `!important` tokens remain in `declarationValue` and are
      // rejected by `setProperty()`. Clearing `cssText` before `setProperty()`
      // prevents mixed-priority interference and ensures `length` reflects only
      // this declaration.
      const rawValue = kebabStyles[style].trim().replace(/;$/, '');
      const requestedPriority = IMPORTANT_SUFFIX_REGEX.test(rawValue) ? 'important' : '';
      const declarationValue = rawValue.replace(IMPORTANT_SUFFIX_REGEX, '').trim();
      if (!declarationValue) {
        continue;
      }
      cssRule.style.cssText = '';
      cssRule.style.setProperty(style, declarationValue, requestedPriority);

      // Valid all-initial shorthands (such as `border: none` and `all`)
      // serialize to `''` in Blink, so `length > 0` proves validity because
      // `cssText` was cleared before `setProperty()`.
      const value = cssRule.style.getPropertyValue(style).trim();
      const sanitizedValue = value || (cssRule.style.length > 0 ? declarationValue : '');
      if (!sanitizedValue) {
        continue;
      }

      // Re-check `cssRule.style.cssText` against URL functions only (covering
      // both direct values and expanded shorthand longhands). Pass 1 already
      // blocked raw `\` and `/*`, while CSSOM legitimately inserts `\"` when
      // canonicalizing quoted strings (such as `'"AI"'`).
      if (DISALLOWED_CSS_URL_FUNCTION_REGEX.test(cssRule.style.cssText)) {
        disallowed.add(style);
        continue;
      }

      // Preserve `requestedPriority` directly because `getPropertyPriority()`
      // returns `''` for `all: unset !important` in Blink.
      sanitizedStyles[style] = requestedPriority === 'important' ? `${sanitizedValue} !important` : sanitizedValue;
    }
  }

  return createSanitizedStyleResult(sanitizedStyles);
}

/**
 * Removes inline `style` declarations that match the provided CSS properties.
 *
 * Pre-existing inline declarations for modified properties (which have higher
 * CSS specificity than class rules in `ChangeManager`) must be stripped so the
 * class rule takes effect. This mirrors `el.style[key] = null` in the
 * page-injected `setElementStyles` function (`injected.ts`). `styles` keys
 * must be kebab-case CSS property names.
 */
export function removeInlineStyleProperties(
    inlineStyle: string,
    styles: Record<string, string>,
    ): string {
  // CSSStyleSheet is only undefined when foundation_unittests run in bare
  // Node.js (`--node-unit-tests`); fall back to string-splitting in that
  // test runner. In Chrome, execution always continues to CSSStyleSheet below.
  if (typeof CSSStyleSheet === 'undefined' || typeof CSSStyleRule === 'undefined') {
    const declarations = inlineStyle.split(';').map(decl => decl.trim()).filter(Boolean).filter(decl => {
      const colonIndex = decl.indexOf(':');
      return colonIndex !== -1 && !(decl.slice(0, colonIndex).trim() in styles);
    });
    return declarations.length > 0 ? `${declarations.join('; ')};` : '';
  }

  // CSSStyleDeclaration cannot be constructed directly (`new CSSStyleDeclaration()`
  // throws). Create a detached CSSStyleSheet with a dummy `* {}` rule so we can
  // use `cssRule.style` as an off-DOM CSSStyleDeclaration parser.
  const styleSheet = new CSSStyleSheet({disabled: true});
  styleSheet.replaceSync('* {}');
  const cssRule = styleSheet.cssRules[0];
  if (!(cssRule instanceof CSSStyleRule)) {
    return '';
  }

  // Parse the element's raw `style="..."` attribute string into the dummy rule,
  // remove each property being modified by the AI (matching `el.style[key] = null`
  // in V1), and serialize the remaining inline declarations back to a string.
  cssRule.style.cssText = inlineStyle;
  for (const key of Object.keys(styles)) {
    cssRule.style.removeProperty(key);
  }
  return cssRule.style.cssText;
}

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
export function adoptStyleSheetInShadowRoot(this: Object, prefix: string, styleChanges: string): void {
  if (!(this instanceof Element)) {
    return;
  }
  const rootNode = this.getRootNode();
  if (!(rootNode instanceof ShadowRoot)) {
    return;
  }
  // eslint-disable-next-line @devtools/no-adopted-style-sheets
  const stylesheets = rootNode.adoptedStyleSheets;
  for (const sheet of stylesheets) {
    for (const rule of sheet.cssRules) {
      if (rule instanceof CSSStyleRule && rule.selectorText.startsWith(`.${prefix}`)) {
        sheet.replaceSync(styleChanges);
        return;
      }
    }
  }
  const stylesheet = new CSSStyleSheet();
  stylesheet.replaceSync(styleChanges);
  // eslint-disable-next-line @devtools/no-adopted-style-sheets
  rootNode.adoptedStyleSheets = [...stylesheets, stylesheet];
}

export function dispatchAiAssistanceDoneEvent(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('aiassistancedone'));
  }
}

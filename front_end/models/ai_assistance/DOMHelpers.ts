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
 * When `options` is provided, collects up to `options.maxElements` DOM
 * `Element` handles in `JSON.stringify` traversal order (replacing repeated
 * object references with `"(cycle)"` and replacing `CSSStyleDeclaration`
 * instances with `CSS_STYLE_DECLARATION_PLACEHOLDER`) and prefixes each
 * collected element tag with `${options.uidPlaceholderPrefix}${index}__`.
 */
/* istanbul ignore next */
export function stringifyObjectOnThePage(this: unknown, options?: StringifyObjectOptions): StringifiedPageObject {
  const seenBefore = new Map();
  const elements: Element[] = [];
  const json: string|undefined = JSON.stringify(this, function replacer(this: unknown, _key: string, value: unknown) {
    if (typeof value === 'object' && value !== null) {
      if (seenBefore.has(value)) {
        return '(cycle)';
      }

      seenBefore.set(value, true);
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

      return `${uidPrefix}<${tag}${idAttribute}${classAttribute}>${value.hasChildNodes() ? '...' : ''}</${tag}>`;
    }

    if (value instanceof CSSStyleDeclaration) {
      // Keep inline and identical to `CSS_STYLE_DECLARATION_PLACEHOLDER`:
      // `stringifyObjectOnThePage.toString()` runs in the inspected page without module scope.
      return 'CSSStyleDeclaration (not serialized; read specific properties such as style.display or style.getPropertyValue(...) instead)';
    }

    return value;
  });
  return {json, elements};
}

const DISALLOWED_CSS_URL_FUNCTION_REGEX = /(?:^|[^a-zA-Z0-9_-])(?:-webkit-image-set|image-set|url|src)\s*\(/i;

function isDisallowedCssValue(value: string): boolean {
  // Reject CSS backslash escapes (`\`) and comment openers (`/*`) outright.
  // Unparsed declarations (`var()`, `if()`) preserve raw escapes in CSSOM
  // serialization, and stripping `/*...*/` with a regex can join adjacent
  // tokens or delete text across quoted strings.
  return value.includes('\\') || value.includes('/*') || DISALLOWED_CSS_URL_FUNCTION_REGEX.test(value);
}

/**
 * Sanitizes a record of CSS property declarations against the browser's CSS
 * parser and rejects URL-referencing values.
 *
 * 1. Converts camelCase property names to kebab-case.
 * 2. Drops empty values and values containing CSS backslash escapes (`\`),
 *    comment openers (`/*`), or external URL functions (`url()`,
 *    `image-set()`, `-webkit-image-set()`, `src()`) so style edits cannot
 *    trigger outbound network requests.
 * 3. Validates the remaining declarations with `CSSStyleSheet` so unknown
 *    property names and invalid property values are omitted, re-checks
 *    serialized CSSOM values against `DISALLOWED_CSS_URL_FUNCTION_REGEX`, and
 *    preserves `!important` priority on valid declarations.
 */
export async function sanitizeStyleChanges(selector: string,
                                           styles: Record<string, string>): Promise<Record<string, string>> {
  const changedStyles: string[] = [];
  const kebabStyles = Platform.StringUtilities.toKebabCaseKeys(styles);
  for (const [style, value] of Object.entries(kebabStyles)) {
    // Reject values that reference external URLs or use CSS escapes/comments
    // so style changes cannot trigger outbound network requests.
    if (!value.trim() || isDisallowedCssValue(value)) {
      continue;
    }
    // Keep track of what style changed to query later.
    changedStyles.push(style);
  }

  // CSSStyleSheet is unavailable when foundation_unittests run in Node.js;
  // fall back to returning the filtered kebab-case styles without browser CSS
  // validation.
  if (typeof CSSStyleSheet === 'undefined' || typeof CSSStyleRule === 'undefined') {
    return Object.fromEntries(changedStyles.map(style => [style, kebabStyles[style]]));
  }

  const styleSheet = new CSSStyleSheet({disabled: true});
  await styleSheet.replace(`${selector} {}`);

  const sanitizedStyles: Record<string, string> = {};
  for (const cssRule of styleSheet.cssRules) {
    if (!(cssRule instanceof CSSStyleRule)) {
      continue;
    }
    for (const style of changedStyles) {
      // Parse each declaration in isolation so mixed-priority shorthand and
      // longhand pairs do not drop the shorthand or overwrite the longhand.
      cssRule.style.cssText = `${style}: ${kebabStyles[style]};`;
      // Trim trailing whitespace that Blink retains before `!important` on
      // unparsed `var()` values.
      const value = cssRule.style.getPropertyValue(style).trim();
      // Re-check Blink's serialized CSSOM value against URL functions only;
      // Pass 1 already blocked raw `\` and `/*`, while CSSOM legitimately
      // inserts `\"` when canonicalizing quoted strings (such as `'"AI"'`).
      if (value && !DISALLOWED_CSS_URL_FUNCTION_REGEX.test(value)) {
        const priority = cssRule.style.getPropertyPriority(style);
        sanitizedStyles[style] = priority === 'important' ? `${value} !important` : value;
      }
    }
  }

  return sanitizedStyles;
}

/**
 * Removes inline `style` declarations that match the provided CSS properties.
 *
 * Pre-existing inline declarations for modified properties (which have higher
 * CSS specificity than class rules in `ChangeManager`) must be stripped so the
 * class rule takes effect. This mirrors `el.style[key] = null` in the
 * page-injected `setElementStyles` function (`injected.ts`).
 */
export function removeInlineStyleProperties(
    inlineStyle: string,
    styles: Record<string, string>,
    ): string {
  // Normalize property names (e.g. `backgroundColor` -> `background-color`)
  // because CSSStyleDeclaration#removeProperty requires kebab-case names.
  const kebabStyles = Platform.StringUtilities.toKebabCaseKeys(styles);

  // CSSStyleSheet is only undefined when foundation_unittests run in bare
  // Node.js (`--node-unit-tests`); fall back to string-splitting in that
  // test runner. In Chrome, execution always continues to CSSStyleSheet below.
  if (typeof CSSStyleSheet === 'undefined' || typeof CSSStyleRule === 'undefined') {
    const declarations = inlineStyle.split(';').map(decl => decl.trim()).filter(Boolean).filter(decl => {
      const colonIndex = decl.indexOf(':');
      return colonIndex !== -1 && !(decl.slice(0, colonIndex).trim() in kebabStyles);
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
  for (const key of Object.keys(kebabStyles)) {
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

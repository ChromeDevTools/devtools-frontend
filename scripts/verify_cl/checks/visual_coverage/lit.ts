// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {type BlockReason, inlineDeadVarFallbacks} from './css.ts';
import {skipBalanced} from './ranges.ts';

function collapseWhitespace(text: string): string {
  return text.replace(/\s+/g, ' ').replace(/\s*([<>])\s*/g, '$1').trim();
}

/** Whether every `(` in the text is closed in it and every `)` opened in it. */
function parensBalance(text: string): boolean {
  let depth = 0;
  for (const ch of text) {
    if (ch === '(') {
      depth++;
    } else if (ch === ')' && --depth < 0) {
      return false;
    }
  }
  return depth === 0;
}

/** Removes `name=value` attributes whose name matches `namePattern` from Lit template text. */
function stripAttributes(text: string, namePattern: RegExp): string {
  let result = '';
  let k = 0;
  const regex = new RegExp(`(^|\\s)[.?]?(?:${namePattern.source})\\s*=\\s*`, 'g');
  // A `${` whose `}` is outside the block runs to the end of the text.
  const skipExpression = (open: number): number => {
    const end = skipBalanced(text, open, '{', '}');
    return end === -1 ? text.length : end;
  };
  let match: RegExpExecArray|null;
  while ((match = regex.exec(text))) {
    const valueStart = match.index + match[0].length;
    let valueEnd: number;
    if (text.startsWith('${', valueStart)) {
      valueEnd = skipExpression(valueStart + 1);
    } else if (text[valueStart] === '"' || text[valueStart] === '\'') {
      const quote = text[valueStart];
      valueEnd = valueStart + 1;
      while (valueEnd < text.length && text[valueEnd] !== quote) {
        valueEnd = text.startsWith('${', valueEnd) ? skipExpression(valueEnd + 1) : valueEnd + 1;
      }
      valueEnd++;
    } else {
      valueEnd = valueStart;
      while (valueEnd < text.length && !/[\s>]/.test(text[valueEnd])) {
        valueEnd++;
      }
    }
    result += text.slice(k, match.index) + match[1];
    k = valueEnd;
    regex.lastIndex = valueEnd;
  }
  return result + text.slice(k);
}

function stripVisualLoggingAttributes(text: string): string {
  return stripAttributes(text, /jslog|data-[\w-]+/);
}

function stripUIStringsReferences(text: string): string {
  return text.replace(/\bUIStrings\.[\w$]+/g, 'UIStrings.$');
}

/**
 * Classifies the Lit template portion of one changed block of a `.ts` file. Whitespace-only
 * edits, `jslog`/`data-*` attribute-only edits, `UIStrings.*` reference swaps, and inlining of
 * unset custom-property fallbacks inside inline styles are treated as non-visual.
 */
export async function classifyLitBlock(
    removedTemplateLines: readonly string[],
    addedTemplateLines: readonly string[],
    isDead: (name: string) => Promise<boolean> = async () => false,
    ): Promise<BlockReason> {
  if (removedTemplateLines.length === 0 && addedTemplateLines.length === 0) {
    return 'no-template-change';
  }
  let removed = collapseWhitespace(removedTemplateLines.join('\n'));
  let added = collapseWhitespace(addedTemplateLines.join('\n'));
  if (removed === added) {
    return 'whitespace-only';
  }
  removed = collapseWhitespace(stripVisualLoggingAttributes(removed));
  added = collapseWhitespace(stripVisualLoggingAttributes(added));
  if (removed === added) {
    return 'jslog-or-data-attribute';
  }
  removed = stripUIStringsReferences(removed);
  added = stripUIStringsReferences(added);
  if (removed === added) {
    return 'uistrings-reference';
  }
  if (removed.includes('var(')) {
    removed = collapseWhitespace(await inlineDeadVarFallbacks(removed, isDead));
    if (removed === added) {
      return 'dead-custom-property-fallback';
    }
  }
  return 'visual';
}

/**
 * Returns whether the file-level template edit only wraps unchanged markup in a Lit directive
 * call such as `${repeat([key], k => k, () => html`...`)}` or `${keyed(key, html`...`)}`, and
 * re-indents it. The wrapper text must not add markup, quotes, classes or styles.
 */
export function isDirectiveWrapperOnly(removedTemplateLines: readonly string[],
                                       addedTemplateLines: readonly string[]): boolean {
  const squash = (lines: readonly string[]): string =>
      stripVisualLoggingAttributes(collapseWhitespace(lines.join('\n'))).replace(/\s+/g, '');
  let removed = squash(removedTemplateLines);
  let added = squash(addedTemplateLines);
  // Drop the shared prefix and suffix, so `P M S` -> `P X M Y S` leaves `M` vs `X M Y`.
  let prefix = 0;
  while (prefix < removed.length && prefix < added.length && removed[prefix] === added[prefix]) {
    prefix++;
  }
  let suffix = 0;
  while (suffix < removed.length - prefix && suffix < added.length - prefix &&
         removed[removed.length - 1 - suffix] === added[added.length - 1 - suffix]) {
    suffix++;
  }
  removed = removed.slice(prefix, removed.length - suffix);
  added = added.slice(prefix, added.length - suffix);
  // A pure insertion (nothing of the old markup moved inside the directive) is a visual change.
  if (removed.length === 0) {
    return false;
  }
  const index = added.lastIndexOf(removed);
  if (index === -1) {
    return false;
  }
  // The wrapper must start with the directive call and end right where its template literal opens,
  // so a condition, text or interpolation before the markup (outside or inside the directive) is visual.
  const leading = added.slice(0, index);
  const trailing = added.slice(index + removed.length);
  const wrapper = leading + trailing;
  // The wrapped markup is the directive's last argument, so only the directive's own closing
  // delimiters may follow it (fewer if the shared suffix took some). This keeps a matching key or
  // iterable argument from counting as the wrapped markup, and rejects a second call around it.
  const closing = leading.endsWith('`') ? '`)}' : ')}';
  if (closing.slice(0, trailing.length) !== trailing) {
    return false;
  }
  const directive = /^(?:\$\{)?(?:[\w$]+\.)*(?:repeat|keyed|guard|cache)\(/.exec(leading);
  const args = directive ? leading.slice(directive[0].length) : '';
  // The markup is passed to the directive directly, as the first argument, after a comma, or returned
  // by an arrow function, either as an `html`/`svg` template literal or as a plain value, with no
  // other call or expression around it.
  const template = /(?:^|,|=>)(?:[\w$]+\.)*(?:html|svg)`$/.exec(args);
  const before = template ? args.slice(0, template.index) : '';
  const passedDirectly = leading.endsWith('`') ?
      template !== null && !before.includes('`') && parensBalance(before) :
      /(?:^|,|\(\)=>)$/.test(args) && !/[()`]/.test(args.replace(/\(\)=>$/, ''));
  return directive !== null && passedDirectly && !/&&|\|\||\?/.test(leading) && !/[<"']|class|style/.test(wrapper);
}

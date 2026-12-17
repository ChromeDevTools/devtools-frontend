// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {CharKind, codeOnly, scanTypeScript} from './ts_scanner.ts';

const LIT_TEMPLATE_TAGS = new Set(['html', 'svg']);

export interface LineRange {
  start: number;
  end: number;
}

/**
 * Returns 1-based inclusive line ranges of Lit `html`/`svg` tagged template literals in a
 * TypeScript source file. Nested templates are covered by their outermost tagged template.
 */
export function findLitTemplateRanges(source: string): LineRange[] {
  const ranges: LineRange[] = [];
  // Templates come in the order they end, so a parent comes after the templates nested in it.
  for (const {tag, startLine, endLine} of scanTypeScript(source).templates) {
    if (!LIT_TEMPLATE_TAGS.has(tag)) {
      continue;
    }
    const last = ranges.at(-1);
    if (last && last.start <= startLine && last.end >= endLine) {
      continue;
    }
    while (ranges.length && ranges[ranges.length - 1].start >= startLine) {
      ranges.pop();
    }
    ranges.push({start: startLine, end: endLine});
  }
  return ranges;
}

const CSS_IN_TS_CALLS = /\b(?:EditorView\.(?:baseTheme|theme)|HighlightStyle\.define)\s*\(/g;

/**
 * Returns 1-based inclusive line ranges of the arguments of CSS-in-TS calls such as
 * `EditorView.theme({...})`, `EditorView.baseTheme({...})` and `HighlightStyle.define([...])`.
 * Calls mentioned in comments or strings are ignored.
 */
export function findCssInTsRanges(source: string): LineRange[] {
  const code = codeOnly(source, scanTypeScript(source));
  const ranges: LineRange[] = [];
  const lineAt = (index: number): number => source.slice(0, index).split('\n').length;
  for (const match of code.matchAll(CSS_IN_TS_CALLS)) {
    const open = (match.index ?? 0) + match[0].length - 1;
    const close = skipBalanced(code, open, '(', ')');
    // An unclosed call extends to the end of the file.
    const end = close === -1 ? code.length : close;
    ranges.push({start: lineAt(open), end: lineAt(Math.max(open, end - 1))});
  }
  return ranges;
}

/**
 * Joins TypeScript lines and drops comments and the whitespace outside literals, so that two
 * versions compare equal only when they differ in formatting or comments.
 */
export function normalizeCode(lines: readonly string[]): string {
  const text = lines.join('\n');
  const {kinds} = scanTypeScript(text);
  let out = '';
  for (let k = 0; k < text.length; k++) {
    if (kinds[k] === CharKind.LITERAL || (kinds[k] === CharKind.CODE && !/\s/.test(text[k]))) {
      out += text[k];
    }
  }
  return out;
}

export function inRanges(lineNumber: number, ranges: readonly LineRange[]): boolean {
  return ranges.some(range => lineNumber >= range.start && lineNumber <= range.end);
}

/**
 * Returns the index just after the balanced `close` matching `source[openIndex]`. Skips quoted
 * strings (with backslash escapes) and block comments, which covers CSS. It does not understand `//`
 * comments or nested `${...}`, so pass TypeScript through `codeOnly()` first. Returns -1 when
 * there is no matching `close`, for example because it is outside a diff block.
 */
export function skipBalanced(source: string, openIndex: number, open: string, close: string): number {
  let depth = 0;
  for (let k = openIndex; k < source.length; k++) {
    const ch = source[k];
    if (ch === '/' && source[k + 1] === '*') {
      const end = source.indexOf('*/', k + 2);
      if (end === -1) {
        return -1;
      }
      k = end + 1;
    } else if (ch === '\'' || ch === '"' || ch === '`') {
      let end = k + 1;
      while (end < source.length && source[end] !== ch) {
        end += source[end] === '\\' ? 2 : 1;
      }
      if (end >= source.length) {
        return -1;
      }
      k = end;
    } else if (ch === open) {
      depth++;
    } else if (ch === close && --depth === 0) {
      return k + 1;
    }
  }
  return -1;
}

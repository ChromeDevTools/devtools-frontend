// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

/**
 * What a source character belongs to. `LITERAL` is the text of a string, regex or template literal,
 * including its delimiters.
 */
export const CharKind = {
  CODE: 0,
  COMMENT: 1,
  LITERAL: 2,
} as const;
export type CharKind = typeof CharKind[keyof typeof CharKind];

export interface TemplateLiteral {
  /** The identifier right before the opening backtick, for example `html` (empty if untagged). */
  tag: string;
  /** 1-based lines of the opening and closing backticks. */
  startLine: number;
  endLine: number;
}

export interface TypeScriptScan {
  /** One `CharKind` per UTF-16 code unit of the source. */
  kinds: Uint8Array;
  /** Template literals in the order they end, so nested templates come before their parent. */
  templates: TemplateLiteral[];
}

// Keywords after which a template literal is untagged and a `/` starts a regex literal.
const NON_TAG_KEYWORDS = new Set([
  'await',
  'case',
  'default',
  'delete',
  'else',
  'in',
  'instanceof',
  'new',
  'of',
  'return',
  'throw',
  'typeof',
  'void',
  'yield',
]);

const REGEX_PRECEDING_CHARS =
    new Set(['(', ',', '=', ':', '[', '!', '&', '|', '?', '{', '}', ';', '+', '-', '*', '%', '<', '>', '~', '^']);

/**
 * Splits TypeScript source into code, comments and literals. It understands strings (which end at
 * a newline), regex literals, and template literals with nested `${...}` expressions. It is not a
 * full parser, but it keeps quotes in regexes, comments and template expressions from
 * desynchronizing the rest of the file.
 */
export function scanTypeScript(source: string): TypeScriptScan {
  const kinds = new Uint8Array(source.length);
  const templates: TemplateLiteral[] = [];
  const length = source.length;
  let pos = 0;
  let line = 1;

  const advance = (kind: CharKind, count = 1): void => {
    for (let k = 0; k < count && pos < length; k++) {
      kinds[pos] = kind;
      if (source[pos] === '\n') {
        line++;
      }
      pos++;
    }
  };

  // Index of the last code character before `from`, skipping whitespace and comments.
  const previousCodeIndex = (from: number): number => {
    let k = from - 1;
    while (k >= 0 && (kinds[k] === CharKind.COMMENT || /\s/.test(source[k]))) {
      k--;
    }
    return k;
  };

  const wordBefore = (from: number): string => {
    let k = previousCodeIndex(from);
    const end = k + 1;
    while (k >= 0 && kinds[k] === CharKind.CODE && /[\w$]/.test(source[k])) {
      k--;
    }
    return source.slice(k + 1, end);
  };

  const previousSignificantChar = (from: number): string => {
    const k = previousCodeIndex(from);
    return k >= 0 ? source[k] : '';
  };

  const skipQuoted = (quote: string): void => {
    advance(CharKind.LITERAL);
    while (pos < length && source[pos] !== quote && source[pos] !== '\n') {
      advance(CharKind.LITERAL, source[pos] === '\\' ? 2 : 1);
    }
    if (source[pos] === quote) {
      advance(CharKind.LITERAL);
    }
  };

  const skipRegex = (): void => {
    advance(CharKind.LITERAL);
    let inClass = false;
    while (pos < length && source[pos] !== '\n') {
      const ch = source[pos];
      if (ch === '\\') {
        advance(CharKind.LITERAL, 2);
        continue;
      }
      advance(CharKind.LITERAL);
      if (ch === '[') {
        inClass = true;
      } else if (ch === ']') {
        inClass = false;
      } else if (ch === '/' && !inClass) {
        break;
      }
    }
  };

  // Scans code until an unmatched `}` (when `untilBrace`) or the end of the source.
  const scanCode = (untilBrace: boolean): void => {
    let depth = 0;
    while (pos < length) {
      const ch = source[pos];
      const next = source[pos + 1];
      if (ch === '/' && next === '/') {
        while (pos < length && source[pos] !== '\n') {
          advance(CharKind.COMMENT);
        }
      } else if (ch === '/' && next === '*') {
        const close = source.indexOf('*/', pos + 2);
        advance(CharKind.COMMENT, (close === -1 ? length : close + 2) - pos);
      } else if (ch === '\'' || ch === '"') {
        skipQuoted(ch);
      } else if (ch === '`') {
        scanTemplate();
      } else if (ch === '/' &&
                 (REGEX_PRECEDING_CHARS.has(previousSignificantChar(pos)) || previousSignificantChar(pos) === '' ||
                  NON_TAG_KEYWORDS.has(wordBefore(pos)))) {
        skipRegex();
      } else {
        if (ch === '{') {
          depth++;
        } else if (ch === '}' && depth-- === 0 && untilBrace) {
          advance(CharKind.CODE);
          return;
        }
        advance(CharKind.CODE);
      }
    }
  };

  const scanTemplate = (): void => {
    const word = wordBefore(pos);
    const tag = NON_TAG_KEYWORDS.has(word) ? '' : word;
    const startLine = line;
    advance(CharKind.LITERAL);
    while (pos < length) {
      const ch = source[pos];
      if (ch === '\\') {
        advance(CharKind.LITERAL, 2);
      } else if (ch === '`') {
        advance(CharKind.LITERAL);
        break;
      } else if (ch === '$' && source[pos + 1] === '{') {
        advance(CharKind.CODE, 2);
        scanCode(true);
      } else {
        advance(CharKind.LITERAL);
      }
    }
    templates.push({tag, startLine, endLine: line});
  };

  scanCode(false);
  return {kinds, templates};
}

/** Returns `source` with comments and literals replaced by spaces, keeping newlines and offsets. */
export function codeOnly(source: string, scan: TypeScriptScan): string {
  let out = '';
  for (let k = 0; k < source.length; k++) {
    out += scan.kinds[k] === CharKind.CODE || source[k] === '\n' ? source[k] : ' ';
  }
  return out;
}

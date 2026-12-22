// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as Marked from '../../../third_party/marked/marked.js';

export interface PlaceholderToken extends Marked.Marked.Tokens.Generic {
  type: 'placeholder';
  raw: string;
  key: string;
}

export const VALID_PLACEHOLDER_MATCH_PATTERN: RegExp = /\{(PLACEHOLDER_[a-zA-Z][a-zA-Z0-9_]*)\}/g;
const VALID_PLACEHOLDER_NAME_PATTERN = /^PLACEHOLDER_[a-zA-Z][a-zA-Z0-9_]*$/;

const placeholderExtension: Marked.Marked.TokenizerExtension = {
  name: 'placeholder',
  level: 'inline',
  start(src: string): number |
      undefined {
        return src.match(/\{PLACEHOLDER_[a-zA-Z][a-zA-Z0-9_]*\}/)?.index;
      },
  tokenizer(src: string): PlaceholderToken |
      undefined {
        const match = /^\{(PLACEHOLDER_[a-zA-Z][a-zA-Z0-9_]*)\}/.exec(src);
        if (match) {
          return {
            type: 'placeholder',
            raw: match[0],
            key: match[1],
          };
        }
        return undefined;
      },
};

export function validateSubstitutions(rawMarkdown: string, substitutions?: Map<string, string>): void {
  if (!substitutions) {
    return;
  }
  const unusedPlaceholders = new Set(substitutions.keys());
  for (const key of unusedPlaceholders) {
    if (!VALID_PLACEHOLDER_NAME_PATTERN.test(key)) {
      throw new Error(`Invalid placeholder '${key}' provided in the substitutions map.`);
    }
  }
  for (const [, placeholder] of rawMarkdown.matchAll(VALID_PLACEHOLDER_MATCH_PATTERN)) {
    if (!substitutions.has(placeholder)) {
      throw new Error(`No replacement provided for placeholder '${placeholder}'.`);
    }
    unusedPlaceholders.delete(placeholder);
  }
  if (unusedPlaceholders.size > 0) {
    throw new Error(`Unused replacements provided: ${[...unusedPlaceholders]}`);
  }
}

/**
 * Tokenizes markdown into a Marked AST while preserving `{PLACEHOLDER_*}` tokens
 * as `PlaceholderToken` AST nodes instead of substituting strings before lexing.
 */
export function tokenizeWithPlaceholders(markdown: string|Marked.Marked.Token[],
                                         substitutions?: Map<string, string>): Marked.Marked.Token[] {
  const rawMarkdown = typeof markdown === 'string' ? markdown : markdown.map(token => token.raw).join('');
  validateSubstitutions(rawMarkdown, substitutions);
  if (typeof markdown !== 'string' && !rawMarkdown.includes('{PLACEHOLDER_')) {
    return markdown;
  }
  const markedInstance = new Marked.Marked.Marked({
    extensions: [placeholderExtension],
  });
  return markedInstance.lexer(rawMarkdown);
}

interface OpenFence {
  char: '`'|'~';
  len: number;
  indent: string;
  maxValidIndent: number;
  hasValidCloseAhead?: boolean;
}

// CommonMark §4.5 forbids backticks in backtick info strings (also rejecting
// inline codespans like ```foo```), whereas tilde info strings may contain tildes.
const FENCE_PATTERN = /^([ \t]*)(`{3,}(?=[^`]*$)|~{3,})([^\r]*)(\r?)$/;

/**
 * Computes the column width of leading indentation using CommonMark §2.2
 * 4-column tab stops.
 */
function measureIndentWidth(whitespace: string): number {
  let width = 0;
  for (const ch of whitespace) {
    width += ch === '\t' ? 4 - (width % 4) : 1;
  }
  return width;
}

/**
 * Counts valid closing fences at `indentWidth <= openFence.maxValidIndent` ahead
 * of an over-indented closing candidate until EOF or a matching-or-longer tagged
 * opening fence.
 *
 * An odd count means a later valid closing fence already closes `openFence`
 * (so the over-indented line is literal code content); an even count means
 * later bare fences pair with each other so `openFence` has no valid closer.
 *
 * Intentional trade-off: an unclosed, untagged trailing fence (such as an
 * untagged block mid-stream) temporarily flips parity until its closing fence
 * arrives; tagged openers stop lookahead cleanly, avoiding a full block parser.
 */
function hasEvenValidClosingFencesAhead(
    lines: readonly string[],
    startIndex: number,
    openFence: OpenFence,
    ): boolean {
  let validClosingCount = 0;

  for (let i = startIndex; i < lines.length; i++) {
    const match = FENCE_PATTERN.exec(lines[i]);
    if (!match) {
      continue;
    }

    const [, indent, fence, info] = match;
    if (fence[0] !== openFence.char || fence.length < openFence.len ||
        measureIndentWidth(indent) > openFence.maxValidIndent) {
      continue;
    }

    // A matching-or-longer tagged opener starts a new outer code block, so any
    // closing fences past it belong to that block rather than `openFence`.
    if (/[^ \t]/.test(info)) {
      break;
    }

    validClosingCount += 1;
  }

  return validClosingCount % 2 === 0;
}

/**
 * Rewrites over-indented closing code fences (indented past 3 columns or the
 * opening fence's indent width, which CommonMark §4.5 rejects as literal code
 * content) back to their opening fence's indent. Uses a forward parity
 * lookahead so valid code blocks containing literal indented fences stay
 * intact, preserving line endings and idempotency.
 */
export function normalizeOverIndentedClosingFences(markdown: string): string {
  if (!markdown.includes('```') && !markdown.includes('~~~')) {
    return markdown;
  }

  const lines = markdown.split('\n');
  let changed = false;
  let openFence: OpenFence|null = null;

  for (let i = 0; i < lines.length; i++) {
    const match = FENCE_PATTERN.exec(lines[i]);
    if (!match) {
      continue;
    }

    const [, indent, fence, info, cr] = match;
    if (!openFence) {
      openFence = {
        char: fence[0] === '`' ? '`' : '~',
        len: fence.length,
        indent,
        maxValidIndent: Math.max(3, measureIndentWidth(indent)),
      };
      continue;
    }

    if (/[^ \t]/.test(info) || fence[0] !== openFence.char || fence.length < openFence.len) {
      continue;
    }

    if (measureIndentWidth(indent) <= openFence.maxValidIndent) {
      openFence = null;
    } else if (!openFence.hasValidCloseAhead) {
      if (hasEvenValidClosingFencesAhead(lines, i + 1, openFence)) {
        lines[i] = `${openFence.indent}${fence}${cr}`;
        changed = true;
        openFence = null;
      } else {
        openFence.hasValidCloseAhead = true;
      }
    }
  }

  return changed ? lines.join('\n') : markdown;
}

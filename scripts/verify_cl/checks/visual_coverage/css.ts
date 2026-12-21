// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import type * as postcss from 'postcss';
import safeParse from 'postcss-safe-parser';

import type {DiffBlock} from './diff.ts';
import {skipBalanced} from './ranges.ts';

export type BlockReason = 'visual'|'deletion-only'|'subtractive'|'whitespace-only'|'dead-custom-property-fallback'|
    'jslog-or-data-attribute'|'uistrings-reference'|'directive-wrapper'|'css-in-ts'|'no-template-change';

/**
 * Replaces `var(--name, fallback)` with `fallback` when `--name` is reported dead (unset), so
 * removing an unused custom-property hook compares equal to its inlined fallback. Scans left to
 * right and recurses into each fallback, which handles both sibling and nested `var()` calls.
 */
export async function inlineDeadVarFallbacks(text: string,
                                             isDead: (name: string) => Promise<boolean>): Promise<string> {
  const regex = /var\(\s*(--[\w-]+)\s*,/g;
  let result = '';
  let cursor = 0;
  for (let match = regex.exec(text); match; match = regex.exec(text)) {
    const openParen = match.index + 'var'.length;
    const end = skipBalanced(text, openParen, '(', ')');
    // The closing `)` is outside the diff block, so there is no complete fallback to inline.
    if (end === -1) {
      continue;
    }
    const fallback = await inlineDeadVarFallbacks(text.slice(match.index + match[0].length, end - 1), isDead);
    result += text.slice(cursor, match.index);
    result += (await isDead(match[1])) ? fallback.trim() : `${match[0]}${fallback})`;
    cursor = regex.lastIndex = end;
  }
  return result + text.slice(cursor);
}

interface CssItem {
  kind: 'selector'|'declaration';
  text: string;
  /** Nesting depth relative to the start of the diff block. */
  depth: number;
  /** Which `{...}` block of the diff block the item is in, numbered in order of appearance. */
  block: number;
  /** For a selector or at-rule, the block it opens. */
  opens?: number;
}

/**
 * Removes CSS comments from a diff block, including comments that start or end outside the
 * block. Continuation lines (` * text`) are dropped, but universal selectors such as `* {`,
 * `*,` or `*::before {` are kept.
 */
export function stripCssComments(text: string): string {
  let result = text.replace(/\/\*[\s\S]*?\*\//g, ' ');
  const unterminatedStart = result.indexOf('/*');
  if (unterminatedStart !== -1) {
    result = result.slice(0, unterminatedStart);
  }
  const unopenedEnd = result.indexOf('*/');
  if (unopenedEnd !== -1) {
    result = result.slice(unopenedEnd + 2);
  }
  return result.split('\n').filter(line => !/^\s*\*(\s|$)/.test(line) || /[{},;]/.test(line)).join('\n');
}

interface ParsedCss {
  items: CssItem[];
  /**
   * Whether some CSS text, other than whitespace, comments and braces, did not parse into an item,
   * such as one line of a multi-line value.
   */
  unparsed: boolean;
  /** Whether every `{` in the text is closed in it and every `}` opened in it. */
  balanced: boolean;
  /** Whether the text is only a selector list and the `{` after it, such as `.a,\n.b {`. */
  selectorListHeader: boolean;
}

function isSelectorListHeader(text: string): boolean {
  const lines = text.split('\n').filter(line => line.trim());
  return lines.length > 0 &&
      lines.every((line, k) => (k === lines.length - 1 ? /^[^{};]*\{\s*$/ : /^[^{};]*,\s*$/).test(line));
}

/** Whether every `{` is closed and every `}` opened within the text, ignoring quoted strings. */
function bracesBalance(text: string): boolean {
  let depth = 0;
  for (const ch of text.replace(/(["'])(?:\\.|(?!\1)[^\\\n])*\1/g, '')) {
    if (ch === '{') {
      depth++;
    } else if (ch === '}' && --depth < 0) {
      return false;
    }
  }
  return depth === 0;
}

/** Parses a diff fragment into selectors and declarations with their nesting. */
function cssItems(lines: readonly string[]): ParsedCss {
  const text = stripCssComments(lines.join('\n'));
  const items: CssItem[] = [];
  let blockCount = 0;
  let unparsed = false;
  const normalize = (value: string): string => value.replace(/\s+/g, ' ').trim();
  // `safeParse` puts text it can't parse into the `raws` around the nodes it does parse.
  const checkRaw = (raw: unknown): void => {
    unparsed ||= typeof raw === 'string' && /[^\s{};]/.test(raw);
  };
  const visit = (container: postcss.Container, depth: number, block: number): void => {
    checkRaw(container.raws.after);
    container.each(node => {
      checkRaw(node.raws.before);
      if (node.type === 'decl') {
        checkRaw(node.raws.between?.replace(/^\s*:/, ''));
        const value = normalize(node.value) + (node.important ? ' !important' : '');
        items.push({kind: 'declaration', text: `${node.prop}: ${value}`, depth, block});
      } else if (node.type === 'rule' || node.type === 'atrule') {
        const opens = ++blockCount;
        const selectors = node.type === 'rule' ? node.selectors : [`@${node.name} ${node.params}`];
        for (const selector of selectors) {
          items.push({kind: 'selector', text: normalize(selector), depth, block, opens});
        }
        if (node.nodes) {
          visit(node, depth + 1, opens);
        }
      }
    });
  };
  visit(safeParse(text), 0, 0);
  return {items, unparsed, balanced: bracesBalance(text), selectorListHeader: isSelectorListHeader(text)};
}

/**
 * Classifies one changed block of a `.css` file. Removing whole rules or selectors from a selector
 * list, whitespace or comment-only edits, and inlining fallbacks of unset custom properties
 * (`var(--dead, X)` -> `X`) are treated as non-visual. Removing declarations from a rule that stays
 * is visual: unlike whole rules, which are mostly dead-CSS cleanups, such removals often change
 * how a live element looks. Added items must match removed items in the same order and at the same
 * nesting depth, so moving declarations between rules or in or out of `@media` blocks, and
 * reordering declarations, count as visual.
 */
export async function classifyCssBlock(
    block: Pick<DiffBlock, 'removed'|'added'>,
    isDead: (name: string) => Promise<boolean> = async () => false,
    ): Promise<BlockReason> {
  const addedCss = cssItems(block.added.map(entry => entry.text));
  const removedCss = cssItems(block.removed.map(entry => entry.text));
  // Text that parses to nothing, such as one line of a multi-line value, may still be visual. So
  // may a block with a `{` or `}` whose partner is outside the block: such edits can change which
  // rule or at-rule applies to unchanged lines (removing an `@media {` wrapper, moving a `}`,
  // merging two rules), and `safeParse` hides that by closing open blocks and skipping stray `}`.
  // The one exception is editing the selector list right before a `{` that both sides keep.
  const sameStructure =
      (addedCss.balanced && removedCss.balanced) || (addedCss.selectorListHeader && removedCss.selectorListHeader);
  if (addedCss.unparsed || removedCss.unparsed || !sameStructure) {
    return 'visual';
  }
  const added = addedCss.items;
  const rawRemoved = removedCss.items;
  // A removed declaration is from a rule that stays unless the block also removes the rule's selector.
  const removedRuleBodies = new Set(rawRemoved.map(item => item.opens));
  const fromKeptRule = (item: CssItem): boolean => item.kind === 'declaration' && !removedRuleBodies.has(item.block);
  if (added.length === 0) {
    return rawRemoved.some(fromKeptRule) ? 'visual' : rawRemoved.length > 0 ? 'deletion-only' : 'whitespace-only';
  }
  // Removed declarations are also compared with the fallbacks of unset custom properties inlined,
  // so `var(--unset, X)` -> `X` pairs up. `raw` keeps the text as written.
  const removed = await Promise.all(
      rawRemoved.map(async item => ({
                       ...item,
                       text: item.kind === 'declaration' ? await inlineDeadVarFallbacks(item.text, isDead) : item.text,
                     })));
  // Whether some pair only matched after inlining, which makes the block a fallback cleanup.
  let usedFallback = false;
  const available = removed.map((item, index) => ({...item, raw: rawRemoved[index].text, used: false}));
  let next = 0;
  // Added and removed blocks must pair up one to one, so declarations cannot move between rules.
  const addedToRemoved = new Map<number, number>();
  const removedToAdded = new Map<number, number>();
  const sameBlock = (addedBlock: number, removedBlock: number): boolean =>
      (addedToRemoved.get(addedBlock) ?? removedBlock) === removedBlock &&
      (removedToAdded.get(removedBlock) ?? addedBlock) === addedBlock;
  // An added item pairs with a removed one when both sit in paired blocks at the same depth, open
  // paired blocks (if both open one), have the same text before or after inlining unset custom
  // properties, and have the same kind.
  const canPair = (item: CssItem, candidate: CssItem&{raw: string}): boolean => {
    const samePlace = candidate.depth === item.depth && sameBlock(item.block, candidate.block);
    const opensSameBlock =
        item.opens === undefined || candidate.opens === undefined || sameBlock(item.opens, candidate.opens);
    const sameText = candidate.raw === item.text || candidate.text === item.text;
    return samePlace && opensSameBlock && sameText && candidate.kind === item.kind;
  };
  for (const item of added) {
    const index = available.findIndex((candidate, k) => k >= next && canPair(item, candidate));
    if (index === -1) {
      return 'visual';
    }
    const match = available[index];
    match.used = true;
    for (const [addedBlock, removedBlock] of [[item.block, match.block], [item.opens, match.opens]]) {
      if (addedBlock !== undefined && removedBlock !== undefined) {
        addedToRemoved.set(addedBlock, removedBlock);
        removedToAdded.set(removedBlock, addedBlock);
      }
    }
    usedFallback ||= match.raw !== item.text;
    next = index + 1;
  }
  // A rule whose selector was re-added (for example a one-line rule edit) is kept, too.
  const keptAfterAll = (item: CssItem): boolean => item.kind === 'declaration' && removedToAdded.has(item.block);
  if (available.some(item => !item.used && (fromKeptRule(item) || keptAfterAll(item)))) {
    return 'visual';
  }
  if (usedFallback) {
    return 'dead-custom-property-fallback';
  }
  return available.every(item => item.used) && removed.length === added.length ? 'whitespace-only' : 'subtractive';
}

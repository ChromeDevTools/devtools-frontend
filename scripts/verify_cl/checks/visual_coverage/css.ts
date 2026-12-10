// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import type * as postcss from 'postcss';
import safeParse from 'postcss-safe-parser';

import type {DiffBlock} from './diff.ts';

export type BlockReason = 'visual'|'deletion-only'|'subtractive'|'whitespace-only'|'dead-custom-property-fallback'|
    'jslog-or-data-attribute'|'uistrings-reference'|'directive-wrapper'|'css-in-ts'|'no-template-change';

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
  return {items, unparsed};
}

/**
 * Classifies one changed block of a `.css` file. Removing whole rules or selectors from a selector
 * list and whitespace or comment-only edits are treated as non-visual. Removing declarations from a rule that stays
 * is visual: unlike whole rules, which are mostly dead-CSS cleanups, such removals often change
 * how a live element looks. Added items must match removed items in the same order and at the same
 * nesting depth, so moving declarations between rules or in or out of `@media` blocks, and
 * reordering declarations, count as visual.
 */
export async function classifyCssBlock(block: Pick<DiffBlock, 'removed'|'added'>): Promise<BlockReason> {
  const addedCss = cssItems(block.added.map(entry => entry.text));
  const removedCss = cssItems(block.removed.map(entry => entry.text));
  // Text that parses to nothing, such as one line of a multi-line value, may still be visual.
  if (addedCss.unparsed || removedCss.unparsed) {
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
  const removed = rawRemoved;
  const available = removed.map((item, index) => ({...item, raw: rawRemoved[index].text, used: false}));
  let next = 0;
  // Added and removed blocks must pair up one to one, so declarations cannot move between rules.
  const addedToRemoved = new Map<number, number>();
  const removedToAdded = new Map<number, number>();
  const sameBlock = (addedBlock: number, removedBlock: number): boolean =>
      (addedToRemoved.get(addedBlock) ?? removedBlock) === removedBlock &&
      (removedToAdded.get(removedBlock) ?? addedBlock) === addedBlock;
  // An added item pairs with a removed one when both sit in paired blocks at the same depth, open
  // paired blocks (if both open one), have the same text, and have the same kind.
  const canPair = (item: CssItem, candidate: CssItem&{raw: string}): boolean => {
    const samePlace = candidate.depth === item.depth && sameBlock(item.block, candidate.block);
    const opensSameBlock =
        item.opens === undefined || candidate.opens === undefined || sameBlock(item.opens, candidate.opens);
    const sameText = candidate.text === item.text;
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
    next = index + 1;
  }
  // A rule whose selector was re-added (for example a one-line rule edit) is kept, too.
  const keptAfterAll = (item: CssItem): boolean => item.kind === 'declaration' && removedToAdded.has(item.block);
  if (available.some(item => !item.used && (fromKeptRule(item) || keptAfterAll(item)))) {
    return 'visual';
  }
  return available.every(item => item.used) && removed.length === added.length ? 'whitespace-only' : 'subtractive';
}

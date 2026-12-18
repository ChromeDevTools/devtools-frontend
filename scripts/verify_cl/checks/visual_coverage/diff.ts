// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {parsePatch} from 'diff';

import {normalizeRepoRelPath} from '../../../gn_deps_verifier/utils/gn_label.ts';

/** A run of consecutive removed and/or added lines in a unified diff hunk. */
export interface DiffBlock {
  /** Removed lines with their 1-based line numbers in the base file. */
  removed: Array<{line: number, text: string}>;
  /** Added lines with their 1-based line numbers in the head file. */
  added: Array<{line: number, text: string}>;
  /** 1-based head-file line where the block starts (the line after a pure deletion). */
  newAnchor: number;
}

export interface FileDiff {
  path: string;
  isNew: boolean;
  isDeleted: boolean;
  blocks: DiffBlock[];
}

function stripDiffPathPrefix(rawPath: string|undefined): string|null {
  const trimmed = (rawPath ?? '').split('\t')[0].trim();
  if (!trimmed || trimmed === '/dev/null') {
    return null;
  }
  return normalizeRepoRelPath(trimmed.replace(/^[ab]\//, ''));
}

function stripCarriageReturn(line: string): string {
  return line.endsWith('\r') ? line.slice(0, -1) : line;
}

/**
 * Parses a unified diff (`git diff`, `difflib.unified_diff`, any context size) into per-file
 * blocks of consecutive changed lines. Builds on `parsePatch` from the `diff` package, which
 * `diff_coverage.ts` also uses, so both checks read diffs the same way.
 */
export function parseUnifiedDiff(diffText: string): FileDiff[] {
  const files: FileDiff[] = [];
  for (const patch of parsePatch(diffText)) {
    const oldPath = stripDiffPathPrefix(patch.oldFileName);
    const newPath = stripDiffPathPrefix(patch.newFileName);
    const filePath = newPath ?? oldPath;
    if (!filePath || patch.hunks.length === 0) {
      continue;
    }
    const file: FileDiff = {path: filePath, isNew: oldPath === null, isDeleted: newPath === null, blocks: []};
    for (const hunk of patch.hunks) {
      // `parsePatch` already moves the start of a zero-length side to the next real line.
      let oldLine = hunk.oldStart;
      let newLine = hunk.newStart;
      let block: DiffBlock|null = null;
      for (const rawLine of hunk.lines) {
        const marker = rawLine[0];
        const text = stripCarriageReturn(rawLine.slice(1));
        if (marker === '-') {
          block ??= {removed: [], added: [], newAnchor: newLine};
          block.removed.push({line: oldLine++, text});
        } else if (marker === '+') {
          block ??= {removed: [], added: [], newAnchor: newLine};
          block.added.push({line: newLine++, text});
        } else if (marker !== '\\') {
          // Context line. The `\ No newline at end of file` marker is neither side.
          if (block) {
            file.blocks.push(block);
            block = null;
          }
          oldLine++;
          newLine++;
        }
      }
      if (block) {
        file.blocks.push(block);
      }
    }
    files.push(file);
  }
  return files;
}

/** Builds a diff that adds every line of `content` to a new file at `relPath`. */
export function synthesizeNewFileDiff(relPath: string, content: string): FileDiff {
  const lines = content.split('\n').map(stripCarriageReturn);
  if (lines.at(-1) === '') {
    lines.pop();
  }
  return {
    path: normalizeRepoRelPath(relPath),
    isNew: true,
    isDeleted: false,
    blocks: lines.length ? [{removed: [], added: lines.map((text, i) => ({line: i + 1, text})), newAnchor: 1}] : [],
  };
}

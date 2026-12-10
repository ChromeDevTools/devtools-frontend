// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as path from 'node:path';

import type {DiffBlock} from '../../checks/visual_coverage/diff.ts';
import type {VisualCoverageRepo} from '../../checks/visual_coverage/types.ts';

export {parseUnifiedDiff, synthesizeNewFileDiff} from '../../checks/visual_coverage/diff.ts';

/** Builds a diff block whose removed and added lines start at line 1. */
export function block(removed: string[], added: string[]): Pick<DiffBlock, 'removed'|'added'> {
  return {
    removed: removed.map((text, i) => ({line: i + 1, text})),
    added: added.map((text, i) => ({line: i + 1, text})),
  };
}

/** Returns an in-memory repository with the given head (and optional base) files. */
export function memoryRepo(files: Record<string, string>, options: {
  base?: Record<string, string>,
  definedProperties?: string[],
} = {}): VisualCoverageRepo {
  return {
    async readFile(relPath) {
      return files[relPath] ?? null;
    },
    async readBaseFile(relPath) {
      return options.base?.[relPath] ?? null;
    },
    async listDir(relDir) {
      return Object.keys(files)
          .filter(file => path.posix.dirname(file) === relDir)
          .map(file => path.posix.basename(file));
    },
    async isCustomPropertyDefined(name) {
      return options.definedProperties?.includes(name) ?? false;
    },
    async findFilesContaining(needles) {
      return Object.entries(files)
          .filter(([, content]) => needles.some(needle => content.includes(needle)))
          .map(([file]) => file)
          .sort();
    },
  };
}

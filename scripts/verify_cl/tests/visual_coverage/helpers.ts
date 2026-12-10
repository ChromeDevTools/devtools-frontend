// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import type {DiffBlock} from '../../checks/visual_coverage/diff.ts';

export {parseUnifiedDiff, synthesizeNewFileDiff} from '../../checks/visual_coverage/diff.ts';

/** Builds a diff block whose removed and added lines start at line 1. */
export function block(removed: string[], added: string[]): Pick<DiffBlock, 'removed'|'added'> {
  return {
    removed: removed.map((text, i) => ({line: i + 1, text})),
    added: added.map((text, i) => ({line: i + 1, text})),
  };
}

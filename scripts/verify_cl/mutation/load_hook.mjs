// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

/**
 * Node `--import` loader hook used during mutation test runs to swap a single compiled
 * module in memory without modifying `out/<target>/gen/` on disk.
 *
 * When Node loads the `file://` URL matching `DEVTOOLS_MUTATE_URL`, this hook reads the
 * transpiled mutant from the temp file at `DEVTOOLS_MUTATE_FILE` and short-circuits disk
 * loading; all other imports delegate to `nextLoad()`.
 */
import * as fs from 'node:fs';
import {registerHooks} from 'node:module';

registerHooks({
  load(url, context, nextLoad) {
    const sourceFile = process.env.DEVTOOLS_MUTATE_FILE;
    if (sourceFile && url === process.env.DEVTOOLS_MUTATE_URL) {
      return {
        format: 'module',
        source: fs.readFileSync(sourceFile, 'utf-8'),
        shortCircuit: true,
      };
    }
    return nextLoad(url, context);
  },
});

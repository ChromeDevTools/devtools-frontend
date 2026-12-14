// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

export interface PropertyFailure {
  numRuns: number;
  seed: number;
  numShrinks: number;
  /** The shrunk counterexample, serialized for display. */
  counterexample: string;
  /** The value thrown by the failing property predicate. */
  error: unknown;
}

const FAST_CHECK_FRAME = /node_modules[/\\]fast-check[/\\]/;

/**
 * Builds a concise error for a failed fast-check property: a summary of the
 * run, the shrunk counterexample, the cause message, and a next step. The
 * stack keeps the frames of the thrown error but drops fast-check internals
 * (on POSIX and Windows paths), so the first frame is the failing test line.
 */
export function createPropertyFailureError(failure: PropertyFailure): Error {
  const {error} = failure;
  const causeMessage = error instanceof Error ? error.message : String(error);
  const message = [
    `Property failed after ${failure.numRuns} run(s) (seed: ${failure.seed}, shrunk ${failure.numShrinks} time(s))`,
    `  Counterexample: ${failure.counterexample}`,
    `  Error: ${causeMessage}`,
    `  Next step: re-run this test to reproduce deterministically (seed ${
        failure.seed} is fixed), or copy the counterexample into a focused unit test to debug and fix.`,
  ].join('\n');
  const result = new Error(message);
  if (error instanceof Error && error.stack) {
    const frames =
        error.stack.split('\n').filter(line => line.trimStart().startsWith('at ') && !FAST_CHECK_FRAME.test(line));
    if (frames.length > 0) {
      result.stack = `Error: ${message}\n${frames.join('\n')}`;
    }
  }
  return result;
}

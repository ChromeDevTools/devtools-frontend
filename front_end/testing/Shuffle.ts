// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

/**
 * Returns a deterministic Mulberry32 PRNG producing floats in `[0, 1)`.
 */
export function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 0x100000000;
  };
}

/**
 * Shuffles `items` in place using Fisher-Yates and returns `items`.
 */
export function shuffleInPlace<T>(items: T[], random: () => number): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

/**
 * Derives an independent PRNG seed for suite shuffling from the user's `seed`
 * so file-order shuffling and suite-order shuffling do not cancel out. Uses
 * XOR rather than an additive offset because Mulberry32 advances its state by
 * a fixed additive step.
 */
export function deriveSuiteSeed(seed: number): number {
  return (seed ^ 0x5bd1e995) >>> 0;
}

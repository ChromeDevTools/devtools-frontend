// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

export const CHECKED_DIRS = ['front_end/panels', 'front_end/ui'] as const;

export const SCREENSHOT_CALL = 'assertScreenshot(';

/** Reads repository state for one side (head) of a change, plus optional base-side contents. */
export interface VisualCoverageRepo {
  /** Returns head contents of a repository-relative file, or `null` if it does not exist. */
  readFile(relPath: string): Promise<string|null>;
  /** Returns base contents of a repository-relative file, if known. */
  readBaseFile?(relPath: string): Promise<string|null>;
  /** Returns the file names (not paths) directly inside a repository-relative directory. */
  listDir(relDir: string): Promise<string[]>;
  /**
   * Returns whether a CSS custom property (for example `--foo`) is assigned anywhere in
   * the head tree. When omitted, a removed `var(--foo, fallback)` is assumed dead.
   */
  isCustomPropertyDefined?(name: string): Promise<boolean>;
  /**
   * Returns repository-relative paths of `.ts`/`.css` files under `front_end/` (including tests)
   * that contain any of `needles`. Used to find users of shared stylesheets. When omitted,
   * shared-stylesheet coverage is not resolved.
   */
  findFilesContaining?(needles: readonly string[]): Promise<string[]>;
}

export interface ScreenshotCoverage {
  covered: boolean;
  /**
   * `component` when `<Component>.test.ts` has a screenshot, `directory` when falling back to
   * sibling tests, `shared` when a shared stylesheet is covered by tests of the components
   * that use it.
   */
  scope: 'component'|'directory'|'shared'|'none';
  candidates: string[];
  screenshotTests: string[];
}

export function stem(fileName: string): string {
  return fileName.replace(/\.(css|ts)$/, '');
}

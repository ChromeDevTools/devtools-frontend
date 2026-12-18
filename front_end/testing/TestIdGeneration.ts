// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

const replacements: Record<string, string|undefined> = {
  '\n': '_lf_',
  '\r': '_cr_',
  '\t': '_tab_',
  '\x00': '_null_',
  '\x07': '_bell_',
};

const nonPrintRegex = /[^\x20-\x7E]/ug;

// Windows wrapper scripts (run_*.bat) pass --isolated-script-test-filter through
// cmd.exe without quotes when a test ID has no spaces, so escape cmd metacharacters.
export const SHELL_META_REPLACEMENTS: Record<string, string> = {
  '"': '_dblquote_',
  '<': '_lt_',
  '>': '_gt_',
  '&': '_amp_',
  '|': '_pipe_',
  '^': '_caret_',
  '%': '_pct_',
};

function replaceNonPrintable(str: string) {
  return str.replace(nonPrintRegex, match => {
    return replacements[match] !== undefined ? replacements[match] : '';
  });
}

export function escapeTestIdBlock(block: string): string {
  return replaceNonPrintable(block.toLowerCase())
      .replace(/["<>&|^%]/g, match => SHELL_META_REPLACEMENTS[match])
      .replace(/\s+/g, '_')
      .replace(/:/g, '_');
}

/**
 * Build test ID is like the test ID used on the CLI but the path part of it is
 * an absolute path to the build dir.
 */
export function computeBuildTestId(file: string, titlePath: string[]): string {
  const blocks = titlePath.map(escapeTestIdBlock);
  const caseName = blocks.join(':');
  const exactTestId = `${file}:${caseName}`;
  return exactTestId;
}

export function generateExactTestId(
    genDir: string,
    file: string,
    titlePath: string[],
    sourceDir?: string,
    ): {
  exactTestId: string,
  coarseName: string,
  fineName: string,
  caseName: string,
} {
  const blocks = titlePath.map(escapeTestIdBlock);
  const caseName = blocks.join(':');

  const normalizedGenDir = genDir.replace(/\\/g, '/');
  const normalizedFile = file.replace(/\\/g, '/');

  let relativeSourceFileName = normalizedFile;
  let isCompiledFromGenDir = false;
  if (normalizedFile.startsWith(normalizedGenDir)) {
    relativeSourceFileName = normalizedFile.substring(normalizedGenDir.length);
    if (relativeSourceFileName.startsWith('/')) {
      relativeSourceFileName = relativeSourceFileName.substring(1);
    }
    isCompiledFromGenDir = true;
  } else if (sourceDir) {
    const normalizedSourceDir = sourceDir.replace(/\\/g, '/');
    if (normalizedFile.startsWith(normalizedSourceDir)) {
      relativeSourceFileName = normalizedFile.substring(normalizedSourceDir.length);
      if (relativeSourceFileName.startsWith('/')) {
        relativeSourceFileName = relativeSourceFileName.substring(1);
      }
    }
  }

  if (isCompiledFromGenDir || !sourceDir) {
    relativeSourceFileName = relativeSourceFileName.replace(/\.js$/, '.ts');
  }

  const parsedPath = relativeSourceFileName.split('/');
  const fineName = parsedPath.pop() || '';
  const coarseName = parsedPath.length > 0 ? `${parsedPath.join('/')}/` : '';
  const exactTestId = `${relativeSourceFileName}:${caseName}`;
  if (exactTestId.length >= 512) {
    throw new Error(`Test ID is too long (${exactTestId.length}): ${exactTestId}`);
  }
  return {exactTestId, coarseName, fineName, caseName};
}

export function formatFailedTestsSummary(failedTestIds: Iterable<string>): string {
  const ids = Array.from(failedTestIds);
  if (ids.length === 0) {
    return '';
  }
  return `\nFailed tests (${ids.length}):\n${
      ids.map(id => `  ${id}`).join('\n')}\n\nTo rerun:\n  scripts/tools/dt.py test ${ids.join(' ')}\n\n`;
}

export function checkForDuplicateTestIds(testIds: Iterable<string>): void {
  const seenTestIds = new Set<string>();
  for (const testId of testIds) {
    if (seenTestIds.has(testId)) {
      throw new Error(`Duplicate test ${testId}`);
    }
    seenTestIds.add(testId);
  }
}

export function listContainsTestOrSuite(list: Iterable<string>, testId: string): boolean {
  for (const item of list) {
    if (testId === item || testId.startsWith(`${item}:`)) {
      return true;
    }
  }
  return false;
}

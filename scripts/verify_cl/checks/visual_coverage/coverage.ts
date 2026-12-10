// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as path from 'node:path';

import {resolveSharedStylesheetCoverage} from './shared_stylesheets.ts';
import {CHECKED_DIRS, SCREENSHOT_CALL, type ScreenshotCoverage, stem, type VisualCoverageRepo} from './types.ts';

function isUnderCheckedDir(relPath: string): boolean {
  return CHECKED_DIRS.some(dir => relPath.startsWith(`${dir}/`));
}

/** Returns `css`/`lit` for files this check inspects, or `null` for out-of-scope files. */
export function visualFileKind(relPath: string): 'css'|'lit'|null {
  if (!isUnderCheckedDir(relPath) || relPath.includes('/fixtures/') || relPath.includes('/testing/')) {
    return null;
  }
  if (relPath.endsWith('.css')) {
    return 'css';
  }
  if (relPath.endsWith('.ts') && !relPath.endsWith('.test.ts') && !relPath.endsWith('.d.ts') &&
      !relPath.endsWith('-meta.ts') && !relPath.endsWith('.test.api.ts')) {
    return 'lit';
  }
  return null;
}

async function componentNamesForFile(relPath: string, entries: readonly string[],
                                     repo: VisualCoverageRepo): Promise<string[]> {
  const fileName = path.posix.basename(relPath);
  const fileStem = stem(fileName);
  if (fileName.endsWith('.ts')) {
    return [fileStem];
  }
  const tsSources = entries.filter(entry => visualFileKind(`${path.posix.dirname(relPath)}/${entry}`) === 'lit');
  const names = new Set(tsSources.filter(entry => stem(entry).toLowerCase() === fileStem.toLowerCase()).map(stem));
  const importSpecifier = `./${fileName}.js`;
  const dir = path.posix.dirname(relPath);
  for (const entry of tsSources) {
    if (names.has(stem(entry))) {
      continue;
    }
    const content = await repo.readFile(`${dir}/${entry}`);
    if (content?.includes(importSpecifier)) {
      names.add(stem(entry));
    }
  }
  return [...names].sort();
}

/**
 * Resolves `assertScreenshot(` coverage for a changed component file: `<Component>.test.ts`
 * (for `.css`, components are matched by name or by importing `./<file>.css.js`), falling back
 * to every sibling `*.test.ts` when no component test exists or none of them has a screenshot.
 */
export async function resolveScreenshotCoverage(relPath: string,
                                                repo: VisualCoverageRepo): Promise<ScreenshotCoverage> {
  const dir = path.posix.dirname(relPath);
  const entries = await repo.listDir(dir);
  const testFiles = entries.filter(entry => entry.endsWith('.test.ts')).sort();
  const componentNames = await componentNamesForFile(relPath, entries, repo);
  const componentTests = componentNames.map(name => `${name}.test.ts`).filter(name => testFiles.includes(name));
  const withScreenshot = async(names: readonly string[]): Promise<string[]> => {
    const found: string[] = [];
    for (const name of names) {
      const content = await repo.readFile(`${dir}/${name}`);
      if (content?.includes(SCREENSHOT_CALL)) {
        found.push(`${dir}/${name}`);
      }
    }
    return found;
  };
  if (componentTests.length > 0) {
    const screenshotTests = await withScreenshot(componentTests);
    if (screenshotTests.length > 0) {
      return {
        covered: true,
        scope: 'component',
        candidates: componentTests.map(name => `${dir}/${name}`),
        screenshotTests,
      };
    }
  }
  // Fall back to sibling tests: shared sub-components are often captured by a parent view's screenshot.
  const siblingScreenshotTests = await withScreenshot(testFiles);
  const local: ScreenshotCoverage = {
    covered: siblingScreenshotTests.length > 0,
    scope: testFiles.length > 0 ? 'directory' : 'none',
    candidates: testFiles.map(name => `${dir}/${name}`),
    screenshotTests: siblingScreenshotTests,
  };
  if (local.covered || !relPath.endsWith('.css')) {
    return local;
  }
  return await resolveSharedStylesheetCoverage(relPath, repo) ?? local;
}

const MAX_LISTED_TESTS = 5;

/** Describes which tests were searched for screenshots, listing at most a few of them. */
export function describeSearchedTests(filePath: string, coverage: ScreenshotCoverage): string {
  if (coverage.candidates.length === 0) {
    return `any *.test.ts in ${path.posix.dirname(filePath)}`;
  }
  const more = coverage.candidates.length - MAX_LISTED_TESTS;
  const list = coverage.candidates.slice(0, MAX_LISTED_TESTS).join(', ') + (more > 0 ? ` and ${more} more` : '');
  return coverage.scope === 'shared' ? `tests of components that use this shared stylesheet (${list})` :
                                       `the component test or its sibling tests (${list})`;
}

// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as path from 'node:path';

import {SCREENSHOT_CALL, type ScreenshotCoverage, stem, type VisualCoverageRepo} from './types.ts';

const MAX_SHARED_CANDIDATE_TESTS = 500;

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Returns the names a module binds to `./<fileName>.js`, for example `inspectorCommonStyles`
 * for `import inspectorCommonStyles from './inspectorCommon.css.js'` or
 * `export {default as fooStyles} from './foo.css.js'`.
 */
export function stylesheetBindings(source: string, fileName: string): string[] {
  const specifier = `['"]\\./${escapeRegExp(fileName)}\\.js['"]`;
  const names = new Set<string>();
  for (const match of source.matchAll(new RegExp(`import\\s+(\\w+)\\s+from\\s+${specifier}`, 'g'))) {
    names.add(match[1]);
  }
  for (const match of source.matchAll(
           new RegExp(`export\\s*\\{\\s*default\\s+as\\s+(\\w+)\\s*\\}\\s*from\\s+${specifier}`, 'g'))) {
    names.add(match[1]);
  }
  return [...names].sort();
}

/**
 * Returns `renderElementIntoDOM` option names under which a testing helper injects one of
 * `bindings`, for example `includeCommonStyles` for `UI.inspectorCommonStyles`.
 */
export function testingHelperOptionsFor(source: string, bindings: readonly string[]): string[] {
  const options = new Set<string>();
  for (const binding of bindings) {
    for (const match of source.matchAll(new RegExp(`\\.${escapeRegExp(binding)}\\b`, 'g'))) {
      const before = source.slice(Math.max(0, (match.index ?? 0) - 400), match.index);
      const option = [...before.matchAll(/renderOptions\.(\w+)/g)].at(-1)?.[1];
      if (option) {
        options.add(option);
      }
    }
  }
  return [...options].sort();
}

/** Whether `source`, the content of `file`, imports the stylesheet at `relPath` by a relative path. */
function importsStylesheet(file: string, source: string, relPath: string): boolean {
  const pattern = new RegExp(`['"]([^'"]*/${escapeRegExp(path.posix.basename(relPath))}\\.js)['"]`, 'g');
  return [...source.matchAll(pattern)].some(match => path.posix.join(path.posix.dirname(file), match[1]) ===
                                                `${relPath}.js`);
}

/**
 * Resolves coverage for a stylesheet that other directories use, either directly
 * (`import x from '../foo/foo.css.js'`) or through the module barrel (`foo.ts` re-exports it).
 * The stylesheet is covered when a screenshot test exists for a component that uses it, a
 * screenshot test references it, or a screenshot test passes the testing-helper option that
 * injects it. Returns `null` for stylesheets that are not shared or have no such tests.
 */
export async function resolveSharedStylesheetCoverage(relPath: string,
                                                      repo: VisualCoverageRepo): Promise<ScreenshotCoverage|null> {
  if (!repo.findFilesContaining) {
    return null;
  }
  const dir = path.posix.dirname(relPath);
  const fileName = path.posix.basename(relPath);
  const importers = (await repo.findFilesContaining([
                      `/${fileName}.js'`,
                      `/${fileName}.js"`,
                    ])).filter(file => file !== relPath && !file.endsWith('.test.ts'));
  const barrel = `${dir}/${path.posix.basename(dir)}.ts`;
  const outside: string[] = [];
  for (const file of importers) {
    if (path.posix.dirname(file) !== dir && importsStylesheet(file, (await repo.readFile(file)) ?? '', relPath)) {
      outside.push(file);
    }
  }
  const bindings = new Set<string>();
  if (importers.includes(barrel)) {
    for (const name of stylesheetBindings((await repo.readFile(barrel)) ?? '', fileName)) {
      bindings.add(name);
    }
  }
  if (outside.length === 0 && bindings.size === 0) {
    return null;
  }
  const users = new Set(outside);
  const testOptions = new Set<string>();
  const referencingTests = new Set<string>();
  if (bindings.size > 0) {
    for (const file of await repo.findFilesContaining([...bindings].map(name => `.${name}`))) {
      if (file.endsWith('.test.ts')) {
        referencingTests.add(file);
      } else if (file.startsWith('front_end/testing/')) {
        for (const option of testingHelperOptionsFor((await repo.readFile(file)) ?? '', [...bindings])) {
          testOptions.add(option);
        }
      } else if (path.posix.dirname(file) !== dir) {
        users.add(file);
      }
    }
  }
  if (testOptions.size > 0) {
    for (const file of await repo.findFilesContaining([...testOptions].map(option => `${option}: true`))) {
      if (file.endsWith('.test.ts')) {
        referencingTests.add(file);
      }
    }
  }
  const candidates = new Set(referencingTests);
  const listings = new Map<string, Promise<string[]>>();
  for (const user of users) {
    const userDir = path.posix.dirname(user);
    let listing = listings.get(userDir);
    if (!listing) {
      listing = repo.listDir(userDir);
      listings.set(userDir, listing);
    }
    const testName = `${stem(path.posix.basename(user))}.test.ts`;
    if ((await listing).includes(testName)) {
      candidates.add(`${userDir}/${testName}`);
    }
  }
  // With no tests of its users, keep the stylesheet's own directory result instead.
  if (candidates.size === 0) {
    return null;
  }
  const sorted = [...candidates].sort().slice(0, MAX_SHARED_CANDIDATE_TESTS);
  const screenshotTests: string[] = [];
  for (const candidate of sorted) {
    if ((await repo.readFile(candidate))?.includes(SCREENSHOT_CALL)) {
      screenshotTests.push(candidate);
    }
  }
  return {covered: screenshotTests.length > 0, scope: 'shared', candidates: sorted, screenshotTests};
}

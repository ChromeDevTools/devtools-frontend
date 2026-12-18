// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as childProcess from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {stripVTControlCharacters} from 'node:util';

export type SuiteName = 'api'|'unit'|'node-unit'|'e2e'|'for-agents'|'ai-evals'|'perf'|'scripts';

export const FAST_CHANGED_SUITES: ReadonlySet<SuiteName> = new Set(['unit', 'node-unit', 'scripts']);

export interface SuiteRunSummary {
  runner: SuiteName;
  files: string[];
  repeat: number;
  shuffleSeed?: number;
  ok: boolean;
  replayCommand: string;
  failureOutput?: string;
}

export interface TestRunnerSummary {
  ok: boolean;
  repeat: number;
  shuffleSeed?: number;
  runs: SuiteRunSummary[];
  skippedTestFiles: string[];
  inputErrors: string[];
}

export interface FrontendNodeRoutingOptions {
  nodeUnitTests: boolean;
  debug: boolean;
  autoWatch: boolean;
  isLuci: boolean;
  isolatedScriptTestOutput?: string;
}

/**
 * Returns whether `front_end/` foundation tests should run in Node alongside Karma.
 *
 * Always enabled under explicit `--node-unit-tests`. Otherwise enabled by default only for
 * local interactive runs (disabled under debug/watch modes, LUCI CI, and isolated script
 * output capture so CI shards do not duplicate ResultDB test IDs or overwrite output files).
 */
export function shouldIncludeFrontendInNode(options: FrontendNodeRoutingOptions): boolean {
  return options.nodeUnitTests ||
      (!options.debug && !options.autoWatch && !options.isLuci && !options.isolatedScriptTestOutput);
}

/**
 * Returns the default repository-relative test paths when `./dt test` runs
 * without explicit positional arguments or `--changed`.
 *
 * Under `--node-unit-tests`, omits `test/e2e` so bare invocations do not start
 * the E2E suite.
 */
export function defaultTestPaths(options: {nodeUnitTests: boolean}): readonly string[] {
  return options.nodeUnitTests ? ['front_end'] : ['front_end', 'test/e2e'];
}

/**
 * Returns whether a test suite is active for the given runner flags.
 *
 * `--node-unit-tests` disables browser-backed `front_end` suites (`unit` and
 * `api`) while keeping `node-unit` (and `scripts` under `--changed`) active.
 * `--changed` restricts execution to `FAST_CHANGED_SUITES`.
 */
export function isSuiteActive(suiteName: SuiteName, options: {nodeUnitTests: boolean, changed: boolean}): boolean {
  if (options.nodeUnitTests && (suiteName === 'unit' || suiteName === 'api')) {
    return false;
  }
  if (options.changed && !FAST_CHANGED_SUITES.has(suiteName)) {
    return false;
  }
  return true;
}

/**
 * Controls how `test/run.ts` handles a test file (passed on the CLI or discovered by
 * `--changed`, as opposed to a glob expansion like `front_end/**\/*.test.ts`) that does not
 * belong to any active suite.
 */
export interface UnmatchedTestPolicy {
  /**
   * File belongs to a suite excluded by the active flags (for example, a Karma-only test
   * under `--node-unit-tests`, or an E2E test under `--changed`).
   * - `'error'` (local explicit runs): fail fast so running `--node-unit-tests <KarmaTest>`
   *   does not exit 0 without executing the requested test.
   * - `'skip'` (`--changed` and LUCI): skip the file and continue, because `--changed`
   *   intentionally skips slow suites and LUCI flake detection passes every modified test file
   *   to `--node-unit-tests` even when a CL only edits Karma tests.
   */
  excludedSuite: 'skip'|'error';

  /**
   * File is not registered in any suite's `BUILD.gn` manifest. `'warn'` under `--changed`
   * (reminding the caller to run `./dt check-gn --dry-run <file>`); `'error'` when passed explicitly.
   */
  unwiredTest: 'warn'|'error';

  /**
   * Match excluded suites by directory path instead of reading their generated `tests.txt`
   * manifests. True under `--changed` so checkouts that do not build slow suites (such as
   * `test/perf` or `test/ai_evals` in Chromium) do not fail with `ENOENT`.
   */
  matchExcludedSuitesByPathOnly: boolean;
}

/**
 * Returns whether a repository-relative POSIX path points to `test/harness` or a fixture
 * file inside it (driven by `scripts/test_harness.py` rather than `./dt test`).
 */
export function isHarnessFixturePath(repoRelPath: string): boolean {
  return repoRelPath === 'test/harness' || repoRelPath.startsWith('test/harness/');
}

/**
 * Returns whether a repository-relative POSIX path is a Node-only `front_end/` property test.
 */
export function isFrontendPropertyTestPath(repoRelPath: string): boolean {
  return repoRelPath.startsWith('front_end/') && repoRelPath.endsWith('.property.test.ts');
}

/**
 * Builds the unmatched-test handling policy for a test runner invocation based on
 * `--changed` discovery mode and the LUCI CI environment.
 */
export function buildUnmatchedTestPolicy(options: {changed: boolean, isLuci: boolean}): UnmatchedTestPolicy {
  return {
    excludedSuite: options.changed || options.isLuci ? 'skip' : 'error',
    unwiredTest: options.changed ? 'warn' : 'error',
    matchExcludedSuitesByPathOnly: options.changed,
  };
}

/**
 * Classifies a test file that matched no active suite into a skip, warning, or error action.
 *
 * Precedence: explicit `test/harness/` fixtures always error; files matching an excluded suite
 * follow `policy.excludedSuite`; remaining unwired files follow `policy.unwiredTest`.
 */
export function classifyUnmatchedTest(input: {
  repoRelPath: string,
  matchesExcludedSuite: boolean,
  nodeUnitEnabled: boolean,
  policy: UnmatchedTestPolicy,
}): {kind: 'skip'}|{
  kind: 'warn'|'error', message: string,
}
{
  const {repoRelPath, matchesExcludedSuite, nodeUnitEnabled, policy} = input;
  if (isHarnessFixturePath(repoRelPath)) {
    return {
      kind: 'error',
      message: `Test '${
          repoRelPath}' is a test harness fixture driven by scripts/test_harness.py and is not run by ./dt test.`,
    };
  }
  const isExcluded = matchesExcludedSuite || (!nodeUnitEnabled && isFrontendPropertyTestPath(repoRelPath));
  if (isExcluded) {
    if (policy.excludedSuite === 'skip') {
      return {kind: 'skip'};
    }
    return {
      kind: 'error',
      message: `Test '${
          repoRelPath}' belongs to a suite not enabled by the current flags (use --node-unit-tests for Node-only tests, or omit it for Karma tests).`,
    };
  }
  if (policy.unwiredTest === 'warn') {
    return {
      kind: 'warn',
      message: `Skipping unwired or excluded test file '${repoRelPath}' — run ./dt check-gn --dry-run ${
          repoRelPath} to check BUILD.gn wiring`,
    };
  }
  return {
    kind: 'error',
    message:
        `No test suite matched '${repoRelPath}' — run ./dt check-gn --dry-run ${repoRelPath} to check BUILD.gn wiring`,
  };
}

function resolveBaseRef(rootDir: string, baseRef?: string): string {
  const explicit = baseRef?.trim();
  if (explicit) {
    return explicit;
  }
  const upstream = childProcess.spawnSync(
      'git',
      ['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{upstream}'],
      {cwd: rootDir, encoding: 'utf-8'},
  );
  if (!upstream.error && upstream.status === 0 && upstream.stdout.trim()) {
    return upstream.stdout.trim();
  }
  return 'origin/main';
}

function gitStdout(rootDir: string, args: string[]): string {
  const result = childProcess.spawnSync('git', args, {cwd: rootDir, encoding: 'utf-8'});
  if (result.error) {
    throw new Error(`Failed to run git ${args.join(' ')}: ${result.error.message}. Pass explicit test files instead.`);
  }
  if ((result.status ?? 1) !== 0) {
    const detail = result.stderr.trim() || `exit code ${result.status ?? 1}`;
    throw new Error(`git ${args.join(' ')} failed (${detail}). Pass explicit test files instead.`);
  }
  return result.stdout;
}

/**
 * Discovers added, copied, modified, renamed, and untracked repo-relative POSIX
 * file paths compared against the merge-base with `baseRef` (or upstream / `origin/main`).
 */
export function discoverChangedFiles(rootDir: string, baseRef?: string): string[] {
  const resolvedBase = resolveBaseRef(rootDir, baseRef);
  const mergeBase = gitStdout(rootDir, ['merge-base', 'HEAD', resolvedBase]).trim();
  const diffOutput = gitStdout(rootDir, ['diff', '--relative', '--name-only', '-z', '--diff-filter=ACMR', mergeBase]);
  const untrackedOutput = gitStdout(rootDir, ['ls-files', '--others', '--exclude-standard', '-z']);

  const changed = new Set<string>();
  for (const output of [diffOutput, untrackedOutput]) {
    for (const entry of output.split('\0')) {
      if (entry) {
        changed.add(entry.replaceAll('\\', '/'));
      }
    }
  }
  return Array.from(changed).sort();
}

/**
 * Returns whether a repository-relative path uses a recognized DevTools test file suffix.
 */
export function isCandidateTestFile(repoRelPath: string): boolean {
  return repoRelPath.endsWith('.test.ts') || repoRelPath.endsWith('.test.js') || repoRelPath.endsWith('.test.api.ts');
}

function siblingTestPaths(repoRelPath: string): string[] {
  if (repoRelPath.endsWith('.ts') && !repoRelPath.endsWith('.d.ts')) {
    return [`${repoRelPath.slice(0, -3)}.test.ts`];
  }
  if (repoRelPath.endsWith('.js') && !repoRelPath.endsWith('.css.js')) {
    const stem = repoRelPath.slice(0, -3);
    return [`${stem}.test.ts`, `${stem}.test.js`];
  }
  return [];
}

function readDirEntries(dir: string, cache: Map<string, Set<string>>): Set<string> {
  let entries = cache.get(dir);
  if (!entries) {
    try {
      entries = new Set(fs.readdirSync(dir));
    } catch (error: unknown) {
      if (error instanceof Error && 'code' in error && (error.code === 'ENOENT' || error.code === 'ENOTDIR')) {
        entries = new Set();
      } else {
        throw error;
      }
    }
    cache.set(dir, entries);
  }
  return entries;
}

/**
 * Resolves repo-relative changed file paths to candidate test files, including
 * changed test files directly and existing exact-case sibling `*.test.ts` /
 * `*.test.js` files for modified `.ts` and `.js` production files.
 */
export function resolveChangedTestFiles(rootDir: string, changedFiles: readonly string[]): string[] {
  const resolved = new Set<string>();
  const dirCache = new Map<string, Set<string>>();
  for (const relPath of changedFiles) {
    if (isCandidateTestFile(relPath)) {
      resolved.add(relPath);
      continue;
    }
    for (const sibling of siblingTestPaths(relPath)) {
      const siblingPath = path.join(rootDir, sibling);
      if (readDirEntries(path.dirname(siblingPath), dirCache).has(path.basename(siblingPath))) {
        resolved.add(sibling);
      }
    }
  }
  return Array.from(resolved).sort();
}

/**
 * Strips ANSI escape sequences from combined runner output and keeps the last `maxLines`
 * non-empty lines so structured summaries preserve assertion diffs and stack traces.
 */
export function formatFailureOutput(stdout: string, stderr: string, maxLines = 40): string {
  if (maxLines <= 0) {
    return '';
  }
  const combined = `${stripVTControlCharacters(stdout)}\n${stripVTControlCharacters(stderr)}`;
  const lines = combined.split(/\r?\n/).map(line => line.trimEnd()).filter(Boolean);
  return lines.slice(-maxLines).join('\n');
}

function quoteShellArg(arg: string): string {
  if (/^[A-Za-z0-9_./:@=+-]+$/.test(arg)) {
    return arg;
  }
  return `'${arg.replaceAll('\'', '\'\\\'\'')}'`;
}

/**
 * Formats a `./dt test` replay command for a single suite run.
 *
 * Includes `--node-unit-tests` only when `runner === 'node-unit'` so replaying a `front_end/`
 * foundation failure targets Node directly instead of also running Karma.
 */
export function formatReplayCommand(
    runner: SuiteName,
    repoRelFiles: readonly string[],
    repeat: number,
    shuffleSeed?: number,
    ): string {
  const parts = ['./dt test'];
  if (runner === 'node-unit') {
    parts.push('--node-unit-tests');
  }
  if (repeat > 1) {
    parts.push(`--repeat=${repeat}`);
  }
  if (shuffleSeed !== undefined) {
    parts.push(`--shuffle-seed=${shuffleSeed}`);
  }
  parts.push(...repoRelFiles.map(quoteShellArg));
  return parts.join(' ');
}

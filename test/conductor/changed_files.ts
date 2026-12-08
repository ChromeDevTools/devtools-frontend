// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as childProcess from 'node:child_process';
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

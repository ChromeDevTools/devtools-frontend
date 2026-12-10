// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {execFile} from 'node:child_process';
import * as path from 'node:path';
import {promisify} from 'node:util';

import {normalizeRepoRelPath} from '../../gn_deps_verifier/utils/gn_label.ts';

import type {VerifyFinding} from './run_tests.ts';
import {describeSearchedTests, resolveScreenshotCoverage, visualFileKind} from './visual_coverage/coverage.ts';
import {type BlockReason, classifyCssBlock} from './visual_coverage/css.ts';
import {type FileDiff, parseUnifiedDiff, synthesizeNewFileDiff} from './visual_coverage/diff.ts';
import {classifyLitBlock, isDirectiveWrapperOnly} from './visual_coverage/lit.ts';
import {
  findCssInTsRanges,
  findLitTemplateRanges,
  inRanges,
  type LineRange,
  normalizeCode,
} from './visual_coverage/ranges.ts';
import {createFileSystemRepo, readFileOrNull} from './visual_coverage/repo.ts';
import {CHECKED_DIRS, type ScreenshotCoverage, type VisualCoverageRepo} from './visual_coverage/types.ts';

const execFileAsync = promisify(execFile);

const GIT_MAX_BUFFER_BYTES = 32 * 1024 * 1024;

const REFERENCE = 'scripts/verify_cl/README.md#visual-coverage';

export type VisualCoverageCode = 'visual-change-without-screenshot';

export type VisualCoverageFinding = VerifyFinding<VisualCoverageCode>;

export type GitRunner = (cwd: string, args: readonly string[]) => Promise<string|null>;

export interface VisualFileAnalysis {
  path: string;
  kind: 'css'|'lit';
  visual: boolean;
  reasons: BlockReason[];
  coverage?: ScreenshotCoverage;
}

export interface VisualCoverageReport {
  warnings: VisualCoverageFinding[];
  files: VisualFileAnalysis[];
}

async function analyzeLitFile(diff: FileDiff, repo: VisualCoverageRepo,
                              isDead: (name: string) => Promise<boolean>): Promise<BlockReason[]> {
  const head = await repo.readFile(diff.path);
  if (head === null) {
    return [];
  }
  const headRanges = findLitTemplateRanges(head);
  const base = diff.isNew ? null : (await repo.readBaseFile?.(diff.path)) ?? null;
  const baseRanges = base !== null ? findLitTemplateRanges(base) : null;
  const reasons: BlockReason[] = [];
  const templateRemoved: string[] = [];
  const templateAdded: string[] = [];
  const headThemeRanges = findCssInTsRanges(head);
  const baseThemeRanges = base !== null ? findCssInTsRanges(base) : null;
  for (const block of diff.blocks) {
    if (headThemeRanges.length > 0 || baseThemeRanges?.length) {
      const themeAdded = block.added.filter(entry => inRanges(entry.line, headThemeRanges)).map(entry => entry.text);
      // Without base contents, a removed run is inside a theme when its head-side neighbors are.
      const anchorInTheme = block.added.length > 0 ?
          themeAdded.length > 0 :
          inRanges(block.newAnchor, headThemeRanges) && inRanges(block.newAnchor - 1, headThemeRanges);
      const themeRemoved = baseThemeRanges ?
          block.removed.filter(entry => inRanges(entry.line, baseThemeRanges)).map(entry => entry.text) :
          (anchorInTheme ? block.removed.map(entry => entry.text) : []);
      if (normalizeCode(themeAdded) !== normalizeCode(themeRemoved)) {
        reasons.push('css-in-ts');
        continue;
      }
    }
    const added = block.added.filter(entry => inRanges(entry.line, headRanges)).map(entry => entry.text);
    let removed: string[];
    if (baseRanges) {
      removed = block.removed.filter(entry => inRanges(entry.line, baseRanges)).map(entry => entry.text);
    } else {
      // Without base contents, a removed run is inside a template when its head-side neighbors are.
      const anchorInTemplate = block.added.length > 0 ?
          added.length > 0 :
          inRanges(block.newAnchor, headRanges) && inRanges(block.newAnchor - 1, headRanges);
      removed = anchorInTemplate ? block.removed.map(entry => entry.text) : [];
    }
    reasons.push(await classifyLitBlock(removed, added, isDead));
    templateRemoved.push(...removed);
    templateAdded.push(...added);
  }
  if (!reasons.includes('visual')) {
    return reasons;
  }
  // With base contents, compare whole-file template text so diff alignment of moved lines does not matter.
  const linesIn = (source: string, ranges: readonly LineRange[]): string[] =>
      source.split('\n').filter((_line, index) => inRanges(index + 1, ranges));
  const wrapperOnly = base !== null && baseRanges ?
      isDirectiveWrapperOnly(linesIn(base, baseRanges), linesIn(head, headRanges)) :
      isDirectiveWrapperOnly(templateRemoved, templateAdded);
  return wrapperOnly ? reasons.map(reason => reason === 'visual' ? 'directive-wrapper' : reason) : reasons;
}

/**
 * Analyzes parsed diffs for visual `.css` / Lit template edits under `front_end/panels/` and
 * `front_end/ui/`, and returns non-blocking warnings for components without screenshot tests.
 */
export async function analyzeVisualCoverage(diffs: readonly FileDiff[],
                                            repo: VisualCoverageRepo): Promise<VisualCoverageReport> {
  const deadCache = new Map<string, Promise<boolean>>();
  const isDead = (name: string): Promise<boolean> => {
    let cached = deadCache.get(name);
    if (!cached) {
      cached = repo.isCustomPropertyDefined ? repo.isCustomPropertyDefined(name).then(defined => !defined) :
                                              Promise.resolve(true);
      deadCache.set(name, cached);
    }
    return cached;
  };

  const files: VisualFileAnalysis[] = [];
  const warnings: VisualCoverageFinding[] = [];
  for (const diff of [...diffs].sort((a, b) => a.path.localeCompare(b.path))) {
    const kind = visualFileKind(diff.path);
    if (!kind || diff.isDeleted || diff.blocks.length === 0) {
      continue;
    }
    const reasons = kind === 'css' ? await Promise.all(diff.blocks.map(block => classifyCssBlock(block, isDead))) :
                                     await analyzeLitFile(diff, repo, isDead);
    const visual = reasons.includes('visual') || reasons.includes('css-in-ts');
    const analysis: VisualFileAnalysis = {path: diff.path, kind, visual, reasons};
    files.push(analysis);
    if (!visual) {
      continue;
    }
    const coverage = await resolveScreenshotCoverage(diff.path, repo);
    analysis.coverage = coverage;
    if (coverage.covered) {
      continue;
    }
    const where = kind === 'css' ? 'CSS' : reasons.includes('css-in-ts') ? 'CSS-in-TS' : 'Lit template';
    const searched = describeSearchedTests(diff.path, coverage);
    warnings.push({
      code: 'visual-change-without-screenshot',
      file: diff.path,
      message: `Visual ${where} change, but no assertScreenshot( found in ${searched}. ` +
          'Consider adding a screenshot test (see test/unit/README.md#screenshot-tests).',
      reference: REFERENCE,
    });
  }
  return {warnings, files};
}

async function defaultRunGit(cwd: string, args: readonly string[]): Promise<string|null> {
  try {
    const {stdout} = await execFileAsync('git', [...args], {cwd, encoding: 'utf-8', maxBuffer: GIT_MAX_BUFFER_BYTES});
    return stdout;
  } catch {
    return null;
  }
}

async function resolveMergeBase(rootDir: string, runGit: GitRunner): Promise<string|null> {
  const upstreamBase = await runGit(rootDir, ['merge-base', 'HEAD', '@{upstream}']);
  if (upstreamBase?.trim()) {
    return upstreamBase.trim();
  }
  const mainBase = await runGit(rootDir, ['merge-base', 'HEAD', 'origin/main']);
  return mainBase?.trim() || null;
}

async function loadGitDiffs(rootDir: string, runGit: GitRunner): Promise<{diffs: FileDiff[], mergeBase: string}|null> {
  const mergeBase = await resolveMergeBase(rootDir, runGit);
  if (!mergeBase) {
    return null;
  }
  const [diffOut, untrackedOut] = await Promise.all([
    runGit(rootDir,
           // Fixed prefixes, so that `diff.mnemonicPrefix` or `diff.noprefix` cannot change the paths.
           [
             'diff',
             '--relative',
             '-U0',
             '--no-color',
             '--no-ext-diff',
             '--no-renames',
             '--src-prefix=a/',
             '--dst-prefix=b/',
             mergeBase,
             '--',
             ...CHECKED_DIRS,
           ]),
    runGit(rootDir, ['ls-files', '--others', '--exclude-standard', '-z', '--', ...CHECKED_DIRS]),
  ]);
  const diffs = parseUnifiedDiff(diffOut ?? '');
  // A file removed from the index and recreated untracked is in both lists; keep its real diff.
  const diffPaths = new Set(diffs.map(diff => diff.path));
  for (const relPath of (untrackedOut ?? '').split('\0').filter(Boolean).map(normalizeRepoRelPath)) {
    if (diffPaths.has(relPath) || !visualFileKind(relPath)) {
      continue;
    }
    const content = await readFileOrNull(path.join(rootDir, relPath));
    if (content !== null) {
      diffs.push(synthesizeNewFileDiff(relPath, content));
    }
  }
  return {diffs, mergeBase};
}

export interface CheckVisualCoverageOptions {
  /** Unified diff to analyze instead of git merge-base discovery (used by `PRESUBMIT.py`). */
  diffText?: string;
  runGit?: GitRunner;
}

/**
 * Runs the static visual coverage check. Uses `options.diffText` when given, otherwise diffs
 * the working tree against the git merge-base; returns no warnings outside a git checkout.
 */
export async function checkVisualCoverage(rootDir: string,
                                          options: CheckVisualCoverageOptions = {}): Promise<VisualCoverageReport> {
  const resolvedRoot = path.resolve(rootDir);
  if (options.diffText !== undefined) {
    return await analyzeVisualCoverage(parseUnifiedDiff(options.diffText), createFileSystemRepo(resolvedRoot));
  }
  const runGit = options.runGit ?? defaultRunGit;
  const loaded = await loadGitDiffs(resolvedRoot, runGit);
  if (!loaded || loaded.diffs.length === 0) {
    return {warnings: [], files: []};
  }
  const repo = createFileSystemRepo(
      resolvedRoot, async relPath => await runGit(resolvedRoot, ['show', `${loaded.mergeBase}:./${relPath}`]));
  return await analyzeVisualCoverage(loaded.diffs, repo);
}

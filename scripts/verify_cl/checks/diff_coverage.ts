// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {parsePatch} from 'diff';
import {execFile} from 'node:child_process';
import * as fs from 'node:fs';
import {createRequire} from 'node:module';
import * as path from 'node:path';
import {promisify} from 'node:util';
import type ts from 'typescript';

import {isNotFoundError} from '../../gn_deps_verifier/utils/error.ts';

const execFileAsync = promisify(execFile);
const GIT_DIFF_MAX_BUFFER_BYTES = 50 * 1024 * 1024;
const EXCLUDED_PATH_PREFIXES = [
  'front_end/generated/',
  'front_end/legacy_test_runner/',
];
const EXCLUDED_PATH_SEGMENTS = [
  '/testing/',
  '/fixtures/',
];
const EXCLUDED_FILE_SUFFIXES = [
  '.test.ts',
  '.test.api.ts',
  '.test.js',
  '.css.js',
  '.d.ts',
  '.docs.ts',
  '-meta.ts',
];
const EXCLUDED_BOOKKEEPING_FILES = new Set([
  'front_end/ui/visual_logging/KnownContextValues.ts',
  'front_end/core/host/UserMetricsEnums.ts',
]);

let typescript: typeof ts|undefined;

function loadTypeScript(): typeof ts {
  typescript ??= createRequire(import.meta.url)('typescript') as typeof ts;
  return typescript;
}

/**
 * Returns `true` for top-level statements that emit no executable code for Istanbul:
 * imports (including bare ordering imports like `import './SDKModel.js';`), re-exports,
 * interfaces, type aliases, empty statements, and ambient `declare` declarations.
 */
function isNonExecutableTopLevelStatement(tsModule: typeof ts, stmt: ts.Statement): boolean {
  if (tsModule.isImportDeclaration(stmt) || tsModule.isExportDeclaration(stmt) ||
      tsModule.isInterfaceDeclaration(stmt) || tsModule.isTypeAliasDeclaration(stmt) ||
      tsModule.isEmptyStatement(stmt)) {
    return true;
  }
  return tsModule.canHaveModifiers(stmt) &&
      (tsModule.getModifiers(stmt)?.some(modifier => modifier.kind === tsModule.SyntaxKind.DeclareKeyword) ?? false);
}

export interface AnalyzeOptions {
  rootDir: string;
  coverageFile: string;
  /** Optional path to a precomputed unified diff file instead of running `git diff`. */
  diffFile?: string;
}

export interface LineCoverageCounts {
  covered: number;
  total: number;
  /** Coverage percentage rounded to one decimal place, or `null` when `total === 0`. */
  pct: number|null;
}

export interface FileDiffCoverage {
  file: string;
  /**
   * `'imported'` when Karma's `coverage-final.json` has an entry (at least one executed test
   * imported the file); `'not_imported'` when no executed test imported it.
   */
  status: 'imported'|'not_imported';
  /**
   * Total `+` source lines added or modified in the diff (including comments, types, and blanks)
   * before intersecting with executable statements.
   */
  addedSourceLines: number;
  /** Executable statement lines within the diff that executed vs. total executable lines in the diff. */
  diffLines: LineCoverageCounts;
  /** Sorted 1-based line numbers of uncovered executable lines in the diff. */
  uncoveredLines: number[];
  /**
   * Whole-file executable line coverage from the same `coverage-final.json` (not `origin/main`),
   * or `null` when `status === 'not_imported'`.
   */
  fileLines: LineCoverageCounts|null;
}

export interface DiffCoverageReport {
  coverageFile: string;
  /**
   * `true` when any touched source or test file under `front_end/` or `inspector_overlay/`
   * has an mtime newer than `coverageFile`.
   */
  stale: boolean;
  summary: {
    touchedFiles: number,
    notImportedFiles: number,
    diffLines: LineCoverageCounts,
  };
  files: FileDiffCoverage[];
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function makeCounts(covered: number, total: number): LineCoverageCounts {
  const pct = total > 0 ? Number(((covered / total) * 100).toFixed(1)) : null;
  return {covered, total, pct};
}

function compareStrings(a: string, b: string): number {
  if (a < b) {
    return -1;
  }
  if (a > b) {
    return 1;
  }
  return 0;
}

function isCoverageRelevantSourceFile(repoRelPath: string): boolean {
  const normalized = repoRelPath.replaceAll('\\', '/');
  if (!normalized.startsWith('front_end/') && !normalized.startsWith('inspector_overlay/')) {
    return false;
  }
  return normalized.endsWith('.ts') || normalized.endsWith('.js') || normalized.endsWith('.mjs');
}

/**
 * Narrows Karma's `coveragePreprocessors` patterns to production source files so
 * `not_imported` excludes non-JS assets, tests, `testing/`, `generated/`, `fixtures/`,
 * `front_end/legacy_test_runner/`, `.docs.ts`, `-meta.ts`, `.css.js`, `.d.ts`, and
 * VE/UMA constant registries (`KnownContextValues.ts`, `UserMetricsEnums.ts`).
 */
export function isInstrumentableProductionFile(repoRelPath: string): boolean {
  const normalized = repoRelPath.replaceAll('\\', '/');
  if (!isCoverageRelevantSourceFile(normalized)) {
    return false;
  }
  if (normalized.startsWith('front_end/third_party/') && !normalized.startsWith('front_end/third_party/i18n/')) {
    return false;
  }
  return !EXCLUDED_BOOKKEEPING_FILES.has(normalized) &&
      !EXCLUDED_PATH_PREFIXES.some(prefix => normalized.startsWith(prefix)) &&
      !EXCLUDED_PATH_SEGMENTS.some(segment => normalized.includes(segment)) &&
      !EXCLUDED_FILE_SUFFIXES.some(suffix => normalized.endsWith(suffix));
}

/**
 * Returns `true` when `sourceText` contains no executable top-level statements (only comments,
 * imports, re-exports, interfaces, type aliases, or `declare` declarations), matching
 * barrel and type-only files that Istanbul omits from `coverage-final.json`.
 */
export function hasNoExecutableStatements(fileName: string, sourceText: string): boolean {
  const tsModule = loadTypeScript();
  const sourceFile = tsModule.createSourceFile(fileName, sourceText, tsModule.ScriptTarget.Latest, false);
  return sourceFile.statements.every(stmt => isNonExecutableTopLevelStatement(tsModule, stmt));
}

/**
 * Parses a unified diff and returns 1-based added line numbers keyed by normalized
 * repository-relative POSIX path, omitting deleted, binary, and deletion-only files.
 */
export function extractAddedSourceLinesFromPatch(unifiedDiff: string): Map<string, Set<number>> {
  const addedByFile = new Map<string, Set<number>>();
  for (const patch of parsePatch(unifiedDiff)) {
    if (patch.isDelete || patch.isBinary || !patch.newFileName || patch.newFileName === '/dev/null') {
      continue;
    }
    const filePath = patch.newFileName.replaceAll('\\', '/').replace(/^b\//, '').replace(/^(?:\.\/)+/, '');
    if (!filePath) {
      continue;
    }
    const lines = addedByFile.get(filePath) ?? new Set<number>();
    for (const hunk of patch.hunks) {
      let lineNo = hunk.newStart;
      for (const line of hunk.lines) {
        if (line.startsWith('+')) {
          lines.add(lineNo);
          lineNo++;
        } else if (line.startsWith(' ') || line === '') {
          lineNo++;
        }
      }
    }
    if (lines.size > 0) {
      addedByFile.set(filePath, lines);
    }
  }
  return addedByFile;
}

/**
 * Maps each valid 1-based `statementMap[id].start.line` to the minimum hit count across
 * all statements starting on that line so outer compound blocks do not mask uncovered
 * inner statements and multi-statement lines require every statement to execute.
 */
function buildLineHits(entry: unknown): Map<number, number> {
  const lineHits = new Map<number, number>();
  if (!isPlainObject(entry)) {
    return lineHits;
  }
  const statementMap = entry['statementMap'];
  const statements = entry['s'];
  if (!isPlainObject(statementMap) || !isPlainObject(statements)) {
    return lineHits;
  }
  for (const [id, location] of Object.entries(statementMap)) {
    if (!isPlainObject(location) || !isPlainObject(location['start'])) {
      continue;
    }
    const startLine = location['start']['line'];
    if (typeof startLine !== 'number' || !Number.isInteger(startLine) || startLine < 1) {
      continue;
    }
    const rawHits = statements[id];
    const hits = typeof rawHits === 'number' && Number.isFinite(rawHits) ? rawHits : 0;
    const previous = lineHits.get(startLine);
    lineHits.set(startLine, previous === undefined ? hits : Math.min(previous, hits));
  }
  return lineHits;
}

function countSourceLines(content: string): number {
  if (content.length === 0) {
    return 0;
  }
  const lines = content.split('\n');
  return content.endsWith('\n') ? lines.length - 1 : lines.length;
}

export async function readGitChanges(rootDir: string): Promise<{patchText: string, untrackedFiles: string[]}> {
  const gitOptions = {cwd: rootDir, encoding: 'utf-8' as const, maxBuffer: GIT_DIFF_MAX_BUFFER_BYTES};
  let baseRef = 'origin/main';
  try {
    await execFileAsync('git', ['rev-parse', '--verify', '--quiet', '@{upstream}'], gitOptions);
    baseRef = '@{upstream}';
  } catch {
    // Fall back to `origin/main` when the current branch has no configured upstream.
  }

  try {
    const {stdout: mergeBaseStdout} = await execFileAsync('git', ['merge-base', 'HEAD', baseRef], gitOptions);
    const mergeBase = mergeBaseStdout.trim();
    const [{stdout: patchText}, {stdout: untrackedStdout}] = await Promise.all([
      execFileAsync(
          'git',
          [
            'diff',
            '--no-ext-diff',
            '--no-color',
            '-U0',
            '--relative',
            '--src-prefix=a/',
            '--dst-prefix=b/',
            '--diff-filter=ACMR',
            mergeBase,
          ],
          gitOptions,
          ),
      execFileAsync('git', ['ls-files', '--others', '--exclude-standard', '-z'], gitOptions),
    ]);
    const untrackedFiles = untrackedStdout.split('\0').filter(Boolean).map(entry => entry.replaceAll('\\', '/'));
    return {patchText, untrackedFiles};
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`Failed to compute git diff against "${baseRef}". (${detail})`);
  }
}

/**
 * Intersects added lines in the current diff against Karma's Istanbul `coverage-final.json`
 * and reports per-file diff coverage, uncovered lines, whole-file line coverage, and whether
 * the coverage file is older than any touched source or test file on disk. Zero-statement
 * barrel and type-only files absent from `coverage-final.json` are omitted.
 */
export async function analyzeDiffCoverage(options: AnalyzeOptions): Promise<DiffCoverageReport> {
  const resolvedRoot = await fs.promises.realpath(path.resolve(options.rootDir));

  const [rawCoverage, coverageStat] =
      await Promise
          .all([
            fs.promises.readFile(options.coverageFile, 'utf-8'),
            fs.promises.stat(options.coverageFile),
          ])
          .catch((error: unknown) => {
            if (isNotFoundError(error)) {
              throw new Error(
                  `Coverage file not found: ${options.coverageFile}. Run ./dt test --coverage first to generate it.`);
            }
            throw error;
          });

  const parsedCoverage: unknown = JSON.parse(rawCoverage);
  if (!isPlainObject(parsedCoverage)) {
    throw new Error(`Expected coverage JSON object in ${options.coverageFile}.`);
  }

  const coverageMap = new Map<string, unknown>();
  for (const [rawKey, entry] of Object.entries(parsedCoverage)) {
    const relPath = path.relative(resolvedRoot, path.resolve(resolvedRoot, rawKey)).replaceAll('\\', '/');
    if (!relPath || relPath === '..' || relPath.startsWith('../') || path.isAbsolute(relPath)) {
      continue;
    }
    coverageMap.set(relPath, entry);
  }

  const {patchText, untrackedFiles} = options.diffFile !== undefined ?
      {patchText: await fs.promises.readFile(options.diffFile, 'utf-8'), untrackedFiles: []} :
      await readGitChanges(resolvedRoot);

  const addedByFile = extractAddedSourceLinesFromPatch(patchText);
  const untrackedProdFiles =
      untrackedFiles.filter(file => isInstrumentableProductionFile(file) && !addedByFile.has(file));
  const untrackedEntries = await Promise.all(untrackedProdFiles.map(async file => {
    const content = await fs.promises.readFile(path.join(resolvedRoot, file), 'utf-8');
    return [file, countSourceLines(content)] as const;
  }));
  for (const [file, lineCount] of untrackedEntries) {
    if (lineCount > 0) {
      addedByFile.set(file, new Set(Array.from({length: lineCount}, (_, i) => i + 1)));
    }
  }
  const touchedEntries = Array.from(addedByFile.entries())
                             .filter(([file]) => isInstrumentableProductionFile(file))
                             .sort(([a], [b]) => compareStrings(a, b));

  const stalenessCandidates =
      Array.from(new Set([...addedByFile.keys(), ...untrackedFiles])).filter(isCoverageRelevantSourceFile);
  const staleChecks = await Promise.all(stalenessCandidates.map(async file => {
    try {
      const fileStat = await fs.promises.stat(path.join(resolvedRoot, file));
      return fileStat.mtimeMs > coverageStat.mtimeMs;
    } catch (error: unknown) {
      if (isNotFoundError(error)) {
        return false;
      }
      throw error;
    }
  }));
  const stale = staleChecks.some(Boolean);

  const fileResults = await Promise.all(touchedEntries.map(async ([file, addedLines]) => {
    if (!coverageMap.has(file)) {
      try {
        const source = await fs.promises.readFile(path.join(resolvedRoot, file), 'utf-8');
        if (hasNoExecutableStatements(file, source)) {
          return null;
        }
      } catch (error: unknown) {
        if (!isNotFoundError(error)) {
          throw error;
        }
      }
      const entry: FileDiffCoverage = {
        file,
        status: 'not_imported',
        addedSourceLines: addedLines.size,
        diffLines: makeCounts(0, 0),
        uncoveredLines: [],
        fileLines: null,
      };
      return entry;
    }

    const lineHits = buildLineHits(coverageMap.get(file));
    const executable = Array.from(addedLines).sort((a, b) => a - b).filter(lineNo => lineHits.has(lineNo));
    const uncoveredLines = executable.filter(lineNo => (lineHits.get(lineNo) ?? 0) <= 0);
    const diffCovered = executable.length - uncoveredLines.length;
    const fileCovered = Array.from(lineHits.values()).filter(hits => hits > 0).length;

    const entry: FileDiffCoverage = {
      file,
      status: 'imported',
      addedSourceLines: addedLines.size,
      diffLines: makeCounts(diffCovered, executable.length),
      uncoveredLines,
      fileLines: makeCounts(fileCovered, lineHits.size),
    };
    return entry;
  }));

  const files = fileResults.filter((entry): entry is FileDiffCoverage => entry !== null);
  let totalDiffCovered = 0;
  let totalDiffLines = 0;
  let notImportedFiles = 0;
  for (const entry of files) {
    if (entry.status === 'not_imported') {
      notImportedFiles++;
    } else {
      totalDiffCovered += entry.diffLines.covered;
      totalDiffLines += entry.diffLines.total;
    }
  }

  return {
    coverageFile: options.coverageFile,
    stale,
    summary: {
      touchedFiles: files.length,
      notImportedFiles,
      diffLines: makeCounts(totalDiffCovered, totalDiffLines),
    },
    files,
  };
}

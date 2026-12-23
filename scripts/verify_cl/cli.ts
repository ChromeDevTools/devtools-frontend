// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as fs from 'node:fs';
import {enableCompileCache} from 'node:module';
import * as path from 'node:path';
import yargs from 'yargs';
import {hideBin} from 'yargs/helpers';

import {devtoolsPathRelativeToRoot, devtoolsRootPath, isInChromiumDirectory} from '../devtools_paths.js';
import {ENV, getEnvString} from '../env-utils.mjs';

import {type BuildGnDiff, checkBuildGnBoundary} from './checks/build_gn_boundary.ts';
import {
  analyzeDiffCoverage,
  type DiffCoverageReport,
  type LineCoverageCounts,
} from './checks/diff_coverage.ts';
import {runTestsCheck, type RunTestsReport, type VerifyFinding} from './checks/run_tests.ts';
import {checkVisualCoverage} from './checks/visual_coverage.ts';
import {type MutationReport, runMutationTesting} from './mutation/runner.ts';

const COVERAGE_ARTIFACT_REL_PATH = path.join('artifacts', 'karma-coverage', 'coverage-final.json');
const COVERAGE_REFERENCE = 'scripts/verify_cl/README.md#coverage';
const MUTATION_REFERENCE = 'scripts/verify_cl/README.md#mutate';

/**
 * Resolves GN build and `gen` directories matching `scripts/run_on_target.mjs`: honors
 * `DEVTOOLS_TARGET` (default `'Default'`) and falls back to `<chromiumRoot>/out/<target>`
 * when running against the default checkout root inside a full Chromium checkout.
 */
function resolveBuildDirs(rootDir: string): {outDir: string, genDir: string} {
  const target = getEnvString(ENV.TARGET, 'Default');
  const resolvedRoot = path.resolve(rootDir);
  let outDir = path.join(resolvedRoot, 'out', target);
  let genDir = path.join(outDir, 'gen');
  if (!fs.existsSync(outDir) && resolvedRoot === path.resolve(devtoolsRootPath())) {
    const {isInChromium, chromiumDirectory} = isInChromiumDirectory();
    if (isInChromium) {
      outDir = path.join(chromiumDirectory, 'out', target);
      genDir = path.join(outDir, 'gen', devtoolsPathRelativeToRoot());
    }
  }
  return {outDir, genDir};
}

function resolveCoverageFile(rootDir: string): {coverageFile: string, displayPath: string} {
  const {outDir} = resolveBuildDirs(rootDir);
  const coverageFile = path.join(outDir, COVERAGE_ARTIFACT_REL_PATH);
  const displayPath = path.relative(path.resolve(rootDir), coverageFile).replaceAll('\\', '/');
  return {coverageFile, displayPath};
}

function readPositionalFiles(value: unknown): string[] {
  return Array.isArray(value) ? value.map(String) : [];
}

function isBuildGnDiff(value: unknown): value is BuildGnDiff {
  return typeof value === 'object' && value !== null && 'path' in value && typeof value.path === 'string' &&
      'baseContent' in value && (value.baseContent === null || typeof value.baseContent === 'string') &&
      'headContent' in value && typeof value.headContent === 'string';
}

function parseBuildGnDiffs(rawText: string, filePath: string): BuildGnDiff[] {
  const parsed: unknown = JSON.parse(rawText);
  if (!Array.isArray(parsed) || !parsed.every(isBuildGnDiff)) {
    throw new Error(
        `Invalid --build-gn-boundary-diffs payload in "${filePath}": ` +
            'expected a JSON array of {path: string, baseContent: string|null, headContent: string}.',
    );
  }
  return parsed;
}

function formatLineCounts(counts: LineCoverageCounts): string {
  const pct = counts.pct === null ? 'n/a' : `${counts.pct}%`;
  return `${counts.covered}/${counts.total} (${pct})`;
}

/** Collapses sorted 1-based line numbers into compact ranges (for example, `[3, 4, 5, 8]` -> `'3-5, 8'`). */
function formatLineRanges(lines: readonly number[]): string {
  const ranges: string[] = [];
  let index = 0;
  while (index < lines.length) {
    const start = lines[index];
    let end = start;
    while (index + 1 < lines.length && lines[index + 1] === end + 1) {
      index++;
      end = lines[index];
    }
    ranges.push(start === end ? `${start}` : `${start}-${end}`);
    index++;
  }
  return ranges.join(', ');
}

function formatCoverageSection(coverage: DiffCoverageReport): string[] {
  const {touchedFiles, notImportedFiles, diffLines} = coverage.summary;
  if (touchedFiles === 0) {
    return ['  Coverage: 0 production files touched'];
  }
  const notImportedSuffix = notImportedFiles > 0 ? `, ${notImportedFiles} not imported` : '';
  const lines = [
    `  Coverage: ${formatLineCounts(diffLines)} diff lines across ${touchedFiles} file(s)${notImportedSuffix}`,
  ];
  for (const entry of coverage.files) {
    lines.push(`    ${entry.file}`);
    if (entry.status === 'not_imported') {
      lines.push(`      not imported (${entry.addedSourceLines} added line(s))`);
      continue;
    }
    const filePart = entry.fileLines ? `, file ${formatLineCounts(entry.fileLines)}` : '';
    lines.push(`      diff ${formatLineCounts(entry.diffLines)}${filePart}`);
    if (entry.uncoveredLines.length > 0) {
      lines.push(`      uncovered: ${formatLineRanges(entry.uncoveredLines)}`);
    }
  }
  return lines;
}

const MAX_MUTATION_SNIPPET_LENGTH = 100;

function formatMutationSnippet(text: string): string {
  const collapsed = text.replace(/\s+/g, ' ').trim();
  if (collapsed.length <= MAX_MUTATION_SNIPPET_LENGTH) {
    return collapsed;
  }
  return `${collapsed.slice(0, MAX_MUTATION_SNIPPET_LENGTH - 3)}...`;
}

function formatMutationSection(mutation: Extract<MutationReport, {status: 'ok'}>): string[] {
  const cappedSuffix = mutation.capped ? ' (capped)' : '';
  const lines = [`  Mutation: ${mutation.killed}/${mutation.tested} killed${cappedSuffix}`];
  for (const survivor of mutation.survivors) {
    const original = formatMutationSnippet(survivor.original);
    const replacement = formatMutationSnippet(survivor.replacement);
    const change = replacement ? `${original} => ${replacement}` : original;
    lines.push(`    ${survivor.file}:${survivor.line} — ${survivor.description} (${change})`);
  }
  return lines;
}

/**
 * Runs advisory diff-scoped mutation testing and converts precondition skips or runtime
 * errors into non-blocking warnings so `--mutate` never fails a CL.
 */
async function runMutationCheck(rootDir: string): Promise<{report?: MutationReport, warning?: VerifyFinding}> {
  let outDisplayPath = 'out';
  try {
    const {outDir, genDir} = resolveBuildDirs(rootDir);
    outDisplayPath = path.relative(path.resolve(rootDir), outDir).replaceAll('\\', '/') || '.';
    const report = await runMutationTesting({rootDir, outDir, genDir});
    if (report.status === 'skipped') {
      return {
        report,
        warning: {
          code: 'mutation-skipped',
          file: outDisplayPath,
          message: report.reason,
          reference: MUTATION_REFERENCE,
        },
      };
    }
    return {report};
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      warning: {
        code: 'mutation-error',
        file: outDisplayPath,
        message,
        reference: MUTATION_REFERENCE,
      },
    };
  }
}

function formatHumanReport(options: {
  findings: readonly VerifyFinding[],
  warnings: readonly VerifyFinding[],
  executedTestFiles?: readonly string[],
  coverage?: DiffCoverageReport,
  mutation?: MutationReport,
}): string {
  const {findings, warnings, executedTestFiles, coverage, mutation} = options;
  const warningSuffix = warnings.length > 0 ? `, ${warnings.length} warning(s)` : '';
  const header = findings.length === 0 ? `verify-cl: PASS (0 errors${warningSuffix})` :
                                         `verify-cl: FAIL (${findings.length} error(s)${warningSuffix})`;
  const lines = [header];
  for (const finding of findings) {
    lines.push(`  ${finding.file} (${finding.code}): ${finding.message.replaceAll('\n', '\n    ')}`);
    lines.push(`    Reference: ${finding.reference}`);
  }
  for (const warning of warnings) {
    lines.push(`  WARNING ${warning.file} (${warning.code}): ${warning.message}`);
    lines.push(`    Reference: ${warning.reference}`);
  }
  if (executedTestFiles && executedTestFiles.length > 0) {
    lines.push(`  Ran ${executedTestFiles.length} test file(s): ${executedTestFiles.join(', ')}`);
  }
  if (coverage) {
    lines.push(...formatCoverageSection(coverage));
  }
  if (mutation?.status === 'ok') {
    lines.push(...formatMutationSection(mutation));
  }
  return lines.join('\n');
}

async function main(): Promise<void> {
  enableCompileCache();

  // Disable yargs' process.exit() so stdout/stderr flush cleanly and parse errors exit 2 rather
  // than yargs' default exit 1 (which is reserved for verification findings).
  let parseFailed = false;
  const argv = yargs(hideBin(process.argv))
                   .scriptName('dt verify-cl')
                   .command('$0 [files...]', 'Run static and optional test verification checks',
                            builder => {
                              return builder.positional('files', {
                                type: 'string',
                                array: true,
                                description: 'Explicit test files or directories to run (requires --run-tests)',
                              });
                            })
                   .strict()
                   .exitProcess(false)
                   .version(false)
                   .option('json', {
                     type: 'boolean',
                     default: false,
                     description: 'Output machine-readable JSON report',
                   })
                   .option('root', {
                     type: 'string',
                     requiresArg: true,
                     default: path.resolve(import.meta.dirname, '../..'),
                     description: 'Repository root directory',
                   })
                   .option('run-tests', {
                     type: 'boolean',
                     default: false,
                     description: 'Run changed or explicit tests across unit, node-unit, and script suites',
                   })
                   .option('repeat', {
                     type: 'number',
                     requiresArg: true,
                     defaultDescription: '3',
                     description: 'Number of test repetitions when --run-tests is set (integer >= 1)',
                   })
                   .option('shuffle-seed', {
                     type: 'number',
                     requiresArg: true,
                     description: 'Deterministic shuffle seed in [0, 0xffffffff] when --run-tests is set',
                   })
                   .option('skip-ninja', {
                     type: 'boolean',
                     default: false,
                     description: 'Pass --skip-ninja to the test runner when --run-tests is set',
                   })
                   .option('coverage', {
                     type: 'boolean',
                     default: false,
                     description: 'Report Karma diff and whole-file coverage (generates coverage when ' +
                         'combined with --run-tests; otherwise reads existing on-disk coverage-final.json)',
                   })
                   .option('build-gn-boundary-diffs', {
                     type: 'string',
                     requiresArg: true,
                     description: 'JSON file of BUILD.gn {path, baseContent, headContent} diffs for ' +
                         'build-gn-boundary instead of git merge-base discovery',
                   })
                   .option('visual-coverage-diff', {
                     type: 'string',
                     requiresArg: true,
                     description: 'Unified diff file for the visual-coverage check instead of git merge-base discovery',
                   })
                   .option('only', {
                     type: 'string',
                     requiresArg: true,
                     choices: ['build-gn-boundary', 'visual-coverage'],
                     description: 'Run only the named static check',
                   })
                   .option('mutate', {
                     type: 'boolean',
                     default: false,
                     description: 'Run advisory diff-scoped mutation testing against Node foundation unit tests',
                   })
                   .check(parsed => {
                     if (Array.isArray(parsed.only)) {
                       throw new Error('--only may only be specified once.');
                     }
                     if (parsed.only !== undefined && (parsed['run-tests'] || parsed.coverage || parsed.mutate)) {
                       throw new Error('--only cannot be combined with --run-tests, --coverage or --mutate.');
                     }
                     const files = readPositionalFiles(parsed['files']);
                     const hasTestRunnerFlags = parsed.repeat !== undefined || parsed['shuffle-seed'] !== undefined ||
                         parsed['skip-ninja'] || files.length > 0;
                     if (hasTestRunnerFlags && !parsed['run-tests']) {
                       throw new Error(
                           'Positional [files...], --repeat, --shuffle-seed, and --skip-ninja require --run-tests.',
                       );
                     }
                     if (parsed.repeat !== undefined && (!Number.isInteger(parsed.repeat) || parsed.repeat < 1)) {
                       throw new Error('--repeat must be an integer >= 1.');
                     }
                     const shuffleSeed = parsed['shuffle-seed'];
                     if (shuffleSeed !== undefined &&
                         (!Number.isInteger(shuffleSeed) || shuffleSeed < 0 || shuffleSeed > 0xffffffff)) {
                       throw new Error('--shuffle-seed must be an integer between 0 and 4294967295 (0xffffffff).');
                     }
                     return true;
                   })
                   .fail((message, err) => {
                     parseFailed = true;
                     const output = err instanceof Error ? err.message : message;
                     if (output) {
                       process.stderr.write(`${output}\n`);
                     }
                     process.exitCode = 2;
                   })
                   .parseSync();

  if (parseFailed || ('help' in argv && Boolean(argv.help))) {
    return;
  }

  try {
    const buildGnBoundaryDiffsPath = argv['build-gn-boundary-diffs'];
    const buildGnBoundaryDiffs = buildGnBoundaryDiffsPath !== undefined ?
        parseBuildGnDiffs(
            await fs.promises.readFile(path.resolve(buildGnBoundaryDiffsPath), 'utf-8'),
            buildGnBoundaryDiffsPath,
            ) :
        undefined;
    const visualCoverageDiffPath = argv['visual-coverage-diff'];
    const visualCoverageDiff = visualCoverageDiffPath !== undefined ?
        await fs.promises.readFile(path.resolve(visualCoverageDiffPath), 'utf-8') :
        undefined;
    const runAllStaticChecks = argv.only === undefined;
    const runBuildGnBoundary = runAllStaticChecks || argv.only === 'build-gn-boundary';
    const runVisualCoverage = runAllStaticChecks || argv.only === 'visual-coverage';
    const [boundaryWarnings, visualCoverageReport] = await Promise.all([
      runBuildGnBoundary ? checkBuildGnBoundary(argv.root, {diffs: buildGnBoundaryDiffs}) : [],
      runVisualCoverage ? checkVisualCoverage(argv.root, {diffText: visualCoverageDiff}) : {warnings: []},
    ]);
    let runTestsReport: RunTestsReport|undefined;
    if (argv['run-tests']) {
      const explicitFiles = readPositionalFiles(argv['files']);
      runTestsReport = await runTestsCheck({
        rootDir: argv.root,
        repeat: argv.repeat ?? 3,
        shuffleSeed: argv['shuffle-seed'],
        skipNinja: argv['skip-ninja'],
        coverage: argv.coverage,
        explicitFiles: explicitFiles.length > 0 ? explicitFiles : undefined,
      });
    }

    let coverageReport: DiffCoverageReport|undefined;
    let coverageDisplayPath: string|undefined;
    let skippedCoverageNoKarma = false;
    if (argv.coverage && (!runTestsReport || runTestsReport.findings.length === 0)) {
      const resolved = resolveCoverageFile(argv.root);
      coverageDisplayPath = resolved.displayPath;
      if (runTestsReport && !runTestsReport.ranKarmaUnitSuite) {
        skippedCoverageNoKarma = true;
      } else {
        coverageReport = await analyzeDiffCoverage({
          rootDir: argv.root,
          coverageFile: resolved.coverageFile,
        });
      }
    }

    const findings: VerifyFinding[] = [...(runTestsReport?.findings ?? [])];
    const warnings: VerifyFinding[] = [
      ...boundaryWarnings,
      ...visualCoverageReport.warnings,
      ...(runTestsReport?.warnings ?? []),
    ];

    let mutationReport: MutationReport|undefined;
    if (argv.mutate && (!runTestsReport || runTestsReport.findings.length === 0)) {
      const result = await runMutationCheck(argv.root);
      mutationReport = result.report;
      if (result.warning) {
        warnings.push(result.warning);
      }
    }
    if (skippedCoverageNoKarma && coverageDisplayPath !== undefined) {
      warnings.push({
        code: 'no-karma-coverage',
        file: coverageDisplayPath,
        message: 'No Karma unit tests ran under --run-tests, so coverage was not collected. ' +
            'Pass explicit unit test paths or run ./dt test --coverage.',
        reference: COVERAGE_REFERENCE,
      });
    }
    if (coverageReport?.stale && coverageDisplayPath !== undefined) {
      warnings.push({
        code: 'stale-coverage',
        file: coverageDisplayPath,
        message: 'Coverage file is older than modified source or test files; re-run ./dt test --coverage to refresh.',
        reference: COVERAGE_REFERENCE,
      });
    }
    const ok = findings.length === 0;
    const payload = {
      ok,
      findings,
      warnings,
      ...(runTestsReport ? {executedTestFiles: runTestsReport.executedTestFiles} : {}),
      ...(coverageReport ? {coverage: coverageReport} : {}),
      ...(mutationReport ? {mutation: mutationReport} : {}),
    };
    const rendered = argv.json ? JSON.stringify(payload, null, 2) : formatHumanReport({
      findings,
      warnings,
      executedTestFiles: runTestsReport?.executedTestFiles,
      coverage: coverageReport,
      mutation: mutationReport,
    });
    process.stdout.write(`${rendered}\n`);
    process.exitCode = ok ? 0 : 1;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`${message}\n`);
    process.exitCode = 2;
  }
}

if (import.meta.main) {
  await main();
}

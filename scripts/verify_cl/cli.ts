// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as fs from 'node:fs';
import {enableCompileCache} from 'node:module';
import * as path from 'node:path';
import yargs from 'yargs';
import {hideBin} from 'yargs/helpers';

import {devtoolsRootPath, isInChromiumDirectory} from '../devtools_paths.js';
import {ENV, getEnvString} from '../env-utils.mjs';

import {checkBuildGnBoundary} from './checks/build_gn_boundary.ts';
import {
  analyzeDiffCoverage,
  type DiffCoverageReport,
  type LineCoverageCounts,
} from './checks/diff_coverage.ts';
import {checkOrphanTestManifest} from './checks/orphan_test_manifest.ts';
import {runTestsCheck, type RunTestsReport, type VerifyFinding} from './checks/run_tests.ts';

const COVERAGE_ARTIFACT_REL_PATH = path.join('artifacts', 'karma-coverage', 'coverage-final.json');
const COVERAGE_REFERENCE = 'scripts/verify_cl/README.md#coverage';

/**
 * Resolves Karma's `coverage-final.json` matching `scripts/run_on_target.mjs`: honors
 * `DEVTOOLS_TARGET` (default `'Default'`) and falls back to `<chromiumRoot>/out/<target>`
 * when running against the default checkout root inside a full Chromium checkout.
 */
function resolveCoverageFile(rootDir: string): {coverageFile: string, displayPath: string} {
  const target = getEnvString(ENV.TARGET, 'Default');
  const resolvedRoot = path.resolve(rootDir);
  let outDir = path.join(resolvedRoot, 'out', target);
  if (!fs.existsSync(outDir) && resolvedRoot === path.resolve(devtoolsRootPath())) {
    const {isInChromium, chromiumDirectory} = isInChromiumDirectory();
    if (isInChromium) {
      outDir = path.join(chromiumDirectory, 'out', target);
    }
  }
  const coverageFile = path.join(outDir, COVERAGE_ARTIFACT_REL_PATH);
  const displayPath = path.relative(resolvedRoot, coverageFile).replaceAll('\\', '/');
  return {coverageFile, displayPath};
}

function readPositionalFiles(value: unknown): string[] {
  return Array.isArray(value) ? value.map(String) : [];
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

function formatHumanReport(
    findings: readonly VerifyFinding[],
    warnings: readonly VerifyFinding[],
    executedTestFiles?: readonly string[],
    coverage?: DiffCoverageReport,
    ): string {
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
                   .check(parsed => {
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
    const [orphanReport, boundaryWarnings] = await Promise.all([
      checkOrphanTestManifest(argv.root),
      checkBuildGnBoundary(argv.root),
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

    const findings: VerifyFinding[] = [...orphanReport.findings, ...(runTestsReport?.findings ?? [])];
    const warnings: VerifyFinding[] =
        [...orphanReport.warnings, ...boundaryWarnings, ...(runTestsReport?.warnings ?? [])];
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
    };
    const rendered = argv.json ?
        JSON.stringify(payload, null, 2) :
        formatHumanReport(findings, warnings, runTestsReport?.executedTestFiles, coverageReport);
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

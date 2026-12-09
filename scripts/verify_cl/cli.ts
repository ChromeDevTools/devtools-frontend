// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {enableCompileCache} from 'node:module';
import * as path from 'node:path';
import yargs from 'yargs';
import {hideBin} from 'yargs/helpers';

import {checkBuildGnBoundary} from './checks/build_gn_boundary.ts';
import {checkOrphanTestManifest} from './checks/orphan_test_manifest.ts';
import {runTestsCheck, type RunTestsReport, type VerifyFinding} from './checks/run_tests.ts';

function readPositionalFiles(value: unknown): string[] {
  return Array.isArray(value) ? value.map(String) : [];
}

function formatHumanReport(
    findings: readonly VerifyFinding[],
    warnings: readonly VerifyFinding[],
    executedTestFiles?: readonly string[],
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
        explicitFiles: explicitFiles.length > 0 ? explicitFiles : undefined,
      });
    }

    const findings: VerifyFinding[] = [...orphanReport.findings, ...(runTestsReport?.findings ?? [])];
    const warnings: VerifyFinding[] =
        [...orphanReport.warnings, ...boundaryWarnings, ...(runTestsReport?.warnings ?? [])];
    const ok = findings.length === 0;
    const payload = runTestsReport ? {ok, findings, warnings, executedTestFiles: runTestsReport.executedTestFiles} :
                                     {ok, findings, warnings};
    const rendered = argv.json ? JSON.stringify(payload, null, 2) :
                                 formatHumanReport(findings, warnings, runTestsReport?.executedTestFiles);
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

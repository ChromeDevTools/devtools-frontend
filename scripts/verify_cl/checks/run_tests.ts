// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {execFile} from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import {stripVTControlCharacters} from 'node:util';

import {isNotFoundError} from '../../gn_deps_verifier/utils/error.ts';

export type RunTestsFindingCode = 'test-failure'|'skipped-test-file'|'no-tests-run';

export interface VerifyFinding<Code extends string = string> {
  code: Code;
  file: string;
  message: string;
  reference: string;
}

export interface TestRunSummary {
  runner: string;
  files: string[];
  repeat: number;
  shuffleSeed?: number;
  ok: boolean;
  replayCommand: string;
  failureOutput?: string;
}

export interface ExecRunnerResult {
  exitCode: number;
  stdout: string;
  stderr: string;
}

export interface RunTestsOptions {
  rootDir: string;
  repeat: number;
  shuffleSeed?: number;
  skipNinja: boolean;
  coverage?: boolean;
  explicitFiles?: readonly string[];
  execRunner?: (command: string, args: readonly string[], cwd: string) => Promise<ExecRunnerResult>;
}

export interface RunTestsReport {
  /** Blocking errors (`test-failure`). */
  findings: Array<VerifyFinding<RunTestsFindingCode>>;
  /** Non-blocking warnings (`skipped-test-file`, `no-tests-run`). */
  warnings: Array<VerifyFinding<RunTestsFindingCode>>;
  /** Deduplicated repository-relative test files executed by the runner. */
  executedTestFiles: string[];
  /** Whether the Karma `unit` suite ran (the only suite that writes `coverage-final.json`). */
  ranKarmaUnitSuite: boolean;
}

interface RunnerSummary {
  ok: boolean;
  runs: TestRunSummary[];
  skippedTestFiles: string[];
  inputErrors: string[];
}

const REFERENCE = 'scripts/verify_cl/README.md#run-tests';
const MAX_TAIL_LINES = 20;
const RUNNER_MAX_BUFFER_BYTES = 10 * 1024 * 1024;

function defaultExecRunner(command: string, args: readonly string[], cwd: string): Promise<ExecRunnerResult> {
  return new Promise((resolve, reject) => {
    const execOptions = {cwd, encoding: 'utf-8' as const, maxBuffer: RUNNER_MAX_BUFFER_BYTES};
    execFile(command, [...args], execOptions, (error, stdout, stderr) => {
      if (!error) {
        resolve({exitCode: 0, stdout, stderr});
        return;
      }
      if (typeof error.code === 'number') {
        resolve({exitCode: error.code, stdout, stderr});
        return;
      }
      reject(error);
    });
  });
}

function formatOutputTail(stdout: string, stderr: string, maxLines = MAX_TAIL_LINES): string {
  const combined = `${stripVTControlCharacters(stdout)}\n${stripVTControlCharacters(stderr)}`;
  const lines = combined.split(/\r?\n/).map(line => line.trimEnd()).filter(Boolean);
  return lines.slice(-maxLines).join('\n');
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(item => typeof item === 'string');
}

function isTestRunSummary(value: unknown): value is TestRunSummary {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  return typeof candidate['runner'] === 'string' && isStringArray(candidate['files']) &&
      typeof candidate['repeat'] === 'number' && typeof candidate['ok'] === 'boolean' &&
      typeof candidate['replayCommand'] === 'string' &&
      (candidate['shuffleSeed'] === undefined || typeof candidate['shuffleSeed'] === 'number') &&
      (candidate['failureOutput'] === undefined || typeof candidate['failureOutput'] === 'string');
}

function parseSummaryJson(raw: string): RunnerSummary {
  const parsed: unknown = JSON.parse(raw);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Test runner wrote an invalid summary JSON payload.');
  }
  if (!('ok' in parsed) || typeof parsed.ok !== 'boolean') {
    throw new Error('Test runner wrote an invalid summary JSON payload.');
  }
  if (!('runs' in parsed) || !Array.isArray(parsed.runs) || !parsed.runs.every(isTestRunSummary)) {
    throw new Error('Test runner wrote an invalid summary JSON payload.');
  }
  if (!('skippedTestFiles' in parsed) || !isStringArray(parsed.skippedTestFiles)) {
    throw new Error('Test runner wrote an invalid summary JSON payload.');
  }
  if (!('inputErrors' in parsed) || !isStringArray(parsed.inputErrors)) {
    throw new Error('Test runner wrote an invalid summary JSON payload.');
  }
  return {
    ok: parsed.ok,
    runs: parsed.runs,
    skippedTestFiles: parsed.skippedTestFiles,
    inputErrors: parsed.inputErrors,
  };
}

/**
 * Maps each failing `TestRunSummary` to one `test-failure` finding carrying its replay command
 * and stripped failure output tail.
 */
function buildFindingsForRuns(runs: readonly TestRunSummary[]): Array<VerifyFinding<RunTestsFindingCode>> {
  return runs.filter(run => !run.ok).map(run => {
    const seedSuffix = run.shuffleSeed !== undefined ? `, shuffleSeed=${run.shuffleSeed}` : '';
    const header = `Suite "${run.runner}" failed (repeat=${run.repeat}${seedSuffix}). Replay: ${run.replayCommand}`;
    const message = run.failureOutput ? `${header}\n${run.failureOutput}` : header;
    return {
      code: 'test-failure',
      file: run.files.length === 1 ? run.files[0] : 'test/run.ts',
      message,
      reference: REFERENCE,
    };
  });
}

/**
 * Runs changed or explicitly specified test files with repeat and shuffle via
 * `test/run.ts --summary-json`. Throws on runner exit code 2 (usage or git discovery errors),
 * maps exit code 1 or failing suites into `test-failure` findings, and reports skipped slow-suite
 * files as `skipped-test-file` warnings.
 */
export async function runTestsCheck(options: RunTestsOptions): Promise<RunTestsReport> {
  const resolvedRoot = path.resolve(options.rootDir);
  const targetArgs =
      options.explicitFiles && options.explicitFiles.length > 0 ? [...options.explicitFiles] : ['--changed'];
  const shuffleArg = options.shuffleSeed !== undefined ? `--shuffle-seed=${options.shuffleSeed}` : '--shuffle';

  const tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'verify-cl-run-tests-'));
  const summaryPath = path.join(tmpDir, 'summary.json');
  try {
    const args = [
      path.join(resolvedRoot, 'scripts', 'run_on_target.mjs'),
      path.join('gen', 'test', 'run.js'),
      `--repeat=${options.repeat}`,
      shuffleArg,
      ...(options.skipNinja ? ['--skip-ninja'] : []),
      ...(options.coverage ? ['--coverage'] : []),
      `--summary-json=${summaryPath}`,
      ...targetArgs,
    ];
    const execRunner = options.execRunner ?? defaultExecRunner;
    const result = await execRunner(process.execPath, args, resolvedRoot);
    if (result.exitCode === 2) {
      const detail = formatOutputTail(result.stdout, result.stderr);
      throw new Error(detail || 'Test runner exited with usage or git discovery error (exit code 2).');
    }

    let summary: RunnerSummary = {ok: false, runs: [], skippedTestFiles: [], inputErrors: []};
    try {
      summary = parseSummaryJson(await fs.promises.readFile(summaryPath, 'utf-8'));
    } catch (error) {
      if (!isNotFoundError(error)) {
        throw error;
      }
    }

    const findings = [
      ...buildFindingsForRuns(summary.runs),
      ...summary.inputErrors.map(message => ({
                                   code: 'test-failure' as const,
                                   file: 'test/run.ts',
                                   message,
                                   reference: REFERENCE,
                                 })),
    ];
    // Fall back to output tail when the runner failed without suite or input findings (e.g. ninja build failure).
    if ((!summary.ok || result.exitCode !== 0) && findings.length === 0) {
      const tail = formatOutputTail(result.stdout, result.stderr);
      findings.push({
        code: 'test-failure',
        file: 'test/run.ts',
        message: tail || `Test runner exited with code ${result.exitCode}.`,
        reference: REFERENCE,
      });
    }
    const executedTestFiles = Array.from(new Set(summary.runs.flatMap(run => run.files))).sort();
    const ranKarmaUnitSuite = summary.runs.some(run => run.runner === 'unit' && run.files.length > 0);
    const warnings: Array<VerifyFinding<RunTestsFindingCode>> = summary.skippedTestFiles.map(
        file => ({
          code: 'skipped-test-file',
          file,
          message: `Skipped changed test file outside fast --run-tests suites. Run directly: ./dt test ${file}`,
          reference: REFERENCE,
        }));
    if (summary.runs.length === 0 && findings.length === 0) {
      warnings.push({
        code: 'no-tests-run',
        file: 'test/run.ts',
        message: 'No unit, node-unit, or script tests were executed.',
        reference: REFERENCE,
      });
    }
    return {findings, warnings, executedTestFiles, ranKarmaUnitSuite};
  } finally {
    await fs.promises.rm(tmpDir, {recursive: true, force: true});
  }
}

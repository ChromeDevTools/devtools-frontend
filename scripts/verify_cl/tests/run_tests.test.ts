// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, describe, it} from 'mocha';
import {execFile} from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

import {
  type ExecRunnerResult,
  runTestsCheck,
  type RunTestsOptions,
  type RunTestsReport,
  type TestRunSummary,
} from '../checks/run_tests.ts';

const CLI_PATH = path.resolve(import.meta.dirname, '../cli.ts');
const MOCK_ROOT = path.resolve('mock-repo');
const MINIMAL_BUILD_GN = `
generated_file("test_inputs") {
  testonly = true
  deps = []
}
generated_file("foundation_test_inputs") {
  testonly = true
  deps = []
}
`;

function runCli(args: readonly string[]): Promise<{exitCode: number, stdout: string, stderr: string}> {
  return new Promise((resolve, reject) => {
    execFile(process.execPath, [CLI_PATH, ...args], {encoding: 'utf-8'}, (error, stdout, stderr) => {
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

function getSummaryJsonPath(args: readonly string[]): string {
  const flag = args.find(arg => arg.startsWith('--summary-json='));
  assert.isDefined(flag, 'expected --summary-json= argument');
  return flag.slice('--summary-json='.length);
}

function makeRun(overrides: Partial<TestRunSummary> = {}): TestRunSummary {
  return {
    runner: 'unit',
    files: ['front_end/a.test.ts'],
    repeat: 3,
    shuffleSeed: 42,
    ok: true,
    replayCommand: './dt test --repeat=3 --shuffle-seed=42 front_end/a.test.ts',
    ...overrides,
  };
}

interface MockRunnerOptions extends Partial<RunTestsOptions> {
  summary?: {ok: boolean, runs: TestRunSummary[], skippedTestFiles?: string[], inputErrors?: string[]};
  execResult?: Partial<ExecRunnerResult>;
}

async function runWithMock(mockOptions: MockRunnerOptions = {}): Promise<{
  report: RunTestsReport,
  calls: Array<{command: string, args: readonly string[], cwd: string}>,
}> {
  const calls: Array<{command: string, args: readonly string[], cwd: string}> = [];
  const {summary, execResult, ...checkOptions} = mockOptions;
  const report = await runTestsCheck({
    rootDir: MOCK_ROOT,
    repeat: 3,
    skipNinja: false,
    ...checkOptions,
    execRunner: async(command, args, cwd): Promise<ExecRunnerResult> => {
      calls.push({command, args, cwd});
      if (summary) {
        await fs.promises.writeFile(
            getSummaryJsonPath(args),
            JSON.stringify({skippedTestFiles: [], inputErrors: [], ...summary}),
            'utf-8',
        );
      }
      return {exitCode: 0, stdout: '', stderr: '', ...execResult};
    },
  });
  return {report, calls};
}

describe('run-tests', () => {
  it('invokes run_on_target.mjs with --changed, --repeat, --shuffle, and maps skipped files to warnings', async () => {
    const {report, calls} = await runWithMock({
      summary: {
        ok: true,
        runs: [makeRun()],
        skippedTestFiles: ['test/e2e/smoke.test.ts'],
      },
    });

    assert.lengthOf(calls, 1);
    const summaryPath = getSummaryJsonPath(calls[0].args);
    assert.strictEqual(calls[0].command, process.execPath);
    assert.strictEqual(calls[0].cwd, MOCK_ROOT);
    assert.deepEqual(calls[0].args, [
      path.join(MOCK_ROOT, 'scripts', 'run_on_target.mjs'),
      path.join('gen', 'test', 'run.js'),
      '--repeat=3',
      '--shuffle',
      `--summary-json=${summaryPath}`,
      '--changed',
    ]);
    assert.isFalse(fs.existsSync(path.dirname(summaryPath)), 'expected temp summary directory to be removed');
    assert.deepEqual(report.findings, []);
    assert.deepEqual(report.executedTestFiles, ['front_end/a.test.ts']);
    assert.lengthOf(report.warnings, 1);
    assert.strictEqual(report.warnings[0].code, 'skipped-test-file');
    assert.strictEqual(report.warnings[0].file, 'test/e2e/smoke.test.ts');
    assert.include(report.warnings[0].message, './dt test test/e2e/smoke.test.ts');
  });

  it('emits a no-tests-run warning when --changed executes zero suites', async () => {
    const {report} = await runWithMock({
      summary: {ok: true, runs: [], skippedTestFiles: []},
    });

    assert.deepEqual(report.findings, []);
    assert.deepEqual(report.executedTestFiles, []);
    assert.lengthOf(report.warnings, 1);
    assert.strictEqual(report.warnings[0].code, 'no-tests-run');
    assert.strictEqual(report.warnings[0].file, 'test/run.ts');
  });

  it('forwards explicit files, --shuffle-seed=0, and --skip-ninja instead of --changed', async () => {
    const {report, calls} = await runWithMock({
      repeat: 2,
      shuffleSeed: 0,
      skipNinja: true,
      explicitFiles: ['front_end/a.test.ts'],
      summary: {ok: true, runs: [makeRun({files: ['front_end/a.test.ts']})]},
    });

    assert.lengthOf(calls, 1);
    assert.notInclude(calls[0].args, '--changed');
    assert.notInclude(calls[0].args, '--shuffle');
    assert.include(calls[0].args, '--repeat=2');
    assert.include(calls[0].args, '--shuffle-seed=0');
    assert.include(calls[0].args, '--skip-ninja');
    assert.include(calls[0].args, 'front_end/a.test.ts');
    assert.deepEqual(
        report,
        {findings: [], warnings: [], executedTestFiles: ['front_end/a.test.ts'], ranKarmaUnitSuite: true},
    );
  });

  it('sets ranKarmaUnitSuite to false when only non-Karma suites run', async () => {
    const {report} = await runWithMock({
      summary: {
        ok: true,
        runs: [makeRun({runner: 'scripts', files: ['scripts/verify_cl/tests/run_tests.test.ts']})],
      },
    });

    assert.isFalse(report.ranKarmaUnitSuite);
    assert.deepEqual(report.executedTestFiles, ['scripts/verify_cl/tests/run_tests.test.ts']);
  });

  it('forwards --coverage to gen/test/run.js when coverage is enabled', async () => {
    const {calls} = await runWithMock({
      coverage: true,
      summary: {ok: true, runs: [makeRun()]},
    });

    assert.lengthOf(calls, 1);
    assert.include(calls[0].args, '--coverage');
  });

  it('attributes a single-file failing suite to that file and a multi-file failing suite to test/run.ts', async () => {
    const failureDiff = 'AssertionError: expected 1 to equal 2\n  at Context.<anonymous>';
    const singleReplay = './dt test --repeat=3 --shuffle-seed=99 front_end/a.test.ts';
    const multiReplay = './dt test --repeat=3 --shuffle-seed=99 front_end/a.test.ts front_end/b.test.ts';
    const {report} = await runWithMock({
      shuffleSeed: 99,
      summary: {
        ok: false,
        runs: [
          makeRun({
            runner: 'unit',
            files: ['front_end/a.test.ts'],
            shuffleSeed: 99,
            ok: false,
            replayCommand: singleReplay,
            failureOutput: failureDiff,
          }),
          makeRun({
            runner: 'node-unit',
            files: ['front_end/a.test.ts', 'front_end/b.test.ts'],
            shuffleSeed: 99,
            ok: false,
            replayCommand: multiReplay,
            failureOutput: failureDiff,
          }),
        ],
      },
      execResult: {exitCode: 1},
    });

    assert.lengthOf(report.findings, 2);
    assert.strictEqual(report.findings[0].code, 'test-failure');
    assert.strictEqual(report.findings[0].file, 'front_end/a.test.ts');
    assert.include(report.findings[0].message, singleReplay);
    assert.include(report.findings[0].message, failureDiff);
    assert.strictEqual(report.findings[1].code, 'test-failure');
    assert.strictEqual(report.findings[1].file, 'test/run.ts');
    assert.include(report.findings[1].message, multiReplay);
  });

  it('emits test-failure when runner exits 1 without writing summary JSON', async () => {
    const {report} = await runWithMock({
      execResult: {exitCode: 1, stderr: '\u001b[31mFAILED: ninja build error\u001b[0m\n'},
    });

    assert.lengthOf(report.findings, 1);
    assert.strictEqual(report.findings[0].code, 'test-failure');
    assert.include(report.findings[0].message, 'FAILED: ninja build error');
    assert.notInclude(report.findings[0].message, '\u001b');
  });

  it('reports inputErrors alongside a failing suite run', async () => {
    const {report} = await runWithMock({
      explicitFiles: ['front_end/a.test.ts', 'front_end/unmatched.test.ts'],
      summary: {
        ok: false,
        runs: [makeRun({files: ['front_end/a.test.ts'], ok: false, failureOutput: 'AssertionError: boom'})],
        inputErrors: ['No test suite matched \'front_end/unmatched.test.ts\''],
      },
      execResult: {exitCode: 1},
    });

    assert.lengthOf(report.findings, 2);
    assert.strictEqual(report.findings[0].file, 'front_end/a.test.ts');
    assert.include(report.findings[0].message, 'AssertionError: boom');
    assert.strictEqual(report.findings[1].code, 'test-failure');
    assert.strictEqual(report.findings[1].file, 'test/run.ts');
    assert.include(report.findings[1].message, 'No test suite matched \'front_end/unmatched.test.ts\'');
  });

  it('emits test-failure when summary ok is false while all runs pass', async () => {
    const {report} = await runWithMock({
      explicitFiles: ['front_end/bad.test.ts'],
      summary: {ok: false, runs: []},
      execResult: {exitCode: 1, stderr: 'No test suite matched \'front_end/bad.test.ts\'\n'},
    });

    assert.lengthOf(report.findings, 1);
    assert.strictEqual(report.findings[0].code, 'test-failure');
    assert.strictEqual(report.findings[0].file, 'test/run.ts');
    assert.include(report.findings[0].message, 'No test suite matched');
  });

  it('throws on runner exit code 2 preserving stderr at tail', async () => {
    const noisyStdout = Array.from({length: 25}, (_, i) => `stdout line ${i + 1}`).join('\n');
    let caughtError: unknown;

    try {
      await runWithMock({execResult: {exitCode: 2, stdout: noisyStdout, stderr: 'Not a git repo\n'}});
    } catch (error) {
      caughtError = error;
    }

    assert.instanceOf(caughtError, Error);
    if (caughtError instanceof Error) {
      assert.include(caughtError.message, 'Not a git repo');
    }
  });

  it('throws on invalid summary JSON run entry and removes the temp directory', async () => {
    let summaryPath = '';
    let caughtError: unknown;

    try {
      await runTestsCheck({
        rootDir: MOCK_ROOT,
        repeat: 1,
        skipNinja: true,
        execRunner: async(_command, args): Promise<ExecRunnerResult> => {
          summaryPath = getSummaryJsonPath(args);
          await fs.promises.writeFile(
              summaryPath,
              '{"ok": true, "runs": [{"ok": true}], "skippedTestFiles": [], "inputErrors": []}',
              'utf-8',
          );
          return {exitCode: 0, stdout: '', stderr: ''};
        },
      });
    } catch (error) {
      caughtError = error;
    }

    assert.instanceOf(caughtError, Error);
    assert.isNotEmpty(summaryPath);
    assert.isFalse(fs.existsSync(path.dirname(summaryPath)), 'expected temp summary directory to be removed');
  });
});

describe('cli validation', () => {
  const tempDirs: string[] = [];

  async function createWorkspace(files: Record<string, string>): Promise<string> {
    const rootDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'verify-cl-cli-test-'));
    tempDirs.push(rootDir);
    await Promise.all(Object.entries(files).map(async ([relPath, content]) => {
      const absPath = path.join(rootDir, relPath);
      await fs.promises.mkdir(path.dirname(absPath), {recursive: true});
      await fs.promises.writeFile(absPath, content, 'utf-8');
    }));
    return rootDir;
  }

  afterEach(async () => {
    await Promise.all(tempDirs.splice(0).map(dir => fs.promises.rm(dir, {recursive: true, force: true})));
  });

  it('rejects positional files and test-runner flags without --run-tests', async () => {
    const fileResult = await runCli(['front_end/a.test.ts']);
    assert.strictEqual(fileResult.exitCode, 2);
    assert.include(fileResult.stderr, '--run-tests');

    const flagResult = await runCli(['--skip-ninja']);
    assert.strictEqual(flagResult.exitCode, 2);
    assert.include(flagResult.stderr, '--run-tests');

    const repeatResult = await runCli(['--repeat=2']);
    assert.strictEqual(repeatResult.exitCode, 2);
    assert.include(repeatResult.stderr, '--run-tests');
  });

  it('rejects invalid --repeat and --shuffle-seed values with exit code 2', async () => {
    const zeroRepeat = await runCli(['--run-tests', '--repeat=0']);
    assert.strictEqual(zeroRepeat.exitCode, 2);
    assert.include(zeroRepeat.stderr, '--repeat');

    const nanRepeat = await runCli(['--run-tests', '--repeat=abc']);
    assert.strictEqual(nanRepeat.exitCode, 2);
    assert.include(nanRepeat.stderr, '--repeat');

    const negativeSeed = await runCli(['--run-tests', '--shuffle-seed=-1']);
    assert.strictEqual(negativeSeed.exitCode, 2);
    assert.include(negativeSeed.stderr, '--shuffle-seed');

    const overflowSeed = await runCli(['--run-tests', '--shuffle-seed=4294967296']);
    assert.strictEqual(overflowSeed.exitCode, 2);
    assert.include(overflowSeed.stderr, '--shuffle-seed');
  });

  it('outputs {ok, findings, warnings} JSON shape', async () => {
    const rootDir = await createWorkspace({'front_end/BUILD.gn': MINIMAL_BUILD_GN});
    const result = await runCli(['--json', '--root', rootDir]);

    assert.strictEqual(result.exitCode, 0);
    assert.strictEqual(result.stderr, '');
    const parsed = JSON.parse(result.stdout);
    assert.deepEqual(Object.keys(parsed), ['ok', 'findings', 'warnings']);
    assert.isTrue(parsed.ok);
  });

  it('merges orphan findings, test failures, and skipped-test-file warnings under --run-tests', async () => {
    const rootDir = await createWorkspace({
      'front_end/BUILD.gn': MINIMAL_BUILD_GN,
      'front_end/panels/demo/Orphan.test.ts': '',
      'scripts/run_on_target.mjs': `
import * as fs from 'node:fs';
const args = process.argv.slice(2);
const summaryArg = args.find(arg => arg.startsWith('--summary-json='));
fs.writeFileSync(
  summaryArg.slice('--summary-json='.length),
  JSON.stringify({
    ok: false,
    runs: [{
      runner: 'unit',
      files: ['front_end/a.test.ts'],
      repeat: 2,
      shuffleSeed: 7,
      ok: false,
      replayCommand: './dt test --repeat=2 --shuffle-seed=7 front_end/a.test.ts',
      failureOutput: 'AssertionError: expected 1 to equal 2\\n  at line 10',
    }],
    skippedTestFiles: ['test/e2e/smoke.test.ts'],
    inputErrors: [],
  }),
  'utf-8',
);
process.exit(1);
`,
    });

    const jsonResult = await runCli([
      '--root',
      rootDir,
      '--json',
      '--run-tests',
      '--repeat=2',
      '--shuffle-seed=7',
      '--skip-ninja',
      'front_end/a.test.ts',
    ]);
    assert.strictEqual(jsonResult.exitCode, 1);
    assert.strictEqual(jsonResult.stderr, '');
    const parsed = JSON.parse(jsonResult.stdout) as {
      ok: boolean,
      findings: Array<{code: string, file: string, message: string}>,
      warnings: Array<{code: string, file: string}>,
      executedTestFiles: string[],
    };
    assert.deepEqual(Object.keys(parsed), ['ok', 'findings', 'warnings', 'executedTestFiles']);
    assert.isFalse(parsed.ok);
    assert.deepEqual(parsed.findings.map(finding => finding.code), ['unwired-test-file', 'test-failure']);
    assert.include(parsed.findings[1].message, 'AssertionError: expected 1 to equal 2');
    assert.deepEqual(parsed.warnings.map(warning => warning.code), ['skipped-test-file']);
    assert.deepEqual(parsed.executedTestFiles, ['front_end/a.test.ts']);

    const humanResult = await runCli([
      '--root',
      rootDir,
      '--run-tests',
      '--repeat=2',
      '--shuffle-seed=7',
      '--skip-ninja',
      'front_end/a.test.ts',
    ]);
    assert.strictEqual(humanResult.exitCode, 1);
    assert.include(humanResult.stdout, 'verify-cl: FAIL (2 error(s), 1 warning(s))');
    assert.include(humanResult.stdout, '    AssertionError: expected 1 to equal 2\n      at line 10');
    assert.include(humanResult.stdout, 'WARNING test/e2e/smoke.test.ts (skipped-test-file)');
    assert.include(humanResult.stdout, 'Ran 1 test file(s): front_end/a.test.ts');
  });

  it('exits 2 when the test runner exits 2 under --run-tests', async () => {
    const rootDir = await createWorkspace({
      'front_end/BUILD.gn': MINIMAL_BUILD_GN,
      'scripts/run_on_target.mjs': `
process.stderr.write('git merge-base failed. Pass explicit test files instead.\\n');
process.exit(2);
`,
    });

    const result = await runCli(['--root', rootDir, '--run-tests']);
    assert.strictEqual(result.exitCode, 2);
    assert.include(result.stderr, 'Pass explicit test files instead.');
  });
});

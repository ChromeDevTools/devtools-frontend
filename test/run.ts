// Copyright 2024 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as childProcess from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import yargs from 'yargs';
import unparse from 'yargs-unparser';

import {
  buildUnmatchedTestPolicy,
  classifyUnmatchedTest,
  defaultTestPaths,
  discoverChangedFiles,
  formatFailureOutput,
  formatReplayCommand,
  isHarnessFixturePath,
  isSuiteActive,
  resolveChangedTestFiles,
  shouldIncludeFrontendInNode,
  type SuiteName,
  type SuiteRunSummary,
  type TestRunnerSummary,
} from './conductor/changed_files.js';
import {asArray, commandLineArgs, expandResponseFiles, normalizeForwardedOptions} from './conductor/commandline.js';
import {
  BUILD_ROOT,
  BUILD_WITH_CHROMIUM,
  CHECKOUT_ROOT,
  GEN_DIR,
  isContainedInDirectory,
  isFixturePath,
  loadManifestBuildPaths,
  matchesManifest,
  PathPair,
  SCRIPT_TEST_DIRECTORIES,
  SOURCE_ROOT,
  TestId,
} from './conductor/paths.js';
import {isAIAgent, TestConfig} from './conductor/test_config.js';
import {TEST_ID_REGEX} from './conductor/test_expectations_matcher.js';

const options =
    commandLineArgs(yargs(expandResponseFiles(process.argv.slice(2))))
        .parserConfiguration({'strip-aliased': true})
        .options('skip-ninja', {
          type: 'boolean',
          default: false,
          desc: 'Skip rebuilding',
        })
        .options('debug-driver', {
          type: 'boolean',
          hidden: true,
          desc: 'Debug the driver part of tests',
        })
        .options('bail', {
          type: 'boolean',
          alias: 'b',
          desc: 'Bail after first test failure',
        })
        .options('auto-watch', {
          type: 'boolean',
          default: false,
          desc: 'watch changes to files and run tests automatically on file change (only for unit tests)',
        })
        .options('node-unit-tests',
                 {type: 'boolean', default: false, desc: 'whether to run unit tests in node (experimental)'})
        .options('changed', {
          type: 'boolean',
          default: false,
          desc: 'Run changed test files and exact sibling tests for changed source files',
        })
        .options('summary-json', {
          type: 'string',
          desc: 'Write a JSON summary of test execution to the specified file path',
        })
        .positional('tests', {
          type: 'string',
          desc: 'Path to the test suite, starting from out/Target/gen directory.',
          normalize: true,
        })
        .strict()
        .parseSync();

const CONSUMED_OPTIONS = [
  'tests',
  'skip-ninja',
  'debug-driver',
  'watch',
  'verbose',
  'node-unit-tests',
  'changed',
  'summary-json',
];
const MAX_PIPE_BUFFER = 50 * 1024 * 1024;
let captureSuiteOutput = false;

let logLevel = 'error';
if (Number(options['verbose']) === 1) {
  logLevel = 'info';
} else if (Number(options['verbose']) >= 2) {
  logLevel = 'debug';
}

function forwardOptions(): string[] {
  const forwardedOptions: Record<string, unknown> = {...options};
  for (const consume of CONSUMED_OPTIONS) {
    forwardedOptions[consume] = undefined;
  }
  if (TestConfig.shuffleSeed !== undefined) {
    // Pin every child suite to one deterministic seed instead of re-randomizing per suite.
    forwardedOptions['shuffle-seed'] = TestConfig.shuffleSeed;
    forwardedOptions['shuffle'] = undefined;
  }

  // @ts-expect-error yargs and unparse have slightly different types
  const unparsed = unparse(forwardedOptions);
  return normalizeForwardedOptions(unparsed);
}

function runProcess(exe: string, args: string[], options: childProcess.SpawnSyncOptionsWithStringEncoding) {
  if (os.platform() === 'win32' && !exe.endsWith('.exe')) {
    args = ['/c', 'vpython3.bat', '-x', exe, ...args];
    exe = process.env.ComSpec ?? 'cmd.exe';
  }
  if (logLevel !== 'error') {
    // eslint-disable-next-line no-console
    console.info(`Running '${exe}${args.length > 0 ? ` "${args.join('" "')}"` : ''}'`);
  }
  const result = childProcess.spawnSync(exe, args, options);
  if (result.error) {
    console.error(result.error);
  }
  return result;
}

function ninja(stdio: 'inherit'|'pipe'): number {
  let buildRoot = path.dirname(GEN_DIR);
  while (!fs.existsSync(path.join(buildRoot, 'args.gn'))) {
    const parent = path.dirname(buildRoot);
    if (parent === buildRoot) {
      throw new Error('Failed to find a build directory containing args.gn');
    }
    buildRoot = parent;
  }
  // Standalone checkouts build everything. Chromium checkouts build only the DevTools
  // test targets, prefixed by DevTools's repo-relative path (e.g. `third_party/devtools-frontend/src`).
  const devtoolsDir = path.relative(CHECKOUT_ROOT, SOURCE_ROOT).split(path.sep).join('/');
  const targets = BUILD_WITH_CHROMIUM ?
      [
        'chrome',
        `${devtoolsDir}/test:test`,
        `${devtoolsDir}/scripts/hosted_mode:hosted_mode`,
        `${devtoolsDir}/test/api:devtools_api_tests`,
        `${devtoolsDir}/test/e2e:devtools_e2e_tests`,
        `${devtoolsDir}/test/scripts:devtools_script_tests`,
        `${devtoolsDir}/test/unit:devtools_node_unit_tests`,
        `${devtoolsDir}/test/unit:devtools_unit_tests`,
      ] :
      [];
  // autoninja can't always find ninja if not run from the checkout root, so
  // run it from there and pass the build root as an argument.
  const [exe, ninjaArgs]: [string, string[]] = os.platform() === 'win32' ?
      [process.env.ComSpec ?? 'cmd.exe', ['/c', 'autoninja.bat', '-C', buildRoot, ...targets]] :
      ['autoninja', ['-C', buildRoot, ...targets]];
  const result = runProcess(exe, ninjaArgs, {
    encoding: 'utf-8',
    cwd: CHECKOUT_ROOT,
    stdio,
    ...(stdio === 'pipe' ? {maxBuffer: MAX_PIPE_BUFFER} : {}),
  });

  if (result.error) {
    throw result.error;
  }
  const exitStatus = result.status ?? 1;
  if (exitStatus !== 0) {
    if (result.stdout) {
      process.stderr.write(result.stdout);
    }
    if (result.stderr) {
      process.stderr.write(result.stderr);
    }
  }
  return exitStatus;
}

interface RunResult {
  ok: boolean;
  stdout: string;
  stderr: string;
}

class Tests {
  readonly suiteName: SuiteName = 'unit';
  readonly suite: PathPair;
  readonly extraPaths: PathPair[];
  protected readonly cwd = path.dirname(GEN_DIR);
  protected get executable(): string {
    return process.argv[0];
  }
  constructor(suite: string, ...extraSuites: string[]) {
    const suitePath = PathPair.get(suite);
    if (!suitePath) {
      throw new Error(`Could not locate the test suite '${suite}'`);
    }
    this.suite = suitePath;
    const extraPaths = extraSuites.map(p => [p, PathPair.get(p)]);
    const failures = extraPaths.filter(p => p[1] === null);
    if (failures.length > 0) {
      throw new Error(`Could not resolve extra paths for ${failures.map(p => p[0]).join()}`);
    }
    this.extraPaths = extraPaths.filter((p): p is[string, PathPair] => p[1] !== null).map(p => p[1]);
  }

  protected readonly manifestFile?: string;
  #manifestEntries?: string[];

  /**
   * Checks whether `testId` falls within this suite's static path boundaries
   * without reading generated build manifests (safe before ninja runs).
   */
  containsPath(testId: TestId): boolean {
    return [this.suite, ...this.extraPaths].some(
        pathToCheck => isContainedInDirectory(testId.pathPair.buildPath, pathToCheck.buildPath));
  }

  /**
   * Checks whether `testId` belongs to this suite, verifying against generated
   * build manifests when `manifestFile` is configured.
   */
  match(testId: TestId): boolean {
    if (!this.containsPath(testId)) {
      return false;
    }
    const manifestFile = this.manifestFile;
    if (!manifestFile) {
      return true;
    }
    this.#manifestEntries ??=
        [this.suite, ...this.extraPaths].flatMap(dir => loadManifestBuildPaths(path.join(dir.buildPath, manifestFile)));
    return matchesManifest(testId.pathPair.buildPath, this.#manifestEntries);
  }

  protected readonly useResponseFile: boolean = true;

  protected spawnSuite(args: string[], env?: NodeJS.ProcessEnv): RunResult {
    const stdio = captureSuiteOutput ? 'pipe' : 'inherit';
    const result = runProcess(this.executable, args, {
      encoding: 'utf-8',
      stdio,
      cwd: this.cwd,
      ...(env ? {env} : {}),
      ...(captureSuiteOutput ? {maxBuffer: MAX_PIPE_BUFFER} : {}),
    });
    const stdout = result.stdout ?? '';
    let stderr = result.stderr ?? '';
    if (result.error) {
      stderr = stderr ? `${stderr}\n${result.error.message}` : result.error.message;
    }
    return {
      ok: !result.error && (result.status ?? 1) === 0,
      stdout,
      stderr,
    };
  }

  protected run(tests: TestId[], args: string[]): RunResult {
    const testList = tests.map(t => t.toBuildTestId());
    let tmpDir: string|undefined;
    let testArgs: string[];

    if (this.useResponseFile) {
      tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'devtools-test-runner-'));
      const rspPath = path.join(tmpDir, 'tests.rsp');
      fs.writeFileSync(rspPath, testList.join('\n'), 'utf-8');

      if (logLevel !== 'error') {
        // eslint-disable-next-line no-console
        console.info(`Response file (${rspPath}) content (${testList.length} test(s)):\n${
            testList.map(t => `  ${t}`).join('\n')}`);
      }
      testArgs = [`@${rspPath}`];
    } else {
      testArgs = testList;
    }

    try {
      const argumentsForNode = [
        ...args,
        ...(options['auto-watch'] ? ['--auto-watch', '--no-single-run'] : []),
        '--',
        ...testArgs,
        ...(options['verbose'] ? [`--verbose=${options['verbose']}`] : []),
        ...forwardOptions(),
      ];
      if (options['debug-driver']) {
        argumentsForNode.unshift('--inspect-brk');
      } else if (options['debug'] && !argumentsForNode.includes('--inspect-brk')) {
        argumentsForNode.unshift('--inspect');
      }

      return this.spawnSuite(argumentsForNode);
    } finally {
      if (tmpDir) {
        try {
          fs.rmSync(tmpDir, {recursive: true, force: true});
        } catch {
          // ignore cleanup errors
        }
      }
    }
  }
}

function isApiTestFile(testId: TestId): boolean {
  return testId.pathPair.sourcePath.endsWith('.test.api.ts') || testId.pathPair.buildPath.endsWith('.test.api.js');
}

function isUnitTestFile(testId: TestId): boolean {
  return testId.pathPair.sourcePath.endsWith('.test.ts') && !isApiTestFile(testId);
}

class MochaFrontendTests extends Tests {
  override readonly suiteName: SuiteName = 'node-unit';
  protected override readonly manifestFile = 'foundation_tests.txt';

  #getWrapper(): string|undefined {
    const wrapper = path.join(BUILD_ROOT, 'bin', 'run_devtools_node_unit_tests');
    return fs.existsSync(wrapper) ? wrapper : undefined;
  }

  override get executable() {
    return this.#getWrapper() ?? super.executable;
  }

  override containsPath(testId: TestId): boolean {
    return super.containsPath(testId) && !isApiTestFile(testId);
  }

  override run(tests: TestId[]): RunResult {
    if (this.#getWrapper()) {
      return super.run(tests, []);
    }
    return super.run(
        tests,
        [
          path.join(GEN_DIR, 'test', 'unit', 'run-mocha.js'),
        ],
    );
  }
}

class MochaApiTests extends Tests {
  override readonly suiteName: SuiteName = 'api';
  protected override readonly manifestFile = 'api_tests.txt';
  #getWrapper(): string|undefined {
    const wrapper = path.join(BUILD_ROOT, 'bin', 'run_devtools_api_tests');
    return fs.existsSync(wrapper) ? wrapper : undefined;
  }

  override get executable() {
    return this.#getWrapper() ?? super.executable;
  }

  override containsPath(path: TestId): boolean {
    return super.containsPath(path) && !isUnitTestFile(path);
  }

  override run(tests: TestId[]): RunResult {
    if (this.#getWrapper()) {
      return super.run(tests, []);
    }
    return super.run(
        tests,
        [
          path.join(GEN_DIR, 'test', 'api', 'run-mocha.js'),
        ],
    );
  }
}

class MochaTests extends Tests {
  override readonly suiteName: SuiteName;
  protected override readonly manifestFile = 'tests.txt';
  readonly #wrapperName?: string;

  constructor(suiteName: SuiteName, suite: string, wrapperName?: string, ...extraSuites: string[]) {
    super(suite, ...extraSuites);
    this.suiteName = suiteName;
    this.#wrapperName = wrapperName;
  }

  #getWrapper(): string|undefined {
    if (!this.#wrapperName || options['debug'] || options['debug-driver']) {
      return undefined;
    }
    const wrapper = path.join(BUILD_ROOT, 'bin', this.#wrapperName);
    return fs.existsSync(wrapper) ? wrapper : undefined;
  }

  override get executable() {
    return this.#getWrapper() ?? super.executable;
  }

  override run(tests: TestId[]): RunResult {
    if (this.#getWrapper()) {
      return super.run(tests, []);
    }

    const args = [
      path.join(this.suite.buildPath, 'run-mocha.js'),
    ];

    if (options['debug']) {
      // VSCode has issue when starting with '--inspect-brk'
      // Provide this in the launch.json see
      // .vscode/devtools-workspace-launch.json
      if (process.env.VSCODE_DEBUGGER === 'true') {
        args.unshift('--inspect');
        console.warn('Attaching to VSCode Debugger automatically');
      } else {
        args.unshift('--inspect-brk');
        console.warn(
            '\x1b[33mYou need to attach a debugger from chrome://inspect for tests to continue the run in debug mode.\x1b[0m');
        console.warn(
            '\x1b[33mWhen attached, resume execution in the Sources panel to begin debugging the test.\x1b[0m');
      }
    }
    return super.run(
        tests,
        args,
    );
  }
}

/**
 * Workaround the fact that these test don't have
 * build output in out/Default like dir.
 */
class ScriptPathPair extends PathPair {
  static getFromPair(pair: PathPair) {
    return new ScriptPathPair(pair.sourcePath, pair.sourcePath);
  }
}

class ScriptTestId extends TestId {
  static getFromTestId(testId: TestId) {
    return new ScriptTestId(ScriptPathPair.getFromPair(testId.pathPair), testId.subTestId);
  }
}

class ScriptTests extends Tests {
  override readonly suiteName: SuiteName = 'scripts';
  override readonly cwd = SOURCE_ROOT;

  #getWrapper(): string|undefined {
    if (options['debug'] || options['debug-driver']) {
      return undefined;
    }
    const wrapper = path.join(BUILD_ROOT, 'bin', 'run_devtools_script_tests');
    return fs.existsSync(wrapper) ? wrapper : undefined;
  }

  override get executable() {
    return this.#getWrapper() ?? super.executable;
  }

  override run(tests: TestId[]): RunResult {
    const scriptTests = tests.map(test => ScriptTestId.getFromTestId(test));
    if (this.#getWrapper()) {
      return super.run(scriptTests, []);
    }
    return super.run(
        scriptTests,
        [
          path.join(SOURCE_ROOT, 'test', 'scripts', 'run_mocha.ts'),
        ],
    );
  }

  override containsPath(testId: TestId): boolean {
    if (isFixturePath(testId.pathPair.sourcePath)) {
      return false;
    }
    return [this.suite, ...this.extraPaths].some(
        pathToCheck => isContainedInDirectory(testId.pathPair.sourcePath, pathToCheck.sourcePath));
  }
}

class KarmaTests extends Tests {
  override readonly suiteName: SuiteName = 'unit';
  protected override readonly manifestFile = 'tests.txt';

  #getWrapper(): string|undefined {
    if (options['auto-watch']) {
      return undefined;
    }
    const wrapper = path.join(BUILD_ROOT, 'bin', 'run_devtools_unit_tests');
    return fs.existsSync(wrapper) ? wrapper : undefined;
  }

  override get executable() {
    return this.#getWrapper() ?? super.executable;
  }

  override containsPath(testId: TestId): boolean {
    return super.containsPath(testId) && !isApiTestFile(testId);
  }

  override run(tests: TestId[]): RunResult {
    if (this.#getWrapper()) {
      return super.run(tests, []);
    }
    return super.run(tests, [
      path.join(SOURCE_ROOT, 'node_modules', 'karma', 'bin', 'karma'),
      'start',
      path.join(GEN_DIR, 'test', 'unit', 'karma.conf.js'),
      '--log-level',
      logLevel,
    ]);
  }
}

class MochaAiEvalsTests extends MochaTests {
  override containsPath(pathToMatch: TestId): boolean {
    return super.containsPath(pathToMatch) &&
        !isContainedInDirectory(
               pathToMatch.pathPair.buildPath,
               path.join(GEN_DIR, 'test', 'ai_evals', 'report'),
        );
  }
}

class ForAgentsTests extends Tests {
  override readonly suiteName: SuiteName = 'for-agents';
  override readonly cwd = path.join(SOURCE_ROOT, 'for_agents');

  #getWrapper(): string|undefined {
    if (options['debug'] || options['debug-driver']) {
      return undefined;
    }
    const wrapper = path.join(BUILD_ROOT, 'bin', 'run_devtools_for_agents_tests');
    return fs.existsSync(wrapper) ? wrapper : undefined;
  }

  override get executable() {
    return this.#getWrapper() ?? super.executable;
  }

  override run(tests: TestId[]): RunResult {
    const args: string[] = [];
    if (!this.#getWrapper()) {
      if (options['debug-driver']) {
        args.push('--inspect-brk');
      } else if (options['debug']) {
        args.push('--inspect');
      }
      args.push(path.join(this.suite.buildPath, 'tests', 'run-tests.js'));
    }
    const normalizedTarget = tests.length === 1 ? path.normalize(tests[0].pathPair.buildPath) : undefined;
    // TODO(b/601466223): Remove the `tests` fallback once the LUCI recipe
    // passes `for_agents` instead of `for_agents/tests`.
    const isWholeSuite = normalizedTarget === path.normalize(this.suite.buildPath) ||
        normalizedTarget === path.normalize(path.join(this.suite.buildPath, 'tests'));
    if (!isWholeSuite) {
      if (tests.some(test => test.subTestId)) {
        args.push(`--isolated-script-test-filter=${tests.map(test => test.toBuildTestId()).join('::')}`);
      } else {
        for (const test of tests) {
          args.push(test.pathPair.buildPath);
        }
      }
    }
    const rawGrep = options['grep'] ? String(options['grep']) :
        options['fgrep']            ? String(options['fgrep']).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') :
                                      undefined;
    if (rawGrep) {
      args.push(`${options['invert-grep'] ? '--test-skip-pattern' : '--test-name-pattern'}=${rawGrep}`);
    }
    if (typeof options['jobs'] === 'number' && options['jobs'] > 0) {
      args.push(`--test-concurrency=${options['jobs']}`);
    }
    if (options['isolated-script-test-output']) {
      args.push(`--isolated-script-test-output=${path.resolve(String(options['isolated-script-test-output']))}`);
    }
    const filterOption = options['isolated-script-test-filter'];
    const filters = Array.isArray(filterOption) ? filterOption : filterOption ? [filterOption] : [];
    for (const filter of filters) {
      args.push(`--isolated-script-test-filter=${String(filter)}`);
    }
    const filterFileOption = options['isolated-script-test-filter-file'];
    const filterFiles = Array.isArray(filterFileOption) ? filterFileOption : filterFileOption ? [filterFileOption] : [];
    for (const filterFile of filterFiles) {
      args.push(`--isolated-script-test-filter-file=${path.resolve(String(filterFile))}`);
    }
    const repeat = Number(options['repeat'] ?? 1);
    if (repeat > 1) {
      args.push(`--repeat=${repeat}`);
    }
    const retries = Number(options['retries'] ?? 0);
    if (retries > 0) {
      args.push(`--retries=${retries}`);
    }
    if (options['expectations-file']) {
      args.push(`--expectations-file=${path.resolve(String(options['expectations-file']))}`);
    }
    const env: NodeJS.ProcessEnv = {...process.env};
    const shardCount = Number(options['shard-count'] ?? 1);
    const shardNumber = Number(options['shard-number'] ?? 1);
    if (shardCount > 1) {
      env['GTEST_TOTAL_SHARDS'] = String(shardCount);
      env['GTEST_SHARD_INDEX'] = String(shardNumber - 1);
    }
    if (options['chrome-binary']) {
      env['PUPPETEER_EXECUTABLE_PATH'] = String(options['chrome-binary']);
    }
    return this.spawnSuite(args, env);
  }
}

function toRepoRelPath(absPath: string): string {
  return path.relative(SOURCE_ROOT, absPath).replaceAll('\\', '/');
}

function writeSummaryJson(filePath: string, summary: TestRunnerSummary): void {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, {recursive: true});
  const tmpPath = path.join(dir, `.${path.basename(filePath)}.${process.pid}.tmp`);
  fs.writeFileSync(tmpPath, `${JSON.stringify(summary, null, 2)}\n`, 'utf-8');
  try {
    fs.renameSync(tmpPath, filePath);
  } catch (error) {
    try {
      fs.rmSync(tmpPath, {force: true});
    } catch {
      // Ignore cleanup errors when rethrowing rename failure.
    }
    throw error;
  }
}

interface TestSuite {
  readonly suiteName: SuiteName;
  containsPath(testId: TestId): boolean;
  match(testId: TestId): boolean;
  run(tests: TestId[]): RunResult;
}

function selectSuites(): {activeSuites: TestSuite[], excludedSuites: TestSuite[]} {
  const karmaTests = new KarmaTests(path.join(GEN_DIR, 'front_end'), path.join(GEN_DIR, 'inspector_overlay'));
  // Run front_end foundation tests in Node alongside Karma for local interactive runs.
  const includeFrontendInNode = shouldIncludeFrontendInNode({
    nodeUnitTests: Boolean(options['node-unit-tests']),
    debug: Boolean(options['debug']),
    autoWatch: Boolean(options['auto-watch']),
    isLuci: TestConfig.isLuci,
    isolatedScriptTestOutput: TestConfig.isolatedScriptTestOutput,
  });
  const [firstScriptDir, ...restScriptDirs] = SCRIPT_TEST_DIRECTORIES.map(dir => path.join(SOURCE_ROOT, dir));
  const allSuites: TestSuite[] = [
    new MochaApiTests(path.join(GEN_DIR, 'front_end')),
    karmaTests,
    ...(includeFrontendInNode ? [new MochaFrontendTests(path.join(GEN_DIR, 'front_end'))] : []),
    new MochaTests('e2e', path.join(GEN_DIR, 'test/e2e'), 'run_devtools_e2e_tests'),
    ...(!BUILD_WITH_CHROMIUM ? [new ForAgentsTests(path.join(GEN_DIR, 'for_agents'))] : []),
    new MochaAiEvalsTests('ai-evals', path.join(GEN_DIR, 'test/ai_evals')),
    new MochaTests('perf', path.join(GEN_DIR, 'test/perf')),
    new ScriptTests(firstScriptDir, ...restScriptDirs),
  ];
  const suiteFilterOptions = {
    nodeUnitTests: Boolean(options['node-unit-tests']),
    changed: Boolean(options['changed']),
  };
  return {
    activeSuites: allSuites.filter(suite => isSuiteActive(suite.suiteName, suiteFilterOptions)),
    excludedSuites: allSuites.filter(suite => !isSuiteActive(suite.suiteName, suiteFilterOptions)),
  };
}

/**
 * Resolves CLI or `--changed` test inputs, buckets them into active suites, classifies unmatched
 * explicit test files via the unmatched-test policy, and records an error if explicit inputs
 * matched nothing.
 *
 * Must run after any ninja build because `suite.match()` reads generated build manifests.
 */
function matchTestsToSuites(params: {
  input: {kind: 'changed', testIds: TestId[]}|{kind: 'explicit', rawTests: string[]},
  activeSuites: TestSuite[],
  excludedSuites: TestSuite[],
  nodeUnitTests: boolean,
}): {
  suites: Map<TestSuite, TestId[]>,
  skippedTestFiles: string[],
  inputErrors: string[],
} {
  const {input, activeSuites, excludedSuites, nodeUnitTests} = params;
  const isChanged = input.kind === 'changed';
  const inputErrors: string[] = [];
  const recordInputError = (message: string): void => {
    console.error(message);
    inputErrors.push(message);
  };

  let resolvedInputs: Array<{testId: TestId, fromGlob: boolean}>;
  if (input.kind === 'changed') {
    resolvedInputs = input.testIds.map(testId => ({testId, fromGlob: false}));
  } else {
    const isGlob = (value: string): boolean => /[*?[{]/.test(value);
    const tests = input.rawTests.length > 0 ? input.rawTests :
                                              defaultTestPaths({nodeUnitTests}).map(f => path.join(SOURCE_ROOT, f));
    const expanded = tests.flatMap(t => {
      if (TEST_ID_REGEX.test(t) || !isGlob(t)) {
        return [{rawInput: t, fromGlob: false}];
      }
      return fs.globSync(t).map(match => ({rawInput: match, fromGlob: true}));
    });
    resolvedInputs = [];
    for (const {rawInput, fromGlob} of expanded) {
      const testId = TestId.create(rawInput);
      if (!testId) {
        if (!fromGlob) {
          recordInputError(`Could not locate the test input for '${rawInput}'`);
        }
        continue;
      }
      resolvedInputs.push({testId, fromGlob});
    }
  }

  const unmatchedTestPolicy = buildUnmatchedTestPolicy({
    changed: isChanged,
    isLuci: TestConfig.isLuci,
  });
  const nodeUnitEnabled = activeSuites.some(suite => suite.suiteName === 'node-unit');
  const suites = new Map<TestSuite, TestId[]>();
  const skippedSet = new Set<string>();
  for (const {testId, fromGlob} of resolvedInputs) {
    const matchingSuites = activeSuites.filter(kind => kind.match(testId));
    if (matchingSuites.length > 0) {
      for (const suite of matchingSuites) {
        suites.get(suite)?.push(testId) ?? suites.set(suite, [testId]);
      }
      continue;
    }
    if (fromGlob) {
      continue;
    }

    const repoRelPath = toRepoRelPath(testId.pathPair.sourcePath);
    const matchesExcludedSuite = excludedSuites.some(
        suite => unmatchedTestPolicy.matchExcludedSuitesByPathOnly ? suite.containsPath(testId) : suite.match(testId));
    const action = classifyUnmatchedTest({
      repoRelPath,
      matchesExcludedSuite,
      nodeUnitEnabled,
      policy: unmatchedTestPolicy,
    });
    switch (action.kind) {
      case 'skip':
        skippedSet.add(repoRelPath);
        break;
      case 'warn':
        console.error(action.message);
        break;
      case 'error':
        recordInputError(action.message);
        break;
    }
  }

  if (input.kind === 'explicit' && input.rawTests.length > 0 && suites.size === 0 && inputErrors.length === 0 &&
      skippedSet.size === 0) {
    recordInputError(`No tests matched: ${input.rawTests.join(', ')}`);
  }

  return {
    suites,
    skippedTestFiles: Array.from(skippedSet).sort(),
    inputErrors,
  };
}

function executeSuites(suites: Map<TestSuite, TestId[]>, summaryJsonPath: string|undefined): {
  runs: SuiteRunSummary[],
  allPassed: boolean,
} {
  const runs: SuiteRunSummary[] = [];
  let allPassed = true;
  for (const [suite, files] of suites) {
    const repoRelFiles = Array.from(
        new Set(files.map(file => file.subTestId ? `${toRepoRelPath(file.pathPair.sourcePath)}:${file.subTestId}` :
                                                   toRepoRelPath(file.pathPair.sourcePath))));
    const result = suite.run(files);
    const replayCommand =
        formatReplayCommand(suite.suiteName, repoRelFiles, TestConfig.repetitions, TestConfig.shuffleSeed);
    runs.push({
      runner: suite.suiteName,
      files: repoRelFiles,
      repeat: TestConfig.repetitions,
      ...(TestConfig.shuffleSeed !== undefined ? {shuffleSeed: TestConfig.shuffleSeed} : {}),
      ok: result.ok,
      replayCommand,
      ...(!result.ok ? {failureOutput: formatFailureOutput(result.stdout, result.stderr)} : {}),
    });
    if (!result.ok) {
      allPassed = false;
      if (!summaryJsonPath && (TestConfig.repetitions > 1 || TestConfig.shuffleSeed !== undefined)) {
        console.error(`Replay: ${replayCommand}`);
      }
    }
  }
  return {runs, allPassed};
}

/**
 * TODO(333423685)
 * - watch
 **/
function main() {
  const rawTests = asArray(options['tests']);
  if (options['changed'] && rawTests.length > 0) {
    console.error('Cannot combine --changed with explicit test file arguments.');
    return 2;
  }

  let summaryJsonPath: string|undefined;
  if (options['summary-json'] !== undefined) {
    const trimmed = options['summary-json'].trim();
    if (!trimmed) {
      console.error('--summary-json requires a non-empty file path.');
      return 2;
    }
    summaryJsonPath = path.resolve(trimmed);
  }
  captureSuiteOutput = Boolean(summaryJsonPath);

  const {activeSuites, excludedSuites} = selectSuites();

  let changedTestIds: TestId[]|undefined;
  if (options['changed']) {
    let changedFiles: string[];
    try {
      changedFiles = discoverChangedFiles(SOURCE_ROOT);
    } catch (error) {
      console.error(error instanceof Error ? error.message : String(error));
      return 2;
    }
    // Exclude test/harness/ because it holds intentionally failing fixtures driven by scripts/test_harness.py.
    changedTestIds = resolveChangedTestFiles(SOURCE_ROOT, changedFiles)
                         .filter(relPath => !isFixturePath(relPath) && !isHarnessFixturePath(relPath))
                         .map(relPath => TestId.create(path.join(SOURCE_ROOT, relPath)))
                         .filter((id): id is TestId => id !== null);
  }

  const hasChangedActiveCandidate =
      changedTestIds?.some(id => activeSuites.some(suite => suite.containsPath(id))) ?? false;
  // Under --changed, skip ninja when no discovered test falls under an active suite so
  // docs-only, unmatched production-only, or e2e-only CLs exit cleanly without triggering a build.
  if (!options['skip-ninja'] && (!changedTestIds || hasChangedActiveCandidate)) {
    const status = ninja(isAIAgent() || summaryJsonPath ? 'pipe' : 'inherit');
    if (status !== 0) {
      return status;
    }
  }

  const {suites, skippedTestFiles, inputErrors} = matchTestsToSuites({
    input: changedTestIds ? {kind: 'changed', testIds: changedTestIds} : {kind: 'explicit', rawTests},
    activeSuites,
    excludedSuites,
    nodeUnitTests: Boolean(options['node-unit-tests']),
  });
  const {runs, allPassed} = executeSuites(suites, summaryJsonPath);

  const ok = allPassed && inputErrors.length === 0;
  if (summaryJsonPath) {
    writeSummaryJson(summaryJsonPath, {
      ok,
      repeat: TestConfig.repetitions,
      ...(TestConfig.shuffleSeed !== undefined ? {shuffleSeed: TestConfig.shuffleSeed} : {}),
      runs,
      skippedTestFiles,
      inputErrors,
    });
  } else if (skippedTestFiles.length > 0) {
    console.error(`Skipping test file(s) outside enabled suites: ${skippedTestFiles.join(', ')}`);
  }
  return ok ? 0 : 1;
}

process.exit(main());

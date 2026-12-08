// Copyright 2024 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as childProcess from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import yargs from 'yargs';
import unparse from 'yargs-unparser';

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
        .positional('tests', {
          type: 'string',
          desc: 'Path to the test suite, starting from out/Target/gen directory.',
          normalize: true,
          default: ['front_end', 'test/e2e'].map(f => path.relative(process.cwd(), path.join(SOURCE_ROOT, f))),
        })
        .strict()
        .parseSync();

const CONSUMED_OPTIONS = ['tests', 'skip-ninja', 'debug-driver', 'watch', 'verbose', 'node-unit-tests'];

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

function ninja(stdio: 'inherit'|'pipe', ...args: string[]) {
  let buildRoot = path.dirname(GEN_DIR);
  while (!fs.existsSync(path.join(buildRoot, 'args.gn'))) {
    const parent = path.dirname(buildRoot);
    if (parent === buildRoot) {
      throw new Error('Failed to find a build directory containing args.gn');
    }
    buildRoot = parent;
  }
  // autoninja can't always find ninja if not run from the checkout root, so
  // run it from there and pass the build root as an argument.
  const [exe, ninjaArgs]: [string, string[]] = os.platform() === 'win32' ?
      [process.env.ComSpec ?? 'cmd.exe', ['/c', 'autoninja.bat', '-C', buildRoot, ...args]] :
      ['autoninja', ['-C', buildRoot, ...args]];
  const result = runProcess(exe, ninjaArgs, {
    encoding: 'utf-8',
    cwd: CHECKOUT_ROOT,
    stdio,
    ...(stdio === 'pipe' ? {maxBuffer: 50 * 1024 * 1024} : {}),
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
  const {output: [, output]} = result;
  return {status: exitStatus, output};
}

class Tests {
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

  protected run(tests: TestId[], args: string[]) {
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

      const result = runProcess(this.executable, argumentsForNode, {
        encoding: 'utf-8',
        stdio: 'inherit',
        cwd: this.cwd,
      });
      return !result.error && (result.status ?? 1) === 0;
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

  override run(tests: TestId[]) {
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

  override run(tests: TestId[]) {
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
  protected override readonly manifestFile = 'tests.txt';
  readonly #wrapperName?: string;

  constructor(suite: string, wrapperName?: string, ...extraSuites: string[]) {
    super(suite, ...extraSuites);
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

  override run(tests: TestId[]) {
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

  override run(tests: TestId[]) {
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

  override run(tests: TestId[]) {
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
  override readonly cwd = path.join(SOURCE_ROOT, 'for_agents');

  #getWrapper(): string|undefined {
    if (options['debug'] || options['debug-driver']) {
      return undefined;
    }
    const wrapper = path.join(BUILD_ROOT, 'bin', 'run_chrome_devtools_mcp_tests');
    return fs.existsSync(wrapper) ? wrapper : undefined;
  }

  override get executable() {
    return this.#getWrapper() ?? super.executable;
  }

  override run(tests: TestId[]) {
    const args: string[] = [];
    if (!this.#getWrapper()) {
      if (options['debug-driver']) {
        args.push('--inspect-brk');
      } else if (options['debug']) {
        args.push('--inspect');
      }
      args.push(path.join(this.suite.buildPath, 'run-tests.js'));
    }
    const isWholeSuite =
        tests.length === 1 && path.normalize(tests[0].pathPair.buildPath) === path.normalize(this.suite.buildPath);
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
    const result = runProcess(this.executable, args, {
      encoding: 'utf-8',
      stdio: 'inherit',
      cwd: this.cwd,
      env,
    });
    return !result.error && (result.status ?? 1) === 0;
  }
}

/**
 * TODO(333423685)
 * - watch
 **/
function main() {
  const tests = asArray(options['tests']);
  const karmaTests = new KarmaTests(path.join(GEN_DIR, 'front_end'), path.join(GEN_DIR, 'inspector_overlay'));
  // Keep default front_end runs on Karma while routing mcp tests to Node.
  const mochaFrontendTests = options['node-unit-tests'] ?
      new MochaFrontendTests(path.join(GEN_DIR, 'front_end'), path.join(GEN_DIR, 'mcp')) :
      new MochaFrontendTests(path.join(GEN_DIR, 'mcp'));
  const [firstScriptDir, ...restScriptDirs] = SCRIPT_TEST_DIRECTORIES.map(dir => path.join(SOURCE_ROOT, dir));
  const enabledSuites = [
    new MochaApiTests(path.join(GEN_DIR, 'front_end')),
    ...(options['node-unit-tests'] ? [] : [karmaTests]),
    mochaFrontendTests,
    new MochaTests(path.join(GEN_DIR, 'test/e2e'), 'run_devtools_e2e_tests'),
    ...(!BUILD_WITH_CHROMIUM ? [new ForAgentsTests(path.join(GEN_DIR, 'for_agents/tests'))] : []),
    new MochaAiEvalsTests(path.join(GEN_DIR, 'test/ai_evals')),
    new MochaTests(path.join(GEN_DIR, 'test/perf')),
    new ScriptTests(firstScriptDir, ...restScriptDirs),
  ];
  const disabledSuites: Tests[] = options['node-unit-tests'] ? [karmaTests] : [];

  if (!options['skip-ninja']) {
    // For a devtools only checkout, it is fast enough to build everything. For
    // a chromium checkout we want to build only the targets that are needed.
    // The location of DevTools inside of the chromium checkout, as a GN label
    // prefix (e.g. `third_party/devtools`).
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
    const {status} = ninja(isAIAgent() ? 'pipe' : 'inherit', ...targets);
    if (status !== 0) {
      return status;
    }
  }

  const isGlob = (input: string) => /[*?[{]/.test(input);
  const suites = new Map<(typeof enabledSuites)[number], TestId[]>();
  const resolvedInputs = tests.flatMap(t => {
    if (TEST_ID_REGEX.test(t) || !isGlob(t)) {
      return [{input: t, fromGlob: false}];
    }
    return fs.globSync(t).map(match => ({input: match, fromGlob: true}));
  });
  let hasInputError = false;
  for (const {input, fromGlob} of resolvedInputs) {
    const testId = TestId.create(input);
    if (!testId) {
      if (!fromGlob) {
        console.error(`Could not locate the test input for '${input}'`);
        hasInputError = true;
      }
      continue;
    }

    const matchingSuites = enabledSuites.filter(kind => kind.match(testId));
    if (matchingSuites.length === 0) {
      if (!fromGlob) {
        if (disabledSuites.some(suite => suite.match(testId))) {
          console.error(
              `Test '${testId.pathPair.sourcePath}' belongs to a suite that is not enabled under --node-unit-tests.`);
        } else {
          console.error(
              `No test suite matched '${testId.pathPair.sourcePath}' — run ./dt verify-cl to check BUILD.gn wiring`);
        }
        hasInputError = true;
      }
      continue;
    }

    for (const suite of matchingSuites) {
      suites.get(suite)?.push(testId) ?? suites.set(suite, [testId]);
    }
  }

  if (suites.size > 0) {
    let allPassed = true;
    for (const [suite, files] of suites) {
      if (!suite.run(files)) {
        allPassed = false;
      }
    }
    return allPassed && !hasInputError ? 0 : 1;
  }
  if (tests.length > 0 || hasInputError) {
    if (!hasInputError) {
      console.error(`No tests matched: ${tests.join(', ')}`);
    }
    return 1;
  }
  let allPassed = true;
  for (const kind of enabledSuites) {
    const suiteTestIds = [kind.suite, ...kind.extraPaths].map(dir => TestId.create(dir.sourcePath));
    const validTestIds = suiteTestIds.filter((id): id is TestId => id !== null);
    if (validTestIds.length !== suiteTestIds.length || !kind.run(validTestIds)) {
      allPassed = false;
    }
  }
  return allPassed ? 0 : 1;
}

process.exit(main());

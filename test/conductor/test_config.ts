// Copyright 2024 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as childProcess from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import yargs from 'yargs';
import {hideBin} from 'yargs/helpers';

import {createSeededRandom, shuffleInPlace} from '../../front_end/testing/Shuffle.js';

import {
  asArray,
  commandLineArgs,
  DiffBehaviors,
  expandResponseFiles,
} from './commandline.js';
import {
  BUILD_ROOT,
  defaultChromePath,
  DEVTOOLS_SOURCE_ROOT,
  resolveBuildTestId,
} from './paths.js';
import {shardFilter} from './sharding.js';
import {TEST_ID_REGEX} from './test_expectations_matcher.js';

function sliceArrayFromElement(array: string[], element: string) {
  const index = array.lastIndexOf(element);
  return index < 0 ? array : array.slice(index + 1);
}

const argv = sliceArrayFromElement(expandResponseFiles(hideBin(process.argv)), '--');

const options = commandLineArgs(yargs(argv)).help(false).parseSync();
interface Config {
  tests: string[];
  excludedTests: string[];
  verbose: number;
  artifactsDir: string;
  chromeBinary: string;
  /** Additional Chrome features to enable, from `--enable-features`. */
  enabledFeatures: string[];
  /** Additional Chrome features to disable, from `--disable-features`. */
  disabledFeatures: string[];
  debug: boolean;
  headless: boolean;
  coverage: boolean;
  cssCoverage: boolean;
  repetitions: number;
  onDiff: {update: boolean|string[], throw: boolean};
  shuffleSeed?: number;
  mochaGrep:|{invert?: boolean, grep?: string}|{invert?: boolean, fgrep?: string};
  copyScreenshotGoldens: boolean;
  retries: number;
  configureChrome: (executablePath: string) => void;
  cpuThrottle: number;
  shardCount: number;
  shardNumber: number;
  shardBias: number;
  isAiAgent: boolean;
  isAiEvalTest: boolean;
  isLuci: boolean;
  isPerfTest: boolean;
  expectationsFile?: string;
  bail: boolean;
  forceScreenshots: boolean;
  /** Unit tests only: audit the rendered test DOM with axe after each passing test (`--audit-a11y`). */
  auditA11y: boolean;
  otaUsername?: string;
  otaPassword?: string;
  isolatedScriptTestOutput?: string;
  dryRun: boolean;
  jobs?: number;
  timeout?: number;
}

const diffBehaviors = asArray(options['on-diff']);
// --diff=throw is the default, so set the option to true if there is either no --diff=no-throw or if it is overridden
// by a later --diff=throw
const onDiffThrow = !diffBehaviors.includes(DiffBehaviors.NO_THROW) ||
    sliceArrayFromElement(diffBehaviors, DiffBehaviors.NO_THROW)
        .includes(
            DiffBehaviors.THROW,
        );
// --diff=no-update overrules any previous --diff=update or --diff=update=X.
const onDiffUpdate = sliceArrayFromElement(
                         diffBehaviors,
                         DiffBehaviors.NO_UPDATE,
                         )
                         .filter(v => v.startsWith(DiffBehaviors.UPDATE));
// --diff=update overrules any previous --diff=update=X. Subsequent --diff=update=X overrule any previous --diff=update.
const diffUpdateFilters = sliceArrayFromElement(
                              onDiffUpdate,
                              DiffBehaviors.UPDATE,
                              )
                              .map(v => v.substring(v.indexOf('=') + 1));

const onDiffUpdateAll = onDiffUpdate.length > 0 && diffUpdateFilters.length === 0;
const onDiffUpdateSelected = onDiffUpdate.length > 0 ? diffUpdateFilters : false;

function parseFeatures(value?: string|string[]): string[] {
  return asArray(value).flatMap(v => v.split(',')).map(f => f.trim()).filter(Boolean);
}

function mochaGrep(): Config['mochaGrep'] {
  if (!(options['grep'] ?? options['fgrep'])) {
    return {};
  }
  const isFixed = Boolean(options['fgrep']);
  const grep: Config['mochaGrep'] = isFixed ? {fgrep: options['fgrep']} : {grep: options['grep']};

  if (options['invert-grep']) {
    grep.invert = true;
  }
  return grep;
}

function getFilterTokens(): string[] {
  const tokens: string[] = [];
  for (const filterArg of asArray(options['isolated-script-test-filter'])) {
    for (const token of filterArg.split('::').map(t => t.trim()).filter(Boolean)) {
      tokens.push(token);
    }
  }
  for (const filterFile of asArray(options['isolated-script-test-filter-file'])) {
    const content = fs.readFileSync(path.resolve(filterFile), 'utf-8');
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.split('#')[0].trim();
      if (!line) {
        continue;
      }
      for (const token of line.split('::').map(t => t.trim()).filter(Boolean)) {
        tokens.push(token);
      }
    }
  }
  return tokens;
}

function getTestsFromOptions(): {tests: string[], excludedTests: string[]} {
  const rawTests = asArray(options['tests'] as string | string[] | undefined);
  const filterTokens = getFilterTokens();
  const positiveFilters = filterTokens.filter(t => !t.startsWith('-'));
  const negativeFilters = filterTokens.filter(t => t.startsWith('-')).map(t => t.slice(1)).filter(Boolean);
  return {
    tests: [...rawTests, ...positiveFilters.map(resolveBuildTestId)],
    excludedTests: negativeFilters.map(resolveBuildTestId),
  };
}

function runProcess(
    exe: string,
    args: string[],
    options: childProcess.SpawnSyncOptionsWithStringEncoding,
) {
  return childProcess.spawnSync(exe, args, options);
}

function configureChrome(executablePath: string) {
  if (os.type() === 'Windows_NT') {
    const result = runProcess(
        process.env.ComSpec ?? 'cmd.exe',
        [
          '/c',
          'python3',
          path.join(DEVTOOLS_SOURCE_ROOT, 'scripts', 'deps', 'set_lpac_acls.py'),
          path.dirname(executablePath),
        ],
        {
          encoding: 'utf-8',
          stdio: 'inherit',
        },
    );
    if (result.error || (result.status ?? 1) !== 0) {
      throw new Error('Setting permissions failed: ' + result.error?.message);
    }
  }
}

export function isAIAgent(): boolean {
  return [
    'GEMINI_CLI',
    'CLAUDECODE',
    'CODEX_SANDBOX',
    'CURSOR_AGENT',
    'AI_AGENT',
    'ANTIGRAVITY_AGENT',
  ].some(agent => agent in process.env);
}

const getDefaultArtifactDir = () => {
  if (options['isolated-script-test-output']) {
    const outDir = path.dirname(path.resolve(options['isolated-script-test-output']));
    fs.mkdirSync(outDir, {recursive: true});
    return outDir;
  }
  const artifactsPath = path.join(BUILD_ROOT, 'artifacts');
  if (fs.existsSync(BUILD_ROOT) && !fs.existsSync(artifactsPath)) {
    fs.mkdirSync(artifactsPath, {recursive: true});
  }
  return artifactsPath;
};

const {tests: parsedTests, excludedTests: parsedExcludedTests} = getTestsFromOptions();

const repetitions = options['repeat'];
if (!Number.isInteger(repetitions) || repetitions < 1) {
  throw new Error(`Invalid value for --repeat: ${repetitions}. Expected a positive integer.`);
}

const rawSeed = options['shuffle-seed'];
if (rawSeed !== undefined && (!Number.isInteger(rawSeed) || rawSeed < 0 || rawSeed > 0xffffffff)) {
  throw new Error(`Invalid value for --shuffle-seed: ${rawSeed}. Expected an integer in [0, 4294967295].`);
}

const shuffleSeed =
    (options['shuffle'] || rawSeed !== undefined) ? (rawSeed ?? Math.floor(Math.random() * 0x100000000)) : undefined;

export const TestConfig: Config = {
  tests: parsedTests,
  excludedTests: parsedExcludedTests,
  verbose: Number(options['verbose'] ?? 0),
  artifactsDir: options['artifacts-dir'] ? path.resolve(options['artifacts-dir']) : getDefaultArtifactDir(),
  chromeBinary: options['chrome-binary'] ?? defaultChromePath(),
  enabledFeatures: parseFeatures(options['enable-features']),
  disabledFeatures: parseFeatures(options['disable-features']),
  debug: options['debug'],
  headless: options['headless'] === undefined ? !options['debug'] : options['headless'],
  coverage: options['coverage'],
  cssCoverage: options['css-coverage'],
  repetitions,
  onDiff: {
    update: onDiffUpdateAll || onDiffUpdateSelected,
    throw: onDiffThrow,
  },
  shuffleSeed,
  mochaGrep: mochaGrep(),
  copyScreenshotGoldens: false,
  retries: options['retries'],
  configureChrome,
  cpuThrottle: options['cpu-throttle'],
  shardCount: options['shard-count'],
  shardNumber: options['shard-number'],
  shardBias: options['shard-bias'],
  isAiAgent: isAIAgent(),
  isAiEvalTest: false,
  isLuci: process.env['LUCI_CONTEXT'] !== undefined,
  isPerfTest: false,
  expectationsFile: options['expectations-file'] ? path.resolve(options['expectations-file']) : undefined,
  bail: options['bail'],
  forceScreenshots: Boolean(options['force-screenshots']),
  auditA11y: Boolean(options['audit-a11y']),
  otaUsername: options['ota-username'],
  otaPassword: options['ota-password'],
  isolatedScriptTestOutput:
      options['isolated-script-test-output'] ? path.resolve(options['isolated-script-test-output']) : undefined,
  dryRun: Boolean(options['dry-run']),
  jobs: options['jobs'],
  timeout: options['debug'] ? 0 : options['timeout'],
};

/**
 * Logs the active shuffle seed to stderr unless running in dry-run mode.
 */
export function logShuffleSeed(): void {
  if (TestConfig.shuffleSeed !== undefined && !TestConfig.dryRun) {
    process.stderr.write(
        `Shuffling tests with seed ${TestConfig.shuffleSeed} (re-run with --shuffle-seed=${TestConfig.shuffleSeed})\n`,
    );
  }
}

export function shuffleTests(tests: string[]): string[] {
  if (TestConfig.shuffleSeed !== undefined) {
    shuffleInPlace(tests, createSeededRandom(TestConfig.shuffleSeed));
  }
  return tests;
}

export function loadTests(testDirectory: string, filename = 'tests.txt'): string[] {
  const tests = fs.readFileSync(path.join(testDirectory, filename))
                    .toString()
                    .split('\n')
                    .map(t => t.trim())
                    .filter(t => t.length > 0)
                    .map(t => path.normalize(path.join(testDirectory, t)))
                    .filter(
                        t => TestConfig.tests.some((spec: string) => {
                          if (TEST_ID_REGEX.test(spec)) {
                            spec = spec.match(TEST_ID_REGEX)![1];
                          }
                          return t.startsWith(spec);
                        }),
                        )
                    // To keep sharding deterministic, use the relative path from the test directory, NOT the
                    // absolute file path on disk. Also replace backward slashes with forward slashes so sharding stays
                    // the same across windows, linux and mac.
                    .filter(
                        t => shardFilter(
                            TestConfig,
                            path.relative(testDirectory, t).replaceAll('\\', '/'),
                            ),
                    );
  return shuffleTests(tests);
}

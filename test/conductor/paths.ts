// Copyright 2024 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

import build from '../build.json' with {type : 'json'};

import {TEST_ID_REGEX} from './test_expectations_matcher.js';

export const DEVTOOLS_SOURCE_ROOT: string = path.resolve(import.meta.dirname, '..', build.SOURCE_ROOT);
export const CHECKOUT_ROOT: string = path.resolve(import.meta.dirname, '..', build.CHECKOUT_ROOT);
export const BUILD_ROOT: string = path.resolve(import.meta.dirname, '..', build.BUILD_ROOT);
export const BUILD_WITH_CHROMIUM: boolean = build.BUILD_WITH_CHROMIUM;
export const SOURCE_ROOT: string =
    !BUILD_WITH_CHROMIUM && CHECKOUT_ROOT !== DEVTOOLS_SOURCE_ROOT ? CHECKOUT_ROOT : DEVTOOLS_SOURCE_ROOT;
export const GEN_DIR: string = path.resolve(BUILD_ROOT, 'gen', path.relative(CHECKOUT_ROOT, SOURCE_ROOT));

function rebase(fromRoot: string, toRoot: string, filename: string, newExt?: string) {
  if (!path.isAbsolute(filename) || !path.isAbsolute(fromRoot) || !path.isAbsolute(toRoot)) {
    return filename;
  }

  const relative = path.relative(fromRoot, filename);
  if (relative.startsWith('.')) {
    return filename;
  }
  if (!path.relative(toRoot, filename).startsWith('.') && toRoot.length > fromRoot.length) {
    return filename;
  }

  const rebased = path.resolve(toRoot, relative);
  if (!newExt) {
    return rebased;
  }

  const {ext} = path.parse(rebased);
  return ext.length > 0 ? rebased.substring(0, rebased.length - ext.length) + newExt : rebased;
}

export const SCRIPT_TEST_DIRECTORIES: readonly string[] = [
  'scripts/eslint_rules/tests',
  'scripts/stylelint_rules/tests',
  'scripts/build/tests',
  'scripts/gn_deps_verifier/tests',
  'scripts/lint/tests',
  'scripts/ai_assistance',
  'test/ai_evals/report',
  'test/conductor',
  'test/shared',
  'scripts/verify_cl/tests',
];

/**
 * Returns whether `filePath` is inside a `fixtures/` directory segment on POSIX or Windows paths.
 */
export function isFixturePath(filePath: string): boolean {
  return /(?:^|[\\/])fixtures[\\/]/.test(filePath);
}

/**
 * Reads a GN-generated test manifest (`tests.txt` or `foundation_tests.txt`) and resolves each
 * entry to a normalized absolute build path relative to the manifest's directory.
 *
 * Throws an actionable error if the manifest file does not exist (for example, when `--skip-ninja`
 * is passed before a build has generated it).
 */
export function loadManifestBuildPaths(manifestPath: string): string[] {
  let content: string;
  try {
    content = fs.readFileSync(manifestPath, 'utf-8');
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
      throw new Error(`Test manifest '${manifestPath}' not found. Run a build without --skip-ninja first.`);
    }
    throw error;
  }
  const manifestDir = path.dirname(manifestPath);
  return content.split(/\r?\n/)
      .map(line => line.trim())
      .filter(Boolean)
      .map(entry => path.normalize(path.join(manifestDir, entry)));
}

/**
 * Returns whether `buildPath` (a compiled test file or containing directory) matches at least one
 * entry in `manifestEntries`.
 */
export function matchesManifest(buildPath: string, manifestEntries: readonly string[]): boolean {
  return manifestEntries.some(entry => isContainedInDirectory(entry, buildPath));
}

export function isContainedInDirectory(contained: string, directory: string): boolean {
  return !path.relative(directory, contained).startsWith('..');
}

export class PathPair {
  readonly sourcePath: string;
  readonly buildPath: string;
  protected constructor(sourcePath: string, buildPath: string) {
    this.sourcePath = sourcePath;
    this.buildPath = buildPath;
    if (!path.isAbsolute(sourcePath) || !path.isAbsolute(buildPath)) {
      throw new Error('Repo paths must be absolute');
    }
  }

  static get(pathname: string): PathPair|null {
    const absPath = path.normalize(path.resolve(pathname));
    if (!absPath) {
      return null;
    }

    const sourcePath = rebase(GEN_DIR, SOURCE_ROOT, absPath, '.ts');
    const buildPath = rebase(SOURCE_ROOT, GEN_DIR, absPath, '.js');

    return new PathPair(sourcePath, buildPath);
  }
}

// Test is either identified by the test file or a test file + the id for the
// subtest in that file.
export class TestId<Pair extends PathPair = PathPair> {
  readonly pathPair: Pair;
  readonly subTestId?: string;
  protected constructor(pathPair: Pair, subTestId?: string) {
    this.pathPair = pathPair;
    this.subTestId = subTestId;
  }

  toBuildTestId(): string {
    if (!this.subTestId) {
      return this.pathPair.buildPath;
    }
    return `${this.pathPair.buildPath}:${this.subTestId}`;
  }

  static create(testId: string): TestId<PathPair>|null {
    let subTestId = undefined;
    let pathname = testId;
    if (TEST_ID_REGEX.test(testId)) {
      const match = testId.match(TEST_ID_REGEX)!;
      subTestId = match[2];
      pathname = match[1];
    }
    const pathPair = PathPair.get(pathname);
    if (!pathPair) {
      return null;
    }
    return new TestId(pathPair, subTestId);
  }
}

/**
 * Converts a test ID or file path (such as `front_end/core/common/Color.test.ts:case_name`
 * from ResultDB or TestExpectations) into an absolute path in GEN_DIR with a `.js` extension.
 */
export function resolveBuildTestId(spec: string): string {
  let file = spec;
  let caseName: string|undefined;
  if (TEST_ID_REGEX.test(spec)) {
    const match = spec.match(TEST_ID_REGEX)!;
    file = match[1];
    caseName = match[2];
  }
  const normalizedFile = file.replaceAll('\\', '/');
  const isScriptTest = [
    'scripts/',
    'test/ai_evals/report/',
    'test/conductor/',
    'test/shared/',
  ].some(dir => normalizedFile.startsWith(dir));
  if (isScriptTest) {
    const absoluteFile = path.join(SOURCE_ROOT, file);
    return caseName !== undefined ? `${absoluteFile}:${caseName}` : absoluteFile;
  }
  const jsFile = file.replace(/\.ts$/, '.js');
  const absoluteJsFile = path.isAbsolute(jsFile) ? path.normalize(jsFile) : path.join(GEN_DIR, jsFile);
  return caseName !== undefined ? `${absoluteJsFile}:${caseName}` : absoluteJsFile;
}

export function defaultChromePath(): string {
  if (BUILD_WITH_CHROMIUM) {
    // In a full chromium checkout, find the chrome binary in the build directory.
    const paths = {
      linux: path.join('chrome'),
      darwin: path.join('Chromium.app', 'Contents', 'MacOS', 'Chromium'),
      win32: path.join('chrome.exe'),
    };
    return path.join(BUILD_ROOT, paths[os.platform() as 'linux' | 'win32' | 'darwin']);
  }
  return path.join(DEVTOOLS_SOURCE_ROOT, 'third_party', 'chrome', localChromePath());
}

function localChromePath() {
  const platform = os.platform();
  switch (platform) {
    case 'linux':
      return path.join('chrome-linux', 'chrome-linux64', 'chrome');
    case 'darwin': {
      const name = os.arch() === 'arm64' ? 'chrome-mac-arm64' : 'chrome-mac-x64';
      return path.join(name, name, 'Google Chrome for Testing.app', 'Contents', 'MacOS', 'Google Chrome for Testing');
    }
    case 'win32':
      return path.join('chrome-win', 'chrome-win64', 'chrome.exe');
    default:
      throw new Error(`Unsupported platform: ${platform}`);
  }
}

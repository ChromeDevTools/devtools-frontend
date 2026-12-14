// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {spawn} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import * as fs from 'node:fs';
import {createRequire} from 'node:module';
import * as os from 'node:os';
import * as path from 'node:path';
import {pathToFileURL} from 'node:url';
import type ts from 'typescript';

import {isNotFoundError} from '../../gn_deps_verifier/utils/error.ts';
import {
  extractAddedSourceLinesFromPatch,
  isInstrumentableProductionFile,
  readGitChanges,
} from '../checks/diff_coverage.ts';

import {applyMutant, generateMutants, type Mutant} from './mutator.ts';

export type {Mutant};

export interface MutatedModule {
  /** Repository-relative `.ts` source path. */
  file: string;
  /** Transpiled JavaScript source for the module under test. */
  source: string;
}

export type MutationTestRunner = (testFiles: readonly string[], module: MutatedModule) => Promise<boolean>;

export type MutationReport =|{status: 'skipped', reason: string}|
    {status: 'ok', tested: number, killed: number, survived: number, capped: boolean, survivors: Mutant[]};

export interface RunMutationOptions {
  rootDir: string;
  outDir: string;
  genDir?: string;
  patchText?: string;
  maxMutants?: number;
  testRunner?: MutationTestRunner;
}

const DEFAULT_MAX_MUTANTS = 25;
const MUTANT_RUN_TIMEOUT_MS = 30_000;
const DEVTOOLS_BUNDLE_ASSIGNMENT = /^\s*devtools_bundle\s*=\s*(true|false)\s*$/;

let typescript: typeof ts|undefined;

function loadTypeScript(): typeof ts {
  typescript ??= createRequire(import.meta.url)('typescript') as typeof ts;
  return typescript;
}

async function readFileOrNull(filePath: string): Promise<string|null> {
  try {
    return await fs.promises.readFile(filePath, 'utf-8');
  } catch (error: unknown) {
    if (isNotFoundError(error)) {
      return null;
    }
    throw error;
  }
}

async function isUnbundledBuild(argsGnPath: string): Promise<boolean> {
  const content = await readFileOrNull(argsGnPath);
  if (content === null) {
    return false;
  }
  let lastValue: string|undefined;
  for (const line of content.split(/\r?\n/)) {
    const match = DEVTOOLS_BUNDLE_ASSIGNMENT.exec(line.replace(/#.*$/, ''));
    if (match) {
      lastValue = match[1];
    }
  }
  return lastValue === 'false';
}

async function readFoundationTests(foundationTestsPath: string): Promise<Set<string>|null> {
  const content = await readFileOrNull(foundationTestsPath);
  if (content === null) {
    return null;
  }
  const tests = new Set<string>();
  for (const rawLine of content.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      continue;
    }
    const normalized = trimmed.replaceAll('\\', '/').replace(/^(?:\.\/)+/, '').replace(/\.js$/, '.ts');
    tests.add(normalized.startsWith('front_end/') ? normalized : `front_end/${normalized}`);
  }
  return tests;
}

function countSourceLines(content: string): number {
  if (content.length === 0) {
    return 0;
  }
  const normalized = content.endsWith('\n') ? content.slice(0, -1) : content;
  return normalized.length === 0 ? 0 : normalized.split(/\r?\n/).length;
}

function transpileTypeScript(file: string, sourceText: string): string|null {
  const tsModule = loadTypeScript();
  const {outputText, diagnostics} = tsModule.transpileModule(sourceText, {
    fileName: file,
    reportDiagnostics: true,
    compilerOptions: {
      target: tsModule.ScriptTarget.ES2023,
      module: tsModule.ModuleKind.ESNext,
      experimentalDecorators: true,
      preserveConstEnums: true,
    },
  });
  if (diagnostics && diagnostics.length > 0) {
    return null;
  }
  return outputText;
}

function isFoundationProductionSource(file: string): boolean {
  return isInstrumentableProductionFile(file) && file.startsWith('front_end/') && file.endsWith('.ts');
}

/**
 * Returns changed or untracked TypeScript production files under `front_end/`, sorted
 * deterministically by repository-relative path. Untracked files carry `changedLines: null`
 * to indicate all lines in the file are new.
 */
function collectChangedProductionFiles(
    addedByFile: ReadonlyMap<string, ReadonlySet<number>>,
    untrackedFiles: readonly string[],
    ): Array<{file: string, changedLines: ReadonlySet<number>| null}> {
  const entries: Array<{file: string, changedLines: ReadonlySet<number>| null}> = [];
  for (const [file, changedLines] of addedByFile.entries()) {
    if (isFoundationProductionSource(file)) {
      entries.push({file, changedLines});
    }
  }
  for (const file of untrackedFiles) {
    if (!addedByFile.has(file) && isFoundationProductionSource(file)) {
      entries.push({file, changedLines: null});
    }
  }
  return entries.sort((a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : 0));
}

/**
 * Spawns Node's foundation `run-mocha.js` directly against compiled `realGenDir` test files,
 * injecting the transpiled module through `load_hook.mjs` without writing to `realGenDir`.
 */
function createNodeFoundationRunner(rootDir: string, outDir: string, realGenDir: string): MutationTestRunner {
  const nodeModulesHookUrl = pathToFileURL(path.join(rootDir, 'scripts', 'node_modules_hook.mjs')).href;
  const loadHookUrl = pathToFileURL(path.join(import.meta.dirname, 'load_hook.mjs')).href;

  return async (testFiles, module) => {
    const testGenPaths = testFiles.map(file => path.join(realGenDir, file.replace(/\.ts$/, '.js')));
    const env: NodeJS.ProcessEnv = {...process.env};
    delete env['LUCI_CONTEXT'];

    const tempFile = path.join(os.tmpdir(), `verify-cl-mutant-${process.pid}-${randomUUID()}.mjs`);
    try {
      await fs.promises.writeFile(tempFile, module.source, 'utf-8');
      env['DEVTOOLS_MUTATE_URL'] = pathToFileURL(path.join(realGenDir, module.file.replace(/\.ts$/, '.js'))).href;
      env['DEVTOOLS_MUTATE_FILE'] = tempFile;
      const args = [
        '--import',
        nodeModulesHookUrl,
        '--import',
        loadHookUrl,
        path.join(realGenDir, 'test', 'unit', 'run-mocha.js'),
        '--bail',
        '--timeout=2000',
        ...testGenPaths,
      ];
      return await new Promise<boolean>((resolve, reject) => {
        const child =
            spawn(process.execPath, args, {cwd: outDir, env, stdio: 'ignore', timeout: MUTANT_RUN_TIMEOUT_MS});
        child.once('error', reject);
        child.once('close', (code, signal) => resolve(code === 0 && signal === null));
      });
    } finally {
      await fs.promises.rm(tempFile, {force: true});
    }
  };
}

/**
 * Runs diff-scoped mutation testing against matching Node foundation unit tests for changed
 * TypeScript production files under `front_end/`.
 */
export async function runMutationTesting(options: RunMutationOptions): Promise<MutationReport> {
  const resolvedRoot = await fs.promises.realpath(path.resolve(options.rootDir));
  const genDir = options.genDir ?? path.join(options.outDir, 'gen');
  const maxMutants = options.maxMutants ?? DEFAULT_MAX_MUTANTS;

  const isUnbundled = await isUnbundledBuild(path.join(options.outDir, 'args.gn'));
  if (!isUnbundled) {
    return {
      status: 'skipped',
      reason: 'Mutation testing requires an unbundled build (devtools_bundle = false in args.gn).',
    };
  }
  const foundationTestsPath = path.join(genDir, 'front_end', 'foundation_tests.txt');
  const foundationTests = await readFoundationTests(foundationTestsPath);
  if (!foundationTests) {
    return {
      status: 'skipped',
      reason: `Foundation test manifest not found at ${
          foundationTestsPath}. Build test/unit:devtools_node_unit_tests first.`,
    };
  }
  if (!options.testRunner) {
    const runMochaPath = path.join(genDir, 'test', 'unit', 'run-mocha.js');
    if (!fs.existsSync(runMochaPath)) {
      return {
        status: 'skipped',
        reason: `Node foundation runner not found at ${runMochaPath}. Build test/unit:devtools_node_unit_tests first.`,
      };
    }
  }

  const {patchText, untrackedFiles} = options.patchText !== undefined ?
      {patchText: options.patchText, untrackedFiles: []} :
      await readGitChanges(resolvedRoot);
  const addedByFile = extractAddedSourceLinesFromPatch(patchText);
  const changedFoundationTests =
      Array.from(new Set([...addedByFile.keys(), ...untrackedFiles])).filter(file => foundationTests.has(file)).sort();
  const changedProdEntries = collectChangedProductionFiles(addedByFile, untrackedFiles);
  const testRunner = options.testRunner ??
      createNodeFoundationRunner(resolvedRoot, options.outDir, await fs.promises.realpath(genDir));

  let tested = 0;
  let capped = false;
  // Mutants whose tests still passed, indicating a potential gap in test assertions on the changed line.
  const survivors: Mutant[] = [];

  for (const entry of changedProdEntries) {
    const {file} = entry;
    const dir = path.posix.dirname(file);
    const colocated = file.replace(/\.ts$/, '.test.ts');
    const matchedTests = Array.from(new Set([
      ...(foundationTests.has(colocated) ? [colocated] : []),
      ...changedFoundationTests.filter(testFile => path.posix.dirname(testFile) === dir),
    ]));
    if (matchedTests.length === 0) {
      continue;
    }

    if (!fs.existsSync(path.join(genDir, file.replace(/\.ts$/, '.js')))) {
      continue;
    }

    const sourceText = await fs.promises.readFile(path.join(resolvedRoot, file), 'utf-8');
    const changedLines =
        entry.changedLines ?? new Set(Array.from({length: countSourceLines(sourceText)}, (_, i) => i + 1));
    const mutants = generateMutants({file, sourceText, changedLines});
    if (mutants.length === 0) {
      continue;
    }
    if (tested >= maxMutants) {
      capped = true;
      break;
    }
    const baselineJs = transpileTypeScript(file, sourceText);
    if (baselineJs === null) {
      continue;
    }
    // Run the matched tests against the unmutated transpiled source first so pre-existing test
    // failures or transpile mismatches are not counted as killed mutants.
    const baselinePassed = await testRunner(matchedTests, {file, source: baselineJs});
    if (!baselinePassed) {
      continue;
    }

    for (const mutant of mutants) {
      const mutatedJs = transpileTypeScript(file, applyMutant(sourceText, mutant));
      if (mutatedJs === null) {
        continue;
      }
      if (tested >= maxMutants) {
        capped = true;
        break;
      }
      const passed = await testRunner(matchedTests, {file, source: mutatedJs});
      tested++;
      if (passed) {
        survivors.push(mutant);
      }
    }
    if (capped) {
      break;
    }
  }

  return {
    status: 'ok',
    tested,
    killed: tested - survivors.length,
    survived: survivors.length,
    capped,
    survivors,
  };
}

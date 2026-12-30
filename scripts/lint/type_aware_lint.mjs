// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {ESLint} from 'eslint';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import {pathToFileURL} from 'node:url';
import {Worker} from 'node:worker_threads';
import ts from 'typescript';

import {devtoolsRootPath} from '../devtools_paths.js';

/**
 * Rules marked `requiresTypeChecking` upstream that only use AST/compiler
 * options under this repository's configuration and therefore stay in tier A.
 */
export const TIER_A_OVERRIDES = new Set([
  '@typescript-eslint/naming-convention',
]);

// Keep in sync with `LIT_ANALYZER_EXCLUDED_FOLDERS` in
// `scripts/lint/run_lint_check.mjs` until `litanalyzer.mjs` is removed.
export const LIT_ANALYZER_EXCLUDED_FOLDERS = [
  'front_end/core',
  'front_end/foundation',
  'front_end/legacy_test_runner',
  'front_end/models',
  'front_end/services',
  'front_end/testing',
  'front_end/third_party',
];

const LIT_REFERENCE_PREFIXES = [
  'front_end/ui/lit/',
  'front_end/third_party/lit/',
];

const MAX_DEFAULT_JOBS = 8;
const BYTES_PER_WORKER = 3 * 1024 ** 3;

/**
 * @typedef {{meta?: {docs?: {requiresTypeChecking?: boolean}}}} RuleDefinition
 * @typedef {{plugins?: Record<string, {rules?: Record<string, RuleDefinition>}>}} FlatConfigEntry
 */

/**
 * Extracts rule IDs marked `meta.docs.requiresTypeChecking` from flat ESLint
 * configs, excluding `TIER_A_OVERRIDES`.
 * @param {FlatConfigEntry[]} configs
 * @returns {Set<string>}
 */
export function getTypeAwareRules(configs) {
  const rules = new Set();
  for (const config of configs) {
    if (!config?.plugins) {
      continue;
    }
    for (const [pluginName, plugin] of Object.entries(config.plugins)) {
      if (!plugin?.rules) {
        continue;
      }
      for (const [ruleName, rule] of Object.entries(plugin.rules)) {
        const ruleId = `${pluginName}/${ruleName}`;
        if (rule?.meta?.docs?.requiresTypeChecking === true && !TIER_A_OVERRIDES.has(ruleId)) {
          rules.add(ruleId);
        }
      }
    }
  }
  return rules;
}

function getAvailableMemoryBytes() {
  const total = os.totalmem();
  const constrained = typeof process.constrainedMemory === 'function' ? process.constrainedMemory() : 0;
  return Number.isFinite(constrained) && constrained > 0 ? Math.min(total, constrained) : total;
}

/**
 * Caps default worker count by both CPU cores and available system memory (~3 GiB
 * per worker) so 16 GiB bots stay within memory limits.
 * @param {{cpus?: number, totalMemBytes?: number}} [system]
 * @returns {number}
 */
export function computeDefaultJobs({
  cpus = os.availableParallelism(),
  totalMemBytes = getAvailableMemoryBytes(),
} = {}) {
  const byMemory = Math.floor(totalMemBytes / BYTES_PER_WORKER);
  return Math.max(1, Math.min(cpus, MAX_DEFAULT_JOBS, byMemory));
}

/**
 * Normalizes an optional worker count to a positive integer, falling back to
 * `computeDefaultJobs` for missing, non-finite, or non-positive inputs.
 * @param {number | undefined} jobs
 * @param {{cpus?: number, totalMemBytes?: number}} [system]
 * @returns {number}
 */
export function normalizeJobs(jobs, system) {
  if (typeof jobs === 'number' && Number.isFinite(jobs) && jobs >= 1) {
    return Math.floor(jobs);
  }
  return computeDefaultJobs(system);
}

function isWithinDir(parentDir, filePath) {
  const rel = path.relative(parentDir, filePath);
  return rel === '' || (rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel));
}

function isDeclarationFile(fileName) {
  return fileName.endsWith('.d.ts') || fileName.endsWith('.d.mts') || fileName.endsWith('.d.cts');
}

/**
 * Returns whether a file should be analyzed by `lit-analyzer`, matching the
 * front-end scope used by `scripts/lint/run_lint_check.mjs`.
 * @param {string} filePath
 * @param {string} rootDir
 * @returns {boolean}
 */
export function isLitAnalyzerFile(filePath, rootDir) {
  if (isDeclarationFile(filePath)) {
    return false;
  }
  const rel = path.relative(rootDir, filePath).replaceAll('\\', '/');
  if (!rel.startsWith('front_end/')) {
    return false;
  }
  if (rel.endsWith('.test.ts') || rel.endsWith('.test.api.ts') || rel.endsWith('.docs.ts')) {
    return false;
  }
  return !LIT_ANALYZER_EXCLUDED_FOLDERS.some(folder => rel === folder || rel.startsWith(`${folder}/`));
}

/**
 * Returns whether a parsed tsconfig directly references `front_end/ui/lit` or
 * `front_end/third_party/lit`.
 * @param {{references?: Array<{path?: string}>}} parsed
 * @param {string} tsconfigPath
 * @param {string[]} generatedDirs
 * @returns {boolean}
 */
export function referencesLit(parsed, tsconfigPath, generatedDirs) {
  if (!Array.isArray(parsed.references) || parsed.references.length === 0) {
    return false;
  }
  const tsconfigDir = path.dirname(tsconfigPath);
  for (const ref of parsed.references) {
    if (typeof ref?.path !== 'string') {
      continue;
    }
    const absRef = path.resolve(tsconfigDir, ref.path);
    if (generatedDirs.length > 0) {
      for (const dir of generatedDirs) {
        const rel = path.relative(dir, absRef).replaceAll('\\', '/');
        if (LIT_REFERENCE_PREFIXES.some(prefix => rel.startsWith(prefix))) {
          return true;
        }
      }
    } else {
      const normalized = absRef.replaceAll('\\', '/');
      if (LIT_REFERENCE_PREFIXES.some(prefix => normalized.includes(`/${prefix}`))) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Reads `ts-lit-plugin` rule configuration from `front_end/tsconfig.json`.
 * @param {string} rootDir
 * @returns {Record<string, unknown>}
 */
export function loadLitAnalyzerRules(rootDir) {
  const configPath = path.join(rootDir, 'front_end', 'tsconfig.json');
  const {config, error} = ts.readConfigFile(configPath, ts.sys.readFile);
  if (error) {
    const message = ts.flattenDiagnosticMessageText(error.messageText, '\n');
    throw new Error(`Failed to read ${configPath}: ${message}`);
  }
  const plugins = config?.compilerOptions?.plugins;
  const tsLitPlugin = Array.isArray(plugins) ? plugins.find(plugin => plugin?.name === 'ts-lit-plugin') : undefined;
  if (!tsLitPlugin || typeof tsLitPlugin.rules !== 'object' || tsLitPlugin.rules === null) {
    throw new Error(`Failed to find ts-lit-plugin options in ${configPath}`);
  }
  return tsLitPlugin.rules;
}

function getGeneratedDirsForTsconfig(parsed, tsconfigPath, resolvedRoot, resolvedGenDir) {
  const dirs = [];
  if (resolvedGenDir) {
    dirs.push(resolvedGenDir);
  }
  const rootDirs = parsed.compilerOptions?.rootDirs;
  if (Array.isArray(rootDirs) && rootDirs.length >= 2) {
    const tsconfigDir = path.dirname(tsconfigPath);
    const resolvedRootDirs = rootDirs.map(d => path.resolve(tsconfigDir, d));
    // GN-generated tsconfigs list [devtools_location_prepend, devtools_gen_dir].
    // Only infer a generated root when devtools_location_prepend itself is present
    // so hand-written tsconfigs extending tsconfig.base.json are unaffected.
    if (resolvedRootDirs.includes(resolvedRoot)) {
      for (const dir of resolvedRootDirs) {
        if (dir !== resolvedRoot && isWithinDir(dir, tsconfigPath)) {
          dirs.push(dir);
        }
      }
    }
  }
  return dirs;
}

/**
 * Maps build tsconfigs to the deduplicated, non-ignored files each should lint.
 * @param {{
 *   tsconfigPaths: string[],
 *   rootDir: string,
 *   isIgnored: (filePath: string) => boolean | Promise<boolean>,
 *   targetPaths?: string[],
 *   genDir?: string,
 * }} options
 * @returns {Promise<{
 *   projects: Array<{tsconfigPath: string, files: string[], litFiles: string[]}>,
 *   totalFiles: number,
 *   totalLitFiles: number,
 * }>}
 */
export async function planProjects({tsconfigPaths, rootDir, isIgnored, targetPaths = [], genDir}) {
  const resolvedRoot = path.resolve(rootDir);
  const resolvedGenDir = genDir ? path.resolve(genDir) : null;
  const resolvedTargets = targetPaths.map(target => path.resolve(target));
  const seenFiles = new Set();
  const projects = [];
  let totalFiles = 0;
  let totalLitFiles = 0;

  for (const tsconfigPath of tsconfigPaths) {
    const parsed = JSON.parse(fs.readFileSync(tsconfigPath, 'utf-8'));
    const rawFiles = Array.isArray(parsed.files) ? parsed.files : [];
    const tsconfigDir = path.dirname(tsconfigPath);
    const generatedDirs = getGeneratedDirsForTsconfig(parsed, tsconfigPath, resolvedRoot, resolvedGenDir);
    const projectFiles = [];

    for (const entry of rawFiles) {
      const absFile = path.resolve(tsconfigDir, entry);
      if (!isWithinDir(resolvedRoot, absFile) || generatedDirs.some(dir => isWithinDir(dir, absFile)) ||
          seenFiles.has(absFile)) {
        continue;
      }
      if (resolvedTargets.length > 0 && !resolvedTargets.some(target => isWithinDir(target, absFile))) {
        continue;
      }
      seenFiles.add(absFile);
      if (await isIgnored(absFile)) {
        continue;
      }
      projectFiles.push(absFile);
    }

    if (projectFiles.length > 0) {
      const litFiles = referencesLit(parsed, tsconfigPath, generatedDirs)
          ? projectFiles.filter(filePath => isLitAnalyzerFile(filePath, resolvedRoot))
          : [];
      projects.push({tsconfigPath, files: projectFiles, litFiles});
      totalFiles += projectFiles.length;
      totalLitFiles += litFiles.length;
    }
  }

  return {projects, totalFiles, totalLitFiles};
}

/**
 * Writes a minimal JSON Test Results Format v3 summary to `outputPath`.
 * Required by Chromium's `standard_isolated_script_merge.py` when running
 * under `script_test` on Swarming.
 * @param {string} outputPath
 * @param {{numFailures: number, interrupted?: boolean}} summary
 */
export function writeIsolatedScriptTestOutput(outputPath, {numFailures, interrupted = false}) {
  const resolvedPath = path.resolve(outputPath);
  fs.mkdirSync(path.dirname(resolvedPath), {recursive: true});
  const data = {
    version: 3,
    interrupted,
    path_delimiter: '/',
    seconds_since_epoch: Date.now() / 1000,
    num_failures_by_type: {
      FAIL: numFailures,
    },
    tests: {},
  };
  fs.writeFileSync(resolvedPath, JSON.stringify(data, null, 2));
}

/**
 * Validates that a parsed tsconfig, its program options, root files, and
 * transitive project reference `.d.ts` outputs all exist and parsed cleanly.
 * Throws loudly on unbuilt/incomplete `gen/` trees instead of silently
 * resolving missing imports as `any`.
 * @param {ts.Program} program
 * @param {ts.ParsedCommandLine} parsed
 * @param {string} tsconfigPath
 * @param {Set<string>} [validatedRefs]
 */
export function validateProgram(program, parsed, tsconfigPath, validatedRefs = new Set()) {
  const missingRootFiles = parsed.fileNames.filter(fileName => !fs.existsSync(fileName));
  if (missingRootFiles.length > 0) {
    throw new Error(
        `Missing file(s) referenced by ${tsconfigPath} (is the build up to date?):\n` +
            missingRootFiles.map(f => `  ${f}`).join('\n'),
    );
  }

  const diagnostics = [
    ...program.getConfigFileParsingDiagnostics(),
    ...program.getOptionsDiagnostics(),
  ].filter(d => d.category === ts.DiagnosticCategory.Error);
  if (diagnostics.length > 0) {
    const formatted = diagnostics.map(d => ts.flattenDiagnosticMessageText(d.messageText, '\n')).join('\n');
    throw new Error(`TypeScript configuration error(s) in ${tsconfigPath}:\n${formatted}`);
  }

  const ignoreCase = !ts.sys.useCaseSensitiveFileNames;
  const visiting = new Set();

  function validateRefs(refs, rawRefs, parentPath) {
    if (!refs) {
      return;
    }
    for (let i = 0; i < refs.length; i++) {
      const resolvedRef = refs[i];
      if (!resolvedRef) {
        const rawPath = rawRefs?.[i]?.path ?? `#${i}`;
        throw new Error(
            `Missing or unreadable project reference ${rawPath} from ${parentPath} (is the build up to date?)`,
        );
      }
      const refPath = path.resolve(resolvedRef.sourceFile.fileName);
      if (validatedRefs.has(refPath) || visiting.has(refPath)) {
        continue;
      }

      visiting.add(refPath);
      try {
        const refErrors = resolvedRef.commandLine.errors.filter(d => d.category === ts.DiagnosticCategory.Error);
        if (refErrors.length > 0) {
          const formatted = refErrors.map(d => ts.flattenDiagnosticMessageText(d.messageText, '\n')).join('\n');
          throw new Error(`Errors in referenced tsconfig ${refPath}:\n${formatted}`);
        }

        const missingFiles = [];
        for (const fileName of resolvedRef.commandLine.fileNames) {
          if (!fs.existsSync(fileName)) {
            missingFiles.push(fileName);
            continue;
          }
          if (!isDeclarationFile(fileName)) {
            const outputs = ts.getOutputFileNames(resolvedRef.commandLine, fileName, ignoreCase);
            for (const outputFile of outputs) {
              if (isDeclarationFile(outputFile) && !fs.existsSync(outputFile)) {
                missingFiles.push(outputFile);
              }
            }
          }
        }
        if (missingFiles.length > 0) {
          throw new Error(
              `Missing build output(s) for project reference ${refPath} (run autoninja first):\n` +
                  missingFiles.map(f => `  ${f}`).join('\n'),
          );
        }

        validateRefs(resolvedRef.references, resolvedRef.commandLine.projectReferences, refPath);
        validatedRefs.add(refPath);
      } finally {
        visiting.delete(refPath);
      }
    }
  }

  validateRefs(program.getResolvedProjectReferences(), parsed.projectReferences, tsconfigPath);
}

/**
 * Zeroes fixable counts on ESLint results so formatters do not suggest `--fix`
 * for tier B (which runs in report-only mode).
 * @template {{fixableErrorCount: number, fixableWarningCount: number}} T
 * @param {T[]} results
 * @returns {T[]}
 */
export function suppressFixableCounts(results) {
  return results.map(result => ({
    ...result,
    fixableErrorCount: 0,
    fixableWarningCount: 0,
  }));
}

/**
 * Loads a JSON array of tsconfig paths and resolves them relative to the list file.
 * @param {string} tsconfigsListPath
 * @returns {string[]}
 */
export function loadTsconfigPaths(tsconfigsListPath) {
  const resolvedListPath = path.resolve(tsconfigsListPath);
  const listDir = path.dirname(resolvedListPath);
  const entries = JSON.parse(fs.readFileSync(resolvedListPath, 'utf-8'));
  return entries.map(entry => path.resolve(listDir, entry));
}

async function runWorkerPool(projects, {rootDir, typeAwareRules, litAnalyzerRules, jobs, verbose}) {
  const workerUrl = new URL('./type_aware_lint_worker.mjs', import.meta.url);
  const workerCount = Math.min(Math.floor(jobs), projects.length);
  if (!Number.isFinite(workerCount) || workerCount <= 0) {
    return {results: [], errors: []};
  }
  // Schedule Lit-analyzed projects earlier because they also run lit-analyzer
  // and parse project .d.ts files fresh.
  const queue = [...projects].sort(
      (a, b) => (b.files.length + b.litFiles.length * 4) - (a.files.length + a.litFiles.length * 4),
  );
  let nextIndex = 0;
  let completed = 0;
  const allResults = [];
  const errors = [];

  await new Promise(resolveAll => {
    let activeWorkers = workerCount;

    const markExited = () => {
      activeWorkers--;
      if (activeWorkers <= 0) {
        resolveAll();
      }
    };

    for (let i = 0; i < workerCount; i++) {
      const worker = new Worker(workerUrl, {
        workerData: {rootDir, typeAwareRules, litAnalyzerRules},
      });
      let currentProject = null;
      let doneSent = false;
      let errorRecorded = false;
      let exited = false;

      const dispatchNext = () => {
        if (nextIndex < queue.length) {
          currentProject = queue[nextIndex++];
          worker.postMessage({
            type: 'lint',
            tsconfigPath: currentProject.tsconfigPath,
            files: currentProject.files,
            litFiles: currentProject.litFiles,
          });
        } else {
          currentProject = null;
          doneSent = true;
          worker.postMessage({type: 'done'});
        }
      };

      worker.on('message', msg => {
        if (msg.type === 'result') {
          completed++;
          currentProject = null;
          allResults.push(...msg.results);
          if (verbose) {
            const rel = path.relative(rootDir, msg.tsconfigPath);
            console.log(`[type-aware-lint]: (${completed}/${queue.length}) ${rel} (${msg.durationMs}ms)`);
          }
          dispatchNext();
        } else if (msg.type === 'error') {
          completed++;
          currentProject = null;
          errors.push(`Failed to lint ${msg.tsconfigPath}:\n${msg.error}`);
          dispatchNext();
        }
      });

      worker.on('error', err => {
        errorRecorded = true;
        const context = currentProject ? ` while linting ${currentProject.tsconfigPath}` : '';
        errors.push(`Worker error${context}: ${err.stack ?? err.message}`);
        void worker.terminate();
      });

      worker.on('exit', code => {
        if (!errorRecorded && (code !== 0 || !doneSent)) {
          const context = currentProject ? ` while linting ${currentProject.tsconfigPath}` : '';
          errors.push(`Worker exited unexpectedly with code ${code}${context}`);
        }
        if (!exited) {
          exited = true;
          markExited();
        }
      });

      dispatchNext();
    }
  });

  if (completed < queue.length) {
    errors.push(`Lint run aborted with ${queue.length - completed} of ${queue.length} project(s) unfinished.`);
  }

  return {results: allResults, errors};
}

/**
 * Runs tier B (type-aware) ESLint rules and `lit-analyzer` across the build's
 * tsconfigs.
 * @param {string[]} targetPaths
 * @param {{
 *   tsconfigs: string | string[],
 *   genDir?: string,
 *   jobs?: number,
 *   verbose?: boolean,
 *   rootDir?: string,
 *   litAnalyzerRules?: Record<string, unknown> | null,
 * }} options
 * @returns {Promise<{
 *   status: boolean,
 *   output: string,
 *   totalFiles: number,
 *   totalLitFiles: number,
 *   projectCount: number,
 *   failureCount: number,
 * }>}
 */
export async function runTypeAwareLint(
    targetPaths,
    {tsconfigs, genDir, jobs, verbose = false, rootDir = devtoolsRootPath(), litAnalyzerRules},
) {
  const startTime = performance.now();
  const tsconfigPaths = typeof tsconfigs === 'string'
      ? loadTsconfigPaths(tsconfigs)
      : tsconfigs.map(p => path.resolve(p));

  const configUrl = pathToFileURL(path.join(rootDir, 'eslint.config.mjs')).href;
  const {default: eslintConfig} = await import(configUrl);
  const typeAwareRules = [...getTypeAwareRules(eslintConfig)];

  const eslint = new ESLint({cwd: rootDir});
  const {projects, totalFiles, totalLitFiles} = await planProjects({
    tsconfigPaths,
    rootDir,
    isIgnored: filePath => eslint.isPathIgnored(filePath),
    targetPaths,
    genDir,
  });

  if (projects.length === 0) {
    if (targetPaths.length === 0) {
      return {
        status: false,
        output: '[type-aware-lint]: No TypeScript projects found to lint.',
        totalFiles: 0,
        totalLitFiles: 0,
        projectCount: 0,
        failureCount: 1,
      };
    }
    return {status: true, output: '', totalFiles: 0, totalLitFiles: 0, projectCount: 0, failureCount: 0};
  }

  const resolvedLitRules =
      litAnalyzerRules !== undefined ? litAnalyzerRules : (totalLitFiles > 0 ? loadLitAnalyzerRules(rootDir) : null);
  const analyzedLitFiles = resolvedLitRules ? totalLitFiles : 0;

  const workerCount = normalizeJobs(jobs);
  if (verbose) {
    const litSuffix = analyzedLitFiles > 0 ? ` (${analyzedLitFiles} with lit-analyzer)` : '';
    console.log(
        `[type-aware-lint]: Linting ${totalFiles} files${litSuffix} across ${projects.length} projects with ${
            Math.min(workerCount, projects.length)} workers`,
    );
  }

  const {results, errors} = await runWorkerPool(projects, {
    rootDir,
    typeAwareRules,
    litAnalyzerRules: resolvedLitRules,
    jobs: workerCount,
    verbose,
  });

  results.sort((a, b) => a.filePath.localeCompare(b.filePath));
  const cleanedResults = suppressFixableCounts(results);

  const messages = [...errors];
  const deprecatedRules = new Map();
  for (const result of cleanedResults) {
    for (const rule of result.usedDeprecatedRules ?? []) {
      if (!deprecatedRules.has(rule.ruleId)) {
        deprecatedRules.set(rule.ruleId, rule.replacedBy);
      }
    }
  }
  if (deprecatedRules.size > 0) {
    messages.push('Used deprecated rules:');
    for (const [ruleId, replacedBy] of deprecatedRules) {
      messages.push(` Rule ${ruleId} can be replaced with ${replacedBy?.join(',') || 'none'}`);
    }
  }

  const formatter = await eslint.loadFormatter('stylish');
  const formatted = await formatter.format(cleanedResults);
  if (formatted.trim()) {
    messages.push(formatted);
  }

  const elapsedSec = ((performance.now() - startTime) / 1000).toFixed(1);
  const fileLabel = totalFiles === 1 ? 'file' : 'files';
  const projectLabel = projects.length === 1 ? 'project' : 'projects';
  const litSummary = analyzedLitFiles > 0 ? ` (${analyzedLitFiles} with lit-analyzer)` : '';
  messages.push(
      `[type-aware-lint]: Checked ${totalFiles} ${fileLabel}${litSummary} across ${projects.length} ${
          projectLabel} in ${elapsedSec}s.`,
  );

  const findingCount = cleanedResults.reduce((sum, r) => sum + r.errorCount + r.warningCount, 0);
  const failureCount = errors.length + findingCount;
  return {
    status: failureCount === 0,
    output: messages.join('\n'),
    totalFiles,
    totalLitFiles: analyzedLitFiles,
    projectCount: projects.length,
    failureCount,
  };
}

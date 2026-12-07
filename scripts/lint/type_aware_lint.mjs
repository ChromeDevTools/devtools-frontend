// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {ESLint} from 'eslint';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {pathToFileURL} from 'node:url';
import ts from 'typescript';

import {devtoolsRootPath} from '../devtools_paths.js';

/**
 * Rules marked `requiresTypeChecking` upstream that only use AST/compiler
 * options under this repository's configuration and therefore stay in tier A.
 */
export const TIER_A_OVERRIDES = new Set([
  '@typescript-eslint/naming-convention',
]);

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

function isWithinDir(parentDir, filePath) {
  const rel = path.relative(parentDir, filePath);
  return rel === '' || (rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel));
}

function isDeclarationFile(fileName) {
  return fileName.endsWith('.d.ts') || fileName.endsWith('.d.mts') || fileName.endsWith('.d.cts');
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
 * @returns {Promise<{projects: Array<{tsconfigPath: string, files: string[]}>, totalFiles: number}>}
 */
export async function planProjects({tsconfigPaths, rootDir, isIgnored, targetPaths = [], genDir}) {
  const resolvedRoot = path.resolve(rootDir);
  const resolvedGenDir = genDir ? path.resolve(genDir) : null;
  const resolvedTargets = targetPaths.map(target => path.resolve(target));
  const seenFiles = new Set();
  const projects = [];
  let totalFiles = 0;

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
      projects.push({tsconfigPath, files: projectFiles});
      totalFiles += projectFiles.length;
    }
  }

  return {projects, totalFiles};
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

const parseConfigHost = {
  ...ts.sys,
  onUnRecoverableConfigFileDiagnostic(diagnostic) {
    throw new Error(ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'));
  },
};

async function lintProject(project, {rootDir, baseConfig, ruleFilter, validatedRefs}) {
  const parsed = ts.getParsedCommandLineOfConfigFile(project.tsconfigPath, undefined, parseConfigHost);
  if (!parsed) {
    throw new Error(`Could not parse tsconfig: ${project.tsconfigPath}`);
  }
  if (parsed.errors.length > 0) {
    const formatted = parsed.errors.map(d => ts.flattenDiagnosticMessageText(d.messageText, '\n')).join('\n');
    throw new Error(`Errors parsing ${project.tsconfigPath}:\n${formatted}`);
  }

  const program = ts.createProgram({
    rootNames: parsed.fileNames,
    options: parsed.options,
    projectReferences: parsed.projectReferences,
  });
  validateProgram(program, parsed, project.tsconfigPath, validatedRefs);

  const eslint = new ESLint({
    cwd: rootDir,
    fix: false,
    cache: false,
    warnIgnored: false,
    overrideConfigFile: true,
    overrideConfig: [
      ...baseConfig,
      {
        files: ['**/*.ts'],
        languageOptions: {
          parserOptions: {
            project: null,
            projectService: false,
            programs: [program],
          },
        },
      },
    ],
    ruleFilter,
  });

  const results = await eslint.lintFiles(project.files);
  return results.filter(r => r.errorCount + r.warningCount > 0 || r.usedDeprecatedRules.length > 0);
}

/**
 * Runs tier B (type-aware) ESLint rules across the build's tsconfigs.
 * @param {string[]} targetPaths
 * @param {{
 *   tsconfigs: string | string[],
 *   genDir?: string,
 *   verbose?: boolean,
 *   rootDir?: string,
 * }} options
 * @returns {Promise<{status: boolean, output: string, totalFiles: number, projectCount: number, failureCount: number}>}
 */
export async function runTypeAwareLint(
    targetPaths,
    {tsconfigs, genDir, verbose = false, rootDir = devtoolsRootPath()},
) {
  const startTime = performance.now();
  const tsconfigPaths = typeof tsconfigs === 'string'
      ? loadTsconfigPaths(tsconfigs)
      : tsconfigs.map(p => path.resolve(p));

  const configUrl = pathToFileURL(path.join(rootDir, 'eslint.config.mjs')).href;
  const {default: eslintConfig} = await import(configUrl);
  const typeAwareSet = getTypeAwareRules(eslintConfig);
  const ruleFilter = ({ruleId}) => typeAwareSet.has(ruleId);

  const eslint = new ESLint({cwd: rootDir});
  const {projects, totalFiles} = await planProjects({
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
        projectCount: 0,
        failureCount: 1,
      };
    }
    return {status: true, output: '', totalFiles: 0, projectCount: 0, failureCount: 0};
  }

  if (verbose) {
    console.log(`[type-aware-lint]: Linting ${totalFiles} files across ${projects.length} projects`);
  }

  const results = [];
  const errors = [];
  const validatedRefs = new Set();
  for (let i = 0; i < projects.length; i++) {
    const project = projects[i];
    const projectStart = performance.now();
    try {
      const projectResults =
          await lintProject(project, {rootDir, baseConfig: eslintConfig, ruleFilter, validatedRefs});
      results.push(...projectResults);
      if (verbose) {
        const rel = path.relative(rootDir, project.tsconfigPath);
        console.log(
            `[type-aware-lint]: (${i + 1}/${projects.length}) ${rel} (${
                Math.round(performance.now() - projectStart)}ms)`,
        );
      }
    } catch (err) {
      const message = err instanceof Error ? (err.stack ?? err.message) : String(err);
      errors.push(`Failed to lint ${project.tsconfigPath}:\n${message}`);
    }
  }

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
  messages.push(
      `[type-aware-lint]: Checked ${totalFiles} ${fileLabel} across ${projects.length} ${projectLabel} in ${
          elapsedSec}s.`,
  );

  const findingCount = cleanedResults.reduce((sum, r) => sum + r.errorCount + r.warningCount, 0);
  const failureCount = errors.length + findingCount;
  return {
    status: failureCount === 0,
    output: messages.join('\n'),
    totalFiles,
    projectCount: projects.length,
    failureCount,
  };
}

// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {ESLint} from 'eslint';
import {DefaultLitAnalyzerContext, LitAnalyzer, makeConfig} from 'lit-analyzer';
import * as path from 'node:path';
import {pathToFileURL} from 'node:url';
import {parentPort, workerData} from 'node:worker_threads';
import ts from 'typescript';

import {validateProgram} from './type_aware_lint.mjs';

const NO_MISSING_IMPORT_HINT =
    'If the module is imported with `import type`, add a side-effect import (e.g. `import \'...\';`) ' +
    'so the custom element is registered at runtime.';

const parseConfigHost = {
  ...ts.sys,
  onUnRecoverableConfigFileDiagnostic(diagnostic) {
    throw new Error(ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'));
  },
};

function canonicalizePath(fileName) {
  const resolved = path.resolve(fileName);
  return ts.sys.useCaseSensitiveFileNames ? resolved : resolved.toLowerCase();
}

function isDeclarationFile(fileName) {
  return fileName.endsWith('.d.ts') || fileName.endsWith('.d.mts') || fileName.endsWith('.d.cts');
}

function isNodeModulesFile(fileName) {
  return /(?:^|[\\/])node_modules[\\/]/.test(fileName);
}

/**
 * Converts a `lit-analyzer` diagnostic into an ESLint `LintMessage`.
 * @param {import('lit-analyzer').LitDiagnostic} diagnostic
 * @param {ts.SourceFile} sourceFile
 */
export function litDiagnosticToEslintMessage(diagnostic, sourceFile) {
  const startOffset = diagnostic.location.start;
  const endOffset = Math.max(startOffset, diagnostic.location.end ?? startOffset);
  const start = sourceFile.getLineAndCharacterOfPosition(startOffset);
  const end = sourceFile.getLineAndCharacterOfPosition(endOffset);
  let message = diagnostic.fixMessage ? `${diagnostic.message} ${diagnostic.fixMessage}` : diagnostic.message;
  if (diagnostic.source === 'no-missing-import') {
    const separator = /[.!?]$/.test(message) ? ' ' : '. ';
    message = `${message}${separator}${NO_MISSING_IMPORT_HINT}`;
  }
  return {
    ruleId: diagnostic.source ? `lit-analyzer/${diagnostic.source}` : 'lit-analyzer',
    severity: diagnostic.severity === 'error' ? 2 : 1,
    message,
    line: start.line + 1,
    column: start.character + 1,
    endLine: end.line + 1,
    endColumn: end.character + 1,
  };
}

/**
 * Runs `lit-analyzer` on `files` against `program` using a fresh analyzer
 * context per program, returning ESLint-shaped `LintResult` entries.
 * @param {ts.Program} program
 * @param {string[]} files
 * @param {import('lit-analyzer').LitAnalyzerRules} rules
 * @param {string} rootDir
 */
export function analyzeLitFiles(program, files, rules, rootDir) {
  if (files.length === 0) {
    return [];
  }
  const context = new DefaultLitAnalyzerContext({
    getProgram: () => program,
    ts,
  });
  context.updateConfig(makeConfig({
    rules,
    cwd: rootDir,
    dontSuggestConfigChanges: true,
  }));
  const analyzer = new LitAnalyzer(context);
  const results = [];

  for (const filePath of files) {
    const sourceFile = program.getSourceFile(filePath);
    if (!sourceFile) {
      throw new Error(`Could not find SourceFile for ${filePath} in TypeScript program`);
    }
    const diagnostics = analyzer.getDiagnosticsInFile(sourceFile);
    if (diagnostics.length === 0) {
      continue;
    }
    const messages = diagnostics.map(diagnostic => litDiagnosticToEslintMessage(diagnostic, sourceFile));
    const errorCount = messages.filter(m => m.severity === 2).length;
    const warningCount = messages.length - errorCount;
    results.push({
      filePath,
      messages,
      suppressedMessages: [],
      errorCount,
      fatalErrorCount: 0,
      warningCount,
      fixableErrorCount: 0,
      fixableWarningCount: 0,
      usedDeprecatedRules: [],
    });
  }

  return results;
}

/**
 * Merges `lit-analyzer` results into ESLint results for the same file path,
 * keeping messages ordered by source position.
 * @param {Array<Record<string, any>>} eslintResults
 * @param {Array<Record<string, any>>} litResults
 */
export function mergeLintResults(eslintResults, litResults) {
  if (litResults.length === 0) {
    return eslintResults;
  }
  const byFile = new Map();
  for (const result of eslintResults) {
    byFile.set(canonicalizePath(result.filePath), {
      ...result,
      messages: [...result.messages],
    });
  }
  for (const litResult of litResults) {
    const key = canonicalizePath(litResult.filePath);
    const existing = byFile.get(key);
    if (existing) {
      existing.messages = [...existing.messages, ...litResult.messages].sort(
          (a, b) => ((a.line ?? 0) - (b.line ?? 0)) || ((a.column ?? 0) - (b.column ?? 0)),
      );
      existing.errorCount += litResult.errorCount;
      existing.warningCount += litResult.warningCount;
    } else {
      byFile.set(key, {
        ...litResult,
        messages: [...litResult.messages],
      });
    }
  }
  return [...byFile.values()];
}

/**
 * Creates a TypeScript program loader with per-worker caches for parsed
 * tsconfigs, declaration SourceFiles, and validated project references.
 */
export function createProgramLoader() {
  const parsedConfigCache = new Map();
  const dtsSourceFileCache = new Map();
  const validatedRefs = new Set();
  const stats = {
    parsedConfigCacheHits: 0,
    dtsCacheHits: 0,
  };

  function getParsedCommandLine(fileName) {
    const key = canonicalizePath(fileName);
    if (parsedConfigCache.has(key)) {
      stats.parsedConfigCacheHits++;
      return parsedConfigCache.get(key);
    }
    const parsed = ts.getParsedCommandLineOfConfigFile(fileName, undefined, parseConfigHost);
    parsedConfigCache.set(key, parsed);
    return parsed;
  }

  function createProgramForTsconfig(tsconfigPath, {cacheProjectDts = true} = {}) {
    const parsed = getParsedCommandLine(tsconfigPath);
    if (!parsed) {
      throw new Error(`Could not parse tsconfig: ${tsconfigPath}`);
    }
    if (parsed.errors.length > 0) {
      const formatted = parsed.errors.map(d => ts.flattenDiagnosticMessageText(d.messageText, '\n')).join('\n');
      throw new Error(`Errors parsing ${tsconfigPath}:\n${formatted}`);
    }

    const host = ts.createCompilerHost(parsed.options);
    host.getParsedCommandLine = getParsedCommandLine;

    const origGetSourceFile = host.getSourceFile.bind(host);
    host.getSourceFile = (fileName, languageVersionOrOptions, onError, shouldCreateNewSourceFile) => {
      // web-component-analyzer caches component declarations in module-level
      // WeakMaps keyed by AST nodes; sharing project .d.ts SourceFiles across
      // Lit-analyzed programs leaks prior TypeChecker nominal types.
      if (!shouldCreateNewSourceFile && isDeclarationFile(fileName) &&
          (cacheProjectDts || isNodeModulesFile(fileName))) {
        const isOptionsObject = typeof languageVersionOrOptions === 'object' && languageVersionOrOptions !== null;
        const target = isOptionsObject ? languageVersionOrOptions.languageVersion : languageVersionOrOptions;
        const impliedNodeFormat = isOptionsObject ? languageVersionOrOptions.impliedNodeFormat : undefined;
        const jsDocParsingMode = isOptionsObject ? languageVersionOrOptions.jsDocParsingMode : undefined;
        const key = `${host.getCanonicalFileName(fileName)}\0${target}\0${impliedNodeFormat ?? ''}\0${
            jsDocParsingMode ?? ''}`;
        const cached = dtsSourceFileCache.get(key);
        if (cached) {
          stats.dtsCacheHits++;
          return cached;
        }
        const sourceFile = origGetSourceFile(fileName, languageVersionOrOptions, onError, shouldCreateNewSourceFile);
        if (sourceFile) {
          dtsSourceFileCache.set(key, sourceFile);
        }
        return sourceFile;
      }
      return origGetSourceFile(fileName, languageVersionOrOptions, onError, shouldCreateNewSourceFile);
    };

    const program = ts.createProgram({
      rootNames: parsed.fileNames,
      options: parsed.options,
      projectReferences: parsed.projectReferences,
      host,
    });
    validateProgram(program, parsed, tsconfigPath, validatedRefs);
    return program;
  }

  return {createProgramForTsconfig, parsedConfigCache, dtsSourceFileCache, validatedRefs, stats};
}

if (parentPort) {
  const port = parentPort;
  const {rootDir, typeAwareRules, litAnalyzerRules} = workerData;
  const typeAwareSet = new Set(typeAwareRules);
  const ruleFilter = ({ruleId}) => typeAwareSet.has(ruleId);
  const {default: baseConfig} = await import(pathToFileURL(path.join(rootDir, 'eslint.config.mjs')).href);
  const {createProgramForTsconfig} = createProgramLoader();

  port.on('message', async msg => {
    if (msg.type === 'done') {
      port.close();
      return;
    }
    if (msg.type !== 'lint') {
      return;
    }

    const start = performance.now();
    try {
      const litFiles = Array.isArray(msg.litFiles) ? msg.litFiles : [];
      const runLit = litFiles.length > 0 && Boolean(litAnalyzerRules);
      const program = createProgramForTsconfig(msg.tsconfigPath, {cacheProjectDts: !runLit});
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

      const eslintResults = await eslint.lintFiles(msg.files);
      const litResults = runLit ? analyzeLitFiles(program, litFiles, litAnalyzerRules, rootDir) : [];
      const mergedResults = mergeLintResults(eslintResults, litResults);
      const nonEmptyResults = mergedResults
          .filter(r => r.errorCount + r.warningCount > 0 || r.usedDeprecatedRules.length > 0)
          .map(({source: _source, output: _output, ...rest}) => rest);

      port.postMessage({
        type: 'result',
        tsconfigPath: msg.tsconfigPath,
        results: nonEmptyResults,
        durationMs: Math.round(performance.now() - start),
      });
    } catch (err) {
      port.postMessage({
        type: 'error',
        tsconfigPath: msg.tsconfigPath,
        error: err instanceof Error ? (err.stack ?? err.message) : String(err),
      });
    }
  });
}

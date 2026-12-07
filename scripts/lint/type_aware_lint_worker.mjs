// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {ESLint} from 'eslint';
import * as path from 'node:path';
import {pathToFileURL} from 'node:url';
import {parentPort, workerData} from 'node:worker_threads';
import ts from 'typescript';

import {validateProgram} from './type_aware_lint.mjs';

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

  function createProgramForTsconfig(tsconfigPath) {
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
      if (!shouldCreateNewSourceFile && isDeclarationFile(fileName)) {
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
  const {rootDir, typeAwareRules} = workerData;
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
      const program = createProgramForTsconfig(msg.tsconfigPath);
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

      const results = await eslint.lintFiles(msg.files);
      const nonEmptyResults = results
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

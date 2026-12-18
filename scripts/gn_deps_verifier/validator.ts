// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as fs from 'node:fs';
import * as path from 'node:path';

import {checkGnRules} from './checks/gn_rules.ts';
import {GnAstExtractor} from './extractors/gn_ast_extractor.ts';
import {TypeScriptAnalyzer} from './extractors/typescript_analyzer.ts';
import {getGnBinary, type GnBuildFile} from './gn_ast/gn_ast.ts';
import {logger} from './utils/debug.ts';
import {isNotFoundError} from './utils/error.ts';
import {updateBuildGnFiles} from './utils/gn_ast_updater.ts';

export async function checkDepsGn(
    rootDir: string,
    files: string[],
    dryRun = false,
    ): Promise<void> {
  // Fail fast if GN binary is not available.
  getGnBinary(rootDir);

  logger(`Phase 1: Extracting GN Targets from AST...`);
  const extractionResult = GnAstExtractor.create(rootDir);
  await extractionResult.extractTargetsFromAst(files);

  await Promise.all(
      files.map(async file => {
        const absPath = path.resolve(rootDir, file);
        let isDirectory = false;
        try {
          const info = await fs.promises.stat(absPath);
          isDirectory = info.isDirectory();
          if (isDirectory) {
            return;
          }
        } catch (e) {
          if (!isNotFoundError(e)) {
            throw e;
          }
          // Not a directory or does not exist
          return;
        }

        if (path.basename(absPath) === 'BUILD.gn' || absPath.endsWith('.d.ts')) {
          return;
        }

        const fileTargets = await extractionResult.getTargetsForFile(absPath);
        if (!fileTargets || fileTargets.length === 0) {
          const relFile = path.relative(rootDir, absPath);
          if (dryRun) {
            throw new Error(
                `Could not find target for file ${relFile} in project BUILD.gn ASTs.\n` +
                    `Please add ${relFile} to the appropriate target's sources in BUILD.gn.`,
            );
          }
          console.warn(
              `Warning: Could not find target for file ${file} in project BUILD.gn ASTs`,
          );
        }
      }),
  );

  const requestedBuildFiles =
      (await Promise.all(extractionResult.buildFiles.values())).filter((bf): bf is GnBuildFile => bf !== null);

  logger(`Phase 2: Analyzing TypeScript dependencies...`);
  const analyzer = TypeScriptAnalyzer.create(rootDir);
  const requiredDeps = await analyzer.analyze(files);

  logger(`Phase 3: Updating BUILD.gn ASTs...`);
  await updateBuildGnFiles(requiredDeps, rootDir, dryRun);

  logger(`Phase 4: Checking GN build rules...`);
  const ruleViolations = checkGnRules(requestedBuildFiles.flatMap(bf => [...bf.targets.values()]), rootDir);
  if (ruleViolations.length > 0) {
    throw new Error(ruleViolations.map(v => `${v.file}: ${v.message}`).join('\n'));
  }
}

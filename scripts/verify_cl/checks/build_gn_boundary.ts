// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {execFile} from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {promisify} from 'node:util';

import {isCheckedFrontEndDir} from '../../gn_deps_verifier/checks/gn_rules.ts';
import {GnBuildFile, resolveTargetDeps} from '../../gn_deps_verifier/gn_ast/gn_ast.ts';
import type {AstTargetInfo} from '../../gn_deps_verifier/gn_ast/gn_ast_types.ts';
import {isNotFoundError} from '../../gn_deps_verifier/utils/error.ts';
import {GnLabel, normalizeRepoRelPath} from '../../gn_deps_verifier/utils/gn_label.ts';

import type {VerifyFinding} from './run_tests.ts';

const execFileAsync = promisify(execFile);

const GIT_MAX_BUFFER_BYTES = 10 * 1024 * 1024;
const REFERENCE = 'scripts/verify_cl/README.md#build-gn-boundary';
const GIT_BUILD_GLOBS = ['--', 'BUILD.gn', '*/BUILD.gn'] as const;

const PUBLIC_ENTRYPOINT_NAMES = new Set(['bundle', 'meta']);
const SHARED_PANEL_DIRS = new Set(['common', 'utils']);
const PUBLIC_STANDALONE_TARGETS = new Set([
  '//extension-api:extension-api',
  '//front_end/Images:Images',
  '//front_end/Images:optimize_images',
  '//front_end/generated:aria_properties',
  '//front_end/generated:deprecation',
  '//front_end/generated:generated',
  '//front_end/generated:inspector_backend_metadata',
  '//front_end/generated:supported_css_properties',
]);

export interface BuildGnDiff {
  path: string;
  baseContent: string|null;
  headContent: string;
}

export type BuildGnBoundaryCode = 'build-gn-boundary-dep';

export type BuildGnBoundaryFinding = VerifyFinding<BuildGnBoundaryCode>;

export type GitRunner = (cwd: string, args: readonly string[]) => Promise<string|null>;

function panelName(dir: string): string|null {
  return dir.startsWith('front_end/panels/') ? dir.slice('front_end/panels/'.length).split('/')[0] || null : null;
}

function isPublicTarget(targetDir: string, targetName: string): boolean {
  return PUBLIC_ENTRYPOINT_NAMES.has(targetName) || PUBLIC_STANDALONE_TARGETS.has(`//${targetDir}:${targetName}`) ||
      targetDir.startsWith('front_end/third_party/');
}

function isCheckedBuildFile(relPath: string): boolean {
  return isCheckedFrontEndDir(path.posix.dirname(normalizeRepoRelPath(relPath)));
}

function findBoundaryViolation(consumerDir: string, targetDir: string, targetName: string): string|null {
  if (consumerDir === targetDir) {
    return null;
  }
  if (!isPublicTarget(targetDir, targetName)) {
    return 'cross-directory non-entrypoint target';
  }
  const consumerPanel = panelName(consumerDir);
  const targetPanel = panelName(targetDir);
  if (consumerPanel && targetPanel && consumerPanel !== targetPanel && !SHARED_PANEL_DIRS.has(targetPanel)) {
    return 'cross-panel dependency';
  }
  return null;
}

function checkTargetCompileDeps(
    headTarget: AstTargetInfo,
    baseTarget: AstTargetInfo|undefined,
    targetDir: string,
    relBuildFile: string,
    rootDir: string,
    warnings: BuildGnBoundaryFinding[],
    ): void {
  const baseDeps = baseTarget ? resolveTargetDeps(baseTarget, rootDir) : new Set<string>();
  for (const dep of resolveTargetDeps(headTarget, rootDir)) {
    if (baseDeps.has(dep)) {
      continue;
    }
    const parsedDep = GnLabel.parse(dep);
    const reason = parsedDep ? findBoundaryViolation(targetDir, parsedDep.dirPath, parsedDep.name) : null;
    if (reason) {
      warnings.push({
        code: 'build-gn-boundary-dep',
        file: relBuildFile,
        message: `Target "${headTarget.label}" added dependency on "${dep}" (${reason}).`,
        reference: REFERENCE,
      });
    }
  }
}

async function defaultRunGit(cwd: string, args: readonly string[]): Promise<string|null> {
  try {
    const {stdout} = await execFileAsync('git', [...args], {cwd, encoding: 'utf-8', maxBuffer: GIT_MAX_BUFFER_BYTES});
    return stdout;
  } catch {
    return null;
  }
}

async function resolveMergeBase(rootDir: string, runGit: GitRunner): Promise<string|null> {
  const upstreamBase = await runGit(rootDir, ['merge-base', 'HEAD', '@{upstream}']);
  if (upstreamBase?.trim()) {
    return upstreamBase.trim();
  }
  const mainBase = await runGit(rootDir, ['merge-base', 'HEAD', 'origin/main']);
  return mainBase?.trim() || null;
}

async function loadChangedBuildGnFiles(rootDir: string, runGit: GitRunner): Promise<BuildGnDiff[]> {
  const mergeBase = await resolveMergeBase(rootDir, runGit);
  if (!mergeBase) {
    return [];
  }
  const [diffOut, untrackedOut] = await Promise.all([
    runGit(rootDir, ['diff', '--relative', '--name-only', '-z', '--diff-filter=ACMR', mergeBase, ...GIT_BUILD_GLOBS]),
    runGit(rootDir, ['ls-files', '--others', '--exclude-standard', '-z', ...GIT_BUILD_GLOBS]),
  ]);
  const changedPaths = Array.from(new Set(
      `${diffOut ?? ''}\0${untrackedOut ?? ''}`.split('\0').filter(Boolean).map(normalizeRepoRelPath),
      ));
  const diffs: BuildGnDiff[] = [];
  for (const relPath of changedPaths) {
    if (!isCheckedBuildFile(relPath)) {
      continue;
    }
    let headContent: string;
    try {
      headContent = await fs.promises.readFile(path.join(rootDir, relPath), 'utf-8');
    } catch (error) {
      if (isNotFoundError(error)) {
        continue;
      }
      throw error;
    }
    const baseContent = await runGit(rootDir, ['show', `${mergeBase}:./${relPath}`]);
    diffs.push({path: relPath, baseContent, headContent});
  }
  return diffs;
}

/**
 * Evaluates base-vs-head `BUILD.gn` diffs for newly introduced cross-panel and cross-directory
 * non-entrypoint compile dependencies on non-`testonly` targets.
 */
export async function checkBuildGnBoundaryDiffs(
    rootDir: string,
    diffs: readonly BuildGnDiff[],
    ): Promise<BuildGnBoundaryFinding[]> {
  const warnings: BuildGnBoundaryFinding[] = [];
  for (const diff of diffs) {
    const relBuildFile = normalizeRepoRelPath(diff.path);
    const targetDir = path.posix.dirname(relBuildFile);
    if (!isCheckedFrontEndDir(targetDir)) {
      continue;
    }
    const baseBuild =
        diff.baseContent !== null ? await GnBuildFile.fromContent(relBuildFile, diff.baseContent, rootDir) : null;
    const headBuild = await GnBuildFile.fromContent(relBuildFile, diff.headContent, rootDir);
    for (const headTarget of headBuild.targets.values()) {
      if (headTarget.testonly) {
        continue;
      }
      const baseTarget = baseBuild?.targets.get(headTarget.label);
      checkTargetCompileDeps(headTarget, baseTarget, targetDir, relBuildFile, rootDir, warnings);
    }
  }
  warnings.sort(
      (first, second) => first.file.localeCompare(second.file) || first.message.localeCompare(second.message),
  );
  return warnings;
}

/**
 * Checks changed and untracked `BUILD.gn` files in `rootDir` against git merge-base for
 * cross-panel and cross-directory non-entrypoint dependency regressions, returning an empty
 * array silently outside a git checkout.
 */
export async function checkBuildGnBoundary(
    rootDir: string,
    options?: {runGit?: GitRunner},
    ): Promise<BuildGnBoundaryFinding[]> {
  const resolvedRoot = path.resolve(rootDir);
  const diffs = await loadChangedBuildGnFiles(resolvedRoot, options?.runGit ?? defaultRunGit);
  if (diffs.length === 0) {
    return [];
  }
  return await checkBuildGnBoundaryDiffs(resolvedRoot, diffs);
}

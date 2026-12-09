// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {execFile} from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {promisify} from 'node:util';

import {isNotFoundError} from '../../gn_deps_verifier/utils/error.ts';
import {GnLabel} from '../../gn_deps_verifier/utils/gn_label.ts';
import {GnBuildReader, type GnTarget, normalizeRepoRelPath} from '../gn_reader.ts';

import type {VerifyFinding} from './run_tests.ts';

const execFileAsync = promisify(execFile);

const GIT_MAX_BUFFER_BYTES = 10 * 1024 * 1024;
const REFERENCE = 'scripts/verify_cl/README.md#build-gn-boundary';
const GIT_BUILD_GLOBS = ['--', 'BUILD.gn', '*/BUILD.gn'] as const;

/**
 * Ordered DevTools architectural layers under `front_end/<layer>`, from lowest to highest.
 * Lower-index layers must not depend on higher-index layers (for example, `core` -> `models` or `ui` -> `panels`).
 */
const ARCHITECTURAL_LAYERS = ['core', 'models', 'ui', 'panels'] as const;
const PUBLIC_ENTRYPOINT_NAMES = new Set(['bundle', 'meta']);
const SHARED_PANEL_DIRS = new Set(['common', 'utils']);
const PUBLIC_STANDALONE_TARGETS = new Set([
  '//extension-api:extension-api',
  '//front_end/Images:Images',
  '//front_end/Images:optimize_images',
  '//front_end/generated:aria_properties',
  '//front_end/generated:deprecation',
  '//front_end/generated:generated',
  '//front_end/generated:supported_css_properties',
]);

type ArchLayer = typeof ARCHITECTURAL_LAYERS[number];

export interface BuildGnDiff {
  path: string;
  baseContent: string|null;
  headContent: string;
}

export type BuildGnBoundaryCode = 'build-gn-boundary-dep'|'build-gn-visibility-widening';

export type BuildGnBoundaryFinding = VerifyFinding<BuildGnBoundaryCode>;

export type GitRunner = (cwd: string, args: readonly string[]) => Promise<string|null>;

function isUnderDir(dir: string, root: string): boolean {
  return dir === root || dir.startsWith(`${root}/`);
}

/**
 * Returns the architectural layer (`core`, `models`, `ui`, or `panels`) for a `front_end/<layer>`
 * directory, or `null` if `dir` is outside those layers.
 */
function getArchitecturalLayer(dir: string): ArchLayer|null {
  for (const layer of ARCHITECTURAL_LAYERS) {
    if (isUnderDir(dir, `front_end/${layer}`)) {
      return layer;
    }
  }
  return null;
}

function panelName(dir: string): string|null {
  return dir.startsWith('front_end/panels/') ? dir.slice('front_end/panels/'.length).split('/')[0] || null : null;
}

function isPublicTarget(targetDir: string, targetName: string): boolean {
  return PUBLIC_ENTRYPOINT_NAMES.has(targetName) || PUBLIC_STANDALONE_TARGETS.has(`//${targetDir}:${targetName}`) ||
      targetDir.startsWith('front_end/third_party/');
}

function isFoundationOrMcp(dir: string): boolean {
  return isUnderDir(dir, 'front_end/foundation') || isUnderDir(dir, 'mcp');
}

function isCheckedDir(dir: string): boolean {
  if (!dir.startsWith('front_end/') && !isUnderDir(dir, 'mcp')) {
    return false;
  }
  return !isUnderDir(dir, 'front_end/testing') && !dir.split('/').includes('fixtures');
}

function isCheckedBuildFile(relPath: string): boolean {
  const dir = path.posix.dirname(normalizeRepoRelPath(relPath));
  return isCheckedDir(dir === '.' ? '' : dir);
}

function findBoundaryViolation(consumerDir: string, targetDir: string, targetName: string): string|null {
  if (consumerDir === targetDir || !isCheckedDir(consumerDir)) {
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
  const consumerLayer = getArchitecturalLayer(consumerDir);
  const targetLayer = getArchitecturalLayer(targetDir);
  if (consumerLayer && targetLayer &&
      ARCHITECTURAL_LAYERS.indexOf(consumerLayer) < ARCHITECTURAL_LAYERS.indexOf(targetLayer)) {
    return 'upward layer dependency';
  }
  if (isFoundationOrMcp(consumerDir) && targetLayer !== null && targetLayer !== 'core') {
    return 'foundation/mcp dependency on non-core layer';
  }
  return null;
}

function checkTargetCompileDeps(headTarget: GnTarget, baseTarget: GnTarget|undefined, parsedLabel: GnLabel,
                                warnings: BuildGnBoundaryFinding[]): void {
  const baseDeps = new Set(baseTarget?.compileDeps ?? []);
  for (const dep of headTarget.compileDeps) {
    if (baseDeps.has(dep)) {
      continue;
    }
    const parsedDep = GnLabel.parse(dep);
    const reason = parsedDep ? findBoundaryViolation(parsedLabel.dirPath, parsedDep.dirPath, parsedDep.name) : null;
    if (reason) {
      warnings.push({
        code: 'build-gn-boundary-dep',
        file: headTarget.buildFile,
        message: `Target "${headTarget.label}" added dependency on "${dep}" (${reason}).`,
        reference: REFERENCE,
      });
    }
  }
}

function isUnrestrictedWildcard(entry: string, targetDir: string): boolean {
  if (entry === '*' || entry === '//*') {
    return true;
  }
  if (!entry.endsWith('/*')) {
    return false;
  }
  const prefix = entry.slice(0, -2);
  const resolvedDir = prefix.startsWith('//') ? path.posix.normalize(prefix.slice(2)) :
                                                path.posix.normalize(targetDir ? `${targetDir}/${prefix}` : prefix);
  return resolvedDir === '.';
}

function checkTargetVisibility(headTarget: GnTarget, baseTarget: GnTarget|undefined, targetDir: string,
                               warnings: BuildGnBoundaryFinding[]): void {
  // Flags only explicit unrestricted wildcards; deleting `visibility` on templates whose
  // default is `["*"]` is intentionally not tracked here to avoid duplicating `.gni` defaults.
  const hasWildcard = (entries: readonly string[]|undefined): boolean =>
      Boolean(entries?.some(entry => isUnrestrictedWildcard(entry, targetDir)));
  if (hasWildcard(headTarget.visibility) && !hasWildcard(baseTarget?.visibility)) {
    warnings.push({
      code: 'build-gn-visibility-widening',
      file: headTarget.buildFile,
      message: `Target "${headTarget.label}" widened visibility to unrestricted "*".`,
      reference: REFERENCE,
    });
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
 * Evaluates base-vs-head `BUILD.gn` diffs for newly introduced boundary-crossing compile
 * dependencies and unrestricted `"*"` `visibility` widening on non-`testonly` targets.
 */
export async function checkBuildGnBoundaryDiffs(gn: GnBuildReader,
                                                diffs: readonly BuildGnDiff[]): Promise<BuildGnBoundaryFinding[]> {
  const warnings: BuildGnBoundaryFinding[] = [];
  for (const diff of diffs) {
    if (!isCheckedBuildFile(diff.path)) {
      continue;
    }
    const baseTargets = diff.baseContent !== null ? await gn.parseBuildContent(diff.path, diff.baseContent) : null;
    const headTargets = await gn.parseBuildContent(diff.path, diff.headContent);
    for (const headTarget of headTargets.values()) {
      const parsedLabel = headTarget.testonly ? null : GnLabel.parse(headTarget.label);
      if (!parsedLabel) {
        continue;
      }
      const baseTarget = baseTargets?.get(headTarget.label);
      checkTargetCompileDeps(headTarget, baseTarget, parsedLabel, warnings);
      checkTargetVisibility(headTarget, baseTarget, parsedLabel.dirPath, warnings);
    }
  }
  warnings.sort(
      (first, second) => first.file.localeCompare(second.file) || first.code.localeCompare(second.code) ||
          first.message.localeCompare(second.message),
  );
  return warnings;
}

/**
 * Checks changed and untracked `BUILD.gn` files in `rootDir` against git merge-base for boundary
 * and visibility regressions, returning an empty array silently outside a git checkout.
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
  return await checkBuildGnBoundaryDiffs(new GnBuildReader(resolvedRoot), diffs);
}

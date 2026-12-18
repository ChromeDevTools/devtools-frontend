// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as path from 'node:path';

import {resolveTargetDeps} from '../gn_ast/gn_ast.ts';
import type {AstTargetInfo} from '../gn_ast/gn_ast_types.ts';
import {GnLabel, normalizeRepoRelPath} from '../utils/gn_label.ts';

/**
 * Ordered DevTools architectural layers under `front_end/<layer>`, from lowest to highest rank.
 * Lower-rank layers must not depend on higher-rank layers (for example, `core` -> `models` or `ui` -> `panels`).
 */
const LAYER_RANK: ReadonlyMap<string, number> = new Map([
  ['core', 0],
  ['models', 1],
  ['ui', 2],
  ['panels', 3],
]);

/**
 * Pre-existing upward layer dependencies tracked for burndown.
 * Self-cleaning: once a listed dependency is removed, `checkGnRules()` reports a stale entry.
 */
const UPWARD_LAYER_BURNDOWN: ReadonlyMap<string, ReadonlySet<string>> = new Map([
  ['//front_end/core/sdk:sdk', new Set(['//front_end/models/formatter:bundle'])],
  [
    '//front_end/ui/components/request_link_icon:request_link_icon',
    new Set(['//front_end/panels/network/forward:bundle']),
  ],
  [
    '//front_end/ui/legacy/components/cookie_table:cookie_table',
    new Set(['//front_end/panels/network/forward:bundle']),
  ],
]);

/**
 * Existing global bundles permitted to declare unrestricted wildcard visibility (`"*"`).
 * Self-cleaning: once a listed target narrows visibility, `checkGnRules()` reports a stale entry.
 */
const GLOBAL_VISIBILITY_ALLOWLIST: ReadonlySet<string> = new Set([
  '//front_end/core/common:bundle',
  '//front_end/core/host:bundle',
  '//front_end/core/platform:bundle',
  '//front_end/core/protocol_client:bundle',
  '//front_end/core/root:bundle',
  '//front_end/core/sdk:bundle',
  '//front_end/models/stack_trace:bundle',
  '//front_end/services/puppeteer:bundle',
  '//front_end/services/trace_bounds:bundle',
  '//front_end/services/tracing:bundle',
  '//front_end/third_party/i18n:bundle',
  '//front_end/third_party/source-map-scopes-codec:bundle',
  '//front_end/ui/components/dialogs:bundle',
  '//front_end/ui/components/menus:bundle',
]);

/**
 * Entrypoint templates whose forwarded `group`/`ts_library` targets default to unrestricted
 * visibility (`"*"`) in GN when `visibility` is omitted.
 */
const ENTRYPOINT_TEMPLATES: ReadonlySet<string> = new Set([
  'devtools_entrypoint',
  'devtools_foundation_entrypoint',
  'devtools_ui_entrypoint',
]);

export interface GnRuleViolation {
  file: string;
  message: string;
}

function getFrontEndArea(dir: string): string|null {
  return dir.startsWith('front_end/') ? dir.slice('front_end/'.length).split('/', 1)[0] || null : null;
}

/**
 * Returns true when `dir` is a production `front_end/` directory checked for GN rules
 * (excluding `front_end/testing` and any `fixtures` directory).
 */
export function isCheckedFrontEndDir(dir: string): boolean {
  const area = getFrontEndArea(dir);
  return area !== null && area !== 'testing' && !dir.split('/').includes('fixtures');
}

function isUnrestrictedWildcard(entry: string, targetDir: string): boolean {
  if (entry === '*' || entry === '//*') {
    return true;
  }
  if (!entry.endsWith('/*')) {
    return false;
  }
  const prefix = entry.slice(0, -2);
  const resolvedDir =
      prefix.startsWith('//') ? path.posix.normalize(prefix.slice(2)) : path.posix.join(targetDir, prefix);
  return resolvedDir === '.';
}

function checkTargetDeps(
    target: AstTargetInfo,
    targetDir: string,
    relBuildFile: string,
    rootDir: string,
    violations: GnRuleViolation[],
    ): void {
  const consumerArea = getFrontEndArea(targetDir);
  if (!consumerArea) {
    return;
  }
  const consumerRank = LAYER_RANK.get(consumerArea);
  if (consumerRank === undefined && consumerArea !== 'foundation') {
    return;
  }
  const compileDeps = resolveTargetDeps(target, rootDir);
  const burndownDeps = UPWARD_LAYER_BURNDOWN.get(target.label);

  for (const dep of compileDeps) {
    const parsedDep = GnLabel.parse(dep);
    if (!parsedDep || parsedDep.dirPath === targetDir) {
      continue;
    }
    const targetArea = getFrontEndArea(parsedDep.dirPath);
    const targetRank = targetArea ? LAYER_RANK.get(targetArea) : undefined;
    if (!targetArea || targetRank === undefined) {
      continue;
    }
    if (consumerRank !== undefined && consumerRank < targetRank && !burndownDeps?.has(dep)) {
      violations.push({
        file: relBuildFile,
        message:
            `Target "${target.label}" depends on "${dep}" (upward layer dependency: ${consumerArea} -> ${targetArea}).`,
      });
    }
    if (consumerArea === 'foundation' && (targetArea === 'ui' || targetArea === 'panels')) {
      violations.push({
        file: relBuildFile,
        message: `Target "${target.label}" depends on "${dep}" (foundation must not depend on ${targetArea}).`,
      });
    }
  }

  for (const allowedDep of burndownDeps ?? []) {
    if (!compileDeps.has(allowedDep)) {
      violations.push({
        file: relBuildFile,
        message: `Stale UPWARD_LAYER_BURNDOWN entry for "${target.label}" -> "${
            allowedDep}"; remove it from scripts/gn_deps_verifier/checks/gn_rules.ts.`,
      });
    }
  }
}

function checkTargetVisibility(
    target: AstTargetInfo,
    targetDir: string,
    relBuildFile: string,
    violations: GnRuleViolation[],
    ): void {
  const omitsVisibilityOnEntrypoint = target.visibility === undefined && ENTRYPOINT_TEMPLATES.has(target.templateName);
  const hasUnrestrictedVisibility =
      omitsVisibilityOnEntrypoint || (target.visibility ?? []).some(entry => isUnrestrictedWildcard(entry, targetDir));
  const isAllowlisted = GLOBAL_VISIBILITY_ALLOWLIST.has(target.label);
  if (hasUnrestrictedVisibility && !isAllowlisted) {
    const message = omitsVisibilityOnEntrypoint ?
        `Target "${target.label}" omits visibility on ${
            target.templateName}, making it globally visible ("*"). Set explicit visibility.` :
        `Target "${target.label}" declares unrestricted visibility ("*"). Narrow visibility to explicit consumers.`;
    violations.push({
      file: relBuildFile,
      message,
    });
  } else if (!hasUnrestrictedVisibility && isAllowlisted) {
    violations.push({
      file: relBuildFile,
      message: `Stale GLOBAL_VISIBILITY_ALLOWLIST entry for "${
          target.label}"; remove it from scripts/gn_deps_verifier/checks/gn_rules.ts.`,
    });
  }
}

/**
 * Checks stateless `BUILD.gn` architectural layer, `foundation/` boundary, and unrestricted
 * `visibility = ["*"]` invariants on non-`testonly` `front_end/` targets.
 */
export function checkGnRules(targets: Iterable<AstTargetInfo>, rootDir: string): GnRuleViolation[] {
  const violations: GnRuleViolation[] = [];
  for (const target of targets) {
    if (target.testonly) {
      continue;
    }
    const relBuildFile = normalizeRepoRelPath(path.relative(rootDir, path.resolve(rootDir, target.buildFile)));
    const targetDir = path.posix.dirname(relBuildFile);
    if (!isCheckedFrontEndDir(targetDir)) {
      continue;
    }
    checkTargetDeps(target, targetDir, relBuildFile, rootDir, violations);
    checkTargetVisibility(target, targetDir, relBuildFile, violations);
  }
  violations.sort((a, b) => a.file.localeCompare(b.file) || a.message.localeCompare(b.message));
  return violations;
}

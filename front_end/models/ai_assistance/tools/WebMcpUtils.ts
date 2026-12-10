// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as WebMCP from '../../web_mcp/web_mcp.js';

import {
  type OriginLockCapability,
  type OriginLockState,
  resolveOriginFromLock,
  type TargetCapability,
  type ToolErrorResult,
} from './Tool.js';

/**
 * Validates the conversation's origin lock and collects enabled `WebMCPModel`
 * instances across the active tab's target tree (main frame and subframes).
 *
 * Models are not filtered by origin here because a conversation can be locked
 * to a cross-origin iframe while `context.getTarget()` still returns the
 * top-level page target, and one model can hold frames from multiple origins.
 * Callers must check `isOriginAllowedByLock()` on each tool they read.
 */
export async function resolveWebMcpModels(
    context: TargetCapability&OriginLockCapability,
    ): Promise<{readonly originLock: OriginLockState, readonly models: readonly WebMCP.WebMCPModel.WebMCPModel[]}|
               ToolErrorResult> {
  const originLock = context.getOriginLock();
  const originResult = resolveOriginFromLock(originLock);
  if ('error' in originResult) {
    return originResult;
  }
  if (originResult.origin.isImported()) {
    return {error: 'Error: Cannot inspect WebMCP tools on an imported file.'};
  }
  const primaryPageTarget = context.getTarget();
  if (!primaryPageTarget) {
    return {error: 'Error: Cannot inspect WebMCP tools because no active page target was found.'};
  }

  const models: WebMCP.WebMCPModel.WebMCPModel[] = [];
  for (const target of primaryPageTarget.targetManager().targets()) {
    if (target.outermostTarget() !== primaryPageTarget) {
      continue;
    }
    const model = target.model(WebMCP.WebMCPModel.WebMCPModel);
    if (model) {
      models.push(model);
    }
  }
  await Promise.all(models.map(model => model.enable()));

  return {originLock, models};
}

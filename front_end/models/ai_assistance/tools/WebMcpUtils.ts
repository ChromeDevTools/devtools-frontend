// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as Platform from '../../../core/platform/platform.js';
import type * as Protocol from '../../../generated/protocol.js';
import * as Bindings from '../../bindings/bindings.js';
import * as WebMCP from '../../web_mcp/web_mcp.js';

import {
  type OriginLockCapability,
  type OriginLockState,
  resolveOriginFromLock,
  type TargetCapability,
  type ToolErrorResult,
} from './Tool.js';

const MAX_FIELD_CHAR_LENGTH = 4000;
const MAX_CAUSE_DEPTH = 3;

export type WebMcpToolCallStatus = Protocol.WebMCP.InvocationStatus|'InProgress';

export interface FormattedWebMcpResultFields {
  readonly status: WebMcpToolCallStatus;
  readonly output?: string;
  readonly errorText?: string;
  readonly symbolizedError?: string;
}

/**
 * Truncates a WebMCP call field (input, output, error text, or symbolized error)
 * to the shared per-field character limit.
 */
export function truncateWebMcpField(value: string): string {
  return Platform.StringUtilities.trimEndWithMaxLength(value, MAX_FIELD_CHAR_LENGTH);
}

/**
 * Resolves and formats a symbolized error and its `cause` chain iteratively up
 * to `MAX_CAUSE_DEPTH` using 1-based frame locations, omitting unknown columns
 * and returning `undefined` on symbolization failure.
 */
async function formatSymbolizedError(result: WebMCP.WebMCPModel.Result): Promise<string|undefined> {
  let current: Bindings.SymbolizedError.SymbolizedError|null|undefined;
  try {
    current = await result.symbolizedError;
  } catch {
    // Error symbolization is best-effort; omit symbolizedError on failure.
    return undefined;
  }
  if (!current) {
    return undefined;
  }
  const sections: string[] = [];
  for (let depth = 0; current && depth <= MAX_CAUSE_DEPTH; depth++) {
    let section: string;
    if (current instanceof Bindings.SymbolizedError.SymbolizedErrorObject) {
      const lines = [current.message];
      for (const frame of current.stackTrace.syncFragment.frames) {
        const source = frame.uiSourceCode?.url() || frame.url || '<anonymous>';
        let location = source;
        if (frame.line >= 0) {
          location =
              frame.column >= 0 ? `${source}:${frame.line + 1}:${frame.column + 1}` : `${source}:${frame.line + 1}`;
        }
        lines.push(frame.name ? `    at ${frame.name} (${location})` : `    at ${location}`);
      }
      section = lines.join('\n');
    } else {
      section = current.errorStack;
    }
    sections.push(depth === 0 ? section : `Caused by: ${section}`);
    current = current.cause;
  }
  const formatted = sections.join('\n');
  return formatted ? truncateWebMcpField(formatted) : undefined;
}

/**
 * Formats a `WebMCPModel.Result` (or `undefined` when still running) into
 * truncated status, output, error text, and symbolized error fields.
 */
export async function formatWebMcpResultFields(
    result: WebMCP.WebMCPModel.Result|undefined,
    ): Promise<FormattedWebMcpResultFields> {
  if (!result) {
    return {status: 'InProgress'};
  }
  const rawOutput = result.output;
  const serializedOutput =
      rawOutput === undefined ? undefined : (typeof rawOutput === 'string' ? rawOutput : JSON.stringify(rawOutput));
  const output = serializedOutput !== undefined ? truncateWebMcpField(serializedOutput) : undefined;
  const errorText = result.errorText !== undefined ? truncateWebMcpField(result.errorText) : undefined;
  const symbolizedError = await formatSymbolizedError(result);
  return {
    status: result.status,
    ...(output !== undefined ? {output} : {}),
    ...(errorText !== undefined ? {errorText} : {}),
    ...(symbolizedError !== undefined ? {symbolizedError} : {}),
  };
}

function validateOriginLock(context: OriginLockCapability): {readonly originLock: OriginLockState}|ToolErrorResult {
  const originLock = context.getOriginLock();
  const originResult = resolveOriginFromLock(originLock);
  if ('error' in originResult) {
    return originResult;
  }
  if (originResult.origin.isImported()) {
    return {error: 'Error: Cannot inspect WebMCP tools on an imported file.'};
  }
  return {originLock};
}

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
  const preEnableLock = validateOriginLock(context);
  if ('error' in preEnableLock) {
    return preEnableLock;
  }
  const primaryPageTarget = context.getTarget();
  if (!primaryPageTarget || primaryPageTarget.isDisposed()) {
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

  // Re-validate after awaiting `enable()` in case a navigation invalidated the
  // lock or closed/swapped targets while WebMCP was enabling.
  const postEnableLock = validateOriginLock(context);
  if ('error' in postEnableLock) {
    return postEnableLock;
  }
  const postEnableTarget = context.getTarget();
  if (!postEnableTarget || postEnableTarget.isDisposed()) {
    return {error: 'Error: Cannot inspect WebMCP tools because no active page target was found.'};
  }
  if (postEnableTarget !== primaryPageTarget) {
    return {error: 'Error: Active page target changed while inspecting WebMCP tools.'};
  }

  return {
    originLock: postEnableLock.originLock,
    models: models.filter(model => !model.target().isDisposed()),
  };
}

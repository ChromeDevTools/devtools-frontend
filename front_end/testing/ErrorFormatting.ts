// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

export interface AssertionErrorLike extends Error {
  showDiff?: boolean;
  actual?: unknown;
  expected?: unknown;
}

export interface SuppressedErrorLike extends Error {
  error: unknown;
  suppressed: unknown;
}

export interface FormatErrorOptions {
  includeCause?: boolean;
}

function stringifyUnknown(value: unknown): string {
  try {
    return String(value);
  } catch {
    return Object.prototype.toString.call(value);
  }
}

export function isSuppressedError(error: unknown): error is SuppressedErrorLike {
  if (typeof SuppressedError !== 'undefined' && error instanceof SuppressedError) {
    return true;
  }
  return error instanceof Error && error.name === 'SuppressedError' && 'error' in error && 'suppressed' in error;
}

function indentLines(text: string, indent: string): string {
  if (!indent) {
    return text;
  }
  return text.split('\n').map(line => `${indent}${line}`).join('\n');
}

function formatErrorInternal(error: unknown, visited: Set<unknown>, indent: string, includeCause: boolean): string {
  if (error !== null && typeof error === 'object') {
    if (visited.has(error)) {
      return `${indent}[Circular]`;
    }
    visited.add(error);
  }

  let base: string;
  if (error instanceof Error) {
    const {stack, message} = error;
    if (stack) {
      base = message && !stack.includes(message) ? `${message}\n${stack}` : stack;
    } else {
      base = message || error.name;
    }
  } else {
    base = stringifyUnknown(error);
  }

  const parts = [indentLines(base, indent)];
  const childIndent = `${indent}  `;

  if (isSuppressedError(error)) {
    parts.push(`${childIndent}[Suppressed error]:`);
    parts.push(formatErrorInternal(error.suppressed, visited, `${childIndent}  `, true));
    parts.push(`${childIndent}[Disposal error]:`);
    parts.push(formatErrorInternal(error.error, visited, `${childIndent}  `, true));
  }

  if (includeCause && error instanceof Error && 'cause' in error && error.cause !== undefined) {
    parts.push(`${childIndent}[Caused by]:`);
    parts.push(formatErrorInternal(error.cause, visited, `${childIndent}  `, true));
  }

  return parts.join('\n');
}

export function formatError(error: unknown, options?: FormatErrorOptions): string {
  return formatErrorInternal(error, new Set<unknown>(), '', options?.includeCause ?? true);
}

function findAssertionErrorInternal(error: unknown, visited: Set<unknown>): AssertionErrorLike|undefined {
  if (error === null || typeof error !== 'object' || visited.has(error)) {
    return undefined;
  }
  visited.add(error);

  if (error instanceof Error && 'showDiff' in error) {
    return error as AssertionErrorLike;
  }

  if (isSuppressedError(error)) {
    return findAssertionErrorInternal(error.suppressed, visited) ?? findAssertionErrorInternal(error.error, visited);
  }

  return undefined;
}

export function findAssertionError(error: unknown): AssertionErrorLike|undefined {
  return findAssertionErrorInternal(error, new Set<unknown>());
}

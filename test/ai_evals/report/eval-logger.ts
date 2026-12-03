// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

/* eslint-disable no-console */

const ANSI_YELLOW = '\x1b[33m';
const ANSI_RED = '\x1b[31m';
const ANSI_RESET = '\x1b[0m';

export interface EvalLoggerOptions {
  /**
   * When true, per-task progress and step logs (`taskLog`) are echoed to the
   * terminal in addition to being recorded for GCS upload.
   */
  verbose?: boolean;
}

/**
 * Logger for AI Evaluation runs and tasks.
 * Captures suite-level run logs (`eval_run.log`) and granular per-task
 * execution/stderr logs (`agent_logs/agent.log` and `agent_logs/agent_stderr.log`).
 *
 * Run headers and task errors are always printed to the console. Per-task
 * progress and step logs (`taskLog`) are only printed to the console when
 * `verbose` is enabled, while still being recorded for GCS upload.
 */
export class EvalLogger {
  readonly #startTime = performance.now();
  readonly #verbose: boolean;
  // Suite-level run log entries uploaded per run to GCS as eval_run.log.
  #runLogEntries: string[] = [];
  // Granular per-task agent execution traces keyed by taskId, uploaded per trajectory to GCS as agent_logs/agent.log.
  #taskLogEntries = new Map<string, string[]>();
  // Granular per-task agent stderr traces keyed by taskId, uploaded per trajectory to GCS as agent_logs/agent_stderr.log.
  #taskStderrEntries = new Map<string, string[]>();

  constructor(options: EvalLoggerOptions = {}) {
    this.#verbose = Boolean(options.verbose);
  }

  #stripAnsi(text: string): string {
    return text.replace(/\x1b\[[0-9;]*[a-zA-Z]/g, '').trim();
  }

  #recordRunLog(text: string): void {
    const cleanText = this.#stripAnsi(text);
    if (!cleanText) {
      return;
    }
    const timestamp = new Date().toISOString();
    for (const line of cleanText.split('\n')) {
      if (!line.trim()) {
        continue;
      }
      this.#runLogEntries.push(`[${timestamp}] ${line}`);
    }
  }

  #recordTaskLog(taskId: string, text: string, isError = false): void {
    const cleanText = this.#stripAnsi(text);
    if (!cleanText) {
      return;
    }
    let entries = this.#taskLogEntries.get(taskId);
    if (!entries) {
      entries = [];
      this.#taskLogEntries.set(taskId, entries);
    }
    const timestamp = new Date().toISOString();
    const prefix = isError ? '[ERROR] ' : '';
    for (const line of cleanText.split('\n')) {
      if (!line.trim()) {
        continue;
      }
      entries.push(`[${timestamp}] ${prefix}${line}`);
    }
  }

  #recordTaskStderr(taskId: string, text: string): void {
    const cleanText = this.#stripAnsi(text);
    if (!cleanText) {
      return;
    }
    let entries = this.#taskStderrEntries.get(taskId);
    if (!entries) {
      entries = [];
      this.#taskStderrEntries.set(taskId, entries);
    }
    for (const line of cleanText.split('\n')) {
      entries.push(line);
    }
  }

  /**
   * Time elapsed since the logger (i.e. the run) was created (e.g. `12.34s`).
   */
  formatElapsedTime(): string {
    return `${((performance.now() - this.#startTime) / 1000).toFixed(2)}s`;
  }

  /**
   * Prints a run-level header to the console and records it in the run log
   * (`eval_run.log`).
   */
  head(text: string): void {
    this.#recordRunLog(text);
    console.log(text);
  }

  /**
   * Prints a yellow warning to stderr and records it in the run log (`eval_run.log`).
   */
  warn(text: string): void {
    this.#recordRunLog(text);
    console.warn(`${ANSI_YELLOW}${text}${ANSI_RESET}`);
  }

  append(text: string): void {
    this.#recordRunLog(text);
  }

  /**
   * Records a line in the task log (`agent_logs/agent.log`). When verbose
   * logging is enabled, also prints it to the console prefixed with the task ID.
   */
  taskLog(taskId: string, text: string): void {
    this.#recordTaskLog(taskId, text);
    if (this.#verbose) {
      console.log(`${ANSI_YELLOW}${taskId}:${ANSI_RESET} ${text}`);
    }
  }

  /**
   * Records an error in the task log and task stderr log (`agent_logs/agent_stderr.log`)
   * and prints it to the console in red.
   */
  taskError(taskId: string, text: string): void {
    this.#recordTaskLog(taskId, text, /* isError= */ true);
    this.#recordTaskStderr(taskId, text);
    console.error(`${ANSI_YELLOW}${taskId}:${ANSI_RESET} ${ANSI_RED}${text}${ANSI_RESET}`);
  }

  /**
   * Execution log for a single run, uploaded once per run to GCS as `eval_run.log`.
   */
  getRunLogContent(): string {
    return this.#runLogEntries.join('\n') + '\n';
  }

  /**
   * Returns the formatted log content for a specific task, uploaded per trajectory to GCS
   * as `agent_logs/agent.log`.
   */
  getTaskLogContent(taskId: string): string {
    const entries = this.#taskLogEntries.get(taskId);
    if (!entries || entries.length === 0) {
      return '(No log entries recorded)\n';
    }
    return entries.join('\n') + '\n';
  }

  /**
   * Returns the formatted stderr content for a specific task, uploaded per trajectory to GCS
   * as `agent_logs/agent_stderr.log`. Returns an empty string if no errors occurred.
   */
  getTaskStderrContent(taskId: string): string {
    const entries = this.#taskStderrEntries.get(taskId);
    if (!entries || entries.length === 0) {
      return '';
    }
    return entries.join('\n') + '\n';
  }
}

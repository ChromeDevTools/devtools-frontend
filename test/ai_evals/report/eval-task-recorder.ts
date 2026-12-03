// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import type {EvalLogger} from './eval-logger.js';
import {
  type PhaseStatus,
  type TaskOutcomeStatus,
  TaskOutputFile,
  type TaskStatus,
  uploadTaskCompleted,
  uploadTaskContent,
  uploadTaskFile,
} from './gcs-upload.js';
import {
  buildTaskTags,
  formatVerificationStderr,
  formatVerificationStdout,
} from './report-helpers.js';
import type {ScoreResult} from './scorer.js';
import {
  calculateTrajectoryTokens,
  calculateTrajectoryToolCalls,
  exportEvalTrajectory,
  formatChatLog,
  type ToolCallStats,
  type Trajectory,
  type TurnTokens,
} from './trajectory-builder.js';

export interface FinalizeTaskOptions {
  runId: string;
  taskId: string;
  /** Logical benchmark task name without any `__attempt_<N>` suffix. Defaults to `taskId`. */
  taskName?: string;
  label: string;
  /** Eval target domain (e.g. 'elements', 'network'), used for logs and agent_type tags. */
  target: string;
  trajectory: Trajectory;
  outputDir: string;
  durationSeconds: number;
  verificationDurationSeconds: number;
  gradingDurationSeconds: number;
  logger: EvalLogger;
  taskStatuses: TaskStatus[];
  taskToolCallStats: Map<string, ToolCallStats>;
  taskTokens: Map<string, TurnTokens>;
  hasError?: boolean;
  errorMessage?: string;
  gradingOutput?: string;
  /** Expectations grading result; undefined for tasks without grading files. */
  grading?: ScoreResult;
}

export interface HandleTaskFailureOptions {
  runId: string;
  taskId: string;
  /** Logical benchmark task name without any `__attempt_<N>` suffix. Defaults to `taskId`. */
  taskName?: string;
  /** Eval target domain (e.g. 'elements', 'network'), used for logs and agent_type tags. */
  target: string;
  phase: 'Preparation'|'Execution'|'Finalization';
  durationSeconds: number;
  logger: EvalLogger;
  taskStatuses: TaskStatus[];
  toolCallStats: ToolCallStats;
  tokens?: TurnTokens;
  errorMessage?: string;
}

export interface RecordTaskFailureOptions {
  taskId: string;
  /** Logical benchmark task name without any `__attempt_<N>` suffix. Defaults to `taskId`. */
  taskName?: string;
  runId: string;
  target: string;
  phase: 'Preparation'|'Execution'|'Finalization';
  durationSeconds: number;
  taskStatuses: TaskStatus[];
  toolCallStats: ToolCallStats;
  tokens?: TurnTokens;
}

export interface UploadTaskArtifactsOptions {
  runId: string;
  taskId: string;
  target: string;
  logger: EvalLogger;
  trajectory: Trajectory;
  evalOutputPath: string;
  hasError?: boolean;
  errorMessage?: string;
}

export interface RecordTaskCompletionOptions {
  taskId: string;
  /** Logical benchmark task name without any `__attempt_<N>` suffix. Defaults to `taskId`. */
  taskName?: string;
  runId: string;
  target: string;
  durationSeconds: number;
  verificationDurationSeconds: number;
  gradingDurationSeconds: number;
  taskStatuses: TaskStatus[];
  allUploadsSucceeded: boolean;
  toolCallStats: ToolCallStats;
  tokens: TurnTokens;
  hasError?: boolean;
  /** Expectations grading result; undefined for tasks without grading files. */
  grading?: ScoreResult;
}

/**
 * Records a task failure to GCS (`eval_task_completed.json` + `.marker`) and in-memory `taskStatuses`.
 */
export function recordTaskFailure(options: RecordTaskFailureOptions): void {
  const {
    taskId,
    taskName,
    runId,
    target,
    phase,
    durationSeconds,
    taskStatuses,
    toolCallStats,
    tokens = {},
  } = options;
  uploadTaskCompleted({
    taskId,
    taskName,
    runId,
    status: 'FAILED',
    // Failed tasks receive null as they encountered an error or timeout prior to completing or grading.
    score: null,
    durationSeconds,
    tags: buildTaskTags(target, taskId),
    tokens,
    metrics: {
      taskStatus: 'FAILED',
      verificationDurationSeconds: 0,
      verificationStatus: phase === 'Finalization' ? 'FAILED' : 'UNSPECIFIED',
      gradingDurationSeconds: 0,
      gradingStatus: 'UNSPECIFIED',
      inputTokens: tokens.input,
      outputTokens: tokens.output,
      cachedTokens: tokens.cached,
      totalTokens: tokens.total,
      toolCallCount: toolCallStats.total,
      toolCallsByTool: toolCallStats.byTool,
      failedToolCallsByTool: toolCallStats.failedByTool,
      activationsBySkill: toolCallStats.activationsBySkill,
    },
  });
  taskStatuses.push({taskId, status: 'FAILED', score: null});
}

/**
 * Handles a task failure during preparation or execution.
 * Logs the failure and immediately uploads diagnostic logs
 * (`agent_logs/agent.log`, `agent_logs/agent_stderr.log`, and `verification/*`) before sealing `eval_task_completed.marker`.
 */
export function handleTaskFailure(options: HandleTaskFailureOptions): void {
  const {
    runId,
    taskId,
    taskName,
    target,
    phase,
    durationSeconds,
    logger,
    taskStatuses,
    errorMessage,
    toolCallStats,
    tokens,
  } = options;
  logger.append(`[Task ${taskId}] ${phase} failed (${durationSeconds}s)`);
  uploadTaskContent(runId, taskId, TaskOutputFile.AGENT_LOG, logger.getTaskLogContent(taskId));
  uploadTaskContent(runId, taskId, TaskOutputFile.AGENT_STDERR, logger.getTaskStderrContent(taskId));
  uploadTaskContent(runId, taskId, TaskOutputFile.VERIFICATION_STDOUT, formatVerificationStdout(taskId, target, true));
  uploadTaskContent(runId, taskId, TaskOutputFile.VERIFICATION_STDERR, formatVerificationStderr(errorMessage));
  recordTaskFailure({
    taskId,
    taskName,
    runId,
    target,
    phase,
    durationSeconds,
    taskStatuses,
    toolCallStats,
    tokens,
  });
}

/**
 * Uploads every per-task artifact to GCS. Returns true only if all of them
 * were uploaded successfully.
 */
export function uploadTaskArtifacts(options: UploadTaskArtifactsOptions): boolean {
  const {
    runId,
    taskId,
    target,
    logger,
    trajectory,
    evalOutputPath,
    hasError = false,
    errorMessage,
  } = options;
  const trajectoryUploaded = uploadTaskFile(
      runId,
      taskId,
      TaskOutputFile.TRAJECTORY,
      evalOutputPath,
  );
  const agentLogUploaded = uploadTaskContent(runId, taskId, TaskOutputFile.AGENT_LOG, logger.getTaskLogContent(taskId));
  const chatLogUploaded = uploadTaskContent(runId, taskId, TaskOutputFile.CHAT_LOG, formatChatLog(trajectory));
  const agentStderrUploaded =
      uploadTaskContent(runId, taskId, TaskOutputFile.AGENT_STDERR, logger.getTaskStderrContent(taskId));
  const verificationStdoutUploaded = uploadTaskContent(runId, taskId, TaskOutputFile.VERIFICATION_STDOUT,
                                                       formatVerificationStdout(taskId, target, hasError));
  const verificationStderrUploaded =
      uploadTaskContent(runId, taskId, TaskOutputFile.VERIFICATION_STDERR, formatVerificationStderr(errorMessage));

  return trajectoryUploaded && agentLogUploaded && chatLogUploaded && agentStderrUploaded &&
      verificationStdoutUploaded && verificationStderrUploaded;
}

/**
 * Derives the task score and status and reports the completion both to GCS and
 * to the in-memory run summary (`taskStatuses`).
 */
export function recordTaskCompletion(options: RecordTaskCompletionOptions): void {
  const {
    taskId,
    taskName,
    runId,
    target,
    durationSeconds,
    verificationDurationSeconds,
    gradingDurationSeconds,
    taskStatuses,
    allUploadsSucceeded,
    toolCallStats,
    tokens,
    hasError = false,
    grading,
  } = options;
  // Only report a numeric score when execution/upload succeeded and the task was graded;
  // otherwise emit null so ungraded tasks or execution failures do not skew averages.
  const score = (!allUploadsSucceeded || hasError) ? null : (grading?.score ?? null);
  // A grading error fails the task while its score stays null.
  const gradingFailed = grading !== undefined && (grading.pass === false || grading.gradingError !== undefined);
  const status: TaskOutcomeStatus = (!allUploadsSucceeded || hasError || gradingFailed) ? 'FAILED' : 'PASSED';
  let gradingStatus: PhaseStatus = 'UNSPECIFIED';
  if (grading) {
    gradingStatus = gradingFailed ? 'FAILED' : (grading.pass ? 'SUCCEEDED' : 'UNSPECIFIED');
  }

  uploadTaskCompleted({
    taskId,
    taskName,
    runId,
    status,
    score,
    durationSeconds,
    tags: buildTaskTags(target, taskId),
    tokens,
    metrics: {
      taskStatus: 'SUCCEEDED',
      verificationDurationSeconds,
      verificationStatus: hasError ? 'FAILED' : 'SUCCEEDED',
      gradingDurationSeconds,
      gradingStatus,
      inputTokens: tokens.input,
      outputTokens: tokens.output,
      cachedTokens: tokens.cached,
      totalTokens: tokens.total,
      toolCallCount: toolCallStats.total,
      toolCallsByTool: toolCallStats.byTool,
      failedToolCallsByTool: toolCallStats.failedByTool,
      activationsBySkill: toolCallStats.activationsBySkill,
    },
  });
  taskStatuses.push({taskId, status, score});
}

export interface EvalResultOptions {
  runId: string;
  taskId: string;
  target: string;
  gradingOutput: string;
  grading: ScoreResult;
}

/**
 * Builds the content of `eval_result.json` with the score, pass/fail,
 * M/P/N summary and check table (id, source, verdict, weight, reason).
 */
export function buildEvalResult(options: EvalResultOptions): object {
  const {runId, taskId, target, gradingOutput, grading} = options;
  return {
    runId,
    taskId,
    target,
    score: grading.score,
    pass: grading.pass,
    rawScore: grading.rawScore,
    summary: {
      maxPoints: grading.maxPoints,
      earnedPoints: grading.earnedPoints,
      penaltyPoints: grading.penaltyPoints,
      criticalFailures: grading.criticalFailures,
    },
    checks: grading.checks,
    gradingError: grading.gradingError ?? null,
    gradingOutput,
  };
}

/**
 * Exports the task trajectory to disk (`outputDir`), uploads all task artifacts,
 * and seals `eval_task_completed.marker`.
 * Returns the path of the exported `.eval.json` file.
 */
export function finalizeEvalTask(options: FinalizeTaskOptions): string {
  const {
    runId,
    taskId,
    taskName,
    label,
    target,
    trajectory,
    outputDir,
    durationSeconds,
    verificationDurationSeconds,
    gradingDurationSeconds,
    logger,
    taskStatuses,
    taskToolCallStats,
    taskTokens,
    hasError = false,
    errorMessage,
    gradingOutput,
    grading,
  } = options;

  logger.append(`[Task ${taskId}] Finished execution (${durationSeconds}s)`);
  const toolCallStats = taskToolCallStats.get(taskId) ?? calculateTrajectoryToolCalls(trajectory);
  taskToolCallStats.set(taskId, toolCallStats);
  const tokens = taskTokens.get(taskId) ?? calculateTrajectoryTokens(trajectory);
  taskTokens.set(taskId, tokens);
  const evalOutputPath = exportEvalTrajectory(trajectory, label, outputDir);
  let allUploadsSucceeded = uploadTaskArtifacts({
    runId,
    taskId,
    target,
    logger,
    trajectory,
    evalOutputPath,
    hasError,
    errorMessage,
  });
  if (grading && gradingOutput) {
    const evalResultJson = JSON.stringify(buildEvalResult({runId, taskId, target, gradingOutput, grading}), null, 2);
    const evalResultUploaded = uploadTaskContent(runId, taskId, TaskOutputFile.EVAL_RESULT, evalResultJson);
    const graderLogUploaded = uploadTaskContent(runId, taskId, TaskOutputFile.GRADER_LOG, gradingOutput);
    allUploadsSucceeded = allUploadsSucceeded && evalResultUploaded && graderLogUploaded;
  }
  recordTaskCompletion({
    taskId,
    taskName,
    runId,
    target,
    durationSeconds,
    verificationDurationSeconds,
    gradingDurationSeconds,
    taskStatuses,
    allUploadsSucceeded,
    toolCallStats,
    tokens,
    hasError,
    grading,
  });

  return evalOutputPath;
}

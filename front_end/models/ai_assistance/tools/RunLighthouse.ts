// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as Host from '../../../core/host/host.js';
import * as SDK from '../../../core/sdk/sdk.js';
import * as LHModel from '../../lighthouse/lighthouse.js';
import {LighthouseContext} from '../contexts/LighthouseContext.js';

import {
  type BaseToolCapability,
  type ContextHandlerResult,
  type ContextTool,
  type LighthouseRecordingCapability,
  type OriginLockCapability,
  PermissionPrompt,
  resolveLiveTargetForOriginLock,
  type StepAction,
  type TargetCapability,
  type ToolArgs,
  ToolName,
} from './Tool.js';

export interface RunLighthouseArgs extends ToolArgs {
  explanation: string;
  categoryId: 'all'|LHModel.RunTypes.CategoryId;
  mode?: LHModel.RunTypes.RunMode;
}

// Runtime fallback in case an LLM call omits the required `mode` argument.
// "agentic-browsing" defaults to "navigation" because its WebMCP gatherers only run during navigation.
function resolveMode(params: RunLighthouseArgs): LHModel.RunTypes.RunMode {
  return params.mode ?? (params.categoryId === 'agentic-browsing' ? 'navigation' : 'snapshot');
}

/**
 * Runs Lighthouse audits on the inspected page and sets the resulting report as the active conversation context.
 */
export class RunLighthouseTool implements
    ContextTool<RunLighthouseArgs, LHModel.ReporterTypes.ReportJSON,
                BaseToolCapability&LighthouseRecordingCapability&TargetCapability&OriginLockCapability> {
  readonly name: ToolName = ToolName.RUN_LIGHTHOUSE;
  readonly permissionPrompt: PermissionPrompt = PermissionPrompt.NEVER;
  readonly description: string =
      'Runs Lighthouse audits on the active tab\'s current URL only; cannot navigate to other routes. ' +
      'Supports "navigation" (for full initial page load audits of the current URL), "snapshot" (for ' +
      'inspecting live in-page modifications without reload), and "timespan" (for interactions). Use only ' +
      'when the user asks for Lighthouse, a Lighthouse score, or a multi-category audit. For measuring page ' +
      'performance, record a performance trace instead.';

  readonly parameters: Host.AidaClient.FunctionObjectParam<keyof RunLighthouseArgs> = {
    type: Host.AidaClient.ParametersTypes.OBJECT,
    description: 'Parameters for running Lighthouse audits.',
    nullable: false,
    properties: {
      explanation: {
        type: Host.AidaClient.ParametersTypes.STRING,
        description: 'Reason for running new audits.',
        nullable: false,
      },
      categoryId: {
        type: Host.AidaClient.ParametersTypes.STRING,
        // The experimental 'agentic-browsing' category is listed separately from the standard categories and restricted to explicit user requests so the agent does not invoke it unprompted. It is also excluded when 'all' is provided (see `LighthouseController.getCategoryIDs`).
        description:
            'Lighthouse category. Use "all" to run all categories, or specify a category: "accessibility", "performance", "best-practices", "seo". Use "agentic-browsing" only when the user explicitly asks for an agentic browsing audit (how well AI agents can navigate and use the page, including WebMCP). "all" does not include "agentic-browsing". Run "agentic-browsing" in "navigation" mode, because its WebMCP audits only run in "navigation" mode.',
        nullable: false,
      },
      mode: {
        type: Host.AidaClient.ParametersTypes.STRING,
        description:
            'Lighthouse execution mode: "navigation", "snapshot", or "timespan". Use "navigation" to reload the page and run all audits (including page-load metrics and WebMCP gatherers); note that reloading resets unsaved in-page DOM or CSS modifications. Use "snapshot" to audit the current DOM state without reloading (preserving live edits, though navigation-only audits such as WebMCP are skipped). Use "timespan" to audit user interactions (supported only by "performance" and "best-practices").',
        nullable: false,
      },
    },
    required: ['explanation', 'categoryId', 'mode'],
  };

  displayInfoFromArgs(params: RunLighthouseArgs): {title: string, thought: string, action: StepAction} {
    const mode = resolveMode(params);
    return {
      title: `Running Lighthouse audits: ${params.categoryId} (${mode})`,
      thought: params.explanation,
      action: {kind: 'call', code: `runLighthouse('${params.categoryId}', '${mode}')`},
    };
  }

  async handler(
      params: RunLighthouseArgs,
      context: BaseToolCapability&LighthouseRecordingCapability&TargetCapability&OriginLockCapability,
      ): Promise<ContextHandlerResult<LHModel.ReporterTypes.ReportJSON>> {
    const targetResult = resolveLiveTargetForOriginLock(context, 'run Lighthouse');
    if ('error' in targetResult) {
      return targetResult;
    }
    const {target} = targetResult;

    // Check before mode validation so an unsupported mode does not trigger a
    // wasted retry turn while execution is paused.
    if (target.model(SDK.DebuggerModel.DebuggerModel)?.isPaused()) {
      return {
        error:
            'Error: Cannot run Lighthouse because JavaScript execution is paused on a breakpoint. Do not retry; ask the user to resume execution in the Sources panel first.',
      };
    }
    const mode = resolveMode(params);
    if (params.categoryId !== 'all') {
      const supportedModes = LHModel.RunTypes.CATEGORY_SUPPORTED_MODES[params.categoryId];
      if (!supportedModes?.includes(mode)) {
        return {
          error: `Error: Category "${params.categoryId}" does not support "${mode}" mode. Supported modes: ${
              supportedModes ? supportedModes.join(', ') : 'none'}.`,
        };
      }
    }
    try {
      // Passing undefined for categoryIds instructs the Lighthouse runner to audit all categories supported by the mode when isAIControlled is true.
      const result = await context.runLighthouse({
        mode,
        categoryIds: params.categoryId === 'all' ? undefined : [params.categoryId],
        isAIControlled: true,
      });
      if (result.status === 'cancelled') {
        return {error: 'The user cancelled the Lighthouse audit. Do not run it again unless the user asks you to.'};
      }
      if (result.status === 'failed') {
        return {error: 'Error: Failed to record new audits.'};
      }

      return {
        // No widgets are returned here; LighthouseContext.getWidgets() provides the report widget.
        context: new LighthouseContext(result.report),
        description: 'Lighthouse audit completed',
      };
    } catch (err) {
      return {error: `Error: Failed to record new audits: ${err instanceof Error ? err.message : String(err)}`};
    }
  }
}

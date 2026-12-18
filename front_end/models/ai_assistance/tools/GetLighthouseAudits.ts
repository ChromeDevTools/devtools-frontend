// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as Host from '../../../core/host/host.js';
import {LighthouseFormatter} from '../data_formatters/LighthouseFormatter.js';

import {
  type BaseToolCapability,
  type DataHandlerResult,
  type DataTool,
  type LighthouseReportCapability,
  PermissionPrompt,
  type StepAction,
  type ToolArgs,
  ToolName,
} from './Tool.js';

export interface GetLighthouseAuditsArgs extends ToolArgs {
  categoryId: string;
}

export class GetLighthouseAuditsTool implements
    DataTool<GetLighthouseAuditsArgs, {audits: string}, BaseToolCapability&LighthouseReportCapability> {
  readonly name: ToolName = ToolName.GET_LIGHTHOUSE_AUDITS;
  readonly permissionPrompt: PermissionPrompt = PermissionPrompt.NEVER;
  readonly description: string =
      'Retrieves audit results and diagnostic details for one category from the active Lighthouse report.';

  readonly parameters: Host.AidaClient.FunctionObjectParam<keyof GetLighthouseAuditsArgs> = {
    type: Host.AidaClient.ParametersTypes.OBJECT,
    description: 'Arguments for retrieving Lighthouse category audits.',
    nullable: false,
    properties: {
      categoryId: {
        type: Host.AidaClient.ParametersTypes.STRING,
        description:
            'The single Lighthouse category ID to retrieve: "accessibility", "performance", "best-practices", "seo", or "agentic-browsing" (only present when the active report includes an agentic browsing audit). Do not pass "all".',
        nullable: false,
      },
    },
    required: ['categoryId'],
  };

  displayInfoFromArgs(params: GetLighthouseAuditsArgs): {title: string, action: StepAction} {
    return {
      title: `Getting Lighthouse audits for ${params.categoryId}`,
      action: {kind: 'call', code: `getLighthouseAudits('${params.categoryId}')`},
    };
  }

  async handler(params: GetLighthouseAuditsArgs,
                context: BaseToolCapability&LighthouseReportCapability): Promise<DataHandlerResult<{audits: string}>> {
    const report = context.getLighthouseReport();
    if (!report) {
      return {error: 'Error: Active context is not a Lighthouse report.'};
    }
    const category = Object.entries(report.categories).find(([id]) => id === params.categoryId)?.[1];
    if (!category) {
      const available = Object.keys(report.categories);
      const availableList = available.length > 0 ? available.join(', ') : 'none';
      return {
        error: `Error: Category "${params.categoryId}" not found in the active Lighthouse report. ` +
            `Call getLighthouseAudits once per category (in parallel for multiple categories). Available categories: ${
                   availableList}.`,
      };
    }
    return {result: {audits: new LighthouseFormatter().audits(report, category)}};
  }
}

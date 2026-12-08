// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import {assertIsError, assertIsResult} from '../../../testing/AiAssistanceHelpers.js';
import type * as LHModel from '../../lighthouse/lighthouse.js';
import * as AiAssistance from '../ai_assistance.js';

describe('GetLighthouseAuditsTool', () => {
  function createReport(overrides?: {
    categories?: Record<string, Partial<LHModel.ReporterTypes.CategoryJSON>>,
    audits?: Record<string, Partial<LHModel.ReporterTypes.AuditResultJSON>>,
  }): LHModel.ReporterTypes.ReportJSON {
    return {
      finalDisplayedUrl: 'https://example.com',
      categories: overrides?.categories ?? {
        accessibility: {
          title: 'Accessibility',
          score: 0.8,
          auditRefs: [{id: 'color-contrast', weight: 1}],
        },
      },
      audits: overrides?.audits ?? {
        'color-contrast': {
          id: 'color-contrast',
          score: 0,
          title: 'Low contrast',
          description: 'Fix color contrast.',
          details: {type: 'opportunity', items: []},
        },
      },
    } as unknown as LHModel.ReporterTypes.ReportJSON;
  }

  const mockReport = createReport();
  const tool = new AiAssistance.GetLighthouseAudits.GetLighthouseAuditsTool();

  function createContext(report: LHModel.ReporterTypes.ReportJSON|
                         null): AiAssistance.Tool.BaseToolCapability&AiAssistance.Tool.LighthouseReportCapability {
    return {getLighthouseReport: () => report};
  }

  const context = createContext(mockReport);

  it('returns formatted audits for a given category', async () => {
    const result = await tool.handler({categoryId: 'accessibility'}, context);
    assertIsResult(result);
    assert.include(result.result.audits, '# Audits for Accessibility');
    assert.include(result.result.audits, 'Low contrast');
    assert.include(result.result.audits, '- **Low contrast**: 0');
    assert.isUndefined(result.widgets);
  });

  it('returns error when Lighthouse report is not available', async () => {
    const result = await tool.handler({categoryId: 'accessibility'}, createContext(null));
    assertIsError(result);
    assert.strictEqual(result.error, 'Error: Active context is not a Lighthouse report.');
  });

  it('returns error with available categories and parallel guidance when category is missing', async () => {
    const multiCategoryReport = createReport({
      categories: {
        accessibility: {title: 'Accessibility', score: 0.8, auditRefs: []},
        performance: {title: 'Performance', score: 0.9, auditRefs: []},
      },
    });

    const result = await tool.handler({categoryId: 'all'}, createContext(multiCategoryReport));
    assertIsError(result);
    assert.strictEqual(
        result.error,
        'Error: Category "all" not found in the active Lighthouse report. Call getLighthouseAudits once per category (in parallel for multiple categories). Available categories: accessibility, performance.');
  });

  it('returns error listing none when report has no categories', async () => {
    const emptyCategoriesReport = createReport({categories: {}});

    const result = await tool.handler({categoryId: 'accessibility'}, createContext(emptyCategoriesReport));
    assertIsError(result);
    assert.strictEqual(
        result.error,
        'Error: Category "accessibility" not found in the active Lighthouse report. Call getLighthouseAudits once per category (in parallel for multiple categories). Available categories: none.');
  });

  it('rejects prototype property names as missing categories', async () => {
    const result = await tool.handler({categoryId: 'toString'}, context);
    assertIsError(result);
    assert.strictEqual(
        result.error,
        'Error: Category "toString" not found in the active Lighthouse report. Call getLighthouseAudits once per category (in parallel for multiple categories). Available categories: accessibility.');
  });

  it('allows single-category output even when it exceeds MAX_FUNCTION_RESULT_BYTE_LENGTH', async () => {
    const largeReport = createReport({
      audits: {
        'color-contrast': {
          id: 'color-contrast',
          score: 0,
          title: 'Low contrast',
          description: 'x'.repeat(AiAssistance.Tool.MAX_FUNCTION_RESULT_BYTE_LENGTH),
        },
      },
    });

    const result = await tool.handler({categoryId: 'accessibility'}, createContext(largeReport));
    assertIsResult(result);
    assert.include(result.result.audits, '# Audits for Accessibility');
  });
});

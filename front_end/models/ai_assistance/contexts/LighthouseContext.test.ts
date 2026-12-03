// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';

import * as SDK from '../../../core/sdk/sdk.js';
import {updateHostConfig} from '../../../testing/EnvironmentHelpers.js';
import {setupRuntimeHooks} from '../../../testing/RuntimeHelpers.js';
import {SnapshotTester} from '../../../testing/SnapshotTester.js';
import * as LHModel from '../../lighthouse/lighthouse.js';
import * as AiAssistance from '../ai_assistance.js';

describe('LighthouseContext', function() {
  setupRuntimeHooks();

  afterEach(() => {
    LHModel.ReportOriginTracker.ReportOriginTracker.removeInstance();
  });

  const snapshotTester = new SnapshotTester(this, import.meta);

  const mockReport = {
    lighthouseVersion: '1.0.0',
    userAgent: 'test user agent',
    fetchTime: '2026-03-12',
    timing: {total: 100},
    finalDisplayedUrl: 'https://example.com',
    artifacts: {Trace: {traceEvents: []}},
    audits: {
      'accessibility-audit': {
        id: 'accessibility-audit',
        title: 'Accessibility Audit',
        description: 'Description of accessibility audit',
        score: 0.5,
        displayValue: 'Fail',
      },
    },
    categories: {
      accessibility: {
        title: 'Accessibility',
        score: 0.5,
        auditRefs: [{id: 'accessibility-audit', score: 0.5, weight: 1}],
      },
    },
    categoryGroups: {},
  } as unknown as LHModel.ReporterTypes.ReportJSON;

  const multiCategoryReport = {
    finalDisplayedUrl: 'https://example.com',
    categories: {
      accessibility: {
        title: 'Accessibility',
        score: 0.8,
        auditRefs: [{id: 'color-contrast', weight: 1}],
      },
      performance: {
        title: 'Performance',
        score: 0.9,
        auditRefs: [{id: 'first-contentful-paint', weight: 1}],
      },
    },
    audits: {
      'color-contrast': {
        id: 'color-contrast',
        score: 0,
        title: 'Low contrast',
        description: 'Fix color contrast.',
        details: {type: 'opportunity', items: []},
      },
      'first-contentful-paint': {
        id: 'first-contentful-paint',
        score: 0.5,
        title: 'First Contentful Paint',
        description: 'Keep FCP fast.',
        details: {type: 'opportunity', items: []},
      },
    },
  } as unknown as LHModel.ReporterTypes.ReportJSON;

  const failedReport = {
    finalDisplayedUrl: 'https://example.com',
    categories: {
      accessibility: {
        title: 'Accessibility',
        score: null,
        auditRefs: [],
      },
      performance: {
        title: 'Performance',
        score: null,
        auditRefs: [],
      },
    },
    audits: {},
  } as unknown as LHModel.ReporterTypes.ReportJSON;

  const criticalPayload =
      '**CRITICAL**: The Lighthouse report failed to record or all category scores are error/unavailable (n/a). This indicates a failed run or missing data.';

  it('should return origin, item, and title correctly', () => {
    const tracker = LHModel.ReportOriginTracker.ReportOriginTracker.instance({forceNew: true});
    tracker.registerReportOrigin(mockReport, SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'));
    const context = new AiAssistance.LighthouseContext.LighthouseContext(mockReport, tracker);

    assert.isTrue(
        context.getOrigin().isSameOriginWith(SDK.SecurityOrigin.SecurityOrigin.create('https://example.com')));
    assert.strictEqual(context.getItem(), mockReport);
    assert.strictEqual(context.getTitle(), 'Lighthouse report: https://example.com');
  });

  describe('getOrigin security provenance', () => {
    it('returns the live origin for a verified navigation report with matching URLs', () => {
      const tracker = LHModel.ReportOriginTracker.ReportOriginTracker.instance({forceNew: true});
      const navigationReport = {
        ...mockReport,
        gatherMode: 'navigation',
        requestedUrl: 'https://example.com/start',
        mainDocumentUrl: 'https://example.com/final',
        finalUrl: 'https://example.com/final',
        finalDisplayedUrl: 'https://example.com/final',
      } satisfies LHModel.ReporterTypes.ReportJSON;
      tracker.registerReportOrigin(navigationReport, SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'));

      const context = new AiAssistance.LighthouseContext.LighthouseContext(navigationReport, tracker);
      const origin = context.getOrigin();

      assert.isFalse(origin.isOpaque());
      assert.isTrue(origin.isSameOriginWith(SDK.SecurityOrigin.SecurityOrigin.create('https://example.com')));
    });

    it('returns the live origin for verified snapshot and timespan reports with matching finalDisplayedUrl', () => {
      const tracker = LHModel.ReportOriginTracker.ReportOriginTracker.instance({forceNew: true});
      for (const gatherMode of ['snapshot', 'timespan'] as const) {
        const report = {
          ...mockReport,
          gatherMode,
          finalDisplayedUrl: 'https://example.com/page',
        } satisfies LHModel.ReporterTypes.ReportJSON;
        tracker.registerReportOrigin(report, SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'));

        const context = new AiAssistance.LighthouseContext.LighthouseContext(report, tracker);
        const origin = context.getOrigin();

        assert.isFalse(origin.isOpaque());
        assert.isTrue(origin.isSameOriginWith(SDK.SecurityOrigin.SecurityOrigin.create('https://example.com')));
      }
    });

    it('returns a unique opaque origin for a forged navigation report (b/575103892)', () => {
      const tracker = LHModel.ReportOriginTracker.ReportOriginTracker.instance({forceNew: true});
      const forgedReport = {
        ...mockReport,
        gatherMode: 'navigation',
        requestedUrl: 'http://attacker.example/',
        mainDocumentUrl: 'https://victim.example/',
        finalUrl: 'https://victim.example/',
        finalDisplayedUrl: 'https://victim.example/',
      } satisfies LHModel.ReporterTypes.ReportJSON;
      tracker.registerReportOrigin(forgedReport, SDK.SecurityOrigin.SecurityOrigin.create('http://attacker.example'));

      const context = new AiAssistance.LighthouseContext.LighthouseContext(forgedReport, tracker);
      const origin1 = context.getOrigin();
      const origin2 = context.getOrigin();

      assert.isTrue(origin1.isOpaque());
      assert.isFalse(origin1.isSameOriginWith(SDK.SecurityOrigin.SecurityOrigin.create('https://victim.example')));
      assert.isFalse(origin1.isSameOriginWith(SDK.SecurityOrigin.SecurityOrigin.create('http://attacker.example')));
      assert.strictEqual(origin1, origin2);
      assert.isTrue(origin1.isSameOriginWith(origin2));
    });

    it('returns a unique opaque origin for forged snapshot and timespan reports', () => {
      const tracker = LHModel.ReportOriginTracker.ReportOriginTracker.instance({forceNew: true});
      for (const gatherMode of ['snapshot', 'timespan'] as const) {
        const forgedReport = {
          ...mockReport,
          gatherMode,
          finalDisplayedUrl: 'https://victim.example/',
        } satisfies LHModel.ReporterTypes.ReportJSON;
        tracker.registerReportOrigin(forgedReport, SDK.SecurityOrigin.SecurityOrigin.create('http://attacker.example'));

        const context = new AiAssistance.LighthouseContext.LighthouseContext(forgedReport, tracker);
        const origin = context.getOrigin();

        assert.isTrue(origin.isOpaque());
        assert.isFalse(origin.isSameOriginWith(SDK.SecurityOrigin.SecurityOrigin.create('https://victim.example')));
      }
    });

    it('returns a unique opaque origin for a navigation report missing requestedUrl', () => {
      const tracker = LHModel.ReportOriginTracker.ReportOriginTracker.instance({forceNew: true});
      const report = {
        ...mockReport,
        gatherMode: 'navigation',
        finalDisplayedUrl: 'https://example.com/',
      } satisfies LHModel.ReporterTypes.ReportJSON;
      tracker.registerReportOrigin(report, SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'));

      const context = new AiAssistance.LighthouseContext.LighthouseContext(report, tracker);
      assert.isTrue(context.getOrigin().isOpaque());
    });

    it('returns a unique opaque origin when finalDisplayedUrl is empty', () => {
      const tracker = LHModel.ReportOriginTracker.ReportOriginTracker.instance({forceNew: true});
      const report = {
        ...mockReport,
        gatherMode: 'snapshot',
        finalDisplayedUrl: '',
      } satisfies LHModel.ReporterTypes.ReportJSON;
      tracker.registerReportOrigin(report, SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'));

      const context = new AiAssistance.LighthouseContext.LighthouseContext(report, tracker);
      assert.isTrue(context.getOrigin().isOpaque());
    });

    it('returns a unique opaque origin when the verified origin is opaque (mid-run redirect)', () => {
      const tracker = LHModel.ReportOriginTracker.ReportOriginTracker.instance({forceNew: true});
      const report = {
        ...mockReport,
        gatherMode: 'navigation',
        requestedUrl: 'https://victim.example/',
        finalDisplayedUrl: 'https://victim.example/',
      } satisfies LHModel.ReporterTypes.ReportJSON;
      tracker.registerReportOrigin(report, SDK.SecurityOrigin.SecurityOrigin.createUniqueOpaque());

      const context = new AiAssistance.LighthouseContext.LighthouseContext(report, tracker);
      const origin = context.getOrigin();

      assert.isTrue(origin.isOpaque());
      assert.isFalse(origin.isSameOriginWith(SDK.SecurityOrigin.SecurityOrigin.create('https://victim.example')));
    });

    it('returns a unique opaque origin for an unregistered live report', () => {
      const tracker = LHModel.ReportOriginTracker.ReportOriginTracker.instance({forceNew: true});
      const unregisteredReport = {
        ...mockReport,
        gatherMode: 'snapshot',
        finalDisplayedUrl: 'https://victim.example/',
      } satisfies LHModel.ReporterTypes.ReportJSON;
      const context = new AiAssistance.LighthouseContext.LighthouseContext(unregisteredReport, tracker);
      const origin = context.getOrigin();

      assert.isTrue(origin.isOpaque());
      assert.isFalse(origin.isSameOriginWith(SDK.SecurityOrigin.SecurityOrigin.create('https://victim.example')));
    });

    it('isolates imported Lighthouse reports into imported-lighthouse:// origins', () => {
      const tracker = LHModel.ReportOriginTracker.ReportOriginTracker.instance({forceNew: true});
      const importedReport = {
        ...mockReport,
        isImported: true,
        finalDisplayedUrl: 'https://victim.example:8443/dashboard',
      } satisfies LHModel.ReporterTypes.ReportJSON;
      const context = new AiAssistance.LighthouseContext.LighthouseContext(importedReport, tracker);
      const origin = context.getOrigin();

      assert.isFalse(origin.isOpaque());
      assert.isTrue(origin.isImported());
      assert.isFalse(origin.isSameOriginWith(SDK.SecurityOrigin.SecurityOrigin.create('https://victim.example:8443')));
      assert.strictEqual(origin.siteId(), 'imported-lighthouse://victim.example:8443');
    });

    it('returns a unique opaque origin for imported Lighthouse reports with invalid or hostless URLs', () => {
      const tracker = LHModel.ReportOriginTracker.ReportOriginTracker.instance({forceNew: true});
      for (const badUrl of ['', 'file:///tmp/report.json', 'about:blank', 'not-a-url']) {
        const importedReport = {
          ...mockReport,
          isImported: true,
          finalDisplayedUrl: badUrl,
        } satisfies LHModel.ReporterTypes.ReportJSON;
        const context = new AiAssistance.LighthouseContext.LighthouseContext(importedReport, tracker);
        const origin1 = context.getOrigin();
        const origin2 = context.getOrigin();

        assert.isTrue(origin1.isOpaque());
        assert.strictEqual(origin1, origin2);
      }
    });

    it('returns a unique opaque origin when optional URL fields are empty strings', () => {
      const tracker = LHModel.ReportOriginTracker.ReportOriginTracker.instance({forceNew: true});
      const cases: Array<Partial<LHModel.ReporterTypes.ReportJSON>> = [
        {requestedUrl: ''},
        {mainDocumentUrl: ''},
        {finalUrl: ''},
      ];
      for (const overrides of cases) {
        const report = {
          ...mockReport,
          gatherMode: 'snapshot',
          finalDisplayedUrl: 'https://example.com/',
          ...overrides,
        } satisfies LHModel.ReporterTypes.ReportJSON;
        tracker.registerReportOrigin(report, SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'));

        const context = new AiAssistance.LighthouseContext.LighthouseContext(report, tracker);
        assert.isTrue(context.getOrigin().isOpaque());
      }
    });

    it('returns a unique opaque origin when a single URL field (mainDocumentUrl or finalUrl) is spoofed cross-origin',
       () => {
         const tracker = LHModel.ReportOriginTracker.ReportOriginTracker.instance({forceNew: true});
         const spoofedMainDoc = {
           ...mockReport,
           gatherMode: 'navigation',
           requestedUrl: 'http://attacker.example/',
           mainDocumentUrl: 'https://victim.example/',
           finalUrl: 'http://attacker.example/',
           finalDisplayedUrl: 'http://attacker.example/',
         } satisfies LHModel.ReporterTypes.ReportJSON;
         tracker.registerReportOrigin(spoofedMainDoc,
                                      SDK.SecurityOrigin.SecurityOrigin.create('http://attacker.example'));
         assert.isTrue(
             new AiAssistance.LighthouseContext.LighthouseContext(spoofedMainDoc, tracker).getOrigin().isOpaque());

         const spoofedFinalUrl = {
           ...mockReport,
           gatherMode: 'navigation',
           requestedUrl: 'http://attacker.example/',
           mainDocumentUrl: 'http://attacker.example/',
           finalUrl: 'https://victim.example/',
           finalDisplayedUrl: 'http://attacker.example/',
         } satisfies LHModel.ReporterTypes.ReportJSON;
         tracker.registerReportOrigin(spoofedFinalUrl,
                                      SDK.SecurityOrigin.SecurityOrigin.create('http://attacker.example'));
         assert.isTrue(
             new AiAssistance.LighthouseContext.LighthouseContext(spoofedFinalUrl, tracker).getOrigin().isOpaque());
       });

    it('returns a unique opaque origin for spoofed imported-lighthouse:, about:blank, or data: URLs', () => {
      const tracker = LHModel.ReportOriginTracker.ReportOriginTracker.instance({forceNew: true});
      for (const spoofedUrl of ['imported-lighthouse://attacker.example/', 'about:blank', 'data:text/html,hi']) {
        const report = {
          ...mockReport,
          gatherMode: 'snapshot',
          finalDisplayedUrl: spoofedUrl,
        } satisfies LHModel.ReporterTypes.ReportJSON;
        tracker.registerReportOrigin(report, SDK.SecurityOrigin.SecurityOrigin.create('http://attacker.example'));

        assert.isTrue(new AiAssistance.LighthouseContext.LighthouseContext(report, tracker).getOrigin().isOpaque());
      }
    });

    it('enforces path-scoped isolation for live file:// reports', () => {
      const tracker = LHModel.ReportOriginTracker.ReportOriginTracker.instance({forceNew: true});
      const sameFileReport = {
        ...mockReport,
        gatherMode: 'snapshot',
        finalDisplayedUrl: 'file:///tmp/page.html',
      } satisfies LHModel.ReporterTypes.ReportJSON;
      tracker.registerReportOrigin(sameFileReport, SDK.SecurityOrigin.SecurityOrigin.create('file:///tmp/page.html'));

      const sameOrigin = new AiAssistance.LighthouseContext.LighthouseContext(sameFileReport, tracker).getOrigin();
      assert.isFalse(sameOrigin.isOpaque());
      assert.isTrue(sameOrigin.isFile());
      assert.isTrue(sameOrigin.isSameOriginWith(SDK.SecurityOrigin.SecurityOrigin.create('file:///tmp/page.html')));

      const crossFileReport = {
        ...mockReport,
        gatherMode: 'snapshot',
        finalDisplayedUrl: 'file:///tmp/victim.html',
      } satisfies LHModel.ReporterTypes.ReportJSON;
      tracker.registerReportOrigin(crossFileReport,
                                   SDK.SecurityOrigin.SecurityOrigin.create('file:///tmp/attacker.html'));

      const crossOrigin = new AiAssistance.LighthouseContext.LighthouseContext(crossFileReport, tracker).getOrigin();
      assert.isTrue(crossOrigin.isOpaque());
    });
  });

  it('should return prompt details correctly', async function() {
    const context = new AiAssistance.LighthouseContext.LighthouseContext(mockReport);

    const promptDetails = await context.getPromptDetails();
    assert.exists(promptDetails);
    snapshotTester.assert(this, promptDetails);
  });

  it('should return user facing details correctly', async function() {
    const context = new AiAssistance.LighthouseContext.LighthouseContext(mockReport);

    const details = await context.getUserFacingDetails();
    assert.exists(details);
    snapshotTester.assert(this, JSON.stringify(details, null, 2));
  });

  it('should return LIGHTHOUSE_REPORT widget in getWidgets', async () => {
    const context = new AiAssistance.LighthouseContext.LighthouseContext(mockReport);

    const widgets = await context.getWidgets();
    assert.deepEqual(widgets, [
      {
        name: 'LIGHTHOUSE_REPORT',
        data: {
          report: mockReport,
        },
      },
    ]);
  });

  it('does not add snapshotReport to the LIGHTHOUSE_REPORT widget for snapshot mode reports', async () => {
    const snapshotReport = {...mockReport, gatherMode: 'snapshot'} satisfies LHModel.ReporterTypes.ReportJSON;
    const context = new AiAssistance.LighthouseContext.LighthouseContext(snapshotReport);

    const widgets = await context.getWidgets();
    assert.deepEqual(widgets, [
      {
        name: 'LIGHTHOUSE_REPORT',
        data: {
          report: snapshotReport,
        },
      },
    ]);
  });

  it('includes only the accessibility audits when the report has multiple categories', async () => {
    const context = new AiAssistance.LighthouseContext.LighthouseContext(multiCategoryReport);

    const details = await context.getPromptDetails();
    assert.exists(details);
    assert.include(details, '- Performance: 90');
    assert.include(details, 'Audits for Accessibility');
    assert.include(details, 'Low contrast');
    assert.notInclude(details, 'Audits for Performance');
    assert.notInclude(details, 'Keep FCP fast.');
  });

  it('returns critical error payload when all category scores are null', async () => {
    const context = new AiAssistance.LighthouseContext.LighthouseContext(failedReport);

    const details = await context.getPromptDetails();
    assert.strictEqual(details, criticalPayload);
  });

  describe('with AI V2 architecture enabled', () => {
    beforeEach(() => {
      updateHostConfig({devToolsAiV2Architecture: {enabled: true}});
    });

    it('returns only the report summary as prompt details', async function() {
      const context = new AiAssistance.LighthouseContext.LighthouseContext(mockReport);

      const promptDetails = await context.getPromptDetails();
      assert.exists(promptDetails);
      snapshotTester.assert(this, promptDetails);
    });

    it('returns the report summary as user facing details', async function() {
      const context = new AiAssistance.LighthouseContext.LighthouseContext(mockReport);

      const details = await context.getUserFacingDetails();
      assert.exists(details);
      snapshotTester.assert(this, JSON.stringify(details, null, 2));
    });

    it('includes every category score and failing audit title but no audit details for multiple categories',
       async () => {
         const context = new AiAssistance.LighthouseContext.LighthouseContext(multiCategoryReport);

         const details = await context.getPromptDetails();
         assert.exists(details);
         assert.include(details, '- Accessibility: 80');
         assert.include(details, '- Performance: 90');
         assert.include(details, '### Accessibility (categoryId: "accessibility")\n- Low contrast: 0');
         assert.include(details, '### Performance (categoryId: "performance")\n- First Contentful Paint: 50');
         assert.notInclude(details, 'Audits for');
         assert.notInclude(details, 'Fix color contrast.');
       });

    it('returns critical error payload when all category scores are null', async () => {
      const context = new AiAssistance.LighthouseContext.LighthouseContext(failedReport);

      const details = await context.getPromptDetails();
      assert.strictEqual(details, criticalPayload);
    });

    it('marks the LIGHTHOUSE_REPORT widget as a snapshot report for snapshot mode reports', async () => {
      const snapshotReport = {...mockReport, gatherMode: 'snapshot'} satisfies LHModel.ReporterTypes.ReportJSON;
      const context = new AiAssistance.LighthouseContext.LighthouseContext(snapshotReport);

      const widgets = await context.getWidgets();
      assert.deepEqual(widgets, [
        {
          name: 'LIGHTHOUSE_REPORT',
          data: {
            report: snapshotReport,
            snapshotReport: true,
          },
        },
      ]);
    });

    it('does not mark the LIGHTHOUSE_REPORT widget as a snapshot report for navigation mode reports', async () => {
      const navigationReport = {...mockReport, gatherMode: 'navigation'} satisfies LHModel.ReporterTypes.ReportJSON;
      const context = new AiAssistance.LighthouseContext.LighthouseContext(navigationReport);

      const widgets = await context.getWidgets();
      assert.deepEqual(widgets, [
        {
          name: 'LIGHTHOUSE_REPORT',
          data: {
            report: navigationReport,
            snapshotReport: false,
          },
        },
      ]);
    });
  });
});

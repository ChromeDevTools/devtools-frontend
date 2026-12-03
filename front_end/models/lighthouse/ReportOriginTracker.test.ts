// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, describe, it} from 'mocha';

import * as SDK from '../../core/sdk/sdk.js';

import * as LighthouseModel from './lighthouse.js';

function createReport(url: string): LighthouseModel.ReporterTypes.ReportJSON {
  return {
    finalDisplayedUrl: url,
  } as unknown as LighthouseModel.ReporterTypes.ReportJSON;
}

describe('ReportOriginTracker', () => {
  afterEach(() => {
    LighthouseModel.ReportOriginTracker.ReportOriginTracker.removeInstance();
  });
  it('returns the registered verified origin for a report', () => {
    const tracker = LighthouseModel.ReportOriginTracker.ReportOriginTracker.instance({forceNew: true});
    const report = createReport('https://example.com/');
    const origin = SDK.SecurityOrigin.SecurityOrigin.create('https://example.com');

    tracker.registerReportOrigin(report, origin);

    assert.strictEqual(tracker.getVerifiedOrigin(report), origin);
  });

  it('returns undefined for an unregistered report', () => {
    const tracker = LighthouseModel.ReportOriginTracker.ReportOriginTracker.instance({forceNew: true});
    const report = createReport('https://example.com/');

    assert.isUndefined(tracker.getVerifiedOrigin(report));
  });

  it('isolates origins between distinct report objects with identical content', () => {
    const tracker = LighthouseModel.ReportOriginTracker.ReportOriginTracker.instance({forceNew: true});
    const registeredReport = createReport('https://example.com/');
    const clonedReport = createReport('https://example.com/');
    const origin = SDK.SecurityOrigin.SecurityOrigin.create('https://example.com');

    tracker.registerReportOrigin(registeredReport, origin);

    assert.strictEqual(tracker.getVerifiedOrigin(registeredReport), origin);
    assert.isUndefined(tracker.getVerifiedOrigin(clonedReport));
  });

  it('isolates state when creating a new singleton instance with forceNew', () => {
    const tracker1 = LighthouseModel.ReportOriginTracker.ReportOriginTracker.instance({forceNew: true});
    const report = createReport('https://example.com/');
    const origin = SDK.SecurityOrigin.SecurityOrigin.create('https://example.com');
    tracker1.registerReportOrigin(report, origin);

    const tracker2 = LighthouseModel.ReportOriginTracker.ReportOriginTracker.instance({forceNew: true});

    assert.notStrictEqual(tracker1, tracker2);
    assert.strictEqual(tracker1.getVerifiedOrigin(report), origin);
    assert.isUndefined(tracker2.getVerifiedOrigin(report));
  });

  it('resets the singleton when removeInstance is called', () => {
    const tracker1 = LighthouseModel.ReportOriginTracker.ReportOriginTracker.instance();
    const report = createReport('https://example.com/');
    tracker1.registerReportOrigin(report, SDK.SecurityOrigin.SecurityOrigin.create('https://example.com'));

    LighthouseModel.ReportOriginTracker.ReportOriginTracker.removeInstance();
    const tracker2 = LighthouseModel.ReportOriginTracker.ReportOriginTracker.instance();

    assert.notStrictEqual(tracker1, tracker2);
    assert.isUndefined(tracker2.getVerifiedOrigin(report));
  });
});

// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import type * as SDK from '../../core/sdk/sdk.js';

import type {ReportJSON} from './LighthouseReporterTypes.js';

let instance: ReportOriginTracker|null = null;

/**
 * Tracks browser-verified security origins for Lighthouse reports generated
 * live in the current DevTools session.
 *
 * URLs embedded inside a Lighthouse report JSON (`finalUrl`, `finalDisplayedUrl`)
 * are derived from renderer-emitted CDP events and imported JSON files are
 * untrusted. Storing the browser-authoritative origin in an in-memory WeakMap
 * ensures neither a compromised renderer nor an imported file can forge
 * provenance.
 */
export class ReportOriginTracker {
  readonly #verifiedOrigins = new WeakMap<ReportJSON, SDK.SecurityOrigin.SecurityOrigin>();

  static instance(opts: {forceNew?: boolean} = {forceNew: false}): ReportOriginTracker {
    if (!instance || opts.forceNew) {
      instance = new ReportOriginTracker();
    }
    return instance;
  }

  static removeInstance(): void {
    instance = null;
  }

  registerReportOrigin(report: ReportJSON, origin: SDK.SecurityOrigin.SecurityOrigin): void {
    this.#verifiedOrigins.set(report, origin);
  }

  getVerifiedOrigin(report: ReportJSON): SDK.SecurityOrigin.SecurityOrigin|undefined {
    return this.#verifiedOrigins.get(report);
  }
}

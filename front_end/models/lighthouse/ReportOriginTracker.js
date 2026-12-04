// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
let instance = null;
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
    #verifiedOrigins = new WeakMap();
    static instance(opts = { forceNew: false }) {
        if (!instance || opts.forceNew) {
            instance = new ReportOriginTracker();
        }
        return instance;
    }
    static removeInstance() {
        instance = null;
    }
    registerReportOrigin(report, origin) {
        this.#verifiedOrigins.set(report, origin);
    }
    getVerifiedOrigin(report) {
        return this.#verifiedOrigins.get(report);
    }
}
//# sourceMappingURL=ReportOriginTracker.js.map
import type * as SDK from '../../core/sdk/sdk.js';
import type { ReportJSON } from './LighthouseReporterTypes.js';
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
export declare class ReportOriginTracker {
    #private;
    static instance(opts?: {
        forceNew?: boolean;
    }): ReportOriginTracker;
    static removeInstance(): void;
    registerReportOrigin(report: ReportJSON, origin: SDK.SecurityOrigin.SecurityOrigin): void;
    getVerifiedOrigin(report: ReportJSON): SDK.SecurityOrigin.SecurityOrigin | undefined;
}

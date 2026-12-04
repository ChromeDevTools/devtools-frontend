import * as SDK from '../../../core/sdk/sdk.js';
import * as LHModel from '../../lighthouse/lighthouse.js';
import { type AiWidget, type ContextDetail, ConversationContext } from '../agents/AiAgent.js';
export declare class LighthouseContext extends ConversationContext<LHModel.ReporterTypes.ReportJSON> {
    #private;
    readonly jslogContext: 'ai-context-accessibility';
    constructor(report: LHModel.ReporterTypes.ReportJSON, reportOriginTracker?: LHModel.ReportOriginTracker.ReportOriginTracker);
    /**
     * Returns the security origin of the audited page from the Lighthouse report.
     *
     * - Imported reports (`isImported: true`) isolate to `imported-lighthouse://${authority}`
     *   (or a unique opaque origin when the URL is missing, invalid, or hostless).
     * - Live reports require a browser-authoritative verified origin registered in
     *   `ReportOriginTracker`, and every defined report URL field (`requestedUrl`,
     *   `mainDocumentUrl`, `finalUrl`, `finalDisplayedUrl`) must resolve to a non-opaque
     *   origin matching that verified origin (`requestedUrl` is additionally required in
     *   `navigation` mode). Any missing provenance or mismatch fails closed with a cached
     *   unique opaque origin.
     *
     * @returns The security origin of the audited page.
     */
    getOrigin(): SDK.SecurityOrigin.SecurityOrigin;
    getItem(): LHModel.ReporterTypes.ReportJSON;
    getTitle(): string;
    getPromptDetails(): Promise<string | null>;
    getUserFacingDetails(): Promise<[ContextDetail, ...ContextDetail[]] | null>;
    getWidgets(): Promise<AiWidget[]>;
}

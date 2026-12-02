import * as SDK from '../../../core/sdk/sdk.js';
import type * as LHModel from '../../lighthouse/lighthouse.js';
import { type AiWidget, type ContextDetail, ConversationContext } from '../agents/AiAgent.js';
export declare class LighthouseContext extends ConversationContext<LHModel.ReporterTypes.ReportJSON> {
    #private;
    readonly jslogContext: 'ai-context-accessibility';
    constructor(report: LHModel.ReporterTypes.ReportJSON);
    /**
     * Returns the security origin of the audited page from the Lighthouse report.
     *
     * - Imported reports (`isImported: true`) isolate to `imported-lighthouse://${authority}`
     *   (or a unique opaque origin when the URL is missing, invalid, or hostless).
     * - Live reports derive the origin from the report URL (`finalUrl` or `finalDisplayedUrl`).
     *   If the report does not contain a valid URL, returns a cached unique opaque origin.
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

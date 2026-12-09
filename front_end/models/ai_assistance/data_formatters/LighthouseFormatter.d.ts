import type * as LHModel from '../../lighthouse/lighthouse.js';
/**
 * A formatter that takes a raw Lighthouse report JSON and creates a markdown
 * summary for an AI Agent.
 */
export declare class LighthouseFormatter {
    #private;
    /**
     * Returns an overall summary and high-level overview of the Lighthouse report
     * for the initial conversation context payload.
     *
     * Includes:
     * - Report metadata (URL, fetch time, Lighthouse version, and gather mode when present).
     * - Category scores (0-100 percentage, "n/a", or "<passed>/<total> audits passed" for
     *   fraction-scored modes and categories).
     * - A per-category overview of non-hidden failing audits (score < 90), errored audits
     *   (with their error messages), and informative audits that carry details, without
     *   full descriptions or details tables so the prompt stays compact. Each category
     *   heading includes its category ID so the agent can request full details via
     *   `getLighthouseAudits`.
     */
    summary(report: LHModel.ReporterTypes.ReportJSON): string;
    /**
     * Formats non-hidden failing, errored, and detail-bearing informative audits in a
     * category, capping large tables, sub-item lists, and network-tree branches.
     */
    audits(report: LHModel.ReporterTypes.ReportJSON, categoryOrId: LHModel.RunTypes.CategoryId | LHModel.ReporterTypes.CategoryJSON): string;
}

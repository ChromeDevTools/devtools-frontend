import type * as LighthouseModel from '../../models/lighthouse/lighthouse.js';
import { type LitTemplate } from '../../ui/lit/lit.js';
export interface ReportSelectorItemInput {
    id: number;
    label: string;
}
export interface ReportSelectorInput {
    /**
     * The reports, newest first.
     */
    items: ReportSelectorItemInput[];
    /**
     * The id of the selected report, or `null` if "(new report)" is selected.
     */
    selectedId: number | null;
    onSelect: (id: number | null) => void;
}
/**
 * Renders the report `<select>` of the Lighthouse panel toolbar. The reports
 * come first, followed by the "(new report)" item.
 */
export declare function renderReportSelector(input: ReportSelectorInput): LitTemplate;
/**
 * Keeps the list of Lighthouse reports and the selected report. The Lighthouse
 * panel renders it with `renderReportSelector()`.
 */
export declare class ReportSelector {
    #private;
    constructor(renderNewLighthouseView: () => void);
    hasItems(): boolean;
    /**
     * Returns the reports, newest first.
     */
    items(): readonly Item[];
    /**
     * Returns the selected report, or `null` if "(new report)" is selected.
     */
    selectedItem(): Item | null;
    /**
     * Selects the report with the given id, or "(new report)" if `id` is `null`,
     * and shows it.
     */
    select(id: number | null): void;
    prepend(item: Item): void;
    clearAll(): void;
    selectNewReport(): void;
    selectReport(report: LighthouseModel.ReporterTypes.ReportJSON): void;
}
export declare class Item {
    #private;
    readonly id: number;
    readonly label: string;
    readonly report: LighthouseModel.ReporterTypes.ReportJSON;
    constructor(lighthouseResult: LighthouseModel.ReporterTypes.ReportJSON, renderReport: () => void, showLandingCallback: () => void);
    select(): void;
    delete(): void;
}

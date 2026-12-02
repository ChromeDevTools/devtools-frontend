import type * as LighthouseModel from '../../models/lighthouse/lighthouse.js';
import * as UI from '../../ui/legacy/legacy.js';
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
export type View = (input: ReportSelectorInput, output: undefined, target: HTMLElement) => void;
export declare const REPORT_SELECTOR_TOOLBAR_VIEW: View;
export declare class ReportSelector {
    #private;
    constructor(renderNewLighthouseView: () => void, view?: View);
    hasItems(): boolean;
    comboBox(): UI.Toolbar.ToolbarItem;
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

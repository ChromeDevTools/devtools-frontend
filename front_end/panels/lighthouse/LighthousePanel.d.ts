import '../../ui/legacy/legacy.js';
import * as Common from '../../core/common/common.js';
import * as LighthouseModel from '../../models/lighthouse/lighthouse.js';
import * as UI from '../../ui/legacy/legacy.js';
import { Events, LighthouseController } from './LighthouseController.js';
import { ProtocolService } from './LighthouseProtocolService.js';
export declare class ActiveLighthouseReport {
    report: LighthouseModel.ReporterTypes.ReportJSON;
    constructor(report: LighthouseModel.ReporterTypes.ReportJSON);
}
export declare class LighthousePanel extends UI.Panel.Panel {
    #private;
    private readonly controller;
    private readonly startView;
    private readonly statusView;
    private readonly timespanView;
    private warningText;
    private unauditableExplanation;
    private readonly cachedRenderedReports;
    private readonly auditResultsElement;
    private readonly reportSelector;
    private constructor();
    wasShown(): void;
    willHide(): void;
    static instance(opts?: {
        forceNew: boolean;
        protocolService: ProtocolService;
        controller: LighthouseController;
    }): LighthousePanel;
    /**
     * Used downstream in Lighthouse's CI (pptr-run-devtools.js, see
     * https://github.com/GoogleChrome/lighthouse/blob/main/.github/workflows/devtools.yml)
     * to pass a custom Lighthouse config to the worker. Must not be deleted.
     */
    setConfigForTesting(config: object): void;
    static getEvents(): typeof Events;
    handleTimespanStart(): Promise<void>;
    handleTimespanEnd(): Promise<void>;
    handleCompleteRun(overrides?: LighthouseModel.RunTypes.RunOverrides): Promise<LighthouseModel.RunTypes.RunResult>;
    handleRunCancel(): Promise<void>;
    private handleError;
    private refreshWarningsUI;
    private refreshStartAuditUI;
    private refreshStatusUI;
    private clearAll;
    performUpdate(): void;
    private renderStartView;
    private renderStatusView;
    private beforePrint;
    private afterPrint;
    private renderReport;
    private buildReportUI;
    private handleDrop;
    private loadedFromFile;
    elementsToRestoreScrollPositionsFor(): Element[];
    private onKeyDown;
    selectReport(report: LighthouseModel.ReporterTypes.ReportJSON): void;
    static executeLighthouseRecording(overrides?: LighthouseModel.RunTypes.RunOverrides, options?: {
        signal?: AbortSignal;
    }): Promise<LighthouseModel.RunTypes.RunResult>;
}
export declare class ReportRevealer implements Common.Revealer.Revealer<ActiveLighthouseReport> {
    reveal(report: ActiveLighthouseReport): Promise<void>;
}

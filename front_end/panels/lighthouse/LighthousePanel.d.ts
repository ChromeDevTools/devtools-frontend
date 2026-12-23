import '../../ui/legacy/legacy.js';
import * as Common from '../../core/common/common.js';
import * as LighthouseModel from '../../models/lighthouse/lighthouse.js';
import * as UI from '../../ui/legacy/legacy.js';
import { Events, LighthouseController } from './LighthouseController.js';
import { ProtocolService } from './LighthouseProtocolService.js';
import { type ReportSelectorInput } from './LighthouseReportSelector.js';
import { type ToolbarCheckboxInput, type ToolbarDropdownInput } from './LighthouseStartView.js';
export declare const enum ContentView {
    /**
     * The start view, with the settings pane above it if the user enabled it.
     */
    START = "start",
    /**
     * The selected Lighthouse report.
     */
    REPORT = "report"
}
export interface ViewInput {
    contentView: ContentView;
    inProgress: boolean;
    reports: ReportSelectorInput;
    report: LighthouseModel.ReporterTypes.ReportJSON | null;
    artifacts?: LighthouseModel.ReporterTypes.RunnerResultArtifacts;
    showSettingsPane: boolean;
    settingsCheckboxes: ToolbarCheckboxInput[];
    settingsDropdowns: ToolbarDropdownInput[];
    mode: string;
    startButtonEnabled: boolean;
    unauditableExplanation: string | null;
    warningText: string | null;
    onStart: () => void;
    onNewReport: () => void;
    onClearAll: () => void;
    onShowSettingsPaneChanged: (show: boolean) => void;
    onBeforePrint: () => void;
    onAfterPrint: () => void;
    onDrop: (dataTransfer: DataTransfer) => void;
}
export interface ViewOutput {
    focusReportUrl?: () => void;
}
export type View = (input: ViewInput, output: ViewOutput, target: HTMLElement) => void;
export declare const DEFAULT_VIEW: View;
export declare class LighthousePanel extends UI.Panel.Panel {
    #private;
    private readonly controller;
    private readonly statusView;
    private readonly timespanView;
    private readonly reportSelector;
    constructor(controller: LighthouseController, view?: View);
    static instance(opts?: {
        forceNew: boolean;
        protocolService: ProtocolService;
        controller: LighthouseController;
        view?: View;
    }): LighthousePanel;
    /**
     * Used downstream in Lighthouse's CI (pptr-run-devtools.js, see
     * https://github.com/GoogleChrome/lighthouse/blob/main/.github/workflows/devtools.yml)
     * to pass a custom Lighthouse config to the worker. Must not be deleted.
     */
    setConfigForTesting(config: object): void;
    static getEvents(): typeof Events;
    wasShown(): void;
    willHide(): void;
    performUpdate(): void;
    handleTimespanStart(): Promise<void>;
    handleTimespanEnd(): Promise<void>;
    handleCompleteRun(overrides?: LighthouseModel.RunTypes.RunOverrides): Promise<LighthouseModel.RunTypes.RunResult>;
    handleRunCancel(): Promise<void>;
    private handleError;
    private refreshWarningsUI;
    private refreshStartAuditUI;
    private refreshStatusUI;
    private clearAll;
    private renderStartView;
    private renderStatusView;
    private renderReport;
    private buildReportUI;
    private handleDrop;
    private loadedFromFile;
    elementsToRestoreScrollPositionsFor(): Element[];
    selectReport(report: LighthouseModel.ReporterTypes.ReportJSON): void;
    static executeLighthouseRecording(overrides?: LighthouseModel.RunTypes.RunOverrides, options?: {
        signal?: AbortSignal;
    }): Promise<LighthouseModel.RunTypes.RunResult>;
}
export declare class ReportRevealer implements Common.Revealer.Revealer<LighthouseModel.ReporterTypes.ActiveLighthouseReport> {
    reveal(report: LighthouseModel.ReporterTypes.ActiveLighthouseReport): Promise<void>;
}

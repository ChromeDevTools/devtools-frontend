import '../../../ui/kit/kit.js';
import '../../../ui/components/tooltips/tooltips.js';
import '../../../ui/components/buttons/buttons.js';
import * as Common from '../../../core/common/common.js';
import * as Dialogs from '../../../ui/components/dialogs/dialogs.js';
import * as UI from '../../../ui/legacy/legacy.js';
export interface ExportTraceConfig {
    includeResourceContent: boolean;
    includeSourceMaps: boolean;
    addModifications: boolean;
    shouldCompress: boolean;
}
export interface ExportTraceSettings {
    includeAnnotations: Common.Settings.Setting<boolean>;
    includeResourceContent: Common.Settings.Setting<boolean>;
    includeSourceMaps: Common.Settings.Setting<boolean>;
    shouldCompress: Common.Settings.Setting<boolean>;
}
export declare function getExportTraceSettings(settings?: Common.Settings.Settings): ExportTraceSettings;
export declare function getCurrentExportTraceConfig(settings?: Common.Settings.Settings): ExportTraceConfig;
export interface ExportTraceOptionsState {
    dialogState: Dialogs.Dialog.DialogState;
    includeAnnotations: boolean;
    includeResourceContent: boolean;
    includeSourceMaps: boolean;
    shouldCompress: boolean;
}
export type CheckboxId = 'annotations' | 'resource-content' | 'script-source-maps' | 'compress-with-gzip';
export interface ViewInput {
    buttonEnabled: boolean;
    dialogState: Dialogs.Dialog.DialogState;
    includeAnnotations: boolean;
    includeResourceContent: boolean;
    includeSourceMaps: boolean;
    shouldCompress: boolean;
    annotationsExist: boolean;
    onButtonDialogClick: () => void;
    onOptionChange: (option: CheckboxId, checked: boolean) => void;
    onExportClick: () => void;
}
export type View = (input: ViewInput, output: undefined, target: HTMLElement) => void;
export declare const DEFAULT_VIEW: View;
export declare class ExportTraceOptions extends UI.Widget.Widget {
    #private;
    onExport?: (config: ExportTraceConfig) => Promise<void>;
    constructor(element?: HTMLElement, view?: View);
    wasShown(): void;
    get buttonEnabled(): boolean;
    set buttonEnabled(buttonEnabled: boolean);
    get annotationsExist(): boolean;
    set annotationsExist(annotationsExist: boolean);
    get state(): Readonly<ExportTraceOptionsState>;
    performUpdate(): void;
}

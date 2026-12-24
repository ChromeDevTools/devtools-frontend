import '../../../../ui/kit/kit.js';
import '../../../../ui/components/tooltips/tooltips.js';
import '../../../../ui/components/spinners/spinners.js';
import * as AiAssistanceModels from '../../../../models/ai_assistance/ai_assistance.js';
import * as UI from '../../../../ui/legacy/legacy.js';
export declare const enum AIButtonState {
    ENABLED = "enabled",
    DISABLED = "disabled",
    HIDDEN = "hidden",
    GENERATION_FAILED = "generation_failed",
    GENERATING_LABEL = "generating_label"
}
/**
 * The size of the visible part of the entry that the label belongs to. The
 * `EntryLabelOverlay` draws a box of this size around the entry.
 */
export interface EntryHighlight {
    width: number;
    height: number;
    /**
     * Whether the entry is cut off at the top, bottom or right edge of the
     * chart. The box does not draw the border on the edges that are cut off.
     */
    cutOffTop: boolean;
    cutOffBottom: boolean;
    cutOffRight: boolean;
}
export interface ViewInput {
    inputText: string;
    label: string;
    isLabelEditable: boolean;
    inAIConsentDialogFlow: boolean;
    shouldDrawBelowEntry: boolean;
    entryHighlight: EntryHighlight | null;
    connectorColor: string;
    aiButtonState: AIButtonState;
    noLogging: boolean;
    isOffline: boolean;
    tooltipId: string;
    onStartEditing: () => void;
    onLabelInput: (text: string) => void;
    onLabelPaste: (text: string) => void;
    onEditComplete: () => void;
    onFocusOut: () => void;
    onDelete: () => void;
    onAIButtonClick: () => void;
    onLearnMoreClick: () => void;
}
export interface ViewOutput {
    placeCursorAtInputEnd: () => void;
    logInputChange: () => void;
    inputFieldHeight: () => number | null;
}
export type View = (input: ViewInput, output: ViewOutput, target: HTMLElement | DocumentFragment) => void;
export declare const DEFAULT_VIEW: View;
export declare class EntryLabelOverlay extends UI.Widget.Widget {
    #private;
    static readonly LABEL_AND_CONNECTOR_SHIFT_LENGTH: number;
    static readonly LABEL_CONNECTOR_HEIGHT: number;
    static readonly MAX_LABEL_LENGTH: number;
    onLabelChange: (label: string) => void;
    onRemove: () => void;
    onConsentDialogVisibilityChange: (isVisible: boolean) => void;
    constructor(element?: HTMLElement, view?: View);
    wasShown(): void;
    /**
     * So we can provide a mocked agent in tests. Do not call this method outside of a test!
     */
    overridePerformanceAnnotationsForTest(performanceAnnotations: AiAssistanceModels.PerformanceAnnotations.PerformanceAnnotations): void;
    set label(label: string);
    set shouldDrawBelowEntry(shouldDrawBelowEntry: boolean);
    get isLabelEditable(): boolean;
    /**
     * Returns the rendered height of the label input, or `null` if it has not
     * been rendered yet. `Overlays` uses this to position the overlay.
     */
    inputFieldHeight(): number | null;
    /**
     * Sets the size of the visible part of the entry. `Overlays` sets this
     * every time it positions the overlay.
     */
    set entryHighlight(entryHighlight: EntryHighlight | null);
    setLabelEditabilityAndRemoveEmptyLabel(editable: boolean): void;
    set callTree(callTree: AiAssistanceModels.AICallTree.AICallTree | null);
    performUpdate(): void;
}

import '../../../../ui/kit/kit.js';
import '../../../../ui/components/tooltips/tooltips.js';
import '../../../../ui/components/spinners/spinners.js';
import * as AiAssistanceModels from '../../../../models/ai_assistance/ai_assistance.js';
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
export declare class EntryLabelRemoveEvent extends Event {
    static readonly eventName = "entrylabelremoveevent";
    constructor();
}
export declare class EntryLabelChangeEvent extends Event {
    newLabel: string;
    static readonly eventName = "entrylabelchangeevent";
    constructor(newLabel: string);
}
export declare class LabelAnnotationsConsentDialogVisibilityChange extends Event {
    isVisible: boolean;
    static readonly eventName = "labelannotationsconsentdialogvisiblitychange";
    constructor(isVisible: boolean);
}
export declare class EntryLabelOverlay extends HTMLElement {
    #private;
    static readonly LABEL_AND_CONNECTOR_SHIFT_LENGTH: number;
    static readonly LABEL_CONNECTOR_HEIGHT: number;
    static readonly MAX_LABEL_LENGTH: number;
    constructor(label: string, shouldDrawBelowEntry?: boolean);
    /**
     * So we can provide a mocked agent in tests. Do not call this method outside of a test!
     */
    overridePerformanceAnnotationsForTest(performanceAnnotations: AiAssistanceModels.PerformanceAnnotations.PerformanceAnnotations): void;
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
}
declare global {
    interface HTMLElementTagNameMap {
        'devtools-entry-label-overlay': EntryLabelOverlay;
    }
}

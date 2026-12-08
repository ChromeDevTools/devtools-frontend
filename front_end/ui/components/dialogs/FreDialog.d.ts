import type * as Platform from '../../../core/platform/platform.js';
import * as Lit from '../../lit/lit.js';
export interface FreDialogOptions {
    header: {
        iconName: string;
        text: Platform.UIString.LocalizedString;
    };
    reminderItems: Array<{
        iconName: string;
        content: Platform.UIString.LocalizedString | Lit.LitTemplate;
    }>;
    onLearnMoreClick: () => void;
    ariaLabel?: string;
    learnMoreButtonText?: string;
    learnMoreButtonAriaLabel?: string;
    jslogContext?: string;
    closeOnLearnMore?: boolean;
}
export declare class FreDialog {
    /**
     * Shows a modal feature-reminder dialog and returns whether the user confirmed.
     * Resolves `true` when the primary confirm button is clicked, and `false` on
     * cancel, Escape, outside click, or unexpected hide.
     *
     * - `closeOnLearnMore`: When `true`, resolves `false` and hides the dialog
     *   synchronously before invoking `onLearnMoreClick`.
     */
    static show({ header, reminderItems, onLearnMoreClick, ariaLabel, learnMoreButtonText, learnMoreButtonAriaLabel, jslogContext, closeOnLearnMore, }: FreDialogOptions): Promise<boolean>;
    private constructor();
}

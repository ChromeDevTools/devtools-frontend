import '../../ui/components/spinners/spinners.js';
import '../../ui/components/tooltips/tooltips.js';
import '../../ui/kit/kit.js';
import * as Host from '../../core/host/host.js';
import * as TextEditor from '../../ui/components/text_editor/text_editor.js';
import * as UI from '../../ui/legacy/legacy.js';
export interface AiCodeCompletionSummaryToolbarProps {
    citationsTooltipId: string;
    disclaimerTooltipId?: string;
    spinnerTooltipId?: string;
    hasTopBorder?: boolean;
    disclaimerTextVariant?: TextEditor.AiCodeCompletionDisclaimer.DisclaimerTextVariant;
}
export interface ViewInput {
    disclaimerTooltipId?: string;
    spinnerTooltipId?: string;
    citations?: Set<string>;
    citationsTooltipId: string;
    loading: boolean;
    hasTopBorder: boolean;
    aidaAvailability?: Host.AidaClient.AidaAccessPreconditions;
    disclaimerTextVariant?: TextEditor.AiCodeCompletionDisclaimer.DisclaimerTextVariant;
}
export type View = (input: ViewInput, output: undefined, target: HTMLElement) => void;
export declare const DEFAULT_SUMMARY_TOOLBAR_VIEW: View;
export declare class AiCodeCompletionSummaryToolbar extends UI.Widget.Widget {
    #private;
    constructor(propsOrElement?: AiCodeCompletionSummaryToolbarProps | HTMLElement, view?: View);
    set disclaimerTooltipId(value: string | undefined);
    set spinnerTooltipId(value: string | undefined);
    set citationsTooltipId(value: string);
    set hasTopBorder(value: boolean);
    set disclaimerTextVariant(value: TextEditor.AiCodeCompletionDisclaimer.DisclaimerTextVariant | undefined);
    set loading(loading: boolean);
    set citations(citations: ReadonlySet<string>);
    setLoading(loading: boolean): void;
    updateCitations(citations: string[]): void;
    clearCitations(): void;
    performUpdate(): void;
    wasShown(): void;
    willHide(): void;
}

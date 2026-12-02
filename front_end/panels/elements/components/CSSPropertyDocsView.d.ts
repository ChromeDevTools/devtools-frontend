import '../../../ui/kit/kit.js';
import * as UI from '../../../ui/legacy/legacy.js';
export declare const enum BaselineStatus {
    LIMITED = "false",
    LOW = "low",
    HIGH = "high"
}
/**
 * An object containing Baseline (https://web.dev/baseline,
 * https://web-platform-dx.github.io/web-features/) information about the feature's browser
 * compatibility.
 */
interface Baseline {
    /**
     * The Baseline status of the feature:
     * - `"false"` — limited availability across major browsers
     * - `"low"` — newly available across major browsers
     * - `"high"` — widely available across major browsers
     */
    status: BaselineStatus;
    /**
     * A date in the format `YYYY-MM-DD` representing when the feature became newly available,
     * or `undefined` if it hasn't yet reached that status.
     */
    baseline_low_date?: string;
    /**
     * A date in the format `YYYY-MM-DD` representing when the feature became widely available,
     * or `undefined` if it hasn't yet reached that status.
     *
     * The widely available date is always 30 months after the newly available date.
     */
    baseline_high_date?: string;
}
export interface CSSProperty {
    name: string;
    description?: string;
    baseline?: Baseline;
    browsers?: string[];
    references?: Array<{
        name: string;
        url: string;
    }>;
}
export interface ViewInput {
    cssProperty: CSSProperty;
    onDontShowChanged: (showDocumentation: boolean) => void;
}
export type View = (input: ViewInput, output: undefined, target: HTMLElement) => void;
export declare const DEFAULT_VIEW: View;
export declare class CSSPropertyDocsView extends UI.Widget.Widget {
    #private;
    constructor(element?: HTMLElement, view?: View);
    get cssProperty(): CSSProperty | undefined;
    set cssProperty(cssProperty: CSSProperty | undefined);
    wasShown(): void;
    performUpdate(): void;
}
export {};

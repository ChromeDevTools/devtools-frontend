import * as Lit from '../../../ui/lit/lit.js';
export interface LinkSwatchInput {
    text: string;
    isDefined: boolean;
    title?: string;
    tooltipId?: string;
    jslogContext?: string;
    classes?: string;
    onLinkActivate: (linkText: string) => void;
    onMouseEnter?: () => void;
    onMouseLeave?: () => void;
}
export declare function renderLinkSwatch(input: LinkSwatchInput): Lit.TemplateResult;

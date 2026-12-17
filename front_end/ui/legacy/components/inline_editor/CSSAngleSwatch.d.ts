import * as Lit from '../../../lit/lit.js';
import { type Angle } from './CSSAngleUtils.js';
export interface CSSAngleSwatchOptions {
    onClick?: (event: MouseEvent) => void;
    onMousedown?: (event: MouseEvent) => void;
    onDblclick?: (event: MouseEvent) => void;
}
export declare function renderCSSAngleSwatch(angle: Angle, options?: CSSAngleSwatchOptions): Lit.TemplateResult;

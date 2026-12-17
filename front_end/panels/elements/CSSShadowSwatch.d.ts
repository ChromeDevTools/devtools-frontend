import '../../ui/kit/kit.js';
import type * as Lit from '../../ui/lit/lit.js';
export interface CSSShadowSwatchOptions {
    onClick: (event: MouseEvent) => void;
    onKeydown: (event: KeyboardEvent) => void;
    onMousedown: (event: MouseEvent) => void;
}
export declare function renderCSSShadowSwatch(options: CSSShadowSwatchOptions): Lit.TemplateResult;

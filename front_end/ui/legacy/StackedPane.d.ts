import type * as Lit from '../../ui/lit/lit.js';
import { ExpandableSection } from '../kit/kit.js';
import type { View } from './View.js';
import { type AnyWidget, VBox } from './Widget.js';
type CreateToolbarFn = (toolbarItems: Lit.LitTemplate) => Element | null;
type SetWidgetForViewFn = (view: View, widget: AnyWidget) => void;
export declare class StackedPane extends VBox {
    #private;
    private readonly createToolbar;
    private readonly setWidgetForView;
    private readonly onViewVisibilityChanged?;
    readonly expandableContainers: Map<string, ExpandableSection>;
    constructor(createToolbar: CreateToolbarFn, setWidgetForView: SetWidgetForViewFn, onViewVisibilityChanged?: ((viewId: string, isExpanded: boolean) => void) | undefined);
    appendView(view: View, insertBefore?: View | null): void;
    wasShown(): void;
    willHide(): void;
    removeView(view: View): void;
    expandView(view: View): Promise<void>;
    isViewExpanded(viewId: string): boolean;
    getContainerForView(view: View): ExpandableSection | undefined;
}
export {};

import * as Bindings from '../../models/bindings/bindings.js';
import type * as Workspace from '../../models/workspace/workspace.js';
import * as Components from '../../ui/legacy/components/utils/utils.js';
import * as UI from '../../ui/legacy/legacy.js';
export interface ViewInput {
    error: Bindings.SymbolizedError.SymbolizedError;
    ignoreListManager?: Workspace.IgnoreListManager.IgnoreListManager;
    initiatorId?: Components.Linkifier.OpenInNewTabInitiatorIdOrProvider;
}
declare const DEFAULT_VIEW: (input: ViewInput, _output: undefined, target: HTMLElement) => void;
export declare class SymbolizedErrorWidget extends UI.Widget.Widget {
    #private;
    constructor(element?: HTMLElement, view?: typeof DEFAULT_VIEW);
    get linkElements(): readonly HTMLElement[];
    set ignoreListManager(ignoreListManager: Workspace.IgnoreListManager.IgnoreListManager);
    get ignoreListManager(): Workspace.IgnoreListManager.IgnoreListManager | undefined;
    set initiatorId(initiatorId: Components.Linkifier.OpenInNewTabInitiatorIdOrProvider | undefined);
    get initiatorId(): Components.Linkifier.OpenInNewTabInitiatorIdOrProvider | undefined;
    set error(error: Bindings.SymbolizedError.SymbolizedError);
    get error(): Bindings.SymbolizedError.SymbolizedError | undefined;
    wasShown(): void;
    willHide(): void;
    performUpdate(): void;
}
export {};

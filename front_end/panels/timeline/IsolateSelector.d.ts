import * as Common from '../../core/common/common.js';
import * as SDK from '../../core/sdk/sdk.js';
export interface IsolateOption {
    id: string;
    title: string;
}
export declare const enum Events {
    CHANGED = "Changed"
}
export interface EventTypes {
    [Events.CHANGED]: void;
}
/**
 * Tracks the JavaScript VM isolates that can be profiled and which of them is
 * selected. The Performance panel renders the options as a `<select>` and
 * re-renders whenever `Events.CHANGED` fires.
 */
export declare class IsolateSelector extends Common.ObjectWrapper.ObjectWrapper<EventTypes> implements SDK.IsolateManager.Observer {
    #private;
    constructor(targetManager: SDK.TargetManager.TargetManager, isolateManager: SDK.IsolateManager.IsolateManager);
    get title(): string;
    options(): IsolateOption[];
    selectedId(): string | null;
    select(id: string): void;
    isolateAdded(isolate: SDK.IsolateManager.Isolate): void;
    isolateRemoved(isolate: SDK.IsolateManager.Isolate): void;
    isolateChanged(isolate: SDK.IsolateManager.Isolate): void;
    targetChanged(event: Common.EventTarget.EventTargetEvent<SDK.Target.Target>): void;
}

import '../../ui/legacy/legacy.js';
import '../../ui/legacy/components/data_grid/data_grid.js';
import * as Platform from '../../core/platform/platform.js';
import * as Protocol from '../../generated/protocol.js';
import * as UI from '../../ui/legacy/legacy.js';
import { type BackgroundServiceModel } from './BackgroundServiceModel.js';
export interface ViewInput {
    serviceName: Protocol.BackgroundService.ServiceName;
    isRecording: boolean;
    selectedEvent: EventData | null;
    events: EventData[];
    onClear: () => void;
    onSave: () => void;
    toggleRecording: () => void;
    onSelectEvent: (event: EventData) => void;
    onOriginCheckboxChanged: (checked: boolean) => void;
    onStorageKeyCheckboxChanged: (checked: boolean) => void;
    isOriginCheckboxChecked: boolean;
    isStorageKeyCheckboxChecked: boolean;
    createLearnMoreLink: () => Platform.DevToolsPath.UrlString;
}
type View = (input: ViewInput, output: undefined, target: HTMLElement) => void;
export declare const DEFAULT_VIEW: (input: ViewInput, output: undefined, target: HTMLElement) => void;
export declare class BackgroundServiceView extends UI.Widget.Widget {
    #private;
    static getUIString(serviceName: string): string;
    constructor(element?: HTMLElement, view?: View);
    get serviceName(): Protocol.BackgroundService.ServiceName | undefined;
    set serviceName(serviceName: Protocol.BackgroundService.ServiceName);
    get model(): BackgroundServiceModel | undefined;
    set model(model: BackgroundServiceModel);
    wasShown(): void;
    /**
     * Called when the `Toggle Record` button is clicked.
     */
    toggleRecording(): void;
    performUpdate(): void;
}
export declare class ActionDelegate implements UI.ActionRegistration.ActionDelegate {
    handleAction(context: UI.Context.Context, actionId: string): boolean;
}
export interface RecordingState {
    isRecording: boolean;
    serviceName: Protocol.BackgroundService.ServiceName;
}
export interface EventData {
    id: number;
    timestamp: string;
    origin: string;
    'storage-key': string;
    'sw-scope': string;
    'event-name': string;
    'instance-id': string;
    eventMetadata: Protocol.BackgroundService.EventMetadata[];
}
export {};

import '../../ui/legacy/legacy.js';
import * as Common from '../../core/common/common.js';
import * as UI from '../../ui/legacy/legacy.js';
import * as ApplicationComponents from './components/components.js';
export interface ViewInput {
    onRefresh: () => void;
    onDeleteAll: () => void;
    onClearOriginSiteData: () => void;
    onClearOptionsMenuOpen: () => void;
    onClearOptionsMenuClosed: () => void;
    onDeleteSelected: () => void;
    metadataView: ApplicationComponents.StorageMetadataView.StorageMetadataView;
    onFilterChanged: (ev: CustomEvent<string | null>) => void;
    deleteAllButtonEnabled: boolean;
    canClearOriginSiteData: boolean;
    clearOptionsMenuOpen: boolean;
    deleteSelectedButtonDisabled: boolean;
    filterItemEnabled: boolean;
    deleteAllButtonIconName: string;
    deleteAllButtonTitle: string;
    mainToolbarItems: UI.Toolbar.ToolbarItem[];
}
export declare const DEFAULT_VIEW: (input: ViewInput, _output: undefined, target: HTMLElement) => void;
export type View = (input: ViewInput, output: undefined, target: HTMLElement) => void;
declare const StorageItemsToolbarBase: Common.ObjectWrapper.EventMixin<StorageItemsToolbar.EventTypes, typeof UI.Widget.VBox>;
export declare class StorageItemsToolbar extends StorageItemsToolbarBase {
    #private;
    filterRegex: RegExp | null;
    constructor(element?: HTMLElement, view?: View);
    set metadataView(view: ApplicationComponents.StorageMetadataView.StorageMetadataView);
    get metadataView(): ApplicationComponents.StorageMetadataView.StorageMetadataView;
    performUpdate(): void;
    setDeleteAllTitle(title: string): void;
    setDeleteAllGlyph(glyph: string): void;
    appendToolbarItem(item: UI.Toolbar.ToolbarItem): void;
    setStorageKey(storageKey: string): void;
    filterChanged({ detail: text }: CustomEvent<string | null>): void;
    hasFilter(): boolean;
    setCanDeleteAll(enabled: boolean): void;
    setCanClearOriginSiteData(enabled: boolean): void;
    setCanDeleteSelected(enabled: boolean): void;
    setCanFilter(enabled: boolean): void;
}
export declare namespace StorageItemsToolbar {
    const enum Events {
        REFRESH = "Refresh",
        FILTER_CHANGED = "FilterChanged",
        DELETE_ALL = "DeleteAll",
        CLEAR_ORIGIN_SITE_DATA = "ClearOriginSiteData",
        DELETE_SELECTED = "DeleteSelected"
    }
    interface EventTypes {
        [Events.REFRESH]: void;
        [Events.FILTER_CHANGED]: void;
        [Events.DELETE_ALL]: void;
        [Events.CLEAR_ORIGIN_SITE_DATA]: void;
        [Events.DELETE_SELECTED]: void;
    }
}
export {};

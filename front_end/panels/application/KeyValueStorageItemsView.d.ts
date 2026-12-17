import '../../ui/components/buttons/buttons.js';
import * as UI from '../../ui/legacy/legacy.js';
import * as ApplicationComponents from './components/components.js';
import { StorageItemsToolbar } from './StorageItemsToolbar.js';
export interface ViewInput {
    items: Array<{
        key: string;
        value: string;
    }>;
    selectedKey: string | null;
    editable: boolean;
    preview: UI.Widget.AnyWidget;
    onSelect: (item: {
        key: string;
        value: string;
    } | null) => void;
    onSort: (ascending: boolean) => void;
    onCreate: (key: string, value: string) => void;
    onRefresh: () => void;
    onEdit: (key: string, value: string, columnId: string, valueBeforeEditing: string, newText: string) => void;
    onDelete: (key: string) => void;
    onDeleteSelected: () => void;
    onDeleteAll: () => void;
    onClearOriginSiteData: () => void;
    onContextMenu?: (item: {
        key: string;
        value: string;
    }, contextMenu: UI.ContextMenu.ContextMenu) => void;
    jslog?: string;
    classes?: string[];
    aiButtonTitle?: string;
    showAiButton?: boolean;
    onAiButtonClick?: (item: {
        key: string;
        value: string;
    }, event: Event) => void;
}
interface ViewOutput {
    toolbar: StorageItemsToolbar;
}
export type View = (input: ViewInput, output: ViewOutput, target: HTMLElement) => void;
/**
 * A helper typically used in the Application panel. Renders a split view
 * between a DataGrid displaying key-value pairs and a preview Widget.
 */
export declare abstract class KeyValueStorageItemsView extends UI.Widget.VBox {
    #private;
    readonly metadataView: ApplicationComponents.StorageMetadataView.StorageMetadataView;
    constructor(title: string, id: string, editable: boolean, view?: View, metadataView?: ApplicationComponents.StorageMetadataView.StorageMetadataView, jslog?: string, classes?: string[]);
    wasShown(): void;
    performUpdate(): void;
    protected isAiButtonEnabled(): boolean;
    protected populateContextMenu(_item: {
        key: string;
        value: string;
    }, _contextMenu: UI.ContextMenu.ContextMenu): void;
    protected onAiButtonClick(_item: {
        key: string;
        value: string;
    }, _event: Event): void;
    protected get toolbar(): StorageItemsToolbar | undefined;
    refreshItems(): void;
    deleteAllItems(): void;
    clearOriginSiteData(): void;
    itemsCleared(): void;
    itemRemoved(key: string): void;
    itemAdded(key: string, value: string): void;
    itemUpdated(key: string, value: string): void;
    showItems(items: Array<{
        key: string;
        value: string;
    }>): void;
    deleteSelectedItem(): void;
    protected isEditAllowed(_columnIdentifier: string, _oldText: string, _newText: string): boolean;
    showPreview(preview: UI.Widget.AnyWidget | null, value: string | null): void;
    protected set jslog(jslog: string | undefined);
    protected get jslog(): string | undefined;
    set editable(editable: boolean);
    protected keys(): string[];
    protected selectedItemChanged(_item: {
        key: string;
        value: string;
    } | null): void;
    protected abstract setItem(key: string, value: string): void;
    protected abstract removeItem(key: string): void;
    protected abstract createPreview(key: string, value: string): Promise<UI.Widget.AnyWidget | null>;
}
export {};

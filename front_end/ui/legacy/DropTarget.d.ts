export interface DropTargetType {
    kind: string;
    type: RegExp;
}
export declare const Type: Record<'URI' | 'Folder' | 'File' | 'WebFile' | 'ImageFile', DropTargetType>;
interface ViewInput {
    dragging: boolean;
    message: string;
    onDrop: (dataTransfer: DataTransfer | null) => void;
    onDragLeave: () => void;
}
type View = (input: ViewInput, output: undefined, target: HTMLElement | DocumentFragment) => void;
export declare class DropTargetElement extends HTMLElement {
    #private;
    static readonly observedAttributes: readonly ['message', 'disabled'];
    constructor(view?: View);
    get transferTypes(): readonly DropTargetType[];
    set transferTypes(transferTypes: readonly DropTargetType[]);
    get message(): string;
    set message(message: string);
    get disabled(): boolean;
    set disabled(disabled: boolean);
    attributeChangedCallback(name: string, _oldValue: string | null, newValue: string | null): void;
    disconnectedCallback(): void;
}
declare global {
    interface HTMLElementTagNameMap {
        'devtools-drop-target': DropTargetElement;
    }
    interface HTMLElementEventMap {
        droptargetdrop: CustomEvent<DataTransfer>;
    }
}
export {};

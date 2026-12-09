import type * as Host from '../../../core/host/host.js';
import type * as Platform from '../../../core/platform/platform.js';
import * as SDK from '../../../core/sdk/sdk.js';
import * as AiAssistanceModel from '../../../models/ai_assistance/ai_assistance.js';
import * as UI from '../../../ui/legacy/legacy.js';
import * as Lit from '../../../ui/lit/lit.js';
/**
 * Maximum allowed size for raw images uploaded by the user to prevent browser tab out-of-memory crashes.
 */
export declare const MAX_IMAGE_FILE_SIZE_BYTES: number;
export type ImageInputData = {
    isLoading: true;
} | {
    isLoading: false;
    data: string;
    mimeType: string;
    inputType: AiAssistanceModel.AiAgent.MultimodalInputType;
};
export interface ViewInput {
    isLoading: boolean;
    isTextInputEmpty: boolean;
    blockedByCrossOrigin: boolean;
    isTextInputDisabled: boolean;
    inputPlaceholder: Platform.UIString.LocalizedString;
    context: AiAssistanceModel.AiAgent.ConversationContext<unknown> | null;
    isContextSelected: boolean;
    inspectElementToggled: boolean;
    disclaimerText: string;
    conversationType: AiAssistanceModel.AiHistoryStorage.ConversationType;
    multimodalInputEnabled: boolean;
    imageInput?: ImageInputData;
    uploadImageInputEnabled: boolean;
    isReadOnly: boolean;
    textInputValue: string;
    textAreaRef: Lit.Directives.Ref<HTMLTextAreaElement>;
    onContextClick: () => void;
    onInspectElementClick: () => void;
    onSubmit: (ev: SubmitEvent) => void;
    onTextAreaKeyDown: (ev: KeyboardEvent) => void;
    onCancel: (ev: SubmitEvent) => void;
    onNewConversation: () => void;
    onTextInputChange: (input: string) => void;
    onTakeScreenshot: () => void;
    onRemoveImageInput: () => void;
    onImageUpload: (ev: Event) => void;
    onImagePaste: (event: ClipboardEvent) => void;
    onImageDragOver: (event: DragEvent) => void;
    onImageDrop: (event: DragEvent) => void;
    onContextRemoved: (() => void) | null;
    onContextAdd: (() => void) | null;
}
export declare const DEFAULT_VIEW: (input: ViewInput, _output: undefined, target: HTMLElement) => void;
/**
 * ChatInput is a presenter for the input area in the AI Assistance panel.
 */
export declare class ChatInput extends UI.Widget.Widget implements SDK.TargetManager.Observer {
    #private;
    isLoading: boolean;
    blockedByCrossOrigin: boolean;
    isTextInputDisabled: boolean;
    inputPlaceholder: Platform.UIString.LocalizedString;
    context: AiAssistanceModel.AiAgent.ConversationContext<unknown> | null;
    isContextSelected: boolean;
    inspectElementToggled: boolean;
    disclaimerText: string;
    conversationType: AiAssistanceModel.AiHistoryStorage.ConversationType;
    multimodalInputEnabled: boolean;
    uploadImageInputEnabled: boolean;
    isReadOnly: boolean;
    textInputValue: string;
    setInputValue(text: string): void;
    /**
     * Called when the user submits a prompt. Returns `true` if the submission was
     * accepted and the input should clear, or `false` to keep the draft text and
     * image attachment.
     */
    onTextSubmit: (text: string, imageInput?: Host.AidaClient.Part, multimodalInputType?: AiAssistanceModel.AiAgent.MultimodalInputType) => boolean | Promise<boolean>;
    onTextChange: (text: string) => void;
    onContextClick: () => void;
    onInspectElementClick: () => void;
    onCancelClick: () => void;
    onNewConversation: () => void;
    onContextRemoved: (() => void) | null;
    onContextAdd: (() => void) | null;
    targetAdded(_target: SDK.Target.Target): void;
    targetRemoved(_target: SDK.Target.Target): void;
    constructor(element?: HTMLElement, view?: typeof DEFAULT_VIEW);
    wasShown(): void;
    willHide(): void;
    performUpdate(): void;
    focusTextInput(): void;
    onSubmit: (event: SubmitEvent) => void;
    onTextAreaKeyDown: (event: KeyboardEvent) => void;
    onCancel: (ev: SubmitEvent) => void;
    onImageUpload: (ev: Event) => void;
}

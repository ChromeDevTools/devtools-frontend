import * as Platform from '../../../core/platform/platform.js';
import type * as SDK from '../../../core/sdk/sdk.js';
import * as NetworkForward from '../../../panels/network/forward/forward.js';
import { type HeaderDescriptor, type HeaderDetailsDescriptor } from './HeaderSectionRow.js';
export declare const RESPONSE_HEADER_SECTION_DATA_KEY = "ResponseHeaderSection";
export interface ResponseHeaderSectionData {
    request: SDK.NetworkRequest.NetworkRequest;
    toReveal?: {
        section: NetworkForward.UIRequestLocation.UIHeaderSection;
        header?: string;
    };
}
declare class ResponseHeaderSectionBase extends HTMLElement {
    protected readonly shadow: ShadowRoot;
    protected headerDetails: HeaderDetailsDescriptor[];
    protected setHeaders(headers: SDK.NetworkRequest.NameValue[]): void;
    protected highlightHeaders(data: ResponseHeaderSectionData): void;
}
export interface EarlyHintsViewInput {
    headers: HeaderDetailsDescriptor[];
}
export declare const EARLY_HINTS_VIEW: (input: EarlyHintsViewInput, _output: undefined, target: ShadowRoot) => void;
export declare class EarlyHintsHeaderSection extends ResponseHeaderSectionBase {
    #private;
    set data(data: ResponseHeaderSectionData);
}
export interface ViewInput {
    headers: HeaderDescriptor[];
    showAddHeaderButton: boolean;
    onHeaderEdited: (index: number, headerName: Platform.StringUtilities.LowerCaseString, headerValue: string) => void;
    onHeaderRemoved: (index: number, headerName: Platform.StringUtilities.LowerCaseString, headerValue: string) => void;
    onEnableHeaderEditing: () => void;
    onAddHeader: () => void;
}
export declare const DEFAULT_VIEW: (input: ViewInput, _output: undefined, target: ShadowRoot) => void;
export declare class ResponseHeaderSection extends ResponseHeaderSectionBase {
    #private;
    set data(data: ResponseHeaderSectionData);
}
declare global {
    interface HTMLElementTagNameMap {
        'devtools-response-header-section': ResponseHeaderSection;
        'devtools-early-hints-header-section': EarlyHintsHeaderSection;
    }
}
export {};

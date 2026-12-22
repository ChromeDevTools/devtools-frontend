import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as TextUtils from '../../core/text_utils/text_utils.js';
import * as ObjectUI from '../../ui/legacy/components/object_ui/object_ui.js';
import * as UI from '../../ui/legacy/legacy.js';
import { type LitTemplate } from '../../ui/lit/lit.js';
export interface ViewInput {
    decodeQueryParameters: boolean;
    setDecodeQueryParameters(value: boolean): void;
    decodeFormParameters: boolean;
    setDecodeFormParameters(value: boolean): void;
    viewQueryParamSource: boolean;
    setViewQueryParamSource(value: boolean): void;
    viewFormParamSource: boolean;
    setViewFormParamSource(value: boolean): void;
    viewJSONPayloadSource: boolean;
    setViewJSONPayloadSource(value: boolean): void;
    queryStringExpanded: boolean;
    setQueryStringExpanded(value: boolean): void;
    formDataExpanded: boolean;
    setFormDataExpanded(value: boolean): void;
    requestPayloadExpanded: boolean;
    setRequestPayloadExpanded(value: boolean): void;
    copyValue(value: string): void;
    formData: string | undefined;
    formParameters: SDK.NetworkRequest.NameValue[] | undefined;
    queryString: string | null;
    queryParameters: SDK.NetworkRequest.NameValue[] | null;
    objectTree: ObjectUI.ObjectPropertiesSection.ObjectTree | null;
    onPayloadContextMenu(contextMenu: UI.ContextMenu.ContextMenu): void;
    onPayloadToggle(expanded: boolean, recursively?: boolean): void;
    /** Raw binary content data for the request body (when base64-encoded by backend). */
    binaryPayloadContentData: TextUtils.ContentData.ContentData | null;
    requestUrl: Platform.DevToolsPath.UrlString;
    searchProvider?: UI.SearchableView.Searchable | null;
    searchTarget?: UI.SearchableView.SearchTarget | null;
    onOpenSearch?: () => void;
}
export type View = (input: ViewInput, output: undefined, target: HTMLElement) => void;
export declare const DEFAULT_VIEW: View;
export declare class RequestPayloadView extends UI.Widget.VBox implements UI.SearchableView.Searchable, UI.SearchableView.SearchTarget {
    #private;
    constructor(target?: HTMLElement, view?: View);
    set request(request: SDK.NetworkRequest.NetworkRequest);
    get request(): SDK.NetworkRequest.NetworkRequest | undefined;
    get refreshFormDataPromiseForTest(): Promise<void>;
    wasShown(): void;
    willHide(): void;
    performUpdate(): void;
    setSearchableView(view: UI.SearchableView.SearchResultsListener | null): void;
    onSearchCanceled(): void;
    performSearch(searchConfig: UI.SearchableView.SearchConfig, shouldJump: boolean, jumpBackwards?: boolean): Promise<void>;
    jumpToNextSearchResult(): void;
    jumpToPreviousSearchResult(): void;
    supportsMatchCounts(): boolean;
    supportsCaseSensitiveSearch(): boolean;
    supportsWholeWordSearch(): boolean;
    supportsRegexSearch(): boolean;
    static decodeParameter(value: string, decodeParameters: boolean): {
        value: string;
        errorDecoding: boolean;
    };
    static formatParameter(value: string, className: string, decodeParameters: boolean): LitTemplate;
}

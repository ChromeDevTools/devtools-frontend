import * as Platform from '../../core/platform/platform.js';
import * as Components from '../../ui/legacy/components/utils/utils.js';
import { type LitTemplate } from '../../ui/lit/lit.js';
export declare const getMaxTokenizableStringLength: () => number;
export declare const getLongStringVisibleLength: () => number;
export declare function tokenizeMessageText(string: string): Array<{
    text: string;
    type?: string;
}>;
export declare function tokenizeAndLinkify<T>(string: string, linkifier: (arg0: string, arg1: Platform.DevToolsPath.UrlString, arg2?: number, arg3?: number) => T): Array<T | string>;
export interface LinkifyTextOptions {
    initiatorId?: Components.Linkifier.OpenInNewTabInitiatorIdOrProvider;
    onRef?: (el: HTMLElement) => void;
}
export declare function linkifyText(text: string, options?: LinkifyTextOptions): LitTemplate;

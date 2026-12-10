import '../../ui/kit/kit.js';
import '../../ui/legacy/legacy.js';
import type * as Common from '../../core/common/common.js';
import * as Platform from '../../core/platform/platform.js';
import type * as LHModel from '../../models/lighthouse/lighthouse.js';
import * as UI from '../../ui/legacy/legacy.js';
import { type LitTemplate } from '../../ui/lit/lit.js';
import { type RadioOption } from './RadioSetting.js';
export declare const enum Layout {
    NARROW = "narrow",
    DEFAULT = "default",
    WIDE = "wide"
}
export interface Setting {
    label: Platform.UIString.LocalizedString;
    setting: Common.Settings.Setting<string>;
    description: Platform.UIString.LocalizedString;
    options: RadioOption[];
    learnMore?: Platform.DevToolsPath.UrlString;
}
export interface Category {
    configID: string;
    setting: Common.Settings.Setting<boolean>;
    title: Platform.UIString.LocalizedString;
    description: Platform.UIString.LocalizedString;
    supported: boolean;
}
export interface ViewInput {
    layout: Layout;
    modeSetting: Setting;
    deviceTypeSetting: Setting;
    categories: Category[];
    startButtonLabel: Platform.UIString.LocalizedString;
    startButtonEnabled: boolean;
    unauditableExplanation: string | null;
    warningText: string | null;
    onStart: () => void;
}
export type View = (input: ViewInput, output: undefined, target: HTMLElement | DocumentFragment) => void;
export declare const DEFAULT_VIEW: View;
declare function getRuntimeSetting(settingName: string): LHModel.RunTypes.RuntimeSetting;
/**
 * The Lighthouse start view. The Lighthouse panel creates it declaratively
 * and passes the current mode, the start button state, the unauditable
 * explanation, the warning text and the `onStart` callback as widget params.
 */
export declare class StartView extends UI.Widget.Widget<ShadowRoot> {
    #private;
    /**
     * Called when the user clicks the start button.
     */
    onStart: () => void;
    constructor(element?: HTMLElement, view?: View);
    /**
     * The Lighthouse mode (`navigation`, `timespan` or `snapshot`). It selects
     * the start button label and the categories that are supported.
     */
    set mode(mode: string);
    set startButtonEnabled(isEnabled: boolean);
    set unauditableExplanation(text: string | null);
    set warningText(text: string | null);
    performUpdate(): void;
    onResize(): void;
    wasShown(): void;
}
/**
 * A boolean runtime setting that is rendered as a toolbar checkbox.
 */
export interface ToolbarCheckboxInput {
    setting: Common.Settings.Setting<boolean>;
    title: Platform.UIString.LocalizedString;
    description: Platform.UIString.LocalizedString;
    learnMore?: Platform.DevToolsPath.UrlString;
}
/**
 * A string runtime setting that is rendered as a toolbar dropdown.
 */
export interface ToolbarDropdownInput {
    name: string;
    title: Platform.UIString.LocalizedString;
    description: Platform.UIString.LocalizedString;
    options: Array<{
        label: Platform.UIString.LocalizedString;
        value: string;
    }>;
    value: string;
    learnMore?: Platform.DevToolsPath.UrlString;
    onChange: (value: string) => void;
}
export declare function renderSettingsToolbar(checkboxes: readonly ToolbarCheckboxInput[], dropdowns: readonly ToolbarDropdownInput[]): LitTemplate;
export declare const TOOLBAR_CHECKBOX_SETTINGS: readonly string[];
export declare const TOOLBAR_DROPDOWN_SETTINGS: readonly string[];
export declare function getToolbarCheckboxInput(settingName: string): ToolbarCheckboxInput;
export declare function getToolbarDropdownInput(settingName: string): ToolbarDropdownInput;
export { getRuntimeSetting };

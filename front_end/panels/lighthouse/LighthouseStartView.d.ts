import '../../ui/kit/kit.js';
import '../../ui/legacy/legacy.js';
import type * as Common from '../../core/common/common.js';
import * as Platform from '../../core/platform/platform.js';
import type * as LHModel from '../../models/lighthouse/lighthouse.js';
import * as UI from '../../ui/legacy/legacy.js';
import { type LighthouseController } from './LighthouseController.js';
import type { LighthousePanel } from './LighthousePanel.js';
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
export declare class StartView extends UI.Widget.Widget<ShadowRoot> {
    #private;
    constructor(element: HTMLElement | undefined, controller: LighthouseController, panel: LighthousePanel, view?: View);
    constructor(controller: LighthouseController, panel: LighthousePanel, view?: View, element?: HTMLElement);
    performUpdate(): void;
    refresh(): void;
    onResize(): void;
    setStartButtonEnabled(isEnabled: boolean): void;
    setUnauditableExplanation(text: string | null): void;
    setWarningText(text: string | null): void;
    wasShown(): void;
    willHide(): void;
    settingsToolbar(): HTMLElement;
}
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
export declare function renderSettingsToolbarInto(input: {
    checkboxes: readonly ToolbarCheckboxInput[];
    dropdowns: readonly ToolbarDropdownInput[];
}, _output: undefined, target: HTMLElement): void;
export declare const TOOLBAR_CHECKBOX_SETTINGS: readonly string[];
export declare const TOOLBAR_DROPDOWN_SETTINGS: readonly string[];
export declare function getToolbarCheckboxInput(settingName: string): ToolbarCheckboxInput;
export declare function getToolbarDropdownInput(settingName: string): ToolbarDropdownInput;
export { getRuntimeSetting };

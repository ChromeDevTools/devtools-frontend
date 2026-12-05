import '../tooltips/tooltips.js';
import '../../kit/kit.js';
import type * as Common from '../../../core/common/common.js';
import * as Lit from '../../lit/lit.js';
export interface SettingCheckboxData {
    setting: Common.Settings.Setting<boolean>;
    textOverride?: string;
    disabled?: boolean;
}
/**
 * A simple checkbox that is backed by a boolean setting.
 */
export declare class SettingCheckbox extends HTMLElement {
    #private;
    set data(data: SettingCheckboxData);
    icon(): Lit.TemplateResult | undefined;
    get checked(): boolean;
    get disabled(): boolean;
}
declare global {
    interface HTMLElementTagNameMap {
        'setting-checkbox': SettingCheckbox;
    }
}

// Copyright 2017 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import '../../../../ui/kit/kit.js';
import '../../legacy.js';
import * as Common from '../../../../core/common/common.js';
import * as Host from '../../../../core/host/host.js';
import * as i18n from '../../../../core/i18n/i18n.js';
import * as Platform from '../../../../core/platform/platform.js';
import * as SDK from '../../../../core/sdk/sdk.js';
import { Directives, html, nothing, render } from '../../../../ui/lit/lit.js';
import * as Buttons from '../../../components/buttons/buttons.js';
import * as UIHelpers from '../../../helpers/helpers.js';
import * as UI from '../../legacy.js';
const { classMap, styleMap } = Directives;
const UIStrings = {
    /**
     * @description Text displayed when no contrast information is available in the color picker.
     */
    noContrastInformationAvailable: 'No contrast information available',
    /**
     * @description Label for the contrast ratio section in the contrast details of the color picker.
     */
    contrastRatio: 'Contrast ratio',
    /**
     * @description Tooltip and title for the expand button in the contrast details of the color picker to show more details.
     */
    showMore: 'Show more',
    /**
     * @description Prompt message in the contrast details of the color picker asking the user to pick a background color.
     */
    pickBackgroundColor: 'Pick background color',
    /**
     * @description Tooltip and title for the eyedropper button in the contrast details of the color picker to pick a background color.
     */
    toggleBackgroundColorPicker: 'Toggle background color picker',
    /**
     * @description Tooltip and accessible name for the button in the contrast details of the color picker to apply a suggested color to fix low contrast.
     * @example {rgba(0 0 0 / 100%) } PH1
     */
    useSuggestedColorStoFixLow: 'Use suggested color {PH1}to fix low contrast',
    /**
     * @description Label for the APCA contrast ratio in the contrast details of the color picker.
     */
    apca: 'APCA',
    /**
     * @description Label for the WCAG AA contrast threshold in the contrast details of the color picker.
     */
    aa: 'AA',
    /**
     * @description Label prefixing a contrast threshold value with a colon in the contrast details of the color picker.
     * @example {3.0} PH1
     */
    placeholderWithColon: ': {PH1}',
    /**
     * @description Label for the WCAG AAA contrast threshold in the contrast details of the color picker.
     */
    aaa: 'AAA',
    /**
     * @description Tooltip and title for the expand button in the contrast details of the color picker to show fewer details.
     */
    showLess: 'Show less',
};
const str_ = i18n.i18n.registerUIStrings('ui/legacy/components/color_picker/ContrastDetails.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);
export const DEFAULT_VIEW = (input, output, target) => {
    const contrastInfoNotAvailable = html `<div class="no-contrast-info-available">${i18nString(UIStrings.noContrastInformationAvailable)}</div>`;
    switch (input.state) {
        case 'loading':
            render(nothing, target, { container: { classes: ['flex-none', 'spectrum-contrast-details', 'collapsed'] } });
            return;
        case 'unavailable':
            render(contrastInfoNotAvailable, target, { container: { classes: ['flex-none'] } });
            return;
        case 'loaded':
            break;
        default:
            Platform.assertNever(input, `Unexpected contrast details state: ${JSON.stringify(input)}`);
    }
    const showHelp = (event) => {
        input.onShowHelp();
        event.consume(false);
    };
    const toggleExpanded = (event) => {
        target.getComponentSelection()?.empty();
        input.toggleExpand();
        event.consume(true);
    };
    const checkmarkIcon = html `<devtools-icon name="checkmark"></devtools-icon>`;
    const noIcon = html `<devtools-icon name="clear" class="small"></devtools-icon>`;
    const classes = {
        'spectrum-contrast-details': true,
        collapsed: !input.expanded,
        'contrast-fail': input.contrastRatio !== null && (input.useAPCA ? !input.apca?.passes : !input.aa?.passes),
    };
    // clang-format off
    render(html `
    <div @click=${toggleExpanded}>
      <div class="container">
        ${i18nString(UIStrings.contrastRatio)}
        <span class=${classMap({
        'contrast-details-value': true,
        'contrast-unknown': input.contrastRatio === null,
        'contrast-aa': Boolean(input.useAPCA ? input.apca?.passes : (input.aa?.passes && !input.aaa?.passes)),
        'contrast-aaa': Boolean(input.aaa?.passes),
    })}>
          <span>${input.contrastRatio === null ? nothing :
        input.useAPCA ? `${Platform.NumberUtilities.floor(input.contrastRatio, 2)}%` :
            Platform.NumberUtilities.floor(input.contrastRatio, 2)}</span>
          <devtools-icon name="checkmark" class="checkmark" @click=${showHelp}></devtools-icon>
          <devtools-icon name="check-double" class="check-double" @click=${showHelp}></devtools-icon>
          <devtools-icon name="clear" class="clear" @click=${showHelp}></devtools-icon>
        </span>
        <devtools-toolbar class="expand">
          <devtools-button
              class="toolbar-button"
              .iconName=${input.expanded ? 'chevron-up' : 'chevron-down'}
              .variant=${"toolbar" /* Buttons.Button.Variant.TOOLBAR */}
              .title=${input.expanded ? i18nString(UIStrings.showLess) : i18nString(UIStrings.showMore)}
              .accessibleLabel=${input.expanded ? i18nString(UIStrings.showLess) : i18nString(UIStrings.showMore)}
              .accessibleExpanded=${input.expanded}
              @click=${toggleExpanded}
              aria-controls=${input.expanderId}>
          </devtools-button>
        </devtools-toolbar>
      </div>
    </div>
    <div id=${input.expanderId} class="expanded-details">
      <div class="contrast-thresholds" ?hidden=${input.contrastRatio === null}>
        ${!input.useAPCA ? html `
          <div class="contrast-threshold">
            <div class="contrast-pass-fail">
              ${input.aa ? html `
                <span class="contrast-link-label" @click=${showHelp}>${i18nString(UIStrings.aa)}</span>
                <span>${i18nString(UIStrings.placeholderWithColon, { PH1: input.aa.threshold.toFixed(1) })}</span>
                ${input.aa.passes ? checkmarkIcon : html `${noIcon}${createFixColorButton(input.onSuggestColor, input.aa.suggestedColor, input.targetColorFormat)}`}
              ` : nothing}
            </div>
          </div>
          <div class="contrast-threshold">
            <div class="contrast-pass-fail">
              ${input.aaa ? html `
                <span class="contrast-link-label" @click=${showHelp}>${i18nString(UIStrings.aaa)}</span>
                <span>${i18nString(UIStrings.placeholderWithColon, { PH1: input.aaa.threshold.toFixed(1) })}</span>
                ${input.aaa.passes ? checkmarkIcon : html `${noIcon}${createFixColorButton(input.onSuggestColor, input.aaa.suggestedColor, input.targetColorFormat)}`}
              ` : nothing}
            </div>
          </div>
        ` : html `
          <div class="contrast-threshold">
            <div class="contrast-pass-fail">
              ${input.apca ? html `
                <span class="contrast-link-label" @click=${showHelp}>${i18nString(UIStrings.apca)}</span>
                ${input.apca.threshold !== null ? html `<span>: ${input.apca.threshold.toFixed(2)}%</span>` : nothing}
                ${input.apca.passes ? checkmarkIcon : html `${noIcon}${createFixColorButton(input.onSuggestColor, input.apca.suggestedColor, input.targetColorFormat)}`}
              ` : nothing}
            </div>
          </div>
        `}
      </div>
      <div class="contrast-choose-bg-color" ?hidden=${input.contrastRatio !== null}>
        ${i18nString(UIStrings.pickBackgroundColor)}
      </div>
      <div class="background-color">
        <devtools-toolbar class="spectrum-eye-dropper">
          <devtools-button
              class="toolbar-button"
              .iconName=${'color-picker'}
              .toggledIconName=${'color-picker-filled'}
              .toggleType=${"primary-toggle" /* Buttons.Button.ToggleType.PRIMARY */}
              .variant=${"icon_toggle" /* Buttons.Button.Variant.ICON_TOGGLE */}
              .toggleOnClick=${false}
              .toggled=${input.colorPickerActive}
              .title=${i18nString(UIStrings.toggleBackgroundColorPicker)}
              .accessibleLabel=${i18nString(UIStrings.toggleBackgroundColorPicker)}
              @click=${() => input.toggleBackgroundColorPicker()}>
          </devtools-button>
        </devtools-toolbar>
        <span class=${classMap({
        swatch: true,
        contrast: true,
        'swatch-inner-white': !input.bgColor || input.bgColor.as("hsl" /* Common.Color.Format.HSL */).l > 0.9,
    })}>
          <span class="swatch-inner" style=${styleMap({
        'background-color': input.bgColor?.asString("rgba" /* Common.Color.Format.RGBA */),
    })}></span>
          <div class="text-preview" style=${styleMap({
        color: input.bgColor ? input.fgColor?.asString("rgba" /* Common.Color.Format.RGBA */) : undefined,
    })}>Aa</div>
        </span>
      </div>
    </div>
    ${input.contrastRatio === null ? contrastInfoNotAvailable : nothing}
  `, target, { container: { classes } });
    // clang-format on
};
function createFixColorButton(onSuggestColor, suggestedColor, targetColorFormat) {
    if (!suggestedColor) {
        return nothing;
    }
    const formattedColor = suggestedColor.asString(targetColorFormat);
    const suggestedColorString = formattedColor ? formattedColor + ' ' : '';
    const label = i18nString(UIStrings.useSuggestedColorStoFixLow, { PH1: suggestedColorString });
    // clang-format off
    return html `
    <button
        class="contrast-fix-button"
        aria-label=${label}
        title=${label}
        tabindex="0"
        style=${styleMap({ 'background-color': suggestedColorString })}
        @click=${() => onSuggestColor(suggestedColor)}>
    </button>
  `;
    // clang-format on
}
const ContrastDetailsBase = Common.ObjectWrapper.eventMixin(UI.Widget.Widget);
export class ContrastDetails extends ContrastDetailsBase {
    #contrastInfo;
    #expanded = false;
    #view;
    #colorPickerActive = false;
    #expanderId = UI.ARIAUtils.nextId('ariaElement');
    constructor(target, view = DEFAULT_VIEW) {
        super(target);
        this.#view = view;
    }
    wasShown() {
        super.wasShown();
        this.#contrastInfo?.addEventListener("ContrastInfoUpdated" /* ContrastInfoEvents.CONTRAST_INFO_UPDATED */, this.requestUpdate, this);
        this.requestUpdate();
    }
    willHide() {
        super.willHide();
        this.#contrastInfo?.removeEventListener("ContrastInfoUpdated" /* ContrastInfoEvents.CONTRAST_INFO_UPDATED */, this.requestUpdate, this);
        this.stopPickingColor();
    }
    performUpdate() {
        if (!this.#contrastInfo) {
            return;
        }
        if (this.#contrastInfo.isLoading()) {
            this.#view({ state: 'loading' }, undefined, this.contentElement);
            return;
        }
        if (this.#contrastInfo.isNull()) {
            this.#stopPickingColorWithoutUpdate();
            this.#view({ state: 'unavailable' }, undefined, this.contentElement);
            return;
        }
        const useAPCA = this.#useAPCA();
        const fgColor = this.#contrastInfo.color();
        const bgColor = this.#contrastInfo.bgColor();
        const contrastRatio = fgColor && bgColor ?
            (useAPCA ? this.#contrastInfo.contrastRatioAPCA() : this.#contrastInfo.contrastRatio()) :
            null;
        let apca;
        let aa;
        let aaa;
        if (contrastRatio !== null) {
            if (useAPCA) {
                const threshold = this.#contrastInfo.contrastRatioAPCAThreshold();
                const passes = Boolean(contrastRatio && threshold && Math.abs(contrastRatio) >= threshold);
                apca = {
                    threshold,
                    passes,
                    suggestedColor: passes ? undefined : this.#computeSuggestedColor('apca') ?? undefined,
                };
            }
            else {
                const aaThreshold = this.#contrastInfo.contrastRatioThreshold('aa') || 0;
                const passesAA = contrastRatio >= aaThreshold;
                aa = {
                    threshold: aaThreshold,
                    passes: passesAA,
                    suggestedColor: passesAA ? undefined : this.#computeSuggestedColor('aa') ?? undefined,
                };
                const aaaThreshold = this.#contrastInfo.contrastRatioThreshold('aaa') || 0;
                const passesAAA = contrastRatio >= aaaThreshold;
                aaa = {
                    threshold: aaaThreshold,
                    passes: passesAAA,
                    suggestedColor: passesAAA ? undefined : this.#computeSuggestedColor('aaa') ?? undefined,
                };
            }
        }
        this.#view({
            state: 'loaded',
            toggleBackgroundColorPicker: this.#toggleColorPicker,
            onSuggestColor: this.#onSuggestColor,
            toggleExpand: this.#toggleExpanded,
            onShowHelp: this.#showHelp,
            colorPickerActive: this.#colorPickerActive,
            expanded: this.#expanded,
            expanderId: this.#expanderId,
            useAPCA,
            fgColor,
            bgColor,
            targetColorFormat: this.#contrastInfo.colorFormat(),
            contrastRatio,
            apca,
            aa,
            aaa,
        }, undefined, this.contentElement);
    }
    #useAPCA() {
        return Common.Settings.Settings.instance().resolve(SDK.SDKSettings.apcaSettingDescriptor).get();
    }
    #computeSuggestedColor(threshold) {
        const fgColor = this.#contrastInfo?.color();
        const bgColor = this.#contrastInfo?.bgColor();
        if (!this.#contrastInfo || !fgColor || !bgColor) {
            return;
        }
        if (threshold === 'apca') {
            const requiredContrast = this.#contrastInfo.contrastRatioAPCAThreshold();
            if (requiredContrast === null) {
                return;
            }
            // We add 1% to the min required contrast to make sure we are over the limit.
            return Common.Color.findFgColorForContrastAPCA(fgColor, bgColor, requiredContrast + 1);
        }
        const requiredContrast = this.#contrastInfo.contrastRatioThreshold(threshold);
        if (!requiredContrast) {
            return;
        }
        // We add a bit to the required contrast to make sure we are over the limit.
        return Common.Color.findFgColorForContrast(fgColor, bgColor, requiredContrast + 0.1);
    }
    get contrastInfo() {
        return this.#contrastInfo;
    }
    set contrastInfo(val) {
        if (this.#contrastInfo === val) {
            return;
        }
        if (this.isShowing()) {
            this.#contrastInfo?.removeEventListener("ContrastInfoUpdated" /* ContrastInfoEvents.CONTRAST_INFO_UPDATED */, this.requestUpdate, this);
        }
        this.#contrastInfo = val;
        if (this.isShowing()) {
            this.#contrastInfo.addEventListener("ContrastInfoUpdated" /* ContrastInfoEvents.CONTRAST_INFO_UPDATED */, this.requestUpdate, this);
        }
        this.requestUpdate();
    }
    #onSuggestColor = (color) => {
        this.dispatchEventToListeners("color-suggested" /* Events.COLOR_SUGGESTED */, color);
    };
    #showHelp = () => {
        UIHelpers.openInNewTab('https://web.dev/color-and-contrast-accessibility/');
    };
    #toggleColorPicker = () => {
        if (this.#colorPickerActive) {
            this.stopPickingColor();
        }
        else {
            this.startPickingColor();
        }
    };
    get #contrastUnknown() {
        const isAPCAEnabled = this.#useAPCA();
        return !this.#contrastInfo?.color() || !this.#contrastInfo.bgColor() ||
            (isAPCAEnabled ? this.#contrastInfo.contrastRatioAPCA() === null : this.#contrastInfo.contrastRatio() === null);
    }
    #toggleExpanded = () => {
        this.#expanded = !this.#expanded;
        if (this.#expanded) {
            this.dispatchEventToListeners("main-color-picker-toggled" /* Events.MAIN_COLOR_PICKER_TOGGLED */, false);
            if (this.#contrastUnknown) {
                this.startPickingColor();
            }
        }
        else {
            this.stopPickingColor();
        }
        this.dispatchEventToListeners("expansion-changed" /* Events.EXPANSION_CHANGED */, this.#expanded);
        this.requestUpdate();
    };
    collapse() {
        this.#expanded = false;
        this.stopPickingColor();
        this.dispatchEventToListeners("main-color-picker-toggled" /* Events.MAIN_COLOR_PICKER_TOGGLED */, false);
        this.requestUpdate();
    }
    expanded() {
        return this.#expanded;
    }
    startPickingColor() {
        if (this.#colorPickerActive) {
            return;
        }
        this.dispatchEventToListeners("background-color-picker-will-be-toggled" /* Events.BACKGROUND_COLOR_PICKER_WILL_BE_TOGGLED */, /* enabled*/ true);
        this.#colorPickerActive = true;
        Host.InspectorFrontendHost.InspectorFrontendHostInstance.setEyeDropperActive(/* enabled=*/ true);
        Host.InspectorFrontendHost.InspectorFrontendHostInstance.events.addEventListener(Host.InspectorFrontendHostAPI.Events.EyeDropperPickedColor, this.#bgColorPicked, this);
        this.requestUpdate();
    }
    stopPickingColor() {
        if (this.#stopPickingColorWithoutUpdate()) {
            this.requestUpdate();
        }
    }
    #stopPickingColorWithoutUpdate() {
        if (!this.#colorPickerActive) {
            return false;
        }
        this.#colorPickerActive = false;
        Host.InspectorFrontendHost.InspectorFrontendHostInstance.setEyeDropperActive(/* enabled*/ false);
        this.dispatchEventToListeners("background-color-picker-will-be-toggled" /* Events.BACKGROUND_COLOR_PICKER_WILL_BE_TOGGLED */, /* enabled*/ false);
        Host.InspectorFrontendHost.InspectorFrontendHostInstance.events.removeEventListener(Host.InspectorFrontendHostAPI.Events.EyeDropperPickedColor, this.#bgColorPicked, this);
        return true;
    }
    #bgColorPicked({ data: rgbColor, }) {
        const rgba = [rgbColor.r, rgbColor.g, rgbColor.b, (rgbColor.a / 2.55 | 0) / 100];
        const color = Common.Color.Legacy.fromRGBA(rgba);
        this.contrastInfo?.setBgColor(color);
        this.stopPickingColor();
        Host.InspectorFrontendHost.InspectorFrontendHostInstance.bringToFront();
    }
}
export var Events;
(function (Events) {
    Events["BACKGROUND_COLOR_PICKER_WILL_BE_TOGGLED"] = "background-color-picker-will-be-toggled";
    Events["MAIN_COLOR_PICKER_TOGGLED"] = "main-color-picker-toggled";
    Events["COLOR_SUGGESTED"] = "color-suggested";
    Events["EXPANSION_CHANGED"] = "expansion-changed";
})(Events || (Events = {}));
//# sourceMappingURL=ContrastDetails.js.map
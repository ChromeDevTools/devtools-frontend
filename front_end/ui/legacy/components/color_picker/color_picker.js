var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// ../../front_end/ui/legacy/components/color_picker/ColorFormatSpec.ts
var ColorFormatSpec_exports = {};
__export(ColorFormatSpec_exports, {
  colorFormatSpec: () => colorFormatSpec
});
import * as Common from "../../../../core/common/common.js";
import * as Platform from "../../../../core/platform/platform.js";
var roundAndStringify = (arr) => arr.map((el) => Platform.StringUtilities.stringifyWithPrecision(el, 2));
var functionParamsText = (values) => {
  return `${values[0]} ${values[1]} ${values[2]} / ${values[3]}`;
};
var colorFormatSpec = {
  [Common.Color.Format.RGB]: {
    label: "RGBA",
    toValues: function(color) {
      return roundAndStringify(color.as(Common.Color.Format.RGBA).canonicalRGBA());
    },
    fromValues: function(values) {
      return Common.Color.parse(`rgb(${functionParamsText(values)})`);
    }
  },
  [Common.Color.Format.HSL]: {
    label: "HSLA",
    toValues: function(color) {
      const canonicalHslParams = roundAndStringify(color.as(Common.Color.Format.HSLA).canonicalHSLA());
      canonicalHslParams[1] = canonicalHslParams[1] + "%";
      canonicalHslParams[2] = canonicalHslParams[2] + "%";
      return canonicalHslParams;
    },
    fromValues: function(values) {
      return Common.Color.parse(`hsl(${functionParamsText(values)})`);
    }
  },
  [Common.Color.Format.HWB]: {
    label: "HWBA",
    toValues: function(color) {
      const canonicalHwbParams = roundAndStringify(color.as(Common.Color.Format.HWBA).canonicalHWBA());
      canonicalHwbParams[1] = canonicalHwbParams[1] + "%";
      canonicalHwbParams[2] = canonicalHwbParams[2] + "%";
      return canonicalHwbParams;
    },
    fromValues: function(values) {
      return Common.Color.parse(`hwb(${functionParamsText(values)})`);
    }
  },
  [Common.Color.Format.LCH]: {
    label: "lchA",
    toValues: function(color) {
      const lchColor = color.as(Common.Color.Format.LCH);
      return roundAndStringify([lchColor.l, lchColor.c, lchColor.h, lchColor.alpha ?? 1]);
    },
    fromValues: function(values) {
      return Common.Color.parse(`lch(${functionParamsText(values)})`);
    }
  },
  [Common.Color.Format.OKLCH]: {
    label: "lchA",
    toValues: function(color) {
      const lchColor = color.as(Common.Color.Format.OKLCH);
      return roundAndStringify([lchColor.l, lchColor.c, lchColor.h, lchColor.alpha ?? 1]);
    },
    fromValues: function(values) {
      return Common.Color.parse(`oklch(${functionParamsText(values)})`);
    }
  },
  [Common.Color.Format.LAB]: {
    label: "labA",
    toValues: function(color) {
      const labColor = color.as(Common.Color.Format.LAB);
      return roundAndStringify([labColor.l, labColor.a, labColor.b, labColor.alpha ?? 1]);
    },
    fromValues: function(values) {
      return Common.Color.parse(`lab(${functionParamsText(values)})`);
    }
  },
  [Common.Color.Format.OKLAB]: {
    label: "labA",
    toValues: function(color) {
      const labColor = color.as(Common.Color.Format.OKLAB);
      return roundAndStringify([labColor.l, labColor.a, labColor.b, labColor.alpha ?? 1]);
    },
    fromValues: function(values) {
      return Common.Color.parse(`oklab(${functionParamsText(values)})`);
    }
  },
  [Common.Color.Format.SRGB]: {
    label: "RGBA",
    toValues: function(color) {
      const srgbColor = color.as(Common.Color.Format.SRGB);
      return roundAndStringify([srgbColor.p0, srgbColor.p1, srgbColor.p2, srgbColor.alpha ?? 1]);
    },
    fromValues: function(values) {
      return Common.Color.parse(`color(${Common.Color.Format.SRGB} ${functionParamsText(values)})`);
    }
  },
  [Common.Color.Format.SRGB_LINEAR]: {
    label: "RGBA",
    toValues: function(color) {
      const srgbLinearColor = color.as(Common.Color.Format.SRGB_LINEAR);
      return roundAndStringify(
        [srgbLinearColor.p0, srgbLinearColor.p1, srgbLinearColor.p2, srgbLinearColor.alpha ?? 1]
      );
    },
    fromValues: function(values) {
      return Common.Color.parse(`color(${Common.Color.Format.SRGB_LINEAR} ${functionParamsText(values)})`);
    }
  },
  [Common.Color.Format.DISPLAY_P3]: {
    label: "RGBA",
    toValues(color) {
      const displayP3Color = color.as(Common.Color.Format.DISPLAY_P3);
      return roundAndStringify([displayP3Color.p0, displayP3Color.p1, displayP3Color.p2, 1]);
    },
    fromValues(values) {
      return Common.Color.parse(`color(${Common.Color.Format.DISPLAY_P3} ${functionParamsText(values)})`);
    }
  },
  [Common.Color.Format.DISPLAY_P3_LINEAR]: {
    label: "RGBA",
    toValues: function(color) {
      const displayP3LinearColor = color.as(Common.Color.Format.DISPLAY_P3_LINEAR);
      return roundAndStringify([
        displayP3LinearColor.p0,
        displayP3LinearColor.p1,
        displayP3LinearColor.p2,
        displayP3LinearColor.alpha ?? 1
      ]);
    },
    fromValues: function(values) {
      return Common.Color.parse(`color(${Common.Color.Format.DISPLAY_P3_LINEAR} ${functionParamsText(values)})`);
    }
  },
  [Common.Color.Format.A98_RGB]: {
    label: "RGBA",
    toValues: function(color) {
      const a98Color = color.as(Common.Color.Format.A98_RGB);
      return roundAndStringify([a98Color.p0, a98Color.p1, a98Color.p2, a98Color.alpha ?? 1]);
    },
    fromValues: function(values) {
      return Common.Color.parse(`color(${Common.Color.Format.A98_RGB} ${functionParamsText(values)})`);
    }
  },
  [Common.Color.Format.PROPHOTO_RGB]: {
    label: "RGBA",
    toValues: function(color) {
      const proPhotoRGBColor = color.as(Common.Color.Format.PROPHOTO_RGB);
      return roundAndStringify(
        [proPhotoRGBColor.p0, proPhotoRGBColor.p1, proPhotoRGBColor.p2, proPhotoRGBColor.alpha ?? 1]
      );
    },
    fromValues: function(values) {
      return Common.Color.parse(`color(${Common.Color.Format.PROPHOTO_RGB} ${functionParamsText(values)})`);
    }
  },
  [Common.Color.Format.REC_2020]: {
    label: "RGBA",
    toValues: function(color) {
      const rec2020Color = color.as(Common.Color.Format.REC_2020);
      return roundAndStringify(
        [rec2020Color.p0, rec2020Color.p1, rec2020Color.p2, rec2020Color.alpha ?? 1]
      );
    },
    fromValues: function(values) {
      return Common.Color.parse(`color(${Common.Color.Format.REC_2020} ${functionParamsText(values)})`);
    }
  },
  [Common.Color.Format.XYZ]: {
    label: "xyzA",
    toValues: function(color) {
      const xyzColor = color.as(Common.Color.Format.XYZ);
      return roundAndStringify([xyzColor.p0, xyzColor.p1, xyzColor.p2, xyzColor.alpha ?? 1]);
    },
    fromValues: function(values) {
      return Common.Color.parse(`color(${Common.Color.Format.XYZ} ${functionParamsText(values)})`);
    }
  },
  [Common.Color.Format.XYZ_D50]: {
    label: "xyzA",
    toValues: function(color) {
      const xyzColor = color.as(Common.Color.Format.XYZ_D50);
      return roundAndStringify([xyzColor.p0, xyzColor.p1, xyzColor.p2, xyzColor.alpha ?? 1]);
    },
    fromValues: function(values) {
      return Common.Color.parse(`color(${Common.Color.Format.XYZ_D50} ${functionParamsText(values)})`);
    }
  },
  [Common.Color.Format.XYZ_D65]: {
    label: "xyzA",
    toValues: function(color) {
      const xyzColor = color.as(Common.Color.Format.XYZ_D65);
      return roundAndStringify([xyzColor.p0, xyzColor.p1, xyzColor.p2, xyzColor.alpha ?? 1]);
    },
    fromValues: function(values) {
      return Common.Color.parse(`color(${Common.Color.Format.XYZ_D65} ${functionParamsText(values)})`);
    }
  }
};

// ../../front_end/ui/legacy/components/color_picker/ContrastDetails.ts
var ContrastDetails_exports = {};
__export(ContrastDetails_exports, {
  ContrastDetails: () => ContrastDetails,
  DEFAULT_VIEW: () => DEFAULT_VIEW,
  Events: () => Events2
});
import "../../../kit/kit.js";
import "../../legacy.js";
import * as Common3 from "../../../../core/common/common.js";
import * as Host from "../../../../core/host/host.js";
import * as i18n from "../../../../core/i18n/i18n.js";
import * as Platform2 from "../../../../core/platform/platform.js";
import * as SDK from "../../../../core/sdk/sdk.js";
import { Directives, html, nothing, render } from "../../../lit/lit.js";
import * as Buttons from "../../../components/buttons/buttons.js";
import * as UIHelpers from "../../../helpers/helpers.js";
import * as UI from "../../legacy.js";

// ../../front_end/ui/legacy/components/color_picker/ContrastInfo.ts
var ContrastInfo_exports = {};
__export(ContrastInfo_exports, {
  ContrastInfo: () => ContrastInfo,
  Events: () => Events
});
import * as Common2 from "../../../../core/common/common.js";
var ContrastInfo = class extends Common2.ObjectWrapper.ObjectWrapper {
  #isNull = true;
  #isLoading = false;
  #contrastRatio = null;
  #contrastRatioAPCA = null;
  contrastRatioThresholds = null;
  #contrastRatioAPCAThreshold = 0;
  fgColor = null;
  #bgColor = null;
  #colorFormat;
  constructor(contrastInfo, isLoading = false) {
    super();
    this.#isLoading = isLoading && !contrastInfo;
    this.#applyContrastInfo(contrastInfo);
  }
  update(contrastInfo) {
    this.#isLoading = false;
    this.#applyContrastInfo(contrastInfo);
    this.dispatchEventToListeners("ContrastInfoUpdated" /* CONTRAST_INFO_UPDATED */);
  }
  isLoading() {
    return this.#isLoading;
  }
  #applyContrastInfo(contrastInfo) {
    this.#isNull = true;
    this.#contrastRatio = null;
    this.#contrastRatioAPCA = null;
    this.contrastRatioThresholds = null;
    this.#contrastRatioAPCAThreshold = 0;
    this.#bgColor = null;
    if (!contrastInfo || !contrastInfo.computedFontSize || !contrastInfo.computedFontWeight) {
      return;
    }
    this.#isNull = false;
    this.contrastRatioThresholds = Common2.ColorUtils.getContrastThreshold(contrastInfo.computedFontSize, contrastInfo.computedFontWeight);
    this.#contrastRatioAPCAThreshold = Common2.ColorUtils.getAPCAThreshold(contrastInfo.computedFontSize, contrastInfo.computedFontWeight);
    if (contrastInfo.backgroundColors?.length !== 1) {
      return;
    }
    const bgColorText = contrastInfo.backgroundColors[0];
    const bgColor = Common2.Color.parse(bgColorText)?.asLegacyColor();
    if (bgColor) {
      this.#setBgColor(bgColor);
    }
  }
  isNull() {
    return this.#isNull;
  }
  setColor(fgColor, colorFormat) {
    this.fgColor = fgColor;
    this.#colorFormat = colorFormat;
    this.updateContrastRatio();
    this.dispatchEventToListeners("ContrastInfoUpdated" /* CONTRAST_INFO_UPDATED */);
  }
  colorFormat() {
    return this.#colorFormat;
  }
  color() {
    return this.fgColor;
  }
  contrastRatio() {
    return this.#contrastRatio;
  }
  contrastRatioAPCA() {
    return this.#contrastRatioAPCA;
  }
  contrastRatioAPCAThreshold() {
    return this.#contrastRatioAPCAThreshold;
  }
  setBgColor(bgColor) {
    this.#setBgColor(bgColor);
    this.dispatchEventToListeners("ContrastInfoUpdated" /* CONTRAST_INFO_UPDATED */);
  }
  #setBgColor(bgColor) {
    this.#bgColor = bgColor;
    if (!this.fgColor) {
      return;
    }
    const fgRGBA = this.fgColor.rgba();
    if (bgColor.hasAlpha()) {
      const blendedRGBA = Common2.ColorUtils.blendColors(bgColor.rgba(), fgRGBA);
      this.#bgColor = new Common2.Color.Legacy(blendedRGBA, Common2.Color.Format.RGBA);
    }
    this.#contrastRatio = Common2.ColorUtils.contrastRatio(fgRGBA, this.#bgColor.rgba());
    this.#contrastRatioAPCA = Common2.ColorUtils.contrastRatioAPCA(this.fgColor.rgba(), this.#bgColor.rgba());
  }
  bgColor() {
    return this.#bgColor;
  }
  updateContrastRatio() {
    if (!this.#bgColor || !this.fgColor) {
      return;
    }
    this.#contrastRatio = Common2.ColorUtils.contrastRatio(this.fgColor.rgba(), this.#bgColor.rgba());
    this.#contrastRatioAPCA = Common2.ColorUtils.contrastRatioAPCA(this.fgColor.rgba(), this.#bgColor.rgba());
  }
  contrastRatioThreshold(level) {
    if (!this.contrastRatioThresholds) {
      return null;
    }
    return this.contrastRatioThresholds[level];
  }
};
var Events = /* @__PURE__ */ ((Events3) => {
  Events3["CONTRAST_INFO_UPDATED"] = "ContrastInfoUpdated";
  return Events3;
})(Events || {});

// ../../front_end/ui/legacy/components/color_picker/ContrastDetails.ts
var { classMap, styleMap } = Directives;
var UIStrings = {
  /**
   * @description Text displayed when no contrast information is available in the color picker.
   */
  noContrastInformationAvailable: "No contrast information available",
  /**
   * @description Label for the contrast ratio section in the contrast details of the color picker.
   */
  contrastRatio: "Contrast ratio",
  /**
   * @description Tooltip and title for the expand button in the contrast details of the color picker to show more details.
   */
  showMore: "Show more",
  /**
   * @description Prompt message in the contrast details of the color picker asking the user to pick a background color.
   */
  pickBackgroundColor: "Pick background color",
  /**
   * @description Tooltip and title for the eyedropper button in the contrast details of the color picker to pick a background color.
   */
  toggleBackgroundColorPicker: "Toggle background color picker",
  /**
   * @description Tooltip and accessible name for the button in the contrast details of the color picker to apply a suggested color to fix low contrast.
   * @example {rgba(0 0 0 / 100%) } PH1
   */
  useSuggestedColorStoFixLow: "Use suggested color {PH1}to fix low contrast",
  /**
   * @description Label for the APCA contrast ratio in the contrast details of the color picker.
   */
  apca: "APCA",
  /**
   * @description Label for the WCAG AA contrast threshold in the contrast details of the color picker.
   */
  aa: "AA",
  /**
   * @description Label prefixing a contrast threshold value with a colon in the contrast details of the color picker.
   * @example {3.0} PH1
   */
  placeholderWithColon: ": {PH1}",
  /**
   * @description Label for the WCAG AAA contrast threshold in the contrast details of the color picker.
   */
  aaa: "AAA",
  /**
   * @description Tooltip and title for the expand button in the contrast details of the color picker to show fewer details.
   */
  showLess: "Show less"
};
var str_ = i18n.i18n.registerUIStrings("ui/legacy/components/color_picker/ContrastDetails.ts", UIStrings);
var i18nString = i18n.i18n.getLocalizedString.bind(void 0, str_);
var DEFAULT_VIEW = (input, output, target) => {
  const contrastInfoNotAvailable = html`<div class="no-contrast-info-available">${i18nString(UIStrings.noContrastInformationAvailable)}</div>`;
  switch (input.state) {
    case "loading":
      render(nothing, target, { container: { classes: ["flex-none", "spectrum-contrast-details", "collapsed"] } });
      return;
    case "unavailable":
      render(contrastInfoNotAvailable, target, { container: { classes: ["flex-none"] } });
      return;
    case "loaded":
      break;
    default:
      Platform2.assertNever(input, `Unexpected contrast details state: ${JSON.stringify(input)}`);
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
  const checkmarkIcon = html`<devtools-icon name="checkmark"></devtools-icon>`;
  const noIcon = html`<devtools-icon name="clear" class="small"></devtools-icon>`;
  const classes = {
    "spectrum-contrast-details": true,
    collapsed: !input.expanded,
    "contrast-fail": input.contrastRatio !== null && (input.useAPCA ? !input.apca?.passes : !input.aa?.passes)
  };
  render(html`
    <div @click=${toggleExpanded}>
      <div class="container">
        ${i18nString(UIStrings.contrastRatio)}
        <span class=${classMap({
    "contrast-details-value": true,
    "contrast-unknown": input.contrastRatio === null,
    "contrast-aa": Boolean(input.useAPCA ? input.apca?.passes : input.aa?.passes && !input.aaa?.passes),
    "contrast-aaa": Boolean(input.aaa?.passes)
  })}>
          <span>${input.contrastRatio === null ? nothing : input.useAPCA ? `${Platform2.NumberUtilities.floor(input.contrastRatio, 2)}%` : Platform2.NumberUtilities.floor(input.contrastRatio, 2)}</span>
          <devtools-icon name="checkmark" class="checkmark" @click=${showHelp}></devtools-icon>
          <devtools-icon name="check-double" class="check-double" @click=${showHelp}></devtools-icon>
          <devtools-icon name="clear" class="clear" @click=${showHelp}></devtools-icon>
        </span>
        <devtools-toolbar class="expand">
          <devtools-button
              class="toolbar-button"
              .iconName=${input.expanded ? "chevron-up" : "chevron-down"}
              .variant=${Buttons.Button.Variant.TOOLBAR}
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
        ${!input.useAPCA ? html`
          <div class="contrast-threshold">
            <div class="contrast-pass-fail">
              ${input.aa ? html`
                <span class="contrast-link-label" @click=${showHelp}>${i18nString(UIStrings.aa)}</span>
                <span>${i18nString(UIStrings.placeholderWithColon, { PH1: input.aa.threshold.toFixed(1) })}</span>
                ${input.aa.passes ? checkmarkIcon : html`${noIcon}${createFixColorButton(input.onSuggestColor, input.aa.suggestedColor, input.targetColorFormat)}`}
              ` : nothing}
            </div>
          </div>
          <div class="contrast-threshold">
            <div class="contrast-pass-fail">
              ${input.aaa ? html`
                <span class="contrast-link-label" @click=${showHelp}>${i18nString(UIStrings.aaa)}</span>
                <span>${i18nString(UIStrings.placeholderWithColon, { PH1: input.aaa.threshold.toFixed(1) })}</span>
                ${input.aaa.passes ? checkmarkIcon : html`${noIcon}${createFixColorButton(input.onSuggestColor, input.aaa.suggestedColor, input.targetColorFormat)}`}
              ` : nothing}
            </div>
          </div>
        ` : html`
          <div class="contrast-threshold">
            <div class="contrast-pass-fail">
              ${input.apca ? html`
                <span class="contrast-link-label" @click=${showHelp}>${i18nString(UIStrings.apca)}</span>
                ${input.apca.threshold !== null ? html`<span>: ${input.apca.threshold.toFixed(2)}%</span>` : nothing}
                ${input.apca.passes ? checkmarkIcon : html`${noIcon}${createFixColorButton(input.onSuggestColor, input.apca.suggestedColor, input.targetColorFormat)}`}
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
              .iconName=${"color-picker"}
              .toggledIconName=${"color-picker-filled"}
              .toggleType=${Buttons.Button.ToggleType.PRIMARY}
              .variant=${Buttons.Button.Variant.ICON_TOGGLE}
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
    "swatch-inner-white": !input.bgColor || input.bgColor.as(Common3.Color.Format.HSL).l > 0.9
  })}>
          <span class="swatch-inner" style=${styleMap({
    "background-color": input.bgColor?.asString(Common3.Color.Format.RGBA)
  })}></span>
          <div class="text-preview" style=${styleMap({
    color: input.bgColor ? input.fgColor?.asString(Common3.Color.Format.RGBA) : void 0
  })}>Aa</div>
        </span>
      </div>
    </div>
    ${input.contrastRatio === null ? contrastInfoNotAvailable : nothing}
  `, target, { container: { classes } });
};
function createFixColorButton(onSuggestColor, suggestedColor, targetColorFormat) {
  if (!suggestedColor) {
    return nothing;
  }
  const formattedColor = suggestedColor.asString(targetColorFormat);
  const suggestedColorString = formattedColor ? formattedColor + " " : "";
  const label = i18nString(UIStrings.useSuggestedColorStoFixLow, { PH1: suggestedColorString });
  return html`
    <button
        class="contrast-fix-button"
        aria-label=${label}
        title=${label}
        tabindex="0"
        style=${styleMap({ "background-color": suggestedColorString })}
        @click=${() => onSuggestColor(suggestedColor)}>
    </button>
  `;
}
var ContrastDetailsBase = Common3.ObjectWrapper.eventMixin(UI.Widget.Widget);
var ContrastDetails = class extends ContrastDetailsBase {
  #contrastInfo;
  #expanded = false;
  #view;
  #colorPickerActive = false;
  #expanderId = UI.ARIAUtils.nextId("ariaElement");
  constructor(target, view = DEFAULT_VIEW) {
    super(target);
    this.#view = view;
  }
  wasShown() {
    super.wasShown();
    this.#contrastInfo?.addEventListener("ContrastInfoUpdated" /* CONTRAST_INFO_UPDATED */, this.requestUpdate, this);
    this.requestUpdate();
  }
  willHide() {
    super.willHide();
    this.#contrastInfo?.removeEventListener("ContrastInfoUpdated" /* CONTRAST_INFO_UPDATED */, this.requestUpdate, this);
    this.stopPickingColor();
  }
  performUpdate() {
    if (!this.#contrastInfo) {
      return;
    }
    if (this.#contrastInfo.isLoading()) {
      this.#view({ state: "loading" }, void 0, this.contentElement);
      return;
    }
    if (this.#contrastInfo.isNull()) {
      this.#stopPickingColorWithoutUpdate();
      this.#view({ state: "unavailable" }, void 0, this.contentElement);
      return;
    }
    const useAPCA = this.#useAPCA();
    const fgColor = this.#contrastInfo.color();
    const bgColor = this.#contrastInfo.bgColor();
    const contrastRatio = fgColor && bgColor ? useAPCA ? this.#contrastInfo.contrastRatioAPCA() : this.#contrastInfo.contrastRatio() : null;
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
          suggestedColor: passes ? void 0 : this.#computeSuggestedColor("apca") ?? void 0
        };
      } else {
        const aaThreshold = this.#contrastInfo.contrastRatioThreshold("aa") || 0;
        const passesAA = contrastRatio >= aaThreshold;
        aa = {
          threshold: aaThreshold,
          passes: passesAA,
          suggestedColor: passesAA ? void 0 : this.#computeSuggestedColor("aa") ?? void 0
        };
        const aaaThreshold = this.#contrastInfo.contrastRatioThreshold("aaa") || 0;
        const passesAAA = contrastRatio >= aaaThreshold;
        aaa = {
          threshold: aaaThreshold,
          passes: passesAAA,
          suggestedColor: passesAAA ? void 0 : this.#computeSuggestedColor("aaa") ?? void 0
        };
      }
    }
    this.#view(
      {
        state: "loaded",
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
        aaa
      },
      void 0,
      this.contentElement
    );
  }
  #useAPCA() {
    return Common3.Settings.Settings.instance().resolve(SDK.SDKSettings.apcaSettingDescriptor).get();
  }
  #computeSuggestedColor(threshold) {
    const fgColor = this.#contrastInfo?.color();
    const bgColor = this.#contrastInfo?.bgColor();
    if (!this.#contrastInfo || !fgColor || !bgColor) {
      return;
    }
    if (threshold === "apca") {
      const requiredContrast2 = this.#contrastInfo.contrastRatioAPCAThreshold();
      if (requiredContrast2 === null) {
        return;
      }
      return Common3.Color.findFgColorForContrastAPCA(fgColor, bgColor, requiredContrast2 + 1);
    }
    const requiredContrast = this.#contrastInfo.contrastRatioThreshold(threshold);
    if (!requiredContrast) {
      return;
    }
    return Common3.Color.findFgColorForContrast(fgColor, bgColor, requiredContrast + 0.1);
  }
  get contrastInfo() {
    return this.#contrastInfo;
  }
  set contrastInfo(val) {
    if (this.#contrastInfo === val) {
      return;
    }
    if (this.isShowing()) {
      this.#contrastInfo?.removeEventListener("ContrastInfoUpdated" /* CONTRAST_INFO_UPDATED */, this.requestUpdate, this);
    }
    this.#contrastInfo = val;
    if (this.isShowing()) {
      this.#contrastInfo.addEventListener("ContrastInfoUpdated" /* CONTRAST_INFO_UPDATED */, this.requestUpdate, this);
    }
    this.requestUpdate();
  }
  #onSuggestColor = (color) => {
    this.dispatchEventToListeners("color-suggested" /* COLOR_SUGGESTED */, color);
  };
  #showHelp = () => {
    UIHelpers.openInNewTab("https://web.dev/color-and-contrast-accessibility/");
  };
  #toggleColorPicker = () => {
    if (this.#colorPickerActive) {
      this.stopPickingColor();
    } else {
      this.startPickingColor();
    }
  };
  get #contrastUnknown() {
    const isAPCAEnabled = this.#useAPCA();
    return !this.#contrastInfo?.color() || !this.#contrastInfo.bgColor() || (isAPCAEnabled ? this.#contrastInfo.contrastRatioAPCA() === null : this.#contrastInfo.contrastRatio() === null);
  }
  #toggleExpanded = () => {
    this.#expanded = !this.#expanded;
    if (this.#expanded) {
      this.dispatchEventToListeners("main-color-picker-toggled" /* MAIN_COLOR_PICKER_TOGGLED */, false);
      if (this.#contrastUnknown) {
        this.startPickingColor();
      }
    } else {
      this.stopPickingColor();
    }
    this.dispatchEventToListeners("expansion-changed" /* EXPANSION_CHANGED */, this.#expanded);
    this.requestUpdate();
  };
  collapse() {
    this.#expanded = false;
    this.stopPickingColor();
    this.dispatchEventToListeners("main-color-picker-toggled" /* MAIN_COLOR_PICKER_TOGGLED */, false);
    this.requestUpdate();
  }
  expanded() {
    return this.#expanded;
  }
  startPickingColor() {
    if (this.#colorPickerActive) {
      return;
    }
    this.dispatchEventToListeners(
      "background-color-picker-will-be-toggled" /* BACKGROUND_COLOR_PICKER_WILL_BE_TOGGLED */,
      /* enabled*/
      true
    );
    this.#colorPickerActive = true;
    Host.InspectorFrontendHost.InspectorFrontendHostInstance.setEyeDropperActive(
      /* enabled=*/
      true
    );
    Host.InspectorFrontendHost.InspectorFrontendHostInstance.events.addEventListener(
      Host.InspectorFrontendHostAPI.Events.EyeDropperPickedColor,
      this.#bgColorPicked,
      this
    );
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
    Host.InspectorFrontendHost.InspectorFrontendHostInstance.setEyeDropperActive(
      /* enabled*/
      false
    );
    this.dispatchEventToListeners(
      "background-color-picker-will-be-toggled" /* BACKGROUND_COLOR_PICKER_WILL_BE_TOGGLED */,
      /* enabled*/
      false
    );
    Host.InspectorFrontendHost.InspectorFrontendHostInstance.events.removeEventListener(
      Host.InspectorFrontendHostAPI.Events.EyeDropperPickedColor,
      this.#bgColorPicked,
      this
    );
    return true;
  }
  #bgColorPicked({
    data: rgbColor
  }) {
    const rgba = [rgbColor.r, rgbColor.g, rgbColor.b, (rgbColor.a / 2.55 | 0) / 100];
    const color = Common3.Color.Legacy.fromRGBA(rgba);
    this.contrastInfo?.setBgColor(color);
    this.stopPickingColor();
    Host.InspectorFrontendHost.InspectorFrontendHostInstance.bringToFront();
  }
};
var Events2 = /* @__PURE__ */ ((Events3) => {
  Events3["BACKGROUND_COLOR_PICKER_WILL_BE_TOGGLED"] = "background-color-picker-will-be-toggled";
  Events3["MAIN_COLOR_PICKER_TOGGLED"] = "main-color-picker-toggled";
  Events3["COLOR_SUGGESTED"] = "color-suggested";
  Events3["EXPANSION_CHANGED"] = "expansion-changed";
  return Events3;
})(Events2 || {});

// ../../front_end/ui/legacy/components/color_picker/ContrastOverlay.ts
var ContrastOverlay_exports = {};
__export(ContrastOverlay_exports, {
  ContrastOverlay: () => ContrastOverlay,
  ContrastRatioLineBuilder: () => ContrastRatioLineBuilder
});
import * as Common4 from "../../../../core/common/common.js";
import * as SDK2 from "../../../../core/sdk/sdk.js";
import * as UI2 from "../../legacy.js";
var ContrastOverlay = class {
  contrastInfo;
  visible;
  contrastRatioSVG;
  contrastRatioLines;
  width;
  height;
  contrastRatioLineBuilder;
  contrastRatioLinesThrottler;
  drawContrastRatioLinesBound;
  constructor(contrastInfo, colorElement) {
    this.contrastInfo = contrastInfo;
    this.visible = false;
    this.contrastRatioSVG = UI2.UIUtils.createSVGChild(colorElement, "svg", "spectrum-contrast-container fill");
    this.contrastRatioLines = /* @__PURE__ */ new Map();
    if (Common4.Settings.Settings.instance().resolve(SDK2.SDKSettings.apcaSettingDescriptor).get()) {
      this.contrastRatioLines.set(
        "APCA",
        UI2.UIUtils.createSVGChild(this.contrastRatioSVG, "path", "spectrum-contrast-line")
      );
    } else {
      this.contrastRatioLines.set(
        "aa",
        UI2.UIUtils.createSVGChild(this.contrastRatioSVG, "path", "spectrum-contrast-line")
      );
      this.contrastRatioLines.set(
        "aaa",
        UI2.UIUtils.createSVGChild(this.contrastRatioSVG, "path", "spectrum-contrast-line")
      );
    }
    this.width = 0;
    this.height = 0;
    this.contrastRatioLineBuilder = new ContrastRatioLineBuilder(this.contrastInfo);
    this.contrastRatioLinesThrottler = new Common4.Throttler.Throttler(0);
    this.drawContrastRatioLinesBound = this.drawContrastRatioLines.bind(this);
    this.contrastInfo.addEventListener("ContrastInfoUpdated" /* CONTRAST_INFO_UPDATED */, this.update.bind(this));
  }
  update() {
    if (this.contrastInfo.isNull()) {
      this.#clearContrastRatioLines();
      return;
    }
    if (!this.visible) {
      return;
    }
    const isAPCA = Common4.Settings.Settings.instance().resolve(SDK2.SDKSettings.apcaSettingDescriptor).get();
    if (isAPCA && this.contrastInfo.contrastRatioAPCA() === null || !this.contrastInfo.contrastRatio()) {
      this.#clearContrastRatioLines();
      return;
    }
    void this.contrastRatioLinesThrottler.schedule(this.drawContrastRatioLinesBound);
  }
  #clearContrastRatioLines() {
    for (const element of this.contrastRatioLines.values()) {
      element.removeAttribute("d");
    }
  }
  setDimensions(width, height) {
    this.width = width;
    this.height = height;
    this.update();
  }
  setVisible(visible) {
    this.visible = visible;
    this.contrastRatioSVG.classList.toggle("hidden", !visible);
    this.update();
  }
  async drawContrastRatioLines() {
    for (const [level, element] of this.contrastRatioLines) {
      const path = this.contrastRatioLineBuilder.drawContrastRatioLine(this.width, this.height, level);
      if (path) {
        element.setAttribute("d", path);
      } else {
        element.removeAttribute("d");
      }
    }
  }
};
var ContrastRatioLineBuilder = class {
  contrastInfo;
  constructor(contrastInfo) {
    this.contrastInfo = contrastInfo;
  }
  drawContrastRatioLine(width, height, level) {
    const isAPCA = Common4.Settings.Settings.instance().resolve(SDK2.SDKSettings.apcaSettingDescriptor).get();
    const requiredContrast = isAPCA ? this.contrastInfo.contrastRatioAPCAThreshold() : this.contrastInfo.contrastRatioThreshold(level);
    if (!width || !height || requiredContrast === null) {
      return null;
    }
    const dS = 0.02;
    const H = 0;
    const S = 1;
    const V = 2;
    const A = 3;
    const color = this.contrastInfo.color();
    const bgColor = this.contrastInfo.bgColor();
    if (!color || !bgColor) {
      return null;
    }
    const fgRGBA = color.rgba();
    const fgHSVA = color.as(Common4.Color.Format.HSL).hsva();
    const bgRGBA = bgColor.rgba();
    const bgLuminance = Common4.ColorUtils.luminance(bgRGBA);
    let blendedRGBA = Common4.ColorUtils.blendColors(fgRGBA, bgRGBA);
    const fgLuminance = Common4.ColorUtils.luminance(blendedRGBA);
    const fgIsLighter = fgLuminance > bgLuminance;
    const desiredLuminance = isAPCA ? Common4.ColorUtils.desiredLuminanceAPCA(bgLuminance, requiredContrast, fgIsLighter) : Common4.Color.desiredLuminance(bgLuminance, requiredContrast, fgIsLighter);
    if (isAPCA && Math.abs(Math.round(Common4.ColorUtils.contrastRatioByLuminanceAPCA(desiredLuminance, bgLuminance))) < requiredContrast) {
      return null;
    }
    let lastV = fgHSVA[V];
    let currentSlope = 0;
    const candidateHSVA = [fgHSVA[H], 0, 0, fgHSVA[A]];
    let pathBuilder = [];
    const candidateRGBA = Common4.Color.hsva2rgba(candidateHSVA);
    blendedRGBA = Common4.ColorUtils.blendColors(candidateRGBA, bgRGBA);
    let candidateLuminance = (candidateHSVA2) => {
      return Common4.ColorUtils.luminance(
        Common4.ColorUtils.blendColors(Common4.Color.Legacy.fromHSVA(candidateHSVA2).rgba(), bgRGBA)
      );
    };
    if (Common4.Settings.Settings.instance().resolve(SDK2.SDKSettings.apcaSettingDescriptor).get()) {
      candidateLuminance = (candidateHSVA2) => {
        return Common4.ColorUtils.luminanceAPCA(
          Common4.ColorUtils.blendColors(Common4.Color.Legacy.fromHSVA(candidateHSVA2).rgba(), bgRGBA)
        );
      };
    }
    let s;
    for (s = 0; s < 1 + dS; s += dS) {
      s = Math.min(1, s);
      candidateHSVA[S] = s;
      candidateHSVA[V] = lastV + currentSlope * dS;
      const v = Common4.Color.approachColorValue(candidateHSVA, V, desiredLuminance, candidateLuminance);
      if (v === null) {
        break;
      }
      currentSlope = s === 0 ? 0 : (v - lastV) / dS;
      lastV = v;
      pathBuilder.push(pathBuilder.length ? "L" : "M");
      pathBuilder.push((s * width).toFixed(2));
      pathBuilder.push(((1 - v) * height).toFixed(2));
    }
    if (s < 1 + dS) {
      s -= dS;
      candidateHSVA[V] = 1;
      s = Common4.Color.approachColorValue(candidateHSVA, S, desiredLuminance, candidateLuminance);
      if (s !== null) {
        pathBuilder = pathBuilder.concat(["L", (s * width).toFixed(2), "-0.1"]);
      }
    }
    if (pathBuilder.length === 0) {
      return null;
    }
    return pathBuilder.join(" ");
  }
};

// ../../front_end/ui/legacy/components/color_picker/FormatPickerContextMenu.ts
var FormatPickerContextMenu_exports = {};
__export(FormatPickerContextMenu_exports, {
  FormatPickerContextMenu: () => FormatPickerContextMenu
});
import * as Common5 from "../../../../core/common/common.js";
import * as i18n3 from "../../../../core/i18n/i18n.js";
import * as UI3 from "../../legacy.js";
var UIStrings2 = {
  /**
   * @description Warning item in the color format picker context menu indicating that converting to a narrower gamut will cause color shifts.
   */
  colorShiftWarning: "\u26A0\uFE0F Conversion to a narrow gamut will cause color shifts"
};
var str_2 = i18n3.i18n.registerUIStrings("ui/legacy/components/color_picker/FormatPickerContextMenu.ts", UIStrings2);
var i18nString2 = i18n3.i18n.getLocalizedString.bind(void 0, str_2);
var FormatPickerContextMenu = class {
  #color;
  constructor(color) {
    this.#color = color;
  }
  async show(e, onSelect) {
    const {
      resolve,
      promise: showPromise
    } = Promise.withResolvers();
    const legacyFormats = [
      Common5.Color.Format.HEX,
      Common5.Color.Format.HEXA,
      Common5.Color.Format.RGB,
      Common5.Color.Format.RGBA,
      Common5.Color.Format.HSL,
      Common5.Color.Format.HWB
    ];
    const modernFormats = [
      Common5.Color.Format.LCH,
      Common5.Color.Format.OKLCH,
      Common5.Color.Format.LAB,
      Common5.Color.Format.OKLAB,
      Common5.Color.Format.SRGB,
      Common5.Color.Format.SRGB_LINEAR,
      Common5.Color.Format.DISPLAY_P3,
      Common5.Color.Format.DISPLAY_P3_LINEAR,
      Common5.Color.Format.A98_RGB,
      Common5.Color.Format.PROPHOTO_RGB,
      Common5.Color.Format.REC_2020,
      Common5.Color.Format.XYZ,
      Common5.Color.Format.XYZ_D50,
      Common5.Color.Format.XYZ_D65
    ];
    const menu = new UI3.ContextMenu.ContextMenu(e, { onSoftMenuClosed: () => resolve() });
    const disclamerSection = menu.section("disclaimer");
    const legacySection = menu.section("legacy");
    const wideSection = menu.section("wide");
    const colorFunctionSection = menu.section("color-function").appendSubMenuItem("color()", false, "color").section();
    let hasGamutClipped = false;
    if (!(this.#color instanceof Common5.Color.Nickname)) {
      const nickname = this.#color.asLegacyColor().nickname();
      if (nickname) {
        hasGamutClipped ||= nickname.isGamutClipped();
        this.addColorToSection(nickname, legacySection, onSelect);
      }
    }
    if (!(this.#color instanceof Common5.Color.ShortHex)) {
      const shortHex = this.#color.as((this.#color.alpha ?? 1) === 1 ? Common5.Color.Format.HEX : Common5.Color.Format.HEXA).shortHex();
      if (shortHex) {
        hasGamutClipped ||= shortHex.isGamutClipped();
        this.addColorToSection(shortHex, legacySection, onSelect);
      }
    }
    for (const format of [...legacyFormats, ...modernFormats]) {
      if (format === this.#color.format()) {
        continue;
      }
      const newColor = this.#color.as(format);
      const section2 = legacyFormats.includes(format) ? legacySection : newColor instanceof Common5.Color.ColorFunction ? colorFunctionSection : wideSection;
      hasGamutClipped ||= newColor.isGamutClipped();
      this.addColorToSection(newColor, section2, onSelect);
    }
    if (hasGamutClipped) {
      disclamerSection.appendItem(i18nString2(UIStrings2.colorShiftWarning), () => {
      }, { disabled: true });
    }
    await menu.show();
    await showPromise;
  }
  addColorToSection(newColor, section2, onSelect) {
    if (newColor instanceof Common5.Color.Legacy) {
      const originalHasAlpha = (this.#color.alpha ?? 1) !== 1;
      const isAlphaFormat = newColor.alpha !== null;
      if (isAlphaFormat !== originalHasAlpha) {
        return;
      }
    }
    const label = newColor.isGamutClipped() ? newColor.asString() + " \u26A0\uFE0F" : newColor.asString();
    if (!label) {
      return;
    }
    const handler = () => onSelect(newColor);
    section2.appendItem(label, handler, { jslogContext: newColor.isGamutClipped() ? "color" : "clipped-color" });
  }
};

// ../../front_end/ui/legacy/components/color_picker/Spectrum.ts
var Spectrum_exports = {};
__export(Spectrum_exports, {
  ChangeSource: () => ChangeSource,
  ColorChangedEvent: () => ColorChangedEvent,
  MaterialPalette: () => MaterialPalette,
  PaletteGenerator: () => PaletteGenerator,
  SizeChangedEvent: () => SizeChangedEvent,
  Spectrum: () => Spectrum
});
import "../../legacy.js";
import * as Common6 from "../../../../core/common/common.js";
import * as Host2 from "../../../../core/host/host.js";
import * as i18n5 from "../../../../core/i18n/i18n.js";
import * as Platform3 from "../../../../core/platform/platform.js";
import * as SDK3 from "../../../../core/sdk/sdk.js";
import * as TextUtils from "../../../../core/text_utils/text_utils.js";
import * as SrgbOverlay from "../../../components/srgb_overlay/srgb_overlay.js";
import { Icon } from "../../../kit/kit.js";
import { Directives as Directives2, html as html2, render as render2 } from "../../../lit/lit.js";
import * as VisualLogging from "../../../visual_logging/visual_logging.js";
import * as UI4 from "../../legacy.js";

// gen/front_end/ui/legacy/components/color_picker/spectrum.css.js
var spectrum_css_default = `/*
 * Copyright 2021 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

/* https://github.com/bgrins/spectrum */

:host {
  width: var(--sys-size-28);
  height: var(--sys-size-31);
  user-select: none;
  overflow: hidden;
}

.spectrum-color {
  position: relative;
  width: 100%;
  height: var(--sys-size-21);
  border-radius: var(--sys-size-2) var(--sys-size-2) 0 0;
  overflow: hidden;
  flex: none;
  touch-action: none;
}

.spectrum-dragger,
.spectrum-slider {
  user-select: none;
}

.spectrum-dragger {
  border-radius: var(--sys-shape-corner-medium-small);
  height: var(--sys-size-6);
  width: var(--sys-size-6);
  border: var(--sys-size-1) solid var(--sys-color-surface);
  cursor: move;
  z-index: 1;
  position: absolute;
  top: 0;
  left: 0;
  background: var(--sys-color-inverse-surface);
  box-shadow: var(--drop-shadow);
}

.spectrum-slider {
  position: absolute;
  top: calc(-1 * var(--sys-size-1));
  cursor: ew-resize;
  width: var(--sys-size-7);
  height: var(--sys-size-7);
  border-radius: var(--sys-shape-corner-full);
  background-color: var(--sys-color-neutral-container);
  box-shadow: var(--drop-shadow);
}

.spectrum-color:focus .spectrum-dragger {
  border: var(--sys-size-1) solid var(--sys-color-state-focus-ring);
}

.spectrum-tools {
  /* Below swatch and sliders: swatch top + swatch height + vertical gap */
  --spectrum-text-top: calc(var(--sys-size-8) + var(--sys-size-13) + var(--sys-size-6));

  position: relative;
  height: var(--sys-size-20);
  width: 100%;
  flex: none;
}

.spectrum-hue {
  top: var(--sys-size-8);
  /* stylelint-disable-next-line plugin/use_theme_colors */
  background: linear-gradient(to left in hsl longer hue, #f00 0 100%);
}

.spectrum-hue.display-p3 {
  background: linear-gradient(
    to left in hsl longer hue,
    color(display-p3 1 0 0) 0 100%
  );
}

.spectrum-alpha {
  /* Align below hue slider: hue top + hue height + gap */
  top: calc(var(--sys-size-8) + var(--sys-size-6) + var(--sys-size-5));
  background-image: var(--image-file-checker);
  background-size: var(--sys-size-6) var(--sys-size-6);
}

.spectrum-alpha-background {
  height: 100%;
  border-radius: var(--sys-size-2);
}

.spectrum-hue,
.spectrum-alpha {
  position: absolute;
  /* Position to the right of .swatch: swatch left + swatch width + gap */
  left: calc(var(--sys-size-15) + var(--sys-size-13) + var(--sys-size-6));
  right: var(--sys-size-8);
  height: var(--sys-size-6);
  border-radius: var(--sys-size-2);
  touch-action: none;
}

.spectrum-hue:focus-visible .spectrum-slider,
.spectrum-alpha:focus-visible .spectrum-slider {
  border: var(--sys-size-1) solid var(--sys-color-state-focus-ring);
}

.spectrum-sat {
  /* stylelint-disable-next-line plugin/use_theme_colors */
  background-image: linear-gradient(to right, #fff, rgb(204 154 129 / 0%));
}

.spectrum-val {
  /* stylelint-disable-next-line plugin/use_theme_colors */
  background-image: linear-gradient(to top, #000, rgb(204 154 129 / 0%));
}

.spectrum-contrast-details {
  position: relative;
  background-color: var(--sys-color-cdt-base-container);
  width: 100%;
  height: var(--sys-size-19);
  top: 0;
  font-size: var(--sys-typescale-body3-size);
  color: var(--sys-color-on-surface);
  border-top: var(--sys-size-1) solid var(--sys-color-divider);
  line-height: initial;
  overflow: hidden;
  flex: none;
}

.spectrum-contrast-details.collapsed {
  height: var(--sys-size-13);
  flex: none;
}

.spectrum-contrast-details:has(.no-contrast-info-available) {
  height: auto;
}

.spectrum-contrast-details devtools-toolbar.expand {
  position: absolute;
  right: var(--sys-size-4);
  top: var(--sys-size-2);
  margin: 0;
}

.spectrum-contrast-details div.container {
  margin: var(--sys-size-4) var(--sys-size-6);
}

.spectrum-contrast-details .expanded-details {
  display: flex;
  margin: var(--sys-size-5) var(--sys-size-6) 0 var(--sys-size-3);
  min-height: var(--sys-size-14);
}

.spectrum-contrast-details.collapsed .expanded-details {
  display: none;
}

.contrast-pass-fail {
  margin-left: 0.5em;
  display: flex;
  align-items: center;
}

.contrast-choose-bg-color {
  margin: var(--sys-size-5) 0 0 var(--sys-size-4);
  font-style: italic;
}

.spectrum-contrast-details .contrast-choose-bg-color,
.spectrum-contrast-details .contrast-thresholds {
  width: var(--sys-size-22);
}

.contrast-threshold:first-child {
  margin-bottom: var(--sys-size-3);
}

.contrast-fix-button {
  cursor: pointer;
  font-size: var(--sys-typescale-body3-size);
  padding: 0;
  margin: 0 0 0 var(--sys-size-5);
  background: 0;
  width: var(--sys-size-6);
  height: var(--sys-size-6);
  border: var(--sys-size-1) solid var(--sys-color-neutral-outline);
  display: inline-block;
  position: relative;
}

.contrast-fix-button::after {
  content: ' ';
  width: var(--sys-size-6);
  height: var(--sys-size-6);
  background-image: var(--image-file-refresh);
  background-size: contain;
  position: absolute;
  left: var(--sys-size-4);
  top: var(--sys-size-3);
  background-color: var(--sys-color-cdt-base-container);
  border-radius: var(--sys-shape-corner-full);
}

.contrast-fix-button:hover,
.contrast-fix-button:focus {
  border: var(--sys-size-1) solid var(--sys-color-state-focus-ring);
  transform: scale(1.2);
}

.contrast-link-label {
  cursor: pointer;
}

.contrast-link-label:hover {
  text-decoration: underline;
}

.spectrum-contrast-details .background-color {
  position: absolute;
  flex: none;
  right: var(--sys-size-6);
}

.spectrum-eye-dropper {
  width: var(--sys-size-13);
  height: var(--sys-size-11);
  position: relative;
  left: var(--sys-size-5);
  top: var(--sys-size-9);
  cursor: pointer;
}

.spectrum-contrast-details .spectrum-eye-dropper {
  top: var(--sys-size-3);
  /* Position to the left of .swatch.contrast: swatch width + gap */
  right: calc(var(--sys-size-13) + var(--sys-size-3));
  position: absolute;
  left: auto;
}

.contrast-details-value {
  color: var(--sys-color-on-surface);
  margin: var(--sys-size-1) var(--sys-size-3);
  user-select: text;
}

.contrast-pass-fail devtools-icon {
  margin-left: var(--sys-size-3);
}

.contrast-details-value devtools-icon {
  display: none;
  margin-left: var(--sys-size-3);
  color: var(--sys-color-on-surface);
}

.spectrum-contrast-details .toolbar-state-on devtools-icon {
  color: var(--sys-color-token-subtle);
}

devtools-icon.clear {
  transform: scale(0.7);
  color: var(--icon-error);
}

devtools-icon.checkmark,
devtools-icon.check-double {
  color: var(--icon-checkmark-green);
}

.spectrum-contrast-details .contrast-details-value.contrast-unknown {
  background-color: var(--sys-color-cdt-base-container);
  color: var(--sys-color-on-surface);
  width: 3em;
  text-align: center;
}

.contrast-details-value .clear,
.contrast-details-value .checkmark,
.contrast-details-value .check-double {
  cursor: pointer;
  vertical-align: calc(-1 * var(--sys-size-3));
}

.spectrum-contrast-details.contrast-fail .contrast-details-value .clear,
.contrast-details-value.contrast-aa .checkmark,
.contrast-details-value.contrast-aaa .check-double {
  display: inline-block;
}

.swatch {
  width: var(--sys-size-13);
  height: var(--sys-size-13);
  margin: 0;
  position: absolute;
  top: var(--sys-size-8);
  left: var(--sys-size-15);
  background-image: var(--image-file-checker);
  border-radius: var(--sys-shape-corner-medium);
}

.swatch-inner,
.swatch-overlay {
  position: absolute;
  width: 100%;
  height: 100%;
  display: inline-block;
  border-radius: var(--sys-shape-corner-medium);
}

.swatch-inner-white {
  border: var(--sys-size-1) solid var(--sys-color-neutral-outline);
}

.swatch-overlay {
  cursor: pointer;
  opacity: 0%;
  padding: var(--sys-size-3);
}

.swatch-overlay:hover,
.swatch-overlay:focus-visible {
  background-color: color-mix(in srgb, var(--sys-color-inverse-surface) 30%, transparent);
  opacity: 100%;
}

.swatch-overlay:active {
  background-color: color-mix(in srgb, var(--sys-color-inverse-surface) 50%, transparent);
}

devtools-icon.copy-color-icon {
  color: var(--sys-color-cdt-base-container);
  margin-top: var(--sys-size-2);
  margin-left: var(--sys-size-2);
}

.spectrum-text {
  position: absolute;
  top: var(--spectrum-text-top);
  left: var(--sys-size-8);
  /* 4 channel inputs + 3 inter-input gaps */
  width: calc(4 * var(--sys-size-14) + 3 * var(--sys-size-4));
}

.spectrum-text-value {
  display: inline-block;
  width: var(--sys-size-14);
  overflow: hidden;
  text-align: center;
  margin-right: var(--sys-size-4);
  line-height: var(--sys-size-9);
  padding: 0;
  color: var(--sys-color-on-surface);
  border: var(--sys-size-1) solid var(--sys-color-neutral-outline);
  white-space: nowrap;
}

.spectrum-text-value:last-of-type {
  margin-right: 0;
}

.spectrum-text-label {
  /* Channel input width + inter-input gap minus character width */
  letter-spacing: calc(var(--sys-size-14) + var(--sys-size-4) - 1ch);
  margin-top: var(--sys-size-5);
  display: block;
  color: var(--sys-color-state-disabled);
  margin-left: var(--sys-size-8);
  white-space: nowrap;
}

.spectrum-text-hex > .spectrum-text-value {
  width: 100%;
}

.spectrum-text-hex > .spectrum-text-label {
  letter-spacing: normal;
  margin-left: 0;
  text-align: center;
}

.spectrum-switcher {
  border-radius: var(--sys-size-2);
  height: var(--sys-size-9);
  width: var(--sys-size-9);
  padding: var(--sys-size-2);
  border: none;
  background: none;
  margin: 0;
}

.spectrum-display-switcher {
  /* Vertically centered beside .spectrum-text: text top + vertical offset */
  top: calc(var(--spectrum-text-top) + var(--sys-size-6));
  position: absolute;
  right: var(--sys-size-6);
}

.spectrum-switcher:hover {
  background-color: var(--sys-color-state-hover-on-subtle);
}

.spectrum-switcher:focus-visible {
  background-color: var(--sys-color-state-focus-highlight);
}

.spectrum-palette-container {
  border-top: var(--sys-size-1) solid var(--sys-color-divider);
  position: relative;
  width: 100%;
  padding: var(--sys-size-4) var(--sys-size-11) var(--sys-size-4) var(--sys-size-4);
  display: flex;
  flex-wrap: wrap;
}

.spectrum-palette {
  display: flex;
  flex-wrap: wrap;
  width: var(--sys-size-26);
}

.spectrum-palette-color {
  width: var(--sys-size-6);
  height: var(--sys-size-6);
  flex: 0 0 var(--sys-size-6);
  border-radius: var(--sys-size-2);
  margin: var(--sys-size-4);
  cursor: pointer;
  position: relative;
  border: var(--sys-size-1) solid var(--sys-color-divider);
  background-position: calc(-1 * var(--sys-size-1)) !important; /* stylelint-disable-line declaration-no-important */
  z-index: 14;
}

.spectrum-palette-color-shadow {
  position: absolute;
  opacity: 0%;
  margin: 0;
  top: calc(-1 * var(--sys-size-3));
  left: var(--sys-size-2);
  border: 0;
  border-radius: var(--sys-size-1);
  width: var(--sys-size-6);
  height: var(--sys-size-6);
}

.spectrum-palette-color:hover:not(.spectrum-shades-shown)
  > .spectrum-palette-color-shadow,
.spectrum-palette-color:focus:not(.spectrum-shades-shown)
  > .spectrum-palette-color-shadow {
  opacity: 20%;
}

.spectrum-palette-color:hover:not(.spectrum-shades-shown)
  > .spectrum-palette-color-shadow:first-child,
.spectrum-palette-color:focus:not(.spectrum-shades-shown)
  > .spectrum-palette-color-shadow:first-child {
  opacity: 60%;
  top: calc(-1 * var(--sys-size-2));
  left: var(--sys-size-1);
}

.palette-color-shades {
  position: absolute;
  background-color: var(--sys-color-cdt-base-container);
  height: var(--sys-size-27);
  width: var(--sys-size-12);
  box-shadow: var(--drop-shadow);
  z-index: 14;
  border-radius: var(--sys-size-2);
  transform-origin: 0 100%;
  margin-top: var(--sys-size-8);
  margin-left: calc(-1 * var(--sys-size-5));
}

.spectrum-palette > .spectrum-palette-color.spectrum-shades-shown {
  z-index: 15;
}

.palette-color-shades > .spectrum-palette-color {
  margin: var(--sys-size-5) 0 0;
  margin-left: var(--sys-size-5);
  width: var(--sys-size-6);
}

.spectrum-palette > .spectrum-palette-color {
  transition: transform 100ms cubic-bezier(0, 0, 0.2, 1);
  will-change: transform;
  z-index: 13;
}

.palette-preview > .spectrum-palette-color {
  margin-top: var(--sys-size-1);
}

.spectrum-palette > .spectrum-palette-color.empty-color {
  border-color: transparent;
}

.spectrum-palette-color:not(.has-material-shades):focus {
  border: var(--sys-size-1) solid var(--sys-color-state-focus-ring);
  transform: scale(1.4);
}

.palette-color-shades > .spectrum-palette-color:not(.empty-color):hover,
.spectrum-palette
  > .spectrum-palette-color:not(.empty-color, .has-material-shades):hover {
  transform: scale(1.15);
}

.add-color-toolbar {
  margin-left: calc(-1 * var(--sys-size-2));
  margin-top: calc(-1 * var(--sys-size-1));
}

.spectrum-palette-switcher {
  right: var(--sys-size-6);
  top: 0;
  margin-top: var(--sys-size-5);
  position: absolute;
}

.palette-panel {
  width: 100%;
  position: absolute;
  top: 100%;
  display: flex;
  flex-direction: column;
  background-color: var(--sys-color-cdt-base-container);
  z-index: 14;
  transition: transform 200ms cubic-bezier(0, 0, 0.2, 1), visibility 0s 200ms;
  border-top: var(--sys-size-1) solid var(--sys-color-divider);
  visibility: hidden;
}

.palette-panel-showing > .palette-panel {
  transform: translateY(-100%);
  transition-delay: 0s;
  visibility: visible;
}

.palette-panel > devtools-toolbar {
  position: absolute;
  right: var(--sys-size-4);
  top: var(--sys-size-4);
}

.palette-panel > div {
  flex: 0 0 var(--sys-size-14);
  border-bottom: var(--sys-size-1) solid var(--sys-color-divider);
  padding: var(--sys-size-6);
  line-height: var(--sys-size-7);
  color: var(--sys-color-on-surface);
}

.palette-panel > div.palette-title {
  font-size: var(--sys-typescale-body2-size);
  line-height: var(--sys-size-8);
  color: var(--sys-color-on-surface);
}

div.palette-preview {
  display: flex;
  cursor: pointer;
}

.palette-preview-title {
  flex: 1;
}

.palette-preview:focus-visible,
.palette-preview:hover {
  background-color: var(--sys-color-state-hover-on-subtle);
}

.spectrum-overlay {
  z-index: 13;
  visibility: hidden;
  /* stylelint-disable-next-line plugin/use_theme_colors */
  background-color: hsl(0deg 0% 0% / 50%);
  /* See: crbug.com/1152736 for color variable migration. */
  opacity: 0%;
  transition: opacity 100ms cubic-bezier(0, 0, 0.2, 1), visibility 0s 100ms;
}

.palette-panel-showing > .spectrum-overlay {
  transition-delay: 0s;
  visibility: visible;
  opacity: 100%;
}

.spectrum-contrast-container {
  width: 100%;
  height: 100%;
}

.spectrum-contrast-line,
:host-context(.theme-with-dark-background) .spectrum-contrast-line {
  fill: none;
  stroke: #fff; /* stylelint-disable-line plugin/use_theme_colors */
  opacity: 70%;
  stroke-width: var(--sys-size-2);
}

.delete-color-toolbar {
  position: absolute;
  right: 0;
  top: 0;
  background-color: var(--sys-color-cdt-base-container);
  visibility: hidden;
  z-index: 3;
  width: var(--sys-size-14);
  display: flex;
  align-items: center;
  padding-left: var(--sys-size-3);
  bottom: var(--sys-size-2);
  border-bottom-right-radius: var(--sys-size-2);
}

@keyframes showDeleteToolbar {
  from {
    opacity: 0%;
  }

  to {
    opacity: 100%;
  }
}

.delete-color-toolbar.dragging {
  visibility: visible;
  animation: showDeleteToolbar 100ms 150ms cubic-bezier(0, 0, 0.2, 1) backwards;
}

.delete-color-toolbar-active {
  background-color: var(--sys-color-state-hover-on-subtle);
  color: var(--sys-color-cdt-base-container);
}

.swatch.contrast {
  width: var(--sys-size-13);
  height: var(--sys-size-13);
  position: absolute;
  top: 0;
  right: 0;
  left: auto;
  background-image: var(--image-file-checker);
  border-radius: var(--sys-shape-corner-full);
  display: flex;
  align-items: center;
  justify-content: center;
}

.swatch.contrast .swatch-overlay {
  padding: 0;
}

.background-color .text-preview {
  color: var(--sys-color-inverse-surface);
  font-size: var(--sys-typescale-body1-size);
  position: relative;
  padding-bottom: var(--sys-size-2);
}

.swatch.contrast devtools-icon {
  margin: calc(-1 * var(--sys-size-2));
}

.no-contrast-info-available {
  border-top: var(--sys-size-1) solid var(--sys-color-divider);
  position: relative;
  width: 100%;
  padding: var(--sys-size-5);
  justify-content: center;
  display: flex;
  flex-wrap: wrap;
}

.contrast-pass-fail devtools-icon[name="checkmark"] {
  color: var(--icon-checkmark-green);
  width: var(--sys-size-9);
  height: var(--sys-size-7);
}

.contrast-pass-fail devtools-icon[name="clear"] {
  color: var(--icon-error);
}

@media (forced-colors: active) {
  :host {
    border: var(--sys-size-1) solid canvastext !important; /* stylelint-disable-line declaration-no-important */
  }

  .spectrum-color {
    forced-color-adjust: none;
  }

  .spectrum-switcher:hover,
  .spectrum-switcher:focus-visible {
    forced-color-adjust: none;
    background-color: Highlight !important; /* stylelint-disable-line declaration-no-important */
  }

  :host-context(.theme-with-dark-background) .spectrum-switcher {
    filter: unset;
  }

  .spectrum-switcher:hover svg,
  .spectrum-switcher:focus-visible svg {
    fill: HighlightText;
  }

  .swatch {
    forced-color-adjust: none;
  }

  .swatch-inner,
  .swatch-overlay,
  .swatch-inner-white {
    border: var(--sys-size-1) solid ButtonText;
  }

  .swatch-overlay:hover,
  .swatch-overlay:focus-visible {
    background-color: canvas !important; /* stylelint-disable-line declaration-no-important */
  }

  .spectrum-slider {
    forced-color-adjust: none;
    background-color: ButtonText !important; /* stylelint-disable-line declaration-no-important */
    box-shadow: 0 var(--sys-size-1) var(--sys-size-3) 0 ButtonFace !important; /* stylelint-disable-line declaration-no-important */
  }
}

/*# sourceURL=${import.meta.resolve("./spectrum.css")} */`;

// ../../front_end/ui/legacy/components/color_picker/Spectrum.ts
var { classMap: classMap2, styleMap: styleMap2 } = Directives2;
var UIStrings3 = {
  /**
   * @description Tooltip and title for the eyedropper button in the color picker.
   * @example {c} PH1
   */
  toggleColorPicker: "Eye dropper [{PH1}]",
  /**
   * @description Accessible name for the hue slider in the color picker.
   */
  changeHue: "Change hue",
  /**
   * @description Accessible name for the alpha slider in the color picker.
   */
  changeAlpha: "Change alpha",
  /**
   * @description Accessible name for the HEX color format input field in the color picker.
   */
  hex: "HEX",
  /**
   * @description Accessible name and tooltip for the color format switcher button in the color picker.
   */
  changeColorFormat: "Change color format",
  /**
   * @description Accessible name and tooltip for the palette switcher button in the color picker.
   */
  previewPalettes: "Preview palettes",
  /**
   * @description Tooltip and title for the button to add the current color to a custom palette in the color picker.
   */
  addToPalette: "Add to palette",
  /**
   * @description Header title for the color palettes preview section in the color picker.
   */
  colorPalettes: "Color palettes",
  /**
   * @description Label for the button to return to the main color picker view from the palette preview in the color picker.
   */
  returnToColorPicker: "Return to color picker",
  /**
   * @description Accessible name for a color swatch in the color picker palette.
   * @example {#969696} PH1
   */
  colorS: "Color {PH1}",
  /**
   * @description Tooltip for a material palette color swatch explaining how to view alternate color shades in the color picker.
   * @example {#9c1724} PH1
   */
  longclickOrLongpressSpaceToShow: "Long-click or long-press space to show alternate shades of {PH1}",
  /**
   * @description Context menu item in the custom color palette to delete the selected color in the color picker.
   */
  removeColor: "Remove color",
  /**
   * @description Context menu item in the custom color palette to delete all colors positioned to the right of the selected color in the color picker.
   */
  removeAllToTheRight: "Remove all to the right",
  /**
   * @description Context menu item in the custom color palette to delete all colors from the palette in the color picker.
   */
  clearPalette: "Clear palette",
  /**
   * @description Accessible name for an individual channel input field within a color format in the color picker.
   * @example {R} PH1
   * @example {RGBA} PH2
   */
  sInS: "{PH1} in {PH2}",
  /**
   * @description Tooltip and title for the copy icon on the color swatch in the color picker.
   */
  copyColorToClipboard: "Copy color to clipboard",
  /**
   * @description Accessible announcement explaining keyboard controls to move the color swatch in the color picker spectrum.
   */
  pressArrowKeysMessage: "Use arrow keys to move the swatch position. Use Shift to move further, Ctrl to move less, and Alt to move even less."
};
var str_3 = i18n5.i18n.registerUIStrings("ui/legacy/components/color_picker/Spectrum.ts", UIStrings3);
var i18nString3 = i18n5.i18n.getLocalizedString.bind(void 0, str_3);
var colorElementToMutable = /* @__PURE__ */ new WeakMap();
var colorElementToColor = /* @__PURE__ */ new WeakMap();
var srgbGamutFormats = [
  Common6.Color.Format.SRGB,
  Common6.Color.Format.RGB,
  Common6.Color.Format.HEX,
  Common6.Color.Format.HSL,
  Common6.Color.Format.HWB
];
var IS_NATIVE_EYE_DROPPER_AVAILABLE = "EyeDropper" in window;
function doesFormatSupportDisplayP3(format) {
  return !srgbGamutFormats.includes(format);
}
function convertColorFormat(colorFormat) {
  if (colorFormat === Common6.Color.Format.RGBA) {
    return Common6.Color.Format.RGB;
  }
  if (colorFormat === Common6.Color.Format.HSLA) {
    return Common6.Color.Format.HSL;
  }
  if (colorFormat === Common6.Color.Format.HWBA) {
    return Common6.Color.Format.HWB;
  }
  if (colorFormat === Common6.Color.Format.HEXA) {
    return Common6.Color.Format.HEX;
  }
  return colorFormat;
}
function getHsvFromColor(gamut, color) {
  switch (gamut) {
    case "display-p3" /* DISPLAY_P3 */: {
      const displayP3color = color.as(Common6.Color.Format.DISPLAY_P3);
      return [
        ...Common6.Color.rgb2hsv([displayP3color.p0, displayP3color.p1, displayP3color.p2]),
        displayP3color.alpha ?? 1
      ];
    }
    case "srgb" /* SRGB */: {
      return color.as(Common6.Color.Format.HSL).hsva();
    }
  }
}
function getColorFromHsva(gamut, hsva) {
  const color = Common6.Color.Legacy.fromHSVA(hsva);
  switch (gamut) {
    case "display-p3" /* DISPLAY_P3 */: {
      const rgba = Common6.Color.hsva2rgba(hsva);
      return new Common6.Color.ColorFunction(
        Common6.Color.Format.DISPLAY_P3,
        rgba[0],
        rgba[1],
        rgba[2],
        rgba[3],
        void 0
      );
    }
    case "srgb" /* SRGB */: {
      return color;
    }
  }
}
var Spectrum = class extends UI4.Widget.VBox {
  #color;
  gamut = "srgb" /* SRGB */;
  #elements;
  dragX;
  dragY;
  contrastInfo;
  contrastDetailsBackgroundColorPickerToggledBound;
  palettes;
  palettePanelShowing;
  colorPickedBound;
  hsv;
  hueAlphaWidth;
  dragWidth;
  dragHeight;
  colorDragElementHeight;
  slideHelperWidth;
  numPaletteRowsShown;
  selectedColorPalette;
  customPaletteSetting;
  colorOffset;
  paletteContainerMutable;
  shadesCloseHandler;
  dragElement;
  dragHotSpotX;
  dragHotSpotY;
  #colorName;
  colorFormat = Common6.Color.Format.RGB;
  eyeDropperAbortController = null;
  isFormatPickerShown = false;
  #swatchCopied = false;
  // Used to represent how the current color
  // should be stringified externally (emitted event etc.).
  // For example, this is used when a color variable
  // selected form the palettes. That time, we don't
  // want to return the value of the variable but the
  // actual variable string.
  #colorString;
  constructor(contrastInfoOrElement, element) {
    super(contrastInfoOrElement instanceof HTMLElement ? contrastInfoOrElement : element, { useShadowDom: true });
    const contrastInfo = contrastInfoOrElement instanceof HTMLElement ? void 0 : contrastInfoOrElement;
    this.registerRequiredCSS(spectrum_css_default);
    this.contentElement.tabIndex = 0;
    this.contentElement.setAttribute(
      "jslog",
      `${VisualLogging.dialog("colorPicker").parent("mapped").track({ keydown: "Enter|Escape" })}`
    );
    const colorElement = this.contentElement.createChild("div", "spectrum-color");
    colorElement.tabIndex = 0;
    colorElement.setAttribute("jslog", `${VisualLogging.canvas("color").track({
      click: true,
      drag: true,
      keydown: "ArrowLeft|ArrowRight|ArrowDown|ArrowUp"
    })}`);
    this.setDefaultFocusedElement(colorElement);
    colorElement.addEventListener("keydown", this.onSliderKeydown.bind(this, positionColor.bind(this)));
    const swatchAriaText = i18nString3(UIStrings3.pressArrowKeysMessage);
    UI4.ARIAUtils.setLabel(colorElement, swatchAriaText);
    UI4.ARIAUtils.markAsApplication(colorElement);
    const colorDragElement = colorElement.createChild("div", "spectrum-sat fill").createChild("div", "spectrum-val fill").createChild("div", "spectrum-dragger");
    this.dragX = 0;
    this.dragY = 0;
    const toolsContainer = this.contentElement.createChild("div", "spectrum-tools");
    const toolbar = toolsContainer.createChild("devtools-toolbar", "spectrum-eye-dropper");
    const toggleEyeDropperShortcut = UI4.ShortcutRegistry.ShortcutRegistry.instance().shortcutsForAction("elements.toggle-eye-dropper");
    const definedShortcutKey = toggleEyeDropperShortcut[0]?.descriptors.flatMap((descriptor) => descriptor.name.split("\u200A+\u200A"))[0];
    const colorPickerButton = new UI4.Toolbar.ToolbarToggle(
      i18nString3(UIStrings3.toggleColorPicker, { PH1: definedShortcutKey || "" }),
      "color-picker",
      "color-picker-filled",
      "color-eye-dropper"
    );
    colorPickerButton.setToggled(true);
    colorPickerButton.addEventListener(
      UI4.Toolbar.ToolbarButton.Events.CLICK,
      this.toggleColorPicker.bind(this, void 0)
    );
    toolbar.appendToolbarItem(colorPickerButton);
    colorPickerButton.element.setAttribute("jslog", `${VisualLogging.colorEyeDropper().track({ click: true })}`);
    const swatch = toolsContainer.createChild("span");
    const hueElement = toolsContainer.createChild("div", "spectrum-hue");
    hueElement.setAttribute("jslog", `${VisualLogging.slider("hue").track({
      click: true,
      drag: true,
      keydown: "ArrowLeft|ArrowRight|ArrowDown|ArrowUp"
    })}`);
    hueElement.tabIndex = 0;
    hueElement.addEventListener("keydown", this.onSliderKeydown.bind(this, positionHue.bind(this)));
    UI4.ARIAUtils.setLabel(hueElement, i18nString3(UIStrings3.changeHue));
    UI4.ARIAUtils.markAsSlider(hueElement, 0, 360);
    const hueSlider = hueElement.createChild("div", "spectrum-slider");
    const alphaElement = toolsContainer.createChild("div", "spectrum-alpha");
    alphaElement.setAttribute("jslog", `${VisualLogging.slider("alpha").track({
      click: true,
      drag: true,
      keydown: "ArrowLeft|ArrowRight|ArrowDown|ArrowUp"
    })}`);
    alphaElement.tabIndex = 0;
    alphaElement.addEventListener("keydown", this.onSliderKeydown.bind(this, positionAlpha.bind(this)));
    UI4.ARIAUtils.setLabel(alphaElement, i18nString3(UIStrings3.changeAlpha));
    UI4.ARIAUtils.markAsSlider(alphaElement, 0, 1);
    const alphaElementBackground = alphaElement.createChild("div", "spectrum-alpha-background");
    const alphaSlider = alphaElement.createChild("div", "spectrum-slider");
    const displayContainer = toolsContainer.createChild("div", "spectrum-text source-code");
    UI4.ARIAUtils.markAsPoliteLiveRegion(displayContainer, true);
    const textValues = [];
    for (let i = 0; i < 4; ++i) {
      const inputValue = UI4.UIUtils.createInput("spectrum-text-value");
      inputValue.setAttribute(
        "jslog",
        `${VisualLogging.value().track({ change: true, keydown: "ArrowUp|ArrowDown" }).context(i)}`
      );
      displayContainer.appendChild(inputValue);
      inputValue.maxLength = 4;
      textValues.push(inputValue);
      inputValue.addEventListener("keydown", this.inputChanged.bind(this), false);
      inputValue.addEventListener("input", this.inputChanged.bind(this), false);
      inputValue.addEventListener("wheel", this.inputChanged.bind(this), false);
      inputValue.addEventListener("paste", this.pasted.bind(this), false);
    }
    const textLabels = displayContainer.createChild("div", "spectrum-text-label");
    const hexContainer = toolsContainer.createChild("div", "spectrum-text spectrum-text-hex source-code");
    UI4.ARIAUtils.markAsPoliteLiveRegion(hexContainer, true);
    const hexValue = UI4.UIUtils.createInput("spectrum-text-value");
    hexValue.setAttribute("jslog", `${VisualLogging.value("hex").track({ keydown: "ArrowUp|ArrowDown", change: true })}`);
    hexContainer.appendChild(hexValue);
    hexValue.maxLength = 9;
    hexValue.addEventListener("keydown", this.inputChanged.bind(this), false);
    hexValue.addEventListener("input", this.inputChanged.bind(this), false);
    hexValue.addEventListener("wheel", this.inputChanged.bind(this), false);
    hexValue.addEventListener("paste", this.pasted.bind(this), false);
    const label = hexContainer.createChild("div", "spectrum-text-label");
    label.textContent = i18nString3(UIStrings3.hex);
    UI4.ARIAUtils.setLabel(hexValue, label.textContent);
    const displaySwitcher = toolsContainer.createChild("button", "spectrum-display-switcher spectrum-switcher");
    displaySwitcher.setAttribute("jslog", `${VisualLogging.dropDown("color-format").track({ click: true })}`);
    appendSwitcherIcon(displaySwitcher);
    UI4.UIUtils.setTitle(displaySwitcher, i18nString3(UIStrings3.changeColorFormat));
    displaySwitcher.tabIndex = 0;
    displaySwitcher.addEventListener("click", (ev) => {
      void this.showFormatPicker(ev);
    });
    UI4.UIUtils.installDragHandle(
      hueElement,
      this.dragStart.bind(this, positionHue.bind(this)),
      positionHue.bind(this),
      null,
      "ew-resize",
      "crosshair"
    );
    UI4.UIUtils.installDragHandle(
      alphaElement,
      this.dragStart.bind(this, positionAlpha.bind(this)),
      positionAlpha.bind(this),
      null,
      "ew-resize",
      "crosshair"
    );
    UI4.UIUtils.installDragHandle(
      colorElement,
      this.dragStart.bind(this, positionColor.bind(this)),
      positionColor.bind(this),
      null,
      "move",
      "crosshair"
    );
    let contrastOverlay;
    let contrastDetails;
    if (contrastInfo) {
      this.contrastInfo = contrastInfo;
      contrastOverlay = new ContrastOverlay(this.contrastInfo, colorElement);
      contrastDetails = new ContrastDetails();
      contrastDetails.contrastInfo = this.contrastInfo;
      contrastDetails.addEventListener(
        "main-color-picker-toggled" /* MAIN_COLOR_PICKER_TOGGLED */,
        (e) => this.toggleColorPicker(e.data)
      );
      contrastDetails.addEventListener(
        "expansion-changed" /* EXPANSION_CHANGED */,
        (e) => this.contrastPanelExpandedChanged(e.data)
      );
      contrastDetails.addEventListener("color-suggested" /* COLOR_SUGGESTED */, (e) => this.colorSelected(e.data));
      contrastDetails.show(this.contentElement);
      this.contrastDetailsBackgroundColorPickerToggledBound = this.contrastDetailsBackgroundColorPickerToggled.bind(this);
    }
    this.element.classList.add("flex-none");
    this.palettes = /* @__PURE__ */ new Map();
    const palettePanel = this.contentElement.createChild("div", "palette-panel");
    palettePanel.setAttribute("jslog", `${VisualLogging.section("palette-panel")}`);
    this.palettePanelShowing = false;
    const paletteSectionContainer = this.contentElement.createChild("div", "spectrum-palette-container");
    const paletteContainer = paletteSectionContainer.createChild("div", "spectrum-palette");
    paletteContainer.addEventListener("contextmenu", this.showPaletteColorContextMenu.bind(this, -1));
    const shadesContainer = this.contentElement.createChild("div", "palette-color-shades hidden");
    shadesContainer.setAttribute("jslog", `${VisualLogging.paletteColorShades()}`);
    UI4.UIUtils.installDragHandle(
      paletteContainer,
      this.paletteDragStart.bind(this),
      this.paletteDrag.bind(this),
      this.paletteDragEnd.bind(this),
      "default"
    );
    const paletteSwitcher = paletteSectionContainer.createChild("div", "spectrum-palette-switcher spectrum-switcher");
    paletteSwitcher.setAttribute("jslog", `${VisualLogging.dropDown("palette-switcher").track({ click: true })}`);
    appendSwitcherIcon(paletteSwitcher);
    UI4.UIUtils.setTitle(paletteSwitcher, i18nString3(UIStrings3.previewPalettes));
    UI4.ARIAUtils.markAsButton(paletteSwitcher);
    paletteSwitcher.tabIndex = 0;
    self.onInvokeElement(paletteSwitcher, (event) => {
      this.togglePalettePanel(true);
      event.consume(true);
    });
    const deleteIconToolbar = document.createElement("devtools-toolbar");
    deleteIconToolbar.classList.add("delete-color-toolbar");
    const deleteButton = new UI4.Toolbar.ToolbarButton("", "bin");
    deleteIconToolbar.appendToolbarItem(deleteButton);
    const overlay = this.contentElement.createChild("div", "spectrum-overlay fill");
    overlay.addEventListener("click", this.togglePalettePanel.bind(this, false));
    const addColorToolbar = document.createElement("devtools-toolbar");
    addColorToolbar.classList.add("add-color-toolbar");
    const addColorButton = new UI4.Toolbar.ToolbarButton(i18nString3(UIStrings3.addToPalette), "plus", void 0, "add-color");
    addColorButton.addEventListener(UI4.Toolbar.ToolbarButton.Events.CLICK, this.onAddColorMousedown.bind(this));
    addColorButton.element.addEventListener("keydown", this.onAddColorKeydown.bind(this));
    addColorToolbar.appendToolbarItem(addColorButton);
    this.colorPickedBound = this.colorPicked.bind(this);
    this.numPaletteRowsShown = -1;
    this.contentElement.addEventListener("focusout", (ev) => {
      if (this.isFormatPickerShown) {
        ev.stopImmediatePropagation();
      }
    });
    const srgbOverlay = new SrgbOverlay.SrgbOverlay.SrgbOverlay();
    this.#elements = {
      colorElement,
      colorDragElement,
      colorPickerButton,
      swatch,
      hueElement,
      hueSlider,
      alphaElement,
      alphaElementBackground,
      alphaSlider,
      displayContainer,
      textValues,
      textLabels,
      hexContainer,
      hexValue,
      srgbOverlay,
      contrastOverlay,
      contrastDetails,
      palettePanel,
      paletteContainer,
      shadesContainer,
      deleteIconToolbar,
      addColorToolbar
    };
    this.#updateSwatch();
    this.loadPalettes();
    new PaletteGenerator((palette) => {
      if (palette.colors.length) {
        this.addPalette(palette);
      } else if (this.selectedColorPalette.get() === palette.title) {
        this.paletteSelected(MaterialPalette);
      }
    });
    function getUpdatedSliderPosition(element2, event) {
      const keyboardEvent = event;
      const elementPosition = element2.getBoundingClientRect();
      switch (keyboardEvent.key) {
        case "ArrowLeft":
        case "ArrowDown":
          return elementPosition.left - 1;
        case "ArrowRight":
        case "ArrowUp":
          return elementPosition.right + 1;
        default:
          return event.x;
      }
    }
    function positionHue(event) {
      const hsva = this.hsv.slice();
      const sliderPosition = getUpdatedSliderPosition(this.#elements.hueSlider, event);
      const hueAlphaLeft = this.#elements.hueElement.getBoundingClientRect().left;
      const positionFraction = (sliderPosition - hueAlphaLeft) / this.hueAlphaWidth;
      const newHue = 1 - positionFraction;
      hsva[0] = Platform3.NumberUtilities.clamp(newHue, 0, 1);
      this.#setColor(hsva, "", void 0, void 0, ChangeSource.Other);
      const color = getColorFromHsva(this.gamut, hsva);
      const colorValues = color.as(Common6.Color.Format.HSL).canonicalHSLA();
      UI4.ARIAUtils.setValueNow(this.#elements.hueElement, colorValues[0]);
    }
    function positionAlpha(event) {
      const hsva = this.hsv.slice();
      const sliderPosition = getUpdatedSliderPosition(this.#elements.alphaSlider, event);
      const hueAlphaLeft = this.#elements.hueElement.getBoundingClientRect().left;
      const positionFraction = (sliderPosition - hueAlphaLeft) / this.hueAlphaWidth;
      const newAlpha = Math.round(positionFraction * 100) / 100;
      hsva[3] = Platform3.NumberUtilities.clamp(newAlpha, 0, 1);
      this.#setColor(hsva, "", void 0, void 0, ChangeSource.Other);
      const color = getColorFromHsva(this.gamut, hsva);
      const colorValues = color.as(Common6.Color.Format.HSL).canonicalHSLA();
      UI4.ARIAUtils.setValueText(this.#elements.alphaElement, colorValues[3]);
    }
    function positionColor(event) {
      const hsva = this.hsv.slice();
      const colorPosition = getUpdatedColorPosition(this.#elements.colorDragElement, event);
      this.colorOffset = this.#elements.colorElement.getBoundingClientRect();
      hsva[1] = Platform3.NumberUtilities.clamp((colorPosition.x - this.colorOffset.left) / this.dragWidth, 0, 1);
      hsva[2] = Platform3.NumberUtilities.clamp(1 - (colorPosition.y - this.colorOffset.top) / this.dragHeight, 0, 1);
      this.#setColor(hsva, "", void 0, void 0, ChangeSource.Other);
    }
    function getUpdatedColorPosition(dragElement, event) {
      const elementPosition = dragElement.getBoundingClientRect();
      const verticalX = elementPosition.x + elementPosition.width / 2;
      const horizontalY = elementPosition.y + elementPosition.width / 2;
      const defaultUnit = elementPosition.width / 4;
      const unit = getUnitToMove(defaultUnit, event);
      const keyboardEvent = event;
      switch (keyboardEvent.key) {
        case "ArrowLeft":
          return { x: elementPosition.left - unit, y: horizontalY };
        case "ArrowRight":
          return { x: elementPosition.right + unit, y: horizontalY };
        case "ArrowDown":
          return { x: verticalX, y: elementPosition.bottom + unit };
        case "ArrowUp":
          return { x: verticalX, y: elementPosition.top - unit };
        default:
          return {
            x: event.x,
            y: event.y
          };
      }
    }
    function getUnitToMove(unit, event) {
      const keyboardEvent = event;
      if (keyboardEvent.altKey) {
        unit = 1;
      } else if (keyboardEvent.ctrlKey) {
        unit = 10;
      } else if (keyboardEvent.shiftKey) {
        unit = 20;
      }
      return unit;
    }
    function appendSwitcherIcon(parentElement) {
      const switcherIcon = new Icon();
      switcherIcon.name = "fold-more";
      switcherIcon.classList.add("medium");
      parentElement.appendChild(switcherIcon);
    }
  }
  dragStart(callback, event) {
    this.colorOffset = this.#elements.colorElement.getBoundingClientRect();
    callback(event);
    return true;
  }
  contrastDetailsBackgroundColorPickerToggled(event) {
    if (event.data) {
      void this.toggleColorPicker(false);
    }
  }
  contrastPanelExpandedChanged(expanded) {
    if (!this.#elements.contrastOverlay || !this.#elements.contrastDetails) {
      return;
    }
    this.#elements.contrastOverlay.setVisible(expanded);
    this.resizeForSelectedPalette(true);
    if (expanded) {
      this.hideSrgbOverlay();
    } else {
      this.showSrgbOverlay();
    }
  }
  updatePalettePanel() {
    this.#elements.palettePanel.removeChildren();
    const title = this.#elements.palettePanel.createChild("div", "palette-title");
    title.textContent = i18nString3(UIStrings3.colorPalettes);
    const toolbar = this.#elements.palettePanel.createChild("devtools-toolbar");
    this.#elements.closeButton = new UI4.Toolbar.ToolbarButton(i18nString3(UIStrings3.returnToColorPicker), "cross");
    this.#elements.closeButton.addEventListener(
      UI4.Toolbar.ToolbarButton.Events.CLICK,
      this.togglePalettePanel.bind(this, false)
    );
    this.#elements.closeButton.element.addEventListener("keydown", this.onCloseBtnKeydown.bind(this));
    this.#elements.closeButton.element.setAttribute("jslog", `${VisualLogging.close().track({ click: true })}`);
    toolbar.appendToolbarItem(this.#elements.closeButton);
    for (const palette of this.palettes.values()) {
      this.#elements.palettePanel.appendChild(this.createPreviewPaletteElement(palette));
    }
    this.contentElement.scrollIntoView({ block: "end" });
  }
  togglePalettePanel(show) {
    if (this.palettePanelShowing === show) {
      return;
    }
    if (show) {
      this.updatePalettePanel();
    }
    this.palettePanelShowing = show;
    this.contentElement.classList.toggle("palette-panel-showing", show);
    this.#focus();
  }
  onCloseBtnKeydown(event) {
    if (Platform3.KeyboardUtilities.isEscKey(event) || Platform3.KeyboardUtilities.isEnterOrSpaceKey(event)) {
      this.togglePalettePanel(false);
      event.consume(true);
    }
  }
  onSliderKeydown(sliderNewPosition, event) {
    const keyboardEvent = event;
    switch (keyboardEvent.key) {
      case "ArrowLeft":
      case "ArrowRight":
      case "ArrowDown":
      case "ArrowUp":
        sliderNewPosition(event);
        event.consume(true);
    }
  }
  /**
   * (Suppress warning about preventScroll)
   */
  #focus() {
    if (this.isHidden()) {
      return;
    }
    if (this.palettePanelShowing && this.#elements.closeButton) {
      this.#elements.closeButton.element.focus({ preventScroll: true });
    } else {
      this.contentElement.focus();
    }
  }
  createPaletteColor(colorText, colorName, animationDelay) {
    const element = document.createElement("div");
    element.classList.add("spectrum-palette-color");
    element.setAttribute("jslog", `${VisualLogging.item().track({
      click: true,
      drag: true,
      keydown: "ArrowUp|ArrowDown|ArrowLeft|ArrowRight|Escape|Tab"
    })}`);
    element.style.background = Platform3.StringUtilities.sprintf("linear-gradient(%s, %s), var(--image-file-checker)", colorText, colorText);
    if (animationDelay) {
      element.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 100, delay: animationDelay, fill: "backwards" });
    }
    UI4.Tooltip.Tooltip.install(element, colorName || colorText);
    return element;
  }
  showPalette(palette, animate, _event) {
    this.resizeForSelectedPalette();
    this.#elements.paletteContainer.removeChildren();
    for (let i = 0; i < palette.colors.length; i++) {
      const animationDelay = animate ? i * 100 / palette.colors.length : 0;
      const colorElement = this.createPaletteColor(palette.colors[i], palette.colorNames[i], animationDelay);
      UI4.ARIAUtils.markAsButton(colorElement);
      UI4.ARIAUtils.setLabel(colorElement, i18nString3(UIStrings3.colorS, { PH1: palette.colors[i] }));
      colorElement.tabIndex = -1;
      colorElement.addEventListener("mousedown", this.onPaletteColorKeydown.bind(this, palette, i));
      colorElement.addEventListener("keydown", this.onPaletteColorKeydown.bind(this, palette, i));
      if (palette.mutable) {
        colorElementToMutable.set(colorElement, true);
        colorElementToColor.set(colorElement, palette.colors[i]);
        colorElement.addEventListener("contextmenu", this.showPaletteColorContextMenu.bind(this, i));
      } else if (palette === MaterialPalette) {
        colorElement.classList.add("has-material-shades");
        let shadow = colorElement.createChild("div", "spectrum-palette-color spectrum-palette-color-shadow");
        shadow.style.background = palette.colors[i];
        shadow = colorElement.createChild("div", "spectrum-palette-color spectrum-palette-color-shadow");
        shadow.style.background = palette.colors[i];
        const tooltipText = i18nString3(UIStrings3.longclickOrLongpressSpaceToShow, { PH1: palette.colors[i] });
        UI4.Tooltip.Tooltip.install(colorElement, tooltipText);
        UI4.ARIAUtils.setLabel(colorElement, tooltipText);
        new UI4.UIUtils.LongClickController(
          colorElement,
          this.showLightnessShades.bind(this, colorElement, palette.colors[i])
        );
      }
      this.#elements.paletteContainer.appendChild(colorElement);
    }
    if (this.#elements.paletteContainer.childNodes.length > 0) {
      this.#elements.paletteContainer.childNodes[0].tabIndex = 0;
    }
    this.paletteContainerMutable = palette.mutable;
    if (palette.mutable) {
      this.#elements.paletteContainer.appendChild(this.#elements.addColorToolbar);
      this.#elements.paletteContainer.appendChild(this.#elements.deleteIconToolbar);
    } else {
      this.#elements.addColorToolbar.remove();
      this.#elements.deleteIconToolbar.remove();
    }
    this.togglePalettePanel(false);
    this.#focus();
  }
  showLightnessShades(colorElement, colorText, _event) {
    function closeLightnessShades(element) {
      this.#elements.shadesContainer.classList.add("hidden");
      element.classList.remove("spectrum-shades-shown");
      if (this.shadesCloseHandler) {
        this.#elements.shadesContainer.ownerDocument.removeEventListener("mousedown", this.shadesCloseHandler, true);
      }
      delete this.shadesCloseHandler;
    }
    if (this.shadesCloseHandler) {
      this.shadesCloseHandler();
    }
    this.#elements.shadesContainer.classList.remove("hidden");
    this.#elements.shadesContainer.removeChildren();
    this.#elements.shadesContainer.animate(
      [{ transform: "scaleY(0)", opacity: "0" }, { transform: "scaleY(1)", opacity: "1" }],
      { duration: 200, easing: "cubic-bezier(0.4, 0, 0.2, 1)" }
    );
    let shadesTop = this.#elements.paletteContainer.offsetTop + colorElement.offsetTop + (colorElement.parentElement ? colorElement.parentElement.offsetTop : 0);
    if (this.#elements.contrastDetails) {
      shadesTop += this.#elements.contrastDetails.contentElement.offsetHeight;
    }
    this.#elements.shadesContainer.style.top = shadesTop + "px";
    this.#elements.shadesContainer.style.left = colorElement.offsetLeft + "px";
    colorElement.classList.add("spectrum-shades-shown");
    const shades = MaterialPaletteShades.get(colorText);
    if (shades !== void 0) {
      for (let i = shades.length - 1; i >= 0; i--) {
        const shadeElement = this.createPaletteColor(shades[i], void 0, i * 200 / shades.length + 100);
        UI4.ARIAUtils.markAsButton(shadeElement);
        UI4.ARIAUtils.setLabel(shadeElement, i18nString3(UIStrings3.colorS, { PH1: shades[i] }));
        shadeElement.tabIndex = -1;
        shadeElement.addEventListener("mousedown", this.onShadeColorKeydown.bind(this, shades[i], colorElement));
        shadeElement.addEventListener("keydown", this.onShadeColorKeydown.bind(this, shades[i], colorElement));
        this.#elements.shadesContainer.appendChild(shadeElement);
      }
    }
    if (this.#elements.shadesContainer.childNodes.length > 0) {
      this.#elements.shadesContainer.childNodes[this.#elements.shadesContainer.childNodes.length - 1].focus();
    }
    this.shadesCloseHandler = closeLightnessShades.bind(this, colorElement);
    this.#elements.shadesContainer.ownerDocument.addEventListener("mousedown", this.shadesCloseHandler, true);
  }
  slotIndexForEvent(event) {
    const mouseEvent = event;
    const localX = mouseEvent.pageX - this.#elements.paletteContainer.getBoundingClientRect().left;
    const localY = mouseEvent.pageY - this.#elements.paletteContainer.getBoundingClientRect().top;
    const col = Math.min(localX / COLOR_CHIP_SIZE | 0, ITEMS_PER_PALETTE_ROW - 1);
    const row = localY / COLOR_CHIP_SIZE | 0;
    return Math.min(row * ITEMS_PER_PALETTE_ROW + col, this.customPaletteSetting.get().colors.length - 1);
  }
  isDraggingToBin(event) {
    const mouseEvent = event;
    return mouseEvent.pageX > this.#elements.deleteIconToolbar.getBoundingClientRect().left;
  }
  paletteDragStart(event) {
    const element = UI4.UIUtils.deepElementFromEvent(event);
    if (!element || !colorElementToMutable.get(element)) {
      return false;
    }
    const index = this.slotIndexForEvent(event);
    this.dragElement = element;
    const mouseEvent = event;
    this.dragHotSpotX = mouseEvent.pageX - index % ITEMS_PER_PALETTE_ROW * COLOR_CHIP_SIZE;
    this.dragHotSpotY = mouseEvent.pageY - (index / ITEMS_PER_PALETTE_ROW | 0) * COLOR_CHIP_SIZE;
    return true;
  }
  paletteDrag(event) {
    const mouseEvent = event;
    if (mouseEvent.pageX < this.#elements.paletteContainer.getBoundingClientRect().left || mouseEvent.pageY < this.#elements.paletteContainer.getBoundingClientRect().top) {
      return;
    }
    if (!this.dragElement || this.dragHotSpotX === void 0 || this.dragHotSpotY === void 0) {
      return;
    }
    const newIndex = this.slotIndexForEvent(event);
    const offsetX = mouseEvent.pageX - newIndex % ITEMS_PER_PALETTE_ROW * COLOR_CHIP_SIZE;
    const offsetY = mouseEvent.pageY - (newIndex / ITEMS_PER_PALETTE_ROW | 0) * COLOR_CHIP_SIZE;
    const isDeleting = this.isDraggingToBin(event);
    this.#elements.deleteIconToolbar.classList.add("dragging");
    this.#elements.deleteIconToolbar.classList.toggle("delete-color-toolbar-active", isDeleting);
    const dragElementTransform = "translateX(" + (offsetX - this.dragHotSpotX) + "px) translateY(" + (offsetY - this.dragHotSpotY) + "px)";
    this.dragElement.style.transform = isDeleting ? dragElementTransform + " scale(0.8)" : dragElementTransform;
    const children = [...this.#elements.paletteContainer.children];
    const index = children.indexOf(this.dragElement);
    const swatchOffsets = /* @__PURE__ */ new Map();
    for (const swatch of children) {
      swatchOffsets.set(swatch, swatch.getBoundingClientRect());
    }
    if (index !== newIndex) {
      this.#elements.paletteContainer.insertBefore(
        this.dragElement,
        children[newIndex > index ? newIndex + 1 : newIndex]
      );
    }
    for (const swatch of children) {
      if (swatch === this.dragElement) {
        continue;
      }
      const before = swatchOffsets.get(swatch);
      const after = swatch.getBoundingClientRect();
      if (before && (before.left !== after.left || before.top !== after.top)) {
        swatch.animate(
          [
            {
              transform: "translateX(" + (before.left - after.left) + "px) translateY(" + (before.top - after.top) + "px)"
            },
            { transform: "none" }
          ],
          { duration: 100, easing: "cubic-bezier(0, 0, 0.2, 1)" }
        );
      }
    }
  }
  paletteDragEnd(e) {
    if (!this.dragElement) {
      return;
    }
    if (this.isDraggingToBin(e)) {
      this.dragElement.remove();
    }
    this.dragElement.style.removeProperty("transform");
    const children = this.#elements.paletteContainer.children;
    const colors = [];
    for (let i = 0; i < children.length; ++i) {
      const color = colorElementToColor.get(children[i]);
      if (color) {
        colors.push(color);
      }
    }
    const palette = this.customPaletteSetting.get();
    palette.colors = colors;
    this.customPaletteSetting.set(palette);
    this.showPalette(palette, false);
    this.#elements.deleteIconToolbar.classList.remove("dragging");
    this.#elements.deleteIconToolbar.classList.remove("delete-color-toolbar-active");
  }
  loadPalettes() {
    this.palettes.set(MaterialPalette.title, MaterialPalette);
    const defaultCustomPalette = {
      title: "Custom",
      colors: [],
      colorNames: [],
      mutable: true
    };
    this.customPaletteSetting = Common6.Settings.Settings.instance().createSetting("custom-color-palette", defaultCustomPalette);
    const customPalette = this.customPaletteSetting.get();
    customPalette.colorNames = customPalette.colorNames || [];
    this.palettes.set(customPalette.title, customPalette);
    this.selectedColorPalette = Common6.Settings.Settings.instance().createSetting("selected-color-palette", GeneratedPaletteTitle);
    const palette = this.palettes.get(this.selectedColorPalette.get());
    if (palette) {
      this.showPalette(palette, true);
    }
  }
  addPalette(palette) {
    this.palettes.set(palette.title, palette);
    if (this.selectedColorPalette.get() === palette.title) {
      this.showPalette(palette, true);
    }
  }
  createPreviewPaletteElement(palette) {
    const colorsPerPreviewRow = 5;
    const previewElement = document.createElement("div");
    previewElement.classList.add("palette-preview");
    UI4.ARIAUtils.markAsButton(previewElement);
    previewElement.tabIndex = 0;
    const titleElement = previewElement.createChild("div", "palette-preview-title");
    titleElement.textContent = palette.title;
    let i;
    for (i = 0; i < colorsPerPreviewRow && i < palette.colors.length; i++) {
      previewElement.appendChild(this.createPaletteColor(palette.colors[i], palette.colorNames[i]));
    }
    for (; i < colorsPerPreviewRow; i++) {
      previewElement.createChild("div", "spectrum-palette-color empty-color");
    }
    self.onInvokeElement(previewElement, (event) => {
      this.paletteSelected(palette);
      event.consume(true);
    });
    return previewElement;
  }
  paletteSelected(palette) {
    this.selectedColorPalette.set(palette.title);
    this.showPalette(palette, true);
  }
  resizeForSelectedPalette(force) {
    const palette = this.palettes.get(this.selectedColorPalette.get());
    if (!palette) {
      return;
    }
    let numColors = palette.colors.length;
    if (palette === this.customPaletteSetting.get()) {
      numColors++;
    }
    const rowsNeeded = Math.max(1, Math.ceil(numColors / ITEMS_PER_PALETTE_ROW));
    if (this.numPaletteRowsShown === rowsNeeded && !force) {
      return;
    }
    this.numPaletteRowsShown = rowsNeeded;
    const paletteColorHeight = 12;
    const paletteMargin = 12;
    let paletteTop = 240;
    if (this.#elements.contrastDetails) {
      if (this.#elements.contrastDetails.expanded()) {
        paletteTop += 80;
      } else {
        paletteTop += 32;
      }
    }
    this.element.style.height = paletteTop + paletteMargin + (paletteColorHeight + paletteMargin) * rowsNeeded + "px";
    this.element.dispatchEvent(new SizeChangedEvent());
  }
  onPaletteColorKeydown(palette, colorIndex, event) {
    if (event instanceof MouseEvent || Platform3.KeyboardUtilities.isEnterOrSpaceKey(event)) {
      const colorText = palette.colors[colorIndex];
      const colorName = palette.colorNames[colorIndex];
      const color = Common6.Color.parse(colorText);
      if (color) {
        this.#setColor(
          color,
          colorText,
          colorName,
          palette.matchUserFormat ? this.colorFormat : color.format(),
          ChangeSource.Other
        );
      }
      return;
    }
    let nextColorIndex;
    switch (event.key) {
      case "ArrowLeft":
        nextColorIndex = colorIndex - 1;
        break;
      case "ArrowRight":
        nextColorIndex = colorIndex + 1;
        break;
      case "ArrowUp":
        nextColorIndex = colorIndex - ITEMS_PER_PALETTE_ROW;
        break;
      case "ArrowDown":
        nextColorIndex = colorIndex + ITEMS_PER_PALETTE_ROW;
        break;
    }
    if (nextColorIndex !== void 0 && nextColorIndex > -1 && nextColorIndex < this.#elements.paletteContainer.childNodes.length) {
      this.#elements.paletteContainer.childNodes[nextColorIndex].focus();
    }
  }
  onShadeColorKeydown(shade, colorElement, event) {
    if (event instanceof MouseEvent || Platform3.KeyboardUtilities.isEnterOrSpaceKey(event)) {
      const color = Common6.Color.parse(shade);
      if (color) {
        this.#setColor(color, shade, shade, color.format(), ChangeSource.Other);
      }
      return;
    }
    const target = event.target;
    if (Platform3.KeyboardUtilities.isEscKey(event) || event.key === "Tab") {
      colorElement.focus();
      if (this.shadesCloseHandler) {
        this.shadesCloseHandler();
      }
      event.consume(true);
    } else if (event.key === "ArrowUp" && target.previousElementSibling) {
      target.previousElementSibling.focus();
      event.consume(true);
    } else if (event.key === "ArrowDown" && target.nextElementSibling) {
      target.nextElementSibling.focus();
      event.consume(true);
    }
  }
  onAddColorMousedown() {
    this.addColorToCustomPalette();
  }
  onAddColorKeydown(event) {
    if (Platform3.KeyboardUtilities.isEnterOrSpaceKey(event)) {
      this.addColorToCustomPalette();
      event.consume(true);
    }
  }
  addColorToCustomPalette() {
    const palette = this.customPaletteSetting.get();
    palette.colors.push(this.colorString());
    this.customPaletteSetting.set(palette);
    this.showPalette(palette, false);
    const colorElements = this.#elements.paletteContainer.querySelectorAll(".spectrum-palette-color");
    colorElements[colorElements.length - 1].focus();
  }
  showPaletteColorContextMenu(colorIndex, event) {
    if (!this.paletteContainerMutable) {
      return;
    }
    const contextMenu = new UI4.ContextMenu.ContextMenu(event);
    if (colorIndex !== -1) {
      contextMenu.defaultSection().appendItem(
        i18nString3(UIStrings3.removeColor),
        this.deletePaletteColors.bind(this, colorIndex, false),
        { jslogContext: "remove-color" }
      );
      contextMenu.defaultSection().appendItem(
        i18nString3(UIStrings3.removeAllToTheRight),
        this.deletePaletteColors.bind(this, colorIndex, true),
        { jslogContext: "remove-all-to-the-right" }
      );
    }
    contextMenu.defaultSection().appendItem(
      i18nString3(UIStrings3.clearPalette),
      this.deletePaletteColors.bind(this, -1, true),
      { jslogContext: "clear-palette" }
    );
    void contextMenu.show();
  }
  deletePaletteColors(colorIndex, toRight) {
    const palette = this.customPaletteSetting.get();
    if (toRight) {
      palette.colors.splice(colorIndex + 1, palette.colors.length - colorIndex - 1);
    } else {
      palette.colors.splice(colorIndex, 1);
    }
    this.customPaletteSetting.set(palette);
    this.showPalette(palette, false);
  }
  colorSelected(color) {
    this.#setColor(color, "", void 0, void 0, ChangeSource.Other);
  }
  get color() {
    if (this.#color) {
      return this.#color;
    }
    return getColorFromHsva(this.gamut, this.hsv);
  }
  set color(color) {
    this.#setColor(color, "", void 0, color.format(), ChangeSource.Model);
    const colorValues = color.as(Common6.Color.Format.HSL).canonicalHSLA();
    UI4.ARIAUtils.setValueNow(this.#elements.hueElement, colorValues[0]);
    UI4.ARIAUtils.setValueText(this.#elements.alphaElement, colorValues[3]);
  }
  #setColor(colorOrHsv, colorString, colorName, colorFormat, changeSource) {
    if (colorString !== void 0) {
      this.#colorString = colorString;
    }
    if (colorFormat !== void 0) {
      this.colorFormat = convertColorFormat(colorFormat);
      this.gamut = doesFormatSupportDisplayP3(this.colorFormat) ? "display-p3" /* DISPLAY_P3 */ : "srgb" /* SRGB */;
    }
    if (Array.isArray(colorOrHsv)) {
      this.#color = void 0;
      this.hsv = colorOrHsv;
    } else if (colorOrHsv !== void 0) {
      this.#color = colorOrHsv;
      const oldHue = this.hsv ? this.hsv[0] : null;
      this.hsv = getHsvFromColor(this.gamut, colorOrHsv);
      if (oldHue !== null && colorOrHsv.as(Common6.Color.Format.LCH).isHuePowerless()) {
        this.hsv[0] = oldHue;
      }
    }
    this.#colorName = colorName;
    if (this.contrastInfo) {
      this.contrastInfo.setColor(Common6.Color.Legacy.fromHSVA(this.hsv), this.colorFormat);
    }
    this.updateHelperLocations();
    this.updateUI();
    if (changeSource !== ChangeSource.Input) {
      this.updateInput();
    }
    if (changeSource !== ChangeSource.Model) {
      this.element.dispatchEvent(new ColorChangedEvent(this.colorString()));
    }
  }
  colorName() {
    return this.#colorName;
  }
  colorString() {
    if (this.#colorString) {
      return this.#colorString;
    }
    const color = this.color;
    let colorString = this.colorFormat && this.colorFormat !== color.format() ? color.asString(this.colorFormat) : color.getAuthoredText() ?? color.asString();
    if (colorString) {
      return colorString;
    }
    if (this.colorFormat === Common6.Color.Format.HEX) {
      colorString = color.asString(Common6.Color.Format.HEXA);
    } else if (this.colorFormat === Common6.Color.Format.HSL) {
      colorString = color.asString(Common6.Color.Format.HSLA);
    } else if (this.colorFormat === Common6.Color.Format.HWB) {
      colorString = color.asString(Common6.Color.Format.HWBA);
    } else {
      colorString = color.asString(Common6.Color.Format.RGBA);
    }
    console.assert(Boolean(colorString));
    return colorString || "";
  }
  updateHelperLocations() {
    const h = this.hsv[0];
    const s = this.hsv[1];
    const v = this.hsv[2];
    const alpha = this.hsv[3];
    this.dragX = s * this.dragWidth;
    this.dragY = this.dragHeight - v * this.dragHeight;
    const dragX = Math.max(
      -this.colorDragElementHeight,
      Math.min(this.dragWidth - this.colorDragElementHeight, this.dragX - this.colorDragElementHeight)
    );
    const dragY = Math.max(
      -this.colorDragElementHeight,
      Math.min(this.dragHeight - this.colorDragElementHeight, this.dragY - this.colorDragElementHeight)
    );
    this.#elements.colorDragElement.positionAt(dragX, dragY);
    const hueSlideX = (1 - h) * this.hueAlphaWidth - this.slideHelperWidth;
    this.#elements.hueSlider.style.left = hueSlideX + "px";
    const alphaSlideX = alpha * this.hueAlphaWidth - this.slideHelperWidth;
    this.#elements.alphaSlider.style.left = alphaSlideX + "px";
  }
  updateInput() {
    if (this.colorFormat === Common6.Color.Format.HEX) {
      this.#elements.hexContainer.hidden = false;
      this.#elements.displayContainer.hidden = true;
      this.#elements.hexValue.value = this.color.asString((this.color.alpha ?? 1) !== 1 ? Common6.Color.Format.HEXA : Common6.Color.Format.HEX);
    } else {
      this.#elements.hexContainer.hidden = true;
      this.#elements.displayContainer.hidden = false;
      const spec = colorFormatSpec[this.colorFormat];
      const colorValues = spec.toValues(this.color);
      this.#elements.textLabels.textContent = spec.label;
      for (let i = 0; i < this.#elements.textValues.length; ++i) {
        UI4.ARIAUtils.setLabel(
          this.#elements.textValues[i],
          /** R in RGBA */
          i18nString3(UIStrings3.sInS, {
            PH1: this.#elements.textLabels.textContent.charAt(i),
            PH2: this.#elements.textLabels.textContent
          })
        );
        this.#elements.textValues[i].value = String(colorValues[i]);
      }
    }
  }
  hideSrgbOverlay() {
    if (this.#elements.colorElement.contains(this.#elements.srgbOverlay)) {
      this.#elements.colorElement.removeChild(this.#elements.srgbOverlay);
    }
  }
  showSrgbOverlay() {
    if (this.#elements.contrastDetails?.expanded() || this.gamut !== "display-p3" /* DISPLAY_P3 */) {
      return;
    }
    void this.#elements.srgbOverlay.render({
      hue: this.hsv[0],
      width: this.dragWidth,
      height: this.dragHeight
    });
    if (!this.#elements.colorElement.contains(this.#elements.srgbOverlay)) {
      this.#elements.colorElement.appendChild(this.#elements.srgbOverlay);
    }
  }
  updateSrgbOverlay() {
    if (this.gamut === "display-p3" /* DISPLAY_P3 */) {
      this.showSrgbOverlay();
    } else {
      this.hideSrgbOverlay();
    }
  }
  updateUI() {
    this.#elements.colorElement.style.backgroundColor = getColorFromHsva(this.gamut, [this.hsv[0], 1, 1, 1]).asString();
    if (this.#elements.contrastOverlay) {
      this.#elements.contrastOverlay.setDimensions(this.dragWidth, this.dragHeight);
    }
    this.updateSrgbOverlay();
    this.#updateSwatch();
    this.#elements.colorDragElement.style.backgroundColor = this.color.asString(Common6.Color.Format.LCH);
    const noAlpha = Common6.Color.Legacy.fromHSVA(this.hsv.slice(0, 3).concat(1));
    this.#elements.alphaElementBackground.style.backgroundImage = Platform3.StringUtilities.sprintf(
      "linear-gradient(to right, rgba(0,0,0,0), %s)",
      noAlpha.asString(Common6.Color.Format.LCH)
    );
    this.#elements.hueElement.classList.toggle("display-p3", doesFormatSupportDisplayP3(this.colorFormat));
  }
  #onCopyColor = () => {
    this.#swatchCopied = true;
    const colorString = this.#color || this.hsv ? this.colorString() || null : null;
    Host2.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(colorString);
    this.#updateSwatch();
  };
  #onResetCopyIcon = () => {
    if (!this.#swatchCopied) {
      return;
    }
    this.#swatchCopied = false;
    this.#updateSwatch();
  };
  #updateSwatch() {
    const hasColor = Boolean(this.#color || this.hsv);
    const colorString = hasColor ? this.colorString() || null : null;
    SWATCH_VIEW(
      {
        color: hasColor ? this.color : void 0,
        colorString,
        copied: this.#swatchCopied,
        onCopyText: this.#onCopyColor,
        onResetCopyIcon: this.#onResetCopyIcon
      },
      void 0,
      this.#elements.swatch
    );
  }
  async showFormatPicker(event) {
    const contextMenu = new FormatPickerContextMenu(this.color);
    this.isFormatPickerShown = true;
    await contextMenu.show(event, (newColor) => {
      this.#setColor(newColor, void 0, void 0, newColor.format(), ChangeSource.Other);
    });
    this.isFormatPickerShown = false;
  }
  /**
   * If the pasted input is parsable as a color, applies it converting to the current user format
   */
  pasted(event) {
    if (!event.clipboardData) {
      return;
    }
    const text = event.clipboardData.getData("text");
    const color = Common6.Color.parse(text);
    if (!color) {
      return;
    }
    this.#setColor(color, text, void 0, void 0, ChangeSource.Other);
    event.preventDefault();
  }
  #getValueSteppingForInput(element) {
    const channel = this.color.channels[this.#elements.textValues.indexOf(element)];
    switch (channel) {
      case Common6.Color.ColorChannel.R:
      case Common6.Color.ColorChannel.G:
      case Common6.Color.ColorChannel.B:
        return this.color instanceof Common6.Color.ColorFunction ? { step: 0.01, range: { min: 0, max: 1 } } : { step: 1, range: { min: 0, max: 255 } };
      case Common6.Color.ColorChannel.ALPHA:
      case Common6.Color.ColorChannel.X:
      case Common6.Color.ColorChannel.Y:
      case Common6.Color.ColorChannel.Z:
        return { step: 0.01, range: { min: 0, max: 1 } };
      default:
        return void 0;
    }
  }
  inputChanged(event) {
    const inputElement = event.currentTarget;
    const newValue = UI4.UIUtils.createReplacementString(
      inputElement.value,
      event,
      void 0,
      this.#getValueSteppingForInput(inputElement)
    );
    if (newValue) {
      inputElement.value = newValue;
      inputElement.selectionStart = 0;
      inputElement.selectionEnd = newValue.length;
      event.consume(true);
    }
    let color = null;
    let colorFormat;
    if (this.colorFormat === Common6.Color.Format.HEX) {
      color = Common6.Color.parse(this.#elements.hexValue.value);
    } else {
      const spec = colorFormatSpec[this.colorFormat];
      const colorTextValues = this.#elements.textValues.map((element) => element.value);
      if (colorTextValues.length !== 4) {
        return;
      }
      color = spec.fromValues(colorTextValues);
    }
    if (!color) {
      return;
    }
    this.#setColor(color, void 0, void 0, colorFormat, ChangeSource.Input);
  }
  wasShown() {
    super.wasShown();
    this.hueAlphaWidth = this.#elements.hueElement.offsetWidth;
    this.slideHelperWidth = this.#elements.hueSlider.offsetWidth / 2;
    this.dragWidth = this.#elements.colorElement.offsetWidth;
    this.dragHeight = this.#elements.colorElement.offsetHeight;
    this.colorDragElementHeight = this.#elements.colorDragElement.offsetHeight / 2;
    this.#setColor(void 0, void 0, void 0, void 0, ChangeSource.Model);
    if (!IS_NATIVE_EYE_DROPPER_AVAILABLE) {
      void this.toggleColorPicker(true);
    } else {
      this.#elements.colorPickerButton.setToggled(false);
    }
    if (this.#elements.contrastDetails && this.contrastDetailsBackgroundColorPickerToggledBound) {
      this.#elements.contrastDetails.addEventListener(
        "background-color-picker-will-be-toggled" /* BACKGROUND_COLOR_PICKER_WILL_BE_TOGGLED */,
        this.contrastDetailsBackgroundColorPickerToggledBound
      );
    }
  }
  willHide() {
    super.willHide();
    void this.toggleColorPicker(false);
    if (this.#elements.contrastDetails && this.contrastDetailsBackgroundColorPickerToggledBound) {
      this.#elements.contrastDetails.removeEventListener(
        "background-color-picker-will-be-toggled" /* BACKGROUND_COLOR_PICKER_WILL_BE_TOGGLED */,
        this.contrastDetailsBackgroundColorPickerToggledBound
      );
    }
  }
  async toggleColorPicker(enabled) {
    if (enabled === void 0) {
      enabled = this.#elements.colorPickerButton.isToggled();
    }
    this.#elements.contrastDetails?.stopPickingColor();
    if (!IS_NATIVE_EYE_DROPPER_AVAILABLE) {
      Host2.InspectorFrontendHost.InspectorFrontendHostInstance.setEyeDropperActive(enabled);
      if (enabled) {
        Host2.InspectorFrontendHost.InspectorFrontendHostInstance.events.addEventListener(
          Host2.InspectorFrontendHostAPI.Events.EyeDropperPickedColor,
          this.colorPickedBound
        );
      } else {
        Host2.InspectorFrontendHost.InspectorFrontendHostInstance.events.removeEventListener(
          Host2.InspectorFrontendHostAPI.Events.EyeDropperPickedColor,
          this.colorPickedBound
        );
      }
    } else if (IS_NATIVE_EYE_DROPPER_AVAILABLE && enabled) {
      const eyeDropper = new window.EyeDropper();
      this.eyeDropperAbortController = new AbortController();
      try {
        const hexColor = await eyeDropper.open({ signal: this.eyeDropperAbortController.signal });
        const color = Common6.Color.parse(hexColor.sRGBHex);
        this.#setColor(color ?? void 0, "", void 0, void 0, ChangeSource.Other);
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error(error);
        }
      }
      this.#elements.colorPickerButton.setToggled(false);
    } else if (IS_NATIVE_EYE_DROPPER_AVAILABLE && !enabled) {
      this.eyeDropperAbortController?.abort();
      this.eyeDropperAbortController = null;
    }
  }
  colorPicked({
    data: rgbColor
  }) {
    const rgba = [rgbColor.r, rgbColor.g, rgbColor.b, (rgbColor.a / 2.55 | 0) / 100];
    const color = Common6.Color.Legacy.fromRGBA(rgba);
    this.#setColor(color, "", void 0, void 0, ChangeSource.Other);
    Host2.InspectorFrontendHost.InspectorFrontendHostInstance.bringToFront();
  }
};
var ChangeSource = {
  Input: "Input",
  Model: "Model",
  Other: "Other"
};
var COLOR_CHIP_SIZE = 24;
var ITEMS_PER_PALETTE_ROW = 8;
var GeneratedPaletteTitle = "Page colors";
var PaletteGenerator = class {
  callback;
  frequencyMap = /* @__PURE__ */ new Map();
  constructor(callback) {
    this.callback = callback;
    const stylesheetPromises = [];
    for (const cssModel of SDK3.TargetManager.TargetManager.instance().models(SDK3.CSSModel.CSSModel)) {
      for (const stylesheet of cssModel.allStyleSheets()) {
        stylesheetPromises.push(this.processStylesheet(stylesheet));
      }
    }
    void Promise.all(stylesheetPromises).catch((error) => {
      console.error(error);
    }).then(this.finish.bind(this));
  }
  frequencyComparator(a, b) {
    return this.frequencyMap.get(b) - this.frequencyMap.get(a);
  }
  finish() {
    function hueComparator(a, b) {
      const hsva = paletteColors.get(a).as(Common6.Color.Format.HSL).hsva();
      const hsvb = paletteColors.get(b).as(Common6.Color.Format.HSL).hsva();
      if (hsvb[1] < 0.12 && hsva[1] < 0.12) {
        return hsvb[2] * hsvb[3] - hsva[2] * hsva[3];
      }
      if (hsvb[1] < 0.12) {
        return -1;
      }
      if (hsva[1] < 0.12) {
        return 1;
      }
      if (hsvb[0] === hsva[0]) {
        return hsvb[1] * hsvb[3] - hsva[1] * hsva[3];
      }
      return (hsvb[0] + 0.94) % 1 - (hsva[0] + 0.94) % 1;
    }
    let colors = [...this.frequencyMap.keys()];
    colors = colors.sort(this.frequencyComparator.bind(this));
    const paletteColors = /* @__PURE__ */ new Map();
    const colorsPerRow = 24;
    while (paletteColors.size < colorsPerRow && colors.length) {
      const colorText = colors.shift();
      const color = Common6.Color.parse(colorText);
      if (!color) {
        continue;
      }
      paletteColors.set(colorText, color);
    }
    this.callback({
      title: GeneratedPaletteTitle,
      colors: [...paletteColors.keys()].sort(hueComparator),
      colorNames: [],
      mutable: false
    });
  }
  async processStylesheet(stylesheet) {
    const contentDataOrError = await stylesheet.requestContentData();
    const text = TextUtils.ContentData.ContentData.textOr(contentDataOrError, "").toLowerCase();
    const regexResult = text.matchAll(/((?:rgb|hsl|hwb)a?\([^)]+\)|#[0-9a-f]{6}|#[0-9a-f]{3})/g);
    for (const { 0: c, index } of regexResult) {
      if (text.indexOf(";", index) < 0 || text.indexOf(":", index) > -1 && text.indexOf(":", index) < text.indexOf(";", index)) {
        continue;
      }
      const frequency = 1 + (this.frequencyMap.get(c) ?? 0);
      this.frequencyMap.set(c, frequency);
    }
  }
};
var MaterialPaletteShades = /* @__PURE__ */ new Map([
  [
    "#F44336",
    ["#FFEBEE", "#FFCDD2", "#EF9A9A", "#E57373", "#EF5350", "#F44336", "#E53935", "#D32F2F", "#C62828", "#B71C1C"]
  ],
  [
    "#E91E63",
    ["#FCE4EC", "#F8BBD0", "#F48FB1", "#F06292", "#EC407A", "#E91E63", "#D81B60", "#C2185B", "#AD1457", "#880E4F"]
  ],
  [
    "#9C27B0",
    ["#F3E5F5", "#E1BEE7", "#CE93D8", "#BA68C8", "#AB47BC", "#9C27B0", "#8E24AA", "#7B1FA2", "#6A1B9A", "#4A148C"]
  ],
  [
    "#673AB7",
    ["#EDE7F6", "#D1C4E9", "#B39DDB", "#9575CD", "#7E57C2", "#673AB7", "#5E35B1", "#512DA8", "#4527A0", "#311B92"]
  ],
  [
    "#3F51B5",
    ["#E8EAF6", "#C5CAE9", "#9FA8DA", "#7986CB", "#5C6BC0", "#3F51B5", "#3949AB", "#303F9F", "#283593", "#1A237E"]
  ],
  [
    "#2196F3",
    ["#E3F2FD", "#BBDEFB", "#90CAF9", "#64B5F6", "#42A5F5", "#2196F3", "#1E88E5", "#1976D2", "#1565C0", "#0D47A1"]
  ],
  [
    "#03A9F4",
    ["#E1F5FE", "#B3E5FC", "#81D4FA", "#4FC3F7", "#29B6F6", "#03A9F4", "#039BE5", "#0288D1", "#0277BD", "#01579B"]
  ],
  [
    "#00BCD4",
    ["#E0F7FA", "#B2EBF2", "#80DEEA", "#4DD0E1", "#26C6DA", "#00BCD4", "#00ACC1", "#0097A7", "#00838F", "#006064"]
  ],
  [
    "#009688",
    ["#E0F2F1", "#B2DFDB", "#80CBC4", "#4DB6AC", "#26A69A", "#009688", "#00897B", "#00796B", "#00695C", "#004D40"]
  ],
  [
    "#4CAF50",
    ["#E8F5E9", "#C8E6C9", "#A5D6A7", "#81C784", "#66BB6A", "#4CAF50", "#43A047", "#388E3C", "#2E7D32", "#1B5E20"]
  ],
  [
    "#8BC34A",
    ["#F1F8E9", "#DCEDC8", "#C5E1A5", "#AED581", "#9CCC65", "#8BC34A", "#7CB342", "#689F38", "#558B2F", "#33691E"]
  ],
  [
    "#CDDC39",
    ["#F9FBE7", "#F0F4C3", "#E6EE9C", "#DCE775", "#D4E157", "#CDDC39", "#C0CA33", "#AFB42B", "#9E9D24", "#827717"]
  ],
  [
    "#FFEB3B",
    ["#FFFDE7", "#FFF9C4", "#FFF59D", "#FFF176", "#FFEE58", "#FFEB3B", "#FDD835", "#FBC02D", "#F9A825", "#F57F17"]
  ],
  [
    "#FFC107",
    ["#FFF8E1", "#FFECB3", "#FFE082", "#FFD54F", "#FFCA28", "#FFC107", "#FFB300", "#FFA000", "#FF8F00", "#FF6F00"]
  ],
  [
    "#FF9800",
    ["#FFF3E0", "#FFE0B2", "#FFCC80", "#FFB74D", "#FFA726", "#FF9800", "#FB8C00", "#F57C00", "#EF6C00", "#E65100"]
  ],
  [
    "#FF5722",
    ["#FBE9E7", "#FFCCBC", "#FFAB91", "#FF8A65", "#FF7043", "#FF5722", "#F4511E", "#E64A19", "#D84315", "#BF360C"]
  ],
  [
    "#795548",
    ["#EFEBE9", "#D7CCC8", "#BCAAA4", "#A1887F", "#8D6E63", "#795548", "#6D4C41", "#5D4037", "#4E342E", "#3E2723"]
  ],
  [
    "#9E9E9E",
    ["#FAFAFA", "#F5F5F5", "#EEEEEE", "#E0E0E0", "#BDBDBD", "#9E9E9E", "#757575", "#616161", "#424242", "#212121"]
  ],
  [
    "#607D8B",
    ["#ECEFF1", "#CFD8DC", "#B0BEC5", "#90A4AE", "#78909C", "#607D8B", "#546E7A", "#455A64", "#37474F", "#263238"]
  ]
]);
var MaterialPalette = {
  title: "Material",
  mutable: false,
  matchUserFormat: true,
  colors: [...MaterialPaletteShades.keys()],
  colorNames: []
};
function renderSwatch(input) {
  const lchColor = input.color?.as(Common6.Color.Format.LCH);
  const onCopyText = (event) => {
    input.onCopyText();
    event.consume();
  };
  const onKeyDown = (event) => {
    if (Platform3.KeyboardUtilities.isEnterOrSpaceKey(event)) {
      onCopyText(event);
    }
  };
  return html2`
    <span class=${classMap2({
    "swatch-inner": true,
    "swatch-inner-white": Boolean(lchColor && lchColor.l > 90)
  })} style=${styleMap2({
    "background-color": lchColor?.asString()
  })}></span>
    <span class="swatch-overlay"
        role="button"
        aria-pressed=${input.copied ? "true" : "false"}
        aria-label=${i18nString3(UIStrings3.copyColorToClipboard)}
        tabindex="0"
        ?hidden=${!input.colorString}
        @click=${onCopyText}
        @keydown=${onKeyDown}
        @mouseout=${input.onResetCopyIcon}
        @blur=${input.onResetCopyIcon}>
      <devtools-icon
          class="copy-color-icon"
          name=${input.copied ? "checkmark" : "copy"}
          title=${i18nString3(UIStrings3.copyColorToClipboard)}></devtools-icon>
    </span>
  `;
}
var SWATCH_VIEW = (input, _output, target) => {
  render2(renderSwatch(input), target, {
    container: {
      classes: ["swatch"],
      attributes: {
        jslog: `${VisualLogging.action("copy-color").track({ click: true })}`
      }
    }
  });
};
var ColorChangedEvent = class _ColorChangedEvent extends Event {
  static eventName = "spectrumcolorchanged";
  data;
  constructor(color) {
    super(_ColorChangedEvent.eventName, {});
    this.data = color;
  }
};
var SizeChangedEvent = class _SizeChangedEvent extends Event {
  static eventName = "sizechanged";
  constructor() {
    super(_SizeChangedEvent.eventName, {});
  }
};
export {
  ColorFormatSpec_exports as ColorFormatSpec,
  ContrastDetails_exports as ContrastDetails,
  ContrastInfo_exports as ContrastInfo,
  ContrastOverlay_exports as ContrastOverlay,
  FormatPickerContextMenu_exports as FormatPickerContextMenu,
  Spectrum_exports as Spectrum
};
//# sourceMappingURL=color_picker.js.map

// Copyright 2015 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import * as Common from '../../core/common/common.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as Platform from '../../core/platform/platform.js';
import * as Bindings from '../../models/bindings/bindings.js';
import * as ColorPicker from '../../ui/legacy/components/color_picker/color_picker.js';
import * as InlineEditor from '../../ui/legacy/components/inline_editor/inline_editor.js';
import * as UI from '../../ui/legacy/legacy.js';
import { ValueEditEvent } from './PropertyRenderer.js';
const UIStrings = {
    /**
     * @description Tooltip text for an icon that opens the cubic bezier editor, which is a tool that
     * allows the user to edit cubic-bezier CSS properties directly.
     */
    openCubicBezierEditor: 'Open cubic bezier editor',
};
const str_ = i18n.i18n.registerUIStrings('panels/elements/ColorSwatchPopoverIcon.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);
export class BezierPopoverIcon {
    #propertyData;
    #swatchPopoverHelper;
    #swatch;
    #match;
    #context;
    #boundBezierChanged;
    #boundOnScroll;
    #bezierEditor;
    #scrollerElement;
    #originalPropertyText;
    constructor({ propertyData, swatchPopoverHelper, swatch, match, context, }) {
        this.#propertyData = propertyData;
        this.#swatchPopoverHelper = swatchPopoverHelper;
        this.#swatch = swatch;
        this.#match = match;
        this.#context = context;
        UI.Tooltip.Tooltip.install(this.#swatch, i18nString(UIStrings.openCubicBezierEditor));
        this.#swatch.addEventListener('click', this.#iconClick.bind(this), false);
        this.#swatch.addEventListener('keydown', this.#iconClick.bind(this), false);
        this.#swatch.addEventListener('mousedown', (event) => event.consume(), false);
        this.#boundBezierChanged = this.#bezierChanged.bind(this);
        this.#boundOnScroll = this.#onScroll.bind(this);
    }
    #iconClick(event) {
        if (event instanceof KeyboardEvent && !Platform.KeyboardUtilities.isEnterOrSpaceKey(event)) {
            return;
        }
        event.consume(true);
        if (this.#swatchPopoverHelper.isShowing()) {
            this.#swatchPopoverHelper.hide(true);
            return;
        }
        const text = this.#context.edits?.getEdit(this.#match) ?? this.#context.matchedResult.getComputedText(this.#match.node);
        const model = InlineEditor.AnimationTimingModel.AnimationTimingModel.parse(text) ||
            InlineEditor.AnimationTimingModel.LINEAR_BEZIER;
        this.#bezierEditor = new InlineEditor.BezierEditor.BezierEditor(model);
        this.#bezierEditor.element.addEventListener(InlineEditor.BezierEditor.BezierChangedEvent.eventName, this.#boundBezierChanged);
        this.#swatchPopoverHelper.show(this.#bezierEditor, this.#swatch, this.#onPopoverHidden.bind(this));
        this.#scrollerElement = this.#swatch.enclosingNodeOrSelfWithClass('style-panes-wrapper');
        if (this.#scrollerElement) {
            this.#scrollerElement.addEventListener('scroll', this.#boundOnScroll, false);
        }
        this.#originalPropertyText = this.#propertyData.property.propertyText;
        this.#propertyData.stylesContainer().setEditingStyle(true);
        const uiLocation = Bindings.CSSWorkspaceBinding.CSSWorkspaceBinding.instance().propertyUILocation(this.#propertyData.property, false /* forName */);
        if (uiLocation) {
            void Common.Revealer.reveal(uiLocation, true /* omitFocus */);
        }
    }
    #bezierChanged(event) {
        this.#swatch.dispatchEvent(new ValueEditEvent(event.data));
        this.#context.recordEdit(this.#match, event.data);
        void this.#propertyData.applyStyleText(this.#propertyData.renderedPropertyText(), false);
    }
    #onScroll(_event) {
        this.#swatchPopoverHelper.hide(true);
    }
    #onPopoverHidden(commitEdit) {
        if (this.#scrollerElement) {
            this.#scrollerElement.removeEventListener('scroll', this.#boundOnScroll, false);
        }
        if (this.#bezierEditor) {
            this.#bezierEditor.element.removeEventListener(InlineEditor.BezierEditor.BezierChangedEvent.eventName, this.#boundBezierChanged);
        }
        this.#bezierEditor = undefined;
        const propertyText = commitEdit ? this.#propertyData.renderedPropertyText() : this.#originalPropertyText || '';
        void this.#propertyData.applyStyleText(propertyText, true);
        this.#propertyData.stylesContainer().setEditingStyle(false);
        this.#originalPropertyText = undefined;
    }
}
export var ColorSwatchPopoverIconEvents;
(function (ColorSwatchPopoverIconEvents) {
    ColorSwatchPopoverIconEvents["COLOR_CHANGED"] = "colorchanged";
})(ColorSwatchPopoverIconEvents || (ColorSwatchPopoverIconEvents = {}));
export class ColorSwatchPopoverIcon extends Common.ObjectWrapper.ObjectWrapper {
    #propertyData;
    #swatchPopoverHelper;
    #swatch;
    #boundSpectrumChanged;
    #boundSpectrumResized;
    #boundOnScroll;
    #spectrum;
    #scrollerElement;
    #originalPropertyText;
    constructor(propertyData, swatchPopoverHelper, swatch) {
        super();
        this.#propertyData = propertyData;
        this.#swatchPopoverHelper = swatchPopoverHelper;
        this.#swatch = swatch;
        this.#swatch.addEventListener(InlineEditor.ColorSwatch.ClickEvent.eventName, this.#iconClick.bind(this));
        this.#boundSpectrumChanged = this.#spectrumChanged.bind(this);
        this.#boundSpectrumResized = this.#spectrumResized.bind(this);
        this.#boundOnScroll = this.#onScroll.bind(this);
    }
    #generateCSSVariablesPalette() {
        const matchedStyles = this.#propertyData.matchedStyles();
        const style = this.#propertyData.property.ownerStyle;
        const cssVariables = matchedStyles.availableCSSVariables(style);
        const colors = [];
        const colorNames = [];
        for (const cssVariable of cssVariables) {
            if (cssVariable === this.#propertyData.property.name) {
                continue;
            }
            const value = matchedStyles.computeCSSVariable(style, cssVariable);
            if (!value) {
                continue;
            }
            const color = Common.Color.parse(value.value);
            if (!color) {
                continue;
            }
            colors.push(value.value);
            colorNames.push(cssVariable);
        }
        return { title: 'CSS Variables', mutable: false, matchUserFormat: true, colors, colorNames };
    }
    #iconClick(event) {
        event.consume(true);
        this.showPopover();
    }
    async toggleEyeDropper() {
        await this.#spectrum?.toggleColorPicker();
    }
    showPopover() {
        if (this.#swatchPopoverHelper.isShowing()) {
            this.#swatchPopoverHelper.hide(true);
            return;
        }
        const color = this.#swatch.color;
        if (!color) {
            return;
        }
        const cssModel = this.#propertyData.stylesContainer().cssModel();
        const nodeId = this.#propertyData.stylesContainer().node()?.id;
        const contrastInfo = this.#propertyData.property.name === 'color' && cssModel && nodeId !== undefined ?
            new ColorPicker.ContrastInfo.ContrastInfo(null, /* isLoading= */ true) :
            null;
        this.#spectrum = new ColorPicker.Spectrum.Spectrum(contrastInfo);
        this.#spectrum.color = color;
        this.#spectrum.addPalette(this.#generateCSSVariablesPalette());
        if (contrastInfo && cssModel && nodeId !== undefined) {
            void this.#refreshContrastInfo(cssModel, nodeId, contrastInfo, this.#spectrum);
        }
        this.#spectrum.element.addEventListener(ColorPicker.Spectrum.SizeChangedEvent.eventName, this.#boundSpectrumResized);
        this.#spectrum.element.addEventListener(ColorPicker.Spectrum.ColorChangedEvent.eventName, this.#boundSpectrumChanged);
        this.#swatchPopoverHelper.show(this.#spectrum, this.#swatch, this.#onPopoverHidden.bind(this));
        this.#scrollerElement = this.#swatch.enclosingNodeOrSelfWithClass('style-panes-wrapper');
        if (this.#scrollerElement) {
            this.#scrollerElement.addEventListener('scroll', this.#boundOnScroll, false);
        }
        this.#originalPropertyText = this.#propertyData.property.propertyText;
        this.#propertyData.stylesContainer().setEditingStyle(true);
        const uiLocation = Bindings.CSSWorkspaceBinding.CSSWorkspaceBinding.instance().propertyUILocation(this.#propertyData.property, false /* forName */);
        if (uiLocation) {
            void Common.Revealer.reveal(uiLocation, true /* omitFocus */);
        }
        UI.Context.Context.instance().setFlavor(ColorSwatchPopoverIcon, this);
    }
    async #refreshContrastInfo(cssModel, nodeId, contrastInfo, spectrum) {
        let bgColors = null;
        try {
            bgColors = (await cssModel.getBackgroundColors(nodeId)) ?? null;
        }
        catch {
            bgColors = null;
        }
        if (this.#spectrum !== spectrum) {
            return;
        }
        contrastInfo.update(bgColors);
    }
    #spectrumResized() {
        this.#swatchPopoverHelper.reposition();
    }
    async #spectrumChanged(event) {
        const getColor = (colorText) => {
            const color = Common.Color.parse(colorText);
            const customProperty = this.#spectrum?.colorName()?.startsWith('--') && `var(${this.#spectrum.colorName()})`;
            if (!color || !customProperty) {
                return color;
            }
            if (color.is("hex" /* Common.Color.Format.HEX */) || color.is("hexa" /* Common.Color.Format.HEXA */) ||
                color.is("rgb" /* Common.Color.Format.RGB */) || color.is("rgba" /* Common.Color.Format.RGBA */)) {
                return new Common.Color.Legacy(color.rgba(), color.format(), customProperty);
            }
            if (color.is("hsl" /* Common.Color.Format.HSL */)) {
                return new Common.Color.HSL(color.h, color.s, color.l, color.alpha, customProperty);
            }
            if (color.is("hwb" /* Common.Color.Format.HWB */)) {
                return new Common.Color.HWB(color.h, color.w, color.b, color.alpha, customProperty);
            }
            if (color.is("lch" /* Common.Color.Format.LCH */)) {
                return new Common.Color.LCH(color.l, color.c, color.h, color.alpha, customProperty);
            }
            if (color.is("oklch" /* Common.Color.Format.OKLCH */)) {
                return new Common.Color.Oklch(color.l, color.c, color.h, color.alpha, customProperty);
            }
            if (color.is("lab" /* Common.Color.Format.LAB */)) {
                return new Common.Color.Lab(color.l, color.a, color.b, color.alpha, customProperty);
            }
            if (color.is("oklab" /* Common.Color.Format.OKLAB */)) {
                return new Common.Color.Oklab(color.l, color.a, color.b, color.alpha, customProperty);
            }
            if (color.is("srgb" /* Common.Color.Format.SRGB */) || color.is("srgb-linear" /* Common.Color.Format.SRGB_LINEAR */) ||
                color.is("display-p3" /* Common.Color.Format.DISPLAY_P3 */) || color.is("display-p3-linear" /* Common.Color.Format.DISPLAY_P3_LINEAR */) ||
                color.is("a98-rgb" /* Common.Color.Format.A98_RGB */) || color.is("prophoto-rgb" /* Common.Color.Format.PROPHOTO_RGB */) ||
                color.is("rec2020" /* Common.Color.Format.REC_2020 */) || color.is("xyz" /* Common.Color.Format.XYZ */) ||
                color.is("xyz-d50" /* Common.Color.Format.XYZ_D50 */) || color.is("xyz-d65" /* Common.Color.Format.XYZ_D65 */)) {
                return new Common.Color.ColorFunction(color.colorSpace, color.p0, color.p1, color.p2, color.alpha, customProperty);
            }
            throw new Error(`Forgot to handle color format ${color.format()}`);
        };
        const color = getColor(event.data);
        if (!color) {
            return;
        }
        this.#swatch.renderColor(color);
        this.dispatchEventToListeners("colorchanged" /* ColorSwatchPopoverIconEvents.COLOR_CHANGED */, color);
    }
    #onScroll(_event) {
        this.#swatchPopoverHelper.hide(true);
    }
    #onPopoverHidden(commitEdit) {
        if (this.#scrollerElement) {
            this.#scrollerElement.removeEventListener('scroll', this.#boundOnScroll, false);
        }
        if (this.#spectrum) {
            this.#spectrum.element.removeEventListener(ColorPicker.Spectrum.SizeChangedEvent.eventName, this.#boundSpectrumResized);
            this.#spectrum.element.removeEventListener(ColorPicker.Spectrum.ColorChangedEvent.eventName, this.#boundSpectrumChanged);
        }
        this.#spectrum = undefined;
        const propertyText = commitEdit ? this.#propertyData.renderedPropertyText() : this.#originalPropertyText || '';
        void this.#propertyData.applyStyleText(propertyText, true);
        this.#propertyData.stylesContainer().setEditingStyle(false);
        this.#originalPropertyText = undefined;
        UI.Context.Context.instance().setFlavor(ColorSwatchPopoverIcon, null);
    }
}
export var ShadowEvents;
(function (ShadowEvents) {
    ShadowEvents["SHADOW_CHANGED"] = "shadowChanged";
})(ShadowEvents || (ShadowEvents = {}));
export class ShadowSwatchPopoverHelper extends Common.ObjectWrapper.ObjectWrapper {
    #propertyData;
    #swatchPopoverHelper;
    #boundShadowChanged;
    #boundOnScroll;
    #cssShadowEditor;
    #scrollerElement;
    #originalPropertyText;
    constructor(propertyData, swatchPopoverHelper) {
        super();
        this.#propertyData = propertyData;
        this.#swatchPopoverHelper = swatchPopoverHelper;
        this.#boundShadowChanged = this.#shadowChanged.bind(this);
        this.#boundOnScroll = this.#onScroll.bind(this);
    }
    showPopover(model, anchorElement) {
        if (this.#swatchPopoverHelper.isShowing()) {
            this.#swatchPopoverHelper.hide(true);
            return;
        }
        this.#cssShadowEditor = new InlineEditor.CSSShadowEditor.CSSShadowEditor();
        this.#cssShadowEditor.element.classList.toggle('with-padding', true);
        this.#cssShadowEditor.setModel(model);
        this.#cssShadowEditor.addEventListener("ShadowChanged" /* InlineEditor.CSSShadowEditor.Events.SHADOW_CHANGED */, this.#boundShadowChanged);
        this.#swatchPopoverHelper.show(this.#cssShadowEditor, anchorElement, this.#onPopoverHidden.bind(this));
        this.#scrollerElement = anchorElement.enclosingNodeOrSelfWithClass('style-panes-wrapper');
        if (this.#scrollerElement) {
            this.#scrollerElement.addEventListener('scroll', this.#boundOnScroll, false);
        }
        this.#originalPropertyText = this.#propertyData.property.propertyText;
        this.#propertyData.stylesContainer().setEditingStyle(true);
        const uiLocation = Bindings.CSSWorkspaceBinding.CSSWorkspaceBinding.instance().propertyUILocation(this.#propertyData.property, false /* forName */);
        if (uiLocation) {
            void Common.Revealer.reveal(uiLocation, true /* omitFocus */);
        }
    }
    #shadowChanged(event) {
        this.dispatchEventToListeners("shadowChanged" /* ShadowEvents.SHADOW_CHANGED */, event.data);
    }
    #onScroll(_event) {
        this.#swatchPopoverHelper.hide(true);
    }
    #onPopoverHidden(commitEdit) {
        if (this.#scrollerElement) {
            this.#scrollerElement.removeEventListener('scroll', this.#boundOnScroll, false);
        }
        if (this.#cssShadowEditor) {
            this.#cssShadowEditor.removeEventListener("ShadowChanged" /* InlineEditor.CSSShadowEditor.Events.SHADOW_CHANGED */, this.#boundShadowChanged);
        }
        this.#cssShadowEditor = undefined;
        const propertyText = commitEdit ? this.#propertyData.renderedPropertyText() : this.#originalPropertyText || '';
        void this.#propertyData.applyStyleText(propertyText, true);
        this.#propertyData.stylesContainer().setEditingStyle(false);
        this.#originalPropertyText = undefined;
    }
}
//# sourceMappingURL=ColorSwatchPopoverIcon.js.map
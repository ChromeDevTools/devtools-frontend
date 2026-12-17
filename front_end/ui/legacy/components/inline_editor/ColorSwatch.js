// Copyright 2020 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import * as i18n from '../../../../core/i18n/i18n.js';
import * as ColorPicker from '../../../legacy/components/color_picker/color_picker.js';
import * as Lit from '../../../lit/lit.js';
import * as VisualLogging from '../../../visual_logging/visual_logging.js';
import colorSwatchStyles from './colorSwatch.css.js';
const { html, render, Directives: { classMap, ref, styleMap } } = Lit;
const UIStrings = {
    /**
     * @description Tooltip text for the color swatch in the inline editor.
     */
    shiftclickToChangeColorFormat: 'Shift-click to change color format',
};
const str_ = i18n.i18n.registerUIStrings('ui/legacy/components/inline_editor/ColorSwatch.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);
export class ColorFormatChangedEvent extends Event {
    static eventName = 'colorformatchanged';
    data;
    constructor(color) {
        super(ColorFormatChangedEvent.eventName, {});
        this.data = { color };
    }
}
export class ColorChangedEvent extends Event {
    static eventName = 'colorchanged';
    data;
    constructor(color) {
        super(ColorChangedEvent.eventName, {});
        this.data = { color };
    }
}
export class ClickEvent extends Event {
    static eventName = 'swatchclick';
    constructor() {
        super(ClickEvent.eventName, {});
    }
}
function stopPropagation(event) {
    event.stopPropagation();
}
export const DEFAULT_VIEW = (input, output, target) => {
    const colorSwatchClasses = classMap({
        'color-swatch': true,
        readonly: input.readonly,
    });
    const showFormatPicker = (event) => {
        const contextMenu = new ColorPicker.FormatPickerContextMenu.FormatPickerContextMenu(input.color);
        void contextMenu.show(event, input.onColorFormatChanged);
    };
    const onClick = (event) => {
        if (input.readonly || event.button > 1) {
            return;
        }
        event.stopPropagation();
        if (event.shiftKey) {
            showFormatPicker(event);
        }
        else {
            input.onClick();
        }
    };
    const onKeyDown = (event) => {
        if (!(event instanceof KeyboardEvent) || input.readonly || event.isComposing ||
            (event.key !== 'Enter' && event.key !== ' ')) {
            return;
        }
        event.stopPropagation();
        if (event.shiftKey) {
            showFormatPicker(event);
        }
        else {
            input.onClick();
        }
    };
    const onSwatchRef = (element) => {
        output.getAnchorBox = element ? () => element.boxInWindow() : undefined;
    };
    // Disabled until https://crbug.com/1079231 is fixed.
    // clang-format off
    // Note that whitespace between nodes is removed on purpose to avoid pushing these elements apart. Do not
    // re-format the HTML code.
    render(html `<style>${colorSwatchStyles}</style><span
        class=${colorSwatchClasses}
        title=${input.tooltip}
        ${ref(onSwatchRef)}><span
          class="color-swatch-inner"
          style=${styleMap({ 'background-color': input.backgroundColor })}
          jslog=${VisualLogging.showStyleEditor('color').track({ click: true })}
          @click=${onClick}
          @mousedown=${stopPropagation}
          @dblclick=${stopPropagation}></span></span>`, target, { container: { listeners: { keydown: onKeyDown } } });
    // clang-format on
};
export class ColorSwatch extends HTMLElement {
    #shadow = this.attachShadow({ mode: 'open' });
    #view;
    #output = {};
    #tooltip = i18nString(UIStrings.shiftclickToChangeColorFormat);
    #color = null;
    #readonly = false;
    #onClick = () => this.#activate();
    #onColorFormatChanged = (color) => {
        if (this.#readonly) {
            return;
        }
        this.dispatchEvent(new ColorFormatChangedEvent(color));
    };
    constructor(tooltip, view = DEFAULT_VIEW) {
        super();
        if (tooltip) {
            this.#tooltip = tooltip;
        }
        this.#view = view;
        this.tabIndex = -1;
    }
    static isColorSwatch(element) {
        return element.localName === 'devtools-color-swatch';
    }
    /** Whether clicking the swatch is ignored instead of opening the color editor. */
    get readonly() {
        return this.#readonly;
    }
    set readonly(readonly) {
        this.setReadonly(readonly);
    }
    setReadonly(readonly) {
        if (this.#readonly === readonly) {
            return;
        }
        this.#readonly = readonly;
        if (this.#color) {
            this.renderColor(this.#color);
        }
    }
    set color(color) {
        this.renderColor(color);
    }
    get color() {
        return this.#color;
    }
    get anchorBox() {
        return this.#output.getAnchorBox?.() ?? null;
    }
    getText() {
        return this.#color?.getAuthoredText() ?? this.#color?.asString();
    }
    /**
     * Render this swatch given a color object.
     * @param color The color object to use for this swatch.
     */
    renderColor(color) {
        this.#color = color;
        // Render synchronously: callers read the rendered shadow DOM and
        // `anchorBox` right after setting the color.
        const input = {
            color,
            backgroundColor: color.asString(),
            tooltip: this.#tooltip,
            readonly: this.#readonly,
            onClick: this.#onClick,
            onColorFormatChanged: this.#onColorFormatChanged,
        };
        this.#view(input, this.#output, this.#shadow);
    }
    #activate() {
        if (this.#readonly) {
            return;
        }
        this.dispatchEvent(new ClickEvent());
    }
    setColor(color) {
        this.renderColor(color);
        this.dispatchEvent(new ColorChangedEvent(color));
    }
}
customElements.define('devtools-color-swatch', ColorSwatch);
//# sourceMappingURL=ColorSwatch.js.map
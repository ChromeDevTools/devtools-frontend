// Copyright 2022 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import * as Common from '../../core/common/common.js';
import { Directives, html } from '../../ui/lit/lit.js';
import * as VisualLogging from '../../ui/visual_logging/visual_logging.js';
const { classMap, ifDefined, styleMap } = Directives;
export function serializeColorMix(space, items) {
    return `color-mix(${space ? `${space}, ` : ''}${items.join(', ')})`;
}
export function mixedColor(swatchElement) {
    const icon = swatchElement?.matches('.swatch-icon') ? swatchElement : swatchElement?.querySelector('.swatch-icon');
    const colorText = icon?.computedStyleMap().get('color')?.toString() ?? null;
    return colorText ? Common.Color.parse(colorText) : null;
}
export function renderColorMixSwatch(input) {
    if (!input.colorMixText || input.colors.some(color => !color)) {
        return html `<span class="color-mix-swatch">${input.colorMixText}</span>`;
    }
    // The icon shows how two colors overlap into the mixed color. It shows
    // only the mixed color when there's one color, or more than two.
    const mixOnly = input.colors.length !== 2;
    // Disabled until https://crbug.com/1079231 is fixed.
    // clang-format off
    // Note that whitespace between nodes is removed on purpose to avoid pushing these elements apart. Do not
    // re-format the HTML code.
    return html `<span
    class="color-mix-swatch"
    tabindex="-1"
    aria-label=${input.colorMixText}
    aria-details=${ifDefined(input.tooltipId)}
  ><span class=${classMap({ 'swatch-icon': true, 'mix-only': mixOnly })}
    jslog=${VisualLogging.cssColorMix()}
    style=${styleMap({ '--color': input.colorMixText, color: input.colorMixText })}>${mixOnly ? html `<span
      class="swatch" style=${styleMap({ '--color': input.colorMixText })}></span>` : html `<span
      class="swatch swatch-left" style=${styleMap({ '--color': input.colors[0] })}></span><span
      class="swatch swatch-right" style=${styleMap({ '--color': input.colors[1] })}></span><span
      class="swatch swatch-mix" style=${styleMap({ '--color': input.colorMixText })}></span>`}</span></span>`;
    // clang-format on
}
//# sourceMappingURL=ColorMixSwatch.js.map
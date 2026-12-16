// Copyright 2020 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as Lit from '../../../lit/lit.js';

import cssAngleSwatchStyles from './cssAngleSwatch.css.js';
import {type Angle, get2DTranslationsForAngle} from './CSSAngleUtils.js';

const {html, Directives: {styleMap}} = Lit;

const SWATCH_WIDTH = 11;

export interface CSSAngleSwatchOptions {
  onClick?: (event: MouseEvent) => void;
  onMousedown?: (event: MouseEvent) => void;
  onDblclick?: (event: MouseEvent) => void;
}

export function renderCSSAngleSwatch(angle: Angle, options?: CSSAngleSwatchOptions): Lit.TemplateResult {
  const {translateX, translateY} = get2DTranslationsForAngle(angle, SWATCH_WIDTH / 4);
  const miniHandStyle = {
    transform: `translate(${translateX}px, ${translateY}px) rotate(${angle.value}${angle.unit})`,
  };

  // clang-format off
  return html`
    <span
      class="css-angle-swatch"
      @click=${options?.onClick}
      @mousedown=${options?.onMousedown}
      @dblclick=${options?.onDblclick}
    ><style>${cssAngleSwatchStyles}</style><span class="swatch"><span class="mini-hand" style=${styleMap(miniHandStyle)}></span></span></span>
  `;
  // clang-format on
}

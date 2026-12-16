// Copyright 2015 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import '../../ui/kit/kit.js';

import * as i18n from '../../core/i18n/i18n.js';
import type * as Lit from '../../ui/lit/lit.js';
import {html} from '../../ui/lit/lit.js';
import * as VisualLogging from '../../ui/visual_logging/visual_logging.js';

const UIStrings = {
  /**
   * @description Tooltip text for an icon that opens the shadow editor. The shadow editor is a tool
   * which allows the user to edit CSS shadow properties.
   */
  openShadowEditor: 'Open shadow editor',
} as const;
const str_ = i18n.i18n.registerUIStrings('panels/elements/CSSShadowSwatch.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);

export interface CSSShadowSwatchOptions {
  onClick: (event: MouseEvent) => void;
  onKeydown: (event: KeyboardEvent) => void;
  onMousedown: (event: MouseEvent) => void;
}

export function renderCSSShadowSwatch(options: CSSShadowSwatchOptions): Lit.TemplateResult {
  // clang-format off
  return html`<span
    class="css-shadow-swatch"
    role="button"
    title=${i18nString(UIStrings.openShadowEditor)}
    jslog=${VisualLogging.showStyleEditor('css-shadow').track({click: true})}
    @click=${options.onClick}
    @keydown=${options.onKeydown}
    @mousedown=${options.onMousedown}
  ><devtools-icon tabindex="-1" name="shadow" class="shadow-swatch-icon"></devtools-icon></span>`;
  // clang-format on
}

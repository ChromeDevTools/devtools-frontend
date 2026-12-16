// Copyright 2020 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as Platform from '../../../core/platform/platform.js';
import * as Lit from '../../../ui/lit/lit.js';
import * as VisualLogging from '../../../ui/visual_logging/visual_logging.js';

import linkSwatchStyles from './linkSwatch.css.js';

const {html, nothing, Directives: {ifDefined, classMap}} = Lit;

export interface LinkSwatchInput {
  text: string;
  isDefined: boolean;
  title?: string;
  tooltipId?: string;
  jslogContext?: string;
  classes?: string;
  onLinkActivate: (linkText: string) => void;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
}

export function renderLinkSwatch(input: LinkSwatchInput): Lit.TemplateResult {
  const {isDefined, text, title, tooltipId, jslogContext, classes} = input;
  const buttonClasses = classMap({
    'link-style': true,
    'text-button': true,
    'link-swatch-link': true,
    undefined: !isDefined,
  });

  // The linkText's space must be removed, otherwise it cannot be triggered when clicked.
  const linkText = text.trim();
  const onActivate = (event: MouseEvent|KeyboardEvent): void => {
    if (event instanceof MouseEvent && event.button !== 0) {
      return;
    }
    if (event instanceof KeyboardEvent && event.key !== Platform.KeyboardUtilities.ENTER_KEY && event.key !== ' ') {
      return;
    }
    input.onLinkActivate(linkText);
    event.consume(true);
  };
  const activationHandler = isDefined ? onActivate : null;

  // clang-format off
  return html`<span
    class=${`link-swatch${classes ? ` ${classes}` : ''}`}
    @mouseenter=${input.onMouseEnter}
    @mouseleave=${input.onMouseLeave}
  ><style>${linkSwatchStyles}</style><button
    .disabled=${!isDefined}
    class=${buttonClasses}
    type="button"
    title=${ifDefined(title)}
    aria-details=${ifDefined(tooltipId)}
    @click=${activationHandler}
    @keydown=${activationHandler}
    role="link"
    jslog=${jslogContext ? VisualLogging.link().track({click: true}).context(jslogContext) : nothing}
    tabindex=${ifDefined(isDefined ? -1 : undefined)}
  >${text}</button></span>`;
  // clang-format on
}

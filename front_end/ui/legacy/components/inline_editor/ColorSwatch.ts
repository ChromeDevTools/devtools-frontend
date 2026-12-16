// Copyright 2020 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import type * as Common from '../../../../core/common/common.js';
import * as i18n from '../../../../core/i18n/i18n.js';
import * as ColorPicker from '../../../legacy/components/color_picker/color_picker.js';
import * as Lit from '../../../lit/lit.js';
import * as VisualLogging from '../../../visual_logging/visual_logging.js';

import colorSwatchStyles from './colorSwatch.css.js';

const {html, render, Directives: {classMap, ref, styleMap}} = Lit;

const UIStrings = {
  /**
   * @description Tooltip text for the color swatch in the inline editor.
   */
  shiftclickToChangeColorFormat: 'Shift-click to change color format',
} as const;
const str_ = i18n.i18n.registerUIStrings('ui/legacy/components/inline_editor/ColorSwatch.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);

export class ColorFormatChangedEvent extends Event {
  static readonly eventName = 'colorformatchanged';

  data: {color: Common.Color.Color};

  constructor(color: Common.Color.Color) {
    super(ColorFormatChangedEvent.eventName, {});
    this.data = {color};
  }
}

export class ColorChangedEvent extends Event {
  static readonly eventName = 'colorchanged';

  data: {color: Common.Color.Color};

  constructor(color: Common.Color.Color) {
    super(ColorChangedEvent.eventName, {});
    this.data = {color};
  }
}

export class ClickEvent extends Event {
  static readonly eventName = 'swatchclick';

  constructor() {
    super(ClickEvent.eventName, {});
  }
}

export interface ViewInput {
  /** The color represented by the swatch, used to populate the format picker menu. */
  color: Common.Color.Color;
  /** The CSS color string used as the background of the swatch. */
  backgroundColor: string;
  /** The title (tooltip) of the swatch. */
  tooltip: string;
  /** Whether the swatch is read-only. Read-only swatches get the `readonly` class. */
  readonly: boolean;
  /** Called when the user activates the swatch without the Shift key. */
  onClick: () => void;
  /** Called when the user selects a converted color from the format picker menu. */
  onColorFormatChanged: (color: Common.Color.Color) => void;
}

export interface ViewOutput {
  /**
   * Returns the box of the rendered swatch in window coordinates. It is
   * undefined while no swatch is rendered.
   */
  getAnchorBox?: () => AnchorBox | null;
}

export type View = (input: ViewInput, output: ViewOutput, target: HTMLElement|DocumentFragment) => void;

function stopPropagation(event: Event): void {
  event.stopPropagation();
}

export const DEFAULT_VIEW: View = (input, output, target) => {
  const colorSwatchClasses = classMap({
    'color-swatch': true,
    readonly: input.readonly,
  });

  const showFormatPicker = (event: Event): void => {
    const contextMenu = new ColorPicker.FormatPickerContextMenu.FormatPickerContextMenu(input.color);
    void contextMenu.show(event, input.onColorFormatChanged);
  };

  const onClick = (event: MouseEvent): void => {
    if (input.readonly || event.button > 1) {
      return;
    }
    event.stopPropagation();
    if (event.shiftKey) {
      showFormatPicker(event);
    } else {
      input.onClick();
    }
  };

  const onKeyDown = (event: Event): void => {
    if (!(event instanceof KeyboardEvent) || input.readonly || event.isComposing ||
        (event.key !== 'Enter' && event.key !== ' ')) {
      return;
    }
    event.stopPropagation();
    if (event.shiftKey) {
      showFormatPicker(event);
    } else {
      input.onClick();
    }
  };

  const onSwatchRef = (element: Element|undefined): void => {
    output.getAnchorBox = element ? () => element.boxInWindow() : undefined;
  };

  // Disabled until https://crbug.com/1079231 is fixed.
  // clang-format off
  // Note that whitespace between nodes is removed on purpose to avoid pushing these elements apart. Do not
  // re-format the HTML code.
  render(
    html`<style>${colorSwatchStyles}</style><span
        class=${colorSwatchClasses}
        title=${input.tooltip}
        ${ref(onSwatchRef)}><span
          class="color-swatch-inner"
          style=${styleMap({'background-color': input.backgroundColor})}
          jslog=${VisualLogging.showStyleEditor('color').track({click: true})}
          @click=${onClick}
          @mousedown=${stopPropagation}
          @dblclick=${stopPropagation}></span></span>`,
    target, {container: {listeners: {keydown: onKeyDown}}});
  // clang-format on
};

export class ColorSwatch extends HTMLElement {
  readonly #shadow = this.attachShadow({mode: 'open'});
  readonly #view: View;
  readonly #output: ViewOutput = {};
  #tooltip: string = i18nString(UIStrings.shiftclickToChangeColorFormat);
  #color: Common.Color.Color|null = null;
  #readonly = false;
  readonly #onClick = (): void => this.#activate();
  readonly #onColorFormatChanged = (color: Common.Color.Color): void => {
    if (this.#readonly) {
      return;
    }
    this.dispatchEvent(new ColorFormatChangedEvent(color));
  };

  constructor(tooltip?: string, view: View = DEFAULT_VIEW) {
    super();
    if (tooltip) {
      this.#tooltip = tooltip;
    }
    this.#view = view;
    this.tabIndex = -1;
  }

  static isColorSwatch(element: Element): element is ColorSwatch {
    return element.localName === 'devtools-color-swatch';
  }

  /** Whether clicking the swatch is ignored instead of opening the color editor. */
  get readonly(): boolean {
    return this.#readonly;
  }

  set readonly(readonly: boolean) {
    this.setReadonly(readonly);
  }

  setReadonly(readonly: boolean): void {
    if (this.#readonly === readonly) {
      return;
    }

    this.#readonly = readonly;
    if (this.#color) {
      this.renderColor(this.#color);
    }
  }

  set color(color: Common.Color.Color) {
    this.renderColor(color);
  }

  get color(): Common.Color.Color|null {
    return this.#color;
  }

  get anchorBox(): AnchorBox|null {
    return this.#output.getAnchorBox?.() ?? null;
  }

  getText(): string|undefined {
    return this.#color?.getAuthoredText() ?? this.#color?.asString();
  }

  /**
   * Render this swatch given a color object.
   * @param color The color object to use for this swatch.
   */
  renderColor(color: Common.Color.Color): void {
    this.#color = color;
    // Render synchronously: callers read the rendered shadow DOM and
    // `anchorBox` right after setting the color.
    const input: ViewInput = {
      color,
      backgroundColor: color.asString(),
      tooltip: this.#tooltip,
      readonly: this.#readonly,
      onClick: this.#onClick,
      onColorFormatChanged: this.#onColorFormatChanged,
    };
    this.#view(input, this.#output, this.#shadow);
  }

  #activate(): void {
    if (this.#readonly) {
      return;
    }
    this.dispatchEvent(new ClickEvent());
  }

  setColor(color: Common.Color.Color): void {
    this.renderColor(color);
    this.dispatchEvent(new ColorChangedEvent(color));
  }
}

customElements.define('devtools-color-swatch', ColorSwatch);

declare global {
  interface HTMLElementTagNameMap {
    'devtools-color-swatch': ColorSwatch;
  }

  interface HTMLElementEventMap {
    [ColorChangedEvent.eventName]: ColorChangedEvent;
    [ColorFormatChangedEvent.eventName]: ColorFormatChangedEvent;
    [ClickEvent.eventName]: Event;
  }
}

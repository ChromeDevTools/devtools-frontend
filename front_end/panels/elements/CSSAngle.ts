// Copyright 2020 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as Platform from '../../core/platform/platform.js';
import * as InlineEditor from '../../ui/legacy/components/inline_editor/inline_editor.js';
import * as UI from '../../ui/legacy/legacy.js';
import * as Lit from '../../ui/lit/lit.js';

import cssAngleStyles from './cssAngle.css.js';

const {render, html, nothing, Directives: {styleMap}} = Lit;
const {widget} = UI.Widget;

const DEFAULT_ANGLE: InlineEditor.CSSAngleUtils.Angle = {
  value: 0,
  unit: InlineEditor.CSSAngleUtils.AngleUnit.RAD,
};

export interface ViewInput {
  angle: InlineEditor.CSSAngleUtils.Angle;
  popoverOpen: boolean;
  popoverStyleTop: string;
  popoverStyleLeft: string;
  contextualBackground: string;
  onTogglePopover: () => void;
  onCycleUnit: () => void;
  onMinify: () => void;
  onAngleUpdate: (angle: InlineEditor.CSSAngleUtils.Angle) => void;
}

export const DEFAULT_VIEW = (input: ViewInput, _output: undefined, target: HTMLElement): void => {
  const onIconActivate = (shiftKey: boolean): void => {
    if (shiftKey && !input.popoverOpen) {
      input.onCycleUnit();
    } else {
      input.onTogglePopover();
    }
  };
  const onKeydown = (event: KeyboardEvent): void => {
    if (!input.popoverOpen) {
      if (Platform.KeyboardUtilities.isEnterOrSpaceKey(event)) {
        event.consume(true);
        onIconActivate(event.shiftKey);
      }
      return;
    }
    if (event.key === 'Escape') {
      event.consume(true);
      input.onMinify();
      if (event.currentTarget instanceof HTMLElement) {
        event.currentTarget.blur();
      }
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      const newAngle = InlineEditor.CSSAngleUtils.getNewAngleFromEvent(input.angle, event);
      if (newAngle) {
        input.onAngleUpdate(newAngle);
      }
      event.consume(true);
    }
  };
  const consume = (event: MouseEvent): void => event.consume();
  // clang-format off
  render(html`
    <style>${cssAngleStyles}</style>
    <div class="css-angle" @focusout=${input.onMinify} @keydown=${onKeydown} tabindex="-1">
      <div class="preview">
        ${InlineEditor.CSSAngleSwatch.renderCSSAngleSwatch(input.angle, {
          onClick: (event: MouseEvent) => {
            event.consume();
            onIconActivate(event.shiftKey);
          },
          onMousedown: consume,
          onDblclick: consume,
        })}
      </div>
      ${input.popoverOpen ? html`
        <devtools-widget
          class="popover popover-css-angle"
          style=${styleMap({top: input.popoverStyleTop, left: input.popoverStyleLeft})}
          ${widget(InlineEditor.CSSAngleEditor.CSSAngleEditor, {angle: input.angle, onAngleUpdate: input.onAngleUpdate, background: input.contextualBackground})}
        ></devtools-widget>
      ` : nothing}
    </div>
  `, target, {container: {classes: ['css-angle-widget']}});
  // clang-format on
};

export class CSSAngle extends UI.Widget.Widget {
  readonly #view: typeof DEFAULT_VIEW;
  #angle: InlineEditor.CSSAngleUtils.Angle = DEFAULT_ANGLE;
  #displayedAngle: InlineEditor.CSSAngleUtils.Angle = DEFAULT_ANGLE;
  #angleText = '';
  #propertyValue = '';
  #containingPane?: HTMLElement;
  #popoverOpen = false;
  #popoverStyleTop = '';
  #popoverStyleLeft = '';
  #onPopoverToggled?: (open: boolean, widget: CSSAngle) => void;
  #onValueChanged?: (value: string, widget: CSSAngle) => void;
  #onUnitChanged?: (value: string, widget: CSSAngle) => void;
  readonly #onMinifyingAction = this.minify.bind(this);
  readonly #onTogglePopover = (): void => {
    this.#popoverOpen ? this.minify() : this.popOver();
  };
  readonly #onCycleUnit = (): void => this.#displayNextUnit();
  readonly #onMinify = (): void => this.minify();
  readonly #onAngleUpdate = (angle: InlineEditor.CSSAngleUtils.Angle): void => this.updateAngle(angle);

  constructor(element?: HTMLElement, view: typeof DEFAULT_VIEW = DEFAULT_VIEW) {
    super(element);
    this.#view = view;
  }

  get angleText(): string {
    return this.#angleText;
  }

  set angleText(angleText: string) {
    if (this.#angleText === angleText) {
      return;
    }
    const parsedResult = InlineEditor.CSSAngleUtils.parseText(angleText);
    if (!parsedResult) {
      return;
    }
    this.#angleText = angleText;
    this.#angle = parsedResult;
    this.#displayedAngle = {...parsedResult};
    this.requestUpdate();
  }

  get containingPane(): HTMLElement|undefined {
    return this.#containingPane;
  }

  set containingPane(containingPane: HTMLElement|undefined) {
    if (this.#containingPane === containingPane) {
      return;
    }
    if (this.#popoverOpen) {
      this.#unbindMinifyingAction();
    }
    this.#containingPane = containingPane;
    if (this.#popoverOpen) {
      this.#bindMinifyingAction();
    }
  }

  get propertyValue(): string {
    return this.#propertyValue;
  }

  set propertyValue(value: string) {
    if (this.#propertyValue === value) {
      return;
    }
    this.#propertyValue = value;
    this.requestUpdate();
  }

  get onPopoverToggled(): ((open: boolean, widget: CSSAngle) => void)|undefined {
    return this.#onPopoverToggled;
  }

  set onPopoverToggled(callback: ((open: boolean, widget: CSSAngle) => void)|undefined) {
    this.#onPopoverToggled = callback;
  }

  get onValueChanged(): ((value: string, widget: CSSAngle) => void)|undefined {
    return this.#onValueChanged;
  }

  set onValueChanged(callback: ((value: string, widget: CSSAngle) => void)|undefined) {
    this.#onValueChanged = callback;
  }

  get onUnitChanged(): ((value: string, widget: CSSAngle) => void)|undefined {
    return this.#onUnitChanged;
  }

  set onUnitChanged(callback: ((value: string, widget: CSSAngle) => void)|undefined) {
    this.#onUnitChanged = callback;
  }

  override willHide(): void {
    super.willHide();
    this.minify();
  }

  // We bind and unbind mouse event listeners upon popping over and minifying,
  // because we anticipate most of the time this widget is minified even when
  // it's attached to the DOM tree.
  popOver(): void {
    if (!this.#containingPane) {
      return;
    }

    const angleElement = this.contentElement.querySelector<HTMLElement>('.css-angle');
    const swatchElement = this.contentElement.querySelector<HTMLElement>('.css-angle-swatch');
    if (!angleElement || !swatchElement) {
      return;
    }

    this.#onPopoverToggled?.(true, this);
    this.#bindMinifyingAction();

    const miniIconBottom = swatchElement.getBoundingClientRect().bottom;
    const miniIconLeft = swatchElement.getBoundingClientRect().left;
    if (miniIconBottom && miniIconLeft) {
      // We offset mini icon's X and Y positions with the containing styles
      // pane's positions because DevTools' root SplitWidget's
      // sidebar slot, where most of the DevTools content lives,
      // has an offset of positions, which makes all of its children's DOMRect
      // positions to have this offset.
      const offsetTop = this.#containingPane.getBoundingClientRect().top;
      const offsetLeft = this.#containingPane.getBoundingClientRect().left;
      this.#popoverStyleTop = `${miniIconBottom - offsetTop}px`;
      this.#popoverStyleLeft = `${miniIconLeft - offsetLeft}px`;
    }

    this.#popoverOpen = true;
    this.requestUpdate();
    angleElement.focus();
  }

  minify(): void {
    if (!this.#popoverOpen) {
      return;
    }

    this.#popoverOpen = false;
    this.#onPopoverToggled?.(false, this);
    this.#unbindMinifyingAction();
    this.requestUpdate();
  }

  updateProperty(value: string): void {
    this.propertyValue = value;
  }

  updateAngle(angle: InlineEditor.CSSAngleUtils.Angle): void {
    this.#displayedAngle = InlineEditor.CSSAngleUtils.roundAngleByUnit(
        InlineEditor.CSSAngleUtils.convertAngleUnit(angle, this.#displayedAngle.unit));
    this.#angle = this.#displayedAngle;
    this.#angleText = `${this.#angle.value}${this.#angle.unit}`;
    this.#onValueChanged?.(this.#angleText, this);
    // Update synchronously so dragging or holding a key does not lag behind.
    this.performUpdate();
  }

  #displayNextUnit(): void {
    const nextUnit = InlineEditor.CSSAngleUtils.getNextUnit(this.#displayedAngle.unit);
    this.#displayedAngle =
        InlineEditor.CSSAngleUtils.roundAngleByUnit(InlineEditor.CSSAngleUtils.convertAngleUnit(this.#angle, nextUnit));
    this.#angleText = `${this.#displayedAngle.value}${this.#displayedAngle.unit}`;
    this.#onUnitChanged?.(this.#angleText, this);
  }

  #bindMinifyingAction(): void {
    document.addEventListener('mousedown', this.#onMinifyingAction);
    if (this.#containingPane) {
      this.#containingPane.addEventListener('scroll', this.#onMinifyingAction);
    }
  }

  #unbindMinifyingAction(): void {
    document.removeEventListener('mousedown', this.#onMinifyingAction);
    if (this.#containingPane) {
      this.#containingPane.removeEventListener('scroll', this.#onMinifyingAction);
    }
  }

  override performUpdate(): void {
    let contextualBackground = '';
    if (this.#propertyValue && !this.#propertyValue.match(/url\(.*\)/i)) {
      contextualBackground = this.#propertyValue;
    }

    this.#view({
      angle: this.#angle,
      popoverOpen: this.#popoverOpen,
      popoverStyleTop: this.#popoverStyleTop,
      popoverStyleLeft: this.#popoverStyleLeft,
      contextualBackground,
      onTogglePopover: this.#onTogglePopover,
      onCycleUnit: this.#onCycleUnit,
      onMinify: this.#onMinify,
      onAngleUpdate: this.#onAngleUpdate,
    },
               undefined, this.contentElement);
  }
}

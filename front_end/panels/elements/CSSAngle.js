// Copyright 2020 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import * as Platform from '../../core/platform/platform.js';
import * as UI from '../../ui/legacy/legacy.js';
import * as Lit from '../../ui/lit/lit.js';
import cssAngleStyles from './cssAngle.css.js';
import { CSSAngleEditor } from './CSSAngleEditor.js';
import { renderCSSAngleSwatch } from './CSSAngleSwatch.js';
import * as CSSAngleUtils from './CSSAngleUtils.js';
const { render, html, nothing, Directives: { styleMap } } = Lit;
const { widget } = UI.Widget;
const DEFAULT_ANGLE = {
    value: 0,
    unit: "rad" /* CSSAngleUtils.AngleUnit.RAD */,
};
export const DEFAULT_VIEW = (input, _output, target) => {
    const onIconActivate = (shiftKey) => {
        if (shiftKey && !input.popoverOpen) {
            input.onCycleUnit();
        }
        else {
            input.onTogglePopover();
        }
    };
    const onKeydown = (event) => {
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
        }
        else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
            const newAngle = CSSAngleUtils.getNewAngleFromEvent(input.angle, event);
            if (newAngle) {
                input.onAngleUpdate(newAngle);
            }
            event.consume(true);
        }
    };
    const consume = (event) => event.consume();
    // clang-format off
    render(html `
    <style>${cssAngleStyles}</style>
    <div class="css-angle" @focusout=${input.onMinify} @keydown=${onKeydown} tabindex="-1">
      <div class="preview">
        ${renderCSSAngleSwatch(input.angle, {
        onClick: (event) => {
            event.consume();
            onIconActivate(event.shiftKey);
        },
        onMousedown: consume,
        onDblclick: consume,
    })}
      </div>
      ${input.popoverOpen ? html `
        <devtools-widget
          class="popover popover-css-angle"
          style=${styleMap({ top: input.popoverStyleTop, left: input.popoverStyleLeft })}
          ${widget(CSSAngleEditor, { angle: input.angle, onAngleUpdate: input.onAngleUpdate, background: input.contextualBackground })}
        ></devtools-widget>
      ` : nothing}
    </div>
  `, target, { container: { classes: ['css-angle-widget'] } });
    // clang-format on
};
export class CSSAngle extends UI.Widget.Widget {
    #view;
    #angle = DEFAULT_ANGLE;
    #displayedAngle = DEFAULT_ANGLE;
    #angleText = '';
    #propertyValue = '';
    #containingPane;
    #popoverOpen = false;
    #popoverStyleTop = '';
    #popoverStyleLeft = '';
    #onPopoverToggled;
    #onValueChanged;
    #onUnitChanged;
    #onMinifyingAction = this.minify.bind(this);
    #onTogglePopover = () => {
        this.#popoverOpen ? this.minify() : this.popOver();
    };
    #onCycleUnit = () => this.#displayNextUnit();
    #onMinify = () => this.minify();
    #onAngleUpdate = (angle) => this.updateAngle(angle);
    constructor(element, view = DEFAULT_VIEW) {
        super(element);
        this.#view = view;
    }
    get angleText() {
        return this.#angleText;
    }
    set angleText(angleText) {
        if (this.#angleText === angleText) {
            return;
        }
        const parsedResult = CSSAngleUtils.parseText(angleText);
        if (!parsedResult) {
            return;
        }
        this.#angleText = angleText;
        this.#angle = parsedResult;
        this.#displayedAngle = { ...parsedResult };
        this.requestUpdate();
    }
    get containingPane() {
        return this.#containingPane;
    }
    set containingPane(containingPane) {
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
    get propertyValue() {
        return this.#propertyValue;
    }
    set propertyValue(value) {
        if (this.#propertyValue === value) {
            return;
        }
        this.#propertyValue = value;
        this.requestUpdate();
    }
    get onPopoverToggled() {
        return this.#onPopoverToggled;
    }
    set onPopoverToggled(callback) {
        this.#onPopoverToggled = callback;
    }
    get onValueChanged() {
        return this.#onValueChanged;
    }
    set onValueChanged(callback) {
        this.#onValueChanged = callback;
    }
    get onUnitChanged() {
        return this.#onUnitChanged;
    }
    set onUnitChanged(callback) {
        this.#onUnitChanged = callback;
    }
    willHide() {
        super.willHide();
        this.minify();
    }
    // We bind and unbind mouse event listeners upon popping over and minifying,
    // because we anticipate most of the time this widget is minified even when
    // it's attached to the DOM tree.
    popOver() {
        if (!this.#containingPane) {
            return;
        }
        const angleElement = this.contentElement.querySelector('.css-angle');
        const swatchElement = this.contentElement.querySelector('.css-angle-swatch');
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
    minify() {
        if (!this.#popoverOpen) {
            return;
        }
        this.#popoverOpen = false;
        this.#onPopoverToggled?.(false, this);
        this.#unbindMinifyingAction();
        this.requestUpdate();
    }
    updateProperty(value) {
        this.propertyValue = value;
    }
    updateAngle(angle) {
        this.#displayedAngle =
            CSSAngleUtils.roundAngleByUnit(CSSAngleUtils.convertAngleUnit(angle, this.#displayedAngle.unit));
        this.#angle = this.#displayedAngle;
        this.#angleText = `${this.#angle.value}${this.#angle.unit}`;
        this.#onValueChanged?.(this.#angleText, this);
        // Update synchronously so dragging or holding a key does not lag behind.
        this.performUpdate();
    }
    #displayNextUnit() {
        const nextUnit = CSSAngleUtils.getNextUnit(this.#displayedAngle.unit);
        this.#displayedAngle = CSSAngleUtils.roundAngleByUnit(CSSAngleUtils.convertAngleUnit(this.#angle, nextUnit));
        this.#angleText = `${this.#displayedAngle.value}${this.#displayedAngle.unit}`;
        this.#onUnitChanged?.(this.#angleText, this);
    }
    #bindMinifyingAction() {
        document.addEventListener('mousedown', this.#onMinifyingAction);
        if (this.#containingPane) {
            this.#containingPane.addEventListener('scroll', this.#onMinifyingAction);
        }
    }
    #unbindMinifyingAction() {
        document.removeEventListener('mousedown', this.#onMinifyingAction);
        if (this.#containingPane) {
            this.#containingPane.removeEventListener('scroll', this.#onMinifyingAction);
        }
    }
    performUpdate() {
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
        }, undefined, this.contentElement);
    }
}
//# sourceMappingURL=CSSAngle.js.map
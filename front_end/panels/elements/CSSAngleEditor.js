// Copyright 2020 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import * as Common from '../../core/common/common.js';
import * as UI from '../../ui/legacy/legacy.js';
import * as Lit from '../../ui/lit/lit.js';
import * as VisualLogging from '../../ui/visual_logging/visual_logging.js';
import cssAngleEditorStyles from './cssAngleEditor.css.js';
import { get2DTranslationsForAngle, getAngleFromRadians, getNewAngleFromEvent, getRadiansFromAngle, } from './CSSAngleUtils.js';
const { render, html, Directives: { styleMap, classMap } } = Lit;
const CLOCK_DIAL_LENGTH = 6;
const DEFAULT_CLOCK_RADIUS = 77 / 2; // By default the clock is 77 * 77.
export const DEFAULT_VIEW = (input, _output, target) => {
    const clockStyles = {
        background: input.background,
    };
    const { translateX, translateY } = get2DTranslationsForAngle(input.angle, input.clockRadius / 2);
    const handStyles = {
        transform: `translate(${translateX}px, ${translateY}px) rotate(${input.angle.value}${input.angle.unit})`,
    };
    const dialRadius = input.clockRadius - CLOCK_DIAL_LENGTH - 3 /* clock border */;
    const dials = [0, 45, 90, 135, 180, 225, 270, 315].map(deg => {
        const dialPos = get2DTranslationsForAngle({ value: deg, unit: "deg" /* AngleUnit.DEG */ }, dialRadius);
        const dialStyles = {
            transform: `translate(${dialPos.translateX}px, ${dialPos.translateY}px) rotate(${deg}deg)`,
        };
        return html `<span class="dial" style=${styleMap(dialStyles)}></span>`;
    });
    // clang-format off
    render(html `
    <style>${cssAngleEditorStyles}</style>
    <div
      class=${classMap({ editor: true, interacting: input.interacting })}
      jslog=${VisualLogging.dialog('cssAngleEditor').track({ click: true, drag: true, resize: true, keydown: 'Enter|Escape' })}
    >
      <span class="pointer"></span>
      <div
        class="clock"
        style=${styleMap(clockStyles)}
        @mousedown=${(event) => {
        event.stopPropagation();
        input.onStartDrag(event.pageX, event.pageY, event.shiftKey, event.target instanceof Node ? event.target.ownerDocument : null);
    }}
        @wheel=${(event) => {
        event.preventDefault();
        const newAngle = getNewAngleFromEvent(input.angle, event);
        if (newAngle) {
            input.onAngleChange(newAngle);
        }
    }}>
        ${dials}
        <div class="hand" style=${styleMap(handStyles)}></div>
        <span class="center"></span>
      </div>
    </div>
  `, target, { container: { classes: ['css-angle-editor'] } });
    // clang-format on
};
export class CSSAngleEditor extends UI.Widget.Widget {
    #view;
    #angle = {
        value: 0,
        unit: "rad" /* AngleUnit.RAD */,
    };
    #onAngleUpdate;
    #background = '';
    #clockRadius = DEFAULT_CLOCK_RADIUS;
    #interacting = false;
    #mousemoveThrottler = new Common.Throttler.Throttler(16.67 /* 60fps */);
    #activeDocument = null;
    #mousemoveListener = this.#onMousemove.bind(this);
    #mouseupListener = this.#onMouseup.bind(this);
    #onStartDrag = this.#startDrag.bind(this);
    #onWheelAngleChange = (angle) => this.#onAngleUpdate?.(angle);
    constructor(element, view = DEFAULT_VIEW) {
        super(element, { useShadowDom: 'pure' });
        this.#view = view;
    }
    get angle() {
        return this.#angle;
    }
    set angle(angle) {
        if (this.#angle.value === angle.value && this.#angle.unit === angle.unit) {
            return;
        }
        this.#angle = angle;
        this.requestUpdate();
    }
    get onAngleUpdate() {
        return this.#onAngleUpdate;
    }
    set onAngleUpdate(onAngleUpdate) {
        if (this.#onAngleUpdate === onAngleUpdate) {
            return;
        }
        this.#onAngleUpdate = onAngleUpdate;
    }
    get background() {
        return this.#background;
    }
    set background(background) {
        if (this.#background === background) {
            return;
        }
        this.#background = background;
        this.requestUpdate();
    }
    willHide() {
        super.willHide();
        this.#cleanupDragListeners();
    }
    #cleanupDragListeners() {
        if (this.#activeDocument) {
            this.#activeDocument.removeEventListener('mousemove', this.#mousemoveListener, { capture: true });
            this.#activeDocument.removeEventListener('mouseup', this.#mouseupListener);
            this.#activeDocument = null;
        }
        if (this.#interacting) {
            this.#interacting = false;
            this.requestUpdate();
        }
    }
    #updateAngleFromMousePosition(mouseX, mouseY, shouldSnapToMultipleOf15Degrees) {
        const clock = this.contentElement.querySelector('.clock');
        if (!clock || !this.#onAngleUpdate) {
            return;
        }
        const { top, right, bottom, left } = clock.getBoundingClientRect();
        this.#clockRadius = (right - left) / 2;
        const clockCenterX = (left + right) / 2;
        const clockCenterY = (bottom + top) / 2;
        const radian = -Math.atan2(mouseX - clockCenterX, mouseY - clockCenterY) + Math.PI;
        if (shouldSnapToMultipleOf15Degrees) {
            const multipleInRadian = getRadiansFromAngle({
                value: 15,
                unit: "deg" /* AngleUnit.DEG */,
            });
            const closestMultipleOf15Degrees = Math.round(radian / multipleInRadian) * multipleInRadian;
            this.#onAngleUpdate(getAngleFromRadians(closestMultipleOf15Degrees, this.#angle.unit));
        }
        else {
            this.#onAngleUpdate(getAngleFromRadians(radian, this.#angle.unit));
        }
    }
    #startDrag(pageX, pageY, shiftKey, targetDocument) {
        this.#updateAngleFromMousePosition(pageX, pageY, shiftKey);
        if (targetDocument) {
            this.#cleanupDragListeners();
            this.#activeDocument = targetDocument;
            this.#interacting = true;
            this.requestUpdate();
            targetDocument.addEventListener('mousemove', this.#mousemoveListener, { capture: true });
            targetDocument.addEventListener('mouseup', this.#mouseupListener, { once: true });
        }
    }
    #onMouseup() {
        this.#cleanupDragListeners();
    }
    #onMousemove(event) {
        const isPressed = event.buttons === 1;
        if (!isPressed) {
            return;
        }
        event.preventDefault();
        void this.#mousemoveThrottler.schedule(() => {
            this.#updateAngleFromMousePosition(event.pageX, event.pageY, event.shiftKey);
            return Promise.resolve();
        });
    }
    performUpdate() {
        this.#view({
            angle: this.#angle,
            background: this.#background,
            clockRadius: this.#clockRadius,
            interacting: this.#interacting,
            onStartDrag: this.#onStartDrag,
            onAngleChange: this.#onWheelAngleChange,
        }, undefined, this.contentElement);
    }
}
//# sourceMappingURL=CSSAngleEditor.js.map
var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// ../../front_end/ui/legacy/components/inline_editor/AnimationTimingModel.ts
var AnimationTimingModel_exports = {};
__export(AnimationTimingModel_exports, {
  AnimationTimingModel: () => AnimationTimingModel,
  LINEAR_BEZIER: () => LINEAR_BEZIER2
});
import * as Geometry from "../../../geometry/geometry.js";

// ../../front_end/ui/legacy/components/inline_editor/CSSLinearEasingModel.ts
var CSSLinearEasingModel_exports = {};
__export(CSSLinearEasingModel_exports, {
  CSSLinearEasingModel: () => CSSLinearEasingModel
});
import * as CodeMirror from "../../../../third_party/codemirror.next/codemirror.next.js";
var cssParser = CodeMirror.css.cssLanguage.parser;
var numberFormatter = new Intl.NumberFormat("en", {
  maximumFractionDigits: 2
});
function findNextDefinedInputIndex(points, currentIndex) {
  for (let i = currentIndex; i < points.length; i++) {
    if (!isNaN(points[i].input)) {
      return i;
    }
  }
  return -1;
}
function consumeLinearStop(cursor, referenceText) {
  const tokens = [];
  while (cursor.type.name !== "," && cursor.type.name !== ")") {
    const token = referenceText.substring(cursor.from, cursor.to);
    if (cursor.type.name !== "NumberLiteral") {
      return null;
    }
    tokens.push(token);
    cursor.next(false);
  }
  if (tokens.length > 3) {
    return null;
  }
  const percentages = tokens.filter((token) => token.includes("%"));
  if (percentages.length > 2) {
    return null;
  }
  const numbers = tokens.filter((token) => !token.includes("%"));
  if (numbers.length !== 1) {
    return null;
  }
  return {
    number: Number(numbers[0]),
    lengthA: percentages[0] ? Number(percentages[0].substring(0, percentages[0].length - 1)) : void 0,
    lengthB: percentages[1] ? Number(percentages[1].substring(0, percentages[1].length - 1)) : void 0
  };
}
function consumeLinearFunction(text) {
  const textToParse = `*{--a: ${text}}`;
  const parsed = cssParser.parse(textToParse);
  const cursor = parsed.cursorAt(textToParse.indexOf(":") + 1);
  while (cursor.name !== "ArgList" && cursor.next(true)) {
    if (cursor.name === "Callee" && textToParse.substring(cursor.from, cursor.to) !== "linear") {
      return null;
    }
  }
  if (cursor.name !== "ArgList") {
    return null;
  }
  cursor.firstChild();
  const stops = [];
  while (cursor.type.name !== ")" && cursor.next(false)) {
    const linearStop = consumeLinearStop(cursor, textToParse);
    if (!linearStop) {
      return null;
    }
    stops.push(linearStop);
  }
  return stops;
}
var KeywordToValue = {
  linear: "linear(0 0%, 1 100%)"
};
var CSSLinearEasingModel = class _CSSLinearEasingModel {
  #points;
  constructor(points) {
    this.#points = points;
  }
  // https://w3c.github.io/csswg-drafts/css-easing/#linear-easing-function-parsing
  static parse(text) {
    if (KeywordToValue[text]) {
      return _CSSLinearEasingModel.parse(KeywordToValue[text]);
    }
    const stops = consumeLinearFunction(text);
    if (!stops || stops.length < 2) {
      return null;
    }
    let largestInput = -Infinity;
    const points = [];
    for (let i = 0; i < stops.length; i++) {
      const stop = stops[i];
      const point = { input: NaN, output: stop.number };
      points.push(point);
      if (stop.lengthA !== void 0) {
        point.input = Math.max(stop.lengthA, largestInput);
        largestInput = point.input;
        if (stop.lengthB !== void 0) {
          const extraPoint = { input: NaN, output: point.output };
          points.push(extraPoint);
          extraPoint.input = Math.max(stop.lengthB, largestInput);
          largestInput = extraPoint.input;
        }
      } else if (i === 0) {
        point.input = 0;
        largestInput = 0;
      } else if (i === stops.length - 1) {
        point.input = Math.max(100, largestInput);
      }
    }
    let upperIndex = 0;
    for (let i = 1; i < points.length; i++) {
      if (isNaN(points[i].input)) {
        if (i > upperIndex) {
          upperIndex = findNextDefinedInputIndex(points, i);
        }
        points[i].input = points[i - 1].input + (points[upperIndex].input - points[i - 1].input) / (upperIndex - (i - 1));
      }
    }
    return new _CSSLinearEasingModel(points);
  }
  addPoint(point, index) {
    if (index !== void 0) {
      this.#points.splice(index, 0, point);
      return;
    }
    this.#points.push(point);
  }
  removePoint(index) {
    this.#points.splice(index, 1);
  }
  /**
   * Sets the timing point at the specified index, clamping its input value (percentage)
   * to ensure it remains non-decreasing and within the bounds of neighboring points.
   *
   * @param index The index of the point to update.
   * @param point The new timing point coordinates.
   */
  setPoint(index, point) {
    const minInput = index > 0 ? this.#points[index - 1].input : 0;
    const maxInput = index < this.#points.length - 1 ? this.#points[index + 1].input : 100;
    point.input = Math.max(minInput, Math.min(point.input, maxInput));
    this.#points[index] = point;
  }
  points() {
    return this.#points;
  }
  asCSSText() {
    const args = this.#points.map((point) => `${numberFormatter.format(point.output)} ${numberFormatter.format(point.input)}%`).join(", ");
    const text = `linear(${args})`;
    for (const [keyword, value2] of Object.entries(KeywordToValue)) {
      if (value2 === text) {
        return keyword;
      }
    }
    return text;
  }
};

// ../../front_end/ui/legacy/components/inline_editor/AnimationTimingModel.ts
var AnimationTimingModel = class {
  static parse(text) {
    const cssLinearEasingModel = CSSLinearEasingModel.parse(text);
    if (cssLinearEasingModel) {
      return cssLinearEasingModel;
    }
    return Geometry.CubicBezier.parse(text) || null;
  }
};
var LINEAR_BEZIER2 = Geometry.LINEAR_BEZIER;

// ../../front_end/ui/legacy/components/inline_editor/AnimationTimingUI.ts
var AnimationTimingUI_exports = {};
__export(AnimationTimingUI_exports, {
  AnimationTimingUI: () => AnimationTimingUI,
  PresetUI: () => PresetUI
});
import * as i18n from "../../../../core/i18n/i18n.js";
import * as Platform from "../../../../core/platform/platform.js";
import * as Geometry3 from "../../../geometry/geometry.js";
import * as VisualLogging2 from "../../../visual_logging/visual_logging.js";
import * as UI2 from "../../legacy.js";

// ../../front_end/ui/legacy/components/inline_editor/BezierUI.ts
var BezierUI_exports = {};
__export(BezierUI_exports, {
  BezierUI: () => BezierUI,
  Height: () => Height
});
import * as Geometry2 from "../../../geometry/geometry.js";
import * as VisualLogging from "../../../visual_logging/visual_logging.js";
import * as UI from "../../legacy.js";
var BezierUI = class {
  width;
  height;
  marginTop;
  radius;
  shouldDrawLine;
  constructor({ width, height, marginTop, controlPointRadius, shouldDrawLine }) {
    this.width = width;
    this.height = height;
    this.marginTop = marginTop;
    this.radius = controlPointRadius;
    this.shouldDrawLine = shouldDrawLine;
  }
  static drawVelocityChart(bezier, path, width) {
    const height = Height;
    let pathBuilder = ["M", 0, height];
    const sampleSize = 1 / 40;
    let prev = bezier.evaluateAt(0);
    for (let t = sampleSize; t < 1 + sampleSize; t += sampleSize) {
      const current = bezier.evaluateAt(t);
      let slope = (current.y - prev.y) / (current.x - prev.x);
      const weightedX = prev.x * (1 - t) + current.x * t;
      slope = Math.tanh(slope / 1.5);
      pathBuilder = pathBuilder.concat(["L", (weightedX * width).toFixed(2), (height - slope * height).toFixed(2)]);
      prev = current;
    }
    pathBuilder = pathBuilder.concat(["L", width.toFixed(2), height, "Z"]);
    path.setAttribute("d", pathBuilder.join(" "));
  }
  curveWidth() {
    return this.width - this.radius * 2;
  }
  curveHeight() {
    return this.height - this.radius * 2 - this.marginTop * 2;
  }
  #drawLine(parentElement, className, x1, y1, x2, y2) {
    const line = UI.UIUtils.createSVGChild(parentElement, "line", className);
    line.setAttribute("x1", String(x1 + this.radius));
    line.setAttribute("y1", String(y1 + this.radius + this.marginTop));
    line.setAttribute("x2", String(x2 + this.radius));
    line.setAttribute("y2", String(y2 + this.radius + this.marginTop));
  }
  #drawControlPoints(parentElement, startX, startY, controlX, controlY) {
    this.#drawLine(parentElement, "bezier-control-line", startX, startY, controlX, controlY);
    const circle = UI.UIUtils.createSVGChild(parentElement, "circle", "bezier-control-circle");
    circle.setAttribute("jslog", `${VisualLogging.controlPoint("bezier.control-circle").track({ drag: true })}`);
    circle.setAttribute("cx", String(controlX + this.radius));
    circle.setAttribute("cy", String(controlY + this.radius + this.marginTop));
    circle.setAttribute("r", String(this.radius));
  }
  drawCurve(bezier, svg) {
    if (!bezier) {
      return;
    }
    const width = this.curveWidth();
    const height = this.curveHeight();
    svg.setAttribute("width", String(this.width));
    svg.setAttribute("height", String(this.height));
    svg.removeChildren();
    const group = UI.UIUtils.createSVGChild(svg, "g");
    if (this.shouldDrawLine) {
      this.#drawLine(group, "linear-line", 0, height, width, 0);
    }
    const curve = UI.UIUtils.createSVGChild(group, "path", "bezier-path");
    const curvePoints = [
      new Geometry2.Point(
        bezier.controlPoints[0].x * width + this.radius,
        (1 - bezier.controlPoints[0].y) * height + this.radius + this.marginTop
      ),
      new Geometry2.Point(
        bezier.controlPoints[1].x * width + this.radius,
        (1 - bezier.controlPoints[1].y) * height + this.radius + this.marginTop
      ),
      new Geometry2.Point(width + this.radius, this.marginTop + this.radius)
    ];
    curve.setAttribute(
      "d",
      "M" + this.radius + "," + (height + this.radius + this.marginTop) + " C" + curvePoints.join(" ")
    );
    this.#drawControlPoints(
      group,
      0,
      height,
      bezier.controlPoints[0].x * width,
      (1 - bezier.controlPoints[0].y) * height
    );
    this.#drawControlPoints(
      group,
      width,
      0,
      bezier.controlPoints[1].x * width,
      (1 - bezier.controlPoints[1].y) * height
    );
  }
};
var Height = 26;

// ../../front_end/ui/legacy/components/inline_editor/AnimationTimingUI.ts
var UIStrings = {
  /**
   * @description Tooltip text for control points in the linear easing editor.
   */
  doubleClickToDelete: "Double-click to delete"
};
var str_ = i18n.i18n.registerUIStrings("ui/legacy/components/inline_editor/AnimationTimingUI.ts", UIStrings);
var i18nString = i18n.i18n.getLocalizedString.bind(void 0, str_);
var DOUBLE_CLICK_DELAY = 500;
var BezierCurveUI = class {
  #curveUI;
  #bezier;
  #curve;
  #mouseDownPosition;
  #controlPosition;
  #selectedPoint;
  #onBezierChange;
  constructor({ bezier, container, onBezierChange }) {
    this.#bezier = bezier;
    this.#curveUI = new BezierUI({
      width: 150,
      height: 250,
      marginTop: 50,
      controlPointRadius: 7,
      shouldDrawLine: true
    });
    this.#curve = UI2.UIUtils.createSVGChild(container, "svg", "bezier-curve");
    this.#onBezierChange = onBezierChange;
    UI2.UIUtils.installDragHandle(
      this.#curve,
      this.#dragStart.bind(this),
      this.#dragMove.bind(this),
      this.#dragEnd.bind(this),
      "default"
    );
  }
  #dragStart(event) {
    this.#mouseDownPosition = new Geometry3.Point(event.x, event.y);
    const ui = this.#curveUI;
    this.#controlPosition = new Geometry3.Point(
      Platform.NumberUtilities.clamp((event.offsetX - ui.radius) / ui.curveWidth(), 0, 1),
      (ui.curveHeight() + ui.marginTop + ui.radius - event.offsetY) / ui.curveHeight()
    );
    const firstControlPointIsCloser = this.#controlPosition.distanceTo(this.#bezier.controlPoints[0]) < this.#controlPosition.distanceTo(this.#bezier.controlPoints[1]);
    this.#selectedPoint = firstControlPointIsCloser ? 0 : 1;
    this.#bezier.controlPoints[this.#selectedPoint] = this.#controlPosition;
    this.#onBezierChange(this.#bezier);
    event.consume(true);
    return true;
  }
  #updateControlPosition(mouseX, mouseY) {
    if (this.#mouseDownPosition === void 0 || this.#controlPosition === void 0 || this.#selectedPoint === void 0) {
      return;
    }
    const deltaX = (mouseX - this.#mouseDownPosition.x) / this.#curveUI.curveWidth();
    const deltaY = (mouseY - this.#mouseDownPosition.y) / this.#curveUI.curveHeight();
    const newPosition = new Geometry3.Point(
      Platform.NumberUtilities.clamp(this.#controlPosition.x + deltaX, 0, 1),
      this.#controlPosition.y - deltaY
    );
    this.#bezier.controlPoints[this.#selectedPoint] = newPosition;
  }
  #dragMove(event) {
    this.#updateControlPosition(event.x, event.y);
    this.#onBezierChange(this.#bezier);
  }
  #dragEnd(event) {
    this.#updateControlPosition(event.x, event.y);
    this.#onBezierChange(this.#bezier);
  }
  setBezier(bezier) {
    this.#bezier = bezier;
    this.draw();
  }
  draw() {
    this.#curveUI.drawCurve(this.#bezier, this.#curve);
  }
};
var LinearEasingPresentation = class {
  params;
  renderedPositions;
  constructor(params) {
    this.params = params;
  }
  #curveWidth() {
    return this.params.width - this.params.pointRadius * 2;
  }
  #curveHeight() {
    return this.params.height - this.params.pointRadius * 2 - this.params.marginTop * 2;
  }
  #drawControlPoint(parentElement, controlX, controlY, index) {
    const circle = UI2.UIUtils.createSVGChild(parentElement, "circle", "bezier-control-circle");
    circle.setAttribute(
      "jslog",
      `${VisualLogging2.controlPoint("bezier.linear-control-circle").track({ drag: true, dblclick: true })}`
    );
    circle.setAttribute("data-point-index", String(index));
    circle.setAttribute("cx", String(controlX));
    circle.setAttribute("cy", String(controlY));
    circle.setAttribute("r", String(this.params.pointRadius));
    const title = UI2.UIUtils.createSVGChild(circle, "title");
    title.textContent = i18nString(UIStrings.doubleClickToDelete);
  }
  timingPointToPosition(point) {
    return {
      x: point.input / 100 * this.#curveWidth() + this.params.pointRadius,
      y: (1 - point.output) * this.#curveHeight() + this.params.pointRadius
    };
  }
  positionToTimingPoint(position) {
    return {
      input: (position.x - this.params.pointRadius) / this.#curveWidth() * 100,
      output: 1 - (position.y - this.params.pointRadius) / this.#curveHeight()
    };
  }
  draw(linearEasingModel, svg) {
    svg.setAttribute("width", String(this.#curveWidth()));
    svg.setAttribute("height", String(this.#curveHeight()));
    svg.removeChildren();
    const group = UI2.UIUtils.createSVGChild(svg, "g");
    const positions = linearEasingModel.points().map((point) => this.timingPointToPosition(point));
    this.renderedPositions = positions;
    let startingPoint = positions[0];
    for (let i = 1; i < positions.length; i++) {
      const position = positions[i];
      const line = UI2.UIUtils.createSVGChild(group, "path", "bezier-path linear-path");
      line.setAttribute("d", `M ${startingPoint.x} ${startingPoint.y} L ${position.x} ${position.y}`);
      line.setAttribute("data-line-index", String(i));
      startingPoint = position;
    }
    for (let i = 0; i < positions.length; i++) {
      const point = positions[i];
      this.#drawControlPoint(group, point.x, point.y, i);
    }
  }
};
var LinearEasingUI = class {
  #model;
  #onChange;
  #presentation;
  #selectedPointIndex;
  #doubleClickTimer;
  #pointIndexForDoubleClick;
  #mouseDownPosition;
  /**
   * The rendered SVG coordinate position of the dragged control point at the start of the drag gesture.
   */
  #dragStartPointPosition;
  #svg;
  constructor({
    model,
    container,
    onChange
  }) {
    this.#model = model;
    this.#onChange = onChange;
    this.#presentation = new LinearEasingPresentation({
      width: 150,
      height: 250,
      pointRadius: 7,
      marginTop: 50
    });
    this.#svg = UI2.UIUtils.createSVGChild(container, "svg", "bezier-curve linear");
    UI2.UIUtils.installDragHandle(
      this.#svg,
      this.#dragStart.bind(this),
      this.#dragMove.bind(this),
      this.#dragEnd.bind(this),
      "default"
    );
  }
  #handleLineClick(event, lineIndex) {
    const newPoint = this.#presentation.positionToTimingPoint({ x: event.offsetX, y: event.offsetY });
    this.#model.addPoint(newPoint, lineIndex);
    this.#selectedPointIndex = void 0;
    this.#mouseDownPosition = void 0;
  }
  #handleControlPointClick(event, pointIndex) {
    this.#selectedPointIndex = pointIndex;
    this.#mouseDownPosition = { x: event.x, y: event.y };
    const controlPosition = this.#presentation.renderedPositions?.[pointIndex];
    this.#dragStartPointPosition = controlPosition ? { ...controlPosition } : void 0;
    clearTimeout(this.#doubleClickTimer);
    if (this.#pointIndexForDoubleClick === this.#selectedPointIndex) {
      this.#model.removePoint(this.#selectedPointIndex);
      this.#pointIndexForDoubleClick = void 0;
      this.#selectedPointIndex = void 0;
      this.#mouseDownPosition = void 0;
      return;
    }
    this.#pointIndexForDoubleClick = this.#selectedPointIndex;
    this.#doubleClickTimer = window.setTimeout(() => {
      this.#pointIndexForDoubleClick = void 0;
    }, DOUBLE_CLICK_DELAY);
  }
  #dragStart(event) {
    if (!(event.target instanceof SVGElement)) {
      return false;
    }
    if (event.target.dataset.lineIndex !== void 0) {
      this.#handleLineClick(event, Number(event.target.dataset.lineIndex));
      event.consume(true);
      return true;
    }
    if (event.target.dataset.pointIndex !== void 0) {
      this.#handleControlPointClick(event, Number(event.target.dataset.pointIndex));
      event.consume(true);
      return true;
    }
    return false;
  }
  #updatePointPosition(mouseX, mouseY) {
    if (this.#selectedPointIndex === void 0 || this.#mouseDownPosition === void 0 || this.#dragStartPointPosition === void 0) {
      return;
    }
    const deltaX = mouseX - this.#mouseDownPosition.x;
    const deltaY = mouseY - this.#mouseDownPosition.y;
    const newPoint = {
      x: this.#dragStartPointPosition.x + deltaX,
      y: this.#dragStartPointPosition.y + deltaY
    };
    this.#model.setPoint(this.#selectedPointIndex, this.#presentation.positionToTimingPoint(newPoint));
  }
  #dragMove(event) {
    this.#updatePointPosition(event.x, event.y);
    this.#onChange(this.#model);
  }
  #dragEnd(event) {
    this.#updatePointPosition(event.x, event.y);
    this.#onChange(this.#model);
  }
  setCSSLinearEasingModel(model) {
    this.#model = model;
    this.draw();
  }
  draw() {
    this.#presentation.draw(this.#model, this.#svg);
  }
};
var PresetUI = class {
  #linearEasingPresentation;
  #bezierPresentation;
  constructor() {
    this.#linearEasingPresentation = new LinearEasingPresentation({
      width: 40,
      height: 40,
      marginTop: 0,
      pointRadius: 2
    });
    this.#bezierPresentation = new BezierUI({
      width: 40,
      height: 40,
      marginTop: 0,
      controlPointRadius: 2,
      shouldDrawLine: false
    });
  }
  draw(model, svg) {
    if (model instanceof CSSLinearEasingModel) {
      this.#linearEasingPresentation.draw(model, svg);
    } else if (model instanceof Geometry3.CubicBezier) {
      this.#bezierPresentation.drawCurve(model, svg);
    }
  }
};
var AnimationTimingUI = class {
  #container;
  #bezierContainer;
  #linearEasingContainer;
  #model;
  #onChange;
  #bezierCurveUI;
  #linearEasingUI;
  constructor({ model, onChange }) {
    this.#container = document.createElement("div");
    this.#container.className = "animation-timing-ui";
    this.#container.style.width = "150px";
    this.#container.style.height = "250px";
    this.#bezierContainer = document.createElement("div");
    this.#bezierContainer.classList.add("bezier-ui-container");
    this.#linearEasingContainer = document.createElement("div");
    this.#linearEasingContainer.classList.add("linear-easing-ui-container");
    this.#container.appendChild(this.#bezierContainer);
    this.#container.appendChild(this.#linearEasingContainer);
    this.#model = model;
    this.#onChange = onChange;
    if (this.#model instanceof Geometry3.CubicBezier) {
      this.#bezierCurveUI = new BezierCurveUI({ bezier: this.#model, container: this.#bezierContainer, onBezierChange: this.#onChange });
    } else if (this.#model instanceof CSSLinearEasingModel) {
      this.#linearEasingUI = new LinearEasingUI({
        model: this.#model,
        container: this.#linearEasingContainer,
        onChange: this.#onChange
      });
    }
  }
  element() {
    return this.#container;
  }
  setModel(model) {
    this.#model = model;
    if (this.#model instanceof Geometry3.CubicBezier) {
      if (this.#bezierCurveUI) {
        this.#bezierCurveUI.setBezier(this.#model);
      } else {
        this.#bezierCurveUI = new BezierCurveUI({ bezier: this.#model, container: this.#bezierContainer, onBezierChange: this.#onChange });
      }
    } else if (this.#model instanceof CSSLinearEasingModel) {
      if (this.#linearEasingUI) {
        this.#linearEasingUI.setCSSLinearEasingModel(this.#model);
      } else {
        this.#linearEasingUI = new LinearEasingUI({ model: this.#model, container: this.#linearEasingContainer, onChange: this.#onChange });
      }
    }
    this.draw();
  }
  draw() {
    this.#linearEasingContainer.classList.toggle("hidden", !(this.#model instanceof CSSLinearEasingModel));
    this.#bezierContainer.classList.toggle("hidden", !(this.#model instanceof Geometry3.CubicBezier));
    if (this.#bezierCurveUI) {
      this.#bezierCurveUI.draw();
    }
    if (this.#linearEasingUI) {
      this.#linearEasingUI.draw();
    }
  }
};

// ../../front_end/ui/legacy/components/inline_editor/BezierEditor.ts
var BezierEditor_exports = {};
__export(BezierEditor_exports, {
  BezierChangedEvent: () => BezierChangedEvent,
  BezierEditor: () => BezierEditor,
  Presets: () => Presets
});
import * as Common from "../../../../core/common/common.js";
import * as Platform2 from "../../../../core/platform/platform.js";
import * as VisualLogging3 from "../../../visual_logging/visual_logging.js";
import * as UI3 from "../../legacy.js";

// gen/front_end/ui/legacy/components/inline_editor/bezierEditor.css.js
var bezierEditor_css_default = `/*
 * Copyright 2015 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

:host {
  width: var(--sys-size-30);
  user-select: none;
  padding: var(--sys-size-8);
  overflow: hidden;
}

.bezier-preset-selected > svg {
  background-color: var(--sys-color-tonal-container);
}

.bezier-container {
  --override-bezier-control-color: var(--sys-color-purple-bright);

  display: flex;
  /* 38px top margin (40px - 2px) between preview track and curve box */
  margin-top: calc(var(--sys-size-14) - var(--sys-size-2));
  flex-shrink: 0;
  /* overflown bezier visualization must be on top of the source text */
  z-index: 2;
  background-image: radial-gradient(circle, var(--sys-color-surface-variant) var(--sys-size-1), var(--color-background-inverted-opacity-0) var(--sys-size-1));
  /* 17px (16px + 1px) divides 136px BezierUI square into an 8x8 grid */
  background-size:
    calc(var(--sys-size-8) + var(--sys-size-1))
    calc(var(--sys-size-8) + var(--sys-size-1));
  /* -5px (-4px - 1px) and -10px (-6px - 4px) align grid dots with endpoints */
  background-position:
    calc(-1 * (var(--sys-size-3) + var(--sys-size-1)))
    calc(-1 * (var(--sys-size-4) + var(--sys-size-3)));
}

.bezier-preset {
  /* 48px (--sys-size-16) - 2 * 4px (--sys-size-3)
     preserves the 40x40 PresetUI SVG canvas. */
  width: var(--sys-size-16);
  height: var(--sys-size-16);
  padding: var(--sys-size-3);
  margin: auto;
  background-color: var(--sys-color-surface1);
  border-radius: var(--sys-shape-corner-extra-small);
}

.bezier-preset line.bezier-control-line {
  stroke: var(--sys-color-token-subtle);
  stroke-width: 1;
  stroke-linecap: round;
  fill: none;
}

.bezier-preset circle.bezier-control-circle {
  fill: var(--sys-color-token-subtle);
}

.bezier-preset path.bezier-path {
  stroke: var(--sys-color-inverse-surface);
  stroke-width: 2;
  stroke-linecap: round;
  fill: none;
}

.bezier-preset-selected path.bezier-path,
.bezier-preset-selected line.bezier-control-line {
  stroke: var(--sys-color-on-tonal-container);
}

.bezier-preset-selected circle.bezier-control-circle {
  fill: var(--sys-color-on-tonal-container);
}

.bezier-curve line.linear-line {
  stroke: var(--sys-color-neutral-outline);
  stroke-width: 2;
  stroke-linecap: round;
  fill: none;
}

.bezier-curve line.bezier-control-line {
  stroke: var(--override-bezier-control-color);
  stroke-width: 2;
  stroke-linecap: round;
  fill: none;
  opacity: 60%;
}

.bezier-curve circle.bezier-control-circle {
  fill: var(--override-bezier-control-color);
  cursor: pointer;
}

.bezier-curve path.bezier-path {
  stroke: var(--sys-color-inverse-surface);
  stroke-width: 3;
  stroke-linecap: round;
  fill: none;
}

.bezier-curve path.bezier-path.linear-path {
  cursor: pointer;
}

.bezier-preview-container {
  position: relative;
  background-color: var(--sys-color-cdt-base-container);
  overflow: hidden;
  border-radius: var(--sys-size-9);
  width: 200%;
  height: var(--sys-size-9);
  z-index: 2;
  flex-shrink: 0;
  opacity: 0%;
}

.bezier-preview-animation {
  background-color: var(--sys-color-purple-bright);
  width: var(--sys-size-9);
  height: var(--sys-size-9);
  border-radius: var(--sys-size-9);
  position: absolute;
}

.bezier-preview-onion {
  margin-top: calc(-1 * var(--sys-size-9));
  position: relative;
  z-index: 1;
}

.bezier-preview-onion > .bezier-preview-animation {
  opacity: 10%;
}

svg.bezier-preset-modify {
  background-color: var(--sys-color-cdt-base-container);
  border-radius: var(--sys-shape-corner-full);
  display: inline-block;
  visibility: hidden;
  transition: transform 100ms cubic-bezier(0.4, 0, 0.2, 1);
  cursor: pointer;
  position: absolute;
}

svg.bezier-preset-modify:hover,
.bezier-preset:hover {
  background-color: var(--sys-color-state-hover-on-subtle);
}

.bezier-preset-selected .bezier-preset:hover {
  background-color: var(--sys-color-tonal-container);
}

.bezier-preset-modify path {
  stroke-width: 2;
  stroke: var(--sys-color-on-surface-subtle);
  fill: none;
}

.bezier-presets {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}

.bezier-preset-selected .bezier-preset-modify {
  opacity: 100%;
}

.bezier-preset-category {
  width: var(--sys-size-16);
  cursor: pointer;
  transition: transform 100ms cubic-bezier(0.4, 0, 0.2, 1);
}

span.bezier-display-value {
  width: 100%;
  user-select: text;
  display: block;
  text-align: center;
  line-height: var(--sys-size-9);
  min-height: var(--sys-size-9);
  cursor: text;
}

svg.bezier-curve {
  margin-left: var(--sys-size-13);
  margin-top: calc(-1 * var(--sys-size-5));
}

svg.bezier-curve.linear {
  /* 50px curve overshoot headroom (--sys-size-16 + --sys-size-2) minus 8px svg.bezier-curve upward offset (--sys-size-5) = 42px. */
  margin-top: calc(var(--sys-size-16) + var(--sys-size-2) - var(--sys-size-5));
  overflow: visible;
}

svg.bezier-preset-modify.bezier-preset-plus {
  right: 0;
}

.bezier-header {
  margin-top: var(--sys-size-8);
  z-index: 1;
}

svg.bezier-preset-modify:active {
  transform: scale(1.1);
  background-color: var(--sys-color-state-ripple-neutral-on-subtle);
}

.bezier-preset-category:active {
  transform: scale(1.05);
}

.bezier-header-active > svg.bezier-preset-modify {
  visibility: visible;
}

.bezier-preset-modify:active path {
  stroke: var(--sys-color-on-surface-subtle);
}

/*# sourceURL=${import.meta.resolve("./bezierEditor.css")} */`;

// ../../front_end/ui/legacy/components/inline_editor/BezierEditor.ts
var PREVIEW_ANIMATION_DEBOUNCE_DELAY = 300;
var BezierEditor = class extends UI3.Widget.VBox {
  #model;
  previewElement;
  previewOnion;
  outerContainer;
  selectedCategory;
  presetsContainer;
  presetUI;
  presetCategories;
  animationTimingUI;
  header;
  label;
  previewAnimation;
  debouncedStartPreviewAnimation;
  constructor(modelOrElement, element) {
    super(modelOrElement instanceof HTMLElement ? modelOrElement : element, { useShadowDom: true });
    this.registerRequiredCSS(bezierEditor_css_default);
    this.#model = modelOrElement instanceof HTMLElement ? LINEAR_BEZIER2 : modelOrElement ?? LINEAR_BEZIER2;
    this.contentElement.tabIndex = 0;
    this.contentElement.setAttribute(
      "jslog",
      `${VisualLogging3.dialog("bezierEditor").parent("mapped").track({ keydown: "Enter|Escape" })}`
    );
    this.setDefaultFocusedElement(this.contentElement);
    this.element.style.overflowY = "auto";
    this.previewElement = this.contentElement.createChild("div", "bezier-preview-container");
    this.previewElement.setAttribute("jslog", `${VisualLogging3.preview().track({ click: true })}`);
    this.previewElement.createChild("div", "bezier-preview-animation");
    this.previewElement.addEventListener("click", this.startPreviewAnimation.bind(this));
    this.previewOnion = this.contentElement.createChild("div", "bezier-preview-onion");
    this.previewOnion.setAttribute("jslog", `${VisualLogging3.preview().track({ click: true })}`);
    this.previewOnion.addEventListener("click", this.startPreviewAnimation.bind(this));
    this.outerContainer = this.contentElement.createChild("div", "bezier-container");
    this.selectedCategory = null;
    this.presetsContainer = this.outerContainer.createChild("div", "bezier-presets");
    this.presetUI = new PresetUI();
    this.presetCategories = [];
    for (let i = 0; i < Presets.length; i++) {
      const category = this.createCategory(Presets[i]);
      if (!category) {
        continue;
      }
      this.presetCategories[i] = category;
      this.presetsContainer.appendChild(this.presetCategories[i].icon);
    }
    this.debouncedStartPreviewAnimation = Common.Debouncer.debounce(this.startPreviewAnimation.bind(this), PREVIEW_ANIMATION_DEBOUNCE_DELAY);
    this.animationTimingUI = new AnimationTimingUI({
      model: this.model,
      onChange: (model) => {
        this.model = model;
        this.onchange();
        this.unselectPresets();
        this.debouncedStartPreviewAnimation();
      }
    });
    this.animationTimingUI.element().setAttribute(
      "jslog",
      `${VisualLogging3.bezierCurveEditor().track({ click: true, drag: true })}`
    );
    this.outerContainer.appendChild(this.animationTimingUI.element());
    this.header = this.contentElement.createChild("div", "bezier-header");
    const minus = this.createPresetModifyIcon(this.header, "bezier-preset-minus", "M 12 6 L 8 10 L 12 14");
    minus.addEventListener("click", this.presetModifyClicked.bind(this, false));
    minus.setAttribute("jslog", `${VisualLogging3.action("bezier.prev-preset").track({ click: true })}`);
    const plus = this.createPresetModifyIcon(this.header, "bezier-preset-plus", "M 8 6 L 12 10 L 8 14");
    plus.addEventListener("click", this.presetModifyClicked.bind(this, true));
    plus.setAttribute("jslog", `${VisualLogging3.action("bezier.next-preset").track({ click: true })}`);
    this.label = this.header.createChild("span", "source-code bezier-display-value");
  }
  get model() {
    return this.#model;
  }
  set model(model) {
    this.#model = model;
    this.animationTimingUI?.setModel(this.#model);
    this.updateUI();
  }
  wasShown() {
    super.wasShown();
    this.unselectPresets();
    for (const category of this.presetCategories) {
      for (let i = 0; i < category.presets.length; i++) {
        if (this.model.asCSSText() === category.presets[i].value) {
          category.presetIndex = i;
          this.presetCategorySelected(category);
        }
      }
    }
    this.updateUI();
    this.startPreviewAnimation();
  }
  onchange() {
    this.updateUI();
    this.element.dispatchEvent(new BezierChangedEvent(this.model.asCSSText()));
  }
  updateUI() {
    const labelText = this.selectedCategory ? this.selectedCategory.presets[this.selectedCategory.presetIndex].name : this.model.asCSSText().replace(/\s(-\d\.\d)/g, "$1");
    this.label.textContent = labelText;
    this.animationTimingUI?.draw();
  }
  createCategory(presetGroup) {
    const pivot = AnimationTimingModel.parse(presetGroup[0].value);
    if (!pivot) {
      return null;
    }
    const logContext = VisualLogging3.bezierPresetCategory().track({ click: true }).context(Platform2.StringUtilities.toKebabCase(presetGroup[0].name));
    const presetElement = document.createElement("div");
    presetElement.classList.add("bezier-preset-category");
    presetElement.setAttribute("jslog", `${logContext}`);
    const iconElement = UI3.UIUtils.createSVGChild(presetElement, "svg", "bezier-preset monospace");
    const category = { presets: presetGroup, presetIndex: 0, icon: presetElement };
    this.presetUI.draw(pivot, iconElement);
    iconElement.addEventListener("click", this.presetCategorySelected.bind(this, category));
    return category;
  }
  createPresetModifyIcon(parentElement, className, drawPath) {
    const icon = UI3.UIUtils.createSVGChild(parentElement, "svg", "bezier-preset-modify " + className);
    icon.setAttribute("width", "20");
    icon.setAttribute("height", "20");
    const path = UI3.UIUtils.createSVGChild(icon, "path");
    path.setAttribute("d", drawPath);
    return icon;
  }
  unselectPresets() {
    for (const category of this.presetCategories) {
      category.icon.classList.remove("bezier-preset-selected");
    }
    this.selectedCategory = null;
    this.header.classList.remove("bezier-header-active");
  }
  presetCategorySelected(category, event) {
    if (this.selectedCategory === category) {
      return;
    }
    this.unselectPresets();
    this.header.classList.add("bezier-header-active");
    this.selectedCategory = category;
    this.selectedCategory.icon.classList.add("bezier-preset-selected");
    const newModel = AnimationTimingModel.parse(category.presets[category.presetIndex].value);
    if (newModel) {
      this.model = newModel;
      this.onchange();
      this.startPreviewAnimation();
    }
    if (event) {
      event.consume(true);
    }
  }
  presetModifyClicked(intensify, _event) {
    if (this.selectedCategory === null) {
      return;
    }
    const length = this.selectedCategory.presets.length;
    this.selectedCategory.presetIndex = (this.selectedCategory.presetIndex + (intensify ? 1 : -1) + length) % length;
    const selectedPreset = this.selectedCategory.presets[this.selectedCategory.presetIndex].value;
    const newModel = AnimationTimingModel.parse(selectedPreset);
    if (newModel) {
      this.model = newModel;
      this.onchange();
      this.startPreviewAnimation();
    }
  }
  startPreviewAnimation() {
    this.previewOnion.removeChildren();
    if (this.previewAnimation) {
      this.previewAnimation.cancel();
    }
    const animationDuration = 1600;
    const numberOnionSlices = 20;
    const keyframes = [
      { offset: 0, transform: "translateX(0px)", opacity: 1 },
      { offset: 1, transform: "translateX(218px)", opacity: 1 }
    ];
    this.previewAnimation = this.previewElement.animate(keyframes, {
      easing: this.model.asCSSText(),
      duration: animationDuration
    });
    this.previewOnion.removeChildren();
    for (let i = 0; i <= numberOnionSlices; i++) {
      const slice = this.previewOnion.createChild("div", "bezier-preview-animation");
      const player = slice.animate(
        [{ transform: "translateX(0px)", easing: this.model.asCSSText() }, { transform: "translateX(218px)" }],
        { duration: animationDuration, fill: "forwards" }
      );
      player.pause();
      player.currentTime = animationDuration * i / numberOnionSlices;
    }
  }
};
var Presets = [
  [
    { name: "linear", value: "linear" },
    {
      name: "elastic",
      value: "linear(0 0%, 0.22 2.1%, 0.86 6.5%, 1.11 8.6%, 1.3 10.7%, 1.35 11.8%, 1.37 12.9%, 1.37 13.7%, 1.36 14.5%, 1.32 16.2%, 1.03 21.8%, 0.94 24%, 0.89 25.9%, 0.88 26.85%, 0.87 27.8%, 0.87 29.25%, 0.88 30.7%, 0.91 32.4%, 0.98 36.4%, 1.01 38.3%, 1.04 40.5%, 1.05 42.7%, 1.05 44.1%, 1.04 45.7%, 1 53.3%, 0.99 55.4%, 0.98 57.5%, 0.99 60.7%, 1 68.1%, 1.01 72.2%, 1 86.7%, 1 100%)"
    },
    {
      name: "bounce",
      value: "linear(0 0%, 0 2.27%, 0.02 4.53%, 0.04 6.8%, 0.06 9.07%, 0.1 11.33%, 0.14 13.6%, 0.25 18.15%, 0.39 22.7%, 0.56 27.25%, 0.77 31.8%, 1 36.35%, 0.89 40.9%, 0.85 43.18%, 0.81 45.45%, 0.79 47.72%, 0.77 50%, 0.75 52.27%, 0.75 54.55%, 0.75 56.82%, 0.77 59.1%, 0.79 61.38%, 0.81 63.65%, 0.85 65.93%, 0.89 68.2%, 1 72.7%, 0.97 74.98%, 0.95 77.25%, 0.94 79.53%, 0.94 81.8%, 0.94 84.08%, 0.95 86.35%, 0.97 88.63%, 1 90.9%, 0.99 93.18%, 0.98 95.45%, 0.99 97.73%, 1 100%)"
    },
    {
      name: "emphasized",
      value: "linear(0 0%, 0 1.8%, 0.01 3.6%, 0.03 6.35%, 0.07 9.1%, 0.13 11.4%, 0.19 13.4%, 0.27 15%, 0.34 16.1%, 0.54 18.35%, 0.66 20.6%, 0.72 22.4%, 0.77 24.6%, 0.81 27.3%, 0.85 30.4%, 0.88 35.1%, 0.92 40.6%, 0.94 47.2%, 0.96 55%, 0.98 64%, 0.99 74.4%, 1 86.4%, 1 100%)"
    }
  ],
  [
    { name: "ease-in-out", value: "ease-in-out" },
    { name: "In Out \xB7 Sine", value: "cubic-bezier(0.45, 0.05, 0.55, 0.95)" },
    { name: "In Out \xB7 Quadratic", value: "cubic-bezier(0.46, 0.03, 0.52, 0.96)" },
    { name: "In Out \xB7 Cubic", value: "cubic-bezier(0.65, 0.05, 0.36, 1)" },
    { name: "Fast Out, Slow In", value: "cubic-bezier(0.4, 0, 0.2, 1)" },
    { name: "In Out \xB7 Back", value: "cubic-bezier(0.68, -0.55, 0.27, 1.55)" }
  ],
  [
    { name: "Fast Out, Linear In", value: "cubic-bezier(0.4, 0, 1, 1)" },
    { name: "ease-in", value: "ease-in" },
    { name: "In \xB7 Sine", value: "cubic-bezier(0.47, 0, 0.75, 0.72)" },
    { name: "In \xB7 Quadratic", value: "cubic-bezier(0.55, 0.09, 0.68, 0.53)" },
    { name: "In \xB7 Cubic", value: "cubic-bezier(0.55, 0.06, 0.68, 0.19)" },
    { name: "In \xB7 Back", value: "cubic-bezier(0.6, -0.28, 0.74, 0.05)" }
  ],
  [
    { name: "ease-out", value: "ease-out" },
    { name: "Out \xB7 Sine", value: "cubic-bezier(0.39, 0.58, 0.57, 1)" },
    { name: "Out \xB7 Quadratic", value: "cubic-bezier(0.25, 0.46, 0.45, 0.94)" },
    { name: "Out \xB7 Cubic", value: "cubic-bezier(0.22, 0.61, 0.36, 1)" },
    { name: "Linear Out, Slow In", value: "cubic-bezier(0, 0, 0.2, 1)" },
    { name: "Out \xB7 Back", value: "cubic-bezier(0.18, 0.89, 0.32, 1.28)" }
  ]
];
var BezierChangedEvent = class _BezierChangedEvent extends Event {
  static eventName = "bezierchanged";
  data;
  constructor(bezier) {
    super(_BezierChangedEvent.eventName, {});
    this.data = bezier;
  }
};

// ../../front_end/ui/legacy/components/inline_editor/ColorMixSwatch.ts
var ColorMixSwatch_exports = {};
__export(ColorMixSwatch_exports, {
  ColorMixChangedEvent: () => ColorMixChangedEvent,
  ColorMixSwatch: () => ColorMixSwatch,
  serializeColorMix: () => serializeColorMix
});
import * as Common2 from "../../../../core/common/common.js";
import * as Lit from "../../../lit/lit.js";
import * as VisualLogging4 from "../../../visual_logging/visual_logging.js";

// gen/front_end/ui/legacy/components/inline_editor/colorMixSwatch.css.js
var colorMixSwatch_css_default = `/*
 * Copyright 2022 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

.swatch-icon {
  display: inline-grid;
  inline-size: 15px;
  grid: [stack] 1fr / [stack] 1fr;
  margin-left: var(--sys-size-1);
  margin-right: var(--sys-size-1);
  vertical-align: calc(-1 * var(--sys-size-1));
  color: var(--color); /* stylelint-disable-line plugin/use_theme_colors */
}

.swatch-icon.mix-only {
  inline-size: 10px;
}

.swatch {
  aspect-ratio: 1 / 1;
  display: inline-block;
  width: 10px;
  border-radius: var(--sys-shape-corner-full);
  /* stylelint-disable-next-line plugin/use_theme_colors */
  background: linear-gradient(var(--color), var(--color)),
    var(--image-file-checker);
  box-shadow: inset 0 0 0 0.5px rgb(128 128 128 / 60%); /* stylelint-disable-line plugin/use_theme_colors */
  grid-area: stack;
}

.swatch-right {
  justify-self: end;
}

.swatch-mix {
  box-shadow: none;
  justify-self: end;
  mask: radial-gradient(
    circle at 0% center,
    rgb(0 0 0) 50%,
    rgb(0 0 0 / 0%) calc(50% + 0.5px)
  );
}

/*# sourceURL=${import.meta.resolve("./colorMixSwatch.css")} */`;

// ../../front_end/ui/legacy/components/inline_editor/ColorMixSwatch.ts
var { html, render, Directives: { ref, classMap } } = Lit;
var ColorMixChangedEvent = class _ColorMixChangedEvent extends Event {
  static eventName = "colormixchanged";
  data;
  constructor(text) {
    super(_ColorMixChangedEvent.eventName, {});
    this.data = { text };
  }
};
function serializeColorMix(space, items) {
  return `color-mix(${space ? `${space}, ` : ""}${items.join(", ")})`;
}
var ColorMixSwatch = class extends HTMLElement {
  shadow = this.attachShadow({ mode: "open" });
  space = "";
  // in srgb
  items = [];
  // hotpink 20%, white
  colors = [];
  // hotpink, white
  #icon = null;
  mixedColor() {
    const colorText = this.#icon?.computedStyleMap().get("color")?.toString() ?? null;
    return colorText ? Common2.Color.parse(colorText) : null;
  }
  setColorMix(space, items) {
    this.space = space;
    this.items = [...items];
    this.colors = items.map(() => "");
    this.dispatchEvent(new ColorMixChangedEvent(this.getText()));
    this.#render();
  }
  setColor(index, text) {
    if (index < 0 || index >= this.items.length) {
      return;
    }
    if (this.colors[index]) {
      this.items[index] = this.items[index].replace(this.colors[index], text);
    }
    this.colors[index] = text;
    this.dispatchEvent(new ColorMixChangedEvent(this.getText()));
    this.#render();
  }
  getText() {
    if (!this.items.length) {
      return "";
    }
    return serializeColorMix(this.space, this.items);
  }
  #render() {
    const colorMixText = this.getText();
    if (!colorMixText || this.colors.some((color) => !color)) {
      render(colorMixText, this.shadow, { host: this });
      return;
    }
    const mixOnly = this.colors.length !== 2;
    render(
      html`<style>${colorMixSwatch_css_default}</style><div class=${classMap({ "swatch-icon": true, "mix-only": mixOnly })}
      ${ref((e) => {
        this.#icon = e;
      })}
      jslog=${VisualLogging4.cssColorMix()}
      style="--color: ${colorMixText}">${mixOnly ? html`
        <span class="swatch" id="mix-result" style="--color: ${colorMixText}"></span>` : html`
        <span class="swatch swatch-left" id="swatch-1" style="--color: ${this.colors[0]}"></span>
        <span class="swatch swatch-right" id="swatch-2" style="--color: ${this.colors[1]}"></span>
        <span class="swatch swatch-mix" id="mix-result" style="--color: ${colorMixText}"></span>`}</div>`,
      this.shadow,
      { host: this }
    );
  }
};
customElements.define("devtools-color-mix-swatch", ColorMixSwatch);

// ../../front_end/ui/legacy/components/inline_editor/ColorSwatch.ts
var ColorSwatch_exports = {};
__export(ColorSwatch_exports, {
  ClickEvent: () => ClickEvent,
  ColorChangedEvent: () => ColorChangedEvent,
  ColorFormatChangedEvent: () => ColorFormatChangedEvent,
  ColorSwatch: () => ColorSwatch
});
import * as i18n3 from "../../../../core/i18n/i18n.js";
import * as ColorPicker from "../color_picker/color_picker.js";
import * as Lit2 from "../../../lit/lit.js";
import * as VisualLogging5 from "../../../visual_logging/visual_logging.js";

// gen/front_end/ui/legacy/components/inline_editor/colorSwatch.css.js
var colorSwatch_css_default = `/*
 * Copyright 2015 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

:host {
  white-space: nowrap;
}

.color-swatch {
  position: relative;
  margin-left: var(--sys-size-1);
  margin-right: var(--sys-size-2);
  width: var(--sys-size-6);
  height: var(--sys-size-6);
  transform: scale(0.8);
  vertical-align: calc(-1 * var(--sys-size-2));
  display: inline-block;
  user-select: none;
  background-image: var(--image-file-checker);
}

.color-swatch-inner {
  width: 100%;
  height: 100%;
  display: block;
  border: var(--sys-size-1) solid var(--sys-color-neutral-outline);
  box-sizing: border-box;
  cursor: pointer;
}

.color-swatch.readonly .color-swatch-inner {
  cursor: unset;
}

.color-swatch:not(.readonly) .color-swatch-inner:hover {
  border: var(--sys-size-1) solid var(--sys-color-outline);
}

@media (forced-colors: active) {
  .color-swatch {
    forced-color-adjust: none;
  }
}

/*# sourceURL=${import.meta.resolve("./colorSwatch.css")} */`;

// ../../front_end/ui/legacy/components/inline_editor/ColorSwatch.ts
var { html: html2 } = Lit2;
var UIStrings2 = {
  /**
   * @description Tooltip text for the color swatch in the inline editor.
   */
  shiftclickToChangeColorFormat: "Shift-click to change color format"
};
var str_2 = i18n3.i18n.registerUIStrings("ui/legacy/components/inline_editor/ColorSwatch.ts", UIStrings2);
var i18nString2 = i18n3.i18n.getLocalizedString.bind(void 0, str_2);
var ColorFormatChangedEvent = class _ColorFormatChangedEvent extends Event {
  static eventName = "colorformatchanged";
  data;
  constructor(color) {
    super(_ColorFormatChangedEvent.eventName, {});
    this.data = { color };
  }
};
var ColorChangedEvent = class _ColorChangedEvent extends Event {
  static eventName = "colorchanged";
  data;
  constructor(color) {
    super(_ColorChangedEvent.eventName, {});
    this.data = { color };
  }
};
var ClickEvent = class _ClickEvent extends Event {
  static eventName = "swatchclick";
  constructor() {
    super(_ClickEvent.eventName, {});
  }
};
var ColorSwatch = class extends HTMLElement {
  shadow = this.attachShadow({ mode: "open" });
  tooltip = i18nString2(UIStrings2.shiftclickToChangeColorFormat);
  #color = null;
  #readonly = false;
  constructor(tooltip) {
    super();
    if (tooltip) {
      this.tooltip = tooltip;
    }
    this.tabIndex = -1;
    this.addEventListener("keydown", (e) => this.onActivate(e));
  }
  static isColorSwatch(element) {
    return element.localName === "devtools-color-swatch";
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
    const swatch = this.shadow.querySelector(".color-swatch");
    return swatch ? swatch.boxInWindow() : null;
  }
  getText() {
    return this.#color?.getAuthoredText() ?? this.#color?.asString();
  }
  /**
   * Render this swatch given a color object or text to be parsed as a color.
   * @param color The color object or string to use for this swatch.
   */
  renderColor(color) {
    this.#color = color;
    const colorSwatchClasses = Lit2.Directives.classMap({
      "color-swatch": true,
      readonly: this.#readonly
    });
    Lit2.render(
      html2`<style>${colorSwatch_css_default}</style><span
          class=${colorSwatchClasses}
          title=${this.tooltip}><span
            class="color-swatch-inner"
            style="background-color: ${color.asString()};"
            jslog=${VisualLogging5.showStyleEditor("color").track({ click: true })}
            @click=${this.onActivate}
            @mousedown=${this.consume}
            @dblclick=${this.consume}></span></span>`,
      this.shadow,
      { host: this }
    );
  }
  onActivate(e) {
    if (this.#readonly) {
      return;
    }
    if (e instanceof KeyboardEvent && e.key !== "Enter" && e.key !== " " || e instanceof MouseEvent && e.button > 1) {
      return;
    }
    if (e.shiftKey) {
      e.stopPropagation();
      this.showFormatPicker(e);
      return;
    }
    this.dispatchEvent(new ClickEvent());
    this.consume(e);
  }
  consume(e) {
    e.stopPropagation();
  }
  setColor(color) {
    this.renderColor(color);
    this.dispatchEvent(new ColorChangedEvent(color));
  }
  showFormatPicker(e) {
    if (!this.#color) {
      return;
    }
    const contextMenu = new ColorPicker.FormatPickerContextMenu.FormatPickerContextMenu(this.#color);
    void contextMenu.show(e, (color) => {
      this.dispatchEvent(new ColorFormatChangedEvent(color));
    });
  }
};
customElements.define("devtools-color-swatch", ColorSwatch);

// ../../front_end/ui/legacy/components/inline_editor/CSSAngle.ts
var CSSAngle_exports = {};
__export(CSSAngle_exports, {
  CSSAngle: () => CSSAngle,
  PopoverToggledEvent: () => PopoverToggledEvent,
  UnitChangedEvent: () => UnitChangedEvent
});

// ../../front_end/ui/legacy/components/inline_editor/CSSAngleEditor.ts
import * as Common3 from "../../../../core/common/common.js";
import * as Lit3 from "../../../lit/lit.js";
import * as VisualLogging6 from "../../../visual_logging/visual_logging.js";

// gen/front_end/ui/legacy/components/inline_editor/cssAngleEditor.css.js
var cssAngleEditor_css_default = `/*
 * Copyright 2021 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

.editor.interacting::before {
  content: '';
  position: fixed;
  inset: 0;
}

.clock,
.pointer,
.center,
.hand,
.dial {
  position: absolute;
}

.clock {
  top: var(--sys-size-4);
  width: 6em;
  height: 6em;
  background-color: var(--sys-color-cdt-base-container);
  border: 0.5em solid var(--sys-color-neutral-outline);
  border-radius: 9em;
  box-shadow:
    var(--drop-shadow),
    inset 0 0 var(--sys-size-7) var(--box-shadow-outline-color);
  transform: translateX(-3em);
}

.center,
.hand {
  box-shadow: 0 0 var(--sys-size-2) var(--box-shadow-outline-color);
}

.pointer {
  margin: auto;
  top: 0;
  left: -0.4em;
  right: 0;
  width: 0;
  height: 0;
  border-style: solid;
  border-width: 0 0.9em 0.9em;
  border-color: transparent transparent var(--sys-color-neutral-outline)
    transparent;
}

.center,
.hand,
.dial {
  margin: auto;
  inset: 0;
}

.center {
  width: 0.7em;
  height: 0.7em;
  border-radius: var(--sys-shape-corner-full);
}

.dial {
  width: var(--sys-size-2);
  height: var(--clock-dial-length);
  background-color: var(--override-dial-color);
  border-radius: var(--sys-size-1);
}

.hand {
  height: 50%;
  width: 0.3em;
  background: var(--sys-color-tonal-container);
}

.hand::before {
  content: '';
  display: inline-block;
  position: absolute;
  top: -0.6em;
  left: -0.35em;
  width: 1em;
  height: 1em;
  border-radius: var(--sys-shape-corner-full);
  cursor: pointer;
  box-shadow: 0 0 var(--sys-size-3) var(--box-shadow-outline-color);
}

.hand::before,
.center {
  background-color: var(--sys-color-tonal-container);
}

:host-context(.theme-with-dark-background) .hand::before {
  /* stylelint-disable-next-line plugin/use_theme_colors */
  box-shadow: 0 0 var(--sys-size-3) hsl(0deg 0% 0% / 80%);
}

:host-context(.theme-with-dark-background) .center,
:host-context(.theme-with-dark-background) .hand {
  /* stylelint-disable-next-line plugin/use_theme_colors */
  box-shadow: 0 0 var(--sys-size-2) hsl(0deg 0% 0% / 60%);
}

:host-context(.theme-with-dark-background) .clock {
  /* stylelint-disable-next-line plugin/use_theme_colors */
  background-color: hsl(225deg 5% 27%);
}

/*# sourceURL=${import.meta.resolve("./cssAngleEditor.css")} */`;

// ../../front_end/ui/legacy/components/inline_editor/CSSAngleUtils.ts
var CSSAngleUtils_exports = {};
__export(CSSAngleUtils_exports, {
  AngleUnit: () => AngleUnit,
  convertAngleUnit: () => convertAngleUnit,
  get2DTranslationsForAngle: () => get2DTranslationsForAngle,
  getAngleFromRadians: () => getAngleFromRadians,
  getNewAngleFromEvent: () => getNewAngleFromEvent,
  getNextUnit: () => getNextUnit,
  getRadiansFromAngle: () => getRadiansFromAngle,
  parseText: () => parseText,
  roundAngleByUnit: () => roundAngleByUnit
});
import * as Platform3 from "../../../../core/platform/platform.js";
import * as Geometry4 from "../../../geometry/geometry.js";
import * as UI4 from "../../legacy.js";
var CSSAngleRegex = /(?<value>[+-]?\d*\.?\d+)(?<unit>deg|grad|rad|turn)/;
var AngleUnit = /* @__PURE__ */ ((AngleUnit2) => {
  AngleUnit2["DEG"] = "deg";
  AngleUnit2["GRAD"] = "grad";
  AngleUnit2["RAD"] = "rad";
  AngleUnit2["TURN"] = "turn";
  return AngleUnit2;
})(AngleUnit || {});
var parseText = (text) => {
  const result = text.match(CSSAngleRegex);
  if (!result?.groups) {
    return null;
  }
  return {
    value: Number(result.groups.value),
    unit: result.groups.unit
  };
};
var getAngleFromRadians = (rad, targetUnit) => {
  let value2 = rad;
  switch (targetUnit) {
    case "grad" /* GRAD */:
      value2 = Geometry4.radiansToGradians(rad);
      break;
    case "deg" /* DEG */:
      value2 = Geometry4.radiansToDegrees(rad);
      break;
    case "turn" /* TURN */:
      value2 = Geometry4.radiansToTurns(rad);
      break;
  }
  return {
    value: value2,
    unit: targetUnit
  };
};
var getRadiansFromAngle = (angle) => {
  switch (angle.unit) {
    case "deg" /* DEG */:
      return Geometry4.degreesToRadians(angle.value);
    case "grad" /* GRAD */:
      return Geometry4.gradiansToRadians(angle.value);
    case "turn" /* TURN */:
      return Geometry4.turnsToRadians(angle.value);
  }
  return angle.value;
};
var get2DTranslationsForAngle = (angle, radius) => {
  const radian = getRadiansFromAngle(angle);
  return {
    translateX: Math.sin(radian) * radius,
    translateY: -Math.cos(radian) * radius
  };
};
var roundAngleByUnit = (angle) => {
  let roundedValue = angle.value;
  switch (angle.unit) {
    case "deg" /* DEG */:
    case "grad" /* GRAD */:
      roundedValue = Math.round(angle.value);
      break;
    case "rad" /* RAD */:
      roundedValue = Math.round(angle.value * 1e4) / 1e4;
      break;
    case "turn" /* TURN */:
      roundedValue = Math.round(angle.value * 100) / 100;
      break;
    default:
      Platform3.assertNever(angle.unit, `Unknown angle unit: ${angle.unit}`);
  }
  return {
    value: roundedValue,
    unit: angle.unit
  };
};
var getNextUnit = (currentUnit) => {
  switch (currentUnit) {
    case "deg" /* DEG */:
      return "grad" /* GRAD */;
    case "grad" /* GRAD */:
      return "rad" /* RAD */;
    case "rad" /* RAD */:
      return "turn" /* TURN */;
    default:
      return "deg" /* DEG */;
  }
};
var convertAngleUnit = (angle, newUnit) => {
  if (angle.unit === newUnit) {
    return angle;
  }
  const radian = getRadiansFromAngle(angle);
  return getAngleFromRadians(radian, newUnit);
};
var getNewAngleFromEvent = (angle, event) => {
  const direction = UI4.UIUtils.getValueModificationDirection(event);
  if (direction === null) {
    return;
  }
  let diff = direction === "Up" ? Math.PI / 180 : -Math.PI / 180;
  if (event.shiftKey) {
    diff *= 10;
  }
  const radian = getRadiansFromAngle(angle);
  return getAngleFromRadians(radian + diff, angle.unit);
};

// ../../front_end/ui/legacy/components/inline_editor/CSSAngleEditor.ts
var { render: render3, html: html3 } = Lit3;
var styleMap = Lit3.Directives.styleMap;
var CLOCK_DIAL_LENGTH = 6;
var CSSAngleEditor = class extends HTMLElement {
  shadow = this.attachShadow({ mode: "open" });
  angle = {
    value: 0,
    unit: "rad" /* RAD */
  };
  onAngleUpdate;
  background = "";
  clockRadius = 77 / 2;
  // By default the clock is 77 * 77.
  dialTemplates;
  mousemoveThrottler = new Common3.Throttler.Throttler(
    16.67
    /* 60fps */
  );
  mousemoveListener = this.onMousemove.bind(this);
  connectedCallback() {
    this.style.setProperty("--clock-dial-length", `${CLOCK_DIAL_LENGTH}px`);
  }
  set data(data) {
    this.angle = data.angle;
    this.onAngleUpdate = data.onAngleUpdate;
    this.background = data.background;
    this.render();
  }
  updateAngleFromMousePosition(mouseX, mouseY, shouldSnapToMultipleOf15Degrees) {
    const clock = this.shadow.querySelector(".clock");
    if (!clock || !this.onAngleUpdate) {
      return;
    }
    const { top, right, bottom, left } = clock.getBoundingClientRect();
    this.clockRadius = (right - left) / 2;
    const clockCenterX = (left + right) / 2;
    const clockCenterY = (bottom + top) / 2;
    const radian = -Math.atan2(mouseX - clockCenterX, mouseY - clockCenterY) + Math.PI;
    if (shouldSnapToMultipleOf15Degrees) {
      const multipleInRadian = getRadiansFromAngle({
        value: 15,
        unit: "deg" /* DEG */
      });
      const closestMultipleOf15Degrees = Math.round(radian / multipleInRadian) * multipleInRadian;
      this.onAngleUpdate(getAngleFromRadians(closestMultipleOf15Degrees, this.angle.unit));
    } else {
      this.onAngleUpdate(getAngleFromRadians(radian, this.angle.unit));
    }
  }
  onEditorMousedown(event) {
    event.stopPropagation();
    this.updateAngleFromMousePosition(event.pageX, event.pageY, event.shiftKey);
    const targetDocument = event.target instanceof Node && event.target.ownerDocument;
    const editor = this.shadow.querySelector(".editor");
    if (targetDocument && editor) {
      targetDocument.addEventListener("mousemove", this.mousemoveListener, { capture: true });
      editor.classList.add("interacting");
      targetDocument.addEventListener("mouseup", () => {
        targetDocument.removeEventListener("mousemove", this.mousemoveListener, { capture: true });
        editor.classList.remove("interacting");
      }, { once: true });
    }
  }
  onMousemove(event) {
    const isPressed = event.buttons === 1;
    if (!isPressed) {
      return;
    }
    event.preventDefault();
    void this.mousemoveThrottler.schedule(() => {
      this.updateAngleFromMousePosition(event.pageX, event.pageY, event.shiftKey);
      return Promise.resolve();
    });
  }
  onEditorWheel(event) {
    if (!this.onAngleUpdate) {
      return;
    }
    const newAngle = getNewAngleFromEvent(this.angle, event);
    if (newAngle) {
      this.onAngleUpdate(newAngle);
    }
    event.preventDefault();
  }
  render() {
    const clockStyles = {
      background: this.background
    };
    const { translateX, translateY } = get2DTranslationsForAngle(this.angle, this.clockRadius / 2);
    const handStyles = {
      transform: `translate(${translateX}px, ${translateY}px) rotate(${this.angle.value}${this.angle.unit})`
    };
    render3(html3`
      <style>${cssAngleEditor_css_default}</style>
      <div class="editor" jslog=${VisualLogging6.dialog("cssAngleEditor").track({ click: true, drag: true, resize: true, keydown: "Enter|Escape" })}>
        <span class="pointer"></span>
        <div
          class="clock"
          style=${styleMap(clockStyles)}
          @mousedown=${this.onEditorMousedown}
          @wheel=${this.onEditorWheel}>
          ${this.renderDials()}
          <div class="hand" style=${styleMap(handStyles)}></div>
          <span class="center"></span>
        </div>
      </div>
    `, this.shadow, {
      host: this
    });
  }
  renderDials() {
    if (!this.dialTemplates) {
      this.dialTemplates = [0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
        const radius = this.clockRadius - CLOCK_DIAL_LENGTH - 3;
        const { translateX, translateY } = get2DTranslationsForAngle({
          value: deg,
          unit: "deg" /* DEG */
        }, radius);
        const dialStyles = {
          transform: `translate(${translateX}px, ${translateY}px) rotate(${deg}deg)`
        };
        return html3`<span class="dial" style=${styleMap(dialStyles)}></span>`;
      });
    }
    return this.dialTemplates;
  }
};
customElements.define("devtools-css-angle-editor", CSSAngleEditor);

// ../../front_end/ui/legacy/components/inline_editor/CSSAngleSwatch.ts
import * as Lit4 from "../../../lit/lit.js";

// gen/front_end/ui/legacy/components/inline_editor/cssAngleSwatch.css.js
var cssAngleSwatch_css_default = `/*
 * Copyright 2021 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

.swatch {
  position: relative;
  display: inline-block;
  margin-bottom: calc(-1 * var(--sys-size-2));
  width: 1em;
  height: 1em;
  border: var(--sys-size-1) solid var(--sys-color-neutral-outline);
  border-radius: var(--sys-shape-corner-full);
  overflow: hidden;
  cursor: pointer;
  background-color: var(--sys-color-neutral-container);
}

.mini-hand {
  position: absolute;
  margin: auto;
  inset: 0;
  height: 55%;
  width: var(--sys-size-2);
  background-color: var(--sys-color-tonal-container);
  border-radius: 5px;
}

/*# sourceURL=${import.meta.resolve("./cssAngleSwatch.css")} */`;

// ../../front_end/ui/legacy/components/inline_editor/CSSAngleSwatch.ts
var { render: render4, html: html4 } = Lit4;
var styleMap2 = Lit4.Directives.styleMap;
var swatchWidth = 11;
var CSSAngleSwatch = class extends HTMLElement {
  shadow = this.attachShadow({ mode: "open" });
  angle = {
    value: 0,
    unit: "rad" /* RAD */
  };
  set data(data) {
    this.angle = data.angle;
    this.render();
  }
  render() {
    const { translateX, translateY } = get2DTranslationsForAngle(this.angle, swatchWidth / 4);
    const miniHandStyle = {
      transform: `translate(${translateX}px, ${translateY}px) rotate(${this.angle.value}${this.angle.unit})`
    };
    render4(html4`
      <style>${cssAngleSwatch_css_default}</style>
      <div class="swatch">
        <span class="mini-hand" style=${styleMap2(miniHandStyle)}></span>
      </div>
    `, this.shadow, {
      host: this
    });
  }
};
customElements.define("devtools-css-angle-swatch", CSSAngleSwatch);

// ../../front_end/ui/legacy/components/inline_editor/CSSAngle.ts
import * as Platform4 from "../../../../core/platform/platform.js";
import * as Lit5 from "../../../lit/lit.js";

// gen/front_end/ui/legacy/components/inline_editor/cssAngle.css.js
var cssAngle_css_default = `/*
 * Copyright 2021 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  .css-angle {
    display: inline-block;
    position: relative;
    outline: none;

    .preview {
      display: inline-block;
    }
  }

  devtools-css-angle-swatch {
    display: inline-block;
    user-select: none;
  }

  devtools-css-angle-editor {
    --override-dial-color: var(--sys-color-neutral-outline);

    position: fixed;
    z-index: 2;
  }
}

/*# sourceURL=${import.meta.resolve("./cssAngle.css")} */`;

// ../../front_end/ui/legacy/components/inline_editor/InlineEditorUtils.ts
var InlineEditorUtils_exports = {};
__export(InlineEditorUtils_exports, {
  ValueChangedEvent: () => ValueChangedEvent
});
var ValueChangedEvent = class _ValueChangedEvent extends Event {
  static eventName = "valuechanged";
  data;
  constructor(value2) {
    super(_ValueChangedEvent.eventName, {});
    this.data = { value: value2 };
  }
};

// ../../front_end/ui/legacy/components/inline_editor/CSSAngle.ts
var { render: render5, html: html5 } = Lit5;
var styleMap3 = Lit5.Directives.styleMap;
var PopoverToggledEvent = class _PopoverToggledEvent extends Event {
  static eventName = "popovertoggled";
  data;
  constructor(open) {
    super(_PopoverToggledEvent.eventName, {});
    this.data = { open };
  }
};
var UnitChangedEvent = class _UnitChangedEvent extends Event {
  static eventName = "unitchanged";
  data;
  constructor(value2) {
    super(_UnitChangedEvent.eventName, {});
    this.data = { value: value2 };
  }
};
var DefaultAngle = {
  value: 0,
  unit: "rad" /* RAD */
};
var CSSAngle = class extends HTMLElement {
  angle = DefaultAngle;
  displayedAngle = DefaultAngle;
  propertyValue = "";
  containingPane;
  angleElement = null;
  swatchElement = null;
  popoverOpen = false;
  popoverStyleTop = "";
  popoverStyleLeft = "";
  onMinifyingAction = this.minify.bind(this);
  set data(data) {
    const parsedResult = parseText(data.angleText);
    if (!parsedResult) {
      return;
    }
    this.angle = parsedResult;
    this.displayedAngle = { ...parsedResult };
    this.containingPane = data.containingPane;
    this.render();
  }
  disconnectedCallback() {
    this.unbindMinifyingAction();
  }
  // We bind and unbind mouse event listeners upon popping over and minifying,
  // because we anticipate most of the time this widget is minified even when
  // it's attached to the DOM tree.
  popOver() {
    if (!this.containingPane) {
      return;
    }
    if (!this.angleElement) {
      this.angleElement = this.querySelector(".css-angle");
    }
    if (!this.swatchElement) {
      this.swatchElement = this.querySelector("devtools-css-angle-swatch");
    }
    if (!this.angleElement || !this.swatchElement) {
      return;
    }
    this.dispatchEvent(new PopoverToggledEvent(true));
    this.bindMinifyingAction();
    const miniIconBottom = this.swatchElement.getBoundingClientRect().bottom;
    const miniIconLeft = this.swatchElement.getBoundingClientRect().left;
    if (miniIconBottom && miniIconLeft) {
      const offsetTop = this.containingPane.getBoundingClientRect().top;
      const offsetLeft = this.containingPane.getBoundingClientRect().left;
      this.popoverStyleTop = `${miniIconBottom - offsetTop}px`;
      this.popoverStyleLeft = `${miniIconLeft - offsetLeft}px`;
    }
    this.popoverOpen = true;
    this.render();
    this.angleElement.focus();
  }
  addEventListener(type, listener, options) {
    super.addEventListener(type, listener, options);
  }
  minify() {
    if (this.popoverOpen === false) {
      return;
    }
    this.popoverOpen = false;
    this.dispatchEvent(new PopoverToggledEvent(false));
    this.unbindMinifyingAction();
    this.render();
  }
  updateProperty(value2) {
    this.propertyValue = value2;
    this.render();
  }
  updateAngle(angle) {
    this.displayedAngle = roundAngleByUnit(convertAngleUnit(angle, this.displayedAngle.unit));
    this.angle = this.displayedAngle;
    this.dispatchEvent(new ValueChangedEvent(`${this.angle.value}${this.angle.unit}`));
    this.render();
  }
  displayNextUnit() {
    const nextUnit = getNextUnit(this.displayedAngle.unit);
    this.displayedAngle = roundAngleByUnit(convertAngleUnit(this.angle, nextUnit));
    this.dispatchEvent(new UnitChangedEvent(`${this.displayedAngle.value}${this.displayedAngle.unit}`));
  }
  bindMinifyingAction() {
    document.addEventListener("mousedown", this.onMinifyingAction);
    if (this.containingPane) {
      this.containingPane.addEventListener("scroll", this.onMinifyingAction);
    }
  }
  unbindMinifyingAction() {
    document.removeEventListener("mousedown", this.onMinifyingAction);
    if (this.containingPane) {
      this.containingPane.removeEventListener("scroll", this.onMinifyingAction);
    }
  }
  onMiniIconClick(event) {
    event.stopPropagation();
    if (event.shiftKey && !this.popoverOpen) {
      this.displayNextUnit();
      return;
    }
    this.popoverOpen ? this.minify() : this.popOver();
  }
  // Fix that the previous text will be selected when double-clicking the angle icon
  consume(event) {
    event.stopPropagation();
  }
  onKeydown(event) {
    if (!this.popoverOpen) {
      if (Platform4.KeyboardUtilities.isEnterOrSpaceKey(event)) {
        this.onMiniIconClick(event);
        event.preventDefault();
      }
      return;
    }
    switch (event.key) {
      case "Escape":
        event.stopPropagation();
        this.minify();
        this.blur();
        break;
      case "ArrowUp":
      case "ArrowDown": {
        const newAngle = getNewAngleFromEvent(this.angle, event);
        if (newAngle) {
          this.updateAngle(newAngle);
        }
        event.preventDefault();
        break;
      }
    }
  }
  render() {
    render5(html5`
      <style>${cssAngle_css_default}</style>
      <div class="css-angle" @focusout=${this.minify} @keydown=${this.onKeydown} tabindex="-1">
        <div class="preview">
          <devtools-css-angle-swatch
            @click=${this.onMiniIconClick}
            @mousedown=${this.consume}
            @dblclick=${this.consume}
            .data=${{
      angle: this.angle
    }}>
          </devtools-css-angle-swatch>
        </div>
        ${this.popoverOpen ? this.renderPopover() : null}
      </div>
    `, this, {
      host: this
    });
  }
  renderPopover() {
    let contextualBackground = "";
    if (this.propertyValue && !this.propertyValue.match(/url\(.*\)/i)) {
      contextualBackground = this.propertyValue;
    }
    return html5`
      <devtools-css-angle-editor
        class="popover popover-css-angle"
        style=${styleMap3({ top: this.popoverStyleTop, left: this.popoverStyleLeft })}
        .data=${{
      angle: this.angle,
      onAngleUpdate: (angle) => {
        this.updateAngle(angle);
      },
      background: contextualBackground
    }}>
      </devtools-css-angle-editor>`;
  }
};
customElements.define("devtools-css-angle", CSSAngle);

// ../../front_end/ui/legacy/components/inline_editor/CSSShadowEditor.ts
var CSSShadowEditor_exports = {};
__export(CSSShadowEditor_exports, {
  CSSLength: () => CSSLength,
  CSSShadowEditor: () => CSSShadowEditor,
  Events: () => Events
});
import * as Common4 from "../../../../core/common/common.js";
import * as i18n5 from "../../../../core/i18n/i18n.js";
import * as Platform5 from "../../../../core/platform/platform.js";
import * as Geometry5 from "../../../geometry/geometry.js";
import * as VisualLogging7 from "../../../visual_logging/visual_logging.js";
import * as UI5 from "../../legacy.js";

// gen/front_end/ui/legacy/components/inline_editor/cssShadowEditor.css.js
var cssShadowEditor_css_default = `/*
 * Copyright 2016 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

:host {
  user-select: none;
  border: var(--sys-size-1) solid transparent;
}

.shadow-editor-field {
  height: var(--sys-size-11);
  margin-top: var(--sys-size-5);
  font-size: var(--sys-typescale-body4-size);
  flex-shrink: 0;
}

.shadow-editor-field:last-of-type {
  margin-bottom: var(--sys-size-5);
}

.shadow-editor-flex-field {
  display: flex;
  align-items: center;
  flex-direction: row;
}

.shadow-editor-field.shadow-editor-blur-field {
  margin-top: var(--sys-size-13);
}

.shadow-editor-2D-slider {
  position: absolute;
  height: var(--sys-size-19);
  width: var(--sys-size-19);
  border: var(--sys-size-1) solid var(--divider-line);
  border-radius: var(--sys-size-2);
}

.shadow-editor-label {
  display: inline-block;
  width: var(--sys-size-17);
  height: var(--sys-size-11);
  line-height: var(--sys-size-11);
  margin-right: var(--sys-size-5);
  text-align: right;
}

.shadow-editor-button-left,
.shadow-editor-button-right {
  /* Match half of the combined width of the text input (--sys-size-17), gap (--sys-size-5), and 2D/range slider (--sys-size-19) below. */
  width: calc((var(--sys-size-17) + var(--sys-size-5) + var(--sys-size-19)) / 2);
  height: var(--sys-size-11);
  padding: var(--sys-size-2) var(--sys-size-4);
  line-height: var(--sys-size-8);
  border: var(--sys-size-1) solid var(--divider-line);
  color: var(--sys-color-on-surface);
  background-color: var(--sys-color-cdt-base-container);
  text-align: center;
  font-weight: 500;
}

.shadow-editor-button-left {
  border-radius: var(--sys-size-2) 0 0 var(--sys-size-2);
}

.shadow-editor-button-right {
  border-radius: 0 var(--sys-size-2) var(--sys-size-2) 0;
  border-left-width: 0;
}

.shadow-editor-button-left:hover,
.shadow-editor-button-right:hover {
  box-shadow: 0 var(--sys-size-1) var(--sys-size-1) var(--sys-color-surface1);
}

.shadow-editor-button-left:focus,
.shadow-editor-button-right:focus {
  background-color: var(--sys-color-surface1);
}

.shadow-editor-button-left.enabled,
.shadow-editor-button-right.enabled {
  background-color: var(--sys-color-primary);
  color: var(--sys-color-on-primary);
}

.shadow-editor-button-left.enabled:focus,
.shadow-editor-button-right.enabled:focus {
  background-color: var(--sys-color-primary-bright);
}

.shadow-editor-text-input {
  width: var(--sys-size-17);
  margin-right: var(--sys-size-5);
  text-align: right;
  box-shadow: var(--legacy-focus-ring-inactive-shadow);
}

@media (forced-colors: active) {
  .shadow-editor-button-left:hover,
  .shadow-editor-button-left.enabled:focus,
  .shadow-editor-button-right:hover .shadow-editor-button-left.enabled,
  .shadow-editor-button-right.enabled,
  .shadow-editor-button-right.enabled:focus {
    forced-color-adjust: none;
    background-color: Highlight;
    color: HighlightText;
  }
}

/*# sourceURL=${import.meta.resolve("./cssShadowEditor.css")} */`;

// ../../front_end/ui/legacy/components/inline_editor/CSSShadowEditor.ts
var UIStrings3 = {
  /**
   * @description Label for the shadow type selector in the CSS shadow editor.
   */
  type: "Type",
  /**
   * @description Label for the X offset input in the CSS shadow editor.
   */
  xOffset: "X offset",
  /**
   * @description Label for the Y offset input in the CSS shadow editor.
   */
  yOffset: "Y offset",
  /**
   * @description Label for the blur radius input in the CSS shadow editor.
   */
  blur: "Blur",
  /**
   * @description Label for the spread radius input in the CSS shadow editor.
   */
  spread: "Spread"
};
var str_3 = i18n5.i18n.registerUIStrings("ui/legacy/components/inline_editor/CSSShadowEditor.ts", UIStrings3);
var i18nString3 = i18n5.i18n.getLocalizedString.bind(void 0, str_3);
var maxRange = 20;
var defaultUnit = "px";
var sliderThumbRadius = 6;
var canvasSize = 80;
var CSS_LENGTH_REGEX = (function() {
  const number = "([+-]?(?:[0-9]*[.])?[0-9]+(?:[eE][+-]?[0-9]+)?)";
  const unit = "(ch|cm|em|ex|in|mm|pc|pt|px|rem|vh|vmax|vmin|vw)";
  const zero = "[+-]?(?:0*[.])?0+(?:[eE][+-]?[0-9]+)?";
  return new RegExp(number + unit + "|" + zero, "gi").source;
})();
var CSSLength = class _CSSLength {
  amount;
  unit;
  constructor(amount, unit) {
    this.amount = amount;
    this.unit = unit;
  }
  static parse(text) {
    const lengthRegex = new RegExp("^(?:" + CSS_LENGTH_REGEX + ")$", "i");
    const match = text.match(lengthRegex);
    if (!match) {
      return null;
    }
    if (match.length > 2 && match[2]) {
      return new _CSSLength(parseFloat(match[1]), match[2]);
    }
    return _CSSLength.zero();
  }
  static zero() {
    return new _CSSLength(0, "");
  }
  asCSSText() {
    return this.amount + this.unit;
  }
};
var CSSShadowEditorBase = Common4.ObjectWrapper.eventMixin(
  UI5.Widget.VBox
);
var CSSShadowEditor = class extends CSSShadowEditorBase {
  typeField;
  outsetButton;
  insetButton;
  xInput;
  yInput;
  xySlider;
  halfCanvasSize;
  innerCanvasSize;
  blurInput;
  blurSlider;
  spreadField;
  spreadInput;
  spreadSlider;
  model;
  canvasOrigin;
  changedElement;
  constructor() {
    super({ useShadowDom: true });
    this.registerRequiredCSS(cssShadowEditor_css_default);
    this.contentElement.tabIndex = 0;
    this.contentElement.setAttribute(
      "jslog",
      `${VisualLogging7.dialog("cssShadowEditor").parent("mapped").track({ keydown: "Enter|Escape" })}`
    );
    this.setDefaultFocusedElement(this.contentElement);
    this.typeField = this.contentElement.createChild("div", "shadow-editor-field shadow-editor-flex-field");
    this.typeField.createChild("label", "shadow-editor-label").textContent = i18nString3(UIStrings3.type);
    this.outsetButton = this.typeField.createChild("button", "shadow-editor-button-left");
    this.outsetButton.textContent = i18n5.i18n.lockedString("Outset");
    this.outsetButton.addEventListener("click", this.onButtonClick.bind(this), false);
    this.insetButton = this.typeField.createChild("button", "shadow-editor-button-right");
    this.insetButton.textContent = i18n5.i18n.lockedString("Inset");
    this.insetButton.addEventListener("click", this.onButtonClick.bind(this), false);
    const xField = this.contentElement.createChild("div", "shadow-editor-field");
    this.xInput = this.createTextInput(xField, i18nString3(UIStrings3.xOffset), "x-offset");
    const yField = this.contentElement.createChild("div", "shadow-editor-field");
    this.yInput = this.createTextInput(yField, i18nString3(UIStrings3.yOffset), "y-offset");
    this.xySlider = xField.createChild("canvas", "shadow-editor-2D-slider");
    this.xySlider.setAttribute("jslog", `${VisualLogging7.slider("xy").track({
      click: true,
      drag: true,
      keydown: "ArrowUp|ArrowDown|ArrowLeft|ArrowRight"
    })}`);
    this.xySlider.width = canvasSize;
    this.xySlider.height = canvasSize;
    this.xySlider.tabIndex = -1;
    this.halfCanvasSize = canvasSize / 2;
    this.innerCanvasSize = this.halfCanvasSize - sliderThumbRadius;
    UI5.UIUtils.installDragHandle(this.xySlider, this.dragStart.bind(this), this.dragMove.bind(this), null, "default");
    this.xySlider.addEventListener("keydown", this.onCanvasArrowKey.bind(this), false);
    this.xySlider.addEventListener("blur", this.onCanvasBlur.bind(this), false);
    const blurField = this.contentElement.createChild("div", "shadow-editor-field shadow-editor-flex-field shadow-editor-blur-field");
    this.blurInput = this.createTextInput(blurField, i18nString3(UIStrings3.blur), "blur");
    this.blurSlider = this.createSlider(blurField, "blur");
    this.spreadField = this.contentElement.createChild("div", "shadow-editor-field shadow-editor-flex-field");
    this.spreadInput = this.createTextInput(this.spreadField, i18nString3(UIStrings3.spread), "spread");
    this.spreadSlider = this.createSlider(this.spreadField, "spread");
  }
  createTextInput(field, propertyName, jslogContext) {
    const label = field.createChild("label", "shadow-editor-label");
    label.textContent = propertyName;
    label.setAttribute("for", propertyName);
    const textInput = UI5.UIUtils.createInput("shadow-editor-text-input", "text");
    field.appendChild(textInput);
    textInput.id = propertyName;
    textInput.addEventListener("keydown", this.handleValueModification.bind(this), false);
    textInput.addEventListener("wheel", this.handleValueModification.bind(this), false);
    textInput.addEventListener("input", this.onTextInput.bind(this), false);
    textInput.addEventListener("blur", this.onTextBlur.bind(this), false);
    textInput.setAttribute(
      "jslog",
      `${VisualLogging7.value().track({ change: true, keydown: "ArrowUp|ArrowDown" }).context(jslogContext)}`
    );
    return textInput;
  }
  createSlider(field, jslogContext) {
    const slider2 = UI5.UIUtils.createSlider(0, maxRange, -1);
    slider2.addEventListener("input", this.onSliderInput.bind(this), false);
    slider2.setAttribute("jslog", `${VisualLogging7.slider().track({ click: true, drag: true }).context(jslogContext)}`);
    field.appendChild(slider2);
    return slider2;
  }
  wasShown() {
    super.wasShown();
    this.updateUI();
  }
  setModel(model) {
    this.model = model;
    this.typeField.classList.toggle("hidden", !model.isBoxShadow());
    this.spreadField.classList.toggle("hidden", !model.isBoxShadow());
    this.updateUI();
  }
  updateUI() {
    this.updateButtons();
    this.xInput.value = this.model.offsetX().asCSSText();
    this.yInput.value = this.model.offsetY().asCSSText();
    this.blurInput.value = this.model.blurRadius().asCSSText();
    this.spreadInput.value = this.model.spreadRadius().asCSSText();
    this.blurSlider.value = this.model.blurRadius().amount.toString();
    this.spreadSlider.value = this.model.spreadRadius().amount.toString();
    this.updateCanvas(false);
  }
  updateButtons() {
    this.insetButton.classList.toggle("enabled", this.model.inset());
    this.outsetButton.classList.toggle("enabled", !this.model.inset());
  }
  updateCanvas(drawFocus) {
    const context = this.xySlider.getContext("2d");
    if (!context) {
      throw new Error("Unable to obtain canvas context");
    }
    context.clearRect(0, 0, this.xySlider.width, this.xySlider.height);
    context.save();
    context.setLineDash([1, 1]);
    context.strokeStyle = "rgba(210, 210, 210, 0.8)";
    context.beginPath();
    context.moveTo(this.halfCanvasSize, 0);
    context.lineTo(this.halfCanvasSize, canvasSize);
    context.moveTo(0, this.halfCanvasSize);
    context.lineTo(canvasSize, this.halfCanvasSize);
    context.stroke();
    context.restore();
    const thumbPoint = this.sliderThumbPosition();
    context.save();
    context.translate(this.halfCanvasSize, this.halfCanvasSize);
    context.lineWidth = 2;
    context.strokeStyle = "rgba(130, 130, 130, 0.75)";
    context.beginPath();
    context.moveTo(0, 0);
    context.lineTo(thumbPoint.x, thumbPoint.y);
    context.stroke();
    if (drawFocus) {
      context.beginPath();
      context.fillStyle = "rgba(66, 133, 244, 0.4)";
      context.arc(thumbPoint.x, thumbPoint.y, sliderThumbRadius + 2, 0, 2 * Math.PI);
      context.fill();
    }
    context.beginPath();
    context.fillStyle = "#4285F4";
    context.arc(thumbPoint.x, thumbPoint.y, sliderThumbRadius, 0, 2 * Math.PI);
    context.fill();
    context.restore();
  }
  onButtonClick(event) {
    const insetClicked = event.currentTarget === this.insetButton;
    if (insetClicked && this.model.inset() || !insetClicked && !this.model.inset()) {
      return;
    }
    this.model.setInset(insetClicked);
    this.updateButtons();
    this.dispatchEventToListeners("ShadowChanged" /* SHADOW_CHANGED */, this.model);
  }
  handleValueModification(event) {
    const target = event.currentTarget;
    const modifiedValue = UI5.UIUtils.createReplacementString(target.value, event, customNumberHandler);
    if (!modifiedValue) {
      return;
    }
    const length = CSSLength.parse(modifiedValue);
    if (!length) {
      return;
    }
    if (event.currentTarget === this.blurInput && length.amount < 0) {
      length.amount = 0;
    }
    target.value = length.asCSSText();
    target.selectionStart = 0;
    target.selectionEnd = target.value.length;
    this.onTextInput(event);
    event.consume(true);
    function customNumberHandler(prefix, number, suffix) {
      if (!suffix.length) {
        suffix = defaultUnit;
      }
      return prefix + number + suffix;
    }
  }
  onTextInput(event) {
    const currentTarget = event.currentTarget;
    this.changedElement = currentTarget;
    this.changedElement.classList.remove("invalid");
    const length = CSSLength.parse(currentTarget.value);
    if (!length || currentTarget === this.blurInput && length.amount < 0) {
      return;
    }
    if (currentTarget === this.xInput) {
      this.model.setOffsetX(length);
      this.updateCanvas(false);
    } else if (currentTarget === this.yInput) {
      this.model.setOffsetY(length);
      this.updateCanvas(false);
    } else if (currentTarget === this.blurInput) {
      this.model.setBlurRadius(length);
      this.blurSlider.value = length.amount.toString();
    } else if (currentTarget === this.spreadInput) {
      this.model.setSpreadRadius(length);
      this.spreadSlider.value = length.amount.toString();
    }
    this.dispatchEventToListeners("ShadowChanged" /* SHADOW_CHANGED */, this.model);
  }
  onTextBlur() {
    if (!this.changedElement) {
      return;
    }
    let length = !this.changedElement.value.trim() ? CSSLength.zero() : CSSLength.parse(this.changedElement.value);
    if (!length) {
      length = CSSLength.parse(this.changedElement.value + defaultUnit);
    }
    if (!length) {
      this.changedElement.classList.add("invalid");
      this.changedElement = null;
      return;
    }
    if (this.changedElement === this.xInput) {
      this.model.setOffsetX(length);
      this.xInput.value = length.asCSSText();
      this.updateCanvas(false);
    } else if (this.changedElement === this.yInput) {
      this.model.setOffsetY(length);
      this.yInput.value = length.asCSSText();
      this.updateCanvas(false);
    } else if (this.changedElement === this.blurInput) {
      if (length.amount < 0) {
        length = CSSLength.zero();
      }
      this.model.setBlurRadius(length);
      this.blurInput.value = length.asCSSText();
      this.blurSlider.value = length.amount.toString();
    } else if (this.changedElement === this.spreadInput) {
      this.model.setSpreadRadius(length);
      this.spreadInput.value = length.asCSSText();
      this.spreadSlider.value = length.amount.toString();
    }
    this.changedElement = null;
    this.dispatchEventToListeners("ShadowChanged" /* SHADOW_CHANGED */, this.model);
  }
  onSliderInput(event) {
    if (event.currentTarget === this.blurSlider) {
      this.model.setBlurRadius(
        new CSSLength(Number(this.blurSlider.value), this.model.blurRadius().unit || defaultUnit)
      );
      this.blurInput.value = this.model.blurRadius().asCSSText();
      this.blurInput.classList.remove("invalid");
    } else if (event.currentTarget === this.spreadSlider) {
      this.model.setSpreadRadius(
        new CSSLength(Number(this.spreadSlider.value), this.model.spreadRadius().unit || defaultUnit)
      );
      this.spreadInput.value = this.model.spreadRadius().asCSSText();
      this.spreadInput.classList.remove("invalid");
    }
    this.dispatchEventToListeners("ShadowChanged" /* SHADOW_CHANGED */, this.model);
  }
  dragStart(event) {
    this.xySlider.focus();
    this.updateCanvas(true);
    this.canvasOrigin = new Geometry5.Point(
      this.xySlider.getBoundingClientRect().left + this.halfCanvasSize,
      this.xySlider.getBoundingClientRect().top + this.halfCanvasSize
    );
    const clickedPoint = new Geometry5.Point(event.x - this.canvasOrigin.x, event.y - this.canvasOrigin.y);
    const thumbPoint = this.sliderThumbPosition();
    if (clickedPoint.distanceTo(thumbPoint) >= sliderThumbRadius) {
      this.dragMove(event);
    }
    return true;
  }
  dragMove(event) {
    let point = new Geometry5.Point(event.x - this.canvasOrigin.x, event.y - this.canvasOrigin.y);
    if (event.shiftKey) {
      point = this.snapToClosestDirection(point);
    }
    const constrainedPoint = this.constrainPoint(point, this.innerCanvasSize);
    const newX = Math.round(constrainedPoint.x / this.innerCanvasSize * maxRange);
    const newY = Math.round(constrainedPoint.y / this.innerCanvasSize * maxRange);
    if (event.shiftKey) {
      this.model.setOffsetX(new CSSLength(newX, this.model.offsetX().unit || defaultUnit));
      this.model.setOffsetY(new CSSLength(newY, this.model.offsetY().unit || defaultUnit));
    } else {
      if (!event.altKey) {
        this.model.setOffsetX(new CSSLength(newX, this.model.offsetX().unit || defaultUnit));
      }
      if (!UI5.KeyboardShortcut.KeyboardShortcut.eventHasCtrlEquivalentKey(event)) {
        this.model.setOffsetY(new CSSLength(newY, this.model.offsetY().unit || defaultUnit));
      }
    }
    this.xInput.value = this.model.offsetX().asCSSText();
    this.yInput.value = this.model.offsetY().asCSSText();
    this.xInput.classList.remove("invalid");
    this.yInput.classList.remove("invalid");
    this.updateCanvas(true);
    this.dispatchEventToListeners("ShadowChanged" /* SHADOW_CHANGED */, this.model);
  }
  onCanvasBlur() {
    this.updateCanvas(false);
  }
  onCanvasArrowKey(event) {
    const keyboardEvent = event;
    let shiftX = 0;
    let shiftY = 0;
    if (keyboardEvent.key === "ArrowRight") {
      shiftX = 1;
    } else if (keyboardEvent.key === "ArrowLeft") {
      shiftX = -1;
    } else if (keyboardEvent.key === "ArrowUp") {
      shiftY = -1;
    } else if (keyboardEvent.key === "ArrowDown") {
      shiftY = 1;
    }
    if (!shiftX && !shiftY) {
      return;
    }
    event.consume(true);
    if (shiftX) {
      const offsetX = this.model.offsetX();
      const newAmount = Platform5.NumberUtilities.clamp(offsetX.amount + shiftX, -maxRange, maxRange);
      if (newAmount === offsetX.amount) {
        return;
      }
      this.model.setOffsetX(new CSSLength(newAmount, offsetX.unit || defaultUnit));
      this.xInput.value = this.model.offsetX().asCSSText();
      this.xInput.classList.remove("invalid");
    }
    if (shiftY) {
      const offsetY = this.model.offsetY();
      const newAmount = Platform5.NumberUtilities.clamp(offsetY.amount + shiftY, -maxRange, maxRange);
      if (newAmount === offsetY.amount) {
        return;
      }
      this.model.setOffsetY(new CSSLength(newAmount, offsetY.unit || defaultUnit));
      this.yInput.value = this.model.offsetY().asCSSText();
      this.yInput.classList.remove("invalid");
    }
    this.updateCanvas(true);
    this.dispatchEventToListeners("ShadowChanged" /* SHADOW_CHANGED */, this.model);
  }
  constrainPoint(point, max) {
    if (Math.abs(point.x) <= max && Math.abs(point.y) <= max) {
      return new Geometry5.Point(point.x, point.y);
    }
    return point.scale(max / Math.max(Math.abs(point.x), Math.abs(point.y)));
  }
  snapToClosestDirection(point) {
    let minDistance = Number.MAX_VALUE;
    let closestPoint = point;
    const directions = [
      new Geometry5.Point(0, -1),
      new Geometry5.Point(1, -1),
      new Geometry5.Point(1, 0),
      new Geometry5.Point(1, 1)
      // Southeast
    ];
    for (const direction of directions) {
      const projection = point.projectOn(direction);
      const distance = point.distanceTo(projection);
      if (distance < minDistance) {
        minDistance = distance;
        closestPoint = projection;
      }
    }
    return closestPoint;
  }
  sliderThumbPosition() {
    const x = this.model.offsetX().amount / maxRange * this.innerCanvasSize;
    const y = this.model.offsetY().amount / maxRange * this.innerCanvasSize;
    return this.constrainPoint(new Geometry5.Point(x, y), this.innerCanvasSize);
  }
};
var Events = /* @__PURE__ */ ((Events4) => {
  Events4["SHADOW_CHANGED"] = "ShadowChanged";
  return Events4;
})(Events || {});

// ../../front_end/ui/legacy/components/inline_editor/LinkSwatch.ts
var LinkSwatch_exports = {};
__export(LinkSwatch_exports, {
  LinkSwatch: () => LinkSwatch
});
import * as Platform6 from "../../../../core/platform/platform.js";
import * as Lit6 from "../../../lit/lit.js";
import * as VisualLogging8 from "../../../visual_logging/visual_logging.js";

// gen/front_end/ui/legacy/components/inline_editor/linkSwatch.css.js
var linkSwatch_css_default = `/*
 * Copyright 2021 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  .link-swatch-link {
    display: inline;
  }

  .link-swatch-link:not(.undefined) {
    cursor: pointer;
    text-underline-offset: var(--sys-size-2);
    color: var(--text-link);
  }

  .link-swatch-link:hover:not(.undefined) {
    text-decoration: underline;
  }

  .link-swatch-link:focus:not(:focus-visible) {
    outline: none;
  }

  .link-swatch-link.undefined {
    opacity: 100%;
    color: var(--text-disabled);
  }
}

/*# sourceURL=${import.meta.resolve("./linkSwatch.css")} */`;

// ../../front_end/ui/legacy/components/inline_editor/LinkSwatch.ts
var { render: render6, html: html6, nothing, Directives: { ref: ref2, ifDefined, classMap: classMap2 } } = Lit6;
var LinkSwatch = class extends HTMLElement {
  onLinkActivate = () => void 0;
  #linkElement;
  connectedCallback() {
  }
  set data(data) {
    this.onLinkActivate = (linkText, event) => {
      if (event instanceof MouseEvent && event.button !== 0) {
        return;
      }
      if (event instanceof KeyboardEvent && event.key !== Platform6.KeyboardUtilities.ENTER_KEY && event.key !== " ") {
        return;
      }
      data.onLinkActivate(linkText);
      event.consume(true);
    };
    this.#render(data);
  }
  get linkElement() {
    return this.#linkElement;
  }
  #render(data) {
    const { isDefined, text, jslogContext, tooltip } = data;
    const classes = classMap2({
      "link-style": true,
      "text-button": true,
      "link-swatch-link": true,
      undefined: !isDefined
    });
    const onActivate = isDefined ? this.onLinkActivate.bind(this, text.trim()) : null;
    const title = tooltip && "title" in tooltip && tooltip.title || void 0;
    const tooltipId = tooltip && "tooltipId" in tooltip && tooltip.tooltipId || void 0;
    render6(html6`
        <style>${linkSwatch_css_default}</style>
        <button .disabled=${!isDefined} class=${classes} type="button" title=${ifDefined(title)}
                aria-details=${ifDefined(tooltipId)} @click=${onActivate} @keydown=${onActivate}
                role="link"
                jslog=${jslogContext ? VisualLogging8.link().track({ click: true }).context(jslogContext) : nothing}
                tabindex=${ifDefined(isDefined ? -1 : void 0)}
                ${ref2((e) => {
      this.#linkElement = e;
    })}>
           ${text}
        </button>`, this);
  }
};
customElements.define("devtools-link-swatch", LinkSwatch);

// ../../front_end/ui/legacy/components/inline_editor/PositionAreaEditor.ts
var PositionAreaEditor_exports = {};
__export(PositionAreaEditor_exports, {
  Axis: () => Axis,
  DEFAULT_VIEW: () => DEFAULT_VIEW,
  Events: () => Events2,
  Keyword: () => Keyword,
  Mode: () => Mode,
  PositionAreaEditor: () => PositionAreaEditor,
  parsePositionArea: () => parsePositionArea,
  stringifyPositionArea: () => stringifyPositionArea
});
import "../../../kit/kit.js";
import * as Common5 from "../../../../core/common/common.js";
import * as i18n7 from "../../../../core/i18n/i18n.js";
import * as Lit7 from "../../../lit/lit.js";
import * as VisualLogging9 from "../../../visual_logging/visual_logging.js";
import * as UI6 from "../../legacy.js";

// gen/front_end/ui/legacy/components/inline_editor/positionAreaEditor.css.js
var positionAreaEditor_css_default = `/*
 * Copyright 2026 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  :scope {
    padding: var(--sys-size-7);
    width: min-content;
  }

  .property {
    display: flex;
    gap: var(--sys-size-2);
    line-height: var(--sys-typescale-body4-line-height);
    height: var(--sys-size-13);
    padding-bottom: var(--sys-size-3);
    overflow-wrap: break-word;
    flex-shrink: 0;
  }

  .property-name,
  .property-keyword {
    white-space: nowrap;
  }

  .property-name {
    flex-shrink: 0;
    color: var(--sys-color-token-property-special);
  }

  .property-value {
    color: var(--sys-color-on-surface);

    &.not-authored {
      color: var(--sys-color-state-disabled);
    }
  }

  .position-area-builder {
    --x-start: attr(data-x-start type(<number>));
    --x-end: attr(data-x-end type(<number>));
    --y-start: attr(data-y-start type(<number>));
    --y-end: attr(data-y-end type(<number>));
    --box-size: var(--sys-size-12);

    position: relative;
    display: grid;
    grid-template-columns: repeat(3, var(--box-size));
    grid-template-rows: repeat(3, var(--box-size));
    gap: var(--sys-size-3);
    margin: var(--sys-size-6) auto var(--sys-size-9);
    touch-action: none;
    user-select: none;
    flex-shrink: 0;

    div {
      background-color: if(
        style(
          (--x-start <= attr(data-x type(<number>))) and
          (--x-end >= attr(data-x type(<number>))) and
          (--y-start <= attr(data-y type(<number>))) and
          (--y-end >= attr(data-y type(<number>)))
        ): var(--sys-color-tonal-container);
        else: transparent
      );
      min-width: var(--box-size);
      min-height: var(--box-size);
      outline: var(--sys-size-1) solid var(--sys-color-neutral-outline);

      &:focus-visible {
        outline: var(--sys-size-1) solid var(--sys-color-state-focus-ring);
        outline-offset: calc(-1 * var(--sys-size-1));
        z-index: 2;
      }
    }

    &::after {
      content: '';
      position: absolute;
      inset: calc(-1 * var(--sys-size-2));
      grid-column: calc(var(--x-start) + 1) / calc(var(--x-end) + 2);
      grid-row: calc(var(--y-start) + 1) / calc(var(--y-end) + 2);
      border: var(--sys-size-2) solid var(--sys-color-primary);
      pointer-events: none;
      z-index: 1;
    }
  }

  .position-area-controls {
    display: flex;
    flex-direction: column;
    gap: var(--sys-size-5);
    flex-shrink: 0;
  }

  .axis-section {
    display: flex;
    flex-direction: column;
    gap: var(--sys-size-1);
  }

  .axis-header {
    display: flex;
    justify-content: space-between;
    align-items: center;

    & .property {
      height: auto;
      padding-bottom: 0;
    }
  }

  .self-checkbox-label {
    padding-inline-end: var(--sys-size-2);
  }

  .axis-title {
    font-size: var(--sys-typescale-body4-size);
    font-weight: 500;
    color: var(--sys-color-on-surface-subtle);
  }

  .chip-radio-group {
    display: inline-flex;
    gap: var(--sys-size-3);
    border: none;
    padding: 0;
    margin: 0;

    & > input[type='radio'] {
      position: absolute;
      opacity: 0%;
      width: 0;
      height: 0;
      pointer-events: none;
    }

    & > label {
      box-sizing: border-box;
      display: inline-block;
      padding: var(--sys-size-3) var(--sys-size-4);
      border-radius: var(--sys-shape-corner-extra-small);
      outline: var(--sys-size-1) solid var(--sys-color-neutral-outline);
      outline-offset: calc(-1 * var(--sys-size-1));
      background: transparent;
      color: var(--sys-color-on-surface);
      font-size: var(--sys-typescale-body5-size);
      font-weight: 500;
      cursor: pointer;
      user-select: none;

      &:hover {
        background-color: var(--sys-color-state-hover-on-subtle);
      }
    }

    & > input[type='radio']:checked + label {
      background-color: var(--sys-color-tonal-container);
      color: var(--sys-color-on-tonal-container);
      outline: none;
    }

    & > input[type='radio']:focus-visible + label {
      outline: var(--sys-size-2) solid var(--sys-color-state-focus-ring);
    }
  }

  & .alignment-buttons {
    display: flex;
    flex-direction: row;

    & > :first-child {
      border-radius: var(--sys-shape-corner-extra-small) 0 0 var(--sys-shape-corner-extra-small);
    }

    & > :last-child {
      border-radius: 0 var(--sys-shape-corner-extra-small) var(--sys-shape-corner-extra-small) 0;
    }

    &.justify-self devtools-icon {
      transform: rotate(-90deg);
    }
  }

  & .alignment-button {
    border: var(--sys-size-1) solid var(--sys-color-neutral-outline);
    background-color: var(--sys-color-cdt-base-container);
    width: var(--sys-size-11);
    height: var(--sys-size-11);
    min-width: var(--sys-size-11);
    min-height: var(--sys-size-11);
    padding: 0;
    margin: 0;
    display: flex;
    justify-content: center;
    align-items: center;
    cursor: pointer;

    &:focus-visible {
      outline: var(--sys-size-2) solid var(--sys-color-state-focus-ring);
    }

    & devtools-icon {
      color: var(--icon-default);
    }

    &:hover devtools-icon {
      color: var(--icon-default-hover);
    }

    &.selected {
      background-color: var(--sys-color-tonal-container);

      & devtools-icon {
        color: var(--icon-toggled);
      }
    }
  }
}

/*# sourceURL=${import.meta.resolve("./positionAreaEditor.css")} */`;

// ../../front_end/ui/legacy/components/inline_editor/PositionAreaEditor.ts
var UIStrings4 = {
  /**
   * @description Accessible description for the position-area grid editor explaining keyboard navigation and range selection.
   */
  positionAreaGridDescription: "Use arrow keys to navigate, Space or Enter to select, and Shift + arrow keys to select a range",
  /**
   * @description Accessible label for the position-area grid editor.
   */
  positionAreaGrid: "position-area grid",
  /**
   * @description Title for the mode section and accessible label for the mode radio button group in the position-area editor.
   */
  mode: "Mode",
  /**
   * @description Label for physical mode radio button in the position-area editor.
   */
  physical: "Physical",
  /**
   * @description Label for coordinate mode radio button in the position-area editor.
   */
  coordinate: "Coordinate",
  /**
   * @description Label for logical mode radio button in the position-area editor.
   */
  logical: "Logical",
  /**
   * @description Label for auto mode radio button in the position-area editor.
   */
  auto: "Auto",
  /**
   * @description Title of the button that selects an alignment property value in the position-area editor.
   * @example {align-self} propertyName
   * @example {center} propertyValue
   */
  selectButton: "Add {propertyName}: {propertyValue}",
  /**
   * @description Title of the button that deselects an alignment property value in the position-area editor.
   * @example {align-self} propertyName
   * @example {center} propertyValue
   */
  deselectButton: "Remove {propertyName}: {propertyValue}"
};
var str_4 = i18n7.i18n.registerUIStrings("ui/legacy/components/inline_editor/PositionAreaEditor.ts", UIStrings4);
var i18nString4 = i18n7.i18n.getLocalizedString.bind(void 0, str_4);
var { Directives: Directives5, html: html7, nothing: nothing2, render: render7 } = Lit7;
var { repeat } = Directives5;
var Mode = /* @__PURE__ */ ((Mode2) => {
  Mode2["PHYSICAL"] = "physical";
  Mode2["COORDINATE"] = "coordinate";
  Mode2["LOGICAL"] = "logical";
  Mode2["AUTO"] = "auto";
  return Mode2;
})(Mode || {});
var Axis = /* @__PURE__ */ ((Axis2) => {
  Axis2["BLOCK"] = "block";
  Axis2["INLINE"] = "inline";
  return Axis2;
})(Axis || {});
var Keyword = /* @__PURE__ */ ((Keyword2) => {
  Keyword2["TOP"] = "top";
  Keyword2["BOTTOM"] = "bottom";
  Keyword2["LEFT"] = "left";
  Keyword2["RIGHT"] = "right";
  Keyword2["SPAN_TOP"] = "span-top";
  Keyword2["SPAN_BOTTOM"] = "span-bottom";
  Keyword2["SPAN_LEFT"] = "span-left";
  Keyword2["SPAN_RIGHT"] = "span-right";
  Keyword2["Y_START"] = "y-start";
  Keyword2["Y_END"] = "y-end";
  Keyword2["X_START"] = "x-start";
  Keyword2["X_END"] = "x-end";
  Keyword2["SPAN_Y_START"] = "span-y-start";
  Keyword2["SPAN_Y_END"] = "span-y-end";
  Keyword2["SPAN_X_START"] = "span-x-start";
  Keyword2["SPAN_X_END"] = "span-x-end";
  Keyword2["BLOCK_START"] = "block-start";
  Keyword2["BLOCK_END"] = "block-end";
  Keyword2["INLINE_START"] = "inline-start";
  Keyword2["INLINE_END"] = "inline-end";
  Keyword2["SPAN_BLOCK_START"] = "span-block-start";
  Keyword2["SPAN_BLOCK_END"] = "span-block-end";
  Keyword2["SPAN_INLINE_START"] = "span-inline-start";
  Keyword2["SPAN_INLINE_END"] = "span-inline-end";
  Keyword2["SELF_BLOCK_START"] = "self-block-start";
  Keyword2["SELF_BLOCK_END"] = "self-block-end";
  Keyword2["SELF_INLINE_START"] = "self-inline-start";
  Keyword2["SELF_INLINE_END"] = "self-inline-end";
  Keyword2["SPAN_SELF_BLOCK_START"] = "span-self-block-start";
  Keyword2["SPAN_SELF_BLOCK_END"] = "span-self-block-end";
  Keyword2["SPAN_SELF_INLINE_START"] = "span-self-inline-start";
  Keyword2["SPAN_SELF_INLINE_END"] = "span-self-inline-end";
  Keyword2["Y_SELF_START"] = "self-y-start";
  Keyword2["Y_SELF_END"] = "self-y-end";
  Keyword2["X_SELF_START"] = "self-x-start";
  Keyword2["X_SELF_END"] = "self-x-end";
  Keyword2["SPAN_Y_SELF_START"] = "span-self-y-start";
  Keyword2["SPAN_Y_SELF_END"] = "span-self-y-end";
  Keyword2["SPAN_X_SELF_START"] = "span-self-x-start";
  Keyword2["SPAN_X_SELF_END"] = "span-self-x-end";
  Keyword2["CENTER"] = "center";
  Keyword2["SPAN_ALL"] = "span-all";
  Keyword2["START"] = "start";
  Keyword2["END"] = "end";
  Keyword2["SPAN_START"] = "span-start";
  Keyword2["SPAN_END"] = "span-end";
  Keyword2["SELF_START"] = "self-start";
  Keyword2["SELF_END"] = "self-end";
  Keyword2["SPAN_SELF_START"] = "span-self-start";
  Keyword2["SPAN_SELF_END"] = "span-self-end";
  return Keyword2;
})(Keyword || {});
var KEYWORD_DEFS = {
  // Physical block
  ["top" /* TOP */]: { axis: "block" /* BLOCK */, start: 0, end: 0, mode: "physical" /* PHYSICAL */, self: false },
  ["bottom" /* BOTTOM */]: { axis: "block" /* BLOCK */, start: 2, end: 2, mode: "physical" /* PHYSICAL */, self: false },
  ["span-top" /* SPAN_TOP */]: { axis: "block" /* BLOCK */, start: 0, end: 1, mode: "physical" /* PHYSICAL */, self: false },
  ["span-bottom" /* SPAN_BOTTOM */]: { axis: "block" /* BLOCK */, start: 1, end: 2, mode: "physical" /* PHYSICAL */, self: false },
  // Physical inline
  ["left" /* LEFT */]: { axis: "inline" /* INLINE */, start: 0, end: 0, mode: "physical" /* PHYSICAL */, self: false },
  ["right" /* RIGHT */]: { axis: "inline" /* INLINE */, start: 2, end: 2, mode: "physical" /* PHYSICAL */, self: false },
  ["span-left" /* SPAN_LEFT */]: { axis: "inline" /* INLINE */, start: 0, end: 1, mode: "physical" /* PHYSICAL */, self: false },
  ["span-right" /* SPAN_RIGHT */]: { axis: "inline" /* INLINE */, start: 1, end: 2, mode: "physical" /* PHYSICAL */, self: false },
  // Coordinate block
  ["y-start" /* Y_START */]: { axis: "block" /* BLOCK */, start: 0, end: 0, mode: "coordinate" /* COORDINATE */, self: false },
  ["y-end" /* Y_END */]: { axis: "block" /* BLOCK */, start: 2, end: 2, mode: "coordinate" /* COORDINATE */, self: false },
  ["span-y-start" /* SPAN_Y_START */]: { axis: "block" /* BLOCK */, start: 0, end: 1, mode: "coordinate" /* COORDINATE */, self: false },
  ["span-y-end" /* SPAN_Y_END */]: { axis: "block" /* BLOCK */, start: 1, end: 2, mode: "coordinate" /* COORDINATE */, self: false },
  ["self-y-start" /* Y_SELF_START */]: { axis: "block" /* BLOCK */, start: 0, end: 0, mode: "coordinate" /* COORDINATE */, self: true },
  ["self-y-end" /* Y_SELF_END */]: { axis: "block" /* BLOCK */, start: 2, end: 2, mode: "coordinate" /* COORDINATE */, self: true },
  ["span-self-y-start" /* SPAN_Y_SELF_START */]: { axis: "block" /* BLOCK */, start: 0, end: 1, mode: "coordinate" /* COORDINATE */, self: true },
  ["span-self-y-end" /* SPAN_Y_SELF_END */]: { axis: "block" /* BLOCK */, start: 1, end: 2, mode: "coordinate" /* COORDINATE */, self: true },
  // Coordinate inline
  ["x-start" /* X_START */]: { axis: "inline" /* INLINE */, start: 0, end: 0, mode: "coordinate" /* COORDINATE */, self: false },
  ["x-end" /* X_END */]: { axis: "inline" /* INLINE */, start: 2, end: 2, mode: "coordinate" /* COORDINATE */, self: false },
  ["span-x-start" /* SPAN_X_START */]: { axis: "inline" /* INLINE */, start: 0, end: 1, mode: "coordinate" /* COORDINATE */, self: false },
  ["span-x-end" /* SPAN_X_END */]: { axis: "inline" /* INLINE */, start: 1, end: 2, mode: "coordinate" /* COORDINATE */, self: false },
  ["self-x-start" /* X_SELF_START */]: { axis: "inline" /* INLINE */, start: 0, end: 0, mode: "coordinate" /* COORDINATE */, self: true },
  ["self-x-end" /* X_SELF_END */]: { axis: "inline" /* INLINE */, start: 2, end: 2, mode: "coordinate" /* COORDINATE */, self: true },
  ["span-self-x-start" /* SPAN_X_SELF_START */]: { axis: "inline" /* INLINE */, start: 0, end: 1, mode: "coordinate" /* COORDINATE */, self: true },
  ["span-self-x-end" /* SPAN_X_SELF_END */]: { axis: "inline" /* INLINE */, start: 1, end: 2, mode: "coordinate" /* COORDINATE */, self: true },
  // Logical block
  ["block-start" /* BLOCK_START */]: { axis: "block" /* BLOCK */, start: 0, end: 0, mode: "logical" /* LOGICAL */, self: false },
  ["block-end" /* BLOCK_END */]: { axis: "block" /* BLOCK */, start: 2, end: 2, mode: "logical" /* LOGICAL */, self: false },
  ["span-block-start" /* SPAN_BLOCK_START */]: { axis: "block" /* BLOCK */, start: 0, end: 1, mode: "logical" /* LOGICAL */, self: false },
  ["span-block-end" /* SPAN_BLOCK_END */]: { axis: "block" /* BLOCK */, start: 1, end: 2, mode: "logical" /* LOGICAL */, self: false },
  ["self-block-start" /* SELF_BLOCK_START */]: { axis: "block" /* BLOCK */, start: 0, end: 0, mode: "logical" /* LOGICAL */, self: true },
  ["self-block-end" /* SELF_BLOCK_END */]: { axis: "block" /* BLOCK */, start: 2, end: 2, mode: "logical" /* LOGICAL */, self: true },
  ["span-self-block-start" /* SPAN_SELF_BLOCK_START */]: { axis: "block" /* BLOCK */, start: 0, end: 1, mode: "logical" /* LOGICAL */, self: true },
  ["span-self-block-end" /* SPAN_SELF_BLOCK_END */]: { axis: "block" /* BLOCK */, start: 1, end: 2, mode: "logical" /* LOGICAL */, self: true },
  // Logical inline
  ["inline-start" /* INLINE_START */]: { axis: "inline" /* INLINE */, start: 0, end: 0, mode: "logical" /* LOGICAL */, self: false },
  ["inline-end" /* INLINE_END */]: { axis: "inline" /* INLINE */, start: 2, end: 2, mode: "logical" /* LOGICAL */, self: false },
  ["span-inline-start" /* SPAN_INLINE_START */]: { axis: "inline" /* INLINE */, start: 0, end: 1, mode: "logical" /* LOGICAL */, self: false },
  ["span-inline-end" /* SPAN_INLINE_END */]: { axis: "inline" /* INLINE */, start: 1, end: 2, mode: "logical" /* LOGICAL */, self: false },
  ["self-inline-start" /* SELF_INLINE_START */]: { axis: "inline" /* INLINE */, start: 0, end: 0, mode: "logical" /* LOGICAL */, self: true },
  ["self-inline-end" /* SELF_INLINE_END */]: { axis: "inline" /* INLINE */, start: 2, end: 2, mode: "logical" /* LOGICAL */, self: true },
  ["span-self-inline-start" /* SPAN_SELF_INLINE_START */]: { axis: "inline" /* INLINE */, start: 0, end: 1, mode: "logical" /* LOGICAL */, self: true },
  ["span-self-inline-end" /* SPAN_SELF_INLINE_END */]: { axis: "inline" /* INLINE */, start: 1, end: 2, mode: "logical" /* LOGICAL */, self: true },
  // Auto / Ambiguous
  ["center" /* CENTER */]: { start: 1, end: 1, mode: "auto" /* AUTO */, self: false },
  ["span-all" /* SPAN_ALL */]: { start: 0, end: 2, mode: "auto" /* AUTO */, self: false },
  ["start" /* START */]: { start: 0, end: 0, mode: "auto" /* AUTO */, self: false },
  ["end" /* END */]: { start: 2, end: 2, mode: "auto" /* AUTO */, self: false },
  ["span-start" /* SPAN_START */]: { start: 0, end: 1, mode: "auto" /* AUTO */, self: false },
  ["span-end" /* SPAN_END */]: { start: 1, end: 2, mode: "auto" /* AUTO */, self: false },
  ["self-start" /* SELF_START */]: { start: 0, end: 0, mode: "auto" /* AUTO */, self: true },
  ["self-end" /* SELF_END */]: { start: 2, end: 2, mode: "auto" /* AUTO */, self: true },
  ["span-self-start" /* SPAN_SELF_START */]: { start: 0, end: 1, mode: "auto" /* AUTO */, self: true },
  ["span-self-end" /* SPAN_SELF_END */]: { start: 1, end: 2, mode: "auto" /* AUTO */, self: true }
};
var KEYWORD_MAP = new Map(Object.entries(KEYWORD_DEFS));
function isGeneric(axis) {
  return axis.start === 0 && axis.end === 2 || axis.start === 1 && axis.end === 1;
}
function parsePositionArea(text) {
  const tokens = text.trim().split(/\s+/).filter((t) => t.length > 0);
  if (tokens.length === 0 || tokens.length > 2) {
    return null;
  }
  const first = KEYWORD_MAP.get(tokens[0]);
  if (!first) {
    return null;
  }
  const second = KEYWORD_MAP.get(tokens[1] ?? (first.axis ? "span-all" /* SPAN_ALL */ : tokens[0]));
  if (!second) {
    return null;
  }
  if (first.axis && second.axis && first.axis === second.axis) {
    return null;
  }
  const primaryAxis = first.axis ?? (second.axis === "block" /* BLOCK */ ? "inline" /* INLINE */ : "block" /* BLOCK */);
  const firstMode = isGeneric(first) && !isGeneric(second) ? second.mode : first.mode;
  const secondMode = isGeneric(second) && !isGeneric(first) ? first.mode : second.mode;
  return {
    first: { start: first.start, end: first.end, mode: firstMode, self: first.self },
    second: { start: second.start, end: second.end, mode: secondMode, self: second.self },
    primaryAxis
  };
}
function axisToKeyword(axis, axisType) {
  if (axis.start === 0 && axis.end === 2) {
    return "span-all" /* SPAN_ALL */;
  }
  if (axis.start === 1 && axis.end === 1) {
    return "center" /* CENTER */;
  }
  for (const [kw, def] of KEYWORD_MAP) {
    if (def.start === axis.start && def.end === axis.end && def.mode === axis.mode && def.self === axis.self && (def.axis === void 0 || def.axis === axisType)) {
      return kw;
    }
  }
  return null;
}
function stringifyPositionArea(area) {
  const firstAxis = area.primaryAxis;
  const secondAxis = area.primaryAxis === "inline" /* INLINE */ ? "block" /* BLOCK */ : "inline" /* INLINE */;
  const firstKw = axisToKeyword(area.first, firstAxis);
  const secondKw = axisToKeyword(area.second, secondAxis);
  if (!firstKw || !secondKw) {
    return "";
  }
  const firstDef = KEYWORD_MAP.get(firstKw);
  if (!firstDef?.axis && firstKw === secondKw) {
    return firstKw;
  }
  if (firstDef?.axis && secondKw === "span-all" /* SPAN_ALL */) {
    return firstKw;
  }
  return `${firstKw} ${secondKw}`;
}
var ALIGNMENT_VALUES = [
  { value: "center", iconName: "align-self-center" },
  { value: "start", iconName: "align-self-start" },
  { value: "end", iconName: "align-self-end" },
  { value: "stretch", iconName: "align-self-stretch" },
  { value: "anchor-center", iconName: "center-focus-weak" }
];
var DEFAULT_VIEW = (input, output, target) => {
  const container = {
    attributes: {
      tabindex: "0",
      jslog: `${VisualLogging9.dialog("position-area-editor").parent("mapped").track({ keydown: "Enter|Escape" })}`
    }
  };
  if (!input.area) {
    render7(nothing2, target, { container });
    return;
  }
  const x = input.area.primaryAxis === "inline" /* INLINE */ ? input.area.first : input.area.second;
  const y = input.area.primaryAxis === "block" /* BLOCK */ ? input.area.first : input.area.second;
  const grid = [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]];
  const activeCell = target.querySelector(".position-area-builder > div:focus");
  const focusedX = activeCell ? Number(activeCell.dataset.x) : x.start;
  const focusedY = activeCell ? Number(activeCell.dataset.y) : y.start;
  function getCellCoords(e, container2) {
    const root = container2.getRootNode();
    const el = root.elementFromPoint(e.clientX, e.clientY);
    const cell = el?.closest(".position-area-builder > div");
    if (!cell || !container2.contains(cell)) {
      return null;
    }
    const cellX = Number(cell.dataset.x);
    const cellY = Number(cell.dataset.y);
    return [cellX, cellY];
  }
  function focusCell(cell, container2) {
    for (const c of container2.querySelectorAll("[data-x]")) {
      c.tabIndex = c === cell ? 0 : -1;
    }
    cell.focus();
  }
  function onPointerDown(e) {
    const container2 = e.currentTarget;
    const targetCell = e.target.closest("[data-x]");
    if (!targetCell) {
      return;
    }
    const startX = Number(targetCell.dataset.x);
    const startY = Number(targetCell.dataset.y);
    focusCell(targetCell, container2);
    container2.setPointerCapture(e.pointerId);
    input.onSelectStart(startX, startY);
  }
  function onPointerMove(e) {
    const container2 = e.currentTarget;
    if (!container2.hasPointerCapture(e.pointerId)) {
      return;
    }
    const cell = getCellCoords(e, container2);
    if (cell) {
      const targetCell = container2.querySelector(`[data-x="${cell[0]}"][data-y="${cell[1]}"]`);
      if (targetCell && targetCell !== document.activeElement) {
        focusCell(targetCell, container2);
      }
      input.onSelect(...cell);
    }
  }
  function onPointerUp(e) {
    const container2 = e.currentTarget;
    if (!container2.hasPointerCapture(e.pointerId)) {
      return;
    }
    container2.releasePointerCapture(e.pointerId);
    const coords = getCellCoords(e, container2);
    if (coords) {
      const targetCell = container2.querySelector(`[data-x="${coords[0]}"][data-y="${coords[1]}"]`);
      if (targetCell) {
        focusCell(targetCell, container2);
      }
      input.onSelectEnd(...coords);
    } else {
      input.onSelectEnd(x.end, y.end);
    }
  }
  function onPointerCancel(e) {
    const container2 = e.currentTarget;
    if (!container2.hasPointerCapture(e.pointerId)) {
      return;
    }
    container2.releasePointerCapture(e.pointerId);
    input.onSelectEnd();
  }
  function onCellKeyDown(e) {
    const currentCell = e.currentTarget;
    const cellX = Number(currentCell.dataset.x);
    const cellY = Number(currentCell.dataset.y);
    const builder = currentCell.closest(".position-area-builder");
    if (!builder) {
      return;
    }
    if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      input.onSelectStart(cellX, cellY);
      input.onSelectEnd(cellX, cellY);
      return;
    }
    let dx = 0;
    let dy = 0;
    switch (e.key) {
      case "ArrowLeft":
        dx = -1;
        break;
      case "ArrowRight":
        dx = 1;
        break;
      case "ArrowUp":
        dy = -1;
        break;
      case "ArrowDown":
        dy = 1;
        break;
      default:
        return;
    }
    const nextX = Math.max(0, Math.min(2, cellX + dx));
    const nextY = Math.max(0, Math.min(2, cellY + dy));
    if (nextX === cellX && nextY === cellY) {
      return;
    }
    e.preventDefault();
    const nextCell = builder.querySelector(`[data-x="${nextX}"][data-y="${nextY}"]`);
    if (!nextCell) {
      return;
    }
    focusCell(nextCell, builder);
    if (e.shiftKey) {
      if (!input.isSelecting) {
        input.onSelectStart(cellX, cellY);
      }
      input.onSelect(nextX, nextY);
    }
  }
  function onKeyUp(e) {
    if (e.key === "Shift" && input.isSelecting) {
      const activeCell2 = e.target.closest("[data-x]");
      if (activeCell2) {
        const activeX = Number(activeCell2.dataset.x);
        const activeY = Number(activeCell2.dataset.y);
        input.onSelectEnd(activeX, activeY);
      } else {
        input.onSelectEnd();
      }
    }
  }
  function getCellTitle(cellX, cellY) {
    if (!input.area) {
      return "";
    }
    const cellArea = {
      first: input.area.primaryAxis === "inline" /* INLINE */ ? { ...x, start: cellX, end: cellX } : { ...y, start: cellY, end: cellY },
      second: input.area.primaryAxis === "block" /* BLOCK */ ? { ...x, start: cellX, end: cellX } : { ...y, start: cellY, end: cellY },
      primaryAxis: input.area.primaryAxis
    };
    return stringifyPositionArea(cellArea);
  }
  const propertyValue = stringifyPositionArea(input.area);
  const blockAxis = input.area.primaryAxis === "block" /* BLOCK */ ? input.area.first : input.area.second;
  const inlineAxis = input.area.primaryAxis === "inline" /* INLINE */ ? input.area.first : input.area.second;
  const currentMode = blockAxis.mode === inlineAxis.mode ? blockAxis.mode : void 0;
  const selfDisabled = (isGeneric(blockAxis) || blockAxis.mode === "physical" /* PHYSICAL */) && (isGeneric(inlineAxis) || inlineAxis.mode === "physical" /* PHYSICAL */);
  const selfIndeterminate = !isGeneric(blockAxis) && !isGeneric(inlineAxis) && blockAxis.self !== inlineAxis.self;
  const selfChecked = !selfIndeterminate && (blockAxis.self || inlineAxis.self);
  function renderModeRadioGroup(currentMode2) {
    const modes = [
      { mode: "physical" /* PHYSICAL */, label: i18nString4(UIStrings4.physical) },
      { mode: "coordinate" /* COORDINATE */, label: i18nString4(UIStrings4.coordinate) },
      { mode: "logical" /* LOGICAL */, label: i18nString4(UIStrings4.logical) },
      { mode: "auto" /* AUTO */, label: i18nString4(UIStrings4.auto) }
    ];
    return html7`
      <fieldset class="chip-radio-group" aria-label=${i18nString4(UIStrings4.mode)}>
        ${modes.map(({ mode, label }) => {
      const id = `mode-${mode}`;
      return html7`
                <input
                  type="radio"
                  id=${id}
                  name="mode"
                  value=${mode}
                  .checked=${currentMode2 === mode}
                  @change=${() => input.onModeChange(mode)}
                >
                <label
                  for=${id}
                  jslog=${VisualLogging9.toggle(mode).track({ click: true })}
                >${label}</label>
              `;
    })}
      </fieldset>`;
  }
  function renderAlignmentSection(propertyName) {
    const property = input.properties?.get(propertyName);
    const authoredValue = property?.authored;
    const notAuthored = !authoredValue;
    const shownValue = authoredValue || property?.computed;
    const valueClasses = Directives5.classMap({
      "property-value": true,
      "not-authored": notAuthored
    });
    return html7`
      <div class=axis-section>
        <div class=axis-header>
          <div class=property>
            <span class=property-name>${propertyName}:</span>
            ${shownValue ? html7`<span class=${valueClasses}><span class=property-keyword>${shownValue}</span></span>` : nothing2}
          </div>
        </div>
        <div class=${Directives5.classMap({ "alignment-buttons": true, "justify-self": propertyName === "justify-self" })}>
          ${ALIGNMENT_VALUES.map(({ value: value2, iconName }) => {
      const selected = authoredValue === value2;
      const title = selected ? i18nString4(UIStrings4.deselectButton, { propertyName, propertyValue: value2 }) : i18nString4(UIStrings4.selectButton, { propertyName, propertyValue: value2 });
      return html7`
              <button
                type="button"
                title=${title}
                class=${Directives5.classMap({ "alignment-button": true, selected })}
                aria-pressed=${selected}
                jslog=${VisualLogging9.item(`${propertyName}-${value2}`).track({ click: true })}
                @click=${() => input.onPropertyChange?.(propertyName, selected ? void 0 : value2)}>
                <devtools-icon name=${iconName}></devtools-icon>
              </button>
            `;
    })}
        </div>
      </div>`;
  }
  render7(
    html7`
    <style>${positionAreaEditor_css_default}</style>
    <div class=property aria-live="polite" aria-atomic="true">
      <span class=property-name>position-area:</span>
      <span class=property-value>${propertyValue.split(" ").map(
      (keyword, i) => html7`${i > 0 ? " " : ""}<span class=property-keyword>${keyword}</span>`
    )}</span>
    </div>
    <div class=position-area-builder
        role="grid"
        aria-label=${i18nString4(UIStrings4.positionAreaGrid)}
        aria-description=${i18nString4(UIStrings4.positionAreaGridDescription)}
        aria-multiselectable="true"
        jslog=${VisualLogging9.canvas("position-area-grid").track({ click: true, drag: true, keydown: "ArrowUp|ArrowDown|ArrowLeft|ArrowRight|Enter|Space" })}
        data-x-start=${x.start} data-x-end=${x.end} data-y-start=${y.start} data-y-end=${y.end}
        @pointerdown=${onPointerDown}
        @pointermove=${onPointerMove}
        @pointerup=${onPointerUp}
        @pointercancel=${onPointerCancel}
        @keyup=${onKeyUp}>
      ${repeat(grid, ([cellX, cellY]) => cellX * 10 + cellY, ([cellX, cellY]) => {
      const isFocused = cellX === focusedX && cellY === focusedY;
      const isSelected = cellX >= x.start && cellX <= x.end && cellY >= y.start && cellY <= y.end;
      const cellTitle = getCellTitle(cellX, cellY);
      return html7`
         <div
           role="gridcell"
           data-x=${cellX}
           data-y=${cellY}
           title=${cellTitle}
           aria-label=${cellTitle}
           tabindex=${isFocused ? 0 : -1}
           aria-selected=${isSelected ? "true" : "false"}
           @keydown=${onCellKeyDown}>
         </div>
        `;
    })}
    </div>
    <div class=position-area-controls>
      <div class=axis-section>
        <div class=axis-header>
          <span class=axis-title>${i18nString4(UIStrings4.mode)}</span>
          <devtools-checkbox
            .checked=${selfChecked}
            .indeterminate=${selfIndeterminate}
            ?disabled=${selfDisabled}
            jslog=${VisualLogging9.toggle("self").track({ change: true })}
            @change=${(e) => input.onSelfChange(e.target.checked)}>
            <span class="self-checkbox-label source-code">self</span>
          </devtools-checkbox>
        </div>
        ${renderModeRadioGroup(currentMode)}
      </div>
      ${renderAlignmentSection("align-self")}
      ${renderAlignmentSection("justify-self")}
    </div>
    `,
    // clang-format on
    target,
    { container }
  );
};
var Events2 = /* @__PURE__ */ ((Events4) => {
  Events4["POSITION_AREA_CHANGED"] = "positionAreaChanged";
  Events4["PROPERTY_CHANGED"] = "propertyChanged";
  return Events4;
})(Events2 || {});
var PositionAreaEditorBase = Common5.ObjectWrapper.eventMixin(
  UI6.Widget.VBox
);
var PositionAreaEditor = class extends PositionAreaEditorBase {
  #view;
  #area;
  #properties = /* @__PURE__ */ new Map();
  #inProgressSelection;
  constructor(element, view = DEFAULT_VIEW) {
    super(element);
    this.setDefaultFocusedElement(this.contentElement);
    this.#view = view;
  }
  wasShown() {
    super.wasShown();
    this.performUpdate();
  }
  get area() {
    return this.#area;
  }
  set area(val) {
    if ((this.#inProgressSelection?.origin ?? this.#area) === val) {
      return;
    }
    this.#area = val;
    this.#inProgressSelection = void 0;
    this.requestUpdate();
  }
  #startSelection(x, y) {
    this.#finishSelection();
    this.#select(x, y);
  }
  #inlineAxis() {
    if (!this.#area) {
      return { start: 0, end: 0, mode: "physical" /* PHYSICAL */, self: false };
    }
    return this.#area.primaryAxis === "inline" /* INLINE */ ? this.#area.first : this.#area.second;
  }
  #blockAxis() {
    if (!this.#area) {
      return { start: 0, end: 0, mode: "physical" /* PHYSICAL */, self: false };
    }
    return this.#area.primaryAxis === "block" /* BLOCK */ ? this.#area.first : this.#area.second;
  }
  #axis(axis) {
    return axis === "inline" /* INLINE */ ? this.#inlineAxis() : this.#blockAxis();
  }
  #notifyChange() {
    if (!this.#area) {
      return;
    }
    this.dispatchEventToListeners("positionAreaChanged" /* POSITION_AREA_CHANGED */, this.#area);
  }
  #select(x, y) {
    if (!this.#inProgressSelection) {
      this.#inProgressSelection = { origin: this.#area, start: { x, y }, end: { x, y } };
    }
    this.#inProgressSelection.end = { x, y };
    const { start, end } = this.#inProgressSelection;
    const primaryAxis = this.#area?.primaryAxis ?? "inline" /* INLINE */;
    const inlineAxis = { ...this.#inlineAxis(), start: Math.min(start.x, end.x), end: Math.max(start.x, end.x) };
    const blockAxis = { ...this.#blockAxis(), start: Math.min(start.y, end.y), end: Math.max(start.y, end.y) };
    this.#area = {
      first: primaryAxis === "inline" /* INLINE */ ? inlineAxis : blockAxis,
      second: primaryAxis === "block" /* BLOCK */ ? inlineAxis : blockAxis,
      primaryAxis
    };
    this.requestUpdate();
    this.#notifyChange();
  }
  #finishSelection(x, y) {
    if (!this.#inProgressSelection) {
      return;
    }
    if (x === void 0 || y === void 0) {
      this.#area = this.#inProgressSelection.origin ?? this.#area;
      this.#inProgressSelection = void 0;
      this.#notifyChange();
      this.requestUpdate();
      return;
    }
    this.#select(x, y);
    this.#inProgressSelection = void 0;
  }
  #setAxisMode(axis, mode) {
    if (!this.#area) {
      return;
    }
    const otherAxis = axis === "inline" /* INLINE */ ? "block" /* BLOCK */ : "inline" /* INLINE */;
    const current = this.#axis(axis);
    if (mode === current.mode) {
      return;
    }
    const other = this.#axis(otherAxis);
    current.mode = mode;
    if (isGeneric(current) || mode === "physical" /* PHYSICAL */) {
      current.self = false;
    }
    if (!isGeneric(other)) {
      if (mode === "physical" /* PHYSICAL */ || mode === "coordinate" /* COORDINATE */) {
        if (other.mode !== "physical" /* PHYSICAL */ && other.mode !== "coordinate" /* COORDINATE */) {
          other.mode = mode === "coordinate" /* COORDINATE */ ? "coordinate" /* COORDINATE */ : other.self ? "coordinate" /* COORDINATE */ : "physical" /* PHYSICAL */;
        }
      } else {
        const self = current.self || other.self;
        current.self = !isGeneric(current) && self;
        other.mode = mode;
        other.self = !isGeneric(other) && self;
      }
    } else {
      other.mode = mode;
      other.self = false;
    }
    this.requestUpdate();
    this.#notifyChange();
  }
  #setAxisSelf(axis, self) {
    if (!this.#area) {
      return;
    }
    const current = this.#axis(axis);
    const other = this.#axis(axis === "inline" /* INLINE */ ? "block" /* BLOCK */ : "inline" /* INLINE */);
    if (isGeneric(current)) {
      if (!isGeneric(other)) {
        this.#setAxisSelf(axis === "inline" /* INLINE */ ? "block" /* BLOCK */ : "inline" /* INLINE */, self);
      }
      this.requestUpdate();
      this.#notifyChange();
      return;
    }
    current.self = self;
    if (current.mode === "physical" /* PHYSICAL */ && self) {
      current.mode = "coordinate" /* COORDINATE */;
    }
    if (!isGeneric(other) && other.mode !== "physical" /* PHYSICAL */ && other.mode !== "coordinate" /* COORDINATE */) {
      other.self = self;
    }
    this.requestUpdate();
    this.#notifyChange();
  }
  setProperty(name, authored, computed) {
    this.#properties.set(name, { authored, computed });
    this.requestUpdate();
  }
  #updateProperty(propertyName, value2) {
    const current = this.#properties.get(propertyName);
    this.#properties.set(propertyName, { ...current, authored: value2 });
    this.requestUpdate();
    this.dispatchEventToListeners("propertyChanged" /* PROPERTY_CHANGED */, { propertyName, value: value2 });
  }
  performUpdate() {
    const isSelecting = () => this.#inProgressSelection !== void 0;
    this.#view(
      {
        area: this.#area,
        properties: this.#properties,
        get isSelecting() {
          return isSelecting();
        },
        onSelectStart: this.#startSelection.bind(this),
        onSelect: this.#select.bind(this),
        onSelectEnd: this.#finishSelection.bind(this),
        onModeChange: (mode) => {
          this.#setAxisMode("block" /* BLOCK */, mode);
          this.#setAxisMode("inline" /* INLINE */, mode);
        },
        onSelfChange: (self) => {
          this.#setAxisSelf("block" /* BLOCK */, self);
          this.#setAxisSelf("inline" /* INLINE */, self);
        },
        onPropertyChange: this.#updateProperty.bind(this)
      },
      void 0,
      this.contentElement
    );
  }
};

// ../../front_end/ui/legacy/components/inline_editor/Swatches.ts
var Swatches_exports = {};
__export(Swatches_exports, {
  CSSShadowSwatch: () => CSSShadowSwatch
});
import "../../../kit/kit.js";
import { Directives as Directives6, html as html8, render as render8 } from "../../../lit/lit.js";

// gen/front_end/ui/legacy/components/inline_editor/cssShadowSwatch.css.js
var cssShadowSwatch_css_default = `/*
 * Copyright 2016 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

devtools-icon.shadow-swatch-icon {
  color: var(--icon-css);
  transform: scale(0.7);
  position: relative;
  margin: -5px -2px -5px -4px;
  user-select: none;
  vertical-align: baseline;
  cursor: pointer;

  &:hover {
    color: var(--icon-css-hover);
  }
}

/*# sourceURL=${import.meta.resolve("./cssShadowSwatch.css")} */`;

// ../../front_end/ui/legacy/components/inline_editor/Swatches.ts
var CSSShadowSwatch = class extends HTMLElement {
  #shadow = this.attachShadow({ mode: "open" });
  #icon;
  #model;
  constructor(model) {
    super();
    this.#model = model;
    const icon = Directives6.createRef();
    render8(
      html8`
        <style>${cssShadowSwatch_css_default}</style>
        <devtools-icon ${Directives6.ref(icon)} tabindex=-1 name="shadow" class="shadow-swatch-icon"></devtools-icon>`,
      this.#shadow,
      { host: this }
    );
    this.#icon = icon.value;
  }
  model() {
    return this.cssShadowModel;
  }
  get cssShadowModel() {
    if (!this.#model) {
      throw new Error("No model set on CSSShadowSwatch");
    }
    return this.#model;
  }
  set cssShadowModel(model) {
    this.#model = model;
  }
  iconElement() {
    return this.#icon;
  }
};
customElements.define("css-shadow-swatch", CSSShadowSwatch);

// ../../front_end/ui/legacy/components/inline_editor/SwatchPopoverHelper.ts
var SwatchPopoverHelper_exports = {};
__export(SwatchPopoverHelper_exports, {
  Events: () => Events3,
  SwatchPopoverHelper: () => SwatchPopoverHelper
});
import * as Common6 from "../../../../core/common/common.js";
import * as Platform7 from "../../../../core/platform/platform.js";
import * as VisualLogging10 from "../../../visual_logging/visual_logging.js";
import * as UI7 from "../../legacy.js";

// gen/front_end/ui/legacy/components/inline_editor/swatchPopover.css.js
var swatchPopover_css_default = `/*
 * Copyright 2017 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

.widget.swatch-popover {
  display: flex;
  overflow: auto;
  user-select: text;
  font: var(--sys-typescale-body4-regular);
  line-height: 11px;
  box-shadow: var(--sys-elevation-level2);
  background-color: var(--sys-color-base-container-elevated);
  border-radius: var(--sys-shape-corner-extra-small);
}

.with-padding {
  padding: var(--sys-size-4);
  border-radius: var(--sys-shape-corner-small);
}

/*# sourceURL=${import.meta.resolve("./swatchPopover.css")} */`;

// ../../front_end/ui/legacy/components/inline_editor/SwatchPopoverHelper.ts
var SwatchPopoverHelper = class extends Common6.ObjectWrapper.ObjectWrapper {
  popover;
  hideProxy;
  boundOnKeyDown;
  boundFocusOut;
  isHidden;
  anchorElement;
  view;
  hiddenCallback;
  focusRestorer;
  constructor() {
    super();
    this.popover = new UI7.GlassPane.GlassPane();
    this.popover.contentElement.classList.add("swatch-popover");
    this.popover.setSizeBehavior(UI7.GlassPane.SizeBehavior.MEASURE_CONTENT);
    this.popover.setMarginBehavior(UI7.GlassPane.MarginBehavior.DEFAULT_MARGIN);
    this.popover.element.addEventListener("mousedown", (e) => e.consume(), false);
    this.hideProxy = this.hide.bind(this, true);
    this.boundOnKeyDown = this.onKeyDown.bind(this);
    this.boundFocusOut = this.onFocusOut.bind(this);
    this.isHidden = true;
    this.anchorElement = null;
  }
  onFocusOut(event) {
    const relatedTarget = event.relatedTarget;
    if (this.isHidden || !relatedTarget || !this.view || relatedTarget.isSelfOrDescendant(this.view.contentElement)) {
      return;
    }
    this.hideProxy();
  }
  setAnchorElement(anchorElement) {
    this.anchorElement = anchorElement;
  }
  isShowing(view) {
    return this.popover.isShowing() && (view && this.view === view || !view);
  }
  show(view, anchorElement, hiddenCallback) {
    if (this.popover.isShowing()) {
      if (this.anchorElement === anchorElement) {
        return;
      }
      this.hide(true);
    }
    VisualLogging10.setMappedParent(view.contentElement, anchorElement);
    this.popover.registerRequiredCSS(swatchPopover_css_default);
    this.dispatchEventToListeners("WillShowPopover" /* WILL_SHOW_POPOVER */);
    this.isHidden = false;
    this.anchorElement = anchorElement;
    this.view = view;
    this.hiddenCallback = hiddenCallback;
    this.reposition();
    view.focus();
    const document2 = this.popover.element.ownerDocument;
    document2.addEventListener("mousedown", this.hideProxy, false);
    if (document2.defaultView) {
      document2.defaultView.addEventListener("resize", this.hideProxy, false);
    }
    this.view.contentElement.addEventListener("keydown", this.boundOnKeyDown, false);
  }
  reposition() {
    if (this.isHidden || !this.view) {
      return;
    }
    this.view.contentElement.removeEventListener("focusout", this.boundFocusOut, false);
    this.view.show(this.popover.contentElement);
    if (this.anchorElement) {
      let anchorBox = this.anchorElement.boxInWindow();
      if (ColorSwatch.isColorSwatch(this.anchorElement)) {
        const swatch = this.anchorElement;
        if (!swatch.anchorBox) {
          return;
        }
        anchorBox = swatch.anchorBox;
      }
      this.popover.setContentAnchorBox(anchorBox);
      this.popover.show(this.anchorElement.ownerDocument);
    }
    this.view.contentElement.addEventListener("focusout", this.boundFocusOut, false);
    if (!this.focusRestorer) {
      this.focusRestorer = new UI7.Widget.WidgetFocusRestorer(this.view);
    }
  }
  hide(commitEdit) {
    if (this.isHidden) {
      return;
    }
    const document2 = this.popover.element.ownerDocument;
    this.isHidden = true;
    this.popover.hide();
    document2.removeEventListener("mousedown", this.hideProxy, false);
    if (document2.defaultView) {
      document2.defaultView.removeEventListener("resize", this.hideProxy, false);
    }
    if (this.hiddenCallback) {
      this.hiddenCallback.call(null, Boolean(commitEdit));
    }
    if (this.focusRestorer) {
      this.focusRestorer.restore();
    }
    this.anchorElement = null;
    if (this.view) {
      this.view.detach();
      this.view.contentElement.removeEventListener("keydown", this.boundOnKeyDown, false);
      this.view.contentElement.removeEventListener("focusout", this.boundFocusOut, false);
      delete this.view;
    }
  }
  onKeyDown(event) {
    if (event.key === "Enter") {
      this.hide(true);
      event.consume(true);
      return;
    }
    if (event.key === Platform7.KeyboardUtilities.ESCAPE_KEY) {
      this.hide(false);
      event.consume(true);
    }
  }
};
var Events3 = /* @__PURE__ */ ((Events4) => {
  Events4["WILL_SHOW_POPOVER"] = "WillShowPopover";
  return Events4;
})(Events3 || {});
export {
  AnimationTimingModel_exports as AnimationTimingModel,
  AnimationTimingUI_exports as AnimationTimingUI,
  BezierEditor_exports as BezierEditor,
  BezierUI_exports as BezierUI,
  CSSAngle_exports as CSSAngle,
  CSSAngleUtils_exports as CSSAngleUtils,
  CSSLinearEasingModel_exports as CSSLinearEasingModel,
  CSSShadowEditor_exports as CSSShadowEditor,
  ColorMixSwatch_exports as ColorMixSwatch,
  ColorSwatch_exports as ColorSwatch,
  InlineEditorUtils_exports as InlineEditorUtils,
  LinkSwatch_exports as LinkSwatch,
  PositionAreaEditor_exports as PositionAreaEditor,
  SwatchPopoverHelper_exports as SwatchPopoverHelper,
  Swatches_exports as Swatches
};
//# sourceMappingURL=inline_editor.js.map

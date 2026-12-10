var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// ../../front_end/ui/legacy/components/perf_ui/ChartViewport.ts
var ChartViewport_exports = {};
__export(ChartViewport_exports, {
  ChartViewport: () => ChartViewport,
  DEFAULT_VIEW: () => DEFAULT_VIEW
});
import * as Common2 from "../../../../core/common/common.js";
import * as Platform3 from "../../../../core/platform/platform.js";
import * as RenderCoordinator from "../../../components/render_coordinator/render_coordinator.js";
import { Directives, html as html2, render as render2 } from "../../../lit/lit.js";
import * as SettingsUI from "../../../settings/settings.js";
import * as UI3 from "../../legacy.js";

// gen/front_end/ui/legacy/components/perf_ui/chartViewport.css.js
var chartViewport_css_default = `/*
 * Copyright 2017 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

.chart-viewport-v-scroll {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  overflow-x: hidden;
  z-index: 200;
  padding-left: var(--sys-size-1);
}

.chart-viewport-v-scroll.always-show-scrollbar {
  overflow-y: scroll;
}
/* force non overlay scrollbars for Mac */

.chart-cursor-element {
  position: absolute;
  top: 0;
  bottom: 0;
  z-index: 100;
  width: var(--sys-size-2);
  background-color: var(--ref-palette-pink50);
  pointer-events: none;
}

:host-context(.platform-mac) .chart-viewport-v-scroll {
  right: var(--sys-size-2);
  top: var(--sys-size-2);
  bottom: var(--sys-size-2);
}

:host-context(.platform-mac) ::-webkit-scrollbar {
  width: var(--sys-size-5);
}

:host-context(.platform-mac) ::-webkit-scrollbar-thumb {
  background-color: var(--color-scrollbar-mac); /* stylelint-disable-line plugin/use_theme_colors */
  border-radius: var(--sys-shape-corner-full);
}

:host-context(.platform-mac) .chart-viewport-v-scroll:hover::-webkit-scrollbar-thumb {
  background-color: var(--color-scrollbar-mac-hover); /* stylelint-disable-line plugin/use_theme_colors */
}
/* force non overlay scrollbars for Aura Overlay Scrollbar enabled */

:host-context(.overlay-scrollbar-enabled) ::-webkit-scrollbar {
  width: var(--sys-size-5);
}

:host-context(.overlay-scrollbar-enabled) ::-webkit-scrollbar-thumb {
  background-color: var(--color-scrollbar-other); /* stylelint-disable-line plugin/use_theme_colors */
}

:host-context(.overlay-scrollbar-enabled) .chart-viewport-v-scroll:hover::-webkit-scrollbar-thumb {
  background-color: var(--color-scrollbar-other-hover); /* stylelint-disable-line plugin/use_theme_colors */
}


/*# sourceURL=${import.meta.resolve("./chartViewport.css")} */`;

// ../../front_end/ui/legacy/components/perf_ui/FlameChart.ts
var FlameChart_exports = {};
__export(FlameChart_exports, {
  ARROW_SIDE: () => ARROW_SIDE,
  EDIT_ICON_WIDTH: () => EDIT_ICON_WIDTH,
  Events: () => Events,
  FilterAction: () => FilterAction,
  FlameChart: () => FlameChart,
  FlameChartDecorationType: () => FlameChartDecorationType,
  FlameChartTimelineData: () => FlameChartTimelineData,
  GroupCollapsibleState: () => GroupCollapsibleState,
  HoverType: () => HoverType,
  MinimalTimeWindowMs: () => MinimalTimeWindowMs,
  RulerHeight: () => RulerHeight,
  calculatePopoverOffset: () => calculatePopoverOffset,
  sortDecorationsForRenderingOrder: () => sortDecorationsForRenderingOrder
});
import * as Common from "../../../../core/common/common.js";
import * as Host2 from "../../../../core/host/host.js";
import * as i18n from "../../../../core/i18n/i18n.js";
import * as Platform2 from "../../../../core/platform/platform.js";
import * as Trace from "../../../../models/trace/trace.js";
import * as VisualLogging from "../../../visual_logging/visual_logging.js";
import * as Buttons from "../../../components/buttons/buttons.js";
import { html, nothing, render } from "../../../lit/lit.js";
import * as UI2 from "../../legacy.js";
import * as ThemeSupport5 from "../../theme_support/theme_support.js";

// ../../front_end/ui/legacy/components/perf_ui/CanvasHelper.ts
import * as ThemeSupport from "../../theme_support/theme_support.js";
function horizontalLine(context, width, y) {
  context.moveTo(0, y);
  context.lineTo(width, y);
}
function drawExpansionArrow(context, x, y, expanded) {
  const arrowHeight = ARROW_SIDE * Math.sqrt(3) / 2;
  const arrowCenterOffset = Math.round(arrowHeight / 2);
  context.save();
  context.beginPath();
  context.translate(x, y);
  context.rotate(expanded ? Math.PI / 2 : 0);
  context.moveTo(-arrowCenterOffset, -ARROW_SIDE / 2);
  context.lineTo(-arrowCenterOffset, ARROW_SIDE / 2);
  context.lineTo(arrowHeight - arrowCenterOffset, 0);
  context.fill();
  context.restore();
}
function drawIcon(context, x, y, width, pathData, iconColor = "--sys-color-on-surface") {
  const p = new Path2D(pathData);
  context.save();
  context.translate(x, y);
  context.fillStyle = ThemeSupport.ThemeSupport.instance().getComputedValue("--sys-color-cdt-base-container");
  context.fillRect(0, 0, width, width);
  context.fillStyle = ThemeSupport.ThemeSupport.instance().getComputedValue(iconColor);
  const scale = width / 20;
  context.scale(scale, scale);
  context.fill(p);
  context.restore();
}

// gen/front_end/ui/legacy/components/perf_ui/flameChart.css.js
var flameChart_css_default = `/*
 * Copyright 2017 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

.flame-chart-main-pane {
  overflow: hidden;

  --selected-group-border: hsl(216deg 68% 54%);
}

:host-context(.theme-with-dark-background) .flame-chart-main-pane {
  --selected-group-border: hsl(216deg 68% 46%);
}

.flame-chart-marker-highlight-element {
  position: absolute;
  top: var(--sys-size-1);
  /* 20px header (--sys-size-9) minus two 1px top/bottom borders (2 * --sys-size-1). */
  height: calc(var(--sys-size-9) - 2 * var(--sys-size-1));
  width: var(--sys-size-4);
  /* Half of 6px width (--sys-size-4) to center horizontally on left: barX. */
  margin: 0 calc(-1 * var(--sys-size-4) / 2);
  content: "";
  display: block;
}

.flame-chart-canvas:focus-visible {
  border-top: var(--sys-size-1) solid var(--sys-color-state-focus-ring);
  border-bottom: var(--sys-size-1) solid var(--sys-color-state-focus-ring);
}

.flame-chart-highlight-element {
  position: absolute;
  pointer-events: none;
  background-color: var(--sys-color-state-hover-on-subtle);
}

.reveal-descendants-arrow-highlight-element {
  position: absolute;
  pointer-events: none;
  background-color: var(--sys-color-state-hover-on-subtle);
}

.flame-chart-selected-element {
  position: absolute;
  pointer-events: none;
  outline: var(--sys-size-2) solid var(--sys-color-primary);
  background-color: var(--sys-color-state-ripple-primary);
}

.flame-chart-entry-info:not(:empty) {
  z-index: 2000;
  position: absolute;
  contain: content;
  background-color: var(--sys-color-cdt-base-container);
  pointer-events: none;
  padding: var(--sys-size-3) var(--sys-size-5);
  white-space: nowrap;
  max-width: 80%;
  box-shadow: var(--drop-shadow);
}

.flame-chart-entry-info table tr td:empty {
  padding: 0;
}

.flame-chart-entry-info table tr td:not(:empty) {
  padding: 0 var(--sys-size-3);
  white-space: nowrap;
}

.flame-chart-entry-info table tr td:first-child {
  font-weight: bold;
}

.flame-chart-edit-confirm {
  position: fixed;
  bottom: var(--sys-size-6);
  /* 12px margin, plus the 16px scrollbar gutter that the ChartViewport sets while its scrollbar is visible. */
  right: calc(var(--sys-size-6) + var(--chart-viewport-scrollbar-gutter, 0px));
}

/*# sourceURL=${import.meta.resolve("./flameChart.css")} */`;

// ../../front_end/ui/legacy/components/perf_ui/Font.ts
var Font_exports = {};
__export(Font_exports, {
  DEFAULT_FONT_SIZE: () => DEFAULT_FONT_SIZE,
  getFontFamilyForCanvas: () => getFontFamilyForCanvas
});
import * as Host from "../../../../core/host/host.js";
function getFontFamilyForCanvas() {
  return Host.Platform.fontFamily();
}
var DEFAULT_FONT_SIZE = "11px";

// ../../front_end/ui/legacy/components/perf_ui/TimelineGrid.ts
var TimelineGrid_exports = {};
__export(TimelineGrid_exports, {
  TimelineGrid: () => TimelineGrid
});
import * as UI from "../../legacy.js";
import * as ThemeSupport3 from "../../theme_support/theme_support.js";

// gen/front_end/ui/legacy/components/perf_ui/timelineGrid.css.js
var timelineGrid_css_default = `/*
 * Copyright 2015 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

.resources-dividers {
  position: absolute;
  inset: 0;
  z-index: -100;
}

.resources-event-dividers {
  position: absolute;
  left: 0;
  right: 0;
  height: 100%;
  top: 0;
  z-index: 300;
  pointer-events: none;
}

.resources-dividers-label-bar {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  background-clip: padding-box;
  height: var(--sys-size-9);
  z-index: 200;
  pointer-events: none;
  overflow: hidden;
}

.resources-divider {
  position: absolute;
  width: var(--sys-size-1);
  top: 0;
  bottom: 0;
  background-color: var(--sys-color-divider);
}

.resources-event-divider {
  position: absolute;
  width: var(--sys-size-1);
  top: 0;
  bottom: 0;
  z-index: 300;
}

.resources-divider-label {
  position: absolute;
  top: var(--sys-size-3);
  right: var(--sys-size-2);
  font-size: 80%;
  white-space: nowrap;
  pointer-events: none;
}

.timeline-grid-header {
  height: var(--sys-size-9);
  pointer-events: none;
}

/*# sourceURL=${import.meta.resolve("./timelineGrid.css")} */`;

// ../../front_end/ui/legacy/components/perf_ui/TimelineGrid.ts
var labelMap = /* @__PURE__ */ new WeakMap();
var TimelineGrid = class _TimelineGrid {
  element;
  #dividersElement;
  gridHeaderElement;
  eventDividersElement;
  #dividersLabelBarElement;
  constructor() {
    this.element = document.createElement("div");
    UI.DOMUtilities.appendStyle(this.element, timelineGrid_css_default);
    this.#dividersElement = this.element.createChild("div", "resources-dividers");
    this.gridHeaderElement = document.createElement("div");
    this.gridHeaderElement.classList.add("timeline-grid-header");
    this.eventDividersElement = this.gridHeaderElement.createChild("div", "resources-event-dividers");
    this.#dividersLabelBarElement = this.gridHeaderElement.createChild("div", "resources-dividers-label-bar");
    this.element.appendChild(this.gridHeaderElement);
  }
  static calculateGridOffsets(calculator, freeZoneAtLeft) {
    const minGridSlicePx = 64;
    const clientWidth = calculator.computePosition(calculator.maximumBoundary());
    let dividersCount = clientWidth / minGridSlicePx;
    let gridSliceTime = calculator.boundarySpan() / dividersCount;
    const pixelsPerTime = clientWidth / calculator.boundarySpan();
    const logGridSliceTime = Math.ceil(Math.log(gridSliceTime) / Math.LN10);
    gridSliceTime = Math.pow(10, logGridSliceTime);
    if (gridSliceTime * pixelsPerTime >= 5 * minGridSlicePx) {
      gridSliceTime = gridSliceTime / 5;
    }
    if (gridSliceTime * pixelsPerTime >= 2 * minGridSlicePx) {
      gridSliceTime = gridSliceTime / 2;
    }
    const firstDividerTime = Math.ceil((calculator.minimumBoundary() - calculator.zeroTime()) / gridSliceTime) * gridSliceTime + calculator.zeroTime();
    let lastDividerTime = calculator.maximumBoundary();
    lastDividerTime += minGridSlicePx / pixelsPerTime;
    dividersCount = Math.ceil((lastDividerTime - firstDividerTime) / gridSliceTime);
    if (!gridSliceTime) {
      dividersCount = 0;
    }
    const offsets = [];
    for (let i = 0; i < dividersCount; ++i) {
      const time = firstDividerTime + gridSliceTime * 100 * i / 100;
      const positionFromTime = calculator.computePosition(time);
      if (positionFromTime < (freeZoneAtLeft || 0)) {
        continue;
      }
      offsets.push({ position: Math.floor(positionFromTime), time });
    }
    return { offsets, precision: Math.max(0, -Math.floor(Math.log(gridSliceTime * 1.01) / Math.LN10)) };
  }
  static drawCanvasGrid(context, dividersData) {
    context.save();
    context.scale(window.devicePixelRatio, window.devicePixelRatio);
    const height = Math.floor(context.canvas.height / window.devicePixelRatio);
    context.strokeStyle = getComputedStyle(document.body).getPropertyValue("--app-color-strokestyle");
    context.lineWidth = 1;
    context.translate(0.5, 0.5);
    context.beginPath();
    for (const offsetInfo of dividersData.offsets) {
      context.moveTo(offsetInfo.position, 0);
      context.lineTo(offsetInfo.position, height);
    }
    context.stroke();
    context.restore();
  }
  static drawCanvasHeaders(context, dividersData, formatTimeFunction, paddingTop, headerHeight, freeZoneAtLeft) {
    context.save();
    context.scale(window.devicePixelRatio, window.devicePixelRatio);
    const width = Math.ceil(context.canvas.width / window.devicePixelRatio);
    context.beginPath();
    context.fillStyle = ThemeSupport3.ThemeSupport.instance().getComputedValue("--color-background-opacity-80");
    context.fillRect(0, 0, width, headerHeight);
    context.fillStyle = ThemeSupport3.ThemeSupport.instance().getComputedValue("--sys-color-on-surface");
    context.textBaseline = "hanging";
    context.font = `${DEFAULT_FONT_SIZE} ${getFontFamilyForCanvas()}`;
    const paddingRight = 4;
    for (const offsetInfo of dividersData.offsets) {
      const text = formatTimeFunction(offsetInfo.time);
      const textWidth = context.measureText(text).width;
      const textPosition = offsetInfo.position - textWidth - paddingRight;
      if (!freeZoneAtLeft || freeZoneAtLeft < textPosition) {
        context.fillText(text, textPosition, paddingTop);
      }
    }
    context.restore();
  }
  get dividersElement() {
    return this.#dividersElement;
  }
  get dividersLabelBarElement() {
    return this.#dividersLabelBarElement;
  }
  updateDividers(calculator, freeZoneAtLeft) {
    const dividersData = _TimelineGrid.calculateGridOffsets(calculator, freeZoneAtLeft);
    const dividerOffsets = dividersData.offsets;
    const precision = dividersData.precision;
    const dividersElementClientWidth = this.#dividersElement.clientWidth;
    let divider = this.#dividersElement.firstChild;
    let dividerLabelBar = this.#dividersLabelBarElement.firstChild;
    for (let i = 0; i < dividerOffsets.length; ++i) {
      if (!divider) {
        divider = document.createElement("div");
        divider.className = "resources-divider";
        this.#dividersElement.appendChild(divider);
        dividerLabelBar = document.createElement("div");
        dividerLabelBar.className = "resources-divider";
        const label = document.createElement("div");
        label.className = "resources-divider-label";
        labelMap.set(dividerLabelBar, label);
        dividerLabelBar.appendChild(label);
        this.#dividersLabelBarElement.appendChild(dividerLabelBar);
      }
      const time = dividerOffsets[i].time;
      const position = dividerOffsets[i].position;
      if (dividerLabelBar) {
        const label = labelMap.get(dividerLabelBar);
        if (label) {
          label.textContent = calculator.formatValue(time, precision);
        }
      }
      const percentLeft = 100 * position / dividersElementClientWidth;
      divider.style.left = percentLeft + "%";
      if (dividerLabelBar) {
        dividerLabelBar.style.left = percentLeft + "%";
      }
      divider = divider.nextSibling;
      if (dividerLabelBar) {
        dividerLabelBar = dividerLabelBar.nextSibling;
      }
    }
    while (divider) {
      const nextDivider = divider.nextSibling;
      this.#dividersElement.removeChild(divider);
      if (nextDivider) {
        divider = nextDivider;
      } else {
        break;
      }
    }
    while (dividerLabelBar) {
      const nextDivider = dividerLabelBar.nextSibling;
      this.#dividersLabelBarElement.removeChild(dividerLabelBar);
      if (nextDivider) {
        dividerLabelBar = nextDivider;
      } else {
        break;
      }
    }
    return true;
  }
  addEventDividers(dividers) {
    this.gridHeaderElement.removeChild(this.eventDividersElement);
    for (const divider of dividers) {
      this.eventDividersElement.appendChild(divider);
    }
    this.gridHeaderElement.appendChild(this.eventDividersElement);
  }
  removeEventDividers() {
    this.eventDividersElement.removeChildren();
  }
  hideEventDividers() {
    this.eventDividersElement.classList.add("hidden");
  }
  showEventDividers() {
    this.eventDividersElement.classList.remove("hidden");
  }
  setScrollTop(scrollTop) {
    this.#dividersLabelBarElement.style.top = scrollTop + "px";
    this.eventDividersElement.style.top = scrollTop + "px";
  }
};

// ../../front_end/ui/legacy/components/perf_ui/FlameChart.ts
var KEYBOARD_FAKED_CONTEXT_MENU_DETAIL = -1;
var SUBTITLE_FONT_SIZE_AND_STYLE = "italic 10px";
var UIStrings = {
  /**
   * @description Accessible announcement when an event is selected by tabbing into a group in the flame chart.
   * @example {Paint} PH1
   * @example {Main thread} PH2
   */
  eventSelectedFromGroup: "Selected a {PH1} event within {PH2}. Press Enter to focus this event.",
  /**
   * @description Accessible name for the flame chart canvas.
   */
  flameChart: "Flame chart",
  /**
   * @description Accessible announcement when hovering over a group in the flame chart.
   * @example {Network} PH1
   */
  sHovered: "{PH1} hovered",
  /**
   * @description Accessible announcement when selecting a group in the flame chart.
   * @example {Network} PH1
   */
  sSelected: "{PH1} selected",
  /**
   * @description Accessible announcement when expanding a group in the flame chart.
   * @example {Network} PH1
   */
  sExpanded: "{PH1} expanded",
  /**
   * @description Accessible announcement when collapsing a group in the flame chart.
   * @example {Network} PH1
   */
  sCollapsed: "{PH1} collapsed",
  /**
   * @description Context menu option to add a label annotation to an entry in the flame chart.
   */
  labelEntry: "Label entry",
  /**
   * @description Context menu option to add a link annotation between entries in the flame chart.
   */
  linkEntries: "Link entries",
  /**
   * @description Context menu option to enter track configuration mode in the flame chart.
   */
  enterTrackConfigurationMode: "Configure tracks",
  /**
   * @description Context menu option to exit track configuration mode in the flame chart.
   */
  exitTrackConfigurationMode: "Finish configuring tracks",
  /**
   * @description Context menu option to copy the track name in the flame chart.
   */
  copyTrackName: "Copy track name",
  /**
   * @description Context menu option to copy the track URL in the flame chart.
   */
  copyTrackUrl: "Copy track URL"
};
var str_ = i18n.i18n.registerUIStrings("ui/legacy/components/perf_ui/FlameChart.ts", UIStrings);
var i18nString = i18n.i18n.getLocalizedString.bind(void 0, str_);
var HEADER_LEFT_PADDING = 6;
var ARROW_SIDE = 8;
var EXPANSION_ARROW_INDENT = HEADER_LEFT_PADDING + ARROW_SIDE / 2;
var HEADER_LABEL_X_PADDING = 3;
var HEADER_LABEL_Y_PADDING = 2;
var PADDING_BETWEEN_TITLE_AND_SUBTITLE = 6;
var EDIT_ICON_WIDTH = 16;
var GAP_BETWEEN_EDIT_ICONS = 3;
var UP_ICON_LEFT = HEADER_LEFT_PADDING;
var DOWN_ICON_LEFT = UP_ICON_LEFT + EDIT_ICON_WIDTH + GAP_BETWEEN_EDIT_ICONS;
var HIDE_ICON_LEFT = DOWN_ICON_LEFT + EDIT_ICON_WIDTH + GAP_BETWEEN_EDIT_ICONS;
var EDIT_MODE_TOTAL_ICON_WIDTH = HIDE_ICON_LEFT + EDIT_ICON_WIDTH + GAP_BETWEEN_EDIT_ICONS;
var moveUpIconPath = "M9.25 17V5.875L7.062 8.062L6 7L10 3L14 7L12.938 8.062L10.75 5.875V17H9.25Z";
var moveDownIconPath = "M9.25 3V14.125L7.062 11.938L6 13L10 17L14 13L12.938 11.938L10.75 14.125V3H9.25Z";
var hideIconPath = "M13.2708 11.1459L11.9792 9.85419C12.0347 9.32641 11.875 8.87155 11.5 8.4896C11.125 8.10766 10.6736 7.94446 10.1458 8.00002L8.85417 6.70835C9.03472 6.63891 9.22222 6.58683 9.41667 6.5521C9.61111 6.51738 9.80556 6.50002 10 6.50002C10.9722 6.50002 11.7986 6.8403 12.4792 7.52085C13.1597 8.20141 13.5 9.0278 13.5 10C13.5 10.1945 13.4826 10.3889 13.4479 10.5834C13.4132 10.7778 13.3542 10.9653 13.2708 11.1459ZM16.0417 13.9167L14.9583 12.8334C15.4583 12.4445 15.9132 12.0174 16.3229 11.5521C16.7326 11.0868 17.0764 10.5695 17.3542 10C16.6736 8.59724 15.6701 7.49655 14.3438 6.69794C13.0174 5.89933 11.5694 5.50002 10 5.50002C9.63889 5.50002 9.28472 5.52085 8.9375 5.56252C8.59028 5.60419 8.25 5.67363 7.91667 5.77085L6.70833 4.56252C7.23611 4.35419 7.77431 4.20835 8.32292 4.12502C8.87153 4.04169 9.43056 4.00002 10 4.00002C11.9861 4.00002 13.8021 4.53821 15.4479 5.6146C17.0938 6.69099 18.2778 8.1528 19 10C18.6944 10.7917 18.2882 11.5104 17.7813 12.1563C17.2743 12.8021 16.6944 13.3889 16.0417 13.9167ZM16 18.125L13.2917 15.4167C12.7639 15.6111 12.2257 15.757 11.6771 15.8542C11.1285 15.9514 10.5694 16 10 16C8.01389 16 6.19792 15.4618 4.55208 14.3854C2.90625 13.309 1.72222 11.8472 1 10C1.30556 9.20835 1.70833 8.48613 2.20833 7.83335C2.70833 7.18058 3.29167 6.5903 3.95833 6.06252L1.875 3.97919L2.9375 2.91669L17.0625 17.0625L16 18.125ZM5.02083 7.14585C4.53472 7.53474 4.08333 7.96183 3.66667 8.4271C3.25 8.89238 2.90972 9.41669 2.64583 10C3.32639 11.4028 4.32986 12.5035 5.65625 13.3021C6.98264 14.1007 8.43056 14.5 10 14.5C10.3611 14.5 10.7153 14.4757 11.0625 14.4271C11.4097 14.3785 11.7569 14.3125 12.1042 14.2292L11.1667 13.2917C10.9722 13.3611 10.7778 13.4132 10.5833 13.4479C10.3889 13.4827 10.1944 13.5 10 13.5C9.02778 13.5 8.20139 13.1597 7.52083 12.4792C6.84028 11.7986 6.5 10.9722 6.5 10C6.5 9.80558 6.52431 9.61113 6.57292 9.41669C6.62153 9.22224 6.66667 9.0278 6.70833 8.83335L5.02083 7.14585Z";
var showIconPath = "M10 13.5C10.972 13.5 11.7983 13.1597 12.479 12.479C13.1597 11.7983 13.5 10.972 13.5 10C13.5 9.028 13.1597 8.20167 12.479 7.521C11.7983 6.84033 10.972 6.5 10 6.5C9.028 6.5 8.20167 6.84033 7.521 7.521C6.84033 8.20167 6.5 9.028 6.5 10C6.5 10.972 6.84033 11.7983 7.521 12.479C8.20167 13.1597 9.028 13.5 10 13.5ZM10 12C9.44467 12 8.97233 11.8057 8.583 11.417C8.19433 11.0277 8 10.5553 8 10C8 9.44467 8.19433 8.97233 8.583 8.583C8.97233 8.19433 9.44467 8 10 8C10.5553 8 11.0277 8.19433 11.417 8.583C11.8057 8.97233 12 9.44467 12 10C12 10.5553 11.8057 11.0277 11.417 11.417C11.0277 11.8057 10.5553 12 10 12ZM10 16C8.014 16 6.20833 15.455 4.583 14.365C2.95833 13.2743 1.764 11.8193 1 10C1.764 8.18067 2.95833 6.72567 4.583 5.635C6.20833 4.545 8.014 4 10 4C11.986 4 13.7917 4.545 15.417 5.635C17.0417 6.72567 18.236 8.18067 19 10C18.236 11.8193 17.0417 13.2743 15.417 14.365C13.7917 15.455 11.986 16 10 16ZM10 14.5C11.5553 14.5 12.9927 14.0973 14.312 13.292C15.632 12.486 16.646 11.3887 17.354 10C16.646 8.61133 15.632 7.514 14.312 6.708C12.9927 5.90267 11.5553 5.5 10 5.5C8.44467 5.5 7.00733 5.90267 5.688 6.708C4.368 7.514 3.354 8.61133 2.646 10C3.354 11.3887 4.368 12.486 5.688 13.292C7.00733 14.0973 8.44467 14.5 10 14.5Z";
var HoverType = /* @__PURE__ */ ((HoverType2) => {
  HoverType2["TRACK_CONFIG_UP_BUTTON"] = "TRACK_CONFIG_UP_BUTTON";
  HoverType2["TRACK_CONFIG_DOWN_BUTTON"] = "TRACK_CONFIG_DOWN_BUTTON";
  HoverType2["TRACK_CONFIG_HIDE_BUTTON"] = "TRACK_CONFIG_HIDE_BUTTON";
  HoverType2["TRACK_CONFIG_SHOW_BUTTON"] = "TRACK_CONFIG_SHOW_BUTTON";
  HoverType2["INSIDE_TRACK_HEADER"] = "INSIDE_TRACK_HEADER";
  HoverType2["INSIDE_TRACK"] = "INSIDE_TRACK";
  HoverType2["OUTSIDE_TRACKS"] = "OUTSIDE_TRACKS";
  HoverType2["ERROR"] = "ERROR";
  return HoverType2;
})(HoverType || {});
var GroupCollapsibleState = /* @__PURE__ */ ((GroupCollapsibleState2) => {
  GroupCollapsibleState2[GroupCollapsibleState2["ALWAYS"] = 0] = "ALWAYS";
  GroupCollapsibleState2[GroupCollapsibleState2["NEVER"] = 1] = "NEVER";
  GroupCollapsibleState2[GroupCollapsibleState2["IF_MULTI_ROW"] = 2] = "IF_MULTI_ROW";
  return GroupCollapsibleState2;
})(GroupCollapsibleState || {});
var FilterAction = /* @__PURE__ */ ((FilterAction2) => {
  FilterAction2["MERGE_FUNCTION"] = "MERGE_FUNCTION";
  FilterAction2["COLLAPSE_FUNCTION"] = "COLLAPSE_FUNCTION";
  FilterAction2["COLLAPSE_REPEATING_DESCENDANTS"] = "COLLAPSE_REPEATING_DESCENDANTS";
  FilterAction2["RESET_CHILDREN"] = "RESET_CHILDREN";
  FilterAction2["UNDO_ALL_ACTIONS"] = "UNDO_ALL_ACTIONS";
  return FilterAction2;
})(FilterAction || {});
var FlameChartBase = Common.ObjectWrapper.eventMixin(
  UI2.Widget.VBox
);
var FlameChart = class extends FlameChartBase {
  flameChartDelegate;
  chartViewport;
  #dataProvider;
  #windowTimes;
  candyStripePattern;
  candyStripePatternGray;
  contextMenu;
  viewportElement;
  canvas;
  context;
  popoverElement;
  markerHighlighElement;
  highlightElement;
  revealDescendantsArrowHighlightElement;
  selectedElement = null;
  rulerEnabled;
  barHeight;
  // Additional space around an entry that is added for operations with entry.
  // It allows for less pecision while selecting/hovering over an entry.
  hitMarginPx;
  textBaseline;
  textPadding;
  highlightedMarkerIndex;
  /**
   * The index of the entry that's hovered (typically), or focused because of searchResult or other reasons.focused via searchResults, or focused by other means.
   * Updated as the cursor moves. Meanwhile `selectedEntryIndex` is the entry that's been clicked.
   **/
  highlightedEntryIndex;
  /**
   * Represents the index of the entry that is selected. For an entry to be
   * selected, it has to be clicked by the user (generally).
   **/
  selectedEntryIndex;
  rawTimelineDataLength;
  markerPositions;
  customDrawnPositions;
  lastMouseOffsetX;
  selectedGroupIndex;
  keyboardFocusedGroup;
  offsetWidth;
  offsetHeight;
  dragStartX;
  dragStartY;
  lastMouseOffsetY;
  #minimumBoundary;
  maxDragOffset;
  timelineLevels;
  visibleLevelOffsets;
  visibleLevels;
  visibleLevelHeights;
  groupOffsets;
  rawTimelineData;
  forceDecorationCache;
  entryColorsCache;
  colorDimmingCache = /* @__PURE__ */ new Map();
  totalTime;
  lastPopoverState;
  dimIndices;
  /** When true, all undimmed entries are outlined. When an array, only those indices are outlined (if not dimmed). */
  dimShouldOutlineUndimmedEntries = false;
  #tooltipPopoverYAdjustment = 0;
  #font;
  #subtitleFont;
  #groupTreeRoot;
  #searchResultEntryIndex = null;
  #inTrackConfigEditMode = false;
  #linkSelectionAnnotationIsInProgress = false;
  // Stored because we cache this value to save extra lookups and layoffs.
  #canvasBoundingClientRect = null;
  #selectedElementOutlineEnabled = true;
  #indexToDrawOverride = /* @__PURE__ */ new Map();
  #persistedGroupConfig = null;
  /**
   * Caches the middle-truncated display names of track header labels to avoid recalculating
   * truncation during draw operations. The cache is invalidated when the panel is resized,
   * when track configuration edit mode is toggled, or when the trace data is reset.
   *
   * The `names` map uses the static `groupIndex` (which is invariant to track reordering)
   * as the key, and maps it to the truncated string drawn on the canvas.
   */
  #urlTruncations = {
    names: /* @__PURE__ */ new Map(),
    lastWidth: 0
  };
  /**
   * Caches entry titles keyed by entry index.
   * Stores `rawText` (untruncated title capped at 200 graphemes, or null), `fullWidth` (measured pixel
   * width of `rawText`), `width` (last truncated bar width in pixels), and `text` (trimmed string or null).
   */
  #entryTitleCache = /* @__PURE__ */ new Map();
  /**
   * Tracks the previous canvas backing store and style layout properties.
   * Backing store dimensions and CSS layout properties are updated independently to avoid reallocating
   * GPU buffers during panning while keeping CSS dimensions in sync when browser zoom changes.
   */
  #lastCanvasDimensions = {
    dpr: 0,
    styleWidth: 0,
    styleHeight: 0
  };
  #boundOnThemeChanged = this.#onThemeChanged.bind(this);
  constructor(dataProvider, flameChartDelegate, optionalConfig = {}, element) {
    super(element, { useShadowDom: true });
    this.#font = `${DEFAULT_FONT_SIZE} ${getFontFamilyForCanvas()}`;
    this.#subtitleFont = `${SUBTITLE_FONT_SIZE_AND_STYLE} ${getFontFamilyForCanvas()}`;
    this.registerRequiredCSS(flameChart_css_default);
    this.registerRequiredCSS(UI2.inspectorCommonStyles);
    this.contentElement.classList.add("flame-chart-main-pane");
    if (typeof optionalConfig.selectedElementOutline === "boolean") {
      this.#selectedElementOutlineEnabled = optionalConfig.selectedElementOutline;
    }
    this.flameChartDelegate = flameChartDelegate;
    let enableCursorElement = true;
    if (typeof optionalConfig.useOverlaysForCursorRuler === "boolean") {
      enableCursorElement = !optionalConfig.useOverlaysForCursorRuler;
    }
    this.chartViewport = new ChartViewport(this, {
      enableCursorElement
    });
    this.chartViewport.show(this.contentElement);
    this.#dataProvider = dataProvider;
    this.viewportElement = this.chartViewport.element;
    this.canvas = this.viewportElement.createChild("canvas", "fill");
    if (optionalConfig.canvasVELogContext) {
      const context = VisualLogging.canvas(optionalConfig.canvasVELogContext).track({
        click: true,
        drag: true,
        hover: true
      });
      this.canvas.setAttribute("jslog", `${context}`);
    }
    this.context = this.canvas.getContext("2d");
    this.candyStripePattern = this.candyStripePatternGray = null;
    this.canvas.tabIndex = 0;
    UI2.ARIAUtils.setLabel(this.canvas, i18nString(UIStrings.flameChart));
    UI2.ARIAUtils.markAsTree(this.canvas);
    this.setDefaultFocusedElement(this.canvas);
    this.canvas.classList.add("flame-chart-canvas");
    this.canvas.addEventListener("mousemove", this.onMouseMove.bind(this), false);
    this.canvas.addEventListener("mouseout", this.onMouseOut.bind(this), false);
    this.canvas.addEventListener("click", this.onClick.bind(this), false);
    this.canvas.addEventListener("dblclick", this.#onDblClick.bind(this), false);
    this.canvas.addEventListener("keydown", this.onKeyDown.bind(this), false);
    this.canvas.addEventListener("contextmenu", this.onContextMenu.bind(this), false);
    this.popoverElement = optionalConfig.tooltipElement || this.viewportElement.createChild("div", "flame-chart-entry-info");
    this.markerHighlighElement = this.viewportElement.createChild("div", "flame-chart-marker-highlight-element");
    this.highlightElement = this.viewportElement.createChild("div", "flame-chart-highlight-element");
    this.revealDescendantsArrowHighlightElement = this.viewportElement.createChild("div", "reveal-descendants-arrow-highlight-element");
    if (this.#selectedElementOutlineEnabled) {
      this.selectedElement = this.viewportElement.createChild("div", "flame-chart-selected-element");
    }
    this.canvas.addEventListener("focus", () => {
      this.dispatchEventToListeners("CanvasFocused" /* CANVAS_FOCUSED */);
    }, false);
    UI2.UIUtils.installDragHandle(
      this.viewportElement,
      this.startDragging.bind(this),
      this.dragging.bind(this),
      this.endDragging.bind(this),
      null
    );
    this.rulerEnabled = true;
    this.barHeight = 17;
    this.hitMarginPx = 3;
    this.textBaseline = 5;
    this.textPadding = 5;
    this.chartViewport.setWindowTimes(
      dataProvider.minimumBoundary(),
      dataProvider.minimumBoundary() + dataProvider.totalTime()
    );
    this.highlightedMarkerIndex = -1;
    this.highlightedEntryIndex = -1;
    this.selectedEntryIndex = -1;
    this.#searchResultEntryIndex = null;
    this.rawTimelineDataLength = 0;
    this.markerPositions = /* @__PURE__ */ new Map();
    this.customDrawnPositions = /* @__PURE__ */ new Map();
    this.lastMouseOffsetX = 0;
    this.selectedGroupIndex = -1;
    this.lastPopoverState = {
      entryIndex: -1,
      groupIndex: -1,
      hiddenEntriesPopover: false
    };
    this.keyboardFocusedGroup = -1;
  }
  #onThemeChanged() {
    this.#entryTitleCache.clear();
    this.scheduleUpdate();
  }
  wasShown() {
    super.wasShown();
    ThemeSupport5.ThemeSupport.instance().addEventListener(
      ThemeSupport5.ThemeChangeEvent.eventName,
      this.#boundOnThemeChanged
    );
  }
  willHide() {
    ThemeSupport5.ThemeSupport.instance().removeEventListener(
      ThemeSupport5.ThemeChangeEvent.eventName,
      this.#boundOnThemeChanged
    );
    this.hideHighlight();
    super.willHide();
  }
  canvasBoundingClientRect() {
    if (this.#canvasBoundingClientRect && this.#canvasBoundingClientRect.width > 0 && this.#canvasBoundingClientRect.height > 0) {
      return this.#canvasBoundingClientRect;
    }
    this.#canvasBoundingClientRect = this.canvas.getBoundingClientRect();
    return this.#canvasBoundingClientRect;
  }
  verticalScrollBarVisible() {
    return this.chartViewport.verticalScrollBarVisible();
  }
  /**
   * In some cases we need to manually adjust the positioning of the tooltip
   * vertically to account for the fact that it might be rendered not relative
   * to just this flame chart. This is true of the main flame chart in the
   * Performance Panel where the element is rendered in a higher-stack container
   * and we need to manually adjust its Y position to correctly put the tooltip
   * in the right place.
   */
  setTooltipYPixelAdjustment(y) {
    if (y === this.#tooltipPopoverYAdjustment) {
      return;
    }
    this.#tooltipPopoverYAdjustment = y;
    if (this.popoverElement.children.length) {
      this.updatePopoverOffset();
    }
  }
  setBarHeight(value) {
    this.barHeight = value;
  }
  setTextBaseline(value) {
    this.textBaseline = value;
  }
  setTextPadding(value) {
    this.textPadding = value;
  }
  enableRuler(enable) {
    this.rulerEnabled = enable;
  }
  alwaysShowVerticalScroll() {
    this.chartViewport.alwaysShowVerticalScroll();
  }
  disableRangeSelection() {
    this.chartViewport.disableRangeSelection();
  }
  get dataProvider() {
    return this.#dataProvider;
  }
  set dataProvider(dataProvider) {
    this.setDataProvider(dataProvider);
  }
  setDataProvider(dataProvider) {
    if (this.#dataProvider === dataProvider) {
      return;
    }
    this.#dataProvider = dataProvider;
    this.reset();
    if (this.#windowTimes) {
      this.chartViewport.setWindowTimes(this.#windowTimes.min, this.#windowTimes.max, this.#windowTimes.animate);
    } else {
      this.chartViewport.setWindowTimes(
        dataProvider.minimumBoundary(),
        dataProvider.minimumBoundary() + dataProvider.totalTime()
      );
    }
    this.scheduleUpdate();
  }
  get delegate() {
    return this.flameChartDelegate;
  }
  set delegate(flameChartDelegate) {
    this.setDelegate(flameChartDelegate);
  }
  setDelegate(flameChartDelegate) {
    this.flameChartDelegate = flameChartDelegate;
  }
  #shouldDimEvent(entryIndex) {
    if (this.dimIndices) {
      return this.dimIndices[entryIndex] !== 0;
    }
    return false;
  }
  /**
   * Returns true only if dimming is active, but not for this specific entry.
   * Also checks `dimShouldOutlineUndimmedEntries`.
   */
  #shouldOutlineEvent(entryIndex) {
    if (!this.isDimming() || this.#shouldDimEvent(entryIndex)) {
      return false;
    }
    if (ArrayBuffer.isView(this.dimShouldOutlineUndimmedEntries)) {
      return this.dimShouldOutlineUndimmedEntries[entryIndex] !== 0;
    }
    return this.dimShouldOutlineUndimmedEntries;
  }
  /**
   * Returns a contiguous boolean array for quick lookup during drawing.
   */
  #createTypedIndexArray(indices, inclusive) {
    const typedIndices = new Uint8Array(this.rawTimelineDataLength);
    if (inclusive) {
      for (const index of indices) {
        typedIndices[index] = 1;
      }
    } else {
      typedIndices.fill(1);
      for (const index of indices) {
        typedIndices[index] = 0;
      }
    }
    return typedIndices;
  }
  enableDimming(entryIndices, inclusive, outline) {
    this.dimIndices = this.#createTypedIndexArray(entryIndices, inclusive);
    this.dimShouldOutlineUndimmedEntries = Array.isArray(outline) ? this.#createTypedIndexArray(outline, true) : outline;
    this.draw();
  }
  disableDimming() {
    this.dimIndices = null;
    this.dimShouldOutlineUndimmedEntries = false;
    this.draw();
  }
  isDimming() {
    return Boolean(this.dimIndices);
  }
  #transformColor(entryIndex, color) {
    if (!color) {
      return "";
    }
    if (this.#shouldDimEvent(entryIndex)) {
      let dimmed = this.colorDimmingCache.get(color);
      if (dimmed) {
        return dimmed;
      }
      const parsedColor = Common.Color.parse(color);
      dimmed = parsedColor ? parsedColor.asLegacyColor().grayscale().asString() : "lightgrey";
      this.colorDimmingCache.set(color, dimmed);
      return dimmed;
    }
    return color;
  }
  getColorForEntry(entryIndex) {
    if (!this.entryColorsCache) {
      return "";
    }
    return this.#transformColor(entryIndex, this.entryColorsCache[entryIndex]);
  }
  highlightEntry(entryIndex) {
    if (this.highlightedEntryIndex === entryIndex) {
      return;
    }
    if (!this.dataProvider.entryColor(entryIndex)) {
      return;
    }
    this.highlightedEntryIndex = entryIndex;
    this.updateElementPosition(this.highlightElement, this.highlightedEntryIndex);
    this.dispatchEventToListeners("EntryHovered" /* ENTRY_HOVERED */, entryIndex);
  }
  hideHighlight() {
    if (this.#searchResultEntryIndex === null) {
      this.#renderPopover(nothing);
      this.lastPopoverState = {
        entryIndex: -1,
        groupIndex: -1,
        hiddenEntriesPopover: false
      };
    }
    if (this.highlightedEntryIndex === -1) {
      return;
    }
    this.highlightedEntryIndex = -1;
    this.updateElementPosition(this.highlightElement, this.highlightedEntryIndex);
    this.dispatchEventToListeners("EntryHovered" /* ENTRY_HOVERED */, -1);
  }
  createCandyStripePattern(color) {
    const size = 17;
    const candyStripeCanvas = document.createElement("canvas");
    candyStripeCanvas.width = size;
    candyStripeCanvas.height = size;
    const ctx = candyStripeCanvas.getContext("2d", { willReadFrequently: true });
    ctx.translate(size * 0.5, size * 0.5);
    ctx.rotate(Math.PI * 0.25);
    ctx.translate(-size * 0.5, -size * 0.5);
    ctx.fillStyle = color;
    for (let x = -size; x < size * 2; x += 3) {
      ctx.fillRect(x, -size, 1, size * 3);
    }
    return ctx.createPattern(candyStripeCanvas, "repeat");
  }
  /**
   * Synchronizes canvas backing store resolution and CSS layout dimensions with the current container size and device pixel ratio.
   * Backing store dimensions and CSS layout properties are updated independently to avoid reallocating GPU buffers during panning
   * while keeping CSS dimensions in sync when browser zoom changes.
   */
  resetCanvas() {
    const ratio = window.devicePixelRatio;
    if (this.#lastCanvasDimensions.dpr !== ratio) {
      this.#entryTitleCache.clear();
      this.#urlTruncations.names.clear();
      this.#lastCanvasDimensions.dpr = ratio;
    }
    const width = Math.round(this.offsetWidth * ratio);
    const height = Math.round(this.offsetHeight * ratio);
    if (this.canvas.width !== width) {
      this.canvas.width = width;
    }
    if (this.canvas.height !== height) {
      this.canvas.height = height;
    }
    const styleWidth = width / ratio;
    if (this.#lastCanvasDimensions.styleWidth !== styleWidth) {
      this.canvas.style.width = `${styleWidth}px`;
      this.#lastCanvasDimensions.styleWidth = styleWidth;
    }
    const styleHeight = height / ratio;
    if (this.#lastCanvasDimensions.styleHeight !== styleHeight) {
      this.canvas.style.height = `${styleHeight}px`;
      this.#lastCanvasDimensions.styleHeight = styleHeight;
    }
  }
  viewportDragStarted() {
    this.viewportElement.style.cursor = "";
  }
  windowChanged(startTime, endTime, animate) {
    this.flameChartDelegate.windowChanged(startTime, endTime, animate);
  }
  updateRangeSelection(startTime, endTime) {
    this.flameChartDelegate.updateRangeSelection(startTime, endTime);
  }
  setSize(width, height) {
    this.offsetWidth = width;
    this.offsetHeight = height;
  }
  startDragging(event) {
    this.hideHighlight();
    this.maxDragOffset = 0;
    this.dragStartX = event.pageX;
    this.dragStartY = event.pageY;
    return true;
  }
  dragging(event) {
    const dx = event.pageX - this.dragStartX;
    const dy = event.pageY - this.dragStartY;
    this.maxDragOffset = Math.max(this.maxDragOffset, Math.sqrt(dx * dx + dy * dy));
  }
  endDragging(_event) {
    this.updateHighlight();
  }
  timelineData(rebuild) {
    if (!this.dataProvider) {
      return null;
    }
    const timelineData = this.dataProvider.timelineData(rebuild);
    if (timelineData !== this.rawTimelineData || timelineData && timelineData.entryStartTimes.length !== this.rawTimelineDataLength) {
      this.processTimelineData(timelineData);
    }
    return this.rawTimelineData || null;
  }
  revealEntryVertically(entryIndex) {
    const timelineData = this.timelineData();
    if (!timelineData) {
      return;
    }
    const level = timelineData.entryLevels[entryIndex];
    this.chartViewport.setScrollOffset(this.levelToOffset(level), this.levelHeight(level), true);
  }
  revealEntry(entryIndex) {
    const timelineData = this.timelineData();
    if (!timelineData) {
      return;
    }
    const timeLeft = this.chartViewport.windowLeftTime();
    const timeRight = this.chartViewport.windowRightTime();
    const entryStartTime = timelineData.entryStartTimes[entryIndex];
    let entryTotalTime = timelineData.entryTotalTimes[entryIndex];
    if (Number.isNaN(entryTotalTime)) {
      entryTotalTime = 1;
    }
    const entryEndTime = entryStartTime + entryTotalTime;
    let minEntryTimeWindow = Math.min(entryTotalTime, timeRight - timeLeft);
    const level = timelineData.entryLevels[entryIndex];
    this.chartViewport.setScrollOffset(this.levelToOffset(level), this.levelHeight(level));
    const minVisibleWidthPx = 30;
    const futurePixelToTime = (timeRight - timeLeft) / this.offsetWidth;
    minEntryTimeWindow = Math.max(minEntryTimeWindow, futurePixelToTime * minVisibleWidthPx);
    if (timeLeft > entryEndTime) {
      const delta = timeLeft - entryEndTime + minEntryTimeWindow;
      this.windowChanged(
        timeLeft - delta,
        timeRight - delta,
        /* animate */
        true
      );
    } else if (timeRight < entryStartTime) {
      const delta = entryStartTime - timeRight + minEntryTimeWindow;
      this.windowChanged(
        timeLeft + delta,
        timeRight + delta,
        /* animate */
        true
      );
    }
  }
  setWindowTimes(startTime, endTime, animate) {
    this.chartViewport.setWindowTimes(startTime, endTime, animate);
    this.updateHighlight();
  }
  get windowTimes() {
    return {
      min: this.minimumBoundary(),
      max: this.maximumBoundary()
    };
  }
  set windowTimes(windowTimes) {
    this.#windowTimes = windowTimes;
    this.setWindowTimes(windowTimes.min, windowTimes.max, windowTimes.animate);
  }
  performUpdate() {
    this.update();
  }
  /**
   * Handle the mouse move event. The handle priority will be:
   *   1. Track configuration icons -> show tooltip for the icons
   *   2. Inside a track header -> mouse style will be a "pointer", indicating track can be focused
   *   3. Inside a track -> update the highlight of hovered event
   */
  onMouseMove(mouseEvent) {
    this.#searchResultEntryIndex = null;
    this.lastMouseOffsetX = mouseEvent.offsetX;
    this.lastMouseOffsetY = mouseEvent.offsetY;
    if (!this.enabled()) {
      return;
    }
    if (this.chartViewport.isDragging()) {
      return;
    }
    const timeMilliSeconds = Trace.Types.Timing.Milli(this.chartViewport.pixelToTime(mouseEvent.offsetX));
    this.dispatchEventToListeners("MouseMove" /* MOUSE_MOVE */, {
      mouseEvent,
      timeInMicroSeconds: Trace.Helpers.Timing.milliToMicro(timeMilliSeconds)
    });
    const { groupIndex, hoverType } = this.coordinatesToGroupIndexAndHoverType(mouseEvent.offsetX, mouseEvent.offsetY);
    switch (hoverType) {
      case "TRACK_CONFIG_UP_BUTTON" /* TRACK_CONFIG_UP_BUTTON */:
      case "TRACK_CONFIG_DOWN_BUTTON" /* TRACK_CONFIG_DOWN_BUTTON */:
      case "TRACK_CONFIG_HIDE_BUTTON" /* TRACK_CONFIG_HIDE_BUTTON */:
      case "TRACK_CONFIG_SHOW_BUTTON" /* TRACK_CONFIG_SHOW_BUTTON */: {
        this.hideHighlight();
        this.viewportElement.style.cursor = "pointer";
        const iconTooltipElement = this.#prepareIconInfo(groupIndex, hoverType);
        if (iconTooltipElement) {
          this.#renderPopover(iconTooltipElement);
          this.updatePopoverOffset();
        }
        return;
      }
      case "INSIDE_TRACK_HEADER" /* INSIDE_TRACK_HEADER */:
        this.updateHighlight();
        this.viewportElement.style.cursor = "pointer";
        return;
      case "INSIDE_TRACK" /* INSIDE_TRACK */:
      case "OUTSIDE_TRACKS" /* OUTSIDE_TRACKS */:
        this.updateHighlight();
        return;
      case "ERROR" /* ERROR */:
        return;
      default:
        Platform2.assertNever(hoverType, `Invalid hovering type: ${hoverType}`);
    }
  }
  #prepareIconInfo(groupIndex, iconType) {
    const group = this.rawTimelineData?.groups[groupIndex];
    if (!group) {
      return null;
    }
    const maxTitleChars = 20;
    const displayName = Platform2.StringUtilities.trimMiddle(group.name, maxTitleChars);
    let iconTooltip = "";
    switch (iconType) {
      case "TRACK_CONFIG_UP_BUTTON" /* TRACK_CONFIG_UP_BUTTON */:
        iconTooltip = `Move ${displayName} track up`;
        break;
      case "TRACK_CONFIG_DOWN_BUTTON" /* TRACK_CONFIG_DOWN_BUTTON */:
        iconTooltip = `Move ${displayName} track down`;
        break;
      case "TRACK_CONFIG_HIDE_BUTTON" /* TRACK_CONFIG_HIDE_BUTTON */:
        if (this.groupIsLastVisibleTopLevel(groupIndex)) {
          iconTooltip = "Can not hide the last top level track";
        } else {
          iconTooltip = `Hide ${displayName} track`;
        }
        break;
      case "TRACK_CONFIG_SHOW_BUTTON" /* TRACK_CONFIG_SHOW_BUTTON */:
        iconTooltip = `Show ${displayName} track`;
        break;
      default:
        return null;
    }
    const element = document.createElement("div");
    element.createChild("span", "popoverinfo-title").textContent = iconTooltip;
    return element;
  }
  updateHighlight() {
    const entryIndex = this.coordinatesToEntryIndex(this.lastMouseOffsetX, this.lastMouseOffsetY);
    this.updateHiddenChildrenArrowHighlighPosition(entryIndex);
    if (entryIndex === -1) {
      this.hideHighlight();
      const { groupIndex, hoverType } = this.coordinatesToGroupIndexAndHoverType(this.lastMouseOffsetX, this.lastMouseOffsetY);
      if (hoverType === "INSIDE_TRACK_HEADER" /* INSIDE_TRACK_HEADER */) {
        this.#updatePopoverForGroup(groupIndex);
      }
      if (groupIndex >= 0 && this.rawTimelineData?.groups?.[groupIndex].selectable) {
        this.viewportElement.style.cursor = "pointer";
      } else {
        this.viewportElement.style.cursor = "default";
      }
      return;
    }
    if (this.chartViewport.isDragging()) {
      return;
    }
    this.#updatePopoverForEntry(entryIndex);
    this.viewportElement.style.cursor = this.dataProvider.canJumpToEntry(entryIndex) ? "pointer" : "default";
    this.highlightEntry(entryIndex);
  }
  onMouseOut() {
    this.lastMouseOffsetX = -1;
    this.lastMouseOffsetY = -1;
    this.hideHighlight();
  }
  showPopoverForSearchResult(selectedSearchResult) {
    this.#searchResultEntryIndex = selectedSearchResult;
    this.#updatePopoverForEntry(selectedSearchResult);
  }
  #updatePopoverForEntry(entryIndex) {
    const isMouseOverRevealChildrenArrow = entryIndex !== null && this.isMouseOverRevealChildrenArrow(this.lastMouseOffsetX, entryIndex);
    if (entryIndex === this.lastPopoverState.entryIndex && isMouseOverRevealChildrenArrow === this.lastPopoverState.hiddenEntriesPopover) {
      return this.updatePopoverOffset();
    }
    const data = this.timelineData();
    if (!data) {
      return;
    }
    const group = data.groups.at(this.selectedGroupIndex);
    const popoverElement = isMouseOverRevealChildrenArrow && group ? this.dataProvider.preparePopoverForCollapsedArrow?.(entryIndex) : entryIndex !== null && this.dataProvider.preparePopoverElement(entryIndex);
    if (popoverElement) {
      this.updatePopoverContents(popoverElement);
    }
    this.lastPopoverState = {
      entryIndex,
      groupIndex: -1,
      hiddenEntriesPopover: isMouseOverRevealChildrenArrow
    };
  }
  #renderPopover(content) {
    render(html`${content}`, this.popoverElement);
  }
  updatePopoverContents(popoverElement) {
    this.#renderPopover(popoverElement);
    this.updatePopoverOffset();
    this.lastPopoverState.entryIndex = -1;
  }
  updateMouseOffset(mouseX, mouseY) {
    this.lastMouseOffsetX = mouseX;
    this.lastMouseOffsetY = mouseY;
  }
  #updatePopoverForGroup(groupIndex) {
    if (groupIndex === this.lastPopoverState.groupIndex) {
      return this.updatePopoverOffset();
    }
    const data = this.timelineData();
    if (!data) {
      this.#renderPopover(nothing);
      return;
    }
    const group = data.groups.at(groupIndex);
    if (!group) {
      this.#renderPopover(nothing);
      return;
    }
    const fullTrackName = group.fullTrackName;
    if (fullTrackName) {
      this.#renderPopover(fullTrackName);
      this.updatePopoverOffset();
    } else {
      this.#renderPopover(nothing);
    }
    this.lastPopoverState = {
      groupIndex,
      entryIndex: -1,
      hiddenEntriesPopover: false
    };
  }
  updatePopoverOffset() {
    let mouseX = this.lastMouseOffsetX;
    let mouseY = this.lastMouseOffsetY;
    if (this.#searchResultEntryIndex !== null) {
      const coordinate = this.entryIndexToCoordinates(this.selectedEntryIndex);
      const { x: canvasViewportOffsetX, y: canvasViewportOffsetY } = this.canvas.getBoundingClientRect();
      mouseX = coordinate?.x ? coordinate.x - canvasViewportOffsetX : mouseX;
      mouseY = coordinate?.y ? coordinate.y - canvasViewportOffsetY : mouseY;
    }
    const parentWidth = this.popoverElement.parentElement ? this.popoverElement.parentElement.clientWidth : 0;
    const parentHeight = this.popoverElement.parentElement ? this.popoverElement.parentElement.clientHeight : 0;
    const infoWidth = this.popoverElement.clientWidth;
    const infoHeight = this.popoverElement.clientHeight;
    const offsetX = 10;
    const offsetY = 6 + this.#tooltipPopoverYAdjustment;
    const { x, y } = calculatePopoverOffset({
      mouseX,
      mouseY,
      parentWidth,
      parentHeight,
      infoWidth,
      infoHeight,
      offsetX,
      offsetY
    });
    this.popoverElement.style.left = x + "px";
    this.popoverElement.style.top = y + "px";
  }
  /**
   * Handle double mouse click event in flame chart.
   */
  #onDblClick(mouseEvent) {
    this.focus();
    const { groupIndex } = this.coordinatesToGroupIndexAndHoverType(mouseEvent.offsetX, mouseEvent.offsetY);
    if (this.highlightedEntryIndex !== -1) {
      this.#selectGroup(groupIndex);
      this.dispatchEventToListeners(
        "EntryLabelAnnotationAdded" /* ENTRY_LABEL_ANNOTATION_ADDED */,
        { entryIndex: this.highlightedEntryIndex, withLinkCreationButton: true }
      );
      const flameChartView = this.flameChartDelegate.containingElement?.();
      if (flameChartView) {
        VisualLogging.logClick(flameChartView, mouseEvent, { doubleClick: true });
      }
    }
  }
  /**
   * Handle mouse click event in flame chart
   *
   * And the handle priority will be:
   * 1. Track configuration icons -> Config a track
   * 1.1 if it's edit mode ignore others.
   * 2. Inside a track header -> Select and Expand/Collapse a track
   * 3. Inside a track -> Select a track
   * 3.1 shift + click -> Select the time range of clicked event
   * 3.2 click -> update highlight (handle in other functions)
   */
  onClick(mouseEvent) {
    this.focus();
    const clickThreshold = 5;
    if (this.maxDragOffset > clickThreshold) {
      return;
    }
    const { groupIndex, hoverType } = this.coordinatesToGroupIndexAndHoverType(mouseEvent.offsetX, mouseEvent.offsetY);
    switch (hoverType) {
      case "TRACK_CONFIG_UP_BUTTON" /* TRACK_CONFIG_UP_BUTTON */:
        this.moveGroupUp(groupIndex);
        return;
      case "TRACK_CONFIG_DOWN_BUTTON" /* TRACK_CONFIG_DOWN_BUTTON */:
        this.moveGroupDown(groupIndex);
        return;
      case "TRACK_CONFIG_HIDE_BUTTON" /* TRACK_CONFIG_HIDE_BUTTON */:
        if (this.groupIsLastVisibleTopLevel(groupIndex)) {
          return;
        }
        this.hideGroup(groupIndex);
        return;
      case "TRACK_CONFIG_SHOW_BUTTON" /* TRACK_CONFIG_SHOW_BUTTON */:
        this.showGroup(groupIndex);
        return;
      case "INSIDE_TRACK_HEADER" /* INSIDE_TRACK_HEADER */:
        this.#selectGroup(groupIndex);
        this.toggleGroupExpand(groupIndex);
        return;
      case "INSIDE_TRACK" /* INSIDE_TRACK */:
      case "OUTSIDE_TRACKS" /* OUTSIDE_TRACKS */: {
        this.#selectGroup(groupIndex);
        const timelineData = this.timelineData();
        if (mouseEvent.shiftKey && this.highlightedEntryIndex !== -1 && timelineData) {
          const start = timelineData.entryStartTimes[this.highlightedEntryIndex];
          const end = start + timelineData.entryTotalTimes[this.highlightedEntryIndex];
          this.chartViewport.setRangeSelection(start, end);
        } else {
          this.chartViewport.onClick(mouseEvent);
          this.dispatchEventToListeners("EntryInvoked" /* ENTRY_INVOKED */, this.highlightedEntryIndex);
        }
        return;
      }
    }
  }
  setLinkSelectionAnnotationIsInProgress(inProgress) {
    this.#linkSelectionAnnotationIsInProgress = inProgress;
  }
  #selectGroup(groupIndex) {
    if (groupIndex < 0 || this.selectedGroupIndex === groupIndex) {
      return;
    }
    if (!this.rawTimelineData) {
      return;
    }
    const groups = this.rawTimelineData.groups;
    if (!groups) {
      return;
    }
    this.keyboardFocusedGroup = groupIndex;
    if (!this.#linkSelectionAnnotationIsInProgress) {
      this.scrollGroupIntoView(groupIndex);
    }
    const groupName = groups[groupIndex].name;
    if (!groups[groupIndex].selectable) {
      this.deselectAllGroups();
      UI2.ARIAUtils.LiveAnnouncer.alert(i18nString(UIStrings.sHovered, { PH1: groupName }));
    } else {
      this.selectedGroupIndex = groupIndex;
      this.flameChartDelegate.updateSelectedGroup(this, groups[groupIndex]);
      this.draw();
      UI2.ARIAUtils.LiveAnnouncer.alert(i18nString(UIStrings.sSelected, { PH1: groupName }));
    }
  }
  deselectAllGroups() {
    this.selectedGroupIndex = -1;
    this.flameChartDelegate.updateSelectedGroup(this, null);
    this.draw();
  }
  deselectAllEntries() {
    this.selectedEntryIndex = -1;
    this.rawTimelineData?.emptyInitiators();
    this.draw();
  }
  isGroupFocused(index) {
    return index === this.selectedGroupIndex || index === this.keyboardFocusedGroup;
  }
  scrollGroupIntoView(index) {
    if (index < 0) {
      return;
    }
    if (!this.rawTimelineData) {
      return;
    }
    const groups = this.rawTimelineData.groups;
    const groupOffsets = this.groupOffsets;
    if (!groupOffsets || !groups) {
      return;
    }
    const groupTop = groupOffsets[index];
    let nextOffset = groupOffsets[index + 1];
    if (index === groups.length - 1) {
      nextOffset += groups[index].style.padding;
    }
    const scrollTop = index === 0 ? 0 : groupTop;
    const scrollHeight = Math.min(nextOffset - scrollTop, this.chartViewport.chartHeight());
    this.chartViewport.setScrollOffset(scrollTop, scrollHeight);
  }
  /**
   * Toggle a group's expanded state.
   * @param groupIndex the index of this group in the timelineData.groups
   * array. Note that this is the array index, and not the startLevel of the
   * group.
   */
  toggleGroupExpand(groupIndex) {
    if (groupIndex < 0 || !this.isGroupCollapsible(groupIndex)) {
      return;
    }
    if (!this.rawTimelineData?.groups) {
      return;
    }
    this.expandGroup(
      groupIndex,
      !this.rawTimelineData.groups[groupIndex].expanded
      /* setExpanded */
    );
  }
  blurCanvasForTesting() {
    this.canvas.blur();
  }
  bulkExpandGroups(indexes) {
    if (indexes.length === 0) {
      return;
    }
    if (!this.rawTimelineData) {
      return;
    }
    const groups = this.rawTimelineData.groups;
    if (!groups) {
      return;
    }
    let didUpdate = false;
    for (const index of indexes) {
      if (!this.isGroupCollapsible(index) || groups[index].expanded) {
        continue;
      }
      didUpdate = true;
      groups[index].expanded = true;
    }
    if (didUpdate) {
      this.#updateAfterGroupExpansionChange();
    }
  }
  #updateAfterGroupExpansionChange() {
    this.updateLevelPositions();
    this.updateHeight();
    this.draw();
    this.#notifyProviderOfConfigurationChange();
  }
  expandGroup(groupIndex, setExpanded = true, propagatedExpand = false) {
    if (groupIndex < 0 || !this.isGroupCollapsible(groupIndex)) {
      return;
    }
    if (!this.rawTimelineData) {
      return;
    }
    const groups = this.rawTimelineData.groups;
    if (!groups) {
      return;
    }
    const group = groups[groupIndex];
    if (!setExpanded) {
      const timelineData = this.timelineData();
      if (timelineData) {
        const level = timelineData.entryLevels[this.selectedEntryIndex];
        if (this.selectedEntryIndex >= 0 && level >= group.startLevel && (groupIndex >= groups.length - 1 || groups[groupIndex + 1].startLevel > level)) {
          this.selectedEntryIndex = -1;
          this.rawTimelineData.emptyInitiators();
        }
      }
    }
    if (group.expanded === setExpanded) {
      return;
    }
    group.expanded = setExpanded;
    this.#updateAfterGroupExpansionChange();
    this.scrollGroupIntoView(groupIndex);
    if (!propagatedExpand) {
      const groupName = groups[groupIndex].name;
      const content = group.expanded ? i18nString(UIStrings.sExpanded, { PH1: groupName }) : i18nString(UIStrings.sCollapsed, { PH1: groupName });
      UI2.ARIAUtils.LiveAnnouncer.alert(content);
    }
  }
  moveGroupUp(groupIndex) {
    if (groupIndex < 0) {
      return;
    }
    if (!this.rawTimelineData?.groups) {
      return;
    }
    if (!this.#groupTreeRoot) {
      return;
    }
    for (let i = 0; i < this.#groupTreeRoot.children.length; i++) {
      const child = this.#groupTreeRoot.children[i];
      if (child.index === groupIndex) {
        if (i >= 1) {
          this.#groupTreeRoot.children[i] = this.#groupTreeRoot.children[i - 1];
          this.#groupTreeRoot.children[i - 1] = child;
          break;
        }
      }
    }
    this.updateLevelPositions();
    this.updateHighlight();
    this.updateHeight();
    this.draw();
    this.#notifyProviderOfConfigurationChange();
  }
  #notifyProviderOfConfigurationChange() {
    if (!this.#groupTreeRoot) {
      return;
    }
    if (!this.dataProvider.handleTrackConfigurationChange) {
      return;
    }
    const groups = this.rawTimelineData?.groups;
    if (!groups) {
      return;
    }
    const sortedGroupIndexes = this.#getVisualOrderOfGroupIndexes(this.#groupTreeRoot);
    this.dataProvider.handleTrackConfigurationChange(groups, sortedGroupIndexes);
  }
  /**
   * Walks the tree in DFS to generate the visual order of the groups.
   */
  #getVisualOrderOfGroupIndexes(root) {
    const sortedGroupIndexes = [];
    function traverse(node) {
      if (node.index !== -1) {
        sortedGroupIndexes.push(node.index);
      }
      for (const child of node.children) {
        traverse(child);
      }
    }
    traverse(root);
    return sortedGroupIndexes;
  }
  moveGroupDown(groupIndex) {
    if (groupIndex < 0) {
      return;
    }
    if (!this.rawTimelineData?.groups) {
      return;
    }
    if (!this.#groupTreeRoot) {
      return;
    }
    for (let i = 0; i < this.#groupTreeRoot.children.length; i++) {
      const child = this.#groupTreeRoot.children[i];
      if (child.index === groupIndex) {
        if (i <= this.#groupTreeRoot.children.length - 2) {
          this.#groupTreeRoot.children[i] = this.#groupTreeRoot.children[i + 1];
          this.#groupTreeRoot.children[i + 1] = child;
          break;
        }
      }
    }
    this.updateLevelPositions();
    this.updateHighlight();
    this.updateHeight();
    this.draw();
    this.#notifyProviderOfConfigurationChange();
  }
  hideGroup(groupIndex) {
    this.#toggleGroupHiddenState(
      groupIndex,
      /* hidden= */
      true
    );
  }
  showGroup(groupIndex) {
    this.#toggleGroupHiddenState(
      groupIndex,
      /* hidden= */
      false
    );
  }
  showAllGroups() {
    if (!this.rawTimelineData?.groups) {
      return;
    }
    for (const group of this.rawTimelineData.groups) {
      group.hidden = false;
    }
    this.updateLevelPositions();
    this.updateHighlight();
    this.updateHeight();
    this.draw();
    this.#notifyProviderOfConfigurationChange();
    this.scrollGroupIntoView(0);
  }
  #toggleGroupHiddenState(groupIndex, hidden) {
    if (groupIndex < 0) {
      return;
    }
    if (!this.rawTimelineData?.groups) {
      return;
    }
    const groups = this.rawTimelineData.groups;
    if (!groups) {
      return;
    }
    const group = groups[groupIndex];
    group.hidden = hidden;
    this.updateLevelPositions();
    this.updateHighlight();
    this.updateHeight();
    this.draw();
    this.#notifyProviderOfConfigurationChange();
  }
  modifyTree(treeAction, index) {
    const data = this.timelineData();
    if (!data || !this.dataProvider.modifyTree) {
      return;
    }
    this.dataProvider.modifyTree(treeAction, index);
    this.update();
  }
  #buildExitEditModeContextMenu(event) {
    if (this.#inTrackConfigEditMode === false) {
      return;
    }
    this.contextMenu = new UI2.ContextMenu.ContextMenu(event);
    const label = i18nString(UIStrings.exitTrackConfigurationMode);
    this.contextMenu.defaultSection().appendItem(label, () => {
      this.#exitEditMode();
    }, {
      jslogContext: "track-configuration-exit"
    });
    void this.contextMenu.show();
  }
  #buildTrackHeaderContextMenu(event, groupIndex) {
    const data = this.timelineData();
    if (!data) {
      return;
    }
    const group = data.groups.at(groupIndex);
    if (!group) {
      return;
    }
    this.contextMenu = new UI2.ContextMenu.ContextMenu(event);
    this.contextMenu.defaultSection().appendItem(i18nString(UIStrings.copyTrackName), () => {
      Host2.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(group.name);
    }, {
      jslogContext: "timeline.copy-track-name"
    });
    if (group.url) {
      this.contextMenu.defaultSection().appendItem(i18nString(UIStrings.copyTrackUrl), () => {
        Host2.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(group.url);
      }, {
        jslogContext: "timeline.copy-track-url"
      });
    }
    if (this.#hasTrackConfigurationMode()) {
      this.contextMenu.defaultSection().appendSeparator();
      const label = i18nString(UIStrings.enterTrackConfigurationMode);
      this.contextMenu.defaultSection().appendItem(label, () => {
        this.enterTrackConfigurationMode();
      }, {
        jslogContext: "track-configuration-enter"
      });
    }
    void this.contextMenu.show();
  }
  #hasTrackConfigurationMode() {
    return Boolean(this.dataProvider.hasTrackConfigurationMode?.());
  }
  onContextMenu(event) {
    const { groupIndex, hoverType } = this.coordinatesToGroupIndexAndHoverType(event.offsetX, event.offsetY);
    if (this.#inTrackConfigEditMode) {
      this.#buildExitEditModeContextMenu(event);
      return;
    }
    if (hoverType === "INSIDE_TRACK_HEADER" /* INSIDE_TRACK_HEADER */) {
      this.#buildTrackHeaderContextMenu(event, groupIndex);
      return;
    }
    const isFakedFromKeyboardPress = event.detail === KEYBOARD_FAKED_CONTEXT_MENU_DETAIL;
    const entryIndexToUse = isFakedFromKeyboardPress ? this.selectedEntryIndex : this.highlightedEntryIndex;
    if (entryIndexToUse === -1) {
      return;
    }
    if (!isFakedFromKeyboardPress) {
      this.dispatchEventToListeners("EntryInvoked" /* ENTRY_INVOKED */, entryIndexToUse);
      this.setSelectedEntry(entryIndexToUse);
      this.#selectGroup(groupIndex);
    }
    this.contextMenu = this.dataProvider.customizedContextMenu?.(event, this.selectedEntryIndex, groupIndex) ?? new UI2.ContextMenu.ContextMenu(event);
    const annotationSection = this.contextMenu.annotationSection();
    annotationSection.appendItem(i18nString(UIStrings.labelEntry), () => {
      this.dispatchEventToListeners(
        "EntryLabelAnnotationAdded" /* ENTRY_LABEL_ANNOTATION_ADDED */,
        { entryIndex: this.selectedEntryIndex, withLinkCreationButton: false }
      );
    }, {
      jslogContext: "timeline.annotations.create-entry-label"
    });
    annotationSection.appendItem(i18nString(UIStrings.linkEntries), () => {
      this.dispatchEventToListeners("EntriesLinkAnnotationCreated" /* ENTRIES_LINK_ANNOTATION_CREATED */, { entryFromIndex: this.selectedEntryIndex });
    }, {
      jslogContext: "timeline.annotations.create-entries-link"
    });
    void this.contextMenu.show();
  }
  #handleFlameChartTransformEvent(event) {
    if (this.selectedEntryIndex === -1) {
      return;
    }
    this.dataProvider.handleFlameChartTransformKeyboardEvent?.(event, this.selectedEntryIndex, this.selectedGroupIndex);
  }
  /**
   * Triggers a context menu as if the user had clicked on the selected entry.
   * To do this we calculate the (x, y) of the selected entry, and create a
   * fake mouse event to pretend the user has clicked on that coordinate.
   * We then dispatch the event as a "contextmenu" event, thus triggering the
   * usual contextmenu code path.
   */
  #triggerContextMenuFromKeyPress() {
    const startTime = this.timelineData()?.entryStartTimes[this.selectedEntryIndex];
    const level = this.timelineData()?.entryLevels[this.selectedEntryIndex];
    if (!startTime || !level) {
      return;
    }
    const boundingRect = this.canvasBoundingClientRect();
    if (!boundingRect) {
      return;
    }
    const x = this.chartViewport.timeToPosition(startTime) + boundingRect.left;
    const y = this.levelToOffset(level) - this.getScrollOffset() + boundingRect.top;
    const event = new MouseEvent("contextmenu", { clientX: x, clientY: y, detail: KEYBOARD_FAKED_CONTEXT_MENU_DETAIL });
    this.canvas.dispatchEvent(event);
  }
  onKeyDown(e) {
    if (UI2.KeyboardShortcut.KeyboardShortcut.hasAtLeastOneModifier(e) || !this.timelineData()) {
      return;
    }
    if (e.key === " " && this.selectedEntryIndex > -1) {
      this.#triggerContextMenuFromKeyPress();
    }
    let eventHandled = this.handleSelectionNavigation(e);
    if (!eventHandled && this.rawTimelineData?.groups) {
      eventHandled = this.handleKeyboardGroupNavigation(e);
    }
    if (!eventHandled) {
      this.#handleFlameChartTransformEvent(e);
    }
  }
  bindCanvasEvent(eventName, onEvent) {
    this.canvas.addEventListener(eventName, onEvent);
  }
  handleKeyboardGroupNavigation(event) {
    const keyboardEvent = event;
    let handled = false;
    let entrySelected = false;
    if (keyboardEvent.code === "ArrowUp") {
      handled = this.selectPreviousGroup();
    } else if (keyboardEvent.code === "ArrowDown") {
      handled = this.selectNextGroup();
    } else if (keyboardEvent.code === "ArrowLeft") {
      if (this.keyboardFocusedGroup >= 0) {
        this.expandGroup(
          this.keyboardFocusedGroup,
          false
          /* setExpanded */
        );
        handled = true;
      }
    } else if (keyboardEvent.code === "ArrowRight") {
      if (this.keyboardFocusedGroup >= 0) {
        this.expandGroup(
          this.keyboardFocusedGroup,
          true
          /* setExpanded */
        );
        this.selectFirstChild();
        handled = true;
      }
    } else if (keyboardEvent.key === "Enter") {
      entrySelected = this.selectFirstEntryInCurrentGroup();
      handled = entrySelected;
    }
    if (handled && !entrySelected) {
      this.deselectAllEntries();
    }
    if (handled) {
      keyboardEvent.consume(true);
    }
    return handled;
  }
  /**
   * Used when the user presses "enter" when a group is selected, so that we
   * move their selection into an event in the group.
   */
  selectFirstEntryInCurrentGroup() {
    if (!this.rawTimelineData) {
      return false;
    }
    const allGroups = this.rawTimelineData.groups;
    if (this.keyboardFocusedGroup < 0 || !allGroups) {
      return false;
    }
    const group = allGroups[this.keyboardFocusedGroup];
    const startLevelInGroup = group.startLevel;
    if (startLevelInGroup < 0) {
      return false;
    }
    if (this.keyboardFocusedGroup < allGroups.length - 1 && allGroups[this.keyboardFocusedGroup + 1].startLevel === startLevelInGroup) {
      return false;
    }
    if (!this.timelineLevels) {
      return false;
    }
    const timelineData = this.timelineData();
    if (!timelineData) {
      return false;
    }
    const minDurationOfFirstEntry = Trace.Types.Timing.Milli(1);
    let firstEntryIndex = this.timelineLevels[startLevelInGroup].find(((i) => {
      const duration = timelineData.entryTotalTimes[i];
      return !Number.isNaN(duration) && duration >= minDurationOfFirstEntry;
    }));
    if (typeof firstEntryIndex === "undefined") {
      firstEntryIndex = this.timelineLevels[startLevelInGroup][0];
    }
    this.expandGroup(
      this.keyboardFocusedGroup,
      true
      /* setExpanded */
    );
    const eventName = this.dataProvider.entryTitle(firstEntryIndex);
    if (eventName) {
      UI2.ARIAUtils.LiveAnnouncer.alert(i18nString(UIStrings.eventSelectedFromGroup, {
        PH1: eventName,
        PH2: group.name
      }));
    }
    this.setSelectedEntry(firstEntryIndex);
    return true;
  }
  selectPreviousGroup() {
    if (this.keyboardFocusedGroup <= 0) {
      return false;
    }
    const groupIndexToSelect = this.getGroupIndexToSelect(
      -1
      /* offset */
    );
    this.#selectGroup(groupIndexToSelect);
    return true;
  }
  selectNextGroup() {
    if (!this.rawTimelineData?.groups) {
      return false;
    }
    if (this.keyboardFocusedGroup >= this.rawTimelineData.groups.length - 1) {
      return false;
    }
    const groupIndexToSelect = this.getGroupIndexToSelect(
      1
      /* offset */
    );
    this.#selectGroup(groupIndexToSelect);
    return true;
  }
  getGroupIndexToSelect(offset) {
    if (!this.rawTimelineData?.groups) {
      throw new Error("No raw timeline data");
    }
    const allGroups = this.rawTimelineData.groups;
    let groupIndexToSelect = this.keyboardFocusedGroup;
    let groupName, groupWithSubNestingLevel;
    do {
      groupIndexToSelect += offset;
      groupName = this.rawTimelineData.groups[groupIndexToSelect].name;
      groupWithSubNestingLevel = this.keyboardFocusedGroup !== -1 && allGroups[groupIndexToSelect].style.nestingLevel > allGroups[this.keyboardFocusedGroup].style.nestingLevel;
    } while (groupIndexToSelect > 0 && groupIndexToSelect < allGroups.length - 1 && (!groupName || groupWithSubNestingLevel));
    return groupIndexToSelect;
  }
  selectFirstChild() {
    if (!this.rawTimelineData?.groups) {
      return;
    }
    const allGroups = this.rawTimelineData.groups;
    if (this.keyboardFocusedGroup < 0 || this.keyboardFocusedGroup >= allGroups.length - 1) {
      return;
    }
    const groupIndexToSelect = this.keyboardFocusedGroup + 1;
    if (allGroups[groupIndexToSelect].style.nestingLevel > allGroups[this.keyboardFocusedGroup].style.nestingLevel) {
      this.#selectGroup(groupIndexToSelect);
    }
  }
  handleSelectionNavigation(event) {
    if (this.selectedEntryIndex === -1) {
      return false;
    }
    const timelineData = this.timelineData();
    if (!timelineData) {
      return false;
    }
    function timeComparator(time, entryIndex) {
      if (!timelineData) {
        throw new Error("No timeline data");
      }
      return time - timelineData.entryStartTimes[entryIndex];
    }
    function entriesIntersect(entry1, entry2) {
      if (!timelineData) {
        throw new Error("No timeline data");
      }
      const start1 = timelineData.entryStartTimes[entry1];
      const start2 = timelineData.entryStartTimes[entry2];
      const end1 = start1 + timelineData.entryTotalTimes[entry1];
      const end2 = start2 + timelineData.entryTotalTimes[entry2];
      return start1 < end2 && start2 < end1;
    }
    const keyboardEvent = event;
    const keys = UI2.KeyboardShortcut.Keys;
    if (keyboardEvent.keyCode === keys.Left.code || keyboardEvent.keyCode === keys.Right.code) {
      const level = timelineData.entryLevels[this.selectedEntryIndex];
      const levelIndexes = this.timelineLevels ? this.timelineLevels[level] : [];
      let indexOnLevel = Platform2.ArrayUtilities.lowerBound(levelIndexes, this.selectedEntryIndex, (a, b) => a - b);
      indexOnLevel += keyboardEvent.keyCode === keys.Left.code ? -1 : 1;
      event.consume(true);
      if (indexOnLevel >= 0 && indexOnLevel < levelIndexes.length) {
        this.dispatchEventToListeners("EntrySelected" /* ENTRY_SELECTED */, levelIndexes[indexOnLevel]);
      }
      return true;
    }
    if (keyboardEvent.keyCode === keys.Up.code || keyboardEvent.keyCode === keys.Down.code) {
      let level = timelineData.entryLevels[this.selectedEntryIndex];
      level += keyboardEvent.keyCode === keys.Up.code ? -1 : 1;
      if (level < 0 || this.timelineLevels && level >= this.timelineLevels.length) {
        this.deselectAllEntries();
        keyboardEvent.consume(true);
        return true;
      }
      const entryTime = timelineData.entryStartTimes[this.selectedEntryIndex] + timelineData.entryTotalTimes[this.selectedEntryIndex] / 2;
      const levelIndexes = this.timelineLevels ? this.timelineLevels[level] : [];
      let indexOnLevel = Platform2.ArrayUtilities.upperBound(levelIndexes, entryTime, timeComparator) - 1;
      if (!entriesIntersect(this.selectedEntryIndex, levelIndexes[indexOnLevel])) {
        ++indexOnLevel;
        if (indexOnLevel >= levelIndexes.length || !entriesIntersect(this.selectedEntryIndex, levelIndexes[indexOnLevel])) {
          if (keyboardEvent.code === "ArrowDown") {
            return false;
          }
          this.deselectAllEntries();
          keyboardEvent.consume(true);
          return true;
        }
      }
      keyboardEvent.consume(true);
      this.dispatchEventToListeners("EntrySelected" /* ENTRY_SELECTED */, levelIndexes[indexOnLevel]);
      return true;
    }
    if (event.key === "Enter") {
      event.consume(true);
      this.dispatchEventToListeners("EntryInvoked" /* ENTRY_INVOKED */, this.selectedEntryIndex);
      this.dispatchEventToListeners("EntryLabelAnnotationAdded" /* ENTRY_LABEL_ANNOTATION_ADDED */, {
        entryIndex: this.selectedEntryIndex,
        withLinkCreationButton: true
      });
      return true;
    }
    return false;
  }
  /**
   * Given offset of the cursor, returns the index of the entry.
   * This function is public for test purpose.
   * @param x
   * @param y
   * @returns the index of the entry
   */
  coordinatesToEntryIndex(x, y) {
    if (x < 0 || y < 0) {
      return -1;
    }
    const timelineData = this.timelineData();
    if (!timelineData) {
      return -1;
    }
    y += this.chartViewport.scrollOffset();
    if (!this.visibleLevelOffsets || !this.visibleLevelHeights || !this.visibleLevels) {
      throw new Error("No visible level offsets or heights");
    }
    let cursorLevel = -1;
    for (let i = 0; i < this.dataProvider.maxStackDepth(); i++) {
      if (y >= this.visibleLevelOffsets[i] && y < this.visibleLevelOffsets[i] + (this.visibleLevels[i] ? this.visibleLevelHeights[i] : 0)) {
        cursorLevel = i;
        break;
      }
    }
    if (cursorLevel < 0 || !this.visibleLevels[cursorLevel]) {
      return -1;
    }
    const offsetFromLevel = y - this.visibleLevelOffsets[cursorLevel];
    if (offsetFromLevel > this.levelHeight(cursorLevel)) {
      return -1;
    }
    for (const [index, pos] of this.customDrawnPositions) {
      if (timelineData.entryLevels[index] !== cursorLevel) {
        continue;
      }
      if (pos.x <= x && x < pos.x + pos.width) {
        return index;
      }
    }
    for (const [index, pos] of this.markerPositions) {
      if (timelineData.entryLevels[index] !== cursorLevel) {
        continue;
      }
      if (pos.x <= x && x < pos.x + pos.width) {
        return index;
      }
    }
    const entryStartTimes = timelineData.entryStartTimes;
    const entriesOnLevel = this.timelineLevels ? this.timelineLevels[cursorLevel] : [];
    if (!entriesOnLevel?.length) {
      return -1;
    }
    const cursorTime = this.chartViewport.pixelToTime(x);
    const indexOnLevel = Math.max(
      Platform2.ArrayUtilities.upperBound(
        entriesOnLevel,
        cursorTime,
        (time, entryIndex2) => time - entryStartTimes[entryIndex2]
      ) - 1,
      0
    );
    function checkEntryHit(entryIndex2) {
      if (entryIndex2 === void 0) {
        return false;
      }
      if (!timelineData) {
        return false;
      }
      const startTime = entryStartTimes[entryIndex2];
      const duration = timelineData.entryTotalTimes[entryIndex2];
      const startX = this.chartViewport.timeToPosition(startTime);
      const endX = this.chartViewport.timeToPosition(startTime + duration);
      return startX - this.hitMarginPx < x && x < endX + this.hitMarginPx;
    }
    let entryIndex = entriesOnLevel[indexOnLevel];
    if (checkEntryHit.call(this, entryIndex)) {
      return entryIndex;
    }
    entryIndex = entriesOnLevel[indexOnLevel + 1];
    if (checkEntryHit.call(this, entryIndex)) {
      return entryIndex;
    }
    return -1;
  }
  /**
   * Given an entry's index and an X coordinate of a mouse click, returns
   * whether the mouse is hovering over the arrow button that reveals hidden children
   */
  isMouseOverRevealChildrenArrow(x, index) {
    if (!this.entryHasDecoration(index, "HIDDEN_DESCENDANTS_ARROW" /* HIDDEN_DESCENDANTS_ARROW */)) {
      return false;
    }
    const timelineData = this.timelineData();
    if (!timelineData) {
      return false;
    }
    const startTime = timelineData.entryStartTimes[index];
    const duration = timelineData.entryTotalTimes[index];
    const endX = this.chartViewport.timeToPosition(startTime + duration);
    const barHeight = this.#eventBarHeight(timelineData, index);
    const arrowWidth = barHeight;
    if (endX - arrowWidth - this.hitMarginPx < x && x < endX + this.hitMarginPx) {
      return true;
    }
    return false;
  }
  /**
   * Given an entry's index, returns its coordinates relative to the
   * viewport.
   * This function is public for test purpose.
   */
  entryIndexToCoordinates(entryIndex) {
    const timelineData = this.timelineData();
    const { x: canvasViewportOffsetX, y: canvasViewportOffsetY } = this.canvas.getBoundingClientRect();
    if (!timelineData || !this.visibleLevelOffsets) {
      return null;
    }
    const x = this.chartViewport.timeToPosition(timelineData.entryStartTimes[entryIndex]) + canvasViewportOffsetX;
    const y = this.visibleLevelOffsets[timelineData.entryLevels[entryIndex]] - this.chartViewport.scrollOffset() + canvasViewportOffsetY;
    return { x, y };
  }
  /**
   * Given an entry's index, returns its title
   */
  entryTitle(entryIndex) {
    return this.dataProvider.entryTitle(entryIndex);
  }
  /**
   * Returns the offset of the canvas relative to the viewport.
   */
  getCanvasOffset() {
    return this.canvas.getBoundingClientRect();
  }
  getCanvas() {
    return this.canvas;
  }
  /**
   * Returns the y scroll of the chart viewport.
   */
  getScrollOffset() {
    return this.chartViewport.scrollOffset();
  }
  getContextMenu() {
    return this.contextMenu;
  }
  /**
   * Given offset of the cursor, returns the index of the group and the hover type of current mouse position.
   * Will return -1 for index and HoverType.OUTSIDE_TRACKS if no group is hovered/clicked.
   * And the handle priority will be:
   * 1. Track configuration icons
   * 2. Inside a track header (track label and the expansion arrow)
   * 3. Inside a track
   * 4. Outside all tracks
   *
   * This function is public for test purpose.
   * @param x
   * @param y
   * @returns the index of the group and the button user clicked. If there is no button the button type will be
   * undefined.
   */
  coordinatesToGroupIndexAndHoverType(x, y) {
    if (!this.rawTimelineData?.groups || !this.groupOffsets) {
      return { groupIndex: -1, hoverType: "ERROR" /* ERROR */ };
    }
    if (x < 0 || y < 0) {
      return { groupIndex: -1, hoverType: "ERROR" /* ERROR */ };
    }
    y += this.chartViewport.scrollOffset();
    const groups = this.rawTimelineData.groups || [];
    if (this.#groupTreeRoot) {
      const sortedGroupIndexes = this.#getVisualOrderOfGroupIndexes(this.#groupTreeRoot);
      if (sortedGroupIndexes.length !== groups.length) {
        console.warn("The data from the group tree doesn't match the data from DataProvider.");
        return { groupIndex: -1, hoverType: "ERROR" /* ERROR */ };
      }
      sortedGroupIndexes.push(groups.length);
      for (let i = 0; i < sortedGroupIndexes.length; i++) {
        const groupIndex = sortedGroupIndexes[i];
        const nextIndex = sortedGroupIndexes[i + 1] ?? sortedGroupIndexes.length;
        if (y >= this.groupOffsets[groupIndex] && y < this.groupOffsets[nextIndex]) {
          const headerRight = HEADER_LEFT_PADDING + (this.#inTrackConfigEditMode ? EDIT_MODE_TOTAL_ICON_WIDTH : 0) + this.labelWidthForGroup(this.context, groups[groupIndex]);
          const mouseInHeaderRow = y >= this.groupOffsets[groupIndex] && y < this.groupOffsets[groupIndex] + groups[groupIndex].style.height;
          if (this.#inTrackConfigEditMode) {
            if (mouseInHeaderRow) {
              if (UP_ICON_LEFT <= x && x < UP_ICON_LEFT + EDIT_ICON_WIDTH) {
                return { groupIndex, hoverType: "TRACK_CONFIG_UP_BUTTON" /* TRACK_CONFIG_UP_BUTTON */ };
              }
              if (DOWN_ICON_LEFT <= x && x < DOWN_ICON_LEFT + EDIT_ICON_WIDTH) {
                return { groupIndex, hoverType: "TRACK_CONFIG_DOWN_BUTTON" /* TRACK_CONFIG_DOWN_BUTTON */ };
              }
              if (HIDE_ICON_LEFT <= x && x < HIDE_ICON_LEFT + EDIT_ICON_WIDTH) {
                return {
                  groupIndex,
                  hoverType: groups[groupIndex].hidden ? "TRACK_CONFIG_SHOW_BUTTON" /* TRACK_CONFIG_SHOW_BUTTON */ : "TRACK_CONFIG_HIDE_BUTTON" /* TRACK_CONFIG_HIDE_BUTTON */
                };
              }
              if (mouseInHeaderRow && x <= headerRight) {
                return { groupIndex, hoverType: "INSIDE_TRACK_HEADER" /* INSIDE_TRACK_HEADER */ };
              }
            }
          } else {
            if (mouseInHeaderRow && x <= headerRight) {
              return { groupIndex, hoverType: "INSIDE_TRACK_HEADER" /* INSIDE_TRACK_HEADER */ };
            }
            return { groupIndex, hoverType: "INSIDE_TRACK" /* INSIDE_TRACK */ };
          }
        }
      }
    }
    return { groupIndex: -1, hoverType: "OUTSIDE_TRACKS" /* OUTSIDE_TRACKS */ };
  }
  enterTrackConfigurationMode() {
    if (!this.#hasTrackConfigurationMode()) {
      return;
    }
    this.#urlTruncations.names.clear();
    const div = document.createElement("div");
    div.classList.add("flame-chart-edit-confirm");
    const button = new Buttons.Button.Button();
    button.data = {
      variant: Buttons.Button.Variant.PRIMARY,
      jslogContext: "track-configuration-exit"
    };
    button.innerText = i18nString(UIStrings.exitTrackConfigurationMode);
    div.appendChild(button);
    button.addEventListener("click", () => {
      this.#exitEditMode();
    });
    this.viewportElement.appendChild(div);
    this.#inTrackConfigEditMode = true;
    this.dispatchEventToListeners("TracksReorderStateChange" /* TRACKS_REORDER_STATE_CHANGED */, true);
    this.updateLevelPositions();
    this.draw();
    this.scrollGroupIntoView(0);
  }
  #removeEditModeButton() {
    const confirmButton = this.viewportElement.querySelector(".flame-chart-edit-confirm");
    if (confirmButton) {
      this.viewportElement.removeChild(confirmButton);
    }
  }
  #exitEditMode() {
    this.#urlTruncations.names.clear();
    this.#removeEditModeButton();
    this.#inTrackConfigEditMode = false;
    this.dispatchEventToListeners("TracksReorderStateChange" /* TRACKS_REORDER_STATE_CHANGED */, false);
    this.updateLevelPositions();
    this.draw();
  }
  markerIndexBeforeTime(time) {
    const timelineData = this.timelineData();
    if (!timelineData) {
      throw new Error("No timeline data");
    }
    const markers = timelineData.markers;
    if (!markers) {
      throw new Error("No timeline markers");
    }
    return Platform2.ArrayUtilities.lowerBound(
      timelineData.markers,
      time,
      (markerTimestamp, marker) => markerTimestamp - marker.startTime()
    );
  }
  /**
   * Draw the whole flame chart.
   * Make sure |setWindowTimes| is called with correct time range before this function.
   */
  draw() {
    const timelineData = this.timelineData();
    if (!timelineData) {
      return;
    }
    this.resetCanvas();
    this.dispatchEventToListeners("LatestDrawDimensions" /* LATEST_DRAW_DIMENSIONS */, {
      chart: {
        widthPixels: this.offsetWidth,
        heightPixels: this.offsetHeight,
        scrollOffsetPixels: this.chartViewport.scrollOffset(),
        // If there are no groups because we have no timeline data, we treat
        // that as all being collapsed.
        allGroupsCollapsed: this.rawTimelineData?.groups.every((g) => !g.expanded) ?? true
      },
      traceWindow: Trace.Helpers.Timing.traceWindowFromMilliSeconds(this.minimumBoundary(), this.maximumBoundary())
    });
    const canvasWidth = this.offsetWidth;
    const canvasHeight = this.offsetHeight;
    const context = this.context;
    context.clearRect(0, 0, this.canvas.width, this.canvas.height);
    context.save();
    const ratio = window.devicePixelRatio;
    const top = this.chartViewport.scrollOffset();
    context.scale(ratio, ratio);
    context.translate(0, -top);
    context.font = this.#font;
    const { markerIndices, drawBatches, titleIndices } = this.getDrawBatches(context, timelineData);
    for (const [{ color, outline }, { indexes }] of drawBatches) {
      this.#drawBatchEvents(context, timelineData, color, indexes, outline);
    }
    if (!this.#inTrackConfigEditMode) {
      this.#drawCustomSymbols(context, timelineData);
      this.drawMarkers(context, timelineData, markerIndices);
    }
    this.drawEventTitles(context, timelineData, titleIndices);
    const allIndexes = Array.from(drawBatches.values()).map((x) => x.indexes).flat();
    this.#drawDecorations(context, timelineData, allIndexes);
    context.restore();
    this.drawGroupHeaders(canvasWidth, canvasHeight);
    this.drawFlowEvents(context, timelineData);
    this.drawMarkerLines();
    const dividersData = TimelineGrid.calculateGridOffsets(this);
    const navStartTimes = this.dataProvider.mainFrameNavigationStartEvents?.() || [];
    let navStartTimeIndex = 0;
    const drawAdjustedTime = (time) => {
      if (navStartTimes.length === 0) {
        return this.formatValue(time, dividersData.precision);
      }
      const hasNextNavStartTime = navStartTimes.length > navStartTimeIndex + 1;
      if (hasNextNavStartTime) {
        const nextNavStartTime = navStartTimes[navStartTimeIndex + 1];
        const nextNavStartTimeStartTimestamp = Trace.Helpers.Timing.microToMilli(nextNavStartTime.ts);
        if (time > nextNavStartTimeStartTimestamp) {
          navStartTimeIndex++;
        }
      }
      const nearestMarker = navStartTimes[navStartTimeIndex];
      if (nearestMarker) {
        const nearestMarkerStartTime = Trace.Helpers.Timing.microToMilli(nearestMarker.ts);
        time -= nearestMarkerStartTime - this.zeroTime();
      }
      return this.formatValue(time, dividersData.precision);
    };
    TimelineGrid.drawCanvasGrid(context, dividersData);
    if (this.rulerEnabled) {
      TimelineGrid.drawCanvasHeaders(context, dividersData, drawAdjustedTime, 3, RulerHeight);
    }
    this.updateElementPosition(this.highlightElement, this.highlightedEntryIndex);
    this.updateElementPosition(this.selectedElement, this.selectedEntryIndex);
    if (this.#searchResultEntryIndex !== null) {
      this.showPopoverForSearchResult(this.#searchResultEntryIndex);
    }
    this.updateMarkerHighlight();
  }
  /**
   * Draws generic flame chart events, that is, the plain rectangles that fill several parts
   * in the timeline like the Main Thread flamechart and the timings track.
   * Drawn on a color by color basis to minimize the amount of times context.style is switched.
   */
  #drawBatchEvents(context, timelineData, color, indexes, outline) {
    context.save();
    context.beginPath();
    for (let i = 0; i < indexes.length; ++i) {
      const entryIndex = indexes[i];
      if (this.#indexToDrawOverride.has(entryIndex)) {
        continue;
      }
      this.#drawEventRect(context, timelineData, entryIndex);
    }
    if (outline) {
      const nearBlack = ThemeSupport5.ThemeSupport.instance().getComputedValue("--ref-palette-neutral10");
      context.strokeStyle = `color-mix(in srgb, ${color}, ${nearBlack} 60%)`;
      context.stroke();
    }
    context.fillStyle = color;
    context.fill();
    context.restore();
  }
  /**
   * Draws decorations onto events. {@link FlameChartDecoration}.
   */
  #drawDecorations(context, timelineData, indexes) {
    const { entryTotalTimes, entryStartTimes, entryLevels } = timelineData;
    context.save();
    for (let i = 0; i < indexes.length; ++i) {
      const entryIndex = indexes[i];
      const decorationsForEvent = timelineData.entryDecorations.at(entryIndex);
      if (!decorationsForEvent || decorationsForEvent.length < 1) {
        continue;
      }
      if (decorationsForEvent.length > 1) {
        sortDecorationsForRenderingOrder(decorationsForEvent);
      }
      const entryStartTime = entryStartTimes[entryIndex];
      const duration = entryTotalTimes[entryIndex];
      const barX = this.timeToPositionClipped(entryStartTime);
      const barLevel = entryLevels[entryIndex];
      const barHeight = this.#eventBarHeight(timelineData, entryIndex);
      const barY = this.levelToOffset(barLevel);
      let barWidth = this.#eventBarWidth(timelineData, entryIndex);
      for (const decoration of decorationsForEvent) {
        switch (decoration.type) {
          case "CANDY" /* CANDY */: {
            const candyStripeStartTime = Trace.Helpers.Timing.microToMilli(decoration.startAtTime);
            if (duration < candyStripeStartTime) {
              continue;
            }
            if (!this.candyStripePattern || !this.candyStripePatternGray) {
              const red = "rgba(255, 0, 0, 0.8)";
              this.candyStripePattern = this.createCandyStripePattern(red);
              const parsedColor = Common.Color.parse(red);
              const dimmed = parsedColor?.asLegacyColor().grayscale().asString() ?? "lightgrey";
              this.candyStripePatternGray = this.createCandyStripePattern(dimmed);
            }
            context.save();
            context.beginPath();
            const barXStart = this.timeToPositionClipped(entryStartTime + candyStripeStartTime);
            const barXEnd = this.timeToPositionClipped(entryStartTime + duration);
            this.#drawEventRect(context, timelineData, entryIndex, {
              startX: barXStart,
              width: barXEnd - barXStart
            });
            context.fillStyle = this.#shouldDimEvent(entryIndex) ? this.candyStripePatternGray : this.candyStripePattern;
            context.fill();
            context.restore();
            break;
          }
          case "WARNING_TRIANGLE" /* WARNING_TRIANGLE */: {
            let endTimePixels = barX + barWidth;
            if (typeof decoration.customEndTime !== "undefined") {
              const endTimeMilli = Trace.Helpers.Timing.microToMilli(decoration.customEndTime);
              endTimePixels = this.timeToPositionClipped(endTimeMilli);
              barWidth = endTimePixels - barX;
            }
            const triangleHeight = 8;
            let triangleWidth = 8;
            if (typeof decoration.customStartTime !== "undefined") {
              const startTimeMilli = Trace.Helpers.Timing.microToMilli(decoration.customStartTime);
              const startTimePixels = this.timeToPositionClipped(startTimeMilli);
              triangleWidth = Math.min(endTimePixels - startTimePixels, 8);
            }
            context.save();
            context.beginPath();
            context.rect(barX, barY, barWidth, barHeight);
            context.clip();
            context.beginPath();
            context.fillStyle = this.#transformColor(entryIndex, "red");
            context.moveTo(barX + barWidth - triangleWidth, barY);
            context.lineTo(barX + barWidth, barY);
            context.lineTo(barX + barWidth, barY + triangleHeight);
            context.fill();
            context.restore();
            break;
          }
          case "HIDDEN_DESCENDANTS_ARROW" /* HIDDEN_DESCENDANTS_ARROW */: {
            context.save();
            context.beginPath();
            context.rect(barX, barY, barWidth, barHeight);
            const arrowSize = barHeight;
            if (barWidth > arrowSize * 2) {
              const triangleSize = 7;
              const triangleHorizontalPadding = 5;
              const triangleVerrticalPadding = 6;
              context.clip();
              context.beginPath();
              context.fillStyle = "#474747";
              const arrowAX = barX + barWidth - triangleSize - triangleHorizontalPadding;
              const arrowAY = barY + triangleVerrticalPadding;
              context.moveTo(arrowAX, arrowAY);
              const arrowBX = barX + barWidth - triangleHorizontalPadding;
              const arrowBY = barY + triangleVerrticalPadding;
              context.lineTo(arrowBX, arrowBY);
              const arrowCX = barX + barWidth - triangleHorizontalPadding - triangleSize / 2;
              const arrowCY = barY + barHeight - triangleVerrticalPadding;
              context.lineTo(arrowCX, arrowCY);
            } else {
              const triangleSize = 8;
              context.clip();
              context.beginPath();
              context.fillStyle = "#474747";
              context.moveTo(barX + barWidth - triangleSize, barY + barHeight);
              context.lineTo(barX + barWidth, barY + barHeight);
              context.lineTo(barX + barWidth, barY + triangleSize);
            }
            context.fill();
            context.restore();
            break;
          }
        }
      }
    }
    context.restore();
  }
  /**
   * Draws (but does not fill) a rectangle for a given event onto the provided
   * context. Because sometimes we need to draw a portion of the rect, it
   * optionally allows the start X and width of the rect to be overridden by
   * custom pixel values. It currently does not allow the start Y and height to
   * be changed because we have no need to do so, but this can be extended in
   * the future if required.
   **/
  #drawEventRect(context, timelineData, entryIndex, overrides) {
    const { entryTotalTimes, entryStartTimes, entryLevels } = timelineData;
    const duration = entryTotalTimes[entryIndex];
    if (isNaN(duration)) {
      return;
    }
    const entryStartTime = entryStartTimes[entryIndex];
    const barX = overrides?.startX ?? this.timeToPositionClipped(entryStartTime);
    const barLevel = entryLevels[entryIndex];
    const barHeight = this.#eventBarHeight(timelineData, entryIndex);
    const barY = this.levelToOffset(barLevel);
    const barWidth = overrides?.width ?? this.#eventBarWidth(timelineData, entryIndex);
    if (barWidth === 0) {
      return;
    }
    context.rect(barX, barY, barWidth - 0.5, barHeight - 1);
  }
  #eventBarHeight(timelineData, entryIndex) {
    const { entryLevels } = timelineData;
    const barLevel = entryLevels[entryIndex];
    const barHeight = this.levelHeight(barLevel);
    return barHeight;
  }
  #eventBarWidth(timelineData, entryIndex) {
    const { entryTotalTimes, entryStartTimes } = timelineData;
    const duration = entryTotalTimes[entryIndex];
    const entryStartTime = entryStartTimes[entryIndex];
    const barXStart = this.timeToPositionClipped(entryStartTime);
    const barXEnd = this.timeToPositionClipped(entryStartTime + duration);
    return Math.max(barXEnd - barXStart, 1);
  }
  /**
   * Preprocess the data to be drawn to speed the rendering time.
   * Specifically:
   *  - Groups events into draw batches - same color + same outline - to help drawing performance
   *    by reducing how often `context.fillStyle` is changed.
   *  - Discards non visible events.
   *  - Gathers marker events (LCP, FCP, DCL, etc.).
   *  - Gathers event titles that should be rendered.
   */
  getDrawBatches(context, timelineData) {
    const titleIndices = [];
    const markerIndices = [];
    const { entryTotalTimes, entryStartTimes } = timelineData;
    const top = this.chartViewport.scrollOffset();
    const textPadding = this.textPadding;
    const minTextWidth = 2 * textPadding + UI2.UIUtils.measureTextWidth(context, "\u2026");
    const minTextWidthDuration = this.chartViewport.pixelToTimeOffset(minTextWidth);
    const keysByColorWithOutline = /* @__PURE__ */ new Map();
    const keysByColorWithNoOutline = /* @__PURE__ */ new Map();
    const getOrMakeKey = (color, outline) => {
      const map = outline ? keysByColorWithOutline : keysByColorWithNoOutline;
      const key = map.get(color);
      if (key) {
        return key;
      }
      const newKey = { color, outline };
      map.set(color, newKey);
      return newKey;
    };
    const drawBatches = /* @__PURE__ */ new Map();
    for (let level = 0; level < this.dataProvider.maxStackDepth(); ++level) {
      if (this.levelToOffset(level) + this.levelHeight(level) < top || this.levelToOffset(level) > top + this.offsetHeight) {
        continue;
      }
      if (!this.visibleLevels?.[level]) {
        continue;
      }
      if (!this.timelineLevels) {
        break;
      }
      const levelIndexes = this.timelineLevels[level];
      const rightIndexOnLevel = Platform2.ArrayUtilities.lowerBound(
        levelIndexes,
        this.chartViewport.windowRightTime(),
        (time, entryIndex) => time - entryStartTimes[entryIndex]
      ) - 1;
      let lastDrawOffset = Infinity;
      for (let entryIndexOnLevel = rightIndexOnLevel; entryIndexOnLevel >= 0; --entryIndexOnLevel) {
        const entryIndex = levelIndexes[entryIndexOnLevel];
        const duration = entryTotalTimes[entryIndex];
        if (isNaN(duration)) {
          markerIndices.push(entryIndex);
          continue;
        }
        if ((duration >= minTextWidthDuration || this.forceDecorationCache?.[entryIndex]) && !this.#indexToDrawOverride.has(entryIndex)) {
          titleIndices.push(entryIndex);
        }
        const entryStartTime = entryStartTimes[entryIndex];
        const entryOffsetRight = entryStartTime + duration;
        const levelForcedDrawable = Boolean(this.dataProvider.forceDrawableLevel?.(level));
        if (entryOffsetRight <= this.chartViewport.windowLeftTime() && !levelForcedDrawable) {
          break;
        }
        const barX = this.timeToPositionClipped(entryStartTime);
        if (barX >= lastDrawOffset) {
          continue;
        }
        lastDrawOffset = barX;
        if (this.entryColorsCache) {
          const color = this.getColorForEntry(entryIndex);
          if (!color) {
            continue;
          }
          const outline = this.#shouldOutlineEvent(entryIndex);
          const key = getOrMakeKey(color, outline);
          let batch = drawBatches.get(key);
          if (!batch) {
            batch = { indexes: [] };
            drawBatches.set(key, batch);
          }
          batch.indexes.push(entryIndex);
        }
      }
    }
    return { drawBatches, titleIndices, markerIndices };
  }
  /**
   * The function to draw the group headers. It will draw the title by default.
   * And when a group is hovered, it will add a edit button.
   * And will draw the move up/down, hide and save button if user enter the editing mode.
   * @param width
   * @param height
   * @param hoveredGroupIndex This is used to show the edit icon for hovered group. If it is undefined or -1, it means
   * there is no group being hovered.
   */
  drawGroupHeaders(width, height) {
    const context = this.context;
    const top = this.chartViewport.scrollOffset();
    const ratio = window.devicePixelRatio;
    if (!this.rawTimelineData) {
      return;
    }
    if (width !== this.#urlTruncations.lastWidth) {
      this.#urlTruncations.names.clear();
      this.#urlTruncations.lastWidth = width;
    }
    const groups = this.rawTimelineData.groups || [];
    if (!groups.length) {
      return;
    }
    const groupOffsets = this.groupOffsets;
    if (groupOffsets === null || groupOffsets === void 0) {
      return;
    }
    const lastGroupOffset = groupOffsets[groupOffsets.length - 1];
    context.save();
    context.scale(ratio, ratio);
    context.translate(0, -top);
    context.font = this.#font;
    context.fillStyle = ThemeSupport5.ThemeSupport.instance().getComputedValue("--sys-color-cdt-base-container");
    this.forEachGroupInViewport((offset, _, group) => {
      const paddingHeight = group.style.padding;
      if (paddingHeight < 5) {
        return;
      }
      context.fillRect(0, offset - paddingHeight + 2, width, paddingHeight - 4);
    });
    if (groups.length && lastGroupOffset < top + height) {
      context.fillRect(0, lastGroupOffset + 2, width, top + height - lastGroupOffset);
    }
    context.strokeStyle = ThemeSupport5.ThemeSupport.instance().getComputedValue("--sys-color-neutral-container");
    context.beginPath();
    this.forEachGroupInViewport((offset, _, group, isFirst) => {
      if (isFirst || group.style.padding < 4) {
        return;
      }
      horizontalLine(context, width, offset - 2.5);
    });
    horizontalLine(context, width, lastGroupOffset + 1.5);
    context.stroke();
    this.forEachGroupInViewport((offset, index, group) => {
      if (group.style.useFirstLineForOverview) {
        return;
      }
      if (!this.isGroupCollapsible(index) || group.expanded) {
        return;
      }
      let nextGroup = index + 1;
      while (nextGroup < groups.length && groups[nextGroup].style.nestingLevel > group.style.nestingLevel) {
        nextGroup++;
      }
      const endLevel = nextGroup < groups.length ? groups[nextGroup].startLevel : this.dataProvider.maxStackDepth();
      this.drawCollapsedOverviewForGroup(group, offset, endLevel);
    });
    context.save();
    const trackConfigurationAllowed = groups.length > 1;
    const iconsWidth = this.#inTrackConfigEditMode ? EDIT_MODE_TOTAL_ICON_WIDTH : 0;
    this.forEachGroupInViewport((offset, groupIndex, group) => {
      context.font = this.#font;
      if (this.isGroupCollapsible(groupIndex) && !group.expanded || group.style.shareHeaderLine) {
        const labelBackgroundWidth = this.labelWidthForGroup(context, group);
        const parsedColor = Common.Color.parse(group.style.backgroundColor);
        if (parsedColor) {
          context.fillStyle = parsedColor.setAlpha(0.8).asString();
        }
        context.fillRect(
          iconsWidth + HEADER_LEFT_PADDING,
          offset + HEADER_LABEL_Y_PADDING,
          labelBackgroundWidth,
          group.style.height - 2 * HEADER_LABEL_Y_PADDING
        );
      }
      context.fillStyle = this.#inTrackConfigEditMode && group.hidden ? ThemeSupport5.ThemeSupport.instance().getComputedValue("--sys-color-token-subtle", this.contentElement) : group.style.color;
      const nestingLevel = group.style.nestingLevel || 0;
      const titleStart = iconsWidth + EXPANSION_ARROW_INDENT * (nestingLevel + 1) + ARROW_SIDE / 2 + HEADER_LABEL_X_PADDING;
      const y = offset + group.style.height - this.textBaseline;
      let displayName = this.#urlTruncations.names.get(groupIndex);
      if (displayName === void 0) {
        displayName = group.name;
        const maxTextWidth = (width - titleStart - HEADER_LABEL_X_PADDING) * 0.85;
        if (context.measureText(displayName).width > maxTextWidth) {
          displayName = UI2.UIUtils.trimTextMiddle(context, displayName, maxTextWidth);
        }
        this.#urlTruncations.names.set(groupIndex, displayName);
      }
      context.fillText(displayName, titleStart, y);
      if (group.subtitle) {
        const titleMetrics = context.measureText(displayName);
        context.font = this.#subtitleFont;
        context.fillText(group.subtitle, titleStart + titleMetrics.width + PADDING_BETWEEN_TITLE_AND_SUBTITLE, y - 1);
        context.font = this.#font;
      }
      if (this.#inTrackConfigEditMode && group.hidden) {
        context.fillRect(
          titleStart,
          offset + group.style.height / 2,
          UI2.UIUtils.measureTextWidth(context, displayName),
          1
        );
      }
      if (trackConfigurationAllowed) {
        if (this.#inTrackConfigEditMode) {
          const iconColor = group.hidden ? "--sys-color-token-subtle" : "--sys-color-on-surface";
          if (group.style.nestingLevel === 0) {
            drawIcon(context, UP_ICON_LEFT, offset, EDIT_ICON_WIDTH, moveUpIconPath, iconColor);
            drawIcon(context, DOWN_ICON_LEFT, offset, EDIT_ICON_WIDTH, moveDownIconPath, iconColor);
          }
          drawIcon(
            context,
            HIDE_ICON_LEFT,
            offset,
            EDIT_ICON_WIDTH,
            group.hidden ? showIconPath : hideIconPath,
            this.groupIsLastVisibleTopLevel(groupIndex) ? "--sys-color-state-disabled" : iconColor
          );
        }
      }
    });
    context.restore();
    context.fillStyle = ThemeSupport5.ThemeSupport.instance().getComputedValue("--sys-color-token-subtle");
    this.forEachGroupInViewport((offset, index, group) => {
      if (this.isGroupCollapsible(index)) {
        drawExpansionArrow(
          context,
          iconsWidth + EXPANSION_ARROW_INDENT * (group.style.nestingLevel + 1),
          offset + group.style.height - this.textBaseline - ARROW_SIDE / 2,
          this.#inTrackConfigEditMode ? false : Boolean(group.expanded)
        );
      }
    });
    context.strokeStyle = ThemeSupport5.ThemeSupport.instance().getComputedValue("--sys-color-neutral-outline");
    context.beginPath();
    context.stroke();
    this.forEachGroupInViewport((offset, index, group, _isFirst, groupHeight) => {
      if (this.isGroupFocused(index)) {
        const lineWidth = 2;
        const bracketLength = 10;
        context.fillStyle = ThemeSupport5.ThemeSupport.instance().getComputedValue("--selected-group-border", this.contentElement);
        context.fillRect(0, offset - lineWidth, lineWidth, groupHeight - group.style.padding + 2 * lineWidth);
        context.fillRect(0, offset - lineWidth, bracketLength, lineWidth);
        context.fillRect(0, offset + groupHeight - group.style.padding, bracketLength, lineWidth);
      }
    });
    context.restore();
  }
  /**
   * Draws page load events in the Timings track (LCP, FCP, DCL, etc.)
   */
  drawMarkers(context, timelineData, markerIndices) {
    const { entryStartTimes, entryLevels } = timelineData;
    this.markerPositions.clear();
    context.textBaseline = "alphabetic";
    context.save();
    context.beginPath();
    let lastMarkerLevel = -1;
    let lastMarkerX = -Infinity;
    for (let m = markerIndices.length - 1; m >= 0; --m) {
      const entryIndex = markerIndices[m];
      const title = this.entryTitle(entryIndex);
      if (!title) {
        continue;
      }
      const entryStartTime = entryStartTimes[entryIndex];
      const level = entryLevels[entryIndex];
      if (lastMarkerLevel !== level) {
        lastMarkerX = -Infinity;
      }
      const x = Math.max(this.chartViewport.timeToPosition(entryStartTime), lastMarkerX);
      const y = this.levelToOffset(level);
      const h = this.levelHeight(level);
      const padding = 4;
      const width = Math.ceil(UI2.UIUtils.measureTextWidth(context, title)) + 2 * padding;
      lastMarkerX = x + width + 1;
      lastMarkerLevel = level;
      this.markerPositions.set(entryIndex, { x, width });
      context.fillStyle = this.getColorForEntry(entryIndex);
      context.fillRect(x, y, width, h - 1);
      context.fillStyle = "white";
      context.fillText(title, x + padding, y + h - this.textBaseline);
    }
    context.strokeStyle = "rgba(0, 0, 0, 0.2)";
    context.stroke();
    context.restore();
  }
  #drawCustomSymbols(context, timelineData) {
    const { entryStartTimes, entryTotalTimes, entryLevels } = timelineData;
    this.customDrawnPositions.clear();
    context.save();
    const top = this.chartViewport.scrollOffset();
    const posArray = [];
    for (const [entryIndex, drawOverride] of this.#indexToDrawOverride.entries()) {
      const level = entryLevels[entryIndex];
      if (!this.visibleLevels?.[level]) {
        continue;
      }
      const y = this.levelToOffset(level);
      const height = this.levelHeight(level);
      if (this.offsetHeight > 0 && (y + height < top || y > top + this.offsetHeight)) {
        continue;
      }
      const entryStartTime = entryStartTimes[entryIndex];
      const entryTotalTime = entryTotalTimes[entryIndex];
      const unclippedXStart = this.chartViewport.timeToPosition(entryStartTime);
      const unclippedXEnd = this.chartViewport.timeToPosition(entryStartTime + entryTotalTime);
      if (this.offsetWidth > 0 && (unclippedXEnd + height < 0 || unclippedXStart - height > this.offsetWidth)) {
        continue;
      }
      const x = unclippedXStart;
      const width = unclippedXEnd - unclippedXStart;
      const pos = drawOverride(
        context,
        x,
        y,
        width,
        height,
        (time) => this.chartViewport.timeToPosition(time),
        (color) => this.#transformColor(entryIndex, color)
      );
      posArray.push({ entryIndex, pos });
    }
    posArray.sort((a, b) => (b.pos.z ?? 0) - (a.pos.z ?? 0));
    for (const { entryIndex, pos } of posArray) {
      this.customDrawnPositions.set(entryIndex, pos);
    }
    context.restore();
  }
  /**
   * Draws the titles of trace events in the timeline. Also calls `decorateEntry` on the data
   * provider, which can do any custom drawing on the corresponding entry's area (e.g. draw screenshots
   * in the Performance Panel timeline).
   */
  drawEventTitles(context, timelineData, titleIndices) {
    const timeToPixel = this.chartViewport.timeToPixel();
    const textPadding = this.textPadding;
    context.save();
    context.beginPath();
    const { entryStartTimes, entryLevels, entryTotalTimes } = timelineData;
    for (let i = 0; i < titleIndices.length; ++i) {
      const entryIndex = titleIndices[i];
      const entryStartTime = entryStartTimes[entryIndex];
      const duration = entryTotalTimes[entryIndex];
      const unclippedStartX = this.chartViewport.timeToPosition(entryStartTime);
      const barX = this.#clampX(unclippedStartX);
      const unclippedEndX = this.chartViewport.timeToPosition(entryStartTime + duration);
      const barWidth = Math.min(this.#eventBarWidth(timelineData, entryIndex), this.offsetWidth);
      const isUnclipped = unclippedStartX >= 0 && unclippedEndX <= this.offsetWidth;
      const textBarWidth = isUnclipped ? Math.max(1, Math.round(duration * timeToPixel)) : barWidth;
      const barLevel = entryLevels[entryIndex];
      const barY = this.levelToOffset(barLevel);
      const barHeight = this.#eventBarHeight(timelineData, entryIndex);
      const hasArrowDecoration = this.entryHasDecoration(entryIndex, "HIDDEN_DESCENDANTS_ARROW" /* HIDDEN_DESCENDANTS_ARROW */);
      const maxBarWidth = hasArrowDecoration && textBarWidth > barHeight * 2 ? textBarWidth - textPadding - this.barHeight : textBarWidth - 2 * textPadding;
      context.font = this.#font;
      const text = this.#getEntryTitle(entryIndex, maxBarWidth, context);
      if (this.dataProvider.decorateEntry(
        entryIndex,
        context,
        text,
        barX,
        barY,
        barWidth,
        barHeight,
        unclippedStartX,
        timeToPixel,
        (color) => this.#transformColor(entryIndex, color)
      )) {
        continue;
      }
      if (!text?.length) {
        continue;
      }
      context.font = this.#font;
      context.fillStyle = this.#transformColor(entryIndex, this.dataProvider.textColor(entryIndex));
      context.fillText(text, barX + textPadding, barY + barHeight - this.textBaseline);
    }
    context.restore();
  }
  /**
   * Returns the middle-trimmed title for an entry at the specified width, utilizing the
   * entry title cache to avoid repeated text measurements and trimming during animation frames.
   */
  #getEntryTitle(entryIndex, maxBarWidth, context) {
    if (maxBarWidth <= 10) {
      return null;
    }
    let cached = this.#entryTitleCache.get(entryIndex);
    if (!cached) {
      const rawTitle = this.dataProvider.entryTitle(entryIndex);
      if (!rawTitle?.length) {
        this.#entryTitleCache.set(entryIndex, { rawText: null, fullWidth: 0, width: 0, text: null });
        return null;
      }
      const rawText = rawTitle.length > 200 ? Platform2.StringUtilities.trimMiddle(rawTitle, 200) : rawTitle;
      const fullWidth = UI2.UIUtils.measureTextWidth(context, rawText);
      cached = { rawText, fullWidth, width: 0, text: null };
      this.#entryTitleCache.set(entryIndex, cached);
    }
    if (!cached.rawText) {
      return null;
    }
    if (maxBarWidth >= cached.fullWidth) {
      return cached.rawText;
    }
    if (cached.width === maxBarWidth) {
      return cached.text;
    }
    const text = UI2.UIUtils.trimTextMiddle(context, cached.rawText, maxBarWidth);
    cached.width = maxBarWidth;
    cached.text = text;
    return text;
  }
  /**
   * @callback GroupCallback
   * @param groupTop pixels between group top and the top of the flame chart.
   * @param groupIndex
   * @param group
   * @param isFirstGroup if the group is the first one of this nesting level.
   * @param height pixels of height of this group
   */
  /**
   * Process the pixels of start and end, and other data of each group, which are used in drawing the group.
   * @param callback
   */
  forEachGroup(callback) {
    if (!this.rawTimelineData) {
      return;
    }
    const groups = this.rawTimelineData.groups || [];
    if (!groups.length) {
      return;
    }
    const groupOffsets = this.groupOffsets;
    if (!groupOffsets) {
      return;
    }
    const groupStack = [{ nestingLevel: -1, visible: true }];
    for (let i = 0; i < groups.length; ++i) {
      let traverse = function(root) {
        sortedGroupIndexes.push(root.index);
        for (const child of root.children) {
          traverse(child);
        }
      };
      const groupTop = groupOffsets[i];
      const group = groups[i];
      let firstGroup = true;
      let last = groupStack[groupStack.length - 1];
      while (last && last.nestingLevel >= group.style.nestingLevel) {
        groupStack.pop();
        firstGroup = false;
        last = groupStack[groupStack.length - 1];
      }
      last = groupStack[groupStack.length - 1];
      const parentGroupVisible = last ? last.visible : false;
      const thisGroupVisible = !group.hidden && parentGroupVisible && (!this.isGroupCollapsible(i) || group.expanded);
      groupStack.push({ nestingLevel: group.style.nestingLevel, visible: Boolean(thisGroupVisible) });
      if (!this.#groupTreeRoot) {
        return;
      }
      const sortedGroupIndexes = [];
      traverse(this.#groupTreeRoot);
      sortedGroupIndexes.shift();
      if (sortedGroupIndexes.length !== groups.length) {
        console.warn("The data from the group tree doesn't match the data from DataProvider.");
        return;
      }
      sortedGroupIndexes.push(groups.length);
      const currentIndex = sortedGroupIndexes.indexOf(i);
      const nextOffset = groupOffsets[sortedGroupIndexes[currentIndex + 1]];
      if (!this.#inTrackConfigEditMode && (!parentGroupVisible || group.hidden)) {
        continue;
      }
      callback(groupTop, i, group, firstGroup, nextOffset - groupTop);
    }
  }
  forEachGroupInViewport(callback) {
    const top = this.chartViewport.scrollOffset();
    this.forEachGroup((groupTop, index, group, firstGroup, height) => {
      if (groupTop - group.style.padding > top + this.offsetHeight) {
        return;
      }
      if (groupTop + height < top) {
        return;
      }
      callback(groupTop, index, group, firstGroup, height);
    });
  }
  /**
   * Returns the width of the title label of the group, which include the left padding, arrow and the group header text.
   * This function is public for test reason.
   * |ICON_WIDTH|expansionArrowIndent * (nestingLevel + 1)|
   * |headerLeftPadding|EDIT  ICON|                    |Arrow|LabelXPadding|Title|LabelXPadding|
   *                              |<--                      labelWidth                      -->|
   * @param context canvas context
   * @param group
   * @returns the width of the label of the group.
   */
  labelWidthForGroup(context, group) {
    context.save();
    context.font = this.#font;
    const width = EXPANSION_ARROW_INDENT * (group.style.nestingLevel + 1) + ARROW_SIDE / 2 + HEADER_LABEL_X_PADDING + UI2.UIUtils.measureTextWidth(context, group.name) + HEADER_LABEL_X_PADDING - HEADER_LEFT_PADDING;
    context.restore();
    return width;
  }
  drawCollapsedOverviewForGroup(group, y, endLevel) {
    const range = new Common.SegmentedRange.SegmentedRange(mergeCallback);
    const timeWindowLeft = this.chartViewport.windowLeftTime();
    const timeWindowRight = this.chartViewport.windowRightTime();
    const context = this.context;
    const groupBarHeight = group.style.height;
    if (!this.rawTimelineData) {
      return;
    }
    const entryStartTimes = this.rawTimelineData.entryStartTimes;
    const entryTotalTimes = this.rawTimelineData.entryTotalTimes;
    const timeToPixel = this.chartViewport.timeToPixel();
    for (let level = group.startLevel; level < endLevel; ++level) {
      const levelIndexes = this.timelineLevels ? this.timelineLevels[level] : [];
      const rightIndexOnLevel = Platform2.ArrayUtilities.lowerBound(
        levelIndexes,
        timeWindowRight,
        (time, entryIndex) => time - entryStartTimes[entryIndex]
      ) - 1;
      let lastDrawOffset = Infinity;
      for (let entryIndexOnLevel = rightIndexOnLevel; entryIndexOnLevel >= 0; --entryIndexOnLevel) {
        const entryIndex = levelIndexes[entryIndexOnLevel];
        const entryStartTime = entryStartTimes[entryIndex];
        const barX = this.timeToPositionClipped(entryStartTime);
        const entryEndTime = entryStartTime + entryTotalTimes[entryIndex];
        if (isNaN(entryEndTime) || barX >= lastDrawOffset) {
          continue;
        }
        if (entryEndTime <= timeWindowLeft) {
          break;
        }
        lastDrawOffset = barX;
        const color = this.getColorForEntry(entryIndex);
        const endBarX = this.timeToPositionClipped(entryEndTime);
        const drawOverride = this.#indexToDrawOverride.get(entryIndex);
        if (group.style.useDecoratorsForOverview && drawOverride) {
          const unclippedXStart = this.chartViewport.timeToPosition(entryStartTime);
          const unclippedXEnd = this.chartViewport.timeToPosition(entryEndTime);
          drawOverride(
            context,
            unclippedXStart,
            y,
            unclippedXEnd - unclippedXStart,
            groupBarHeight,
            (time) => this.chartViewport.timeToPosition(time),
            (color2) => this.#transformColor(entryIndex, color2)
          );
          continue;
        }
        if (group.style.useDecoratorsForOverview && this.dataProvider.forceDecoration(entryIndex)) {
          const unclippedBarX = this.chartViewport.timeToPosition(entryStartTime);
          const barWidth = this.#eventBarWidth(this.rawTimelineData, entryIndex);
          context.beginPath();
          context.fillStyle = color;
          context.fillRect(barX, y, barWidth, groupBarHeight - 1);
          this.dataProvider.decorateEntry(
            entryIndex,
            context,
            "",
            barX,
            y,
            barWidth,
            groupBarHeight,
            unclippedBarX,
            timeToPixel,
            (color2) => this.#transformColor(entryIndex, color2)
          );
          continue;
        }
        range.append(new Common.SegmentedRange.Segment(barX, endBarX, color));
      }
    }
    const segments = range.segments().slice().sort((a, b) => a.data.localeCompare(b.data));
    let lastColor;
    context.beginPath();
    for (let i = 0; i < segments.length; ++i) {
      const segment = segments[i];
      if (lastColor !== segments[i].data) {
        context.fill();
        context.beginPath();
        lastColor = segments[i].data;
        context.fillStyle = lastColor;
      }
      context.rect(segment.begin, y, segment.end - segment.begin, groupBarHeight);
    }
    context.fill();
    function mergeCallback(a, b) {
      return a.data === b.data && a.end + 0.4 > b.end ? a : null;
    }
  }
  drawFlowEvents(context, timelineData) {
    const td = this.timelineData();
    if (!td) {
      return;
    }
    const { entryTotalTimes, entryStartTimes, entryLevels } = timelineData;
    const ratio = window.devicePixelRatio;
    const top = this.chartViewport.scrollOffset();
    const arrowLineWidth = 6;
    const arrowWidth = 3;
    context.save();
    context.scale(ratio, ratio);
    context.translate(0, -top);
    const arrowColor = ThemeSupport5.ThemeSupport.instance().getComputedValue("--sys-color-on-surface-subtle");
    context.fillStyle = arrowColor;
    context.strokeStyle = arrowColor;
    for (let i = 0; i < td.initiatorsData.length; ++i) {
      const initiatorsData = td.initiatorsData[i];
      const initiatorStartTime = entryStartTimes[initiatorsData.initiatorIndex];
      const initiatorEndTime = entryStartTimes[initiatorsData.initiatorIndex] + entryTotalTimes[initiatorsData.initiatorIndex];
      const initiatedStartTime = entryStartTimes[initiatorsData.eventIndex];
      const initiatorEndsBeforeInitiatedStart = initiatorEndTime < initiatedStartTime;
      const initiatorArrowStartTime = initiatorEndsBeforeInitiatedStart ? initiatorEndTime : (
        // The blue indicator's width is 2, so add a little bit offset to start the arrow.
        Math.max(initiatorStartTime, this.chartViewport.pixelToTime(5))
      );
      const initiatorArrowEndTime = initiatedStartTime;
      if (initiatorArrowEndTime < this.chartViewport.windowLeftTime()) {
        continue;
      }
      let startX = this.chartViewport.timeToPosition(initiatorArrowStartTime);
      let endX = this.chartViewport.timeToPosition(initiatorArrowEndTime);
      if (initiatorsData.isInitiatorHidden) {
        const { circleEndX } = this.drawCircleAroundCollapseArrow(initiatorsData.initiatorIndex, context, timelineData);
        if (circleEndX) {
          startX = circleEndX;
        }
      }
      if (initiatorsData.isEntryHidden) {
        const { circleStartX } = this.drawCircleAroundCollapseArrow(initiatorsData.eventIndex, context, timelineData);
        if (circleStartX) {
          endX = circleStartX;
        }
      }
      const startLevel = entryLevels[initiatorsData.initiatorIndex];
      const endLevel = entryLevels[initiatorsData.eventIndex];
      const startY = this.levelToOffset(startLevel) + this.levelHeight(startLevel) / 2;
      const endY = this.levelToOffset(endLevel) + this.levelHeight(endLevel) / 2;
      const lineLength = endX - startX;
      context.lineWidth = 1;
      context.shadowColor = "rgba(0, 0, 0, 0.3)";
      context.shadowOffsetX = 2;
      context.shadowOffsetY = 2;
      context.shadowBlur = 3;
      if (lineLength > arrowWidth) {
        context.beginPath();
        context.moveTo(endX, endY);
        context.lineTo(endX - arrowLineWidth, endY - 3);
        context.lineTo(endX - arrowLineWidth, endY + 3);
        context.fill();
      }
      if (initiatorEndsBeforeInitiatedStart) {
        context.beginPath();
        context.moveTo(startX, startY);
        context.lineTo(startX + lineLength / 2, startY);
        context.lineTo(startX + lineLength / 2, endY);
        context.lineTo(endX, endY);
        context.stroke();
      } else {
        context.beginPath();
        context.moveTo(startX, startY);
        context.lineTo(startX, endY);
        context.lineTo(endX, endY);
        context.stroke();
      }
    }
    context.restore();
  }
  drawCircleAroundCollapseArrow(entryIndex, context, timelineData) {
    const decorationsForEvent = timelineData.entryDecorations.at(entryIndex);
    if (!decorationsForEvent?.find((decoration) => decoration.type === "HIDDEN_DESCENDANTS_ARROW" /* HIDDEN_DESCENDANTS_ARROW */)) {
      return {};
    }
    const { entryStartTimes, entryLevels } = timelineData;
    const barWidth = this.#eventBarWidth(timelineData, entryIndex);
    if (barWidth < this.barHeight * 2) {
      return {};
    }
    const entryStartTime = entryStartTimes[entryIndex];
    const barX = this.timeToPositionClipped(entryStartTime);
    const barLevel = entryLevels[entryIndex];
    const barHeight = this.#eventBarHeight(timelineData, entryIndex);
    const barY = this.levelToOffset(barLevel);
    context.save();
    context.beginPath();
    context.rect(barX, barY, barWidth, barHeight);
    context.clip();
    context.lineWidth = 1;
    context.beginPath();
    context.fillStyle = "#474747";
    const triangleCenterX = barX + barWidth - this.barHeight / 2;
    const triangleCenterY = barY + this.barHeight / 2;
    const circleRadius = 6;
    context.beginPath();
    context.arc(triangleCenterX, triangleCenterY, circleRadius, 0, 2 * Math.PI);
    context.stroke();
    context.restore();
    return { circleStartX: triangleCenterX - circleRadius, circleEndX: triangleCenterX + circleRadius };
  }
  /**
   * Draws the vertical dashed lines in the timeline marking where the "Marker" events
   * happened in time.
   */
  drawMarkerLines() {
    const timelineData = this.timelineData();
    if (!timelineData) {
      return;
    }
    const markers = timelineData.markers;
    const left = this.markerIndexBeforeTime(this.minimumBoundary());
    const rightBoundary = this.maximumBoundary();
    const timeToPixel = this.chartViewport.timeToPixel();
    const context = this.context;
    context.save();
    const ratio = window.devicePixelRatio;
    context.scale(ratio, ratio);
    context.translate(0, 3);
    const height = RulerHeight - 1;
    for (let i = left; i < markers.length; i++) {
      const timestamp = markers[i].startTime();
      if (timestamp > rightBoundary) {
        break;
      }
      markers[i].draw(context, this.chartViewport.timeToPosition(timestamp), height, timeToPixel);
    }
    context.restore();
  }
  updateMarkerHighlight() {
    const element = this.markerHighlighElement;
    if (element.parentElement) {
      element.remove();
    }
    const markerIndex = this.highlightedMarkerIndex;
    if (markerIndex === -1) {
      return;
    }
    const timelineData = this.timelineData();
    if (!timelineData) {
      return;
    }
    const marker = timelineData.markers[markerIndex];
    const barX = this.timeToPositionClipped(marker.startTime());
    UI2.Tooltip.Tooltip.install(element, marker.title() || "");
    const style = element.style;
    style.left = barX + "px";
    style.backgroundColor = marker.color();
    this.viewportElement.appendChild(element);
  }
  processTimelineData(timelineData) {
    this.#urlTruncations.names.clear();
    this.#entryTitleCache.clear();
    if (!timelineData) {
      this.timelineLevels = null;
      this.visibleLevelOffsets = null;
      this.visibleLevels = null;
      this.groupOffsets = null;
      this.rawTimelineData = null;
      this.forceDecorationCache = null;
      this.entryColorsCache = null;
      this.dimIndices = null;
      this.colorDimmingCache.clear();
      this.rawTimelineDataLength = 0;
      this.#groupTreeRoot = null;
      this.selectedGroupIndex = -1;
      this.keyboardFocusedGroup = -1;
      this.flameChartDelegate.updateSelectedGroup(this, null);
      return;
    }
    this.rawTimelineData = timelineData;
    this.rawTimelineDataLength = timelineData.entryStartTimes.length;
    this.forceDecorationCache = new Array(this.rawTimelineDataLength);
    this.entryColorsCache = new Array(this.rawTimelineDataLength);
    this.#indexToDrawOverride.clear();
    for (let i = 0; i < this.rawTimelineDataLength; ++i) {
      this.forceDecorationCache[i] = this.dataProvider.forceDecoration(i) ?? false;
      this.entryColorsCache[i] = this.dataProvider.entryColor(i);
      const drawOverride = this.dataProvider.getDrawOverride?.(i);
      if (drawOverride) {
        this.#indexToDrawOverride.set(i, drawOverride);
      }
    }
    const entryCounters = new Uint32Array(this.dataProvider.maxStackDepth() + 1);
    for (let i = 0; i < timelineData.entryLevels.length; ++i) {
      ++entryCounters[timelineData.entryLevels[i]];
    }
    const levelIndexes = new Array(entryCounters.length);
    for (let i = 0; i < levelIndexes.length; ++i) {
      levelIndexes[i] = new Uint32Array(entryCounters[i]);
      entryCounters[i] = 0;
    }
    for (let i = 0; i < timelineData.entryLevels.length; ++i) {
      const level = timelineData.entryLevels[i];
      levelIndexes[level][entryCounters[level]++] = i;
    }
    this.timelineLevels = levelIndexes;
    const groups = this.rawTimelineData.groups || [];
    for (let i = 0; i < groups.length; ++i) {
      const matchingConfig = this.#persistedGroupConfig?.find((c) => c.trackName === groups[i].name);
      const expanded = matchingConfig?.expanded ?? groups[i].expanded ?? false;
      const hidden = matchingConfig?.hidden ?? groups[i].hidden ?? false;
      groups[i].expanded = expanded;
      groups[i].hidden = hidden;
    }
    if (!this.#groupTreeRoot) {
      this.#groupTreeRoot = this.buildGroupTree(groups);
    } else {
      this.updateGroupTree(groups, this.#groupTreeRoot);
    }
    if (this.#persistedGroupConfig && groups.length > 0 && this.#groupTreeRoot && this.#persistedGroupConfig.length === groups.length) {
      this.#reOrderGroupsBasedOnPersistedConfig(this.#persistedGroupConfig, this.#groupTreeRoot);
    }
    this.updateLevelPositions();
    this.updateHeight();
    if (this.selectedGroupIndex === -1) {
      this.selectedGroupIndex = timelineData.selectedGroup ? groups.indexOf(timelineData.selectedGroup) : -1;
    }
    this.keyboardFocusedGroup = this.selectedGroupIndex;
    this.flameChartDelegate.updateSelectedGroup(this, timelineData.selectedGroup);
  }
  /**
   * If we find persisted configuration, we need to update the tree so the
   * children in the tree are ordered in the way they were ordered the last time
   * the user viewed this trace.
   */
  #reOrderGroupsBasedOnPersistedConfig(persistedConfig, root) {
    function traverseAndOrderChildren(node) {
      if (node.children.length) {
        node.children.sort((a, b) => {
          const aIndex = persistedConfig[a.index].visualIndex;
          const bIndex = persistedConfig[b.index].visualIndex;
          return aIndex - bIndex;
        });
      }
      node.children.forEach(traverseAndOrderChildren);
    }
    traverseAndOrderChildren(root);
  }
  /**
   * Builds a tree node for a group. For each group the start level is inclusive and the end level is exclusive.
   * @param group
   * @param index index of the group in the |FlameChartTimelineData.groups[]|
   * @param endLevel The end level of this group, which is also the start level of the next group or the end of all
   * groups
   * @returns the tree node for the group
   */
  #buildGroupTreeNode(group, index, endLevel) {
    return {
      index,
      nestingLevel: group.style.nestingLevel,
      startLevel: group.startLevel,
      endLevel,
      children: []
    };
  }
  /**
   * Builds a tree for the given group array, the tree will be built based on the nesting level.
   * We will add one fake root to represent the top level parent, and the for each tree node, its children means the
   * group nested in. The order of the children matters because it represent the order of groups.
   * So for example if there are Group 0-7, Group 0, 3, 4 have nestingLevel 0, Group 1, 2, 5, 6, 7 have nestingLevel 1.
   * Then we will get a tree like this.
   *              -1(fake root to represent the top level parent)
   *             / | \
   *            /  |  \
   *           0   3   4
   *          / \    / | \
   *         1   2  5  6  7
   * This function is public for test purpose.
   * @param groups the array of all groups, it should be the one from FlameChartTimelineData
   * @returns the root of the Group tree. The root is the fake one we added, which represent the parent for all groups
   */
  buildGroupTree(groups) {
    const treeRoot = {
      index: -1,
      nestingLevel: -1,
      startLevel: 0,
      // If there is no |groups| (for example the JS Profiler), it means all the
      // levels belong to the top level, so just use the max level as the end.
      endLevel: groups.length ? groups[0].startLevel : this.dataProvider.maxStackDepth(),
      children: []
    };
    const groupStack = [treeRoot];
    for (let i = 0; i < groups.length; i++) {
      const group = groups[i];
      const currentGroupNestingLevel = group.style.nestingLevel;
      let parentGroup = groupStack[groupStack.length - 1];
      while (parentGroup && parentGroup.nestingLevel >= currentGroupNestingLevel) {
        groupStack.pop();
        parentGroup = groupStack[groupStack.length - 1];
      }
      const nextGroup = groups[i + 1];
      const endLevel = nextGroup?.startLevel ?? this.dataProvider.maxStackDepth();
      const currentGroupNode = this.#buildGroupTreeNode(group, i, endLevel);
      parentGroup.children.push(currentGroupNode);
      groupStack.push(currentGroupNode);
    }
    return treeRoot;
  }
  /**
   * Updates the tree for the given group array.
   * For a new timeline data, if the groups remains the same (the same here mean the group order inside the |groups|,
   * the start level, style and other attribute can be changed), but other parts are different.
   * For example the |entryLevels[]| or |maxStackDepth| is changed, then we should update the group tree instead of
   * re-build it.
   * So we can keep the order that user manually set.
   * To do this, we go through the tree, and update the start and end level of each group.
   * This function is public for test purpose.
   * @param groups the array of all groups, it should be the one from FlameChartTimelineData
   * @param root the root of the Group tree. The root is the fake one we added, which represent the parent for all groups
   */
  updateGroupTree(groups, root) {
    const maxStackDepth = this.dataProvider.maxStackDepth();
    function traverse(treeNode) {
      const index = treeNode.index;
      if (index < 0) {
        treeNode.startLevel = 0;
        treeNode.endLevel = groups.length ? groups[0].startLevel : maxStackDepth;
      } else {
        if (!groups[index]) {
          console.warn("The |groups| is changed. Please make sure the flamechart is reset after data change in the data provider");
          return;
        }
        treeNode.startLevel = groups[index].startLevel;
        const nextGroup = groups[index + 1];
        treeNode.endLevel = nextGroup?.startLevel ?? maxStackDepth;
      }
      for (const child of treeNode.children) {
        traverse(child);
      }
    }
    traverse(root);
  }
  /**
   * Given a tree, do a preorder traversal, and process the group and the levels in this group.
   * So for a tree like this:
   *              -1
   *             / | \
   *            /  |  \
   *           0   3   4
   *          / \    / | \
   *         1   2  5  6  7
   * The traverse order will be: -1, 0, 1, 2, 3, 4, 5, 6, 7.
   * @param groupNode TreeNode for current group
   * @param currentOffset
   * @param parentGroupIsVisible used to determine if current group's header and its levels are visible
   * @returns the offset (in pixels) after processing current group
   */
  #traverseGroupTreeAndUpdateLevelPositionsForTheGroup(groupNode, currentOffset, parentGroupIsVisible) {
    if (!this.visibleLevels || !this.visibleLevelOffsets || !this.visibleLevelHeights || !this.groupOffsets) {
      return currentOffset;
    }
    const groups = this.rawTimelineData?.groups;
    if (!groups) {
      return currentOffset;
    }
    if (groupNode.index >= groups.length) {
      console.warn("The data from the group tree is outdated. Please make sure the flamechart is reset after data change in the data provider");
      return currentOffset;
    }
    if (groupNode.index >= 0) {
      this.groupOffsets[groupNode.index] = currentOffset;
      if (this.#inTrackConfigEditMode && groups[groupNode.index].name || !groups[groupNode.index].hidden && parentGroupIsVisible && !groups[groupNode.index].style.shareHeaderLine) {
        currentOffset += groups[groupNode.index].style.height;
      }
    }
    let thisGroupIsVisible = false;
    if (groupNode.index < 0) {
      thisGroupIsVisible = true;
    } else {
      const thisGroupIsExpanded = !(this.isGroupCollapsible(groupNode.index) && !groups[groupNode.index].expanded);
      thisGroupIsVisible = !groups[groupNode.index].hidden && thisGroupIsExpanded;
    }
    const thisGroupLevelsAreVisible = thisGroupIsVisible && parentGroupIsVisible;
    for (let level = groupNode.startLevel; level < groupNode.endLevel; level++) {
      if (level >= this.dataProvider.maxStackDepth()) {
        console.warn("The data from the group tree is outdated. Please make sure the flamechart is reset after data change in the data provider");
        return currentOffset;
      }
      const isFirstOnLevel = level === groupNode.startLevel;
      let thisLevelIsVisible;
      if (groupNode.index < 0) {
        thisLevelIsVisible = true;
      } else {
        const isFirstLevelAndForOverview = isFirstOnLevel && groups[groupNode.index].style.useFirstLineForOverview;
        thisLevelIsVisible = !groups[groupNode.index].hidden && (parentGroupIsVisible && (thisGroupLevelsAreVisible || isFirstLevelAndForOverview));
      }
      let height;
      if (groups[groupNode.index]) {
        const isFirstLevelAndNotShareHeaderLine = isFirstOnLevel && !groups[groupNode.index].style.shareHeaderLine;
        const thisGroupIsCollapsed = this.isGroupCollapsible(groupNode.index) && !groups[groupNode.index].expanded;
        if (isFirstLevelAndNotShareHeaderLine || thisGroupIsCollapsed) {
          height = groups[groupNode.index].style.height;
        } else {
          height = groups[groupNode.index].style.itemsHeight ?? this.barHeight;
        }
      } else {
        height = this.barHeight;
      }
      this.visibleLevels[level] = this.#inTrackConfigEditMode ? false : Boolean(thisLevelIsVisible);
      this.visibleLevelOffsets[level] = currentOffset;
      this.visibleLevelHeights[level] = this.#inTrackConfigEditMode ? 0 : height;
      if (groupNode.index < 0 || !groups[groupNode.index].hidden && (thisLevelIsVisible || parentGroupIsVisible && groups[groupNode.index].style.shareHeaderLine && isFirstOnLevel)) {
        currentOffset += this.visibleLevelHeights[level];
      }
    }
    if (groupNode.children.length === 0) {
      return currentOffset;
    }
    for (const child of groupNode.children) {
      if (this.#inTrackConfigEditMode && groups[child.index].name || thisGroupLevelsAreVisible && !groups[child.index]?.hidden && child !== groupNode.children[0]) {
        currentOffset += groups[child.index].style.padding ?? 0;
      }
      currentOffset = this.#traverseGroupTreeAndUpdateLevelPositionsForTheGroup(child, currentOffset, thisGroupLevelsAreVisible);
    }
    return currentOffset;
  }
  updateLevelPositions() {
    if (!this.#groupTreeRoot) {
      console.warn("Please make sure the new timeline data is processed before update the level positions.");
      return;
    }
    const levelCount = this.dataProvider.maxStackDepth();
    const groups = this.rawTimelineData?.groups || [];
    this.visibleLevelOffsets = new Uint32Array(levelCount + 1);
    this.visibleLevelHeights = new Uint32Array(levelCount);
    this.visibleLevels = new Array(levelCount);
    this.groupOffsets = new Uint32Array(groups.length + 1);
    let currentOffset = this.rulerEnabled ? RulerHeight + 2 : 2;
    currentOffset = this.#traverseGroupTreeAndUpdateLevelPositionsForTheGroup(
      this.#groupTreeRoot,
      currentOffset,
      /* parentGroupIsVisible= */
      true
    );
    this.groupOffsets[groups.length] = currentOffset;
    this.visibleLevelOffsets[levelCount] = currentOffset;
  }
  isGroupCollapsible(index) {
    if (!this.rawTimelineData || index < 0) {
      return;
    }
    const groups = this.rawTimelineData.groups || [];
    const style = groups[index].style;
    if (style.collapsible === 1 /* NEVER */) {
      return false;
    }
    if (!style.shareHeaderLine) {
      return style.collapsible === 0 /* ALWAYS */;
    }
    const isLastGroup = index + 1 >= groups.length;
    if (style.collapsible === 2 /* IF_MULTI_ROW */) {
      const nextRowStartLevel = isLastGroup ? this.dataProvider.maxStackDepth() : groups[index + 1].startLevel;
      const rowsInCurrentGroup = nextRowStartLevel - groups[index].startLevel;
      if (rowsInCurrentGroup < 2) {
        return false;
      }
    }
    if (!isLastGroup && groups[index + 1].style.nestingLevel > style.nestingLevel) {
      return true;
    }
    const nextGroupLevel = isLastGroup ? this.dataProvider.maxStackDepth() : groups[index + 1].startLevel;
    if (nextGroupLevel !== groups[index].startLevel + 1) {
      return true;
    }
    return style.height !== style.itemsHeight;
  }
  groupIsLastVisibleTopLevel(groupIndex) {
    if (groupIndex < 0 || !this.rawTimelineData) {
      return true;
    }
    const group = this.rawTimelineData.groups[groupIndex];
    const visibleTopLevelGroupNumber = this.#groupTreeRoot?.children.filter((track) => !this.rawTimelineData?.groups[track.index].hidden).length;
    return visibleTopLevelGroupNumber === 1 && group.style.nestingLevel === 0 && !group.hidden;
  }
  setSelectedEntry(entryIndex) {
    if (this.isMouseOverRevealChildrenArrow(this.lastMouseOffsetX, entryIndex)) {
      this.modifyTree("RESET_CHILDREN" /* RESET_CHILDREN */, entryIndex);
    }
    if (this.selectedEntryIndex === entryIndex) {
      return;
    }
    if (entryIndex !== -1) {
      this.chartViewport.hideRangeSelection();
    }
    this.selectedEntryIndex = entryIndex;
    this.revealEntry(entryIndex);
    this.updateElementPosition(this.selectedElement, this.selectedEntryIndex);
    this.update();
  }
  entryHasDecoration(entryIndex, decorationType) {
    const timelineData = this.timelineData();
    if (!timelineData) {
      return false;
    }
    const decorationsForEvent = timelineData.entryDecorations.at(entryIndex);
    if (decorationsForEvent && decorationsForEvent.length >= 1) {
      return decorationsForEvent.some((decoration) => decoration.type === decorationType);
    }
    return false;
  }
  getCustomDrawnPositionForEntryIndex(entryIndex) {
    const customPos = this.customDrawnPositions.get(entryIndex);
    if (customPos) {
      return customPos;
    }
    return this.markerPositions.get(entryIndex) ?? null;
  }
  /**
   * Retrieves the bounding box coordinates and dimensions of an entry relative to the flame chart viewport canvas.
   * Coordinates account for horizontal time-to-pixel mapping and vertical scroll offset.
   * Returns null if entryIndex is invalid or if the entry lies entirely outside the visible viewport bounds.
   */
  getEntryDimensions(entryIndex) {
    if (entryIndex < 0) {
      return null;
    }
    const timelineData = this.timelineData();
    if (!timelineData || entryIndex >= timelineData.entryStartTimes.length) {
      return null;
    }
    const startTime = timelineData.entryStartTimes[entryIndex];
    const duration = timelineData.entryTotalTimes[entryIndex];
    let barX = 0;
    let barWidth = 0;
    let visible = true;
    const customPos = this.customDrawnPositions.get(entryIndex);
    if (customPos) {
      barX = customPos.x;
      barWidth = customPos.width;
    } else if (Number.isNaN(duration)) {
      const position = this.markerPositions.get(entryIndex);
      if (position) {
        barX = position.x;
        barWidth = position.width;
      } else {
        visible = false;
      }
    } else {
      barX = this.chartViewport.timeToPosition(startTime);
      barWidth = duration * this.chartViewport.timeToPixel();
    }
    if (barX + barWidth <= 0 || barX >= this.offsetWidth) {
      return null;
    }
    const elementMinWidthPx = 2;
    const barCenter = barX + barWidth / 2;
    barWidth = Math.max(barWidth, elementMinWidthPx);
    barX = barCenter - barWidth / 2;
    const entryLevel = timelineData.entryLevels[entryIndex];
    const barY = this.levelToOffset(entryLevel) - this.chartViewport.scrollOffset();
    const barHeight = this.levelHeight(entryLevel);
    if (this.offsetHeight && (barY + barHeight <= 0 || barY >= this.offsetHeight)) {
      return null;
    }
    return {
      x: barX,
      y: barY,
      width: barWidth,
      height: barHeight - 1,
      visible
    };
  }
  /**
   * Update position of an Element. By default, the element is treated as a full entry and it's dimensions are set to the full entry width/length/height.
   * If isDecoration parameter is set to true, the element will be positioned on the right side of the entry and have a square shape where width == height of the entry.
   */
  updateElementPosition(element, entryIndex, isDecoration) {
    if (!element) {
      return;
    }
    element.classList.add("hidden");
    if (entryIndex === -1) {
      return;
    }
    const dimensions = this.getEntryDimensions(entryIndex);
    if (!dimensions) {
      return;
    }
    const style = element.style;
    style.top = dimensions.y + "px";
    const entryHeight = dimensions.height + 1;
    if (isDecoration) {
      style.width = entryHeight + "px";
      style.height = entryHeight + "px";
      style.left = dimensions.x + dimensions.width - entryHeight + "px";
    } else {
      style.width = dimensions.width + "px";
      style.height = dimensions.height + "px";
      style.left = dimensions.x + "px";
    }
    element.classList.toggle("hidden", !dimensions.visible);
    this.viewportElement.appendChild(element);
  }
  // Updates the highlight of an Arrow button that is shown on an entry if it has hidden child entries
  updateHiddenChildrenArrowHighlighPosition(entryIndex) {
    this.revealDescendantsArrowHighlightElement.classList.add("hidden");
    if (entryIndex === -1 || !this.isMouseOverRevealChildrenArrow(this.lastMouseOffsetX, entryIndex)) {
      return;
    }
    this.updateElementPosition(this.revealDescendantsArrowHighlightElement, entryIndex, true);
  }
  /**
   * Clamps a horizontal pixel position to the visible bounds of the flame chart canvas.
   */
  #clampX(x) {
    return Platform2.NumberUtilities.clamp(x, 0, this.offsetWidth);
  }
  /**
   * Converts a timeline timestamp to a horizontal pixel position clamped to the visible canvas bounds.
   */
  timeToPositionClipped(time) {
    return this.#clampX(this.chartViewport.timeToPosition(time));
  }
  /**
   * Returns the amount of pixels a group is vertically offset in the flame chart.
   * Now this function is only used for tests.
   */
  groupIndexToOffsetForTest(groupIndex) {
    if (!this.groupOffsets) {
      throw new Error("No visible group offsets");
    }
    return this.groupOffsets[groupIndex];
  }
  /**
   * Set the edit mode.
   * Now this function is only used for tests.
   */
  setEditModeForTest(editMode) {
    this.#inTrackConfigEditMode = editMode;
  }
  set tooltipElement(element) {
    if (this.popoverElement === element) {
      return;
    }
    this.#renderPopover(nothing);
    if (this.popoverElement.parentElement === this.viewportElement) {
      this.popoverElement.remove();
    }
    this.popoverElement = element;
    this.lastPopoverState = { entryIndex: -1, groupIndex: -1, hiddenEntriesPopover: false };
    if (this.#searchResultEntryIndex !== null) {
      this.showPopoverForSearchResult(this.#searchResultEntryIndex);
    }
  }
  getPopoverElementForTest() {
    return this.popoverElement;
  }
  /**
   * Returns the visibility of a level in the.
   * flame chart.
   */
  levelIsVisible(level) {
    if (!this.visibleLevels) {
      throw new Error("No level visiblibities");
    }
    return this.visibleLevels[level];
  }
  /**
   * Returns the amount of pixels a level is vertically offset in the.
   * flame chart.
   */
  levelToOffset(level) {
    if (!this.visibleLevelOffsets) {
      throw new Error("No visible level offsets");
    }
    return this.visibleLevelOffsets[level];
  }
  levelHeight(level) {
    if (!this.visibleLevelHeights) {
      throw new Error("No visible level heights");
    }
    return this.visibleLevelHeights[level];
  }
  updateBoundaries() {
    this.totalTime = this.dataProvider.totalTime();
    this.#minimumBoundary = this.dataProvider.minimumBoundary();
    this.chartViewport.setBoundaries(this.#minimumBoundary, this.totalTime);
  }
  updateHeight() {
    this.chartViewport.setContentHeight(this.totalContentHeight());
  }
  /**
   * This is the total height that would be required to render the flame chart
   * with no overflows.
   */
  totalContentHeight() {
    return this.levelToOffset(this.dataProvider.maxStackDepth()) + 2;
  }
  onResize() {
    this.#canvasBoundingClientRect = null;
    this.scheduleUpdate();
  }
  setPersistedConfig(config) {
    this.#persistedGroupConfig = config;
  }
  update() {
    if (!this.timelineData()) {
      return;
    }
    this.updateHeight();
    this.updateBoundaries();
    this.draw();
    if (!this.chartViewport.isDragging()) {
      this.updateHighlight();
    }
  }
  // Reset the whole flame chart.
  // It will reset the viewport, which will reset the scrollTop and scrollLeft. So should be careful when call this
  // function. But when the data is "real" changed, especially when groups[] is changed, make sure call this before
  // re-rendering.
  // This will also clear all the selected entry, group, etc.
  // Remember to call |setWindowTimes| before draw the flame chart again.
  reset() {
    if (this.#inTrackConfigEditMode) {
      this.#removeEditModeButton();
      this.#inTrackConfigEditMode = false;
    }
    this.#urlTruncations.names.clear();
    this.#urlTruncations.lastWidth = 0;
    this.#entryTitleCache.clear();
    this.chartViewport.reset();
    this.rawTimelineData = null;
    this.rawTimelineDataLength = 0;
    this.#groupTreeRoot = null;
    this.dimIndices = null;
    this.colorDimmingCache.clear();
    this.highlightedMarkerIndex = -1;
    this.highlightedEntryIndex = -1;
    this.selectedEntryIndex = -1;
    this.selectedGroupIndex = -1;
    this.#searchResultEntryIndex = null;
    this.#renderPopover(nothing);
    this.lastPopoverState = {
      entryIndex: -1,
      groupIndex: -1,
      hiddenEntriesPopover: false
    };
    this.#persistedGroupConfig = null;
  }
  scheduleUpdate() {
    this.chartViewport.scheduleUpdate();
  }
  enabled() {
    return this.rawTimelineDataLength !== 0;
  }
  computePosition(time) {
    return this.chartViewport.timeToPosition(time);
  }
  formatValue(value, precision) {
    return this.dataProvider.formatValue(value - this.zeroTime(), precision);
  }
  maximumBoundary() {
    return Trace.Types.Timing.Milli(this.chartViewport.windowRightTime());
  }
  minimumBoundary() {
    return Trace.Types.Timing.Milli(this.chartViewport.windowLeftTime());
  }
  zeroTime() {
    return Trace.Types.Timing.Milli(this.dataProvider.minimumBoundary());
  }
  boundarySpan() {
    return Trace.Types.Timing.Milli(this.maximumBoundary() - this.minimumBoundary());
  }
  getDimIndices() {
    return this.dimIndices || null;
  }
};
var RulerHeight = 15;
var MinimalTimeWindowMs = 0.5;
var FlameChartDecorationType = /* @__PURE__ */ ((FlameChartDecorationType2) => {
  FlameChartDecorationType2["CANDY"] = "CANDY";
  FlameChartDecorationType2["WARNING_TRIANGLE"] = "WARNING_TRIANGLE";
  FlameChartDecorationType2["HIDDEN_DESCENDANTS_ARROW"] = "HIDDEN_DESCENDANTS_ARROW";
  return FlameChartDecorationType2;
})(FlameChartDecorationType || {});
var decorationDrawOrder = {
  CANDY: 1,
  WARNING_TRIANGLE: 2,
  HIDDEN_DESCENDANTS_ARROW: 3
};
function sortDecorationsForRenderingOrder(decorations) {
  decorations.sort((decoration1, decoration2) => {
    return decorationDrawOrder[decoration1.type] - decorationDrawOrder[decoration2.type];
  });
}
var FlameChartTimelineData = class _FlameChartTimelineData {
  entryLevels;
  entryTotalTimes;
  entryStartTimes;
  /**
   * An array of entry decorations, where each item in the array is an array of
   * decorations for the event at that index.
   **/
  entryDecorations;
  groups;
  /**
   * Markers are events with vertical lines that go down the entire timeline at their start time.
   * These are only used now in the Extensibility API; users can provide a
   * `marker` event
   * (https://developer.chrome.com/docs/devtools/performance/extension#inject_your_data_with_the_user_timings_api)
   * which will render with a vertical line.
   * If you are wondering what we use to draw page events like LCP, those are
   * done via the overlays system. In time, it probably makes sense to use the
   * overlays for e11y marker events too, and then we can remove markers from
   * TimelineData, rather than have two systems to build the same UI...
   */
  markers;
  // These four arrays are used to draw the initiator arrows, and if there are
  // multiple arrows, they should be a chain.
  initiatorsData;
  selectedGroup;
  constructor(entryLevels, entryTotalTimes, entryStartTimes, groups, entryDecorations = [], initiatorsData = []) {
    this.entryLevels = entryLevels;
    this.entryTotalTimes = entryTotalTimes;
    this.entryStartTimes = entryStartTimes;
    this.entryDecorations = entryDecorations;
    this.groups = groups || [];
    this.markers = [];
    this.initiatorsData = initiatorsData || [];
    this.selectedGroup = null;
  }
  // TODO(crbug.com/1501055) Thinking about refactor this class, so we can avoid create a new object when modifying the
  // flame chart.
  static create(data) {
    return new _FlameChartTimelineData(
      data.entryLevels,
      data.entryTotalTimes,
      data.entryStartTimes,
      data.groups,
      data.entryDecorations || [],
      data.initiatorsData || []
    );
  }
  // TODO(crbug.com/1501055) Thinking about refactor this class, so we can avoid create a new object when modifying the
  // flame chart.
  static createEmpty() {
    return new _FlameChartTimelineData(
      [],
      // entry levels: what level on the timeline is an event on,
      [],
      // entry total times: the total duration of an event,
      [],
      // entry start times: the start time of a given event,
      []
      // groups: a list of flame chart groups, which roughly correlate to each individual track
    );
  }
  emptyInitiators() {
    this.initiatorsData = [];
  }
};
var Events = /* @__PURE__ */ ((Events5) => {
  Events5["CANVAS_FOCUSED"] = "CanvasFocused";
  Events5["ENTRY_INVOKED"] = "EntryInvoked";
  Events5["ENTRY_LABEL_ANNOTATION_ADDED"] = "EntryLabelAnnotationAdded";
  Events5["ENTRIES_LINK_ANNOTATION_CREATED"] = "EntriesLinkAnnotationCreated";
  Events5["TRACKS_REORDER_STATE_CHANGED"] = "TracksReorderStateChange";
  Events5["ENTRY_SELECTED"] = "EntrySelected";
  Events5["ENTRY_HOVERED"] = "EntryHovered";
  Events5["LATEST_DRAW_DIMENSIONS"] = "LatestDrawDimensions";
  Events5["MOUSE_MOVE"] = "MouseMove";
  return Events5;
})(Events || {});
function calculatePopoverOffset(options) {
  const { mouseX, mouseY, parentWidth, parentHeight, infoWidth, infoHeight, offsetX, offsetY } = options;
  const quadrants = [
    { left: false, top: false },
    // 0: Bottom-Right
    { left: false, top: true },
    // 1: Top-Right
    { left: true, top: false },
    // 2: Bottom-Left
    { left: true, top: true }
    // 3: Top-Left
  ];
  let x = 0;
  let y = 0;
  for (let pass = 0; pass < 2; ++pass) {
    for (const { left, top } of quadrants) {
      const dx = left ? -offsetX - infoWidth : offsetX;
      const dy = top ? -offsetY - infoHeight : offsetY;
      x = Platform2.NumberUtilities.clamp(mouseX + dx, 0, Math.max(0, parentWidth - infoWidth));
      y = Platform2.NumberUtilities.clamp(mouseY + dy, 0, Math.max(0, parentHeight - infoHeight));
      const mouseOverlapsX = mouseX > x && mouseX < x + infoWidth;
      const mouseOverlapsY = mouseY > y && mouseY < y + infoHeight;
      const popoverFits = pass === 0 ? !mouseOverlapsX && !mouseOverlapsY : !(mouseOverlapsX && mouseOverlapsY);
      if (popoverFits) {
        return { x, y };
      }
    }
  }
  return { x, y };
}

// ../../front_end/ui/legacy/components/perf_ui/ChartViewport.ts
var { classMap, ref, styleMap } = Directives;
var DEFAULT_VIEW = (input, _output, target) => {
  const onMouseMove = (event) => {
    input.onMouseMove({ offsetX: event.offsetX, shiftKey: event.shiftKey, metaKey: event.metaKey });
  };
  const onWheel = (event) => {
    input.onWheel({
      deltaX: event.deltaX,
      deltaY: event.deltaY,
      shiftKey: event.shiftKey,
      ctrlOrCmd: UI3.KeyboardShortcut.KeyboardShortcut.eventHasCtrlEquivalentKey(event)
    });
    event.consume(true);
  };
  const onKeyDown = (event) => {
    const handled = input.onKeyDown({
      code: event.code,
      shiftKey: event.shiftKey,
      hasModifier: UI3.KeyboardShortcut.KeyboardShortcut.hasAtLeastOneModifier(event)
    });
    if (handled) {
      event.consume(true);
    }
  };
  const onKeyUp = (event) => {
    input.onKeyUp(event.shiftKey);
  };
  const onScroll = (event) => {
    if (event.currentTarget instanceof HTMLElement) {
      input.onScroll(event.currentTarget.scrollTop);
    }
  };
  const onPointerDown = (event) => {
    const viewport = event.currentTarget;
    if (!(viewport instanceof HTMLElement)) {
      return;
    }
    if (event.shiftKey) {
      let selectionOffsetShiftX = 0;
      let selectionStartX = 0;
      UI3.UIUtils.elementDragStart(
        viewport,
        (startEvent) => {
          if (!input.onRangeSelectionStart()) {
            return false;
          }
          selectionOffsetShiftX = startEvent.offsetX - startEvent.pageX;
          selectionStartX = startEvent.offsetX;
          return true;
        },
        (dragEvent) => {
          input.onRangeSelectionChange(selectionStartX, dragEvent.pageX + selectionOffsetShiftX);
        },
        () => input.onRangeSelectionEnd(),
        "text",
        event
      );
      return;
    }
    let dragStartPointX = 0;
    let dragStartPointY = 0;
    UI3.UIUtils.elementDragStart(
      viewport,
      (startEvent) => {
        dragStartPointX = startEvent.pageX;
        dragStartPointY = startEvent.pageY;
        input.onPanStart();
        return true;
      },
      (dragEvent) => {
        const deltaX = dragStartPointX - dragEvent.pageX;
        dragStartPointX = dragEvent.pageX;
        const totalDeltaY = dragStartPointY - dragEvent.pageY;
        input.onPan(deltaX, totalDeltaY);
      },
      () => input.onPanEnd(),
      "-webkit-grabbing",
      event
    );
  };
  render2(html2`
    <style>${chartViewport_css_default}</style>
    <div
      class="fill"
      @mousemove=${onMouseMove}
      @mouseout=${input.onMouseOut}
      @wheel=${onWheel}
      @keydown=${onKeyDown}
      @keyup=${onKeyUp}
      @pointerdown=${onPointerDown}
      style=${styleMap({
    // Lets slotted content (e.g. the FlameChart edit button) keep clear of the scrollbar.
    "--chart-viewport-scrollbar-gutter": input.verticalScrollVisible ? "var(--sys-size-8)" : "0px"
  })}>
      <slot></slot>
    </div>
    <div
      class=${classMap({
    "chart-viewport-v-scroll": true,
    "always-show-scrollbar": input.alwaysShowVerticalScroll
  })}
      ?hidden=${!input.verticalScrollVisible}
      @scroll=${onScroll}
      @pointerdown=${(event) => event.stopPropagation()}>
      <div
        style=${styleMap({ height: `${input.contentHeight}px` })}
        ${ref((content) => {
    const scrollElement = content?.parentElement;
    if (!scrollElement?.isConnected || !input.verticalScrollVisible) {
      return;
    }
    if (scrollElement.scrollTop !== input.scrollTop) {
      scrollElement.scrollTop = input.scrollTop;
    }
    input.onScrollbarLayout({ scrollTop: scrollElement.scrollTop, left: scrollElement.offsetLeft });
  })}></div>
    </div>
    <div
      class="chart-cursor-element"
      ?hidden=${!input.cursorVisible}
      style=${styleMap({ left: input.cursorPosition === null ? void 0 : `${input.cursorPosition}px` })}></div>
  `, target);
};
var ChartViewport = class extends UI3.Widget.VBox {
  delegate;
  #alwaysShowVerticalScroll;
  #verticalScrollVisible = true;
  #cursorVisible = false;
  #cursorPosition = null;
  rangeSelectionEnabled;
  #isDragging;
  totalHeight = 0;
  offsetHeight;
  scrollTop = 0;
  rangeSelectionStart;
  rangeSelectionEnd;
  dragStartScrollTop;
  visibleLeftTime;
  visibleRightTime;
  offsetWidth;
  targetLeftTime;
  targetRightTime;
  lastMouseOffsetX;
  minimumBoundary;
  totalTime;
  isUpdateScheduled;
  /**
   * Tracks an in-flight `setWindowTimes` `requestAnimationFrame` loop so high-frequency
   * events (such as trackpad `wheel` zooming and panning) can retarget the animation in
   * place without canceling the pending frame.
   */
  #animState = null;
  #config;
  #view;
  #requestedScrollTop = 0;
  #scrollbarLeft = 0;
  constructor(elementOrDelegate, delegateOrConfig, configOrView, view = DEFAULT_VIEW) {
    const isElement = elementOrDelegate instanceof HTMLElement || elementOrDelegate === void 0;
    super(isElement ? elementOrDelegate : void 0, { useShadowDom: "pure" });
    const delegate = isElement ? delegateOrConfig : elementOrDelegate;
    const config = isElement ? configOrView : delegateOrConfig;
    this.#config = config;
    this.#view = (isElement ? view : configOrView) ?? DEFAULT_VIEW;
    this.delegate = delegate;
    this.#alwaysShowVerticalScroll = false;
    this.rangeSelectionEnabled = true;
    this.#renderNow();
    this.reset();
    this.rangeSelectionStart = null;
    this.rangeSelectionEnd = null;
  }
  performUpdate() {
    const input = {
      alwaysShowVerticalScroll: this.#alwaysShowVerticalScroll,
      verticalScrollVisible: this.#verticalScrollVisible,
      contentHeight: this.totalHeight,
      cursorVisible: this.#cursorVisible,
      cursorPosition: this.#cursorPosition,
      onMouseMove: this.#onMouseMove.bind(this),
      onMouseOut: this.#onMouseOut.bind(this),
      onWheel: this.#onMouseWheel.bind(this),
      onKeyDown: this.#onChartKeyDown.bind(this),
      onKeyUp: this.#onChartKeyUp.bind(this),
      onScroll: this.#onScroll.bind(this),
      onPanStart: this.#onPanStart.bind(this),
      onPan: this.#onPan.bind(this),
      onPanEnd: this.#onPanEnd.bind(this),
      onRangeSelectionStart: this.#onRangeSelectionStart.bind(this),
      onRangeSelectionChange: this.#onRangeSelectionChange.bind(this),
      onRangeSelectionEnd: this.#onRangeSelectionEnd.bind(this),
      scrollTop: this.#requestedScrollTop,
      onScrollbarLayout: this.#onScrollbarLayout.bind(this)
    };
    this.#view(input, void 0, this.contentElement);
  }
  #onScrollbarLayout({ scrollTop, left }) {
    this.scrollTop = scrollTop;
    this.#requestedScrollTop = scrollTop;
    this.#scrollbarLeft = left;
  }
  /**
   * Renders synchronously. This is used instead of `requestUpdate()` when the
   * caller reads the layout right after the change, such as the scrollbar
   * position in `updateContentElementSize()`.
   */
  #renderNow() {
    this.performUpdate();
  }
  #getScrollTop() {
    return this.#requestedScrollTop;
  }
  #setScrollTop(scrollTop) {
    const nextScrollTop = Math.max(0, scrollTop);
    if (nextScrollTop === this.#requestedScrollTop) {
      return;
    }
    this.#requestedScrollTop = nextScrollTop;
    this.requestUpdate();
  }
  alwaysShowVerticalScroll() {
    if (this.#alwaysShowVerticalScroll) {
      return;
    }
    this.#alwaysShowVerticalScroll = true;
    this.updateScrollBar();
    this.requestUpdate();
  }
  disableRangeSelection() {
    this.rangeSelectionEnabled = false;
    this.rangeSelectionStart = null;
    this.rangeSelectionEnd = null;
  }
  isDragging() {
    return this.#isDragging;
  }
  wasShown() {
    super.wasShown();
    this.requestUpdate();
  }
  verticalScrollBarVisible() {
    return this.#verticalScrollVisible;
  }
  updateScrollBar() {
    const showScroll = this.#alwaysShowVerticalScroll || this.totalHeight > this.offsetHeight;
    if (this.#verticalScrollVisible === showScroll) {
      return;
    }
    this.#verticalScrollVisible = showScroll;
    if (!showScroll) {
      this.#scrollbarLeft = 0;
    }
    this.#renderNow();
    this.updateContentElementSize();
  }
  onResize() {
    this.#renderNow();
    this.updateScrollBar();
    this.updateContentElementSize();
    this.scheduleUpdate();
  }
  reset() {
    this.#setScrollTop(0);
    this.scrollTop = 0;
    this.rangeSelectionStart = null;
    this.rangeSelectionEnd = null;
    this.#isDragging = false;
    this.dragStartScrollTop = 0;
    this.visibleLeftTime = 0;
    this.visibleRightTime = 0;
    this.offsetWidth = 0;
    this.offsetHeight = 0;
    this.totalHeight = 0;
    this.targetLeftTime = 0;
    this.targetRightTime = 0;
    this.isUpdateScheduled = false;
    this.#scrollbarLeft = 0;
    this.updateContentElementSize();
  }
  updateContentElementSize() {
    const elementWidth = this.element.offsetWidth;
    let offsetWidth = elementWidth ? this.#scrollbarLeft : 0;
    if (!offsetWidth) {
      offsetWidth = elementWidth;
    }
    this.offsetWidth = offsetWidth;
    this.offsetHeight = this.element.offsetHeight;
    this.delegate.setSize(this.offsetWidth, this.offsetHeight);
  }
  setContentHeight(totalHeight) {
    this.totalHeight = totalHeight;
    this.#renderNow();
    this.updateScrollBar();
    this.updateContentElementSize();
    if (this.scrollTop + this.offsetHeight <= totalHeight) {
      return;
    }
    this.scrollTop = Math.max(0, totalHeight - this.offsetHeight);
    this.#setScrollTop(this.scrollTop);
  }
  /**
   * @param centered If true, scrolls offset to where it is centered on the chart,
   * based on current the this.offsetHeight value.
   */
  setScrollOffset(offset, height, centered) {
    height = height || 0;
    if (centered) {
      const halfPadding = Math.floor(this.offsetHeight / 2);
      if (this.#getScrollTop() > offset) {
        this.#setScrollTop(offset - (height + halfPadding));
      }
    } else if (this.#getScrollTop() > offset) {
      this.#setScrollTop(offset);
    }
    if (this.#getScrollTop() < offset - this.offsetHeight + height) {
      this.#setScrollTop(offset - this.offsetHeight + height);
    }
  }
  scrollOffset() {
    return this.scrollTop;
  }
  chartHeight() {
    return this.offsetHeight;
  }
  setBoundaries(zeroTime, totalTime) {
    this.minimumBoundary = zeroTime;
    this.totalTime = totalTime;
  }
  /**
   * The mouse wheel can results in flamechart zoom, scroll and pan actions, depending on the scroll deltas and the selected navigation:
   *
   * Classic navigation:
   * 1. Mouse Wheel --> Zoom
   * 2. Mouse Wheel + Shift --> Scroll
   * 3. Trackpad: Mouse Wheel AND horizontal scroll (deltaX > deltaY): --> Pan left/right
   *
   * Modern navigation:
   * 1. Mouse Wheel -> Scroll
   * 2. Mouse Wheel + Shift -> Pan left/right
   * 3. Mouse Wheel + Ctrl/Cmd -> Zoom
   * 4. Trackpad: Mouse Wheel AND horizontal scroll (deltaX > deltaY): --> Zoom
   */
  #onMouseWheel(wheel) {
    const navigation = Common2.Settings.Settings.instance().resolve(SettingsUI.TimelineSettings.flamechartSelectedNavigationSettingDescriptor).get();
    const panDelta = (wheel.deltaY || wheel.deltaX) / 53 * this.offsetHeight / 8;
    const zoomDelta = Math.pow(1.2, (wheel.deltaY || wheel.deltaX) * 1 / 53) - 1;
    if (navigation === "classic") {
      if (wheel.shiftKey) {
        this.#setScrollTop(this.#getScrollTop() + panDelta);
      } else if (Math.abs(wheel.deltaX) > Math.abs(wheel.deltaY)) {
        this.handleHorizontalPanGesture(
          wheel.deltaX,
          /* animate */
          true
        );
      } else {
        this.handleZoomGesture(zoomDelta);
      }
    } else if (navigation === "modern") {
      if (wheel.shiftKey) {
        this.handleHorizontalPanGesture(
          panDelta,
          /* animate */
          true
        );
      } else if (Math.abs(wheel.deltaX) > Math.abs(wheel.deltaY)) {
        this.handleHorizontalPanGesture(
          wheel.deltaX,
          /* animate */
          true
        );
      } else if (wheel.ctrlOrCmd) {
        this.handleZoomGesture(zoomDelta);
      } else {
        this.#setScrollTop(this.#getScrollTop() + panDelta);
      }
    }
  }
  #onPanStart() {
    this.#isDragging = true;
    this.dragStartScrollTop = this.#getScrollTop();
    this.delegate.viewportDragStarted?.();
  }
  #onPan(deltaX, totalDeltaY) {
    this.handleHorizontalPanGesture(deltaX);
    this.#setScrollTop(this.dragStartScrollTop + totalDeltaY);
  }
  #onPanEnd() {
    this.#isDragging = false;
  }
  #onRangeSelectionStart() {
    if (!this.rangeSelectionEnabled) {
      return false;
    }
    this.#isDragging = true;
    return true;
  }
  #onRangeSelectionEnd() {
    this.#isDragging = false;
  }
  hideRangeSelection() {
    this.rangeSelectionStart = null;
    this.rangeSelectionEnd = null;
  }
  /**
   * @param startTime the start time of the selection in MilliSeconds
   * @param endTime the end time of the selection in MilliSeconds
   * TODO(crbug.com/346312365): update the type definitions in ChartViewport.ts
   */
  setRangeSelection(startTime, endTime) {
    if (!this.rangeSelectionEnabled) {
      return;
    }
    this.rangeSelectionStart = Math.min(startTime, endTime);
    this.rangeSelectionEnd = Math.max(startTime, endTime);
    this.delegate.updateRangeSelection(this.rangeSelectionStart, this.rangeSelectionEnd);
  }
  onClick(event) {
    const mouseEvent = event;
    const time = this.pixelToTime(mouseEvent.offsetX);
    if (this.rangeSelectionStart !== null && this.rangeSelectionEnd !== null && time >= this.rangeSelectionStart && time <= this.rangeSelectionEnd) {
      return;
    }
    this.hideRangeSelection();
  }
  #onRangeSelectionChange(startX, endX) {
    const clampedEndX = Platform3.NumberUtilities.clamp(endX, 0, this.offsetWidth);
    this.setRangeSelection(this.pixelToTime(startX), this.pixelToTime(clampedEndX));
  }
  #onScroll(scrollTop) {
    this.scrollTop = scrollTop;
    this.#requestedScrollTop = scrollTop;
    this.scheduleUpdate();
  }
  #onMouseOut() {
    this.lastMouseOffsetX = -1;
    this.#showCursor(false);
  }
  #onMouseMove({ offsetX, shiftKey, metaKey }) {
    this.lastMouseOffsetX = offsetX;
    const shouldShowCursor = this.#config.enableCursorElement && shiftKey && !metaKey;
    this.#showCursor(shouldShowCursor, shouldShowCursor ? offsetX : this.#cursorPosition);
  }
  pixelToTime(x) {
    return this.pixelToTimeOffset(x) + this.visibleLeftTime;
  }
  pixelToTimeOffset(x) {
    return x * (this.visibleRightTime - this.visibleLeftTime) / this.offsetWidth;
  }
  timeToPosition(time) {
    return Math.floor(
      (time - this.visibleLeftTime) / (this.visibleRightTime - this.visibleLeftTime) * this.offsetWidth
    );
  }
  timeToPixel() {
    return this.offsetWidth / (this.visibleRightTime - this.visibleLeftTime);
  }
  #showCursor(visible, position = this.#cursorPosition) {
    const cursorVisible = this.#config.enableCursorElement && visible && !this.#isDragging;
    if (this.#cursorVisible === cursorVisible && this.#cursorPosition === position) {
      return;
    }
    this.#cursorVisible = cursorVisible;
    this.#cursorPosition = position;
    this.requestUpdate();
  }
  #onChartKeyDown(key) {
    const position = this.lastMouseOffsetX !== void 0 && this.lastMouseOffsetX >= 0 ? this.lastMouseOffsetX : this.#cursorPosition;
    this.#showCursor(key.shiftKey, position);
    return this.handleZoomPanScrollKeys(key);
  }
  #onChartKeyUp(shiftKey) {
    this.#showCursor(shiftKey);
  }
  /**
   * @returns `true` if the key was handled.
   */
  handleZoomPanScrollKeys(key) {
    if (key.hasModifier && !key.shiftKey) {
      return false;
    }
    const zoomFactor = key.shiftKey ? 0.8 : 0.3;
    const panOffset = 160;
    const scrollOffset = 50;
    switch (key.code) {
      case "KeyA":
        this.handleHorizontalPanGesture(
          -panOffset,
          /* animate */
          true
        );
        break;
      case "KeyD":
        this.handleHorizontalPanGesture(
          panOffset,
          /* animate */
          true
        );
        break;
      case "Equal":
      // '+' key for zoom in
      case "KeyW":
        this.handleZoomGesture(-zoomFactor);
        break;
      case "Minus":
      // '-' key for zoom out
      case "KeyS":
        this.handleZoomGesture(zoomFactor);
        break;
      case "ArrowUp":
        if (key.shiftKey) {
          this.#setScrollTop(this.#getScrollTop() - scrollOffset);
        }
        break;
      case "ArrowDown":
        if (key.shiftKey) {
          this.#setScrollTop(this.#getScrollTop() + scrollOffset);
        }
        break;
      case "ArrowLeft":
        if (key.shiftKey) {
          this.handleHorizontalPanGesture(
            -panOffset,
            /* animate */
            true
          );
        }
        break;
      case "ArrowRight":
        if (key.shiftKey) {
          this.handleHorizontalPanGesture(
            panOffset,
            /* animate */
            true
          );
        }
        break;
      default:
        return false;
    }
    return true;
  }
  handleZoomGesture(zoom) {
    const bounds = { left: this.targetLeftTime, right: this.targetRightTime };
    const cursorTime = this.pixelToTime(this.lastMouseOffsetX || 0);
    bounds.left += (bounds.left - cursorTime) * zoom;
    bounds.right += (bounds.right - cursorTime) * zoom;
    this.requestWindowTimes(
      bounds,
      /* animate */
      true
    );
  }
  handleHorizontalPanGesture(offset, animate) {
    const bounds = { left: this.targetLeftTime, right: this.targetRightTime };
    const timeOffset = Platform3.NumberUtilities.clamp(
      this.pixelToTimeOffset(offset),
      this.minimumBoundary - bounds.left,
      this.totalTime + this.minimumBoundary - bounds.right
    );
    bounds.left += timeOffset;
    bounds.right += timeOffset;
    this.requestWindowTimes(bounds, Boolean(animate));
  }
  requestWindowTimes(bounds, animate) {
    const maxBound = this.minimumBoundary + this.totalTime;
    if (bounds.left < this.minimumBoundary) {
      bounds.right = Math.min(bounds.right + this.minimumBoundary - bounds.left, maxBound);
      bounds.left = this.minimumBoundary;
    } else if (bounds.right > maxBound) {
      bounds.left = Math.max(bounds.left - bounds.right + maxBound, this.minimumBoundary);
      bounds.right = maxBound;
    }
    if (bounds.right - bounds.left < MinimalTimeWindowMs) {
      return;
    }
    this.delegate.windowChanged(bounds.left, bounds.right, animate);
  }
  scheduleUpdate() {
    if (this.#animState !== null || this.isUpdateScheduled) {
      return;
    }
    this.isUpdateScheduled = true;
    void RenderCoordinator.write(() => {
      this.isUpdateScheduled = false;
      this.update();
    });
  }
  update() {
    this.delegate.update();
  }
  #cancelWindowTimesAnimation() {
    if (this.#animState !== null) {
      this.element.window().cancelAnimationFrame(this.#animState.rafId);
      this.#animState = null;
    }
  }
  willHide() {
    super.willHide();
    this.#scrollbarLeft = 0;
    if (this.#animState !== null) {
      this.#cancelWindowTimesAnimation();
      this.setWindowTimes(this.targetLeftTime, this.targetRightTime, false);
    }
  }
  /**
   * Updates the visible window to `[startTime, endTime]`.
   *
   * ### Why in-place retargeting is needed
   * In Chromium's `BeginMainThreadFrame` pipeline, aligned `wheel` input events are
   * dispatched at the start of the frame (`HandleInputEvent`), immediately before
   * `requestAnimationFrame` callbacks (`FireAnimationFrame`) execute in that same frame.
   *
   * Canceling the active `requestAnimationFrame` and starting a new animation anchored
   * at `performance.now()` on every `wheel` event starves itself:
   * 1. `wheel` runs during `HandleInputEvent` and records `start = performance.now()`.
   * 2. Moments later in the same `BeginMainThreadFrame`, `FireAnimationFrame` runs and
   *    passes the frame's vsync clock (`rafClockMs <= start`), so
   *    `(rafClockMs - start) / duration` clamps to `0` and the visible window does not move.
   * 3. On the next vsync, the next `wheel` event cancels the second frame before it can
   *    run and starts over from `completionRatio = 0`, freezing the viewport until scrolling stops.
   *
   * Instead, if an animation is already in flight (`this.#animState !== null`), we preserve
   * the scheduled frame, update `fromLeft`/`fromRight` to the current visible bounds, and
   * backdate `startClockMs` by one clamped frame delta (`[8ms, 32ms]`, or `16ms` on the
   * initial frame) on the next tick so `completionRatio` advances smoothly on every vsync.
   */
  setWindowTimes(startTime, endTime, animate) {
    if (animate && this.#animState !== null && this.targetLeftTime === startTime && this.targetRightTime === endTime) {
      return;
    }
    if (this.#animState === null && this.visibleLeftTime === startTime && this.visibleRightTime === endTime) {
      return;
    }
    const hasInitialWindow = Number.isFinite(this.visibleLeftTime) && Number.isFinite(this.visibleRightTime) && this.visibleRightTime > this.visibleLeftTime;
    const isFiniteTarget = Number.isFinite(startTime) && Number.isFinite(endTime) && endTime > startTime;
    const canAnimate = Boolean(animate) && hasInitialWindow && isFiniteTarget;
    this.targetLeftTime = startTime;
    this.targetRightTime = endTime;
    if (!canAnimate) {
      this.#cancelWindowTimesAnimation();
      this.visibleLeftTime = startTime;
      this.visibleRightTime = endTime;
      this.scheduleUpdate();
      return;
    }
    if (this.#animState !== null) {
      this.#animState.fromLeft = this.visibleLeftTime;
      this.#animState.fromRight = this.visibleRightTime;
      this.#animState.needsRetarget = true;
      return;
    }
    const durationMs = 100;
    const defaultInitialStepMs = 16;
    const state = {
      rafId: 0,
      fromLeft: this.visibleLeftTime,
      fromRight: this.visibleRightTime,
      startClockMs: 0,
      lastRafClockMs: null,
      needsRetarget: true
    };
    this.#animState = state;
    const win = this.element.window();
    const animationStep = (rafClockMs) => {
      if (this.#animState !== state || this.isHidden()) {
        this.#animState = null;
        return;
      }
      if (state.needsRetarget) {
        const frameDeltaMs = state.lastRafClockMs !== null ? Platform3.NumberUtilities.clamp(rafClockMs - state.lastRafClockMs, 8, 32) : defaultInitialStepMs;
        state.startClockMs = rafClockMs - frameDeltaMs;
        state.needsRetarget = false;
      }
      state.lastRafClockMs = rafClockMs;
      const completionRatio = Platform3.NumberUtilities.clamp((rafClockMs - state.startClockMs) / durationMs, 0, 1);
      this.visibleLeftTime = state.fromLeft + (this.targetLeftTime - state.fromLeft) * completionRatio;
      this.visibleRightTime = state.fromRight + (this.targetRightTime - state.fromRight) * completionRatio;
      this.update();
      if (completionRatio < 1) {
        state.rafId = win.requestAnimationFrame(animationStep);
      } else {
        this.#animState = null;
      }
    };
    state.rafId = win.requestAnimationFrame(animationStep);
  }
  windowLeftTime() {
    return this.visibleLeftTime;
  }
  windowRightTime() {
    return this.visibleRightTime;
  }
};

// ../../front_end/ui/legacy/components/perf_ui/FilmStripView.ts
var FilmStripView_exports = {};
__export(FilmStripView_exports, {
  Dialog: () => Dialog2,
  Events: () => Events2,
  FilmStripView: () => FilmStripView
});
import * as Common3 from "../../../../core/common/common.js";
import * as Host3 from "../../../../core/host/host.js";
import * as i18n3 from "../../../../core/i18n/i18n.js";
import * as Trace2 from "../../../../models/trace/trace.js";
import * as VisualLogging2 from "../../../visual_logging/visual_logging.js";
import * as UI4 from "../../legacy.js";

// gen/front_end/ui/legacy/components/perf_ui/filmStripView.css.js
var filmStripView_css_default = `/*
 * Copyright 2015 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

.film-strip-view {
  overflow: auto hidden;
  align-content: flex-start;
  min-height: var(--sys-size-19);
}

.film-strip-view .frame .time {
  font-size: var(--sys-typescale-body5-size);
  margin-top: var(--sys-size-2);
}

.film-strip-view .gray-info-message {
  margin: auto;
}

.film-strip-view .frame {
  background: none;
  border: none;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: var(--sys-size-3);
  flex: none;
  cursor: pointer;
}

.film-strip-view .frame .thumbnail {
  min-width: var(--sys-size-11);
  display: flex;
  flex-direction: row;
  align-items: center;
  pointer-events: none;
  margin: var(--sys-size-3) 0 var(--sys-size-2);
  border: var(--sys-size-2) solid transparent;
}

.film-strip-view .frame:hover .thumbnail,
.film-strip-view .frame:focus .thumbnail {
  border-color: var(--sys-color-primary);
}

.film-strip-view .frame .thumbnail img {
  height: auto;
  width: auto;
  max-width: var(--sys-size-19);
  max-height: var(--sys-size-16);
  pointer-events: none;
  box-shadow: 0 0 var(--sys-size-3) var(--box-shadow-outline-color);
  flex: 0 0 auto;
}

.film-strip-view .frame:hover .thumbnail img,
.film-strip-view .frame:focus .thumbnail img {
  box-shadow: none;
}

.film-strip-image-dialog {
  display: flex;
  flex-direction: column;
  width: 100%;

  .image-box {
    overflow: auto;
    margin: var(--sys-size-7) var(--sys-size-8) var(--sys-size-8)
      var(--sys-size-8);
    border: var(--sys-size-1) solid var(--sys-color-divider);
  }

  img {
    max-height: 80vh;
    max-width: 80vw;
  }

  .time-box {
    margin: 0 var(--sys-size-3);
  }

  .button-box {
    display: flex;
    align-items: center;
    justify-content: center;
    margin: var(--sys-size-6) 0 var(--sys-size-5);
  }
}

/*# sourceURL=${import.meta.resolve("./filmStripView.css")} */`;

// ../../front_end/ui/legacy/components/perf_ui/FilmStripView.ts
var UIStrings2 = {
  /**
   * @description Tooltip text for a screenshot frame in the film strip view of the Performance panel.
   */
  doubleclickToZoomImageClickTo: "Double-click to zoom image. Click to view preceding requests.",
  /**
   * @description Accessible label for a screenshot frame in the film strip view of the Network panel.
   * @example {3ms} PH1
   */
  screenshotForSSelectToView: "Screenshot for {PH1} - select to view preceding requests",
  /**
   * @description Alt text for a screenshot thumbnail image in the film strip view.
   */
  screenshot: "Screenshot",
  /**
   * @description Tooltip text for the previous frame button in the film strip dialog.
   */
  previousFrame: "Previous frame",
  /**
   * @description Tooltip text for the next frame button in the film strip dialog.
   */
  nextFrame: "Next frame"
};
var str_2 = i18n3.i18n.registerUIStrings("ui/legacy/components/perf_ui/FilmStripView.ts", UIStrings2);
var i18nString2 = i18n3.i18n.getLocalizedString.bind(void 0, str_2);
var FilmStripViewBase = Common3.ObjectWrapper.eventMixin(
  UI4.Widget.HBox
);
var FilmStripView = class _FilmStripView extends FilmStripViewBase {
  statusLabel;
  zeroTime = Trace2.Types.Timing.Milli(0);
  #filmStrip = null;
  constructor() {
    super({ useShadowDom: true });
    this.registerRequiredCSS(filmStripView_css_default);
    this.contentElement.classList.add("film-strip-view");
    this.statusLabel = this.contentElement.createChild("div", "gray-info-message");
    this.reset();
  }
  static setImageData(imageElement, dataUri) {
    if (dataUri) {
      imageElement.src = dataUri;
    }
  }
  setModel(filmStrip) {
    this.#filmStrip = filmStrip;
    this.zeroTime = Trace2.Helpers.Timing.microToMilli(filmStrip.zeroTime);
    if (!this.#filmStrip.frames.length) {
      this.reset();
      return;
    }
    this.update();
  }
  createFrameElement(frame) {
    const time = Trace2.Helpers.Timing.microToMilli(frame.screenshotEvent.ts);
    const frameTime = i18n3.TimeUtilities.millisToString(time - this.zeroTime);
    const element = document.createElement("button");
    element.classList.add("frame");
    UI4.Tooltip.Tooltip.install(element, i18nString2(UIStrings2.doubleclickToZoomImageClickTo));
    element.createChild("div", "time").textContent = frameTime;
    element.tabIndex = 0;
    element.setAttribute("jslog", `${VisualLogging2.preview("film-strip").track({ click: true, dblclick: true })}`);
    element.setAttribute("aria-label", i18nString2(UIStrings2.screenshotForSSelectToView, { PH1: frameTime }));
    UI4.ARIAUtils.markAsButton(element);
    const imageElement = element.createChild("div", "thumbnail").createChild("img");
    imageElement.alt = i18nString2(UIStrings2.screenshot);
    element.addEventListener("mousedown", this.onMouseEvent.bind(this, "FrameSelected" /* FRAME_SELECTED */, time), false);
    element.addEventListener("mouseenter", this.onMouseEvent.bind(this, "FrameEnter" /* FRAME_ENTER */, time), false);
    element.addEventListener("mouseout", this.onMouseEvent.bind(this, "FrameExit" /* FRAME_EXIT */, time), false);
    element.addEventListener("dblclick", this.onDoubleClick.bind(this, frame), false);
    element.addEventListener("focusin", this.onMouseEvent.bind(this, "FrameEnter" /* FRAME_ENTER */, time), false);
    element.addEventListener("focusout", this.onMouseEvent.bind(this, "FrameExit" /* FRAME_EXIT */, time), false);
    const imgData = Trace2.Handlers.ModelHandlers.Screenshots.screenshotImageDataUri(frame.screenshotEvent);
    _FilmStripView.setImageData(imageElement, imgData);
    return element;
  }
  update() {
    const frames = this.#filmStrip?.frames;
    if (!frames || frames.length < 1) {
      return;
    }
    const frameElements = frames.map((frame) => this.createFrameElement(frame));
    this.contentElement.removeChildren();
    for (const element of frameElements) {
      this.contentElement.appendChild(element);
    }
  }
  onMouseEvent(eventName, timestamp) {
    this.dispatchEventToListeners(eventName, timestamp);
  }
  onDoubleClick(filmStripFrame) {
    if (!this.#filmStrip) {
      return;
    }
    Dialog2.fromFilmStrip(this.#filmStrip, filmStripFrame.index);
  }
  reset() {
    this.zeroTime = Trace2.Types.Timing.Milli(0);
    this.contentElement.removeChildren();
    this.contentElement.appendChild(this.statusLabel);
  }
  setStatusText(text) {
    this.statusLabel.textContent = text;
  }
};
var Events2 = /* @__PURE__ */ ((Events5) => {
  Events5["FRAME_SELECTED"] = "FrameSelected";
  Events5["FRAME_ENTER"] = "FrameEnter";
  Events5["FRAME_EXIT"] = "FrameExit";
  return Events5;
})(Events2 || {});
var Dialog2 = class _Dialog {
  widget;
  index;
  dialog = null;
  #data;
  static fromFilmStrip(filmStrip, selectedFrameIndex) {
    const data = {
      source: "Trace",
      frames: filmStrip.frames,
      index: selectedFrameIndex,
      zeroTime: Trace2.Helpers.Timing.microToMilli(filmStrip.zeroTime)
    };
    return new _Dialog(data);
  }
  constructor(data) {
    this.#data = data;
    this.index = data.index;
    const prevButton = UI4.UIUtils.createTextButton("\u25C0", this.onPrevFrame.bind(this));
    UI4.Tooltip.Tooltip.install(prevButton, i18nString2(UIStrings2.previousFrame));
    const nextButton = UI4.UIUtils.createTextButton("\u25B6", this.onNextFrame.bind(this));
    UI4.Tooltip.Tooltip.install(nextButton, i18nString2(UIStrings2.nextFrame));
    this.widget = new UI4.Widget.Widget({ classes: ["film-strip-image-dialog"] });
    this.widget.registerRequiredCSS(filmStripView_css_default);
    const imageBox = document.createElement("div");
    imageBox.classList.add("image-box");
    const image = document.createElement("img");
    image.setAttribute("data-film-strip-dialog-img", "");
    imageBox.append(image);
    const buttonBox = document.createElement("div");
    buttonBox.classList.add("button-box");
    const timeBox = document.createElement("div");
    timeBox.classList.add("time-box");
    buttonBox.append(prevButton);
    buttonBox.append(timeBox);
    buttonBox.append(nextButton);
    this.widget.contentElement.append(imageBox);
    this.widget.contentElement.append(buttonBox);
    this.widget.element.tabIndex = 0;
    this.widget.contentElement.append();
    this.widget.contentElement.addEventListener("keydown", this.keyDown.bind(this), false);
    this.dialog = null;
    void this.render();
  }
  hide() {
    if (this.dialog) {
      this.dialog.hide();
    }
  }
  #framesCount() {
    return this.#data.frames.length;
  }
  #zeroTime() {
    return this.#data.zeroTime;
  }
  resize() {
    if (!this.dialog) {
      this.dialog = new UI4.Dialog.Dialog();
      this.widget.show(this.dialog.contentElement);
      this.dialog.setDefaultFocusedElement(this.widget.element);
      this.dialog.show();
    }
    this.dialog.setSizeBehavior(UI4.GlassPane.SizeBehavior.MEASURE_CONTENT);
  }
  keyDown(event) {
    const keyboardEvent = event;
    switch (keyboardEvent.key) {
      case "ArrowLeft":
        if (Host3.Platform.isMac() && keyboardEvent.metaKey) {
          this.onFirstFrame();
        } else {
          this.onPrevFrame();
        }
        break;
      case "ArrowRight":
        if (Host3.Platform.isMac() && keyboardEvent.metaKey) {
          this.onLastFrame();
        } else {
          this.onNextFrame();
        }
        break;
      case "Home":
        this.onFirstFrame();
        break;
      case "End":
        this.onLastFrame();
        break;
    }
  }
  onPrevFrame() {
    if (this.index > 0) {
      --this.index;
    }
    void this.render();
  }
  onNextFrame() {
    if (this.index < this.#framesCount() - 1) {
      ++this.index;
    }
    void this.render();
  }
  onFirstFrame() {
    this.index = 0;
    void this.render();
  }
  onLastFrame() {
    this.index = this.#framesCount() - 1;
    void this.render();
  }
  render() {
    const frame = this.#data.frames[this.index];
    const timestamp = Trace2.Helpers.Timing.microToMilli(frame.screenshotEvent.ts);
    const timeBox = this.widget.contentElement.querySelector(".time-box");
    if (timeBox) {
      timeBox.textContent = i18n3.TimeUtilities.millisToString(timestamp - this.#zeroTime());
    }
    const image = this.widget.contentElement.querySelector("img");
    if (!image) {
      return;
    }
    image.setAttribute("data-frame-index", this.index.toString());
    const imgData = Trace2.Handlers.ModelHandlers.Screenshots.screenshotImageDataUri(frame.screenshotEvent);
    FilmStripView.setImageData(image, imgData);
    this.resize();
  }
};

// ../../front_end/ui/legacy/components/perf_ui/GCActionDelegate.ts
var GCActionDelegate_exports = {};
__export(GCActionDelegate_exports, {
  GCActionDelegate: () => GCActionDelegate
});
import * as i18n5 from "../../../../core/i18n/i18n.js";
import * as SDK from "../../../../core/sdk/sdk.js";
import * as Snackbars from "../../../components/snackbars/snackbars.js";
var UIStrings3 = {
  /**
   * @description Notification message shown when garbage collection completes.
   */
  garbageCollectionCompleted: "Garbage collection completed"
};
var str_3 = i18n5.i18n.registerUIStrings("ui/legacy/components/perf_ui/GCActionDelegate.ts", UIStrings3);
var i18nString3 = i18n5.i18n.getLocalizedString.bind(void 0, str_3);
var GCActionDelegate = class {
  handleAction(_context, _actionId) {
    const promises = SDK.TargetManager.TargetManager.instance().models(SDK.HeapProfilerModel.HeapProfilerModel).map((heapProfilerModel) => heapProfilerModel.collectGarbage());
    void Promise.all(promises).then(() => {
      Snackbars.Snackbar.Snackbar.show({ message: i18nString3(UIStrings3.garbageCollectionCompleted) });
    });
    return true;
  }
};

// ../../front_end/ui/legacy/components/perf_ui/LineLevelProfile.ts
var LineLevelProfile_exports = {};
__export(LineLevelProfile_exports, {
  Helper: () => Helper,
  Performance: () => Performance
});
import * as SDK2 from "../../../../core/sdk/sdk.js";
import * as Bindings from "../../../../models/bindings/bindings.js";
import * as Workspace from "../../../../models/workspace/workspace.js";
var performanceInstance;
var Performance = class _Performance {
  helper;
  constructor() {
    this.helper = new Helper(Workspace.UISourceCode.DecoratorType.PERFORMANCE);
  }
  static instance(opts = { forceNew: null }) {
    const { forceNew } = opts;
    if (!performanceInstance || forceNew) {
      performanceInstance = new _Performance();
    }
    return performanceInstance;
  }
  initialize(profiles, target) {
    this.helper.reset();
    for (const profile of profiles) {
      this.appendCPUProfile(profile, target);
    }
    void this.helper.update();
  }
  appendLegacyCPUProfile(profile, target) {
    const nodesToGo = [profile.profileHead];
    const sampleDuration = (profile.profileEndTime - profile.profileStartTime) / profile.totalHitCount;
    while (nodesToGo.length) {
      const nodes = nodesToGo.pop()?.children ?? [];
      for (let i = 0; i < nodes.length; ++i) {
        const node = nodes[i];
        nodesToGo.push(node);
        if (!node.url || !node.positionTicks) {
          continue;
        }
        for (let j = 0; j < node.positionTicks.length; ++j) {
          const lineInfo = node.positionTicks[j];
          const line = lineInfo.line;
          const time = lineInfo.ticks * sampleDuration;
          this.helper.addLocationData(target, node.url, { line, column: 1 }, time);
        }
      }
    }
  }
  appendCPUProfile(profile, target) {
    if (!profile.lines) {
      this.appendLegacyCPUProfile(profile, target);
      return;
    }
    if (!profile.samples || !profile.columns) {
      return;
    }
    for (let i = 1; i < profile.samples.length; ++i) {
      const line = profile.lines[i];
      const column = profile.columns?.[i];
      if (!line || !column) {
        continue;
      }
      const node = profile.nodeByIndex(i);
      if (!node) {
        continue;
      }
      const scriptIdOrUrl = Number(node.scriptId) || node.url;
      if (!scriptIdOrUrl) {
        continue;
      }
      const time = profile.timestamps[i] - profile.timestamps[i - 1];
      this.helper.addLocationData(target, scriptIdOrUrl, { line, column }, time);
    }
  }
};
var Helper = class {
  type;
  locationPool = new Bindings.LiveLocation.LiveLocationPool();
  /**
   * Given a location in a script (with line and column numbers being 1-based) stores
   * the time spent at that location in a performance profile.
   */
  locationData = /* @__PURE__ */ new Map();
  constructor(type) {
    this.type = type;
    this.reset();
  }
  reset() {
    this.locationData = /* @__PURE__ */ new Map();
  }
  /**
   * Stores the time taken running a given script location (line and column)
   */
  addLocationData(target, scriptIdOrUrl, { line, column }, data) {
    let targetData = this.locationData.get(target);
    if (!targetData) {
      targetData = /* @__PURE__ */ new Map();
      this.locationData.set(target, targetData);
    }
    let scriptData = targetData.get(scriptIdOrUrl);
    if (!scriptData) {
      scriptData = /* @__PURE__ */ new Map();
      targetData.set(scriptIdOrUrl, scriptData);
    }
    let lineData = scriptData.get(line);
    if (!lineData) {
      lineData = /* @__PURE__ */ new Map();
      scriptData.set(line, lineData);
    }
    lineData.set(column, (lineData.get(column) || 0) + data);
  }
  async update() {
    this.locationPool.disposeAll();
    const decorationsBySource = /* @__PURE__ */ new Map();
    const pending = [];
    for (const [target, scriptToLineMap] of this.locationData) {
      const debuggerModel = target ? target.model(SDK2.DebuggerModel.DebuggerModel) : null;
      for (const [scriptIdOrUrl, lineToDataMap] of scriptToLineMap) {
        const workspace = Workspace.Workspace.WorkspaceImpl.instance();
        if (debuggerModel) {
          const workspaceBinding = Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance();
          for (const [lineNumber, lineData] of lineToDataMap) {
            for (const [columnNumber, data] of lineData) {
              const zeroBasedLine = lineNumber - 1;
              const zeroBasedColumn = columnNumber - 1;
              if (target) {
                const rawLocation = typeof scriptIdOrUrl === "string" ? debuggerModel.createRawLocationByURL(scriptIdOrUrl, zeroBasedLine, zeroBasedColumn || 0) : debuggerModel.createRawLocationByScriptId(
                  String(scriptIdOrUrl),
                  zeroBasedLine,
                  zeroBasedColumn || 0
                );
                if (rawLocation) {
                  pending.push(workspaceBinding.rawLocationToUILocation(rawLocation).then((uiLocation) => {
                    if (!uiLocation) {
                      return;
                    }
                    this.addLineColumnData(
                      decorationsBySource,
                      uiLocation.uiSourceCode,
                      uiLocation.lineNumber + 1,
                      (uiLocation.columnNumber ?? 0) + 1,
                      data
                    );
                    if (uiLocation.uiSourceCode.contentType().isFromSourceMap()) {
                      const script = rawLocation.script();
                      const uiSourceCode = script ? workspaceBinding.uiSourceCodeForScript(script) : null;
                      if (uiSourceCode) {
                        this.addLineColumnData(decorationsBySource, uiSourceCode, lineNumber, columnNumber, data);
                      }
                    }
                  }));
                }
              }
            }
          }
        } else if (typeof scriptIdOrUrl === "string") {
          const uiSourceCode = workspace.uiSourceCodeForURL(scriptIdOrUrl);
          if (uiSourceCode) {
            decorationsBySource.set(uiSourceCode, lineToDataMap);
          }
        }
      }
      await Promise.all(pending);
      for (const [uiSourceCode, lineMap] of decorationsBySource) {
        uiSourceCode.setDecorationData(this.type, lineMap);
      }
    }
    for (const uiSourceCode of Workspace.Workspace.WorkspaceImpl.instance().uiSourceCodes()) {
      if (!decorationsBySource.has(uiSourceCode)) {
        uiSourceCode.setDecorationData(this.type, void 0);
      }
    }
  }
  addLineColumnData(decorationsBySource, uiSourceCode, lineOneIndexed, columnOneIndexed, data) {
    let lineMap = decorationsBySource.get(uiSourceCode);
    if (!lineMap) {
      lineMap = /* @__PURE__ */ new Map();
      decorationsBySource.set(uiSourceCode, lineMap);
    }
    let columnMap = lineMap.get(lineOneIndexed);
    if (!columnMap) {
      columnMap = /* @__PURE__ */ new Map();
      lineMap.set(lineOneIndexed, columnMap);
    }
    columnMap.set(columnOneIndexed, (columnMap.get(columnOneIndexed) ?? 0) + data);
  }
};

// ../../front_end/ui/legacy/components/perf_ui/NetworkPriorities.ts
var NetworkPriorities_exports = {};
__export(NetworkPriorities_exports, {
  networkPriorityWeight: () => networkPriorityWeight,
  priorityUILabelMap: () => priorityUILabelMap,
  uiLabelForNetworkPriority: () => uiLabelForNetworkPriority,
  uiLabelToNetworkPriority: () => uiLabelToNetworkPriority
});
import * as i18n7 from "../../../../core/i18n/i18n.js";

// gen/front_end/generated/protocol.ts
var Accessibility;
((Accessibility2) => {
  let AXValueType;
  ((AXValueType2) => {
    AXValueType2["Boolean"] = "boolean";
    AXValueType2["Tristate"] = "tristate";
    AXValueType2["BooleanOrUndefined"] = "booleanOrUndefined";
    AXValueType2["Idref"] = "idref";
    AXValueType2["IdrefList"] = "idrefList";
    AXValueType2["Integer"] = "integer";
    AXValueType2["Node"] = "node";
    AXValueType2["NodeList"] = "nodeList";
    AXValueType2["Number"] = "number";
    AXValueType2["String"] = "string";
    AXValueType2["ComputedString"] = "computedString";
    AXValueType2["Token"] = "token";
    AXValueType2["TokenList"] = "tokenList";
    AXValueType2["DomRelation"] = "domRelation";
    AXValueType2["Role"] = "role";
    AXValueType2["InternalRole"] = "internalRole";
    AXValueType2["ValueUndefined"] = "valueUndefined";
  })(AXValueType = Accessibility2.AXValueType || (Accessibility2.AXValueType = {}));
  let AXValueSourceType;
  ((AXValueSourceType2) => {
    AXValueSourceType2["Attribute"] = "attribute";
    AXValueSourceType2["Implicit"] = "implicit";
    AXValueSourceType2["Style"] = "style";
    AXValueSourceType2["Contents"] = "contents";
    AXValueSourceType2["Placeholder"] = "placeholder";
    AXValueSourceType2["RelatedElement"] = "relatedElement";
  })(AXValueSourceType = Accessibility2.AXValueSourceType || (Accessibility2.AXValueSourceType = {}));
  let AXValueNativeSourceType;
  ((AXValueNativeSourceType2) => {
    AXValueNativeSourceType2["Description"] = "description";
    AXValueNativeSourceType2["Figcaption"] = "figcaption";
    AXValueNativeSourceType2["Label"] = "label";
    AXValueNativeSourceType2["Labelfor"] = "labelfor";
    AXValueNativeSourceType2["Labelwrapped"] = "labelwrapped";
    AXValueNativeSourceType2["Legend"] = "legend";
    AXValueNativeSourceType2["Rubyannotation"] = "rubyannotation";
    AXValueNativeSourceType2["Tablecaption"] = "tablecaption";
    AXValueNativeSourceType2["Title"] = "title";
    AXValueNativeSourceType2["Other"] = "other";
  })(AXValueNativeSourceType = Accessibility2.AXValueNativeSourceType || (Accessibility2.AXValueNativeSourceType = {}));
  let AXPropertyName;
  ((AXPropertyName2) => {
    AXPropertyName2["Actions"] = "actions";
    AXPropertyName2["Busy"] = "busy";
    AXPropertyName2["Disabled"] = "disabled";
    AXPropertyName2["Editable"] = "editable";
    AXPropertyName2["Focusable"] = "focusable";
    AXPropertyName2["Focused"] = "focused";
    AXPropertyName2["Hidden"] = "hidden";
    AXPropertyName2["HiddenRoot"] = "hiddenRoot";
    AXPropertyName2["Invalid"] = "invalid";
    AXPropertyName2["Keyshortcuts"] = "keyshortcuts";
    AXPropertyName2["Settable"] = "settable";
    AXPropertyName2["Roledescription"] = "roledescription";
    AXPropertyName2["Live"] = "live";
    AXPropertyName2["Atomic"] = "atomic";
    AXPropertyName2["Relevant"] = "relevant";
    AXPropertyName2["Root"] = "root";
    AXPropertyName2["Autocomplete"] = "autocomplete";
    AXPropertyName2["HasPopup"] = "hasPopup";
    AXPropertyName2["Level"] = "level";
    AXPropertyName2["Multiselectable"] = "multiselectable";
    AXPropertyName2["Orientation"] = "orientation";
    AXPropertyName2["Multiline"] = "multiline";
    AXPropertyName2["Readonly"] = "readonly";
    AXPropertyName2["Required"] = "required";
    AXPropertyName2["Valuemin"] = "valuemin";
    AXPropertyName2["Valuemax"] = "valuemax";
    AXPropertyName2["Valuetext"] = "valuetext";
    AXPropertyName2["Checked"] = "checked";
    AXPropertyName2["Expanded"] = "expanded";
    AXPropertyName2["Modal"] = "modal";
    AXPropertyName2["Pressed"] = "pressed";
    AXPropertyName2["Selected"] = "selected";
    AXPropertyName2["Activedescendant"] = "activedescendant";
    AXPropertyName2["Controls"] = "controls";
    AXPropertyName2["Describedby"] = "describedby";
    AXPropertyName2["Details"] = "details";
    AXPropertyName2["Errormessage"] = "errormessage";
    AXPropertyName2["Flowto"] = "flowto";
    AXPropertyName2["Labelledby"] = "labelledby";
    AXPropertyName2["Owns"] = "owns";
    AXPropertyName2["Url"] = "url";
    AXPropertyName2["ActiveFullscreenElement"] = "activeFullscreenElement";
    AXPropertyName2["ActiveModalDialog"] = "activeModalDialog";
    AXPropertyName2["ActiveAriaModalDialog"] = "activeAriaModalDialog";
    AXPropertyName2["AriaHiddenElement"] = "ariaHiddenElement";
    AXPropertyName2["AriaHiddenSubtree"] = "ariaHiddenSubtree";
    AXPropertyName2["EmptyAlt"] = "emptyAlt";
    AXPropertyName2["EmptyText"] = "emptyText";
    AXPropertyName2["InertElement"] = "inertElement";
    AXPropertyName2["InertSubtree"] = "inertSubtree";
    AXPropertyName2["LabelContainer"] = "labelContainer";
    AXPropertyName2["LabelFor"] = "labelFor";
    AXPropertyName2["NotRendered"] = "notRendered";
    AXPropertyName2["NotVisible"] = "notVisible";
    AXPropertyName2["PresentationalRole"] = "presentationalRole";
    AXPropertyName2["ProbablyPresentational"] = "probablyPresentational";
    AXPropertyName2["InactiveCarouselTabContent"] = "inactiveCarouselTabContent";
    AXPropertyName2["Uninteresting"] = "uninteresting";
  })(AXPropertyName = Accessibility2.AXPropertyName || (Accessibility2.AXPropertyName = {}));
})(Accessibility || (Accessibility = {}));
var Animation;
((Animation2) => {
  let AnimationType;
  ((AnimationType2) => {
    AnimationType2["CSSTransition"] = "CSSTransition";
    AnimationType2["CSSAnimation"] = "CSSAnimation";
    AnimationType2["WebAnimation"] = "WebAnimation";
  })(AnimationType = Animation2.AnimationType || (Animation2.AnimationType = {}));
})(Animation || (Animation = {}));
var Audits;
((Audits2) => {
  let CookieExclusionReason;
  ((CookieExclusionReason2) => {
    CookieExclusionReason2["ExcludeSameSiteUnspecifiedTreatedAsLax"] = "ExcludeSameSiteUnspecifiedTreatedAsLax";
    CookieExclusionReason2["ExcludeSameSiteNoneInsecure"] = "ExcludeSameSiteNoneInsecure";
    CookieExclusionReason2["ExcludeSameSiteLax"] = "ExcludeSameSiteLax";
    CookieExclusionReason2["ExcludeSameSiteStrict"] = "ExcludeSameSiteStrict";
    CookieExclusionReason2["ExcludeDomainNonASCII"] = "ExcludeDomainNonASCII";
    CookieExclusionReason2["ExcludeThirdPartyPhaseout"] = "ExcludeThirdPartyPhaseout";
    CookieExclusionReason2["ExcludePortMismatch"] = "ExcludePortMismatch";
    CookieExclusionReason2["ExcludeSchemeMismatch"] = "ExcludeSchemeMismatch";
  })(CookieExclusionReason = Audits2.CookieExclusionReason || (Audits2.CookieExclusionReason = {}));
  let CookieWarningReason;
  ((CookieWarningReason2) => {
    CookieWarningReason2["WarnSameSiteUnspecifiedCrossSiteContext"] = "WarnSameSiteUnspecifiedCrossSiteContext";
    CookieWarningReason2["WarnSameSiteNoneInsecure"] = "WarnSameSiteNoneInsecure";
    CookieWarningReason2["WarnSameSiteUnspecifiedLaxAllowUnsafe"] = "WarnSameSiteUnspecifiedLaxAllowUnsafe";
    CookieWarningReason2["WarnSameSiteStrictLaxDowngradeStrict"] = "WarnSameSiteStrictLaxDowngradeStrict";
    CookieWarningReason2["WarnSameSiteStrictCrossDowngradeStrict"] = "WarnSameSiteStrictCrossDowngradeStrict";
    CookieWarningReason2["WarnSameSiteStrictCrossDowngradeLax"] = "WarnSameSiteStrictCrossDowngradeLax";
    CookieWarningReason2["WarnSameSiteLaxCrossDowngradeStrict"] = "WarnSameSiteLaxCrossDowngradeStrict";
    CookieWarningReason2["WarnSameSiteLaxCrossDowngradeLax"] = "WarnSameSiteLaxCrossDowngradeLax";
    CookieWarningReason2["WarnAttributeValueExceedsMaxSize"] = "WarnAttributeValueExceedsMaxSize";
    CookieWarningReason2["WarnDomainNonASCII"] = "WarnDomainNonASCII";
    CookieWarningReason2["WarnThirdPartyPhaseout"] = "WarnThirdPartyPhaseout";
    CookieWarningReason2["WarnCrossSiteRedirectDowngradeChangesInclusion"] = "WarnCrossSiteRedirectDowngradeChangesInclusion";
    CookieWarningReason2["WarnDeprecationTrialMetadata"] = "WarnDeprecationTrialMetadata";
    CookieWarningReason2["WarnThirdPartyCookieHeuristic"] = "WarnThirdPartyCookieHeuristic";
  })(CookieWarningReason = Audits2.CookieWarningReason || (Audits2.CookieWarningReason = {}));
  let CookieOperation;
  ((CookieOperation2) => {
    CookieOperation2["SetCookie"] = "SetCookie";
    CookieOperation2["ReadCookie"] = "ReadCookie";
  })(CookieOperation = Audits2.CookieOperation || (Audits2.CookieOperation = {}));
  let InsightType;
  ((InsightType2) => {
    InsightType2["GitHubResource"] = "GitHubResource";
    InsightType2["GracePeriod"] = "GracePeriod";
    InsightType2["Heuristics"] = "Heuristics";
  })(InsightType = Audits2.InsightType || (Audits2.InsightType = {}));
  let PerformanceIssueType;
  ((PerformanceIssueType2) => {
    PerformanceIssueType2["DocumentCookie"] = "DocumentCookie";
  })(PerformanceIssueType = Audits2.PerformanceIssueType || (Audits2.PerformanceIssueType = {}));
  let MixedContentResolutionStatus;
  ((MixedContentResolutionStatus2) => {
    MixedContentResolutionStatus2["MixedContentBlocked"] = "MixedContentBlocked";
    MixedContentResolutionStatus2["MixedContentAutomaticallyUpgraded"] = "MixedContentAutomaticallyUpgraded";
    MixedContentResolutionStatus2["MixedContentWarning"] = "MixedContentWarning";
  })(MixedContentResolutionStatus = Audits2.MixedContentResolutionStatus || (Audits2.MixedContentResolutionStatus = {}));
  let MixedContentResourceType;
  ((MixedContentResourceType2) => {
    MixedContentResourceType2["Audio"] = "Audio";
    MixedContentResourceType2["Beacon"] = "Beacon";
    MixedContentResourceType2["CSPReport"] = "CSPReport";
    MixedContentResourceType2["Download"] = "Download";
    MixedContentResourceType2["EventSource"] = "EventSource";
    MixedContentResourceType2["Favicon"] = "Favicon";
    MixedContentResourceType2["Font"] = "Font";
    MixedContentResourceType2["Form"] = "Form";
    MixedContentResourceType2["Frame"] = "Frame";
    MixedContentResourceType2["Image"] = "Image";
    MixedContentResourceType2["Import"] = "Import";
    MixedContentResourceType2["JSON"] = "JSON";
    MixedContentResourceType2["Manifest"] = "Manifest";
    MixedContentResourceType2["Ping"] = "Ping";
    MixedContentResourceType2["PluginData"] = "PluginData";
    MixedContentResourceType2["PluginResource"] = "PluginResource";
    MixedContentResourceType2["Prefetch"] = "Prefetch";
    MixedContentResourceType2["Resource"] = "Resource";
    MixedContentResourceType2["Script"] = "Script";
    MixedContentResourceType2["ServiceWorker"] = "ServiceWorker";
    MixedContentResourceType2["SharedWorker"] = "SharedWorker";
    MixedContentResourceType2["SpeculationRules"] = "SpeculationRules";
    MixedContentResourceType2["Stylesheet"] = "Stylesheet";
    MixedContentResourceType2["Track"] = "Track";
    MixedContentResourceType2["Video"] = "Video";
    MixedContentResourceType2["Worker"] = "Worker";
    MixedContentResourceType2["XMLHttpRequest"] = "XMLHttpRequest";
    MixedContentResourceType2["XSLT"] = "XSLT";
  })(MixedContentResourceType = Audits2.MixedContentResourceType || (Audits2.MixedContentResourceType = {}));
  let BlockedByResponseReason;
  ((BlockedByResponseReason2) => {
    BlockedByResponseReason2["CoepFrameResourceNeedsCoepHeader"] = "CoepFrameResourceNeedsCoepHeader";
    BlockedByResponseReason2["CoopSandboxedIFrameCannotNavigateToCoopPage"] = "CoopSandboxedIFrameCannotNavigateToCoopPage";
    BlockedByResponseReason2["CorpNotSameOrigin"] = "CorpNotSameOrigin";
    BlockedByResponseReason2["CorpNotSameOriginAfterDefaultedToSameOriginByCoep"] = "CorpNotSameOriginAfterDefaultedToSameOriginByCoep";
    BlockedByResponseReason2["CorpNotSameOriginAfterDefaultedToSameOriginByDip"] = "CorpNotSameOriginAfterDefaultedToSameOriginByDip";
    BlockedByResponseReason2["CorpNotSameOriginAfterDefaultedToSameOriginByCoepAndDip"] = "CorpNotSameOriginAfterDefaultedToSameOriginByCoepAndDip";
    BlockedByResponseReason2["CorpNotSameSite"] = "CorpNotSameSite";
    BlockedByResponseReason2["SRIMessageSignatureMismatch"] = "SRIMessageSignatureMismatch";
  })(BlockedByResponseReason = Audits2.BlockedByResponseReason || (Audits2.BlockedByResponseReason = {}));
  let HeavyAdResolutionStatus;
  ((HeavyAdResolutionStatus2) => {
    HeavyAdResolutionStatus2["HeavyAdBlocked"] = "HeavyAdBlocked";
    HeavyAdResolutionStatus2["HeavyAdWarning"] = "HeavyAdWarning";
  })(HeavyAdResolutionStatus = Audits2.HeavyAdResolutionStatus || (Audits2.HeavyAdResolutionStatus = {}));
  let HeavyAdReason;
  ((HeavyAdReason2) => {
    HeavyAdReason2["NetworkTotalLimit"] = "NetworkTotalLimit";
    HeavyAdReason2["CpuTotalLimit"] = "CpuTotalLimit";
    HeavyAdReason2["CpuPeakLimit"] = "CpuPeakLimit";
  })(HeavyAdReason = Audits2.HeavyAdReason || (Audits2.HeavyAdReason = {}));
  let ContentSecurityPolicyViolationType;
  ((ContentSecurityPolicyViolationType2) => {
    ContentSecurityPolicyViolationType2["KInlineViolation"] = "kInlineViolation";
    ContentSecurityPolicyViolationType2["KEvalViolation"] = "kEvalViolation";
    ContentSecurityPolicyViolationType2["KURLViolation"] = "kURLViolation";
    ContentSecurityPolicyViolationType2["KSRIViolation"] = "kSRIViolation";
    ContentSecurityPolicyViolationType2["KTrustedTypesSinkViolation"] = "kTrustedTypesSinkViolation";
    ContentSecurityPolicyViolationType2["KTrustedTypesPolicyViolation"] = "kTrustedTypesPolicyViolation";
    ContentSecurityPolicyViolationType2["KWasmEvalViolation"] = "kWasmEvalViolation";
  })(ContentSecurityPolicyViolationType = Audits2.ContentSecurityPolicyViolationType || (Audits2.ContentSecurityPolicyViolationType = {}));
  let SharedArrayBufferIssueType;
  ((SharedArrayBufferIssueType2) => {
    SharedArrayBufferIssueType2["TransferIssue"] = "TransferIssue";
    SharedArrayBufferIssueType2["CreationIssue"] = "CreationIssue";
  })(SharedArrayBufferIssueType = Audits2.SharedArrayBufferIssueType || (Audits2.SharedArrayBufferIssueType = {}));
  let SharedDictionaryError;
  ((SharedDictionaryError2) => {
    SharedDictionaryError2["UseErrorCrossOriginNoCorsRequest"] = "UseErrorCrossOriginNoCorsRequest";
    SharedDictionaryError2["UseErrorDictionaryLoadFailure"] = "UseErrorDictionaryLoadFailure";
    SharedDictionaryError2["UseErrorMatchingDictionaryNotUsed"] = "UseErrorMatchingDictionaryNotUsed";
    SharedDictionaryError2["UseErrorUnexpectedContentDictionaryHeader"] = "UseErrorUnexpectedContentDictionaryHeader";
    SharedDictionaryError2["WriteErrorCossOriginNoCorsRequest"] = "WriteErrorCossOriginNoCorsRequest";
    SharedDictionaryError2["WriteErrorDisallowedBySettings"] = "WriteErrorDisallowedBySettings";
    SharedDictionaryError2["WriteErrorExpiredResponse"] = "WriteErrorExpiredResponse";
    SharedDictionaryError2["WriteErrorFeatureDisabled"] = "WriteErrorFeatureDisabled";
    SharedDictionaryError2["WriteErrorInsufficientResources"] = "WriteErrorInsufficientResources";
    SharedDictionaryError2["WriteErrorInvalidMatchField"] = "WriteErrorInvalidMatchField";
    SharedDictionaryError2["WriteErrorInvalidStructuredHeader"] = "WriteErrorInvalidStructuredHeader";
    SharedDictionaryError2["WriteErrorInvalidTTLField"] = "WriteErrorInvalidTTLField";
    SharedDictionaryError2["WriteErrorNavigationRequest"] = "WriteErrorNavigationRequest";
    SharedDictionaryError2["WriteErrorNoMatchField"] = "WriteErrorNoMatchField";
    SharedDictionaryError2["WriteErrorNonIntegerTTLField"] = "WriteErrorNonIntegerTTLField";
    SharedDictionaryError2["WriteErrorNonListMatchDestField"] = "WriteErrorNonListMatchDestField";
    SharedDictionaryError2["WriteErrorNonSecureContext"] = "WriteErrorNonSecureContext";
    SharedDictionaryError2["WriteErrorNonStringIdField"] = "WriteErrorNonStringIdField";
    SharedDictionaryError2["WriteErrorNonStringInMatchDestList"] = "WriteErrorNonStringInMatchDestList";
    SharedDictionaryError2["WriteErrorInvalidMatchDestList"] = "WriteErrorInvalidMatchDestList";
    SharedDictionaryError2["WriteErrorNonStringMatchField"] = "WriteErrorNonStringMatchField";
    SharedDictionaryError2["WriteErrorNonTokenTypeField"] = "WriteErrorNonTokenTypeField";
    SharedDictionaryError2["WriteErrorRequestAborted"] = "WriteErrorRequestAborted";
    SharedDictionaryError2["WriteErrorShuttingDown"] = "WriteErrorShuttingDown";
    SharedDictionaryError2["WriteErrorTooLongIdField"] = "WriteErrorTooLongIdField";
    SharedDictionaryError2["WriteErrorUnsupportedType"] = "WriteErrorUnsupportedType";
  })(SharedDictionaryError = Audits2.SharedDictionaryError || (Audits2.SharedDictionaryError = {}));
  let SRIMessageSignatureError;
  ((SRIMessageSignatureError2) => {
    SRIMessageSignatureError2["MissingSignatureHeader"] = "MissingSignatureHeader";
    SRIMessageSignatureError2["MissingSignatureInputHeader"] = "MissingSignatureInputHeader";
    SRIMessageSignatureError2["InvalidSignatureHeader"] = "InvalidSignatureHeader";
    SRIMessageSignatureError2["InvalidSignatureInputHeader"] = "InvalidSignatureInputHeader";
    SRIMessageSignatureError2["SignatureHeaderValueIsNotByteSequence"] = "SignatureHeaderValueIsNotByteSequence";
    SRIMessageSignatureError2["SignatureHeaderValueIsParameterized"] = "SignatureHeaderValueIsParameterized";
    SRIMessageSignatureError2["SignatureHeaderValueIsIncorrectLength"] = "SignatureHeaderValueIsIncorrectLength";
    SRIMessageSignatureError2["SignatureInputHeaderMissingLabel"] = "SignatureInputHeaderMissingLabel";
    SRIMessageSignatureError2["SignatureInputHeaderValueNotInnerList"] = "SignatureInputHeaderValueNotInnerList";
    SRIMessageSignatureError2["SignatureInputHeaderValueMissingComponents"] = "SignatureInputHeaderValueMissingComponents";
    SRIMessageSignatureError2["SignatureInputHeaderInvalidComponentType"] = "SignatureInputHeaderInvalidComponentType";
    SRIMessageSignatureError2["SignatureInputHeaderInvalidComponentName"] = "SignatureInputHeaderInvalidComponentName";
    SRIMessageSignatureError2["SignatureInputHeaderInvalidHeaderComponentParameter"] = "SignatureInputHeaderInvalidHeaderComponentParameter";
    SRIMessageSignatureError2["SignatureInputHeaderInvalidDerivedComponentParameter"] = "SignatureInputHeaderInvalidDerivedComponentParameter";
    SRIMessageSignatureError2["SignatureInputHeaderKeyIdLength"] = "SignatureInputHeaderKeyIdLength";
    SRIMessageSignatureError2["SignatureInputHeaderInvalidParameter"] = "SignatureInputHeaderInvalidParameter";
    SRIMessageSignatureError2["SignatureInputHeaderMissingRequiredParameters"] = "SignatureInputHeaderMissingRequiredParameters";
    SRIMessageSignatureError2["ValidationFailedSignatureExpired"] = "ValidationFailedSignatureExpired";
    SRIMessageSignatureError2["ValidationFailedInvalidLength"] = "ValidationFailedInvalidLength";
    SRIMessageSignatureError2["ValidationFailedSignatureMismatch"] = "ValidationFailedSignatureMismatch";
    SRIMessageSignatureError2["ValidationFailedIntegrityMismatch"] = "ValidationFailedIntegrityMismatch";
    SRIMessageSignatureError2["SignatureBaseUnknownDerivedComponent"] = "SignatureBaseUnknownDerivedComponent";
    SRIMessageSignatureError2["SignatureBaseMissingHeader"] = "SignatureBaseMissingHeader";
    SRIMessageSignatureError2["SignatureBaseInvalidUnencodedDigest"] = "SignatureBaseInvalidUnencodedDigest";
    SRIMessageSignatureError2["SignatureBaseUnsupportedComponent"] = "SignatureBaseUnsupportedComponent";
  })(SRIMessageSignatureError = Audits2.SRIMessageSignatureError || (Audits2.SRIMessageSignatureError = {}));
  let UnencodedDigestError;
  ((UnencodedDigestError2) => {
    UnencodedDigestError2["MalformedDictionary"] = "MalformedDictionary";
    UnencodedDigestError2["UnknownAlgorithm"] = "UnknownAlgorithm";
    UnencodedDigestError2["IncorrectDigestType"] = "IncorrectDigestType";
    UnencodedDigestError2["IncorrectDigestLength"] = "IncorrectDigestLength";
  })(UnencodedDigestError = Audits2.UnencodedDigestError || (Audits2.UnencodedDigestError = {}));
  let ConnectionAllowlistError;
  ((ConnectionAllowlistError2) => {
    ConnectionAllowlistError2["InvalidHeader"] = "InvalidHeader";
    ConnectionAllowlistError2["MoreThanOneList"] = "MoreThanOneList";
    ConnectionAllowlistError2["ItemNotInnerList"] = "ItemNotInnerList";
    ConnectionAllowlistError2["InvalidAllowlistItemType"] = "InvalidAllowlistItemType";
    ConnectionAllowlistError2["ReportingEndpointNotToken"] = "ReportingEndpointNotToken";
    ConnectionAllowlistError2["InvalidUrlPattern"] = "InvalidUrlPattern";
    ConnectionAllowlistError2["IFrameAttributeLoosensEmbeddingRequirement"] = "IFrameAttributeLoosensEmbeddingRequirement";
    ConnectionAllowlistError2["InvalidAllowConnectionAllowlistFrom"] = "InvalidAllowConnectionAllowlistFrom";
    ConnectionAllowlistError2["EmbeddingRequirementNotSatisfied"] = "EmbeddingRequirementNotSatisfied";
  })(ConnectionAllowlistError = Audits2.ConnectionAllowlistError || (Audits2.ConnectionAllowlistError = {}));
  let GenericIssueErrorType;
  ((GenericIssueErrorType2) => {
    GenericIssueErrorType2["FormLabelForNameError"] = "FormLabelForNameError";
    GenericIssueErrorType2["FormDuplicateIdForInputError"] = "FormDuplicateIdForInputError";
    GenericIssueErrorType2["FormInputWithNoLabelError"] = "FormInputWithNoLabelError";
    GenericIssueErrorType2["FormAutocompleteAttributeEmptyError"] = "FormAutocompleteAttributeEmptyError";
    GenericIssueErrorType2["FormEmptyIdAndNameAttributesForInputError"] = "FormEmptyIdAndNameAttributesForInputError";
    GenericIssueErrorType2["FormAriaLabelledByToNonExistingIdError"] = "FormAriaLabelledByToNonExistingIdError";
    GenericIssueErrorType2["FormInputAssignedAutocompleteValueToIdOrNameAttributeError"] = "FormInputAssignedAutocompleteValueToIdOrNameAttributeError";
    GenericIssueErrorType2["FormLabelHasNeitherForNorNestedInputError"] = "FormLabelHasNeitherForNorNestedInputError";
    GenericIssueErrorType2["FormLabelForMatchesNonExistingIdError"] = "FormLabelForMatchesNonExistingIdError";
    GenericIssueErrorType2["FormInputHasWrongButWellIntendedAutocompleteValueError"] = "FormInputHasWrongButWellIntendedAutocompleteValueError";
    GenericIssueErrorType2["ResponseWasBlockedByORB"] = "ResponseWasBlockedByORB";
    GenericIssueErrorType2["NavigationEntryMarkedSkippable"] = "NavigationEntryMarkedSkippable";
    GenericIssueErrorType2["BackUINavigationWouldSkipAd"] = "BackUINavigationWouldSkipAd";
    GenericIssueErrorType2["AutofillAndManualTextPolicyControlledFeaturesInfo"] = "AutofillAndManualTextPolicyControlledFeaturesInfo";
    GenericIssueErrorType2["AutofillPolicyControlledFeatureInfo"] = "AutofillPolicyControlledFeatureInfo";
    GenericIssueErrorType2["ManualTextPolicyControlledFeatureInfo"] = "ManualTextPolicyControlledFeatureInfo";
    GenericIssueErrorType2["FormModelContextParameterMissingTitleAndDescription"] = "FormModelContextParameterMissingTitleAndDescription";
    GenericIssueErrorType2["FormModelContextMissingToolName"] = "FormModelContextMissingToolName";
    GenericIssueErrorType2["FormModelContextMissingToolDescription"] = "FormModelContextMissingToolDescription";
    GenericIssueErrorType2["FormModelContextRequiredParameterMissingName"] = "FormModelContextRequiredParameterMissingName";
    GenericIssueErrorType2["FormModelContextParameterMissingName"] = "FormModelContextParameterMissingName";
    GenericIssueErrorType2["GeolocationPromptWithoutUserGesture"] = "GeolocationPromptWithoutUserGesture";
  })(GenericIssueErrorType = Audits2.GenericIssueErrorType || (Audits2.GenericIssueErrorType = {}));
  let ClientHintIssueReason;
  ((ClientHintIssueReason2) => {
    ClientHintIssueReason2["MetaTagAllowListInvalidOrigin"] = "MetaTagAllowListInvalidOrigin";
    ClientHintIssueReason2["MetaTagModifiedHTML"] = "MetaTagModifiedHTML";
  })(ClientHintIssueReason = Audits2.ClientHintIssueReason || (Audits2.ClientHintIssueReason = {}));
  let FederatedAuthRequestIssueReason;
  ((FederatedAuthRequestIssueReason2) => {
    FederatedAuthRequestIssueReason2["ShouldEmbargo"] = "ShouldEmbargo";
    FederatedAuthRequestIssueReason2["TooManyRequests"] = "TooManyRequests";
    FederatedAuthRequestIssueReason2["WellKnownHttpNotFound"] = "WellKnownHttpNotFound";
    FederatedAuthRequestIssueReason2["WellKnownNoResponse"] = "WellKnownNoResponse";
    FederatedAuthRequestIssueReason2["WellKnownBlockedByConnectionAllowlist"] = "WellKnownBlockedByConnectionAllowlist";
    FederatedAuthRequestIssueReason2["WellKnownInvalidResponse"] = "WellKnownInvalidResponse";
    FederatedAuthRequestIssueReason2["WellKnownListEmpty"] = "WellKnownListEmpty";
    FederatedAuthRequestIssueReason2["WellKnownInvalidContentType"] = "WellKnownInvalidContentType";
    FederatedAuthRequestIssueReason2["ConfigNotInWellKnown"] = "ConfigNotInWellKnown";
    FederatedAuthRequestIssueReason2["WellKnownTooBig"] = "WellKnownTooBig";
    FederatedAuthRequestIssueReason2["ConfigHttpNotFound"] = "ConfigHttpNotFound";
    FederatedAuthRequestIssueReason2["ConfigNoResponse"] = "ConfigNoResponse";
    FederatedAuthRequestIssueReason2["ConfigBlockedByConnectionAllowlist"] = "ConfigBlockedByConnectionAllowlist";
    FederatedAuthRequestIssueReason2["ConfigInvalidResponse"] = "ConfigInvalidResponse";
    FederatedAuthRequestIssueReason2["ConfigInvalidContentType"] = "ConfigInvalidContentType";
    FederatedAuthRequestIssueReason2["IdpNotPotentiallyTrustworthy"] = "IdpNotPotentiallyTrustworthy";
    FederatedAuthRequestIssueReason2["DisabledInSettings"] = "DisabledInSettings";
    FederatedAuthRequestIssueReason2["DisabledInFlags"] = "DisabledInFlags";
    FederatedAuthRequestIssueReason2["ErrorFetchingSignin"] = "ErrorFetchingSignin";
    FederatedAuthRequestIssueReason2["InvalidSigninResponse"] = "InvalidSigninResponse";
    FederatedAuthRequestIssueReason2["AccountsHttpNotFound"] = "AccountsHttpNotFound";
    FederatedAuthRequestIssueReason2["AccountsNoResponse"] = "AccountsNoResponse";
    FederatedAuthRequestIssueReason2["AccountsBlockedByConnectionAllowlist"] = "AccountsBlockedByConnectionAllowlist";
    FederatedAuthRequestIssueReason2["AccountsInvalidResponse"] = "AccountsInvalidResponse";
    FederatedAuthRequestIssueReason2["AccountsListEmpty"] = "AccountsListEmpty";
    FederatedAuthRequestIssueReason2["AccountsInvalidContentType"] = "AccountsInvalidContentType";
    FederatedAuthRequestIssueReason2["IdTokenHttpNotFound"] = "IdTokenHttpNotFound";
    FederatedAuthRequestIssueReason2["IdTokenNoResponse"] = "IdTokenNoResponse";
    FederatedAuthRequestIssueReason2["IdTokenBlockedByConnectionAllowlist"] = "IdTokenBlockedByConnectionAllowlist";
    FederatedAuthRequestIssueReason2["IdTokenInvalidResponse"] = "IdTokenInvalidResponse";
    FederatedAuthRequestIssueReason2["IdTokenIdpErrorResponse"] = "IdTokenIdpErrorResponse";
    FederatedAuthRequestIssueReason2["IdTokenCrossSiteIdpErrorResponse"] = "IdTokenCrossSiteIdpErrorResponse";
    FederatedAuthRequestIssueReason2["IdTokenInvalidRequest"] = "IdTokenInvalidRequest";
    FederatedAuthRequestIssueReason2["IdTokenInvalidContentType"] = "IdTokenInvalidContentType";
    FederatedAuthRequestIssueReason2["ErrorIdToken"] = "ErrorIdToken";
    FederatedAuthRequestIssueReason2["Canceled"] = "Canceled";
    FederatedAuthRequestIssueReason2["RpPageNotVisible"] = "RpPageNotVisible";
    FederatedAuthRequestIssueReason2["SilentMediationFailure"] = "SilentMediationFailure";
    FederatedAuthRequestIssueReason2["NotSignedInWithIdp"] = "NotSignedInWithIdp";
    FederatedAuthRequestIssueReason2["MissingTransientUserActivation"] = "MissingTransientUserActivation";
    FederatedAuthRequestIssueReason2["ReplacedByActiveMode"] = "ReplacedByActiveMode";
    FederatedAuthRequestIssueReason2["RelyingPartyOriginIsOpaque"] = "RelyingPartyOriginIsOpaque";
    FederatedAuthRequestIssueReason2["TypeNotMatching"] = "TypeNotMatching";
    FederatedAuthRequestIssueReason2["UiDismissedNoEmbargo"] = "UiDismissedNoEmbargo";
    FederatedAuthRequestIssueReason2["CorsError"] = "CorsError";
    FederatedAuthRequestIssueReason2["SuppressedBySegmentationPlatform"] = "SuppressedBySegmentationPlatform";
    FederatedAuthRequestIssueReason2["PopupBlockedByConnectionAllowlist"] = "PopupBlockedByConnectionAllowlist";
  })(FederatedAuthRequestIssueReason = Audits2.FederatedAuthRequestIssueReason || (Audits2.FederatedAuthRequestIssueReason = {}));
  let FederatedAuthUserInfoRequestIssueReason;
  ((FederatedAuthUserInfoRequestIssueReason2) => {
    FederatedAuthUserInfoRequestIssueReason2["NotSameOrigin"] = "NotSameOrigin";
    FederatedAuthUserInfoRequestIssueReason2["NotIframe"] = "NotIframe";
    FederatedAuthUserInfoRequestIssueReason2["NotPotentiallyTrustworthy"] = "NotPotentiallyTrustworthy";
    FederatedAuthUserInfoRequestIssueReason2["NoAPIPermission"] = "NoApiPermission";
    FederatedAuthUserInfoRequestIssueReason2["NotSignedInWithIdp"] = "NotSignedInWithIdp";
    FederatedAuthUserInfoRequestIssueReason2["NoAccountSharingPermission"] = "NoAccountSharingPermission";
    FederatedAuthUserInfoRequestIssueReason2["InvalidConfigOrWellKnown"] = "InvalidConfigOrWellKnown";
    FederatedAuthUserInfoRequestIssueReason2["InvalidAccountsResponse"] = "InvalidAccountsResponse";
    FederatedAuthUserInfoRequestIssueReason2["NoReturningUserFromFetchedAccounts"] = "NoReturningUserFromFetchedAccounts";
  })(FederatedAuthUserInfoRequestIssueReason = Audits2.FederatedAuthUserInfoRequestIssueReason || (Audits2.FederatedAuthUserInfoRequestIssueReason = {}));
  let EmailVerificationRequestIssueReason;
  ((EmailVerificationRequestIssueReason2) => {
    EmailVerificationRequestIssueReason2["InvalidEmail"] = "InvalidEmail";
    EmailVerificationRequestIssueReason2["DnsFetchFailed"] = "DnsFetchFailed";
    EmailVerificationRequestIssueReason2["DnsInvalidRecord"] = "DnsInvalidRecord";
    EmailVerificationRequestIssueReason2["WellKnownHttpNotFound"] = "WellKnownHttpNotFound";
    EmailVerificationRequestIssueReason2["WellKnownNoResponse"] = "WellKnownNoResponse";
    EmailVerificationRequestIssueReason2["WellKnownInvalidResponse"] = "WellKnownInvalidResponse";
    EmailVerificationRequestIssueReason2["WellKnownListEmpty"] = "WellKnownListEmpty";
    EmailVerificationRequestIssueReason2["WellKnownInvalidContentType"] = "WellKnownInvalidContentType";
    EmailVerificationRequestIssueReason2["WellKnownMissingIssuanceEndpoint"] = "WellKnownMissingIssuanceEndpoint";
    EmailVerificationRequestIssueReason2["WellKnownIssuanceEndpointCrossOrigin"] = "WellKnownIssuanceEndpointCrossOrigin";
    EmailVerificationRequestIssueReason2["WellKnownUnsupportedSigningAlgorithm"] = "WellKnownUnsupportedSigningAlgorithm";
    EmailVerificationRequestIssueReason2["TokenHttpNotFound"] = "TokenHttpNotFound";
    EmailVerificationRequestIssueReason2["TokenNoResponse"] = "TokenNoResponse";
    EmailVerificationRequestIssueReason2["TokenInvalidResponse"] = "TokenInvalidResponse";
    EmailVerificationRequestIssueReason2["TokenInvalidContentType"] = "TokenInvalidContentType";
    EmailVerificationRequestIssueReason2["TokenMalformedSdJwt"] = "TokenMalformedSdJwt";
    EmailVerificationRequestIssueReason2["TokenInvalidSdJwt"] = "TokenInvalidSdJwt";
    EmailVerificationRequestIssueReason2["KeyBindingSigningFailed"] = "KeyBindingSigningFailed";
    EmailVerificationRequestIssueReason2["RpOriginIsOpaque"] = "RpOriginIsOpaque";
    EmailVerificationRequestIssueReason2["WellKnownMissingAccountsEndpoint"] = "WellKnownMissingAccountsEndpoint";
    EmailVerificationRequestIssueReason2["UserLoggedOut"] = "UserLoggedOut";
    EmailVerificationRequestIssueReason2["WellKnownAccountsEndpointCrossOrigin"] = "WellKnownAccountsEndpointCrossOrigin";
    EmailVerificationRequestIssueReason2["AccountsHttpNotFound"] = "AccountsHttpNotFound";
    EmailVerificationRequestIssueReason2["AccountsNoResponse"] = "AccountsNoResponse";
    EmailVerificationRequestIssueReason2["AccountsInvalidResponse"] = "AccountsInvalidResponse";
    EmailVerificationRequestIssueReason2["AccountsInvalidContentType"] = "AccountsInvalidContentType";
    EmailVerificationRequestIssueReason2["AccountsEmptyList"] = "AccountsEmptyList";
    EmailVerificationRequestIssueReason2["EmailVerificationWellKnownHttpNotFound"] = "EmailVerificationWellKnownHttpNotFound";
    EmailVerificationRequestIssueReason2["EmailVerificationWellKnownNoResponse"] = "EmailVerificationWellKnownNoResponse";
    EmailVerificationRequestIssueReason2["EmailVerificationWellKnownInvalidResponse"] = "EmailVerificationWellKnownInvalidResponse";
    EmailVerificationRequestIssueReason2["EmailVerificationWellKnownInvalidContentType"] = "EmailVerificationWellKnownInvalidContentType";
    EmailVerificationRequestIssueReason2["JwksHttpNotFound"] = "JwksHttpNotFound";
    EmailVerificationRequestIssueReason2["JwksInvalidResponse"] = "JwksInvalidResponse";
    EmailVerificationRequestIssueReason2["TokenVerificationSdJwtUnsupportedHeaderAlg"] = "TokenVerificationSdJwtUnsupportedHeaderAlg";
    EmailVerificationRequestIssueReason2["TokenVerificationSdJwtInvalidTyp"] = "TokenVerificationSdJwtInvalidTyp";
    EmailVerificationRequestIssueReason2["TokenVerificationSdJwtMissingIss"] = "TokenVerificationSdJwtMissingIss";
    EmailVerificationRequestIssueReason2["TokenVerificationSdJwtMissingIat"] = "TokenVerificationSdJwtMissingIat";
    EmailVerificationRequestIssueReason2["TokenVerificationSdJwtMissingCnf"] = "TokenVerificationSdJwtMissingCnf";
    EmailVerificationRequestIssueReason2["TokenVerificationSdJwtMissingEmail"] = "TokenVerificationSdJwtMissingEmail";
    EmailVerificationRequestIssueReason2["TokenVerificationSdJwtInvalidIssuedAt"] = "TokenVerificationSdJwtInvalidIssuedAt";
    EmailVerificationRequestIssueReason2["TokenVerificationSdJwtInvalidIssuer"] = "TokenVerificationSdJwtInvalidIssuer";
    EmailVerificationRequestIssueReason2["TokenVerificationSdJwtJwksMissingKeys"] = "TokenVerificationSdJwtJwksMissingKeys";
    EmailVerificationRequestIssueReason2["TokenVerificationSdJwtSignatureFailed"] = "TokenVerificationSdJwtSignatureFailed";
    EmailVerificationRequestIssueReason2["TokenVerificationSdJwtInvalidEmailVerified"] = "TokenVerificationSdJwtInvalidEmailVerified";
    EmailVerificationRequestIssueReason2["TokenVerificationSdJwtInvalidEmail"] = "TokenVerificationSdJwtInvalidEmail";
    EmailVerificationRequestIssueReason2["TokenVerificationSdJwtInvalidHolderKey"] = "TokenVerificationSdJwtInvalidHolderKey";
    EmailVerificationRequestIssueReason2["TokenVerificationKbInvalidTyp"] = "TokenVerificationKbInvalidTyp";
    EmailVerificationRequestIssueReason2["TokenVerificationKbMissingAud"] = "TokenVerificationKbMissingAud";
    EmailVerificationRequestIssueReason2["TokenVerificationKbMissingNonce"] = "TokenVerificationKbMissingNonce";
    EmailVerificationRequestIssueReason2["TokenVerificationKbMissingIat"] = "TokenVerificationKbMissingIat";
    EmailVerificationRequestIssueReason2["TokenVerificationKbMissingSdHash"] = "TokenVerificationKbMissingSdHash";
    EmailVerificationRequestIssueReason2["TokenVerificationKbInvalidIssuedAt"] = "TokenVerificationKbInvalidIssuedAt";
    EmailVerificationRequestIssueReason2["TokenVerificationKbInvalidAudience"] = "TokenVerificationKbInvalidAudience";
    EmailVerificationRequestIssueReason2["TokenVerificationKbInvalidNonce"] = "TokenVerificationKbInvalidNonce";
    EmailVerificationRequestIssueReason2["TokenVerificationKbInvalidSdHash"] = "TokenVerificationKbInvalidSdHash";
    EmailVerificationRequestIssueReason2["TokenVerificationKbMissingCnf"] = "TokenVerificationKbMissingCnf";
    EmailVerificationRequestIssueReason2["TokenVerificationKbSignatureFailed"] = "TokenVerificationKbSignatureFailed";
    EmailVerificationRequestIssueReason2["CrossOriginIframeNotSupported"] = "CrossOriginIframeNotSupported";
  })(EmailVerificationRequestIssueReason = Audits2.EmailVerificationRequestIssueReason || (Audits2.EmailVerificationRequestIssueReason = {}));
  let PartitioningBlobURLInfo;
  ((PartitioningBlobURLInfo2) => {
    PartitioningBlobURLInfo2["BlockedCrossPartitionFetching"] = "BlockedCrossPartitionFetching";
    PartitioningBlobURLInfo2["EnforceNoopenerForNavigation"] = "EnforceNoopenerForNavigation";
  })(PartitioningBlobURLInfo = Audits2.PartitioningBlobURLInfo || (Audits2.PartitioningBlobURLInfo = {}));
  let ElementAccessibilityIssueReason;
  ((ElementAccessibilityIssueReason2) => {
    ElementAccessibilityIssueReason2["DisallowedSelectChild"] = "DisallowedSelectChild";
    ElementAccessibilityIssueReason2["DisallowedOptGroupChild"] = "DisallowedOptGroupChild";
    ElementAccessibilityIssueReason2["NonPhrasingContentOptionChild"] = "NonPhrasingContentOptionChild";
    ElementAccessibilityIssueReason2["InteractiveContentOptionChild"] = "InteractiveContentOptionChild";
    ElementAccessibilityIssueReason2["InteractiveContentLegendChild"] = "InteractiveContentLegendChild";
    ElementAccessibilityIssueReason2["InteractiveContentSummaryDescendant"] = "InteractiveContentSummaryDescendant";
    ElementAccessibilityIssueReason2["AnchorMenuDescendant"] = "AnchorMenuDescendant";
    ElementAccessibilityIssueReason2["InteractiveContentMenuDescendant"] = "InteractiveContentMenuDescendant";
    ElementAccessibilityIssueReason2["TextMenuDescendant"] = "TextMenuDescendant";
  })(ElementAccessibilityIssueReason = Audits2.ElementAccessibilityIssueReason || (Audits2.ElementAccessibilityIssueReason = {}));
  let StyleSheetLoadingIssueReason;
  ((StyleSheetLoadingIssueReason2) => {
    StyleSheetLoadingIssueReason2["LateImportRule"] = "LateImportRule";
    StyleSheetLoadingIssueReason2["RequestFailed"] = "RequestFailed";
  })(StyleSheetLoadingIssueReason = Audits2.StyleSheetLoadingIssueReason || (Audits2.StyleSheetLoadingIssueReason = {}));
  let PropertyRuleIssueReason;
  ((PropertyRuleIssueReason2) => {
    PropertyRuleIssueReason2["InvalidSyntax"] = "InvalidSyntax";
    PropertyRuleIssueReason2["InvalidInitialValue"] = "InvalidInitialValue";
    PropertyRuleIssueReason2["InvalidInherits"] = "InvalidInherits";
    PropertyRuleIssueReason2["InvalidName"] = "InvalidName";
  })(PropertyRuleIssueReason = Audits2.PropertyRuleIssueReason || (Audits2.PropertyRuleIssueReason = {}));
  let UserReidentificationIssueType;
  ((UserReidentificationIssueType2) => {
    UserReidentificationIssueType2["BlockedFrameNavigation"] = "BlockedFrameNavigation";
    UserReidentificationIssueType2["BlockedSubresource"] = "BlockedSubresource";
    UserReidentificationIssueType2["NoisedCanvasReadback"] = "NoisedCanvasReadback";
  })(UserReidentificationIssueType = Audits2.UserReidentificationIssueType || (Audits2.UserReidentificationIssueType = {}));
  let PermissionElementIssueType;
  ((PermissionElementIssueType2) => {
    PermissionElementIssueType2["InvalidType"] = "InvalidType";
    PermissionElementIssueType2["FencedFrameDisallowed"] = "FencedFrameDisallowed";
    PermissionElementIssueType2["CspFrameAncestorsMissing"] = "CspFrameAncestorsMissing";
    PermissionElementIssueType2["PermissionsPolicyBlocked"] = "PermissionsPolicyBlocked";
    PermissionElementIssueType2["PaddingRightUnsupported"] = "PaddingRightUnsupported";
    PermissionElementIssueType2["PaddingBottomUnsupported"] = "PaddingBottomUnsupported";
    PermissionElementIssueType2["InsetBoxShadowUnsupported"] = "InsetBoxShadowUnsupported";
    PermissionElementIssueType2["RequestInProgress"] = "RequestInProgress";
    PermissionElementIssueType2["UntrustedEvent"] = "UntrustedEvent";
    PermissionElementIssueType2["RegistrationFailed"] = "RegistrationFailed";
    PermissionElementIssueType2["TypeNotSupported"] = "TypeNotSupported";
    PermissionElementIssueType2["InvalidTypeActivation"] = "InvalidTypeActivation";
    PermissionElementIssueType2["SecurityChecksFailed"] = "SecurityChecksFailed";
    PermissionElementIssueType2["ActivationDisabled"] = "ActivationDisabled";
    PermissionElementIssueType2["GeolocationDeprecated"] = "GeolocationDeprecated";
    PermissionElementIssueType2["InvalidDisplayStyle"] = "InvalidDisplayStyle";
    PermissionElementIssueType2["NonOpaqueColor"] = "NonOpaqueColor";
    PermissionElementIssueType2["LowContrast"] = "LowContrast";
    PermissionElementIssueType2["FontSizeTooSmall"] = "FontSizeTooSmall";
    PermissionElementIssueType2["FontSizeTooLarge"] = "FontSizeTooLarge";
    PermissionElementIssueType2["InvalidSizeValue"] = "InvalidSizeValue";
    PermissionElementIssueType2["NonSecureContext"] = "NonSecureContext";
    PermissionElementIssueType2["MissingTransientUserActivation"] = "MissingTransientUserActivation";
  })(PermissionElementIssueType = Audits2.PermissionElementIssueType || (Audits2.PermissionElementIssueType = {}));
  let WebInstallIssueReason;
  ((WebInstallIssueReason2) => {
    WebInstallIssueReason2["ManifestParsingOrNetworkError"] = "ManifestParsingOrNetworkError";
    WebInstallIssueReason2["StartUrlInvalid"] = "StartUrlInvalid";
    WebInstallIssueReason2["ManifestMissingNameOrShortName"] = "ManifestMissingNameOrShortName";
    WebInstallIssueReason2["ManifestMissingId"] = "ManifestMissingId";
    WebInstallIssueReason2["NoManifest"] = "NoManifest";
    WebInstallIssueReason2["ManifestNetworkError"] = "ManifestNetworkError";
    WebInstallIssueReason2["ManifestParsingError"] = "ManifestParsingError";
    WebInstallIssueReason2["ManifestInvalidContentType"] = "ManifestInvalidContentType";
    WebInstallIssueReason2["ManifestRedirectNotAllowed"] = "ManifestRedirectNotAllowed";
  })(WebInstallIssueReason = Audits2.WebInstallIssueReason || (Audits2.WebInstallIssueReason = {}));
  let WebMCPToolRejectionReason;
  ((WebMCPToolRejectionReason2) => {
    WebMCPToolRejectionReason2["Unspecified"] = "Unspecified";
    WebMCPToolRejectionReason2["Security"] = "Security";
    WebMCPToolRejectionReason2["Throttling"] = "Throttling";
    WebMCPToolRejectionReason2["Quality"] = "Quality";
    WebMCPToolRejectionReason2["ScanPending"] = "ScanPending";
  })(WebMCPToolRejectionReason = Audits2.WebMCPToolRejectionReason || (Audits2.WebMCPToolRejectionReason = {}));
  let InspectorIssueCode;
  ((InspectorIssueCode2) => {
    InspectorIssueCode2["CookieIssue"] = "CookieIssue";
    InspectorIssueCode2["MixedContentIssue"] = "MixedContentIssue";
    InspectorIssueCode2["BlockedByResponseIssue"] = "BlockedByResponseIssue";
    InspectorIssueCode2["HeavyAdIssue"] = "HeavyAdIssue";
    InspectorIssueCode2["ContentSecurityPolicyIssue"] = "ContentSecurityPolicyIssue";
    InspectorIssueCode2["SharedArrayBufferIssue"] = "SharedArrayBufferIssue";
    InspectorIssueCode2["CorsIssue"] = "CorsIssue";
    InspectorIssueCode2["QuirksModeIssue"] = "QuirksModeIssue";
    InspectorIssueCode2["PartitioningBlobURLIssue"] = "PartitioningBlobURLIssue";
    InspectorIssueCode2["NavigatorUserAgentIssue"] = "NavigatorUserAgentIssue";
    InspectorIssueCode2["GenericIssue"] = "GenericIssue";
    InspectorIssueCode2["DeprecationIssue"] = "DeprecationIssue";
    InspectorIssueCode2["ClientHintIssue"] = "ClientHintIssue";
    InspectorIssueCode2["FederatedAuthRequestIssue"] = "FederatedAuthRequestIssue";
    InspectorIssueCode2["BounceTrackingIssue"] = "BounceTrackingIssue";
    InspectorIssueCode2["CookieDeprecationMetadataIssue"] = "CookieDeprecationMetadataIssue";
    InspectorIssueCode2["StylesheetLoadingIssue"] = "StylesheetLoadingIssue";
    InspectorIssueCode2["FederatedAuthUserInfoRequestIssue"] = "FederatedAuthUserInfoRequestIssue";
    InspectorIssueCode2["PropertyRuleIssue"] = "PropertyRuleIssue";
    InspectorIssueCode2["SharedDictionaryIssue"] = "SharedDictionaryIssue";
    InspectorIssueCode2["ElementAccessibilityIssue"] = "ElementAccessibilityIssue";
    InspectorIssueCode2["SRIMessageSignatureIssue"] = "SRIMessageSignatureIssue";
    InspectorIssueCode2["UnencodedDigestIssue"] = "UnencodedDigestIssue";
    InspectorIssueCode2["ConnectionAllowlistIssue"] = "ConnectionAllowlistIssue";
    InspectorIssueCode2["UserReidentificationIssue"] = "UserReidentificationIssue";
    InspectorIssueCode2["PermissionElementIssue"] = "PermissionElementIssue";
    InspectorIssueCode2["PerformanceIssue"] = "PerformanceIssue";
    InspectorIssueCode2["SelectivePermissionsInterventionIssue"] = "SelectivePermissionsInterventionIssue";
    InspectorIssueCode2["EmailVerificationRequestIssue"] = "EmailVerificationRequestIssue";
    InspectorIssueCode2["LazyLoadImageIssue"] = "LazyLoadImageIssue";
    InspectorIssueCode2["WebInstallIssue"] = "WebInstallIssue";
    InspectorIssueCode2["ViewportFitCoverMissingSafeAreaInsetTopIssue"] = "ViewportFitCoverMissingSafeAreaInsetTopIssue";
    InspectorIssueCode2["WebMCPToolRejectionIssue"] = "WebMCPToolRejectionIssue";
  })(InspectorIssueCode = Audits2.InspectorIssueCode || (Audits2.InspectorIssueCode = {}));
  let GetEncodedResponseRequestEncoding;
  ((GetEncodedResponseRequestEncoding2) => {
    GetEncodedResponseRequestEncoding2["Webp"] = "webp";
    GetEncodedResponseRequestEncoding2["Jpeg"] = "jpeg";
    GetEncodedResponseRequestEncoding2["Png"] = "png";
  })(GetEncodedResponseRequestEncoding = Audits2.GetEncodedResponseRequestEncoding || (Audits2.GetEncodedResponseRequestEncoding = {}));
})(Audits || (Audits = {}));
var Autofill;
((Autofill2) => {
  let FillingStrategy;
  ((FillingStrategy2) => {
    FillingStrategy2["AutocompleteAttribute"] = "autocompleteAttribute";
    FillingStrategy2["AutofillInferred"] = "autofillInferred";
  })(FillingStrategy = Autofill2.FillingStrategy || (Autofill2.FillingStrategy = {}));
})(Autofill || (Autofill = {}));
var BackgroundService;
((BackgroundService2) => {
  let ServiceName;
  ((ServiceName2) => {
    ServiceName2["BackgroundFetch"] = "backgroundFetch";
    ServiceName2["BackgroundSync"] = "backgroundSync";
    ServiceName2["PushMessaging"] = "pushMessaging";
    ServiceName2["Notifications"] = "notifications";
    ServiceName2["PaymentHandler"] = "paymentHandler";
    ServiceName2["PeriodicBackgroundSync"] = "periodicBackgroundSync";
  })(ServiceName = BackgroundService2.ServiceName || (BackgroundService2.ServiceName = {}));
})(BackgroundService || (BackgroundService = {}));
var BluetoothEmulation;
((BluetoothEmulation2) => {
  let CentralState;
  ((CentralState2) => {
    CentralState2["Absent"] = "absent";
    CentralState2["PoweredOff"] = "powered-off";
    CentralState2["PoweredOn"] = "powered-on";
  })(CentralState = BluetoothEmulation2.CentralState || (BluetoothEmulation2.CentralState = {}));
  let GATTOperationType;
  ((GATTOperationType2) => {
    GATTOperationType2["Connection"] = "connection";
    GATTOperationType2["Discovery"] = "discovery";
  })(GATTOperationType = BluetoothEmulation2.GATTOperationType || (BluetoothEmulation2.GATTOperationType = {}));
  let CharacteristicWriteType;
  ((CharacteristicWriteType2) => {
    CharacteristicWriteType2["WriteDefaultDeprecated"] = "write-default-deprecated";
    CharacteristicWriteType2["WriteWithResponse"] = "write-with-response";
    CharacteristicWriteType2["WriteWithoutResponse"] = "write-without-response";
  })(CharacteristicWriteType = BluetoothEmulation2.CharacteristicWriteType || (BluetoothEmulation2.CharacteristicWriteType = {}));
  let CharacteristicOperationType;
  ((CharacteristicOperationType2) => {
    CharacteristicOperationType2["Read"] = "read";
    CharacteristicOperationType2["Write"] = "write";
    CharacteristicOperationType2["SubscribeToNotifications"] = "subscribe-to-notifications";
    CharacteristicOperationType2["UnsubscribeFromNotifications"] = "unsubscribe-from-notifications";
  })(CharacteristicOperationType = BluetoothEmulation2.CharacteristicOperationType || (BluetoothEmulation2.CharacteristicOperationType = {}));
  let DescriptorOperationType;
  ((DescriptorOperationType2) => {
    DescriptorOperationType2["Read"] = "read";
    DescriptorOperationType2["Write"] = "write";
  })(DescriptorOperationType = BluetoothEmulation2.DescriptorOperationType || (BluetoothEmulation2.DescriptorOperationType = {}));
})(BluetoothEmulation || (BluetoothEmulation = {}));
var Browser;
((Browser2) => {
  let WindowState;
  ((WindowState2) => {
    WindowState2["Normal"] = "normal";
    WindowState2["Minimized"] = "minimized";
    WindowState2["Maximized"] = "maximized";
    WindowState2["Fullscreen"] = "fullscreen";
  })(WindowState = Browser2.WindowState || (Browser2.WindowState = {}));
  let PermissionType;
  ((PermissionType2) => {
    PermissionType2["Ar"] = "ar";
    PermissionType2["AudioCapture"] = "audioCapture";
    PermissionType2["AutomaticFullscreen"] = "automaticFullscreen";
    PermissionType2["BackgroundFetch"] = "backgroundFetch";
    PermissionType2["BackgroundSync"] = "backgroundSync";
    PermissionType2["CameraPanTiltZoom"] = "cameraPanTiltZoom";
    PermissionType2["CapturedSurfaceControl"] = "capturedSurfaceControl";
    PermissionType2["ClipboardReadWrite"] = "clipboardReadWrite";
    PermissionType2["ClipboardSanitizedWrite"] = "clipboardSanitizedWrite";
    PermissionType2["DisplayCapture"] = "displayCapture";
    PermissionType2["DurableStorage"] = "durableStorage";
    PermissionType2["Geolocation"] = "geolocation";
    PermissionType2["HandTracking"] = "handTracking";
    PermissionType2["IdleDetection"] = "idleDetection";
    PermissionType2["KeyboardLock"] = "keyboardLock";
    PermissionType2["LocalFonts"] = "localFonts";
    PermissionType2["LocalNetwork"] = "localNetwork";
    PermissionType2["LocalNetworkAccess"] = "localNetworkAccess";
    PermissionType2["LoopbackNetwork"] = "loopbackNetwork";
    PermissionType2["Midi"] = "midi";
    PermissionType2["MidiSysex"] = "midiSysex";
    PermissionType2["Nfc"] = "nfc";
    PermissionType2["Notifications"] = "notifications";
    PermissionType2["PaymentHandler"] = "paymentHandler";
    PermissionType2["PeriodicBackgroundSync"] = "periodicBackgroundSync";
    PermissionType2["PointerLock"] = "pointerLock";
    PermissionType2["ProtectedMediaIdentifier"] = "protectedMediaIdentifier";
    PermissionType2["Sensors"] = "sensors";
    PermissionType2["SmartCard"] = "smartCard";
    PermissionType2["SpeakerSelection"] = "speakerSelection";
    PermissionType2["StorageAccess"] = "storageAccess";
    PermissionType2["VideoCapture"] = "videoCapture";
    PermissionType2["Vr"] = "vr";
    PermissionType2["WakeLockScreen"] = "wakeLockScreen";
    PermissionType2["WakeLockSystem"] = "wakeLockSystem";
    PermissionType2["WebAppInstallation"] = "webAppInstallation";
    PermissionType2["WebPrinting"] = "webPrinting";
    PermissionType2["WindowManagement"] = "windowManagement";
  })(PermissionType = Browser2.PermissionType || (Browser2.PermissionType = {}));
  let PermissionSetting;
  ((PermissionSetting2) => {
    PermissionSetting2["Granted"] = "granted";
    PermissionSetting2["Denied"] = "denied";
    PermissionSetting2["Prompt"] = "prompt";
  })(PermissionSetting = Browser2.PermissionSetting || (Browser2.PermissionSetting = {}));
  let BrowserCommandId;
  ((BrowserCommandId2) => {
    BrowserCommandId2["OpenTabSearch"] = "openTabSearch";
    BrowserCommandId2["CloseTabSearch"] = "closeTabSearch";
    BrowserCommandId2["OpenGlic"] = "openGlic";
  })(BrowserCommandId = Browser2.BrowserCommandId || (Browser2.BrowserCommandId = {}));
  let SetDownloadBehaviorRequestBehavior;
  ((SetDownloadBehaviorRequestBehavior2) => {
    SetDownloadBehaviorRequestBehavior2["Deny"] = "deny";
    SetDownloadBehaviorRequestBehavior2["Allow"] = "allow";
    SetDownloadBehaviorRequestBehavior2["AllowAndName"] = "allowAndName";
    SetDownloadBehaviorRequestBehavior2["Default"] = "default";
  })(SetDownloadBehaviorRequestBehavior = Browser2.SetDownloadBehaviorRequestBehavior || (Browser2.SetDownloadBehaviorRequestBehavior = {}));
  let DownloadProgressEventState;
  ((DownloadProgressEventState2) => {
    DownloadProgressEventState2["InProgress"] = "inProgress";
    DownloadProgressEventState2["Completed"] = "completed";
    DownloadProgressEventState2["Canceled"] = "canceled";
  })(DownloadProgressEventState = Browser2.DownloadProgressEventState || (Browser2.DownloadProgressEventState = {}));
})(Browser || (Browser = {}));
var CSS;
((CSS2) => {
  let StyleSheetOrigin;
  ((StyleSheetOrigin2) => {
    StyleSheetOrigin2["Injected"] = "injected";
    StyleSheetOrigin2["UserAgent"] = "user-agent";
    StyleSheetOrigin2["Inspector"] = "inspector";
    StyleSheetOrigin2["Regular"] = "regular";
  })(StyleSheetOrigin = CSS2.StyleSheetOrigin || (CSS2.StyleSheetOrigin = {}));
  let CSSRuleType;
  ((CSSRuleType2) => {
    CSSRuleType2["MediaRule"] = "MediaRule";
    CSSRuleType2["SupportsRule"] = "SupportsRule";
    CSSRuleType2["ContainerRule"] = "ContainerRule";
    CSSRuleType2["LayerRule"] = "LayerRule";
    CSSRuleType2["ScopeRule"] = "ScopeRule";
    CSSRuleType2["StyleRule"] = "StyleRule";
    CSSRuleType2["StartingStyleRule"] = "StartingStyleRule";
    CSSRuleType2["NavigationRule"] = "NavigationRule";
  })(CSSRuleType = CSS2.CSSRuleType || (CSS2.CSSRuleType = {}));
  let CSSMediaSource;
  ((CSSMediaSource2) => {
    CSSMediaSource2["MediaRule"] = "mediaRule";
    CSSMediaSource2["ImportRule"] = "importRule";
    CSSMediaSource2["LinkedSheet"] = "linkedSheet";
    CSSMediaSource2["InlineSheet"] = "inlineSheet";
  })(CSSMediaSource = CSS2.CSSMediaSource || (CSS2.CSSMediaSource = {}));
  let CSSAtRuleType;
  ((CSSAtRuleType2) => {
    CSSAtRuleType2["FontFace"] = "font-face";
    CSSAtRuleType2["FontFeatureValues"] = "font-feature-values";
    CSSAtRuleType2["FontPaletteValues"] = "font-palette-values";
    CSSAtRuleType2["CounterStyle"] = "counter-style";
  })(CSSAtRuleType = CSS2.CSSAtRuleType || (CSS2.CSSAtRuleType = {}));
  let CSSAtRuleSubsection;
  ((CSSAtRuleSubsection2) => {
    CSSAtRuleSubsection2["Swash"] = "swash";
    CSSAtRuleSubsection2["Annotation"] = "annotation";
    CSSAtRuleSubsection2["Ornaments"] = "ornaments";
    CSSAtRuleSubsection2["Stylistic"] = "stylistic";
    CSSAtRuleSubsection2["Styleset"] = "styleset";
    CSSAtRuleSubsection2["CharacterVariant"] = "character-variant";
  })(CSSAtRuleSubsection = CSS2.CSSAtRuleSubsection || (CSS2.CSSAtRuleSubsection = {}));
})(CSS || (CSS = {}));
var CacheStorage;
((CacheStorage2) => {
  let CachedResponseType;
  ((CachedResponseType2) => {
    CachedResponseType2["Basic"] = "basic";
    CachedResponseType2["Cors"] = "cors";
    CachedResponseType2["Default"] = "default";
    CachedResponseType2["Error"] = "error";
    CachedResponseType2["OpaqueResponse"] = "opaqueResponse";
    CachedResponseType2["OpaqueRedirect"] = "opaqueRedirect";
  })(CachedResponseType = CacheStorage2.CachedResponseType || (CacheStorage2.CachedResponseType = {}));
})(CacheStorage || (CacheStorage = {}));
var DOM;
((DOM2) => {
  let PseudoType;
  ((PseudoType2) => {
    PseudoType2["FirstLine"] = "first-line";
    PseudoType2["FirstLetter"] = "first-letter";
    PseudoType2["Checkmark"] = "checkmark";
    PseudoType2["Before"] = "before";
    PseudoType2["After"] = "after";
    PseudoType2["ExpandIcon"] = "expand-icon";
    PseudoType2["PickerIcon"] = "picker-icon";
    PseudoType2["InterestButton"] = "interest-button";
    PseudoType2["Marker"] = "marker";
    PseudoType2["Backdrop"] = "backdrop";
    PseudoType2["Column"] = "column";
    PseudoType2["Selection"] = "selection";
    PseudoType2["SearchText"] = "search-text";
    PseudoType2["TargetText"] = "target-text";
    PseudoType2["SpellingError"] = "spelling-error";
    PseudoType2["GrammarError"] = "grammar-error";
    PseudoType2["Highlight"] = "highlight";
    PseudoType2["FirstLineInherited"] = "first-line-inherited";
    PseudoType2["ScrollMarker"] = "scroll-marker";
    PseudoType2["ScrollMarkerGroup"] = "scroll-marker-group";
    PseudoType2["ScrollButton"] = "scroll-button";
    PseudoType2["Scrollbar"] = "scrollbar";
    PseudoType2["ScrollbarThumb"] = "scrollbar-thumb";
    PseudoType2["ScrollbarButton"] = "scrollbar-button";
    PseudoType2["ScrollbarTrack"] = "scrollbar-track";
    PseudoType2["ScrollbarTrackPiece"] = "scrollbar-track-piece";
    PseudoType2["ScrollbarCorner"] = "scrollbar-corner";
    PseudoType2["Resizer"] = "resizer";
    PseudoType2["InputListButton"] = "input-list-button";
    PseudoType2["ViewTransition"] = "view-transition";
    PseudoType2["ViewTransitionGroup"] = "view-transition-group";
    PseudoType2["ViewTransitionImagePair"] = "view-transition-image-pair";
    PseudoType2["ViewTransitionGroupChildren"] = "view-transition-group-children";
    PseudoType2["ViewTransitionOld"] = "view-transition-old";
    PseudoType2["ViewTransitionNew"] = "view-transition-new";
    PseudoType2["Placeholder"] = "placeholder";
    PseudoType2["FileSelectorButton"] = "file-selector-button";
    PseudoType2["DetailsContent"] = "details-content";
    PseudoType2["Picker"] = "picker";
    PseudoType2["SelectListbox"] = "select-listbox";
    PseudoType2["PermissionIcon"] = "permission-icon";
    PseudoType2["OverscrollAreaParent"] = "overscroll-area-parent";
    PseudoType2["Skeleton"] = "skeleton";
  })(PseudoType = DOM2.PseudoType || (DOM2.PseudoType = {}));
  let ShadowRootType;
  ((ShadowRootType2) => {
    ShadowRootType2["UserAgent"] = "user-agent";
    ShadowRootType2["Open"] = "open";
    ShadowRootType2["Closed"] = "closed";
  })(ShadowRootType = DOM2.ShadowRootType || (DOM2.ShadowRootType = {}));
  let CompatibilityMode;
  ((CompatibilityMode2) => {
    CompatibilityMode2["QuirksMode"] = "QuirksMode";
    CompatibilityMode2["LimitedQuirksMode"] = "LimitedQuirksMode";
    CompatibilityMode2["NoQuirksMode"] = "NoQuirksMode";
  })(CompatibilityMode = DOM2.CompatibilityMode || (DOM2.CompatibilityMode = {}));
  let PhysicalAxes;
  ((PhysicalAxes2) => {
    PhysicalAxes2["Horizontal"] = "Horizontal";
    PhysicalAxes2["Vertical"] = "Vertical";
    PhysicalAxes2["Both"] = "Both";
  })(PhysicalAxes = DOM2.PhysicalAxes || (DOM2.PhysicalAxes = {}));
  let LogicalAxes;
  ((LogicalAxes2) => {
    LogicalAxes2["Inline"] = "Inline";
    LogicalAxes2["Block"] = "Block";
    LogicalAxes2["Both"] = "Both";
  })(LogicalAxes = DOM2.LogicalAxes || (DOM2.LogicalAxes = {}));
  let ScrollOrientation;
  ((ScrollOrientation2) => {
    ScrollOrientation2["Horizontal"] = "horizontal";
    ScrollOrientation2["Vertical"] = "vertical";
  })(ScrollOrientation = DOM2.ScrollOrientation || (DOM2.ScrollOrientation = {}));
  let EnableRequestIncludeWhitespace;
  ((EnableRequestIncludeWhitespace2) => {
    EnableRequestIncludeWhitespace2["None"] = "none";
    EnableRequestIncludeWhitespace2["All"] = "all";
  })(EnableRequestIncludeWhitespace = DOM2.EnableRequestIncludeWhitespace || (DOM2.EnableRequestIncludeWhitespace = {}));
  let GetElementByRelationRequestRelation;
  ((GetElementByRelationRequestRelation2) => {
    GetElementByRelationRequestRelation2["PopoverTarget"] = "PopoverTarget";
    GetElementByRelationRequestRelation2["InterestTarget"] = "InterestTarget";
    GetElementByRelationRequestRelation2["CommandFor"] = "CommandFor";
  })(GetElementByRelationRequestRelation = DOM2.GetElementByRelationRequestRelation || (DOM2.GetElementByRelationRequestRelation = {}));
  let SetTextMarkerRequestType;
  ((SetTextMarkerRequestType2) => {
    SetTextMarkerRequestType2["Spelling"] = "spelling";
    SetTextMarkerRequestType2["Grammar"] = "grammar";
  })(SetTextMarkerRequestType = DOM2.SetTextMarkerRequestType || (DOM2.SetTextMarkerRequestType = {}));
})(DOM || (DOM = {}));
var DOMDebugger;
((DOMDebugger2) => {
  let DOMBreakpointType;
  ((DOMBreakpointType2) => {
    DOMBreakpointType2["SubtreeModified"] = "subtree-modified";
    DOMBreakpointType2["AttributeModified"] = "attribute-modified";
    DOMBreakpointType2["NodeRemoved"] = "node-removed";
  })(DOMBreakpointType = DOMDebugger2.DOMBreakpointType || (DOMDebugger2.DOMBreakpointType = {}));
  let CSPViolationType;
  ((CSPViolationType2) => {
    CSPViolationType2["TrustedtypeSinkViolation"] = "trustedtype-sink-violation";
    CSPViolationType2["TrustedtypePolicyViolation"] = "trustedtype-policy-violation";
  })(CSPViolationType = DOMDebugger2.CSPViolationType || (DOMDebugger2.CSPViolationType = {}));
})(DOMDebugger || (DOMDebugger = {}));
var DigitalCredentials;
((DigitalCredentials2) => {
  let VirtualWalletAction;
  ((VirtualWalletAction2) => {
    VirtualWalletAction2["Respond"] = "respond";
    VirtualWalletAction2["Decline"] = "decline";
    VirtualWalletAction2["Wait"] = "wait";
    VirtualWalletAction2["Clear"] = "clear";
  })(VirtualWalletAction = DigitalCredentials2.VirtualWalletAction || (DigitalCredentials2.VirtualWalletAction = {}));
})(DigitalCredentials || (DigitalCredentials = {}));
var Emulation;
((Emulation2) => {
  let ScreenOrientationType;
  ((ScreenOrientationType2) => {
    ScreenOrientationType2["PortraitPrimary"] = "portraitPrimary";
    ScreenOrientationType2["PortraitSecondary"] = "portraitSecondary";
    ScreenOrientationType2["LandscapePrimary"] = "landscapePrimary";
    ScreenOrientationType2["LandscapeSecondary"] = "landscapeSecondary";
  })(ScreenOrientationType = Emulation2.ScreenOrientationType || (Emulation2.ScreenOrientationType = {}));
  let DisplayFeatureOrientation;
  ((DisplayFeatureOrientation2) => {
    DisplayFeatureOrientation2["Vertical"] = "vertical";
    DisplayFeatureOrientation2["Horizontal"] = "horizontal";
  })(DisplayFeatureOrientation = Emulation2.DisplayFeatureOrientation || (Emulation2.DisplayFeatureOrientation = {}));
  let DevicePostureType;
  ((DevicePostureType2) => {
    DevicePostureType2["Continuous"] = "continuous";
    DevicePostureType2["Folded"] = "folded";
  })(DevicePostureType = Emulation2.DevicePostureType || (Emulation2.DevicePostureType = {}));
  let VirtualTimePolicy;
  ((VirtualTimePolicy2) => {
    VirtualTimePolicy2["Advance"] = "advance";
    VirtualTimePolicy2["Pause"] = "pause";
    VirtualTimePolicy2["PauseIfNetworkFetchesPending"] = "pauseIfNetworkFetchesPending";
  })(VirtualTimePolicy = Emulation2.VirtualTimePolicy || (Emulation2.VirtualTimePolicy = {}));
  let SensorType;
  ((SensorType2) => {
    SensorType2["AbsoluteOrientation"] = "absolute-orientation";
    SensorType2["Accelerometer"] = "accelerometer";
    SensorType2["AmbientLight"] = "ambient-light";
    SensorType2["Gravity"] = "gravity";
    SensorType2["Gyroscope"] = "gyroscope";
    SensorType2["LinearAcceleration"] = "linear-acceleration";
    SensorType2["Magnetometer"] = "magnetometer";
    SensorType2["RelativeOrientation"] = "relative-orientation";
  })(SensorType = Emulation2.SensorType || (Emulation2.SensorType = {}));
  let PressureSource;
  ((PressureSource2) => {
    PressureSource2["Cpu"] = "cpu";
  })(PressureSource = Emulation2.PressureSource || (Emulation2.PressureSource = {}));
  let PressureState;
  ((PressureState2) => {
    PressureState2["Nominal"] = "nominal";
    PressureState2["Fair"] = "fair";
    PressureState2["Serious"] = "serious";
    PressureState2["Critical"] = "critical";
  })(PressureState = Emulation2.PressureState || (Emulation2.PressureState = {}));
  let DisabledImageType;
  ((DisabledImageType2) => {
    DisabledImageType2["Avif"] = "avif";
    DisabledImageType2["Jxl"] = "jxl";
    DisabledImageType2["Webp"] = "webp";
  })(DisabledImageType = Emulation2.DisabledImageType || (Emulation2.DisabledImageType = {}));
  let SetDeviceMetricsOverrideRequestScrollbarType;
  ((SetDeviceMetricsOverrideRequestScrollbarType2) => {
    SetDeviceMetricsOverrideRequestScrollbarType2["Overlay"] = "overlay";
    SetDeviceMetricsOverrideRequestScrollbarType2["Classic"] = "classic";
    SetDeviceMetricsOverrideRequestScrollbarType2["Default"] = "default";
  })(SetDeviceMetricsOverrideRequestScrollbarType = Emulation2.SetDeviceMetricsOverrideRequestScrollbarType || (Emulation2.SetDeviceMetricsOverrideRequestScrollbarType = {}));
  let SetDeviceMetricsOverrideRequestViewportMeta;
  ((SetDeviceMetricsOverrideRequestViewportMeta2) => {
    SetDeviceMetricsOverrideRequestViewportMeta2["Enable"] = "enable";
    SetDeviceMetricsOverrideRequestViewportMeta2["Default"] = "default";
  })(SetDeviceMetricsOverrideRequestViewportMeta = Emulation2.SetDeviceMetricsOverrideRequestViewportMeta || (Emulation2.SetDeviceMetricsOverrideRequestViewportMeta = {}));
  let SetDeviceMetricsOverrideRequestTextLayoutMode;
  ((SetDeviceMetricsOverrideRequestTextLayoutMode2) => {
    SetDeviceMetricsOverrideRequestTextLayoutMode2["Mobile"] = "mobile";
    SetDeviceMetricsOverrideRequestTextLayoutMode2["Default"] = "default";
  })(SetDeviceMetricsOverrideRequestTextLayoutMode = Emulation2.SetDeviceMetricsOverrideRequestTextLayoutMode || (Emulation2.SetDeviceMetricsOverrideRequestTextLayoutMode = {}));
  let SetEmitTouchEventsForMouseRequestConfiguration;
  ((SetEmitTouchEventsForMouseRequestConfiguration2) => {
    SetEmitTouchEventsForMouseRequestConfiguration2["Mobile"] = "mobile";
    SetEmitTouchEventsForMouseRequestConfiguration2["Desktop"] = "desktop";
  })(SetEmitTouchEventsForMouseRequestConfiguration = Emulation2.SetEmitTouchEventsForMouseRequestConfiguration || (Emulation2.SetEmitTouchEventsForMouseRequestConfiguration = {}));
  let SetEmulatedVisionDeficiencyRequestType;
  ((SetEmulatedVisionDeficiencyRequestType2) => {
    SetEmulatedVisionDeficiencyRequestType2["None"] = "none";
    SetEmulatedVisionDeficiencyRequestType2["BlurredVision"] = "blurredVision";
    SetEmulatedVisionDeficiencyRequestType2["ReducedContrast"] = "reducedContrast";
    SetEmulatedVisionDeficiencyRequestType2["Achromatopsia"] = "achromatopsia";
    SetEmulatedVisionDeficiencyRequestType2["Deuteranopia"] = "deuteranopia";
    SetEmulatedVisionDeficiencyRequestType2["Protanopia"] = "protanopia";
    SetEmulatedVisionDeficiencyRequestType2["Tritanopia"] = "tritanopia";
  })(SetEmulatedVisionDeficiencyRequestType = Emulation2.SetEmulatedVisionDeficiencyRequestType || (Emulation2.SetEmulatedVisionDeficiencyRequestType = {}));
  let SetCPUPerformanceOverrideRequestPerformanceTier;
  ((SetCPUPerformanceOverrideRequestPerformanceTier2) => {
    SetCPUPerformanceOverrideRequestPerformanceTier2["Unknown"] = "unknown";
    SetCPUPerformanceOverrideRequestPerformanceTier2["Low"] = "low";
    SetCPUPerformanceOverrideRequestPerformanceTier2["Mid"] = "mid";
    SetCPUPerformanceOverrideRequestPerformanceTier2["High"] = "high";
    SetCPUPerformanceOverrideRequestPerformanceTier2["Ultra"] = "ultra";
  })(SetCPUPerformanceOverrideRequestPerformanceTier = Emulation2.SetCPUPerformanceOverrideRequestPerformanceTier || (Emulation2.SetCPUPerformanceOverrideRequestPerformanceTier = {}));
})(Emulation || (Emulation = {}));
var Extensions;
((Extensions2) => {
  let StorageArea;
  ((StorageArea2) => {
    StorageArea2["Session"] = "session";
    StorageArea2["Local"] = "local";
    StorageArea2["Sync"] = "sync";
    StorageArea2["Managed"] = "managed";
  })(StorageArea = Extensions2.StorageArea || (Extensions2.StorageArea = {}));
})(Extensions || (Extensions = {}));
var FedCm;
((FedCm2) => {
  let LoginState;
  ((LoginState2) => {
    LoginState2["SignIn"] = "SignIn";
    LoginState2["SignUp"] = "SignUp";
  })(LoginState = FedCm2.LoginState || (FedCm2.LoginState = {}));
  let DialogType;
  ((DialogType2) => {
    DialogType2["AccountChooser"] = "AccountChooser";
    DialogType2["AutoReauthn"] = "AutoReauthn";
    DialogType2["ConfirmIdpLogin"] = "ConfirmIdpLogin";
    DialogType2["Error"] = "Error";
  })(DialogType = FedCm2.DialogType || (FedCm2.DialogType = {}));
  let DialogButton;
  ((DialogButton2) => {
    DialogButton2["ConfirmIdpLoginContinue"] = "ConfirmIdpLoginContinue";
    DialogButton2["ErrorGotIt"] = "ErrorGotIt";
    DialogButton2["ErrorMoreDetails"] = "ErrorMoreDetails";
  })(DialogButton = FedCm2.DialogButton || (FedCm2.DialogButton = {}));
  let AccountUrlType;
  ((AccountUrlType2) => {
    AccountUrlType2["TermsOfService"] = "TermsOfService";
    AccountUrlType2["PrivacyPolicy"] = "PrivacyPolicy";
  })(AccountUrlType = FedCm2.AccountUrlType || (FedCm2.AccountUrlType = {}));
})(FedCm || (FedCm = {}));
var Fetch;
((Fetch2) => {
  let RequestStage;
  ((RequestStage2) => {
    RequestStage2["Request"] = "Request";
    RequestStage2["Response"] = "Response";
  })(RequestStage = Fetch2.RequestStage || (Fetch2.RequestStage = {}));
  let AuthChallengeSource;
  ((AuthChallengeSource2) => {
    AuthChallengeSource2["Server"] = "Server";
    AuthChallengeSource2["Proxy"] = "Proxy";
  })(AuthChallengeSource = Fetch2.AuthChallengeSource || (Fetch2.AuthChallengeSource = {}));
  let AuthChallengeResponseResponse;
  ((AuthChallengeResponseResponse2) => {
    AuthChallengeResponseResponse2["Default"] = "Default";
    AuthChallengeResponseResponse2["CancelAuth"] = "CancelAuth";
    AuthChallengeResponseResponse2["ProvideCredentials"] = "ProvideCredentials";
  })(AuthChallengeResponseResponse = Fetch2.AuthChallengeResponseResponse || (Fetch2.AuthChallengeResponseResponse = {}));
})(Fetch || (Fetch = {}));
var HeadlessExperimental;
((HeadlessExperimental2) => {
  let ScreenshotParamsFormat;
  ((ScreenshotParamsFormat2) => {
    ScreenshotParamsFormat2["Jpeg"] = "jpeg";
    ScreenshotParamsFormat2["Png"] = "png";
    ScreenshotParamsFormat2["Webp"] = "webp";
  })(ScreenshotParamsFormat = HeadlessExperimental2.ScreenshotParamsFormat || (HeadlessExperimental2.ScreenshotParamsFormat = {}));
})(HeadlessExperimental || (HeadlessExperimental = {}));
var IndexedDB;
((IndexedDB2) => {
  let KeyType;
  ((KeyType2) => {
    KeyType2["Number"] = "number";
    KeyType2["String"] = "string";
    KeyType2["Date"] = "date";
    KeyType2["Array"] = "array";
  })(KeyType = IndexedDB2.KeyType || (IndexedDB2.KeyType = {}));
  let KeyPathType;
  ((KeyPathType2) => {
    KeyPathType2["Null"] = "null";
    KeyPathType2["String"] = "string";
    KeyPathType2["Array"] = "array";
  })(KeyPathType = IndexedDB2.KeyPathType || (IndexedDB2.KeyPathType = {}));
})(IndexedDB || (IndexedDB = {}));
var Input;
((Input2) => {
  let GestureSourceType;
  ((GestureSourceType2) => {
    GestureSourceType2["Default"] = "default";
    GestureSourceType2["Touch"] = "touch";
    GestureSourceType2["Mouse"] = "mouse";
  })(GestureSourceType = Input2.GestureSourceType || (Input2.GestureSourceType = {}));
  let MouseButton;
  ((MouseButton2) => {
    MouseButton2["None"] = "none";
    MouseButton2["Left"] = "left";
    MouseButton2["Middle"] = "middle";
    MouseButton2["Right"] = "right";
    MouseButton2["Back"] = "back";
    MouseButton2["Forward"] = "forward";
  })(MouseButton = Input2.MouseButton || (Input2.MouseButton = {}));
  let DispatchDragEventRequestType;
  ((DispatchDragEventRequestType2) => {
    DispatchDragEventRequestType2["DragEnter"] = "dragEnter";
    DispatchDragEventRequestType2["DragOver"] = "dragOver";
    DispatchDragEventRequestType2["Drop"] = "drop";
    DispatchDragEventRequestType2["DragCancel"] = "dragCancel";
  })(DispatchDragEventRequestType = Input2.DispatchDragEventRequestType || (Input2.DispatchDragEventRequestType = {}));
  let DispatchKeyEventRequestType;
  ((DispatchKeyEventRequestType2) => {
    DispatchKeyEventRequestType2["KeyDown"] = "keyDown";
    DispatchKeyEventRequestType2["KeyUp"] = "keyUp";
    DispatchKeyEventRequestType2["RawKeyDown"] = "rawKeyDown";
    DispatchKeyEventRequestType2["Char"] = "char";
  })(DispatchKeyEventRequestType = Input2.DispatchKeyEventRequestType || (Input2.DispatchKeyEventRequestType = {}));
  let DispatchMouseEventRequestType;
  ((DispatchMouseEventRequestType2) => {
    DispatchMouseEventRequestType2["MousePressed"] = "mousePressed";
    DispatchMouseEventRequestType2["MouseReleased"] = "mouseReleased";
    DispatchMouseEventRequestType2["MouseMoved"] = "mouseMoved";
    DispatchMouseEventRequestType2["MouseWheel"] = "mouseWheel";
  })(DispatchMouseEventRequestType = Input2.DispatchMouseEventRequestType || (Input2.DispatchMouseEventRequestType = {}));
  let DispatchMouseEventRequestPointerType;
  ((DispatchMouseEventRequestPointerType2) => {
    DispatchMouseEventRequestPointerType2["Mouse"] = "mouse";
    DispatchMouseEventRequestPointerType2["Pen"] = "pen";
  })(DispatchMouseEventRequestPointerType = Input2.DispatchMouseEventRequestPointerType || (Input2.DispatchMouseEventRequestPointerType = {}));
  let DispatchTouchEventRequestType;
  ((DispatchTouchEventRequestType2) => {
    DispatchTouchEventRequestType2["TouchStart"] = "touchStart";
    DispatchTouchEventRequestType2["TouchEnd"] = "touchEnd";
    DispatchTouchEventRequestType2["TouchMove"] = "touchMove";
    DispatchTouchEventRequestType2["TouchCancel"] = "touchCancel";
  })(DispatchTouchEventRequestType = Input2.DispatchTouchEventRequestType || (Input2.DispatchTouchEventRequestType = {}));
  let EmulateTouchFromMouseEventRequestType;
  ((EmulateTouchFromMouseEventRequestType2) => {
    EmulateTouchFromMouseEventRequestType2["MousePressed"] = "mousePressed";
    EmulateTouchFromMouseEventRequestType2["MouseReleased"] = "mouseReleased";
    EmulateTouchFromMouseEventRequestType2["MouseMoved"] = "mouseMoved";
    EmulateTouchFromMouseEventRequestType2["MouseWheel"] = "mouseWheel";
  })(EmulateTouchFromMouseEventRequestType = Input2.EmulateTouchFromMouseEventRequestType || (Input2.EmulateTouchFromMouseEventRequestType = {}));
})(Input || (Input = {}));
var LayerTree;
((LayerTree2) => {
  let ScrollRectType;
  ((ScrollRectType2) => {
    ScrollRectType2["RepaintsOnScroll"] = "RepaintsOnScroll";
    ScrollRectType2["TouchEventHandler"] = "TouchEventHandler";
    ScrollRectType2["WheelEventHandler"] = "WheelEventHandler";
  })(ScrollRectType = LayerTree2.ScrollRectType || (LayerTree2.ScrollRectType = {}));
})(LayerTree || (LayerTree = {}));
var Log;
((Log2) => {
  let LogEntrySource;
  ((LogEntrySource2) => {
    LogEntrySource2["XML"] = "xml";
    LogEntrySource2["Javascript"] = "javascript";
    LogEntrySource2["Network"] = "network";
    LogEntrySource2["Storage"] = "storage";
    LogEntrySource2["Appcache"] = "appcache";
    LogEntrySource2["Rendering"] = "rendering";
    LogEntrySource2["Security"] = "security";
    LogEntrySource2["Deprecation"] = "deprecation";
    LogEntrySource2["Worker"] = "worker";
    LogEntrySource2["Violation"] = "violation";
    LogEntrySource2["Intervention"] = "intervention";
    LogEntrySource2["Recommendation"] = "recommendation";
    LogEntrySource2["Other"] = "other";
  })(LogEntrySource = Log2.LogEntrySource || (Log2.LogEntrySource = {}));
  let LogEntryLevel;
  ((LogEntryLevel2) => {
    LogEntryLevel2["Verbose"] = "verbose";
    LogEntryLevel2["Info"] = "info";
    LogEntryLevel2["Warning"] = "warning";
    LogEntryLevel2["Error"] = "error";
  })(LogEntryLevel = Log2.LogEntryLevel || (Log2.LogEntryLevel = {}));
  let LogEntryCategory;
  ((LogEntryCategory2) => {
    LogEntryCategory2["Cors"] = "cors";
  })(LogEntryCategory = Log2.LogEntryCategory || (Log2.LogEntryCategory = {}));
  let ViolationSettingName;
  ((ViolationSettingName2) => {
    ViolationSettingName2["LongTask"] = "longTask";
    ViolationSettingName2["LongLayout"] = "longLayout";
    ViolationSettingName2["BlockedEvent"] = "blockedEvent";
    ViolationSettingName2["BlockedParser"] = "blockedParser";
    ViolationSettingName2["DiscouragedAPIUse"] = "discouragedAPIUse";
    ViolationSettingName2["Handler"] = "handler";
    ViolationSettingName2["RecurringHandler"] = "recurringHandler";
  })(ViolationSettingName = Log2.ViolationSettingName || (Log2.ViolationSettingName = {}));
})(Log || (Log = {}));
var Media;
((Media2) => {
  let PlayerMessageLevel;
  ((PlayerMessageLevel2) => {
    PlayerMessageLevel2["Error"] = "error";
    PlayerMessageLevel2["Warning"] = "warning";
    PlayerMessageLevel2["Info"] = "info";
    PlayerMessageLevel2["Debug"] = "debug";
  })(PlayerMessageLevel = Media2.PlayerMessageLevel || (Media2.PlayerMessageLevel = {}));
})(Media || (Media = {}));
var Memory;
((Memory2) => {
  let PressureLevel;
  ((PressureLevel2) => {
    PressureLevel2["Moderate"] = "moderate";
    PressureLevel2["Critical"] = "critical";
  })(PressureLevel = Memory2.PressureLevel || (Memory2.PressureLevel = {}));
})(Memory || (Memory = {}));
var Network;
((Network2) => {
  let ResourceType;
  ((ResourceType2) => {
    ResourceType2["Document"] = "Document";
    ResourceType2["Stylesheet"] = "Stylesheet";
    ResourceType2["Image"] = "Image";
    ResourceType2["Media"] = "Media";
    ResourceType2["Font"] = "Font";
    ResourceType2["Script"] = "Script";
    ResourceType2["TextTrack"] = "TextTrack";
    ResourceType2["XHR"] = "XHR";
    ResourceType2["Fetch"] = "Fetch";
    ResourceType2["Prefetch"] = "Prefetch";
    ResourceType2["EventSource"] = "EventSource";
    ResourceType2["WebSocket"] = "WebSocket";
    ResourceType2["Manifest"] = "Manifest";
    ResourceType2["SignedExchange"] = "SignedExchange";
    ResourceType2["Ping"] = "Ping";
    ResourceType2["CSPViolationReport"] = "CSPViolationReport";
    ResourceType2["Preflight"] = "Preflight";
    ResourceType2["FedCM"] = "FedCM";
    ResourceType2["EmailVerification"] = "EmailVerification";
    ResourceType2["Other"] = "Other";
  })(ResourceType = Network2.ResourceType || (Network2.ResourceType = {}));
  let ErrorReason;
  ((ErrorReason2) => {
    ErrorReason2["Failed"] = "Failed";
    ErrorReason2["Aborted"] = "Aborted";
    ErrorReason2["TimedOut"] = "TimedOut";
    ErrorReason2["AccessDenied"] = "AccessDenied";
    ErrorReason2["ConnectionClosed"] = "ConnectionClosed";
    ErrorReason2["ConnectionReset"] = "ConnectionReset";
    ErrorReason2["ConnectionRefused"] = "ConnectionRefused";
    ErrorReason2["ConnectionAborted"] = "ConnectionAborted";
    ErrorReason2["ConnectionFailed"] = "ConnectionFailed";
    ErrorReason2["NameNotResolved"] = "NameNotResolved";
    ErrorReason2["InternetDisconnected"] = "InternetDisconnected";
    ErrorReason2["AddressUnreachable"] = "AddressUnreachable";
    ErrorReason2["BlockedByClient"] = "BlockedByClient";
    ErrorReason2["BlockedByResponse"] = "BlockedByResponse";
  })(ErrorReason = Network2.ErrorReason || (Network2.ErrorReason = {}));
  let ConnectionType;
  ((ConnectionType2) => {
    ConnectionType2["None"] = "none";
    ConnectionType2["Cellular2g"] = "cellular2g";
    ConnectionType2["Cellular3g"] = "cellular3g";
    ConnectionType2["Cellular4g"] = "cellular4g";
    ConnectionType2["Bluetooth"] = "bluetooth";
    ConnectionType2["Ethernet"] = "ethernet";
    ConnectionType2["Wifi"] = "wifi";
    ConnectionType2["Wimax"] = "wimax";
    ConnectionType2["Other"] = "other";
  })(ConnectionType = Network2.ConnectionType || (Network2.ConnectionType = {}));
  let CookieSameSite;
  ((CookieSameSite2) => {
    CookieSameSite2["Strict"] = "Strict";
    CookieSameSite2["Lax"] = "Lax";
    CookieSameSite2["None"] = "None";
  })(CookieSameSite = Network2.CookieSameSite || (Network2.CookieSameSite = {}));
  let CookiePriority;
  ((CookiePriority2) => {
    CookiePriority2["Low"] = "Low";
    CookiePriority2["Medium"] = "Medium";
    CookiePriority2["High"] = "High";
  })(CookiePriority = Network2.CookiePriority || (Network2.CookiePriority = {}));
  let CookieSourceScheme;
  ((CookieSourceScheme2) => {
    CookieSourceScheme2["Unset"] = "Unset";
    CookieSourceScheme2["NonSecure"] = "NonSecure";
    CookieSourceScheme2["Secure"] = "Secure";
  })(CookieSourceScheme = Network2.CookieSourceScheme || (Network2.CookieSourceScheme = {}));
  let ResourcePriority;
  ((ResourcePriority2) => {
    ResourcePriority2["VeryLow"] = "VeryLow";
    ResourcePriority2["Low"] = "Low";
    ResourcePriority2["Medium"] = "Medium";
    ResourcePriority2["High"] = "High";
    ResourcePriority2["VeryHigh"] = "VeryHigh";
  })(ResourcePriority = Network2.ResourcePriority || (Network2.ResourcePriority = {}));
  let RenderBlockingBehavior;
  ((RenderBlockingBehavior2) => {
    RenderBlockingBehavior2["Blocking"] = "Blocking";
    RenderBlockingBehavior2["InBodyParserBlocking"] = "InBodyParserBlocking";
    RenderBlockingBehavior2["NonBlocking"] = "NonBlocking";
    RenderBlockingBehavior2["NonBlockingDynamic"] = "NonBlockingDynamic";
    RenderBlockingBehavior2["PotentiallyBlocking"] = "PotentiallyBlocking";
  })(RenderBlockingBehavior = Network2.RenderBlockingBehavior || (Network2.RenderBlockingBehavior = {}));
  let RequestReferrerPolicy;
  ((RequestReferrerPolicy2) => {
    RequestReferrerPolicy2["UnsafeUrl"] = "unsafe-url";
    RequestReferrerPolicy2["NoReferrerWhenDowngrade"] = "no-referrer-when-downgrade";
    RequestReferrerPolicy2["NoReferrer"] = "no-referrer";
    RequestReferrerPolicy2["Origin"] = "origin";
    RequestReferrerPolicy2["OriginWhenCrossOrigin"] = "origin-when-cross-origin";
    RequestReferrerPolicy2["SameOrigin"] = "same-origin";
    RequestReferrerPolicy2["StrictOrigin"] = "strict-origin";
    RequestReferrerPolicy2["StrictOriginWhenCrossOrigin"] = "strict-origin-when-cross-origin";
  })(RequestReferrerPolicy = Network2.RequestReferrerPolicy || (Network2.RequestReferrerPolicy = {}));
  let CertificateTransparencyCompliance;
  ((CertificateTransparencyCompliance2) => {
    CertificateTransparencyCompliance2["Unknown"] = "unknown";
    CertificateTransparencyCompliance2["NotCompliant"] = "not-compliant";
    CertificateTransparencyCompliance2["Compliant"] = "compliant";
  })(CertificateTransparencyCompliance = Network2.CertificateTransparencyCompliance || (Network2.CertificateTransparencyCompliance = {}));
  let BlockedReason;
  ((BlockedReason2) => {
    BlockedReason2["Other"] = "other";
    BlockedReason2["Csp"] = "csp";
    BlockedReason2["MixedContent"] = "mixed-content";
    BlockedReason2["Origin"] = "origin";
    BlockedReason2["Inspector"] = "inspector";
    BlockedReason2["Integrity"] = "integrity";
    BlockedReason2["SubresourceFilter"] = "subresource-filter";
    BlockedReason2["ContentType"] = "content-type";
    BlockedReason2["CoepFrameResourceNeedsCoepHeader"] = "coep-frame-resource-needs-coep-header";
    BlockedReason2["CoopSandboxedIframeCannotNavigateToCoopPage"] = "coop-sandboxed-iframe-cannot-navigate-to-coop-page";
    BlockedReason2["CorpNotSameOrigin"] = "corp-not-same-origin";
    BlockedReason2["CorpNotSameOriginAfterDefaultedToSameOriginByCoep"] = "corp-not-same-origin-after-defaulted-to-same-origin-by-coep";
    BlockedReason2["CorpNotSameOriginAfterDefaultedToSameOriginByDip"] = "corp-not-same-origin-after-defaulted-to-same-origin-by-dip";
    BlockedReason2["CorpNotSameOriginAfterDefaultedToSameOriginByCoepAndDip"] = "corp-not-same-origin-after-defaulted-to-same-origin-by-coep-and-dip";
    BlockedReason2["CorpNotSameSite"] = "corp-not-same-site";
    BlockedReason2["SriMessageSignatureMismatch"] = "sri-message-signature-mismatch";
  })(BlockedReason = Network2.BlockedReason || (Network2.BlockedReason = {}));
  let CorsError;
  ((CorsError2) => {
    CorsError2["DisallowedByMode"] = "DisallowedByMode";
    CorsError2["InvalidResponse"] = "InvalidResponse";
    CorsError2["WildcardOriginNotAllowed"] = "WildcardOriginNotAllowed";
    CorsError2["MissingAllowOriginHeader"] = "MissingAllowOriginHeader";
    CorsError2["MultipleAllowOriginValues"] = "MultipleAllowOriginValues";
    CorsError2["InvalidAllowOriginValue"] = "InvalidAllowOriginValue";
    CorsError2["AllowOriginMismatch"] = "AllowOriginMismatch";
    CorsError2["InvalidAllowCredentials"] = "InvalidAllowCredentials";
    CorsError2["CorsDisabledScheme"] = "CorsDisabledScheme";
    CorsError2["PreflightInvalidStatus"] = "PreflightInvalidStatus";
    CorsError2["PreflightDisallowedRedirect"] = "PreflightDisallowedRedirect";
    CorsError2["PreflightWildcardOriginNotAllowed"] = "PreflightWildcardOriginNotAllowed";
    CorsError2["PreflightMissingAllowOriginHeader"] = "PreflightMissingAllowOriginHeader";
    CorsError2["PreflightMultipleAllowOriginValues"] = "PreflightMultipleAllowOriginValues";
    CorsError2["PreflightInvalidAllowOriginValue"] = "PreflightInvalidAllowOriginValue";
    CorsError2["PreflightAllowOriginMismatch"] = "PreflightAllowOriginMismatch";
    CorsError2["PreflightInvalidAllowCredentials"] = "PreflightInvalidAllowCredentials";
    CorsError2["PreflightMissingAllowExternal"] = "PreflightMissingAllowExternal";
    CorsError2["PreflightInvalidAllowExternal"] = "PreflightInvalidAllowExternal";
    CorsError2["InvalidAllowMethodsPreflightResponse"] = "InvalidAllowMethodsPreflightResponse";
    CorsError2["InvalidAllowHeadersPreflightResponse"] = "InvalidAllowHeadersPreflightResponse";
    CorsError2["MethodDisallowedByPreflightResponse"] = "MethodDisallowedByPreflightResponse";
    CorsError2["HeaderDisallowedByPreflightResponse"] = "HeaderDisallowedByPreflightResponse";
    CorsError2["RedirectContainsCredentials"] = "RedirectContainsCredentials";
    CorsError2["InsecureLocalNetwork"] = "InsecureLocalNetwork";
    CorsError2["InvalidLocalNetworkAccess"] = "InvalidLocalNetworkAccess";
    CorsError2["NoCorsRedirectModeNotFollow"] = "NoCorsRedirectModeNotFollow";
    CorsError2["LocalNetworkAccessPermissionDenied"] = "LocalNetworkAccessPermissionDenied";
  })(CorsError = Network2.CorsError || (Network2.CorsError = {}));
  let ServiceWorkerResponseSource;
  ((ServiceWorkerResponseSource2) => {
    ServiceWorkerResponseSource2["CacheStorage"] = "cache-storage";
    ServiceWorkerResponseSource2["HttpCache"] = "http-cache";
    ServiceWorkerResponseSource2["FallbackCode"] = "fallback-code";
    ServiceWorkerResponseSource2["Network"] = "network";
  })(ServiceWorkerResponseSource = Network2.ServiceWorkerResponseSource || (Network2.ServiceWorkerResponseSource = {}));
  let TrustTokenParamsRefreshPolicy;
  ((TrustTokenParamsRefreshPolicy2) => {
    TrustTokenParamsRefreshPolicy2["UseCached"] = "UseCached";
    TrustTokenParamsRefreshPolicy2["Refresh"] = "Refresh";
  })(TrustTokenParamsRefreshPolicy = Network2.TrustTokenParamsRefreshPolicy || (Network2.TrustTokenParamsRefreshPolicy = {}));
  let TrustTokenOperationType;
  ((TrustTokenOperationType2) => {
    TrustTokenOperationType2["Issuance"] = "Issuance";
    TrustTokenOperationType2["Redemption"] = "Redemption";
    TrustTokenOperationType2["Signing"] = "Signing";
  })(TrustTokenOperationType = Network2.TrustTokenOperationType || (Network2.TrustTokenOperationType = {}));
  let AlternateProtocolUsage;
  ((AlternateProtocolUsage2) => {
    AlternateProtocolUsage2["AlternativeJobWonWithoutRace"] = "alternativeJobWonWithoutRace";
    AlternateProtocolUsage2["AlternativeJobWonRace"] = "alternativeJobWonRace";
    AlternateProtocolUsage2["MainJobWonRace"] = "mainJobWonRace";
    AlternateProtocolUsage2["MappingMissing"] = "mappingMissing";
    AlternateProtocolUsage2["Broken"] = "broken";
    AlternateProtocolUsage2["DnsAlpnH3JobWonWithoutRace"] = "dnsAlpnH3JobWonWithoutRace";
    AlternateProtocolUsage2["DnsAlpnH3JobWonRace"] = "dnsAlpnH3JobWonRace";
    AlternateProtocolUsage2["UnspecifiedReason"] = "unspecifiedReason";
  })(AlternateProtocolUsage = Network2.AlternateProtocolUsage || (Network2.AlternateProtocolUsage = {}));
  let ServiceWorkerRouterSource;
  ((ServiceWorkerRouterSource2) => {
    ServiceWorkerRouterSource2["Network"] = "network";
    ServiceWorkerRouterSource2["Cache"] = "cache";
    ServiceWorkerRouterSource2["FetchEvent"] = "fetch-event";
    ServiceWorkerRouterSource2["RaceNetworkAndFetchHandler"] = "race-network-and-fetch-handler";
    ServiceWorkerRouterSource2["RaceNetworkAndCache"] = "race-network-and-cache";
  })(ServiceWorkerRouterSource = Network2.ServiceWorkerRouterSource || (Network2.ServiceWorkerRouterSource = {}));
  let InitiatorType;
  ((InitiatorType2) => {
    InitiatorType2["Parser"] = "parser";
    InitiatorType2["Script"] = "script";
    InitiatorType2["Preload"] = "preload";
    InitiatorType2["SignedExchange"] = "SignedExchange";
    InitiatorType2["Preflight"] = "preflight";
    InitiatorType2["FedCM"] = "FedCM";
    InitiatorType2["EmailVerification"] = "EmailVerification";
    InitiatorType2["Other"] = "other";
  })(InitiatorType = Network2.InitiatorType || (Network2.InitiatorType = {}));
  let SetCookieBlockedReason;
  ((SetCookieBlockedReason2) => {
    SetCookieBlockedReason2["SecureOnly"] = "SecureOnly";
    SetCookieBlockedReason2["SameSiteStrict"] = "SameSiteStrict";
    SetCookieBlockedReason2["SameSiteLax"] = "SameSiteLax";
    SetCookieBlockedReason2["SameSiteUnspecifiedTreatedAsLax"] = "SameSiteUnspecifiedTreatedAsLax";
    SetCookieBlockedReason2["SameSiteNoneInsecure"] = "SameSiteNoneInsecure";
    SetCookieBlockedReason2["UserPreferences"] = "UserPreferences";
    SetCookieBlockedReason2["ThirdPartyPhaseout"] = "ThirdPartyPhaseout";
    SetCookieBlockedReason2["SyntaxError"] = "SyntaxError";
    SetCookieBlockedReason2["SchemeNotSupported"] = "SchemeNotSupported";
    SetCookieBlockedReason2["OverwriteSecure"] = "OverwriteSecure";
    SetCookieBlockedReason2["InvalidDomain"] = "InvalidDomain";
    SetCookieBlockedReason2["InvalidPrefix"] = "InvalidPrefix";
    SetCookieBlockedReason2["UnknownError"] = "UnknownError";
    SetCookieBlockedReason2["SchemefulSameSiteStrict"] = "SchemefulSameSiteStrict";
    SetCookieBlockedReason2["SchemefulSameSiteLax"] = "SchemefulSameSiteLax";
    SetCookieBlockedReason2["SchemefulSameSiteUnspecifiedTreatedAsLax"] = "SchemefulSameSiteUnspecifiedTreatedAsLax";
    SetCookieBlockedReason2["NameValuePairExceedsMaxSize"] = "NameValuePairExceedsMaxSize";
    SetCookieBlockedReason2["DisallowedCharacter"] = "DisallowedCharacter";
    SetCookieBlockedReason2["NoCookieContent"] = "NoCookieContent";
  })(SetCookieBlockedReason = Network2.SetCookieBlockedReason || (Network2.SetCookieBlockedReason = {}));
  let CookieBlockedReason;
  ((CookieBlockedReason2) => {
    CookieBlockedReason2["SecureOnly"] = "SecureOnly";
    CookieBlockedReason2["NotOnPath"] = "NotOnPath";
    CookieBlockedReason2["DomainMismatch"] = "DomainMismatch";
    CookieBlockedReason2["SameSiteStrict"] = "SameSiteStrict";
    CookieBlockedReason2["SameSiteLax"] = "SameSiteLax";
    CookieBlockedReason2["SameSiteUnspecifiedTreatedAsLax"] = "SameSiteUnspecifiedTreatedAsLax";
    CookieBlockedReason2["SameSiteNoneInsecure"] = "SameSiteNoneInsecure";
    CookieBlockedReason2["UserPreferences"] = "UserPreferences";
    CookieBlockedReason2["ThirdPartyPhaseout"] = "ThirdPartyPhaseout";
    CookieBlockedReason2["UnknownError"] = "UnknownError";
    CookieBlockedReason2["SchemefulSameSiteStrict"] = "SchemefulSameSiteStrict";
    CookieBlockedReason2["SchemefulSameSiteLax"] = "SchemefulSameSiteLax";
    CookieBlockedReason2["SchemefulSameSiteUnspecifiedTreatedAsLax"] = "SchemefulSameSiteUnspecifiedTreatedAsLax";
    CookieBlockedReason2["NameValuePairExceedsMaxSize"] = "NameValuePairExceedsMaxSize";
    CookieBlockedReason2["PortMismatch"] = "PortMismatch";
    CookieBlockedReason2["SchemeMismatch"] = "SchemeMismatch";
    CookieBlockedReason2["AnonymousContext"] = "AnonymousContext";
  })(CookieBlockedReason = Network2.CookieBlockedReason || (Network2.CookieBlockedReason = {}));
  let CookieExemptionReason;
  ((CookieExemptionReason2) => {
    CookieExemptionReason2["None"] = "None";
    CookieExemptionReason2["UserSetting"] = "UserSetting";
    CookieExemptionReason2["EnterprisePolicy"] = "EnterprisePolicy";
    CookieExemptionReason2["StorageAccess"] = "StorageAccess";
    CookieExemptionReason2["TopLevelStorageAccess"] = "TopLevelStorageAccess";
    CookieExemptionReason2["Scheme"] = "Scheme";
    CookieExemptionReason2["SameSiteNoneCookiesInSandbox"] = "SameSiteNoneCookiesInSandbox";
  })(CookieExemptionReason = Network2.CookieExemptionReason || (Network2.CookieExemptionReason = {}));
  let AuthChallengeSource;
  ((AuthChallengeSource2) => {
    AuthChallengeSource2["Server"] = "Server";
    AuthChallengeSource2["Proxy"] = "Proxy";
  })(AuthChallengeSource = Network2.AuthChallengeSource || (Network2.AuthChallengeSource = {}));
  let AuthChallengeResponseResponse;
  ((AuthChallengeResponseResponse2) => {
    AuthChallengeResponseResponse2["Default"] = "Default";
    AuthChallengeResponseResponse2["CancelAuth"] = "CancelAuth";
    AuthChallengeResponseResponse2["ProvideCredentials"] = "ProvideCredentials";
  })(AuthChallengeResponseResponse = Network2.AuthChallengeResponseResponse || (Network2.AuthChallengeResponseResponse = {}));
  let SignedExchangeErrorField;
  ((SignedExchangeErrorField2) => {
    SignedExchangeErrorField2["SignatureSig"] = "signatureSig";
    SignedExchangeErrorField2["SignatureIntegrity"] = "signatureIntegrity";
    SignedExchangeErrorField2["SignatureCertUrl"] = "signatureCertUrl";
    SignedExchangeErrorField2["SignatureCertSha256"] = "signatureCertSha256";
    SignedExchangeErrorField2["SignatureValidityUrl"] = "signatureValidityUrl";
    SignedExchangeErrorField2["SignatureTimestamps"] = "signatureTimestamps";
  })(SignedExchangeErrorField = Network2.SignedExchangeErrorField || (Network2.SignedExchangeErrorField = {}));
  let DirectSocketDnsQueryType;
  ((DirectSocketDnsQueryType2) => {
    DirectSocketDnsQueryType2["Ipv4"] = "ipv4";
    DirectSocketDnsQueryType2["Ipv6"] = "ipv6";
  })(DirectSocketDnsQueryType = Network2.DirectSocketDnsQueryType || (Network2.DirectSocketDnsQueryType = {}));
  let LocalNetworkAccessRequestPolicy;
  ((LocalNetworkAccessRequestPolicy2) => {
    LocalNetworkAccessRequestPolicy2["Allow"] = "Allow";
    LocalNetworkAccessRequestPolicy2["BlockFromInsecureToMorePrivate"] = "BlockFromInsecureToMorePrivate";
    LocalNetworkAccessRequestPolicy2["WarnFromInsecureToMorePrivate"] = "WarnFromInsecureToMorePrivate";
    LocalNetworkAccessRequestPolicy2["PermissionBlock"] = "PermissionBlock";
    LocalNetworkAccessRequestPolicy2["PermissionWarn"] = "PermissionWarn";
  })(LocalNetworkAccessRequestPolicy = Network2.LocalNetworkAccessRequestPolicy || (Network2.LocalNetworkAccessRequestPolicy = {}));
  let IPAddressSpace;
  ((IPAddressSpace2) => {
    IPAddressSpace2["Loopback"] = "Loopback";
    IPAddressSpace2["Local"] = "Local";
    IPAddressSpace2["Public"] = "Public";
    IPAddressSpace2["Unknown"] = "Unknown";
  })(IPAddressSpace = Network2.IPAddressSpace || (Network2.IPAddressSpace = {}));
  let CrossOriginOpenerPolicyValue;
  ((CrossOriginOpenerPolicyValue2) => {
    CrossOriginOpenerPolicyValue2["SameOrigin"] = "SameOrigin";
    CrossOriginOpenerPolicyValue2["SameOriginAllowPopups"] = "SameOriginAllowPopups";
    CrossOriginOpenerPolicyValue2["RestrictProperties"] = "RestrictProperties";
    CrossOriginOpenerPolicyValue2["UnsafeNone"] = "UnsafeNone";
    CrossOriginOpenerPolicyValue2["SameOriginPlusCoep"] = "SameOriginPlusCoep";
    CrossOriginOpenerPolicyValue2["RestrictPropertiesPlusCoep"] = "RestrictPropertiesPlusCoep";
    CrossOriginOpenerPolicyValue2["NoopenerAllowPopups"] = "NoopenerAllowPopups";
  })(CrossOriginOpenerPolicyValue = Network2.CrossOriginOpenerPolicyValue || (Network2.CrossOriginOpenerPolicyValue = {}));
  let CrossOriginEmbedderPolicyValue;
  ((CrossOriginEmbedderPolicyValue2) => {
    CrossOriginEmbedderPolicyValue2["None"] = "None";
    CrossOriginEmbedderPolicyValue2["Credentialless"] = "Credentialless";
    CrossOriginEmbedderPolicyValue2["RequireCorp"] = "RequireCorp";
  })(CrossOriginEmbedderPolicyValue = Network2.CrossOriginEmbedderPolicyValue || (Network2.CrossOriginEmbedderPolicyValue = {}));
  let ContentSecurityPolicySource;
  ((ContentSecurityPolicySource2) => {
    ContentSecurityPolicySource2["HTTP"] = "HTTP";
    ContentSecurityPolicySource2["Meta"] = "Meta";
  })(ContentSecurityPolicySource = Network2.ContentSecurityPolicySource || (Network2.ContentSecurityPolicySource = {}));
  let ReportStatus;
  ((ReportStatus2) => {
    ReportStatus2["Queued"] = "Queued";
    ReportStatus2["Pending"] = "Pending";
    ReportStatus2["MarkedForRemoval"] = "MarkedForRemoval";
    ReportStatus2["Success"] = "Success";
  })(ReportStatus = Network2.ReportStatus || (Network2.ReportStatus = {}));
  let DeviceBoundSessionWithUsageUsage;
  ((DeviceBoundSessionWithUsageUsage2) => {
    DeviceBoundSessionWithUsageUsage2["NotInScope"] = "NotInScope";
    DeviceBoundSessionWithUsageUsage2["InScopeRefreshNotYetNeeded"] = "InScopeRefreshNotYetNeeded";
    DeviceBoundSessionWithUsageUsage2["InScopeRefreshNotAllowed"] = "InScopeRefreshNotAllowed";
    DeviceBoundSessionWithUsageUsage2["ProactiveRefreshNotPossible"] = "ProactiveRefreshNotPossible";
    DeviceBoundSessionWithUsageUsage2["ProactiveRefreshAttempted"] = "ProactiveRefreshAttempted";
    DeviceBoundSessionWithUsageUsage2["Deferred"] = "Deferred";
  })(DeviceBoundSessionWithUsageUsage = Network2.DeviceBoundSessionWithUsageUsage || (Network2.DeviceBoundSessionWithUsageUsage = {}));
  let DeviceBoundSessionUrlRuleRuleType;
  ((DeviceBoundSessionUrlRuleRuleType2) => {
    DeviceBoundSessionUrlRuleRuleType2["Exclude"] = "Exclude";
    DeviceBoundSessionUrlRuleRuleType2["Include"] = "Include";
  })(DeviceBoundSessionUrlRuleRuleType = Network2.DeviceBoundSessionUrlRuleRuleType || (Network2.DeviceBoundSessionUrlRuleRuleType = {}));
  let DeviceBoundSessionFetchResult;
  ((DeviceBoundSessionFetchResult2) => {
    DeviceBoundSessionFetchResult2["Success"] = "Success";
    DeviceBoundSessionFetchResult2["SigningKeyGenerationError"] = "SigningKeyGenerationError";
    DeviceBoundSessionFetchResult2["AttestationKeyGenerationError"] = "AttestationKeyGenerationError";
    DeviceBoundSessionFetchResult2["SigningError"] = "SigningError";
    DeviceBoundSessionFetchResult2["TransientSigningError"] = "TransientSigningError";
    DeviceBoundSessionFetchResult2["ServerRequestedTermination"] = "ServerRequestedTermination";
    DeviceBoundSessionFetchResult2["InvalidSessionId"] = "InvalidSessionId";
    DeviceBoundSessionFetchResult2["InvalidChallenge"] = "InvalidChallenge";
    DeviceBoundSessionFetchResult2["TooManyChallenges"] = "TooManyChallenges";
    DeviceBoundSessionFetchResult2["InvalidFetcherUrl"] = "InvalidFetcherUrl";
    DeviceBoundSessionFetchResult2["InvalidRefreshUrl"] = "InvalidRefreshUrl";
    DeviceBoundSessionFetchResult2["TransientHttpError"] = "TransientHttpError";
    DeviceBoundSessionFetchResult2["ScopeOriginSameSiteMismatch"] = "ScopeOriginSameSiteMismatch";
    DeviceBoundSessionFetchResult2["RefreshUrlSameSiteMismatch"] = "RefreshUrlSameSiteMismatch";
    DeviceBoundSessionFetchResult2["MismatchedSessionId"] = "MismatchedSessionId";
    DeviceBoundSessionFetchResult2["MissingScope"] = "MissingScope";
    DeviceBoundSessionFetchResult2["NoCredentials"] = "NoCredentials";
    DeviceBoundSessionFetchResult2["SubdomainRegistrationWellKnownUnavailable"] = "SubdomainRegistrationWellKnownUnavailable";
    DeviceBoundSessionFetchResult2["SubdomainRegistrationUnauthorized"] = "SubdomainRegistrationUnauthorized";
    DeviceBoundSessionFetchResult2["SubdomainRegistrationWellKnownMalformed"] = "SubdomainRegistrationWellKnownMalformed";
    DeviceBoundSessionFetchResult2["SessionProviderWellKnownUnavailable"] = "SessionProviderWellKnownUnavailable";
    DeviceBoundSessionFetchResult2["RelyingPartyWellKnownUnavailable"] = "RelyingPartyWellKnownUnavailable";
    DeviceBoundSessionFetchResult2["FederatedKeyThumbprintMismatch"] = "FederatedKeyThumbprintMismatch";
    DeviceBoundSessionFetchResult2["InvalidFederatedSessionUrl"] = "InvalidFederatedSessionUrl";
    DeviceBoundSessionFetchResult2["InvalidFederatedKey"] = "InvalidFederatedKey";
    DeviceBoundSessionFetchResult2["TooManyRelyingOriginLabels"] = "TooManyRelyingOriginLabels";
    DeviceBoundSessionFetchResult2["BoundCookieSetForbidden"] = "BoundCookieSetForbidden";
    DeviceBoundSessionFetchResult2["NetError"] = "NetError";
    DeviceBoundSessionFetchResult2["ProxyError"] = "ProxyError";
    DeviceBoundSessionFetchResult2["EmptySessionConfig"] = "EmptySessionConfig";
    DeviceBoundSessionFetchResult2["InvalidCredentialsConfig"] = "InvalidCredentialsConfig";
    DeviceBoundSessionFetchResult2["InvalidCredentialsType"] = "InvalidCredentialsType";
    DeviceBoundSessionFetchResult2["InvalidCredentialsEmptyName"] = "InvalidCredentialsEmptyName";
    DeviceBoundSessionFetchResult2["InvalidCredentialsCookie"] = "InvalidCredentialsCookie";
    DeviceBoundSessionFetchResult2["PersistentHttpError"] = "PersistentHttpError";
    DeviceBoundSessionFetchResult2["RegistrationAttemptedChallenge"] = "RegistrationAttemptedChallenge";
    DeviceBoundSessionFetchResult2["InvalidScopeOrigin"] = "InvalidScopeOrigin";
    DeviceBoundSessionFetchResult2["ScopeOriginContainsPath"] = "ScopeOriginContainsPath";
    DeviceBoundSessionFetchResult2["RefreshInitiatorNotString"] = "RefreshInitiatorNotString";
    DeviceBoundSessionFetchResult2["RefreshInitiatorInvalidHostPattern"] = "RefreshInitiatorInvalidHostPattern";
    DeviceBoundSessionFetchResult2["InvalidScopeSpecification"] = "InvalidScopeSpecification";
    DeviceBoundSessionFetchResult2["MissingScopeSpecificationType"] = "MissingScopeSpecificationType";
    DeviceBoundSessionFetchResult2["EmptyScopeSpecificationDomain"] = "EmptyScopeSpecificationDomain";
    DeviceBoundSessionFetchResult2["EmptyScopeSpecificationPath"] = "EmptyScopeSpecificationPath";
    DeviceBoundSessionFetchResult2["InvalidScopeSpecificationType"] = "InvalidScopeSpecificationType";
    DeviceBoundSessionFetchResult2["InvalidScopeIncludeSite"] = "InvalidScopeIncludeSite";
    DeviceBoundSessionFetchResult2["MissingScopeIncludeSite"] = "MissingScopeIncludeSite";
    DeviceBoundSessionFetchResult2["FederatedNotAuthorizedByProvider"] = "FederatedNotAuthorizedByProvider";
    DeviceBoundSessionFetchResult2["FederatedNotAuthorizedByRelyingParty"] = "FederatedNotAuthorizedByRelyingParty";
    DeviceBoundSessionFetchResult2["SessionProviderWellKnownMalformed"] = "SessionProviderWellKnownMalformed";
    DeviceBoundSessionFetchResult2["SessionProviderWellKnownHasProviderOrigin"] = "SessionProviderWellKnownHasProviderOrigin";
    DeviceBoundSessionFetchResult2["RelyingPartyWellKnownMalformed"] = "RelyingPartyWellKnownMalformed";
    DeviceBoundSessionFetchResult2["RelyingPartyWellKnownHasRelyingOrigins"] = "RelyingPartyWellKnownHasRelyingOrigins";
    DeviceBoundSessionFetchResult2["InvalidFederatedSessionProviderSessionMissing"] = "InvalidFederatedSessionProviderSessionMissing";
    DeviceBoundSessionFetchResult2["InvalidFederatedSessionWrongProviderOrigin"] = "InvalidFederatedSessionWrongProviderOrigin";
    DeviceBoundSessionFetchResult2["InvalidCredentialsCookieCreationTime"] = "InvalidCredentialsCookieCreationTime";
    DeviceBoundSessionFetchResult2["InvalidCredentialsCookieName"] = "InvalidCredentialsCookieName";
    DeviceBoundSessionFetchResult2["InvalidCredentialsCookieParsing"] = "InvalidCredentialsCookieParsing";
    DeviceBoundSessionFetchResult2["InvalidCredentialsCookieUnpermittedAttribute"] = "InvalidCredentialsCookieUnpermittedAttribute";
    DeviceBoundSessionFetchResult2["InvalidCredentialsCookieInvalidDomain"] = "InvalidCredentialsCookieInvalidDomain";
    DeviceBoundSessionFetchResult2["InvalidCredentialsCookiePrefix"] = "InvalidCredentialsCookiePrefix";
    DeviceBoundSessionFetchResult2["InvalidScopeRulePath"] = "InvalidScopeRulePath";
    DeviceBoundSessionFetchResult2["InvalidScopeRuleHostPattern"] = "InvalidScopeRuleHostPattern";
    DeviceBoundSessionFetchResult2["ScopeRuleOriginScopedHostPatternMismatch"] = "ScopeRuleOriginScopedHostPatternMismatch";
    DeviceBoundSessionFetchResult2["ScopeRuleSiteScopedHostPatternMismatch"] = "ScopeRuleSiteScopedHostPatternMismatch";
    DeviceBoundSessionFetchResult2["SigningQuotaExceeded"] = "SigningQuotaExceeded";
    DeviceBoundSessionFetchResult2["InvalidConfigJson"] = "InvalidConfigJson";
    DeviceBoundSessionFetchResult2["InvalidFederatedSessionProviderFailedToRestoreKey"] = "InvalidFederatedSessionProviderFailedToRestoreKey";
    DeviceBoundSessionFetchResult2["FailedToUnwrapKey"] = "FailedToUnwrapKey";
    DeviceBoundSessionFetchResult2["SessionDeletedDuringRefresh"] = "SessionDeletedDuringRefresh";
    DeviceBoundSessionFetchResult2["CrossOriginRegistrationSiteNotIncluded"] = "CrossOriginRegistrationSiteNotIncluded";
    DeviceBoundSessionFetchResult2["PreProvisionedKeyAccessNotGranted"] = "PreProvisionedKeyAccessNotGranted";
    DeviceBoundSessionFetchResult2["PreProvisionedKeyNotFound"] = "PreProvisionedKeyNotFound";
    DeviceBoundSessionFetchResult2["AttestationCertificationError"] = "AttestationCertificationError";
    DeviceBoundSessionFetchResult2["AttestationSigningError"] = "AttestationSigningError";
    DeviceBoundSessionFetchResult2["FederatedRegistrationRedirected"] = "FederatedRegistrationRedirected";
    DeviceBoundSessionFetchResult2["CrossSiteRefreshSessionConfig"] = "CrossSiteRefreshSessionConfig";
  })(DeviceBoundSessionFetchResult = Network2.DeviceBoundSessionFetchResult || (Network2.DeviceBoundSessionFetchResult = {}));
  let RefreshEventDetailsRefreshResult;
  ((RefreshEventDetailsRefreshResult2) => {
    RefreshEventDetailsRefreshResult2["Refreshed"] = "Refreshed";
    RefreshEventDetailsRefreshResult2["InitializedService"] = "InitializedService";
    RefreshEventDetailsRefreshResult2["Unreachable"] = "Unreachable";
    RefreshEventDetailsRefreshResult2["ServerError"] = "ServerError";
    RefreshEventDetailsRefreshResult2["FatalError"] = "FatalError";
    RefreshEventDetailsRefreshResult2["SigningQuotaExceeded"] = "SigningQuotaExceeded";
    RefreshEventDetailsRefreshResult2["RefreshedAsWaiter"] = "RefreshedAsWaiter";
    RefreshEventDetailsRefreshResult2["TransientSigningError"] = "TransientSigningError";
    RefreshEventDetailsRefreshResult2["InScopeRefreshNotYetNeeded"] = "InScopeRefreshNotYetNeeded";
    RefreshEventDetailsRefreshResult2["Canceled"] = "Canceled";
  })(RefreshEventDetailsRefreshResult = Network2.RefreshEventDetailsRefreshResult || (Network2.RefreshEventDetailsRefreshResult = {}));
  let TerminationEventDetailsDeletionReason;
  ((TerminationEventDetailsDeletionReason2) => {
    TerminationEventDetailsDeletionReason2["Expired"] = "Expired";
    TerminationEventDetailsDeletionReason2["FailedToRestoreKey"] = "FailedToRestoreKey";
    TerminationEventDetailsDeletionReason2["FailedToUnwrapKey"] = "FailedToUnwrapKey";
    TerminationEventDetailsDeletionReason2["StoragePartitionCleared"] = "StoragePartitionCleared";
    TerminationEventDetailsDeletionReason2["ClearBrowsingData"] = "ClearBrowsingData";
    TerminationEventDetailsDeletionReason2["ServerRequested"] = "ServerRequested";
    TerminationEventDetailsDeletionReason2["InvalidSessionParams"] = "InvalidSessionParams";
    TerminationEventDetailsDeletionReason2["RefreshFatalError"] = "RefreshFatalError";
    TerminationEventDetailsDeletionReason2["DevTools"] = "DevTools";
    TerminationEventDetailsDeletionReason2["Replaced"] = "Replaced";
  })(TerminationEventDetailsDeletionReason = Network2.TerminationEventDetailsDeletionReason || (Network2.TerminationEventDetailsDeletionReason = {}));
  let ChallengeEventDetailsChallengeResult;
  ((ChallengeEventDetailsChallengeResult2) => {
    ChallengeEventDetailsChallengeResult2["Success"] = "Success";
    ChallengeEventDetailsChallengeResult2["NoSessionId"] = "NoSessionId";
    ChallengeEventDetailsChallengeResult2["NoSessionMatch"] = "NoSessionMatch";
    ChallengeEventDetailsChallengeResult2["CantSetBoundCookie"] = "CantSetBoundCookie";
  })(ChallengeEventDetailsChallengeResult = Network2.ChallengeEventDetailsChallengeResult || (Network2.ChallengeEventDetailsChallengeResult = {}));
  let TrustTokenOperationDoneEventStatus;
  ((TrustTokenOperationDoneEventStatus2) => {
    TrustTokenOperationDoneEventStatus2["Ok"] = "Ok";
    TrustTokenOperationDoneEventStatus2["InvalidArgument"] = "InvalidArgument";
    TrustTokenOperationDoneEventStatus2["MissingIssuerKeys"] = "MissingIssuerKeys";
    TrustTokenOperationDoneEventStatus2["FailedPrecondition"] = "FailedPrecondition";
    TrustTokenOperationDoneEventStatus2["ResourceExhausted"] = "ResourceExhausted";
    TrustTokenOperationDoneEventStatus2["AlreadyExists"] = "AlreadyExists";
    TrustTokenOperationDoneEventStatus2["ResourceLimited"] = "ResourceLimited";
    TrustTokenOperationDoneEventStatus2["Unauthorized"] = "Unauthorized";
    TrustTokenOperationDoneEventStatus2["BadResponse"] = "BadResponse";
    TrustTokenOperationDoneEventStatus2["InternalError"] = "InternalError";
    TrustTokenOperationDoneEventStatus2["UnknownError"] = "UnknownError";
    TrustTokenOperationDoneEventStatus2["FulfilledLocally"] = "FulfilledLocally";
    TrustTokenOperationDoneEventStatus2["SiteIssuerLimit"] = "SiteIssuerLimit";
  })(TrustTokenOperationDoneEventStatus = Network2.TrustTokenOperationDoneEventStatus || (Network2.TrustTokenOperationDoneEventStatus = {}));
})(Network || (Network = {}));
var Overlay;
((Overlay2) => {
  let LineStylePattern;
  ((LineStylePattern2) => {
    LineStylePattern2["Dashed"] = "dashed";
    LineStylePattern2["Dotted"] = "dotted";
  })(LineStylePattern = Overlay2.LineStylePattern || (Overlay2.LineStylePattern = {}));
  let ContrastAlgorithm;
  ((ContrastAlgorithm2) => {
    ContrastAlgorithm2["Aa"] = "aa";
    ContrastAlgorithm2["Aaa"] = "aaa";
    ContrastAlgorithm2["Apca"] = "apca";
  })(ContrastAlgorithm = Overlay2.ContrastAlgorithm || (Overlay2.ContrastAlgorithm = {}));
  let ColorFormat;
  ((ColorFormat2) => {
    ColorFormat2["Rgb"] = "rgb";
    ColorFormat2["Hsl"] = "hsl";
    ColorFormat2["Hwb"] = "hwb";
    ColorFormat2["Hex"] = "hex";
  })(ColorFormat = Overlay2.ColorFormat || (Overlay2.ColorFormat = {}));
  let DisplayCutoutShape;
  ((DisplayCutoutShape2) => {
    DisplayCutoutShape2["Pill"] = "pill";
    DisplayCutoutShape2["Notch"] = "notch";
    DisplayCutoutShape2["Circle"] = "circle";
    DisplayCutoutShape2["Rectangle"] = "rectangle";
  })(DisplayCutoutShape = Overlay2.DisplayCutoutShape || (Overlay2.DisplayCutoutShape = {}));
  let InspectMode;
  ((InspectMode2) => {
    InspectMode2["SearchForNode"] = "searchForNode";
    InspectMode2["SearchForUAShadowDOM"] = "searchForUAShadowDOM";
    InspectMode2["CaptureAreaScreenshot"] = "captureAreaScreenshot";
    InspectMode2["None"] = "none";
  })(InspectMode = Overlay2.InspectMode || (Overlay2.InspectMode = {}));
})(Overlay || (Overlay = {}));
var PWA;
((PWA2) => {
  let DisplayMode;
  ((DisplayMode2) => {
    DisplayMode2["Standalone"] = "standalone";
    DisplayMode2["Browser"] = "browser";
  })(DisplayMode = PWA2.DisplayMode || (PWA2.DisplayMode = {}));
})(PWA || (PWA = {}));
var Page;
((Page2) => {
  let AdFrameType;
  ((AdFrameType2) => {
    AdFrameType2["None"] = "none";
    AdFrameType2["Child"] = "child";
    AdFrameType2["Root"] = "root";
  })(AdFrameType = Page2.AdFrameType || (Page2.AdFrameType = {}));
  let AdFrameExplanation;
  ((AdFrameExplanation2) => {
    AdFrameExplanation2["ParentIsAd"] = "ParentIsAd";
    AdFrameExplanation2["CreatedByAdScript"] = "CreatedByAdScript";
    AdFrameExplanation2["MatchedBlockingRule"] = "MatchedBlockingRule";
  })(AdFrameExplanation = Page2.AdFrameExplanation || (Page2.AdFrameExplanation = {}));
  let SecureContextType;
  ((SecureContextType2) => {
    SecureContextType2["Secure"] = "Secure";
    SecureContextType2["SecureLocalhost"] = "SecureLocalhost";
    SecureContextType2["InsecureScheme"] = "InsecureScheme";
    SecureContextType2["InsecureAncestor"] = "InsecureAncestor";
  })(SecureContextType = Page2.SecureContextType || (Page2.SecureContextType = {}));
  let CrossOriginIsolatedContextType;
  ((CrossOriginIsolatedContextType2) => {
    CrossOriginIsolatedContextType2["Isolated"] = "Isolated";
    CrossOriginIsolatedContextType2["NotIsolated"] = "NotIsolated";
    CrossOriginIsolatedContextType2["NotIsolatedFeatureDisabled"] = "NotIsolatedFeatureDisabled";
  })(CrossOriginIsolatedContextType = Page2.CrossOriginIsolatedContextType || (Page2.CrossOriginIsolatedContextType = {}));
  let GatedAPIFeatures;
  ((GatedAPIFeatures2) => {
    GatedAPIFeatures2["SharedArrayBuffers"] = "SharedArrayBuffers";
    GatedAPIFeatures2["SharedArrayBuffersTransferAllowed"] = "SharedArrayBuffersTransferAllowed";
    GatedAPIFeatures2["PerformanceMeasureMemory"] = "PerformanceMeasureMemory";
    GatedAPIFeatures2["PerformanceProfile"] = "PerformanceProfile";
  })(GatedAPIFeatures = Page2.GatedAPIFeatures || (Page2.GatedAPIFeatures = {}));
  let PermissionsPolicyFeature;
  ((PermissionsPolicyFeature2) => {
    PermissionsPolicyFeature2["Accelerometer"] = "accelerometer";
    PermissionsPolicyFeature2["AllScreensCapture"] = "all-screens-capture";
    PermissionsPolicyFeature2["AmbientLightSensor"] = "ambient-light-sensor";
    PermissionsPolicyFeature2["AriaNotify"] = "aria-notify";
    PermissionsPolicyFeature2["Autofill"] = "autofill";
    PermissionsPolicyFeature2["Autoplay"] = "autoplay";
    PermissionsPolicyFeature2["Bluetooth"] = "bluetooth";
    PermissionsPolicyFeature2["Camera"] = "camera";
    PermissionsPolicyFeature2["CapturedSurfaceControl"] = "captured-surface-control";
    PermissionsPolicyFeature2["ChDpr"] = "ch-dpr";
    PermissionsPolicyFeature2["ChDeviceMemory"] = "ch-device-memory";
    PermissionsPolicyFeature2["ChDownlink"] = "ch-downlink";
    PermissionsPolicyFeature2["ChEct"] = "ch-ect";
    PermissionsPolicyFeature2["ChPrefersColorScheme"] = "ch-prefers-color-scheme";
    PermissionsPolicyFeature2["ChPrefersReducedMotion"] = "ch-prefers-reduced-motion";
    PermissionsPolicyFeature2["ChPrefersReducedTransparency"] = "ch-prefers-reduced-transparency";
    PermissionsPolicyFeature2["ChRtt"] = "ch-rtt";
    PermissionsPolicyFeature2["ChSaveData"] = "ch-save-data";
    PermissionsPolicyFeature2["ChUa"] = "ch-ua";
    PermissionsPolicyFeature2["ChUaArch"] = "ch-ua-arch";
    PermissionsPolicyFeature2["ChUaBitness"] = "ch-ua-bitness";
    PermissionsPolicyFeature2["ChUaHighEntropyValues"] = "ch-ua-high-entropy-values";
    PermissionsPolicyFeature2["ChUaPlatform"] = "ch-ua-platform";
    PermissionsPolicyFeature2["ChUaModel"] = "ch-ua-model";
    PermissionsPolicyFeature2["ChUaMobile"] = "ch-ua-mobile";
    PermissionsPolicyFeature2["ChUaFormFactors"] = "ch-ua-form-factors";
    PermissionsPolicyFeature2["ChUaFullVersion"] = "ch-ua-full-version";
    PermissionsPolicyFeature2["ChUaFullVersionList"] = "ch-ua-full-version-list";
    PermissionsPolicyFeature2["ChUaPlatformVersion"] = "ch-ua-platform-version";
    PermissionsPolicyFeature2["ChUaWow64"] = "ch-ua-wow64";
    PermissionsPolicyFeature2["ChViewportHeight"] = "ch-viewport-height";
    PermissionsPolicyFeature2["ChViewportWidth"] = "ch-viewport-width";
    PermissionsPolicyFeature2["ChWidth"] = "ch-width";
    PermissionsPolicyFeature2["ClipboardRead"] = "clipboard-read";
    PermissionsPolicyFeature2["ClipboardWrite"] = "clipboard-write";
    PermissionsPolicyFeature2["ComputePressure"] = "compute-pressure";
    PermissionsPolicyFeature2["ControlledFrame"] = "controlled-frame";
    PermissionsPolicyFeature2["CrossOriginIsolated"] = "cross-origin-isolated";
    PermissionsPolicyFeature2["CrossOriginStorage"] = "cross-origin-storage";
    PermissionsPolicyFeature2["DeferredFetch"] = "deferred-fetch";
    PermissionsPolicyFeature2["DeferredFetchMinimal"] = "deferred-fetch-minimal";
    PermissionsPolicyFeature2["DeviceAttributes"] = "device-attributes";
    PermissionsPolicyFeature2["DigitalCredentialsCreate"] = "digital-credentials-create";
    PermissionsPolicyFeature2["DigitalCredentialsGet"] = "digital-credentials-get";
    PermissionsPolicyFeature2["DirectSockets"] = "direct-sockets";
    PermissionsPolicyFeature2["DirectSocketsMulticast"] = "direct-sockets-multicast";
    PermissionsPolicyFeature2["DisplayCapture"] = "display-capture";
    PermissionsPolicyFeature2["DocumentDomain"] = "document-domain";
    PermissionsPolicyFeature2["EncryptedMedia"] = "encrypted-media";
    PermissionsPolicyFeature2["ExecutionWhileOutOfViewport"] = "execution-while-out-of-viewport";
    PermissionsPolicyFeature2["ExecutionWhileNotRendered"] = "execution-while-not-rendered";
    PermissionsPolicyFeature2["FocusWithoutUserActivation"] = "focus-without-user-activation";
    PermissionsPolicyFeature2["Fullscreen"] = "fullscreen";
    PermissionsPolicyFeature2["Frobulate"] = "frobulate";
    PermissionsPolicyFeature2["Gamepad"] = "gamepad";
    PermissionsPolicyFeature2["Geolocation"] = "geolocation";
    PermissionsPolicyFeature2["Gyroscope"] = "gyroscope";
    PermissionsPolicyFeature2["Haptics"] = "haptics";
    PermissionsPolicyFeature2["Hid"] = "hid";
    PermissionsPolicyFeature2["IdentityCredentialsGet"] = "identity-credentials-get";
    PermissionsPolicyFeature2["IdleDetection"] = "idle-detection";
    PermissionsPolicyFeature2["KeyboardMap"] = "keyboard-map";
    PermissionsPolicyFeature2["LanguageDetector"] = "language-detector";
    PermissionsPolicyFeature2["LanguageModel"] = "language-model";
    PermissionsPolicyFeature2["LocalFonts"] = "local-fonts";
    PermissionsPolicyFeature2["LocalNetwork"] = "local-network";
    PermissionsPolicyFeature2["LocalNetworkAccess"] = "local-network-access";
    PermissionsPolicyFeature2["LoopbackNetwork"] = "loopback-network";
    PermissionsPolicyFeature2["Magnetometer"] = "magnetometer";
    PermissionsPolicyFeature2["ManualText"] = "manual-text";
    PermissionsPolicyFeature2["MediaPlaybackWhileNotVisible"] = "media-playback-while-not-visible";
    PermissionsPolicyFeature2["Microphone"] = "microphone";
    PermissionsPolicyFeature2["Midi"] = "midi";
    PermissionsPolicyFeature2["OnDeviceSpeechRecognition"] = "on-device-speech-recognition";
    PermissionsPolicyFeature2["OtpCredentials"] = "otp-credentials";
    PermissionsPolicyFeature2["Payment"] = "payment";
    PermissionsPolicyFeature2["PictureInPicture"] = "picture-in-picture";
    PermissionsPolicyFeature2["PrivateStateTokenIssuance"] = "private-state-token-issuance";
    PermissionsPolicyFeature2["PrivateStateTokenRedemption"] = "private-state-token-redemption";
    PermissionsPolicyFeature2["PublickeyCredentialsCreate"] = "publickey-credentials-create";
    PermissionsPolicyFeature2["PublickeyCredentialsGet"] = "publickey-credentials-get";
    PermissionsPolicyFeature2["PublickeyCredentialsRemoteClientDataJson"] = "publickey-credentials-remote-client-data-json";
    PermissionsPolicyFeature2["Rewriter"] = "rewriter";
    PermissionsPolicyFeature2["ScreenWakeLock"] = "screen-wake-lock";
    PermissionsPolicyFeature2["SemanticEmbedder"] = "semantic-embedder";
    PermissionsPolicyFeature2["Serial"] = "serial";
    PermissionsPolicyFeature2["SmartCard"] = "smart-card";
    PermissionsPolicyFeature2["SpeakerSelection"] = "speaker-selection";
    PermissionsPolicyFeature2["StorageAccess"] = "storage-access";
    PermissionsPolicyFeature2["SubApps"] = "sub-apps";
    PermissionsPolicyFeature2["Summarizer"] = "summarizer";
    PermissionsPolicyFeature2["SyncXhr"] = "sync-xhr";
    PermissionsPolicyFeature2["Tools"] = "tools";
    PermissionsPolicyFeature2["Translator"] = "translator";
    PermissionsPolicyFeature2["UnboundedElement"] = "unbounded-element";
    PermissionsPolicyFeature2["Unload"] = "unload";
    PermissionsPolicyFeature2["Usb"] = "usb";
    PermissionsPolicyFeature2["UsbUnrestricted"] = "usb-unrestricted";
    PermissionsPolicyFeature2["VerticalScroll"] = "vertical-scroll";
    PermissionsPolicyFeature2["WebAppInstallation"] = "web-app-installation";
    PermissionsPolicyFeature2["Webnn"] = "webnn";
    PermissionsPolicyFeature2["WebPrinting"] = "web-printing";
    PermissionsPolicyFeature2["WebShare"] = "web-share";
    PermissionsPolicyFeature2["WindowManagement"] = "window-management";
    PermissionsPolicyFeature2["Writer"] = "writer";
    PermissionsPolicyFeature2["XrSpatialTracking"] = "xr-spatial-tracking";
  })(PermissionsPolicyFeature = Page2.PermissionsPolicyFeature || (Page2.PermissionsPolicyFeature = {}));
  let PermissionsPolicyBlockReason;
  ((PermissionsPolicyBlockReason2) => {
    PermissionsPolicyBlockReason2["Header"] = "Header";
    PermissionsPolicyBlockReason2["IframeAttribute"] = "IframeAttribute";
    PermissionsPolicyBlockReason2["InFencedFrameTree"] = "InFencedFrameTree";
    PermissionsPolicyBlockReason2["InIsolatedApp"] = "InIsolatedApp";
  })(PermissionsPolicyBlockReason = Page2.PermissionsPolicyBlockReason || (Page2.PermissionsPolicyBlockReason = {}));
  let OriginTrialTokenStatus;
  ((OriginTrialTokenStatus2) => {
    OriginTrialTokenStatus2["Success"] = "Success";
    OriginTrialTokenStatus2["NotSupported"] = "NotSupported";
    OriginTrialTokenStatus2["Insecure"] = "Insecure";
    OriginTrialTokenStatus2["Expired"] = "Expired";
    OriginTrialTokenStatus2["WrongOrigin"] = "WrongOrigin";
    OriginTrialTokenStatus2["InvalidSignature"] = "InvalidSignature";
    OriginTrialTokenStatus2["Malformed"] = "Malformed";
    OriginTrialTokenStatus2["WrongVersion"] = "WrongVersion";
    OriginTrialTokenStatus2["FeatureDisabled"] = "FeatureDisabled";
    OriginTrialTokenStatus2["TokenDisabled"] = "TokenDisabled";
    OriginTrialTokenStatus2["FeatureDisabledForUser"] = "FeatureDisabledForUser";
    OriginTrialTokenStatus2["UnknownTrial"] = "UnknownTrial";
  })(OriginTrialTokenStatus = Page2.OriginTrialTokenStatus || (Page2.OriginTrialTokenStatus = {}));
  let OriginTrialStatus;
  ((OriginTrialStatus2) => {
    OriginTrialStatus2["Enabled"] = "Enabled";
    OriginTrialStatus2["ValidTokenNotProvided"] = "ValidTokenNotProvided";
    OriginTrialStatus2["OSNotSupported"] = "OSNotSupported";
    OriginTrialStatus2["TrialNotAllowed"] = "TrialNotAllowed";
  })(OriginTrialStatus = Page2.OriginTrialStatus || (Page2.OriginTrialStatus = {}));
  let OriginTrialUsageRestriction;
  ((OriginTrialUsageRestriction2) => {
    OriginTrialUsageRestriction2["None"] = "None";
    OriginTrialUsageRestriction2["Subset"] = "Subset";
  })(OriginTrialUsageRestriction = Page2.OriginTrialUsageRestriction || (Page2.OriginTrialUsageRestriction = {}));
  let TransitionType;
  ((TransitionType2) => {
    TransitionType2["Link"] = "link";
    TransitionType2["Typed"] = "typed";
    TransitionType2["Address_bar"] = "address_bar";
    TransitionType2["Auto_bookmark"] = "auto_bookmark";
    TransitionType2["Auto_subframe"] = "auto_subframe";
    TransitionType2["Manual_subframe"] = "manual_subframe";
    TransitionType2["Generated"] = "generated";
    TransitionType2["Auto_toplevel"] = "auto_toplevel";
    TransitionType2["Form_submit"] = "form_submit";
    TransitionType2["Reload"] = "reload";
    TransitionType2["Keyword"] = "keyword";
    TransitionType2["Keyword_generated"] = "keyword_generated";
    TransitionType2["Other"] = "other";
  })(TransitionType = Page2.TransitionType || (Page2.TransitionType = {}));
  let DialogType;
  ((DialogType2) => {
    DialogType2["Alert"] = "alert";
    DialogType2["Confirm"] = "confirm";
    DialogType2["Prompt"] = "prompt";
    DialogType2["Beforeunload"] = "beforeunload";
  })(DialogType = Page2.DialogType || (Page2.DialogType = {}));
  let ClientNavigationReason;
  ((ClientNavigationReason2) => {
    ClientNavigationReason2["AnchorClick"] = "anchorClick";
    ClientNavigationReason2["FormSubmissionGet"] = "formSubmissionGet";
    ClientNavigationReason2["FormSubmissionPost"] = "formSubmissionPost";
    ClientNavigationReason2["HttpHeaderRefresh"] = "httpHeaderRefresh";
    ClientNavigationReason2["InitialFrameNavigation"] = "initialFrameNavigation";
    ClientNavigationReason2["MetaTagRefresh"] = "metaTagRefresh";
    ClientNavigationReason2["Other"] = "other";
    ClientNavigationReason2["PageBlockInterstitial"] = "pageBlockInterstitial";
    ClientNavigationReason2["Reload"] = "reload";
    ClientNavigationReason2["ScriptInitiated"] = "scriptInitiated";
  })(ClientNavigationReason = Page2.ClientNavigationReason || (Page2.ClientNavigationReason = {}));
  let ClientNavigationDisposition;
  ((ClientNavigationDisposition2) => {
    ClientNavigationDisposition2["CurrentTab"] = "currentTab";
    ClientNavigationDisposition2["NewTab"] = "newTab";
    ClientNavigationDisposition2["NewWindow"] = "newWindow";
    ClientNavigationDisposition2["Download"] = "download";
  })(ClientNavigationDisposition = Page2.ClientNavigationDisposition || (Page2.ClientNavigationDisposition = {}));
  let ReferrerPolicy;
  ((ReferrerPolicy2) => {
    ReferrerPolicy2["NoReferrer"] = "noReferrer";
    ReferrerPolicy2["NoReferrerWhenDowngrade"] = "noReferrerWhenDowngrade";
    ReferrerPolicy2["Origin"] = "origin";
    ReferrerPolicy2["OriginWhenCrossOrigin"] = "originWhenCrossOrigin";
    ReferrerPolicy2["SameOrigin"] = "sameOrigin";
    ReferrerPolicy2["StrictOrigin"] = "strictOrigin";
    ReferrerPolicy2["StrictOriginWhenCrossOrigin"] = "strictOriginWhenCrossOrigin";
    ReferrerPolicy2["UnsafeUrl"] = "unsafeUrl";
  })(ReferrerPolicy = Page2.ReferrerPolicy || (Page2.ReferrerPolicy = {}));
  let NavigationType;
  ((NavigationType2) => {
    NavigationType2["Navigation"] = "Navigation";
    NavigationType2["BackForwardCacheRestore"] = "BackForwardCacheRestore";
  })(NavigationType = Page2.NavigationType || (Page2.NavigationType = {}));
  let BackForwardCacheNotRestoredReason;
  ((BackForwardCacheNotRestoredReason2) => {
    BackForwardCacheNotRestoredReason2["NotPrimaryMainFrame"] = "NotPrimaryMainFrame";
    BackForwardCacheNotRestoredReason2["BackForwardCacheDisabled"] = "BackForwardCacheDisabled";
    BackForwardCacheNotRestoredReason2["RelatedActiveContentsExist"] = "RelatedActiveContentsExist";
    BackForwardCacheNotRestoredReason2["HTTPStatusNotOK"] = "HTTPStatusNotOK";
    BackForwardCacheNotRestoredReason2["SchemeNotHTTPOrHTTPS"] = "SchemeNotHTTPOrHTTPS";
    BackForwardCacheNotRestoredReason2["Loading"] = "Loading";
    BackForwardCacheNotRestoredReason2["WasGrantedMediaAccess"] = "WasGrantedMediaAccess";
    BackForwardCacheNotRestoredReason2["DisableForRenderFrameHostCalled"] = "DisableForRenderFrameHostCalled";
    BackForwardCacheNotRestoredReason2["DomainNotAllowed"] = "DomainNotAllowed";
    BackForwardCacheNotRestoredReason2["HTTPMethodNotGET"] = "HTTPMethodNotGET";
    BackForwardCacheNotRestoredReason2["SubframeIsNavigating"] = "SubframeIsNavigating";
    BackForwardCacheNotRestoredReason2["Timeout"] = "Timeout";
    BackForwardCacheNotRestoredReason2["CacheLimit"] = "CacheLimit";
    BackForwardCacheNotRestoredReason2["JavaScriptExecution"] = "JavaScriptExecution";
    BackForwardCacheNotRestoredReason2["RendererProcessKilled"] = "RendererProcessKilled";
    BackForwardCacheNotRestoredReason2["RendererProcessCrashed"] = "RendererProcessCrashed";
    BackForwardCacheNotRestoredReason2["SchedulerTrackedFeatureUsed"] = "SchedulerTrackedFeatureUsed";
    BackForwardCacheNotRestoredReason2["ConflictingBrowsingInstance"] = "ConflictingBrowsingInstance";
    BackForwardCacheNotRestoredReason2["CacheFlushed"] = "CacheFlushed";
    BackForwardCacheNotRestoredReason2["ServiceWorkerVersionActivation"] = "ServiceWorkerVersionActivation";
    BackForwardCacheNotRestoredReason2["SessionRestored"] = "SessionRestored";
    BackForwardCacheNotRestoredReason2["ServiceWorkerPostMessage"] = "ServiceWorkerPostMessage";
    BackForwardCacheNotRestoredReason2["EnteredBackForwardCacheBeforeServiceWorkerHostAdded"] = "EnteredBackForwardCacheBeforeServiceWorkerHostAdded";
    BackForwardCacheNotRestoredReason2["RenderFrameHostReused_SameSite"] = "RenderFrameHostReused_SameSite";
    BackForwardCacheNotRestoredReason2["RenderFrameHostReused_CrossSite"] = "RenderFrameHostReused_CrossSite";
    BackForwardCacheNotRestoredReason2["ServiceWorkerClaim"] = "ServiceWorkerClaim";
    BackForwardCacheNotRestoredReason2["IgnoreEventAndEvict"] = "IgnoreEventAndEvict";
    BackForwardCacheNotRestoredReason2["HaveInnerContents"] = "HaveInnerContents";
    BackForwardCacheNotRestoredReason2["TimeoutPuttingInCache"] = "TimeoutPuttingInCache";
    BackForwardCacheNotRestoredReason2["BackForwardCacheDisabledByLowMemory"] = "BackForwardCacheDisabledByLowMemory";
    BackForwardCacheNotRestoredReason2["BackForwardCacheDisabledByCommandLine"] = "BackForwardCacheDisabledByCommandLine";
    BackForwardCacheNotRestoredReason2["NetworkRequestDatAPIpeDrainedAsBytesConsumer"] = "NetworkRequestDatapipeDrainedAsBytesConsumer";
    BackForwardCacheNotRestoredReason2["NetworkRequestRedirected"] = "NetworkRequestRedirected";
    BackForwardCacheNotRestoredReason2["NetworkRequestTimeout"] = "NetworkRequestTimeout";
    BackForwardCacheNotRestoredReason2["NetworkExceedsBufferLimit"] = "NetworkExceedsBufferLimit";
    BackForwardCacheNotRestoredReason2["NavigationCancelledWhileRestoring"] = "NavigationCancelledWhileRestoring";
    BackForwardCacheNotRestoredReason2["NotMostRecentNavigationEntry"] = "NotMostRecentNavigationEntry";
    BackForwardCacheNotRestoredReason2["BackForwardCacheDisabledForPrerender"] = "BackForwardCacheDisabledForPrerender";
    BackForwardCacheNotRestoredReason2["UserAgentOverrideDiffers"] = "UserAgentOverrideDiffers";
    BackForwardCacheNotRestoredReason2["ForegroundCacheLimit"] = "ForegroundCacheLimit";
    BackForwardCacheNotRestoredReason2["ForwardCacheDisabled"] = "ForwardCacheDisabled";
    BackForwardCacheNotRestoredReason2["BrowsingInstanceNotSwapped"] = "BrowsingInstanceNotSwapped";
    BackForwardCacheNotRestoredReason2["BackForwardCacheDisabledForDelegate"] = "BackForwardCacheDisabledForDelegate";
    BackForwardCacheNotRestoredReason2["UnloadHandlerExistsInMainFrame"] = "UnloadHandlerExistsInMainFrame";
    BackForwardCacheNotRestoredReason2["UnloadHandlerExistsInSubFrame"] = "UnloadHandlerExistsInSubFrame";
    BackForwardCacheNotRestoredReason2["ServiceWorkerUnregistration"] = "ServiceWorkerUnregistration";
    BackForwardCacheNotRestoredReason2["CacheControlNoStore"] = "CacheControlNoStore";
    BackForwardCacheNotRestoredReason2["CacheControlNoStoreCookieModified"] = "CacheControlNoStoreCookieModified";
    BackForwardCacheNotRestoredReason2["CacheControlNoStoreHTTPOnlyCookieModified"] = "CacheControlNoStoreHTTPOnlyCookieModified";
    BackForwardCacheNotRestoredReason2["NoResponseHead"] = "NoResponseHead";
    BackForwardCacheNotRestoredReason2["Unknown"] = "Unknown";
    BackForwardCacheNotRestoredReason2["ActivationNavigationsDisallowedForBug1234857"] = "ActivationNavigationsDisallowedForBug1234857";
    BackForwardCacheNotRestoredReason2["ErrorDocument"] = "ErrorDocument";
    BackForwardCacheNotRestoredReason2["FencedFramesEmbedder"] = "FencedFramesEmbedder";
    BackForwardCacheNotRestoredReason2["CookieDisabled"] = "CookieDisabled";
    BackForwardCacheNotRestoredReason2["HTTPAuthRequired"] = "HTTPAuthRequired";
    BackForwardCacheNotRestoredReason2["CookieFlushed"] = "CookieFlushed";
    BackForwardCacheNotRestoredReason2["BroadcastChannelOnMessage"] = "BroadcastChannelOnMessage";
    BackForwardCacheNotRestoredReason2["WebViewSettingsChanged"] = "WebViewSettingsChanged";
    BackForwardCacheNotRestoredReason2["WebViewJavaScriptObjectChanged"] = "WebViewJavaScriptObjectChanged";
    BackForwardCacheNotRestoredReason2["WebViewMessageListenerInjected"] = "WebViewMessageListenerInjected";
    BackForwardCacheNotRestoredReason2["WebViewSafeBrowsingAllowlistChanged"] = "WebViewSafeBrowsingAllowlistChanged";
    BackForwardCacheNotRestoredReason2["WebViewDocumentStartJavascriptChanged"] = "WebViewDocumentStartJavascriptChanged";
    BackForwardCacheNotRestoredReason2["WebSocket"] = "WebSocket";
    BackForwardCacheNotRestoredReason2["WebTransport"] = "WebTransport";
    BackForwardCacheNotRestoredReason2["WebRTC"] = "WebRTC";
    BackForwardCacheNotRestoredReason2["MainResourceHasCacheControlNoStore"] = "MainResourceHasCacheControlNoStore";
    BackForwardCacheNotRestoredReason2["MainResourceHasCacheControlNoCache"] = "MainResourceHasCacheControlNoCache";
    BackForwardCacheNotRestoredReason2["SubresourceHasCacheControlNoStore"] = "SubresourceHasCacheControlNoStore";
    BackForwardCacheNotRestoredReason2["SubresourceHasCacheControlNoCache"] = "SubresourceHasCacheControlNoCache";
    BackForwardCacheNotRestoredReason2["ContainsPlugins"] = "ContainsPlugins";
    BackForwardCacheNotRestoredReason2["DocumentLoaded"] = "DocumentLoaded";
    BackForwardCacheNotRestoredReason2["OutstandingNetworkRequestOthers"] = "OutstandingNetworkRequestOthers";
    BackForwardCacheNotRestoredReason2["RequestedMIDIPermission"] = "RequestedMIDIPermission";
    BackForwardCacheNotRestoredReason2["RequestedAudioCapturePermission"] = "RequestedAudioCapturePermission";
    BackForwardCacheNotRestoredReason2["RequestedVideoCapturePermission"] = "RequestedVideoCapturePermission";
    BackForwardCacheNotRestoredReason2["RequestedBackForwardCacheBlockedSensors"] = "RequestedBackForwardCacheBlockedSensors";
    BackForwardCacheNotRestoredReason2["RequestedBackgroundWorkPermission"] = "RequestedBackgroundWorkPermission";
    BackForwardCacheNotRestoredReason2["BroadcastChannel"] = "BroadcastChannel";
    BackForwardCacheNotRestoredReason2["WebXR"] = "WebXR";
    BackForwardCacheNotRestoredReason2["SharedWorker"] = "SharedWorker";
    BackForwardCacheNotRestoredReason2["SharedWorkerMessage"] = "SharedWorkerMessage";
    BackForwardCacheNotRestoredReason2["SharedWorkerWithNoActiveClient"] = "SharedWorkerWithNoActiveClient";
    BackForwardCacheNotRestoredReason2["WebLocks"] = "WebLocks";
    BackForwardCacheNotRestoredReason2["WebLocksContention"] = "WebLocksContention";
    BackForwardCacheNotRestoredReason2["WebHID"] = "WebHID";
    BackForwardCacheNotRestoredReason2["WebBluetooth"] = "WebBluetooth";
    BackForwardCacheNotRestoredReason2["WebShare"] = "WebShare";
    BackForwardCacheNotRestoredReason2["RequestedStorageAccessGrant"] = "RequestedStorageAccessGrant";
    BackForwardCacheNotRestoredReason2["WebNfc"] = "WebNfc";
    BackForwardCacheNotRestoredReason2["OutstandingNetworkRequestFetch"] = "OutstandingNetworkRequestFetch";
    BackForwardCacheNotRestoredReason2["OutstandingNetworkRequestXHR"] = "OutstandingNetworkRequestXHR";
    BackForwardCacheNotRestoredReason2["AppBanner"] = "AppBanner";
    BackForwardCacheNotRestoredReason2["Printing"] = "Printing";
    BackForwardCacheNotRestoredReason2["WebDatabase"] = "WebDatabase";
    BackForwardCacheNotRestoredReason2["PictureInPicture"] = "PictureInPicture";
    BackForwardCacheNotRestoredReason2["SpeechRecognizer"] = "SpeechRecognizer";
    BackForwardCacheNotRestoredReason2["IdleManager"] = "IdleManager";
    BackForwardCacheNotRestoredReason2["PaymentManager"] = "PaymentManager";
    BackForwardCacheNotRestoredReason2["SpeechSynthesis"] = "SpeechSynthesis";
    BackForwardCacheNotRestoredReason2["KeyboardLock"] = "KeyboardLock";
    BackForwardCacheNotRestoredReason2["WebOTPService"] = "WebOTPService";
    BackForwardCacheNotRestoredReason2["OutstandingNetworkRequestDirectSocket"] = "OutstandingNetworkRequestDirectSocket";
    BackForwardCacheNotRestoredReason2["InjectedJavascript"] = "InjectedJavascript";
    BackForwardCacheNotRestoredReason2["InjectedStyleSheet"] = "InjectedStyleSheet";
    BackForwardCacheNotRestoredReason2["KeepaliveRequest"] = "KeepaliveRequest";
    BackForwardCacheNotRestoredReason2["IndexedDBEvent"] = "IndexedDBEvent";
    BackForwardCacheNotRestoredReason2["Dummy"] = "Dummy";
    BackForwardCacheNotRestoredReason2["JsNetworkRequestReceivedCacheControlNoStoreResource"] = "JsNetworkRequestReceivedCacheControlNoStoreResource";
    BackForwardCacheNotRestoredReason2["WebRTCUsedWithCCNS"] = "WebRTCUsedWithCCNS";
    BackForwardCacheNotRestoredReason2["WebTransportUsedWithCCNS"] = "WebTransportUsedWithCCNS";
    BackForwardCacheNotRestoredReason2["WebSocketUsedWithCCNS"] = "WebSocketUsedWithCCNS";
    BackForwardCacheNotRestoredReason2["SmartCard"] = "SmartCard";
    BackForwardCacheNotRestoredReason2["LiveMediaStreamTrack"] = "LiveMediaStreamTrack";
    BackForwardCacheNotRestoredReason2["UnloadHandler"] = "UnloadHandler";
    BackForwardCacheNotRestoredReason2["ParserAborted"] = "ParserAborted";
    BackForwardCacheNotRestoredReason2["ContentSecurityHandler"] = "ContentSecurityHandler";
    BackForwardCacheNotRestoredReason2["ContentWebAuthenticationAPI"] = "ContentWebAuthenticationAPI";
    BackForwardCacheNotRestoredReason2["ContentFileChooser"] = "ContentFileChooser";
    BackForwardCacheNotRestoredReason2["ContentSerial"] = "ContentSerial";
    BackForwardCacheNotRestoredReason2["ContentFileSystemAccess"] = "ContentFileSystemAccess";
    BackForwardCacheNotRestoredReason2["ContentMediaDevicesDispatcherHost"] = "ContentMediaDevicesDispatcherHost";
    BackForwardCacheNotRestoredReason2["ContentWebBluetooth"] = "ContentWebBluetooth";
    BackForwardCacheNotRestoredReason2["ContentWebUSB"] = "ContentWebUSB";
    BackForwardCacheNotRestoredReason2["ContentMediaSessionService"] = "ContentMediaSessionService";
    BackForwardCacheNotRestoredReason2["ContentScreenReader"] = "ContentScreenReader";
    BackForwardCacheNotRestoredReason2["ContentDiscarded"] = "ContentDiscarded";
    BackForwardCacheNotRestoredReason2["EmbedderPopupBlockerTabHelper"] = "EmbedderPopupBlockerTabHelper";
    BackForwardCacheNotRestoredReason2["EmbedderSafeBrowsingTriggeredPopupBlocker"] = "EmbedderSafeBrowsingTriggeredPopupBlocker";
    BackForwardCacheNotRestoredReason2["EmbedderSafeBrowsingThreatDetails"] = "EmbedderSafeBrowsingThreatDetails";
    BackForwardCacheNotRestoredReason2["EmbedderAppBannerManager"] = "EmbedderAppBannerManager";
    BackForwardCacheNotRestoredReason2["EmbedderDomDistillerViewerSource"] = "EmbedderDomDistillerViewerSource";
    BackForwardCacheNotRestoredReason2["EmbedderDomDistillerSelfDeletingRequestDelegate"] = "EmbedderDomDistillerSelfDeletingRequestDelegate";
    BackForwardCacheNotRestoredReason2["EmbedderOomInterventionTabHelper"] = "EmbedderOomInterventionTabHelper";
    BackForwardCacheNotRestoredReason2["EmbedderOfflinePage"] = "EmbedderOfflinePage";
    BackForwardCacheNotRestoredReason2["EmbedderChromePasswordManagerClientBindCredentialManager"] = "EmbedderChromePasswordManagerClientBindCredentialManager";
    BackForwardCacheNotRestoredReason2["EmbedderPermissionRequestManager"] = "EmbedderPermissionRequestManager";
    BackForwardCacheNotRestoredReason2["EmbedderModalDialog"] = "EmbedderModalDialog";
    BackForwardCacheNotRestoredReason2["EmbedderExtensions"] = "EmbedderExtensions";
    BackForwardCacheNotRestoredReason2["EmbedderExtensionMessaging"] = "EmbedderExtensionMessaging";
    BackForwardCacheNotRestoredReason2["EmbedderExtensionMessagingForOpenPort"] = "EmbedderExtensionMessagingForOpenPort";
    BackForwardCacheNotRestoredReason2["EmbedderExtensionSentMessageToCachedFrame"] = "EmbedderExtensionSentMessageToCachedFrame";
    BackForwardCacheNotRestoredReason2["EmbedderExtensionFrame"] = "EmbedderExtensionFrame";
    BackForwardCacheNotRestoredReason2["EmbedderPrivilegedWebContents"] = "EmbedderPrivilegedWebContents";
    BackForwardCacheNotRestoredReason2["RequestedByWebViewClient"] = "RequestedByWebViewClient";
    BackForwardCacheNotRestoredReason2["PostMessageByWebViewClient"] = "PostMessageByWebViewClient";
    BackForwardCacheNotRestoredReason2["CacheControlNoStoreDeviceBoundSessionTerminated"] = "CacheControlNoStoreDeviceBoundSessionTerminated";
    BackForwardCacheNotRestoredReason2["CacheLimitPrunedOnModerateMemoryPressure"] = "CacheLimitPrunedOnModerateMemoryPressure";
    BackForwardCacheNotRestoredReason2["CacheLimitPrunedOnCriticalMemoryPressure"] = "CacheLimitPrunedOnCriticalMemoryPressure";
  })(BackForwardCacheNotRestoredReason = Page2.BackForwardCacheNotRestoredReason || (Page2.BackForwardCacheNotRestoredReason = {}));
  let BackForwardCacheNotRestoredReasonType;
  ((BackForwardCacheNotRestoredReasonType2) => {
    BackForwardCacheNotRestoredReasonType2["SupportPending"] = "SupportPending";
    BackForwardCacheNotRestoredReasonType2["PageSupportNeeded"] = "PageSupportNeeded";
    BackForwardCacheNotRestoredReasonType2["Circumstantial"] = "Circumstantial";
  })(BackForwardCacheNotRestoredReasonType = Page2.BackForwardCacheNotRestoredReasonType || (Page2.BackForwardCacheNotRestoredReasonType = {}));
  let CaptureScreenshotRequestFormat;
  ((CaptureScreenshotRequestFormat2) => {
    CaptureScreenshotRequestFormat2["Jpeg"] = "jpeg";
    CaptureScreenshotRequestFormat2["Png"] = "png";
    CaptureScreenshotRequestFormat2["Webp"] = "webp";
  })(CaptureScreenshotRequestFormat = Page2.CaptureScreenshotRequestFormat || (Page2.CaptureScreenshotRequestFormat = {}));
  let CaptureSnapshotRequestFormat;
  ((CaptureSnapshotRequestFormat2) => {
    CaptureSnapshotRequestFormat2["MHTML"] = "mhtml";
  })(CaptureSnapshotRequestFormat = Page2.CaptureSnapshotRequestFormat || (Page2.CaptureSnapshotRequestFormat = {}));
  let PrintToPDFRequestTransferMode;
  ((PrintToPDFRequestTransferMode2) => {
    PrintToPDFRequestTransferMode2["ReturnAsBase64"] = "ReturnAsBase64";
    PrintToPDFRequestTransferMode2["ReturnAsStream"] = "ReturnAsStream";
  })(PrintToPDFRequestTransferMode = Page2.PrintToPDFRequestTransferMode || (Page2.PrintToPDFRequestTransferMode = {}));
  let SetDownloadBehaviorRequestBehavior;
  ((SetDownloadBehaviorRequestBehavior2) => {
    SetDownloadBehaviorRequestBehavior2["Deny"] = "deny";
    SetDownloadBehaviorRequestBehavior2["Allow"] = "allow";
    SetDownloadBehaviorRequestBehavior2["Default"] = "default";
  })(SetDownloadBehaviorRequestBehavior = Page2.SetDownloadBehaviorRequestBehavior || (Page2.SetDownloadBehaviorRequestBehavior = {}));
  let SetTouchEmulationEnabledRequestConfiguration;
  ((SetTouchEmulationEnabledRequestConfiguration2) => {
    SetTouchEmulationEnabledRequestConfiguration2["Mobile"] = "mobile";
    SetTouchEmulationEnabledRequestConfiguration2["Desktop"] = "desktop";
  })(SetTouchEmulationEnabledRequestConfiguration = Page2.SetTouchEmulationEnabledRequestConfiguration || (Page2.SetTouchEmulationEnabledRequestConfiguration = {}));
  let StartScreencastRequestFormat;
  ((StartScreencastRequestFormat2) => {
    StartScreencastRequestFormat2["Jpeg"] = "jpeg";
    StartScreencastRequestFormat2["Png"] = "png";
  })(StartScreencastRequestFormat = Page2.StartScreencastRequestFormat || (Page2.StartScreencastRequestFormat = {}));
  let StartScreenRecordingRequestCaptureArea;
  ((StartScreenRecordingRequestCaptureArea2) => {
    StartScreenRecordingRequestCaptureArea2["Target"] = "target";
    StartScreenRecordingRequestCaptureArea2["BrowserWindow"] = "browserWindow";
  })(StartScreenRecordingRequestCaptureArea = Page2.StartScreenRecordingRequestCaptureArea || (Page2.StartScreenRecordingRequestCaptureArea = {}));
  let SetWebLifecycleStateRequestState;
  ((SetWebLifecycleStateRequestState2) => {
    SetWebLifecycleStateRequestState2["Frozen"] = "frozen";
    SetWebLifecycleStateRequestState2["Active"] = "active";
  })(SetWebLifecycleStateRequestState = Page2.SetWebLifecycleStateRequestState || (Page2.SetWebLifecycleStateRequestState = {}));
  let SetSPCTransactionModeRequestMode;
  ((SetSPCTransactionModeRequestMode2) => {
    SetSPCTransactionModeRequestMode2["None"] = "none";
    SetSPCTransactionModeRequestMode2["AutoAccept"] = "autoAccept";
    SetSPCTransactionModeRequestMode2["AutoChooseToAuthAnotherWay"] = "autoChooseToAuthAnotherWay";
    SetSPCTransactionModeRequestMode2["AutoReject"] = "autoReject";
    SetSPCTransactionModeRequestMode2["AutoOptOut"] = "autoOptOut";
  })(SetSPCTransactionModeRequestMode = Page2.SetSPCTransactionModeRequestMode || (Page2.SetSPCTransactionModeRequestMode = {}));
  let SetRPHRegistrationModeRequestMode;
  ((SetRPHRegistrationModeRequestMode2) => {
    SetRPHRegistrationModeRequestMode2["None"] = "none";
    SetRPHRegistrationModeRequestMode2["AutoAccept"] = "autoAccept";
    SetRPHRegistrationModeRequestMode2["AutoReject"] = "autoReject";
  })(SetRPHRegistrationModeRequestMode = Page2.SetRPHRegistrationModeRequestMode || (Page2.SetRPHRegistrationModeRequestMode = {}));
  let SetInterceptFileChooserDialogRequestMode;
  ((SetInterceptFileChooserDialogRequestMode2) => {
    SetInterceptFileChooserDialogRequestMode2["Handle"] = "handle";
    SetInterceptFileChooserDialogRequestMode2["Cancel"] = "cancel";
  })(SetInterceptFileChooserDialogRequestMode = Page2.SetInterceptFileChooserDialogRequestMode || (Page2.SetInterceptFileChooserDialogRequestMode = {}));
  let HandleFileChooserRequestAction;
  ((HandleFileChooserRequestAction2) => {
    HandleFileChooserRequestAction2["Accept"] = "accept";
    HandleFileChooserRequestAction2["Cancel"] = "cancel";
  })(HandleFileChooserRequestAction = Page2.HandleFileChooserRequestAction || (Page2.HandleFileChooserRequestAction = {}));
  let FileChooserOpenedEventMode;
  ((FileChooserOpenedEventMode2) => {
    FileChooserOpenedEventMode2["SelectSingle"] = "selectSingle";
    FileChooserOpenedEventMode2["SelectMultiple"] = "selectMultiple";
  })(FileChooserOpenedEventMode = Page2.FileChooserOpenedEventMode || (Page2.FileChooserOpenedEventMode = {}));
  let FileChooserOpenedEventType;
  ((FileChooserOpenedEventType2) => {
    FileChooserOpenedEventType2["OpenFile"] = "openFile";
    FileChooserOpenedEventType2["SaveFile"] = "saveFile";
    FileChooserOpenedEventType2["Directory"] = "directory";
  })(FileChooserOpenedEventType = Page2.FileChooserOpenedEventType || (Page2.FileChooserOpenedEventType = {}));
  let FrameDetachedEventReason;
  ((FrameDetachedEventReason2) => {
    FrameDetachedEventReason2["Remove"] = "remove";
    FrameDetachedEventReason2["Swap"] = "swap";
  })(FrameDetachedEventReason = Page2.FrameDetachedEventReason || (Page2.FrameDetachedEventReason = {}));
  let FrameStartedNavigatingEventNavigationType;
  ((FrameStartedNavigatingEventNavigationType2) => {
    FrameStartedNavigatingEventNavigationType2["Reload"] = "reload";
    FrameStartedNavigatingEventNavigationType2["ReloadBypassingCache"] = "reloadBypassingCache";
    FrameStartedNavigatingEventNavigationType2["Restore"] = "restore";
    FrameStartedNavigatingEventNavigationType2["RestoreWithPost"] = "restoreWithPost";
    FrameStartedNavigatingEventNavigationType2["HistorySameDocument"] = "historySameDocument";
    FrameStartedNavigatingEventNavigationType2["HistoryDifferentDocument"] = "historyDifferentDocument";
    FrameStartedNavigatingEventNavigationType2["SameDocument"] = "sameDocument";
    FrameStartedNavigatingEventNavigationType2["DifferentDocument"] = "differentDocument";
  })(FrameStartedNavigatingEventNavigationType = Page2.FrameStartedNavigatingEventNavigationType || (Page2.FrameStartedNavigatingEventNavigationType = {}));
  let DownloadProgressEventState;
  ((DownloadProgressEventState2) => {
    DownloadProgressEventState2["InProgress"] = "inProgress";
    DownloadProgressEventState2["Completed"] = "completed";
    DownloadProgressEventState2["Canceled"] = "canceled";
  })(DownloadProgressEventState = Page2.DownloadProgressEventState || (Page2.DownloadProgressEventState = {}));
  let NavigatedWithinDocumentEventNavigationType;
  ((NavigatedWithinDocumentEventNavigationType2) => {
    NavigatedWithinDocumentEventNavigationType2["Fragment"] = "fragment";
    NavigatedWithinDocumentEventNavigationType2["HistoryAPI"] = "historyApi";
    NavigatedWithinDocumentEventNavigationType2["Other"] = "other";
  })(NavigatedWithinDocumentEventNavigationType = Page2.NavigatedWithinDocumentEventNavigationType || (Page2.NavigatedWithinDocumentEventNavigationType = {}));
})(Page || (Page = {}));
var Performance2;
((Performance3) => {
  let EnableRequestTimeDomain;
  ((EnableRequestTimeDomain2) => {
    EnableRequestTimeDomain2["TimeTicks"] = "timeTicks";
    EnableRequestTimeDomain2["ThreadTicks"] = "threadTicks";
  })(EnableRequestTimeDomain = Performance3.EnableRequestTimeDomain || (Performance3.EnableRequestTimeDomain = {}));
  let SetTimeDomainRequestTimeDomain;
  ((SetTimeDomainRequestTimeDomain2) => {
    SetTimeDomainRequestTimeDomain2["TimeTicks"] = "timeTicks";
    SetTimeDomainRequestTimeDomain2["ThreadTicks"] = "threadTicks";
  })(SetTimeDomainRequestTimeDomain = Performance3.SetTimeDomainRequestTimeDomain || (Performance3.SetTimeDomainRequestTimeDomain = {}));
})(Performance2 || (Performance2 = {}));
var Preload;
((Preload2) => {
  let RuleSetErrorType;
  ((RuleSetErrorType2) => {
    RuleSetErrorType2["SourceIsNotJsonObject"] = "SourceIsNotJsonObject";
    RuleSetErrorType2["InvalidRulesSkipped"] = "InvalidRulesSkipped";
    RuleSetErrorType2["InvalidRulesetLevelTag"] = "InvalidRulesetLevelTag";
  })(RuleSetErrorType = Preload2.RuleSetErrorType || (Preload2.RuleSetErrorType = {}));
  let SpeculationAction;
  ((SpeculationAction2) => {
    SpeculationAction2["Prefetch"] = "Prefetch";
    SpeculationAction2["Prerender"] = "Prerender";
    SpeculationAction2["PrerenderUntilScript"] = "PrerenderUntilScript";
  })(SpeculationAction = Preload2.SpeculationAction || (Preload2.SpeculationAction = {}));
  let SpeculationTargetHint;
  ((SpeculationTargetHint2) => {
    SpeculationTargetHint2["Blank"] = "Blank";
    SpeculationTargetHint2["Self"] = "Self";
  })(SpeculationTargetHint = Preload2.SpeculationTargetHint || (Preload2.SpeculationTargetHint = {}));
  let PrerenderFinalStatus;
  ((PrerenderFinalStatus2) => {
    PrerenderFinalStatus2["Activated"] = "Activated";
    PrerenderFinalStatus2["Destroyed"] = "Destroyed";
    PrerenderFinalStatus2["LowEndDevice"] = "LowEndDevice";
    PrerenderFinalStatus2["InvalidSchemeRedirect"] = "InvalidSchemeRedirect";
    PrerenderFinalStatus2["InvalidSchemeNavigation"] = "InvalidSchemeNavigation";
    PrerenderFinalStatus2["NavigationRequestBlockedByCsp"] = "NavigationRequestBlockedByCsp";
    PrerenderFinalStatus2["MojoBinderPolicy"] = "MojoBinderPolicy";
    PrerenderFinalStatus2["RendererProcessCrashed"] = "RendererProcessCrashed";
    PrerenderFinalStatus2["RendererProcessKilled"] = "RendererProcessKilled";
    PrerenderFinalStatus2["Download"] = "Download";
    PrerenderFinalStatus2["TriggerDestroyed"] = "TriggerDestroyed";
    PrerenderFinalStatus2["NavigationNotCommitted"] = "NavigationNotCommitted";
    PrerenderFinalStatus2["NavigationBadHttpStatus"] = "NavigationBadHttpStatus";
    PrerenderFinalStatus2["ClientCertRequested"] = "ClientCertRequested";
    PrerenderFinalStatus2["NavigationRequestNetworkError"] = "NavigationRequestNetworkError";
    PrerenderFinalStatus2["CancelAllHostsForTesting"] = "CancelAllHostsForTesting";
    PrerenderFinalStatus2["DidFailLoad"] = "DidFailLoad";
    PrerenderFinalStatus2["Stop"] = "Stop";
    PrerenderFinalStatus2["SslCertificateError"] = "SslCertificateError";
    PrerenderFinalStatus2["LoginAuthRequested"] = "LoginAuthRequested";
    PrerenderFinalStatus2["UaChangeRequiresReload"] = "UaChangeRequiresReload";
    PrerenderFinalStatus2["BlockedByClient"] = "BlockedByClient";
    PrerenderFinalStatus2["AudioOutputDeviceRequested"] = "AudioOutputDeviceRequested";
    PrerenderFinalStatus2["MixedContent"] = "MixedContent";
    PrerenderFinalStatus2["TriggerBackgrounded"] = "TriggerBackgrounded";
    PrerenderFinalStatus2["MemoryLimitExceeded"] = "MemoryLimitExceeded";
    PrerenderFinalStatus2["DataSaverEnabled"] = "DataSaverEnabled";
    PrerenderFinalStatus2["TriggerUrlHasEffectiveUrl"] = "TriggerUrlHasEffectiveUrl";
    PrerenderFinalStatus2["ActivatedBeforeStarted"] = "ActivatedBeforeStarted";
    PrerenderFinalStatus2["InactivePageRestriction"] = "InactivePageRestriction";
    PrerenderFinalStatus2["StartFailed"] = "StartFailed";
    PrerenderFinalStatus2["TimeoutBackgrounded"] = "TimeoutBackgrounded";
    PrerenderFinalStatus2["CrossSiteRedirectInInitialNavigation"] = "CrossSiteRedirectInInitialNavigation";
    PrerenderFinalStatus2["CrossSiteNavigationInInitialNavigation"] = "CrossSiteNavigationInInitialNavigation";
    PrerenderFinalStatus2["SameSiteCrossOriginRedirectNotOptInInInitialNavigation"] = "SameSiteCrossOriginRedirectNotOptInInInitialNavigation";
    PrerenderFinalStatus2["SameSiteCrossOriginNavigationNotOptInInInitialNavigation"] = "SameSiteCrossOriginNavigationNotOptInInInitialNavigation";
    PrerenderFinalStatus2["ActivationNavigationParameterMismatch"] = "ActivationNavigationParameterMismatch";
    PrerenderFinalStatus2["ActivatedInBackground"] = "ActivatedInBackground";
    PrerenderFinalStatus2["EmbedderHostDisallowed"] = "EmbedderHostDisallowed";
    PrerenderFinalStatus2["ActivationNavigationDestroyedBeforeSuccess"] = "ActivationNavigationDestroyedBeforeSuccess";
    PrerenderFinalStatus2["TabClosedByUserGesture"] = "TabClosedByUserGesture";
    PrerenderFinalStatus2["TabClosedWithoutUserGesture"] = "TabClosedWithoutUserGesture";
    PrerenderFinalStatus2["PrimaryMainFrameRendererProcessCrashed"] = "PrimaryMainFrameRendererProcessCrashed";
    PrerenderFinalStatus2["PrimaryMainFrameRendererProcessKilled"] = "PrimaryMainFrameRendererProcessKilled";
    PrerenderFinalStatus2["ActivationFramePolicyNotCompatible"] = "ActivationFramePolicyNotCompatible";
    PrerenderFinalStatus2["PreloadingDisabled"] = "PreloadingDisabled";
    PrerenderFinalStatus2["BatterySaverEnabled"] = "BatterySaverEnabled";
    PrerenderFinalStatus2["ActivatedDuringMainFrameNavigation"] = "ActivatedDuringMainFrameNavigation";
    PrerenderFinalStatus2["PreloadingUnsupportedByWebContents"] = "PreloadingUnsupportedByWebContents";
    PrerenderFinalStatus2["CrossSiteRedirectInMainFrameNavigation"] = "CrossSiteRedirectInMainFrameNavigation";
    PrerenderFinalStatus2["CrossSiteNavigationInMainFrameNavigation"] = "CrossSiteNavigationInMainFrameNavigation";
    PrerenderFinalStatus2["SameSiteCrossOriginRedirectNotOptInInMainFrameNavigation"] = "SameSiteCrossOriginRedirectNotOptInInMainFrameNavigation";
    PrerenderFinalStatus2["SameSiteCrossOriginNavigationNotOptInInMainFrameNavigation"] = "SameSiteCrossOriginNavigationNotOptInInMainFrameNavigation";
    PrerenderFinalStatus2["MemoryPressureOnTrigger"] = "MemoryPressureOnTrigger";
    PrerenderFinalStatus2["MemoryPressureAfterTriggered"] = "MemoryPressureAfterTriggered";
    PrerenderFinalStatus2["PrerenderingDisabledByDevTools"] = "PrerenderingDisabledByDevTools";
    PrerenderFinalStatus2["SpeculationRuleRemoved"] = "SpeculationRuleRemoved";
    PrerenderFinalStatus2["ActivatedWithAuxiliaryBrowsingContexts"] = "ActivatedWithAuxiliaryBrowsingContexts";
    PrerenderFinalStatus2["MaxNumOfRunningEagerPrerendersExceeded"] = "MaxNumOfRunningEagerPrerendersExceeded";
    PrerenderFinalStatus2["MaxNumOfRunningNonEagerPrerendersExceeded"] = "MaxNumOfRunningNonEagerPrerendersExceeded";
    PrerenderFinalStatus2["MaxNumOfRunningEmbedderPrerendersExceeded"] = "MaxNumOfRunningEmbedderPrerendersExceeded";
    PrerenderFinalStatus2["PrerenderingUrlHasEffectiveUrl"] = "PrerenderingUrlHasEffectiveUrl";
    PrerenderFinalStatus2["RedirectedPrerenderingUrlHasEffectiveUrl"] = "RedirectedPrerenderingUrlHasEffectiveUrl";
    PrerenderFinalStatus2["ActivationUrlHasEffectiveUrl"] = "ActivationUrlHasEffectiveUrl";
    PrerenderFinalStatus2["JavaScriptInterfaceAdded"] = "JavaScriptInterfaceAdded";
    PrerenderFinalStatus2["JavaScriptInterfaceRemoved"] = "JavaScriptInterfaceRemoved";
    PrerenderFinalStatus2["AllPrerenderingCanceled"] = "AllPrerenderingCanceled";
    PrerenderFinalStatus2["WindowClosed"] = "WindowClosed";
    PrerenderFinalStatus2["SlowNetwork"] = "SlowNetwork";
    PrerenderFinalStatus2["OtherPrerenderedPageActivated"] = "OtherPrerenderedPageActivated";
    PrerenderFinalStatus2["V8OptimizerDisabled"] = "V8OptimizerDisabled";
    PrerenderFinalStatus2["PrerenderFailedDuringPrefetch"] = "PrerenderFailedDuringPrefetch";
    PrerenderFinalStatus2["BrowsingDataRemoved"] = "BrowsingDataRemoved";
    PrerenderFinalStatus2["PrerenderHostReused"] = "PrerenderHostReused";
    PrerenderFinalStatus2["FormSubmitWhenPrerendering"] = "FormSubmitWhenPrerendering";
    PrerenderFinalStatus2["CrossDocumentRestart"] = "CrossDocumentRestart";
    PrerenderFinalStatus2["PrefetchFailedCrossOriginSubframe"] = "PrefetchFailedCrossOriginSubframe";
    PrerenderFinalStatus2["UnexpectedMainFrameNavigation"] = "UnexpectedMainFrameNavigation";
    PrerenderFinalStatus2["AudioOutput"] = "AudioOutput";
  })(PrerenderFinalStatus = Preload2.PrerenderFinalStatus || (Preload2.PrerenderFinalStatus = {}));
  let PreloadingStatus;
  ((PreloadingStatus2) => {
    PreloadingStatus2["Pending"] = "Pending";
    PreloadingStatus2["Running"] = "Running";
    PreloadingStatus2["Ready"] = "Ready";
    PreloadingStatus2["Success"] = "Success";
    PreloadingStatus2["Failure"] = "Failure";
    PreloadingStatus2["NotSupported"] = "NotSupported";
  })(PreloadingStatus = Preload2.PreloadingStatus || (Preload2.PreloadingStatus = {}));
  let PrefetchStatus;
  ((PrefetchStatus2) => {
    PrefetchStatus2["PrefetchAllowed"] = "PrefetchAllowed";
    PrefetchStatus2["PrefetchFailedIneligibleRedirect"] = "PrefetchFailedIneligibleRedirect";
    PrefetchStatus2["PrefetchFailedInvalidRedirect"] = "PrefetchFailedInvalidRedirect";
    PrefetchStatus2["PrefetchFailedMIMENotSupported"] = "PrefetchFailedMIMENotSupported";
    PrefetchStatus2["PrefetchFailedNetError"] = "PrefetchFailedNetError";
    PrefetchStatus2["PrefetchFailedNon2XX"] = "PrefetchFailedNon2XX";
    PrefetchStatus2["PrefetchEvictedAfterBrowsingDataRemoved"] = "PrefetchEvictedAfterBrowsingDataRemoved";
    PrefetchStatus2["PrefetchEvictedAfterCandidateRemoved"] = "PrefetchEvictedAfterCandidateRemoved";
    PrefetchStatus2["PrefetchEvictedForNewerPrefetch"] = "PrefetchEvictedForNewerPrefetch";
    PrefetchStatus2["PrefetchHeldback"] = "PrefetchHeldback";
    PrefetchStatus2["PrefetchIneligibleRetryAfter"] = "PrefetchIneligibleRetryAfter";
    PrefetchStatus2["PrefetchIsPrivacyDecoy"] = "PrefetchIsPrivacyDecoy";
    PrefetchStatus2["PrefetchIsStale"] = "PrefetchIsStale";
    PrefetchStatus2["PrefetchNotEligibleBlockedByConnectionAllowlist"] = "PrefetchNotEligibleBlockedByConnectionAllowlist";
    PrefetchStatus2["PrefetchNotEligibleBrowserContextOffTheRecord"] = "PrefetchNotEligibleBrowserContextOffTheRecord";
    PrefetchStatus2["PrefetchNotEligibleCrossOrigin"] = "PrefetchNotEligibleCrossOrigin";
    PrefetchStatus2["PrefetchNotEligibleDataSaverEnabled"] = "PrefetchNotEligibleDataSaverEnabled";
    PrefetchStatus2["PrefetchNotEligibleExistingProxy"] = "PrefetchNotEligibleExistingProxy";
    PrefetchStatus2["PrefetchNotEligibleHostIsNonUnique"] = "PrefetchNotEligibleHostIsNonUnique";
    PrefetchStatus2["PrefetchNotEligibleNonDefaultStoragePartition"] = "PrefetchNotEligibleNonDefaultStoragePartition";
    PrefetchStatus2["PrefetchNotEligibleSameSiteCrossOriginPrefetchRequiredProxy"] = "PrefetchNotEligibleSameSiteCrossOriginPrefetchRequiredProxy";
    PrefetchStatus2["PrefetchNotEligibleSchemeIsNotHttps"] = "PrefetchNotEligibleSchemeIsNotHttps";
    PrefetchStatus2["PrefetchNotEligibleUserHasCookies"] = "PrefetchNotEligibleUserHasCookies";
    PrefetchStatus2["PrefetchNotEligibleUserHasServiceWorker"] = "PrefetchNotEligibleUserHasServiceWorker";
    PrefetchStatus2["PrefetchNotEligibleUserHasServiceWorkerNoFetchHandler"] = "PrefetchNotEligibleUserHasServiceWorkerNoFetchHandler";
    PrefetchStatus2["PrefetchNotEligibleRedirectFromServiceWorker"] = "PrefetchNotEligibleRedirectFromServiceWorker";
    PrefetchStatus2["PrefetchNotEligibleRedirectToServiceWorker"] = "PrefetchNotEligibleRedirectToServiceWorker";
    PrefetchStatus2["PrefetchNotEligibleBatterySaverEnabled"] = "PrefetchNotEligibleBatterySaverEnabled";
    PrefetchStatus2["PrefetchNotEligiblePreloadingDisabled"] = "PrefetchNotEligiblePreloadingDisabled";
    PrefetchStatus2["PrefetchNotFinishedInTime"] = "PrefetchNotFinishedInTime";
    PrefetchStatus2["PrefetchNotStarted"] = "PrefetchNotStarted";
    PrefetchStatus2["PrefetchNotUsedCookiesChanged"] = "PrefetchNotUsedCookiesChanged";
    PrefetchStatus2["PrefetchProxyNotAvailable"] = "PrefetchProxyNotAvailable";
    PrefetchStatus2["PrefetchResponseUsed"] = "PrefetchResponseUsed";
    PrefetchStatus2["PrefetchSuccessfulButNotUsed"] = "PrefetchSuccessfulButNotUsed";
    PrefetchStatus2["PrefetchNotUsedProbeFailed"] = "PrefetchNotUsedProbeFailed";
    PrefetchStatus2["PrefetchCancelledOnUserNavigation"] = "PrefetchCancelledOnUserNavigation";
  })(PrefetchStatus = Preload2.PrefetchStatus || (Preload2.PrefetchStatus = {}));
})(Preload || (Preload = {}));
var Security;
((Security2) => {
  let MixedContentType;
  ((MixedContentType2) => {
    MixedContentType2["Blockable"] = "blockable";
    MixedContentType2["OptionallyBlockable"] = "optionally-blockable";
    MixedContentType2["None"] = "none";
  })(MixedContentType = Security2.MixedContentType || (Security2.MixedContentType = {}));
  let SecurityState;
  ((SecurityState2) => {
    SecurityState2["Unknown"] = "unknown";
    SecurityState2["Neutral"] = "neutral";
    SecurityState2["Insecure"] = "insecure";
    SecurityState2["Secure"] = "secure";
    SecurityState2["Info"] = "info";
    SecurityState2["InsecureBroken"] = "insecure-broken";
  })(SecurityState = Security2.SecurityState || (Security2.SecurityState = {}));
  let SafetyTipStatus;
  ((SafetyTipStatus2) => {
    SafetyTipStatus2["BadReputation"] = "badReputation";
    SafetyTipStatus2["Lookalike"] = "lookalike";
  })(SafetyTipStatus = Security2.SafetyTipStatus || (Security2.SafetyTipStatus = {}));
  let CertificateErrorAction;
  ((CertificateErrorAction2) => {
    CertificateErrorAction2["Continue"] = "continue";
    CertificateErrorAction2["Cancel"] = "cancel";
  })(CertificateErrorAction = Security2.CertificateErrorAction || (Security2.CertificateErrorAction = {}));
})(Security || (Security = {}));
var ServiceWorker;
((ServiceWorker2) => {
  let ServiceWorkerVersionRunningStatus;
  ((ServiceWorkerVersionRunningStatus2) => {
    ServiceWorkerVersionRunningStatus2["Stopped"] = "stopped";
    ServiceWorkerVersionRunningStatus2["Starting"] = "starting";
    ServiceWorkerVersionRunningStatus2["Running"] = "running";
    ServiceWorkerVersionRunningStatus2["Stopping"] = "stopping";
  })(ServiceWorkerVersionRunningStatus = ServiceWorker2.ServiceWorkerVersionRunningStatus || (ServiceWorker2.ServiceWorkerVersionRunningStatus = {}));
  let ServiceWorkerVersionStatus;
  ((ServiceWorkerVersionStatus2) => {
    ServiceWorkerVersionStatus2["New"] = "new";
    ServiceWorkerVersionStatus2["Installing"] = "installing";
    ServiceWorkerVersionStatus2["Installed"] = "installed";
    ServiceWorkerVersionStatus2["Activating"] = "activating";
    ServiceWorkerVersionStatus2["Activated"] = "activated";
    ServiceWorkerVersionStatus2["Redundant"] = "redundant";
  })(ServiceWorkerVersionStatus = ServiceWorker2.ServiceWorkerVersionStatus || (ServiceWorker2.ServiceWorkerVersionStatus = {}));
  let ServiceWorkerRouterSourceType;
  ((ServiceWorkerRouterSourceType2) => {
    ServiceWorkerRouterSourceType2["Cache"] = "cache";
    ServiceWorkerRouterSourceType2["FetchEvent"] = "fetchEvent";
    ServiceWorkerRouterSourceType2["Network"] = "network";
    ServiceWorkerRouterSourceType2["RaceNetworkAndFetchHandler"] = "raceNetworkAndFetchHandler";
    ServiceWorkerRouterSourceType2["RaceNetworkAndCache"] = "raceNetworkAndCache";
    ServiceWorkerRouterSourceType2["SourceDict"] = "sourceDict";
  })(ServiceWorkerRouterSourceType = ServiceWorker2.ServiceWorkerRouterSourceType || (ServiceWorker2.ServiceWorkerRouterSourceType = {}));
})(ServiceWorker || (ServiceWorker = {}));
var SmartCardEmulation;
((SmartCardEmulation2) => {
  let ResultCode;
  ((ResultCode2) => {
    ResultCode2["Success"] = "success";
    ResultCode2["RemovedCard"] = "removed-card";
    ResultCode2["ResetCard"] = "reset-card";
    ResultCode2["UnpoweredCard"] = "unpowered-card";
    ResultCode2["UnresponsiveCard"] = "unresponsive-card";
    ResultCode2["UnsupportedCard"] = "unsupported-card";
    ResultCode2["ReaderUnavailable"] = "reader-unavailable";
    ResultCode2["SharingViolation"] = "sharing-violation";
    ResultCode2["NotTransacted"] = "not-transacted";
    ResultCode2["NoSmartcard"] = "no-smartcard";
    ResultCode2["ProtoMismatch"] = "proto-mismatch";
    ResultCode2["SystemCancelled"] = "system-cancelled";
    ResultCode2["NotReady"] = "not-ready";
    ResultCode2["Cancelled"] = "cancelled";
    ResultCode2["InsufficientBuffer"] = "insufficient-buffer";
    ResultCode2["InvalidHandle"] = "invalid-handle";
    ResultCode2["InvalidParameter"] = "invalid-parameter";
    ResultCode2["InvalidValue"] = "invalid-value";
    ResultCode2["NoMemory"] = "no-memory";
    ResultCode2["Timeout"] = "timeout";
    ResultCode2["UnknownReader"] = "unknown-reader";
    ResultCode2["UnsupportedFeature"] = "unsupported-feature";
    ResultCode2["NoReadersAvailable"] = "no-readers-available";
    ResultCode2["ServiceStopped"] = "service-stopped";
    ResultCode2["NoService"] = "no-service";
    ResultCode2["CommError"] = "comm-error";
    ResultCode2["InternalError"] = "internal-error";
    ResultCode2["ServerTooBusy"] = "server-too-busy";
    ResultCode2["Unexpected"] = "unexpected";
    ResultCode2["Shutdown"] = "shutdown";
    ResultCode2["UnknownCard"] = "unknown-card";
    ResultCode2["Unknown"] = "unknown";
  })(ResultCode = SmartCardEmulation2.ResultCode || (SmartCardEmulation2.ResultCode = {}));
  let ShareMode;
  ((ShareMode2) => {
    ShareMode2["Shared"] = "shared";
    ShareMode2["Exclusive"] = "exclusive";
    ShareMode2["Direct"] = "direct";
  })(ShareMode = SmartCardEmulation2.ShareMode || (SmartCardEmulation2.ShareMode = {}));
  let Disposition;
  ((Disposition2) => {
    Disposition2["LeaveCard"] = "leave-card";
    Disposition2["ResetCard"] = "reset-card";
    Disposition2["UnpowerCard"] = "unpower-card";
    Disposition2["EjectCard"] = "eject-card";
  })(Disposition = SmartCardEmulation2.Disposition || (SmartCardEmulation2.Disposition = {}));
  let ConnectionState;
  ((ConnectionState2) => {
    ConnectionState2["Absent"] = "absent";
    ConnectionState2["Present"] = "present";
    ConnectionState2["Swallowed"] = "swallowed";
    ConnectionState2["Powered"] = "powered";
    ConnectionState2["Negotiable"] = "negotiable";
    ConnectionState2["Specific"] = "specific";
  })(ConnectionState = SmartCardEmulation2.ConnectionState || (SmartCardEmulation2.ConnectionState = {}));
  let Protocol;
  ((Protocol2) => {
    Protocol2["T0"] = "t0";
    Protocol2["T1"] = "t1";
    Protocol2["Raw"] = "raw";
  })(Protocol = SmartCardEmulation2.Protocol || (SmartCardEmulation2.Protocol = {}));
})(SmartCardEmulation || (SmartCardEmulation = {}));
var Storage;
((Storage2) => {
  let StorageType;
  ((StorageType2) => {
    StorageType2["Cookies"] = "cookies";
    StorageType2["File_systems"] = "file_systems";
    StorageType2["Indexeddb"] = "indexeddb";
    StorageType2["Local_storage"] = "local_storage";
    StorageType2["Shader_cache"] = "shader_cache";
    StorageType2["Websql"] = "websql";
    StorageType2["Service_workers"] = "service_workers";
    StorageType2["Cache_storage"] = "cache_storage";
    StorageType2["Storage_buckets"] = "storage_buckets";
    StorageType2["All"] = "all";
    StorageType2["Other"] = "other";
  })(StorageType = Storage2.StorageType || (Storage2.StorageType = {}));
  let StorageBucketsDurability;
  ((StorageBucketsDurability2) => {
    StorageBucketsDurability2["Relaxed"] = "relaxed";
    StorageBucketsDurability2["Strict"] = "strict";
  })(StorageBucketsDurability = Storage2.StorageBucketsDurability || (Storage2.StorageBucketsDurability = {}));
})(Storage || (Storage = {}));
var SystemInfo;
((SystemInfo2) => {
  let SubsamplingFormat;
  ((SubsamplingFormat2) => {
    SubsamplingFormat2["Yuv420"] = "yuv420";
    SubsamplingFormat2["Yuv422"] = "yuv422";
    SubsamplingFormat2["Yuv444"] = "yuv444";
  })(SubsamplingFormat = SystemInfo2.SubsamplingFormat || (SystemInfo2.SubsamplingFormat = {}));
  let ImageType;
  ((ImageType2) => {
    ImageType2["Jpeg"] = "jpeg";
    ImageType2["Webp"] = "webp";
    ImageType2["Unknown"] = "unknown";
  })(ImageType = SystemInfo2.ImageType || (SystemInfo2.ImageType = {}));
})(SystemInfo || (SystemInfo = {}));
var Target;
((Target2) => {
  let WindowState;
  ((WindowState2) => {
    WindowState2["Normal"] = "normal";
    WindowState2["Minimized"] = "minimized";
    WindowState2["Maximized"] = "maximized";
    WindowState2["Fullscreen"] = "fullscreen";
  })(WindowState = Target2.WindowState || (Target2.WindowState = {}));
})(Target || (Target = {}));
var Tracing;
((Tracing2) => {
  let TraceConfigRecordMode;
  ((TraceConfigRecordMode2) => {
    TraceConfigRecordMode2["RecordUntilFull"] = "recordUntilFull";
    TraceConfigRecordMode2["RecordContinuously"] = "recordContinuously";
    TraceConfigRecordMode2["RecordAsMuchAsPossible"] = "recordAsMuchAsPossible";
    TraceConfigRecordMode2["EchoToConsole"] = "echoToConsole";
  })(TraceConfigRecordMode = Tracing2.TraceConfigRecordMode || (Tracing2.TraceConfigRecordMode = {}));
  let StreamFormat;
  ((StreamFormat2) => {
    StreamFormat2["Json"] = "json";
    StreamFormat2["Proto"] = "proto";
  })(StreamFormat = Tracing2.StreamFormat || (Tracing2.StreamFormat = {}));
  let StreamCompression;
  ((StreamCompression2) => {
    StreamCompression2["None"] = "none";
    StreamCompression2["Gzip"] = "gzip";
  })(StreamCompression = Tracing2.StreamCompression || (Tracing2.StreamCompression = {}));
  let MemoryDumpLevelOfDetail;
  ((MemoryDumpLevelOfDetail2) => {
    MemoryDumpLevelOfDetail2["Background"] = "background";
    MemoryDumpLevelOfDetail2["Light"] = "light";
    MemoryDumpLevelOfDetail2["Detailed"] = "detailed";
  })(MemoryDumpLevelOfDetail = Tracing2.MemoryDumpLevelOfDetail || (Tracing2.MemoryDumpLevelOfDetail = {}));
  let TracingBackend;
  ((TracingBackend2) => {
    TracingBackend2["Auto"] = "auto";
    TracingBackend2["Chrome"] = "chrome";
    TracingBackend2["System"] = "system";
  })(TracingBackend = Tracing2.TracingBackend || (Tracing2.TracingBackend = {}));
  let StartRequestTransferMode;
  ((StartRequestTransferMode2) => {
    StartRequestTransferMode2["ReportEvents"] = "ReportEvents";
    StartRequestTransferMode2["ReturnAsStream"] = "ReturnAsStream";
  })(StartRequestTransferMode = Tracing2.StartRequestTransferMode || (Tracing2.StartRequestTransferMode = {}));
})(Tracing || (Tracing = {}));
var WebAudio;
((WebAudio2) => {
  let ContextType;
  ((ContextType2) => {
    ContextType2["Realtime"] = "realtime";
    ContextType2["Offline"] = "offline";
  })(ContextType = WebAudio2.ContextType || (WebAudio2.ContextType = {}));
  let ContextState;
  ((ContextState2) => {
    ContextState2["Suspended"] = "suspended";
    ContextState2["Running"] = "running";
    ContextState2["Closed"] = "closed";
    ContextState2["Interrupted"] = "interrupted";
  })(ContextState = WebAudio2.ContextState || (WebAudio2.ContextState = {}));
  let ChannelCountMode;
  ((ChannelCountMode2) => {
    ChannelCountMode2["ClampedMax"] = "clamped-max";
    ChannelCountMode2["Explicit"] = "explicit";
    ChannelCountMode2["Max"] = "max";
  })(ChannelCountMode = WebAudio2.ChannelCountMode || (WebAudio2.ChannelCountMode = {}));
  let ChannelInterpretation;
  ((ChannelInterpretation2) => {
    ChannelInterpretation2["Discrete"] = "discrete";
    ChannelInterpretation2["Speakers"] = "speakers";
  })(ChannelInterpretation = WebAudio2.ChannelInterpretation || (WebAudio2.ChannelInterpretation = {}));
  let AutomationRate;
  ((AutomationRate2) => {
    AutomationRate2["ARate"] = "a-rate";
    AutomationRate2["KRate"] = "k-rate";
  })(AutomationRate = WebAudio2.AutomationRate || (WebAudio2.AutomationRate = {}));
})(WebAudio || (WebAudio = {}));
var WebAuthn;
((WebAuthn2) => {
  let AuthenticatorProtocol;
  ((AuthenticatorProtocol2) => {
    AuthenticatorProtocol2["U2f"] = "u2f";
    AuthenticatorProtocol2["Ctap2"] = "ctap2";
  })(AuthenticatorProtocol = WebAuthn2.AuthenticatorProtocol || (WebAuthn2.AuthenticatorProtocol = {}));
  let Ctap2Version;
  ((Ctap2Version2) => {
    Ctap2Version2["Ctap2_0"] = "ctap2_0";
    Ctap2Version2["Ctap2_1"] = "ctap2_1";
    Ctap2Version2["Ctap2_2"] = "ctap2_2";
  })(Ctap2Version = WebAuthn2.Ctap2Version || (WebAuthn2.Ctap2Version = {}));
  let AuthenticatorTransport;
  ((AuthenticatorTransport2) => {
    AuthenticatorTransport2["Usb"] = "usb";
    AuthenticatorTransport2["Nfc"] = "nfc";
    AuthenticatorTransport2["Ble"] = "ble";
    AuthenticatorTransport2["Cable"] = "cable";
    AuthenticatorTransport2["Hybrid"] = "hybrid";
    AuthenticatorTransport2["SmartCard"] = "smart-card";
    AuthenticatorTransport2["Internal"] = "internal";
  })(AuthenticatorTransport = WebAuthn2.AuthenticatorTransport || (WebAuthn2.AuthenticatorTransport = {}));
})(WebAuthn || (WebAuthn = {}));
var WebMCP;
((WebMCP2) => {
  let InvocationStatus;
  ((InvocationStatus2) => {
    InvocationStatus2["Completed"] = "Completed";
    InvocationStatus2["Canceled"] = "Canceled";
    InvocationStatus2["Error"] = "Error";
  })(InvocationStatus = WebMCP2.InvocationStatus || (WebMCP2.InvocationStatus = {}));
})(WebMCP || (WebMCP = {}));
var Debugger;
((Debugger2) => {
  let ScopeType;
  ((ScopeType2) => {
    ScopeType2["Global"] = "global";
    ScopeType2["Local"] = "local";
    ScopeType2["With"] = "with";
    ScopeType2["Closure"] = "closure";
    ScopeType2["Catch"] = "catch";
    ScopeType2["Block"] = "block";
    ScopeType2["Script"] = "script";
    ScopeType2["Eval"] = "eval";
    ScopeType2["Module"] = "module";
    ScopeType2["WasmExpressionStack"] = "wasm-expression-stack";
  })(ScopeType = Debugger2.ScopeType || (Debugger2.ScopeType = {}));
  let ScopeEmptyReason;
  ((ScopeEmptyReason2) => {
    ScopeEmptyReason2["NoVariables"] = "no-variables";
    ScopeEmptyReason2["AllUnavailable"] = "all-unavailable";
  })(ScopeEmptyReason = Debugger2.ScopeEmptyReason || (Debugger2.ScopeEmptyReason = {}));
  let BreakLocationType;
  ((BreakLocationType2) => {
    BreakLocationType2["DebuggerStatement"] = "debuggerStatement";
    BreakLocationType2["Call"] = "call";
    BreakLocationType2["Return"] = "return";
  })(BreakLocationType = Debugger2.BreakLocationType || (Debugger2.BreakLocationType = {}));
  let ScriptLanguage;
  ((ScriptLanguage2) => {
    ScriptLanguage2["JavaScript"] = "JavaScript";
    ScriptLanguage2["WebAssembly"] = "WebAssembly";
  })(ScriptLanguage = Debugger2.ScriptLanguage || (Debugger2.ScriptLanguage = {}));
  let DebugSymbolsType;
  ((DebugSymbolsType2) => {
    DebugSymbolsType2["SourceMap"] = "SourceMap";
    DebugSymbolsType2["EmbeddedDWARF"] = "EmbeddedDWARF";
    DebugSymbolsType2["ExternalDWARF"] = "ExternalDWARF";
  })(DebugSymbolsType = Debugger2.DebugSymbolsType || (Debugger2.DebugSymbolsType = {}));
  let ContinueToLocationRequestTargetCallFrames;
  ((ContinueToLocationRequestTargetCallFrames2) => {
    ContinueToLocationRequestTargetCallFrames2["Any"] = "any";
    ContinueToLocationRequestTargetCallFrames2["Current"] = "current";
  })(ContinueToLocationRequestTargetCallFrames = Debugger2.ContinueToLocationRequestTargetCallFrames || (Debugger2.ContinueToLocationRequestTargetCallFrames = {}));
  let RestartFrameRequestMode;
  ((RestartFrameRequestMode2) => {
    RestartFrameRequestMode2["StepInto"] = "StepInto";
  })(RestartFrameRequestMode = Debugger2.RestartFrameRequestMode || (Debugger2.RestartFrameRequestMode = {}));
  let SetInstrumentationBreakpointRequestInstrumentation;
  ((SetInstrumentationBreakpointRequestInstrumentation2) => {
    SetInstrumentationBreakpointRequestInstrumentation2["BeforeScriptExecution"] = "beforeScriptExecution";
    SetInstrumentationBreakpointRequestInstrumentation2["BeforeScriptWithSourceMapExecution"] = "beforeScriptWithSourceMapExecution";
  })(SetInstrumentationBreakpointRequestInstrumentation = Debugger2.SetInstrumentationBreakpointRequestInstrumentation || (Debugger2.SetInstrumentationBreakpointRequestInstrumentation = {}));
  let SetPauseOnExceptionsRequestState;
  ((SetPauseOnExceptionsRequestState2) => {
    SetPauseOnExceptionsRequestState2["None"] = "none";
    SetPauseOnExceptionsRequestState2["Caught"] = "caught";
    SetPauseOnExceptionsRequestState2["Uncaught"] = "uncaught";
    SetPauseOnExceptionsRequestState2["All"] = "all";
  })(SetPauseOnExceptionsRequestState = Debugger2.SetPauseOnExceptionsRequestState || (Debugger2.SetPauseOnExceptionsRequestState = {}));
  let SetScriptSourceResponseStatus;
  ((SetScriptSourceResponseStatus2) => {
    SetScriptSourceResponseStatus2["Ok"] = "Ok";
    SetScriptSourceResponseStatus2["CompileError"] = "CompileError";
    SetScriptSourceResponseStatus2["BlockedByActiveGenerator"] = "BlockedByActiveGenerator";
    SetScriptSourceResponseStatus2["BlockedByActiveFunction"] = "BlockedByActiveFunction";
    SetScriptSourceResponseStatus2["BlockedByTopLevelEsModuleChange"] = "BlockedByTopLevelEsModuleChange";
  })(SetScriptSourceResponseStatus = Debugger2.SetScriptSourceResponseStatus || (Debugger2.SetScriptSourceResponseStatus = {}));
  let PausedEventReason;
  ((PausedEventReason2) => {
    PausedEventReason2["Ambiguous"] = "ambiguous";
    PausedEventReason2["Assert"] = "assert";
    PausedEventReason2["CSPViolation"] = "CSPViolation";
    PausedEventReason2["DebugCommand"] = "debugCommand";
    PausedEventReason2["DOM"] = "DOM";
    PausedEventReason2["EventListener"] = "EventListener";
    PausedEventReason2["Exception"] = "exception";
    PausedEventReason2["Instrumentation"] = "instrumentation";
    PausedEventReason2["OOM"] = "OOM";
    PausedEventReason2["Other"] = "other";
    PausedEventReason2["PromiseRejection"] = "promiseRejection";
    PausedEventReason2["XHR"] = "XHR";
    PausedEventReason2["Step"] = "step";
  })(PausedEventReason = Debugger2.PausedEventReason || (Debugger2.PausedEventReason = {}));
})(Debugger || (Debugger = {}));
var Runtime;
((Runtime2) => {
  let SerializationOptionsSerialization;
  ((SerializationOptionsSerialization2) => {
    SerializationOptionsSerialization2["Deep"] = "deep";
    SerializationOptionsSerialization2["Json"] = "json";
    SerializationOptionsSerialization2["IdOnly"] = "idOnly";
  })(SerializationOptionsSerialization = Runtime2.SerializationOptionsSerialization || (Runtime2.SerializationOptionsSerialization = {}));
  let DeepSerializedValueType;
  ((DeepSerializedValueType2) => {
    DeepSerializedValueType2["Undefined"] = "undefined";
    DeepSerializedValueType2["Null"] = "null";
    DeepSerializedValueType2["String"] = "string";
    DeepSerializedValueType2["Number"] = "number";
    DeepSerializedValueType2["Boolean"] = "boolean";
    DeepSerializedValueType2["Bigint"] = "bigint";
    DeepSerializedValueType2["Regexp"] = "regexp";
    DeepSerializedValueType2["Date"] = "date";
    DeepSerializedValueType2["Symbol"] = "symbol";
    DeepSerializedValueType2["Array"] = "array";
    DeepSerializedValueType2["Object"] = "object";
    DeepSerializedValueType2["Function"] = "function";
    DeepSerializedValueType2["Map"] = "map";
    DeepSerializedValueType2["Set"] = "set";
    DeepSerializedValueType2["Weakmap"] = "weakmap";
    DeepSerializedValueType2["Weakset"] = "weakset";
    DeepSerializedValueType2["Error"] = "error";
    DeepSerializedValueType2["Proxy"] = "proxy";
    DeepSerializedValueType2["Promise"] = "promise";
    DeepSerializedValueType2["Typedarray"] = "typedarray";
    DeepSerializedValueType2["Arraybuffer"] = "arraybuffer";
    DeepSerializedValueType2["Node"] = "node";
    DeepSerializedValueType2["Window"] = "window";
    DeepSerializedValueType2["Generator"] = "generator";
  })(DeepSerializedValueType = Runtime2.DeepSerializedValueType || (Runtime2.DeepSerializedValueType = {}));
  let RemoteObjectType;
  ((RemoteObjectType2) => {
    RemoteObjectType2["Object"] = "object";
    RemoteObjectType2["Function"] = "function";
    RemoteObjectType2["Undefined"] = "undefined";
    RemoteObjectType2["String"] = "string";
    RemoteObjectType2["Number"] = "number";
    RemoteObjectType2["Boolean"] = "boolean";
    RemoteObjectType2["Symbol"] = "symbol";
    RemoteObjectType2["Bigint"] = "bigint";
  })(RemoteObjectType = Runtime2.RemoteObjectType || (Runtime2.RemoteObjectType = {}));
  let RemoteObjectSubtype;
  ((RemoteObjectSubtype2) => {
    RemoteObjectSubtype2["Array"] = "array";
    RemoteObjectSubtype2["Null"] = "null";
    RemoteObjectSubtype2["Node"] = "node";
    RemoteObjectSubtype2["Regexp"] = "regexp";
    RemoteObjectSubtype2["Date"] = "date";
    RemoteObjectSubtype2["Map"] = "map";
    RemoteObjectSubtype2["Set"] = "set";
    RemoteObjectSubtype2["Weakmap"] = "weakmap";
    RemoteObjectSubtype2["Weakset"] = "weakset";
    RemoteObjectSubtype2["Iterator"] = "iterator";
    RemoteObjectSubtype2["Generator"] = "generator";
    RemoteObjectSubtype2["Error"] = "error";
    RemoteObjectSubtype2["Proxy"] = "proxy";
    RemoteObjectSubtype2["Promise"] = "promise";
    RemoteObjectSubtype2["Typedarray"] = "typedarray";
    RemoteObjectSubtype2["Arraybuffer"] = "arraybuffer";
    RemoteObjectSubtype2["Dataview"] = "dataview";
    RemoteObjectSubtype2["Webassemblymemory"] = "webassemblymemory";
    RemoteObjectSubtype2["Wasmvalue"] = "wasmvalue";
    RemoteObjectSubtype2["Deferredmodule"] = "deferredmodule";
    RemoteObjectSubtype2["Trustedtype"] = "trustedtype";
  })(RemoteObjectSubtype = Runtime2.RemoteObjectSubtype || (Runtime2.RemoteObjectSubtype = {}));
  let ObjectPreviewType;
  ((ObjectPreviewType2) => {
    ObjectPreviewType2["Object"] = "object";
    ObjectPreviewType2["Function"] = "function";
    ObjectPreviewType2["Undefined"] = "undefined";
    ObjectPreviewType2["String"] = "string";
    ObjectPreviewType2["Number"] = "number";
    ObjectPreviewType2["Boolean"] = "boolean";
    ObjectPreviewType2["Symbol"] = "symbol";
    ObjectPreviewType2["Bigint"] = "bigint";
  })(ObjectPreviewType = Runtime2.ObjectPreviewType || (Runtime2.ObjectPreviewType = {}));
  let ObjectPreviewSubtype;
  ((ObjectPreviewSubtype2) => {
    ObjectPreviewSubtype2["Array"] = "array";
    ObjectPreviewSubtype2["Null"] = "null";
    ObjectPreviewSubtype2["Node"] = "node";
    ObjectPreviewSubtype2["Regexp"] = "regexp";
    ObjectPreviewSubtype2["Date"] = "date";
    ObjectPreviewSubtype2["Map"] = "map";
    ObjectPreviewSubtype2["Set"] = "set";
    ObjectPreviewSubtype2["Weakmap"] = "weakmap";
    ObjectPreviewSubtype2["Weakset"] = "weakset";
    ObjectPreviewSubtype2["Iterator"] = "iterator";
    ObjectPreviewSubtype2["Generator"] = "generator";
    ObjectPreviewSubtype2["Error"] = "error";
    ObjectPreviewSubtype2["Proxy"] = "proxy";
    ObjectPreviewSubtype2["Promise"] = "promise";
    ObjectPreviewSubtype2["Typedarray"] = "typedarray";
    ObjectPreviewSubtype2["Arraybuffer"] = "arraybuffer";
    ObjectPreviewSubtype2["Dataview"] = "dataview";
    ObjectPreviewSubtype2["Webassemblymemory"] = "webassemblymemory";
    ObjectPreviewSubtype2["Wasmvalue"] = "wasmvalue";
    ObjectPreviewSubtype2["Deferredmodule"] = "deferredmodule";
    ObjectPreviewSubtype2["Trustedtype"] = "trustedtype";
  })(ObjectPreviewSubtype = Runtime2.ObjectPreviewSubtype || (Runtime2.ObjectPreviewSubtype = {}));
  let PropertyPreviewType;
  ((PropertyPreviewType2) => {
    PropertyPreviewType2["Object"] = "object";
    PropertyPreviewType2["Function"] = "function";
    PropertyPreviewType2["Undefined"] = "undefined";
    PropertyPreviewType2["String"] = "string";
    PropertyPreviewType2["Number"] = "number";
    PropertyPreviewType2["Boolean"] = "boolean";
    PropertyPreviewType2["Symbol"] = "symbol";
    PropertyPreviewType2["Accessor"] = "accessor";
    PropertyPreviewType2["Bigint"] = "bigint";
  })(PropertyPreviewType = Runtime2.PropertyPreviewType || (Runtime2.PropertyPreviewType = {}));
  let PropertyPreviewSubtype;
  ((PropertyPreviewSubtype2) => {
    PropertyPreviewSubtype2["Array"] = "array";
    PropertyPreviewSubtype2["Null"] = "null";
    PropertyPreviewSubtype2["Node"] = "node";
    PropertyPreviewSubtype2["Regexp"] = "regexp";
    PropertyPreviewSubtype2["Date"] = "date";
    PropertyPreviewSubtype2["Map"] = "map";
    PropertyPreviewSubtype2["Set"] = "set";
    PropertyPreviewSubtype2["Weakmap"] = "weakmap";
    PropertyPreviewSubtype2["Weakset"] = "weakset";
    PropertyPreviewSubtype2["Iterator"] = "iterator";
    PropertyPreviewSubtype2["Generator"] = "generator";
    PropertyPreviewSubtype2["Error"] = "error";
    PropertyPreviewSubtype2["Proxy"] = "proxy";
    PropertyPreviewSubtype2["Promise"] = "promise";
    PropertyPreviewSubtype2["Typedarray"] = "typedarray";
    PropertyPreviewSubtype2["Arraybuffer"] = "arraybuffer";
    PropertyPreviewSubtype2["Dataview"] = "dataview";
    PropertyPreviewSubtype2["Webassemblymemory"] = "webassemblymemory";
    PropertyPreviewSubtype2["Wasmvalue"] = "wasmvalue";
    PropertyPreviewSubtype2["Deferredmodule"] = "deferredmodule";
    PropertyPreviewSubtype2["Trustedtype"] = "trustedtype";
  })(PropertyPreviewSubtype = Runtime2.PropertyPreviewSubtype || (Runtime2.PropertyPreviewSubtype = {}));
  let ConsoleAPICalledEventType;
  ((ConsoleAPICalledEventType2) => {
    ConsoleAPICalledEventType2["Log"] = "log";
    ConsoleAPICalledEventType2["Debug"] = "debug";
    ConsoleAPICalledEventType2["Info"] = "info";
    ConsoleAPICalledEventType2["Error"] = "error";
    ConsoleAPICalledEventType2["Warning"] = "warning";
    ConsoleAPICalledEventType2["Dir"] = "dir";
    ConsoleAPICalledEventType2["DirXML"] = "dirxml";
    ConsoleAPICalledEventType2["Table"] = "table";
    ConsoleAPICalledEventType2["Trace"] = "trace";
    ConsoleAPICalledEventType2["Clear"] = "clear";
    ConsoleAPICalledEventType2["StartGroup"] = "startGroup";
    ConsoleAPICalledEventType2["StartGroupCollapsed"] = "startGroupCollapsed";
    ConsoleAPICalledEventType2["EndGroup"] = "endGroup";
    ConsoleAPICalledEventType2["Assert"] = "assert";
    ConsoleAPICalledEventType2["Profile"] = "profile";
    ConsoleAPICalledEventType2["ProfileEnd"] = "profileEnd";
    ConsoleAPICalledEventType2["Count"] = "count";
    ConsoleAPICalledEventType2["TimeEnd"] = "timeEnd";
  })(ConsoleAPICalledEventType = Runtime2.ConsoleAPICalledEventType || (Runtime2.ConsoleAPICalledEventType = {}));
})(Runtime || (Runtime = {}));

// ../../front_end/ui/legacy/components/perf_ui/NetworkPriorities.ts
var UIStrings4 = {
  /**
   * @description Label for lowest network priority.
   */
  lowest: "Lowest",
  /**
   * @description Label for low network priority.
   */
  low: "Low",
  /**
   * @description Label for medium network priority.
   */
  medium: "Medium",
  /**
   * @description Label for high network priority.
   */
  high: "High",
  /**
   * @description Label for highest network priority.
   */
  highest: "Highest"
};
var str_4 = i18n7.i18n.registerUIStrings("ui/legacy/components/perf_ui/NetworkPriorities.ts", UIStrings4);
var i18nString4 = i18n7.i18n.getLocalizedString.bind(void 0, str_4);
function uiLabelForNetworkPriority(priority) {
  return priorityUILabelMap().get(priority) || "";
}
var uiLabelToPriorityMapInstance = /* @__PURE__ */ new Map();
function uiLabelToNetworkPriority(priorityLabel) {
  if (uiLabelToPriorityMapInstance.size === 0) {
    priorityUILabelMap().forEach((value, key) => uiLabelToPriorityMapInstance.set(value, key));
  }
  const priority = uiLabelToPriorityMapInstance.get(priorityLabel);
  if (priority) {
    return priority;
  }
  throw new Error("Priority not found");
}
var priorityUILabelMapInstance = /* @__PURE__ */ new Map();
function priorityUILabelMap() {
  if (priorityUILabelMapInstance.size === 0) {
    priorityUILabelMapInstance.set(Network.ResourcePriority.VeryLow, i18nString4(UIStrings4.lowest));
    priorityUILabelMapInstance.set(Network.ResourcePriority.Low, i18nString4(UIStrings4.low));
    priorityUILabelMapInstance.set(Network.ResourcePriority.Medium, i18nString4(UIStrings4.medium));
    priorityUILabelMapInstance.set(Network.ResourcePriority.High, i18nString4(UIStrings4.high));
    priorityUILabelMapInstance.set(Network.ResourcePriority.VeryHigh, i18nString4(UIStrings4.highest));
  }
  return priorityUILabelMapInstance;
}
var networkPriorityWeights = /* @__PURE__ */ new Map();
function networkPriorityWeight(priority) {
  if (networkPriorityWeights.size === 0) {
    networkPriorityWeights.set(Network.ResourcePriority.VeryLow, 1);
    networkPriorityWeights.set(Network.ResourcePriority.Low, 2);
    networkPriorityWeights.set(Network.ResourcePriority.Medium, 3);
    networkPriorityWeights.set(Network.ResourcePriority.High, 4);
    networkPriorityWeights.set(Network.ResourcePriority.VeryHigh, 5);
  }
  return networkPriorityWeights.get(priority) || 0;
}

// ../../front_end/ui/legacy/components/perf_ui/OverviewGrid.ts
var OverviewGrid_exports = {};
__export(OverviewGrid_exports, {
  Events: () => Events3,
  OverviewGrid: () => OverviewGrid,
  Window: () => Window,
  WindowSelector: () => WindowSelector
});
import * as Common4 from "../../../../core/common/common.js";
import * as i18n9 from "../../../../core/i18n/i18n.js";
import * as Platform5 from "../../../../core/platform/platform.js";
import { createIcon } from "../../../kit/kit.js";
import * as VisualLogging3 from "../../../visual_logging/visual_logging.js";
import * as UI5 from "../../legacy.js";

// gen/front_end/ui/legacy/components/perf_ui/overviewGrid.css.js
var overviewGrid_css_default = `/*
 * Copyright 2014 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

.overview-grid-window-selector {
  position: absolute;
  top: 0;
  bottom: 0;
  background-color: var(--sys-color-state-ripple-primary);
  z-index: 250;
  pointer-events: none;
}

.overview-grid-window-resizer {
  position: absolute;
  top: 0;
  /* 20px (--sys-size-9) timeline header height minus 1px (--sys-size-1) bottom clearance */
  height: calc(var(--sys-size-9) - var(--sys-size-1));
  /* 8px (--sys-size-5) inner grip box plus 2x 1px (--sys-size-1) for left and right borders */
  width: calc(var(--sys-size-5) + 2 * var(--sys-size-1));
  /* Negative half of the 10px outer width: 4px (--sys-size-3) inner half-width plus 1px (--sys-size-1) border */
  margin-left: calc(-1 * (var(--sys-size-3) + var(--sys-size-1)));
  background-color: var(--sys-color-tonal-container);
  border: var(--sys-size-1) solid var(--sys-color-tonal-outline);
  z-index: 500;
  border-radius: var(--sys-shape-corner-extra-small);
}

/* Grip lines within the handle */
.overview-grid-window-resizer::before,
.overview-grid-window-resizer::after {
  content: "";
  width: var(--sys-size-1);
  background: var(--sys-color-primary);
  position: absolute;
  left: var(--sys-size-2);
  /* 6px (--sys-size-4) outer offset minus 1px (--sys-size-1) handle border
   * gives symmetric 5px top/bottom insets (7px grip line) in 17px box */
  inset-block: calc(var(--sys-size-4) - var(--sys-size-1));
  border-radius: var(--sys-size-1);
}

.overview-grid-window-resizer::after {
  /* 2px (--sys-size-2) ::before left inset + 1px (--sys-size-1) ::before width + 2px (--sys-size-2) inter-grip gap */
  left: calc(2 * var(--sys-size-2) + var(--sys-size-1));
}

.overview-grid-window-resizer:focus-visible {
  background-color: var(--sys-color-state-focus-highlight);
}

.overview-grid-cursor-area {
  position: absolute;
  inset: var(--sys-size-9) 0 0;
  z-index: 500;
  cursor: text;
}

.overview-grid-cursor-position {
  position: absolute;
  top: 0;
  bottom: 0;
  width: var(--sys-size-2);
  background-color: var(--sys-color-primary);
  z-index: 500;
  pointer-events: none;
  visibility: hidden;
  overflow: hidden;
}

.window-curtain-left,
.window-curtain-right {
  background-color: var(--sys-color-state-ripple-primary);
  position: absolute;
  top: 0;
  height: 100%;
  z-index: 300;
  pointer-events: none;
  border: var(--sys-size-2) none var(--sys-color-tonal-outline);
}

.window-curtain-left {
  left: 0;
  border-right-style: solid;
}

.window-curtain-right {
  right: 0;
  border-left-style: solid;
}

.create-breadcrumb-button-container {
  visibility: hidden;
  opacity: 0%;
  transition: opacity 100ms 250ms;
  display: flex;
  position: absolute;
  top: var(--sys-size-8);
  justify-content: center;
  z-index: 600;
  left: 0;
  right: 0;
}

.is-breadcrumb-button-visible {
  visibility: visible;
  opacity: 100%;
}

.create-breadcrumb-button-container.with-screenshots {
  /* We have more room when screenshots are enabled,
   * so push the button down slightly */
  top: var(--sys-size-9);
}

.create-breadcrumb-button {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  background: var(--sys-color-cdt-base-container);
  box-shadow: var(--drop-shadow-depth-3);
  border-radius: var(--sys-shape-corner-full);
  padding: var(--sys-size-1) var(--sys-size-4);
  gap: var(--sys-size-2);
}

.create-breadcrumb-button:active {
  /* On minimap cursor changes to text to selected an area,
  * so keep it as default on the breadcrumb button */
  cursor: default;
}

.create-breadcrumb-button:hover {
  background: var(--sys-color-neutral-container);
}

@media (forced-colors: active) {
  .overview-grid-cursor-position {
    forced-color-adjust: none;
    background-color: Highlight;
  }

  .window-curtain-left,
  .window-curtain-right {
    background-color: transparent;
    border-color: ButtonText;
  }

  .overview-grid-window-resizer {
    background-color: ButtonText;
  }

  .overview-grid-window-resizer:hover,
  .overview-grid-window-resizer:active,
  .overview-grid-window-resizer:focus-visible {
    forced-color-adjust: none;
    background-color: Highlight;
  }
}

/*# sourceURL=${import.meta.resolve("./overviewGrid.css")} */`;

// ../../front_end/ui/legacy/components/perf_ui/OverviewGrid.ts
var UIStrings5 = {
  /**
   * @description Accessible label for the selection window in the overview grid.
   */
  overviewGridWindow: "Overview grid window",
  /**
   * @description Accessible label for the left window resizer in the overview grid.
   */
  leftResizer: "Left resizer",
  /**
   * @description Accessible label for the right window resizer in the overview grid.
   */
  rightResizer: "Right resizer"
};
var str_5 = i18n9.i18n.registerUIStrings("ui/legacy/components/perf_ui/OverviewGrid.ts", UIStrings5);
var i18nString5 = i18n9.i18n.getLocalizedString.bind(void 0, str_5);
var OverviewGrid = class {
  element;
  grid;
  // The |window| will manage the html element of resizers, the left/right blue-colour curtain, and handle the resizing,
  // zooming, and breadcrumb creation.
  window;
  constructor(prefix, calculator) {
    this.element = document.createElement("div");
    this.element.id = prefix + "-overview-container";
    this.grid = new TimelineGrid();
    this.grid.element.id = prefix + "-overview-grid";
    this.grid.setScrollTop(0);
    this.element.appendChild(this.grid.element);
    this.window = new Window(this.element, this.grid.dividersLabelBarElement, calculator);
  }
  enableCreateBreadcrumbsButton() {
    return this.window.enableCreateBreadcrumbsButton();
  }
  set showingScreenshots(isShowing) {
    this.window.showingScreenshots = isShowing;
  }
  clientWidth() {
    return this.element.clientWidth;
  }
  updateDividers(calculator) {
    this.grid.updateDividers(calculator);
  }
  addEventDividers(dividers) {
    this.grid.addEventDividers(dividers);
  }
  removeEventDividers() {
    this.grid.removeEventDividers();
  }
  reset() {
    this.window.reset();
  }
  // The ratio of the left slider position compare to the whole overview grid.
  // It should be a number between 0 and 1.
  windowLeftRatio() {
    return this.window.windowLeftRatio || 0;
  }
  // The ratio of the right slider position compare to the whole overview grid.
  // It should be a number between 0 and 1.
  windowRightRatio() {
    return this.window.windowRightRatio || 0;
  }
  /**
   * This function will return the raw value of the slider window.
   * Since the OverviewGrid is used in Performance panel or Memory panel, the raw value can be in milliseconds or bytes.
   *
   * @returns the pair of start/end value of the slider window in milliseconds or bytes
   */
  calculateWindowValue() {
    return this.window.calculateWindowValue();
  }
  setWindowRatio(leftRatio, rightRatio) {
    this.window.setWindowRatio(leftRatio, rightRatio);
  }
  addEventListener(eventType, listener, thisObject) {
    return this.window.addEventListener(eventType, listener, thisObject);
  }
  setClickHandler(clickHandler) {
    this.window.setClickHandler(clickHandler);
  }
  zoom(zoomFactor, referencePoint) {
    this.window.zoom(zoomFactor, referencePoint);
  }
  setResizeEnabled(enabled) {
    this.window.setResizeEnabled(enabled);
  }
};
var MinSelectableSize = 14;
var WindowScrollSpeedFactor = 0.3;
var ResizerOffset = 5;
var OffsetFromWindowEnds = 10;
var Window = class extends Common4.ObjectWrapper.ObjectWrapper {
  parentElement;
  calculator;
  leftResizeElement;
  rightResizeElement;
  leftCurtainElement;
  rightCurtainElement;
  breadcrumbButtonContainerElement;
  createBreadcrumbButton;
  curtainsRange;
  breadcrumbZoomIcon;
  overviewWindowSelector;
  offsetLeft;
  dragStartPointPixel;
  dragStartLeftRatio;
  dragStartRightRatio;
  // The ratio of the left/right resizer position compare to the whole overview grid.
  // They should be a number between 0 and 1.
  windowLeftRatio = 0;
  windowRightRatio = 1;
  resizeEnabled;
  clickHandler;
  resizerParentOffsetLeft;
  #breadcrumbsEnabled = false;
  #mouseOverGridOverview = false;
  constructor(parentElement, dividersLabelBarElement, calculator) {
    super();
    this.parentElement = parentElement;
    this.parentElement.classList.add("parent-element");
    UI5.ARIAUtils.markAsGroup(this.parentElement);
    this.calculator = calculator;
    UI5.ARIAUtils.setLabel(this.parentElement, i18nString5(UIStrings5.overviewGridWindow));
    UI5.UIUtils.installDragHandle(
      this.parentElement,
      this.startWindowSelectorDragging.bind(this),
      this.windowSelectorDragging.bind(this),
      this.endWindowSelectorDragging.bind(this),
      "text",
      null
    );
    if (dividersLabelBarElement) {
      UI5.UIUtils.installDragHandle(
        dividersLabelBarElement,
        this.startWindowDragging.bind(this),
        this.windowDragging.bind(this),
        null,
        "-webkit-grabbing",
        "-webkit-grab"
      );
    }
    this.parentElement.addEventListener("wheel", this.onMouseWheel.bind(this), true);
    this.parentElement.addEventListener("dblclick", this.resizeWindowMaximum.bind(this), true);
    UI5.DOMUtilities.appendStyle(this.parentElement, overviewGrid_css_default);
    this.leftResizeElement = parentElement.createChild("div", "overview-grid-window-resizer");
    UI5.UIUtils.installDragHandle(
      this.leftResizeElement,
      this.resizerElementStartDragging.bind(this),
      this.leftResizeElementDragging.bind(this),
      null,
      "ew-resize"
    );
    this.rightResizeElement = parentElement.createChild("div", "overview-grid-window-resizer");
    UI5.UIUtils.installDragHandle(
      this.rightResizeElement,
      this.resizerElementStartDragging.bind(this),
      this.rightResizeElementDragging.bind(this),
      null,
      "ew-resize"
    );
    UI5.ARIAUtils.setLabel(this.leftResizeElement, i18nString5(UIStrings5.leftResizer));
    UI5.ARIAUtils.markAsSlider(this.leftResizeElement);
    const leftKeyDown = (event) => this.handleKeyboardResizing(event, false);
    this.leftResizeElement.addEventListener("keydown", leftKeyDown);
    this.leftResizeElement.addEventListener("click", this.onResizerClicked);
    UI5.ARIAUtils.setLabel(this.rightResizeElement, i18nString5(UIStrings5.rightResizer));
    UI5.ARIAUtils.markAsSlider(this.rightResizeElement);
    const rightKeyDown = (event) => this.handleKeyboardResizing(event, true);
    this.rightResizeElement.addEventListener("keydown", rightKeyDown);
    this.rightResizeElement.addEventListener("focus", this.onRightResizeElementFocused.bind(this));
    this.rightResizeElement.addEventListener("click", this.onResizerClicked);
    this.leftCurtainElement = parentElement.createChild("div", "window-curtain-left");
    this.rightCurtainElement = parentElement.createChild("div", "window-curtain-right");
    this.breadcrumbButtonContainerElement = parentElement.createChild("div", "create-breadcrumb-button-container");
    this.createBreadcrumbButton = this.breadcrumbButtonContainerElement.createChild("div", "create-breadcrumb-button");
    this.createBreadcrumbButton.setAttribute(
      "jslog",
      `${VisualLogging3.action("timeline.create-breadcrumb").track({ click: true })}`
    );
    this.reset();
  }
  enableCreateBreadcrumbsButton() {
    this.curtainsRange = this.createBreadcrumbButton.createChild("div");
    this.breadcrumbZoomIcon = createIcon("zoom-in");
    this.createBreadcrumbButton.appendChild(this.breadcrumbZoomIcon);
    this.createBreadcrumbButton.addEventListener("click", () => {
      this.#createBreadcrumb();
    });
    this.#breadcrumbsEnabled = true;
    this.#changeBreadcrumbButtonVisibilityOnInteraction(this.parentElement);
    this.#changeBreadcrumbButtonVisibilityOnInteraction(this.rightResizeElement);
    this.#changeBreadcrumbButtonVisibilityOnInteraction(this.leftResizeElement);
    return this.breadcrumbButtonContainerElement;
  }
  set showingScreenshots(isShowing) {
    this.breadcrumbButtonContainerElement.classList.toggle("with-screenshots", isShowing);
  }
  #changeBreadcrumbButtonVisibilityOnInteraction(element) {
    if (!this.#breadcrumbsEnabled) {
      return;
    }
    element.addEventListener("mouseover", () => {
      if (this.windowLeftRatio <= 0 && this.windowRightRatio >= 1) {
        this.breadcrumbButtonContainerElement.classList.toggle("is-breadcrumb-button-visible", false);
        this.#mouseOverGridOverview = false;
      } else {
        this.breadcrumbButtonContainerElement.classList.toggle("is-breadcrumb-button-visible", true);
        this.#mouseOverGridOverview = true;
      }
    });
    element.addEventListener("mouseout", () => {
      this.breadcrumbButtonContainerElement.classList.toggle("is-breadcrumb-button-visible", false);
      this.#mouseOverGridOverview = false;
    });
  }
  onResizerClicked(event) {
    if (event.target) {
      event.target.focus();
    }
  }
  onRightResizeElementFocused() {
    this.parentElement.scrollLeft = 0;
  }
  reset() {
    this.windowLeftRatio = 0;
    this.windowRightRatio = 1;
    this.setResizeEnabled(true);
    this.updateCurtains();
  }
  setResizeEnabled(resizeEnabled) {
    this.resizeEnabled = resizeEnabled;
    this.rightResizeElement.tabIndex = resizeEnabled ? 0 : -1;
    this.leftResizeElement.tabIndex = resizeEnabled ? 0 : -1;
  }
  setClickHandler(clickHandler) {
    this.clickHandler = clickHandler;
  }
  resizerElementStartDragging(event) {
    const mouseEvent = event;
    const target = event.target;
    if (!this.resizeEnabled) {
      return false;
    }
    this.resizerParentOffsetLeft = mouseEvent.pageX - mouseEvent.offsetX - target.offsetLeft;
    event.stopPropagation();
    return true;
  }
  leftResizeElementDragging(event) {
    const mouseEvent = event;
    this.resizeWindowLeft(mouseEvent.pageX - (this.resizerParentOffsetLeft || 0));
    event.preventDefault();
  }
  rightResizeElementDragging(event) {
    const mouseEvent = event;
    this.resizeWindowRight(mouseEvent.pageX - (this.resizerParentOffsetLeft || 0));
    event.preventDefault();
  }
  handleKeyboardResizing(event, moveRightResizer) {
    const keyboardEvent = event;
    const target = event.target;
    let increment = false;
    if (keyboardEvent.key === "ArrowLeft" || keyboardEvent.key === "ArrowRight") {
      if (keyboardEvent.key === "ArrowRight") {
        increment = true;
      }
      const newPos = this.getNewResizerPosition(target.offsetLeft, increment, keyboardEvent.ctrlKey);
      if (moveRightResizer) {
        this.resizeWindowRight(newPos);
      } else {
        this.resizeWindowLeft(newPos);
      }
      event.consume(true);
    }
  }
  getNewResizerPosition(offset, increment, ctrlPressed) {
    let newPos;
    let pixelsToShift = ctrlPressed ? 10 : 2;
    pixelsToShift = increment ? pixelsToShift : -Math.abs(pixelsToShift);
    const offsetLeft = offset + ResizerOffset;
    newPos = offsetLeft + pixelsToShift;
    if (increment && newPos < OffsetFromWindowEnds) {
      newPos = OffsetFromWindowEnds;
    } else if (!increment && newPos > this.parentElement.clientWidth - OffsetFromWindowEnds) {
      newPos = this.parentElement.clientWidth - OffsetFromWindowEnds;
    }
    return newPos;
  }
  startWindowSelectorDragging(event) {
    if (!this.resizeEnabled) {
      return false;
    }
    const mouseEvent = event;
    this.offsetLeft = this.parentElement.getBoundingClientRect().left;
    const position = mouseEvent.x - this.offsetLeft;
    this.overviewWindowSelector = new WindowSelector(this.parentElement, position);
    return true;
  }
  windowSelectorDragging(event) {
    this.#mouseOverGridOverview = true;
    if (!this.overviewWindowSelector) {
      return;
    }
    const mouseEvent = event;
    this.overviewWindowSelector.updatePosition(mouseEvent.x - this.offsetLeft);
    event.preventDefault();
  }
  endWindowSelectorDragging(event) {
    if (!this.overviewWindowSelector) {
      return;
    }
    const mouseEvent = event;
    const window2 = this.overviewWindowSelector.close(mouseEvent.x - this.offsetLeft);
    if (this.#breadcrumbsEnabled && window2.start === window2.end) {
      return;
    }
    delete this.overviewWindowSelector;
    const clickThreshold = 3;
    if (window2.end - window2.start < clickThreshold) {
      if (this.clickHandler?.call(null, event)) {
        return;
      }
      const middle = window2.end;
      window2.start = Math.max(0, middle - MinSelectableSize / 2);
      window2.end = Math.min(this.parentElement.clientWidth, middle + MinSelectableSize / 2);
    } else if (window2.end - window2.start < MinSelectableSize) {
      if (this.parentElement.clientWidth - window2.end > MinSelectableSize) {
        window2.end = window2.start + MinSelectableSize;
      } else {
        window2.start = window2.end - MinSelectableSize;
      }
    }
    this.setWindowPosition(window2.start, window2.end);
  }
  startWindowDragging(event) {
    const mouseEvent = event;
    this.dragStartPointPixel = mouseEvent.pageX;
    this.dragStartLeftRatio = this.windowLeftRatio;
    this.dragStartRightRatio = this.windowRightRatio;
    event.stopPropagation();
    return true;
  }
  windowDragging(event) {
    this.#mouseOverGridOverview = true;
    if (this.#breadcrumbsEnabled) {
      this.breadcrumbButtonContainerElement.classList.toggle("is-breadcrumb-button-visible", true);
    }
    const mouseEvent = event;
    mouseEvent.preventDefault();
    let delta = (mouseEvent.pageX - this.dragStartPointPixel) / this.parentElement.clientWidth;
    if (this.dragStartLeftRatio + delta < 0) {
      delta = -this.dragStartLeftRatio;
    }
    if (this.dragStartRightRatio + delta > 1) {
      delta = 1 - this.dragStartRightRatio;
    }
    this.setWindowRatio(this.dragStartLeftRatio + delta, this.dragStartRightRatio + delta);
  }
  resizeWindowLeft(start) {
    this.#mouseOverGridOverview = true;
    if (start < OffsetFromWindowEnds) {
      start = 0;
    } else if (start > this.rightResizeElement.offsetLeft - 4) {
      start = this.rightResizeElement.offsetLeft - 4;
    }
    this.setWindowPosition(start, null);
  }
  resizeWindowRight(end) {
    this.#mouseOverGridOverview = true;
    if (end > this.parentElement.clientWidth - OffsetFromWindowEnds) {
      end = this.parentElement.clientWidth;
    } else if (end < this.leftResizeElement.offsetLeft + MinSelectableSize) {
      end = this.leftResizeElement.offsetLeft + MinSelectableSize;
    }
    this.setWindowPosition(null, end);
  }
  resizeWindowMaximum() {
    this.setWindowPosition(0, this.parentElement.clientWidth);
  }
  /**
   * This function will return the raw value of the give slider.
   * Since the OverviewGrid is used in Performance panel or Memory panel, the raw value can be in milliseconds or bytes.
   * @param leftSlider if this slider is the left one
   * @returns the value in milliseconds or bytes
   */
  getRawSliderValue(leftSlider) {
    if (!this.calculator) {
      throw new Error("No calculator to calculate boundaries");
    }
    const minimumValue = this.calculator.minimumBoundary();
    const valueSpan = this.calculator.maximumBoundary() - minimumValue;
    if (leftSlider) {
      return minimumValue + valueSpan * this.windowLeftRatio;
    }
    return minimumValue + valueSpan * this.windowRightRatio;
  }
  updateResizeElementAriaValue(leftPercentValue, rightPercentValue) {
    const roundedLeftValue = leftPercentValue.toFixed(2);
    const roundedRightValue = rightPercentValue.toFixed(2);
    UI5.ARIAUtils.setAriaValueNow(this.leftResizeElement, roundedLeftValue);
    UI5.ARIAUtils.setAriaValueNow(this.rightResizeElement, roundedRightValue);
    const leftResizeCeiling = Number(roundedRightValue) - 0.5;
    const rightResizeFloor = Number(roundedLeftValue) + 0.5;
    UI5.ARIAUtils.setAriaValueMinMax(this.leftResizeElement, "0", leftResizeCeiling.toString());
    UI5.ARIAUtils.setAriaValueMinMax(this.rightResizeElement, rightResizeFloor.toString(), "100");
  }
  updateResizeElementPositionLabels() {
    if (!this.calculator) {
      return;
    }
    const startValue = this.calculator.formatValue(this.getRawSliderValue(
      /* leftSlider */
      true
    ));
    const endValue = this.calculator.formatValue(this.getRawSliderValue(
      /* leftSlider */
      false
    ));
    UI5.ARIAUtils.setAriaValueText(this.leftResizeElement, String(startValue));
    UI5.ARIAUtils.setAriaValueText(this.rightResizeElement, String(endValue));
  }
  updateResizeElementPercentageLabels(leftValue, rightValue) {
    UI5.ARIAUtils.setAriaValueText(this.leftResizeElement, leftValue);
    UI5.ARIAUtils.setAriaValueText(this.rightResizeElement, rightValue);
  }
  /**
   * This function will return the raw value of the slider window.
   * Since the OverviewGrid is used in Performance panel or Memory panel, the raw value can be in milliseconds or bytes.
   *
   * @returns the pair of start/end value of the slider window in milliseconds or bytes
   */
  calculateWindowValue() {
    return {
      rawStartValue: this.getRawSliderValue(
        /* leftSlider */
        true
      ),
      rawEndValue: this.getRawSliderValue(
        /* leftSlider */
        false
      )
    };
  }
  setWindowRatio(windowLeftRatio, windowRightRatio) {
    this.windowLeftRatio = windowLeftRatio;
    this.windowRightRatio = windowRightRatio;
    this.updateCurtains();
    if (this.calculator) {
      this.dispatchEventToListeners("WindowChangedWithPosition" /* WINDOW_CHANGED_WITH_POSITION */, this.calculateWindowValue());
    }
    this.dispatchEventToListeners("WindowChanged" /* WINDOW_CHANGED */);
    this.#changeBreadcrumbButtonVisibility(windowLeftRatio, windowRightRatio);
  }
  // "Create breadcrumb" button is only visible when the window is set to
  // something other than the full range and mouse is hovering over the MiniMap
  #changeBreadcrumbButtonVisibility(windowLeftRatio, windowRightRatio) {
    if (!this.#breadcrumbsEnabled) {
      return;
    }
    if (windowRightRatio >= 1 && windowLeftRatio <= 0 || !this.#mouseOverGridOverview) {
      this.breadcrumbButtonContainerElement.classList.toggle("is-breadcrumb-button-visible", false);
    } else {
      this.breadcrumbButtonContainerElement.classList.toggle("is-breadcrumb-button-visible", true);
    }
  }
  #createBreadcrumb() {
    this.dispatchEventToListeners("BreadcrumbAdded" /* BREADCRUMB_ADDED */, this.calculateWindowValue());
  }
  updateCurtains() {
    const windowLeftRatio = this.windowLeftRatio;
    const windowRightRatio = this.windowRightRatio;
    let leftRatio = windowLeftRatio;
    let rightRatio = windowRightRatio;
    const widthRatio = rightRatio - leftRatio;
    if (this.parentElement.clientWidth !== 0) {
      const widthInPixels = widthRatio * this.parentElement.clientWidth;
      const minWidthInPixels = MinSelectableSize / 2;
      if (widthInPixels < minWidthInPixels) {
        const factor = minWidthInPixels / widthInPixels;
        leftRatio = (windowRightRatio + windowLeftRatio - widthRatio * factor) / 2;
        rightRatio = (windowRightRatio + windowLeftRatio + widthRatio * factor) / 2;
      }
    }
    const leftResizerPercLeftOffset = 100 * leftRatio;
    const rightResizerPercLeftOffset = 100 * rightRatio;
    const rightResizerPercRightOffset = 100 - 100 * rightRatio;
    const leftResizerPercLeftOffsetString = leftResizerPercLeftOffset + "%";
    const rightResizerPercLeftOffsetString = rightResizerPercLeftOffset + "%";
    this.leftResizeElement.style.left = leftResizerPercLeftOffsetString;
    this.rightResizeElement.style.left = rightResizerPercLeftOffsetString;
    this.leftCurtainElement.style.width = leftResizerPercLeftOffsetString;
    this.rightCurtainElement.style.width = rightResizerPercRightOffset + "%";
    this.breadcrumbButtonContainerElement.style.marginLeft = leftResizerPercLeftOffset > 0 ? leftResizerPercLeftOffset + "%" : "0%";
    this.breadcrumbButtonContainerElement.style.marginRight = rightResizerPercRightOffset > 0 ? rightResizerPercRightOffset + "%" : "0%";
    if (this.curtainsRange) {
      this.curtainsRange.textContent = this.getWindowRange().toFixed(0) + " ms";
    }
    this.updateResizeElementAriaValue(leftResizerPercLeftOffset, rightResizerPercLeftOffset);
    if (this.calculator) {
      this.updateResizeElementPositionLabels();
    } else {
      this.updateResizeElementPercentageLabels(leftResizerPercLeftOffsetString, rightResizerPercLeftOffsetString);
    }
    this.toggleBreadcrumbZoomButtonDisplay();
  }
  toggleBreadcrumbZoomButtonDisplay() {
    if (this.breadcrumbZoomIcon) {
      if (this.getWindowRange() < 4.5) {
        this.breadcrumbZoomIcon.style.display = "none";
        this.breadcrumbButtonContainerElement.style.pointerEvents = "none";
      } else {
        this.breadcrumbZoomIcon.style.display = "flex";
        this.breadcrumbButtonContainerElement.style.pointerEvents = "auto";
      }
    }
  }
  getWindowRange() {
    if (!this.calculator) {
      throw new Error("No calculator to calculate window range");
    }
    const leftRatio = this.windowLeftRatio > 0 ? this.windowLeftRatio : 0;
    const rightRatio = this.windowRightRatio < 1 ? this.windowRightRatio : 1;
    return this.calculator.boundarySpan() * (rightRatio - leftRatio);
  }
  setWindowPosition(startPixel, endPixel) {
    const clientWidth = this.parentElement.clientWidth;
    const windowLeft = typeof startPixel === "number" ? startPixel / clientWidth : this.windowLeftRatio;
    const windowRight = typeof endPixel === "number" ? endPixel / clientWidth : this.windowRightRatio;
    this.setWindowRatio(windowLeft || 0, windowRight || 0);
  }
  onMouseWheel(event) {
    const wheelEvent = event;
    if (!this.resizeEnabled) {
      return;
    }
    if (wheelEvent.deltaY) {
      const zoomFactor = 1.1;
      const wheelZoomSpeed = 1 / 53;
      const reference = wheelEvent.offsetX / this.parentElement.clientWidth;
      this.zoom(Math.pow(zoomFactor, wheelEvent.deltaY * wheelZoomSpeed), reference);
    }
    if (wheelEvent.deltaX) {
      let offset = Math.round(wheelEvent.deltaX * WindowScrollSpeedFactor);
      const windowLeftPixel = this.leftResizeElement.offsetLeft + ResizerOffset;
      const windowRightPixel = this.rightResizeElement.offsetLeft + ResizerOffset;
      if (windowLeftPixel - offset < 0) {
        offset = windowLeftPixel;
      }
      if (windowRightPixel - offset > this.parentElement.clientWidth) {
        offset = windowRightPixel - this.parentElement.clientWidth;
      }
      this.setWindowPosition(windowLeftPixel - offset, windowRightPixel - offset);
      wheelEvent.preventDefault();
    }
  }
  zoom(factor, reference) {
    let leftRatio = this.windowLeftRatio || 0;
    let rightRatio = this.windowRightRatio || 0;
    const windowSizeRatio = rightRatio - leftRatio;
    let newWindowSizeRatio = factor * windowSizeRatio;
    if (newWindowSizeRatio > 1) {
      newWindowSizeRatio = 1;
      factor = newWindowSizeRatio / windowSizeRatio;
    }
    leftRatio = reference + (leftRatio - reference) * factor;
    leftRatio = Platform5.NumberUtilities.clamp(leftRatio, 0, 1 - newWindowSizeRatio);
    rightRatio = reference + (rightRatio - reference) * factor;
    rightRatio = Platform5.NumberUtilities.clamp(rightRatio, newWindowSizeRatio, 1);
    this.setWindowRatio(leftRatio, rightRatio);
  }
};
var Events3 = /* @__PURE__ */ ((Events5) => {
  Events5["WINDOW_CHANGED"] = "WindowChanged";
  Events5["WINDOW_CHANGED_WITH_POSITION"] = "WindowChangedWithPosition";
  Events5["BREADCRUMB_ADDED"] = "BreadcrumbAdded";
  return Events5;
})(Events3 || {});
var WindowSelector = class {
  startPosition;
  width;
  windowSelector;
  constructor(parent, position) {
    this.startPosition = position;
    this.width = parent.offsetWidth;
    this.windowSelector = document.createElement("div");
    this.windowSelector.className = "overview-grid-window-selector";
    this.windowSelector.style.left = this.startPosition + "px";
    this.windowSelector.style.right = this.width - this.startPosition + "px";
    parent.appendChild(this.windowSelector);
  }
  close(position) {
    position = Math.max(0, Math.min(position, this.width));
    this.windowSelector.remove();
    return this.startPosition < position ? { start: this.startPosition, end: position } : { start: position, end: this.startPosition };
  }
  updatePosition(position) {
    position = Math.max(0, Math.min(position, this.width));
    if (position < this.startPosition) {
      this.windowSelector.style.left = position + "px";
      this.windowSelector.style.right = this.width - this.startPosition + "px";
    } else {
      this.windowSelector.style.left = this.startPosition + "px";
      this.windowSelector.style.right = this.width - position + "px";
    }
  }
};

// ../../front_end/ui/legacy/components/perf_ui/PieChart.ts
var PieChart_exports = {};
__export(PieChart_exports, {
  PieChart: () => PieChart
});
import * as i18n11 from "../../../../core/i18n/i18n.js";
import { html as html3, render as render3, svg } from "../../../lit/lit.js";
import * as VisualLogging4 from "../../../visual_logging/visual_logging.js";

// gen/front_end/ui/legacy/components/perf_ui/pieChart.css.js
var pieChart_css_default = `/*
 * Copyright 2021 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

:host {
  display: block;
}

.root {
  align-items: flex-start; /* keep chart at top so it doesnt change position as the legend changes height */
  gap: var(--sys-size-6) var(--sys-size-12);
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-start;
  white-space: nowrap;
}

.chart-root {
  position: relative;
  overflow: hidden;
}

.pie-chart-foreground {
  position: absolute;
  width: 100%;
  height: 100%;
  z-index: 10;
  top: 0;
  display: flex;
  pointer-events: none;
}

.pie-chart-total {
  margin: auto;
  pointer-events: auto;
}

:focus {
  outline-style: none;
}

.pie-chart-total.selected {
  font-weight: bold;
}

.chart-root .slice.selected {
  stroke: var(--sys-color-primary);
  stroke-opacity: 100%;
  stroke-width: 0.04;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.pie-chart-legend-row {
  margin: var(--sys-size-3) var(--sys-size-2) var(--sys-size-3) auto;
  padding-right: var(--sys-size-11);
}

.pie-chart-legend-row.selected {
  font-weight: bold;
}

.pie-chart-legend-row:focus-visible {
  box-shadow: 0 0 0 var(--sys-size-2) var(--sys-color-state-focus-ring) !important; /* stylelint-disable-line declaration-no-important */
}

.pie-chart-swatch {
  display: inline-block;
  width: var(--sys-size-5);
  height: var(--sys-size-5);
  margin: 0 var(--sys-size-4);
  top: var(--sys-size-1);
  position: relative;
  border: var(--sys-size-1) solid var(--sys-color-neutral-outline);
}

.pie-chart-name {
  display: inline-block;
}

.pie-chart-size {
  display: inline-block;
  text-align: right;
  width: var(--sys-size-19);
}

@media (forced-colors: active) {
  .pie-chart-swatch {
    forced-color-adjust: none;
    border-color: ButtonText;
  }

  .pie-chart-total {
    forced-color-adjust: none;
    background-color: canvas;
  }
}

/*# sourceURL=${import.meta.resolve("./pieChart.css")} */`;

// ../../front_end/ui/legacy/components/perf_ui/PieChart.ts
var UIStrings6 = {
  /**
   * @description Label for the total sum in a pie chart legend.
   */
  total: "Total"
};
var str_6 = i18n11.i18n.registerUIStrings("ui/legacy/components/perf_ui/PieChart.ts", UIStrings6);
var i18nString6 = i18n11.i18n.getLocalizedString.bind(void 0, str_6);
var PieChart = class extends HTMLElement {
  shadow = this.attachShadow({ mode: "open" });
  chartName = "";
  size = 0;
  formatter = (val) => String(val);
  showLegend = false;
  total = 0;
  slices = [];
  totalSelected = true;
  sliceSelected = -1;
  innerR = 0.618;
  lastAngle = -Math.PI / 2;
  set data(data) {
    this.chartName = data.chartName;
    this.size = data.size;
    this.formatter = data.formatter;
    this.showLegend = data.showLegend;
    this.total = data.total;
    this.slices = data.slices;
    this.render();
  }
  get data() {
    return {
      chartName: this.chartName,
      size: this.size,
      formatter: this.formatter,
      showLegend: this.showLegend,
      total: this.total,
      slices: [...this.slices]
    };
  }
  render() {
    this.lastAngle = -Math.PI / 2;
    const output = html3`
      <style>${pieChart_css_default}</style>
      <div class="root" role="group" @keydown=${this.onKeyDown} aria-label=${this.chartName}
          jslog=${VisualLogging4.pieChart().track({ keydown: "ArrowUp|ArrowDown" })}>
        <div class="chart-root" style="width: ${this.size}px; height: ${this.size}px;">
          ${svg`
          <svg>
          <g transform="scale(${this.size / 2}) translate(1, 1) scale(0.99, 0.99)">
            <circle r="1" stroke="hsl(0, 0%, 80%)" fill="transparent" stroke-width=${1 / this.size}></circle>
            <circle r=${this.innerR} stroke="hsl(0, 0%, 80%)" fill="transparent" stroke-width=${1 / this.size}></circle>
            ${this.slices.map((slice, index) => {
      const selected = this.sliceSelected === index;
      const tabIndex = selected && !this.showLegend ? "0" : "-1";
      return svg`<path class="slice ${selected ? "selected" : ""}"
                  jslog=${VisualLogging4.pieChartSlice().track({ click: true })}
                  @click=${this.onSliceClicked(index)} tabIndex=${tabIndex}
                  fill=${slice.color} d=${this.getPathStringForSlice(slice)}
                  aria-label=${slice.title} id=${selected ? "selectedSlice" : ""}></path>`;
    })}
            <!-- This is so that the selected slice is re-drawn on top, to avoid re-ordering slices
            just to render them properly. -->
            <use href="#selectedSlice" />
            </g>
          </svg>
          `}
          <div class="pie-chart-foreground">
            <div class="pie-chart-total ${this.totalSelected ? "selected" : ""}" @click=${this.selectTotal}
                jslog=${VisualLogging4.pieChartTotal("select-total").track({ click: true })}
                tabIndex=${this.totalSelected && !this.showLegend ? "1" : "-1"}>
              ${this.total ? this.formatter(this.total) : ""}
            </div>
          </div>
        </div>
        ${this.showLegend ? html3`
        <div class="pie-chart-legend" jslog=${VisualLogging4.section("legend")}>
          ${this.slices.map((slice, index) => {
      const selected = this.sliceSelected === index;
      return html3`
              <div class="pie-chart-legend-row ${selected ? "selected" : ""}"
                  jslog=${VisualLogging4.pieChartSlice().track({ click: true })}
                  @click=${this.onSliceClicked(index)} tabIndex=${selected ? "0" : "-1"}>
                <div class="pie-chart-size">${this.formatter(slice.value)}</div>
                <div class="pie-chart-swatch" style="background-color: ${slice.color};"></div>
                <div class="pie-chart-name">${slice.title}</div>
              </div>`;
    })}
          <div class="pie-chart-legend-row ${this.totalSelected ? "selected" : ""}"
              jslog=${VisualLogging4.pieChartTotal("select-total").track({ click: true })}
              @click=${this.selectTotal} tabIndex=${this.totalSelected ? "0" : "-1"}>
            <div class="pie-chart-size">${this.formatter(this.total)}</div>
            <div class="pie-chart-swatch"></div>
            <div class="pie-chart-name">${i18nString6(UIStrings6.total)}</div>
          </div>
        </div>
        ` : ""}
      </div>
    `;
    render3(output, this.shadow, { host: this });
  }
  onSliceClicked(index) {
    return () => {
      this.selectSlice(index);
    };
  }
  selectSlice(index) {
    this.totalSelected = false;
    this.sliceSelected = index;
    this.render();
  }
  selectTotal() {
    this.totalSelected = true;
    this.sliceSelected = -1;
    this.render();
  }
  selectAndFocusTotal() {
    this.selectTotal();
    const totalLegendRow = this.shadow.querySelector(".pie-chart-legend > :last-child");
    if (!totalLegendRow) {
      return;
    }
    totalLegendRow.focus();
  }
  selectAndFocusSlice(index) {
    this.selectSlice(index);
    const sliceLegendRow = this.shadow.querySelector(`.pie-chart-legend > :nth-child(${index + 1})`);
    if (!sliceLegendRow) {
      return;
    }
    sliceLegendRow.focus();
  }
  focusNextElement() {
    if (this.totalSelected) {
      this.selectAndFocusSlice(0);
    } else if (this.sliceSelected === this.slices.length - 1) {
      this.selectAndFocusTotal();
    } else {
      this.selectAndFocusSlice(this.sliceSelected + 1);
    }
  }
  focusPreviousElement() {
    if (this.totalSelected) {
      this.selectAndFocusSlice(this.slices.length - 1);
    } else if (this.sliceSelected === 0) {
      this.selectAndFocusTotal();
    } else {
      this.selectAndFocusSlice(this.sliceSelected - 1);
    }
  }
  onKeyDown(event) {
    let handled = false;
    if (event.key === "ArrowDown") {
      this.focusNextElement();
      handled = true;
    } else if (event.key === "ArrowUp") {
      this.focusPreviousElement();
      handled = true;
    }
    if (handled) {
      event.stopImmediatePropagation();
      event.preventDefault();
    }
  }
  getPathStringForSlice(slice) {
    const value = slice.value;
    let sliceAngle = value / this.total * 2 * Math.PI;
    if (!isFinite(sliceAngle)) {
      return;
    }
    sliceAngle = Math.min(sliceAngle, 2 * Math.PI * 0.9999);
    const x1 = Math.cos(this.lastAngle);
    const y1 = Math.sin(this.lastAngle);
    this.lastAngle += sliceAngle;
    const x2 = Math.cos(this.lastAngle);
    const y2 = Math.sin(this.lastAngle);
    const r2 = this.innerR;
    const x3 = x2 * r2;
    const y3 = y2 * r2;
    const x4 = x1 * r2;
    const y4 = y1 * r2;
    const largeArc = sliceAngle > Math.PI ? 1 : 0;
    const pathString = `M${x1},${y1} A1,1,0,${largeArc},1,${x2},${y2} L${x3},${y3} A${r2},${r2},0,${largeArc},0,${x4},${y4} Z`;
    return pathString;
  }
};
customElements.define("devtools-perf-piechart", PieChart);

// ../../front_end/ui/legacy/components/perf_ui/TimelineOverviewCalculator.ts
var TimelineOverviewCalculator_exports = {};
__export(TimelineOverviewCalculator_exports, {
  TimelineOverviewCalculator: () => TimelineOverviewCalculator
});
import * as i18n13 from "../../../../core/i18n/i18n.js";
import * as Trace3 from "../../../../models/trace/trace.js";
var TimelineOverviewCalculator = class {
  #minimumBoundary = Trace3.Types.Timing.Milli(0);
  #maximumBoundary = Trace3.Types.Timing.Milli(100);
  #displayWidth = 0;
  navStartTimes;
  /**
   * Given a timestamp, returns its x position in the minimap.
   *
   * @param time
   * @returns position in pixel
   */
  computePosition(time) {
    return (time - this.#minimumBoundary) / this.boundarySpan() * this.#displayWidth;
  }
  positionToTime(position) {
    if (this.#displayWidth === 0) {
      return Trace3.Types.Timing.Milli(0);
    }
    return Trace3.Types.Timing.Milli(position / this.#displayWidth * this.boundarySpan() + this.#minimumBoundary);
  }
  setBounds(minimumBoundary, maximumBoundary) {
    this.#minimumBoundary = minimumBoundary;
    this.#maximumBoundary = maximumBoundary;
  }
  setNavStartTimes(navStartTimes) {
    this.navStartTimes = navStartTimes;
  }
  setDisplayWidth(clientWidth) {
    this.#displayWidth = clientWidth;
  }
  reset() {
    this.setBounds(
      Trace3.Types.Timing.Milli(0),
      Trace3.Types.Timing.Milli(100)
    );
  }
  formatValue(time, precision) {
    if (this.navStartTimes) {
      for (let i = this.navStartTimes.length - 1; i >= 0; i--) {
        const startTimeMilliseconds = Trace3.Helpers.Timing.microToMilli(
          this.navStartTimes[i].ts
        );
        if (time > startTimeMilliseconds) {
          time = Trace3.Types.Timing.Milli(time - (startTimeMilliseconds - this.zeroTime()));
          break;
        }
      }
    }
    return i18n13.TimeUtilities.preciseMillisToString(time - this.zeroTime(), precision);
  }
  maximumBoundary() {
    return this.#maximumBoundary;
  }
  minimumBoundary() {
    return this.#minimumBoundary;
  }
  zeroTime() {
    return this.#minimumBoundary;
  }
  /**
   * This function returns the time different between min time and max time of current minimap.
   *
   * @returns the time range in milliseconds
   */
  boundarySpan() {
    return Trace3.Types.Timing.Milli(this.#maximumBoundary - this.#minimumBoundary);
  }
};

// ../../front_end/ui/legacy/components/perf_ui/TimelineOverviewPane.ts
var TimelineOverviewPane_exports = {};
__export(TimelineOverviewPane_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW2,
  Events: () => Events4,
  OverviewInfo: () => OverviewInfo,
  TimelineOverviewBase: () => TimelineOverviewBase,
  TimelineOverviewPane: () => TimelineOverviewPane
});
import * as Common5 from "../../../../core/common/common.js";
import * as Trace4 from "../../../../models/trace/trace.js";
import * as TraceBounds from "../../../../services/trace_bounds/trace_bounds.js";
import { Directives as Directives2, html as html4, nothing as nothing2, render as render4 } from "../../../lit/lit.js";
import * as VisualLogging5 from "../../../visual_logging/visual_logging.js";
import * as UI6 from "../../legacy.js";
import * as ThemeSupport7 from "../../theme_support/theme_support.js";

// gen/front_end/ui/legacy/components/perf_ui/timelineOverviewInfo.css.js
var timelineOverviewInfo_css_default = `/*
 * Copyright 2017 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

.overview-info:not(:empty) {
  display: flex;
  background: var(--sys-color-cdt-base-container);
  box-shadow: var(--sys-elevation-level2);
  padding: var(--sys-size-4);
  border-radius: var(--sys-shape-corner-small);
}

.overview-info .frame .time {
  display: none;
}

.overview-info .frame .thumbnail img {
  max-width: 50vw;
  max-height: 50vh;
}

/*# sourceURL=${import.meta.resolve("./timelineOverviewInfo.css")} */`;

// gen/front_end/ui/legacy/components/perf_ui/timelineOverviewPane.css.js
var timelineOverviewPane_css_default = `/*
 * Copyright 2026 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  #timeline-overview-container {
    display: flex;
    flex-direction: column;
    flex: none;
    position: relative;
    overflow: hidden;
  }

  .timeline-minimap-dim-highlight-svg {
    width: 100%;
    position: absolute;
    height: 100%;
  }
}

/*# sourceURL=${import.meta.resolve("./timelineOverviewPane.css")} */`;

// ../../front_end/ui/legacy/components/perf_ui/TimelineOverviewPane.ts
var { ref: ref2, styleMap: styleMap2 } = Directives2;
var BRACKET_TRIANGLE_SIZE = 5;
function bracketPoints({ left, right }) {
  const size = BRACKET_TRIANGLE_SIZE;
  return `${left},0 ${left},${size} ${left + size - 1},1 ${right - size - 1},1 ${right},${size} ${right},0`;
}
var renderOverviewGridView = (input, output, target) => {
  const onPointerDown = (event) => {
    if (!(event.target instanceof HTMLElement)) {
      return;
    }
    event.target.setPointerCapture(event.pointerId);
    input.onPointerDown();
  };
  const onPointerUp = (event) => {
    if (!(event.target instanceof HTMLElement)) {
      return;
    }
    if (event.target.hasPointerCapture(event.pointerId)) {
      event.target.releasePointerCapture(event.pointerId);
    }
    input.onPointerUp();
  };
  const onPointerMove = (event) => {
    if (!(event.target instanceof Element) || !(event.currentTarget instanceof Element)) {
      return;
    }
    const offsetLeftRelativeToCursorArea = event.target.getBoundingClientRect().left - event.currentTarget.getBoundingClientRect().left;
    input.onCursorMove(event.offsetX + offsetLeftRelativeToCursorArea);
  };
  render4(html4`
    <div
      class="overview-grid-cursor-area"
      @pointerdown=${onPointerDown}
      @pointerup=${onPointerUp}
      @pointercancel=${onPointerUp}
      @pointermove=${onPointerMove}
      @pointerleave=${input.onCursorLeave}
      ${ref2((element) => {
    output.cursorAreaLeft = element instanceof HTMLElement ? () => element.getBoundingClientRect().left : void 0;
  })}></div>
    <div
      class="overview-grid-cursor-position"
      style=${styleMap2({
    left: `${input.cursorPosition}px`,
    visibility: input.cursorVisible ? "visible" : "hidden"
  })}
      ${ref2((element) => {
    output.cursorAnchorBox = element instanceof HTMLElement ? () => element.boxInWindow() : void 0;
  })}></div>
  `, target, {
    container: {
      attributes: {
        jslog: `${VisualLogging5.timeline(`${input.prefix}-overview`).track({ click: true, drag: true, hover: true })}`
      }
    }
  });
};
var DEFAULT_VIEW2 = (input, output, target) => {
  const { highlight } = input;
  const overviewGridElement = input.overviewGrid.element;
  render4(html4`
    ${overviewGridElement}
    <svg class="timeline-minimap-dim-highlight-svg" ?hidden=${!highlight}>
      <defs>
        <mask id="${input.prefix}-dim-highlight-cutouts">
          <rect width="100%" height="100%" fill="hsl(0deg 0% 95%)"></rect>
          <rect class="punch" x=${highlight?.left ?? nothing2} y="0"
              width=${highlight ? highlight.right - highlight.left : nothing2} height="100%" fill="black"></rect>
        </mask>
      </defs>
      <rect class="background" width="100%" height="100%" fill=${input.highlightBackgroundColor}
          mask="url(#${input.prefix}-dim-highlight-cutouts)" style="mix-blend-mode: saturation"></rect>
      <polygon ?hidden=${!highlight?.withBracket} fill=${input.highlightBracketColor}
          points=${highlight?.withBracket ? bracketPoints(highlight) : nothing2}></polygon>
    </svg>
    <style>${timelineOverviewPane_css_default}</style>
  `, target, {
    container: {
      attributes: { id: `${input.prefix}-overview-pane` }
    }
  });
  renderOverviewGridView(input, output, overviewGridElement);
  renderOverviewInfoView(input, output, input.overviewInfo.contentRoot);
};
var renderOverviewInfoView = (input, _output, target) => {
  render4(html4`<div class="overview-info">${input.overviewInfoElements}</div>`, target);
};
var TimelineOverviewPaneBase = Common5.ObjectWrapper.eventMixin(
  UI6.Widget.VBox
);
var TimelineOverviewPane = class extends TimelineOverviewPaneBase {
  overviewCalculator;
  overviewGrid;
  overviewControls = [];
  markers = /* @__PURE__ */ new Map();
  overviewInfo;
  updateThrottler = new Common5.Throttler.Throttler(100);
  cursorEnabled = false;
  cursorPosition = 0;
  lastWidth = 0;
  windowStartTime = Trace4.Types.Timing.Milli(0);
  windowEndTime = Trace4.Types.Timing.Milli(Infinity);
  muteOnWindowChanged = false;
  hasPointer = false;
  #prefix;
  #view;
  #viewOutput = {};
  #cursorVisible = false;
  #overviewInfoVisible = false;
  #overviewInfoElements = [];
  #highlight = null;
  #boundOnThemeChanged = this.#onThemeChanged.bind(this);
  #onPointerDownBound = this.#onPointerDown.bind(this);
  #onPointerUpBound = this.#onPointerUp.bind(this);
  #onCursorMoveBound = this.#onCursorMove.bind(this);
  #onCursorLeaveBound = this.hideCursor.bind(this);
  constructor(prefixOrElement = "timeline", view = DEFAULT_VIEW2) {
    super(prefixOrElement instanceof HTMLElement ? prefixOrElement : void 0);
    this.#prefix = typeof prefixOrElement === "string" ? prefixOrElement : "timeline";
    this.#view = view;
    this.overviewCalculator = new TimelineOverviewCalculator();
    this.overviewGrid = new OverviewGrid(this.#prefix, this.overviewCalculator);
    this.overviewGrid.setResizeEnabled(false);
    this.overviewGrid.addEventListener("WindowChangedWithPosition" /* WINDOW_CHANGED_WITH_POSITION */, this.onWindowChanged, this);
    this.overviewGrid.addEventListener("BreadcrumbAdded" /* BREADCRUMB_ADDED */, this.onBreadcrumbAdded, this);
    this.overviewGrid.setClickHandler(this.onClick.bind(this));
    this.overviewInfo = new OverviewInfo();
    this.#render();
  }
  performUpdate() {
    this.#render();
  }
  #render() {
    const themeSupport = ThemeSupport7.ThemeSupport.instance();
    this.#view(
      {
        prefix: this.#prefix,
        overviewGrid: this.overviewGrid,
        overviewInfo: this.overviewInfo,
        overviewInfoElements: this.#overviewInfoElements,
        cursorPosition: this.cursorPosition,
        cursorVisible: this.#cursorVisible,
        highlight: this.#highlight,
        highlightBackgroundColor: themeSupport.getComputedValue("--color-background"),
        highlightBracketColor: themeSupport.getComputedValue("--sys-color-state-on-header-hover"),
        onPointerDown: this.#onPointerDownBound,
        onPointerUp: this.#onPointerUpBound,
        onCursorMove: this.#onCursorMoveBound,
        onCursorLeave: this.#onCursorLeaveBound
      },
      this.#viewOutput,
      this.contentElement
    );
  }
  enableCreateBreadcrumbsButton() {
    const breadcrumbsElement = this.overviewGrid.enableCreateBreadcrumbsButton();
    breadcrumbsElement.addEventListener("pointerdown", this.onMouseDown.bind(this), true);
    breadcrumbsElement.addEventListener("pointerup", this.onMouseCancel.bind(this), true);
    breadcrumbsElement.addEventListener("pointercancel", this.onMouseCancel.bind(this), true);
    breadcrumbsElement.addEventListener("pointermove", this.onMouseMove.bind(this), true);
    breadcrumbsElement.addEventListener("pointerleave", this.hideCursor.bind(this), true);
  }
  onMouseDown(event) {
    if (!(event.target instanceof HTMLElement)) {
      return;
    }
    event.target.setPointerCapture(event.pointerId);
    this.#onPointerDown();
  }
  onMouseCancel(event) {
    if (!(event.target instanceof HTMLElement)) {
      return;
    }
    if (event.target.hasPointerCapture(event.pointerId)) {
      event.target.releasePointerCapture(event.pointerId);
    }
    this.#onPointerUp();
  }
  onMouseMove(event) {
    if (!(event.target instanceof Element)) {
      return;
    }
    const cursorAreaLeft = this.#viewOutput.cursorAreaLeft?.() ?? 0;
    const offsetLeftRelativeToCursorArea = event.target.getBoundingClientRect().left - cursorAreaLeft;
    this.#onCursorMove(event.offsetX + offsetLeftRelativeToCursorArea);
  }
  #onPointerDown() {
    this.#overviewInfoVisible = false;
    this.overviewInfo.hide();
    this.hasPointer = true;
  }
  #onPointerUp() {
    this.#overviewInfoVisible = true;
    this.overviewInfo.show(this.#viewOutput.cursorAnchorBox?.() ?? null);
    this.hasPointer = false;
  }
  #onCursorMove(position) {
    if (!this.cursorEnabled) {
      return;
    }
    this.cursorPosition = position;
    this.#cursorVisible = true;
    this.requestUpdate();
    const timeInMilliSeconds = this.overviewCalculator.positionToTime(this.cursorPosition);
    const timeWindow = this.overviewGrid.calculateWindowValue();
    if (Trace4.Types.Timing.Milli(timeWindow.rawStartValue) <= timeInMilliSeconds && timeInMilliSeconds <= Trace4.Types.Timing.Milli(timeWindow.rawEndValue)) {
      const timeInMicroSeconds = Trace4.Helpers.Timing.milliToMicro(timeInMilliSeconds);
      this.dispatchEventToListeners("OverviewPaneMouseMove" /* OVERVIEW_PANE_MOUSE_MOVE */, { timeInMicroSeconds });
    } else {
      this.dispatchEventToListeners("OverviewPaneMouseLeave" /* OVERVIEW_PANE_MOUSE_LEAVE */);
    }
    if (!this.hasPointer) {
      void this.updateOverviewInfo();
    }
  }
  async updateOverviewInfo() {
    this.#overviewInfoVisible = true;
    const x = this.cursorPosition;
    const elements = await Promise.all(this.overviewControls.map((control) => control.overviewInfoPromise(x)));
    if (!this.#overviewInfoVisible) {
      return;
    }
    this.#overviewInfoElements = elements.filter((element) => element !== null);
    this.requestUpdate();
    await this.updateComplete;
    if (!this.#overviewInfoVisible) {
      return;
    }
    this.overviewInfo.show(this.#viewOutput.cursorAnchorBox?.() ?? null);
  }
  hideCursor() {
    this.#cursorVisible = false;
    this.#overviewInfoVisible = false;
    this.#overviewInfoElements = [];
    this.requestUpdate();
    this.dispatchEventToListeners("OverviewPaneMouseLeave" /* OVERVIEW_PANE_MOUSE_LEAVE */);
    this.overviewInfo.hide();
  }
  #onThemeChanged() {
    this.scheduleUpdate();
    this.requestUpdate();
  }
  wasShown() {
    super.wasShown();
    const start = TraceBounds.TraceBounds.BoundsManager.instance().state()?.milli.minimapTraceBounds.min;
    const end = TraceBounds.TraceBounds.BoundsManager.instance().state()?.milli.minimapTraceBounds.max;
    this.update(start, end);
    ThemeSupport7.ThemeSupport.instance().addEventListener(
      ThemeSupport7.ThemeChangeEvent.eventName,
      this.#boundOnThemeChanged
    );
    this.requestUpdate();
  }
  willHide() {
    ThemeSupport7.ThemeSupport.instance().removeEventListener(
      ThemeSupport7.ThemeChangeEvent.eventName,
      this.#boundOnThemeChanged
    );
    this.#overviewInfoVisible = false;
    this.overviewInfo.hide();
    super.willHide();
  }
  onResize() {
    const width = this.element.offsetWidth;
    if (width === this.lastWidth) {
      return;
    }
    this.lastWidth = width;
    this.scheduleUpdate();
  }
  setOverviewControls(overviewControls) {
    for (let i = 0; i < this.overviewControls.length; ++i) {
      this.overviewControls[i].dispose();
    }
    for (let i = 0; i < overviewControls.length; ++i) {
      overviewControls[i].setCalculator(this.overviewCalculator);
      overviewControls[i].show(this.overviewGrid.element);
    }
    this.overviewControls = overviewControls;
    this.update();
  }
  set showingScreenshots(isShowing) {
    this.overviewGrid.showingScreenshots = isShowing;
  }
  setBounds(minimumBoundary, maximumBoundary) {
    if (minimumBoundary === this.overviewCalculator.minimumBoundary() && maximumBoundary === this.overviewCalculator.maximumBoundary()) {
      return;
    }
    this.overviewCalculator.setBounds(minimumBoundary, maximumBoundary);
    this.overviewGrid.setResizeEnabled(true);
    this.cursorEnabled = true;
    this.scheduleUpdate(minimumBoundary, maximumBoundary);
  }
  setNavStartTimes(navStartTimes) {
    this.overviewCalculator.setNavStartTimes(navStartTimes);
  }
  scheduleUpdate(start, end) {
    void this.updateThrottler.schedule(async () => {
      this.update(start, end);
    });
  }
  update(start, end) {
    if (this.isHidden()) {
      return;
    }
    this.overviewCalculator.setDisplayWidth(this.overviewGrid.clientWidth());
    for (let i = 0; i < this.overviewControls.length; ++i) {
      this.overviewControls[i].update(start, end);
    }
    this.overviewGrid.updateDividers(this.overviewCalculator);
    this.updateMarkers();
    this.updateWindow();
  }
  setMarkers(markers) {
    this.markers = markers;
  }
  /**
   * Dim the time marker outside the highlight time bounds.
   *
   * @param highlightBounds the time bounds to highlight, if it is empty, it means to highlight everything.
   */
  #dimMarkers(highlightBounds) {
    for (const time of this.markers.keys()) {
      const marker = this.markers.get(time);
      if (!marker) {
        continue;
      }
      const timeInMicroSeconds = Trace4.Helpers.Timing.milliToMicro(Trace4.Types.Timing.Milli(time));
      const dim = highlightBounds && !Trace4.Helpers.Timing.timestampIsInBounds(highlightBounds, timeInMicroSeconds);
      marker.style.filter = `grayscale(${dim ? 1 : 0})`;
    }
  }
  updateMarkers() {
    const filteredMarkers = /* @__PURE__ */ new Map();
    for (const time of this.markers.keys()) {
      const marker = this.markers.get(time);
      const position = Math.round(this.overviewCalculator.computePosition(Trace4.Types.Timing.Milli(time)));
      if (filteredMarkers.has(position)) {
        continue;
      }
      filteredMarkers.set(position, marker);
      marker.style.left = position + "px";
    }
    this.overviewGrid.removeEventDividers();
    this.overviewGrid.addEventDividers([...filteredMarkers.values()]);
  }
  reset() {
    this.windowStartTime = Trace4.Types.Timing.Milli(0);
    this.windowEndTime = Trace4.Types.Timing.Milli(Infinity);
    this.overviewCalculator.reset();
    this.overviewGrid.reset();
    this.overviewGrid.setResizeEnabled(false);
    this.cursorEnabled = false;
    this.hideCursor();
    this.markers = /* @__PURE__ */ new Map();
    for (const control of this.overviewControls) {
      control.reset();
    }
    this.#overviewInfoVisible = false;
    this.#overviewInfoElements = [];
    this.overviewInfo.hide();
    this.scheduleUpdate();
  }
  onClick(event) {
    return this.overviewControls.some((control) => control.onClick(event));
  }
  onBreadcrumbAdded() {
    this.dispatchEventToListeners("OverviewPaneBreadcrumbAdded" /* OVERVIEW_PANE_BREADCRUMB_ADDED */, {
      startTime: Trace4.Types.Timing.Milli(this.windowStartTime),
      endTime: Trace4.Types.Timing.Milli(this.windowEndTime)
    });
  }
  onWindowChanged(event) {
    if (this.muteOnWindowChanged) {
      return;
    }
    if (!this.overviewControls.length) {
      return;
    }
    this.windowStartTime = Trace4.Types.Timing.Milli(
      event.data.rawStartValue === this.overviewCalculator.minimumBoundary() ? 0 : event.data.rawStartValue
    );
    this.windowEndTime = Trace4.Types.Timing.Milli(
      event.data.rawEndValue === this.overviewCalculator.maximumBoundary() ? Infinity : event.data.rawEndValue
    );
    const windowTimes = {
      startTime: Trace4.Types.Timing.Milli(this.windowStartTime),
      endTime: Trace4.Types.Timing.Milli(this.windowEndTime)
    };
    this.dispatchEventToListeners("OverviewPaneWindowChanged" /* OVERVIEW_PANE_WINDOW_CHANGED */, windowTimes);
  }
  setWindowTimes(startTime, endTime) {
    if (startTime === this.windowStartTime && endTime === this.windowEndTime) {
      return;
    }
    this.windowStartTime = startTime;
    this.windowEndTime = endTime;
    this.updateWindow();
  }
  updateWindow() {
    if (!this.overviewControls.length) {
      return;
    }
    const absoluteMin = this.overviewCalculator.minimumBoundary();
    const timeSpan = this.overviewCalculator.maximumBoundary() - absoluteMin;
    const haveRecords = absoluteMin > 0;
    const left = haveRecords && this.windowStartTime ? Math.min((this.windowStartTime - absoluteMin) / timeSpan, 1) : 0;
    const right = haveRecords && this.windowEndTime < Infinity ? (this.windowEndTime - absoluteMin) / timeSpan : 1;
    this.muteOnWindowChanged = true;
    this.overviewGrid.setWindowRatio(left, right);
    this.muteOnWindowChanged = false;
  }
  /**
   * Desaturates the overview outside of the given time bounds.
   *
   * @param bounds the time bounds to keep saturated.
   * @param withBracket whether to draw a bracket above the time bounds.
   */
  highlightBounds(bounds, withBracket) {
    this.#dimMarkers(bounds);
    this.#highlight = {
      left: this.overviewCalculator.computePosition(Trace4.Helpers.Timing.microToMilli(bounds.min)),
      right: this.overviewCalculator.computePosition(Trace4.Helpers.Timing.microToMilli(bounds.max)),
      withBracket
    };
    this.requestUpdate();
  }
  clearBoundsHighlight() {
    this.#dimMarkers();
    this.#highlight = null;
    this.requestUpdate();
  }
};
var Events4 = /* @__PURE__ */ ((Events5) => {
  Events5["OVERVIEW_PANE_WINDOW_CHANGED"] = "OverviewPaneWindowChanged";
  Events5["OVERVIEW_PANE_BREADCRUMB_ADDED"] = "OverviewPaneBreadcrumbAdded";
  Events5["OVERVIEW_PANE_MOUSE_MOVE"] = "OverviewPaneMouseMove";
  Events5["OVERVIEW_PANE_MOUSE_LEAVE"] = "OverviewPaneMouseLeave";
  return Events5;
})(Events4 || {});
var TimelineOverviewBase = class extends UI6.Widget.VBox {
  #calculator;
  canvas;
  #context;
  constructor(elementOrOptions, options) {
    if (elementOrOptions instanceof HTMLElement) {
      super(elementOrOptions, options);
    } else {
      super(elementOrOptions ?? options);
    }
    this.#calculator = null;
    this.canvas = this.element.createChild("canvas", "fill");
    this.#context = this.canvas.getContext("2d");
  }
  width() {
    return this.canvas.width;
  }
  height() {
    return this.canvas.height;
  }
  context() {
    if (!this.#context) {
      throw new Error("Unable to retrieve canvas context");
    }
    return this.#context;
  }
  calculator() {
    return this.#calculator;
  }
  update() {
    throw new Error("Not implemented");
  }
  dispose() {
    this.detach();
  }
  reset() {
  }
  async overviewInfoPromise(_x) {
    return null;
  }
  setCalculator(calculator) {
    this.#calculator = calculator;
  }
  onClick(_event) {
    return false;
  }
  resetCanvas() {
    if (this.element.clientWidth) {
      this.setCanvasSize(this.element.clientWidth, this.element.clientHeight);
    }
  }
  setCanvasSize(width, height) {
    this.canvas.width = width * window.devicePixelRatio;
    this.canvas.height = height * window.devicePixelRatio;
  }
};
var OverviewInfo = class {
  #glassPane;
  contentRoot;
  constructor() {
    this.#glassPane = new UI6.GlassPane.GlassPane();
    this.#glassPane.setPointerEventsBehavior(UI6.GlassPane.PointerEventsBehavior.PIERCE_CONTENTS);
    this.#glassPane.setMarginBehavior(UI6.GlassPane.MarginBehavior.DEFAULT_MARGIN);
    this.#glassPane.setSizeBehavior(UI6.GlassPane.SizeBehavior.MEASURE_CONTENT);
    this.contentRoot = UI6.UIUtils.createShadowRootWithCoreStyles(
      this.#glassPane.contentElement,
      { cssFile: timelineOverviewInfo_css_default }
    );
  }
  show(anchorBox) {
    this.#glassPane.setContentAnchorBox(anchorBox);
    if (this.#glassPane.isHidden()) {
      this.#glassPane.show(window.document);
    }
  }
  hide() {
    this.#glassPane.hide();
  }
};
export {
  ChartViewport_exports as ChartViewport,
  FilmStripView_exports as FilmStripView,
  FlameChart_exports as FlameChart,
  Font_exports as Font,
  GCActionDelegate_exports as GCActionDelegate,
  LineLevelProfile_exports as LineLevelProfile,
  NetworkPriorities_exports as NetworkPriorities,
  OverviewGrid_exports as OverviewGrid,
  PieChart_exports as PieChart,
  TimelineGrid_exports as TimelineGrid,
  TimelineOverviewCalculator_exports as TimelineOverviewCalculator,
  TimelineOverviewPane_exports as TimelineOverviewPane
};
//# sourceMappingURL=perf_ui.js.map

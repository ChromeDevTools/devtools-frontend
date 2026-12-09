// Copyright 2013 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

/* eslint-disable @devtools/no-imperative-dom-api */

import * as Common from '../../../../core/common/common.js';
import * as Host from '../../../../core/host/host.js';
import * as i18n from '../../../../core/i18n/i18n.js';
import * as Platform from '../../../../core/platform/platform.js';
import type * as NetworkTimeCalculator from '../../../../models/network_time_calculator/network_time_calculator.js';
import * as Trace from '../../../../models/trace/trace.js';
import * as VisualLogging from '../../../../ui/visual_logging/visual_logging.js';
import * as Buttons from '../../../components/buttons/buttons.js';
import {html, nothing, render, type TemplateResult} from '../../../lit/lit.js';
import * as UI from '../../legacy.js';
import * as ThemeSupport from '../../theme_support/theme_support.js';

import {drawExpansionArrow, drawIcon, horizontalLine} from './CanvasHelper.js';
import {ChartViewport, type ChartViewportDelegate} from './ChartViewport.js';
import flameChartStyles from './flameChart.css.js';
import {DEFAULT_FONT_SIZE, getFontFamilyForCanvas} from './Font.js';
import {TimelineGrid} from './TimelineGrid.js';

/**
 * Set as the `details` value on the fake context menu event we dispatch to
 * trigger a context menu on an event on a keyboard space key press.
 * {@link FlameChart.onContextMenu} for more details and explanation.
 */
const KEYBOARD_FAKED_CONTEXT_MENU_DETAIL = -1;

/**
 * The adjustments needed for the subtitle font (based off of the default font).
 */
const SUBTITLE_FONT_SIZE_AND_STYLE = 'italic 10px';

const UIStrings = {
  /**
   * @description Accessible announcement when an event is selected by tabbing into a group in the flame chart.
   * @example {Paint} PH1
   * @example {Main thread} PH2
   */
  eventSelectedFromGroup: 'Selected a {PH1} event within {PH2}. Press Enter to focus this event.',
  /**
   * @description Accessible name for the flame chart canvas.
   */
  flameChart: 'Flame chart',
  /**
   * @description Accessible announcement when hovering over a group in the flame chart.
   * @example {Network} PH1
   */
  sHovered: '{PH1} hovered',
  /**
   * @description Accessible announcement when selecting a group in the flame chart.
   * @example {Network} PH1
   */
  sSelected: '{PH1} selected',
  /**
   * @description Accessible announcement when expanding a group in the flame chart.
   * @example {Network} PH1
   */
  sExpanded: '{PH1} expanded',
  /**
   * @description Accessible announcement when collapsing a group in the flame chart.
   * @example {Network} PH1
   */
  sCollapsed: '{PH1} collapsed',
  /**
   * @description Context menu option to add a label annotation to an entry in the flame chart.
   */
  labelEntry: 'Label entry',
  /**
   * @description Context menu option to add a link annotation between entries in the flame chart.
   */
  linkEntries: 'Link entries',
  /**
   * @description Context menu option to enter track configuration mode in the flame chart.
   */
  enterTrackConfigurationMode: 'Configure tracks',
  /**
   * @description Context menu option to exit track configuration mode in the flame chart.
   */
  exitTrackConfigurationMode: 'Finish configuring tracks',
  /**
   * @description Context menu option to copy the track name in the flame chart.
   */
  copyTrackName: 'Copy track name',
  /**
   * @description Context menu option to copy the track URL in the flame chart.
   */
  copyTrackUrl: 'Copy track URL',
} as const;
const str_ = i18n.i18n.registerUIStrings('ui/legacy/components/perf_ui/FlameChart.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);

/**
 * The expansion arrow is drawn from the center, so the indent is in fact the center of the arrow.
 * See `drawExpansionArrow` function to understand how we draw the arrow.
 * |headerLeftPadding|Arrow|
 * |expansionArrowIndent|
 *
 * When we are in edit mode, we render 3 icons to the left of the track's title.
 * When we are in normal mode, there are no icons to the left of the track's title.
 **/

// Placed to the left of the track header.
const HEADER_LEFT_PADDING = 6;
export const ARROW_SIDE = 8;

const EXPANSION_ARROW_INDENT = HEADER_LEFT_PADDING + ARROW_SIDE / 2;
const HEADER_LABEL_X_PADDING = 3;
const HEADER_LABEL_Y_PADDING = 2;
const PADDING_BETWEEN_TITLE_AND_SUBTITLE = 6;

/** The width of each of the edit mode icons. **/
export const EDIT_ICON_WIDTH = 16;
// This gap might seem quite small - but the icons themselves have some
// whitespace either side, so we don't need a huge gap.
const GAP_BETWEEN_EDIT_ICONS = 3;
// The UP icon is first, and is rendered in from the left just as the track text.
const UP_ICON_LEFT = HEADER_LEFT_PADDING;
// The DOWN icon is after the UP icon, hence we take the up icon's position,
// add its width and then the gap between them.
const DOWN_ICON_LEFT = UP_ICON_LEFT + EDIT_ICON_WIDTH + GAP_BETWEEN_EDIT_ICONS;
// The HIDE icon is after the DOWN icon, hence we take the up icon's position,
// add its width and then the gap between them.
const HIDE_ICON_LEFT = DOWN_ICON_LEFT + EDIT_ICON_WIDTH + GAP_BETWEEN_EDIT_ICONS;

// Represents the total width taken by the 3 icons (up, down, hide/show, and
// the gap between them.)
// We calculate this by taking the space to the left of the hide icon (which
// encompasses UP/DOWN icons), adding on the width of the HIDE icon, and then a
// bit of extra padding.
const EDIT_MODE_TOTAL_ICON_WIDTH = HIDE_ICON_LEFT + EDIT_ICON_WIDTH + GAP_BETWEEN_EDIT_ICONS;

// These are copied from front_end/images/*.svg, because we need to draw them with canvas.
// arrow-up.svg
const moveUpIconPath = 'M9.25 17V5.875L7.062 8.062L6 7L10 3L14 7L12.938 8.062L10.75 5.875V17H9.25Z';
// arrow-down.svg
const moveDownIconPath = 'M9.25 3V14.125L7.062 11.938L6 13L10 17L14 13L12.938 11.938L10.75 14.125V3H9.25Z';
// eye-crossed.svg
const hideIconPath =
    'M13.2708 11.1459L11.9792 9.85419C12.0347 9.32641 11.875 8.87155 11.5 8.4896C11.125 8.10766 10.6736 7.94446 10.1458 8.00002L8.85417 6.70835C9.03472 6.63891 9.22222 6.58683 9.41667 6.5521C9.61111 6.51738 9.80556 6.50002 10 6.50002C10.9722 6.50002 11.7986 6.8403 12.4792 7.52085C13.1597 8.20141 13.5 9.0278 13.5 10C13.5 10.1945 13.4826 10.3889 13.4479 10.5834C13.4132 10.7778 13.3542 10.9653 13.2708 11.1459ZM16.0417 13.9167L14.9583 12.8334C15.4583 12.4445 15.9132 12.0174 16.3229 11.5521C16.7326 11.0868 17.0764 10.5695 17.3542 10C16.6736 8.59724 15.6701 7.49655 14.3438 6.69794C13.0174 5.89933 11.5694 5.50002 10 5.50002C9.63889 5.50002 9.28472 5.52085 8.9375 5.56252C8.59028 5.60419 8.25 5.67363 7.91667 5.77085L6.70833 4.56252C7.23611 4.35419 7.77431 4.20835 8.32292 4.12502C8.87153 4.04169 9.43056 4.00002 10 4.00002C11.9861 4.00002 13.8021 4.53821 15.4479 5.6146C17.0938 6.69099 18.2778 8.1528 19 10C18.6944 10.7917 18.2882 11.5104 17.7813 12.1563C17.2743 12.8021 16.6944 13.3889 16.0417 13.9167ZM16 18.125L13.2917 15.4167C12.7639 15.6111 12.2257 15.757 11.6771 15.8542C11.1285 15.9514 10.5694 16 10 16C8.01389 16 6.19792 15.4618 4.55208 14.3854C2.90625 13.309 1.72222 11.8472 1 10C1.30556 9.20835 1.70833 8.48613 2.20833 7.83335C2.70833 7.18058 3.29167 6.5903 3.95833 6.06252L1.875 3.97919L2.9375 2.91669L17.0625 17.0625L16 18.125ZM5.02083 7.14585C4.53472 7.53474 4.08333 7.96183 3.66667 8.4271C3.25 8.89238 2.90972 9.41669 2.64583 10C3.32639 11.4028 4.32986 12.5035 5.65625 13.3021C6.98264 14.1007 8.43056 14.5 10 14.5C10.3611 14.5 10.7153 14.4757 11.0625 14.4271C11.4097 14.3785 11.7569 14.3125 12.1042 14.2292L11.1667 13.2917C10.9722 13.3611 10.7778 13.4132 10.5833 13.4479C10.3889 13.4827 10.1944 13.5 10 13.5C9.02778 13.5 8.20139 13.1597 7.52083 12.4792C6.84028 11.7986 6.5 10.9722 6.5 10C6.5 9.80558 6.52431 9.61113 6.57292 9.41669C6.62153 9.22224 6.66667 9.0278 6.70833 8.83335L5.02083 7.14585Z';
// eye.svg
const showIconPath =
    'M10 13.5C10.972 13.5 11.7983 13.1597 12.479 12.479C13.1597 11.7983 13.5 10.972 13.5 10C13.5 9.028 13.1597 8.20167 12.479 7.521C11.7983 6.84033 10.972 6.5 10 6.5C9.028 6.5 8.20167 6.84033 7.521 7.521C6.84033 8.20167 6.5 9.028 6.5 10C6.5 10.972 6.84033 11.7983 7.521 12.479C8.20167 13.1597 9.028 13.5 10 13.5ZM10 12C9.44467 12 8.97233 11.8057 8.583 11.417C8.19433 11.0277 8 10.5553 8 10C8 9.44467 8.19433 8.97233 8.583 8.583C8.97233 8.19433 9.44467 8 10 8C10.5553 8 11.0277 8.19433 11.417 8.583C11.8057 8.97233 12 9.44467 12 10C12 10.5553 11.8057 11.0277 11.417 11.417C11.0277 11.8057 10.5553 12 10 12ZM10 16C8.014 16 6.20833 15.455 4.583 14.365C2.95833 13.2743 1.764 11.8193 1 10C1.764 8.18067 2.95833 6.72567 4.583 5.635C6.20833 4.545 8.014 4 10 4C11.986 4 13.7917 4.545 15.417 5.635C17.0417 6.72567 18.236 8.18067 19 10C18.236 11.8193 17.0417 13.2743 15.417 14.365C13.7917 15.455 11.986 16 10 16ZM10 14.5C11.5553 14.5 12.9927 14.0973 14.312 13.292C15.632 12.486 16.646 11.3887 17.354 10C16.646 8.61133 15.632 7.514 14.312 6.708C12.9927 5.90267 11.5553 5.5 10 5.5C8.44467 5.5 7.00733 5.90267 5.688 6.708C4.368 7.514 3.354 8.61133 2.646 10C3.354 11.3887 4.368 12.486 5.688 13.292C7.00733 14.0973 8.44467 14.5 10 14.5Z';

/** export for test. **/
export const enum HoverType {
  TRACK_CONFIG_UP_BUTTON = 'TRACK_CONFIG_UP_BUTTON',
  TRACK_CONFIG_DOWN_BUTTON = 'TRACK_CONFIG_DOWN_BUTTON',
  TRACK_CONFIG_HIDE_BUTTON = 'TRACK_CONFIG_HIDE_BUTTON',
  TRACK_CONFIG_SHOW_BUTTON = 'TRACK_CONFIG_SHOW_BUTTON',
  INSIDE_TRACK_HEADER = 'INSIDE_TRACK_HEADER',
  INSIDE_TRACK = 'INSIDE_TRACK',
  OUTSIDE_TRACKS = 'OUTSIDE_TRACKS',
  ERROR = 'ERROR',
}

export const enum GroupCollapsibleState {
  ALWAYS = 0,
  NEVER = 1,
  IF_MULTI_ROW = 2,
}

export interface FlameChartDelegate {
  windowChanged(_startTime: number, _endTime: number, _animate: boolean): void;
  updateRangeSelection(_startTime: number, _endTime: number): void;
  updateSelectedGroup(_flameChart: FlameChart, _group: Group|null): void;
  /**
   * Returns the element that the FlameChart has been rendered into. Used to
   * provide element references for attaching to Visual Element logs.
   */
  containingElement?: () => HTMLElement;
}

interface PopoverState {
  // Index of the last entry the popover was shown over.
  entryIndex: number|null;
  // Index of the last group the popover was shown over.
  groupIndex: number;
  hiddenEntriesPopover: boolean;
}
interface GroupTreeNode {
  index: number;
  nestingLevel: number;
  startLevel: number;
  endLevel: number;
  // The order in children is the visible order of them.
  children: GroupTreeNode[];
}

export interface OptionalFlameChartConfig {
  /**
   * The FlameChart will highlight the entry that is selected by default. In
   * some cases (Performance Panel) we manage this ourselves with the Overlays
   * system, so we disable the built in one.
   */
  selectedElementOutline?: boolean;
  /**
   * The element to use when populating and positioning the mouse tooltip.
   */
  tooltipElement?: HTMLElement;
  /**
   * Used to disable the cursor element in ChartViewport and instead use the new overlays system.
   */
  useOverlaysForCursorRuler?: boolean;

  /**
   * If provided, this will add a VE Logging context to the canvas to log visibility and hovers.
   */
  canvasVELogContext?: string;
}

export const enum FilterAction {
  MERGE_FUNCTION = 'MERGE_FUNCTION',
  COLLAPSE_FUNCTION = 'COLLAPSE_FUNCTION',
  COLLAPSE_REPEATING_DESCENDANTS = 'COLLAPSE_REPEATING_DESCENDANTS',
  RESET_CHILDREN = 'RESET_CHILDREN',
  UNDO_ALL_ACTIONS = 'UNDO_ALL_ACTIONS',
}

export interface UserFilterAction {
  type: FilterAction;
  entry: Trace.Types.Events.Event;
}

/** Object used to indicate to the Context Menu if an action is possible on the selected entry. **/
export interface PossibleFilterActions {
  [FilterAction.MERGE_FUNCTION]: boolean;
  [FilterAction.COLLAPSE_FUNCTION]: boolean;
  [FilterAction.COLLAPSE_REPEATING_DESCENDANTS]: boolean;
  [FilterAction.RESET_CHILDREN]: boolean;
  [FilterAction.UNDO_ALL_ACTIONS]: boolean;
}

export interface PositionOverride {
  x: number;
  width: number;
  /** The z index of this entry. Use -1 if placing it underneath other entries. A z of 0 is assumed, otherwise, much like CSS's z-index */
  z?: number;
}

export type DrawOverride = (context: CanvasRenderingContext2D, x: number, y: number, width: number, height: number,
                            timeToPosition: (time: number) => number, transformColor: (color: string) => string) =>
    PositionOverride;

const FlameChartBase: Common.ObjectWrapper.EventMixin<EventTypes, typeof UI.Widget.VBox> =
    Common.ObjectWrapper.eventMixin(
        UI.Widget.VBox,
    );

export class FlameChart extends FlameChartBase implements NetworkTimeCalculator.Calculator, ChartViewportDelegate {
  private flameChartDelegate: FlameChartDelegate;
  private chartViewport: ChartViewport;
  #dataProvider: FlameChartDataProvider;
  #windowTimes?: {min: number, max: number, animate?: boolean};
  private candyStripePattern: CanvasPattern|null;
  private candyStripePatternGray: CanvasPattern|null;
  private contextMenu?: UI.ContextMenu.ContextMenu;
  private viewportElement: HTMLElement;
  private canvas: HTMLCanvasElement;
  private context: CanvasRenderingContext2D;
  private popoverElement: HTMLElement;
  private readonly markerHighlighElement: HTMLElement;
  readonly highlightElement: HTMLElement;
  readonly revealDescendantsArrowHighlightElement: HTMLElement;
  private readonly selectedElement: HTMLElement|null = null;
  private rulerEnabled: boolean;
  private barHeight: number;
  // Additional space around an entry that is added for operations with entry.
  // It allows for less pecision while selecting/hovering over an entry.
  private hitMarginPx: number;
  private textBaseline: number;
  private textPadding: number;
  private highlightedMarkerIndex: number;
  /**
   * The index of the entry that's hovered (typically), or focused because of searchResult or other reasons.focused via searchResults, or focused by other means.
   * Updated as the cursor moves. Meanwhile `selectedEntryIndex` is the entry that's been clicked.
   **/
  private highlightedEntryIndex: number;
  /**
   * Represents the index of the entry that is selected. For an entry to be
   * selected, it has to be clicked by the user (generally).
   **/
  private selectedEntryIndex: number;
  private rawTimelineDataLength: number;
  private readonly markerPositions: Map<number, PositionOverride>;
  private readonly customDrawnPositions: Map<number, PositionOverride>;
  private lastMouseOffsetX: number;
  private selectedGroupIndex: number;
  private keyboardFocusedGroup: number;
  offsetWidth!: number;
  private offsetHeight!: number;
  private dragStartX!: number;
  private dragStartY!: number;
  private lastMouseOffsetY!: number;
  #minimumBoundary!: number;
  private maxDragOffset!: number;
  private timelineLevels?: number[][]|null;
  private visibleLevelOffsets?: Uint32Array|null;
  private visibleLevels?: boolean[]|null;
  private visibleLevelHeights?: Uint32Array;
  private groupOffsets?: Uint32Array|null;
  private rawTimelineData?: FlameChartTimelineData|null;
  private forceDecorationCache?: boolean[]|null;
  private entryColorsCache?: string[]|null;
  private colorDimmingCache = new Map<string, string>();
  private totalTime?: number;
  private lastPopoverState: PopoverState;

  private dimIndices?: Uint8Array|null;
  /** When true, all undimmed entries are outlined. When an array, only those indices are outlined (if not dimmed). */
  private dimShouldOutlineUndimmedEntries: boolean|Uint8Array = false;

  #tooltipPopoverYAdjustment = 0;

  #font: string;
  #subtitleFont: string;
  #groupTreeRoot?: GroupTreeNode|null;
  #searchResultEntryIndex: number|null = null;
  #inTrackConfigEditMode = false;
  #linkSelectionAnnotationIsInProgress = false;

  // Stored because we cache this value to save extra lookups and layoffs.
  #canvasBoundingClientRect: DOMRect|null = null;
  #selectedElementOutlineEnabled = true;

  #indexToDrawOverride = new Map<number, DrawOverride>();
  #persistedGroupConfig: PersistedGroupConfig[]|null = null;
  /**
   * Caches the middle-truncated display names of track header labels to avoid recalculating
   * truncation during draw operations. The cache is invalidated when the panel is resized,
   * when track configuration edit mode is toggled, or when the trace data is reset.
   *
   * The `names` map uses the static `groupIndex` (which is invariant to track reordering)
   * as the key, and maps it to the truncated string drawn on the canvas.
   */
  #urlTruncations = {
    names: new Map<number, string>(),
    lastWidth: 0,
  };
  /**
   * Caches entry titles keyed by entry index.
   * Stores `rawText` (untruncated title capped at 200 graphemes, or null), `fullWidth` (measured pixel
   * width of `rawText`), `width` (last truncated bar width in pixels), and `text` (trimmed string or null).
   */
  #entryTitleCache = new Map<number, {
    rawText: string | null,
    fullWidth: number,
    width: number,
    text: string|null,
  }>();
  /**
   * Tracks the previous canvas backing store and style layout properties.
   * Backing store dimensions and CSS layout properties are updated independently to avoid reallocating
   * GPU buffers during panning while keeping CSS dimensions in sync when browser zoom changes.
   */
  #lastCanvasDimensions = {
    dpr: 0,
    styleWidth: 0,
    styleHeight: 0,
  };
  readonly #boundOnThemeChanged = this.#onThemeChanged.bind(this);

  constructor(dataProvider: FlameChartDataProvider, flameChartDelegate: FlameChartDelegate,
              optionalConfig: OptionalFlameChartConfig = {}, element?: HTMLElement) {
    super(element, {useShadowDom: true});
    this.#font = `${DEFAULT_FONT_SIZE} ${getFontFamilyForCanvas()}`;
    this.#subtitleFont = `${SUBTITLE_FONT_SIZE_AND_STYLE} ${getFontFamilyForCanvas()}`;
    this.registerRequiredCSS(flameChartStyles);
    this.registerRequiredCSS(UI.inspectorCommonStyles);

    this.contentElement.classList.add('flame-chart-main-pane');
    if (typeof optionalConfig.selectedElementOutline === 'boolean') {
      this.#selectedElementOutlineEnabled = optionalConfig.selectedElementOutline;
    }

    this.flameChartDelegate = flameChartDelegate;

    // The ChartViewport has its own built-in ruler for when the user holds
    // shift and moves the mouse. We want to disable that if we are within the
    // performance panel where we use overlays, but enable it otherwise.
    let enableCursorElement = true;
    if (typeof optionalConfig.useOverlaysForCursorRuler === 'boolean') {
      enableCursorElement = !optionalConfig.useOverlaysForCursorRuler;
    }
    this.chartViewport = new ChartViewport(this, {
      enableCursorElement,
    });
    this.chartViewport.show(this.contentElement);

    this.#dataProvider = dataProvider;

    // Children of the ChartViewport's element are slotted into its viewport.
    this.viewportElement = this.chartViewport.element;
    this.canvas = this.viewportElement.createChild('canvas', 'fill');
    if (optionalConfig.canvasVELogContext) {
      const context = VisualLogging.canvas(optionalConfig.canvasVELogContext).track({
        click: true,
        drag: true,
        hover: true,
      });
      this.canvas.setAttribute('jslog', `${context}`);
    }
    this.context = this.canvas.getContext('2d') as CanvasRenderingContext2D;
    this.candyStripePattern = this.candyStripePatternGray = null;

    this.canvas.tabIndex = 0;
    UI.ARIAUtils.setLabel(this.canvas, i18nString(UIStrings.flameChart));
    UI.ARIAUtils.markAsTree(this.canvas);
    this.setDefaultFocusedElement(this.canvas);
    this.canvas.classList.add('flame-chart-canvas');
    this.canvas.addEventListener('mousemove', this.onMouseMove.bind(this), false);
    this.canvas.addEventListener('mouseout', this.onMouseOut.bind(this), false);
    this.canvas.addEventListener('click', this.onClick.bind(this), false);
    this.canvas.addEventListener('dblclick', this.#onDblClick.bind(this), false);
    this.canvas.addEventListener('keydown', this.onKeyDown.bind(this), false);
    this.canvas.addEventListener('contextmenu', this.onContextMenu.bind(this), false);

    this.popoverElement =
        optionalConfig.tooltipElement || this.viewportElement.createChild('div', 'flame-chart-entry-info');
    this.markerHighlighElement = this.viewportElement.createChild('div', 'flame-chart-marker-highlight-element');
    this.highlightElement = this.viewportElement.createChild('div', 'flame-chart-highlight-element');
    this.revealDescendantsArrowHighlightElement =
        this.viewportElement.createChild('div', 'reveal-descendants-arrow-highlight-element');

    if (this.#selectedElementOutlineEnabled) {
      this.selectedElement = this.viewportElement.createChild('div', 'flame-chart-selected-element');
    }

    this.canvas.addEventListener('focus', () => {
      this.dispatchEventToListeners(Events.CANVAS_FOCUSED);
    }, false);

    UI.UIUtils.installDragHandle(this.viewportElement, this.startDragging.bind(this), this.dragging.bind(this),
                                 this.endDragging.bind(this), null);

    this.rulerEnabled = true;
    this.barHeight = 17;
    this.hitMarginPx = 3;
    this.textBaseline = 5;
    this.textPadding = 5;
    this.chartViewport.setWindowTimes(dataProvider.minimumBoundary(),
                                      dataProvider.minimumBoundary() + dataProvider.totalTime());

    this.highlightedMarkerIndex = -1;
    this.highlightedEntryIndex = -1;
    this.selectedEntryIndex = -1;
    this.#searchResultEntryIndex = null;
    this.rawTimelineDataLength = 0;
    this.markerPositions = new Map();
    this.customDrawnPositions = new Map();

    this.lastMouseOffsetX = 0;
    this.selectedGroupIndex = -1;
    this.lastPopoverState = {
      entryIndex: -1,
      groupIndex: -1,
      hiddenEntriesPopover: false,
    };

    // Keyboard focused group is used to navigate groups irrespective of whether they are selectable or not
    this.keyboardFocusedGroup = -1;
  }

  #onThemeChanged(): void {
    // Clear title cache because theme changes can alter font families and metrics,
    // invalidating previously measured middle-truncated text.
    this.#entryTitleCache.clear();
    this.scheduleUpdate();
  }

  override wasShown(): void {
    super.wasShown();
    ThemeSupport.ThemeSupport.instance().addEventListener(ThemeSupport.ThemeChangeEvent.eventName,
                                                          this.#boundOnThemeChanged);
  }

  override willHide(): void {
    ThemeSupport.ThemeSupport.instance().removeEventListener(ThemeSupport.ThemeChangeEvent.eventName,
                                                             this.#boundOnThemeChanged);
    this.hideHighlight();
    super.willHide();
  }

  canvasBoundingClientRect(): DOMRect|null {
    // If we have a rect already, and it has width & height, use it by default.
    // The reason we check the dimensions is because otherwise if this method was
    // called before the FlameChart was fully rendered it might have been
    // calculated with a width or height of 0, and that is clearly incorrect.
    if (this.#canvasBoundingClientRect && this.#canvasBoundingClientRect.width > 0 &&
        this.#canvasBoundingClientRect.height > 0) {
      return this.#canvasBoundingClientRect;
    }
    this.#canvasBoundingClientRect = this.canvas.getBoundingClientRect();
    return this.#canvasBoundingClientRect;
  }

  verticalScrollBarVisible(): boolean {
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
  setTooltipYPixelAdjustment(y: number): void {
    if (y === this.#tooltipPopoverYAdjustment) {
      return;
    }

    this.#tooltipPopoverYAdjustment = y;
    // Reposition the popover if it has any children (otherwise it is not visible)
    if (this.popoverElement.children.length) {
      this.updatePopoverOffset();
    }
  }

  setBarHeight(value: number): void {
    this.barHeight = value;
  }

  setTextBaseline(value: number): void {
    this.textBaseline = value;
  }

  setTextPadding(value: number): void {
    this.textPadding = value;
  }

  enableRuler(enable: boolean): void {
    this.rulerEnabled = enable;
  }

  alwaysShowVerticalScroll(): void {
    this.chartViewport.alwaysShowVerticalScroll();
  }

  disableRangeSelection(): void {
    this.chartViewport.disableRangeSelection();
  }

  get dataProvider(): FlameChartDataProvider {
    return this.#dataProvider;
  }

  set dataProvider(dataProvider: FlameChartDataProvider) {
    this.setDataProvider(dataProvider);
  }

  setDataProvider(dataProvider: FlameChartDataProvider): void {
    if (this.#dataProvider === dataProvider) {
      return;
    }
    this.#dataProvider = dataProvider;
    this.reset();
    if (this.#windowTimes) {
      this.chartViewport.setWindowTimes(this.#windowTimes.min, this.#windowTimes.max, this.#windowTimes.animate);
    } else {
      this.chartViewport.setWindowTimes(dataProvider.minimumBoundary(),
                                        dataProvider.minimumBoundary() + dataProvider.totalTime());
    }
    this.scheduleUpdate();
  }

  get delegate(): FlameChartDelegate {
    return this.flameChartDelegate;
  }

  set delegate(flameChartDelegate: FlameChartDelegate) {
    this.setDelegate(flameChartDelegate);
  }

  setDelegate(flameChartDelegate: FlameChartDelegate): void {
    this.flameChartDelegate = flameChartDelegate;
  }

  #shouldDimEvent(entryIndex: number): boolean {
    if (this.dimIndices) {
      return this.dimIndices[entryIndex] !== 0;
    }

    return false;
  }

  /**
   * Returns true only if dimming is active, but not for this specific entry.
   * Also checks `dimShouldOutlineUndimmedEntries`.
   */
  #shouldOutlineEvent(entryIndex: number): boolean {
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
  #createTypedIndexArray(indices: number[], inclusive: boolean): Uint8Array {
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

  enableDimming(entryIndices: number[], inclusive: boolean, outline: boolean|number[]): void {
    this.dimIndices = this.#createTypedIndexArray(entryIndices, inclusive);
    this.dimShouldOutlineUndimmedEntries =
        Array.isArray(outline) ? this.#createTypedIndexArray(outline, true) : outline;

    this.draw();
  }

  disableDimming(): void {
    this.dimIndices = null;
    this.dimShouldOutlineUndimmedEntries = false;

    this.draw();
  }

  isDimming(): boolean {
    return Boolean(this.dimIndices);
  }

  #transformColor(entryIndex: number, color: string): string {
    if (!color) {
      return '';
    }

    if (this.#shouldDimEvent(entryIndex)) {
      let dimmed = this.colorDimmingCache.get(color);
      if (dimmed) {
        return dimmed;
      }

      const parsedColor = Common.Color.parse(color);
      dimmed = parsedColor ? parsedColor.asLegacyColor().grayscale().asString() : 'lightgrey';
      this.colorDimmingCache.set(color, dimmed);
      return dimmed;
    }

    return color;
  }

  getColorForEntry(entryIndex: number): string {
    if (!this.entryColorsCache) {
      return '';
    }

    return this.#transformColor(entryIndex, this.entryColorsCache[entryIndex]);
  }

  highlightEntry(entryIndex: number): void {
    if (this.highlightedEntryIndex === entryIndex) {
      return;
    }
    if (!this.dataProvider.entryColor(entryIndex)) {
      return;
    }
    this.highlightedEntryIndex = entryIndex;
    this.updateElementPosition(this.highlightElement, this.highlightedEntryIndex);
    this.dispatchEventToListeners(Events.ENTRY_HOVERED, entryIndex);
  }

  hideHighlight(): void {
    if (this.#searchResultEntryIndex === null) {
      this.#renderPopover(nothing);
      this.lastPopoverState = {
        entryIndex: -1,
        groupIndex: -1,
        hiddenEntriesPopover: false,
      };
    }
    if (this.highlightedEntryIndex === -1) {
      return;
    }
    this.highlightedEntryIndex = -1;
    this.updateElementPosition(this.highlightElement, this.highlightedEntryIndex);
    this.dispatchEventToListeners(Events.ENTRY_HOVERED, -1);
  }

  private createCandyStripePattern(color: string): CanvasPattern {
    // Set the candy stripe pattern to 17px so it repeats well.
    const size = 17;
    const candyStripeCanvas = document.createElement('canvas');
    candyStripeCanvas.width = size;
    candyStripeCanvas.height = size;
    const ctx = candyStripeCanvas.getContext('2d', {willReadFrequently: true}) as CanvasRenderingContext2D;

    // Rotate the stripe by 45deg to the right.
    ctx.translate(size * 0.5, size * 0.5);
    ctx.rotate(Math.PI * 0.25);
    ctx.translate(-size * 0.5, -size * 0.5);

    ctx.fillStyle = color;
    for (let x = -size; x < size * 2; x += 3) {
      ctx.fillRect(x, -size, 1, size * 3);
    }
    // Because we're using a canvas, we know createPattern won't return null
    // https://html.spec.whatwg.org/multipage/canvas.html#dom-context-2d-createpattern-dev
    return ctx.createPattern(candyStripeCanvas, 'repeat') as CanvasPattern;
  }

  /**
   * Synchronizes canvas backing store resolution and CSS layout dimensions with the current container size and device pixel ratio.
   * Backing store dimensions and CSS layout properties are updated independently to avoid reallocating GPU buffers during panning
   * while keeping CSS dimensions in sync when browser zoom changes.
   */
  private resetCanvas(): void {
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

  viewportDragStarted(): void {
    // Clear the hover cursor so that the viewport's panning cursor shows.
    this.viewportElement.style.cursor = '';
  }

  windowChanged(startTime: number, endTime: number, animate: boolean): void {
    this.flameChartDelegate.windowChanged(startTime, endTime, animate);
  }

  updateRangeSelection(startTime: number, endTime: number): void {
    this.flameChartDelegate.updateRangeSelection(startTime, endTime);
  }

  setSize(width: number, height: number): void {
    this.offsetWidth = width;
    this.offsetHeight = height;
  }

  private startDragging(event: MouseEvent): boolean {
    this.hideHighlight();
    this.maxDragOffset = 0;
    this.dragStartX = event.pageX;
    this.dragStartY = event.pageY;
    return true;
  }

  private dragging(event: MouseEvent): void {
    const dx = event.pageX - this.dragStartX;
    const dy = event.pageY - this.dragStartY;
    this.maxDragOffset = Math.max(this.maxDragOffset, Math.sqrt(dx * dx + dy * dy));
  }

  private endDragging(_event: MouseEvent): void {
    this.updateHighlight();
  }

  timelineData(rebuild?: boolean): FlameChartTimelineData|null {
    if (!this.dataProvider) {
      return null;
    }

    const timelineData = this.dataProvider.timelineData(rebuild);
    if (timelineData !== this.rawTimelineData ||
        (timelineData && timelineData.entryStartTimes.length !== this.rawTimelineDataLength)) {
      this.processTimelineData(timelineData);
    }
    return this.rawTimelineData || null;
  }

  revealEntryVertically(entryIndex: number): void {
    const timelineData = this.timelineData();
    if (!timelineData) {
      return;
    }
    const level = timelineData.entryLevels[entryIndex];
    this.chartViewport.setScrollOffset(this.levelToOffset(level), this.levelHeight(level), true);
  }

  revealEntry(entryIndex: number): void {
    const timelineData = this.timelineData();
    if (!timelineData) {
      return;
    }
    const timeLeft = this.chartViewport.windowLeftTime();
    const timeRight = this.chartViewport.windowRightTime();
    const entryStartTime = timelineData.entryStartTimes[entryIndex];
    let entryTotalTime = timelineData.entryTotalTimes[entryIndex];
    // Marker entries have NaN durations; for the sake of the reveal logic
    // let's pretend they have a 1ms duration so we can calculate a reasonable
    // time window to reveal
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
      this.windowChanged(timeLeft - delta, timeRight - delta, /* animate */ true);
    } else if (timeRight < entryStartTime) {
      const delta = entryStartTime - timeRight + minEntryTimeWindow;
      this.windowChanged(timeLeft + delta, timeRight + delta, /* animate */ true);
    }
  }

  setWindowTimes(startTime: number, endTime: number, animate?: boolean): void {
    this.chartViewport.setWindowTimes(startTime, endTime, animate);
    this.updateHighlight();
  }

  get windowTimes(): {min: number, max: number, animate?: boolean} {
    return {
      min: this.minimumBoundary(),
      max: this.maximumBoundary(),
    };
  }

  set windowTimes(windowTimes: {min: number, max: number, animate?: boolean}) {
    this.#windowTimes = windowTimes;
    this.setWindowTimes(windowTimes.min, windowTimes.max, windowTimes.animate);
  }

  override performUpdate(): void {
    this.update();
  }

  /**
   * Handle the mouse move event. The handle priority will be:
   *   1. Track configuration icons -> show tooltip for the icons
   *   2. Inside a track header -> mouse style will be a "pointer", indicating track can be focused
   *   3. Inside a track -> update the highlight of hovered event
   */
  private onMouseMove(mouseEvent: MouseEvent): void {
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

    this.dispatchEventToListeners(Events.MOUSE_MOVE, {
      mouseEvent,
      timeInMicroSeconds: Trace.Helpers.Timing.milliToMicro(timeMilliSeconds),
    });

    // Check if the mouse is hovering any group's header area
    const {groupIndex, hoverType} = this.coordinatesToGroupIndexAndHoverType(mouseEvent.offsetX, mouseEvent.offsetY);
    switch (hoverType) {
      case HoverType.TRACK_CONFIG_UP_BUTTON:
      case HoverType.TRACK_CONFIG_DOWN_BUTTON:
      case HoverType.TRACK_CONFIG_HIDE_BUTTON:
      case HoverType.TRACK_CONFIG_SHOW_BUTTON: {
        this.hideHighlight();
        this.viewportElement.style.cursor = 'pointer';
        const iconTooltipElement = this.#prepareIconInfo(groupIndex, hoverType);
        if (iconTooltipElement) {
          this.#renderPopover(iconTooltipElement);
          this.updatePopoverOffset();
        }
        return;
      }
      case HoverType.INSIDE_TRACK_HEADER:
        this.updateHighlight();
        this.viewportElement.style.cursor = 'pointer';
        return;
      case HoverType.INSIDE_TRACK:
      case HoverType.OUTSIDE_TRACKS:
        this.updateHighlight();
        return;
      case HoverType.ERROR:
        return;
      default:
        Platform.assertNever(hoverType, `Invalid hovering type: ${hoverType}`);
    }
  }

  #prepareIconInfo(groupIndex: number, iconType: HoverType): Element|null {
    const group = this.rawTimelineData?.groups[groupIndex];
    if (!group) {
      return null;
    }

    // Only show first 20 characters to make the tooltip not too long.
    const maxTitleChars = 20;
    const displayName = Platform.StringUtilities.trimMiddle(group.name, maxTitleChars);

    let iconTooltip = '';
    switch (iconType) {
      case HoverType.TRACK_CONFIG_UP_BUTTON:
        iconTooltip = `Move ${displayName} track up`;
        break;
      case HoverType.TRACK_CONFIG_DOWN_BUTTON:
        iconTooltip = `Move ${displayName} track down`;
        break;
      case HoverType.TRACK_CONFIG_HIDE_BUTTON:
        if (this.groupIsLastVisibleTopLevel(groupIndex)) {
          iconTooltip = 'Can not hide the last top level track';
        } else {
          iconTooltip = `Hide ${displayName} track`;
        }
        break;
      case HoverType.TRACK_CONFIG_SHOW_BUTTON:
        iconTooltip = `Show ${displayName} track`;
        break;
      default:
        return null;
    }
    const element = document.createElement('div');
    element.createChild('span', 'popoverinfo-title').textContent = iconTooltip;

    return element;
  }

  private updateHighlight(): void {
    const entryIndex = this.coordinatesToEntryIndex(this.lastMouseOffsetX, this.lastMouseOffsetY);
    // Each time the entry highlight is updated, we need to check if the mouse is hovering over a
    // button that indicates hidden child elements and if so, update the button highlight.
    this.updateHiddenChildrenArrowHighlighPosition(entryIndex);

    // No entry is hovered.
    if (entryIndex === -1) {
      this.hideHighlight();

      const {groupIndex, hoverType} =
          this.coordinatesToGroupIndexAndHoverType(this.lastMouseOffsetX, this.lastMouseOffsetY);
      if (hoverType === HoverType.INSIDE_TRACK_HEADER) {
        this.#updatePopoverForGroup(groupIndex);
      }
      if (groupIndex >= 0 && this.rawTimelineData?.groups?.[groupIndex].selectable) {
        // This means the mouse is in a selectable group's area, and not hovering any entry.
        this.viewportElement.style.cursor = 'pointer';
      } else {
        // This means the mouse is not hovering any selectable track, and not hovering any entry.
        this.viewportElement.style.cursor = 'default';
      }
      return;
    }

    // Some entry is hovered.
    if (this.chartViewport.isDragging()) {
      return;
    }
    this.#updatePopoverForEntry(entryIndex);
    this.viewportElement.style.cursor = this.dataProvider.canJumpToEntry(entryIndex) ? 'pointer' : 'default';
    this.highlightEntry(entryIndex);
  }

  private onMouseOut(): void {
    this.lastMouseOffsetX = -1;
    this.lastMouseOffsetY = -1;
    this.hideHighlight();
  }

  showPopoverForSearchResult(selectedSearchResult: number|null): void {
    this.#searchResultEntryIndex = selectedSearchResult;
    this.#updatePopoverForEntry(selectedSearchResult);
  }

  #updatePopoverForEntry(entryIndex: number|null): void {
    // Just update position if cursor is hovering the same entry.
    const isMouseOverRevealChildrenArrow =
        entryIndex !== null && this.isMouseOverRevealChildrenArrow(this.lastMouseOffsetX, entryIndex);
    if (entryIndex === this.lastPopoverState.entryIndex &&
        isMouseOverRevealChildrenArrow === this.lastPopoverState.hiddenEntriesPopover) {
      return this.updatePopoverOffset();
    }
    const data = this.timelineData();
    if (!data) {
      return;
    }
    const group = data.groups.at(this.selectedGroupIndex);
    // If the mouse is hovering over the hidden descendants arrow, get an element that shows how many children are hidden, otherwise an element with the event name and length
    const popoverElement = (isMouseOverRevealChildrenArrow && group) ?
        this.dataProvider.preparePopoverForCollapsedArrow?.(entryIndex) :
        entryIndex !== null && this.dataProvider.preparePopoverElement(entryIndex);
    if (popoverElement) {
      this.updatePopoverContents(popoverElement);
    }
    this.lastPopoverState = {
      entryIndex,
      groupIndex: -1,
      hiddenEntriesPopover: isMouseOverRevealChildrenArrow,
    };
  }

  #renderPopover(content: Element|TemplateResult|string|typeof nothing): void {
    // eslint-disable-next-line @devtools/no-lit-render-outside-of-view
    render(html`${content}`, this.popoverElement);
  }

  updatePopoverContents(popoverElement: Element|TemplateResult): void {
    this.#renderPopover(popoverElement);
    // Must update the offset AFTER the new content has been added.
    this.updatePopoverOffset();
    this.lastPopoverState.entryIndex = -1;
  }

  updateMouseOffset(mouseX: number, mouseY: number): void {
    this.lastMouseOffsetX = mouseX;
    this.lastMouseOffsetY = mouseY;
  }

  #updatePopoverForGroup(groupIndex: number): void {
    // Just update position if cursor is hovering the group name.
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
    // Only show a popover tooltip if the group has a pre-defined `fullTrackName`
    // (e.g. main thread tracks that are named after their URL, which are middle-truncated on the canvas).
    // All other tracks have short, static titles that fit without truncation and do not need a tooltip.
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
      hiddenEntriesPopover: false,
    };
  }

  private updatePopoverOffset(): void {
    let mouseX = this.lastMouseOffsetX;
    let mouseY = this.lastMouseOffsetY;

    // If the popover is being updated from a search, we calculate the coordinates manually
    if (this.#searchResultEntryIndex !== null) {
      const coordinate = this.entryIndexToCoordinates(this.selectedEntryIndex);
      const {x: canvasViewportOffsetX, y: canvasViewportOffsetY} = this.canvas.getBoundingClientRect();
      mouseX = coordinate?.x ? coordinate.x - canvasViewportOffsetX : mouseX;
      mouseY = coordinate?.y ? coordinate.y - canvasViewportOffsetY : mouseY;
    }
    const parentWidth = this.popoverElement.parentElement ? this.popoverElement.parentElement.clientWidth : 0;
    const parentHeight = this.popoverElement.parentElement ? this.popoverElement.parentElement.clientHeight : 0;
    const infoWidth = this.popoverElement.clientWidth;
    const infoHeight = this.popoverElement.clientHeight;

    // How much offset to use (when placing popover relative to mouseX/mouseY)
    const offsetX = 10;
    // Incorporate any network flamechart height into dynamic positioning
    const offsetY = 6 + this.#tooltipPopoverYAdjustment;

    const {x, y} = calculatePopoverOffset({
      mouseX,
      mouseY,
      parentWidth,
      parentHeight,
      infoWidth,
      infoHeight,
      offsetX,
      offsetY,
    });

    this.popoverElement.style.left = x + 'px';
    this.popoverElement.style.top = y + 'px';
  }

  /**
   * Handle double mouse click event in flame chart.
   */
  #onDblClick(mouseEvent: MouseEvent): void {
    this.focus();
    const {groupIndex} = this.coordinatesToGroupIndexAndHoverType(mouseEvent.offsetX, mouseEvent.offsetY);

    /**
     * When a hovered entry on any track is double clicked, create a label for it.
     *
     * Checking the existence of `highlightedEntryIndex` is enough to make sure that the double
     * click happened on the entry since an entry is only highlighted if the mouse is hovering it.
     */
    if (this.highlightedEntryIndex !== -1) {
      this.#selectGroup(groupIndex);

      this.dispatchEventToListeners(Events.ENTRY_LABEL_ANNOTATION_ADDED,
                                    {entryIndex: this.highlightedEntryIndex, withLinkCreationButton: true});

      // Log the double click on the TimelineFlameChartView for VE logs.
      const flameChartView = this.flameChartDelegate.containingElement?.();
      if (flameChartView) {
        VisualLogging.logClick(flameChartView, mouseEvent, {doubleClick: true});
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
  private onClick(mouseEvent: MouseEvent): void {
    this.focus();
    // onClick comes after dragStart and dragEnd events.
    // So if there was drag (mouse move) in the middle of that events
    // we skip the click. Otherwise we jump to the sources.
    const clickThreshold = 5;
    if (this.maxDragOffset > clickThreshold) {
      return;
    }

    // If any button is clicked, we should handle the action only and ignore others.
    const {groupIndex, hoverType} = this.coordinatesToGroupIndexAndHoverType(mouseEvent.offsetX, mouseEvent.offsetY);
    // There could be a special case, when there is no group and all entries are appended directly, for example the
    // Memory panel.
    // In this case, the |groupIndex| will be -1, and |groups| should be empty.
    // All the functions here can handle the -1 groupIndex properly, so we don't need to add extra check here.
    switch (hoverType) {
      case HoverType.TRACK_CONFIG_UP_BUTTON:
        this.moveGroupUp(groupIndex);
        return;
      case HoverType.TRACK_CONFIG_DOWN_BUTTON:
        this.moveGroupDown(groupIndex);
        return;
      case HoverType.TRACK_CONFIG_HIDE_BUTTON:
        if (this.groupIsLastVisibleTopLevel(groupIndex)) {
          // If this is the last visible top-level group, we will not allow you hiding the track.
          return;
        }
        this.hideGroup(groupIndex);
        return;
      case HoverType.TRACK_CONFIG_SHOW_BUTTON:
        this.showGroup(groupIndex);
        return;
      case HoverType.INSIDE_TRACK_HEADER:
        this.#selectGroup(groupIndex);
        this.toggleGroupExpand(groupIndex);
        return;
      case HoverType.INSIDE_TRACK:
      case HoverType.OUTSIDE_TRACKS: {
        this.#selectGroup(groupIndex);

        const timelineData = this.timelineData();
        if (mouseEvent.shiftKey && this.highlightedEntryIndex !== -1 && timelineData) {
          const start = timelineData.entryStartTimes[this.highlightedEntryIndex];
          const end = start + timelineData.entryTotalTimes[this.highlightedEntryIndex];
          this.chartViewport.setRangeSelection(start, end);
        } else {
          this.chartViewport.onClick(mouseEvent);
          this.dispatchEventToListeners(Events.ENTRY_INVOKED, this.highlightedEntryIndex);
        }
        return;
      }
    }
  }

  setLinkSelectionAnnotationIsInProgress(inProgress: boolean): void {
    this.#linkSelectionAnnotationIsInProgress = inProgress;
  }

  #selectGroup(groupIndex: number): void {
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

    // Do not scroll the track if the user is currently selecting an entry for a connection annotation.
    // Scrolling the view when the entry is being selected results in creating a link with different entry from the one that was clicked on.
    if (!this.#linkSelectionAnnotationIsInProgress) {
      this.scrollGroupIntoView(groupIndex);
    }
    const groupName = groups[groupIndex].name;
    if (!groups[groupIndex].selectable) {
      this.deselectAllGroups();
      UI.ARIAUtils.LiveAnnouncer.alert(i18nString(UIStrings.sHovered, {PH1: groupName}));
    } else {
      this.selectedGroupIndex = groupIndex;
      this.flameChartDelegate.updateSelectedGroup(this, groups[groupIndex]);
      this.draw();
      UI.ARIAUtils.LiveAnnouncer.alert(i18nString(UIStrings.sSelected, {PH1: groupName}));
    }
  }

  private deselectAllGroups(): void {
    this.selectedGroupIndex = -1;
    this.flameChartDelegate.updateSelectedGroup(this, null);
    this.draw();
  }

  private deselectAllEntries(): void {
    this.selectedEntryIndex = -1;
    this.rawTimelineData?.emptyInitiators();
    this.draw();
  }

  private isGroupFocused(index: number): boolean {
    return index === this.selectedGroupIndex || index === this.keyboardFocusedGroup;
  }

  private scrollGroupIntoView(index: number): void {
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

    // For the top group, scroll all the way to the top of the chart
    // to accommodate the bar with time markers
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
  toggleGroupExpand(groupIndex: number): void {
    if (groupIndex < 0 || !this.isGroupCollapsible(groupIndex)) {
      return;
    }

    if (!this.rawTimelineData?.groups) {
      return;
    }

    this.expandGroup(groupIndex, !this.rawTimelineData.groups[groupIndex].expanded /* setExpanded */);
  }

  blurCanvasForTesting(): void {
    this.canvas.blur();
  }

  bulkExpandGroups(indexes: number[]): void {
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

  #updateAfterGroupExpansionChange(): void {
    this.updateLevelPositions();
    this.updateHeight();
    this.draw();
    this.#notifyProviderOfConfigurationChange();
  }

  private expandGroup(groupIndex: number, setExpanded: boolean|undefined = true,
                      propagatedExpand: boolean|undefined = false): void {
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

    // If a group was expanded and is now being collapsed, and the selected
    // entry is within that group, then we have to deselect it.
    if (!setExpanded) {
      const timelineData = this.timelineData();
      if (timelineData) {
        const level = timelineData.entryLevels[this.selectedEntryIndex];
        if (this.selectedEntryIndex >= 0 && level >= group.startLevel &&
            (groupIndex >= groups.length - 1 || groups[groupIndex + 1].startLevel > level)) {
          this.selectedEntryIndex = -1;
          // Reset all flow arrows when we deselect the entry.
          this.rawTimelineData.emptyInitiators();
        }
      }
    }
    if (group.expanded === setExpanded) {
      // If the state isn't changing, early exit so we don't waste cycles
      // redrawing.
      return;
    }
    group.expanded = setExpanded;
    this.#updateAfterGroupExpansionChange();

    this.scrollGroupIntoView(groupIndex);
    // We only want to read expanded/collapsed state on user inputted expand/collapse
    if (!propagatedExpand) {
      const groupName = groups[groupIndex].name;
      const content = group.expanded ? i18nString(UIStrings.sExpanded, {PH1: groupName}) :
                                       i18nString(UIStrings.sCollapsed, {PH1: groupName});
      UI.ARIAUtils.LiveAnnouncer.alert(content);
    }
  }

  moveGroupUp(groupIndex: number): void {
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
        // exchange with previous one, only second or later group can do so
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

  #notifyProviderOfConfigurationChange(): void {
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
  #getVisualOrderOfGroupIndexes(root: GroupTreeNode): number[] {
    const sortedGroupIndexes: number[] = [];
    function traverse(node: GroupTreeNode): void {
      if (node.index !== -1) {
        // The first root is a fake parent node that we do not render, we don't
        // want to include this in the sorted list.
        sortedGroupIndexes.push(node.index);
      }
      for (const child of node.children) {
        traverse(child);
      }
    }
    traverse(root);
    return sortedGroupIndexes;
  }

  moveGroupDown(groupIndex: number): void {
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
        // exchange with previous one, only second to last or before group can do so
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

  hideGroup(groupIndex: number): void {
    this.#toggleGroupHiddenState(groupIndex, /* hidden= */ true);
  }

  showGroup(groupIndex: number): void {
    this.#toggleGroupHiddenState(groupIndex, /* hidden= */ false);
  }

  showAllGroups(): void {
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

    // When you show all groups, the UI can change quite significantly, so
    // scroll the user back up to the top to orient them.
    this.scrollGroupIntoView(0);
  }

  #toggleGroupHiddenState(groupIndex: number, hidden: boolean): void {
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

  modifyTree(treeAction: FilterAction, index: number): void {
    const data = this.timelineData();
    if (!data || !this.dataProvider.modifyTree) {
      return;
    }
    this.dataProvider.modifyTree(treeAction, index);
    this.update();
  }

  #buildExitEditModeContextMenu(event: MouseEvent): void {
    if (this.#inTrackConfigEditMode === false) {
      return;
    }
    this.contextMenu = new UI.ContextMenu.ContextMenu(event);
    const label = i18nString(UIStrings.exitTrackConfigurationMode);
    this.contextMenu.defaultSection().appendItem(label, () => {
      this.#exitEditMode();
    }, {
      jslogContext: 'track-configuration-exit',
    });
    void this.contextMenu.show();
  }

  #buildTrackHeaderContextMenu(event: MouseEvent, groupIndex: number): void {
    const data = this.timelineData();
    if (!data) {
      return;
    }
    const group = data.groups.at(groupIndex);
    if (!group) {
      return;
    }

    this.contextMenu = new UI.ContextMenu.ContextMenu(event);

    this.contextMenu.defaultSection().appendItem(i18nString(UIStrings.copyTrackName), () => {
      Host.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(group.name);
    }, {
      jslogContext: 'timeline.copy-track-name',
    });

    if (group.url) {
      this.contextMenu.defaultSection().appendItem(i18nString(UIStrings.copyTrackUrl), () => {
        Host.InspectorFrontendHost.InspectorFrontendHostInstance.copyText(group.url);
      }, {
        jslogContext: 'timeline.copy-track-url',
      });
    }

    if (this.#hasTrackConfigurationMode()) {
      this.contextMenu.defaultSection().appendSeparator();
      const label = i18nString(UIStrings.enterTrackConfigurationMode);
      this.contextMenu.defaultSection().appendItem(label, () => {
        this.enterTrackConfigurationMode();
      }, {
        jslogContext: 'track-configuration-enter',
      });
    }

    void this.contextMenu.show();
  }

  #hasTrackConfigurationMode(): boolean {
    // Track Configuration mode is off by default: a provider must define the
    // function and have it return `true` to enable it.
    return Boolean(this.dataProvider.hasTrackConfigurationMode?.());
  }

  onContextMenu(event: MouseEvent): void {
    const {groupIndex, hoverType} = this.coordinatesToGroupIndexAndHoverType(event.offsetX, event.offsetY);

    // If the user is in edit mode, allow a right click anywhere to exit the mode.
    if (this.#inTrackConfigEditMode) {
      this.#buildExitEditModeContextMenu(event);
      return;
    }

    // If we are not in edit mode, and the user right clicks on the header,
    // allow them to enter edit mode.
    // Data providers can disable the ability to enter this mode, hence the
    // extra check. For example, in the DevTools Performance Panel the network
    // data provider & flame chart does not support this mode, but the main one
    // does.
    if (hoverType === HoverType.INSIDE_TRACK_HEADER) {
      this.#buildTrackHeaderContextMenu(event, groupIndex);
      return;
    }

    // The user can create context menus in two ways:
    // 1. they right click and a contextMenu event is dispatched from the
    //    browser. This event will be trusted.
    // 2. they press "space" on the keyboard and we dispatch the event
    //    ourselves from {@see triggerContextMenuFromKeyPress}.
    // To enable us to differentiate, we set the detail property
    // [https://developer.mozilla.org/en-US/docs/Web/API/UIEvent/detail] to a
    // specific number (-1) for our faked context menu event. We can do this
    // because the detail property is never natively set to a negative number.
    // The reason this is important is because the highlightedEntryIndex is
    // only updated when the mouse moves, so if the user is navigating +
    // triggering menus via the keyboard, it will not be updated, and we should
    // use the selectedEntryIndex.
    const isFakedFromKeyboardPress = event.detail === KEYBOARD_FAKED_CONTEXT_MENU_DETAIL;
    const entryIndexToUse = isFakedFromKeyboardPress ? this.selectedEntryIndex : this.highlightedEntryIndex;

    if (entryIndexToUse === -1) {
      return;
    }

    if (!isFakedFromKeyboardPress) {
      this.dispatchEventToListeners(Events.ENTRY_INVOKED, entryIndexToUse);
      this.setSelectedEntry(entryIndexToUse);
      // Update the selected group as well.
      this.#selectGroup(groupIndex);
    }

    // Build the context menu for right clicking individual entries.
    // The context menu only applies if the user is hovering over an individual
    // entry, and we are not in edit mode (which we know we cannot be in given
    // the conditional checks above)
    // If the flame chart provider can build a customized context menu for the
    // given entry, we will use that, otherwise just do nothing and fall back to
    // default context menu.
    // We need to use |selectedEntryIndex| instead of |highlightedEntryIndex|.
    // The reason is when we call the |setSelectedEntry| and |#selectGroup|,
    // the flame chart will be redrawn, so the |highlightedEntryIndex| will be
    // reset to -1.
    // In real life, because we might trigger the |mousemove| event again, the
    // |highlightedEntryIndex| might be correct, but to make the code easier
    // to maintain, let's use |selectedEntryIndex|.
    this.contextMenu = this.dataProvider.customizedContextMenu?.(event, this.selectedEntryIndex, groupIndex) ??
        new UI.ContextMenu.ContextMenu(event);

    // Generate context menu entries for annotations.
    const annotationSection = this.contextMenu.annotationSection();
    annotationSection.appendItem(i18nString(UIStrings.labelEntry), () => {
      this.dispatchEventToListeners(Events.ENTRY_LABEL_ANNOTATION_ADDED,
                                    {entryIndex: this.selectedEntryIndex, withLinkCreationButton: false});
    }, {
      jslogContext: 'timeline.annotations.create-entry-label',
    });

    annotationSection.appendItem(i18nString(UIStrings.linkEntries), () => {
      this.dispatchEventToListeners(Events.ENTRIES_LINK_ANNOTATION_CREATED, {entryFromIndex: this.selectedEntryIndex});
    }, {
      jslogContext: 'timeline.annotations.create-entries-link',
    });

    void this.contextMenu.show();
  }

  #handleFlameChartTransformEvent(event: KeyboardEvent): void {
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
  #triggerContextMenuFromKeyPress(): void {
    const startTime = this.timelineData()?.entryStartTimes[this.selectedEntryIndex];
    const level = this.timelineData()?.entryLevels[this.selectedEntryIndex];
    if (!startTime || !level) {
      return;
    }
    const boundingRect = this.canvasBoundingClientRect();
    if (!boundingRect) {
      return;
    }
    // If we use the (x, y) of the entry, that is relative to the canvas, so we
    // add on the left / top of the canvas' rect to place the contextmenu in
    // the correct place within the entire DevTools window.
    const x = this.chartViewport.timeToPosition(startTime) + boundingRect.left;
    const y = this.levelToOffset(level) - this.getScrollOffset() + boundingRect.top;

    // Set the `detail` key so in the context menu handler we can differentiate
    // between a keyboard invoked context menu and a mouse invoked one.
    const event = new MouseEvent('contextmenu', {clientX: x, clientY: y, detail: KEYBOARD_FAKED_CONTEXT_MENU_DETAIL});
    this.canvas.dispatchEvent(event);
  }

  private onKeyDown(e: KeyboardEvent): void {
    if (UI.KeyboardShortcut.KeyboardShortcut.hasAtLeastOneModifier(e) || !this.timelineData()) {
      return;
    }

    if (e.key === ' ' && this.selectedEntryIndex > -1) {
      // If the user has an event selected, and there is a selected entry, then we open the context menu at this event.
      this.#triggerContextMenuFromKeyPress();
    }

    let eventHandled = this.handleSelectionNavigation(e);

    // Handle keyboard navigation in groups
    if (!eventHandled && this.rawTimelineData?.groups) {
      eventHandled = this.handleKeyboardGroupNavigation(e);
    }

    if (!eventHandled) {
      this.#handleFlameChartTransformEvent(e);
    }
  }

  bindCanvasEvent(eventName: string, onEvent: (arg0: Event) => void): void {
    this.canvas.addEventListener(eventName, onEvent);
  }

  private handleKeyboardGroupNavigation(event: Event): boolean {
    const keyboardEvent = (event as KeyboardEvent);
    let handled = false;
    let entrySelected = false;

    if (keyboardEvent.code === 'ArrowUp') {
      handled = this.selectPreviousGroup();
    } else if (keyboardEvent.code === 'ArrowDown') {
      handled = this.selectNextGroup();
    } else if (keyboardEvent.code === 'ArrowLeft') {
      if (this.keyboardFocusedGroup >= 0) {
        this.expandGroup(this.keyboardFocusedGroup, false /* setExpanded */);
        handled = true;
      }
    } else if (keyboardEvent.code === 'ArrowRight') {
      if (this.keyboardFocusedGroup >= 0) {
        this.expandGroup(this.keyboardFocusedGroup, true /* setExpanded */);
        this.selectFirstChild();
        handled = true;
      }
    } else if (keyboardEvent.key === 'Enter') {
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
  private selectFirstEntryInCurrentGroup(): boolean {
    if (!this.rawTimelineData) {
      return false;
    }

    const allGroups = this.rawTimelineData.groups;

    if (this.keyboardFocusedGroup < 0 || !allGroups) {
      return false;
    }

    const group = allGroups[this.keyboardFocusedGroup];
    const startLevelInGroup = group.startLevel;

    // Return if no levels in this group
    if (startLevelInGroup < 0) {
      return false;
    }

    // Make sure this is the innermost nested group with this startLevel
    // This is because a parent group also contains levels of all its child groups
    // So check if the next group has the same level, if it does, user should
    // go to that child group to select this entry
    if (this.keyboardFocusedGroup < allGroups.length - 1 &&
        allGroups[this.keyboardFocusedGroup + 1].startLevel === startLevelInGroup) {
      return false;
    }

    if (!this.timelineLevels) {
      return false;
    }

    const timelineData = this.timelineData();
    if (!timelineData) {
      return false;
    }
    // Get the first entry within the group that is at least 1ms long.
    // Otherwise the panel can select a tiny event which is really hard to see
    // even at maximum zoom. We hedge our bets that the user probably doesn't
    // care for such a tiny event, at least not by default. Better to take them
    // to an event that is slightly more prominent in the UI.
    const minDurationOfFirstEntry = Trace.Types.Timing.Milli(1);
    let firstEntryIndex = this.timelineLevels[startLevelInGroup].find((i => {
      const duration = timelineData.entryTotalTimes[i];
      return !Number.isNaN(duration) && duration >= minDurationOfFirstEntry;
    }));
    if (typeof firstEntryIndex === 'undefined') {
      // If we didn't find a 1ms+ event, fallback to the first, regardless of duration.
      firstEntryIndex = this.timelineLevels[startLevelInGroup][0];
    }

    this.expandGroup(this.keyboardFocusedGroup, true /* setExpanded */);
    const eventName = this.dataProvider.entryTitle(firstEntryIndex);
    if (eventName) {
      UI.ARIAUtils.LiveAnnouncer.alert(i18nString(UIStrings.eventSelectedFromGroup, {
        PH1: eventName,
        PH2: group.name,
      }));
    }
    this.setSelectedEntry(firstEntryIndex);
    return true;
  }

  private selectPreviousGroup(): boolean {
    if (this.keyboardFocusedGroup <= 0) {
      return false;
    }

    const groupIndexToSelect = this.getGroupIndexToSelect(-1 /* offset */);
    this.#selectGroup(groupIndexToSelect);
    return true;
  }

  private selectNextGroup(): boolean {
    if (!this.rawTimelineData?.groups) {
      return false;
    }

    if (this.keyboardFocusedGroup >= this.rawTimelineData.groups.length - 1) {
      return false;
    }

    const groupIndexToSelect = this.getGroupIndexToSelect(1 /* offset */);
    this.#selectGroup(groupIndexToSelect);
    return true;
  }

  private getGroupIndexToSelect(offset: number): number {
    if (!this.rawTimelineData?.groups) {
      throw new Error('No raw timeline data');
    }
    const allGroups = this.rawTimelineData.groups;
    let groupIndexToSelect = this.keyboardFocusedGroup;
    let groupName, groupWithSubNestingLevel;

    do {
      groupIndexToSelect += offset;
      groupName = this.rawTimelineData.groups[groupIndexToSelect].name;
      groupWithSubNestingLevel = this.keyboardFocusedGroup !== -1 &&
          allGroups[groupIndexToSelect].style.nestingLevel > allGroups[this.keyboardFocusedGroup].style.nestingLevel;
    } while (groupIndexToSelect > 0 && groupIndexToSelect < allGroups.length - 1 &&
             (!groupName || groupWithSubNestingLevel));

    return groupIndexToSelect;
  }

  private selectFirstChild(): void {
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

  private handleSelectionNavigation(event: KeyboardEvent): boolean {
    if (this.selectedEntryIndex === -1) {
      return false;
    }
    const timelineData = this.timelineData();
    if (!timelineData) {
      return false;
    }

    function timeComparator(time: number, entryIndex: number): number {
      if (!timelineData) {
        throw new Error('No timeline data');
      }
      return time - timelineData.entryStartTimes[entryIndex];
    }

    function entriesIntersect(entry1: number, entry2: number): boolean {
      if (!timelineData) {
        throw new Error('No timeline data');
      }

      const start1 = timelineData.entryStartTimes[entry1];
      const start2 = timelineData.entryStartTimes[entry2];
      const end1 = start1 + timelineData.entryTotalTimes[entry1];
      const end2 = start2 + timelineData.entryTotalTimes[entry2];
      return start1 < end2 && start2 < end1;
    }

    const keyboardEvent = (event);
    const keys = UI.KeyboardShortcut.Keys;
    if (keyboardEvent.keyCode === keys.Left.code || keyboardEvent.keyCode === keys.Right.code) {
      const level = timelineData.entryLevels[this.selectedEntryIndex];
      const levelIndexes = this.timelineLevels ? this.timelineLevels[level] : [];
      let indexOnLevel = Platform.ArrayUtilities.lowerBound(levelIndexes, this.selectedEntryIndex, (a, b) => a - b);
      indexOnLevel += keyboardEvent.keyCode === keys.Left.code ? -1 : 1;
      event.consume(true);
      if (indexOnLevel >= 0 && indexOnLevel < levelIndexes.length) {
        this.dispatchEventToListeners(Events.ENTRY_SELECTED, levelIndexes[indexOnLevel]);
      }
      return true;
    }

    if (keyboardEvent.keyCode === keys.Up.code || keyboardEvent.keyCode === keys.Down.code) {
      let level = timelineData.entryLevels[this.selectedEntryIndex];
      level += keyboardEvent.keyCode === keys.Up.code ? -1 : 1;
      if (level < 0 || (this.timelineLevels && level >= this.timelineLevels.length)) {
        this.deselectAllEntries();
        keyboardEvent.consume(true);
        return true;
      }
      const entryTime = timelineData.entryStartTimes[this.selectedEntryIndex] +
          timelineData.entryTotalTimes[this.selectedEntryIndex] / 2;
      const levelIndexes = this.timelineLevels ? this.timelineLevels[level] : [];
      let indexOnLevel = Platform.ArrayUtilities.upperBound(levelIndexes, entryTime, timeComparator) - 1;
      if (!entriesIntersect(this.selectedEntryIndex, levelIndexes[indexOnLevel])) {
        ++indexOnLevel;
        if (indexOnLevel >= levelIndexes.length ||
            !entriesIntersect(this.selectedEntryIndex, levelIndexes[indexOnLevel])) {
          if (keyboardEvent.code === 'ArrowDown') {
            return false;
          }

          // Stay in the current group and give focus to the parent group instead of entries
          this.deselectAllEntries();
          keyboardEvent.consume(true);
          return true;
        }
      }
      keyboardEvent.consume(true);
      this.dispatchEventToListeners(Events.ENTRY_SELECTED, levelIndexes[indexOnLevel]);
      return true;
    }
    if (event.key === 'Enter') {
      event.consume(true);
      this.dispatchEventToListeners(Events.ENTRY_INVOKED, this.selectedEntryIndex);

      // Treat hitting enter on an entry just like we would clicking & create the annotation
      this.dispatchEventToListeners(Events.ENTRY_LABEL_ANNOTATION_ADDED, {
        entryIndex: this.selectedEntryIndex,
        withLinkCreationButton: true,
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
  coordinatesToEntryIndex(x: number, y: number): number {
    if (x < 0 || y < 0) {
      return -1;
    }
    const timelineData = this.timelineData();
    if (!timelineData) {
      return -1;
    }
    y += this.chartViewport.scrollOffset();
    if (!this.visibleLevelOffsets || !this.visibleLevelHeights || !this.visibleLevels) {
      throw new Error('No visible level offsets or heights');
    }

    // The real order of the levels might be changed.
    // So we just check each level, and check if the y is between the start and the end of this level. If yes, this is
    // the level we want to find.
    let cursorLevel = -1;
    for (let i = 0; i < this.dataProvider.maxStackDepth(); i++) {
      if (y >= this.visibleLevelOffsets[i] &&
          y < this.visibleLevelOffsets[i] + (this.visibleLevels[i] ? this.visibleLevelHeights[i] : 0)) {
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

    // Check custom drawn entries first.
    for (const [index, pos] of this.customDrawnPositions) {
      if (timelineData.entryLevels[index] !== cursorLevel) {
        continue;
      }
      if (pos.x <= x && x < pos.x + pos.width) {
        return index;
      }
    }

    // Check markers.
    for (const [index, pos] of this.markerPositions) {
      if (timelineData.entryLevels[index] !== cursorLevel) {
        continue;
      }
      if (pos.x <= x && x < pos.x + pos.width) {
        return index;
      }
    }

    // Check regular entries.
    const entryStartTimes = timelineData.entryStartTimes;
    const entriesOnLevel: number[] = this.timelineLevels ? this.timelineLevels[cursorLevel] : [];
    if (!entriesOnLevel?.length) {
      return -1;
    }

    const cursorTime = this.chartViewport.pixelToTime(x);
    const indexOnLevel =
        Math.max(Platform.ArrayUtilities.upperBound(entriesOnLevel, cursorTime,
                                                    (time, entryIndex) => time - entryStartTimes[entryIndex]) -
                     1,
                 0);

    function checkEntryHit(this: FlameChart, entryIndex: number|undefined): boolean {
      if (entryIndex === undefined) {
        return false;
      }

      if (!timelineData) {
        return false;
      }

      const startTime = entryStartTimes[entryIndex];
      const duration = timelineData.entryTotalTimes[entryIndex];
      const startX = this.chartViewport.timeToPosition(startTime);
      const endX = this.chartViewport.timeToPosition(startTime + duration);
      return startX - this.hitMarginPx < x && x < endX + this.hitMarginPx;
    }

    let entryIndex: number = entriesOnLevel[indexOnLevel];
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
  isMouseOverRevealChildrenArrow(x: number, index: number): boolean {
    // Check if given entry has an arrow
    if (!this.entryHasDecoration(index, FlameChartDecorationType.HIDDEN_DESCENDANTS_ARROW)) {
      return false;
    }
    const timelineData = this.timelineData();
    if (!timelineData) {
      return false;
    }
    const startTime = timelineData.entryStartTimes[index];
    const duration = timelineData.entryTotalTimes[index];
    const endX = this.chartViewport.timeToPosition(startTime + duration);
    // The arrow icon is square, therefore the width is equal to the bar height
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
  entryIndexToCoordinates(entryIndex: number): {x: number, y: number}|null {
    const timelineData = this.timelineData();
    const {x: canvasViewportOffsetX, y: canvasViewportOffsetY} = this.canvas.getBoundingClientRect();
    if (!timelineData || !this.visibleLevelOffsets) {
      return null;
    }

    const x = this.chartViewport.timeToPosition(timelineData.entryStartTimes[entryIndex]) + canvasViewportOffsetX;
    const y = this.visibleLevelOffsets[timelineData.entryLevels[entryIndex]] - this.chartViewport.scrollOffset() +
        canvasViewportOffsetY;
    return {x, y};
  }

  /**
   * Given an entry's index, returns its title
   */
  entryTitle(entryIndex: number): string|null {
    return this.dataProvider.entryTitle(entryIndex);
  }

  /**
   * Returns the offset of the canvas relative to the viewport.
   */
  getCanvasOffset(): {x: number, y: number} {
    return this.canvas.getBoundingClientRect();
  }

  getCanvas(): HTMLCanvasElement {
    return this.canvas;
  }

  /**
   * Returns the y scroll of the chart viewport.
   */
  getScrollOffset(): number {
    return this.chartViewport.scrollOffset();
  }

  getContextMenu(): UI.ContextMenu.ContextMenu|undefined {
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
  coordinatesToGroupIndexAndHoverType(x: number, y: number): {groupIndex: number, hoverType: HoverType} {
    if (!this.rawTimelineData?.groups || !this.groupOffsets) {
      return {groupIndex: -1, hoverType: HoverType.ERROR};
    }

    if (x < 0 || y < 0) {
      return {groupIndex: -1, hoverType: HoverType.ERROR};
    }
    y += this.chartViewport.scrollOffset();
    const groups = this.rawTimelineData.groups || [];

    // The real order of the groups is the preorder traversal, and it will match the order in the sortedGroup.
    // So we first do a preorder traversal to get an array of GroupIndex. And then based on the visual index we got
    // before, we can get the real group index.
    if (this.#groupTreeRoot) {
      const sortedGroupIndexes = this.#getVisualOrderOfGroupIndexes(this.#groupTreeRoot);

      // This shouldn't happen, because the tree should have the fake root and all groups. Add a sanity check to avoid
      // error.
      if (sortedGroupIndexes.length !== groups.length) {
        console.warn('The data from the group tree doesn\'t match the data from DataProvider.');
        return {groupIndex: -1, hoverType: HoverType.ERROR};
      }

      // Add an extra index, which is equal to the length of the |groups|, this
      // will be used for the coordinates after the last group.
      // If the coordinates after the last group, it will return in later check
      // `groupIndex >= groups.length` anyway. But add one more element to make
      // this array same length as the |groupOffsets|.
      sortedGroupIndexes.push(groups.length);

      for (let i = 0; i < sortedGroupIndexes.length; i++) {
        const groupIndex = sortedGroupIndexes[i];
        const nextIndex = sortedGroupIndexes[i + 1] ?? sortedGroupIndexes.length;

        if (y >= this.groupOffsets[groupIndex] && y < this.groupOffsets[nextIndex]) {
          // This section is used to calculate the position of current group's header
          // If we are in edit mode, the track label is pushed right to make room for the icons.
          const headerRight = HEADER_LEFT_PADDING + (this.#inTrackConfigEditMode ? EDIT_MODE_TOTAL_ICON_WIDTH : 0) +
              this.labelWidthForGroup(this.context, groups[groupIndex]);

          const mouseInHeaderRow =
              y >= this.groupOffsets[groupIndex] && y < this.groupOffsets[groupIndex] + groups[groupIndex].style.height;

          if (this.#inTrackConfigEditMode) {
            if (mouseInHeaderRow) {
              if (UP_ICON_LEFT <= x && x < UP_ICON_LEFT + EDIT_ICON_WIDTH) {
                return {groupIndex, hoverType: HoverType.TRACK_CONFIG_UP_BUTTON};
              }
              if (DOWN_ICON_LEFT <= x && x < DOWN_ICON_LEFT + EDIT_ICON_WIDTH) {
                return {groupIndex, hoverType: HoverType.TRACK_CONFIG_DOWN_BUTTON};
              }
              if (HIDE_ICON_LEFT <= x && x < HIDE_ICON_LEFT + EDIT_ICON_WIDTH) {
                return {
                  groupIndex,
                  hoverType: groups[groupIndex].hidden ? HoverType.TRACK_CONFIG_SHOW_BUTTON :
                                                         HoverType.TRACK_CONFIG_HIDE_BUTTON,
                };
              }
              if (mouseInHeaderRow && x <= headerRight) {
                return {groupIndex, hoverType: HoverType.INSIDE_TRACK_HEADER};
              }
            }
            // Ignore any other actions when user is customizing the tracks.
            // For example, we won't toggle the expand status in the editing mode.
          } else {
            // User is not in edit mode so they can either be in the header, or in the track.
            if (mouseInHeaderRow && x <= headerRight) {
              return {groupIndex, hoverType: HoverType.INSIDE_TRACK_HEADER};
            }
            return {groupIndex, hoverType: HoverType.INSIDE_TRACK};
          }
        }
      }
    }

    return {groupIndex: -1, hoverType: HoverType.OUTSIDE_TRACKS};
  }

  enterTrackConfigurationMode(): void {
    if (!this.#hasTrackConfigurationMode()) {
      return;
    }
    this.#urlTruncations.names.clear();
    const div = document.createElement('div');
    div.classList.add('flame-chart-edit-confirm');
    const button = new Buttons.Button.Button();
    button.data = {
      variant: Buttons.Button.Variant.PRIMARY,
      jslogContext: 'track-configuration-exit',
    };
    button.innerText = i18nString(UIStrings.exitTrackConfigurationMode);
    div.appendChild(button);
    button.addEventListener('click', () => {
      this.#exitEditMode();
    });

    this.viewportElement.appendChild(div);
    this.#inTrackConfigEditMode = true;
    this.dispatchEventToListeners(Events.TRACKS_REORDER_STATE_CHANGED, true);
    this.updateLevelPositions();
    this.draw();
    // When we collapse all the tracks into edit mode, we can leave the user at
    // the bottom of the panel which can look very empty.
    // So, scroll the user to the top so they can see all of the collapsed
    // tracks.
    this.scrollGroupIntoView(0);
  }

  #removeEditModeButton(): void {
    const confirmButton = this.viewportElement.querySelector('.flame-chart-edit-confirm');
    if (confirmButton) {
      this.viewportElement.removeChild(confirmButton);
    }
  }

  #exitEditMode(): void {
    this.#urlTruncations.names.clear();
    this.#removeEditModeButton();
    this.#inTrackConfigEditMode = false;
    this.dispatchEventToListeners(Events.TRACKS_REORDER_STATE_CHANGED, false);
    this.updateLevelPositions();
    this.draw();
  }

  private markerIndexBeforeTime(time: number): number {
    const timelineData = this.timelineData();
    if (!timelineData) {
      throw new Error('No timeline data');
    }

    const markers = timelineData.markers;
    if (!markers) {
      throw new Error('No timeline markers');
    }

    return Platform.ArrayUtilities.lowerBound(timelineData.markers, time,
                                              (markerTimestamp, marker) => markerTimestamp - marker.startTime());
  }

  /**
   * Draw the whole flame chart.
   * Make sure |setWindowTimes| is called with correct time range before this function.
   */
  private draw(): void {
    const timelineData = this.timelineData();
    if (!timelineData) {
      return;
    }
    this.resetCanvas();

    this.dispatchEventToListeners(Events.LATEST_DRAW_DIMENSIONS, {
      chart: {
        widthPixels: this.offsetWidth,
        heightPixels: this.offsetHeight,
        scrollOffsetPixels: this.chartViewport.scrollOffset(),
        // If there are no groups because we have no timeline data, we treat
        // that as all being collapsed.
        allGroupsCollapsed: this.rawTimelineData?.groups.every(g => !g.expanded) ?? true,
      },
      traceWindow: Trace.Helpers.Timing.traceWindowFromMilliSeconds(this.minimumBoundary(), this.maximumBoundary()),
    });
    const canvasWidth = this.offsetWidth;
    const canvasHeight = this.offsetHeight;
    const context = this.context;

    // Clear the backing canvas using raw device pixels before applying devicePixelRatio
    // scaling. This prevents fractional scaling rounding artifacts (e.g. 1.25x or 1.5x)
    // from leaving uncleared 1px slivers along the right/bottom canvas edges.
    context.clearRect(0, 0, this.canvas.width, this.canvas.height);
    context.save();
    const ratio = window.devicePixelRatio;
    const top = this.chartViewport.scrollOffset();
    context.scale(ratio, ratio);
    context.translate(0, -top);
    context.font = this.#font;

    const {markerIndices, drawBatches, titleIndices} = this.getDrawBatches(context, timelineData);
    for (const [{color, outline}, {indexes}] of drawBatches) {
      this.#drawBatchEvents(context, timelineData, color, indexes, outline);
    }

    if (!this.#inTrackConfigEditMode) {
      // In configuration mode, we do not render the actual flame chart, so we
      // can skip checking for any custom symbols on any tracks.
      this.#drawCustomSymbols(context, timelineData);
      // Markers get in the way of the UI for editing, so hide them in edit mode.
      this.drawMarkers(context, timelineData, markerIndices);
    }

    this.drawEventTitles(context, timelineData, titleIndices);

    // If there is a `forceDecoration` function, it will be called in `drawEventTitles`, which will overwrite the
    // default decorations, so we need to call this function after the `drawEventTitles`.
    const allIndexes = Array.from(drawBatches.values()).map(x => x.indexes).flat();
    this.#drawDecorations(context, timelineData, allIndexes);
    context.restore();

    this.drawGroupHeaders(canvasWidth, canvasHeight);
    this.drawFlowEvents(context, timelineData);
    this.drawMarkerLines();
    const dividersData = TimelineGrid.calculateGridOffsets(this);
    const navStartTimes = this.dataProvider.mainFrameNavigationStartEvents?.() || [];

    let navStartTimeIndex = 0;
    const drawAdjustedTime = (time: number): string => {
      if (navStartTimes.length === 0) {
        return this.formatValue(time, dividersData.precision);
      }

      // Track when the time crosses the boundary to the next nav start record,
      // and when it does, move the nav start array index accordingly.
      const hasNextNavStartTime = navStartTimes.length > navStartTimeIndex + 1;
      if (hasNextNavStartTime) {
        const nextNavStartTime = navStartTimes[navStartTimeIndex + 1];
        const nextNavStartTimeStartTimestamp = Trace.Helpers.Timing.microToMilli(nextNavStartTime.ts);
        if (time > nextNavStartTimeStartTimestamp) {
          navStartTimeIndex++;
        }
      }

      // Adjust the time by the nearest nav start marker's value.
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
  #drawBatchEvents(context: CanvasRenderingContext2D, timelineData: FlameChartTimelineData, color: string,
                   indexes: number[], outline: boolean): void {
    context.save();
    context.beginPath();
    for (let i = 0; i < indexes.length; ++i) {
      const entryIndex = indexes[i];

      // If there is a draw override, then this is not a generic event.
      if (this.#indexToDrawOverride.has(entryIndex)) {
        continue;
      }

      // Doesn't draw a rect, just adds the rect into the current path
      this.#drawEventRect(context, timelineData, entryIndex);
    }

    // In some scenarios we want to draw outlines around events for added visual contrast.
    if (outline) {
      // This near-black works best in both light- and dark-mode. Color mix with the rect's bg so it's a good contrast, but still has the base flavor.
      const nearBlack = ThemeSupport.ThemeSupport.instance().getComputedValue('--ref-palette-neutral10');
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
  #drawDecorations(context: CanvasRenderingContext2D, timelineData: FlameChartTimelineData, indexes: number[]): void {
    const {entryTotalTimes, entryStartTimes, entryLevels} = timelineData;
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
          case FlameChartDecorationType.CANDY: {
            const candyStripeStartTime = Trace.Helpers.Timing.microToMilli(decoration.startAtTime);
            if (duration < candyStripeStartTime) {
              // If the duration of the event is less than the start time to draw the candy stripes, then we have no stripes to draw.
              continue;
            }
            if (!this.candyStripePattern || !this.candyStripePatternGray) {
              const red = 'rgba(255, 0, 0, 0.8)';
              this.candyStripePattern = this.createCandyStripePattern(red);
              const parsedColor = Common.Color.parse(red);
              const dimmed = parsedColor?.asLegacyColor().grayscale().asString() ?? 'lightgrey';
              this.candyStripePatternGray = this.createCandyStripePattern(dimmed);
            }

            context.save();
            context.beginPath();
            // Draw a rectangle over the event, starting at the X value of the
            // event's start time + the startDuration of the candy striping.
            const barXStart = this.timeToPositionClipped(entryStartTime + candyStripeStartTime);
            // We stripe until the very end of the entry.
            const barXEnd = this.timeToPositionClipped(entryStartTime + duration);
            this.#drawEventRect(context, timelineData, entryIndex, {
              startX: barXStart,
              width: barXEnd - barXStart,
            });
            context.fillStyle =
                this.#shouldDimEvent(entryIndex) ? this.candyStripePatternGray : this.candyStripePattern;
            context.fill();
            context.restore();
            break;
          }
          case FlameChartDecorationType.WARNING_TRIANGLE: {
            let endTimePixels = barX + barWidth;
            if (typeof decoration.customEndTime !== 'undefined') {
              // The user can pass a customEndTime to tell us where the event's box ends and therefore where we should
              // draw the triangle. So therefore we calculate the width by taking the end time off the start time.
              const endTimeMilli = Trace.Helpers.Timing.microToMilli(decoration.customEndTime);
              endTimePixels = this.timeToPositionClipped(endTimeMilli);
              barWidth = endTimePixels - barX;
            }
            const triangleHeight = 8;
            let triangleWidth = 8;
            if (typeof decoration.customStartTime !== 'undefined') {
              // The user can pass a customStartTime to tell us where the event's box start and therefore where we
              // should draw the triangle. So therefore we calculate the width by taking the end time off the start
              // time.
              const startTimeMilli = Trace.Helpers.Timing.microToMilli(decoration.customStartTime);
              const startTimePixels = this.timeToPositionClipped(startTimeMilli);
              triangleWidth = Math.min(endTimePixels - startTimePixels, 8);
            }
            context.save();
            context.beginPath();
            context.rect(barX, barY, barWidth, barHeight);
            context.clip();
            context.beginPath();
            context.fillStyle = this.#transformColor(entryIndex, 'red');
            context.moveTo(barX + barWidth - triangleWidth, barY);
            context.lineTo(barX + barWidth, barY);
            context.lineTo(barX + barWidth, barY + triangleHeight);
            context.fill();
            context.restore();
            break;
          }
          case FlameChartDecorationType.HIDDEN_DESCENDANTS_ARROW: {
            context.save();
            context.beginPath();
            context.rect(barX, barY, barWidth, barHeight);
            const arrowSize = barHeight;
            // If the bar is wider than double the arrow button, draw the button. Otherwise, draw a corner triangle to indicate some entries are hidden
            if (barWidth > arrowSize * 2) {
              const triangleSize = 7;
              const triangleHorizontalPadding = 5;
              const triangleVerrticalPadding = 6;
              context.clip();
              context.beginPath();
              context.fillStyle = '#474747';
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
              context.fillStyle = '#474747';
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
  #drawEventRect(context: CanvasRenderingContext2D, timelineData: FlameChartTimelineData, entryIndex: number,
                 overrides?: {
                   startX?: number,
                   width?: number,
                 }): void {
    const {entryTotalTimes, entryStartTimes, entryLevels} = timelineData;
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
    // We purposefully leave a 1px gap off the height so there is a small gap
    // visually between events vertically in the panel.
    // Similarly, we leave 0.5 pixels off the width so that there is a small
    // gap between events. Otherwise if a trace has a lot of events it looks
    // like one solid block and is not very easy to distinguish when events
    // start and end.
    context.rect(barX, barY, barWidth - 0.5, barHeight - 1);
  }

  #eventBarHeight(timelineData: FlameChartTimelineData, entryIndex: number): number {
    const {entryLevels} = timelineData;
    const barLevel = entryLevels[entryIndex];
    const barHeight = this.levelHeight(barLevel);
    return barHeight;
  }

  #eventBarWidth(timelineData: FlameChartTimelineData, entryIndex: number): number {
    const {entryTotalTimes, entryStartTimes} = timelineData;
    const duration = entryTotalTimes[entryIndex];
    const entryStartTime = entryStartTimes[entryIndex];
    const barXStart = this.timeToPositionClipped(entryStartTime);
    const barXEnd = this.timeToPositionClipped(entryStartTime + duration);
    // Ensure that the width of the bar is at least one pixel.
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
  private getDrawBatches(context: CanvasRenderingContext2D, timelineData: FlameChartTimelineData): {
    drawBatches: Map<{color: string, outline: boolean}, {indexes: number[]}>,
    titleIndices: number[],
    markerIndices: number[],
  } {
    // These are the event indexes of events that we are drawing onto the timeline that:
    // 1) have text within them
    // 2) are visually wide enough in pixels to make it worth rendering the text.
    const titleIndices: number[] = [];

    // These point to events that represent single points in the timeline, most
    // often an event such as DCL/LCP.
    const markerIndices: number[] = [];
    const {entryTotalTimes, entryStartTimes} = timelineData;

    const top = this.chartViewport.scrollOffset();

    const textPadding = this.textPadding;
    // How wide in pixels / long in duration an event needs to be to make it
    // worthwhile rendering the text inside it.
    const minTextWidth = 2 * textPadding + UI.UIUtils.measureTextWidth(context, '…');
    const minTextWidthDuration = this.chartViewport.pixelToTimeOffset(minTextWidth);

    /**
     * As we parse each event, we bucket them into batches based on the color and
     * whether they should be outlined. The key of this map is an object, so the
     * following helps for dedupings keys to use within a Map.
     **/
    interface BatchKey {
      color: string;
      outline: boolean;
    }
    const keysByColorWithOutline = new Map<string, BatchKey>();
    const keysByColorWithNoOutline = new Map<string, BatchKey>();
    const getOrMakeKey = (color: string, outline: boolean): BatchKey => {
      const map = outline ? keysByColorWithOutline : keysByColorWithNoOutline;
      const key = map.get(color);
      if (key) {
        return key;
      }

      const newKey = {color, outline};
      map.set(color, newKey);
      return newKey;
    };

    const drawBatches = new Map<BatchKey, {indexes: number[]}>();
    for (let level = 0; level < this.dataProvider.maxStackDepth(); ++level) {
      // Since tracks can be reordered the |visibleLevelOffsets| is not necessarily sorted, so we need to check all levels.
      // Note that to check if a level is off the top of the screen, we can't
      // just check its offset, because then the level will disappear the
      // moment it is 1px off the top of the screen. So instead we check that
      // the entire height of the level is off the top of the screen before
      // skipping it.
      if (this.levelToOffset(level) + this.levelHeight(level) < top ||
          this.levelToOffset(level) > top + this.offsetHeight) {
        continue;
      }
      if (!this.visibleLevels?.[level]) {
        continue;
      }
      if (!this.timelineLevels) {
        break;
      }

      // Entries are ordered by start time within a level, so find the last visible entry.
      const levelIndexes = this.timelineLevels[level];
      const rightIndexOnLevel =
          Platform.ArrayUtilities.lowerBound(levelIndexes, this.chartViewport.windowRightTime(),
                                             (time, entryIndex) => time - entryStartTimes[entryIndex]) -
          1;
      let lastDrawOffset = Infinity;
      for (let entryIndexOnLevel = rightIndexOnLevel; entryIndexOnLevel >= 0; --entryIndexOnLevel) {
        const entryIndex = levelIndexes[entryIndexOnLevel];
        const duration = entryTotalTimes[entryIndex];
        // Markers are single events in time (e.g. LCP): they do not have a duration.
        if (isNaN(duration)) {
          markerIndices.push(entryIndex);
          continue;
        }

        if ((duration >= minTextWidthDuration || this.forceDecorationCache?.[entryIndex]) &&
            !this.#indexToDrawOverride.has(entryIndex)) {
          // If the event is big enough visually to have its text rendered,
          // or if it's in the array of event indexes that we forcibly render (as defined by the data provider)
          // then we store its index. Later on, we'll loop through all
          // `titleIndices` to render the text for each event.
          titleIndices.push(entryIndex);
        }

        const entryStartTime = entryStartTimes[entryIndex];
        const entryOffsetRight = entryStartTime + duration;
        const levelForcedDrawable = Boolean(this.dataProvider.forceDrawableLevel?.(level));
        if (entryOffsetRight <= this.chartViewport.windowLeftTime() && !levelForcedDrawable) {
          // If the event is entirely to the left of the visible window, and the level is not forced to be drawn, we can stop processing this level.
          break;
        }

        const barX = this.timeToPositionClipped(entryStartTime);
        // Check if the entry entirely fits into an already drawn pixel, we can just skip drawing it.
        if (barX >= lastDrawOffset) {
          continue;
        }
        lastDrawOffset = barX;

        if (this.entryColorsCache) {
          const color = this.getColorForEntry(entryIndex);
          // Entries without a color (e.g. screenshots) are custom-painted in
          // drawEventTitles/decorateEntry rather than filled with a generic background
          // rectangle in drawBatches.
          if (!color) {
            continue;
          }
          const outline = this.#shouldOutlineEvent(entryIndex);
          const key = getOrMakeKey(color, outline);
          let batch = drawBatches.get(key);
          if (!batch) {
            batch = {indexes: []};
            drawBatches.set(key, batch);
          }
          batch.indexes.push(entryIndex);
        }
      }
    }

    return {drawBatches, titleIndices, markerIndices};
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
  private drawGroupHeaders(width: number, height: number): void {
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
    if (groupOffsets === null || groupOffsets === undefined) {
      return;
    }
    const lastGroupOffset = groupOffsets[groupOffsets.length - 1];

    context.save();
    context.scale(ratio, ratio);
    context.translate(0, -top);
    context.font = this.#font;

    context.fillStyle = ThemeSupport.ThemeSupport.instance().getComputedValue('--sys-color-cdt-base-container');
    // Fill the gap between groups.
    this.forEachGroupInViewport((offset, _, group) => {
      const paddingHeight = group.style.padding;
      if (paddingHeight < 5) {
        return;
      }
      context.fillRect(0, offset - paddingHeight + 2, width, paddingHeight - 4);
    });
    // Fill the gap between last group and the bottom of canvas view.
    if (groups.length && lastGroupOffset < top + height) {
      context.fillRect(0, lastGroupOffset + 2, width, top + height - lastGroupOffset);
    }

    // The separating line between top level groups.
    context.strokeStyle = ThemeSupport.ThemeSupport.instance().getComputedValue('--sys-color-neutral-container');
    context.beginPath();
    // Draw a separator line at the beginning of each top-level group (except the first one).
    this.forEachGroupInViewport((offset, _, group, isFirst) => {
      if (isFirst || group.style.padding < 4) {
        return;
      }
      horizontalLine(context, width, offset - 2.5);
    });
    // Draw a separator line at the end of all groups.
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
    // If there is only one track, we won't allow the track reordering or hiding.
    const trackConfigurationAllowed = groups.length > 1;

    // When it is normal mode, there are no icons to the left of a track.
    // When it is in edit mode, there are three icons to customize the groups.
    const iconsWidth = this.#inTrackConfigEditMode ? EDIT_MODE_TOTAL_ICON_WIDTH : 0;
    this.forEachGroupInViewport((offset, groupIndex, group) => {
      context.font = this.#font;
      if (this.isGroupCollapsible(groupIndex) && !group.expanded || group.style.shareHeaderLine) {
        // In edit mode, we draw an extra rectangle for the save icon.
        const labelBackgroundWidth = this.labelWidthForGroup(context, group);
        const parsedColor = Common.Color.parse(group.style.backgroundColor);
        if (parsedColor) {
          context.fillStyle = (parsedColor.setAlpha(0.8).asString());
        }
        context.fillRect(iconsWidth + HEADER_LEFT_PADDING, offset + HEADER_LABEL_Y_PADDING, labelBackgroundWidth,
                         group.style.height - 2 * HEADER_LABEL_Y_PADDING);
      }
      context.fillStyle = (this.#inTrackConfigEditMode && group.hidden) ?
          ThemeSupport.ThemeSupport.instance().getComputedValue('--sys-color-token-subtle', this.contentElement) :
          group.style.color;

      // The arrow is drawn from the center, so the indent is in fact the center of the arrow. See `drawExpansionArrow`
      // function to understand how we draw the arrow.
      // So the header looks like this:
      // |ICON_WIDTH|expansionArrowIndent * (nesting level + 1)|
      // |headerLeftPadding|EDIT  ICON|                     |Arrow|LabelXPadding|Title|LabelXPadding|
      //                                                                        ^ titleStart
      const nestingLevel = group.style.nestingLevel || 0;
      const titleStart =
          iconsWidth + EXPANSION_ARROW_INDENT * (nestingLevel + 1) + ARROW_SIDE / 2 + HEADER_LABEL_X_PADDING;
      const y = offset + group.style.height - this.textBaseline;
      let displayName = this.#urlTruncations.names.get(groupIndex);
      if (displayName === undefined) {
        displayName = group.name;
        // Calculate the maximum width available for the text. We subtract the X coordinate where the text starts
        // (titleStart) and the padding at the end of the line (HEADER_LABEL_X_PADDING) from the total width of the canvas.
        // We then apply a 0.85 (85%) factor as a safety margin to prevent the text from running too close to the edge of
        // the canvas or overlapping other potential visual elements on the right.
        const maxTextWidth = (width - titleStart - HEADER_LABEL_X_PADDING) * 0.85;
        if (context.measureText(displayName).width > maxTextWidth) {
          displayName = UI.UIUtils.trimTextMiddle(context, displayName, maxTextWidth);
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
        // Draw a strikethrough line for the hidden tracks.
        context.fillRect(titleStart, offset + group.style.height / 2, UI.UIUtils.measureTextWidth(context, displayName),
                         1);
      }

      // The icon and track title will look like this
      // Normal mode:
      // Track title
      // Edit mode:
      // [ Up ][Down][Hide]Track title
      if (trackConfigurationAllowed) {
        if (this.#inTrackConfigEditMode) {
          const iconColor = group.hidden ? '--sys-color-token-subtle' : '--sys-color-on-surface';
          // We only allow to reorder the top level groups.
          if (group.style.nestingLevel === 0) {
            drawIcon(context, UP_ICON_LEFT, offset, EDIT_ICON_WIDTH, moveUpIconPath, iconColor);
            drawIcon(context, DOWN_ICON_LEFT, offset, EDIT_ICON_WIDTH, moveDownIconPath, iconColor);
          }
          // If this is the last visible top-level group, we will disable the hide action.
          drawIcon(context, HIDE_ICON_LEFT, offset, EDIT_ICON_WIDTH, group.hidden ? showIconPath : hideIconPath,
                   this.groupIsLastVisibleTopLevel(groupIndex) ? '--sys-color-state-disabled' : iconColor);
        }
      }
    });
    context.restore();

    context.fillStyle = ThemeSupport.ThemeSupport.instance().getComputedValue('--sys-color-token-subtle');
    this.forEachGroupInViewport((offset, index, group) => {
      if (this.isGroupCollapsible(index)) {
        drawExpansionArrow(context, iconsWidth + EXPANSION_ARROW_INDENT * (group.style.nestingLevel + 1),
                           offset + group.style.height - this.textBaseline - ARROW_SIDE / 2,
                           this.#inTrackConfigEditMode ? false : Boolean(group.expanded));
      }
    });

    context.strokeStyle = ThemeSupport.ThemeSupport.instance().getComputedValue('--sys-color-neutral-outline');
    context.beginPath();
    context.stroke();

    this.forEachGroupInViewport((offset, index, group, _isFirst, groupHeight) => {
      if (this.isGroupFocused(index)) {
        const lineWidth = 2;
        const bracketLength = 10;
        context.fillStyle =
            ThemeSupport.ThemeSupport.instance().getComputedValue('--selected-group-border', this.contentElement);
        // The selected group indicator will be blue and in this kind of shape. And we will draw it with three
        // rectangles.
        // +-+---+
        // |-|---+
        // | |
        // | |
        // |-|---+
        // +-+---+

        // The vertical stroke
        context.fillRect(0, offset - lineWidth, lineWidth, groupHeight - group.style.padding + 2 * lineWidth);
        // The top horizontal stroke
        context.fillRect(0, offset - lineWidth, bracketLength, lineWidth);
        // The top horizontal stroke
        context.fillRect(0, offset + groupHeight - group.style.padding, bracketLength, lineWidth);
      }
    });

    context.restore();
  }

  /**
   * Draws page load events in the Timings track (LCP, FCP, DCL, etc.)
   */
  private drawMarkers(context: CanvasRenderingContext2D, timelineData: FlameChartTimelineData,
                      markerIndices: number[]): void {
    const {entryStartTimes, entryLevels} = timelineData;
    this.markerPositions.clear();
    context.textBaseline = 'alphabetic';
    context.save();
    context.beginPath();
    let lastMarkerLevel = -1;
    let lastMarkerX = -Infinity;
    // Markers are sorted top to bottom, right to left.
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
      const width = Math.ceil(UI.UIUtils.measureTextWidth(context, title)) + 2 * padding;
      lastMarkerX = x + width + 1;
      lastMarkerLevel = level;
      this.markerPositions.set(entryIndex, {x, width});
      context.fillStyle = this.getColorForEntry(entryIndex);
      context.fillRect(x, y, width, h - 1);
      context.fillStyle = 'white';
      context.fillText(title, x + padding, y + h - this.textBaseline);
    }
    context.strokeStyle = 'rgba(0, 0, 0, 0.2)';
    context.stroke();
    context.restore();
  }

  #drawCustomSymbols(context: CanvasRenderingContext2D, timelineData: FlameChartTimelineData): void {
    const {entryStartTimes, entryTotalTimes, entryLevels} = timelineData;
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
      // Include a `height` margin so zero-width custom symbols (e.g. layout shift diamonds) near viewport edges are not clipped.
      if (this.offsetWidth > 0 && (unclippedXEnd + height < 0 || unclippedXStart - height > this.offsetWidth)) {
        continue;
      }

      const x = unclippedXStart;
      const width = unclippedXEnd - unclippedXStart;
      const pos = drawOverride(context, x, y, width, height, time => this.chartViewport.timeToPosition(time),
                               color => this.#transformColor(entryIndex, color));
      posArray.push({entryIndex, pos});
    }
    // Place in z order so coordinatesToEntryIndex finds the highest z-index match first.
    posArray.sort((a, b) => (b.pos.z ?? 0) - (a.pos.z ?? 0));
    for (const {entryIndex, pos} of posArray) {
      this.customDrawnPositions.set(entryIndex, pos);
    }
    context.restore();
  }

  /**
   * Draws the titles of trace events in the timeline. Also calls `decorateEntry` on the data
   * provider, which can do any custom drawing on the corresponding entry's area (e.g. draw screenshots
   * in the Performance Panel timeline).
   */
  private drawEventTitles(context: CanvasRenderingContext2D, timelineData: FlameChartTimelineData,
                          titleIndices: number[]): void {
    const timeToPixel = this.chartViewport.timeToPixel();
    const textPadding = this.textPadding;
    context.save();
    context.beginPath();
    const {entryStartTimes, entryLevels, entryTotalTimes} = timelineData;
    for (let i = 0; i < titleIndices.length; ++i) {
      const entryIndex = titleIndices[i];
      const entryStartTime = entryStartTimes[entryIndex];
      const duration = entryTotalTimes[entryIndex];
      const unclippedStartX = this.chartViewport.timeToPosition(entryStartTime);
      const barX = this.#clampX(unclippedStartX);
      const unclippedEndX = this.chartViewport.timeToPosition(entryStartTime + duration);
      const barWidth = Math.min(this.#eventBarWidth(timelineData, entryIndex), this.offsetWidth);
      // For unclipped events, compute text width directly from duration and timeToPixel.
      // Because chartViewport.timeToPosition uses Math.floor, coordinate subtraction fluctuates
      // by +/-1px across subpixel pan offsets. Calculating width directly from duration keeps
      // maxBarWidth stable during horizontal panning, ensuring hits in #entryTitleCache and
      // avoiding expensive trimTextMiddle / measureText recomputations.
      const isUnclipped = unclippedStartX >= 0 && unclippedEndX <= this.offsetWidth;
      const textBarWidth = isUnclipped ? Math.max(1, Math.round(duration * timeToPixel)) : barWidth;
      const barLevel = entryLevels[entryIndex];
      const barY = this.levelToOffset(barLevel);
      const barHeight = this.#eventBarHeight(timelineData, entryIndex);
      const hasArrowDecoration = this.entryHasDecoration(entryIndex, FlameChartDecorationType.HIDDEN_DESCENDANTS_ARROW);
      // Set the max width to be the width of the bar plus some padding. If the bar has an arrow decoration and
      // the bar is wide enough for the larger version of the decoration that is a square button, also subtract
      // the width of the decoration. Because the decoration is square, its width is equal to this.barHeight.
      const maxBarWidth = (hasArrowDecoration && textBarWidth > barHeight * 2) ?
          textBarWidth - textPadding - this.barHeight :
          textBarWidth - 2 * textPadding;
      // Re-assert this.#font on every iteration. dataProvider.decorateEntry() on a previous iteration
      // may have modified context.font on the shared 2D context. Even on cache hits, context.font must
      // be restored before context.fillText() so titles are rendered in the correct font.
      context.font = this.#font;

      const text = this.#getEntryTitle(entryIndex, maxBarWidth, context);
      if (this.dataProvider.decorateEntry(entryIndex, context, text, barX, barY, barWidth, barHeight, unclippedStartX,
                                          timeToPixel, color => this.#transformColor(entryIndex, color))) {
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
  #getEntryTitle(entryIndex: number, maxBarWidth: number, context: CanvasRenderingContext2D): string|null {
    // UI.UIUtils.trimText returns an empty string for maxWidth <= 10.
    if (maxBarWidth <= 10) {
      return null;
    }
    let cached = this.#entryTitleCache.get(entryIndex);
    if (!cached) {
      const rawTitle = this.dataProvider.entryTitle(entryIndex);
      if (!rawTitle?.length) {
        this.#entryTitleCache.set(entryIndex, {rawText: null, fullWidth: 0, width: 0, text: null});
        return null;
      }
      // Cap at 200 graphemes to match UI.UIUtils.trimText and bound text measurement on long strings.
      const rawText = rawTitle.length > 200 ? Platform.StringUtilities.trimMiddle(rawTitle, 200) : rawTitle;
      const fullWidth = UI.UIUtils.measureTextWidth(context, rawText);
      cached = {rawText, fullWidth, width: 0, text: null};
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
    const text = UI.UIUtils.trimTextMiddle(context, cached.rawText, maxBarWidth);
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
  private forEachGroup(callback: (groupTop: number, groupIndex: number, group: Group, isFirstGroup: boolean,
                                  height: number) => void): void {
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

    const groupStack: Array<{
      nestingLevel: number,
      visible: boolean,
    }> = [{nestingLevel: -1, visible: true}];
    for (let i = 0; i < groups.length; ++i) {
      const groupTop = groupOffsets[i];
      const group = groups[i];
      let firstGroup = true;
      let last: {
        nestingLevel: number,
        visible: boolean,
      } = groupStack[groupStack.length - 1];
      while (last && last.nestingLevel >= group.style.nestingLevel) {
        groupStack.pop();
        firstGroup = false;
        last = groupStack[groupStack.length - 1];
      }
      last = groupStack[groupStack.length - 1];
      const parentGroupVisible = last ? last.visible : false;
      const thisGroupVisible = !group.hidden && parentGroupVisible && (!this.isGroupCollapsible(i) || group.expanded);
      groupStack.push({nestingLevel: group.style.nestingLevel, visible: Boolean(thisGroupVisible)});

      if (!this.#groupTreeRoot) {
        return;
      }
      const sortedGroupIndexes: number[] = [];

      function traverse(root: GroupTreeNode): void {
        sortedGroupIndexes.push(root.index);
        for (const child of root.children) {
          traverse(child);
        }
      }
      traverse(this.#groupTreeRoot);
      // Skip the one whose index is -1, because we added to represent the top
      // level to be the parent of all groups.
      sortedGroupIndexes.shift();

      // This shouldn't happen, because the tree should have the fake root and all groups. Add a sanity check to avoid
      // error.
      if (sortedGroupIndexes.length !== groups.length) {
        console.warn('The data from the group tree doesn\'t match the data from DataProvider.');
        return;
      }

      // Add an extra index, which is equal to the length of the |groups|, this
      // will be used for the coordinates after the last group.
      // If the coordinates after the last group, it will return in later check
      // `groupIndex >= groups.length` anyway. But add one more element to make
      // this array same length as the |groupOffsets|.
      sortedGroupIndexes.push(groups.length);

      const currentIndex = sortedGroupIndexes.indexOf(i);
      const nextOffset = groupOffsets[sortedGroupIndexes[currentIndex + 1]];
      // In edit mode all the groups are visible.
      if (!this.#inTrackConfigEditMode && (!parentGroupVisible || group.hidden)) {
        continue;
      }
      callback(groupTop, i, group, firstGroup, nextOffset - groupTop);
    }
  }

  private forEachGroupInViewport(callback: (offset: number, index: number, group: Group, isFirst: boolean,
                                            groupHeight: number) => void): void {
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
  labelWidthForGroup(context: CanvasRenderingContext2D, group: Group): number {
    context.save();
    context.font = this.#font;
    const width = EXPANSION_ARROW_INDENT * (group.style.nestingLevel + 1) + ARROW_SIDE / 2 + HEADER_LABEL_X_PADDING +
        UI.UIUtils.measureTextWidth(context, group.name) + HEADER_LABEL_X_PADDING - HEADER_LEFT_PADDING;
    context.restore();
    return width;
  }

  private drawCollapsedOverviewForGroup(group: Group, y: number, endLevel: number): void {
    const range = new Common.SegmentedRange.SegmentedRange<string>(mergeCallback);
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
      const levelIndexes: number[] = this.timelineLevels ? this.timelineLevels[level] : [];
      const rightIndexOnLevel =
          Platform.ArrayUtilities.lowerBound(levelIndexes, timeWindowRight,
                                             (time, entryIndex) => time - entryStartTimes[entryIndex]) -
          1;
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
          drawOverride(context, unclippedXStart, y, unclippedXEnd - unclippedXStart, groupBarHeight,
                       time => this.chartViewport.timeToPosition(time),
                       color => this.#transformColor(entryIndex, color));
          continue;
        }
        if (group.style.useDecoratorsForOverview && this.dataProvider.forceDecoration(entryIndex)) {
          const unclippedBarX = this.chartViewport.timeToPosition(entryStartTime);
          const barWidth = this.#eventBarWidth(this.rawTimelineData, entryIndex);

          context.beginPath();
          context.fillStyle = color;
          context.fillRect(barX, y, barWidth, groupBarHeight - 1);
          this.dataProvider.decorateEntry(entryIndex, context, '', barX, y, barWidth, groupBarHeight, unclippedBarX,
                                          timeToPixel, color => this.#transformColor(entryIndex, color));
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

    function mergeCallback<T>(a: Common.SegmentedRange.Segment<T>,
                              b: Common.SegmentedRange.Segment<T>): Common.SegmentedRange.Segment<T>|null {
      return a.data === b.data && a.end + 0.4 > b.end ? a : null;
    }
  }

  private drawFlowEvents(context: CanvasRenderingContext2D, timelineData: FlameChartTimelineData): void {
    const td = this.timelineData();
    if (!td) {
      return;
    }

    const {entryTotalTimes, entryStartTimes, entryLevels} = timelineData;
    const ratio = window.devicePixelRatio;
    const top = this.chartViewport.scrollOffset();
    const arrowLineWidth = 6;
    const arrowWidth = 3;

    context.save();
    context.scale(ratio, ratio);
    context.translate(0, -top);
    const arrowColor = ThemeSupport.ThemeSupport.instance().getComputedValue('--sys-color-on-surface-subtle');
    context.fillStyle = arrowColor;
    context.strokeStyle = arrowColor;

    for (let i = 0; i < td.initiatorsData.length; ++i) {
      const initiatorsData = td.initiatorsData[i];

      // Draw an arrow in an 'elbow connector' shape if the initiator ends before the initiated event starts, like this
      // ---
      //   |
      //   --->
      // Otherwise directly draw from the initiator start to initiated start, like this:
      // |
      // |
      // ---->
      const initiatorStartTime = entryStartTimes[initiatorsData.initiatorIndex];
      const initiatorEndTime =
          entryStartTimes[initiatorsData.initiatorIndex] + entryTotalTimes[initiatorsData.initiatorIndex];
      const initiatedStartTime = entryStartTimes[initiatorsData.eventIndex];

      const initiatorEndsBeforeInitiatedStart = initiatorEndTime < initiatedStartTime;
      const initiatorArrowStartTime = initiatorEndsBeforeInitiatedStart ?
          initiatorEndTime :
          // The blue indicator's width is 2, so add a little bit offset to start the arrow.
          Math.max(initiatorStartTime, this.chartViewport.pixelToTime(5));
      const initiatorArrowEndTime = initiatedStartTime;

      // Do not draw the initiator if it is out of the viewport
      if (initiatorArrowEndTime < this.chartViewport.windowLeftTime()) {
        continue;
      }
      let startX = this.chartViewport.timeToPosition(initiatorArrowStartTime);
      let endX = this.chartViewport.timeToPosition(initiatorArrowEndTime);

      // Draw a circle around 'collapsed entries' arrow to indicate that the initiated entry is hidden
      if (initiatorsData.isInitiatorHidden) {
        const {circleEndX} = this.drawCircleAroundCollapseArrow(initiatorsData.initiatorIndex, context, timelineData);
        // If the circle exists around the initiator, start the initiator arrow from the circle end
        if (circleEndX) {
          startX = circleEndX;
        }
      }
      if (initiatorsData.isEntryHidden) {
        const {circleStartX} = this.drawCircleAroundCollapseArrow(initiatorsData.eventIndex, context, timelineData);
        // If the circle exists around the initiated event, draw the initiator arrow until the circle beginning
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
      context.shadowColor = 'rgba(0, 0, 0, 0.3)';
      context.shadowOffsetX = 2;
      context.shadowOffsetY = 2;
      context.shadowBlur = 3;
      if (lineLength > arrowWidth) {
        // Add an arrow to the line if the line is long enough.
        context.beginPath();
        context.moveTo(endX, endY);
        context.lineTo(endX - arrowLineWidth, endY - 3);
        context.lineTo(endX - arrowLineWidth, endY + 3);
        context.fill();
      }

      if (initiatorEndsBeforeInitiatedStart) {
        // ---
        //   |
        //   --->
        context.beginPath();
        context.moveTo(startX, startY);
        context.lineTo(startX + lineLength / 2, startY);
        context.lineTo(startX + lineLength / 2, endY);
        context.lineTo(endX, endY);
        context.stroke();
      } else {
        // |
        // |
        // ---->
        context.beginPath();
        context.moveTo(startX, startY);
        context.lineTo(startX, endY);
        context.lineTo(endX, endY);
        context.stroke();
      }
    }
    context.restore();
  }

  private drawCircleAroundCollapseArrow(entryIndex: number, context: CanvasRenderingContext2D,
                                        timelineData: FlameChartTimelineData):
      {circleStartX?: number, circleEndX?: number} {
    const decorationsForEvent = timelineData.entryDecorations.at(entryIndex);
    // The circle is only drawn when the initiator arrow is going to/from some hidden entry. Make sure that the entry also has a decoration for hidden children.
    if (!decorationsForEvent?.find(decoration =>
                                       decoration.type === FlameChartDecorationType.HIDDEN_DESCENDANTS_ARROW)) {
      // This should not happen, break if it does.
      return {};
    }

    const {entryStartTimes, entryLevels} = timelineData;
    // The large version of 'hidden entries' is displayed
    // only when the bar width is over double the height.
    // We do not want to draw the circle if the arrow is not visible.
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
    context.fillStyle = '#474747';
    const triangleCenterX = barX + barWidth - this.barHeight / 2;
    const triangleCenterY = barY + this.barHeight / 2;
    const circleRadius = 6;
    context.beginPath();
    context.arc(triangleCenterX, triangleCenterY, circleRadius, 0, 2 * Math.PI);
    context.stroke();
    context.restore();

    return {circleStartX: triangleCenterX - circleRadius, circleEndX: triangleCenterX + circleRadius};
  }

  /**
   * Draws the vertical dashed lines in the timeline marking where the "Marker" events
   * happened in time.
   */
  private drawMarkerLines(): void {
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

  private updateMarkerHighlight(): void {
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
    UI.Tooltip.Tooltip.install(element, marker.title() || '');
    const style = element.style;
    style.left = barX + 'px';
    style.backgroundColor = marker.color();
    this.viewportElement.appendChild(element);
  }

  private processTimelineData(timelineData: FlameChartTimelineData|null): void {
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
      // Find matching config based on the name of the track.
      const matchingConfig = this.#persistedGroupConfig?.find(c => c.trackName === groups[i].name);

      // Priority:
      // 1. Prefer the active track config.
      // 2. If that doesn't exist, prefer any explicit state set on the group.
      // 3. If that doesn't exist, set defaults.
      const expanded = matchingConfig?.expanded ?? groups[i].expanded ?? false;
      const hidden = matchingConfig?.hidden ?? groups[i].hidden ?? false;
      groups[i].expanded = expanded;
      groups[i].hidden = hidden;
    }

    if (!this.#groupTreeRoot) {
      this.#groupTreeRoot = this.buildGroupTree(groups);
    } else {
      // When the |groupTreeRoot| is already existing, and a "new" timeline data comes, this means the new timeline data
      // is just a modification of original, so we should update the tree instead of rebuild it.
      // For example,
      // [
      //   { name: 'Test Group 0', startLevel: 0, ...},
      //   { name: 'Test Group 1', startLevel: 1, ...},
      //   { name: 'Test Group 2', startLevel: 2, ...},
      // ], and [
      //   { name: 'Test Group 0', startLevel: 0, ...},
      //   { name: 'Test Group 1', startLevel: 2, ...},
      //   { name: 'Test Group 2', startLevel: 4, ...},
      // ],
      // are the same.
      // But they and [
      //   { name: 'Test Group 0', startLevel: 0, ...},
      //   { name: 'Test Group 2', startLevel: 1, ...},
      //   { name: 'Test Group 1', startLevel: 2, ...},
      // ] are different.
      // But if the |groups| is changed (this means the group order inside the |groups| is changed), it means the
      // timeline data is a real new one, then please call |reset()| before rendering.
      this.updateGroupTree(groups, this.#groupTreeRoot);
    }

    // If we have persisted track config, apply it. This method can get called when there is no timeline data, so we check for that.
    // For now, we only apply the sorting persistence if the length of the
    // groups in the config matches the length of the current trace. In the
    // future we might want to adjust this because it means that the persisted
    // config sorting isn't that useful; the moment you import a trace with a
    // new set of groups that are a different length, we don't use it.
    if (this.#persistedGroupConfig && groups.length > 0 && this.#groupTreeRoot &&
        this.#persistedGroupConfig.length === groups.length) {
      this.#reOrderGroupsBasedOnPersistedConfig(this.#persistedGroupConfig, this.#groupTreeRoot);
    }

    this.updateLevelPositions();
    this.updateHeight();

    // If this is a new trace, we will call the reset()(See TimelineFlameChartView > setModel()), which will set the
    // |selectedGroupIndex| to -1.
    // So when |selectedGroupIndex| is not -1, it means it is the same trace file, but might have some modification
    // (like reorder the track, merge an entry, etc).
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
  #reOrderGroupsBasedOnPersistedConfig(persistedConfig: PersistedGroupConfig[], root: GroupTreeNode): void {
    function traverseAndOrderChildren(node: GroupTreeNode): void {
      if (node.children.length) {
        // Sort the children based on their visual index, meaning that the tree
        // structure is updated to reflect what the stored configuration shows.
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
  #buildGroupTreeNode(group: Group, index: number, endLevel: number): GroupTreeNode {
    return {
      index,
      nestingLevel: group.style.nestingLevel,
      startLevel: group.startLevel,
      endLevel,
      children: [],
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
  buildGroupTree(groups: Group[]): GroupTreeNode {
    // Add an extra top level. This will be used as a parent for all groups, and
    // will be used to contain the levels that not belong to any group.
    const treeRoot: GroupTreeNode = {
      index: -1,
      nestingLevel: -1,
      startLevel: 0,
      // If there is no |groups| (for example the JS Profiler), it means all the
      // levels belong to the top level, so just use the max level as the end.
      endLevel: groups.length ? groups[0].startLevel : this.dataProvider.maxStackDepth(),
      children: [],
    };
    const groupStack: GroupTreeNode[] = [treeRoot];
    for (let i = 0; i < groups.length; i++) {
      const group = groups[i];
      const currentGroupNestingLevel = group.style.nestingLevel;
      let parentGroup: GroupTreeNode = groupStack[groupStack.length - 1];
      while (parentGroup && parentGroup.nestingLevel >= currentGroupNestingLevel) {
        groupStack.pop();
        parentGroup = groupStack[groupStack.length - 1];
      }

      const nextGroup = groups[i + 1];
      // If this group is the last one, it means all the remaining levels belong
      // to this level, so just use the max level as the end.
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
  updateGroupTree(groups: Group[], root: GroupTreeNode): void {
    const maxStackDepth = this.dataProvider.maxStackDepth();

    function traverse(treeNode: GroupTreeNode): void {
      const index = treeNode.index;
      if (index < 0) {
        // For the extra top level. This will be used as a parent for all
        // groups, so it will start from level 0.
        treeNode.startLevel = 0;
        // If there is no |groups| (for example the JS Profiler), it means all the
        // levels belong to the top level, so just use the max level as the end.
        treeNode.endLevel = groups.length ? groups[0].startLevel : maxStackDepth;
      } else {
        // This shouldn't happen. If this happen, it means the |groups| from data provider is changed. Add a sanity
        // check to avoid error.
        if (!groups[index]) {
          console.warn('The |groups| is changed. ' +
                       'Please make sure the flamechart is reset after data change in the data provider');
          return;
        }
        treeNode.startLevel = groups[index].startLevel;
        const nextGroup = groups[index + 1];
        // If this group is the last one, it means all the remaining levels belong
        // to this level, so just use the max level as the end.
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
  #traverseGroupTreeAndUpdateLevelPositionsForTheGroup(groupNode: GroupTreeNode, currentOffset: number,
                                                       parentGroupIsVisible: boolean): number {
    if (!this.visibleLevels || !this.visibleLevelOffsets || !this.visibleLevelHeights || !this.groupOffsets) {
      return currentOffset;
    }

    const groups = this.rawTimelineData?.groups;
    if (!groups) {
      return currentOffset;
    }

    // This shouldn't happen. If this happen, it means the group tree is outdated. Add a sanity check to avoid error.
    if (groupNode.index >= groups.length) {
      console.warn('The data from the group tree is outdated. ' +
                   'Please make sure the flamechart is reset after data change in the data provider');
      return currentOffset;
    }

    if (groupNode.index >= 0) {
      this.groupOffsets[groupNode.index] = currentOffset;
      // If |shareHeaderLine| is false, we add the height of one more level to
      // the current offset, which will be used for the start level of current
      // group.
      // For edit mode, we will show all the groups whose name are not empty.
      if ((this.#inTrackConfigEditMode && groups[groupNode.index].name) ||
          (!groups[groupNode.index].hidden && parentGroupIsVisible && !groups[groupNode.index].style.shareHeaderLine)) {
        currentOffset += groups[groupNode.index].style.height;
      }
    }

    // If this is the top level, it is always shown.
    // Otherwise, if the parent group is visible and current group is not hidden, and this group is expanded, then this
    // group is visible.
    let thisGroupIsVisible = false;
    if (groupNode.index < 0) {
      thisGroupIsVisible = true;
    } else {
      const thisGroupIsExpanded = !(this.isGroupCollapsible(groupNode.index) && !groups[groupNode.index].expanded);
      thisGroupIsVisible = !groups[groupNode.index].hidden && thisGroupIsExpanded;
    }
    const thisGroupLevelsAreVisible = thisGroupIsVisible && parentGroupIsVisible;

    for (let level = groupNode.startLevel; level < groupNode.endLevel; level++) {
      // This shouldn't happen. If this happen, it means the group tree is outdated. Add a sanity check to avoid error.
      if (level >= this.dataProvider.maxStackDepth()) {
        console.warn('The data from the group tree is outdated. ' +
                     'Please make sure the flamechart is reset after data change in the data provider');
        return currentOffset;
      }

      // Handle offset and visibility of each level inside this group.
      const isFirstOnLevel = level === groupNode.startLevel;
      // If this is the top level group, all the levels in this group are always shown.
      // Otherwise it depends on the visibility of parent group and this group.
      let thisLevelIsVisible;
      if (groupNode.index < 0) {
        thisLevelIsVisible = true;
      } else {
        const isFirstLevelAndForOverview = isFirstOnLevel && groups[groupNode.index].style.useFirstLineForOverview;
        thisLevelIsVisible = !groups[groupNode.index].hidden &&
            (parentGroupIsVisible && (thisGroupLevelsAreVisible || isFirstLevelAndForOverview));
      }

      let height;
      if (groups[groupNode.index]) {
        // |shareHeaderLine| is false means the first level of this group is on the next level of the header.
        const isFirstLevelAndNotShareHeaderLine = isFirstOnLevel && !groups[groupNode.index].style.shareHeaderLine;
        // A group is collapsed means only ite header is visible.
        const thisGroupIsCollapsed = this.isGroupCollapsible(groupNode.index) && !groups[groupNode.index].expanded;

        if (isFirstLevelAndNotShareHeaderLine || thisGroupIsCollapsed) {
          // This means this level is only the header, so we use the height of the header for this level.
          height = groups[groupNode.index].style.height;
        } else {
          height = groups[groupNode.index].style.itemsHeight ?? this.barHeight;
        }
      } else {
        height = this.barHeight;
      }

      // If it's in edit mode, all the levels are hidden.
      this.visibleLevels[level] = this.#inTrackConfigEditMode ? false : Boolean(thisLevelIsVisible);
      this.visibleLevelOffsets[level] = currentOffset;
      this.visibleLevelHeights[level] = this.#inTrackConfigEditMode ? 0 : height;

      // If this level not belong to any group, it is always shown, otherwise we need to check if it is visible.
      if (groupNode.index < 0 ||
          (!groups[groupNode.index].hidden) &&
              (thisLevelIsVisible ||
               (parentGroupIsVisible && groups[groupNode.index].style.shareHeaderLine && isFirstOnLevel))) {
        currentOffset += this.visibleLevelHeights[level];
      }
    }

    if (groupNode.children.length === 0) {
      return currentOffset;
    }

    for (const child of groupNode.children) {
      // If the child is not the first child, we will add a padding top.
      // For edit mode, we will show all the groups whose name are not empty.
      if ((this.#inTrackConfigEditMode && groups[child.index].name) ||
          (thisGroupLevelsAreVisible && !groups[child.index]?.hidden && child !== groupNode.children[0])) {
        currentOffset += (groups[child.index].style.padding ?? 0);
      }
      currentOffset =
          this.#traverseGroupTreeAndUpdateLevelPositionsForTheGroup(child, currentOffset, thisGroupLevelsAreVisible);
    }
    return currentOffset;
  }

  private updateLevelPositions(): void {
    if (!this.#groupTreeRoot) {
      console.warn('Please make sure the new timeline data is processed before update the level positions.');
      return;
    }
    const levelCount = this.dataProvider.maxStackDepth();
    const groups = this.rawTimelineData?.groups || [];
    // Add an extra number in visibleLevelOffsets to store the end of last level
    this.visibleLevelOffsets = new Uint32Array(levelCount + 1);
    this.visibleLevelHeights = new Uint32Array(levelCount);
    this.visibleLevels = new Array(levelCount);
    // Add an extra number in groupOffsets to store the end of last group
    this.groupOffsets = new Uint32Array(groups.length + 1);
    let currentOffset = this.rulerEnabled ? RulerHeight + 2 : 2;
    // The root is always visible, so just simply set the |parentGroupIsVisible| to visible.
    currentOffset = this.#traverseGroupTreeAndUpdateLevelPositionsForTheGroup(this.#groupTreeRoot, currentOffset,
                                                                              /* parentGroupIsVisible= */ true);

    // Set the final offset to the last element of |groupOffsets| and
    // |visibleLevelOffsets|. This number represent the end of last group and
    // level.
    this.groupOffsets[groups.length] = currentOffset;
    this.visibleLevelOffsets[levelCount] = currentOffset;
  }

  private isGroupCollapsible(index: number): boolean|undefined {
    if (!this.rawTimelineData || index < 0) {
      return;
    }

    const groups = this.rawTimelineData.groups || [];
    const style = groups[index].style;
    if (style.collapsible === GroupCollapsibleState.NEVER) {
      return false;
    }
    if (!style.shareHeaderLine) {
      return style.collapsible === GroupCollapsibleState.ALWAYS;
    }
    const isLastGroup = index + 1 >= groups.length;
    if (style.collapsible === GroupCollapsibleState.IF_MULTI_ROW) {
      const nextRowStartLevel = isLastGroup ? this.dataProvider.maxStackDepth() : groups[index + 1].startLevel;
      const rowsInCurrentGroup = nextRowStartLevel - groups[index].startLevel;
      // If everything fits in one line, there's no need to offer the expand capability.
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
    // For groups that only have one line and share header line, pretend these are not collapsible
    // unless the itemsHeight does not match the headerHeight
    return style.height !== style.itemsHeight;
  }

  groupIsLastVisibleTopLevel(groupIndex: number): boolean {
    if (groupIndex < 0 || !this.rawTimelineData) {
      return true;
    }
    const group = this.rawTimelineData.groups[groupIndex];
    const visibleTopLevelGroupNumber =
        this.#groupTreeRoot?.children.filter(track => !this.rawTimelineData?.groups[track.index].hidden).length;
    return visibleTopLevelGroupNumber === 1 && group.style.nestingLevel === 0 && !group.hidden;
  }

  setSelectedEntry(entryIndex: number): void {
    // Check if the button that resets children of the entry is clicked. We need to check it even if the entry
    // clicked is not selected to avoid needing to double click
    if (this.isMouseOverRevealChildrenArrow(this.lastMouseOffsetX, entryIndex)) {
      this.modifyTree(FilterAction.RESET_CHILDREN, entryIndex);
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

  private entryHasDecoration(entryIndex: number, decorationType: FlameChartDecorationType): boolean {
    const timelineData = this.timelineData();
    if (!timelineData) {
      return false;
    }

    const decorationsForEvent = timelineData.entryDecorations.at(entryIndex);
    if (decorationsForEvent && decorationsForEvent.length >= 1) {
      return decorationsForEvent.some(decoration => decoration.type === decorationType);
    }

    return false;
  }

  getCustomDrawnPositionForEntryIndex(entryIndex: number): PositionOverride|null {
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
  getEntryDimensions(entryIndex: number): EntryDimensions|null {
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
      visible,
    };
  }

  /**
   * Update position of an Element. By default, the element is treated as a full entry and it's dimensions are set to the full entry width/length/height.
   * If isDecoration parameter is set to true, the element will be positioned on the right side of the entry and have a square shape where width == height of the entry.
   */
  private updateElementPosition(element: HTMLElement|null, entryIndex: number, isDecoration?: boolean): void {
    if (!element) {
      return;
    }
    element.classList.add('hidden');
    if (entryIndex === -1) {
      return;
    }
    const dimensions = this.getEntryDimensions(entryIndex);
    if (!dimensions) {
      return;
    }

    const style = element.style;
    style.top = dimensions.y + 'px';
    const entryHeight = dimensions.height + 1;

    // TODO(paulirish): make these changes within a RenderCoordinator.write callback.
    // Currently these (plus the scrollOffset() right above) trigger layout thrashing.
    if (isDecoration) {
      style.width = entryHeight + 'px';
      style.height = entryHeight + 'px';
      style.left = dimensions.x + dimensions.width - entryHeight + 'px';
    } else {
      style.width = dimensions.width + 'px';
      style.height = dimensions.height + 'px';
      style.left = dimensions.x + 'px';
    }
    element.classList.toggle('hidden', !dimensions.visible);
    this.viewportElement.appendChild(element);
  }

  // Updates the highlight of an Arrow button that is shown on an entry if it has hidden child entries
  private updateHiddenChildrenArrowHighlighPosition(entryIndex: number): void {
    this.revealDescendantsArrowHighlightElement.classList.add('hidden');
    /**
     * No need to update the hidden descendants arrow highlight if
     * 1. No entry is highlighted
     * 2. Mouse is not hovering over the arrow button
     */
    if (entryIndex === -1 || !this.isMouseOverRevealChildrenArrow(this.lastMouseOffsetX, entryIndex)) {
      return;
    }
    this.updateElementPosition(this.revealDescendantsArrowHighlightElement, entryIndex, true);
  }

  /**
   * Clamps a horizontal pixel position to the visible bounds of the flame chart canvas.
   */
  #clampX(x: number): number {
    return Platform.NumberUtilities.clamp(x, 0, this.offsetWidth);
  }

  /**
   * Converts a timeline timestamp to a horizontal pixel position clamped to the visible canvas bounds.
   */
  private timeToPositionClipped(time: number): number {
    return this.#clampX(this.chartViewport.timeToPosition(time));
  }

  /**
   * Returns the amount of pixels a group is vertically offset in the flame chart.
   * Now this function is only used for tests.
   */
  groupIndexToOffsetForTest(groupIndex: number): number {
    if (!this.groupOffsets) {
      throw new Error('No visible group offsets');
    }
    return this.groupOffsets[groupIndex];
  }

  /**
   * Set the edit mode.
   * Now this function is only used for tests.
   */
  setEditModeForTest(editMode: boolean): void {
    this.#inTrackConfigEditMode = editMode;
  }

  set tooltipElement(element: HTMLElement) {
    if (this.popoverElement === element) {
      return;
    }
    // Empty the previous element and forget what it showed, so the next
    // popover update renders into the new element instead of being skipped.
    this.#renderPopover(nothing);
    if (this.popoverElement.parentElement === this.viewportElement) {
      this.popoverElement.remove();
    }
    this.popoverElement = element;
    this.lastPopoverState = {entryIndex: -1, groupIndex: -1, hiddenEntriesPopover: false};
    if (this.#searchResultEntryIndex !== null) {
      this.showPopoverForSearchResult(this.#searchResultEntryIndex);
    }
  }

  getPopoverElementForTest(): HTMLElement {
    return this.popoverElement;
  }

  /**
   * Returns the visibility of a level in the.
   * flame chart.
   */
  levelIsVisible(level: number): boolean {
    if (!this.visibleLevels) {
      throw new Error('No level visiblibities');
    }
    return this.visibleLevels[level];
  }

  /**
   * Returns the amount of pixels a level is vertically offset in the.
   * flame chart.
   */
  levelToOffset(level: number): number {
    if (!this.visibleLevelOffsets) {
      throw new Error('No visible level offsets');
    }
    return this.visibleLevelOffsets[level];
  }

  levelHeight(level: number): number {
    if (!this.visibleLevelHeights) {
      throw new Error('No visible level heights');
    }
    return this.visibleLevelHeights[level];
  }

  private updateBoundaries(): void {
    this.totalTime = this.dataProvider.totalTime();
    this.#minimumBoundary = this.dataProvider.minimumBoundary();
    this.chartViewport.setBoundaries(this.#minimumBoundary, this.totalTime);
  }

  private updateHeight(): void {
    this.chartViewport.setContentHeight(this.totalContentHeight());
  }

  /**
   * This is the total height that would be required to render the flame chart
   * with no overflows.
   */
  totalContentHeight(): number {
    return this.levelToOffset(this.dataProvider.maxStackDepth()) + 2;
  }

  override onResize(): void {
    // Clear the rect cache because we have been resized.
    this.#canvasBoundingClientRect = null;
    this.scheduleUpdate();
  }

  setPersistedConfig(config: PersistedGroupConfig[]|null): void {
    this.#persistedGroupConfig = config;
  }

  update(): void {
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
  reset(): void {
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
      hiddenEntriesPopover: false,
    };
    this.#persistedGroupConfig = null;
  }

  scheduleUpdate(): void {
    this.chartViewport.scheduleUpdate();
  }

  private enabled(): boolean {
    return this.rawTimelineDataLength !== 0;
  }

  computePosition(time: number): number {
    return this.chartViewport.timeToPosition(time);
  }

  formatValue(value: number, precision?: number): string {
    return this.dataProvider.formatValue(value - this.zeroTime(), precision);
  }

  maximumBoundary(): Trace.Types.Timing.Milli {
    return Trace.Types.Timing.Milli(this.chartViewport.windowRightTime());
  }

  minimumBoundary(): Trace.Types.Timing.Milli {
    return Trace.Types.Timing.Milli(this.chartViewport.windowLeftTime());
  }

  zeroTime(): Trace.Types.Timing.Milli {
    return Trace.Types.Timing.Milli(this.dataProvider.minimumBoundary());
  }

  boundarySpan(): Trace.Types.Timing.Milli {
    return Trace.Types.Timing.Milli(this.maximumBoundary() - this.minimumBoundary());
  }
  getDimIndices(): Uint8Array<ArrayBufferLike>|null {
    return this.dimIndices || null;
  }
}

export const RulerHeight = 15;
export const MinimalTimeWindowMs = 0.5;

/**
 * initiatorIndex is the index of the initiator entry and
 * eventIndex is the entry initiated by it.
 * However, if isEntryHidden or isInitiatorHidden are set to true,
 * it means that the actual initiator or initiated entry is hidden
 * by some context menu action and the indexes in initiatorIndex
 * or/and eventIndex are for the entries that are the closest
 * modified by an actions ancestors to them.
 */
export interface FlameChartInitiatorData {
  initiatorIndex: number;
  eventIndex: number;
  isEntryHidden?: boolean;
  isInitiatorHidden?: boolean;
}

export const enum FlameChartDecorationType {
  CANDY = 'CANDY',
  WARNING_TRIANGLE = 'WARNING_TRIANGLE',
  HIDDEN_DESCENDANTS_ARROW = 'HIDDEN_DESCENDANTS_ARROW',
}

/**
 * Represents a decoration that can be added to event. Each event can have as
 * many decorations as required.
 *
 * It is anticipated in the future that we will add to this as we want to
 * annotate events in more ways.
 *
 * This work is being tracked in crbug.com/1434297.
 **/
export type FlameChartDecoration = {
  type: FlameChartDecorationType.CANDY,
  /**
   * Relative to entry's ts. We often only want to highlight problem parts of events, so this time sets the minimum
   * time at which the candystriping will start. If you want to candystripe the entire event, set this to 0.
   */
  startAtTime: Trace.Types.Timing.Micro,
}|{
  type: FlameChartDecorationType.WARNING_TRIANGLE,
  customStartTime?: Trace.Types.Timing.Micro,
  customEndTime?: Trace.Types.Timing.Micro,
}|{
  type: FlameChartDecorationType.HIDDEN_DESCENDANTS_ARROW,
};

// We have to ensure we draw the decorations in a particular order; warning
// triangles always go on top of any candy stripes.
const decorationDrawOrder: Record<FlameChartDecorationType, number> = {
  CANDY: 1,
  WARNING_TRIANGLE: 2,
  HIDDEN_DESCENDANTS_ARROW: 3,
};

export function sortDecorationsForRenderingOrder(decorations: FlameChartDecoration[]): void {
  decorations.sort((decoration1, decoration2) => {
    return decorationDrawOrder[decoration1.type] - decorationDrawOrder[decoration2.type];
  });
}

export class FlameChartTimelineData {
  entryLevels: number[]|Uint16Array;
  entryTotalTimes: number[]|Float32Array;
  entryStartTimes: number[]|Float64Array;
  /**
   * An array of entry decorations, where each item in the array is an array of
   * decorations for the event at that index.
   **/
  entryDecorations: FlameChartDecoration[][];
  groups: Group[];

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
  markers: FlameChartMarker[];

  // These four arrays are used to draw the initiator arrows, and if there are
  // multiple arrows, they should be a chain.
  initiatorsData: FlameChartInitiatorData[];

  selectedGroup: Group|null;
  private constructor(entryLevels: number[]|Uint16Array, entryTotalTimes: number[]|Float32Array,
                      entryStartTimes: number[]|Float64Array, groups: Group[]|null,
                      entryDecorations: FlameChartDecoration[][] = [], initiatorsData: FlameChartInitiatorData[] = []) {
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
  static create(data: {
    entryLevels: FlameChartTimelineData['entryLevels'],
    entryTotalTimes: FlameChartTimelineData['entryTotalTimes'],
    entryStartTimes: FlameChartTimelineData['entryStartTimes'],
    groups: FlameChartTimelineData['groups']|null,
    entryDecorations?: FlameChartDecoration[][],
    initiatorsData?: FlameChartTimelineData['initiatorsData'],
  }): FlameChartTimelineData {
    return new FlameChartTimelineData(data.entryLevels, data.entryTotalTimes, data.entryStartTimes, data.groups,
                                      data.entryDecorations || [], data.initiatorsData || []);
  }

  // TODO(crbug.com/1501055) Thinking about refactor this class, so we can avoid create a new object when modifying the
  // flame chart.
  static createEmpty(): FlameChartTimelineData {
    return new FlameChartTimelineData(
        [],  // entry levels: what level on the timeline is an event on,
        [],  // entry total times: the total duration of an event,
        [],  // entry start times: the start time of a given event,
        [],  // groups: a list of flame chart groups, which roughly correlate to each individual track
    );
  }

  emptyInitiators(): void {
    this.initiatorsData = [];
  }
}

export interface DataProviderSearchResult {
  index: number;
  startTimeMilli: Trace.Types.Timing.Milli;
  provider: 'main'|'network'|'other';
}

export interface DataProviderSearchResult {
  index: number;
  startTimeMilli: Trace.Types.Timing.Milli;
  provider: 'main'|'network'|'other';
}

export interface FlameChartDataProvider {
  setPersistedGroupConfigSetting?(setting: Common.Settings.Setting<PersistedGroupConfig[]|null>): void;

  minimumBoundary(): number;

  totalTime(): number;

  formatValue(value: number, precision?: number): string;

  maxStackDepth(): number;

  /**
   * Construct the data for the FlameChart. Note that this method is called
   * multiple times. It is expected that the implementor cache the data
   * aggressively and only rebuild if the flag is passed.
   */
  timelineData(rebuild?: boolean): FlameChartTimelineData|null;

  preparePopoverElement(entryIndex: number): Element|TemplateResult|null;

  preparePopoverForCollapsedArrow?(entryIndex: number): Element|TemplateResult|null;

  canJumpToEntry(entryIndex: number): boolean;

  entryTitle(entryIndex: number): string|null;

  entryFont(entryIndex: number): string|null;

  /**
   * Return empty string '' if the entry has no generic background fill and
   * should be skipped during batch drawing (e.g. for custom-decorated entries).
   */
  entryColor(entryIndex: number): string;

  decorateEntry(entryIndex: number, context: CanvasRenderingContext2D, text: string|null, barX: number, barY: number,
                barWidth: number, barHeight: number, unclippedBarX: number, timeToPixelRatio: number,
                transformColor?: (color: string) => string): boolean;

  forceDecoration(entryIndex: number): boolean;

  forceDrawableLevel?(level: number): boolean;

  textColor(entryIndex: number): string;

  mainFrameNavigationStartEvents?(): readonly Trace.Types.Events.NavigationStart[];

  hasTrackConfigurationMode(): boolean;

  // The following functions are optional and are used in Performance panel.
  eventByIndex?(entryIndex: number): Trace.Types.Events.Event|null;

  indexForEvent?(event: Trace.Types.Events.Event|Trace.Types.Events.LegacyTimelineFrame): number|null;

  buildFlowForInitiator?(index: number): unknown;

  customizedContextMenu?
      (event: MouseEvent, eventIndex: number, groupIndex: number): UI.ContextMenu.ContextMenu|undefined;

  search?(visibleWindow: Trace.Types.Timing.TraceWindowMicro,
          filter?: Trace.Extras.TraceFilter.TraceFilter): DataProviderSearchResult[];

  // The following three functions are used for the flame chart entry customization.
  modifyTree?(action: FilterAction, entryIndex: number): void;

  findPossibleContextMenuActions?(node: number): PossibleFilterActions|void;

  handleFlameChartTransformKeyboardEvent?(event: KeyboardEvent, entryIndex: number, groupIndex: number): void;

  groupForEvent?(entryIndex: number): Group|null;

  getDrawOverride?(entryIndex: number): DrawOverride|undefined;

  /**
   * Used when the user re-orders / hides / shows tracks to notify the data
   * provider. The data provider can choose to store this data in order to have
   * the user's view persisted in memory and/or to disk when the trace is saved.
   */
  handleTrackConfigurationChange?(groups: readonly Group[], indexesInVisualOrder: number[]): void;
}

export interface FlameChartMarker {
  startTime(): number;
  color(): string;
  title(): string|null;
  draw(context: CanvasRenderingContext2D, x: number, height: number, pixelsPerMillisecond: number): void;
}

export const enum Events {
  /**
   * Emitted when the <canvas> element of the FlameChart is focused by the user.
   **/
  CANVAS_FOCUSED = 'CanvasFocused',
  /**
   * Emitted when an event is selected by either mouse click, or hitting
   * <enter> on the keyboard - e.g. the same actions that would invoke a
   * <button> element.
   *
   * Will be emitted with a number which is the index of the entry that has
   * been selected, or -1 if no entry is selected (e.g the user has clicked
   * away from any events)
   */
  ENTRY_INVOKED = 'EntryInvoked',
  // Emitted when entry label annotation is added through a shortcut or a context menu.
  ENTRY_LABEL_ANNOTATION_ADDED = 'EntryLabelAnnotationAdded',
  // Emitted when entries link annotation is added through a shortcut or a context menu.
  ENTRIES_LINK_ANNOTATION_CREATED = 'EntriesLinkAnnotationCreated',
  /**
   * Emitted when the user enters or exits 'reorder tracks' view.
   * If the event value is 'true', the 'reorder tracks' state was entered,
   * if it's false, the reorder state was exited.
   */
  TRACKS_REORDER_STATE_CHANGED = 'TracksReorderStateChange',
  /**
   * Emitted when an event is selected via keyboard navigation using the arrow
   * keys.
   *
   * Will be emitted with a number which is the index of the entry that has
   * been selected, or -1 if no entry is selected.
   */
  ENTRY_SELECTED = 'EntrySelected',
  /**
   * Emitted when an event is hovered over with the mouse.
   *
   * Will be emitted with a number which is the index of the entry that has
   * been hovered on, or -1 if no entry is selected (the user has moved their
   * mouse off the event)
   */
  ENTRY_HOVERED = 'EntryHovered',

  LATEST_DRAW_DIMENSIONS = 'LatestDrawDimensions',

  MOUSE_MOVE = 'MouseMove',
}

export interface EntryDimensions {
  /** X coordinate in pixels relative to the flame chart viewport canvas. */
  x: number;
  /** Y coordinate in pixels relative to the flame chart viewport canvas, adjusted for vertical scroll. */
  y: number;
  /** Rendered width in pixels (minimum 2px). */
  width: number;
  /** Rendered height in pixels excluding the 1px inter-level border gap. */
  height: number;
  /** Indicates whether the entry is currently visible within the timeline data. */
  visible: boolean;
}

export interface EventTypes {
  [Events.ENTRY_LABEL_ANNOTATION_ADDED]: {
    entryIndex: number,
    withLinkCreationButton: boolean,
  };
  [Events.ENTRIES_LINK_ANNOTATION_CREATED]: {
    entryFromIndex: number,
  };
  [Events.TRACKS_REORDER_STATE_CHANGED]: boolean;
  [Events.CANVAS_FOCUSED]: number|void;
  [Events.ENTRY_INVOKED]: number;
  [Events.ENTRY_SELECTED]: number;
  [Events.ENTRY_HOVERED]: number;
  [Events.LATEST_DRAW_DIMENSIONS]: {
    chart: {
      widthPixels: number,
      heightPixels: number,
      scrollOffsetPixels: number,
      allGroupsCollapsed: boolean,
    },
    traceWindow: Trace.Types.Timing.TraceWindowMicro,
  };
  [Events.MOUSE_MOVE]: {
    mouseEvent: MouseEvent,
    timeInMicroSeconds: Trace.Types.Timing.Micro,
  };
}

export interface Group {
  name: Common.UIString.LocalizedString;
  subtitle?: Common.UIString.LocalizedString;
  startLevel: number;
  expanded?: boolean;
  hidden?: boolean;
  selectable?: boolean;
  style: GroupStyle;
  /** Should be turned on if the track supports user editable stacks. */
  showStackContextMenu?: boolean;
  jslogContext?: string;
  /** A full, non-truncated description of the track (e.g. full title with URL) to be shown in the tooltip on hover. */
  fullTrackName?: string;
  /** The raw URL of the track, if applicable, used for right-click copy actions. */
  url?: string;
}

export interface GroupStyle {
  height: number;
  padding: number;
  collapsible: GroupCollapsibleState;
  /** The color of the group title text. */
  color: string;
  /**
   * The background color of the group title when the track is collapsed,
   * and this is usually around same length as the title text.
   */
  backgroundColor: string;
  nestingLevel: number;
  itemsHeight?: number;
  /** Allow entries to be placed on the same horizontal level as the text heading. True by default for Timeline */
  // TODO(paulirish): Attempt to remove with this behavior always true
  shareHeaderLine?: boolean;
  useFirstLineForOverview?: boolean;
  useDecoratorsForOverview?: boolean;
}

/**
 * Persists the configuration state of a group. When a trace is recorded /
 * imported, we see if we can match any persisted config to each track based on
 * its name, and if we can, we apply the config to it.
 */
export interface PersistedGroupConfig {
  trackName: string;
  hidden: boolean;
  expanded: boolean;
  originalIndex: number;
  visualIndex: number;
}

export interface PopoverOffsetOptions {
  /** The horizontal offset of the mouse relative to the flame chart. */
  mouseX: number;
  /** The vertical offset of the mouse relative to the flame chart. */
  mouseY: number;
  /** The width of the parent container holding the popover. */
  parentWidth: number;
  /** The height of the parent container holding the popover. */
  parentHeight: number;
  /** The measured width of the popover element itself. */
  infoWidth: number;
  /** The measured height of the popover element itself. */
  infoHeight: number;
  /** The horizontal offset spacing to keep between the popover and the mouse position. */
  offsetX: number;
  /** The vertical offset spacing to keep between the popover and the mouse position. */
  offsetY: number;
}

/**
 * Calculates the positioning coordinates (x, y) for a popover window relative to the mouse.
 *
 * It uses a two-pass quadrant placement algorithm:
 * - Pass 0: Tries to find a quadrant where the popover fits fully on screen without overlapping the mouse.
 * - Pass 1: Relaxed fit; allows overlapping the mouse if the popover is too large for the available space,
 *   clamping it strictly to remain within the parent bounds [0, parentWidth - infoWidth].
 *
 * Quadrants:
 * 0: bottom-right (x + offsetX, y + offsetY)
 * 1: top-right (x + offsetX, y - offsetY - height)
 * 2: bottom-left (x - offsetX - width, y + offsetY)
 * 3: top-left (x - offsetX - width, y - offsetY - height)
 */
export function calculatePopoverOffset(options: PopoverOffsetOptions): {x: number, y: number} {
  const {mouseX, mouseY, parentWidth, parentHeight, infoWidth, infoHeight, offsetX, offsetY} = options;

  const quadrants = [
    {left: false, top: false},  // 0: Bottom-Right
    {left: false, top: true},   // 1: Top-Right
    {left: true, top: false},   // 2: Bottom-Left
    {left: true, top: true},    // 3: Top-Left
  ];

  let x = 0;
  let y = 0;

  for (let pass = 0; pass < 2; ++pass) {
    for (const {left, top} of quadrants) {
      const dx = left ? -offsetX - infoWidth : offsetX;
      const dy = top ? -offsetY - infoHeight : offsetY;

      // Ensure upper bound of clamp is never negative (minimum of 0) to avoid errors when infoWidth/infoHeight > parent container bounds
      x = Platform.NumberUtilities.clamp(mouseX + dx, 0, Math.max(0, parentWidth - infoWidth));
      y = Platform.NumberUtilities.clamp(mouseY + dy, 0, Math.max(0, parentHeight - infoHeight));

      const mouseOverlapsX = mouseX > x && mouseX < x + infoWidth;
      const mouseOverlapsY = mouseY > y && mouseY < y + infoHeight;

      const popoverFits = pass === 0 ? (!mouseOverlapsX && !mouseOverlapsY) : !(mouseOverlapsX && mouseOverlapsY);

      if (popoverFits) {
        return {x, y};
      }
    }
  }
  return {x, y};
}

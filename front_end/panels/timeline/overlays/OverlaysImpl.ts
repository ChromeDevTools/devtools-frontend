// Copyright 2024 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
/* eslint-disable @devtools/no-imperative-dom-api */
/* eslint-disable @devtools/no-lit-render-outside-of-view */

import * as Common from '../../../core/common/common.js';
import * as i18n from '../../../core/i18n/i18n.js';
import * as Platform from '../../../core/platform/platform.js';
import * as AIAssistance from '../../../models/ai_assistance/ai_assistance.js';
import * as Trace from '../../../models/trace/trace.js';
import type * as PerfUI from '../../../ui/legacy/components/perf_ui/perf_ui.js';
import * as UI from '../../../ui/legacy/legacy.js';
import {Directives, html, nothing, render, type TemplateResult} from '../../../ui/lit/lit.js';
import * as SettingsUI from '../../../ui/settings/settings.js';
import * as VisualLogging from '../../../ui/visual_logging/visual_logging.js';

import * as Components from './components/components.js';

const UIStrings = {
  /**
   * @description Tooltip text indicating that a metric was observed in the local environment in the Performance panel.
   * @example {LCP} PH1
   */
  fieldMetricMarkerLocal: '{PH1} - Local',

  /**
   * @description Tooltip text indicating that a metric was observed in the field (from Chrome UX Report data) for a specific page scope in the Performance panel.
   * @example {LCP} PH1
   * @example {URL} PH2
   */
  fieldMetricMarkerField: '{PH1} - Field ({PH2})',
  /**
   * @description Text for the page scope option that selects the specific URL instead of its entire origin in the Performance panel.
   */
  urlOption: 'URL',
  /**
   * @description Text for the page scope option that selects the entire origin instead of its specific URL in the Performance panel.
   */
  originOption: 'Origin',
} as const;
const str_ = i18n.i18n.registerUIStrings('panels/timeline/overlays/OverlaysImpl.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);
const {widget} = UI.Widget;

/**
 * Below the network track there is a resize bar the user can click and drag.
 */
const NETWORK_RESIZE_ELEM_HEIGHT_PX = 8;

/**
 * Represents which flamechart an entry is rendered in.
 * We need to know this because when we place an overlay for an entry we need
 * to adjust its Y value if it's in the main chart which is drawn below the
 * network chart
 */
export type EntryChartLocation = 'main'|'network';

/**
 * Given a list of overlays, this method will calculate the smallest possible
 * trace window that will contain all of the overlays.
 * `overlays` is expected to be non-empty, and this will return `null` if it is empty.
 */
export function traceWindowContainingOverlays(overlays: Trace.Types.Overlays.Overlay[]):
    Trace.Types.Timing.TraceWindowMicro|null {
  const windows = overlays.map(Trace.Helpers.Timing.traceWindowFromOverlay).filter(b => !!b);
  return Trace.Helpers.Timing.combineTraceWindowsMicro(windows);
}

/**
 * Get a list of entries for a given overlay.
 */
export function entriesForOverlay(overlay: Trace.Types.Overlays.Overlay): readonly Trace.Types.Overlays.OverlayEntry[] {
  const entries: Trace.Types.Overlays.OverlayEntry[] = [];

  switch (overlay.type) {
    case 'ENTRY_SELECTED': {
      entries.push(overlay.entry);
      break;
    }
    case 'ENTRY_OUTLINE': {
      entries.push(overlay.entry);
      break;
    }
    case 'TIME_RANGE': {
      // Time ranges are not associated with entries.
      break;
    }
    case 'ENTRY_LABEL': {
      entries.push(overlay.entry);
      break;
    }
    case 'ENTRIES_LINK': {
      entries.push(overlay.entryFrom);
      if (overlay.entryTo) {
        entries.push(overlay.entryTo);
      }
      break;
    }
    case 'TIMESPAN_BREAKDOWN': {
      if (overlay.entry) {
        entries.push(overlay.entry);
      }
      break;
    }
    case 'TIMESTAMP_MARKER': {
      // This overlay type isn't associated to any entry, so just break here.
      break;
    }
    case 'CANDY_STRIPED_TIME_RANGE': {
      entries.push(overlay.entry);
      break;
    }
    case 'TIMINGS_MARKER': {
      entries.push(...overlay.entries);
      break;
    }
    case 'BOTTOM_INFO_BAR':
      break;
    case 'COMMENT_PIN': {
      entries.push(overlay.entry);
      break;
    }
    default:
      Platform.assertNever(overlay, `Unknown overlay type ${JSON.stringify(overlay)}`);
  }

  return entries;
}
export function chartForEntry(entry: Trace.Types.Overlays.OverlayEntry): EntryChartLocation {
  if (Trace.Types.Events.isNetworkTrackEntry(entry)) {
    return 'network';
  }

  return 'main';
}

export interface TimelineOverlaySetOptions {
  /** Whether to update the trace window. Defaults to false. */
  updateTraceWindow?: boolean;
  /**
   * If updateTraceWindow is true, this is the total amount of space added as margins to the
   * side of the bounds represented by the overlays, represented as a percentage relative to
   * the width of the overlay bounds. The space is split evenly on either side of the overlay
   * bounds. The intention is to neatly center the overlays in the middle of the viewport, with
   * some additional context on either side.
   *
   * If 0, no margins will be added, and the precise bounds defined by the overlays will be used.
   *
   * If not provided, 100 is used (25% margin, 50% overlays, 25% margin).
   */
  updateTraceWindowPercentage?: number;
}

/**
 * Denotes overlays that are singletons; only one of these will be allowed to
 * exist at any given time. If one exists and the add() method is called, the
 * new overlay will replace the existing one.
 */
type SingletonOverlay = Trace.Types.Overlays.EntrySelected|Trace.Types.Overlays.TimestampMarker;
export function overlayIsSingleton(overlay: Trace.Types.Overlays.Overlay): overlay is SingletonOverlay {
  return overlayTypeIsSingleton(overlay.type);
}

export function overlayTypeIsSingleton(type: Trace.Types.Overlays.Overlay['type']): type is SingletonOverlay['type'] {
  return type === 'TIMESTAMP_MARKER' || type === 'ENTRY_SELECTED' || type === 'BOTTOM_INFO_BAR';
}

/**
 * To be able to draw overlays accurately at the correct pixel position, we
 * need a variety of pixel values from both flame charts (Network and "Rest").
 * As each FlameChart draws, it emits an event with its latest set of
 * dimensions. That updates the Overlays and causes them to redraw.
 * Note that we can't use the visible trace window from the TraceBounds
 * service as that can get out of sync with rapid FlameChart draws. To ensure
 * we draw overlays smoothly as the FlameChart renders we use the latest values
 * provided to us from the FlameChart. In `FlameChart#draw` we dispatch an
 * event containing the latest dimensions, and those are passed into the
 * Overlays system via TimelineFlameChartView.
 */
interface ActiveDimensions {
  trace: {
    visibleWindow: Trace.Types.Timing.TraceWindowMicro|null,
  };
  charts: {
    main: FlameChartDimensions|null,
    network: FlameChartDimensions|null,
  };
}

/**
 * The dimensions each flame chart reports. Note that in the current UI they
 * will always have the same width, so theoretically we could only gather that
 * from one chart, but we gather it from both for simplicity and to cover us in
 * the future should the UI change and the charts have different widths.
 */
interface FlameChartDimensions {
  widthPixels: number;
  heightPixels: number;
  scrollOffsetPixels: number;
  // If every single group (e.g. track) within the chart is collapsed or not.
  // This matters because in the network track if every group (there is only
  // one) is collapsed, there is no resizer bar shown, which impacts our pixel
  // calculations for overlay positioning.
  allGroupsCollapsed: boolean;
}

export interface TimelineCharts {
  mainChart: PerfUI.FlameChart.FlameChart;
  mainProvider: PerfUI.FlameChart.FlameChartDataProvider;
  networkChart: PerfUI.FlameChart.FlameChart;
  networkProvider: PerfUI.FlameChart.FlameChartDataProvider;
}

export interface OverlayEntryQueries {
  parsedTrace: () => Trace.TraceModel.ParsedTrace | null;
  isEntryCollapsedByUser: (entry: Trace.Types.Events.Event) => boolean;
  firstVisibleParentForEntry: (entry: Trace.Types.Events.Event) => Trace.Types.Events.Event | null;
}

/**
 * An event dispatched when one of the Annotation Overlays (overlay created by the user,
 * ex. Trace.Types.Overlays.EntryLabel) is removed or updated. When one of the Annotation Overlays is removed or updated,
 * ModificationsManager listens to this event and updates the current annotations.
 **/
export type UpdateAction = 'Remove'|'Update';
export class AnnotationOverlayActionEvent extends Event {
  static readonly eventName = 'annotationoverlayactionsevent';

  constructor(public overlay: Trace.Types.Overlays.Overlay, public action: UpdateAction) {
    super(AnnotationOverlayActionEvent.eventName);
  }
}
export class ConsentDialogVisibilityChange extends Event {
  static readonly eventName = 'consentdialogvisibilitychange';
  constructor(public isVisible: boolean) {
    super(ConsentDialogVisibilityChange.eventName, {bubbles: true, composed: true});
  }
}

export class TimeRangeMouseOverEvent extends Event {
  static readonly eventName = 'timerangemouseoverevent';

  constructor(public overlay: Trace.Types.Overlays.TimeRangeLabel) {
    super(TimeRangeMouseOverEvent.eventName, {bubbles: true});
  }
}

export class TimeRangeMouseOutEvent extends Event {
  static readonly eventName = 'timerangemouseoutevent';

  constructor() {
    super(TimeRangeMouseOutEvent.eventName, {bubbles: true});
  }
}

export class EntryLabelMouseClick extends Event {
  static readonly eventName = 'entrylabelmouseclick';
  constructor(public overlay: Trace.Types.Overlays.EntryLabel) {
    super(EntryLabelMouseClick.eventName, {composed: true, bubbles: true});
  }
}

interface EntriesLinkVisibleEntries {
  entryFrom: Trace.Types.Events.Event;
  entryTo: Trace.Types.Events.Event|undefined;
  entryFromIsSource: boolean;
  entryToIsSource: boolean;
}

/**
 * The default height of an Infobar in pixels before it is rendered.
 */
const DEFAULT_BANNER_HEIGHT_PX = 40;

function renderOverlayPopover(adjustedTimestamp: Trace.Types.Timing.Micro, name: string,
                              fieldResult: Trace.Types.Overlays.TimingsMarkerFieldResult|undefined): TemplateResult {
  let fieldMetricTitle: string|null = null;
  if (fieldResult) {
    let scope: string = fieldResult.pageScope;
    if (fieldResult.pageScope === 'url') {
      scope = i18nString(UIStrings.urlOption);
    } else if (fieldResult.pageScope === 'origin') {
      scope = i18nString(UIStrings.originOption);
    }
    fieldMetricTitle = i18nString(UIStrings.fieldMetricMarkerField, {
      PH1: name,
      PH2: scope,
    });
  }

  // clang-format off
  return html`
    <div>
      <div class="overlay-popover">
        <span class="overlay-popover-time">${i18n.TimeUtilities.formatMicroSecondsTime(adjustedTimestamp)}</span>
        <span class="overlay-popover-title">${
          fieldResult ? i18nString(UIStrings.fieldMetricMarkerLocal, {PH1: name}) : name
        }</span>
      </div>
      ${fieldResult && fieldMetricTitle !== null ? html`
        <div class="overlay-popover">
          <span class="overlay-popover-time">${i18n.TimeUtilities.formatMicroSecondsTime(fieldResult.value)}</span>
          <span class="overlay-popover-title">${fieldMetricTitle}</span>
        </div>
      ` : nothing}
    </div>
  `;
  // clang-format on
}

/**
 * The position of the border around an entry, in pixels.
 */
export interface EntryBorderOutlinePosition {
  /**
   * The height of the entry, including any part that is cut off.
   */
  entryHeight: number;
  /**
   * The width of the visible part of the entry.
   */
  entryWidth: number;
  /**
   * The height of the visible part of the entry.
   */
  height: number;
  /**
   * The height of the part of the entry that is cut off.
   */
  cutOffHeight: number;
  cutOffTop: boolean;
  cutOffBottom: boolean;
  cutOffRight: boolean;
  x: number;
  y: number;
}

interface BaseOverlayViewItem<T extends Trace.Types.Overlays.Overlay> {
  overlay: T;
  jslogContext: string|null;
  isVisible: boolean|null;
}

export interface EntrySelectedOverlayViewItem extends BaseOverlayViewItem<Trace.Types.Overlays.EntrySelected> {
  type: 'ENTRY_SELECTED';
  position: EntryBorderOutlinePosition|null;
  chartName: EntryChartLocation;
}

export interface EntryOutlineOverlayViewItem extends BaseOverlayViewItem<Trace.Types.Overlays.EntryOutline> {
  type: 'ENTRY_OUTLINE';
  outlineReason: Trace.Types.Overlays.EntryOutline['outlineReason'];
  position: EntryBorderOutlinePosition|null;
  chartName: EntryChartLocation;
}

export interface CommentPinOverlayViewItem extends BaseOverlayViewItem<Trace.Types.Overlays.CommentPin> {
  type: 'COMMENT_PIN';
  position: EntryBorderOutlinePosition|null;
  chartName: EntryChartLocation;
}

export interface TimeRangeOverlayViewItem extends BaseOverlayViewItem<Trace.Types.Overlays.TimeRangeLabel> {
  type: 'TIME_RANGE';
  label: string;
  duration: Trace.Types.Timing.Micro|null;
  canvasRect: DOMRect|null;
  left: number|null;
  width: number|null;
  overlapClasses: string[];
}

export interface EntryLabelOverlayViewItem extends BaseOverlayViewItem<Trace.Types.Overlays.EntryLabel> {
  type: 'ENTRY_LABEL';
  label: string;
  shouldDrawBelowEntry: boolean;
  callTree: AIAssistance.AICallTree.AICallTree|null;
  entryHighlight: Components.EntryLabelOverlay.EntryHighlight|null;
  top: number|null;
  left: number|null;
  width: number|null;
  opacity: string|null;
  zIndex: string|null;
  bringForward: boolean;
}

export interface EntriesLinkOverlayViewItem extends BaseOverlayViewItem<Trace.Types.Overlays.EntriesLink> {
  type: 'ENTRIES_LINK';
  hasValidEntries: boolean;
  hasValidFromPosition: boolean;
  fromEntryCoordinateAndDimensions: Components.EntriesLinkOverlay.EntryDimensionAndCoordinates;
  toEntryCoordinateAndDimensions: Components.EntriesLinkOverlay.ToEntryDimensionAndCoordinates;
  linkState: Trace.Types.File.EntriesLinkState;
  canvasRect: DOMRect|null;
  hideArrow: boolean;
  fromEntryIsSource: boolean;
  toEntryIsSource: boolean;
  entriesVisibility: {fromEntryVisibility: boolean, toEntryVisibility: boolean};
}

export interface TimespanBreakdownOverlayViewItem extends BaseOverlayViewItem<Trace.Types.Overlays.TimespanBreakdown> {
  type: 'TIMESPAN_BREAKDOWN';
  positionedByEvent: boolean;
  isBelowEntry: boolean;
  canvasRect: DOMRect|null;
  sections: Trace.Types.Overlays.TimespanBreakdownEntryBreakdown[];
  left: number|null;
  width: number|null;
  widths: Components.TimespanBreakdownOverlay.SectionPosition[]|null;
  maxHeight: number|null;
  top: number|null;
}

export interface TimestampMarkerOverlayViewItem extends BaseOverlayViewItem<Trace.Types.Overlays.TimestampMarker> {
  type: 'TIMESTAMP_MARKER';
  left: number|null;
}

export interface CandyStripedTimeRangeOverlayViewItem extends
    BaseOverlayViewItem<Trace.Types.Overlays.CandyStripedTimeRange> {
  type: 'CANDY_STRIPED_TIME_RANGE';
  left: number|null;
  top: number|null;
  width: number|null;
  height: number|null;
  cutOffTop: boolean;
  cutOffBottom: boolean;
}

export interface TimingsMarkerEntryViewItem {
  entry: Trace.Types.Events.PageLoadEvent;
  title: string;
  color: string;
  popoverName: string;
  fieldResult: Trace.Types.Overlays.TimingsMarkerFieldResult|undefined;
}

export interface TimingsMarkerOverlayViewItem extends BaseOverlayViewItem<Trace.Types.Overlays.TimingsMarker> {
  type: 'TIMINGS_MARKER';
  left: number|null;
  markerColor: string;
  adjustedTimestamp: Trace.Types.Timing.Micro;
  markers: TimingsMarkerEntryViewItem[];
}

export interface BottomInfoBarOverlayViewItem extends BaseOverlayViewItem<Trace.Types.Overlays.BottomInfoBar> {
  type: 'BOTTOM_INFO_BAR';
  right: string|null;
}

export type OverlayViewItem = EntrySelectedOverlayViewItem|EntryOutlineOverlayViewItem|CommentPinOverlayViewItem|
    TimeRangeOverlayViewItem|EntryLabelOverlayViewItem|EntriesLinkOverlayViewItem|TimespanBreakdownOverlayViewItem|
    TimestampMarkerOverlayViewItem|CandyStripedTimeRangeOverlayViewItem|TimingsMarkerOverlayViewItem|
    BottomInfoBarOverlayViewItem;

export interface ViewInput {
  allOverlaysDisplayed?: boolean;
  overlays: readonly OverlayViewItem[];
  legacyElementForItem?: (item: OverlayViewItem) => HTMLElement | null;
  onTimingsMarkerClick: (entry: Trace.Types.Events.PageLoadEvent) => void;
  onTimingsMarkerMouseMove: (
      adjustedTimestamp: Trace.Types.Timing.Micro,
      name: string,
      fieldResult: Trace.Types.Overlays.TimingsMarkerFieldResult|undefined,
      mouseOffsetX: number,
      mouseOffsetY: number,
      ) => void;
  onTimingsMarkerMouseOut: () => void;
}

export interface ViewOutput {
  elementForOverlay?: (overlay: Trace.Types.Overlays.Overlay) => HTMLElement | null;
  updateLabelPositioning?: () => void;
  showInfobar?: (infobar: Trace.Types.Overlays.BottomInfoBar['infobar'], visiblePixelsOfBanner: number|null) => void;
}

export type View = (input: ViewInput, output: ViewOutput, target: HTMLElement) => void;

const elementsByOverlay = new WeakMap<Trace.Types.Overlays.Overlay, HTMLElement>();

function getOverlayWidget<T extends UI.Widget.Widget>(
    element: HTMLElement,
    widgetClass: Platform.Constructor.Constructor<T>,
    ): T|null {
  const widgetElement = element.querySelector('devtools-widget');
  const widgetInstance = widgetElement ? UI.Widget.Widget.get(widgetElement) : undefined;
  return widgetInstance instanceof widgetClass ? widgetInstance : null;
}

function renderOverlayItem(item: OverlayViewItem, input: ViewInput): TemplateResult {
  const registerElement = (el?: Element): void => {
    if (el instanceof HTMLElement) {
      elementsByOverlay.set(item.overlay, el);
    } else {
      elementsByOverlay.delete(item.overlay);
    }
  };
  const jslog = item.jslogContext ? `${VisualLogging.item(item.jslogContext)}` : nothing;
  const display = item.isVisible !== null ? (item.isVisible ? 'block' : 'none') : undefined;

  switch (item.type) {
    case 'ENTRY_SELECTED':
    case 'ENTRY_OUTLINE':
    case 'COMMENT_PIN': {
      const classes = Directives.classMap({
        'overlay-item': true,
        [`overlay-type-${item.type}`]: true,
        [`outline-reason-${item.type === 'ENTRY_OUTLINE' ? item.outlineReason : ''}`]: item.type === 'ENTRY_OUTLINE',
        'cut-off-right': Boolean(item.position?.cutOffRight),
        'cut-off-top': Boolean(item.chartName === 'main' && item.position?.cutOffTop),
        'cut-off-bottom': Boolean(item.chartName !== 'main' && item.position?.cutOffBottom),
      });
      const styles = Directives.styleMap({
        display,
        width: item.position ? `${item.position.entryWidth}px` : undefined,
        height: item.position ? `${item.position.height}px` : undefined,
        top: item.position ? `${item.position.y}px` : undefined,
        left: item.position ? `${item.position.x}px` : undefined,
      });
      return html`<div class=${classes} style=${styles} jslog=${jslog} ${Directives.ref(registerElement)}></div>`;
    }
    case 'TIMESPAN_BREAKDOWN': {
      const classes = Directives.classMap({
        'overlay-item': true,
        'overlay-type-TIMESPAN_BREAKDOWN': true,
        'positioned-by-event': item.positionedByEvent,
      });
      const styles = Directives.styleMap({display});
      const widgetParams: {
        isBelowEntry: boolean,
        canvasRect: DOMRect|null,
        sections: Trace.Types.Overlays.TimespanBreakdownEntryBreakdown[],
        left?: number,
        width?: number,
        widths?: Components.TimespanBreakdownOverlay.SectionPosition[],
        maxHeight?: number,
        top?: number,
      } = {
        isBelowEntry: item.isBelowEntry,
        canvasRect: item.canvasRect,
        sections: item.sections,
      };
      if (item.left !== null) {
        widgetParams.left = item.left;
      }
      if (item.width !== null) {
        widgetParams.width = item.width;
      }
      if (item.widths !== null) {
        widgetParams.widths = item.widths;
      }
      if (item.maxHeight !== null) {
        widgetParams.maxHeight = item.maxHeight;
      }
      if (item.top !== null) {
        widgetParams.top = item.top;
      }
      // clang-format off
      return html`
        <div class=${classes} style=${styles} jslog=${jslog} ${Directives.ref(registerElement)}>${
          widget<
              typeof Components.TimespanBreakdownOverlay.TimespanBreakdownOverlay,
              'isBelowEntry'|'canvasRect'|'sections'>(
              Components.TimespanBreakdownOverlay.TimespanBreakdownOverlay, widgetParams)
        }</div>
      `;
      // clang-format on
    }
    case 'TIMESTAMP_MARKER': {
      const classes = Directives.classMap({
        'overlay-item': true,
        'overlay-type-TIMESTAMP_MARKER': true,
      });
      const styles = Directives.styleMap({
        display,
        left: item.left !== null ? `${item.left}px` : undefined,
      });
      return html`<div class=${classes} style=${styles} jslog=${jslog} ${Directives.ref(registerElement)}></div>`;
    }
    case 'CANDY_STRIPED_TIME_RANGE': {
      const classes = Directives.classMap({
        'overlay-item': true,
        'overlay-type-CANDY_STRIPED_TIME_RANGE': true,
        'cut-off-top': item.cutOffTop,
        'cut-off-bottom': item.cutOffBottom,
      });
      const styles = Directives.styleMap({
        display,
        width: item.width !== null ? `${item.width}px` : undefined,
        left: item.left !== null ? `${item.left}px` : undefined,
        height: item.height !== null ? `${item.height}px` : undefined,
        top: item.top !== null ? `${item.top}px` : undefined,
      });
      return html`<div class=${classes} style=${styles} jslog=${jslog} ${Directives.ref(registerElement)}></div>`;
    }
    case 'TIMINGS_MARKER': {
      const classes = Directives.classMap({
        'overlay-item': true,
        'overlay-type-TIMINGS_MARKER': true,
      });
      const styles = Directives.styleMap({
        display,
        left: item.left !== null ? `${item.left}px` : undefined,
        '--marker-color': item.markerColor,
      });
      // clang-format off
      return html`
        <div class=${classes} style=${styles} jslog=${jslog} ${Directives.ref(registerElement)}>
          <div class="markers">${Directives.repeat(item.markers, marker => marker.entry, marker => html`
            <div
              class="marker-title"
              role="button"
              tabindex="0"
              style=${Directives.styleMap({backgroundColor: marker.color})}
              @click=${() => input.onTimingsMarkerClick(marker.entry)}
              @keydown=${(e: KeyboardEvent) => {
                if ((e.key === 'Enter' || e.key === ' ') && !e.isComposing) {
                  e.preventDefault();
                  input.onTimingsMarkerClick(marker.entry);
                }
              }}
              @mousemove=${(e: MouseEvent) => {
                const markerEl = e.currentTarget instanceof HTMLElement ? e.currentTarget : null;
                const markersEl = markerEl?.parentElement;
                const mouseOffsetX = e.offsetX + (markersEl?.offsetLeft || 0) + (markerEl?.offsetLeft || 0);
                const mouseOffsetY = e.offsetY + (markersEl?.offsetTop || 0);
                input.onTimingsMarkerMouseMove(
                    item.adjustedTimestamp, marker.popoverName, marker.fieldResult, mouseOffsetX, mouseOffsetY);
              }}
              @mouseout=${input.onTimingsMarkerMouseOut}
            >${marker.title}</div>
          `)}</div>
        </div>
      `;
      // clang-format on
    }
    case 'BOTTOM_INFO_BAR': {
      const classes = Directives.classMap({
        'overlay-item': true,
        'overlay-type-BOTTOM_INFO_BAR': true,
      });
      const styles = Directives.styleMap({
        display,
        right: item.right ?? undefined,
      });
      return html`<div class=${classes} style=${styles} jslog=${jslog} ${Directives.ref(registerElement)}></div>`;
    }
    default: {
      const legacyEl = input.legacyElementForItem?.(item) ?? null;
      if (legacyEl) {
        elementsByOverlay.set(item.overlay, legacyEl);
      }
      return html`${legacyEl ?? nothing}`;
    }
  }
}

export const DEFAULT_VIEW: View = (input, output, target) => {
  output.elementForOverlay = overlay => elementsByOverlay.get(overlay) ?? null;
  output.updateLabelPositioning = () => {
    for (const item of input.overlays) {
      const element = elementsByOverlay.get(item.overlay);
      if (element && item.type === 'TIMESPAN_BREAKDOWN') {
        getOverlayWidget(element, Components.TimespanBreakdownOverlay.TimespanBreakdownOverlay)
            ?.checkSectionLabelPositioning();
      }
    }
  };
  output.showInfobar = (infobar, visiblePixelsOfBanner) => {
    const bottomInfoBarItem = input.overlays.find(item => item.type === 'BOTTOM_INFO_BAR');
    if (!bottomInfoBarItem) {
      return;
    }
    const element = elementsByOverlay.get(bottomInfoBarItem.overlay);
    if (!element || !(infobar instanceof UI.Infobar.Infobar)) {
      return;
    }
    if (!element.contains(infobar.element)) {
      // This overlay is a singleton; this means it could be updated with a
      // different info bar. So we need to clear out the existing contents
      // before showing the infobar, just in case.
      for (const child of Array.from(element.children)) {
        UI.Widget.Widget.get(child)?.detach();
      }
      element.innerHTML = '';
      infobar.show(element, undefined, true);
    }
    if (visiblePixelsOfBanner !== null && visiblePixelsOfBanner > 0) {
      const actualBannerHeight = infobar.element.clientHeight;
      const adjustedVisiblePixels = visiblePixelsOfBanner - DEFAULT_BANNER_HEIGHT_PX + actualBannerHeight;
      element.style.height = `${Math.min(adjustedVisiblePixels, actualBannerHeight)}px`;
    }
  };

  render(
      html`${Directives.repeat(input.overlays, item => item.overlay, item => renderOverlayItem(item, input))}`,
      target,
      input.allOverlaysDisplayed !== undefined ? {
        container: {
          attributes: {
            style: `display: ${input.allOverlaysDisplayed ? 'block' : 'none'}`,
          },
        },
      } :
                                                 undefined,
  );
};

export class EventReferenceClick extends Event {
  static readonly eventName = 'eventreferenceclick';

  constructor(public event: Trace.Types.Events.Event) {
    super(EventReferenceClick.eventName, {bubbles: true, composed: true});
  }
}

/**
 * Dispatched synchronously at the end of every `update()`, after all overlay
 * elements have been positioned. Code that positions its own elements relative
 * to overlay elements, such as the Performance panel comment pins, listens for
 * it to follow panning and zooming.
 */
export class OverlaysUpdated extends Event {
  static readonly eventName = 'overlaysupdated';
  constructor() {
    super(OverlaysUpdated.eventName);
  }
}

/**
 * This class manages all the overlays that get drawn onto the performance
 * timeline. Overlays are DOM and are drawn above the network and main flame
 * chart.
 *
 * For more documentation, see `timeline/README.md` which has a section on overlays.
 */
export class Overlays extends EventTarget {
  /**
   * The list of active overlays. Overlays can't be marked as visible or
   * hidden; every overlay in this list is rendered.
   * We track each overlay against the HTML Element we have rendered. This is
   * because on first render of a new overlay, we create it, but then on
   * subsequent renders we do not destroy and recreate it, instead we update it
   * based on the new position of the timeline.
   */
  #overlays = new Set<Trace.Types.Overlays.Overlay>();
  #overlaysToElements = new Map<Trace.Types.Overlays.Overlay, HTMLElement>();
  #renderedOverlayItems = new Map<Trace.Types.Overlays.Overlay, OverlayViewItem>();
  #callTreesByOverlay = new WeakMap<Trace.Types.Overlays.EntryLabel, AIAssistance.AICallTree.AICallTree|null>();
  #entryLabelHighlightStyles = new Map<Trace.Types.Overlays.EntryLabel, {opacity: string, zIndex: string}>();
  #labelBroughtForward: Trace.Types.Overlays.EntryLabel|null = null;
  #allOverlaysDisplayed: boolean|undefined = undefined;
  #hasRendered = false;
  #isUpdating = false;

  #singletonOverlays = new Map<SingletonOverlay['type'], Trace.Types.Overlays.Overlay>();

  // When the Entries Link Annotation is created, the arrow needs to follow the mouse.
  // Update the mouse coordinates while it is being created.
  #lastMouseOffsetX: number|null = null;
  #lastMouseOffsetY: number|null = null;
  // `entriesLinkInProgress` is the entries link Overlay that has not yet been fully created
  // and only has the entry that the link starts from set.
  // We save it as a separate variable because when the second entry of the link is not chosen yet,
  // the arrow follows the mouse. To achieve that, update the coordinates of `entriesLinkInProgress`
  // on mousemove. There can only be one link in the process on being created so the mousemove
  // only needs to update `entriesLinkInProgress` link overlay.
  #entriesLinkInProgress: Trace.Types.Overlays.EntriesLink|null;

  #dimensions: ActiveDimensions = {
    trace: {
      visibleWindow: null,
    },
    charts: {
      main: null,
      network: null,
    },
  };

  /**
   * To calculate the Y pixel value for an event we need access to the chart
   * and data provider in order to find out what level the event is on, and from
   * there calculate the pixel value for that level.
   */
  #charts: TimelineCharts;

  /**
   * The Overlays class will take each overlay, generate its HTML, and add it
   * to the container. This container is provided for us when the class is
   * created so we can manage its contents as overlays come and go.
   */
  #overlaysContainer: HTMLElement|null;
  #pendingUpdate = false;

  // Setting that specified if the annotations overlays need to be visible.
  // It is switched on/off from the annotations tab in the sidebar.
  readonly #annotationsHiddenSetting: Common.Settings.Setting<boolean>;

  /**
   * The OverlaysManager sometimes needs to find out if an entry is visible or
   * not, and if not, why not - for example, if the user has collapsed its
   * parent. We define these query functions that must be supplied in order to
   * answer these questions.
   */
  #queries: OverlayEntryQueries;
  readonly #view: View;
  readonly #viewOutput: ViewOutput = {};

  constructor(init: {
    flameChartsContainers: {
      main: HTMLElement,
      network: HTMLElement,
    },
    charts: TimelineCharts,
    entryQueries: OverlayEntryQueries,
    container?: HTMLElement,
  },
              view: View = DEFAULT_VIEW) {
    super();
    this.#overlaysContainer = init.container ?? null;
    this.#charts = init.charts;
    this.#queries = init.entryQueries;
    this.#view = view;
    this.#entriesLinkInProgress = null;
    this.#annotationsHiddenSetting =
        Common.Settings.Settings.instance().resolve(SettingsUI.TimelineSettings.annotationsHiddenSettingDescriptor);
    this.#annotationsHiddenSetting.addChangeListener(this.update.bind(this));

    // HTMLElements of both Flamecharts. They are used to get the mouse position over the Flamecharts.
    init.flameChartsContainers.main.addEventListener(
        'mousemove', event => this.#updateMouseCoordinatesProgressEntriesLink.bind(this)(event, 'main'));
    init.flameChartsContainers.network.addEventListener(
        'mousemove', event => this.#updateMouseCoordinatesProgressEntriesLink.bind(this)(event, 'network'));
  }

  setContainer(container: HTMLElement): void {
    if (this.#overlaysContainer === container) {
      return;
    }
    const previousContainer = this.#overlaysContainer;
    this.#overlaysContainer = container;
    if (previousContainer && this.#hasRendered) {
      const savedItems = new Map(this.#renderedOverlayItems);
      this.#renderedOverlayItems.clear();
      this.#overlaysContainer = previousContainer;
      this.#render();
      this.#renderedOverlayItems = savedItems;
      this.#overlaysContainer = container;
    }
    container.style.display = this.#allOverlaysDisplayed === false ? 'none' : 'block';
    const needsUpdate = this.#pendingUpdate || this.#overlays.size > 0;
    this.#pendingUpdate = false;
    if (needsUpdate) {
      this.#updateOverlays();
    }
  }

  // Toggle display of the whole OverlaysContainer.
  // This function is used to hide all overlays when the Flamechart is in the 'reorder tracks' state.
  // If the tracks are being reordered, they are collapsed and we do not want to display
  // anything except the tracks reordering interface.
  //
  // Do not change individual overlays visibility with 'setOverlayElementVisibility' since we do not
  // want to overwrite the overlays visibility state that was set before entering the reordering state.
  #render(): void {
    if (!this.#overlaysContainer) {
      return;
    }
    this.#hasRendered = true;
    this.#view(
        {
          allOverlaysDisplayed: this.#allOverlaysDisplayed,
          overlays: [...this.#renderedOverlayItems.values()],
          legacyElementForItem: item => this.#overlaysToElements.get(item.overlay) ?? null,
          onTimingsMarkerClick: entry => {
            this.#clickEvent(entry);
          },
          onTimingsMarkerMouseMove: (adjustedTimestamp, name, fieldResult, mouseOffsetX, mouseOffsetY) => {
            this.#mouseMoveOverlay(adjustedTimestamp, name, fieldResult, mouseOffsetX, mouseOffsetY);
          },
          onTimingsMarkerMouseOut: () => {
            this.#mouseOutOverlay();
          },
        },
        this.#viewOutput,
        this.#overlaysContainer,
    );
  }

  toggleAllOverlaysDisplayed(allOverlaysDisplayed: boolean): void {
    this.#allOverlaysDisplayed = allOverlaysDisplayed;
    this.#render();
  }

  // Mousemove event listener to get mouse coordinates and update them for the entries link that is being created.
  //
  // The 'mousemove' event is attached to `flameChartsContainers` instead of `overlaysContainer`
  // because `overlaysContainer` doesn't have events to enable the interaction with the
  // Flamecharts beneath it.
  #updateMouseCoordinatesProgressEntriesLink(event: Event, chart: EntryChartLocation): void {
    if (this.#entriesLinkInProgress?.state !== Trace.Types.File.EntriesLinkState.PENDING_TO_EVENT) {
      return;
    }
    const mouseEvent = (event as MouseEvent);
    this.#lastMouseOffsetX = mouseEvent.offsetX;
    this.#lastMouseOffsetY = mouseEvent.offsetY;

    // The Overlays layer coordinates cover both Network and Main Charts, while the mousemove
    // coordinates are received from the charts individually and start from 0 for each chart.
    //
    // To make it work on the overlays, we need to know which chart the entry belongs to and,
    // if it is on the main chart, add the height of the Network chart to get correct Entry
    // coordinates on the Overlays layer.
    const networkHeight = this.#dimensions.charts.network?.heightPixels ?? 0;
    const linkInProgressElement = this.#overlaysToElements.get(this.#entriesLinkInProgress);

    if (linkInProgressElement) {
      const component = this.#entriesLinkOverlayWidget(linkInProgressElement);
      if (component) {
        const yCoordinate = mouseEvent.offsetY + ((chart === 'main') ? networkHeight : 0);
        component.toEntryCoordinateAndDimensions = {x: mouseEvent.offsetX, y: yCoordinate};
      }
    }
  }

  /**
   * Add a new overlay to the view.
   */
  add<T extends Trace.Types.Overlays.Overlay>(newOverlay: T): T {
    if (this.#overlays.has(newOverlay)) {
      return newOverlay;
    }

    /**
     * If the overlay type is a singleton, and we already have one, we update
     * the existing one, rather than create a new one. This ensures you can only
     * ever have one instance of the overlay type.
     */
    if (overlayIsSingleton(newOverlay)) {
      const existing = this.#singletonOverlays.get(newOverlay.type);
      if (existing) {
        this.updateExisting(existing, newOverlay);
        return existing as T;  // The is a safe cast, thanks to `type` above.
      }

      this.#singletonOverlays.set(newOverlay.type, newOverlay);
    }

    this.#overlays.add(newOverlay);
    return newOverlay;
  }

  /**
   * Update an existing overlay without destroying and recreating its
   * associated DOM.
   *
   * This is useful if you need to rapidly update an overlay's data - e.g.
   * dragging to create time ranges - without the thrashing of destroying the
   * old overlay and re-creating the new one.
   */
  updateExisting<T extends Trace.Types.Overlays.Overlay>(existingOverlay: T, newData: Partial<T>): void {
    if (!this.#overlays.has(existingOverlay)) {
      console.error('Trying to update an overlay that does not exist.');
      return;
    }

    for (const [key, value] of Object.entries(newData)) {
      // newData is of type Partial<T>, so each key must exist in T, but
      // Object.entries doesn't carry that information.
      const k = key as keyof T;
      existingOverlay[k] = value;
    }
  }

  enterLabelEditMode(overlay: Trace.Types.Overlays.EntryLabel): void {
    // Entry edit state can be triggered from outside the label component by clicking on the
    // Entry that already has a label. Instead of creating a new label, set the existing entry
    // label into an editable state.
    const element = this.#overlaysToElements.get(overlay);
    const component = element ? this.#entryLabelOverlayWidget(element) : null;
    if (component) {
      component.setLabelEditabilityAndRemoveEmptyLabel(true);
    }
  }

  bringLabelForward(overlay: Trace.Types.Overlays.EntryLabel): void {
    this.#labelBroughtForward = overlay;
    for (const item of this.#renderedOverlayItems.values()) {
      if (item.type === 'ENTRY_LABEL') {
        item.bringForward = item.overlay === overlay;
      }
    }
    // Before bringing the element forward, remove the 'bring-forward' class from all the other elements
    for (const element of this.#overlaysToElements.values()) {
      element?.classList.remove('bring-forward');
    }

    const element = this.#overlaysToElements.get(overlay);
    element?.classList.add('bring-forward');
  }

  /**
   * @returns the list of overlays associated with a given entry.
   */
  overlaysForEntry(entry: Trace.Types.Overlays.OverlayEntry): Trace.Types.Overlays.Overlay[] {
    const matches: Trace.Types.Overlays.Overlay[] = [];
    for (const overlay of this.#overlays) {
      if ('entry' in overlay && overlay.entry === entry) {
        matches.push(overlay);
      }
    }
    return matches;
  }

  /**
   * Returns the DOM element rendered for the overlay, or null if the overlay
   * has no element. Callers may read the element's position and size, but
   * must not mutate it, because `update()` overwrites its styles.
   */
  elementForOverlay(overlay: Trace.Types.Overlays.Overlay): HTMLElement|null {
    if (!this.#overlays.has(overlay)) {
      return null;
    }
    return this.#viewOutput.elementForOverlay?.(overlay) ?? this.#overlaysToElements.get(overlay) ?? null;
  }

  /**
   * Removes any active overlays that match the provided type.
   * @returns the number of overlays that were removed.
   */
  removeOverlaysOfType(type: Trace.Types.Overlays.Overlay['type']): number {
    if (overlayTypeIsSingleton(type)) {
      const singleton = this.#singletonOverlays.get(type);
      if (singleton) {
        this.remove(singleton);
        return 1;
      }

      return 0;
    }

    const overlaysToRemove = Array.from(this.#overlays).filter(overlay => {
      return overlay.type === type;
    });
    for (const overlay of overlaysToRemove) {
      this.remove(overlay);
    }
    return overlaysToRemove.length;
  }

  /**
   * @returns all overlays that match the provided type.
   */
  overlaysOfType<T extends Trace.Types.Overlays.Overlay>(type: T['type']): Array<NoInfer<T>> {
    if (overlayTypeIsSingleton(type)) {
      const singleton = this.#singletonOverlays.get(type);
      if (singleton) {
        return [singleton as T];
      }

      return [];
    }

    const matches: T[] = [];

    function overlayIsOfType(overlay: Trace.Types.Overlays.Overlay): overlay is T {
      return overlay.type === type;
    }

    for (const overlay of this.#overlays) {
      if (overlayIsOfType(overlay)) {
        matches.push(overlay);
      }
    }
    return matches;
  }

  /**
   * @returns all overlays.
   */
  allOverlays(): Trace.Types.Overlays.Overlay[] {
    return [...this.#overlays];
  }

  /**
   * Removes the provided overlay from the list of overlays and destroys any
   * DOM associated with it.
   */
  remove(overlay: Trace.Types.Overlays.Overlay): void {
    if (overlay.type === 'BOTTOM_INFO_BAR' && overlay.infobar instanceof UI.Infobar.Infobar) {
      overlay.infobar.detach();
    }
    const wasRendered = this.#renderedOverlayItems.delete(overlay);
    this.#overlays.delete(overlay);
    this.#overlaysToElements.delete(overlay);
    this.#entryLabelHighlightStyles.delete(overlay as Trace.Types.Overlays.EntryLabel);
    if (this.#labelBroughtForward === overlay) {
      this.#labelBroughtForward = null;
    }
    if (this.#entriesLinkInProgress === overlay) {
      this.#entriesLinkInProgress = null;
    }
    if (overlayIsSingleton(overlay)) {
      this.#singletonOverlays.delete(overlay.type);
    }
    if (wasRendered && this.#hasRendered && !this.#isUpdating) {
      this.#render();
    }
  }

  /**
   * Update the dimensions of a chart.
   * IMPORTANT: this does not trigger a re-draw. You must call the update() method manually.
   */
  updateChartDimensions(chart: EntryChartLocation, dimensions: FlameChartDimensions): void {
    this.#dimensions.charts[chart] = dimensions;
  }

  /**
   * Update the visible window of the UI.
   * IMPORTANT: this does not trigger a re-draw. You must call the update() method manually.
   */
  updateVisibleWindow(visibleWindow: Trace.Types.Timing.TraceWindowMicro): void {
    this.#dimensions.trace.visibleWindow = visibleWindow;
  }

  /**
   * Clears all overlays and all data. Call this when the trace is changing
   * (e.g. the user has imported/recorded a new trace) and we need to start from
   * scratch and remove all overlays relating to the previous trace.
   */
  reset(): void {
    for (const overlay of this.#overlays) {
      if (overlay.type === 'BOTTOM_INFO_BAR' && overlay.infobar instanceof UI.Infobar.Infobar) {
        overlay.infobar.detach();
      }
    }
    this.#pendingUpdate = false;
    this.#overlays.clear();
    this.#overlaysToElements.clear();
    this.#renderedOverlayItems.clear();
    this.#entryLabelHighlightStyles.clear();
    this.#labelBroughtForward = null;
    this.#entriesLinkInProgress = null;
    this.#singletonOverlays.clear();

    // Clear out dimensions from the old Flame Charts.
    this.#dimensions.trace.visibleWindow = null;
    this.#dimensions.charts.main = null;
    this.#dimensions.charts.network = null;

    if (this.#overlaysContainer && this.#hasRendered) {
      this.#render();
    }
  }

  /**
   * Updates the Overlays UI: new overlays will be rendered onto the view, and
   * existing overlays will have their positions changed to ensure they are
   * rendered in the right place.
   */
  async update(): Promise<void> {
    if (!this.#overlaysContainer) {
      this.#pendingUpdate = true;
      return;
    }
    this.#updateOverlays();
  }

  #updateOverlays(): void {
    this.#isUpdating = true;
    const timeRangeOverlays: Trace.Types.Overlays.TimeRangeLabel[] = [];
    let bottomInfoBarOverlay: Trace.Types.Overlays.BottomInfoBar|null = null;
    let visiblePixelsOfBanner: number|null = null;

    try {
      for (const overlay of [...this.#overlays]) {
        if (!this.#overlays.has(overlay)) {
          continue;
        }
        const isLegacyOverlay =
            overlay.type === 'ENTRY_LABEL' || overlay.type === 'ENTRIES_LINK' || overlay.type === 'TIME_RANGE';
        let element = this.#overlaysToElements.get(overlay) ?? null;
        if (isLegacyOverlay && !element) {
          element = this.#createElementForNewOverlay(overlay);
          this.#overlaysToElements.set(overlay, element);
        }
        const item = this.#buildOrUpdateOverlayViewItem(overlay, element);
        if (!this.#overlays.has(overlay)) {
          this.#renderedOverlayItems.delete(overlay);
          continue;
        }
        this.#renderedOverlayItems.set(overlay, item);

        if (overlay.type === 'TIME_RANGE') {
          timeRangeOverlays.push(overlay);
        } else if (overlay.type === 'BOTTOM_INFO_BAR') {
          bottomInfoBarOverlay = overlay;
          visiblePixelsOfBanner = this.#calculateVisiblePixelsOfBanner();
        }
      }
    } finally {
      this.#isUpdating = false;
    }

    this.#render();

    if (bottomInfoBarOverlay) {
      this.#viewOutput.showInfobar?.(bottomInfoBarOverlay.infobar, visiblePixelsOfBanner);
    }
    this.#viewOutput.updateLabelPositioning?.();

    for (const [overlay, element] of this.#overlaysToElements) {
      const item = this.#renderedOverlayItems.get(overlay);
      if (item) {
        this.#updateOverlayBeforePositioning(overlay, element);
        this.#positionOverlay(element, item);
        this.#updateOverlayAfterPositioning(overlay, element);
      }
    }
    if (timeRangeOverlays.length > 1) {
      this.#positionOverlappingTimeRangeLabels(timeRangeOverlays);
    }
    this.dispatchEvent(new OverlaysUpdated());
  }

  /**
   * If any time-range overlays overlap, we try to adjust their horizontal
   * position in order to make sure you can distinguish them and that the labels
   * do not entirely overlap.
   * This is very much minimal best effort, and does not guarantee that all
   * labels will remain readable.
   */
  #positionOverlappingTimeRangeLabels(overlays: readonly Trace.Types.Overlays.TimeRangeLabel[]): void {
    const overlaysSorted = overlays.toSorted((o1, o2) => {
      return o1.bounds.min - o2.bounds.min;
    });

    // Track the overlays which overlap other overlays.
    // This isn't bi-directional: if we find that O2 overlaps O1, we will
    // store O1 => [O2]. We will not then also store O2 => [O1], because we
    // only need to deal with the overlap once.
    const overlapsByOverlay = new Map<Trace.Types.Overlays.TimeRangeLabel, Trace.Types.Overlays.TimeRangeLabel[]>();

    for (let i = 0; i < overlaysSorted.length; i++) {
      const current = overlaysSorted[i];
      const overlaps: Trace.Types.Overlays.TimeRangeLabel[] = [];

      // Walk through subsequent overlays and find stop when you find the next one that does not overlap.
      for (let j = i + 1; j < overlaysSorted.length; j++) {
        const next = overlaysSorted[j];
        const currentAndNextOverlap = Trace.Helpers.Timing.boundsIncludeTimeRange({
          bounds: current.bounds,
          timeRange: next.bounds,
        });
        if (currentAndNextOverlap) {
          overlaps.push(next);
        } else {
          // Overlays are sorted by time, if this one does not overlap, the next one will not, so we can break.
          break;
        }
      }
      overlapsByOverlay.set(current, overlaps);
    }
    for (const [firstOverlay, overlappingOverlays] of overlapsByOverlay) {
      const element = this.#overlaysToElements.get(firstOverlay);
      if (!element) {
        continue;
      }

      // If the first overlay is adjusted, we can start back from 0 again
      // rather than continually increment up.
      let firstIndexForOverlapClass = 1;
      if (element.getAttribute('class')?.includes('overlap-')) {
        firstIndexForOverlapClass = 0;
      }

      overlappingOverlays.forEach(overlay => {
        const element = this.#overlaysToElements.get(overlay);
        element?.classList.add(`overlap-${firstIndexForOverlapClass++}`);
      });
    }
  }

  #buildOrUpdateOverlayViewItem(overlay: Trace.Types.Overlays.Overlay, element?: HTMLElement|null): OverlayViewItem {
    const annotationsAreHidden = this.#annotationsHiddenSetting.get();
    const existing = this.#renderedOverlayItems.get(overlay);
    const context = jsLogContext(overlay);

    switch (overlay.type) {
      case 'ENTRY_SELECTED': {
        const isVisible = this.entryIsVisibleOnChart(overlay.entry);
        const prev = existing?.type === 'ENTRY_SELECTED' ? existing : null;
        const position =
            isVisible ? this.#calculateEntryBorderOutlinePosition(overlay.entry) : (prev?.position ?? null);
        return {
          type: 'ENTRY_SELECTED',
          overlay,
          jslogContext: context,
          isVisible,
          position,
          chartName: chartForEntry(overlay.entry),
        };
      }
      case 'ENTRY_OUTLINE': {
        const isVisible = this.entryIsVisibleOnChart(overlay.entry);
        const prev = existing?.type === 'ENTRY_OUTLINE' ? existing : null;
        const position =
            isVisible ? this.#calculateEntryBorderOutlinePosition(overlay.entry) : (prev?.position ?? null);
        return {
          type: 'ENTRY_OUTLINE',
          overlay,
          jslogContext: context,
          isVisible,
          outlineReason: overlay.outlineReason,
          position,
          chartName: chartForEntry(overlay.entry),
        };
      }

      case 'TIME_RANGE': {
        const prev = existing?.type === 'TIME_RANGE' ? existing : null;
        // The time range annotation can also be used to measure a selection in the timeline and is not saved if no label is added.
        // Therefore, we only care about the annotation hidden setting if the time range has a label.
        const isVisible = overlay.label.length > 0 ? !annotationsAreHidden : true;
        const {left, width} = this.#calculateTimeRangePosition(overlay, prev);
        return {
          type: 'TIME_RANGE',
          overlay,
          jslogContext: context,
          isVisible,
          label: overlay.label,
          duration: overlay.showDuration ? overlay.bounds.range : null,
          canvasRect: this.#charts.mainChart.canvasBoundingClientRect(),
          left,
          width,
          overlapClasses: [],
        };
      }
      case 'ENTRY_LABEL': {
        const prev = existing?.type === 'ENTRY_LABEL' ? existing : null;
        const entryVisible = this.entryIsVisibleOnChart(overlay.entry);
        const isVisible = entryVisible && !annotationsAreHidden;
        let callTree = this.#callTreesByOverlay.get(overlay);
        if (callTree === undefined) {
          const parsedTrace = this.#queries.parsedTrace();
          callTree = parsedTrace ? AIAssistance.AICallTree.AICallTree.fromEvent(overlay.entry, parsedTrace) : null;
          this.#callTreesByOverlay.set(overlay, callTree);
        }
        let top = prev?.top ?? null;
        let left = prev?.left ?? null;
        let width = prev?.width ?? null;
        let entryHighlight = prev?.entryHighlight ?? null;
        if (entryVisible) {
          const component = element ? this.#entryLabelOverlayWidget(element) : null;
          const positioned = this.#calculateEntryLabelPosition(overlay, component?.inputFieldHeight() ?? 25);
          if (positioned) {
            top = positioned.top;
            left = positioned.left;
            width = positioned.width;
            entryHighlight = positioned.entryHighlight;
          }
        }
        const highlightStyle = this.#entryLabelHighlightStyles.get(overlay);
        return {
          type: 'ENTRY_LABEL',
          overlay,
          jslogContext: context,
          isVisible,
          label: overlay.label,
          shouldDrawBelowEntry: Trace.Types.Events.isLegacyTimelineFrame(overlay.entry),
          callTree,
          entryHighlight,
          top,
          left,
          width,
          opacity: highlightStyle?.opacity ?? null,
          zIndex: highlightStyle?.zIndex ?? null,
          bringForward: this.#labelBroughtForward === overlay,
        };
      }
      case 'ENTRIES_LINK': {
        return this.#buildOrUpdateEntriesLinkViewItem(overlay, existing?.type === 'ENTRIES_LINK' ? existing : null,
                                                      annotationsAreHidden, context);
      }
      case 'TIMESPAN_BREAKDOWN': {
        return this.#buildOrUpdateTimespanBreakdownViewItem(
            overlay, existing?.type === 'TIMESPAN_BREAKDOWN' ? existing : null, context);
      }

      case 'TIMESTAMP_MARKER': {
        const prev = existing?.type === 'TIMESTAMP_MARKER' ? existing : null;
        const {visibleWindow} = this.#dimensions.trace;
        const isVisible =
            Boolean(visibleWindow && Trace.Helpers.Timing.timestampIsInBounds(visibleWindow, overlay.timestamp));
        const left = isVisible ? this.#calculateTimingOverlayLeft(overlay) : (prev?.left ?? null);
        return {
          type: 'TIMESTAMP_MARKER',
          overlay,
          jslogContext: context,
          isVisible,
          left,
        };
      }

      case 'CANDY_STRIPED_TIME_RANGE': {
        return this.#buildOrUpdateCandyStripedTimeRangeViewItem(
            overlay, existing?.type === 'CANDY_STRIPED_TIME_RANGE' ? existing : null, context);
      }
      case 'TIMINGS_MARKER': {
        const prev = existing?.type === 'TIMINGS_MARKER' ? existing : null;
        const {visibleWindow} = this.#dimensions.trace;
        const isVisible = Boolean(visibleWindow && this.#entryIsHorizontallyVisibleOnChart(overlay.entries[0]));
        const left = isVisible ? this.#calculateTimingOverlayLeft(overlay) : (prev?.left ?? null);
        const {color} = Trace.Styles.markerDetailsForEvent(overlay.entries[0]);
        const markers: TimingsMarkerEntryViewItem[] = overlay.entries.map(entry => {
          const details = Trace.Styles.markerDetailsForEvent(entry);
          let popoverName = details.title;
          if (Trace.Types.Events.isSoftNavigationStart(entry)) {
            popoverName = 'Soft Nav';
          } else if (Trace.Types.Events.isSoftFirstContentfulPaint(entry)) {
            popoverName = 'Soft FCP';
          } else if (Trace.Types.Events.isSoftLargestContentfulPaintCandidate(entry)) {
            popoverName = 'Soft LCP';
          }
          return {
            entry,
            title: details.title,
            color: details.color,
            popoverName,
            fieldResult: overlay.entryToFieldResult.get(entry),
          };
        });
        return {
          type: 'TIMINGS_MARKER',
          overlay,
          jslogContext: context,
          isVisible,
          left,
          markerColor: color,
          adjustedTimestamp: overlay.adjustedTimestamp,
          markers,
        };
      }
      case 'BOTTOM_INFO_BAR': {
        const prev = existing?.type === 'BOTTOM_INFO_BAR' ? existing : null;
        const visiblePixels = this.#calculateVisiblePixelsOfBanner();
        const isVisible = visiblePixels !== null && visiblePixels > 0;
        const right =
            isVisible ? (this.#charts.mainChart.verticalScrollBarVisible() ? '11px' : '0') : (prev?.right ?? null);
        return {
          type: 'BOTTOM_INFO_BAR',
          overlay,
          jslogContext: context,
          isVisible,
          right,
        };
      }
      case 'COMMENT_PIN': {
        const isVisible = this.entryIsVisibleOnChart(overlay.entry);
        const prev = existing?.type === 'COMMENT_PIN' ? existing : null;
        const position =
            isVisible ? this.#calculateEntryBorderOutlinePosition(overlay.entry) : (prev?.position ?? null);
        return {
          type: 'COMMENT_PIN',
          overlay,
          jslogContext: context,
          isVisible,
          position,
          chartName: chartForEntry(overlay.entry),
        };
      }
      default:
        Platform.TypeScriptUtilities.assertNever(overlay, `Unknown overlay: ${JSON.stringify(overlay)}`);
    }
  }

  #positionOverlay(element: HTMLElement, item: OverlayViewItem): void {
    if (item.isVisible !== null) {
      this.#setOverlayElementVisibility(element, item.isVisible);
    }
    switch (item.type) {
      case 'TIME_RANGE':
        this.#positionTimeRangeOverlay(item.overlay, element);
        break;
      case 'ENTRY_LABEL':
        if (item.isVisible) {
          this.#positionEntryLabelOverlay(item.overlay, element);
        }
        break;
      case 'ENTRIES_LINK': {
        const entries = this.#calculateFromAndToForEntriesLink(item.overlay);
        if (item.isVisible && entries) {
          this.#positionEntriesLinkOverlay(item.overlay, element, entries);
        }
        break;
      }
      case 'TIMESPAN_BREAKDOWN':
      case 'TIMINGS_MARKER':
      case 'BOTTOM_INFO_BAR':
      case 'ENTRY_SELECTED':
      case 'ENTRY_OUTLINE':
      case 'COMMENT_PIN':
      case 'TIMESTAMP_MARKER':
      case 'CANDY_STRIPED_TIME_RANGE':
        break;
      default:
        Platform.TypeScriptUtilities.assertNever(item, `Unknown item: ${JSON.stringify(item)}`);
    }
  }

  #calculateVisiblePixelsOfBanner(): number|null {
    const mainChart = this.#dimensions.charts.main;
    if (!mainChart) {
      return null;
    }

    /*
     * This calculation determines how many pixels of the bottom-positioned element
     * (the banner) are visible within a scrollable container.

     * The logic works by first calculating the number of pixels that are hidden
     * below the current scroll position, and then subtracting that value from
     * the total height of the banner.

     * 1. totalHeight - (mainChart.scrollOffsetPixels + mainChart.heightPixels):
     *    Calculates the number of pixels of content that are hidden below the
     *    bottom of the viewport.

     * 2. defaultBannerHeight - (hidden pixels):
     *    Subtracts the hidden pixels from the banner's total height to find
     *    the remaining, visible portion.
     */

    // By default an Infobar is 40px high. But when it comes to rendering it
    // might be higher if the infobar is wrapped; so we adjust the actual
    // number of visible pixels later on.
    // We can't use the real value in the calculation because when its hidden
    // it has a height of 0, which means we'd never calculate the right values.
    const totalHeight = this.#charts.mainChart.totalContentHeight();
    const pixelsHiddenBelowViewport = totalHeight - (mainChart.scrollOffsetPixels + mainChart.heightPixels);
    return DEFAULT_BANNER_HEIGHT_PX - pixelsHiddenBelowViewport;
  }

  #calculateTimingOverlayLeft(overlay: Trace.Types.Overlays.TimestampMarker|Trace.Types.Overlays.TimingsMarker): number
      |null {
    switch (overlay.type) {
      case 'TIMINGS_MARKER': {
        // All the entries have the same ts, so can use the first.
        const timings = Trace.Helpers.Timing.eventTimingsMicroSeconds(overlay.entries[0]);
        return this.#xPixelForMicroSeconds('main', timings.startTime);
      }
      case 'TIMESTAMP_MARKER': {
        // Because we are adjusting the x position, we can use either chart here.
        return this.#xPixelForMicroSeconds('main', overlay.timestamp);
      }
      default:
        Platform.assertNever(overlay, `Unknown timing overlay: ${JSON.stringify(overlay)}`);
    }
  }

  #buildOrUpdateTimespanBreakdownViewItem(
      overlay: Trace.Types.Overlays.TimespanBreakdown,
      prev: TimespanBreakdownOverlayViewItem|null,
      jslogContext: string|null,
      ): TimespanBreakdownOverlayViewItem {
    let positionedByEvent = prev?.positionedByEvent ?? false;
    let left = prev?.left ?? null;
    let width = prev?.width ?? null;
    let widths = prev?.widths ?? null;
    let maxHeight = prev?.maxHeight ?? null;
    let top = prev?.top ?? null;

    if (overlay.sections.length > 0) {
      const isPositionedByEvent =
          overlay.entry && (overlay.renderLocation === 'BELOW_EVENT' || overlay.renderLocation === 'ABOVE_EVENT');
      positionedByEvent = Boolean(isPositionedByEvent);

      // Handle horizontal positioning.
      const leftEdgePixel = this.#xPixelForMicroSeconds('main', overlay.sections[0].bounds.min);
      const rightEdgePixel =
          this.#xPixelForMicroSeconds('main', overlay.sections[overlay.sections.length - 1].bounds.max);
      if (leftEdgePixel !== null && rightEdgePixel !== null) {
        const rangeWidth = rightEdgePixel - leftEdgePixel;
        left = leftEdgePixel;
        width = rangeWidth;

        const sectionWidths: Components.TimespanBreakdownOverlay.SectionPosition[] = [];
        let allValid = true;
        for (const section of overlay.sections) {
          const leftPixel = this.#xPixelForMicroSeconds('main', section.bounds.min);
          const rightPixel = this.#xPixelForMicroSeconds('main', section.bounds.max);
          if (leftPixel === null || rightPixel === null) {
            allValid = false;
            break;
          }
          sectionWidths.push({left: leftPixel, width: rightPixel - leftPixel});
        }

        if (allValid) {
          widths = sectionWidths;

          // Handle vertical positioning based on the entry's vertical position.
          if (overlay.entry && (overlay.renderLocation === 'BELOW_EVENT' || overlay.renderLocation === 'ABOVE_EVENT')) {
            // Max height for the overlay box when attached to an entry.
            const MAX_BOX_HEIGHT = 50;
            maxHeight = MAX_BOX_HEIGHT;

            const y = this.yPixelForEventOnChart(overlay.entry);
            const eventHeight = y !== null ? this.pixelHeightForEventOnChart(overlay.entry) : null;
            if (y !== null && eventHeight !== null) {
              if (overlay.renderLocation === 'BELOW_EVENT') {
                top = y + eventHeight;
              } else {
                // Some padding so the box hovers just on top.
                const PADDING = 7;
                // Where the timespan breakdown should sit. Slightly on top of the entry.
                const bottom = y - PADDING;
                // Available space between the bottom of the overlay and top of the chart.
                const minSpace = Math.max(bottom, 0);
                // Constrain height to available space.
                const height = Math.min(MAX_BOX_HEIGHT, minSpace);

                top = bottom - height;
                maxHeight = height;
              }
            }
          }
        }
      }
    }

    let isVisible = prev?.isVisible ?? null;
    // TODO: Have the timespan squeeze instead.
    if (overlay.entry) {
      const {visibleWindow} = this.#dimensions.trace;
      isVisible = Boolean(
          visibleWindow && this.#entryIsVerticallyVisibleOnChart(overlay.entry) && overlay.sections.length > 0 &&
              Trace.Helpers.Timing.boundsIncludeTimeRange({
                bounds: visibleWindow,
                timeRange: overlay.sections[0].bounds,
              }),
      );
    }

    return {
      type: 'TIMESPAN_BREAKDOWN',
      overlay,
      jslogContext,
      isVisible,
      positionedByEvent,
      isBelowEntry: overlay.renderLocation === 'BELOW_EVENT',
      canvasRect: this.#charts.mainChart.canvasBoundingClientRect(),
      sections: overlay.sections,
      left,
      width,
      widths,
      maxHeight,
      top,
    };
  }

  /**
   * Positions the arrow between two entries. Takes in the entriesToConnect
   * because if one of the original entries is hidden in a collapsed main thread
   * icicle, we use its parent to connect to.
   */
  #buildOrUpdateEntriesLinkViewItem(
      overlay: Trace.Types.Overlays.EntriesLink,
      prev: EntriesLinkOverlayViewItem|null,
      annotationsAreHidden: boolean,
      jslogContext: string|null,
      providedEntriesToConnect?: EntriesLinkVisibleEntries|null,
      ): EntriesLinkOverlayViewItem {
    // The exact entries that are linked to could be collapsed in a flame
    // chart, so we figure out the best visible entry pairs to draw
    // between.
    const entriesToConnect = providedEntriesToConnect !== undefined ? providedEntriesToConnect :
                                                                      this.#calculateFromAndToForEntriesLink(overlay);
    const hasValidEntries = entriesToConnect !== null;
    let hasValidFromPosition = true;
    let isVisible = hasValidEntries && !annotationsAreHidden;

    let fromEntryCoordinateAndDimensions = prev?.fromEntryCoordinateAndDimensions ?? {x: 0, y: 0, length: 0, height: 0};
    let toEntryCoordinateAndDimensions = prev?.toEntryCoordinateAndDimensions ?? {x: 0, y: 0};
    let hideArrow = prev?.hideArrow ?? false;
    let fromEntryIsSource = prev?.fromEntryIsSource ?? true;
    let toEntryIsSource = prev?.toEntryIsSource ?? true;
    let entriesVisibility = prev?.entriesVisibility ?? {fromEntryVisibility: true, toEntryVisibility: true};

    if ((!prev || !prev.hasValidEntries) && entriesToConnect !== null) {
      const entryEndX = this.xPixelForEventEndOnChart(entriesToConnect.entryFrom) ?? 0;
      const entryStartX = this.xPixelForEventStartOnChart(entriesToConnect.entryFrom) ?? 0;
      const entryStartY = this.yPixelForEventOnChart(entriesToConnect.entryFrom) ?? 0;
      const entryWidth = entryEndX - entryStartX;
      const entryHeight = this.pixelHeightForEventOnChart(entriesToConnect.entryFrom) ?? 0;
      fromEntryCoordinateAndDimensions = {x: entryStartX, y: entryStartY, length: entryWidth, height: entryHeight};
      toEntryCoordinateAndDimensions = {x: entryEndX, y: entryStartY};
    }

    if (isVisible && entriesToConnect && hasValidEntries) {
      const fromEntryInCollapsedTrack = this.#entryIsInCollapsedTrack(entriesToConnect.entryFrom);
      const toEntryInCollapsedTrack =
          entriesToConnect.entryTo && this.#entryIsInCollapsedTrack(entriesToConnect.entryTo);

      const bothEntriesInCollapsedTrack = Boolean(fromEntryInCollapsedTrack && toEntryInCollapsedTrack);
      // If both entries are in collapsed tracks, we hide the overlay completely.
      if (bothEntriesInCollapsedTrack) {
        isVisible = false;
      } else {
        // If either entry (but not both) is in a track that the user has collapsed, we do not
        // show the connection at all, but we still show the borders around
        // the entry. So in this case we mark the overlay as visible, but
        // tell it to not draw the arrow.
        hideArrow = Boolean(fromEntryInCollapsedTrack || toEntryInCollapsedTrack);

        const {entryFrom, entryTo, entryFromIsSource: fromIsSource, entryToIsSource: toIsSource} = entriesToConnect;
        const entryFromVisibility = this.entryIsVisibleOnChart(entryFrom) && !fromEntryInCollapsedTrack;
        const entryToVisibility = entryTo ? this.entryIsVisibleOnChart(entryTo) && !toEntryInCollapsedTrack : false;

        // If the entry is visible, draw the arrow to the entry.
        if (entryFromVisibility) {
          const fromEntryParams = this.#calculateEntryBorderOutlinePosition(entriesToConnect.entryFrom);
          if (fromEntryParams) {
            fromEntryCoordinateAndDimensions = {
              x: fromEntryParams.x,
              y: fromEntryParams.y,
              length: fromEntryParams.entryWidth,
              height: fromEntryParams.entryHeight - fromEntryParams.cutOffHeight,
              cutOffTop: fromEntryParams.cutOffTop,
              cutOffBottom: fromEntryParams.cutOffBottom,
              cutOffRight: fromEntryParams.cutOffRight,
            };
          } else {
            // Something went wrong if the entry is visible and we cannot get its parameters.
            hasValidFromPosition = false;
          }
        }

        if (hasValidFromPosition) {
          // If `fromEntry` is not visible and the link creation is not started yet, meaning that
          // only the button to create the link is displayed, delete the whole overlay.
          if (!entryFromVisibility && overlay.state === Trace.Types.File.EntriesLinkState.CREATION_NOT_STARTED) {
            this.dispatchEvent(new AnnotationOverlayActionEvent(overlay, 'Remove'));
          }

          // If entryTo exists, pass the coordinates and dimensions of the entry that the arrow snaps to.
          // If it does not, the event tracking mouse coordinates updates 'to coordinates' so the arrow follows the mouse instead.
          if (entryTo) {
            const toEntryX = this.xPixelForEventStartOnChart(entryTo) ?? 0;
            // If the 'to' entry is visible, set the entry Y as an arrow coordinate to point to. If not, get the canvas edge coordinate to point the arrow to.
            const toEntryY = this.#yCoordinateForNotVisibleEntry(entryTo);
            const toEntryParams = this.#calculateEntryBorderOutlinePosition(entryTo);

            if (toEntryParams) {
              toEntryCoordinateAndDimensions = {
                x: toEntryParams.x,
                y: toEntryParams.y,
                length: toEntryParams.entryWidth,
                height: toEntryParams.entryHeight - toEntryParams.cutOffHeight,
                cutOffTop: toEntryParams.cutOffTop,
                cutOffBottom: toEntryParams.cutOffBottom,
                cutOffRight: toEntryParams.cutOffRight,
              };
            } else {
              toEntryCoordinateAndDimensions = {
                x: toEntryX,
                y: toEntryY,
              };
            }
          } else {
            this.#entriesLinkInProgress = overlay;
          }

          fromEntryIsSource = fromIsSource;
          toEntryIsSource = toIsSource;
          entriesVisibility = {
            fromEntryVisibility: entryFromVisibility,
            toEntryVisibility: entryToVisibility,
          };
        }
      }
    }

    return {
      type: 'ENTRIES_LINK',
      overlay,
      jslogContext,
      isVisible,
      hasValidEntries,
      hasValidFromPosition,
      fromEntryCoordinateAndDimensions,
      toEntryCoordinateAndDimensions,
      linkState: overlay.state,
      canvasRect: this.#charts.mainChart.canvasBoundingClientRect(),
      hideArrow,
      fromEntryIsSource,
      toEntryIsSource,
      entriesVisibility,
    };
  }

  #positionEntriesLinkOverlay(overlay: Trace.Types.Overlays.EntriesLink, element: HTMLElement,
                              entriesToConnect: EntriesLinkVisibleEntries): void {
    const component = this.#entriesLinkOverlayWidget(element);
    if (!component) {
      return;
    }
    const item = this.#buildOrUpdateEntriesLinkViewItem(overlay, null, this.#annotationsHiddenSetting.get(), null,
                                                        entriesToConnect);
    this.#setOverlayElementVisibility(element, Boolean(item.isVisible));
    if (!item.isVisible || !item.hasValidFromPosition) {
      return;
    }
    component.hideArrow = item.hideArrow;
    component.fromEntryCoordinateAndDimensions = item.fromEntryCoordinateAndDimensions;
    if (overlay.entryTo) {
      component.toEntryCoordinateAndDimensions = item.toEntryCoordinateAndDimensions;
    }
    component.fromEntryIsSource = item.fromEntryIsSource;
    component.toEntryIsSource = item.toEntryIsSource;
    component.entriesVisibility = item.entriesVisibility;
  }
  /**
   *  Return Y coordinate for an arrow connecting 2 entries to attach to if the entry is not visible.
   *  For example, if the entry is scrolled up from the visible area , return the y index of the edge of the track:
   *  --
   * |  | - entry off the visible chart
   *  --
   *
   * --Y---------------  -- Y is the returned coordinate that the arrow should point to
   *
   * flamechart data     -- visible flamechart data between the 2 lines
   * ------------------
   *
   * On the contrary, if the entry is scrolled off the bottom, get the coordinate of the top of the visible canvas.
   */
  #yCoordinateForNotVisibleEntry(entry: Trace.Types.Overlays.OverlayEntry): number {
    const chartName = chartForEntry(entry);

    const y = this.yPixelForEventOnChart(entry);
    if (y === null) {
      return 0;
    }

    if (chartName === 'main') {
      if (!this.#dimensions.charts.main?.heightPixels) {
        // Shouldn't happen, but if the main chart has no height, nothing on it is visible.
        return 0;
      }

      const yWithoutNetwork = y - this.networkChartOffsetHeight();
      // Check if the y position is less than 0. If it, the entry is off the top of the track canvas.
      // In that case, return the height of network track, which is also the top of main track.
      if (yWithoutNetwork < 0) {
        return this.networkChartOffsetHeight();
      }
    }

    if (chartName === 'network') {
      if (!this.#dimensions.charts.network) {
        return 0;
      }

      // The event is off the bottom of the network chart. In this case return the bottom of the network chart.
      if (y > this.#dimensions.charts.network.heightPixels) {
        return this.#dimensions.charts.network.heightPixels;
      }
    }

    // In other cases, return the y of the entry
    return y;
  }

  #calculateTimeRangePosition(
      overlay: Trace.Types.Overlays.TimeRangeLabel,
      prev: TimeRangeOverlayViewItem|null,
      ): {left: number|null, width: number|null} {
    // Time ranges span both charts, it doesn't matter which one we pass here.
    // It's used to get the width of the container, and both charts have the
    // same width.
    const leftEdgePixel = this.#xPixelForMicroSeconds('main', overlay.bounds.min);
    const rightEdgePixel = this.#xPixelForMicroSeconds('main', overlay.bounds.max);
    if (leftEdgePixel === null || rightEdgePixel === null) {
      return {left: prev?.left ?? null, width: prev?.width ?? null};
    }

    const rangeWidth = rightEdgePixel - leftEdgePixel;
    return {left: leftEdgePixel, width: rangeWidth};
  }

  #positionTimeRangeOverlay(overlay: Trace.Types.Overlays.TimeRangeLabel, element: HTMLElement): void {
    const {left, width} = this.#calculateTimeRangePosition(overlay, null);
    if (left !== null && width !== null) {
      element.style.left = `${left}px`;
      element.style.width = `${width}px`;
    }
  }
  #calculateEntryLabelPosition(overlay: Trace.Types.Overlays.EntryLabel, inputFieldHeight: number): {
    top: number,
    left: number,
    width: number,
    entryHighlight: Components.EntryLabelOverlay.EntryHighlight,
  }|null {
    const position = this.#calculateEntryBorderOutlinePosition(overlay.entry);
    if (!position) {
      return null;
    }
    const {entryHeight, entryWidth, cutOffHeight, x, y} = position;

    if (!entryHeight || !entryWidth) {
      return null;
    }

    const top = y - Components.EntryLabelOverlay.EntryLabelOverlay.LABEL_CONNECTOR_HEIGHT - inputFieldHeight;
    return {
      top,
      left: x,
      width: entryWidth,
      entryHighlight: {
        width: entryWidth,
        height: entryHeight - cutOffHeight,
        cutOffTop: position.cutOffTop,
        cutOffBottom: position.cutOffBottom,
        cutOffRight: position.cutOffRight,
      },
    };
  }

  #positionEntryLabelOverlay(overlay: Trace.Types.Overlays.EntryLabel, element: HTMLElement): void {
    const component = this.#entryLabelOverlayWidget(element);
    if (!component) {
      return;
    }
    const positioned = this.#calculateEntryLabelPosition(overlay, component.inputFieldHeight() ?? 25);
    if (!positioned) {
      return;
    }
    element.style.top = `${positioned.top}px`;
    element.style.left = `${positioned.left}px`;
    element.style.width = `${positioned.width}px`;
    component.entryHighlight = positioned.entryHighlight;
  }

  #buildOrUpdateCandyStripedTimeRangeViewItem(
      overlay: Trace.Types.Overlays.CandyStripedTimeRange,
      prev: CandyStripedTimeRangeOverlayViewItem|null,
      jslogContext: string|null,
      ): CandyStripedTimeRangeOverlayViewItem {
    const {visibleWindow} = this.#dimensions.trace;
    const isVisible = Boolean(visibleWindow && this.#entryIsVerticallyVisibleOnChart(overlay.entry) &&
                              Trace.Helpers.Timing.boundsIncludeTimeRange({
                                bounds: visibleWindow,
                                timeRange: overlay.bounds,
                              }));

    let left = prev?.left ?? null;
    let top = prev?.top ?? null;
    let width = prev?.width ?? null;
    let height = prev?.height ?? null;
    let cutOffTop = prev?.cutOffTop ?? false;
    let cutOffBottom = prev?.cutOffBottom ?? false;

    if (isVisible) {
      const chartName = chartForEntry(overlay.entry);
      const startX = this.#xPixelForMicroSeconds(chartName, overlay.bounds.min);
      const endX = this.#xPixelForMicroSeconds(chartName, overlay.bounds.max);
      if (startX !== null && endX !== null) {
        const widthPixels = endX - startX;
        width = Math.max(2, widthPixels);
        left = startX;

        let y = this.yPixelForEventOnChart(overlay.entry);
        if (y !== null) {
          const totalHeight = this.pixelHeightForEventOnChart(overlay.entry) ?? 0;
          let visibleHeight = totalHeight;

          if (chartName === 'main') {
            const chartTopPadding = this.networkChartOffsetHeight();
            cutOffTop = y < chartTopPadding;
            cutOffBottom = false;
            visibleHeight = cutOffTop ? Math.abs(y + visibleHeight - chartTopPadding) : visibleHeight;
            if (cutOffTop) {
              y = y + totalHeight - visibleHeight;
            }
          } else {
            const networkHeight = this.#dimensions.charts.network?.heightPixels ?? 0;
            const lastVisibleY = y + totalHeight;
            cutOffBottom = lastVisibleY > networkHeight;
            cutOffTop = y > networkHeight;
            if (cutOffBottom) {
              visibleHeight = networkHeight - y;
            }
          }

          height = visibleHeight;
          top = y;
        }
      }
    }

    return {
      type: 'CANDY_STRIPED_TIME_RANGE',
      overlay,
      jslogContext,
      isVisible,
      left,
      top,
      width,
      height,
      cutOffTop,
      cutOffBottom,
    };
  }

  /**
   * Calculates the position of the border around an entry. Multiple overlays either fully consist
   * of a border around an entry or have an entry border as a part of the overlay.
   * The Trace.Types.Overlays.EntryLabel overlay passes the position to the `EntryLabelOverlay`
   * widget, which draws the border.
   * @param entry the entry that the border is drawn around.
   */
  #calculateEntryBorderOutlinePosition(entry: Trace.Types.Overlays.OverlayEntry): EntryBorderOutlinePosition|null {
    const chartName = chartForEntry(entry);
    let x = this.xPixelForEventStartOnChart(entry);
    let y = this.yPixelForEventOnChart(entry);
    const chartWidth = (chartName === 'main') ? this.#dimensions.charts.main?.widthPixels :
                                                this.#dimensions.charts.network?.widthPixels;

    if (x === null || y === null || !chartWidth) {
      return null;
    }

    const {endTime} = timingsForOverlayEntry(entry);
    const endX = this.#xPixelForMicroSeconds(chartName, endTime);
    if (endX === null) {
      return null;
    }

    const totalHeight = this.pixelHeightForEventOnChart(entry) ?? 0;

    // We might modify the height we use when drawing the overlay, hence copying the totalHeight.
    let height = totalHeight;
    if (height === null) {
      return null;
    }

    // The width of the overlay is by default the width of the entry. However
    // we modify that for instant events like LCP markers, and also ensure a
    // minimum width.
    let widthPixels = endX - x;

    const provider = chartName === 'main' ? this.#charts.mainProvider : this.#charts.networkProvider;
    const chart = chartName === 'main' ? this.#charts.mainChart : this.#charts.networkChart;
    const index = provider.indexForEvent?.(entry);
    const customPos = chart.getCustomDrawnPositionForEntryIndex(index ?? -1);
    if (customPos) {
      // Some events like markers and layout shifts define their exact coordinates explicitly.
      // If this is one of those events we should change the overlay coordinates to match.
      x = customPos.x;
      widthPixels = customPos.width;
    }

    // Calculate the visible overlay width by subtracting the entry width that is outside of the flamechart width
    const cutOffRight = (x + widthPixels > chartWidth) ? (x + widthPixels) - chartWidth : null;
    const cutOffLeft = (x < 0) ? Math.abs(x) : null;

    if (cutOffRight) {
      widthPixels = widthPixels - cutOffRight;
    }

    if (cutOffLeft) {
      // If the entry is cut off from the left, move its beginning to the left most part of the flamechart
      x = 0;
      widthPixels = widthPixels - cutOffLeft;
    }

    // The entry selected overlay is always at least 2px wide.
    const finalWidth = Math.max(2, widthPixels);

    // If the event is on the main chart, we need to adjust its selected border
    // if the event is cut off the top of the screen, because we need to ensure
    // that it does not overlap the resize element. Unfortunately we cannot
    // z-index our way out of this, so instead we calculate if the event is cut
    // off, and if it is, we draw the partial selected outline and do not draw
    // the top border, making it appear like it is going behind the resizer.
    // We don't need to worry about it going off the bottom, because in that
    // case we don't draw the overlay anyway.
    let cutOffTop = false;
    let cutOffBottom = false;
    if (chartName === 'main') {
      const chartTopPadding = this.networkChartOffsetHeight();
      // We now calculate the available height: if the entry is cut off we don't
      // show the border for the part that is cut off.
      cutOffTop = y < chartTopPadding;

      height = cutOffTop ? Math.abs(y + height - chartTopPadding) : height;
      if (cutOffTop) {
        // Adjust the y position: we need to move it down from the top Y
        // position to the Y position of the first visible pixel. The
        // adjustment is totalHeight - height because if the totalHeight is 17,
        // and the visibleHeight is 5, we need to draw the overlay at 17-5=12px
        // vertically from the top of the event.
        y = y + totalHeight - height;
      }
    } else {
      // If the event is on the network chart, we use the same logic as above
      // for the main chart, but to check if the event is cut off the bottom of
      // the network track and only part of the overlay is visible.
      // We don't need to worry about the even going off the top of the panel
      // as we can show the full overlay and it gets cut off by the minimap UI.
      const networkHeight = this.#dimensions.charts.network?.heightPixels ?? 0;
      const lastVisibleY = y + totalHeight;
      cutOffBottom = lastVisibleY > networkHeight;
      if (cutOffBottom) {
        // Adjust the height of the overlay to be the amount of visible pixels.
        height = networkHeight - y;
      }
    }

    return {
      entryHeight: totalHeight,
      entryWidth: finalWidth,
      height,
      cutOffHeight: totalHeight - height,
      cutOffTop,
      cutOffBottom,
      cutOffRight: cutOffRight !== null,
      x,
      y,
    };
  }

  /**
   * We draw an arrow between connected entries but this can get complicated
   * depending on if the entries are visible or not. For example, the user might
   * draw a connection to an entry in the main thread but then collapse the
   * parent of that entry. In this case the entry we want to draw to is the
   * first visible parent of that entry rather than the (invisible) entry.
   */
  #calculateFromAndToForEntriesLink(overlay: Trace.Types.Overlays.EntriesLink): EntriesLinkVisibleEntries|null {
    if (!overlay.entryTo) {
      // This case is where the user has clicked on the first entry and needs
      // to pick a second. In this case they can only pick from visible
      // entries, so we don't need to do any checks and can just return.
      return {
        entryFrom: overlay.entryFrom,
        entryTo: overlay.entryTo,
        entryFromIsSource: true,
        entryToIsSource: true,
      };
    }

    let entryFrom: Trace.Types.Overlays.OverlayEntry|null = overlay.entryFrom;
    let entryTo: Trace.Types.Overlays.OverlayEntry|null = overlay.entryTo ?? null;

    if (this.#queries.isEntryCollapsedByUser(overlay.entryFrom)) {
      entryFrom = this.#queries.firstVisibleParentForEntry(overlay.entryFrom);
    }
    if (overlay.entryTo && this.#queries.isEntryCollapsedByUser(overlay.entryTo)) {
      entryTo = this.#queries.firstVisibleParentForEntry(overlay.entryTo);
    }

    if (entryFrom === null || entryTo === null) {
      // We cannot draw this overlay; so return null;
      // The only valid case of entryTo being null/undefined has been dealt
      // with already at the start of this function.
      return null;
    }

    return {
      entryFrom,
      entryFromIsSource: entryFrom === overlay.entryFrom,
      entryTo,
      entryToIsSource: entryTo === overlay.entryTo,
    };
  }

  // Dimms all label annotations except the one that is hovered over in the timeline or sidebar.
  // The highlighter annotation is brought forward.
  highlightOverlay(overlay: Trace.Types.Overlays.EntryLabel): void {
    const allLabelOverlays = this.overlaysOfType<Trace.Types.Overlays.EntryLabel>('ENTRY_LABEL');
    for (const otherOverlay of allLabelOverlays) {
      const element = this.elementForOverlay(otherOverlay);
      const component = element ? this.#entryLabelOverlayWidget(element) : null;
      if (element && !component?.isLabelEditable) {
        const style = otherOverlay === overlay ? {opacity: '1', zIndex: '3'} : {opacity: '0.5', zIndex: '2'};
        this.#entryLabelHighlightStyles.set(otherOverlay, style);
        const item = this.#renderedOverlayItems.get(otherOverlay);
        if (item && item.type === 'ENTRY_LABEL') {
          item.opacity = style.opacity;
          item.zIndex = style.zIndex;
        }
        element.style.opacity = style.opacity;
        element.style.zIndex = style.zIndex;
      }
    }
  }

  undimAllEntryLabels(): void {
    this.#entryLabelHighlightStyles.clear();
    const allLabelOverlays = this.overlaysOfType<Trace.Types.Overlays.EntryLabel>('ENTRY_LABEL');
    for (const otherOverlay of allLabelOverlays) {
      const item = this.#renderedOverlayItems.get(otherOverlay);
      if (item && item.type === 'ENTRY_LABEL') {
        item.opacity = null;
        item.zIndex = null;
      }
      const element = this.elementForOverlay(otherOverlay);
      if (element) {
        element.style.opacity = '1';
        element.style.zIndex = '2';
      }
    }
  }

  #createElementForNewOverlay(overlay: Trace.Types.Overlays.Overlay): HTMLElement {
    const overlayElement = document.createElement('div');
    overlayElement.classList.add('overlay-item', `overlay-type-${overlay.type}`);

    const jslogContext = jsLogContext(overlay);
    if (jslogContext) {
      overlayElement.setAttribute('jslog', `${VisualLogging.item(jslogContext)}`);
    }

    switch (overlay.type) {
      case 'ENTRY_LABEL': {
        const shouldDrawLabelBelowEntry = Trace.Types.Events.isLegacyTimelineFrame(overlay.entry);
        // Generate the AI Call Tree for the AI Auto-Annotation feature.
        const parsedTrace = this.#queries.parsedTrace();
        const callTree = parsedTrace ? AIAssistance.AICallTree.AICallTree.fromEvent(overlay.entry, parsedTrace) : null;

        // clang-format off
        render(html`${widget(Components.EntryLabelOverlay.EntryLabelOverlay, {
          label: overlay.label,
          shouldDrawBelowEntry: shouldDrawLabelBelowEntry,
          callTree,
          onConsentDialogVisibilityChange: (isVisible: boolean) => {
            this.dispatchEvent(new ConsentDialogVisibilityChange(isVisible));
          },
          onRemove: () => {
            this.dispatchEvent(new AnnotationOverlayActionEvent(overlay, 'Remove'));
          },
          onLabelChange: (newLabel: string) => {
            overlay.label = newLabel;
            this.dispatchEvent(new AnnotationOverlayActionEvent(overlay, 'Update'));
          },
        })}`, overlayElement);
        // clang-format on
        overlayElement.addEventListener('mouseover', () => {
          this.highlightOverlay(overlay);
        });
        overlayElement.addEventListener('mouseout', () => {
          this.undimAllEntryLabels();
        });
        overlayElement.addEventListener('click', event => {
          event.preventDefault();
          event.stopPropagation();
          this.dispatchEvent(new EntryLabelMouseClick(overlay));
        });
        return overlayElement;
      }
      case 'ENTRIES_LINK': {
        const entries = this.#calculateFromAndToForEntriesLink(overlay);
        if (entries === null) {
          // For some reason, we don't have two entries we can draw between
          // (can happen if the user has collapsed an icicle in the flame
          // chart, or a track), so just draw an empty div.
          return overlayElement;
        }
        const entryEndX = this.xPixelForEventEndOnChart(entries.entryFrom) ?? 0;
        const entryStartX = this.xPixelForEventStartOnChart(entries.entryFrom) ?? 0;
        const entryStartY = this.yPixelForEventOnChart(entries.entryFrom) ?? 0;
        const entryWidth = entryEndX - entryStartX;
        const entryHeight = this.pixelHeightForEventOnChart(entries.entryFrom) ?? 0;

        // clang-format off
        render(html`${widget(Components.EntriesLinkOverlay.EntriesLinkOverlay, {
          fromEntryCoordinateAndDimensions: {
            x: entryStartX,
            y: entryStartY,
            length: entryWidth,
            height: entryHeight,
          },
          toEntryCoordinateAndDimensions: {
            x: entryEndX,
            y: entryStartY,
          },
          linkState: overlay.state,
          canvasRect: this.#charts.mainChart.canvasBoundingClientRect(),
          onStartCreating: () => {
            overlay.state = Trace.Types.File.EntriesLinkState.PENDING_TO_EVENT;
            this.dispatchEvent(new AnnotationOverlayActionEvent(overlay, 'Update'));
            overlayElement.dispatchEvent(new Components.EntriesLinkOverlay.EntryLinkStartCreating());
          },
        })}`, overlayElement);
        // clang-format on
        return overlayElement;
      }
      case 'TIME_RANGE': {
        // clang-format off
        render(html`${widget(Components.TimeRangeOverlay.TimeRangeOverlay, {
          label: overlay.label,
          duration: overlay.showDuration ? overlay.bounds.range : null,
          canvasRect: this.#charts.mainChart.canvasBoundingClientRect(),
          onLabelChange: (newLabel: string) => {
            overlay.label = newLabel;
            this.dispatchEvent(new AnnotationOverlayActionEvent(overlay, 'Update'));
          },
          onRemove: () => {
            this.dispatchEvent(new AnnotationOverlayActionEvent(overlay, 'Remove'));
          },
        })}`, overlayElement);
        // clang-format on
        // Use enter and leave rather than over and out: the label's elements
        // are in the light DOM, so over and out would also fire as the pointer
        // moves between them.
        overlayElement.addEventListener('mouseenter', () => {
          this.dispatchEvent(new TimeRangeMouseOverEvent(overlay));
        });
        overlayElement.addEventListener('mouseleave', () => {
          this.dispatchEvent(new TimeRangeMouseOutEvent());
        });
        return overlayElement;
      }
      default: {
        return overlayElement;
      }
    }
  }

  #clickEvent(event: Trace.Types.Events.Event): void {
    this.dispatchEvent(new EventReferenceClick(event));
  }

  #mouseMoveOverlay(adjustedTimestamp: Trace.Types.Timing.Micro, name: string,
                    fieldResult: Trace.Types.Overlays.TimingsMarkerFieldResult|undefined, mouseOffsetX: number,
                    mouseOffsetY: number): void {
    const popoverContents = renderOverlayPopover(adjustedTimestamp, name, fieldResult);
    this.#lastMouseOffsetX = mouseOffsetX;
    this.#lastMouseOffsetY = mouseOffsetY;
    this.#charts.mainChart.updateMouseOffset(this.#lastMouseOffsetX, this.#lastMouseOffsetY);
    this.#charts.mainChart.updatePopoverContents(popoverContents);
  }

  #mouseOutOverlay(): void {
    this.#lastMouseOffsetX = -1;
    this.#lastMouseOffsetY = -1;
    this.#charts.mainChart.updateMouseOffset(this.#lastMouseOffsetX, this.#lastMouseOffsetY);
    this.#charts.mainChart.hideHighlight();
  }
  /**
   * Some overlays store data in their components that needs to be updated
   * before we position an overlay. Else, we might position an overlay based on
   * stale data. This method is used to update an overlay BEFORE it is then
   * positioned onto the canvas. It is the right place to ensure an overlay has
   * the latest data it needs.
   */
  #updateOverlayBeforePositioning(overlay: Trace.Types.Overlays.Overlay, element: HTMLElement): void {
    switch (overlay.type) {
      case 'ENTRY_SELECTED':
        break;
      case 'TIME_RANGE': {
        const component = this.#timeRangeOverlayWidget(element);
        if (component) {
          component.duration = overlay.showDuration ? overlay.bounds.range : null;
          component.canvasRect = this.#charts.mainChart.canvasBoundingClientRect();
        }
        break;
      }
      case 'ENTRY_LABEL':
      case 'ENTRY_OUTLINE':
        break;
      case 'ENTRIES_LINK': {
        const component = this.#entriesLinkOverlayWidget(element);
        if (component) {
          component.canvasRect = this.#charts.mainChart.canvasBoundingClientRect();
          component.linkState = overlay.state;
        }
        break;
      }
      case 'TIMESPAN_BREAKDOWN':
        break;
      case 'TIMESTAMP_MARKER':
        break;
      case 'CANDY_STRIPED_TIME_RANGE':
        break;
      case 'TIMINGS_MARKER':
        break;
      case 'BOTTOM_INFO_BAR':
        break;
      case 'COMMENT_PIN':
        break;
      default:
        Platform.TypeScriptUtilities.assertNever(overlay, `Unexpected overlay ${overlay}`);
    }
  }

  /**
   * Returns the `TimeRangeOverlay` widget rendered into a `TIME_RANGE`
   * overlay's element, or `null` if it has not been created yet. The widget is
   * created when the element is first connected to the DOM.
   */
  #timeRangeOverlayWidget(element: HTMLElement): Components.TimeRangeOverlay.TimeRangeOverlay|null {
    const widgetElement = element.querySelector('devtools-widget');
    const widget = widgetElement ? UI.Widget.Widget.get(widgetElement) : undefined;
    return widget instanceof Components.TimeRangeOverlay.TimeRangeOverlay ? widget : null;
  }

  /**
   * Returns the `EntriesLinkOverlay` widget rendered into an `ENTRIES_LINK`
   * overlay's element, or `null` if it has not been created yet. The widget is
   * created when the element is first connected to the DOM.
   */
  #entriesLinkOverlayWidget(element: HTMLElement): Components.EntriesLinkOverlay.EntriesLinkOverlay|null {
    const widgetElement = element.querySelector('devtools-widget');
    const widget = widgetElement ? UI.Widget.Widget.get(widgetElement) : undefined;
    return widget instanceof Components.EntriesLinkOverlay.EntriesLinkOverlay ? widget : null;
  }

  /**
   * Returns the `EntryLabelOverlay` widget rendered into an `ENTRY_LABEL`
   * overlay's element, or `null` if it has not been created yet. The widget is
   * created when the element is first connected to the DOM.
   */
  #entryLabelOverlayWidget(element: HTMLElement): Components.EntryLabelOverlay.EntryLabelOverlay|null {
    const widgetElement = element.querySelector('devtools-widget');
    const widget = widgetElement ? UI.Widget.Widget.get(widgetElement) : undefined;
    return widget instanceof Components.EntryLabelOverlay.EntryLabelOverlay ? widget : null;
  }

  /**
   * Some overlays have custom logic within them to manage visibility of
   * labels/etc that can be impacted if the positioning or size of the overlay
   * has changed. This method can be used to run code after an overlay has
   * been updated + repositioned on the timeline.
   */
  #updateOverlayAfterPositioning(overlay: Trace.Types.Overlays.Overlay, element: HTMLElement): void {
    switch (overlay.type) {
      case 'ENTRY_SELECTED':
        break;
      case 'TIME_RANGE': {
        this.#timeRangeOverlayWidget(element)?.updateLabelPositioning();
        break;
      }
      case 'ENTRY_LABEL':
        break;
      case 'ENTRY_OUTLINE':
        break;
      case 'ENTRIES_LINK':
        break;
      case 'TIMESPAN_BREAKDOWN':
        break;
      case 'TIMESTAMP_MARKER':
        break;
      case 'CANDY_STRIPED_TIME_RANGE':
        break;
      case 'TIMINGS_MARKER':
        break;
      case 'BOTTOM_INFO_BAR':
        break;
      case 'COMMENT_PIN':
        break;
      default:
        Platform.TypeScriptUtilities.assertNever(overlay, `Unexpected overlay ${overlay}`);
    }
  }

  /**
   * @returns true if the entry is visible on chart, which means that both
   * horizontally and vertically it is at least partially in view.
   */
  entryIsVisibleOnChart(entry: Trace.Types.Overlays.OverlayEntry): boolean {
    const verticallyVisible = this.#entryIsVerticallyVisibleOnChart(entry);
    const horiziontallyVisible = this.#entryIsHorizontallyVisibleOnChart(entry);
    return verticallyVisible && horiziontallyVisible;
  }

  /**
   * Calculates if an entry is visible horizontally. This is easy because we
   * don't have to consider any pixels and can instead check that its start and
   * end times intersect with the visible window.
   */
  #entryIsHorizontallyVisibleOnChart(entry: Trace.Types.Overlays.OverlayEntry): boolean {
    if (this.#dimensions.trace.visibleWindow === null) {
      return false;
    }
    const {startTime, endTime} = timingsForOverlayEntry(entry);

    const entryTimeRange = Trace.Helpers.Timing.traceWindowFromMicroSeconds(startTime, endTime);

    return Trace.Helpers.Timing.boundsIncludeTimeRange({
      bounds: this.#dimensions.trace.visibleWindow,
      timeRange: entryTimeRange,
    });
  }

  #entryIsInCollapsedTrack(entry: Trace.Types.Overlays.OverlayEntry): boolean {
    const chartName = chartForEntry(entry);
    const provider = chartName === 'main' ? this.#charts.mainProvider : this.#charts.networkProvider;

    const entryIndex = provider.indexForEvent?.(entry) ?? null;
    if (entryIndex === null) {
      return false;
    }

    const group = provider.groupForEvent?.(entryIndex) ?? null;
    if (!group) {
      return false;
    }

    return Boolean(group.expanded) === false;
  }

  /**
   * Calculate if an entry is visible vertically on the chart. A bit fiddly as
   * we have to figure out its pixel offset and go on that. Unlike horizontal
   * visibility, we can't work solely from its microsecond values.
   */
  #entryIsVerticallyVisibleOnChart(entry: Trace.Types.Overlays.OverlayEntry): boolean {
    const chartName = chartForEntry(entry);

    const y = this.yPixelForEventOnChart(entry);
    if (y === null) {
      return false;
    }

    const eventHeight = this.pixelHeightForEventOnChart(entry);
    if (!eventHeight) {
      return false;
    }

    if (chartName === 'main') {
      if (!this.#dimensions.charts.main?.heightPixels) {
        // Shouldn't happen, but if the main chart has no height, nothing on it is visible.
        return false;
      }

      // The yPixelForEventOnChart method returns the y pixel including an adjustment for the network track.
      // To see if an entry on the main flame chart is visible, we can check
      // its y value without the network track adjustment. If it is < 0, then
      // it's off the top of the screen.
      //
      const yWithoutNetwork = y - this.networkChartOffsetHeight();
      // Check if the y position + the height is less than 0. We add height so
      // that we correctly consider an event only partially scrolled off to be
      // visible.
      if (yWithoutNetwork + eventHeight < 0) {
        return false;
      }

      if (yWithoutNetwork > this.#dimensions.charts.main.heightPixels) {
        // The event is off the bottom of the screen.
        return false;
      }
    }

    if (chartName === 'network') {
      if (!this.#dimensions.charts.network) {
        // The network chart can be hidden if there are no requests in the trace.
        return false;
      }
      if (y <= -14) {
        // Weird value, but the network chart has the header row with
        // timestamps on it: events stay visible behind those timestamps, so we
        // want any overlays to treat themselves as visible too.
        return false;
      }

      if (y > this.#dimensions.charts.network.heightPixels) {
        // The event is off the bottom of the network chart.
        return false;
      }
    }
    // If we got here, none of the conditions to mark an event as invisible got
    // triggered, so the event must be visible.
    return true;
  }

  /**
   * Calculate the X pixel position for an event start on the timeline.
   * @param chartName the chart that the event is on. It is expected that both
   * charts have the same width so this doesn't make a difference - but it might
   * in the future if the UI changes, hence asking for it.
   * @param event the trace event you want to get the pixel position of
   */
  xPixelForEventStartOnChart(event: Trace.Types.Overlays.OverlayEntry): number|null {
    const chartName = chartForEntry(event);
    const {startTime} = timingsForOverlayEntry(event);
    return this.#xPixelForMicroSeconds(chartName, startTime);
  }

  /**
   * Calculate the X pixel position for an event end on the timeline.
   * @param chartName the chart that the event is on. It is expected that both
   * charts have the same width so this doesn't make a difference - but it might
   * in the future if the UI changes, hence asking for it.
   * @param event the trace event you want to get the pixel position of
   */
  xPixelForEventEndOnChart(event: Trace.Types.Overlays.OverlayEntry): number|null {
    const chartName = chartForEntry(event);
    const {endTime} = timingsForOverlayEntry(event);
    return this.#xPixelForMicroSeconds(chartName, endTime);
  }

  /**
   * Calculate the xPixel for a given timestamp. To do this we calculate how
   * far in microseconds from the left of the visible window an event is, and
   * divide that by the total time span. This gives us a fraction representing
   * how far along the timeline the event is. We can then multiply that by the
   * width of the canvas to get its pixel position.
   */
  #xPixelForMicroSeconds(chart: EntryChartLocation, timestamp: Trace.Types.Timing.Micro): number|null {
    if (this.#dimensions.trace.visibleWindow === null) {
      console.error('Cannot calculate xPixel without visible trace window.');
      return null;
    }
    const canvasWidthPixels = this.#dimensions.charts[chart]?.widthPixels ?? null;
    if (canvasWidthPixels === null) {
      console.error(`Cannot calculate xPixel without ${chart} dimensions.`);
      return null;
    }

    const timeFromLeft = timestamp - this.#dimensions.trace.visibleWindow.min;
    const totalTimeSpan = this.#dimensions.trace.visibleWindow.range;
    return Math.floor(
        timeFromLeft / totalTimeSpan * canvasWidthPixels,
    );
  }

  /**
   * Calculate the Y pixel position for the event on the timeline relative to
   * the entire window.
   * This means if the event is in the main flame chart and below the network,
   * we add the height of the network chart to the Y value to position it
   * correctly.
   * This can return null if any data was missing, or if the event is not
   * visible (if the level it's on is hidden because the track is collapsed,
   * for example)
   */
  yPixelForEventOnChart(event: Trace.Types.Overlays.OverlayEntry): number|null {
    const chartName = chartForEntry(event);
    const chart = chartName === 'main' ? this.#charts.mainChart : this.#charts.networkChart;
    const provider = chartName === 'main' ? this.#charts.mainProvider : this.#charts.networkProvider;

    const indexForEntry = provider.indexForEvent?.(event);
    if (typeof indexForEntry !== 'number') {
      return null;
    }
    const timelineData = provider.timelineData();
    if (timelineData === null) {
      return null;
    }
    const level = timelineData.entryLevels.at(indexForEntry);
    if (typeof level === 'undefined') {
      return null;
    }

    if (!chart.levelIsVisible(level)) {
      return null;
    }

    const pixelOffsetForLevel = chart.levelToOffset(level);
    // Now we have the offset for the level, we need to adjust it by the user's scroll offset.
    let pixelAdjustedForScroll = pixelOffsetForLevel - (this.#dimensions.charts[chartName]?.scrollOffsetPixels ?? 0);

    // Now if the event is in the main chart, we need to pad its Y position
    // down by the height of the network chart + the network resize element.
    if (chartName === 'main') {
      pixelAdjustedForScroll += this.networkChartOffsetHeight();
    }

    return pixelAdjustedForScroll;
  }

  /**
   * Calculate the height of the event on the timeline.
   */
  pixelHeightForEventOnChart(event: Trace.Types.Overlays.OverlayEntry): number|null {
    const chartName = chartForEntry(event);
    const chart = chartName === 'main' ? this.#charts.mainChart : this.#charts.networkChart;
    const provider = chartName === 'main' ? this.#charts.mainProvider : this.#charts.networkProvider;

    const indexForEntry = provider.indexForEvent?.(event);
    if (typeof indexForEntry !== 'number') {
      return null;
    }
    const timelineData = provider.timelineData();
    if (timelineData === null) {
      return null;
    }
    const level = timelineData.entryLevels.at(indexForEntry);
    if (typeof level === 'undefined') {
      return null;
    }
    return chart.levelHeight(level);
  }

  /**
   * Calculate the height of the network chart. If the network chart has
   * height, we also allow for the size of the resize handle shown between the
   * two charts.
   *
   * Note that it is possible for the chart to have 0 height if the user is
   * looking at a trace with no network requests.
   */
  networkChartOffsetHeight(): number {
    if (this.#dimensions.charts.network === null) {
      return 0;
    }

    if (this.#dimensions.charts.network.heightPixels === 0) {
      return 0;
    }

    // At this point we know the network track exists and has height. But we
    // need to check if it is collapsed, because if it is collapsed there is no
    // resizer shown.
    if (this.#dimensions.charts.network.allGroupsCollapsed) {
      return this.#dimensions.charts.network.heightPixels;
    }

    return this.#dimensions.charts.network.heightPixels + NETWORK_RESIZE_ELEM_HEIGHT_PX;
  }

  /**
   * Hides or shows an element. We used to use visibility rather than display,
   * but a child of an element with visibility: hidden may still be visible if
   * its own `display` property is set.
   */
  #setOverlayElementVisibility(element: HTMLElement, isVisible: boolean): void {
    element.style.display = isVisible ? 'block' : 'none';
  }
}

/**
 * Because entries can be a TimelineFrame, which is not a trace event, this
 * helper exists to return a consistent set of timings regardless of the type
 * of entry.
 */
export function timingsForOverlayEntry(entry: Trace.Types.Overlays.OverlayEntry):
    Trace.Helpers.Timing.EventTimingsData<Trace.Types.Timing.Micro> {
  if (Trace.Types.Events.isLegacyTimelineFrame(entry)) {
    return {
      startTime: entry.startTime,
      endTime: entry.endTime,
      duration: entry.duration,
    };
  }
  return Trace.Helpers.Timing.eventTimingsMicroSeconds(entry);
}

/**
 * Defines if the overlay container `div` should have a jslog context attached.
 * Note that despite some of the overlays being used currently exclusively
 * for annotations, we log here with `overlays` to be generic as overlays can
 * be used for insights, annotations or in the future, who knows...
 */
export function jsLogContext(overlay: Trace.Types.Overlays.Overlay): string|null {
  switch (overlay.type) {
    case 'ENTRY_SELECTED': {
      // No jslog for this; it would be very noisy and not very useful.
      return null;
    }
    case 'ENTRY_OUTLINE': {
      return `timeline.overlays.entry-outline-${Platform.StringUtilities.toKebabCase(overlay.outlineReason)}`;
    }
    case 'ENTRY_LABEL': {
      return 'timeline.overlays.entry-label';
    }
    case 'ENTRIES_LINK': {
      // do not log impressions for incomplete entry links
      if (overlay.state !== Trace.Types.File.EntriesLinkState.CONNECTED) {
        return null;
      }
      return 'timeline.overlays.entries-link';
    }
    case 'TIME_RANGE': {
      return 'timeline.overlays.time-range';
    }
    case 'TIMESPAN_BREAKDOWN': {
      return 'timeline.overlays.timespan-breakdown';
    }
    case 'TIMESTAMP_MARKER': {
      return 'timeline.overlays.cursor-timestamp-marker';
    }
    case 'CANDY_STRIPED_TIME_RANGE': {
      return 'timeline.overlays.candy-striped-time-range';
    }
    case 'TIMINGS_MARKER': {
      return 'timeline.overlays.timings-marker';
    }
    case 'BOTTOM_INFO_BAR':
      return 'timeline.overlays.info-bar';
    case 'COMMENT_PIN': {
      return 'timeline.overlays.comment-pin';
    }
    default:
      Platform.assertNever(overlay, 'Unknown overlay type');
  }
}

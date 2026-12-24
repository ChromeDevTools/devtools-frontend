var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// ../../front_end/panels/timeline/overlays/OverlaysImpl.ts
var OverlaysImpl_exports = {};
__export(OverlaysImpl_exports, {
  AnnotationOverlayActionEvent: () => AnnotationOverlayActionEvent,
  ConsentDialogVisibilityChange: () => ConsentDialogVisibilityChange,
  DEFAULT_VIEW: () => DEFAULT_VIEW,
  EntryLabelMouseClick: () => EntryLabelMouseClick,
  EventReferenceClick: () => EventReferenceClick,
  Overlays: () => Overlays,
  OverlaysUpdated: () => OverlaysUpdated,
  TimeRangeMouseOutEvent: () => TimeRangeMouseOutEvent,
  TimeRangeMouseOverEvent: () => TimeRangeMouseOverEvent,
  chartForEntry: () => chartForEntry,
  entriesForOverlay: () => entriesForOverlay,
  jsLogContext: () => jsLogContext,
  overlayIsSingleton: () => overlayIsSingleton,
  overlayTypeIsSingleton: () => overlayTypeIsSingleton,
  timingsForOverlayEntry: () => timingsForOverlayEntry,
  traceWindowContainingOverlays: () => traceWindowContainingOverlays
});
import * as Common from "../../../core/common/common.js";
import * as i18n from "../../../core/i18n/i18n.js";
import * as Platform from "../../../core/platform/platform.js";
import * as AIAssistance from "../../../models/ai_assistance/ai_assistance.js";
import * as Trace from "../../../models/trace/trace.js";
import * as UI from "../../../ui/legacy/legacy.js";
import { Directives, html, nothing, render } from "../../../ui/lit/lit.js";
import * as SettingsUI from "../../../ui/settings/settings.js";
import * as VisualLogging from "../../../ui/visual_logging/visual_logging.js";
import * as Components from "./components/components.js";
var UIStrings = {
  /**
   * @description Tooltip text indicating that a metric was observed in the local environment in the Performance panel.
   * @example {LCP} PH1
   */
  fieldMetricMarkerLocal: "{PH1} - Local",
  /**
   * @description Tooltip text indicating that a metric was observed in the field (from Chrome UX Report data) for a specific page scope in the Performance panel.
   * @example {LCP} PH1
   * @example {URL} PH2
   */
  fieldMetricMarkerField: "{PH1} - Field ({PH2})",
  /**
   * @description Text for the page scope option that selects the specific URL instead of its entire origin in the Performance panel.
   */
  urlOption: "URL",
  /**
   * @description Text for the page scope option that selects the entire origin instead of its specific URL in the Performance panel.
   */
  originOption: "Origin"
};
var str_ = i18n.i18n.registerUIStrings("panels/timeline/overlays/OverlaysImpl.ts", UIStrings);
var i18nString = i18n.i18n.getLocalizedString.bind(void 0, str_);
var { widget } = UI.Widget;
var NETWORK_RESIZE_ELEM_HEIGHT_PX = 8;
function traceWindowContainingOverlays(overlays) {
  const windows = overlays.map(Trace.Helpers.Timing.traceWindowFromOverlay).filter((b) => !!b);
  return Trace.Helpers.Timing.combineTraceWindowsMicro(windows);
}
function entriesForOverlay(overlay) {
  const entries = [];
  switch (overlay.type) {
    case "ENTRY_SELECTED": {
      entries.push(overlay.entry);
      break;
    }
    case "ENTRY_OUTLINE": {
      entries.push(overlay.entry);
      break;
    }
    case "TIME_RANGE": {
      break;
    }
    case "ENTRY_LABEL": {
      entries.push(overlay.entry);
      break;
    }
    case "ENTRIES_LINK": {
      entries.push(overlay.entryFrom);
      if (overlay.entryTo) {
        entries.push(overlay.entryTo);
      }
      break;
    }
    case "TIMESPAN_BREAKDOWN": {
      if (overlay.entry) {
        entries.push(overlay.entry);
      }
      break;
    }
    case "TIMESTAMP_MARKER": {
      break;
    }
    case "CANDY_STRIPED_TIME_RANGE": {
      entries.push(overlay.entry);
      break;
    }
    case "TIMINGS_MARKER": {
      entries.push(...overlay.entries);
      break;
    }
    case "BOTTOM_INFO_BAR":
      break;
    case "COMMENT_PIN": {
      entries.push(overlay.entry);
      break;
    }
    default:
      Platform.assertNever(overlay, `Unknown overlay type ${JSON.stringify(overlay)}`);
  }
  return entries;
}
function chartForEntry(entry) {
  if (Trace.Types.Events.isNetworkTrackEntry(entry)) {
    return "network";
  }
  return "main";
}
function overlayIsSingleton(overlay) {
  return overlayTypeIsSingleton(overlay.type);
}
function overlayTypeIsSingleton(type) {
  return type === "TIMESTAMP_MARKER" || type === "ENTRY_SELECTED" || type === "BOTTOM_INFO_BAR";
}
var AnnotationOverlayActionEvent = class _AnnotationOverlayActionEvent extends Event {
  constructor(overlay, action) {
    super(_AnnotationOverlayActionEvent.eventName);
    this.overlay = overlay;
    this.action = action;
  }
  overlay;
  action;
  static eventName = "annotationoverlayactionsevent";
};
var ConsentDialogVisibilityChange = class _ConsentDialogVisibilityChange extends Event {
  constructor(isVisible) {
    super(_ConsentDialogVisibilityChange.eventName, { bubbles: true, composed: true });
    this.isVisible = isVisible;
  }
  isVisible;
  static eventName = "consentdialogvisibilitychange";
};
var TimeRangeMouseOverEvent = class _TimeRangeMouseOverEvent extends Event {
  constructor(overlay) {
    super(_TimeRangeMouseOverEvent.eventName, { bubbles: true });
    this.overlay = overlay;
  }
  overlay;
  static eventName = "timerangemouseoverevent";
};
var TimeRangeMouseOutEvent = class _TimeRangeMouseOutEvent extends Event {
  static eventName = "timerangemouseoutevent";
  constructor() {
    super(_TimeRangeMouseOutEvent.eventName, { bubbles: true });
  }
};
var EntryLabelMouseClick = class _EntryLabelMouseClick extends Event {
  constructor(overlay) {
    super(_EntryLabelMouseClick.eventName, { composed: true, bubbles: true });
    this.overlay = overlay;
  }
  overlay;
  static eventName = "entrylabelmouseclick";
};
var DEFAULT_BANNER_HEIGHT_PX = 40;
function renderOverlayPopover(adjustedTimestamp, name, fieldResult) {
  let fieldMetricTitle = null;
  if (fieldResult) {
    let scope = fieldResult.pageScope;
    if (fieldResult.pageScope === "url") {
      scope = i18nString(UIStrings.urlOption);
    } else if (fieldResult.pageScope === "origin") {
      scope = i18nString(UIStrings.originOption);
    }
    fieldMetricTitle = i18nString(UIStrings.fieldMetricMarkerField, {
      PH1: name,
      PH2: scope
    });
  }
  return html`
    <div>
      <div class="overlay-popover">
        <span class="overlay-popover-time">${i18n.TimeUtilities.formatMicroSecondsTime(adjustedTimestamp)}</span>
        <span class="overlay-popover-title">${fieldResult ? i18nString(UIStrings.fieldMetricMarkerLocal, { PH1: name }) : name}</span>
      </div>
      ${fieldResult && fieldMetricTitle !== null ? html`
        <div class="overlay-popover">
          <span class="overlay-popover-time">${i18n.TimeUtilities.formatMicroSecondsTime(fieldResult.value)}</span>
          <span class="overlay-popover-title">${fieldMetricTitle}</span>
        </div>
      ` : nothing}
    </div>
  `;
}
var elementsByOverlay = /* @__PURE__ */ new WeakMap();
var entryLabelRemoveHandlers = /* @__PURE__ */ new WeakMap();
var entryLabelChangeHandlers = /* @__PURE__ */ new WeakMap();
function getEntryLabelRemoveHandler(handler, overlay) {
  let byOverlay = entryLabelRemoveHandlers.get(handler);
  if (!byOverlay) {
    byOverlay = /* @__PURE__ */ new WeakMap();
    entryLabelRemoveHandlers.set(handler, byOverlay);
  }
  let bound = byOverlay.get(overlay);
  if (!bound) {
    bound = () => handler(overlay);
    byOverlay.set(overlay, bound);
  }
  return bound;
}
function getEntryLabelChangeHandler(handler, overlay) {
  let byOverlay = entryLabelChangeHandlers.get(handler);
  if (!byOverlay) {
    byOverlay = /* @__PURE__ */ new WeakMap();
    entryLabelChangeHandlers.set(handler, byOverlay);
  }
  let bound = byOverlay.get(overlay);
  if (!bound) {
    bound = (newLabel) => handler(overlay, newLabel);
    byOverlay.set(overlay, bound);
  }
  return bound;
}
function getOverlayWidget(element, widgetClass) {
  const widgetElement = element.querySelector("devtools-widget");
  const widgetInstance = widgetElement ? UI.Widget.Widget.get(widgetElement) : void 0;
  return widgetInstance instanceof widgetClass ? widgetInstance : null;
}
function renderOverlayItem(item2, input) {
  const registerElement = (el) => {
    if (el instanceof HTMLElement) {
      elementsByOverlay.set(item2.overlay, el);
    } else {
      elementsByOverlay.delete(item2.overlay);
    }
  };
  const jslog = item2.jslogContext ? `${VisualLogging.item(item2.jslogContext)}` : nothing;
  const display = item2.isVisible !== null ? item2.isVisible ? "block" : "none" : void 0;
  switch (item2.type) {
    case "ENTRY_SELECTED":
    case "ENTRY_OUTLINE":
    case "COMMENT_PIN": {
      const classes = Directives.classMap({
        "overlay-item": true,
        [`overlay-type-${item2.type}`]: true,
        [`outline-reason-${item2.type === "ENTRY_OUTLINE" ? item2.outlineReason : ""}`]: item2.type === "ENTRY_OUTLINE",
        "cut-off-right": Boolean(item2.position?.cutOffRight),
        "cut-off-top": Boolean(item2.chartName === "main" && item2.position?.cutOffTop),
        "cut-off-bottom": Boolean(item2.chartName !== "main" && item2.position?.cutOffBottom)
      });
      const styles = Directives.styleMap({
        display,
        width: item2.position ? `${item2.position.entryWidth}px` : void 0,
        height: item2.position ? `${item2.position.height}px` : void 0,
        top: item2.position ? `${item2.position.y}px` : void 0,
        left: item2.position ? `${item2.position.x}px` : void 0
      });
      return html`<div class=${classes} style=${styles} jslog=${jslog} ${Directives.ref(registerElement)}></div>`;
    }
    case "ENTRY_LABEL": {
      const classes = Directives.classMap({
        "overlay-item": true,
        "overlay-type-ENTRY_LABEL": true,
        "bring-forward": item2.bringForward
      });
      const styles = Directives.styleMap({
        display,
        top: item2.top !== null ? `${item2.top}px` : void 0,
        left: item2.left !== null ? `${item2.left}px` : void 0,
        width: item2.width !== null ? `${item2.width}px` : void 0,
        opacity: item2.opacity ?? void 0,
        zIndex: item2.zIndex ?? void 0
      });
      return html`
        <div
          class=${classes}
          style=${styles}
          jslog=${jslog}
          @mouseover=${() => input.onEntryLabelMouseOver(item2.overlay)}
          @mouseout=${input.onEntryLabelMouseOut}
          @click=${(event) => {
        event.preventDefault();
        event.stopPropagation();
        input.onEntryLabelClick(item2.overlay);
      }}
          ${Directives.ref(registerElement)}>${widget(Components.EntryLabelOverlay.EntryLabelOverlay, {
        label: item2.label,
        shouldDrawBelowEntry: item2.shouldDrawBelowEntry,
        callTree: item2.callTree,
        entryHighlight: item2.entryHighlight,
        onConsentDialogVisibilityChange: input.onConsentDialogVisibilityChange,
        onRemove: getEntryLabelRemoveHandler(input.onEntryLabelRemove, item2.overlay),
        onLabelChange: getEntryLabelChangeHandler(input.onEntryLabelChange, item2.overlay)
      })}</div>
      `;
    }
    case "ENTRIES_LINK": {
      const classes = Directives.classMap({
        "overlay-item": true,
        "overlay-type-ENTRIES_LINK": true
      });
      const styles = Directives.styleMap({ display });
      return html`
        <div class=${classes} style=${styles} jslog=${jslog} ${Directives.ref(registerElement)}>${item2.hasValidEntries ? widget(Components.EntriesLinkOverlay.EntriesLinkOverlay, {
        fromEntryCoordinateAndDimensions: item2.fromEntryCoordinateAndDimensions,
        toEntryCoordinateAndDimensions: item2.toEntryCoordinateAndDimensions,
        linkState: item2.linkState,
        canvasRect: item2.canvasRect,
        hideArrow: item2.hideArrow,
        fromEntryIsSource: item2.fromEntryIsSource,
        toEntryIsSource: item2.toEntryIsSource,
        entriesVisibility: item2.entriesVisibility,
        onStartCreating: () => {
          input.onEntriesLinkStartCreating(item2.overlay);
          elementsByOverlay.get(item2.overlay)?.dispatchEvent(
            new Components.EntriesLinkOverlay.EntryLinkStartCreating()
          );
        }
      }) : nothing}</div>
      `;
    }
    case "TIME_RANGE": {
      const classMapObj = {
        "overlay-item": true,
        "overlay-type-TIME_RANGE": true
      };
      for (const cls of item2.overlapClasses) {
        classMapObj[cls] = true;
      }
      const classes = Directives.classMap(classMapObj);
      const styles = Directives.styleMap({
        display,
        left: item2.left !== null ? `${item2.left}px` : void 0,
        width: item2.width !== null ? `${item2.width}px` : void 0
      });
      return html`
        <div
          class=${classes}
          style=${styles}
          jslog=${jslog}
          @mouseenter=${() => input.onTimeRangeMouseEnter(item2.overlay)}
          @mouseleave=${input.onTimeRangeMouseLeave}
          ${Directives.ref(registerElement)}>${widget(Components.TimeRangeOverlay.TimeRangeOverlay, {
        label: item2.label,
        duration: item2.duration,
        canvasRect: item2.canvasRect,
        onLabelChange: (newLabel) => input.onTimeRangeLabelChange(item2.overlay, newLabel),
        onRemove: () => input.onTimeRangeRemove(item2.overlay)
      })}</div>
      `;
    }
    case "TIMESPAN_BREAKDOWN": {
      const classes = Directives.classMap({
        "overlay-item": true,
        "overlay-type-TIMESPAN_BREAKDOWN": true,
        "positioned-by-event": item2.positionedByEvent
      });
      const styles = Directives.styleMap({ display });
      const widgetParams = {
        isBelowEntry: item2.isBelowEntry,
        canvasRect: item2.canvasRect,
        sections: item2.sections
      };
      if (item2.left !== null) {
        widgetParams.left = item2.left;
      }
      if (item2.width !== null) {
        widgetParams.width = item2.width;
      }
      if (item2.widths !== null) {
        widgetParams.widths = item2.widths;
      }
      if (item2.maxHeight !== null) {
        widgetParams.maxHeight = item2.maxHeight;
      }
      if (item2.top !== null) {
        widgetParams.top = item2.top;
      }
      return html`
        <div class=${classes} style=${styles} jslog=${jslog} ${Directives.ref(registerElement)}>${widget(
        Components.TimespanBreakdownOverlay.TimespanBreakdownOverlay,
        widgetParams
      )}</div>
      `;
    }
    case "TIMESTAMP_MARKER": {
      const classes = Directives.classMap({
        "overlay-item": true,
        "overlay-type-TIMESTAMP_MARKER": true
      });
      const styles = Directives.styleMap({
        display,
        left: item2.left !== null ? `${item2.left}px` : void 0
      });
      return html`<div class=${classes} style=${styles} jslog=${jslog} ${Directives.ref(registerElement)}></div>`;
    }
    case "CANDY_STRIPED_TIME_RANGE": {
      const classes = Directives.classMap({
        "overlay-item": true,
        "overlay-type-CANDY_STRIPED_TIME_RANGE": true,
        "cut-off-top": item2.cutOffTop,
        "cut-off-bottom": item2.cutOffBottom
      });
      const styles = Directives.styleMap({
        display,
        width: item2.width !== null ? `${item2.width}px` : void 0,
        left: item2.left !== null ? `${item2.left}px` : void 0,
        height: item2.height !== null ? `${item2.height}px` : void 0,
        top: item2.top !== null ? `${item2.top}px` : void 0
      });
      return html`<div class=${classes} style=${styles} jslog=${jslog} ${Directives.ref(registerElement)}></div>`;
    }
    case "TIMINGS_MARKER": {
      const classes = Directives.classMap({
        "overlay-item": true,
        "overlay-type-TIMINGS_MARKER": true
      });
      const styles = Directives.styleMap({
        display,
        left: item2.left !== null ? `${item2.left}px` : void 0,
        "--marker-color": item2.markerColor
      });
      return html`
        <div class=${classes} style=${styles} jslog=${jslog} ${Directives.ref(registerElement)}>
          <div class="markers">${Directives.repeat(item2.markers, (marker) => marker.entry, (marker) => html`
            <div
              class="marker-title"
              role="button"
              tabindex="0"
              style=${Directives.styleMap({ backgroundColor: marker.color })}
              @click=${() => input.onTimingsMarkerClick(marker.entry)}
              @keydown=${(e) => {
        if ((e.key === "Enter" || e.key === " ") && !e.isComposing) {
          e.preventDefault();
          input.onTimingsMarkerClick(marker.entry);
        }
      }}
              @mousemove=${(e) => {
        const markerEl = e.currentTarget instanceof HTMLElement ? e.currentTarget : null;
        const markersEl = markerEl?.parentElement;
        const mouseOffsetX = e.offsetX + (markersEl?.offsetLeft || 0) + (markerEl?.offsetLeft || 0);
        const mouseOffsetY = e.offsetY + (markersEl?.offsetTop || 0);
        input.onTimingsMarkerMouseMove(
          item2.adjustedTimestamp,
          marker.popoverName,
          marker.fieldResult,
          mouseOffsetX,
          mouseOffsetY
        );
      }}
              @mouseout=${input.onTimingsMarkerMouseOut}
            >${marker.title}</div>
          `)}</div>
        </div>
      `;
    }
    case "BOTTOM_INFO_BAR": {
      const classes = Directives.classMap({
        "overlay-item": true,
        "overlay-type-BOTTOM_INFO_BAR": true
      });
      const styles = Directives.styleMap({
        display,
        right: item2.right ?? void 0
      });
      return html`<div class=${classes} style=${styles} jslog=${jslog} ${Directives.ref(registerElement)}></div>`;
    }
    default:
      Platform.TypeScriptUtilities.assertNever(item2, `Unknown overlay item: ${JSON.stringify(item2)}`);
  }
}
var DEFAULT_VIEW = (input, output, target) => {
  output.elementForOverlay = (overlay) => elementsByOverlay.get(overlay) ?? null;
  output.enterLabelEditMode = (overlay) => {
    const element = elementsByOverlay.get(overlay);
    const component = element ? getOverlayWidget(element, Components.EntryLabelOverlay.EntryLabelOverlay) : null;
    component?.setLabelEditabilityAndRemoveEmptyLabel(true);
  };
  output.isEntryLabelEditable = (overlay) => {
    const element = elementsByOverlay.get(overlay);
    const component = element ? getOverlayWidget(element, Components.EntryLabelOverlay.EntryLabelOverlay) : null;
    return Boolean(component?.isLabelEditable);
  };
  output.entryLabelInputFieldHeight = (overlay) => {
    const element = elementsByOverlay.get(overlay);
    const component = element ? getOverlayWidget(element, Components.EntryLabelOverlay.EntryLabelOverlay) : null;
    return component?.inputFieldHeight() ?? null;
  };
  output.updateLabelPositioning = () => {
    for (const item2 of input.overlays) {
      const element = elementsByOverlay.get(item2.overlay);
      if (!element) {
        continue;
      }
      if (item2.type === "TIME_RANGE") {
        getOverlayWidget(element, Components.TimeRangeOverlay.TimeRangeOverlay)?.updateLabelPositioning();
      } else if (item2.type === "TIMESPAN_BREAKDOWN") {
        getOverlayWidget(element, Components.TimespanBreakdownOverlay.TimespanBreakdownOverlay)?.checkSectionLabelPositioning();
      }
    }
  };
  output.showInfobar = (infobar, visiblePixelsOfBanner) => {
    const bottomInfoBarItem = input.overlays.find((item2) => item2.type === "BOTTOM_INFO_BAR");
    if (!bottomInfoBarItem) {
      return;
    }
    const element = elementsByOverlay.get(bottomInfoBarItem.overlay);
    if (!element || !(infobar instanceof UI.Infobar.Infobar)) {
      return;
    }
    if (!element.contains(infobar.element)) {
      for (const child of Array.from(element.children)) {
        UI.Widget.Widget.get(child)?.detach();
      }
      element.innerHTML = "";
      infobar.show(element, void 0, true);
    }
    if (visiblePixelsOfBanner !== null && visiblePixelsOfBanner > 0) {
      const actualBannerHeight = infobar.element.clientHeight;
      const adjustedVisiblePixels = visiblePixelsOfBanner - DEFAULT_BANNER_HEIGHT_PX + actualBannerHeight;
      element.style.height = `${Math.min(adjustedVisiblePixels, actualBannerHeight)}px`;
    }
  };
  render(
    html`${Directives.repeat(input.overlays, (item2) => item2.overlay, (item2) => renderOverlayItem(item2, input))}`,
    target,
    input.allOverlaysDisplayed !== void 0 ? {
      container: {
        attributes: {
          style: `display: ${input.allOverlaysDisplayed ? "block" : "none"}`
        }
      }
    } : void 0
  );
};
var EventReferenceClick = class _EventReferenceClick extends Event {
  constructor(event) {
    super(_EventReferenceClick.eventName, { bubbles: true, composed: true });
    this.event = event;
  }
  event;
  static eventName = "eventreferenceclick";
};
var OverlaysUpdated = class _OverlaysUpdated extends Event {
  static eventName = "overlaysupdated";
  constructor() {
    super(_OverlaysUpdated.eventName);
  }
};
var Overlays = class extends EventTarget {
  /**
   * The list of active overlays. Overlays can't be marked as visible or
   * hidden; every overlay in this list is rendered.
   * We track each overlay against the HTML Element we have rendered. This is
   * because on first render of a new overlay, we create it, but then on
   * subsequent renders we do not destroy and recreate it, instead we update it
   * based on the new position of the timeline.
   */
  #overlays = /* @__PURE__ */ new Set();
  #renderedOverlayItems = /* @__PURE__ */ new Map();
  #callTreesByOverlay = /* @__PURE__ */ new WeakMap();
  #entryLabelHighlightStyles = /* @__PURE__ */ new Map();
  #labelBroughtForward = null;
  #allOverlaysDisplayed = void 0;
  #hasRendered = false;
  #isUpdating = false;
  #singletonOverlays = /* @__PURE__ */ new Map();
  // When the Entries Link Annotation is created, the arrow needs to follow the mouse.
  // Update the mouse coordinates while it is being created.
  #lastMouseOffsetX = null;
  #lastMouseOffsetY = null;
  // `entriesLinkInProgress` is the entries link Overlay that has not yet been fully created
  // and only has the entry that the link starts from set.
  // We save it as a separate variable because when the second entry of the link is not chosen yet,
  // the arrow follows the mouse. To achieve that, update the coordinates of `entriesLinkInProgress`
  // on mousemove. There can only be one link in the process on being created so the mousemove
  // only needs to update `entriesLinkInProgress` link overlay.
  #entriesLinkInProgress;
  #dimensions = {
    trace: {
      visibleWindow: null
    },
    charts: {
      main: null,
      network: null
    }
  };
  /**
   * To calculate the Y pixel value for an event we need access to the chart
   * and data provider in order to find out what level the event is on, and from
   * there calculate the pixel value for that level.
   */
  #charts;
  /**
   * The Overlays class will take each overlay, generate its HTML, and add it
   * to the container. This container is provided for us when the class is
   * created so we can manage its contents as overlays come and go.
   */
  #overlaysContainer;
  #pendingUpdate = false;
  // Setting that specified if the annotations overlays need to be visible.
  // It is switched on/off from the annotations tab in the sidebar.
  #annotationsHiddenSetting;
  /**
   * The OverlaysManager sometimes needs to find out if an entry is visible or
   * not, and if not, why not - for example, if the user has collapsed its
   * parent. We define these query functions that must be supplied in order to
   * answer these questions.
   */
  #queries;
  #view;
  #viewOutput = {};
  constructor(init, view = DEFAULT_VIEW) {
    super();
    this.#overlaysContainer = init.container ?? null;
    this.#charts = init.charts;
    this.#queries = init.entryQueries;
    this.#view = view;
    this.#entriesLinkInProgress = null;
    this.#annotationsHiddenSetting = Common.Settings.Settings.instance().resolve(SettingsUI.TimelineSettings.annotationsHiddenSettingDescriptor);
    this.#annotationsHiddenSetting.addChangeListener(this.update.bind(this));
    init.flameChartsContainers.main.addEventListener(
      "mousemove",
      (event) => this.#updateMouseCoordinatesProgressEntriesLink.bind(this)(event, "main")
    );
    init.flameChartsContainers.network.addEventListener(
      "mousemove",
      (event) => this.#updateMouseCoordinatesProgressEntriesLink.bind(this)(event, "network")
    );
  }
  setContainer(container) {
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
    container.style.display = this.#allOverlaysDisplayed === false ? "none" : "block";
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
  #onConsentDialogVisibilityChange = (isVisible) => {
    this.dispatchEvent(new ConsentDialogVisibilityChange(isVisible));
  };
  #onEntryLabelRemove = (overlay) => {
    this.dispatchEvent(new AnnotationOverlayActionEvent(overlay, "Remove"));
  };
  #onEntryLabelChange = (overlay, newLabel) => {
    overlay.label = newLabel;
    this.dispatchEvent(new AnnotationOverlayActionEvent(overlay, "Update"));
  };
  #render() {
    if (!this.#overlaysContainer) {
      return;
    }
    this.#hasRendered = true;
    this.#view(
      {
        allOverlaysDisplayed: this.#allOverlaysDisplayed,
        overlays: [...this.#renderedOverlayItems.values()],
        onConsentDialogVisibilityChange: this.#onConsentDialogVisibilityChange,
        onEntryLabelRemove: this.#onEntryLabelRemove,
        onEntryLabelChange: this.#onEntryLabelChange,
        onEntryLabelMouseOver: (overlay) => {
          this.highlightOverlay(overlay);
        },
        onEntryLabelMouseOut: () => {
          this.undimAllEntryLabels();
        },
        onEntryLabelClick: (overlay) => {
          this.dispatchEvent(new EntryLabelMouseClick(overlay));
        },
        onEntriesLinkStartCreating: (overlay) => {
          overlay.state = Trace.Types.File.EntriesLinkState.PENDING_TO_EVENT;
          const item2 = this.#renderedOverlayItems.get(overlay);
          if (item2 && item2.type === "ENTRIES_LINK") {
            item2.linkState = overlay.state;
            item2.jslogContext = jsLogContext(overlay);
          }
          this.dispatchEvent(new AnnotationOverlayActionEvent(overlay, "Update"));
        },
        onTimeRangeLabelChange: (overlay, newLabel) => {
          overlay.label = newLabel;
          const item2 = this.#renderedOverlayItems.get(overlay);
          if (item2 && item2.type === "TIME_RANGE") {
            item2.label = newLabel;
          }
          this.dispatchEvent(new AnnotationOverlayActionEvent(overlay, "Update"));
        },
        onTimeRangeRemove: (overlay) => {
          this.dispatchEvent(new AnnotationOverlayActionEvent(overlay, "Remove"));
        },
        onTimeRangeMouseEnter: (overlay) => {
          this.dispatchEvent(new TimeRangeMouseOverEvent(overlay));
        },
        onTimeRangeMouseLeave: () => {
          this.dispatchEvent(new TimeRangeMouseOutEvent());
        },
        onTimingsMarkerClick: (entry) => {
          this.#clickEvent(entry);
        },
        onTimingsMarkerMouseMove: (adjustedTimestamp, name, fieldResult, mouseOffsetX, mouseOffsetY) => {
          this.#mouseMoveOverlay(adjustedTimestamp, name, fieldResult, mouseOffsetX, mouseOffsetY);
        },
        onTimingsMarkerMouseOut: () => {
          this.#mouseOutOverlay();
        }
      },
      this.#viewOutput,
      this.#overlaysContainer
    );
  }
  toggleAllOverlaysDisplayed(allOverlaysDisplayed) {
    this.#allOverlaysDisplayed = allOverlaysDisplayed;
    this.#render();
  }
  // Mousemove event listener to get mouse coordinates and update them for the entries link that is being created.
  //
  // The 'mousemove' event is attached to `flameChartsContainers` instead of `overlaysContainer`
  // because `overlaysContainer` doesn't have events to enable the interaction with the
  // Flamecharts beneath it.
  #updateMouseCoordinatesProgressEntriesLink(event, chart) {
    if (this.#entriesLinkInProgress?.state !== Trace.Types.File.EntriesLinkState.PENDING_TO_EVENT) {
      return;
    }
    const mouseEvent = event;
    this.#lastMouseOffsetX = mouseEvent.offsetX;
    this.#lastMouseOffsetY = mouseEvent.offsetY;
    const networkHeight = this.#dimensions.charts.network?.heightPixels ?? 0;
    const item2 = this.#renderedOverlayItems.get(this.#entriesLinkInProgress);
    if (item2 && item2.type === "ENTRIES_LINK") {
      const yCoordinate = mouseEvent.offsetY + (chart === "main" ? networkHeight : 0);
      item2.toEntryCoordinateAndDimensions = { x: mouseEvent.offsetX, y: yCoordinate };
      this.#render();
    }
  }
  /**
   * Add a new overlay to the view.
   */
  add(newOverlay) {
    if (this.#overlays.has(newOverlay)) {
      return newOverlay;
    }
    if (overlayIsSingleton(newOverlay)) {
      const existing = this.#singletonOverlays.get(newOverlay.type);
      if (existing) {
        this.updateExisting(existing, newOverlay);
        return existing;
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
  updateExisting(existingOverlay, newData) {
    if (!this.#overlays.has(existingOverlay)) {
      console.error("Trying to update an overlay that does not exist.");
      return;
    }
    for (const [key, value] of Object.entries(newData)) {
      const k = key;
      existingOverlay[k] = value;
    }
  }
  enterLabelEditMode(overlay) {
    this.#viewOutput.enterLabelEditMode?.(overlay);
  }
  bringLabelForward(overlay) {
    this.#labelBroughtForward = overlay;
    for (const item2 of this.#renderedOverlayItems.values()) {
      if (item2.type === "ENTRY_LABEL") {
        item2.bringForward = item2.overlay === overlay;
      }
    }
    if (this.#hasRendered) {
      this.#render();
    }
  }
  /**
   * @returns the list of overlays associated with a given entry.
   */
  overlaysForEntry(entry) {
    const matches = [];
    for (const overlay of this.#overlays) {
      if ("entry" in overlay && overlay.entry === entry) {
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
  elementForOverlay(overlay) {
    if (!this.#overlays.has(overlay)) {
      return null;
    }
    return this.#viewOutput.elementForOverlay?.(overlay) ?? null;
  }
  /**
   * Removes any active overlays that match the provided type.
   * @returns the number of overlays that were removed.
   */
  removeOverlaysOfType(type) {
    if (overlayTypeIsSingleton(type)) {
      const singleton = this.#singletonOverlays.get(type);
      if (singleton) {
        this.remove(singleton);
        return 1;
      }
      return 0;
    }
    const overlaysToRemove = Array.from(this.#overlays).filter((overlay) => {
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
  overlaysOfType(type) {
    if (overlayTypeIsSingleton(type)) {
      const singleton = this.#singletonOverlays.get(type);
      if (singleton) {
        return [singleton];
      }
      return [];
    }
    const matches = [];
    function overlayIsOfType(overlay) {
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
  allOverlays() {
    return [...this.#overlays];
  }
  /**
   * Removes the provided overlay from the list of overlays and destroys any
   * DOM associated with it.
   */
  remove(overlay) {
    if (overlay.type === "BOTTOM_INFO_BAR" && overlay.infobar instanceof UI.Infobar.Infobar) {
      overlay.infobar.detach();
    }
    const wasRendered = this.#renderedOverlayItems.delete(overlay);
    this.#overlays.delete(overlay);
    this.#entryLabelHighlightStyles.delete(overlay);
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
  updateChartDimensions(chart, dimensions) {
    this.#dimensions.charts[chart] = dimensions;
  }
  /**
   * Update the visible window of the UI.
   * IMPORTANT: this does not trigger a re-draw. You must call the update() method manually.
   */
  updateVisibleWindow(visibleWindow) {
    this.#dimensions.trace.visibleWindow = visibleWindow;
  }
  /**
   * Clears all overlays and all data. Call this when the trace is changing
   * (e.g. the user has imported/recorded a new trace) and we need to start from
   * scratch and remove all overlays relating to the previous trace.
   */
  reset() {
    for (const overlay of this.#overlays) {
      if (overlay.type === "BOTTOM_INFO_BAR" && overlay.infobar instanceof UI.Infobar.Infobar) {
        overlay.infobar.detach();
      }
    }
    this.#pendingUpdate = false;
    this.#overlays.clear();
    this.#renderedOverlayItems.clear();
    this.#entryLabelHighlightStyles.clear();
    this.#labelBroughtForward = null;
    this.#entriesLinkInProgress = null;
    this.#singletonOverlays.clear();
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
  async update() {
    if (!this.#overlaysContainer) {
      this.#pendingUpdate = true;
      return;
    }
    this.#updateOverlays();
  }
  #updateOverlays() {
    this.#isUpdating = true;
    const timeRangeOverlays = [];
    let bottomInfoBarOverlay = null;
    let visiblePixelsOfBanner = null;
    try {
      for (const overlay of [...this.#overlays]) {
        if (!this.#overlays.has(overlay)) {
          continue;
        }
        const item2 = this.#buildOrUpdateOverlayViewItem(overlay);
        if (!this.#overlays.has(overlay)) {
          this.#renderedOverlayItems.delete(overlay);
          continue;
        }
        this.#renderedOverlayItems.set(overlay, item2);
        if (overlay.type === "TIME_RANGE") {
          timeRangeOverlays.push(overlay);
        } else if (overlay.type === "BOTTOM_INFO_BAR") {
          bottomInfoBarOverlay = overlay;
          visiblePixelsOfBanner = this.#calculateVisiblePixelsOfBanner();
        }
      }
      if (timeRangeOverlays.length > 1) {
        this.#positionOverlappingTimeRangeLabels(timeRangeOverlays);
      }
    } finally {
      this.#isUpdating = false;
    }
    this.#render();
    if (bottomInfoBarOverlay) {
      this.#viewOutput.showInfobar?.(bottomInfoBarOverlay.infobar, visiblePixelsOfBanner);
    }
    this.#viewOutput.updateLabelPositioning?.();
    this.dispatchEvent(new OverlaysUpdated());
  }
  /**
   * If any time-range overlays overlap, we try to adjust their horizontal
   * position in order to make sure you can distinguish them and that the labels
   * do not entirely overlap.
   * This is very much minimal best effort, and does not guarantee that all
   * labels will remain readable.
   */
  #positionOverlappingTimeRangeLabels(overlays) {
    const overlaysSorted = overlays.toSorted((o1, o2) => {
      return o1.bounds.min - o2.bounds.min;
    });
    const overlapsByOverlay = /* @__PURE__ */ new Map();
    for (let i = 0; i < overlaysSorted.length; i++) {
      const current = overlaysSorted[i];
      const overlaps = [];
      for (let j = i + 1; j < overlaysSorted.length; j++) {
        const next = overlaysSorted[j];
        const currentAndNextOverlap = Trace.Helpers.Timing.boundsIncludeTimeRange({
          bounds: current.bounds,
          timeRange: next.bounds
        });
        if (currentAndNextOverlap) {
          overlaps.push(next);
        } else {
          break;
        }
      }
      overlapsByOverlay.set(current, overlaps);
    }
    for (const [firstOverlay, overlappingOverlays] of overlapsByOverlay) {
      const firstItem = this.#renderedOverlayItems.get(firstOverlay);
      if (!firstItem || firstItem.type !== "TIME_RANGE") {
        continue;
      }
      let firstIndexForOverlapClass = 1;
      if (firstItem.overlapClasses.some((cls) => cls.startsWith("overlap-"))) {
        firstIndexForOverlapClass = 0;
      }
      overlappingOverlays.forEach((overlay) => {
        const item2 = this.#renderedOverlayItems.get(overlay);
        if (item2 && item2.type === "TIME_RANGE") {
          const cls = `overlap-${firstIndexForOverlapClass++}`;
          if (!item2.overlapClasses.includes(cls)) {
            item2.overlapClasses.push(cls);
          }
        }
      });
    }
  }
  #buildOrUpdateOverlayViewItem(overlay) {
    const annotationsAreHidden = this.#annotationsHiddenSetting.get();
    const existing = this.#renderedOverlayItems.get(overlay);
    const context = jsLogContext(overlay);
    switch (overlay.type) {
      case "ENTRY_SELECTED": {
        const isVisible = this.entryIsVisibleOnChart(overlay.entry);
        const prev = existing?.type === "ENTRY_SELECTED" ? existing : null;
        const position = isVisible ? this.#calculateEntryBorderOutlinePosition(overlay.entry) : prev?.position ?? null;
        return {
          type: "ENTRY_SELECTED",
          overlay,
          jslogContext: context,
          isVisible,
          position,
          chartName: chartForEntry(overlay.entry)
        };
      }
      case "ENTRY_OUTLINE": {
        const isVisible = this.entryIsVisibleOnChart(overlay.entry);
        const prev = existing?.type === "ENTRY_OUTLINE" ? existing : null;
        const position = isVisible ? this.#calculateEntryBorderOutlinePosition(overlay.entry) : prev?.position ?? null;
        return {
          type: "ENTRY_OUTLINE",
          overlay,
          jslogContext: context,
          isVisible,
          outlineReason: overlay.outlineReason,
          position,
          chartName: chartForEntry(overlay.entry)
        };
      }
      case "TIME_RANGE": {
        const prev = existing?.type === "TIME_RANGE" ? existing : null;
        const isVisible = overlay.label.length > 0 ? !annotationsAreHidden : true;
        const { left, width } = this.#calculateTimeRangePosition(overlay, prev);
        return {
          type: "TIME_RANGE",
          overlay,
          jslogContext: context,
          isVisible,
          label: overlay.label,
          duration: overlay.showDuration ? overlay.bounds.range : null,
          canvasRect: this.#charts.mainChart.canvasBoundingClientRect(),
          left,
          width,
          overlapClasses: []
        };
      }
      case "ENTRY_LABEL": {
        const prev = existing?.type === "ENTRY_LABEL" ? existing : null;
        const entryVisible = this.entryIsVisibleOnChart(overlay.entry);
        const isVisible = entryVisible && !annotationsAreHidden;
        let callTree = this.#callTreesByOverlay.get(overlay);
        if (callTree === void 0) {
          const parsedTrace = this.#queries.parsedTrace();
          callTree = parsedTrace ? AIAssistance.AICallTree.AICallTree.fromEvent(overlay.entry, parsedTrace) : null;
          this.#callTreesByOverlay.set(overlay, callTree);
        }
        let top = prev?.top ?? null;
        let left = prev?.left ?? null;
        let width = prev?.width ?? null;
        let entryHighlight = prev?.entryHighlight ?? null;
        if (entryVisible) {
          const positioned = this.#calculateEntryLabelPosition(overlay);
          if (positioned) {
            top = positioned.top;
            left = positioned.left;
            width = positioned.width;
            entryHighlight = positioned.entryHighlight;
          }
        }
        const highlightStyle = this.#entryLabelHighlightStyles.get(overlay);
        return {
          type: "ENTRY_LABEL",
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
          bringForward: this.#labelBroughtForward === overlay
        };
      }
      case "ENTRIES_LINK": {
        return this.#buildOrUpdateEntriesLinkViewItem(
          overlay,
          existing?.type === "ENTRIES_LINK" ? existing : null,
          annotationsAreHidden,
          context
        );
      }
      case "TIMESPAN_BREAKDOWN": {
        return this.#buildOrUpdateTimespanBreakdownViewItem(
          overlay,
          existing?.type === "TIMESPAN_BREAKDOWN" ? existing : null,
          context
        );
      }
      case "TIMESTAMP_MARKER": {
        const prev = existing?.type === "TIMESTAMP_MARKER" ? existing : null;
        const { visibleWindow } = this.#dimensions.trace;
        const isVisible = Boolean(visibleWindow && Trace.Helpers.Timing.timestampIsInBounds(visibleWindow, overlay.timestamp));
        const left = isVisible ? this.#calculateTimingOverlayLeft(overlay) : prev?.left ?? null;
        return {
          type: "TIMESTAMP_MARKER",
          overlay,
          jslogContext: context,
          isVisible,
          left
        };
      }
      case "CANDY_STRIPED_TIME_RANGE": {
        return this.#buildOrUpdateCandyStripedTimeRangeViewItem(
          overlay,
          existing?.type === "CANDY_STRIPED_TIME_RANGE" ? existing : null,
          context
        );
      }
      case "TIMINGS_MARKER": {
        const prev = existing?.type === "TIMINGS_MARKER" ? existing : null;
        const { visibleWindow } = this.#dimensions.trace;
        const isVisible = Boolean(visibleWindow && this.#entryIsHorizontallyVisibleOnChart(overlay.entries[0]));
        const left = isVisible ? this.#calculateTimingOverlayLeft(overlay) : prev?.left ?? null;
        const { color } = Trace.Styles.markerDetailsForEvent(overlay.entries[0]);
        const markers = overlay.entries.map((entry) => {
          const details = Trace.Styles.markerDetailsForEvent(entry);
          let popoverName = details.title;
          if (Trace.Types.Events.isSoftNavigationStart(entry)) {
            popoverName = "Soft Nav";
          } else if (Trace.Types.Events.isSoftFirstContentfulPaint(entry)) {
            popoverName = "Soft FCP";
          } else if (Trace.Types.Events.isSoftLargestContentfulPaintCandidate(entry)) {
            popoverName = "Soft LCP";
          }
          return {
            entry,
            title: details.title,
            color: details.color,
            popoverName,
            fieldResult: overlay.entryToFieldResult.get(entry)
          };
        });
        return {
          type: "TIMINGS_MARKER",
          overlay,
          jslogContext: context,
          isVisible,
          left,
          markerColor: color,
          adjustedTimestamp: overlay.adjustedTimestamp,
          markers
        };
      }
      case "BOTTOM_INFO_BAR": {
        const prev = existing?.type === "BOTTOM_INFO_BAR" ? existing : null;
        const visiblePixels = this.#calculateVisiblePixelsOfBanner();
        const isVisible = visiblePixels !== null && visiblePixels > 0;
        const right = isVisible ? this.#charts.mainChart.verticalScrollBarVisible() ? "11px" : "0" : prev?.right ?? null;
        return {
          type: "BOTTOM_INFO_BAR",
          overlay,
          jslogContext: context,
          isVisible,
          right
        };
      }
      case "COMMENT_PIN": {
        const isVisible = this.entryIsVisibleOnChart(overlay.entry);
        const prev = existing?.type === "COMMENT_PIN" ? existing : null;
        const position = isVisible ? this.#calculateEntryBorderOutlinePosition(overlay.entry) : prev?.position ?? null;
        return {
          type: "COMMENT_PIN",
          overlay,
          jslogContext: context,
          isVisible,
          position,
          chartName: chartForEntry(overlay.entry)
        };
      }
      default:
        Platform.TypeScriptUtilities.assertNever(overlay, `Unknown overlay: ${JSON.stringify(overlay)}`);
    }
  }
  #calculateVisiblePixelsOfBanner() {
    const mainChart = this.#dimensions.charts.main;
    if (!mainChart) {
      return null;
    }
    const totalHeight = this.#charts.mainChart.totalContentHeight();
    const pixelsHiddenBelowViewport = totalHeight - (mainChart.scrollOffsetPixels + mainChart.heightPixels);
    return DEFAULT_BANNER_HEIGHT_PX - pixelsHiddenBelowViewport;
  }
  #calculateTimingOverlayLeft(overlay) {
    switch (overlay.type) {
      case "TIMINGS_MARKER": {
        const timings = Trace.Helpers.Timing.eventTimingsMicroSeconds(overlay.entries[0]);
        return this.#xPixelForMicroSeconds("main", timings.startTime);
      }
      case "TIMESTAMP_MARKER": {
        return this.#xPixelForMicroSeconds("main", overlay.timestamp);
      }
      default:
        Platform.assertNever(overlay, `Unknown timing overlay: ${JSON.stringify(overlay)}`);
    }
  }
  #buildOrUpdateTimespanBreakdownViewItem(overlay, prev, jslogContext) {
    let positionedByEvent = prev?.positionedByEvent ?? false;
    let left = prev?.left ?? null;
    let width = prev?.width ?? null;
    let widths = prev?.widths ?? null;
    let maxHeight = prev?.maxHeight ?? null;
    let top = prev?.top ?? null;
    if (overlay.sections.length > 0) {
      const isPositionedByEvent = overlay.entry && (overlay.renderLocation === "BELOW_EVENT" || overlay.renderLocation === "ABOVE_EVENT");
      positionedByEvent = Boolean(isPositionedByEvent);
      const leftEdgePixel = this.#xPixelForMicroSeconds("main", overlay.sections[0].bounds.min);
      const rightEdgePixel = this.#xPixelForMicroSeconds("main", overlay.sections[overlay.sections.length - 1].bounds.max);
      if (leftEdgePixel !== null && rightEdgePixel !== null) {
        const rangeWidth = rightEdgePixel - leftEdgePixel;
        left = leftEdgePixel;
        width = rangeWidth;
        const sectionWidths = [];
        let allValid = true;
        for (const section of overlay.sections) {
          const leftPixel = this.#xPixelForMicroSeconds("main", section.bounds.min);
          const rightPixel = this.#xPixelForMicroSeconds("main", section.bounds.max);
          if (leftPixel === null || rightPixel === null) {
            allValid = false;
            break;
          }
          sectionWidths.push({ left: leftPixel, width: rightPixel - leftPixel });
        }
        if (allValid) {
          widths = sectionWidths;
          if (overlay.entry && (overlay.renderLocation === "BELOW_EVENT" || overlay.renderLocation === "ABOVE_EVENT")) {
            const MAX_BOX_HEIGHT = 50;
            maxHeight = MAX_BOX_HEIGHT;
            const y = this.yPixelForEventOnChart(overlay.entry);
            const eventHeight = y !== null ? this.pixelHeightForEventOnChart(overlay.entry) : null;
            if (y !== null && eventHeight !== null) {
              if (overlay.renderLocation === "BELOW_EVENT") {
                top = y + eventHeight;
              } else {
                const PADDING = 7;
                const bottom = y - PADDING;
                const minSpace = Math.max(bottom, 0);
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
    if (overlay.entry) {
      const { visibleWindow } = this.#dimensions.trace;
      isVisible = Boolean(
        visibleWindow && this.#entryIsVerticallyVisibleOnChart(overlay.entry) && overlay.sections.length > 0 && Trace.Helpers.Timing.boundsIncludeTimeRange({
          bounds: visibleWindow,
          timeRange: overlay.sections[0].bounds
        })
      );
    }
    return {
      type: "TIMESPAN_BREAKDOWN",
      overlay,
      jslogContext,
      isVisible,
      positionedByEvent,
      isBelowEntry: overlay.renderLocation === "BELOW_EVENT",
      canvasRect: this.#charts.mainChart.canvasBoundingClientRect(),
      sections: overlay.sections,
      left,
      width,
      widths,
      maxHeight,
      top
    };
  }
  /**
   * Positions the arrow between two entries. Takes in the entriesToConnect
   * because if one of the original entries is hidden in a collapsed main thread
   * icicle, we use its parent to connect to.
   */
  #buildOrUpdateEntriesLinkViewItem(overlay, prev, annotationsAreHidden, jslogContext, providedEntriesToConnect) {
    const entriesToConnect = providedEntriesToConnect !== void 0 ? providedEntriesToConnect : this.#calculateFromAndToForEntriesLink(overlay);
    const hasValidEntries = entriesToConnect !== null;
    let hasValidFromPosition = true;
    let isVisible = hasValidEntries && !annotationsAreHidden;
    let fromEntryCoordinateAndDimensions = prev?.fromEntryCoordinateAndDimensions ?? { x: 0, y: 0, length: 0, height: 0 };
    let toEntryCoordinateAndDimensions = prev?.toEntryCoordinateAndDimensions ?? { x: 0, y: 0 };
    let hideArrow = prev?.hideArrow ?? false;
    let fromEntryIsSource = prev?.fromEntryIsSource ?? true;
    let toEntryIsSource = prev?.toEntryIsSource ?? true;
    let entriesVisibility = prev?.entriesVisibility ?? { fromEntryVisibility: true, toEntryVisibility: true };
    if ((!prev || !prev.hasValidEntries) && entriesToConnect !== null) {
      const entryEndX = this.xPixelForEventEndOnChart(entriesToConnect.entryFrom) ?? 0;
      const entryStartX = this.xPixelForEventStartOnChart(entriesToConnect.entryFrom) ?? 0;
      const entryStartY = this.yPixelForEventOnChart(entriesToConnect.entryFrom) ?? 0;
      const entryWidth = entryEndX - entryStartX;
      const entryHeight = this.pixelHeightForEventOnChart(entriesToConnect.entryFrom) ?? 0;
      fromEntryCoordinateAndDimensions = { x: entryStartX, y: entryStartY, length: entryWidth, height: entryHeight };
      toEntryCoordinateAndDimensions = { x: entryEndX, y: entryStartY };
    }
    if (isVisible && entriesToConnect && hasValidEntries) {
      const fromEntryInCollapsedTrack = this.#entryIsInCollapsedTrack(entriesToConnect.entryFrom);
      const toEntryInCollapsedTrack = entriesToConnect.entryTo && this.#entryIsInCollapsedTrack(entriesToConnect.entryTo);
      const bothEntriesInCollapsedTrack = Boolean(fromEntryInCollapsedTrack && toEntryInCollapsedTrack);
      if (bothEntriesInCollapsedTrack) {
        isVisible = false;
      } else {
        hideArrow = Boolean(fromEntryInCollapsedTrack || toEntryInCollapsedTrack);
        const { entryFrom, entryTo, entryFromIsSource: fromIsSource, entryToIsSource: toIsSource } = entriesToConnect;
        const entryFromVisibility = this.entryIsVisibleOnChart(entryFrom) && !fromEntryInCollapsedTrack;
        const entryToVisibility = entryTo ? this.entryIsVisibleOnChart(entryTo) && !toEntryInCollapsedTrack : false;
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
              cutOffRight: fromEntryParams.cutOffRight
            };
          } else {
            hasValidFromPosition = false;
          }
        }
        if (hasValidFromPosition) {
          if (!entryFromVisibility && overlay.state === Trace.Types.File.EntriesLinkState.CREATION_NOT_STARTED) {
            this.dispatchEvent(new AnnotationOverlayActionEvent(overlay, "Remove"));
          }
          if (entryTo) {
            const toEntryX = this.xPixelForEventStartOnChart(entryTo) ?? 0;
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
                cutOffRight: toEntryParams.cutOffRight
              };
            } else {
              toEntryCoordinateAndDimensions = {
                x: toEntryX,
                y: toEntryY
              };
            }
          } else {
            this.#entriesLinkInProgress = overlay;
          }
          fromEntryIsSource = fromIsSource;
          toEntryIsSource = toIsSource;
          entriesVisibility = {
            fromEntryVisibility: entryFromVisibility,
            toEntryVisibility: entryToVisibility
          };
        }
      }
    }
    return {
      type: "ENTRIES_LINK",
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
      entriesVisibility
    };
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
  #yCoordinateForNotVisibleEntry(entry) {
    const chartName = chartForEntry(entry);
    const y = this.yPixelForEventOnChart(entry);
    if (y === null) {
      return 0;
    }
    if (chartName === "main") {
      if (!this.#dimensions.charts.main?.heightPixels) {
        return 0;
      }
      const yWithoutNetwork = y - this.networkChartOffsetHeight();
      if (yWithoutNetwork < 0) {
        return this.networkChartOffsetHeight();
      }
    }
    if (chartName === "network") {
      if (!this.#dimensions.charts.network) {
        return 0;
      }
      if (y > this.#dimensions.charts.network.heightPixels) {
        return this.#dimensions.charts.network.heightPixels;
      }
    }
    return y;
  }
  #calculateTimeRangePosition(overlay, prev) {
    const leftEdgePixel = this.#xPixelForMicroSeconds("main", overlay.bounds.min);
    const rightEdgePixel = this.#xPixelForMicroSeconds("main", overlay.bounds.max);
    if (leftEdgePixel === null || rightEdgePixel === null) {
      return { left: prev?.left ?? null, width: prev?.width ?? null };
    }
    const rangeWidth = rightEdgePixel - leftEdgePixel;
    return { left: leftEdgePixel, width: rangeWidth };
  }
  #calculateEntryLabelPosition(overlay) {
    const position = this.#calculateEntryBorderOutlinePosition(overlay.entry);
    if (!position) {
      return null;
    }
    const { entryHeight, entryWidth, cutOffHeight, x, y } = position;
    if (!entryHeight || !entryWidth) {
      return null;
    }
    const inputFieldHeight = this.#viewOutput.entryLabelInputFieldHeight?.(overlay) ?? 25;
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
        cutOffRight: position.cutOffRight
      }
    };
  }
  #buildOrUpdateCandyStripedTimeRangeViewItem(overlay, prev, jslogContext) {
    const { visibleWindow } = this.#dimensions.trace;
    const isVisible = Boolean(visibleWindow && this.#entryIsVerticallyVisibleOnChart(overlay.entry) && Trace.Helpers.Timing.boundsIncludeTimeRange({
      bounds: visibleWindow,
      timeRange: overlay.bounds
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
          if (chartName === "main") {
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
      type: "CANDY_STRIPED_TIME_RANGE",
      overlay,
      jslogContext,
      isVisible,
      left,
      top,
      width,
      height,
      cutOffTop,
      cutOffBottom
    };
  }
  /**
   * Calculates the position of the border around an entry. Multiple overlays either fully consist
   * of a border around an entry or have an entry border as a part of the overlay.
   * The Trace.Types.Overlays.EntryLabel overlay passes the position to the `EntryLabelOverlay`
   * widget, which draws the border.
   * @param entry the entry that the border is drawn around.
   */
  #calculateEntryBorderOutlinePosition(entry) {
    const chartName = chartForEntry(entry);
    let x = this.xPixelForEventStartOnChart(entry);
    let y = this.yPixelForEventOnChart(entry);
    const chartWidth = chartName === "main" ? this.#dimensions.charts.main?.widthPixels : this.#dimensions.charts.network?.widthPixels;
    if (x === null || y === null || !chartWidth) {
      return null;
    }
    const { endTime } = timingsForOverlayEntry(entry);
    const endX = this.#xPixelForMicroSeconds(chartName, endTime);
    if (endX === null) {
      return null;
    }
    const totalHeight = this.pixelHeightForEventOnChart(entry) ?? 0;
    let height = totalHeight;
    if (height === null) {
      return null;
    }
    let widthPixels = endX - x;
    const provider = chartName === "main" ? this.#charts.mainProvider : this.#charts.networkProvider;
    const chart = chartName === "main" ? this.#charts.mainChart : this.#charts.networkChart;
    const index = provider.indexForEvent?.(entry);
    const customPos = chart.getCustomDrawnPositionForEntryIndex(index ?? -1);
    if (customPos) {
      x = customPos.x;
      widthPixels = customPos.width;
    }
    const cutOffRight = x + widthPixels > chartWidth ? x + widthPixels - chartWidth : null;
    const cutOffLeft = x < 0 ? Math.abs(x) : null;
    if (cutOffRight) {
      widthPixels = widthPixels - cutOffRight;
    }
    if (cutOffLeft) {
      x = 0;
      widthPixels = widthPixels - cutOffLeft;
    }
    const finalWidth = Math.max(2, widthPixels);
    let cutOffTop = false;
    let cutOffBottom = false;
    if (chartName === "main") {
      const chartTopPadding = this.networkChartOffsetHeight();
      cutOffTop = y < chartTopPadding;
      height = cutOffTop ? Math.abs(y + height - chartTopPadding) : height;
      if (cutOffTop) {
        y = y + totalHeight - height;
      }
    } else {
      const networkHeight = this.#dimensions.charts.network?.heightPixels ?? 0;
      const lastVisibleY = y + totalHeight;
      cutOffBottom = lastVisibleY > networkHeight;
      if (cutOffBottom) {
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
      y
    };
  }
  /**
   * We draw an arrow between connected entries but this can get complicated
   * depending on if the entries are visible or not. For example, the user might
   * draw a connection to an entry in the main thread but then collapse the
   * parent of that entry. In this case the entry we want to draw to is the
   * first visible parent of that entry rather than the (invisible) entry.
   */
  #calculateFromAndToForEntriesLink(overlay) {
    if (!overlay.entryTo) {
      return {
        entryFrom: overlay.entryFrom,
        entryTo: overlay.entryTo,
        entryFromIsSource: true,
        entryToIsSource: true
      };
    }
    let entryFrom = overlay.entryFrom;
    let entryTo = overlay.entryTo ?? null;
    if (this.#queries.isEntryCollapsedByUser(overlay.entryFrom)) {
      entryFrom = this.#queries.firstVisibleParentForEntry(overlay.entryFrom);
    }
    if (overlay.entryTo && this.#queries.isEntryCollapsedByUser(overlay.entryTo)) {
      entryTo = this.#queries.firstVisibleParentForEntry(overlay.entryTo);
    }
    if (entryFrom === null || entryTo === null) {
      return null;
    }
    return {
      entryFrom,
      entryFromIsSource: entryFrom === overlay.entryFrom,
      entryTo,
      entryToIsSource: entryTo === overlay.entryTo
    };
  }
  // Dimms all label annotations except the one that is hovered over in the timeline or sidebar.
  // The highlighter annotation is brought forward.
  highlightOverlay(overlay) {
    const allLabelOverlays = this.overlaysOfType("ENTRY_LABEL");
    for (const otherOverlay of allLabelOverlays) {
      if (!this.#viewOutput.isEntryLabelEditable?.(otherOverlay)) {
        const style = otherOverlay === overlay ? { opacity: "1", zIndex: "3" } : { opacity: "0.5", zIndex: "2" };
        this.#entryLabelHighlightStyles.set(otherOverlay, style);
        const item2 = this.#renderedOverlayItems.get(otherOverlay);
        if (item2 && item2.type === "ENTRY_LABEL") {
          item2.opacity = style.opacity;
          item2.zIndex = style.zIndex;
        }
      }
    }
    if (this.#hasRendered) {
      this.#render();
    }
  }
  undimAllEntryLabels() {
    this.#entryLabelHighlightStyles.clear();
    const allLabelOverlays = this.overlaysOfType("ENTRY_LABEL");
    for (const otherOverlay of allLabelOverlays) {
      const item2 = this.#renderedOverlayItems.get(otherOverlay);
      if (item2 && item2.type === "ENTRY_LABEL") {
        item2.opacity = null;
        item2.zIndex = null;
      }
    }
    if (this.#hasRendered) {
      this.#render();
    }
  }
  #clickEvent(event) {
    this.dispatchEvent(new EventReferenceClick(event));
  }
  #mouseMoveOverlay(adjustedTimestamp, name, fieldResult, mouseOffsetX, mouseOffsetY) {
    const popoverContents = renderOverlayPopover(adjustedTimestamp, name, fieldResult);
    this.#lastMouseOffsetX = mouseOffsetX;
    this.#lastMouseOffsetY = mouseOffsetY;
    this.#charts.mainChart.updateMouseOffset(this.#lastMouseOffsetX, this.#lastMouseOffsetY);
    this.#charts.mainChart.updatePopoverContents(popoverContents);
  }
  #mouseOutOverlay() {
    this.#lastMouseOffsetX = -1;
    this.#lastMouseOffsetY = -1;
    this.#charts.mainChart.updateMouseOffset(this.#lastMouseOffsetX, this.#lastMouseOffsetY);
    this.#charts.mainChart.hideHighlight();
  }
  /**
   * @returns true if the entry is visible on chart, which means that both
   * horizontally and vertically it is at least partially in view.
   */
  entryIsVisibleOnChart(entry) {
    const verticallyVisible = this.#entryIsVerticallyVisibleOnChart(entry);
    const horiziontallyVisible = this.#entryIsHorizontallyVisibleOnChart(entry);
    return verticallyVisible && horiziontallyVisible;
  }
  /**
   * Calculates if an entry is visible horizontally. This is easy because we
   * don't have to consider any pixels and can instead check that its start and
   * end times intersect with the visible window.
   */
  #entryIsHorizontallyVisibleOnChart(entry) {
    if (this.#dimensions.trace.visibleWindow === null) {
      return false;
    }
    const { startTime, endTime } = timingsForOverlayEntry(entry);
    const entryTimeRange = Trace.Helpers.Timing.traceWindowFromMicroSeconds(startTime, endTime);
    return Trace.Helpers.Timing.boundsIncludeTimeRange({
      bounds: this.#dimensions.trace.visibleWindow,
      timeRange: entryTimeRange
    });
  }
  #entryIsInCollapsedTrack(entry) {
    const chartName = chartForEntry(entry);
    const provider = chartName === "main" ? this.#charts.mainProvider : this.#charts.networkProvider;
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
  #entryIsVerticallyVisibleOnChart(entry) {
    const chartName = chartForEntry(entry);
    const y = this.yPixelForEventOnChart(entry);
    if (y === null) {
      return false;
    }
    const eventHeight = this.pixelHeightForEventOnChart(entry);
    if (!eventHeight) {
      return false;
    }
    if (chartName === "main") {
      if (!this.#dimensions.charts.main?.heightPixels) {
        return false;
      }
      const yWithoutNetwork = y - this.networkChartOffsetHeight();
      if (yWithoutNetwork + eventHeight < 0) {
        return false;
      }
      if (yWithoutNetwork > this.#dimensions.charts.main.heightPixels) {
        return false;
      }
    }
    if (chartName === "network") {
      if (!this.#dimensions.charts.network) {
        return false;
      }
      if (y <= -14) {
        return false;
      }
      if (y > this.#dimensions.charts.network.heightPixels) {
        return false;
      }
    }
    return true;
  }
  /**
   * Calculate the X pixel position for an event start on the timeline.
   * @param chartName the chart that the event is on. It is expected that both
   * charts have the same width so this doesn't make a difference - but it might
   * in the future if the UI changes, hence asking for it.
   * @param event the trace event you want to get the pixel position of
   */
  xPixelForEventStartOnChart(event) {
    const chartName = chartForEntry(event);
    const { startTime } = timingsForOverlayEntry(event);
    return this.#xPixelForMicroSeconds(chartName, startTime);
  }
  /**
   * Calculate the X pixel position for an event end on the timeline.
   * @param chartName the chart that the event is on. It is expected that both
   * charts have the same width so this doesn't make a difference - but it might
   * in the future if the UI changes, hence asking for it.
   * @param event the trace event you want to get the pixel position of
   */
  xPixelForEventEndOnChart(event) {
    const chartName = chartForEntry(event);
    const { endTime } = timingsForOverlayEntry(event);
    return this.#xPixelForMicroSeconds(chartName, endTime);
  }
  /**
   * Calculate the xPixel for a given timestamp. To do this we calculate how
   * far in microseconds from the left of the visible window an event is, and
   * divide that by the total time span. This gives us a fraction representing
   * how far along the timeline the event is. We can then multiply that by the
   * width of the canvas to get its pixel position.
   */
  #xPixelForMicroSeconds(chart, timestamp) {
    if (this.#dimensions.trace.visibleWindow === null) {
      console.error("Cannot calculate xPixel without visible trace window.");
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
      timeFromLeft / totalTimeSpan * canvasWidthPixels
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
  yPixelForEventOnChart(event) {
    const chartName = chartForEntry(event);
    const chart = chartName === "main" ? this.#charts.mainChart : this.#charts.networkChart;
    const provider = chartName === "main" ? this.#charts.mainProvider : this.#charts.networkProvider;
    const indexForEntry = provider.indexForEvent?.(event);
    if (typeof indexForEntry !== "number") {
      return null;
    }
    const timelineData = provider.timelineData();
    if (timelineData === null) {
      return null;
    }
    const level = timelineData.entryLevels.at(indexForEntry);
    if (typeof level === "undefined") {
      return null;
    }
    if (!chart.levelIsVisible(level)) {
      return null;
    }
    const pixelOffsetForLevel = chart.levelToOffset(level);
    let pixelAdjustedForScroll = pixelOffsetForLevel - (this.#dimensions.charts[chartName]?.scrollOffsetPixels ?? 0);
    if (chartName === "main") {
      pixelAdjustedForScroll += this.networkChartOffsetHeight();
    }
    return pixelAdjustedForScroll;
  }
  /**
   * Calculate the height of the event on the timeline.
   */
  pixelHeightForEventOnChart(event) {
    const chartName = chartForEntry(event);
    const chart = chartName === "main" ? this.#charts.mainChart : this.#charts.networkChart;
    const provider = chartName === "main" ? this.#charts.mainProvider : this.#charts.networkProvider;
    const indexForEntry = provider.indexForEvent?.(event);
    if (typeof indexForEntry !== "number") {
      return null;
    }
    const timelineData = provider.timelineData();
    if (timelineData === null) {
      return null;
    }
    const level = timelineData.entryLevels.at(indexForEntry);
    if (typeof level === "undefined") {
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
  networkChartOffsetHeight() {
    if (this.#dimensions.charts.network === null) {
      return 0;
    }
    if (this.#dimensions.charts.network.heightPixels === 0) {
      return 0;
    }
    if (this.#dimensions.charts.network.allGroupsCollapsed) {
      return this.#dimensions.charts.network.heightPixels;
    }
    return this.#dimensions.charts.network.heightPixels + NETWORK_RESIZE_ELEM_HEIGHT_PX;
  }
};
function timingsForOverlayEntry(entry) {
  if (Trace.Types.Events.isLegacyTimelineFrame(entry)) {
    return {
      startTime: entry.startTime,
      endTime: entry.endTime,
      duration: entry.duration
    };
  }
  return Trace.Helpers.Timing.eventTimingsMicroSeconds(entry);
}
function jsLogContext(overlay) {
  switch (overlay.type) {
    case "ENTRY_SELECTED": {
      return null;
    }
    case "ENTRY_OUTLINE": {
      return `timeline.overlays.entry-outline-${Platform.StringUtilities.toKebabCase(overlay.outlineReason)}`;
    }
    case "ENTRY_LABEL": {
      return "timeline.overlays.entry-label";
    }
    case "ENTRIES_LINK": {
      if (overlay.state !== Trace.Types.File.EntriesLinkState.CONNECTED) {
        return null;
      }
      return "timeline.overlays.entries-link";
    }
    case "TIME_RANGE": {
      return "timeline.overlays.time-range";
    }
    case "TIMESPAN_BREAKDOWN": {
      return "timeline.overlays.timespan-breakdown";
    }
    case "TIMESTAMP_MARKER": {
      return "timeline.overlays.cursor-timestamp-marker";
    }
    case "CANDY_STRIPED_TIME_RANGE": {
      return "timeline.overlays.candy-striped-time-range";
    }
    case "TIMINGS_MARKER": {
      return "timeline.overlays.timings-marker";
    }
    case "BOTTOM_INFO_BAR":
      return "timeline.overlays.info-bar";
    case "COMMENT_PIN": {
      return "timeline.overlays.comment-pin";
    }
    default:
      Platform.assertNever(overlay, "Unknown overlay type");
  }
}
export {
  OverlaysImpl_exports as Overlays
};
//# sourceMappingURL=overlays.js.map

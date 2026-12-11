var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// ../../front_end/panels/timeline/AnimationsTrackAppender.ts
var AnimationsTrackAppender_exports = {};
__export(AnimationsTrackAppender_exports, {
  AnimationsTrackAppender: () => AnimationsTrackAppender
});
import * as i18n56 from "../../core/i18n/i18n.js";
import * as Trace38 from "../../models/trace/trace.js";
import * as PerfUI18 from "../../ui/legacy/components/perf_ui/perf_ui.js";
import * as ThemeSupport27 from "../../ui/legacy/theme_support/theme_support.js";

// ../../front_end/panels/timeline/AppenderUtils.ts
var AppenderUtils_exports = {};
__export(AppenderUtils_exports, {
  WHISKER_STROKE_COLOR: () => WHISKER_STROKE_COLOR,
  addDecorationToEvent: () => addDecorationToEvent,
  buildGroupStyle: () => buildGroupStyle,
  buildTrackHeader: () => buildTrackHeader,
  drawWhiskers: () => drawWhiskers,
  getDurationString: () => getDurationString,
  getEventLevel: () => getEventLevel
});
import * as i18n from "../../core/i18n/i18n.js";
import * as Trace from "../../models/trace/trace.js";
import * as PerfUI from "../../ui/legacy/components/perf_ui/perf_ui.js";
import * as ThemeSupport from "../../ui/legacy/theme_support/theme_support.js";
var UIStrings = {
  /**
   * @description Text in the Performance panel to show how long was spent in a particular part of the code.
   * The first placeholder is the total time taken for this node and all children, the second is the self time
   * (time taken in this node, without children included).
   * @example {10ms} PH1
   * @example {10ms} PH2
   */
  sSelfS: "{PH1} (self {PH2})"
};
var str_ = i18n.i18n.registerUIStrings("panels/timeline/AppenderUtils.ts", UIStrings);
var i18nString = i18n.i18n.getLocalizedString.bind(void 0, str_);
function buildGroupStyle(extra) {
  const defaultGroupStyle = {
    padding: 4,
    height: 17,
    collapsible: PerfUI.FlameChart.GroupCollapsibleState.ALWAYS,
    color: ThemeSupport.ThemeSupport.instance().getComputedValue("--sys-color-on-surface"),
    backgroundColor: ThemeSupport.ThemeSupport.instance().getComputedValue("--sys-color-cdt-base-container"),
    nestingLevel: 0,
    shareHeaderLine: true
  };
  return Object.assign(defaultGroupStyle, extra);
}
function buildTrackHeader(jslogContext, startLevel, name, style, selectable, expanded, showStackContextMenu, fullTrackName, url) {
  const group = {
    startLevel,
    name,
    style,
    selectable,
    expanded,
    showStackContextMenu
  };
  if (jslogContext !== null) {
    group.jslogContext = jslogContext;
  }
  if (fullTrackName !== void 0) {
    group.fullTrackName = fullTrackName;
  }
  if (url !== void 0) {
    group.url = url;
  }
  return group;
}
function getDurationString(totalTime, selfTime) {
  if (!totalTime) {
    return "";
  }
  const totalMs = Trace.Helpers.Timing.microToMilli(totalTime);
  if (selfTime === void 0) {
    return i18n.TimeUtilities.millisToString(totalMs, true);
  }
  const selfMs = Trace.Helpers.Timing.microToMilli(selfTime);
  const minSelfTimeSignificance = Trace.Types.Timing.Milli(1e-6);
  const formattedTime = Math.abs(totalMs - selfMs) > minSelfTimeSignificance && selfMs > minSelfTimeSignificance ? i18nString(UIStrings.sSelfS, {
    PH1: i18n.TimeUtilities.millisToString(totalMs, true),
    PH2: i18n.TimeUtilities.millisToString(selfMs, true)
  }) : i18n.TimeUtilities.millisToString(totalMs, true);
  return formattedTime;
}
function getEventLevel(event, lastTimestampByLevel) {
  let level = 0;
  const startTime = event.ts;
  const endTime = event.ts + (event.dur || 0);
  while (level < lastTimestampByLevel.length && startTime < lastTimestampByLevel[level]) {
    ++level;
  }
  lastTimestampByLevel[level] = endTime;
  return level;
}
function addDecorationToEvent(timelineData, eventIndex, decoration) {
  const decorationsForEvent = timelineData.entryDecorations[eventIndex] || [];
  decorationsForEvent.push(decoration);
  timelineData.entryDecorations[eventIndex] = decorationsForEvent;
}
var WHISKER_STROKE_COLOR = "#ccc";
function drawWhiskers(context, whiskerStartX, boxStartX, boxEndX, whiskerEndX, y, height, strokeColor) {
  const tickHeightPx = 6;
  const lineY = Math.floor(y + height / 2) + 0.5;
  const leftTick = whiskerStartX + 0.5;
  const rightTick = whiskerEndX - 0.5;
  context.beginPath();
  context.lineWidth = 1;
  context.strokeStyle = strokeColor;
  context.moveTo(leftTick, lineY - tickHeightPx / 2);
  context.lineTo(leftTick, lineY + tickHeightPx / 2);
  context.moveTo(leftTick, lineY);
  context.lineTo(boxStartX, lineY);
  context.moveTo(rightTick, lineY - tickHeightPx / 2);
  context.lineTo(rightTick, lineY + tickHeightPx / 2);
  context.moveTo(rightTick, lineY);
  context.lineTo(boxEndX, lineY);
  context.stroke();
}

// ../../front_end/panels/timeline/CompatibilityTracksAppender.ts
var CompatibilityTracksAppender_exports = {};
__export(CompatibilityTracksAppender_exports, {
  CompatibilityTracksAppender: () => CompatibilityTracksAppender,
  TrackNames: () => TrackNames,
  VisualLoggingTrackName: () => VisualLoggingTrackName,
  entryIsVisibleInTimeline: () => entryIsVisibleInTimeline,
  renderPopoverUrl: () => renderPopoverUrl
});
import * as Common18 from "../../core/common/common.js";
import * as Host3 from "../../core/host/host.js";
import * as Platform17 from "../../core/platform/platform.js";
import * as Trace37 from "../../models/trace/trace.js";
import * as SourceMapsResolver9 from "../../models/trace_source_maps_resolver/trace_source_maps_resolver.js";
import * as Workspace8 from "../../models/workspace/workspace.js";
import * as ThemeSupport25 from "../../ui/legacy/theme_support/theme_support.js";
import { html as html17, render as render14 } from "../../ui/lit/lit.js";
import * as SettingsUI5 from "../../ui/settings/settings.js";
import * as TimelineComponents7 from "./components/components.js";

// ../../front_end/panels/timeline/ExtensionTrackAppender.ts
var ExtensionTrackAppender_exports = {};
__export(ExtensionTrackAppender_exports, {
  ExtensionTrackAppender: () => ExtensionTrackAppender
});
import * as i18n3 from "../../core/i18n/i18n.js";
import * as Trace2 from "../../models/trace/trace.js";
import * as PerfUI2 from "../../ui/legacy/components/perf_ui/perf_ui.js";
import * as ThemeSupport3 from "../../ui/legacy/theme_support/theme_support.js";
import * as Extensions from "./extensions/extensions.js";
var UIStrings2 = {
  /**
   * @description Subtitle shown next to the track name for an extension track in the timeline flame chart.
   */
  customTrackSubtitle: "\u2014 Custom"
};
var str_2 = i18n3.i18n.registerUIStrings("panels/timeline/ExtensionTrackAppender.ts", UIStrings2);
var i18nString2 = i18n3.i18n.getLocalizedString.bind(void 0, str_2);
var ExtensionTrackAppender = class {
  appenderName = "Extension";
  #extensionTopLevelTrack;
  #compatibilityBuilder;
  constructor(compatibilityBuilder, extensionTracks) {
    this.#extensionTopLevelTrack = extensionTracks;
    this.#compatibilityBuilder = compatibilityBuilder;
  }
  appendTrackAtLevel(trackStartLevel, expanded) {
    const totalEntryCount = Object.values(this.#extensionTopLevelTrack.entriesByTrack).reduce((prev, current) => current.length + prev, 0);
    if (totalEntryCount === 0) {
      return trackStartLevel;
    }
    const compact = !this.#extensionTopLevelTrack.isTrackGroup && totalEntryCount < 2;
    this.#appendTopLevelHeaderAtLevel(trackStartLevel, compact, expanded);
    return this.#appendExtensionTrackData(trackStartLevel);
  }
  /**
   * Appends the top level header for a track. Extension entries can be
   * added to tracks or sub-tracks. In the former case, the top level
   * header corresponds to the track name, in the latter it corresponds
   * to the track group name.
   */
  #appendTopLevelHeaderAtLevel(currentLevel, compact, expanded) {
    const style = compact ? buildGroupStyle({ shareHeaderLine: true, collapsible: PerfUI2.FlameChart.GroupCollapsibleState.NEVER }) : buildGroupStyle({ shareHeaderLine: false, collapsible: PerfUI2.FlameChart.GroupCollapsibleState.ALWAYS });
    const headerTitle = this.#extensionTopLevelTrack.name;
    const jsLogContext = this.#extensionTopLevelTrack.name === "\u{1F170}\uFE0F Angular" ? "angular-track" /* ANGULAR_TRACK */ : "extension" /* EXTENSION */;
    const group = buildTrackHeader(
      jsLogContext,
      currentLevel,
      headerTitle,
      style,
      /* selectable= */
      true,
      expanded
    );
    group.subtitle = i18nString2(UIStrings2.customTrackSubtitle);
    this.#compatibilityBuilder.registerTrackForGroup(group, this);
  }
  /**
   * Appends the second level header for a grouped track, which
   * corresponds to the track name itself, instead of the track name.
   */
  #appendSecondLevelHeader(trackStartLevel, headerTitle) {
    const style = buildGroupStyle({
      shareHeaderLine: false,
      padding: 2,
      nestingLevel: 1,
      collapsible: PerfUI2.FlameChart.GroupCollapsibleState.ALWAYS
    });
    const group = buildTrackHeader(
      "extension" /* EXTENSION */,
      trackStartLevel,
      headerTitle,
      style,
      /* selectable= */
      true
    );
    this.#compatibilityBuilder.registerTrackForGroup(group, this);
  }
  #appendExtensionTrackData(trackStartLevel) {
    let currentStartLevel = trackStartLevel;
    for (const [trackName, entries] of Object.entries(this.#extensionTopLevelTrack.entriesByTrack)) {
      if (this.#extensionTopLevelTrack.isTrackGroup) {
        this.#appendSecondLevelHeader(currentStartLevel, trackName);
      }
      currentStartLevel = this.#compatibilityBuilder.appendEventsAtLevel(entries, currentStartLevel, this);
    }
    return currentStartLevel;
  }
  colorForEvent(event) {
    const defaultColor = ThemeSupport3.ThemeSupport.instance().getComputedValue("--app-color-rendering");
    if (!Trace2.Types.Extensions.isSyntheticExtensionEntry(event)) {
      return defaultColor;
    }
    return Extensions.ExtensionUI.extensionEntryColor(event);
  }
  titleForEvent(event) {
    return event.name;
  }
  setPopoverInfo(event, info) {
    info.title = Trace2.Types.Extensions.isSyntheticExtensionEntry(event) && event.devtoolsObj.tooltipText ? event.devtoolsObj.tooltipText : this.titleForEvent(event);
    info.formattedTime = getDurationString(event.dur);
  }
};

// ../../front_end/panels/timeline/GPUTrackAppender.ts
var GPUTrackAppender_exports = {};
__export(GPUTrackAppender_exports, {
  GPUTrackAppender: () => GPUTrackAppender
});
import * as i18n5 from "../../core/i18n/i18n.js";
import * as Trace3 from "../../models/trace/trace.js";
import * as PerfUI3 from "../../ui/legacy/components/perf_ui/perf_ui.js";
import * as ThemeSupport5 from "../../ui/legacy/theme_support/theme_support.js";
var UIStrings3 = {
  /**
   * @description Header for the GPU track in the timeline flame chart of the Performance panel.
   */
  gpu: "GPU"
};
var str_3 = i18n5.i18n.registerUIStrings("panels/timeline/GPUTrackAppender.ts", UIStrings3);
var i18nString3 = i18n5.i18n.getLocalizedString.bind(void 0, str_3);
var GPUTrackAppender = class {
  appenderName = "GPU";
  #compatibilityBuilder;
  #parsedTrace;
  constructor(compatibilityBuilder, parsedTrace) {
    this.#compatibilityBuilder = compatibilityBuilder;
    this.#parsedTrace = parsedTrace;
  }
  /**
   * Appends into the flame chart data the data corresponding to the
   * GPU track.
   * @param trackStartLevel the horizontal level of the flame chart events where
   * the track's events will start being appended.
   * @param expanded whether the track should be rendered expanded.
   * @returns the first available level to append more data after having
   * appended the track's events.
   */
  appendTrackAtLevel(trackStartLevel, expanded) {
    const gpuEvents = this.#parsedTrace.data.GPU.mainGPUThreadTasks;
    if (gpuEvents.length === 0) {
      return trackStartLevel;
    }
    this.#appendTrackHeaderAtLevel(trackStartLevel, expanded);
    return this.#compatibilityBuilder.appendEventsAtLevel(gpuEvents, trackStartLevel, this);
  }
  /**
   * Adds into the flame chart data the header corresponding to the
   * GPU track. A header is added in the shape of a group in the
   * flame chart data. A group has a predefined style and a reference
   * to the definition of the legacy track (which should be removed
   * in the future).
   * @param currentLevel the flame chart level at which the header is
   * appended.
   * @param expanded whether the track should be rendered expanded.
   */
  #appendTrackHeaderAtLevel(currentLevel, expanded) {
    const style = buildGroupStyle({ collapsible: PerfUI3.FlameChart.GroupCollapsibleState.NEVER });
    const group = buildTrackHeader(
      "gpu" /* GPU */,
      currentLevel,
      i18nString3(UIStrings3.gpu),
      style,
      /* selectable= */
      true,
      expanded
    );
    this.#compatibilityBuilder.registerTrackForGroup(group, this);
  }
  /*
    ------------------------------------------------------------------------------------
     The following methods  are invoked by the flame chart renderer to query features about
     events on rendering.
    ------------------------------------------------------------------------------------
  */
  /**
   * Gets the color an event added by this appender should be rendered with.
   */
  colorForEvent(event) {
    if (!Trace3.Types.Events.isGPUTask(event)) {
      throw new Error(`Unexpected GPU Task: The event's type is '${event.name}'`);
    }
    return ThemeSupport5.ThemeSupport.instance().getComputedValue("--app-color-painting");
  }
};

// ../../front_end/panels/timeline/InteractionsTrackAppender.ts
var InteractionsTrackAppender_exports = {};
__export(InteractionsTrackAppender_exports, {
  InteractionsTrackAppender: () => InteractionsTrackAppender
});
import * as i18n7 from "../../core/i18n/i18n.js";
import * as Trace4 from "../../models/trace/trace.js";
import * as PerfUI4 from "../../ui/legacy/components/perf_ui/perf_ui.js";
import * as UI from "../../ui/legacy/legacy.js";
import * as Components from "./components/components.js";
var UIStrings4 = {
  /**
   * @description Header for the interactions track in the timeline flame chart of the Performance panel.
   */
  interactions: "Interactions"
};
var str_4 = i18n7.i18n.registerUIStrings("panels/timeline/InteractionsTrackAppender.ts", UIStrings4);
var i18nString4 = i18n7.i18n.getLocalizedString.bind(void 0, str_4);
var InteractionsTrackAppender = class {
  appenderName = "Interactions";
  #colorGenerator;
  #compatibilityBuilder;
  #parsedTrace;
  constructor(compatibilityBuilder, parsedTrace, colorGenerator2) {
    this.#compatibilityBuilder = compatibilityBuilder;
    this.#colorGenerator = colorGenerator2;
    this.#parsedTrace = parsedTrace;
  }
  /**
   * Appends into the flame chart data the data corresponding to the
   * interactions track.
   * @param trackStartLevel the horizontal level of the flame chart events where
   * the track's events will start being appended.
   * @param expanded whether the track should be rendered expanded.
   * @returns the first available level to append more data after having
   * appended the track's events.
   */
  appendTrackAtLevel(trackStartLevel, expanded) {
    if (this.#parsedTrace.data.UserInteractions.interactionEvents.length === 0) {
      return trackStartLevel;
    }
    this.#appendTrackHeaderAtLevel(trackStartLevel, expanded);
    return this.#appendInteractionsAtLevel(trackStartLevel);
  }
  /**
   * Adds into the flame chart data the header corresponding to the
   * interactions track. A header is added in the shape of a group in the
   * flame chart data. A group has a predefined style and a reference
   * to the definition of the legacy track (which should be removed
   * in the future).
   * @param currentLevel the flame chart level at which the header is
   * appended.
   */
  #appendTrackHeaderAtLevel(currentLevel, expanded) {
    const trackIsCollapsible = this.#parsedTrace.data.UserInteractions.interactionEvents.length > 0;
    const style = buildGroupStyle({
      collapsible: trackIsCollapsible ? PerfUI4.FlameChart.GroupCollapsibleState.IF_MULTI_ROW : PerfUI4.FlameChart.GroupCollapsibleState.NEVER,
      useDecoratorsForOverview: true
    });
    const group = buildTrackHeader(
      "interactions" /* INTERACTIONS */,
      currentLevel,
      i18nString4(UIStrings4.interactions),
      style,
      /* selectable= */
      true,
      expanded
    );
    this.#compatibilityBuilder.registerTrackForGroup(group, this);
  }
  /**
   * Adds into the flame chart data the trace events dispatched by the
   * performance.measure API. These events are taken from the UserInteractions
   * handler.
   * @param currentLevel the flame chart level from which interactions will
   * be appended.
   * @returns the next level after the last occupied by the appended
   * interactions (the first available level to append more data).
   */
  #appendInteractionsAtLevel(trackStartLevel) {
    const { interactionEventsWithNoNesting, interactionsOverThreshold } = this.#parsedTrace.data.UserInteractions;
    const addCandyStripeToLongInteraction = (event, index) => {
      const overThreshold = interactionsOverThreshold.has(event);
      if (!overThreshold) {
        return;
      }
      if (index !== void 0) {
        this.#addCandyStripeAndWarningForLongInteraction(event, index);
      }
    };
    const newLevel = this.#compatibilityBuilder.appendEventsAtLevel(
      interactionEventsWithNoNesting,
      trackStartLevel,
      this,
      addCandyStripeToLongInteraction
    );
    return newLevel;
  }
  #addCandyStripeAndWarningForLongInteraction(entry, eventIndex) {
    const decorationsForEvent = this.#compatibilityBuilder.getFlameChartTimelineData().entryDecorations[eventIndex] || [];
    decorationsForEvent.push(
      {
        type: PerfUI4.FlameChart.FlameChartDecorationType.CANDY,
        // Where the striping starts is hard. The problem is the whole interaction, isolating the part of it *responsible* for
        // making the interaction 200ms is hard and our decoration won't do it perfectly. To simplify we just flag all the overage.
        // AKA the first 200ms of the interaction aren't flagged. A downside is we often flag a lot of render delay.
        // It'd be fair to shift the candystriping segment earlier in the interaction... Let's see what the feedback is like.
        startAtTime: Trace4.Handlers.ModelHandlers.UserInteractions.LONG_INTERACTION_THRESHOLD
      },
      {
        type: PerfUI4.FlameChart.FlameChartDecorationType.WARNING_TRIANGLE,
        customEndTime: entry.processingEnd
      }
    );
    this.#compatibilityBuilder.getFlameChartTimelineData().entryDecorations[eventIndex] = decorationsForEvent;
  }
  /*
    ------------------------------------------------------------------------------------
     The following methods  are invoked by the flame chart renderer to query features about
     events on rendering.
    ------------------------------------------------------------------------------------
  */
  /**
   * Gets the color an event added by this appender should be rendered with.
   */
  colorForEvent(event) {
    let idForColorGeneration = Trace4.Name.forEntry(event, this.#parsedTrace);
    if (Trace4.Types.Events.isSyntheticInteraction(event)) {
      idForColorGeneration += event.interactionId;
    }
    return this.#colorGenerator.colorForID(idForColorGeneration);
  }
  getDrawOverride(event) {
    if (!Trace4.Types.Events.isSyntheticInteraction(event)) {
      return void 0;
    }
    return (context, x, y, width, height, timeToPosition, transformColor) => {
      let boxStartX = timeToPosition(Trace4.Helpers.Timing.microToMilli(event.processingStart));
      const boxEndX = timeToPosition(Trace4.Helpers.Timing.microToMilli(event.processingEnd));
      if (event.processingEnd - event.processingStart === 0) {
        boxStartX -= 1;
      }
      const boxWidth = Math.max(boxEndX - boxStartX, 1);
      context.save();
      drawWhiskers(context, x, boxStartX, boxEndX, x + width, y, height, transformColor(WHISKER_STROKE_COLOR));
      context.fillStyle = transformColor(this.colorForEvent(event));
      context.fillRect(boxStartX, y, boxWidth, height - 1);
      const entryTitle = Trace4.Name.forEntry(event, this.#parsedTrace);
      if (entryTitle) {
        const textStartX = boxStartX > 0 ? boxStartX : 0;
        const textPadding = 5;
        const textBaseline = 5;
        const visibleBoxWidth = boxEndX - textStartX;
        const maxTextWidth = visibleBoxWidth - 2 * textPadding;
        const trimmedTitle = maxTextWidth > 10 ? UI.UIUtils.trimTextMiddle(context, entryTitle, maxTextWidth) : entryTitle;
        const textWidth = UI.UIUtils.measureTextWidth(context, trimmedTitle);
        if (textWidth <= visibleBoxWidth - 2 * textPadding) {
          context.fillStyle = transformColor("#333");
          context.fillText(trimmedTitle, textStartX + textPadding, y + height - textBaseline);
        }
      }
      context.restore();
      return { x, width: Math.max(width, 1) };
    };
  }
  setPopoverInfo(event, info) {
    if (Trace4.Types.Events.isSyntheticInteraction(event)) {
      info.additionalElements.push(Components.InteractionBreakdown.InteractionBreakdown.createWidgetElement(event));
    }
  }
};

// ../../front_end/panels/timeline/LayoutShiftsTrackAppender.ts
var LayoutShiftsTrackAppender_exports = {};
__export(LayoutShiftsTrackAppender_exports, {
  LayoutShiftsTrackAppender: () => LayoutShiftsTrackAppender
});
import * as Common from "../../core/common/common.js";
import * as i18n9 from "../../core/i18n/i18n.js";
import * as Trace5 from "../../models/trace/trace.js";
import * as Geometry from "../../ui/geometry/geometry.js";
import * as PerfUI5 from "../../ui/legacy/components/perf_ui/perf_ui.js";
import * as ThemeSupport7 from "../../ui/legacy/theme_support/theme_support.js";
import * as Utils from "./utils/utils.js";
var UIStrings5 = {
  /**
   * @description Header for the layout shifts track in the timeline flame chart of the Performance panel.
   */
  layoutShifts: "Layout shifts",
  /**
   * @description Title for a layout shift cluster event in the timeline flame chart.
   */
  layoutShiftCluster: "Layout shift cluster",
  /**
   * @description Title for a layout shift event in the timeline flame chart.
   */
  layoutShift: "Layout shift"
};
var str_5 = i18n9.i18n.registerUIStrings("panels/timeline/LayoutShiftsTrackAppender.ts", UIStrings5);
var i18nString5 = i18n9.i18n.getLocalizedString.bind(void 0, str_5);
var LayoutShiftsTrackAppender = class _LayoutShiftsTrackAppender {
  appenderName = "LayoutShifts";
  #compatibilityBuilder;
  #parsedTrace;
  constructor(compatibilityBuilder, parsedTrace) {
    this.#compatibilityBuilder = compatibilityBuilder;
    this.#parsedTrace = parsedTrace;
  }
  /**
   * Appends into the flame chart data the data corresponding to the
   * layout shifts track.
   * @param trackStartLevel the horizontal level of the flame chart events where
   * the track's events will start being appended.
   * @param expanded whether the track should be rendered expanded.
   * @returns the first available level to append more data after having
   * appended the track's events.
   */
  appendTrackAtLevel(trackStartLevel, expanded) {
    if (this.#parsedTrace.data.LayoutShifts.clusters.length === 0) {
      return trackStartLevel;
    }
    this.#appendTrackHeaderAtLevel(trackStartLevel, expanded);
    return this.#appendLayoutShiftsAtLevel(trackStartLevel);
  }
  /**
   * Adds into the flame chart data the header corresponding to the
   * layout shifts track. A header is added in the shape of a group in the
   * flame chart data. A group has a predefined style and a reference
   * to the definition of the legacy track (which should be removed
   * in the future).
   * @param currentLevel the flame chart level at which the header is
   * appended.
   */
  #appendTrackHeaderAtLevel(currentLevel, expanded) {
    const style = buildGroupStyle({ collapsible: PerfUI5.FlameChart.GroupCollapsibleState.NEVER });
    const group = buildTrackHeader(
      "layout-shifts" /* LAYOUT_SHIFTS */,
      currentLevel,
      i18nString5(UIStrings5.layoutShifts),
      style,
      /* selectable= */
      true,
      expanded
    );
    this.#compatibilityBuilder.registerTrackForGroup(group, this);
  }
  /**
   * Adds into the flame chart data all the layout shifts. These are taken from
   * the clusters that are collected in the LayoutShiftsHandler.
   * @param currentLevel the flame chart level from which layout shifts will
   * be appended.
   * @returns the next level after the last occupied by the appended
   * layout shifts (the first available level to append more data).
   */
  #appendLayoutShiftsAtLevel(currentLevel) {
    const allClusters = this.#parsedTrace.data.LayoutShifts.clusters;
    this.#compatibilityBuilder.appendEventsAtLevel(allClusters, currentLevel, this);
    const allLayoutShifts = this.#parsedTrace.data.LayoutShifts.clusters.flatMap((cluster) => cluster.events);
    void this.preloadScreenshots(allLayoutShifts);
    return this.#compatibilityBuilder.appendEventsAtLevel(allLayoutShifts, currentLevel, this);
  }
  /*
    ------------------------------------------------------------------------------------
     The following methods  are invoked by the flame chart renderer to query features about
     events on rendering.
    ------------------------------------------------------------------------------------
  */
  /**
   * Gets the color an event added by this appender should be rendered with.
   */
  colorForEvent(event) {
    const renderingColor = ThemeSupport7.ThemeSupport.instance().getComputedValue("--app-color-rendering");
    if (Trace5.Types.Events.isSyntheticLayoutShiftCluster(event)) {
      const parsedColor = Common.Color.parse(renderingColor);
      if (parsedColor) {
        const colorWithAlpha = parsedColor.setAlpha(0.5).asString(Common.Color.Format.RGBA);
        return colorWithAlpha;
      }
    }
    return renderingColor;
  }
  setPopoverInfo(event, info) {
    const score = Trace5.Types.Events.isSyntheticLayoutShift(event) ? event.args.data?.weighted_score_delta ?? 0 : Trace5.Types.Events.isSyntheticLayoutShiftCluster(event) ? event.clusterCumulativeScore : -1;
    info.formattedTime = score.toFixed(4);
    info.title = Trace5.Types.Events.isSyntheticLayoutShift(event) ? i18nString5(UIStrings5.layoutShift) : Trace5.Types.Events.isSyntheticLayoutShiftCluster(event) ? i18nString5(UIStrings5.layoutShiftCluster) : event.name;
    if (Trace5.Types.Events.isSyntheticLayoutShift(event)) {
      const maxSize = new Geometry.Size(510, 400);
      const vizElem = _LayoutShiftsTrackAppender.createShiftViz(event, this.#parsedTrace, maxSize);
      if (vizElem) {
        info.additionalElements.push(vizElem);
      }
    }
  }
  getDrawOverride(event) {
    if (Trace5.Types.Events.isSyntheticLayoutShift(event)) {
      const score = event.args.data?.weighted_score_delta || 0;
      const bufferScale = 1 - Math.min(score / 0.1, 1);
      return (context, x, y, _width, levelHeight, _, transformColor) => {
        const maxBuffer = levelHeight / 3;
        const buffer = bufferScale * maxBuffer;
        const boxSize = levelHeight;
        const halfSize = boxSize / 2;
        context.save();
        context.beginPath();
        context.moveTo(x, y + buffer);
        context.lineTo(x + halfSize - buffer, y + halfSize);
        context.lineTo(x, y + levelHeight - buffer);
        context.lineTo(x - halfSize + buffer, y + halfSize);
        context.closePath();
        context.fillStyle = transformColor(this.colorForEvent(event));
        context.fill();
        context.restore();
        return {
          x: x - halfSize,
          width: boxSize
        };
      };
    }
    if (Trace5.Types.Events.isSyntheticLayoutShiftCluster(event)) {
      return (context, x, y, width, levelHeight, _, transformColor) => {
        const barHeight = levelHeight * 0.2;
        const barY = y + (levelHeight - barHeight) / 2 + 0.5;
        context.fillStyle = transformColor(this.colorForEvent(event));
        context.fillRect(x, barY, width - 0.5, barHeight - 1);
        return { x, width, z: -1 };
      };
    }
    return;
  }
  preloadScreenshots(events) {
    const screenshotsToLoad = /* @__PURE__ */ new Set();
    for (const event of events) {
      const shots = event.parsedData.screenshots;
      shots.before && screenshotsToLoad.add(shots.before);
      shots.after && screenshotsToLoad.add(shots.after);
    }
    const screenshots = Array.from(screenshotsToLoad);
    return Utils.ImageCache.preload(screenshots);
  }
  titleForEvent(_event) {
    return "";
  }
  static createShiftViz(event, parsedTrace, maxSize) {
    const screenshots = event.parsedData.screenshots;
    const { viewportRect, devicePixelRatio: dpr } = parsedTrace.data.Meta;
    const vizContainer = document.createElement("div");
    vizContainer.classList.add("layout-shift-viz");
    const beforeImg = screenshots.before && Utils.ImageCache.getOrQueue(screenshots.before);
    const afterImg = screenshots.after && Utils.ImageCache.getOrQueue(screenshots.after);
    if (!beforeImg || !afterImg || !viewportRect || dpr === void 0) {
      return;
    }
    const toCssPixelRect = (rect) => {
      return new DOMRect(rect[0] / dpr, rect[1] / dpr, rect[2] / dpr, rect[3] / dpr);
    };
    const screenshotImageScaleFactor = Math.min(beforeImg.naturalWidth / viewportRect.width, beforeImg.naturalHeight / viewportRect.height, 1);
    const maxSizeScaleFactor = Math.min(maxSize.width / beforeImg.naturalWidth, maxSize.height / beforeImg.naturalHeight, 1);
    for (const elem of [vizContainer, afterImg, beforeImg]) {
      elem.style.width = `${beforeImg.naturalWidth * maxSizeScaleFactor}px`;
      elem.style.height = `${beforeImg.naturalHeight * maxSizeScaleFactor}px`;
    }
    const beforeRects = event.args.data?.impacted_nodes?.map((node) => toCssPixelRect(node.old_rect)) ?? [];
    const afterRects = event.args.data?.impacted_nodes?.map((node) => toCssPixelRect(node.new_rect)) ?? [];
    function startVizAnimation() {
      if (!beforeImg || !afterImg) {
        return;
      }
      [beforeImg, afterImg].flatMap((img) => img.getAnimations()).forEach((a) => a.cancel());
      const easing = "ease-out";
      const vizAnimOpts = {
        duration: 3e3,
        iterations: Infinity,
        fill: "forwards",
        easing
      };
      afterImg.animate({ opacity: [0, 0, 1, 1, 1], easing }, vizAnimOpts);
      const getRectPosition = (rect) => ({
        left: `${rect.x * maxSizeScaleFactor * screenshotImageScaleFactor}px`,
        top: `${rect.y * maxSizeScaleFactor * screenshotImageScaleFactor}px`,
        width: `${rect.width * maxSizeScaleFactor * screenshotImageScaleFactor}px`,
        height: `${rect.height * maxSizeScaleFactor * screenshotImageScaleFactor}px`,
        opacity: 0.7,
        outlineWidth: "1px",
        easing
      });
      beforeRects.forEach((beforeRect, i) => {
        const afterRect = afterRects[i];
        const rectEl = document.createElement("div");
        rectEl.classList.add("layout-shift-viz-rect");
        vizContainer.appendChild(rectEl);
        let beforePos = getRectPosition(beforeRect);
        let afterPos = getRectPosition(afterRect);
        afterPos.opacity = 0.4;
        if ([beforeRect.width, beforeRect.height, beforeRect.x, beforeRect.y].every((v) => v === 0)) {
          beforePos = { ...afterPos };
          beforePos.opacity = "0";
        }
        if ([afterRect.width, afterRect.height, afterRect.x, afterRect.y].every((v) => v === 0)) {
          afterPos = { ...beforePos };
          afterPos.opacity = "0";
        }
        rectEl.animate([beforePos, beforePos, { ...afterPos, outlineWidth: "4px" }, afterPos, afterPos], vizAnimOpts);
      });
    }
    window.requestAnimationFrame(() => startVizAnimation());
    vizContainer.append(beforeImg, afterImg);
    return vizContainer;
  }
};

// ../../front_end/panels/timeline/ThreadAppender.ts
var ThreadAppender_exports = {};
__export(ThreadAppender_exports, {
  ThreadAppender: () => ThreadAppender
});
import * as Common3 from "../../core/common/common.js";
import * as i18n13 from "../../core/i18n/i18n.js";
import * as Platform4 from "../../core/platform/platform.js";
import * as SDK from "../../core/sdk/sdk.js";
import * as Bindings from "../../models/bindings/bindings.js";
import * as Trace9 from "../../models/trace/trace.js";
import * as PerfUI7 from "../../ui/legacy/components/perf_ui/perf_ui.js";
import * as ThemeSupport9 from "../../ui/legacy/theme_support/theme_support.js";
import * as SettingsUI2 from "../../ui/settings/settings.js";

// ../../front_end/panels/timeline/ModificationsManager.ts
var ModificationsManager_exports = {};
__export(ModificationsManager_exports, {
  AnnotationModifiedEvent: () => AnnotationModifiedEvent,
  ModificationsManager: () => ModificationsManager
});
import * as Common2 from "../../core/common/common.js";
import * as Platform3 from "../../core/platform/platform.js";
import * as Trace8 from "../../models/trace/trace.js";
import * as TimelineComponents from "./components/components.js";
import * as SettingsUI from "../../ui/settings/settings.js";

// ../../front_end/panels/timeline/AnnotationHelpers.ts
var AnnotationHelpers_exports = {};
__export(AnnotationHelpers_exports, {
  ariaAnnouncementForModifiedEvent: () => ariaAnnouncementForModifiedEvent,
  ariaDescriptionForOverlay: () => ariaDescriptionForOverlay,
  getAnnotationEntries: () => getAnnotationEntries,
  getAnnotationWindow: () => getAnnotationWindow,
  isEntriesLink: () => isEntriesLink,
  isEntryLabel: () => isEntryLabel,
  isTimeRangeLabel: () => isTimeRangeLabel
});
import * as i18n11 from "../../core/i18n/i18n.js";
import * as Platform from "../../core/platform/platform.js";
import * as Trace6 from "../../models/trace/trace.js";
import * as TraceBounds from "../../services/trace_bounds/trace_bounds.js";
var UIStrings6 = {
  /**
   * @description Screen reader announcement when entering label editing mode in the Performance panel.
   */
  srEnterLabelEditMode: "Editing the annotation label text",
  /**
   * @description Screen reader announcement when an entry label text has been updated in the Performance panel.
   * @example {Hello world} PH1
   */
  srLabelTextUpdated: "Label updated to {PH1}",
  /**
   * @description Screen reader announcement when the bounds of a time range annotation have been updated in the Performance panel.
   * @example {13ms} PH1
   * @example {20ms} PH2
   */
  srTimeRangeBoundsUpdated: "Time range updated, starting at {PH1} and ending at {PH2}",
  /**
   * @description Accessible label for a time range overlay in the timeline flame chart.
   */
  timeRange: "time range",
  /**
   * @description Accessible label for an entry label overlay in the timeline flame chart.
   */
  entryLabel: "entry label",
  /**
   * @description Accessible label for a connected entries overlay in the timeline flame chart.
   */
  entriesLink: "connected entries",
  /**
   * @description Screen reader announcement when an annotation has been removed in the Performance panel.
   * @example {Entry Label} PH1
   */
  srAnnotationRemoved: "The {PH1} annotation has been removed",
  /**
   * @description Screen reader announcement when an annotation has been added in the Performance panel.
   * @example {Entry Label} PH1
   */
  srAnnotationAdded: "The {PH1} annotation has been added",
  /**
   * @description Screen reader announcement when the connected entries annotation links to two events in the Performance panel.
   * @example {Paint} PH1
   * @example {Function call} PH2
   */
  srEntriesLinked: "The connected entries annotation now links from {PH1} to {PH2}"
};
var str_6 = i18n11.i18n.registerUIStrings("panels/timeline/AnnotationHelpers.ts", UIStrings6);
var i18nString6 = i18n11.i18n.getLocalizedString.bind(void 0, str_6);
function getAnnotationEntries(annotation) {
  const entries = [];
  switch (annotation.type) {
    case "ENTRY_LABEL":
      entries.push(annotation.entry);
      break;
    case "TIME_RANGE":
      break;
    case "ENTRIES_LINK":
      entries.push(annotation.entryFrom);
      if (annotation.entryTo) {
        entries.push(annotation.entryTo);
      }
      break;
    default:
      Platform.assertNever(annotation, "Unsupported annotation type");
  }
  return entries;
}
function getAnnotationWindow(annotation) {
  let annotationWindow = null;
  const minVisibleEntryDuration = Trace6.Types.Timing.Milli(1);
  switch (annotation.type) {
    case "ENTRY_LABEL": {
      const eventDuration = annotation.entry.dur ?? Trace6.Helpers.Timing.milliToMicro(minVisibleEntryDuration);
      annotationWindow = Trace6.Helpers.Timing.traceWindowFromMicroSeconds(
        annotation.entry.ts,
        Trace6.Types.Timing.Micro(annotation.entry.ts + eventDuration)
      );
      break;
    }
    case "TIME_RANGE": {
      annotationWindow = annotation.bounds;
      break;
    }
    case "ENTRIES_LINK": {
      if (!annotation.entryTo) {
        break;
      }
      const fromEventDuration = annotation.entryFrom.dur ?? minVisibleEntryDuration;
      const toEventDuration = annotation.entryTo.dur ?? minVisibleEntryDuration;
      const fromEntryEndTS = annotation.entryFrom.ts + fromEventDuration;
      const toEntryEndTS = annotation.entryTo.ts + toEventDuration;
      const maxTimestamp = Math.max(fromEntryEndTS, toEntryEndTS);
      annotationWindow = Trace6.Helpers.Timing.traceWindowFromMicroSeconds(
        annotation.entryFrom.ts,
        Trace6.Types.Timing.Micro(maxTimestamp)
      );
      break;
    }
    default:
      Platform.assertNever(annotation, "Unsupported annotation type");
  }
  return annotationWindow;
}
function isTimeRangeLabel(overlay) {
  return overlay.type === "TIME_RANGE";
}
function isEntriesLink(overlay) {
  return overlay.type === "ENTRIES_LINK";
}
function isEntryLabel(overlay) {
  return overlay.type === "ENTRY_LABEL";
}
function labelForOverlay(overlay) {
  if (isTimeRangeLabel(overlay) || isEntryLabel(overlay)) {
    return overlay.label;
  }
  return null;
}
function ariaDescriptionForOverlay(overlay) {
  if (isTimeRangeLabel(overlay)) {
    return i18nString6(UIStrings6.timeRange);
  }
  if (isEntriesLink(overlay)) {
    return i18nString6(UIStrings6.entriesLink);
  }
  if (isEntryLabel(overlay)) {
    return overlay.label.length > 0 ? i18nString6(UIStrings6.entryLabel) : null;
  }
  return null;
}
function ariaAnnouncementForModifiedEvent(event) {
  if (event.muteAriaNotifications) {
    return null;
  }
  const { overlay, action: action3 } = event;
  switch (action3) {
    case "Remove": {
      const text = ariaDescriptionForOverlay(overlay);
      if (text) {
        return i18nString6(UIStrings6.srAnnotationRemoved, { PH1: text });
      }
      break;
    }
    case "Add": {
      const text = ariaDescriptionForOverlay(overlay);
      if (text) {
        return i18nString6(UIStrings6.srAnnotationAdded, { PH1: text });
      }
      break;
    }
    case "UpdateLabel": {
      const label = labelForOverlay(overlay);
      if (label) {
        return i18nString6(UIStrings6.srLabelTextUpdated, { PH1: label });
      }
      break;
    }
    case "UpdateTimeRange": {
      if (overlay.type !== "TIME_RANGE") {
        return "";
      }
      const traceBounds = TraceBounds.TraceBounds.BoundsManager.instance().state()?.micro.entireTraceBounds;
      if (!traceBounds) {
        return "";
      }
      const { min, max } = overlay.bounds;
      const minText = i18n11.TimeUtilities.formatMicroSecondsAsMillisFixed(
        Trace6.Types.Timing.Micro(min - traceBounds.min)
      );
      const maxText = i18n11.TimeUtilities.formatMicroSecondsAsMillisFixed(Trace6.Types.Timing.Micro(max - traceBounds.min));
      return i18nString6(UIStrings6.srTimeRangeBoundsUpdated, {
        PH1: minText,
        PH2: maxText
      });
    }
    case "UpdateLinkToEntry": {
      if (isEntriesLink(overlay) && overlay.entryFrom && overlay.entryTo) {
        const from = Trace6.Name.forEntry(overlay.entryFrom);
        const to = Trace6.Name.forEntry(overlay.entryTo);
        return i18nString6(UIStrings6.srEntriesLinked, { PH1: from, PH2: to });
      }
      break;
    }
    case "EnterLabelEditState": {
      return i18nString6(UIStrings6.srEnterLabelEditMode);
    }
    case "LabelBringForward": {
      break;
    }
    default:
      Platform.assertNever(action3, "Unsupported action for AnnotationModifiedEvent");
  }
  return null;
}

// ../../front_end/panels/timeline/EntriesFilter.ts
var EntriesFilter_exports = {};
__export(EntriesFilter_exports, {
  EntriesFilter: () => EntriesFilter
});
import * as Platform2 from "../../core/platform/platform.js";
import * as Trace7 from "../../models/trace/trace.js";
import * as PerfUI6 from "../../ui/legacy/components/perf_ui/perf_ui.js";
var EntriesFilter = class {
  #parsedTrace;
  // Track the set of invisible entries.
  #invisibleEntries = [];
  // List of entries whose children are hidden. This list is used to
  // keep track of entries that should be identified in the UI as "expandable",
  // since they can be clicked to reveal their hidden children.
  #expandableEntries = [];
  // Cache for descendants of entry that have already been gathered. The descendants
  // will never change so we can avoid running the potentially expensive search again.
  #entryToDescendantsMap = /* @__PURE__ */ new Map();
  constructor(parsedTrace) {
    this.#parsedTrace = parsedTrace;
  }
  #getEntryNode(entry) {
    return this.#parsedTrace.data.Samples.entryToNode.get(entry) ?? this.#parsedTrace.data.Renderer.entryToNode.get(entry);
  }
  /**
   * Checks which actions can be applied on an entry. This allows us to only show possible actions in the Context Menu.
   * For example, if an entry has no children, COLLAPSE_FUNCTION will not change the FlameChart, therefore there is no need to show this action as an option.
   */
  findPossibleActions(entry) {
    const entryNode = this.#getEntryNode(entry);
    if (!entryNode) {
      return {
        [PerfUI6.FlameChart.FilterAction.MERGE_FUNCTION]: false,
        [PerfUI6.FlameChart.FilterAction.COLLAPSE_FUNCTION]: false,
        [PerfUI6.FlameChart.FilterAction.COLLAPSE_REPEATING_DESCENDANTS]: false,
        [PerfUI6.FlameChart.FilterAction.RESET_CHILDREN]: false,
        [PerfUI6.FlameChart.FilterAction.UNDO_ALL_ACTIONS]: false
      };
    }
    const entryParent = entryNode.parent;
    const allVisibleDescendants = this.#findAllDescendantsOfNode(entryNode).filter((descendant) => !this.#invisibleEntries.includes(descendant));
    const allVisibleRepeatingDescendants = this.#findAllRepeatingDescendantsOfNext(entryNode).filter(
      (descendant) => !this.#invisibleEntries.includes(descendant)
    );
    const allInVisibleDescendants = this.#findAllDescendantsOfNode(entryNode).filter((descendant) => this.#invisibleEntries.includes(descendant));
    const possibleActions = {
      [PerfUI6.FlameChart.FilterAction.MERGE_FUNCTION]: entryParent !== null,
      [PerfUI6.FlameChart.FilterAction.COLLAPSE_FUNCTION]: allVisibleDescendants.length > 0,
      [PerfUI6.FlameChart.FilterAction.COLLAPSE_REPEATING_DESCENDANTS]: allVisibleRepeatingDescendants.length > 0,
      [PerfUI6.FlameChart.FilterAction.RESET_CHILDREN]: allInVisibleDescendants.length > 0,
      [PerfUI6.FlameChart.FilterAction.UNDO_ALL_ACTIONS]: this.#invisibleEntries.length > 0
    };
    return possibleActions;
  }
  /**
   * Returns the amount of entry descendants that belong to the hidden entries array.
   * */
  findHiddenDescendantsAmount(entry) {
    const entryNode = this.#getEntryNode(entry);
    if (!entryNode) {
      return 0;
    }
    const allDescendants = this.#findAllDescendantsOfNode(entryNode);
    return allDescendants.filter((descendant) => this.invisibleEntries().includes(descendant)).length;
  }
  /**
   * Returns the set of entries that are invisible given the set of applied actions.
   */
  invisibleEntries() {
    return this.#invisibleEntries;
  }
  /**
   * Sets hidden and expandable. Called when a trace with modifications is loaded and some entries are set as hidden and expandable.
   * Both arrays are set together because if there is one, the other must be present too.
   */
  setHiddenAndExpandableEntries(invisibleEntries, expandableEntries) {
    this.#invisibleEntries.push(...invisibleEntries);
    this.#expandableEntries.push(...expandableEntries);
  }
  entryIsInvisible(entry) {
    return this.#invisibleEntries.includes(entry);
  }
  /**
   * Returns the array of entries that have a sign indicating that entries below are hidden,
   * and so that they can be "expanded" to reveal their hidden children.
   */
  expandableEntries() {
    return this.#expandableEntries;
  }
  /**
   * Applies an action to hide entries or removes entries
   * from hidden entries array depending on the action.
   */
  applyFilterAction(action3) {
    const entriesToHide = /* @__PURE__ */ new Set();
    switch (action3.type) {
      case PerfUI6.FlameChart.FilterAction.MERGE_FUNCTION: {
        entriesToHide.add(action3.entry);
        const actionNode = this.#getEntryNode(action3.entry) || null;
        const parentNode = actionNode && this.#firstVisibleParentNodeForEntryNode(actionNode);
        if (parentNode) {
          this.#addExpandableEntry(parentNode.entry);
        }
        break;
      }
      case PerfUI6.FlameChart.FilterAction.COLLAPSE_FUNCTION: {
        const entryNode = this.#getEntryNode(action3.entry);
        if (!entryNode) {
          break;
        }
        const allDescendants = this.#findAllDescendantsOfNode(entryNode);
        allDescendants.forEach((descendant) => entriesToHide.add(descendant));
        this.#addExpandableEntry(action3.entry);
        break;
      }
      case PerfUI6.FlameChart.FilterAction.COLLAPSE_REPEATING_DESCENDANTS: {
        const entryNode = this.#getEntryNode(action3.entry);
        if (!entryNode) {
          break;
        }
        const allRepeatingDescendants = this.#findAllRepeatingDescendantsOfNext(entryNode);
        allRepeatingDescendants.forEach((descendant) => entriesToHide.add(descendant));
        if (entriesToHide.size > 0) {
          this.#addExpandableEntry(action3.entry);
        }
        break;
      }
      case PerfUI6.FlameChart.FilterAction.UNDO_ALL_ACTIONS: {
        this.#invisibleEntries = [];
        this.#expandableEntries = [];
        break;
      }
      case PerfUI6.FlameChart.FilterAction.RESET_CHILDREN: {
        this.#makeEntryChildrenVisible(action3.entry);
        break;
      }
      default:
        Platform2.assertNever(action3.type, `Unknown EntriesFilter action: ${action3.type}`);
    }
    this.#invisibleEntries.push(...entriesToHide);
    return this.#invisibleEntries;
  }
  /**
   * Add an entry to the array of entries that have a sign indicating that entries below are hidden.
   * Also, remove all of the child entries of the new expandable entry from the expandable array. Do that because
   * to draw the initiator from the closest visible entry, we need to get the closest entry that is
   * marked as expandable and we do not want to get some that are hidden.
   */
  #addExpandableEntry(entry) {
    this.#expandableEntries.push(entry);
    const entryNode = this.#getEntryNode(entry);
    if (!entryNode) {
      return;
    }
    const allDescendants = this.#findAllDescendantsOfNode(entryNode);
    if (allDescendants.length > 0) {
      this.#expandableEntries = this.#expandableEntries.filter((entry2) => {
        return !allDescendants.includes(entry2);
      });
    }
  }
  firstVisibleParentEntryForEntry(entry) {
    const node = this.#getEntryNode(entry);
    if (!node) {
      return null;
    }
    const parent = this.#firstVisibleParentNodeForEntryNode(node);
    return parent ? parent.entry : null;
  }
  // The direct parent might be hidden by other actions, therefore we look for the next visible parent.
  #firstVisibleParentNodeForEntryNode(node) {
    let parent = node.parent;
    while (parent && this.#invisibleEntries.includes(parent.entry) || parent && !entryIsVisibleInTimeline(parent.entry)) {
      parent = parent.parent;
    }
    return parent;
  }
  #findAllDescendantsOfNode(root) {
    const cachedDescendants = this.#entryToDescendantsMap.get(root);
    if (cachedDescendants) {
      return cachedDescendants;
    }
    const descendants = [];
    const children = [...root.children];
    while (children.length > 0) {
      const childNode = children.shift();
      if (childNode) {
        descendants.push(childNode.entry);
        const childNodeCachedDescendants = this.#entryToDescendantsMap.get(childNode);
        if (childNodeCachedDescendants) {
          descendants.push(...childNodeCachedDescendants);
        } else {
          children.push(...childNode.children);
        }
      }
    }
    this.#entryToDescendantsMap.set(root, descendants);
    return descendants;
  }
  #findAllRepeatingDescendantsOfNext(root) {
    const children = [...root.children];
    const repeatingNodes = [];
    const rootIsProfileCall = Trace7.Types.Events.isProfileCall(root.entry);
    while (children.length > 0) {
      const childNode = children.shift();
      if (childNode) {
        const childIsProfileCall = Trace7.Types.Events.isProfileCall(childNode.entry);
        if (
          /* Handle SyntheticProfileCalls */
          rootIsProfileCall && childIsProfileCall
        ) {
          const rootNodeEntry = root.entry;
          const childNodeEntry = childNode.entry;
          if (Trace7.Helpers.SamplesIntegrator.SamplesIntegrator.framesAreEqual(
            rootNodeEntry.callFrame,
            childNodeEntry.callFrame
          )) {
            repeatingNodes.push(childNode.entry);
          }
        } else if (!rootIsProfileCall && !childIsProfileCall) {
          if (root.entry.name === childNode.entry.name) {
            repeatingNodes.push(childNode.entry);
          }
        }
        children.push(...childNode.children);
      }
    }
    return repeatingNodes;
  }
  /**
   * If an entry was selected from a link instead of clicking on it,
   * it might be in the invisible entries array.
   * If it is, reveal it by resetting clidren the closest expandable entry,
   */
  revealEntry(entry) {
    const entryNode = this.#getEntryNode(entry);
    if (!entryNode) {
      return;
    }
    let closestExpandableParent = entryNode;
    while (closestExpandableParent.parent && !this.#expandableEntries.includes(closestExpandableParent.entry)) {
      closestExpandableParent = closestExpandableParent.parent;
    }
    this.#makeEntryChildrenVisible(closestExpandableParent.entry);
  }
  /**
   * Removes all of the entry children from the
   * invisible entries array to make them visible.
   */
  #makeEntryChildrenVisible(entry) {
    const entryNode = this.#getEntryNode(entry);
    if (!entryNode) {
      return;
    }
    const descendants = this.#findAllDescendantsOfNode(entryNode);
    this.#invisibleEntries = this.#invisibleEntries.filter((entry2) => {
      if (descendants.includes(entry2)) {
        return false;
      }
      return true;
    });
    this.#expandableEntries = this.#expandableEntries.filter((iterEntry) => {
      if (descendants.includes(iterEntry) || iterEntry === entry) {
        return false;
      }
      return true;
    });
  }
  isEntryExpandable(event) {
    return this.#expandableEntries.includes(event);
  }
};

// ../../front_end/panels/timeline/ModificationsManager.ts
var modificationsManagerByTraceIndex = [];
var activeManager;
var AnnotationModifiedEvent = class _AnnotationModifiedEvent extends Event {
  constructor(overlay, action3, muteAriaNotifications = false) {
    super(_AnnotationModifiedEvent.eventName);
    this.overlay = overlay;
    this.action = action3;
    this.muteAriaNotifications = muteAriaNotifications;
  }
  overlay;
  action;
  muteAriaNotifications;
  static eventName = "annotationmodifiedevent";
};
var ModificationsManager = class _ModificationsManager extends EventTarget {
  #entriesFilter;
  #timelineBreadcrumbs;
  #modifications = null;
  #parsedTrace;
  #eventsSerializer;
  #overlayForAnnotation;
  #annotationsHiddenSetting;
  /**
   * Gets the ModificationsManager instance corresponding to a trace
   * given its index used in Model#traces. If no index is passed gets
   * the manager instance for the last trace. If no instance is found,
   * throws.
   */
  static activeManager() {
    return activeManager;
  }
  static reset() {
    modificationsManagerByTraceIndex.length = 0;
    activeManager = null;
  }
  /**
   * Initializes a ModificationsManager instance for a parsed trace or changes the active manager for an existing one.
   * This needs to be called if and a trace has been parsed or switched to.
   */
  static initAndActivateModificationsManager(traceModel, traceIndex) {
    if (modificationsManagerByTraceIndex[traceIndex]) {
      if (activeManager === modificationsManagerByTraceIndex[traceIndex]) {
        return activeManager;
      }
      activeManager = modificationsManagerByTraceIndex[traceIndex];
      _ModificationsManager.activeManager()?.applyModificationsIfPresent();
    }
    const parsedTrace = traceModel.parsedTrace(traceIndex);
    if (!parsedTrace) {
      throw new Error("ModificationsManager was initialized without a corresponding trace data");
    }
    const traceBounds = parsedTrace.data.Meta.traceBounds;
    const newModificationsManager = new _ModificationsManager({
      parsedTrace,
      traceBounds,
      rawTraceEvents: parsedTrace.traceEvents,
      modifications: parsedTrace.metadata.modifications
    });
    modificationsManagerByTraceIndex[traceIndex] = newModificationsManager;
    activeManager = newModificationsManager;
    _ModificationsManager.activeManager()?.applyModificationsIfPresent();
    return this.activeManager();
  }
  constructor({ parsedTrace, traceBounds, modifications }) {
    super();
    this.#entriesFilter = new EntriesFilter(parsedTrace);
    this.#timelineBreadcrumbs = new TimelineComponents.Breadcrumbs.Breadcrumbs(traceBounds);
    this.#modifications = modifications || null;
    this.#parsedTrace = parsedTrace;
    this.#eventsSerializer = new Trace8.EventsSerializer.EventsSerializer();
    this.#annotationsHiddenSetting = Common2.Settings.Settings.instance().resolve(SettingsUI.TimelineSettings.annotationsHiddenSettingDescriptor);
    this.#overlayForAnnotation = /* @__PURE__ */ new Map();
  }
  getEntriesFilter() {
    return this.#entriesFilter;
  }
  getTimelineBreadcrumbs() {
    return this.#timelineBreadcrumbs;
  }
  deleteEmptyRangeAnnotations() {
    for (const annotation of this.#overlayForAnnotation.keys()) {
      if (annotation.type === "TIME_RANGE" && annotation.label.length === 0) {
        this.removeAnnotation(annotation);
      }
    }
  }
  /**
   * Stores the annotation and creates its overlay.
   * @returns the Overlay that gets created and associated with this annotation.
   */
  createAnnotation(newAnnotation, opts) {
    if (newAnnotation.type === "ENTRY_LABEL") {
      const overlay = this.#findLabelOverlayForEntry(newAnnotation.entry);
      if (overlay) {
        this.dispatchEvent(new AnnotationModifiedEvent(overlay, "EnterLabelEditState"));
        return overlay;
      }
    }
    if (!opts.loadedFromFile) {
      if (newAnnotation.type !== "TIME_RANGE") {
        this.#annotationsHiddenSetting.set(false);
      }
    }
    const newOverlay = this.#createOverlayFromAnnotation(newAnnotation);
    this.#overlayForAnnotation.set(newAnnotation, newOverlay);
    this.dispatchEvent(new AnnotationModifiedEvent(newOverlay, "Add", opts.muteAriaNotifications));
    return newOverlay;
  }
  linkAnnotationBetweenEntriesExists(entryFrom, entryTo) {
    for (const annotation of this.#overlayForAnnotation.keys()) {
      if (annotation.type === "ENTRIES_LINK" && (annotation.entryFrom === entryFrom && annotation.entryTo === entryTo || annotation.entryFrom === entryTo && annotation.entryTo === entryFrom)) {
        return true;
      }
    }
    return false;
  }
  #findLabelOverlayForEntry(entry) {
    for (const [annotation, overlay] of this.#overlayForAnnotation.entries()) {
      if (annotation.type === "ENTRY_LABEL" && annotation.entry === entry) {
        return overlay;
      }
    }
    return null;
  }
  bringEntryLabelForwardIfExists(entry) {
    const overlay = this.#findLabelOverlayForEntry(entry);
    if (overlay?.type === "ENTRY_LABEL") {
      this.dispatchEvent(new AnnotationModifiedEvent(overlay, "LabelBringForward"));
    }
  }
  #createOverlayFromAnnotation(annotation) {
    switch (annotation.type) {
      case "ENTRY_LABEL":
        return {
          type: "ENTRY_LABEL",
          entry: annotation.entry,
          label: annotation.label
        };
      case "TIME_RANGE":
        return {
          type: "TIME_RANGE",
          label: annotation.label,
          showDuration: true,
          bounds: annotation.bounds
        };
      case "ENTRIES_LINK":
        return {
          type: "ENTRIES_LINK",
          state: annotation.state,
          entryFrom: annotation.entryFrom,
          entryTo: annotation.entryTo
        };
      default:
        Platform3.assertNever(annotation, "Overlay for provided annotation cannot be created");
    }
  }
  removeAnnotation(removedAnnotation) {
    const overlayToRemove = this.#overlayForAnnotation.get(removedAnnotation);
    if (!overlayToRemove) {
      console.warn("Overlay for deleted Annotation does not exist", removedAnnotation);
      return;
    }
    this.#overlayForAnnotation.delete(removedAnnotation);
    this.dispatchEvent(new AnnotationModifiedEvent(overlayToRemove, "Remove"));
  }
  removeAnnotationOverlay(removedOverlay) {
    const annotationForRemovedOverlay = this.getAnnotationByOverlay(removedOverlay);
    if (!annotationForRemovedOverlay) {
      console.warn("Annotation for deleted Overlay does not exist", removedOverlay);
      return;
    }
    this.removeAnnotation(annotationForRemovedOverlay);
  }
  updateAnnotation(updatedAnnotation) {
    const overlay = this.#overlayForAnnotation.get(updatedAnnotation);
    if (overlay && isTimeRangeLabel(overlay) && Trace8.Types.File.isTimeRangeAnnotation(updatedAnnotation)) {
      overlay.label = updatedAnnotation.label;
      overlay.bounds = updatedAnnotation.bounds;
      this.dispatchEvent(new AnnotationModifiedEvent(overlay, "UpdateTimeRange"));
    } else if (overlay && isEntriesLink(overlay) && Trace8.Types.File.isEntriesLinkAnnotation(updatedAnnotation)) {
      overlay.state = updatedAnnotation.state;
      overlay.entryFrom = updatedAnnotation.entryFrom;
      overlay.entryTo = updatedAnnotation.entryTo;
      this.dispatchEvent(new AnnotationModifiedEvent(overlay, "UpdateLinkToEntry"));
    } else {
      console.error("Annotation could not be updated");
    }
  }
  updateAnnotationOverlay(updatedOverlay) {
    const annotationForUpdatedOverlay = this.getAnnotationByOverlay(updatedOverlay);
    if (!annotationForUpdatedOverlay) {
      console.warn("Annotation for updated Overlay does not exist");
      return;
    }
    if (updatedOverlay.type === "ENTRY_LABEL" && annotationForUpdatedOverlay.type === "ENTRY_LABEL" || updatedOverlay.type === "TIME_RANGE" && annotationForUpdatedOverlay.type === "TIME_RANGE") {
      this.#annotationsHiddenSetting.set(false);
      annotationForUpdatedOverlay.label = updatedOverlay.label;
      this.dispatchEvent(new AnnotationModifiedEvent(updatedOverlay, "UpdateLabel"));
    }
    if (updatedOverlay.type === "ENTRIES_LINK" && annotationForUpdatedOverlay.type === "ENTRIES_LINK") {
      this.#annotationsHiddenSetting.set(false);
      annotationForUpdatedOverlay.state = updatedOverlay.state;
    }
  }
  getAnnotationByOverlay(overlay) {
    for (const [annotation, currOverlay] of this.#overlayForAnnotation.entries()) {
      if (currOverlay === overlay) {
        return annotation;
      }
    }
    return null;
  }
  getOverlaybyAnnotation(annotation) {
    return this.#overlayForAnnotation.get(annotation) || null;
  }
  getAnnotations() {
    return [...this.#overlayForAnnotation.keys()];
  }
  getOverlays() {
    return [...this.#overlayForAnnotation.values()];
  }
  applyAnnotationsFromCache(opts) {
    this.#modifications = this.toJSON();
    this.#overlayForAnnotation.clear();
    this.#applyStoredAnnotations(this.#modifications.annotations, opts);
  }
  /**
   * Builds all modifications into a serializable object written into
   * the 'modifications' trace file metadata field.
   */
  toJSON() {
    const hiddenEntries = this.#entriesFilter.invisibleEntries().map((entry) => this.#eventsSerializer.keyForEvent(entry)).filter((entry) => entry !== null);
    const expandableEntries = this.#entriesFilter.expandableEntries().map((entry) => this.#eventsSerializer.keyForEvent(entry)).filter((entry) => entry !== null);
    this.#modifications = {
      entriesModifications: {
        hiddenEntries,
        expandableEntries
      },
      initialBreadcrumb: this.#timelineBreadcrumbs.initialBreadcrumb,
      annotations: this.#annotationsJSON()
    };
    return this.#modifications;
  }
  #annotationsJSON() {
    const annotations = this.getAnnotations();
    const entryLabelsSerialized = [];
    const labelledTimeRangesSerialized = [];
    const linksBetweenEntriesSerialized = [];
    for (let i = 0; i < annotations.length; i++) {
      const currAnnotation = annotations[i];
      if (Trace8.Types.File.isEntryLabelAnnotation(currAnnotation)) {
        const serializedEvent = this.#eventsSerializer.keyForEvent(currAnnotation.entry);
        if (serializedEvent) {
          entryLabelsSerialized.push({
            entry: serializedEvent,
            label: currAnnotation.label
          });
        }
      } else if (Trace8.Types.File.isTimeRangeAnnotation(currAnnotation)) {
        labelledTimeRangesSerialized.push({
          bounds: currAnnotation.bounds,
          label: currAnnotation.label
        });
      } else if (Trace8.Types.File.isEntriesLinkAnnotation(currAnnotation)) {
        if (currAnnotation.entryTo) {
          const serializedFromEvent = this.#eventsSerializer.keyForEvent(currAnnotation.entryFrom);
          const serializedToEvent = this.#eventsSerializer.keyForEvent(currAnnotation.entryTo);
          if (serializedFromEvent && serializedToEvent) {
            linksBetweenEntriesSerialized.push({
              entryFrom: serializedFromEvent,
              entryTo: serializedToEvent
            });
          }
        }
      }
    }
    return {
      entryLabels: entryLabelsSerialized,
      labelledTimeRanges: labelledTimeRangesSerialized,
      linksBetweenEntries: linksBetweenEntriesSerialized
    };
  }
  applyModificationsIfPresent() {
    if (!this.#modifications || !this.#modifications.annotations) {
      return;
    }
    const hiddenEntries = this.#modifications.entriesModifications.hiddenEntries;
    const expandableEntries = this.#modifications.entriesModifications.expandableEntries;
    this.#timelineBreadcrumbs.setInitialBreadcrumbFromLoadedModifications(this.#modifications.initialBreadcrumb);
    this.#applyEntriesFilterModifications(hiddenEntries, expandableEntries);
    this.#applyStoredAnnotations(this.#modifications.annotations, {
      muteAriaNotifications: false
    });
  }
  #applyStoredAnnotations(annotations, opts) {
    try {
      const entryLabels = annotations.entryLabels ?? [];
      entryLabels.forEach((entryLabel) => {
        this.createAnnotation(
          {
            type: "ENTRY_LABEL",
            entry: this.#eventsSerializer.eventForKey(entryLabel.entry, this.#parsedTrace),
            label: entryLabel.label
          },
          {
            loadedFromFile: true,
            muteAriaNotifications: opts.muteAriaNotifications
          }
        );
      });
      const timeRanges = annotations.labelledTimeRanges ?? [];
      timeRanges.forEach((timeRange) => {
        this.createAnnotation(
          {
            type: "TIME_RANGE",
            bounds: timeRange.bounds,
            label: timeRange.label
          },
          {
            loadedFromFile: true,
            muteAriaNotifications: opts.muteAriaNotifications
          }
        );
      });
      const linksBetweenEntries = annotations.linksBetweenEntries ?? [];
      linksBetweenEntries.forEach((linkBetweenEntries) => {
        this.createAnnotation(
          {
            type: "ENTRIES_LINK",
            state: Trace8.Types.File.EntriesLinkState.CONNECTED,
            entryFrom: this.#eventsSerializer.eventForKey(linkBetweenEntries.entryFrom, this.#parsedTrace),
            entryTo: this.#eventsSerializer.eventForKey(linkBetweenEntries.entryTo, this.#parsedTrace)
          },
          {
            loadedFromFile: true,
            muteAriaNotifications: opts.muteAriaNotifications
          }
        );
      });
    } catch (err) {
      console.warn("Failed to apply stored annotations", err);
    }
  }
  #applyEntriesFilterModifications(hiddenEntriesKeys, expandableEntriesKeys) {
    try {
      const hiddenEntries = hiddenEntriesKeys.map((key) => this.#eventsSerializer.eventForKey(key, this.#parsedTrace));
      const expandableEntries = expandableEntriesKeys.map((key) => this.#eventsSerializer.eventForKey(key, this.#parsedTrace));
      this.#entriesFilter.setHiddenAndExpandableEntries(hiddenEntries, expandableEntries);
    } catch (err) {
      console.warn("Failed to apply entriesFilter modifications", err);
      this.#entriesFilter.setHiddenAndExpandableEntries([], []);
    }
  }
};

// ../../front_end/panels/timeline/ThreadAppender.ts
import * as Utils2 from "./utils/utils.js";
var UIStrings7 = {
  /**
   * @description Text shown for an entry in the flame chart that matches an ignore list rule.
   * @example {/analytics\.js$} rule
   */
  onIgnoreList: "On ignore list ({rule})",
  /**
   * @description Header for the main thread track of a top-level frame in the timeline flame chart.
   * @example {example.com} PH1
   */
  mainS: "Main \u2014 {PH1}",
  /**
   * @description Header for the main thread track in the timeline flame chart.
   */
  main: "Main",
  /**
   * @description Header for a frame thread track in the timeline flame chart.
   * @example {https://example.com} PH1
   */
  frameS: "Frame \u2014 {PH1}",
  /**
   * @description Header for a dedicated worker thread track in the timeline flame chart.
   * @example {https://google.com} PH1
   */
  workerS: "`Worker` \u2014 {PH1}",
  /**
   * @description Header for a named dedicated worker thread track in the timeline flame chart.
   * @example {FormatterWorker} PH1
   * @example {https://google.com} PH2
   */
  workerSS: "`Worker`: {PH1} \u2014 {PH2}",
  /**
   * @description Header for an unnamed dedicated worker thread track in the timeline flame chart.
   */
  dedicatedWorker: "Dedicated `Worker`",
  /**
   * @description Generic header for a thread track in the timeline flame chart.
   * @example {1} PH1
   */
  threadS: "Thread {PH1}",
  /**
   * @description Header for the rasterizer thread track in the timeline flame chart.
   */
  raster: "Raster",
  /**
   * @description Header for the thread pool track in the timeline flame chart.
   */
  threadPool: "Thread pool",
  /**
   * @description Header for an indexed rasterizer thread track in the timeline flame chart.
   * @example {2} PH1
   */
  rasterizerThreadS: "Rasterizer thread {PH1}",
  /**
   * @description Header for an indexed thread pool worker track in the timeline flame chart.
   * @example {2} PH1
   */
  threadPoolThreadS: "Thread pool worker {PH1}"
};
var str_7 = i18n13.i18n.registerUIStrings("panels/timeline/ThreadAppender.ts", UIStrings7);
var i18nString7 = i18n13.i18n.getLocalizedString.bind(void 0, str_7);
var ThreadAppender = class {
  appenderName = "Thread";
  #colorGenerator;
  #compatibilityBuilder;
  #parsedTrace;
  #entries = [];
  #tree;
  #processId;
  #threadId;
  #threadDefaultName;
  #expanded = false;
  #headerAppended = false;
  threadType = Trace9.Handlers.Threads.ThreadType.MAIN_THREAD;
  isOnMainFrame;
  #showAllEventsEnabled = Common3.Settings.Settings.instance().resolve(SettingsUI2.TimelineSettings.timelineShowAllEventsSettingDescriptor).get();
  #url = "";
  #headerNestingLevel = null;
  constructor(compatibilityBuilder, parsedTrace, processId, threadId, threadName, type, entries, tree) {
    this.#compatibilityBuilder = compatibilityBuilder;
    this.#colorGenerator = new Common3.Color.Generator({ min: 30, max: 330, count: void 0 }, { min: 50, max: 80, count: 3 }, 85);
    this.#colorGenerator.setColorForID("", "#f2ecdc");
    this.#parsedTrace = parsedTrace;
    this.#processId = processId;
    this.#threadId = threadId;
    if (!entries || !tree) {
      throw new Error(`Could not find data for thread with id ${threadId} in process with id ${processId}`);
    }
    this.#entries = entries;
    this.#tree = tree;
    this.#threadDefaultName = threadName || i18nString7(UIStrings7.threadS, { PH1: threadId });
    this.isOnMainFrame = Boolean(this.#parsedTrace.data.Renderer?.processes.get(processId)?.isOnMainFrame);
    this.threadType = type;
    this.#url = this.#parsedTrace.data.Renderer?.processes.get(this.#processId)?.url || "";
  }
  processId() {
    return this.#processId;
  }
  threadId() {
    return this.#threadId;
  }
  /**
   * Appends into the flame chart data the data corresponding to the
   * this thread.
   * @param trackStartLevel the horizontal level of the flame chart events where
   * the track's events will start being appended.
   * @param expanded whether the track should be rendered expanded.
   * @returns the first available level to append more data after having
   * appended the track's events.
   */
  appendTrackAtLevel(trackStartLevel, expanded = false) {
    if (this.#entries.length === 0) {
      return trackStartLevel;
    }
    this.#expanded = expanded;
    return this.#appendTreeAtLevel(trackStartLevel);
  }
  setHeaderNestingLevel(level) {
    this.#headerNestingLevel = level;
  }
  /**
   * Track header is appended only if there are events visible on it.
   * Otherwise we don't append any track. So, instead of preemptively
   * appending a track before appending its events, we only do so once
   * we have detected that the track contains an event that is visible.
   */
  #ensureTrackHeaderAppended(trackStartLevel) {
    if (this.#headerAppended) {
      return;
    }
    if (this.threadType === Trace9.Handlers.Threads.ThreadType.RASTERIZER || this.threadType === Trace9.Handlers.Threads.ThreadType.THREAD_POOL) {
      this.#appendGroupedTrackHeaderAndTitle(trackStartLevel, this.threadType);
    } else {
      this.#appendTrackHeaderAtLevel(trackStartLevel);
    }
    this.#headerAppended = true;
  }
  setHeaderAppended(headerAppended) {
    this.#headerAppended = headerAppended;
  }
  headerAppended() {
    return this.#headerAppended;
  }
  /**
   * Adds into the flame chart data the header corresponding to this
   * thread. A header is added in the shape of a group in the flame
   * chart data. A group has a predefined style and a reference to the
   * definition of the legacy track (which should be removed in the
   * future).
   * @param currentLevel the flame chart level at which the header is
   * appended.
   */
  #appendTrackHeaderAtLevel(currentLevel) {
    const trackIsCollapsible = this.#entries.length > 0;
    const style = buildGroupStyle({
      shareHeaderLine: false,
      collapsible: trackIsCollapsible ? PerfUI7.FlameChart.GroupCollapsibleState.ALWAYS : PerfUI7.FlameChart.GroupCollapsibleState.NEVER
    });
    if (this.#headerNestingLevel !== null) {
      style.nestingLevel = this.#headerNestingLevel;
    }
    const visualLoggingName = this.#visualLoggingNameForThread();
    const group = buildTrackHeader(
      visualLoggingName,
      currentLevel,
      this.trackName(),
      style,
      /* selectable= */
      true,
      this.#expanded,
      /* showStackContextMenu= */
      true,
      this.trackName(),
      this.#url || void 0
    );
    this.#compatibilityBuilder.registerTrackForGroup(group, this);
  }
  #visualLoggingNameForThread() {
    switch (this.threadType) {
      case Trace9.Handlers.Threads.ThreadType.MAIN_THREAD:
        return this.isOnMainFrame ? "thread.main" /* THREAD_MAIN */ : "thread.frame" /* THREAD_FRAME */;
      case Trace9.Handlers.Threads.ThreadType.WORKER:
        return "thread.worker" /* THREAD_WORKER */;
      case Trace9.Handlers.Threads.ThreadType.RASTERIZER:
        return "thread.rasterizer" /* THREAD_RASTERIZER */;
      case Trace9.Handlers.Threads.ThreadType.OTHER:
        return "thread.other" /* THREAD_OTHER */;
      case Trace9.Handlers.Threads.ThreadType.CPU_PROFILE:
        return "thread.cpu-profile" /* THREAD_CPU_PROFILE */;
      case Trace9.Handlers.Threads.ThreadType.THREAD_POOL:
        return "thread.pool" /* THREAD_POOL */;
      default:
        return null;
    }
  }
  /**
   * Raster threads are rendered under a single header in the
   * flamechart. However, each thread has a unique title which needs to
   * be added to the flamechart data.
   */
  #appendGroupedTrackHeaderAndTitle(trackStartLevel, threadType) {
    const currentTrackCount = this.#compatibilityBuilder.getCurrentTrackCountForThreadType(threadType);
    if (currentTrackCount === 0) {
      const trackIsCollapsible = this.#entries.length > 0;
      const headerStyle = buildGroupStyle({
        shareHeaderLine: false,
        collapsible: trackIsCollapsible ? PerfUI7.FlameChart.GroupCollapsibleState.ALWAYS : PerfUI7.FlameChart.GroupCollapsibleState.NEVER
      });
      const headerGroup = buildTrackHeader(
        null,
        trackStartLevel,
        this.trackName(),
        headerStyle,
        /* selectable= */
        false,
        this.#expanded
      );
      this.#compatibilityBuilder.getFlameChartTimelineData().groups.push(headerGroup);
    }
    const titleStyle = buildGroupStyle({ padding: 2, nestingLevel: 1, collapsible: PerfUI7.FlameChart.GroupCollapsibleState.NEVER });
    const rasterizerTitle = this.threadType === Trace9.Handlers.Threads.ThreadType.RASTERIZER ? i18nString7(UIStrings7.rasterizerThreadS, { PH1: currentTrackCount + 1 }) : i18nString7(UIStrings7.threadPoolThreadS, { PH1: currentTrackCount + 1 });
    const visualLoggingName = this.#visualLoggingNameForThread();
    const titleGroup = buildTrackHeader(
      visualLoggingName,
      trackStartLevel,
      rasterizerTitle,
      titleStyle,
      /* selectable= */
      true,
      this.#expanded
    );
    this.#compatibilityBuilder.registerTrackForGroup(titleGroup, this);
  }
  trackName() {
    let threadTypeLabel = null;
    switch (this.threadType) {
      case Trace9.Handlers.Threads.ThreadType.MAIN_THREAD:
        threadTypeLabel = this.isOnMainFrame ? i18nString7(UIStrings7.mainS, { PH1: this.#url }) : i18nString7(UIStrings7.frameS, { PH1: this.#url });
        break;
      case Trace9.Handlers.Threads.ThreadType.CPU_PROFILE:
        threadTypeLabel = i18nString7(UIStrings7.main);
        break;
      case Trace9.Handlers.Threads.ThreadType.WORKER:
        threadTypeLabel = this.#buildNameForWorker();
        break;
      case Trace9.Handlers.Threads.ThreadType.RASTERIZER:
        threadTypeLabel = i18nString7(UIStrings7.raster);
        break;
      case Trace9.Handlers.Threads.ThreadType.THREAD_POOL:
        threadTypeLabel = i18nString7(UIStrings7.threadPool);
        break;
      case Trace9.Handlers.Threads.ThreadType.OTHER:
        break;
      default:
        return Platform4.assertNever(this.threadType, `Unknown thread type: ${this.threadType}`);
    }
    let suffix = "";
    if (this.#parsedTrace.data.Meta.traceIsGeneric) {
      suffix = suffix + ` (${this.threadId()})`;
    }
    return (threadTypeLabel || this.#threadDefaultName) + suffix;
  }
  getUrl() {
    return this.#url;
  }
  getEntries() {
    return this.#entries;
  }
  #buildNameForWorker() {
    const url = this.#parsedTrace.data.Renderer?.processes.get(this.#processId)?.url || "";
    const workerId = this.#parsedTrace.data.Workers.workerIdByThread.get(this.#threadId);
    const workerURL = workerId ? this.#parsedTrace.data.Workers.workerURLById.get(workerId) : url;
    let workerName = workerURL ? i18nString7(UIStrings7.workerS, { PH1: workerURL }) : i18nString7(UIStrings7.dedicatedWorker);
    const workerTarget = workerId !== void 0 && SDK.TargetManager.TargetManager.instance().targetById(workerId);
    if (workerTarget) {
      workerName = i18nString7(UIStrings7.workerSS, { PH1: workerTarget.name(), PH2: url });
    }
    return workerName;
  }
  /**
   * Adds into the flame chart data the entries of this thread, which
   * includes trace events and JS calls.
   * @param currentLevel the flame chart level from which entries will
   * be appended.
   * @returns the next level after the last occupied by the appended
   * entries (the first available level to append more data).
   */
  #appendTreeAtLevel(trackStartLevel) {
    return this.#appendNodesAtLevel(this.#tree.roots, trackStartLevel);
  }
  /**
   * Traverses the trees formed by the provided nodes in breadth first
   * fashion and appends each node's entry on each iteration. As each
   * entry is handled, a check for the its visibility or if it's ignore
   * listed is done before appending.
   */
  #appendNodesAtLevel(nodes, startingLevel, parentIsIgnoredListed = false) {
    const invisibleEntries = ModificationsManager.activeManager()?.getEntriesFilter().invisibleEntries() ?? [];
    let maxDepthInTree = startingLevel;
    for (const node of nodes) {
      let nextLevel = startingLevel;
      const entry = node.entry;
      const entryIsIgnoreListed = Utils2.IgnoreList.isIgnoreListedEntry(entry);
      const entryIsVisible = !invisibleEntries.includes(entry) && (entryIsVisibleInTimeline(entry, this.#parsedTrace) || this.#showAllEventsEnabled);
      const skipEventDueToIgnoreListing = entryIsIgnoreListed && parentIsIgnoredListed;
      if (entryIsVisible && !skipEventDueToIgnoreListing) {
        this.#appendEntryAtLevel(entry, startingLevel);
        nextLevel++;
      }
      const depthInChildTree = this.#appendNodesAtLevel(node.children, nextLevel, entryIsIgnoreListed);
      maxDepthInTree = Math.max(depthInChildTree, maxDepthInTree);
    }
    return maxDepthInTree;
  }
  #appendEntryAtLevel(entry, level) {
    this.#ensureTrackHeaderAppended(level);
    const index = this.#compatibilityBuilder.appendEventAtLevel(entry, level, this);
    this.#addDecorationsToEntry(entry, index);
  }
  #addDecorationsToEntry(entry, index) {
    const flameChartData = this.#compatibilityBuilder.getFlameChartTimelineData();
    if (ModificationsManager.activeManager()?.getEntriesFilter().isEntryExpandable(entry)) {
      addDecorationToEvent(
        flameChartData,
        index,
        { type: PerfUI7.FlameChart.FlameChartDecorationType.HIDDEN_DESCENDANTS_ARROW }
      );
    }
    const warnings = this.#parsedTrace.data.Warnings.perEvent.get(entry);
    if (!warnings) {
      return;
    }
    addDecorationToEvent(flameChartData, index, { type: PerfUI7.FlameChart.FlameChartDecorationType.WARNING_TRIANGLE });
    if (!warnings.includes("LONG_TASK")) {
      return;
    }
    addDecorationToEvent(flameChartData, index, {
      type: PerfUI7.FlameChart.FlameChartDecorationType.CANDY,
      startAtTime: Trace9.Handlers.ModelHandlers.Warnings.LONG_MAIN_THREAD_TASK_THRESHOLD
    });
  }
  /*
    ------------------------------------------------------------------------------------
     The following methods  are invoked by the flame chart renderer to query features about
     events on rendering.
    ------------------------------------------------------------------------------------
  */
  /**
   * Gets the color an event added by this appender should be rendered with.
   */
  colorForEvent(event) {
    if (this.#parsedTrace.data.Meta.traceIsGeneric) {
      return event.name ? `hsl(${Platform4.StringUtilities.hashCode(event.name) % 300 + 30}, 40%, 70%)` : "#ccc";
    }
    if (Trace9.Types.Events.isProfileCall(event)) {
      if (event.callFrame.functionName === "(idle)") {
        return categoryColorValue(Trace9.Styles.getCategoryStyles().idle);
      }
      if (event.callFrame.functionName === "(program)") {
        return categoryColorValue(Trace9.Styles.getCategoryStyles().other);
      }
      if (event.callFrame.scriptId === "0") {
        return categoryColorValue(Trace9.Styles.getCategoryStyles().scripting);
      }
      return this.#colorGenerator.colorForID(event.callFrame.url);
    }
    const eventStyles = Trace9.Styles.getEventStyle(event.name);
    if (eventStyles) {
      return categoryColorValue(eventStyles.category);
    }
    return categoryColorValue(Trace9.Styles.getCategoryStyles().other);
  }
  /**
   * Gets the title an event added by this appender should be rendered with.
   */
  titleForEvent(entry) {
    if (Utils2.IgnoreList.isIgnoreListedEntry(entry)) {
      const rule = Utils2.IgnoreList.getIgnoredReasonString(entry);
      return i18nString7(UIStrings7.onIgnoreList, { rule });
    }
    return Trace9.Name.forEntry(entry, this.#parsedTrace);
  }
  setPopoverInfo(event, info) {
    if (Trace9.Types.Events.isParseHTML(event)) {
      const startLine = event.args["beginData"]["startLine"];
      const endLine = event.args["endData"]?.["endLine"];
      const eventURL = event.args["beginData"]["url"];
      const url = Bindings.ResourceUtils.displayNameForURL(eventURL);
      const range = endLine !== -1 || endLine === startLine ? `${startLine}...${endLine}` : startLine;
      info.title += ` - ${url} [${range}]`;
    }
    const selfTime = this.#parsedTrace.data.Renderer.entryToNode.get(event)?.selfTime;
    info.formattedTime = getDurationString(event.dur, selfTime);
  }
};
function categoryColorValue(category) {
  return ThemeSupport9.ThemeSupport.instance().getComputedValue(category.cssVariable);
}

// ../../front_end/panels/timeline/TimelineFlameChartDataProvider.ts
var TimelineFlameChartDataProvider_exports = {};
__export(TimelineFlameChartDataProvider_exports, {
  EntryType: () => EntryType,
  Events: () => Events,
  InstantEventVisibleDurationMs: () => InstantEventVisibleDurationMs,
  TimelineFlameChartDataProvider: () => TimelineFlameChartDataProvider
});
import * as Common17 from "../../core/common/common.js";
import * as i18n52 from "../../core/i18n/i18n.js";
import * as Root4 from "../../core/root/root.js";
import * as AIAssistance3 from "../../models/ai_assistance/ai_assistance.js";
import * as Trace35 from "../../models/trace/trace.js";
import * as SourceMapsResolver7 from "../../models/trace_source_maps_resolver/trace_source_maps_resolver.js";
import * as Workspace6 from "../../models/workspace/workspace.js";
import * as PerfUI16 from "../../ui/legacy/components/perf_ui/perf_ui.js";
import * as UI18 from "../../ui/legacy/legacy.js";
import * as ThemeSupport23 from "../../ui/legacy/theme_support/theme_support.js";
import { html as html16 } from "../../ui/lit/lit.js";

// ../../front_end/panels/timeline/Initiators.ts
var Initiators_exports = {};
__export(Initiators_exports, {
  initiatorsDataToDraw: () => initiatorsDataToDraw,
  initiatorsDataToDrawForNetwork: () => initiatorsDataToDrawForNetwork
});
import * as Trace10 from "../../models/trace/trace.js";
var MAX_PREDECESSOR_INITIATOR_LIMIT = 10;
function initiatorsDataToDraw(parsedTrace, selectedEvent, hiddenEntries, expandableEntries) {
  const initiatorsData = [
    ...findInitiatorDataPredecessors(parsedTrace, selectedEvent),
    ...findInitiatorDataDirectSuccessors(selectedEvent, parsedTrace.data.Initiators.initiatorToEvents)
  ];
  initiatorsData.forEach(
    (initiatorData) => getClosestVisibleInitiatorEntriesAncestors(initiatorData, expandableEntries, hiddenEntries, parsedTrace)
  );
  return initiatorsData;
}
function initiatorsDataToDrawForNetwork(parsedTrace, selectedEvent) {
  return findInitiatorDataPredecessors(parsedTrace, selectedEvent);
}
function findInitiatorDataPredecessors(parsedTrace, selectedEvent) {
  const initiatorsData = [];
  let currentEvent = selectedEvent;
  const visited = /* @__PURE__ */ new Set();
  visited.add(currentEvent);
  while (currentEvent && initiatorsData.length < MAX_PREDECESSOR_INITIATOR_LIMIT) {
    const currentInitiator = Trace10.Types.Events.isSyntheticNetworkRequest(currentEvent) ? Trace10.Extras.Initiators.getNetworkInitiator(parsedTrace.data, currentEvent) : parsedTrace.data.Initiators.eventToInitiator.get(currentEvent);
    if (currentInitiator) {
      if (visited.has(currentInitiator)) {
        break;
      }
      initiatorsData.push({ event: currentEvent, initiator: currentInitiator });
      currentEvent = currentInitiator;
      visited.add(currentEvent);
      continue;
    }
    const nodeForCurrentEvent = parsedTrace.data.Renderer.entryToNode.get(currentEvent);
    if (!nodeForCurrentEvent) {
      currentEvent = null;
      break;
    }
    currentEvent = nodeForCurrentEvent.parent?.entry || null;
  }
  return initiatorsData;
}
function findInitiatorDataDirectSuccessors(selectedEvent, initiatorToEvents) {
  const initiatorsData = [];
  const eventsInitiatedByCurrent = initiatorToEvents.get(selectedEvent);
  if (eventsInitiatedByCurrent) {
    eventsInitiatedByCurrent.forEach((event) => {
      initiatorsData.push({ event, initiator: selectedEvent });
    });
  }
  return initiatorsData;
}
function getClosestVisibleInitiatorEntriesAncestors(initiatorData, expandableEntries, hiddenEntries, parsedTrace) {
  if (hiddenEntries.includes(initiatorData.event)) {
    let nextParent = parsedTrace.data.Renderer.entryToNode.get(initiatorData.event)?.parent;
    while (nextParent?.entry && !expandableEntries.includes(nextParent?.entry)) {
      nextParent = nextParent.parent ?? void 0;
    }
    initiatorData.event = nextParent?.entry ?? initiatorData.event;
    initiatorData.isEntryHidden = true;
  }
  if (hiddenEntries.includes(initiatorData.initiator)) {
    let nextParent = parsedTrace.data.Renderer.entryToNode.get(initiatorData.initiator)?.parent;
    while (nextParent?.entry && !expandableEntries.includes(nextParent?.entry)) {
      nextParent = nextParent.parent ?? void 0;
    }
    initiatorData.initiator = nextParent?.entry ?? initiatorData.initiator;
    initiatorData.isInitiatorHidden = true;
  }
  return initiatorData;
}

// gen/front_end/panels/timeline/timelineFlamechartPopover.css.js
var timelineFlamechartPopover_css_default = `/*
 * Copyright 2015 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  .timeline-flamechart-popover {
    overflow: hidden;
    /* extend padding into the parent element to avoid clipping the focus-visible outline. */
    padding: var(--sys-size-3);
    margin: calc(-1 * var(--sys-size-3));
  }

  .timeline-flamechart-popover devtools-widget {
    margin-top: var(--sys-size-5);
  }

  .timeline-flamechart-popover span {
    margin-right: var(--sys-size-3);
  }

  .timeline-flamechart-popover span.popoverinfo-time {
    color: var(--sys-color-green);
  }

  .timeline-flamechart-popover span.popoverinfo-warning {
    color: var(--sys-color-error);
  }

  .timeline-flamechart-popover span.popoverinfo-url-path,
  .timeline-flamechart-popover span.popoverinfo-url-origin {
    color: var(--sys-color-token-subtle);
    font-size: var(--sys-typescale-body5-size);
    white-space: normal;
    word-break: break-all;
  }

  .timeline-flamechart-popover span.popoverinfo-url-origin {
    font-style: italic;
  }

  .timeline-flamechart-popover span.popoverinfo-warning * {
    color: inherit;
  }

  .layout-shift-viz {
    position: relative;
    margin: var(--sys-size-8) var(--sys-size-5);
    outline: var(--sys-size-1) solid var(--sys-color-divider);
  }

  .layout-shift-viz-rect {
    outline:
      var(--sys-size-1) solid color-mix(in srgb, var(--sys-color-inverse-surface) 20%, var(--app-color-rendering));
    background-color: color-mix(in srgb, transparent 50%, var(--app-color-rendering-children));
    position: absolute;
    z-index: 100;
  }

  .layout-shift-viz > img {
    position: absolute;
    top: 0;
    left: 0;
  }
}

/*# sourceURL=${import.meta.resolve("./timelineFlamechartPopover.css")} */`;

// ../../front_end/panels/timeline/TimelineFlameChartView.ts
var TimelineFlameChartView_exports = {};
__export(TimelineFlameChartView_exports, {
  ColorBy: () => ColorBy,
  DEFAULT_VIEW: () => DEFAULT_VIEW11,
  Events: () => Events4,
  FlameChartStyle: () => FlameChartStyle,
  SORT_ORDER_PAGE_LOAD_MARKERS: () => SORT_ORDER_PAGE_LOAD_MARKERS,
  Selection: () => Selection,
  TimelineFlameChartMarker: () => TimelineFlameChartMarker,
  TimelineFlameChartView: () => TimelineFlameChartView,
  groupForLevel: () => groupForLevel
});
import * as Common16 from "../../core/common/common.js";
import * as i18n50 from "../../core/i18n/i18n.js";
import * as Platform16 from "../../core/platform/platform.js";
import * as SDK14 from "../../core/sdk/sdk.js";
import * as AIAssistance2 from "../../models/ai_assistance/ai_assistance.js";
import * as CommentManager3 from "../../models/comment_manager/comment_manager.js";
import * as CrUXManager3 from "../../models/crux-manager/crux-manager.js";
import * as Trace34 from "../../models/trace/trace.js";
import * as Workspace5 from "../../models/workspace/workspace.js";
import * as TraceBounds15 from "../../services/trace_bounds/trace_bounds.js";
import * as PerfUI15 from "../../ui/legacy/components/perf_ui/perf_ui.js";
import * as UI17 from "../../ui/legacy/legacy.js";
import { Directives as Directives10, html as html15, render as render13 } from "../../ui/lit/lit.js";
import * as VisualLogging12 from "../../ui/visual_logging/visual_logging.js";
import * as TimelineInsights2 from "./components/insights/insights.js";

// ../../front_end/panels/timeline/CountersGraph.ts
var CountersGraph_exports = {};
__export(CountersGraph_exports, {
  Calculator: () => Calculator,
  Counter: () => Counter,
  CountersGraph: () => CountersGraph,
  DEFAULT_VIEW: () => DEFAULT_VIEW
});
import "../../ui/legacy/legacy.js";
import * as Common4 from "../../core/common/common.js";
import * as i18n15 from "../../core/i18n/i18n.js";
import * as Platform5 from "../../core/platform/platform.js";
import * as Trace11 from "../../models/trace/trace.js";
import * as TraceBounds3 from "../../services/trace_bounds/trace_bounds.js";
import * as PerfUI8 from "../../ui/legacy/components/perf_ui/perf_ui.js";
import * as UI2 from "../../ui/legacy/legacy.js";
import { Directives, html, render } from "../../ui/lit/lit.js";
import * as SettingUIRegistration from "../../ui/settings/settings.js";
var { bindToSetting } = UI2.UIUtils;
var { ref, styleMap } = Directives;
var UIStrings8 = {
  /**
   * @description Label for the JS heap counter in the counters graph of the Performance panel.
   */
  jsHeap: "JS heap",
  /**
   * @description Label for the documents counter in the counters graph of the Performance panel.
   */
  documents: "Documents",
  /**
   * @description Label for the DOM nodes counter in the counters graph of the Performance panel.
   */
  nodes: "Nodes",
  /**
   * @description Label for the event listeners counter in the counters graph of the Performance panel.
   */
  listeners: "Listeners",
  /**
   * @description Label for the GPU memory counter in the counters graph of the Performance panel.
   */
  gpuMemory: "GPU memory",
  /**
   * @description Label for a counter checkbox with its min-max value range in the Performance panel.
   * @example {JS heap} PH1
   * @example {704 kB} PH2
   * @example {5.5 MB} PH3
   */
  counterRange: "{PH1} [{PH2}\xA0\u2013\xA0{PH3}]",
  /**
   * @description Current value text for a counter at the hovered timestamp in the Performance panel.
   * @example {JS heap} PH1
   * @example {1.5 MB} PH2
   */
  counterCurrentValue: "{PH1}: {PH2}",
  /**
   * @description Message displayed when no memory usage data is found in the counters graph of the Performance panel.
   */
  noEventsFound: "No memory usage data found within selected events"
};
var str_8 = i18n15.i18n.registerUIStrings("panels/timeline/CountersGraph.ts", UIStrings8);
var i18nString8 = i18n15.i18n.getLocalizedString.bind(void 0, str_8);
var DEFAULT_CANVAS_WIDTH = 300;
var DEFAULT_CANVAS_HEIGHT = 150;
var VERTICAL_PADDING = 10;
function createCounterColors(graphColor) {
  const parsedColor = Common4.Color.parse(graphColor);
  return {
    graph: graphColor,
    filter: parsedColor?.setAlpha(0.5).asString(Common4.Color.Format.RGBA) ?? null,
    limit: parsedColor?.setAlpha(0.3).asString(Common4.Color.Format.RGBA) ?? null
  };
}
var COUNTER_COLORS = {
  jsHeapSizeUsed: createCounterColors("hsl(220, 90%, 43%)"),
  documents: createCounterColors("hsl(0, 90%, 43%)"),
  nodes: createCounterColors("hsl(120, 90%, 43%)"),
  jsEventListeners: createCounterColors("hsl(38, 90%, 43%)"),
  gpuMemoryUsedKB: createCounterColors("hsl(300, 90%, 43%)")
};
var lastDrawnCanvasState = /* @__PURE__ */ new WeakMap();
var graphContainers = /* @__PURE__ */ new WeakMap();
function isSameDrawnCanvasState(prev, input, canvasWidth, canvasHeight, dpr) {
  if (!prev || prev.width !== canvasWidth || prev.height !== canvasHeight || prev.dpr !== dpr || prev.windowMin !== input.windowMin || prev.windowMax !== input.windowMax || prev.counters.length !== input.counters.length) {
    return false;
  }
  for (let i = 0; i < input.counters.length; ++i) {
    const a = prev.counters[i];
    const b = input.counters[i];
    if (a.id !== b.id || a.visible !== b.visible || a.times !== b.series?.times || a.timesLength !== (b.series?.times.length ?? 0) || a.values !== b.series?.values || a.minimumIndex !== b.series?.minimumIndex || a.maximumIndex !== b.series?.maximumIndex || a.minValue !== b.series?.minValue || a.maxValue !== b.series?.maxValue || a.limitValue !== b.series?.limitValue) {
      return false;
    }
  }
  return true;
}
function calculateDividerPositions(windowMin, windowMax, zeroTime, canvasWidth) {
  if (canvasWidth <= 0 || windowMax <= windowMin) {
    return [];
  }
  const calculator = new Calculator();
  calculator.setZeroTime(zeroTime);
  calculator.setWindow(windowMin, windowMax);
  calculator.setDisplayWidth(canvasWidth);
  const clientWidth = calculator.computePosition(calculator.maximumBoundary());
  if (!clientWidth || !Number.isFinite(clientWidth)) {
    return [];
  }
  const { offsets } = PerfUI8.TimelineGrid.TimelineGrid.calculateGridOffsets(calculator);
  return offsets.map((offset) => 100 * offset.position / clientWidth);
}
function calculateMarkerPosition(counter, input, cssWidth, canvasHeight, dpr) {
  const series = counter.series;
  const height = canvasHeight - 2 * VERTICAL_PADDING;
  if (!counter.visible || !series || input.hoveredTime === null || counter.hoveredValue === null || height <= 0 || input.windowMax <= input.windowMin || input.hoveredTime < input.windowMin || input.hoveredTime > input.windowMax) {
    return null;
  }
  const rawX = (input.hoveredTime - input.windowMin) / (input.windowMax - input.windowMin) * cssWidth;
  const x = Math.round(rawX * 1e3) / 1e3;
  const maxYRange = series.maxValue - series.minValue;
  const yFactor = maxYRange ? height / maxYRange : 1;
  const y = Math.round(VERTICAL_PADDING + height - (counter.hoveredValue - series.minValue) * yFactor) / dpr;
  return { x, y };
}
function drawCountersCanvas(canvas, input, canvasWidth, canvasHeight, dpr) {
  if (isSameDrawnCanvasState(lastDrawnCanvasState.get(canvas), input, canvasWidth, canvasHeight, dpr)) {
    return;
  }
  lastDrawnCanvasState.set(canvas, {
    width: canvasWidth,
    height: canvasHeight,
    dpr,
    windowMin: input.windowMin,
    windowMax: input.windowMax,
    counters: input.counters.map((c) => ({
      id: c.id,
      visible: c.visible,
      times: c.series?.times,
      timesLength: c.series?.times.length ?? 0,
      values: c.series?.values,
      minimumIndex: c.series?.minimumIndex,
      maximumIndex: c.series?.maximumIndex,
      minValue: c.series?.minValue,
      maxValue: c.series?.maxValue,
      limitValue: c.series?.limitValue
    }))
  });
  if (canvas.width !== canvasWidth) {
    canvas.width = canvasWidth;
  }
  if (canvas.height !== canvasHeight) {
    canvas.height = canvasHeight;
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Unable to get canvas context");
  }
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const height = canvasHeight - 2 * VERTICAL_PADDING;
  if (height <= 0) {
    return;
  }
  const span = input.windowMax - input.windowMin;
  const xFactor = span > 0 ? canvasWidth / span : 0;
  for (const counter of input.counters) {
    const series = counter.series;
    if (!counter.visible || !series || !series.values.length) {
      continue;
    }
    const colors = COUNTER_COLORS[counter.id];
    const maxYRange = series.maxValue - series.minValue;
    const yFactor = maxYRange ? height / maxYRange : 1;
    const toY = (value) => Math.round(VERTICAL_PADDING + height - (value - series.minValue) * yFactor);
    ctx.save();
    ctx.lineWidth = dpr;
    if (ctx.lineWidth % 2) {
      ctx.translate(0.5, 0.5);
    }
    ctx.beginPath();
    let currentValue = series.values[series.minimumIndex];
    let currentY = toY(currentValue);
    ctx.moveTo(0, currentY);
    if (span > 0) {
      for (let i = series.minimumIndex + 1; i <= series.maximumIndex; i++) {
        const x = Math.round(xFactor * (series.times[i] - input.windowMin));
        ctx.lineTo(x, currentY);
        const nextValue = series.values[i];
        if (nextValue !== void 0) {
          currentValue = nextValue;
        }
        currentY = toY(currentValue);
        ctx.lineTo(x, currentY);
      }
    }
    ctx.lineTo(canvasWidth, currentY);
    ctx.strokeStyle = colors.graph;
    ctx.stroke();
    if (series.limitValue) {
      const limitLineY = toY(series.limitValue);
      ctx.moveTo(0, limitLineY);
      ctx.lineTo(canvasWidth, limitLineY);
      if (colors.limit) {
        ctx.strokeStyle = colors.limit;
      }
      ctx.stroke();
    }
    ctx.closePath();
    ctx.restore();
  }
}
var DEFAULT_VIEW = (input, _output, target) => {
  const xToTime = (event) => {
    const container2 = event.currentTarget;
    const width = container2.clientWidth;
    if (width <= 0 || input.windowMax <= input.windowMin) {
      return null;
    }
    const x = event.x - container2.getBoundingClientRect().left;
    return input.windowMin + x / width * (input.windowMax - input.windowMin);
  };
  const handleMouseMove = (event) => {
    const time = xToTime(event);
    if (time !== null) {
      input.onHoverTime(time);
    }
  };
  const handleClick = (event) => {
    const time = xToTime(event);
    if (time !== null) {
      input.onSelectTime(time);
    }
  };
  const getSize = (el) => ({
    width: el?.clientWidth || DEFAULT_CANVAS_WIDTH,
    height: el?.clientHeight || DEFAULT_CANVAS_HEIGHT
  });
  const existingContainer = graphContainers.get(target);
  let size = getSize(existingContainer?.isConnected ? existingContainer : void 0);
  let container;
  let canvas;
  for (let pass = 0; pass < 2; ++pass) {
    const cssWidth = size.width;
    const cssHeight = size.height;
    const dpr = window.devicePixelRatio;
    const canvasWidth = cssWidth * dpr;
    const canvasHeight = cssHeight * dpr;
    const dividerPositions = calculateDividerPositions(input.windowMin, input.windowMax, input.zeroTime, canvasWidth);
    render(html`
      <div id="timeline-counters-resizer" class="hbox timeline-memory-header">
        <devtools-toolbar class="timeline-memory-toolbar">
          ${input.counters.map((counter) => {
      const colors = COUNTER_COLORS[counter.id];
      return html`
              <devtools-checkbox
                title=${counter.label}
                aria-label=${counter.label}
                style=${styleMap({
        backgroundColor: colors.filter ?? void 0,
        borderColor: colors.filter ? "transparent" : void 0
      })}
                ${bindToSetting(counter.setting)}
                @change=${input.onCounterGraphToggle}
              >${counter.label}</devtools-checkbox>
            `;
    })}
        </devtools-toolbar>
      </div>
      <div class="vbox flex-auto">
        <div
          id="memory-graphs-canvas-container"
          class="vbox flex-auto"
          ${ref((el) => {
      container = el instanceof HTMLElement ? el : void 0;
      if (container) {
        graphContainers.set(target, container);
      } else {
        graphContainers.delete(target);
      }
    })}
          @mouseover=${handleMouseMove}
          @mousemove=${handleMouseMove}
          @mouseleave=${input.onHoverEnd}
          @click=${handleClick}
        >
          <canvas
            id="memory-counters-graph"
            ${ref((el) => {
      canvas = el instanceof HTMLCanvasElement ? el : void 0;
    })}
          ></canvas>
          <div class="no-events-found" ?hidden=${!input.showNoEventsMessage}>
            <p>${i18nString8(UIStrings8.noEventsFound)}</p>
          </div>
          <div class="resources-dividers">
            ${dividerPositions.map((position) => html`
              <div class="resources-divider" style=${styleMap({ left: `${position}%` })}></div>
            `)}
          </div>
          ${input.counters.map((counter) => {
      const colors = COUNTER_COLORS[counter.id];
      const markerPosition = calculateMarkerPosition(counter, input, cssWidth, canvasHeight, dpr);
      return html`
              <div
                class="memory-counter-marker"
                ?hidden=${!markerPosition}
                style=${styleMap({
        backgroundColor: colors.graph,
        left: markerPosition ? `${markerPosition.x}px` : void 0,
        top: markerPosition ? `${markerPosition.y}px` : void 0
      })}
              ></div>
            `;
    })}
        </div>
        <div id="counter-values-bar">
          ${input.counters.map((counter) => html`
            <span
              class="memory-counter-value"
              ?hidden=${!counter.visible}
              style=${styleMap({ color: COUNTER_COLORS[counter.id].graph })}
            >${counter.currentValueText}</span>
          `)}
        </div>
      </div>
    `, target, {
      container: {
        attributes: { id: "memory-graphs-container" }
      }
    });
    const measuredSize = getSize(container);
    if (existingContainer || measuredSize.width === size.width && measuredSize.height === size.height) {
      break;
    }
    size = measuredSize;
  }
  if (canvas) {
    const dpr = window.devicePixelRatio;
    drawCountersCanvas(canvas, input, size.width * dpr, size.height * dpr, dpr);
  }
};
var CounterState = class {
  id;
  counter;
  formatter;
  setting;
  counterName;
  label;
  series = null;
  currentValueText = "";
  hoveredValue = null;
  constructor(id, title, setting, counter, formatter) {
    this.id = id;
    this.counter = counter;
    this.formatter = formatter;
    this.setting = setting;
    this.counterName = title;
    this.label = title;
  }
  reset() {
    this.label = this.counterName;
    this.series = null;
    this.clearCurrentValue();
  }
  updateSeries(windowMin, windowMax) {
    if (!this.counter.values.length) {
      this.series = null;
      return;
    }
    this.counter.calculateVisibleIndexes(windowMin, windowMax);
    const bounds = this.counter.calculateBounds();
    this.label = i18nString8(UIStrings8.counterRange, {
      PH1: this.counterName,
      PH2: this.formatter(bounds.min),
      PH3: this.formatter(bounds.max)
    });
    this.series = {
      times: this.counter.times,
      values: this.counter.values,
      minimumIndex: this.counter.minimumIndex,
      maximumIndex: this.counter.maximumIndex,
      minValue: bounds.min,
      maxValue: bounds.max,
      limitValue: this.counter.limitValue
    };
  }
  updateCurrentValue(time) {
    if (!this.visible() || !this.series) {
      this.clearCurrentValue();
      return;
    }
    const index = this.counter.recordIndexAtTime(time);
    const rawValue = this.counter.values[index];
    this.currentValueText = i18nString8(UIStrings8.counterCurrentValue, { PH1: this.counterName, PH2: this.formatter(rawValue) });
    this.hoveredValue = rawValue;
  }
  clearCurrentValue() {
    this.currentValueText = "";
    this.hoveredValue = null;
  }
  visible() {
    return this.setting.get();
  }
};
var CountersGraph = class extends UI2.Widget.VBox {
  #view;
  delegate;
  #counterStates = [];
  #countersByName = /* @__PURE__ */ new Map();
  #parsedTrace = null;
  #events = null;
  #windowMin = 0;
  #windowMax = 0;
  #zeroTime = 0;
  #hoveredTime = null;
  #onTraceBoundsChangeBound = this.#onTraceBoundsChange.bind(this);
  #showNoEventsMessage = false;
  #needsSeriesUpdate = true;
  #defaultNumberFormatter;
  constructor(elementOrDelegate, delegateOrView, view = DEFAULT_VIEW) {
    const isElement = elementOrDelegate instanceof HTMLElement || elementOrDelegate === void 0;
    super(isElement ? elementOrDelegate : void 0);
    this.#view = typeof delegateOrView === "function" ? delegateOrView : view;
    const delegate = isElement ? typeof delegateOrView === "function" ? void 0 : delegateOrView : elementOrDelegate;
    this.#defaultNumberFormatter = new Intl.NumberFormat(
      i18n15.DevToolsLocale.DevToolsLocale.instance().locale
    );
    this.delegate = delegate;
    this.#createCounter(
      "jsHeapSizeUsed",
      i18nString8(UIStrings8.jsHeap),
      Common4.Settings.Settings.instance().resolve(
        SettingUIRegistration.TimelineSettings.timelineCountersGraphJsHeapSizeUsedSettingDescriptor
      ),
      i18n15.ByteUtilities.bytesToString
    );
    this.#createCounter(
      "documents",
      i18nString8(UIStrings8.documents),
      Common4.Settings.Settings.instance().resolve(
        SettingUIRegistration.TimelineSettings.timelineCountersGraphDocumentsSettingDescriptor
      )
    );
    this.#createCounter(
      "nodes",
      i18nString8(UIStrings8.nodes),
      Common4.Settings.Settings.instance().resolve(
        SettingUIRegistration.TimelineSettings.timelineCountersGraphNodesSettingDescriptor
      )
    );
    this.#createCounter(
      "jsEventListeners",
      i18nString8(UIStrings8.listeners),
      Common4.Settings.Settings.instance().resolve(
        SettingUIRegistration.TimelineSettings.timelineCountersGraphJsEventListenersSettingDescriptor
      )
    );
    this.#createCounter(
      "gpuMemoryUsedKB",
      i18nString8(UIStrings8.gpuMemory),
      Common4.Settings.Settings.instance().resolve(
        SettingUIRegistration.TimelineSettings.timelineCountersGraphGpuMemoryUsedKbSettingDescriptor
      ),
      i18n15.ByteUtilities.bytesToString
    );
    TraceBounds3.TraceBounds.onChange(this.#onTraceBoundsChangeBound);
  }
  wasShown() {
    super.wasShown();
    this.#needsSeriesUpdate = true;
    this.requestUpdate();
  }
  onResize() {
    this.requestUpdate();
  }
  #onTraceBoundsChange(event) {
    if (event.updateType === "RESET" || event.updateType === "VISIBLE_WINDOW") {
      const newWindow = event.state.milli.timelineTraceWindow;
      this.#windowMin = newWindow.min;
      this.#windowMax = newWindow.max;
      this.#needsSeriesUpdate = true;
      this.requestUpdate();
    }
  }
  set model(data) {
    if (this.#parsedTrace === data.parsedTrace && this.#events === data.events) {
      return;
    }
    this.setModel(data.parsedTrace, data.events);
  }
  setModel(parsedTrace, events) {
    this.#parsedTrace = parsedTrace;
    this.#events = events;
    this.#hoveredTime = null;
    if (!events || !parsedTrace) {
      return;
    }
    this.#zeroTime = Trace11.Helpers.Timing.traceWindowMilliSeconds(parsedTrace.data.Meta.traceBounds).min;
    for (const counterState of this.#counterStates) {
      counterState.counter.reset();
      counterState.reset();
    }
    this.#needsSeriesUpdate = true;
    this.requestUpdate();
    let counterEventsFound = 0;
    for (let i = 0; i < events.length; ++i) {
      const event = events[i];
      if (!Trace11.Types.Events.isUpdateCounters(event)) {
        continue;
      }
      counterEventsFound++;
      const counters = event.args.data;
      if (!counters) {
        return;
      }
      const { startTime } = Trace11.Helpers.Timing.eventTimingsMilliSeconds(event);
      const counterKeys = ["jsHeapSizeUsed", "documents", "nodes", "jsEventListeners"];
      for (const name of counterKeys) {
        const counter = this.#countersByName.get(name);
        const value = counters[name];
        if (counter && typeof value === "number") {
          counter.appendSample(startTime, value);
        }
      }
    }
    this.#showNoEventsMessage = counterEventsFound === 0;
    this.#needsSeriesUpdate = true;
    this.requestUpdate();
  }
  #createCounter(id, uiName, setting, formatter) {
    const counter = new Counter();
    this.#countersByName.set(id, counter);
    this.#counterStates.push(
      new CounterState(id, uiName, setting, counter, formatter ?? this.#defaultNumberFormatter.format)
    );
  }
  performUpdate() {
    if (this.#needsSeriesUpdate) {
      this.#needsSeriesUpdate = false;
      for (const counterState of this.#counterStates) {
        counterState.updateSeries(this.#windowMin, this.#windowMax);
      }
    }
    const hoveredTimeInWindow = this.#hoveredTime !== null && this.#windowMax > this.#windowMin && this.#hoveredTime >= this.#windowMin && this.#hoveredTime <= this.#windowMax;
    if (hoveredTimeInWindow && this.#hoveredTime !== null) {
      for (const counterState of this.#counterStates) {
        counterState.updateCurrentValue(this.#hoveredTime);
      }
    } else {
      for (const counterState of this.#counterStates) {
        counterState.clearCurrentValue();
      }
    }
    const input = {
      counters: this.#counterStates.map((counterState) => ({
        id: counterState.id,
        label: counterState.label,
        setting: counterState.setting,
        visible: counterState.visible(),
        currentValueText: counterState.currentValueText,
        hoveredValue: counterState.hoveredValue,
        series: counterState.series
      })),
      windowMin: this.#windowMin,
      windowMax: this.#windowMax,
      zeroTime: this.#zeroTime,
      hoveredTime: hoveredTimeInWindow ? this.#hoveredTime : null,
      showNoEventsMessage: this.#showNoEventsMessage,
      onCounterGraphToggle: () => {
        this.requestUpdate();
      },
      onSelectTime: (time) => {
        this.#onSelectTime(time);
      },
      onHoverTime: (time) => {
        this.#onHoverTime(time);
      },
      onHoverEnd: () => {
        this.#onHoverEnd();
      }
    };
    this.#view(input, void 0, this.contentElement);
  }
  #onSelectTime(time) {
    let minDistance = Infinity;
    let bestTime;
    for (const counterState of this.#counterStates) {
      if (!counterState.counter.times.length) {
        continue;
      }
      const index = counterState.counter.recordIndexAtTime(time);
      const distance = Math.abs(time - counterState.counter.times[index]);
      if (distance < minDistance) {
        minDistance = distance;
        bestTime = counterState.counter.times[index];
      }
    }
    if (bestTime !== void 0 && this.#events) {
      this.delegate?.selectEntryAtTime(this.#events, bestTime);
    }
  }
  #onHoverTime(time) {
    this.#hoveredTime = time;
    this.requestUpdate();
  }
  #onHoverEnd() {
    this.#hoveredTime = null;
    for (const counterState of this.#counterStates) {
      counterState.clearCurrentValue();
    }
    this.requestUpdate();
  }
};
var Counter = class {
  times;
  values;
  minimumIndex;
  maximumIndex;
  limitValue;
  constructor() {
    this.times = [];
    this.values = [];
    this.minimumIndex = 0;
    this.maximumIndex = 0;
  }
  appendSample(time, value) {
    if (this.values.length && this.values[this.values.length - 1] === value) {
      return;
    }
    this.times.push(time);
    this.values.push(value);
  }
  reset() {
    this.times = [];
    this.values = [];
  }
  setLimit(value) {
    this.limitValue = value;
  }
  calculateBounds() {
    let maxValue;
    let minValue;
    for (let i = this.minimumIndex; i <= this.maximumIndex; i++) {
      const value = this.values[i];
      if (minValue === void 0 || value < minValue) {
        minValue = value;
      }
      if (maxValue === void 0 || value > maxValue) {
        maxValue = value;
      }
    }
    minValue = minValue || 0;
    maxValue = maxValue || 1;
    if (this.limitValue) {
      if (maxValue > this.limitValue * 0.5) {
        maxValue = Math.max(maxValue, this.limitValue);
      }
      minValue = Math.min(minValue, this.limitValue);
    }
    return { min: minValue, max: maxValue };
  }
  calculateVisibleIndexes(minTime, maxTime) {
    this.minimumIndex = Platform5.NumberUtilities.clamp(
      Platform5.ArrayUtilities.upperBound(this.times, minTime, Platform5.ArrayUtilities.DEFAULT_COMPARATOR) - 1,
      0,
      this.times.length - 1
    );
    this.maximumIndex = Platform5.NumberUtilities.clamp(
      Platform5.ArrayUtilities.lowerBound(this.times, maxTime, Platform5.ArrayUtilities.DEFAULT_COMPARATOR),
      0,
      this.times.length - 1
    );
  }
  recordIndexAtTime(time) {
    return Platform5.ArrayUtilities.upperBound(
      this.times,
      time,
      Platform5.ArrayUtilities.DEFAULT_COMPARATOR,
      this.minimumIndex + 1,
      this.maximumIndex + 1
    ) - 1;
  }
};
var Calculator = class {
  #minimumBoundary = 0;
  #maximumBoundary = 0;
  #workingArea = 0;
  #zeroTime = 0;
  setZeroTime(time) {
    this.#zeroTime = time;
  }
  computePosition(time) {
    return (time - this.#minimumBoundary) / this.boundarySpan() * this.#workingArea;
  }
  setWindow(minimumBoundary, maximumBoundary) {
    this.#minimumBoundary = minimumBoundary;
    this.#maximumBoundary = maximumBoundary;
  }
  setDisplayWidth(clientWidth) {
    this.#workingArea = clientWidth;
  }
  formatValue(value, precision) {
    return i18n15.TimeUtilities.preciseMillisToString(value - this.zeroTime(), precision);
  }
  maximumBoundary() {
    return this.#maximumBoundary;
  }
  minimumBoundary() {
    return this.#minimumBoundary;
  }
  zeroTime() {
    return this.#zeroTime;
  }
  boundarySpan() {
    return this.#maximumBoundary - this.#minimumBoundary;
  }
};

// ../../front_end/panels/timeline/TimelineFlameChartView.ts
import * as OverlayComponents from "./overlays/components/components.js";
import * as Overlays5 from "./overlays/overlays.js";

// ../../front_end/panels/timeline/TargetForEvent.ts
var TargetForEvent_exports = {};
__export(TargetForEvent_exports, {
  targetForEvent: () => targetForEvent
});
import * as SDK2 from "../../core/sdk/sdk.js";
var WORKER_TARGET_TYPES = /* @__PURE__ */ new Set([
  SDK2.Target.Type.Worker,
  SDK2.Target.Type.SHARED_WORKER,
  SDK2.Target.Type.ServiceWorker,
  SDK2.Target.Type.WORKLET,
  SDK2.Target.Type.AUCTION_WORKLET,
  SDK2.Target.Type.NODE_WORKER
]);
function isWorkerTargetOfInspectedPage(target, targetManager) {
  if (!WORKER_TARGET_TYPES.has(target.type())) {
    return false;
  }
  const primaryPage = targetManager.primaryPageTarget();
  for (let t = target; t; t = t.parentTarget()) {
    if (t === primaryPage || t === targetManager.rootTarget()) {
      return true;
    }
  }
  return false;
}
function targetForEvent(parsedTrace, event) {
  const targetManager = SDK2.TargetManager.TargetManager.instance();
  const workerId = parsedTrace.data.Workers.workerIdByThread.get(event.tid);
  if (workerId) {
    const target = targetManager.targetById(workerId);
    if (target && isWorkerTargetOfInspectedPage(target, targetManager)) {
      return target;
    }
    return null;
  }
  return targetManager.primaryPageTarget();
}

// ../../front_end/panels/timeline/TimelineCommentController.ts
var TimelineCommentController_exports = {};
__export(TimelineCommentController_exports, {
  TimelineCommentController: () => TimelineCommentController
});
import * as CommentManager from "../../models/comment_manager/comment_manager.js";
import * as Trace13 from "../../models/trace/trace.js";
import * as Comments from "../../ui/comments/comments.js";
import * as VisualLogging from "../../ui/visual_logging/visual_logging.js";
import * as Overlays from "./overlays/overlays.js";

// ../../front_end/panels/timeline/TimelineCommentContext.ts
var TimelineCommentContext_exports = {};
__export(TimelineCommentContext_exports, {
  agentContextForEntry: () => agentContextForEntry
});
import * as Platform6 from "../../core/platform/platform.js";
import * as AIAssistance from "../../models/ai_assistance/ai_assistance.js";
import * as Trace12 from "../../models/trace/trace.js";
import * as SourceMapsResolver from "../../models/trace_source_maps_resolver/trace_source_maps_resolver.js";
var CALL_PATH_OUTER_ENTRIES = 3;
var CALL_PATH_INNER_ENTRIES = 15;
function labelForWarning(warning) {
  switch (warning) {
    case "LONG_TASK":
      return "Long task";
    case "IDLE_CALLBACK_OVER_TIME":
      return "Idle callback over time";
    case "FORCED_REFLOW":
      return "Forced reflow";
    case "LONG_INTERACTION":
      return "Long interaction";
    default:
      Platform6.assertNever(warning, `Unknown warning: ${warning}`);
  }
}
function sourceLocationForEntry(event, parsedTrace) {
  if (Trace12.Types.Events.isSyntheticNetworkRequest(event)) {
    return null;
  }
  let url = null;
  let line;
  let column;
  const uiLocation = SourceMapsResolver.SourceMapsResolver.resolvedCodeLocationForEntry(event)?.devtoolsLocation;
  const rawCallFrame = uiLocation ? null : Trace12.Helpers.Trace.rawCallFrameForEntry(event);
  if (uiLocation) {
    url = uiLocation.uiSourceCode.url();
    line = uiLocation.lineNumber;
    column = uiLocation.columnNumber;
  } else if (rawCallFrame) {
    url = rawCallFrame.url;
    line = rawCallFrame.lineNumber >= 0 ? rawCallFrame.lineNumber : void 0;
    column = rawCallFrame.columnNumber >= 0 ? rawCallFrame.columnNumber : void 0;
  } else {
    url = Trace12.Handlers.Helpers.getNonResolvedURL(event, parsedTrace.data);
  }
  if (!url) {
    return null;
  }
  if (line === void 0) {
    return url;
  }
  return column === void 0 ? `${url}:${line + 1}` : `${url}:${line + 1}:${column + 1}`;
}
function callPathForEntry(event, parsedTrace) {
  const node = parsedTrace.data.Renderer.entryToNode.get(event) ?? parsedTrace.data.Samples.entryToNode.get(event);
  if (!node?.parent) {
    return null;
  }
  const names = [];
  for (let current = node; current; current = current.parent) {
    names.push(Trace12.Name.forEntry(current.entry, parsedTrace));
  }
  names.reverse();
  const skippedCount = names.length - CALL_PATH_OUTER_ENTRIES - CALL_PATH_INNER_ENTRIES;
  if (skippedCount > 1) {
    names.splice(CALL_PATH_OUTER_ENTRIES, skippedCount, `\u2026 (${skippedCount} more)`);
  }
  return names.join(" > ");
}
function agentContextForEntry(event, trackName, parsedTrace) {
  const { micros } = AIAssistance.UnitFormatters;
  const lines = [];
  lines.push(`Trace event: ${event.name}`);
  const timing = [`starts at ${micros(event.ts - parsedTrace.data.Meta.traceBounds.min)}`];
  if (event.dur) {
    timing.push(`duration ${micros(event.dur)}`);
  }
  const selfTime = parsedTrace.data.Renderer.entryToNode.get(event)?.selfTime;
  if (selfTime !== void 0) {
    timing.push(`self time ${micros(selfTime)}`);
  }
  lines.push(`Timing: ${timing.join(", ")}`);
  if (trackName) {
    lines.push(`Track: ${trackName}`);
  }
  const sourceLocation = sourceLocationForEntry(event, parsedTrace);
  if (sourceLocation) {
    lines.push(`Source: ${sourceLocation}`);
  }
  const callPath = callPathForEntry(event, parsedTrace);
  if (callPath) {
    lines.push(`Call path: ${callPath}`);
  }
  const warnings = parsedTrace.data.Warnings.perEvent.get(event);
  if (warnings?.length) {
    lines.push(`Warnings: ${warnings.map(labelForWarning).join(", ")}`);
  }
  const mainFrameURL = parsedTrace.data.Meta.mainFrameURL;
  if (mainFrameURL) {
    lines.push(`Traced page: ${mainFrameURL}`);
  }
  return lines;
}

// ../../front_end/panels/timeline/TimelineCommentController.ts
var SYNTHETIC_KEY_PREFIX = "fc-";
function entryStartTimeMicro(timelineData, entryIndex) {
  return Trace13.Helpers.Timing.milliToMicro(Trace13.Types.Timing.Milli(timelineData.entryStartTimes[entryIndex]));
}
function entryDurationMicro(timelineData, entryIndex) {
  const totalTime = timelineData.entryTotalTimes[entryIndex];
  return !Number.isNaN(totalTime) && totalTime > 0 ? Trace13.Helpers.Timing.milliToMicro(Trace13.Types.Timing.Milli(totalTime)) : void 0;
}
var TimelineCommentController = class {
  #delegate;
  #commentManager;
  #parsedTrace = null;
  /**
   * Whether COMMENT_PIN overlays existed at the last OverlaysUpdated event or
   * when the view was last shown, whichever was later. One more notification
   * is sent after the last overlay is removed, so the shared overlay removes
   * its pin.
   */
  #notifiedWithCommentPins = false;
  #onCommentThreadsChanged = () => {
    this.#syncCommentOverlays();
  };
  /**
   * The main flame chart rebuilds its entries when entries are hidden or
   * shown from the context menu, or the ignore list changes. Threads with a
   * synthetic key whose entry was missing can then be pinned.
   */
  #onMainDataChanged = () => {
    this.#syncCommentOverlays();
  };
  // Overlays updates on every pan and zoom, so the notification is skipped
  // while there are no COMMENT_PIN overlays.
  #onOverlaysUpdated = () => {
    const hasCommentPins = this.#delegate.overlays.overlaysOfType("COMMENT_PIN").length > 0;
    if (hasCommentPins || this.#notifiedWithCommentPins) {
      Comments.CommentAnchorResolver.notifyCustomAnchorsMoved();
    }
    this.#notifiedWithCommentPins = hasCommentPins;
  };
  #customAnchorResolver = {
    matches: (element) => {
      return element === this.#delegate.mainFlameChart.getCanvas() || element === this.#delegate.networkFlameChart.getCanvas();
    },
    resolve: (element, options) => {
      return this.#resolveTimelineAnchor(element, options);
    },
    getAnchorElement: (anchor) => {
      return this.#anchorElementFor(anchor);
    }
  };
  constructor(delegate, commentManager) {
    this.#delegate = delegate;
    this.#commentManager = commentManager;
  }
  /**
   * Sets the active trace, or clears it when `null`, and updates the
   * COMMENT_PIN overlays to match its threads.
   */
  setParsedTrace(parsedTrace) {
    this.#parsedTrace = parsedTrace;
    this.#syncCommentOverlays();
  }
  /**
   * Starts listening for thread, overlay and flame chart data changes,
   * registers the anchor resolver and shows pins for existing threads.
   */
  wasShown() {
    this.#commentManager.addEventListener(
      CommentManager.CommentManager.Events.COMMENT_THREADS_CHANGED,
      this.#onCommentThreadsChanged
    );
    this.#delegate.overlays.addEventListener(Overlays.Overlays.OverlaysUpdated.eventName, this.#onOverlaysUpdated);
    this.#delegate.mainDataProvider.addEventListener(
      "DataChanged" /* DATA_CHANGED */,
      this.#onMainDataChanged
    );
    Comments.CommentAnchorResolver.registerCustomAnchorResolver(this.#customAnchorResolver);
    this.#syncCommentOverlays();
    Comments.CommentAnchorResolver.notifyCustomAnchorsMoved();
    this.#notifiedWithCommentPins = this.#delegate.overlays.overlaysOfType("COMMENT_PIN").length > 0;
  }
  /**
   * Stops listening for thread, overlay and flame chart data changes and
   * unregisters the anchor resolver. The final notification removes the shared
   * pins, because the resolver no longer supplies their anchor elements.
   */
  willHide() {
    this.#commentManager.removeEventListener(
      CommentManager.CommentManager.Events.COMMENT_THREADS_CHANGED,
      this.#onCommentThreadsChanged
    );
    this.#delegate.overlays.removeEventListener(Overlays.Overlays.OverlaysUpdated.eventName, this.#onOverlaysUpdated);
    this.#delegate.mainDataProvider.removeEventListener(
      "DataChanged" /* DATA_CHANGED */,
      this.#onMainDataChanged
    );
    Comments.CommentAnchorResolver.unregisterCustomAnchorResolver(this.#customAnchorResolver);
    Comments.CommentAnchorResolver.notifyCustomAnchorsMoved();
    this.#notifiedWithCommentPins = false;
  }
  /**
   * Returns the COMMENT_PIN overlay element for the thread whose anchor is
   * `anchor`. Overlays sizes the element to the entry and hides it when the
   * entry is not visible.
   */
  #anchorElementFor(anchor) {
    if (!anchor.timeline) {
      return null;
    }
    for (const overlay of this.#delegate.overlays.overlaysOfType("COMMENT_PIN")) {
      if (this.#commentManager.getCommentThread(overlay.commentThreadId)?.anchor === anchor) {
        return this.#delegate.overlays.elementForOverlay(overlay);
      }
    }
    return null;
  }
  /**
   * Returns an identifier for `parsedTrace`.
   *
   * The identifier is derived from the trace bounds, which are fixed for a
   * recording: they do not change when the trace is zoomed or breadcrumbs are
   * added, and they are the same when the trace file is loaded again. Threads
   * therefore survive switching between traces in the history dropdown, and
   * threads from one recording should not show on another.
   */
  #traceId(parsedTrace) {
    const { min, max } = parsedTrace.data.Meta.traceBounds;
    return `trace-${min}-${max}`;
  }
  #dataProviderFor(chartLocation) {
    return chartLocation === "network" ? this.#delegate.networkDataProvider : this.#delegate.mainDataProvider;
  }
  /**
   * Returns the event for a thread's timeline anchor, or null if the anchor
   * has a synthetic key and no flame chart entry matches it.
   */
  #eventForTimelineAnchor(anchor, parsedTrace) {
    if (!anchor.traceEventKey.startsWith(SYNTHETIC_KEY_PREFIX)) {
      return this.#delegate.eventsSerializer.eventForKey(
        anchor.traceEventKey,
        parsedTrace
      );
    }
    const entryIndex = this.#findEntryIndexForSyntheticKey(anchor);
    if (entryIndex === -1) {
      return null;
    }
    return this.#dataProviderFor(anchor.chartLocation).eventByIndex(entryIndex);
  }
  /**
   * Returns the index of the flame chart entry with the anchor's start time,
   * duration and title, or -1 if there is none. Duration separates nested
   * entries that share a start time and title, such as recursive calls.
   *
   * Entry indexes change when the flame chart rebuilds its entries, for
   * example after entries are hidden from the context menu. The index encoded
   * in the synthetic key is therefore checked first and used only if that
   * entry still matches. Otherwise every entry is scanned, because
   * `entryStartTimes` concatenates all tracks and is not sorted.
   */
  #findEntryIndexForSyntheticKey(anchor) {
    const dataProvider = this.#dataProviderFor(anchor.chartLocation);
    const timelineData = dataProvider.timelineData();
    const entryCount = timelineData.entryStartTimes.length;
    const matchesAnchor = (index) => {
      return entryStartTimeMicro(timelineData, index) === anchor.startTimeMicro && entryDurationMicro(timelineData, index) === anchor.durationMicro && (dataProvider.entryTitle(index) ?? "") === anchor.entryName;
    };
    const encodedIndex = Number(anchor.traceEventKey.slice(`${SYNTHETIC_KEY_PREFIX}${anchor.chartLocation}-`.length));
    if (Number.isInteger(encodedIndex) && encodedIndex >= 0 && encodedIndex < entryCount && matchesAnchor(encodedIndex)) {
      return encodedIndex;
    }
    for (let index = 0; index < entryCount; index++) {
      if (matchesAnchor(index)) {
        return index;
      }
    }
    return -1;
  }
  #syncCommentOverlays() {
    const parsedTrace = this.#parsedTrace;
    if (!parsedTrace) {
      this.#delegate.overlays.removeOverlaysOfType("COMMENT_PIN");
      this.#onOverlaysUpdated();
      return;
    }
    const existingOverlays = this.#delegate.overlays.overlaysOfType("COMMENT_PIN");
    const currentTraceId = this.#traceId(parsedTrace);
    let overlaysAdded = false;
    const validThreadIds = /* @__PURE__ */ new Set();
    for (const thread of this.#commentManager.getCommentThreads()) {
      if (thread.isGeneratedComment || !thread.anchor.timeline) {
        continue;
      }
      if (thread.anchor.timeline.traceId !== currentTraceId) {
        continue;
      }
      validThreadIds.add(thread.id);
      if (existingOverlays.some((overlay) => overlay.commentThreadId === thread.id)) {
        continue;
      }
      const event = this.#eventForTimelineAnchor(thread.anchor.timeline, parsedTrace);
      if (!event) {
        continue;
      }
      this.#delegate.overlays.add({
        type: "COMMENT_PIN",
        entry: event,
        commentThreadId: thread.id
      });
      overlaysAdded = true;
    }
    for (const overlay of existingOverlays) {
      if (!validThreadIds.has(overlay.commentThreadId)) {
        this.#delegate.overlays.remove(overlay);
      }
    }
    if (overlaysAdded) {
      void this.#delegate.overlays.update();
    } else {
      this.#onOverlaysUpdated();
    }
  }
  #resolveEntryAtCoordinates(element, clientX, clientY) {
    const isNetwork = element === this.#delegate.networkFlameChart.getCanvas();
    const flameChart = isNetwork ? this.#delegate.networkFlameChart : this.#delegate.mainFlameChart;
    const dataProvider = isNetwork ? this.#delegate.networkDataProvider : this.#delegate.mainDataProvider;
    const chartLocation = isNetwork ? "network" : "main";
    const canvas = flameChart.getCanvas();
    const canvasRect = canvas.getBoundingClientRect();
    let entryIndex = -1;
    try {
      entryIndex = flameChart.coordinatesToEntryIndex(clientX - canvasRect.left, clientY - canvasRect.top);
    } catch {
      return null;
    }
    if (entryIndex === -1) {
      return null;
    }
    const event = dataProvider.eventByIndex(entryIndex);
    if (!event) {
      return null;
    }
    const dims = flameChart.getEntryDimensions(entryIndex);
    if (!dims?.visible) {
      return null;
    }
    return {
      flameChart,
      dataProvider,
      chartLocation,
      canvas,
      entryIndex,
      event,
      highlightRect: {
        top: window.scrollY + canvasRect.top + dims.y,
        left: window.scrollX + canvasRect.left + dims.x,
        width: dims.width,
        height: dims.height,
        visible: true
      }
    };
  }
  /**
   * Maps a pointer position on a flame chart canvas to a timeline anchor.
   *
   * Hover requests only need the highlight rect, so they skip the title
   * lookup, visual logging path and event serialization.
   */
  #resolveTimelineAnchor(element, options) {
    const parsedTrace = this.#parsedTrace;
    if (!options || !parsedTrace) {
      return null;
    }
    const entry = this.#resolveEntryAtCoordinates(element, options.clientX, options.clientY);
    if (!entry) {
      return null;
    }
    if (options.forHover) {
      return {
        anchor: { vePath: "", textSignature: "" },
        anchorElement: entry.canvas,
        highlightRect: entry.highlightRect
      };
    }
    const { flameChart, dataProvider, chartLocation, canvas, entryIndex, event, highlightRect } = entry;
    const traceEventKey = this.#delegate.eventsSerializer.keyForEvent(event) ?? `${SYNTHETIC_KEY_PREFIX}${chartLocation}-${entryIndex}`;
    const timelineData = flameChart.timelineData();
    if (!timelineData) {
      throw new Error("Flame chart resolved an entry index without timeline data.");
    }
    const entryName = dataProvider.entryTitle(entryIndex) ?? "";
    const startTimeMicro = entryStartTimeMicro(timelineData, entryIndex);
    const durationMicro = entryDurationMicro(timelineData, entryIndex);
    return {
      anchor: {
        vePath: VisualLogging.getVePath(element),
        textSignature: entryName,
        timeline: {
          traceId: this.#traceId(parsedTrace),
          traceEventKey,
          entryName,
          startTimeMicro,
          durationMicro,
          chartLocation
        },
        agentContext: agentContextForEntry(event, this.#trackNameFor(entry), parsedTrace)
      },
      anchorElement: canvas,
      highlightRect
    };
  }
  /**
   * Returns the name of the track that contains the entry. Groups are stored
   * in level order and nested groups follow their parent, so the entry's
   * track is the last group that starts at or above the entry's level. The
   * data provider's groupForEvent() is not used because it only knows tracks
   * built by track appenders, and not, for example, the Frames track.
   */
  #trackNameFor(entry) {
    const timelineData = entry.flameChart.timelineData();
    if (!timelineData) {
      return null;
    }
    const level = timelineData.entryLevels[entry.entryIndex];
    let trackName = null;
    for (const group of timelineData.groups) {
      if (group.startLevel > level) {
        break;
      }
      trackName = group.name;
    }
    return trackName;
  }
};

// ../../front_end/panels/timeline/TimelineDetailsView.ts
var TimelineDetailsView_exports = {};
__export(TimelineDetailsView_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW10,
  Tab: () => Tab,
  TimelineDetailsPane: () => TimelineDetailsPane
});
import * as Common15 from "../../core/common/common.js";
import * as i18n45 from "../../core/i18n/i18n.js";
import * as Platform14 from "../../core/platform/platform.js";
import * as SDK12 from "../../core/sdk/sdk.js";
import * as Trace31 from "../../models/trace/trace.js";
import * as TraceBounds13 from "../../services/trace_bounds/trace_bounds.js";
import * as Tracing6 from "../../services/tracing/tracing.js";
import * as Components3 from "../../ui/legacy/components/utils/utils.js";
import * as UI15 from "../../ui/legacy/legacy.js";
import { Directive, Directives as Directives9, html as html13, noChange, nothing as nothing8, render as render12 } from "../../ui/lit/lit.js";
import * as SettingsUI4 from "../../ui/settings/settings.js";
import * as VisualLogging11 from "../../ui/visual_logging/visual_logging.js";
import * as TimelineComponents5 from "./components/components.js";

// ../../front_end/panels/timeline/EventsTimelineTreeView.ts
var EventsTimelineTreeView_exports = {};
__export(EventsTimelineTreeView_exports, {
  EventsTimelineTreeView: () => EventsTimelineTreeView,
  Filters: () => Filters
});
import * as Common13 from "../../core/common/common.js";
import * as i18n39 from "../../core/i18n/i18n.js";
import * as Trace27 from "../../models/trace/trace.js";
import * as DataGrid3 from "../../ui/legacy/components/data_grid/data_grid.js";
import { Directives as Directives7, html as html9, nothing as nothing7 } from "../../ui/lit/lit.js";
import * as VisualLogging8 from "../../ui/visual_logging/visual_logging.js";

// ../../front_end/panels/timeline/TimelineFilters.ts
var TimelineFilters_exports = {};
__export(TimelineFilters_exports, {
  Category: () => Category,
  IsLong: () => IsLong,
  TimelineRegExp: () => TimelineRegExp
});
import * as Trace25 from "../../models/trace/trace.js";

// ../../front_end/panels/timeline/TimelineUIUtils.ts
var TimelineUIUtils_exports = {};
__export(TimelineUIUtils_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW5,
  EventDispatchTypeDescriptor: () => EventDispatchTypeDescriptor,
  TimelineDetailsContentHelper: () => TimelineDetailsContentHelper,
  TimelineUIUtils: () => TimelineUIUtils,
  URL_REGEX: () => URL_REGEX,
  isMarkerEvent: () => isMarkerEvent,
  stripScriptIds: () => stripScriptIds,
  timeStampForEventAdjustedForClosestNavigationIfPossible: () => timeStampForEventAdjustedForClosestNavigationIfPossible
});
import "../../ui/kit/kit.js";
import * as Common11 from "../../core/common/common.js";
import * as i18n35 from "../../core/i18n/i18n.js";
import * as Platform12 from "../../core/platform/platform.js";
import * as Root3 from "../../core/root/root.js";
import * as SDK8 from "../../core/sdk/sdk.js";
import * as TextUtils3 from "../../core/text_utils/text_utils.js";
import * as Bindings3 from "../../models/bindings/bindings.js";
import * as Trace24 from "../../models/trace/trace.js";
import * as SourceMapsResolver5 from "../../models/trace_source_maps_resolver/trace_source_maps_resolver.js";
import * as Workspace3 from "../../models/workspace/workspace.js";
import * as TraceBounds11 from "../../services/trace_bounds/trace_bounds.js";
import * as Tracing4 from "../../services/tracing/tracing.js";
import * as CodeHighlighter from "../../ui/components/code_highlighter/code_highlighter.js";
import * as PerfUI12 from "../../ui/legacy/components/perf_ui/perf_ui.js";

// gen/front_end/ui/legacy/components/utils/imagePreview.css.js
var imagePreview_css_default = `/*
 * Copyright 2017 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

.image-preview-container {
  background: transparent;
  text-align: center;
  border-spacing: 0;
}

.image-preview-container img {
  margin: var(--sys-size-4) 0;
  width: auto;
  max-height: var(--sys-size-20);
  background-image: var(--image-file-checker);
  user-select: text;
  vertical-align: top;
  -webkit-user-drag: none;
}

.image-container {
  padding: 0;
}

.image-container > div {
  min-height: var(--sys-size-16);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.image-container > div.start {
  justify-content: start;
}

.image-preview-container .row {
  line-height: 1.2;
  vertical-align: baseline;
}

.image-preview-container .title {
  padding-right: 0.5em;
  color: var(--sys-color-token-subtle);
  white-space: nowrap;

  &.start {
    text-align: start;
  }

  &.center {
    text-align: end;
  }
}

.image-preview-container .description {
  white-space: nowrap;
  text-align: left;
  color: var(--sys-color-on-surface);
}

.image-preview-container .description-link {
  max-width: 20em;
}

.image-preview-container .source-link {
  white-space: normal;
  word-break: break-all;
  color: var(--sys-color-primary);
  cursor: pointer;
}

/*# sourceURL=${import.meta.resolve("./imagePreview.css")} */`;

// ../../front_end/panels/timeline/TimelineUIUtils.ts
import * as LegacyComponents from "../../ui/legacy/components/utils/utils.js";
import * as UI10 from "../../ui/legacy/legacy.js";
import * as ThemeSupport15 from "../../ui/legacy/theme_support/theme_support.js";
import {
  Directives as Directives5,
  html as html7,
  i18nTemplate,
  nothing as nothing5,
  render as render7
} from "../../ui/lit/lit.js";
import * as SettingUIRegistration4 from "../../ui/settings/settings.js";
import * as VisualLogging6 from "../../ui/visual_logging/visual_logging.js";
import * as PanelsCommon from "../common/common.js";
import * as TimelineComponents4 from "./components/components.js";
import * as Extensions3 from "./extensions/extensions.js";

// ../../front_end/panels/timeline/TimelinePanel.ts
var TimelinePanel_exports = {};
__export(TimelinePanel_exports, {
  ActionDelegate: () => ActionDelegate,
  BottomUpProfileRevealer: () => BottomUpProfileRevealer,
  CPUThrottlingRevealer: () => CPUThrottlingRevealer,
  CoreVitalsRevealer: () => CoreVitalsRevealer,
  DEFAULT_MAIN_TOOLBAR_VIEW: () => DEFAULT_MAIN_TOOLBAR_VIEW,
  DEFAULT_RIGHT_TOOLBAR_VIEW: () => DEFAULT_RIGHT_TOOLBAR_VIEW,
  DEFAULT_SETTINGS_PANE_VIEW: () => DEFAULT_SETTINGS_PANE_VIEW,
  EventRevealer: () => EventRevealer,
  Events: () => Events5,
  InsightRevealer: () => InsightRevealer,
  ParsedTraceRevealable: () => ParsedTraceRevealable,
  ParsedTraceRevealer: () => ParsedTraceRevealer,
  ProfileFinishedRevealer: () => ProfileFinishedRevealer,
  SelectedInsight: () => SelectedInsight,
  State: () => State,
  TimeRangeRevealer: () => TimeRangeRevealer,
  TimelinePanel: () => TimelinePanel,
  TraceRevealer: () => TraceRevealer,
  calculateAutoZoomWindow: () => calculateAutoZoomWindow,
  headerHeight: () => headerHeight,
  rowHeight: () => rowHeight
});
import "../../ui/components/dialogs/dialogs.js";
import "../../ui/legacy/legacy.js";
import "../../ui/kit/kit.js";
import * as Common10 from "../../core/common/common.js";
import * as Host2 from "../../core/host/host.js";
import * as i18n33 from "../../core/i18n/i18n.js";
import * as Platform11 from "../../core/platform/platform.js";
import * as Root2 from "../../core/root/root.js";
import * as SDK7 from "../../core/sdk/sdk.js";
import * as TextUtils2 from "../../core/text_utils/text_utils.js";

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
var Extensions2;
((Extensions6) => {
  let StorageArea;
  ((StorageArea2) => {
    StorageArea2["Session"] = "session";
    StorageArea2["Local"] = "local";
    StorageArea2["Sync"] = "sync";
    StorageArea2["Managed"] = "managed";
  })(StorageArea = Extensions6.StorageArea || (Extensions6.StorageArea = {}));
})(Extensions2 || (Extensions2 = {}));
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
var Performance;
((Performance2) => {
  let EnableRequestTimeDomain;
  ((EnableRequestTimeDomain2) => {
    EnableRequestTimeDomain2["TimeTicks"] = "timeTicks";
    EnableRequestTimeDomain2["ThreadTicks"] = "threadTicks";
  })(EnableRequestTimeDomain = Performance2.EnableRequestTimeDomain || (Performance2.EnableRequestTimeDomain = {}));
  let SetTimeDomainRequestTimeDomain;
  ((SetTimeDomainRequestTimeDomain2) => {
    SetTimeDomainRequestTimeDomain2["TimeTicks"] = "timeTicks";
    SetTimeDomainRequestTimeDomain2["ThreadTicks"] = "threadTicks";
  })(SetTimeDomainRequestTimeDomain = Performance2.SetTimeDomainRequestTimeDomain || (Performance2.SetTimeDomainRequestTimeDomain = {}));
})(Performance || (Performance = {}));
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
var Target2;
((Target4) => {
  let WindowState;
  ((WindowState2) => {
    WindowState2["Normal"] = "normal";
    WindowState2["Minimized"] = "minimized";
    WindowState2["Maximized"] = "maximized";
    WindowState2["Fullscreen"] = "fullscreen";
  })(WindowState = Target4.WindowState || (Target4.WindowState = {}));
})(Target2 || (Target2 = {}));
var Tracing;
((Tracing7) => {
  let TraceConfigRecordMode;
  ((TraceConfigRecordMode2) => {
    TraceConfigRecordMode2["RecordUntilFull"] = "recordUntilFull";
    TraceConfigRecordMode2["RecordContinuously"] = "recordContinuously";
    TraceConfigRecordMode2["RecordAsMuchAsPossible"] = "recordAsMuchAsPossible";
    TraceConfigRecordMode2["EchoToConsole"] = "echoToConsole";
  })(TraceConfigRecordMode = Tracing7.TraceConfigRecordMode || (Tracing7.TraceConfigRecordMode = {}));
  let StreamFormat;
  ((StreamFormat2) => {
    StreamFormat2["Json"] = "json";
    StreamFormat2["Proto"] = "proto";
  })(StreamFormat = Tracing7.StreamFormat || (Tracing7.StreamFormat = {}));
  let StreamCompression;
  ((StreamCompression2) => {
    StreamCompression2["None"] = "none";
    StreamCompression2["Gzip"] = "gzip";
  })(StreamCompression = Tracing7.StreamCompression || (Tracing7.StreamCompression = {}));
  let MemoryDumpLevelOfDetail;
  ((MemoryDumpLevelOfDetail2) => {
    MemoryDumpLevelOfDetail2["Background"] = "background";
    MemoryDumpLevelOfDetail2["Light"] = "light";
    MemoryDumpLevelOfDetail2["Detailed"] = "detailed";
  })(MemoryDumpLevelOfDetail = Tracing7.MemoryDumpLevelOfDetail || (Tracing7.MemoryDumpLevelOfDetail = {}));
  let TracingBackend;
  ((TracingBackend2) => {
    TracingBackend2["Auto"] = "auto";
    TracingBackend2["Chrome"] = "chrome";
    TracingBackend2["System"] = "system";
  })(TracingBackend = Tracing7.TracingBackend || (Tracing7.TracingBackend = {}));
  let StartRequestTransferMode;
  ((StartRequestTransferMode2) => {
    StartRequestTransferMode2["ReportEvents"] = "ReportEvents";
    StartRequestTransferMode2["ReturnAsStream"] = "ReturnAsStream";
  })(StartRequestTransferMode = Tracing7.StartRequestTransferMode || (Tracing7.StartRequestTransferMode = {}));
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
((Runtime6) => {
  let SerializationOptionsSerialization;
  ((SerializationOptionsSerialization2) => {
    SerializationOptionsSerialization2["Deep"] = "deep";
    SerializationOptionsSerialization2["Json"] = "json";
    SerializationOptionsSerialization2["IdOnly"] = "idOnly";
  })(SerializationOptionsSerialization = Runtime6.SerializationOptionsSerialization || (Runtime6.SerializationOptionsSerialization = {}));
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
  })(DeepSerializedValueType = Runtime6.DeepSerializedValueType || (Runtime6.DeepSerializedValueType = {}));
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
  })(RemoteObjectType = Runtime6.RemoteObjectType || (Runtime6.RemoteObjectType = {}));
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
  })(RemoteObjectSubtype = Runtime6.RemoteObjectSubtype || (Runtime6.RemoteObjectSubtype = {}));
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
  })(ObjectPreviewType = Runtime6.ObjectPreviewType || (Runtime6.ObjectPreviewType = {}));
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
  })(ObjectPreviewSubtype = Runtime6.ObjectPreviewSubtype || (Runtime6.ObjectPreviewSubtype = {}));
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
  })(PropertyPreviewType = Runtime6.PropertyPreviewType || (Runtime6.PropertyPreviewType = {}));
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
  })(PropertyPreviewSubtype = Runtime6.PropertyPreviewSubtype || (Runtime6.PropertyPreviewSubtype = {}));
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
  })(ConsoleAPICalledEventType = Runtime6.ConsoleAPICalledEventType || (Runtime6.ConsoleAPICalledEventType = {}));
})(Runtime || (Runtime = {}));

// ../../front_end/panels/timeline/TimelinePanel.ts
import * as AiAssistanceModel from "../../models/ai_assistance/ai_assistance.js";
import * as Badges from "../../models/badges/badges.js";
import * as Bindings2 from "../../models/bindings/bindings.js";
import * as LiveMetrics3 from "../../models/live-metrics/live-metrics.js";
import * as Trace23 from "../../models/trace/trace.js";
import * as SourceMapsResolver3 from "../../models/trace_source_maps_resolver/trace_source_maps_resolver.js";
import * as Workspace2 from "../../models/workspace/workspace.js";
import * as TraceBounds9 from "../../services/trace_bounds/trace_bounds.js";
import * as Tracing3 from "../../services/tracing/tracing.js";
import * as Buttons3 from "../../ui/components/buttons/buttons.js";
import * as PerfUI11 from "../../ui/legacy/components/perf_ui/perf_ui.js";
import * as UI9 from "../../ui/legacy/legacy.js";
import * as ThemeSupport13 from "../../ui/legacy/theme_support/theme_support.js";
import { Directives as Directives4, html as html6, nothing as nothing4, render as render6 } from "../../ui/lit/lit.js";
import * as SettingUIRegistration2 from "../../ui/settings/settings.js";
import * as VisualLogging5 from "../../ui/visual_logging/visual_logging.js";
import * as MobileThrottling2 from "../mobile_throttling/mobile_throttling.js";
import * as PanelUtils from "../utils/utils.js";

// ../../front_end/panels/timeline/ActiveFilters.ts
var instance = null;
var ActiveFilters = class _ActiveFilters {
  static instance(opts = { forceNew: null }) {
    const forceNew = Boolean(opts.forceNew);
    if (!instance || forceNew) {
      instance = new _ActiveFilters();
    }
    return instance;
  }
  static removeInstance() {
    instance = null;
  }
  #activeFilters = [];
  activeFilters() {
    return this.#activeFilters;
  }
  setFilters(newFilters) {
    this.#activeFilters = newFilters;
  }
  isVisible(event) {
    return this.#activeFilters.every((f) => f.accept(event));
  }
};

// ../../front_end/panels/timeline/BenchmarkEvents.ts
var BenchmarkEvents_exports = {};
__export(BenchmarkEvents_exports, {
  TraceLoadEvent: () => TraceLoadEvent
});
var TraceLoadEvent = class _TraceLoadEvent extends Event {
  constructor(duration) {
    super(_TraceLoadEvent.eventName, { bubbles: true, composed: true });
    this.duration = duration;
  }
  duration;
  static eventName = "traceload";
};

// ../../front_end/panels/timeline/TimelinePanel.ts
import * as TimelineComponents3 from "./components/components.js";
import * as TimelineInsights from "./components/insights/insights.js";

// ../../front_end/panels/timeline/IsolateSelector.ts
import * as Common5 from "../../core/common/common.js";
import * as i18n17 from "../../core/i18n/i18n.js";
import * as SDK3 from "../../core/sdk/sdk.js";
import * as UI3 from "../../ui/legacy/legacy.js";
var UIStrings9 = {
  /**
   * @description Placeholder text shown when a JavaScript VM isolate has no label in the Performance panel.
   */
  empty: "(empty)",
  /**
   * @description Title for the dropdown to select a JavaScript VM instance in the Performance panel.
   */
  selectJavascriptVmInstance: "Select JavaScript VM instance"
};
var str_9 = i18n17.i18n.registerUIStrings("panels/timeline/IsolateSelector.ts", UIStrings9);
var i18nString9 = i18n17.i18n.getLocalizedString.bind(void 0, str_9);
var IsolateSelector = class extends Common5.ObjectWrapper.ObjectWrapper {
  #targetManager;
  #isolateManager;
  #isolates = /* @__PURE__ */ new Map();
  #selectedId = null;
  constructor(targetManager, isolateManager) {
    super();
    this.#targetManager = targetManager;
    this.#isolateManager = isolateManager;
    this.#isolateManager.observeIsolates(this);
    this.#targetManager.addEventListener(SDK3.TargetManager.Events.NAME_CHANGED, this.targetChanged, this);
    this.#targetManager.addEventListener(SDK3.TargetManager.Events.INSPECTED_URL_CHANGED, this.targetChanged, this);
  }
  get title() {
    return i18nString9(UIStrings9.selectJavascriptVmInstance);
  }
  options() {
    return [...this.#isolates].map(([id, isolate]) => ({ id, title: this.#isolateTitle(isolate) }));
  }
  selectedId() {
    return this.#selectedId;
  }
  select(id) {
    const isolate = this.#isolates.get(id);
    if (!isolate) {
      return;
    }
    this.#selectedId = id;
    const model = isolate.runtimeModel();
    UI3.Context.Context.instance().setFlavor(
      SDK3.CPUProfilerModel.CPUProfilerModel,
      model?.target().model(SDK3.CPUProfilerModel.CPUProfilerModel) ?? null
    );
    this.dispatchEventToListeners("Changed" /* CHANGED */);
  }
  #isolateTitle(isolate) {
    const modelCountByName = /* @__PURE__ */ new Map();
    for (const model of isolate.models()) {
      const target = model.target();
      const name = this.#targetManager.rootTarget() !== target ? target.name() : "";
      const parsedURL = new Common5.ParsedURL.ParsedURL(target.inspectedURL());
      const domain = parsedURL.isValid ? parsedURL.domain() : "";
      const title = target.decorateLabel(domain && name ? `${domain}: ${name}` : name || domain || i18nString9(UIStrings9.empty));
      modelCountByName.set(title, (modelCountByName.get(title) || 0) + 1);
    }
    const modelTitles = [];
    for (const [name, count] of modelCountByName) {
      const modelTitle = count > 1 ? `${name} (${count})` : name;
      modelTitles.push(modelTitle);
    }
    return modelTitles.join(", ") || i18nString9(UIStrings9.empty);
  }
  isolateAdded(isolate) {
    this.#isolates.set(isolate.id(), isolate);
    this.dispatchEventToListeners("Changed" /* CHANGED */);
  }
  isolateRemoved(isolate) {
    if (!this.#isolates.delete(isolate.id())) {
      return;
    }
    if (this.#selectedId === isolate.id()) {
      this.#selectedId = null;
      UI3.Context.Context.instance().setFlavor(SDK3.CPUProfilerModel.CPUProfilerModel, null);
    }
    this.dispatchEventToListeners("Changed" /* CHANGED */);
  }
  isolateChanged(isolate) {
    if (this.#isolates.has(isolate.id())) {
      this.dispatchEventToListeners("Changed" /* CHANGED */);
    }
  }
  targetChanged(event) {
    const target = event.data;
    const model = target.model(SDK3.RuntimeModel.RuntimeModel);
    if (!model) {
      return;
    }
    const isolate = this.#isolateManager.isolateByModel(model);
    if (isolate) {
      this.isolateChanged(isolate);
    }
  }
};

// ../../front_end/panels/timeline/TimelinePanel.ts
import * as Overlays3 from "./overlays/overlays.js";

// ../../front_end/panels/timeline/SaveFileFormatter.ts
var SaveFileFormatter_exports = {};
__export(SaveFileFormatter_exports, {
  arrayOfObjectsJsonGenerator: () => arrayOfObjectsJsonGenerator,
  traceJsonGenerator: () => traceJsonGenerator
});
function* arrayOfObjectsJsonGenerator(arrayOfObjects) {
  const ITEMS_PER_ITERATION = 1e4;
  yield "[\n";
  if (arrayOfObjects.length > 0) {
    const itemsIterator = arrayOfObjects[Symbol.iterator]();
    const firstItem = itemsIterator.next().value;
    yield `  ${JSON.stringify(firstItem)}`;
    let itemsRemaining = ITEMS_PER_ITERATION;
    let itemsJSON = "";
    for (const item6 of itemsIterator) {
      itemsJSON += `,
  ${JSON.stringify(item6)}`;
      itemsRemaining--;
      if (itemsRemaining === 0) {
        yield itemsJSON;
        itemsRemaining = ITEMS_PER_ITERATION;
        itemsJSON = "";
      }
    }
    yield itemsJSON;
  }
  yield "\n]";
}
function* traceJsonGenerator(traceEvents, metadata) {
  if (metadata?.enhancedTraceVersion) {
    metadata = {
      enhancedTraceVersion: metadata.enhancedTraceVersion,
      ...metadata
    };
  }
  yield `{"metadata": ${JSON.stringify(metadata || {}, null, 2)}`;
  yield ',\n"traceEvents": ';
  yield* arrayOfObjectsJsonGenerator(traceEvents);
  yield "}\n";
}

// ../../front_end/panels/timeline/StatusDialog.ts
var StatusDialog_exports = {};
__export(StatusDialog_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW2,
  StatusDialog: () => StatusDialog
});
import "../../ui/legacy/legacy.js";
import * as i18n19 from "../../core/i18n/i18n.js";
import * as Platform7 from "../../core/platform/platform.js";
import * as TextUtils from "../../core/text_utils/text_utils.js";
import * as Workspace from "../../models/workspace/workspace.js";
import * as Buttons from "../../ui/components/buttons/buttons.js";
import * as UI4 from "../../ui/legacy/legacy.js";
import { html as html2, nothing, render as render2 } from "../../ui/lit/lit.js";
import * as VisualLogging2 from "../../ui/visual_logging/visual_logging.js";

// gen/front_end/panels/timeline/timelineStatusDialog.css.js
var timelineStatusDialog_css_default = `/*
 * Copyright 2015 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

.timeline-status-dialog {
  display: flex;
  flex-direction: column;
  padding: var(--sys-size-8) var(--sys-size-8) var(--sys-size-6);
  align-self: center;
  background-color: var(--sys-color-cdt-base-container);
  box-shadow: var(--drop-shadow);
  border-radius: var(--sys-shape-corner-small);
}

.status-dialog-line {
  margin: var(--sys-size-2);
  height: var(--sys-size-7);
  min-height: auto;
  display: flex;
  align-items: baseline;
  font-variant-numeric: tabular-nums;
}

.status-dialog-line .label {
  display: inline-block;
  width: var(--sys-size-19);
  text-align: right;
  color: var(--sys-color-on-surface);
  margin-right: var(--sys-size-5);
}

.timeline-status-dialog .progress .indicator-container {
  display: inline-block;
  width: var(--sys-size-25);
  height: var(--sys-size-5);
  background-color: var(--sys-color-surface5);
}

.timeline-status-dialog .progress .indicator {
  background-color: var(--sys-color-primary);
  height: 100%;
  width: 0;
  margin: 0;
}

.timeline-status-dialog .stop-button {
  margin-top: var(--sys-size-5);
  height: 100%;
  align-self: flex-end;
}

.timeline-status-dialog .stop-button button {
  border-radius: var(--sys-shape-corner-medium-small);
}

@media (forced-colors: active) {
  .timeline-status-dialog {
    border: var(--sys-size-1) solid canvastext;
  }

  .timeline-status-dialog .progress .indicator-container {
    border: var(--sys-size-1) solid ButtonText;
    background-color: ButtonFace;
  }

  .timeline-status-dialog .progress .indicator {
    forced-color-adjust: none;
    background-color: ButtonText;
  }
}

:host {
  container-type: inline-size;
}

/* 326 is the widths above (200 + 80) + a bunch of padding. calc() can't be used here sadly */
@container (max-width: 326px) {
  .timeline-status-dialog {
    box-shadow: none;

    .stop-button {
      align-self: center;
    }
  }

  .status-dialog-line {
    flex-direction: column;

    .label {
      display: none;
    }
  }
}

/*# sourceURL=${import.meta.resolve("./timelineStatusDialog.css")} */`;

// ../../front_end/panels/timeline/StatusDialog.ts
var UIStrings10 = {
  /**
   * @description Button label to download the trace file after an error in the status dialog.
   */
  downloadAfterError: "Download trace",
  /**
   * @description Label for the status field in the status dialog.
   */
  status: "Status",
  /**
   * @description Label for the elapsed time field in the status dialog.
   */
  time: "Time",
  /**
   * @description Label for the description field in the status dialog.
   */
  description: "Description",
  /**
   * @description Button label to stop recording in the status dialog.
   */
  stop: "Stop"
};
var str_10 = i18n19.i18n.registerUIStrings("panels/timeline/StatusDialog.ts", UIStrings10);
var i18nString10 = i18n19.i18n.getLocalizedString.bind(void 0, str_10);
var DEFAULT_VIEW2 = (input, output, target) => {
  render2(html2`
    <style>${timelineStatusDialog_css_default}</style>
    <div class="timeline-status-dialog">
      <div class="status-dialog-line status">
        <div class="label">${i18nString10(UIStrings10.status)}</div>
        <div class="content" role="status">${input.statusText}</div>
      </div>
      ${input.showTimer ? html2`
        <div class="status-dialog-line time">
          <div class="label">${i18nString10(UIStrings10.time)}</div>
          <div class="content">${input.timeText}</div>
        </div>
      ` : nothing}
      ${input.showProgress ? html2`
        <div class="status-dialog-line progress">
          <div class="label">${input.progressActivity}</div>
          <div class="indicator-container">
            <div class="indicator"
              style="width: ${input.progressPercent.toFixed(1)}%"
              role="progressbar"
              aria-valuemin="0"
              aria-valuemax="100"
              aria-valuenow=${input.progressPercent}>
            </div>
          </div>
        </div>
      ` : nothing}
      ${input.descriptionText !== void 0 ? html2`
        <div class="status-dialog-line description">
          <div class="label">${i18nString10(UIStrings10.description)}</div>
          <div class="content">${input.descriptionText}</div>
        </div>
      ` : nothing}
      <div class="stop-button">
        ${input.showDownloadButton ? html2`
          <devtools-button
            .variant=${Buttons.Button.Variant.OUTLINED}
            .disabled=${input.downloadButtonDisabled}
            @click=${input.onDownloadClick}
            .jslogContext=${"timeline.download-after-error"}
          >${i18nString10(UIStrings10.downloadAfterError)}</devtools-button>
        ` : nothing}
        ${!input.hideStopButton ? html2`
          <devtools-button
            .variant=${Buttons.Button.Variant.PRIMARY}
            @click=${input.onStopClick}
            .jslogContext=${"timeline.stop-recording"}
            ?autofocus=${input.focusStopButton}
          >${input.buttonText}</devtools-button>
        ` : nothing}
      </div>
    </div>
  `, target, { container: { attributes: { jslog: `${VisualLogging2.dialog("timeline-status").track({ resize: true })}` } } });
};
var StatusDialog = class extends UI4.Widget.VBox {
  #view;
  #statusText = "";
  #showTimer;
  #timeText = "";
  #showProgress;
  #progressActivity = "";
  #progressPercent = 0;
  #descriptionText;
  #buttonText;
  #hideStopButton;
  #focusStopButton = false;
  #showDownloadButton = false;
  #downloadButtonDisabled = true;
  #onButtonClickCallback;
  #startTime;
  #timeUpdateTimer;
  #rawEvents;
  constructor(options, onButtonClickCallback, view = DEFAULT_VIEW2) {
    super({ useShadowDom: "pure" });
    this.#view = view;
    this.#showTimer = Boolean(options.showTimer);
    this.#showProgress = Boolean(options.showProgress);
    this.#descriptionText = options.description;
    this.#buttonText = options.buttonText || i18nString10(UIStrings10.stop);
    this.#hideStopButton = options.hideStopButton;
    this.#onButtonClickCallback = onButtonClickCallback;
  }
  finish() {
    this.#stopTimer();
    this.#hideStopButton = true;
    this.requestUpdate();
  }
  async #downloadRawTraceAfterError() {
    if (!this.#rawEvents || this.#rawEvents.length === 0) {
      return;
    }
    const traceStart = Platform7.DateUtilities.toISO8601Compact(/* @__PURE__ */ new Date());
    const fileName = `Trace-Load-Error-${traceStart}.json`;
    const formattedTraceIter = traceJsonGenerator(this.#rawEvents, {});
    const traceAsString = Array.from(formattedTraceIter).join("");
    await Workspace.FileManager.FileManager.instance().save(
      fileName,
      new TextUtils.ContentData.ContentData(
        traceAsString,
        /* isBase64=*/
        false,
        "application/json"
      ),
      /* forceSaveAs=*/
      true
    );
    Workspace.FileManager.FileManager.instance().close(fileName);
  }
  enableDownloadOfEvents(rawEvents) {
    this.#rawEvents = rawEvents;
    this.#showDownloadButton = true;
    this.#downloadButtonDisabled = false;
    this.requestUpdate();
  }
  remove() {
    this.element.parentNode?.classList.remove("opaque", "tinted");
    this.#stopTimer();
    this.detach();
  }
  showPane(parent, mode = "opaque") {
    this.show(parent);
    parent.classList.toggle("tinted", mode === "tinted");
    parent.classList.toggle("opaque", mode === "opaque");
  }
  enableAndFocusButton() {
    this.#hideStopButton = false;
    this.#focusStopButton = true;
    this.requestUpdate();
  }
  updateStatus(text) {
    this.#statusText = text;
    this.requestUpdate();
  }
  updateProgressBar(activity, percent) {
    this.#progressActivity = activity;
    this.#progressPercent = percent;
    this.#updateTimerTick();
    this.requestUpdate();
  }
  startTimer() {
    this.#startTime = Date.now();
    this.#timeUpdateTimer = window.setInterval(this.#updateTimerTick.bind(this), 100);
    this.#updateTimerTick();
  }
  #stopTimer() {
    if (!this.#timeUpdateTimer) {
      return;
    }
    clearInterval(this.#timeUpdateTimer);
    this.#updateTimerTick();
    this.#timeUpdateTimer = void 0;
  }
  #updateTimerTick() {
    if (!this.#timeUpdateTimer || !this.#showTimer) {
      return;
    }
    const seconds = (Date.now() - this.#startTime) / 1e3;
    this.#timeText = i18n19.TimeUtilities.preciseSecondsToString(seconds, 1);
    this.requestUpdate();
  }
  performUpdate() {
    this.#view(
      {
        statusText: this.#statusText,
        showTimer: this.#showTimer,
        timeText: this.#timeText,
        showProgress: this.#showProgress,
        progressActivity: this.#progressActivity,
        progressPercent: this.#progressPercent,
        descriptionText: this.#descriptionText,
        buttonText: this.#buttonText,
        hideStopButton: this.#hideStopButton,
        focusStopButton: this.#focusStopButton,
        showDownloadButton: this.#showDownloadButton,
        downloadButtonDisabled: this.#downloadButtonDisabled,
        onStopClick: () => {
          void this.#onButtonClickCallback();
        },
        onDownloadClick: () => {
          void this.#downloadRawTraceAfterError();
        }
      },
      void 0,
      this.contentElement
    );
    this.#focusStopButton = false;
  }
  wasShown() {
    super.wasShown();
    this.requestUpdate();
  }
};

// ../../front_end/panels/timeline/TimelineController.ts
var TimelineController_exports = {};
__export(TimelineController_exports, {
  TimelineController: () => TimelineController
});
import * as Common6 from "../../core/common/common.js";
import * as i18n21 from "../../core/i18n/i18n.js";
import * as SDK5 from "../../core/sdk/sdk.js";
import * as CrUXManager from "../../models/crux-manager/crux-manager.js";
import * as LiveMetrics from "../../models/live-metrics/live-metrics.js";
import * as Trace15 from "../../models/trace/trace.js";
import * as PanelCommon from "../common/common.js";
import * as MobileThrottling from "../mobile_throttling/mobile_throttling.js";
import * as Tracing2 from "../../services/tracing/tracing.js";
import * as SettingsUI3 from "../../ui/settings/settings.js";

// ../../front_end/panels/timeline/RecordingMetadata.ts
var RecordingMetadata_exports = {};
__export(RecordingMetadata_exports, {
  forCPUProfile: () => forCPUProfile,
  forTrace: () => forTrace
});
import * as SDK4 from "../../core/sdk/sdk.js";
import * as EmulationModel from "../../models/emulation/emulation.js";
import * as Trace14 from "../../models/trace/trace.js";
function forCPUProfile() {
  return {
    dataOrigin: Trace14.Types.File.DataOrigin.CPU_PROFILE
  };
}
async function forTrace(dataFromController = {}) {
  try {
    return await innerForTraceCalculate(dataFromController);
  } catch {
    return {};
  }
}
async function innerForTraceCalculate({ recordingStartTime, cruxFieldData } = {}) {
  const deviceModeModel = EmulationModel.DeviceModeModel.DeviceModeModel.tryInstance();
  let emulatedDeviceTitle;
  if (deviceModeModel?.type() === EmulationModel.DeviceModeModel.Type.Device) {
    emulatedDeviceTitle = deviceModeModel.device()?.title;
  } else if (deviceModeModel?.type() === EmulationModel.DeviceModeModel.Type.Responsive) {
    emulatedDeviceTitle = "Responsive";
  }
  const cpuThrottling = SDK4.CPUThrottlingManager.CPUThrottlingManager.instance().cpuThrottlingRate();
  const networkConditions = SDK4.NetworkManager.MultitargetNetworkManager.instance().isThrottling() ? SDK4.NetworkManager.MultitargetNetworkManager.instance().networkConditions() : void 0;
  let networkThrottlingConditions;
  let networkTitle;
  if (networkConditions) {
    networkThrottlingConditions = {
      download: networkConditions.download,
      upload: networkConditions.upload,
      latency: networkConditions.latency,
      packetLoss: networkConditions.packetLoss,
      packetQueueLength: networkConditions.packetQueueLength,
      packetReordering: networkConditions.packetReordering,
      targetLatency: networkConditions.targetLatency,
      key: networkConditions.key
    };
    networkTitle = typeof networkConditions.title === "function" ? networkConditions.title() : networkConditions.title;
  }
  return {
    source: "DevTools",
    startTime: recordingStartTime ? new Date(recordingStartTime).toJSON() : void 0,
    // ISO-8601 timestamp
    emulatedDeviceTitle,
    cpuThrottling: cpuThrottling !== 1 ? cpuThrottling : void 0,
    networkThrottling: networkTitle,
    networkThrottlingConditions,
    dataOrigin: Trace14.Types.File.DataOrigin.TRACE_EVENTS,
    cruxFieldData: cruxFieldData ?? void 0,
    hostDPR: window.devicePixelRatio
  };
}

// ../../front_end/panels/timeline/TimelineController.ts
var UIStrings11 = {
  /**
   * @description Status text shown in the Performance panel when tracing is being initialized.
   */
  initializingTracing: "Initializing tracing\u2026",
  /**
   * @description Status text shown in the Performance panel while recording a trace.
   */
  tracing: "Tracing\u2026",
  /**
   * @description Error message shown when performance trace recording is not supported for the selected target type in the Performance panel.
   */
  tracingNotSupported: "Performance trace recording not supported for this type of target",
  /**
   * @description Status text shown in the status dialog while waiting for the page load event.
   */
  waitingForLoadEvent: "Waiting for load event\u2026",
  /**
   * @description Status text shown in the status dialog while waiting for the page load event and five additional seconds.
   */
  waitingForLoadEventPlus5Seconds: "Waiting for load event (+5s)\u2026"
};
var str_11 = i18n21.i18n.registerUIStrings("panels/timeline/TimelineController.ts", UIStrings11);
var i18nString11 = i18n21.i18n.getLocalizedString.bind(void 0, str_11);
var StatusChecker = class {
  #checkers = [];
  #listener = null;
  #currentStatus = null;
  add(title, promise) {
    const item6 = { title, complete: false };
    this.#checkers.push(item6);
    void promise.finally(() => {
      item6.complete = true;
      this.#evaluate();
    });
  }
  setListener(listener) {
    this.#listener = null;
    this.#evaluate();
    this.#listener = listener;
    listener(this.#currentStatus);
  }
  removeListener() {
    this.#listener = null;
  }
  #evaluate() {
    let nextStatus = null;
    for (const checker of this.#checkers) {
      if (!checker.complete) {
        nextStatus = checker.title;
        break;
      }
    }
    if (nextStatus !== this.#currentStatus) {
      this.#currentStatus = nextStatus;
      if (this.#listener) {
        this.#listener(nextStatus);
      }
    }
  }
};
var TimelineController = class {
  primaryPageTarget;
  rootTarget;
  tracingManager;
  #collectedEvents = [];
  #navigationUrls = [];
  #fieldData = null;
  #recordingStartTime = null;
  client;
  tracingCompletePromise = null;
  // These properties are only used for "Reload and record".
  #statusChecker = null;
  #loadEventFiredCb = null;
  /**
   * We always need to profile against the DevTools root target, which is
   * the target that DevTools is attached to.
   *
   * In most cases, this will be the tab that DevTools is inspecting.
   * Now pre-rendering is active, tabs can have multiple pages - only one
   * of which the user is being shown. This is the "primary page" and hence
   * why in code we have "primaryPageTarget". When there's a prerendered
   * page in a background, tab target would have multiple subtargets, one
   * of them being primaryPageTarget.
   *
   * The problems with using primary page target for tracing are:
   * 1. Performance trace doesn't include information from the other pages on
   *    the tab which is probably not what the user wants as it does not
   *    reflect reality.
   * 2. Capturing trace never finishes after prerendering activation as
   *    we've started on one target and ending on another one, and
   *    tracingComplete event never gets processed.
   *
   * However, when we want to look at the URL of the current page, we need
   * to use the primaryPageTarget to ensure we get the URL of the tab and
   * the tab's page that is being shown to the user. This is because the tab
   * target (which is what rootTarget is) only exposes the Target and Tracing
   * domains. We need the Page target to navigate as it implements the Page
   * domain. That is why here we have to store both.
   **/
  constructor(rootTarget, primaryPageTarget, client) {
    this.primaryPageTarget = primaryPageTarget;
    this.rootTarget = rootTarget;
    this.tracingManager = rootTarget.model(Tracing2.TracingManager.TracingManager);
    this.client = client;
  }
  async dispose() {
    if (this.tracingManager) {
      await this.tracingManager.reset();
    }
  }
  async #navigateToAboutBlank() {
    const resourceModel = this.primaryPageTarget.model(SDK5.ResourceTreeModel.ResourceTreeModel);
    if (!resourceModel) {
      throw new Error("Could not load resourceModel");
    }
    const { promise, resolve, reject } = Promise.withResolvers();
    function waitForAboutBlank(event) {
      if (event.data.url === "about:blank") {
        resolve();
      } else {
        reject(new Error(`Unexpected navigation to ${event.data.url}`));
      }
    }
    resourceModel.addEventListener(SDK5.ResourceTreeModel.Events.FrameNavigated, waitForAboutBlank);
    try {
      await Promise.all([
        promise,
        resourceModel.navigate("about:blank")
      ]);
    } finally {
      resourceModel.removeEventListener(SDK5.ResourceTreeModel.Events.FrameNavigated, waitForAboutBlank);
      resolve();
    }
  }
  async #navigateWithSDK(url) {
    const resourceModel = this.primaryPageTarget.model(SDK5.ResourceTreeModel.ResourceTreeModel);
    if (!resourceModel) {
      throw new Error("expected to find ResourceTreeModel");
    }
    const loadPromiseWithResolvers = Promise.withResolvers();
    this.#loadEventFiredCb = loadPromiseWithResolvers.resolve;
    SDK5.TargetManager.TargetManager.instance().addModelListener(
      SDK5.ResourceTreeModel.ResourceTreeModel,
      SDK5.ResourceTreeModel.Events.Load,
      this.#onLoadEventFired,
      this
    );
    void resourceModel.navigate(url);
    await loadPromiseWithResolvers.promise;
  }
  async startRecording(options) {
    this.client.recordingStatus(i18nString11(UIStrings11.initializingTracing));
    if (options.navigateToUrl) {
      await this.#navigateToAboutBlank();
    }
    const categoriesArray = this.#categoriesForRecording(options);
    const screenshotOptions = {};
    if (options.captureFilmStrip) {
      if (options.screenshotMaxSize !== void 0) {
        screenshotOptions.screenshotMaxSize = options.screenshotMaxSize;
      }
      if (options.screenshotMaxCount !== void 0) {
        screenshotOptions.screenshotMaxCount = options.screenshotMaxCount;
      }
    }
    await LiveMetrics.LiveMetrics.instance().disable();
    SDK5.TargetManager.TargetManager.instance().addModelListener(
      SDK5.ResourceTreeModel.ResourceTreeModel,
      SDK5.ResourceTreeModel.Events.FrameNavigated,
      this.#onFrameNavigated,
      this
    );
    this.#navigationUrls = [];
    this.#fieldData = null;
    this.#recordingStartTime = Date.now();
    const response = await this.startRecordingWithCategories(categoriesArray.join(","), screenshotOptions);
    if (response.getError()) {
      await SDK5.TargetManager.TargetManager.instance().resumeAllTargets();
      throw new Error(response.getError());
    }
    if (!options.navigateToUrl) {
      this.client.recordingStatus(i18nString11(UIStrings11.tracing));
      return;
    }
    this.#statusChecker?.removeListener();
    this.#statusChecker = new StatusChecker();
    const loadEvent = this.#navigateWithSDK(options.navigateToUrl);
    this.#statusChecker.add(i18nString11(UIStrings11.waitingForLoadEvent), loadEvent);
    this.#statusChecker.add(
      i18nString11(UIStrings11.waitingForLoadEventPlus5Seconds),
      loadEvent.then(() => new Promise((resolve) => setTimeout(resolve, 5e3)))
    );
    this.#statusChecker.setListener((status) => {
      if (status === null) {
        void this.stopRecording();
      } else {
        this.client.recordingStatus(status);
      }
    });
  }
  async #onFrameNavigated(event) {
    if (!event.data.isPrimaryFrame()) {
      return;
    }
    this.#navigationUrls.push(event.data.url);
  }
  async #onLoadEventFired(event) {
    if (!event.data.resourceTreeModel.mainFrame?.isPrimaryFrame()) {
      return;
    }
    this.#loadEventFiredCb?.();
  }
  async stopRecording() {
    this.#statusChecker?.removeListener();
    this.#statusChecker = null;
    this.#loadEventFiredCb = null;
    if (this.tracingManager) {
      this.tracingManager.stop();
    }
    SDK5.TargetManager.TargetManager.instance().removeModelListener(
      SDK5.ResourceTreeModel.ResourceTreeModel,
      SDK5.ResourceTreeModel.Events.FrameNavigated,
      this.#onFrameNavigated,
      this
    );
    SDK5.TargetManager.TargetManager.instance().removeModelListener(
      SDK5.ResourceTreeModel.ResourceTreeModel,
      SDK5.ResourceTreeModel.Events.Load,
      this.#onLoadEventFired,
      this
    );
    const throttlingManager = MobileThrottling.ThrottlingManager.throttlingManager();
    const optionDuringRecording = throttlingManager.cpuThrottlingOption();
    throttlingManager.setCPUThrottlingOption(PanelCommon.CPUThrottlingOption.NoThrottlingOption);
    this.client.loadingStarted();
    SDK5.SourceMap.SourceMap.retainRawSourceMaps = true;
    const [fieldData] = await Promise.all([
      this.fetchFieldData(),
      // TODO(crbug.com/366072294): Report the progress of this resumption, as it can be lengthy on heavy pages.
      SDK5.TargetManager.TargetManager.instance().resumeAllTargets(),
      this.waitForTracingToStop()
    ]).catch((e) => {
      SDK5.SourceMap.SourceMap.retainRawSourceMaps = false;
      throw e;
    });
    this.#fieldData = fieldData;
    throttlingManager.setCPUThrottlingOption(optionDuringRecording);
    await this.allSourcesFinished();
    await LiveMetrics.LiveMetrics.instance().enable();
  }
  async fetchFieldData() {
    const cruxManager = CrUXManager.CrUXManager.instance();
    if (!cruxManager.isEnabled() || !navigator.onLine) {
      return null;
    }
    const urls = [...new Set(this.#navigationUrls)];
    return await Promise.all(urls.map((url) => cruxManager.getFieldDataForPage(url)));
  }
  async waitForTracingToStop() {
    if (this.tracingManager) {
      await this.tracingCompletePromise?.promise;
    }
  }
  async startRecordingWithCategories(categories2, tracingStartOptions = {}) {
    if (!this.tracingManager) {
      throw new Error(i18nString11(UIStrings11.tracingNotSupported));
    }
    await SDK5.TargetManager.TargetManager.instance().suspendAllTargets("performance-timeline");
    this.tracingCompletePromise = Promise.withResolvers();
    const response = await this.tracingManager.start(this, categories2, tracingStartOptions);
    await this.warmupJsProfiler();
    PanelCommon.ExtensionServer.ExtensionServer.instance().profilingStarted();
    return response;
  }
  // CPUProfiler::StartProfiling has a non-trivial cost and we'd prefer it not happen within an
  // interaction as that complicates debugging interaction latency.
  // To trigger the StartProfiling interrupt and get the warmup cost out of the way, we send a
  // very soft invocation to V8.https://crbug.com/1358602
  async warmupJsProfiler() {
    const runtimeModel = this.primaryPageTarget.model(SDK5.RuntimeModel.RuntimeModel);
    if (!runtimeModel) {
      return;
    }
    await runtimeModel.agent.invoke_evaluate({
      expression: "(async function(){ await 1; })()",
      throwOnSideEffect: true
    });
  }
  traceEventsCollected(events) {
    this.#collectedEvents.push(...events);
  }
  tracingComplete() {
    if (!this.tracingCompletePromise) {
      return;
    }
    this.tracingCompletePromise.resolve(void 0);
    this.tracingCompletePromise = null;
  }
  async allSourcesFinished() {
    PanelCommon.ExtensionServer.ExtensionServer.instance().profilingStopped();
    this.client.processingStarted();
    const metadata = await forTrace({
      recordingStartTime: this.#recordingStartTime ?? void 0,
      cruxFieldData: this.#fieldData ?? void 0
    });
    await this.client.loadingComplete(
      this.#collectedEvents,
      /* exclusiveFilter= */
      null,
      metadata
    );
    this.client.loadingCompleteForTest();
    SDK5.SourceMap.SourceMap.retainRawSourceMaps = false;
  }
  tracingBufferUsage(usage) {
    this.client.recordingProgress(usage);
  }
  eventsRetrievalProgress(progress) {
    this.client.loadingProgress(progress);
  }
  #categoriesForRecording(options) {
    const categoriesArray = [
      Common6.Settings.Settings.instance().resolve(SettingsUI3.TimelineSettings.timelineShowAllEventsSettingDescriptor).get() ? "*" : "-*",
      ...Trace15.Types.Events.DefaultCategories
    ];
    if (options.enableJSSampling) {
      categoriesArray.push(...Trace15.Types.Events.OptionalCategories.JsSampling);
    }
    if (Common6.Settings.Settings.instance().resolve(SettingsUI3.TimelineSettings.timelineInvalidationTrackingSettingDescriptor).get()) {
      categoriesArray.push(...Trace15.Types.Events.OptionalCategories.InvalidationTracking);
    }
    if (options.capturePictures) {
      categoriesArray.push(...Trace15.Types.Events.OptionalCategories.AdvancedPaint);
    }
    if (options.captureFilmStrip) {
      categoriesArray.push(...Trace15.Types.Events.OptionalCategories.Screenshot);
    }
    if (options.captureSelectorStats) {
      categoriesArray.push(...Trace15.Types.Events.OptionalCategories.CssSelectorStats);
    }
    return categoriesArray;
  }
};

// ../../front_end/panels/timeline/TimelineHistoryManager.ts
var TimelineHistoryManager_exports = {};
__export(TimelineHistoryManager_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW3,
  DropDown: () => DropDown,
  Events: () => Events2,
  LANDING_PAGE_INDEX_DROPDOWN_CHOICE: () => LANDING_PAGE_INDEX_DROPDOWN_CHOICE,
  TimelineHistoryManager: () => TimelineHistoryManager,
  maxRecordings: () => maxRecordings,
  previewWidth: () => previewWidth,
  renderHistoryButton: () => renderHistoryButton
});
import * as Common7 from "../../core/common/common.js";
import * as i18n25 from "../../core/i18n/i18n.js";
import * as Platform8 from "../../core/platform/platform.js";
import * as Trace17 from "../../models/trace/trace.js";
import * as UI6 from "../../ui/legacy/legacy.js";
import { Directives as Directives3, html as html4, nothing as nothing3, render as render4 } from "../../ui/lit/lit.js";
import * as VisualLogging4 from "../../ui/visual_logging/visual_logging.js";

// ../../front_end/panels/timeline/TimelineEventOverview.ts
var TimelineEventOverview_exports = {};
__export(TimelineEventOverview_exports, {
  Quantizer: () => Quantizer,
  TimelineEventOverview: () => TimelineEventOverview,
  TimelineEventOverviewCPUActivity: () => TimelineEventOverviewCPUActivity,
  TimelineEventOverviewMemory: () => TimelineEventOverviewMemory,
  TimelineEventOverviewNetwork: () => TimelineEventOverviewNetwork,
  TimelineEventOverviewResponsiveness: () => TimelineEventOverviewResponsiveness,
  TimelineFilmStripOverview: () => TimelineFilmStripOverview
});
import * as i18n23 from "../../core/i18n/i18n.js";
import * as Trace16 from "../../models/trace/trace.js";
import * as TraceBounds5 from "../../services/trace_bounds/trace_bounds.js";
import * as PerfUI9 from "../../ui/legacy/components/perf_ui/perf_ui.js";
import * as UI5 from "../../ui/legacy/legacy.js";
import * as ThemeSupport11 from "../../ui/legacy/theme_support/theme_support.js";
import { Directives as Directives2, html as html3, nothing as nothing2, render as render3 } from "../../ui/lit/lit.js";
import * as VisualLogging3 from "../../ui/visual_logging/visual_logging.js";

// gen/front_end/panels/timeline/timelineEventOverview.css.js
var timelineEventOverview_css_default = `/*
 * Copyright 2026 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  :scope {
    margin-top: var(--sys-size-2);
    justify-content: center;

    &#timeline-overview-responsiveness {
      flex-basis: var(--sys-size-4);
      margin-top: 0;
    }

    &#timeline-overview-cpu-activity {
      flex-basis: var(--sys-size-9);
    }

    &#timeline-overview-network {
      flex-basis: var(--sys-size-5);
    }

    &#timeline-overview-filmstrip {
      flex-basis: var(--sys-size-12);
    }

    &#timeline-overview-memory {
      flex-basis: var(--sys-size-9);
    }

    &#timeline-overview-network::before,
    &#timeline-overview-cpu-activity::before {
      content: "";
      position: absolute;
      left: 0;
      right: 0;
      bottom: 0;
      border-bottom: var(--sys-size-1) solid var(--divider-line);
      z-index: -200;
    }
  }

  .timeline-overview-strip-title {
    color: var(--sys-color-token-subtle);
    font-size: var(--sys-typescale-body5-size);
    font-weight: bold;
    z-index: 100;
    background-color: var(--sys-color-cdt-base-container);
    padding: 0 var(--sys-size-3);
    position: absolute;
    /* 2px upward offset (--sys-size-2 = 2px) matching parent .overview-strip top margin */
    top: calc(var(--sys-size-2) * -1);
    right: 0;
  }

  canvas {
    width: 100%;
    height: 100%;
  }

  .background {
    z-index: -10;
  }

  .memory-graph-label {
    position: absolute;
    right: 0;
    bottom: 0;
    font-size: var(--sys-size-5);
    color: var(--sys-color-token-subtle);
    white-space: nowrap;
    padding: 0 var(--sys-size-3);
    background-color: var(--sys-color-cdt-base-container);
  }
}

/*# sourceURL=${import.meta.resolve("./timelineEventOverview.css")} */`;

// ../../front_end/panels/timeline/TimelineEventOverview.ts
var { ifDefined, ref: ref2 } = Directives2;
var OVERVIEW_STRIP_VIEW = (input, output, target) => {
  render3(html3`
    <style>${timelineEventOverview_css_default}</style>
    ${input.title ? html3`<div class="timeline-overview-strip-title">${input.title}</div>` : nothing2}
    ${input.hasBackgroundCanvas ? html3`
      <canvas
        class="fill background"
        ${ref2((el) => {
    output.backgroundCanvas = el instanceof HTMLCanvasElement ? el : void 0;
  })}
      ></canvas>
    ` : nothing2}
    ${input.heapSizeText !== void 0 ? html3`
      <div class="memory-graph-label">${input.heapSizeText}</div>
    ` : nothing2}
  `, target, {
    container: {
      classes: ["overview-strip"],
      attributes: {
        id: `timeline-overview-${input.id}`,
        ...input.jslog ? { jslog: input.jslog } : {}
      }
    }
  });
};
var FILM_STRIP_INFO_VIEW = (input, _output, target) => {
  render3(html3`
    <div class="frame">
      ${input.hasThumbnail ? html3`
        <div class="thumbnail">
          <img
            src=${ifDefined(input.imageSrc)}
            width=${ifDefined(input.width)}
            height=${ifDefined(input.height)}
          />
        </div>
      ` : nothing2}
    </div>
  `, target);
};
var UIStrings12 = {
  /**
   * @description Label for the network overview strip in the Performance panel.
   */
  net: "NET",
  /**
   * @description Label for the CPU overview strip in the Performance panel.
   */
  cpu: "CPU",
  /**
   * @description Label for the heap memory overview strip in the Performance
   * panel.
   */
  heap: "HEAP",
  /**
   * @description Range label for minimum and maximum heap size in the heap
   * memory overview strip of the Performance panel.
   * @example {10 MB} PH1
   * @example {30 MB} PH2
   */
  sSDash: "{PH1} \u2013 {PH2}"
};
var str_12 = i18n23.i18n.registerUIStrings("panels/timeline/TimelineEventOverview.ts", UIStrings12);
var i18nString12 = i18n23.i18n.getLocalizedString.bind(void 0, str_12);
var TimelineEventOverview = class extends PerfUI9.TimelineOverviewPane.TimelineOverviewBase {
  #id;
  title;
  constructor(id, title, options, output) {
    super();
    this.#id = id;
    this.title = title;
    this.renderStrip(options, output);
  }
  renderStrip(options, output = {}) {
    OVERVIEW_STRIP_VIEW(
      {
        id: this.#id,
        title: this.title,
        jslog: options?.jslog,
        hasBackgroundCanvas: options?.hasBackgroundCanvas,
        heapSizeText: options?.heapSizeText
      },
      output,
      this.element
    );
  }
  renderBar(begin, end, position, height, color) {
    const x = begin;
    const width = end - begin;
    const ctx = this.context();
    ctx.fillStyle = color;
    ctx.fillRect(x, position, width, height);
  }
};
var TimelineEventOverviewNetwork = class extends TimelineEventOverview {
  #parsedTrace;
  constructor(parsedTrace) {
    super("network", i18nString12(UIStrings12.net));
    this.#parsedTrace = parsedTrace;
  }
  update(start, end) {
    this.resetCanvas();
    this.#renderWithParsedTrace(start, end);
  }
  #renderWithParsedTrace(start, end) {
    if (!this.#parsedTrace) {
      return;
    }
    const traceBoundsMilli = start && end ? {
      min: start,
      max: end,
      range: end - start
    } : Trace16.Helpers.Timing.traceWindowMilliSeconds(this.#parsedTrace.data.Meta.traceBounds);
    const pathHeight = this.height() / 2;
    const canvasWidth = this.width();
    const scale = canvasWidth / traceBoundsMilli.range;
    const highPath = new Path2D();
    const lowPath = new Path2D();
    for (const request of this.#parsedTrace.data.NetworkRequests.byTime) {
      const path = Trace16.Helpers.Network.isSyntheticNetworkRequestHighPriority(request) ? highPath : lowPath;
      const { startTime, endTime } = Trace16.Helpers.Timing.eventTimingsMilliSeconds(request);
      const rectStart = Math.max(Math.floor((startTime - traceBoundsMilli.min) * scale), 0);
      const rectEnd = Math.min(Math.ceil((endTime - traceBoundsMilli.min) * scale + 1), canvasWidth);
      path.rect(rectStart, 0, rectEnd - rectStart, pathHeight - 1);
    }
    const ctx = this.context();
    ctx.save();
    ctx.fillStyle = "hsl(214, 60%, 60%)";
    ctx.fill(highPath);
    ctx.translate(0, pathHeight);
    ctx.fillStyle = "hsl(214, 80%, 80%)";
    ctx.fill(lowPath);
    ctx.restore();
  }
};
var categoryToIndex = /* @__PURE__ */ new WeakMap();
var TimelineEventOverviewCPUActivity = class extends TimelineEventOverview {
  backgroundCanvas;
  #parsedTrace;
  #drawn = false;
  #start;
  #end;
  constructor(parsedTrace) {
    const output = {};
    super("cpu-activity", i18nString12(UIStrings12.cpu), { hasBackgroundCanvas: true }, output);
    this.#parsedTrace = parsedTrace;
    if (!output.backgroundCanvas) {
      throw new Error("Could not create background canvas");
    }
    this.backgroundCanvas = output.backgroundCanvas;
    this.#start = Trace16.Helpers.Timing.traceWindowMilliSeconds(parsedTrace.data.Meta.traceBounds).min;
    this.#end = Trace16.Helpers.Timing.traceWindowMilliSeconds(parsedTrace.data.Meta.traceBounds).max;
  }
  #entryCategory(entry) {
    if (Trace16.Types.Events.isProfileCall(entry) && entry.callFrame.functionName === "(idle)") {
      return Trace16.Styles.EventCategory.IDLE;
    }
    if (Trace16.Types.Events.isProfileCall(entry) && entry.callFrame.functionName === "(program)") {
      return Trace16.Styles.EventCategory.OTHER;
    }
    const eventStyle = Trace16.Styles.getEventStyle(entry.name)?.category || Trace16.Styles.getCategoryStyles().other;
    const categoryName = eventStyle.name;
    return categoryName;
  }
  resetCanvas() {
    super.resetCanvas();
    this.#drawn = false;
    this.backgroundCanvas.width = this.element.clientWidth * window.devicePixelRatio;
    this.backgroundCanvas.height = this.element.clientHeight * window.devicePixelRatio;
  }
  #draw(parsedTrace) {
    const quantSizePx = 4 * window.devicePixelRatio;
    const width = this.width();
    const height = this.height();
    const baseLine = height;
    const timeRange = this.#end - this.#start;
    const scale = width / timeRange;
    const quantTime = quantSizePx / scale;
    const categories2 = Trace16.Styles.getCategoryStyles();
    const categoryOrder = Trace16.Styles.getTimelineMainEventCategories();
    const otherIndex = categoryOrder.indexOf(Trace16.Styles.EventCategory.OTHER);
    const idleIndex = 0;
    console.assert(idleIndex === categoryOrder.indexOf(Trace16.Styles.EventCategory.IDLE));
    for (let i = 0; i < categoryOrder.length; ++i) {
      categoryToIndex.set(categories2[categoryOrder[i]], i);
    }
    const drawThreadEntries = (context, threadData) => {
      const quantizer = new Quantizer(this.#start, quantTime, drawSample);
      let x = 0;
      const categoryIndexStack = [];
      const paths = [];
      const lastY = [];
      for (let i = 0; i < categoryOrder.length; ++i) {
        paths[i] = new Path2D();
        paths[i].moveTo(0, height);
        lastY[i] = height;
      }
      function drawSample(counters) {
        let y = baseLine;
        for (let i = idleIndex + 1; i < categoryOrder.length; ++i) {
          const h = (counters[i] || 0) / quantTime * height;
          y -= h;
          paths[i].bezierCurveTo(x, lastY[i], x, y, x + quantSizePx / 2, y);
          lastY[i] = y;
        }
        x += quantSizePx;
      }
      const onEntryStart = (entry) => {
        const category = this.#entryCategory(entry);
        if (!category || category === "idle") {
          return;
        }
        const startTimeMilli = Trace16.Helpers.Timing.microToMilli(entry.ts);
        const index = categoryIndexStack.length ? categoryIndexStack[categoryIndexStack.length - 1] : idleIndex;
        quantizer.appendInterval(startTimeMilli, index);
        const categoryIndex = categoryOrder.indexOf(category);
        categoryIndexStack.push(categoryIndex || otherIndex);
      };
      function onEntryEnd(entry) {
        const endTimeMilli = Trace16.Helpers.Timing.microToMilli(entry.ts) + Trace16.Helpers.Timing.microToMilli(Trace16.Types.Timing.Micro(entry.dur || 0));
        const lastCategoryIndex = categoryIndexStack.pop();
        if (endTimeMilli !== void 0 && lastCategoryIndex) {
          quantizer.appendInterval(endTimeMilli, lastCategoryIndex);
        }
      }
      const startMicro = Trace16.Helpers.Timing.milliToMicro(this.#start);
      const endMicro = Trace16.Helpers.Timing.milliToMicro(this.#end);
      const bounds = {
        min: startMicro,
        max: endMicro,
        range: Trace16.Types.Timing.Micro(endMicro - startMicro)
      };
      const minDuration = Trace16.Types.Timing.Micro(
        bounds.range > 2e5 ? 16e3 : 0
      );
      Trace16.Helpers.TreeHelpers.walkEntireTree(
        threadData.entryToNode,
        threadData.tree,
        onEntryStart,
        onEntryEnd,
        bounds,
        minDuration
      );
      quantizer.appendInterval(this.#start + timeRange + quantTime, idleIndex);
      for (let i = categoryOrder.length - 1; i > 0; --i) {
        paths[i].lineTo(width, height);
        const computedColorValue = ThemeSupport11.ThemeSupport.instance().getComputedValue(categories2[categoryOrder[i]].cssVariable);
        context.fillStyle = computedColorValue;
        context.fill(paths[i]);
        context.strokeStyle = "white";
        context.lineWidth = 1;
        context.stroke(paths[i]);
      }
    };
    const backgroundContext = this.backgroundCanvas.getContext("2d");
    if (!backgroundContext) {
      throw new Error("Could not find 2d canvas");
    }
    const threads = Trace16.Handlers.Threads.threadsInTrace(parsedTrace.data);
    const mainThreadContext = this.context();
    for (const thread of threads) {
      const isMainThread = thread.type === Trace16.Handlers.Threads.ThreadType.MAIN_THREAD || thread.type === Trace16.Handlers.Threads.ThreadType.CPU_PROFILE;
      if (isMainThread) {
        drawThreadEntries(mainThreadContext, thread);
      } else {
        drawThreadEntries(backgroundContext, thread);
      }
    }
    function applyPattern(ctx) {
      const step = 4 * window.devicePixelRatio;
      ctx.save();
      ctx.lineWidth = step / Math.sqrt(8);
      for (let x = 0.5; x < width + height; x += step) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x - height, height);
      }
      ctx.globalCompositeOperation = "destination-out";
      ctx.stroke();
      ctx.restore();
    }
    applyPattern(backgroundContext);
  }
  update() {
    const traceBoundsState = TraceBounds5.TraceBounds.BoundsManager.instance().state();
    const bounds = traceBoundsState?.milli.minimapTraceBounds;
    if (!bounds) {
      return;
    }
    if (bounds.min === this.#start && bounds.max === this.#end && this.#drawn) {
      return;
    }
    this.#start = bounds.min;
    this.#end = bounds.max;
    this.resetCanvas();
    this.#drawn = true;
    this.#draw(this.#parsedTrace);
  }
};
var TimelineEventOverviewResponsiveness = class extends TimelineEventOverview {
  #parsedTrace;
  constructor(parsedTrace) {
    super("responsiveness", null);
    this.#parsedTrace = parsedTrace;
  }
  #gatherEventsWithRelevantWarnings() {
    const { topLevelRendererIds } = this.#parsedTrace.data.Meta;
    const warningsForResponsiveness = /* @__PURE__ */ new Set([
      "LONG_TASK",
      "FORCED_REFLOW",
      "IDLE_CALLBACK_OVER_TIME"
    ]);
    const allWarningEvents = /* @__PURE__ */ new Set();
    for (const warning of warningsForResponsiveness) {
      const eventsForWarning = this.#parsedTrace.data.Warnings.perWarning.get(warning);
      if (!eventsForWarning) {
        continue;
      }
      for (const event of eventsForWarning) {
        if (topLevelRendererIds.has(event.pid)) {
          allWarningEvents.add(event);
        }
      }
    }
    return allWarningEvents;
  }
  update(start, end) {
    this.resetCanvas();
    const height = this.height();
    const visibleTimeWindow = !(start && end) ? this.#parsedTrace.data.Meta.traceBounds : {
      min: Trace16.Helpers.Timing.milliToMicro(start),
      max: Trace16.Helpers.Timing.milliToMicro(end),
      range: Trace16.Helpers.Timing.milliToMicro(Trace16.Types.Timing.Milli(end - start))
    };
    const timeSpan = visibleTimeWindow.range;
    const scale = this.width() / timeSpan;
    const ctx = this.context();
    const fillPath = new Path2D();
    const markersPath = new Path2D();
    const eventsWithWarning = this.#gatherEventsWithRelevantWarnings();
    for (const event of eventsWithWarning) {
      paintWarningDecoration(event);
    }
    ctx.fillStyle = "hsl(0, 80%, 90%)";
    ctx.strokeStyle = "red";
    ctx.lineWidth = 2 * window.devicePixelRatio;
    ctx.fill(fillPath);
    ctx.stroke(markersPath);
    function paintWarningDecoration(event) {
      const { startTime, duration } = Trace16.Helpers.Timing.eventTimingsMicroSeconds(event);
      const x = Math.round(scale * (startTime - visibleTimeWindow.min));
      const width = Math.round(scale * duration);
      fillPath.rect(x, 0, width, height);
      markersPath.moveTo(x + width, 0);
      markersPath.lineTo(x + width, height);
    }
  }
};
var TimelineFilmStripOverview = class _TimelineFilmStripOverview extends TimelineEventOverview {
  frameToImagePromise;
  lastFrame = null;
  lastElement;
  drawGeneration;
  emptyImage;
  #filmStrip = null;
  constructor(filmStrip) {
    super("filmstrip", null, { jslog: `${VisualLogging3.section("film-strip")}` });
    this.frameToImagePromise = /* @__PURE__ */ new Map();
    this.#filmStrip = filmStrip;
    this.lastFrame = null;
    this.lastElement = null;
    this.reset();
  }
  update(customStartTime, customEndTime) {
    this.resetCanvas();
    const frames = this.#filmStrip ? this.#filmStrip.frames : [];
    if (!frames.length) {
      return;
    }
    if (this.height() === 0) {
      console.warn("TimelineFilmStrip could not be drawn as its canvas height is 0");
      return;
    }
    const drawGeneration = /* @__PURE__ */ Symbol("drawGeneration");
    this.drawGeneration = drawGeneration;
    void this.imageByFrame(frames[0]).then((image) => {
      if (this.drawGeneration !== drawGeneration) {
        return;
      }
      if (!image?.naturalWidth || !image.naturalHeight) {
        return;
      }
      const imageHeight = this.height() - 2 * _TimelineFilmStripOverview.PADDING;
      const imageWidth = Math.ceil(imageHeight * image.naturalWidth / image.naturalHeight);
      const popoverScale = Math.min(200 / image.naturalWidth, 1);
      this.emptyImage = new Image(image.naturalWidth * popoverScale, image.naturalHeight * popoverScale);
      this.drawFrames(imageWidth, imageHeight, customStartTime, customEndTime);
    });
  }
  async imageByFrame(frame) {
    let imagePromise = this.frameToImagePromise.get(frame);
    if (!imagePromise) {
      const uri = Trace16.Handlers.ModelHandlers.Screenshots.screenshotImageDataUri(frame.screenshotEvent);
      imagePromise = UI5.UIUtils.loadImage(uri);
      this.frameToImagePromise.set(frame, imagePromise);
    }
    return await imagePromise;
  }
  drawFrames(imageWidth, imageHeight, customStartTime, customEndTime) {
    if (!imageWidth) {
      return;
    }
    if (!this.#filmStrip || this.#filmStrip.frames.length < 1) {
      return;
    }
    const padding = _TimelineFilmStripOverview.PADDING;
    const width = this.width();
    const zeroTime = customStartTime ?? Trace16.Helpers.Timing.microToMilli(this.#filmStrip.zeroTime);
    const spanTime = customEndTime ? customEndTime - zeroTime : Trace16.Helpers.Timing.microToMilli(this.#filmStrip.spanTime);
    const scale = spanTime / width;
    const context = this.context();
    const drawGeneration = this.drawGeneration;
    context.beginPath();
    for (let x = padding; x < width; x += imageWidth + 2 * padding) {
      const time = Trace16.Types.Timing.Milli(zeroTime + (x + imageWidth / 2) * scale);
      const timeMicroSeconds = Trace16.Helpers.Timing.milliToMicro(time);
      const frame = Trace16.Extras.FilmStrip.frameClosestToTimestamp(this.#filmStrip, timeMicroSeconds);
      if (!frame) {
        continue;
      }
      context.rect(x - 0.5, 0.5, imageWidth + 1, imageHeight + 1);
      void this.imageByFrame(frame).then(drawFrameImage.bind(this, x));
    }
    context.strokeStyle = "#ddd";
    context.stroke();
    function drawFrameImage(x, image) {
      if (this.drawGeneration !== drawGeneration || !image) {
        return;
      }
      context.drawImage(image, x, 1, imageWidth, imageHeight);
    }
  }
  async overviewInfoPromise(x) {
    if (!this.#filmStrip || this.#filmStrip.frames.length === 0) {
      return null;
    }
    const calculator = this.calculator();
    if (!calculator) {
      return null;
    }
    const timeMilliSeconds = calculator.positionToTime(x);
    const timeMicroSeconds = Trace16.Helpers.Timing.milliToMicro(timeMilliSeconds);
    const frame = Trace16.Extras.FilmStrip.frameClosestToTimestamp(this.#filmStrip, timeMicroSeconds);
    if (frame === this.lastFrame) {
      return this.lastElement;
    }
    const imagePromise = frame ? this.imageByFrame(frame) : Promise.resolve(this.emptyImage);
    const image = await imagePromise;
    const fragment = document.createDocumentFragment();
    FILM_STRIP_INFO_VIEW(
      {
        hasThumbnail: Boolean(image),
        imageSrc: image?.getAttribute("src") ?? void 0,
        width: image?.hasAttribute("width") ? image.width : void 0,
        height: image?.hasAttribute("height") ? image.height : void 0
      },
      void 0,
      fragment
    );
    const element = fragment.firstElementChild;
    this.lastFrame = frame;
    this.lastElement = element;
    return element;
  }
  reset() {
    this.lastFrame = null;
    this.lastElement = null;
    this.frameToImagePromise = /* @__PURE__ */ new Map();
  }
  static PADDING = 2;
};
var TimelineEventOverviewMemory = class extends TimelineEventOverview {
  #parsedTrace;
  constructor(parsedTrace) {
    super("memory", i18nString12(UIStrings12.heap), { heapSizeText: "" });
    this.#parsedTrace = parsedTrace;
  }
  resetHeapSizeLabels() {
    this.renderStrip({ heapSizeText: "" });
  }
  update(start, end) {
    this.resetCanvas();
    const ratio = window.devicePixelRatio;
    if (this.#parsedTrace.data.Memory.updateCountersByProcess.size === 0) {
      this.resetHeapSizeLabels();
      return;
    }
    const mainRendererIds = Array.from(this.#parsedTrace.data.Meta.topLevelRendererIds);
    const counterEventsPerTrack = mainRendererIds.map((pid) => this.#parsedTrace.data.Memory.updateCountersByProcess.get(pid) || []).filter((eventsPerRenderer) => eventsPerRenderer.length > 0);
    const lowerOffset = 3 * ratio;
    let maxUsedHeapSize = 0;
    let minUsedHeapSize = 1e11;
    const boundsMs = start && end ? {
      min: start,
      max: end,
      range: end - start
    } : Trace16.Helpers.Timing.traceWindowMilliSeconds(this.#parsedTrace.data.Meta.traceBounds);
    const minTime = boundsMs.min;
    const maxTime = boundsMs.max;
    function calculateMinMaxSizes(event) {
      const counters = event.args.data;
      if (!counters || !counters.jsHeapSizeUsed) {
        return;
      }
      maxUsedHeapSize = Math.max(maxUsedHeapSize, counters.jsHeapSizeUsed);
      minUsedHeapSize = Math.min(minUsedHeapSize, counters.jsHeapSizeUsed);
    }
    for (let i = 0; i < counterEventsPerTrack.length; i++) {
      counterEventsPerTrack[i].forEach(calculateMinMaxSizes);
    }
    minUsedHeapSize = Math.min(minUsedHeapSize, maxUsedHeapSize);
    const lineWidth = 1;
    const width = this.width();
    const height = this.height() - lowerOffset;
    const xFactor = width / (maxTime - minTime);
    const yFactor = (height - lineWidth) / Math.max(maxUsedHeapSize - minUsedHeapSize, 1);
    const histogram = new Array(width);
    function buildHistogram(event) {
      const counters = event.args.data;
      if (!counters || !counters.jsHeapSizeUsed) {
        return;
      }
      const { startTime } = Trace16.Helpers.Timing.eventTimingsMilliSeconds(event);
      const x = Math.round((startTime - minTime) * xFactor);
      const y2 = Math.round((counters.jsHeapSizeUsed - minUsedHeapSize) * yFactor);
      histogram[x] = Math.max(histogram[x] || 0, y2);
    }
    for (let i = 0; i < counterEventsPerTrack.length; i++) {
      counterEventsPerTrack[i].forEach(buildHistogram);
    }
    const ctx = this.context();
    const heightBeyondView = height + lowerOffset + lineWidth;
    ctx.translate(0.5, 0.5);
    ctx.beginPath();
    ctx.moveTo(-lineWidth, heightBeyondView);
    let y = 0;
    let isFirstPoint = true;
    let lastX = 0;
    for (let x = 0; x < histogram.length; x++) {
      if (typeof histogram[x] === "undefined") {
        continue;
      }
      if (isFirstPoint) {
        isFirstPoint = false;
        y = histogram[x];
        ctx.lineTo(-lineWidth, height - y);
      }
      const nextY = histogram[x];
      if (Math.abs(nextY - y) > 2 && Math.abs(x - lastX) > 1) {
        ctx.lineTo(x, height - y);
      }
      y = nextY;
      ctx.lineTo(x, height - y);
      lastX = x;
    }
    ctx.lineTo(width + lineWidth, height - y);
    ctx.lineTo(width + lineWidth, heightBeyondView);
    ctx.closePath();
    ctx.fillStyle = "hsla(220, 90%, 70%, 0.2)";
    ctx.fill();
    ctx.lineWidth = lineWidth;
    ctx.strokeStyle = "hsl(220, 90%, 70%)";
    ctx.stroke();
    this.renderStrip({
      heapSizeText: i18nString12(UIStrings12.sSDash, {
        PH1: i18n23.ByteUtilities.bytesToString(minUsedHeapSize),
        PH2: i18n23.ByteUtilities.bytesToString(maxUsedHeapSize)
      })
    });
  }
};
var Quantizer = class {
  lastTime;
  quantDuration;
  callback;
  counters;
  remainder;
  constructor(startTime, quantDuration, callback) {
    this.lastTime = startTime;
    this.quantDuration = quantDuration;
    this.callback = callback;
    this.counters = [];
    this.remainder = quantDuration;
  }
  appendInterval(time, group) {
    let interval = time - this.lastTime;
    if (interval <= this.remainder) {
      this.counters[group] = (this.counters[group] || 0) + interval;
      this.remainder -= interval;
      this.lastTime = time;
      return;
    }
    this.counters[group] = (this.counters[group] || 0) + this.remainder;
    this.callback(this.counters);
    interval -= this.remainder;
    while (interval >= this.quantDuration) {
      const counters = [];
      counters[group] = this.quantDuration;
      this.callback(counters);
      interval -= this.quantDuration;
    }
    this.counters = [];
    this.counters[group] = interval;
    this.lastTime = time;
    this.remainder = this.quantDuration - interval;
  }
};

// gen/front_end/panels/timeline/timelineHistoryManager.css.js
var timelineHistoryManager_css_default = `/*
 * Copyright 2017 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

.drop-down {
  box-shadow: var(--drop-shadow);
  background: var(--sys-color-cdt-base-container);
  color: var(--sys-color-on-surface);
}

.preview-item {
  border-bottom: var(--sys-size-1) solid var(--sys-color-divider);
  padding: var(--sys-size-4) var(--sys-size-5);
  position: relative;

  /* done this way because if we have a border it
   * awkwardly merges in a diagonal with the top and
   * bottom border */
  &.selected::before {
    content: " ";
    position: absolute;
    top: 0;
    bottom: 0;
    left: 0;
    width: var(--sys-size-2);
    background-color: var(--sys-color-primary);
  }
}

.preview-item canvas {
  width: 100%;
  height: 100%;
}

.text-details {
  flex-wrap: wrap;
  justify-content: space-between;
}

.text-details > span {
  padding-left: var(--sys-size-5);
  padding-right: var(--sys-size-5);
}

.text-details .name {
  font: var(--sys-typescale-body4-medium);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: var(--sys-size-28);
}

.text-details .metadata {
  color: var(--sys-color-token-subtle);
  font: var(--sys-typescale-body4-regular);
  text-align: right;
}

.screenshot-thumb {
  display: flex;
  border: var(--sys-size-1) solid var(--sys-color-surface3);
  margin: var(--sys-size-2) var(--sys-size-3);
}

.screenshot-thumb img {
  margin: auto;
  max-width: 100%;
  max-height: 100%;
}

.landing-page-item {
  font: var(--sys-typescale-body4-regular);
  display: flex;
  align-items: center;
  gap: var(--sys-size-5);
}

.back-arrow:hover {
  background: var(--sys-color-state-hover-on-subtle);
}

/*# sourceURL=${import.meta.resolve("./timelineHistoryManager.css")} */`;

// ../../front_end/panels/timeline/TimelineHistoryManager.ts
var { classMap, ifDefined: ifDefined2, ref: ref3, styleMap: styleMap2 } = Directives3;
var LANDING_PAGE_INDEX_DROPDOWN_CHOICE = Infinity;
var UIStrings13 = {
  /**
   * @description Screen reader announcement for the current session in the timeline history dropdown button.
   * @example {example.com #3} PH1
   * @example {Show recent timeline sessions} PH2
   */
  currentSessionSS: "Current session: {PH1}. {PH2}",
  /**
   * @description Title shown when viewing the live metrics landing page in the Performance panel.
   */
  landingPageTitle: "Live metrics",
  /**
   * @description Title shown when viewing the new recording landing page for Node.js in the Performance panel.
   */
  nodeLandingPageTitle: "New recording",
  /**
   * @description Format for a trace title with domain and sequence number in the timeline history dropdown.
   * @example {example.com} PH1
   * @example {2} PH2
   */
  sD: "{PH1} #{PH2}",
  /**
   * @description Format for a custom trace title with sequence number in the timeline history dropdown.
   * @example {Custom Profile} PH1
   * @example {example.com #2} PH2
   */
  customTitleWithSequence: "{PH1} ({PH2})",
  /**
   * @description Accessible label for the timeline session selection dropdown in the Performance panel.
   */
  selectTimelineSession: "Select timeline session",
  /**
   * @description Label indicating a CPU slowdown multiplier applied to a recording in the timeline history dropdown.
   * @example {2} PH1
   */
  dSlowdown: "{PH1}\xD7 slowdown",
  /**
   * @description Tooltip for the back button in the timeline session selection dropdown in the Performance panel.
   */
  backButtonTooltip: "View live metrics page"
};
var str_13 = i18n25.i18n.registerUIStrings("panels/timeline/TimelineHistoryManager.ts", UIStrings13);
var i18nString13 = i18n25.i18n.getLocalizedString.bind(void 0, str_13);
var listFormatter = /* @__PURE__ */ (function defineFormatter() {
  let intlListFormat;
  return {
    format(...args) {
      if (!intlListFormat) {
        const opts = { type: "unit", style: "short" };
        intlListFormat = new Intl.ListFormat(i18n25.DevToolsLocale.DevToolsLocale.instance().locale, opts);
      }
      return intlListFormat.format(...args);
    }
  };
})();
var Events2 = /* @__PURE__ */ ((Events6) => {
  Events6["BUTTON_STATE_CHANGED"] = "ButtonStateChanged";
  return Events6;
})(Events2 || {});
var TimelineHistoryManager = class _TimelineHistoryManager extends Common7.ObjectWrapper.ObjectWrapper {
  #recordings;
  #action;
  #nextNumberByDomain;
  #allOverviews;
  #totalHeight;
  #enabled;
  #lastActiveTrace = null;
  #minimapComponent;
  #landingPageTitle;
  constructor(minimapComponent, isNode) {
    super();
    this.#recordings = [];
    this.#minimapComponent = minimapComponent;
    this.#action = UI6.ActionRegistry.ActionRegistry.instance().getAction("timeline.show-history");
    this.#nextNumberByDomain = /* @__PURE__ */ new Map();
    this.#action.addEventListener(
      UI6.ActionRegistration.Events.ENABLED,
      () => this.dispatchEventToListeners("ButtonStateChanged" /* BUTTON_STATE_CHANGED */)
    );
    this.#landingPageTitle = isNode ? i18nString13(UIStrings13.nodeLandingPageTitle) : i18nString13(UIStrings13.landingPageTitle);
    this.clear();
    this.#allOverviews = [
      {
        constructor: (parsedTrace) => {
          const responsivenessOverviewFromMinimap = this.#minimapComponent?.getControls().find(
            (control) => control instanceof TimelineEventOverviewResponsiveness
          );
          return responsivenessOverviewFromMinimap || new TimelineEventOverviewResponsiveness(parsedTrace);
        },
        height: 3
      },
      {
        constructor: (parsedTrace) => {
          const cpuOverviewFromMinimap = this.#minimapComponent?.getControls().find(
            (control) => control instanceof TimelineEventOverviewCPUActivity
          );
          if (cpuOverviewFromMinimap) {
            return cpuOverviewFromMinimap;
          }
          return new TimelineEventOverviewCPUActivity(parsedTrace);
        },
        height: 20
      },
      {
        constructor: (parsedTrace) => {
          const networkOverviewFromMinimap = this.#minimapComponent?.getControls().find((control) => control instanceof TimelineEventOverviewNetwork);
          return networkOverviewFromMinimap || new TimelineEventOverviewNetwork(parsedTrace);
        },
        height: 8
      }
    ];
    this.#totalHeight = this.#allOverviews.reduce((acc, entry) => acc + entry.height, 0);
    this.#enabled = true;
  }
  addRecording(newInput) {
    const filmStrip = newInput.filmStripForPreview;
    this.#lastActiveTrace = newInput.data;
    this.#recordings.unshift(newInput.data);
    this.#buildAndStorePreviewData(newInput.data.parsedTraceIndex, newInput.parsedTrace, filmStrip);
    this.#updateButton();
    this.#updateState();
    if (this.#recordings.length <= maxRecordings) {
      return;
    }
    const modelUsedMoreTimeAgo = this.#recordings.reduce((a, b) => lastUsedTime(a.parsedTraceIndex) < lastUsedTime(b.parsedTraceIndex) ? a : b);
    this.#recordings.splice(this.#recordings.indexOf(modelUsedMoreTimeAgo), 1);
    function lastUsedTime(index) {
      const data = _TimelineHistoryManager.#dataForTraceIndex(index);
      if (!data) {
        throw new Error("Unable to find data for model");
      }
      return data.lastUsed;
    }
  }
  setEnabled(enabled) {
    this.#enabled = enabled;
    this.#updateState();
  }
  buttonState() {
    const title = this.#lastActiveTrace ? this.#title(this.#lastActiveTrace) : this.#landingPageTitle;
    const ariaLabel = this.#lastActiveTrace ? i18nString13(UIStrings13.currentSessionSS, { PH1: title, PH2: this.#action.title() }) : this.#action.title();
    return { title, ariaLabel, tooltip: this.#action.title(), enabled: this.#action.enabled() };
  }
  /** Runs the `timeline.show-history` action, as if the user clicked the history button. */
  activateButton() {
    void this.#action.execute();
  }
  clear() {
    this.#recordings = [];
    this.#lastActiveTrace = null;
    this.#updateState();
    this.#nextNumberByDomain.clear();
    this.#updateButton();
  }
  #getActiveTraceIndex() {
    if (!this.#lastActiveTrace) {
      return -1;
    }
    if (this.#lastActiveTrace.type === "LANDING_PAGE") {
      return LANDING_PAGE_INDEX_DROPDOWN_CHOICE;
    }
    return this.#lastActiveTrace.parsedTraceIndex;
  }
  async showHistoryDropDown(anchor) {
    if (this.#recordings.length < 1 || !this.#enabled) {
      return null;
    }
    const activeTraceIndex = await DropDown.show(
      this.#recordings.map((recording) => recording.parsedTraceIndex),
      this.#getActiveTraceIndex(),
      anchor,
      this.#landingPageTitle
    );
    if (activeTraceIndex === null) {
      return null;
    }
    if (activeTraceIndex === LANDING_PAGE_INDEX_DROPDOWN_CHOICE) {
      this.#setActiveTrace({ type: "LANDING_PAGE" });
      return { type: "LANDING_PAGE" };
    }
    const index = this.#recordings.findIndex((recording) => recording.parsedTraceIndex === activeTraceIndex);
    if (index < 0) {
      console.assert(false, "selected recording not found");
      return null;
    }
    this.#setActiveTrace(this.#recordings[index]);
    return this.#recordings[index];
  }
  cancelIfShowing() {
    DropDown.cancelIfShowing();
  }
  /**
   * Navigate by 1 in either direction to the next trace.
   * Navigating in this way does not include the landing page; it will loop
   * over only the traces.
   */
  navigate(direction) {
    if (!this.#enabled || this.#lastActiveTrace === null) {
      return null;
    }
    if (!this.#lastActiveTrace || this.#lastActiveTrace.type === "LANDING_PAGE") {
      return null;
    }
    const index = this.#recordings.findIndex((recording) => {
      return this.#lastActiveTrace?.type === "TRACE_INDEX" && recording.type === "TRACE_INDEX" && recording.parsedTraceIndex === this.#lastActiveTrace.parsedTraceIndex;
    });
    if (index < 0) {
      return null;
    }
    const newIndex = Platform8.NumberUtilities.clamp(index + direction, 0, this.#recordings.length - 1);
    this.#setActiveTrace(this.#recordings[newIndex]);
    return this.#recordings[newIndex];
  }
  navigateToLandingPage() {
    this.#setActiveTrace({ type: "LANDING_PAGE" });
  }
  #setActiveTrace(item6) {
    if (item6.type === "TRACE_INDEX") {
      const data = _TimelineHistoryManager.#dataForTraceIndex(item6.parsedTraceIndex);
      if (!data) {
        throw new Error("Unable to find data for model");
      }
      data.lastUsed = Date.now();
    }
    this.#lastActiveTrace = item6;
    this.#updateButton();
  }
  #updateButton() {
    this.dispatchEventToListeners("ButtonStateChanged" /* BUTTON_STATE_CHANGED */);
  }
  #updateState() {
    this.#action.setEnabled(this.#recordings.length >= 1 && this.#enabled);
  }
  #title(item6) {
    if (item6.type === "LANDING_PAGE") {
      return this.#landingPageTitle;
    }
    const data = _TimelineHistoryManager.#dataForTraceIndex(item6.parsedTraceIndex);
    if (!data) {
      throw new Error("Unable to find data for model");
    }
    return data.title;
  }
  #buildAndStorePreviewData(parsedTraceIndex, parsedTrace, filmStrip) {
    const parsedURL = Common7.ParsedURL.ParsedURL.fromString(parsedTrace.data.Meta.mainFrameURL);
    const domain = parsedURL ? parsedURL.host : "";
    const sequenceNumber = this.#nextNumberByDomain.get(domain) || 1;
    const titleWithSequenceNumber = domain ? i18nString13(UIStrings13.sD, { PH1: domain, PH2: sequenceNumber }) : `#${sequenceNumber}`;
    this.#nextNumberByDomain.set(domain, sequenceNumber + 1);
    const customTitle = parsedTrace.metadata.title;
    const title = customTitle ? i18nString13(UIStrings13.customTitleWithSequence, { PH1: customTitle, PH2: titleWithSequenceNumber }) : titleWithSequenceNumber;
    const metadata = parsedTrace.metadata;
    let metadataText = "";
    if (metadata) {
      const parts = [
        metadata.emulatedDeviceTitle,
        metadata.cpuThrottling ? i18nString13(UIStrings13.dSlowdown, { PH1: metadata.cpuThrottling }) : void 0,
        metadata.networkThrottling
      ].filter(Boolean);
      metadataText = listFormatter.format(parts);
    }
    const screenshotEvent = filmStrip?.frames.at(-1)?.screenshotEvent ?? null;
    const overview = this.#buildOverview(parsedTrace);
    const data = {
      title,
      lastUsed: Date.now(),
      metadataText,
      screenshotEvent,
      overview,
      overviewHeight: this.#totalHeight
    };
    parsedTraceIndexToPerformancePreviewData.set(parsedTraceIndex, data);
  }
  #buildOverview(parsedTrace) {
    const dPR = window.devicePixelRatio;
    const canvas = new OffscreenCanvas(dPR * previewWidth, dPR * this.#totalHeight);
    const ctx = canvas.getContext("2d");
    let yOffset = 0;
    for (const overview of this.#allOverviews) {
      const timelineOverviewComponent = overview.constructor(parsedTrace);
      timelineOverviewComponent.update();
      if (ctx) {
        ctx.drawImage(
          timelineOverviewComponent.context().canvas,
          0,
          yOffset,
          dPR * previewWidth,
          overview.height * dPR
        );
      }
      yOffset += overview.height * dPR;
    }
    return canvas.transferToImageBitmap();
  }
  static #dataForTraceIndex(index) {
    return parsedTraceIndexToPerformancePreviewData.get(index) || null;
  }
};
function itemId(item6) {
  if (item6.type === "LANDING_PAGE") {
    return "history-dropdown-item-landing-page";
  }
  return `history-dropdown-item-${item6.parsedTraceIndex}`;
}
var thumbnailAspectRatio = 3 / 2;
function renderScreenshotThumbnail(screenshotEvent, height) {
  return html4`
    <div class="screenshot-thumb" style=${styleMap2({ width: `${height * thumbnailAspectRatio}px`, height: `${height}px` })}>
      ${screenshotEvent ? html4`<img src=${Trace17.Handlers.ModelHandlers.Screenshots.screenshotImageDataUri(screenshotEvent)}>` : nothing3}
    </div>
  `;
}
function renderOverview(overview, height) {
  return html4`
    <div style=${styleMap2({ width: `${previewWidth}px`, height: `${height}px` })}>
      <canvas width=${overview.width} height=${overview.height} ${ref3((el) => {
    if (el instanceof HTMLCanvasElement) {
      const ctx = el.getContext("2d");
      if (ctx) {
        ctx.clearRect(0, 0, el.width, el.height);
        ctx.drawImage(overview, 0, 0);
      }
    }
  })}></canvas>
    </div>
  `;
}
function renderLandingPageContent(item6) {
  return html4`
    <devtools-icon class="back-arrow" title=${i18nString13(UIStrings13.backButtonTooltip)} name="arrow-back"></devtools-icon>
    <span>${item6.title}</span>
  `;
}
function renderRecordingContent(data) {
  return html4`
    <div class="text-details hbox">
      <span class="name">${data.title}</span>
      ${data.metadataText ? html4`<span class="metadata">${data.metadataText}</span>` : nothing3}
    </div>
    <div class="hbox">
      ${renderScreenshotThumbnail(data.screenshotEvent, data.overviewHeight)}
      ${renderOverview(data.overview, data.overviewHeight)}
    </div>
  `;
}
function renderEntry(item6, isSelected, posInSet, setSize, onHover, onActivate) {
  const classes = { "preview-item": true, selected: isSelected };
  let jslog;
  let content;
  switch (item6.type) {
    case "LANDING_PAGE":
      jslog = VisualLogging4.item().track({ click: true, resize: true, keydown: "ArrowUp|ArrowDown|PageUp|PageDown|Home|End" });
      content = renderLandingPageContent(item6);
      classes["landing-page-item"] = true;
      break;
    case "RECORDING":
      jslog = VisualLogging4.dropDown("timeline.history-item").track({ click: true });
      content = renderRecordingContent(item6.preview);
      classes["vbox"] = true;
      break;
    default:
      Platform8.assertNever(item6, "Unknown history dropdown item");
  }
  return html4`
    <div class=${classMap(classes)}
        role="menuitem"
        id=${itemId(item6)}
        aria-posinset=${posInSet}
        aria-setsize=${setSize}
        aria-selected=${ifDefined2(isSelected ? "true" : void 0)}
        jslog=${jslog}
        style=${styleMap2({ width: `${previewWidth}px` })}
        @mousemove=${onHover}
        @click=${onActivate}>
      ${content}
    </div>
  `;
}
var DEFAULT_VIEW3 = (input, _output, target) => {
  const activeDescendantId = input.selectedItem ? itemId(input.selectedItem) : nothing3;
  const onKeyDown = (event) => {
    switch (event.key) {
      case "ArrowUp":
        input.onNavigate("previous");
        break;
      case "ArrowDown":
        input.onNavigate("next");
        break;
      case "Home":
        input.onNavigate("first");
        break;
      case "End":
        input.onNavigate("last");
        break;
      case "Enter":
        input.onActivateSelected();
        break;
      case "Tab":
      case "Escape":
        input.onCancel();
        break;
      default:
        return;
    }
    event.consume(true);
  };
  render4(
    html4`
        <style>${timelineHistoryManager_css_default}</style>
        <div class="drop-down">
          <div role="menu"
              aria-label=${i18nString13(UIStrings13.selectTimelineSession)}
              tabindex="-1"
              autofocus
              style="overflow-y: auto"
              aria-activedescendant=${activeDescendantId}
              @keydown=${onKeyDown}>
            ${input.items.map((item6, index) => {
      const isSelected = item6 === input.selectedItem;
      return renderEntry(
        item6,
        isSelected,
        index + 1,
        input.items.length,
        () => input.onHover(item6),
        () => input.onActivate(item6)
      );
    })}
          </div>
        </div>
      `,
    target
  );
};
var maxRecordings = 5;
var previewWidth = 500;
var parsedTraceIndexToPerformancePreviewData = /* @__PURE__ */ new Map();
var DropDown = class _DropDown extends UI6.Widget.Widget {
  #view;
  #items = [];
  #selectedItem = null;
  #glassPane = null;
  #previousFocus = null;
  #selectionDone = null;
  constructor(element, view = DEFAULT_VIEW3) {
    super(element, { useShadowDom: "pure" });
    this.#view = view;
  }
  get items() {
    return this.#items;
  }
  set items(items) {
    if (this.#items === items) {
      return;
    }
    this.#items = items;
    this.requestUpdate();
  }
  get selectedItem() {
    return this.#selectedItem;
  }
  set selectedItem(item6) {
    if (this.#selectedItem === item6) {
      return;
    }
    this.#selectedItem = item6;
    this.requestUpdate();
  }
  wasShown() {
    super.wasShown();
    this.requestUpdate();
  }
  performUpdate() {
    const input = {
      items: this.#items,
      selectedItem: this.#selectedItem,
      onHover: (item6) => this.#hover(item6),
      onActivate: (item6) => this.#activate(item6),
      onNavigate: (target) => this.#navigate(target),
      onActivateSelected: () => this.#activateSelected(),
      onCancel: () => this.#close(null)
    };
    this.#view(input, void 0, this.contentElement);
  }
  static show(availableparsedTraceIndexes, activeparsedTraceIndex, anchor, landingPageTitle = i18nString13(UIStrings13.landingPageTitle), view = DEFAULT_VIEW3) {
    if (_DropDown.instance) {
      return Promise.resolve(null);
    }
    const items = [
      { type: "LANDING_PAGE", title: landingPageTitle }
    ];
    for (const traceIndex of availableparsedTraceIndexes) {
      const preview = parsedTraceIndexToPerformancePreviewData.get(traceIndex);
      if (!preview) {
        throw new Error("Unable to find data for model");
      }
      items.push({
        type: "RECORDING",
        parsedTraceIndex: traceIndex,
        preview
      });
    }
    const instance2 = new _DropDown(void 0, view);
    _DropDown.instance = instance2;
    instance2.items = items;
    return instance2.#show(anchor, activeparsedTraceIndex);
  }
  static cancelIfShowing() {
    if (!_DropDown.instance) {
      return;
    }
    _DropDown.instance.#close(null);
  }
  #show(anchor, activeparsedTraceIndex) {
    const activeItem = this.#items.find((item6) => {
      if (item6.type === "LANDING_PAGE") {
        return activeparsedTraceIndex === LANDING_PAGE_INDEX_DROPDOWN_CHOICE;
      }
      return item6.parsedTraceIndex === activeparsedTraceIndex;
    });
    this.selectedItem = activeItem ?? null;
    this.#previousFocus = UI6.DOMUtilities.deepActiveElement(document);
    this.#glassPane = new UI6.GlassPane.GlassPane();
    this.#glassPane.setSizeBehavior(UI6.GlassPane.SizeBehavior.MEASURE_CONTENT);
    this.#glassPane.setOutsideClickCallback(() => this.#close(null));
    this.#glassPane.setPointerEventsBehavior(UI6.GlassPane.PointerEventsBehavior.BLOCKED_BY_GLASS_PANE);
    this.#glassPane.setAnchorBehavior(UI6.GlassPane.AnchorBehavior.PREFER_BOTTOM);
    this.#glassPane.element.addEventListener("blur", () => this.#close(null));
    super.show(this.#glassPane.contentElement);
    void this.updateComplete.then(() => {
      if (_DropDown.instance !== this || !this.#glassPane) {
        return;
      }
      this.#glassPane.setContentAnchorBox(anchor.boxInWindow());
      this.#glassPane.show(this.#glassPane.contentElement.ownerDocument);
      this.focus();
    });
    return new Promise((fulfill) => {
      this.#selectionDone = fulfill;
    });
  }
  #navigate(target) {
    const len = this.#items.length;
    const current = this.#selectedItem ? this.#items.indexOf(this.#selectedItem) : -1;
    let nextIndex;
    switch (target) {
      case "first":
        nextIndex = 0;
        break;
      case "last":
        nextIndex = len - 1;
        break;
      case "previous":
        nextIndex = current === -1 ? len - 1 : (current - 1 + len) % len;
        break;
      case "next":
        nextIndex = current === -1 ? 0 : (current + 1) % len;
        break;
      default:
        Platform8.assertNever(target, "Unknown navigation target");
    }
    this.#selectAt(nextIndex);
  }
  #selectAt(index) {
    this.selectedItem = this.#items[index];
  }
  #hover(item6) {
    this.selectedItem = item6;
  }
  #activate(item6) {
    const choice = item6.type === "LANDING_PAGE" ? LANDING_PAGE_INDEX_DROPDOWN_CHOICE : item6.parsedTraceIndex;
    this.#close(choice);
  }
  #activateSelected() {
    if (this.#selectedItem) {
      this.#activate(this.#selectedItem);
    } else {
      this.#close(null);
    }
  }
  #close(traceIndex) {
    if (_DropDown.instance !== this) {
      return;
    }
    _DropDown.instance = null;
    if (this.#selectionDone) {
      this.#selectionDone(traceIndex);
      this.#selectionDone = null;
    }
    this.#previousFocus?.focus();
    this.#previousFocus = null;
    const glassPane = this.#glassPane;
    this.#glassPane = null;
    glassPane?.hide();
    if (this.isShowing()) {
      this.detach();
    }
  }
  static instance = null;
};
function renderHistoryButton(state, onClick) {
  return html4`<button class="history-dropdown-button" aria-haspopup="true" aria-label=${state.ariaLabel}
      title=${state.tooltip} ?disabled=${!state.enabled} jslog=${VisualLogging4.dropDown("history")}
      @click=${onClick}><span class="content">${state.title}</span></button>`;
}

// ../../front_end/panels/timeline/TimelineLoader.ts
var TimelineLoader_exports = {};
__export(TimelineLoader_exports, {
  LoadingState: () => LoadingState,
  TimelineLoader: () => TimelineLoader
});
import * as Common8 from "../../core/common/common.js";
import * as Host from "../../core/host/host.js";
import * as i18n27 from "../../core/i18n/i18n.js";
import * as SDK6 from "../../core/sdk/sdk.js";
import * as Trace18 from "../../models/trace/trace.js";
var UIStrings14 = {
  /**
   * @description Error message displayed when timeline trace data cannot be parsed in the Performance panel.
   * @example {Unknown JSON format} PH1
   */
  malformedTimelineDataS: "Malformed timeline data: {PH1}"
};
var str_14 = i18n27.i18n.registerUIStrings("panels/timeline/TimelineLoader.ts", UIStrings14);
var i18nString14 = i18n27.i18n.getLocalizedString.bind(void 0, str_14);
var TimelineLoader = class _TimelineLoader {
  client;
  canceledCallback;
  filter;
  #traceIsCPUProfile;
  #collectedEvents = [];
  #metadata;
  #traceLoadedCallback;
  #traceLoadedPromise;
  constructor(client) {
    this.client = client;
    this.canceledCallback = null;
    this.filter = null;
    this.#traceIsCPUProfile = false;
    this.#metadata = null;
    this.#traceLoadedPromise = new Promise((resolve) => {
      this.#traceLoadedCallback = resolve;
    });
  }
  static loadFromParsedJsonFile(contents, client) {
    const loader = new _TimelineLoader(client);
    window.setTimeout(async () => {
      client.loadingStarted();
      try {
        loader.#processParsedFile(contents);
        await loader.complete();
      } catch (e) {
        const message = e instanceof Error ? e.message : "";
        loader.reportErrorAndCancelLoading(i18nString14(UIStrings14.malformedTimelineDataS, { PH1: message }));
      }
    });
    return loader;
  }
  static loadFromEvents(events, client) {
    const loader = new _TimelineLoader(client);
    window.setTimeout(async () => {
      try {
        await loader.addEvents(events, null);
      } catch (e) {
        loader.reportErrorAndCancelLoading(e instanceof Error ? e.message : void 0);
      }
    });
    return loader;
  }
  static loadFromTraceFile(traceFile, client) {
    const loader = new _TimelineLoader(client);
    window.setTimeout(async () => {
      try {
        await loader.addEvents(traceFile.traceEvents, traceFile.metadata);
      } catch (e) {
        loader.reportErrorAndCancelLoading(e instanceof Error ? e.message : void 0);
      }
    });
    return loader;
  }
  static loadFromCpuProfile(profile, client, title) {
    const loader = new _TimelineLoader(client);
    loader.#traceIsCPUProfile = true;
    try {
      const contents = Trace18.Helpers.SamplesIntegrator.SamplesIntegrator.createFakeTraceFromCpuProfile(
        profile,
        Trace18.Types.Events.ThreadID(1)
      );
      window.setTimeout(async () => {
        try {
          await loader.addEvents(contents.traceEvents, title ? { title } : null);
        } catch (e) {
          loader.reportErrorAndCancelLoading(e instanceof Error ? e.message : void 0);
        }
      });
    } catch (e) {
      console.error(e instanceof Error ? e.stack : e);
      loader.reportErrorAndCancelLoading(e instanceof Error ? e.message : void 0);
    }
    return loader;
  }
  static async loadFromURL(url, client) {
    const loader = new _TimelineLoader(client);
    let stream = new Common8.StringOutputStream.StringOutputStream();
    client.loadingStarted();
    const allowRemoteFilePaths = Common8.Settings.Settings.instance().resolve(SDK6.SDKSettings.enableRemoteFileLoadingSettingDescriptor).get();
    Host.ResourceLoader.loadAsStream(url, null, stream, finishedCallback, allowRemoteFilePaths);
    async function finishedCallback(success, _headers, errorDescription) {
      if (!success || !stream) {
        stream = null;
        return loader.reportErrorAndCancelLoading(errorDescription.message);
      }
      try {
        loader.#processParsedFile(JSON.parse(stream.data()));
        stream = null;
        await loader.complete();
      } catch (e) {
        stream = null;
        const message = e instanceof Error ? e.message : "";
        return loader.reportErrorAndCancelLoading(i18nString14(UIStrings14.malformedTimelineDataS, { PH1: message }));
      }
    }
    return loader;
  }
  #processParsedFile(trace) {
    if ("traceEvents" in trace || Array.isArray(trace)) {
      const items = Array.isArray(trace) ? trace : trace.traceEvents;
      this.#collectEvents(items);
    } else if (trace.nodes) {
      this.#parseCPUProfileFormatFromFile(trace);
      this.#traceIsCPUProfile = true;
    } else {
      this.reportErrorAndCancelLoading(i18nString14(UIStrings14.malformedTimelineDataS));
      return;
    }
    if (!Array.isArray(trace) && "traceEvents" in trace) {
      this.#metadata = trace.metadata ?? {};
      if (this.#metadata.cpuThrottling === 1) {
        this.#metadata.cpuThrottling = void 0;
      }
      const noThrottlingString = typeof SDK6.NetworkManager.NoThrottlingConditions.title === "string" ? SDK6.NetworkManager.NoThrottlingConditions.title : SDK6.NetworkManager.NoThrottlingConditions.title();
      if (this.#metadata.networkThrottling === "No throttling" || this.#metadata.networkThrottling === noThrottlingString) {
        this.#metadata.networkThrottling = void 0;
      }
    }
  }
  async addEvents(events, metadata) {
    try {
      this.#metadata = metadata;
      this.client?.loadingStarted();
      const eventsPerChunk = 15e4;
      for (let i = 0; i < events.length; i += eventsPerChunk) {
        const chunk = events.slice(i, i + eventsPerChunk);
        this.#collectEvents(chunk);
        this.client?.loadingProgress((i + chunk.length) / events.length);
        await new Promise((r) => window.setTimeout(r, 0));
      }
      await this.complete();
    } catch (e) {
      this.reportErrorAndCancelLoading(e instanceof Error ? e.message : void 0);
    }
  }
  async #cleanup() {
    this.#collectedEvents = [];
    if (this.client) {
      await this.client.loadingComplete(
        /* collectedEvents */
        [],
        /* exclusiveFilter= */
        null,
        /* metadata= */
        null
      );
      this.client = null;
    }
    if (this.canceledCallback) {
      this.canceledCallback();
    }
  }
  async cancel() {
    await this.#cleanup();
    this.#traceLoadedCallback?.("CANCELLED" /* CANCELLED */);
  }
  reportErrorAndCancelLoading(message) {
    if (message) {
      Common8.Console.Console.instance().error(message);
    }
    this.#traceLoadedCallback?.("ERROR" /* ERROR */);
    void this.#cleanup();
  }
  async complete() {
    if (!this.client) {
      return;
    }
    this.client.processingStarted();
    try {
      await this.finalizeTrace();
    } catch (e) {
      this.reportErrorAndCancelLoading(e instanceof Error ? e.message : void 0);
    }
  }
  async finalizeTrace() {
    if (!this.#metadata && this.#traceIsCPUProfile) {
      this.#metadata = forCPUProfile();
    }
    const loadingCompletePromise = this.client.loadingComplete(this.#collectedEvents, this.filter, this.#metadata);
    this.#collectedEvents = [];
    await loadingCompletePromise;
    this.#traceLoadedCallback?.("SUCCESS" /* SUCCESS */);
  }
  traceLoaded() {
    return this.#traceLoadedPromise;
  }
  #parseCPUProfileFormatFromFile(parsedTrace) {
    const traceFile = Trace18.Helpers.SamplesIntegrator.SamplesIntegrator.createFakeTraceFromCpuProfile(
      parsedTrace,
      Trace18.Types.Events.ThreadID(1)
    );
    this.#collectEvents(traceFile.traceEvents);
  }
  #collectEvents(events) {
    this.#collectedEvents = this.#collectedEvents.concat(events);
  }
};
var LoadingState = /* @__PURE__ */ ((LoadingState2) => {
  LoadingState2["SUCCESS"] = "SUCCESS";
  LoadingState2["CANCELLED"] = "CANCELLED";
  LoadingState2["ERROR"] = "ERROR";
  return LoadingState2;
})(LoadingState || {});

// ../../front_end/panels/timeline/TimelineMiniMap.ts
var TimelineMiniMap_exports = {};
__export(TimelineMiniMap_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW4,
  TimelineMiniMap: () => TimelineMiniMap
});
import * as Common9 from "../../core/common/common.js";
import * as Trace19 from "../../models/trace/trace.js";
import * as TraceBounds7 from "../../services/trace_bounds/trace_bounds.js";
import * as PerfUI10 from "../../ui/legacy/components/perf_ui/perf_ui.js";
import * as UI7 from "../../ui/legacy/legacy.js";
import { html as html5, render as render5 } from "../../ui/lit/lit.js";
import * as TimelineComponents2 from "./components/components.js";

// gen/front_end/panels/timeline/timelineMiniMap.css.js
var timelineMiniMap_css_default = `/*
 * Copyright 2023 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  :scope {
    position: relative;

    &.no-trace-active {
      display: none;
    }
  }

  #timeline-overview-pane {
    flex: auto;
    position: relative;
    overflow: hidden;
  }
}

/*# sourceURL=${import.meta.resolve("./timelineMiniMap.css")} */`;

// ../../front_end/panels/timeline/TimelineMiniMap.ts
var { widget, widgetRef } = UI7.Widget;
var MiniMapOverviewPane = class extends PerfUI10.TimelineOverviewPane.TimelineOverviewPane {
  #bounds;
  #windowTimes;
  #parsedTrace = null;
  #showScreenshots = false;
  #showMemory = false;
  #highlightedBounds = null;
  #appliedBounds;
  #appliedWindowTimes;
  #appliedParsedTrace = null;
  #appliedShowScreenshots = false;
  #appliedShowMemory = false;
  #appliedHighlightedBounds = null;
  #controls = [];
  constructor(element) {
    super(element);
    this.enableCreateBreadcrumbsButton();
  }
  getControlsForTrace(parsedTrace) {
    return parsedTrace && this.#appliedParsedTrace === parsedTrace ? this.#controls : [];
  }
  set bounds(bounds) {
    if (this.#bounds === bounds) {
      return;
    }
    this.#bounds = bounds;
    this.requestUpdate();
  }
  set windowTimes(windowTimes) {
    if (this.#windowTimes === windowTimes) {
      return;
    }
    this.#windowTimes = windowTimes;
    this.requestUpdate();
  }
  set parsedTrace(parsedTrace) {
    if (this.#parsedTrace === parsedTrace) {
      return;
    }
    this.#parsedTrace = parsedTrace;
    this.requestUpdate();
  }
  set showScreenshots(showScreenshots) {
    if (this.#showScreenshots === showScreenshots) {
      return;
    }
    this.#showScreenshots = showScreenshots;
    this.requestUpdate();
  }
  set showMemory(showMemory) {
    if (this.#showMemory === showMemory) {
      return;
    }
    this.#showMemory = showMemory;
    this.requestUpdate();
  }
  set highlightedBounds(highlightedBounds) {
    if (this.#highlightedBounds === highlightedBounds) {
      return;
    }
    this.#highlightedBounds = highlightedBounds;
    this.requestUpdate();
  }
  #applyTraceMarkers(parsedTrace) {
    const markers = /* @__PURE__ */ new Map();
    const { Meta } = parsedTrace.data;
    const navStartEvents = Meta.mainFrameNavigations;
    const minTimeInMilliseconds = Trace19.Helpers.Timing.microToMilli(Meta.traceBounds.min);
    for (const event of navStartEvents) {
      const { startTime } = Trace19.Helpers.Timing.eventTimingsMilliSeconds(event);
      markers.set(startTime, TimelineUIUtils.createEventDivider(event, minTimeInMilliseconds));
    }
    this.setMarkers(markers);
    this.setNavStartTimes(navStartEvents);
  }
  performUpdate() {
    const traceChanged = this.#parsedTrace !== this.#appliedParsedTrace;
    const settingsChanged = this.#showScreenshots !== this.#appliedShowScreenshots || this.#showMemory !== this.#appliedShowMemory;
    if ((traceChanged || settingsChanged) && !this.#parsedTrace) {
      this.#appliedParsedTrace = null;
      this.#appliedShowScreenshots = this.#showScreenshots;
      this.#appliedShowMemory = this.#showMemory;
      this.#controls = [];
      this.setMarkers(/* @__PURE__ */ new Map());
      this.setNavStartTimes([]);
      this.setOverviewControls([]);
      this.showingScreenshots = false;
    }
    const boundsCleared = Boolean(this.#appliedBounds && !this.#bounds);
    if (boundsCleared) {
      super.reset();
      this.#appliedWindowTimes = void 0;
      if (this.#appliedHighlightedBounds) {
        this.clearBoundsHighlight();
        this.#appliedHighlightedBounds = null;
      }
    }
    if (this.#bounds && this.#bounds !== this.#appliedBounds) {
      this.setBounds(this.#bounds.min, this.#bounds.max);
    }
    this.#appliedBounds = this.#bounds;
    if (this.#windowTimes !== this.#appliedWindowTimes) {
      if (this.#windowTimes) {
        this.setWindowTimes(this.#windowTimes.min, this.#windowTimes.max);
      } else {
        this.setWindowTimes(Trace19.Types.Timing.Milli(0), Trace19.Types.Timing.Milli(Infinity));
      }
      this.#appliedWindowTimes = this.#windowTimes;
    }
    if (this.#parsedTrace && (traceChanged || settingsChanged)) {
      this.#appliedParsedTrace = this.#parsedTrace;
      this.#appliedShowScreenshots = this.#showScreenshots;
      this.#appliedShowMemory = this.#showMemory;
      if (traceChanged || boundsCleared) {
        this.#applyTraceMarkers(this.#parsedTrace);
      }
      const controls = [
        new TimelineEventOverviewResponsiveness(this.#parsedTrace),
        new TimelineEventOverviewCPUActivity(this.#parsedTrace),
        new TimelineEventOverviewNetwork(this.#parsedTrace)
      ];
      if (this.#showScreenshots) {
        const filmStrip = Trace19.Extras.FilmStrip.fromHandlerData(this.#parsedTrace.data);
        if (filmStrip.frames.length) {
          controls.push(new TimelineFilmStripOverview(filmStrip));
        }
      }
      if (this.#showMemory) {
        controls.push(new TimelineEventOverviewMemory(this.#parsedTrace));
      }
      this.#controls = controls;
      this.setOverviewControls(controls);
      this.showingScreenshots = this.#showScreenshots;
    } else if (boundsCleared && this.#parsedTrace) {
      this.#applyTraceMarkers(this.#parsedTrace);
    }
    if (this.#highlightedBounds !== this.#appliedHighlightedBounds) {
      if (this.#highlightedBounds) {
        this.highlightBounds(this.#highlightedBounds.bounds, this.#highlightedBounds.withBracket);
      } else if (this.#appliedHighlightedBounds) {
        this.clearBoundsHighlight();
      }
      this.#appliedHighlightedBounds = this.#highlightedBounds;
    }
    super.performUpdate();
  }
};
var DEFAULT_VIEW4 = (input, output, target) => {
  render5(html5`
    <style>${timelineMiniMap_css_default}</style>
    ${widget(TimelineComponents2.BreadcrumbsUI.BreadcrumbsUI, {
    initialBreadcrumb: input.initialBreadcrumb,
    activeBreadcrumb: input.activeBreadcrumb,
    onBreadcrumbActivated: input.onBreadcrumbActivated
  })}
    <devtools-widget
      ${widget(MiniMapOverviewPane, {
    bounds: input.bounds,
    windowTimes: input.windowTimes,
    parsedTrace: input.data?.parsedTrace ?? null,
    showScreenshots: Boolean(input.data?.settings.showScreenshots),
    showMemory: Boolean(input.data?.settings.showMemory),
    highlightedBounds: input.highlightedBounds
  })}
      ${widgetRef(MiniMapOverviewPane, (pane7) => {
    output.getControls = (parsedTrace) => pane7.getControlsForTrace(parsedTrace);
  })}
      @OverviewPaneWindowChanged=${(event) => {
    input.onOverviewWindowChanged(event.detail);
  }}
      @OverviewPaneBreadcrumbAdded=${(event) => {
    input.onOverviewBreadcrumbAdded(event.detail);
  }}
      @OverviewPaneMouseMove=${(event) => {
    input.onOverviewMouseMove(event.detail);
  }}
      @OverviewPaneMouseLeave=${() => {
    input.onOverviewMouseLeave();
  }}>
    </devtools-widget>
  `, target, {
    container: {
      classes: ["timeline-minimap", ...input.data ? [] : ["no-trace-active"]]
    }
  });
};
var TimelineMiniMapBase = Common9.ObjectWrapper.eventMixin(
  UI7.Widget.VBox
);
var TimelineMiniMap = class extends TimelineMiniMapBase {
  breadcrumbs = null;
  #initialBreadcrumb = null;
  #activeBreadcrumb = null;
  #data = null;
  #windowTimes;
  #bounds;
  #highlightedBounds = null;
  #view;
  #viewOutput = {};
  #onTraceBoundsChangeBound = this.#onTraceBoundsChange.bind(this);
  #onBreadcrumbActivatedBound = (breadcrumb, childBreadcrumbsRemoved) => {
    this.#activateBreadcrumb(breadcrumb, { removeChildBreadcrumbs: childBreadcrumbsRemoved, updateVisibleWindow: true });
  };
  #onOverviewWindowChangedBound = (event) => {
    this.#onOverviewPanelWindowChanged(event);
  };
  #onOverviewBreadcrumbAddedBound = (event) => {
    this.addBreadcrumb(event);
  };
  #onOverviewMouseMoveBound = (event) => {
    this.dispatchEventToListeners(PerfUI10.TimelineOverviewPane.Events.OVERVIEW_PANE_MOUSE_MOVE, event);
  };
  #onOverviewMouseLeaveBound = () => {
    this.dispatchEventToListeners(PerfUI10.TimelineOverviewPane.Events.OVERVIEW_PANE_MOUSE_LEAVE);
  };
  constructor(view = DEFAULT_VIEW4) {
    super();
    this.#view = view;
    TraceBounds7.TraceBounds.onChange(this.#onTraceBoundsChangeBound);
    const state = TraceBounds7.TraceBounds.BoundsManager.instance().state();
    if (state) {
      const { timelineTraceWindow, minimapTraceBounds } = state.milli;
      this.#windowTimes = { min: timelineTraceWindow.min, max: timelineTraceWindow.max };
      this.#bounds = { min: minimapTraceBounds.min, max: minimapTraceBounds.max };
    }
    this.requestUpdate();
  }
  performUpdate() {
    this.#view(
      {
        data: this.#data,
        initialBreadcrumb: this.#initialBreadcrumb,
        activeBreadcrumb: this.#activeBreadcrumb,
        onBreadcrumbActivated: this.#onBreadcrumbActivatedBound,
        windowTimes: this.#windowTimes,
        bounds: this.#bounds,
        highlightedBounds: this.#highlightedBounds,
        onOverviewWindowChanged: this.#onOverviewWindowChangedBound,
        onOverviewBreadcrumbAdded: this.#onOverviewBreadcrumbAddedBound,
        onOverviewMouseMove: this.#onOverviewMouseMoveBound,
        onOverviewMouseLeave: this.#onOverviewMouseLeaveBound
      },
      this.#viewOutput,
      this.contentElement
    );
  }
  #onOverviewPanelWindowChanged(event) {
    const parsedTrace = this.#data?.parsedTrace;
    if (!parsedTrace) {
      return;
    }
    const traceBoundsState = TraceBounds7.TraceBounds.BoundsManager.instance().state();
    if (!traceBoundsState) {
      return;
    }
    const left = event.startTime > 0 ? event.startTime : traceBoundsState.milli.minimapTraceBounds.min;
    const right = Number.isFinite(event.endTime) ? event.endTime : traceBoundsState.milli.minimapTraceBounds.max;
    TraceBounds7.TraceBounds.BoundsManager.instance().setTimelineVisibleWindow(
      Trace19.Helpers.Timing.traceWindowFromMilliSeconds(
        Trace19.Types.Timing.Milli(left),
        Trace19.Types.Timing.Milli(right)
      ),
      {
        shouldAnimate: false
      }
    );
  }
  #onTraceBoundsChange(event) {
    if (event.updateType === "RESET" || event.updateType === "VISIBLE_WINDOW") {
      this.#windowTimes = {
        min: event.state.milli.timelineTraceWindow.min,
        max: event.state.milli.timelineTraceWindow.max
      };
      const newWindowFitsBounds = Trace19.Helpers.Timing.windowFitsInsideBounds({
        window: event.state.micro.timelineTraceWindow,
        bounds: event.state.micro.minimapTraceBounds
      });
      if (!newWindowFitsBounds) {
        this.#updateMiniMapBoundsToFitNewWindow(event.state.micro.timelineTraceWindow);
      }
    }
    if (event.updateType === "RESET" || event.updateType === "MINIMAP_BOUNDS") {
      this.#bounds = {
        min: event.state.milli.minimapTraceBounds.min,
        max: event.state.milli.minimapTraceBounds.max
      };
    }
    this.requestUpdate();
  }
  #updateMiniMapBoundsToFitNewWindow(newWindow) {
    if (!this.breadcrumbs) {
      return;
    }
    let currentBreadcrumb = this.breadcrumbs.initialBreadcrumb;
    let lastBreadcrumbThatFits = this.breadcrumbs.initialBreadcrumb;
    while (currentBreadcrumb) {
      const fits = Trace19.Helpers.Timing.windowFitsInsideBounds({
        window: newWindow,
        bounds: currentBreadcrumb.window
      });
      if (fits) {
        lastBreadcrumbThatFits = currentBreadcrumb;
      } else {
        break;
      }
      currentBreadcrumb = currentBreadcrumb.child;
    }
    this.#activateBreadcrumb(lastBreadcrumbThatFits, { removeChildBreadcrumbs: false, updateVisibleWindow: false });
  }
  addBreadcrumb({ startTime, endTime }) {
    if (!this.breadcrumbs) {
      console.warn("ModificationsManager has not been created, therefore Breadcrumbs can not be added");
      return;
    }
    const traceBoundsState = TraceBounds7.TraceBounds.BoundsManager.instance().state();
    if (!traceBoundsState) {
      return;
    }
    const bounds = traceBoundsState.milli.minimapTraceBounds;
    const breadcrumbTimes = {
      startTime: Trace19.Types.Timing.Milli(Math.max(startTime, bounds.min)),
      endTime: Trace19.Types.Timing.Milli(Math.min(endTime, bounds.max))
    };
    const newVisibleTraceWindow = Trace19.Helpers.Timing.traceWindowFromMilliSeconds(breadcrumbTimes.startTime, breadcrumbTimes.endTime);
    const addedBreadcrumb = this.breadcrumbs.add(newVisibleTraceWindow);
    this.#initialBreadcrumb = this.breadcrumbs.initialBreadcrumb;
    this.#activeBreadcrumb = addedBreadcrumb;
    this.requestUpdate();
  }
  highlightBounds(bounds, withBracket = false) {
    this.#highlightedBounds = { bounds, withBracket };
    this.requestUpdate();
  }
  clearBoundsHighlight() {
    if (this.#highlightedBounds === null) {
      return;
    }
    this.#highlightedBounds = null;
    this.requestUpdate();
  }
  /**
   * Activates a given breadcrumb.
   * @param options.removeChildBreadcrumbs if true, any child breadcrumbs will be removed.
   * @param options.updateVisibleWindow if true, the visible window will be updated to match the bounds of the breadcrumb
   */
  #activateBreadcrumb(breadcrumb, options) {
    if (!this.breadcrumbs) {
      return;
    }
    this.breadcrumbs.setActiveBreadcrumb(breadcrumb, options);
    this.#initialBreadcrumb = this.breadcrumbs.initialBreadcrumb;
    this.#activeBreadcrumb = breadcrumb;
    this.requestUpdate();
  }
  reset() {
    this.#data = null;
    this.breadcrumbs = null;
    this.#initialBreadcrumb = null;
    this.#activeBreadcrumb = null;
    this.#windowTimes = void 0;
    this.#bounds = void 0;
    this.#highlightedBounds = null;
    this.requestUpdate();
  }
  getControls() {
    return this.#viewOutput.getControls?.(this.#data?.parsedTrace ?? null) ?? [];
  }
  setData(data) {
    if (data === null) {
      if (this.#data === null && this.breadcrumbs === null) {
        return;
      }
      this.#data = null;
      this.breadcrumbs = null;
      this.#initialBreadcrumb = null;
      this.#activeBreadcrumb = null;
      this.requestUpdate();
      return;
    }
    if (this.#data?.parsedTrace === data.parsedTrace) {
      return;
    }
    this.#data = data;
    this.#setInitialBreadcrumb();
    this.requestUpdate();
  }
  #setInitialBreadcrumb() {
    this.breadcrumbs = ModificationsManager.activeManager()?.getTimelineBreadcrumbs() ?? null;
    if (!this.breadcrumbs) {
      this.#initialBreadcrumb = null;
      this.#activeBreadcrumb = null;
      return;
    }
    let lastBreadcrumb = this.breadcrumbs.initialBreadcrumb;
    while (lastBreadcrumb.child !== null) {
      lastBreadcrumb = lastBreadcrumb.child;
    }
    this.#initialBreadcrumb = this.breadcrumbs.initialBreadcrumb;
    this.#activeBreadcrumb = lastBreadcrumb;
  }
};

// gen/front_end/panels/timeline/timelinePanel.css.js
var timelinePanel_css_default = `/*
 * Copyright (C) 2006, 2007, 2008 Apple Inc.  All rights reserved.
 * Copyright (C) 2009 Anthony Ricaud <rik@webkit.org>
 *
 * Redistribution and use in source and binary forms, with or without
 * modification, are permitted provided that the following conditions
 * are met:
 *
 * 1.  Redistributions of source code must retain the above copyright
 *     notice, this list of conditions and the following disclaimer.
 * 2.  Redistributions in binary form must reproduce the above copyright
 *     notice, this list of conditions and the following disclaimer in the
 *     documentation and/or other materials provided with the distribution.
 * 3.  Neither the name of Apple Computer, Inc. ("Apple") nor the names of
 *     its contributors may be used to endorse or promote products derived
 *     from this software without specific prior written permission.
 *
 * THIS SOFTWARE IS PROVIDED BY APPLE AND ITS CONTRIBUTORS "AS IS" AND ANY
 * EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED
 * WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
 * DISCLAIMED. IN NO EVENT SHALL APPLE OR ITS CONTRIBUTORS BE LIABLE FOR ANY
 * DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES
 * (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES;
 * LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND
 * ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
 * (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF
 * THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
 */

.timeline-toolbar-container {
  display: flex;
  align-items: flex-start;
  flex: none;
  background-color: var(--sys-color-cdt-base-container);
  border-bottom: var(--sys-size-1) solid var(--sys-color-divider);

  & > :first-child {
    flex: 1 1 auto;
  }
}

.timeline-settings-toggle {
  --dot-toggle-top: 16px;
  --dot-toggle-left: 15px;
}

.timeline-settings-pane {
  display: grid;
  grid-template-columns: 50% 50%;
  padding-top: var(--sys-size-3);
  row-gap: var(--sys-size-3);
  flex: none;
  background-color: var(--sys-color-cdt-base-container);
  border-bottom: var(--sys-size-1) solid var(--sys-color-divider);

  & > div {
    margin-left: 5px;
    display: flex;
    align-items: center;
    gap: 5px;
  }
}

#timeline-overview-panel {
  flex: none;
  position: relative;
  border-bottom: var(--sys-size-1) solid var(--sys-color-divider);
}

#timeline-overview-grid {
  background-color: var(--sys-color-cdt-base-container);
}

#timeline-overview-grid .timeline-grid-header {
  height: var(--sys-size-6);
}

#timeline-overview-grid .resources-dividers-label-bar {
  pointer-events: auto;
  height: var(--sys-size-6);
}

#timeline-overview-grid .resources-divider-label {
  top: var(--sys-size-1);
}

.timeline.panel .status-pane-container {
  z-index: 1000;
  display: flex;
  align-items: center;
  pointer-events: none;
}

.timeline.panel .status-pane-container.opaque {
  background-color: var(--sys-color-cdt-base-container);
  pointer-events: auto;
}

.timeline.panel .status-pane-container.tinted {
  /* stylelint-disable-next-line plugin/use_theme_colors */
  background-color: #0005;
  background-blend-mode: multiply;
  pointer-events: auto;
}

.timeline-landing-page.legacy > div > p {
  flex: none;
  white-space: pre-line;
  line-height: 18px;
}

.popover ul {
  margin: 0;
  padding: 0;
  list-style-type: none;
}

#memory-graphs-canvas-container {
  overflow: hidden;
  flex: auto;
  position: relative;

  .no-events-found {
    position: absolute;
    font: var(--sys-typescale-body4-regular);
    left: var(--sys-size-5);
    bottom: var(--sys-size-5);

    p {
      margin: 0;
    }
  }
}

#memory-counters-graph {
  flex: auto;
}

#memory-graphs-canvas-container .memory-counter-marker {
  position: absolute;
  border-radius: 3px;
  width: 5px;
  height: 5px;
  margin-left: -3px;
  margin-top: calc(-1 * var(--sys-size-2));
}

#memory-graphs-container .timeline-memory-header {
  flex: 0 0 26px;
  background-color: var(--sys-color-surface2);
  border-bottom: var(--sys-size-1) solid var(--sys-color-divider);
  justify-content: space-between;
}

.timeline-memory-toolbar {
  flex-shrink: 1;
}

.memory-counter-value {
  margin: var(--sys-size-5);
}

#counter-values-bar {
  flex: 0 0 var(--sys-size-9);
  border-top: solid var(--sys-size-1) var(--sys-color-divider);
  width: 100%;
  overflow: hidden;
  line-height: 18px;
}

.timeline-layers-view-properties table {
  width: 100%;
  border-collapse: collapse;
}

.timeline-layers-view-properties td {
  border: var(--sys-size-1) solid var(--sys-color-divider);
  line-height: var(--sys-size-10);
}

button.timeline-filmstrip-preview {
  background: none;
  border: none;
  padding: 0;

  &:focus-visible {
    outline: var(--sys-size-2) solid var(--sys-color-state-focus-ring);
  }
}

.timeline-filmstrip-preview > img {
  max-width: 500px;
  max-height: 300px;
  cursor: pointer;
  border: var(--sys-size-1) solid var(--sys-color-divider);
}

.timeline-stack-view-header {
  height: 27px;
  background-color: var(--sys-color-cdt-base-container);
  padding: var(--sys-size-4) 10px;
  color: var(--sys-color-on-surface);
  white-space: nowrap;
  border-bottom: var(--sys-size-1) solid var(--sys-color-divider);
}

.timeline-landing-page {
  position: absolute;
  background-color: var(--sys-color-cdt-base-container);
}

.timeline-landing-page.legacy {
  justify-content: center;
  align-items: center;
  overflow: auto;
  font-size: var(--sys-typescale-body3-size);
  color: var(--sys-color-on-surface-subtle);
}

.timeline-landing-page.legacy > div {
  max-width: 450px;
  margin: 10px;
}

.timeline-paint-profiler-log-split > div:last-child {
  background-color: var(--sys-color-surface1);
  z-index: 0;
}

.timeline-layers-view > div:last-child,
.timeline-layers-view-properties > div:last-child {
  background-color: var(--sys-color-surface1);
}

.timeline.panel .status-pane-container > div {
  pointer-events: auto;
}

.timeline-tree-view .data-grid .name-container div {
  flex: none;
}

devtools-toolbar {
  select {
    max-width: var(--sys-size-26);
    text-overflow: ellipsis;
  }

  .history-dropdown-button {
    width: var(--sys-size-23);
    height: var(--sys-size-9);
    border-radius: var(--sys-shape-corner-extra-small);
    text-align: left;
    display: flex;
    padding-right: var(--sys-size-5);

    &:hover {
      background-color: var(--sys-color-state-hover-on-subtle);
    }

    &:active {
      background-color: var(--sys-color-state-ripple-neutral-on-subtle);
    }

    &:hover:active {
      background:
        linear-gradient(var(--sys-color-state-hover-on-subtle), var(--sys-color-state-hover-on-subtle)),
        linear-gradient(var(--sys-color-state-ripple-neutral-on-subtle), var(--sys-color-state-ripple-neutral-on-subtle));
    }

    &:focus-visible {
      outline: var(--sys-size-2) solid var(--sys-color-state-focus-ring);
    }

    &[disabled] {
      pointer-events: none;
      color: var(--sys-color-state-disabled);
      background-color: var(--sys-color-state-disabled-container);

      .content::after {
        background-color: var(--sys-color-state-disabled);
      }
    }

    & > .content {
      margin-left: 5px;
      padding-right: 5px;
      overflow: hidden;
      text-overflow: ellipsis;
      flex: 1 1;
      min-width: 35px;

      &::after {
        float: right;
        user-select: none;
        mask-image: var(--image-file-triangle-down);
        width: var(--sys-size-7);
        height: var(--sys-size-7);
        content: "";
        position: absolute;
        background-color: var(--icon-default);
        right: var(--sys-size-3);
        top: var(--sys-size-3);
      }
    }
  }

  @media (forced-colors: active) {
    .history-dropdown-button[disabled] {
      opacity: 100%;
    }

    .history-dropdown-button > .content::after {
      background-color: ButtonText;
    }

    .history-dropdown-button[disabled] > .content::after {
      background-color: GrayText;
    }
  }

  .nav-radio-buttons {
    display: flex;
    flex-direction: column;
    border-bottom: var(--sys-size-1) solid var(--sys-color-divider);
    padding-bottom: var(--sys-size-5);

    & label {
      display: flex;
      font: var(--sys-typescale-body3-regular);
      gap: var(--sys-size-2);
    }

    input[type="radio"] {
      margin-left: 0;
    }
  }
}

/*# sourceURL=${import.meta.resolve("./timelinePanel.css")} */`;

// ../../front_end/panels/timeline/TimelineSelection.ts
var TimelineSelection_exports = {};
__export(TimelineSelection_exports, {
  rangeForSelection: () => rangeForSelection,
  selectionFromEvent: () => selectionFromEvent,
  selectionFromRangeMicroSeconds: () => selectionFromRangeMicroSeconds,
  selectionFromRangeMilliSeconds: () => selectionFromRangeMilliSeconds,
  selectionIsEvent: () => selectionIsEvent,
  selectionIsRange: () => selectionIsRange,
  selectionsEqual: () => selectionsEqual
});
import * as Platform9 from "../../core/platform/platform.js";
import * as Trace20 from "../../models/trace/trace.js";
function selectionFromEvent(event) {
  return {
    event
  };
}
function selectionFromRangeMicroSeconds(min, max) {
  return {
    bounds: Trace20.Helpers.Timing.traceWindowFromMicroSeconds(min, max)
  };
}
function selectionFromRangeMilliSeconds(min, max) {
  return {
    bounds: Trace20.Helpers.Timing.traceWindowFromMilliSeconds(min, max)
  };
}
function selectionIsEvent(selection) {
  return Boolean(selection && "event" in selection);
}
function selectionIsRange(selection) {
  return Boolean(selection && "bounds" in selection);
}
function rangeForSelection(selection) {
  if (selectionIsRange(selection)) {
    return selection.bounds;
  }
  if (selectionIsEvent(selection)) {
    const timings = Trace20.Helpers.Timing.eventTimingsMicroSeconds(selection.event);
    return Trace20.Helpers.Timing.traceWindowFromMicroSeconds(timings.startTime, timings.endTime);
  }
  Platform9.assertNever(selection, "Unknown selection type");
}
function selectionsEqual(s1, s2) {
  if (selectionIsEvent(s1) && selectionIsEvent(s2)) {
    return s1.event === s2.event;
  }
  if (selectionIsRange(s1) && selectionIsRange(s2)) {
    return Trace20.Helpers.Timing.windowsEqual(s1.bounds, s2.bounds);
  }
  return false;
}

// ../../front_end/panels/timeline/TrackConfigBanner.ts
var TrackConfigBanner_exports = {};
__export(TrackConfigBanner_exports, {
  createHiddenTracksOverlay: () => createHiddenTracksOverlay
});
import * as i18n29 from "../../core/i18n/i18n.js";
import * as Buttons2 from "../../ui/components/buttons/buttons.js";
import * as UI8 from "../../ui/legacy/legacy.js";
var UIStrings15 = {
  /**
   * @description Message shown in a banner when some tracks are hidden in the Performance panel.
   */
  someTracksAreHidden: "Some tracks are hidden in this trace. You can configure tracks by right-clicking the track name.",
  /**
   * @description Button label to show all hidden tracks in the Performance panel.
   */
  showAll: "Show all",
  /**
   * @description Button label to open the track configuration view in the Performance panel.
   */
  configureTracks: "Configure tracks"
};
var str_15 = i18n29.i18n.registerUIStrings("panels/timeline/TrackConfigBanner.ts", UIStrings15);
var i18nString15 = i18n29.i18n.getLocalizedString.bind(void 0, str_15);
var hiddenTracksInfoBarByParsedTrace = /* @__PURE__ */ new WeakMap();
function createHiddenTracksOverlay(parsedTrace, callbacks) {
  const status = hiddenTracksInfoBarByParsedTrace.get(parsedTrace);
  if (status === "DISMISSED") {
    return null;
  }
  if (status instanceof UI8.Infobar.Infobar) {
    return {
      type: "BOTTOM_INFO_BAR",
      infobar: status
    };
  }
  const infobarForTrace = new UI8.Infobar.Infobar(
    UI8.Infobar.Type.WARNING,
    i18nString15(UIStrings15.someTracksAreHidden),
    [
      {
        text: i18nString15(UIStrings15.showAll),
        delegate: callbacks.onShowAllTracks,
        dismiss: true
      },
      {
        text: i18nString15(UIStrings15.configureTracks),
        delegate: callbacks.onShowTrackConfigurationMode,
        dismiss: true,
        buttonVariant: Buttons2.Button.Variant.PRIMARY
      }
    ]
  );
  infobarForTrace.setCloseCallback(() => {
    callbacks.onClose();
    hiddenTracksInfoBarByParsedTrace.set(parsedTrace, "DISMISSED");
  });
  hiddenTracksInfoBarByParsedTrace.set(parsedTrace, infobarForTrace);
  return { type: "BOTTOM_INFO_BAR", infobar: infobarForTrace };
}

// ../../front_end/panels/timeline/UIDevtoolsController.ts
var UIDevtoolsController_exports = {};
__export(UIDevtoolsController_exports, {
  UIDevtoolsController: () => UIDevtoolsController
});
import * as Trace22 from "../../models/trace/trace.js";

// ../../front_end/panels/timeline/UIDevtoolsUtils.ts
var UIDevtoolsUtils_exports = {};
__export(UIDevtoolsUtils_exports, {
  RecordType: () => RecordType,
  UIDevtoolsUtils: () => UIDevtoolsUtils
});
import * as i18n31 from "../../core/i18n/i18n.js";
import * as Root from "../../core/root/root.js";
import * as Trace21 from "../../models/trace/trace.js";
var UIStrings16 = {
  /**
   * @description Label for a frame start event in the Performance panel.
   */
  frameStart: "Frame start",
  /**
   * @description Label for a draw frame event in the Performance panel.
   */
  drawFrame: "Draw frame",
  /**
   * @description Label for a layout event in the Performance panel.
   */
  layout: "Layout",
  /**
   * @description Label for a rasterizing event in the Performance panel.
   */
  rasterizing: "Rasterizing",
  /**
   * @description Label for a drawing event in the Performance panel.
   */
  drawing: "Drawing",
  /**
   * @description Label for a painting event in the Performance panel.
   */
  painting: "Painting",
  /**
   * @description Event category for system activity in the Performance panel.
   */
  system: "System",
  /**
   * @description Event category for idle time in the Performance panel.
   */
  idle: "Idle",
  /**
   * @description Event category for network and resource loading in the Performance panel.
   */
  loading: "Loading",
  /**
   * @description Header for the user experience events track in the Performance panel.
   */
  experience: "Experience",
  /**
   * @description Event category for script execution in the Performance panel.
   */
  scripting: "Scripting",
  /**
   * @description Event category for layout and rendering in the Performance panel.
   */
  rendering: "Rendering",
  /**
   * @description Event category for GPU activity in the Performance panel.
   */
  gpu: "GPU",
  /**
   * @description Event category for asynchronous activity in the Performance panel.
   */
  async: "Async",
  /**
   * @description Event category for messaging activity in the Performance panel.
   */
  messaging: "Messaging"
};
var str_16 = i18n31.i18n.registerUIStrings("panels/timeline/UIDevtoolsUtils.ts", UIStrings16);
var i18nString16 = i18n31.i18n.getLocalizedString.bind(void 0, str_16);
var eventStylesMap = null;
var categories = null;
var UIDevtoolsUtils = class _UIDevtoolsUtils {
  static isUiDevTools() {
    return Root.Runtime.Runtime.queryParam("uiDevTools") === "true";
  }
  static categorizeEvents() {
    if (eventStylesMap) {
      return eventStylesMap;
    }
    const type = RecordType;
    const categories2 = _UIDevtoolsUtils.categories();
    const drawing = categories2["drawing"];
    const rasterizing = categories2["rasterizing"];
    const layout = categories2["layout"];
    const painting = categories2["painting"];
    const other = categories2["other"];
    const eventStyles = {};
    const { TimelineRecordStyle } = Trace21.Styles;
    eventStyles[type.ViewPaint] = new TimelineRecordStyle("View::Paint", painting);
    eventStyles[type.ViewOnPaint] = new TimelineRecordStyle("View::OnPaint", painting);
    eventStyles[type.ViewPaintChildren] = new TimelineRecordStyle("View::PaintChildren", painting);
    eventStyles[type.ViewOnPaintBackground] = new TimelineRecordStyle("View::OnPaintBackground", painting);
    eventStyles[type.ViewOnPaintBorder] = new TimelineRecordStyle("View::OnPaintBorder", painting);
    eventStyles[type.LayerPaintContentsToDisplayList] = new TimelineRecordStyle("Layer::PaintContentsToDisplayList", painting);
    eventStyles[type.ViewLayout] = new TimelineRecordStyle("View::Layout", layout);
    eventStyles[type.ViewLayoutBoundsChanged] = new TimelineRecordStyle("View::Layout(bounds_changed)", layout);
    eventStyles[type.RasterTask] = new TimelineRecordStyle("RasterTask", rasterizing);
    eventStyles[type.RasterizerTaskImplRunOnWorkerThread] = new TimelineRecordStyle("RasterizerTaskImpl::RunOnWorkerThread", rasterizing);
    eventStyles[type.DirectRendererDrawFrame] = new TimelineRecordStyle("DirectRenderer::DrawFrame", drawing);
    eventStyles[type.BeginFrame] = new TimelineRecordStyle(i18nString16(UIStrings16.frameStart), drawing, true);
    eventStyles[type.DrawFrame] = new TimelineRecordStyle(i18nString16(UIStrings16.drawFrame), drawing, true);
    eventStyles[type.NeedsBeginFrameChanged] = new TimelineRecordStyle("NeedsBeginFrameChanged", drawing, true);
    eventStyles[type.ThreadControllerImplRunTask] = new TimelineRecordStyle("ThreadControllerImpl::RunTask", other);
    eventStylesMap = eventStyles;
    return eventStyles;
  }
  static categories() {
    if (categories) {
      return categories;
    }
    const { TimelineCategory, EventCategory } = Trace21.Styles;
    categories = {
      layout: new TimelineCategory(EventCategory.LAYOUT, i18nString16(UIStrings16.layout), true, "--app-color-loading"),
      rasterizing: new TimelineCategory(
        EventCategory.RASTERIZING,
        i18nString16(UIStrings16.rasterizing),
        true,
        "--app-color-scripting"
      ),
      drawing: new TimelineCategory(EventCategory.DRAWING, i18nString16(UIStrings16.drawing), true, "--app-color-rendering"),
      painting: new TimelineCategory(EventCategory.PAINTING, i18nString16(UIStrings16.painting), true, "--app-color-painting"),
      other: new TimelineCategory(EventCategory.OTHER, i18nString16(UIStrings16.system), false, "--app-color-system"),
      idle: new TimelineCategory(EventCategory.IDLE, i18nString16(UIStrings16.idle), false, "--app-color-idle"),
      loading: new TimelineCategory(EventCategory.LOADING, i18nString16(UIStrings16.loading), false, "--app-color-loading"),
      experience: new TimelineCategory(
        EventCategory.EXPERIENCE,
        i18nString16(UIStrings16.experience),
        false,
        "--app-color-rendering"
      ),
      messaging: new TimelineCategory(
        EventCategory.MESSAGING,
        i18nString16(UIStrings16.messaging),
        false,
        "--app-color-messaging"
      ),
      scripting: new TimelineCategory(
        EventCategory.SCRIPTING,
        i18nString16(UIStrings16.scripting),
        false,
        "--app-color-scripting"
      ),
      rendering: new TimelineCategory(
        EventCategory.RENDERING,
        i18nString16(UIStrings16.rendering),
        false,
        "--app-color-rendering"
      ),
      gpu: new TimelineCategory(EventCategory.GPU, i18nString16(UIStrings16.gpu), false, "--app-color-painting"),
      async: new TimelineCategory(EventCategory.ASYNC, i18nString16(UIStrings16.async), false, "--app-color-async")
    };
    return categories;
  }
  static getMainCategoriesList() {
    return ["idle", "drawing", "painting", "rasterizing", "layout", "other"];
  }
};
var RecordType = /* @__PURE__ */ ((RecordType2) => {
  RecordType2["ViewPaint"] = "View::Paint";
  RecordType2["ViewOnPaint"] = "View::OnPaint";
  RecordType2["ViewPaintChildren"] = "View::PaintChildren";
  RecordType2["ViewOnPaintBackground"] = "View::OnPaintBackground";
  RecordType2["ViewOnPaintBorder"] = "View::OnPaintBorder";
  RecordType2["ViewLayout"] = "View::Layout";
  RecordType2["ViewLayoutBoundsChanged"] = "View::Layout(bounds_changed)";
  RecordType2["LayerPaintContentsToDisplayList"] = "Layer::PaintContentsToDisplayList";
  RecordType2["DirectRendererDrawFrame"] = "DirectRenderer::DrawFrame";
  RecordType2["RasterTask"] = "RasterTask";
  RecordType2["RasterizerTaskImplRunOnWorkerThread"] = "RasterizerTaskImpl::RunOnWorkerThread";
  RecordType2["BeginFrame"] = "BeginFrame";
  RecordType2["DrawFrame"] = "DrawFrame";
  RecordType2["NeedsBeginFrameChanged"] = "NeedsBeginFrameChanged";
  RecordType2["ThreadControllerImplRunTask"] = "ThreadControllerImpl::RunTask";
  return RecordType2;
})(RecordType || {});

// ../../front_end/panels/timeline/UIDevtoolsController.ts
var UIDevtoolsController = class extends TimelineController {
  constructor(rootTarget, primaryPageTarget, client) {
    super(rootTarget, primaryPageTarget, client);
    Trace22.Styles.setEventStylesMap(UIDevtoolsUtils.categorizeEvents());
    Trace22.Styles.setCategories(UIDevtoolsUtils.categories());
    Trace22.Styles.setTimelineMainEventCategories(
      UIDevtoolsUtils.getMainCategoriesList().filter(Trace22.Styles.stringIsEventCategory)
    );
  }
};

// ../../front_end/panels/timeline/TimelinePanel.ts
var { bindToAction, bindToSetting: bindToSetting2 } = UI9.UIUtils;
var { widget: widget2 } = UI9.Widget;
var { live, ref: ref4, repeat } = Directives4;
var UIStrings17 = {
  /**
   * @description Text shown on the drag-and-drop overlay in the Performance panel.
   */
  dropTimelineFileOrUrlHere: "Drop trace file or URL here",
  /**
   * @description Dropdown option in the Performance panel for the default screenshot capture preset (500 x 500 pixels, up to 450 frames).
   */
  screenshotPresetDefault: "500 x 500 px, up to 450 frames",
  /**
   * @description Dropdown option in the Performance panel for a screenshot capture preset that uses smaller frames so more fit in memory (250 x 250 pixels, up to 1800 frames).
   */
  screenshotPresetMedium: "250 x 250 px, up to 1800 frames",
  /**
   * @description Dropdown option in the Performance panel for a screenshot capture preset that uses higher-resolution frames (1000 x 1000 pixels, up to 100 frames).
   */
  screenshotPresetLarge: "1000 x 1000 px, up to 100 frames",
  /**
   * @description Dropdown option in the Performance panel for a screenshot capture preset that uses very small frames (100 x 100 pixels, up to 11250 frames).
   */
  screenshotPresetTiny: "100 x 100 px, up to 11250 frames",
  /**
   * @description Tooltip for the clear button in the Performance panel toolbar.
   */
  clear: "Clear",
  /**
   * @description Tooltip for the load trace button in the Performance panel toolbar.
   */
  loadTrace: "Load trace\u2026",
  /**
   * @description Label for the capture screenshots checkbox in the Performance panel settings.
   */
  captureScreenshots: "Capture screenshots",
  /**
   * @description Label for the show memory timeline checkbox in the Performance panel toolbar.
   */
  showMemoryTimeline: "Show memory timeline",
  /**
   * @description Tooltip for the capture settings button in the Performance panel toolbar.
   */
  captureSettings: "Capture settings",
  /**
   * @description Tooltip for the checkbox that disables JavaScript sampling in the capture settings of the Performance panel.
   */
  disablesJavascriptSampling: "Disables JavaScript sampling, reduces overhead when running against mobile devices",
  /**
   * @description Tooltip for the checkbox that captures advanced paint instrumentation in the capture settings of the Performance panel.
   */
  capturesAdvancedPaint: "Captures advanced paint instrumentation, introduces significant performance overhead",
  /**
   * @description Tooltip for the checkbox that captures CSS selector statistics in the capture settings of the Performance panel.
   */
  capturesSelectorStats: "Captures CSS selector statistics",
  /**
   * @description Label for the network throttling setting in the capture settings of the Performance panel.
   */
  network: "Network:",
  /**
   * @description Label for the CPU throttling setting in the capture settings of the Performance panel.
   */
  cpu: "CPU:",
  /**
   * @description Status message indicating that CPU throttling is enabled in the Performance panel.
   */
  CpuThrottlingIsEnabled: "- CPU throttling is enabled",
  /**
   * @description Status message indicating that network throttling is enabled in the Performance panel.
   */
  NetworkThrottlingIsEnabled: "- Network throttling is enabled",
  /**
   * @description Status message indicating that advanced paint instrumentation is active in the Performance panel.
   */
  SignificantOverheadDueToPaint: "- Significant overhead due to paint instrumentation",
  /**
   * @description Status message indicating that CSS selector statistics capture is enabled in the Performance panel.
   */
  SelectorStatsEnabled: "- Selector stats is enabled",
  /**
   * @description Status message indicating that JavaScript sampling is disabled in the Performance panel.
   */
  JavascriptSamplingIsDisabled: "- JavaScript sampling is disabled",
  /**
   * @description Status text shown while stopping a timeline recording in the Performance panel.
   */
  stoppingTimeline: "Stopping timeline\u2026",
  /**
   * @description Status label for received data during trace recording in the Performance panel.
   */
  received: "Received",
  /**
   * @description Status label for processed data during trace recording in the Performance panel.
   */
  processed: "Processed",
  /**
   * @description Button label to close the status dialog in the Performance panel.
   */
  close: "Close",
  /**
   * @description Status text indicating that trace recording failed in the Performance panel.
   */
  recordingFailed: "Recording failed",
  /**
   * @description Status text indicating that exporting the trace failed in the Performance panel.
   */
  exportingFailed: "Exporting the trace failed",
  /**
   * @description Status text shown while initializing trace recording in the Performance panel.
   */
  initializingTracing: "Initializing tracing\u2026",
  /**
   * @description Status text shown while recording a trace in the Performance panel.
   */
  tracing: "Tracing\u2026",
  /**
   * @description Label for trace buffer usage progress in the status dialog of the Performance panel.
   */
  bufferUsage: "Buffer usage",
  /**
   * @description Status text shown while loading a trace file in the Performance panel.
   */
  loadingTrace: "Loading trace\u2026",
  /**
   * @description Status text shown while processing a trace in the Performance panel.
   */
  processingTrace: "Processing trace\u2026",
  /**
   * @description Status text shown while preparing a trace for download in the Performance panel.
   */
  preparingTraceForDownload: "Preparing\u2026",
  /**
   * @description Status text shown while compressing a trace for download in the Performance panel.
   */
  compressingTraceForDownload: "Compressing\u2026",
  /**
   * @description Status text shown while encoding a trace for download in the Performance panel.
   */
  encodingTraceForDownload: "Encoding\u2026",
  /**
   * @description Label for the checkbox to show data added by extensions in the Performance panel.
   */
  showDataAddedByExtensions: "Show data added by extensions of the Performance panel",
  /**
   * @description Tooltip for the button to show the sidebar in the Performance panel.
   */
  showSidebar: "Show sidebar",
  /**
   * @description Tooltip for the button to hide the sidebar in the Performance panel.
   */
  hideSidebar: "Hide sidebar",
  /**
   * @description Screen reader announcement when the sidebar is shown in the Performance panel.
   */
  sidebarShown: "Performance sidebar shown",
  /**
   * @description Screen reader announcement when the sidebar is hidden in the Performance panel.
   */
  sidebarHidden: "Performance sidebar hidden",
  /**
   * @description Screen reader announcement when the selection is cleared in the Performance panel.
   */
  selectionCleared: "Selection cleared",
  /**
   * @description Screen reader announcement when a frame is selected in the Performance panel.
   */
  frameSelected: "Frame selected",
  /**
   * @description Screen reader announcement when a trace event is selected in the Performance panel.
   * @example {Paint} PH1
   */
  eventSelected: "Event {PH1} selected",
  /**
   * @description Link text to open documentation in the Performance panel.
   */
  learnMore: "Learn more",
  /**
   * @description Tooltip for the button to return to the live metrics page in the Performance panel.
   */
  backToLiveMetrics: "Go back to the live metrics page",
  /**
   * @description Label for zoom keyboard shortcuts in the shortcuts dialog of the Performance panel.
   */
  timelineZoom: "Zoom",
  /**
   * @description Label for scroll and pan keyboard shortcuts in the shortcuts dialog of the Performance panel.
   */
  timelineScrollPan: "Scroll & pan",
  /**
   * @description Tooltip describing that third-party entities are classified by the third-party-web database.
   */
  thirdPartiesByThirdPartyWeb: "3rd parties classified by third-party-web",
  /**
   * @description Title of the shortcuts dialog listing keyboard shortcuts for the timeline flame chart.
   */
  shortcutsDialogTitle: "Keyboard shortcuts for flame chart",
  /**
   * @description Header for the confirmation dialog asking whether to load a CPU profile in the Performance panel.
   */
  loadCpuProfileHeader: "Load CPU profile?",
  /**
   * @description Confirmation message asking whether to load a recorded CPU profile into the Performance panel.
   * @example {Profile 1} PH1
   */
  loadCpuProfileConfirmation: 'Do you want to load the recorded CPU profile "{PH1}" into the Performance panel?'
};
var str_17 = i18n33.i18n.registerUIStrings("panels/timeline/TimelinePanel.ts", UIStrings17);
var i18nString17 = i18n33.i18n.getLocalizedString.bind(void 0, str_17);
var SCREENSHOT_CAPTURE_PRESETS = [
  {
    key: "500-450",
    maxSize: 500,
    maxCount: 450,
    label: () => i18nString17(UIStrings17.screenshotPresetDefault)
  },
  {
    key: "250-1800",
    maxSize: 250,
    maxCount: 1800,
    label: () => i18nString17(UIStrings17.screenshotPresetMedium)
  },
  {
    key: "1000-100",
    maxSize: 1e3,
    maxCount: 100,
    label: () => i18nString17(UIStrings17.screenshotPresetLarge)
  },
  {
    key: "100-11250",
    maxSize: 100,
    maxCount: 11250,
    label: () => i18nString17(UIStrings17.screenshotPresetTiny)
  }
];
var timelinePanelInstance;
var SOURCE_MAP_LOAD_TIMEOUT_MS = 5e3;
var TimelinePanelBase = Common10.ObjectWrapper.eventMixin(
  UI9.Panel.Panel
);
function renderSidebarToggle(input) {
  const title = input.sidebarShown ? i18nString17(UIStrings17.hideSidebar) : i18nString17(UIStrings17.showSidebar);
  return html6`
    <devtools-button class="toolbar-button"
        jslog=${VisualLogging5.toggleSubpane().track({ click: true }).context("timeline.sidebar")}
        .data=${{
    variant: Buttons3.Button.Variant.ICON,
    iconName: input.sidebarShown ? "left-panel-close" : "left-panel-open",
    disabled: input.isLoading,
    title,
    accessibleLabel: title
  }}
        @click=${input.onToggleSidebar}></devtools-button>`;
}
function renderIsolateSelector(input, disabled) {
  return html6`
    <select title=${input.title} aria-label=${input.title} ?disabled=${disabled}
        jslog=${VisualLogging5.dropDown("isolates").track({ change: true })}
        @change=${(event) => input.onSelect(event.target.value)}>
      <option value="" disabled hidden .selected=${live(input.selectedId === null)}>${input.title}</option>
      ${repeat(input.options, (option) => option.id, (option) => html6`
        <option value=${option.id} .selected=${live(option.id === input.selectedId)}>${option.title}</option>`)}
    </select>`;
}
function renderMainToolbar(input) {
  const toolbarBtn = (label, iconName, disabled, jslogContext, onClick) => html6`<devtools-button .title=${label} .accessibleLabel=${label} .iconName=${iconName}
          .disabled=${disabled} .variant=${Buttons3.Button.Variant.TOOLBAR} .jslogContext=${jslogContext}
          @click=${onClick}></devtools-button>`;
  const settingCheckbox = (setting, title, tooltip, disabled, indeterminate = false) => html6`<devtools-checkbox title=${tooltip} .ariaLabel=${title || tooltip}
          ?disabled=${disabled} .indeterminate=${indeterminate} ${bindToSetting2(setting)}>${title}</devtools-checkbox>`;
  return html6`
    <devtools-toolbar class="timeline-main-toolbar" role="presentation" wrappable>
      ${input.showSidebarToggleButton ? renderSidebarToggle(input) : nothing4}
      ${input.canRecord || input.isNode ? html6`
        <devtools-button jslog=${VisualLogging5.toggle().track({ click: true }).context("timeline.toggle-recording")}
            ${bindToAction("timeline.toggle-recording")}></devtools-button>` : nothing4}
      ${input.canRecord ? html6`<devtools-button ${bindToAction("timeline.record-reload")}></devtools-button>` : nothing4}
      ${toolbarBtn(i18nString17(UIStrings17.clear), "clear", !input.isIdle, "timeline.clear", input.onClearClick)}
      <div class="toolbar-divider"></div>
      ${toolbarBtn(i18nString17(UIStrings17.loadTrace), "import", !input.isIdle, "timeline.load-from-file", input.onLoadClick)}
      <devtools-widget class="toolbar-item"
          ${widget2(TimelineComponents3.ExportTraceOptions.ExportTraceOptions, {
    onExport: input.onSaveToFile,
    buttonEnabled: input.isIdle && input.isViewingTrace,
    annotationsExist: input.annotationsExist
  })}></devtools-widget>
      ${input.canRecord ? html6`
        <div class="toolbar-divider"></div>
        ${!input.isNode ? html6`
          ${toolbarBtn(
    i18nString17(UIStrings17.backToLiveMetrics),
    "home",
    !(input.isIdle && input.isViewingTrace),
    "timeline.back-to-live-metrics",
    input.onHomeClick
  )}
          <div class="toolbar-divider"></div>` : nothing4}` : nothing4}
      ${renderHistoryButton(input.historyButton, input.onHistoryClick)}
      <div class="toolbar-divider"></div>
      ${!input.isNode ? settingCheckbox(input.showScreenshotsSetting, input.showScreenshotsTitle, i18nString17(UIStrings17.captureScreenshots), input.isLoading || !input.uiControlsEnabled) : nothing4}
      ${input.canRecord ? html6`
        ${settingCheckbox(input.showMemorySetting, input.showMemoryTitle, i18nString17(UIStrings17.showMemoryTimeline), input.isLoading || !input.uiControlsEnabled)}
        <devtools-button ${bindToAction("components.collect-garbage", { disabled: input.isLoading })}></devtools-button>` : nothing4}
      <div class="toolbar-divider"></div>
      ${widget2(TimelineComponents3.IgnoreListSetting.IgnoreListSetting)}
      ${input.dimThirdPartiesSetting ? settingCheckbox(
    input.dimThirdPartiesSetting,
    input.dimThirdPartiesTitle ?? "",
    i18nString17(UIStrings17.thirdPartiesByThirdPartyWeb),
    input.isLoading || !input.uiControlsEnabled || input.thirdPartyCheckboxDisabled,
    input.thirdPartyCheckboxIndeterminate
  ) : nothing4}
      ${input.isNode && input.isolateSelector ? html6`
        <div class="toolbar-divider"></div>
        ${renderIsolateSelector(input.isolateSelector, input.isLoading)}` : nothing4}
    </devtools-toolbar>`;
}
var DEFAULT_MAIN_TOOLBAR_VIEW = (input, _output, target) => {
  render6(renderMainToolbar(input), target);
};
function renderRightToolbar(input) {
  const { settingsToggle } = input;
  return html6`
    <devtools-toolbar class="timeline-right-toolbar" role="presentation">
      ${!input.isNode && input.canRecord && settingsToggle ? html6`
        <div class="toolbar-divider"></div>
        <devtools-button class="toolbar-button timeline-settings-toggle"
            jslog=${VisualLogging5.toggle().track({ click: true }).context("timeline-settings-toggle")}
            .data=${{
    variant: Buttons3.Button.Variant.ICON_TOGGLE,
    iconName: "gear",
    toggledIconName: "gear-filled",
    toggleType: Buttons3.Button.ToggleType.PRIMARY,
    toggleOnClick: false,
    toggled: settingsToggle.toggled,
    checked: settingsToggle.checked,
    disabled: input.isLoading,
    title: settingsToggle.title,
    accessibleLabel: settingsToggle.title
  }}
            @click=${settingsToggle.onToggle}></devtools-button>` : nothing4}
      ${input.navigationSettingInitialized ? html6`
        <devtools-shortcut-dialog class="toolbar-item"
            jslog=${VisualLogging5.action().track({ click: true }).context("timeline.shortcuts-dialog-toggle")}
            .data=${{
    customTitle: input.shortcutsDialogTitle,
    shortcuts: input.shortcuts,
    open: input.shortcutsDialogOpen,
    disabled: input.isLoading
  }}>
          <form class="nav-radio-buttons" role="radiogroup">
            <label>
              <input type="radio" name="flamechart-selected-navigation"
                  jslog=${VisualLogging5.toggle().track({ change: true }).context("timeline.select-modern-navigation")}
                  .checked=${!input.isNavClassic}
                  @change=${() => input.onNavRadioChange("modern")}>
              Modern - normal scrolling
            </label>
            <label>
              <input type="radio" name="flamechart-selected-navigation"
                  jslog=${VisualLogging5.toggle().track({ change: true }).context("timeline.select-classic-navigation")}
                  .checked=${input.isNavClassic}
                  @change=${() => input.onNavRadioChange("classic")}>
              Classic - scroll to zoom
            </label>
          </form>
        </devtools-shortcut-dialog>` : nothing4}
    </devtools-toolbar>`;
}
var DEFAULT_RIGHT_TOOLBAR_VIEW = (input, _output, target) => {
  render6(renderRightToolbar(input), target);
};
var GlobalNetworkThrottlingSelect = class extends MobileThrottling2.NetworkThrottlingSelector.NetworkThrottlingSelect {
  constructor(element) {
    super(element, {
      title: i18nString17(UIStrings17.network),
      jslogContext: SDK7.NetworkManager.activeNetworkThrottlingKeySetting(Common10.Settings.Settings.instance()).name
    });
    this.bindToGlobalConditions = true;
  }
};
function renderSettingsPane(input, output) {
  return html6`
    ${!input.isNode && input.canRecord ? html6`
      <div class="timeline-settings-pane" ?hidden=${!input.showSettingsPane}
          jslog=${VisualLogging5.pane("timeline-settings-pane").track({ resize: true })}>
        <div>
          ${i18nString17(UIStrings17.cpu)}
          <select ${widget2(MobileThrottling2.CPUThrottlingSelector.CPUThrottlingSelector)}
              ${ref4((el) => {
    output.focusAndHighlightCPUThrottling = el instanceof HTMLSelectElement ? () => {
      el.focus();
      PanelUtils.PanelUtils.highlightElement(el);
    } : void 0;
  })}></select>
        </div>
        <devtools-checkbox title=${i18nString17(UIStrings17.capturesSelectorStats)}
            .ariaLabel=${input.captureSelectorStatsTitle || i18nString17(UIStrings17.capturesSelectorStats)}
            ${bindToSetting2(input.captureSelectorStatsSetting)}>
          ${input.captureSelectorStatsTitle}
        </devtools-checkbox>
        <div>
          ${i18nString17(UIStrings17.network)}
          <select ${widget2(GlobalNetworkThrottlingSelect)}></select>
        </div>
        <devtools-checkbox title=${i18nString17(UIStrings17.capturesAdvancedPaint)}
            .ariaLabel=${input.captureLayersAndPicturesTitle || i18nString17(UIStrings17.capturesAdvancedPaint)}
            ${bindToSetting2(input.captureLayersAndPicturesSetting)}>
          ${input.captureLayersAndPicturesTitle}
        </devtools-checkbox>
        <devtools-checkbox title=${i18nString17(UIStrings17.disablesJavascriptSampling)}
            .ariaLabel=${input.disableCaptureJSProfileTitle || i18nString17(UIStrings17.disablesJavascriptSampling)}
            ${bindToSetting2(input.disableCaptureJSProfileSetting)}>
          ${input.disableCaptureJSProfileTitle}
        </devtools-checkbox>
        <div ?hidden=${!input.showScreenshots}>
          ${input.screenshotCaptureModeTitle}
          <select title=${input.screenshotCaptureModeTitle} aria-label=${input.screenshotCaptureModeTitle}
              jslog=${VisualLogging5.dropDown("screenshot-capture-mode").track({ change: true })}
              @change=${(e) => input.onScreenshotPresetChange(e.target.value)}>
            ${SCREENSHOT_CAPTURE_PRESETS.map((preset) => html6`
              <option value=${preset.key} .selected=${preset.key === input.selectedScreenshotCaptureMode}
                  jslog=${VisualLogging5.item(`tracing.screenshot-size.${preset.key}`).track({ click: true })}>
                ${preset.label()}
              </option>`)}
          </select>
        </div>
        <span class="hbox" style="align-items: center;">
          <devtools-checkbox title=${i18nString17(UIStrings17.showDataAddedByExtensions)}
              .ariaLabel=${input.thirdPartyTracksTitle || i18nString17(UIStrings17.showDataAddedByExtensions)}
              ?disabled=${!input.uiControlsEnabled}
              ${bindToSetting2(input.thirdPartyTracksSetting)}>
            ${input.thirdPartyTracksTitle}
          </devtools-checkbox>
          <devtools-link class="devtools-link"
              href="https://developer.chrome.com/docs/devtools/performance/extension"
              style="margin-left: 5px;">
            ${i18nString17(UIStrings17.learnMore)}
          </devtools-link>
        </span>
      </div>` : nothing4}
    <input type="file" accept=".json,.gz,.gzip,.cpuprofile" hidden tabindex="-1"
        ${ref4((el) => {
    output.openFileSelector = el instanceof HTMLInputElement ? () => el.click() : void 0;
  })}
        @click=${(event) => {
    if (event.target instanceof HTMLInputElement) {
      event.target.value = "";
    }
  }}
        @change=${(event) => {
    if (event.target instanceof HTMLInputElement && event.target.files?.length) {
      input.onLoadFromFile(event.target.files[0]);
    }
  }}>`;
}
var DEFAULT_SETTINGS_PANE_VIEW = (input, output, target) => {
  render6(renderSettingsPane(input, output), target);
};
var TimelinePanel = class _TimelinePanel extends TimelinePanelBase {
  dropTarget;
  state;
  recordingPageReload;
  toggleRecordAction;
  recordReloadAction;
  #historyManager;
  disableCaptureJSProfileSetting;
  captureLayersAndPicturesSetting;
  captureSelectorStatsSetting;
  screenshotCaptureModeSetting;
  #thirdPartyTracksSetting;
  showScreenshotsSetting;
  showMemorySetting;
  #mainToolbarContainer = document.createElement("div");
  #showSidebarToggleButton = false;
  #rightToolbarContainer = document.createElement("div");
  #isolateSelector;
  #thirdPartyCheckboxDisabled = false;
  #annotationsExist = false;
  timelinePane;
  #minimapComponent = new TimelineMiniMap();
  #viewMode = { mode: "LANDING_PAGE" };
  #dimThirdPartiesSetting = null;
  #isNode = Root2.Runtime.Runtime.isNodeApp();
  #onAnnotationModifiedEventBound = this.#onAnnotationModifiedEvent.bind(this);
  /**
   * We get given any filters for a new trace when it is recorded/imported.
   * Because the user can then use the dropdown to navigate to another trace,
   * we store the filters by the trace index, so if the user then navigates back
   * to a previous trace we can reinstate the filters from this map.
   */
  #exclusiveFilterPerTrace = /* @__PURE__ */ new Map();
  /**
   * This widget holds the timeline sidebar which shows Insights & Annotations,
   * and the main UI which shows the timeline
   */
  #splitWidget = new UI9.SplitWidget.SplitWidget(
    true,
    // isVertical
    false,
    // secondIsSidebar
    "timeline-panel-sidebar-state",
    // settingName (to persist the open/closed state for the user)
    TimelineComponents3.Sidebar.DEFAULT_SIDEBAR_WIDTH_PX
  );
  statusPaneContainer;
  flameChart;
  #searchableView;
  #hasSettingsToggle = false;
  /** Warnings shown in the settings toggle tooltip, e.g. enabled throttling or capture overhead. */
  #settingsToggleWarnings = [];
  showSettingsPaneSetting;
  #showSettingsPane = false;
  #uiControlsEnabled = true;
  #settingsPaneContainer = document.createElement("div");
  #settingsPaneOutput = {};
  controller;
  cpuProfiler;
  statusDialog = null;
  landingPage;
  loader;
  selection = null;
  traceLoadStart;
  #traceEngineModel;
  #sourceMapsResolver = null;
  #entityMapper = null;
  #onSourceMapsNodeNamesResolvedBound = this.#onSourceMapsNodeNamesResolved.bind(this);
  #onSaveToFile = this.saveToFile.bind(this);
  #sidebarShown = false;
  #sideBar = new TimelineComponents3.Sidebar.SidebarWidget();
  #eventToRelatedInsights = /* @__PURE__ */ new Map();
  /**
   * Track if the user has opened the shortcuts dialog before. We do this so that the
   * very first time the performance panel is open after the shortcuts dialog ships, we can
   * automatically pop it open to aid discovery.
   */
  #userHadShortcutsDialogOpenedOnce = Common10.Settings.Settings.instance().createSetting(
    "timeline.user-had-shortcuts-dialog-opened-once",
    false
  );
  /**
   * Rather than auto-pop the sidebar every time the user records a trace,
   * which could get annoying, we instead persist the state of the sidebar
   * visibility to a setting so it's restored across sessions.
   * However, sometimes we have to automatically hide the sidebar, like when a
   * trace recording is happening, or the user is on the landing page. In those
   * times, we toggle this flag to true. Then, when we enter the VIEWING_TRACE
   * mode, we check this flag and pop the sidebar open if it's set to true.
   * Longer term a better fix here would be to divide the 3 UI screens
   * (status pane, landing page, trace view) into distinct components /
   * widgets, to avoid this complexity.
   */
  #restoreSidebarVisibilityOnTraceLoad = false;
  #navigationSetting = Common10.Settings.Settings.instance().resolve(
    SettingUIRegistration2.TimelineSettings.flamechartSelectedNavigationSettingDescriptor
  );
  #navigationSettingInitialized = false;
  #shortcutsDialogOpen = false;
  #onMainEntryHovered;
  #hiddenTracksInfoBarByParsedTrace = /* @__PURE__ */ new WeakMap();
  #resourceLoader;
  #targetManager;
  #isolateManager;
  #rightToolbarView;
  #mainToolbarView;
  #settingsPaneView;
  constructor(resourceLoader, targetManager, isolateManager, commentManager, traceModel, rightToolbarView = DEFAULT_RIGHT_TOOLBAR_VIEW, mainToolbarView = DEFAULT_MAIN_TOOLBAR_VIEW, settingsPaneView = DEFAULT_SETTINGS_PANE_VIEW) {
    super("timeline");
    this.#rightToolbarView = rightToolbarView;
    this.#mainToolbarView = mainToolbarView;
    this.#settingsPaneView = settingsPaneView;
    this.#resourceLoader = resourceLoader;
    this.#targetManager = targetManager;
    this.#isolateManager = isolateManager;
    this.registerRequiredCSS(timelinePanel_css_default);
    this.#traceEngineModel = traceModel || this.#instantiateNewModel();
    this.element.addEventListener("contextmenu", this.contextMenu.bind(this), false);
    this.dropTarget = new UI9.DropTarget.DropTarget(
      this.element,
      [UI9.DropTarget.Type.File, UI9.DropTarget.Type.URI],
      i18nString17(UIStrings17.dropTimelineFileOrUrlHere),
      this.handleDrop.bind(this)
    );
    this.state = "Idle" /* IDLE */;
    this.recordingPageReload = false;
    this.toggleRecordAction = UI9.ActionRegistry.ActionRegistry.instance().getAction("timeline.toggle-recording");
    this.recordReloadAction = UI9.ActionRegistry.ActionRegistry.instance().getAction("timeline.record-reload");
    this.#historyManager = new TimelineHistoryManager(this.#minimapComponent, this.#isNode);
    this.#historyManager.addEventListener(
      "ButtonStateChanged" /* BUTTON_STATE_CHANGED */,
      () => this.requestUpdate(),
      this
    );
    if (this.#isNode) {
      this.#isolateSelector = new IsolateSelector(this.#targetManager, this.#isolateManager);
      this.#isolateSelector.addEventListener("Changed" /* CHANGED */, () => this.requestUpdate(), this);
    }
    this.traceLoadStart = null;
    this.disableCaptureJSProfileSetting = Common10.Settings.Settings.instance().resolve(
      SettingUIRegistration2.TimelineSettings.timelineDisableJsSamplingSettingDescriptor
    );
    this.captureLayersAndPicturesSetting = Common10.Settings.Settings.instance().resolve(
      SettingUIRegistration2.TimelineSettings.timelineCaptureLayersAndPicturesSettingDescriptor
    );
    this.captureSelectorStatsSetting = Common10.Settings.Settings.instance().resolve(
      SettingUIRegistration2.TimelineSettings.timelineCaptureSelectorStatsSettingDescriptor
    );
    this.screenshotCaptureModeSetting = Common10.Settings.Settings.instance().resolve(
      SettingUIRegistration2.TimelineSettings.timelineScreenshotCaptureModeSettingDescriptor
    );
    this.showScreenshotsSetting = Common10.Settings.Settings.instance().resolve(
      SettingUIRegistration2.TimelineSettings.timelineShowScreenshotsSettingDescriptor
    );
    this.showScreenshotsSetting.addChangeListener(this.updateMiniMap, this);
    this.showScreenshotsSetting.addChangeListener(this.requestUpdate, this);
    this.showMemorySetting = Common10.Settings.Settings.instance().resolve(
      SettingUIRegistration2.TimelineSettings.timelineShowMemorySettingDescriptor
    );
    this.showMemorySetting.addChangeListener(this.onMemoryModeChanged, this);
    this.#dimThirdPartiesSetting = Common10.Settings.Settings.instance().resolve(
      SettingUIRegistration2.TimelineSettings.timelineDimThirdPartiesSettingDescriptor
    );
    this.#dimThirdPartiesSetting.addChangeListener(this.onDimThirdPartiesChanged, this);
    this.#thirdPartyTracksSetting = _TimelinePanel.extensionDataVisibilitySetting();
    this.#thirdPartyTracksSetting.addChangeListener(this.#extensionDataVisibilityChanged, this);
    Common10.Settings.Settings.instance().resolve(LiveMetrics3.timelineEnableSoftNavigationsSettingDescriptor).addChangeListener(this.#onModelConfigurationChanged, this);
    const timelineToolbarContainer = this.element.createChild("div", "timeline-toolbar-container");
    timelineToolbarContainer.setAttribute("jslog", `${VisualLogging5.toolbar()}`);
    timelineToolbarContainer.role = "toolbar";
    this.#mainToolbarContainer.style.display = "contents";
    timelineToolbarContainer.appendChild(this.#mainToolbarContainer);
    this.#rightToolbarContainer.style.display = "contents";
    timelineToolbarContainer.appendChild(this.#rightToolbarContainer);
    if (!this.#isNode && this.canRecord()) {
      this.createSettingsPane();
      this.updateShowSettingsToolbarButton();
    }
    this.#settingsPaneContainer.style.display = "contents";
    this.element.appendChild(this.#settingsPaneContainer);
    this.timelinePane = new UI9.Widget.VBox();
    const topPaneElement = this.timelinePane.element.createChild("div", "hbox");
    topPaneElement.id = "timeline-overview-panel";
    this.#minimapComponent.show(topPaneElement);
    this.#minimapComponent.addEventListener(PerfUI11.TimelineOverviewPane.Events.OVERVIEW_PANE_MOUSE_MOVE, (event) => {
      this.flameChart.addTimestampMarkerOverlay(event.data.timeInMicroSeconds);
    });
    this.#minimapComponent.addEventListener(PerfUI11.TimelineOverviewPane.Events.OVERVIEW_PANE_MOUSE_LEAVE, async () => {
      await this.flameChart.removeTimestampMarkerOverlay();
    });
    this.statusPaneContainer = this.timelinePane.element.createChild("div", "status-pane-container fill");
    this.flameChart = new TimelineFlameChartView(void 0, [commentManager]);
    this.flameChart.delegate = this;
    this.element.addEventListener(
      "toggle-popover",
      (event) => this.flameChart.togglePopover(event.detail)
    );
    this.#onMainEntryHovered = this.#onEntryHovered.bind(this, this.flameChart.getMainDataProvider());
    this.flameChart.addEventListener("MainEntryHovered" /* MAIN_ENTRY_HOVERED */, this.#onMainEntryHovered);
    this.flameChart.addEventListener("EntryLabelAnnotationClicked" /* ENTRY_LABEL_ANNOTATION_CLICKED */, (event) => {
      const selection = selectionFromEvent(event.data.entry);
      this.select(selection);
    });
    this.#searchableView = new UI9.SearchableView.SearchableView(this.flameChart, null);
    this.#searchableView.setMinimumSize(0, 100);
    this.#searchableView.setMinimalSearchQuerySize(2);
    this.#searchableView.element.classList.add("searchable-view");
    this.#searchableView.show(this.timelinePane.element);
    this.flameChart.show(this.#searchableView.element);
    this.flameChart.setSearchableView(this.#searchableView);
    this.#searchableView.hideWidget();
    this.#splitWidget.setMainWidget(this.timelinePane);
    this.#splitWidget.setSidebarWidget(this.#sideBar);
    this.#splitWidget.addEventListener(UI9.SplitWidget.Events.SHOW_MODE_CHANGED, (event) => {
      this.#sidebarShown = event.data !== UI9.SplitWidget.ShowMode.ONLY_MAIN;
      this.requestUpdate();
    });
    this.#splitWidget.enableShowModeSaving();
    this.#sidebarShown = this.#splitWidget.showMode() !== UI9.SplitWidget.ShowMode.ONLY_MAIN;
    this.#splitWidget.show(this.element);
    this.flameChart.addEventListener("TimeRangeMouseOver" /* TIME_RANGE_MOUSE_OVER */, (event) => {
      const overlayBounds = Overlays3.Overlays.traceWindowContainingOverlays([event.data]);
      if (!overlayBounds) {
        return;
      }
      this.#minimapComponent.highlightBounds(
        overlayBounds,
        /* withBracket */
        false
      );
    });
    this.flameChart.addEventListener("TimeRangeMouseOut" /* TIME_RANGE_MOUSE_OUT */, () => {
      this.#minimapComponent.clearBoundsHighlight();
    });
    this.#sideBar.element.addEventListener(TimelineInsights.SidebarInsight.InsightDeactivated.eventName, () => {
      this.#setActiveInsight(null);
    });
    this.#sideBar.element.addEventListener(TimelineInsights.SidebarInsight.InsightActivated.eventName, (event) => {
      const { model, insightSetKey } = event;
      this.#setActiveInsight({ model, insightSetKey });
      if (model.insightKey === Trace23.Insights.Types.InsightKeys.THIRD_PARTIES) {
        void window.scheduler.postTask(() => {
          this.#openSummaryTab();
        }, { priority: "background" });
      }
    });
    this.#sideBar.element.addEventListener(TimelineInsights.SidebarInsight.InsightProvideOverlays.eventName, (event) => {
      const { overlays, options } = event;
      void window.scheduler.postTask(() => {
        this.flameChart.setOverlays(overlays, options);
        const overlaysBounds = Overlays3.Overlays.traceWindowContainingOverlays(overlays);
        if (overlaysBounds) {
          this.#minimapComponent.highlightBounds(
            overlaysBounds,
            /* withBracket */
            true
          );
        } else {
          this.#minimapComponent.clearBoundsHighlight();
        }
      }, { priority: "user-visible" });
    });
    this.#sideBar.contentElement.addEventListener(TimelineInsights.EventRef.EventReferenceClick.eventName, (event) => {
      this.select(selectionFromEvent(event.event));
    });
    this.#sideBar.element.addEventListener(TimelineComponents3.Sidebar.RemoveAnnotation.eventName, (event) => {
      const { removedAnnotation } = event;
      ModificationsManager.activeManager()?.removeAnnotation(removedAnnotation);
    });
    this.#sideBar.element.addEventListener(TimelineComponents3.Sidebar.RevealAnnotation.eventName, (event) => {
      this.flameChart.revealAnnotation(event.annotation);
    });
    this.#sideBar.element.addEventListener(TimelineComponents3.Sidebar.HoverAnnotation.eventName, (event) => {
      this.flameChart.hoverAnnotationInSidebar(event.annotation);
    });
    this.#sideBar.element.addEventListener(TimelineComponents3.Sidebar.AnnotationHoverOut.eventName, () => {
      this.flameChart.sidebarAnnotationHoverOut();
    });
    this.#sideBar.element.addEventListener(TimelineInsights.SidebarInsight.InsightSetHovered.eventName, (event) => {
      if (event.bounds) {
        this.#minimapComponent.highlightBounds(
          event.bounds,
          /* withBracket */
          true
        );
      } else {
        this.#minimapComponent.clearBoundsHighlight();
      }
    });
    this.#sideBar.element.addEventListener(TimelineInsights.SidebarInsight.InsightSetZoom.eventName, (event) => {
      TraceBounds9.TraceBounds.BoundsManager.instance().setTimelineVisibleWindow(
        event.bounds,
        { ignoreMiniMapBounds: true, shouldAnimate: true }
      );
    });
    this.onMemoryModeChanged();
    this.#showLandingPage();
    this.updateTimelineControls();
    SDK7.TargetManager.TargetManager.instance().addEventListener(
      SDK7.TargetManager.Events.SUSPEND_STATE_CHANGED,
      this.onSuspendStateChanged,
      this
    );
    this.performUpdate();
  }
  // Accessed in web_tests.
  get panelToolbar() {
    return this.element.querySelector(".timeline-main-toolbar");
  }
  // Accessed in web_tests.
  get panelRightToolbar() {
    return this.element.querySelector(".timeline-right-toolbar");
  }
  // Accessed in web_tests.
  get showSettingsPaneButton() {
    const element = this.element.querySelector(".timeline-settings-toggle");
    return element ? { element } : null;
  }
  // Accessed in web_tests.
  get settingsPane() {
    return this.element.querySelector(".timeline-settings-pane");
  }
  performUpdate() {
    this.#mainToolbarView(
      {
        isNode: this.#isNode,
        canRecord: this.canRecord(),
        isIdle: this.state === "Idle" /* IDLE */,
        isLoading: this.state === "Loading" /* LOADING */,
        isViewingTrace: this.#hasActiveTrace(),
        showSidebarToggleButton: this.#showSidebarToggleButton,
        sidebarShown: this.#sidebarShown,
        onToggleSidebar: this.#toggleSidebar,
        historyButton: this.#historyManager.buttonState(),
        onHistoryClick: () => this.#historyManager.activateButton(),
        isolateSelector: this.#isolateSelectorViewInput(),
        uiControlsEnabled: this.#uiControlsEnabled,
        showScreenshotsSetting: this.showScreenshotsSetting,
        showScreenshotsTitle: SettingUIRegistration2.SettingUIRegistration.resolve(this.showScreenshotsSetting).title,
        showMemorySetting: this.showMemorySetting,
        showMemoryTitle: SettingUIRegistration2.SettingUIRegistration.resolve(this.showMemorySetting).title,
        dimThirdPartiesSetting: this.#dimThirdPartiesSetting,
        dimThirdPartiesTitle: this.#dimThirdPartiesSetting ? SettingUIRegistration2.SettingUIRegistration.resolve(this.#dimThirdPartiesSetting).title : void 0,
        thirdPartyCheckboxDisabled: this.#thirdPartyCheckboxDisabled,
        thirdPartyCheckboxIndeterminate: Boolean(this.#dimThirdPartiesSetting?.get() && this.#thirdPartyCheckboxDisabled),
        annotationsExist: this.#annotationsExist,
        onClearClick: () => this.onClearButton(),
        onLoadClick: () => {
          Host2.userMetrics.actionTaken(Host2.UserMetrics.Action.PerfPanelTraceImported);
          this.selectFileToLoad();
        },
        onSaveToFile: this.#onSaveToFile,
        onHomeClick: () => {
          this.#changeView({ mode: "LANDING_PAGE" });
          this.#historyManager.navigateToLandingPage();
        }
      },
      void 0,
      this.#mainToolbarContainer
    );
    const isNavClassic = this.#navigationSetting.get() === "classic";
    const shortcutsDialogOpen = this.#shortcutsDialogOpen;
    this.#shortcutsDialogOpen = false;
    this.#rightToolbarView(
      {
        isNode: this.#isNode,
        canRecord: this.canRecord(),
        isLoading: this.state === "Loading" /* LOADING */,
        settingsToggle: this.#settingsToggleViewInput(),
        navigationSettingInitialized: this.#navigationSettingInitialized,
        isNavClassic,
        shortcutsDialogTitle: i18nString17(UIStrings17.shortcutsDialogTitle),
        shortcuts: this.#getShortcutsInfo(isNavClassic),
        shortcutsDialogOpen,
        onNavRadioChange: (mode) => {
          this.#shortcutsDialogOpen = false;
          this.#navigationSetting.set(mode);
          this.#updateNavigationSettingSelection();
        }
      },
      void 0,
      this.#rightToolbarContainer
    );
    this.#settingsPaneView(
      {
        isNode: this.#isNode,
        canRecord: this.canRecord(),
        uiControlsEnabled: this.#uiControlsEnabled,
        showSettingsPane: this.#showSettingsPane,
        showScreenshots: this.showScreenshotsSetting.get(),
        captureSelectorStatsSetting: this.captureSelectorStatsSetting,
        captureSelectorStatsTitle: SettingUIRegistration2.SettingUIRegistration.resolve(this.captureSelectorStatsSetting.descriptor()).title,
        captureLayersAndPicturesSetting: this.captureLayersAndPicturesSetting,
        captureLayersAndPicturesTitle: SettingUIRegistration2.SettingUIRegistration.resolve(this.captureLayersAndPicturesSetting.descriptor()).title,
        disableCaptureJSProfileSetting: this.disableCaptureJSProfileSetting,
        disableCaptureJSProfileTitle: SettingUIRegistration2.SettingUIRegistration.resolve(this.disableCaptureJSProfileSetting.descriptor()).title,
        screenshotCaptureModeTitle: SettingUIRegistration2.SettingUIRegistration.resolve(this.screenshotCaptureModeSetting.descriptor()).title,
        selectedScreenshotCaptureMode: this.screenshotCaptureModeSetting.get(),
        thirdPartyTracksSetting: this.#thirdPartyTracksSetting,
        thirdPartyTracksTitle: SettingUIRegistration2.SettingUIRegistration.resolve(this.#thirdPartyTracksSetting.descriptor()).title,
        onScreenshotPresetChange: (value) => this.screenshotCaptureModeSetting.set(value),
        onLoadFromFile: (file) => {
          void this.loadFromFile(file);
        }
      },
      this.#settingsPaneOutput,
      this.#settingsPaneContainer
    );
  }
  #toggleSidebar = () => {
    const shown = this.#splitWidget.toggleSidebar();
    UI9.ARIAUtils.LiveAnnouncer.alert(shown ? i18nString17(UIStrings17.sidebarShown) : i18nString17(UIStrings17.sidebarHidden));
  };
  #isolateSelectorViewInput() {
    const selector = this.#isolateSelector;
    if (!selector) {
      return null;
    }
    return {
      title: selector.title,
      options: selector.options(),
      selectedId: selector.selectedId(),
      onSelect: (id) => selector.select(id)
    };
  }
  zoomEvent(event) {
    this.flameChart.zoomEvent(event);
  }
  /**
   * Activates an insight and ensures the sidebar is open too.
   * Pass `highlightInsight: true` to flash the insight with the background highlight colour.
   */
  #setActiveInsight(insight, opts = { highlightInsight: false }) {
    if (insight && this.#splitWidget.showMode() !== UI9.SplitWidget.ShowMode.BOTH) {
      this.#splitWidget.showBoth();
    }
    this.#sideBar.setActiveInsight(insight, { highlight: opts.highlightInsight });
    this.flameChart.setActiveInsight(insight);
    if (insight) {
      const selectedInsight = new SelectedInsight(insight);
      UI9.Context.Context.instance().setFlavor(SelectedInsight, selectedInsight);
    } else {
      UI9.Context.Context.instance().setFlavor(SelectedInsight, null);
    }
  }
  /**
   * This disables the 3P checkbox in the toolbar.
   * If the checkbox was checked, we flip it to indeterminiate to communicate it doesn't currently apply.
   */
  set3PCheckboxDisabled(disabled) {
    if (this.#thirdPartyCheckboxDisabled === disabled) {
      return;
    }
    this.#thirdPartyCheckboxDisabled = disabled;
    this.requestUpdate();
  }
  static instance(opts = void 0) {
    if (opts) {
      timelinePanelInstance = new _TimelinePanel(
        opts.resourceLoader,
        opts.targetManager,
        opts.isolateManager,
        opts.commentManager,
        opts.traceModel
      );
    }
    if (!timelinePanelInstance) {
      throw new Error("No TimelinePanel instance");
    }
    return timelinePanelInstance;
  }
  static removeInstance() {
    SourceMapsResolver3.SourceMapsResolver.clearResolvedNodeNames();
    Trace23.Helpers.SyntheticEvents.SyntheticEventsManager.reset();
    TraceBounds9.TraceBounds.BoundsManager.removeInstance();
    ModificationsManager.reset();
    ActiveFilters.removeInstance();
    timelinePanelInstance = void 0;
  }
  #getModelConfig() {
    const config = Trace23.Types.Configuration.defaults();
    config.showAllEvents = Common10.Settings.Settings.instance().resolve(SettingUIRegistration2.TimelineSettings.timelineShowAllEventsSettingDescriptor).get();
    config.debugMode = Common10.Settings.Settings.instance().resolve(SettingUIRegistration2.TimelineSettings.timelineDebugModeSettingDescriptor).get();
    config.enableSoftNavigation = Common10.Settings.Settings.instance().resolve(LiveMetrics3.timelineEnableSoftNavigationsSettingDescriptor).get();
    return config;
  }
  #onModelConfigurationChanged() {
    this.#traceEngineModel.updateConfiguration(this.#getModelConfig());
  }
  #instantiateNewModel() {
    const traceEngineModel = Trace23.TraceModel.Model.createWithAllHandlers(this.#getModelConfig());
    traceEngineModel.addEventListener(Trace23.TraceModel.ModelUpdateEvent.eventName, (e) => {
      const updateEvent = e;
      const str = i18nString17(UIStrings17.processed);
      const traceParseMaxProgress = 0.7;
      if (updateEvent.data.type === Trace23.TraceModel.ModelUpdateType.COMPLETE) {
        this.statusDialog?.updateProgressBar(str, 100 * traceParseMaxProgress);
      } else if (updateEvent.data.type === Trace23.TraceModel.ModelUpdateType.PROGRESS_UPDATE) {
        const data = updateEvent.data.data;
        this.statusDialog?.updateProgressBar(str, data.percent * 100 * traceParseMaxProgress);
      }
    });
    this.#traceEngineModel = traceEngineModel;
    return this.#traceEngineModel;
  }
  static extensionDataVisibilitySetting() {
    return Common10.Settings.Settings.instance().resolve(
      SettingUIRegistration2.TimelineSettings.timelineShowExtensionDataSettingDescriptor
    );
  }
  searchableView() {
    return this.#searchableView;
  }
  wasShown() {
    super.wasShown();
    UI9.Context.Context.instance().setFlavor(_TimelinePanel, this);
    this.#navigationSetting.addChangeListener(this.requestUpdate, this);
    this.requestUpdate();
    UI9.UIUserMetrics.UIUserMetrics.instance().panelLoaded("timeline", "DevTools.Launch.Timeline");
  }
  willHide() {
    this.#navigationSetting.removeChangeListener(this.requestUpdate, this);
    super.willHide();
    UI9.Context.Context.instance().setFlavor(_TimelinePanel, null);
    this.#historyManager.cancelIfShowing();
  }
  loadFromEvents(events) {
    if (this.state !== "Idle" /* IDLE */) {
      return;
    }
    this.prepareToLoadTimeline();
    this.loader = TimelineLoader.loadFromEvents(events, this);
  }
  loadFromTraceFile(traceFile) {
    if (this.state !== "Idle" /* IDLE */) {
      return;
    }
    this.prepareToLoadTimeline();
    this.loader = TimelineLoader.loadFromTraceFile(traceFile, this);
  }
  getFlameChart() {
    return this.flameChart;
  }
  /**
   * Determine if two view modes are equivalent. Useful because if
   * {@link TimelinePanel.#changeView} gets called and the new mode is identical to the current,
   * we can bail without doing any UI updates.
   */
  #viewModesEquivalent(m1, m2) {
    if (m1.mode === "LANDING_PAGE" && m2.mode === "LANDING_PAGE") {
      return true;
    }
    if (m1.mode === "STATUS_PANE_OVERLAY" && m2.mode === "STATUS_PANE_OVERLAY") {
      return true;
    }
    if (m1.mode === "VIEWING_TRACE" && m2.mode === "VIEWING_TRACE" && m1.traceIndex === m2.traceIndex) {
      return true;
    }
    return false;
  }
  #uninstallSourceMapsResolver() {
    if (this.#sourceMapsResolver) {
      SourceMapsResolver3.SourceMapsResolver.clearResolvedNodeNames();
      this.#sourceMapsResolver.removeEventListener(
        SourceMapsResolver3.SourceMappingsUpdated.eventName,
        this.#onSourceMapsNodeNamesResolvedBound
      );
      this.#sourceMapsResolver.uninstall();
      this.#sourceMapsResolver = null;
    }
  }
  #removeStatusPane() {
    if (this.statusDialog) {
      this.statusDialog.remove();
    }
    this.statusDialog = null;
  }
  hasActiveTrace() {
    return this.#viewMode.mode === "VIEWING_TRACE";
  }
  #changeView(newMode) {
    if (this.#viewModesEquivalent(this.#viewMode, newMode)) {
      return;
    }
    if (this.#viewMode.mode === "VIEWING_TRACE") {
      this.#uninstallSourceMapsResolver();
      this.#saveModificationsForActiveTrace();
      const manager = ModificationsManager.activeManager();
      if (manager) {
        manager.removeEventListener(AnnotationModifiedEvent.eventName, this.#onAnnotationModifiedEventBound);
      }
    }
    this.#viewMode = newMode;
    this.updateTimelineControls();
    switch (newMode.mode) {
      case "LANDING_PAGE": {
        this.#removeStatusPane();
        this.#showLandingPage();
        this.updateMiniMap();
        this.dispatchEventToListeners("IsViewingTrace" /* IS_VIEWING_TRACE */, false);
        this.#searchableView.hideWidget();
        return;
      }
      case "VIEWING_TRACE": {
        this.#hideLandingPage();
        this.#setModelForActiveTrace();
        this.#removeStatusPane();
        this.#showSidebarIfRequired();
        this.flameChart.dimThirdPartiesIfRequired();
        this.dispatchEventToListeners("IsViewingTrace" /* IS_VIEWING_TRACE */, true);
        return;
      }
      case "STATUS_PANE_OVERLAY": {
        this.#hideLandingPage();
        this.dispatchEventToListeners("IsViewingTrace" /* IS_VIEWING_TRACE */, false);
        this.#hideSidebar();
        this.#searchableView.hideWidget();
        return;
      }
      default:
        Platform11.assertNever(newMode, "Unsupported TimelinePanel viewMode");
    }
  }
  #activeTraceIndex() {
    if (this.#viewMode.mode === "VIEWING_TRACE") {
      return this.#viewMode.traceIndex;
    }
    return null;
  }
  /**
   * Exposed for handling external requests.
   */
  get model() {
    return this.#traceEngineModel;
  }
  /**
   * NOTE: this method only exists to enable some layout tests to be migrated to the new engine.
   * DO NOT use this method within DevTools. It is marked as deprecated so
   * within DevTools you are warned when using the method.
   * @deprecated
   **/
  getParsedTraceForLayoutTests() {
    const traceIndex = this.#activeTraceIndex();
    if (traceIndex === null) {
      throw new Error("No trace index active.");
    }
    const data = this.#traceEngineModel.parsedTrace(traceIndex)?.data;
    if (!data) {
      throw new Error("No trace engine data found.");
    }
    return data;
  }
  /**
   * NOTE: this method only exists to enable some layout tests to be migrated to the new engine.
   * DO NOT use this method within DevTools. It is marked as deprecated so
   * within DevTools you are warned when using the method.
   * @deprecated
   **/
  getTraceEngineRawTraceEventsForLayoutTests() {
    const traceIndex = this.#activeTraceIndex();
    if (traceIndex === null) {
      throw new Error("No trace index active.");
    }
    const data = this.#traceEngineModel.parsedTrace(traceIndex);
    if (!data) {
      throw new Error("No trace engine data found.");
    }
    return data.traceEvents;
  }
  #onEntryHovered(dataProvider, event) {
    const entryIndex = event.data;
    if (entryIndex === -1) {
      this.#minimapComponent.clearBoundsHighlight();
      return;
    }
    const traceEvent = dataProvider.eventByIndex(entryIndex);
    if (!traceEvent) {
      return;
    }
    const bounds = Trace23.Helpers.Timing.traceWindowFromEvent(traceEvent);
    this.#minimapComponent.highlightBounds(
      bounds,
      /* withBracket */
      false
    );
  }
  loadFromCpuProfile(profile, title) {
    if (this.state !== "Idle" /* IDLE */ || profile === null) {
      return;
    }
    this.prepareToLoadTimeline();
    this.loader = TimelineLoader.loadFromCpuProfile(profile, this, title);
  }
  setState(state) {
    this.state = state;
    this.updateTimelineControls();
  }
  #addSidebarIconToToolbar() {
    if (this.#showSidebarToggleButton) {
      return;
    }
    this.#showSidebarToggleButton = true;
    this.requestUpdate();
  }
  #removeSidebarIconFromToolbar() {
    if (!this.#showSidebarToggleButton) {
      return;
    }
    this.#showSidebarToggleButton = false;
    this.requestUpdate();
  }
  canRecord() {
    return !Root2.Runtime.Runtime.isTraceApp();
  }
  #setupNavigationSetting() {
    const hideTheDialogForTests = localStorage.getItem("hide-shortcuts-dialog-for-test");
    const userHadShortcutsDialogOpenedOnce = this.#userHadShortcutsDialogOpenedOnce.get();
    this.#updateNavigationSettingSelection();
    this.#shortcutsDialogOpen = !userHadShortcutsDialogOpenedOnce && hideTheDialogForTests !== "true" && !Host2.InspectorFrontendHost.isUnderTest();
    this.#userHadShortcutsDialogOpenedOnce.set(true);
    this.requestUpdate();
  }
  #updateNavigationSettingSelection() {
    const currentNavSetting = this.#navigationSetting.get();
    if (currentNavSetting === "classic") {
      Host2.userMetrics.navigationSettingAtFirstTimelineLoad(
        Host2.UserMetrics.TimelineNavigationSetting.SWITCHED_TO_CLASSIC
      );
    } else if (currentNavSetting === "modern") {
      Host2.userMetrics.navigationSettingAtFirstTimelineLoad(
        Host2.UserMetrics.TimelineNavigationSetting.SWITCHED_TO_MODERN
      );
    }
  }
  #getShortcutsInfo(isNavClassic) {
    const metaKey = Host2.Platform.isMac() ? "\u2318" : "Ctrl";
    if (isNavClassic) {
      return [
        {
          title: i18nString17(UIStrings17.timelineZoom),
          rows: [
            [{ key: "Scroll \u2195" }],
            [{ key: "W" }, { key: "S" }, { joinText: "or" }, { key: "+" }, { key: "-" }],
            { footnote: "hold shift for fast zoom" }
          ]
        },
        {
          title: i18nString17(UIStrings17.timelineScrollPan),
          rows: [
            [{ key: "Shift" }, { joinText: "+" }, { key: "Scroll \u2195" }],
            [{ key: "Scroll \u2194" }, { joinText: "or" }, { key: "A" }, { key: "D" }],
            [
              { key: "Drag" },
              { joinText: "or" },
              { key: "Shift" },
              { joinText: "+" },
              { key: "\u2191" },
              { key: "\u2193" },
              { key: "\u2190" },
              { key: "\u2192" }
            ]
          ]
        }
      ];
    }
    return [
      {
        title: i18nString17(UIStrings17.timelineZoom),
        rows: [
          [{ key: metaKey }, { joinText: "+" }, { key: "Scroll \u2195" }],
          [{ key: "W" }, { key: "S" }, { joinText: "or" }, { key: "+" }, { key: "-" }],
          { footnote: "" }
        ]
      },
      {
        title: i18nString17(UIStrings17.timelineScrollPan),
        rows: [
          [{ key: "Scroll \u2195" }],
          [
            { key: "Shift" },
            { joinText: "+" },
            { key: "Scroll \u2195" },
            { joinText: "or" },
            { key: "Scroll \u2194" },
            { joinText: "or" },
            { key: "A" },
            { key: "D" }
          ],
          [
            { key: "Drag" },
            { joinText: "or" },
            { key: "Shift" },
            { joinText: "+" },
            { key: "\u2191" },
            { key: "\u2193" },
            { key: "\u2190" },
            { key: "\u2192" }
          ]
        ]
      }
    ];
  }
  createSettingsPane() {
    this.showSettingsPaneSetting = Common10.Settings.Settings.instance().createSetting("timeline-show-settings-toolbar", false);
    this.#hasSettingsToggle = true;
    SDK7.NetworkManager.MultitargetNetworkManager.instance().addEventListener(
      SDK7.NetworkManager.MultitargetNetworkManager.Events.CONDITIONS_CHANGED,
      this.updateShowSettingsToolbarButton,
      this
    );
    SDK7.CPUThrottlingManager.CPUThrottlingManager.instance().addEventListener(
      SDK7.CPUThrottlingManager.Events.RATE_CHANGED,
      this.updateShowSettingsToolbarButton,
      this
    );
    this.disableCaptureJSProfileSetting.addChangeListener(this.updateShowSettingsToolbarButton, this);
    this.captureLayersAndPicturesSetting.addChangeListener(this.updateShowSettingsToolbarButton, this);
    this.captureSelectorStatsSetting.addChangeListener(this.updateShowSettingsToolbarButton, this);
    this.showSettingsPaneSetting.addChangeListener(this.updateSettingsPaneVisibility, this);
    this.#showSettingsPane = this.showSettingsPaneSetting.get();
  }
  #toggleSettingsPane = () => {
    this.#showSettingsPane = !this.#showSettingsPane;
    this.showSettingsPaneSetting.set(this.#showSettingsPane);
    this.requestUpdate();
  };
  #settingsToggleViewInput() {
    if (!this.#hasSettingsToggle) {
      return null;
    }
    const warnings = this.#settingsToggleWarnings;
    return {
      toggled: this.#showSettingsPane,
      checked: warnings.length > 0,
      title: warnings.length ? warnings.join("\n") : i18nString17(UIStrings17.captureSettings),
      onToggle: this.#toggleSettingsPane
    };
  }
  prepareToLoadTimeline() {
    console.assert(this.state === "Idle" /* IDLE */);
    this.setState("Loading" /* LOADING */);
  }
  contextMenu(event) {
    if (this.state === "StartPending" /* START_PENDING */ || this.state === "Recording" /* RECORDING */ || this.state === "StopPending" /* STOP_PENDING */) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    const mouseEvent = event;
    if (this.flameChart.hasMainEntryAt(mouseEvent.offsetX, mouseEvent.offsetY)) {
      return;
    }
    const contextMenu = new UI9.ContextMenu.ContextMenu(event);
    contextMenu.appendItemsAtLocation("timelineMenu");
    void contextMenu.show();
  }
  async saveToFile(config) {
    if (this.state !== "Idle" /* IDLE */) {
      return;
    }
    if (this.#viewMode.mode !== "VIEWING_TRACE") {
      return;
    }
    const parsedTrace = this.#traceEngineModel.parsedTrace(this.#viewMode.traceIndex);
    if (!parsedTrace) {
      return;
    }
    const mappedScriptsWithData = parsedTrace.data.Scripts.scripts;
    const scriptByIdMap = /* @__PURE__ */ new Map();
    for (const mapScript of mappedScriptsWithData) {
      scriptByIdMap.set(`${mapScript.isolate}.${mapScript.scriptId}`, mapScript);
    }
    const traceEvents = parsedTrace.traceEvents.map((event) => {
      if (Trace23.Types.Events.isAnyScriptSourceEvent(event) && event.name !== "StubScriptCatchup") {
        const mappedScript = scriptByIdMap.get(`${event.args.data.isolate}.${event.args.data.scriptId}`);
        if (!config.includeResourceContent || mappedScript?.url && Trace23.Helpers.Trace.isExtensionUrl(mappedScript.url)) {
          return {
            cat: event.cat,
            name: "StubScriptCatchup",
            ts: event.ts,
            dur: event.dur,
            ph: event.ph,
            pid: event.pid,
            tid: event.tid,
            args: {
              data: { isolate: event.args.data.isolate, scriptId: event.args.data.scriptId }
            }
          };
        }
      }
      return event;
    });
    const metadata = parsedTrace.metadata;
    metadata.modifications = config.addModifications ? ModificationsManager.activeManager()?.toJSON() : void 0;
    try {
      await this.innerSaveToFile(traceEvents, metadata, {
        includeResourceContent: config.includeResourceContent,
        includeSourceMaps: config.includeSourceMaps,
        addModifications: config.addModifications,
        shouldCompress: config.shouldCompress
      });
    } catch (e) {
      const error = e instanceof Error ? e : new Error(e);
      console.error(error.stack);
      if (error.name === "AbortError") {
        return;
      }
      this.#showExportTraceErrorDialog(error);
    } finally {
      this.statusDialog?.remove();
      this.statusDialog = null;
    }
  }
  async innerSaveToFile(traceEvents, metadata, config) {
    this.statusDialog = new StatusDialog(
      {
        hideStopButton: true,
        showProgress: true
      },
      async () => {
        this.statusDialog?.remove();
        this.statusDialog = null;
      }
    );
    this.statusDialog.showPane(this.statusPaneContainer, "tinted");
    this.statusDialog.updateStatus(i18nString17(UIStrings17.preparingTraceForDownload));
    this.statusDialog.updateProgressBar(i18nString17(UIStrings17.preparingTraceForDownload), 0);
    this.statusDialog.requestUpdate();
    await this.statusDialog.updateComplete;
    await new Promise((resolve) => requestAnimationFrame(resolve));
    await new Promise((resolve) => requestAnimationFrame(resolve));
    const isoDate = Platform11.DateUtilities.toISO8601Compact(metadata.startTime ? new Date(metadata.startTime) : /* @__PURE__ */ new Date());
    const isCpuProfile = metadata.dataOrigin === Trace23.Types.File.DataOrigin.CPU_PROFILE;
    const { includeResourceContent, includeSourceMaps } = config;
    metadata.enhancedTraceVersion = includeResourceContent ? SDK7.EnhancedTracesParser.EnhancedTracesParser.enhancedTraceVersion : void 0;
    let fileName = isCpuProfile ? `CPU-${isoDate}.cpuprofile` : `Trace-${isoDate}.json`;
    let blobParts = [];
    if (isCpuProfile) {
      const profile = Trace23.Helpers.SamplesIntegrator.SamplesIntegrator.extractCpuProfileFromFakeTrace(traceEvents);
      blobParts = [JSON.stringify(profile)];
    } else {
      const filteredMetadataSourceMaps = includeResourceContent && includeSourceMaps ? this.#filterMetadataSourceMaps(metadata) : void 0;
      const filteredResources = includeResourceContent ? this.#filterMetadataResoures(metadata) : void 0;
      const formattedTraceIter = traceJsonGenerator(traceEvents, {
        ...metadata,
        sourceMaps: filteredMetadataSourceMaps,
        resources: filteredResources
      });
      for (const chunk of formattedTraceIter) {
        blobParts.push(new Blob([chunk]));
      }
    }
    if (!blobParts.length) {
      throw new Error("Trace content empty");
    }
    let blob = new Blob(blobParts, { type: "application/json" });
    blobParts.length = 0;
    if (config.shouldCompress) {
      this.statusDialog.updateStatus(i18nString17(UIStrings17.compressingTraceForDownload));
      this.statusDialog.updateProgressBar(i18nString17(UIStrings17.compressingTraceForDownload), 0);
      fileName = `${fileName}.gz`;
      const inputSize = blob.size;
      const monitoredStream = Common10.Gzip.createMonitoredStream(blob.stream(), (bytesRead) => {
        this.statusDialog?.updateProgressBar(
          i18nString17(UIStrings17.compressingTraceForDownload),
          bytesRead / inputSize * 100
        );
      });
      const gzStream = Common10.Gzip.compressStream(monitoredStream);
      blob = await new Response(gzStream, {
        headers: { "Content-Type": "application/gzip" }
      }).blob();
    }
    const blobType = blob.type;
    let bytesAsB64 = null;
    try {
      this.statusDialog.updateStatus(i18nString17(UIStrings17.encodingTraceForDownload));
      this.statusDialog.updateProgressBar(i18nString17(UIStrings17.encodingTraceForDownload), 100);
      bytesAsB64 = await Common10.Base64.encode(blob);
      blob = new Blob();
    } catch (err) {
      if (err instanceof Error && err.message.startsWith("failed to convert to base64")) {
      } else {
        throw err;
      }
    }
    if (bytesAsB64) {
      const contentData = new TextUtils2.ContentData.ContentData(
        bytesAsB64,
        /* isBase64=*/
        true,
        blobType
      );
      await Workspace2.FileManager.FileManager.instance().save(
        fileName,
        contentData,
        /* forceSaveAs=*/
        true
      );
      Workspace2.FileManager.FileManager.instance().close(fileName);
    } else {
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      a.click();
      URL.revokeObjectURL(url);
    }
    this.statusDialog.remove();
    this.statusDialog = null;
  }
  async handleSaveToFileAction() {
    await this.saveToFile(TimelineComponents3.ExportTraceOptions.getCurrentExportTraceConfig());
  }
  #filterMetadataSourceMaps(metadata) {
    if (!metadata.sourceMaps) {
      return void 0;
    }
    return metadata.sourceMaps.filter((value) => {
      return !Trace23.Helpers.Trace.isExtensionUrl(value.url);
    });
  }
  #filterMetadataResoures(metadata) {
    if (!metadata.resources) {
      return void 0;
    }
    return metadata.resources;
  }
  #showExportTraceErrorDialog(error) {
    if (this.statusDialog) {
      this.statusDialog.remove();
    }
    this.statusDialog = new StatusDialog(
      {
        description: error.message ?? error.toString(),
        buttonText: i18nString17(UIStrings17.close),
        hideStopButton: false,
        showProgress: false,
        showTimer: false
      },
      async () => {
        this.statusDialog?.remove();
        this.statusDialog = null;
      }
    );
    this.statusDialog.showPane(this.statusPaneContainer);
    this.statusDialog.updateStatus(i18nString17(UIStrings17.exportingFailed));
  }
  async showHistoryDropdown() {
    const anchor = this.element.querySelector(".history-dropdown-button");
    if (!anchor) {
      return;
    }
    const recordingData = await this.#historyManager.showHistoryDropDown(anchor);
    if (recordingData) {
      if (recordingData.type === "LANDING_PAGE") {
        this.#changeView({ mode: "LANDING_PAGE" });
      } else {
        this.#changeView({
          mode: "VIEWING_TRACE",
          traceIndex: recordingData.parsedTraceIndex
        });
      }
    }
  }
  async revealCPUThrottling() {
    if (this.#isNode || !this.canRecord()) {
      return;
    }
    this.showSettingsPaneSetting.set(true);
    this.updateSettingsPaneVisibility();
    await this.updateComplete;
    this.#settingsPaneOutput.focusAndHighlightCPUThrottling?.();
  }
  revealParsedTrace(revealable) {
    const index = this.model.indexForTrace(revealable.parsedTrace);
    if (index === -1) {
      return;
    }
    if (this.#activeTraceIndex() === index) {
      return;
    }
    this.#changeView({
      mode: "VIEWING_TRACE",
      traceIndex: index
    });
  }
  navigateHistory(direction) {
    const recordingData = this.#historyManager.navigate(direction);
    if (recordingData?.type === "TRACE_INDEX") {
      this.#changeView({
        mode: "VIEWING_TRACE",
        traceIndex: recordingData.parsedTraceIndex
      });
    }
    return true;
  }
  #saveModificationsForActiveTrace() {
    if (this.#viewMode.mode !== "VIEWING_TRACE") {
      return;
    }
    const newModifications = ModificationsManager.activeManager()?.toJSON();
    if (newModifications) {
      this.#traceEngineModel.overrideModifications(this.#viewMode.traceIndex, newModifications);
    }
  }
  selectFileToLoad() {
    this.#settingsPaneOutput.openFileSelector?.();
  }
  async loadFromFile(file) {
    if (this.state !== "Idle" /* IDLE */) {
      return;
    }
    const content = await Common10.Gzip.fileToString(file);
    if (content.includes("enhancedTraceVersion")) {
      this.#launchRehydratedSession(content);
    } else {
      this.loader = TimelineLoader.loadFromParsedJsonFile(JSON.parse(content), this);
      this.prepareToLoadTimeline();
    }
  }
  #launchRehydratedSession(traceJson) {
    let pathToLaunch = null;
    const url = new URL(window.location.href);
    const pathToEntrypoint = url.pathname.slice(0, url.pathname.lastIndexOf("/"));
    url.pathname = `${pathToEntrypoint}/trace_app.html`;
    url.search = "";
    pathToLaunch = url.toString();
    const hostWindow = window;
    const rehydratingWindow = this.isDocked() ? hostWindow.open(
      pathToLaunch,
      /* target: */
      "_blank",
      "noopener=false,popup=false"
    ) : hostWindow.open(
      pathToLaunch,
      /* target: */
      void 0,
      "noopener=false,popup=true"
    );
    if (!rehydratingWindow) {
      return;
    }
    function onMessageHandler(ev) {
      if (ev.source !== rehydratingWindow || ev.data?.type !== "REHYDRATING_WINDOW_READY") {
        return;
      }
      rehydratingWindow?.postMessage({ type: "REHYDRATING_TRACE_FILE", traceJson }, url.origin);
      hostWindow.removeEventListener("message", onMessageHandler);
    }
    hostWindow.addEventListener("message", onMessageHandler);
  }
  async loadFromURL(url) {
    if (this.state !== "Idle" /* IDLE */) {
      return;
    }
    this.prepareToLoadTimeline();
    this.loader = await TimelineLoader.loadFromURL(url, this);
  }
  isDocked() {
    return UI9.DockController.DockController.instance().dockSide() !== UI9.DockController.DockState.UNDOCKED;
  }
  updateMiniMap() {
    if (this.#viewMode.mode !== "VIEWING_TRACE") {
      this.#minimapComponent.setData(null);
      return;
    }
    const parsedTrace = this.#traceEngineModel.parsedTrace(this.#viewMode.traceIndex);
    const isCpuProfile = parsedTrace?.metadata.dataOrigin === Trace23.Types.File.DataOrigin.CPU_PROFILE;
    if (!parsedTrace) {
      return;
    }
    this.#minimapComponent.setData({
      parsedTrace,
      isCpuProfile,
      settings: {
        showScreenshots: this.showScreenshotsSetting.get(),
        showMemory: this.showMemorySetting.get()
      }
    });
  }
  onMemoryModeChanged() {
    this.flameChart.updateCountersGraphToggle(this.showMemorySetting.get());
    this.updateMiniMap();
    this.doResize();
    this.select(null);
  }
  onDimThirdPartiesChanged() {
    this.requestUpdate();
    if (this.#viewMode.mode !== "VIEWING_TRACE") {
      return;
    }
    this.flameChart.dimThirdPartiesIfRequired();
  }
  #extensionDataVisibilityChanged() {
    this.flameChart.rebuildDataForTrace({ updateType: "REDRAW_EXISTING_TRACE" });
  }
  updateSettingsPaneVisibility() {
    if (this.#isNode || !this.canRecord()) {
      return;
    }
    const showSettingsPane = this.showSettingsPaneSetting.get();
    if (this.#showSettingsPane === showSettingsPane) {
      return;
    }
    this.#showSettingsPane = showSettingsPane;
    this.requestUpdate();
  }
  updateShowSettingsToolbarButton() {
    if (!this.#hasSettingsToggle) {
      return;
    }
    const messages = [];
    if (SDK7.CPUThrottlingManager.CPUThrottlingManager.instance().cpuThrottlingRate() !== 1) {
      messages.push(i18nString17(UIStrings17.CpuThrottlingIsEnabled));
    }
    if (SDK7.NetworkManager.MultitargetNetworkManager.instance().isThrottling()) {
      messages.push(i18nString17(UIStrings17.NetworkThrottlingIsEnabled));
    }
    if (this.captureLayersAndPicturesSetting.get()) {
      messages.push(i18nString17(UIStrings17.SignificantOverheadDueToPaint));
    }
    if (this.captureSelectorStatsSetting.get()) {
      messages.push(i18nString17(UIStrings17.SelectorStatsEnabled));
    }
    if (this.disableCaptureJSProfileSetting.get()) {
      messages.push(i18nString17(UIStrings17.JavascriptSamplingIsDisabled));
    }
    this.#settingsToggleWarnings = messages;
    this.requestUpdate();
  }
  setUIControlsEnabled(enabled) {
    this.#uiControlsEnabled = enabled;
    this.requestUpdate();
  }
  async #evaluateInspectedURL() {
    if (!this.controller) {
      return Platform11.DevToolsPath.EmptyUrlString;
    }
    const inspectedURL = this.controller.primaryPageTarget.inspectedURL();
    const resourceTreeModel = this.controller.primaryPageTarget.model(SDK7.ResourceTreeModel.ResourceTreeModel);
    const navHistory = resourceTreeModel && await resourceTreeModel.navigationHistory();
    if (!resourceTreeModel || !navHistory) {
      return inspectedURL;
    }
    const { currentIndex, entries } = navHistory;
    const navigationEntry = entries[currentIndex];
    return navigationEntry.url;
  }
  async #startCPUProfilingRecording() {
    try {
      this.cpuProfiler = UI9.Context.Context.instance().flavor(SDK7.CPUProfilerModel.CPUProfilerModel);
      if (!this.cpuProfiler) {
        const firstNodeTarget = SDK7.TargetManager.TargetManager.instance().targets().find((target) => target.type() === SDK7.Target.Type.NODE);
        if (!firstNodeTarget) {
          throw new Error("Could not load any Node target.");
        }
        if (firstNodeTarget) {
          this.cpuProfiler = firstNodeTarget.model(SDK7.CPUProfilerModel.CPUProfilerModel);
        }
      }
      this.setUIControlsEnabled(false);
      this.#changeView({ mode: "STATUS_PANE_OVERLAY" });
      if (!this.cpuProfiler) {
        throw new Error("No Node target is found.");
      }
      await SDK7.TargetManager.TargetManager.instance().suspendAllTargets("performance-timeline");
      await this.cpuProfiler.startRecording();
      this.statusDialog?.updateStatus(i18nString17(UIStrings17.tracing));
      this.recordingStarted();
    } catch (e) {
      await this.recordingFailed(e.message);
    }
  }
  async #startTraceRecording() {
    try {
      const rootTarget = SDK7.TargetManager.TargetManager.instance().rootTarget();
      const primaryPageTarget = SDK7.TargetManager.TargetManager.instance().primaryPageTarget();
      if (!primaryPageTarget) {
        throw new Error("Could not load primary page target.");
      }
      if (!rootTarget) {
        throw new Error("Could not load root target.");
      }
      if (UIDevtoolsUtils.isUiDevTools()) {
        this.controller = new UIDevtoolsController(rootTarget, primaryPageTarget, this);
      } else {
        this.controller = new TimelineController(rootTarget, primaryPageTarget, this);
      }
      this.setUIControlsEnabled(false);
      this.#changeView({ mode: "STATUS_PANE_OVERLAY" });
      if (!this.controller) {
        throw new Error("Could not create Timeline controller");
      }
      const urlToTrace = await this.#evaluateInspectedURL();
      const screenshotPreset = SCREENSHOT_CAPTURE_PRESETS.find((p) => p.key === this.screenshotCaptureModeSetting.get()) ?? SCREENSHOT_CAPTURE_PRESETS[0];
      await this.controller.startRecording({
        enableJSSampling: !this.disableCaptureJSProfileSetting.get(),
        capturePictures: this.captureLayersAndPicturesSetting.get(),
        captureFilmStrip: this.showScreenshotsSetting.get(),
        captureSelectorStats: this.captureSelectorStatsSetting.get(),
        navigateToUrl: this.recordingPageReload ? urlToTrace : void 0,
        ...this.showScreenshotsSetting.get() ? { screenshotMaxSize: screenshotPreset.maxSize, screenshotMaxCount: screenshotPreset.maxCount } : {}
      });
      this.recordingStarted();
    } catch (e) {
      await this.recordingFailed(e.message);
    }
  }
  async startRecording() {
    console.assert(!this.statusDialog, "Status pane is already opened.");
    this.setState("StartPending" /* START_PENDING */);
    this.showRecordingStarted();
    if (this.#isNode) {
      await this.#startCPUProfilingRecording();
    } else {
      await this.#startTraceRecording();
    }
    Badges.UserBadges.instance().recordAction(Badges.BadgeAction.PERFORMANCE_RECORDING_STARTED);
  }
  async stopRecording() {
    if (this.statusDialog) {
      this.statusDialog.finish();
      this.statusDialog.updateStatus(i18nString17(UIStrings17.stoppingTimeline));
      this.statusDialog.updateProgressBar(i18nString17(UIStrings17.received), 0);
    }
    this.setState("StopPending" /* STOP_PENDING */);
    if (this.controller) {
      await this.controller.stopRecording();
      this.setUIControlsEnabled(true);
      await this.controller.dispose();
      this.controller = null;
      return;
    }
    if (this.cpuProfiler) {
      const profile = await this.cpuProfiler.stopRecording();
      this.setState("Idle" /* IDLE */);
      this.loadFromCpuProfile(profile);
      this.setUIControlsEnabled(true);
      this.cpuProfiler = null;
      await SDK7.TargetManager.TargetManager.instance().resumeAllTargets();
    }
  }
  async recordingFailed(error, rawEvents) {
    if (this.statusDialog) {
      this.statusDialog.remove();
    }
    this.statusDialog = new StatusDialog(
      {
        description: error,
        buttonText: i18nString17(UIStrings17.close),
        hideStopButton: false
      },
      // When recording failed, we should load null to go back to the landing page.
      async () => {
        this.statusDialog?.remove();
        await this.loadingComplete(
          /* no collectedEvents */
          [],
          /* exclusiveFilter= */
          null,
          /* metadata= */
          null
        );
      }
    );
    this.statusDialog.showPane(this.statusPaneContainer);
    this.statusDialog.updateStatus(i18nString17(UIStrings17.recordingFailed));
    if (rawEvents) {
      this.statusDialog.enableDownloadOfEvents(rawEvents);
    }
    this.setState("RecordingFailed" /* RECORDING_FAILED */);
    this.traceLoadStart = null;
    this.setUIControlsEnabled(true);
    if (this.controller) {
      await this.controller.dispose();
      this.controller = null;
    }
    void SDK7.TargetManager.TargetManager.instance().resumeAllTargets();
  }
  onSuspendStateChanged() {
    this.updateTimelineControls();
  }
  updateTimelineControls() {
    if (this.#viewMode.mode === "VIEWING_TRACE") {
      this.#addSidebarIconToToolbar();
    }
    this.#historyManager.setEnabled(this.state === "Idle" /* IDLE */);
    this.dropTarget.setEnabled(this.state === "Idle" /* IDLE */);
    this.toggleRecordAction.setToggled(this.state === "Recording" /* RECORDING */);
    this.toggleRecordAction.setEnabled(this.state === "Recording" /* RECORDING */ || this.state === "Idle" /* IDLE */);
    if (this.canRecord()) {
      this.recordReloadAction.setEnabled(this.#isNode ? false : this.state === "Idle" /* IDLE */);
    }
    this.requestUpdate();
  }
  async toggleRecording() {
    if (this.state === "Idle" /* IDLE */) {
      this.recordingPageReload = false;
      await this.startRecording();
      Host2.userMetrics.actionTaken(Host2.UserMetrics.Action.TimelineStarted);
    } else if (this.state === "Recording" /* RECORDING */) {
      await this.stopRecording();
    }
  }
  recordReload() {
    if (this.state !== "Idle" /* IDLE */) {
      return;
    }
    this.recordingPageReload = true;
    void this.startRecording();
    Host2.userMetrics.actionTaken(Host2.UserMetrics.Action.TimelinePageReloadStarted);
  }
  onClearButton() {
    this.#historyManager.clear();
    this.#instantiateNewModel();
    ModificationsManager.reset();
    this.#uninstallSourceMapsResolver();
    this.flameChart.setModel(null);
    this.#changeView({ mode: "LANDING_PAGE" });
    UI9.Context.Context.instance().setFlavor(AiAssistanceModel.AIContext.AgentFocus, null);
  }
  #hasActiveTrace() {
    return this.#viewMode.mode === "VIEWING_TRACE";
  }
  #applyActiveFilters(traceIsGeneric, exclusiveFilter = null) {
    if (traceIsGeneric || Common10.Settings.Settings.instance().resolve(SettingUIRegistration2.TimelineSettings.timelineShowAllEventsSettingDescriptor).get()) {
      return;
    }
    const newActiveFilters = exclusiveFilter ? [exclusiveFilter] : [
      TimelineUIUtils.visibleEventsFilter()
    ];
    ActiveFilters.instance().setFilters(newActiveFilters);
  }
  /**
   * Called when we update the active trace that is being shown to the user.
   * This is called from {@link TimelinePanel.#changeView} when we change the UI to show a
   * trace - either one the user has just recorded/imported, or one they have
   * navigated to via the dropdown.
   *
   * If you need code to execute whenever the active trace changes, this is the method to use.
   * If you need code to execute ONLY ON NEW TRACES, then use {@link TimelinePanel.loadingComplete}
   * You should not call this method directly if you want the UI to update; use
   * {@link TimelinePanel.#changeView} to control what is shown to the user.
   */
  #setModelForActiveTrace() {
    if (this.#viewMode.mode !== "VIEWING_TRACE") {
      return;
    }
    const { traceIndex } = this.#viewMode;
    const parsedTrace = this.#traceEngineModel.parsedTrace(traceIndex);
    const syntheticEventsManager = this.#traceEngineModel.syntheticTraceEventsManager(traceIndex);
    if (!parsedTrace || !syntheticEventsManager) {
      console.error(`setModelForActiveTrace was called with an invalid trace index: ${traceIndex}`);
      this.#changeView({ mode: "LANDING_PAGE" });
      return;
    }
    Trace23.Helpers.SyntheticEvents.SyntheticEventsManager.activate(syntheticEventsManager);
    this.#minimapComponent.reset();
    const data = parsedTrace.data;
    TraceBounds9.TraceBounds.BoundsManager.instance().resetWithNewBounds(
      data.Meta.traceBounds
    );
    const currentManager = ModificationsManager.initAndActivateModificationsManager(this.#traceEngineModel, traceIndex);
    if (!currentManager) {
      console.error("ModificationsManager could not be created or activated.");
    }
    this.statusDialog?.updateProgressBar(i18nString17(UIStrings17.processed), 70);
    this.flameChart.setModel({ parsedTrace, eventToRelatedInsightsMap: this.#eventToRelatedInsights });
    this.flameChart.resizeToPreferredHeights();
    void this.flameChart.setSelectionAndReveal(null);
    this.#sideBar.setParsedTrace(parsedTrace);
    this.#searchableView.showWidget();
    const exclusiveFilter = this.#exclusiveFilterPerTrace.get(traceIndex) ?? null;
    this.#applyActiveFilters(parsedTrace.data.Meta.traceIsGeneric, exclusiveFilter);
    this.#annotationsExist = Boolean(currentManager && currentManager.getAnnotations().length > 0);
    this.requestUpdate();
    currentManager?.addEventListener(AnnotationModifiedEvent.eventName, this.#onAnnotationModifiedEventBound);
    const breadcrumbs = currentManager?.getTimelineBreadcrumbs();
    const hasActiveBreadcrumb = breadcrumbs ? breadcrumbs.activeBreadcrumb !== breadcrumbs.initialBreadcrumb : false;
    if (!hasActiveBreadcrumb) {
      const topMostMainThreadAppender = this.flameChart.getMainDataProvider().compatibilityTracksAppenderInstance().threadAppenders().at(0);
      const zoomWindow = calculateAutoZoomWindow(
        parsedTrace.data.Meta.traceBounds,
        topMostMainThreadAppender?.getEntries()
      );
      if (zoomWindow) {
        TraceBounds9.TraceBounds.BoundsManager.instance().setTimelineVisibleWindow(zoomWindow);
      }
    }
    const currModificationManager = ModificationsManager.activeManager();
    if (currModificationManager) {
      const annotations = currModificationManager.getAnnotations();
      const annotationEntryToColorMap = this.buildColorsAnnotationsMap(annotations);
      this.#sideBar.setAnnotations(annotations, annotationEntryToColorMap);
      this.flameChart.bulkAddOverlays(currModificationManager.getOverlays());
    }
    const primaryPageTarget = SDK7.TargetManager.TargetManager.instance().primaryPageTarget();
    const cpuProfiles = Array.from(parsedTrace.data.Samples.profilesInProcess).flatMap(([_processId, threadsInProcess]) => {
      const profiles = Array.from(threadsInProcess.values()).map((profileData) => profileData.parsedProfile);
      return profiles;
    });
    PerfUI11.LineLevelProfile.Performance.instance().initialize(cpuProfiles, primaryPageTarget);
    this.#entityMapper = Trace23.EntityMapper.EntityMapper.getOrCreate(parsedTrace);
    this.#sourceMapsResolver = new SourceMapsResolver3.SourceMapsResolver(
      parsedTrace,
      this.#entityMapper,
      Bindings2.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance(),
      this.#targetManager
    );
    this.#sourceMapsResolver.addEventListener(
      SourceMapsResolver3.SourceMappingsUpdated.eventName,
      this.#onSourceMapsNodeNamesResolvedBound
    );
    void this.#sourceMapsResolver.install();
    this.statusDialog?.updateProgressBar(i18nString17(UIStrings17.processed), 80);
    this.updateMiniMap();
    this.statusDialog?.updateProgressBar(i18nString17(UIStrings17.processed), 90);
    this.updateTimelineControls();
    this.#maybeCreateHiddenTracksBanner(parsedTrace);
    this.#setActiveInsight(null);
    this.#eventToRelatedInsights.clear();
    if (parsedTrace.insights) {
      for (const [insightSetKey, insightSet] of parsedTrace.insights) {
        for (const model of Object.values(insightSet.model)) {
          let relatedEvents = model.relatedEvents;
          if (!relatedEvents) {
            relatedEvents = /* @__PURE__ */ new Map();
          } else if (Array.isArray(relatedEvents)) {
            relatedEvents = new Map(relatedEvents.map((e) => [e, []]));
          }
          for (const [event, messages] of relatedEvents.entries()) {
            const relatedInsights = this.#eventToRelatedInsights.get(event) ?? [];
            this.#eventToRelatedInsights.set(event, relatedInsights);
            relatedInsights.push({
              insightLabel: model.title,
              messages,
              activateInsight: () => {
                this.#setActiveInsight({ model, insightSetKey });
              }
            });
          }
        }
      }
    }
    if (!this.#navigationSettingInitialized && this.#traceEngineModel.size() === 1) {
      this.#navigationSettingInitialized = true;
      this.#setupNavigationSetting();
      if (this.#navigationSetting.get() === "classic") {
        Host2.userMetrics.navigationSettingAtFirstTimelineLoad(
          Host2.UserMetrics.TimelineNavigationSetting.CLASSIC_AT_SESSION_FIRST_TRACE
        );
      } else {
        Host2.userMetrics.navigationSettingAtFirstTimelineLoad(
          Host2.UserMetrics.TimelineNavigationSetting.MODERN_AT_SESSION_FIRST_TRACE
        );
      }
    }
    if (parsedTrace.metadata.dataOrigin !== Trace23.Types.File.DataOrigin.CPU_PROFILE) {
      UI9.Context.Context.instance().setFlavor(
        AiAssistanceModel.AIContext.AgentFocus,
        AiAssistanceModel.AIContext.AgentFocus.fromParsedTrace(parsedTrace)
      );
    }
  }
  #onAnnotationModifiedEvent(e) {
    const event = e;
    const announcementText = ariaAnnouncementForModifiedEvent(event);
    if (announcementText) {
      UI9.ARIAUtils.LiveAnnouncer.alert(announcementText);
    }
    const { overlay, action: action3 } = event;
    if (action3 === "Add") {
      this.flameChart.addOverlay(overlay);
    } else if (action3 === "Remove") {
      this.flameChart.removeOverlay(overlay);
    } else if (action3 === "UpdateTimeRange" && isTimeRangeLabel(overlay)) {
      this.flameChart.updateExistingOverlay(overlay, {
        bounds: overlay.bounds
      });
    } else if (action3 === "UpdateLinkToEntry" && isEntriesLink(overlay)) {
      this.flameChart.updateExistingOverlay(overlay, {
        entryTo: overlay.entryTo
      });
    } else if (action3 === "EnterLabelEditState" && isEntryLabel(overlay)) {
      this.flameChart.enterLabelEditMode(overlay);
    } else if (action3 === "LabelBringForward" && isEntryLabel(overlay)) {
      this.flameChart.bringLabelForward(overlay);
    }
    const currentManager = ModificationsManager.activeManager();
    const annotations = currentManager?.getAnnotations() ?? [];
    const annotationEntryToColorMap = this.buildColorsAnnotationsMap(annotations);
    this.#sideBar.setAnnotations(annotations, annotationEntryToColorMap);
    this.#annotationsExist = Boolean(currentManager && currentManager.getAnnotations().length > 0);
    this.requestUpdate();
  }
  /**
   * After the user imports / records a trace, we auto-show the sidebar if:
   * 1. The user has never seen it before, so we show it once to aid discovery
   * 2. The user had it open, and we hid it (for example, during recording), so now we need to bring it back.
   */
  #showSidebarIfRequired() {
    const disabledByLocalStorage = window.localStorage.getItem("disable-auto-show-rpp-sidebar-for-test") === "true";
    if (Root2.Runtime.Runtime.queryParam("disable-auto-performance-sidebar-reveal") !== null || disabledByLocalStorage) {
      return;
    }
    const needToRestore = this.#restoreSidebarVisibilityOnTraceLoad;
    const userHasSeenSidebar = this.#sideBar.sidebarHasBeenOpened();
    if ((!userHasSeenSidebar || needToRestore) && !this.#splitWidget.sidebarIsShowing()) {
      this.#splitWidget.showBoth();
    }
    this.#restoreSidebarVisibilityOnTraceLoad = false;
  }
  /**
   * Exposed for testing.
   */
  splitWidget() {
    return this.#splitWidget;
  }
  // Build a map mapping annotated entries to the colours that are used to display them in the FlameChart.
  // We need this map to display the entries in the sidebar with the same colours.
  buildColorsAnnotationsMap(annotations) {
    const annotationEntryToColorMap = /* @__PURE__ */ new Map();
    for (const annotation of annotations) {
      if (Trace23.Types.File.isEntryLabelAnnotation(annotation)) {
        annotationEntryToColorMap.set(annotation.entry, this.getEntryColorByEntry(annotation.entry));
      } else if (Trace23.Types.File.isEntriesLinkAnnotation(annotation)) {
        annotationEntryToColorMap.set(annotation.entryFrom, this.getEntryColorByEntry(annotation.entryFrom));
        if (annotation.entryTo) {
          annotationEntryToColorMap.set(annotation.entryTo, this.getEntryColorByEntry(annotation.entryTo));
        }
      }
    }
    return annotationEntryToColorMap;
  }
  /**
   * If the user imports or records a trace and we have any hidden tracks, we
   * show a warning banner at the bottom. This can be dismissed by the user and
   * if that happens we do not want to bring it back again.
   */
  #maybeCreateHiddenTracksBanner(parsedTrace) {
    const hasHiddenTracks = this.flameChart.hasHiddenTracks();
    if (!hasHiddenTracks) {
      return;
    }
    const maybeOverlay = createHiddenTracksOverlay(parsedTrace, {
      onClose: () => {
        this.flameChart.removeOverlaysOfType("BOTTOM_INFO_BAR");
        this.#hiddenTracksInfoBarByParsedTrace.set(parsedTrace, "DISMISSED");
      },
      onShowAllTracks: () => {
        this.flameChart.showAllMainChartTracks();
      },
      onShowTrackConfigurationMode: () => {
        this.flameChart.enterMainChartTrackConfigurationMode();
      }
    });
    if (maybeOverlay) {
      this.flameChart.addOverlay(maybeOverlay);
    }
  }
  getEntryColorByEntry(entry) {
    const mainIndex = this.flameChart.getMainDataProvider().indexForEvent(entry);
    const networkIndex = this.flameChart.getNetworkDataProvider().indexForEvent(entry);
    if (mainIndex !== null) {
      const color = this.flameChart.getMainDataProvider().entryColor(mainIndex);
      if (color === "white") {
        return ThemeSupport13.ThemeSupport.instance().getComputedValue("--app-color-system");
      }
      return color;
    }
    if (networkIndex !== null) {
      const color = this.flameChart.getNetworkDataProvider().entryColor(networkIndex);
      return color;
    }
    console.warn("Could not get entry color for ", entry);
    return ThemeSupport13.ThemeSupport.instance().getComputedValue("--app-color-system");
  }
  recordingStarted() {
    this.#changeView({ mode: "STATUS_PANE_OVERLAY" });
    this.setState("Recording" /* RECORDING */);
    if (this.statusDialog) {
      this.statusDialog.enableAndFocusButton();
      this.statusDialog.updateProgressBar(i18nString17(UIStrings17.bufferUsage), 0);
      this.statusDialog.startTimer();
    }
  }
  recordingProgress(usage) {
    if (this.statusDialog) {
      this.statusDialog.updateProgressBar(i18nString17(UIStrings17.bufferUsage), usage * 100);
    }
  }
  recordingStatus(status) {
    if (this.statusDialog) {
      this.statusDialog.updateStatus(status);
    }
  }
  /**
   * Hide the sidebar, but persist the user's state, because when they import a
   * trace we want to revert the sidebar back to what it was.
   */
  #hideSidebar() {
    if (this.#splitWidget.sidebarIsShowing()) {
      this.#restoreSidebarVisibilityOnTraceLoad = true;
      this.#splitWidget.hideSidebar();
    }
  }
  #showLandingPage() {
    this.updateSettingsPaneVisibility();
    this.#removeSidebarIconFromToolbar();
    this.#hideSidebar();
    if (this.landingPage) {
      this.landingPage.show(this.statusPaneContainer);
      return;
    }
    this.landingPage = new TimelineComponents3.LiveMetricsView.LiveMetricsView();
    this.landingPage.element.classList.add("timeline-landing-page", "fill");
    this.landingPage.contentElement.classList.add("fill");
    this.landingPage.show(this.statusPaneContainer);
  }
  #hideLandingPage() {
    this.landingPage.detach();
    this.#showSettingsPane = false;
    this.requestUpdate();
  }
  async loadingStarted() {
    this.#changeView({ mode: "STATUS_PANE_OVERLAY" });
    if (this.state === "Recording" /* RECORDING */) {
      this.setState("StopPending" /* STOP_PENDING */);
    }
    if (this.statusDialog) {
      this.statusDialog.remove();
    }
    this.statusDialog = new StatusDialog(
      {
        showProgress: true,
        hideStopButton: true
      },
      () => this.cancelLoading()
    );
    this.statusDialog.showPane(this.statusPaneContainer);
    this.statusDialog.updateStatus(i18nString17(UIStrings17.loadingTrace));
    if (!this.loader) {
      this.statusDialog.finish();
    }
    this.traceLoadStart = Trace23.Types.Timing.Milli(performance.now());
    await this.loadingProgress(0);
  }
  async loadingProgress(progress) {
    if (typeof progress === "number" && this.statusDialog) {
      this.statusDialog.updateProgressBar(i18nString17(UIStrings17.received), progress * 100);
    }
  }
  async processingStarted() {
    this.statusDialog?.updateStatus(i18nString17(UIStrings17.processingTrace));
  }
  #onSourceMapsNodeNamesResolved() {
    this.flameChart.getMainDataProvider().timelineData(true);
    this.flameChart.refreshMainFlameChart();
  }
  /**
   * This is called with we are done loading a trace from a file, or after we
   * have recorded a fresh trace.
   *
   * IMPORTANT: All the code in here should be code that is only required when we have
   * recorded or imported from disk a brand new trace. If you need the code to
   * run when the user switches to an existing trace, please @see
   * #setModelForActiveTrace and put your code in there.
   **/
  async loadingComplete(collectedEvents, exclusiveFilter = null, metadata) {
    this.#traceEngineModel.resetProcessor();
    delete this.loader;
    const recordingIsFresh = this.state === "StopPending" /* STOP_PENDING */;
    this.setState("Idle" /* IDLE */);
    if (collectedEvents.length === 0) {
      if (this.#traceEngineModel.size()) {
        this.#changeView({
          mode: "VIEWING_TRACE",
          traceIndex: this.#traceEngineModel.lastTraceIndex()
        });
      } else {
        this.#changeView({ mode: "LANDING_PAGE" });
      }
      return;
    }
    try {
      await this.#executeNewTrace(collectedEvents, recordingIsFresh, metadata);
      const traceIndex = this.#traceEngineModel.lastTraceIndex();
      if (exclusiveFilter) {
        this.#exclusiveFilterPerTrace.set(traceIndex, exclusiveFilter);
      }
      this.#changeView({
        mode: "VIEWING_TRACE",
        traceIndex
      });
      const parsedTrace = this.#traceEngineModel.parsedTrace(traceIndex);
      if (!parsedTrace) {
        throw new Error(`Could not get trace data at index ${traceIndex}`);
      }
      if (recordingIsFresh) {
        Tracing3.FreshRecording.Tracker.instance().registerFreshRecording(parsedTrace);
      }
      this.#historyManager.addRecording({
        data: {
          parsedTraceIndex: traceIndex,
          type: "TRACE_INDEX"
        },
        filmStripForPreview: Trace23.Extras.FilmStrip.fromHandlerData(parsedTrace.data),
        parsedTrace
      });
      this.dispatchEventToListeners("RecordingCompleted" /* RECORDING_COMPLETED */, {
        traceIndex
      });
    } catch (error) {
      void this.recordingFailed(error.message, collectedEvents);
      console.error(error);
      this.dispatchEventToListeners("RecordingCompleted" /* RECORDING_COMPLETED */, { errorText: error.message });
    } finally {
      this.recordTraceLoadMetric();
    }
  }
  recordTraceLoadMetric() {
    if (!this.traceLoadStart) {
      return;
    }
    const start = this.traceLoadStart;
    requestAnimationFrame(() => {
      setTimeout(() => {
        const end = Trace23.Types.Timing.Milli(performance.now());
        const measure = performance.measure("TraceLoad", { start, end });
        const duration = Trace23.Types.Timing.Milli(measure.duration);
        this.element.dispatchEvent(new TraceLoadEvent(duration));
        UI9.UIUserMetrics.UIUserMetrics.instance().performanceTraceLoad(measure);
      }, 0);
    });
  }
  #getDebuggerModelForFrameId() {
    const debuggerModelForFrameId = /* @__PURE__ */ new Map();
    for (const target of this.#targetManager.targets()) {
      const debuggerModel = target.model(SDK7.DebuggerModel.DebuggerModel);
      if (!debuggerModel) {
        continue;
      }
      const resourceModel = target.model(SDK7.ResourceTreeModel.ResourceTreeModel);
      const activeFrameIds = (resourceModel?.frames() ?? []).map((frame) => frame.id);
      for (const frameId of activeFrameIds) {
        debuggerModelForFrameId.set(frameId, debuggerModel);
      }
    }
    return debuggerModelForFrameId;
  }
  /**
   * Store source maps on trace metadata (but just the non-data url ones).
   *
   * Many raw source maps are already in memory, but there are some cases where they may
   * not be and have to be fetched here (e.g., if the trace processor via
   * `#createSourceMapResolver` never fetched it due to `ScriptsHandler` skipping the
   * script when it could not find an associated frame). Source maps whose fetch was
   * already started during `#createSourceMapResolver` or earlier in this retention
   * pass (tracked in `sourceMapPromisesByUrl`) reuse the existing promise.
   */
  async #retainSourceMapsForEnhancedTrace(parsedTrace, metadata, sourceMapPromisesByUrl) {
    const debuggerModelForFrameId = this.#getDebuggerModelForFrameId();
    const handleScript = async (script) => {
      if (script.sourceMapUrlElided) {
        if (metadata.sourceMaps?.find((m) => m.url === script.url)) {
          return;
        }
        const rawSourceMap2 = script.sourceMap?.json();
        if (rawSourceMap2 && script.url) {
          metadata.sourceMaps?.push({ url: script.url, sourceMap: rawSourceMap2 });
        }
        return;
      }
      if (!script.sourceMapUrl || script.sourceMapUrl.startsWith("data:")) {
        return;
      }
      if (!script.url) {
        return;
      }
      const sourceMapUrl = Common10.ParsedURL.ParsedURL.completeURL(script.url, script.sourceMapUrl);
      if (!sourceMapUrl) {
        return;
      }
      if (metadata.sourceMaps?.find((m) => m.sourceMapUrl === sourceMapUrl)) {
        return;
      }
      let rawSourceMap = script.sourceMap?.json();
      if (!rawSourceMap) {
        let payloadPromise = sourceMapPromisesByUrl.get(sourceMapUrl);
        if (!payloadPromise) {
          const target = debuggerModelForFrameId.get(script.frame)?.target() ?? this.#targetManager.primaryPageTarget();
          const initiator = {
            target,
            frameId: script.frame,
            initiatorUrl: script.url
          };
          payloadPromise = SDK7.SourceMapManager.tryLoadSourceMap(this.#resourceLoader, sourceMapUrl, initiator);
          sourceMapPromisesByUrl.set(sourceMapUrl, payloadPromise);
        }
        rawSourceMap = await payloadPromise ?? void 0;
      }
      if (rawSourceMap && !metadata.sourceMaps?.find((m) => m.sourceMapUrl === sourceMapUrl)) {
        metadata.sourceMaps?.push({ url: script.url, sourceMapUrl, sourceMap: rawSourceMap });
      }
    };
    metadata.sourceMaps = [];
    await this.#handleSourceMapPromise(parsedTrace, handleScript);
  }
  async #handleSourceMapPromise(parsedTrace, handleScript) {
    const promises = [];
    for (const script of parsedTrace?.data.Scripts.scripts.values() ?? []) {
      promises.push(handleScript(script));
    }
    const timeout = new Promise((resolve) => setTimeout(resolve, SOURCE_MAP_LOAD_TIMEOUT_MS));
    await Promise.race([Promise.allSettled(promises), timeout]);
  }
  #createSourceMapResolver(isFreshRecording, metadata, sourceMapPromisesByUrl) {
    const debuggerModelForFrameId = this.#getDebuggerModelForFrameId();
    const resourceLoader = this.#resourceLoader;
    const targetManager = this.#targetManager;
    async function getExistingSourceMap(frame, scriptId, scriptUrl) {
      const debuggerModel = debuggerModelForFrameId.get(frame);
      if (!debuggerModel) {
        return;
      }
      const script = debuggerModel.scriptForId(scriptId);
      if (!script || scriptUrl && scriptUrl !== script.sourceURL) {
        return;
      }
      return await debuggerModel.sourceMapManager().sourceMapForClientPromise(script);
    }
    async function resolveSourceMap(params) {
      const { scriptId, scriptUrl, sourceUrl, sourceMapUrl, frame, cachedRawSourceMap } = params;
      if (cachedRawSourceMap) {
        return new SDK7.SourceMap.SourceMap(
          sourceUrl,
          sourceMapUrl ?? "",
          cachedRawSourceMap,
          Common10.Console.Console.instance()
        );
      }
      if (isFreshRecording) {
        const map = await getExistingSourceMap(frame, scriptId, scriptUrl);
        if (map) {
          return map;
        }
      }
      if (!sourceMapUrl) {
        return null;
      }
      const isDataUrl = sourceMapUrl.startsWith("data:");
      if (!isFreshRecording && metadata?.sourceMaps && !isDataUrl) {
        const cachedSourceMap = metadata.sourceMaps.find((m) => m.sourceMapUrl === sourceMapUrl);
        if (cachedSourceMap) {
          return new SDK7.SourceMap.SourceMap(
            sourceUrl,
            sourceMapUrl,
            cachedSourceMap.sourceMap,
            Common10.Console.Console.instance()
          );
        }
      }
      if (!isFreshRecording && !isDataUrl) {
        return null;
      }
      if (!sourceUrl) {
        return null;
      }
      let payloadPromise = sourceMapPromisesByUrl.get(sourceMapUrl);
      if (!payloadPromise) {
        const target = debuggerModelForFrameId.get(frame)?.target() ?? targetManager.primaryPageTarget();
        const initiator = {
          target,
          frameId: frame,
          // Use scriptUrl (the script's actual network/document URL) rather than sourceUrl
          // (which can be overridden by an untrusted //# sourceURL= comment).
          initiatorUrl: scriptUrl
        };
        payloadPromise = SDK7.SourceMapManager.tryLoadSourceMap(resourceLoader, sourceMapUrl, initiator);
        sourceMapPromisesByUrl.set(sourceMapUrl, payloadPromise);
      }
      const payload = await payloadPromise;
      return payload ? new SDK7.SourceMap.SourceMap(sourceUrl, sourceMapUrl, payload, Common10.Console.Console.instance()) : null;
    }
    const timeout = new Promise((resolve) => setTimeout(() => resolve(null), SOURCE_MAP_LOAD_TIMEOUT_MS));
    return function resolveSourceMapWithTimeout(params) {
      return Promise.race([resolveSourceMap(params), timeout]);
    };
  }
  async #retainResourceContentsForEnhancedTrace(parsedTrace, metadata) {
    const resourceTypesToRetain = /* @__PURE__ */ new Set([Network.ResourceType.Document, Network.ResourceType.Stylesheet]);
    for (const request of parsedTrace.data.NetworkRequests.byId.values()) {
      if (!resourceTypesToRetain.has(request.args.data.resourceType)) {
        continue;
      }
      const url = request.args.data.url;
      const resource = SDK7.ResourceTreeModel.ResourceTreeModel.resourceForURL(SDK7.TargetManager.TargetManager.instance(), url);
      if (!resource) {
        continue;
      }
      const content = await resource.requestContentData();
      if ("error" in content) {
        continue;
      }
      if (!content.isTextContent) {
        continue;
      }
      if (!metadata.resources) {
        metadata.resources = [];
      }
      metadata.resources.push({
        url,
        frame: resource.frameId ?? "",
        content: content.text,
        mimeType: content.mimeType
      });
    }
  }
  async #executeNewTrace(collectedEvents, isFreshRecording, metadata) {
    const sourceMapPromisesByUrl = /* @__PURE__ */ new Map();
    const config = {
      metadata: metadata ?? void 0,
      isFreshRecording,
      resolveSourceMap: this.#createSourceMapResolver(isFreshRecording, metadata, sourceMapPromisesByUrl),
      isCPUProfile: metadata?.dataOrigin === Trace23.Types.File.DataOrigin.CPU_PROFILE
    };
    if (window.location.href.includes("devtools/bundled") || window.location.search.includes("debugFrontend")) {
      const times = {};
      config.logger = {
        start(id) {
          times[id] = performance.now();
        },
        end(id) {
          performance.measure(id, { start: times[id] });
        }
      };
    }
    this.#traceEngineModel.updateConfiguration(this.#getModelConfig());
    await this.#traceEngineModel.parse(collectedEvents, config);
    if (isFreshRecording && metadata) {
      const traceIndex = this.#traceEngineModel.lastTraceIndex();
      const parsedTrace = this.#traceEngineModel.parsedTrace(traceIndex);
      if (parsedTrace) {
        await this.#retainSourceMapsForEnhancedTrace(parsedTrace, metadata, sourceMapPromisesByUrl);
        await this.#retainResourceContentsForEnhancedTrace(parsedTrace, metadata);
      }
    }
  }
  loadingCompleteForTest() {
  }
  showRecordingStarted() {
    this.#changeView({ mode: "STATUS_PANE_OVERLAY" });
    if (this.statusDialog) {
      this.statusDialog.remove();
    }
    this.statusDialog = new StatusDialog(
      {
        showTimer: true,
        showProgress: true,
        hideStopButton: false
      },
      () => this.stopRecording()
    );
    this.statusDialog.showPane(this.statusPaneContainer);
    this.statusDialog.updateStatus(i18nString17(UIStrings17.initializingTracing));
    this.statusDialog.updateProgressBar(i18nString17(UIStrings17.bufferUsage), 0);
  }
  cancelLoading() {
    if (this.loader) {
      void this.loader.cancel();
    }
  }
  frameForSelection(selection) {
    if (this.#viewMode.mode !== "VIEWING_TRACE") {
      return null;
    }
    if (selectionIsRange(selection)) {
      return null;
    }
    if (Trace23.Types.Events.isSyntheticNetworkRequest(selection.event)) {
      return null;
    }
    const parsedTrace = this.#traceEngineModel.parsedTrace(this.#viewMode.traceIndex);
    if (!parsedTrace) {
      return null;
    }
    const endTime = rangeForSelection(selection).max;
    const lastFrameInSelection = Trace23.Handlers.ModelHandlers.Frames.framesWithinWindow(
      parsedTrace.data.Frames.frames,
      endTime,
      endTime
    ).at(0);
    return lastFrameInSelection || null;
  }
  jumpToFrame(offset) {
    if (this.#viewMode.mode !== "VIEWING_TRACE") {
      return;
    }
    const currentFrame = this.selection && this.frameForSelection(this.selection);
    if (!currentFrame) {
      return;
    }
    const parsedTrace = this.#traceEngineModel.parsedTrace(this.#viewMode.traceIndex);
    if (!parsedTrace) {
      return;
    }
    let index = parsedTrace.data.Frames.frames.indexOf(currentFrame);
    console.assert(index >= 0, "Can't find current frame in the frame list");
    index = Platform11.NumberUtilities.clamp(index + offset, 0, parsedTrace.data.Frames.frames.length - 1);
    const frame = parsedTrace.data.Frames.frames[index];
    this.#revealTimeRange(
      Trace23.Helpers.Timing.microToMilli(frame.startTime),
      Trace23.Helpers.Timing.microToMilli(frame.endTime)
    );
    this.select(selectionFromEvent(frame));
    return true;
  }
  #announceSelectionToAria(oldSelection, newSelection) {
    if (oldSelection !== null && newSelection === null) {
      UI9.ARIAUtils.LiveAnnouncer.alert(i18nString17(UIStrings17.selectionCleared));
    }
    if (newSelection === null) {
      return;
    }
    if (oldSelection && selectionsEqual(oldSelection, newSelection)) {
      return;
    }
    if (selectionIsRange(newSelection)) {
      return;
    }
    if (Trace23.Types.Events.isLegacyTimelineFrame(newSelection.event)) {
      UI9.ARIAUtils.LiveAnnouncer.alert(i18nString17(UIStrings17.frameSelected));
      return;
    }
    const name = Trace23.Name.forEntry(newSelection.event);
    UI9.ARIAUtils.LiveAnnouncer.alert(i18nString17(UIStrings17.eventSelected, { PH1: name }));
  }
  select(selection) {
    this.#announceSelectionToAria(this.selection, selection);
    this.selection = selection;
    void this.flameChart.setSelectionAndReveal(selection);
  }
  selectEntryAtTime(events, time) {
    if (!events) {
      return;
    }
    if (events.length === 0) {
      this.select(null);
      return;
    }
    for (let index = Platform11.ArrayUtilities.upperBound(events, time, (time2, event) => time2 - event.ts) - 1; index >= 0; --index) {
      const event = events[index];
      const { endTime } = Trace23.Helpers.Timing.eventTimingsMilliSeconds(event);
      if (Trace23.Helpers.Trace.isTopLevelEvent(event) && endTime < time) {
        break;
      }
      if (ActiveFilters.instance().isVisible(event) && endTime >= time) {
        this.select(selectionFromEvent(event));
        return;
      }
    }
    this.select(null);
  }
  highlightEvent(event) {
    this.flameChart.highlightEvent(event);
  }
  #revealTimeRange(startTime, endTime) {
    const traceBoundsState = TraceBounds9.TraceBounds.BoundsManager.instance().state();
    if (!traceBoundsState) {
      return;
    }
    const traceWindow = traceBoundsState.milli.timelineTraceWindow;
    let offset = 0;
    if (traceWindow.max < endTime) {
      offset = endTime - traceWindow.max;
    } else if (traceWindow.min > startTime) {
      offset = startTime - traceWindow.min;
    }
    TraceBounds9.TraceBounds.BoundsManager.instance().setTimelineVisibleWindow(
      Trace23.Helpers.Timing.traceWindowFromMilliSeconds(
        Trace23.Types.Timing.Milli(traceWindow.min + offset),
        Trace23.Types.Timing.Milli(traceWindow.max + offset)
      ),
      {
        shouldAnimate: true
      }
    );
  }
  handleDrop(dataTransfer) {
    const items = dataTransfer.items;
    if (!items.length) {
      return;
    }
    const item6 = items[0];
    Host2.userMetrics.actionTaken(Host2.UserMetrics.Action.PerfPanelTraceImported);
    if (item6.kind === "string") {
      const url = dataTransfer.getData("text/uri-list");
      if (new Common10.ParsedURL.ParsedURL(url).isValid) {
        void this.loadFromURL(url);
      }
    } else if (item6.kind === "file") {
      const file = items[0].getAsFile();
      if (!file) {
        return;
      }
      void this.loadFromFile(file);
    }
  }
  #openSummaryTab() {
    void this.flameChart.setSelectionAndReveal(null);
    this.flameChart.selectDetailsViewTab("details" /* Details */, null);
  }
  /**
   * Used to reveal an insight - and is called from the AI Assistance panel when the user clicks on the Insight context button that is shown.
   * Revealing an insight should:
   * 1. Ensure the sidebar is open
   * 2. Ensure the insight is expanded
   *    (both of these should be true in the AI Assistance case)
   * 3. Flash the Insight with the highlight colour we use in other panels.
   */
  revealInsight(insightModel) {
    const insightSetKey = Trace23.Helpers.Trace.navigationIDForEvent(insightModel.navigation) ?? Trace23.Types.Events.NO_NAVIGATION;
    this.#setActiveInsight({ model: insightModel, insightSetKey }, { highlightInsight: true });
  }
  revealCoreVitals(revealable) {
    if (this.#splitWidget.showMode() !== UI9.SplitWidget.ShowMode.BOTH) {
      this.#splitWidget.showBoth();
    }
    this.#sideBar.openInsightsTab();
    if (revealable.insightSetKey) {
      this.#sideBar.setActiveInsightSet(revealable.insightSetKey);
      this.#setActiveInsight(null);
    }
  }
  static async executeRecordAndReload(options) {
    if (options?.signal?.aborted) {
      throw new Error("Recording was aborted");
    }
    await UI9.ViewManager.ViewManager.instance().showView("timeline");
    await SDK7.TargetManager.TargetManager.instance().primaryPageTarget()?.pageAgent().invoke_bringToFront();
    if (options?.signal?.aborted) {
      throw new Error("Recording was aborted");
    }
    const panelInstance = _TimelinePanel.instance();
    const result = await new Promise((resolve, reject) => {
      function cleanup() {
        panelInstance.removeEventListener("RecordingCompleted" /* RECORDING_COMPLETED */, listener);
        options?.signal?.removeEventListener("abort", onAbort);
      }
      function listener(e) {
        cleanup();
        resolve(e.data);
      }
      function onAbort() {
        cleanup();
        if (panelInstance.state === "Recording" /* RECORDING */) {
          void panelInstance.stopRecording();
        }
        reject(new Error("Recording was aborted"));
      }
      panelInstance.addEventListener("RecordingCompleted" /* RECORDING_COMPLETED */, listener);
      options?.signal?.addEventListener("abort", onAbort, { once: true });
      panelInstance.recordReload();
    });
    if ("errorText" in result) {
      throw new Error(result.errorText);
    }
    const trace = panelInstance.model.parsedTrace(result.traceIndex);
    if (!trace) {
      throw new Error("Failed to parse trace");
    }
    return trace;
  }
};
var State = /* @__PURE__ */ ((State2) => {
  State2["IDLE"] = "Idle";
  State2["START_PENDING"] = "StartPending";
  State2["RECORDING"] = "Recording";
  State2["STOP_PENDING"] = "StopPending";
  State2["LOADING"] = "Loading";
  State2["RECORDING_FAILED"] = "RecordingFailed";
  return State2;
})(State || {});
var rowHeight = 18;
var headerHeight = 20;
var TraceRevealer = class {
  async reveal(trace) {
    await UI9.ViewManager.ViewManager.instance().showView("timeline");
    TimelinePanel.instance().loadFromTraceFile(trace);
  }
};
var ParsedTraceRevealer = class {
  async reveal(traceRevealer) {
    await UI9.ViewManager.ViewManager.instance().showView("timeline");
    TimelinePanel.instance().revealParsedTrace(traceRevealer);
  }
};
var ParsedTraceRevealable = class {
  constructor(parsedTrace) {
    this.parsedTrace = parsedTrace;
  }
  parsedTrace;
};
var EventRevealer = class {
  async reveal(rEvent) {
    await UI9.ViewManager.ViewManager.instance().showView("timeline");
    TimelinePanel.instance().select(selectionFromEvent(rEvent.event));
  }
};
var InsightRevealer = class {
  async reveal(revealable) {
    await UI9.ViewManager.ViewManager.instance().showView("timeline");
    TimelinePanel.instance().revealInsight(revealable.insight);
  }
};
var CoreVitalsRevealer = class {
  async reveal(revealable) {
    await UI9.ViewManager.ViewManager.instance().showView("timeline");
    TimelinePanel.instance().revealCoreVitals(revealable);
  }
};
var TimeRangeRevealer = class {
  async reveal(revealable) {
    await UI9.ViewManager.ViewManager.instance().showView("timeline");
    const panel = TimelinePanel.instance();
    TraceBounds9.TraceBounds.BoundsManager.instance().setTimelineVisibleWindow(
      revealable.bounds,
      { ignoreMiniMapBounds: true, shouldAnimate: true }
    );
    panel.select(null);
    panel.getFlameChart().selectDetailsViewTab("details" /* Details */, null);
  }
};
var BottomUpProfileRevealer = class {
  async reveal(revealable) {
    await UI9.ViewManager.ViewManager.instance().showView("timeline");
    const panel = TimelinePanel.instance();
    TraceBounds9.TraceBounds.BoundsManager.instance().setTimelineVisibleWindow(
      revealable.bounds,
      { ignoreMiniMapBounds: true, shouldAnimate: true }
    );
    panel.select(null);
    panel.getFlameChart().selectDetailsViewTab("bottom-up" /* BottomUp */, revealable.node ?? null);
  }
};
var ProfileFinishedRevealer = class _ProfileFinishedRevealer {
  static #consoleProfilePromiseChain = Promise.resolve();
  async reveal(data) {
    const taskPromise = _ProfileFinishedRevealer.#consoleProfilePromiseChain.then(async () => {
      const title = data.title || "Untitled";
      const confirmed = await UI9.UIUtils.ConfirmDialog.show(
        i18nString17(UIStrings17.loadCpuProfileConfirmation, { PH1: title }),
        i18nString17(UIStrings17.loadCpuProfileHeader),
        void 0,
        { jslogContext: "load-cpu-profile-confirmation" }
      );
      if (confirmed) {
        await UI9.ViewManager.ViewManager.instance().showView("timeline");
        TimelinePanel.instance().loadFromCpuProfile(data.cpuProfile, title);
      }
    });
    _ProfileFinishedRevealer.#consoleProfilePromiseChain = taskPromise.catch(() => {
    });
    return await taskPromise;
  }
};
var CPUThrottlingRevealer = class {
  async reveal() {
    await UI9.ViewManager.ViewManager.instance().showView("timeline");
    await TimelinePanel.instance().revealCPUThrottling();
  }
};
var ActionDelegate = class {
  handleAction(context, actionId) {
    const panel = context.flavor(TimelinePanel);
    if (panel === null) {
      return false;
    }
    switch (actionId) {
      case "timeline.toggle-recording":
        void panel.toggleRecording();
        return true;
      case "timeline.record-reload":
        panel.recordReload();
        return true;
      case "timeline.save-to-file":
        void panel.handleSaveToFileAction();
        return true;
      case "timeline.load-from-file":
        panel.selectFileToLoad();
        return true;
      case "timeline.jump-to-previous-frame":
        panel.jumpToFrame(-1);
        return true;
      case "timeline.jump-to-next-frame":
        panel.jumpToFrame(1);
        return true;
      case "timeline.show-history":
        void panel.showHistoryDropdown();
        return true;
      case "timeline.previous-recording":
        panel.navigateHistory(1);
        return true;
      case "timeline.next-recording":
        panel.navigateHistory(-1);
        return true;
    }
    return false;
  }
};
var SelectedInsight = class {
  constructor(insight) {
    this.insight = insight;
  }
  insight;
};
var Events5 = /* @__PURE__ */ ((Events6) => {
  Events6["IS_VIEWING_TRACE"] = "IsViewingTrace";
  Events6["RECORDING_COMPLETED"] = "RecordingCompleted";
  return Events6;
})(Events5 || {});
function calculateAutoZoomWindow(traceBounds, topMostMainThreadAppenderEntries) {
  if (!topMostMainThreadAppenderEntries || topMostMainThreadAppenderEntries.length === 0) {
    return null;
  }
  return Trace23.Extras.MainThreadActivity.calculateWindow(traceBounds, topMostMainThreadAppenderEntries);
}

// ../../front_end/panels/timeline/TimelineUIUtils.ts
import * as Utils3 from "./utils/utils.js";
var UIStrings18 = {
  /**
   * @description Label for the timestamp field in the details view of the Performance panel.
   */
  timestamp: "Timestamp",
  /**
   * @description Label for an interaction event ID in the details view of the Performance panel.
   */
  interactionID: "ID",
  /**
   * @description Label for an interaction event input delay in the details view of the Performance panel.
   */
  inputDelay: "Input delay",
  /**
   * @description Label for an interaction event processing duration in the details view of the Performance panel.
   */
  processingDuration: "Processing duration",
  /**
   * @description Label for an interaction event presentation delay in the details view of the Performance panel.
   */
  presentationDelay: "Presentation delay",
  /**
   * @description Label for a script compilation event in the Performance panel.
   */
  compile: "Compile",
  /**
   * @description Label for a script parsing event in the Performance panel.
   */
  parse: "Parse",
  /**
   * @description Format for a label and value pair separated by a colon.
   * @example {Node removed} PH1
   * @example {div#id1} PH2
   */
  sS: "{PH1}: {PH2}",
  /**
   * @description Link text to open documentation.
   */
  learnMore: "Learn more",
  /**
   * @description Label for the compilation cache status in the details view of the Performance panel.
   */
  compilationCacheStatus: "Compilation cache status",
  /**
   * @description Label for the compilation cache size in the details view of the Performance panel.
   */
  compilationCacheSize: "Compilation cache size",
  /**
   * @description Label for the compilation cache kind in the details view of the Performance panel.
   */
  compilationCacheKind: "Compilation cache kind",
  /**
   * @description Status text indicating that a script was loaded from compilation cache.
   */
  scriptLoadedFromCache: "script loaded from cache",
  /**
   * @description Status text indicating that a script failed to load from compilation cache.
   */
  failedToLoadScriptFromCache: "failed to load script from cache",
  /**
   * @description Status text indicating that a script wasn't eligible for compilation cache.
   */
  scriptNotEligibleToBeLoadedFromCache: "script not eligible",
  /**
   * @description Label in the summary view for the amount of memory reclaimed by garbage collection in the Performance panel.
   */
  collected: "Collected",
  /**
   * @description Label for a function entry in the details view of the Performance panel.
   */
  function: "Function",
  /**
   * @description Label for a timer ID in the details view of the Performance panel.
   */
  timerId: "Timer ID",
  /**
   * @description Label for a timer timeout duration in the details view of the Performance panel.
   */
  timeout: "Timeout",
  /**
   * @description Label for an idle callback timeout in the details view of the Performance panel.
   */
  requestIdleCallbackTimeout: "Timeout",
  /**
   * @description Label indicating whether a timer is repeating in the details view of the Performance panel.
   */
  repeats: "Repeats",
  /**
   * @description Label for a callback function ID in the details view of the Performance panel.
   */
  callbackId: "Callback ID",
  /**
   * @description Label for a module file in the details view of the Performance panel.
   */
  module: "Module",
  /**
   * @description Label for a script file in the details view of the Performance panel.
   */
  script: "Script",
  /**
   * @description Label indicating whether script compilation was streamed in the details view of the Performance panel.
   */
  streamed: "Streamed",
  /**
   * @description Status text indicating eager compilation of all functions in the details view of the Performance panel.
   */
  eagerCompile: "Compiling all functions eagerly",
  /**
   * @description Label for a URL in the details view of the Performance panel.
   */
  url: "URL",
  /**
   * @description Label for the size of cache produced in the details view of the Performance panel.
   */
  producedCacheSize: "Produced cache size",
  /**
   * @description Label for the size of cache consumed in the details view of the Performance panel.
   */
  consumedCacheSize: "Consumed cache size",
  /**
   * @description Label for the layer root node in the details view of the Performance panel.
   */
  layerRoot: "Layer root",
  /**
   * @description Label for the owner element in the details view of the Performance panel.
   */
  ownerElement: "Owner element",
  /**
   * @description Label for the image URL in the details view of the Performance panel.
   */
  imageUrl: "Image URL",
  /**
   * @description Label for the stylesheet URL in the details view of the Performance panel.
   */
  stylesheetUrl: "Stylesheet URL",
  /**
   * @description Label for the count of elements affected in the details view of the Performance panel.
   */
  elementsAffected: "Elements affected",
  /**
   * @description Label for the count of nodes that need layout in the details view of the Performance panel.
   */
  nodesThatNeedLayout: "Nodes that need layout",
  /**
   * @description Subset range indicator showing the count of matching items out of total items.
   * @example {2} PH1
   * @example {10} PH2
   */
  sOfS: "{PH1} of {PH2}",
  /**
   * @description Label for the layout root node in the details view of the Performance panel.
   */
  layoutRoot: "Layout root",
  /**
   * @description Label for a message attached to an event in the details view of the Performance panel.
   */
  message: "Message",
  /**
   * @description Label for a callback function in the details view of the Performance panel.
   */
  callbackFunction: "Callback function",
  /**
   * @description Label for a range of lines in the details view of the Performance panel.
   */
  range: "Range",
  /**
   * @description Label for the allotted time given to an event in the details view of the Performance panel.
   */
  allottedTime: "Allotted time",
  /**
   * @description Label indicating that an event was invoked by a timeout in the details view of the Performance panel.
   */
  invokedByTimeout: "Invoked by timeout",
  /**
   * @description Label for an event type in the details view of the Performance panel.
   */
  type: "Type",
  /**
   * @description Label for size in the details view of the Performance panel.
   */
  size: "Size",
  /**
   * @description Label for event details in the details view of the Performance panel.
   */
  details: "Details",
  /**
   * @description Label for a warning in the details view of the Performance panel.
   */
  warning: "Warning",
  /**
   * @description Label for a related node in the details view of the Performance panel.
   */
  relatedNode: "Related node",
  /**
   * @description Label for previewing content in the details view of the Performance panel.
   */
  preview: "Preview",
  /**
   * @description Label for aggregated time summed across multiple events in the Performance panel.
   */
  aggregatedTime: "Aggregated time",
  /**
   * @description Label for event duration in the details view of the Performance panel.
   */
  duration: "Duration",
  /**
   * @description Label for the stack trace of an initiator in the details view of the Performance panel.
   */
  initiatorStackTrace: "Initiator stack trace",
  /**
   * @description Label for the initiator event in the details view of the Performance panel.
   */
  initiatedBy: "Initiated by",
  /**
   * @description Label for the event initiated by this one in the details view of the Performance panel.
   */
  initiatorFor: "Initiator for",
  /**
   * @description Label for raw trace event data in the details view of the Performance panel.
   */
  traceEvent: "Trace event",
  /**
   * @description Call site stack label for timer installation in the Performance panel.
   */
  timerInstalled: "Timer installed",
  /**
   * @description Call site stack label for requested animation frames in the Performance panel.
   */
  animationFrameRequested: "Animation frame requested",
  /**
   * @description Call site stack label for requested idle callbacks in the Performance panel.
   */
  idleCallbackRequested: "Idle callback requested",
  /**
   * @description Call site stack label for first layout invalidation in the Performance panel.
   */
  firstLayoutInvalidation: "First layout invalidation",
  /**
   * @description Label for an animated CSS property or animation name in the Performance panel.
   */
  animating: "Animating",
  /**
   * @description Header for the list of reasons why animation compositing failed in the Performance panel.
   */
  compositingFailed: "Compositing failed",
  /**
   * @description Reason why an animation wasn't composited due to accelerated animations being disabled.
   */
  compositingFailedAcceleratedAnimationsDisabled: "Accelerated animations disabled",
  /**
   * @description Reason why an animation wasn't composited due to DevTools suppressing the effect.
   */
  compositingFailedEffectSuppressedByDevtools: "Effect suppressed by DevTools",
  /**
   * @description Reason why an animation wasn't composited due to an invalid animation or effect.
   */
  compositingFailedInvalidAnimationOrEffect: "Invalid animation or effect",
  /**
   * @description Reason why an animation wasn't composited due to unsupported timing parameters.
   */
  compositingFailedEffectHasUnsupportedTimingParams: "Effect has unsupported timing parameters",
  /**
   * @description Reason why an animation wasn't composited due to having a non-replace composite mode.
   */
  compositingFailedEffectHasNonReplaceCompositeMode: 'Effect has composite mode other than "replace"',
  /**
   * @description Reason why an animation wasn't composited due to the target having an invalid compositing state.
   */
  compositingFailedTargetHasInvalidCompositingState: "Target has invalid compositing state",
  /**
   * @description Reason why an animation wasn't composited due to an incompatible animation on the same target.
   */
  compositingFailedTargetHasIncompatibleAnimations: "Target has another animation which is incompatible",
  /**
   * @description Reason why an animation wasn't composited due to the target having a CSS offset.
   */
  compositingFailedTargetHasCSSOffset: "Target has CSS offset",
  /**
   * @description Reason why an animation wasn't composited due to the animation affecting non-CSS properties.
   */
  compositingFailedAnimationAffectsNonCSSProperties: "Animation affects non-CSS properties",
  /**
   * @description Reason why an animation wasn't composited because a transform-related property cannot be accelerated on the target.
   */
  compositingFailedTransformRelatedPropertyCannotBeAcceleratedOnTarget: "Transform-related property can\u2019t be accelerated on target",
  /**
   * @description Reason why an animation wasn't composited because a transform-related property depends on box size.
   */
  compositingFailedTransformDependsBoxSize: "Transform-related property depends on box size",
  /**
   * @description Reason why an animation wasn't composited because a filter-related property may move pixels.
   */
  compositingFailedFilterRelatedPropertyMayMovePixels: "Filter-related property may move pixels",
  /**
   * @description Reason why an animation wasn't composited due to unsupported CSS properties.
   * @example {height, width} properties
   */
  compositingFailedUnsupportedCSSProperty: `{propertyCount, plural,
    =1 {Unsupported CSS property: {properties}}
    other {Unsupported CSS properties: {properties}}
  }`,
  /**
   * @description Reason why an animation wasn't composited due to mixed keyframe value types.
   */
  compositingFailedMixedKeyframeValueTypes: "Mixed keyframe value types",
  /**
   * @description Reason why an animation wasn't composited because the timeline source has an invalid compositing state.
   */
  compositingFailedTimelineSourceHasInvalidCompositingState: "Timeline source has invalid compositing state",
  /**
   * @description Reason why an animation wasn't composited because the animation has no visible change.
   */
  compositingFailedAnimationHasNoVisibleChange: "Animation has no visible change",
  /**
   * @description Reason why an animation wasn't composited because the effect affects a property with !important.
   */
  compositingFailedAffectsImportantProperty: "Effect affects a property with !important",
  /**
   * @description Reason why an animation wasn't composited because the SVG target has an independent transform property.
   */
  compositingFailedSVGTargetHasIndependentTransformProperty: "SVG target has independent transform property",
  /**
   * @description Reason why an animation wasn't composited due to an unknown reason.
   */
  compositingFailedUnknownReason: "Unknown reason",
  /**
   * @description Label for the execution function stack in the details view of the Performance panel.
   */
  functionStack: "Function stack",
  /**
   * @description Label showing the total number of invalidations for an event in the Performance panel.
   * @example {2} PH1
   */
  invalidations: "Invalidations ({PH1} total)",
  /**
   * @description Label for the pending duration of a task in the Performance panel.
   */
  pendingFor: "Pending for",
  /**
   * @description Label for a stack trace indicating when a condition was first invalidated in the Performance panel.
   */
  firstInvalidated: "First invalidated",
  /**
   * @description Title for the paint profiler tab in the details view of the Performance panel.
   */
  paintProfiler: "Paint profiler",
  /**
   * @description Accessible title for a frame at a given timestamp in the timeline flame chart.
   * @example {Frame} PH1
   * @example {10ms} PH2
   */
  sAtS: "{PH1} at {PH2}",
  /**
   * @description Text indicating the self time spent in an event in the Performance panel.
   * @example {blink.console} PH1
   */
  sSelf: "{PH1} (self)",
  /**
   * @description Text indicating the time spent in an event's child nodes in the Performance panel.
   * @example {blink.console} PH1
   */
  sChildren: "{PH1} (children)",
  /**
   * @description Label for the total time spent rendering in the details view of the Performance panel.
   */
  timeSpentInRendering: "Time spent in rendering",
  /**
   * @description Label for a rendering frame in the details view of the Performance panel.
   */
  frame: "Frame",
  /**
   * @description Text showing duration and start offset of an event in the details view of the Performance panel.
   * @example {10ms} PH1
   * @example {10ms} PH2
   */
  sAtSParentheses: "{PH1} (at {PH2})",
  /**
   * @description Placeholder text for an unknown DOM node in the details view of the Performance panel.
   */
  UnknownNode: "[ unknown node ]",
  /**
   * @description Text showing an invalidated element and its source call frame in the Performance panel.
   * @example {node} PH1
   * @example {app.js} PH2
   */
  invalidationWithCallFrame: "{PH1} at {PH2}",
  /**
   * @description Status text indicating that an item is outside the breadcrumb range in the Performance panel.
   */
  outsideBreadcrumbRange: "(outside of the breadcrumb range)",
  /**
   * @description Status text indicating that an entry is hidden in the timeline flame chart.
   */
  entryIsHidden: "(entry is hidden)",
  /**
   * @description Section title for CSS selector statistics in the details view of the Performance panel.
   */
  selectorStatsTitle: "Selector stats",
  /**
   * @description Explanatory text instructing the user how to enable CSS selector statistics in the Performance panel.
   * @example {Setting Name} PH1
   */
  sSelectorStatsInfo: 'Select "{PH1}" to collect detailed CSS selector matching statistics',
  /**
   * @description Label for task scheduling delay in the details view of the Performance panel.
   */
  delay: "Delay",
  /**
   * @description Label for task scheduling priority in the details view of the Performance panel.
   */
  priority: "Priority",
  /**
   * @description Label for the source file in the details view of the Performance panel.
   */
  source: "Source",
  /**
   * @description Label for a URL origin in the details view of the Performance panel.
   */
  origin: "Origin"
};
var str_18 = i18n35.i18n.registerUIStrings("panels/timeline/TimelineUIUtils.ts", UIStrings18);
var i18nString18 = i18n35.i18n.getLocalizedString.bind(void 0, str_18);
var { classMap: classMap2, styleMap: styleMap3, until } = Directives5;
var { widget: widget3 } = UI10.Widget;
var URL_REGEX = /(?:[a-zA-Z][a-zA-Z0-9+.-]{2,}:\/\/)[^\s"]{2,}[^\s"'\)\}\],:;.!?]/u;
var ALWAYS_LINKIFIED_SCHEMES = /* @__PURE__ */ new Set(["http", "https"]);
var eventDispatchDesciptors;
var colorGenerator;
var { SamplesIntegrator } = Trace24.Helpers.SamplesIntegrator;
var TimelineUIUtils = class _TimelineUIUtils {
  static getGetDebugModeEnabled() {
    return Common11.Settings.Settings.instance().resolve(SettingUIRegistration4.TimelineSettings.timelineDebugModeSettingDescriptor).get();
  }
  static frameDisplayName(frame) {
    const maybeResolvedData = SourceMapsResolver5.SourceMapsResolver.resolvedCodeLocationForCallFrame(frame);
    const functionName = maybeResolvedData?.name || frame.functionName;
    if (!SamplesIntegrator.isNativeRuntimeFrame(frame)) {
      return UI10.UIUtils.beautifyFunctionName(functionName);
    }
    const nativeGroup = SamplesIntegrator.nativeGroup(functionName);
    switch (nativeGroup) {
      case SamplesIntegrator.NativeGroups.COMPILE:
        return i18nString18(UIStrings18.compile);
      case SamplesIntegrator.NativeGroups.PARSE:
        return i18nString18(UIStrings18.parse);
    }
    return functionName;
  }
  static testContentMatching(traceEvent, regExp, handlerData) {
    const title = _TimelineUIUtils.eventStyle(traceEvent).title;
    const tokens = [title];
    if (Trace24.Types.Events.isProfileCall(traceEvent)) {
      if (!handlerData?.Samples) {
        tokens.push(traceEvent.callFrame.functionName);
      } else {
        tokens.push(Trace24.Handlers.ModelHandlers.Samples.getProfileCallFunctionName(handlerData.Samples, traceEvent));
      }
    }
    if (handlerData) {
      const url = Trace24.Handlers.Helpers.getNonResolvedURL(traceEvent, handlerData);
      if (url) {
        tokens.push(url);
      }
    }
    if (Trace24.Types.Extensions.isSyntheticExtensionEntry(traceEvent)) {
      const { tooltipText, properties } = traceEvent.devtoolsObj;
      if (tooltipText) {
        tokens.push(tooltipText);
      }
      for (const [propertyName, propertyValue] of properties ?? []) {
        tokens.push(propertyName);
        appendObjectProperties({ propertyValue }, 3);
      }
      if (traceEvent.userDetail !== null) {
        appendObjectProperties({ userDetail: traceEvent.userDetail }, 3);
      }
    }
    if (_TimelineUIUtils.getGetDebugModeEnabled()) {
      appendObjectProperties(traceEvent, 4);
    } else {
      appendObjectProperties(traceEvent.args, 2);
    }
    const result = tokens.join("|").match(regExp);
    return result ? result.length > 0 : false;
    function appendObjectProperties(object, depth) {
      if (!depth) {
        return;
      }
      for (const key in object) {
        const value = object[key];
        if (typeof value === "string") {
          tokens.push(value);
        } else if (typeof value === "number") {
          tokens.push(String(value));
        } else if (typeof value === "object" && value !== null) {
          appendObjectProperties(value, depth - 1);
        }
      }
    }
  }
  static eventStyle(event) {
    if (Trace24.Types.Events.isProfileCall(event) && event.callFrame.functionName === "(idle)") {
      return new Trace24.Styles.TimelineRecordStyle(event.name, Trace24.Styles.getCategoryStyles().idle);
    }
    if (event.cat === Trace24.Types.Events.Categories.Console || event.cat === Trace24.Types.Events.Categories.UserTiming) {
      return new Trace24.Styles.TimelineRecordStyle(event.name, Trace24.Styles.getCategoryStyles()["scripting"]);
    }
    return Trace24.Styles.getEventStyle(event.name) ?? new Trace24.Styles.TimelineRecordStyle(event.name, Trace24.Styles.getCategoryStyles().other);
  }
  static eventColor(event) {
    if (Trace24.Types.Events.isProfileCall(event)) {
      const frame = event.callFrame;
      if (_TimelineUIUtils.isUserFrame(frame)) {
        return _TimelineUIUtils.colorForId(frame.url);
      }
    }
    if (Trace24.Types.Extensions.isSyntheticExtensionEntry(event)) {
      return Extensions3.ExtensionUI.extensionEntryColor(event);
    }
    const themeSupport = ThemeSupport15.ThemeSupport.instance();
    let parsedColor = themeSupport.getComputedValue(_TimelineUIUtils.eventStyle(event).category.cssVariable);
    if (event.name === Trace24.Types.Events.Name.STREAMING_COMPILE_SCRIPT_WAITING) {
      parsedColor = themeSupport.getComputedValue(Trace24.Styles.getCategoryStyles().scripting.cssVariable);
      if (!parsedColor) {
        throw new Error("Unable to parse color from getCategoryStyles().scripting.color");
      }
    }
    return parsedColor;
  }
  static eventTitle(event) {
    if (Trace24.Types.Events.isProfileCall(event)) {
      const maybeResolvedData = SourceMapsResolver5.SourceMapsResolver.resolvedCodeLocationForEntry(event);
      const displayName = maybeResolvedData?.name || _TimelineUIUtils.frameDisplayName(event.callFrame);
      return displayName;
    }
    if (event.name === "EventTiming" && Trace24.Types.Events.isSyntheticInteraction(event)) {
      return Trace24.Name.forEntry(event);
    }
    const title = _TimelineUIUtils.eventStyle(event).title;
    if (Trace24.Helpers.Trace.eventHasCategory(event, Trace24.Types.Events.Categories.Console)) {
      return title;
    }
    if (Trace24.Types.Events.isConsoleTimeStamp(event) && event.args.data) {
      return i18nString18(UIStrings18.sS, { PH1: title, PH2: event.args.data.name ?? event.args.data.message });
    }
    if (Trace24.Types.Events.isAnimation(event) && event.args.data.name) {
      return i18nString18(UIStrings18.sS, { PH1: title, PH2: event.args.data.name });
    }
    if (Trace24.Types.Events.isDispatch(event)) {
      return i18nString18(UIStrings18.sS, { PH1: title, PH2: event.args.data.type });
    }
    return title;
  }
  static isUserFrame(frame) {
    return frame.scriptId !== "0" && !frame.url?.startsWith("native ");
  }
  static async buildDetailsNodeForTraceEvent(event, target, linkifier, isFreshOrEnhanced = false, parsedTrace) {
    let details = null;
    let detailsText;
    const unsafeEventArgs = event.args;
    const unsafeEventData = unsafeEventArgs?.data;
    const linkifiedTemplate = (element) => element ? html7`${element}` : null;
    switch (event.name) {
      case Trace24.Types.Events.Name.PAINT_IMAGE:
      case Trace24.Types.Events.Name.DECODE_IMAGE:
      case Trace24.Types.Events.Name.DECODE_LAZY_PIXEL_REF:
      case Trace24.Types.Events.Name.XHR_READY_STATE_CHANGED:
      case Trace24.Types.Events.Name.XHR_LOAD:
      case Trace24.Types.Events.Name.RESOURCE_WILL_SEND_REQUEST:
      case Trace24.Types.Events.Name.RESOURCE_SEND_REQUEST:
      case Trace24.Types.Events.Name.RESOURCE_RECEIVE_DATA:
      case Trace24.Types.Events.Name.RESOURCE_RECEIVE_RESPONSE:
      case Trace24.Types.Events.Name.RESOURCE_FINISH: {
        const url = Trace24.Handlers.Helpers.getNonResolvedURL(event, parsedTrace.data);
        if (url) {
          const options = {
            tabStop: true,
            showColumnNumber: false
          };
          details = linkifiedTemplate(LegacyComponents.Linkifier.Linkifier.linkifyURL(url, options));
        }
        break;
      }
      case Trace24.Types.Events.Name.FUNCTION_CALL: {
        const callFrame = Trace24.Helpers.Trace.getZeroIndexedStackTraceInEventPayload(event)?.at(0);
        const functionName = Trace24.Types.Events.isFunctionCall(event) && callFrame ? _TimelineUIUtils.frameDisplayName(
          { ...callFrame, scriptId: String(callFrame.scriptId) }
        ) : nothing5;
        const location = this.linkifyLocation({
          scriptId: unsafeEventData["scriptId"],
          url: unsafeEventData["url"],
          lineNumber: callFrame?.lineNumber || 0,
          columnNumber: callFrame?.columnNumber,
          target,
          isFreshOrEnhanced,
          linkifier,
          omitOrigin: true
        });
        details = html7`<span>${functionName}${location ? html7` @ ${location}` : nothing5}</span>`;
        break;
      }
      case Trace24.Types.Events.Name.COMPILE_MODULE:
      case Trace24.Types.Events.Name.CACHE_MODULE: {
        details = linkifiedTemplate(this.linkifyLocation({
          scriptId: null,
          url: unsafeEventArgs["fileName"],
          lineNumber: 0,
          columnNumber: 0,
          target,
          isFreshOrEnhanced,
          linkifier
        }));
        break;
      }
      case Trace24.Types.Events.Name.BACKGROUND_DESERIALIZE:
      case Trace24.Types.Events.Name.STREAMING_COMPILE_SCRIPT: {
        const url = unsafeEventData["url"];
        if (url) {
          details = linkifiedTemplate(this.linkifyLocation({
            scriptId: null,
            url,
            lineNumber: 0,
            columnNumber: 0,
            target,
            isFreshOrEnhanced,
            linkifier,
            omitOrigin: true
          }));
        }
        break;
      }
      default: {
        if (Trace24.Helpers.Trace.eventHasCategory(event, Trace24.Types.Events.Categories.Console) || Trace24.Types.Events.isUserTiming(event) || Trace24.Types.Extensions.isSyntheticExtensionEntry(event) || Trace24.Types.Events.isProfileCall(event)) {
          detailsText = null;
        } else {
          details = linkifiedTemplate(this.linkifyTopCallFrame(event, target, linkifier, isFreshOrEnhanced));
        }
        break;
      }
    }
    if (!details && detailsText) {
      details = html7`${detailsText}`;
    }
    return details;
  }
  static linkifyLocation(linkifyOptions) {
    const { scriptId, url, lineNumber, columnNumber, isFreshOrEnhanced, linkifier, target, omitOrigin } = linkifyOptions;
    const options = {
      lineNumber,
      columnNumber,
      showColumnNumber: true,
      className: "timeline-details",
      tabStop: true,
      omitOrigin
    };
    if (isFreshOrEnhanced) {
      return linkifier.linkifyScriptLocation(
        target,
        scriptId,
        url,
        lineNumber,
        options
      );
    }
    return LegacyComponents.Linkifier.Linkifier.linkifyURL(url, options);
  }
  static linkifyTopCallFrame(event, target, linkifier, isFreshOrEnhanced = false, maxLength) {
    let frame = Trace24.Helpers.Trace.getZeroIndexedStackTraceInEventPayload(event)?.[0];
    if (Trace24.Types.Events.isProfileCall(event)) {
      frame = event.callFrame;
    }
    if (!frame) {
      return null;
    }
    const options = {
      className: "timeline-details",
      tabStop: true,
      showColumnNumber: true,
      columnNumber: frame.columnNumber,
      lineNumber: frame.lineNumber,
      maxLength
    };
    if (isFreshOrEnhanced) {
      return linkifier.maybeLinkifyConsoleCallFrame(target, frame, { showColumnNumber: true });
    }
    return LegacyComponents.Linkifier.Linkifier.linkifyURL(frame.url, options);
  }
  static buildDetailsNodeForMarkerEvents(event) {
    let link2 = "https://web.dev/user-centric-performance-metrics/";
    let name = "page performance metrics";
    switch (event.name) {
      case Trace24.Types.Events.Name.MARK_LCP_CANDIDATE:
        link2 = "https://web.dev/lcp/";
        name = "Largest Contentful Paint";
        break;
      case Trace24.Types.Events.Name.MARK_LCP_CANDIDATE_FOR_SOFT_NAVIGATION:
        link2 = "https://developer.chrome.com/docs/web-platform/soft-navigations";
        name = "Soft Largest Contentful Paint";
        break;
      case Trace24.Types.Events.Name.SOFT_NAVIGATION_START:
        link2 = "https://developer.chrome.com/docs/web-platform/soft-navigations";
        name = "Soft Navigations";
        break;
      case Trace24.Types.Events.Name.MARK_FCP:
        link2 = "https://web.dev/first-contentful-paint/";
        name = "First Contentful Paint";
        break;
      case Trace24.Types.Events.Name.MARK_SOFT_FCP:
        link2 = "https://developer.chrome.com/docs/web-platform/soft-navigations";
        name = "Soft First Contentful Paint";
        break;
      default:
        break;
    }
    return html7`<div><devtools-link href=${link2}>${i18nString18(UIStrings18.learnMore)}</devtools-link> about ${name}.</div>`;
  }
  static buildConsumeCacheDetails(eventData, contentHelper) {
    if (typeof eventData.consumedCacheSize === "number") {
      contentHelper.appendTextRow(
        i18nString18(UIStrings18.compilationCacheStatus),
        i18nString18(UIStrings18.scriptLoadedFromCache)
      );
      contentHelper.appendTextRow(
        i18nString18(UIStrings18.compilationCacheSize),
        i18n35.ByteUtilities.bytesToString(eventData.consumedCacheSize)
      );
      const cacheKind = eventData.cacheKind;
      if (cacheKind) {
        contentHelper.appendTextRow(i18nString18(UIStrings18.compilationCacheKind), cacheKind);
      }
    } else if ("cacheRejected" in eventData && eventData["cacheRejected"]) {
      contentHelper.appendTextRow(
        i18nString18(UIStrings18.compilationCacheStatus),
        i18nString18(UIStrings18.failedToLoadScriptFromCache)
      );
    } else {
      contentHelper.appendTextRow(
        i18nString18(UIStrings18.compilationCacheStatus),
        i18nString18(UIStrings18.scriptNotEligibleToBeLoadedFromCache)
      );
    }
  }
  static maybeCreateLinkElement(url) {
    const parsedURL = new Common11.ParsedURL.ParsedURL(url);
    if (!_TimelineUIUtils.isLinkifiableScheme(parsedURL.scheme)) {
      return null;
    }
    const splitResult = Common11.ParsedURL.ParsedURL.splitLineAndColumn(url);
    if (!splitResult) {
      return null;
    }
    const { url: rawURL, lineNumber, columnNumber } = splitResult;
    const options = {
      lineNumber,
      columnNumber,
      showColumnNumber: true,
      omitOrigin: true
    };
    return LegacyComponents.Linkifier.Linkifier.linkifyURL(rawURL, options);
  }
  /**
   * Don't linkify URLs to privileged schemes. See https://crbug.com/530450502.
   */
  static isLinkifiableScheme(scheme) {
    if (ALWAYS_LINKIFIED_SCHEMES.has(scheme)) {
      return true;
    }
    if (LegacyComponents.Linkifier.Linkifier.isRegisteredLinkHandlerScheme(scheme + ":")) {
      return true;
    }
    return false;
  }
  /**
   * Takes an input string and parses it to look for links. It does this by
   * looking for URLs in the input string. The returned template will contain
   * the same string but with any links wrapped in clickable links. The text
   * of the link is the URL, so the visible string to the user is unchanged.
   */
  static parseStringForLinks(rawString) {
    const results = TextUtils3.TextUtils.Utils.splitStringByRegexes(rawString, [URL_REGEX]);
    const nodes = results.map((result) => {
      if (result.regexIndex === -1) {
        return result.value;
      }
      return _TimelineUIUtils.maybeCreateLinkElement(result.value) ?? result.value;
    });
    return html7`${nodes}`;
  }
  static async buildTraceEventDetails(parsedTrace, event, linkifier, canShowPieChart, entityMapper) {
    const maybeTarget = targetForEvent(parsedTrace, event);
    const { duration } = Trace24.Helpers.Timing.eventTimingsMicroSeconds(event);
    const selfTime = getEventSelfTime(event, parsedTrace);
    const relatedNodesMap = await Utils3.EntryNodes.relatedDOMNodesForEvent(
      parsedTrace,
      event
    );
    let entityAppended = false;
    if (maybeTarget) {
      if (!previewElementCache.has(event)) {
        let preview2 = null;
        const url2 = Trace24.Handlers.Helpers.getNonResolvedURL(event, parsedTrace.data);
        if (url2) {
          const previewElement = await LegacyComponents.ImagePreview.ImagePreview.build(url2, false, {
            imageAltText: LegacyComponents.ImagePreview.ImagePreview.defaultAltTextForImageURL(url2),
            align: LegacyComponents.ImagePreview.Align.START
          });
          preview2 = previewElement ? html7`${previewElement}` : null;
        } else if (Trace24.Types.Events.isPaint(event)) {
          preview2 = await _TimelineUIUtils.buildPicturePreviewContent(parsedTrace, event, maybeTarget);
        }
        previewElementCache.set(event, preview2);
      }
    }
    let relatedNodeLabel;
    const contentHelper = new TimelineDetailsContentHelper(targetForEvent(parsedTrace, event), linkifier);
    const defaultColorForEvent = this.eventColor(event);
    const isMarker = parsedTrace && isMarkerEvent(parsedTrace, event);
    const color = isMarker ? _TimelineUIUtils.markerStyleForEvent(event).color : defaultColorForEvent;
    contentHelper.addSection(_TimelineUIUtils.eventTitle(event), color, event);
    const unsafeEventArgs = event.args;
    const unsafeEventData = unsafeEventArgs?.data;
    const initiator = parsedTrace.data.Initiators.eventToInitiator.get(event) ?? null;
    const initiatorFor = parsedTrace.data.Initiators.initiatorToEvents.get(event) ?? null;
    let url = null;
    if (parsedTrace) {
      const warnings = TimelineComponents4.DetailsView.buildWarningElementsForEvent(event, parsedTrace);
      for (const warning of warnings) {
        contentHelper.appendElementRow(i18nString18(UIStrings18.warning), warning, true);
      }
    }
    if (Trace24.Helpers.Trace.eventHasCategory(event, Trace24.Types.Events.Categories.UserTiming) || Trace24.Types.Extensions.isSyntheticExtensionEntry(event) || Trace24.Types.Events.isSoftNavigationStart(event)) {
      const adjustedEventTimeStamp = timeStampForEventAdjustedForClosestNavigationIfPossible(
        event,
        parsedTrace
      );
      contentHelper.appendTextRow(
        i18nString18(UIStrings18.timestamp),
        i18n35.TimeUtilities.preciseMillisToString(adjustedEventTimeStamp, 1)
      );
    }
    if (duration !== 0 && !Number.isNaN(duration)) {
      const timeStr = getDurationString(duration, selfTime);
      contentHelper.appendTextRow(i18nString18(UIStrings18.duration), timeStr);
    }
    if (Trace24.Types.Events.isPerformanceMark(event) && event.args.data?.detail) {
      const detailContainer = _TimelineUIUtils.renderObjectJson(JSON.parse(event.args.data?.detail));
      contentHelper.appendElementRow(i18nString18(UIStrings18.details), detailContainer);
    }
    if (Trace24.Types.Events.isSyntheticUserTiming(event) && event.args?.data?.beginEvent.args.detail) {
      const detailContainer = _TimelineUIUtils.renderObjectJson(JSON.parse(event.args?.data?.beginEvent.args.detail));
      contentHelper.appendElementRow(i18nString18(UIStrings18.details), detailContainer);
    }
    if (parsedTrace.data.Meta.traceIsGeneric) {
      _TimelineUIUtils.renderEventJson(event, contentHelper);
      return contentHelper.fragment;
    }
    if (Trace24.Types.Events.isNavigationStart(event)) {
      url = event.args.data?.documentLoaderURL;
      if (url) {
        contentHelper.appendElementRow(i18nString18(UIStrings18.url), LegacyComponents.Linkifier.Linkifier.linkifyURL(url));
      }
    }
    if (Trace24.Types.Events.isSoftNavigationStart(event)) {
      url = event.args.context.URL;
      if (url) {
        contentHelper.appendElementRow(i18nString18(UIStrings18.url), LegacyComponents.Linkifier.Linkifier.linkifyURL(url));
      }
      contentHelper.appendElementRow(
        i18nString18(UIStrings18.details),
        _TimelineUIUtils.buildDetailsNodeForMarkerEvents(event)
      );
    }
    if (Trace24.Types.Events.isV8Compile(event)) {
      url = event.args.data?.url;
      if (url) {
        const { lineNumber, columnNumber } = Trace24.Helpers.Trace.getZeroIndexedLineAndColumnForEvent(event);
        contentHelper.appendLocationRow(
          i18nString18(UIStrings18.script),
          url,
          lineNumber || 0,
          columnNumber,
          void 0,
          true
        );
        const originWithEntity = this.getOriginWithEntity(entityMapper, parsedTrace, event);
        if (originWithEntity) {
          contentHelper.appendElementRow(i18nString18(UIStrings18.origin), originWithEntity);
        }
        entityAppended = true;
      }
      const isEager = Boolean(event.args.data?.eager);
      if (isEager) {
        contentHelper.appendTextRow(i18nString18(UIStrings18.eagerCompile), true);
      }
      const isStreamed = Boolean(event.args.data?.streamed);
      contentHelper.appendTextRow(
        i18nString18(UIStrings18.streamed),
        isStreamed + (isStreamed ? "" : `: ${event.args.data?.notStreamedReason || ""}`)
      );
      if (event.args.data) {
        _TimelineUIUtils.buildConsumeCacheDetails(event.args.data, contentHelper);
      }
    }
    if (Trace24.Types.Extensions.isSyntheticExtensionEntry(event)) {
      const userDetail = structuredClone(event.userDetail);
      if (userDetail && Object.keys(userDetail).length) {
        const hasExclusiveLink = typeof userDetail === "object" && typeof userDetail.url === "string" && typeof userDetail.description === "string";
        if (hasExclusiveLink && Boolean(Root3.Runtime.hostConfig.devToolsDeepLinksViaExtensibilityApi?.enabled)) {
          const linkElement = _TimelineUIUtils.maybeCreateLinkElement(String(userDetail.url));
          if (linkElement) {
            contentHelper.appendElementRow(String(userDetail.description), linkElement);
            delete userDetail.url;
            delete userDetail.description;
          }
        }
        if (Object.keys(userDetail).length) {
          const detailContainer = _TimelineUIUtils.renderObjectJson(userDetail);
          contentHelper.appendElementRow(i18nString18(UIStrings18.details), detailContainer);
        }
      }
      if (event.devtoolsObj.properties) {
        for (const [key, value] of event.devtoolsObj.properties || []) {
          const renderedValue = typeof value === "string" ? _TimelineUIUtils.parseStringForLinks(value) : _TimelineUIUtils.renderObjectJson(value);
          contentHelper.appendElementRow(key, renderedValue);
        }
      }
    }
    const isFreshOrEnhanced = Tracing4.FreshRecording.Tracker.instance().recordingIsFreshOrEnhanced(parsedTrace);
    switch (event.name) {
      case Trace24.Types.Events.Name.GC:
      case Trace24.Types.Events.Name.MAJOR_GC:
      case Trace24.Types.Events.Name.MINOR_GC: {
        const delta = unsafeEventArgs["usedHeapSizeBefore"] - unsafeEventArgs["usedHeapSizeAfter"];
        contentHelper.appendTextRow(i18nString18(UIStrings18.collected), i18n35.ByteUtilities.bytesToString(delta));
        break;
      }
      case Trace24.Types.Events.Name.PROFILE_CALL: {
        const profileCall = event;
        const resolvedURL = SourceMapsResolver5.SourceMapsResolver.resolvedURLForEntry(
          parsedTrace,
          profileCall,
          Workspace3.Workspace.WorkspaceImpl.instance()
        );
        if (!resolvedURL) {
          break;
        }
        const callFrame = profileCall.callFrame;
        contentHelper.appendLocationRow(
          i18nString18(UIStrings18.source),
          resolvedURL,
          callFrame.lineNumber || 0,
          callFrame.columnNumber,
          void 0,
          true
        );
        const originWithEntity = this.getOriginWithEntity(entityMapper, parsedTrace, profileCall);
        if (originWithEntity) {
          contentHelper.appendElementRow(i18nString18(UIStrings18.origin), originWithEntity);
        }
        entityAppended = true;
        break;
      }
      case Trace24.Types.Events.Name.FUNCTION_CALL: {
        const detailsNode = await _TimelineUIUtils.buildDetailsNodeForTraceEvent(
          event,
          targetForEvent(parsedTrace, event),
          linkifier,
          isFreshOrEnhanced,
          parsedTrace
        );
        if (detailsNode) {
          contentHelper.appendElementRow(i18nString18(UIStrings18.function), detailsNode);
          const originWithEntity = this.getOriginWithEntity(entityMapper, parsedTrace, event);
          if (originWithEntity) {
            contentHelper.appendElementRow(i18nString18(UIStrings18.origin), originWithEntity);
          }
          entityAppended = true;
        }
        break;
      }
      case Trace24.Types.Events.Name.TIMER_FIRE:
      case Trace24.Types.Events.Name.TIMER_INSTALL:
      case Trace24.Types.Events.Name.TIMER_REMOVE: {
        contentHelper.appendTextRow(i18nString18(UIStrings18.timerId), unsafeEventData.timerId);
        if (event.name === Trace24.Types.Events.Name.TIMER_INSTALL) {
          contentHelper.appendTextRow(
            i18nString18(UIStrings18.timeout),
            i18n35.TimeUtilities.millisToString(unsafeEventData["timeout"])
          );
          contentHelper.appendTextRow(i18nString18(UIStrings18.repeats), !unsafeEventData["singleShot"]);
        }
        break;
      }
      case Trace24.Types.Events.Name.SCHEDULE_POST_TASK_CALLBACK:
      case Trace24.Types.Events.Name.RUN_POST_TASK_CALLBACK: {
        contentHelper.appendTextRow(
          i18nString18(UIStrings18.delay),
          i18n35.TimeUtilities.millisToString(unsafeEventData["delay"])
        );
        contentHelper.appendTextRow(i18nString18(UIStrings18.priority), unsafeEventData["priority"]);
        break;
      }
      case Trace24.Types.Events.Name.FIRE_ANIMATION_FRAME: {
        contentHelper.appendTextRow(i18nString18(UIStrings18.callbackId), unsafeEventData["id"]);
        break;
      }
      case Trace24.Types.Events.Name.COMPILE_MODULE: {
        contentHelper.appendLocationRow(i18nString18(UIStrings18.module), unsafeEventArgs["fileName"], 0);
        break;
      }
      case Trace24.Types.Events.Name.COMPILE_SCRIPT: {
        break;
      }
      case Trace24.Types.Events.Name.CACHE_MODULE: {
        url = unsafeEventData && unsafeEventData["url"];
        if (typeof unsafeEventData?.["producedCacheSize"] === "number") {
          contentHelper.appendTextRow(
            i18nString18(UIStrings18.compilationCacheSize),
            i18n35.ByteUtilities.bytesToString(unsafeEventData["producedCacheSize"])
          );
        }
        break;
      }
      case Trace24.Types.Events.Name.CACHE_SCRIPT: {
        url = unsafeEventData && unsafeEventData["url"];
        if (url) {
          const { lineNumber, columnNumber } = Trace24.Helpers.Trace.getZeroIndexedLineAndColumnForEvent(event);
          contentHelper.appendLocationRow(
            i18nString18(UIStrings18.script),
            url,
            lineNumber || 0,
            columnNumber,
            void 0,
            true
          );
          const originWithEntity = this.getOriginWithEntity(entityMapper, parsedTrace, event);
          if (originWithEntity) {
            contentHelper.appendElementRow(i18nString18(UIStrings18.origin), originWithEntity);
          }
          entityAppended = true;
        }
        if (typeof unsafeEventData?.["producedCacheSize"] === "number") {
          contentHelper.appendTextRow(
            i18nString18(UIStrings18.compilationCacheSize),
            i18n35.ByteUtilities.bytesToString(unsafeEventData["producedCacheSize"])
          );
        }
        break;
      }
      case Trace24.Types.Events.Name.EVALUATE_SCRIPT: {
        url = unsafeEventData && unsafeEventData["url"];
        if (url) {
          const { lineNumber, columnNumber } = Trace24.Helpers.Trace.getZeroIndexedLineAndColumnForEvent(event);
          contentHelper.appendLocationRow(
            i18nString18(UIStrings18.script),
            url,
            lineNumber || 0,
            columnNumber,
            void 0,
            true
          );
          const originWithEntity = this.getOriginWithEntity(entityMapper, parsedTrace, event);
          if (originWithEntity) {
            contentHelper.appendElementRow(i18nString18(UIStrings18.origin), originWithEntity);
          }
          entityAppended = true;
        }
        break;
      }
      case Trace24.Types.Events.Name.WASM_STREAM_FROM_RESPONSE_CALLBACK:
      case Trace24.Types.Events.Name.WASM_COMPILED_MODULE:
      case Trace24.Types.Events.Name.WASM_CACHED_MODULE:
      case Trace24.Types.Events.Name.WASM_MODULE_CACHE_HIT:
      case Trace24.Types.Events.Name.WASM_MODULE_CACHE_INVALID: {
        if (unsafeEventData) {
          url = unsafeEventArgs["url"];
          if (url) {
            contentHelper.appendTextRow(i18nString18(UIStrings18.url), url);
          }
          const producedCachedSize = unsafeEventArgs["producedCachedSize"];
          if (producedCachedSize) {
            contentHelper.appendTextRow(i18nString18(UIStrings18.producedCacheSize), producedCachedSize);
          }
          const consumedCachedSize = unsafeEventArgs["consumedCachedSize"];
          if (consumedCachedSize) {
            contentHelper.appendTextRow(i18nString18(UIStrings18.consumedCacheSize), consumedCachedSize);
          }
        }
        break;
      }
      case Trace24.Types.Events.Name.PAINT:
      case Trace24.Types.Events.Name.PAINT_SETUP:
      case Trace24.Types.Events.Name.RASTERIZE:
      case Trace24.Types.Events.Name.SCROLL_LAYER: {
        relatedNodeLabel = i18nString18(UIStrings18.layerRoot);
        break;
      }
      case Trace24.Types.Events.Name.PAINT_IMAGE:
      case Trace24.Types.Events.Name.DECODE_LAZY_PIXEL_REF:
      case Trace24.Types.Events.Name.DECODE_IMAGE:
      case Trace24.Types.Events.Name.DRAW_LAZY_PIXEL_REF: {
        relatedNodeLabel = i18nString18(UIStrings18.ownerElement);
        url = Trace24.Handlers.Helpers.getNonResolvedURL(event, parsedTrace.data);
        if (url) {
          const options = {
            tabStop: true,
            showColumnNumber: false
          };
          contentHelper.appendElementRow(
            i18nString18(UIStrings18.imageUrl),
            LegacyComponents.Linkifier.Linkifier.linkifyURL(url, options)
          );
        }
        break;
      }
      case Trace24.Types.Events.Name.PARSE_AUTHOR_STYLE_SHEET: {
        url = unsafeEventData["styleSheetUrl"];
        if (url) {
          const options = {
            tabStop: true,
            showColumnNumber: false
          };
          contentHelper.appendElementRow(
            i18nString18(UIStrings18.stylesheetUrl),
            LegacyComponents.Linkifier.Linkifier.linkifyURL(url, options)
          );
        }
        break;
      }
      case Trace24.Types.Events.Name.RECALC_STYLE: {
        contentHelper.appendTextRow(i18nString18(UIStrings18.elementsAffected), unsafeEventArgs["elementCount"]);
        const selectorStatsSetting = Common11.Settings.Settings.instance().resolve(
          SettingUIRegistration4.TimelineSettings.timelineCaptureSelectorStatsSettingDescriptor
        );
        if (!selectorStatsSetting.get()) {
          const note = i18nString18(UIStrings18.sSelectorStatsInfo, {
            PH1: SettingUIRegistration4.SettingUIRegistration.resolve(selectorStatsSetting.descriptor()).title
          });
          contentHelper.appendElementRow(i18nString18(UIStrings18.selectorStatsTitle), html7`<span>${note}</span>`);
        }
        break;
      }
      case Trace24.Types.Events.Name.LAYOUT: {
        const beginData = unsafeEventArgs["beginData"];
        contentHelper.appendTextRow(
          i18nString18(UIStrings18.nodesThatNeedLayout),
          i18nString18(UIStrings18.sOfS, { PH1: beginData["dirtyObjects"], PH2: beginData["totalObjects"] })
        );
        relatedNodeLabel = i18nString18(UIStrings18.layoutRoot);
        break;
      }
      case Trace24.Types.Events.Name.CONSOLE_TIME: {
        contentHelper.appendTextRow(i18nString18(UIStrings18.message), event.name);
        break;
      }
      case Trace24.Types.Events.Name.WEB_SOCKET_CREATE:
      case Trace24.Types.Events.Name.WEB_SOCKET_SEND_HANDSHAKE_REQUEST:
      case Trace24.Types.Events.Name.WEB_SOCKET_RECEIVE_HANDSHAKE_REQUEST:
      case Trace24.Types.Events.Name.WEB_SOCKET_SEND:
      case Trace24.Types.Events.Name.WEB_SOCKET_RECEIVE:
      case Trace24.Types.Events.Name.WEB_SOCKET_DESTROY: {
        if (Trace24.Types.Events.isWebSocketTraceEvent(event)) {
          const rows = TimelineComponents4.DetailsView.buildRowsForWebSocketEvent(event, parsedTrace);
          for (const { key, value } of rows) {
            contentHelper.appendTextRow(key, value);
          }
        }
        break;
      }
      case Trace24.Types.Events.Name.EMBEDDER_CALLBACK: {
        contentHelper.appendTextRow(i18nString18(UIStrings18.callbackFunction), unsafeEventData["callbackName"]);
        break;
      }
      case Trace24.Types.Events.Name.ANIMATION: {
        if (!Trace24.Types.Events.isSyntheticAnimation(event)) {
          break;
        }
        const { displayName, nodeName } = event.args.data.beginEvent.args.data;
        displayName && contentHelper.appendTextRow(i18nString18(UIStrings18.animating), displayName);
        if (!relatedNodesMap?.size && nodeName) {
          contentHelper.appendTextRow(i18nString18(UIStrings18.relatedNode), nodeName);
        }
        const CLSInsight = Trace24.Insights.Models.CLSCulprits;
        const failures = CLSInsight.getNonCompositedFailure(event);
        if (!failures.length) {
          break;
        }
        const failureReasons = new Set(failures.map((f) => f.failureReasons).flat().filter(Boolean));
        const unsupportedProperties = new Set(failures.map((f) => f.unsupportedProperties).flat().filter(Boolean));
        if (failureReasons.size === 0) {
          contentHelper.appendElementRow(
            i18nString18(UIStrings18.compositingFailed),
            i18nString18(UIStrings18.compositingFailedUnknownReason),
            true
          );
        } else {
          for (const reason of failureReasons) {
            let str;
            switch (reason) {
              case CLSInsight.AnimationFailureReasons.ACCELERATED_ANIMATIONS_DISABLED:
                str = i18nString18(UIStrings18.compositingFailedAcceleratedAnimationsDisabled);
                break;
              case CLSInsight.AnimationFailureReasons.EFFECT_SUPPRESSED_BY_DEVTOOLS:
                str = i18nString18(UIStrings18.compositingFailedEffectSuppressedByDevtools);
                break;
              case CLSInsight.AnimationFailureReasons.INVALID_ANIMATION_OR_EFFECT:
                str = i18nString18(UIStrings18.compositingFailedInvalidAnimationOrEffect);
                break;
              case CLSInsight.AnimationFailureReasons.EFFECT_HAS_UNSUPPORTED_TIMING_PARAMS:
                str = i18nString18(UIStrings18.compositingFailedEffectHasUnsupportedTimingParams);
                break;
              case CLSInsight.AnimationFailureReasons.EFFECT_HAS_NON_REPLACE_COMPOSITE_MODE:
                str = i18nString18(UIStrings18.compositingFailedEffectHasNonReplaceCompositeMode);
                break;
              case CLSInsight.AnimationFailureReasons.TARGET_HAS_INVALID_COMPOSITING_STATE:
                str = i18nString18(UIStrings18.compositingFailedTargetHasInvalidCompositingState);
                break;
              case CLSInsight.AnimationFailureReasons.TARGET_HAS_INCOMPATIBLE_ANIMATIONS:
                str = i18nString18(UIStrings18.compositingFailedTargetHasIncompatibleAnimations);
                break;
              case CLSInsight.AnimationFailureReasons.TARGET_HAS_CSS_OFFSET:
                str = i18nString18(UIStrings18.compositingFailedTargetHasCSSOffset);
                break;
              case CLSInsight.AnimationFailureReasons.ANIMATION_AFFECTS_NON_CSS_PROPERTIES:
                str = i18nString18(UIStrings18.compositingFailedAnimationAffectsNonCSSProperties);
                break;
              case CLSInsight.AnimationFailureReasons.TRANSFORM_RELATED_PROPERTY_CANNOT_BE_ACCELERATED_ON_TARGET:
                str = i18nString18(UIStrings18.compositingFailedTransformRelatedPropertyCannotBeAcceleratedOnTarget);
                break;
              case CLSInsight.AnimationFailureReasons.TRANSFROM_BOX_SIZE_DEPENDENT:
                str = i18nString18(UIStrings18.compositingFailedTransformDependsBoxSize);
                break;
              case CLSInsight.AnimationFailureReasons.FILTER_RELATED_PROPERTY_MAY_MOVE_PIXELS:
                str = i18nString18(UIStrings18.compositingFailedFilterRelatedPropertyMayMovePixels);
                break;
              case CLSInsight.AnimationFailureReasons.UNSUPPORTED_CSS_PROPERTY:
                str = i18nString18(UIStrings18.compositingFailedUnsupportedCSSProperty, {
                  propertyCount: unsupportedProperties.size,
                  properties: new Intl.ListFormat(void 0, { style: "short", type: "conjunction" }).format(unsupportedProperties)
                });
                break;
              case CLSInsight.AnimationFailureReasons.MIXED_KEYFRAME_VALUE_TYPES:
                str = i18nString18(UIStrings18.compositingFailedMixedKeyframeValueTypes);
                break;
              case CLSInsight.AnimationFailureReasons.TIMELINE_SOURCE_HAS_INVALID_COMPOSITING_STATE:
                str = i18nString18(UIStrings18.compositingFailedTimelineSourceHasInvalidCompositingState);
                break;
              case CLSInsight.AnimationFailureReasons.ANIMATION_HAS_NO_VISIBLE_CHANGE:
                str = i18nString18(UIStrings18.compositingFailedAnimationHasNoVisibleChange);
                break;
              case CLSInsight.AnimationFailureReasons.AFFECTS_IMPORTANT_PROPERTY:
                str = i18nString18(UIStrings18.compositingFailedAffectsImportantProperty);
                break;
              case CLSInsight.AnimationFailureReasons.SVG_TARGET_HAS_INDEPENDENT_TRANSFORM_PROPERTY:
                str = i18nString18(UIStrings18.compositingFailedSVGTargetHasIndependentTransformProperty);
                break;
              default:
                str = i18nString18(UIStrings18.compositingFailedUnknownReason);
                break;
            }
            str && contentHelper.appendElementRow(i18nString18(UIStrings18.compositingFailed), str, true);
          }
        }
        break;
      }
      case Trace24.Types.Events.Name.PARSE_HTML: {
        const beginData = unsafeEventArgs["beginData"];
        const startLine = beginData["startLine"] - 1;
        const endLine = unsafeEventArgs["endData"] ? unsafeEventArgs["endData"]["endLine"] - 1 : void 0;
        url = beginData["url"];
        if (url) {
          contentHelper.appendLocationRange(i18nString18(UIStrings18.range), url, startLine, endLine);
        }
        break;
      }
      // @ts-expect-error Fall-through intended.
      case Trace24.Types.Events.Name.FIRE_IDLE_CALLBACK: {
        contentHelper.appendTextRow(
          i18nString18(UIStrings18.allottedTime),
          i18n35.TimeUtilities.millisToString(unsafeEventData["allottedMilliseconds"])
        );
        contentHelper.appendTextRow(i18nString18(UIStrings18.invokedByTimeout), unsafeEventData["timedOut"]);
      }
      case Trace24.Types.Events.Name.REQUEST_IDLE_CALLBACK:
      case Trace24.Types.Events.Name.CANCEL_IDLE_CALLBACK: {
        contentHelper.appendTextRow(i18nString18(UIStrings18.callbackId), unsafeEventData["id"]);
        if (Trace24.Types.Events.isRequestIdleCallback(event)) {
          contentHelper.appendTextRow(
            i18nString18(UIStrings18.requestIdleCallbackTimeout),
            i18n35.TimeUtilities.preciseMillisToString(event.args.data.timeout)
          );
        }
        break;
      }
      case Trace24.Types.Events.Name.EVENT_DISPATCH: {
        contentHelper.appendTextRow(i18nString18(UIStrings18.type), unsafeEventData["type"]);
        break;
      }
      case Trace24.Types.Events.Name.MARK_LCP_CANDIDATE_FOR_SOFT_NAVIGATION:
      // @ts-expect-error Fall-through intended.
      case Trace24.Types.Events.Name.MARK_LCP_CANDIDATE: {
        contentHelper.appendTextRow(i18nString18(UIStrings18.type), String(unsafeEventData["type"]));
        contentHelper.appendTextRow(i18nString18(UIStrings18.size), String(unsafeEventData["size"]));
      }
      case Trace24.Types.Events.Name.MARK_FIRST_PAINT:
      case Trace24.Types.Events.Name.MARK_FCP:
      case Trace24.Types.Events.Name.MARK_SOFT_FCP:
      case Trace24.Types.Events.Name.MARK_LOAD:
      case Trace24.Types.Events.Name.MARK_DOM_CONTENT: {
        const adjustedEventTimeStamp = timeStampForEventAdjustedForClosestNavigationIfPossible(
          event,
          parsedTrace
        );
        contentHelper.appendTextRow(
          i18nString18(UIStrings18.timestamp),
          i18n35.TimeUtilities.preciseMillisToString(adjustedEventTimeStamp, 1)
        );
        if (Trace24.Types.Events.isMarkerEvent(event)) {
          contentHelper.appendElementRow(
            i18nString18(UIStrings18.details),
            _TimelineUIUtils.buildDetailsNodeForMarkerEvents(event)
          );
        }
        break;
      }
      case Trace24.Types.Events.Name.EVENT_TIMING: {
        const detailsNode = await _TimelineUIUtils.buildDetailsNodeForTraceEvent(
          event,
          targetForEvent(parsedTrace, event),
          linkifier,
          isFreshOrEnhanced,
          parsedTrace
        );
        if (detailsNode) {
          contentHelper.appendElementRow(i18nString18(UIStrings18.details), detailsNode);
        }
        if (Trace24.Types.Events.isSyntheticInteraction(event)) {
          const inputDelay = i18n35.TimeUtilities.formatMicroSecondsAsMillisFixed(event.inputDelay);
          const mainThreadTime = i18n35.TimeUtilities.formatMicroSecondsAsMillisFixed(event.mainThreadHandling);
          const presentationDelay = i18n35.TimeUtilities.formatMicroSecondsAsMillisFixed(event.presentationDelay);
          contentHelper.appendTextRow(i18nString18(UIStrings18.interactionID), event.interactionId);
          contentHelper.appendTextRow(i18nString18(UIStrings18.inputDelay), inputDelay);
          contentHelper.appendTextRow(i18nString18(UIStrings18.processingDuration), mainThreadTime);
          contentHelper.appendTextRow(i18nString18(UIStrings18.presentationDelay), presentationDelay);
        }
        break;
      }
      default: {
        const detailsNode = await _TimelineUIUtils.buildDetailsNodeForTraceEvent(
          event,
          targetForEvent(parsedTrace, event),
          linkifier,
          isFreshOrEnhanced,
          parsedTrace
        );
        if (detailsNode) {
          contentHelper.appendElementRow(i18nString18(UIStrings18.details), detailsNode);
        }
        break;
      }
    }
    const relatedNodes = relatedNodesMap?.values() || [];
    for (const relatedNode of relatedNodes) {
      if (relatedNode) {
        const nodeLink = PanelsCommon.DOMLinkifier.Linkifier.instance().linkify(relatedNode);
        contentHelper.appendElementRow(
          relatedNodeLabel || i18nString18(UIStrings18.relatedNode),
          html7`<span>${nodeLink}</span>`
        );
      }
    }
    const preview = previewElementCache.get(event);
    if (preview) {
      contentHelper.addSection(i18nString18(UIStrings18.preview));
      contentHelper.appendElementRow("", preview);
    }
    if (!entityAppended) {
      const originWithEntity = this.getOriginWithEntity(entityMapper, parsedTrace, event);
      if (originWithEntity) {
        contentHelper.appendElementRow(i18nString18(UIStrings18.origin), originWithEntity);
      }
    }
    const hasStackTrace = Boolean(Trace24.Helpers.Trace.getStackTraceTopCallFrameInEventPayload(event));
    if (Trace24.Types.Events.isUserTiming(event) || Trace24.Types.Extensions.isSyntheticExtensionEntry(event) || Trace24.Types.Events.isProfileCall(event) || initiator || initiatorFor || hasStackTrace || parsedTrace?.data.Invalidations.invalidationsForEvent.get(event)) {
      await _TimelineUIUtils.generateCauses(event, contentHelper, parsedTrace);
    }
    if (_TimelineUIUtils.getGetDebugModeEnabled()) {
      _TimelineUIUtils.renderEventJson(event, contentHelper);
    }
    const stats = {};
    const showPieChart = canShowPieChart && _TimelineUIUtils.aggregatedStatsForTraceEvent(stats, parsedTrace, event);
    if (showPieChart) {
      contentHelper.addSection(i18nString18(UIStrings18.aggregatedTime));
      const pieChart = _TimelineUIUtils.generatePieChart(stats, _TimelineUIUtils.eventStyle(event).category, selfTime);
      contentHelper.appendElementRow("", pieChart);
    }
    return contentHelper.fragment;
  }
  static renderEventJson(event, contentHelper) {
    contentHelper.addSection(i18nString18(UIStrings18.traceEvent));
    contentHelper.appendElementRow("eventKey", new Trace24.EventsSerializer.EventsSerializer().keyForEvent(event) ?? "?");
    const eventWithArgsFirst = {
      ...{ args: event.args },
      ...event
    };
    const highlightedJson = _TimelineUIUtils.renderObjectJson(eventWithArgsFirst);
    contentHelper.appendElementRow("", highlightedJson);
  }
  static renderObjectJson(obj) {
    const indentLength = Common11.Settings.Settings.instance().resolve(SDK8.SDKSettings.textEditorIndentSettingDescriptor).get().length;
    const eventStr = JSON.stringify(obj, null, indentLength).slice(0, 1e4).replace(/{\n  /, "{ ");
    const highlightedTokens = CodeHighlighter.CodeHighlighter.create(eventStr, "text/javascript").then((highlighter) => {
      const tokens = [];
      highlighter.highlight((text, style) => {
        const linkified = _TimelineUIUtils.parseStringForLinks(text);
        tokens.push(style ? html7`<span class=${style}>${linkified}</span>` : linkified);
      });
      return tokens;
    });
    return html7`
      <style>@scope to (devtools-widget > *) { ${CodeHighlighter.codeHighlighterStyles} }</style>
      <div class="monospace source-code">${until(highlightedTokens, eventStr)}</div>`;
  }
  static stackTraceFromCallFrames(callFrames) {
    return { callFrames };
  }
  /** This renders a stack trace... and other cool stuff. */
  static async generateCauses(event, contentHelper, parsedTrace) {
    const { startTime } = Trace24.Helpers.Timing.eventTimingsMilliSeconds(event);
    let initiatorStackLabel = i18nString18(UIStrings18.initiatorStackTrace);
    await contentHelper.appendFunctionStackTraceSection(event, parsedTrace);
    switch (event.name) {
      case Trace24.Types.Events.Name.TIMER_FIRE:
        initiatorStackLabel = i18nString18(UIStrings18.timerInstalled);
        break;
      case Trace24.Types.Events.Name.FIRE_ANIMATION_FRAME:
        initiatorStackLabel = i18nString18(UIStrings18.animationFrameRequested);
        break;
      case Trace24.Types.Events.Name.FIRE_IDLE_CALLBACK:
        initiatorStackLabel = i18nString18(UIStrings18.idleCallbackRequested);
        break;
      case Trace24.Types.Events.Name.RECALC_STYLE:
        initiatorStackLabel = i18nString18(UIStrings18.firstInvalidated);
        break;
      case Trace24.Types.Events.Name.LAYOUT:
        initiatorStackLabel = i18nString18(UIStrings18.firstLayoutInvalidation);
        break;
    }
    const initiator = parsedTrace.data.Initiators.eventToInitiator.get(event);
    const initiatorFor = parsedTrace.data.Initiators.initiatorToEvents.get(event);
    const invalidations = parsedTrace.data.Invalidations.invalidationsForEvent.get(event);
    if (initiator) {
      const stackTrace = Trace24.Helpers.Trace.getZeroIndexedStackTraceInEventPayload(initiator);
      if (stackTrace) {
        const isFreshOrEnhanced = Tracing4.FreshRecording.Tracker.instance().recordingIsFreshOrEnhanced(parsedTrace);
        const traceElement = await contentHelper.createChildStackTraceElement(
          _TimelineUIUtils.stackTraceFromCallFrames(stackTrace),
          isFreshOrEnhanced
        );
        contentHelper.appendSectionWithBodyIfExists(initiatorStackLabel, { body: traceElement });
      }
      const link2 = this.createEntryLink(initiator);
      contentHelper.appendElementRow(i18nString18(UIStrings18.initiatedBy), link2);
      const { startTime: initiatorStartTime } = Trace24.Helpers.Timing.eventTimingsMilliSeconds(initiator);
      const delay = startTime - initiatorStartTime;
      contentHelper.appendTextRow(i18nString18(UIStrings18.pendingFor), i18n35.TimeUtilities.preciseMillisToString(delay, 1));
    }
    if (initiatorFor) {
      const links = html7`<div>${initiatorFor.map(
        (initiator2, i) => html7`${this.createEntryLink(initiator2)}${i < initiatorFor.length - 1 ? " " : nothing5}`
      )}</div>`;
      contentHelper.appendElementRow(UIStrings18.initiatorFor, links);
    }
    if (invalidations?.length) {
      const totalInvalidations = parsedTrace.data.Invalidations.invalidationCountForEvent.get(event) ?? 0;
      contentHelper.addSection(i18nString18(UIStrings18.invalidations, { PH1: totalInvalidations }));
      await _TimelineUIUtils.generateInvalidationsList(invalidations, contentHelper);
    }
  }
  static createEntryLink(entry) {
    const traceBoundsState = TraceBounds11.TraceBounds.BoundsManager.instance().state();
    if (!traceBoundsState) {
      console.error("Tried to link to an entry without any traceBoundsState. This should never happen.");
      return html7`<span></span>`;
    }
    const isEntryOutsideBreadcrumb = traceBoundsState.micro.minimapTraceBounds.min > entry.ts + (entry.dur || 0) || traceBoundsState.micro.minimapTraceBounds.max < entry.ts;
    const isEntryHidden = ModificationsManager.activeManager()?.getEntriesFilter().entryIsInvisible(entry);
    let text;
    if (isEntryHidden) {
      text = this.eventTitle(entry) + " " + i18nString18(UIStrings18.entryIsHidden);
    } else if (isEntryOutsideBreadcrumb) {
      text = this.eventTitle(entry) + " " + i18nString18(UIStrings18.outsideBreadcrumbRange);
    } else {
      text = this.eventTitle(entry);
    }
    if (isEntryOutsideBreadcrumb) {
      return html7`<span>${text}</span>`;
    }
    const selectEntry = () => {
      TimelinePanel.instance().select(selectionFromEvent(entry));
    };
    return html7`<button
        type="button"
        class="timeline-link link-style"
        role="link"
        jslog=${VisualLogging6.link("reveal").track({
      click: true
    })}
        @click=${selectEntry}>${text}</button>`;
  }
  static async generateInvalidationsList(invalidations, contentHelper) {
    const { groupedByReason, backendNodeIds } = TimelineComponents4.DetailsView.generateInvalidationsList(invalidations);
    let relatedNodesMap = null;
    const target = SDK8.TargetManager.TargetManager.instance().primaryPageTarget();
    const domModel = target?.model(SDK8.DOMModel.DOMModel);
    if (domModel) {
      relatedNodesMap = await domModel.pushNodesByBackendIdsToFrontend(backendNodeIds);
    }
    Object.keys(groupedByReason).forEach((reason) => {
      _TimelineUIUtils.generateInvalidationsForReason(reason, groupedByReason[reason], relatedNodesMap, contentHelper);
    });
  }
  static generateInvalidationsForReason(reason, invalidations, relatedNodesMap, contentHelper) {
    function nodeForInvalidation(invalidation) {
      return invalidation.args.data.nodeId && relatedNodesMap ? relatedNodesMap.get(invalidation.args.data.nodeId) ?? null : null;
    }
    function createLinkForInvalidationNode(invalidation) {
      const node = nodeForInvalidation(invalidation);
      if (node) {
        return html7`<span>${PanelsCommon.DOMLinkifier.Linkifier.instance().linkify(node)}</span>`;
      }
      if (invalidation.args.data.nodeName) {
        return html7`<span>${invalidation.args.data.nodeName}</span>`;
      }
      return html7`<span>${i18nString18(UIStrings18.UnknownNode)}</span>`;
    }
    const generatedItems = /* @__PURE__ */ new Set();
    for (const invalidation of invalidations) {
      const stackTrace = Trace24.Helpers.Trace.getZeroIndexedStackTraceInEventPayload(invalidation);
      let scriptLink = null;
      const callFrame = stackTrace?.at(0);
      if (callFrame) {
        scriptLink = contentHelper.linkifier()?.maybeLinkifyScriptLocation(
          SDK8.TargetManager.TargetManager.instance().rootTarget(),
          callFrame.scriptId,
          callFrame.url,
          callFrame.lineNumber
        ) || null;
      }
      const niceNodeLink = createLinkForInvalidationNode(invalidation);
      const text = scriptLink ? i18nTemplate(str_18, UIStrings18.invalidationWithCallFrame, { PH1: niceNodeLink, PH2: html7`${scriptLink}` }) : niceNodeLink;
      const node = nodeForInvalidation(invalidation);
      const nodeKey = node ? `node:${node.backendNodeId()}` : `name:${invalidation.args.data.nodeName ?? ""}`;
      const locationKey = scriptLink && callFrame ? `${callFrame.url}:${callFrame.lineNumber}` : "";
      const generatedKey = `${nodeKey} ${locationKey}`;
      if (generatedItems.has(generatedKey)) {
        continue;
      }
      generatedItems.add(generatedKey);
      contentHelper.appendElementRow(reason, text);
    }
  }
  /** Populates the passed object then returns true/false if it makes sense to show the pie chart */
  static aggregatedStatsForTraceEvent(total, parsedTrace, event) {
    const node = parsedTrace.data.Renderer.entryToNode.get(event);
    if (!node) {
      return false;
    }
    if (node.children.length === 0) {
      return false;
    }
    const childNodesToVisit = [...node.children];
    while (childNodesToVisit.length) {
      const childNode = childNodesToVisit.pop();
      if (!childNode) {
        continue;
      }
      const childSelfTime = childNode.selfTime ?? 0;
      if (childSelfTime > 0) {
        const categoryName = _TimelineUIUtils.eventStyle(childNode.entry).category.name;
        total[categoryName] = (total[categoryName] || 0) + childSelfTime;
      }
      childNodesToVisit.push(...childNode.children);
    }
    if (Trace24.Types.Events.isPhaseAsync(event.ph)) {
      let aggregatedTotal = 0;
      for (const categoryName in total) {
        aggregatedTotal += total[categoryName];
      }
      const { startTime, endTime } = Trace24.Helpers.Timing.eventTimingsMicroSeconds(event);
      const deltaInMicro = endTime - startTime;
      total["idle"] = Math.max(0, deltaInMicro - aggregatedTotal);
      return false;
    }
    for (const categoryName in total) {
      const value = total[categoryName];
      total[categoryName] = Trace24.Helpers.Timing.microToMilli(value);
    }
    return true;
  }
  static async buildPicturePreviewContent(parsedTrace, event, target) {
    const snapshotEvent = parsedTrace.data.LayerTree.paintsToSnapshots.get(event);
    if (!snapshotEvent) {
      return null;
    }
    const paintProfilerModel = target.model(SDK8.PaintProfiler.PaintProfilerModel);
    if (!paintProfilerModel) {
      return null;
    }
    const snapshot = await paintProfilerModel.loadSnapshot(snapshotEvent.args.snapshot.skp64);
    if (!snapshot) {
      return null;
    }
    const snapshotWithRect = {
      snapshot,
      rect: snapshotEvent.args.snapshot.params?.layer_rect
    };
    if (!snapshotWithRect) {
      return null;
    }
    const imageURLPromise = snapshotWithRect.snapshot.replay();
    snapshotWithRect.snapshot.release();
    const imageURL = await imageURLPromise;
    if (!imageURL) {
      return null;
    }
    const selectPaintEvent = () => {
      TimelinePanel.instance().select(selectionFromEvent(event));
    };
    return html7`
      <div>
        <style>@scope to (devtools-widget > *) { ${imagePreview_css_default} }</style>
        <button type="button" class="image-preview-container vbox link link-style"
            jslog=${VisualLogging6.action("paint-profiler").track({ click: true })}
            @click=${selectPaintEvent}>
          <img src=${imageURL} alt=${LegacyComponents.ImagePreview.ImagePreview.defaultAltTextForImageURL(imageURL)}>
          <span>${i18nString18(UIStrings18.paintProfiler)}</span>
        </button>
      </div>`;
  }
  /**
   * PerfUI.TimelineOverviewPane positions and dims the markers imperatively,
   * so this still returns a DOM element instead of a template.
   */
  static createEventDivider(event, zeroTime) {
    const eventDivider = document.createElement("div");
    eventDivider.classList.add("resources-event-divider");
    const { startTime: eventStartTime } = Trace24.Helpers.Timing.eventTimingsMilliSeconds(event);
    const startTime = i18n35.TimeUtilities.millisToString(eventStartTime - zeroTime);
    UI10.Tooltip.Tooltip.install(
      eventDivider,
      i18nString18(UIStrings18.sAtS, { PH1: _TimelineUIUtils.eventTitle(event), PH2: startTime })
    );
    const style = _TimelineUIUtils.markerStyleForEvent(event);
    if (style.tall) {
      eventDivider.style.backgroundColor = style.color;
    }
    return eventDivider;
  }
  static visibleEventsFilter() {
    return new Trace24.Extras.TraceFilter.VisibleEventsFilter(Trace24.Styles.visibleTypes());
  }
  static generatePieChart(aggregatedStats, selfCategory, selfTime) {
    let total = 0;
    for (const categoryName in aggregatedStats) {
      total += aggregatedStats[categoryName];
    }
    const slices = [];
    function appendLegendRow(title, value, color) {
      if (!value) {
        return;
      }
      slices.push({ value, color, title });
    }
    if (selfCategory) {
      const selfTimeMilli = Trace24.Helpers.Timing.microToMilli(selfTime || 0);
      if (selfTime) {
        appendLegendRow(
          i18nString18(UIStrings18.sSelf, { PH1: selfCategory.title }),
          selfTimeMilli,
          selfCategory.getCSSValue()
        );
      }
      const categoryTime = aggregatedStats[selfCategory.name];
      const value = categoryTime - (selfTimeMilli || 0);
      if (value > 0) {
        appendLegendRow(
          i18nString18(UIStrings18.sChildren, { PH1: selfCategory.title }),
          value,
          selfCategory.getCSSValue()
        );
      }
    }
    for (const categoryName in Trace24.Styles.getCategoryStyles()) {
      const category = Trace24.Styles.getCategoryStyles()[categoryName];
      if (categoryName === selfCategory?.name) {
        continue;
      }
      appendLegendRow(category.title, aggregatedStats[category.name], category.getCSSValue());
    }
    const pieChartData = {
      chartName: i18nString18(UIStrings18.timeSpentInRendering),
      size: 110,
      formatter: (value) => i18n35.TimeUtilities.preciseMillisToString(value),
      showLegend: true,
      total,
      slices
    };
    return html7`
      <div class="timeline-details-view-pie-chart-wrapper hbox">
        <div class="vbox">
          <devtools-perf-piechart .data=${pieChartData}></devtools-perf-piechart>
        </div>
      </div>`;
  }
  static generateDetailsContentForFrame(frame, filmStrip, filmStripFrame) {
    const contentHelper = new TimelineDetailsContentHelper(null, null);
    contentHelper.addSection(i18nString18(UIStrings18.frame));
    const duration = _TimelineUIUtils.frameDuration(frame);
    contentHelper.appendElementRow(i18nString18(UIStrings18.duration), duration);
    if (filmStrip && filmStripFrame) {
      const uri = Trace24.Handlers.ModelHandlers.Screenshots.screenshotImageDataUri(filmStripFrame.screenshotEvent);
      const screenshot = UI10.UIUtils.loadImage(uri).then((image) => image ? html7`<img src=${uri} alt="">` : nothing5);
      const filmStripPreview = html7`
        <button type="button" class="timeline-filmstrip-preview"
            aria-label=${i18nString18(UIStrings18.preview)}
            jslog=${VisualLogging6.action("preview").track({ click: true })}
            @click=${frameClicked.bind(null, filmStrip, filmStripFrame)}>${until(screenshot, nothing5)}</button>`;
      contentHelper.appendElementRow("", filmStripPreview);
    }
    function frameClicked(filmStrip2, filmStripFrame2) {
      PerfUI12.FilmStripView.Dialog.fromFilmStrip(filmStrip2, filmStripFrame2.index);
    }
    return contentHelper.fragment;
  }
  static frameDuration(frame) {
    const offsetMilli = Trace24.Helpers.Timing.microToMilli(frame.startTimeOffset);
    const durationMilli = Trace24.Helpers.Timing.microToMilli(Trace24.Types.Timing.Micro(frame.endTime - frame.startTime));
    const durationText = i18nString18(UIStrings18.sAtSParentheses, {
      PH1: i18n35.TimeUtilities.millisToString(durationMilli, true),
      PH2: i18n35.TimeUtilities.millisToString(offsetMilli, true)
    });
    return html7`<span>${durationText}</span>`;
  }
  static quadWidth(quad) {
    return Math.round(Math.sqrt(Math.pow(quad[0] - quad[2], 2) + Math.pow(quad[1] - quad[3], 2)));
  }
  static quadHeight(quad) {
    return Math.round(Math.sqrt(Math.pow(quad[0] - quad[6], 2) + Math.pow(quad[1] - quad[7], 2)));
  }
  static eventDispatchDesciptors() {
    if (eventDispatchDesciptors) {
      return eventDispatchDesciptors;
    }
    const lightOrange = "hsl(40,100%,80%)";
    const orange = "hsl(40,100%,50%)";
    const green = "hsl(90,100%,40%)";
    const purple = "hsl(256,100%,75%)";
    eventDispatchDesciptors = [
      new EventDispatchTypeDescriptor(
        1,
        lightOrange,
        ["mousemove", "mouseenter", "mouseleave", "mouseout", "mouseover"]
      ),
      new EventDispatchTypeDescriptor(
        1,
        lightOrange,
        ["pointerover", "pointerout", "pointerenter", "pointerleave", "pointermove"]
      ),
      new EventDispatchTypeDescriptor(2, green, ["wheel"]),
      new EventDispatchTypeDescriptor(3, orange, ["click", "mousedown", "mouseup"]),
      new EventDispatchTypeDescriptor(3, orange, ["touchstart", "touchend", "touchmove", "touchcancel"]),
      new EventDispatchTypeDescriptor(
        3,
        orange,
        ["pointerdown", "pointerup", "pointercancel", "gotpointercapture", "lostpointercapture"]
      ),
      new EventDispatchTypeDescriptor(3, purple, ["keydown", "keyup", "keypress"])
    ];
    return eventDispatchDesciptors;
  }
  static markerStyleForEvent(event) {
    const tallMarkerDashStyle = [6, 4];
    const title = _TimelineUIUtils.eventTitle(event);
    if (event.name !== Trace24.Types.Events.Name.NAVIGATION_START && (Trace24.Helpers.Trace.eventHasCategory(event, Trace24.Types.Events.Categories.Console) || Trace24.Helpers.Trace.eventHasCategory(event, Trace24.Types.Events.Categories.UserTiming))) {
      return {
        title,
        dashStyle: tallMarkerDashStyle,
        lineWidth: 0.5,
        color: Trace24.Helpers.Trace.eventHasCategory(event, Trace24.Types.Events.Categories.Console) ? "purple" : "orange",
        tall: false,
        lowPriority: false
      };
    }
    let tall = false;
    let color = "grey";
    switch (event.name) {
      case Trace24.Types.Events.Name.NAVIGATION_START:
        color = "var(--color-text-primary)";
        tall = true;
        break;
      case Trace24.Types.Events.Name.SOFT_NAVIGATION_START:
        color = "var(--color-text-primary)";
        tall = true;
        break;
      case Trace24.Types.Events.Name.FRAME_STARTED_LOADING:
        color = "green";
        tall = true;
        break;
      case Trace24.Types.Events.Name.MARK_DOM_CONTENT:
        color = "var(--color-text-disabled)";
        tall = true;
        break;
      case Trace24.Types.Events.Name.MARK_LOAD:
        color = "var(--color-text-disabled)";
        tall = true;
        break;
      case Trace24.Types.Events.Name.MARK_FIRST_PAINT:
        color = "#228847";
        tall = true;
        break;
      case Trace24.Types.Events.Name.MARK_FCP:
      case Trace24.Types.Events.Name.MARK_SOFT_FCP:
        color = "var(--sys-color-green-bright)";
        tall = true;
        break;
      case Trace24.Types.Events.Name.MARK_LCP_CANDIDATE_FOR_SOFT_NAVIGATION:
      case Trace24.Types.Events.Name.MARK_LCP_CANDIDATE:
        color = "var(--sys-color-green)";
        tall = true;
        break;
      case Trace24.Types.Events.Name.TIME_STAMP:
        color = "orange";
        break;
    }
    return {
      title,
      dashStyle: tallMarkerDashStyle,
      lineWidth: 0.5,
      color,
      tall,
      lowPriority: false
    };
  }
  static colorForId(id) {
    if (!colorGenerator) {
      colorGenerator = new Common11.Color.Generator(
        {
          min: 30,
          max: 330
        },
        {
          min: 50,
          max: 80,
          count: 3
        },
        85
      );
      colorGenerator.setColorForID("", "#f2ecdc");
    }
    return colorGenerator.colorForID(id);
  }
  static displayNameForFrame(frame, trimAt = 80) {
    const url = frame.url;
    return Common11.ParsedURL.schemeIs(url, "about:") ? `"${Platform12.StringUtilities.trimMiddle(frame.name, trimAt)}"` : frame.url.slice(0, trimAt);
  }
  static getOriginWithEntity(entityMapper, parsedTrace, event) {
    const resolvedURL = SourceMapsResolver5.SourceMapsResolver.resolvedURLForEntry(
      parsedTrace,
      event,
      Workspace3.Workspace.WorkspaceImpl.instance()
    );
    if (!resolvedURL) {
      return null;
    }
    const parsedUrl = URL.parse(resolvedURL);
    if (!parsedUrl) {
      return null;
    }
    const entity = entityMapper?.entityForEvent(event) ?? null;
    if (!entity) {
      return null;
    }
    const originWithEntity = Utils3.Helpers.formatOriginWithEntity(parsedUrl, entity, true);
    return originWithEntity;
  }
};
var previewElementCache = /* @__PURE__ */ new WeakMap();
var EventDispatchTypeDescriptor = class {
  priority;
  color;
  eventTypes;
  constructor(priority, color, eventTypes) {
    this.priority = priority;
    this.color = color;
    this.eventTypes = eventTypes;
  }
};
function stripScriptIds(stackTrace) {
  const callFrames = stackTrace.callFrames.map((frame) => ({
    ...frame,
    scriptId: ""
  }));
  const parent = stackTrace.parent ? stripScriptIds(stackTrace.parent) : void 0;
  return {
    ...stackTrace,
    callFrames,
    parent
  };
}
function renderDetailsRow(row) {
  switch (row.type) {
    case "text":
      return html7`
        <div class="timeline-details-view-row" jslog=${VisualLogging6.item("detail-row")}>
          <div class="timeline-details-view-row-title">${row.title}</div>
          <div class="timeline-details-view-row-value">${row.value}</div>
        </div>`;
    // clang-format on
    case "element": {
      const classes = {
        "timeline-details-view-row": true,
        "timeline-details-warning": row.isWarning,
        "timeline-details-stack-values": row.isStacked
      };
      return html7`
        <div class=${classMap2(classes)} jslog=${VisualLogging6.item("detail-row")} data-row-title=${row.title}>
          <div class="timeline-details-view-row-title">${row.title}</div>
          <div class="timeline-details-view-row-value">${row.value}</div>
        </div>`;
    }
    case "body":
      return row.body;
    default:
      Platform12.assertNever(row, `Unknown details row: ${JSON.stringify(row)}`);
  }
}
var DEFAULT_VIEW5 = (input, _output, target) => {
  render7(html7`${input.sections.map((section4) => html7`
    <div class="timeline-details-view-block" jslog=${VisualLogging6.section("timeline.event-details")}>
      ${section4.title ? html7`
        <div class="timeline-details-chip-title">
          ${section4.swatchColor ? html7`
            <div style=${styleMap3({ "background-color": section4.swatchColor })}></div>` : nothing5}
          ${section4.onRevealEntry ? html7`
            <button type="button" class="timeline-details-chip-title-reveal-entry"
                jslog=${VisualLogging6.action("reveal").track({ click: true })}
                @click=${section4.onRevealEntry}>${section4.title}</button>` : html7`<span>${section4.title}</span>`}
        </div>` : nothing5}
      <div class="vbox timeline-details-chip-body">${section4.rows.map(renderDetailsRow)}</div>
    </div>`)}`, target);
};
var STACK_TRACE_PREVIEW_OPTIONS = {
  tabStops: true,
  showColumnNumber: true
};
var TimelineDetailsContentHelper = class {
  #view;
  #linkifier;
  #target;
  #sections = [];
  #currentSection = { title: "", rows: [] };
  constructor(target, linkifier, view = DEFAULT_VIEW5) {
    this.#linkifier = linkifier;
    this.#target = target;
    this.#view = view;
    this.#sections.push(this.#currentSection);
  }
  get fragment() {
    const fragment = document.createDocumentFragment();
    this.#view({ sections: this.#sections }, void 0, fragment);
    return fragment;
  }
  addSection(title, swatchColor, event) {
    const section4 = {
      title,
      swatchColor,
      onRevealEntry: event ? () => TimelinePanel.instance().zoomEvent(event) : void 0,
      rows: []
    };
    if (this.#currentSection.rows.length) {
      this.#sections.push(section4);
    } else {
      this.#sections[this.#sections.length - 1] = section4;
    }
    this.#currentSection = section4;
  }
  /**
   * Creates a new section, but only if the provided `body` template is present,
   * otherwise it does nothing.
   */
  appendSectionWithBodyIfExists(title, options) {
    if (!options.body) {
      return;
    }
    this.addSection(title, options.swatchColor, options.event);
    this.#currentSection.rows.push({ type: "body", body: options.body });
  }
  /**
   * Generates a stack trace for the given event. If there is no stack data,
   * nothing is appended; you can safely call this without fearing that it will
   * create an empty section.
   */
  async appendFunctionStackTraceSection(event, parsedTrace) {
    const stackTraceForEvent = Trace24.Extras.StackTraceForEvent.get(event, parsedTrace.data);
    if (!stackTraceForEvent) {
      return;
    }
    const isFreshOrEnhanced = Tracing4.FreshRecording.Tracker.instance().recordingIsFreshOrEnhanced(parsedTrace);
    const traceElement = await this.createChildStackTraceElement(stackTraceForEvent, isFreshOrEnhanced);
    this.appendSectionWithBodyIfExists(i18nString18(UIStrings18.functionStack), { body: traceElement });
  }
  linkifier() {
    return this.#linkifier;
  }
  appendTextRow(title, value) {
    this.#currentSection.rows.push({ type: "text", title, value: value.toString() });
  }
  /**
   * `content` can be a DOM node created by a legacy rendering engine (such as
   * the Linkifier or ImagePreview); it is embedded into the row as-is.
   */
  appendElementRow(title, content, isWarning = false, isStacked = false) {
    const value = content instanceof Node ? html7`${content}` : content || "";
    this.#currentSection.rows.push({ type: "element", title, value, isWarning, isStacked });
  }
  appendLocationRow(title, url, startLine, startColumn, text, omitOrigin) {
    if (!this.#linkifier) {
      return;
    }
    const options = {
      tabStop: true,
      columnNumber: startColumn,
      showColumnNumber: true,
      text,
      omitOrigin
    };
    const link2 = this.#linkifier.maybeLinkifyScriptLocation(
      this.#target,
      null,
      url,
      startLine,
      options
    );
    if (!link2) {
      return;
    }
    this.appendElementRow(title, link2);
  }
  appendLocationRange(title, url, startLine, endLine) {
    if (!this.#linkifier || !this.#target) {
      return;
    }
    const link2 = this.#linkifier.maybeLinkifyScriptLocation(this.#target, null, url, startLine, { tabStop: true });
    if (!link2) {
      return;
    }
    const range = Platform12.StringUtilities.sprintf(" [%s\u2026%s]", startLine + 1, (endLine || 0) + 1 || "");
    this.appendElementRow(title, html7`<span>${link2}${range}</span>`);
  }
  /**
   * Creates a stack trace template for the given trace, but checks if it
   * contains any entries, and discards it if it's empty.
   */
  async createChildStackTraceElement(runtimeStackTrace, isFreshOrEnhanced) {
    const targetManager = SDK8.TargetManager.TargetManager.instance();
    const target = this.#target ?? targetManager.primaryPageTarget() ?? targetManager.rootTarget();
    if (!target) {
      return null;
    }
    const stackTraceToUse = isFreshOrEnhanced ? runtimeStackTrace : stripScriptIds(runtimeStackTrace);
    const stackTrace = await Bindings3.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance().createStackTraceFromProtocolRuntime(
      stackTraceToUse,
      target
    );
    const { syncFragment, asyncFragments } = stackTrace;
    if (!syncFragment.frames.length && !asyncFragments.some((fragment) => fragment.frames.length)) {
      return null;
    }
    return html7`
      <div class="timeline-details-view-row timeline-details-stack-values" jslog=${VisualLogging6.item("detail-row")}>
        ${widget3(LegacyComponents.JSPresentationUtils.StackTracePreviewContent, {
      options: STACK_TRACE_PREVIEW_OPTIONS,
      stackTrace
    })}
      </div>`;
  }
};
function timeStampForEventAdjustedForClosestNavigationIfPossible(event, parsedTrace) {
  if (!parsedTrace) {
    const { startTime } = Trace24.Helpers.Timing.eventTimingsMilliSeconds(event);
    return startTime;
  }
  const time = Trace24.Helpers.Timing.timeStampForEventAdjustedByClosestNavigation(
    event,
    parsedTrace.data.Meta.traceBounds,
    parsedTrace.data.Meta.navigationsByNavigationId,
    parsedTrace.data.Meta.softNavigationsById,
    parsedTrace.data.Meta.navigationsByFrameId
  );
  return Trace24.Helpers.Timing.microToMilli(time);
}
function isMarkerEvent(parsedTrace, event) {
  const { Name: Name9 } = Trace24.Types.Events;
  if (event.name === Name9.TIME_STAMP || event.name === Name9.NAVIGATION_START || event.name === Name9.SOFT_NAVIGATION_START) {
    return true;
  }
  if (Trace24.Types.Events.isAnyFirstContentfulPaint(event) || Trace24.Types.Events.isFirstPaint(event)) {
    return event.args.frame === parsedTrace.data.Meta.mainFrameId;
  }
  if (Trace24.Types.Events.isMarkDOMContent(event) || Trace24.Types.Events.isMarkLoad(event) || Trace24.Types.Events.isAnyLargestContentfulPaintCandidate(event)) {
    if (!event.args.data) {
      return false;
    }
    const { isOutermostMainFrame, isMainFrame } = event.args.data;
    if (typeof isOutermostMainFrame !== "undefined") {
      return isOutermostMainFrame;
    }
    return Boolean(isMainFrame);
  }
  return false;
}
function getEventSelfTime(event, parsedTrace) {
  const mapToUse = Trace24.Types.Extensions.isSyntheticExtensionEntry(event) ? parsedTrace.data.ExtensionTraceData.entryToNode : parsedTrace.data.Renderer.entryToNode;
  const selfTime = mapToUse.get(event)?.selfTime;
  return selfTime ? selfTime : Trace24.Types.Timing.Micro(0);
}

// ../../front_end/panels/timeline/TimelineFilters.ts
var IsLong = class extends Trace25.Extras.TraceFilter.TraceFilter {
  #minimumRecordDurationMilli = Trace25.Types.Timing.Milli(0);
  setMinimumRecordDuration(value) {
    this.#minimumRecordDurationMilli = value;
  }
  accept(event) {
    const { duration } = Trace25.Helpers.Timing.eventTimingsMilliSeconds(event);
    return duration >= this.#minimumRecordDurationMilli;
  }
};
var Category = class extends Trace25.Extras.TraceFilter.TraceFilter {
  accept(event) {
    return !TimelineUIUtils.eventStyle(event).category.hidden;
  }
};
var TimelineRegExp = class extends Trace25.Extras.TraceFilter.TraceFilter {
  #regExp;
  constructor(regExp) {
    super();
    this.setRegExp(regExp || null);
  }
  setRegExp(regExp) {
    this.#regExp = regExp;
  }
  regExp() {
    return this.#regExp;
  }
  accept(event, handlerData) {
    return !this.#regExp || TimelineUIUtils.testContentMatching(event, this.#regExp, handlerData);
  }
};

// ../../front_end/panels/timeline/TimelineTreeView.ts
var TimelineTreeView_exports = {};
__export(TimelineTreeView_exports, {
  AggregatedTimelineTreeView: () => AggregatedTimelineTreeView,
  BottomUpTimelineTreeView: () => BottomUpTimelineTreeView,
  CallTreeTimelineTreeView: () => CallTreeTimelineTreeView,
  CellKind: () => CellKind,
  DEFAULT_VIEW: () => DEFAULT_VIEW6,
  GRID_ROW_VIEW: () => GRID_ROW_VIEW,
  GridNode: () => GridNode,
  TimelineTreeView: () => TimelineTreeView,
  TreeGridNode: () => TreeGridNode,
  nameCellViewInput: () => nameCellViewInput,
  valueCellViewInput: () => valueCellViewInput
});
import "../../ui/legacy/legacy.js";
import * as Common12 from "../../core/common/common.js";
import * as i18n37 from "../../core/i18n/i18n.js";
import * as Platform13 from "../../core/platform/platform.js";
import * as Trace26 from "../../models/trace/trace.js";
import * as Tracing5 from "../../services/tracing/tracing.js";
import * as Buttons4 from "../../ui/components/buttons/buttons.js";
import * as DataGrid from "../../ui/legacy/components/data_grid/data_grid.js";
import * as Components2 from "../../ui/legacy/components/utils/utils.js";
import * as UI11 from "../../ui/legacy/legacy.js";
import * as ThemeSupport17 from "../../ui/legacy/theme_support/theme_support.js";
import { Directives as Directives6, html as html8, nothing as nothing6, render as render8 } from "../../ui/lit/lit.js";
import * as VisualLogging7 from "../../ui/visual_logging/visual_logging.js";
import * as Extensions4 from "./extensions/extensions.js";

// gen/front_end/panels/timeline/timelineDetailsView.css.js
var timelineDetailsView_css_default = `/*
 * Copyright 2025 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */
@scope to (devtools-widget > *) {
  .timeline-details {
    vertical-align: top;
  }

  .timeline-details-view {
    color: var(--sys-color-on-surface);
    overflow: hidden;
  }

  .timeline-details-view-body {
    flex: auto;
    overflow: auto;
    position: relative;
    background-color: var(--sys-color-cdt-base-container);
    user-select: text;
  }

  .timeline-details-view-block {
    flex: none;
    display: flex;
    background-color: var(--sys-color-cdt-base-container);
    flex-direction: column;
    padding-bottom: 5px;
    border-bottom: var(--sys-size-1) solid var(--sys-color-divider);
  }

  .timeline-details-view-row {
    padding-left: 10px;
    min-height: var(--sys-size-9);
    line-height: var(--sys-typescale-body4-line-height); /* Vertically center text within row, important for background-color rows like .timeline-details-warning */
  }

  .timeline-details-view-block .timeline-details-stack-values {
    flex-direction: column !important; /* stylelint-disable-line declaration-no-important */
  }

  .timeline-details-chip-title {
    font-size: var(--sys-typescale-body4-size);
    padding: var(--sys-size-5);
    display: flex;
    align-items: center;
  }

  button.timeline-details-chip-title-reveal-entry {
    background: none;
    border: none;
    padding: 0;
    font: inherit;
    color: inherit;
  }

  .timeline-details-chip-title-reveal-entry:hover {
    background: var(--sys-color-state-hover-on-subtle);
    cursor: pointer;
  }

  /* This is the coloured box that shows next to the event name */
  .timeline-details-chip-title > div {
    width: var(--sys-size-7);
    height: var(--sys-size-7);
    border: var(--sys-size-1) solid var(--sys-color-divider);
    display: inline-block;
    margin-right: var(--sys-size-3);
    content: " ";
  }

  .timeline-details-view-row-title:not(:empty) {
    color: var(--sys-color-token-subtle);
    overflow: hidden;
    padding-right: 10px;
    display: inline-block;
    vertical-align: top;
  }

  .timeline-details-warning {
    background-color: var(--sys-color-surface-error);
  }

  .timeline-details-warning .timeline-details-view-row-title {
    color: var(--sys-color-error);
  }

  .timeline-details-view-row-value {
    display: inline-block;
    user-select: text;
    text-overflow: ellipsis;
    overflow: visible;
  }

  .timeline-details-warning .timeline-details-view-row-value {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .timeline-details-view-pie-chart-wrapper {
    margin: var(--sys-size-3) 0;
  }
}

/*# sourceURL=${import.meta.resolve("./timelineDetailsView.css")} */`;

// gen/front_end/panels/timeline/timelineTreeView.css.js
var timelineTreeView_css_default = `/*
 * Copyright 2025 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */
.timeline-tree-view {
  display: flex;
  overflow: hidden;
}

.timeline-tree-view devtools-toolbar {
  background-color: var(--sys-color-cdt-base-container);
  border-bottom: var(--sys-size-1) solid var(--sys-color-divider);
}

.timeline-tree-view .data-grid,
.timeline-tree-view devtools-data-grid {
  flex: auto;
}

:is(.timeline-tree-view, :host) .data-grid .data-container {
  overflow: scroll;
}

:is(.timeline-tree-view, :host) .data-grid.data-grid-fits-viewport .corner {
  display: table-cell;
}

:is(.timeline-tree-view, :host) .data-grid table.data {
  width: max-content;
  background: var(--sys-color-cdt-base-container);
}

:is(.timeline-tree-view, :host) .data-grid .odd {
  background-color: var(--sys-color-surface1);
}

:is(.timeline-tree-view, :host) .data-grid tr:hover td:not(.bottom-filler-td) {
  background-color: var(--sys-color-state-hover-on-subtle);
}

:is(.timeline-tree-view, :host) .data-grid td.numeric-column {
  text-align: right;
  position: relative;
}

:is(.timeline-tree-view, :host) .data-grid td.activity-column {
  padding-left: 0;

  &::before {
    mask-position: center;
    mask-repeat: no-repeat;
    width: var(--sys-size-9);
    height: calc(var(--sys-size-9) - 2 * var(--sys-size-1)); /* Row height minus top and bottom cell padding */
    margin: 0 calc(-1 * var(--sys-size-2)) 0 0;
    top: 0;
  }
}

:is(.timeline-tree-view, :host) .data-grid div.background-bar-text {
  position: relative;
  z-index: 1;
}

:is(.timeline-tree-view, :host) .data-grid span.percent-column {
  color: var(--sys-color-token-subtle);
  width: var(--sys-size-16);
  display: inline-block;
}

:is(.timeline-tree-view, :host) .data-grid tr.selected span {
  color: inherit;
}

:is(.timeline-tree-view, :host) .data-grid tr.selected {
  background-color: var(--sys-color-tonal-container);
}

/* The row of the event that is hovered in the flame chart. */
:is(.timeline-tree-view, :host) .data-grid tr.data-grid-data-grid-node.highlighted {
  background-color: var(--sys-color-yellow-container);
}

:is(.timeline-tree-view, :host) .data-grid .name-container {
  display: flex;
  align-items: center;
}

:is(.timeline-tree-view, :host) .data-grid .name-container .activity-icon {
  width: var(--sys-size-6);
  height: var(--sys-size-6);
  border: var(--sys-size-1) solid var(--divider-line);
}

:is(.timeline-tree-view, :host) .data-grid .name-container .activity-icon-container {
  margin-right: var(--sys-size-3);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  width: var(--sys-size-8);
  height: var(--sys-size-8);
  overflow: hidden;
}

:is(.timeline-tree-view, :host) .data-grid .name-container .activity-link {
  flex: auto;
  overflow: hidden;
  text-overflow: ellipsis;
  margin-left: var(--sys-size-4);
}

:is(.timeline-tree-view, :host) .data-grid .background-bar-container {
  position: absolute;
  /* Small gap on the left side so the first row (which has a 100% width bar, has a distinguishable bar */
  inset: 0 0 0 var(--sys-size-2);
}

:is(.timeline-tree-view, :host) .data-grid .background-bar {
  top: 0;
  bottom: var(--sys-size-2);
  background-color: var(--sys-color-surface-yellow);
  border-bottom: var(--sys-size-1) solid var(--sys-color-yellow-outline);
  position: absolute;
  right: 0;
}

:is(.timeline-tree-view, :host) .data-grid .selected .background-bar {
  background-color: var(--app-color-selected-progress-bar);
  border-bottom: var(--sys-size-1) solid var(--app-border-selected-progress-bar);
}

@media (forced-colors: active) {
  :is(.timeline-tree-view, :host) .data-grid .name-container .activity-icon {
    forced-color-adjust: none;
  }

  :is(.timeline-tree-view, :host) .data-grid tr.selected span.percent-column,
  :is(.timeline-tree-view, :host) .data-grid tr.selected div.background-bar-text span,
  :is(.timeline-tree-view, :host) .data-grid tr.selected .name-container .activity-link .devtools-link .timeline-link {
    color: HighlightText;
  }

  :is(.timeline-tree-view, :host) .data-grid .background-bar,
  :is(.timeline-tree-view, :host) .data-grid tr:hover td:not(.bottom-filler-td) {
    background-color: transparent;
  }

  :is(.timeline-tree-view, :host) .data-grid tr.selected .background-bar {
    background-color: transparent;
    border-bottom-color: HighlightText;
  }
}

/*# sourceURL=${import.meta.resolve("./timelineTreeView.css")} */`;

// ../../front_end/panels/timeline/TimelineTreeView.ts
var UIStrings19 = {
  /**
   * @description Data grid name for timeline tree view tables in the
   * Performance panel.
   */
  performance: "Performance",
  /**
   * @description Column header for self time in timeline tree views.
   */
  selfTime: "Self time",
  /**
   * @description Column header for total time in timeline tree views.
   */
  totalTime: "Total time",
  /**
   * @description Column header for the activity name in timeline tree views.
   */
  activity: "Activity",
  /**
   * @description Banner message shown when no tree item is selected for details
   * in the Performance panel.
   */
  selectItemForDetails: "Select item for details",
  /**
   * @description Percentage format in timeline tree views.
   * @example {20} PH1
   */
  percentPlaceholder: "{PH1}\xA0%",
  /**
   * @description Row label for Chrome extensions overhead in timeline tree
   * views.
   */
  chromeExtensionsOverhead: "[`Chrome` extensions overhead]",
  /**
   * @description Row label for V8 runtime overhead in timeline tree views.
   */
  vRuntime: "[`V8` runtime]",
  /**
   * @description Row label for unattributed activity in timeline tree views.
   */
  unattributed: "[unattributed]",
  /**
   * @description Label for the main frame page in grouping options.
   */
  page: "Page",
  /**
   * @description Option in the grouping dropdown for no grouping in timeline
   * tree views.
   */
  noGrouping: "No grouping",
  /**
   * @description Option in the grouping dropdown to group by activity in
   * timeline tree views.
   */
  groupByActivity: "Group by activity",
  /**
   * @description Option in the grouping dropdown to group by category in
   * timeline tree views.
   */
  groupByCategory: "Group by category",
  /**
   * @description Option in the grouping dropdown to group by domain in timeline
   * tree views.
   */
  groupByDomain: "Group by domain",
  /**
   * @description Option in the grouping dropdown to group by frame in timeline
   * tree views.
   */
  groupByFrame: "Group by frame",
  /**
   * @description Option in the grouping dropdown to group by subdomain in
   * timeline tree views.
   */
  groupBySubdomain: "Group by subdomain",
  /**
   * @description Option in the grouping dropdown to group by URL in timeline
   * tree views.
   */
  groupByUrl: "Group by URL",
  /**
   * @description Option in the grouping dropdown to group by third parties in
   * timeline tree views.
   */
  groupByThirdParties: "Group by 3rd parties",
  /**
   * @description Accessible label for the grouping dropdown in timeline tree
   * views.
   */
  groupBy: "Group by",
  /**
   * @description Title for the heaviest stack sidebar in timeline tree views.
   */
  heaviestStack: "Heaviest stack",
  /**
   * @description Tooltip for the button to show the heaviest stack sidebar in
   * timeline tree views.
   */
  showHeaviestStack: "Show heaviest stack",
  /**
   * @description Tooltip for the button to hide the heaviest stack sidebar in
   * timeline tree views.
   */
  hideHeaviestStack: "Hide heaviest stack",
  /**
   * @description Screen reader announcement when the heaviest stack sidebar is
   * shown in the Performance panel.
   */
  heaviestStackShown: "Heaviest stack sidebar shown",
  /**
   * @description Screen reader announcement when the heaviest stack sidebar is
   * hidden in the Performance panel.
   */
  heaviestStackHidden: "Heaviest stack sidebar hidden",
  /**
   * @description Data grid name for heaviest stack tables in the Performance
   * panel.
   */
  timelineStack: "Timeline stack",
  /**
   * @description Tooltip for the match case search button in timeline tree
   * views.
   */
  matchCase: "Match case",
  /**
   * @description Tooltip for the regular expression search button in timeline
   * tree views.
   */
  useRegularExpression: "Use regular expression",
  /**
   * @description Tooltip for the match whole word search button in timeline
   * tree views.
   */
  matchWholeWord: "Match whole word",
  /**
   * @description Tooltip for the button to switch to the bottom-up view in
   * timeline tree views.
   */
  bottomUp: "Bottom-up",
  /**
   * @description Accessible label for the button to switch to the bottom-up
   * view in timeline tree views.
   */
  viewBottomUp: "View bottom-up",
  /**
   * @description Badge text for a 1st party entity in timeline tree views.
   */
  firstParty: "1st party",
  /**
   * @description Badge text for an extension entity in timeline tree views.
   */
  extension: "Extension",
  /**
   * @description Accessible text indicating the depth level of a row in a hierarchical datagrid.
   * @example {1} PH1
   */
  levelS: "Level {PH1}"
};
var str_19 = i18n37.i18n.registerUIStrings("panels/timeline/TimelineTreeView.ts", UIStrings19);
var i18nString19 = i18n37.i18n.getLocalizedString.bind(void 0, str_19);
var TimelineTreeViewBase = Common12.ObjectWrapper.eventMixin(
  UI11.Widget.VBox
);
var { widget: widget4 } = UI11.Widget;
function renderDetailsPlaceholder() {
  return html8`<div class="empty-state">${i18nString19(UIStrings19.selectItemForDetails)}</div>`;
}
function renderGroupBySelect({ options, selected, settingName, onChange }) {
  const selectedLabel = options.find((option) => option.value === selected)?.label ?? options[0].label;
  return html8`<select
      title=${selectedLabel}
      aria-label=${i18nString19(UIStrings19.groupBy)}
      jslog=${VisualLogging7.dropDown().track({ change: true }).context(settingName)}
      @change=${(event) => onChange(event.target.value)}>
    ${options.map(({ label, value }) => html8`
      <option value=${value} .selected=${value === selected}
          jslog=${VisualLogging7.item(Platform13.StringUtilities.toKebabCase(value)).track({ click: true })}>
        ${label}
      </option>`)}
  </select>`;
}
function renderToolbarToggle({ title, iconName, toggled, onToggle }) {
  return html8`<devtools-button class="toolbar-button"
      jslog=${VisualLogging7.toggle().track({ click: true }).context(iconName)}
      .data=${{
    variant: Buttons4.Button.Variant.ICON_TOGGLE,
    iconName,
    toggledIconName: iconName,
    toggleType: Buttons4.Button.ToggleType.PRIMARY,
    toggled,
    title,
    accessibleLabel: title
  }}
      @click=${onToggle}></devtools-button>`;
}
var DEFAULT_VIEW6 = (input, _output, target) => {
  const dataGrid = widget4(DataGrid.DataGrid.DataGridWidget, { dataGrid: input.dataGrid });
  const sidebarGlyph = input.detailsSidebarVisible ? "right-panel-close" : "right-panel-open";
  const sidebarTitle = input.detailsSidebarVisible ? i18nString19(UIStrings19.hideHeaviestStack) : i18nString19(UIStrings19.showHeaviestStack);
  render8(
    input.showing === false ? nothing6 : html8`
    <style>${timelineTreeView_css_default}</style>
    <style>${timelineDetailsView_css_default}</style>
    ${input.compactMode ? dataGrid : html8`
      <devtools-split-view direction="column" sidebar-position="second"
          name="timeline-tree-view-details-split-widget"
          show=${input.detailsSidebarVisible ? "both" : "main"}>
        <div slot="main" class="vbox flex-auto">
          <devtools-toolbar jslog=${VisualLogging7.toolbar()} wrappable>
            ${input.showFilterControls ? html8`
              ${renderToolbarToggle({
      title: i18nString19(UIStrings19.matchCase),
      iconName: "match-case",
      toggled: input.matchCase,
      onToggle: input.onMatchCaseToggled
    })}
              ${renderToolbarToggle({
      title: i18nString19(UIStrings19.useRegularExpression),
      iconName: "regular-expression",
      toggled: input.regex,
      onToggle: input.onRegexToggled
    })}
              ${renderToolbarToggle({
      title: i18nString19(UIStrings19.matchWholeWord),
      iconName: "match-whole-word",
      toggled: input.wholeWord,
      onToggle: input.onWholeWordToggled
    })}
              <devtools-toolbar-input type="filter"
                  .value=${input.textFilterValue}
                  @change=${(event) => input.onTextFilterChanged(event.detail)}>
              </devtools-toolbar-input>` : nothing6}
            ${input.groupBy ? renderGroupBySelect(input.groupBy) : nothing6}
            ${input.toolbarItems}
            ${input.showDetailsSidebarToggle ? html8`
              <div class="toolbar-spacer"></div>
              <devtools-button class="toolbar-button"
                  jslog=${VisualLogging7.toggleSubpane("sidebar").track({ click: true })}
                  .data=${{
      variant: Buttons4.Button.Variant.ICON,
      iconName: sidebarGlyph,
      title: sidebarTitle,
      accessibleLabel: sidebarTitle
    }}
                  @click=${input.onDetailsSidebarToggled}></devtools-button>` : nothing6}
          </devtools-toolbar>
          ${dataGrid}
        </div>
        <div slot="sidebar" class="vbox flex-auto timeline-details-view timeline-details-view-body">
          ${input.details ?? renderDetailsPlaceholder()}
        </div>
      </devtools-split-view>`}`,
    target,
    { container: { classes: input.showing === false ? [] : ["timeline-tree-view"], attributes: { jslog: input.jslog } } }
  );
};
var { classMap: classMap3, ifDefined: ifDefined3, repeat: repeat2, styleMap: styleMap4 } = Directives6;
var CellKind = /* @__PURE__ */ ((CellKind2) => {
  CellKind2["NAME"] = "name";
  CellKind2["VALUE"] = "value";
  return CellKind2;
})(CellKind || {});
function renderNameCell(input, output) {
  const link2 = input.topCallFrameLink ? TimelineUIUtils.linkifyTopCallFrame(
    input.topCallFrameLink.event,
    input.topCallFrameLink.target,
    input.topCallFrameLink.linkifier,
    input.topCallFrameLink.isFreshOrEnhanced,
    input.topCallFrameLink.maxLength
  ) : null;
  if (output) {
    output.appendContextMenuItems = link2 ? (contextMenu) => contextMenu.appendApplicableItems(link2) : void 0;
  }
  return html8`
    <div class="name-container">
      <div class="activity-icon-container">
        <div class="activity-icon"
            aria-label=${ifDefined3(input.iconLabel)}
            style=${styleMap4({ backgroundColor: input.iconColor })}></div>
      </div>
      <div class="activity-name">${input.name}</div>
      ${input.badge ? html8`
        <div class="entity-badge" aria-label=${input.badge}>${input.badge}</div>` : nothing6}
      ${link2 ? html8`<div class="activity-link">${link2}</div>` : nothing6}
    </div>`;
}
function renderBottomUpButton(onClick) {
  return html8`<devtools-button
      .data=${{
    variant: Buttons4.Button.Variant.ICON,
    iconName: "account-tree",
    size: Buttons4.Button.Size.SMALL,
    title: i18nString19(UIStrings19.bottomUp),
    accessibleLabel: i18nString19(UIStrings19.viewBottomUp),
    jslogContext: "bottom-up"
  }}
      @click=${onClick}></devtools-button>`;
}
function renderValueCell(input) {
  return html8`
    <div class=${classMap3({ "background-bar-text": Boolean(input.barWidth) })}>
      <span>${input.text}</span>
      ${input.percent ? html8`<span class="percent-column">${input.percent}</span>` : nothing6}
      ${input.onBottomUpButtonClick ? renderBottomUpButton(input.onBottomUpButtonClick) : nothing6}
    </div>
    ${input.barWidth ? html8`
      <div class="background-bar-container">
        <div class="background-bar" style=${styleMap4({ width: input.barWidth })}></div>
      </div>` : nothing6}`;
}
function renderCell(cell, output) {
  const classes = {
    [`${cell.columnId}-column`]: true,
    disclosure: Boolean(cell.disclosure),
    "numeric-column": cell.kind === "value" /* VALUE */
  };
  const style = cell.leftPadding ? styleMap4({ "padding-left": `${cell.leftPadding}px` }) : nothing6;
  const jslog = VisualLogging7.tableCell().track({ click: true }).context(Platform13.StringUtilities.toKebabCase(cell.columnId));
  switch (cell.kind) {
    case "name" /* NAME */:
      return html8`<td class=${classMap3(classes)} style=${style} jslog=${jslog}>
        ${renderNameCell(cell, output)}
      </td>`;
    // clang-format on
    case "value" /* VALUE */:
      return html8`<td class=${classMap3(classes)} style=${style} title=${cell.title} jslog=${jslog}>
        ${renderValueCell(cell)}
      </td>`;
    // clang-format on
    default:
      Platform13.assertNever(cell, `Unknown cell kind: ${JSON.stringify(cell)}`);
  }
}
var GRID_ROW_VIEW = (input, output, target) => {
  render8(
    html8`
    ${repeat2(input.cells, (cell) => cell.columnId, (cell) => renderCell(cell, output))}
    <td class="corner" aria-hidden="true"></td>`,
    target
  );
};
function nameCellViewInput(treeView, profileNode, columnId, disclosure, leftPadding) {
  const event = profileNode.event;
  if (profileNode.isGroupNode()) {
    const info = treeView.displayInfoForGroupNode(profileNode);
    let badge;
    if (columnId === "site" && treeView.isThirdPartyTreeView()) {
      if (treeView.nodeIsFirstParty(profileNode)) {
        badge = i18nString19(UIStrings19.firstParty);
      } else if (treeView.nodeIsExtension(profileNode)) {
        badge = i18nString19(UIStrings19.extension);
      }
    }
    return {
      columnId,
      disclosure,
      leftPadding,
      kind: "name" /* NAME */,
      name: info.name,
      iconColor: info.color,
      badge
    };
  }
  if (!event) {
    return { columnId, disclosure, leftPadding, kind: "name" /* NAME */, name: "" };
  }
  const parsedTrace = treeView.parsedTrace;
  const target = parsedTrace ? targetForEvent(parsedTrace, event) : null;
  const isFreshOrEnhanced = Boolean(parsedTrace && Tracing5.FreshRecording.Tracker.instance().recordingIsFreshOrEnhanced(parsedTrace));
  const iconColor = Trace26.Types.Extensions.isSyntheticExtensionEntry(event) ? Extensions4.ExtensionUI.extensionEntryColor(event) : TimelineUIUtils.eventColor(event);
  return {
    columnId,
    disclosure,
    leftPadding,
    kind: "name" /* NAME */,
    name: TimelineUIUtils.eventTitle(event),
    iconColor,
    iconLabel: TimelineUIUtils.eventStyle(event).category.title,
    topCallFrameLink: {
      event,
      target,
      linkifier: treeView.linkifier,
      isFreshOrEnhanced,
      maxLength: treeView.maxLinkLength
    }
  };
}
function valueCellViewInput(treeView, profileNode, columnId, scale, onBottomUpButtonClick, disclosure, leftPadding) {
  if (columnId === "transfer-size") {
    const formattedSize = i18n37.ByteUtilities.formatBytesToKb(profileNode.transferSize);
    return {
      columnId,
      disclosure,
      leftPadding,
      kind: "value" /* VALUE */,
      text: formattedSize,
      title: formattedSize
    };
  }
  let showPercents = false;
  let value;
  let maxTime;
  let showBottomUpButton = false;
  switch (columnId) {
    case "start-time": {
      const parsedTrace = treeView.parsedTrace;
      if (!parsedTrace) {
        throw new Error("Unable to load trace data for tree view");
      }
      const startTime = profileNode.event?.ts ?? Trace26.Types.Timing.Micro(0);
      value = Trace26.Types.Timing.Micro(startTime - parsedTrace.data.Meta.traceBounds.min);
      break;
    }
    case "self":
      value = profileNode.selfTime;
      maxTime = scale.maxSelfTime;
      showPercents = true;
      showBottomUpButton = treeView.isThirdPartyTreeView();
      break;
    case "total":
      value = profileNode.totalTime;
      maxTime = scale.maxTotalTime;
      showPercents = true;
      break;
    default:
      return null;
  }
  const valueMs = Trace26.Helpers.Timing.microToMilli(value);
  return {
    columnId,
    disclosure,
    leftPadding,
    kind: "value" /* VALUE */,
    text: i18n37.TimeUtilities.preciseMillisToString(valueMs, 1),
    title: i18n37.TimeUtilities.preciseMillisToString(valueMs, 4),
    percent: showPercents && treeView.exposePercentages() ? i18nString19(UIStrings19.percentPlaceholder, { PH1: (value / scale.grandTotalTime * 100).toFixed(1) }) : void 0,
    barWidth: maxTime ? (value * 100 / maxTime).toFixed(1) + "%" : void 0,
    onBottomUpButtonClick: showBottomUpButton ? onBottomUpButtonClick : void 0
  };
}
var TimelineTreeView = class _TimelineTreeView extends TimelineTreeViewBase {
  /** This is sorted by ts. */
  #selectedEvents;
  searchResults;
  linkifier;
  dataGrid;
  lastHoveredProfileNode;
  textFilterInternal;
  taskFilter;
  startTimeInternal;
  endTimeInternal;
  searchableView;
  lastSelectedNodeInternal;
  root;
  currentResult;
  #view;
  #jslog;
  #matchCase = false;
  #regex = false;
  #wholeWord = false;
  #textFilterQuery = "";
  #detailsSidebarVisible = false;
  #details = null;
  #parsedTrace = null;
  #entityMapper = null;
  #lastHighlightedNode = null;
  // Compact mode is used to render the tree view in a more compact UI,
  // suitable for AI assistance widgets. It removes sidebars and toolbars.
  #compactMode = false;
  #maxLinkLength = void 0;
  #maxRows = void 0;
  // Tracks whether a tree refresh was deferred while detached from the DOM,
  // so it can be performed when the widget becomes visible again.
  #dirty = false;
  /**
   * Determines if the first child in the data grid will be selected
   * by default when refreshTree() gets called.
   */
  autoSelectFirstChildOnRefresh = true;
  constructor(element, jslog, view = DEFAULT_VIEW6) {
    super(element);
    this.#selectedEvents = null;
    this.#jslog = jslog;
    this.#view = view;
    this.searchResults = [];
  }
  get selectedEvents() {
    return this.#selectedEvents || [];
  }
  set selectedEvents(selectedEvents) {
    if (this.#selectedEvents === selectedEvents) {
      return;
    }
    this.#selectedEvents = selectedEvents;
    this.refreshTree();
  }
  set parsedTrace(parsedTrace) {
    if (this.#parsedTrace === parsedTrace) {
      return;
    }
    if (this.#parsedTrace !== null) {
      this.startTimeInternal = void 0;
      this.endTimeInternal = void 0;
    }
    this.#parsedTrace = parsedTrace;
    this.refreshTree();
  }
  get parsedTrace() {
    return this.#parsedTrace;
  }
  set startTime(startTime) {
    if (this.startTimeInternal === startTime) {
      return;
    }
    this.startTimeInternal = startTime;
    this.refreshTree();
  }
  get startTime() {
    return this.startTimeInternal ?? Trace26.Types.Timing.Micro(0);
  }
  set endTime(endTime) {
    if (this.endTimeInternal === endTime) {
      return;
    }
    this.endTimeInternal = endTime;
    this.refreshTree();
  }
  get endTime() {
    return this.endTimeInternal ?? Trace26.Types.Timing.Micro(Infinity);
  }
  get compactMode() {
    return this.#compactMode;
  }
  set compactMode(v) {
    if (this.#compactMode === v) {
      return;
    }
    this.#compactMode = v;
    if (this.#compactMode && this.dataGrid) {
      this.dataGrid.renderInline();
    } else {
      this.lastSelectedNodeInternal = void 0;
      this.updateDetailsForSelection();
    }
    this.requestUpdate();
  }
  get maxLinkLength() {
    return this.#maxLinkLength;
  }
  set maxLinkLength(maxLinkLength) {
    this.#maxLinkLength = maxLinkLength;
  }
  get maxRows() {
    return this.#maxRows;
  }
  set maxRows(maxRows) {
    if (this.#maxRows === maxRows) {
      return;
    }
    this.#maxRows = maxRows;
    this.refreshTree();
  }
  /**
   * Whether the details sidebar next to the data grid is visible. This has no
   * effect in compact mode.
   */
  get detailsSidebarVisible() {
    return this.#detailsSidebarVisible;
  }
  set detailsSidebarVisible(visible) {
    if (this.#detailsSidebarVisible === visible) {
      return;
    }
    this.#detailsSidebarVisible = visible;
    if (visible) {
      this.lastSelectedNodeInternal = void 0;
      this.updateDetailsForSelection();
    }
    this.requestUpdate();
  }
  #eventNameForSorting(event) {
    const name = TimelineUIUtils.eventTitle(event) || event.name;
    if (!this.parsedTrace) {
      return name;
    }
    return name + ":@" + Trace26.Handlers.Helpers.getNonResolvedURL(event, this.parsedTrace.data);
  }
  setSearchableView(searchableView) {
    this.searchableView = searchableView;
  }
  set model(model) {
    if (this.#parsedTrace === model.parsedTrace && this.#selectedEvents === model.selectedEvents && this.#entityMapper === model.entityMapper) {
      return;
    }
    if (this.#parsedTrace !== null && this.#parsedTrace !== model.parsedTrace) {
      this.startTimeInternal = void 0;
      this.endTimeInternal = void 0;
    }
    this.#parsedTrace = model.parsedTrace;
    this.#selectedEvents = model.selectedEvents;
    this.#entityMapper = model.entityMapper;
    this.refreshTree();
  }
  entityMapper() {
    return this.#entityMapper;
  }
  isThirdPartyTreeView() {
    return false;
  }
  nodeIsFirstParty(_node) {
    return false;
  }
  nodeIsExtension(_node) {
    return false;
  }
  init() {
    this.linkifier = new Components2.Linkifier.Linkifier();
    this.taskFilter = new Trace26.Extras.TraceFilter.ExclusiveNameFilter([
      Trace26.Types.Events.Name.RUN_TASK
    ]);
    this.textFilterInternal = new TimelineRegExp();
    const columns = [];
    this.populateColumns(columns);
    this.dataGrid = new DataGrid.SortableDataGrid.SortableDataGrid({
      displayName: i18nString19(UIStrings19.performance),
      columns
    });
    this.dataGrid.addEventListener(DataGrid.DataGrid.Events.SORTING_CHANGED, this.sortingChanged, this);
    this.dataGrid.element.addEventListener("mousemove", this.onMouseMove.bind(this), true);
    this.dataGrid.element.addEventListener(
      "mouseleave",
      () => this.dispatchEventToListeners(_TimelineTreeView.Events.TREE_ROW_HOVERED, { node: null })
    );
    this.dataGrid.addEventListener(DataGrid.DataGrid.Events.OPENED_NODE, this.onGridNodeOpened, this);
    this.dataGrid.setResizeMethod(DataGrid.DataGrid.ResizeMethod.LAST);
    this.dataGrid.setRowContextMenuCallback(this.onContextMenu.bind(this));
    this.dataGrid.addEventListener(DataGrid.DataGrid.Events.SELECTED_NODE, this.updateDetailsForSelection, this);
    if (this.#compactMode) {
      this.dataGrid.renderInline();
    }
    this.requestUpdate();
  }
  performUpdate() {
    if (!this.dataGrid) {
      return;
    }
    const input = {
      compactMode: this.#compactMode,
      showing: this.isShowing(),
      jslog: this.#jslog,
      dataGrid: this.dataGrid,
      matchCase: this.#matchCase,
      regex: this.#regex,
      wholeWord: this.#wholeWord,
      textFilterValue: this.#textFilterQuery,
      showFilterControls: this.showsFilterControls(),
      groupBy: this.groupByInput(),
      toolbarItems: this.toolbarItems(),
      showDetailsSidebarToggle: this.showsDetailsSidebarToggle(),
      detailsSidebarVisible: this.#detailsSidebarVisible,
      details: this.#details,
      onMatchCaseToggled: () => this.#updateFilter({ matchCase: !this.#matchCase }),
      onRegexToggled: () => this.#updateFilter({ regex: !this.#regex }),
      onWholeWordToggled: () => this.#updateFilter({ wholeWord: !this.#wholeWord }),
      onTextFilterChanged: (text) => this.#updateFilter({ query: text }),
      onDetailsSidebarToggled: () => this.#toggleDetailsSidebar()
    };
    this.#view(input, void 0, this.contentElement);
  }
  #updateFilter(patch) {
    this.#matchCase = patch.matchCase ?? this.#matchCase;
    this.#regex = patch.regex ?? this.#regex;
    this.#wholeWord = patch.wholeWord ?? this.#wholeWord;
    this.#textFilterQuery = patch.query ?? this.#textFilterQuery;
    this.#filterChanged();
  }
  wasShown() {
    super.wasShown();
    this.lastSelectedNodeInternal = void 0;
    if (this.#dirty) {
      this.refreshTree();
    } else {
      this.updateDetailsForSelection();
    }
    this.dataGrid.addEventListener(DataGrid.DataGrid.Events.SELECTED_NODE, this.#onDataGridSelectionChange, this);
    this.dataGrid.addEventListener(DataGrid.DataGrid.Events.DESELECTED_NODE, this.#onDataGridDeselection, this);
    this.requestUpdate();
  }
  lastSelectedNode() {
    return this.lastSelectedNodeInternal;
  }
  set activeSelection(selection) {
    const timings = rangeForSelection(selection);
    if (this.startTimeInternal === timings.min && this.endTimeInternal === timings.max) {
      return;
    }
    this.startTimeInternal = timings.min;
    this.endTimeInternal = timings.max;
    this.refreshTree();
  }
  setRange(startTime, endTime) {
    const startTimeMicro = Trace26.Types.Timing.Micro(Math.round(startTime * 1e3));
    const endTimeMicro = Trace26.Types.Timing.Micro(Math.round(endTime * 1e3));
    if (this.startTimeInternal === startTimeMicro && this.endTimeInternal === endTimeMicro) {
      return;
    }
    this.startTimeInternal = startTimeMicro;
    this.endTimeInternal = endTimeMicro;
    this.refreshTree();
  }
  highlightEventInTree(event) {
    const gridNode = event ? this.dataGridNodeForEvent(event) : null;
    if (gridNode !== this.#lastHighlightedNode) {
      this.#lastHighlightedNode?.setHighlighted(false);
      this.#lastHighlightedNode = gridNode;
      gridNode?.setHighlighted(true);
    }
  }
  filters() {
    return [
      this.taskFilter,
      this.textFilterInternal,
      ...ActiveFilters.instance().activeFilters()
    ];
  }
  filtersWithoutTextFilter() {
    return [this.taskFilter, ...ActiveFilters.instance().activeFilters()];
  }
  textFilter() {
    return this.textFilterInternal;
  }
  exposePercentages() {
    return false;
  }
  /**
   * Optional group-by dropdown descriptor rendered before custom toolbar items.
   */
  groupByInput() {
    return void 0;
  }
  /**
   * Returns additional toolbar items that are rendered after the text filter.
   * Subclasses override this to add their own controls.
   */
  toolbarItems() {
    return nothing6;
  }
  /**
   * Whether the toolbar has the text filter and its match case, regular
   * expression and whole word toggles.
   */
  showsFilterControls() {
    return true;
  }
  /**
   * Whether the toolbar has a button to show and hide the details sidebar.
   */
  showsDetailsSidebarToggle() {
    return false;
  }
  appendContextMenuItems(_contextMenu, _node) {
  }
  //  TODO(paulirish): rename profileNode to treeNode
  selectProfileNode(treeNode, suppressSelectedEvent) {
    const pathToRoot = [];
    let node = treeNode;
    for (; node; node = node.parent) {
      pathToRoot.push(node);
    }
    for (let i = pathToRoot.length - 1; i > 0; --i) {
      const gridNode2 = this.dataGridNodeForTreeNode(pathToRoot[i]);
      if (gridNode2?.dataGrid) {
        gridNode2.expand();
      }
    }
    const gridNode = this.dataGridNodeForTreeNode(treeNode);
    if (gridNode?.dataGrid) {
      gridNode.reveal();
      gridNode.select(suppressSelectedEvent);
    }
  }
  /**
   * Refreshes the tree. By default, it will only do this
   * if the tree view is currently showing - as in the UI we
   * have multiple trees and we only want to refresh the
   * active one. Pass `true` into this function to force a
   * refresh regardless.
   */
  refreshTree(forceRefresh = false) {
    if (this.isHidden() && !forceRefresh) {
      this.#dirty = true;
      return;
    }
    this.#dirty = false;
    this.linkifier.reset();
    this.dataGrid.rootNode().removeChildren();
    if (!this.#parsedTrace || this.startTimeInternal === void 0 || this.endTimeInternal === void 0) {
      this.updateDetailsForSelection();
      return;
    }
    this.root = this.buildTree();
    const children = this.root.children();
    let maxSelfTime = 0;
    let maxTotalTime = 0;
    const totalUsedTime = this.root.totalTime - this.root.selfTime;
    for (const child of children.values()) {
      maxSelfTime = Math.max(maxSelfTime, child.selfTime);
      maxTotalTime = Math.max(maxTotalTime, child.totalTime);
    }
    const gridNodes = [];
    for (const child of children.values()) {
      const gridNode = new TreeGridNode(child, totalUsedTime, maxSelfTime, maxTotalTime, this);
      gridNodes.push(gridNode);
    }
    const columnId = this.dataGrid.sortColumnId() || "self";
    const sortFunction = this.getSortingFunction(columnId);
    if (sortFunction) {
      gridNodes.sort((a, b) => {
        const res = sortFunction(a, b);
        return this.dataGrid.isSortOrderAscending() ? res : -res;
      });
    }
    const countToInsert = this.#maxRows !== void 0 ? Math.min(this.#maxRows, gridNodes.length) : gridNodes.length;
    for (let i = 0; i < countToInsert; i++) {
      this.dataGrid.insertChild(gridNodes[i]);
    }
    this.sortingChanged();
    this.updateDetailsForSelection();
    if (this.searchableView) {
      this.searchableView.refreshSearch();
    }
    const rootNode = this.dataGrid.rootNode();
    if (this.autoSelectFirstChildOnRefresh && rootNode.children.length > 0) {
      rootNode.children[0].select(
        /* supressSelectedEvent */
        true
      );
    }
  }
  buildTree() {
    throw new Error("Not Implemented");
  }
  buildTopDownTree(doNotAggregate, eventGroupIdCallback) {
    return new Trace26.Extras.TraceTree.TopDownRootNode(this.selectedEvents, {
      filters: this.filters(),
      startTime: this.startTime,
      endTime: this.endTime,
      doNotAggregate,
      eventGroupIdCallback
    });
  }
  populateColumns(columns) {
    if (this.compactMode) {
      columns.push({
        id: "self",
        title: i18nString19(UIStrings19.selfTime),
        width: "15%",
        sortable: true
      });
      columns.push({
        id: "total",
        title: i18nString19(UIStrings19.totalTime),
        width: "15%",
        sortable: true
      });
    } else {
      columns.push({
        id: "self",
        title: i18nString19(UIStrings19.selfTime),
        width: "120px",
        fixedWidth: true,
        sortable: true
      });
      columns.push({
        id: "total",
        title: i18nString19(UIStrings19.totalTime),
        width: "120px",
        fixedWidth: true,
        sortable: true
      });
    }
    columns.push({
      id: "activity",
      title: i18nString19(UIStrings19.activity),
      disclosure: true,
      sortable: true
    });
  }
  sortingChanged() {
    const columnId = this.dataGrid.sortColumnId();
    if (!columnId) {
      return;
    }
    const sortFunction = this.getSortingFunction(columnId);
    if (sortFunction) {
      this.dataGrid.sortNodes(sortFunction, !this.dataGrid.isSortOrderAscending());
    }
  }
  // Gets the sorting function for the tree view nodes.
  getSortingFunction(columnId) {
    const compareNameSortFn = (a, b) => {
      const nodeA = a;
      const nodeB = b;
      const eventA = nodeA.profileNode.event;
      const eventB = nodeB.profileNode.event;
      if (!eventA || !eventB) {
        return 0;
      }
      const nameA = this.#eventNameForSorting(eventA);
      const nameB = this.#eventNameForSorting(eventB);
      return nameA.localeCompare(nameB);
    };
    switch (columnId) {
      case "start-time":
        return compareStartTime;
      case "self":
        return compareSelfTime;
      case "total":
        return compareTotalTime;
      case "activity":
      case "site":
        return compareNameSortFn;
      default:
        console.assert(false, "Unknown sort field: " + columnId);
        return null;
    }
    function compareSelfTime(a, b) {
      const nodeA = a;
      const nodeB = b;
      return nodeA.profileNode.selfTime - nodeB.profileNode.selfTime;
    }
    function compareStartTime(a, b) {
      const nodeA = a;
      const nodeB = b;
      const eventA = nodeA.profileNode.event;
      const eventB = nodeB.profileNode.event;
      if (!eventA || !eventB) {
        return 0;
      }
      return eventA.ts - eventB.ts;
    }
    function compareTotalTime(a, b) {
      const nodeA = a;
      const nodeB = b;
      return nodeA.profileNode.totalTime - nodeB.profileNode.totalTime;
    }
  }
  #filterChanged() {
    const searchQuery = this.#textFilterQuery;
    this.textFilterInternal.setRegExp(searchQuery ? Platform13.StringUtilities.createSearchRegex(
      searchQuery,
      this.#matchCase,
      this.#regex,
      this.#wholeWord
    ) : null);
    this.refreshTree();
    this.requestUpdate();
  }
  #toggleDetailsSidebar() {
    this.detailsSidebarVisible = !this.#detailsSidebarVisible;
    UI11.ARIAUtils.LiveAnnouncer.alert(this.#detailsSidebarVisible ? i18nString19(UIStrings19.heaviestStackShown) : i18nString19(UIStrings19.heaviestStackHidden));
  }
  updateDetailsForSelection() {
    if (this.#compactMode || !this.dataGrid) {
      return;
    }
    const selectedNode = this.dataGrid.selectedNode ? this.dataGrid.selectedNode.profileNode : null;
    if (selectedNode === this.lastSelectedNodeInternal) {
      return;
    }
    if (!this.#detailsSidebarVisible) {
      return;
    }
    this.lastSelectedNodeInternal = selectedNode;
    this.#details = selectedNode ? this.detailsForNode(selectedNode) : null;
    this.requestUpdate();
  }
  /**
   * Returns the details of `node` to render in the details sidebar, or `null`
   * to show a placeholder instead.
   */
  detailsForNode(_node) {
    return null;
  }
  onMouseMove(event) {
    const gridNode = event.target && event.target instanceof Node ? this.dataGrid.dataGridNodeFromNode(event.target) : null;
    const profileNode = gridNode?.profileNode;
    if (profileNode === this.lastHoveredProfileNode) {
      return;
    }
    this.lastHoveredProfileNode = profileNode;
    this.onHover(profileNode);
  }
  onHover(node) {
    this.dispatchEventToListeners(_TimelineTreeView.Events.TREE_ROW_HOVERED, { node });
  }
  onClick(node) {
    this.dispatchEventToListeners(_TimelineTreeView.Events.TREE_ROW_CLICKED, { node });
  }
  willHide() {
    this.dataGrid.removeEventListener(DataGrid.DataGrid.Events.SELECTED_NODE, this.#onDataGridSelectionChange, this);
    this.dataGrid.removeEventListener(DataGrid.DataGrid.Events.DESELECTED_NODE, this.#onDataGridDeselection, this);
    this.requestUpdate();
    super.willHide();
  }
  /**
   * This event fires when the user selects a row in the grid, either by
   * clicking or by using the arrow keys. We want to have the same effect as
   * when the user hover overs a row.
   */
  #onDataGridSelectionChange(event) {
    this.onClick(event.data.profileNode);
    this.onHover(event.data.profileNode);
  }
  /**
   * Called when the user deselects a row.
   * This can either be because they have selected a new row
   * (you should expect a SELECTED_NODE event after this one)
   * or because they have deselected without a new selection.
   */
  #onDataGridDeselection() {
    this.onClick(null);
    this.onHover(null);
  }
  onGridNodeOpened() {
    const gridNode = this.dataGrid.selectedNode;
    this.onHover(gridNode.profileNode);
    this.updateDetailsForSelection();
  }
  onContextMenu(contextMenu, eventGridNode) {
    const gridNode = eventGridNode;
    gridNode.appendLinkContextMenuItems(contextMenu);
    const profileNode = gridNode.profileNode;
    if (profileNode) {
      this.appendContextMenuItems(contextMenu, profileNode);
    }
  }
  gridNodeForEvent(event, parentNode = this.dataGrid.rootNode()) {
    for (const child of parentNode.children) {
      if (child.children.length) {
        const descendant = this.gridNodeForEvent(event, child);
        if (descendant) {
          return descendant;
        }
      }
      if (child instanceof GridNode && child.profileNode.events.includes(event)) {
        return child;
      }
    }
    return null;
  }
  dataGridNodeForEvent(event) {
    return this.gridNodeForEvent(event);
  }
  dataGridElementForEvent(event) {
    if (!event) {
      return null;
    }
    return this.dataGridNodeForEvent(event)?.element() ?? null;
  }
  dataGridNodeForTreeNode(treeNode) {
    return treeNodeToGridNode.get(treeNode) || null;
  }
  /** Hook for unaggregated views to index grid nodes by their event. */
  indexTreeNode(_node) {
  }
  // UI.SearchableView.Searchable implementation
  onSearchCanceled() {
    this.searchResults = [];
    this.currentResult = 0;
  }
  performSearch(searchConfig, _shouldJump, _jumpBackwards) {
    this.searchResults = [];
    this.currentResult = 0;
    if (!this.root) {
      return;
    }
    const searchRegex = searchConfig.toSearchRegex();
    this.searchResults = this.root.searchTree(
      (event) => TimelineUIUtils.testContentMatching(event, searchRegex.regex, this.#parsedTrace?.data || void 0)
    );
    this.searchableView.updateSearchMatchesCount(this.searchResults.length);
  }
  jumpToNextSearchResult() {
    if (!this.searchResults.length || this.currentResult === void 0) {
      return;
    }
    this.selectProfileNode(this.searchResults[this.currentResult], false);
    this.currentResult = Platform13.NumberUtilities.mod(this.currentResult + 1, this.searchResults.length);
  }
  jumpToPreviousSearchResult() {
    if (!this.searchResults.length || this.currentResult === void 0) {
      return;
    }
    this.selectProfileNode(this.searchResults[this.currentResult], false);
    this.currentResult = Platform13.NumberUtilities.mod(this.currentResult - 1, this.searchResults.length);
  }
  supportsCaseSensitiveSearch() {
    return true;
  }
  supportsWholeWordSearch() {
    return true;
  }
  supportsRegexSearch() {
    return true;
  }
};
((TimelineTreeView2) => {
  let Events6;
  ((Events7) => {
    Events7["TREE_ROW_HOVERED"] = "TreeRowHovered";
    Events7["BOTTOM_UP_BUTTON_CLICKED"] = "BottomUpButtonClicked";
    Events7["TREE_ROW_CLICKED"] = "TreeRowClicked";
  })(Events6 = TimelineTreeView2.Events || (TimelineTreeView2.Events = {}));
})(TimelineTreeView || (TimelineTreeView = {}));
var GridNode = class extends DataGrid.SortableDataGrid.SortableDataGridNode {
  populated;
  profileNode;
  treeView;
  grandTotalTime;
  maxSelfTime;
  maxTotalTime;
  rowView;
  #viewOutput = {};
  constructor(profileNode, grandTotalTime, maxSelfTime, maxTotalTime, treeView, rowView = GRID_ROW_VIEW) {
    super(null, false);
    this.populated = false;
    this.profileNode = profileNode;
    this.treeView = treeView;
    this.grandTotalTime = grandTotalTime;
    this.maxSelfTime = maxSelfTime;
    this.maxTotalTime = maxTotalTime;
    this.rowView = rowView;
  }
  appendLinkContextMenuItems(contextMenu) {
    this.#viewOutput.appendContextMenuItems?.(contextMenu);
  }
  createCells(element) {
    if (!this.dataGrid || !this.parent) {
      return;
    }
    const columnsArray = this.dataGrid.visibleColumnsArray;
    const cells = [];
    for (const column of columnsArray) {
      const disclosure = column.id === this.dataGrid.disclosureColumnId;
      const leftPadding = disclosure && this.leftPadding ? this.leftPadding : void 0;
      if (column.id === "activity" || column.id === "site") {
        cells.push(nameCellViewInput(this.treeView, this.profileNode, column.id, disclosure, leftPadding));
      } else {
        const input = valueCellViewInput(
          this.treeView,
          this.profileNode,
          column.id,
          {
            grandTotalTime: this.grandTotalTime,
            maxSelfTime: this.maxSelfTime,
            maxTotalTime: this.maxTotalTime
          },
          () => this.#bottomUpButtonClicked(),
          disclosure,
          leftPadding
        );
        if (input) {
          cells.push(input);
        }
      }
    }
    this.#viewOutput.appendContextMenuItems = void 0;
    this.rowView({ cells }, this.#viewOutput, element);
    const accessibleTextArray = [];
    if (this.hasChildren() || !this.parent.isRoot) {
      accessibleTextArray.push(i18nString19(UIStrings19.levelS, { PH1: this.depth + 1 }));
    }
    const tdElements = element.querySelectorAll(":scope > td:not(.corner)");
    for (let i = 0; i < columnsArray.length; ++i) {
      const column = columnsArray[i];
      const cell = tdElements[i];
      if (cell) {
        accessibleTextArray.push(`${column.title}: ${this.cellAccessibleTextMap.get(column.id) || cell.textContent}`);
      }
    }
    this.nodeAccessibleText = accessibleTextArray.join(", ");
  }
  #bottomUpButtonClicked() {
    this.treeView.dispatchEventToListeners("TreeRowHovered" /* TREE_ROW_HOVERED */, { node: null });
    this.treeView.dispatchEventToListeners("BottomUpButtonClicked" /* BOTTOM_UP_BUTTON_CLICKED */, this.profileNode);
  }
};
var TreeGridNode = class _TreeGridNode extends GridNode {
  constructor(profileNode, grandTotalTime, maxSelfTime, maxTotalTime, treeView, rowView = GRID_ROW_VIEW) {
    super(profileNode, grandTotalTime, maxSelfTime, maxTotalTime, treeView, rowView);
    this.setHasChildren(this.profileNode.hasChildren());
    treeNodeToGridNode.set(profileNode, this);
    treeView.indexTreeNode(profileNode);
  }
  populate() {
    if (this.populated) {
      return;
    }
    this.populated = true;
    if (!this.profileNode.children) {
      return;
    }
    for (const node of this.profileNode.children().values()) {
      const gridNode = new _TreeGridNode(node, this.grandTotalTime, this.maxSelfTime, this.maxTotalTime, this.treeView, this.rowView);
      this.insertChildOrdered(gridNode);
    }
  }
};
var treeNodeToGridNode = /* @__PURE__ */ new WeakMap();
var AggregatedTimelineTreeView = class _AggregatedTimelineTreeView extends TimelineTreeView {
  groupBySetting;
  #builtGroupBy;
  #onGroupByChanged = () => {
    this.refreshTree();
    this.requestUpdate();
  };
  constructor(element, jslog, view = DEFAULT_VIEW6) {
    super(element, jslog, view);
    this.groupBySetting = Common12.Settings.Settings.instance().createSetting(
      "timeline-tree-group-by",
      _AggregatedTimelineTreeView.GroupBy.None
    );
    this.init();
  }
  refreshTree(forceRefresh = false) {
    if (this.isShowing() || forceRefresh) {
      this.#builtGroupBy = this.groupBySetting.get();
    }
    super.refreshTree(forceRefresh);
    if (this.element.parentElement || forceRefresh) {
      this.updateDetailsForSelection();
    }
  }
  wasShown() {
    super.wasShown();
    this.groupBySetting.addChangeListener(this.#onGroupByChanged);
    if (this.#builtGroupBy !== void 0 && this.#builtGroupBy !== this.groupBySetting.get()) {
      this.refreshTree();
    }
  }
  willHide() {
    this.groupBySetting.removeChangeListener(this.#onGroupByChanged);
    super.willHide();
  }
  setGroupBySetting(groupBy) {
    this.groupBySetting.set(groupBy);
  }
  set activeSelection(selection) {
    super.activeSelection = selection;
    const rootNode = this.dataGrid.rootNode();
    if (rootNode.children.length) {
      rootNode.children[0].select(
        /* suppressSelectedEvent */
        true
      );
    }
    this.updateDetailsForSelection();
  }
  beautifyDomainName(name, node) {
    if (_AggregatedTimelineTreeView.isExtensionInternalURL(name)) {
      name = i18nString19(UIStrings19.chromeExtensionsOverhead);
    } else if (_AggregatedTimelineTreeView.isV8NativeURL(name)) {
      name = i18nString19(UIStrings19.vRuntime);
    } else if (name.startsWith("chrome-extension")) {
      name = this.entityMapper()?.entityForEvent(node.event)?.name || name;
    }
    return name;
  }
  displayInfoForGroupNode(node) {
    const categories2 = Trace26.Styles.getCategoryStyles();
    const color = TimelineUIUtils.eventColor(node.event);
    const unattributed = i18nString19(UIStrings19.unattributed);
    const id = typeof node.id === "symbol" ? void 0 : node.id;
    switch (this.groupBySetting.get()) {
      case _AggregatedTimelineTreeView.GroupBy.Category: {
        const idIsValid = id && Trace26.Styles.stringIsEventCategory(id);
        const category = idIsValid ? categories2[id] || categories2["other"] : { title: unattributed, color: unattributed };
        const color2 = category instanceof Trace26.Styles.TimelineCategory ? ThemeSupport17.ThemeSupport.instance().getComputedValue(category.cssVariable) : category.color;
        return { name: category.title, color: color2 };
      }
      case _AggregatedTimelineTreeView.GroupBy.Domain:
      case _AggregatedTimelineTreeView.GroupBy.Subdomain:
      case _AggregatedTimelineTreeView.GroupBy.ThirdParties: {
        const domainName = id ? this.beautifyDomainName(id, node) : void 0;
        return { name: domainName || unattributed, color };
      }
      case _AggregatedTimelineTreeView.GroupBy.EventName: {
        if (!node.event) {
          throw new Error("Unable to find event for group by operation");
        }
        const name = TimelineUIUtils.eventTitle(node.event);
        return {
          name,
          color
        };
      }
      case _AggregatedTimelineTreeView.GroupBy.URL:
        break;
      case _AggregatedTimelineTreeView.GroupBy.Frame: {
        const frame = id ? this.parsedTrace?.data.PageFrames.frames.get(id) : void 0;
        const frameName = frame ? TimelineUIUtils.displayNameForFrame(frame) : i18nString19(UIStrings19.page);
        return { name: frameName, color };
      }
      default:
        console.assert(false, "Unexpected grouping type");
    }
    return {
      name: id || unattributed,
      color
    };
  }
  groupByInput() {
    const groupBy = _AggregatedTimelineTreeView.GroupBy;
    const options = [
      { label: i18nString19(UIStrings19.noGrouping), value: groupBy.None },
      {
        label: i18nString19(UIStrings19.groupByActivity),
        value: groupBy.EventName
      },
      { label: i18nString19(UIStrings19.groupByCategory), value: groupBy.Category },
      { label: i18nString19(UIStrings19.groupByDomain), value: groupBy.Domain },
      { label: i18nString19(UIStrings19.groupByFrame), value: groupBy.Frame },
      {
        label: i18nString19(UIStrings19.groupBySubdomain),
        value: groupBy.Subdomain
      },
      { label: i18nString19(UIStrings19.groupByUrl), value: groupBy.URL },
      {
        label: i18nString19(UIStrings19.groupByThirdParties),
        value: groupBy.ThirdParties
      }
    ];
    return {
      options,
      selected: this.groupBySetting.get(),
      settingName: this.groupBySetting.name,
      onChange: (value) => this.groupBySetting.set(value)
    };
  }
  showsDetailsSidebarToggle() {
    return true;
  }
  buildHeaviestStack(treeNode) {
    console.assert(Boolean(treeNode.parent), "Attempt to build stack for tree root");
    let result = [];
    for (let node = treeNode; node?.parent; node = node.parent) {
      result.push(node);
    }
    result = result.reverse();
    for (let node = treeNode; node?.children()?.size; ) {
      const children = Array.from(node.children().values());
      node = children.reduce((a, b) => a.totalTime > b.totalTime ? a : b);
      result.push(node);
    }
    return result;
  }
  exposePercentages() {
    return true;
  }
  onStackViewSelectionChanged(treeNode) {
    if (treeNode) {
      this.selectProfileNode(treeNode, true);
    }
  }
  detailsForNode(node) {
    const stack = this.buildHeaviestStack(node);
    const totalTime = Math.max(...stack.map((stackNode) => stackNode.totalTime));
    const scale = { grandTotalTime: totalTime, maxSelfTime: totalTime, maxTotalTime: totalTime };
    const rows = stack.map((stackNode) => {
      const totalCell = valueCellViewInput(this, stackNode, "total", scale, () => {
      });
      const activityCell = nameCellViewInput(this, stackNode, "activity");
      return {
        node: stackNode,
        cells: [...totalCell ? [totalCell] : [], activityCell]
      };
    });
    return renderHeaviestStack({
      rows,
      selectedNode: node,
      onSelectionChanged: (treeNode) => this.onStackViewSelectionChanged(treeNode),
      // Surface hovers in the heaviest stack sidebar as hovers of this tree view.
      onRowHovered: (treeNode) => this.dispatchEventToListeners("TreeRowHovered" /* TREE_ROW_HOVERED */, { node: treeNode })
    });
  }
  groupingFunction(groupBy) {
    const GroupBy = _AggregatedTimelineTreeView.GroupBy;
    switch (groupBy) {
      case GroupBy.None:
        return null;
      case GroupBy.EventName:
        return (event) => TimelineUIUtils.eventStyle(event).title;
      case GroupBy.Category:
        return (event) => TimelineUIUtils.eventStyle(event).category.name;
      case GroupBy.Subdomain:
      case GroupBy.Domain:
      case GroupBy.ThirdParties:
        return this.domainByEvent.bind(this, groupBy);
      case GroupBy.URL:
        return (event) => {
          const parsedTrace = this.parsedTrace;
          return parsedTrace ? Trace26.Handlers.Helpers.getNonResolvedURL(event, parsedTrace.data) ?? "" : "";
        };
      case GroupBy.Frame:
        return (event) => {
          const frameId = Trace26.Helpers.Trace.frameIDForEvent(event);
          return frameId || this.parsedTrace?.data.Meta.mainFrameId || "";
        };
      default:
        console.assert(false, `Unexpected aggregation setting: ${groupBy}`);
        return null;
    }
  }
  // This is our groupingFunction that returns the eventId in Domain, Subdomain,
  // and ThirdParty groupBy scenarios. The eventid == the identity of a node
  // that we expect in a bottomUp tree (either without grouping or with the
  // groupBy grouping) A "top node" (in `ungroupedTopNodes`) is aggregated by
  // this. (But so are all the other nodes, except the `GroupNode`s)
  domainByEvent(groupBy, event) {
    const parsedTrace = this.parsedTrace;
    if (!parsedTrace) {
      return "";
    }
    const url = Trace26.Handlers.Helpers.getNonResolvedURL(event, parsedTrace.data);
    if (!url) {
      const entity = this.entityMapper()?.entityForEvent(event);
      if (groupBy === _AggregatedTimelineTreeView.GroupBy.ThirdParties && entity) {
        if (!entity) {
          return "";
        }
        const firstDomain = entity.domains[0];
        const parsedURL2 = Common12.ParsedURL.ParsedURL.fromString(firstDomain);
        if (parsedURL2?.scheme === "chrome-extension") {
          return `${parsedURL2.scheme}://${parsedURL2.host}`;
        }
        return entity.name;
      }
      return "";
    }
    if (_AggregatedTimelineTreeView.isExtensionInternalURL(url)) {
      return _AggregatedTimelineTreeView.extensionInternalPrefix;
    }
    if (_AggregatedTimelineTreeView.isV8NativeURL(url)) {
      return _AggregatedTimelineTreeView.v8NativePrefix;
    }
    const parsedURL = Common12.ParsedURL.ParsedURL.fromString(url);
    if (!parsedURL) {
      return "";
    }
    if (parsedURL.scheme === "chrome-extension") {
      return parsedURL.scheme + "://" + parsedURL.host;
    }
    if (groupBy === _AggregatedTimelineTreeView.GroupBy.ThirdParties) {
      const entity = this.entityMapper()?.entityForEvent(event);
      if (!entity) {
        return "";
      }
      return entity.name;
    }
    if (groupBy === _AggregatedTimelineTreeView.GroupBy.Subdomain) {
      return parsedURL.host;
    }
    if (/^[.0-9]+$/.test(parsedURL.host)) {
      return parsedURL.host;
    }
    const domainMatch = /([^.]*\.)?[^.]*$/.exec(parsedURL.host);
    return domainMatch?.[0] || "";
  }
  static isExtensionInternalURL(url) {
    return url.startsWith(_AggregatedTimelineTreeView.extensionInternalPrefix);
  }
  static isV8NativeURL(url) {
    return url.startsWith(_AggregatedTimelineTreeView.v8NativePrefix);
  }
  static extensionInternalPrefix = "extensions::";
  static v8NativePrefix = "native ";
  onHover(node) {
    if (node !== null && this.groupBySetting.get() === _AggregatedTimelineTreeView.GroupBy.ThirdParties) {
      const events = this.#getThirdPartyEventsForNode(node);
      this.dispatchEventToListeners("TreeRowHovered" /* TREE_ROW_HOVERED */, { node, events });
      return;
    }
    this.dispatchEventToListeners("TreeRowHovered" /* TREE_ROW_HOVERED */, { node });
  }
  onClick(node) {
    if (node !== null && this.groupBySetting.get() === _AggregatedTimelineTreeView.GroupBy.ThirdParties) {
      const events = this.#getThirdPartyEventsForNode(node);
      this.dispatchEventToListeners("TreeRowClicked" /* TREE_ROW_CLICKED */, { node, events });
      return;
    }
    this.dispatchEventToListeners("TreeRowClicked" /* TREE_ROW_CLICKED */, { node });
  }
  #getThirdPartyEventsForNode(node) {
    if (!node.event) {
      return;
    }
    const entity = this.entityMapper()?.entityForEvent(node.event);
    if (!entity) {
      return node.events;
    }
    const events = this.entityMapper()?.eventsForEntity(entity);
    return events;
  }
};
((AggregatedTimelineTreeView2) => {
  let GroupBy;
  ((GroupBy2) => {
    GroupBy2["None"] = "None";
    GroupBy2["EventName"] = "EventName";
    GroupBy2["Category"] = "Category";
    GroupBy2["Domain"] = "Domain";
    GroupBy2["Subdomain"] = "Subdomain";
    GroupBy2["URL"] = "URL";
    GroupBy2["Frame"] = "Frame";
    GroupBy2["ThirdParties"] = "ThirdParties";
  })(GroupBy = AggregatedTimelineTreeView2.GroupBy || (AggregatedTimelineTreeView2.GroupBy = {}));
})(AggregatedTimelineTreeView || (AggregatedTimelineTreeView = {}));
var CallTreeTimelineTreeView = class extends AggregatedTimelineTreeView {
  constructor(element, view = DEFAULT_VIEW6) {
    super(element, `${VisualLogging7.pane("call-tree").track({ resize: true })}`, view);
    this.dataGrid.markColumnAsSortedBy("total", DataGrid.DataGrid.Order.Descending);
  }
  buildTree() {
    const grouping = this.groupBySetting.get();
    return this.buildTopDownTree(false, this.groupingFunction(grouping));
  }
};
var BottomUpTimelineTreeView = class extends AggregatedTimelineTreeView {
  constructor(element, view = DEFAULT_VIEW6) {
    super(element, `${VisualLogging7.pane("bottom-up").track({ resize: true })}`, view);
    this.dataGrid.markColumnAsSortedBy("self", DataGrid.DataGrid.Order.Descending);
  }
  buildTree() {
    return new Trace26.Extras.TraceTree.BottomUpRootNode(this.selectedEvents, {
      textFilter: this.textFilter(),
      filters: this.filtersWithoutTextFilter(),
      startTime: this.startTime,
      endTime: this.endTime,
      eventGroupIdCallback: this.groupingFunction(this.groupBySetting.get()),
      // To include instant events. When this is set to true, instant events are
      // considered (to calculate transfer size). This then includes these
      // events in tree nodes.
      calculateTransferSize: true,
      // We should forceGroupIdCallback if filtering by 3P for correct 3P
      // grouping.
      forceGroupIdCallback: this.groupBySetting.get() === "ThirdParties" /* ThirdParties */
    });
  }
};
function renderHeaviestStack(input) {
  return html8`
    <div class="timeline-stack-view-header">${i18nString19(UIStrings19.heaviestStack)}</div>
    <devtools-data-grid
        name=${i18nString19(UIStrings19.timelineStack)}
        resize="last"
        @mouseleave=${() => input.onRowHovered(null)}>
      <table>
        <style>${timelineTreeView_css_default}</style>
        <tr>
          <th id="total" width="110px" fixed>${i18nString19(UIStrings19.totalTime)}</th>
          <th id="activity">${i18nString19(UIStrings19.activity)}</th>
        </tr>
        ${repeat2(input.rows, (row) => row.node, (row) => html8`
          <tr ?selected=${row.node === input.selectedNode}
              @select=${() => input.onSelectionChanged(row.node)}
              @mouseenter=${() => input.onRowHovered(row.node)}>
            ${repeat2(row.cells, (cell) => cell.columnId, (cell) => renderCell(cell))}
          </tr>`)}
      </table>
    </devtools-data-grid>`;
}

// ../../front_end/panels/timeline/EventsTimelineTreeView.ts
function renderNodeDetails(details) {
  return html9`${Directives7.until(details, nothing7)}`;
}
function renderFilterToolbar(input) {
  return html9`
    <select title=${i18nString20(UIStrings20.durationFilter)}
        aria-label=${i18nString20(UIStrings20.durationFilter)}
        jslog=${VisualLogging8.dropDown("duration").track({ change: true })}
        @change=${(event) => {
    const duration = event.target.value;
    input.onDurationChange(parseInt(duration, 10));
  }}>
      ${input.durationPresetsMs.map((durationMs) => html9`
        <option value=${String(durationMs)}
            .selected=${durationMs === input.selectedDurationMs}
            jslog=${VisualLogging8.item(String(durationMs)).track({ click: true })}>
          ${durationMs ? `\u2265 ${i18n39.TimeUtilities.millisToString(durationMs)}` : i18nString20(UIStrings20.all)}
        </option>
      `)}
    </select>
    ${Object.entries(input.categories).map(([categoryName, category]) => category.visible ? html9`
      <devtools-checkbox
          .checked=${!category.hidden}
          jslog=${VisualLogging8.toggle().track({ change: true }).context(categoryName)}
          @change=${(event) => {
    const checkBox = event.target;
    input.onCategoryChange(categoryName, checkBox.checked);
  }}>
        ${category.title}
      </devtools-checkbox>
    ` : nothing7)}
  `;
}
var UIStrings20 = {
  /**
   * @description Column header for start time in the event log tree view of the
   * Performance panel.
   */
  startTime: "Start time",
  /**
   * @description Screen reader label for a select box that filters the event
   * log by duration in the Performance panel.
   */
  durationFilter: "Duration filter",
  /**
   * @description Option in the duration filter dropdown to show all events in
   * the event log of the Performance panel.
   */
  all: "All"
};
var str_20 = i18n39.i18n.registerUIStrings("panels/timeline/EventsTimelineTreeView.ts", UIStrings20);
var i18nString20 = i18n39.i18n.getLocalizedString.bind(void 0, str_20);
var EventsTimelineTreeView = class extends TimelineTreeView {
  filtersControl;
  #delegate;
  currentTree;
  #eventToTreeNode = /* @__PURE__ */ new WeakMap();
  constructor(elementOrDelegate, delegateOrView, view = DEFAULT_VIEW6) {
    const element = elementOrDelegate instanceof HTMLElement ? elementOrDelegate : void 0;
    const delegate = elementOrDelegate && !(elementOrDelegate instanceof HTMLElement) ? elementOrDelegate : typeof delegateOrView === "object" ? delegateOrView : void 0;
    const resolvedView = typeof delegateOrView === "function" ? delegateOrView : view;
    super(element, `${VisualLogging8.pane("event-log").track({ resize: true })}`, resolvedView);
    this.filtersControl = new Filters();
    this.filtersControl.addEventListener("FilterChanged" /* FILTER_CHANGED */, this.onFilterChanged, this);
    this.init();
    this.#delegate = delegate;
    this.dataGrid.markColumnAsSortedBy("start-time", DataGrid3.DataGrid.Order.Ascending);
    this.detailsSidebarVisible = true;
  }
  set delegate(delegate) {
    this.#delegate = delegate;
  }
  filters() {
    return [...super.filters(), ...this.filtersControl.filters()];
  }
  set activeSelection(selection) {
    super.activeSelection = selection;
    if (selectionIsEvent(selection)) {
      this.selectEvent(selection.event, true);
    }
  }
  buildTree() {
    this.#eventToTreeNode = /* @__PURE__ */ new WeakMap();
    this.currentTree = this.buildTopDownTree(true, null);
    return this.currentTree;
  }
  indexTreeNode(node) {
    if (node.event) {
      this.#eventToTreeNode.set(node.event, node);
    }
  }
  dataGridNodeForEvent(event) {
    const node = this.#eventToTreeNode.get(event);
    return (node && this.dataGridNodeForTreeNode(node)) ?? null;
  }
  onFilterChanged() {
    const lastSelectedNode = this.lastSelectedNode();
    const selectedEvent = lastSelectedNode?.event;
    this.refreshTree();
    if (selectedEvent) {
      this.selectEvent(selectedEvent, false);
    }
    this.requestUpdate();
  }
  selectEvent(event, expand) {
    const node = this.#eventToTreeNode.get(event);
    if (!node) {
      return;
    }
    this.selectProfileNode(node, false);
    if (expand) {
      this.dataGridNodeForTreeNode(node)?.expand();
    }
  }
  populateColumns(columns) {
    columns.push({
      id: "start-time",
      title: i18nString20(UIStrings20.startTime),
      width: "80px",
      fixedWidth: true,
      sortable: true
    });
    super.populateColumns(columns);
    columns.filter((c) => c.fixedWidth).forEach((c) => {
      c.width = "80px";
    });
  }
  toolbarItems() {
    return this.filtersControl.toolbarItems();
  }
  detailsForNode(node) {
    const parsedTrace = this.parsedTrace;
    if (!parsedTrace) {
      return null;
    }
    const traceEvent = node.event;
    if (!traceEvent) {
      return null;
    }
    return renderNodeDetails(
      TimelineUIUtils.buildTraceEventDetails(parsedTrace, traceEvent, this.linkifier, false, null)
    );
  }
  onHover(node) {
    this.#delegate?.highlightEvent(node?.event ?? null);
  }
};
var Filters = class _Filters extends Common13.ObjectWrapper.ObjectWrapper {
  categoryFilter;
  durationFilter;
  #filters;
  #selectedDurationMs = 0;
  constructor() {
    super();
    this.categoryFilter = new Category();
    this.durationFilter = new IsLong();
    this.#filters = [this.categoryFilter, this.durationFilter];
  }
  filters() {
    return this.#filters;
  }
  toolbarItems() {
    const categories2 = Trace27.Styles.getCategoryStyles();
    return renderFilterToolbar({
      durationPresetsMs: _Filters.durationFilterPresetsMs,
      selectedDurationMs: this.#selectedDurationMs,
      onDurationChange: durationFilterChanged.bind(this),
      categories: categories2,
      onCategoryChange: categoriesFilterChanged.bind(this)
    });
    function durationFilterChanged(minimumRecordDuration) {
      this.#selectedDurationMs = minimumRecordDuration;
      this.durationFilter.setMinimumRecordDuration(Trace27.Types.Timing.Milli(minimumRecordDuration));
      this.notifyFiltersChanged();
    }
    function categoriesFilterChanged(name, checked) {
      const categories3 = Trace27.Styles.getCategoryStyles();
      categories3[name].hidden = !checked;
      this.notifyFiltersChanged();
    }
  }
  notifyFiltersChanged() {
    this.dispatchEventToListeners("FilterChanged" /* FILTER_CHANGED */);
  }
  static durationFilterPresetsMs = [0, 1, 15];
};

// ../../front_end/panels/timeline/ThirdPartyTreeView.ts
var ThirdPartyTreeView_exports = {};
__export(ThirdPartyTreeView_exports, {
  ThirdPartyTreeViewWidget: () => ThirdPartyTreeViewWidget
});
import * as i18n41 from "../../core/i18n/i18n.js";
import * as Trace28 from "../../models/trace/trace.js";
import * as DataGrid5 from "../../ui/legacy/components/data_grid/data_grid.js";
import * as VisualLogging9 from "../../ui/visual_logging/visual_logging.js";

// gen/front_end/panels/timeline/thirdPartyTreeView.css.js
var thirdPartyTreeView_css_default = `/*
 * Copyright 2025 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

:host {
  .background-bar-container {
    /* Dont need the bars in 3p table */
    display: none;
  }

   .timeline-tree-view devtools-toolbar {
    border: 0;
   }

  .timeline-tree-view .data-grid .odd {
    background: none;
  }

  .timeline-tree-view .data-grid {
    border-width: 0 !important; /* stylelint-disable-line declaration-no-important */

    th {
      background-color: var(--sys-color-cdt-base-container);
      font-weight: var(--ref-typeface-weight-medium);
      /* Center to give some gap against sorting triangle */
      text-align: center;

      &.site-column {
        text-align: left;
      }
    }

    tr .numeric-column,
    tr .site-column {
      border-left: none;
      border-bottom: var(--sys-size-1) solid var(--sys-color-divider);
      /* Don't let devtools-button size mess with things */
      contain: strict;
      padding: 0;
      line-height: 21px;
    }

    .bottom-filler-td,
    th.sortable {
      border: none;
    }

    tr {
      height: var(--sys-size-10);
    }

    devtools-button {
      display: inline-flex;
      visibility: hidden;
      margin: 0 var(--sys-size-5) 0 var(--sys-size-3);
      vertical-align: top;
    }

    tr.revealed:hover,
    tr.selected {
     devtools-button {
        visibility: visible;
      }
    }

    /* Default data-grid has this element on the edge of the rows,
      we don't need them for the 3P table. So for now set display to none. */
    .corner,
    &.data-grid-fits-viewport .corner {
      display: none;
    }

    .data-grid-resizer:hover {
        background: linear-gradient(to right, transparent, transparent 2px, var(--sys-color-divider) 2px, var(--sys-color-divider) 3px, transparent 3px) no-repeat 0 0 / 100% 100%;
    }
  }

  .widget.vbox.timeline-tree-view {
    /* See column width comments in populateColumns() */
    max-width: min(100%, 550px);
    min-width: 350px; /* Lower than this, there's not enough room for the entity name */
    padding: 0 0 0 var(--sys-size-6);

    &.is-in-ai-widget {
      /* Displayed below the summary in AI Assistance, so no left
       * padding required */
      padding-left: 0;
      padding-top: var(--sys-size-4);
    }
  }

  .has-max-rows {
    /* 21px for header + max-rows * 22px rows */
    max-height: calc(21px + (var(--max-rows) * 22px));
    padding: var(--sys-size-3) 0;
  }

  /* While timeline treeview name-container uses flexbox to layout, it's overkill for this table's purposes.
     By not using it, we can benefit from text-overflow:ellipsis applying correctly to names and entity-badges */
 .timeline-tree-view .data-grid .name-container {
    display: block;
    padding-left: var(--sys-size-2);

    .activity-name {
      display: inline;
    }

    .activity-icon-container {
      display: none;
    }

    .entity-badge {
      margin-left: var(--sys-size-4);
      font-weight: var(--ref-typeface-weight-medium);
      padding: 0 var(--sys-size-2);
      background-color: var(--sys-color-tonal-container);
      border-radius: var(--sys-shape-corner-extra-small);
      height: var(--sys-size-8);
      line-height: var(--sys-typescale-body4-line-height);
      font-size: var(--sys-typescale-body5-size);
      display: inline-block;
    }
 }
}

.empty-table {
  display: none;
}

/*# sourceURL=${import.meta.resolve("./thirdPartyTreeView.css")} */`;

// ../../front_end/panels/timeline/ThirdPartyTreeView.ts
var UIStrings21 = {
  /**
   * @description Label for an unattributed entity in the 1st / 3rd party tree view.
   */
  unattributed: "[unattributed]",
  /**
   * @description Column header for entity names in the 1st / 3rd party tree view.
   */
  firstOrThirdPartyName: "1st / 3rd party",
  /**
   * @description Column header for the network transfer size in the 1st / 3rd party tree view.
   */
  transferSize: "Transfer size",
  /**
   * @description Column header for the main thread time in the 1st / 3rd party tree view.
   */
  mainThreadTime: "Main thread time"
};
var str_21 = i18n41.i18n.registerUIStrings("panels/timeline/ThirdPartyTreeView.ts", UIStrings21);
var i18nString21 = i18n41.i18n.getLocalizedString.bind(void 0, str_21);
var ThirdPartyTreeViewWidget = class extends TimelineTreeView {
  // By default the TimelineTreeView will auto-select the first row
  // when the grid is refreshed but for the ThirdParty view we only
  // want to do this when the user hovers.
  autoSelectFirstChildOnRefresh = false;
  #onRowHovered;
  #onBottomUpButtonClicked;
  #onRowClicked;
  #isInAIWidget = false;
  constructor(element, view = DEFAULT_VIEW6) {
    super(element, `${VisualLogging9.pane("third-party-tree").track({ hover: true })}`, view);
    this.init();
    this.dataGrid.markColumnAsSortedBy("self", DataGrid5.DataGrid.Order.Descending);
    this.dataGrid.setResizeMethod(DataGrid5.DataGrid.ResizeMethod.NEAREST);
    this.dataGrid.expandNodesWhenArrowing = false;
  }
  isThirdPartyTreeView() {
    return true;
  }
  wasShown() {
    super.wasShown();
    this.registerRequiredCSS(thirdPartyTreeView_css_default);
  }
  set model(model) {
    super.model = model;
    const hasEvents = Boolean(model.selectedEvents && model.selectedEvents.length > 0);
    this.element.classList.toggle("empty-table", !hasEvents);
  }
  buildTree() {
    const parsedTrace = this.parsedTrace;
    const entityMapper = this.entityMapper();
    if (!parsedTrace || !entityMapper) {
      return new Trace28.Extras.TraceTree.BottomUpRootNode([], {
        textFilter: this.textFilter(),
        filters: this.filtersWithoutTextFilter(),
        startTime: this.startTime,
        endTime: this.endTime,
        eventGroupIdCallback: this.#groupingFunction.bind(this)
      });
    }
    const filter = new Trace28.Extras.TraceFilter.VisibleEventsFilter(Trace28.Styles.visibleTypes());
    const node = new Trace28.Extras.TraceTree.BottomUpRootNode(this.selectedEvents, {
      textFilter: this.textFilter(),
      filters: [filter],
      startTime: this.startTime,
      endTime: this.endTime,
      eventGroupIdCallback: this.#groupingFunction.bind(this),
      calculateTransferSize: true,
      // Ensure we group by 3P alongside eventID for correct 3P grouping.
      forceGroupIdCallback: true
    });
    return node;
  }
  /**
   * Third party tree view doesn't require the select feature, as this expands the node.
   */
  selectProfileNode() {
    return;
  }
  #groupingFunction(event) {
    const entity = this.entityMapper()?.entityForEvent(event);
    if (!entity) {
      return "";
    }
    return entity.name;
  }
  populateColumns(columns) {
    columns.push(
      {
        id: "site",
        title: i18nString21(UIStrings21.firstOrThirdPartyName),
        // It's important that this width is the `.widget.vbox.timeline-tree-view` max-width (550)
        // minus the two fixed sizes below. (550-100-105) == 345
        width: "345px",
        // And with this column not-fixed-width and resizingMethod NEAREST, the name-column will appropriately flex.
        sortable: true
      },
      {
        id: "transfer-size",
        title: i18nString21(UIStrings21.transferSize),
        width: "100px",
        // Mostly so there's room for the header plus sorting triangle
        fixedWidth: true,
        sortable: true
      },
      {
        id: "self",
        title: i18nString21(UIStrings21.mainThreadTime),
        width: "120px",
        // Mostly to fit large self-time/main thread time plus devtools-button
        fixedWidth: true,
        sortable: true
      }
    );
  }
  showsFilterControls() {
    return false;
  }
  #compareTransferSize(a, b) {
    const nodeA = a;
    const nodeB = b;
    const transferA = nodeA.profileNode.transferSize ?? 0;
    const transferB = nodeB.profileNode.transferSize ?? 0;
    return transferA - transferB;
  }
  sortingChanged() {
    const columnId = this.dataGrid.sortColumnId();
    if (!columnId) {
      return;
    }
    let sortFunction;
    switch (columnId) {
      case "transfer-size":
        sortFunction = this.#compareTransferSize.bind(this);
        break;
      default:
        sortFunction = super.getSortingFunction(columnId);
        break;
    }
    if (sortFunction) {
      this.dataGrid.sortNodes(sortFunction, !this.dataGrid.isSortOrderAscending());
    }
  }
  onHover(node) {
    if (!node) {
      this.dispatchEventToListeners(TimelineTreeView.Events.TREE_ROW_HOVERED, { node: null });
      return;
    }
    this.#getEventsForEventDispatch(node);
    const events = this.#getEventsForEventDispatch(node);
    this.dispatchEventToListeners(
      TimelineTreeView.Events.TREE_ROW_HOVERED,
      { node, events: events && events.length > 0 ? events : void 0 }
    );
  }
  onClick(node) {
    if (!node) {
      this.dispatchEventToListeners(TimelineTreeView.Events.TREE_ROW_CLICKED, { node: null });
      return;
    }
    const events = this.#getEventsForEventDispatch(node);
    this.dispatchEventToListeners(
      TimelineTreeView.Events.TREE_ROW_CLICKED,
      { node, events: events && events.length > 0 ? events : void 0 }
    );
  }
  // For ThirdPartyTree, we should include everything in our entity mapper for full coverage.
  #getEventsForEventDispatch(node) {
    const mapper = this.entityMapper();
    if (!mapper) {
      return null;
    }
    const entity = mapper.entityForEvent(node.event);
    return entity ? mapper.eventsForEntity(entity) ?? [] : [];
  }
  displayInfoForGroupNode(node) {
    const color = "gray";
    const unattributed = i18nString21(UIStrings21.unattributed);
    const id = typeof node.id === "symbol" ? void 0 : node.id;
    const domainName = id ? this.entityMapper()?.entityForEvent(node.event)?.name || id : void 0;
    return {
      name: domainName || unattributed,
      color
    };
  }
  nodeIsFirstParty(node) {
    const mapper = this.entityMapper();
    if (!mapper) {
      return false;
    }
    const firstParty = mapper.firstPartyEntity();
    return firstParty === mapper.entityForEvent(node.event);
  }
  nodeIsExtension(node) {
    const mapper = this.entityMapper();
    if (!mapper) {
      return false;
    }
    const entity = mapper.entityForEvent(node.event);
    return Boolean(entity) && entity?.category === "Chrome Extension";
  }
  get maxRows() {
    return super.maxRows;
  }
  get isInAIWidget() {
    return this.#isInAIWidget;
  }
  set isInAIWidget(x) {
    this.#isInAIWidget = x;
    this.element.classList.toggle("is-in-ai-widget", x);
  }
  set maxRows(maxRows) {
    super.maxRows = maxRows;
    this.element.style.setProperty("--max-rows", String(maxRows));
    this.element.classList.toggle("has-max-rows", Boolean(maxRows));
  }
  set onRowHovered(callback) {
    if (!this.#onRowHovered) {
      this.addEventListener(TimelineTreeView.Events.TREE_ROW_HOVERED, ({ data }) => {
        this.#onRowHovered?.(data.node, data.events);
      });
    }
    this.#onRowHovered = callback;
  }
  set onBottomUpButtonClicked(callback) {
    if (!this.#onBottomUpButtonClicked) {
      this.addEventListener(TimelineTreeView.Events.BOTTOM_UP_BUTTON_CLICKED, ({ data }) => {
        this.#onBottomUpButtonClicked?.(data);
      });
    }
    this.#onBottomUpButtonClicked = callback;
  }
  set onRowClicked(callback) {
    if (!this.#onRowClicked) {
      this.addEventListener(TimelineTreeView.Events.TREE_ROW_CLICKED, ({ data }) => {
        this.#onRowClicked?.(data.node, data.events);
      });
    }
    this.#onRowClicked = callback;
  }
};

// ../../front_end/panels/timeline/TimelineLayersView.ts
var TimelineLayersView_exports = {};
__export(TimelineLayersView_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW7,
  TimelineLayersView: () => TimelineLayersView
});
import * as UI12 from "../../ui/legacy/legacy.js";
import { html as html10, render as render9 } from "../../ui/lit/lit.js";
import * as LayerViewer from "../layer_viewer/layer_viewer.js";
var { widget: widget5, widgetRef: widgetRef2 } = UI12.Widget;
var DEFAULT_VIEW7 = (input, output, target) => {
  render9(html10`
    <devtools-split-view
        class="timeline-layers-view"
        direction="column"
        sidebar-position="first"
        name="timeline-layers-view">
      <devtools-split-view
          slot="main"
          class="timeline-layers-view-properties"
          direction="column"
          sidebar-position="second"
          name="timeline-layers-view-details">
        <devtools-widget
            slot="main"
            ${widget5(LayerViewer.Layers3DView.Layers3DView, { layerViewHost: input.layerViewHost })}
            ${widgetRef2(LayerViewer.Layers3DView.Layers3DView, (view) => {
    output.snapshotForSelection = (selection) => view.snapshotForSelection(selection);
  })}
            @PaintProfilerRequested=${(event) => {
    input.onPaintProfilerRequested(event.detail);
  }}>
        </devtools-widget>
        <devtools-widget
            slot="sidebar"
            ${widget5(LayerViewer.LayerDetailsView.LayerDetailsView, { layerViewHost: input.layerViewHost })}
            @PaintProfilerRequested=${(event) => {
    input.onPaintProfilerRequested(event.detail);
  }}>
        </devtools-widget>
      </devtools-split-view>
      <devtools-widget
          slot="sidebar"
          ${widget5(LayerViewer.LayerTreeOutline.LayerTreeOutline, { layerViewHost: input.layerViewHost })}>
      </devtools-widget>
    </devtools-split-view>
  `, target);
};
var TimelineLayersView = class extends UI12.Widget.VBox {
  #showPaintProfilerCallback;
  #layerViewHost;
  #view;
  #viewOutput = {};
  #onPaintProfilerRequestedBound = this.#onPaintProfilerRequested.bind(this);
  #frameLayerTree;
  #updateWhenVisible;
  constructor(showPaintProfilerCallback, view = DEFAULT_VIEW7) {
    super(showPaintProfilerCallback instanceof HTMLElement ? showPaintProfilerCallback : void 0);
    this.#view = view;
    if (typeof showPaintProfilerCallback === "function") {
      this.#showPaintProfilerCallback = showPaintProfilerCallback;
    }
    this.#layerViewHost = new LayerViewer.LayerViewHost.LayerViewHost();
  }
  get showPaintProfilerCallback() {
    return this.#showPaintProfilerCallback;
  }
  set showPaintProfilerCallback(callback) {
    this.#showPaintProfilerCallback = callback;
  }
  performUpdate() {
    this.#view(
      {
        layerViewHost: this.#layerViewHost,
        onPaintProfilerRequested: this.#onPaintProfilerRequestedBound
      },
      this.#viewOutput,
      this.contentElement
    );
  }
  showLayerTree(frameLayerTree) {
    this.#frameLayerTree = frameLayerTree;
    if (this.isShowing()) {
      this.update();
    } else {
      this.#updateWhenVisible = true;
    }
  }
  wasShown() {
    super.wasShown();
    this.requestUpdate();
    if (this.#updateWhenVisible) {
      this.#updateWhenVisible = false;
      this.update();
    }
  }
  async #onPaintProfilerRequested(selection) {
    const snapshotWithRect = await this.#viewOutput.snapshotForSelection?.(selection);
    if (snapshotWithRect) {
      this.#showPaintProfilerCallback?.(snapshotWithRect.snapshot);
    }
  }
  update() {
    if (this.#frameLayerTree) {
      void Promise.all([this.#frameLayerTree.layerTreePromise(), this.updateComplete]).then(([layerTree]) => this.#layerViewHost.setLayerTree(layerTree));
    }
  }
};

// ../../front_end/panels/timeline/TimelinePaintProfilerView.ts
var TimelinePaintProfilerView_exports = {};
__export(TimelinePaintProfilerView_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW8,
  IMAGE_VIEW_DEFAULT_VIEW: () => IMAGE_VIEW_DEFAULT_VIEW,
  TimelinePaintImageView: () => TimelinePaintImageView,
  TimelinePaintProfilerView: () => TimelinePaintProfilerView,
  hasPaintProfilerDataForEvent: () => hasPaintProfilerDataForEvent
});
import * as SDK10 from "../../core/sdk/sdk.js";
import * as Trace29 from "../../models/trace/trace.js";
import * as Geometry2 from "../../ui/geometry/geometry.js";
import * as UI13 from "../../ui/legacy/legacy.js";
import { Directives as Directives8, html as html11, render as render10 } from "../../ui/lit/lit.js";
import * as LayerViewer2 from "../layer_viewer/layer_viewer.js";

// gen/front_end/panels/timeline/timelinePaintProfiler.css.js
var timelinePaintProfiler_css_default = `/*
 * Copyright 2016 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  .timeline-paint-profiler-view {
    overflow: hidden;
  }

  .timeline-paint-profiler-view > .timeline-paint-profiler-bar {
    flex: none;
    height: 60px;
    border-bottom: var(--sys-size-1) solid var(--sys-color-divider);
  }

  .paint-profiler-image-view {
    overflow: hidden;
  }

  .paint-profiler-image-view .paint-profiler-image-container {
    transform-origin: 0 0;
  }

  .paint-profiler-image-view .paint-profiler-image-container div {
    border: var(--sys-size-1) solid var(--sys-color-divider);
    z-index: 100;
    position: absolute;
    top: 0;
    left: 0;
  }

  .paint-profiler-image-view img {
    border: solid var(--sys-size-1) var(--sys-color-inverse-surface);
  }
}

/*# sourceURL=${import.meta.resolve("./timelinePaintProfiler.css")} */`;

// ../../front_end/panels/timeline/TracingLayerTree.ts
import * as Common14 from "../../core/common/common.js";
import * as SDK9 from "../../core/sdk/sdk.js";
var TracingLayerTree = class extends SDK9.LayerTreeBase.LayerTreeBase {
  tileById = /* @__PURE__ */ new Map();
  paintProfilerModel;
  constructor(target) {
    super(target);
    this.paintProfilerModel = target?.model(SDK9.PaintProfiler.PaintProfilerModel) ?? null;
  }
  async setLayers(root, layers, paints) {
    const idsToResolve = /* @__PURE__ */ new Set();
    if (root) {
      this.extractNodeIdsToResolve(idsToResolve, {}, root);
    } else if (layers) {
      for (let i = 0; i < layers.length; ++i) {
        this.extractNodeIdsToResolve(idsToResolve, {}, layers[i]);
      }
    }
    await this.resolveBackendNodeIds(idsToResolve);
    const oldLayersById = this.layersById;
    this.layersById = /* @__PURE__ */ new Map();
    this.setContentRoot(null);
    if (root) {
      const convertedLayers = this.#setLayers(oldLayersById, root);
      this.setRoot(convertedLayers);
    } else if (layers) {
      const processedLayers = layers.map(this.#setLayers.bind(this, oldLayersById));
      const contentRoot = this.contentRoot();
      if (!contentRoot) {
        throw new Error("Content root is not set.");
      }
      this.setRoot(contentRoot);
      for (let i = 0; i < processedLayers.length; ++i) {
        if (processedLayers[i].id() !== contentRoot.id()) {
          contentRoot.addChild(processedLayers[i]);
        }
      }
    }
    this.setPaints(paints);
  }
  setTiles(tiles) {
    this.tileById = /* @__PURE__ */ new Map();
    for (const tile of tiles) {
      this.tileById.set(tile.id, tile);
    }
  }
  pictureForRasterTile(tileId) {
    const tile = this.tileById.get("cc::Tile/" + tileId);
    if (!tile) {
      Common14.Console.Console.instance().error(`Tile ${tileId} is missing`);
      return Promise.resolve(null);
    }
    const layer = this.layerById(tile.layer_id);
    if (!layer) {
      Common14.Console.Console.instance().error(`Layer ${tile.layer_id} for tile ${tileId} is not found`);
      return Promise.resolve(null);
    }
    return layer.pictureForRect(tile.content_rect);
  }
  setPaints(paints) {
    for (let i = 0; i < paints.length; ++i) {
      const layer = this.layersById.get(paints[i].layerId());
      if (layer) {
        layer.addPaintEvent(paints[i]);
      }
    }
  }
  #setLayers(oldLayersById, payload) {
    let layer = oldLayersById.get(payload.layer_id);
    if (layer) {
      layer.reset(payload);
    } else {
      layer = new TracingLayer(this.paintProfilerModel, payload);
    }
    this.layersById.set(payload.layer_id, layer);
    if (payload.owner_node) {
      layer.setNode(this.backendNodeIdToNode().get(payload.owner_node) || null);
    }
    if (!this.contentRoot() && layer.drawsContent()) {
      this.setContentRoot(layer);
    }
    for (let i = 0; payload.children && i < payload.children.length; ++i) {
      layer.addChild(this.#setLayers(oldLayersById, payload.children[i]));
    }
    return layer;
  }
  extractNodeIdsToResolve(nodeIdsToResolve, seenNodeIds, payload) {
    const backendNodeId = payload.owner_node;
    if (backendNodeId && !this.backendNodeIdToNode().has(backendNodeId)) {
      nodeIdsToResolve.add(backendNodeId);
    }
    for (let i = 0; payload.children && i < payload.children.length; ++i) {
      this.extractNodeIdsToResolve(nodeIdsToResolve, seenNodeIds, payload.children[i]);
    }
  }
};
var TracingFrameLayerTree = class {
  #target;
  #snapshot;
  #paints = [];
  constructor(target, data) {
    this.#target = target;
    this.#snapshot = data.entry;
    this.#paints = data.paints;
  }
  async layerTreePromise() {
    const data = this.#snapshot.args.snapshot;
    const viewport = data["device_viewport_size"];
    const tiles = data["active_tiles"];
    const rootLayer = data["active_tree"]["root_layer"];
    const layers = data["active_tree"]["layers"];
    const layerTree = new TracingLayerTree(this.#target);
    layerTree.setViewportSize(viewport);
    layerTree.setTiles(tiles);
    await layerTree.setLayers(rootLayer, layers, this.#paints || []);
    return layerTree;
  }
  paints() {
    return this.#paints;
  }
};
var TracingLayer = class {
  parentLayerId;
  parentInternal;
  layerId;
  #node;
  #offsetX;
  #offsetY;
  #width;
  #height;
  #children;
  #quad;
  #scrollRects;
  #gpuMemoryUsage;
  paints;
  compositingReasons;
  compositingReasonIds;
  #drawsContent;
  paintProfilerModel;
  constructor(paintProfilerModel, payload) {
    this.parentLayerId = null;
    this.parentInternal = null;
    this.layerId = "";
    this.#node = null;
    this.#offsetX = -1;
    this.#offsetY = -1;
    this.#width = -1;
    this.#height = -1;
    this.#children = [];
    this.#quad = [];
    this.#scrollRects = [];
    this.#gpuMemoryUsage = -1;
    this.paints = [];
    this.compositingReasons = [];
    this.compositingReasonIds = [];
    this.#drawsContent = false;
    this.paintProfilerModel = paintProfilerModel;
    this.reset(payload);
  }
  reset(payload) {
    this.#node = null;
    this.layerId = String(payload.layer_id);
    this.#offsetX = payload.position[0];
    this.#offsetY = payload.position[1];
    this.#width = payload.bounds.width;
    this.#height = payload.bounds.height;
    this.#children = [];
    this.parentLayerId = null;
    this.parentInternal = null;
    this.#quad = payload.layer_quad || [];
    this.createScrollRects(payload);
    this.compositingReasons = payload.compositing_reasons || [];
    this.compositingReasonIds = payload.compositing_reason_ids || [];
    this.#drawsContent = Boolean(payload.draws_content);
    this.#gpuMemoryUsage = payload.gpu_memory_usage;
    this.paints = [];
  }
  id() {
    return this.layerId;
  }
  parentId() {
    return this.parentLayerId;
  }
  parent() {
    return this.parentInternal;
  }
  isRoot() {
    return !this.parentId();
  }
  children() {
    return this.#children;
  }
  addChild(childParam) {
    const child = childParam;
    if (child.parentInternal) {
      console.assert(false, "Child already has a parent");
    }
    this.#children.push(child);
    child.parentInternal = this;
    child.parentLayerId = this.layerId;
  }
  setNode(node) {
    this.#node = node;
  }
  node() {
    return this.#node;
  }
  nodeForSelfOrAncestor() {
    let layer = this;
    for (; layer; layer = layer.parent()) {
      if (layer.node()) {
        return layer.node();
      }
    }
    return null;
  }
  offsetX() {
    return this.#offsetX;
  }
  offsetY() {
    return this.#offsetY;
  }
  width() {
    return this.#width;
  }
  height() {
    return this.#height;
  }
  transform() {
    return null;
  }
  quad() {
    return this.#quad;
  }
  anchorPoint() {
    return [0.5, 0.5, 0];
  }
  invisible() {
    return false;
  }
  paintCount() {
    return 0;
  }
  lastPaintRect() {
    return null;
  }
  scrollRects() {
    return this.#scrollRects;
  }
  stickyPositionConstraint() {
    return null;
  }
  gpuMemoryUsage() {
    return this.#gpuMemoryUsage;
  }
  snapshots() {
    return this.paints.map(async (paint) => {
      if (!this.paintProfilerModel) {
        return null;
      }
      const snapshot = await getPaintProfilerSnapshot(
        this.paintProfilerModel,
        paint
      );
      if (!snapshot) {
        return null;
      }
      const rect = { x: snapshot.rect[0], y: snapshot.rect[1], width: snapshot.rect[2], height: snapshot.rect[3] };
      return { rect, snapshot: snapshot.snapshot };
    });
  }
  async pictureForRect(targetRect) {
    return await Promise.all(this.paints.map((paint) => paint.picture())).then((pictures) => {
      const filteredPictures = pictures.filter((picture) => picture && rectsOverlap(picture.rect, targetRect));
      const fragments = filteredPictures.map(
        (picture) => ({ x: picture.rect[0], y: picture.rect[1], picture: picture.serializedPicture })
      );
      if (!fragments.length || !this.paintProfilerModel) {
        return null;
      }
      const x0 = fragments.reduce((min, item6) => Math.min(min, item6.x), Infinity);
      const y0 = fragments.reduce((min, item6) => Math.min(min, item6.y), Infinity);
      const rect = { x: targetRect[0] - x0, y: targetRect[1] - y0, width: targetRect[2], height: targetRect[3] };
      return this.paintProfilerModel.loadSnapshotFromFragments(fragments).then(
        (snapshot) => snapshot ? { rect, snapshot } : null
      );
    });
    function segmentsOverlap(a1, a2, b1, b2) {
      console.assert(a1 <= a2 && b1 <= b2, "segments should be specified as ordered pairs");
      return a2 > b1 && a1 < b2;
    }
    function rectsOverlap(a, b) {
      return segmentsOverlap(a[0], a[0] + a[2], b[0], b[0] + b[2]) && segmentsOverlap(a[1], a[1] + a[3], b[1], b[1] + b[3]);
    }
  }
  scrollRectsFromParams(params, type) {
    return { rect: { x: params[0], y: params[1], width: params[2], height: params[3] }, type };
  }
  createScrollRects(payload) {
    const nonPayloadScrollRects = [];
    if (payload.non_fast_scrollable_region) {
      nonPayloadScrollRects.push(this.scrollRectsFromParams(
        payload.non_fast_scrollable_region,
        "NonFastScrollable"
      ));
    }
    if (payload.touch_event_handler_region) {
      nonPayloadScrollRects.push(this.scrollRectsFromParams(
        payload.touch_event_handler_region,
        LayerTree.ScrollRectType.TouchEventHandler
      ));
    }
    if (payload.wheel_event_handler_region) {
      nonPayloadScrollRects.push(this.scrollRectsFromParams(
        payload.wheel_event_handler_region,
        LayerTree.ScrollRectType.WheelEventHandler
      ));
    }
    if (payload.scroll_event_handler_region) {
      nonPayloadScrollRects.push(this.scrollRectsFromParams(
        payload.scroll_event_handler_region,
        LayerTree.ScrollRectType.RepaintsOnScroll
      ));
    }
    this.#scrollRects = nonPayloadScrollRects;
  }
  addPaintEvent(paint) {
    this.paints.push(paint);
  }
  requestCompositingReasons() {
    return Promise.resolve(this.compositingReasons);
  }
  requestCompositingReasonIds() {
    return Promise.resolve(this.compositingReasonIds);
  }
  drawsContent() {
    return this.#drawsContent;
  }
};
async function getPaintProfilerSnapshot(paintProfilerModel, paint) {
  const picture = paint.picture();
  if (!picture || !paintProfilerModel) {
    return null;
  }
  const snapshot = await paintProfilerModel.loadSnapshot(picture.serializedPicture);
  return snapshot ? { rect: picture.rect, snapshot } : null;
}

// ../../front_end/panels/timeline/TimelinePaintProfilerView.ts
var { ifDefined: ifDefined4, styleMap: styleMap5 } = Directives8;
var { widget: widget6 } = UI13.Widget;
var DEFAULT_VIEW8 = (input, _output, target) => {
  render10(
    html11`
    <style>${timelinePaintProfiler_css_default}</style>
    <div class="timeline-paint-profiler-view vbox flex-auto">
      <devtools-widget class="timeline-paint-profiler-bar"
          ${widget6(LayerViewer2.PaintProfilerView.PaintProfilerView, {
      showImageCallback: input.onShowImage,
      snapshotAndLog: { snapshot: input.snapshot, log: input.log, clipRect: input.clipRect }
    })}
          @WindowChanged=${(e) => input.onWindowChanged(e.detail)}>
      </devtools-widget>
      <devtools-split-view direction="column" sidebar-position="first" name="timeline-paint-profiler-log-split">
        <devtools-widget slot="sidebar"
            ${widget6(LayerViewer2.PaintProfilerView.PaintProfilerCommandLogView, {
      commandLog: input.log,
      selectionWindow: input.selectionWindow
    })}>
        </devtools-widget>
        <devtools-widget slot="main"
            ${widget6(TimelinePaintImageView, {
      imageURL: input.imageURL,
      maskRectangle: input.clipRect
    })}>
        </devtools-widget>
      </devtools-split-view>
    </div>`,
    target
  );
};
function hasPaintProfilerDataForEvent(parsedTrace, event) {
  if (!parsedTrace) {
    return false;
  }
  if (Trace29.Types.Events.isPaint(event)) {
    return Boolean(parsedTrace.data.LayerTree.paintsToSnapshots.get(event));
  }
  if (Trace29.Types.Events.isRasterTask(event)) {
    const data = event.args.tileData;
    return Boolean(data && parsedTrace.data.Frames.framesById[data.sourceFrameNumber]?.layerTree);
  }
  return false;
}
var TimelinePaintProfilerView = class extends UI13.Widget.VBox {
  #view;
  #needsUpdateWhenVisible = false;
  #pendingSnapshot = null;
  #event = null;
  #paintProfilerModel = null;
  #lastLoadedSnapshot = null;
  #snapshotRequestId = 0;
  #parsedTrace;
  #snapshot = null;
  #log = [];
  #clipRect = null;
  #selectionWindow = null;
  #imageURL = void 0;
  constructor(element, parsedTrace, view = DEFAULT_VIEW8) {
    super(element);
    this.#parsedTrace = parsedTrace;
    this.#view = view;
  }
  set parsedTrace(parsedTrace) {
    if (this.#parsedTrace === parsedTrace) {
      return;
    }
    this.#parsedTrace = parsedTrace;
    this.reset();
  }
  reset() {
    ++this.#snapshotRequestId;
    this.#releasePendingSnapshot();
    this.#releaseSnapshot();
    this.#event = null;
    this.#paintProfilerModel = null;
    this.#needsUpdateWhenVisible = false;
    this.#snapshot = null;
    this.#log = [];
    this.#clipRect = null;
    this.#selectionWindow = null;
    this.#imageURL = void 0;
    this.requestUpdate();
  }
  wasShown() {
    super.wasShown();
    this.requestUpdate();
    if (this.#needsUpdateWhenVisible) {
      this.#needsUpdateWhenVisible = false;
      this.#updateSnapshot();
    }
  }
  setSnapshot(snapshot) {
    if (this.#pendingSnapshot !== snapshot) {
      this.#releasePendingSnapshot();
    }
    this.#releaseSnapshot();
    this.#pendingSnapshot = snapshot;
    this.#event = null;
    this.#updateWhenVisible();
  }
  setEvent(paintProfilerModel, event) {
    this.#releasePendingSnapshot();
    this.#releaseSnapshot();
    this.#paintProfilerModel = paintProfilerModel;
    this.#event = event;
    this.#updateWhenVisible();
    return hasPaintProfilerDataForEvent(this.#parsedTrace, event);
  }
  #updateWhenVisible() {
    if (this.isShowing()) {
      this.#updateSnapshot();
    } else {
      this.#needsUpdateWhenVisible = true;
    }
  }
  async #rasterTilePromise(rasterEvent) {
    const data = rasterEvent.args.tileData;
    if (!data) {
      return null;
    }
    if (!data.tileId.id_ref) {
      return null;
    }
    const target = SDK10.TargetManager.TargetManager.instance().rootTarget();
    if (!target) {
      return null;
    }
    const frame = this.#parsedTrace?.data.Frames.framesById[data.sourceFrameNumber];
    if (!frame?.layerTree) {
      return null;
    }
    const layerTree = new TracingFrameLayerTree(
      target,
      frame.layerTree
    );
    const tracingLayerTree = await layerTree.layerTreePromise();
    return tracingLayerTree ? await tracingLayerTree.pictureForRasterTile(data.tileId.id_ref) : null;
  }
  #updateSnapshot() {
    const requestId = ++this.#snapshotRequestId;
    this.#snapshot = null;
    this.#log = [];
    this.#selectionWindow = null;
    this.requestUpdate();
    let snapshotPromise;
    if (this.#pendingSnapshot) {
      const pendingSnapshot = this.#pendingSnapshot;
      this.#pendingSnapshot = null;
      snapshotPromise = Promise.resolve({ rect: null, snapshot: pendingSnapshot });
    } else if (this.#event && this.#paintProfilerModel && Trace29.Types.Events.isPaint(this.#event)) {
      const snapshotEvent = this.#parsedTrace?.data.LayerTree.paintsToSnapshots.get(this.#event);
      if (snapshotEvent) {
        const encodedData = snapshotEvent.args.snapshot.skp64;
        snapshotPromise = this.#paintProfilerModel.loadSnapshot(encodedData).then((snapshot) => {
          return snapshot && { rect: null, snapshot };
        });
      } else {
        snapshotPromise = Promise.resolve(null);
      }
    } else if (this.#event && Trace29.Types.Events.isRasterTask(this.#event)) {
      snapshotPromise = this.#rasterTilePromise(this.#event);
    } else {
      console.assert(false, "Unexpected event type or no snapshot");
      return;
    }
    void snapshotPromise.then((snapshotWithRect) => {
      if (requestId !== this.#snapshotRequestId) {
        snapshotWithRect?.snapshot.release();
        return;
      }
      this.#releaseSnapshot();
      if (!snapshotWithRect) {
        this.#imageURL = void 0;
        this.requestUpdate();
        return;
      }
      const snapshot = snapshotWithRect.snapshot;
      this.#lastLoadedSnapshot = snapshot;
      this.#clipRect = snapshotWithRect.rect;
      this.requestUpdate();
      void snapshot.commandLog().then((log) => onCommandLogDone.call(this, snapshot, snapshotWithRect.rect, log || []));
    });
    function onCommandLogDone(snapshot, clipRect, log) {
      if (requestId !== this.#snapshotRequestId) {
        return;
      }
      this.#snapshot = snapshot;
      this.#log = log || [];
      this.#clipRect = clipRect;
      this.#selectionWindow = null;
      this.requestUpdate();
    }
  }
  #releasePendingSnapshot() {
    if (!this.#pendingSnapshot) {
      return;
    }
    this.#pendingSnapshot.release();
    this.#pendingSnapshot = null;
  }
  #releaseSnapshot() {
    if (!this.#lastLoadedSnapshot) {
      return;
    }
    this.#lastLoadedSnapshot.release();
    this.#lastLoadedSnapshot = null;
  }
  #onShowImage = (imageURL) => {
    this.#imageURL = imageURL;
    this.requestUpdate();
  };
  #onWindowChanged = (selectionWindow) => {
    this.#selectionWindow = selectionWindow;
    this.requestUpdate();
  };
  performUpdate() {
    const input = {
      snapshot: this.#snapshot,
      log: this.#log,
      clipRect: this.#clipRect,
      selectionWindow: this.#selectionWindow,
      imageURL: this.#imageURL,
      onShowImage: this.#onShowImage,
      onWindowChanged: this.#onWindowChanged
    };
    this.#view(input, void 0, this.contentElement);
  }
};
var IMAGE_VIEW_DEFAULT_VIEW = (input, _output, target) => {
  const onLoad = (event) => {
    if (event.target instanceof HTMLImageElement) {
      input.onImageLoaded(event.target.naturalWidth, event.target.naturalHeight);
    }
  };
  render10(
    html11`
        <style>${timelinePaintProfiler_css_default}</style>
        <div class="paint-profiler-image-view fill">
          <div class="paint-profiler-image-container"
              ?hidden=${input.imageContainerHidden}
              style=${styleMap5({ "-webkit-transform": input.imageContainerWebKitTransform })}>
            <img src=${ifDefined4(input.imageURL || void 0)} @load=${onLoad}>
            <div style=${styleMap5({
      display: input.maskElementHidden ? "none" : "block",
      ...input.maskElementStyle
    })}>
            </div>
          </div>
        </div>`,
    target
  );
};
var TimelinePaintImageView = class extends UI13.Widget.Widget {
  transformController;
  #maskRectangle = null;
  #inputData = {
    maskElementHidden: true,
    imageContainerHidden: true,
    imageURL: "",
    imageContainerWebKitTransform: "",
    maskElementStyle: {}
  };
  #view;
  #imageElementDimensions;
  constructor(element, view = IMAGE_VIEW_DEFAULT_VIEW) {
    super(element);
    this.#view = view;
    this.transformController = new LayerViewer2.TransformController.TransformController(this.contentElement, true);
    this.transformController.addEventListener(
      LayerViewer2.TransformController.Events.TRANSFORM_CHANGED,
      this.updateImagePosition,
      this
    );
  }
  wasShown() {
    super.wasShown();
    this.requestUpdate();
  }
  onResize() {
    this.requestUpdate();
    this.updateImagePosition();
  }
  updateImagePosition() {
    if (!this.#imageElementDimensions) {
      return;
    }
    const width = this.#imageElementDimensions.naturalWidth;
    const height = this.#imageElementDimensions.naturalHeight;
    const clientWidth = this.contentElement.clientWidth;
    const clientHeight = this.contentElement.clientHeight;
    const paddingFraction = 0.1;
    const paddingX = clientWidth * paddingFraction;
    const scale = clientHeight / height;
    const oldMaskStyle = JSON.stringify(this.#inputData.maskElementStyle);
    let newMaskStyle = {};
    if (this.#maskRectangle) {
      newMaskStyle = {
        width: width + "px",
        height: height + "px",
        borderLeftWidth: this.#maskRectangle.x + "px",
        borderTopWidth: this.#maskRectangle.y + "px",
        borderRightWidth: width - this.#maskRectangle.x - this.#maskRectangle.width + "px",
        borderBottomWidth: height - this.#maskRectangle.y - this.#maskRectangle.height + "px"
      };
    }
    this.#inputData.maskElementStyle = newMaskStyle;
    if (!this.transformController) {
      return;
    }
    this.transformController.setScaleConstraints(0.5, 10 / scale);
    let matrix = new WebKitCSSMatrix().scale(this.transformController.scale(), this.transformController.scale()).translate(clientWidth / 2, clientHeight / 2).scale(scale, scale).translate(-width / 2, -height / 2);
    const bounds = Geometry2.boundsForTransformedPoints(matrix, [0, 0, 0, width, height, 0]);
    this.transformController.clampOffsets(paddingX - bounds.maxX, clientWidth - paddingX - bounds.minX, 0, 0);
    matrix = new WebKitCSSMatrix().translate(this.transformController.offsetX(), this.transformController.offsetY()).multiply(matrix);
    const oldTransform = this.#inputData.imageContainerWebKitTransform;
    const newTransform = matrix.toString();
    this.#inputData.imageContainerWebKitTransform = newTransform;
    if (oldTransform !== newTransform || oldMaskStyle !== JSON.stringify(newMaskStyle)) {
      this.requestUpdate();
    }
  }
  set imageURL(imageURL) {
    if (this.imageURL === imageURL) {
      return;
    }
    this.#imageElementDimensions = void 0;
    this.#inputData.maskElementStyle = {};
    this.#inputData.imageContainerWebKitTransform = "";
    this.#inputData.imageContainerHidden = !imageURL;
    this.#inputData.imageURL = imageURL ?? "";
    this.requestUpdate();
  }
  get imageURL() {
    return this.#inputData.imageContainerHidden ? void 0 : this.#inputData.imageURL;
  }
  set maskRectangle(maskRectangle) {
    if (this.#maskRectangle === maskRectangle) {
      return;
    }
    this.#maskRectangle = maskRectangle;
    this.#inputData.maskElementHidden = !maskRectangle;
    this.updateImagePosition();
    this.requestUpdate();
  }
  get maskRectangle() {
    return this.#maskRectangle;
  }
  #onImageLoaded = (naturalWidth, naturalHeight) => {
    this.#imageElementDimensions = { naturalHeight, naturalWidth };
    this.updateImagePosition();
  };
  showImage(imageURL) {
    this.imageURL = imageURL;
  }
  setMask(maskRectangle) {
    this.maskRectangle = maskRectangle;
  }
  performUpdate() {
    this.#view({ ...this.#inputData, onImageLoaded: this.#onImageLoaded }, void 0, this.contentElement);
  }
};

// ../../front_end/panels/timeline/TimelineSelectorStatsView.ts
import "../../ui/components/linkifier/linkifier.js";
import "../../ui/legacy/components/data_grid/data_grid.js";
import * as i18n43 from "../../core/i18n/i18n.js";
import * as SDK11 from "../../core/sdk/sdk.js";
import * as Trace30 from "../../models/trace/trace.js";
import * as UI14 from "../../ui/legacy/legacy.js";
import { html as html12, render as render11 } from "../../ui/lit/lit.js";
import * as VisualLogging10 from "../../ui/visual_logging/visual_logging.js";

// gen/front_end/panels/timeline/timelineSelectorStatsView.css.js
var timelineSelectorStatsView_css_default = `/*
 * Copyright 2025 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  devtools-data-grid {
    flex: auto;
  }
}

/*# sourceURL=${import.meta.resolve("./timelineSelectorStatsView.css")} */`;

// ../../front_end/panels/timeline/TimelineSelectorStatsView.ts
import * as Utils4 from "./utils/utils.js";
var UIStrings22 = {
  /**
   * @description Accessible name for the selector stats data grid in the Performance panel.
   */
  selectorStats: "Selector stats",
  /**
   * @description Column header for elapsed time in the selector stats data grid.
   */
  elapsed: "Elapsed (ms)",
  /**
   * @description Tooltip explanation for the elapsed time column in the selector stats data grid.
   */
  elapsedExplanation: "Elapsed time spent matching a selector against the DOM in milliseconds",
  /**
   * @description Column header for the percentage of slow-path non-matches in the selector stats data grid.
   */
  slowPathNonMatches: "% of slow-path non-matches",
  /**
   * @description Tooltip explanation for the slow-path non-matches column in the selector stats data grid.
   */
  slowPathNonMatchesExplanation: "The percentage of non-matching nodes (match attempts \u2212 match count) that couldn\u2019t be quickly ruled out by the bloom filter due to high selector complexity. Lower is better.",
  /**
   * @description Column header for match attempts in the selector stats data grid.
   */
  matchAttempts: "Match attempts",
  /**
   * @description Tooltip explanation for the match attempts column in the selector stats data grid.
   */
  matchAttemptsExplanation: "Count of nodes that the engine attempted to match against a style rule",
  /**
   * @description Column header for match count in the selector stats data grid.
   */
  matchCount: "Match count",
  /**
   * @description Tooltip explanation for the match count column in the selector stats data grid.
   */
  matchCountExplanation: "Count of nodes that matched a style rule",
  /**
   * @description Column header for the CSS selector in the selector stats data grid.
   */
  selector: "Selector",
  /**
   * @description Tooltip explanation for the selector column in the selector stats data grid.
   */
  selectorExplanation: "CSS selector text of a style rule",
  /**
   * @description Column header for the stylesheet link in the selector stats data grid.
   */
  styleSheetId: "Style sheet",
  /**
   * @description Tooltip explanation for the style sheet column in the selector stats data grid.
   */
  styleSheetIdExplanation: "Links to the selector rule definition in the style sheets. Note that a selector rule could be defined in multiple places in a style sheet or defined in multiple style sheets. Selector rules from browser user-agent style sheet or dynamic style sheets don\u2019t have a link.",
  /**
   * @description Context menu item to copy the selector stats table to clipboard.
   */
  copyTable: "Copy table",
  /**
   * @description Cell value displayed when a stylesheet source file cannot be linked.
   */
  unableToLink: "Unable to link",
  /**
   * @description Tooltip displayed when a stylesheet source file cannot be linked via its ID.
   * @example {style-sheet-4} PH1
   */
  unableToLinkViaStyleSheetId: "Unable to link via {PH1}",
  /**
   * @description Screen reader announcement when the selector stats table is copied to clipboard.
   */
  tableCopiedToClipboard: "Table copied to clipboard",
  /**
   * @description Row description for the aggregated totals of all selectors in the selector stats data grid.
   */
  totalForAllSelectors: "(Totals for all selectors)",
  /**
   * @description Link text showing the line and column number of a selector rule in a stylesheet.
   * @example {256} PH1
   * @example {14} PH2
   */
  lineNumber: "Line {PH1}:{PH2}",
  /**
   * @description Column header for invalidation count in the selector stats data grid.
   */
  invalidationCount: "Invalidation count",
  /**
   * @description Tooltip explanation for the invalidation count column in the selector stats data grid.
   */
  invalidationCountExplanation: "Aggregated count of invalidations on nodes and subsequently had style recalculated, all of which are matched by this selector. Note that a node can be invalidated multiple times and by multiple selectors."
};
var str_22 = i18n43.i18n.registerUIStrings("panels/timeline/TimelineSelectorStatsView.ts", UIStrings22);
var i18nString22 = i18n43.i18n.getLocalizedString.bind(void 0, str_22);
var SelectorTimingsKey = Trace30.Types.Events.SelectorTimingsKey;
var DEFAULT_VIEW9 = (input, _output, target) => {
  render11(
    html12`
      <style>${timelineSelectorStatsView_css_default}</style>
      <devtools-data-grid striped name=${i18nString22(UIStrings22.selectorStats)}
          @contextmenu=${input.onContextMenu.bind(input)}>
        <table>
          <tr>
            <th id=${SelectorTimingsKey.Elapsed} weight="1" sortable hideable align="right">
              <span title=${i18nString22(UIStrings22.elapsedExplanation)}>
              ${i18nString22(UIStrings22.elapsed)}</span>
            </th>
            <th id=${SelectorTimingsKey.InvalidationCount} weight="1.5" sortable hideable>
              <span title=${i18nString22(UIStrings22.invalidationCountExplanation)}>${i18nString22(UIStrings22.invalidationCount)}</span>
            </th>
            <th id=${SelectorTimingsKey.MatchAttempts} weight="1" sortable hideable align="right">
              <span title=${i18nString22(UIStrings22.matchAttemptsExplanation)}>
              ${i18nString22(UIStrings22.matchAttempts)}</span>
            </th>
            <th id=${SelectorTimingsKey.MatchCount} weight="1" sortable hideable align="right">
              <span title=${i18nString22(UIStrings22.matchCountExplanation)}>
              ${i18nString22(UIStrings22.matchCount)}</span>
            </th>
            <th id=${SelectorTimingsKey.RejectPercentage} weight="1" sortable hideable align="right">
              <span title=${i18nString22(UIStrings22.slowPathNonMatchesExplanation)}>${i18nString22(UIStrings22.slowPathNonMatches)}</span>
            </th>
            <th id=${SelectorTimingsKey.Selector} weight="3" sortable hideable>
              <span title=${i18nString22(UIStrings22.selectorExplanation)}>
              ${i18nString22(UIStrings22.selector)}</span>
            </th>
            <th id=${SelectorTimingsKey.StyleSheetId} weight="1.5" sortable hideable>
              <span title=${i18nString22(UIStrings22.styleSheetIdExplanation)}>
              ${i18nString22(UIStrings22.styleSheetId)}</span>
            </th>
          </tr>
          ${input.timings.map((timing) => {
      const nonMatches = timing[SelectorTimingsKey.MatchAttempts] - timing[SelectorTimingsKey.MatchCount];
      const slowPathNonMatches = (nonMatches ? 1 - timing[SelectorTimingsKey.FastRejectCount] / nonMatches : 0) * 100;
      const styleSheetId = timing[SelectorTimingsKey.StyleSheetId];
      const locations = timing.locations;
      const locationMessage = locations ? null : locations === null ? "" : i18nString22(UIStrings22.unableToLinkViaStyleSheetId, { PH1: styleSheetId });
      return html12`<tr>
            <td data-value=${timing[SelectorTimingsKey.Elapsed]}>
              ${(timing[SelectorTimingsKey.Elapsed] / 1e3).toFixed(3)}
            </td>
            <td title=${timing[SelectorTimingsKey.InvalidationCount]}>
              ${timing[SelectorTimingsKey.InvalidationCount]}
            </td>
            <td>${timing[SelectorTimingsKey.MatchAttempts]}</td>
            <td>${timing[SelectorTimingsKey.MatchCount]}</td>
            <td data-value=${slowPathNonMatches}>
              ${slowPathNonMatches.toFixed(1)}
            </td>
            <td title=${timing[SelectorTimingsKey.Selector]}>
             ${timing[SelectorTimingsKey.Selector]}
            </td>
            <td data-value=${styleSheetId}>${locations ? html12`${locations.map((location, itemIndex) => html12`
                <devtools-linkifier .data=${location}></devtools-linkifier
                >${itemIndex !== locations.length - 1 ? "," : ""}`)}` : locationMessage}
            </td>
          </tr>`;
    })}
        </table>
      </devtools-data-grid>`,
    target,
    { container: { attributes: { jslog: `${VisualLogging10.pane("selector-stats").track({ resize: true })}` } } }
  );
};
var TimelineSelectorStatsView = class extends UI14.Widget.VBox {
  #selectorLocations;
  #parsedTrace = null;
  /**
   * We store the last event (or array of events) that we renderered. We do
   * this because as the user zooms around the panel this view is updated,
   * however if the set of events that are populating the view is the same as it
   * was the last time, we can bail without doing any re-rendering work.
   * If the user views a single event, this will be set to that single event, but if they are viewing a range of events, this will be set to an array.
   * If it's null, that means we have not rendered yet.
   */
  #lastStatsSourceEventOrEvents = null;
  #view;
  #timings = [];
  constructor(element, parsedTrace = null, view = DEFAULT_VIEW9) {
    super(element);
    this.#view = view;
    this.#selectorLocations = /* @__PURE__ */ new Map();
    this.#parsedTrace = parsedTrace;
    this.requestUpdate();
  }
  set parsedTrace(parsedTrace) {
    if (this.#parsedTrace === parsedTrace) {
      return;
    }
    this.#parsedTrace = parsedTrace;
    this.#selectorLocations.clear();
    this.#lastStatsSourceEventOrEvents = null;
    this.#timings = [];
    this.requestUpdate();
  }
  wasShown() {
    super.wasShown();
    this.requestUpdate();
  }
  #onContextMenu(e) {
    const { menu } = e.detail;
    menu.defaultSection().appendItem(i18nString22(UIStrings22.copyTable), () => {
      const tableData = [];
      const columnName = [
        i18nString22(UIStrings22.elapsed),
        i18nString22(UIStrings22.matchAttempts),
        i18nString22(UIStrings22.matchCount),
        i18nString22(UIStrings22.slowPathNonMatches),
        i18nString22(UIStrings22.selector),
        i18nString22(UIStrings22.styleSheetId)
      ];
      tableData.push(columnName.join("	"));
      for (const timing of this.#timings) {
        const nonMatches = timing[SelectorTimingsKey.MatchAttempts] - timing[SelectorTimingsKey.MatchCount];
        const slowPathNonMatches = (nonMatches ? 1 - timing[SelectorTimingsKey.FastRejectCount] / nonMatches : 0) * 100;
        const styleSheetId = timing[SelectorTimingsKey.StyleSheetId];
        let linkData = "";
        const target = SDK11.TargetManager.TargetManager.instance().primaryPageTarget();
        const cssModel = target?.model(SDK11.CSSModel.CSSModel);
        if (cssModel) {
          const styleSheetHeader = cssModel.styleSheetHeaderForId(styleSheetId);
          if (styleSheetHeader) {
            linkData = styleSheetHeader.resourceURL().toString();
          }
        }
        if (!linkData) {
          linkData = i18nString22(UIStrings22.unableToLink);
        }
        tableData.push([
          timing[SelectorTimingsKey.Elapsed] / 1e3,
          timing[SelectorTimingsKey.MatchAttempts],
          timing[SelectorTimingsKey.MatchCount],
          slowPathNonMatches,
          timing[SelectorTimingsKey.Selector],
          linkData
        ].join("	"));
      }
      const data = tableData.join("\n");
      UI14.UIUtils.copyTextToClipboard(data, i18nString22(UIStrings22.tableCopiedToClipboard));
    });
  }
  performUpdate() {
    const viewInput = {
      timings: this.#timings,
      onContextMenu: (event) => {
        this.#onContextMenu(event);
      }
    };
    this.#view(viewInput, void 0, this.contentElement);
  }
  #getDescendentNodeCount(node) {
    if (!node) {
      return 0;
    }
    let numberOfDescendentNode = 1;
    const childNodes = node.children();
    if (childNodes) {
      for (const childNode of childNodes) {
        numberOfDescendentNode += this.#getDescendentNodeCount(childNode);
      }
    }
    return numberOfDescendentNode;
  }
  async #updateInvalidationCount(events) {
    if (!this.#parsedTrace) {
      return;
    }
    const invalidatedNodes = this.#parsedTrace.data.SelectorStats.invalidatedNodeList;
    const invalidatedNodeMap = /* @__PURE__ */ new Map();
    const frameIdBackendNodeIdsMap = /* @__PURE__ */ new Map();
    for (const { frame, backendNodeId } of invalidatedNodes) {
      if (!frameIdBackendNodeIdsMap.has(frame)) {
        frameIdBackendNodeIdsMap.set(frame, /* @__PURE__ */ new Set());
      }
      frameIdBackendNodeIdsMap.get(frame)?.add(backendNodeId);
    }
    const invalidatedNodeIdMap = /* @__PURE__ */ new Map();
    for (const [frameId, backendNodeIds] of frameIdBackendNodeIdsMap) {
      const backendNodeIdMap = await Utils4.EntryNodes.domNodesForBackendIds(frameId, backendNodeIds);
      invalidatedNodeIdMap.set(frameId, backendNodeIdMap);
    }
    for (const invalidatedNode of invalidatedNodes) {
      const invalidatedNodeDomNode = invalidatedNodeIdMap.get(invalidatedNode.frame)?.get(invalidatedNode.backendNodeId) ?? null;
      for (const selector of invalidatedNode.selectorList) {
        const key = [
          selector.selector,
          selector.styleSheetId,
          invalidatedNode.frame,
          invalidatedNode.lastRecalcStyleEventTs
        ].join("-");
        if (invalidatedNodeMap.has(key)) {
          const nodes = invalidatedNodeMap.get(key);
          nodes?.nodeList.push(invalidatedNodeDomNode);
        } else {
          invalidatedNodeMap.set(key, { subtree: invalidatedNode.subtree, nodeList: [invalidatedNodeDomNode] });
        }
      }
    }
    for (const event of events) {
      const selectorStats = event ? this.#parsedTrace.data.SelectorStats.dataForRecalcStyleEvent.get(event) : void 0;
      if (!selectorStats) {
        continue;
      }
      const frameId = event.args.beginData?.frame;
      for (const timing of selectorStats.timings) {
        timing.invalidation_count = 0;
        const key = [timing.selector, timing.style_sheet_id, frameId, event.ts].join("-");
        const nodes = invalidatedNodeMap.get(key);
        if (nodes === void 0) {
          continue;
        }
        for (const node of nodes.nodeList) {
          if (nodes.subtree) {
            timing.invalidation_count += this.#getDescendentNodeCount(node);
          } else {
            timing.invalidation_count += 1;
          }
        }
      }
    }
  }
  async #aggregateEvents(events) {
    if (!this.#parsedTrace) {
      return;
    }
    const timings = [];
    const selectorMap = /* @__PURE__ */ new Map();
    const sums = {
      [SelectorTimingsKey.Elapsed]: 0,
      [SelectorTimingsKey.MatchAttempts]: 0,
      [SelectorTimingsKey.MatchCount]: 0,
      [SelectorTimingsKey.FastRejectCount]: 0,
      [SelectorTimingsKey.InvalidationCount]: 0
    };
    if (Array.isArray(this.#lastStatsSourceEventOrEvents)) {
      if (this.#lastStatsSourceEventOrEvents.length === events.length && events.every((event, index) => {
        const previousEvents = this.#lastStatsSourceEventOrEvents;
        return event === previousEvents[index];
      })) {
        return;
      }
    }
    this.#lastStatsSourceEventOrEvents = events;
    await this.#updateInvalidationCount(events);
    for (let i = 0; i < events.length; i++) {
      const event = events[i];
      const selectorStats = event ? this.#parsedTrace.data.SelectorStats.dataForRecalcStyleEvent.get(event) : void 0;
      if (!selectorStats) {
        continue;
      }
      const data = selectorStats.timings;
      for (const timing of data) {
        const key = timing[SelectorTimingsKey.Selector] + "_" + timing[SelectorTimingsKey.StyleSheetId];
        const findTiming = selectorMap.get(key);
        if (findTiming !== void 0) {
          findTiming[SelectorTimingsKey.Elapsed] += timing[SelectorTimingsKey.Elapsed];
          findTiming[SelectorTimingsKey.FastRejectCount] += timing[SelectorTimingsKey.FastRejectCount];
          findTiming[SelectorTimingsKey.MatchAttempts] += timing[SelectorTimingsKey.MatchAttempts];
          findTiming[SelectorTimingsKey.MatchCount] += timing[SelectorTimingsKey.MatchCount];
          findTiming[SelectorTimingsKey.InvalidationCount] += timing[SelectorTimingsKey.InvalidationCount];
        } else {
          selectorMap.set(key, structuredClone(timing));
        }
        sums[SelectorTimingsKey.Elapsed] += timing[SelectorTimingsKey.Elapsed];
        sums[SelectorTimingsKey.MatchAttempts] += timing[SelectorTimingsKey.MatchAttempts];
        sums[SelectorTimingsKey.MatchCount] += timing[SelectorTimingsKey.MatchCount];
        sums[SelectorTimingsKey.FastRejectCount] += timing[SelectorTimingsKey.FastRejectCount];
        sums[SelectorTimingsKey.InvalidationCount] += timing[SelectorTimingsKey.InvalidationCount];
      }
    }
    if (selectorMap.size > 0) {
      selectorMap.forEach((timing) => {
        timings.push(timing);
      });
      selectorMap.clear();
    } else {
      this.#timings = [];
      return;
    }
    timings.unshift({
      [SelectorTimingsKey.Elapsed]: sums[SelectorTimingsKey.Elapsed],
      [SelectorTimingsKey.FastRejectCount]: sums[SelectorTimingsKey.FastRejectCount],
      [SelectorTimingsKey.MatchAttempts]: sums[SelectorTimingsKey.MatchAttempts],
      [SelectorTimingsKey.MatchCount]: sums[SelectorTimingsKey.MatchCount],
      [SelectorTimingsKey.Selector]: i18nString22(UIStrings22.totalForAllSelectors),
      [SelectorTimingsKey.StyleSheetId]: "n/a",
      [SelectorTimingsKey.InvalidationCount]: sums[SelectorTimingsKey.InvalidationCount]
    });
    this.#timings = await this.#processSelectorTimings(timings);
  }
  setAggregatedEvents(events) {
    if (!this.#parsedTrace) {
      return;
    }
    void this.#aggregateEvents(events).then(() => {
      this.requestUpdate();
    });
  }
  async #processSelectorTimings(timings) {
    async function toSourceFileLocation(cssModel2, styleSheetId, selectorText, selectorLocations) {
      if (!cssModel2) {
        return void 0;
      }
      const styleSheetHeader = cssModel2.styleSheetHeaderForId(styleSheetId);
      if (!styleSheetHeader?.resourceURL()) {
        return void 0;
      }
      const key = JSON.stringify({ selectorText, styleSheetId });
      let ranges = selectorLocations.get(key);
      if (!ranges) {
        const result = await cssModel2.agent.invoke_getLocationForSelector({ styleSheetId, selectorText });
        if (result.getError() || !result.ranges) {
          return void 0;
        }
        ranges = result.ranges;
        selectorLocations.set(key, ranges);
      }
      const linkData = ranges.map((range) => {
        return {
          url: styleSheetHeader.resourceURL(),
          lineNumber: range.startLine,
          columnNumber: range.startColumn,
          linkText: i18nString22(UIStrings22.lineNumber, { PH1: range.startLine + 1, PH2: range.startColumn + 1 }),
          title: `${styleSheetHeader.id} line ${range.startLine + 1}:${range.startColumn + 1}`
        };
      });
      return linkData;
    }
    const target = SDK11.TargetManager.TargetManager.instance().primaryPageTarget();
    const cssModel = target?.model(SDK11.CSSModel.CSSModel);
    if (!cssModel) {
      return [];
    }
    return await Promise.all(
      timings.sort((a, b) => b[SelectorTimingsKey.Elapsed] - a[SelectorTimingsKey.Elapsed]).map(async (x) => {
        const styleSheetId = x[SelectorTimingsKey.StyleSheetId];
        const selectorText = x[SelectorTimingsKey.Selector].trim();
        const locations = styleSheetId === "n/a" ? null : await toSourceFileLocation(cssModel, styleSheetId, selectorText, this.#selectorLocations);
        return { ...x, locations };
      })
    );
  }
};

// ../../front_end/panels/timeline/TimelineDetailsView.ts
var UIStrings23 = {
  /**
   * @description Title for the summary tab in the details view of the Performance panel.
   */
  summary: "Summary",
  /**
   * @description Title for the bottom-up tab in the details view of the Performance panel.
   */
  bottomup: "Bottom-up",
  /**
   * @description Title for the call tree tab in the details view of the Performance panel.
   */
  callTree: "Call tree",
  /**
   * @description Title for the event log tab in the details view of the Performance panel.
   */
  eventLog: "Event log",
  /**
   * @description Title for the paint profiler tab in the details view of the Performance panel.
   */
  paintProfiler: "Paint profiler",
  /**
   * @description Title for the layers tab in the details view of the Performance panel.
   */
  layers: "Layers",
  /**
   * @description Title for the selector stats tab in the details view of the Performance panel.
   */
  selectorStats: "Selector stats"
};
var str_23 = i18n45.i18n.registerUIStrings("panels/timeline/TimelineDetailsView.ts", UIStrings23);
var i18nString23 = i18n45.i18n.getLocalizedString.bind(void 0, str_23);
var { widget: widget7, widgetRef: widgetRef3 } = UI15.Widget;
var Tab = /* @__PURE__ */ ((Tab2) => {
  Tab2["Details"] = "details";
  Tab2["EventLog"] = "event-log";
  Tab2["CallTree"] = "call-tree";
  Tab2["BottomUp"] = "bottom-up";
  Tab2["PaintProfiler"] = "paint-profiler";
  Tab2["LayerViewer"] = "layer-viewer";
  Tab2["SelectorStats"] = "selector-stats";
  return Tab2;
})(Tab || {});
function isTab(tabId) {
  return Object.values(Tab).includes(tabId);
}
function isRangeTab(tab) {
  return tab === "bottom-up" /* BottomUp */ || tab === "call-tree" /* CallTree */ || tab === "event-log" /* EventLog */;
}
function revealNodeInBottomUpTree(bottomUp, node, groupBySetting) {
  if (groupBySetting) {
    bottomUp.setGroupBySetting(groupBySetting);
    bottomUp.refreshTree();
  }
  if (!node) {
    return;
  }
  const gridNode = node.isGroupNode() ? bottomUp.dataGrid.rootNode().children.find((child) => child instanceof GridNode && child.profileNode.id === node.id) ?? null : bottomUp.gridNodeForEvent(node.event);
  if (!gridNode) {
    return;
  }
  bottomUp.selectProfileNode(gridNode.profileNode, true);
  gridNode.expand();
}
function renderLayerViewerTab(onPaintProfilerRequested, output) {
  return html13`
    <devtools-widget
        id=${"layer-viewer" /* LayerViewer */}
        label=${i18nString23(UIStrings23.layers)}
        ${widget7(TimelineLayersView, { showPaintProfilerCallback: onPaintProfilerRequested })}
        ${widgetRef3(TimelineLayersView, (layersView) => {
    output.showLayerTree = (layerTree) => layersView.showLayerTree(layerTree);
  })}></devtools-widget>`;
}
function renderPaintProfilerTab(paintProfiler, output) {
  return html13`
    <devtools-widget
        id=${"paint-profiler" /* PaintProfiler */}
        label=${i18nString23(UIStrings23.paintProfiler)}
        ?closeable=${paintProfiler.closeable}
        ${widget7(TimelinePaintProfilerView, { parsedTrace: paintProfiler.parsedTrace })}
        ${widgetRef3(TimelinePaintProfilerView, (paintProfilerView) => {
    output.setPaintProfilerSnapshot = (snapshot) => paintProfilerView.setSnapshot(snapshot);
    output.setPaintProfilerEvent = (paintProfilerModel, event) => {
      paintProfilerView.setEvent(paintProfilerModel, event);
    };
    output.resetPaintProfiler = () => paintProfilerView.reset();
  })}></devtools-widget>`;
}
function renderSelectorStatsTab(selectorStats, output) {
  return html13`
    <devtools-widget
        id=${"selector-stats" /* SelectorStats */}
        label=${i18nString23(UIStrings23.selectorStats)}
        ${widget7(TimelineSelectorStatsView, { parsedTrace: selectorStats.parsedTrace })}
        ${widgetRef3(TimelineSelectorStatsView, (selectorStatsView) => {
    output.setSelectorStatsEvents = (events) => selectorStatsView.setAggregatedEvents(events);
  })}></devtools-widget>`;
}
function treeViewParams(input, tab) {
  const activeSelection = input.rangeSelections.get(tab);
  return activeSelection ? { model: input.treeViewModel, activeSelection } : { model: input.treeViewModel };
}
var SummaryContentDirective = class extends Directive.Directive {
  #summary;
  render(_summary, renderContent) {
    return renderContent();
  }
  update(_part, [summary, renderContent]) {
    if (summary === this.#summary) {
      return noChange;
    }
    this.#summary = summary;
    return this.render(summary, renderContent);
  }
};
var summaryContent = Directive.directive(SummaryContentDirective);
var DEFAULT_VIEW10 = (input, output, target) => {
  const renderSummary = () => {
    const renderContent = () => {
      const summaryInput = {
        ...input.summary,
        onTreeRowHovered: input.onTreeRowHovered,
        onBottomUpButtonClicked: input.onBottomUpButtonClicked,
        onTreeRowClicked: input.onTreeRowClicked
      };
      return html13`
        ${Directives9.until(renderSelectedEventDetails(summaryInput))}
        ${input.summary.selectedRange ? generateRangeSummaryDetails(summaryInput) : nothing8}
        <devtools-widget data-related-insight-chips ${widget7(
        TimelineComponents5.RelatedInsightChips.RelatedInsightChips,
        {
          activeEvent: input.summary.selectedEvent,
          eventToInsightsMap: input.summary.eventToRelatedInsightsMap
        }
      )}></devtools-widget>`;
    };
    return html13`
      <div
          id=${"details" /* Details */}
          label=${i18nString23(UIStrings23.summary)}
          class="timeline-details-view timeline-details-view-body"
          jslog=${VisualLogging11.pane("details").track({ resize: true })}>
        ${summaryContent(input.summary, renderContent)}
      </div>`;
  };
  if (input.headerHidden) {
    render12(
      html13`<style>${timelineDetailsView_css_default}</style>${renderSummary()}`,
      target,
      { container: { classes: ["timeline-details"] } }
    );
    return;
  }
  const onTreeRowHovered = (event) => input.onTreeRowHovered(event.detail.node, event.detail.events);
  const onTreeRowClicked = (event) => input.onTreeRowClicked(event.detail.node, event.detail.events);
  render12(
    html13`
    <style>${timelineDetailsView_css_default}</style>
    <devtools-tabbed-pane
        .selectedTab=${Directives9.live(input.selectedTab)}
        .headerJslog=${`${VisualLogging11.toolbar("sidebar").track({
      keydown: "ArrowUp|ArrowLeft|ArrowDown|ArrowRight|Enter|Space"
    })}`}
        ${widgetRef3(UI15.TabbedPane.TabbedPane, (tabbedPane) => {
      output.focusSelectedTabHeader = () => tabbedPane.focusSelectedTabHeader();
      output.highlightEventInTreeView = (event) => {
        if (tabbedPane.visibleView instanceof TimelineTreeView) {
          tabbedPane.visibleView.highlightEventInTree(event);
        }
      };
      output.revealNodeInBottomUpTree = (node, groupBySetting) => {
        if (tabbedPane.visibleView instanceof BottomUpTimelineTreeView) {
          revealNodeInBottomUpTree(tabbedPane.visibleView, node, groupBySetting);
        }
      };
    })}
        @select=${(event) => {
      if (event.target === event.currentTarget && isTab(event.detail.tabId)) {
        input.onTabSelected(event.detail.tabId, Boolean(event.detail.isUserGesture));
      }
    }}
        @close=${(event) => {
      if (event.target === event.currentTarget && event.detail.isUserGesture && isTab(event.detail.tabId)) {
        input.onTabClosed(event.detail.tabId);
      }
    }}>
      ${renderSummary()}
      <devtools-widget
          id=${"bottom-up" /* BottomUp */}
          label=${i18nString23(UIStrings23.bottomup)}
          ${widget7(
      BottomUpTimelineTreeView,
      treeViewParams(input, "bottom-up" /* BottomUp */)
    )}
          @TreeRowHovered=${onTreeRowHovered}
          @TreeRowClicked=${onTreeRowClicked}></devtools-widget>
      <devtools-widget
          id=${"call-tree" /* CallTree */}
          label=${i18nString23(UIStrings23.callTree)}
          ${widget7(
      CallTreeTimelineTreeView,
      treeViewParams(input, "call-tree" /* CallTree */)
    )}
          @TreeRowHovered=${onTreeRowHovered}
          @TreeRowClicked=${onTreeRowClicked}></devtools-widget>
      <devtools-widget
          id=${"event-log" /* EventLog */}
          label=${i18nString23(UIStrings23.eventLog)}
          ${widget7(
      (element) => new EventsTimelineTreeView(element, { highlightEvent: input.onEventLogEventHovered }),
      treeViewParams(input, "event-log" /* EventLog */)
    )}
          @TreeRowHovered=${onTreeRowHovered}
          @TreeRowClicked=${onTreeRowClicked}></devtools-widget>
      ${input.showLayerViewer ? renderLayerViewerTab(input.onPaintProfilerRequested, output) : nothing8}
      ${input.paintProfiler ? renderPaintProfilerTab(input.paintProfiler, output) : nothing8}
      ${input.selectorStats ? renderSelectorStatsTab(input.selectorStats, output) : nothing8}
    </devtools-tabbed-pane>`,
    target,
    { container: { classes: ["timeline-details"] } }
  );
};
var TimelineDetailsPaneBase = Common15.ObjectWrapper.eventMixin(
  UI15.Widget.VBox
);
var TimelineDetailsPane = class _TimelineDetailsPane extends TimelineDetailsPaneBase {
  delegate;
  #view;
  #detailsLinkifier = new Components3.Linkifier.Linkifier();
  #summary = {
    selectedEvent: null,
    eventToRelatedInsightsMap: null,
    parsedTrace: null,
    entityMapper: null,
    target: null,
    linkifier: null,
    filmStrip: null,
    selectedRange: null
  };
  #renderedSummary = { ...this.#summary };
  #summaryNeedsUpdate = false;
  #selectedEvents = null;
  #output = {};
  #headerHidden = false;
  #tabHistory = ["details" /* Details */];
  #preferredTab = "details" /* Details */;
  #treeViewModel = { selectedEvents: null, parsedTrace: null, entityMapper: null };
  #rangeSelections = /* @__PURE__ */ new Map();
  #paintProfilerTab = null;
  #layerViewerShown = false;
  #selectorStatsShown = false;
  #pendingLayerTree = null;
  #pendingPaintProfilerSource = null;
  #pendingSelectorStatsEvents = null;
  #selection = null;
  #needsUpdate = true;
  #hasPendingWindowUpdate = false;
  #debouncedUpdateContentsFromWindow = Common15.Debouncer.debounce(() => this.updateContentsFromWindow(), 100);
  #parsedTrace = null;
  #modelInput;
  #eventToRelatedInsightsMap = null;
  #onTraceBoundsChangeBound = this.#onTraceBoundsChange.bind(this);
  #boundsStateWhenHidden;
  #entityMapper = null;
  static makeEventWidget(event, parsedTrace) {
    const pane7 = new _TimelineDetailsPane({ highlightEvent: () => {
    } });
    pane7.hideHeader();
    const entityMapper = new Trace31.EntityMapper.EntityMapper(parsedTrace);
    void pane7.setModel({
      parsedTrace,
      selectedEvents: [event],
      eventToRelatedInsightsMap: null,
      entityMapper
    }).then(() => {
      void pane7.setSelection({
        event
      });
    });
    return pane7;
  }
  constructor(elementOrDelegate, view = DEFAULT_VIEW10) {
    const isElement = elementOrDelegate === void 0 || elementOrDelegate instanceof HTMLElement;
    super(isElement ? elementOrDelegate : void 0);
    this.delegate = isElement ? void 0 : elementOrDelegate;
    this.#view = view;
    this.requestUpdate();
  }
  requestUpdate() {
    this.#needsUpdate = true;
    super.requestUpdate();
  }
  performUpdate() {
    this.#needsUpdate = false;
    const parsedTrace = this.#parsedTrace;
    const input = {
      headerHidden: this.#headerHidden,
      selectedTab: this.#selectedTab(),
      summary: this.#renderedSummary,
      treeViewModel: this.#treeViewModel,
      rangeSelections: this.#rangeSelections,
      paintProfiler: this.#paintProfilerTab && parsedTrace ? { parsedTrace, closeable: this.#paintProfilerTab.closeable } : null,
      showLayerViewer: this.#layerViewerShown,
      selectorStats: this.#selectorStatsShown && parsedTrace ? { parsedTrace } : null,
      onTabSelected: this.#onTabSelected,
      onTabClosed: this.#onTabClosed,
      onTreeRowHovered: this.#onTreeRowHovered,
      onTreeRowClicked: this.#onTreeRowClicked,
      onBottomUpButtonClicked: this.#onBottomUpButtonClicked,
      onEventLogEventHovered: this.#onEventLogEventHovered,
      onPaintProfilerRequested: this.#onPaintProfilerRequested
    };
    const output = {};
    this.#view(input, output, this.contentElement);
    this.#output = output;
    this.#flushPendingTabData();
  }
  #setPendingPaintProfilerSource(source) {
    if (this.#pendingPaintProfilerSource && "snapshot" in this.#pendingPaintProfilerSource && (!source || !("snapshot" in source) || source.snapshot !== this.#pendingPaintProfilerSource.snapshot)) {
      this.#pendingPaintProfilerSource.snapshot.release();
    }
    this.#pendingPaintProfilerSource = source;
  }
  // Used by third_party/blink/web_tests/http/tests/devtools/a11y-axe-core/performance/performance-pane-a11y-test.js.
  get tabbedPane() {
    return this.contentElement.querySelector(":scope > devtools-tabbed-pane")?.getWidget();
  }
  shouldHideOnDetach() {
    return false;
  }
  #onTreeRowHovered = (node, events) => {
    this.dispatchEventToListeners(TimelineTreeView.Events.TREE_ROW_HOVERED, { node, events });
  };
  #onTreeRowClicked = (node, events) => {
    this.dispatchEventToListeners(TimelineTreeView.Events.TREE_ROW_CLICKED, { node, events });
  };
  #onBottomUpButtonClicked = (node) => {
    this.selectTab("bottom-up" /* BottomUp */, node, AggregatedTimelineTreeView.GroupBy.ThirdParties);
  };
  #onEventLogEventHovered = (event) => {
    this.delegate?.highlightEvent(event);
  };
  wasShown() {
    super.wasShown();
    if (this.#needsUpdate) {
      this.requestUpdate();
    }
    TraceBounds13.TraceBounds.onChange(this.#onTraceBoundsChangeBound);
    const micro = TraceBounds13.TraceBounds.BoundsManager.instance().state()?.micro;
    const prev = this.#boundsStateWhenHidden;
    const boundsChanged = Boolean(prev && micro && (prev.entireTraceBounds !== micro.entireTraceBounds || prev.minimapTraceBounds !== micro.minimapTraceBounds || prev.timelineTraceWindow !== micro.timelineTraceWindow));
    if (boundsChanged || this.#hasPendingWindowUpdate) {
      if (this.#selection) {
        void this.setSelection(this.#selection);
      } else {
        this.scheduleUpdateContentsFromWindow();
      }
    }
    this.#boundsStateWhenHidden = void 0;
  }
  willHide() {
    TraceBounds13.TraceBounds.removeListener(this.#onTraceBoundsChangeBound);
    this.#debouncedUpdateContentsFromWindow.cancel();
    const micro = TraceBounds13.TraceBounds.BoundsManager.instance().state()?.micro;
    this.#boundsStateWhenHidden = micro ? { ...micro } : void 0;
    super.willHide();
  }
  onDetach() {
    this.#debouncedUpdateContentsFromWindow.cancel();
    this.#setPendingPaintProfilerSource(null);
    super.onDetach();
  }
  /**
   * This selects a given tabbedPane tab.
   * Additionally, if provided a node, we open that node and
   * if a groupBySetting is included, we groupBy.
   */
  selectTab(tabName, node, groupBySetting) {
    if (!this.#isTabAvailable(tabName)) {
      return;
    }
    this.#onTabSelected(
      tabName,
      /* isUserGesture */
      true
    );
    void this.#revealSelectedTab(tabName, node, groupBySetting);
  }
  async #revealSelectedTab(tabName, node, groupBySetting) {
    await this.updateComplete;
    this.#output.focusSelectedTabHeader?.();
    switch (tabName) {
      case "call-tree" /* CallTree */:
      case "event-log" /* EventLog */:
      case "paint-profiler" /* PaintProfiler */:
      case "layer-viewer" /* LayerViewer */:
      case "selector-stats" /* SelectorStats */: {
        break;
      }
      case "details" /* Details */: {
        this.updateContentsFromWindow();
        break;
      }
      case "bottom-up" /* BottomUp */: {
        this.#output.revealNodeInBottomUpTree?.(node, groupBySetting);
        break;
      }
      default: {
        Platform14.assertNever(tabName, `Unknown Tab: ${tabName}. Add new case to switch.`);
      }
    }
  }
  getDetailsContentElementForTest() {
    const summaryElement = this.contentElement.querySelector(`#${"details" /* Details */}`);
    if (!summaryElement) {
      throw new Error("The summary view is not rendered.");
    }
    return summaryElement;
  }
  revealEventInTreeView(event) {
    this.#output.highlightEventInTreeView?.(event);
  }
  async #onTraceBoundsChange(event) {
    if (event.updateType === "MINIMAP_BOUNDS") {
      if (this.#selection) {
        await this.setSelection(this.#selection);
      }
    }
    if (event.updateType === "RESET" || event.updateType === "VISIBLE_WINDOW") {
      if (!this.#selection) {
        this.scheduleUpdateContentsFromWindow();
      }
    }
  }
  set model(data) {
    if (this.#modelInput && this.#modelInput.parsedTrace === data.parsedTrace && this.#modelInput.selectedEvents === data.selectedEvents && this.#modelInput.eventToRelatedInsightsMap === data.eventToRelatedInsightsMap && this.#modelInput.entityMapper === data.entityMapper) {
      return;
    }
    void this.setModel(data);
  }
  async setModel(data) {
    this.#modelInput = data;
    this.#parsedTrace = data.parsedTrace;
    if (data.parsedTrace) {
      this.#summary.filmStrip = Trace31.Extras.FilmStrip.fromHandlerData(data.parsedTrace.data);
      this.#entityMapper = data.entityMapper ?? new Trace31.EntityMapper.EntityMapper(data.parsedTrace);
    } else {
      this.#summary.filmStrip = null;
      this.#entityMapper = null;
    }
    this.#summary.selectedEvent = null;
    this.#summary.selectedRange = null;
    this.#selectedEvents = data.selectedEvents;
    this.#eventToRelatedInsightsMap = data.eventToRelatedInsightsMap;
    this.#summary.eventToRelatedInsightsMap = this.#eventToRelatedInsightsMap;
    this.#summary.parsedTrace = this.#parsedTrace;
    this.#summary.entityMapper = this.#entityMapper;
    this.#closeExtraTabs();
    this.#rangeSelections.clear();
    this.#treeViewModel = {
      selectedEvents: data.selectedEvents,
      parsedTrace: data.parsedTrace,
      entityMapper: this.#entityMapper
    };
    this.requestUpdate();
    if (!this.#parsedTrace || !this.#selectedEvents || !TraceBounds13.TraceBounds.BoundsManager.instance().state()) {
      void this.updateSummaryPane();
    }
    await this.setSelection(null);
  }
  /**
   * Updates the UI shown in the Summary tab. If the summary tab is not
   * currently selected, the update is deferred until the tab becomes active.
   */
  async updateSummaryPane() {
    this.requestUpdate();
    if (this.#selectedTab() !== "details" /* Details */) {
      this.#summaryNeedsUpdate = true;
      return;
    }
    this.#summaryNeedsUpdate = false;
    this.#commitSummary();
    await this.updateComplete;
  }
  #commitSummary() {
    this.#renderedSummary = { ...this.#summary };
  }
  updateContents() {
    const traceBoundsState = TraceBounds13.TraceBounds.BoundsManager.instance().state();
    if (!traceBoundsState) {
      return;
    }
    const visibleWindow = traceBoundsState.milli.timelineTraceWindow;
    const selectedTab = this.#selectedTab();
    if (isRangeTab(selectedTab)) {
      this.#rangeSelections.set(
        selectedTab,
        this.#selection || selectionFromRangeMilliSeconds(visibleWindow.min, visibleWindow.max)
      );
      this.requestUpdate();
    }
  }
  headerElement() {
    if (!this.tabbedPane) {
      this.performUpdate();
    }
    const tabbedPane = this.tabbedPane;
    if (!tabbedPane) {
      throw new Error("The details view header is not rendered.");
    }
    return tabbedPane.headerElement();
  }
  hideHeader() {
    this.#headerHidden = true;
    this.requestUpdate();
  }
  /**
   * Recalculates and renders the timing breakdown for the active details tab.
   * Panning or zooming triggers rapid bounds updates, so we debounce this call
   * using a trailing debounce. This ensures expensive tree recalculations in
   * detailed views (e.g. Call Tree, Bottom-Up) only run once after user
   * interaction finishes, preventing main-thread CPU spikes mid-gesture.
   */
  scheduleUpdateContentsFromWindow(forceImmediateUpdate = false) {
    if (!this.#parsedTrace) {
      this.#hasPendingWindowUpdate = false;
      this.#closeExtraTabs();
      void this.updateSummaryPane();
      return;
    }
    if (forceImmediateUpdate) {
      this.#debouncedUpdateContentsFromWindow.cancel();
      this.#hasPendingWindowUpdate = false;
      this.updateContentsFromWindow();
      return;
    }
    this.#hasPendingWindowUpdate = true;
    this.#debouncedUpdateContentsFromWindow();
  }
  updateContentsFromWindow() {
    this.#hasPendingWindowUpdate = false;
    const traceBoundsState = TraceBounds13.TraceBounds.BoundsManager.instance().state();
    if (!traceBoundsState) {
      return;
    }
    const visibleWindow = traceBoundsState.milli.timelineTraceWindow;
    void this.updateSelectedRangeStats(visibleWindow.min, visibleWindow.max);
    this.updateContents();
  }
  #addLayerTreeForSelectedFrame(frame) {
    const target = SDK12.TargetManager.TargetManager.instance().rootTarget();
    if (frame.layerTree && target) {
      this.#pendingLayerTree = new TracingFrameLayerTree(target, frame.layerTree);
      if (!this.#layerViewerShown) {
        this.#layerViewerShown = true;
        this.#onTabAppended("layer-viewer" /* LayerViewer */);
      }
      this.requestUpdate();
    }
  }
  async #setSelectionForTraceEvent(event) {
    if (!this.#parsedTrace) {
      return;
    }
    this.#summary.selectedRange = null;
    this.#summary.selectedEvent = event;
    this.#summary.eventToRelatedInsightsMap = this.#eventToRelatedInsightsMap;
    this.#summary.linkifier = this.#detailsLinkifier;
    this.#summary.target = targetForEvent(this.#parsedTrace, event);
    this.#closeExtraTabs();
    this.appendExtraDetailsTabsForTraceEvent(event);
    await this.updateSummaryPane();
  }
  async setSelection(selection) {
    if (!this.#parsedTrace) {
      return;
    }
    this.#detailsLinkifier.reset();
    this.#selection = selection;
    if (!this.#selection) {
      this.#summary.selectedEvent = null;
      this.scheduleUpdateContentsFromWindow(
        /* forceImmediateUpdate */
        true
      );
      return;
    }
    if (selectionIsEvent(selection)) {
      this.#debouncedUpdateContentsFromWindow.cancel();
      this.#hasPendingWindowUpdate = false;
      await this.#setSelectionForTraceEvent(selection.event);
    } else if (selectionIsRange(selection)) {
      this.#debouncedUpdateContentsFromWindow.cancel();
      this.#hasPendingWindowUpdate = false;
      const timings = Trace31.Helpers.Timing.traceWindowMicroSecondsToMilliSeconds(selection.bounds);
      await this.updateSelectedRangeStats(timings.min, timings.max);
    }
    this.updateContents();
  }
  #selectedTab() {
    if (this.#headerHidden) {
      return "details" /* Details */;
    }
    return this.#tabHistory.find((tab) => this.#isTabAvailable(tab)) ?? "details" /* Details */;
  }
  #isTabAvailable(tab) {
    switch (tab) {
      case "details" /* Details */:
      case "bottom-up" /* BottomUp */:
      case "call-tree" /* CallTree */:
      case "event-log" /* EventLog */:
        return true;
      case "paint-profiler" /* PaintProfiler */:
        return this.#paintProfilerTab !== null && this.#parsedTrace !== null;
      case "layer-viewer" /* LayerViewer */:
        return this.#layerViewerShown;
      case "selector-stats" /* SelectorStats */:
        return this.#selectorStatsShown && this.#parsedTrace !== null;
      default:
        Platform14.assertNever(tab, `Unknown Tab: ${tab}. Add new case to switch.`);
    }
  }
  #recordSelectedTab(tab) {
    this.#tabHistory = [tab, ...this.#tabHistory.filter((previousTab) => previousTab !== tab)];
  }
  #onTabAppended(tab) {
    if (this.#preferredTab === tab) {
      this.#recordSelectedTab(tab);
    }
  }
  #onTabSelected = (tab, isUserGesture) => {
    if (!isUserGesture) {
      return;
    }
    const previousTab = this.#selectedTab();
    this.#recordSelectedTab(tab);
    let needsUpdate = previousTab !== tab;
    if (tab === "details" /* Details */ && this.#summaryNeedsUpdate) {
      this.#summaryNeedsUpdate = false;
      this.#commitSummary();
      needsUpdate = true;
    }
    if (isUserGesture) {
      this.#preferredTab = tab;
      this.updateContents();
    }
    if (needsUpdate) {
      this.requestUpdate();
    }
  };
  #closeExtraTabs() {
    this.#output.resetPaintProfiler?.();
    this.#paintProfilerTab = null;
    this.#layerViewerShown = false;
    this.#selectorStatsShown = false;
    this.#setPendingPaintProfilerSource(null);
    this.#pendingLayerTree = null;
    this.#pendingSelectorStatsEvents = null;
  }
  /** Hands over data to the legacy tab widgets once they are rendered. */
  #flushPendingTabData() {
    const output = this.#output;
    if (this.#pendingLayerTree && output.showLayerTree) {
      output.showLayerTree(this.#pendingLayerTree);
      this.#pendingLayerTree = null;
    }
    const paintProfilerSource = this.#pendingPaintProfilerSource;
    if (paintProfilerSource && "snapshot" in paintProfilerSource && output.setPaintProfilerSnapshot) {
      output.setPaintProfilerSnapshot(paintProfilerSource.snapshot);
      this.#pendingPaintProfilerSource = null;
    } else if (paintProfilerSource && "event" in paintProfilerSource && output.setPaintProfilerEvent) {
      output.setPaintProfilerEvent(paintProfilerSource.paintProfilerModel, paintProfilerSource.event);
      this.#pendingPaintProfilerSource = null;
    }
    if (this.#pendingSelectorStatsEvents && output.setSelectorStatsEvents) {
      output.setSelectorStatsEvents(this.#pendingSelectorStatsEvents);
      this.#pendingSelectorStatsEvents = null;
    }
  }
  #onTabClosed = (tab) => {
    if (tab === "paint-profiler" /* PaintProfiler */) {
      this.#output.resetPaintProfiler?.();
      this.#paintProfilerTab = null;
      this.#setPendingPaintProfilerSource(null);
    } else if (tab === "layer-viewer" /* LayerViewer */) {
      this.#layerViewerShown = false;
    } else if (tab === "selector-stats" /* SelectorStats */) {
      this.#selectorStatsShown = false;
    } else {
      return;
    }
    this.#tabHistory = this.#tabHistory.filter((previousTab) => previousTab !== tab);
    this.requestUpdate();
  };
  #onPaintProfilerRequested = (snapshot) => {
    if (!this.#parsedTrace) {
      snapshot.release();
      return;
    }
    this.#setPendingPaintProfilerSource({ snapshot });
    if (!this.#paintProfilerTab) {
      this.#paintProfilerTab = { closeable: true };
      this.#onTabAppended("paint-profiler" /* PaintProfiler */);
    }
    this.#onTabSelected(
      "paint-profiler" /* PaintProfiler */,
      /* isUserGesture */
      true
    );
    this.requestUpdate();
  };
  showAggregatedSelectorStats(events) {
    this.#pendingSelectorStatsEvents = events;
    if (!this.#selectorStatsShown) {
      this.#selectorStatsShown = true;
      this.#onTabAppended("selector-stats" /* SelectorStats */);
    }
    this.requestUpdate();
  }
  /**
   * When some events are selected, we show extra tabs. E.g. paint events get
   * the Paint Profiler, and layout events might get CSS Selector Stats if
   * they are available in the trace.
   */
  appendExtraDetailsTabsForTraceEvent(event) {
    if (Trace31.Types.Events.isLegacyTimelineFrame(event)) {
      this.#addLayerTreeForSelectedFrame(event);
    }
    if (Trace31.Types.Events.isPaint(event) || Trace31.Types.Events.isRasterTask(event)) {
      this.showEventInPaintProfiler(event);
    }
    if (Trace31.Types.Events.isRecalcStyle(event)) {
      this.showAggregatedSelectorStats([event]);
    }
  }
  showEventInPaintProfiler(event) {
    const paintProfilerModel = SDK12.TargetManager.TargetManager.instance().models(SDK12.PaintProfiler.PaintProfilerModel)[0];
    if (!paintProfilerModel || !this.#parsedTrace) {
      return;
    }
    if (!hasPaintProfilerDataForEvent(this.#parsedTrace, event)) {
      return;
    }
    this.#setPendingPaintProfilerSource({ paintProfilerModel, event });
    if (!this.#paintProfilerTab) {
      this.#paintProfilerTab = { closeable: false };
      this.#onTabAppended("paint-profiler" /* PaintProfiler */);
    }
    this.requestUpdate();
  }
  async updateSelectedRangeStats(startTime, endTime) {
    if (!this.#selectedEvents || !this.#parsedTrace || !this.#entityMapper) {
      return;
    }
    this.#summary.selectedEvent = null;
    this.#summary.selectedRange = {
      events: this.#selectedEvents,
      startTime,
      endTime,
      selection: this.#selection
    };
    this.#closeExtraTabs();
    const isSelectorStatsEnabled = Common15.Settings.Settings.instance().resolve(SettingsUI4.TimelineSettings.timelineCaptureSelectorStatsSettingDescriptor).get();
    if (this.#selectedEvents && isSelectorStatsEnabled) {
      const eventsInRange = Trace31.Helpers.Trace.findRecalcStyleEvents(
        this.#selectedEvents,
        Trace31.Helpers.Timing.milliToMicro(startTime),
        Trace31.Helpers.Timing.milliToMicro(endTime)
      );
      if (eventsInRange.length > 0) {
        this.showAggregatedSelectorStats(eventsInRange);
      }
    }
    await this.updateSummaryPane();
  }
};
function generateRangeSummaryDetails(input) {
  return html13`${widget7(TimelineComponents5.TimelineRangeSummaryView.TimelineRangeSummaryView, {
    data: {
      parsedTrace: input.parsedTrace,
      events: input.selectedRange?.events,
      startTime: input.selectedRange?.startTime,
      endTime: input.selectedRange?.endTime,
      thirdPartyTreeTemplate: input.selectedRange ? html13`${widget7(ThirdPartyTreeViewWidget, {
        model: {
          parsedTrace: input.parsedTrace,
          entityMapper: input.entityMapper,
          selectedEvents: input.selectedRange.events ?? null
        },
        activeSelection: input.selectedRange.selection || selectionFromRangeMilliSeconds(input.selectedRange.startTime, input.selectedRange.endTime),
        onRowHovered: input.onTreeRowHovered,
        onBottomUpButtonClicked: input.onBottomUpButtonClicked,
        onRowClicked: input.onTreeRowClicked
      })}` : nothing8
    }
  })}`;
}
async function renderSelectedEventDetails(input) {
  const { selectedEvent, parsedTrace, linkifier } = input;
  if (!selectedEvent || !parsedTrace || !linkifier) {
    return nothing8;
  }
  const traceRecordingIsFresh = parsedTrace ? Tracing6.FreshRecording.Tracker.instance().recordingIsFresh(parsedTrace) : false;
  if (Trace31.Types.Events.isSyntheticLayoutShift(selectedEvent) || Trace31.Types.Events.isSyntheticLayoutShiftCluster(selectedEvent)) {
    return html13`
      <devtools-widget data-layout-shift-details ${widget7(
      TimelineComponents5.LayoutShiftDetails.LayoutShiftDetails,
      {
        event: selectedEvent,
        parsedTrace: input.parsedTrace,
        isFreshRecording: traceRecordingIsFresh
      }
    )}
      ></devtools-widget>`;
  }
  if (Trace31.Types.Events.isSyntheticNetworkRequest(selectedEvent)) {
    return html13`
      <devtools-widget data-network-request-details ${widget7(
      TimelineComponents5.NetworkRequestDetails.NetworkRequestDetails,
      {
        request: selectedEvent,
        entityMapper: input.entityMapper,
        target: input.target,
        linkifier: input.linkifier,
        parsedTrace: input.parsedTrace
      }
    )}
      ></devtools-widget>
    `;
  }
  if (Trace31.Types.Events.isLegacyTimelineFrame(selectedEvent) && input.filmStrip) {
    const matchedFilmStripFrame = getFilmStripFrame(input.filmStrip, selectedEvent);
    const content = TimelineUIUtils.generateDetailsContentForFrame(selectedEvent, input.filmStrip, matchedFilmStripFrame);
    return html13`${content}`;
  }
  const traceEventDetails = await TimelineUIUtils.buildTraceEventDetails(parsedTrace, selectedEvent, linkifier, true, input.entityMapper);
  return html13`${traceEventDetails}`;
}
var filmStripFrameCache = /* @__PURE__ */ new WeakMap();
function getFilmStripFrame(filmStrip, frame) {
  const fromCache = filmStripFrameCache.get(frame);
  if (typeof fromCache !== "undefined") {
    return fromCache;
  }
  const screenshotTime = frame.idle ? frame.startTime : frame.endTime;
  const filmStripFrame = Trace31.Extras.FilmStrip.frameClosestToTimestamp(filmStrip, screenshotTime);
  if (!filmStripFrame) {
    filmStripFrameCache.set(frame, null);
    return null;
  }
  const frameTimeMilliSeconds = Trace31.Helpers.Timing.microToMilli(filmStripFrame.screenshotEvent.ts);
  const frameEndTimeMilliSeconds = Trace31.Helpers.Timing.microToMilli(frame.endTime);
  if (frameTimeMilliSeconds - frameEndTimeMilliSeconds < 10) {
    filmStripFrameCache.set(frame, filmStripFrame);
    return filmStripFrame;
  }
  filmStripFrameCache.set(frame, null);
  return null;
}

// ../../front_end/panels/timeline/TimelineFlameChartNetworkDataProvider.ts
var TimelineFlameChartNetworkDataProvider_exports = {};
__export(TimelineFlameChartNetworkDataProvider_exports, {
  TimelineFlameChartNetworkDataProvider: () => TimelineFlameChartNetworkDataProvider
});
import * as i18n49 from "../../core/i18n/i18n.js";
import * as Platform15 from "../../core/platform/platform.js";
import * as SDK13 from "../../core/sdk/sdk.js";
import * as Trace33 from "../../models/trace/trace.js";
import * as PerfUI14 from "../../ui/legacy/components/perf_ui/perf_ui.js";
import * as UI16 from "../../ui/legacy/legacy.js";
import * as ThemeSupport21 from "../../ui/legacy/theme_support/theme_support.js";
import * as Lit from "../../ui/lit/lit.js";
import * as TimelineComponents6 from "./components/components.js";

// ../../front_end/panels/timeline/NetworkTrackAppender.ts
var NetworkTrackAppender_exports = {};
__export(NetworkTrackAppender_exports, {
  NetworkTrackAppender: () => NetworkTrackAppender
});
import * as i18n47 from "../../core/i18n/i18n.js";
import * as Trace32 from "../../models/trace/trace.js";
import * as PerfUI13 from "../../ui/legacy/components/perf_ui/perf_ui.js";
import * as ThemeSupport19 from "../../ui/legacy/theme_support/theme_support.js";
import * as Components4 from "./components/components.js";
var UIStrings24 = {
  /**
   * @description Header for the network track in the timeline flame chart of the Performance panel.
   */
  network: "Network"
};
var str_24 = i18n47.i18n.registerUIStrings("panels/timeline/NetworkTrackAppender.ts", UIStrings24);
var i18nString24 = i18n47.i18n.getLocalizedString.bind(void 0, str_24);
var NetworkTrackAppender = class {
  appenderName = "Network";
  #flameChartData;
  webSocketIdToLevel = /* @__PURE__ */ new Map();
  #events = [];
  #font;
  #group;
  constructor(flameChartData, events) {
    this.#flameChartData = flameChartData;
    this.#events = events;
    this.#font = `${PerfUI13.Font.DEFAULT_FONT_SIZE} ${PerfUI13.Font.getFontFamilyForCanvas()}`;
    ThemeSupport19.ThemeSupport.instance().addEventListener(ThemeSupport19.ThemeChangeEvent.eventName, () => {
      if (this.#group) {
        this.#group.style.color = ThemeSupport19.ThemeSupport.instance().getComputedValue("--sys-color-on-surface");
        this.#group.style.backgroundColor = ThemeSupport19.ThemeSupport.instance().getComputedValue("--sys-color-cdt-base-container");
      }
    });
  }
  group() {
    return this.#group;
  }
  font() {
    return this.#font;
  }
  /**
   * Appends into the flame chart data the data corresponding to the
   * Network track.
   * @param trackStartLevel the horizontal level of the flame chart events where
   * the track's events will start being appended.
   * @param expanded whether the track should be rendered expanded.
   * @returns the first available level to append more data after having
   * appended the track's events.
   */
  appendTrackAtLevel(trackStartLevel, expanded) {
    if (this.#events.length === 0) {
      return trackStartLevel;
    }
    this.#appendTrackHeaderAtLevel(trackStartLevel, expanded);
    return this.#appendEventsAtLevel(this.#events, trackStartLevel);
  }
  /**
   * Adds into the flame chart data the header corresponding to the
   * Network track. A header is added in the shape of a group in the
   * flame chart data. A group has a predefined style and a reference
   * to the definition of the legacy track (which should be removed
   * in the future).
   * @param currentLevel the flame chart level at which the header is
   * appended.
   * @param expanded whether the track should be rendered expanded.
   */
  #appendTrackHeaderAtLevel(_currentLevel, expanded) {
    const style = buildGroupStyle({
      shareHeaderLine: false,
      useFirstLineForOverview: false,
      useDecoratorsForOverview: true
    });
    this.#group = buildTrackHeader(
      "network" /* NETWORK */,
      0,
      i18nString24(UIStrings24.network),
      style,
      /* selectable= */
      true,
      expanded,
      /* showStackContextMenu= */
      false
    );
    this.#flameChartData.groups.push(this.#group);
  }
  /**
   * Adds into the flame chart data a list of trace events.
   * @param events the trace events that will be appended to the flame chart.
   * The events should be taken straight from the trace handlers. The handlers
   * should sort the events by start time, and the parent event is before the
   * child.
   * @param trackStartLevel the flame chart level from which the events will
   * be appended.
   * @returns the next level after the last occupied by the appended these
   * trace events (the first available level to append next track).
   */
  #appendEventsAtLevel(events, trackStartLevel) {
    for (let i = 0; i < events.length; ++i) {
      const event = events[i];
      this.#appendEventAtLevel(event, trackStartLevel);
      if (Trace32.Types.Events.isSyntheticNetworkRequest(event) && Trace32.Helpers.Network.isSyntheticNetworkRequestEventRenderBlocking(event)) {
        addDecorationToEvent(this.#flameChartData, i, {
          type: PerfUI13.FlameChart.FlameChartDecorationType.WARNING_TRIANGLE,
          customStartTime: event.args.data.syntheticData.sendStartTime,
          customEndTime: event.args.data.syntheticData.finishTime
        });
      }
    }
    return this.relayoutEntriesWithinBounds(
      events,
      Trace32.Types.Timing.Milli(-Infinity),
      Trace32.Types.Timing.Milli(Infinity)
    );
  }
  /**
   * Adds an event to the flame chart data at a defined level.
   * @param event the event to be appended,
   * @param level the level to append the event,
   * @returns the index of the event in all events to be rendered in the flamechart.
   */
  #appendEventAtLevel(event, level) {
    const index = this.#flameChartData.entryLevels.length;
    this.#flameChartData.entryLevels[index] = level;
    this.#flameChartData.entryStartTimes[index] = Trace32.Helpers.Timing.microToMilli(event.ts);
    const dur = event.dur || Trace32.Helpers.Timing.milliToMicro(InstantEventVisibleDurationMs);
    this.#flameChartData.entryTotalTimes[index] = Trace32.Helpers.Timing.microToMilli(dur);
    return level;
  }
  /**
   * Update the flame chart data.
   * When users zoom in the flamechart, we only want to show them the network
   * requests between minTime and maxTime. This function will append those
   * invisible events to the last level, and hide them.
   * @returns the number of levels used by this track
   */
  relayoutEntriesWithinBounds(events, minTime, maxTime) {
    if (!this.#flameChartData || events.length === 0) {
      return 0;
    }
    const lastTimestampByLevel = [];
    this.webSocketIdToLevel = /* @__PURE__ */ new Map();
    let maxLevel = 0;
    for (let i = 0; i < events.length; ++i) {
      const event = events[i];
      const beginTime = Trace32.Helpers.Timing.microToMilli(event.ts);
      const dur = event.dur ? Trace32.Helpers.Timing.microToMilli(event.dur) : InstantEventVisibleDurationMs;
      const endTime = beginTime + dur;
      const isBetweenTimes = beginTime < maxTime && endTime > minTime;
      if (!isBetweenTimes) {
        this.#flameChartData.entryLevels[i] = -1;
        continue;
      }
      let level;
      if ("identifier" in event.args.data && Trace32.Types.Events.isWebSocketEvent(event)) {
        level = this.getWebSocketLevel(event, lastTimestampByLevel);
      } else {
        level = getEventLevel(event, lastTimestampByLevel);
      }
      this.#flameChartData.entryLevels[i] = level;
      maxLevel = Math.max(maxLevel, lastTimestampByLevel.length, level);
    }
    for (let i = 0; i < events.length; ++i) {
      if (this.#flameChartData.entryLevels[i] === -1) {
        this.#flameChartData.entryLevels[i] = maxLevel;
      }
    }
    return maxLevel;
  }
  getWebSocketLevel(event, lastTimestampByLevel) {
    const webSocketIdentifier = event.args.data.identifier;
    let level;
    if (this.webSocketIdToLevel.has(webSocketIdentifier)) {
      level = this.webSocketIdToLevel.get(webSocketIdentifier) || 0;
    } else {
      level = getEventLevel(event, lastTimestampByLevel);
      this.webSocketIdToLevel.set(webSocketIdentifier, level);
    }
    return level;
  }
  /*
    ------------------------------------------------------------------------------------
     The following methods  are invoked by the flame chart renderer to query features about
     events on rendering.
    ------------------------------------------------------------------------------------
  */
  /**
   * Gets the color an event added by this appender should be rendered with.
   */
  colorForEvent(event) {
    if (Trace32.Types.Events.isSyntheticWebSocketConnection(event)) {
      return "";
    }
    if (Trace32.Types.Events.isWebSocketTraceEvent(event)) {
      return Components4.Utils.colorForNetworkCategory(Components4.Utils.NetworkCategory.JS);
    }
    if (!Trace32.Types.Events.isSyntheticNetworkRequest(event)) {
      throw new Error(`Unexpected Network Request: The event's type is '${event.name}'`);
    }
    return Components4.Utils.colorForNetworkRequest(event);
  }
};

// ../../front_end/panels/timeline/TrackConfiguration.ts
var TrackConfiguration_exports = {};
__export(TrackConfiguration_exports, {
  buildPersistedConfig: () => buildPersistedConfig,
  keyForTraceConfig: () => keyForTraceConfig
});
function buildPersistedConfig(groups, indexesInVisualOrder) {
  return groups.map((group, index) => {
    const newVisualIndex = indexesInVisualOrder.indexOf(index);
    return {
      expanded: Boolean(group.expanded),
      hidden: Boolean(group.hidden),
      originalIndex: index,
      visualIndex: newVisualIndex,
      trackName: group.name
    };
  });
}
function keyForTraceConfig(trace) {
  return trace.Meta.traceBounds.min;
}

// ../../front_end/panels/timeline/TimelineFlameChartNetworkDataProvider.ts
var { html: html14 } = Lit;
var TimelineFlameChartNetworkDataProvider = class {
  #minimumBoundary = 0;
  #timeSpan = 0;
  #events = [];
  #maxLevel = 0;
  #networkTrackAppender = null;
  #timelineData = null;
  #lastSelection = null;
  #parsedTrace = null;
  #eventIndexByEvent = /* @__PURE__ */ new Map();
  // -1 means no entry is selected.
  #lastInitiatorEntry = -1;
  #lastInitiatorsData = [];
  #entityMapper = null;
  #persistedGroupConfigSetting = null;
  constructor() {
    this.reset();
  }
  /**
   * Resets all per-trace data and caches while keeping cross-trace UI state
   * (such as `#persistedGroupConfigSetting`).
   */
  reset() {
    this.#maxLevel = 0;
    this.#minimumBoundary = 0;
    this.#timeSpan = 0;
    this.#eventIndexByEvent.clear();
    this.#events = [];
    this.#timelineData = null;
    this.#parsedTrace = null;
    this.#networkTrackAppender = null;
    this.#entityMapper = null;
    this.#lastSelection = null;
    this.#lastInitiatorEntry = -1;
    this.#lastInitiatorsData = [];
  }
  setModel(parsedTrace, entityMapper) {
    this.reset();
    this.#parsedTrace = parsedTrace;
    this.#entityMapper = entityMapper;
    this.setEvents(this.#parsedTrace);
    this.#setTimingBoundsData(this.#parsedTrace);
  }
  setEvents(parsedTrace) {
    if (parsedTrace.data.NetworkRequests.webSocket) {
      parsedTrace.data.NetworkRequests.webSocket.forEach((webSocketData) => {
        if (webSocketData.syntheticConnection) {
          this.#events.push(webSocketData.syntheticConnection);
        }
        this.#events.push(...webSocketData.events);
      });
    }
    if (parsedTrace.data.NetworkRequests.byTime) {
      this.#events.push(...parsedTrace.data.NetworkRequests.byTime);
    }
  }
  isEmpty() {
    this.timelineData();
    return !this.#events.length;
  }
  maxStackDepth() {
    return this.#maxLevel;
  }
  hasTrackConfigurationMode() {
    return false;
  }
  timelineData() {
    if (this.#timelineData && this.#timelineData.entryLevels.length !== 0) {
      return this.#timelineData;
    }
    this.#timelineData = PerfUI14.FlameChart.FlameChartTimelineData.createEmpty();
    if (!this.#parsedTrace) {
      return this.#timelineData;
    }
    if (!this.#events.length) {
      this.setEvents(this.#parsedTrace);
    }
    this.#networkTrackAppender = new NetworkTrackAppender(this.#timelineData, this.#events);
    this.#maxLevel = this.#networkTrackAppender.appendTrackAtLevel(0);
    return this.#timelineData;
  }
  minimumBoundary() {
    return this.#minimumBoundary;
  }
  totalTime() {
    return this.#timeSpan;
  }
  setWindowTimes(startTime, endTime) {
    this.#updateTimelineData(startTime, endTime);
  }
  createSelection(index) {
    if (index === -1) {
      return null;
    }
    const event = this.#events[index];
    this.#lastSelection = new Selection(selectionFromEvent(event), index);
    return this.#lastSelection.timelineSelection;
  }
  customizedContextMenu(event, eventIndex, _groupIndex) {
    const networkRequest = this.eventByIndex(eventIndex);
    if (!networkRequest || !Trace33.Types.Events.isSyntheticNetworkRequest(networkRequest)) {
      return;
    }
    const timelineNetworkRequest = SDK13.TraceObject.RevealableNetworkRequest.create(SDK13.TargetManager.TargetManager.instance(), networkRequest);
    const contextMenu = new UI16.ContextMenu.ContextMenu(event);
    contextMenu.appendApplicableItems(timelineNetworkRequest);
    return contextMenu;
  }
  indexForEvent(event) {
    if (!Trace33.Types.Events.isNetworkTrackEntry(event)) {
      return null;
    }
    const fromCache = this.#eventIndexByEvent.get(event);
    if (fromCache !== void 0) {
      return fromCache;
    }
    const index = this.#events.indexOf(event);
    const result = index > -1 ? index : null;
    this.#eventIndexByEvent.set(event, result);
    return result;
  }
  eventByIndex(entryIndex) {
    return this.#events.at(entryIndex) ?? null;
  }
  entryIndexForSelection(selection) {
    if (!selection || selectionIsRange(selection)) {
      return -1;
    }
    if (this.#lastSelection && selectionsEqual(this.#lastSelection.timelineSelection, selection)) {
      return this.#lastSelection.entryIndex;
    }
    if (!Trace33.Types.Events.isNetworkTrackEntry(selection.event)) {
      return -1;
    }
    const index = this.#events.indexOf(selection.event);
    if (index !== -1) {
      this.#lastSelection = new Selection(selectionFromEvent(selection.event), index);
    }
    return index;
  }
  groupForEvent(_entryIndex) {
    const group = this.#networkTrackAppender?.group() ?? null;
    return group;
  }
  entryColor(index) {
    if (!this.#networkTrackAppender) {
      throw new Error("networkTrackAppender should not be empty");
    }
    return this.#networkTrackAppender.colorForEvent(this.#events[index]);
  }
  textColor(_index) {
    return FlameChartStyle.textColor;
  }
  entryTitle(index) {
    const event = this.#events[index];
    return Trace33.Name.forEntry(event);
  }
  entryFont(_index) {
    return this.#networkTrackAppender?.font() || null;
  }
  getDrawOverride(index) {
    const event = this.#events[index];
    if (!event || !Trace33.Types.Events.isSyntheticNetworkRequest(event)) {
      return void 0;
    }
    return (context, x, y, width, height, timeToPosition, transformColor) => {
      const sendStartTime = Trace33.Helpers.Timing.microToMilli(event.args.data.syntheticData.sendStartTime);
      const headersEndTime = Trace33.Helpers.Timing.microToMilli(event.args.data.syntheticData.downloadStart);
      const finishTime = Trace33.Helpers.Timing.microToMilli(event.args.data.syntheticData.finishTime);
      const sendStart = Math.max(timeToPosition(sendStartTime), x);
      const headersEnd = Math.max(timeToPosition(headersEndTime), sendStart);
      const finish = Math.max(timeToPosition(finishTime), headersEnd);
      const end = Math.max(x + width, finish);
      context.save();
      drawWhiskers(context, x, sendStart, finish, end, y, height, transformColor(WHISKER_STROKE_COLOR));
      const boxWidth = Math.max(finish - sendStart, 1);
      context.fillStyle = transformColor(this.entryColor(index));
      context.fillRect(sendStart, y, boxWidth, height - 1);
      if (headersEnd - sendStart > 0.5) {
        context.fillStyle = transformColor("hsla(0, 100%, 100%, 0.8)");
        context.fillRect(sendStart + 0.5, y + 0.5, headersEnd - sendStart - 0.5, height - 2);
      }
      const textStart = Math.max(sendStart, 0);
      const textWidth = finish - textStart;
      const minTextWidthPx = 20;
      if (textWidth >= minTextWidthPx) {
        let title = this.entryTitle(index) || "";
        if (event.args.data.fromServiceWorker) {
          title = "\u2699 " + title;
        }
        if (title) {
          const textPadding = 4;
          const textBaseline = 5;
          const textBaseHeight = height - textBaseline;
          const trimmedText = UI16.UIUtils.trimTextEnd(context, title, textWidth - 2 * textPadding);
          context.fillStyle = transformColor(this.textColor(index));
          context.fillText(trimmedText, textStart + textPadding, y + textBaseHeight);
        }
      }
      context.restore();
      return { x, width: Math.max(width, 1) };
    };
  }
  /**
   * Decorates the entry depends on the type of the event.
   */
  decorateEntry(index, context, _text, _barX, barY, _barWidth, barHeight, unclippedBarX, timeToPixelRatio) {
    const event = this.#events[index];
    if (Trace33.Types.Events.isSyntheticWebSocketConnection(event)) {
      return this.#decorateSyntheticWebSocketConnection(
        index,
        context,
        barY,
        barHeight,
        unclippedBarX,
        timeToPixelRatio
      );
    }
    return false;
  }
  /**
   * Decorates the synthetic websocket event entry with a whisk from the start to the end.
   *   ------------------------
   *   ^start                 ^end
   * */
  #decorateSyntheticWebSocketConnection(index, context, barY, barHeight, unclippedBarX, timeToPixelRatio) {
    context.save();
    const event = this.#events[index];
    const beginTime = Trace33.Helpers.Timing.microToMilli(event.ts);
    const timeToPixel = (time) => Math.floor(unclippedBarX + (time - beginTime) * timeToPixelRatio);
    const endTime = Trace33.Helpers.Timing.microToMilli(event.ts + event.dur);
    const start = timeToPixel(beginTime) + 0.5;
    const end = timeToPixel(endTime) - 0.5;
    context.strokeStyle = ThemeSupport21.ThemeSupport.instance().getComputedValue("--app-color-rendering");
    const lineY = Math.floor(barY + barHeight / 2) + 0.5;
    context.setLineDash([3, 2]);
    context.moveTo(start, lineY - 1);
    context.lineTo(end, lineY - 1);
    context.moveTo(start, lineY + 1);
    context.lineTo(end, lineY + 1);
    context.stroke();
    context.restore();
    return true;
  }
  forceDecoration(index) {
    const event = this.#events[index];
    return Boolean(event && Trace33.Types.Events.isSyntheticWebSocketConnection(event));
  }
  /**
   *In the FlameChart.ts, when filtering through the events for a level, it starts
   * from the last event of that level and stops when it hit an event that has start
   * time greater than the filtering window.
   * For example, in this websocket level we have A(socket event), B, C, D. If C
   * event has start time greater than the window, the rest of the events (A and B)
   * wont be drawn. So if this level is the force Drawable level, we wont stop at
   * event C and will include the socket event A.
   * */
  forceDrawableLevel(levelIndex) {
    return this.#networkTrackAppender?.webSocketIdToLevel.values().some((l) => l === levelIndex) ?? false;
  }
  preparePopoverElement(index) {
    const event = this.#events[index];
    if (!event || !Trace33.Types.Events.isSyntheticNetworkRequest(event)) {
      return null;
    }
    return html14`
      <div class="timeline-flamechart-popover">
        ${TimelineComponents6.NetworkRequestTooltip.NetworkRequestTooltip.createWidgetElement(
      event,
      this.#entityMapper || void 0
    )}
      </div>`;
  }
  /**
   * Sets the minimum time and total time span of a trace using the
   * new engine data.
   */
  #setTimingBoundsData(newParsedTrace) {
    const { traceBounds } = newParsedTrace.data.Meta;
    const minTime = Trace33.Helpers.Timing.microToMilli(traceBounds.min);
    const maxTime = Trace33.Helpers.Timing.microToMilli(traceBounds.max);
    this.#minimumBoundary = minTime;
    this.#timeSpan = minTime === maxTime ? 1e3 : maxTime - this.#minimumBoundary;
  }
  /**
   * When users zoom in the flamechart, we only want to show them the network
   * requests between startTime and endTime.
   */
  #updateTimelineData(startTime, endTime) {
    if (!this.#networkTrackAppender || !this.#timelineData) {
      return;
    }
    this.#maxLevel = this.#networkTrackAppender.relayoutEntriesWithinBounds(this.#events, startTime, endTime);
  }
  /**
   * Note that although we use the same mechanism to track configuration
   * changes in the Network part of the timeline, we only really use it to track
   * the expanded state because the user cannot re-order or hide/show tracks in
   * here.
   */
  handleTrackConfigurationChange(groups, indexesInVisualOrder) {
    if (!this.#persistedGroupConfigSetting) {
      return;
    }
    if (!this.#parsedTrace) {
      return;
    }
    const persistedDataForTrace = buildPersistedConfig(groups, indexesInVisualOrder);
    this.#persistedGroupConfigSetting.set(persistedDataForTrace);
  }
  setPersistedGroupConfigSetting(setting) {
    this.#persistedGroupConfigSetting = setting;
  }
  preferredHeight() {
    if (!this.#networkTrackAppender || this.#maxLevel === 0) {
      return 0;
    }
    const group = this.#networkTrackAppender.group();
    if (!group) {
      return 0;
    }
    return group.style.height * (this.isExpanded() ? Platform15.NumberUtilities.clamp(this.#maxLevel + 1, 7, 8.5) : 1);
  }
  isExpanded() {
    return Boolean(this.#networkTrackAppender?.group()?.expanded);
  }
  formatValue(value, precision) {
    return i18n49.TimeUtilities.preciseMillisToString(value, precision);
  }
  canJumpToEntry(_entryIndex) {
    return false;
  }
  /**
   * searches entries within the specified time and returns a list of entry
   * indexes
   */
  search(visibleWindow, filter) {
    const results = [];
    for (let i = 0; i < this.#events.length; i++) {
      const entry = this.#events.at(i);
      if (!entry) {
        continue;
      }
      if (!Trace33.Helpers.Timing.eventIsInBounds(entry, visibleWindow)) {
        continue;
      }
      if (!filter || filter.accept(entry, this.#parsedTrace?.data ?? void 0)) {
        const startTimeMilli = Trace33.Helpers.Timing.microToMilli(entry.ts);
        results.push({ startTimeMilli, index: i, provider: "network" });
      }
    }
    return results;
  }
  /**
   * Returns a map of navigations that happened in the main frame, ignoring any
   * that happened in other frames.
   * The map's key is the frame ID.
   **/
  mainFrameNavigationStartEvents() {
    if (!this.#parsedTrace) {
      return [];
    }
    return this.#parsedTrace.data.Meta.mainFrameNavigations;
  }
  buildFlowForInitiator(entryIndex) {
    if (!this.#parsedTrace) {
      return false;
    }
    if (!this.#timelineData) {
      return false;
    }
    if (entryIndex > -1 && this.#lastInitiatorEntry === entryIndex) {
      if (this.#lastInitiatorsData) {
        this.#timelineData.initiatorsData = this.#lastInitiatorsData;
      }
      return true;
    }
    if (!this.#networkTrackAppender) {
      return false;
    }
    const previousInitiatorsDataLength = this.#timelineData.initiatorsData.length;
    if (entryIndex === -1) {
      this.#lastInitiatorEntry = entryIndex;
      if (previousInitiatorsDataLength === 0) {
        return false;
      }
      this.#timelineData.emptyInitiators();
      return true;
    }
    const event = this.#events[entryIndex];
    this.#timelineData.emptyInitiators();
    this.#lastInitiatorEntry = entryIndex;
    const initiatorsData = initiatorsDataToDrawForNetwork(this.#parsedTrace, event);
    if (previousInitiatorsDataLength === 0 && initiatorsData.length === 0) {
      return false;
    }
    for (const initiatorData of initiatorsData) {
      const eventIndex = this.indexForEvent(initiatorData.event);
      const initiatorIndex = this.indexForEvent(initiatorData.initiator);
      if (eventIndex === null || initiatorIndex === null) {
        continue;
      }
      this.#timelineData.initiatorsData.push({
        initiatorIndex,
        eventIndex
      });
    }
    this.#lastInitiatorsData = this.#timelineData.initiatorsData;
    return true;
  }
};

// gen/front_end/panels/timeline/timelineFlameChartView.css.js
var timelineFlameChartView_css_default = `/*
 * Copyright 2024 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  :scope {
    overflow: hidden;
  }

  devtools-split-view {
    flex: auto;
  }

  .timeline-overlays-container {
    position: absolute;
    inset: 0;
    /* Ensure it appears on top of everything */
    z-index: 200;
    pointer-events: none;
  }

  .overlay-item {
    position: absolute;
    /* The FlameChartView will move these as the FlameChart is drawn */
    top: 0;
    left: 0;
  }

  .overlay-type-ENTRY_LABEL {
    /* keep these above the selected entry overline, else they can become hard to read */
    z-index: 2;
    transition: opacity 0.2s;

    /* if an overlay is being edited, keep it above the rest so the user is not obstructed */
    /* also bump the z-index if the label is being hovered, to ensure it appears above any other labels that might obstruct it */
    &:has([data-user-editing-label]),
    &:hover {
      z-index: 4;
    }

    /* Added to the selected entry label to bring it forward. Hovered entry's label will still be on top */
    &.bring-forward {
      z-index: 3;
    }
  }

  .overlay-type-COMMENT_PIN {
    /* This element is an invisible anchor box. The shared comments overlay draws the highlight, pin and popup relative to it. */
    pointer-events: none;
    box-sizing: border-box;
  }

  .overlay-type-ENTRY_SELECTED,
  .overlay-type-ENTRY_OUTLINE {
    pointer-events: none;
    border: var(--sys-size-2) solid var(--sys-color-primary);
    background-color: var(--sys-color-state-ripple-primary);

    &.cut-off-top {
      border-top: none;
    }

    &.cut-off-bottom {
      border-bottom: none;
    }

    &.cut-off-right {
      border-right: none;
    }

    &.cut-off-left {
      border-left: none;
    }
  }

  .overlay-type-ENTRY_SELECTED {
    /* Ensure ENTRY_SELECTED overlays are always displayed on top of ENTRY_OUTLINE overlays */
    z-index: 1;
  }

  .overlay-type-ENTRY_OUTLINE {
    background-color: transparent;
    border-width: var(--sys-size-1);
    /* Ensure ENTRY_SELECTED overlays are always displayed on top of ENTRY_OUTLINE overlays */
    z-index: 0;

    &.outline-reason-ERROR {
      border-color: var(--sys-color-error-bright);
    }

    &.outline-reason-INFO {
      border-color: var(--sys-color-primary);
    }
  }

  .overlay-type-CANDY_STRIPED_TIME_RANGE {
    --red-stripe-width: var(--sys-size-2);
    --white-stripe-width: var(--sys-size-4);

    background-image:
      repeating-linear-gradient(
        315deg,
        var(--sys-color-error-bright),
        var(--sys-color-error-bright) var(--red-stripe-width),
        transparent var(--red-stripe-width),
        transparent var(--white-stripe-width)
      );
    border: var(--sys-size-1) solid var(--sys-color-error-bright);

    &.cut-off-bottom {
      border-bottom: none;
    }

    &.cut-off-top {
      border-top: none;
    }

    &.cut-off-right {
      border-right: none;
    }

    &.cut-off-left {
      border-left: none;
    }
  }

  .overlay-type-ENTRIES_LINK {
    height: 100%;
    width: 100%;
  }

  .overlay-type-TIME_RANGE {
    top: 0;
    bottom: 0;

    &.overlap-1 {
      bottom: var(--sys-size-17);
    }

    &.overlap-2 {
      bottom: var(--sys-size-20);
    }
  }

  .overlay-type-TIMESTAMP_MARKER {
    top: 0;
    bottom: 0;
    width: var(--sys-size-2);
    background-color: var(--sys-color-primary);
    pointer-events: none;
  }

  .timeline-entry-tooltip-element:not(:empty) {
    z-index: 2000;
    position: absolute;
    contain: content;
    background-color: var(--sys-color-cdt-base-container);
    pointer-events: none;
    padding: var(--sys-size-3) var(--sys-size-4);
    border-radius: var(--sys-shape-corner-extra-small);
    white-space: pre-wrap;
    word-break: break-all;
    max-width: 80%;
    box-shadow: var(--sys-elevation-level2);
  }

  .overlay-type-TIMESPAN_BREAKDOWN {
    /* This overlay by default is shown at the bottom of the UI, not the top */
    top: unset;
    bottom: 0;
    height: var(--sys-size-19);

    &.positioned-by-event {
      top: 0;
      bottom: unset;
    }
  }

  .overlay-type-TIMINGS_MARKER {
    bottom: 0;
    width: var(--sys-size-1);
    pointer-events: auto;
    background-color: var(--marker-color); /* stylelint-disable-line plugin/use_theme_colors */
  }

  .overlay-type-BOTTOM_INFO_BAR {
    top: unset;
    bottom: 0;
    left: 0;
    right: 0;
    height: var(--sys-size-14);
    /* Unlike other overlays, the user can click + interact with this one */
    pointer-events: auto;
    /* Ensure this one is always on top of any others */
    z-index: 5;
  }

  .marker-title {
    display: flex;
    justify-content: center;
    padding: 0 var(--sys-size-3);
    font-size: var(--sys-typescale-body4-size);
    color: var(--sys-color-base);

    &:hover {
      cursor: default;
      transition: opacity 0.2s ease;
    }
  }

  .markers {
    position: fixed;
    display: flex;
    bottom: 0;
  }

  .overlay-popover span {
    margin-right: var(--sys-size-3);
  }

  .overlay-popover span.overlay-popover-time {
    color: var(--sys-color-green);
  }

  .timeline-flamechart-resizer {
    flex: var(--sys-size-5) 0 0;
    background-color: var(--sys-color-surface2);
    border: var(--sys-size-1) var(--sys-color-divider);
    border-style: solid none;
    display: flex;
    flex-direction: row;
    align-items: flex-end;
    justify-content: center;
  }

  .timeline-flamechart-resizer[hidden] {
    display: none;
  }

  .timeline-flamechart-resizer::after {
    content: "...";
    font-size: var(--sys-typescale-body2-size);
    margin-bottom: calc(-1 * var(--sys-size-1));
  }
}

/*# sourceURL=${import.meta.resolve("./timelineFlameChartView.css")} */`;

// ../../front_end/panels/timeline/TimelineFlameChartView.ts
import * as Utils6 from "./utils/utils.js";
var UIStrings25 = {
  /**
   * @description Accessible title for a timeline marker at a given timestamp in the Performance panel.
   * @example {Frame} PH1
   * @example {10ms} PH2
   */
  sAtS: "{PH1} at {PH2}"
};
var str_25 = i18n50.i18n.registerUIStrings("panels/timeline/TimelineFlameChartView.ts", UIStrings25);
var i18nString25 = i18n50.i18n.getLocalizedString.bind(void 0, str_25);
var SORT_ORDER_PAGE_LOAD_MARKERS = {
  [Trace34.Types.Events.Name.NAVIGATION_START]: 0,
  [Trace34.Types.Events.Name.SOFT_NAVIGATION_START]: 1,
  [Trace34.Types.Events.Name.MARK_LOAD]: 2,
  [Trace34.Types.Events.Name.MARK_FCP]: 3,
  [Trace34.Types.Events.Name.MARK_SOFT_FCP]: 4,
  [Trace34.Types.Events.Name.MARK_DOM_CONTENT]: 5,
  [Trace34.Types.Events.Name.MARK_LCP_CANDIDATE]: 6,
  [Trace34.Types.Events.Name.MARK_LCP_CANDIDATE_FOR_SOFT_NAVIGATION]: 7
};
var TIMESTAMP_THRESHOLD_MS = Trace34.Types.Timing.Micro(10);
var { widget: widget8, widgetRef: widgetRef4 } = UI17.Widget;
var DEFAULT_VIEW11 = (input, output, target) => {
  let detailsSplit;
  let networkSplit;
  const container = {
    classes: ["timeline-flamechart"],
    attributes: { jslog: VisualLogging12.section("timeline.flame-chart-view"), inert: input.inert },
    listeners: {
      keydown: (event) => {
        const { key, altKey } = event;
        const result = input.onKeyDown({ key, altKey });
        if (result) {
          event.stopPropagation();
        }
        if (result === "handled") {
          event.preventDefault();
        }
      },
      pointerdown: (event) => {
        if (event.buttons === 2 && input.onSecondaryPointerDown()) {
          event.stopPropagation();
        }
      },
      [OverlayComponents.EntriesLinkOverlay.EntryLinkStartCreating.eventName]: input.onEntryLinkStartCreating,
      [TimelineInsights2.EventRef.EventReferenceClick.eventName]: (event) => input.onEventReferenceClick(event.event)
    }
  };
  render13(
    html15`<style>${timelineFlameChartView_css_default}</style>
    <devtools-split-view direction="row" sidebar-position="second"
        name="timeline-panel-details-split-view-state"
        ${widgetRef4(UI17.SplitWidget.SplitWidget, (split) => {
      detailsSplit = split;
    })}>
      <devtools-split-view slot="main" direction="row" sidebar-position="second"
          name="timeline-counters-split-view-state" resizer="timeline-counters-resizer"
          show=${input.showMemoryGraph ? "both" : "main"}>
        <div slot="main" class="flame-charts-container vbox flex-auto">
          <devtools-split-view direction="row" sidebar-position="first"
              name="timeline-flamechart-main-view" sidebar-initial-size="150"
              resizer="timeline-flamechart-resizer" no-splitter
              show=${input.showNetworkChart ? "both" : "main"}
              ${widgetRef4(UI17.SplitWidget.SplitWidget, (split) => {
      networkSplit = split;
    })}>
            <div slot="main" ${widget8(UI17.Widget.WrapperWidget, { widget: input.mainFlameChart })}></div>
            <div slot="sidebar" class="vbox flex-auto"
                ${widgetRef4(UI17.Widget.Widget, (sidebar) => sidebar.setMinimumSize(23, 23))}>
              <div ${widget8(UI17.Widget.WrapperWidget, { widget: input.networkFlameChart })}></div>
              <div id="timeline-flamechart-resizer" class="timeline-flamechart-resizer"
                  ?hidden=${!input.isNetworkExpanded}
                  ${Directives10.ref((el) => {
      const split = networkSplit;
      output.setNetworkSidebarSize = split && el instanceof HTMLElement ? (size) => {
        if (split.isHidden() || !split.sidebarIsShowing()) {
          return false;
        }
        split.setSidebarSize(size + el.clientHeight);
        return true;
      } : void 0;
    })}></div>
            </div>
          </devtools-split-view>
          <div class="timeline-overlays-container" ${Directives10.ref((el) => {
      output.mountOverlays = el instanceof HTMLElement ? (overlays) => overlays.setContainer(el) : void 0;
    })}></div>
          <div class="timeline-entry-tooltip-element" ${Directives10.ref((el) => {
      if (el instanceof HTMLElement) {
        input.mainFlameChart.tooltipElement = el;
        input.networkFlameChart.tooltipElement = el;
      }
    })}></div>
        </div>
        <devtools-widget slot="sidebar"
            ${widget8(CountersGraph, { delegate: input.delegate, model: input.countersModel })}></devtools-widget>
      </devtools-split-view>
      <devtools-widget slot="sidebar"
          ${widget8(TimelineDetailsPane, { delegate: input.delegate, model: input.detailsModel })}
          ${widgetRef4(TimelineDetailsPane, (details) => {
      detailsSplit?.installResizer(details.headerElement());
      output.setDetailsSelection = (selection) => details.setSelection(selection);
      output.selectDetailsTab = (tabName, node) => details.selectTab(tabName, node);
      output.revealEventInTreeView = (event) => details.revealEventInTreeView(event);
    })}
          @TreeRowHovered=${(e) => input.onTreeRowHovered(e.detail)}
          @TreeRowClicked=${(e) => input.onTreeRowClicked(e.detail)}></devtools-widget>
    </devtools-split-view>`,
    target,
    { container }
  );
};
var TimelineFlameChartViewBase = Common16.ObjectWrapper.eventMixin(
  UI17.Widget.VBox
);
var TimelineFlameChartView = class extends TimelineFlameChartViewBase {
  static INJECT = [CommentManager3.CommentManager.CommentManager];
  #delegate;
  /**
   * Tracks the indexes of matched entries when the user searches the panel.
   * Defaults to undefined which indicates the user has not searched.
   */
  #searchResults = void 0;
  // eslint-disable-next-line @devtools/prefer-private-class-members -- Accessed in legacy_test_runner.
  mainDataProvider;
  // eslint-disable-next-line @devtools/prefer-private-class-members -- Accessed in legacy_test_runner.
  mainFlameChart;
  #networkDataProvider;
  // eslint-disable-next-line @devtools/prefer-private-class-members -- Accessed in legacy_test_runner.
  networkFlameChart;
  #countersModel = { parsedTrace: null, events: null };
  #detailsModel = {
    parsedTrace: null,
    selectedEvents: null,
    eventToRelatedInsightsMap: null,
    entityMapper: null
  };
  /**
   * Accessed in Chromium web_tests.
   * @internal
   */
  get detailsView() {
    let detailsWidget = this.contentElement.querySelector("devtools-widget.timeline-details")?.getWidget();
    if (!detailsWidget) {
      void this.performUpdate();
      detailsWidget = this.contentElement.querySelector("devtools-widget.timeline-details")?.getWidget();
    }
    return detailsWidget;
  }
  #onMainAddEntryLabelAnnotation;
  #onNetworkAddEntryLabelAnnotation;
  #onMainEntriesLinkAnnotationCreated;
  #onNetworkEntriesLinkAnnotationCreated;
  #onMainEntrySelected;
  #onNetworkEntrySelected;
  #boundRefreshAfterIgnoreList;
  /** This is sorted by ts. */
  #selectedEvents;
  #groupBySetting;
  #searchableView;
  #needsResizeToPreferredHeights;
  #selectedSearchResult;
  #searchRegex;
  #parsedTrace;
  #eventToRelatedInsightsMap = null;
  #selectedGroupName = null;
  #onTraceBoundsChangeBound = this.#onTraceBoundsChange.bind(this);
  #overlaysUpdateScheduled = false;
  #debouncedUpdateSearchResults = Common16.Debouncer.debounce(() => this.#updateSearchResults(false, false), 100);
  #overlays;
  // Tracks the in-progress time range annotation when the user alt/option clicks + drags, or when the user uses the keyboard
  #timeRangeSelectionAnnotation = null;
  // Keep track of the link annotation that hasn't been fully selected yet.
  // We only store it here when only 'entryFrom' has been selected and
  // 'EntryTo' selection still needs to be updated.
  #linkSelectionAnnotation = null;
  #currentInsightOverlays = [];
  #activeInsight = null;
  #markers = [];
  // We use an symbol as the loggable for each group. This is because
  // groups can get re-built at times and we need a common reference to act as
  // the reference for each group that we log. By storing these symbols in
  // a map keyed off the context of the group, we ensure we persist the
  // loggable even if the group gets rebuilt at some point in time.
  #loggableForGroupByLogContext = /* @__PURE__ */ new Map();
  #onMainEntryInvoked;
  #onNetworkEntryInvoked;
  #currentSelection = null;
  #entityMapper = null;
  #eventsSerializer = new Trace34.EventsSerializer.EventsSerializer();
  #commentController;
  // Only one dimmer is used at a time. The first dimmer, as defined by the following
  // order, that is `active` within this array is used.
  #flameChartDimmers = [];
  #searchDimmer = this.#registerFlameChartDimmer({ inclusive: false, outline: true });
  #treeRowHoverDimmer = this.#registerFlameChartDimmer({ inclusive: false, outline: true });
  #treeRowClickDimmer = this.#registerFlameChartDimmer({ inclusive: false, outline: false });
  #activeInsightDimmer = this.#registerFlameChartDimmer({ inclusive: false, outline: true });
  #thirdPartyCheckboxDimmer = this.#registerFlameChartDimmer({ inclusive: true, outline: false });
  /**
   * Determines if we respect the user's prefers-reduced-motion setting. We
   * absolutely should care about this; the only time we don't is in unit tests
   * when we need to force animations on and don't want the environment to
   * determine if they are on or not.
   * It is not expected that this flag is ever disabled in non-test environments.
   */
  #checkReducedMotion = true;
  /**
   * Persist the visual configuration of the tracks/groups into memory.
   * Note that the user cannot hide/show/re-order the network track; so storing
   * its configuration like this is a little overkill. But we use the
   * configuration to check if the network track is collapsed or expanded, and
   * it's easier to use the same configuration types for both.
   */
  #networkPersistedGroupConfigSetting;
  #mainPersistedGroupConfigSetting;
  #listenersAttached = false;
  #showMemoryGraph = true;
  #showNetworkChart = true;
  #renderedShowNetworkChart = true;
  #isNetworkExpanded = false;
  #renderedIsNetworkExpanded = null;
  #renderedDetailsModel = null;
  #pendingDetailsSelection = void 0;
  #inert = false;
  #view;
  #viewOutput = {};
  #boundOnMainDataChanged = () => {
    this.mainFlameChart.scheduleUpdate();
  };
  #onTreeRowHovered = (data) => {
    this.#updateFlameChartDimmerWithEvents(this.#treeRowHoverDimmer, data.events ?? data.node?.events ?? null);
  };
  #onTreeRowClicked = (data) => {
    this.#updateFlameChartDimmerWithEvents(this.#treeRowClickDimmer, data.events ?? data.node?.events ?? null);
  };
  constructor(element, [commentManager], view = DEFAULT_VIEW11) {
    super(element);
    this.#view = view;
    this.#parsedTrace = null;
    this.#mainPersistedGroupConfigSetting = Common16.Settings.Settings.instance().createSetting(
      "timeline-persisted-main-flamechart-track-config",
      null
    );
    this.#networkPersistedGroupConfigSetting = Common16.Settings.Settings.instance().createSetting(
      "timeline-persisted-network-flamechart-track-config",
      null
    );
    this.mainDataProvider = new TimelineFlameChartDataProvider();
    this.mainDataProvider.setPersistedGroupConfigSetting(this.#mainPersistedGroupConfigSetting);
    this.mainDataProvider.addEventListener(
      "FlameChartItemHovered" /* FLAME_CHART_ITEM_HOVERED */,
      (e) => this.#viewOutput.revealEventInTreeView?.(e.data)
    );
    this.mainFlameChart = new PerfUI15.FlameChart.FlameChart(this.mainDataProvider, this, {
      // The TimelineOverlays are used for selected elements
      selectedElementOutline: false,
      useOverlaysForCursorRuler: true,
      canvasVELogContext: "timeline.flamechart.main"
    });
    this.mainFlameChart.alwaysShowVerticalScroll();
    this.mainFlameChart.enableRuler(false);
    this.mainFlameChart.addEventListener(PerfUI15.FlameChart.Events.LATEST_DRAW_DIMENSIONS, (dimensions) => {
      this.#overlays.updateChartDimensions("main", dimensions.data.chart);
      this.#overlays.updateVisibleWindow(dimensions.data.traceWindow);
      this.#scheduleOverlaysUpdate();
    });
    this.#networkDataProvider = new TimelineFlameChartNetworkDataProvider();
    this.#networkDataProvider.setPersistedGroupConfigSetting(this.#networkPersistedGroupConfigSetting);
    this.networkFlameChart = new PerfUI15.FlameChart.FlameChart(this.#networkDataProvider, this, {
      // The TimelineOverlays are used for selected elements
      selectedElementOutline: false,
      useOverlaysForCursorRuler: true,
      canvasVELogContext: "timeline.flamechart.network"
    });
    this.networkFlameChart.alwaysShowVerticalScroll();
    this.networkFlameChart.addEventListener(PerfUI15.FlameChart.Events.LATEST_DRAW_DIMENSIONS, (dimensions) => {
      if (!this.#showNetworkChart) {
        return;
      }
      this.#overlays.updateChartDimensions("network", dimensions.data.chart);
      this.#overlays.updateVisibleWindow(dimensions.data.traceWindow);
      this.#scheduleOverlaysUpdate();
      this.mainFlameChart.setTooltipYPixelAdjustment(this.#overlays.networkChartOffsetHeight());
    });
    this.mainFlameChart.addEventListener(PerfUI15.FlameChart.Events.MOUSE_MOVE, (event) => {
      void this.#processFlameChartMouseMoveEvent(event.data);
    });
    this.networkFlameChart.addEventListener(PerfUI15.FlameChart.Events.MOUSE_MOVE, (event) => {
      void this.#processFlameChartMouseMoveEvent(event.data);
    });
    this.#overlays = new Overlays5.Overlays.Overlays({
      flameChartsContainers: {
        main: this.mainFlameChart.element,
        network: this.networkFlameChart.element
      },
      charts: {
        mainChart: this.mainFlameChart,
        mainProvider: this.mainDataProvider,
        networkChart: this.networkFlameChart,
        networkProvider: this.#networkDataProvider
      },
      entryQueries: {
        parsedTrace: () => {
          return this.#parsedTrace;
        },
        isEntryCollapsedByUser: (entry) => {
          return ModificationsManager.activeManager()?.getEntriesFilter().entryIsInvisible(entry) ?? false;
        },
        firstVisibleParentForEntry(entry) {
          return ModificationsManager.activeManager()?.getEntriesFilter().firstVisibleParentEntryForEntry(entry) ?? null;
        }
      }
    });
    this.#overlays.addEventListener(Overlays5.Overlays.ConsentDialogVisibilityChange.eventName, (e) => {
      const isVisible = e.isVisible;
      if (this.#inert === isVisible) {
        return;
      }
      this.#inert = isVisible;
      void this.performUpdate();
    });
    this.#overlays.addEventListener(Overlays5.Overlays.EntryLabelMouseClick.eventName, (event) => {
      const { overlay } = event;
      this.dispatchEventToListeners(
        "EntryLabelAnnotationClicked" /* ENTRY_LABEL_ANNOTATION_CLICKED */,
        {
          entry: overlay.entry
        }
      );
    });
    this.#overlays.addEventListener(Overlays5.Overlays.TimeRangeMouseOverEvent.eventName, (event) => {
      this.dispatchEventToListeners(
        "TimeRangeMouseOver" /* TIME_RANGE_MOUSE_OVER */,
        event.overlay
      );
    });
    this.#overlays.addEventListener(Overlays5.Overlays.TimeRangeMouseOutEvent.eventName, () => {
      this.dispatchEventToListeners("TimeRangeMouseOut" /* TIME_RANGE_MOUSE_OUT */);
    });
    this.#overlays.addEventListener(Overlays5.Overlays.AnnotationOverlayActionEvent.eventName, (event) => {
      const { overlay, action: action3 } = event;
      if (this.#timeRangeSelectionAnnotation && ModificationsManager.activeManager()?.getAnnotationByOverlay(overlay) === this.#timeRangeSelectionAnnotation) {
        this.#timeRangeSelectionAnnotation = null;
      }
      if (action3 === "Remove") {
        ModificationsManager.activeManager()?.removeAnnotationOverlay(overlay);
      } else if (action3 === "Update") {
        ModificationsManager.activeManager()?.updateAnnotationOverlay(overlay);
      }
    });
    this.#onMainAddEntryLabelAnnotation = this.#onAddEntryLabelAnnotation.bind(this, this.mainDataProvider);
    this.#onNetworkAddEntryLabelAnnotation = this.#onAddEntryLabelAnnotation.bind(this, this.#networkDataProvider);
    this.#onMainEntriesLinkAnnotationCreated = (event) => this.onEntriesLinkAnnotationCreate(this.mainDataProvider, event.data.entryFromIndex);
    this.#onNetworkEntriesLinkAnnotationCreated = (event) => this.onEntriesLinkAnnotationCreate(this.#networkDataProvider, event.data.entryFromIndex);
    this.mainFlameChart.addEventListener(
      PerfUI15.FlameChart.Events.ENTRY_LABEL_ANNOTATION_ADDED,
      this.#onMainAddEntryLabelAnnotation,
      this
    );
    this.networkFlameChart.addEventListener(
      PerfUI15.FlameChart.Events.ENTRY_LABEL_ANNOTATION_ADDED,
      this.#onNetworkAddEntryLabelAnnotation,
      this
    );
    this.mainFlameChart.addEventListener(
      PerfUI15.FlameChart.Events.ENTRIES_LINK_ANNOTATION_CREATED,
      this.#onMainEntriesLinkAnnotationCreated,
      this
    );
    this.networkFlameChart.addEventListener(
      PerfUI15.FlameChart.Events.ENTRIES_LINK_ANNOTATION_CREATED,
      this.#onNetworkEntriesLinkAnnotationCreated,
      this
    );
    this.mainFlameChart.addEventListener(PerfUI15.FlameChart.Events.TRACKS_REORDER_STATE_CHANGED, (event) => {
      this.#overlays.toggleAllOverlaysDisplayed(!event.data);
    });
    this.#onMainEntrySelected = this.#onEntrySelected.bind(this, this.mainDataProvider);
    this.#onNetworkEntrySelected = this.#onEntrySelected.bind(this, this.#networkDataProvider);
    this.mainFlameChart.addEventListener(PerfUI15.FlameChart.Events.ENTRY_SELECTED, this.#onMainEntrySelected, this);
    this.networkFlameChart.addEventListener(
      PerfUI15.FlameChart.Events.ENTRY_SELECTED,
      this.#onNetworkEntrySelected,
      this
    );
    this.#onMainEntryInvoked = this.#onEntryInvoked.bind(this, this.mainDataProvider);
    this.#onNetworkEntryInvoked = this.#onEntryInvoked.bind(this, this.#networkDataProvider);
    this.mainFlameChart.addEventListener(PerfUI15.FlameChart.Events.ENTRY_INVOKED, this.#onMainEntryInvoked, this);
    this.networkFlameChart.addEventListener(PerfUI15.FlameChart.Events.ENTRY_INVOKED, this.#onNetworkEntryInvoked, this);
    this.mainFlameChart.addEventListener(PerfUI15.FlameChart.Events.ENTRY_HOVERED, (event) => {
      this.#onEntryHovered(event);
      this.updateLinkSelectionAnnotationWithToEntry(this.mainDataProvider, event.data);
      this.dispatchEventToListeners("MainEntryHovered" /* MAIN_ENTRY_HOVERED */, event.data);
    }, this);
    this.networkFlameChart.addEventListener(PerfUI15.FlameChart.Events.ENTRY_HOVERED, (event) => {
      this.updateLinkSelectionAnnotationWithToEntry(this.#networkDataProvider, event.data);
    }, this);
    this.#overlays.addEventListener(Overlays5.Overlays.EventReferenceClick.eventName, (event) => {
      const eventRef = event;
      const fromTraceEvent = selectionFromEvent(eventRef.event);
      void this.openSelectionDetailsView(fromTraceEvent);
    });
    this.#boundRefreshAfterIgnoreList = this.#refreshAfterIgnoreList.bind(this);
    this.#selectedEvents = null;
    this.#groupBySetting = Common16.Settings.Settings.instance().createSetting(
      "timeline-tree-group-by",
      AggregatedTimelineTreeView.GroupBy.None
    );
    this.refreshMainFlameChart();
    this.#commentController = new TimelineCommentController(
      {
        mainFlameChart: this.mainFlameChart,
        networkFlameChart: this.networkFlameChart,
        mainDataProvider: this.mainDataProvider,
        networkDataProvider: this.#networkDataProvider,
        overlays: this.#overlays,
        eventsSerializer: this.#eventsSerializer
      },
      commentManager
    );
    this.requestUpdate();
  }
  get delegate() {
    return this.#delegate;
  }
  set delegate(delegate) {
    if (this.#delegate !== delegate) {
      this.#delegate = delegate;
      this.requestUpdate();
    }
  }
  #attachListeners() {
    if (this.#listenersAttached) {
      return;
    }
    this.#listenersAttached = true;
    this.mainDataProvider.addEventListener(
      "DataChanged" /* DATA_CHANGED */,
      this.#boundOnMainDataChanged
    );
    this.mainDataProvider.connectImageCache();
    this.#groupBySetting.addChangeListener(this.refreshMainFlameChart, this);
    TraceBounds15.TraceBounds.onChange(this.#onTraceBoundsChangeBound);
  }
  #detachListeners() {
    if (!this.#listenersAttached) {
      return;
    }
    this.#listenersAttached = false;
    this.#debouncedUpdateSearchResults.cancel();
    this.mainDataProvider.removeEventListener(
      "DataChanged" /* DATA_CHANGED */,
      this.#boundOnMainDataChanged
    );
    this.mainDataProvider.disconnectImageCache();
    this.#groupBySetting.removeChangeListener(this.refreshMainFlameChart, this);
    TraceBounds15.TraceBounds.removeListener(this.#onTraceBoundsChangeBound);
  }
  containingElement() {
    return this.element;
  }
  // Activates or disables dimming when setting is toggled.
  dimThirdPartiesIfRequired() {
    if (!this.#parsedTrace) {
      return;
    }
    const dim = Common16.Settings.Settings.instance().createSetting("timeline-dim-third-parties", false).get();
    const thirdPartyEvents = this.#entityMapper?.thirdPartyEvents() ?? [];
    if (dim && thirdPartyEvents.length) {
      this.#updateFlameChartDimmerWithEvents(this.#thirdPartyCheckboxDimmer, thirdPartyEvents);
    } else {
      this.#updateFlameChartDimmerWithEvents(this.#thirdPartyCheckboxDimmer, null);
    }
  }
  #registerFlameChartDimmer(opts) {
    const dimmer = {
      active: false,
      mainChartIndices: [],
      networkChartIndices: [],
      inclusive: opts.inclusive,
      outline: opts.outline
    };
    this.#flameChartDimmers.push(dimmer);
    return dimmer;
  }
  #updateFlameChartDimmerWithEvents(dimmer, events) {
    if (events) {
      dimmer.active = true;
      dimmer.mainChartIndices = events.map((event) => this.mainDataProvider.indexForEvent(event) ?? -1);
      dimmer.networkChartIndices = events.map((event) => this.#networkDataProvider.indexForEvent(event) ?? -1);
    } else {
      dimmer.active = false;
      dimmer.mainChartIndices = [];
      dimmer.networkChartIndices = [];
    }
    this.#refreshDimming();
  }
  #updateFlameChartDimmerWithIndices(dimmer, mainChartIndices, networkChartIndices) {
    dimmer.active = true;
    dimmer.mainChartIndices = mainChartIndices;
    dimmer.networkChartIndices = networkChartIndices;
    this.#refreshDimming();
  }
  #refreshDimming() {
    const dimmer = this.#flameChartDimmers.find((dimmer2) => dimmer2.active);
    this.#delegate?.set3PCheckboxDisabled(Boolean(dimmer && dimmer !== this.#thirdPartyCheckboxDimmer));
    if (!dimmer) {
      this.mainFlameChart.disableDimming();
      this.networkFlameChart.disableDimming();
      return;
    }
    const mainOutline = typeof dimmer.outline === "boolean" ? dimmer.outline : dimmer.outline.main;
    const networkOutline = typeof dimmer.outline === "boolean" ? dimmer.outline : dimmer.outline.network;
    this.mainFlameChart.enableDimming(dimmer.mainChartIndices, dimmer.inclusive, mainOutline);
    this.networkFlameChart.enableDimming(dimmer.networkChartIndices, dimmer.inclusive, networkOutline);
  }
  #dimInsightRelatedEvents(relatedEvents) {
    const relatedMainIndices = relatedEvents.map((event) => this.mainDataProvider.indexForEvent(event) ?? -1);
    const relatedNetworkIndices = relatedEvents.map((event) => this.#networkDataProvider.indexForEvent(event) ?? -1);
    this.#activeInsightDimmer.outline = {
      main: [...relatedMainIndices],
      network: [...relatedNetworkIndices]
    };
    for (const overlay of this.#currentInsightOverlays) {
      let bounds;
      if (overlay.type === "TIMESPAN_BREAKDOWN") {
        const firstSection = overlay.sections.at(0);
        const lastSection = overlay.sections.at(-1);
        if (firstSection && lastSection) {
          bounds = Trace34.Helpers.Timing.traceWindowFromMicroSeconds(firstSection.bounds.min, lastSection.bounds.max);
        }
      } else if (overlay.type === "TIME_RANGE") {
        bounds = overlay.bounds;
      }
      if (!bounds) {
        continue;
      }
      let provider, relevantEvents;
      const overlayEvent = Overlays5.Overlays.entriesForOverlay(overlay).at(0);
      if (overlayEvent) {
        if (this.mainDataProvider.indexForEvent(overlayEvent) !== null) {
          provider = this.mainDataProvider;
          relevantEvents = relatedMainIndices;
        } else if (this.#networkDataProvider.indexForEvent(overlayEvent) !== null) {
          provider = this.#networkDataProvider;
          relevantEvents = relatedNetworkIndices;
        }
      } else if (overlay.type === "TIMESPAN_BREAKDOWN") {
        provider = this.mainDataProvider;
        relevantEvents = relatedMainIndices;
      }
      if (!provider || !relevantEvents) {
        continue;
      }
      relevantEvents.push(...provider.search(bounds).map((r) => r.index));
    }
    this.#updateFlameChartDimmerWithIndices(this.#activeInsightDimmer, relatedMainIndices, relatedNetworkIndices);
  }
  #sortMarkersForPreferredVisualOrder(markers) {
    markers.sort((m1, m2) => {
      const m1Index = SORT_ORDER_PAGE_LOAD_MARKERS[m1.name] ?? Infinity;
      const m2Index = SORT_ORDER_PAGE_LOAD_MARKERS[m2.name] ?? Infinity;
      return m1Index - m2Index;
    });
  }
  #amendMarkerWithFieldData() {
    const metadata = this.#parsedTrace?.metadata;
    const insights = this.#parsedTrace?.insights;
    if (!metadata?.cruxFieldData || !insights) {
      return;
    }
    const fieldMetricResultsByNavigationId = /* @__PURE__ */ new Map();
    for (const insightSet of insights.values()) {
      const navigationId = Trace34.Helpers.Trace.navigationIDForEvent(insightSet.navigation);
      if (navigationId) {
        fieldMetricResultsByNavigationId.set(
          navigationId,
          Trace34.Insights.Common.getFieldMetricsForInsightSet(
            insightSet,
            metadata,
            CrUXManager3.CrUXManager.instance().getSelectedScope()
          )
        );
      }
    }
    for (const marker of this.#markers) {
      for (const event of marker.entries) {
        let fieldMetricResult;
        if (Trace34.Types.Events.isFirstContentfulPaint(event)) {
          fieldMetricResult = fieldMetricResultsByNavigationId.get(event.args.data.navigationId)?.fcp;
        } else if (Trace34.Types.Events.isLargestContentfulPaintCandidate(event)) {
          fieldMetricResult = fieldMetricResultsByNavigationId.get(event.args.data.navigationId)?.lcp;
        }
        if (!fieldMetricResult) {
          continue;
        }
        marker.entryToFieldResult.set(event, fieldMetricResult);
      }
    }
  }
  setMarkers(parsedTrace) {
    if (!parsedTrace) {
      return;
    }
    this.bulkRemoveOverlays(this.#markers);
    const markerEvents = parsedTrace.data.PageLoadMetrics.allMarkerEvents;
    const markers = markerEvents.filter(
      (event) => event.name === Trace34.Types.Events.Name.NAVIGATION_START || event.name === Trace34.Types.Events.Name.SOFT_NAVIGATION_START || event.name === Trace34.Types.Events.Name.MARK_LCP_CANDIDATE || event.name === Trace34.Types.Events.Name.MARK_LCP_CANDIDATE_FOR_SOFT_NAVIGATION || event.name === Trace34.Types.Events.Name.MARK_FCP || event.name === Trace34.Types.Events.Name.MARK_SOFT_FCP || event.name === Trace34.Types.Events.Name.MARK_DOM_CONTENT || event.name === Trace34.Types.Events.Name.MARK_LOAD
    );
    this.#sortMarkersForPreferredVisualOrder(markers);
    const overlayByTs = /* @__PURE__ */ new Map();
    markers.forEach((marker) => {
      const adjustedTimestamp = Trace34.Helpers.Timing.timeStampForEventAdjustedByClosestNavigation(
        marker,
        parsedTrace.data.Meta.traceBounds,
        parsedTrace.data.Meta.navigationsByNavigationId,
        parsedTrace.data.Meta.softNavigationsById,
        parsedTrace.data.Meta.navigationsByFrameId
      );
      let matchingOverlay = false;
      for (const [ts, overlay] of overlayByTs.entries()) {
        if (Math.abs(marker.ts - ts) <= TIMESTAMP_THRESHOLD_MS) {
          overlay.entries.push(marker);
          matchingOverlay = true;
          break;
        }
      }
      if (!matchingOverlay) {
        const overlay = {
          type: "TIMINGS_MARKER",
          entries: [marker],
          entryToFieldResult: /* @__PURE__ */ new Map(),
          adjustedTimestamp
        };
        overlayByTs.set(marker.ts, overlay);
      }
    });
    const markerOverlays = [...overlayByTs.values()];
    this.#markers = markerOverlays;
    if (this.#markers.length === 0) {
      return;
    }
    this.#amendMarkerWithFieldData();
    this.bulkAddOverlays(this.#markers);
  }
  setOverlays(overlays, options) {
    this.bulkRemoveOverlays(this.#currentInsightOverlays);
    this.#currentInsightOverlays = overlays;
    if (this.#currentInsightOverlays.length === 0) {
      return;
    }
    const traceBounds = TraceBounds15.TraceBounds.BoundsManager.instance().state()?.micro.entireTraceBounds;
    if (!traceBounds) {
      return;
    }
    this.bulkAddOverlays(this.#currentInsightOverlays);
    const entries = [];
    for (const overlay of this.#currentInsightOverlays) {
      entries.push(...Overlays5.Overlays.entriesForOverlay(overlay));
    }
    if (options.updateTraceWindow) {
      this.#bulkExpandGroupsForEntries(entries);
      const overlaysBounds = Overlays5.Overlays.traceWindowContainingOverlays(this.#currentInsightOverlays);
      if (overlaysBounds) {
        const percentage = options.updateTraceWindowPercentage ?? 50;
        const expandedBounds = Trace34.Helpers.Timing.expandWindowByPercentOrToOneMillisecond(overlaysBounds, traceBounds, percentage);
        TraceBounds15.TraceBounds.BoundsManager.instance().setTimelineVisibleWindow(
          expandedBounds,
          { ignoreMiniMapBounds: true, shouldAnimate: true }
        );
      }
    }
    let relatedEventsList = this.#activeInsight?.model.relatedEvents;
    if (!relatedEventsList) {
      relatedEventsList = [];
    } else if (relatedEventsList instanceof Map) {
      relatedEventsList = Array.from(relatedEventsList.keys());
    }
    this.#dimInsightRelatedEvents([...entries, ...relatedEventsList]);
    if (entries.length !== 0) {
      const earliestEntry = entries.reduce((earliest, current) => earliest.ts < current.ts ? earliest : current, entries[0]);
      requestAnimationFrame(() => {
        this.revealEventVertically(earliestEntry);
      });
    }
  }
  hoverAnnotationInSidebar(annotation) {
    const overlay = ModificationsManager.activeManager()?.getOverlaybyAnnotation(annotation);
    if (overlay?.type === "ENTRY_LABEL") {
      this.#overlays.highlightOverlay(overlay);
    }
  }
  sidebarAnnotationHoverOut() {
    this.#overlays.undimAllEntryLabels();
  }
  revealAnnotation(annotation) {
    const traceBounds = TraceBounds15.TraceBounds.BoundsManager.instance().state()?.micro.entireTraceBounds;
    if (!traceBounds) {
      return;
    }
    const annotationWindow = getAnnotationWindow(annotation);
    if (!annotationWindow) {
      return;
    }
    const annotationEntries = getAnnotationEntries(annotation);
    for (const entry of annotationEntries) {
      this.#expandEntryTrack(entry);
    }
    const firstEntry = annotationEntries.at(0);
    if (firstEntry) {
      this.revealEventVertically(firstEntry);
    }
    const expandedBounds = Trace34.Helpers.Timing.expandWindowByPercentOrToOneMillisecond(annotationWindow, traceBounds, 100);
    TraceBounds15.TraceBounds.BoundsManager.instance().setTimelineVisibleWindow(
      expandedBounds,
      { ignoreMiniMapBounds: true, shouldAnimate: true }
    );
  }
  setActiveInsight(insight) {
    this.#activeInsight = insight;
    this.bulkRemoveOverlays(this.#currentInsightOverlays);
    if (!this.#activeInsight) {
      this.#updateFlameChartDimmerWithEvents(this.#activeInsightDimmer, null);
    }
  }
  /**
   * Bulk expands the tracks (e.g. groups) that the given entries belong to.
   * Will update them all at once and then do a redraw.
   */
  #bulkExpandGroupsForEntries(entries) {
    const networkGroupIndexes = /* @__PURE__ */ new Set();
    const mainGroupIndexes = /* @__PURE__ */ new Set();
    for (const entry of entries) {
      const chartName = Overlays5.Overlays.chartForEntry(entry);
      const provider = chartName === "main" ? this.mainDataProvider : this.#networkDataProvider;
      const entryIndex = provider.indexForEvent?.(entry) ?? null;
      if (entryIndex === null) {
        continue;
      }
      const group = provider.groupForEvent?.(entryIndex) ?? null;
      if (!group) {
        continue;
      }
      if (group.expanded) {
        continue;
      }
      const groupIndex = provider.timelineData().groups.indexOf(group);
      if (chartName === "main") {
        mainGroupIndexes.add(groupIndex);
      } else {
        networkGroupIndexes.add(groupIndex);
      }
    }
    this.mainFlameChart.bulkExpandGroups([...mainGroupIndexes]);
    this.networkFlameChart.bulkExpandGroups([...networkGroupIndexes]);
  }
  /**
   * Expands the track / group that the given entry is in.
   */
  #expandEntryTrack(entry) {
    const chartName = Overlays5.Overlays.chartForEntry(entry);
    const provider = chartName === "main" ? this.mainDataProvider : this.#networkDataProvider;
    const entryChart = chartName === "main" ? this.mainFlameChart : this.networkFlameChart;
    const entryIndex = provider.indexForEvent?.(entry) ?? null;
    if (entryIndex === null) {
      return;
    }
    const group = provider.groupForEvent?.(entryIndex) ?? null;
    if (!group) {
      return;
    }
    const groupIndex = provider.timelineData().groups.indexOf(group);
    if (!group.expanded && groupIndex > -1) {
      entryChart.toggleGroupExpand(groupIndex);
    }
  }
  addTimestampMarkerOverlay(timestamp) {
    this.addOverlay({
      type: "TIMESTAMP_MARKER",
      timestamp
    });
  }
  async removeTimestampMarkerOverlay() {
    const removedCount = this.#overlays.removeOverlaysOfType("TIMESTAMP_MARKER");
    if (removedCount > 0) {
      await this.#overlays.update();
    }
  }
  async #processFlameChartMouseMoveEvent(data) {
    const { mouseEvent, timeInMicroSeconds } = data;
    if (!mouseEvent.shiftKey) {
      await this.removeTimestampMarkerOverlay();
    }
    if (!mouseEvent.metaKey && mouseEvent.shiftKey) {
      this.addTimestampMarkerOverlay(timeInMicroSeconds);
    }
  }
  #onSecondaryPointerDown = () => {
    if (!this.#linkSelectionAnnotation) {
      return false;
    }
    this.#clearLinkSelectionAnnotation(true);
    return true;
  };
  #clearLinkSelectionAnnotation(deleteCurrentLink) {
    if (this.#linkSelectionAnnotation === null) {
      return;
    }
    if (deleteCurrentLink || this.#linkSelectionAnnotation.state !== Trace34.Types.File.EntriesLinkState.CONNECTED) {
      ModificationsManager.activeManager()?.removeAnnotation(this.#linkSelectionAnnotation);
    }
    this.#setLinkSelectionAnnotation(null);
  }
  #setLinkSelectionAnnotation(linkSelectionAnnotation) {
    const inProgress = linkSelectionAnnotation !== null;
    this.mainFlameChart.setLinkSelectionAnnotationIsInProgress(inProgress);
    this.networkFlameChart.setLinkSelectionAnnotationIsInProgress(inProgress);
    this.#linkSelectionAnnotation = linkSelectionAnnotation;
  }
  #createNewTimeRangeFromKeyboard(startTime, endTime) {
    if (this.#timeRangeSelectionAnnotation) {
      return;
    }
    this.#timeRangeSelectionAnnotation = {
      bounds: Trace34.Helpers.Timing.traceWindowFromMicroSeconds(startTime, endTime),
      type: "TIME_RANGE",
      label: ""
    };
    ModificationsManager.activeManager()?.createAnnotation(
      this.#timeRangeSelectionAnnotation,
      { muteAriaNotifications: false, loadedFromFile: false }
    );
  }
  /**
   * Handles key presses that could impact the creation of a time range overlay with the keyboard.
   * @returns `true` if the event should not be propagated + have its default behaviour stopped.
   */
  #handleTimeRangeKeyboardCreation(event) {
    const visibleWindow = TraceBounds15.TraceBounds.BoundsManager.instance().state()?.micro.timelineTraceWindow;
    if (!visibleWindow) {
      return false;
    }
    const timeRangeIncrementValue = visibleWindow.range * 0.02;
    switch (event.key) {
      // ArrowLeft + ArrowRight adjusts the right hand bound (the max) of the time range
      // alt/option + ArrowRight also starts a range if there isn't one already
      case "ArrowRight": {
        if (!this.#timeRangeSelectionAnnotation) {
          if (event.altKey) {
            let startTime = visibleWindow.min;
            if (this.#currentSelection) {
              startTime = rangeForSelection(this.#currentSelection).min;
            }
            this.#createNewTimeRangeFromKeyboard(
              startTime,
              Trace34.Types.Timing.Micro(startTime + timeRangeIncrementValue)
            );
            return true;
          }
          return false;
        }
        this.#timeRangeSelectionAnnotation.bounds.max = Trace34.Types.Timing.Micro(
          Math.min(this.#timeRangeSelectionAnnotation.bounds.max + timeRangeIncrementValue, visibleWindow.max)
        );
        this.#timeRangeSelectionAnnotation.bounds.range = Trace34.Types.Timing.Micro(
          this.#timeRangeSelectionAnnotation.bounds.max - this.#timeRangeSelectionAnnotation.bounds.min
        );
        ModificationsManager.activeManager()?.updateAnnotation(this.#timeRangeSelectionAnnotation);
        return true;
      }
      case "ArrowLeft": {
        if (!this.#timeRangeSelectionAnnotation) {
          return false;
        }
        this.#timeRangeSelectionAnnotation.bounds.max = Trace34.Types.Timing.Micro(
          // Shrink the RHS of the range, but make sure it cannot go below the min value.
          Math.max(
            this.#timeRangeSelectionAnnotation.bounds.max - timeRangeIncrementValue,
            this.#timeRangeSelectionAnnotation.bounds.min + 1
          )
        );
        this.#timeRangeSelectionAnnotation.bounds.range = Trace34.Types.Timing.Micro(
          this.#timeRangeSelectionAnnotation.bounds.max - this.#timeRangeSelectionAnnotation.bounds.min
        );
        ModificationsManager.activeManager()?.updateAnnotation(this.#timeRangeSelectionAnnotation);
        return true;
      }
      // ArrowDown + ArrowUp adjusts the left hand bound (the min) of the time range
      case "ArrowUp": {
        if (!this.#timeRangeSelectionAnnotation) {
          return false;
        }
        this.#timeRangeSelectionAnnotation.bounds.min = Trace34.Types.Timing.Micro(
          // Increase the LHS of the range, but make sure it cannot go above the max value.
          Math.min(
            this.#timeRangeSelectionAnnotation.bounds.min + timeRangeIncrementValue,
            this.#timeRangeSelectionAnnotation.bounds.max - 1
          )
        );
        this.#timeRangeSelectionAnnotation.bounds.range = Trace34.Types.Timing.Micro(
          this.#timeRangeSelectionAnnotation.bounds.max - this.#timeRangeSelectionAnnotation.bounds.min
        );
        ModificationsManager.activeManager()?.updateAnnotation(this.#timeRangeSelectionAnnotation);
        return true;
      }
      case "ArrowDown": {
        if (!this.#timeRangeSelectionAnnotation) {
          return false;
        }
        this.#timeRangeSelectionAnnotation.bounds.min = Trace34.Types.Timing.Micro(
          // Decrease the LHS, but make sure it cannot go beyond the minimum visible window.
          Math.max(this.#timeRangeSelectionAnnotation.bounds.min - timeRangeIncrementValue, visibleWindow.min)
        );
        this.#timeRangeSelectionAnnotation.bounds.range = Trace34.Types.Timing.Micro(
          this.#timeRangeSelectionAnnotation.bounds.max - this.#timeRangeSelectionAnnotation.bounds.min
        );
        ModificationsManager.activeManager()?.updateAnnotation(this.#timeRangeSelectionAnnotation);
        return true;
      }
      default: {
        this.#timeRangeSelectionAnnotation = null;
        return false;
      }
    }
  }
  #onKeyDown = (event) => {
    let result;
    if (this.#linkSelectionAnnotation && this.#linkSelectionAnnotation.state === Trace34.Types.File.EntriesLinkState.CREATION_NOT_STARTED) {
      this.#clearLinkSelectionAnnotation(true);
      result = "stop-propagation";
    }
    if (event.key === "Escape" && this.#linkSelectionAnnotation) {
      this.#clearLinkSelectionAnnotation(true);
      result = "handled";
    }
    const eventHandledByKeyboardTimeRange = this.#handleTimeRangeKeyboardCreation(event);
    if (eventHandledByKeyboardTimeRange) {
      return "handled";
    }
    return result;
  };
  forceAnimationsForTest() {
    this.#checkReducedMotion = false;
  }
  #onTraceBoundsChange(event) {
    if (event.updateType === "MINIMAP_BOUNDS") {
      return;
    }
    const visibleWindow = event.state.milli.timelineTraceWindow;
    const userHasReducedMotionSet = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const shouldAnimate = Boolean(event.options.shouldAnimate) && (this.#checkReducedMotion ? !userHasReducedMotionSet : true);
    this.mainFlameChart.setWindowTimes(visibleWindow.min, visibleWindow.max, shouldAnimate);
    this.#networkDataProvider.setWindowTimes(visibleWindow.min, visibleWindow.max);
    this.networkFlameChart.setWindowTimes(visibleWindow.min, visibleWindow.max, shouldAnimate);
    this.#debouncedUpdateSearchResults();
  }
  getLinkSelectionAnnotation() {
    return this.#linkSelectionAnnotation;
  }
  getMainDataProvider() {
    return this.mainDataProvider;
  }
  getNetworkDataProvider() {
    return this.#networkDataProvider;
  }
  refreshMainFlameChart() {
    this.mainFlameChart.update();
  }
  windowChanged(windowStartTime, windowEndTime, animate) {
    TraceBounds15.TraceBounds.BoundsManager.instance().setTimelineVisibleWindow(
      Trace34.Helpers.Timing.traceWindowFromMilliSeconds(
        Trace34.Types.Timing.Milli(windowStartTime),
        Trace34.Types.Timing.Milli(windowEndTime)
      ),
      { shouldAnimate: animate }
    );
  }
  /**
   * @param startTime the start time of the selection in MilliSeconds
   * @param endTime the end time of the selection in MilliSeconds
   * TODO(crbug.com/346312365): update the type definitions in ChartViewport.ts
   */
  updateRangeSelection(startTime, endTime) {
    this.#delegate?.select(
      selectionFromRangeMilliSeconds(Trace34.Types.Timing.Milli(startTime), Trace34.Types.Timing.Milli(endTime))
    );
    const bounds = Trace34.Helpers.Timing.traceWindowFromMilliSeconds(
      Trace34.Types.Timing.Milli(startTime),
      Trace34.Types.Timing.Milli(endTime)
    );
    if (this.#timeRangeSelectionAnnotation) {
      this.#timeRangeSelectionAnnotation.bounds = bounds;
      ModificationsManager.activeManager()?.updateAnnotation(this.#timeRangeSelectionAnnotation);
    } else {
      this.#timeRangeSelectionAnnotation = {
        type: "TIME_RANGE",
        label: "",
        bounds
      };
      ModificationsManager.activeManager()?.deleteEmptyRangeAnnotations();
      ModificationsManager.activeManager()?.createAnnotation(
        this.#timeRangeSelectionAnnotation,
        { muteAriaNotifications: false, loadedFromFile: false }
      );
    }
  }
  getMainFlameChart() {
    return this.mainFlameChart;
  }
  // This function is public for test purpose.
  getNetworkFlameChart() {
    return this.networkFlameChart;
  }
  updateSelectedGroup(flameChart, group) {
    if (flameChart !== this.mainFlameChart || this.#selectedGroupName === (group?.name || null)) {
      return;
    }
    this.#selectedGroupName = group?.name || null;
    this.#selectedEvents = group ? this.mainDataProvider.groupTreeEvents(group) : null;
    this.#updateDetailViews();
  }
  /**
   * Sets the active trace and rebuilds the flame charts, or releases all
   * trace-scoped references when `data` is `null`.
   */
  setModel(data) {
    if (!data) {
      this.#reset();
      return;
    }
    if (data.parsedTrace === this.#parsedTrace) {
      return;
    }
    this.#resetTraceState();
    this.#parsedTrace = data.parsedTrace;
    this.#eventToRelatedInsightsMap = data.eventToRelatedInsightsMap;
    this.rebuildDataForTrace({ updateType: "NEW_TRACE" });
  }
  /**
   * Clears all trace-scoped fields and interaction state without calling
   * `ModificationsManager.activeManager()?.removeAnnotation(...)`, because the
   * active manager may already be reset to `null` on Clear or switched to the
   * incoming trace on a direct trace switch.
   */
  #resetTraceState() {
    this.#parsedTrace = null;
    this.#eventToRelatedInsightsMap = null;
    this.#entityMapper = null;
    this.#selectedGroupName = null;
    this.#selectedEvents = null;
    this.#currentSelection = null;
    this.#activeInsight = null;
    this.#currentInsightOverlays = [];
    this.#markers = [];
    this.#timeRangeSelectionAnnotation = null;
    this.#setLinkSelectionAnnotation(null);
    for (const dimmer of this.#flameChartDimmers) {
      dimmer.active = false;
      dimmer.mainChartIndices = [];
      dimmer.networkChartIndices = [];
    }
    this.#delegate?.set3PCheckboxDisabled(false);
    this.#debouncedUpdateSearchResults.cancel();
    this.#searchResults = void 0;
    this.#selectedSearchResult = void 0;
    if (this.#searchRegex) {
      this.#searchableView?.updateSearchMatchesCount(0);
    }
  }
  #reset() {
    this.#resetTraceState();
    this.mainDataProvider.reset();
    this.#networkDataProvider.reset();
    this.mainFlameChart.enableRuler(true);
    this.#showNetworkChart = false;
    this.mainFlameChart.setTooltipYPixelAdjustment(0);
    this.requestUpdate();
    this.#overlays.reset();
    this.mainFlameChart.reset();
    this.networkFlameChart.reset();
    this.#updateDetailViews();
    this.#commentController.setParsedTrace(null);
  }
  /**
   * Resets the state of the UI data and initializes it again with the
   * current parsed trace.
   * @param opts.updateType determines if we are redrawing because we need to show a new trace,
   * or redraw an existing trace (if the user changed a setting).
   * This distinction is needed because in the latter case we do not want to
   * trigger some code such as Aria announcements for annotations if we are
   * just redrawing.
   */
  rebuildDataForTrace(opts) {
    if (!this.#parsedTrace) {
      return;
    }
    this.#selectedGroupName = null;
    this.#selectedEvents = null;
    this.#entityMapper = new Trace34.EntityMapper.EntityMapper(this.#parsedTrace);
    this.mainDataProvider.setModel(this.#parsedTrace, this.#entityMapper);
    this.#networkDataProvider.setModel(this.#parsedTrace, this.#entityMapper);
    this.#showNetworkChart = !this.#networkDataProvider.isEmpty();
    this.mainFlameChart.enableRuler(!this.#showNetworkChart);
    if (this.#showNetworkChart) {
      this.resizeToPreferredHeights();
    } else {
      this.mainFlameChart.setTooltipYPixelAdjustment(0);
    }
    this.requestUpdate();
    this.#overlays.reset();
    this.mainFlameChart.reset();
    this.networkFlameChart.reset();
    const mainChartConfig = this.#mainPersistedGroupConfigSetting.get();
    if (mainChartConfig) {
      this.mainFlameChart.setPersistedConfig(mainChartConfig);
    }
    const networkChartConfig = this.#networkPersistedGroupConfigSetting.get();
    if (networkChartConfig) {
      this.networkFlameChart.setPersistedConfig(networkChartConfig);
    }
    this.setupWindowTimes();
    this.#updateSearchResults(false, false);
    this.#updateFlameCharts();
    this.#updateDetailViews();
    this.resizeToPreferredHeights();
    this.setMarkers(this.#parsedTrace);
    this.dimThirdPartiesIfRequired();
    this.#commentController.setParsedTrace(this.#parsedTrace);
    ModificationsManager.activeManager()?.applyAnnotationsFromCache(
      { muteAriaNotifications: opts.updateType === "REDRAW_EXISTING_TRACE" }
    );
  }
  /**
   * Gets the persisted config (if the user has made any visual changes) in
   * order to save it to disk as part of the trace.
   */
  getPersistedConfigMetadata() {
    const main = this.#mainPersistedGroupConfigSetting.get();
    const network = this.#networkPersistedGroupConfigSetting.get();
    return { main, network };
  }
  // TODO(paulirish): It's possible this is being called more than necessary. Attempt to clean up the lifecycle.
  setupWindowTimes() {
    const traceBoundsState = TraceBounds15.TraceBounds.BoundsManager.instance().state();
    if (!traceBoundsState) {
      throw new Error("TimelineFlameChartView could not set the window bounds.");
    }
    const visibleWindow = traceBoundsState.milli.timelineTraceWindow;
    this.mainFlameChart.setWindowTimes(visibleWindow.min, visibleWindow.max);
    this.#networkDataProvider.setWindowTimes(visibleWindow.min, visibleWindow.max);
    this.networkFlameChart.setWindowTimes(visibleWindow.min, visibleWindow.max);
  }
  #refreshAfterIgnoreList() {
    this.mainDataProvider.timelineData(true);
    this.mainFlameChart.scheduleUpdate();
  }
  #updateDetailViews() {
    if (this.#countersModel.parsedTrace !== this.#parsedTrace || this.#countersModel.events !== this.#selectedEvents) {
      this.#countersModel = { parsedTrace: this.#parsedTrace, events: this.#selectedEvents };
    } else if (this.#detailsModel.eventToRelatedInsightsMap === this.#eventToRelatedInsightsMap && this.#detailsModel.entityMapper === this.#entityMapper) {
      return;
    }
    this.#detailsModel = {
      parsedTrace: this.#parsedTrace,
      selectedEvents: this.#selectedEvents,
      eventToRelatedInsightsMap: this.#eventToRelatedInsightsMap,
      entityMapper: this.#entityMapper
    };
    this.#pendingDetailsSelection = void 0;
    this.requestUpdate();
  }
  #updateFlameCharts() {
    this.mainFlameChart.scheduleUpdate();
    if (this.#showNetworkChart) {
      this.networkFlameChart.scheduleUpdate();
    }
    this.#registerLoggableGroups();
  }
  hasHiddenTracks() {
    const groups = [
      ...this.mainFlameChart.timelineData()?.groups ?? [],
      ...this.networkFlameChart.timelineData()?.groups ?? []
    ];
    return groups.some((g) => g.hidden);
  }
  #registerLoggableGroups() {
    const groups = [
      ...this.mainFlameChart.timelineData()?.groups ?? [],
      ...this.networkFlameChart.timelineData()?.groups ?? []
    ];
    for (const group of groups) {
      if (!group.jslogContext) {
        continue;
      }
      const loggable = this.#loggableForGroupByLogContext.get(group.jslogContext) ?? Symbol(group.jslogContext);
      if (!this.#loggableForGroupByLogContext.has(group.jslogContext)) {
        this.#loggableForGroupByLogContext.set(group.jslogContext, loggable);
        VisualLogging12.registerLoggable(
          loggable,
          `${VisualLogging12.section().context(`timeline.${group.jslogContext}`)}`,
          this.#delegate?.element ?? null,
          new DOMRect(0, 0, 200, 100)
        );
      }
    }
  }
  // If an entry is hovered over and a creation of link annotation is in progress, update that annotation with a hovered entry.
  updateLinkSelectionAnnotationWithToEntry(dataProvider, entryIndex) {
    if (!this.#linkSelectionAnnotation || this.#linkSelectionAnnotation.state === Trace34.Types.File.EntriesLinkState.CREATION_NOT_STARTED) {
      return;
    }
    const toSelectionObject = this.#selectionIfTraceEvent(entryIndex, dataProvider);
    if (toSelectionObject) {
      if (toSelectionObject === this.#linkSelectionAnnotation.entryFrom) {
        return;
      }
      const linkBetweenEntriesExists = ModificationsManager.activeManager()?.linkAnnotationBetweenEntriesExists(
        this.#linkSelectionAnnotation.entryFrom,
        toSelectionObject
      );
      if (linkBetweenEntriesExists) {
        return;
      }
      this.#linkSelectionAnnotation.state = Trace34.Types.File.EntriesLinkState.CONNECTED;
      this.#linkSelectionAnnotation.entryTo = toSelectionObject;
    } else {
      this.#linkSelectionAnnotation.state = Trace34.Types.File.EntriesLinkState.PENDING_TO_EVENT;
      delete this.#linkSelectionAnnotation["entryTo"];
    }
    ModificationsManager.activeManager()?.updateAnnotation(this.#linkSelectionAnnotation);
  }
  #onEntryHovered(commonEvent) {
    SDK14.OverlayModel.OverlayModel.hideDOMNodeHighlight(SDK14.TargetManager.TargetManager.instance());
    const entryIndex = commonEvent.data;
    const event = this.mainDataProvider.eventByIndex(entryIndex);
    if (!event || !this.#parsedTrace) {
      return;
    }
    if (Trace34.Types.Events.isLegacyTimelineFrame(event)) {
      return;
    }
    const target = targetForEvent(this.#parsedTrace, event);
    if (!target) {
      return;
    }
    const nodeIds = Utils6.EntryNodes.nodeIdsForEvent(this.#parsedTrace, event);
    for (const nodeId of nodeIds) {
      new SDK14.DOMModel.DeferredDOMNode(target, nodeId).highlight();
    }
  }
  highlightEvent(event) {
    const entryIndex = event ? this.mainDataProvider.entryIndexForSelection(selectionFromEvent(event)) : -1;
    if (entryIndex >= 0) {
      this.mainFlameChart.highlightEntry(entryIndex);
    } else {
      this.mainFlameChart.hideHighlight();
    }
  }
  willHide() {
    super.willHide();
    this.#networkPersistedGroupConfigSetting.removeChangeListener(this.resizeToPreferredHeights, this);
    Workspace5.IgnoreListManager.IgnoreListManager.instance().removeChangeListener(this.#boundRefreshAfterIgnoreList);
    this.#commentController.willHide();
    this.#detachListeners();
  }
  onDetach() {
    this.#detachListeners();
    super.onDetach();
  }
  wasShown() {
    super.wasShown();
    this.#attachListeners();
    this.#networkPersistedGroupConfigSetting.addChangeListener(this.resizeToPreferredHeights, this);
    Workspace5.IgnoreListManager.IgnoreListManager.instance().addChangeListener(this.#boundRefreshAfterIgnoreList);
    this.#commentController.wasShown();
    if (this.#needsResizeToPreferredHeights) {
      this.resizeToPreferredHeights();
    }
    if (this.#parsedTrace && TraceBounds15.TraceBounds.BoundsManager.instance().state()) {
      this.setupWindowTimes();
      this.#updateSearchResults(false, false);
    }
    this.#updateFlameCharts();
  }
  async performUpdate() {
    const wasShowingNetworkChart = this.#renderedShowNetworkChart;
    this.#view(
      {
        mainFlameChart: this.mainFlameChart,
        networkFlameChart: this.networkFlameChart,
        delegate: this.#delegate,
        countersModel: this.#countersModel,
        detailsModel: this.#detailsModel,
        showMemoryGraph: this.#showMemoryGraph,
        showNetworkChart: this.#showNetworkChart,
        isNetworkExpanded: this.#isNetworkExpanded,
        inert: this.#inert,
        onKeyDown: this.#onKeyDown,
        onSecondaryPointerDown: this.#onSecondaryPointerDown,
        // Focus this view when link creation deletes the arrow so Escape cancels via keydown.
        onEntryLinkStartCreating: () => this.focus(),
        onEventReferenceClick: (event) => void this.setSelectionAndReveal(selectionFromEvent(event)),
        onTreeRowHovered: this.#onTreeRowHovered,
        onTreeRowClicked: this.#onTreeRowClicked
      },
      this.#viewOutput,
      this.contentElement
    );
    this.#viewOutput.mountOverlays?.(this.#overlays);
    this.#renderedShowNetworkChart = this.#showNetworkChart;
    this.#renderedIsNetworkExpanded = this.#isNetworkExpanded;
    this.#renderedDetailsModel = this.#detailsModel;
    if (wasShowingNetworkChart && !this.#showNetworkChart) {
      this.networkFlameChart.reset();
    }
    if (this.#needsResizeToPreferredHeights) {
      this.resizeToPreferredHeights();
    }
    if (this.#pendingDetailsSelection !== void 0) {
      const pendingSelection = this.#pendingDetailsSelection;
      this.#pendingDetailsSelection = void 0;
      await this.#viewOutput.setDetailsSelection?.(pendingSelection);
    }
  }
  updateCountersGraphToggle(showMemoryGraph) {
    if (this.#showMemoryGraph === showMemoryGraph) {
      return;
    }
    this.#showMemoryGraph = showMemoryGraph;
    this.requestUpdate();
  }
  zoomEvent(event) {
    const traceBounds = TraceBounds15.TraceBounds.BoundsManager.instance().state()?.micro.entireTraceBounds;
    if (!traceBounds) {
      return;
    }
    this.#expandEntryTrack(event);
    this.revealEventVertically(event);
    const entryWindow = Trace34.Helpers.Timing.traceWindowFromMicroSeconds(
      event.ts,
      Trace34.Types.Timing.Micro(event.ts + (event.dur ?? 0))
    );
    const expandedBounds = Trace34.Helpers.Timing.expandWindowByPercentOrToOneMillisecond(entryWindow, traceBounds, 100);
    TraceBounds15.TraceBounds.BoundsManager.instance().setTimelineVisibleWindow(
      expandedBounds,
      { ignoreMiniMapBounds: true, shouldAnimate: true }
    );
  }
  revealEvent(event) {
    const mainIndex = this.mainDataProvider.indexForEvent(event);
    const networkIndex = this.#networkDataProvider.indexForEvent(event);
    if (mainIndex !== null) {
      this.mainFlameChart.revealEntry(mainIndex);
    } else if (networkIndex !== null) {
      this.networkFlameChart.revealEntry(networkIndex);
    }
  }
  // Given an event, it reveals its position vertically
  revealEventVertically(event) {
    const mainIndex = this.mainDataProvider.indexForEvent(event);
    const networkIndex = this.#networkDataProvider.indexForEvent(event);
    if (mainIndex !== null) {
      this.mainFlameChart.revealEntryVertically(mainIndex);
    } else if (networkIndex !== null) {
      this.networkFlameChart.revealEntryVertically(networkIndex);
    }
  }
  async setSelectionAndReveal(selection) {
    if (selection && this.#currentSelection && selectionsEqual(selection, this.#currentSelection)) {
      return;
    }
    this.#currentSelection = selection;
    this.#overlays.removeOverlaysOfType("ENTRY_SELECTED");
    if ((selection === null || !selectionIsRange(selection)) && this.#timeRangeSelectionAnnotation && !this.#timeRangeSelectionAnnotation.label) {
      ModificationsManager.activeManager()?.removeAnnotation(this.#timeRangeSelectionAnnotation);
      this.#timeRangeSelectionAnnotation = null;
    }
    if (selection === null) {
      this.#updateFlameChartDimmerWithEvents(this.#treeRowClickDimmer, null);
    }
    const mainIndex = this.mainDataProvider.entryIndexForSelection(selection);
    this.mainDataProvider.buildFlowForInitiator(mainIndex);
    this.mainFlameChart.setSelectedEntry(mainIndex);
    const networkIndex = this.#networkDataProvider.entryIndexForSelection(selection);
    this.#networkDataProvider.buildFlowForInitiator(networkIndex);
    this.networkFlameChart.setSelectedEntry(networkIndex);
    if (this.#renderedDetailsModel !== this.#detailsModel) {
      this.#pendingDetailsSelection = selection;
      this.requestUpdate();
    } else {
      await this.#viewOutput.setDetailsSelection?.(selection);
    }
    if (selectionIsEvent(selection)) {
      this.addOverlay({
        type: "ENTRY_SELECTED",
        entry: selection.event
      });
    }
    if (this.#linkSelectionAnnotation && this.#linkSelectionAnnotation.state === Trace34.Types.File.EntriesLinkState.CREATION_NOT_STARTED) {
      this.#clearLinkSelectionAnnotation(true);
    }
    requestAnimationFrame(() => {
      if (!this.#parsedTrace) {
        return;
      }
      const event = selectionIsEvent(selection) ? selection.event : null;
      let focus = UI17.Context.Context.instance().flavor(AIAssistance2.AIContext.AgentFocus);
      if (focus) {
        focus = focus.withEvent(event);
      } else if (event) {
        focus = AIAssistance2.AIContext.AgentFocus.fromEvent(this.#parsedTrace, event);
      } else {
        focus = null;
      }
      UI17.Context.Context.instance().setFlavor(AIAssistance2.AIContext.AgentFocus, focus);
    });
  }
  // Only opens the details view of a selection. This is used for Timing Markers. Timing markers replace
  // their entry with a new UI. Because of that, their entries can no longer be "selected" in the timings track,
  // so if clicked, we only open their details view.
  async openSelectionDetailsView(selection) {
    if (this.#renderedDetailsModel !== this.#detailsModel) {
      this.#pendingDetailsSelection = selection;
      this.requestUpdate();
    } else {
      await this.#viewOutput.setDetailsSelection?.(selection);
    }
  }
  /**
   * Schedules an update pass for the overlays via a microtask.
   *
   * Both the main flame chart and network flame chart emit LATEST_DRAW_DIMENSIONS
   * when they redraw (e.g. during zoom or pan). Scheduling via a microtask
   * ensures that if both charts redraw in the same animation frame or event loop
   * turn, their dimensions are recorded first and the overlay positioning pass
   * runs only once before the browser paints.
   */
  #scheduleOverlaysUpdate() {
    if (this.#overlaysUpdateScheduled) {
      return;
    }
    this.#overlaysUpdateScheduled = true;
    queueMicrotask(() => {
      this.#overlaysUpdateScheduled = false;
      void this.#overlays.update();
    });
  }
  /**
   * Used to create multiple overlays at once without triggering a redraw for each one.
   */
  bulkAddOverlays(overlays) {
    for (const overlay of overlays) {
      this.#overlays.add(overlay);
    }
    void this.#overlays.update();
  }
  addOverlay(newOverlay) {
    const overlay = this.#overlays.add(newOverlay);
    void this.#overlays.update();
    return overlay;
  }
  bulkRemoveOverlays(overlays) {
    if (!overlays.length) {
      return;
    }
    for (const overlay of overlays) {
      this.#overlays.remove(overlay);
    }
    void this.#overlays.update();
  }
  removeOverlay(removedOverlay) {
    this.#overlays.remove(removedOverlay);
    void this.#overlays.update();
  }
  removeOverlaysOfType(type) {
    return this.#overlays.removeOverlaysOfType(type);
  }
  hasMainEntryAt(x, y) {
    return this.mainFlameChart.coordinatesToEntryIndex(x, y) !== -1;
  }
  updateExistingOverlay(existingOverlay, newData) {
    this.#overlays.updateExisting(existingOverlay, newData);
    void this.#overlays.update();
  }
  enterLabelEditMode(overlay) {
    this.#overlays.enterLabelEditMode(overlay);
  }
  bringLabelForward(overlay) {
    this.#overlays.bringLabelForward(overlay);
  }
  enterMainChartTrackConfigurationMode() {
    this.mainFlameChart.enterTrackConfigurationMode();
  }
  showAllMainChartTracks() {
    this.mainFlameChart.showAllGroups();
  }
  async #onAddEntryLabelAnnotation(dataProvider, event) {
    const selection = dataProvider.createSelection(event.data.entryIndex);
    if (selectionIsEvent(selection)) {
      await this.setSelectionAndReveal(selection);
      ModificationsManager.activeManager()?.createAnnotation(
        {
          type: "ENTRY_LABEL",
          entry: selection.event,
          label: ""
        },
        { loadedFromFile: false, muteAriaNotifications: false }
      );
      if (event.data.withLinkCreationButton) {
        this.onEntriesLinkAnnotationCreate(dataProvider, event.data.entryIndex, true);
      }
    }
  }
  onEntriesLinkAnnotationCreate(dataProvider, entryFromIndex, linkCreateButton) {
    const fromSelectionObject = entryFromIndex ? this.#selectionIfTraceEvent(entryFromIndex, dataProvider) : null;
    if (fromSelectionObject) {
      this.#setLinkSelectionAnnotation({
        type: "ENTRIES_LINK",
        entryFrom: fromSelectionObject,
        state: linkCreateButton ? Trace34.Types.File.EntriesLinkState.CREATION_NOT_STARTED : Trace34.Types.File.EntriesLinkState.PENDING_TO_EVENT
      });
      if (this.#linkSelectionAnnotation) {
        ModificationsManager.activeManager()?.createAnnotation(
          this.#linkSelectionAnnotation,
          { loadedFromFile: false, muteAriaNotifications: false }
        );
      }
    }
  }
  #selectionIfTraceEvent(index, dataProvider) {
    const selection = dataProvider.createSelection(index);
    return selectionIsEvent(selection) ? selection.event : null;
  }
  /**
   * Called when the user either:
   * 1. clicks with their mouse on an entry
   * 2. Uses the keyboard and presses "enter" whilst an entry is selected
   */
  #onEntryInvoked(dataProvider, event) {
    this.#updateSelectedEntryStatus(dataProvider, event);
    const entryIndex = event.data;
    if (this.#linkSelectionAnnotation) {
      this.handleToEntryOfLinkBetweenEntriesSelection(entryIndex);
    }
  }
  #updateSelectedEntryStatus(dataProvider, event) {
    const data = dataProvider.timelineData();
    if (!data) {
      return;
    }
    const entryIndex = event.data;
    const entryLevel = data.entryLevels[entryIndex];
    const group = groupForLevel(data.groups, entryLevel);
    if (group?.jslogContext) {
      const loggable = this.#loggableForGroupByLogContext.get(group.jslogContext) ?? null;
      if (loggable) {
        VisualLogging12.logClick(loggable, new MouseEvent("click"));
      }
    }
    this.#delegate?.select(dataProvider.createSelection(entryIndex));
    const traceEventForSelection = dataProvider.eventByIndex(entryIndex);
    if (traceEventForSelection) {
      ModificationsManager.activeManager()?.bringEntryLabelForwardIfExists(traceEventForSelection);
    }
  }
  /**
   * This is invoked when the user uses their KEYBOARD ONLY to navigate between
   * events.
   * It IS NOT called when the user uses the mouse. See `onEntryInvoked`.
   */
  #onEntrySelected(dataProvider, event) {
    this.#updateSelectedEntryStatus(dataProvider, event);
    const entryIndex = event.data;
    const toSelectionObject = this.#selectionIfTraceEvent(entryIndex, dataProvider);
    if (toSelectionObject && toSelectionObject !== this.#linkSelectionAnnotation?.entryTo) {
      this.updateLinkSelectionAnnotationWithToEntry(dataProvider, entryIndex);
    }
  }
  handleToEntryOfLinkBetweenEntriesSelection(toIndex) {
    if (this.#linkSelectionAnnotation && toIndex === -1) {
      ModificationsManager.activeManager()?.removeAnnotation(this.#linkSelectionAnnotation);
    } else if (this.#linkSelectionAnnotation && this.#linkSelectionAnnotation?.entryTo && this.#linkSelectionAnnotation?.entryFrom.ts > this.#linkSelectionAnnotation?.entryTo.ts) {
      const entryFrom = this.#linkSelectionAnnotation.entryFrom;
      const entryTo = this.#linkSelectionAnnotation.entryTo;
      this.#linkSelectionAnnotation.entryTo = entryFrom;
      this.#linkSelectionAnnotation.entryFrom = entryTo;
      ModificationsManager.activeManager()?.updateAnnotation(this.#linkSelectionAnnotation);
    }
    this.#clearLinkSelectionAnnotation(false);
  }
  resizeToPreferredHeights() {
    if (this.isHidden() || this.#networkDataProvider.isEmpty()) {
      this.#needsResizeToPreferredHeights = !this.#networkDataProvider.isEmpty();
      return;
    }
    const expanded = this.#networkDataProvider.isExpanded();
    if (this.#isNetworkExpanded !== expanded || this.#renderedIsNetworkExpanded !== expanded) {
      this.#isNetworkExpanded = expanded;
      this.#needsResizeToPreferredHeights = true;
      this.requestUpdate();
      return;
    }
    const size = this.#networkDataProvider.preferredHeight() + PerfUI15.FlameChart.RulerHeight + 2;
    this.#needsResizeToPreferredHeights = !this.#viewOutput.setNetworkSidebarSize?.(size);
  }
  setSearchableView(searchableView) {
    this.#searchableView = searchableView;
  }
  // UI.SearchableView.Searchable implementation
  jumpToNextSearchResult() {
    if (!this.#searchResults?.length) {
      return;
    }
    const index = typeof this.#selectedSearchResult !== "undefined" ? this.#searchResults.indexOf(this.#selectedSearchResult) : -1;
    this.#selectSearchResult(Platform16.NumberUtilities.mod(index + 1, this.#searchResults.length));
  }
  jumpToPreviousSearchResult() {
    if (!this.#searchResults?.length) {
      return;
    }
    const index = typeof this.#selectedSearchResult !== "undefined" ? this.#searchResults.indexOf(this.#selectedSearchResult) : 0;
    this.#selectSearchResult(Platform16.NumberUtilities.mod(index - 1, this.#searchResults.length));
  }
  supportsCaseSensitiveSearch() {
    return true;
  }
  supportsWholeWordSearch() {
    return true;
  }
  supportsRegexSearch() {
    return true;
  }
  #selectSearchResult(searchResultIndex) {
    this.#searchableView.updateCurrentMatchIndex(searchResultIndex);
    const matchedResult = this.#searchResults?.at(searchResultIndex) ?? null;
    if (!matchedResult) {
      return;
    }
    switch (matchedResult.provider) {
      case "main": {
        this.#delegate?.select(this.mainDataProvider.createSelection(matchedResult.index));
        this.mainFlameChart.showPopoverForSearchResult(matchedResult.index);
        break;
      }
      case "network": {
        this.#delegate?.select(this.#networkDataProvider.createSelection(matchedResult.index));
        this.networkFlameChart.showPopoverForSearchResult(matchedResult.index);
        break;
      }
      case "other":
        break;
      default:
        Platform16.assertNever(matchedResult.provider, `Unknown SearchResult[provider]: ${matchedResult.provider}`);
    }
    this.#selectedSearchResult = matchedResult;
  }
  #updateSearchResults(shouldJump, jumpBackwards) {
    const traceBoundsState = TraceBounds15.TraceBounds.BoundsManager.instance().state();
    if (!traceBoundsState) {
      return;
    }
    const oldSelectedSearchResult = this.#selectedSearchResult;
    this.#selectedSearchResult = void 0;
    this.#searchResults = [];
    if (!this.#searchRegex) {
      return;
    }
    const regExpFilter = new TimelineRegExp(this.#searchRegex);
    const visibleWindow = traceBoundsState.micro.timelineTraceWindow;
    const mainMatches = this.mainDataProvider.search(visibleWindow, regExpFilter);
    const networkMatches = this.#networkDataProvider.search(visibleWindow, regExpFilter);
    this.#searchResults = mainMatches.concat(networkMatches).sort((m1, m2) => {
      return m1.startTimeMilli - m2.startTimeMilli;
    });
    this.#searchableView.updateSearchMatchesCount(this.#searchResults.length);
    this.#updateFlameChartDimmerWithIndices(
      this.#searchDimmer,
      mainMatches.map((m) => m.index),
      networkMatches.map((m) => m.index)
    );
    if (!shouldJump || !this.#searchResults.length) {
      return;
    }
    let selectedIndex = this.#indexOfSearchResult(oldSelectedSearchResult);
    if (selectedIndex === -1) {
      selectedIndex = jumpBackwards ? this.#searchResults.length - 1 : 0;
    }
    this.#selectSearchResult(selectedIndex);
  }
  #indexOfSearchResult(target) {
    if (!target) {
      return -1;
    }
    return this.#searchResults?.findIndex((result) => {
      return result.provider === target.provider && result.index === target.index;
    }) ?? -1;
  }
  /**
   * Returns the indexes of the elements that matched the most recent
   * query. Elements are indexed by the data provider and correspond
   * to their position in the data provider entry data array.
   * Public only for tests.
   */
  getSearchResults() {
    return this.#searchResults;
  }
  onSearchCanceled() {
    if (typeof this.#selectedSearchResult !== "undefined") {
      this.#delegate?.select(null);
    }
    this.#searchResults = void 0;
    this.#selectedSearchResult = void 0;
    this.#searchRegex = void 0;
    this.mainFlameChart.showPopoverForSearchResult(null);
    this.networkFlameChart.showPopoverForSearchResult(null);
    this.#updateFlameChartDimmerWithEvents(this.#searchDimmer, null);
  }
  performSearch(searchConfig, shouldJump, jumpBackwards) {
    this.#searchRegex = searchConfig.toSearchRegex().regex;
    this.#updateSearchResults(shouldJump, jumpBackwards);
  }
  togglePopover({ event, show }) {
    const entryIndex = this.mainDataProvider.indexForEvent(event);
    if (show && entryIndex) {
      this.mainFlameChart.setSelectedEntry(entryIndex);
      this.mainFlameChart.showPopoverForSearchResult(entryIndex);
    } else {
      this.mainFlameChart.hideHighlight();
    }
  }
  overlays() {
    return this.#overlays;
  }
  selectDetailsViewTab(tabName, node) {
    this.#viewOutput.selectDetailsTab?.(tabName, node);
  }
};
var Selection = class {
  timelineSelection;
  entryIndex;
  constructor(selection, entryIndex) {
    this.timelineSelection = selection;
    this.entryIndex = entryIndex;
  }
};
var FlameChartStyle = {
  textColor: "#333"
};
var TimelineFlameChartMarker = class {
  #startTime;
  #startOffset;
  #style;
  constructor(startTime, startOffset, style) {
    this.#startTime = startTime;
    this.#startOffset = startOffset;
    this.#style = style;
  }
  startTime() {
    return this.#startTime;
  }
  color() {
    return this.#style.color;
  }
  title() {
    if (this.#style.lowPriority) {
      return null;
    }
    const startTime = i18n50.TimeUtilities.millisToString(this.#startOffset);
    return i18nString25(UIStrings25.sAtS, { PH1: this.#style.title, PH2: startTime });
  }
  draw(context, x, _height, pixelsPerMillisecond) {
    const lowPriorityVisibilityThresholdInPixelsPerMs = 4;
    if (this.#style.lowPriority && pixelsPerMillisecond < lowPriorityVisibilityThresholdInPixelsPerMs) {
      return;
    }
    if (!this.#style.tall) {
      return;
    }
    context.save();
    context.strokeStyle = this.#style.color;
    context.lineWidth = this.#style.lineWidth;
    context.translate(this.#style.lineWidth < 1 || this.#style.lineWidth & 1 ? 0.5 : 0, 0.5);
    context.beginPath();
    context.moveTo(x, 0);
    context.setLineDash(this.#style.dashStyle);
    context.lineTo(x, context.canvas.height);
    context.stroke();
    context.restore();
  }
};
var ColorBy = /* @__PURE__ */ ((ColorBy2) => {
  ColorBy2["URL"] = "URL";
  return ColorBy2;
})(ColorBy || {});
function groupForLevel(groups, level) {
  const groupForLevel2 = groups.find((group, groupIndex) => {
    const nextGroup = groups.at(groupIndex + 1);
    const groupEndLevel = nextGroup ? nextGroup.startLevel - 1 : Infinity;
    return group.startLevel <= level && groupEndLevel >= level;
  });
  return groupForLevel2 ?? null;
}
var Events4 = /* @__PURE__ */ ((Events6) => {
  Events6["ENTRY_LABEL_ANNOTATION_CLICKED"] = "EntryLabelAnnotationClicked";
  Events6["MAIN_ENTRY_HOVERED"] = "MainEntryHovered";
  Events6["TIME_RANGE_MOUSE_OVER"] = "TimeRangeMouseOver";
  Events6["TIME_RANGE_MOUSE_OUT"] = "TimeRangeMouseOut";
  return Events6;
})(Events4 || {});

// ../../front_end/panels/timeline/TimelineFlameChartDataProvider.ts
import * as Utils7 from "./utils/utils.js";
var UIStrings26 = {
  /**
   * @description Header for the frames track in the timeline flame chart.
   */
  frames: "Frames",
  /**
   * @description Label for an idle frame in the frames track.
   */
  idleFrame: "Idle frame",
  /**
   * @description Label for a dropped frame in the frames track.
   */
  droppedFrame: "Dropped frame",
  /**
   * @description Label for a partially-presented frame in the frames track.
   */
  partiallyPresentedFrame: "Partially-presented frame",
  /**
   * @description Label for a presented frame in the frames track.
   */
  frame: "Frame",
  /**
   * @description Context menu item to hide a function in the timeline flame chart.
   */
  hideFunction: "Hide function",
  /**
   * @description Context menu item to hide child entries of a function in the timeline flame chart.
   */
  hideChildren: "Hide children",
  /**
   * @description Context menu item to hide identical repeating child entries in the timeline flame chart.
   */
  hideRepeatingChildren: "Hide repeating children",
  /**
   * @description Context menu item to remove a script from the ignore list in the timeline flame chart.
   */
  removeScriptFromIgnoreList: "Remove script from ignore list",
  /**
   * @description Context menu item to add a script to the ignore list in the timeline flame chart.
   */
  addScriptToIgnoreList: "Add script to ignore list",
  /**
   * @description Context menu item to restore hidden child entries of an entry in the timeline flame chart.
   */
  resetChildren: "Reset children",
  /**
   * @description Context menu item to restore all hidden entries in the timeline flame chart.
   */
  resetTrace: "Reset trace"
};
var str_26 = i18n52.i18n.registerUIStrings("panels/timeline/TimelineFlameChartDataProvider.ts", UIStrings26);
var i18nString26 = i18n52.i18n.getLocalizedString.bind(void 0, str_26);
var TimelineFlameChartDataProvider = class extends Common17.ObjectWrapper.ObjectWrapper {
  droppedFramePattern;
  partialFramePattern;
  #timelineData = null;
  currentLevel = 0;
  compatibilityTracksAppender = null;
  parsedTrace = null;
  #minimumBoundary = 0;
  timeSpan = 0;
  framesGroupStyle;
  screenshotsGroupStyle;
  // Contains all the entries that are DRAWN onto the track. Entries that have
  // been hidden - either by a user action, or because they aren't visible at
  // all - will not appear in this array and it will change per-render. For
  // example, if a user collapses an icicle in the flamechart, those entries
  // that are now hidden will no longer be in this array.
  // This also includes entrys that used to be special cased (e.g.
  // TimelineFrames) that are now of type Types.Events.Event and so the old
  // `TimelineFlameChartEntry` type has been removed in faovur of using
  // Trace.Types.Events.Event directly. See crrev.com/c/5973695 for details.
  entryData = [];
  entryTypeByLevel = [];
  entryIndexToTitle = [];
  #lastInitiatorEntryIndex = -1;
  lastSelection = null;
  #font = `${PerfUI16.Font.DEFAULT_FONT_SIZE} ${PerfUI16.Font.getFontFamilyForCanvas()}`;
  #eventIndexByEvent = /* @__PURE__ */ new WeakMap();
  #entityMapper = null;
  /**
   * When we create initiator chains for a selected event, we store those
   * chains in this map so that if the user reselects the same event we do not
   * have to recalculate. This is reset when the trace changes.
   */
  #initiatorsCache = /* @__PURE__ */ new Map();
  #persistedGroupConfigSetting = null;
  #imageCacheConnected = false;
  #boundOnScreenshotLoaded = () => {
    this.dispatchEventToListeners("DataChanged" /* DATA_CHANGED */);
  };
  constructor() {
    super();
    this.reset();
    [this.droppedFramePattern, this.partialFramePattern] = this.preparePatternCanvas();
    this.framesGroupStyle = buildGroupStyle({ useFirstLineForOverview: true });
    this.screenshotsGroupStyle = buildGroupStyle({
      useFirstLineForOverview: true,
      nestingLevel: 1,
      collapsible: PerfUI16.FlameChart.GroupCollapsibleState.NEVER,
      itemsHeight: 150
    });
    ThemeSupport23.ThemeSupport.instance().addEventListener(ThemeSupport23.ThemeChangeEvent.eventName, () => {
      const headers = [
        this.framesGroupStyle,
        this.screenshotsGroupStyle
      ];
      for (const header of headers) {
        header.color = ThemeSupport23.ThemeSupport.instance().getComputedValue("--sys-color-on-surface");
        header.backgroundColor = ThemeSupport23.ThemeSupport.instance().getComputedValue("--sys-color-cdt-base-container");
      }
    });
    Common17.Settings.Settings.instance().resolve(Workspace6.IgnoreListManager.skipStackFramesPatternSettingDescriptor).addChangeListener(this.#onIgnoreListChanged.bind(this));
    Common17.Settings.Settings.instance().resolve(Workspace6.IgnoreListManager.skipContentScriptsSettingDescriptor).addChangeListener(this.#onIgnoreListChanged.bind(this));
    Common17.Settings.Settings.instance().resolve(Workspace6.IgnoreListManager.automaticallyIgnoreListKnownThirdPartyScriptsSettingDescriptor).addChangeListener(this.#onIgnoreListChanged.bind(this));
    Common17.Settings.Settings.instance().resolve(Workspace6.IgnoreListManager.enableIgnoreListingSettingDescriptor).addChangeListener(this.#onIgnoreListChanged.bind(this));
    Common17.Settings.Settings.instance().resolve(Workspace6.IgnoreListManager.skipAnonymousScriptsSettingDescriptor).addChangeListener(this.#onIgnoreListChanged.bind(this));
  }
  connectImageCache() {
    if (this.#imageCacheConnected) {
      return;
    }
    this.#imageCacheConnected = true;
    Utils7.ImageCache.emitter.addEventListener("screenshot-loaded", this.#boundOnScreenshotLoaded);
  }
  disconnectImageCache() {
    if (!this.#imageCacheConnected) {
      return;
    }
    this.#imageCacheConnected = false;
    Utils7.ImageCache.emitter.removeEventListener("screenshot-loaded", this.#boundOnScreenshotLoaded);
  }
  handleTrackConfigurationChange(groups, indexesInVisualOrder) {
    if (!this.#persistedGroupConfigSetting) {
      return;
    }
    if (!this.parsedTrace) {
      return;
    }
    const persistedDataForTrace = buildPersistedConfig(groups, indexesInVisualOrder);
    this.#persistedGroupConfigSetting.set(persistedDataForTrace);
  }
  setPersistedGroupConfigSetting(setting) {
    this.#persistedGroupConfigSetting = setting;
  }
  hasTrackConfigurationMode() {
    return true;
  }
  getPossibleActions(entryIndex, groupIndex) {
    const data = this.timelineData();
    if (!data) {
      return;
    }
    const group = data.groups.at(groupIndex);
    if (!group || !group.expanded || !group.showStackContextMenu) {
      return;
    }
    return this.findPossibleContextMenuActions(entryIndex);
  }
  customizedContextMenu(mouseEvent, entryIndex, groupIndex) {
    const entry = this.eventByIndex(entryIndex);
    if (!entry) {
      return;
    }
    const possibleActions = this.getPossibleActions(entryIndex, groupIndex);
    const PERF_AI_ACTION_ID = "drjones.performance-panel-context";
    const perfAIEntryPointEnabled = Boolean(entry && this.parsedTrace && UI18.ActionRegistry.ActionRegistry.instance().hasAction(PERF_AI_ACTION_ID));
    if (!possibleActions && !perfAIEntryPointEnabled) {
      return;
    }
    const contextMenu = new UI18.ContextMenu.ContextMenu(mouseEvent);
    if (perfAIEntryPointEnabled && this.parsedTrace) {
      const callTree = AIAssistance3.AICallTree.AICallTree.fromEvent(entry, this.parsedTrace);
      if (callTree) {
        contextMenu.footerSection().appendAction(PERF_AI_ACTION_ID);
      }
    }
    if (!possibleActions) {
      return contextMenu;
    }
    const hideEntryOption = contextMenu.defaultSection().appendItem(i18nString26(UIStrings26.hideFunction), () => {
      this.modifyTree(PerfUI16.FlameChart.FilterAction.MERGE_FUNCTION, entryIndex);
    }, {
      disabled: !possibleActions?.[PerfUI16.FlameChart.FilterAction.MERGE_FUNCTION],
      jslogContext: "hide-function"
    });
    hideEntryOption.setAccelerator(UI18.KeyboardShortcut.Keys.H, [UI18.KeyboardShortcut.Modifiers.None]);
    hideEntryOption.setIsDevToolsPerformanceMenuItem(true);
    const hideChildrenOption = contextMenu.defaultSection().appendItem(i18nString26(UIStrings26.hideChildren), () => {
      this.modifyTree(PerfUI16.FlameChart.FilterAction.COLLAPSE_FUNCTION, entryIndex);
    }, {
      disabled: !possibleActions?.[PerfUI16.FlameChart.FilterAction.COLLAPSE_FUNCTION],
      jslogContext: "hide-children"
    });
    hideChildrenOption.setAccelerator(UI18.KeyboardShortcut.Keys.C, [UI18.KeyboardShortcut.Modifiers.None]);
    hideChildrenOption.setIsDevToolsPerformanceMenuItem(true);
    const hideRepeatingChildrenOption = contextMenu.defaultSection().appendItem(i18nString26(UIStrings26.hideRepeatingChildren), () => {
      this.modifyTree(PerfUI16.FlameChart.FilterAction.COLLAPSE_REPEATING_DESCENDANTS, entryIndex);
    }, {
      disabled: !possibleActions?.[PerfUI16.FlameChart.FilterAction.COLLAPSE_REPEATING_DESCENDANTS],
      jslogContext: "hide-repeating-children"
    });
    hideRepeatingChildrenOption.setAccelerator(UI18.KeyboardShortcut.Keys.R, [UI18.KeyboardShortcut.Modifiers.None]);
    hideRepeatingChildrenOption.setIsDevToolsPerformanceMenuItem(true);
    const resetChildrenOption = contextMenu.defaultSection().appendItem(i18nString26(UIStrings26.resetChildren), () => {
      this.modifyTree(PerfUI16.FlameChart.FilterAction.RESET_CHILDREN, entryIndex);
    }, {
      disabled: !possibleActions?.[PerfUI16.FlameChart.FilterAction.RESET_CHILDREN],
      jslogContext: "reset-children"
    });
    resetChildrenOption.setAccelerator(UI18.KeyboardShortcut.Keys.U, [UI18.KeyboardShortcut.Modifiers.None]);
    resetChildrenOption.setIsDevToolsPerformanceMenuItem(true);
    contextMenu.defaultSection().appendItem(i18nString26(UIStrings26.resetTrace), () => {
      this.modifyTree(PerfUI16.FlameChart.FilterAction.UNDO_ALL_ACTIONS, entryIndex);
    }, {
      disabled: !possibleActions?.[PerfUI16.FlameChart.FilterAction.UNDO_ALL_ACTIONS],
      jslogContext: "reset-trace"
    });
    if (!this.parsedTrace || Trace35.Types.Events.isLegacyTimelineFrame(entry)) {
      return contextMenu;
    }
    const url = SourceMapsResolver7.SourceMapsResolver.resolvedURLForEntry(
      this.parsedTrace,
      entry,
      Workspace6.Workspace.WorkspaceImpl.instance()
    );
    if (!url) {
      return contextMenu;
    }
    if (Utils7.IgnoreList.isIgnoreListedEntry(entry)) {
      contextMenu.defaultSection().appendItem(i18nString26(UIStrings26.removeScriptFromIgnoreList), () => {
        Workspace6.IgnoreListManager.IgnoreListManager.instance().unIgnoreListURL(url);
        this.#onIgnoreListChanged();
      }, {
        jslogContext: "remove-from-ignore-list"
      });
    } else {
      contextMenu.defaultSection().appendItem(i18nString26(UIStrings26.addScriptToIgnoreList), () => {
        Workspace6.IgnoreListManager.IgnoreListManager.instance().ignoreListURL(url);
        this.#onIgnoreListChanged();
      }, {
        jslogContext: "add-to-ignore-list"
      });
    }
    return contextMenu;
  }
  #onIgnoreListChanged() {
    this.timelineData(
      /* rebuild= */
      true
    );
    this.dispatchEventToListeners("DataChanged" /* DATA_CHANGED */);
  }
  modifyTree(action3, entryIndex) {
    const entry = this.entryData[entryIndex];
    ModificationsManager.activeManager()?.getEntriesFilter().applyFilterAction({ type: action3, entry });
    this.timelineData(true);
    this.buildFlowForInitiator(entryIndex);
    this.dispatchEventToListeners("DataChanged" /* DATA_CHANGED */);
  }
  findPossibleContextMenuActions(entryIndex) {
    const entry = this.entryData[entryIndex];
    return ModificationsManager.activeManager()?.getEntriesFilter().findPossibleActions(entry);
  }
  handleFlameChartTransformKeyboardEvent(event, entryIndex, groupIndex) {
    const possibleActions = this.getPossibleActions(entryIndex, groupIndex);
    if (!possibleActions) {
      return;
    }
    let handled = false;
    if (event.code === "KeyH" && possibleActions[PerfUI16.FlameChart.FilterAction.MERGE_FUNCTION]) {
      this.modifyTree(PerfUI16.FlameChart.FilterAction.MERGE_FUNCTION, entryIndex);
      handled = true;
    } else if (event.code === "KeyC" && possibleActions[PerfUI16.FlameChart.FilterAction.COLLAPSE_FUNCTION]) {
      this.modifyTree(PerfUI16.FlameChart.FilterAction.COLLAPSE_FUNCTION, entryIndex);
      handled = true;
    } else if (event.code === "KeyR" && possibleActions[PerfUI16.FlameChart.FilterAction.COLLAPSE_REPEATING_DESCENDANTS]) {
      this.modifyTree(PerfUI16.FlameChart.FilterAction.COLLAPSE_REPEATING_DESCENDANTS, entryIndex);
      handled = true;
    } else if (event.code === "KeyU") {
      this.modifyTree(PerfUI16.FlameChart.FilterAction.RESET_CHILDREN, entryIndex);
      handled = true;
    }
    if (handled) {
      event.consume(true);
    }
  }
  setModel(parsedTrace, entityMapper) {
    this.reset();
    this.parsedTrace = parsedTrace;
    const { traceBounds } = parsedTrace.data.Meta;
    const minTime = Trace35.Helpers.Timing.microToMilli(traceBounds.min);
    const maxTime = Trace35.Helpers.Timing.microToMilli(traceBounds.max);
    this.#minimumBoundary = minTime;
    this.timeSpan = minTime === maxTime ? 1e3 : maxTime - this.#minimumBoundary;
    this.#entityMapper = entityMapper;
  }
  /**
   * Instances and caches a CompatibilityTracksAppender using the
   * internal flame chart data and the trace parsed data coming from the
   * trace engine.
   * The model data must have been set to the data provider instance before
   * attempting to instance the CompatibilityTracksAppender.
   */
  compatibilityTracksAppenderInstance(forceNew = false) {
    if (!this.compatibilityTracksAppender || forceNew) {
      if (!this.parsedTrace) {
        throw new Error(
          "Attempted to instantiate a CompatibilityTracksAppender without having set the trace parse data first."
        );
      }
      this.#timelineData = this.#instantiateTimelineData();
      this.compatibilityTracksAppender = new CompatibilityTracksAppender(
        this.#timelineData,
        this.parsedTrace,
        this.entryData,
        this.entryTypeByLevel,
        this.#entityMapper
      );
    }
    return this.compatibilityTracksAppender;
  }
  #insertEventToEntryData(event) {
    this.entryData.push(event);
    return this.entryData.length - 1;
  }
  /**
   * Returns the instance of the timeline flame chart data, without
   * adding data to it. In case the timeline data hasn't been instanced
   * creates a new instance and returns it.
   */
  #instantiateTimelineData() {
    if (!this.#timelineData) {
      this.#timelineData = PerfUI16.FlameChart.FlameChartTimelineData.createEmpty();
    }
    return this.#timelineData;
  }
  /**
   * Builds the flame chart data whilst allowing for a custom filtering of track appenders.
   * This is ONLY to be used in test environments.
   */
  buildWithCustomTracksForTest(options) {
    const compatAppender = this.compatibilityTracksAppenderInstance();
    const appenders = compatAppender.allVisibleTrackAppenders();
    let visibleTrackIndexCounter = 0;
    for (const appender of appenders) {
      const trackName = appender instanceof ThreadAppender ? appender.trackName() : appender.appenderName;
      const shouldIncludeTrack = options?.filterTracks?.call(null, trackName, visibleTrackIndexCounter) ?? true;
      if (!shouldIncludeTrack) {
        continue;
      }
      const shouldExpandTrack = options?.expandTracks?.call(null, trackName, visibleTrackIndexCounter) ?? true;
      this.currentLevel = appender.appendTrackAtLevel(this.currentLevel, shouldExpandTrack);
      visibleTrackIndexCounter++;
    }
  }
  groupTreeEvents(group) {
    return this.compatibilityTracksAppender?.groupEventsForTreeView(group) ?? null;
  }
  mainFrameNavigationStartEvents() {
    if (!this.parsedTrace) {
      return [];
    }
    return this.parsedTrace.data.Meta.mainFrameNavigations;
  }
  entryTitle(entryIndex) {
    const entryType = this.#entryTypeForIndex(entryIndex);
    if (entryType === "Screenshot" /* SCREENSHOT */) {
      return "";
    }
    if (entryType === "TrackAppender" /* TRACK_APPENDER */) {
      const timelineData = this.#timelineData;
      const eventLevel = timelineData.entryLevels[entryIndex];
      const event = this.entryData[entryIndex];
      return this.compatibilityTracksAppender?.titleForEvent(event, eventLevel) || null;
    }
    let title = this.entryIndexToTitle[entryIndex];
    if (!title) {
      title = `Unexpected entryIndex ${entryIndex}`;
      console.error(title);
    }
    return title;
  }
  textColor(index) {
    const event = this.entryData[index];
    return Utils7.IgnoreList.isIgnoreListedEntry(event) ? "#888" : FlameChartStyle.textColor;
  }
  entryFont(_index) {
    return this.#font;
  }
  /**
   * Clear the cache and rebuild the timeline data This should be called
   * when the trace file is the same but we want to rebuild the timeline
   * data. Some possible example: when we hide/unhide an event, or the
   * ignore list is changed etc.
   */
  rebuildTimelineData() {
    this.currentLevel = 0;
    this.entryData = [];
    this.entryTypeByLevel = [];
    this.entryIndexToTitle = [];
    this.#eventIndexByEvent = /* @__PURE__ */ new WeakMap();
    if (this.#timelineData) {
      this.compatibilityTracksAppender?.setFlameChartDataAndEntryData(
        this.#timelineData,
        this.entryData,
        this.entryTypeByLevel
      );
      this.compatibilityTracksAppender?.threadAppenders().forEach(
        (threadAppender) => threadAppender.setHeaderAppended(false)
      );
    }
  }
  /**
   * Resets all per-trace data and caches while keeping cross-trace UI state
   * (such as `#persistedGroupConfigSetting`).
   */
  reset() {
    this.currentLevel = 0;
    this.entryData = [];
    this.entryTypeByLevel = [];
    this.entryIndexToTitle = [];
    this.#eventIndexByEvent = /* @__PURE__ */ new WeakMap();
    this.#minimumBoundary = 0;
    this.timeSpan = 0;
    this.compatibilityTracksAppender?.reset();
    this.compatibilityTracksAppender = null;
    this.#timelineData = null;
    this.parsedTrace = null;
    this.#entityMapper = null;
    this.#lastInitiatorEntryIndex = -1;
    this.#initiatorsCache.clear();
    this.lastSelection = null;
  }
  maxStackDepth() {
    return this.currentLevel;
  }
  /**
   * Builds the flame chart data using the tracks appender (which use
   * the new trace engine). The result built data is cached and returned.
   */
  timelineData(rebuild = false) {
    if (!rebuild && this.#timelineData && this.#timelineData.entryLevels.length !== 0) {
      return this.#timelineData;
    }
    this.#timelineData = PerfUI16.FlameChart.FlameChartTimelineData.createEmpty();
    if (rebuild) {
      this.rebuildTimelineData();
    }
    this.currentLevel = 0;
    if (this.parsedTrace) {
      this.compatibilityTracksAppender = this.compatibilityTracksAppenderInstance();
      if (this.parsedTrace.data.Meta.traceIsGeneric) {
        this.#processGenericTrace();
      } else {
        this.#processInspectorTrace();
      }
    }
    return this.#timelineData;
  }
  #processGenericTrace() {
    if (!this.compatibilityTracksAppender) {
      return;
    }
    const appendersByProcess = this.compatibilityTracksAppender.allThreadAppendersByProcess();
    for (const [pid, threadAppenders] of appendersByProcess) {
      const processGroupStyle = buildGroupStyle({ shareHeaderLine: false });
      const processName = this.parsedTrace?.data.Meta.processNames.get(pid)?.args.name || "Process";
      this.appendHeader(`${processName} (${pid})`, processGroupStyle, true, false);
      for (const appender of threadAppenders) {
        appender.setHeaderNestingLevel(1);
        this.currentLevel = appender.appendTrackAtLevel(this.currentLevel);
      }
    }
  }
  #processInspectorTrace() {
    this.#appendFramesAndScreenshotsTrack();
    const weight = (track) => {
      switch (track.appenderName) {
        case "Animations":
          return 0;
        case "Timings":
          return 1;
        case "Interactions":
          return 2;
        case "LayoutShifts":
          return 3;
        case "Extension":
          return 4;
        case "Thread":
          return 5;
        case "ServerTimings":
          return 6;
        case "GPU":
          return 7;
        case "Thread_AuctionWorklet":
          return 8;
        default:
          return 9;
      }
    };
    const allTrackAppenders = this.compatibilityTracksAppender ? this.compatibilityTracksAppender.allVisibleTrackAppenders() : [];
    allTrackAppenders.sort((a, b) => weight(a) - weight(b));
    for (const appender of allTrackAppenders) {
      if (!this.parsedTrace) {
        continue;
      }
      this.currentLevel = appender.appendTrackAtLevel(this.currentLevel);
      if (this.#timelineData && !this.#timelineData.selectedGroup) {
        if (appender instanceof ThreadAppender && (appender.threadType === Trace35.Handlers.Threads.ThreadType.MAIN_THREAD || appender.threadType === Trace35.Handlers.Threads.ThreadType.CPU_PROFILE)) {
          const group = this.compatibilityTracksAppender?.groupForAppender(appender);
          if (group) {
            this.#timelineData.selectedGroup = group;
          }
        }
      }
    }
    if (this.#timelineData?.selectedGroup) {
      this.#timelineData.selectedGroup.expanded = true;
    }
  }
  minimumBoundary() {
    return this.#minimumBoundary;
  }
  totalTime() {
    return this.timeSpan;
  }
  search(visibleWindow, filter) {
    const results = [];
    this.timelineData();
    for (let i = 0; i < this.entryData.length; ++i) {
      const entry = this.entryData[i];
      if (!entry) {
        continue;
      }
      if (Trace35.Types.Events.isLegacyTimelineFrame(entry)) {
        continue;
      }
      if (Trace35.Types.Events.isLegacyScreenshot(entry)) {
        continue;
      }
      if (!Trace35.Helpers.Timing.eventIsInBounds(entry, visibleWindow)) {
        continue;
      }
      if (!filter || filter.accept(entry, this.parsedTrace?.data || void 0)) {
        const startTimeMilli = Trace35.Helpers.Timing.microToMilli(entry.ts);
        results.push({ index: i, startTimeMilli, provider: "main" });
      }
    }
    return results;
  }
  getEntryTypeForLevel(level) {
    return this.entryTypeByLevel[level];
  }
  /**
   * The frames and screenshots track is special cased because it is rendered
   * differently to the rest of the tracks and not as a series of events. This
   * is why it is not done via the appender system; we track frames &
   * screenshots as a different EntryType to the TrackAppender entries,
   * because then when it comes to drawing we can decorate them differently.
   **/
  #appendFramesAndScreenshotsTrack() {
    if (this.entryData.length) {
      throw new Error("expected this.entryData to be empty");
    }
    if (!this.parsedTrace) {
      return;
    }
    const filmStrip = Trace35.Extras.FilmStrip.fromHandlerData(this.parsedTrace.data);
    const hasScreenshots = filmStrip.frames.length > 0;
    const hasFrames = this.parsedTrace.data.Frames.frames.length > 0;
    if (!hasFrames && !hasScreenshots) {
      return;
    }
    this.framesGroupStyle.collapsible = hasScreenshots ? PerfUI16.FlameChart.GroupCollapsibleState.ALWAYS : PerfUI16.FlameChart.GroupCollapsibleState.NEVER;
    const expanded = Root4.Runtime.Runtime.queryParam("flamechart-force-expand") === "frames";
    this.appendHeader(i18nString26(UIStrings26.frames), this.framesGroupStyle, false, expanded);
    this.entryTypeByLevel[this.currentLevel] = "Frame" /* FRAME */;
    for (const frame of this.parsedTrace.data.Frames.frames) {
      this.#appendFrame(frame);
    }
    ++this.currentLevel;
    if (!hasScreenshots) {
      return;
    }
    this.#appendScreenshots(filmStrip);
  }
  #appendScreenshots(filmStrip) {
    if (!this.#timelineData || !this.parsedTrace) {
      return;
    }
    this.appendHeader(
      "",
      this.screenshotsGroupStyle,
      false
      /* selectable */
    );
    this.entryTypeByLevel[this.currentLevel] = "Screenshot" /* SCREENSHOT */;
    const traceEnd = Trace35.Helpers.Timing.traceWindowMilliSeconds(this.parsedTrace.data.Meta.traceBounds).max;
    for (let i = 0; i < filmStrip.frames.length; ++i) {
      const currentFrame = filmStrip.frames[i];
      const nextFrame = filmStrip.frames[i + 1];
      const startTimeMillis = Trace35.Helpers.Timing.microToMilli(currentFrame.screenshotEvent.ts);
      const endTimeMillis = nextFrame ? Trace35.Helpers.Timing.microToMilli(nextFrame.screenshotEvent.ts) : traceEnd;
      const durationMillis = endTimeMillis - startTimeMillis;
      const index = this.#insertEventToEntryData(currentFrame.screenshotEvent);
      this.#timelineData.entryLevels.splice(index, 0, this.currentLevel);
      this.#timelineData.entryStartTimes.splice(index, 0, startTimeMillis);
      this.#timelineData.entryTotalTimes.splice(index, 0, durationMillis);
      this.entryIndexToTitle.splice(index, 0, "");
    }
    ++this.currentLevel;
  }
  #entryTypeForIndex(entryIndex) {
    const level = this.timelineData().entryLevels[entryIndex];
    return this.entryTypeByLevel[level];
  }
  preparePopoverElement(entryIndex) {
    let time = "";
    let title;
    let warningElements = [];
    let timeElementClassName = "popoverinfo-time";
    const additionalContent = [];
    const entryType = this.#entryTypeForIndex(entryIndex);
    if (entryType === "TrackAppender" /* TRACK_APPENDER */) {
      if (!this.compatibilityTracksAppender) {
        return null;
      }
      const event = this.entryData[entryIndex];
      const timelineData = this.#timelineData;
      const eventLevel = timelineData.entryLevels[entryIndex];
      const popoverInfo = this.compatibilityTracksAppender.popoverInfo(event, eventLevel);
      title = popoverInfo.title;
      time = popoverInfo.formattedTime;
      warningElements = popoverInfo.warningElements || warningElements;
      if (popoverInfo.additionalElements?.length) {
        additionalContent.push(...popoverInfo.additionalElements);
      }
      this.dispatchEventToListeners("FlameChartItemHovered" /* FLAME_CHART_ITEM_HOVERED */, event);
    } else if (entryType === "Frame" /* FRAME */) {
      const frame = this.entryData[entryIndex];
      time = i18n52.TimeUtilities.preciseMillisToString(Trace35.Helpers.Timing.microToMilli(frame.duration), 1);
      if (frame.idle) {
        title = i18nString26(UIStrings26.idleFrame);
      } else if (frame.dropped) {
        title = frame.isPartial ? i18nString26(UIStrings26.partiallyPresentedFrame) : i18nString26(UIStrings26.droppedFrame);
        timeElementClassName = "popoverinfo-warning";
      } else {
        title = i18nString26(UIStrings26.frame);
      }
    } else {
      this.dispatchEventToListeners("FlameChartItemHovered" /* FLAME_CHART_ITEM_HOVERED */, null);
      return null;
    }
    for (const warningElement of warningElements) {
      warningElement.classList.add("popoverinfo-warning");
    }
    return html16`
      <style>${timelineFlamechartPopover_css_default}</style>
      <div class="timeline-flamechart-popover">
        <span class=${timeElementClassName}>${time}</span>
        <span class="popoverinfo-title">${title}</span>
        ${warningElements}
        ${additionalContent.map((elem) => {
      const widget9 = UI18.Widget.Widget.get(elem);
      return widget9 ? html16`<div ${UI18.Widget.widget(UI18.Widget.WrapperWidget, { widget: widget9 })}></div>` : elem;
    })}
      </div>`;
  }
  preparePopoverForCollapsedArrow(entryIndex) {
    const entry = this.entryData[entryIndex];
    const hiddenEntriesAmount = ModificationsManager.activeManager()?.getEntriesFilter().findHiddenDescendantsAmount(entry);
    if (!hiddenEntriesAmount) {
      return null;
    }
    return html16`
      <style>${timelineFlamechartPopover_css_default}</style>
      <div class="timeline-flamechart-popover">
        <span class="popoverinfo-title">${hiddenEntriesAmount} hidden</span>
      </div>`;
  }
  getDrawOverride(entryIndex) {
    const entryType = this.#entryTypeForIndex(entryIndex);
    if (entryType !== "TrackAppender" /* TRACK_APPENDER */) {
      return;
    }
    const timelineData = this.#timelineData;
    const eventLevel = timelineData.entryLevels[entryIndex];
    const event = this.entryData[entryIndex];
    return this.compatibilityTracksAppender?.getDrawOverride(event, eventLevel);
  }
  #entryColorForFrame(entryIndex) {
    const frame = this.entryData[entryIndex];
    if (frame.idle) {
      return "white";
    }
    if (frame.dropped) {
      if (frame.isPartial) {
        return "#f0e442";
      }
      return "#f08080";
    }
    return "#d7f0d1";
  }
  entryColor(entryIndex) {
    const entryType = this.#entryTypeForIndex(entryIndex);
    if (entryType === "Frame" /* FRAME */) {
      return this.#entryColorForFrame(entryIndex);
    }
    if (entryType === "TrackAppender" /* TRACK_APPENDER */) {
      const timelineData = this.#timelineData;
      const eventLevel = timelineData.entryLevels[entryIndex];
      const event = this.entryData[entryIndex];
      return this.compatibilityTracksAppender?.colorForEvent(event, eventLevel) || "";
    }
    return "";
  }
  preparePatternCanvas() {
    const size = 17;
    const droppedFrameCanvas = new OffscreenCanvas(size, size);
    const partialFrameCanvas = new OffscreenCanvas(size, size);
    const ctx = droppedFrameCanvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) {
      throw new Error("Could not create 2d context");
    }
    ctx.translate(size * 0.5, size * 0.5);
    ctx.rotate(Math.PI * 0.25);
    ctx.translate(-size * 0.5, -size * 0.5);
    ctx.fillStyle = "rgb(255, 255, 255)";
    for (let x = -size; x < size * 2; x += 3) {
      ctx.fillRect(x, -size, 1, size * 3);
    }
    const droppedFramePattern = ctx.createPattern(droppedFrameCanvas, "repeat");
    const ctx2 = partialFrameCanvas.getContext("2d", { willReadFrequently: true });
    if (!ctx2) {
      throw new Error("Could not create 2d context");
    }
    ctx2.strokeStyle = "rgb(255, 255, 255)";
    ctx2.lineWidth = 2;
    ctx2.beginPath();
    ctx2.moveTo(17, 0);
    ctx2.lineTo(10, 7);
    ctx2.moveTo(8, 9);
    ctx2.lineTo(2, 15);
    ctx2.stroke();
    const partialFramePattern = ctx.createPattern(partialFrameCanvas, "repeat");
    return [droppedFramePattern, partialFramePattern];
  }
  drawFrame(entryIndex, context, barX, barY, barWidth, barHeight, transformColor) {
    const hPadding = 1;
    const frame = this.entryData[entryIndex];
    barX += hPadding;
    barWidth -= 2 * hPadding;
    context.fillStyle = transformColor(this.entryColor(entryIndex));
    if (frame.dropped) {
      context.fillRect(barX, barY, barWidth, barHeight);
      if (frame.isPartial) {
        context.fillStyle = this.partialFramePattern || context.fillStyle;
      } else {
        context.fillStyle = this.droppedFramePattern || context.fillStyle;
      }
    }
    context.fillRect(barX, barY, barWidth, barHeight);
    const frameDurationText = i18n52.TimeUtilities.preciseMillisToString(Trace35.Helpers.Timing.microToMilli(frame.duration), 1);
    const textWidth = context.measureText(frameDurationText).width;
    if (textWidth <= barWidth) {
      context.fillStyle = this.textColor(entryIndex);
      context.fillText(frameDurationText, barX + (barWidth - textWidth) / 2, barY + barHeight - 4);
    }
  }
  async drawScreenshot(entryIndex, context, barX, barY, barWidth, barHeight) {
    const screenshot = this.entryData[entryIndex];
    const image = Utils7.ImageCache.getOrQueue(screenshot);
    if (!image) {
      return;
    }
    const imageX = barX + 1;
    const imageY = barY + 1;
    const imageHeight = barHeight - 2;
    const scale = imageHeight / image.naturalHeight;
    const imageWidth = Math.floor(image.naturalWidth * scale);
    context.save();
    context.beginPath();
    context.rect(barX, barY, barWidth, barHeight);
    context.clip();
    context.drawImage(image, imageX, imageY, imageWidth, imageHeight);
    context.strokeStyle = "#ccc";
    context.strokeRect(imageX - 0.5, imageY - 0.5, Math.min(barWidth - 1, imageWidth + 1), imageHeight);
    context.restore();
  }
  decorateEntry(entryIndex, context, _text, barX, barY, barWidth, barHeight, _unclippedBarX, _timeToPixelRatio, transformColor) {
    const entryType = this.#entryTypeForIndex(entryIndex);
    if (entryType === "Frame" /* FRAME */) {
      this.drawFrame(entryIndex, context, barX, barY, barWidth, barHeight, transformColor);
      return true;
    }
    if (entryType === "Screenshot" /* SCREENSHOT */) {
      void this.drawScreenshot(entryIndex, context, barX, barY, barWidth, barHeight);
      return true;
    }
    return false;
  }
  forceDecoration(entryIndex) {
    const entryType = this.#entryTypeForIndex(entryIndex);
    if (entryType === "Frame" /* FRAME */) {
      return true;
    }
    if (entryType === "Screenshot" /* SCREENSHOT */) {
      return true;
    }
    const event = this.entryData[entryIndex];
    return Boolean(this.parsedTrace?.data.Warnings.perEvent.get(event));
  }
  appendHeader(title, style, selectable, expanded) {
    const group = { startLevel: this.currentLevel, name: title, style, selectable, expanded };
    this.#timelineData.groups.push(group);
    return group;
  }
  #appendFrame(frame) {
    const index = this.#insertEventToEntryData(frame);
    const durationMilliseconds = Trace35.Helpers.Timing.microToMilli(frame.duration);
    this.entryIndexToTitle.splice(index, 0, i18n52.TimeUtilities.millisToString(durationMilliseconds, true));
    if (!this.#timelineData) {
      return;
    }
    if (Array.isArray(this.#timelineData.entryLevels) && Array.isArray(this.#timelineData.entryTotalTimes) && Array.isArray(this.#timelineData.entryStartTimes)) {
      this.#timelineData.entryLevels.splice(index, 0, this.currentLevel);
      this.#timelineData.entryTotalTimes.splice(index, 0, durationMilliseconds);
      this.#timelineData.entryStartTimes.splice(index, 0, Trace35.Helpers.Timing.microToMilli(frame.startTime));
    } else {
      this.#timelineData.entryLevels[index] = this.currentLevel;
      this.#timelineData.entryTotalTimes[index] = durationMilliseconds;
      this.#timelineData.entryStartTimes[index] = Trace35.Helpers.Timing.microToMilli(frame.startTime);
    }
  }
  createSelection(entryIndex) {
    const entry = this.entryData[entryIndex];
    const timelineSelection = entry ? selectionFromEvent(entry) : null;
    if (timelineSelection) {
      this.lastSelection = new Selection(timelineSelection, entryIndex);
    }
    return timelineSelection;
  }
  formatValue(value, precision) {
    return i18n52.TimeUtilities.preciseMillisToString(value, precision);
  }
  groupForEvent(entryIndex) {
    if (!this.compatibilityTracksAppender) {
      return null;
    }
    const level = this.#timelineData?.entryLevels[entryIndex] ?? null;
    if (level === null) {
      return null;
    }
    const groupForLevel2 = this.compatibilityTracksAppender.groupForLevel(level);
    if (!groupForLevel2) {
      return null;
    }
    return groupForLevel2;
  }
  canJumpToEntry(_entryIndex) {
    return false;
  }
  entryIndexForSelection(selection) {
    if (!selection || selectionIsRange(selection) || Trace35.Types.Events.isNetworkTrackEntry(selection.event)) {
      return -1;
    }
    if (this.lastSelection && selectionsEqual(this.lastSelection.timelineSelection, selection)) {
      return this.lastSelection.entryIndex;
    }
    const index = this.entryData.indexOf(selection.event);
    if (index === -1) {
      if (this.#timelineData?.selectedGroup) {
        ModificationsManager.activeManager()?.getEntriesFilter().revealEntry(selection.event);
        this.timelineData(true);
      }
    }
    if (index !== -1) {
      this.lastSelection = new Selection(selection, index);
    }
    return index;
  }
  /**
   * Return the index for the given entry. Note that this method assumes that
   * timelineData() has been generated. If it hasn't, this method will return
   * null.
   */
  indexForEvent(targetEvent) {
    const fromCache = this.#eventIndexByEvent.get(targetEvent);
    if (typeof fromCache === "number") {
      return fromCache;
    }
    const index = this.entryData.indexOf(targetEvent);
    const result = index > -1 ? index : null;
    this.#eventIndexByEvent.set(targetEvent, result);
    return result;
  }
  /**
   * Build the data for initiators and initiated entries.
   * @param entryIndex
   * @returns if we should re-render the flame chart (canvas)
   */
  buildFlowForInitiator(entryIndex) {
    if (!this.parsedTrace || !this.compatibilityTracksAppender || !this.#timelineData) {
      return false;
    }
    if (this.#lastInitiatorEntryIndex === entryIndex) {
      return false;
    }
    this.#lastInitiatorEntryIndex = entryIndex;
    const previousInitiatorsDataLength = this.#timelineData.initiatorsData.length;
    if (entryIndex === -1) {
      if (this.#timelineData.initiatorsData.length === 0) {
        return false;
      }
      this.#timelineData.emptyInitiators();
      return true;
    }
    const entryType = this.#entryTypeForIndex(entryIndex);
    if (entryType !== "TrackAppender" /* TRACK_APPENDER */) {
      return false;
    }
    const cached = this.#initiatorsCache.get(entryIndex);
    if (cached) {
      this.#timelineData.initiatorsData = cached;
      return true;
    }
    const event = this.entryData[entryIndex];
    this.#timelineData.emptyInitiators();
    const hiddenEvents = ModificationsManager.activeManager()?.getEntriesFilter().invisibleEntries() ?? [];
    const expandableEntries = ModificationsManager.activeManager()?.getEntriesFilter().expandableEntries() ?? [];
    const initiatorsData = initiatorsDataToDraw(this.parsedTrace, event, hiddenEvents, expandableEntries);
    if (initiatorsData.length === 0) {
      this.#initiatorsCache.set(entryIndex, []);
    }
    if (previousInitiatorsDataLength === 0 && initiatorsData.length === 0) {
      return false;
    }
    for (const initiatorData of initiatorsData) {
      const eventIndex = this.indexForEvent(initiatorData.event);
      const initiatorIndex = this.indexForEvent(initiatorData.initiator);
      if (eventIndex === null || initiatorIndex === null) {
        continue;
      }
      this.#timelineData.initiatorsData.push({
        initiatorIndex,
        eventIndex,
        isInitiatorHidden: initiatorData.isInitiatorHidden,
        isEntryHidden: initiatorData.isEntryHidden
      });
    }
    this.#initiatorsCache.set(entryIndex, this.#timelineData.initiatorsData);
    return true;
  }
  eventByIndex(entryIndex) {
    if (entryIndex < 0) {
      return null;
    }
    const entryType = this.#entryTypeForIndex(entryIndex);
    if (entryType === "TrackAppender" /* TRACK_APPENDER */) {
      return this.entryData[entryIndex];
    }
    if (entryType === "Frame" /* FRAME */) {
      return this.entryData[entryIndex];
    }
    return null;
  }
};
var InstantEventVisibleDurationMs = Trace35.Types.Timing.Milli(1e-3);
var Events = /* @__PURE__ */ ((Events6) => {
  Events6["DATA_CHANGED"] = "DataChanged";
  Events6["FLAME_CHART_ITEM_HOVERED"] = "FlameChartItemHovered";
  return Events6;
})(Events || {});
var EntryType = /* @__PURE__ */ ((EntryType2) => {
  EntryType2["FRAME"] = "Frame";
  EntryType2["TRACK_APPENDER"] = "TrackAppender";
  EntryType2["SCREENSHOT"] = "Screenshot";
  return EntryType2;
})(EntryType || {});

// ../../front_end/panels/timeline/TimingsTrackAppender.ts
var TimingsTrackAppender_exports = {};
__export(TimingsTrackAppender_exports, {
  SORT_ORDER_PAGE_LOAD_MARKERS: () => SORT_ORDER_PAGE_LOAD_MARKERS2,
  TimingsTrackAppender: () => TimingsTrackAppender
});
import * as i18n54 from "../../core/i18n/i18n.js";
import * as Trace36 from "../../models/trace/trace.js";
import * as PerfUI17 from "../../ui/legacy/components/perf_ui/perf_ui.js";
import * as Extensions5 from "./extensions/extensions.js";
var UIStrings27 = {
  /**
   * @description Header for the timings track in the timeline flame chart of the Performance panel.
   */
  timings: "Timings"
};
var str_27 = i18n54.i18n.registerUIStrings("panels/timeline/TimingsTrackAppender.ts", UIStrings27);
var i18nString27 = i18n54.i18n.getLocalizedString.bind(void 0, str_27);
var SORT_ORDER_PAGE_LOAD_MARKERS2 = {
  [Trace36.Types.Events.Name.NAVIGATION_START]: 0,
  [Trace36.Types.Events.Name.SOFT_NAVIGATION_START]: 1,
  [Trace36.Types.Events.Name.MARK_FIRST_PAINT]: 2,
  [Trace36.Types.Events.Name.MARK_FCP]: 3,
  [Trace36.Types.Events.Name.MARK_SOFT_FCP]: 4,
  [Trace36.Types.Events.Name.MARK_DOM_CONTENT]: 5,
  [Trace36.Types.Events.Name.MARK_LOAD]: 6,
  [Trace36.Types.Events.Name.MARK_LCP_CANDIDATE]: 7,
  [Trace36.Types.Events.Name.MARK_LCP_CANDIDATE_FOR_SOFT_NAVIGATION]: 8
};
var TimingsTrackAppender = class {
  appenderName = "Timings";
  #colorGenerator;
  #compatibilityBuilder;
  #parsedTrace;
  #extensionMarkers;
  constructor(compatibilityBuilder, parsedTrace, colorGenerator2) {
    this.#compatibilityBuilder = compatibilityBuilder;
    this.#colorGenerator = colorGenerator2;
    this.#parsedTrace = parsedTrace;
    const extensionDataEnabled = TimelinePanel.extensionDataVisibilitySetting().get();
    this.#extensionMarkers = extensionDataEnabled ? this.#parsedTrace.data.ExtensionTraceData.extensionMarkers : [];
  }
  /**
   * Appends into the flame chart data the data corresponding to the
   * timings track.
   * @param trackStartLevel the horizontal level of the flame chart events where
   * the track's events will start being appended.
   * @param expanded whether the track should be rendered expanded.
   * @returns the first available level to append more data after having
   * appended the track's events.
   */
  appendTrackAtLevel(trackStartLevel, expanded) {
    const extensionMarkersAreEmpty = this.#extensionMarkers.length === 0;
    const performanceMarks = this.#parsedTrace.data.UserTimings.performanceMarks.filter(
      (m) => !Trace36.Handlers.ModelHandlers.ExtensionTraceData.extensionDataInPerformanceTiming(m).devtoolsObj
    );
    const performanceMeasures = this.#parsedTrace.data.UserTimings.performanceMeasures.filter(
      (m) => !Trace36.Handlers.ModelHandlers.ExtensionTraceData.extensionDataInPerformanceTiming(m).devtoolsObj
    );
    const timestampEvents = this.#parsedTrace.data.UserTimings.timestampEvents.filter(
      (timeStamp) => !Trace36.Handlers.ModelHandlers.ExtensionTraceData.extensionDataInConsoleTimeStamp(timeStamp).devtoolsObj
    );
    const consoleTimings = this.#parsedTrace.data.UserTimings.consoleTimings;
    const allTimings = [...performanceMeasures, ...consoleTimings, ...timestampEvents, ...performanceMarks].sort(
      (a, b) => a.ts - b.ts
    );
    if (extensionMarkersAreEmpty && allTimings.length === 0) {
      return trackStartLevel;
    }
    this.#appendTrackHeaderAtLevel(trackStartLevel, expanded);
    const newLevel = this.#appendExtensionsAtLevel(trackStartLevel);
    return this.#compatibilityBuilder.appendEventsAtLevel(allTimings, newLevel, this);
  }
  /**
   * Adds into the flame chart data the header corresponding to the
   * timings track. A header is added in the shape of a group in the
   * flame chart data. A group has a predefined style and a reference
   * to the definition of the legacy track (which should be removed
   * in the future).
   * @param currentLevel the flame chart level at which the header is
   * appended.
   */
  #appendTrackHeaderAtLevel(currentLevel, expanded) {
    const trackIsCollapsible = this.#parsedTrace.data.UserTimings.performanceMeasures.length > 0;
    const style = buildGroupStyle({
      useFirstLineForOverview: true,
      collapsible: trackIsCollapsible ? PerfUI17.FlameChart.GroupCollapsibleState.IF_MULTI_ROW : PerfUI17.FlameChart.GroupCollapsibleState.NEVER
    });
    const group = buildTrackHeader(
      "timings" /* TIMINGS */,
      currentLevel,
      i18nString27(UIStrings27.timings),
      style,
      /* selectable= */
      true,
      expanded
    );
    this.#compatibilityBuilder.registerTrackForGroup(group, this);
  }
  /**
   * Adds into the flame chart data the ExtensionMarkers.
   * @param currentLevel the flame chart level from which markers will
   * be appended.
   * @returns the next level after the last occupied by the appended
   * extension markers (the first available level to append more data).
   */
  #appendExtensionsAtLevel(currentLevel) {
    const markers = this.#extensionMarkers.toSorted((m1, m2) => m1.ts - m2.ts);
    if (markers.length === 0) {
      return currentLevel;
    }
    for (const marker of markers) {
      const index = this.#compatibilityBuilder.appendEventAtLevel(marker, currentLevel, this);
      this.#compatibilityBuilder.getFlameChartTimelineData().entryTotalTimes[index] = Number.NaN;
    }
    const minTimeMs = Trace36.Helpers.Timing.microToMilli(this.#parsedTrace.data.Meta.traceBounds.min);
    const flameChartMarkers = markers.map((marker) => {
      const startTimeMs = Trace36.Helpers.Timing.microToMilli(marker.ts);
      const style = this.markerStyleForExtensionMarker(marker);
      return new TimelineFlameChartMarker(startTimeMs, startTimeMs - minTimeMs, style);
    });
    this.#compatibilityBuilder.getFlameChartTimelineData().markers.push(...flameChartMarkers);
    return ++currentLevel;
  }
  /*
    ------------------------------------------------------------------------------------
     The following methods  are invoked by the flame chart renderer to query features about
     events on rendering.
    ------------------------------------------------------------------------------------
  */
  /**
   * Gets the style for a page load marker event.
   * TODO(paulirish): Unify with trace/Styles.ts markerDetailsForEvent. Currently only color is read, the rest is ignored.
   */
  markerStyleForPageLoadEvent(markerEvent) {
    const tallMarkerDashStyle = [6, 4];
    let title = "";
    let color = "grey";
    if (Trace36.Types.Events.isMarkDOMContent(markerEvent)) {
      color = "#0867CB";
      title = Trace36.Handlers.ModelHandlers.PageLoadMetrics.MetricName.DCL;
    }
    if (Trace36.Types.Events.isMarkLoad(markerEvent)) {
      color = "#B31412";
      title = Trace36.Handlers.ModelHandlers.PageLoadMetrics.MetricName.L;
    }
    if (Trace36.Types.Events.isFirstPaint(markerEvent)) {
      color = "#228847";
      title = Trace36.Handlers.ModelHandlers.PageLoadMetrics.MetricName.FP;
    }
    if (Trace36.Types.Events.isFirstContentfulPaint(markerEvent)) {
      color = "#1A6937";
      title = Trace36.Handlers.ModelHandlers.PageLoadMetrics.MetricName.FCP;
    }
    if (Trace36.Types.Events.isAnyLargestContentfulPaintCandidate(markerEvent)) {
      color = "#1A3422";
      title = Trace36.Handlers.ModelHandlers.PageLoadMetrics.MetricName.LCP;
    }
    if (Trace36.Types.Events.isNavigationStart(markerEvent)) {
      color = "#FF9800";
      title = "";
    }
    return {
      title,
      dashStyle: tallMarkerDashStyle,
      lineWidth: 0.5,
      color,
      tall: true,
      lowPriority: false
    };
  }
  markerStyleForExtensionMarker(markerEvent) {
    const tallMarkerDashStyle = [6, 4];
    const title = markerEvent.name;
    const color = Extensions5.ExtensionUI.extensionEntryColor(markerEvent);
    return {
      title,
      dashStyle: tallMarkerDashStyle,
      lineWidth: 0.5,
      color,
      tall: true,
      lowPriority: false
    };
  }
  /**
   * Gets the color an event added by this appender should be rendered with.
   */
  colorForEvent(event) {
    if (Trace36.Types.Events.eventIsPageLoadEvent(event)) {
      return this.markerStyleForPageLoadEvent(event).color;
    }
    if (Trace36.Types.Extensions.isSyntheticExtensionEntry(event)) {
      return Extensions5.ExtensionUI.extensionEntryColor(event);
    }
    return this.#colorGenerator.colorForID(event.name);
  }
  /**
   * Gets the title an event added by this appender should be rendered with.
   */
  titleForEvent(event) {
    const metricsHandler = Trace36.Handlers.ModelHandlers.PageLoadMetrics;
    if (Trace36.Types.Events.eventIsPageLoadEvent(event)) {
      switch (event.name) {
        case "MarkDOMContent":
          return metricsHandler.MetricName.DCL;
        case "MarkLoad":
          return metricsHandler.MetricName.L;
        case "firstContentfulPaint":
          return metricsHandler.MetricName.FCP;
        case "firstPaint":
          return metricsHandler.MetricName.FP;
        case "largestContentfulPaint::Candidate":
          return metricsHandler.MetricName.LCP;
        case "navigationStart":
          return "";
        default:
          return event.name;
      }
    }
    if (Trace36.Types.Events.isConsoleTimeStamp(event)) {
      return `TimeStamp: ${event.args.data?.message ?? "(name unknown)"}`;
    }
    if (Trace36.Types.Events.isPerformanceMark(event)) {
      return `[mark]: ${event.name}`;
    }
    return event.name;
  }
  setPopoverInfo(event, info) {
    const isExtensibilityMarker = Trace36.Types.Extensions.isSyntheticExtensionEntry(event) && Trace36.Types.Extensions.isExtensionPayloadMarker(event.devtoolsObj);
    if (isExtensibilityMarker) {
      info.title = event.devtoolsObj.tooltipText || event.name;
    }
    if (Trace36.Types.Events.isMarkerEvent(event) || Trace36.Types.Events.isPerformanceMark(event) || Trace36.Types.Events.isConsoleTimeStamp(event) || isExtensibilityMarker) {
      const timeOfEvent = Trace36.Helpers.Timing.timeStampForEventAdjustedByClosestNavigation(
        event,
        this.#parsedTrace.data.Meta.traceBounds,
        this.#parsedTrace.data.Meta.navigationsByNavigationId,
        this.#parsedTrace.data.Meta.softNavigationsById,
        this.#parsedTrace.data.Meta.navigationsByFrameId
      );
      info.formattedTime = getDurationString(timeOfEvent);
    }
  }
};

// ../../front_end/panels/timeline/CompatibilityTracksAppender.ts
import * as TimelineUtils from "./utils/utils.js";
function renderPopoverUrl(input, _output, target) {
  render14(
    html17`<div><span class="popoverinfo-url-path">${input.path}</span><span class="popoverinfo-url-origin">(${input.originWithEntity})</span></div>`,
    target
  );
}
function entryIsVisibleInTimeline(entry, parsedTrace) {
  if (parsedTrace?.data.Meta.traceIsGeneric) {
    return true;
  }
  if (Trace37.Types.Events.isUpdateCounters(entry)) {
    return true;
  }
  if (Trace37.Types.Events.isSchedulePostMessage(entry) || Trace37.Types.Events.isHandlePostMessage(entry)) {
    return true;
  }
  if (Trace37.Types.Extensions.isSyntheticExtensionEntry(entry)) {
    return true;
  }
  const eventStyle = Trace37.Styles.getEventStyle(entry.name);
  const eventIsTiming = Trace37.Types.Events.isConsoleTime(entry) || Trace37.Types.Events.isPerformanceMeasure(entry) || Trace37.Types.Events.isPerformanceMark(entry) || Trace37.Types.Events.isConsoleTimeStamp(entry);
  return eventStyle && !eventStyle.hidden || eventIsTiming;
}
var HIDDEN_THREAD_NAMES = /* @__PURE__ */ new Set(["Chrome_ChildIOThread", "Compositor", "GpuMemoryThread", "PerfettoTrace"]);
var TrackNames = [
  "Animations",
  "Timings",
  "Interactions",
  "GPU",
  "LayoutShifts",
  "Thread",
  "Thread_AuctionWorklet",
  "Extension",
  "ServerTimings"
];
var VisualLoggingTrackName = /* @__PURE__ */ ((VisualLoggingTrackName2) => {
  VisualLoggingTrackName2["ANIMATIONS"] = "animations";
  VisualLoggingTrackName2["TIMINGS"] = "timings";
  VisualLoggingTrackName2["INTERACTIONS"] = "interactions";
  VisualLoggingTrackName2["GPU"] = "gpu";
  VisualLoggingTrackName2["LAYOUT_SHIFTS"] = "layout-shifts";
  VisualLoggingTrackName2["SERVER_TIMINGS"] = "server.timings";
  VisualLoggingTrackName2["THREAD_CPU_PROFILE"] = "thread.cpu-profile";
  VisualLoggingTrackName2["THREAD_MAIN"] = "thread.main";
  VisualLoggingTrackName2["THREAD_FRAME"] = "thread.frame";
  VisualLoggingTrackName2["THREAD_WORKER"] = "thread.worker";
  VisualLoggingTrackName2["THREAD_RASTERIZER"] = "thread.rasterizer";
  VisualLoggingTrackName2["THREAD_POOL"] = "thread.pool";
  VisualLoggingTrackName2["THREAD_OTHER"] = "thread.other";
  VisualLoggingTrackName2["EXTENSION"] = "extension";
  VisualLoggingTrackName2["ANGULAR_TRACK"] = "angular-track";
  VisualLoggingTrackName2["NETWORK"] = "network";
  return VisualLoggingTrackName2;
})(VisualLoggingTrackName || {});
var CompatibilityTracksAppender = class {
  #trackForLevel = /* @__PURE__ */ new Map();
  #trackForGroup = /* @__PURE__ */ new Map();
  #eventsForTrack = /* @__PURE__ */ new Map();
  #trackEventsForTreeview = /* @__PURE__ */ new Map();
  #flameChartData;
  #parsedTrace;
  #entryData;
  #colorGenerator;
  #allTrackAppenders = [];
  #visibleTrackNames = /* @__PURE__ */ new Set([...TrackNames]);
  #legacyEntryTypeByLevel;
  #timingsTrackAppender;
  #animationsTrackAppender;
  #interactionsTrackAppender;
  #gpuTrackAppender;
  #layoutShiftsTrackAppender;
  #threadAppenders = [];
  #entityMapper;
  #view;
  /**
   * @param flameChartData the data used by the flame chart renderer on
   * which the track data will be appended.
   * @param parsedTrace the trace parsing engines output.
   * @param entryData the array containing all event to be rendered in
   * the flamechart.
   * @param legacyEntryTypeByLevel an array containing the type of
   * each entry in the entryData array. Indexed by the position the
   * corresponding entry occupies in the entryData array. This reference
   * is needed only for compatibility with the legacy flamechart
   * architecture and should be removed once all tracks use the new
   * system.
   * @param entityMapper 3P entity data for the trace.
   * @param view function to render popover url content.
   */
  constructor(flameChartData, parsedTrace, entryData, legacyEntryTypeByLevel, entityMapper, view = renderPopoverUrl) {
    this.#flameChartData = flameChartData;
    this.#parsedTrace = parsedTrace;
    this.#entityMapper = entityMapper;
    this.#entryData = entryData;
    this.#view = view;
    this.#colorGenerator = new Common18.Color.Generator(
      /* hueSpace= */
      { min: 30, max: 55 },
      /* satSpace= */
      { min: 70, max: 100, count: 6 },
      /* lightnessSpace= */
      50,
      /* alphaSpace= */
      0.7
    );
    this.#legacyEntryTypeByLevel = legacyEntryTypeByLevel;
    this.#timingsTrackAppender = new TimingsTrackAppender(this, this.#parsedTrace, this.#colorGenerator);
    this.#allTrackAppenders.push(this.#timingsTrackAppender);
    this.#interactionsTrackAppender = new InteractionsTrackAppender(this, this.#parsedTrace, this.#colorGenerator);
    this.#allTrackAppenders.push(this.#interactionsTrackAppender);
    this.#animationsTrackAppender = new AnimationsTrackAppender(this, this.#parsedTrace);
    this.#allTrackAppenders.push(this.#animationsTrackAppender);
    this.#gpuTrackAppender = new GPUTrackAppender(this, this.#parsedTrace);
    this.#allTrackAppenders.push(this.#gpuTrackAppender);
    this.#layoutShiftsTrackAppender = new LayoutShiftsTrackAppender(this, this.#parsedTrace);
    this.#allTrackAppenders.push(this.#layoutShiftsTrackAppender);
    this.#addThreadAppenders();
    this.#addExtensionAppenders();
    ThemeSupport25.ThemeSupport.instance().addEventListener(ThemeSupport25.ThemeChangeEvent.eventName, this.#onThemeChange);
  }
  reset() {
    ThemeSupport25.ThemeSupport.instance().removeEventListener(
      ThemeSupport25.ThemeChangeEvent.eventName,
      this.#onThemeChange
    );
  }
  setFlameChartDataAndEntryData(flameChartData, entryData, legacyEntryTypeByLevel) {
    this.#trackForGroup.clear();
    this.#trackForLevel.clear();
    this.#eventsForTrack.clear();
    this.#trackEventsForTreeview.clear();
    this.#flameChartData = flameChartData;
    this.#entryData = entryData;
    this.#legacyEntryTypeByLevel = legacyEntryTypeByLevel;
  }
  getFlameChartTimelineData() {
    return this.#flameChartData;
  }
  #onThemeChange = () => {
    for (const group of this.#flameChartData.groups) {
      group.style.color = ThemeSupport25.ThemeSupport.instance().getComputedValue("--sys-color-on-surface");
      group.style.backgroundColor = ThemeSupport25.ThemeSupport.instance().getComputedValue("--sys-color-cdt-base-container");
    }
  };
  #addExtensionAppenders() {
    if (!TimelinePanel.extensionDataVisibilitySetting().get()) {
      return;
    }
    const tracks = this.#parsedTrace.data.ExtensionTraceData.extensionTrackData;
    for (const trackData of tracks) {
      this.#allTrackAppenders.push(new ExtensionTrackAppender(this, trackData));
    }
  }
  #addThreadAppenders() {
    const threadTrackOrder = (appender) => {
      switch (appender.threadType) {
        case Trace37.Handlers.Threads.ThreadType.MAIN_THREAD: {
          if (appender.isOnMainFrame) {
            const url = appender.getUrl();
            if (url.startsWith("about:") || url.startsWith("chrome:")) {
              return 2;
            }
            return 0;
          }
          return 1;
        }
        case Trace37.Handlers.Threads.ThreadType.WORKER:
          return 3;
        case Trace37.Handlers.Threads.ThreadType.RASTERIZER:
          return 4;
        case Trace37.Handlers.Threads.ThreadType.THREAD_POOL:
          return 5;
        case Trace37.Handlers.Threads.ThreadType.OTHER:
          return 7;
        default:
          return 8;
      }
    };
    const threads = Trace37.Handlers.Threads.threadsInTrace(this.#parsedTrace.data);
    const showAllEvents = Common18.Settings.Settings.instance().resolve(SettingsUI5.TimelineSettings.timelineShowAllEventsSettingDescriptor).get();
    for (const { pid, tid, name, type, entries, tree } of threads) {
      if (this.#parsedTrace.data.Meta.traceIsGeneric) {
        this.#threadAppenders.push(new ThreadAppender(
          this,
          this.#parsedTrace,
          pid,
          tid,
          name,
          Trace37.Handlers.Threads.ThreadType.OTHER,
          entries,
          tree
        ));
        continue;
      }
      if (name && HIDDEN_THREAD_NAMES.has(name) && !showAllEvents) {
        continue;
      }
      this.#threadAppenders.push(new ThreadAppender(this, this.#parsedTrace, pid, tid, name, type, entries, tree));
    }
    this.#threadAppenders.sort(
      (a, b) => threadTrackOrder(a) - threadTrackOrder(b) || b.getEntries().length - a.getEntries().length
    );
    this.#allTrackAppenders.push(...this.#threadAppenders);
  }
  timingsTrackAppender() {
    return this.#timingsTrackAppender;
  }
  animationsTrackAppender() {
    return this.#animationsTrackAppender;
  }
  interactionsTrackAppender() {
    return this.#interactionsTrackAppender;
  }
  gpuTrackAppender() {
    return this.#gpuTrackAppender;
  }
  layoutShiftsTrackAppender() {
    return this.#layoutShiftsTrackAppender;
  }
  threadAppenders() {
    return this.#threadAppenders;
  }
  eventsInTrack(trackAppender) {
    const cachedData = this.#eventsForTrack.get(trackAppender);
    if (cachedData) {
      return cachedData;
    }
    let trackStartLevel = null;
    let trackEndLevel = null;
    for (const [level, track] of this.#trackForLevel) {
      if (track !== trackAppender) {
        continue;
      }
      if (trackStartLevel === null) {
        trackStartLevel = level;
      }
      trackEndLevel = level;
    }
    if (trackStartLevel === null || trackEndLevel === null) {
      throw new Error(`Could not find events for track: ${trackAppender}`);
    }
    const entryLevels = this.#flameChartData.entryLevels;
    const events = [];
    for (let i = 0; i < entryLevels.length; i++) {
      if (trackStartLevel <= entryLevels[i] && entryLevels[i] <= trackEndLevel) {
        events.push(this.#entryData[i]);
      }
    }
    events.sort((a, b) => a.ts - b.ts);
    this.#eventsForTrack.set(trackAppender, events);
    return events;
  }
  /**
   * Gets the events to be shown in the tree views of the details pane
   * (Bottom-up, Call tree, etc.). These are the events from the track
   * that can be arranged in a tree shape.
   */
  eventsForTreeView(trackAppender) {
    const cachedData = this.#trackEventsForTreeview.get(trackAppender);
    if (cachedData) {
      return cachedData;
    }
    let trackEvents = this.eventsInTrack(trackAppender);
    if (!Trace37.Helpers.TreeHelpers.canBuildTreesFromEvents(trackEvents)) {
      trackEvents = trackEvents.filter((e) => !Trace37.Types.Events.isPhaseAsync(e.ph));
    }
    this.#trackEventsForTreeview.set(trackAppender, trackEvents);
    return trackEvents;
  }
  /**
   * Caches the track appender that owns a flame chart group. FlameChart
   * groups are created for each track in the timeline. When an user
   * selects a track in the UI, the track's group is passed to the model
   * layer to inform about the selection.
   */
  registerTrackForGroup(group, appender) {
    this.#flameChartData.groups.push(group);
    this.#trackForGroup.set(group, appender);
  }
  /**
   * Returns number of tracks of given type already appended.
   * Used to name the "Raster Thread 6" tracks, etc
   */
  getCurrentTrackCountForThreadType(threadType) {
    return this.#threadAppenders.filter((appender) => appender.threadType === threadType && appender.headerAppended()).length;
  }
  /**
   * Looks up a FlameChart group for a given appender.
   */
  groupForAppender(targetAppender) {
    let foundGroup = null;
    for (const [group, appender] of this.#trackForGroup) {
      if (appender === targetAppender) {
        foundGroup = group;
        break;
      }
    }
    return foundGroup;
  }
  /**
   * Given a FlameChart group, gets the events to be shown in the tree
   * views if that group was registered by the appender system.
   */
  groupEventsForTreeView(group) {
    const track = this.#trackForGroup.get(group);
    if (!track) {
      return null;
    }
    return this.eventsForTreeView(track);
  }
  groupForLevel(level) {
    const appenderForLevel = this.#trackForLevel.get(level);
    if (!appenderForLevel) {
      return null;
    }
    return this.groupForAppender(appenderForLevel);
  }
  /**
   * Adds an event to the flame chart data at a defined level.
   * @param event the event to be appended,
   * @param level the level to append the event,
   * @param appender the track which the event belongs to.
   * @returns the index of the event in all events to be rendered in the flamechart.
   */
  appendEventAtLevel(event, level, appender) {
    this.#trackForLevel.set(level, appender);
    const index = this.#entryData.length;
    this.#entryData.push(event);
    this.#legacyEntryTypeByLevel[level] = "TrackAppender" /* TRACK_APPENDER */;
    this.#flameChartData.entryLevels[index] = level;
    this.#flameChartData.entryStartTimes[index] = Trace37.Helpers.Timing.microToMilli(event.ts);
    const dur = event.dur || Trace37.Helpers.Timing.milliToMicro(InstantEventVisibleDurationMs);
    this.#flameChartData.entryTotalTimes[index] = Trace37.Helpers.Timing.microToMilli(dur);
    return index;
  }
  /**
   * Adds into the flame chart data a list of trace events.
   * @param events the trace events that will be appended to the flame chart.
   * The events should be taken straight from the trace handlers. The handlers
   * should sort the events by start time, and the parent event is before the
   * child.
   * @param trackStartLevel the flame chart level from which the events will
   * be appended.
   * @param appender the track that the trace events belong to.
   * @param eventAppendedCallback an optional function called after the
   * event has been added to the timeline data. This allows the caller
   * to know f.e. the position of the event in the entry data. Use this
   * hook to customize the data after it has been appended, f.e. to add
   * decorations to a set of the entries.
   * @returns the next level after the last occupied by the appended these
   * trace events (the first available level to append next track).
   */
  appendEventsAtLevel(events, trackStartLevel, appender, eventAppendedCallback) {
    if (Host3.InspectorFrontendHost.isUnderTest()) {
      Platform17.ArrayUtilities.assertArrayIsSorted(events, (a, b) => a.ts - b.ts);
    }
    const lastTimestampByLevel = [];
    for (let i = 0; i < events.length; ++i) {
      const event = events[i];
      if (!entryIsVisibleInTimeline(event, this.#parsedTrace)) {
        continue;
      }
      const level = getEventLevel(event, lastTimestampByLevel);
      const index = this.appendEventAtLevel(event, trackStartLevel + level, appender);
      eventAppendedCallback?.(event, index);
    }
    this.#legacyEntryTypeByLevel.length = trackStartLevel + lastTimestampByLevel.length;
    this.#legacyEntryTypeByLevel.fill("TrackAppender" /* TRACK_APPENDER */, trackStartLevel);
    return trackStartLevel + lastTimestampByLevel.length;
  }
  /**
   * Gets the all track appenders that have been set to be visible.
   */
  allVisibleTrackAppenders() {
    return this.#allTrackAppenders.filter((track) => this.#visibleTrackNames.has(track.appenderName));
  }
  allThreadAppendersByProcess() {
    const appenders = this.allVisibleTrackAppenders();
    const result = /* @__PURE__ */ new Map();
    for (const appender of appenders) {
      if (!(appender instanceof ThreadAppender)) {
        continue;
      }
      const existing = result.get(appender.processId()) ?? [];
      existing.push(appender);
      result.set(appender.processId(), existing);
    }
    return result;
  }
  getDrawOverride(event, level) {
    const track = this.#trackForLevel.get(level);
    if (!track) {
      throw new Error("Track not found for level");
    }
    return track.getDrawOverride?.(event);
  }
  /**
   * Returns the color an event is shown with in the timeline.
   */
  colorForEvent(event, level) {
    const track = this.#trackForLevel.get(level);
    if (!track) {
      throw new Error("Track not found for level");
    }
    return track.colorForEvent(event);
  }
  /**
   * Returns the title an event is shown with in the timeline.
   */
  titleForEvent(event, level) {
    const track = this.#trackForLevel.get(level);
    if (!track) {
      throw new Error("Track not found for level");
    }
    if (track.titleForEvent) {
      return track.titleForEvent(event);
    }
    return Trace37.Name.forEntry(event, this.#parsedTrace);
  }
  /**
   * Returns the info shown when an event in the timeline is hovered.
   */
  popoverInfo(event, level) {
    const track = this.#trackForLevel.get(level);
    if (!track) {
      throw new Error("Track not found for level");
    }
    const info = {
      title: this.titleForEvent(event, level),
      formattedTime: getDurationString(event.dur),
      warningElements: TimelineComponents7.DetailsView.buildWarningElementsForEvent(event, this.#parsedTrace),
      additionalElements: [],
      url: null
    };
    if (track.setPopoverInfo) {
      track.setPopoverInfo(event, info);
    }
    const url = URL.parse(info.url ?? SourceMapsResolver9.SourceMapsResolver.resolvedURLForEntry(
      this.#parsedTrace,
      event,
      Workspace8.Workspace.WorkspaceImpl.instance()
    ) ?? "");
    if (url) {
      const MAX_PATH_LENGTH = 45;
      const path = Platform17.StringUtilities.trimMiddle(url.href.replace(url.origin, ""), MAX_PATH_LENGTH);
      const entity = this.#entityMapper ? this.#entityMapper.entityForEvent(event) : null;
      const originWithEntity = TimelineUtils.Helpers.formatOriginWithEntity(url, entity);
      const fragment = document.createDocumentFragment();
      this.#view({ path, originWithEntity }, void 0, fragment);
      const urlElement = fragment.firstElementChild;
      if (urlElement instanceof HTMLElement) {
        info.additionalElements.push(urlElement);
      }
    }
    return info;
  }
};

// ../../front_end/panels/timeline/AnimationsTrackAppender.ts
var UIStrings28 = {
  /**
   * @description Header for the animations track in the timeline flame chart of the Performance panel.
   */
  animations: "Animations"
};
var str_28 = i18n56.i18n.registerUIStrings("panels/timeline/AnimationsTrackAppender.ts", UIStrings28);
var i18nString28 = i18n56.i18n.getLocalizedString.bind(void 0, str_28);
var AnimationsTrackAppender = class {
  appenderName = "Animations";
  #compatibilityBuilder;
  #parsedTrace;
  #eventAppendedCallback = this.#eventAppendedCallbackFunction.bind(this);
  constructor(compatibilityBuilder, parsedTrace) {
    this.#compatibilityBuilder = compatibilityBuilder;
    this.#parsedTrace = parsedTrace;
  }
  appendTrackAtLevel(trackStartLevel, expanded) {
    const animations = this.#parsedTrace.data.Animations.animations;
    if (animations.length === 0) {
      return trackStartLevel;
    }
    this.#appendTrackHeaderAtLevel(trackStartLevel, expanded);
    return this.#compatibilityBuilder.appendEventsAtLevel(
      animations,
      trackStartLevel,
      this,
      this.#eventAppendedCallback
    );
  }
  #appendTrackHeaderAtLevel(currentLevel, expanded) {
    const style = buildGroupStyle({
      useFirstLineForOverview: false,
      collapsible: PerfUI18.FlameChart.GroupCollapsibleState.IF_MULTI_ROW
    });
    const group = buildTrackHeader(
      "animations" /* ANIMATIONS */,
      currentLevel,
      i18nString28(UIStrings28.animations),
      style,
      /* selectable= */
      true,
      expanded
    );
    this.#compatibilityBuilder.registerTrackForGroup(group, this);
  }
  #eventAppendedCallbackFunction(event, index) {
    if (event && Trace38.Types.Events.isSyntheticAnimation(event)) {
      const failures = Trace38.Insights.Models.CLSCulprits.getNonCompositedFailure(event);
      if (failures.length) {
        addDecorationToEvent(this.#compatibilityBuilder.getFlameChartTimelineData(), index, {
          type: PerfUI18.FlameChart.FlameChartDecorationType.WARNING_TRIANGLE
        });
      }
    }
  }
  colorForEvent() {
    return ThemeSupport27.ThemeSupport.instance().getComputedValue("--app-color-rendering");
  }
};

// ../../front_end/panels/timeline/timeline.ts
import * as Utils8 from "./utils/utils.js";
export {
  AnimationsTrackAppender_exports as AnimationsTrackAppender,
  AnnotationHelpers_exports as AnnotationHelpers,
  AppenderUtils_exports as AppenderUtils,
  BenchmarkEvents_exports as BenchmarkEvents,
  CompatibilityTracksAppender_exports as CompatibilityTracksAppender,
  CountersGraph_exports as CountersGraph,
  EntriesFilter_exports as EntriesFilter,
  EventsTimelineTreeView_exports as EventsTimelineTreeView,
  ExtensionTrackAppender_exports as ExtensionTrackAppender,
  GPUTrackAppender_exports as GPUTrackAppender,
  Initiators_exports as Initiators,
  InteractionsTrackAppender_exports as InteractionsTrackAppender,
  LayoutShiftsTrackAppender_exports as LayoutShiftsTrackAppender,
  ModificationsManager_exports as ModificationsManager,
  NetworkTrackAppender_exports as NetworkTrackAppender,
  RecordingMetadata_exports as RecordingMetadata,
  SaveFileFormatter_exports as SaveFileFormatter,
  StatusDialog_exports as StatusDialog,
  TargetForEvent_exports as TargetForEvent,
  ThirdPartyTreeView_exports as ThirdPartyTreeView,
  ThreadAppender_exports as ThreadAppender,
  TimelineCommentContext_exports as TimelineCommentContext,
  TimelineCommentController_exports as TimelineCommentController,
  TimelineController_exports as TimelineController,
  TimelineDetailsView_exports as TimelineDetailsView,
  TimelineEventOverview_exports as TimelineEventOverview,
  TimelineFilters_exports as TimelineFilters,
  TimelineFlameChartDataProvider_exports as TimelineFlameChartDataProvider,
  TimelineFlameChartNetworkDataProvider_exports as TimelineFlameChartNetworkDataProvider,
  TimelineFlameChartView_exports as TimelineFlameChartView,
  TimelineHistoryManager_exports as TimelineHistoryManager,
  TimelineLayersView_exports as TimelineLayersView,
  TimelineLoader_exports as TimelineLoader,
  TimelineMiniMap_exports as TimelineMiniMap,
  TimelinePaintProfilerView_exports as TimelinePaintProfilerView,
  TimelinePanel_exports as TimelinePanel,
  TimelineSelection_exports as TimelineSelection,
  TimelineTreeView_exports as TimelineTreeView,
  TimelineUIUtils_exports as TimelineUIUtils,
  TimingsTrackAppender_exports as TimingsTrackAppender,
  TrackConfigBanner_exports as TrackConfigBanner,
  TrackConfiguration_exports as TrackConfiguration,
  UIDevtoolsController_exports as UIDevtoolsController,
  UIDevtoolsUtils_exports as UIDevtoolsUtils,
  Utils8 as Utils
};
//# sourceMappingURL=timeline.js.map

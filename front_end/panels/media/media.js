var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// ../../front_end/panels/media/EventDisplayTable.ts
var EventDisplayTable_exports = {};
__export(EventDisplayTable_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW,
  PlayerEventsView: () => PlayerEventsView
});
import "../../ui/legacy/components/data_grid/data_grid.js";
import * as i18n from "../../core/i18n/i18n.js";
import * as SourceFrame from "../../ui/legacy/components/source_frame/source_frame.js";
import * as UI from "../../ui/legacy/legacy.js";
import { Directives, html, render } from "../../ui/lit/lit.js";
import * as VisualLogging from "../../ui/visual_logging/visual_logging.js";

// gen/front_end/panels/media/eventDisplayTable.css.js
var eventDisplayTable_css_default = `/*
 * Copyright 2019 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  devtools-data-grid.no-border-top-datagrid {
    /* make sure there is no top border, it ruins the menu view */
    border-top: 0;
  }

  devtools-data-grid.event-display-table-contents-table-container {
    height: 100%;
  }

  .event-display-table-basic-text-table-entry {
    line-height: 26px;
  }

  .event-display-table-contents-json-wrapper > devtools-widget.json-view {
    overflow: visible;
  }

  .data-grid > .data-container > table.data {
    height: auto;
    table-layout: auto;
  }
}

/*# sourceURL=${import.meta.resolve("./eventDisplayTable.css")} */`;

// ../../front_end/panels/media/EventDisplayTable.ts
var { widget } = UI.Widget;
var { repeat } = Directives;
var UIStrings = {
  /**
   * @description Text for timestamps of items.
   */
  timestamp: "Timestamp",
  /**
   * @description The column header for event names.
   */
  eventName: "Event name",
  /**
   * @description Text for the value of something.
   */
  value: "Value",
  /**
   * @description The accessible name of a table that displays information about events that occurred
   * while a video/media player was present on the page.
   */
  eventDisplay: "Event display"
};
var str_ = i18n.i18n.registerUIStrings("panels/media/EventDisplayTable.ts", UIStrings);
var i18nString = i18n.i18n.getLocalizedString.bind(void 0, str_);
var DEFAULT_VIEW = (input, _output, target) => {
  render(
    html`
      <style>${eventDisplayTable_css_default}</style>
      <devtools-data-grid row-height='auto' autoscroll striped name=${i18nString(UIStrings.eventDisplay)}
        class="event-display-table-contents-table-container no-border-top-datagrid"
        .template=${html`
          <style>${eventDisplayTable_css_default}</style>
          <table>
            <thead>
              <tr>
                <th id="display-timestamp" weight="1">${i18nString(UIStrings.timestamp)}</th>
                <th id="event" weight="2">${i18nString(UIStrings.eventName)}</th>
                <th id="value" weight="7">${i18nString(UIStrings.value)}</th>
              </tr>
            </thead>
            <tbody>
              ${repeat(input.parsedEvents, (event) => event, (event) => html`
                <tr>
                  <td class="event-display-table-basic-text-table-entry">${event.displayTimestamp}</td>
                  <td class="event-display-table-basic-text-table-entry">${event.event}</td>
                  <td class="event-display-table-contents-json-wrapper">
                    ${widget((el) => new SourceFrame.JSONView.JSONView(new SourceFrame.JSONView.ParsedJSON(event.value, "", ""), true, el))}
                  </td>
                </tr>
              `)}
            </tbody>
          </table>
        `}>
      </devtools-data-grid>
    `,
    // clang-format on
    target,
    { container: { attributes: { jslog: `${VisualLogging.pane("events")}` } } }
  );
};
var PlayerEventsView = class extends UI.Widget.VBox {
  #firstEventTime;
  #view;
  #parsedEvents = [];
  constructor(view = DEFAULT_VIEW) {
    super();
    this.#view = view;
    this.#firstEventTime = 0;
    this.requestUpdate();
  }
  wasShown() {
    super.wasShown();
    this.requestUpdate();
  }
  performUpdate() {
    const viewInput = {
      parsedEvents: this.#parsedEvents
    };
    this.#view(viewInput, void 0, this.contentElement);
  }
  onEvent(event) {
    if (this.#firstEventTime === 0 && typeof event.timestamp === "number") {
      this.#firstEventTime = event.timestamp;
    }
    event = this.#subtractFirstEventTime(event);
    const stringified = event.value;
    try {
      const json = JSON.parse(stringified);
      event.event = json.event;
      delete json["event"];
      this.#parsedEvents.push({
        displayTimestamp: event.displayTimestamp,
        event: event.event,
        value: json
      });
      this.requestUpdate();
    } catch {
    }
  }
  #subtractFirstEventTime(event) {
    if (typeof event.timestamp === "number") {
      event.displayTimestamp = (event.timestamp - this.#firstEventTime).toFixed(3);
    }
    return event;
  }
};

// ../../front_end/panels/media/MainView.ts
var MainView_exports = {};
__export(MainView_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW5,
  MainView: () => MainView,
  PlayerDataDownloadManager: () => PlayerDataDownloadManager
});
import * as i18n15 from "../../core/i18n/i18n.js";
import * as SDK2 from "../../core/sdk/sdk.js";
import * as UI7 from "../../ui/legacy/legacy.js";
import { Directives as Directives5, html as html6, render as render6 } from "../../ui/lit/lit.js";
import * as VisualLogging6 from "../../ui/visual_logging/visual_logging.js";

// ../../front_end/panels/media/MediaModel.ts
var MediaModel_exports = {};
__export(MediaModel_exports, {
  Events: () => Events,
  MediaModel: () => MediaModel
});
import * as SDK from "../../core/sdk/sdk.js";
var Events = /* @__PURE__ */ ((Events2) => {
  Events2["PLAYER_PROPERTIES_CHANGED"] = "PlayerPropertiesChanged";
  Events2["PLAYER_EVENTS_ADDED"] = "PlayerEventsAdded";
  Events2["PLAYER_MESSAGES_LOGGED"] = "PlayerMessagesLogged";
  Events2["PLAYER_ERRORS_RAISED"] = "PlayerErrorsRaised";
  Events2["PLAYER_CREATED"] = "PlayerCreated";
  return Events2;
})(Events || {});
var MediaModel = class extends SDK.SDKModel.SDKModel {
  #enabled;
  #agent;
  constructor(target) {
    super(target);
    this.#enabled = false;
    this.#agent = target.mediaAgent();
    target.registerMediaDispatcher(this);
  }
  async resumeModel() {
    if (!this.#enabled) {
      return await Promise.resolve();
    }
    await this.#agent.invoke_enable();
  }
  ensureEnabled() {
    void this.#agent.invoke_enable();
    this.#enabled = true;
  }
  playerPropertiesChanged(event) {
    this.dispatchEventToListeners("PlayerPropertiesChanged" /* PLAYER_PROPERTIES_CHANGED */, event);
  }
  playerEventsAdded(event) {
    this.dispatchEventToListeners("PlayerEventsAdded" /* PLAYER_EVENTS_ADDED */, event);
  }
  playerMessagesLogged(event) {
    this.dispatchEventToListeners("PlayerMessagesLogged" /* PLAYER_MESSAGES_LOGGED */, event);
  }
  playerErrorsRaised(event) {
    this.dispatchEventToListeners("PlayerErrorsRaised" /* PLAYER_ERRORS_RAISED */, event);
  }
  playerCreated({ player }) {
    this.dispatchEventToListeners("PlayerCreated" /* PLAYER_CREATED */, player);
  }
};
SDK.SDKModel.SDKModel.register(MediaModel, { capabilities: SDK.Target.Capability.MEDIA, autostart: false });

// ../../front_end/panels/media/PlayerDetailView.ts
var PlayerDetailView_exports = {};
__export(PlayerDetailView_exports, {
  PlayerDetailView: () => PlayerDetailView,
  PlayerDetailViewTabs: () => PlayerDetailViewTabs
});
import * as i18n11 from "../../core/i18n/i18n.js";
import * as UI5 from "../../ui/legacy/legacy.js";

// ../../front_end/panels/media/EventTimelineView.ts
import * as i18n5 from "../../core/i18n/i18n.js";
import * as VisualLogging2 from "../../ui/visual_logging/visual_logging.js";

// ../../front_end/panels/media/TickingFlameChart.ts
var TickingFlameChart_exports = {};
__export(TickingFlameChart_exports, {
  ColdColorScheme: () => ColdColorScheme,
  DEFAULT_VIEW: () => DEFAULT_VIEW2,
  Event: () => Event,
  HotColorScheme: () => HotColorScheme,
  TickingFlameChart: () => TickingFlameChart,
  renderEventPopover: () => renderEventPopover
});
import * as Common from "../../core/common/common.js";
import * as Host from "../../core/host/host.js";
import * as i18n3 from "../../core/i18n/i18n.js";
import * as PerfUI from "../../ui/legacy/components/perf_ui/perf_ui.js";
import * as UI2 from "../../ui/legacy/legacy.js";
import * as ThemeSupport from "../../ui/legacy/theme_support/theme_support.js";
import { html as html2, render as render2 } from "../../ui/lit/lit.js";

// ../../front_end/panels/media/TickingFlameChartHelpers.ts
var TickingFlameChartHelpers_exports = {};
__export(TickingFlameChartHelpers_exports, {
  Bounds: () => Bounds,
  formatMillisecondsToSeconds: () => formatMillisecondsToSeconds
});
function formatMillisecondsToSeconds(ms, decimalPlaces) {
  const roundPower = Math.pow(10, 3 - decimalPlaces);
  const denominatorPower = Math.pow(10, Math.max(0, decimalPlaces));
  return `${Math.round(ms / roundPower) / denominatorPower} s`;
}
var Bounds = class {
  #min;
  #max;
  #low;
  #high;
  #maxRange;
  #minRange;
  constructor(initialLow, initialHigh, maxRange, minRange) {
    this.#min = initialLow;
    this.#max = initialHigh;
    this.#low = this.#min;
    this.#high = this.#max;
    this.#maxRange = maxRange;
    this.#minRange = minRange;
  }
  get low() {
    return this.#low;
  }
  get high() {
    return this.#high;
  }
  get min() {
    return this.#min;
  }
  get max() {
    return this.#max;
  }
  get range() {
    return this.#high - this.#low;
  }
  #reassertBounds() {
    let needsAdjustment = true;
    while (needsAdjustment) {
      needsAdjustment = false;
      if (this.range < this.#minRange) {
        needsAdjustment = true;
        const delta = (this.#minRange - this.range) / 2;
        this.#high += delta;
        this.#low -= delta;
      }
      if (this.#low < this.#min) {
        needsAdjustment = true;
        this.#low = this.#min;
      }
      if (this.#high > this.#max) {
        needsAdjustment = true;
        this.#high = this.#max;
      }
    }
  }
  /**
   * zoom out |amount| ticks at position [0, 1] along the current range of the timeline.
   */
  zoomOut(amount, position) {
    const range = this.#high - this.#low;
    const growSize = range * Math.pow(1.1, amount) - range;
    const lowEnd = growSize * position;
    const highEnd = growSize - lowEnd;
    this.#low -= lowEnd;
    this.#high += highEnd;
    this.#reassertBounds();
  }
  /**
   * zoom in |amount| ticks at position [0, 1] along the current range of the timeline.
   */
  zoomIn(amount, position) {
    const range = this.#high - this.#low;
    if (this.range <= this.#minRange) {
      return;
    }
    const shrinkSize = range - range / Math.pow(1.1, amount);
    const lowEnd = shrinkSize * position;
    const highEnd = shrinkSize - lowEnd;
    this.#low += lowEnd;
    this.#high -= highEnd;
    this.#reassertBounds();
  }
  /**
   * Add Xms to the max value, and scroll the timeline forward if the end is in sight.
   */
  addMax(amount) {
    const range = this.#high - this.#low;
    const isAtHighEnd = this.#high === this.#max;
    const isZoomedOut = this.#low === this.#min || range >= this.#maxRange;
    this.#max += amount;
    if (isAtHighEnd && isZoomedOut) {
      this.#high = this.#max;
    }
    this.#reassertBounds();
  }
  /**
   * Attempt to push the maximum time up to |time| ms.
   */
  pushMaxAtLeastTo(time) {
    if (this.#max < time) {
      this.addMax(time - this.#max);
      return true;
    }
    return false;
  }
};

// ../../front_end/panels/media/TickingFlameChart.ts
var UIStrings2 = {
  /**
   * @description Name of an event shown in the hover popover of the media
   * panel timeline.
   * @example {Play} PH1
   */
  name: "Name: {PH1}",
  /**
   * @description Duration of an event shown in the hover popover of the media
   * panel timeline, given as a start time and an end time in seconds.
   * @example {1.00s} PH1
   * @example {2.50s} PH2
   */
  duration: "Duration: {PH1} - {PH2}",
  /**
   * @description Duration of an event that is still ongoing, shown in the
   * hover popover of the media panel timeline.
   * @example {1.00s} PH1
   */
  durationLive: "Duration: {PH1} - LIVE!",
  /**
   * @description Time of an instantaneous event shown in the hover popover of
   * the media panel timeline.
   * @example {1.00s} PH1
   */
  time: "Time: {PH1}"
};
var str_2 = i18n3.i18n.registerUIStrings("panels/media/TickingFlameChart.ts", UIStrings2);
var i18nString2 = i18n3.i18n.getLocalizedString.bind(void 0, str_2);
var defaultFont = "11px " + Host.Platform.fontFamily();
function getGroupDefaultTextColor() {
  return ThemeSupport.ThemeSupport.instance().getComputedValue("--sys-color-on-surface");
}
var DefaultStyle = () => ({
  height: 20,
  padding: 2,
  collapsible: PerfUI.FlameChart.GroupCollapsibleState.NEVER,
  font: defaultFont,
  color: getGroupDefaultTextColor(),
  backgroundColor: "rgba(100 0 0 / 10%)",
  nestingLevel: 0,
  itemsHeight: 20,
  shareHeaderLine: false,
  useFirstLineForOverview: false,
  useDecoratorsForOverview: false
});
var HotColorScheme = ["#ffba08", "#faa307", "#f48c06", "#e85d04", "#dc2f02", "#d00000", "#9d0208"];
var ColdColorScheme = ["#7400b8", "#6930c3", "#5e60ce", "#5390d9", "#4ea8de", "#48bfe3", "#56cfe1", "#64dfdf"];
function calculateFontColor(backgroundColor) {
  const parsedColor = Common.Color.parse(backgroundColor)?.as(Common.Color.Format.HSL);
  if (parsedColor && parsedColor.l < 0.5) {
    return "#eee";
  }
  return "#444";
}
function renderEventPopover(input) {
  return html2`
    <span>${i18nString2(UIStrings2.name, { PH1: input.title })}</span>
    <br>
    ${input.live ? html2`<span>${i18nString2(UIStrings2.durationLive, { PH1: input.startTimeReadable })}</span>` : input.durationReadable !== void 0 ? html2`<span>${i18nString2(UIStrings2.duration, { PH1: input.startTimeReadable, PH2: input.durationReadable })}</span>` : html2`<span>${i18nString2(UIStrings2.time, { PH1: input.startTimeReadable })}</span>`}
  `;
}
var Event = class {
  #timelineData;
  #setLive;
  #setComplete;
  #updateMaxTime;
  #selfIndex;
  #live;
  title;
  #color;
  #fontColor;
  constructor(timelineData, eventHandlers, eventProperties = { color: void 0, duration: void 0, level: 0, name: "", startTime: 0 }) {
    this.#timelineData = timelineData;
    this.#setLive = eventHandlers.setLive;
    this.#setComplete = eventHandlers.setComplete;
    this.#updateMaxTime = eventHandlers.updateMaxTime;
    this.#selfIndex = this.#timelineData.entryLevels.length;
    this.#live = false;
    const duration = eventProperties["duration"] === void 0 ? 0 : eventProperties["duration"];
    this.#timelineData.entryLevels.push(eventProperties["level"] || 0);
    this.#timelineData.entryStartTimes.push(eventProperties["startTime"] || 0);
    this.#timelineData.entryTotalTimes.push(duration);
    if (duration === -1) {
      this.endTime = -1;
    }
    this.title = eventProperties["name"] || "";
    this.#color = eventProperties["color"] || HotColorScheme[0];
    this.#fontColor = calculateFontColor(this.#color);
  }
  /**
   * The data shown in the hover popover for this event.
   */
  popoverInput() {
    const startTimeReadable = formatMillisecondsToSeconds(this.startTime, 2);
    const durationReadable = !this.#live && !isNaN(this.duration) ? formatMillisecondsToSeconds(this.duration + this.startTime, 2) : void 0;
    return {
      title: this.title,
      startTimeReadable,
      live: this.#live,
      durationReadable
    };
  }
  /**
   * set an event to be "live" where it's ended time is always the chart maximum
   * or to be a fixed time.
   * @param time
   */
  set endTime(time) {
    if (time === -1) {
      this.#timelineData.entryTotalTimes[this.#selfIndex] = this.#setLive(this.#selfIndex);
      this.#live = true;
    } else {
      this.#live = false;
      const duration = time - this.#timelineData.entryStartTimes[this.#selfIndex];
      this.#timelineData.entryTotalTimes[this.#selfIndex] = duration;
      this.#setComplete(this.#selfIndex);
      this.#updateMaxTime(time);
    }
  }
  get id() {
    return this.#selfIndex;
  }
  set level(level) {
    this.#timelineData.entryLevels[this.#selfIndex] = level;
  }
  set color(color) {
    this.#color = color;
    this.#fontColor = calculateFontColor(this.#color);
  }
  get color() {
    return this.#color;
  }
  get fontColor() {
    return this.#fontColor;
  }
  get startTime() {
    return this.#timelineData.entryStartTimes[this.#selfIndex];
  }
  get duration() {
    return this.#timelineData.entryTotalTimes[this.#selfIndex];
  }
  get live() {
    return this.#live;
  }
};
var FlameChartWidget = class extends PerfUI.FlameChart.FlameChart {
  #onScroll;
  constructor(element) {
    super(
      new TickingFlameChartDataProvider(new Bounds(0, 1e3, 3e4, 1e3), () => {
      }),
      new TickingFlameChartDelegate(),
      {},
      element
    );
    this.disableRangeSelection();
    this.bindCanvasEvent("wheel", (e) => {
      const wheelEvent = e;
      const scrollTickCount = Math.round(wheelEvent.deltaY / 50);
      const scrollPositionRatio = wheelEvent.offsetX / wheelEvent.srcElement.clientWidth;
      this.#onScroll?.(scrollTickCount, scrollPositionRatio);
    });
  }
  set provider(provider) {
    this.setDataProvider(provider);
  }
  set chartDelegate(delegate) {
    this.setDelegate(delegate);
  }
  set onScroll(onScroll) {
    this.#onScroll = onScroll;
  }
};
var DEFAULT_VIEW2 = (input, _output, target) => {
  render2(html2`
    <devtools-widget
      class="flex-auto vbox"
      ${UI2.Widget.widget(FlameChartWidget, {
    provider: input.dataProvider,
    chartDelegate: input.delegate,
    windowTimes: { min: input.windowTimes.low, max: input.windowTimes.high, animate: true },
    onScroll: input.onScroll
  })}
    ></devtools-widget>
  `, target);
};
var TickingFlameChart = class extends UI2.Widget.VBox {
  #intervalTimer;
  #lastTimestamp;
  #canTick;
  #ticking;
  #isShown;
  #bounds;
  #dataProvider;
  #delegate;
  #stoppedPermanently;
  #view;
  #boundOnScroll = this.#onScroll.bind(this);
  constructor(elementOrOptions, view = DEFAULT_VIEW2) {
    super(elementOrOptions);
    this.#view = view;
    this.#intervalTimer = 0;
    this.#lastTimestamp = 0;
    this.#canTick = true;
    this.#ticking = false;
    this.#isShown = false;
    this.#bounds = new Bounds(0, 1e3, 3e4, 1e3);
    this.#dataProvider = new TickingFlameChartDataProvider(this.#bounds, this.#updateMaxTime.bind(this));
    this.#delegate = new TickingFlameChartDelegate();
    this.performUpdate();
  }
  performUpdate() {
    this.#view(
      {
        dataProvider: this.#dataProvider,
        delegate: this.#delegate,
        windowTimes: { low: this.#bounds.low, high: this.#bounds.high },
        onScroll: this.#boundOnScroll
      },
      void 0,
      this.contentElement
    );
  }
  /**
   * Add a marker with |properties| at |time|.
   */
  addMarker(properties) {
    properties["duration"] = NaN;
    this.startEvent(properties);
  }
  /**
   * Create an event which will be set to live by default.
   */
  startEvent(properties) {
    if (properties["duration"] === void 0) {
      properties["duration"] = -1;
    }
    const time = properties["startTime"] || 0;
    const event = this.#dataProvider.startEvent(properties);
    this.#updateMaxTime(time);
    return event;
  }
  /**
   * Add a group with |name| that can contain |depth| different tracks.
   */
  addGroup(name, depth) {
    this.#dataProvider.addGroup(name, depth);
  }
  #updateMaxTime(time) {
    if (this.#bounds.pushMaxAtLeastTo(time)) {
      this.#updateRender();
    }
  }
  #onScroll(scrollTickCount, scrollPositionRatio) {
    if (scrollTickCount > 0) {
      this.#bounds.zoomOut(scrollTickCount, scrollPositionRatio);
    } else {
      this.#bounds.zoomIn(-scrollTickCount, scrollPositionRatio);
    }
    this.#updateRender();
  }
  #onThemeChanged = () => {
    this.#dataProvider.updateGroupColors();
    this.requestUpdate();
  };
  willHide() {
    super.willHide();
    this.#isShown = false;
    ThemeSupport.ThemeSupport.instance().removeEventListener(
      ThemeSupport.ThemeChangeEvent.eventName,
      this.#onThemeChanged
    );
    if (this.#ticking) {
      this.#stop();
    }
  }
  wasShown() {
    super.wasShown();
    this.#isShown = true;
    ThemeSupport.ThemeSupport.instance().addEventListener(
      ThemeSupport.ThemeChangeEvent.eventName,
      this.#onThemeChanged
    );
    this.#onThemeChanged();
    if (this.#canTick && !this.#ticking) {
      this.#start();
    }
  }
  set canTick(allowed) {
    this.#canTick = allowed;
    if (this.#ticking && !allowed) {
      this.#stop();
    }
    if (!this.#ticking && this.#isShown && allowed) {
      this.#start();
    }
  }
  #start() {
    if (this.#lastTimestamp === 0) {
      this.#lastTimestamp = Date.now();
    }
    if (this.#intervalTimer !== 0 || this.#stoppedPermanently) {
      return;
    }
    this.#intervalTimer = window.setInterval(this.#updateRender.bind(this), 16);
    this.#ticking = true;
  }
  #stop(permanently = false) {
    window.clearInterval(this.#intervalTimer);
    this.#intervalTimer = 0;
    if (permanently) {
      this.#stoppedPermanently = true;
    }
    this.#ticking = false;
  }
  #updateRender() {
    if (this.#ticking) {
      const currentTimestamp = Date.now();
      const duration = currentTimestamp - this.#lastTimestamp;
      this.#lastTimestamp = currentTimestamp;
      this.#bounds.addMax(duration);
    }
    this.#dataProvider.updateMaxTime(this.#bounds);
    this.performUpdate();
  }
};
var TickingFlameChartDelegate = class {
  windowChanged(_windowStartTime, _windowEndTime, _animate) {
  }
  updateRangeSelection(_startTime, _endTime) {
  }
  updateSelectedGroup(_flameChart, _group) {
  }
};
var TickingFlameChartDataProvider = class {
  #updateMaxTimeHandle;
  #bounds;
  #liveEvents;
  #eventMap;
  #timelineData;
  #maxLevel;
  constructor(initialBounds, updateMaxTime) {
    this.#updateMaxTimeHandle = updateMaxTime;
    this.#bounds = initialBounds;
    this.#liveEvents = /* @__PURE__ */ new Set();
    this.#eventMap = /* @__PURE__ */ new Map();
    this.#timelineData = PerfUI.FlameChart.FlameChartTimelineData.createEmpty();
    this.#maxLevel = 0;
  }
  hasTrackConfigurationMode() {
    return false;
  }
  /**
   * Add a group with |name| that can contain |depth| different tracks.
   */
  addGroup(name, depth) {
    if (this.#timelineData.groups) {
      const newGroup = {
        name,
        startLevel: this.#maxLevel,
        expanded: true,
        selectable: false,
        style: DefaultStyle(),
        track: null
      };
      this.#timelineData.groups.push(newGroup);
    }
    this.#maxLevel += depth;
  }
  updateGroupColors() {
    if (!this.#timelineData.groups) {
      return;
    }
    const color = getGroupDefaultTextColor();
    for (const group of this.#timelineData.groups) {
      group.style.color = color;
    }
  }
  /**
   * Create an event which will be set to live by default.
   */
  startEvent(properties) {
    properties["level"] = properties["level"] || 0;
    if (properties["level"] > this.#maxLevel) {
      throw new Error(`level ${properties["level"]} is above the maximum allowed of ${this.#maxLevel}`);
    }
    const event = new Event(
      this.#timelineData,
      {
        setLive: this.#setLive.bind(this),
        setComplete: this.#setComplete.bind(this),
        updateMaxTime: this.#updateMaxTimeHandle
      },
      properties
    );
    this.#eventMap.set(event.id, event);
    return event;
  }
  #setLive(index) {
    this.#liveEvents.add(index);
    return this.#bounds.max;
  }
  #setComplete(index) {
    this.#liveEvents.delete(index);
  }
  updateMaxTime(bounds) {
    this.#bounds = bounds;
    for (const eventID of this.#liveEvents.entries()) {
      this.#eventMap.get(eventID[0]).endTime = -1;
    }
  }
  maxStackDepth() {
    return this.#maxLevel + 1;
  }
  timelineData() {
    return this.#timelineData;
  }
  /**
   * time in milliseconds
   */
  minimumBoundary() {
    return this.#bounds.low;
  }
  totalTime() {
    return this.#bounds.high;
  }
  entryColor(index) {
    return this.#eventMap.get(index).color;
  }
  textColor(index) {
    return this.#eventMap.get(index).fontColor;
  }
  entryTitle(index) {
    return this.#eventMap.get(index).title;
  }
  entryFont(_index) {
    return defaultFont;
  }
  decorateEntry(_index, _context, _text, _barX, _barY, _barWidth, _barHeight, _unclippedBarX, _timeToPixelRatio) {
    return false;
  }
  forceDecoration(_index) {
    return false;
  }
  preparePopoverElement(index) {
    const event = this.#eventMap.get(index);
    return event ? renderEventPopover(event.popoverInput()) : null;
  }
  formatValue(value, _precision) {
    value += Math.round(this.#bounds.low);
    if (this.#bounds.range < 2800) {
      return formatMillisecondsToSeconds(value, 2);
    }
    if (this.#bounds.range < 3e4) {
      return formatMillisecondsToSeconds(value, 1);
    }
    return formatMillisecondsToSeconds(value, 0);
  }
  canJumpToEntry(_entryIndex) {
    return false;
  }
};

// ../../front_end/panels/media/EventTimelineView.ts
var NO_NORMALIZED_TIMESTAMP = -1.5;
var UIStrings3 = {
  /**
   * @description Title of the 'Playback status' button.
   */
  playbackStatus: "Playback status",
  /**
   * @description Title of the 'Buffering status' button.
   */
  bufferingStatus: "Buffering status"
};
var str_3 = i18n5.i18n.registerUIStrings("panels/media/EventTimelineView.ts", UIStrings3);
var i18nString3 = i18n5.i18n.getLocalizedString.bind(void 0, str_3);
var PlayerEventsTimeline = class extends TickingFlameChart {
  #normalizedTimestamp;
  #playbackStatusLastEvent;
  #audioBufferingStateEvent;
  #videoBufferingStateEvent;
  constructor() {
    super({ jslog: `${VisualLogging2.pane("timeline")}` });
    this.#normalizedTimestamp = NO_NORMALIZED_TIMESTAMP;
    this.addGroup(i18nString3(UIStrings3.playbackStatus), 2);
    this.addGroup(i18nString3(UIStrings3.bufferingStatus), 2);
    this.#playbackStatusLastEvent = null;
    this.#audioBufferingStateEvent = null;
    this.#videoBufferingStateEvent = null;
  }
  #ensureNoPreviousPlaybackEvent(normalizedTime) {
    if (this.#playbackStatusLastEvent !== null) {
      this.#playbackStatusLastEvent.endTime = normalizedTime;
      this.#playbackStatusLastEvent = null;
    }
  }
  /**
   * Playback events are {kPlay, kPause, kSuspended, kEnded, and kWebMediaPlayerDestroyed}
   * once destroyed, a player cannot receive more events of any kind.
   */
  #onPlaybackEvent(event, normalizedTime) {
    switch (event.event) {
      case "kPlay":
        this.canTick = true;
        this.#ensureNoPreviousPlaybackEvent(normalizedTime);
        this.#playbackStatusLastEvent = this.startEvent({
          level: 0,
          startTime: normalizedTime,
          name: "Play"
        });
        break;
      case "kPause":
        this.#ensureNoPreviousPlaybackEvent(normalizedTime);
        this.#playbackStatusLastEvent = this.startEvent({
          level: 0,
          startTime: normalizedTime,
          name: "Pause",
          color: HotColorScheme[1]
        });
        break;
      case "kWebMediaPlayerDestroyed":
        this.canTick = false;
        this.#ensureNoPreviousPlaybackEvent(normalizedTime);
        this.addMarker({
          level: 1,
          startTime: normalizedTime,
          name: "Destroyed",
          color: HotColorScheme[4]
        });
        break;
      case "kSuspended":
        this.canTick = false;
        this.#ensureNoPreviousPlaybackEvent(normalizedTime);
        this.#playbackStatusLastEvent = this.startEvent({
          level: 1,
          startTime: normalizedTime,
          name: "Suspended",
          color: HotColorScheme[3]
        });
        break;
      case "kEnded":
        this.#ensureNoPreviousPlaybackEvent(normalizedTime);
        this.#playbackStatusLastEvent = this.startEvent({
          level: 1,
          startTime: normalizedTime,
          name: "Ended",
          color: HotColorScheme[2]
        });
        break;
      default:
        throw new Error(`_onPlaybackEvent cant handle ${event.event}`);
    }
  }
  #bufferedEnough(state) {
    return state["state"] === "BUFFERING_HAVE_ENOUGH";
  }
  #onBufferingStatus(event, normalizedTime) {
    let audioState = null;
    let videoState = null;
    switch (event.event) {
      case "kBufferingStateChanged":
        audioState = event.value["audio_buffering_state"];
        videoState = event.value["video_buffering_state"];
        if (audioState) {
          if (this.#audioBufferingStateEvent !== null) {
            this.#audioBufferingStateEvent.endTime = normalizedTime;
            this.#audioBufferingStateEvent = null;
          }
          if (!this.#bufferedEnough(audioState)) {
            this.#audioBufferingStateEvent = this.startEvent({
              level: 3,
              startTime: normalizedTime,
              name: "Audio Buffering",
              color: ColdColorScheme[1]
            });
          }
        }
        if (videoState) {
          if (this.#videoBufferingStateEvent !== null) {
            this.#videoBufferingStateEvent.endTime = normalizedTime;
            this.#videoBufferingStateEvent = null;
          }
          if (!this.#bufferedEnough(videoState)) {
            this.#videoBufferingStateEvent = this.startEvent({
              level: 2,
              startTime: normalizedTime,
              name: "Video Buffering",
              color: ColdColorScheme[0]
            });
          }
        }
        break;
      default:
        throw new Error(`_onPlaybackEvent cant handle ${event.event}`);
    }
  }
  onEvent(event) {
    if (this.#normalizedTimestamp === NO_NORMALIZED_TIMESTAMP) {
      this.#normalizedTimestamp = Number(event.timestamp);
    }
    const inMilliseconds = (Number(event.timestamp) - this.#normalizedTimestamp) * 1e3;
    switch (event.event) {
      case "kPlay":
      case "kPause":
      case "kWebMediaPlayerDestroyed":
      case "kSuspended":
      case "kEnded":
        return this.#onPlaybackEvent(event, inMilliseconds);
      case "kBufferingStateChanged":
        return this.#onBufferingStatus(event, inMilliseconds);
      default:
    }
  }
};

// ../../front_end/panels/media/PlayerMessagesView.ts
var PlayerMessagesView_exports = {};
__export(PlayerMessagesView_exports, {
  PlayerMessagesView: () => PlayerMessagesView
});
import "../../ui/legacy/legacy.js";
import * as i18n7 from "../../core/i18n/i18n.js";
import * as UI3 from "../../ui/legacy/legacy.js";
import { Directives as Directives2, html as html3, nothing, render as render3 } from "../../ui/lit/lit.js";
import * as VisualLogging3 from "../../ui/visual_logging/visual_logging.js";

// gen/front_end/panels/media/playerMessagesView.css.js
var playerMessagesView_css_default = `/*
 * Copyright 2020 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */
.media-messages-header {
  background-color: var(--sys-color-cdt-base-container);
  border-bottom: var(--sys-size-1) solid var(--sys-color-divider);
  flex: none;
}

.media-messages-body {
  overflow-y: scroll;
}

.media-messages-level-dropdown-element {
  /* 16px (--sys-size-8) + 2px (--sys-size-2) = 18px row height matching
   * SoftDropDown.setRowHeight(18) so all 6 items (108px) fit the 108px
   * GlassPane without vertical scrollbar clipping. */
  height: calc(var(--sys-size-8) + var(--sys-size-2));
  line-height: calc(var(--sys-size-8) + var(--sys-size-2));
}

.media-messages-level-dropdown-text {
  float: left;
}

.media-messages-level-dropdown-checkbox {
  float: left;
  /* 16px checkmark slot (--sys-size-8) plus 2px left padding (--sys-size-2) under border-box sizing. */
  width: calc(var(--sys-size-8) + var(--sys-size-2));
  height: 100%;
  padding-left: var(--sys-size-2);
}

.media-messages-message-container {
  margin: var(--sys-size-3);
  font-size: var(--sys-typescale-body2-size);
  line-height: var(--sys-typescale-body2-line-height);
  padding: var(--sys-size-3);
  user-select: text;
}

.media-messages-message-container + .media-messages-message-container {
  border-top: var(--sys-size-1) solid var(--sys-color-divider);

  &.media-message-warning,
  &.media-message-error {
    border: none;
  }
}

.media-message-warning {
  border-radius: var(--sys-shape-corner-extra-small);
  background-color: var(--sys-color-surface-yellow);
  color: var(--sys-color-on-surface-yellow);
}

.media-message-error {
  border-radius: var(--sys-shape-corner-extra-small);
  background-color: var(--sys-color-surface-error);
  color: var(--sys-color-on-surface-error);
}

.media-messages-message-filtered {
  display: none;
}

.media-messages-message-unselected {
  display: none;
}

.status-error-box {
  font-family: var(--monospace-font-family);
  border: var(--sys-size-1) solid var(--sys-color-error-outline);
  border-radius: var(--sys-shape-corner-extra-small);
  padding: var(--sys-size-3);
}

.status-error-field-label {
  padding-right: var(--sys-size-5);
  color: var(--sys-color-token-subtle);
}

.status-error-field-labeled {
  display: flex;
}

/*# sourceURL=${import.meta.resolve("./playerMessagesView.css")} */`;

// ../../front_end/panels/media/PlayerMessagesView.ts
var { classMap } = Directives2;
var UIStrings4 = {
  /**
   * @description A context menu item in the Console view of the Console panel.
   */
  default: "Default",
  /**
   * @description Text in Network throttling selector of the Network panel.
   */
  custom: "Custom",
  /**
   * @description Text for everything.
   */
  all: "All",
  /**
   * @description Text for errors.
   */
  error: "Error",
  /**
   * @description Text to indicate an item is a warning.
   */
  warning: "Warning",
  /**
   * @description Sdk console message level info in Console view of the Console panel.
   */
  info: "Info",
  /**
   * @description Debug log level.
   */
  debug: "Debug",
  /**
   * @description Label for selecting between the set of log levels to show.
   */
  logLevel: "Log level:",
  /**
   * @description Default text for user text entry for searching log messages.
   */
  filterByLogMessages: "Filter by log messages",
  /**
   * @description The label for the group name that this error belongs to.
   */
  errorGroupLabel: "Error group:",
  /**
   * @description The label for the numeric code associated with this error.
   */
  errorCodeLabel: "Error code:",
  /**
   * @description The label for extra data associated with an error.
   */
  errorDataLabel: "Data:",
  /**
   * @description The label for the stack trace associated with the error.
   */
  errorStackLabel: "Stack trace:",
  /**
   * @description The label for a root cause error associated with this error.
   */
  errorCauseLabel: "Caused by:"
};
var str_4 = i18n7.i18n.registerUIStrings("panels/media/PlayerMessagesView.ts", UIStrings4);
var i18nString4 = i18n7.i18n.getLocalizedString.bind(void 0, str_4);
var MessageLevelSelector = class {
  #items;
  #view;
  #itemMap;
  #hiddenLevels;
  #bitFieldValue;
  #defaultTitle;
  #customTitle;
  #allTitle;
  elementsForItems;
  constructor(items, view) {
    this.#items = items;
    this.#view = view;
    this.#itemMap = /* @__PURE__ */ new Map();
    this.#hiddenLevels = [];
    this.#bitFieldValue = 7 /* DEFAULT */;
    this.#defaultTitle = i18nString4(UIStrings4.default);
    this.#customTitle = i18nString4(UIStrings4.custom);
    this.#allTitle = i18nString4(UIStrings4.all);
    this.elementsForItems = /* @__PURE__ */ new WeakMap();
  }
  defaultTitle() {
    return this.#defaultTitle;
  }
  setDefault(dropdown) {
    dropdown.selectItem(this.#items.at(0));
  }
  populate() {
    const defaultLevel = {
      title: this.#defaultTitle,
      overwrite: true,
      stringValue: "",
      value: 7 /* DEFAULT */
    };
    this.#items.insert(this.#items.length, defaultLevel);
    this.#itemMap.set(defaultLevel.value, defaultLevel);
    const allLevel = {
      title: this.#allTitle,
      overwrite: true,
      stringValue: "",
      value: 15 /* ALL */
    };
    this.#items.insert(this.#items.length, allLevel);
    this.#itemMap.set(allLevel.value, allLevel);
    const errorLevel = {
      title: i18nString4(UIStrings4.error),
      overwrite: false,
      stringValue: "error",
      value: 1 /* ERROR */
    };
    this.#items.insert(this.#items.length, errorLevel);
    this.#itemMap.set(errorLevel.value, errorLevel);
    const warningLevel = {
      title: i18nString4(UIStrings4.warning),
      overwrite: false,
      stringValue: "warning",
      value: 2 /* WARNING */
    };
    this.#items.insert(this.#items.length, warningLevel);
    this.#itemMap.set(warningLevel.value, warningLevel);
    const infoLevel = {
      title: i18nString4(UIStrings4.info),
      overwrite: false,
      stringValue: "info",
      value: 4 /* INFO */
    };
    this.#items.insert(this.#items.length, infoLevel);
    this.#itemMap.set(infoLevel.value, infoLevel);
    const debugLevel = {
      title: i18nString4(UIStrings4.debug),
      overwrite: false,
      stringValue: "debug",
      value: 8 /* DEBUG */
    };
    this.#items.insert(this.#items.length, debugLevel);
    this.#itemMap.set(debugLevel.value, debugLevel);
  }
  #renderItem(item2, target) {
    const checked = Boolean(item2.value & this.#bitFieldValue);
    render3(html3`
      <div class="media-messages-level-dropdown-element">
        <div class="media-messages-level-dropdown-checkbox">
          ${!item2.overwrite && checked ? html3`<div>\u2713</div>` : nothing}
        </div>
        <span class="media-messages-level-dropdown-text">${item2.title}</span>
      </div>
    `, target, { host: this });
  }
  #updateCheckMarks() {
    this.#hiddenLevels = [];
    for (const [key, item2] of this.#itemMap) {
      if (!item2.overwrite) {
        if (!(key & this.#bitFieldValue)) {
          this.#hiddenLevels.push(item2.stringValue);
        }
        const target = this.elementsForItems.get(item2);
        if (target) {
          this.#renderItem(item2, target);
        }
      }
    }
  }
  titleFor(item2) {
    if (item2.overwrite) {
      this.#bitFieldValue = item2.value;
    } else {
      this.#bitFieldValue ^= item2.value;
    }
    if (this.#bitFieldValue === 7 /* DEFAULT */) {
      return this.#defaultTitle;
    }
    if (this.#bitFieldValue === 15 /* ALL */) {
      return this.#allTitle;
    }
    const potentialMatch = this.#itemMap.get(this.#bitFieldValue);
    if (potentialMatch) {
      return potentialMatch.title;
    }
    return this.#customTitle;
  }
  createElementForItem(item2) {
    const element = document.createElement("div");
    const shadowRoot = UI3.UIUtils.createShadowRootWithCoreStyles(element, { cssFile: playerMessagesView_css_default });
    this.elementsForItems.set(item2, shadowRoot);
    this.#itemMap.set(item2.value, item2);
    this.#renderItem(item2, shadowRoot);
    this.#updateCheckMarks();
    this.#view.regenerateMessageDisplayCss(this.#hiddenLevels);
    return element;
  }
  isItemSelectable(_item) {
    return true;
  }
  itemSelected(_item) {
    this.#updateCheckMarks();
    this.#view.regenerateMessageDisplayCss(this.#hiddenLevels);
  }
  highlightedItemChanged(_from, _to, _fromElement, _toElement) {
  }
};
var PlayerMessagesView = class extends UI3.Widget.VBox {
  #headerPanel;
  #bodyPanel;
  #messageLevelSelector;
  #items = [];
  #hiddenLevels = [];
  #filterString = "";
  #dropDownItem;
  #filterInput;
  constructor() {
    super({ jslog: `${VisualLogging3.pane("messages")}` });
    this.registerRequiredCSS(playerMessagesView_css_default);
    this.#headerPanel = this.contentElement.createChild("div", "media-messages-header");
    this.#bodyPanel = this.contentElement.createChild("div", "media-messages-body");
    this.#dropDownItem = this.#createDropdown();
    this.#filterInput = this.#createFilterInput();
    this.performUpdate();
  }
  #createDropdown() {
    const items = new UI3.ListModel.ListModel();
    this.#messageLevelSelector = new MessageLevelSelector(items, this);
    const dropDown = new UI3.SoftDropDown.SoftDropDown(items, this.#messageLevelSelector, "log-level");
    dropDown.setRowHeight(18);
    this.#messageLevelSelector.populate();
    this.#messageLevelSelector.setDefault(dropDown);
    const dropDownItem = new UI3.Toolbar.ToolbarItem(dropDown.element);
    dropDownItem.element.classList.add("toolbar-has-dropdown");
    dropDownItem.setEnabled(true);
    dropDownItem.setTitle(this.#messageLevelSelector.defaultTitle());
    UI3.ARIAUtils.setLabel(
      dropDownItem.element,
      `${i18nString4(UIStrings4.logLevel)} ${this.#messageLevelSelector.defaultTitle()}`
    );
    return dropDownItem;
  }
  #createFilterInput() {
    const filterInput = new UI3.Toolbar.ToolbarFilter(i18nString4(UIStrings4.filterByLogMessages), 1, 1);
    filterInput.addEventListener(UI3.Toolbar.ToolbarInput.Event.TEXT_CHANGED, (data) => {
      this.#filterByString(data);
    }, this);
    return filterInput;
  }
  performUpdate() {
    this.#renderToolbar();
    this.#renderMessages();
  }
  #renderToolbar() {
    render3(html3`
      <devtools-toolbar class="media-messages-toolbar">
        <div class="toolbar-text">${i18nString4(UIStrings4.logLevel)}</div>
        ${this.#dropDownItem?.element}
        <div class="toolbar-divider"></div>
        ${this.#filterInput?.element}
      </devtools-toolbar>
    `, this.#headerPanel, { host: this });
  }
  #renderMessages() {
    render3(html3`
      ${this.#items.map((item2) => {
      const isUnselected = this.#isLevelHidden(item2.level);
      let isFiltered = false;
      if (this.#filterString !== "") {
        if (item2.type === "message") {
          isFiltered = !item2.message.message.includes(this.#filterString);
        } else {
          isFiltered = !this.#errorMatchesFilter(item2.error, this.#filterString);
        }
      }
      const classes = {
        "media-messages-message-container": true,
        [`media-message-${item2.level}`]: true,
        "media-messages-message-unselected": isUnselected,
        "media-messages-message-filtered": isFiltered
      };
      return html3`
          <div class=${classMap(classes)}>
            ${item2.type === "message" ? item2.message.message : this.#renderError(item2.error)}
          </div>
        `;
    })}
    `, this.#bodyPanel, { host: this });
  }
  #isLevelHidden(level) {
    return this.#hiddenLevels.includes(level);
  }
  #errorMatchesFilter(error, filter) {
    if (error.errorType.includes(filter) || error.code.toString().includes(filter)) {
      return true;
    }
    for (const [key, value] of Object.entries(error.data)) {
      if (`${key}: ${value}`.includes(filter)) {
        return true;
      }
    }
    for (const stackEntry of error.stack) {
      if (`${stackEntry.file}:${stackEntry.line}`.includes(filter)) {
        return true;
      }
    }
    for (const cause of error.cause) {
      if (this.#errorMatchesFilter(cause, filter)) {
        return true;
      }
    }
    return false;
  }
  regenerateMessageDisplayCss(hiddenLevels) {
    this.#hiddenLevels = hiddenLevels;
    this.performUpdate();
  }
  #filterByString(userStringData) {
    this.#filterString = userStringData.data;
    this.performUpdate();
  }
  addMessage(message) {
    this.#items.push({ type: "message", level: message.level, message });
    this.performUpdate();
  }
  #renderError(error) {
    return html3`
      <div class="status-error-box">
        <div class="status-error-field-labeled">
          <span class="status-error-field-label"
            >${i18nString4(UIStrings4.errorGroupLabel)}</span
          >
          <span>${error.errorType}</span>
        </div>
        <div class="status-error-field-labeled">
          <span class="status-error-field-label"
            >${i18nString4(UIStrings4.errorCodeLabel)}</span
          >
          <span>${error.code}</span>
        </div>
        <div class="status-error-field-labeled">
        ${Object.keys(error.data).length !== 0 ? html3`<span class="status-error-field-label"
                  >${i18nString4(UIStrings4.errorDataLabel)}</span
                >
                <div>
                  ${Object.entries(error.data).map(
      ([key, value]) => html3`<div>${key}: ${value}</div>`
    )}
                </div>` : nothing}
        </div>
        <div class="status-error-field-labeled">
          ${error.stack.length !== 0 ? html3`<span class="status-error-field-label"
                    >${i18nString4(UIStrings4.errorStackLabel)}</span
                  >
                  <div>
                    ${error.stack.map(
      (stackEntry) => html3`<div>${stackEntry.file}:${stackEntry.line}</div>`
    )}
                  </div>` : nothing}
        </div>
        <div class="status-error-field-labeled">
          ${error.cause.length !== 0 ? html3`
                  <span class="status-error-field-label"
                    >${i18nString4(UIStrings4.errorCauseLabel)}</span
                  >
                  <div>
                    ${error.cause.map((cause) => this.#renderError(cause))}
                  </div>
                ` : nothing}
        </div>
      </div>
    `;
  }
  addError(error) {
    this.#items.push({ type: "error", level: "error", error });
    this.performUpdate();
  }
};

// ../../front_end/panels/media/PlayerPropertiesView.ts
var PlayerPropertiesView_exports = {};
__export(PlayerPropertiesView_exports, {
  DEFAULT_VIEW: () => DEFAULT_VIEW3,
  PlayerPropertiesView: () => PlayerPropertiesView,
  PlayerPropertyKeys: () => PlayerPropertyKeys
});
import * as i18n9 from "../../core/i18n/i18n.js";
import * as Platform2 from "../../core/platform/platform.js";
import * as SourceFrame2 from "../../ui/legacy/components/source_frame/source_frame.js";
import * as UI4 from "../../ui/legacy/legacy.js";
import { Directives as Directives3, html as html4, nothing as nothing2, render as render4 } from "../../ui/lit/lit.js";
import * as VisualLogging4 from "../../ui/visual_logging/visual_logging.js";

// gen/front_end/panels/media/playerPropertiesView.css.js
var playerPropertiesView_css_default = `/*
 * Copyright 2019 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

@scope to (devtools-widget > *) {
  .media-attributes-view {
    border-bottom: var(--sys-size-1) solid var(--sys-color-divider);
  }

  .media-property-renderer {
    line-height: var(--sys-size-9);
    min-height: var(--sys-size-12);
    padding: var(--sys-size-3) var(--sys-size-5);
    display: block;
    overflow: hidden;

    &:hover {
      background: var(--sys-color-state-hover-on-subtle);
    }
  }

  .media-property-renderer:nth-child(even of :not(.media-property-renderer-hidden)):not(:hover) {
    background: var(--sys-color-surface1);
  }

  .media-property-renderer:has(.json-view) {
    padding-bottom: 0;
  }

  .media-property-renderer:has(.json-view > .expanded) {
    padding-bottom: var(--sys-size-3);
  }

  .media-property-renderer-hidden {
    display: none;
  }

  .media-property-renderer-title {
    font-size: var(--sys-typescale-body4-size);
    float: left;
    width: var(--sys-size-23);
  }

  .media-property-renderer-title::first-letter {
    text-transform: uppercase;
  }

  .media-property-renderer-contents {
    position: relative;

    & > .json-view {
      overflow: hidden;
      padding: 0;
    }
  }

  :scope.media-properties-frame {
    display: block;
    overflow-x: hidden;
  }
}

/*# sourceURL=${import.meta.resolve("./playerPropertiesView.css")} */`;

// ../../front_end/panels/media/PlayerPropertiesView.ts
var UIStrings5 = {
  /**
   * @description A video or audio stream - but capitalized.
   */
  track: "Track",
  /**
   * @description Title of the video decoder tab in the media player properties view.
   */
  videoDecoderProperties: "Video Decoder Properties",
  /**
   * @description Title of the audio decoder tab in the media player properties view.
   */
  audioDecoderProperties: "Audio Decoder Properties",
  /**
   * @description Menu label for media tracks, it is followed by a number, like 'Track #1'.
   * @example {Track} PH1
   * @example {1} PH2
   */
  trackNumber: "{PH1} #{PH2}",
  /**
   * @description Menu label for text tracks, it is followed by a number, like 'Text track #1'.
   */
  textTrack: "Text track",
  /**
   * @description Placeholder text stating that there are no text tracks on this player. A text track
   * is all of the text that accompanies a particular video.
   */
  noTextTracks: "No text tracks",
  /**
   * @description Media property giving the width x height of the video.
   */
  resolution: "Resolution",
  /**
   * @description Media property giving the file size of the media.
   */
  fileSize: "File size",
  /**
   * @description Media property giving the media file bitrate.
   */
  bitrate: "Bitrate",
  /**
   * @description Text for the duration of something.
   */
  duration: "Duration",
  /**
   * @description The label for a timestamp when a video was started.
   */
  startTime: "Start time",
  /**
   * @description Media property signaling whether the media is streaming.
   */
  streaming: "Streaming",
  /**
   * @description Media property describing where the media is playing from.
   */
  playbackFrameUrl: "Playback frame URL",
  /**
   * @description Media property giving the title of the frame where the media is embedded.
   */
  playbackFrameTitle: "Playback frame title",
  /**
   * @description Media property describing whether the file is single or cross-origin in nature.
   */
  singleoriginPlayback: "Single-origin playback",
  /**
   * @description Media property describing support for range HTTP headers.
   */
  rangeHeaderSupport: "`Range` header support",
  /**
   * @description Media property giving the media file frame rate.
   */
  frameRate: "Frame rate",
  /**
   * @description Media property giving the distance of the playback quality from the ideal playback.
   * Roughness is the opposite to smoothness, i.e. whether each frame of the video was played at the
   * right time so that the video looks smooth when it plays.
   */
  videoPlaybackRoughness: "Video playback roughness",
  /**
   * @description A score describing how choppy the video playback is.
   */
  videoFreezingScore: "Video freezing score",
  /**
   * @description Media property giving the name of the renderer being used.
   */
  rendererName: "Renderer name",
  /**
   * @description Media property giving the name of the decoder being used.
   */
  decoderName: "Decoder name",
  /**
   * @description There is no decoder.
   */
  noDecoder: "No decoder",
  /**
   * @description Media property signaling whether a hardware decoder is being used.
   */
  hardwareDecoder: "Hardware decoder",
  /**
   * @description Media property signaling whether the content is encrypted. This is a noun phrase for
   * a demultiplexer that does decryption.
   */
  decryptingDemuxer: "Decrypting demuxer",
  /**
   * @description Media property giving the name of the video encoder being used.
   */
  encoderName: "Encoder name",
  /**
   * @description There is no encoder.
   */
  noEncoder: "No encoder",
  /**
   * @description Media property signaling whether the encoder is hardware accelerated.
   */
  hardwareEncoder: "Hardware encoder",
  /**
   * @description Property for adaptive (HLS) playback which shows the start/end time of the loaded content buffer.
   */
  hlsBufferedRanges: "Buffered media ranges"
};
var str_5 = i18n9.i18n.registerUIStrings("panels/media/PlayerPropertiesView.ts", UIStrings5);
var i18nString5 = i18n9.i18n.getLocalizedString.bind(void 0, str_5);
var PlayerPropertyKeys = /* @__PURE__ */ ((PlayerPropertyKeys2) => {
  PlayerPropertyKeys2["RESOLUTION"] = "kResolution";
  PlayerPropertyKeys2["TOTAL_BYTES"] = "kTotalBytes";
  PlayerPropertyKeys2["BITRATE"] = "kBitrate";
  PlayerPropertyKeys2["MAX_DURATION"] = "kMaxDuration";
  PlayerPropertyKeys2["START_TIME"] = "kStartTime";
  PlayerPropertyKeys2["IS_STREAMING"] = "kIsStreaming";
  PlayerPropertyKeys2["FRAME_URL"] = "kFrameUrl";
  PlayerPropertyKeys2["FRAME_TITLE"] = "kFrameTitle";
  PlayerPropertyKeys2["IS_SINGLE_ORIGIN"] = "kIsSingleOrigin";
  PlayerPropertyKeys2["IS_RANGE_HEADER_SUPPORTED"] = "kIsRangeHeaderSupported";
  PlayerPropertyKeys2["RENDERER_NAME"] = "kRendererName";
  PlayerPropertyKeys2["VIDEO_DECODER_NAME"] = "kVideoDecoderName";
  PlayerPropertyKeys2["AUDIO_DECODER_NAME"] = "kAudioDecoderName";
  PlayerPropertyKeys2["IS_PLATFORM_VIDEO_DECODER"] = "kIsPlatformVideoDecoder";
  PlayerPropertyKeys2["IS_PLATFORM_AUDIO_DECODER"] = "kIsPlatformAudioDecoder";
  PlayerPropertyKeys2["VIDEO_ENCODER_NAME"] = "kVideoEncoderName";
  PlayerPropertyKeys2["IS_PLATFORM_VIDEO_ENCODER"] = "kIsPlatformVideoEncoder";
  PlayerPropertyKeys2["IS_VIDEO_DECRYPTION_DEMUXER_STREAM"] = "kIsVideoDecryptingDemuxerStream";
  PlayerPropertyKeys2["IS_AUDIO_DECRYPTING_DEMUXER_STREAM"] = "kIsAudioDecryptingDemuxerStream";
  PlayerPropertyKeys2["AUDIO_TRACKS"] = "kAudioTracks";
  PlayerPropertyKeys2["TEXT_TRACKS"] = "kTextTracks";
  PlayerPropertyKeys2["VIDEO_TRACKS"] = "kVideoTracks";
  PlayerPropertyKeys2["FRAMERATE"] = "kFramerate";
  PlayerPropertyKeys2["VIDEO_PLAYBACK_ROUGHNESS"] = "kVideoPlaybackRoughness";
  PlayerPropertyKeys2["VIDEO_PLAYBACK_FREEZING"] = "kVideoPlaybackFreezing";
  PlayerPropertyKeys2["HLS_BUFFERED_RANGES"] = "kHlsBufferedRanges";
  return PlayerPropertyKeys2;
})(PlayerPropertyKeys || {});
var Property = class {
  constructor(type) {
    this.type = type;
  }
  type;
  dataInternal = null;
  parse(val) {
    try {
      return JSON.parse(val);
    } catch {
      return val;
    }
  }
  get data() {
    return this.dataInternal;
  }
  set data(val) {
    if (!val) {
      this.dataInternal = null;
      return;
    }
    this.dataInternal = String(this.parse(val));
  }
};
var TotalBytesProperty = class _TotalBytesProperty extends Property {
  constructor() {
    super("kTotalBytes" /* TOTAL_BYTES */);
  }
  get data() {
    return this.dataInternal;
  }
  set data(val) {
    this.dataInternal = val === null ? null : _TotalBytesProperty.formatFileSize(this.parse(val));
  }
  static formatFileSize(bytes) {
    if (bytes === "") {
      return "0 bytes";
    }
    const actualBytes = Number(bytes);
    if (actualBytes < 1e3) {
      return `${bytes} bytes`;
    }
    const power = Math.floor(Math.log10(actualBytes) / 3);
    const suffix = ["bytes", "kB", "MB", "GB", "TB"][power];
    const bytesDecimal = (actualBytes / Math.pow(1e3, power)).toFixed(2);
    return `${bytesDecimal} ${suffix}`;
  }
};
var BitRateProperty = class _BitRateProperty extends Property {
  constructor() {
    super("kBitrate" /* BITRATE */);
  }
  get data() {
    return this.dataInternal;
  }
  set data(val) {
    this.dataInternal = val === null ? null : _BitRateProperty.formatKbps(this.parse(val));
  }
  static formatKbps(bitsPerSecond) {
    if (bitsPerSecond === "") {
      return "0 kbps";
    }
    const kbps = Math.floor(Number(bitsPerSecond) / 1e3);
    return `${kbps} kbps`;
  }
};
var MaxDurationProperty = class _MaxDurationProperty extends Property {
  constructor() {
    super("kMaxDuration" /* MAX_DURATION */);
  }
  get data() {
    return this.dataInternal;
  }
  set data(val) {
    this.dataInternal = val === null ? null : _MaxDurationProperty.formatTime(this.parse(val));
  }
  static formatTime(seconds) {
    if (seconds === "") {
      return "0:00";
    }
    const date = /* @__PURE__ */ new Date(0);
    date.setSeconds(Number(seconds));
    return date.toISOString().substring(11, 19);
  }
};
var HlsBufferedRangesProperty = class _HlsBufferedRangesProperty extends Property {
  constructor() {
    super("kHlsBufferedRanges" /* HLS_BUFFERED_RANGES */);
  }
  get data() {
    return this.dataInternal;
  }
  set data(val) {
    this.dataInternal = val === null ? null : _HlsBufferedRangesProperty.formatBufferedRanges(this.parse(val));
  }
  static formatBufferedRanges(ranges) {
    return ranges.map((range) => {
      return "[" + range[0] + " \u2192 " + range[1] + "]";
    }).join(", ");
  }
};
var TrackProperty = class extends Property {
  #entries = null;
  // eslint-disable-next-line @typescript-eslint/no-useless-constructor
  constructor(type) {
    super(type);
  }
  get entries() {
    return this.#entries;
  }
  get data() {
    throw new Error("Cannot access raw data");
  }
  set data(val) {
    if (val === null) {
      this.#entries = null;
      return;
    }
    const parsed = this.parse(val);
    this.#entries = Array.isArray(parsed) ? parsed : [];
  }
};
var { classMap: classMap2 } = Directives3;
var { widget: widget2 } = UI4.Widget;
var DEFAULT_VIEW3 = (input, output, target) => {
  function propertyTitle(type) {
    switch (type) {
      case "kResolution" /* RESOLUTION */:
        return i18nString5(UIStrings5.resolution);
      case "kTotalBytes" /* TOTAL_BYTES */:
        return i18nString5(UIStrings5.fileSize);
      case "kBitrate" /* BITRATE */:
        return i18nString5(UIStrings5.bitrate);
      case "kMaxDuration" /* MAX_DURATION */:
        return i18nString5(UIStrings5.duration);
      case "kStartTime" /* START_TIME */:
        return i18nString5(UIStrings5.startTime);
      case "kIsStreaming" /* IS_STREAMING */:
        return i18nString5(UIStrings5.streaming);
      case "kFrameUrl" /* FRAME_URL */:
        return i18nString5(UIStrings5.playbackFrameUrl);
      case "kFrameTitle" /* FRAME_TITLE */:
        return i18nString5(UIStrings5.playbackFrameTitle);
      case "kIsSingleOrigin" /* IS_SINGLE_ORIGIN */:
        return i18nString5(UIStrings5.singleoriginPlayback);
      case "kIsRangeHeaderSupported" /* IS_RANGE_HEADER_SUPPORTED */:
        return i18nString5(UIStrings5.rangeHeaderSupport);
      case "kFramerate" /* FRAMERATE */:
        return i18nString5(UIStrings5.frameRate);
      case "kVideoPlaybackRoughness" /* VIDEO_PLAYBACK_ROUGHNESS */:
        return i18nString5(UIStrings5.videoPlaybackRoughness);
      case "kVideoPlaybackFreezing" /* VIDEO_PLAYBACK_FREEZING */:
        return i18nString5(UIStrings5.videoFreezingScore);
      case "kRendererName" /* RENDERER_NAME */:
        return i18nString5(UIStrings5.rendererName);
      case "kHlsBufferedRanges" /* HLS_BUFFERED_RANGES */:
        return i18nString5(UIStrings5.hlsBufferedRanges);
      case "kVideoDecoderName" /* VIDEO_DECODER_NAME */:
        return i18nString5(UIStrings5.decoderName);
      case "kIsPlatformVideoDecoder" /* IS_PLATFORM_VIDEO_DECODER */:
        return i18nString5(UIStrings5.hardwareDecoder);
      case "kVideoEncoderName" /* VIDEO_ENCODER_NAME */:
        return i18nString5(UIStrings5.encoderName);
      case "kIsPlatformVideoEncoder" /* IS_PLATFORM_VIDEO_ENCODER */:
        return i18nString5(UIStrings5.hardwareEncoder);
      case "kIsVideoDecryptingDemuxerStream" /* IS_VIDEO_DECRYPTION_DEMUXER_STREAM */:
        return i18nString5(UIStrings5.decryptingDemuxer);
      case "kAudioDecoderName" /* AUDIO_DECODER_NAME */:
        return i18nString5(UIStrings5.decoderName);
      case "kIsPlatformAudioDecoder" /* IS_PLATFORM_AUDIO_DECODER */:
        return i18nString5(UIStrings5.hardwareDecoder);
      case "kIsAudioDecryptingDemuxerStream" /* IS_AUDIO_DECRYPTING_DEMUXER_STREAM */:
        return i18nString5(UIStrings5.decryptingDemuxer);
      default:
        return Platform2.UIString.LocalizedEmptyString;
    }
  }
  const renderAttribute = (data, title) => {
    return html4`<div class=${classMap2({
      widget: true,
      vbox: true,
      "media-property-renderer": true,
      "media-property-renderer-hidden": data === null
    })}>
      <span class=media-property-renderer-title>${title}</span>
      <div class=media-property-renderer-contents>${data}</div>
    </div>`;
  };
  const renderProperty = (property) => {
    let fallback = null;
    if (property.type === "kVideoDecoderName" /* VIDEO_DECODER_NAME */ || property.type === "kAudioDecoderName" /* AUDIO_DECODER_NAME */) {
      fallback = i18nString5(UIStrings5.noDecoder);
    } else if (property.type === "kVideoEncoderName" /* VIDEO_ENCODER_NAME */) {
      fallback = i18nString5(UIStrings5.noEncoder);
    }
    return renderAttribute(property.data ?? fallback, propertyTitle(property.type));
  };
  const renderTracks = (property, trackName, idPrefix) => property instanceof TrackProperty && property.entries !== null ? property.entries.map(
    // clang-format off
    (track, i) => html4`
              <div id=track-${idPrefix}-${i} label=${i18nString5(UIStrings5.trackNumber, { PH1: trackName, PH2: i + 1 })}>
                <div class="widget vbox media-attributes-view">
                  ${Object.entries(track).map(([name, data]) => renderAttribute(
      typeof data === "object" ? html4`${widget2((e) => new SourceFrame2.JSONView.JSONView(
        new SourceFrame2.JSONView.ParsedJSON(data, "", ""),
        true,
        e
      ))}` : String(data),
      name
    ))}
                </div>
              </div>`
  ) : [nothing2];
  render4(
    // clang-format off
    html4`
    <style>${playerPropertiesView_css_default}</style>
    <div class="widget vbox media-attributes-view">
      ${renderProperty(input.properties["kResolution" /* RESOLUTION */])}
      ${renderProperty(input.properties["kTotalBytes" /* TOTAL_BYTES */])}
      ${renderProperty(input.properties["kBitrate" /* BITRATE */])}
      ${renderProperty(input.properties["kMaxDuration" /* MAX_DURATION */])}
      ${renderProperty(input.properties["kStartTime" /* START_TIME */])}
      ${renderProperty(input.properties["kIsStreaming" /* IS_STREAMING */])}
      ${renderProperty(input.properties["kFrameUrl" /* FRAME_URL */])}
      ${renderProperty(input.properties["kFrameTitle" /* FRAME_TITLE */])}
      ${renderProperty(input.properties["kIsSingleOrigin" /* IS_SINGLE_ORIGIN */])}
      ${renderProperty(input.properties["kIsRangeHeaderSupported" /* IS_RANGE_HEADER_SUPPORTED */])}
      ${renderProperty(input.properties["kFramerate" /* FRAMERATE */])}
      ${renderProperty(input.properties["kVideoPlaybackRoughness" /* VIDEO_PLAYBACK_ROUGHNESS */])}
      ${renderProperty(input.properties["kVideoPlaybackFreezing" /* VIDEO_PLAYBACK_FREEZING */])}
      ${renderProperty(input.properties["kRendererName" /* RENDERER_NAME */])}
      ${renderProperty(input.properties["kHlsBufferedRanges" /* HLS_BUFFERED_RANGES */])}
    </div>
    <devtools-tabbed-pane>
      <div id=decoder-properties label=${i18nString5(UIStrings5.videoDecoderProperties)}>
        <div class="widget vbox media-attributes-view">
          ${renderProperty(input.properties["kVideoDecoderName" /* VIDEO_DECODER_NAME */])}
          ${renderProperty(input.properties["kIsPlatformVideoDecoder" /* IS_PLATFORM_VIDEO_DECODER */])}
          ${renderProperty(input.properties["kVideoEncoderName" /* VIDEO_ENCODER_NAME */])}
          ${renderProperty(input.properties["kIsPlatformVideoEncoder" /* IS_PLATFORM_VIDEO_ENCODER */])}
          ${renderProperty(input.properties["kIsVideoDecryptingDemuxerStream" /* IS_VIDEO_DECRYPTION_DEMUXER_STREAM */])}
        </div>
      </div>
      ${renderTracks(input.properties["kVideoTracks" /* VIDEO_TRACKS */], i18nString5(UIStrings5.track), "video")}
    </devtools-tabbed-pane>
    <devtools-tabbed-pane>
      <div id=decoder-properties label=${i18nString5(UIStrings5.audioDecoderProperties)}>
        <div class="widget vbox media-attributes-view">
          ${renderProperty(input.properties["kAudioDecoderName" /* AUDIO_DECODER_NAME */])}
          ${renderProperty(input.properties["kIsPlatformAudioDecoder" /* IS_PLATFORM_AUDIO_DECODER */])}
          ${renderProperty(input.properties["kIsAudioDecryptingDemuxerStream" /* IS_AUDIO_DECRYPTING_DEMUXER_STREAM */])}
        </div>
      </div>
      ${renderTracks(input.properties["kAudioTracks" /* AUDIO_TRACKS */], i18nString5(UIStrings5.track), "audio")}
    </devtools-tabbed-pane>
    ${input.properties["kTextTracks" /* TEXT_TRACKS */] instanceof TrackProperty && input.properties["kTextTracks" /* TEXT_TRACKS */].entries !== null ? html4`
        <devtools-tabbed-pane>
          ${input.properties["kTextTracks" /* TEXT_TRACKS */].entries.length === 0 ? html4`<div id=_placeholder label=${i18nString5(UIStrings5.noTextTracks)}></div>` : renderTracks(input.properties["kTextTracks" /* TEXT_TRACKS */], i18nString5(UIStrings5.textTrack), "text")}
        </devtools-tabbed-pane>` : nothing2}
    `,
    // clang-format on
    target,
    { container: { attributes: { jslog: `${VisualLogging4.pane("properties")}` }, classes: ["media-properties-frame"] } }
  );
};
var PlayerPropertiesView = class extends UI4.Widget.VBox {
  #view;
  #properties = {
    /* Media properties */
    ["kResolution" /* RESOLUTION */]: new Property("kResolution" /* RESOLUTION */),
    ["kTotalBytes" /* TOTAL_BYTES */]: new TotalBytesProperty(),
    ["kBitrate" /* BITRATE */]: new BitRateProperty(),
    ["kMaxDuration" /* MAX_DURATION */]: new MaxDurationProperty(),
    ["kStartTime" /* START_TIME */]: new Property("kStartTime" /* START_TIME */),
    ["kIsStreaming" /* IS_STREAMING */]: new Property("kIsStreaming" /* IS_STREAMING */),
    ["kFrameUrl" /* FRAME_URL */]: new Property("kFrameUrl" /* FRAME_URL */),
    ["kFrameTitle" /* FRAME_TITLE */]: new Property("kFrameTitle" /* FRAME_TITLE */),
    ["kIsSingleOrigin" /* IS_SINGLE_ORIGIN */]: new Property("kIsSingleOrigin" /* IS_SINGLE_ORIGIN */),
    ["kIsRangeHeaderSupported" /* IS_RANGE_HEADER_SUPPORTED */]: new Property("kIsRangeHeaderSupported" /* IS_RANGE_HEADER_SUPPORTED */),
    ["kFramerate" /* FRAMERATE */]: new Property("kFramerate" /* FRAMERATE */),
    ["kVideoPlaybackRoughness" /* VIDEO_PLAYBACK_ROUGHNESS */]: new Property("kVideoPlaybackRoughness" /* VIDEO_PLAYBACK_ROUGHNESS */),
    ["kVideoPlaybackFreezing" /* VIDEO_PLAYBACK_FREEZING */]: new Property("kVideoPlaybackFreezing" /* VIDEO_PLAYBACK_FREEZING */),
    ["kRendererName" /* RENDERER_NAME */]: new Property("kRendererName" /* RENDERER_NAME */),
    ["kHlsBufferedRanges" /* HLS_BUFFERED_RANGES */]: new HlsBufferedRangesProperty(),
    /* Video Decoder Properties */
    ["kVideoDecoderName" /* VIDEO_DECODER_NAME */]: new Property("kVideoDecoderName" /* VIDEO_DECODER_NAME */),
    ["kIsPlatformVideoDecoder" /* IS_PLATFORM_VIDEO_DECODER */]: new Property("kIsPlatformVideoDecoder" /* IS_PLATFORM_VIDEO_DECODER */),
    ["kVideoEncoderName" /* VIDEO_ENCODER_NAME */]: new Property("kVideoEncoderName" /* VIDEO_ENCODER_NAME */),
    ["kIsPlatformVideoEncoder" /* IS_PLATFORM_VIDEO_ENCODER */]: new Property("kIsPlatformVideoEncoder" /* IS_PLATFORM_VIDEO_ENCODER */),
    ["kIsVideoDecryptingDemuxerStream" /* IS_VIDEO_DECRYPTION_DEMUXER_STREAM */]: new Property("kIsVideoDecryptingDemuxerStream" /* IS_VIDEO_DECRYPTION_DEMUXER_STREAM */),
    ["kVideoTracks" /* VIDEO_TRACKS */]: new TrackProperty("kVideoTracks" /* VIDEO_TRACKS */),
    /* Audio Decoder Properties */
    ["kAudioDecoderName" /* AUDIO_DECODER_NAME */]: new Property("kAudioDecoderName" /* AUDIO_DECODER_NAME */),
    ["kIsPlatformAudioDecoder" /* IS_PLATFORM_AUDIO_DECODER */]: new Property("kIsPlatformAudioDecoder" /* IS_PLATFORM_AUDIO_DECODER */),
    ["kIsAudioDecryptingDemuxerStream" /* IS_AUDIO_DECRYPTING_DEMUXER_STREAM */]: new Property("kIsAudioDecryptingDemuxerStream" /* IS_AUDIO_DECRYPTING_DEMUXER_STREAM */),
    ["kAudioTracks" /* AUDIO_TRACKS */]: new TrackProperty("kAudioTracks" /* AUDIO_TRACKS */),
    ["kTextTracks" /* TEXT_TRACKS */]: new TrackProperty("kTextTracks" /* TEXT_TRACKS */)
  };
  constructor(target, view = DEFAULT_VIEW3) {
    super(target);
    this.#view = view;
  }
  get properties() {
    return this.#properties;
  }
  onProperty(property) {
    if (!Object.hasOwn(this.#properties, property.name)) {
      return;
    }
    this.#properties[property.name].data = property.value;
    this.requestUpdate();
  }
  wasShown() {
    super.wasShown();
    this.requestUpdate();
  }
  performUpdate() {
    this.#view(this, void 0, this.contentElement);
  }
};

// ../../front_end/panels/media/PlayerDetailView.ts
var UIStrings6 = {
  /**
   * @description Title of the 'Properties' tool in the sidebar of the Elements tool.
   */
  properties: "Properties",
  /**
   * @description Button text for viewing properties.
   */
  playerProperties: "Player properties",
  /**
   * @description Button text for viewing events.
   */
  events: "Events",
  /**
   * @description Hover text for the Events button.
   */
  playerEvents: "Player events",
  /**
   * @description Text in Network item view of the Network panel.
   */
  messages: "Messages",
  /**
   * @description Column header for Messages view.
   */
  playerMessages: "Player messages",
  /**
   * @description Title for the Timeline tab.
   */
  timeline: "Timeline",
  /**
   * @description Hover text for Timeline tab.
   */
  playerTimeline: "Player timeline"
};
var str_6 = i18n11.i18n.registerUIStrings("panels/media/PlayerDetailView.ts", UIStrings6);
var i18nString6 = i18n11.i18n.getLocalizedString.bind(void 0, str_6);
var PlayerDetailViewTabs = /* @__PURE__ */ ((PlayerDetailViewTabs2) => {
  PlayerDetailViewTabs2["EVENTS"] = "events";
  PlayerDetailViewTabs2["PROPERTIES"] = "properties";
  PlayerDetailViewTabs2["MESSAGES"] = "messages";
  PlayerDetailViewTabs2["TIMELINE"] = "timeline";
  return PlayerDetailViewTabs2;
})(PlayerDetailViewTabs || {});
var PlayerDetailView = class extends UI5.TabbedPane.TabbedPane {
  #eventView;
  #propertyView;
  #messageView;
  #timelineView;
  #processedEventsCount = 0;
  #processedMessagesCount = 0;
  #processedErrorsCount = 0;
  constructor(element) {
    super(element);
    this.#eventView = new PlayerEventsView();
    this.#propertyView = new PlayerPropertiesView();
    this.#messageView = new PlayerMessagesView();
    this.#timelineView = new PlayerEventsTimeline();
    this.appendTab(
      "properties" /* PROPERTIES */,
      i18nString6(UIStrings6.properties),
      this.#propertyView,
      i18nString6(UIStrings6.playerProperties)
    );
    this.appendTab(
      "events" /* EVENTS */,
      i18nString6(UIStrings6.events),
      this.#eventView,
      i18nString6(UIStrings6.playerEvents)
    );
    this.appendTab(
      "messages" /* MESSAGES */,
      i18nString6(UIStrings6.messages),
      this.#messageView,
      i18nString6(UIStrings6.playerMessages)
    );
    this.appendTab(
      "timeline" /* TIMELINE */,
      i18nString6(UIStrings6.timeline),
      this.#timelineView,
      i18nString6(UIStrings6.playerTimeline)
    );
  }
  set playerData(data) {
    for (const [name, value] of data.properties) {
      this.onProperty({ name, value });
    }
    while (this.#processedEventsCount < data.events.length) {
      this.onEvent(data.events[this.#processedEventsCount++]);
    }
    while (this.#processedMessagesCount < data.messages.length) {
      this.onMessage(data.messages[this.#processedMessagesCount++]);
    }
    while (this.#processedErrorsCount < data.errors.length) {
      this.onError(data.errors[this.#processedErrorsCount++]);
    }
  }
  onProperty(property) {
    this.#propertyView.onProperty(property);
  }
  onError(error) {
    this.#messageView.addError(error);
  }
  onMessage(message) {
    this.#messageView.addMessage(message);
  }
  onEvent(event) {
    this.#eventView.onEvent(event);
    this.#timelineView.onEvent(event);
  }
};

// ../../front_end/panels/media/PlayerListView.ts
var PlayerListView_exports = {};
__export(PlayerListView_exports, {
  PlayerListView: () => PlayerListView
});
import "../../ui/kit/kit.js";
import * as i18n13 from "../../core/i18n/i18n.js";
import * as Platform3 from "../../core/platform/platform.js";
import * as UI6 from "../../ui/legacy/legacy.js";
import { Directives as Directives4, html as html5, render as render5 } from "../../ui/lit/lit.js";
import * as VisualLogging5 from "../../ui/visual_logging/visual_logging.js";

// gen/front_end/panels/media/playerListView.css.js
var playerListView_css_default = `/*
 * Copyright 2019 The Chromium Authors
 * Use of this source code is governed by a BSD-style license that can be
 * found in the LICENSE file.
 */

.player-entry-row {
  /* 28px icon-column/toolbar base (--sys-size-12) minus 2px compact
   * row offset (--sys-size-2) = 26px, matching the 26px child cells
   * and continuous border-right column dividers below. */
  height: calc(var(--sys-size-12) - var(--sys-size-2));
  min-height: calc(var(--sys-size-12) - var(--sys-size-2));
  line-height: calc(var(--sys-size-12) - var(--sys-size-2));

  &:nth-child(odd) {
    background: var(--sys-color-surface1);
  }

  &:hover {
    background: var(--sys-color-state-hover-on-subtle);
  }

  &:focus-visible {
    outline: var(--sys-size-2) solid var(--sys-color-state-focus-ring);
    outline-offset: calc(var(--sys-size-2) * -1);
  }

  &.selected {
    background: var(--sys-color-tonal-container);
    color: var(--sys-color-on-tonal-container);
  }
}

.player-entry-status-icon-centering {
  margin: auto;
  display: inherit;

  & > devtools-icon {
    height: var(--sys-size-8);
    width: var(--sys-size-8);
  }
}

.player-entry-status-icon {
  width: var(--sys-size-12);
  min-width: var(--sys-size-12);
  border-right: var(--sys-size-1) solid var(--sys-color-divider);
  overflow: hidden;
}

.player-entry-frame-title {
  width: var(--sys-size-21);
  min-width: var(--sys-size-21);
  text-overflow: ellipsis;
  padding: 0 var(--sys-size-5);
  border-right: var(--sys-size-1) solid var(--sys-color-divider);
  overflow: hidden;
}

.player-entry-player-title {
  padding-left: var(--sys-size-5);
  overflow: hidden;
}

.player-entry-header {
  /* 28px toolbar height (--sys-size-12) minus 1px divider border (--sys-size-1) = 27px,
   * matching .tabbed-pane-header in the adjacent PlayerDetailView split pane. */
  height: calc(var(--sys-size-12) - var(--sys-size-1));
  line-height: calc(var(--sys-size-12) - var(--sys-size-1));
  min-height: calc(var(--sys-size-12) - var(--sys-size-1));
  /* 8px base inline padding (--sys-size-5) plus 2px optical inset (--sys-size-2) = 10px,
   * matching the 10px cell padding of the player rows below. */
  padding-left: calc(var(--sys-size-5) + var(--sys-size-2));
  border-bottom: var(--sys-size-1) solid var(--sys-color-divider);
}

/*# sourceURL=${import.meta.resolve("./playerListView.css")} */`;

// ../../front_end/panels/media/PlayerListView.ts
var { classMap: classMap3 } = Directives4;
var UIStrings7 = {
  /**
   * @description A right-click context menu entry which when clicked causes the menu entry for that player to be removed.
   */
  hidePlayer: "Hide player",
  /**
   * @description A right-click context menu entry which should keep the element selected, while hiding all other entries.
   */
  hideAllOthers: "Hide all others",
  /**
   * @description Context menu entry which downloads the JSON dump when clicked.
   */
  savePlayerInfo: "Save player info",
  /**
   * @description Side-panel entry title text for the players section.
   */
  players: "Players"
};
var str_7 = i18n13.i18n.registerUIStrings("panels/media/PlayerListView.ts", UIStrings7);
var i18nString7 = i18n13.i18n.getLocalizedString.bind(void 0, str_7);
var DEFAULT_VIEW4 = (input, _output, target) => {
  render5(
    html5`
      <style>${playerListView_css_default}</style>
      <div class="player-entry-header" id="players-header">${i18nString7(UIStrings7.players)}</div>
      <div role="listbox" aria-labelledby="players-header">
      ${input.players.map((player) => {
      const isSelected = player.playerID === input.selectedPlayerID;
      return html5`
          <div class=${classMap3({
        "player-entry-row": true,
        hbox: true,
        selected: isSelected,
        "force-white-icons": isSelected
      })}
               tabindex="0"
               @click=${() => input.onPlayerClick(player.playerID)}
               @keydown=${(e) => {
        if (Platform3.KeyboardUtilities.isEnterOrSpaceKey(e)) {
          e.preventDefault();
          input.onPlayerClick(player.playerID);
        }
      }}
               @contextmenu=${(e) => input.onPlayerContextMenu(player.playerID, e)}
               role="option"
               aria-selected=${isSelected}
               jslog=${VisualLogging5.item("player").track({ click: true, resize: true })}>
            <div class="player-entry-status-icon vbox">
              <div class="player-entry-status-icon-centering">
                <devtools-icon name=${player.iconName}></devtools-icon>
              </div>
            </div>
            <div class="player-entry-frame-title">${player.frameTitle}</div>
            <div class="player-entry-player-title">${player.playerTitle}</div>
          </div>
        `;
    })}
      </div>
    `,
    target
  );
};
var PlayerListView = class extends UI6.Widget.VBox {
  #view;
  #playerStatuses;
  #playerEntriesWithHostnameFrameTitle;
  #mainContainer;
  #currentlySelectedPlayerID;
  #processedEventCounts = /* @__PURE__ */ new Map();
  #onSelectPlayer;
  #onHidePlayer;
  #onHideOtherPlayers;
  #onSavePlayerInfo;
  #boundSelectPlayer = this.#selectPlayer.bind(this);
  #boundRightClickPlayer = this.#rightClickPlayer.bind(this);
  constructor(mainContainerOrElement, view = DEFAULT_VIEW4) {
    const element = mainContainerOrElement instanceof HTMLElement ? mainContainerOrElement : void 0;
    super(element, { useShadowDom: true });
    this.#view = view;
    this.setMinimumSize(100, 25);
    this.#playerStatuses = /* @__PURE__ */ new Map();
    this.#playerEntriesWithHostnameFrameTitle = /* @__PURE__ */ new Set();
    if (mainContainerOrElement && !(mainContainerOrElement instanceof HTMLElement)) {
      this.#mainContainer = mainContainerOrElement;
    }
    this.#currentlySelectedPlayerID = null;
    this.requestUpdate();
  }
  set players(players) {
    for (const playerID of Array.from(this.#playerStatuses.keys())) {
      if (!players.has(playerID)) {
        this.deletePlayer(playerID);
        this.#processedEventCounts.delete(playerID);
      }
    }
    for (const [playerID, data] of players) {
      if (!this.#playerStatuses.has(playerID)) {
        this.addMediaElementItem(playerID);
      }
      for (const [name, value] of data.properties) {
        this.onProperty(playerID, { name, value });
      }
      let processedEvents = this.#processedEventCounts.get(playerID) ?? 0;
      while (processedEvents < data.events.length) {
        const event = data.events[processedEvents++];
        this.#processedEventCounts.set(playerID, processedEvents);
        this.onEvent(playerID, event);
      }
    }
  }
  set selectedPlayerID(playerID) {
    if (this.#currentlySelectedPlayerID === playerID) {
      return;
    }
    this.#currentlySelectedPlayerID = playerID;
    this.requestUpdate();
  }
  set onSelectPlayer(callback) {
    this.#onSelectPlayer = callback;
  }
  set onHidePlayer(callback) {
    this.#onHidePlayer = callback;
  }
  set onHideOtherPlayers(callback) {
    this.#onHideOtherPlayers = callback;
  }
  set onSavePlayerInfo(callback) {
    this.#onSavePlayerInfo = callback;
  }
  performUpdate() {
    const input = {
      players: Array.from(this.#playerStatuses.values()),
      selectedPlayerID: this.#currentlySelectedPlayerID,
      onPlayerClick: this.#boundSelectPlayer,
      onPlayerContextMenu: this.#boundRightClickPlayer
    };
    this.#view(input, void 0, this.contentElement);
  }
  selectPlayerById(playerID) {
    if (this.#playerStatuses.has(playerID)) {
      this.#selectPlayer(playerID);
    }
  }
  #selectPlayer(playerID) {
    this.#mainContainer?.renderMainPanel(playerID);
    this.#onSelectPlayer?.(playerID);
    this.#currentlySelectedPlayerID = playerID;
    this.requestUpdate();
  }
  #rightClickPlayer(playerID, event) {
    const contextMenu = new UI6.ContextMenu.ContextMenu(event);
    contextMenu.headerSection().appendItem(i18nString7(UIStrings7.hidePlayer), () => {
      this.#mainContainer?.markPlayerForDeletion(playerID);
      this.#onHidePlayer?.(playerID);
    }, { jslogContext: "hide-player" });
    contextMenu.headerSection().appendItem(i18nString7(UIStrings7.hideAllOthers), () => {
      this.#mainContainer?.markOtherPlayersForDeletion(playerID);
      this.#onHideOtherPlayers?.(playerID);
    }, { jslogContext: "hide-all-others" });
    contextMenu.headerSection().appendItem(i18nString7(UIStrings7.savePlayerInfo), () => {
      this.#mainContainer?.exportPlayerData(playerID);
      this.#onSavePlayerInfo?.(playerID);
    }, { jslogContext: "save-player-info" });
    void contextMenu.show();
  }
  #setMediaElementFrameTitle(playerID, frameTitle, isHostname) {
    if (this.#playerEntriesWithHostnameFrameTitle.has(playerID)) {
      if (!isHostname) {
        this.#playerEntriesWithHostnameFrameTitle.delete(playerID);
      }
    } else if (isHostname) {
      return;
    }
    if (!this.#playerStatuses.has(playerID)) {
      return;
    }
    const playerStatus = this.#playerStatuses.get(playerID);
    if (playerStatus) {
      playerStatus.frameTitle = frameTitle;
      this.requestUpdate();
    }
  }
  #setMediaElementPlayerTitle(playerID, playerTitle) {
    if (!this.#playerStatuses.has(playerID)) {
      return;
    }
    const playerStatus = this.#playerStatuses.get(playerID);
    if (playerStatus) {
      playerStatus.playerTitle = playerTitle;
      this.requestUpdate();
    }
  }
  #setMediaElementPlayerIcon(playerID, iconName) {
    if (!this.#playerStatuses.has(playerID)) {
      return;
    }
    const playerStatus = this.#playerStatuses.get(playerID);
    if (playerStatus) {
      playerStatus.iconName = iconName;
      this.requestUpdate();
    }
  }
  #formatAndEvaluate(playerID, func, candidate, min, max) {
    if (candidate.length <= min) {
      return;
    }
    if (candidate.length >= max) {
      candidate = candidate.substring(0, max - 1) + "\u2026";
    }
    func.bind(this)(playerID, candidate);
  }
  addMediaElementItem(playerID) {
    this.#playerStatuses.set(playerID, {
      playerTitle: "PlayerTitle",
      frameTitle: "FrameTitle",
      playerID,
      exists: true,
      playing: false,
      titleEdited: false,
      iconName: "pause"
    });
    this.#playerEntriesWithHostnameFrameTitle.add(playerID);
    this.requestUpdate();
  }
  deletePlayer(playerID) {
    if (!this.#playerStatuses.has(playerID)) {
      return;
    }
    this.#playerStatuses.delete(playerID);
    this.requestUpdate();
  }
  onEvent(playerID, event) {
    let parsed;
    try {
      parsed = JSON.parse(event.value);
    } catch {
      return;
    }
    const eventType = parsed?.event;
    if (eventType === "kLoad") {
      if (typeof parsed.url !== "string") {
        return;
      }
      const url = parsed.url;
      const videoName = url.substring(url.lastIndexOf("/") + 1);
      this.#formatAndEvaluate(playerID, this.#setMediaElementPlayerTitle, videoName, 1, 20);
      return;
    }
    if (eventType === "kPlay") {
      this.#setMediaElementPlayerIcon(playerID, "play");
      return;
    }
    if (eventType === "kPause" || eventType === "kEnded") {
      this.#setMediaElementPlayerIcon(playerID, "pause");
      return;
    }
    if (eventType === "kWebMediaPlayerDestroyed") {
      this.#setMediaElementPlayerIcon(playerID, "cross");
      return;
    }
  }
  onProperty(playerID, property) {
    if (property.name === "kFrameUrl" /* FRAME_URL */) {
      try {
        const frameTitle = new URL(property.value).hostname;
        this.#formatAndEvaluate(playerID, this.#setMediaElementFrameTitle, frameTitle, 1, 20);
      } catch {
      }
      return;
    }
    if (property.name === "kFrameTitle" /* FRAME_TITLE */ && property.value) {
      this.#formatAndEvaluate(playerID, this.#setMediaElementFrameTitle, property.value, 1, 20);
      return;
    }
  }
  onError(_playerID, _error) {
  }
  onMessage(_playerID, _message) {
  }
};

// ../../front_end/panels/media/MainView.ts
var { repeat: repeat2 } = Directives5;
var { widget: widget3 } = UI7.Widget;
var DEFAULT_VIEW5 = (input, _output, target) => {
  const hasPlayers = input.players.size > 0;
  const activePlayerData = input.activePlayerId ? input.players.get(input.activePlayerId) : void 0;
  const placeholderHeader = hasPlayers ? i18nString8(UIStrings8.noPlayerDetailsSelected) : i18nString8(UIStrings8.noMediaPlayer);
  const placeholderText = hasPlayers ? i18nString8(UIStrings8.selectToViewDetails) : i18nString8(UIStrings8.mediaPlayerDescription);
  render6(html6`
    <devtools-split-view direction="column"
                         name="media-panel-split-view-state"
                         sidebar-initial-size="200"
                         show=${hasPlayers ? "both" : "main"}>
      <devtools-widget slot="sidebar"
                       class="panel-sidebar"
                       jslog=${VisualLogging6.pane("sidebar").track({ resize: true })}
                       ${widget3(PlayerListView, {
    players: input.players,
    selectedPlayerID: input.activePlayerId,
    onSelectPlayer: input.onPlayerSelected,
    onHidePlayer: input.onHidePlayer,
    onHideOtherPlayers: input.onHideOtherPlayers,
    onSavePlayerInfo: input.onSavePlayerInfo
  })}>
      </devtools-widget>
      ${activePlayerData && input.activePlayerId ? repeat2([input.activePlayerId], (id) => id, () => html6`
        <devtools-widget slot="main" ${widget3(PlayerDetailView, {
    playerData: activePlayerData
  })}></devtools-widget>
      `) : html6`
        <devtools-widget slot="main" ${widget3(UI7.EmptyWidget.EmptyWidget, {
    header: placeholderHeader,
    text: placeholderText,
    link: MEDIA_PLAYER_EXPLANATION_URL
  })}></devtools-widget>
      `}
    </devtools-split-view>
  `, target);
};
var UIStrings8 = {
  /**
   * @description Text to show if no media player has been selected.
   * A media player can be an audio and video source of a page.
   */
  noPlayerDetailsSelected: "No media player selected",
  /**
   * @description Text to instruct the user on how to view media player details.
   * A media player can be an audio and video source of a page.
   */
  selectToViewDetails: "Select a media player to inspect its details",
  /**
   * @description Text to show if no player can be shown.
   * A media player can be an audio and video source of a page.
   */
  noMediaPlayer: "No media player",
  /**
   * @description Text to explain this panel.
   * A media player can be an audio and video source of a page.
   */
  mediaPlayerDescription: "On this page you can view and export media player details"
};
var str_8 = i18n15.i18n.registerUIStrings("panels/media/MainView.ts", UIStrings8);
var i18nString8 = i18n15.i18n.getLocalizedString.bind(void 0, str_8);
var MEDIA_PLAYER_EXPLANATION_URL = "https://developer.chrome.com/docs/devtools/media-panel#hide-show";
var PlayerDataCollection = class {
  #properties;
  #messages;
  #events;
  #errors;
  constructor() {
    this.#properties = /* @__PURE__ */ new Map();
    this.#messages = [];
    this.#events = [];
    this.#errors = [];
  }
  onProperty(property) {
    this.#properties.set(property.name, property.value);
  }
  onError(error) {
    this.#errors.push(error);
  }
  onMessage(message) {
    this.#messages.push(message);
  }
  onEvent(event) {
    this.#events.push(event);
  }
  export() {
    return {
      properties: Object.fromEntries(this.#properties),
      messages: this.#messages,
      events: this.#events,
      errors: this.#errors
    };
  }
};
var PlayerDataDownloadManager = class {
  #playerDataCollection;
  constructor() {
    this.#playerDataCollection = /* @__PURE__ */ new Map();
  }
  addPlayer(playerID) {
    this.#playerDataCollection.set(playerID, new PlayerDataCollection());
  }
  onProperty(playerID, property) {
    const playerProperty = this.#playerDataCollection.get(playerID);
    if (!playerProperty) {
      return;
    }
    playerProperty.onProperty(property);
  }
  onError(playerID, error) {
    const playerProperty = this.#playerDataCollection.get(playerID);
    if (!playerProperty) {
      return;
    }
    playerProperty.onError(error);
  }
  onMessage(playerID, message) {
    const playerProperty = this.#playerDataCollection.get(playerID);
    if (!playerProperty) {
      return;
    }
    playerProperty.onMessage(message);
  }
  onEvent(playerID, event) {
    const playerProperty = this.#playerDataCollection.get(playerID);
    if (!playerProperty) {
      return;
    }
    playerProperty.onEvent(event);
  }
  exportPlayerData(playerID) {
    const playerProperty = this.#playerDataCollection.get(playerID);
    if (!playerProperty) {
      throw new Error("Unable to find player");
    }
    return playerProperty.export();
  }
  deletePlayer(playerID) {
    this.#playerDataCollection.delete(playerID);
  }
};
var MainView = class extends UI7.Panel.Panel {
  #deletedPlayers;
  #downloadStore;
  #playerData;
  #playerIdsToPlayers;
  #domNodeIdsToPlayerIds;
  #activePlayerId = null;
  #view;
  #initialPlayersLoadedPromise;
  #initialPlayersLoadedPromiseResolve = () => {
  };
  #boundRenderMainPanel = this.renderMainPanel.bind(this);
  #boundMarkPlayerForDeletion = this.markPlayerForDeletion.bind(this);
  #boundMarkOtherPlayersForDeletion = this.markOtherPlayersForDeletion.bind(this);
  #boundExportPlayerData = this.exportPlayerData.bind(this);
  constructor(downloadStore = new PlayerDataDownloadManager(), view = DEFAULT_VIEW5) {
    super("media");
    this.#view = view;
    this.#playerData = /* @__PURE__ */ new Map();
    this.#playerIdsToPlayers = /* @__PURE__ */ new Map();
    this.#domNodeIdsToPlayerIds = /* @__PURE__ */ new Map();
    this.#initialPlayersLoadedPromise = new Promise((resolve) => {
      this.#initialPlayersLoadedPromiseResolve = resolve;
    });
    this.#deletedPlayers = /* @__PURE__ */ new Set();
    this.#downloadStore = downloadStore;
    this.requestUpdate();
    SDK2.TargetManager.TargetManager.instance().observeModels(MediaModel, this, { scoped: true });
  }
  performUpdate() {
    const input = {
      players: new Map(this.#playerData),
      activePlayerId: this.#activePlayerId,
      onPlayerSelected: this.#boundRenderMainPanel,
      onHidePlayer: this.#boundMarkPlayerForDeletion,
      onHideOtherPlayers: this.#boundMarkOtherPlayersForDeletion,
      onSavePlayerInfo: this.#boundExportPlayerData
    };
    this.#view(input, void 0, this.contentElement);
  }
  renderMainPanel(playerID) {
    if (!this.#playerData.has(playerID) || this.#activePlayerId === playerID) {
      return;
    }
    this.#activePlayerId = playerID;
    this.requestUpdate();
  }
  wasShown() {
    super.wasShown();
    for (const model of SDK2.TargetManager.TargetManager.instance().models(MediaModel, { scoped: true })) {
      this.#addEventListeners(model);
    }
  }
  willHide() {
    super.willHide();
    for (const model of SDK2.TargetManager.TargetManager.instance().models(MediaModel, { scoped: true })) {
      this.#removeEventListeners(model);
    }
  }
  modelAdded(model) {
    if (this.isShowing()) {
      this.#addEventListeners(model);
    }
  }
  modelRemoved(model) {
    this.#removeEventListeners(model);
  }
  #addEventListeners(mediaModel) {
    mediaModel.ensureEnabled();
    mediaModel.addEventListener("PlayerPropertiesChanged" /* PLAYER_PROPERTIES_CHANGED */, this.#propertiesChanged, this);
    mediaModel.addEventListener("PlayerEventsAdded" /* PLAYER_EVENTS_ADDED */, this.#eventsAdded, this);
    mediaModel.addEventListener("PlayerMessagesLogged" /* PLAYER_MESSAGES_LOGGED */, this.#messagesLogged, this);
    mediaModel.addEventListener("PlayerErrorsRaised" /* PLAYER_ERRORS_RAISED */, this.#errorsRaised, this);
    mediaModel.addEventListener("PlayerCreated" /* PLAYER_CREATED */, this.#playerCreated, this);
  }
  #removeEventListeners(mediaModel) {
    mediaModel.removeEventListener("PlayerPropertiesChanged" /* PLAYER_PROPERTIES_CHANGED */, this.#propertiesChanged, this);
    mediaModel.removeEventListener("PlayerEventsAdded" /* PLAYER_EVENTS_ADDED */, this.#eventsAdded, this);
    mediaModel.removeEventListener("PlayerMessagesLogged" /* PLAYER_MESSAGES_LOGGED */, this.#messagesLogged, this);
    mediaModel.removeEventListener("PlayerErrorsRaised" /* PLAYER_ERRORS_RAISED */, this.#errorsRaised, this);
    mediaModel.removeEventListener("PlayerCreated" /* PLAYER_CREATED */, this.#playerCreated, this);
  }
  #propertiesChanged(event) {
    for (const property of event.data.properties) {
      this.onProperty(event.data.playerId, property);
    }
  }
  #eventsAdded(event) {
    for (const ev of event.data.events) {
      this.onEvent(event.data.playerId, ev);
    }
  }
  #messagesLogged(event) {
    for (const message of event.data.messages) {
      this.onMessage(event.data.playerId, message);
    }
  }
  #errorsRaised(event) {
    for (const error of event.data.errors) {
      this.onError(event.data.playerId, error);
    }
  }
  #shouldPropagate(playerID) {
    return !this.#deletedPlayers.has(playerID) && this.#playerData.has(playerID);
  }
  onProperty(playerID, property) {
    if (!this.#shouldPropagate(playerID)) {
      return;
    }
    this.#downloadStore.onProperty(playerID, property);
    const data = this.#playerData.get(playerID);
    if (data) {
      data.properties.set(property.name, property.value);
      this.#playerData.set(playerID, { ...data });
      this.requestUpdate();
    }
  }
  onError(playerID, error) {
    if (!this.#shouldPropagate(playerID)) {
      return;
    }
    this.#downloadStore.onError(playerID, error);
    const data = this.#playerData.get(playerID);
    if (data) {
      data.errors.push(error);
      this.#playerData.set(playerID, { ...data });
      this.requestUpdate();
    }
  }
  onMessage(playerID, message) {
    if (!this.#shouldPropagate(playerID)) {
      return;
    }
    this.#downloadStore.onMessage(playerID, message);
    const data = this.#playerData.get(playerID);
    if (data) {
      data.messages.push(message);
      this.#playerData.set(playerID, { ...data });
      this.requestUpdate();
    }
  }
  onEvent(playerID, event) {
    if (!this.#shouldPropagate(playerID)) {
      return;
    }
    this.#downloadStore.onEvent(playerID, event);
    const data = this.#playerData.get(playerID);
    if (data) {
      data.events.push(event);
      this.#playerData.set(playerID, { ...data });
      this.requestUpdate();
    }
  }
  selectPlayerByDOMNodeId(domNodeId) {
    const playerId = this.#domNodeIdsToPlayerIds.get(domNodeId);
    if (!playerId) {
      return;
    }
    const player = this.#playerIdsToPlayers.get(playerId);
    if (player) {
      this.renderMainPanel(player.playerId);
    }
  }
  waitForInitialPlayers() {
    return this.#initialPlayersLoadedPromise;
  }
  #playerCreated(event) {
    const player = event.data;
    this.#playerIdsToPlayers.set(player.playerId, player);
    if (player.domNodeId) {
      this.#domNodeIdsToPlayerIds.set(player.domNodeId, player.playerId);
    }
    this.#playerData.set(player.playerId, {
      properties: /* @__PURE__ */ new Map(),
      messages: [],
      events: [],
      errors: []
    });
    this.#downloadStore.addPlayer(player.playerId);
    this.requestUpdate();
    this.#initialPlayersLoadedPromiseResolve();
  }
  markPlayerForDeletion(playerID) {
    this.#deletedPlayers.add(playerID);
    this.#playerData.delete(playerID);
    const player = this.#playerIdsToPlayers.get(playerID);
    if (player?.domNodeId) {
      this.#domNodeIdsToPlayerIds.delete(player.domNodeId);
    }
    this.#playerIdsToPlayers.delete(playerID);
    this.#downloadStore.deletePlayer(playerID);
    if (this.#activePlayerId === playerID) {
      this.#activePlayerId = null;
    }
    this.requestUpdate();
  }
  markOtherPlayersForDeletion(playerID) {
    for (const keyID of this.#playerData.keys()) {
      if (keyID !== playerID) {
        this.markPlayerForDeletion(keyID);
      }
    }
  }
  exportPlayerData(playerID) {
    const dump = this.#downloadStore.exportPlayerData(playerID);
    const uriContent = "data:application/octet-stream," + encodeURIComponent(JSON.stringify(dump, null, 2));
    const anchor = document.createElement("a");
    anchor.href = uriContent;
    anchor.download = playerID + ".json";
    anchor.click();
  }
};
export {
  MainView_exports as MainView,
  MediaModel_exports as MediaModel,
  PlayerDetailView_exports as PlayerDetailView,
  EventDisplayTable_exports as PlayerEventsView,
  PlayerListView_exports as PlayerListView,
  PlayerMessagesView_exports as PlayerMessagesView,
  PlayerPropertiesView_exports as PlayerPropertiesView,
  TickingFlameChart_exports as TickingFlameChart,
  TickingFlameChartHelpers_exports as TickingFlameChartHelpers
};
//# sourceMappingURL=media.js.map

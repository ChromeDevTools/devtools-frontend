// Copyright 2020 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import * as Common from '../../core/common/common.js';
import * as Host from '../../core/host/host.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as PerfUI from '../../ui/legacy/components/perf_ui/perf_ui.js';
import * as UI from '../../ui/legacy/legacy.js';
import * as ThemeSupport from '../../ui/legacy/theme_support/theme_support.js';
import { html, render } from '../../ui/lit/lit.js';
import { Bounds, formatMillisecondsToSeconds } from './TickingFlameChartHelpers.js';
const UIStrings = {
    /**
     * @description Name of an event shown in the hover popover of the media
     * panel timeline.
     * @example {Play} PH1
     */
    name: 'Name: {PH1}',
    /**
     * @description Duration of an event shown in the hover popover of the media
     * panel timeline, given as a start time and an end time in seconds.
     * @example {1.00s} PH1
     * @example {2.50s} PH2
     */
    duration: 'Duration: {PH1} - {PH2}',
    /**
     * @description Duration of an event that is still ongoing, shown in the
     * hover popover of the media panel timeline.
     * @example {1.00s} PH1
     */
    durationLive: 'Duration: {PH1} - LIVE!',
    /**
     * @description Time of an instantaneous event shown in the hover popover of
     * the media panel timeline.
     * @example {1.00s} PH1
     */
    time: 'Time: {PH1}',
};
const str_ = i18n.i18n.registerUIStrings('panels/media/TickingFlameChart.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);
const defaultFont = '11px ' + Host.Platform.fontFamily();
function getGroupDefaultTextColor() {
    return ThemeSupport.ThemeSupport.instance().getComputedValue('--sys-color-on-surface');
}
const DefaultStyle = () => ({
    height: 20,
    padding: 2,
    collapsible: 1 /* PerfUI.FlameChart.GroupCollapsibleState.NEVER */,
    font: defaultFont,
    color: getGroupDefaultTextColor(),
    backgroundColor: 'rgba(100 0 0 / 10%)',
    nestingLevel: 0,
    itemsHeight: 20,
    shareHeaderLine: false,
    useFirstLineForOverview: false,
    useDecoratorsForOverview: false,
});
export const HotColorScheme = ['#ffba08', '#faa307', '#f48c06', '#e85d04', '#dc2f02', '#d00000', '#9d0208'];
export const ColdColorScheme = ['#7400b8', '#6930c3', '#5e60ce', '#5390d9', '#4ea8de', '#48bfe3', '#56cfe1', '#64dfdf'];
function calculateFontColor(backgroundColor) {
    const parsedColor = Common.Color.parse(backgroundColor)?.as("hsl" /* Common.Color.Format.HSL */);
    // Dark background needs a light font.
    if (parsedColor && parsedColor.l < 0.5) {
        return '#eee';
    }
    return '#444';
}
/**
 * Renders the hover popover contents for an event on the timeline.
 */
export function renderEventPopover(input) {
    // clang-format off
    return html `
    <span>${i18nString(UIStrings.name, { PH1: input.title })}</span>
    <br>
    ${input.live ?
        html `<span>${i18nString(UIStrings.durationLive, { PH1: input.startTimeReadable })}</span>` :
        input.durationReadable !== undefined ?
            html `<span>${i18nString(UIStrings.duration, { PH1: input.startTimeReadable, PH2: input.durationReadable })}</span>` :
            html `<span>${i18nString(UIStrings.time, { PH1: input.startTimeReadable })}</span>`}
  `;
    // clang-format on
}
/**
 * Wrapper class for each event displayed on the timeline.
 */
export class Event {
    #timelineData;
    #setLive;
    #setComplete;
    #updateMaxTime;
    #selfIndex;
    #live;
    title;
    #color;
    #fontColor;
    constructor(timelineData, eventHandlers, eventProperties = { color: undefined, duration: undefined, level: 0, name: '', startTime: 0 }) {
        // These allow the event to privately change it's own data in the timeline.
        this.#timelineData = timelineData;
        this.#setLive = eventHandlers.setLive;
        this.#setComplete = eventHandlers.setComplete;
        this.#updateMaxTime = eventHandlers.updateMaxTime;
        // This is the index in the timelineData arrays we should be writing to.
        this.#selfIndex = this.#timelineData.entryLevels.length;
        this.#live = false;
        // Can't use the dict||or||default syntax, since NaN is a valid expected duration.
        const duration = eventProperties['duration'] === undefined ? 0 : eventProperties['duration'];
        this.#timelineData.entryLevels.push(eventProperties['level'] || 0);
        this.#timelineData.entryStartTimes.push(eventProperties['startTime'] || 0);
        this.#timelineData.entryTotalTimes.push(duration); // May initially push -1
        // If -1 was pushed, we need to update it. The set end time method helps with this.
        if (duration === -1) {
            this.endTime = -1;
        }
        this.title = eventProperties['name'] || '';
        this.#color = eventProperties['color'] || HotColorScheme[0];
        this.#fontColor = calculateFontColor(this.#color);
    }
    /**
     * The data shown in the hover popover for this event.
     */
    popoverInput() {
        const startTimeReadable = formatMillisecondsToSeconds(this.startTime, 2);
        const durationReadable = !this.#live && !isNaN(this.duration) ?
            formatMillisecondsToSeconds(this.duration + this.startTime, 2) :
            undefined;
        return {
            title: this.title,
            startTimeReadable,
            live: this.#live,
            durationReadable,
        };
    }
    /**
     * set an event to be "live" where it's ended time is always the chart maximum
     * or to be a fixed time.
     * @param time
     */
    set endTime(time) {
        // Setting end time to -1 signals that an event becomes live
        if (time === -1) {
            this.#timelineData.entryTotalTimes[this.#selfIndex] = this.#setLive(this.#selfIndex);
            this.#live = true;
        }
        else {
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
        // Round it
        return this.#timelineData.entryStartTimes[this.#selfIndex];
    }
    get duration() {
        return this.#timelineData.entryTotalTimes[this.#selfIndex];
    }
    get live() {
        return this.#live;
    }
}
class FlameChartWidget extends PerfUI.FlameChart.FlameChart {
    #onScroll;
    constructor(element) {
        super(new TickingFlameChartDataProvider(new Bounds(0, 1000, 30000, 1000), () => { }), new TickingFlameChartDelegate(), {}, element);
        this.disableRangeSelection();
        this.bindCanvasEvent('wheel', e => {
            const wheelEvent = e;
            // TODO: is this a good divisor? does it account for high precision scroll wheels?
            // low precision scroll wheels?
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
}
export const DEFAULT_VIEW = (input, _output, target) => {
    // clang-format off
    render(html `
    <devtools-widget
      class="flex-auto vbox"
      ${UI.Widget.widget(FlameChartWidget, {
        provider: input.dataProvider,
        chartDelegate: input.delegate,
        windowTimes: { min: input.windowTimes.low, max: input.windowTimes.high, animate: true },
        onScroll: input.onScroll,
    })}
    ></devtools-widget>
  `, target);
    // clang-format on
};
export class TickingFlameChart extends UI.Widget.VBox {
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
    constructor(elementOrOptions, view = DEFAULT_VIEW) {
        // @ts-expect-error
        super(elementOrOptions);
        this.#view = view;
        // set to update once per second _while the tab is active_
        this.#intervalTimer = 0;
        this.#lastTimestamp = 0;
        this.#canTick = true;
        this.#ticking = false;
        this.#isShown = false;
        // The max bounds for scroll-out.
        this.#bounds = new Bounds(0, 1000, 30000, 1000);
        // Create the data provider with the initial max bounds,
        // as well as a function to attempt bounds updating everywhere.
        this.#dataProvider = new TickingFlameChartDataProvider(this.#bounds, this.#updateMaxTime.bind(this));
        // Delegate doesn't do much for now.
        this.#delegate = new TickingFlameChartDelegate();
        this.performUpdate();
    }
    performUpdate() {
        this.#view({
            dataProvider: this.#dataProvider,
            delegate: this.#delegate,
            windowTimes: { low: this.#bounds.low, high: this.#bounds.high },
            onScroll: this.#boundOnScroll,
        }, undefined, this.contentElement);
    }
    /**
     * Add a marker with |properties| at |time|.
     */
    addMarker(properties) {
        properties['duration'] = NaN;
        this.startEvent(properties);
    }
    /**
     * Create an event which will be set to live by default.
     */
    startEvent(properties) {
        // Make sure that an unspecified event gets live duration.
        // Have to check for undefined, since NaN is allowed but evaluates to false.
        if (properties['duration'] === undefined) {
            properties['duration'] = -1;
        }
        const time = properties['startTime'] || 0;
        // Event has to be created before the updateMaxTime call.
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
        }
        else {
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
        ThemeSupport.ThemeSupport.instance().removeEventListener(ThemeSupport.ThemeChangeEvent.eventName, this.#onThemeChanged);
        if (this.#ticking) {
            this.#stop();
        }
    }
    wasShown() {
        super.wasShown();
        this.#isShown = true;
        ThemeSupport.ThemeSupport.instance().addEventListener(ThemeSupport.ThemeChangeEvent.eventName, this.#onThemeChanged);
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
        // 16 ms is roughly 60 fps.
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
}
/**
 * Doesn't do much right now, but can be used in the future for selecting events.
 */
class TickingFlameChartDelegate {
    windowChanged(_windowStartTime, _windowEndTime, _animate) {
    }
    updateRangeSelection(_startTime, _endTime) {
    }
    updateSelectedGroup(_flameChart, _group) {
    }
}
class TickingFlameChartDataProvider {
    #updateMaxTimeHandle;
    #bounds;
    #liveEvents;
    #eventMap;
    #timelineData;
    #maxLevel;
    constructor(initialBounds, updateMaxTime) {
        // do _not_ call this method from within this class - only for passing to events.
        this.#updateMaxTimeHandle = updateMaxTime;
        this.#bounds = initialBounds;
        // All the events which should have their time updated when the chart ticks.
        this.#liveEvents = new Set();
        // All events.
        // Map<Event>
        this.#eventMap = new Map();
        // Contains the numerical indices. This is passed as a reference to the events
        // so that they can update it when they change.
        this.#timelineData = PerfUI.FlameChart.FlameChartTimelineData.createEmpty();
        // The current sum of all group heights.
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
                track: null,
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
        properties['level'] = properties['level'] || 0;
        if (properties['level'] > this.#maxLevel) {
            throw new Error(`level ${properties['level']} is above the maximum allowed of ${this.#maxLevel}`);
        }
        const event = new Event(this.#timelineData, {
            setLive: this.#setLive.bind(this),
            setComplete: this.#setComplete.bind(this),
            updateMaxTime: this.#updateMaxTimeHandle,
        }, properties);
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
            // force recalculation of all live events.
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
        // value is always [0, X] so we need to add lower bound
        value += Math.round(this.#bounds.low);
        // Magic numbers of pre-calculated logorithms.
        // we want to show additional decimals at the time when two adjacent labels
        // would otherwise show the same number. At 3840 pixels wide, that cutoff
        // happens to be about 30 seconds for one decimal and 2.8 for two decimals.
        if (this.#bounds.range < 2800) {
            return formatMillisecondsToSeconds(value, 2);
        }
        if (this.#bounds.range < 30000) {
            return formatMillisecondsToSeconds(value, 1);
        }
        return formatMillisecondsToSeconds(value, 0);
    }
    canJumpToEntry(_entryIndex) {
        return false;
    }
}
//# sourceMappingURL=TickingFlameChart.js.map
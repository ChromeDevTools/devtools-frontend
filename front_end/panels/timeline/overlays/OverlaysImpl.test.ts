// Copyright 2024 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../../core/common/common.js';
import * as AiAssistanceModels from '../../../models/ai_assistance/ai_assistance.js';
import * as Trace from '../../../models/trace/trace.js';
import {mockAidaClient} from '../../../testing/AiAssistanceHelpers.js';
import {
  cleanTextContent,
  dispatchClickEvent,
  dispatchInputEvent,
  doubleRaf,
  renderElementIntoDOM,
} from '../../../testing/DOMHelpers.js';
import {updateHostConfig} from '../../../testing/EnvironmentHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../../testing/LocaleHelpers.js';
import {setupRuntimeHooks} from '../../../testing/RuntimeHelpers.js';
import {
  makeInstantEvent,
  microsecondsTraceWindow,
  MockFlameChartDelegate,
} from '../../../testing/TraceHelpers.js';
import {TraceLoader} from '../../../testing/TraceLoader.js';
import * as Dialogs from '../../../ui/components/dialogs/dialogs.js';
import * as PerfUI from '../../../ui/legacy/components/perf_ui/perf_ui.js';
import * as UI from '../../../ui/legacy/legacy.js';
import * as Timeline from '../timeline.js';

import * as Components from './components/components.js';
import * as Overlays from './overlays.js';

const FAKE_OVERLAY_ENTRY_QUERIES: Overlays.Overlays.OverlayEntryQueries = {
  parsedTrace() {
    return null;
  },
  isEntryCollapsedByUser() {
    return false;
  },
  firstVisibleParentForEntry() {
    return null;
  },
};

/**
 * The Overlays expects to be provided with both the main and network charts
 * and data providers. This function creates all of those and optionally sets
 * the trace data for the providers if it is provided.
 */
function createCharts(parsedTrace?: Trace.TraceModel.ParsedTrace): Overlays.Overlays.TimelineCharts {
  const mainProvider = new Timeline.TimelineFlameChartDataProvider.TimelineFlameChartDataProvider();
  const networkProvider = new Timeline.TimelineFlameChartNetworkDataProvider.TimelineFlameChartNetworkDataProvider();
  if (parsedTrace) {
    const entityMapper = new Trace.EntityMapper.EntityMapper(parsedTrace);
    mainProvider.setModel(parsedTrace, entityMapper);
    networkProvider.setModel(parsedTrace, entityMapper);
  }

  const delegate = new MockFlameChartDelegate();
  const mainChart = new PerfUI.FlameChart.FlameChart(mainProvider, delegate);
  const networkChart = new PerfUI.FlameChart.FlameChart(networkProvider, delegate);

  renderElementIntoDOM(mainChart, {allowMultipleChildren: true});
  renderElementIntoDOM(networkChart, {allowMultipleChildren: true});

  if (parsedTrace) {
    // Force the charts to render. Normally the TimelineFlameChartView would do
    // this, but we aren't creating one for these tests.
    mainChart.update();
    networkChart.update();
  }

  return {
    mainProvider,
    mainChart,
    networkProvider,
    networkChart,
  };
}

/**
 * Returns the `EntryLabelOverlay` widget rendered into an `ENTRY_LABEL`
 * overlay element.
 */
function getEntryLabelOverlayWidget(overlayElement: HTMLElement): Components.EntryLabelOverlay.EntryLabelOverlay {
  const widgetElement = overlayElement.querySelector('devtools-widget');
  assert.isOk(widgetElement);
  const widget = UI.Widget.Widget.get(widgetElement);
  assert.instanceOf(widget, Components.EntryLabelOverlay.EntryLabelOverlay);
  return widget;
}

describe('Overlays', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  setupRuntimeHooks();
  let showFreDialogStub: sinon.SinonStub<Parameters<typeof Dialogs.FreDialog.FreDialog.show>, Promise<boolean>>;
  beforeEach(() => {
    showFreDialogStub = sinon.stub(Dialogs.FreDialog.FreDialog, 'show');
  });

  it('can calculate the x position of an event based on the dimensions and its timestamp', async () => {
    const flameChartsContainer = document.createElement('div');
    const mainFlameChartsContainer = flameChartsContainer.createChild('div');
    const networkFlameChartsContainer = flameChartsContainer.createChild('div');
    const container = flameChartsContainer.createChild('div');

    const overlays = new Overlays.Overlays.Overlays({
      container,
      flameChartsContainers: {
        main: mainFlameChartsContainer,
        network: networkFlameChartsContainer,
      },
      charts: createCharts(),
      entryQueries: FAKE_OVERLAY_ENTRY_QUERIES,
    });

    // Set up the dimensions so it is 100px wide
    overlays.updateChartDimensions('main', {
      widthPixels: 100,
      heightPixels: 50,
      scrollOffsetPixels: 0,
      allGroupsCollapsed: false,
    });
    overlays.updateChartDimensions('network', {
      widthPixels: 100,
      heightPixels: 50,
      scrollOffsetPixels: 0,
      allGroupsCollapsed: false,
    });

    const windowMin = Trace.Types.Timing.Micro(0);
    const windowMax = Trace.Types.Timing.Micro(100);
    // Set the visible window to be 0-100 microseconds
    overlays.updateVisibleWindow(Trace.Helpers.Timing.traceWindowFromMicroSeconds(windowMin, windowMax));

    // Now set an event to be at 50 microseconds.
    const event = makeInstantEvent('test-event', 50);

    const xPosition = overlays.xPixelForEventStartOnChart(event);
    assert.strictEqual(xPosition, 50);
  });

  it('can calculate the y position of a main chart event', async function() {
    const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev.json.gz', {withModificationsManager: true});
    const charts = createCharts(parsedTrace);

    const flameChartsContainer = document.createElement('div');
    const mainFlameChartsContainer = flameChartsContainer.createChild('div');
    const networkFlameChartsContainer = flameChartsContainer.createChild('div');
    const container = flameChartsContainer.createChild('div');

    const overlays = new Overlays.Overlays.Overlays({
      container,
      flameChartsContainers: {
        main: mainFlameChartsContainer,
        network: networkFlameChartsContainer,
      },
      charts,
      entryQueries: FAKE_OVERLAY_ENTRY_QUERIES,
    });

    overlays.updateChartDimensions('main', {
      widthPixels: 1000,
      heightPixels: 500,
      scrollOffsetPixels: 0,
      allGroupsCollapsed: false,
    });
    overlays.updateChartDimensions('network', {
      widthPixels: 1000,
      heightPixels: 200,
      scrollOffsetPixels: 0,
      allGroupsCollapsed: false,
    });

    // Set the visible window to be the entire trace.
    overlays.updateVisibleWindow(parsedTrace.data.Meta.traceBounds);

    const event = charts.mainProvider.eventByIndex?.(50);
    assert.isOk(event);
    const yPixel = overlays.yPixelForEventOnChart(event);
    // The Y offset for the main chart is 280px, but we add 208px on (200px for the
    // network chart, and 8px for the re-size handle) giving us the expected
    // 441px.
    assert.strictEqual(yPixel, 488);
  });

  it('can adjust the y position of a main chart event when the network track is collapsed', async function() {
    const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev.json.gz', {withModificationsManager: true});
    const charts = createCharts(parsedTrace);

    const flameChartsContainer = document.createElement('div');
    const mainFlameChartsContainer = flameChartsContainer.createChild('div');
    const networkFlameChartsContainer = flameChartsContainer.createChild('div');
    const container = flameChartsContainer.createChild('div');

    const overlays = new Overlays.Overlays.Overlays({
      container,
      flameChartsContainers: {
        main: mainFlameChartsContainer,
        network: networkFlameChartsContainer,
      },
      charts,
      entryQueries: FAKE_OVERLAY_ENTRY_QUERIES,
    });

    overlays.updateChartDimensions('main', {
      widthPixels: 1000,
      heightPixels: 500,
      scrollOffsetPixels: 0,
      allGroupsCollapsed: false,
    });
    overlays.updateChartDimensions('network', {
      widthPixels: 1000,
      heightPixels: 34,
      scrollOffsetPixels: 0,
      // Make the network track collapsed
      allGroupsCollapsed: true,
    });

    // Set the visible window to be the entire trace.
    overlays.updateVisibleWindow(parsedTrace.data.Meta.traceBounds);

    const event = charts.mainProvider.eventByIndex?.(50);
    assert.isOk(event);
    const yPixel = overlays.yPixelForEventOnChart(event);
    // The Y offset for the main chart is 280px, but we add 34px on (the height
    // of the collapsed network chart, with no resizer bar as it is hidden when
    // the network track is collapsed). This gives us 280+34 = 314.
    assert.strictEqual(yPixel, 314);
  });

  it('can calculate the y position of a network chart event', async function() {
    const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev.json.gz', {withModificationsManager: true});
    const charts = createCharts(parsedTrace);

    const flameChartsContainer = document.createElement('div');
    const mainFlameChartsContainer = flameChartsContainer.createChild('div');
    const networkFlameChartsContainer = flameChartsContainer.createChild('div');
    const container = flameChartsContainer.createChild('div');

    const overlays = new Overlays.Overlays.Overlays({
      container,
      flameChartsContainers: {
        main: mainFlameChartsContainer,
        network: networkFlameChartsContainer,
      },
      charts,
      entryQueries: FAKE_OVERLAY_ENTRY_QUERIES,
    });

    overlays.updateChartDimensions('main', {
      widthPixels: 1000,
      heightPixels: 500,
      scrollOffsetPixels: 0,
      allGroupsCollapsed: false,
    });
    overlays.updateChartDimensions('network', {
      widthPixels: 1000,
      heightPixels: 200,
      scrollOffsetPixels: 0,
      allGroupsCollapsed: false,
    });

    // Set the visible window to be the entire trace.
    overlays.updateVisibleWindow(parsedTrace.data.Meta.traceBounds);

    // Fake the level being visible: because we don't fully render the chart we
    // need to fake this for this test.
    sinon.stub(charts.networkChart, 'levelIsVisible').callsFake(() => true);

    // Find an event on the network chart
    const event = charts.networkProvider.eventByIndex?.(0);
    assert.isOk(event);
    const yPixel = overlays.yPixelForEventOnChart(event);
    // This event is in the first level, but the first level has some offset
    // above it to allow for the header row and the row with the timestamps on
    // it, hence why this value is not 0px.
    assert.strictEqual(yPixel, 34);
  });

  describe('rendering overlays', () => {
    function setupChartWithDimensionsAndAnnotationOverlayListeners(parsedTrace: Trace.TraceModel.ParsedTrace): {
      container: HTMLElement,
      overlays: Overlays.Overlays.Overlays,
      charts: Overlays.Overlays.TimelineCharts,
    } {
      const charts = createCharts(parsedTrace);

      const flameChartsContainer = document.createElement('div');
      const mainFlameChartsContainer = flameChartsContainer.createChild('div');
      const networkFlameChartsContainer = flameChartsContainer.createChild('div');
      const container = flameChartsContainer.createChild('div');

      const overlays = new Overlays.Overlays.Overlays({
        container,
        flameChartsContainers: {
          main: mainFlameChartsContainer,
          network: networkFlameChartsContainer,
        },
        charts,
        entryQueries: {
          ...FAKE_OVERLAY_ENTRY_QUERIES,
          parsedTrace() {
            return parsedTrace;
          },
        },
      });
      const currManager = Timeline.ModificationsManager.ModificationsManager.activeManager();
      // The Annotations Overlays are added through the ModificationsManager listener
      currManager?.addEventListener(Timeline.ModificationsManager.AnnotationModifiedEvent.eventName, async event => {
        const {overlay, action} = (event as Timeline.ModificationsManager.AnnotationModifiedEvent);
        if (action === 'Add') {
          overlays.add(overlay);
        }
        await overlays.update();
      });

      // When an annotation overlay is removed, this event is dispatched to the Modifications Manager.
      overlays.addEventListener(Overlays.Overlays.AnnotationOverlayActionEvent.eventName, async event => {
        const {overlay, action} = (event as Overlays.Overlays.AnnotationOverlayActionEvent);
        if (action === 'Remove') {
          overlays.remove(overlay);
        }
        await overlays.update();
      });

      overlays.updateChartDimensions('main', {
        widthPixels: 1000,
        heightPixels: 500,
        scrollOffsetPixels: 0,
        allGroupsCollapsed: false,
      });
      overlays.updateChartDimensions('network', {
        widthPixels: 1000,
        heightPixels: 200,
        scrollOffsetPixels: 0,
        allGroupsCollapsed: false,
      });

      // Set the visible window to be the entire trace.
      overlays.updateVisibleWindow(parsedTrace.data.Meta.traceBounds);
      return {overlays, container, charts};
    }

    async function createAnnotationsLabelElement(
        context: Mocha.Suite|Mocha.Context|null, file: string, entryIndex: number, label?: string,
        isEventOnMainChart = true): Promise<{
      elementsWrapper: HTMLElement,
      inputField: HTMLElement,
      overlays: Overlays.Overlays.Overlays,
      event: Trace.Types.Events.Event,
      component: Components.EntryLabelOverlay.EntryLabelOverlay,
    }> {
      const parsedTrace = await TraceLoader.traceEngine(context, file, {withModificationsManager: true});
      const {overlays, container, charts} = setupChartWithDimensionsAndAnnotationOverlayListeners(parsedTrace);
      // The entry label widget is only created once its element is connected.
      renderElementIntoDOM(container, {allowMultipleChildren: true});
      let event;
      if (isEventOnMainChart) {
        event = charts.mainProvider.eventByIndex?.(entryIndex);
      } else {
        event = charts.networkProvider.eventByIndex?.(entryIndex);
      }
      assert.isOk(event);

      // Create an entry label overlay
      Timeline.ModificationsManager.ModificationsManager.activeManager()?.createAnnotation(
          {
            type: 'ENTRY_LABEL',
            entry: event,
            label: label ?? '',
          },
          {loadedFromFile: false, muteAriaNotifications: false});
      await overlays.update();
      await UI.Widget.Widget.allUpdatesComplete;

      // Ensure that the overlay was created.
      const overlayDOM = container.querySelector<HTMLElement>('.overlay-type-ENTRY_LABEL');
      assert.isOk(overlayDOM);
      const component = getEntryLabelOverlayWidget(overlayDOM);
      const elementsWrapper = component.contentElement.querySelector<HTMLElement>('.label-parts-wrapper');
      assert.isOk(elementsWrapper);
      const inputField = elementsWrapper.querySelector<HTMLElement>('.input-field');
      assert.isOk(inputField);

      return {elementsWrapper, inputField, overlays, event, component};
    }

    it('can render an entry selected overlay', async function() {
      const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev.json.gz', {withModificationsManager: true});
      const {overlays, container, charts} = setupChartWithDimensionsAndAnnotationOverlayListeners(parsedTrace);
      const event = charts.mainProvider.eventByIndex?.(50);
      assert.isOk(event);

      overlays.add({
        type: 'ENTRY_SELECTED',
        entry: event,
      });
      await overlays.update();

      // Ensure that the overlay was created.
      const overlayDOM = container.querySelector<HTMLElement>('.overlay-type-ENTRY_SELECTED');
      assert.isOk(overlayDOM);
    });

    it('renders an ENTRY_OUTLINE even if the entry is also the ENTRY_SELECTED entry', async function() {
      const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev.json.gz', {withModificationsManager: true});
      const {overlays, container, charts} = setupChartWithDimensionsAndAnnotationOverlayListeners(parsedTrace);
      const event = charts.mainProvider.eventByIndex?.(50);
      assert.isOk(event);
      overlays.add({
        type: 'ENTRY_OUTLINE',
        entry: event,
        outlineReason: 'ERROR',
      });
      await overlays.update();

      const outlineVisible =
          container.querySelector<HTMLElement>('.overlay-type-ENTRY_OUTLINE')?.style.display === 'block';
      assert.isTrue(outlineVisible, 'The ENTRY_OUTLINE should be visible');

      // Now make a selected entry too
      overlays.add({
        type: 'ENTRY_SELECTED',
        entry: event,
      });
      await overlays.update();
      const outlineStillVisible =
          container.querySelector<HTMLElement>('.overlay-type-ENTRY_OUTLINE')?.style.display === 'block';
      assert.isTrue(outlineStillVisible, 'The ENTRY_OUTLINE should be visible');
    });

    it('positions a COMMENT_PIN element over its entry with the same bounds as an ENTRY_OUTLINE', async function() {
      const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev.json.gz', {withModificationsManager: true});
      const {overlays, charts} = setupChartWithDimensionsAndAnnotationOverlayListeners(parsedTrace);
      const event = charts.mainProvider.eventByIndex?.(50);
      assert.isOk(event);
      const outline = overlays.add({type: 'ENTRY_OUTLINE', entry: event, outlineReason: 'ERROR'});
      const commentPin = overlays.add({type: 'COMMENT_PIN', entry: event, commentThreadId: 'thread-1'});
      await overlays.update();

      const outlineElement = overlays.elementForOverlay(outline);
      const commentPinElement = overlays.elementForOverlay(commentPin);
      assert.isOk(outlineElement);
      assert.isOk(commentPinElement);
      assert.strictEqual(commentPinElement.style.display, 'block');
      assert.strictEqual(commentPinElement.style.left, outlineElement.style.left);
      assert.strictEqual(commentPinElement.style.top, outlineElement.style.top);
      assert.strictEqual(commentPinElement.style.width, outlineElement.style.width);
      assert.strictEqual(commentPinElement.style.height, outlineElement.style.height);
    });

    it('renders the COMMENT_PIN element as an empty box', async function() {
      const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev.json.gz', {withModificationsManager: true});
      const {overlays, charts} = setupChartWithDimensionsAndAnnotationOverlayListeners(parsedTrace);
      const event = charts.mainProvider.eventByIndex?.(50);
      assert.isOk(event);
      const commentPin = overlays.add({type: 'COMMENT_PIN', entry: event, commentThreadId: 'thread-1'});
      await overlays.update();

      const commentPinElement = overlays.elementForOverlay(commentPin);
      assert.isOk(commentPinElement);
      assert.strictEqual(commentPinElement.childElementCount, 0);
    });

    it('hides the COMMENT_PIN element when its entry is outside the visible window', async function() {
      const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev.json.gz', {withModificationsManager: true});
      const {overlays, charts} = setupChartWithDimensionsAndAnnotationOverlayListeners(parsedTrace);
      const event = charts.mainProvider.eventByIndex?.(50);
      assert.isOk(event);
      const commentPin = overlays.add({type: 'COMMENT_PIN', entry: event, commentThreadId: 'thread-1'});
      await overlays.update();
      const commentPinElement = overlays.elementForOverlay(commentPin);
      assert.isOk(commentPinElement);
      assert.strictEqual(commentPinElement.style.display, 'block');

      const {endTime} = Trace.Helpers.Timing.eventTimingsMicroSeconds(event);
      overlays.updateVisibleWindow(Trace.Helpers.Timing.traceWindowFromMicroSeconds(
          Trace.Types.Timing.Micro(endTime + 1_000), Trace.Types.Timing.Micro(endTime + 10_000)));
      await overlays.update();

      assert.strictEqual(commentPinElement.style.display, 'none');
    });

    it('dispatches OverlaysUpdated once per update() after positioning overlay elements', async function() {
      const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev.json.gz', {withModificationsManager: true});
      const {overlays, charts} = setupChartWithDimensionsAndAnnotationOverlayListeners(parsedTrace);
      const event = charts.mainProvider.eventByIndex?.(50);
      assert.isOk(event);
      // Two overlays, so a dispatch inside the per-overlay loop fires twice.
      overlays.add({type: 'ENTRY_OUTLINE', entry: event, outlineReason: 'ERROR'});
      const commentPin = overlays.add({type: 'COMMENT_PIN', entry: event, commentThreadId: 'thread-1'});

      const displayAtDispatch: Array<string|undefined> = [];
      overlays.addEventListener(Overlays.Overlays.OverlaysUpdated.eventName, () => {
        displayAtDispatch.push(overlays.elementForOverlay(commentPin)?.style.display);
      });
      await overlays.update();
      assert.deepEqual(displayAtDispatch, ['block']);

      await overlays.update();
      assert.deepEqual(displayAtDispatch, ['block', 'block']);
    });

    it('only ever renders a single selected overlay', async function() {
      const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev.json.gz', {withModificationsManager: true});
      const {overlays, container, charts} = setupChartWithDimensionsAndAnnotationOverlayListeners(parsedTrace);
      const event1 = charts.mainProvider.eventByIndex?.(50);
      const event2 = charts.mainProvider.eventByIndex?.(51);
      assert.isOk(event1);
      assert.isOk(event2);

      overlays.add({
        type: 'ENTRY_SELECTED',
        entry: event1,
      });
      await overlays.update();
      overlays.add({
        type: 'ENTRY_SELECTED',
        entry: event2,
      });
      await overlays.update();

      // There should only be one of these
      const entrySelectedOverlays = container.querySelectorAll<HTMLElement>('.overlay-type-ENTRY_SELECTED');
      assert.lengthOf(entrySelectedOverlays, 1);
    });

    it('can render entry label overlay', async function() {
      const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev.json.gz', {withModificationsManager: true});
      const {overlays, container, charts} = setupChartWithDimensionsAndAnnotationOverlayListeners(parsedTrace);
      const event = charts.mainProvider.eventByIndex?.(50);
      assert.isOk(event);

      overlays.add({
        type: 'ENTRY_LABEL',
        entry: event,
        label: 'entry label',
      });
      await overlays.update();

      // Ensure that the overlay was created.
      const overlayDOM = container.querySelector<HTMLElement>('.overlay-type-ENTRY_LABEL');
      assert.isOk(overlayDOM);
    });

    it('can render entries link overlay and start creating link', async function() {
      const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev.json.gz', {withModificationsManager: true});
      const {overlays, container, charts} = setupChartWithDimensionsAndAnnotationOverlayListeners(parsedTrace);
      renderElementIntoDOM(container, {allowMultipleChildren: true});
      const eventFrom = charts.mainProvider.eventByIndex?.(50);
      const eventTo = charts.mainProvider.eventByIndex?.(51);
      assert.isOk(eventFrom);
      assert.isOk(eventTo);

      const linkOverlay = overlays.add({
        type: 'ENTRIES_LINK',
        entryFrom: eventFrom,
        entryTo: eventTo,
        state: Trace.Types.File.EntriesLinkState.CREATION_NOT_STARTED,
      });
      await overlays.update();
      await UI.Widget.Widget.allUpdatesComplete;

      const overlayDOM = container.querySelector<HTMLElement>('.overlay-type-ENTRIES_LINK');
      assert.isNotNull(overlayDOM);
      const createLinkIcon = overlayDOM.querySelector<HTMLElement>('.create-link-icon');
      assert.isNotNull(createLinkIcon);

      const startCreatingSpy = sinon.spy();
      overlayDOM.addEventListener(Components.EntriesLinkOverlay.EntryLinkStartCreating.eventName, startCreatingSpy);
      dispatchClickEvent(createLinkIcon);
      await UI.Widget.Widget.allUpdatesComplete;

      sinon.assert.calledOnce(startCreatingSpy);
      assert.strictEqual(linkOverlay.state, Trace.Types.File.EntriesLinkState.PENDING_TO_EVENT);
      const line = overlayDOM.querySelector<SVGLineElement>('line');
      assert.strictEqual(line?.style.display, 'block');
    });

    it('dispatches an event when the entry label overlay is clicked', async function() {
      const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev.json.gz', {withModificationsManager: true});
      const {overlays, container, charts} = setupChartWithDimensionsAndAnnotationOverlayListeners(parsedTrace);
      const event = charts.mainProvider.eventByIndex?.(50);
      assert.isOk(event);

      overlays.add({
        type: 'ENTRY_LABEL',
        entry: event,
        label: 'entry label',
      });
      await overlays.update();

      // Ensure that the overlay was created.
      const overlayDOM = container.querySelector<HTMLElement>('.overlay-type-ENTRY_LABEL');
      assert.isOk(overlayDOM);

      const overlayClick = new Promise<Trace.Types.Overlays.EntryLabel>(resolve => {
        overlays.addEventListener(Overlays.Overlays.EntryLabelMouseClick.eventName, e => {
          const event = e as Overlays.Overlays.EntryLabelMouseClick;
          resolve(event.overlay);
        }, {once: true});
      });

      dispatchClickEvent(overlayDOM);
      const overlayFromEvent = await overlayClick;
      // Check that the event was dispatched on the right overlay.
      assert.deepEqual(overlayFromEvent, {
        type: 'ENTRY_LABEL',
        entry: event,
        label: 'entry label',
      });
    });

    it('should show FRE dialog on the ai suggestion button click if the `ai-annotations-enabled` setting is off',
       async function() {
         updateHostConfig({
           devToolsAiGeneratedTimelineLabels: {
             enabled: true,
           },
           aidaAvailability: {
             enabled: true,
           },
         });
         Common.Settings.Settings.instance().createSetting('ai-annotations-enabled', false).set(false);
         const {elementsWrapper, inputField} = await createAnnotationsLabelElement(this, 'web-dev.json.gz', 50);

         // Double click on the label box to make it editable and focus on it
         inputField.dispatchEvent(new FocusEvent('dblclick', {bubbles: true}));
         await UI.Widget.Widget.allUpdatesComplete;

         const aiLabelButtonWrapper =
             elementsWrapper.querySelector<HTMLElement>('.ai-label-button-wrapper') as HTMLSpanElement;
         assert.isOk(aiLabelButtonWrapper);
         const aiButton = aiLabelButtonWrapper.querySelector<HTMLElement>('.ai-label-button') as HTMLSpanElement;
         assert.isOk(aiButton);

         // This dialog should not be visible unless the `generate annotation` button is clicked
         assert.isFalse(showFreDialogStub.called, 'Expected FreDialog to be not shown but it\'s shown');
         aiButton.dispatchEvent(new FocusEvent('click', {bubbles: true}));
         await UI.Widget.Widget.allUpdatesComplete;

         // This dialog should be visible
         assert.isTrue(showFreDialogStub.called, 'Expected FreDialog to be shown but it\'s not shown');

         const customLearnMoreButtonTitle = showFreDialogStub.lastCall.args[0].learnMoreButtonText;
         assert.exists(
             customLearnMoreButtonTitle, 'Expected FreDialog to have a custom button title but it\'s not provided');
         assert.deepEqual(customLearnMoreButtonTitle.toString(), 'Learn more');
       });

    it('should not show FRE dialog on the ai suggestion button click if the `ai-annotations-enabled` setting is on',
       async function() {
         updateHostConfig({
           devToolsAiGeneratedTimelineLabels: {
             enabled: true,
           },
           aidaAvailability: {
             enabled: true,
           },
         });
         Common.Settings.Settings.instance().createSetting('ai-annotations-enabled', false).set(true);
         const {elementsWrapper, inputField} = await createAnnotationsLabelElement(this, 'web-dev.json.gz', 50);

         // Double click on the label box to make it editable and focus on it
         inputField.dispatchEvent(new FocusEvent('dblclick', {bubbles: true}));
         await UI.Widget.Widget.allUpdatesComplete;

         const aiLabelButtonWrapper =
             elementsWrapper.querySelector<HTMLElement>('.ai-label-button-wrapper') as HTMLSpanElement;

         assert.isOk(aiLabelButtonWrapper);
         const aiButton = aiLabelButtonWrapper.querySelector<HTMLElement>('.ai-label-button') as HTMLSpanElement;
         assert.isOk(aiButton);

         aiButton.dispatchEvent(new FocusEvent('click', {bubbles: true}));
         // This dialog should not be visible on the `generate label` button click since the setting is already on
         assert.isFalse(showFreDialogStub.called, 'Expected FreDialog to be shown but it\'s not shown');
       });

    it('toggles overlays container display', async function() {
      const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev.json.gz', {withModificationsManager: true});
      const {overlays, container} = setupChartWithDimensionsAndAnnotationOverlayListeners(parsedTrace);

      overlays.toggleAllOverlaysDisplayed(true);
      await overlays.update();

      assert.strictEqual(container.style.display, 'block');

      overlays.toggleAllOverlaysDisplayed(false);
      await overlays.update();

      assert.strictEqual(container.style.display, 'none');

      overlays.toggleAllOverlaysDisplayed(true);
      await overlays.update();

      assert.strictEqual(container.style.display, 'block');
    });

    it('only renders one TIMESTAMP_MARKER as it is a singleton', async function() {
      const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev.json.gz', {withModificationsManager: true});
      const {overlays, container} = setupChartWithDimensionsAndAnnotationOverlayListeners(parsedTrace);
      overlays.add({
        type: 'TIMESTAMP_MARKER',
        timestamp: parsedTrace.data.Meta.traceBounds.min,
      });
      overlays.add({
        type: 'TIMESTAMP_MARKER',
        timestamp: parsedTrace.data.Meta.traceBounds.max,
      });
      await overlays.update();
      assert.lengthOf(container.children, 1);
    });

    it('can render provided label for entry label overlay', async function() {
      const {inputField} = await createAnnotationsLabelElement(this, 'web-dev.json.gz', 50, 'entry label');
      assert.strictEqual(inputField?.innerText, 'entry label');
    });

    it('generates a label when the user clicks "Generate" if the setting is enabled', async function() {
      updateHostConfig({
        devToolsAiGeneratedTimelineLabels: {
          enabled: true,
        },
        aidaAvailability: {
          enabled: true,
        },
      });

      const {elementsWrapper, inputField, component, overlays} =
          await createAnnotationsLabelElement(this, 'web-dev.json.gz', 50);
      Common.Settings.Settings.instance().createSetting('ai-annotations-enabled', false).set(true);

      const generateButton = elementsWrapper.querySelector<HTMLElement>('.ai-label-button');
      assert.isOk(generateButton, 'could not find "Generate label" button');
      assert.isTrue(generateButton.classList.contains('enabled'));
      const performanceAnnotations = new AiAssistanceModels.PerformanceAnnotations.PerformanceAnnotations({
        aidaClient: mockAidaClient([[{
          explanation: 'This is an interesting entry',
          metadata: {
            rpcGlobalId: 123,
          },
        }]]),
      });
      component.overridePerformanceAnnotationsForTest(performanceAnnotations);

      // The Agent call is async, so wait for the label update to ensure the UI is updated.
      const updateEvent = new Promise<void>(resolve => {
        overlays.addEventListener(Overlays.Overlays.AnnotationOverlayActionEvent.eventName, event => {
          if ((event as Overlays.Overlays.AnnotationOverlayActionEvent).action === 'Update') {
            resolve();
          }
        });
      });
      dispatchClickEvent(generateButton);
      await updateEvent;
      await UI.Widget.Widget.allUpdatesComplete;

      assert.strictEqual(inputField.innerHTML, 'This is an interesting entry');
    });

    it('"Generate label" button does not appear on tracks other than main', async function() {
      const {elementsWrapper} =
          await createAnnotationsLabelElement(this, 'web-dev.json.gz', 0, '', /* isEventOnMainChart */ false);
      const generateButton = elementsWrapper.querySelector<HTMLElement>('.ai-label-button');
      // The button should not appear next to a network event
      assert.isNotOk(generateButton, 'could not find "Generate label" button');
    });

    it('shows correct tooltip on the `generate ai label` hover for the users with logging enabled', async function() {
      updateHostConfig({
        devToolsAiGeneratedTimelineLabels: {
          enabled: true,
        },
        aidaAvailability: {
          enabled: true,
        },
      });
      const {elementsWrapper} = await createAnnotationsLabelElement(this, 'web-dev.json.gz', 50);

      const aiLabelButtonWrapper =
          elementsWrapper.querySelector<HTMLElement>('.ai-label-button-wrapper') as HTMLSpanElement;
      assert.isOk(aiLabelButtonWrapper);

      const tooltip = aiLabelButtonWrapper.querySelector('devtools-tooltip');
      assert.isOk(tooltip);
      assert.strictEqual(
          cleanTextContent(tooltip.innerText),
          'The selected call stack is sent to Google. This data may be seen by human reviewers to improve this feature. This is an experimental AI feature and won’t always get it right. Learn more in settings',
      );
    });

    it('does not show the AI button if there is already a label', async function() {
      const {elementsWrapper} = await createAnnotationsLabelElement(this, 'web-dev.json.gz', 50, 'initial entry label');

      const aiLabelButtonWrapper =
          elementsWrapper.querySelector<HTMLElement>('.ai-label-button-wrapper') as HTMLSpanElement;
      assert.isNull(aiLabelButtonWrapper);
    });

    it('shows correct tooltip text on `generate ai label` hover for the users with logging disabled', async function() {
      updateHostConfig({
        devToolsAiGeneratedTimelineLabels: {
          enabled: true,
        },
        aidaAvailability: {
          enabled: true,
          blockedByAge: false,
          blockedByEnterprisePolicy: false,
          blockedByGeo: false,
          disallowLogging: true,
          enterprisePolicyValue: 1,
        },
      });

      const {elementsWrapper} = await createAnnotationsLabelElement(this, 'web-dev.json.gz', 50);
      const aiLabelButtonWrapper =
          elementsWrapper.querySelector<HTMLElement>('.ai-label-button-wrapper') as HTMLSpanElement;
      assert.isOk(aiLabelButtonWrapper);
      const tooltip = aiLabelButtonWrapper.querySelector('devtools-tooltip');
      assert.isOk(tooltip);
      assert.strictEqual(
          cleanTextContent(tooltip.innerText),
          'The selected call stack is sent to Google. This data won’t be used to improve Google’s AI models. Your organization may change these settings at any time. This is an experimental AI feature and won’t always get it right. Learn more in settings',
      );
    });

    it('Does not show `generate ai label` button if the label is not empty', async function() {
      updateHostConfig({
        aidaAvailability: {
          enabled: false,
          blockedByAge: true,
          blockedByEnterprisePolicy: false,
          blockedByGeo: false,
          disallowLogging: true,
          enterprisePolicyValue: 1,
        },
      });

      const {elementsWrapper, inputField} =
          await createAnnotationsLabelElement(this, 'web-dev.json.gz', 50, 'entry label');
      assert.strictEqual(inputField?.innerText, 'entry label');

      const aiLabelButtonWrapper =
          elementsWrapper.querySelector<HTMLElement>('.ai-label-disabled-button-wrapper') as HTMLSpanElement;
      // Button should not exist
      assert.isNotOk(aiLabelButtonWrapper);
    });

    it('Shows the `generate ai label` button if the label is empty', async function() {
      updateHostConfig({
        devToolsAiGeneratedTimelineLabels: {
          enabled: true,
        },
        aidaAvailability: {
          enabled: false,
          blockedByAge: true,
          blockedByEnterprisePolicy: false,
          blockedByGeo: false,
          disallowLogging: true,
          enterprisePolicyValue: 1,
        },
      });

      const {elementsWrapper, inputField} = await createAnnotationsLabelElement(this, 'web-dev.json.gz', 50, '');
      assert.strictEqual(inputField?.innerText, '');

      const aiLabelButtonWrapper =
          elementsWrapper.querySelector<HTMLElement>('.ai-label-disabled-button-wrapper') as HTMLSpanElement;
      assert.isOk(aiLabelButtonWrapper);
    });

    it('Shows disabled `generate ai label` button if the user is not logged in to their Google account or is under 18',
       async function() {
         updateHostConfig({
           devToolsAiGeneratedTimelineLabels: {
             enabled: true,
           },
           aidaAvailability: {
             enabled: false,
             blockedByAge: true,
             blockedByEnterprisePolicy: false,
             blockedByGeo: false,
             disallowLogging: true,
             enterprisePolicyValue: 1,
           },
         });

         const {elementsWrapper, inputField} = await createAnnotationsLabelElement(this, 'web-dev.json.gz', 50, '');
         assert.strictEqual(inputField?.innerText, '');

         const aiLabelButtonWrapper =
             elementsWrapper.querySelector<HTMLElement>('.ai-label-disabled-button-wrapper') as HTMLSpanElement;
         assert.isOk(aiLabelButtonWrapper);

         const tooltip = aiLabelButtonWrapper.querySelector('devtools-tooltip');
         assert.isOk(tooltip);
         assert.strictEqual(
             cleanTextContent(tooltip.innerText),
             'Auto annotations aren’t available. Learn more in settings',
         );
       });

    it('Shows disabled `generate ai label` button if the user is in an unsupported location', async function() {
      updateHostConfig({
        devToolsAiGeneratedTimelineLabels: {
          enabled: true,
        },
        aidaAvailability: {
          enabled: false,
          blockedByAge: false,
          blockedByEnterprisePolicy: false,
          blockedByGeo: true,
          disallowLogging: true,
          enterprisePolicyValue: 1,
        },
      });

      const {elementsWrapper, inputField} = await createAnnotationsLabelElement(this, 'web-dev.json.gz', 50, '');
      assert.strictEqual(inputField?.innerText, '');

      const aiLabelButtonWrapper =
          elementsWrapper.querySelector<HTMLElement>('.ai-label-disabled-button-wrapper') as HTMLSpanElement;
      assert.isOk(aiLabelButtonWrapper);

      const tooltip = aiLabelButtonWrapper.querySelector('devtools-tooltip');
      assert.isOk(tooltip);
      assert.strictEqual(
          cleanTextContent(tooltip.innerText),
          'Auto annotations aren’t available. Learn more in settings',
      );
    });

    it('Does not show the `generate ai label` button for enterprise users with disabled AI features', async function() {
      updateHostConfig({
        aidaAvailability: {
          enabled: false,
          blockedByAge: false,
          blockedByEnterprisePolicy: true,
          blockedByGeo: false,
          disallowLogging: true,
          enterprisePolicyValue: 2,
        },
      });

      const {elementsWrapper, inputField} =
          await createAnnotationsLabelElement(this, 'web-dev.json.gz', 50, 'entry label');
      assert.strictEqual(inputField?.innerText, 'entry label');

      const aiLabelButtonWrapper =
          elementsWrapper.querySelector<HTMLElement>('.ai-label-button-wrapper') as HTMLSpanElement;
      // Button should not exist
      assert.isNotOk(aiLabelButtonWrapper);
    });

    it('Inputting `Enter` into label overlay makes it non-editable', async function() {
      const {inputField, component} = await createAnnotationsLabelElement(this, 'web-dev.json.gz', 50, 'label');

      // Double click on the label box to make it editable and focus on it
      inputField.dispatchEvent(new FocusEvent('dblclick', {bubbles: true}));
      await UI.Widget.Widget.allUpdatesComplete;

      // Ensure the label content is editable
      assert.isTrue(inputField.isContentEditable);
      assert.isTrue(component.element.hasAttribute('data-user-editing-label'));

      // Press `Enter` to make the label not editable
      inputField.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', cancelable: true, bubbles: true}));
      await UI.Widget.Widget.allUpdatesComplete;

      // Ensure the label content is not editable
      assert.isFalse(inputField.isContentEditable);
      assert.isFalse(component.element.hasAttribute('data-user-editing-label'));
    });

    it('Inputting `Enter` into time range label field when the label is empty removes the overlay', async function() {
      const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev.json.gz', {withModificationsManager: true});
      const {overlays, container, charts} = setupChartWithDimensionsAndAnnotationOverlayListeners(parsedTrace);
      // The time range widget is only created once its element is connected.
      renderElementIntoDOM(container, {allowMultipleChildren: true});
      const event = charts.mainProvider.eventByIndex?.(50);
      assert.isOk(event);

      // Create a time range overlay with an empty label
      overlays.add({
        type: 'TIME_RANGE',
        label: '',
        showDuration: true,
        // Make this overlay the entire span of the trace
        bounds: parsedTrace.data.Meta.traceBounds,
      });
      await overlays.update();

      // Ensure that the overlay was created.
      const overlayDOM = container.querySelector<HTMLElement>('.overlay-type-TIME_RANGE');
      assert.isOk(overlayDOM);

      await UI.Widget.Widget.allUpdatesComplete;
      const rangeContainer = overlayDOM.querySelector<HTMLElement>('.range-container');
      assert.isOk(rangeContainer);

      const labelBox = rangeContainer.querySelector<HTMLElement>('.label-text');
      assert.isOk(labelBox);

      // Double click on the label box to make it editable and focus on it
      labelBox.dispatchEvent(new MouseEvent('dblclick', {bubbles: true}));
      await UI.Widget.Widget.allUpdatesComplete;

      // Press `Enter` on the label field
      labelBox.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', cancelable: true, bubbles: true}));
      await UI.Widget.Widget.allUpdatesComplete;

      // Ensure that the entry overlay has been removed because it was saved empty
      assert.lengthOf(overlays.overlaysOfType('TIME_RANGE'), 0);
    });

    it('Inputting `Enter` into time range label field when the label is not empty does not remove the overlay',
       async function() {
         const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev.json.gz', {withModificationsManager: true});
         const {overlays, container, charts} = setupChartWithDimensionsAndAnnotationOverlayListeners(parsedTrace);
         // The time range widget is only created once its element is connected.
         renderElementIntoDOM(container, {allowMultipleChildren: true});
         const event = charts.mainProvider.eventByIndex?.(50);
         assert.isOk(event);

         // Create a time range overlay with a label
         overlays.add({
           type: 'TIME_RANGE',
           label: 'label',
           showDuration: true,
           // Make this overlay the entire span of the trace
           bounds: parsedTrace.data.Meta.traceBounds,
         });
         await overlays.update();

         // Ensure that the overlay was created.
         const overlayDOM = container.querySelector<HTMLElement>('.overlay-type-TIME_RANGE');
         assert.isOk(overlayDOM);

         await UI.Widget.Widget.allUpdatesComplete;
         const rangeContainer = overlayDOM.querySelector<HTMLElement>('.range-container');
         assert.isOk(rangeContainer);

         const labelBox = rangeContainer.querySelector<HTMLElement>('.label-text');
         assert.isOk(labelBox);

         // Double click on the label box to make it editable and focus on it
         labelBox.dispatchEvent(new MouseEvent('dblclick', {bubbles: true}));
         await UI.Widget.Widget.allUpdatesComplete;
         assert.strictEqual(labelBox.getAttribute('contenteditable'), 'plaintext-only');

         // Press `Enter` on the label field
         labelBox.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', cancelable: true, bubbles: true}));
         await UI.Widget.Widget.allUpdatesComplete;
         assert.strictEqual(labelBox.getAttribute('contenteditable'), 'false');

         // Ensure that the entry overlay has not been because it was has a non-empty label
         assert.lengthOf(overlays.overlaysOfType('TIME_RANGE'), 1);
       });

    it('Can create multiple Time Range Overlays for Time Range annotations', async function() {
      const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev.json.gz', {withModificationsManager: true});
      const {overlays, charts} = setupChartWithDimensionsAndAnnotationOverlayListeners(parsedTrace);
      const event = charts.mainProvider.eventByIndex?.(50);
      assert.isOk(event);

      Timeline.ModificationsManager.ModificationsManager.activeManager()?.createAnnotation(
          {
            type: 'TIME_RANGE',
            label: 'label',
            bounds: parsedTrace.data.Meta.traceBounds,
          },
          {loadedFromFile: false, muteAriaNotifications: false});

      Timeline.ModificationsManager.ModificationsManager.activeManager()?.createAnnotation(
          {
            type: 'TIME_RANGE',
            label: 'label2',
            bounds: parsedTrace.data.Meta.traceBounds,
          },
          {loadedFromFile: false, muteAriaNotifications: false});
      await overlays.update();

      assert.lengthOf(overlays.overlaysOfType('TIME_RANGE'), 2);
    });

    it('removes empty label if it is empty when it loses focus', async function() {
      const {inputField, overlays, event} = await createAnnotationsLabelElement(this, 'web-dev.json.gz', 50);

      // Double click on the label box to make it editable and focus on it
      inputField.dispatchEvent(new FocusEvent('dblclick', {bubbles: true}));
      await UI.Widget.Widget.allUpdatesComplete;

      // Ensure that the entry has 1 overlay
      assert.lengthOf(overlays.overlaysForEntry(event), 1);

      // Change the content to not editable by changing the element blur like when clicking outside of it.
      // The label is empty since no initial value was passed into it and no characters were entered.
      inputField.dispatchEvent(new FocusEvent('focusout', {bubbles: true}));
      await doubleRaf();

      // Ensure that the entry overlay has been removed because it was saved empty
      assert.lengthOf(overlays.overlaysForEntry(event), 0);
    });

    it('Update label overlay when the label changes', async function() {
      const {inputField, overlays, event} = await createAnnotationsLabelElement(this, 'web-dev.json.gz', 50);

      // Type a new label into the input.
      inputField.textContent = 'new label';
      dispatchInputEvent(inputField);

      const updatedOverlay = overlays.overlaysForEntry(event)[0] as Trace.Types.Overlays.EntryLabel;
      assert.isOk(updatedOverlay);
      // Make sure the label was updated in the Overlay Object
      assert.strictEqual(updatedOverlay.label, 'new label');
    });

    it('creates an overlay for a time range when an time range annotation is created', async function() {
      const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev.json.gz', {withModificationsManager: true});
      const {overlays, container} = setupChartWithDimensionsAndAnnotationOverlayListeners(parsedTrace);

      // Since TIME_RANGE is AnnotationOverlay, create it through ModificationsManager
      Timeline.ModificationsManager.ModificationsManager.activeManager()?.createAnnotation(
          {
            type: 'TIME_RANGE',
            label: '',
            // Make this overlay the entire span of the trace
            bounds: parsedTrace.data.Meta.traceBounds,
          },
          {loadedFromFile: false, muteAriaNotifications: false});
      await overlays.update();
      const overlayDOM = container.querySelector<HTMLElement>('.overlay-type-TIME_RANGE');
      assert.isOk(overlayDOM);
    });

    it('can render an overlay for a time range', async function() {
      const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev.json.gz', {withModificationsManager: true});
      const {overlays, container} = setupChartWithDimensionsAndAnnotationOverlayListeners(parsedTrace);
      overlays.add({
        type: 'TIME_RANGE',
        label: '',
        showDuration: true,
        // Make this overlay the entire span of the trace
        bounds: parsedTrace.data.Meta.traceBounds,
      });
      await overlays.update();
      const overlayDOM = container.querySelector<HTMLElement>('.overlay-type-TIME_RANGE');
      assert.isOk(overlayDOM);
    });

    it('can update a time range overlay with new bounds', async function() {
      const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev.json.gz', {withModificationsManager: true});
      const {overlays, container} = setupChartWithDimensionsAndAnnotationOverlayListeners(parsedTrace);
      const rangeOverlay = overlays.add({
        type: 'TIME_RANGE',
        label: '',
        showDuration: true,
        // Make this overlay the entire span of the trace
        bounds: parsedTrace.data.Meta.traceBounds,
      });
      await overlays.update();
      const overlayDOM = container.querySelector<HTMLElement>('.overlay-type-TIME_RANGE');
      assert.isOk(overlayDOM);
      const firstWidth = window.parseInt(overlayDOM.style.width);

      // change the bounds so the new min is +1second of time.
      const newBounds = Trace.Helpers.Timing.traceWindowFromMicroSeconds(
          Trace.Types.Timing.Micro(rangeOverlay.bounds.min + (1_000 * 1_000)),
          rangeOverlay.bounds.max,
      );
      overlays.updateExisting(rangeOverlay, {bounds: newBounds});
      await overlays.update();
      const secondWidth = window.parseInt(overlayDOM.style.width);
      // The new time range is smaller so the DOM element should have less width
      assert.isTrue(secondWidth < firstWidth);
    });

    it('renders the overlay for a selected layout shift entry correctly', async function() {
      const parsedTrace =
          await TraceLoader.traceEngine(this, 'cls-single-frame.json.gz', {withModificationsManager: true});
      const {overlays, container} = setupChartWithDimensionsAndAnnotationOverlayListeners(parsedTrace);
      const layoutShiftEvent = parsedTrace.data.LayoutShifts.clusters.at(0)?.events.at(0);
      if (!layoutShiftEvent) {
        throw new Error('layoutShiftEvent was unexpectedly undefined');
      }
      overlays.add({
        type: 'ENTRY_SELECTED',
        entry: layoutShiftEvent,
      });
      const boundsRange = Trace.Types.Timing.Micro(20_000);
      const boundsMax = Trace.Types.Timing.Micro(layoutShiftEvent.ts + boundsRange);
      overlays.updateVisibleWindow({min: layoutShiftEvent.ts, max: boundsMax, range: boundsRange});
      await overlays.update();
      const overlayDOM = container.querySelector<HTMLElement>('.overlay-type-ENTRY_SELECTED');
      assert.isOk(overlayDOM);
      assert.strictEqual(window.parseInt(overlayDOM.style.width), 17);
    });

    it('renders the duration and label for a time range overlay', async function() {
      const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev.json.gz', {withModificationsManager: true});
      const {overlays, container} = setupChartWithDimensionsAndAnnotationOverlayListeners(parsedTrace);
      // The time range widget is only created once its element is connected.
      renderElementIntoDOM(container, {allowMultipleChildren: true});
      overlays.add({
        type: 'TIME_RANGE',
        label: '',
        showDuration: true,
        // Make this overlay the entire span of the trace
        bounds: parsedTrace.data.Meta.traceBounds,
      });
      await overlays.update();
      await UI.Widget.Widget.allUpdatesComplete;
      const overlayDOM = container.querySelector<HTMLElement>('.overlay-type-TIME_RANGE');
      assert.isOk(overlayDOM);
      const rangeContainer = overlayDOM.querySelector<HTMLElement>('.range-container');
      assert.isOk(rangeContainer);
      const duration = rangeContainer.querySelector<HTMLElement>('.duration');
      assert.isOk(duration);
      assert.strictEqual(duration?.innerText, '1.26\xA0s');
    });

    it('can remove an overlay', async function() {
      const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev.json.gz', {withModificationsManager: true});
      const {overlays, container, charts} = setupChartWithDimensionsAndAnnotationOverlayListeners(parsedTrace);
      const event = charts.mainProvider.eventByIndex?.(50);
      assert.isOk(event);

      const selectedOverlay = overlays.add({
        type: 'ENTRY_SELECTED',
        entry: event,
      });
      await overlays.update();
      assert.lengthOf(container.children, 1);

      overlays.remove(selectedOverlay);
      await overlays.update();
      assert.lengthOf(container.children, 0);
    });

    it('can render an entry selected overlay for a frame', async function() {
      const parsedTrace =
          await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz', {withModificationsManager: true});
      const {overlays, container, charts} = setupChartWithDimensionsAndAnnotationOverlayListeners(parsedTrace);
      const timelineFrame = charts.mainProvider.eventByIndex?.(5);
      assert.isOk(timelineFrame);

      overlays.add({
        type: 'ENTRY_SELECTED',
        entry: timelineFrame,
      });
      await overlays.update();

      // Ensure that the overlay was created.
      const overlayDOM = container.querySelector<HTMLElement>('.overlay-type-ENTRY_SELECTED');
      assert.isOk(overlayDOM);
    });

    it('can render the infobar banner at the bottom of the view', async function() {
      const parsedTrace =
          await TraceLoader.traceEngine(this, 'web-dev-with-commit.json.gz', {withModificationsManager: true});
      const {overlays, container} = setupChartWithDimensionsAndAnnotationOverlayListeners(parsedTrace);

      const infobar = new UI.Infobar.Infobar(UI.Infobar.Type.WARNING, 'Test infobar', []);

      overlays.add({
        type: 'BOTTOM_INFO_BAR',
        infobar,
      });
      await overlays.update();
      const overlayDOM = container.querySelector<HTMLElement>('.overlay-type-BOTTOM_INFO_BAR');
      assert.isOk(overlayDOM);
      assert.strictEqual(overlayDOM.style.display, 'none');

      overlays.updateChartDimensions('main', {
        widthPixels: 1000,
        heightPixels: 500,
        // The total height of the main chart with this trace is 2304 pixels.
        // To make the overlay visible, we need the user to scroll to the bottom.
        // This means they need to scroll to 2304 - 500 (container height).
        scrollOffsetPixels: 2304 - 500,
        allGroupsCollapsed: false,
      });
      await overlays.update();
      assert.strictEqual(overlayDOM.style.display, 'block');
    });

    it('can return a list of overlays for an entry', async function() {
      const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev.json.gz', {withModificationsManager: true});
      const {overlays, charts} = setupChartWithDimensionsAndAnnotationOverlayListeners(parsedTrace);
      const event = charts.mainProvider.eventByIndex?.(50);
      assert.isOk(event);

      overlays.add({
        type: 'ENTRY_SELECTED',
        entry: event,
      });

      const existingOverlays = overlays.overlaysForEntry(event);
      assert.deepEqual(existingOverlays, [{
                         type: 'ENTRY_SELECTED',
                         entry: event,
                       }]);
    });

    it('can delete overlays and remove them from the DOM', async function() {
      const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev.json.gz', {withModificationsManager: true});
      const {container, overlays, charts} = setupChartWithDimensionsAndAnnotationOverlayListeners(parsedTrace);
      const event = charts.mainProvider.eventByIndex?.(50);
      assert.isOk(event);

      overlays.add({
        type: 'ENTRY_SELECTED',
        entry: event,
      });
      await overlays.update();

      assert.lengthOf(container.children, 1);
      const removedCount = overlays.removeOverlaysOfType('ENTRY_SELECTED');
      assert.strictEqual(removedCount, 1);
      assert.lengthOf(container.children, 0);
    });

    it('the label entry field is editable when created without initial label', async function() {
      const {inputField} = await createAnnotationsLabelElement(this, 'web-dev.json.gz', 50);
      // The label input box should be editable after it is created and before anything else happened
      assert.isTrue(inputField.isContentEditable);
    });

    it('the label entry field is in focus after being double clicked on', async function() {
      const {inputField} = await createAnnotationsLabelElement(this, 'web-dev.json.gz', 50);
      // The label input box should be editable after it is created and before anything else happened
      assert.isTrue(inputField.isContentEditable);

      // Type a label, so that the label is not removed when it loses focus.
      inputField.textContent = 'label';
      dispatchInputEvent(inputField);

      // Make the content to editable by changing the element blur like when clicking outside of it.
      // When that happens, the content should be set to not editable.
      inputField.dispatchEvent(new FocusEvent('focusout', {bubbles: true}));
      await UI.Widget.Widget.allUpdatesComplete;
      assert.isFalse(inputField.isContentEditable);

      // Double click on the label to make it editable again
      inputField.dispatchEvent(new FocusEvent('dblclick', {bubbles: true}));
      await UI.Widget.Widget.allUpdatesComplete;
      assert.isTrue(inputField.isContentEditable);
      assert.strictEqual(document.activeElement, inputField);
    });

    it('brings the correct label forward when multiple labels exist', async function() {
      const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev.json.gz', {withModificationsManager: true});
      const {overlays, charts} = setupChartWithDimensionsAndAnnotationOverlayListeners(parsedTrace);

      const event1 = charts.mainProvider.eventByIndex?.(50);
      assert.isOk(event1);
      const labelOverlay1 = overlays.add({
        type: 'ENTRY_LABEL',
        entry: event1,
        label: 'label 1',
      });

      const event2 = charts.mainProvider.eventByIndex?.(51);
      assert.isOk(event2);
      const labelOverlay2 = overlays.add({
        type: 'ENTRY_LABEL',
        entry: event2,
        label: 'label 2',
      });

      await overlays.update();

      const element1 = overlays.elementForOverlay(labelOverlay1);
      const element2 = overlays.elementForOverlay(labelOverlay2);

      overlays.bringLabelForward(labelOverlay1);
      assert.isTrue(element1?.classList.contains('bring-forward'));
      assert.isFalse(element2?.classList.contains('bring-forward'));

      overlays.bringLabelForward(labelOverlay2);
      assert.isFalse(element1?.classList.contains('bring-forward'));
      assert.isTrue(element2?.classList.contains('bring-forward'));
    });

    it('shows and hides the delete button on the entry label overlay correctly', async function() {
      let {elementsWrapper, inputField, component} =
          await createAnnotationsLabelElement(this, 'web-dev.json.gz', 50, '');

      // Double click on the label box to make it editable and focus on it
      inputField.dispatchEvent(new FocusEvent('dblclick', {bubbles: true}));
      await UI.Widget.Widget.allUpdatesComplete;

      // Ensure the label content is editable and empty
      assert.isTrue(inputField.isContentEditable);
      assert.isTrue(component.element.hasAttribute('data-user-editing-label'));
      assert.isEmpty(inputField.innerText);

      // Even though the label is editable. Delete button should not be visible the th elabel is empty.
      let deleteButton = elementsWrapper.querySelector<HTMLElement>('.delete-button');
      assert.isNull(deleteButton);

      // Make the label non-empty. Delete button should be visible.
      ({elementsWrapper, inputField, component} =
           await createAnnotationsLabelElement(this, 'web-dev.json.gz', 50, 'label'));
      inputField.dispatchEvent(new FocusEvent('dblclick', {bubbles: true}));
      await UI.Widget.Widget.allUpdatesComplete;

      assert.isTrue(component.element.hasAttribute('data-user-editing-label'));
      assert.isTrue(inputField.isContentEditable);
      deleteButton = elementsWrapper.querySelector<HTMLElement>('.delete-button');
      assert.isNotNull(deleteButton);

      // Set to not editable. Delete button should not be visible.
      component.setLabelEditabilityAndRemoveEmptyLabel(false);
      await UI.Widget.Widget.allUpdatesComplete;
      assert.isFalse(component.element.hasAttribute('data-user-editing-label'));

      deleteButton = elementsWrapper.querySelector<HTMLElement>('.delete-button');
      assert.isNull(deleteButton);
    });
  });

  describe('traceWindowContainingOverlays', () => {
    it('calculates the smallest window that fits the overlay inside', () => {
      const FAKE_EVENT_1 = {
        ts: 0,
        dur: 10,
      } as Trace.Types.Events.Event;
      const FAKE_EVENT_2 = {
        ts: 5,
        dur: 100,
      } as Trace.Types.Events.Event;

      const overlay1: Trace.Types.Overlays.EntryOutline = {
        entry: FAKE_EVENT_1,
        type: 'ENTRY_OUTLINE',
        outlineReason: 'INFO',
      };
      const overlay2: Trace.Types.Overlays.EntryOutline = {
        entry: FAKE_EVENT_2,
        type: 'ENTRY_OUTLINE',
        outlineReason: 'INFO',
      };
      const traceWindow = Overlays.Overlays.traceWindowContainingOverlays([overlay1, overlay2]);
      if (!traceWindow) {
        throw new Error('No trace window for overlays');
      }

      assert.strictEqual(traceWindow.min, 0);
      assert.strictEqual(traceWindow.max, 105);
    });

    it('returns null for no overlays', () => {
      const traceWindow = Overlays.Overlays.traceWindowContainingOverlays([]);
      assert.isNull(traceWindow);
    });
  });

  describe('jslogcontext for overlays', () => {
    const FAKE_EVENT = {
      ts: 0,
      dur: 10,
    } as Trace.Types.Events.Event;

    it('does not define a log for an entry_selected overlay', () => {
      const overlay: Trace.Types.Overlays.EntrySelected = {
        type: 'ENTRY_SELECTED',
        entry: FAKE_EVENT,
      };
      const context = Overlays.Overlays.jsLogContext(overlay);
      assert.isNull(context);
    });

    it('defines a log for an entry outline based on its type', () => {
      const overlayInfo: Trace.Types.Overlays.EntryOutline = {
        type: 'ENTRY_OUTLINE',
        outlineReason: 'INFO',
        entry: FAKE_EVENT,
      };
      const overlayError: Trace.Types.Overlays.EntryOutline = {
        type: 'ENTRY_OUTLINE',
        outlineReason: 'ERROR',
        entry: FAKE_EVENT,
      };
      const infoContext = Overlays.Overlays.jsLogContext(overlayInfo);
      assert.strictEqual(infoContext, 'timeline.overlays.entry-outline-info');
      const errorContext = Overlays.Overlays.jsLogContext(overlayError);
      assert.strictEqual(errorContext, 'timeline.overlays.entry-outline-error');
    });

    it('defines a log for entry labels', () => {
      const overlay: Trace.Types.Overlays.EntryLabel = {
        type: 'ENTRY_LABEL',
        entry: FAKE_EVENT,
        label: 'hello world',
      };
      const context = Overlays.Overlays.jsLogContext(overlay);
      assert.strictEqual(context, 'timeline.overlays.entry-label');
    });

    it('defines a log for time ranges', () => {
      const overlay: Trace.Types.Overlays.TimeRangeLabel = {
        showDuration: true,
        type: 'TIME_RANGE',
        bounds: microsecondsTraceWindow(1_000, 10_000),
        label: 'hello world',
      };
      const context = Overlays.Overlays.jsLogContext(overlay);
      assert.strictEqual(context, 'timeline.overlays.time-range');
    });

    it('defines a log for timespan breakdowns', () => {
      const overlay: Trace.Types.Overlays.TimespanBreakdown = {
        type: 'TIMESPAN_BREAKDOWN',
        sections: [],
      };
      const context = Overlays.Overlays.jsLogContext(overlay);
      assert.strictEqual(context, 'timeline.overlays.timespan-breakdown');
    });

    it('defines a log for cursor timestamp marker', () => {
      const overlay: Trace.Types.Overlays.TimestampMarker = {
        type: 'TIMESTAMP_MARKER',
        timestamp: 1_000 as Trace.Types.Timing.Micro,
      };
      const context = Overlays.Overlays.jsLogContext(overlay);
      assert.strictEqual(context, 'timeline.overlays.cursor-timestamp-marker');
    });

    it('defines a log for candy striped time ranges', () => {
      const overlay: Trace.Types.Overlays.CandyStripedTimeRange = {
        type: 'CANDY_STRIPED_TIME_RANGE',
        bounds: microsecondsTraceWindow(1_000, 10_000),
        entry: FAKE_EVENT,
      };
      const context = Overlays.Overlays.jsLogContext(overlay);
      assert.strictEqual(context, 'timeline.overlays.candy-striped-time-range');
    });

    it('defines a log for entries links but only if they are connected', () => {
      const overlayConnected: Trace.Types.Overlays.EntriesLink = {
        type: 'ENTRIES_LINK',
        entryFrom: FAKE_EVENT,
        entryTo: FAKE_EVENT,
        state: Trace.Types.File.EntriesLinkState.CONNECTED,
      };
      const overlayPending: Trace.Types.Overlays.EntriesLink = {
        type: 'ENTRIES_LINK',
        entryFrom: FAKE_EVENT,
        entryTo: undefined,
        state: Trace.Types.File.EntriesLinkState.PENDING_TO_EVENT,
      };
      const connectedContext = Overlays.Overlays.jsLogContext(overlayConnected);
      assert.strictEqual(connectedContext, 'timeline.overlays.entries-link');

      const pendingContext = Overlays.Overlays.jsLogContext(overlayPending);
      assert.isNull(pendingContext);
    });

    it('defines a log for comment pin overlay', () => {
      const overlay: Trace.Types.Overlays.CommentPin = {
        type: 'COMMENT_PIN',
        entry: FAKE_EVENT,
        commentThreadId: 'thread-123',
      };
      const context = Overlays.Overlays.jsLogContext(overlay);
      assert.strictEqual(context, 'timeline.overlays.comment-pin');
    });
  });

  describe('Timespan Breakdown Overlay', () => {
    it('positions a newly added timespan breakdown overlay and resets stale label styles on update', async () => {
      const charts = createCharts();

      const flameChartsContainer = document.createElement('div');
      const mainFlameChartsContainer = flameChartsContainer.createChild('div');
      const networkFlameChartsContainer = flameChartsContainer.createChild('div');
      const container = flameChartsContainer.createChild('div');
      renderElementIntoDOM(flameChartsContainer, {allowMultipleChildren: true});

      sinon.stub(charts.mainChart, 'canvasBoundingClientRect').returns(new DOMRect(0, 0, 1000, 500));

      const overlays = new Overlays.Overlays.Overlays({
        container,
        flameChartsContainers: {
          main: mainFlameChartsContainer,
          network: networkFlameChartsContainer,
        },
        charts,
        entryQueries: FAKE_OVERLAY_ENTRY_QUERIES,
      });

      overlays.updateChartDimensions('main', {
        widthPixels: 1000,
        heightPixels: 500,
        scrollOffsetPixels: 0,
        allGroupsCollapsed: false,
      });
      overlays.updateChartDimensions('network', {
        widthPixels: 1000,
        heightPixels: 200,
        scrollOffsetPixels: 0,
        allGroupsCollapsed: false,
      });

      overlays.updateVisibleWindow(microsecondsTraceWindow(0, 1_000));

      const breakdownOverlay = overlays.add({
        type: 'TIMESPAN_BREAKDOWN',
        sections: [{
          bounds: microsecondsTraceWindow(250, 750),
          label: 'Resource load duration',
          showDuration: true,
        }],
      });
      await overlays.update();
      await UI.Widget.Widget.allUpdatesComplete;

      const overlayDOM = container.querySelector<HTMLElement>('.overlay-type-TIMESPAN_BREAKDOWN');
      assert.isOk(overlayDOM);
      const segmentContainer = overlayDOM.querySelector<HTMLElement>('.timeline-segment-container');
      assert.isOk(segmentContainer);
      assert.strictEqual(segmentContainer.style.left, '250px');
      assert.strictEqual(segmentContainer.style.width, '500px');

      const sectionEl = overlayDOM.querySelector<HTMLElement>('.timespan-breakdown-overlay-section');
      const labelEl = overlayDOM.querySelector<HTMLElement>('.timespan-breakdown-overlay-label');
      assert.isOk(sectionEl);
      assert.isOk(labelEl);
      assert.strictEqual(sectionEl.style.width, '500px');
      assert.isFalse(labelEl.classList.contains('labelTruncated'));
      assert.isNotEmpty(labelEl.style.marginLeft);

      // Update to a narrow section where the label is truncated; stale marginLeft must be cleared.
      overlays.updateExisting(breakdownOverlay, {
        sections: [{
          bounds: microsecondsTraceWindow(250, 290),
          label: 'Resource load delay',
          showDuration: true,
        }],
      });
      await overlays.update();
      await UI.Widget.Widget.allUpdatesComplete;

      assert.isTrue(labelEl.classList.contains('labelTruncated'));
      assert.strictEqual(labelEl.style.marginLeft, '');
    });
  });

  it('defers rendering until setContainer and preserves display state', async () => {
    const charts = createCharts();
    const overlays = new Overlays.Overlays.Overlays({
      flameChartsContainers: {
        main: document.createElement('div'),
        network: document.createElement('div'),
      },
      charts,
      entryQueries: FAKE_OVERLAY_ENTRY_QUERIES,
    });
    overlays.updateChartDimensions('main', {
      widthPixels: 1000,
      heightPixels: 500,
      scrollOffsetPixels: 0,
      allGroupsCollapsed: false,
    });
    overlays.updateVisibleWindow(microsecondsTraceWindow(0, 1_000));
    overlays.toggleAllOverlaysDisplayed(false);
    const marker = overlays.add({type: 'TIMESTAMP_MARKER', timestamp: Trace.Types.Timing.Micro(500)});
    await overlays.update();
    assert.isNull(overlays.elementForOverlay(marker));

    const container = document.createElement('div');
    renderElementIntoDOM(container, {allowMultipleChildren: true});
    overlays.setContainer(container);
    assert.strictEqual(container.style.display, 'none');
    const markerElement = container.querySelector<HTMLElement>('.overlay-type-TIMESTAMP_MARKER');
    assert.exists(markerElement);
    assert.strictEqual(markerElement.style.left, '500px');
  });

  it('does not render overlays cleared before setContainer', async () => {
    const charts = createCharts();
    const overlays = new Overlays.Overlays.Overlays({
      flameChartsContainers: {
        main: document.createElement('div'),
        network: document.createElement('div'),
      },
      charts,
      entryQueries: FAKE_OVERLAY_ENTRY_QUERIES,
    });
    overlays.updateChartDimensions('main', {
      widthPixels: 1000,
      heightPixels: 500,
      scrollOffsetPixels: 0,
      allGroupsCollapsed: false,
    });
    overlays.updateVisibleWindow(microsecondsTraceWindow(0, 1_000));
    overlays.add({type: 'TIMESTAMP_MARKER', timestamp: Trace.Types.Timing.Micro(500)});
    await overlays.update();
    overlays.reset();

    const updatedSpy = sinon.spy();
    overlays.addEventListener(Overlays.Overlays.OverlaysUpdated.eventName, updatedSpy);

    const container = document.createElement('div');
    overlays.setContainer(container);
    assert.isEmpty(container.children);
    sinon.assert.notCalled(updatedSpy);
  });

  it('moves existing overlays when setContainer replaces an existing container', async () => {
    const firstContainer = document.createElement('div');
    const secondContainer = document.createElement('div');
    renderElementIntoDOM(firstContainer, {allowMultipleChildren: true});
    renderElementIntoDOM(secondContainer, {allowMultipleChildren: true});
    const overlays = new Overlays.Overlays.Overlays({
      container: firstContainer,
      flameChartsContainers: {
        main: document.createElement('div'),
        network: document.createElement('div'),
      },
      charts: createCharts(),
      entryQueries: FAKE_OVERLAY_ENTRY_QUERIES,
    });
    overlays.updateChartDimensions('main', {
      widthPixels: 1000,
      heightPixels: 500,
      scrollOffsetPixels: 0,
      allGroupsCollapsed: false,
    });
    overlays.updateVisibleWindow(microsecondsTraceWindow(0, 1_000));
    overlays.add({type: 'TIMESTAMP_MARKER', timestamp: Trace.Types.Timing.Micro(250)});
    await overlays.update();
    assert.lengthOf(firstContainer.querySelectorAll('.overlay-type-TIMESTAMP_MARKER'), 1);

    overlays.setContainer(secondContainer);
    assert.isEmpty(firstContainer.children);
    const moved = secondContainer.querySelector<HTMLElement>('.overlay-type-TIMESTAMP_MARKER');
    assert.exists(moved);
    assert.strictEqual(moved.style.left, '250px');
  });

  describe('Presenter with custom view', () => {
    function setupPresenterWithSpyView(parsedTrace: Trace.TraceModel.ParsedTrace): {
      overlays: Overlays.Overlays.Overlays,
      charts: Overlays.Overlays.TimelineCharts,
      view: sinon.SinonSpy<Parameters<Overlays.Overlays.View>, ReturnType<Overlays.Overlays.View>>,
    } {
      const charts = createCharts(parsedTrace);
      const flameChartsContainer = document.createElement('div');
      const mainFlameChartsContainer = flameChartsContainer.createChild('div');
      const networkFlameChartsContainer = flameChartsContainer.createChild('div');
      const container = flameChartsContainer.createChild('div');

      const view = sinon.spy<Overlays.Overlays.View>(() => {});
      const overlays = new Overlays.Overlays.Overlays({
        container,
        flameChartsContainers: {
          main: mainFlameChartsContainer,
          network: networkFlameChartsContainer,
        },
        charts,
        entryQueries: {
          ...FAKE_OVERLAY_ENTRY_QUERIES,
          parsedTrace() {
            return parsedTrace;
          },
        },
      },
                                                      view);

      overlays.updateChartDimensions('main', {
        widthPixels: 1000,
        heightPixels: 500,
        scrollOffsetPixels: 0,
        allGroupsCollapsed: false,
      });
      overlays.updateChartDimensions('network', {
        widthPixels: 1000,
        heightPixels: 200,
        scrollOffsetPixels: 0,
        allGroupsCollapsed: false,
      });
      overlays.updateVisibleWindow(parsedTrace.data.Meta.traceBounds);
      return {overlays, charts, view};
    }

    it('passes computed overlay view items to the view on update', async function() {
      const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev.json.gz', {withModificationsManager: true});
      const {overlays, charts, view} = setupPresenterWithSpyView(parsedTrace);

      const event = charts.mainProvider.eventByIndex?.(50);
      assert.isOk(event);

      overlays.add({type: 'ENTRY_SELECTED', entry: event});
      overlays.add({type: 'ENTRY_OUTLINE', entry: event, outlineReason: 'ERROR'});
      overlays.add({type: 'COMMENT_PIN', entry: event, commentThreadId: 'thread-1'});
      overlays.add({type: 'TIMESTAMP_MARKER', timestamp: parsedTrace.data.Meta.traceBounds.min});
      overlays.add({
        type: 'CANDY_STRIPED_TIME_RANGE',
        entry: event,
        bounds: parsedTrace.data.Meta.traceBounds,
      });
      overlays.add({
        type: 'TIME_RANGE',
        label: 'range label',
        showDuration: true,
        bounds: parsedTrace.data.Meta.traceBounds,
      });
      overlays.add({
        type: 'ENTRY_LABEL',
        entry: event,
        label: 'entry label',
      });

      await overlays.update();

      sinon.assert.called(view);
      const input = view.lastCall.args[0];
      assert.lengthOf(input.overlays, 7);

      const selectedItem = input.overlays.find(item => item.type === 'ENTRY_SELECTED');
      assert.isOk(selectedItem);
      assert.isTrue(selectedItem.isVisible);
      assert.isNotNull(selectedItem.position);

      const outlineItem = input.overlays.find(item => item.type === 'ENTRY_OUTLINE');
      assert.isOk(outlineItem);
      assert.strictEqual(outlineItem.outlineReason, 'ERROR');
      assert.strictEqual(outlineItem.jslogContext, 'timeline.overlays.entry-outline-error');

      const commentPinItem = input.overlays.find(item => item.type === 'COMMENT_PIN');
      assert.isOk(commentPinItem);
      assert.deepEqual(commentPinItem.position, outlineItem.position);

      const markerItem = input.overlays.find(item => item.type === 'TIMESTAMP_MARKER');
      assert.isOk(markerItem);
      assert.strictEqual(markerItem.left, 0);

      const candyStripeItem = input.overlays.find(item => item.type === 'CANDY_STRIPED_TIME_RANGE');
      assert.isOk(candyStripeItem);
      assert.isTrue(candyStripeItem.isVisible);
      assert.strictEqual(candyStripeItem.left, 0);
      assert.strictEqual(candyStripeItem.width, 1000);

      const timeRangeItem = input.overlays.find(item => item.type === 'TIME_RANGE');
      assert.isOk(timeRangeItem);
      assert.strictEqual(timeRangeItem.label, 'range label');
      assert.strictEqual(timeRangeItem.left, 0);
      assert.strictEqual(timeRangeItem.width, 1000);

      const entryLabelItem = input.overlays.find(item => item.type === 'ENTRY_LABEL');
      assert.isOk(entryLabelItem);
      assert.strictEqual(entryLabelItem.label, 'entry label');
      assert.isNotNull(entryLabelItem.entryHighlight);
    });

    it('updates view input when bringing label forward', async function() {
      const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev.json.gz', {withModificationsManager: true});
      const {overlays, charts, view} = setupPresenterWithSpyView(parsedTrace);
      const event1 = charts.mainProvider.eventByIndex?.(50);
      const event2 = charts.mainProvider.eventByIndex?.(51);
      assert.isOk(event1);
      assert.isOk(event2);

      const label1 = overlays.add({type: 'ENTRY_LABEL', entry: event1, label: 'label 1'});
      overlays.add({type: 'ENTRY_LABEL', entry: event2, label: 'label 2'});
      await overlays.update();

      overlays.bringLabelForward(label1);
      const items = view.lastCall.args[0].overlays.filter((item): item is Overlays.Overlays.EntryLabelOverlayViewItem =>
                                                              item.type === 'ENTRY_LABEL');
      assert.isTrue(items[0].bringForward);
      assert.isFalse(items[1].bringForward);
    });

    it('updates view input when highlighting and undimming labels', async function() {
      const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev.json.gz', {withModificationsManager: true});
      const {overlays, charts, view} = setupPresenterWithSpyView(parsedTrace);
      const event1 = charts.mainProvider.eventByIndex?.(50);
      const event2 = charts.mainProvider.eventByIndex?.(51);
      assert.isOk(event1);
      assert.isOk(event2);

      const label1 = overlays.add({type: 'ENTRY_LABEL', entry: event1, label: 'label 1'});
      overlays.add({type: 'ENTRY_LABEL', entry: event2, label: 'label 2'});
      await overlays.update();

      overlays.highlightOverlay(label1);
      let items = view.lastCall.args[0].overlays.filter((item): item is Overlays.Overlays.EntryLabelOverlayViewItem =>
                                                            item.type === 'ENTRY_LABEL');
      assert.strictEqual(items[0].zIndex, '3');
      assert.strictEqual(items[0].opacity, '1');
      assert.strictEqual(items[1].zIndex, '2');
      assert.strictEqual(items[1].opacity, '0.5');

      overlays.undimAllEntryLabels();
      items = view.lastCall.args[0].overlays.filter((item): item is Overlays.Overlays.EntryLabelOverlayViewItem =>
                                                        item.type === 'ENTRY_LABEL');
      assert.isNull(items[0].zIndex);
      assert.isNull(items[0].opacity);
      assert.isNull(items[1].zIndex);
      assert.isNull(items[1].opacity);
    });

    it('updates view input when toggling overlay visibility', async function() {
      const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev.json.gz', {withModificationsManager: true});
      const {overlays, view} = setupPresenterWithSpyView(parsedTrace);
      await overlays.update();

      overlays.toggleAllOverlaysDisplayed(false);
      assert.isFalse(view.lastCall.args[0].allOverlaysDisplayed);
    });

    it('updates view input when removing an overlay', async function() {
      const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev.json.gz', {withModificationsManager: true});
      const {overlays, charts, view} = setupPresenterWithSpyView(parsedTrace);
      const event1 = charts.mainProvider.eventByIndex?.(50);
      const event2 = charts.mainProvider.eventByIndex?.(51);
      assert.isOk(event1);
      assert.isOk(event2);

      const label1 = overlays.add({type: 'ENTRY_LABEL', entry: event1, label: 'label 1'});
      overlays.add({type: 'ENTRY_LABEL', entry: event2, label: 'label 2'});
      await overlays.update();

      overlays.remove(label1);
      assert.lengthOf(view.lastCall.args[0].overlays, 1);
    });

    it('updates view input when resetting', async function() {
      const parsedTrace = await TraceLoader.traceEngine(this, 'web-dev.json.gz', {withModificationsManager: true});
      const {overlays, charts, view} = setupPresenterWithSpyView(parsedTrace);
      const event1 = charts.mainProvider.eventByIndex?.(50);
      assert.isOk(event1);

      overlays.add({type: 'ENTRY_LABEL', entry: event1, label: 'label 1'});
      await overlays.update();

      overlays.reset();
      assert.lengthOf(view.lastCall.args[0].overlays, 0);
    });
  });

  describe('view', () => {
    function createBaseViewInput(overrides: Partial<Overlays.Overlays.ViewInput> = {}): Overlays.Overlays.ViewInput {
      return {
        overlays: [],
        onConsentDialogVisibilityChange: () => {},
        onEntryLabelRemove: () => {},
        onEntryLabelChange: () => {},
        onEntryLabelMouseOver: () => {},
        onEntryLabelMouseOut: () => {},
        onEntryLabelClick: () => {},
        onEntriesLinkStartCreating: () => {},
        onTimeRangeLabelChange: () => {},
        onTimeRangeRemove: () => {},
        onTimeRangeMouseEnter: () => {},
        onTimeRangeMouseLeave: () => {},
        onTimingsMarkerClick: () => {},
        onTimingsMarkerMouseMove: () => {},
        onTimingsMarkerMouseOut: () => {},
        ...overrides,
      };
    }

    it('renders ENTRY_SELECTED, ENTRY_OUTLINE, and COMMENT_PIN items with position and cut-off classes', () => {
      const fakeEvent = makeInstantEvent('test-event', 50);
      const selectedOverlay: Trace.Types.Overlays.EntrySelected = {type: 'ENTRY_SELECTED', entry: fakeEvent};
      const outlineOverlay: Trace.Types.Overlays.EntryOutline = {
        type: 'ENTRY_OUTLINE',
        entry: fakeEvent,
        outlineReason: 'ERROR',
      };
      const commentPinOverlay: Trace.Types.Overlays.CommentPin = {
        type: 'COMMENT_PIN',
        entry: fakeEvent,
        commentThreadId: 'thread-1',
      };
      const position: Overlays.Overlays.EntryBorderOutlinePosition = {
        entryHeight: 17,
        entryWidth: 120,
        height: 12,
        cutOffHeight: 5,
        cutOffTop: true,
        cutOffBottom: false,
        cutOffRight: true,
        x: 40,
        y: 80,
      };

      const target = document.createElement('div');
      const output: Overlays.Overlays.ViewOutput = {};
      Overlays.Overlays.DEFAULT_VIEW(createBaseViewInput({
                                       overlays: [
                                         {
                                           type: 'ENTRY_SELECTED',
                                           overlay: selectedOverlay,
                                           jslogContext: null,
                                           isVisible: true,
                                           position,
                                           chartName: 'main',
                                         },
                                         {
                                           type: 'ENTRY_OUTLINE',
                                           overlay: outlineOverlay,
                                           jslogContext: 'timeline.overlays.entry-outline-error',
                                           isVisible: true,
                                           outlineReason: 'ERROR',
                                           position,
                                           chartName: 'main',
                                         },
                                         {
                                           type: 'COMMENT_PIN',
                                           overlay: commentPinOverlay,
                                           jslogContext: 'timeline.overlays.comment-pin',
                                           isVisible: false,
                                           position,
                                           chartName: 'network',
                                         },
                                       ],
                                     }),
                                     output, target);

      const selectedEl = output.elementForOverlay?.(selectedOverlay);
      assert.isOk(selectedEl);
      assert.isTrue(selectedEl.classList.contains('overlay-type-ENTRY_SELECTED'));
      assert.isTrue(selectedEl.classList.contains('cut-off-top'));
      assert.isTrue(selectedEl.classList.contains('cut-off-right'));
      assert.strictEqual(selectedEl.style.left, '40px');
      assert.strictEqual(selectedEl.style.top, '80px');
      assert.strictEqual(selectedEl.style.width, '120px');
      assert.strictEqual(selectedEl.style.height, '12px');

      const outlineEl = output.elementForOverlay?.(outlineOverlay);
      assert.isOk(outlineEl);
      assert.isTrue(outlineEl.classList.contains('outline-reason-ERROR'));

      const commentPinEl = output.elementForOverlay?.(commentPinOverlay);
      assert.isOk(commentPinEl);
      assert.strictEqual(commentPinEl.style.display, 'none');
    });

    it('updates container display style when allOverlaysDisplayed is set', () => {
      const target = document.createElement('div');
      const output: Overlays.Overlays.ViewOutput = {};
      Overlays.Overlays.DEFAULT_VIEW(createBaseViewInput({allOverlaysDisplayed: false}), output, target);
      assert.strictEqual(target.style.display, 'none');

      Overlays.Overlays.DEFAULT_VIEW(createBaseViewInput({allOverlaysDisplayed: true}), output, target);
      assert.strictEqual(target.style.display, 'block');
    });

    it('renders BOTTOM_INFO_BAR item and attaches infobar via showInfobar', () => {
      const infobar = new UI.Infobar.Infobar(UI.Infobar.Type.WARNING, 'Test infobar', []);
      const infoBarOverlay: Trace.Types.Overlays.BottomInfoBar = {
        type: 'BOTTOM_INFO_BAR',
        infobar,
      };

      const target = document.createElement('div');
      const output: Overlays.Overlays.ViewOutput = {};
      Overlays.Overlays.DEFAULT_VIEW(createBaseViewInput({
                                       overlays: [{
                                         type: 'BOTTOM_INFO_BAR',
                                         overlay: infoBarOverlay,
                                         jslogContext: null,
                                         isVisible: true,
                                         right: '12px',
                                       }],
                                     }),
                                     output, target);

      const infoBarEl = output.elementForOverlay?.(infoBarOverlay);
      assert.isOk(infoBarEl);
      assert.strictEqual(infoBarEl.style.right, '12px');

      output.showInfobar?.(infobar, 30);
      assert.isTrue(infoBarEl.contains(infobar.element));
    });

    it('renders TIMINGS_MARKER item with button semantics and activates click handler on click and keyboard', () => {
      const fakeEvent: Trace.Types.Events.FirstContentfulPaint = {
        ...makeInstantEvent(Trace.Types.Events.Name.MARK_FCP, 50),
        name: Trace.Types.Events.Name.MARK_FCP,
        ph: Trace.Types.Events.Phase.MARK,
        args: {frame: 'frame-id', data: {navigationId: 'nav-id'}},
      };
      const timingsOverlay: Trace.Types.Overlays.TimingsMarker = {
        type: 'TIMINGS_MARKER',
        adjustedTimestamp: Trace.Types.Timing.Micro(50),
        entries: [fakeEvent],
        entryToFieldResult: new Map(),
      };
      const onTimingsMarkerClick = sinon.spy();

      const target = document.createElement('div');
      const output: Overlays.Overlays.ViewOutput = {};
      Overlays.Overlays.DEFAULT_VIEW(createBaseViewInput({
                                       onTimingsMarkerClick,
                                       overlays: [{
                                         type: 'TIMINGS_MARKER',
                                         overlay: timingsOverlay,
                                         jslogContext: null,
                                         isVisible: true,
                                         left: 50,
                                         markerColor: 'rgb(1, 2, 3)',
                                         adjustedTimestamp: Trace.Types.Timing.Micro(50),
                                         markers: [{
                                           entry: fakeEvent,
                                           title: 'LCP',
                                           color: 'rgb(1, 2, 3)',
                                           popoverName: 'Largest Contentful Paint',
                                           fieldResult: undefined,
                                         }],
                                       }],
                                     }),
                                     output, target);

      const markerTitleEl = output.elementForOverlay?.(timingsOverlay)?.querySelector<HTMLElement>('.marker-title');
      assert.isOk(markerTitleEl);
      assert.strictEqual(markerTitleEl.getAttribute('role'), 'button');
      assert.strictEqual(markerTitleEl.tabIndex, 0);
      assert.strictEqual(markerTitleEl.textContent, 'LCP');

      dispatchClickEvent(markerTitleEl);
      markerTitleEl.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true}));
      markerTitleEl.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', isComposing: true, bubbles: true}));
      sinon.assert.calledTwice(onTimingsMarkerClick);
    });

    it('renders TIMESTAMP_MARKER item with left position', () => {
      const markerOverlay: Trace.Types.Overlays.TimestampMarker = {
        type: 'TIMESTAMP_MARKER',
        timestamp: Trace.Types.Timing.Micro(50),
      };

      const target = document.createElement('div');
      const output: Overlays.Overlays.ViewOutput = {};
      Overlays.Overlays.DEFAULT_VIEW(createBaseViewInput({
                                       overlays: [{
                                         type: 'TIMESTAMP_MARKER',
                                         overlay: markerOverlay,
                                         jslogContext: 'timeline.overlays.cursor-timestamp-marker',
                                         isVisible: true,
                                         left: 25,
                                       }],
                                     }),
                                     output, target);

      const timestampEl = output.elementForOverlay?.(markerOverlay);
      assert.isOk(timestampEl);
      assert.strictEqual(timestampEl.style.left, '25px');
    });

    it('renders CANDY_STRIPED_TIME_RANGE item with bounds and cut-off classes', () => {
      const fakeEvent = makeInstantEvent('test-event', 50);
      const candyOverlay: Trace.Types.Overlays.CandyStripedTimeRange = {
        type: 'CANDY_STRIPED_TIME_RANGE',
        entry: fakeEvent,
        bounds: microsecondsTraceWindow(10, 90),
      };

      const target = document.createElement('div');
      const output: Overlays.Overlays.ViewOutput = {};
      Overlays.Overlays.DEFAULT_VIEW(createBaseViewInput({
                                       overlays: [{
                                         type: 'CANDY_STRIPED_TIME_RANGE',
                                         overlay: candyOverlay,
                                         jslogContext: 'timeline.overlays.candy-striped-time-range',
                                         isVisible: true,
                                         left: 10,
                                         top: 20,
                                         width: 80,
                                         height: 17,
                                         cutOffTop: true,
                                         cutOffBottom: false,
                                       }],
                                     }),
                                     output, target);

      const candyEl = output.elementForOverlay?.(candyOverlay);
      assert.isOk(candyEl);
      assert.isTrue(candyEl.classList.contains('cut-off-top'));
      assert.strictEqual(candyEl.style.width, '80px');
    });

    it('forwards TIMINGS_MARKER mousemove and mouseout callbacks', () => {
      const fakeEvent: Trace.Types.Events.FirstContentfulPaint = {
        ...makeInstantEvent(Trace.Types.Events.Name.MARK_FCP, 50),
        name: Trace.Types.Events.Name.MARK_FCP,
        ph: Trace.Types.Events.Phase.MARK,
        args: {frame: 'frame-id', data: {navigationId: 'nav-id'}},
      };
      const timingsOverlay: Trace.Types.Overlays.TimingsMarker = {
        type: 'TIMINGS_MARKER',
        adjustedTimestamp: Trace.Types.Timing.Micro(50),
        entries: [fakeEvent],
        entryToFieldResult: new Map(),
      };
      const onTimingsMarkerMouseMove = sinon.spy();
      const onTimingsMarkerMouseOut = sinon.spy();

      const target = document.createElement('div');
      const output: Overlays.Overlays.ViewOutput = {};
      Overlays.Overlays.DEFAULT_VIEW(createBaseViewInput({
                                       onTimingsMarkerMouseMove,
                                       onTimingsMarkerMouseOut,
                                       overlays: [{
                                         type: 'TIMINGS_MARKER',
                                         overlay: timingsOverlay,
                                         jslogContext: null,
                                         isVisible: true,
                                         left: 50,
                                         markerColor: 'rgb(1, 2, 3)',
                                         adjustedTimestamp: Trace.Types.Timing.Micro(50),
                                         markers: [{
                                           entry: fakeEvent,
                                           title: 'LCP',
                                           color: 'rgb(1, 2, 3)',
                                           popoverName: 'Largest Contentful Paint',
                                           fieldResult: undefined,
                                         }],
                                       }],
                                     }),
                                     output, target);

      const markerTitleEl = output.elementForOverlay?.(timingsOverlay)?.querySelector<HTMLElement>('.marker-title');
      assert.isOk(markerTitleEl);
      markerTitleEl.dispatchEvent(new MouseEvent('mousemove', {bubbles: true}));
      sinon.assert.calledOnce(onTimingsMarkerMouseMove);
      markerTitleEl.dispatchEvent(new MouseEvent('mouseout', {bubbles: true}));
      sinon.assert.calledOnce(onTimingsMarkerMouseOut);
    });

    it('renders TIMESPAN_BREAKDOWN item and mounts TimespanBreakdownOverlay widget', async () => {
      const sections: Trace.Types.Overlays.TimespanBreakdownEntryBreakdown[] = [{
        bounds: microsecondsTraceWindow(10, 90),
        label: 'Section 1',
        showDuration: true,
      }];
      const breakdownOverlay: Trace.Types.Overlays.TimespanBreakdown = {
        type: 'TIMESPAN_BREAKDOWN',
        sections,
        renderLocation: 'BELOW_EVENT',
      };

      const target = document.createElement('div');
      renderElementIntoDOM(target);
      const output: Overlays.Overlays.ViewOutput = {};
      Overlays.Overlays.DEFAULT_VIEW(createBaseViewInput({
                                       overlays: [{
                                         type: 'TIMESPAN_BREAKDOWN',
                                         overlay: breakdownOverlay,
                                         jslogContext: 'timeline.overlays.timespan-breakdown',
                                         isVisible: true,
                                         positionedByEvent: true,
                                         isBelowEntry: true,
                                         canvasRect: new DOMRect(0, 0, 500, 300),
                                         sections,
                                         left: 10,
                                         width: 80,
                                         widths: [{left: 10, width: 80}],
                                         maxHeight: 50,
                                         top: 40,
                                       }],
                                     }),
                                     output, target);
      await UI.Widget.Widget.allUpdatesComplete;

      const breakdownEl = output.elementForOverlay?.(breakdownOverlay);
      assert.isOk(breakdownEl);
      assert.isTrue(breakdownEl.classList.contains('positioned-by-event'));
      const widgetEl = breakdownEl.querySelector('devtools-widget');
      assert.isOk(widgetEl);
      assert.instanceOf(UI.Widget.Widget.get(widgetEl), Components.TimespanBreakdownOverlay.TimespanBreakdownOverlay);
    });

    it('renders ENTRY_LABEL item with bring-forward, opacity, z-index, and event forwarding', () => {
      const fakeEvent = makeInstantEvent('test-event', 50);
      const labelOverlay: Trace.Types.Overlays.EntryLabel = {
        type: 'ENTRY_LABEL',
        entry: fakeEvent,
        label: 'test label',
      };
      const onEntryLabelMouseOver = sinon.spy();
      const onEntryLabelMouseOut = sinon.spy();
      const onEntryLabelClick = sinon.spy();

      const target = document.createElement('div');
      const output: Overlays.Overlays.ViewOutput = {};
      Overlays.Overlays.DEFAULT_VIEW(
          createBaseViewInput({
            onEntryLabelMouseOver,
            onEntryLabelMouseOut,
            onEntryLabelClick,
            overlays: [{
              type: 'ENTRY_LABEL',
              overlay: labelOverlay,
              jslogContext: 'timeline.overlays.entry-label',
              isVisible: true,
              label: 'test label',
              shouldDrawBelowEntry: false,
              callTree: null,
              entryHighlight: {width: 50, height: 17, cutOffTop: false, cutOffBottom: false, cutOffRight: false},
              top: 100,
              left: 200,
              width: 50,
              opacity: '0.5',
              zIndex: '9',
              bringForward: true,
            }],
          }),
          output, target);

      const labelEl = output.elementForOverlay?.(labelOverlay);
      assert.isOk(labelEl);
      assert.isTrue(labelEl.classList.contains('bring-forward'));
      assert.strictEqual(labelEl.style.opacity, '0.5');
      assert.strictEqual(labelEl.style.zIndex, '9');

      labelEl.dispatchEvent(new MouseEvent('mouseover', {bubbles: true}));
      sinon.assert.calledOnceWithExactly(onEntryLabelMouseOver, labelOverlay);
      labelEl.dispatchEvent(new MouseEvent('mouseout', {bubbles: true}));
      sinon.assert.calledOnce(onEntryLabelMouseOut);
      dispatchClickEvent(labelEl);
      sinon.assert.calledOnceWithExactly(onEntryLabelClick, labelOverlay);
    });

    it('renders TIME_RANGE item with overlap classes, bounds, and mouseenter/mouseleave callbacks', () => {
      const rangeOverlay: Trace.Types.Overlays.TimeRangeLabel = {
        type: 'TIME_RANGE',
        label: 'range label',
        showDuration: true,
        bounds: microsecondsTraceWindow(10, 90),
      };
      const onTimeRangeMouseEnter = sinon.spy();
      const onTimeRangeMouseLeave = sinon.spy();

      const target = document.createElement('div');
      const output: Overlays.Overlays.ViewOutput = {};
      Overlays.Overlays.DEFAULT_VIEW(createBaseViewInput({
                                       onTimeRangeMouseEnter,
                                       onTimeRangeMouseLeave,
                                       overlays: [{
                                         type: 'TIME_RANGE',
                                         overlay: rangeOverlay,
                                         jslogContext: 'timeline.overlays.time-range',
                                         isVisible: true,
                                         label: 'range label',
                                         duration: Trace.Types.Timing.Micro(80),
                                         canvasRect: null,
                                         left: 10,
                                         width: 80,
                                         overlapClasses: ['overlap-1'],
                                       }],
                                     }),
                                     output, target);

      const rangeEl = output.elementForOverlay?.(rangeOverlay);
      assert.isOk(rangeEl);
      assert.isTrue(rangeEl.classList.contains('overlap-1'));
      assert.strictEqual(rangeEl.style.left, '10px');
      assert.strictEqual(rangeEl.style.width, '80px');

      rangeEl.dispatchEvent(new MouseEvent('mouseenter'));
      sinon.assert.calledOnceWithExactly(onTimeRangeMouseEnter, rangeOverlay);
      rangeEl.dispatchEvent(new MouseEvent('mouseleave'));
      sinon.assert.calledOnce(onTimeRangeMouseLeave);
    });

    function createEntriesLinkTestItem(hasValidEntries: boolean): {
      linkOverlay: Trace.Types.Overlays.EntriesLink,
      item: Overlays.Overlays.EntriesLinkOverlayViewItem,
    } {
      const fakeFrom = makeInstantEvent('from-event', 10);
      const fakeTo = makeInstantEvent('to-event', 50);
      const linkOverlay: Trace.Types.Overlays.EntriesLink = {
        type: 'ENTRIES_LINK',
        entryFrom: fakeFrom,
        entryTo: fakeTo,
        state: Trace.Types.File.EntriesLinkState.CREATION_NOT_STARTED,
      };
      return {
        linkOverlay,
        item: {
          type: 'ENTRIES_LINK',
          overlay: linkOverlay,
          jslogContext: null,
          isVisible: true,
          hasValidEntries,
          hasValidFromPosition: true,
          fromEntryCoordinateAndDimensions: {x: 10, y: 20, length: 30, height: 16},
          toEntryCoordinateAndDimensions: {x: 40, y: 20},
          linkState: Trace.Types.File.EntriesLinkState.CREATION_NOT_STARTED,
          canvasRect: null,
          hideArrow: false,
          fromEntryIsSource: true,
          toEntryIsSource: true,
          entriesVisibility: {fromEntryVisibility: true, toEntryVisibility: true},
        },
      };
    }

    it('omits ENTRIES_LINK widget when hasValidEntries is false', () => {
      const {linkOverlay, item} = createEntriesLinkTestItem(false);
      const target = document.createElement('div');
      renderElementIntoDOM(target);
      const output: Overlays.Overlays.ViewOutput = {};
      Overlays.Overlays.DEFAULT_VIEW(createBaseViewInput({overlays: [item]}), output, target);

      const linkEl = output.elementForOverlay?.(linkOverlay);
      assert.isOk(linkEl);
      assert.isNull(linkEl.querySelector('devtools-widget'));
    });

    it('renders ENTRIES_LINK widget when hasValidEntries is true and forwards onStartCreating', async () => {
      const {linkOverlay, item} = createEntriesLinkTestItem(true);
      const onEntriesLinkStartCreating = sinon.spy();
      const target = document.createElement('div');
      renderElementIntoDOM(target);
      const output: Overlays.Overlays.ViewOutput = {};
      Overlays.Overlays.DEFAULT_VIEW(createBaseViewInput({onEntriesLinkStartCreating, overlays: [item]}), output,
                                     target);
      await UI.Widget.Widget.allUpdatesComplete;

      const linkEl = output.elementForOverlay?.(linkOverlay);
      assert.isOk(linkEl);
      const icon = linkEl.querySelector<HTMLElement>('.create-link-icon');
      assert.isOk(icon);
      const startEventSpy = sinon.spy();
      linkEl.addEventListener(Components.EntriesLinkOverlay.EntryLinkStartCreating.eventName, startEventSpy);
      dispatchClickEvent(icon);

      sinon.assert.calledOnceWithExactly(onEntriesLinkStartCreating, linkOverlay);
      sinon.assert.calledOnce(startEventSpy);
    });
  });
});

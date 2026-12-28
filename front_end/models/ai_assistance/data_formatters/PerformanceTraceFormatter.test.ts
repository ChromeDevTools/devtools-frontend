// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import type * as Platform from '../../../core/platform/platform.js';
import * as TextUtils from '../../../core/text_utils/text_utils.js';
import * as CrUXManager from '../../../models/crux-manager/crux-manager.js';
import * as Trace from '../../../models/trace/trace.js';
import {deinitializeGlobalVars} from '../../../testing/EnvironmentHelpers.js';
import {setupLocaleHooks} from '../../../testing/LocaleHelpers.js';
import {SnapshotTester} from '../../../testing/SnapshotTester.js';
import {TestUniverse} from '../../../testing/TestUniverse.js';
import {
  createTraceExtensionDataFromEvents,
  createTraceExtensionDataFromPerformanceAPITestInput,
  getBaseTraceHandlerData,
  makeTimingEventWithConsoleExtensionData,
  type PerformanceAPIExtensionTestData,
} from '../../../testing/TraceHelpersCore.js';
import {TraceLoader} from '../../../testing/TraceLoader.js';
import type * as Workspace from '../../workspace/workspace.js';
import {AICallTree, AIContext, PerformanceTraceFormatter} from '../ai_assistance.js';

async function createFormatter(
    context: Mocha.Context|Mocha.Suite|null,
    name: string,
    cruxManager: CrUXManager.CrUXManager,
    ):
    Promise<
        {formatter: PerformanceTraceFormatter.PerformanceTraceFormatter, parsedTrace: Trace.TraceModel.ParsedTrace}> {
  const parsedTrace = await TraceLoader.traceEngine(context, name);
  assert.isOk(parsedTrace.insights);
  const focus = AIContext.AgentFocus.fromParsedTrace(parsedTrace);
  const formatter = new PerformanceTraceFormatter.PerformanceTraceFormatter(focus, null, cruxManager);
  // Don't need an implementation, gonna mock it anyway.
  formatter.resolveFunctionCode = async () => {
    return null;
  };
  stubResolveFunctionCode(formatter);
  return {formatter, parsedTrace};
}

// We don't have real UISourceCodes, so stub resolveFunctionCode.
function stubResolveFunctionCode(formatter: PerformanceTraceFormatter.PerformanceTraceFormatter) {
  sinon.stub(formatter, 'resolveFunctionCode')
      .callsFake(async (url: Platform.DevToolsPath.UrlString, line: number, column: number) => {
        if (line === -1 || column === -1) {
          return null;
        }

        const range = new TextUtils.TextRange.TextRange(line, column, line + 3, 10);
        const code = `() => { /* some code from ${url}... */ }`;
        return {
          functionBounds: {
            uiSourceCode: {
              url() {
                return url;
              },
            } as Workspace.UISourceCode.UISourceCode,
            range,
            name: '',
          },
          range,
          rangeWithContext: new TextUtils.TextRange.TextRange(Math.max(line - 3, 0), 0, line + 6, 0),
          code,
          codeWithContext: `// context ...\n\n${code}\n\n// context ...`,
          text: new TextUtils.Text.Text(''),
        };
      });
}

describe('PerformanceTraceFormatter', function() {
  setupLocaleHooks();

  const snapshotTester = new SnapshotTester(this, import.meta);

  let cruxManager: CrUXManager.CrUXManager;

  beforeEach(() => {
    const universe = new TestUniverse();
    cruxManager = universe.cruxManager;
    sinon.stub(CrUXManager.CrUXManager, 'instance').returns(cruxManager);
  });

  afterEach(async () => {
    await deinitializeGlobalVars();
  });

  describe('formatTraceSummary', () => {
    it('web-dev.json.gz', async function() {
      const {formatter} = await createFormatter(this, 'web-dev.json.gz', cruxManager);
      const output = formatter.formatTraceSummary();
      snapshotTester.assert(this, output);
    });

    it('yahoo-news.json.gz', async function() {
      const {formatter} = await createFormatter(this, 'yahoo-news.json.gz', cruxManager);
      const output = formatter.formatTraceSummary();
      snapshotTester.assert(this, output);
    });

    it('multiple-navigations-render-blocking.json.gz', async function() {
      const {formatter} = await createFormatter(this, 'multiple-navigations-render-blocking.json.gz', cruxManager);
      const output = formatter.formatTraceSummary();
      snapshotTester.assert(this, output);
    });

    it('deals with CrUX manager errors', async function() {
      sinon.stub(cruxManager, 'getSelectedScope').throws(new Error('something went wrong with CrUX Manager'));
      const {formatter} = await createFormatter(this, 'image-delivery.json.gz', cruxManager);
      const output = formatter.formatTraceSummary();
      snapshotTester.assert(this, output);
    });

    // This one has field data.
    it('image-delivery.json.gz', async function() {
      const {formatter} = await createFormatter(this, 'image-delivery.json.gz', cruxManager);
      const output = formatter.formatTraceSummary();
      snapshotTester.assert(this, output);
    });

    it('includes INP insight when there is no navigation', async function() {
      const {formatter} = await createFormatter(this, 'slow-interaction-button-click.json.gz', cruxManager);
      const output = formatter.formatTraceSummary();
      assert.include(output, 'INP: 139 ms');
      assert.include(output, 'insight name: INPBreakdown');
      snapshotTester.assert(this, output);
    });

    it('includes LCP insight of the provided deviceScope', async function() {
      const {parsedTrace} = await createFormatter(this, 'crux.json.gz', cruxManager);
      const focus = AIContext.AgentFocus.fromParsedTrace(parsedTrace);

      // Test PHONE scope (LCP is 1082 in crux.json.gz)
      const phoneFormatter = new PerformanceTraceFormatter.PerformanceTraceFormatter(focus, 'PHONE', cruxManager);
      const phoneOutput = phoneFormatter.formatTraceSummary();
      assert.include(phoneOutput, 'LCP: 1082 ms');

      // Test DESKTOP scope (LCP is 883 in crux.json.gz)
      const desktopFormatter = new PerformanceTraceFormatter.PerformanceTraceFormatter(focus, 'DESKTOP', cruxManager);
      const desktopOutput = desktopFormatter.formatTraceSummary();
      assert.include(desktopOutput, 'LCP: 883 ms');
    });

    describe('when there are no field metrics', () => {
      async function formatSummaryWithFieldData(context: Mocha.Context,
                                                cruxFieldData: CrUXManager.PageResult[]|undefined): Promise<string> {
        const parsedTrace = await TraceLoader.traceEngine(context, 'image-delivery.json.gz');
        // Copy rather than mutate: TraceLoader caches parsed traces across tests.
        const traceWithFieldData = {...parsedTrace, metadata: {...parsedTrace.metadata, cruxFieldData}};
        const focus = AIContext.AgentFocus.fromParsedTrace(traceWithFieldData);
        return new PerformanceTraceFormatter.PerformanceTraceFormatter(focus, null, cruxManager).formatTraceSummary();
      }

      const notFetchedCases: Array<[string, CrUXManager.PageResult[] | undefined]> =
          [['undefined', undefined], ['empty', []]];
      for (const [label, cruxFieldData] of notFetchedCases) {
        it(`says field data was not fetched when field data is ${label}`, async function() {
          const output = await formatSummaryWithFieldData(this, cruxFieldData);
          assert.include(output, 'Metrics (field / real users): n/a – field data not fetched');
          assert.notInclude(output, 'no data for this page in CrUX');
        });
      }

      it('says CrUX has no data when the lookup returned nothing', async function() {
        const emptyPageResult: CrUXManager.PageResult = {
          'origin-ALL': null,
          'origin-DESKTOP': null,
          'origin-PHONE': null,
          'origin-TABLET': null,
          'url-ALL': null,
          'url-DESKTOP': null,
          'url-PHONE': null,
          'url-TABLET': null,
          warnings: [],
          normalizedUrl: '',
        };
        const output = await formatSummaryWithFieldData(this, [emptyPageResult]);
        assert.include(output, 'Metrics (field / real users): n/a – no data for this page in CrUX');
        assert.notInclude(output, 'field data not fetched');
      });
    });
  });

  describe('hasCriticalRequests', () => {
    it('returns true when trace contains critical requests', async function() {
      const {formatter} = await createFormatter(this, 'render-blocking-requests.json.gz', cruxManager);
      assert.isTrue(formatter.hasCriticalRequests());
    });

    it('returns false when trace does not contain critical requests', async function() {
      const {formatter} = await createFormatter(this, 'multiple-navigations-render-blocking.json.gz', cruxManager);
      assert.isFalse(formatter.hasCriticalRequests());
    });
  });

  describe('formatCriticalRequests', () => {
    it('render-blocking-requests.json.gz', async function() {
      const {formatter} = await createFormatter(this, 'render-blocking-requests.json.gz', cruxManager);
      const output = await formatter.formatCriticalRequests();
      snapshotTester.assert(this, output);
    });

    it('multiple-navigations-render-blocking.json.gz', async function() {
      const {formatter} = await createFormatter(this, 'multiple-navigations-render-blocking.json.gz', cruxManager);
      const output = await formatter.formatCriticalRequests();
      snapshotTester.assert(this, output);
    });
  });

  describe('formatLongestTasks', () => {
    it('long-task-from-worker-thread.json.gz', async function() {
      const {formatter} = await createFormatter(this, 'long-task-from-worker-thread.json.gz', cruxManager);
      const output = await formatter.formatLongestTasks();
      snapshotTester.assert(this, output);
    });

    it('multiple-navigations-render-blocking.json.gz', async function() {
      const {formatter} = await createFormatter(this, 'multiple-navigations-render-blocking.json.gz', cruxManager);
      const output = await formatter.formatLongestTasks();
      snapshotTester.assert(this, output);
    });
  });

  describe('formatLongTasks', () => {
    it('yahoo-news.json.gz', async function() {
      const {formatter} = await createFormatter(this, 'yahoo-news.json.gz', cruxManager);
      const output = formatter.formatTraceLongTasks();
      snapshotTester.assert(this, output);
    });

    it('returns empty string when minDurationMicros filters out all tasks', async function() {
      const {formatter, parsedTrace} = await createFormatter(this, 'yahoo-news.json.gz', cruxManager);
      const output = formatter.formatLongTasks(parsedTrace.data.Meta.traceBounds, {minDurationMicros: 1_000_000_000});
      assert.strictEqual(output, '');
    });
  });

  describe('formatMainThreadBottomUpSummary', () => {
    it('yahoo-news.json.gz', async function() {
      const {formatter} = await createFormatter(this, 'yahoo-news.json.gz', cruxManager);
      const output = await formatter.formatMainThreadBottomUpSummary();
      snapshotTester.assert(this, output);
    });

    it('multiple-navigations-render-blocking.json.gz', async function() {
      const {formatter} = await createFormatter(this, 'multiple-navigations-render-blocking.json.gz', cruxManager);
      const output = await formatter.formatMainThreadBottomUpSummary();
      snapshotTester.assert(this, output);
    });
  });

  describe('formatThirdPartySummary', () => {
    it('yahoo-news.json.gz', async function() {
      const {formatter} = await createFormatter(this, 'yahoo-news.json.gz', cruxManager);
      const output = await formatter.formatThirdPartySummary();
      snapshotTester.assert(this, output);
    });

    it('multiple-navigations-render-blocking.json.gz', async function() {
      const {formatter} = await createFormatter(this, 'multiple-navigations-render-blocking.json.gz', cruxManager);
      const output = await formatter.formatThirdPartySummary();
      snapshotTester.assert(this, output);
    });
  });

  it('formatMainThreadTrackSummary', async function() {
    const {formatter, parsedTrace} = await createFormatter(this, 'yahoo-news.json.gz', cruxManager);
    const min = parsedTrace.data.Meta.traceBounds.min;
    const max = (parsedTrace.data.Meta.traceBounds.min +
                 Trace.Helpers.Timing.milliToMicro(Trace.Types.Timing.Milli(5000))) as Trace.Types.Timing.Micro;
    const bounds = Trace.Helpers.Timing.traceWindowFromMicroSeconds(min, max);
    const output = await formatter.formatMainThreadTrackSummary(bounds);
    snapshotTester.assert(this, output);
  });

  it('formatNetworkTrackSummary', async function() {
    const {formatter, parsedTrace} = await createFormatter(this, 'yahoo-news.json.gz', cruxManager);
    // Just check the first 300 ms.
    const min = parsedTrace.data.Meta.traceBounds.min;
    const max = (parsedTrace.data.Meta.traceBounds.min +
                 Trace.Helpers.Timing.milliToMicro(Trace.Types.Timing.Milli(300))) as Trace.Types.Timing.Micro;
    const bounds = Trace.Helpers.Timing.traceWindowFromMicroSeconds(min, max);
    const output = formatter.formatNetworkTrackSummary(bounds);
    snapshotTester.assert(this, output);
  });

  describe('formatCallTree', () => {
    it('long-task-from-worker-thread.json.gz', async function() {
      const {formatter, parsedTrace} = await createFormatter(this, 'long-task-from-worker-thread.json.gz', cruxManager);
      const event = new Trace.EventsSerializer.EventsSerializer().eventForKey('r-62', parsedTrace);
      const tree = AICallTree.AICallTree.fromEvent(event, parsedTrace);
      assert.exists(tree);
      const output = await formatter.formatCallTree(tree);
      snapshotTester.assert(this, output);
    });

    it('web-dev.json.gz', async function() {
      const {formatter, parsedTrace} = await createFormatter(this, 'web-dev.json.gz', cruxManager);
      const event = new Trace.EventsSerializer.EventsSerializer().eventForKey(
          'p-73704-775-2074-418' as Trace.Types.File.SerializableKey, parsedTrace);
      const tree = AICallTree.AICallTree.fromEvent(event, parsedTrace);
      assert.exists(tree);
      const output = await formatter.formatCallTree(tree);
      snapshotTester.assert(this, output);
    });
  });

  describe('formatNetworkRequests', () => {
    it('formats network requests that have redirects', async function() {
      const {formatter, parsedTrace} = await createFormatter(this, 'bad-document-request-latency.json.gz', cruxManager);
      const requestUrl = 'http://localhost:3000/redirect3';
      const request = parsedTrace.data.NetworkRequests.byTime.find(r => r.args.data.url === requestUrl);
      assert.isOk(request);
      const output = formatter.formatNetworkRequests([request], {verbose: true});
      snapshotTester.assert(this, output);
    });

    it('formats network requests in verbose mode', async function() {
      const {formatter, parsedTrace} = await createFormatter(this, 'lcp-images.json.gz', cruxManager);
      const requestUrl = 'https://fonts.googleapis.com/css2?family=Poppins:ital,wght@1,800';
      const request = parsedTrace.data.NetworkRequests.byTime.find(r => r.args.data.url === requestUrl);
      assert.isOk(request);
      const output = formatter.formatNetworkRequests([request], {verbose: true});
      snapshotTester.assert(this, output);
    });

    it('defaults to verbose mode when 1 request and verbose option is not defined', async function() {
      const {formatter, parsedTrace} = await createFormatter(this, 'lcp-images.json.gz', cruxManager);
      const requestUrl = 'https://fonts.googleapis.com/css2?family=Poppins:ital,wght@1,800';
      const request = parsedTrace.data.NetworkRequests.byTime.find(r => r.args.data.url === requestUrl);
      assert.isOk(request);
      const output = formatter.formatNetworkRequests([request]);
      snapshotTester.assert(this, output);
    });

    it('formats in compressed mode if a request is duplicated in the array', async function() {
      const {formatter, parsedTrace} = await createFormatter(this, 'bad-document-request-latency.json.gz', cruxManager);
      const requests = parsedTrace.data.NetworkRequests.byTime;
      // Duplicate request so that the compressed format is used
      const output = formatter.formatNetworkRequests([requests[0], requests[0]]);
      snapshotTester.assert(this, output);
    });

    it('correctly formats an initiator chain for network-requests-initiators trace', async function() {
      const {formatter, parsedTrace} = await createFormatter(this, 'network-requests-initiators.json.gz', cruxManager);
      const request = parsedTrace.data.NetworkRequests.byTime;
      assert.isOk(request);
      const output = formatter.formatNetworkRequests(request);
      snapshotTester.assert(this, output);
    });
  });

  describe('custom tracks', () => {
    interface ConsoleExtensionEntryInput {
      name: string;
      ts: number;
      dur: number;
      track: string;
      trackGroup?: string;
      devtools?: Trace.Types.Extensions.JsonValue;
    }

    function createFormatterFromExtensionTraceData(
        extensionTraceData: Trace.Handlers.ModelHandlers.ExtensionTraceData.ExtensionTraceData):
        PerformanceTraceFormatter.PerformanceTraceFormatter {
      const parsedTrace = getBaseTraceHandlerData();
      parsedTrace.insights = new Map();
      (parsedTrace.data as {
        // eslint-disable-next-line @typescript-eslint/naming-convention
        ExtensionTraceData: Trace.Handlers.ModelHandlers.ExtensionTraceData.ExtensionTraceData,
      }).ExtensionTraceData = extensionTraceData;

      const focus = AIContext.AgentFocus.fromParsedTrace(parsedTrace);
      const formatter = new PerformanceTraceFormatter.PerformanceTraceFormatter(focus);
      formatter.resolveFunctionCode = async () => null;
      stubResolveFunctionCode(formatter);
      return formatter;
    }

    async function createFormatterWithExtensionData(extensionData: PerformanceAPIExtensionTestData[]):
        Promise<PerformanceTraceFormatter.PerformanceTraceFormatter> {
      const extensionTraceData = await createTraceExtensionDataFromPerformanceAPITestInput(extensionData);
      return createFormatterFromExtensionTraceData(extensionTraceData);
    }

    async function createFormatterWithConsoleExtensionData(entries: ConsoleExtensionEntryInput[]):
        Promise<PerformanceTraceFormatter.PerformanceTraceFormatter> {
      const events = entries
                         .map(entry => {
                           const event = makeTimingEventWithConsoleExtensionData({
                             name: entry.name,
                             ts: entry.ts,
                             start: entry.ts,
                             end: entry.ts + entry.dur,
                             track: entry.track,
                             trackGroup: entry.trackGroup,
                           });
                           if (entry.devtools !== undefined) {
                             event.args.data.devtools = JSON.stringify(entry.devtools);
                           }
                           return event;
                         })
                         .sort((a, b) => a.ts - b.ts);
      const extensionTraceData = await createTraceExtensionDataFromEvents(events);
      return createFormatterFromExtensionTraceData(extensionTraceData);
    }

    function makeBounds(min: number, max: number): Trace.Types.Timing.TraceWindowMicro {
      return Trace.Helpers.Timing.traceWindowFromMicroSeconds(
          Trace.Types.Timing.Micro(min),
          Trace.Types.Timing.Micro(max),
      );
    }

    function assertTrackSummaryOutput(result: PerformanceTraceFormatter.ExtensionTrackSummaryResult): string {
      if ('error' in result) {
        assert.fail(`Expected output, got error: ${result.error}`);
      }
      return result.output;
    }

    it('formats trace summary with custom track entry counts', async () => {
      const extensionData: PerformanceAPIExtensionTestData[] = [
        {
          detail: {
            devtools: {
              dataType: 'track-entry',
              track: 'An extension track',
              properties: [['Description', 'Something']],
            },
          },
          name: 'An extension measurement',
          ts: 100,
          dur: 100,
        },
        {
          detail: {
            devtools: {
              dataType: 'track-entry',
              trackGroup: 'Group 1',
              track: 'Track 1',
            },
          },
          name: 'Grouped measurement 1',
          ts: 200,
          dur: 50,
        },
        {
          detail: {
            devtools: {
              dataType: 'track-entry',
              trackGroup: 'Group 1',
              track: 'Track 1',
            },
          },
          name: 'Grouped measurement 2',
          ts: 300,
          dur: 50,
        },
      ];
      const formatter = await createFormatterWithExtensionData(extensionData);
      const output = formatter.formatTraceSummary();
      assert.include(output, '# Custom tracks');
      assert.include(output, '## Track: An extension track (1 entry)');
      assert.include(output, '## Group: Group 1');
      assert.include(output, '- Track: Track 1 (2 entries)');
    });

    it('formats custom track summary', async () => {
      const extensionData: PerformanceAPIExtensionTestData[] = [
        {
          detail: {
            devtools: {
              dataType: 'track-entry',
              track: 'An extension track',
              properties: [['Description', 'Something']],
            },
          },
          name: 'An extension measurement',
          ts: 100,
          dur: 100,
        },
        {
          detail: {
            devtools: {
              dataType: 'track-entry',
              trackGroup: 'Group 1',
              track: 'Track 1',
            },
          },
          name: 'Grouped measurement',
          ts: 200,
          dur: 50,
        },
      ];
      const formatter = await createFormatterWithExtensionData(extensionData);
      const output = assertTrackSummaryOutput(formatter.formatExtensionTrackSummary(makeBounds(0, 500)));
      assert.include(output, '# Track: An extension track (1 entry)');
      assert.include(output, 'Name: An extension measurement');
      assert.include(output, 'eventKey: (eventKey:');
      assert.notInclude(output, 'Name: An extension measurement, ts:');
      assert.include(output, 'duration: 0.1\u00a0ms');
      assert.include(output, 'properties: {Description: "Something"}');
      assert.include(output, '# Track Group: Group 1');
      assert.include(output, '## Track: Track 1 (1 entry)');
      assert.include(output, 'Name: Grouped measurement');
    });

    it('returns an error when no custom tracks were recorded', async () => {
      const formatter = await createFormatterWithExtensionData([]);
      const result = formatter.formatExtensionTrackSummary(makeBounds(0, 500));
      assert.deepEqual(result, {error: 'No custom tracks were recorded in this trace.'});
    });

    it('includes console.timeStamp userDetail object properties', async () => {
      const formatter = await createFormatterWithConsoleExtensionData([
        {
          name: 'RenderApp',
          ts: 100,
          dur: 250,
          track: 'Runtime',
          trackGroup: 'Wiz',
          devtools: {Operation: 'render', Component: 'App'},
        },
      ]);
      const output = assertTrackSummaryOutput(formatter.formatExtensionTrackSummary(makeBounds(0, 500)));
      assert.include(output, 'properties: {Operation: "render", Component: "App"}');
    });

    it('omits empty or null userDetail and wraps primitive userDetail under detail', async () => {
      const formatter = await createFormatterWithConsoleExtensionData([
        {
          name: 'EmptyString',
          ts: 100,
          dur: 10,
          track: 'Runtime',
          devtools: '',
        },
        {
          name: 'UndefinedDevtools',
          ts: 120,
          dur: 10,
          track: 'Runtime',
        },
        {
          name: 'NullDevtools',
          ts: 140,
          dur: 10,
          track: 'Runtime',
          devtools: null,
        },
        {
          name: 'PrimitiveLabel',
          ts: 160,
          dur: 10,
          track: 'Runtime',
          devtools: 'label',
        },
      ]);
      const output = assertTrackSummaryOutput(formatter.formatExtensionTrackSummary(makeBounds(0, 500)));
      const entryLines = output.split('\n').filter(line => line.startsWith('- Name: '));
      assert.lengthOf(entryLines, 4);
      assert.notInclude(entryLines[0], 'properties:');
      assert.notInclude(entryLines[1], 'properties:');
      assert.notInclude(entryLines[2], 'properties:');
      assert.include(entryLines[3], 'properties: {detail: "label"}');
    });

    it('prefers devtools properties over userDetail on key collision', async () => {
      const detailWithExtras = {
        devtools: {
          dataType: 'track-entry' as const,
          track: 'Track 1',
          properties: [['k', 'fromDevtools']] as Array<[string, Trace.Types.Extensions.JsonValue]>,
        },
        k: 'fromUser',
        extra: 1,
      };
      const formatter = await createFormatterWithExtensionData([
        {
          detail: detailWithExtras,
          name: 'Collision entry',
          ts: 100,
          dur: 50,
        },
      ]);
      const output = assertTrackSummaryOutput(formatter.formatExtensionTrackSummary(makeBounds(0, 500)));
      assert.include(output, 'properties: {k: "fromDevtools", extra: 1}');
    });

    it('truncates oversized userDetail properties at 500 characters', async () => {
      const longValue = 'x'.repeat(800);
      const formatter = await createFormatterWithConsoleExtensionData([
        {
          name: 'LargePayload',
          ts: 100,
          dur: 50,
          track: 'Runtime',
          devtools: {payload: longValue},
        },
      ]);
      const output = assertTrackSummaryOutput(formatter.formatExtensionTrackSummary(makeBounds(0, 500)));
      const match = /properties: \{([^}]*)\}/.exec(output);
      assert.isNotNull(match);
      const body = match[1];
      assert.isTrue(body.endsWith('…'));
      assert.lengthOf(body, 500);
      assert.notInclude(output, longValue);
    });

    it('filters custom tracks by trackGroup and trackName', async () => {
      const formatter = await createFormatterWithConsoleExtensionData([
        {name: 'Entry 1', ts: 100, dur: 50, trackGroup: 'Group 1', track: 'Track 1'},
        {name: 'Entry 2', ts: 200, dur: 50, trackGroup: 'Group 1', track: 'Track 2'},
        {name: 'Entry 3', ts: 300, dur: 50, trackGroup: 'Group 2', track: 'Track 1'},
      ]);
      const output = assertTrackSummaryOutput(formatter.formatExtensionTrackSummary(makeBounds(0, 500), {
        trackGroup: 'Group 1',
        trackName: 'Track 1',
      }));
      assert.include(output, '# Track Group: Group 1');
      assert.include(output, '## Track: Track 1 (1 entry)');
      assert.include(output, 'Name: Entry 1');
      assert.notInclude(output, 'Track 2');
      assert.notInclude(output, 'Group 2');
      assert.notInclude(output, 'Entry 3');
    });

    it('returns an error listing available tracks when filter matches nothing', async () => {
      const formatter = await createFormatterWithConsoleExtensionData([
        {name: 'Entry 1', ts: 100, dur: 50, trackGroup: 'Group 1', track: 'Track 1'},
        {name: 'Entry 2', ts: 200, dur: 50, track: 'Standalone'},
      ]);
      const result = formatter.formatExtensionTrackSummary(makeBounds(0, 500), {
        trackGroup: 'Group 1',
        trackName: 'Missing',
      });
      if ('output' in result) {
        assert.fail(`Expected error, got output: ${result.output}`);
      }
      assert.include(result.error, 'No custom track matched the filter. Available custom tracks:');
      assert.include(result.error, 'trackGroup="Group 1", trackName="Track 1"');
      assert.include(result.error, 'trackName="Standalone"');
    });

    it('returns empty bounds message when matched track has no entries in bounds', async () => {
      const formatter = await createFormatterWithConsoleExtensionData([
        {name: 'Entry 1', ts: 1000, dur: 50, track: 'Runtime'},
      ]);
      const result = formatter.formatExtensionTrackSummary(makeBounds(0, 500), {trackName: 'Runtime'});
      assert.deepEqual(result, {output: 'No custom track activity found in the given bounds'});
    });

    it('aggregates top entries across full bounds while paginating entries', async () => {
      const formatter = await createFormatterWithConsoleExtensionData([
        {name: 'Alpha', ts: 10, dur: 100, track: 'Runtime'},
        {name: 'Beta', ts: 20, dur: 500, track: 'Runtime'},
        {name: 'Gamma', ts: 30, dur: 200, track: 'Runtime'},
        {name: 'Alpha', ts: 40, dur: 100, track: 'Runtime'},
        {name: 'Beta', ts: 50, dur: 300, track: 'Runtime'},
        {name: 'Gamma', ts: 60, dur: 100, track: 'Runtime'},
      ]);
      const output =
          assertTrackSummaryOutput(formatter.formatExtensionTrackSummary(makeBounds(0, 1000), {offset: 2, limit: 2}));
      const [aggregatesSection, entriesSection] = output.split('Entries:\n');
      assert.include(aggregatesSection, 'Top entries by inclusive duration:');
      const betaIndex = aggregatesSection.indexOf('- Beta: count: 2, total: 0.8\u00a0ms, max: 0.5\u00a0ms');
      const gammaIndex = aggregatesSection.indexOf('- Gamma: count: 2, total: 0.3\u00a0ms, max: 0.2\u00a0ms');
      const alphaIndex = aggregatesSection.indexOf('- Alpha: count: 2, total: 0.2\u00a0ms, max: 0.1\u00a0ms');
      assert.isAbove(betaIndex, -1);
      assert.isAbove(gammaIndex, betaIndex);
      assert.isAbove(alphaIndex, gammaIndex);

      const entryLines = entriesSection.split('\n').filter(line => line.startsWith('- Name: '));
      assert.lengthOf(entryLines, 2);
      assert.include(entryLines[0], 'Name: Gamma');
      assert.include(entryLines[0], 'ts: 30');
      assert.include(entryLines[1], 'Name: Alpha');
      assert.include(entryLines[1], 'ts: 40');
      assert.include(entriesSection, 'Showing entries 3–4 of 6.');
    });

    it('reports out-of-range pagination offset while preserving aggregate summary', async () => {
      const formatter = await createFormatterWithConsoleExtensionData([
        {name: 'Alpha', ts: 10, dur: 100, track: 'Runtime'},
        {name: 'Beta', ts: 20, dur: 200, track: 'Runtime'},
      ]);
      const output =
          assertTrackSummaryOutput(formatter.formatExtensionTrackSummary(makeBounds(0, 500), {offset: 5, limit: 2}));
      assert.include(output, 'Top entries by inclusive duration:');
      assert.include(output, '- Beta: count: 1');
      assert.include(output, 'No entries in range 6–7 (2 total entries in bounds).');
    });

    it('omits eventKey and emits ts when includeEventKey is false', async () => {
      const formatter = await createFormatterWithConsoleExtensionData([
        {name: 'Alpha', ts: 100, dur: 50, track: 'Runtime'},
      ]);
      const output =
          assertTrackSummaryOutput(formatter.formatExtensionTrackSummary(makeBounds(0, 500), {includeEventKey: false}));
      assert.include(output, 'ts: 100');
      assert.notInclude(output, 'eventKey:');
    });
  });

  describe('formatEventForAI', () => {
    it('sanitizes headers for network requests', () => {
      const mockNetworkEvent = {
        name: Trace.Types.Events.Name.SYNTHETIC_NETWORK_REQUEST,
        args: {
          data: {
            responseHeaders: [
              {name: 'x-csrf-token', value: 'secret'},
              {name: 'content-type', value: 'text/html'},
            ],
          },
        },
      } as unknown as Trace.Types.Events.Event;

      const output = PerformanceTraceFormatter.formatEventForAI(mockNetworkEvent);
      const parsed = JSON.parse(output);
      assert.deepEqual(parsed.args.data.responseHeaders, [
        {name: 'x-csrf-token', value: '<redacted>'},
        {name: 'content-type', value: 'text/html'},
      ]);
    });

    it('sanitizes headers for ResourceReceiveResponse events', () => {
      const mockReceiveResponseEvent = {
        name: Trace.Types.Events.Name.RESOURCE_RECEIVE_RESPONSE,
        args: {
          data: {
            headers: [
              {name: 'cookie', value: 'secret'},
              {name: 'accept', value: '*/*'},
            ],
          },
        },
      } as unknown as Trace.Types.Events.Event;

      const output = PerformanceTraceFormatter.formatEventForAI(mockReceiveResponseEvent);
      const parsed = JSON.parse(output);
      assert.deepEqual(parsed.args.data.headers, [
        {name: 'cookie', value: '<redacted>'},
        {name: 'accept', value: '*/*'},
      ]);
    });

    it('redacts script source for RundownScriptSource events', () => {
      const mockRundownEvent = {
        name: 'ScriptCatchup',
        cat: 'disabled-by-default-devtools.v8-source-rundown-sources',
        args: {
          data: {
            isolate: 'isolate-1',
            scriptId: 'script-1',
            length: 100,
            sourceText: 'function secret() { return 42; }',
          },
        },
      } as unknown as Trace.Types.Events.Event;

      const output = PerformanceTraceFormatter.formatEventForAI(mockRundownEvent);
      const parsed = JSON.parse(output);
      assert.isUndefined(parsed.args.data.sourceText);
      assert.deepEqual(parsed.args.data, {
        isolate: 'isolate-1',
        scriptId: 'script-1',
        length: 100,
      });
    });

    it('redacts script source for RundownScriptSourceLarge events', () => {
      const mockRundownLargeEvent = {
        name: 'LargeScriptCatchup',
        cat: 'disabled-by-default-devtools.v8-source-rundown-sources',
        args: {
          data: {
            isolate: 'isolate-1',
            scriptId: 'script-1',
            splitIndex: 0,
            splitCount: 2,
            sourceText: 'function secret() { return 42; }',
          },
        },
      } as unknown as Trace.Types.Events.Event;

      const output = PerformanceTraceFormatter.formatEventForAI(mockRundownLargeEvent);
      const parsed = JSON.parse(output);
      assert.isUndefined(parsed.args.data.sourceText);
      assert.deepEqual(parsed.args.data, {
        isolate: 'isolate-1',
        scriptId: 'script-1',
        splitIndex: 0,
        splitCount: 2,
      });
    });

    it('redacts snapshot data for modern Screenshot events', () => {
      const mockScreenshotEvent = {
        name: Trace.Types.Events.Name.SCREENSHOT,
        ph: Trace.Types.Events.Phase.INSTANT,
        args: {
          snapshot: 'base64rawimagedata...',
          source_id: 1,
          frame_sequence: 123,
          expected_display_time: 456,
        },
      } as unknown as Trace.Types.Events.Event;

      const output = PerformanceTraceFormatter.formatEventForAI(mockScreenshotEvent);
      const parsed = JSON.parse(output);
      assert.strictEqual(parsed.args.snapshot, '<redacted base64 image data>');
      assert.strictEqual(parsed.args.source_id, 1);
      assert.strictEqual(parsed.args.frame_sequence, 123);
      assert.strictEqual(parsed.args.expected_display_time, 456);
    });

    it('redacts av1_chunk data for AV1 VideoScreenshot events', () => {
      const mockAv1ScreenshotEvent: Trace.Types.Events.VideoScreenshot = {
        name: Trace.Types.Events.Name.VIDEO_SCREENSHOT,
        cat: 'disabled-by-default-devtools.video_screenshot',
        ph: Trace.Types.Events.Phase.INSTANT,
        s: Trace.Types.Events.Scope.THREAD,
        ts: Trace.Types.Timing.Micro(1000),
        pid: Trace.Types.Events.ProcessID(1),
        tid: Trace.Types.Events.ThreadID(1),
        args: {
          av1_chunk: 'base64av1chunkdata...',
          key_frame: true,
          source_id: 1,
          frame_sequence: 123,
          expected_display_time: Trace.Types.Timing.Micro(456),
        },
      };

      const output = PerformanceTraceFormatter.formatEventForAI(mockAv1ScreenshotEvent);
      const parsed = JSON.parse(output);
      assert.strictEqual(parsed.args.av1_chunk, '<redacted base64 video data>');
      assert.isUndefined(parsed.args.snapshot);
      assert.isTrue(parsed.args.key_frame);
      assert.strictEqual(parsed.args.source_id, 1);
    });

    it('redacts snapshot data for legacy Screenshot events', () => {
      const mockLegacyScreenshotEvent = {
        name: Trace.Types.Events.Name.SCREENSHOT,
        ph: Trace.Types.Events.Phase.OBJECT_SNAPSHOT,
        id: '0x1',
        args: {
          snapshot: 'legacybase64rawimagedata...',
        },
      } as unknown as Trace.Types.Events.Event;

      const output = PerformanceTraceFormatter.formatEventForAI(mockLegacyScreenshotEvent);
      const parsed = JSON.parse(output);
      assert.strictEqual(parsed.args.snapshot, '<redacted base64 image data>');
      assert.strictEqual(parsed.id, '0x1');
    });

    it('redacts dataUri data for legacy synthetic Screenshot events', () => {
      const mockLegacySyntheticScreenshotEvent = {
        name: Trace.Types.Events.Name.SCREENSHOT,
        ph: Trace.Types.Events.Phase.OBJECT_SNAPSHOT,
        args: {
          dataUri: 'data:image/jpg;base64,legacybase64rawimagedata...',
        },
      } as unknown as Trace.Types.Events.Event;

      const output = PerformanceTraceFormatter.formatEventForAI(mockLegacySyntheticScreenshotEvent);
      const parsed = JSON.parse(output);
      assert.strictEqual(parsed.args.dataUri, '<redacted base64 image data>');
    });

    it('serializes other events as-is', () => {
      const mockGenericEvent = {
        name: 'generic-event',
        ts: 1234,
        args: {
          data: {
            someProp: 'value',
          },
        },
      } as unknown as Trace.Types.Events.Event;

      const output = PerformanceTraceFormatter.formatEventForAI(mockGenericEvent);
      const parsed = JSON.parse(output);
      assert.deepEqual(parsed, mockGenericEvent);
    });
  });
});

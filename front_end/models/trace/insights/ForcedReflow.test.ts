// Copyright 2024 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import {getInsightOrError, processTrace} from '../../../testing/InsightHelpers.js';
import {setupLocaleHooks} from '../../../testing/LocaleHelpers.js';
import {
  getBaseTraceHandlerData,
  makeCompleteEvent,
  makeMockRendererHandlerData,
  microsecondsTraceWindow,
} from '../../../testing/TraceHelpersCore.js';
import * as Trace from '../trace.js';

describe('ForcedReflow', function() {
  setupLocaleHooks();

  it('generates call stacks', async function() {
    if (this.timeout() > 0) {
      this.timeout(45_000);
    }
    const {data, insights} = await processTrace(this, 'forced-reflow.json.gz');
    assert.strictEqual(insights.size, 1);
    const insight =
        getInsightOrError('ForcedReflow', insights, data.Meta.navigationsByNavigationId.values().next().value);

    // The 56ms forced reflow in this trace is triggered during EvaluateScript
    // rather than FunctionCall, so there is no topLevelFunctionCallData.
    assert.isUndefined(insight.topLevelFunctionCallData);
    assert.lengthOf(insight.aggregatedBottomUpData, 1);

    const callStack = insight.aggregatedBottomUpData[0];
    assert.strictEqual(callStack.bottomUpData?.functionName, 'sidemenuitemintoview');
    assert.strictEqual(callStack.bottomUpData?.lineNumber, 383);
    assert.strictEqual(callStack.bottomUpData?.columnNumber, 11);
    assert.strictEqual(callStack.totalTime, 56165);
    assert.lengthOf(callStack.relatedEvents, 2);
  });

  it('identifies top-level FunctionCall data for a forced reflow', function() {
    const frameId = 'frame1';
    const functionCall: Trace.Types.Events.FunctionCall = {
      ...makeCompleteEvent(Trace.Types.Events.Name.FUNCTION_CALL, 12_000, 45_000),
      name: Trace.Types.Events.Name.FUNCTION_CALL,
      args: {
        data: {
          frame: frameId,
          functionName: 'triggerReflow',
          scriptId: '1',
          url: 'https://example.com/app.js',
          lineNumber: 10,
          columnNumber: 5,
        },
      },
    };
    const layout: Trace.Types.Events.Layout = {
      ...makeCompleteEvent(Trace.Types.Events.Name.LAYOUT, 15_000, 35_000),
      name: Trace.Types.Events.Name.LAYOUT,
      args: {
        beginData: {
          frame: frameId,
          dirtyObjects: 10,
          partialLayout: false,
          totalObjects: 10,
          stackTrace: [{
            functionName: 'measureWidth',
            scriptId: '1',
            url: 'https://example.com/app.js',
            lineNumber: 12,
            columnNumber: 8,
          }],
        },
      },
    };

    const {data} = getBaseTraceHandlerData({
      Renderer: makeMockRendererHandlerData([functionCall, layout]),
      Warnings: {
        perEvent: new WeakMap([[layout, ['FORCED_REFLOW']]]),
        perWarning: new Map([['FORCED_REFLOW', [layout]]]),
      },
    });
    const insight = Trace.Insights.Models.ForcedReflow.generateInsight(
        data, {options: {}, frameId, bounds: microsecondsTraceWindow(0, 100_000)});

    assert.strictEqual(insight.state, 'fail');
    assert.strictEqual(insight.topLevelFunctionCallData?.topLevelFunctionCall.functionName, 'triggerReflow');
    assert.strictEqual(insight.topLevelFunctionCallData?.totalReflowTime, 35_000);
    assert.lengthOf(insight.aggregatedBottomUpData, 1);
    assert.strictEqual(insight.aggregatedBottomUpData[0].bottomUpData?.functionName, 'measureWidth');
  });
});

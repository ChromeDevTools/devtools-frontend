// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as Common from '../../../core/common/common.js';
import * as Host from '../../../core/host/host.js';
import * as i18n from '../../../core/i18n/i18n.js';
import * as SDK from '../../../core/sdk/sdk.js';

import {
  type BaseToolCapability,
  type DataHandlerResult,
  type DataTool,
  type PerformanceTraceCapability,
  PermissionPrompt,
  type StepAction,
  type ToolArgs,
  ToolName,
} from './Tool.js';

const UIStringsNotTranslate = {
  selectingTraceEvent: 'Selecting trace event',
} as const;

const lockedString = i18n.i18n.lockedString;

export interface SelectTraceEventByKeyArgs extends ToolArgs {
  eventKey: string;
}

export class SelectTraceEventByKeyTool implements
    DataTool<SelectTraceEventByKeyArgs, string, BaseToolCapability&PerformanceTraceCapability> {
  readonly name: ToolName = ToolName.SELECT_TRACE_EVENT_BY_KEY;
  readonly permissionPrompt: PermissionPrompt = PermissionPrompt.NEVER;
  readonly description: string = 'Selects and reveals a specific event by its key in the Performance panel Flamechart.';

  readonly parameters: Host.AidaClient.FunctionObjectParam<keyof SelectTraceEventByKeyArgs> = {
    type: Host.AidaClient.ParametersTypes.OBJECT,
    description: 'Arguments for selecting a trace event.',
    nullable: false,
    properties: {
      eventKey: {
        type: Host.AidaClient.ParametersTypes.STRING,
        description: 'The key of the event to select.',
        nullable: false,
      },
    },
    required: ['eventKey'],
  };

  displayInfoFromArgs(params: SelectTraceEventByKeyArgs): {
    title: string,
    action: StepAction,
  } {
    return {
      title: lockedString(UIStringsNotTranslate.selectingTraceEvent),
      action: {kind: 'call', code: `selectTraceEventByKey('${params.eventKey}')`},
    };
  }

  async handler(
      params: SelectTraceEventByKeyArgs,
      capabilities: BaseToolCapability&PerformanceTraceCapability,
      ): Promise<DataHandlerResult<string>> {
    const performanceTraceContext = capabilities.getPerformanceTraceContext();
    if (!performanceTraceContext) {
      return {error: 'Performance trace context is not available.'};
    }

    const focus = performanceTraceContext.getItem();
    const event = focus.lookupEvent(params.eventKey);
    if (!event) {
      return {error: `Could not find event with key "${params.eventKey}".`};
    }

    const revealable = new SDK.TraceObject.RevealableEvent(event);
    try {
      await Common.Revealer.reveal(revealable);
    } catch {
      // A failed reveal should not block returning the selected event context.
    }

    return {
      result: 'Event selected',
      widgets: [{
        name: 'TIMELINE_EVENT_SUMMARY',
        data: {
          event,
          parsedTrace: focus.parsedTrace,
        },
      }],
    };
  }
}

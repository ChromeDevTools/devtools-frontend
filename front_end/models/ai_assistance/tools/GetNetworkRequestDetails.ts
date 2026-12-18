// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as Host from '../../../core/host/host.js';
import * as i18n from '../../../core/i18n/i18n.js';
import * as Logs from '../../logs/logs.js';
import * as NetworkTimeCalculator from '../../network_time_calculator/network_time_calculator.js';
import {NetworkRequestFormatter} from '../data_formatters/NetworkRequestFormatter.js';

import {
  type BaseToolCapability,
  type DataHandlerResult,
  type DataTool,
  isOriginAllowedByLock,
  type OriginLockCapability,
  PermissionPrompt,
  resolveOriginFromLock,
  type StepAction,
  type ToolArgs,
  ToolName,
} from './Tool.js';
const UIStringsNotTranslate = {
  gettingNetworkRequestDetails: 'Getting network request details',
} as const;

const lockedString = i18n.i18n.lockedString;

/**
 * Matches single-index `eventKey` strings from `Trace.EventsSerializer#keyForEvent()`
 * in `(eventKey: ...)` trace tool output. Examples include `"s-760"` for
 * `EventKeyType.SYNTHETIC_EVENT` network requests and `"r-1234"` for `EventKeyType.RAW_EVENT`.
 */
const TRACE_EVENT_KEY_REGEX = /^[a-z]+-\d+$/;

export interface GetNetworkRequestDetailsArgs extends ToolArgs {
  id: string;
}

/**
 * A tool that retrieves detailed information about a specific network request.
 * The details include the request method, request/response headers, status code, timings, the response body, and the request initiator chain.
 */
export class GetNetworkRequestDetailsTool implements
    DataTool<GetNetworkRequestDetailsArgs, unknown, BaseToolCapability&OriginLockCapability> {
  readonly name: ToolName = ToolName.GET_NETWORK_REQUEST_DETAILS;
  readonly permissionPrompt: PermissionPrompt = PermissionPrompt.NEVER;
  readonly description: string =
      'Retrieves the request method, full headers, timing, status, body, and initiator chain details of a specific network request by ID.';

  readonly #networkLog?: Logs.NetworkLog.NetworkLog;

  constructor(networkLog?: Logs.NetworkLog.NetworkLog) {
    this.#networkLog = networkLog;
  }

  readonly parameters: Host.AidaClient.FunctionObjectParam<keyof GetNetworkRequestDetailsArgs> = {
    type: Host.AidaClient.ParametersTypes.OBJECT,
    description: 'Arguments for retrieving detailed information about a specific network request.',
    nullable: false,
    properties: {
      id: {
        type: Host.AidaClient.ParametersTypes.STRING,
        description: 'The unique requestId obtained from listNetworkRequests.',
        nullable: false,
      },
    },
    required: ['id'],
  };

  displayInfoFromArgs(args: GetNetworkRequestDetailsArgs): {
    title: string,
    action: StepAction,
  } {
    return {
      title: lockedString(UIStringsNotTranslate.gettingNetworkRequestDetails),
      action: {kind: 'call', code: `getNetworkRequestDetails(${args.id})`},
    };
  }

  /**
   * Handles the request to retrieve details for a network request by its ID.
   * Filters by the conversation's established origin to prevent cross-origin data exposure.
   */
  async handler(
      args: GetNetworkRequestDetailsArgs,
      context: BaseToolCapability&OriginLockCapability,
      ): Promise<DataHandlerResult<unknown>> {
    const originLock = context.getOriginLock();
    const originResult = resolveOriginFromLock(originLock);
    if ('error' in originResult) {
      return originResult;
    }
    const establishedOrigin = originResult.origin;

    // eslint-disable-next-line @devtools/no-instance-of-migrated-singletons
    const networkLog = this.#networkLog ?? Logs.NetworkLog.NetworkLog.instance();
    const request = networkLog.requests().find(req => {
      if (req.requestId() !== args.id) {
        return false;
      }

      // If the conversation is locked to an origin, only allow accessing requests from that origin.
      return isOriginAllowedByLock(originLock, req.initiatorSecurityOrigin());
    });

    if (!request) {
      // Trace tools such as getInsightDetails label network events with eventKey strings
      // rather than NetworkLog request IDs. Return a redirect hint instead of querying
      // PerformanceTraceContext, which lacks response bodies and NetworkLog origin-lock checks.
      if (TRACE_EVENT_KEY_REGEX.test(args.id)) {
        return {
          error: `No request found. "${
              args.id}" is a performance trace eventKey, not a network request ID. Use getTraceEventByKey to inspect trace events, or call listNetworkRequests to find network request IDs.`,
        };
      }
      return {
        error: 'No request found',
      };
    }

    const calculator = new NetworkTimeCalculator.NetworkTransferTimeCalculator();
    const formatter = new NetworkRequestFormatter(request, calculator, {
      accessingSecurityOrigin: establishedOrigin,
      networkLog,
    });
    const formattedDetails = await formatter.formatNetworkRequest();

    return {
      result: formattedDetails,
      widgets: [{
        name: 'NETWORK_REQUEST_GENERAL_HEADERS',
        data: {
          request,
        },
      }],
    };
  }
}

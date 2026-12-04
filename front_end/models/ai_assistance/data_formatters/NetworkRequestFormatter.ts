// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as SDK from '../../../core/sdk/sdk.js';
import * as TextUtils from '../../../core/text_utils/text_utils.js';
import * as Protocol from '../../../generated/protocol.js';
import * as Logs from '../../logs/logs.js';
import * as NetworkTimeCalculator from '../../network_time_calculator/network_time_calculator.js';

import {seconds} from './UnitFormatters.js';

const MAX_HEADERS_SIZE = 1000;
const MAX_BODY_SIZE = 10000;
// Matches ASCII control characters 0-31 and 127 so raw request methods cannot inject line breaks.
const ASCII_CONTROL_CHARS_REGEX = /[\x00-\x1f\x7f]+/g;

/**
 * Sanitizes headers by replacing unapproved header values with '<redacted>'.
 *
 * @param headers List of header name/value pairs to sanitize.
 * @returns Sanitized list of headers with unapproved values redacted.
 */
export function sanitizeHeaders(headers: Array<{name: string, value: string}>): Array<{name: string, value: string}> {
  return headers.map(header => {
    if (NetworkRequestFormatter.allowHeader(header.name)) {
      return header;
    }
    return {name: header.name, value: '<redacted>'};
  });
}

/**
 * Options for configuring {@link NetworkRequestFormatter}.
 */
export interface NetworkRequestFormatterOptions {
  /**
   * The security origin used to evaluate Same-Origin Policy (SOP) and Cross-Origin
   * Resource Sharing (CORS) access.
   *
   * This is required because evaluating access solely against `request.initiatorSecurityOrigin()`
   * is unsafe in cross-origin embedded contexts.
   *
   * Example:
   * When debugging a page at `https://example.com` (the active conversation origin), an embedded
   * `<iframe>` at `https://third-party.com` may fetch `https://third-party.com/api/user.json`.
   * Relative to the iframe, that request is same-origin (`request.initiatorSecurityOrigin() === https://third-party.com`).
   * However, from the perspective of the top-level conversation (`https://example.com`), that request
   * is cross-origin. Its response body and unexposed headers must be redacted to prevent leaking
   * unauthorized data into the prompt.
   */
  accessingSecurityOrigin: SDK.SecurityOrigin.SecurityOrigin;
  /** Optional network log instance for resolving initiator graphs. */
  networkLog?: Logs.NetworkLog.NetworkLog;
}

export class NetworkRequestFormatter {
  #calculator: NetworkTimeCalculator.NetworkTransferTimeCalculator;
  #request: SDK.NetworkRequest.NetworkRequest;
  readonly #networkLog?: Logs.NetworkLog.NetworkLog;
  readonly #accessingSecurityOrigin: SDK.SecurityOrigin.SecurityOrigin;

  /**
   * @param request The network request to format.
   * @param calculator Calculator for request timing metrics.
   * @param options Configuration options specifying the accessing security origin.
   */
  constructor(
      request: SDK.NetworkRequest.NetworkRequest,
      calculator: NetworkTimeCalculator.NetworkTransferTimeCalculator,
      options: NetworkRequestFormatterOptions,
  ) {
    this.#request = request;
    this.#calculator = calculator;
    this.#networkLog = options.networkLog;
    this.#accessingSecurityOrigin = options.accessingSecurityOrigin;
  }

  /**
   * Evaluates the response access mode for this network request relative to the accessing security origin.
   *
   * @returns The evaluated `ResponseAccessMode`.
   */
  responseAccessMode(): SDK.NetworkRequestAccess.ResponseAccessMode {
    return SDK.NetworkRequestAccess.evaluateResponseAccessMode(this.#request, this.#accessingSecurityOrigin);
  }

  static allowHeader(headerName: string): boolean {
    return allowedHeaders.has(headerName.toLowerCase().trim());
  }
  static formatHeaders(title: string, headers: Array<{name: string, value: string}>, addListPrefixToEachLine?: boolean):
      string {
    return formatLines(
        title, sanitizeHeaders(headers).map(header => {
          const prefix = addListPrefixToEachLine ? '- ' : '';
          return prefix + header.name + ': ' + header.value + '\n';
        }),
        MAX_HEADERS_SIZE);
  }

  static async formatBody(title: string, request: SDK.NetworkRequest.NetworkRequest, maxBodySize: number):
      Promise<string> {
    const data = await request.requestContentDataIfAvailable();

    if (TextUtils.ContentData.ContentData.isError(data)) {
      return request.finished ? '' : `${title}\n<not available: the request has not finished loading>`;
    }

    if (data.isEmpty) {
      return `${title}\n<empty response>`;
    }

    if (data.isTextContent) {
      const dataAsText = data.text;

      if (dataAsText.length > maxBodySize) {
        return `${title}\n${dataAsText.substring(0, maxBodySize) + '... <truncated>'}`;
      }

      return `${title}\n${dataAsText}`;
    }

    return `${title}\n<binary data>`;
  }

  /**
   * Returns the URL of `initiator` if it is same-origin with `request`, or a redaction
   * placeholder otherwise.
   *
   * Both sides use `requestURLSecurityOrigin()`, so imported HAR requests are compared
   * using their `imported-har://` origins.
   */
  static formatInitiatorUrl(
      initiator: SDK.NetworkRequest.NetworkRequest,
      request: SDK.NetworkRequest.NetworkRequest,
      ): string {
    if (initiator.requestURLSecurityOrigin().isSameOriginWith(request.requestURLSecurityOrigin())) {
      return initiator.url();
    }
    return '<redacted cross-origin initiator URL>';
  }

  static formatStatus(status: {
    statusCode: number,
    statusText: string,
    failed: boolean,
    canceled: boolean,
    preserved: boolean,
    finished: boolean,
  }): string {
    let responseStatus = '';
    if (status.statusCode) {
      const statusText = status.statusText ? ` ${status.statusText}` : '';
      responseStatus = `Response status: ${status.statusCode}${statusText}\n`;
    }
    const flags = [];
    flags.push(status.finished ? 'finished' : 'pending');
    if (status.failed) {
      flags.push('failed');
    }
    if (status.canceled) {
      flags.push('canceled');
    }
    if (status.preserved) {
      flags.push('preserved');
    }
    const requestStatus = flags.length > 0 ? `Network request status: ${flags.join(', ')}\n` : '';
    return `${responseStatus}${requestStatus}`;
  }

  static formatFailureReasons(reasons: {
    blockedReason?: Protocol.Network.BlockedReason,
    corsErrorStatus?: Protocol.Network.CorsErrorStatus,
    localizedFailDescription?: string|null,
  }): string {
    const lines = [];
    if (reasons.blockedReason) {
      if (reasons.blockedReason === Protocol.Network.BlockedReason.Inspector) {
        lines.push('Blocked reason: a custom network condition in DevTools is blocking this request');
      } else {
        lines.push(`Blocked reason: ${reasons.blockedReason}`);
      }
    }
    if (reasons.corsErrorStatus) {
      lines.push(`CORS error: ${reasons.corsErrorStatus.corsError} ${reasons.corsErrorStatus.failedParameter}`);
    }
    if (reasons.localizedFailDescription) {
      lines.push(`Fail description: ${reasons.localizedFailDescription}`);
    }
    return lines.length > 0 ? `${lines.join('\n')}\n` : '';
  }

  formatRequestHeaders(): string {
    return NetworkRequestFormatter.formatHeaders('Request headers:', this.#request.requestHeaders());
  }

  /**
   * Formats response headers for the AI prompt.
   *
   * Headers are filtered based on the request's evaluated ResponseAccessMode:
   * - Opaque cross-origin requests only include CORS-safelisted response headers.
   * - CORS-authorized requests include CORS-safelisted and Access-Control-Expose-Headers.
   * - Same-origin requests include all response headers.
   * Values of headers not present on the global allowedHeaders list are then redacted.
   */
  formatResponseHeaders(): string {
    const accessMode = this.responseAccessMode();
    const headers = SDK.NetworkRequestAccess.getFilterableResponseHeaders(this.#request, accessMode);
    return NetworkRequestFormatter.formatHeaders('Response headers:', headers);
  }

  /**
   * Formats the response body for the AI prompt.
   *
   * For opaque cross-origin requests, the response body is redacted because the accessing
   * security origin is forbidden by the Same-Origin Policy from reading it.
   */
  async formatResponseBody(): Promise<string> {
    if (this.responseAccessMode() === SDK.NetworkRequestAccess.ResponseAccessMode.OPAQUE_CROSS_ORIGIN) {
      return SDK.NetworkRequestAccess.REDACTED_RESPONSE_BODY;
    }
    return await NetworkRequestFormatter.formatBody('Response body:', this.#request, MAX_BODY_SIZE);
  }

  /**
   * Note: nothing here should include information from origins other than
   * the request's origin.
   */
  async formatNetworkRequest(): Promise<string> {
    let responseBody = await this.formatResponseBody();

    if (responseBody) {
      // if we have a response then we add 2 new line to follow same structure of the context
      responseBody = `\n\n${responseBody}`;
    }

    const requestMethod = this.#request.requestMethod.replace(ASCII_CONTROL_CHARS_REGEX, '').trim();
    const requestMethodLine = requestMethod ? `Request method: ${requestMethod}\n` : '';

    return `Request: ${this.#request.url()}
${requestMethodLine}${this.formatRequestHeaders()}

${this.formatResponseHeaders()}${responseBody}

${this.formatStatus()}${this.formatFailureReasons()}
Request timing:\n${this.formatNetworkRequestTiming()}

Request initiator chain:\n${this.formatRequestInitiatorChain()}`;
  }

  formatStatus(): string {
    return NetworkRequestFormatter.formatStatus({
      statusCode: this.#request.statusCode,
      statusText: this.#request.statusText,
      failed: this.#request.failed,
      canceled: this.#request.canceled,
      preserved: this.#request.preserved,
      finished: this.#request.finished,
    });
  }

  formatFailureReasons(): string {
    return NetworkRequestFormatter.formatFailureReasons({
      blockedReason: this.#request.blockedReason(),
      corsErrorStatus: this.#request.corsErrorStatus(),
      localizedFailDescription: this.#request.localizedFailDescription,
    });
  }

  /**
   * Note: nothing here should include information from origins other than
   * the request's origin.
   */
  formatRequestInitiatorChain(): string {
    // eslint-disable-next-line @devtools/no-instance-of-migrated-singletons
    const networkLog = this.#networkLog ?? Logs.NetworkLog.NetworkLog.instance();
    return formatRequestInitiatorChain(this.#request, networkLog);
  }

  /**
   * Formats waterfall timing phases into `Label: value` lines, omitting phases that did not occur.
   *
   * In `ResourceTiming`, `connectStart` to `connectEnd` spans the `sslStart` to `sslEnd` handshake.
   * The `SSL` label notes this overlap because plain-text output lacks waterfall bars to show nested ranges.
   */
  formatNetworkRequestTiming(): string {
    const {RequestTimeRangeNames} = NetworkTimeCalculator;
    const results = NetworkTimeCalculator.calculateRequestTimeRanges(this.#request, this.#calculator.minimumBoundary());

    const getDuration = (name: NetworkTimeCalculator.RequestTimeRangeNames): string|undefined => {
      const result = results.find(r => r.name === name);
      if (!result) {
        return;
      }
      return seconds(result.end - result.start);
    };

    const labels = [
      {
        label: 'Queued at (timestamp)',
        value: seconds(this.#request.issueTime() - this.#calculator.zeroTime()),
      },
      {
        label: 'Started at (timestamp)',
        value: seconds(this.#request.startTime - this.#calculator.zeroTime()),
      },
      {
        label: 'Queueing (duration)',
        value: getDuration(RequestTimeRangeNames.QUEUEING),
      },
      {
        label: 'Connection start (stalled) (duration)',
        value: getDuration(RequestTimeRangeNames.BLOCKING),
      },
      {
        label: 'Proxy negotiation (duration)',
        value: getDuration(RequestTimeRangeNames.PROXY),
      },
      {
        label: 'DNS lookup (duration)',
        value: getDuration(RequestTimeRangeNames.DNS),
      },
      {
        label: 'Initial connection (duration)',
        value: getDuration(RequestTimeRangeNames.CONNECTING),
      },
      {
        label: 'SSL (included in Initial connection) (duration)',
        value: getDuration(RequestTimeRangeNames.SSL),
      },
      {
        label: 'Request sent (duration)',
        value: getDuration(RequestTimeRangeNames.SENDING),
      },
      {
        label: 'Waiting for server response (duration)',
        value: getDuration(RequestTimeRangeNames.WAITING),
      },
      {
        label: 'Content download (duration)',
        value: getDuration(RequestTimeRangeNames.RECEIVING),
      },
      {
        label: 'Duration (duration)',
        value: getDuration(RequestTimeRangeNames.TOTAL),
      },
    ];

    return labels.filter(label => !!label.value).map(label => `${label.label}: ${label.value}`).join('\n');
  }
}

/**
 * Formats the initiator chain for a given network request into a formatted string.
 *
 * @param request The network request to format the initiator chain for.
 * @param networkLog Network log instance used to build the initiator graph.
 * @returns Formatted initiator chain.
 */
export function formatRequestInitiatorChain(
    request: SDK.NetworkRequest.NetworkRequest,
    networkLog: Logs.NetworkLog.NetworkLog,
    ): string {
  let initiatorChain = '';
  let lineStart = '- URL: ';
  const graph = networkLog.initiatorGraphForRequest(request);

  for (const initiator of Array.from(graph.initiators).reverse()) {
    initiatorChain = initiatorChain + lineStart + NetworkRequestFormatter.formatInitiatorUrl(initiator, request) + '\n';
    lineStart = '\t' + lineStart;
    if (initiator === request) {
      initiatorChain = formatRequestInitiated(graph.initiated, request, request, initiatorChain, lineStart);
    }
  }

  return initiatorChain.trim();
}

function formatRequestInitiated(
    initiated: Map<SDK.NetworkRequest.NetworkRequest, SDK.NetworkRequest.NetworkRequest>,
    rootRequest: SDK.NetworkRequest.NetworkRequest,
    parentRequest: SDK.NetworkRequest.NetworkRequest,
    initiatorChain: string,
    lineStart: string,
    ): string {
  const visited = new Set<SDK.NetworkRequest.NetworkRequest>();

  // rootRequest should be already in the tree when building initiator part
  visited.add(rootRequest);
  for (const [keyRequest, initiatedRequest] of initiated.entries()) {
    if (initiatedRequest === parentRequest) {
      if (!visited.has(keyRequest)) {
        visited.add(keyRequest);
        initiatorChain =
            initiatorChain + lineStart + NetworkRequestFormatter.formatInitiatorUrl(keyRequest, rootRequest) + '\n';
        initiatorChain = formatRequestInitiated(initiated, rootRequest, keyRequest, initiatorChain, '\t' + lineStart);
      }
    }
  }

  return initiatorChain;
}

// Header names that could be included in the prompt, lowercase.
const allowedHeaders = new Set([
  ':authority',
  ':method',
  ':path',
  ':scheme',
  'a-im',
  'accept-ch',
  'accept-charset',
  'accept-datetime',
  'accept-encoding',
  'accept-language',
  'accept-patch',
  'accept-ranges',
  'accept',
  'access-control-allow-credentials',
  'access-control-allow-headers',
  'access-control-allow-methods',
  'access-control-allow-origin',
  'access-control-expose-headers',
  'access-control-max-age',
  'access-control-request-headers',
  'access-control-request-method',
  'age',
  'allow',
  'alt-svc',
  'cache-control',
  'connection',
  'content-disposition',
  'content-encoding',
  'content-language',
  'content-location',
  'content-range',
  'content-security-policy',
  'content-type',
  'correlation-id',
  'date',
  'delta-base',
  'dnt',
  'expect-ct',
  'expect',
  'expires',
  'forwarded',
  'front-end-https',
  'host',
  'http2-settings',
  'if-modified-since',
  'if-range',
  'if-unmodified-source',
  'im',
  'last-modified',
  'link',
  'location',
  'max-forwards',
  'nel',
  'origin',
  'permissions-policy',
  'pragma',
  'preference-applied',
  'proxy-connection',
  'public-key-pins',
  'range',
  'referer',
  'refresh',
  'report-to',
  'retry-after',
  'save-data',
  'sec-gpc',
  'server',
  'status',
  'strict-transport-security',
  'te',
  'timing-allow-origin',
  'tk',
  'trailer',
  'transfer-encoding',
  'upgrade-insecure-requests',
  'upgrade',
  'user-agent',
  'vary',
  'via',
  'warning',
  'www-authenticate',
  'x-att-deviceid',
  'x-content-duration',
  'x-content-security-policy',
  'x-content-type-options',
  'x-correlation-id',
  'x-forwarded-for',
  'x-forwarded-host',
  'x-forwarded-proto',
  'x-frame-options',
  'x-http-method-override',
  'x-powered-by',
  'x-redirected-by',
  'x-request-id',
  'x-requested-with',
  'x-ua-compatible',
  'x-wap-profile',
  'x-webkit-csp',
  'x-xss-protection',
]);

function formatLines(title: string, lines: string[], maxLength: number): string {
  let result = '';
  for (const line of lines) {
    if (result.length + line.length > maxLength) {
      break;
    }
    result += line;
  }
  result = result.trim();
  return result && title ? title + '\n' + result : result;
}

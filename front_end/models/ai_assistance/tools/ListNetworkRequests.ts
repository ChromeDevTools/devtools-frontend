// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as Common from '../../../core/common/common.js';
import * as Host from '../../../core/host/host.js';
import * as i18n from '../../../core/i18n/i18n.js';
import * as Platform from '../../../core/platform/platform.js';
import * as SDK from '../../../core/sdk/sdk.js';
import * as Logs from '../../logs/logs.js';
import {formatBytesToKb, seconds} from '../data_formatters/UnitFormatters.js';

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
  listingNetworkRequests: 'Listing network requests',
} as const;

const lockedString = i18n.i18n.lockedString;

// Exclude synthetic source-map types (`sm-script`, `sm-stylesheet`) used by
// the Sources panel; recorded network requests never carry these types.
const VALID_RESOURCE_TYPES: ReadonlySet<string> = new Set(
    Object.values(Common.ResourceType.resourceTypes).filter(type => !type.isFromSourceMap()).map(type => type.name()),
);

// Matches ASCII control characters 0-31 (NUL through Unit Separator) and 127 (DEL)
// so untrusted arguments cannot inject newlines or invisible characters into errors or UI labels.
// Uses `/g` for replacement; check matches with `String#search` to avoid `lastIndex` state.
const ASCII_CONTROL_CHARS_REGEX = /[\x00-\x1f\x7f]+/g;

const PAGE_SIZE = 100;

export interface ListNetworkRequestsArgs extends ToolArgs {
  resourceTypes?: string[];
  pageIdx?: number|null;
}

/**
 * Validates and normalizes untrusted runtime `resourceTypes` arguments from model
 * tool calls into a lowercase lookup set.
 * Returns `null` when omitted or empty so callers return all recorded requests.
 */
function parseResourceTypes(rawTypes: unknown): {types: ReadonlySet<string>|null}|{
  error: string,
}
{
  if (rawTypes === undefined || rawTypes === null) {
    return {types: null};
  }
  if (!Array.isArray(rawTypes)) {
    return {
      error: `Invalid resourceTypes: expected an array of strings. Valid values: ${
          Array.from(VALID_RESOURCE_TYPES).join(', ')}.`,
    };
  }
  if (rawTypes.length === 0) {
    return {types: null};
  }

  const types = new Set<string>();
  const invalid = new Set<string>();
  for (const raw of rawTypes) {
    if (typeof raw !== 'string') {
      invalid.add(JSON.stringify(raw) ?? String(raw));
      continue;
    }
    const normalized = raw.trim().toLowerCase();
    if (VALID_RESOURCE_TYPES.has(normalized)) {
      types.add(normalized);
    } else {
      const displayToken =
          normalized === '' || raw.search(ASCII_CONTROL_CHARS_REGEX) !== -1 ? JSON.stringify(raw) : raw;
      invalid.add(displayToken);
    }
  }
  if (invalid.size > 0) {
    return {
      error: `Invalid resourceTypes: ${Array.from(invalid).join(', ')}. Valid values: ${
          Array.from(VALID_RESOURCE_TYPES).join(', ')}.`,
    };
  }
  return {types};
}

/**
 * Imported HAR sessions lock to a synthetic imported-har:// origin, so the real
 * web origin must be extracted from the first request's documentURL.
 */
function resolveBaseOrigin(establishedOrigin: SDK.SecurityOrigin.SecurityOrigin,
                           requestsToShow: SDK.NetworkRequest.NetworkRequest[]): string {
  if (establishedOrigin.isFile()) {
    return '';
  }
  for (const prefix of SDK.SecurityOrigin.IMPORTED_ORIGIN_PREFIXES) {
    if (establishedOrigin.siteId().startsWith(prefix)) {
      return Common.ParsedURL.ParsedURL.extractOrigin(requestsToShow[0].documentURL).toLowerCase();
    }
  }
  return establishedOrigin.siteId();
}

/**
 * Formats and shortens a request URL for a single row in the compact network table:
 * 1. Strips newlines (`\r`, `\n`) so the URL stays on a single table line.
 * 2. Truncates `data:` URLs over 80 chars, keeping the `<mediatype>,` header if under 60 chars.
 * 3. Strips `baseOrigin` from same-origin URLs (when followed by `/`, `?`, `#`, or end-of-string).
 * 4. Caps paths over 300 chars (dropping the query/hash) and `?query`/`#hash` suffixes over 100 chars.
 */
function formatRequestUrl(rawUrl: string, baseOrigin: string): string {
  // Semicolons remain unescaped because the trailing status;duration;size fields have fixed shapes.
  let cleanUrl = rawUrl.replace(/[\r\n]+/g, '');
  if (/^data:/i.test(cleanUrl)) {
    if (cleanUrl.length <= 80) {
      return cleanUrl;
    }
    const commaIndex = cleanUrl.indexOf(',');
    let truncated: string;
    if (commaIndex !== -1 && commaIndex < 60) {
      truncated = cleanUrl.slice(0, commaIndex + 1);
    } else {
      truncated = Platform.StringUtilities.truncateToCodeUnitLength(cleanUrl, 60);
    }
    return truncated + '...<truncated>';
  }

  if (baseOrigin !== '' && cleanUrl.slice(0, baseOrigin.length).toLowerCase() === baseOrigin) {
    const nextChar = cleanUrl[baseOrigin.length];
    // Verifying a path/query/hash boundary prevents stripping the base origin
    // from cross-origin hosts like https://example.com.evil.com/x or https://example.com:8443/x.
    if (nextChar === undefined) {
      cleanUrl = '/';
    } else if (nextChar === '/') {
      cleanUrl = cleanUrl.slice(baseOrigin.length);
    } else if (nextChar === '?' || nextChar === '#') {
      cleanUrl = '/' + cleanUrl.slice(baseOrigin.length);
    }
  }

  const queryOrFragmentIndex = cleanUrl.search(/[?#]/);
  const pathPart = queryOrFragmentIndex === -1 ? cleanUrl : cleanUrl.slice(0, queryOrFragmentIndex);
  const suffixPart = queryOrFragmentIndex === -1 ? '' : cleanUrl.slice(queryOrFragmentIndex);
  if (pathPart.length > 300) {
    return Platform.StringUtilities.truncateToCodeUnitLength(pathPart, 300) + '...<truncated>';
  }
  if (suffixPart.length > 100) {
    return pathPart + Platform.StringUtilities.truncateToCodeUnitLength(suffixPart, 100) + '...<truncated>';
  }
  return cleanUrl;
}

export type RequestDurationState = {
  type: 'value',
  seconds: number,
}|{type: 'pending'}|{type: 'unavailable'};

/**
 * Classifies a request's duration state, distinguishing in-flight requests (`pending`)
 * from completed or unloaded requests that lack timing data (`unavailable`).
 */
export function requestDurationState(request: SDK.NetworkRequest.NetworkRequest): RequestDurationState {
  // Check >= 0 first so 0s data: URLs and synthetic requests with valid timing classify as `value`.
  if (request.duration >= 0) {
    return {type: 'value', seconds: request.duration};
  }
  // `duration` is -1 when `startTime` or `endTime` is unset. Finished requests without
  // timing data and unfinished requests preserved from an unloaded page will never complete.
  return request.finished || request.preserved ? {type: 'unavailable'} : {type: 'pending'};
}

/**
 * Formats a request's duration for the compact model table.
 */
function formatRequestDuration(request: SDK.NetworkRequest.NetworkRequest): string {
  const state = requestDurationState(request);
  switch (state.type) {
    case 'value':
      return seconds(state.seconds);
    case 'unavailable':
      return '-';
    case 'pending':
      return 'pending';
    default:
      Platform.assertNever(state, 'Unknown RequestDurationState type');
  }
}

/**
 * Sanitizes an HTTP request method for a single cell in the semicolon-delimited network table.
 *
 * Strips ASCII control characters and semicolons so malformed methods cannot break row boundaries
 * or shift subsequent columns. Returns `'-'` when the sanitized method is empty (for example, on
 * requests without an HTTP method).
 */
function formatRequestMethod(rawMethod: string): string {
  const cleanMethod = rawMethod.replace(ASCII_CONTROL_CHARS_REGEX, '').replaceAll(';', '').trim();
  return cleanMethod || '-';
}

/**
 * Normalizes untrusted runtime `resourceTypes` arguments into unique, non-empty lowercase strings for display.
 */
function normalizeDisplayResourceTypes(rawResourceTypes: unknown): string[] {
  if (!Array.isArray(rawResourceTypes)) {
    return [];
  }
  const rawTypes: unknown[] = rawResourceTypes;
  const typesSet = new Set<string>();
  for (const rawType of rawTypes) {
    if (typeof rawType !== 'string') {
      continue;
    }
    const normalized = rawType.replace(ASCII_CONTROL_CHARS_REGEX, '').trim().toLowerCase();
    if (normalized !== '') {
      typesSet.add(normalized);
    }
  }
  return Array.from(typesSet);
}

function parseDisplayPageIdx(rawPageIdx: unknown): number|null {
  return typeof rawPageIdx === 'number' && Number.isInteger(rawPageIdx) && rawPageIdx >= 0 ? rawPageIdx : null;
}

function formatDisplayTitle(types: string[], pageIdx: number|null): string {
  const details = pageIdx !== null ? [...types, `page ${pageIdx + 1}`] : types;
  return details.length > 0 ? lockedString(`${UIStringsNotTranslate.listingNetworkRequests} (${details.join(', ')})`) :
                              lockedString(UIStringsNotTranslate.listingNetworkRequests);
}

function formatDisplayAction(types: string[], pageIdx: number|null): string {
  const entries: string[] = [];
  if (types.length > 0) {
    entries.push(`resourceTypes: ${JSON.stringify(types)}`);
  }
  if (pageIdx !== null) {
    entries.push(`pageIdx: ${pageIdx}`);
  }
  return entries.length > 0 ? `listNetworkRequests({${entries.join(', ')}})` : 'listNetworkRequests()';
}

/**
 * Formats recorded resource type counts ordered by descending count, then code-unit name.
 */
function formatUnmatchedTypeCounts(counts: ReadonlyMap<string, number>): string {
  return Array.from(counts.entries())
      .sort(([nameA, countA], [nameB, countB]) => countB - countA || Platform.StringUtilities.compare(nameA, nameB))
      .map(([name, count]) => `${name} (${count})`)
      .join(', ');
}

/**
 * A tool that lists network requests recorded by DevTools.
 * Returns a paginated, compact semicolon-delimited table (including resource type and HTTP method)
 * of requests initiated by the conversation's established origin, optionally filtered by
 * `resourceTypes` and paginated by 0-based `pageIdx`.
 */
export class ListNetworkRequestsTool implements
    DataTool<ListNetworkRequestsArgs, string, BaseToolCapability&OriginLockCapability> {
  readonly name: ToolName = ToolName.LIST_NETWORK_REQUESTS;
  readonly permissionPrompt: PermissionPrompt = PermissionPrompt.NEVER;
  readonly description: string =
      'Returns a compact semicolon-delimited table (id;type;method;url;status;duration;size — request ID, resource type, HTTP method, URL, HTTP status code, duration, and transfer size) of requests initiated by the conversation\'s established origin. Optionally filters the returned requests by resourceTypes.';

  readonly #networkLog?: Logs.NetworkLog.NetworkLog;

  constructor(networkLog?: Logs.NetworkLog.NetworkLog) {
    this.#networkLog = networkLog;
  }

  readonly parameters: Host.AidaClient.FunctionObjectParam<keyof ListNetworkRequestsArgs> = {
    type: Host.AidaClient.ParametersTypes.OBJECT,
    description: '',
    nullable: false,
    required: [],
    properties: {
      resourceTypes: {
        type: Host.AidaClient.ParametersTypes.ARRAY,
        description:
            `Optional list of resource types to include (for example, ["fetch", "xhr"]). Omit or pass an empty array to return all requests. Valid values: ${
                Array.from(VALID_RESOURCE_TYPES).join(', ')}.`,
        items: {
          type: Host.AidaClient.ParametersTypes.STRING,
          description: 'A network resource type name.',
        },
        nullable: true,
      },
      pageIdx: {
        type: Host.AidaClient.ParametersTypes.INTEGER,
        description: 'Page index to return (0-based). Omit to return the first page.',
        nullable: true,
      },
    },
  };

  displayInfoFromArgs(args?: ListNetworkRequestsArgs): {
    title: string,
    action: StepAction,
  } {
    const types = normalizeDisplayResourceTypes(args?.resourceTypes);
    const pageIdx = parseDisplayPageIdx(args?.pageIdx);
    return {
      title: formatDisplayTitle(types, pageIdx),
      action: {kind: 'call', code: formatDisplayAction(types, pageIdx)},
    };
  }

  /**
   * Handles the request to list network requests.
   * Returns a compact semicolon-delimited table (including resource type and HTTP method) for the
   * requested page of origin-matched requests (optionally filtered by `resourceTypes` and indexed
   * by 0-based `pageIdx`), along with a page-scoped `NETWORK_REQUESTS_LIST` widget.
   */
  async handler(
      params: ListNetworkRequestsArgs,
      context: BaseToolCapability&OriginLockCapability,
      ): Promise<DataHandlerResult<string>> {
    // A conversation is locked to an origin once the first query is made.
    // We only allow inspecting requests matching the conversation's established origin.
    const originLock = context.getOriginLock();
    const originResult = resolveOriginFromLock(originLock);
    if ('error' in originResult) {
      return originResult;
    }
    const establishedOrigin = originResult.origin;

    const parsedTypes = parseResourceTypes(params?.resourceTypes);
    if ('error' in parsedTypes) {
      return parsedTypes;
    }
    const typeFilter = parsedTypes.types;

    // eslint-disable-next-line @devtools/no-instance-of-migrated-singletons
    const networkLog = this.#networkLog ?? Logs.NetworkLog.NetworkLog.instance();
    let hasCrossOriginRequest = false;
    const requestsToShow: SDK.NetworkRequest.NetworkRequest[] = [];
    const unmatchedTypeCounts = new Map<string, number>();
    for (const request of networkLog.requests()) {
      // If the request's initiator origin does not match the locked origin, skip it.
      if (!isOriginAllowedByLock(originLock, request.initiatorSecurityOrigin())) {
        hasCrossOriginRequest = true;
        continue;
      }
      const typeName = request.resourceType().name();
      if (!typeFilter || typeFilter.has(typeName)) {
        requestsToShow.push(request);
      } else {
        unmatchedTypeCounts.set(typeName, (unmatchedTypeCounts.get(typeName) ?? 0) + 1);
      }
    }

    if (requestsToShow.length === 0) {
      if (typeFilter && unmatchedTypeCounts.size > 0) {
        return {
          result: `No network requests matched resourceTypes [${
              Array.from(typeFilter).join(', ')}]. Recorded types for this origin: ${
              formatUnmatchedTypeCounts(
                  unmatchedTypeCounts)}. Omit resourceTypes or filter by one of the recorded types to inspect them.`,
        };
      }
      if (hasCrossOriginRequest) {
        return {
          error: `No requests showing with origin ${establishedOrigin.siteId()}. This conversation is locked to ${
              establishedOrigin
                  .siteId()} (for example from a selected cross-origin file in Sources or an earlier page). Ask the user to start a new chat and remove the cross-origin file from context (or select a resource from the current page first).`,
        };
      }
      return {
        error:
            'No network requests have been recorded. DevTools only records requests made while DevTools is open and network recording is enabled (and the log has not been cleared). Ask the user to ensure network recording is enabled, reload the page or repeat the action that triggers the request, and try again.',
      };
    }

    const pageIdx = params?.pageIdx ?? 0;
    const totalPages = Math.ceil(requestsToShow.length / PAGE_SIZE);
    if (!Number.isInteger(pageIdx) || pageIdx < 0 || pageIdx >= totalPages) {
      return {error: `Invalid pageIdx. Must be an integer between 0 and ${totalPages - 1}.`};
    }
    const start = pageIdx * PAGE_SIZE;
    const pageRequests = requestsToShow.slice(start, start + PAGE_SIZE);

    const baseOrigin = resolveBaseOrigin(establishedOrigin, requestsToShow);
    const HEADER = 'id;type;method;url;status;duration;size';
    const lines = baseOrigin ? [`origin: ${baseOrigin} (omitted from same-origin /... URLs)`, HEADER] : [HEADER];
    for (const request of pageRequests) {
      const id = request.requestId().replace(/[\r\n]+/g, '');
      const type = request.resourceType().name();
      const method = formatRequestMethod(request.requestMethod);
      const url = formatRequestUrl(request.url(), baseOrigin);
      const duration = formatRequestDuration(request);
      lines.push(
          `${id};${type};${method};${url};${request.statusCode};${duration};${formatBytesToKb(request.transferSize)}`);
    }

    if (totalPages > 1) {
      const nextPageHint = typeFilter ?
          `pass pageIdx: ${pageIdx + 1} with the same resourceTypes to listNetworkRequests for the next page.` :
          `pass pageIdx: ${pageIdx + 1} to listNetworkRequests for the next page.`;
      const tail = pageIdx + 1 < totalPages ? nextPageHint : 'end of list.';
      lines.push(`(Showing requests ${start + 1}-${start + pageRequests.length} of ${requestsToShow.length}, page ${
          pageIdx + 1} of ${totalPages}; ${tail})`);
    }

    return {
      result: lines.join('\n'),
      widgets: [{
        name: 'NETWORK_REQUESTS_LIST',
        data: {
          requests: pageRequests,
          ...(totalPages > 1 ? {pagination: {startIndex: start, totalCount: requestsToShow.length}} : {}),
        },
      }],
    };
  }
}

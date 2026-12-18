// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as Host from '../../../core/host/host.js';
import * as i18n from '../../../core/i18n/i18n.js';
import * as Platform from '../../../core/platform/platform.js';
import type * as SDK from '../../../core/sdk/sdk.js';
import * as Workspace from '../../workspace/workspace.js';
import type {AiWidget} from '../agents/AiAgent.js';

import {
  type BaseToolCapability,
  type DataHandlerResult,
  type DataTool,
  isOriginAllowedByLock,
  type OriginLockCapability,
  type OriginLockState,
  PermissionPrompt,
  resolveOriginFromLock,
  type StepAction,
  type ToolArgs,
  ToolName,
} from './Tool.js';

export interface ListSourcesArgs extends ToolArgs {
  pageIdx?: number|null;
}

const UIStringsNotTranslate = {
  listingSources: 'Listing workspace sources',
} as const;

const lockedString = i18n.i18n.lockedString;

/**
 * A tool that lists readable text network source files in the workspace, excluding Fetch/XHR responses and binary
 * assets, with first-party sources listed before vendor dependency paths. Each file is returned with its displayName
 * and a unique session-based numeric ID. The output is a semicolon-delimited list with an `id;name` header, paginated
 * via `pageIdx` into fixed-size pages for large workspaces, plus an omitted-count footer on the first page when binary
 * files are skipped.
 */
export class ListSourcesTool implements DataTool<ListSourcesArgs, string, BaseToolCapability&OriginLockCapability> {
  readonly name: ToolName = ToolName.LIST_SOURCES;
  readonly permissionPrompt: PermissionPrompt = PermissionPrompt.NEVER;
  readonly description: string =
      'Lists deployed and authored source files in the workspace (including source-mapped files) matching the active origin with their display name and unique numeric ID. Large workspaces are returned in pages.';

  static lastSourceId = 0;
  static uiSourceCodeId: WeakMap<Workspace.UISourceCode.UISourceCode, number> =
      new WeakMap<Workspace.UISourceCode.UISourceCode, number>();
  static idToUiSourceCode: Map<number, Workspace.UISourceCode.UISourceCode> =
      new Map<number, Workspace.UISourceCode.UISourceCode>();

  static reset(): void {
    ListSourcesTool.lastSourceId = 0;
    ListSourcesTool.uiSourceCodeId = new WeakMap();
    ListSourcesTool.idToUiSourceCode = new Map();
  }

  /**
   * Registers a readable, non-opaque `UISourceCode` in the session ID map and returns its numeric ID (reusing an
   * existing ID if already registered). Intentionally omits origin-lock, ignore-list, Fetch/XHR, and `Network`-project
   * checks so explicitly selected files can receive IDs; `getSourceById()` enforces the origin lock on every read.
   * Rejects opaque origins and binary files upfront so callers do not emit unusable IDs or retain them in the map.
   */
  static registerSource(uiSourceCode: Workspace.UISourceCode.UISourceCode): number|null {
    if (uiSourceCode.securityOrigin().isOpaque() || !isReadableSource(uiSourceCode)) {
      return null;
    }
    const existing = ListSourcesTool.uiSourceCodeId.get(uiSourceCode);
    if (existing !== undefined) {
      return existing;
    }
    const id = ++ListSourcesTool.lastSourceId;
    ListSourcesTool.uiSourceCodeId.set(uiSourceCode, id);
    ListSourcesTool.idToUiSourceCode.set(id, uiSourceCode);
    return id;
  }

  /**
   * Collects readable text network `UISourceCode`s allowed by the origin lock, skipping ignore-listed, Fetch/XHR, and
   * binary files. Returns the deduplicated files alongside the count of distinct omitted binary URLs that have no
   * readable counterpart.
   */
  static getUISourceCodes(
      originLock: OriginLockState,
      // eslint-disable-next-line @devtools/no-instance-of-migrated-singletons
      workspace: Workspace.Workspace.WorkspaceImpl = Workspace.Workspace.WorkspaceImpl.instance(),
      ignoreListManager: Workspace.IgnoreListManager.IgnoreListManager =
          // eslint-disable-next-line @devtools/no-instance-of-migrated-singletons
      Workspace.IgnoreListManager.IgnoreListManager.instance(),
      ): {files: Workspace.UISourceCode.UISourceCode[], omittedBinaryCount: number} {
    if (originLock.status !== 'ESTABLISHED_ORIGIN' || originLock.origin.isOpaque()) {
      return {files: [], omittedBinaryCount: 0};
    }

    const uiSourceCodes = new Map<string, Workspace.UISourceCode.UISourceCode>();
    const omittedBinaryUrls = new Set<string>();

    for (const project of workspace.projectsForType(Workspace.Workspace.projectTypes.Network)) {
      const projectOrigin = project.securityOrigin?.();
      if (projectOrigin && !isOriginAllowedByLock(originLock, projectOrigin)) {
        continue;
      }

      for (const uiSourceCode of project.uiSourceCodes()) {
        if (uiSourceCode.isIgnoreListed(ignoreListManager)) {
          continue;
        }
        // Match the Sources panel by skipping Fetch/XHR responses; inspect those with network tools instead.
        if (uiSourceCode.isFetchXHR()) {
          continue;
        }
        // A source map on an allowed page can still point to cross-origin URLs,
        // so a file's origin may differ from its project's origin.
        if (!isOriginAllowedByLock(originLock, uiSourceCode.securityOrigin())) {
          continue;
        }

        const url = uiSourceCode.url();
        if (!isReadableSource(uiSourceCode)) {
          omittedBinaryUrls.add(url);
          continue;
        }

        if (!uiSourceCodes.get(url) || uiSourceCode.contentType().isFromSourceMap()) {
          uiSourceCodes.set(url, uiSourceCode);
          ListSourcesTool.registerSource(uiSourceCode);
        }
      }
    }

    // Projects can register the same URL in any order, so only count omitted URLs without a readable file.
    for (const url of uiSourceCodes.keys()) {
      omittedBinaryUrls.delete(url);
    }

    return {
      files: Array.from(uiSourceCodes.values()),
      omittedBinaryCount: omittedBinaryUrls.size,
    };
  }

  static getSourceById(
      id: number,
      originLock: OriginLockState,
      ): Workspace.UISourceCode.UISourceCode|undefined {
    if (!Number.isInteger(id) || id <= 0) {
      return undefined;
    }
    const file = ListSourcesTool.idToUiSourceCode.get(id);
    if (!file || !isOriginAllowedByLock(originLock, file.securityOrigin())) {
      return undefined;
    }
    return file;
  }

  readonly parameters: Host.AidaClient.FunctionObjectParam<keyof ListSourcesArgs> = {
    type: Host.AidaClient.ParametersTypes.OBJECT,
    description: '',
    nullable: false,
    required: [],
    properties: {
      pageIdx: {
        type: Host.AidaClient.ParametersTypes.INTEGER,
        description:
            'Page index to return (0-based). Omit to return the first page, or pass the next pageIdx from a truncated listing.',
        nullable: true,
      },
    },
  };

  displayInfoFromArgs(args?: ListSourcesArgs): {
    title: string,
    action: StepAction,
  } {
    if (typeof args?.pageIdx === 'number' && Number.isInteger(args.pageIdx) && args.pageIdx >= 0) {
      return {
        title: lockedString(`${UIStringsNotTranslate.listingSources} (page ${args.pageIdx + 1})`),
        action: {kind: 'call', code: `listSources({pageIdx: ${args.pageIdx}})`},
      };
    }
    return {
      title: lockedString(UIStringsNotTranslate.listingSources),
      action: {kind: 'call', code: 'listSources()'},
    };
  }

  async handler(
      params: ListSourcesArgs,
      context: BaseToolCapability&OriginLockCapability,
      ): Promise<DataHandlerResult<string>> {
    const originLock = context.getOriginLock();
    const originResult = resolveOriginFromLock(originLock);
    if ('error' in originResult) {
      return originResult;
    }

    const {files, omittedBinaryCount} = ListSourcesTool.getUISourceCodes(originLock);
    if (files.length === 0) {
      const lines = ['No source files found for the current origin.'];
      if (omittedBinaryCount > 0) {
        lines.push(formatOmittedBinaryFooter(omittedBinaryCount));
      }
      return {result: lines.join('\n')};
    }

    const pageIdx = params?.pageIdx ?? 0;
    const totalPages = Math.ceil(files.length / PAGE_SIZE);
    if (!Number.isInteger(pageIdx) || pageIdx < 0 || pageIdx >= totalPages) {
      return {error: `Invalid pageIdx. Must be an integer between 0 and ${totalPages - 1}.`};
    }

    const sortedFiles = sortSourcesForListing(files);
    const start = pageIdx * PAGE_SIZE;
    const pageFiles = sortedFiles.slice(start, start + PAGE_SIZE);
    const lines = [
      'id;name',
      ...pageFiles.map(file => {
        const id = ListSourcesTool.uiSourceCodeId.get(file) ?? 0;
        return `${id};${formatSourceName(file, originResult.origin)}`;
      }),
    ];

    if (totalPages > 1) {
      const tail =
          pageIdx + 1 < totalPages ? `pass pageIdx: ${pageIdx + 1} to listSources for the next page.` : 'end of list.';
      lines.push(`(Showing files ${start + 1}-${start + pageFiles.length} of ${sortedFiles.length}, page ${
          pageIdx + 1} of ${totalPages}; ${tail})`);
    }
    if (omittedBinaryCount > 0 && pageIdx === 0) {
      lines.push(formatOmittedBinaryFooter(omittedBinaryCount));
    }

    const widget: AiWidget = pageFiles.length === 1 ? {name: 'SOURCE_FILE', data: {uiSourceCode: pageFiles[0]}} :
                                                      {name: 'SOURCE_FILES_LIST', data: {uiSourceCodes: pageFiles}};
    return {result: lines.join('\n'), widgets: [widget]};
  }
}

const PAGE_SIZE = 100;

function formatOmittedBinaryFooter(omittedBinaryCount: number): string {
  return `(Omitted ${
      omittedBinaryCount} binary image/font/media/wasm files; load the network skill and call listNetworkRequests to inspect binary asset URLs.)`;
}

const VENDOR_PATH_PATTERN = /(?:^|\/)node_modules\/|^webpack:\/\/\/~\/|(?:^|\/)\.vite\/deps\//i;

/**
 * Stably partitions first-party source files ahead of known third-party sources and unambiguous
 * package/bundler dependency paths (ignoring query and fragment components), preserving relative
 * order within each group.
 */
function sortSourcesForListing(files: Workspace.UISourceCode.UISourceCode[]): Workspace.UISourceCode.UISourceCode[] {
  const firstParty: Workspace.UISourceCode.UISourceCode[] = [];
  const vendor: Workspace.UISourceCode.UISourceCode[] = [];
  for (const file of files) {
    const urlPath = file.url().split(/[?#]/, 1)[0];
    if (file.isKnownThirdParty() || VENDOR_PATH_PATTERN.test(urlPath)) {
      vendor.push(file);
    } else {
      firstParty.push(file);
    }
  }
  return [...firstParty, ...vendor];
}

const MAX_SOURCE_PATH_LENGTH = 300;
const MAX_SOURCE_QUERY_LENGTH = 100;

/**
 * Formats a source file name for display in the `listSources` and `searchInSources` outputs.
 *
 * `fullDisplayName()` already strips `https?://` for network files while keeping the host,
 * and decodes URI sequences (`%0D`, `%0A`) into raw `\r` and `\n`. Re-encode carriage returns
 * and newlines so filenames cannot break the line-delimited output. After stripping the locked
 * same-origin host prefix, paths over 300 characters are middle-truncated with `…` and `?query`
 * suffixes over 100 characters are tail-truncated with `…`.
 */
export function formatSourceName(
    file: Workspace.UISourceCode.UISourceCode,
    establishedOrigin: SDK.SecurityOrigin.SecurityOrigin,
    ): string {
  const fullName = file.fullDisplayName().replace(/\r/g, '%0D').replace(/\n/g, '%0A');
  const siteId = establishedOrigin.siteId();
  let displayName = fullName;
  if (/^https?:\/\//.test(siteId) && file.origin().toLowerCase() === siteId) {
    const hostPrefix = siteId.replace(/^https?:\/\//, '');
    if (fullName.slice(0, hostPrefix.length).toLowerCase() === hostPrefix && fullName[hostPrefix.length] === '/') {
      displayName = fullName.slice(hostPrefix.length);
    }
  }
  const queryIndex = displayName.indexOf('?');
  const pathPart = queryIndex === -1 ? displayName : displayName.slice(0, queryIndex);
  const queryPart = queryIndex === -1 ? '' : displayName.slice(queryIndex);
  return Platform.StringUtilities.trimMiddle(pathPart, MAX_SOURCE_PATH_LENGTH) +
      Platform.StringUtilities.trimEndWithMaxLength(queryPart, MAX_SOURCE_QUERY_LENGTH);
}

/**
 * Checks `mimeType` first to match `ContentData#isTextContent`, which `FileFormatter` uses to decode content.
 * `contentType().isTextType()` reports `.wasm` scripts and binary `Fetch`/`XHR` payloads as text, and
 * `image/svg+xml` as binary.
 */
function isReadableSource(uiSourceCode: Workspace.UISourceCode.UISourceCode): boolean {
  const mimeType = uiSourceCode.mimeType();
  return mimeType ? Platform.MimeType.isTextType(mimeType) : uiSourceCode.contentType().isTextType();
}

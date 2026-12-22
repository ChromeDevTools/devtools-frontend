// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as i18n from '../../core/i18n/i18n.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as Protocol from '../../generated/protocol.js';

import {Issue, IssueCategory, IssueKind} from './Issue.js';
import type {MarkdownIssueDescription} from './MarkdownIssueDescription.js';

const UIStrings = {
  /**
   * @description Link title in the Issues panel for documentation on WebMCP tool security checks.
   */
  webMCPToolSecurity: '`WebMCP` tool security',
} as const;
const str_ = i18n.i18n.registerUIStrings('models/issues_manager/WebMCPToolRejectionIssue.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);

const SECURE_TOOLS_LINK = 'https://developer.chrome.com/docs/ai/webmcp/secure-tools';

export class WebMCPToolRejectionIssue extends Issue<Protocol.Audits.WebMCPToolRejectionIssueDetails> {
  readonly #loaderId?: Protocol.Network.LoaderId;
  readonly #frameUrl?: string;

  constructor(issueDetails: Protocol.Audits.WebMCPToolRejectionIssueDetails,
              issuesModel: SDK.IssuesModel.IssuesModel|null, issueId?: Protocol.Audits.IssueId,
              frameManager?: SDK.FrameManager.FrameManager|null) {
    const code = `${Protocol.Audits.InspectorIssueCode.WebMCPToolRejectionIssue}::${issueDetails.reason}`;
    const sortedDetails: Protocol.Audits.WebMCPToolRejectionIssueDetails = {
      ...issueDetails,
      toolNames: [...issueDetails.toolNames].sort((a, b) => a.localeCompare(b)),
    };
    super({code, umaCode: code}, sortedDetails, issuesModel, issueId);
    const frame = frameManager?.getFrame(issueDetails.frameId) ??
        issuesModel?.target()?.model?.(SDK.ResourceTreeModel.ResourceTreeModel)?.frameForId(issueDetails.frameId) ??
        null;
    if (frame?.loaderId) {
      this.#loaderId = frame.loaderId;
      this.#frameUrl = frame.unreachableUrl() || frame.url || undefined;
    }
  }

  loaderId(): Protocol.Network.LoaderId|undefined {
    return this.#loaderId;
  }

  frameUrl(): string|undefined {
    return this.#frameUrl;
  }

  override primaryKey(): string {
    const {frameId, toolNames} = this.details();
    return `${this.code()}-${JSON.stringify({frameId, loaderId: this.#loaderId, toolNames})}`;
  }

  override getCategory(): IssueCategory {
    return IssueCategory.OTHER;
  }

  override getDescription(): MarkdownIssueDescription|null {
    const links = [{
      link: SECURE_TOOLS_LINK,
      linkTitle: i18nString(UIStrings.webMCPToolSecurity),
    }];
    switch (this.details().reason) {
      case Protocol.Audits.WebMCPToolRejectionReason.Security:
        return {file: 'webMCPToolRejectionSecurity.md', links};
      case Protocol.Audits.WebMCPToolRejectionReason.Throttling:
        return {file: 'webMCPToolRejectionThrottling.md', links};
      case Protocol.Audits.WebMCPToolRejectionReason.Quality:
        return {file: 'webMCPToolRejectionQuality.md', links};
      case Protocol.Audits.WebMCPToolRejectionReason.ScanPending:
        return {file: 'webMCPToolRejectionScanPending.md', links};
      case Protocol.Audits.WebMCPToolRejectionReason.Unspecified:
        return {file: 'webMCPToolRejectionUnspecified.md', links};
      default:
        console.warn('Unknown WebMCPToolRejectionReason:', this.details().reason);
        return null;
    }
  }

  override getKind(): IssueKind {
    switch (this.details().reason) {
      case Protocol.Audits.WebMCPToolRejectionReason.ScanPending:
        return IssueKind.IMPROVEMENT;
      default:
        return IssueKind.PAGE_ERROR;
    }
  }

  static fromInspectorIssue(issuesModel: SDK.IssuesModel.IssuesModel|null,
                            inspectorIssue: Protocol.Audits.InspectorIssue,
                            frameManager: SDK.FrameManager.FrameManager|null = null): WebMCPToolRejectionIssue[] {
    const details = inspectorIssue.details.webMCPToolRejectionIssueDetails;
    if (!details) {
      console.warn('WebMCP tool rejection issue without details received.');
      return [];
    }
    return [new WebMCPToolRejectionIssue(details, issuesModel, inspectorIssue.issueId, frameManager)];
  }
}

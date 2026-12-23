// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import * as i18n from '../../core/i18n/i18n.js';
import * as SDK from '../../core/sdk/sdk.js';
import { Issue } from './Issue.js';
const UIStrings = {
    /**
     * @description Link title in the Issues panel for documentation on WebMCP tool security checks.
     */
    webMCPToolSecurity: '`WebMCP` tool security',
};
const str_ = i18n.i18n.registerUIStrings('models/issues_manager/WebMCPToolRejectionIssue.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);
const SECURE_TOOLS_LINK = 'https://developer.chrome.com/docs/ai/webmcp/secure-tools';
export class WebMCPToolRejectionIssue extends Issue {
    #loaderId;
    #frameUrl;
    constructor(issueDetails, issuesModel, issueId, frameManager) {
        const code = `${"WebMCPToolRejectionIssue" /* Protocol.Audits.InspectorIssueCode.WebMCPToolRejectionIssue */}::${issueDetails.reason}`;
        const sortedDetails = {
            ...issueDetails,
            toolNames: [...issueDetails.toolNames].sort((a, b) => a.localeCompare(b)),
        };
        super({ code, umaCode: code }, sortedDetails, issuesModel, issueId);
        const frame = frameManager?.getFrame(issueDetails.frameId) ??
            issuesModel?.target()?.model?.(SDK.ResourceTreeModel.ResourceTreeModel)?.frameForId(issueDetails.frameId) ??
            null;
        if (frame?.loaderId) {
            this.#loaderId = frame.loaderId;
            this.#frameUrl = frame.unreachableUrl() || frame.url || undefined;
        }
    }
    loaderId() {
        return this.#loaderId;
    }
    frameUrl() {
        return this.#frameUrl;
    }
    primaryKey() {
        const { frameId, toolNames } = this.details();
        return `${this.code()}-${JSON.stringify({ frameId, loaderId: this.#loaderId, toolNames })}`;
    }
    getCategory() {
        return "Other" /* IssueCategory.OTHER */;
    }
    getDescription() {
        const links = [{
                link: SECURE_TOOLS_LINK,
                linkTitle: i18nString(UIStrings.webMCPToolSecurity),
            }];
        switch (this.details().reason) {
            case "Security" /* Protocol.Audits.WebMCPToolRejectionReason.Security */:
                return { file: 'webMCPToolRejectionSecurity.md', links };
            case "Throttling" /* Protocol.Audits.WebMCPToolRejectionReason.Throttling */:
                return { file: 'webMCPToolRejectionThrottling.md', links };
            case "Quality" /* Protocol.Audits.WebMCPToolRejectionReason.Quality */:
                return { file: 'webMCPToolRejectionQuality.md', links };
            case "ScanPending" /* Protocol.Audits.WebMCPToolRejectionReason.ScanPending */:
                return { file: 'webMCPToolRejectionScanPending.md', links };
            case "Unspecified" /* Protocol.Audits.WebMCPToolRejectionReason.Unspecified */:
                return { file: 'webMCPToolRejectionUnspecified.md', links };
            default:
                console.warn('Unknown WebMCPToolRejectionReason:', this.details().reason);
                return null;
        }
    }
    getKind() {
        switch (this.details().reason) {
            case "ScanPending" /* Protocol.Audits.WebMCPToolRejectionReason.ScanPending */:
                return "Improvement" /* IssueKind.IMPROVEMENT */;
            default:
                return "PageError" /* IssueKind.PAGE_ERROR */;
        }
    }
    static fromInspectorIssue(issuesModel, inspectorIssue, frameManager = null) {
        const details = inspectorIssue.details.webMCPToolRejectionIssueDetails;
        if (!details) {
            console.warn('WebMCP tool rejection issue without details received.');
            return [];
        }
        return [new WebMCPToolRejectionIssue(details, issuesModel, inspectorIssue.issueId, frameManager)];
    }
}
//# sourceMappingURL=WebMCPToolRejectionIssue.js.map
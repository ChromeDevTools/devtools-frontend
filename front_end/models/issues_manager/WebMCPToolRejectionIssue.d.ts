import * as SDK from '../../core/sdk/sdk.js';
import * as Protocol from '../../generated/protocol.js';
import { Issue, IssueCategory, IssueKind } from './Issue.js';
import type { MarkdownIssueDescription } from './MarkdownIssueDescription.js';
export declare class WebMCPToolRejectionIssue extends Issue<Protocol.Audits.WebMCPToolRejectionIssueDetails> {
    #private;
    constructor(issueDetails: Protocol.Audits.WebMCPToolRejectionIssueDetails, issuesModel: SDK.IssuesModel.IssuesModel | null, issueId?: Protocol.Audits.IssueId, frameManager?: SDK.FrameManager.FrameManager | null);
    loaderId(): Protocol.Network.LoaderId | undefined;
    frameUrl(): string | undefined;
    primaryKey(): string;
    getCategory(): IssueCategory;
    getDescription(): MarkdownIssueDescription | null;
    getKind(): IssueKind;
    static fromInspectorIssue(issuesModel: SDK.IssuesModel.IssuesModel | null, inspectorIssue: Protocol.Audits.InspectorIssue, frameManager?: SDK.FrameManager.FrameManager | null): WebMCPToolRejectionIssue[];
}

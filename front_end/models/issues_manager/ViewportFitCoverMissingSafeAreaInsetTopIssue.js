// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import * as i18n from '../../core/i18n/i18n.js';
import { Issue } from './Issue.js';
const UIStrings = {
    /**
     * @description Link title for the viewport-fit=cover without safe-area-inset-top issue in the Issues panel.
     */
    viewportFitCoverMissingSafeAreaInsetTop: 'Building edge-to-edge experiences with `env(safe-area-inset-*)`',
};
const str_ = i18n.i18n.registerUIStrings('models/issues_manager/ViewportFitCoverMissingSafeAreaInsetTopIssue.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);
export class ViewportFitCoverMissingSafeAreaInsetTopIssue extends Issue {
    constructor(issueDetails, issuesModel) {
        super({
            code: "ViewportFitCoverMissingSafeAreaInsetTopIssue" /* Protocol.Audits.InspectorIssueCode.ViewportFitCoverMissingSafeAreaInsetTopIssue */,
            umaCode: "ViewportFitCoverMissingSafeAreaInsetTopIssue" /* Protocol.Audits.InspectorIssueCode.ViewportFitCoverMissingSafeAreaInsetTopIssue */,
        }, issueDetails, issuesModel);
    }
    primaryKey() {
        return `${this.code()}-(${this.details().frameId})`;
    }
    getCategory() {
        return "Other" /* IssueCategory.OTHER */;
    }
    getDescription() {
        return {
            file: 'viewportFitCoverMissingSafeAreaInsetTop.md',
            links: [
                {
                    link: 'https://developer.chrome.com/docs/css-ui/edge-to-edge',
                    linkTitle: i18nString(UIStrings.viewportFitCoverMissingSafeAreaInsetTop),
                },
            ],
        };
    }
    getKind() {
        return "Improvement" /* IssueKind.IMPROVEMENT */;
    }
    static fromInspectorIssue(issuesModel, inspectorIssue) {
        const details = inspectorIssue.details.viewportFitCoverMissingSafeAreaInsetTopIssueDetails;
        if (!details) {
            console.warn('Viewport-fit cover missing safe-area-inset-top issue without ' +
                'details received.');
            return [];
        }
        return [new ViewportFitCoverMissingSafeAreaInsetTopIssue(details, issuesModel)];
    }
}
//# sourceMappingURL=ViewportFitCoverMissingSafeAreaInsetTopIssue.js.map
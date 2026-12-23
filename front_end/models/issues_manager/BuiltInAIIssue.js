// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import * as i18n from '../../core/i18n/i18n.js';
import { Issue } from './Issue.js';
const UIStrings = {
    /**
     * @description Link title for Built-in AI documentation in the Issues panel.
     */
    builtInAIDocsPageTitle: 'Built-in AI documentation',
};
const str_ = i18n.i18n.registerUIStrings('models/issues_manager/BuiltInAIIssue.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);
const BUILT_IN_AI_DOCS_URL = 'https://developer.chrome.com/docs/ai/built-in';
// A Record (not a Map) so that a protocol roll adding a new reason fails to
// compile until a description is added here.
const DESCRIPTION_FILES = {
    ["UnsupportedLanguage" /* Protocol.Audits.BuiltInAIIssueReason.UnsupportedLanguage */]: 'builtInAIUnsupportedLanguage.md',
    ["UnsupportedDevice" /* Protocol.Audits.BuiltInAIIssueReason.UnsupportedDevice */]: 'builtInAIUnsupportedDevice.md',
    ["DisallowedByPolicy" /* Protocol.Audits.BuiltInAIIssueReason.DisallowedByPolicy */]: 'builtInAIDisallowedByPolicy.md',
    ["InvalidStoragePartition" /* Protocol.Audits.BuiltInAIIssueReason.InvalidStoragePartition */]: 'builtInAIInvalidStoragePartition.md',
    ["Offline" /* Protocol.Audits.BuiltInAIIssueReason.Offline */]: 'builtInAIOffline.md',
    ["DataSaverEnabled" /* Protocol.Audits.BuiltInAIIssueReason.DataSaverEnabled */]: 'builtInAIDataSaverEnabled.md',
    ["MeteredConnectionBlocked" /* Protocol.Audits.BuiltInAIIssueReason.MeteredConnectionBlocked */]: 'builtInAIMeteredConnectionBlocked.md',
    ["DownloadFailed" /* Protocol.Audits.BuiltInAIIssueReason.DownloadFailed */]: 'builtInAIDownloadFailed.md',
    ["InsufficientDiskSpace" /* Protocol.Audits.BuiltInAIIssueReason.InsufficientDiskSpace */]: 'builtInAIInsufficientDiskSpace.md',
    ["LanguagePackLimitExceeded" /* Protocol.Audits.BuiltInAIIssueReason.LanguagePackLimitExceeded */]: 'builtInAILanguagePackLimitExceeded.md',
    ["ServiceLimitExceeded" /* Protocol.Audits.BuiltInAIIssueReason.ServiceLimitExceeded */]: 'builtInAIServiceLimitExceeded.md',
    ["InitializationFailed" /* Protocol.Audits.BuiltInAIIssueReason.InitializationFailed */]: 'builtInAIInitializationFailed.md',
    ["DisabledByUserSetting" /* Protocol.Audits.BuiltInAIIssueReason.DisabledByUserSetting */]: 'builtInAIDisabledByUserSetting.md',
    ["ModelNotAvailable" /* Protocol.Audits.BuiltInAIIssueReason.ModelNotAvailable */]: 'builtInAIModelNotAvailable.md',
};
export class BuiltInAIIssue extends Issue {
    constructor(issueDetails, issuesModel) {
        super(`${"BuiltInAIIssue" /* Protocol.Audits.InspectorIssueCode.BuiltInAIIssue */}::${issueDetails.reason}`, issueDetails, issuesModel);
    }
    sources() {
        const location = this.details().sourceCodeLocation;
        return location ? [location] : [];
    }
    getCategory() {
        return "Other" /* IssueCategory.OTHER */;
    }
    getDescription() {
        const reason = this.details().reason;
        if (!Object.hasOwn(DESCRIPTION_FILES, reason)) {
            console.warn('Unknown BuiltInAIIssueReason:', reason);
            return null;
        }
        const file = DESCRIPTION_FILES[reason];
        return {
            file,
            links: [{
                    link: BUILT_IN_AI_DOCS_URL,
                    linkTitle: i18nString(UIStrings.builtInAIDocsPageTitle),
                }],
        };
    }
    getKind() {
        return "PageError" /* IssueKind.PAGE_ERROR */;
    }
    primaryKey() {
        return JSON.stringify(this.details());
    }
    static fromInspectorIssue(issuesModel, inspectorIssue) {
        const details = inspectorIssue.details.builtInAIIssueDetails;
        if (!details) {
            console.warn('Built-in AI issue without details received.');
            return [];
        }
        return [new BuiltInAIIssue(details, issuesModel)];
    }
}
//# sourceMappingURL=BuiltInAIIssue.js.map
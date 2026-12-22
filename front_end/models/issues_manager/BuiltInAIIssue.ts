// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as i18n from '../../core/i18n/i18n.js';
import type * as SDK from '../../core/sdk/sdk.js';
import * as Protocol from '../../generated/protocol.js';

import {Issue, IssueCategory, IssueKind} from './Issue.js';
import type {MarkdownIssueDescription} from './MarkdownIssueDescription.js';

const UIStrings = {
  /**
   * @description Link title for Built-in AI documentation in the Issues panel.
   */
  builtInAIDocsPageTitle: 'Built-in AI documentation',
} as const;
const str_ = i18n.i18n.registerUIStrings('models/issues_manager/BuiltInAIIssue.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);

const BUILT_IN_AI_DOCS_URL = 'https://developer.chrome.com/docs/ai/built-in';

// A Record (not a Map) so that a protocol roll adding a new reason fails to
// compile until a description is added here.
const DESCRIPTION_FILES: Record<Protocol.Audits.BuiltInAIIssueReason, string> = {
  [Protocol.Audits.BuiltInAIIssueReason.UnsupportedLanguage]: 'builtInAIUnsupportedLanguage.md',
  [Protocol.Audits.BuiltInAIIssueReason.UnsupportedDevice]: 'builtInAIUnsupportedDevice.md',
  [Protocol.Audits.BuiltInAIIssueReason.DisallowedByPolicy]: 'builtInAIDisallowedByPolicy.md',
  [Protocol.Audits.BuiltInAIIssueReason.InvalidStoragePartition]: 'builtInAIInvalidStoragePartition.md',
  [Protocol.Audits.BuiltInAIIssueReason.Offline]: 'builtInAIOffline.md',
  [Protocol.Audits.BuiltInAIIssueReason.DataSaverEnabled]: 'builtInAIDataSaverEnabled.md',
  [Protocol.Audits.BuiltInAIIssueReason.MeteredConnectionBlocked]: 'builtInAIMeteredConnectionBlocked.md',
  [Protocol.Audits.BuiltInAIIssueReason.DownloadFailed]: 'builtInAIDownloadFailed.md',
  [Protocol.Audits.BuiltInAIIssueReason.InsufficientDiskSpace]: 'builtInAIInsufficientDiskSpace.md',
  [Protocol.Audits.BuiltInAIIssueReason.LanguagePackLimitExceeded]: 'builtInAILanguagePackLimitExceeded.md',
  [Protocol.Audits.BuiltInAIIssueReason.ServiceLimitExceeded]: 'builtInAIServiceLimitExceeded.md',
  [Protocol.Audits.BuiltInAIIssueReason.InitializationFailed]: 'builtInAIInitializationFailed.md',
  [Protocol.Audits.BuiltInAIIssueReason.DisabledByUserSetting]: 'builtInAIDisabledByUserSetting.md',
  [Protocol.Audits.BuiltInAIIssueReason.ModelNotAvailable]: 'builtInAIModelNotAvailable.md',
};

export class BuiltInAIIssue extends Issue<Protocol.Audits.BuiltInAIIssueDetails> {
  constructor(issueDetails: Protocol.Audits.BuiltInAIIssueDetails, issuesModel: SDK.IssuesModel.IssuesModel|null) {
    super(`${Protocol.Audits.InspectorIssueCode.BuiltInAIIssue}::${issueDetails.reason}`, issueDetails, issuesModel);
  }

  override sources(): Protocol.Audits.SourceCodeLocation[] {
    const location = this.details().sourceCodeLocation;
    return location ? [location] : [];
  }

  getCategory(): IssueCategory {
    return IssueCategory.OTHER;
  }

  getDescription(): MarkdownIssueDescription|null {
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

  getKind(): IssueKind {
    return IssueKind.PAGE_ERROR;
  }

  primaryKey(): string {
    return JSON.stringify(this.details());
  }

  static fromInspectorIssue(issuesModel: SDK.IssuesModel.IssuesModel|null,
                            inspectorIssue: Protocol.Audits.InspectorIssue): BuiltInAIIssue[] {
    const details = inspectorIssue.details.builtInAIIssueDetails;
    if (!details) {
      console.warn('Built-in AI issue without details received.');
      return [];
    }
    return [new BuiltInAIIssue(details, issuesModel)];
  }
}

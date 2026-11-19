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
   * @description Link title for the viewport-fit=cover without safe-area-inset-top issue in the Issues panel.
   */
  viewportFitCoverMissingSafeAreaInsetTop: 'Building edge-to-edge experiences with `env(safe-area-inset-*)`',
} as const;
const str_ =
    i18n.i18n.registerUIStrings('models/issues_manager/ViewportFitCoverMissingSafeAreaInsetTopIssue.ts', UIStrings);
const i18nString = i18n.i18n.getLocalizedString.bind(undefined, str_);

export class ViewportFitCoverMissingSafeAreaInsetTopIssue extends
    Issue<Protocol.Audits.ViewportFitCoverMissingSafeAreaInsetTopIssueDetails> {
  constructor(issueDetails: Protocol.Audits.ViewportFitCoverMissingSafeAreaInsetTopIssueDetails,
              issuesModel: SDK.IssuesModel.IssuesModel|null) {
    super({
      code: Protocol.Audits.InspectorIssueCode.ViewportFitCoverMissingSafeAreaInsetTopIssue,
      umaCode: Protocol.Audits.InspectorIssueCode.ViewportFitCoverMissingSafeAreaInsetTopIssue,
    },
          issueDetails, issuesModel);
  }

  primaryKey(): string {
    return `${this.code()}-(${this.details().frameId})`;
  }

  getCategory(): IssueCategory {
    return IssueCategory.OTHER;
  }

  getDescription(): MarkdownIssueDescription {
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

  getKind(): IssueKind {
    return IssueKind.IMPROVEMENT;
  }

  static fromInspectorIssue(issuesModel: SDK.IssuesModel.IssuesModel|null,
                            inspectorIssue: Protocol.Audits.InspectorIssue):
      ViewportFitCoverMissingSafeAreaInsetTopIssue[] {
    const details = inspectorIssue.details.viewportFitCoverMissingSafeAreaInsetTopIssueDetails;
    if (!details) {
      console.warn('Viewport-fit cover missing safe-area-inset-top issue without ' +
                   'details received.');
      return [];
    }
    return [new ViewportFitCoverMissingSafeAreaInsetTopIssue(details, issuesModel)];
  }
}

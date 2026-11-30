// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import type * as SDK from '../../core/sdk/sdk.js';
import * as Protocol from '../../generated/protocol.js';

import {type AffectedElement, Issue, IssueCategory, IssueKind} from './Issue.js';
import {
  type LazyMarkdownIssueDescription,
  type MarkdownIssueDescription,
  resolveLazyDescription,
} from './MarkdownIssueDescription.js';

export class ElementAccessibilityIssue extends Issue<Protocol.Audits.ElementAccessibilityIssueDetails> {
  constructor(
      issueDetails: Protocol.Audits.ElementAccessibilityIssueDetails, issuesModel: SDK.IssuesModel.IssuesModel|null,
      issueId?: Protocol.Audits.IssueId) {
    const issueCode = [
      Protocol.Audits.InspectorIssueCode.ElementAccessibilityIssue,
      issueDetails.elementAccessibilityIssueReason,
    ].join('::');
    super(issueCode, issueDetails, issuesModel, issueId);
  }

  override elements(): Iterable<AffectedElement> {
    const details = this.details();
    if (details.nodeId) {
      return [{
        backendNodeId: details.nodeId,
        nodeName: '',
        target: this.model()?.target() ?? null,
      }];
    }
    return [];
  }

  primaryKey(): string {
    return JSON.stringify(this.details());
  }

  getDescription(): MarkdownIssueDescription|null {
    if (this.isInteractiveContentAttributesSelectDescendantIssue()) {
      return {
        file: 'selectElementAccessibilityInteractiveContentAttributesSelectDescendant.md',
        links: [],
      };
    }
    const description = issueDescriptions.get(this.details().elementAccessibilityIssueReason);
    if (!description) {
      return null;
    }
    return resolveLazyDescription(description);
  }

  getKind(): IssueKind {
    return IssueKind.PAGE_ERROR;
  }

  getCategory(): IssueCategory {
    return IssueCategory.OTHER;
  }

  isInteractiveContentAttributesSelectDescendantIssue(): boolean {
    const reason = this.details().elementAccessibilityIssueReason;
    return this.details().hasDisallowedAttributes &&
        (reason === Protocol.Audits.ElementAccessibilityIssueReason.DisallowedSelectChild ||
         reason === Protocol.Audits.ElementAccessibilityIssueReason.DisallowedOptGroupChild ||
         reason === Protocol.Audits.ElementAccessibilityIssueReason.NonPhrasingContentOptionChild ||
         reason === Protocol.Audits.ElementAccessibilityIssueReason.InteractiveContentLegendChild);
  }

  static fromInspectorIssue(
      issuesModel: SDK.IssuesModel.IssuesModel|null,
      inspectorIssue: Protocol.Audits.InspectorIssue): ElementAccessibilityIssue[] {
    const elementAccessibilityIssueDetails = inspectorIssue.details.elementAccessibilityIssueDetails;
    if (!elementAccessibilityIssueDetails) {
      console.warn('Element Accessibility issue without details received.');
      return [];
    }
    return [new ElementAccessibilityIssue(elementAccessibilityIssueDetails, issuesModel, inspectorIssue.issueId)];
  }
}

const issueDescriptions = new Map<Protocol.Audits.ElementAccessibilityIssueReason, LazyMarkdownIssueDescription>([
  [
    Protocol.Audits.ElementAccessibilityIssueReason.DisallowedSelectChild,
    {
      file: 'selectElementAccessibilityDisallowedSelectChild.md',
      links: [],
    },
  ],
  [
    Protocol.Audits.ElementAccessibilityIssueReason.DisallowedOptGroupChild,
    {
      file: 'selectElementAccessibilityDisallowedOptGroupChild.md',
      links: [],
    },
  ],
  [
    Protocol.Audits.ElementAccessibilityIssueReason.NonPhrasingContentOptionChild,
    {
      file: 'selectElementAccessibilityNonPhrasingContentOptionChild.md',
      links: [],
    },
  ],
  [
    Protocol.Audits.ElementAccessibilityIssueReason.InteractiveContentOptionChild,
    {
      file: 'selectElementAccessibilityInteractiveContentOptionChild.md',
      links: [],
    },
  ],
  [
    Protocol.Audits.ElementAccessibilityIssueReason.InteractiveContentLegendChild,
    {
      file: 'selectElementAccessibilityInteractiveContentLegendChild.md',
      links: [],
    },
  ],
  [
    Protocol.Audits.ElementAccessibilityIssueReason.InteractiveContentSummaryDescendant,
    {
      file: 'summaryElementAccessibilityInteractiveContentSummaryDescendant.md',
      links: [],
    },
  ],
  [
    Protocol.Audits.ElementAccessibilityIssueReason.AnchorMenuDescendant,
    {
      file: 'menuElementAccessibilityAnchorMenuDescendant.md',
      links: [],
    },
  ],
  [
    Protocol.Audits.ElementAccessibilityIssueReason.InteractiveContentMenuDescendant,
    {
      file: 'menuElementAccessibilityInteractiveContentMenuDescendant.md',
      links: [],
    },
  ],
  [
    Protocol.Audits.ElementAccessibilityIssueReason.TextMenuDescendant,
    {
      file: 'menuElementAccessibilityTextMenuDescendant.md',
      links: [],
    },
  ],
]);

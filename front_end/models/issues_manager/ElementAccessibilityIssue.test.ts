// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import type * as SDK from '../../core/sdk/sdk.js';
import * as Protocol from '../../generated/protocol.js';
import {expectConsoleLogs} from '../../testing/EnvironmentHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {MockIssuesModel} from '../../testing/MockIssuesModel.js';
import * as IssuesManager from '../issues_manager/issues_manager.js';

describe('ElementAccessibilityIssue', () => {
  setupLocaleHooks();

  const mockModel = new MockIssuesModel([]) as unknown as SDK.IssuesModel.IssuesModel;

  function createProtocolIssueWithoutDetails(): Protocol.Audits.InspectorIssue {
    return {
      code: Protocol.Audits.InspectorIssueCode.ElementAccessibilityIssue,
      details: {},
    };
  }

  function createProtocolIssueWithDetails(
      elementAccessibilityIssueDetails: Protocol.Audits.ElementAccessibilityIssueDetails):
      Protocol.Audits.InspectorIssue {
    return {
      code: Protocol.Audits.InspectorIssueCode.ElementAccessibilityIssue,
      details: {elementAccessibilityIssueDetails},
    };
  }

  expectConsoleLogs({
    warn: ['Element Accessibility issue without details received.'],
  });

  it('can be created for various reasons', () => {
    const reasons = [
      Protocol.Audits.ElementAccessibilityIssueReason.DisallowedSelectChild,
      Protocol.Audits.ElementAccessibilityIssueReason.DisallowedOptGroupChild,
      Protocol.Audits.ElementAccessibilityIssueReason.NonPhrasingContentOptionChild,
      Protocol.Audits.ElementAccessibilityIssueReason.InteractiveContentOptionChild,
      Protocol.Audits.ElementAccessibilityIssueReason.InteractiveContentLegendChild,
      Protocol.Audits.ElementAccessibilityIssueReason.InteractiveContentSummaryDescendant,
      Protocol.Audits.ElementAccessibilityIssueReason.AnchorMenuDescendant,
      Protocol.Audits.ElementAccessibilityIssueReason.InteractiveContentMenuDescendant,
      Protocol.Audits.ElementAccessibilityIssueReason.TextMenuDescendant,
    ];
    for (const reason of reasons) {
      const issueDetails = {
        nodeId: 1 as Protocol.DOM.BackendNodeId,
        elementAccessibilityIssueReason: reason,
        hasDisallowedAttributes: false,
      };
      const issue = createProtocolIssueWithDetails(issueDetails);
      const selectIssues =
          IssuesManager.ElementAccessibilityIssue.ElementAccessibilityIssue.fromInspectorIssue(mockModel, issue);
      assert.lengthOf(selectIssues, 1);
      const selectIssue = selectIssues[0];

      assert.strictEqual(selectIssue.getCategory(), IssuesManager.Issue.IssueCategory.OTHER);
      assert.deepEqual(selectIssue.details(), issueDetails);
      assert.strictEqual(selectIssue.getKind(), IssuesManager.Issue.IssueKind.PAGE_ERROR);
      assert.isNotNull(selectIssue.getDescription());
      const elements = Array.from(selectIssue.elements());
      assert.lengthOf(elements, 1);
      assert.strictEqual(elements[0].backendNodeId, 1);
    }
  });

  it('adds a disallowed select child issue without details', () => {
    const inspectorIssueWithoutGenericDetails = createProtocolIssueWithoutDetails();
    const selectIssues = IssuesManager.ElementAccessibilityIssue.ElementAccessibilityIssue.fromInspectorIssue(
        mockModel, inspectorIssueWithoutGenericDetails);

    assert.isEmpty(selectIssues);
  });

  it('adds an interactive content attributes select child issue with valid details', () => {
    const issueDetails = {
      nodeId: 1 as Protocol.DOM.BackendNodeId,
      elementAccessibilityIssueReason: Protocol.Audits.ElementAccessibilityIssueReason.InteractiveContentOptionChild,
      hasDisallowedAttributes: true,
    };
    const issue = createProtocolIssueWithDetails(issueDetails);
    const selectIssues =
        IssuesManager.ElementAccessibilityIssue.ElementAccessibilityIssue.fromInspectorIssue(mockModel, issue);
    assert.lengthOf(selectIssues, 1);
    const selectIssue = selectIssues[0];

    assert.strictEqual(selectIssue.getCategory(), IssuesManager.Issue.IssueCategory.OTHER);
    assert.deepEqual(selectIssue.details(), issueDetails);
    assert.strictEqual(selectIssue.getKind(), IssuesManager.Issue.IssueKind.PAGE_ERROR);
    assert.isNotNull(selectIssue.getDescription());
  });

  it('uses the select attributes description only for select reasons', () => {
    const cases = [
      {
        reason: Protocol.Audits.ElementAccessibilityIssueReason.DisallowedSelectChild,
        file: 'selectElementAccessibilityInteractiveContentAttributesSelectDescendant.md',
      },
      {
        reason: Protocol.Audits.ElementAccessibilityIssueReason.InteractiveContentMenuDescendant,
        file: 'menuElementAccessibilityInteractiveContentMenuDescendant.md',
      },
    ];
    for (const {reason, file} of cases) {
      const issue = createProtocolIssueWithDetails({
        nodeId: 1 as Protocol.DOM.BackendNodeId,
        elementAccessibilityIssueReason: reason,
        hasDisallowedAttributes: true,
      });
      const elementIssues =
          IssuesManager.ElementAccessibilityIssue.ElementAccessibilityIssue.fromInspectorIssue(mockModel, issue);
      assert.lengthOf(elementIssues, 1);
      assert.strictEqual(elementIssues[0].getDescription()?.file, file);
    }
  });
});

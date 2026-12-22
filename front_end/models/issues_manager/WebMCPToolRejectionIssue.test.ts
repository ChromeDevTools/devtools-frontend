// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as SDK from '../../core/sdk/sdk.js';
import * as Protocol from '../../generated/protocol.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {MockCDPConnection} from '../../testing/MockCDPConnection.js';
import {getInitializedResourceTreeModel, mockResourceTree} from '../../testing/ResourceTreeHelpers.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {setupSettingsHooks} from '../../testing/SettingsHelpers.js';
import {TestUniverse} from '../../testing/TestUniverse.js';

import * as IssuesManager from './issues_manager.js';

function createProtocolIssue(
    details: Protocol.Audits.WebMCPToolRejectionIssueDetails,
    ): Protocol.Audits.InspectorIssue {
  return {
    code: Protocol.Audits.InspectorIssueCode.WebMCPToolRejectionIssue,
    details: {webMCPToolRejectionIssueDetails: details},
  };
}

function navigateFrame(
    target: SDK.Target.Target,
    frameId: Protocol.Page.FrameId,
    url: string,
    loaderId: Protocol.Network.LoaderId,
    ): void {
  const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
  assert.exists(resourceTreeModel);
  resourceTreeModel.frameNavigated({
    id: frameId,
    loaderId,
    url,
    domainAndRegistry: '',
    securityOrigin: new URL(url).origin,
    mimeType: 'text/html',
    secureContextType: Protocol.Page.SecureContextType.Secure,
    crossOriginIsolatedContextType: Protocol.Page.CrossOriginIsolatedContextType.NotIsolated,
    gatedAPIFeatures: [],
  },
                                   undefined);
}

describe('WebMCPToolRejectionIssue', () => {
  setupLocaleHooks();
  setupSettingsHooks();
  setupRuntimeHooks();

  let universe: TestUniverse;
  let target: SDK.Target.Target;
  let issuesModel: SDK.IssuesModel.IssuesModel;

  beforeEach(async () => {
    universe = new TestUniverse();
    void universe.frameManager;
    const connection = new MockCDPConnection();
    mockResourceTree(connection);
    target = universe.createTarget({connection});
    await getInitializedResourceTreeModel(target);
    const model = target.model(SDK.IssuesModel.IssuesModel);
    assert.exists(model);
    issuesModel = model;
  });

  const frameId = 'frame-1' as Protocol.Page.FrameId;

  for (const [reason, descriptionFile, expectedKind] of [[
         Protocol.Audits.WebMCPToolRejectionReason.Security,
         'webMCPToolRejectionSecurity.md',
         IssuesManager.Issue.IssueKind.PAGE_ERROR,
       ],
                                                         [
                                                           Protocol.Audits.WebMCPToolRejectionReason.Throttling,
                                                           'webMCPToolRejectionThrottling.md',
                                                           IssuesManager.Issue.IssueKind.PAGE_ERROR,
                                                         ],
                                                         [
                                                           Protocol.Audits.WebMCPToolRejectionReason.Quality,
                                                           'webMCPToolRejectionQuality.md',
                                                           IssuesManager.Issue.IssueKind.PAGE_ERROR,
                                                         ],
                                                         [
                                                           Protocol.Audits.WebMCPToolRejectionReason.ScanPending,
                                                           'webMCPToolRejectionScanPending.md',
                                                           IssuesManager.Issue.IssueKind.IMPROVEMENT,
                                                         ],
                                                         [
                                                           Protocol.Audits.WebMCPToolRejectionReason.Unspecified,
                                                           'webMCPToolRejectionUnspecified.md',
                                                           IssuesManager.Issue.IssueKind.PAGE_ERROR,
                                                         ],
  ] as const) {
    it(`creates an issue for ${reason}`, () => {
      const inspectorIssue = createProtocolIssue({
        reason,
        toolNames: ['search_docs'],
        frameId,
      });

      const issues = IssuesManager.WebMCPToolRejectionIssue.WebMCPToolRejectionIssue.fromInspectorIssue(
          issuesModel, inspectorIssue, universe.frameManager);

      assert.lengthOf(issues, 1);
      const issue = issues[0];
      assert.strictEqual(issue.code(), `${Protocol.Audits.InspectorIssueCode.WebMCPToolRejectionIssue}::${reason}`);
      assert.strictEqual(issue.getCategory(), IssuesManager.Issue.IssueCategory.OTHER);
      assert.strictEqual(issue.getKind(), expectedKind);
      const description = issue.getDescription();
      assert.exists(description);
      assert.strictEqual(description.file, descriptionFile);
      assert.deepEqual(description.links, [{
                         link: 'https://developer.chrome.com/docs/ai/webmcp/secure-tools',
                         linkTitle: 'WebMCP tool security',
                       }]);
    });
  }

  it('sorts toolNames and produces identical primary keys regardless of input order', () => {
    const [issue1] = IssuesManager.WebMCPToolRejectionIssue.WebMCPToolRejectionIssue.fromInspectorIssue(
        issuesModel, createProtocolIssue({
          reason: Protocol.Audits.WebMCPToolRejectionReason.Security,
          toolNames: ['zeta_tool', 'alpha_tool'],
          frameId,
        }),
        universe.frameManager);
    const [issue2] = IssuesManager.WebMCPToolRejectionIssue.WebMCPToolRejectionIssue.fromInspectorIssue(
        issuesModel, createProtocolIssue({
          reason: Protocol.Audits.WebMCPToolRejectionReason.Security,
          toolNames: ['alpha_tool', 'zeta_tool'],
          frameId,
        }),
        universe.frameManager);

    assert.exists(issue1);
    assert.exists(issue2);
    assert.deepEqual(issue1.details().toolNames, ['alpha_tool', 'zeta_tool']);
    assert.strictEqual(issue1.primaryKey(), issue2.primaryKey());
  });

  it('snapshots loaderId and frameUrl from frameManager and distinguishes navigations in primaryKey', () => {
    const loader1 = 'loader-1' as Protocol.Network.LoaderId;
    const loader2 = 'loader-2' as Protocol.Network.LoaderId;
    navigateFrame(target, frameId, 'https://a.example/', loader1);

    const inspectorIssue = createProtocolIssue({
      reason: Protocol.Audits.WebMCPToolRejectionReason.Security,
      toolNames: ['book_flight'],
      frameId,
    });
    const [firstDocIssue] = IssuesManager.WebMCPToolRejectionIssue.WebMCPToolRejectionIssue.fromInspectorIssue(
        issuesModel, inspectorIssue, universe.frameManager);
    assert.exists(firstDocIssue);
    assert.strictEqual(firstDocIssue.loaderId(), loader1);
    assert.strictEqual(firstDocIssue.frameUrl(), 'https://a.example/');

    navigateFrame(target, frameId, 'https://b.example/', loader2);
    const [secondDocIssue] = IssuesManager.WebMCPToolRejectionIssue.WebMCPToolRejectionIssue.fromInspectorIssue(
        issuesModel, inspectorIssue, universe.frameManager);
    assert.exists(secondDocIssue);
    assert.strictEqual(secondDocIssue.loaderId(), loader2);
    assert.strictEqual(secondDocIssue.frameUrl(), 'https://b.example/');
    assert.notStrictEqual(firstDocIssue.primaryKey(), secondDocIssue.primaryKey());
  });

  it('snapshots loaderId and frameUrl from issuesModel when frameManager is omitted', () => {
    const loaderId = 'loader-direct' as Protocol.Network.LoaderId;
    navigateFrame(target, frameId, 'https://direct.example/', loaderId);

    const [resolvedIssue] = IssuesManager.WebMCPToolRejectionIssue.WebMCPToolRejectionIssue.fromInspectorIssue(
        issuesModel, createProtocolIssue({
          reason: Protocol.Audits.WebMCPToolRejectionReason.Security,
          toolNames: ['book_flight'],
          frameId,
        }));
    assert.exists(resolvedIssue);
    assert.strictEqual(resolvedIssue.loaderId(), loaderId);
    assert.strictEqual(resolvedIssue.frameUrl(), 'https://direct.example/');

    const [unresolvedIssue] = IssuesManager.WebMCPToolRejectionIssue.WebMCPToolRejectionIssue.fromInspectorIssue(
        issuesModel, createProtocolIssue({
          reason: Protocol.Audits.WebMCPToolRejectionReason.Security,
          toolNames: ['book_flight'],
          frameId: 'missing-frame' as Protocol.Page.FrameId,
        }));
    assert.exists(unresolvedIssue);
    assert.isUndefined(unresolvedIssue.loaderId());
    assert.isUndefined(unresolvedIssue.frameUrl());
  });

  it('returns an empty array when details are missing', () => {
    const consoleWarn = sinon.stub(console, 'warn');
    const issues =
        IssuesManager.WebMCPToolRejectionIssue.WebMCPToolRejectionIssue.fromInspectorIssue(issuesModel, {
          code: Protocol.Audits.InspectorIssueCode.WebMCPToolRejectionIssue,
          details: {},
        },
                                                                                           universe.frameManager);

    assert.deepEqual(issues, []);
    sinon.assert.calledOnceWithExactly(consoleWarn, 'WebMCP tool rejection issue without details received.');
  });

  it('returns null description for an unknown reason', () => {
    const consoleWarn = sinon.stub(console, 'warn');
    const [issue] = IssuesManager.WebMCPToolRejectionIssue.WebMCPToolRejectionIssue.fromInspectorIssue(
        issuesModel, createProtocolIssue({
          reason: 'UnknownReason' as Protocol.Audits.WebMCPToolRejectionReason,
          toolNames: ['search_docs'],
          frameId,
        }),
        universe.frameManager);

    assert.exists(issue);
    assert.isNull(issue.getDescription());
    sinon.assert.calledOnceWithExactly(consoleWarn, 'Unknown WebMCPToolRejectionReason:', 'UnknownReason');
  });

  it('registers with IssuesManager and aggregates separately by reason', () => {
    assert.isTrue(
        IssuesManager.IssuesManager.isIssueCodeSupported(Protocol.Audits.InspectorIssueCode.WebMCPToolRejectionIssue));

    const aggregator = new IssuesManager.IssueAggregator.IssueAggregator(universe.issuesManager);
    issuesModel.issueAdded({
      issue: createProtocolIssue({
        reason: Protocol.Audits.WebMCPToolRejectionReason.Security,
        toolNames: ['tool_a'],
        frameId,
      }),
    });
    issuesModel.issueAdded({
      issue: createProtocolIssue({
        reason: Protocol.Audits.WebMCPToolRejectionReason.ScanPending,
        toolNames: ['tool_b'],
        frameId,
      }),
    });

    const aggregated = [...aggregator.aggregatedIssues()];
    assert.lengthOf(aggregated, 2);
    assert.deepEqual(
        aggregated
            .map(issue => ({
                   code: issue.code(),
                   rejectedTools: [...issue.getWebMCPToolRejectionIssues()].flatMap(i => i.details().toolNames),
                 }))
            .sort((a, b) => a.code.localeCompare(b.code)),
        [
          {
            code: `${Protocol.Audits.InspectorIssueCode.WebMCPToolRejectionIssue}::${
                Protocol.Audits.WebMCPToolRejectionReason.ScanPending}`,
            rejectedTools: ['tool_b'],
          },
          {
            code: `${Protocol.Audits.InspectorIssueCode.WebMCPToolRejectionIssue}::${
                Protocol.Audits.WebMCPToolRejectionReason.Security}`,
            rejectedTools: ['tool_a'],
          },
        ]);
  });
});

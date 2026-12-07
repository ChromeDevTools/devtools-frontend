// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';

import type * as SDK from '../../core/sdk/sdk.js';
import * as Protocol from '../../generated/protocol.js';
import * as IssuesManager from '../../models/issues_manager/issues_manager.js';
import {raf} from '../../testing/DOMHelpers.js';
import {createTarget} from '../../testing/EnvironmentHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {MockIssuesModel} from '../../testing/MockIssuesModel.js';
import * as UI from '../../ui/legacy/legacy.js';

import * as Issues from './issues.js';

describe('AffectedLazyLoadImagesView', () => {
  setupLocaleHooks();
  const env = setupGlobalTestUniverseHooks();

  const mockModel = new MockIssuesModel([]) as unknown as SDK.IssuesModel.IssuesModel;
  let target: SDK.Target.Target;

  beforeEach(() => {
    void env.universe.debuggerWorkspaceBinding;

    target = createTarget();
    mockModel.target = () => target;
  });

  function createProtocolIssueWithDetails(lazyLoadImageIssueDetails: Protocol.Audits.LazyLoadImageIssueDetails):
      Protocol.Audits.InspectorIssue {
    return {
      code: Protocol.Audits.InspectorIssueCode.LazyLoadImageIssue,
      details: {lazyLoadImageIssueDetails},
    };
  }

  const issueDetails = {
    nodeId: 42 as Protocol.DOM.BackendNodeId,
    url: 'https://example.com/image.png',
    frameId: 'main' as Protocol.Page.FrameId,
  };

  it('appends affected element details correctly', async () => {
    const issue = createProtocolIssueWithDetails(issueDetails);
    const lazyLoadIssues = IssuesManager.LazyLoadImageIssue.LazyLoadImageIssue.fromInspectorIssue(mockModel, issue);
    assert.lengthOf(lazyLoadIssues, 1);
    const lazyLoadIssue = lazyLoadIssues[0];

    const aggregationKey = 'key' as unknown as IssuesManager.IssueAggregator.AggregationKey;
    const aggregatedIssue = new IssuesManager.IssueAggregator.AggregatedIssue(lazyLoadIssue.code(), aggregationKey);
    aggregatedIssue.addInstance(lazyLoadIssue);

    const mockIssueView = {
      updateAffectedResourceVisibility: () => {},
    } as unknown as Issues.IssueView.IssueView;

    const view = new Issues.AffectedLazyLoadImagesView.AffectedLazyLoadImagesView(mockIssueView, aggregatedIssue,
                                                                                  'js-log-context');

    const treeOutline = new UI.TreeOutline.TreeOutline();
    treeOutline.appendChild(view);
    view.update();

    await raf();

    const resourceRows = (view as unknown as {
                           affectedResources: HTMLElement,
                         }).affectedResources.querySelectorAll('tr');
    assert.lengthOf(resourceRows, 1);
    const row = resourceRows[0] as HTMLTableRowElement;
    assert.exists(row.cells[0]);
  });

  it('re-renders correctly without duplicating rows on multiple updates', async () => {
    const issue = createProtocolIssueWithDetails(issueDetails);
    const lazyLoadIssues = IssuesManager.LazyLoadImageIssue.LazyLoadImageIssue.fromInspectorIssue(mockModel, issue);
    const lazyLoadIssue = lazyLoadIssues[0];

    const aggregationKey = 'key' as unknown as IssuesManager.IssueAggregator.AggregationKey;
    const aggregatedIssue = new IssuesManager.IssueAggregator.AggregatedIssue(lazyLoadIssue.code(), aggregationKey);
    aggregatedIssue.addInstance(lazyLoadIssue);

    const mockIssueView = {
      updateAffectedResourceVisibility: () => {},
    } as unknown as Issues.IssueView.IssueView;

    const view = new Issues.AffectedLazyLoadImagesView.AffectedLazyLoadImagesView(mockIssueView, aggregatedIssue,
                                                                                  'js-log-context');

    const treeOutline = new UI.TreeOutline.TreeOutline();
    treeOutline.appendChild(view);

    // First update
    view.update();
    await raf();
    let resourceRows = (view as unknown as {
                         affectedResources: HTMLElement,
                       }).affectedResources.querySelectorAll('tr');
    assert.lengthOf(resourceRows, 1);

    // Second update
    view.update();
    await raf();
    resourceRows = (view as unknown as {
                     affectedResources: HTMLElement,
                   }).affectedResources.querySelectorAll('tr');
    assert.lengthOf(resourceRows, 1);
  });
});

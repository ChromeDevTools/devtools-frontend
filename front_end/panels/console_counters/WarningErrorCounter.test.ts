// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as i18n from '../../core/i18n/i18n.js';
import * as IssuesManager from '../../models/issues_manager/issues_manager.js';
import {renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';

import * as ConsoleCounters from './console_counters.js';

describe('WarningErrorCounter DEFAULT_VIEW', () => {
  setupLocaleHooks();

  let target: HTMLElement;

  beforeEach(() => {
    target = document.createElement('div');
    renderElementIntoDOM(target);
  });

  it('skips ICU plural formatting and renders no counters when all counts are zero', () => {
    const localeInstanceSpy = sinon.spy(i18n.DevToolsLocale.DevToolsLocale, 'instance');
    const issuesManagerSpy = sinon.spy(IssuesManager.IssuesManager.IssuesManager, 'instance');

    ConsoleCounters.WarningErrorCounter.DEFAULT_VIEW({errors: 0, warnings: 0, issues: 0, showIssuesHandler: () => {}},
                                                     undefined, target);

    assert.isNull(target.querySelector('icon-button'));
    assert.isNull(target.querySelector('devtools-issue-counter'));
    sinon.assert.notCalled(localeInstanceSpy);
    sinon.assert.notCalled(issuesManagerSpy);
  });

  it('formats only error count when there are errors and no warnings', () => {
    const localeInstanceSpy = sinon.spy(i18n.DevToolsLocale.DevToolsLocale, 'instance');
    const issuesManagerSpy = sinon.spy(IssuesManager.IssuesManager.IssuesManager, 'instance');

    ConsoleCounters.WarningErrorCounter.DEFAULT_VIEW({errors: 1, warnings: 0, issues: 0, showIssuesHandler: () => {}},
                                                     undefined, target);

    const iconButton = target.querySelector('icon-button');
    assert.isNotNull(iconButton);
    assert.strictEqual(iconButton.getAttribute('title'), 'Open Console to view 1 error');
    assert.isNull(target.querySelector('devtools-issue-counter'));
    sinon.assert.callCount(localeInstanceSpy, 2);
    sinon.assert.notCalled(issuesManagerSpy);
  });

  it('formats only warning count when there are warnings and no errors', () => {
    const localeInstanceSpy = sinon.spy(i18n.DevToolsLocale.DevToolsLocale, 'instance');
    const issuesManagerSpy = sinon.spy(IssuesManager.IssuesManager.IssuesManager, 'instance');

    ConsoleCounters.WarningErrorCounter.DEFAULT_VIEW({errors: 0, warnings: 2, issues: 0, showIssuesHandler: () => {}},
                                                     undefined, target);

    const iconButton = target.querySelector('icon-button');
    assert.isNotNull(iconButton);
    assert.strictEqual(iconButton.getAttribute('title'), 'Open Console to view 2 warnings');
    assert.isNull(target.querySelector('devtools-issue-counter'));
    sinon.assert.callCount(localeInstanceSpy, 2);
    sinon.assert.notCalled(issuesManagerSpy);
  });

  it('formats both error and warning counts when both are non-zero', () => {
    ConsoleCounters.WarningErrorCounter.DEFAULT_VIEW({errors: 2, warnings: 1, issues: 0, showIssuesHandler: () => {}},
                                                     undefined, target);

    const iconButton = target.querySelector('icon-button');
    assert.isNotNull(iconButton);
    assert.strictEqual(iconButton.getAttribute('title'), 'Open Console to view 2 errors, 1 warning');
  });

  it('renders the issue counter and formats issue counts when issues are non-zero', () => {
    const issuesManager = sinon.createStubInstance(IssuesManager.IssuesManager.IssuesManager);
    issuesManager.numberOfIssues.withArgs(IssuesManager.Issue.IssueKind.PAGE_ERROR).returns(2);
    issuesManager.numberOfIssues.withArgs(IssuesManager.Issue.IssueKind.BREAKING_CHANGE).returns(1);
    issuesManager.numberOfIssues.withArgs(IssuesManager.Issue.IssueKind.IMPROVEMENT).returns(0);
    sinon.stub(IssuesManager.IssuesManager.IssuesManager, 'instance').returns(issuesManager);

    ConsoleCounters.WarningErrorCounter.DEFAULT_VIEW({errors: 0, warnings: 0, issues: 3, showIssuesHandler: () => {}},
                                                     undefined, target);

    assert.isNull(target.querySelector('icon-button'));
    const issueCounter = target.querySelector('devtools-issue-counter');
    assert.isNotNull(issueCounter);
    assert.strictEqual(issueCounter.getAttribute('title'),
                       'Open Issues to view 3 issues: 2 page errors, 1 breaking change');
  });
});

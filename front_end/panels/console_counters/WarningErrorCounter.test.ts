// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as Protocol from '../../generated/protocol.js';
import * as IssuesManager from '../../models/issues_manager/issues_manager.js';
import {renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {createTarget} from '../../testing/EnvironmentHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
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

describe('WarningErrorCounterWidget', () => {
  setupLocaleHooks();
  const env = setupGlobalTestUniverseHooks();

  it('excludes fetch and XHR 4xx errors by default and updates live when toggled', async () => {
    void env.universe.issuesManager;
    const clock = sinon.useFakeTimers();
    const container = renderElementIntoDOM(document.createElement('div'));
    let isVisible = false;
    const updatedCounts: Array<{errors: number, warnings: number, issues: number}> = [];
    const viewSpy = sinon.spy((input: {errors: number, warnings: number, issues: number}) => {
      updatedCounts.push({errors: input.errors, warnings: input.warnings, issues: input.issues});
    });

    let widget: ConsoleCounters.WarningErrorCounter.WarningErrorCounterWidget|undefined;
    try {
      const target = createTarget({type: SDK.Target.Type.FRAME});
      const consoleModel = target.model(SDK.ConsoleModel.ConsoleModel);
      assert.exists(consoleModel);

      widget =
          new ConsoleCounters.WarningErrorCounter.WarningErrorCounterWidget(document.createElement('div'), visible => {
            isVisible = visible;
          }, viewSpy);
      widget.markAsRoot();
      widget.show(container);
      await clock.tickAsync(150);

      consoleModel.addMessage(new SDK.ConsoleModel.ConsoleMessage(null, Protocol.Log.LogEntrySource.Network,
                                                                  Protocol.Log.LogEntryLevel.Error, 'Fetch 404',
                                                                  {category: Protocol.Log.LogEntryCategory.Fetch4xx}));
      consoleModel.addMessage(new SDK.ConsoleModel.ConsoleMessage(null, Protocol.Log.LogEntrySource.Network,
                                                                  Protocol.Log.LogEntryLevel.Error, 'XHR 404',
                                                                  {category: Protocol.Log.LogEntryCategory.Xhr4xx}));
      await clock.tickAsync(150);

      assert.isFalse(isVisible);
      assert.strictEqual(updatedCounts.at(-1)?.errors, 0);

      const setting = Common.Settings.Settings.instance().resolve(
          SDK.SDKSettings.consoleShowsFetchAndXhr4xxErrorsSettingDescriptor);
      setting.set(true);
      await clock.tickAsync(150);

      assert.isTrue(isVisible);
      assert.strictEqual(updatedCounts.at(-1)?.errors, 2);

      setting.set(false);
      await clock.tickAsync(150);

      assert.isFalse(isVisible);
      assert.strictEqual(updatedCounts.at(-1)?.errors, 0);

      widget.detach();
      const callCountAfterDetach = viewSpy.callCount;
      setting.set(true);
      await clock.tickAsync(150);
      sinon.assert.callCount(viewSpy, callCountAfterDetach);
    } finally {
      widget?.detach();
      ConsoleCounters.WarningErrorCounter.WarningErrorCounterWidget.instanceForTest = null;
    }
  });

  it('clears the error counter when a worker promise rejection is revoked', async () => {
    void env.universe.issuesManager;
    const clock = sinon.useFakeTimers();
    let isVisible = false;
    const updatedCounts: Array<{errors: number, warnings: number, issues: number}> = [];
    const viewSpy = sinon.spy((input: {errors: number, warnings: number, issues: number}) => {
      updatedCounts.push({errors: input.errors, warnings: input.warnings, issues: input.issues});
    });

    let widget: ConsoleCounters.WarningErrorCounter.WarningErrorCounterWidget|undefined;
    try {
      const frameTarget = createTarget({type: SDK.Target.Type.FRAME});
      const workerTarget = createTarget({parentTarget: frameTarget, type: SDK.Target.Type.Worker});
      const workerConsoleModel = workerTarget.model(SDK.ConsoleModel.ConsoleModel);
      assert.exists(workerConsoleModel);
      const errorsStub = sinon.stub(workerConsoleModel, 'errors').returns(0);

      widget =
          new ConsoleCounters.WarningErrorCounter.WarningErrorCounterWidget(document.createElement('div'), visible => {
            isVisible = visible;
          }, viewSpy);
      renderElementIntoDOM(widget);
      await clock.tickAsync(150);

      assert.isFalse(isVisible);
      assert.strictEqual(updatedCounts.at(-1)?.errors, 0);

      const message = new SDK.ConsoleModel.ConsoleMessage(null, Protocol.Log.LogEntrySource.Javascript,
                                                          Protocol.Log.LogEntryLevel.Error, 'Uncaught (in promise)');
      errorsStub.returns(1);
      workerConsoleModel.dispatchEventToListeners(SDK.ConsoleModel.Events.MessageAdded, message);
      await clock.tickAsync(150);

      assert.isTrue(isVisible);
      assert.strictEqual(updatedCounts.at(-1)?.errors, 1);

      errorsStub.returns(0);
      workerConsoleModel.dispatchEventToListeners(SDK.ConsoleModel.Events.MessageUpdated, message);
      await clock.tickAsync(150);

      assert.isFalse(isVisible);
      assert.strictEqual(updatedCounts.at(-1)?.errors, 0);
    } finally {
      widget?.detach();
      ConsoleCounters.WarningErrorCounter.WarningErrorCounterWidget.instanceForTest = null;
    }
  });
});

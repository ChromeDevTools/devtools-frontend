// Copyright 2023 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import type * as TextUtils from '../../core/text_utils/text_utils.js';
import * as Protocol from '../../generated/protocol.js';
import * as Bindings from '../../models/bindings/bindings.js';
import {doubleRaf, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {createTarget} from '../../testing/EnvironmentHelpers.js';
import {registerNoopActions, setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {activate, getMainFrame, navigate} from '../../testing/ResourceTreeHelpers.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {createViewFunctionStub} from '../../testing/ViewFunctionHelpers.js';
import * as UI from '../../ui/legacy/legacy.js';

import * as Coverage from './coverage.js';

const {urlString} = Platform.DevToolsPath;

const isShowingLandingPage = (view: Coverage.CoverageView.CoverageView) => {
  return Boolean(view.contentElement.querySelector('devtools-widget')?.shadowRoot?.querySelector('.empty-state'));
};

const isShowingResults = (view: Coverage.CoverageView.CoverageView) => {
  return Boolean(view.contentElement.querySelector('.coverage-results .results'));
};

const isShowingPrerenderPage = (view: Coverage.CoverageView.CoverageView) => {
  return Boolean(view.contentElement.querySelector('.prerender-page'));
};

const isShowingBfcachePage = (view: Coverage.CoverageView.CoverageView) => {
  return Boolean(view.contentElement.querySelector('.bfcache-page'));
};

const setupTargetAndModels = () => {
  const target = createTarget();

  Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance();
  Bindings.CSSWorkspaceBinding.CSSWorkspaceBinding.instance();

  const coverageModel = target.model(Coverage.CoverageModel.CoverageModel);
  assert.exists(coverageModel);
  const startSpy = sinon.spy(coverageModel, 'start');
  const stopSpy = sinon.spy(coverageModel, 'stop');

  const cssModel = target.model(SDK.CSSModel.CSSModel);
  assert.exists(cssModel);
  sinon.stub(cssModel.agent, 'invoke_startRuleUsageTracking').resolves({
    getError: () => undefined,
  });
  sinon.stub(cssModel.agent, 'invoke_takeCoverageDelta').resolves({
    coverage: [],
    getError: () => undefined,
    timestamp: 0,
  });
  sinon.stub(cssModel.agent, 'invoke_stopRuleUsageTracking').resolves({
    getError: () => undefined,
    ruleUsage: [],
  });

  const profilerAgent = target.profilerAgent();
  sinon.stub(profilerAgent, 'invoke_startPreciseCoverage').resolves({
    timestamp: 0,
    getError: () => undefined,
  });
  sinon.stub(profilerAgent, 'invoke_stopPreciseCoverage').resolves({
    getError: () => undefined,
  });
  sinon.stub(profilerAgent, 'invoke_takePreciseCoverage').resolves({
    result: [],
    getError: () => undefined,
    timestamp: 0,
  });

  return {startSpy, stopSpy, target};
};

describe('CoverageView', () => {
  setupLocaleHooks();
  setupRuntimeHooks();
  setupGlobalTestUniverseHooks();
  beforeEach(() => {
    registerNoopActions([
      'coverage.clear',
      'coverage.export',
      'coverage.start-with-reload',
      'coverage.toggle-recording',
      'inspector-main.reload',
    ]);
  });

  afterEach(() => {
    Coverage.CoverageView.CoverageView.removeInstance();
  });

  it('dispatches a record/reload action when the button is clicked', async () => {
    const view = Coverage.CoverageView.CoverageView.instance();
    renderElementIntoDOM(view);
    await view.updateComplete;
    assert.isTrue(isShowingLandingPage(view));

    const button = view.contentElement.querySelector('devtools-widget devtools-button');
    assert.exists(button);

    const toggleSpy =
        sinon.spy(UI.ActionRegistry.ActionRegistry.instance().getAction('coverage.toggle-recording'), 'execute');
    const reloadSpy =
        sinon.spy(UI.ActionRegistry.ActionRegistry.instance().getAction('coverage.start-with-reload'), 'execute');

    (button as HTMLElement).onclick?.(new PointerEvent('click'));
    assert.isTrue(toggleSpy.calledOnce || reloadSpy.calledOnce);
  });

  it('checks for a form repost when it reloads the page to start a recording', async () => {
    const {target} = setupTargetAndModels();
    const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
    assert.exists(resourceTreeModel);
    const reloadPage = sinon.stub(resourceTreeModel, 'reloadPage');
    const view = Coverage.CoverageView.CoverageView.instance();
    renderElementIntoDOM(view);
    await view.updateComplete;

    await view.startRecording({reload: true, jsCoveragePerBlock: false});

    sinon.assert.calledOnceWithExactly(reloadPage, undefined, undefined, true);
  });

  it('can handle back/forward cache navigations', async () => {
    const {startSpy, stopSpy, target} = setupTargetAndModels();
    const view = Coverage.CoverageView.CoverageView.instance();
    renderElementIntoDOM(view);
    await view.updateComplete;
    assert.isTrue(isShowingLandingPage(view));
    assert.isFalse(isShowingResults(view));
    assert.isFalse(isShowingPrerenderPage(view));
    assert.isFalse(isShowingBfcachePage(view));
    sinon.assert.notCalled(startSpy);

    await view.startRecording({reload: false, jsCoveragePerBlock: false});
    await doubleRaf();
    assert.isFalse(isShowingLandingPage(view));
    assert.isTrue(isShowingResults(view));
    assert.isFalse(isShowingPrerenderPage(view));
    assert.isFalse(isShowingBfcachePage(view));
    sinon.assert.calledOnce(startSpy);

    navigate(getMainFrame(target), {}, Protocol.Page.NavigationType.BackForwardCacheRestore);
    await view.updateComplete;

    assert.isFalse(isShowingLandingPage(view));
    assert.isFalse(isShowingResults(view));
    assert.isFalse(isShowingPrerenderPage(view));
    assert.isTrue(isShowingBfcachePage(view));
    sinon.assert.calledOnce(startSpy);
    sinon.assert.notCalled(stopSpy);

    navigate(getMainFrame(target));
    await view.updateComplete;
    assert.isFalse(isShowingLandingPage(view));
    assert.isTrue(isShowingResults(view));
    assert.isFalse(isShowingPrerenderPage(view));
    assert.isFalse(isShowingBfcachePage(view));
    sinon.assert.calledOnce(startSpy);
    sinon.assert.notCalled(stopSpy);

    await view.stopRecording();
    view.willHide();
    view.wasShown();
    view.detach();
    Coverage.CoverageView.CoverageView.removeInstance();
  });

  it('can handle prerender activations', async () => {
    const {startSpy, stopSpy} = setupTargetAndModels();
    const view = Coverage.CoverageView.CoverageView.instance();
    await view.updateComplete;
    renderElementIntoDOM(view);
    assert.isTrue(isShowingLandingPage(view));
    assert.isFalse(isShowingResults(view));
    assert.isFalse(isShowingPrerenderPage(view));
    assert.isFalse(isShowingBfcachePage(view));
    sinon.assert.notCalled(startSpy);

    await view.startRecording({reload: false, jsCoveragePerBlock: false});
    await doubleRaf();
    assert.isFalse(isShowingLandingPage(view));
    assert.isTrue(isShowingResults(view));
    assert.isFalse(isShowingPrerenderPage(view));
    assert.isFalse(isShowingBfcachePage(view));
    sinon.assert.calledOnce(startSpy);

    // Create 2nd target for the prerendered frame.
    const {startSpy: startSpy2, stopSpy: stopSpy2, target: target2} = setupTargetAndModels();
    activate(target2);
    await doubleRaf();
    assert.isFalse(isShowingLandingPage(view));
    assert.isFalse(isShowingResults(view));
    assert.isTrue(isShowingPrerenderPage(view));
    assert.isFalse(isShowingBfcachePage(view));
    sinon.assert.calledOnce(startSpy);
    sinon.assert.calledOnce(stopSpy);
    sinon.assert.calledOnce(startSpy2);
    sinon.assert.notCalled(stopSpy2);

    navigate(getMainFrame(target2), {url: 'http://www.example.com/page'});
    await view.updateComplete;
    assert.isFalse(isShowingLandingPage(view));
    assert.isTrue(isShowingResults(view));
    assert.isFalse(isShowingPrerenderPage(view));
    assert.isFalse(isShowingBfcachePage(view));
    sinon.assert.calledOnce(startSpy);
    sinon.assert.calledOnce(stopSpy);
    sinon.assert.calledOnce(startSpy2);
    sinon.assert.notCalled(stopSpy2);

    await view.stopRecording();
    view.willHide();
    view.wasShown();
    view.detach();
    Coverage.CoverageView.CoverageView.removeInstance();
  });

  it('properly applies filter to coverage list view', async () => {
    const {target} = setupTargetAndModels();
    const coverageModel = target.model(Coverage.CoverageModel.CoverageModel);
    assert.exists(coverageModel);

    const jsUrl = urlString`http://example.com/devtools/coverage/resources/coverage.js`;
    const cssUrl = urlString`http://example.com/devtools/coverage/resources/highlight-in-source.css`;
    const htmlUrl = urlString`http://example.com/devtools/coverage/resources/basic-coverage.html`;

    const jsCoverage = new Coverage.CoverageModel.URLCoverageInfo(jsUrl);
    jsCoverage.ensureEntry(null as unknown as TextUtils.ContentProvider.ContentProvider, 568, 0, 0,
                           Coverage.CoverageModel.CoverageType.JAVA_SCRIPT_PER_FUNCTION);
    jsCoverage.addToSizes(411, 0);

    const cssCoverage = new Coverage.CoverageModel.URLCoverageInfo(cssUrl);
    cssCoverage.ensureEntry(null as unknown as TextUtils.ContentProvider.ContentProvider, 209, 0, 0,
                            Coverage.CoverageModel.CoverageType.CSS);
    cssCoverage.addToSizes(67, 0);

    const htmlCoverage = new Coverage.CoverageModel.URLCoverageInfo(htmlUrl);
    htmlCoverage.ensureEntry(null as unknown as TextUtils.ContentProvider.ContentProvider, 51, 0, 0,
                             Coverage.CoverageModel.CoverageType.JAVA_SCRIPT_PER_FUNCTION);
    htmlCoverage.addToSizes(51, 0);

    sinon.stub(coverageModel, 'entries').returns([jsCoverage, cssCoverage, htmlCoverage]);

    const view = Coverage.CoverageView.CoverageView.instance();
    renderElementIntoDOM(view);
    await view.startRecording({reload: false, jsCoveragePerBlock: false});
    coverageModel.dispatchEventToListeners(Coverage.CoverageModel.Events.CoverageUpdated, []);
    await view.updateComplete;

    const resultsWidget = view.contentElement.querySelector('.results');
    assert.exists(resultsWidget);
    const coverageListView =
        UI.Widget.Widget.get(resultsWidget as HTMLElement) as Coverage.CoverageListView.CoverageListView;
    assert.exists(coverageListView);

    const filterInput = view.contentElement.querySelector('devtools-toolbar-input');
    assert.exists(filterInput);

    const setFilter = async (text: string) => {
      filterInput.dispatchEvent(new CustomEvent('change', {detail: text}));
      await view.updateComplete;
    };

    const getItemDetails = (item: Coverage.CoverageListView.CoverageListItem) => ({
      url: item.url,
      size: item.size,
      usedSize: item.usedSize,
      unusedSize: item.unusedSize,
    });

    await setFilter('devtools');
    assert.deepEqual(coverageListView.coverageInfo.map(getItemDetails), [
      {url: jsUrl, size: 568, usedSize: 411, unusedSize: 157},
      {url: cssUrl, size: 209, usedSize: 67, unusedSize: 142},
      {url: htmlUrl, size: 51, usedSize: 51, unusedSize: 0},
    ]);

    await setFilter('CES/COV');
    assert.deepEqual(coverageListView.coverageInfo.map(getItemDetails), [
      {url: jsUrl, size: 568, usedSize: 411, unusedSize: 157},
    ]);

    await setFilter('no pasaran');
    assert.deepEqual(coverageListView.coverageInfo.map(getItemDetails), []);

    await setFilter('');
    assert.deepEqual(coverageListView.coverageInfo.map(getItemDetails), [
      {url: jsUrl, size: 568, usedSize: 411, unusedSize: 157},
      {url: cssUrl, size: 209, usedSize: 67, unusedSize: 142},
      {url: htmlUrl, size: 51, usedSize: 51, unusedSize: 0},
    ]);

    await view.stopRecording();
    view.willHide();
    view.wasShown();
    view.detach();
    Coverage.CoverageView.CoverageView.removeInstance();
  });

  it('migrates coverage-repeated-per-function legacy test', async () => {
    const {target} = setupTargetAndModels();
    const coverageModel = target.model(Coverage.CoverageModel.CoverageModel);
    assert.exists(coverageModel);
    const cssModel = target.model(SDK.CSSModel.CSSModel);
    assert.exists(cssModel);
    const debuggerModel = target.model(SDK.DebuggerModel.DebuggerModel);
    assert.exists(debuggerModel);

    const jsUrl = urlString`http://example.com/devtools/coverage/resources/coverage.js`;
    const cssUrl = urlString`http://example.com/devtools/coverage/resources/highlight-in-source.css`;

    const jsScriptId = '1' as Protocol.Runtime.ScriptId;
    const cssStyleSheetId = '2' as Protocol.DOM.StyleSheetId;

    const mockScript = {
      scriptId: jsScriptId,
      sourceURL: jsUrl,
      contentLength: 568,
      lineOffset: 0,
      columnOffset: 0,
      isContentScript: () => false,
      contentURL: () => jsUrl,
    } as unknown as SDK.Script.Script;

    const mockHeader = {
      styleSheetId: cssStyleSheetId,
      resourceURL: cssUrl,
      contentLength: 209,
      startLine: 0,
      startColumn: 0,
      contentURL: () => cssUrl,
    } as unknown as SDK.CSSStyleSheetHeader.CSSStyleSheetHeader;

    sinon.stub(debuggerModel, 'scriptForId').withArgs(jsScriptId).returns(mockScript);
    sinon.stub(cssModel, 'styleSheetHeaderForId').withArgs(cssStyleSheetId).returns(mockHeader);
    sinon.stub(cssModel, 'getAllStyleSheetHeaders').returns([mockHeader]);

    const takeCoverageDeltaStub = cssModel.agent.invoke_takeCoverageDelta as sinon.SinonStub;
    const profilerAgent = target.profilerAgent();
    const takePreciseCoverageStub = profilerAgent.invoke_takePreciseCoverage as sinon.SinonStub;

    const jsCoverageData1: Protocol.Profiler.ScriptCoverage = {
      scriptId: jsScriptId,
      url: jsUrl,
      functions: [{
        functionName: 'performActions',
        ranges: [{startOffset: 0, endOffset: 411, count: 1}],
        isBlockCoverage: false,
      }],
    };

    const cssCoverageData1: Protocol.CSS.RuleUsage = {
      styleSheetId: cssStyleSheetId,
      startOffset: 0,
      endOffset: 67,
      used: true,
    };

    // In Session 1, both JS and CSS have coverage.
    takePreciseCoverageStub.resolves({
      result: [jsCoverageData1],
      timestamp: 100,
      getError: () => undefined,
    });
    takeCoverageDeltaStub.resolves({
      coverage: [cssCoverageData1],
      timestamp: 100,
      getError: () => undefined,
    });

    const view = Coverage.CoverageView.CoverageView.instance();
    renderElementIntoDOM(view);

    const getItemDetails = (item: Coverage.CoverageListView.CoverageListItem) => ({
      url: item.url,
      size: item.size,
      usedSize: item.usedSize,
      unusedSize: item.unusedSize,
    });

    // Record and verify Session 1.
    await view.startRecording({reload: false, jsCoveragePerBlock: false});
    await view.stopRecording();
    await doubleRaf();

    const resultsWidget1 = view.contentElement.querySelector('.results');
    assert.exists(resultsWidget1);
    const coverageListView1 =
        UI.Widget.Widget.get(resultsWidget1 as HTMLElement) as Coverage.CoverageListView.CoverageListView;
    assert.exists(coverageListView1);

    const sortByUrl = (a: {url: string}, b: {url: string}) => a.url.localeCompare(b.url);

    const actual1 = coverageListView1.coverageInfo.map(getItemDetails).sort(sortByUrl);
    const expected1 = [
      {url: jsUrl, size: 568, usedSize: 411, unusedSize: 157},
      {url: cssUrl, size: 209, usedSize: 67, unusedSize: 142},
    ].sort(sortByUrl);
    assert.deepEqual(actual1, expected1);

    // Set up Session 2: JS coverage is now empty, CSS remains the same.
    takePreciseCoverageStub.resolves({
      result: [],
      timestamp: 200,
      getError: () => undefined,
    });
    takeCoverageDeltaStub.resolves({
      coverage: [cssCoverageData1],
      timestamp: 200,
      getError: () => undefined,
    });

    await view.startRecording({reload: false, jsCoveragePerBlock: false});
    await view.stopRecording();
    await doubleRaf();

    const resultsWidget2 = view.contentElement.querySelector('.results');
    assert.exists(resultsWidget2);
    const coverageListView2 =
        UI.Widget.Widget.get(resultsWidget2 as HTMLElement) as Coverage.CoverageListView.CoverageListView;
    assert.exists(coverageListView2);

    // JS coverage should still be present because it was not reset.
    const actual2 = coverageListView2.coverageInfo.map(getItemDetails).sort(sortByUrl);
    const expected2 = [
      {url: jsUrl, size: 568, usedSize: 411, unusedSize: 157},
      {url: cssUrl, size: 209, usedSize: 67, unusedSize: 142},
    ].sort(sortByUrl);
    assert.deepEqual(actual2, expected2);

    // Clear the coverage and record Session 3.
    view.clear();
    await doubleRaf();

    await view.startRecording({reload: false, jsCoveragePerBlock: false});
    await view.stopRecording();
    await doubleRaf();

    const resultsWidget3 = view.contentElement.querySelector('.results');
    assert.exists(resultsWidget3);
    const coverageListView3 =
        UI.Widget.Widget.get(resultsWidget3 as HTMLElement) as Coverage.CoverageListView.CoverageListView;
    assert.exists(coverageListView3);

    // JS coverage should be gone, only CSS coverage remains.
    const actual3 = coverageListView3.coverageInfo.map(getItemDetails).sort(sortByUrl);
    const expected3 = [
      {url: cssUrl, size: 209, usedSize: 67, unusedSize: 142},
    ].sort(sortByUrl);
    assert.deepEqual(actual3, expected3);

    view.detach();
    Coverage.CoverageView.CoverageView.removeInstance();
  });

  it('does not accumulate SourceMapResolved listeners across multiple recording sessions', async () => {
    const {target} = setupTargetAndModels();
    const coverageModel = target.model(Coverage.CoverageModel.CoverageModel);
    assert.exists(coverageModel);

    const view = Coverage.CoverageView.CoverageView.instance();
    renderElementIntoDOM(view);

    await view.startRecording({reload: false, jsCoveragePerBlock: false});
    await view.stopRecording();
    await view.startRecording({reload: false, jsCoveragePerBlock: false});

    assert.strictEqual(coverageModel.listeners?.get(Coverage.CoverageModel.Events.SourceMapResolved)?.size ?? 0, 1);

    await view.stopRecording();
    view.detach();
    Coverage.CoverageView.CoverageView.removeInstance();
  });

  it('migrates SourceMapResolved listener on primary target switch', async () => {
    const {target} = setupTargetAndModels();
    const coverageModel = target.model(Coverage.CoverageModel.CoverageModel);
    assert.exists(coverageModel);

    const view = Coverage.CoverageView.CoverageView.instance();
    renderElementIntoDOM(view);
    await view.startRecording({reload: false, jsCoveragePerBlock: false});

    const {target: target2} = setupTargetAndModels();
    const coverageModel2 = target2.model(Coverage.CoverageModel.CoverageModel);
    assert.exists(coverageModel2);
    activate(target2);
    await doubleRaf();

    assert.strictEqual(coverageModel.listeners?.get(Coverage.CoverageModel.Events.SourceMapResolved)?.size ?? 0, 0);
    assert.strictEqual(coverageModel2.listeners?.get(Coverage.CoverageModel.Events.SourceMapResolved)?.size ?? 0, 1);

    await view.stopRecording();
    view.detach();
    Coverage.CoverageView.CoverageView.removeInstance();
  });

  it('disposes the previous CoverageDecorationManager when switching models on activation', async () => {
    setupTargetAndModels();
    const disposeSpy = sinon.spy(Coverage.CoverageDecorationManager.CoverageDecorationManager.prototype, 'dispose');

    const view = Coverage.CoverageView.CoverageView.instance();
    renderElementIntoDOM(view);
    await view.startRecording({reload: false, jsCoveragePerBlock: false});
    sinon.assert.notCalled(disposeSpy);

    const {target: target2} = setupTargetAndModels();
    activate(target2);
    await doubleRaf();

    sinon.assert.calledOnce(disposeSpy);

    await view.stopRecording();
    view.detach();
    Coverage.CoverageView.CoverageView.removeInstance();
  });

  it('keeps the landing page state when clear() is called before recording', async () => {
    const viewFunction = createViewFunctionStub(Coverage.CoverageView.CoverageView);
    const view = new Coverage.CoverageView.CoverageView(viewFunction);
    await view.updateComplete;

    const initialInput = viewFunction.input;
    assert.isNull(view.model);
    assert.isFalse(initialInput.supportsRecordOnReload);
    assert.isNull(initialInput.coverageInfo);
    assert.isNull(initialInput.needsReload);
    assert.strictEqual(initialInput.statusMessage, '');

    view.clear();
    await view.updateComplete;

    const clearedInput = viewFunction.input;
    assert.isNull(view.model);
    assert.isNull(clearedInput.coverageInfo);
    assert.isNull(clearedInput.needsReload);
    assert.strictEqual(clearedInput.statusMessage, '');
  });

  it('resets model entries, view input, status message, export action, and decoration manager on clear', async () => {
    const {target} = setupTargetAndModels();
    const coverageModel = target.model(Coverage.CoverageModel.CoverageModel);
    const cssModel = target.model(SDK.CSSModel.CSSModel);
    const debuggerModel = target.model(SDK.DebuggerModel.DebuggerModel);
    assert.exists(coverageModel);
    assert.exists(cssModel);
    assert.exists(debuggerModel);

    const viewFunction = createViewFunctionStub(Coverage.CoverageView.CoverageView);
    const view = new Coverage.CoverageView.CoverageView(viewFunction);
    await view.updateComplete;
    const initialInput = viewFunction.input;
    assert.isTrue(initialInput.supportsRecordOnReload);
    assert.isNull(initialInput.coverageInfo);

    const jsUrl = urlString`http://example.com/devtools/coverage/resources/coverage.js`;
    const cssUrl = urlString`http://example.com/devtools/coverage/resources/highlight-in-source.css`;
    const jsScriptId = '1' as Protocol.Runtime.ScriptId;
    const cssStyleSheetId = '2' as Protocol.DOM.StyleSheetId;
    const stubScript = sinon.createStubInstance(SDK.Script.Script);
    stubScript.scriptId = jsScriptId;
    stubScript.sourceURL = jsUrl;
    stubScript.contentLength = 568;
    stubScript.lineOffset = 0;
    stubScript.columnOffset = 0;
    stubScript.contentURL.returns(jsUrl);
    stubScript.isContentScript.returns(false);
    const cssStyleSheetHeader = new SDK.CSSStyleSheetHeader.CSSStyleSheetHeader(cssModel, {
      styleSheetId: cssStyleSheetId,
      frameId: 'frame' as Protocol.Page.FrameId,
      sourceURL: cssUrl,
      origin: Protocol.CSS.StyleSheetOrigin.Regular,
      title: '',
      disabled: false,
      isInline: false,
      isMutable: false,
      isConstructed: false,
      loadingFailed: false,
      startLine: 0,
      startColumn: 0,
      length: 209,
      endLine: 23,
      endColumn: 1,
    });
    sinon.stub(debuggerModel, 'scriptForId').withArgs(jsScriptId).returns(stubScript);
    sinon.stub(cssModel, 'styleSheetHeaderForId').withArgs(cssStyleSheetId).returns(cssStyleSheetHeader);
    sinon.stub(cssModel, 'getAllStyleSheetHeaders').returns([cssStyleSheetHeader]);

    const profilerAgent = target.profilerAgent();
    (profilerAgent.invoke_takePreciseCoverage as sinon.SinonStub).resolves({
      result: [{
        scriptId: jsScriptId,
        url: jsUrl,
        functions: [
          {functionName: '', ranges: [{startOffset: 0, endOffset: 568, count: 1}], isBlockCoverage: true},
          {functionName: 'unused', ranges: [{startOffset: 360, endOffset: 568, count: 0}], isBlockCoverage: true},
        ],
      }],
      timestamp: 100,
      getError: () => undefined,
    });
    (cssModel.agent.invoke_takeCoverageDelta as sinon.SinonStub).resolves({
      coverage: [{styleSheetId: cssStyleSheetId, startOffset: 0, endOffset: 67, used: true}],
      timestamp: 100,
      getError: () => undefined,
    });

    const disposeSpy = sinon.spy(Coverage.CoverageDecorationManager.CoverageDecorationManager.prototype, 'dispose');
    const exportAction = UI.ActionRegistry.ActionRegistry.instance().getAction('coverage.export');

    await view.startRecording({reload: false, jsCoveragePerBlock: true});
    await view.stopRecording();
    await view.updateComplete;

    const recordedInput = viewFunction.input;
    assert.strictEqual(view.model, coverageModel);
    assert.lengthOf(coverageModel.entries(), 2);
    assert.isTrue(exportAction.enabled());
    assert.isFalse(recordedInput.recording);
    assert.isNull(recordedInput.needsReload);
    assert.strictEqual(
        recordedInput.statusMessage,
        '427\u00a0B of 777\u00a0B (55%) used so far, 350\u00a0B unused',
    );
    assert.deepEqual(
        recordedInput.coverageInfo?.map(item => ({
                                          url: item.url,
                                          type: item.type,
                                          usedSize: item.usedSize,
                                          unusedSize: item.unusedSize,
                                        })),
        [
          {
            url: cssUrl,
            type: Coverage.CoverageModel.CoverageType.CSS,
            usedSize: 67,
            unusedSize: 142,
          },
          {
            url: jsUrl,
            type: Coverage.CoverageModel.CoverageType.JAVA_SCRIPT,
            usedSize: 360,
            unusedSize: 208,
          },
        ],
    );
    sinon.assert.notCalled(disposeSpy);

    const coverageReset = coverageModel.once(Coverage.CoverageModel.Events.CoverageReset);
    view.clear();
    await Promise.all([coverageReset, view.updateComplete]);

    const clearedInput = viewFunction.input;
    assert.isEmpty(coverageModel.entries());
    sinon.assert.calledOnce(disposeSpy);
    assert.isNull(clearedInput.coverageInfo);
    assert.isNull(clearedInput.needsReload);
    assert.strictEqual(clearedInput.statusMessage, '');
    assert.isFalse(exportAction.enabled());
    assert.isTrue(clearedInput.supportsRecordOnReload);
  });

  it('resets model and view on PrimaryPageChanged and updates view on stopRecording', async () => {
    const {target} = setupTargetAndModels();
    const coverageModel = target.model(Coverage.CoverageModel.CoverageModel);
    const cssModel = target.model(SDK.CSSModel.CSSModel);
    const debuggerModel = target.model(SDK.DebuggerModel.DebuggerModel);
    assert.exists(coverageModel);
    assert.exists(cssModel);
    assert.exists(debuggerModel);

    const viewFunction = createViewFunctionStub(Coverage.CoverageView.CoverageView);
    const view = new Coverage.CoverageView.CoverageView(viewFunction);
    await view.updateComplete;

    const jsUrl = urlString`http://example.com/devtools/coverage/resources/coverage.js`;
    const cssUrl = urlString`http://example.com/devtools/coverage/resources/highlight-in-source.css`;
    const jsScriptId = '1' as Protocol.Runtime.ScriptId;
    const cssStyleSheetId = '2' as Protocol.DOM.StyleSheetId;
    const stubScript = sinon.createStubInstance(SDK.Script.Script);
    stubScript.scriptId = jsScriptId;
    stubScript.sourceURL = jsUrl;
    stubScript.contentLength = 568;
    stubScript.lineOffset = 0;
    stubScript.columnOffset = 0;
    stubScript.contentURL.returns(jsUrl);
    stubScript.isContentScript.returns(false);
    const cssStyleSheetHeader = new SDK.CSSStyleSheetHeader.CSSStyleSheetHeader(cssModel, {
      styleSheetId: cssStyleSheetId,
      frameId: 'frame' as Protocol.Page.FrameId,
      sourceURL: cssUrl,
      origin: Protocol.CSS.StyleSheetOrigin.Regular,
      title: '',
      disabled: false,
      isInline: false,
      isMutable: false,
      isConstructed: false,
      loadingFailed: false,
      startLine: 0,
      startColumn: 0,
      length: 209,
      endLine: 23,
      endColumn: 1,
    });
    sinon.stub(debuggerModel, 'scriptForId').withArgs(jsScriptId).returns(stubScript);
    sinon.stub(cssModel, 'styleSheetHeaderForId').withArgs(cssStyleSheetId).returns(cssStyleSheetHeader);
    sinon.stub(cssModel, 'getAllStyleSheetHeaders').returns([cssStyleSheetHeader]);

    const takePreciseCoverageStub = target.profilerAgent().invoke_takePreciseCoverage as sinon.SinonStub;
    const takeCoverageDeltaStub = cssModel.agent.invoke_takeCoverageDelta as sinon.SinonStub;
    takeCoverageDeltaStub.resolves({
      coverage: [{styleSheetId: cssStyleSheetId, startOffset: 0, endOffset: 67, used: true}],
      timestamp: 100,
      getError: () => undefined,
    });

    const toggleAction = UI.ActionRegistry.ActionRegistry.instance().getAction('coverage.toggle-recording');
    const clearAction = UI.ActionRegistry.ActionRegistry.instance().getAction('coverage.clear');
    const exportAction = UI.ActionRegistry.ActionRegistry.instance().getAction('coverage.export');

    sinon.useFakeTimers({toFake: ['setTimeout', 'clearTimeout']});
    const firstPoll = coverageModel.once(Coverage.CoverageModel.Events.CoverageUpdated);
    await view.startRecording({reload: false, jsCoveragePerBlock: true});
    await firstPoll;
    await view.updateComplete;

    const beforeReloadInput = viewFunction.input;
    assert.strictEqual(beforeReloadInput.statusMessage, '67\u00a0B of 209\u00a0B (32%) used so far, 142\u00a0B unused');
    assert.deepEqual(
        beforeReloadInput.coverageInfo?.map(item => ({
                                              url: item.url,
                                              type: item.type,
                                              usedSize: item.usedSize,
                                              unusedSize: item.unusedSize,
                                              size: item.size,
                                            })),
        [{url: cssUrl, type: Coverage.CoverageModel.CoverageType.CSS, usedSize: 67, unusedSize: 142, size: 209}]);
    assert.isTrue(toggleAction.toggled());
    assert.isFalse(clearAction.enabled());
    assert.isTrue(exportAction.enabled());

    const resetEvent = coverageModel.once(Coverage.CoverageModel.Events.CoverageReset);
    navigate(getMainFrame(target));
    await Promise.all([resetEvent, view.updateComplete]);
    assert.isEmpty(coverageModel.entries());
    assert.deepEqual(viewFunction.input.coverageInfo, []);
    assert.isNull(viewFunction.input.needsReload);

    takePreciseCoverageStub.resolves({
      result: [{
        scriptId: jsScriptId,
        url: jsUrl,
        functions: [
          {functionName: '', ranges: [{startOffset: 0, endOffset: 568, count: 1}], isBlockCoverage: true},
          {functionName: 'unused', ranges: [{startOffset: 360, endOffset: 568, count: 0}], isBlockCoverage: true},
        ],
      }],
      timestamp: 200,
      getError: () => undefined,
    });

    await view.stopRecording();
    await view.updateComplete;

    const afterReloadInput = viewFunction.input;
    assert.isFalse(afterReloadInput.recording);
    assert.strictEqual(afterReloadInput.statusMessage, '427\u00a0B of 777\u00a0B (55%) used so far, 350\u00a0B unused');
    assert.deepEqual(
        afterReloadInput.coverageInfo?.map(item => ({
                                             url: item.url,
                                             type: item.type,
                                             usedSize: item.usedSize,
                                             unusedSize: item.unusedSize,
                                             size: item.size,
                                           })),
        [
          {url: cssUrl, type: Coverage.CoverageModel.CoverageType.CSS, usedSize: 67, unusedSize: 142, size: 209},
          {
            url: jsUrl,
            type: Coverage.CoverageModel.CoverageType.JAVA_SCRIPT,
            usedSize: 360,
            unusedSize: 208,
            size: 568,
          },
        ]);
    assert.isFalse(toggleAction.toggled());
    assert.isTrue(clearAction.enabled());
    assert.isTrue(exportAction.enabled());
  });
});

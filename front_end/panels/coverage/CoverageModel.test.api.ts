// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';

import {describe, type InspectedPage, it, type State} from '../../../test/api/mocha-interface.js';
import * as Common from '../../core/common/common.js';
import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import type * as Bindings from '../../models/bindings/bindings.js';

// Avoid importing './coverage.js' (which drags in UI views and DOM globals in Node.js).
// eslint-disable-next-line @devtools/es-modules-import
import {CoverageModel, CoverageType, type EntryForExport, Events} from './CoverageModel.js';

const {urlString} = Platform.DevToolsPath;

const COVERAGE_JS_SOURCE = `function outer(index) {

  function inner1(a) {
    return a + 1;
  }

  function inner2(a) {
    return a + 2;
  }

  function inner3(a) { return a + 3; } function inner4(a) { return a + 4; } function inner5(a) { return a + 5; }

  if (index === 7) {
    console.error('This will never happen!');
  }

  // Make sure these are not collected.
  if (!self.__funcs)
    self.__funcs = [inner1, inner2, inner3, inner4, inner5];
  return self.__funcs[index];
}

function performActions() {
  return outer(1)(0) + outer(3)(0);
} function outer2() {
  return outer(0)(0);
}
`;

const HIGHLIGHT_CSS_SOURCE = `body {
    background-color: lightblue;
}

.class {
    color: red;
}

.class2 {
    color:green;
    font-style: italic;
}

#id {
    color: blue
}

notUsed {
    color: black
}

notUsed2 {
    color: white
}`;

const EVAL_SCRIPT_URL = urlString`test://evaluations/0/coverage-export.js`;
const EVAL_EXPRESSION = `performActions()//# sourceURL=${EVAL_SCRIPT_URL}`;

function waitForNextScript(debuggerModel: SDK.DebuggerModel.DebuggerModel, urlSuffix: string): Promise<void> {
  return new Promise<void>(resolve => {
    const onParsed = (event: Common.EventTarget.EventTargetEvent<SDK.Script.Script>): void => {
      if (event.data.sourceURL.endsWith(urlSuffix)) {
        debuggerModel.removeEventListener(SDK.DebuggerModel.Events.ParsedScriptSource, onParsed);
        resolve();
      }
    };
    debuggerModel.addEventListener(SDK.DebuggerModel.Events.ParsedScriptSource, onParsed);
  });
}

async function waitForScript(debuggerModel: SDK.DebuggerModel.DebuggerModel, urlSuffix: string): Promise<void> {
  if (debuggerModel.scripts().some(script => script.sourceURL.endsWith(urlSuffix))) {
    return;
  }
  await waitForNextScript(debuggerModel, urlSuffix);
}

function waitForNextStyleSheet(cssModel: SDK.CSSModel.CSSModel, urlSuffix: string): Promise<void> {
  return new Promise<void>(resolve => {
    const onAdded = (event: Common.EventTarget.EventTargetEvent<SDK.CSSStyleSheetHeader.CSSStyleSheetHeader>): void => {
      if (event.data.sourceURL.endsWith(urlSuffix)) {
        cssModel.removeEventListener(SDK.CSSModel.Events.StyleSheetAdded, onAdded);
        resolve();
      }
    };
    cssModel.addEventListener(SDK.CSSModel.Events.StyleSheetAdded, onAdded);
  });
}

async function waitForStyleSheet(cssModel: SDK.CSSModel.CSSModel, urlSuffix: string): Promise<void> {
  if (cssModel.styleSheetHeaders().some(header => header.sourceURL.endsWith(urlSuffix))) {
    return;
  }
  await waitForNextStyleSheet(cssModel, urlSuffix);
}

async function verifySuspendedCoverageSessions(
    {inspectedPage, universe}: State,
    jsCoveragePerBlock: boolean,
    expectedJsCoverage: {type: CoverageType, usedSize: number, unusedSize: number, size: number},
    ): Promise<void> {
  const primaryTarget = universe.targetManager.primaryPageTarget();
  assert.exists(primaryTarget);
  const debuggerModel = primaryTarget.model(SDK.DebuggerModel.DebuggerModel);
  const cssModel = primaryTarget.model(SDK.CSSModel.CSSModel);
  const runtimeModel = primaryTarget.model(SDK.RuntimeModel.RuntimeModel);
  const coverageModel = primaryTarget.model(CoverageModel);
  assert.exists(debuggerModel);
  assert.exists(cssModel);
  assert.exists(runtimeModel);
  assert.exists(coverageModel);

  if (!runtimeModel.defaultExecutionContext()) {
    await runtimeModel.once(SDK.RuntimeModel.Events.ExecutionContextCreated);
  }
  const executionContext = runtimeModel.defaultExecutionContext();
  assert.exists(executionContext);

  const evaluate = async(expression: string, awaitPromise = false): Promise<void> => {
    const result = await executionContext.evaluate({
      expression,
      objectGroup: 'test',
      includeCommandLineAPI: false,
      silent: false,
      returnByValue: true,
      generatePreview: false,
    },
                                                   /* userGesture= */ false, awaitPromise);
    assert.notProperty(result, 'error');
    if ('exceptionDetails' in result) {
      assert.isUndefined(result.exceptionDetails);
    }
  };

  const resourcesPath = `${inspectedPage.getResourcesPath()}/coverage`;
  const coverageJsUrl = urlString`${resourcesPath}/coverage.js`;
  const highlightCssUrl = urlString`${resourcesPath}/highlight-in-source.css`;

  const highlightCssLoaded = waitForStyleSheet(cssModel, '/coverage/highlight-in-source.css');
  await evaluate(`new Promise((resolve, reject) => {
    document.body.innerHTML = '<p class="class">\\n</p>';
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'coverage/highlight-in-source.css';
    link.onload = () => resolve();
    link.onerror = () => reject(new Error('Failed to load stylesheet'));
    document.head.appendChild(link);
  })`,
                 true);
  await highlightCssLoaded;

  const getSummary = () => coverageModel.entries()
                               .map(entry => ({
                                      url: entry.url(),
                                      type: entry.type(),
                                      usedSize: entry.usedSize(),
                                      unusedSize: entry.unusedSize(),
                                      size: entry.size(),
                                    }))
                               .sort((a, b) => a.url.localeCompare(b.url));

  // Session 1: inject script and run code while CoverageModel is suspended.
  assert.isTrue(await coverageModel.start(jsCoveragePerBlock));
  await coverageModel.startPolling();
  await coverageModel.preSuspendModel();
  await coverageModel.suspendModel();

  const coverageScriptLoaded = waitForScript(debuggerModel, '/coverage/coverage.js');
  await evaluate(`new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'coverage/coverage.js';
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load script'));
    document.head.appendChild(script);
  })`,
                 true);
  await coverageScriptLoaded;
  await evaluate('performActions()');

  // Script coverage must not be added to entries before the model resumes.
  assert.isNull(coverageModel.getCoverageForUrl(coverageJsUrl));

  await coverageModel.resumeModel();
  await coverageModel.postResumeModel();
  // Resuming restarts polling and immediately processes coverage gathered while suspended.
  assert.exists(coverageModel.getCoverageForUrl(coverageJsUrl));

  await coverageModel.stop();

  const expectedInitial = [
    {url: coverageJsUrl, ...expectedJsCoverage},
    {
      url: highlightCssUrl,
      type: CoverageType.CSS,
      usedSize: 67,
      unusedSize: 142,
      size: 209,
    },
  ].sort((a, b) => a.url.localeCompare(b.url));
  assert.deepEqual(getSummary(), expectedInitial);

  // Session 2: second session with suspend/resume preserves previous JS coverage.
  assert.isTrue(await coverageModel.start(jsCoveragePerBlock));
  await coverageModel.startPolling();
  await coverageModel.preSuspendModel();
  await coverageModel.suspendModel();
  await coverageModel.resumeModel();
  await coverageModel.postResumeModel();
  await coverageModel.stop();
  assert.deepEqual(getSummary(), expectedInitial);

  // Suspend/resume while stopped, then reset, then run Session 3.
  await coverageModel.preSuspendModel();
  await coverageModel.suspendModel();
  await coverageModel.resumeModel();
  await coverageModel.postResumeModel();

  const coverageReset = coverageModel.once(Events.CoverageReset);
  coverageModel.reset();
  await coverageReset;
  assert.isEmpty(coverageModel.entries());

  assert.isTrue(await coverageModel.start(jsCoveragePerBlock));
  await coverageModel.startPolling();
  await evaluate('performActions()');
  await coverageModel.stop();

  assert.deepEqual(getSummary(), [
    {
      url: highlightCssUrl,
      type: CoverageType.CSS,
      usedSize: 67,
      unusedSize: 142,
      size: 209,
    },
  ]);
}

describe('CoverageModel API Test', () => {
  it('exports coverage report format and used ranges', async ({inspectedPage, universe}) => {
    const primaryTarget = universe.targetManager.primaryPageTarget();
    assert.exists(primaryTarget);
    const debuggerModel = primaryTarget.model(SDK.DebuggerModel.DebuggerModel);
    const cssModel = primaryTarget.model(SDK.CSSModel.CSSModel);
    const runtimeModel = primaryTarget.model(SDK.RuntimeModel.RuntimeModel);
    assert.exists(debuggerModel);
    assert.exists(cssModel);
    assert.exists(runtimeModel);

    const coverageScriptLoaded = waitForScript(debuggerModel, '/coverage/coverage.js');
    const highlightCssLoaded = waitForStyleSheet(cssModel, '/coverage/highlight-in-source.css');
    await inspectedPage.goToResource('coverage/basic-coverage.html');
    await Promise.all([coverageScriptLoaded, highlightCssLoaded]);
    if (!runtimeModel.defaultExecutionContext()) {
      await runtimeModel.once(SDK.RuntimeModel.Events.ExecutionContextCreated);
    }

    const coverageModel = primaryTarget.model(CoverageModel);
    assert.exists(coverageModel);
    assert.isTrue(await coverageModel.start(/* jsCoveragePerBlock= */ true));
    await coverageModel.startPolling();

    const executionContext = runtimeModel.defaultExecutionContext();
    assert.exists(executionContext);
    const evalResult = await executionContext.evaluate({
      expression: EVAL_EXPRESSION,
      objectGroup: 'test',
      includeCommandLineAPI: false,
      silent: false,
      returnByValue: true,
      generatePreview: false,
    },
                                                       /* userGesture= */ false,
                                                       /* awaitPromise= */ false);
    assert.notProperty(evalResult, 'error');
    if ('exceptionDetails' in evalResult) {
      assert.isUndefined(evalResult.exceptionDetails);
    }

    await coverageModel.stopPolling();
    await coverageModel.stop();

    const outputStream = new Common.StringOutputStream.StringOutputStream();
    await coverageModel.exportReport(outputStream as unknown as Bindings.FileUtils.FileOutputStream);

    const report = JSON.parse(outputStream.data()) as EntryForExport[];
    const resourcesPath = `${inspectedPage.getResourcesPath()}/coverage`;
    const coverageJsUrl = urlString`${resourcesPath}/coverage.js`;
    const highlightCssUrl = urlString`${resourcesPath}/highlight-in-source.css`;

    assert.deepEqual(report, [
      {
        url: coverageJsUrl,
        ranges: [
          {start: 0, end: 27},
          {start: 69, end: 119},
          {start: 155, end: 193},
          {start: 229, end: 250},
          {start: 301, end: 456},
          {start: 458, end: 523},
        ],
        text: COVERAGE_JS_SOURCE,
      },
      {
        url: highlightCssUrl,
        ranges: [
          {start: 0, end: 41},
          {start: 43, end: 69},
        ],
        text: HIGHLIGHT_CSS_SOURCE,
      },
      {
        url: EVAL_SCRIPT_URL,
        ranges: [{start: 0, end: EVAL_EXPRESSION.length}],
        text: EVAL_EXPRESSION,
      },
    ]);

    const formattedUsage =
        report.map(entry => ({
                     url: entry.url,
                     usedTexts: entry.ranges.map(range => (entry.text ?? '').substring(range.start, range.end).trim()),
                   }));
    assert.deepEqual(formattedUsage, [
      {
        url: coverageJsUrl,
        usedTexts: [
          'function outer(index) {',
          'function inner2(a) {\n    return a + 2;\n  }',
          'function inner4(a) { return a + 4; }',
          'if (index === 7)',
          '// Make sure these are not collected.\n  if (!self.__funcs)\n' +
              '    self.__funcs = [inner1, inner2, inner3, inner4, inner5];\n' +
              '  return self.__funcs[index];\n}',
          'function performActions() {\n  return outer(1)(0) + outer(3)(0);\n}',
        ],
      },
      {
        url: highlightCssUrl,
        usedTexts: [
          'body {\n    background-color: lightblue;\n}',
          '.class {\n    color: red;\n}',
        ],
      },
      {
        url: EVAL_SCRIPT_URL,
        usedTexts: [EVAL_EXPRESSION],
      },
    ]);
  });

  it('preserves and clears coverage across model suspension and multiple sessions', async state => {
    await verifySuspendedCoverageSessions(state, /* jsCoveragePerBlock= */ true, {
      type: CoverageType.JAVA_SCRIPT,
      usedSize: 360,
      unusedSize: 208,
      size: 568,
    });
  });

  async function verifyCoverageAcrossReload(
      inspectedPage: InspectedPage,
      primaryTarget: SDK.Target.Target|null,
      jsCoveragePerBlock: boolean,
      expectedJsType: CoverageType,
      expectedCoverageJs: {usedSize: number, unusedSize: number, size: number},
      ): Promise<void> {
    assert.exists(primaryTarget);
    const debuggerModel = primaryTarget.model(SDK.DebuggerModel.DebuggerModel);
    const cssModel = primaryTarget.model(SDK.CSSModel.CSSModel);
    const runtimeModel = primaryTarget.model(SDK.RuntimeModel.RuntimeModel);
    const resourceTreeModel = primaryTarget.model(SDK.ResourceTreeModel.ResourceTreeModel);
    const coverageModel = primaryTarget.model(CoverageModel);
    assert.exists(debuggerModel);
    assert.exists(cssModel);
    assert.exists(runtimeModel);
    assert.exists(resourceTreeModel);
    assert.exists(coverageModel);

    const evaluate = async(executionContext: SDK.RuntimeModel.ExecutionContext, expression: string): Promise<void> => {
      const result = await executionContext.evaluate({
        expression,
        objectGroup: 'test',
        includeCommandLineAPI: false,
        silent: false,
        returnByValue: true,
        generatePreview: false,
      },
                                                     /* userGesture= */ false, /* awaitPromise= */ false);
      assert.notProperty(result, 'error');
      if ('exceptionDetails' in result) {
        assert.isUndefined(result.exceptionDetails);
      }
    };

    const getSummary = () => coverageModel.entries()
                                 .filter(entry => entry.url() !== 'pptr:internal')
                                 .map(entry => ({
                                        url: entry.url(),
                                        type: entry.type(),
                                        usedSize: entry.usedSize(),
                                        unusedSize: entry.unusedSize(),
                                        size: entry.size(),
                                      }))
                                 .sort((a, b) => a.url.localeCompare(b.url));

    const resourcesPath = `${inspectedPage.getResourcesPath()}/coverage`;
    const basicHtmlUrl = urlString`${`${resourcesPath}/basic-coverage.html`}`;
    const coverageJsUrl = urlString`${`${resourcesPath}/coverage.js`}`;
    const highlightCssUrl = urlString`${`${resourcesPath}/highlight-in-source.css`}`;

    const initialScriptLoaded = waitForScript(debuggerModel, '/coverage/coverage.js');
    const initialCssLoaded = waitForStyleSheet(cssModel, '/coverage/highlight-in-source.css');
    await inspectedPage.goToResource('coverage/basic-coverage.html');
    await Promise.all([initialScriptLoaded, initialCssLoaded]);
    if (!runtimeModel.defaultExecutionContext()) {
      await runtimeModel.once(SDK.RuntimeModel.Events.ExecutionContextCreated);
    }
    const initialContext = runtimeModel.defaultExecutionContext();
    assert.exists(initialContext);
    await evaluate(initialContext, 'performActions()');

    assert.isTrue(await coverageModel.start(jsCoveragePerBlock));
    const firstPoll = coverageModel.once(Events.CoverageUpdated);
    await coverageModel.startPolling();
    await firstPoll;

    assert.deepEqual(getSummary(), [
      {
        url: highlightCssUrl,
        type: CoverageType.CSS,
        usedSize: 67,
        unusedSize: 142,
        size: 209,
      },
    ]);

    const reloadPrimaryPage = resourceTreeModel.once(SDK.ResourceTreeModel.Events.PrimaryPageChanged);
    const reloadLoad = resourceTreeModel.once(SDK.ResourceTreeModel.Events.Load);
    const reloadScriptLoaded = waitForNextScript(debuggerModel, '/coverage/coverage.js');
    const reloadCssLoaded = waitForNextStyleSheet(cssModel, '/coverage/highlight-in-source.css');
    const reloadContextCreated = new Promise<void>(resolve => {
      const onCreated = (event: Common.EventTarget.EventTargetEvent<SDK.RuntimeModel.ExecutionContext>): void => {
        if (event.data.isDefault) {
          runtimeModel.removeEventListener(SDK.RuntimeModel.Events.ExecutionContextCreated, onCreated);
          resolve();
        }
      };
      runtimeModel.addEventListener(SDK.RuntimeModel.Events.ExecutionContextCreated, onCreated);
    });
    let coverageReset: Promise<void>|undefined;
    const onPrimaryPageChanged = (): void => {
      coverageReset = coverageModel.once(Events.CoverageReset);
      coverageModel.reset();
      void coverageModel.startPolling();
    };
    resourceTreeModel.addEventListener(SDK.ResourceTreeModel.Events.PrimaryPageChanged, onPrimaryPageChanged);
    try {
      resourceTreeModel.reloadPage();
      await Promise.all([reloadPrimaryPage, reloadScriptLoaded, reloadCssLoaded, reloadLoad, reloadContextCreated]);
      assert.exists(coverageReset);
      await coverageReset;
    } finally {
      resourceTreeModel.removeEventListener(SDK.ResourceTreeModel.Events.PrimaryPageChanged, onPrimaryPageChanged);
    }

    const reloadedContext = runtimeModel.defaultExecutionContext();
    assert.exists(reloadedContext);
    await evaluate(reloadedContext, 'performActions()');
    await coverageModel.stop();

    assert.deepEqual(getSummary(), [
      {
        url: basicHtmlUrl,
        type: expectedJsType,
        usedSize: 51,
        unusedSize: 0,
        size: 51,
      },
      {
        url: coverageJsUrl,
        type: expectedJsType,
        ...expectedCoverageJs,
      },
      {
        url: highlightCssUrl,
        type: CoverageType.CSS,
        usedSize: 67,
        unusedSize: 142,
        size: 209,
      },
    ]);
  }

  it('reports per-block JS and CSS coverage before and after page reload', async ({inspectedPage, universe}) => {
    await verifyCoverageAcrossReload(
        inspectedPage,
        universe.targetManager.primaryPageTarget(),
        /* jsCoveragePerBlock= */ true,
        CoverageType.JAVA_SCRIPT,
        {usedSize: 360, unusedSize: 208, size: 568},
    );
  });

  it('reports per-function JS and CSS coverage before and after page reload', async ({inspectedPage, universe}) => {
    await verifyCoverageAcrossReload(
        inspectedPage,
        universe.targetManager.primaryPageTarget(),
        /* jsCoveragePerBlock= */ false,
        CoverageType.JAVA_SCRIPT | CoverageType.JAVA_SCRIPT_PER_FUNCTION,
        {usedSize: 411, unusedSize: 157, size: 568},
    );
  });

  it('preserves and clears per-function coverage across model suspension and multiple sessions', async state => {
    await verifySuspendedCoverageSessions(state, /* jsCoveragePerBlock= */ false, {
      type: CoverageType.JAVA_SCRIPT | CoverageType.JAVA_SCRIPT_PER_FUNCTION,
      usedSize: 411,
      unusedSize: 157,
      size: 568,
    });
  });
});

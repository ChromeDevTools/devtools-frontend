// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';

import {describe, it} from '../../../test/api/mocha-interface.js';
import * as Common from '../../core/common/common.js';
import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as TextUtils from '../../core/text_utils/text_utils.js';
import * as Protocol from '../../generated/protocol.js';
import * as Workspace from '../workspace/workspace.js';

import * as Breakpoints from './breakpoints.js';

const {urlString} = Platform.DevToolsPath;

const EXPECTED_INLINE_MODULE_HTML = [
  '<!DOCTYPE html>',
  '<html>',
  '<head>',
  '<script type="module">',
  'function f4()',
  '{',
  '    return 0;',
  '}',
  'f4();',
  '</script>',
  '</head>',
  '</html>',
  '',
].join('\n');

function waitForEvent<Events, K extends keyof Events, T>(
    eventTarget: Common.EventTarget.EventTarget<Events>,
    eventType: K,
    predicate: (data: Events[K]) => T | null,
    cleanups?: Array<() => void>,
    ): {promise: Promise<T>, cancel: () => void} {
  const {promise, resolve} = Promise.withResolvers<T>();
  const descriptor = eventTarget.addEventListener(eventType, ({data}) => {
    const value = predicate(data);
    if (value !== null) {
      eventTarget.removeEventListener(descriptor.eventType, descriptor.listener);
      resolve(value);
    }
  });
  const cancel = (): void => {
    eventTarget.removeEventListener(descriptor.eventType, descriptor.listener);
  };
  cleanups?.push(cancel);
  return {promise, cancel};
}

function waitForMatchingEvent<Events, K extends keyof Events, T>(
    eventTarget: Common.EventTarget.EventTarget<Events>,
    eventType: K,
    predicate: () => T | null,
    cleanups?: Array<() => void>,
    ): Promise<T> {
  const existing = predicate();
  if (existing !== null) {
    return Promise.resolve(existing);
  }
  return waitForEvent(eventTarget, eventType, () => predicate(), cleanups).promise;
}

interface RecordedBreakpointLocation {
  url: Platform.DevToolsPath.UrlString;
  lineNumber: number;
  columnNumber: number|undefined;
  enabled: boolean;
  codeSnippet: string;
}

async function getRecordedBreakpointLocations(
    breakpointManager: Breakpoints.BreakpointManager.BreakpointManager,
    ): Promise<RecordedBreakpointLocation[]> {
  const locations = breakpointManager.allBreakpointLocations().filter(
      location => location.uiLocation.uiSourceCode.project().type() !== Workspace.Workspace.projectTypes.Debugger);
  locations.sort((a, b) => a.uiLocation.compareTo(b.uiLocation));
  return await Promise.all(locations.map(async location => {
    const uiLocation = location.breakpoint.getClosestResolvedLocation();
    assert.exists(uiLocation);
    const contentData = await uiLocation.uiSourceCode.requestContentData({cachedWasmOnly: true});
    const textContent = TextUtils.ContentData.ContentData.contentDataOrEmpty(contentData);
    return {
      url: uiLocation.uiSourceCode.url(),
      lineNumber: uiLocation.lineNumber,
      columnNumber: uiLocation.columnNumber,
      enabled: location.breakpoint.enabled(),
      codeSnippet: textContent.textObj.lineAt(uiLocation.lineNumber),
    };
  }));
}

describe('BreakpointManager API Test', () => {
  it('hits a breakpoint in an inline script after dynamic scripts load on reload without errors',
     async ({inspectedPage, universe}) => {
       const primaryTarget = universe.targetManager.primaryPageTarget();
       assert.isNotNull(primaryTarget);
       const debuggerModel = primaryTarget.model(SDK.DebuggerModel.DebuggerModel);
       assert.isNotNull(debuggerModel);

       const url = urlString`${`${inspectedPage.getResourcesPath()}/sources/dynamic-scripts-breakpoints.html`}`;
       const consoleModel = universe.context.get(Common.Console.Console);
       const consoleErrors: string[] = [];
       const onConsoleMessage =
           ({data: message}: Common.EventTarget.EventTargetEvent<Common.Console.Message>): void => {
             if (message.level === Common.Console.MessageLevel.ERROR) {
               consoleErrors.push(message.text);
             }
           };
       consoleModel.addEventListener(Common.Console.Events.MESSAGE_ADDED, onConsoleMessage);

       const cleanups: Array<() => void> = [];
       let breakpoint: Breakpoints.BreakpointManager.Breakpoint|undefined;
       let reloadPromise: Promise<void>|undefined;

       try {
         const findNetworkUISourceCode = (): Workspace.UISourceCode.UISourceCode|null =>
             universe.workspace.uiSourceCodesForProjectType(Workspace.Workspace.projectTypes.Network)
                 .find(code => code.url() === url) ??
             null;

         let preReloadUiSourceCode = findNetworkUISourceCode();
         if (!preReloadUiSourceCode) {
           const wait = waitForEvent(
               universe.workspace,
               Workspace.Workspace.Events.UISourceCodeAdded,
               uiSourceCode => (uiSourceCode.project().type() === Workspace.Workspace.projectTypes.Network &&
                                uiSourceCode.url() === url) ?
                   uiSourceCode :
                   null,
           );
           cleanups.push(wait.cancel);
           await inspectedPage.goToResource('sources/dynamic-scripts-breakpoints.html');
           preReloadUiSourceCode = await wait.promise;
         } else {
           await inspectedPage.goToResource('sources/dynamic-scripts-breakpoints.html');
         }

         const boundPreReload = waitForEvent(
             universe.breakpointManager,
             Breakpoints.BreakpointManager.Events.BreakpointAdded,
             location => (location.breakpoint === breakpoint && breakpoint.bound() &&
                          location.uiLocation.uiSourceCode === preReloadUiSourceCode) ?
                 location :
                 null,
         );
         cleanups.push(boundPreReload.cancel);

         breakpoint = await universe.breakpointManager.setBreakpoint(
             preReloadUiSourceCode,
             7,
             undefined,
             Breakpoints.BreakpointManager.EMPTY_BREAKPOINT_CONDITION,
             true,
             false,
             Breakpoints.BreakpointManager.BreakpointOrigin.USER_ACTION,
         );
         assert.exists(breakpoint);
         await boundPreReload.promise;
         assert.isTrue(breakpoint.bound());

         const preReloadLocations =
             universe.breakpointManager.breakpointLocationsForUISourceCode(preReloadUiSourceCode);
         assert.lengthOf(preReloadLocations, 1);
         assert.strictEqual(preReloadLocations[0].breakpoint, breakpoint);
         assert.strictEqual(preReloadLocations[0].uiLocation.uiSourceCode, preReloadUiSourceCode);
         assert.strictEqual(preReloadLocations[0].uiLocation.lineNumber, 7);

         const resourceTypeName = preReloadUiSourceCode.contentType().name();
         const storedBeforeReload = universe.breakpointManager.storage.breakpointItems(url, resourceTypeName);
         assert.lengthOf(storedBeforeReload, 1);
         assert.strictEqual(storedBeforeReload[0].url, url);
         assert.strictEqual(storedBeforeReload[0].lineNumber, 7);
         assert.isTrue(storedBeforeReload[0].enabled);

         await inspectedPage.evaluate(() => {
           (globalThis as Record<string, unknown>).__preReloadMarker = true;
         });
         assert.isFalse(debuggerModel.isPaused());

         const postReloadUiSourceCodeWait = waitForEvent(
             universe.workspace,
             Workspace.Workspace.Events.UISourceCodeAdded,
             uiSourceCode => (uiSourceCode !== preReloadUiSourceCode &&
                              uiSourceCode.project().type() === Workspace.Workspace.projectTypes.Network &&
                              uiSourceCode.url() === url) ?
                 uiSourceCode :
                 null,
         );
         cleanups.push(postReloadUiSourceCodeWait.cancel);

         const postReloadBoundWait = waitForEvent(
             universe.breakpointManager,
             Breakpoints.BreakpointManager.Events.BreakpointAdded,
             location =>
                 (location.breakpoint === breakpoint && breakpoint.bound() &&
                  location.uiLocation.uiSourceCode !== preReloadUiSourceCode &&
                  location.uiLocation.uiSourceCode.project().type() === Workspace.Workspace.projectTypes.Network &&
                  location.uiLocation.uiSourceCode.url() === url) ?
                 location :
                 null,
         );
         cleanups.push(postReloadBoundWait.cancel);

         const pausedPromise = debuggerModel.once(SDK.DebuggerModel.Events.DebuggerPaused);
         reloadPromise = inspectedPage.reload();

         await pausedPromise;
         const pausedDetails = debuggerModel.debuggerPausedDetails();
         assert.isNotNull(pausedDetails);
         assert.isTrue(debuggerModel.isPaused());
         assert.isNotEmpty(pausedDetails.breakpointIds);
         assert.deepEqual(pausedDetails.callFrames.map(frame => frame.functionName), ['foobar', '']);

         const hitUiLocation =
             await universe.debuggerWorkspaceBinding.rawLocationToUILocation(pausedDetails.callFrames[0].location());
         assert.isNotNull(hitUiLocation);
         assert.strictEqual(hitUiLocation.uiSourceCode.url(), url);
         assert.strictEqual(hitUiLocation.lineNumber, 7);

         const storedDuringPause = universe.breakpointManager.storage.breakpointItems(url, resourceTypeName);
         assert.lengthOf(storedDuringPause, 1);
         assert.strictEqual(storedDuringPause[0].url, url);
         assert.strictEqual(storedDuringPause[0].lineNumber, 7);
         assert.isTrue(storedDuringPause[0].enabled);

         const resumedPromise = debuggerModel.once(SDK.DebuggerModel.Events.DebuggerResumed);
         debuggerModel.resume();
         await resumedPromise;
         await reloadPromise;
         assert.isFalse(debuggerModel.isPaused());

         const postReloadUiSourceCode = await postReloadUiSourceCodeWait.promise;
         assert.notStrictEqual(postReloadUiSourceCode, preReloadUiSourceCode);
         const postReloadBoundLocation = await postReloadBoundWait.promise;
         assert.strictEqual(postReloadBoundLocation.uiLocation.uiSourceCode, postReloadUiSourceCode);
         assert.strictEqual(postReloadBoundLocation.uiLocation.lineNumber, 7);

         const postReloadLocations =
             universe.breakpointManager.breakpointLocationsForUISourceCode(postReloadUiSourceCode);
         assert.lengthOf(postReloadLocations, 1);
         assert.strictEqual(postReloadLocations[0].breakpoint, breakpoint);
         assert.strictEqual(postReloadLocations[0].uiLocation.uiSourceCode, postReloadUiSourceCode);
         assert.strictEqual(postReloadLocations[0].uiLocation.lineNumber, 7);

         assert.deepEqual(
             await inspectedPage.evaluate(
                 () => ({
                   markerPresent: '__preReloadMarker' in globalThis,
                   types: ['foo', 'bar', 'foobar'].map(name => typeof (globalThis as Record<string, unknown>)[name]),
                 })),
             {markerPresent: false, types: ['function', 'function', 'function']},
         );
         assert.deepEqual(consoleErrors, []);
       } finally {
         for (const cancel of cleanups) {
           cancel();
         }
         consoleModel.removeEventListener(Common.Console.Events.MESSAGE_ADDED, onConsoleMessage);
         if (debuggerModel.isPaused()) {
           const resumedPromise = debuggerModel.once(SDK.DebuggerModel.Events.DebuggerResumed);
           debuggerModel.resume();
           await resumedPromise;
         }
         await reloadPromise?.catch(() => {});
         if (breakpoint && !breakpoint.getIsRemoved()) {
           await breakpoint.remove(/* keepInStorage */ false);
         }
       }
     });

  it('restores and hits breakpoints in inline module scripts after setting a fragment ID and reloading',
     async ({inspectedPage, universe}) => {
       const primaryTarget = universe.targetManager.primaryPageTarget();
       assert.isNotNull(primaryTarget);
       const debuggerModel = primaryTarget.model(SDK.DebuggerModel.DebuggerModel);
       assert.isNotNull(debuggerModel);

       const resourceUrl = urlString`${`${inspectedPage.getResourcesPath()}/sources/inline-modules.html`}`;

       const findNetworkUISourceCode =
           (exclude?: Workspace.UISourceCode.UISourceCode): Workspace.UISourceCode.UISourceCode|null =>
               universe.workspace.uiSourceCodesForProjectType(Workspace.Workspace.projectTypes.Network)
                   .find(code => code.url().startsWith(resourceUrl) && code !== exclude) ??
           null;

       const findInlineScript = (exclude?: SDK.Script.Script): SDK.Script.Script|null =>
           debuggerModel.scripts().find(script => script !== exclude && script.sourceURL.startsWith(resourceUrl)) ??
           null;

       const cleanups: Array<() => void> = [];
       let breakpoint: Breakpoints.BreakpointManager.Breakpoint|undefined;
       let reloadOutcome: Promise<{status: 'fulfilled'}|{status: 'rejected', reason: unknown}>|undefined;

       try {
         const initialUiSourceCodePromise = waitForMatchingEvent(
             universe.workspace,
             Workspace.Workspace.Events.UISourceCodeAdded,
             () => findNetworkUISourceCode(),
             cleanups,
         );
         const initialScriptPromise = waitForMatchingEvent(
             debuggerModel,
             SDK.DebuggerModel.Events.ParsedScriptSource,
             () => findInlineScript(),
             cleanups,
         );

         await inspectedPage.goToResource('sources/inline-modules.html');
         const [initialUiSourceCode, initialScript] = await Promise.all([
           initialUiSourceCodePromise,
           initialScriptPromise,
         ]);

         assert.strictEqual(initialUiSourceCode.url(), resourceUrl);
         assert.strictEqual(initialScript.sourceURL, resourceUrl);
         assert.strictEqual(initialScript.embedderName(), resourceUrl);
         assert.isTrue(initialScript.isModule);
         assert.isTrue(initialScript.isInlineScript());
         assert.strictEqual(
             universe.debuggerWorkspaceBinding.uiSourceCodeForScript(initialScript),
             initialUiSourceCode,
         );
         assert.strictEqual(
             TextUtils.ContentData.ContentData.textOr(await initialUiSourceCode.requestContentData(), ''),
             EXPECTED_INLINE_MODULE_HTML,
         );

         const locationHash = await inspectedPage.evaluate(() => {
           window.location.hash = '#hash';
           return window.location.hash;
         });
         assert.strictEqual(locationHash, '#hash');

         const createdBreakpoint = await universe.breakpointManager.setBreakpoint(
             initialUiSourceCode,
             6,
             undefined,
             Breakpoints.BreakpointManager.EMPTY_BREAKPOINT_CONDITION,
             /* enabled */ true,
             /* isLogpoint */ false,
             Breakpoints.BreakpointManager.BreakpointOrigin.USER_ACTION,
         );
         assert.exists(createdBreakpoint);
         breakpoint = createdBreakpoint;

         await breakpoint.refreshInDebugger();
         assert.isTrue(breakpoint.bound());
         assert.deepEqual(
             universe.breakpointManager.breakpointLocationsForUISourceCode(initialUiSourceCode)
                 .map(loc => loc.uiLocation.lineNumber),
             [6],
         );

         const reloadedUiSourceCodePromise = waitForMatchingEvent(
             universe.workspace,
             Workspace.Workspace.Events.UISourceCodeAdded,
             () => findNetworkUISourceCode(initialUiSourceCode),
             cleanups,
         );
         const reloadedScriptPromise = waitForMatchingEvent(
             debuggerModel,
             SDK.DebuggerModel.Events.ParsedScriptSource,
             () => findInlineScript(initialScript),
             cleanups,
         );
         const pausedPromise = waitForEvent(
                                   debuggerModel,
                                   SDK.DebuggerModel.Events.DebuggerPaused,
                                   () => true,
                                   cleanups,
                                   )
                                   .promise;

         const reloadAttempt = inspectedPage.reload().then(
             () => ({status: 'fulfilled'} as const),
             (reason: unknown) => ({status: 'rejected', reason} as const),
         );
         reloadOutcome = reloadAttempt;
         const [reloadedUiSourceCode, reloadedScript] = await Promise.all([
           reloadedUiSourceCodePromise,
           reloadedScriptPromise,
         ]);

         assert.strictEqual(reloadedUiSourceCode.url(), resourceUrl);
         assert.strictEqual(reloadedScript.sourceURL, resourceUrl);
         assert.strictEqual(reloadedScript.embedderName(), resourceUrl);
         assert.isTrue(reloadedScript.isModule);
         assert.isTrue(reloadedScript.isInlineScript());

         await pausedPromise;
         assert.strictEqual(
             universe.debuggerWorkspaceBinding.uiSourceCodeForScript(reloadedScript),
             reloadedUiSourceCode,
         );
         const networkUiSourceCodes =
             universe.workspace.uiSourceCodesForProjectType(Workspace.Workspace.projectTypes.Network)
                 .filter(code => code.url().startsWith(resourceUrl));
         assert.lengthOf(networkUiSourceCodes, 1);
         assert.strictEqual(networkUiSourceCodes[0], reloadedUiSourceCode);

         const pausedDetails = debuggerModel.debuggerPausedDetails();
         assert.isNotNull(pausedDetails);
         const uiLocations = await Promise.all(
             pausedDetails.callFrames.map(
                 frame => universe.debuggerWorkspaceBinding.rawLocationToUILocation(frame.location())),
         );
         for (const uiLocation of uiLocations) {
           assert.isNotNull(uiLocation);
           assert.strictEqual(uiLocation.uiSourceCode, reloadedUiSourceCode);
         }
         const callStack = pausedDetails.callFrames.map((frame, index) => ({
                                                          functionName: frame.functionName,
                                                          url: uiLocations[index]?.uiSourceCode.url(),
                                                          lineNumber: uiLocations[index]?.lineNumber,
                                                        }));
         assert.deepEqual(
             callStack,
             [
               {functionName: 'f4', url: resourceUrl, lineNumber: 6},
               {functionName: '', url: resourceUrl, lineNumber: 8},
             ],
         );

         assert.strictEqual(
             TextUtils.ContentData.ContentData.textOr(await reloadedUiSourceCode.requestContentData(), ''),
             EXPECTED_INLINE_MODULE_HTML,
         );

         const resumedPromise = waitForEvent(
                                    debuggerModel,
                                    SDK.DebuggerModel.Events.DebuggerResumed,
                                    () => true,
                                    cleanups,
                                    )
                                    .promise;
         debuggerModel.resume();
         const [, reloadResult] = await Promise.all([resumedPromise, reloadAttempt]);
         if (reloadResult.status === 'rejected') {
           throw reloadResult.reason;
         }
         assert.isFalse(debuggerModel.isPaused());
         assert.strictEqual(await inspectedPage.evaluate(() => window.location.hash), '#hash');
       } finally {
         for (const cancel of cleanups) {
           cancel();
         }
         if (breakpoint && !breakpoint.getIsRemoved()) {
           await breakpoint.remove(/* keepInStorage */ false);
         }
         const pauseResumer = debuggerModel.addEventListener(
             SDK.DebuggerModel.Events.DebuggerPaused,
             () => debuggerModel.resume(),
         );
         try {
           if (debuggerModel.isPaused()) {
             debuggerModel.resume();
           }
           if (reloadOutcome) {
             await reloadOutcome;
           }
         } finally {
           Common.EventTarget.removeEventListeners([pauseResumer]);
         }
       }
     });

  it('sets a main-thread breakpoint while worker pause blocks main thread', async ({inspectedPage, universe}) => {
    const primaryTarget = universe.targetManager.primaryPageTarget();
    assert.exists(primaryTarget);
    // ChildTargetManager.install() does not run in TargetUniverse, so instantiate it on primaryTarget
    // before loading the page so dedicated worker targets auto-attach.
    const childTargetManager = new SDK.ChildTargetManager.ChildTargetManager(primaryTarget);

    const resourcesPath = inspectedPage.getResourcesPath();
    const mainUrl = urlString`${`${resourcesPath}/sources/blocking-main-thread-main.js`}`;
    const workerUrl = urlString`${`${resourcesPath}/sources/blocking-main-thread-worker.rawresponse`}`;

    const cleanups: Array<() => void> = [];
    const waitForNetworkUISourceCode = (
        url: Platform.DevToolsPath.UrlString,
        previous?: Workspace.UISourceCode.UISourceCode,
        ): Promise<Workspace.UISourceCode.UISourceCode> =>
        waitForMatchingEvent(
            universe.workspace,
            Workspace.Workspace.Events.UISourceCodeAdded,
            () => universe.workspace.uiSourceCodesForProjectType(Workspace.Workspace.projectTypes.Network)
                      .find(candidate => candidate.url() === url && candidate !== previous) ??
                null,
            cleanups,
        );

    const createdBreakpoints: Breakpoints.BreakpointManager.Breakpoint[] = [];
    let reloadPromise: Promise<unknown>|undefined;
    let testError: unknown;

    try {
      await childTargetManager.getTargetInfo();

      const initialWorkerWaiter = Promise.withResolvers<SDK.Target.Target>();
      const reloadWorkerPauseWaiter = Promise.withResolvers<SDK.DebuggerModel.DebuggerModel>();
      let initialWorkerTarget: SDK.Target.Target|undefined;

      const targetObserver: SDK.TargetManager.Observer = {
        targetAdded(target: SDK.Target.Target): void {
          if (target.type() !== SDK.Target.Type.Worker) {
            return;
          }
          if (!initialWorkerTarget) {
            initialWorkerTarget = target;
            initialWorkerWaiter.resolve(target);
            return;
          }
          const workerModel = target.model(SDK.DebuggerModel.DebuggerModel);
          assert.exists(workerModel);
          void waitForEvent(workerModel, SDK.DebuggerModel.Events.DebuggerPaused, data => data, cleanups)
              .promise.then(model => reloadWorkerPauseWaiter.resolve(model));
        },
        targetRemoved(_target: SDK.Target.Target): void{},
      };
      universe.targetManager.observeTargets(targetObserver);
      cleanups.push(() => universe.targetManager.unobserveTargets(targetObserver));

      const initialMainSourcePromise = waitForNetworkUISourceCode(mainUrl);
      const initialWorkerSourcePromise = waitForNetworkUISourceCode(workerUrl);

      await inspectedPage.goToResource('sources/blocking-main-thread.rawresponse');
      await initialWorkerWaiter.promise;
      const initialMainSource = await initialMainSourcePromise;
      const workerSource = await initialWorkerSourcePromise;

      const mainDebuggerModel = primaryTarget.model(SDK.DebuggerModel.DebuggerModel);
      assert.exists(mainDebuggerModel);
      const initialMainContext = mainDebuggerModel.runtimeModel().defaultExecutionContext();
      assert.exists(initialMainContext);
      // Wait for the initial worker handshake to finish before setting the worker breakpoint so
      // initialWorkerTarget cannot pause on line 8 and leave the main thread stuck during reload.
      const initialHandshake = await initialMainContext.evaluate({
        expression: [
          'new Promise(resolve => {',
          '  (function wait() {',
          '    if (Atomics.load(sharedArray, 2) === 1) {',
          '      resolve(1);',
          '    } else {',
          '      setTimeout(wait, 0);',
          '    }',
          '  })();',
          '})',
        ].join('\n'),
        objectGroup: 'test',
        includeCommandLineAPI: false,
        silent: false,
        returnByValue: true,
        generatePreview: false,
      },
                                                                 /* userGesture */ false, /* awaitPromise */ true);
      assert.exists(initialHandshake);
      if ('error' in initialHandshake || initialHandshake.exceptionDetails) {
        assert.fail('Unexpected error waiting for initial worker handshake');
      }
      assert.strictEqual(initialHandshake.object.value, 1);

      const workerBreakpoint = await universe.breakpointManager.setBreakpoint(
          workerSource,
          8,
          0,
          Breakpoints.BreakpointManager.EMPTY_BREAKPOINT_CONDITION,
          /* enabled */ true,
          /* isLogpoint */ false,
          Breakpoints.BreakpointManager.BreakpointOrigin.USER_ACTION,
      );
      assert.exists(workerBreakpoint);
      createdBreakpoints.push(workerBreakpoint);
      await workerBreakpoint.refreshInDebugger();
      assert.isTrue(workerBreakpoint.bound());

      assert.deepEqual(await getRecordedBreakpointLocations(universe.breakpointManager), [
        {
          url: workerUrl,
          lineNumber: 8,
          columnNumber: 2,
          enabled: true,
          codeSnippet: '  Atomics.store(sharedArray, i, 1);',
        },
      ]);

      const reloadedMainSourcePromise = waitForNetworkUISourceCode(mainUrl, initialMainSource);
      // The reload drops the resolved worker location, and BreakpointManager rebinds workerBreakpoint
      // to the reloaded worker script asynchronously, so wait for that before reading the locations.
      const reloadedWorkerBound = waitForEvent(
          universe.breakpointManager,
          Breakpoints.BreakpointManager.Events.BreakpointAdded,
          location => (location.breakpoint === workerBreakpoint && workerBreakpoint.bound() &&
                       location.uiLocation.uiSourceCode !== workerSource &&
                       location.uiLocation.uiSourceCode.project().type() === Workspace.Workspace.projectTypes.Network &&
                       location.uiLocation.uiSourceCode.url() === workerUrl) ?
              location :
              null,
          cleanups,
      );

      const pendingReload = inspectedPage.reload();
      reloadPromise = pendingReload;
      void pendingReload.catch(() => {});

      const workerDebuggerModel = await reloadWorkerPauseWaiter.promise;
      const pausedDetails = workerDebuggerModel.debuggerPausedDetails();
      assert.exists(pausedDetails);
      assert.isFalse(mainDebuggerModel.isPaused());
      assert.strictEqual(pausedDetails.reason, Protocol.Debugger.PausedEventReason.Other);
      assert.isNotEmpty(pausedDetails.breakpointIds);
      assert.strictEqual(pausedDetails.callFrames[0]?.location().lineNumber, 8);
      assert.strictEqual(pausedDetails.callFrames[0]?.script.sourceURL, workerUrl);

      const reloadedMainSource = await reloadedMainSourcePromise;

      const possibleMainBreakpoints = await universe.breakpointManager.possibleBreakpoints(
          reloadedMainSource,
          new TextUtils.TextRange.TextRange(5, 0, 6, 0),
      );
      assert.isTrue(possibleMainBreakpoints.some(loc => loc.lineNumber === 5 && loc.uiSourceCode.url() === mainUrl));

      const mainBreakpoint = await universe.breakpointManager.setBreakpoint(
          reloadedMainSource,
          5,
          0,
          Breakpoints.BreakpointManager.EMPTY_BREAKPOINT_CONDITION,
          /* enabled */ true,
          /* isLogpoint */ false,
          Breakpoints.BreakpointManager.BreakpointOrigin.USER_ACTION,
      );
      assert.exists(mainBreakpoint);
      createdBreakpoints.push(mainBreakpoint);
      await mainBreakpoint.refreshInDebugger();
      assert.isTrue(mainBreakpoint.bound());

      await reloadedWorkerBound.promise;
      assert.isTrue(workerBreakpoint.bound());

      assert.deepEqual(await getRecordedBreakpointLocations(universe.breakpointManager), [
        {
          url: mainUrl,
          lineNumber: 5,
          columnNumber: 0,
          enabled: true,
          codeSnippet: 'worker.postMessage(sab);',
        },
        {
          url: workerUrl,
          lineNumber: 8,
          columnNumber: 2,
          enabled: true,
          codeSnippet: '  Atomics.store(sharedArray, i, 1);',
        },
      ]);

      const resumed = waitForEvent(
                          workerDebuggerModel,
                          SDK.DebuggerModel.Events.DebuggerResumed,
                          () => true,
                          cleanups,
                          )
                          .promise;
      workerDebuggerModel.resume();
      await Promise.all([resumed, pendingReload]);

      assert.isFalse(workerDebuggerModel.isPaused());
      const mainContext = mainDebuggerModel.runtimeModel().defaultExecutionContext();
      assert.exists(mainContext);
      const result = await mainContext.evaluate({
        expression: 'sharedArray[2]',
        objectGroup: 'test',
        includeCommandLineAPI: false,
        silent: false,
        returnByValue: true,
        generatePreview: false,
      },
                                                /* userGesture */ false, /* awaitPromise */ false);
      assert.exists(result);
      if ('error' in result || result.exceptionDetails) {
        assert.fail('Unexpected error evaluating sharedArray[2]');
      }
      assert.strictEqual(result.object.value, 1);
    } catch (err) {
      testError = err;
      throw err;
    } finally {
      const cleanupErrors: unknown[] = [];
      const runCleanup = async(step: () => Promise<void>| void): Promise<void> => {
        try {
          await step();
        } catch (err) {
          cleanupErrors.push(err);
        }
      };
      for (const cancel of cleanups) {
        await runCleanup(cancel);
      }
      for (const breakpoint of createdBreakpoints) {
        if (!breakpoint.getIsRemoved()) {
          await runCleanup(() => breakpoint.remove(/* keepInStorage */ false));
        }
      }
      const pauseResumers: Common.EventTarget.EventDescriptor[] = [];
      try {
        for (const debuggerModel of universe.targetManager.models(SDK.DebuggerModel.DebuggerModel)) {
          pauseResumers.push(debuggerModel.addEventListener(
              SDK.DebuggerModel.Events.DebuggerPaused,
              () => debuggerModel.resume(),
              ));
          if (debuggerModel.isPaused()) {
            await runCleanup(async () => {
              const resumed = debuggerModel.once(SDK.DebuggerModel.Events.DebuggerResumed);
              debuggerModel.resume();
              await resumed;
            });
          }
        }
        if (reloadPromise) {
          await runCleanup(async () => {
            await Promise.allSettled([reloadPromise]);
          });
        }
      } finally {
        Common.EventTarget.removeEventListeners(pauseResumers);
      }
      await runCleanup(() => childTargetManager[Symbol.dispose]());
      if (!testError && cleanupErrors.length > 0) {
        throw cleanupErrors[0];
      }
    }
  });

  it('applies breakpoints added and removed while the debugger is disabled once re-enabled',
     async ({inspectedPage, universe}) => {
       const primaryTarget = universe.targetManager.primaryPageTarget();
       assert.isNotNull(primaryTarget);
       const debuggerModel = primaryTarget.model(SDK.DebuggerModel.DebuggerModel);
       assert.isNotNull(debuggerModel);

       const html = [
         '<!DOCTYPE html><script>',
         '',
         'function testFunction() {',
         '  return 0;',
         '}',
         '</script>',
       ].join('\n');
       const url = urlString`data:text/html;charset=utf-8,${encodeURIComponent(html)}`;

       const cleanups: Array<() => void> = [];
       let breakpoint: Breakpoints.BreakpointManager.Breakpoint|undefined;
       let pendingEval: Promise<number>|undefined;

       try {
         const uiSourceCodePromise = waitForMatchingEvent(
             universe.workspace,
             Workspace.Workspace.Events.UISourceCodeAdded,
             () => universe.workspace.uiSourceCodesForProjectType(Workspace.Workspace.projectTypes.Network)
                       .find(code => code.url() === url) ??
                 null,
             cleanups,
         );
         await inspectedPage.goToHtml(html);
         const uiSourceCode = await uiSourceCodePromise;

         const firstDisabledWait = waitForEvent(
             debuggerModel,
             SDK.DebuggerModel.Events.DebuggerWasDisabled,
             model => model === debuggerModel ? model : null,
             cleanups,
         );
         await debuggerModel.suspendModel();
         await firstDisabledWait.promise;
         assert.isFalse(debuggerModel.debuggerEnabled());
         assert.isFalse(debuggerModel.isReadyToPause());

         breakpoint = await universe.breakpointManager.setBreakpoint(
             uiSourceCode,
             3,
             undefined,
             Breakpoints.BreakpointManager.EMPTY_BREAKPOINT_CONDITION,
             true,
             false,
             Breakpoints.BreakpointManager.BreakpointOrigin.USER_ACTION,
         );
         assert.exists(breakpoint);
         assert.isFalse(breakpoint.bound());

         const resourceTypeName = uiSourceCode.contentType().name();
         const storedAfterAdd = universe.breakpointManager.storage.breakpointItems(url, resourceTypeName);
         assert.deepEqual(
             storedAfterAdd.map(({url: itemUrl, lineNumber, enabled}) => ({url: itemUrl, lineNumber, enabled})),
             [{url, lineNumber: 3, enabled: true}],
         );

         const firstEnabledWait = waitForEvent(
             debuggerModel,
             SDK.DebuggerModel.Events.DebuggerWasEnabled,
             model => model === debuggerModel ? model : null,
             cleanups,
         );
         const boundWait = waitForEvent(
             universe.breakpointManager,
             Breakpoints.BreakpointManager.Events.BreakpointAdded,
             location => (location.breakpoint === breakpoint && breakpoint.bound()) ? location : null,
             cleanups,
         );
         await debuggerModel.resumeModel();
         await firstEnabledWait.promise;
         assert.isTrue(debuggerModel.debuggerEnabled());
         assert.isTrue(debuggerModel.isReadyToPause());
         const boundLocation = await boundWait.promise;
         assert.deepEqual(
             {uiSourceCode: boundLocation.uiLocation.uiSourceCode, lineNumber: boundLocation.uiLocation.lineNumber},
             {uiSourceCode, lineNumber: 3},
         );

         const pausedPromise = debuggerModel.once(SDK.DebuggerModel.Events.DebuggerPaused);
         pendingEval =
             inspectedPage.evaluate(() => (globalThis as unknown as {testFunction: () => number}).testFunction());
         await pausedPromise;
         const pausedDetails = debuggerModel.debuggerPausedDetails();
         assert.isNotNull(pausedDetails);
         assert.isNotEmpty(pausedDetails.breakpointIds);
         assert.deepEqual(pausedDetails.callFrames.map(frame => frame.functionName), ['testFunction', '']);

         const hitUiLocation =
             await universe.debuggerWorkspaceBinding.rawLocationToUILocation(pausedDetails.callFrames[0].location());
         assert.deepEqual(
             hitUiLocation && {uiSourceCode: hitUiLocation.uiSourceCode, lineNumber: hitUiLocation.lineNumber},
             {uiSourceCode, lineNumber: 3},
         );

         const resumedPromise = debuggerModel.once(SDK.DebuggerModel.Events.DebuggerResumed);
         debuggerModel.resume();
         await resumedPromise;
         assert.strictEqual(await pendingEval, 0);
         assert.isFalse(debuggerModel.isPaused());

         const secondDisabledWait = waitForEvent(
             debuggerModel,
             SDK.DebuggerModel.Events.DebuggerWasDisabled,
             model => model === debuggerModel ? model : null,
             cleanups,
         );
         await debuggerModel.suspendModel();
         await secondDisabledWait.promise;
         assert.isFalse(debuggerModel.debuggerEnabled());
         assert.isFalse(debuggerModel.isReadyToPause());
         assert.isFalse(breakpoint.bound());

         await breakpoint.remove(/* keepInStorage */ false);
         assert.isTrue(breakpoint.getIsRemoved());
         assert.isEmpty(universe.breakpointManager.breakpointLocationsForUISourceCode(uiSourceCode));
         assert.isEmpty(universe.breakpointManager.storage.breakpointItems(url, resourceTypeName));

         const secondEnabledWait = waitForEvent(
             debuggerModel,
             SDK.DebuggerModel.Events.DebuggerWasEnabled,
             model => model === debuggerModel ? model : null,
             cleanups,
         );
         await debuggerModel.resumeModel();
         await secondEnabledWait.promise;
         assert.isTrue(debuggerModel.debuggerEnabled());
         assert.isTrue(debuggerModel.isReadyToPause());

         let pausedUnexpectedly = false;
         const unexpectedPauseDescriptor =
             debuggerModel.addEventListener(SDK.DebuggerModel.Events.DebuggerPaused, () => {
               pausedUnexpectedly = true;
               debuggerModel.resume();
             });
         cleanups.push(() => debuggerModel.removeEventListener(unexpectedPauseDescriptor.eventType,
                                                               unexpectedPauseDescriptor.listener));

         pendingEval =
             inspectedPage.evaluate(() => (globalThis as unknown as {testFunction: () => number}).testFunction());
         assert.strictEqual(await pendingEval, 0);
         assert.isFalse(pausedUnexpectedly);
       } finally {
         for (const cancel of cleanups) {
           cancel();
         }
         if (debuggerModel.isPaused()) {
           const resumedPromise = debuggerModel.once(SDK.DebuggerModel.Events.DebuggerResumed);
           debuggerModel.resume();
           await resumedPromise;
         }
         await pendingEval?.catch(() => {});
         if (!debuggerModel.debuggerEnabled()) {
           await debuggerModel.resumeModel();
         }
         if (breakpoint && !breakpoint.getIsRemoved()) {
           await breakpoint.remove(/* keepInStorage */ false);
         }
       }
     });

  it('restores breakpoints and pauses again after disabling and re-enabling the debugger', async ({
                                                                                             inspectedPage,
                                                                                             universe,
                                                                                           }) => {
    const primaryTarget = universe.targetManager.primaryPageTarget();
    assert.isNotNull(primaryTarget);
    const debuggerModel = primaryTarget.model(SDK.DebuggerModel.DebuggerModel);
    assert.isNotNull(debuggerModel);

    const html = [
      '<!DOCTYPE html><script>',
      '',
      'function testFunction() {',
      '  return 0;',
      '}',
      '</script>',
    ].join('\n');
    const url = urlString`data:text/html;charset=utf-8,${encodeURIComponent(html)}`;

    const cleanups: Array<() => void> = [];
    let breakpoint: Breakpoints.BreakpointManager.Breakpoint|undefined;
    let pendingEval: Promise<number>|undefined;
    const evaluateTestFunction = (): Promise<number> =>
        inspectedPage.evaluate(() => (globalThis as unknown as {testFunction: () => number}).testFunction());

    try {
      const uiSourceCodePromise = waitForMatchingEvent(
          universe.workspace,
          Workspace.Workspace.Events.UISourceCodeAdded,
          () => universe.workspace.uiSourceCodesForProjectType(Workspace.Workspace.projectTypes.Network)
                    .find(code => code.url() === url) ??
              null,
          cleanups,
      );
      await inspectedPage.goToHtml(html);
      const uiSourceCode = await uiSourceCodePromise;

      const assertBoundOnLine3 = (uiLocation: Workspace.UISourceCode.UILocation): void => {
        assert.strictEqual(uiLocation.uiSourceCode, uiSourceCode);
        assert.strictEqual(uiLocation.lineNumber, 3);
      };
      const assertBoundLocations = (): void => {
        const locations = universe.breakpointManager.breakpointLocationsForUISourceCode(uiSourceCode);
        assert.lengthOf(locations, 1);
        assert.strictEqual(locations[0].breakpoint, breakpoint);
        assertBoundOnLine3(locations[0].uiLocation);
      };

      const initialBoundWait = waitForEvent(
          universe.breakpointManager,
          Breakpoints.BreakpointManager.Events.BreakpointAdded,
          location => (location.breakpoint === breakpoint && breakpoint.bound()) ? location : null,
          cleanups,
      );
      breakpoint = await universe.breakpointManager.setBreakpoint(
          uiSourceCode,
          3,
          undefined,
          Breakpoints.BreakpointManager.EMPTY_BREAKPOINT_CONDITION,
          /* enabled */ true,
          /* isLogpoint */ false,
          Breakpoints.BreakpointManager.BreakpointOrigin.USER_ACTION,
      );
      assert.exists(breakpoint);
      if (!breakpoint.bound()) {
        const boundLocation = await initialBoundWait.promise;
        assertBoundOnLine3(boundLocation.uiLocation);
      } else {
        initialBoundWait.cancel();
      }
      assert.isTrue(breakpoint.bound());
      assertBoundLocations();

      const resourceTypeName = uiSourceCode.contentType().name();
      const expectedStoredItems = [{url, lineNumber: 3, enabled: true}];
      assert.deepEqual(
          universe.breakpointManager.storage.breakpointItems(url, resourceTypeName)
              .map(({url: itemUrl, lineNumber, enabled}) => ({url: itemUrl, lineNumber, enabled})),
          expectedStoredItems,
      );

      const disabledWait = waitForEvent(
          debuggerModel,
          SDK.DebuggerModel.Events.DebuggerWasDisabled,
          model => model === debuggerModel ? model : null,
          cleanups,
      );
      await debuggerModel.suspendModel();
      await disabledWait.promise;
      assert.isFalse(debuggerModel.debuggerEnabled());
      assert.isFalse(debuggerModel.isReadyToPause());
      assert.isFalse(breakpoint.bound());
      assert.isNull(breakpoint.getClosestResolvedLocation());
      assert.deepEqual(
          universe.breakpointManager.storage.breakpointItems(url, resourceTypeName)
              .map(({url: itemUrl, lineNumber, enabled}) => ({url: itemUrl, lineNumber, enabled})),
          expectedStoredItems,
      );

      let pausedWhileDisabled = false;
      const unexpectedPauseDescriptor = debuggerModel.addEventListener(SDK.DebuggerModel.Events.DebuggerPaused, () => {
        pausedWhileDisabled = true;
        debuggerModel.resume();
      });
      try {
        pendingEval = evaluateTestFunction();
        assert.strictEqual(await pendingEval, 0);
        assert.isFalse(pausedWhileDisabled);
        assert.isFalse(debuggerModel.isPaused());
      } finally {
        debuggerModel.removeEventListener(unexpectedPauseDescriptor.eventType, unexpectedPauseDescriptor.listener);
      }

      const enabledWait = waitForEvent(
          debuggerModel,
          SDK.DebuggerModel.Events.DebuggerWasEnabled,
          model => model === debuggerModel ? model : null,
          cleanups,
      );
      const restoredBoundWait = waitForEvent(
          universe.breakpointManager,
          Breakpoints.BreakpointManager.Events.BreakpointAdded,
          location => (location.breakpoint === breakpoint && breakpoint.bound()) ? location : null,
          cleanups,
      );
      await debuggerModel.resumeModel();
      await enabledWait.promise;
      assert.isTrue(debuggerModel.debuggerEnabled());
      assert.isTrue(debuggerModel.isReadyToPause());

      const restoredLocation = await restoredBoundWait.promise;
      assert.isTrue(breakpoint.bound());
      assertBoundOnLine3(restoredLocation.uiLocation);
      assertBoundLocations();

      const pausedPromise = debuggerModel.once(SDK.DebuggerModel.Events.DebuggerPaused);
      pendingEval = evaluateTestFunction();
      await pausedPromise;
      const pausedDetails = debuggerModel.debuggerPausedDetails();
      assert.isNotNull(pausedDetails);
      assert.isTrue(debuggerModel.isPaused());
      assert.isNotEmpty(pausedDetails.breakpointIds);
      assert.deepEqual(pausedDetails.callFrames.map(frame => frame.functionName), ['testFunction', '']);

      const hitUiLocation =
          await universe.debuggerWorkspaceBinding.rawLocationToUILocation(pausedDetails.callFrames[0].location());
      assert.isNotNull(hitUiLocation);
      assertBoundOnLine3(hitUiLocation);

      const resumedPromise = debuggerModel.once(SDK.DebuggerModel.Events.DebuggerResumed);
      debuggerModel.resume();
      await resumedPromise;
      assert.strictEqual(await pendingEval, 0);
      assert.isFalse(debuggerModel.isPaused());
    } finally {
      for (const cancel of cleanups) {
        cancel();
      }
      if (debuggerModel.isPaused()) {
        const resumedPromise = debuggerModel.once(SDK.DebuggerModel.Events.DebuggerResumed);
        debuggerModel.resume();
        await resumedPromise;
      }
      await pendingEval?.catch(() => {});
      if (!debuggerModel.debuggerEnabled()) {
        await debuggerModel.resumeModel();
      }
      if (breakpoint && !breakpoint.getIsRemoved()) {
        await breakpoint.remove(/* keepInStorage */ false);
      }
    }
  });

  it('restores and hits breakpoints in an anonymous script with source map on reload', async ({
                                                                                         inspectedPage,
                                                                                         universe,
                                                                                       }) => {
    const primaryTarget = universe.targetManager.primaryPageTarget();
    assert.isNotNull(primaryTarget);
    const debuggerModel = primaryTarget.model(SDK.DebuggerModel.DebuggerModel);
    assert.isNotNull(debuggerModel);

    const htmlUrl =
        urlString`${`${inspectedPage.getResourcesPath()}/sources/anonymous-script-with-source-map-breakpoint.html`}`;
    const exampleTsUrl = urlString`${`${inspectedPage.getResourcesPath()}/sources/example.ts`}`;
    const consoleModel = universe.context.get(Common.Console.Console);
    const consoleErrors: string[] = [];
    const onConsoleMessage = ({data: message}: Common.EventTarget.EventTargetEvent<Common.Console.Message>): void => {
      if (message.level === Common.Console.MessageLevel.ERROR) {
        consoleErrors.push(message.text);
      }
    };
    consoleModel.addEventListener(Common.Console.Events.MESSAGE_ADDED, onConsoleMessage);

    const cleanups: Array<() => void> = [];
    let breakpoint: Breakpoints.BreakpointManager.Breakpoint|undefined;
    let initialNavPromise: Promise<void>|undefined;
    let reloadPromise: Promise<void>|undefined;

    const findSourceMapUISourceCode =
        (exclude?: Workspace.UISourceCode.UISourceCode): Workspace.UISourceCode.UISourceCode|null =>
            universe.workspace.uiSourceCodes().find(
                code => code !== exclude && code.project().type() !== Workspace.Workspace.projectTypes.Service &&
                    code.contentType() === Common.ResourceType.resourceTypes.SourceMapScript &&
                    code.name() === 'example.ts') ??
        null;

    const resumeIfPaused = async(): Promise<void> => {
      if (!debuggerModel.isPaused()) {
        return;
      }
      const resumedPromise = debuggerModel.once(SDK.DebuggerModel.Events.DebuggerResumed);
      debuggerModel.resume();
      await resumedPromise;
    };

    try {
      const initialSourceMapUiSourceCodeWait = waitForEvent(
          universe.workspace,
          Workspace.Workspace.Events.UISourceCodeAdded,
          uiSourceCode => (uiSourceCode.project().type() !== Workspace.Workspace.projectTypes.Service &&
                           uiSourceCode.contentType() === Common.ResourceType.resourceTypes.SourceMapScript &&
                           uiSourceCode.name() === 'example.ts') ?
              uiSourceCode :
              null,
          cleanups,
      );
      const initialPausedPromise = debuggerModel.once(SDK.DebuggerModel.Events.DebuggerPaused);
      initialNavPromise = inspectedPage.goToResource('sources/anonymous-script-with-source-map-breakpoint.html');

      await initialPausedPromise;
      const initialPausedDetails = debuggerModel.debuggerPausedDetails();
      assert.isNotNull(initialPausedDetails);
      assert.isTrue(debuggerModel.isPaused());
      assert.isEmpty(initialPausedDetails.breakpointIds);

      const initialAnonymousScript = initialPausedDetails.callFrames[0].script;
      assert.strictEqual(initialAnonymousScript.sourceURL, '');
      assert.isFalse(initialAnonymousScript.hasSourceURL);
      assert.isNotEmpty(initialAnonymousScript.hash);
      assert.exists(initialAnonymousScript.sourceMapURL);
      assert.isTrue(initialAnonymousScript.sourceMapURL.startsWith('data:application/json;base64,'));

      const initialExampleTs = findSourceMapUISourceCode() ?? await initialSourceMapUiSourceCodeWait.promise;
      initialSourceMapUiSourceCodeWait.cancel();
      assert.strictEqual(initialExampleTs.name(), 'example.ts');
      await universe.debuggerWorkspaceBinding.pendingLiveLocationChangesPromise();

      const initialTopUiLocation = await universe.debuggerWorkspaceBinding.rawLocationToUILocation(
          initialPausedDetails.callFrames[0].location());
      assert.isNotNull(initialTopUiLocation);
      assert.strictEqual(initialTopUiLocation.uiSourceCode, initialExampleTs);
      assert.strictEqual(initialTopUiLocation.lineNumber, 2);

      await resumeIfPaused();
      await initialNavPromise;
      initialNavPromise = undefined;
      assert.isFalse(debuggerModel.isPaused());

      const boundBeforeReload = waitForEvent(
          universe.breakpointManager,
          Breakpoints.BreakpointManager.Events.BreakpointAdded,
          location => (location.breakpoint === breakpoint && breakpoint.bound() &&
                       location.uiLocation.uiSourceCode === initialExampleTs) ?
              location :
              null,
          cleanups,
      );
      breakpoint = await universe.breakpointManager.setBreakpoint(
          initialExampleTs,
          0,
          undefined,
          Breakpoints.BreakpointManager.EMPTY_BREAKPOINT_CONDITION,
          /* enabled */ true,
          /* isLogpoint */ false,
          Breakpoints.BreakpointManager.BreakpointOrigin.USER_ACTION,
      );
      assert.exists(breakpoint);
      if (!breakpoint.bound()) {
        await boundBeforeReload.promise;
      } else {
        boundBeforeReload.cancel();
      }
      assert.isTrue(breakpoint.bound());
      assert.strictEqual(initialExampleTs.url(), exampleTsUrl);
      const preReloadLocations = universe.breakpointManager.breakpointLocationsForUISourceCode(initialExampleTs);
      assert.lengthOf(preReloadLocations, 1);
      assert.strictEqual(preReloadLocations[0].breakpoint, breakpoint);
      assert.strictEqual(preReloadLocations[0].uiLocation.uiSourceCode, initialExampleTs);
      assert.strictEqual(preReloadLocations[0].uiLocation.lineNumber, 0);
      assert.strictEqual(preReloadLocations[0].uiLocation.columnNumber, 8);

      const storedItems =
          universe.breakpointManager.storage.breakpointItems(exampleTsUrl, initialExampleTs.contentType().name());
      assert.deepEqual(
          storedItems.map(({url, lineNumber, enabled}) => ({url, lineNumber, enabled})),
          [{url: exampleTsUrl, lineNumber: 0, enabled: true}],
      );

      const postReloadExampleTsWait = waitForEvent(
          universe.workspace,
          Workspace.Workspace.Events.UISourceCodeAdded,
          uiSourceCode => (uiSourceCode !== initialExampleTs &&
                           uiSourceCode.project().type() !== Workspace.Workspace.projectTypes.Service &&
                           uiSourceCode.contentType() === Common.ResourceType.resourceTypes.SourceMapScript &&
                           uiSourceCode.name() === 'example.ts') ?
              uiSourceCode :
              null,
          cleanups,
      );
      const initialHtmlUiSourceCode =
          universe.workspace.uiSourceCodesForProjectType(Workspace.Workspace.projectTypes.Network)
              .find(code => code.url() === htmlUrl) ??
          null;
      const postReloadHtmlWait = waitForEvent(
          universe.workspace,
          Workspace.Workspace.Events.UISourceCodeAdded,
          uiSourceCode => (uiSourceCode !== initialHtmlUiSourceCode &&
                           uiSourceCode.project().type() === Workspace.Workspace.projectTypes.Network &&
                           uiSourceCode.url() === htmlUrl) ?
              uiSourceCode :
              null,
          cleanups,
      );
      const postReloadPausedPromise = debuggerModel.once(SDK.DebuggerModel.Events.DebuggerPaused);
      reloadPromise = inspectedPage.reload();

      await postReloadPausedPromise;
      const pausedDetails = debuggerModel.debuggerPausedDetails();
      assert.isNotNull(pausedDetails);
      assert.isTrue(debuggerModel.isPaused());
      assert.strictEqual(pausedDetails.reason, Protocol.Debugger.PausedEventReason.Other);
      assert.isNotEmpty(pausedDetails.breakpointIds);
      assert.deepEqual(pausedDetails.callFrames.map(frame => frame.functionName), ['', '']);
      assert.strictEqual(pausedDetails.callFrames[0].location().lineNumber, 0);
      assert.strictEqual(pausedDetails.callFrames[0].script.sourceURL, '');
      assert.isFalse(pausedDetails.callFrames[0].script.hasSourceURL);

      const [reloadedExampleTs, reloadedHtml] = await Promise.all([
        postReloadExampleTsWait.promise,
        postReloadHtmlWait.promise,
      ]);
      await universe.debuggerWorkspaceBinding.pendingLiveLocationChangesPromise();

      const reloadedFrame0 =
          await universe.debuggerWorkspaceBinding.rawLocationToUILocation(pausedDetails.callFrames[0].location());
      assert.isNotNull(reloadedFrame0);
      assert.strictEqual(reloadedFrame0.uiSourceCode, reloadedExampleTs);
      assert.strictEqual(reloadedFrame0.uiSourceCode.url(), exampleTsUrl);
      assert.strictEqual(reloadedFrame0.uiSourceCode.name(), 'example.ts');
      assert.strictEqual(reloadedFrame0.lineNumber, 0);
      assert.strictEqual(reloadedFrame0.columnNumber, 8);
      assert.strictEqual(universe.breakpointManager.findBreakpoint(reloadedFrame0)?.breakpoint, breakpoint);

      const reloadedFrame1 =
          await universe.debuggerWorkspaceBinding.rawLocationToUILocation(pausedDetails.callFrames[1].location());
      assert.isNotNull(reloadedFrame1);
      assert.strictEqual(reloadedFrame1.uiSourceCode, reloadedHtml);
      assert.strictEqual(reloadedFrame1.uiSourceCode.name(), 'anonymous-script-with-source-map-breakpoint.html');
      assert.strictEqual(reloadedFrame1.lineNumber, 1);

      // Resuming after the line 0 breakpoint proceeds to the trailing debugger statement on line 2.
      const trailingDebuggerPausePromise = debuggerModel.once(SDK.DebuggerModel.Events.DebuggerPaused);
      await resumeIfPaused();
      await trailingDebuggerPausePromise;
      const trailingDetails = debuggerModel.debuggerPausedDetails();
      assert.isNotNull(trailingDetails);
      assert.isEmpty(trailingDetails.breakpointIds);
      assert.strictEqual(trailingDetails.callFrames[0].location().lineNumber, 2);

      await resumeIfPaused();
      await reloadPromise;
      reloadPromise = undefined;
      assert.isFalse(debuggerModel.isPaused());

      const postReloadLocations = universe.breakpointManager.breakpointLocationsForUISourceCode(reloadedExampleTs);
      assert.lengthOf(postReloadLocations, 1);
      assert.strictEqual(postReloadLocations[0].breakpoint, breakpoint);
      assert.strictEqual(postReloadLocations[0].uiLocation.lineNumber, 0);
      assert.deepEqual(consoleErrors, []);
    } finally {
      for (const cancel of cleanups) {
        cancel();
      }
      consoleModel.removeEventListener(Common.Console.Events.MESSAGE_ADDED, onConsoleMessage);
      while (debuggerModel.isPaused()) {
        const nextPauseWait = waitForEvent(
            debuggerModel,
            SDK.DebuggerModel.Events.DebuggerPaused,
            model => model,
        );
        try {
          await resumeIfPaused();
          await Promise.race([
            (initialNavPromise ?? reloadPromise ?? Promise.resolve()).catch(() => {}),
            nextPauseWait.promise,
          ]);
        } finally {
          nextPauseWait.cancel();
        }
      }
      await initialNavPromise?.catch(() => {});
      await reloadPromise?.catch(() => {});
      if (breakpoint && !breakpoint.getIsRemoved()) {
        await breakpoint.remove(/* keepInStorage */ false);
      }
    }
  });
});

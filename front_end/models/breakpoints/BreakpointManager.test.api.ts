// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';

import {describe, it} from '../../../test/api/mocha-interface.js';
import * as Common from '../../core/common/common.js';
import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as TextUtils from '../../core/text_utils/text_utils.js';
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
});

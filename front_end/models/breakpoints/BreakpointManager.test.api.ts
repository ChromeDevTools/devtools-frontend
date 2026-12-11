// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';

import {describe, it} from '../../../test/api/mocha-interface.js';
import * as Common from '../../core/common/common.js';
import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as Workspace from '../workspace/workspace.js';

import * as Breakpoints from './breakpoints.js';

const {urlString} = Platform.DevToolsPath;

function waitForEvent<Events, K extends keyof Events, T>(
    eventTarget: Common.EventTarget.EventTarget<Events>,
    eventType: K,
    predicate: (data: Events[K]) => T | null,
    ): {promise: Promise<T>, cancel: () => void} {
  const {promise, resolve} = Promise.withResolvers<T>();
  const descriptor = eventTarget.addEventListener(eventType, ({data}) => {
    const value = predicate(data);
    if (value !== null) {
      eventTarget.removeEventListener(descriptor.eventType, descriptor.listener);
      resolve(value);
    }
  });
  return {
    promise,
    cancel: () => eventTarget.removeEventListener(descriptor.eventType, descriptor.listener),
  };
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
});

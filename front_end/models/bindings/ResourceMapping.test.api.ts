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

// eslint-disable-next-line @devtools/es-modules-import
import {waitForNetworkUISourceCode, waitUntil} from './ApiTestHelpers.js';
import * as Bindings from './bindings.js';

describe('ResourceMapping', () => {
  it('maps multiple inline scripts in an HTML resource to exact UI and raw locations',
     async ({inspectedPage, universe}) => {
       await inspectedPage.goToResource('empty.html');

       const primaryTarget = universe.targetManager.primaryPageTarget();
       assert.isNotNull(primaryTarget);
       const debuggerModel = primaryTarget.model(SDK.DebuggerModel.DebuggerModel);
       assert.isNotNull(debuggerModel);

       const url = Platform.DevToolsPath.urlString`${
           inspectedPage.getResourcesPath()}/sources/resource-script-mapping/multiple-scripts.html`;

       const pendingListeners = new Set<Common.EventTarget.EventDescriptor>();
       let scripts: SDK.Script.Script[];
       let uiSourceCode: Workspace.UISourceCode.UISourceCode;
       try {
         const scriptsPromise = waitUntil(
             debuggerModel,
             SDK.DebuggerModel.Events.ParsedScriptSource,
             () => {
               const matching = debuggerModel.scriptsForSourceURL(url);
               return matching.length === 3 ? matching : null;
             },
             pendingListeners,
         );
         const uiSourceCodePromise = universe.debuggerWorkspaceBinding.waitForUISourceCodeAdded(url, primaryTarget);
         await inspectedPage.evaluate(iframeUrl => {
           const iframe = document.createElement('iframe');
           iframe.src = iframeUrl;
           document.body.appendChild(iframe);
         }, url);

         [scripts, uiSourceCode] = await Promise.all([scriptsPromise, uiSourceCodePromise]);
       } finally {
         Common.EventTarget.removeEventListeners([...pendingListeners]);
         pendingListeners.clear();
       }

       const sortedScripts = [...scripts].sort((s1, s2) => s1.lineOffset - s2.lineOffset);
       assert.lengthOf(sortedScripts, 3);

       const expectedCheckpoints = [
         {scriptLineOffset: 3, scriptColumnOffset: 8, checkLine: 3, checkColumn: 10},
         {scriptLineOffset: 11, scriptColumnOffset: 12, checkLine: 11, checkColumn: 14},
         {scriptLineOffset: 16, scriptColumnOffset: 8, checkLine: 16, checkColumn: 10},
       ];

       for (let i = 0; i < sortedScripts.length; ++i) {
         const script = sortedScripts[i];
         const {scriptLineOffset, scriptColumnOffset, checkLine, checkColumn} = expectedCheckpoints[i];
         assert.strictEqual(script.lineOffset, scriptLineOffset);
         assert.strictEqual(script.columnOffset, scriptColumnOffset);

         const rawLocation = debuggerModel.createRawLocation(script, checkLine, checkColumn);
         const uiLocation = await universe.debuggerWorkspaceBinding.rawLocationToUILocation(rawLocation);
         assert.isNotNull(uiLocation);
         assert.strictEqual(uiLocation.uiSourceCode, uiSourceCode);
         assert.strictEqual(uiLocation.lineNumber, checkLine);
         assert.strictEqual(uiLocation.columnNumber, checkColumn);

         const reverseLocations =
             await universe.debuggerWorkspaceBinding.uiLocationToRawLocations(uiSourceCode, checkLine, checkColumn);
         assert.lengthOf(reverseLocations, 1);
         assert.strictEqual(reverseLocations[0].scriptId, script.scriptId);
         assert.strictEqual(reverseLocations[0].lineNumber, checkLine);
         assert.strictEqual(reverseLocations[0].columnNumber, checkColumn);
       }
     });

  it('creates a Network UISourceCode with content and mime type for a dynamically added HTML document iframe',
     async ({inspectedPage, universe}) => {
       const url = Platform.DevToolsPath.urlString`${
           inspectedPage.getResourcesPath()}/sources/network-uisourcecode-provider/syntax-error.html`;

       const pendingListeners = new Set<Common.EventTarget.EventDescriptor>();
       let uiSourceCode: Workspace.UISourceCode.UISourceCode;
       try {
         const uiSourceCodePromise = waitForNetworkUISourceCode(universe.workspace, url, pendingListeners);
         await inspectedPage.evaluate(iframeUrl => {
           const iframe = document.createElement('iframe');
           iframe.src = iframeUrl;
           document.body.appendChild(iframe);
         }, url);
         uiSourceCode = await uiSourceCodePromise;
       } finally {
         Common.EventTarget.removeEventListeners([...pendingListeners]);
         pendingListeners.clear();
       }

       assert.strictEqual(uiSourceCode.url(), url);
       assert.notStrictEqual(uiSourceCode.project().type(), Workspace.Workspace.projectTypes.ContentScripts);
       assert.strictEqual(uiSourceCode.project().type(), Workspace.Workspace.projectTypes.Network);
       assert.strictEqual(uiSourceCode.contentType(), Common.ResourceType.resourceTypes.Document);
       assert.strictEqual(uiSourceCode.mimeType(), 'text/html');

       const contentData = await uiSourceCode.requestContentData();
       assert.isFalse(TextUtils.ContentData.ContentData.isError(contentData));
       const deferredContent = TextUtils.ContentData.ContentData.asDeferredContent(contentData);
       assert.isFalse(deferredContent.isEncoded);
       assert.strictEqual(deferredContent.content, [
         '<html>',
         '<head>',
         '<script>',
         ')',
         '</script>',
         '</head>',
         '',
         '<body onload="console.log(\'Iframe loaded\');">',
         '</body>',
         '</html>',
         '',
       ].join('\n'));
     });

  it('uses HTTP header MIME type instead of URL extension for network UISourceCodes',
     async ({inspectedPage, universe}) => {
       assert.strictEqual(Common.ResourceType.ResourceType.mimeFromExtension('php'), 'application/x-httpd-php');

       const phpUrl =
           Platform.DevToolsPath.urlString`${inspectedPage.getResourcesPath()}/sources/ui-source-code-highlight.php`;

       const pendingListeners = new Set<Common.EventTarget.EventDescriptor>();
       let uiSourceCode: Workspace.UISourceCode.UISourceCode;
       try {
         const uiSourceCodePromise = waitForNetworkUISourceCode(universe.workspace, phpUrl, pendingListeners);
         [, uiSourceCode] = await Promise.all([inspectedPage.goTo(phpUrl), uiSourceCodePromise]);
       } finally {
         Common.EventTarget.removeEventListeners([...pendingListeners]);
         pendingListeners.clear();
       }

       assert.strictEqual(uiSourceCode.url(), phpUrl);
       assert.strictEqual(uiSourceCode.project().type(), Workspace.Workspace.projectTypes.Network);
       assert.strictEqual(uiSourceCode.contentType(), Common.ResourceType.resourceTypes.Document);
       assert.strictEqual(uiSourceCode.mimeType(), 'text/html');
     });

  it('creates a Network UISourceCode on a child frame target for a cross-origin iframe',
     async ({inspectedPage, universe}) => {
       const primaryTarget = universe.targetManager.primaryPageTarget();
       assert.isNotNull(primaryTarget);

       const url = Platform.DevToolsPath.urlString`${inspectedPage.getOopifResourcesPath()}/empty.html`;

       const childTargetManager = new SDK.ChildTargetManager.ChildTargetManager(primaryTarget);
       const pendingListeners = new Set<Common.EventTarget.EventDescriptor>();
       let uiSourceCode: Workspace.UISourceCode.UISourceCode;
       try {
         await childTargetManager.getTargetInfo();
         const uiSourceCodePromise = waitForNetworkUISourceCode(universe.workspace, url, pendingListeners);
         await inspectedPage.evaluate(iframeUrl => {
           const iframe = document.createElement('iframe');
           iframe.src = iframeUrl;
           document.body.appendChild(iframe);
         }, url);
         uiSourceCode = await uiSourceCodePromise;

         assert.strictEqual(uiSourceCode.url(), url);
         assert.strictEqual(uiSourceCode.project().type(), Workspace.Workspace.projectTypes.Network);
         assert.strictEqual(uiSourceCode.contentType(), Common.ResourceType.resourceTypes.Document);
         assert.strictEqual(uiSourceCode.mimeType(), 'text/html');

         const ownerTarget = Bindings.NetworkProject.NetworkProject.targetForUISourceCode(uiSourceCode);
         assert.isNotNull(ownerTarget);
         assert.notStrictEqual(ownerTarget, primaryTarget);
         assert.strictEqual(ownerTarget.type(), SDK.Target.Type.FRAME);
         assert.strictEqual(ownerTarget.parentTarget(), primaryTarget);
         assert.strictEqual(ownerTarget.model(SDK.ResourceTreeModel.ResourceTreeModel)?.mainFrame?.url, url);
       } finally {
         Common.EventTarget.removeEventListeners([...pendingListeners]);
         pendingListeners.clear();
         childTargetManager[Symbol.dispose]();
       }
     });
});

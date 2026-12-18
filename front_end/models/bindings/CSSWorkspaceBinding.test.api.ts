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

import * as Bindings from './bindings.js';

const {urlString} = Platform.DevToolsPath;

function waitUntil<T, Events, K extends keyof Events>(
    eventTarget: Common.EventTarget.EventTarget<Events>,
    eventType: K,
    getValue: (eventData?: Events[K]) => T | null,
    ): Promise<T> {
  const current = getValue();
  if (current !== null) {
    return Promise.resolve(current);
  }
  const {promise, resolve} = Promise.withResolvers<T>();
  const descriptor = eventTarget.addEventListener(eventType, event => {
    const value = getValue(event.data);
    if (value !== null) {
      eventTarget.removeEventListener(descriptor.eventType, descriptor.listener);
      resolve(value);
    }
  });
  return promise;
}

describe('CSSWorkspaceBinding API Test', () => {
  it('maps UI locations in an HTML document to inline style and script raw locations',
     async ({inspectedPage, universe}) => {
       const primaryTarget = universe.targetManager.primaryPageTarget();
       assert.isNotNull(primaryTarget);

       const cssModel = primaryTarget.model(SDK.CSSModel.CSSModel);
       assert.isNotNull(cssModel);
       const debuggerModel = primaryTarget.model(SDK.DebuggerModel.DebuggerModel);
       assert.isNotNull(debuggerModel);

       const resourceUrl =
           urlString`${`${inspectedPage.getResourcesPath()}/sources/inline-styles-scripts-locations.html`}`;

       const findNetworkUISourceCode = (): Workspace.UISourceCode.UISourceCode|null =>
           universe.workspace.uiSourceCodesForProjectType(Workspace.Workspace.projectTypes.Network)
               .find(code => code.url() === resourceUrl) ??
           null;

       const uiSourceCodePromise =
           waitUntil(universe.workspace, Workspace.Workspace.Events.UISourceCodeAdded, findNetworkUISourceCode);
       const styleSheetsPromise = waitUntil(cssModel, SDK.CSSModel.Events.StyleSheetAdded, () => {
         const headers = cssModel.headersForSourceURL(resourceUrl);
         return headers.length >= 2 ? headers : null;
       });
       const scriptsPromise = waitUntil(debuggerModel, SDK.DebuggerModel.Events.ParsedScriptSource, () => {
         const scripts = debuggerModel.scriptsForSourceURL(resourceUrl);
         return scripts.length >= 2 ? scripts : null;
       });

       await inspectedPage.goToResource('sources/inline-styles-scripts-locations.html');

       const [uiSourceCode] = await Promise.all([uiSourceCodePromise, styleSheetsPromise, scriptsPromise]);
       assert.strictEqual(Bindings.NetworkProject.NetworkProject.targetForUISourceCode(uiSourceCode), primaryTarget);

       const contentData = await uiSourceCode.requestContentData();
       assert.isFalse(TextUtils.ContentData.ContentData.isError(contentData));
       const content = TextUtils.ContentData.ContentData.textOr(contentData, '');

       const expectedLines = [
         '<!DOCTYPE html>',
         '<html>',
         '<head>',
         '    <meta charset="utf-8">',
         '    <title>Website</title>',
         '</head>',
         '<body>',
         '    <style>',
         '        body {',
         '            --var-1: one;',
         '        }',
         '    </style>',
         '    Hello World',
         '    <script>',
         '        function firstFunction() {',
         '        }',
         '    </script>',
         '    <style>body {--var-2: two;} </style><script>function secondFunction() { }</script>',
         '</body>',
         '</html>',
         '',
       ];
       assert.strictEqual(content, expectedLines.join('\n'));

       const sourceText = new TextUtils.Text.Text(content);
       assert.strictEqual(sourceText.lineCount(), 21);

       const cssLines: number[] = [];
       const debuggerLines: number[] = [];
       for (let line = 0; line < sourceText.lineCount(); ++line) {
         const cssLocations = universe.cssWorkspaceBinding.uiLocationToRawLocations(uiSourceCode.uiLocation(line, 0));
         for (const location of cssLocations) {
           assert.instanceOf(location, SDK.CSSModel.CSSLocation);
           const header = location.header();
           assert.isNotNull(header);
           assert.isTrue(header.containsLocation(line, 0));
           assert.strictEqual(location.lineNumber, line);
           assert.strictEqual(location.columnNumber, 0);
           cssLines.push(line);
         }

         const debuggerLocations =
             await universe.debuggerWorkspaceBinding.uiLocationToRawLocations(uiSourceCode, line, 0);
         for (const location of debuggerLocations) {
           assert.instanceOf(location, SDK.DebuggerModel.Location);
           const script = location.script();
           assert.isNotNull(script);
           assert.isTrue(script.containsLocation(line, 0));
           assert.strictEqual(location.lineNumber, line);
           assert.strictEqual(location.columnNumber, 0);
           debuggerLines.push(line);
         }
       }

       assert.deepEqual(cssLines, [8, 9, 10, 11]);
       assert.deepEqual(debuggerLines, [14, 15, 16]);
     });

  it('adds and removes the Network UISourceCode for a dynamically added and removed stylesheet',
     async ({inspectedPage, universe}) => {
       const resourceUrl =
           urlString`${`${inspectedPage.getResourcesPath()}/sources/network-uisourcecode-provider/style1.css`}`;

       const {promise: uiSourceCodeAddedPromise, resolve: resolveAdded} =
           Promise.withResolvers<Workspace.UISourceCode.UISourceCode>();
       const onAdded = (event: Common.EventTarget.EventTargetEvent<Workspace.UISourceCode.UISourceCode>): void => {
         if (event.data.url() === resourceUrl &&
             event.data.project().type() === Workspace.Workspace.projectTypes.Network) {
           resolveAdded(event.data);
         }
       };
       universe.workspace.addEventListener(Workspace.Workspace.Events.UISourceCodeAdded, onAdded);

       let addedUiSourceCode: Workspace.UISourceCode.UISourceCode;
       try {
         await inspectedPage.evaluate(stylesheetUrl => {
           const link = document.createElement('link');
           link.rel = 'stylesheet';
           link.href = stylesheetUrl;
           document.head.appendChild(link);
         }, resourceUrl);
         addedUiSourceCode = await uiSourceCodeAddedPromise;
       } finally {
         universe.workspace.removeEventListener(Workspace.Workspace.Events.UISourceCodeAdded, onAdded);
       }

       assert.strictEqual(addedUiSourceCode.url(), resourceUrl);
       assert.notStrictEqual(addedUiSourceCode.project().type(), Workspace.Workspace.projectTypes.ContentScripts);
       assert.strictEqual(addedUiSourceCode.project().type(), Workspace.Workspace.projectTypes.Network);
       assert.strictEqual(addedUiSourceCode.contentType(), Common.ResourceType.resourceTypes.Stylesheet);
       assert.strictEqual(addedUiSourceCode.mimeType(), 'text/css');
       assert.strictEqual(universe.workspace.uiSourceCodeForURL(resourceUrl), addedUiSourceCode);

       const contentData = await addedUiSourceCode.requestContentData();
       assert.isFalse(TextUtils.ContentData.ContentData.isError(contentData));
       const deferredContent = TextUtils.ContentData.ContentData.asDeferredContent(contentData);
       assert.isFalse(deferredContent.isEncoded);
       assert.strictEqual(deferredContent.content, [
         '/*',
         ' * Copyright 2026 The Chromium Authors',
         ' * Use of this source code is governed by a BSD-style license that can be',
         ' * found in the LICENSE file.',
         ' */',
         '',
         'body {}',
         '',
       ].join('\n'));

       const {promise: uiSourceCodeRemovedPromise, resolve: resolveRemoved} =
           Promise.withResolvers<Workspace.UISourceCode.UISourceCode>();
       const onRemoved = (event: Common.EventTarget.EventTargetEvent<Workspace.UISourceCode.UISourceCode>): void => {
         if (event.data.url() === resourceUrl) {
           resolveRemoved(event.data);
         }
       };
       universe.workspace.addEventListener(Workspace.Workspace.Events.UISourceCodeRemoved, onRemoved);

       let removedUiSourceCode: Workspace.UISourceCode.UISourceCode;
       try {
         await inspectedPage.evaluate(() => {
           const link = document.querySelector('link');
           if (!link?.parentElement) {
             throw new Error('Expected dynamically added <link> element');
           }
           link.parentElement.removeChild(link);
           return getComputedStyle(document.body).color;
         });
         removedUiSourceCode = await uiSourceCodeRemovedPromise;
       } finally {
         universe.workspace.removeEventListener(Workspace.Workspace.Events.UISourceCodeRemoved, onRemoved);
       }

       assert.strictEqual(removedUiSourceCode, addedUiSourceCode);
       assert.isNull(universe.workspace.uiSourceCodeForURL(resourceUrl));
     });

  it('retains shared Shadow DOM stylesheet bindings until the last shadow host detaches',
     async ({inspectedPage, universe}) => {
       const baseUrl = `${inspectedPage.getResourcesPath()}/sources/shadowdom-bindings`;
       const pageUrl = urlString`${`${baseUrl}/shadowdom-bindings.html`}`;
       const rawStyleSourceUrl = urlString`sourcemap-style.css`;
       const styleUrl = rawStyleSourceUrl;
       const scssUrl = urlString`${`${baseUrl}/resources/sourcemap-sass.scss`}`;
       const rawScriptSourceUrl = urlString`sourcemap-script.js`;
       const scriptUrl = urlString`${`${baseUrl}/sourcemap-script.js`}`;
       const tsUrl = urlString`${`${baseUrl}/resources/sourcemap-typescript.ts`}`;

       const pageUiSourceCodePromise = waitUntil(
           universe.workspace,
           Workspace.Workspace.Events.UISourceCodeAdded,
           added => {
             if (added) {
               return added.url() === pageUrl && added.project().type() === Workspace.Workspace.projectTypes.Network ?
                   added :
                   null;
             }
             return universe.workspace.uiSourceCodesForProjectType(Workspace.Workspace.projectTypes.Network)
                        .find(code => code.url() === pageUrl) ??
                 null;
           },
       );
       await inspectedPage.goToResource('sources/shadowdom-bindings/shadowdom-bindings.html');
       await pageUiSourceCodePromise;

       const isTrackedUISourceCode = (code: Workspace.UISourceCode.UISourceCode): boolean => {
         const url = code.url();
         return code.project().type() !== Workspace.Workspace.projectTypes.Service && !url.includes('pptr:') &&
             !url.includes('__puppeteer_evaluation_script__');
       };

       const primaryTarget = universe.targetManager.primaryPageTarget();
       assert.isNotNull(primaryTarget);
       const cssModel = primaryTarget.model(SDK.CSSModel.CSSModel);
       assert.isNotNull(cssModel);
       const debuggerModel = primaryTarget.model(SDK.DebuggerModel.DebuggerModel);
       assert.isNotNull(debuggerModel);
       const cssSourceMapManager = cssModel.sourceMapManager();
       const debuggerSourceMapManager = debuggerModel.sourceMapManager();

       const workspaceUrls = (): Platform.DevToolsPath.UrlString[] =>
           universe.workspace.uiSourceCodes().filter(isTrackedUISourceCode).map(code => code.url());

       // Step 1: Initial workspace state before any Shadow DOM is attached.
       assert.sameMembers(workspaceUrls(), [pageUrl]);

       const attachShadow = async(
           hostId: string,
           expectedCount: number,
           ): Promise<{header: SDK.CSSStyleSheetHeader.CSSStyleSheetHeader, script: SDK.Script.Script}> => {
         const existingHeaderIds = new Set(cssModel.headersForSourceURL(rawStyleSourceUrl).map(header => header.id));
         const existingScriptIds =
             new Set(debuggerModel.scriptsForSourceURL(rawScriptSourceUrl).map(script => script.scriptId));

         const headerPromise = waitUntil(cssModel, SDK.CSSModel.Events.StyleSheetAdded, () => {
           const headers = cssModel.headersForSourceURL(rawStyleSourceUrl);
           return headers.length === expectedCount ? headers.find(header => !existingHeaderIds.has(header.id)) ?? null :
                                                     null;
         });
         const cssSourceMapPromise = waitUntil(
             cssSourceMapManager,
             SDK.SourceMapManager.Events.SourceMapAttached,
             event =>
                 event && !existingHeaderIds.has(event.client.id) && event.sourceMap.sourceURLs().includes(scssUrl) ?
                 event.client :
                 null,
         );
         const scriptPromise = waitUntil(debuggerModel, SDK.DebuggerModel.Events.ParsedScriptSource, () => {
           const scripts = debuggerModel.scriptsForSourceURL(rawScriptSourceUrl);
           return scripts.length === expectedCount ?
               scripts.find(script => !existingScriptIds.has(script.scriptId)) ?? null :
               null;
         });
         const scriptSourceMapPromise = waitUntil(
             debuggerSourceMapManager,
             SDK.SourceMapManager.Events.SourceMapAttached,
             event => event && !existingScriptIds.has(event.client.scriptId) &&
                     event.sourceMap.sourceURLs().includes(tsUrl) ?
                 event.client :
                 null,
         );

         await inspectedPage.evaluate(id => {
           const template = document.getElementById('template') as HTMLTemplateElement | null;
           if (!template) {
             throw new Error('Expected #template element');
           }
           const host = document.createElement('div');
           host.id = id;
           const shadowRoot = host.attachShadow({mode: 'open'});
           shadowRoot.appendChild(document.importNode(template.content, true));
           document.body.appendChild(host);
         }, hostId);

         const [header, cssClient, script, scriptClient] =
             await Promise.all([headerPromise, cssSourceMapPromise, scriptPromise, scriptSourceMapPromise]);
         assert.strictEqual(cssClient, header);
         assert.strictEqual(scriptClient, script);
         await universe.cssWorkspaceBinding.pendingLiveLocationChangesPromise();
         return {header, script};
       };

       const detachShadow =
           async(hostId: string, header: SDK.CSSStyleSheetHeader.CSSStyleSheetHeader): Promise<void> => {
         const styleRemovedPromise = waitUntil(
             cssModel,
             SDK.CSSModel.Events.StyleSheetRemoved,
             removed => (removed === header ? removed : null),
         );
         const sourceMapDetachedPromise = waitUntil(
             cssSourceMapManager,
             SDK.SourceMapManager.Events.SourceMapDetached,
             event => (event?.client === header ? event : null),
         );

         await inspectedPage.evaluate(id => {
           const host = document.getElementById(id);
           if (!host) {
             throw new Error(`Expected shadow host #${id}`);
           }
           host.remove();
         }, hostId);

         await Promise.all([styleRemovedPromise, sourceMapDetachedPromise]);
         await universe.cssWorkspaceBinding.pendingLiveLocationChangesPromise();
       };

       // Step 2: Attach #shadow1 — adds VM script, style, scss, script, and ts UISourceCodes.
       const {header: header1, script: script1} = await attachShadow('shadow1', 1);

       const vmUrl1 = urlString`${`debugger:///VM${script1.scriptId} sourcemap-script.js`}`;
       assert.sameMembers(workspaceUrls(), [vmUrl1, styleUrl, scssUrl, scriptUrl, tsUrl, pageUrl]);

       const styleUISourceCode = universe.workspace.uiSourceCodeForURL(styleUrl);
       assert.isNotNull(styleUISourceCode);
       assert.strictEqual(styleUISourceCode.project().type(), Workspace.Workspace.projectTypes.Network);
       assert.strictEqual(universe.workspace.uiSourceCodeForURL(scssUrl)?.project().type(),
                          Workspace.Workspace.projectTypes.Network);
       assert.strictEqual(universe.workspace.uiSourceCodeForURL(scriptUrl)?.project().type(),
                          Workspace.Workspace.projectTypes.Network);
       assert.strictEqual(universe.workspace.uiSourceCodeForURL(tsUrl)?.project().type(),
                          Workspace.Workspace.projectTypes.Network);

       // Step 3: Attach #shadow2 — adds a second VM script while sharing CSS/SCSS/script/TS UISourceCodes.
       const {header: header2, script: script2} = await attachShadow('shadow2', 2);

       const vmUrl2 = urlString`${`debugger:///VM${script2.scriptId} sourcemap-script.js`}`;
       assert.sameMembers(workspaceUrls(), [vmUrl1, vmUrl2, styleUrl, scssUrl, scriptUrl, tsUrl, pageUrl]);
       assert.strictEqual(universe.workspace.uiSourceCodeForURL(styleUrl), styleUISourceCode);
       assert.sameMembers(
           universe.cssWorkspaceBinding.uiLocationToRawLocations(styleUISourceCode.uiLocation(0, 0))
               .map(location => location.header()?.id),
           [header1.id, header2.id],
       );

       // Step 4: Detach #shadow1 — removes header1 while retaining the shared CSS/SCSS and all script UISourceCodes.
       await detachShadow('shadow1', header1);
       assert.sameMembers(workspaceUrls(), [vmUrl1, vmUrl2, styleUrl, scssUrl, scriptUrl, tsUrl, pageUrl]);
       assert.deepEqual(cssModel.headersForSourceURL(rawStyleSourceUrl).map(header => header.id), [header2.id]);
       assert.strictEqual(universe.workspace.uiSourceCodeForURL(styleUrl), styleUISourceCode);
       assert.deepEqual(
           universe.cssWorkspaceBinding.uiLocationToRawLocations(styleUISourceCode.uiLocation(0, 0))
               .map(location => location.header()?.id),
           [header2.id],
       );

       // Step 5: Detach #shadow2 — removes shared stylesheet and SCSS UISourceCodes while retaining scripts.
       await detachShadow('shadow2', header2);
       assert.sameMembers(workspaceUrls(), [vmUrl1, vmUrl2, scriptUrl, tsUrl, pageUrl]);
       assert.isEmpty(cssModel.headersForSourceURL(rawStyleSourceUrl));
     });

  it('preserves and re-attaches CSS and debugger source-map bindings across suspendAllTargets and resumeAllTargets',
     async ({inspectedPage, universe}) => {
       const primaryTarget = universe.targetManager.primaryPageTarget();
       assert.isNotNull(primaryTarget);

       const resourceTreeModel = primaryTarget.model(SDK.ResourceTreeModel.ResourceTreeModel);
       assert.isNotNull(resourceTreeModel);
       const cssModel = primaryTarget.model(SDK.CSSModel.CSSModel);
       assert.isNotNull(cssModel);
       const debuggerModel = primaryTarget.model(SDK.DebuggerModel.DebuggerModel);
       assert.isNotNull(debuggerModel);

       const emptyPageUrl = urlString`${inspectedPage.domain()}/test/e2e/resources/empty.html`;
       const resourcesUrl = inspectedPage.getResourcesPath();
       const frameHtmlUrl = urlString`${resourcesUrl}/sources/sourcemap-origin.html`;
       const cssUrl = urlString`${resourcesUrl}/sources/sourcemap-origin.css`;
       const cssMapUrl = urlString`${resourcesUrl}/sources/sourcemap-origin.css.map`;
       const scssUrl = urlString`${resourcesUrl}/sources/sourcemap-origin.scss`;
       const minJsUrl = urlString`${resourcesUrl}/sources/sourcemap-origin.min.js`;
       const minJsMapUrl = urlString`${resourcesUrl}/sources/sourcemap-origin.min.js.map`;
       const jsUrl = urlString`${resourcesUrl}/sources/sourcemap-origin.js`;
       const clashJsUrl = urlString`${resourcesUrl}/sources/sourcemap-origin.clash.js`;

       // Ignore internal :sourcemap service stubs and Puppeteer evaluation wrappers.
       const isTrackedUISourceCode = (code: Workspace.UISourceCode.UISourceCode): boolean => {
         const url = code.url();
         return code.project().type() !== Workspace.Workspace.projectTypes.Service && !url.includes('pptr:') &&
             !url.includes('__puppeteer_evaluation_script__');
       };
       const networkUISourceCodes = (): Workspace.UISourceCode.UISourceCode[] =>
           universe.workspace.uiSourceCodesForProjectType(Workspace.Workspace.projectTypes.Network)
               .filter(isTrackedUISourceCode);
       const snapshotNetworkURLs = (): Platform.DevToolsPath.UrlString[] =>
           networkUISourceCodes().map(code => code.url()).sort();
       const snapshotDebuggerURLs = (): Platform.DevToolsPath.UrlString[] =>
           universe.workspace.uiSourceCodesForProjectType(Workspace.Workspace.projectTypes.Debugger)
               .filter(isTrackedUISourceCode)
               .map(code => code.url())
               .sort();

       const removedUISourceCodeUrls: Platform.DevToolsPath.UrlString[] = [];
       const removedProjectUrls: Platform.DevToolsPath.UrlString[] = [];
       const onUISourceCodeRemoved =
           (event: Common.EventTarget.EventTargetEvent<Workspace.UISourceCode.UISourceCode>): void => {
             if (isTrackedUISourceCode(event.data)) {
               removedUISourceCodeUrls.push(event.data.url());
             }
           };
       const onProjectRemoved = (event: Common.EventTarget.EventTargetEvent<Workspace.Workspace.Project>): void => {
         if (event.data.type() === Workspace.Workspace.projectTypes.Service) {
           return;
         }
         for (const code of event.data.uiSourceCodes()) {
           if (isTrackedUISourceCode(code)) {
             removedProjectUrls.push(code.url());
           }
         }
       };
       universe.workspace.addEventListener(Workspace.Workspace.Events.UISourceCodeRemoved, onUISourceCodeRemoved);
       universe.workspace.addEventListener(Workspace.Workspace.Events.ProjectRemoved, onProjectRemoved);

       try {
         // Step 1: Initial workspace before attaching frames.
         assert.isFalse(universe.targetManager.allTargetsSuspended());
         assert.isTrue(cssModel.isEnabled());
         assert.isTrue(debuggerModel.debuggerEnabled());
         assert.deepEqual(snapshotNetworkURLs(), [emptyPageUrl]);
         assert.deepEqual(snapshotDebuggerURLs(), []);
         assert.isEmpty(removedUISourceCodeUrls);
         assert.isEmpty(removedProjectUrls);

         const waitForSourceMapBindings = async(expectedCount: number): Promise<void> => {
           const cssSourceMapsPromise = waitUntil(
               cssModel.sourceMapManager(),
               SDK.SourceMapManager.Events.SourceMapAttached,
               () => {
                 const headers = cssModel.headersForSourceURL(cssUrl).filter(
                     header => cssModel.sourceMapManager().sourceMapForClient(header)?.url() === cssMapUrl);
                 return headers.length === expectedCount ? headers : null;
               },
           );
           const scriptSourceMapsPromise = waitUntil(
               debuggerModel.sourceMapManager(),
               SDK.SourceMapManager.Events.SourceMapAttached,
               () => {
                 const minScripts = debuggerModel.scripts().filter(
                     script => script.sourceURL === minJsUrl &&
                         debuggerModel.sourceMapManager().sourceMapForClient(script)?.url() === minJsMapUrl);
                 const clashScripts = debuggerModel.scripts().filter(
                     script => script.sourceURL === clashJsUrl &&
                         Boolean(debuggerModel.sourceMapManager().sourceMapForClient(script)?.sourceURLs().includes(
                             clashJsUrl)));
                 return minScripts.length === expectedCount && clashScripts.length === expectedCount ? true : null;
               },
           );
           const workspaceUISourceCodesPromise = waitUntil(
               universe.workspace,
               Workspace.Workspace.Events.UISourceCodeAdded,
               () => {
                 const codes = networkUISourceCodes();
                 const frameHtmlCount = codes.filter(code => code.url() === frameHtmlUrl).length;
                 const cssCount = codes.filter(code => code.url() === cssUrl).length;
                 const scssCount = codes.filter(code => code.url() === scssUrl).length;
                 const jsCount = codes.filter(code => code.url() === jsUrl).length;
                 const minCount = codes.filter(code => code.url() === minJsUrl).length;
                 const clashScriptCount =
                     codes
                         .filter(code => code.url() === clashJsUrl &&
                                     code.contentType() === Common.ResourceType.resourceTypes.Script)
                         .length;
                 const clashSourceMapCount =
                     codes
                         .filter(code => code.url() === clashJsUrl &&
                                     code.contentType() === Common.ResourceType.resourceTypes.SourceMapScript)
                         .length;
                 const debuggerUrls = snapshotDebuggerURLs();
                 const debuggerMinCount = debuggerUrls.filter(url => url.endsWith(' sourcemap-origin.min.js')).length;
                 const debuggerClashCount =
                     debuggerUrls.filter(url => url.endsWith(' sourcemap-origin.clash.js')).length;
                 return frameHtmlCount === 1 && cssCount === 1 && scssCount === 1 && jsCount === 1 &&
                         minCount === expectedCount && clashScriptCount === expectedCount &&
                         clashSourceMapCount === 1 && debuggerMinCount === expectedCount &&
                         debuggerClashCount === expectedCount ?
                     true :
                     null;
               },
           );
           await Promise.all([cssSourceMapsPromise, scriptSourceMapsPromise, workspaceUISourceCodesPromise]);
           await Promise.all([
             universe.cssWorkspaceBinding.pendingLiveLocationChangesPromise(),
             universe.debuggerWorkspaceBinding.pendingLiveLocationChangesPromise(),
           ]);
         };

         const attachFrame =
             async(frameName: string, expectedCount: number): Promise<SDK.ResourceTreeModel.ResourceTreeFrame> => {
           const bindingsReady = waitForSourceMapBindings(expectedCount);
           await inspectedPage.evaluate(async (id, url) => {
             const iframe = document.createElement('iframe');
             iframe.id = id;
             iframe.name = id;
             await new Promise<void>((resolve, reject) => {
               iframe.onload = () => resolve();
               iframe.onerror = () => reject(new Error(`Failed to load ${url}`));
               iframe.src = url;
               document.body.appendChild(iframe);
             });
           }, frameName, frameHtmlUrl);
           await bindingsReady;
           const frame = resourceTreeModel.frames().find(candidate => candidate.name === frameName);
           assert.exists(frame);
           assert.strictEqual(frame.url, frameHtmlUrl);
           return frame;
         };

         const expectSharedFrames = (urls: Platform.DevToolsPath.UrlString[],
                                     expectedFrames: SDK.ResourceTreeModel.ResourceTreeFrame[]): void => {
           const expectedIds = expectedFrames.map(frame => frame.id);
           for (const url of urls) {
             const matches = networkUISourceCodes().filter(code => code.url() === url);
             assert.lengthOf(matches, 1, `Expected a single Network UISourceCode for ${url}`);
             const actualIds =
                 Bindings.NetworkProject.NetworkProject.framesForUISourceCode(matches[0]).map(frame => frame.id);
             assert.sameMembers(actualIds, expectedIds, `Unexpected frame attributions for ${url}`);
           }
         };

         const expectScriptFrameBreakdown = (expectedFrames: SDK.ResourceTreeModel.ResourceTreeFrame[]): void => {
           const expectedIds = expectedFrames.map(frame => frame.id);
           const minJsCodes = networkUISourceCodes().filter(code => code.url() === minJsUrl);
           assert.lengthOf(minJsCodes, expectedIds.length);
           assert.sameMembers(
               minJsCodes.flatMap(
                   code => Bindings.NetworkProject.NetworkProject.framesForUISourceCode(code).map(frame => frame.id)),
               expectedIds,
           );

           const clashScripts = networkUISourceCodes().filter(
               code => code.url() === clashJsUrl && code.contentType() === Common.ResourceType.resourceTypes.Script);
           assert.lengthOf(clashScripts, expectedIds.length);
           assert.sameMembers(
               clashScripts.flatMap(
                   code => Bindings.NetworkProject.NetworkProject.framesForUISourceCode(code).map(frame => frame.id)),
               expectedIds,
           );

           const clashSourceMaps = networkUISourceCodes().filter(
               code => code.url() === clashJsUrl &&
                   code.contentType() === Common.ResourceType.resourceTypes.SourceMapScript);
           assert.lengthOf(clashSourceMaps, 1);
           assert.sameMembers(
               Bindings.NetworkProject.NetworkProject.framesForUISourceCode(clashSourceMaps[0]).map(frame => frame.id),
               expectedIds,
           );
         };

         const expectedDebuggerURLsForScripts = (): Platform.DevToolsPath.UrlString[] => {
           const minScripts = debuggerModel.scriptsForSourceURL(minJsUrl);
           const clashScripts = debuggerModel.scriptsForSourceURL(clashJsUrl);
           return [
             ...minScripts.map(script => urlString`${`debugger:///VM${script.scriptId} sourcemap-origin.min.js`}`),
             ...clashScripts.map(script => urlString`${`debugger:///VM${script.scriptId} sourcemap-origin.clash.js`}`),
           ].sort();
         };

         // Step 2: Attach two iframes sharing source-mapped CSS and JS resources.
         const frame1 = await attachFrame('frame1', 1);
         assert.isEmpty(removedUISourceCodeUrls);
         assert.isEmpty(removedProjectUrls);
         const frame2 = await attachFrame('frame2', 2);
         // Attaching frame2 recreates shared SCSS and JS source-map UISourceCodes.
         assert.lengthOf(removedUISourceCodeUrls, 3);
         assert.sameMembers(removedUISourceCodeUrls, [clashJsUrl, jsUrl, scssUrl]);
         assert.isEmpty(removedProjectUrls);
         assert.notStrictEqual(frame1.id, frame2.id);

         const expectedFullNetworkURLs = [
           emptyPageUrl,
           frameHtmlUrl,
           cssUrl,
           scssUrl,
           minJsUrl,
           minJsUrl,
           jsUrl,
           clashJsUrl,
           clashJsUrl,
           clashJsUrl,
         ].sort();
         assert.deepEqual(snapshotNetworkURLs(), expectedFullNetworkURLs);

         const preSuspendDebuggerURLs = snapshotDebuggerURLs();
         const expectedPreSuspendDebuggerURLs = expectedDebuggerURLsForScripts();
         assert.lengthOf(expectedPreSuspendDebuggerURLs, 4);
         assert.deepEqual(preSuspendDebuggerURLs, expectedPreSuspendDebuggerURLs);
         for (const url of preSuspendDebuggerURLs) {
           assert.match(url, /^debugger:\/\/\/VM\d+ sourcemap-origin\.(clash|min)\.js$/);
         }

         expectSharedFrames([frameHtmlUrl, cssUrl, scssUrl, jsUrl], [frame1, frame2]);
         expectScriptFrameBreakdown([frame1, frame2]);

         // Step 3: Suspend targets — removes stylesheet, source-map, and script UISourceCodes, keeping documents.
         removedUISourceCodeUrls.length = 0;
         removedProjectUrls.length = 0;
         await universe.targetManager.suspendAllTargets();

         assert.isTrue(universe.targetManager.allTargetsSuspended());
         assert.isFalse(cssModel.isEnabled());
         assert.isFalse(debuggerModel.debuggerEnabled());
         assert.isEmpty(cssModel.allStyleSheets());
         assert.isEmpty(debuggerModel.scripts());
         // Detaching the first stylesheet header recreates scssUrl before the second removes it.
         assert.sameMembers(removedUISourceCodeUrls, [
           cssUrl,
           scssUrl,
           scssUrl,
           jsUrl,
           clashJsUrl,
         ]);
         assert.sameMembers(removedProjectUrls, [
           minJsUrl,
           minJsUrl,
           clashJsUrl,
           clashJsUrl,
           ...preSuspendDebuggerURLs,
         ]);
         assert.deepEqual(snapshotNetworkURLs(), [emptyPageUrl, frameHtmlUrl].sort());
         assert.deepEqual(snapshotDebuggerURLs(), []);
         expectSharedFrames([frameHtmlUrl], [frame1, frame2]);

         // Step 4: Detach frame1 while suspended — keeps document UISourceCode, leaves frame2.
         removedUISourceCodeUrls.length = 0;
         removedProjectUrls.length = 0;
         const frame1DetachedPromise = waitUntil(
             resourceTreeModel,
             SDK.ResourceTreeModel.Events.FrameDetached,
             event => (event?.frame === frame1 ? event.frame : null),
         );
         await inspectedPage.evaluate(() => {
           const frame = document.getElementById('frame1');
           if (!frame) {
             throw new Error('Expected #frame1 element');
           }
           frame.remove();
         });
         const detachedFrame = await frame1DetachedPromise;
         assert.strictEqual(detachedFrame.id, frame1.id);

         assert.isNull(resourceTreeModel.frameForId(frame1.id));
         assert.isNotNull(resourceTreeModel.frameForId(frame2.id));
         assert.isEmpty(removedUISourceCodeUrls);
         assert.isEmpty(removedProjectUrls);
         assert.deepEqual(snapshotNetworkURLs(), [emptyPageUrl, frameHtmlUrl].sort());
         assert.deepEqual(snapshotDebuggerURLs(), []);
         expectSharedFrames([frameHtmlUrl], [frame2]);

         // Step 5: Resume targets — restores CSS/SCSS/JS/source-map bindings solely for surviving frame2.
         removedUISourceCodeUrls.length = 0;
         removedProjectUrls.length = 0;
         const resumeBindingsReady = waitForSourceMapBindings(1);
         await Promise.all([universe.targetManager.resumeAllTargets(), resumeBindingsReady]);

         assert.isFalse(universe.targetManager.allTargetsSuspended());
         assert.isTrue(cssModel.isEnabled());
         assert.isTrue(debuggerModel.debuggerEnabled());
         assert.isEmpty(removedUISourceCodeUrls);
         assert.isEmpty(removedProjectUrls);
         assert.lengthOf(cssModel.headersForSourceURL(cssUrl), 1);
         assert.deepEqual(
             snapshotNetworkURLs(),
             [
               emptyPageUrl,
               frameHtmlUrl,
               cssUrl,
               scssUrl,
               minJsUrl,
               jsUrl,
               clashJsUrl,
               clashJsUrl,
             ].sort(),
         );
         const postResumeDebuggerURLs = snapshotDebuggerURLs();
         const expectedPostResumeDebuggerURLs = expectedDebuggerURLsForScripts();
         assert.lengthOf(expectedPostResumeDebuggerURLs, 2);
         assert.deepEqual(postResumeDebuggerURLs, expectedPostResumeDebuggerURLs);
         for (const url of postResumeDebuggerURLs) {
           assert.match(url, /^debugger:\/\/\/VM\d+ sourcemap-origin\.(clash|min)\.js$/);
         }
         expectSharedFrames([frameHtmlUrl, cssUrl, scssUrl, jsUrl], [frame2]);
         expectScriptFrameBreakdown([frame2]);
       } finally {
         universe.workspace.removeEventListener(Workspace.Workspace.Events.UISourceCodeRemoved, onUISourceCodeRemoved);
         universe.workspace.removeEventListener(Workspace.Workspace.Events.ProjectRemoved, onProjectRemoved);
       }
     });
});

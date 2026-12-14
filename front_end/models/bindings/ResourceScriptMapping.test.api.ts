// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';

import {describe, it} from '../../../test/api/mocha-interface.js';
import * as Common from '../../core/common/common.js';
import * as Platform from '../../core/platform/platform.js';
import * as TextUtils from '../../core/text_utils/text_utils.js';
import * as Workspace from '../workspace/workspace.js';

describe('ResourceScriptMapping', () => {
  it('creates a Network UISourceCode with content and mime type for a dynamically added script',
     async ({inspectedPage, universe}) => {
       const url = Platform.DevToolsPath.urlString`${
           inspectedPage.getResourcesPath()}/sources/network-uisourcecode-provider/script1.js`;

       const {promise: uiSourceCodePromise, resolve} = Promise.withResolvers<Workspace.UISourceCode.UISourceCode>();
       const onAdded = (event: Common.EventTarget.EventTargetEvent<Workspace.UISourceCode.UISourceCode>): void => {
         if (event.data.url() === url && event.data.project().type() === Workspace.Workspace.projectTypes.Network) {
           resolve(event.data);
         }
       };
       universe.workspace.addEventListener(Workspace.Workspace.Events.UISourceCodeAdded, onAdded);

       let uiSourceCode: Workspace.UISourceCode.UISourceCode;
       try {
         await inspectedPage.evaluate(scriptUrl => {
           const script = document.createElement('script');
           script.src = scriptUrl;
           document.head.appendChild(script);
         }, url);
         uiSourceCode = await uiSourceCodePromise;
       } finally {
         universe.workspace.removeEventListener(Workspace.Workspace.Events.UISourceCodeAdded, onAdded);
       }

       assert.strictEqual(uiSourceCode.url(), url);
       assert.notStrictEqual(uiSourceCode.project().type(), Workspace.Workspace.projectTypes.ContentScripts);
       assert.strictEqual(uiSourceCode.project().type(), Workspace.Workspace.projectTypes.Network);
       assert.strictEqual(uiSourceCode.contentType(), Common.ResourceType.resourceTypes.Script);
       assert.strictEqual(uiSourceCode.mimeType(), 'text/javascript');

       const contentData = await uiSourceCode.requestContentData();
       assert.isFalse(TextUtils.ContentData.ContentData.isError(contentData));
       const deferredContent = TextUtils.ContentData.ContentData.asDeferredContent(contentData);
       assert.isFalse(deferredContent.isEncoded);
       assert.strictEqual(deferredContent.content, [
         '// Copyright 2026 The Chromium Authors',
         '// Use of this source code is governed by a BSD-style license that can be',
         '// found in the LICENSE file.',
         '',
         'function f1() {}',
         '',
       ].join('\n'));
     });
});

// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';

import {describe, it} from '../../../test/api/mocha-interface.js';
import * as Common from '../../core/common/common.js';
import * as Platform from '../../core/platform/platform.js';

// eslint-disable-next-line @devtools/es-modules-import
import {MultiFrameBindingsHarness} from './ApiTestHelpers.js';
import * as Bindings from './bindings.js';

describe('DebuggerWorkspaceBinding API Test', () => {
  it('updates source-mapped UISourceCodes across live iframe attach and detach', async ({inspectedPage, universe}) => {
    const harness = new MultiFrameBindingsHarness({inspectedPage, universe});

    try {
      // Step 1: Initial workspace before attaching frames.
      assert.deepEqual(harness.snapshotNetworkURLs(), [harness.emptyPageUrl]);
      assert.deepEqual(harness.snapshotDebuggerURLs(), []);
      assert.isEmpty(harness.removedUISourceCodeUrls);
      assert.isEmpty(harness.removedProjectUrls);

      // Step 2: Attach two iframes sharing source-mapped CSS and JS resources.
      const frame1 = await harness.attachFrame('frame1', 1);
      assert.isEmpty(harness.removedUISourceCodeUrls);
      assert.isEmpty(harness.removedProjectUrls);

      const frame2 = await harness.attachFrame('frame2', 2);
      assert.notStrictEqual(frame1.frame.id, frame2.frame.id);
      // Attaching frame2 recreates shared source-map UISourceCodes while keeping both frames attributed.
      assert.lengthOf(harness.removedUISourceCodeUrls, 3);
      assert.sameMembers(harness.removedUISourceCodeUrls, [harness.clashJsUrl, harness.jsUrl, harness.scssUrl]);
      assert.isEmpty(harness.removedProjectUrls);

      assert.deepEqual(
          harness.snapshotNetworkURLs(),
          [
            harness.emptyPageUrl,
            harness.frameHtmlUrl,
            harness.cssUrl,
            harness.scssUrl,
            harness.minJsUrl,
            harness.minJsUrl,
            harness.jsUrl,
            harness.clashJsUrl,
            harness.clashJsUrl,
            harness.clashJsUrl,
          ].sort(Platform.StringUtilities.caseInsensetiveComparator),
      );

      const expectedDebuggerURLs = [
        frame1.minVmUrl,
        frame1.clashVmUrl,
        frame2.minVmUrl,
        frame2.clashVmUrl,
      ].sort(Platform.StringUtilities.caseInsensetiveComparator);
      assert.deepEqual(harness.snapshotDebuggerURLs(), expectedDebuggerURLs);

      const frameUISourceCode = harness.networkUISourceCodes().find(code => code.url() === harness.frameHtmlUrl);
      const cssUISourceCode = harness.networkUISourceCodes().find(code => code.url() === harness.cssUrl);
      const initialScssUISourceCode = harness.networkUISourceCodes().find(code => code.url() === harness.scssUrl);
      const jsUISourceCode = harness.networkUISourceCodes().find(code => code.url() === harness.jsUrl);
      const clashSourceMapUISourceCode = harness.networkUISourceCodes().find(
          code => code.url() === harness.clashJsUrl &&
              code.contentType() === Common.ResourceType.resourceTypes.SourceMapScript);
      assert.exists(frameUISourceCode);
      assert.exists(cssUISourceCode);
      assert.exists(initialScssUISourceCode);
      assert.exists(jsUISourceCode);
      assert.exists(clashSourceMapUISourceCode);

      const frame1MinUISourceCode = universe.debuggerWorkspaceBinding.uiSourceCodeForScript(frame1.minScript);
      const frame2MinUISourceCode = universe.debuggerWorkspaceBinding.uiSourceCodeForScript(frame2.minScript);
      const frame1ClashUISourceCode = universe.debuggerWorkspaceBinding.uiSourceCodeForScript(frame1.clashScript);
      const frame2ClashUISourceCode = universe.debuggerWorkspaceBinding.uiSourceCodeForScript(frame2.clashScript);
      assert.exists(frame1MinUISourceCode);
      assert.exists(frame2MinUISourceCode);
      assert.exists(frame1ClashUISourceCode);
      assert.exists(frame2ClashUISourceCode);
      assert.notStrictEqual(frame1MinUISourceCode, frame2MinUISourceCode);
      assert.notStrictEqual(frame1ClashUISourceCode, frame2ClashUISourceCode);
      assert.strictEqual(frame1MinUISourceCode.url(), harness.minJsUrl);
      assert.strictEqual(frame2MinUISourceCode.url(), harness.minJsUrl);
      assert.strictEqual(frame1ClashUISourceCode.url(), harness.clashJsUrl);
      assert.strictEqual(frame2ClashUISourceCode.url(), harness.clashJsUrl);

      harness.expectSharedFrames(
          [harness.frameHtmlUrl, harness.cssUrl, harness.scssUrl, harness.jsUrl],
          [frame1.frame, frame2.frame],
      );
      assert.sameMembers(
          Bindings.NetworkProject.NetworkProject.framesForUISourceCode(clashSourceMapUISourceCode)
              .map(frame => frame.id),
          [frame1.frame.id, frame2.frame.id],
      );
      assert.sameMembers(
          Bindings.NetworkProject.NetworkProject.framesForUISourceCode(frame1MinUISourceCode).map(frame => frame.id),
          [frame1.frame.id],
      );
      assert.sameMembers(
          Bindings.NetworkProject.NetworkProject.framesForUISourceCode(frame2MinUISourceCode).map(frame => frame.id),
          [frame2.frame.id],
      );
      assert.sameMembers(
          (await universe.debuggerWorkspaceBinding.uiLocationToRawLocations(jsUISourceCode, 0, 0))
              .map(location => location.script()),
          [frame1.minScript, frame2.minScript],
      );
      assert.sameMembers(
          [...new Set(universe.cssWorkspaceBinding.uiLocationToRawLocations(initialScssUISourceCode.uiLocation(0, 0))
                          .map(location => location.styleSheetId))],
          [frame1.cssHeader.id, frame2.cssHeader.id],
      );

      // Step 3: Detach frame1 — removes frame1's per-frame scripts while frame2 preserves shared UISourceCodes.
      harness.clearRemovedUrls();
      await harness.detachFrame(frame1);

      assert.isNull(harness.resourceTreeModel.frameForId(frame1.frame.id));
      assert.isNotNull(harness.resourceTreeModel.frameForId(frame2.frame.id));
      assert.strictEqual(
          universe.debuggerWorkspaceBinding.uiSourceCodeForScript(frame1.minScript)?.url(),
          frame1.minVmUrl,
      );
      assert.strictEqual(
          universe.debuggerWorkspaceBinding.uiSourceCodeForScript(frame1.clashScript)?.url(),
          frame1.clashVmUrl,
      );
      assert.strictEqual(
          universe.debuggerWorkspaceBinding.uiSourceCodeForScript(frame2.minScript),
          frame2MinUISourceCode,
      );
      assert.strictEqual(
          universe.debuggerWorkspaceBinding.uiSourceCodeForScript(frame2.clashScript),
          frame2ClashUISourceCode,
      );

      // SASSSourceMapping recreates scssUrl while preserving frame2's attribution.
      const survivingScssUISourceCode = harness.networkUISourceCodes().find(code => code.url() === harness.scssUrl);
      assert.exists(survivingScssUISourceCode);
      assert.notStrictEqual(survivingScssUISourceCode, initialScssUISourceCode);
      assert.strictEqual(
          harness.networkUISourceCodes().find(code => code.url() === harness.frameHtmlUrl),
          frameUISourceCode,
      );
      assert.strictEqual(
          harness.networkUISourceCodes().find(code => code.url() === harness.cssUrl),
          cssUISourceCode,
      );
      assert.strictEqual(
          harness.networkUISourceCodes().find(code => code.url() === harness.jsUrl),
          jsUISourceCode,
      );

      assert.deepEqual(harness.removedUISourceCodeUrls, [harness.scssUrl]);
      assert.sameMembers(harness.removedProjectUrls, [harness.minJsUrl, harness.clashJsUrl]);
      assert.deepEqual(
          harness.snapshotNetworkURLs(),
          [
            harness.emptyPageUrl,
            harness.frameHtmlUrl,
            harness.cssUrl,
            harness.scssUrl,
            harness.minJsUrl,
            harness.jsUrl,
            harness.clashJsUrl,
            harness.clashJsUrl,
          ].sort(Platform.StringUtilities.caseInsensetiveComparator),
      );
      assert.deepEqual(harness.snapshotDebuggerURLs(), expectedDebuggerURLs);

      harness.expectSharedFrames(
          [harness.frameHtmlUrl, harness.cssUrl, harness.scssUrl, harness.jsUrl],
          [frame2.frame],
      );
      assert.sameMembers(
          Bindings.NetworkProject.NetworkProject.framesForUISourceCode(clashSourceMapUISourceCode)
              .map(frame => frame.id),
          [frame2.frame.id],
      );
      assert.sameMembers(
          Bindings.NetworkProject.NetworkProject.framesForUISourceCode(frame2MinUISourceCode).map(frame => frame.id),
          [frame2.frame.id],
      );
      assert.sameMembers(
          (await universe.debuggerWorkspaceBinding.uiLocationToRawLocations(jsUISourceCode, 0, 0))
              .map(location => location.script()),
          [frame2.minScript],
      );
      assert.sameMembers(
          [...new Set(universe.cssWorkspaceBinding.uiLocationToRawLocations(survivingScssUISourceCode.uiLocation(0, 0))
                          .map(location => location.styleSheetId))],
          [frame2.cssHeader.id],
      );

      // Step 4: Detach frame2 — removes all remaining shared frame and source-map UISourceCodes.
      harness.clearRemovedUrls();
      await harness.detachFrame(frame2);

      assert.isNull(harness.resourceTreeModel.frameForId(frame2.frame.id));
      assert.strictEqual(
          universe.debuggerWorkspaceBinding.uiSourceCodeForScript(frame2.minScript)?.url(),
          frame2.minVmUrl,
      );
      assert.strictEqual(
          universe.debuggerWorkspaceBinding.uiSourceCodeForScript(frame2.clashScript)?.url(),
          frame2.clashVmUrl,
      );

      assert.sameMembers(
          harness.removedUISourceCodeUrls,
          [harness.frameHtmlUrl, harness.cssUrl, harness.scssUrl, harness.jsUrl, harness.clashJsUrl],
      );
      assert.sameMembers(harness.removedProjectUrls, [harness.minJsUrl, harness.clashJsUrl]);
      assert.deepEqual(harness.snapshotNetworkURLs(), [harness.emptyPageUrl]);
      assert.deepEqual(harness.snapshotDebuggerURLs(), expectedDebuggerURLs);

      assert.deepEqual(await universe.debuggerWorkspaceBinding.uiLocationToRawLocations(jsUISourceCode, 0, 0), []);
      assert.deepEqual(
          universe.cssWorkspaceBinding.uiLocationToRawLocations(survivingScssUISourceCode.uiLocation(0, 0)),
          [],
      );
    } finally {
      harness.dispose();
    }
  });
});

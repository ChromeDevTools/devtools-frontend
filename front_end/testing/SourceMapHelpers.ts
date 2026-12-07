// Copyright 2022 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import sinon from 'sinon';

import type * as Host from '../core/host/host.js';
import * as SDK from '../core/sdk/sdk.js';
import type * as Protocol from '../generated/protocol.js';
import * as Bindings from '../models/bindings/bindings.js';
import * as Workspace from '../models/workspace/workspace.js';

import {MockCDPConnection} from './MockCDPConnection.js';
import {dispatchEvent} from './MockConnection.js';
import {isTestUniverseGlobalContext} from './TestUniverse.js';

export interface LoadResult {
  success: boolean;
  content: string;
  errorDescription: Host.ResourceLoader.LoadErrorDescription;
}

export function setupPageResourceLoaderForSourceMap(sourceMapContent: string): void {
  if (isTestUniverseGlobalContext()) {
    sinon.stub(SDK.PageResourceLoader.PageResourceLoader.instance(), 'loadResource').resolves({
      content: sourceMapContent,
    });
    return;
  }
  const loadSourceMap = async (_url: string) => {
    return {
      success: true,
      content: sourceMapContent,
      errorDescription: {message: '', statusCode: 0, netError: 0, netErrorName: '', urlValid: true},
    };
  };
  SDK.PageResourceLoader.PageResourceLoader.instance(
      {forceNew: true, loadOverride: loadSourceMap, maxConcurrentLoads: 1});
}

export async function loadBasicSourceMapExample(target: SDK.Target.Target):
    Promise<{sourceMap: SDK.SourceMap.SourceMap, script: SDK.Script.Script}> {
  const SCRIPT_ID = '25' as Protocol.Runtime.ScriptId;

  const SCRIPT_URL = 'file://main.js';

  // Generated with:
  // `terser main.js --mangle --toplevel  --output gen.js  --source-map url='gen.js.map'` v5.15.0
  const SCRIPT_SOURCE =
      'function n(){o("hi");console.log("done")}function o(n){const o=performance.now();while(performance.now()-o<n);}n();o(200);\n//# sourceMappingURL=gen.js.map';

  const SOURCE_MAP = {
    version: 3,
    names: ['sayHi', 'someFunction', 'console', 'log', 'breakDuration', 'started', 'performance', 'now'],
    sources: ['main.js'],
    mappings:
        'AAAA,SAASA,IACLC,EAAW,MACXC,QAAQC,IAAI,OAChB,CAEA,SAASF,EAAWG,GAChB,MAAMC,EAAUC,YAAYC,MAC5B,MAAQD,YAAYC,MAAQF,EAAWD,GAC3C,CAEAJ,IACAC,EAAW',
  };

  const SOURCE_MAP_URL = 'file://gen.js.map';

  const workspace = Workspace.Workspace.WorkspaceImpl.instance();
  const targetManager = SDK.TargetManager.TargetManager.instance();

  let pageResourceLoader: SDK.PageResourceLoader.PageResourceLoader;
  if (isTestUniverseGlobalContext()) {
    Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance();
    pageResourceLoader = SDK.PageResourceLoader.PageResourceLoader.instance();
    sinon.stub(pageResourceLoader, 'loadResource').resolves({content: JSON.stringify(SOURCE_MAP)});
  } else {
    const resourceMapping = new Bindings.ResourceMapping.ResourceMapping(targetManager, workspace);
    const ignoreListManager = Workspace.IgnoreListManager.IgnoreListManager.instance({forceNew: true});
    Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance({
      forceNew: true,
      resourceMapping,
      targetManager,
      workspace,
      ignoreListManager,
    });
    pageResourceLoader = SDK.PageResourceLoader.PageResourceLoader.instance({
      forceNew: true,
      loadOverride: async (_: string) => ({
        success: true,
        content: JSON.stringify(SOURCE_MAP),
        errorDescription: {message: '', statusCode: 0, netError: 0, netErrorName: '', urlValid: true},
      }),
      maxConcurrentLoads: 1,
    });
  }
  sinon.stub(target.targetManager().context, 'get')
      .callThrough()
      .withArgs(SDK.PageResourceLoader.PageResourceLoader)
      .returns(pageResourceLoader);

  const debuggerModel = target.model(SDK.DebuggerModel.DebuggerModel);
  let sourceMapAttachedCallback = () => {};
  const sourceMapAttachedPromise = new Promise<void>(res => {
    sourceMapAttachedCallback = res;
  });
  if (!debuggerModel) {
    throw new Error('DebuggerModel was unexpectedly not found');
  }
  debuggerModel.sourceMapManager().addEventListener(
      SDK.SourceMapManager.Events.SourceMapAttached, sourceMapAttachedCallback);
  const connection = target.router()?.connection;
  if (!connection || !(connection instanceof MockCDPConnection)) {
    throw new Error('Target must use MockCDPConnection');
  }
  connection.setSuccessHandler('Debugger.getScriptSource', getScriptSourceHandler);
  // Load the script and source map into the frontend.
  dispatchEvent(target, 'Debugger.scriptParsed', {
    scriptId: SCRIPT_ID,
    url: SCRIPT_URL,
    startLine: 0,
    startColumn: 0,
    endLine: (SCRIPT_SOURCE.match(/^/gm)?.length ?? 1) - 1,
    endColumn: SCRIPT_SOURCE.length - SCRIPT_SOURCE.lastIndexOf('\n') - 1,
    executionContextId: 1 as Protocol.Runtime.ExecutionContextId,
    hash: '',
    buildId: '',
    hasSourceURL: false,
    sourceMapURL: SOURCE_MAP_URL,
  });

  function getScriptSourceHandler(_: Protocol.Debugger.GetScriptSourceRequest):
      Omit<Protocol.Debugger.GetScriptSourceResponse, 'getError'> {
    return {scriptSource: SCRIPT_SOURCE};
  }
  await sourceMapAttachedPromise;
  const script = debuggerModel.scriptForId(String(SCRIPT_ID));

  if (!script) {
    throw new Error('Script could not be registered');
  }
  const sourceMap = script.sourceMap();
  if (!sourceMap) {
    throw new Error('Source map could not be registered');
  }
  await debuggerModel.sourceMapManager().waitForSourceMapsProcessedForTest();

  return {sourceMap, script};
}

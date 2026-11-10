// Copyright 2022 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import * as Host from '../../core/host/host.js';
import * as Platform from '../../core/platform/platform.js';
import * as Root from '../../core/root/root.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as Protocol from '../../generated/protocol.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {createWorkspaceProject} from '../../testing/OverridesHelpers.js';
import {getMainFrame} from '../../testing/ResourceTreeHelpers.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {createTarget} from '../../testing/TargetHelpers.js';
import {beforeEachWithTeardown} from '../../testing/TestTeardown.js';
import {TestUniverse} from '../../testing/TestUniverse.js';
import {createFileSystemUISourceCode} from '../../testing/UISourceCodeHelpers.js';
import * as Bindings from '../bindings/bindings.js';
import * as Formatter from '../formatter/formatter.js';
import * as Persistence from '../persistence/persistence.js';
import * as Workspace from '../workspace/workspace.js';

let universe: TestUniverse;

const {urlString} = Platform.DevToolsPath;
const setUpEnvironmentWithUISourceCode =
    (url: string, resourceType: Common.ResourceType.ResourceType, project?: Workspace.Workspace.Project) => {
      const {workspace, networkPersistenceManager} = universe;

      if (!project) {
        project = {
          id: () => url,
          type: () => Workspace.Workspace.projectTypes.Network,
          workspace: () => workspace,
          canSetFileContent: () => false,
          mimeType: () => 'text/javascript',
        } as unknown as Workspace.Workspace.Project;
      }

      const uiSourceCode = new Workspace.UISourceCode.UISourceCode(project, urlString`${url}`, resourceType);

      project.uiSourceCodes = () => [uiSourceCode];

      workspace.addProject(project);

      return {workspace, project, uiSourceCode, networkPersistenceManager};
    };

function setupEnvironmentHooks() {
  setupLocaleHooks();
  setupRuntimeHooks();

  beforeEachWithTeardown(
      () => {
        universe = new TestUniverse();
        Root.DevToolsContext.setGlobalInstance(universe.globalContextForTest);
        universe.settings
            .resolve(Persistence.NetworkPersistenceManager.persistenceNetworkOverridesEnabledSettingDescriptor)
            .set(true);
      },
      () => {
        try {
          universe.dispose();
        } finally {
          Root.DevToolsContext.setGlobalInstance(null);
          Formatter.FormatterWorkerPool.FormatterWorkerPool.removeInstance();
        }
      });
}

describe('NetworkPersistenceManager', () => {
  setupEnvironmentHooks();

  beforeEach(async () => {
    const target = createTarget();
    sinon.stub(target.fetchAgent(), 'invoke_enable');
  });

  it('can create an overridden file with Local Overrides enabled', async () => {
    const url = 'http://www.example.com/list-fetch.json';
    const resourceType = Common.ResourceType.resourceTypes.Document;

    const {uiSourceCode} = setUpEnvironmentWithUISourceCode(url, resourceType);
    const networkPersistenceManager = await createWorkspaceProject(urlString`file:///path/to/overrides`, []);

    const saveSpy = sinon.spy(networkPersistenceManager, 'saveUISourceCodeForOverrides');
    const actual = await networkPersistenceManager.setupAndStartLocalOverrides(uiSourceCode);

    saveSpy.restore();

    assert.isTrue(saveSpy.calledOnce, 'should override content once');
    assert.isTrue(actual, 'should complete override successfully');
  });

  it('can create an overridden file with Local Overrides folder set up but disabled', async () => {
    // eslint-disable-next-line @devtools/no-instance-of-migrated-singletons
    Common.Settings.Settings.instance()
        .resolve(Persistence.NetworkPersistenceManager.persistenceNetworkOverridesEnabledSettingDescriptor)
        .set(false);

    const url = 'http://www.example.com/list-xhr.json';
    const resourceType = Common.ResourceType.resourceTypes.Document;

    const {uiSourceCode} = setUpEnvironmentWithUISourceCode(url, resourceType);
    const networkPersistenceManager = await createWorkspaceProject(urlString`file:///path/to/overrides`, []);

    const saveSpy = sinon.spy(networkPersistenceManager, 'saveUISourceCodeForOverrides');
    const actual = await networkPersistenceManager.setupAndStartLocalOverrides(uiSourceCode);

    saveSpy.restore();

    assert.isTrue(saveSpy.calledOnce, 'should override content once');
    assert.isTrue(actual, 'should complete override successfully');
  });

  it('does not allow overrides for data URLs with path traversal', async () => {
    const url = 'data:/../victim.com/script.js';
    const resourceType = Common.ResourceType.resourceTypes.Script;

    const {uiSourceCode} = setUpEnvironmentWithUISourceCode(url, resourceType);
    const networkPersistenceManager = await createWorkspaceProject(urlString`file:///path/to/overrides`, []);

    assert.isFalse(networkPersistenceManager.isUISourceCodeOverridable(uiSourceCode));

    const saveSpy = sinon.spy(networkPersistenceManager, 'saveUISourceCodeForOverrides');
    const actual = await networkPersistenceManager.setupAndStartLocalOverrides(uiSourceCode);

    saveSpy.restore();

    assert.isFalse(actual, 'should not allow override');
    assert.isTrue(saveSpy.notCalled, 'should not attempt to save override');
  });

  it('does not persist sources that come from a source map', async () => {
    const url = 'http://www.example.com/src/script.ts';
    const resourceType = Common.ResourceType.resourceTypes.SourceMapScript;

    const {uiSourceCode} = setUpEnvironmentWithUISourceCode(url, resourceType);
    const networkPersistenceManager = await createWorkspaceProject(urlString`file:///path/to/overrides`, []);
    const overridesProject = networkPersistenceManager.project();
    assert.exists(overridesProject);
    const createFileSpy = sinon.spy(overridesProject, 'createFile');

    // The context menu still offers "Override content" for source mapped files, but it
    // redirects to the deployed file instead of persisting the source mapped one.
    assert.isTrue(networkPersistenceManager.isUISourceCodeOverridable(uiSourceCode));

    const actual = await networkPersistenceManager.setupAndStartLocalOverrides(uiSourceCode);
    await networkPersistenceManager.saveUISourceCodeForOverrides(uiSourceCode);

    createFileSpy.restore();

    assert.isFalse(actual, 'should not allow override');
    assert.isTrue(createFileSpy.notCalled, 'should not write an override file');
  });

  it('does not allow overrides for sources synthesized from a `//# sourceURL` annotation', async () => {
    const url = 'http://www.example.com/script.js';
    const resourceType = Common.ResourceType.resourceTypes.Script;

    const {uiSourceCode} = setUpEnvironmentWithUISourceCode(url, resourceType);
    Bindings.NetworkProject.NetworkProject.setSourceURLSynthesized(uiSourceCode);
    const networkPersistenceManager = await createWorkspaceProject(urlString`file:///path/to/overrides`, []);

    assert.isFalse(networkPersistenceManager.isUISourceCodeOverridable(uiSourceCode));

    const saveSpy = sinon.spy(networkPersistenceManager, 'saveUISourceCodeForOverrides');
    const actual = await networkPersistenceManager.setupAndStartLocalOverrides(uiSourceCode);

    saveSpy.restore();

    assert.isFalse(actual, 'should not allow override');
    assert.isTrue(saveSpy.notCalled, 'should not attempt to save override');
  });

  it('does not allow overrides for cross-origin resources fetched via a service worker', async () => {
    const url = urlString`https://victim.example/static/main.js`;
    const {workspace, networkPersistenceManager} = universe;
    await createWorkspaceProject(urlString`file:///path/to/overrides`, []);

    const targetManager = Root.DevToolsContext.globalInstance().get(SDK.TargetManager.TargetManager);
    const target = targetManager.primaryPageTarget();
    assert.exists(target);
    new Bindings.ResourceMapping.ResourceMapping(targetManager, workspace);

    const frame = getMainFrame(target);
    const request = SDK.NetworkRequest.NetworkRequest.create('sw-cross-origin-req' as Protocol.Network.RequestId, url,
                                                             urlString`https://attacker.example/`, frame.id,
                                                             'loader-1' as Protocol.Network.LoaderId, null);
    request.setResourceType(Common.ResourceType.resourceTypes.Fetch);
    request.mimeType = 'text/javascript';
    request.fetchedViaServiceWorker = true;
    frame.addRequest(request);

    const uiSourceCode = workspace.uiSourceCodeForURL(url);
    assert.exists(uiSourceCode);
    assert.isFalse(networkPersistenceManager.isUISourceCodeOverridable(uiSourceCode));

    const saveSpy = sinon.spy(networkPersistenceManager, 'saveUISourceCodeForOverrides');
    const actual = await networkPersistenceManager.setupAndStartLocalOverrides(uiSourceCode);
    saveSpy.restore();

    assert.isFalse(actual, 'should not allow override');
    assert.isTrue(saveSpy.notCalled, 'should not attempt to save override');
  });

  it('allows overrides for same-origin resources fetched via a service worker', async () => {
    const url = urlString`https://app.example/static/main.js`;
    const {workspace, networkPersistenceManager} = universe;
    await createWorkspaceProject(urlString`file:///path/to/overrides`, []);

    const targetManager = Root.DevToolsContext.globalInstance().get(SDK.TargetManager.TargetManager);
    const target = targetManager.primaryPageTarget();
    assert.exists(target);
    new Bindings.ResourceMapping.ResourceMapping(targetManager, workspace);

    const frame = getMainFrame(target);
    const request = SDK.NetworkRequest.NetworkRequest.create('sw-same-origin-req' as Protocol.Network.RequestId, url,
                                                             urlString`https://app.example/`, frame.id,
                                                             'loader-1' as Protocol.Network.LoaderId, null);
    request.setResourceType(Common.ResourceType.resourceTypes.Fetch);
    request.mimeType = 'text/javascript';
    request.fetchedViaServiceWorker = true;
    frame.addRequest(request);

    const uiSourceCode = workspace.uiSourceCodeForURL(url);
    assert.exists(uiSourceCode);
    assert.isTrue(networkPersistenceManager.isUISourceCodeOverridable(uiSourceCode));
  });

  function dispatchNetworkRequest(
      networkManager: SDK.NetworkManager.NetworkManager,
      {requestId, url, documentURL, fromServiceWorker, frameId, type = Protocol.Network.ResourceType.Script}: {
        requestId: string,
        url: string,
        documentURL: string,
        fromServiceWorker: boolean,
        frameId?: Protocol.Page.FrameId,
        type?: Protocol.Network.ResourceType,
      },
      ): void {
    networkManager.dispatcher.requestWillBeSent({
      requestId: requestId as Protocol.Network.RequestId,
      loaderId: 'loader-1' as Protocol.Network.LoaderId,
      documentURL,
      frameId,
      request: {
        url,
        method: 'GET',
        headers: {},
        initialPriority: Protocol.Network.ResourcePriority.High,
        referrerPolicy: Protocol.Network.RequestReferrerPolicy.StrictOriginWhenCrossOrigin,
      },
      timestamp: 1,
      wallTime: 1,
      initiator: {type: Protocol.Network.InitiatorType.Script},
      redirectHasExtraInfo: false,
    });
    networkManager.dispatcher.responseReceived({
      requestId: requestId as Protocol.Network.RequestId,
      loaderId: 'loader-1' as Protocol.Network.LoaderId,
      timestamp: 2,
      type,
      response: {
        url,
        status: 200,
        statusText: 'OK',
        headers: {},
        mimeType: 'text/javascript',
        charset: 'utf-8',
        connectionReused: false,
        connectionId: 0,
        encodedDataLength: 0,
        securityState: Protocol.Security.SecurityState.Secure,
        fromServiceWorker,
      },
      hasExtraInfo: false,
    });
  }

  it('does not allow overrides when a cross-origin service worker request is followed by a non-service-worker request',
     async () => {
       const url = urlString`https://victim.example/static/main.js`;
       const {workspace, networkPersistenceManager} = universe;
       await createWorkspaceProject(urlString`file:///path/to/overrides`, []);

       const targetManager = Root.DevToolsContext.globalInstance().get(SDK.TargetManager.TargetManager);
       const target = targetManager.primaryPageTarget();
       assert.exists(target);
       const networkManager = target.model(SDK.NetworkManager.NetworkManager);
       assert.exists(networkManager);
       new Bindings.ResourceMapping.ResourceMapping(targetManager, workspace);
       const frame = getMainFrame(target);

       dispatchNetworkRequest(networkManager, {
         requestId: 'req-sw',
         url,
         documentURL: 'https://attacker.example/',
         fromServiceWorker: true,
         frameId: frame.id,
         type: Protocol.Network.ResourceType.Fetch,
       });
       dispatchNetworkRequest(networkManager, {
         requestId: 'req-pass-through',
         url,
         documentURL: 'https://attacker.example/',
         fromServiceWorker: false,
         frameId: frame.id,
         type: Protocol.Network.ResourceType.Fetch,
       });

       // Overwrite the ResourceTreeFrame entry with the non-SW request so only NetworkManager retains the SW request.
       const passThroughRequest = networkManager.requestForId('req-pass-through');
       assert.exists(passThroughRequest);
       frame.addRequest(passThroughRequest);

       const uiSourceCode = workspace.uiSourceCodeForURL(url);
       assert.exists(uiSourceCode);
       assert.isFalse(networkPersistenceManager.isUISourceCodeOverridable(uiSourceCode));
     });

  it('does not allow overrides for cross-origin service worker scripts on a worker target', async () => {
    const url = urlString`https://victim.example/static/worker-lib.js`;
    const {project, uiSourceCode, networkPersistenceManager} =
        setUpEnvironmentWithUISourceCode(url, Common.ResourceType.resourceTypes.Script);
    await createWorkspaceProject(urlString`file:///path/to/overrides`, []);

    const workerTarget = createTarget({type: SDK.Target.Type.Worker});
    assert.isNull(workerTarget.model(SDK.ResourceTreeModel.ResourceTreeModel));
    const networkManager = workerTarget.model(SDK.NetworkManager.NetworkManager);
    assert.exists(networkManager);

    Bindings.NetworkProject.NetworkProject.setTargetForProject(project, workerTarget);
    dispatchNetworkRequest(networkManager, {
      requestId: 'worker-sw-req',
      url,
      documentURL: 'https://attacker.example/worker.js',
      fromServiceWorker: true,
    });

    assert.isFalse(networkPersistenceManager.isUISourceCodeOverridable(uiSourceCode));
  });

  it('does not allow overrides for cross-origin service worker resources when the UISourceCode URL has a fragment',
     async () => {
       const requestUrl = urlString`https://victim.example/static/main.js`;
       const uiSourceCodeUrl = urlString`https://victim.example/static/main.js#v1`;
       const {project, uiSourceCode, networkPersistenceManager} =
           setUpEnvironmentWithUISourceCode(uiSourceCodeUrl, Common.ResourceType.resourceTypes.Script);
       await createWorkspaceProject(urlString`file:///path/to/overrides`, []);

       const targetManager = Root.DevToolsContext.globalInstance().get(SDK.TargetManager.TargetManager);
       const target = targetManager.primaryPageTarget();
       assert.exists(target);
       const networkManager = target.model(SDK.NetworkManager.NetworkManager);
       assert.exists(networkManager);

       Bindings.NetworkProject.NetworkProject.setTargetForProject(project, target);
       dispatchNetworkRequest(networkManager, {
         requestId: 'fragment-sw-req',
         url: requestUrl,
         documentURL: 'https://attacker.example/',
         fromServiceWorker: true,
       });

       assert.isFalse(networkPersistenceManager.isUISourceCodeOverridable(uiSourceCode));
     });

  it('does not save override on working copy committed for data URLs', async () => {
    const url = 'data:/../victim.com/script.js';
    const resourceType = Common.ResourceType.resourceTypes.Script;

    const {uiSourceCode} = setUpEnvironmentWithUISourceCode(url, resourceType);
    const networkPersistenceManager = await createWorkspaceProject(urlString`file:///path/to/overrides`, []);

    const project = networkPersistenceManager.project();
    assert.isNotNull(project);
    const createFileSpy = sinon.spy(project, 'createFile');

    uiSourceCode.setWorkingCopy('console.log("attacker payload");');
    uiSourceCode.commitWorkingCopy();

    assert.isTrue(createFileSpy.notCalled, 'should not create file in overrides');
  });

  it('does not bind data URLs to existing filesystem overrides', async () => {
    const networkPersistenceManager = await createWorkspaceProject(urlString`file:///path/to/overrides`, [
      {name: 'script.js', path: 'victim.com/', content: 'console.log("original");'},
    ]);
    const {workspace} = universe;
    const networkProject = {
      id: () => 'networkProject',
      type: () => Workspace.Workspace.projectTypes.Network,
    } as Workspace.Workspace.Project;

    const uiSourceCode = new Workspace.UISourceCode.UISourceCode(
        networkProject, urlString`data:/../victim.com/script.js`, Common.ResourceType.resourceTypes.Script);
    networkProject.uiSourceCodes = () => [uiSourceCode];

    workspace.dispatchEventToListeners(Workspace.Workspace.Events.UISourceCodeAdded, uiSourceCode);

    assert.strictEqual(networkPersistenceManager.fileUrlFromNetworkUrl(uiSourceCode.url()),
                       Platform.DevToolsPath.EmptyUrlString);
    // eslint-disable-next-line @devtools/no-instance-of-migrated-singletons
    assert.isNull(Persistence.Persistence.PersistenceImpl.instance().fileSystem(uiSourceCode));
  });
});

describe('NetworkPersistenceManager', () => {
  setupEnvironmentHooks();
  it('does not create interception patterns for forbidden URLs', async () => {
    const target = createTarget();

    const networkPersistenceManager = await createWorkspaceProject(urlString`file:///path/to/overrides`, [
      {name: 'helloWorld.html', path: 'www.example.com/', content: 'Hello World!'},
      {name: 'forbidden.html', path: 'chromewebstore.google.com/', content: 'Chrome Web Store'},
      {name: 'flags', path: 'chrome:/', content: 'Chrome Flags'},
      {name: 'index.html', path: 'chrome.google.com/', content: 'Chrome'},
      {name: 'allowed.html', path: 'www.google.com/', content: 'Google Search'},
    ]);

    const stub = sinon.stub(target.fetchAgent(), 'invoke_enable');
    await networkPersistenceManager.updateInterceptionPatternsForTests();

    const patterns = stub.lastCall.args[0].patterns;
    const expected = [
      {
        urlPattern: 'http?://www.example.com/helloWorld.html',
        requestStage: Protocol.Fetch.RequestStage.Response,
      },
      {
        urlPattern: 'http?://www.google.com/allowed.html',
        requestStage: Protocol.Fetch.RequestStage.Response,
      },
    ];
    assert.deepEqual(patterns, expected);
  });

  it('preserves repeated slashes in override paths on every platform', async () => {
    const target = createTarget();
    sinon.stub(target.fetchAgent(), 'invoke_enable');
    const manager = await createWorkspaceProject(urlString`file:///path/to/overrides`, []);

    assert.strictEqual(manager.rawPathFromUrl(urlString`https://example.com/folder//client.js`),
                       'example.com/folder/%2Fclient.js');
    assert.strictEqual(manager.encodedPathFromUrl(urlString`https://example.com/folder//client.js`),
                       'example.com/folder/%252Fclient.js');
    assert.strictEqual(manager.rawPathFromUrl(urlString`https://example.com///client.js`),
                       'example.com/%2F%2Fclient.js');
    assert.strictEqual(manager.rawPathFromUrl(urlString`https://example.com/folder/%2Fclient.js`),
                       'example.com/folder/%252Fclient.js');
  });

  it('preserves repeated slashes in interception patterns', async () => {
    const target = createTarget();
    const manager = await createWorkspaceProject(urlString`file:///path/to/overrides`, [
      {name: 'client.js', path: 'www.example.com//', content: 'override'},
      {name: 'client.js', path: 'www.example.com/folder//bar/', content: 'override'},
      {name: 'client.js', path: 'file:////path//', content: 'override'},
    ]);
    const stub = sinon.stub(target.fetchAgent(), 'invoke_enable');

    await manager.updateInterceptionPatternsForTests();

    assert.deepEqual(stub.lastCall.args[0].patterns, [
      {urlPattern: 'http?://www.example.com//client.js', requestStage: Protocol.Fetch.RequestStage.Response},
      {urlPattern: 'http?://www.example.com/folder//bar/client.js', requestStage: Protocol.Fetch.RequestStage.Response},
      {urlPattern: 'file:////path//client.js', requestStage: Protocol.Fetch.RequestStage.Response},
    ]);
  });

  it('decodes the host twice in interception patterns for long URLs', async () => {
    const platform = Host.Platform.platform();
    Host.Platform.setPlatformForTests('windows');
    try {
      const target = createTarget();
      const manager = await createWorkspaceProject(urlString`file:///path/to/overrides`, [
        {name: 'long.js-1234.js', path: 'www.example.com:8080/longurls/', content: 'override'},
        {name: 'long.js-5678.js', path: 'file:/longurls/', content: 'override'},
      ]);
      const stub = sinon.stub(target.fetchAgent(), 'invoke_enable');

      await manager.updateInterceptionPatternsForTests();

      assert.deepEqual(stub.lastCall.args[0].patterns, [
        {urlPattern: 'http?://www.example.com:8080/*', requestStage: Protocol.Fetch.RequestStage.Response},
        {urlPattern: 'file:///*', requestStage: Protocol.Fetch.RequestStage.Response},
      ]);
    } finally {
      Host.Platform.setPlatformForTests(platform);
    }
  });

  it('recognizes forbidden network URLs', () => {
    assert.isTrue(Persistence.NetworkPersistenceManager.NetworkPersistenceManager.isForbiddenNetworkUrl(
        urlString`chrome://version`));
    assert.isTrue(Persistence.NetworkPersistenceManager.NetworkPersistenceManager.isForbiddenNetworkUrl(
        urlString`https://chromewebstore.google.com/index.html`));
    assert.isTrue(Persistence.NetworkPersistenceManager.NetworkPersistenceManager.isForbiddenNetworkUrl(
        urlString`https://chrome.google.com/script.js`));
    assert.isTrue(Persistence.NetworkPersistenceManager.NetworkPersistenceManager.isForbiddenNetworkUrl(
        urlString`data:/../victim.com/script.js`));
    assert.isTrue(Persistence.NetworkPersistenceManager.NetworkPersistenceManager.isForbiddenNetworkUrl(
        urlString`data:text/javascript,console.log(1)`));
    assert.isTrue(Persistence.NetworkPersistenceManager.NetworkPersistenceManager.isForbiddenNetworkUrl(
        urlString`blob:https://example.com/uuid`));
    assert.isTrue(
        Persistence.NetworkPersistenceManager.NetworkPersistenceManager.isForbiddenNetworkUrl(urlString`about:blank`));
    assert.isTrue(Persistence.NetworkPersistenceManager.NetworkPersistenceManager.isForbiddenNetworkUrl(
        urlString`javascript:void(0)`));
    assert.isTrue(Persistence.NetworkPersistenceManager.NetworkPersistenceManager.isForbiddenNetworkUrl(
        urlString`mailto:test@example.com`));
    assert.isTrue(Persistence.NetworkPersistenceManager.NetworkPersistenceManager.isForbiddenNetworkUrl(
        urlString`vbscript:alert(1)`));
    assert.isTrue(Persistence.NetworkPersistenceManager.NetworkPersistenceManager.isForbiddenNetworkUrl(
        urlString`https://./.headers`));
    assert.isTrue(Persistence.NetworkPersistenceManager.NetworkPersistenceManager.isForbiddenNetworkUrl(
        urlString`http://./script.js`));
    assert.isTrue(Persistence.NetworkPersistenceManager.NetworkPersistenceManager.isForbiddenNetworkUrl(
        urlString`https://../.headers`));
    assert.isTrue(Persistence.NetworkPersistenceManager.NetworkPersistenceManager.isForbiddenNetworkUrl(
        urlString`https:///.headers`));
    assert.isTrue(Persistence.NetworkPersistenceManager.NetworkPersistenceManager.isForbiddenNetworkUrl(
        urlString`http:///victim.com/script.js`));
    assert.isTrue(Persistence.NetworkPersistenceManager.NetworkPersistenceManager.isForbiddenNetworkUrl(
        urlString`../../escape-attempt/app.js`));
    assert.isTrue(
        Persistence.NetworkPersistenceManager.NetworkPersistenceManager.isForbiddenNetworkUrl(urlString`./script.js`));
    assert.isTrue(Persistence.NetworkPersistenceManager.NetworkPersistenceManager.isForbiddenNetworkUrl(
        urlString`/path/script.js`));
    assert.isTrue(Persistence.NetworkPersistenceManager.NetworkPersistenceManager.isForbiddenNetworkUrl(
        urlString`www.example.com/script.js`));
    assert.isFalse(Persistence.NetworkPersistenceManager.NetworkPersistenceManager.isForbiddenNetworkUrl(
        urlString`https://www.example.com/script.js`));
    assert.isFalse(Persistence.NetworkPersistenceManager.NetworkPersistenceManager.isForbiddenNetworkUrl(
        urlString`http://www.example.com/script.js`));
    assert.isFalse(Persistence.NetworkPersistenceManager.NetworkPersistenceManager.isForbiddenNetworkUrl(
        urlString`http://[2001:db8::1]/`));
    assert.isFalse(Persistence.NetworkPersistenceManager.NetworkPersistenceManager.isForbiddenNetworkUrl(
        urlString`file:///path/to/script.js`));
  });

  it('returns empty path for forbidden data URLs', async () => {
    const networkPersistenceManager = await createWorkspaceProject(urlString`file:///path/to/overrides`, []);
    const dataUrl = urlString`data:/../victim.com/script.js`;
    assert.strictEqual(networkPersistenceManager.rawPathFromUrl(dataUrl), Platform.DevToolsPath.EmptyRawPathString);
    assert.strictEqual(networkPersistenceManager.encodedPathFromUrl(dataUrl),
                       Platform.DevToolsPath.EmptyEncodedPathString);
    assert.strictEqual(networkPersistenceManager.fileUrlFromNetworkUrl(dataUrl), Platform.DevToolsPath.EmptyUrlString);
    assert.isNull(networkPersistenceManager.getHeadersUISourceCodeFromUrl(dataUrl));

    const invalidUrl = urlString`vbscript:alert(1)`;
    assert.strictEqual(networkPersistenceManager.rawPathFromUrl(invalidUrl), Platform.DevToolsPath.EmptyRawPathString);
    assert.strictEqual(networkPersistenceManager.encodedPathFromUrl(invalidUrl),
                       Platform.DevToolsPath.EmptyEncodedPathString);
    assert.strictEqual(networkPersistenceManager.fileUrlFromNetworkUrl(invalidUrl),
                       Platform.DevToolsPath.EmptyUrlString);
    assert.isNull(networkPersistenceManager.getHeadersUISourceCodeFromUrl(invalidUrl));

    const dotHostUrl = urlString`https://./.headers`;
    assert.strictEqual(networkPersistenceManager.rawPathFromUrl(dotHostUrl), Platform.DevToolsPath.EmptyRawPathString);
    assert.strictEqual(networkPersistenceManager.encodedPathFromUrl(dotHostUrl),
                       Platform.DevToolsPath.EmptyEncodedPathString);
    assert.strictEqual(networkPersistenceManager.fileUrlFromNetworkUrl(dotHostUrl),
                       Platform.DevToolsPath.EmptyUrlString);
    assert.isNull(networkPersistenceManager.getHeadersUISourceCodeFromUrl(dotHostUrl));
  });

  it('encodes path traversal components in local path parts', () => {
    const parts = Persistence.NetworkPersistenceManager.NetworkPersistenceManager.encodeEncodedPathToLocalPathParts(
        'data:/../victim.com/script.js' as Platform.DevToolsPath.EncodedPathString);
    assert.isFalse(parts.includes('..'));
    assert.isTrue(parts.includes('%2E%2E'));

    const singleDotParts =
        Persistence.NetworkPersistenceManager.NetworkPersistenceManager.encodeEncodedPathToLocalPathParts(
            './.headers' as Platform.DevToolsPath.EncodedPathString);
    assert.isFalse(singleDotParts.includes('.'));
    assert.deepEqual(singleDotParts, ['%2E', '.headers']);
  });

  it('does not allow overrides for dot-host URLs or plant .headers via content overrides', async () => {
    for (const url of ['https://./.headers', 'https://./victim.com/.headers', 'https:///.headers',
                       'https://www.example.com/.headers']) {
      const {uiSourceCode} = setUpEnvironmentWithUISourceCode(url, Common.ResourceType.resourceTypes.Script);
      const networkPersistenceManager = await createWorkspaceProject(urlString`file:///path/to/overrides`, []);
      const overridesProject = networkPersistenceManager.project();
      assert.exists(overridesProject);
      const createFileSpy = sinon.spy(overridesProject, 'createFile');

      await networkPersistenceManager.setupAndStartLocalOverrides(uiSourceCode);
      await networkPersistenceManager.saveUISourceCodeForOverrides(uiSourceCode);

      createFileSpy.restore();
      assert.isTrue(createFileSpy.notCalled, `should not write an override file for ${url}`);
    }
  });
});

describe('NetworkPersistenceManager', () => {
  setupEnvironmentHooks();
  let networkPersistenceManager: Persistence.NetworkPersistenceManager.NetworkPersistenceManager;

  beforeEach(async () => {
    const target = createTarget();
    networkPersistenceManager = await createWorkspaceProject(urlString`file:///path/to/overrides`, [
      {
        name: '.headers',
        path: 'www.example.com/',
        content: `[
            {
              "applyTo": "index.html",
              "headers": [{
                "name": "index-only",
                "value": "only added to index.html"
              }]
            },
            {
              "applyTo": "*.css",
              "headers": [{
                "name": "css-only",
                "value": "only added to css files"
              }]
            },
            {
              "applyTo": "path/to/*.js",
              "headers": [{
                "name": "another-header",
                "value": "only added to specific path"
              }]
            },
            {
              "applyTo": "repeated.html",
              "headers": [
                {
                  "name": "repeated",
                  "value": "first override"
                },
                {
                  "name": "repeated",
                  "value": "second override"
                }
              ]
            }
          ]`,
      },
      {
        name: '.headers',
        path: '',
        content: `[
            {
              "applyTo": "*",
              "headers": [{
                "name": "age",
                "value": "overridden"
              }]
            }
          ]`,
      },
      {name: 'helloWorld.html', path: 'www.example.com/', content: 'Hello World!'},
    ]);
    sinon.stub(target.fetchAgent(), 'invoke_enable');
    await networkPersistenceManager.updateInterceptionPatternsForTests();
  });

  it('merges request headers with override without overlap', () => {
    const interceptedRequest = {
      request: {
        url: 'https://www.example.com/',
      },
      responseHeaders: [
        {name: 'server', value: 'DevTools mock server'},
      ],
    } as SDK.NetworkManager.InterceptedRequest;

    const expected = [
      {name: 'age', value: 'overridden'},
      {name: 'index-only', value: 'only added to index.html'},
      {name: 'server', value: 'DevTools mock server'},
    ];
    const actual = networkPersistenceManager.handleHeaderInterception(interceptedRequest);
    assert.deepEqual(actual.sort((a, b) => (a.name.localeCompare(b.name))), expected);
  });

  it('merges request headers with override with overlap', () => {
    const interceptedRequest = {
      request: {
        url: 'https://www.example.com/index.html',
      },
      responseHeaders: [
        {name: 'server', value: 'DevTools mock server'},
        {name: 'age', value: '1'},
      ],
    } as SDK.NetworkManager.InterceptedRequest;

    const expected = [
      {name: 'age', value: 'overridden'},
      {name: 'index-only', value: 'only added to index.html'},
      {name: 'server', value: 'DevTools mock server'},
    ];
    const actual = networkPersistenceManager.handleHeaderInterception(interceptedRequest);
    assert.deepEqual(actual.sort((a, b) => (a.name.localeCompare(b.name))), expected);
  });

  it('merges request headers with override with file type wildcard', () => {
    const interceptedRequest = {
      request: {
        url: 'https://www.example.com/styles.css',
      },
      responseHeaders: [
        {name: 'server', value: 'DevTools mock server'},
        {name: 'age', value: '1'},
      ],
    } as SDK.NetworkManager.InterceptedRequest;

    const expected = [
      {name: 'age', value: 'overridden'},
      {name: 'css-only', value: 'only added to css files'},
      {name: 'server', value: 'DevTools mock server'},
    ];
    const actual = networkPersistenceManager.handleHeaderInterception(interceptedRequest);
    assert.deepEqual(actual.sort((a, b) => (a.name.localeCompare(b.name))), expected);
  });

  it('merges request headers with override with specific path', () => {
    const interceptedRequest = {
      request: {
        url: 'https://www.example.com/path/to/script.js',
      },
      responseHeaders: [
        {name: 'server', value: 'DevTools mock server'},
        {name: 'age', value: '1'},
      ],
    } as SDK.NetworkManager.InterceptedRequest;

    const expected = [
      {name: 'age', value: 'overridden'},
      {name: 'another-header', value: 'only added to specific path'},
      {name: 'server', value: 'DevTools mock server'},
    ];
    const actual = networkPersistenceManager.handleHeaderInterception(interceptedRequest);
    assert.deepEqual(actual.sort((a, b) => (a.name.localeCompare(b.name))), expected);
  });

  it('merges request headers only when domain matches', () => {
    const interceptedRequest = {
      request: {
        url: 'https://www.web.dev/index.html',
      },
      responseHeaders: [
        {name: 'server', value: 'DevTools mock server'},
      ],
    } as SDK.NetworkManager.InterceptedRequest;

    const expected = [
      {name: 'age', value: 'overridden'},
      {name: 'server', value: 'DevTools mock server'},
    ];
    const actual = networkPersistenceManager.handleHeaderInterception(interceptedRequest);
    assert.deepEqual(actual.sort((a, b) => (a.name.localeCompare(b.name))), expected);
  });

  it('does not merge global header overrides for requests to forbidden URLs', () => {
    for (const url of ['https://chromewebstore.google.com/index.html', 'https://chrome.google.com/index.html',
                       'chrome://version']) {
      const interceptedRequest = {
        request: {url},
        responseHeaders: [
          {name: 'server', value: 'DevTools mock server'},
        ],
      } as SDK.NetworkManager.InterceptedRequest;

      const actual = networkPersistenceManager.handleHeaderInterception(interceptedRequest);
      assert.lengthOf(actual, 0);
    }
  });

  it('merges headers while leaving multiple headers with the same name unchanged', () => {
    const interceptedRequest = {
      request: {
        url: 'https://www.example.com/index.html',
      },
      responseHeaders: [
        {name: 'repeated', value: 'first'},
        {name: 'repeated', value: 'second'},
        {name: 'repeated', value: 'third'},
      ],
    } as SDK.NetworkManager.InterceptedRequest;

    const expected = [
      {name: 'age', value: 'overridden'},
      {name: 'index-only', value: 'only added to index.html'},
      {name: 'repeated', value: 'first'},
      {name: 'repeated', value: 'second'},
      {name: 'repeated', value: 'third'},
    ];
    const actual = networkPersistenceManager.handleHeaderInterception(interceptedRequest);
    assert.deepEqual(actual.sort((a, b) => (a.name.localeCompare(b.name))), expected);
  });

  it('merges headers and can override muliple headers with the same name', () => {
    const interceptedRequest = {
      request: {
        url: 'https://www.example.com/repeated.html',
      },
      responseHeaders: [
        {name: 'repeated', value: 'first'},
        {name: 'repeated', value: 'second'},
        {name: 'repeated', value: 'third'},
      ],
    } as SDK.NetworkManager.InterceptedRequest;

    const expected = [
      {name: 'age', value: 'overridden'},
      {name: 'repeated', value: 'first override'},
      {name: 'repeated', value: 'second override'},
    ];
    const actual = networkPersistenceManager.handleHeaderInterception(interceptedRequest);
    assert.deepEqual(actual.sort((a, b) => (a.name.localeCompare(b.name))), expected);
  });

  it('translates URLs into raw and encoded paths', async () => {
    let toTest = [
      // Simple tests.
      {
        url: 'http://www.example.com/',
        raw: 'www.example.com/index.html',
        encoded: 'www.example.com/index.html',
      },
      {
        url: 'http://www.example.com/simple',
        raw: 'www.example.com/simple',
        encoded: 'www.example.com/simple',
      },
      {
        url: 'http://www.example.com/hello/foo/bar',
        raw: 'www.example.com/hello/foo/bar',
        encoded: 'www.example.com/hello/foo/bar',
      },
      {
        url: 'http://www.example.com/hello//client.js',
        raw: 'www.example.com/hello/%2Fclient.js',
        encoded: 'www.example.com/hello/%252Fclient.js',
      },
      {
        url: 'http://www.example.com///client.js',
        raw: 'www.example.com/%2F%2Fclient.js',
        encoded: 'www.example.com/%252F%252Fclient.js',
      },
      {
        url: 'http://www.example.com/hello//',
        raw: 'www.example.com/hello/%2Findex.html',
        encoded: 'www.example.com/hello/%252Findex.html',
      },
      {
        url: 'http://www.example.com/hello//?query=/value',
        raw: 'www.example.com/hello/%2F?query=%2Fvalue',
        encoded: 'www.example.com/hello/%252F%3Fquery=%252Fvalue',
      },
      {
        url: 'http://www.example.com/hello/%2Fclient.js',
        raw: 'www.example.com/hello/%252Fclient.js',
        encoded: 'www.example.com/hello/%25252Fclient.js',
      },
      {
        url: 'file:////path//client.js',
        raw: 'file:/%2Fpath/%2Fclient.js',
        encoded: 'file:/%252Fpath/%252Fclient.js',
      },
      {
        url: 'http://www.example.com/.',
        raw: 'www.example.com/%2E',
        encoded: 'www.example.com/%252E',
      },
      {
        url: 'http://localhost:8090/endswith.',
        raw: 'localhost:8090/endswith.',
        encoded: 'localhost:8090/endswith.',
      },
      // Query parameters.
      {
        url: 'http://example.com/fo?o/bar',
        raw: 'example.com/fo?o%2Fbar',
        encoded: 'example.com/fo%3Fo%252Fbar',
      },
      {
        url: 'http://example.com/foo?/bar',
        raw: 'example.com/foo?%2Fbar',
        encoded: 'example.com/foo%3F%252Fbar',
      },
      {
        url: 'http://example.com/foo/?bar',
        raw: 'example.com/foo/?bar',
        encoded: 'example.com/foo/%3Fbar',
      },
      {
        url: 'http://example.com/?foo/bar/3',
        raw: 'example.com/?foo%2Fbar%2F3',
        encoded: 'example.com/%3Ffoo%252Fbar%252F3',
      },
      {
        url: 'http://example.com/foo/bar/?3hello/bar',
        raw: 'example.com/foo/bar/?3hello%2Fbar',
        encoded: 'example.com/foo/bar/%3F3hello%252Fbar',
      },
      {url: 'https://www.example.com/?foo=bar', raw: 'www.example.com/?foo=bar', encoded: 'www.example.com/%3Ffoo=bar'},
      {
        url: 'http://www.example.com/?foo=bar/',
        raw: 'www.example.com/?foo=bar%2F',
        encoded: 'www.example.com/%3Ffoo=bar%252F',
      },
      {
        url: 'http://www.example.com/?foo=bar?',
        raw: 'www.example.com/?foo=bar?',
        encoded: 'www.example.com/%3Ffoo=bar%3F',
      },
      // Hash parameters.
      {
        url: 'http://example.com/?foo/bar/3#hello/bar',
        raw: 'example.com/?foo%2Fbar%2F3',
        encoded: 'example.com/%3Ffoo%252Fbar%252F3',
      },
      {
        url: 'http://example.com/#foo/bar/3hello/bar',
        raw: 'example.com/index.html',
        encoded: 'example.com/index.html',
      },
      {
        url: 'http://example.com/foo/bar/#?3hello/bar',
        raw: 'example.com/foo/bar/index.html',
        encoded: 'example.com/foo/bar/index.html',
      },
      {
        url: 'http://example.com/foo.js#',
        raw: 'example.com/foo.js',
        encoded: 'example.com/foo.js',
      },
      {
        url: 'http://www.web.dev/path/page.html#anchor',
        raw: 'www.web.dev/path/page.html',
        encoded: 'www.web.dev/path/page.html',
      },
      {
        url: 'http://www.example.com/file&$*?.html',
        raw: 'www.example.com/file&$%2A?.html',
        encoded: 'www.example.com/file&$%252A%3F.html',
      },
      {
        url: 'http://localhost:8090/',
        raw: 'localhost:8090/index.html',
        encoded: 'localhost:8090/index.html',
      },
      {url: 'http://localhost:8090/lpt1', raw: 'localhost:8090/lpt1', encoded: 'localhost:8090/lpt1'},
      {
        url: 'http://example.com/foo .js',
        raw: 'example.com/foo%20.js',
        encoded: 'example.com/foo%2520.js',
      },
      {
        url: 'http://example.com///foo.js',
        raw: 'example.com/%2F%2Ffoo.js',
        encoded: 'example.com/%252F%252Ffoo.js',
      },
      {
        url: 'http://example.com///',
        raw: 'example.com/%2F%2Findex.html',
        encoded: 'example.com/%252F%252Findex.html',
      },
      // Very long file names.
      {
        url: 'http://example.com' +
            '/THIS/PATH/IS_MORE_THAN/200/Chars'.repeat(8),
        raw: 'example.com/longurls/Chars-141a715a',
        encoded: 'example.com/longurls/Chars-141a715a',
      },
      {
        url: ('http://example.com' +
              '/THIS/PATH/IS_LESS_THAN/200/Chars'.repeat(5))
                 .slice(0, -1),
        raw:
            'example.com/THIS/PATH/IS_LESS_THAN/200/Chars/THIS/PATH/IS_LESS_THAN/200/Chars/THIS/PATH/IS_LESS_THAN/200/Chars/THIS/PATH/IS_LESS_THAN/200/Chars/THIS/PATH/IS_LESS_THAN/200/Char',
        encoded:
            'example.com/THIS/PATH/IS_LESS_THAN/200/Chars/THIS/PATH/IS_LESS_THAN/200/Chars/THIS/PATH/IS_LESS_THAN/200/Chars/THIS/PATH/IS_LESS_THAN/200/Chars/THIS/PATH/IS_LESS_THAN/200/Char',
      },
    ];
    if (Host.Platform.isWin()) {
      toTest = [
        {
          url: 'https://www.example.com/?foo=bar',
          raw: 'www.example.com/%3Ffoo=bar',
          encoded: 'www.example.com/%253Ffoo=bar',
        },
        {
          url: 'http://www.web.dev/path/page.html#anchor',
          raw: 'www.web.dev/path/page.html',
          encoded: 'www.web.dev/path/page.html',
        },
        {
          url: 'http://www.example.com/?foo=bar/',
          raw: 'www.example.com/%3Ffoo=bar%2F',
          encoded: 'www.example.com/%253Ffoo=bar%252F',
        },
        {
          url: 'http://www.example.com/?foo=bar?',
          raw: 'www.example.com/%3Ffoo=bar%3F',
          encoded: 'www.example.com/%253Ffoo=bar%253F',
        },
        {
          url: 'http://www.example.com/file&$*?.html',
          raw: 'www.example.com/file&$%2A%3F.html',
          encoded: 'www.example.com/file&$%252A%253F.html',
        },
        {
          url: 'http://localhost:8090/',
          raw: 'localhost%3A8090/index.html',
          encoded: 'localhost%253A8090/index.html',
        },
        // Windows cannot end with . (period) and space.
        {
          url: 'http://example.com/foo.js.',
          raw: 'example.com/foo.js%2E',
          encoded: 'example.com/foo.js%252E',
        },
        {
          url: 'http://localhost:8090/endswith.',
          raw: 'localhost%3A8090/endswith%2E',
          encoded: 'localhost%253A8090/endswith%252E',
        },
        {
          url: 'http://example.com/foo.js ',
          raw: 'example.com/foo.js%20',
          encoded: 'example.com/foo.js%2520',
        },
        // Reserved filenames on Windows.
        {
          url: 'http://example.com/CON',
          raw: 'example.com/%43%4F%4E',
          encoded: 'example.com/%2543%254F%254E',
        },
        {
          url: 'http://example.com/cOn',
          raw: 'example.com/%63%4F%6E',
          encoded: 'example.com/%2563%254F%256E',
        },
        {
          url: 'http://example.com/cOn/hello',
          raw: 'example.com/%63%4F%6E/hello',
          encoded: 'example.com/%2563%254F%256E/hello',
        },
        {
          url: 'http://example.com/PRN',
          raw: 'example.com/%50%52%4E',
          encoded: 'example.com/%2550%2552%254E',
        },
        {
          url: 'http://example.com/AUX',
          raw: 'example.com/%41%55%58',
          encoded: 'example.com/%2541%2555%2558',
        },
        {
          url: 'http://example.com/NUL',
          raw: 'example.com/%4E%55%4C',
          encoded: 'example.com/%254E%2555%254C',
        },
        {
          url: 'http://example.com/COM1',
          raw: 'example.com/%43%4F%4D%31',
          encoded: 'example.com/%2543%254F%254D%2531',
        },
        {
          url: 'http://example.com/COM2',
          raw: 'example.com/%43%4F%4D%32',
          encoded: 'example.com/%2543%254F%254D%2532',
        },
        {
          url: 'http://example.com/COM3',
          raw: 'example.com/%43%4F%4D%33',
          encoded: 'example.com/%2543%254F%254D%2533',
        },
        {
          url: 'http://example.com/COM4',
          raw: 'example.com/%43%4F%4D%34',
          encoded: 'example.com/%2543%254F%254D%2534',
        },
        {
          url: 'http://example.com/COM5',
          raw: 'example.com/%43%4F%4D%35',
          encoded: 'example.com/%2543%254F%254D%2535',
        },
        {
          url: 'http://example.com/COM6',
          raw: 'example.com/%43%4F%4D%36',
          encoded: 'example.com/%2543%254F%254D%2536',
        },
        {
          url: 'http://example.com/COM7',
          raw: 'example.com/%43%4F%4D%37',
          encoded: 'example.com/%2543%254F%254D%2537',
        },
        {
          url: 'http://example.com/COM8',
          raw: 'example.com/%43%4F%4D%38',
          encoded: 'example.com/%2543%254F%254D%2538',
        },
        {
          url: 'http://example.com/COM9',
          raw: 'example.com/%43%4F%4D%39',
          encoded: 'example.com/%2543%254F%254D%2539',
        },
        {
          url: 'http://localhost:8090/lpt1',
          raw: 'localhost%3A8090/%6C%70%74%31',
          encoded: 'localhost%253A8090/%256C%2570%2574%2531',
        },
        {
          url: 'http://example.com/LPT1',
          raw: 'example.com/%4C%50%54%31',
          encoded: 'example.com/%254C%2550%2554%2531',
        },
        {
          url: 'http://example.com/LPT2',
          raw: 'example.com/%4C%50%54%32',
          encoded: 'example.com/%254C%2550%2554%2532',
        },
        {
          url: 'http://example.com/LPT3',
          raw: 'example.com/%4C%50%54%33',
          encoded: 'example.com/%254C%2550%2554%2533',
        },
        {
          url: 'http://example.com/LPT4',
          raw: 'example.com/%4C%50%54%34',
          encoded: 'example.com/%254C%2550%2554%2534',
        },
        {
          url: 'http://example.com/LPT5',
          raw: 'example.com/%4C%50%54%35',
          encoded: 'example.com/%254C%2550%2554%2535',
        },
        {
          url: 'http://example.com/LPT6',
          raw: 'example.com/%4C%50%54%36',
          encoded: 'example.com/%254C%2550%2554%2536',
        },
        {
          url: 'http://example.com/LPT7',
          raw: 'example.com/%4C%50%54%37',
          encoded: 'example.com/%254C%2550%2554%2537',
        },
        {
          url: 'http://example.com/LPT8',
          raw: 'example.com/%4C%50%54%38',
          encoded: 'example.com/%254C%2550%2554%2538',
        },
        {
          url: 'http://example.com/LPT9',
          raw: 'example.com/%4C%50%54%39',
          encoded: 'example.com/%254C%2550%2554%2539',
        },

      ];
    }
    toTest.forEach(testStrings => {
      assert.deepEqual(networkPersistenceManager.rawPathFromUrl(urlString`${testStrings.url}`), testStrings.raw);
      assert.deepEqual(
          networkPersistenceManager.encodedPathFromUrl(urlString`${testStrings.url}`), testStrings.encoded);
    });
  });

  it('is aware of which \'.headers\' files are currently active', done => {
    // eslint-disable-next-line @devtools/no-instance-of-migrated-singletons
    const workspace = Workspace.Workspace.WorkspaceImpl.instance();
    const project = {
      type: () => Workspace.Workspace.projectTypes.Network,
    } as Workspace.Workspace.Project;
    const networkUISourceCode = {
      url: () => 'https://www.example.com/hello/world/index.html',
      project: () => project,
      contentType: () => Common.ResourceType.resourceTypes.Document,
    } as Workspace.UISourceCode.UISourceCode;
    project.uiSourceCodes = () => [networkUISourceCode];

    const eventURLs: string[] = [];
    networkPersistenceManager.addEventListener(
        Persistence.NetworkPersistenceManager.Events.REQUEST_FOR_HEADER_OVERRIDES_FILE_CHANGED, event => {
          eventURLs.push(event.data.url());
        });

    workspace.dispatchEventToListeners(Workspace.Workspace.Events.UISourceCodeAdded, networkUISourceCode);

    assert.isTrue(networkPersistenceManager.hasMatchingNetworkUISourceCodeForHeaderOverridesFile({
      url: () => 'file:///path/to/overrides/www.example.com/.headers',
      project: () => networkPersistenceManager.project(),
    } as Workspace.UISourceCode.UISourceCode));
    assert.isTrue(networkPersistenceManager.hasMatchingNetworkUISourceCodeForHeaderOverridesFile({
      url: () => 'file:///path/to/overrides/.headers',
      project: () => networkPersistenceManager.project(),
    } as Workspace.UISourceCode.UISourceCode));
    assert.isFalse(networkPersistenceManager.hasMatchingNetworkUISourceCodeForHeaderOverridesFile({
      url: () => 'file:///path/to/overrides/www.foo.com/.headers',
      project: () => networkPersistenceManager.project(),
    } as Workspace.UISourceCode.UISourceCode));

    workspace.dispatchEventToListeners(Workspace.Workspace.Events.ProjectRemoved, project);

    setTimeout(() => {
      assert.deepEqual(
          eventURLs, ['file:///path/to/overrides/.headers', 'file:///path/to/overrides/www.example.com/.headers']);
      assert.isFalse(networkPersistenceManager.hasMatchingNetworkUISourceCodeForHeaderOverridesFile({
        url: () => 'file:///path/to/overrides/www.example.com/.headers',
        project: () => networkPersistenceManager.project(),
      } as Workspace.UISourceCode.UISourceCode));
      assert.isFalse(networkPersistenceManager.hasMatchingNetworkUISourceCodeForHeaderOverridesFile({
        url: () => 'file:///path/to/overrides/.headers',
        project: () => networkPersistenceManager.project(),
      } as Workspace.UISourceCode.UISourceCode));
      assert.isFalse(networkPersistenceManager.hasMatchingNetworkUISourceCodeForHeaderOverridesFile({
        url: () => 'file:///path/to/overrides/www.foo.com/.headers',
        project: () => networkPersistenceManager.project(),
      } as Workspace.UISourceCode.UISourceCode));
      done();
    }, 0);
  });
});

describe('NetworkPersistenceManager', () => {
  setupEnvironmentHooks();

  it('updates active state when target detach and attach', async () => {
    const {networkPersistenceManager} = universe;
    const {project} = createFileSystemUISourceCode({url: urlString`file:///tmp`, mimeType: 'text/plain'});
    await networkPersistenceManager.setProject(project);
    // eslint-disable-next-line @devtools/no-instance-of-migrated-singletons
    const targetManager = SDK.TargetManager.TargetManager.instance();
    assert.isNull(targetManager.rootTarget());
    assert.isFalse(networkPersistenceManager.active());

    const target = await createTarget();
    assert.isTrue(networkPersistenceManager.active());

    targetManager.removeTarget(target);
    target.dispose('test');

    assert.isFalse(networkPersistenceManager.active());
  });
});

describe('NetworkPersistenceManager', () => {
  setupEnvironmentHooks();

  it('escapes patterns to be used in RegExes', () => {
    assert.strictEqual(Persistence.NetworkPersistenceManager.escapeRegex('www.example.com/'), 'www\\.example\\.com/');
    assert.strictEqual(
        Persistence.NetworkPersistenceManager.escapeRegex('www.example.com/index.html'),
        'www\\.example\\.com/index\\.html');
    assert.strictEqual(
        Persistence.NetworkPersistenceManager.escapeRegex('www.example.com/*'), 'www\\.example\\.com/.*');
    assert.strictEqual(
        Persistence.NetworkPersistenceManager.escapeRegex('www.example.com/*.js'), 'www\\.example\\.com/.*\\.js');
    assert.strictEqual(
        Persistence.NetworkPersistenceManager.escapeRegex('www.example.com/file([{with-special$_^chars}])'),
        'www\\.example\\.com/file\\(\\[\\{with\\-special\\$_\\^chars\\}\\]\\)');
    assert.strictEqual(
        Persistence.NetworkPersistenceManager.escapeRegex('www.example.com/page.html?foo=bar'),
        'www\\.example\\.com/page\\.html\\?foo=bar');
    assert.strictEqual(
        Persistence.NetworkPersistenceManager.escapeRegex('www.example.com/*?foo=bar'),
        'www\\.example\\.com/.*\\?foo=bar');
  });

  it('detects when the tail of a path matches with a default index file', () => {
    assert.deepEqual(
        Persistence.NetworkPersistenceManager.extractDirectoryIndex('index.html'), {head: '', tail: 'index.html'});
    assert.deepEqual(
        Persistence.NetworkPersistenceManager.extractDirectoryIndex('index.htm'), {head: '', tail: 'index.htm'});
    assert.deepEqual(
        Persistence.NetworkPersistenceManager.extractDirectoryIndex('index.php'), {head: '', tail: 'index.php'});
    assert.deepEqual(Persistence.NetworkPersistenceManager.extractDirectoryIndex('index.ht'), {head: 'index.ht'});
    assert.deepEqual(Persistence.NetworkPersistenceManager.extractDirectoryIndex('*.html'), {head: '', tail: '*.html'});
    assert.deepEqual(Persistence.NetworkPersistenceManager.extractDirectoryIndex('*.htm'), {head: '', tail: '*.htm'});
    assert.deepEqual(
        Persistence.NetworkPersistenceManager.extractDirectoryIndex('path/*.html'), {head: 'path/', tail: '*.html'});
    assert.deepEqual(Persistence.NetworkPersistenceManager.extractDirectoryIndex('foo*.html'), {head: 'foo*.html'});
    assert.deepEqual(Persistence.NetworkPersistenceManager.extractDirectoryIndex('a*'), {head: 'a*'});
    assert.deepEqual(Persistence.NetworkPersistenceManager.extractDirectoryIndex('a/*'), {head: 'a/*'});
  });

  it('merges headers which do not overlap', () => {
    const {networkPersistenceManager} = universe;
    const baseHeaders = [{
      name: 'age',
      value: '0',
    }];
    const overrideHeaders = [{
      name: 'accept-ranges',
      value: 'bytes',
    }];
    const merged = [
      {name: 'accept-ranges', value: 'bytes'},
      {name: 'age', value: '0'},
    ];
    assert.deepEqual(networkPersistenceManager.mergeHeaders(baseHeaders, overrideHeaders), merged);
  });

  it('merges headers which overlap', () => {
    const {networkPersistenceManager} = universe;
    const baseHeaders = [{
      name: 'age',
      value: '0',
    }];
    const overrideHeaders = [
      {name: 'accept-ranges', value: 'bytes'},
      {name: 'age', value: '1'},
    ];
    const merged = [
      {name: 'accept-ranges', value: 'bytes'},
      {name: 'age', value: '1'},
    ];
    assert.deepEqual(networkPersistenceManager.mergeHeaders(baseHeaders, overrideHeaders), merged);
  });

  it('generates header patterns', async () => {
    const {networkPersistenceManager} = universe;
    const headers = `[
      {
        "applyTo": "*",
        "headers": [{
          "name": "age",
          "value": "0"
        }]
      },
      {
        "applyTo": "page.html",
        "headers": [{
          "name": "age",
          "value": "1"
        }]
      },
      {
        "applyTo": "index.html",
        "headers": [{
          "name": "age",
          "value": "2"
        }]
      },
      {
        "applyTo": "nested/path/*.js",
        "headers": [{
          "name": "age",
          "value": "3"
        }]
      },
      {
        "applyTo": "*/path/*.js",
        "headers": [{
          "name": "age",
          "value": "4"
        }]
      }
    ]`;

    const {uiSourceCode} = createFileSystemUISourceCode({
      url: urlString`file:///path/to/overrides/www.example.com/.headers`,
      content: headers,
      mimeType: 'text/plain',
      fileSystemPath: 'file:///path/to/overrides',
    });

    const expectedPatterns = [
      'http?://www.example.com/*',
      'http?://www.example.com/page.html',
      'http?://www.example.com/index.html',
      'http?://www.example.com/',
      'http?://www.example.com/nested/path/*.js',
      'http?://www.example.com/*/path/*.js',
    ];

    const {headerPatterns, path, overridesWithRegex} =
        await networkPersistenceManager.generateHeaderPatterns(uiSourceCode);
    assert.deepEqual(Array.from(headerPatterns).sort(), expectedPatterns.sort());

    const expectedMapping = [
      {
        applyTo: /^www\.example\.com\/.*$/.toString(),
        headers: [{name: 'age', value: '0'}],
      },
      {
        applyTo: /^www\.example\.com\/page\.html$/.toString(),
        headers: [{name: 'age', value: '1'}],
      },
      {
        applyTo: /^www\.example\.com\/(index\.html)?$/.toString(),
        headers: [{name: 'age', value: '2'}],
      },
      {
        applyTo: /^www\.example\.com\/nested\/path\/.*\.js$/.toString(),
        headers: [{name: 'age', value: '3'}],
      },
      {
        applyTo: /^www\.example\.com\/.*\/path\/.*\.js$/.toString(),
        headers: [{name: 'age', value: '4'}],
      },
    ];

    assert.strictEqual(path, 'www.example.com/');
    const actualMapping = overridesWithRegex.map(
        override => ({applyTo: override.applyToRegex.toString(), headers: override.headers}),
    );
    assert.deepEqual(actualMapping, expectedMapping);
  });

  it('generates header patterns for global header overrides', async () => {
    const {networkPersistenceManager} = universe;
    const headers = `[
      {
        "applyTo": "*",
        "headers": [{
          "name": "age",
          "value": "0"
        }]
      }
    ]`;

    const {uiSourceCode} = createFileSystemUISourceCode({
      url: urlString`file:///path/to/overrides/.headers`,
      content: headers,
      mimeType: 'text/plain',
      fileSystemPath: 'file:///path/to/overrides',
    });

    const {headerPatterns} = await networkPersistenceManager.generateHeaderPatterns(uiSourceCode);
    assert.deepEqual(Array.from(headerPatterns), ['http?://*', 'file:///*']);
  });

  it('generates header patterns for long URLs', async () => {
    const {networkPersistenceManager} = universe;
    const headers = `[
      {
        "applyTo": "index.html-5b9f4873.html",
        "headers": [{
          "name": "foo",
          "value": "bar"
        }]
      }
    ]`;

    const {uiSourceCode} = createFileSystemUISourceCode({
      url: urlString`file:///path/to/overrides/www.longurls.com/longurls/.headers`,
      content: headers,
      mimeType: 'text/plain',
      fileSystemPath: 'file:///path/to/overrides',
    });

    const {headerPatterns, path, overridesWithRegex} =
        await networkPersistenceManager.generateHeaderPatterns(uiSourceCode);
    assert.deepEqual(Array.from(headerPatterns), ['http?://www.longurls.com/*']);
    assert.strictEqual(path, 'www.longurls.com/longurls/');

    const expectedMapping = [
      {
        applyTo: /^www\.longurls\.com\/longurls\/index\.html\-5b9f4873\.html$/.toString(),
        headers: [{name: 'foo', value: 'bar'}],
      },
    ];
    const actualMapping = overridesWithRegex.map(
        override => ({applyTo: override.applyToRegex.toString(), headers: override.headers}),
    );
    assert.deepEqual(actualMapping, expectedMapping);
  });

  it('updates interception patterns upon edit of .headers file', async () => {
    const {networkPersistenceManager} = universe;
    const headers = `[
      {
        "applyTo": "index.html",
        "headers": [{
          "name": "foo",
          "value": "bar"
        }]
      }
    ]`;

    const {uiSourceCode} = createFileSystemUISourceCode({
      url: urlString`file:///path/to/overrides/www.example.com/.headers`,
      content: headers,
      mimeType: 'text/plain',
      fileSystemPath: 'file:///path/to/overrides',
    });
    const spy = sinon.spy(networkPersistenceManager, 'updateInterceptionPatterns');
    sinon.assert.notCalled(spy);

    uiSourceCode.setWorkingCopy(`[
      {
        "applyTo": "index.html",
        "headers": [{
          "name": "foo2",
          "value": "bar2"
        }]
      }
    ]`);
    uiSourceCode.commitWorkingCopy();
    sinon.assert.calledOnce(spy);
  });
});

// Copyright 2021 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Protocol from '../../generated/protocol.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {MockCDPConnection} from '../../testing/MockCDPConnection.js';
import {
  addChildFrame,
  createResource,
  FRAME,
  getEffectivePayload,
  getInitializedResourceTreeModel,
  getMainFrame,
  LOADER_ID,
  MAIN_FRAME_ID,
  mockResourceTree,
  navigate,
} from '../../testing/ResourceTreeHelpers.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {setupSettingsHooks} from '../../testing/SettingsHelpers.js';
import {TestUniverse} from '../../testing/TestUniverse.js';
import * as Common from '../common/common.js';
import * as Platform from '../platform/platform.js';
import * as ProtocolClient from '../protocol_client/protocol_client.js';

import * as SDK from './sdk.js';

const {urlString} = Platform.DevToolsPath;

describe('ResourceTreeModel', () => {
  setupLocaleHooks();
  setupSettingsHooks();
  setupRuntimeHooks();
  let universe: TestUniverse;
  let connection: MockCDPConnection;

  beforeEach(() => {
    universe = new TestUniverse();
    connection = new MockCDPConnection();
    mockResourceTree(connection);
  });

  it('calls clearRequests on reloadPage', async () => {
    const target = universe.createTarget({connection});
    const resourceTreeModel = await getInitializedResourceTreeModel(target);
    const clearRequests = sinon.stub(SDK.NetworkManager.NetworkManager.prototype, 'clearRequests');
    resourceTreeModel.reloadPage();
    assert.isTrue(clearRequests.calledOnce, 'Not called just once');
  });

  it('calls clearRequests on top frame navigated', () => {
    const target = universe.createTarget({connection});
    const clearRequests = sinon.stub(SDK.NetworkManager.NetworkManager.prototype, 'clearRequests');
    navigate(getMainFrame(target));
    assert.isTrue(clearRequests.calledOnce, 'Not called just once');
  });

  it('does not call clearRequests on non-top frame navigated', async () => {
    const target = universe.createTarget({connection});
    const clearRequests = sinon.stub(SDK.NetworkManager.NetworkManager.prototype, 'clearRequests');
    navigate(await addChildFrame(target));
    assert.isTrue(clearRequests.notCalled, 'Called unexpctedly');
  });

  it('added frame has storageKey when navigated', async () => {
    const testKey = 'test-storage-key';

    connection.setSuccessHandler('Storage.getStorageKey', () => ({storageKey: testKey}));
    const target = universe.createTarget({connection});
    const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
    assert.isEmpty(resourceTreeModel!.frames());
    navigate(getMainFrame(target));
    const frames = resourceTreeModel!.frames();
    assert.lengthOf(frames, 1);
    const addedFrame = frames[0];
    const key = await addedFrame.getStorageKey(false);
    assert.strictEqual(key, testKey);
  });

  it('storage key gets updated when frame tree changes', async () => {
    const testKey = 'test-storage-key';

    connection.setSuccessHandler('Storage.getStorageKey', () => ({storageKey: testKey}));
    const target = universe.createTarget({connection});
    const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
    assert.isEmpty(resourceTreeModel?.frames());
    const manager = target.model(SDK.StorageKeyManager.StorageKeyManager);
    assert.exists(manager);
    const storageKeyAddedPromise = new Promise<void>(resolve => {
      manager.addEventListener(SDK.StorageKeyManager.Events.STORAGE_KEY_ADDED, () => {
        resolve();
      });
    });
    navigate(getMainFrame(target));
    await storageKeyAddedPromise;
    assert.strictEqual(resourceTreeModel?.frames().length, 1);

    const mainStorageKeyChangedPromise = new Promise<void>(resolve => {
      manager.addEventListener(SDK.StorageKeyManager.Events.MAIN_STORAGE_KEY_CHANGED, () => {
        resolve();
      });
    });
    const storageKeyRemovedPromise = new Promise<void>(resolve => {
      manager.addEventListener(SDK.StorageKeyManager.Events.STORAGE_KEY_REMOVED, () => {
        resolve();
      });
    });

    resourceTreeModel?.frameDetached('main' as Protocol.Page.FrameId, false);
    assert.isEmpty(resourceTreeModel?.frames());
    await Promise.all([mainStorageKeyChangedPromise, storageKeyRemovedPromise]);
  });

  it('re-fetches the storage key when the frame stops loading', async () => {
    const testKey = 'test-storage-key';
    // Simulates the backend answering for the previous (opaque origin) document
    // because the request raced with the navigation commit.
    let committed = false;
    connection.setHandler('Storage.getStorageKey', () => {
      if (!committed) {
        return {
          error: {
            code: ProtocolClient.CDPConnection.CDPErrorStatus.SERVER_ERROR,
            message: 'Frame corresponds to an opaque origin and its storage key cannot be serialized',
          },
        };
      }
      return {result: {storageKey: testKey}};
    });
    const target = universe.createTarget({connection});
    const manager = target.model(SDK.StorageKeyManager.StorageKeyManager);
    assert.exists(manager);

    const mainFrame = getMainFrame(target);
    assert.isUndefined(await mainFrame.getStorageKey(false));
    assert.isEmpty(manager.storageKeys());

    committed = true;
    const storageKeyAdded = manager.once(SDK.StorageKeyManager.Events.STORAGE_KEY_ADDED);
    connection.dispatchEvent('Page.frameStoppedLoading', {frameId: mainFrame.id}, undefined);

    assert.strictEqual(await storageKeyAdded, testKey);
    assert.strictEqual(await mainFrame.getStorageKey(false), testKey);
    assert.strictEqual(manager.mainStorageKey(), testKey);
  });

  it('adds the document resource on navigation', async () => {
    const target = universe.createTarget({connection});
    const resourceTreeModel = await getInitializedResourceTreeModel(target);
    const mainFrame = getMainFrame(target);
    const url = urlString`http://example.com/page.html`;

    const resourceAdded = sinon.spy();
    resourceTreeModel.addEventListener(SDK.ResourceTreeModel.Events.ResourceAdded, resourceAdded);
    navigate(mainFrame, {url, loaderId: 'loader-2' as Protocol.Network.LoaderId, mimeType: 'text/html'});

    const resource = mainFrame.resourceForURL(url);
    assert.exists(resource);
    assert.isNull(resource.request);
    assert.strictEqual(resource.resourceType(), Common.ResourceType.resourceTypes.Document);
    assert.strictEqual(resource.mimeType, 'text/html');
    assert.strictEqual(resource.frameId, mainFrame.id);
    assert.strictEqual(resource.loaderId, 'loader-2');
    assert.isFalse(resource.isGenerated);
    sinon.assert.calledOnceWithExactly(resourceAdded, sinon.match({data: resource}));
  });

  it('adds a generated document resource when the document is opened', async () => {
    const target = universe.createTarget({connection});
    const resourceTreeModel = await getInitializedResourceTreeModel(target);
    const mainFrame = getMainFrame(target);
    const url = urlString`http://example.com/page.html`;

    const resourceAdded = sinon.spy();
    resourceTreeModel.addEventListener(SDK.ResourceTreeModel.Events.ResourceAdded, resourceAdded);
    resourceTreeModel.documentOpened(getEffectivePayload(mainFrame.id, FRAME, {url}));

    const resource = mainFrame.resourceForURL(url);
    assert.exists(resource);
    assert.isTrue(resource.isGenerated);
    sinon.assert.calledOnceWithExactly(resourceAdded, sinon.match({data: resource}));
  });

  it('adds a generated document resource when the document is opened with a tracked request', async () => {
    const target = universe.createTarget({connection});
    const resourceTreeModel = await getInitializedResourceTreeModel(target);
    const mainFrame = getMainFrame(target);
    const url = urlString`http://example.com/page.html`;
    sinon.stub(SDK.NetworkManager.NetworkManager.prototype, 'requestForLoaderId')
        .returns(sinon.createStubInstance(SDK.NetworkRequest.NetworkRequest));

    resourceTreeModel.documentOpened(getEffectivePayload(mainFrame.id, FRAME, {url}));

    const resource = mainFrame.resourceForURL(url);
    assert.exists(resource);
    assert.isTrue(resource.isGenerated);
  });

  it('does not add the document resource on navigation while the document request is in flight', async () => {
    const target = universe.createTarget({connection});
    const resourceTreeModel = await getInitializedResourceTreeModel(target);
    const mainFrame = getMainFrame(target);
    const url = urlString`http://example.com/page.html`;
    const loaderId = 'loader-2' as Protocol.Network.LoaderId;
    const requestForLoaderId = sinon.stub(SDK.NetworkManager.NetworkManager.prototype, 'requestForLoaderId')
                                   .returns(sinon.createStubInstance(SDK.NetworkRequest.NetworkRequest));

    const resourceAdded = sinon.spy();
    resourceTreeModel.addEventListener(SDK.ResourceTreeModel.Events.ResourceAdded, resourceAdded);
    navigate(mainFrame, {url, loaderId});

    sinon.assert.calledWithExactly(requestForLoaderId, loaderId);
    assert.isNull(mainFrame.resourceForURL(url));
    sinon.assert.notCalled(resourceAdded);
  });

  it('does not add the document resource on cross-target navigation while the document request is in flight',
     async () => {
       const parentTarget = universe.createTarget({connection});
       await getInitializedResourceTreeModel(parentTarget);

       const subframeTarget = universe.createTarget({
         parentTarget,
         type: SDK.Target.Type.FRAME,
       });
       await getInitializedResourceTreeModel(subframeTarget);
       const subframe = getMainFrame(subframeTarget);

       const url = urlString`http://example.com/page.html`;
       const requestId = 'loader-2' as Protocol.Network.RequestId;
       const loaderId = 'loader-2' as Protocol.Network.LoaderId;

       const parentNetworkManager = parentTarget.model(SDK.NetworkManager.NetworkManager)!;
       const subframeNetworkManager = subframeTarget.model(SDK.NetworkManager.NetworkManager)!;

       const requestPromise = parentNetworkManager.once(SDK.NetworkManager.Events.RequestStarted);
       parentNetworkManager.dispatcher.requestWillBeSent({
         requestId,
         loaderId,
         frameId: subframe.id,
         documentURL: url,
         request: {
           url,
           method: 'GET',
           headers: {},
           initialPriority: Protocol.Network.ResourcePriority.High,
           referrerPolicy: Protocol.Network.RequestReferrerPolicy.NoReferrer,
         },
         timestamp: 1 as Protocol.Network.MonotonicTime,
         wallTime: 1 as Protocol.Network.TimeSinceEpoch,
         initiator: {type: Protocol.Network.InitiatorType.Other},
         redirectHasExtraInfo: false,
       });

       const {request} = await requestPromise;

       const resourceAdded = sinon.spy();
       subframe.resourceTreeModel().addEventListener(SDK.ResourceTreeModel.Events.ResourceAdded, resourceAdded);
       navigate(subframe, {url, loaderId});

       assert.isNull(subframe.resourceForURL(url));
       sinon.assert.notCalled(resourceAdded);

       subframeNetworkManager.dispatcher.loadingFinished({
         requestId,
         timestamp: 2 as Protocol.Network.MonotonicTime,
         encodedDataLength: 0,
       });

       assert.strictEqual(subframe.resourceForURL(url)?.request, request);
     });

  function getResourceTreeModel(target: SDK.Target.Target): SDK.ResourceTreeModel.ResourceTreeModel {
    const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
    assert.exists(resourceTreeModel);
    return resourceTreeModel;
  }

  it('calls reloads only top frames', () => {
    const tabTarget = universe.createTarget({type: SDK.Target.Type.TAB});
    const mainFrameTarget = universe.createTarget({parentTarget: tabTarget});
    const subframeTarget = universe.createTarget({parentTarget: mainFrameTarget});
    const reloadMainFramePage = sinon.spy(getResourceTreeModel(mainFrameTarget), 'reloadPage');
    const reloadSubframePage = sinon.spy(getResourceTreeModel(subframeTarget), 'reloadPage');
    SDK.ResourceTreeModel.ResourceTreeModel.reloadAllPages(universe.targetManager);

    sinon.assert.calledOnce(reloadMainFramePage);
    sinon.assert.notCalled(reloadSubframePage);
  });

  it('forwards checkForRepost from reloadAllPages to reloadPage', () => {
    const tabTarget = universe.createTarget({type: SDK.Target.Type.TAB});
    const mainFrameTarget = universe.createTarget({parentTarget: tabTarget});
    const reloadPage = sinon.spy(getResourceTreeModel(mainFrameTarget), 'reloadPage');

    SDK.ResourceTreeModel.ResourceTreeModel.reloadAllPages(universe.targetManager, true, undefined, true);

    sinon.assert.calledOnceWithExactly(reloadPage, true, undefined, true);
  });

  it('tags reloads with the targets loaderId', async () => {
    const target = universe.createTarget({connection});
    const resourceTreeModel = await getInitializedResourceTreeModel(target);

    const reload = sinon.spy(target.pageAgent(), 'invoke_reload');
    assert.isNotNull(resourceTreeModel.mainFrame);
    resourceTreeModel.reloadPage();
    sinon.assert.calledOnce(reload);
    assert.deepEqual(
        reload.args[0],
        [{ignoreCache: undefined, loaderId: LOADER_ID, scriptToEvaluateOnLoad: undefined, checkForRepost: undefined}]);
  });

  it('sends checkForRepost with Page.reload', async () => {
    const target = universe.createTarget({connection});
    const resourceTreeModel = await getInitializedResourceTreeModel(target);
    const reload = sinon.spy(target.pageAgent(), 'invoke_reload');

    resourceTreeModel.reloadPage(false, undefined, true);

    sinon.assert.calledOnce(reload);
    assert.deepEqual(
        reload.args[0],
        [{ignoreCache: false, loaderId: LOADER_ID, scriptToEvaluateOnLoad: undefined, checkForRepost: true}]);
  });

  it('keeps checkForRepost for a deferred reload', async () => {
    const target = universe.createTarget({connection});
    const resourceTreeModel = await getInitializedResourceTreeModel(target);
    const reload = sinon.spy(target.pageAgent(), 'invoke_reload');

    resourceTreeModel.suspendReload();
    resourceTreeModel.reloadPage(false, undefined, true);
    sinon.assert.notCalled(reload);

    resourceTreeModel.resumeReload();
    sinon.assert.calledOnce(reload);
    assert.deepEqual(
        reload.args[0],
        [{ignoreCache: false, loaderId: LOADER_ID, scriptToEvaluateOnLoad: undefined, checkForRepost: true}]);
  });

  it('issues a deferred reload once reloading is resumed if the document did not change', async () => {
    const target = universe.createTarget({connection});
    const resourceTreeModel = await getInitializedResourceTreeModel(target);
    const reload = sinon.spy(target.pageAgent(), 'invoke_reload');

    resourceTreeModel.suspendReload();
    resourceTreeModel.reloadPage(true, 'console.log("injected")');
    sinon.assert.notCalled(reload);

    resourceTreeModel.resumeReload();
    sinon.assert.calledOnce(reload);
    assert.deepEqual(reload.args[0], [{
                       ignoreCache: true,
                       loaderId: LOADER_ID,
                       scriptToEvaluateOnLoad: 'console.log("injected")',
                       checkForRepost: undefined,
                     }]);
  });

  it('drops a deferred reload if the main frame navigated while reloading was suspended', async () => {
    const target = universe.createTarget({connection});
    const resourceTreeModel = await getInitializedResourceTreeModel(target);
    const reload = sinon.spy(target.pageAgent(), 'invoke_reload');

    resourceTreeModel.suspendReload();
    resourceTreeModel.reloadPage(true, 'console.log("injected")');
    sinon.assert.notCalled(reload);

    // Cross-document navigation to a different origin while the reload is pending.
    navigate(getMainFrame(target), {
      url: 'https://other.example.com/',
      securityOrigin: 'https://other.example.com',
      loaderId: 'OTHER_LOADER_ID' as Protocol.Network.LoaderId,
    });
    assert.strictEqual(resourceTreeModel.mainFrame?.loaderId, 'OTHER_LOADER_ID');

    resourceTreeModel.resumeReload();
    sinon.assert.notCalled(reload);

    // The stale request must not linger: a later suspend/resume cycle must not replay it either.
    resourceTreeModel.suspendReload();
    resourceTreeModel.resumeReload();
    sinon.assert.notCalled(reload);
  });

  it('resourceForURL can find resource', async () => {
    const target = universe.createTarget({connection});
    await getInitializedResourceTreeModel(target);
    const mainFrame = getMainFrame(target);
    const url = urlString`https://example.com/script.js`;
    const content = 'console.log("hello");';
    const mimeType = 'text/javascript';
    const resource = createResource(mainFrame, url, mimeType, content);

    // Test with TargetManager
    const foundResource = SDK.ResourceTreeModel.ResourceTreeModel.resourceForURL(universe.targetManager, url);
    assert.strictEqual(foundResource, resource);
  });

  it('identifies not top frame', async () => {
    const tabTarget = universe.createTarget({type: SDK.Target.Type.TAB});
    const mainFrameTarget = universe.createTarget({parentTarget: tabTarget});
    const subframeTarget = universe.createTarget({parentTarget: mainFrameTarget});

    navigate(getMainFrame(mainFrameTarget));
    navigate(getMainFrame(subframeTarget), {parentId: 'parentId' as Protocol.Page.FrameId});
    assert.isTrue(getResourceTreeModel(mainFrameTarget).mainFrame!.isOutermostFrame());
    assert.isFalse(getResourceTreeModel(subframeTarget).mainFrame!.isOutermostFrame());
  });

  it('identifies primary frame', async () => {
    const tabTarget = universe.createTarget({type: SDK.Target.Type.TAB});
    const mainFrameTarget = universe.createTarget({parentTarget: tabTarget});
    const subframeTarget = universe.createTarget({parentTarget: mainFrameTarget});

    navigate(getMainFrame(mainFrameTarget));
    navigate(getMainFrame(subframeTarget), {parentId: MAIN_FRAME_ID, id: 'child' as Protocol.Page.FrameId});

    assert.isTrue(getResourceTreeModel(mainFrameTarget).mainFrame!.isPrimaryFrame());
    assert.isFalse(getResourceTreeModel(subframeTarget).mainFrame!.isPrimaryFrame());
  });

  it('emits PrimaryPageChanged event upon prerender activation', async () => {
    SDK.ChildTargetManager.ChildTargetManager.install();
    const tabTarget = universe.createTarget({type: SDK.Target.Type.TAB});
    const childTargetManager = tabTarget.model(SDK.ChildTargetManager.ChildTargetManager);
    assert.exists(childTargetManager);

    const targetId = 'target_id' as Protocol.Target.TargetID;
    const targetInfo = {
      targetId,
      type: 'page',
      title: 'title',
      url: 'http://example.com/prerendered.html',
      attached: true,
      canAccessOpener: false,
      subtype: 'prerender',
    };
    childTargetManager.targetCreated({targetInfo});
    await childTargetManager.attachedToTarget(
        {sessionId: 'session_id' as Protocol.Target.SessionID, targetInfo, waitingForDebugger: false});

    const prerenderTarget = universe.targetManager.targetById(targetId);
    assert.exists(prerenderTarget);
    const resourceTreeModel = prerenderTarget.model(SDK.ResourceTreeModel.ResourceTreeModel);
    assert.exists(resourceTreeModel);

    const primaryPageChangedEvents:
        Array<{frame: SDK.ResourceTreeModel.ResourceTreeFrame, type: SDK.ResourceTreeModel.PrimaryPageChangeType}> = [];
    resourceTreeModel.addEventListener(
        SDK.ResourceTreeModel.Events.PrimaryPageChanged, event => primaryPageChangedEvents.push(event.data));

    const frame = resourceTreeModel.frameAttached('frame_id' as Protocol.Page.FrameId, null);
    childTargetManager.targetInfoChanged({targetInfo: {...targetInfo, subtype: undefined}});

    assert.lengthOf(primaryPageChangedEvents, 1);
    assert.strictEqual(primaryPageChangedEvents[0].frame, frame);
    assert.strictEqual(primaryPageChangedEvents[0].type, SDK.ResourceTreeModel.PrimaryPageChangeType.ACTIVATION);
  });

  it('emits PrimaryPageChanged event only upon navigation of the primary frame', async () => {
    const tabTarget = universe.createTarget({type: SDK.Target.Type.TAB});
    const mainFrameTarget = universe.createTarget({parentTarget: tabTarget});
    const subframeTarget = universe.createTarget({parentTarget: mainFrameTarget});
    const prerenderTarget = universe.createTarget({parentTarget: tabTarget, subtype: 'prerender'});

    const primaryPageChangedEvents:
        Array<{frame: SDK.ResourceTreeModel.ResourceTreeFrame, type: SDK.ResourceTreeModel.PrimaryPageChangeType}> = [];

    [getResourceTreeModel(mainFrameTarget), getResourceTreeModel(subframeTarget), getResourceTreeModel(prerenderTarget)]
        .forEach(resourceTreeModel => {
          resourceTreeModel.addEventListener(
              SDK.ResourceTreeModel.Events.PrimaryPageChanged, event => primaryPageChangedEvents.push(event.data));
        });

    navigate(getMainFrame(mainFrameTarget));
    assert.lengthOf(primaryPageChangedEvents, 1);
    assert.strictEqual(primaryPageChangedEvents[0].frame.id, 'main');
    assert.strictEqual(primaryPageChangedEvents[0].type, SDK.ResourceTreeModel.PrimaryPageChangeType.NAVIGATION);

    navigate(getMainFrame(subframeTarget), {parentId: MAIN_FRAME_ID, id: 'child' as Protocol.Page.FrameId});
    assert.lengthOf(primaryPageChangedEvents, 1);

    navigate(getMainFrame(prerenderTarget));
    assert.lengthOf(primaryPageChangedEvents, 1);
  });

  it('rebuilds the resource tree upon bfcache-navigation', async () => {
    const target = universe.createTarget({connection});
    const frameManager = universe.frameManager;
    const removedFromFrameManagerSpy = sinon.spy(frameManager, 'modelRemoved');
    const addedToFrameManagerSpy = sinon.spy(frameManager, 'modelAdded');
    const resourceTreeModel = getResourceTreeModel(target);
    await resourceTreeModel.once(SDK.ResourceTreeModel.Events.CachedResourcesLoaded);
    const cachedResourcesLoaded = resourceTreeModel.once(SDK.ResourceTreeModel.Events.CachedResourcesLoaded);
    const processPendingEventsSpy = sinon.spy(resourceTreeModel, 'processPendingEvents');
    const initialFrame = resourceTreeModel.frames()[0];

    navigate(getMainFrame(target), {}, Protocol.Page.NavigationType.BackForwardCacheRestore);

    await cachedResourcesLoaded;
    sinon.assert.calledOnce(removedFromFrameManagerSpy);
    sinon.assert.calledOnce(addedToFrameManagerSpy);
    sinon.assert.calledTwice(processPendingEventsSpy);

    const frameAfterNav = resourceTreeModel.frames()[0];
    assert.strictEqual(
        initialFrame, frameAfterNav,
        'Instead of keeping the existing frame, a new frame was created upon bfcache-navigation');
  });

  it('updates frame url and dispatches events on navigatedWithinDocument', async () => {
    const target = universe.createTarget({connection});
    const resourceTreeModel = await getInitializedResourceTreeModel(target);
    const mainFrame = getMainFrame(target);
    const newUrl = urlString`https://example.com/spa-route`;

    const frameNavigatedWithinDocumentSpy = sinon.spy();
    resourceTreeModel.addEventListener(SDK.ResourceTreeModel.Events.FrameNavigatedWithinDocument,
                                       frameNavigatedWithinDocumentSpy);

    connection.dispatchEvent('Page.navigatedWithinDocument', {
      frameId: mainFrame.id,
      url: newUrl,
      navigationType: Protocol.Page.NavigatedWithinDocumentEventNavigationType.HistoryAPI,
    },
                             undefined);

    assert.strictEqual(mainFrame.url, newUrl);
    assert.strictEqual(target.inspectedURL(), newUrl);
    sinon.assert.calledOnce(frameNavigatedWithinDocumentSpy);
    assert.strictEqual(frameNavigatedWithinDocumentSpy.firstCall.args[0].data, mainFrame);
  });

  describe('securityOrigin', () => {
    it('returns a SecurityOrigin instance matching the frame origin', async () => {
      const target = universe.createTarget({connection});
      await getInitializedResourceTreeModel(target);
      const frame = getMainFrame(target);
      assert.strictEqual(frame.securityOrigin().siteId(), 'https://example.com');
      assert.isFalse(frame.securityOrigin().isOpaque());
    });

    it('returns an opaque SecurityOrigin when frame security origin is empty', async () => {
      const target = universe.createTarget({connection});
      await getInitializedResourceTreeModel(target);
      const childFrame = await addChildFrame(target, {securityOrigin: ''});
      assert.isTrue(childFrame.securityOrigin().isOpaque());
    });

    it('updates securityOrigin when navigating to a new origin', async () => {
      const target = universe.createTarget({connection});
      await getInitializedResourceTreeModel(target);
      const frame = getMainFrame(target);
      navigate(frame, {url: urlString`https://new-origin.com/`, securityOrigin: 'https://new-origin.com'});
      assert.strictEqual(frame.securityOrigin().siteId(), 'https://new-origin.com');
    });
  });

  describe('frameForOrigin', () => {
    it('returns the frame matching the security origin under the primary page target', async () => {
      const target = universe.createTarget({connection});
      await getInitializedResourceTreeModel(target);
      const mainFrame = getMainFrame(target);
      const origin = SDK.SecurityOrigin.SecurityOrigin.create('https://example.com');

      const foundFrame = SDK.ResourceTreeModel.ResourceTreeModel.frameForOrigin(target, origin);
      assert.strictEqual(foundFrame, mainFrame);
    });

    it('returns a child frame matching the requested origin', async () => {
      const target = universe.createTarget({connection});
      await getInitializedResourceTreeModel(target);
      const childFrame = await addChildFrame(target, {securityOrigin: 'https://sub.example.com'});
      const origin = SDK.SecurityOrigin.SecurityOrigin.create('https://sub.example.com');

      const foundFrame = SDK.ResourceTreeModel.ResourceTreeModel.frameForOrigin(target, origin);
      assert.strictEqual(foundFrame, childFrame);
    });

    it('returns null when searching for an opaque origin that does not match', async () => {
      const target = universe.createTarget({connection});
      await getInitializedResourceTreeModel(target);
      await addChildFrame(target, {securityOrigin: ''});
      const opaqueOrigin = SDK.SecurityOrigin.SecurityOrigin.create('about:blank');

      const foundFrame = SDK.ResourceTreeModel.ResourceTreeModel.frameForOrigin(target, opaqueOrigin);
      assert.isNull(foundFrame);
    });

    it('matches an opaque frame when searching with its exact SecurityOrigin', async () => {
      const target = universe.createTarget({connection});
      await getInitializedResourceTreeModel(target);
      const childFrame = await addChildFrame(target, {securityOrigin: ''});

      const foundFrame = SDK.ResourceTreeModel.ResourceTreeModel.frameForOrigin(target, childFrame.securityOrigin());
      assert.strictEqual(foundFrame, childFrame);
    });

    it('returns null when origin is not found in any frame', async () => {
      const target = universe.createTarget({connection});
      await getInitializedResourceTreeModel(target);
      const origin = SDK.SecurityOrigin.SecurityOrigin.create('https://not-in-tree.com');

      const foundFrame = SDK.ResourceTreeModel.ResourceTreeModel.frameForOrigin(target, origin);
      assert.isNull(foundFrame);
    });

    it('ignores frames belonging to a different outermost target', async () => {
      const target1 = universe.createTarget({connection});
      await getInitializedResourceTreeModel(target1);

      const otherConnection = new MockCDPConnection();
      mockResourceTree(otherConnection);
      const target2 = universe.createTarget({connection: otherConnection});
      await getInitializedResourceTreeModel(target2);
      const target2Child = await addChildFrame(target2, {securityOrigin: 'https://other-tab.com'});
      assert.exists(target2Child);

      const origin = SDK.SecurityOrigin.SecurityOrigin.create('https://other-tab.com');
      const foundFrame = SDK.ResourceTreeModel.ResourceTreeModel.frameForOrigin(target1, origin);
      assert.isNull(foundFrame);
    });

    it('skips frames with missing or empty security origins', async () => {
      const target = universe.createTarget({connection});
      await getInitializedResourceTreeModel(target);
      await addChildFrame(target, {securityOrigin: ''});
      const origin = SDK.SecurityOrigin.SecurityOrigin.create('https://example.com');

      const foundFrame = SDK.ResourceTreeModel.ResourceTreeModel.frameForOrigin(target, origin);
      assert.strictEqual(foundFrame, getMainFrame(target));
    });

    it('distinguishes different ports on the same host', async () => {
      const target = universe.createTarget({connection});
      await getInitializedResourceTreeModel(target);
      const originWithPort = SDK.SecurityOrigin.SecurityOrigin.create('https://example.com:8080');

      const foundFrame = SDK.ResourceTreeModel.ResourceTreeModel.frameForOrigin(target, originWithPort);
      assert.isNull(foundFrame);
    });

    it('finds a frame hosted on a subframe target belonging to the primary page target', async () => {
      const target = universe.createTarget({connection});
      await getInitializedResourceTreeModel(target);

      const oopifTarget = universe.createTarget({
        type: SDK.Target.Type.FRAME,
        parentTarget: target,
      });
      const oopifFrame = await addChildFrame(oopifTarget, {securityOrigin: 'https://oopif.example.com'});

      const origin = SDK.SecurityOrigin.SecurityOrigin.create('https://oopif.example.com');
      const foundFrame = SDK.ResourceTreeModel.ResourceTreeModel.frameForOrigin(target, origin);
      assert.strictEqual(foundFrame, oopifFrame);
    });

    it('returns null when target has no outermost target', async () => {
      const tabTarget = universe.createTarget({type: SDK.Target.Type.TAB});
      const origin = SDK.SecurityOrigin.SecurityOrigin.create('https://example.com');

      const foundFrame = SDK.ResourceTreeModel.ResourceTreeModel.frameForOrigin(tabTarget, origin);
      assert.isNull(foundFrame);
    });
  });

  describe('SecurityOriginManager events', () => {
    it('dispatches SecurityOriginAdded and MainSecurityOriginChanged when main frame navigates to a new origin',
       async () => {
         const target = universe.createTarget({connection});
         await getInitializedResourceTreeModel(target);
         const securityOriginManager = target.model(SDK.SecurityOriginManager.SecurityOriginManager)!;

         const addedSpy = sinon.spy();
         const changedSpy = sinon.spy();
         securityOriginManager.addEventListener(SDK.SecurityOriginManager.Events.SecurityOriginAdded, addedSpy);
         securityOriginManager.addEventListener(SDK.SecurityOriginManager.Events.MainSecurityOriginChanged, changedSpy);

         const mainFrame = getMainFrame(target);
         navigate(mainFrame, {url: urlString`https://new-origin.com/`, securityOrigin: 'https://new-origin.com'});

         sinon.assert.calledWith(addedSpy, sinon.match({data: 'https://new-origin.com'}));
         sinon.assert.calledWith(changedSpy, sinon.match({
           data: {mainSecurityOrigin: 'https://new-origin.com', unreachableMainSecurityOrigin: null},
         }));
         assert.strictEqual(securityOriginManager.mainSecurityOrigin(), 'https://new-origin.com');
       });

    it('does not dispatch SecurityOriginAdded when a child frame attaches with an existing origin', async () => {
      const target = universe.createTarget({connection});
      await getInitializedResourceTreeModel(target);
      const securityOriginManager = target.model(SDK.SecurityOriginManager.SecurityOriginManager)!;

      const addedSpy = sinon.spy();
      securityOriginManager.addEventListener(SDK.SecurityOriginManager.Events.SecurityOriginAdded, addedSpy);

      await addChildFrame(target, {securityOrigin: 'https://example.com'});

      sinon.assert.notCalled(addedSpy);
      assert.deepEqual(securityOriginManager.securityOrigins(), ['https://example.com']);
    });

    it('dispatches SecurityOriginAdded when a cross-origin child frame attaches', async () => {
      const target = universe.createTarget({connection});
      await getInitializedResourceTreeModel(target);
      const securityOriginManager = target.model(SDK.SecurityOriginManager.SecurityOriginManager)!;

      const addedSpy = sinon.spy();
      securityOriginManager.addEventListener(SDK.SecurityOriginManager.Events.SecurityOriginAdded, addedSpy);

      await addChildFrame(target, {securityOrigin: 'https://cross-origin.com'});

      assert.isTrue(addedSpy.calledOnceWith(sinon.match({data: 'https://cross-origin.com'})));
      assert.sameMembers(securityOriginManager.securityOrigins(), ['https://example.com', 'https://cross-origin.com']);
    });

    it('dispatches SecurityOriginRemoved and SecurityOriginAdded when a child frame navigates', async () => {
      const target = universe.createTarget({connection});
      await getInitializedResourceTreeModel(target);
      const securityOriginManager = target.model(SDK.SecurityOriginManager.SecurityOriginManager)!;

      const childFrame = await addChildFrame(target, {securityOrigin: 'https://cross-origin.com'});

      const addedSpy = sinon.spy();
      const removedSpy = sinon.spy();
      securityOriginManager.addEventListener(SDK.SecurityOriginManager.Events.SecurityOriginAdded, addedSpy);
      securityOriginManager.addEventListener(SDK.SecurityOriginManager.Events.SecurityOriginRemoved, removedSpy);

      navigate(childFrame, {url: urlString`https://second-origin.com/`, securityOrigin: 'https://second-origin.com'});

      assert.isTrue(removedSpy.calledOnceWith(sinon.match({data: 'https://cross-origin.com'})));
      assert.isTrue(addedSpy.calledOnceWith(sinon.match({data: 'https://second-origin.com'})));
      assert.sameMembers(securityOriginManager.securityOrigins(), ['https://example.com', 'https://second-origin.com']);
    });

    it('dispatches SecurityOriginRemoved when a unique-origin child frame is detached', async () => {
      const target = universe.createTarget({connection});
      const resourceTreeModel = await getInitializedResourceTreeModel(target);
      const securityOriginManager = target.model(SDK.SecurityOriginManager.SecurityOriginManager)!;

      const childFrame = await addChildFrame(target, {securityOrigin: 'https://unique-child.com'});
      assert.include(securityOriginManager.securityOrigins(), 'https://unique-child.com');

      const removedSpy = sinon.spy();
      securityOriginManager.addEventListener(SDK.SecurityOriginManager.Events.SecurityOriginRemoved, removedSpy);

      resourceTreeModel.frameDetached(childFrame.id, false);

      assert.isTrue(removedSpy.calledOnceWith(sinon.match({data: 'https://unique-child.com'})));
      assert.deepEqual(securityOriginManager.securityOrigins(), ['https://example.com']);
    });

    it('updates unreachableMainSecurityOrigin when navigating to an unreachable URL', async () => {
      const target = universe.createTarget({connection});
      await getInitializedResourceTreeModel(target);
      const securityOriginManager = target.model(SDK.SecurityOriginManager.SecurityOriginManager)!;

      const changedSpy = sinon.spy();
      securityOriginManager.addEventListener(SDK.SecurityOriginManager.Events.MainSecurityOriginChanged, changedSpy);

      const mainFrame = getMainFrame(target);
      navigate(mainFrame, {
        url: urlString`https://unreachable.example.com/`,
        unreachableUrl: urlString`https://unreachable.example.com/`,
        securityOrigin: '://',
      });

      sinon.assert.calledWith(changedSpy, sinon.match({
        data: {mainSecurityOrigin: '', unreachableMainSecurityOrigin: 'https://unreachable.example.com'},
      }));
      assert.strictEqual(securityOriginManager.unreachableMainSecurityOrigin(), 'https://unreachable.example.com');
    });
  });

  describe('documentURL', () => {
    const MAIN_FRAME_URL = urlString`http://127.0.0.1:8000/devtools/resources/inspected-page.html`;
    const IFRAME_ID = 'IFRAME_ID' as Protocol.Page.FrameId;
    const IFRAME_LOADER_ID = 'IFRAME_LOADER_ID' as Protocol.Network.LoaderId;
    const IFRAME_URL =
        urlString`http://127.0.0.1:8000/devtools/resource-tree/resources/resource-tree-reload-iframe.html`;
    const SCRIPT_URL = urlString`http://127.0.0.1:8000/devtools/resource-tree/resources/script-initial.js`;
    const STYLE_URL = urlString`http://127.0.0.1:8000/devtools/resource-tree/resources/styles-initial-2.css`;

    function dumpResources(resourceTreeModel: SDK.ResourceTreeModel.ResourceTreeModel): string[] {
      const results: Array<{url: string, text: string}> = [];
      resourceTreeModel.forAllResources(resource => {
        results.push({url: resource.url, text: `${resource.url} => ${resource.documentURL}`});
        return false;
      });
      results.sort((a, b) => a.url.localeCompare(b.url));
      return results.map(result => result.text);
    }

    function setMainFrameResourceTree(childFrames?: Protocol.Page.FrameResourceTree[]): void {
      connection.setHandler('Page.getResourceTree', null);
      connection.setSuccessHandler('Page.getResourceTree', () => ({
                                                             frameTree: {
                                                               frame: {
                                                                 ...FRAME,
                                                                 id: MAIN_FRAME_ID,
                                                                 url: MAIN_FRAME_URL,
                                                                 domainAndRegistry: '127.0.0.1',
                                                                 securityOrigin: 'http://127.0.0.1:8000',
                                                               },
                                                               resources: [],
                                                               childFrames,
                                                             },
                                                           }));
    }

    function navigateIframe(): void {
      connection.dispatchEvent('Page.frameNavigated', {
        frame: {
          ...FRAME,
          id: IFRAME_ID,
          parentId: MAIN_FRAME_ID,
          loaderId: IFRAME_LOADER_ID,
          url: IFRAME_URL,
          domainAndRegistry: '127.0.0.1',
          securityOrigin: 'http://127.0.0.1:8000',
        },
        type: Protocol.Page.NavigationType.Navigation,
      },
                               undefined);
    }

    function dispatchResponseReceived(requestId: string, url: Platform.DevToolsPath.UrlString,
                                      type: Protocol.Network.ResourceType, mimeType: string): void {
      connection.dispatchEvent('Network.responseReceived', {
        requestId: requestId as Protocol.Network.RequestId,
        loaderId: IFRAME_LOADER_ID,
        timestamp: 2,
        type,
        hasExtraInfo: false,
        frameId: IFRAME_ID,
        response: {
          url,
          status: 200,
          statusText: 'OK',
          headers: {},
          mimeType,
          charset: '',
          connectionReused: false,
          connectionId: 0,
          encodedDataLength: 0,
          securityState: Protocol.Security.SecurityState.Insecure,
        },
      },
                               undefined);
    }

    function dispatchRequest(
        requestId: string, url: Platform.DevToolsPath.UrlString, type: Protocol.Network.ResourceType,
        documentURL: Platform.DevToolsPath.UrlString = IFRAME_URL, emitLoadingFinished = true): void {
      const typedRequestId = requestId as Protocol.Network.RequestId;
      connection.dispatchEvent('Network.requestWillBeSent', {
        requestId: typedRequestId,
        loaderId: IFRAME_LOADER_ID,
        documentURL,
        request: {
          url,
          method: 'GET',
          headers: {},
          initialPriority: Protocol.Network.ResourcePriority.High,
          referrerPolicy: Protocol.Network.RequestReferrerPolicy.StrictOriginWhenCrossOrigin,
        },
        timestamp: 1,
        wallTime: 1,
        initiator: {type: Protocol.Network.InitiatorType.Parser},
        redirectHasExtraInfo: false,
        type,
        frameId: IFRAME_ID,
      },
                               undefined);
      if (emitLoadingFinished) {
        connection.dispatchEvent('Network.loadingFinished', {
          requestId: typedRequestId,
          timestamp: 3,
          encodedDataLength: 0,
        },
                                 undefined);
      }
    }

    it('derives documentURL from frame.url for main frame and iframe resources in getResourceTree', async () => {
      setMainFrameResourceTree([
        {
          frame: {
            ...FRAME,
            id: IFRAME_ID,
            parentId: MAIN_FRAME_ID,
            loaderId: IFRAME_LOADER_ID,
            url: IFRAME_URL,
            domainAndRegistry: '127.0.0.1',
            securityOrigin: 'http://127.0.0.1:8000',
          },
          resources: [
            {
              url: SCRIPT_URL,
              type: Protocol.Network.ResourceType.Script,
              mimeType: 'text/javascript',
            },
            {
              url: STYLE_URL,
              type: Protocol.Network.ResourceType.Stylesheet,
              mimeType: 'text/css',
            },
          ],
        },
      ]);

      const target = universe.createTarget({connection});
      const resourceTreeModel = await getInitializedResourceTreeModel(target);

      assert.deepEqual(dumpResources(resourceTreeModel), [
        'http://127.0.0.1:8000/devtools/resource-tree/resources/resource-tree-reload-iframe.html => http://127.0.0.1:8000/devtools/resource-tree/resources/resource-tree-reload-iframe.html',
        'http://127.0.0.1:8000/devtools/resource-tree/resources/script-initial.js => http://127.0.0.1:8000/devtools/resource-tree/resources/resource-tree-reload-iframe.html',
        'http://127.0.0.1:8000/devtools/resource-tree/resources/styles-initial-2.css => http://127.0.0.1:8000/devtools/resource-tree/resources/resource-tree-reload-iframe.html',
        'http://127.0.0.1:8000/devtools/resources/inspected-page.html => http://127.0.0.1:8000/devtools/resources/inspected-page.html',
      ]);
    });

    it('sets documentURL for dynamically attached iframe and its network-loaded resources', async () => {
      setMainFrameResourceTree();
      const target = universe.createTarget({connection});
      const resourceTreeModel = await getInitializedResourceTreeModel(target);
      const networkManager = target.model(SDK.NetworkManager.NetworkManager);
      assert.exists(networkManager);

      assert.deepEqual(dumpResources(resourceTreeModel), [
        'http://127.0.0.1:8000/devtools/resources/inspected-page.html => http://127.0.0.1:8000/devtools/resources/inspected-page.html',
      ]);

      dispatchRequest('req-iframe-doc', IFRAME_URL, Protocol.Network.ResourceType.Document, IFRAME_URL, false);
      navigateIframe();

      const iframeFrame = resourceTreeModel.frameForId(IFRAME_ID);
      assert.exists(iframeFrame);
      assert.strictEqual(iframeFrame.url, IFRAME_URL);
      // While the document request is in flight, frameNavigated defers adding the resource.
      assert.deepEqual(dumpResources(resourceTreeModel), [
        'http://127.0.0.1:8000/devtools/resources/inspected-page.html => http://127.0.0.1:8000/devtools/resources/inspected-page.html',
      ]);

      connection.dispatchEvent('Network.loadingFinished', {
        requestId: 'req-iframe-doc' as Protocol.Network.RequestId,
        timestamp: 3,
        encodedDataLength: 0,
      },
                               undefined);

      dispatchRequest('req-script', SCRIPT_URL, Protocol.Network.ResourceType.Script);
      dispatchRequest('req-style', STYLE_URL, Protocol.Network.ResourceType.Stylesheet);

      assert.strictEqual(iframeFrame.resourceForURL(IFRAME_URL)?.request,
                         networkManager.requestForId('req-iframe-doc'));
      assert.strictEqual(iframeFrame.resourceForURL(SCRIPT_URL)?.request, networkManager.requestForId('req-script'));
      assert.strictEqual(iframeFrame.resourceForURL(STYLE_URL)?.request, networkManager.requestForId('req-style'));

      assert.deepEqual(dumpResources(resourceTreeModel), [
        'http://127.0.0.1:8000/devtools/resource-tree/resources/resource-tree-reload-iframe.html => http://127.0.0.1:8000/devtools/resource-tree/resources/resource-tree-reload-iframe.html',
        'http://127.0.0.1:8000/devtools/resource-tree/resources/script-initial.js => http://127.0.0.1:8000/devtools/resource-tree/resources/resource-tree-reload-iframe.html',
        'http://127.0.0.1:8000/devtools/resource-tree/resources/styles-initial-2.css => http://127.0.0.1:8000/devtools/resource-tree/resources/resource-tree-reload-iframe.html',
        'http://127.0.0.1:8000/devtools/resources/inspected-page.html => http://127.0.0.1:8000/devtools/resources/inspected-page.html',
      ]);
    });

    it('uses request.documentURL rather than frame.url when adding finished requests', async () => {
      setMainFrameResourceTree();
      const target = universe.createTarget({connection});
      const resourceTreeModel = await getInitializedResourceTreeModel(target);

      navigateIframe();

      const withinDocumentUrl = urlString`${`${IFRAME_URL}#section`}`;
      connection.dispatchEvent('Page.navigatedWithinDocument', {
        frameId: IFRAME_ID,
        url: withinDocumentUrl,
        navigationType: Protocol.Page.NavigatedWithinDocumentEventNavigationType.HistoryAPI,
      },
                               undefined);

      const iframeFrame = resourceTreeModel.frameForId(IFRAME_ID);
      assert.exists(iframeFrame);
      assert.strictEqual(iframeFrame.url, withinDocumentUrl);

      dispatchRequest('req-script', SCRIPT_URL, Protocol.Network.ResourceType.Script, IFRAME_URL);

      const scriptResource = iframeFrame.resourceForURL(SCRIPT_URL);
      assert.exists(scriptResource);
      assert.strictEqual(scriptResource.documentURL,
                         'http://127.0.0.1:8000/devtools/resource-tree/resources/resource-tree-reload-iframe.html');
    });

    it('derives documentURL from frame.url when request updates are dropped', async () => {
      setMainFrameResourceTree();
      const target = universe.createTarget({connection});
      const resourceTreeModel = await getInitializedResourceTreeModel(target);

      navigateIframe();

      const iframeFrame = resourceTreeModel.frameForId(IFRAME_ID);
      assert.exists(iframeFrame);
      assert.isNull(iframeFrame.resourceForURL(SCRIPT_URL));
      assert.isNull(iframeFrame.resourceForURL(STYLE_URL));

      dispatchResponseReceived('req-script', SCRIPT_URL, Protocol.Network.ResourceType.Script, 'text/javascript');
      dispatchResponseReceived('req-style', STYLE_URL, Protocol.Network.ResourceType.Stylesheet, 'text/css');

      assert.deepEqual(dumpResources(resourceTreeModel), [
        'http://127.0.0.1:8000/devtools/resource-tree/resources/resource-tree-reload-iframe.html => http://127.0.0.1:8000/devtools/resource-tree/resources/resource-tree-reload-iframe.html',
        'http://127.0.0.1:8000/devtools/resource-tree/resources/script-initial.js => http://127.0.0.1:8000/devtools/resource-tree/resources/resource-tree-reload-iframe.html',
        'http://127.0.0.1:8000/devtools/resource-tree/resources/styles-initial-2.css => http://127.0.0.1:8000/devtools/resource-tree/resources/resource-tree-reload-iframe.html',
        'http://127.0.0.1:8000/devtools/resources/inspected-page.html => http://127.0.0.1:8000/devtools/resources/inspected-page.html',
      ]);
    });

    it('skips failed requests when adding finished requests', async () => {
      setMainFrameResourceTree();
      const target = universe.createTarget({connection});
      const resourceTreeModel = await getInitializedResourceTreeModel(target);

      navigateIframe();

      dispatchRequest('req-failed', SCRIPT_URL, Protocol.Network.ResourceType.Script, IFRAME_URL, false);
      connection.dispatchEvent('Network.loadingFailed', {
        requestId: 'req-failed' as Protocol.Network.RequestId,
        timestamp: 3,
        type: Protocol.Network.ResourceType.Script,
        errorText: 'net::ERR_FAILED',
      },
                               undefined);

      const iframeFrame = resourceTreeModel.frameForId(IFRAME_ID);
      assert.exists(iframeFrame);
      assert.isNull(iframeFrame.resourceForURL(SCRIPT_URL));
    });

    it('ignores dropped request updates when the frame already tracks the URL', async () => {
      setMainFrameResourceTree();
      const target = universe.createTarget({connection});
      const resourceTreeModel = await getInitializedResourceTreeModel(target);
      const networkManager = target.model(SDK.NetworkManager.NetworkManager);
      assert.exists(networkManager);

      navigateIframe();

      dispatchRequest('req-script', SCRIPT_URL, Protocol.Network.ResourceType.Script, IFRAME_URL);
      const iframeFrame = resourceTreeModel.frameForId(IFRAME_ID);
      assert.exists(iframeFrame);
      const originalResource = iframeFrame.resourceForURL(SCRIPT_URL);
      assert.exists(originalResource);

      connection.dispatchEvent('Page.navigatedWithinDocument', {
        frameId: IFRAME_ID,
        url: `${IFRAME_URL}#updated`,
        navigationType: Protocol.Page.NavigatedWithinDocumentEventNavigationType.HistoryAPI,
      },
                               undefined);
      dispatchResponseReceived('req-dropped', SCRIPT_URL, Protocol.Network.ResourceType.Script, 'text/javascript');

      assert.strictEqual(iframeFrame.resourceForURL(SCRIPT_URL), originalResource);
      assert.strictEqual(originalResource.request, networkManager.requestForId('req-script'));
      assert.strictEqual(originalResource.documentURL, IFRAME_URL);
    });
  });

  describe('executionContextComparator', () => {
    afterEach(() => {
      universe.dispose();
    });

    function dispatchChildFrameNavigation(
        frameId: Protocol.Page.FrameId,
        parentFrameId: Protocol.Page.FrameId,
        url: string,
        sessionId: string,
        ): void {
      connection.dispatchEvent('Page.frameAttached', {frameId, parentFrameId}, sessionId);
      connection.dispatchEvent(
          'Page.frameNavigated',
          {
            frame: getEffectivePayload(frameId, FRAME, {parentId: parentFrameId, url}),
            type: Protocol.Page.NavigationType.Navigation,
          },
          sessionId,
      );
    }

    function dispatchExecutionContextCreated(
        targetSessionId: string,
        id: number,
        frameId: Protocol.Page.FrameId|undefined,
        isDefault = true,
        name = '',
        ): void {
      connection.dispatchEvent(
          'Runtime.executionContextCreated',
          {
            context: {
              id: id as Protocol.Runtime.ExecutionContextId,
              origin: 'https://example.com',
              name,
              uniqueId: `unique-${targetSessionId}-${id}`,
              auxData: {isDefault, frameId},
            },
          },
          targetSessionId,
      );
    }

    it('sorts execution contexts by resource tree frame hierarchy', async () => {
      const target = universe.createTarget({connection});
      const resourceTreeModel = await getInitializedResourceTreeModel(target);
      const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      assert.isOk(runtimeModel);

      const iframe1Id = 'iframe-1' as Protocol.Page.FrameId;
      const iframe2Id = 'iframe-2' as Protocol.Page.FrameId;
      dispatchChildFrameNavigation(iframe1Id, MAIN_FRAME_ID, 'https://example.com/execution-context-iframe1.html',
                                   target.sessionId);
      dispatchChildFrameNavigation(iframe2Id, iframe1Id, 'https://example.com/execution-context-iframe2.html',
                                   target.sessionId);

      // Emit out-of-order so insertion order, reverse order, and context ID order all differ from tree order.
      dispatchExecutionContextCreated(target.sessionId, 3, iframe1Id);
      dispatchExecutionContextCreated(target.sessionId, 1, iframe2Id);
      dispatchExecutionContextCreated(target.sessionId, 2, MAIN_FRAME_ID);

      const contexts = runtimeModel.executionContexts();
      assert.lengthOf(contexts, 3);
      const frameNames = contexts.map(context => {
        assert.isOk(context.frameId);
        const frame = resourceTreeModel.frameForId(context.frameId);
        assert.isOk(frame);
        return frame.displayName();
      });
      assert.deepEqual(frameNames, [
        'top',
        'execution-context-iframe1.html',
        'execution-context-iframe2.html',
      ]);
      const comparator = runtimeModel.executionContextComparator();
      assert.strictEqual(comparator(contexts[0], contexts[2]), -1);
      assert.strictEqual(comparator(contexts[2], contexts[0]), 1);
    });
  });
});

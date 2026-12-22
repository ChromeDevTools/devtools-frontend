// Copyright 2022 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import type {Chrome} from '../../../extension-api/ExtensionAPI.js';
import * as Common from '../../core/common/common.js';
import * as Platform from '../../core/platform/platform.js';
import * as Root from '../../core/root/root.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as TextUtils from '../../core/text_utils/text_utils.js';
import * as Protocol from '../../generated/protocol.js';
import * as Bindings from '../../models/bindings/bindings.js';
import * as Extensions from '../../models/extensions/extensions.js';
import type * as HAR from '../../models/har/har.js';
import * as Logs from '../../models/logs/logs.js';
import * as Persistence from '../../models/persistence/persistence.js';
import * as Workspace from '../../models/workspace/workspace.js';
import {renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {createTarget, expectConsoleLogs} from '../../testing/EnvironmentHelpers.js';
import {expectCall, spyCall} from '../../testing/ExpectStubCall.js';
import {
  type ExtensionContext,
  getExtensionOrigin,
  setupDevtoolsExtensionHooks,
} from '../../testing/ExtensionHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import type {MockDebuggerBackend} from '../../testing/MockScopeChain.js';
import {createNetworkRequest} from '../../testing/NetworkRequestHelpers.js';
import {
  addChildFrame,
  FRAME_URL,
  getInitializedResourceTreeModel,
  getMainFrame,
  mockResourceTree,
} from '../../testing/ResourceTreeHelpers.js';
import {encodeSourceMap} from '../../testing/SourceMapEncoder.js';
import {createFileSystemUISourceCode} from '../../testing/UISourceCodeHelpers.js';
import * as ObjectUI from '../../ui/legacy/components/object_ui/object_ui.js';
import * as Components from '../../ui/legacy/components/utils/utils.js';
import * as UI from '../../ui/legacy/legacy.js';

import * as PanelCommon from './common.js';

const {urlString} = Platform.DevToolsPath;

interface TestHARLog {
  entries: Array<{
    request: {
      url: string,
    },
  }&Chrome.DevTools.Request>;
}

function getBackend(context: ExtensionContext): MockDebuggerBackend {
  assert.exists(context.backend);
  return context.backend as MockDebuggerBackend;
}

describe('Extensions', () => {
  const context = setupDevtoolsExtensionHooks();

  it('are initialized after the target is initialized and navigated to a non-privileged URL', async () => {
    // This check is a proxy for verifying that the extension has been initialized. Outside of the test the extension
    // API is available as soon as the extension page is loaded, which we don't do in the test.
    assert.isUndefined(context.chrome.devtools);

    const addExtensionStub = sinon.stub(PanelCommon.ExtensionServer.ExtensionServer.instance(), 'addExtension');
    getBackend(context).createTarget().setInspectedURL(urlString`http://example.com`);
    sinon.assert.calledOnceWithExactly(addExtensionStub, context.extensionDescriptor);
  });

  it('are not initialized before the target is initialized and navigated to a non-privileged URL', async () => {
    // This check is a proxy for verifying that the extension has been initialized. Outside of the test the extension
    // API is available as soon as the extension page is loaded, which we don't do in the test.
    assert.isUndefined(context.chrome.devtools);

    const addExtensionStub = sinon.stub(PanelCommon.ExtensionServer.ExtensionServer.instance(), 'addExtension');
    getBackend(context).createTarget().setInspectedURL(urlString`chrome://version`);
    sinon.assert.notCalled(addExtensionStub);
  });

  it('applies network.addRequestHeaders when no host policy is configured', async () => {
    const target = getBackend(context).createTarget({type: SDK.Target.Type.FRAME});
    target.setInspectedURL(urlString`http://example.com`);
    assert.exists(context.chrome.devtools);

    const headersCall = spyCall(SDK.NetworkManager.MultitargetNetworkManager.instance(), 'setExtraHTTPHeaders');

    const networkApi = context.chrome.devtools?.network as Extensions.ExtensionAPI.PrivateAPI.Network;
    networkApi.addRequestHeaders({'X-Test': 'v'});

    const {args} = await headersCall;
    assert.deepEqual(args[0], {'X-Test': 'v'});
  });

  it('defers loading extensions until after navigation from a privileged to a non-privileged host', async () => {
    const addExtensionSpy = sinon.spy(PanelCommon.ExtensionServer.ExtensionServer.instance(), 'addExtension');
    const target = getBackend(context).createTarget({type: SDK.Target.Type.FRAME});
    target.setInspectedURL(urlString`chrome://abcdef`);
    assert.isTrue(addExtensionSpy.notCalled, 'addExtension not called');

    target.setInspectedURL(allowedUrl);
    assert.isTrue(addExtensionSpy.calledOnce, 'addExtension called once');
    assert.isTrue(addExtensionSpy.returned(true), 'addExtension returned true');
  });

  it('does not allow extensions on foreign extension URLs', async () => {
    const addExtensionSpy = sinon.spy(PanelCommon.ExtensionServer.ExtensionServer.instance(), 'addExtension');
    const target = getBackend(context).createTarget({type: SDK.Target.Type.FRAME});
    for (const url of [urlString`chrome-extension://other-extension/page.html`,
                       urlString`blob:chrome-extension://other-extension/uuid`,
                       urlString`filesystem:chrome-extension://other-extension/temporary/page.html`,
    ]) {
      addExtensionSpy.resetHistory();
      target.setInspectedURL(url);
      assert.isTrue(addExtensionSpy.calledOnce, `addExtension called once for ${url}`);
      assert.isUndefined(addExtensionSpy.firstCall.returnValue, `addExtension returned undefined for ${url}`);
    }
  });

  it('does not allow extensions without file access on file and blob:file URLs', async () => {
    const addExtensionSpy = sinon.spy(PanelCommon.ExtensionServer.ExtensionServer.instance(), 'addExtension');
    const target = getBackend(context).createTarget({type: SDK.Target.Type.FRAME});
    for (const url of [urlString`file:///path/to/file.html`, urlString`blob:file:///path/to/file.html`]) {
      addExtensionSpy.resetHistory();
      target.setInspectedURL(url);
      assert.isTrue(addExtensionSpy.calledOnce, `addExtension called once for ${url}`);
      assert.isUndefined(addExtensionSpy.firstCall.returnValue, `addExtension returned undefined for ${url}`);
    }
  });

  it('only returns page resources for allowed targets', async () => {
    const urls = ['http://example.com', 'chrome://version'] as Platform.DevToolsPath.UrlString[];
    const targets = urls.map(async url => {
      const target = getBackend(context).createTarget({url});
      const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
      assert.isNotNull(resourceTreeModel);
      if (!resourceTreeModel.cachedResourcesLoaded()) {
        await resourceTreeModel.once(SDK.ResourceTreeModel.Events.CachedResourcesLoaded);
      }
      target.setInspectedURL(url);
      const mainFrame = getMainFrame(target, {url});
      mainFrame.addResource(new SDK.Resource.Resource(resourceTreeModel, null, url, url, null, null,
                                                      Common.ResourceType.resourceTypes.Document, 'application/text',
                                                      null, null));
      return target;
    });

    await Promise.all(targets);

    const resources = await context.chrome.devtools!.inspectedWindow.getResources();

    assert.deepEqual(resources.map(r => r.url), ['http://example.com']);
  });

  describe('Resource', () => {
    let target: SDK.Target.Target;
    let project: Bindings.ContentProviderBasedProject.ContentProviderBasedProject;

    beforeEach(() => {
      target = getBackend(context).createTarget();
      const inspectedUrl = urlString`https://www.example.com/`;
      target.setInspectedURL(inspectedUrl);

      project = new Bindings.ContentProviderBasedProject.ContentProviderBasedProject(
          Workspace.Workspace.WorkspaceImpl.instance(), target.id(), Workspace.Workspace.projectTypes.Network, '',
          false /* isServiceProject */);

      const targetManager = target.targetManager();
      const resourceMapping =
          new Bindings.ResourceMapping.ResourceMapping(targetManager, Workspace.Workspace.WorkspaceImpl.instance());
      const ignoreListManager = Workspace.IgnoreListManager.IgnoreListManager.instance({forceNew: true});
      Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance({
        forceNew: true,
        resourceMapping,
        targetManager,
        ignoreListManager,
        workspace: Workspace.Workspace.WorkspaceImpl.instance(),
      });
    });

    describe('setFunctionRangesForScript', () => {
      expectConsoleLogs({
        error: [
          'Extension server error: Invalid argument command: expected a source map script resource for url: https://example.com/normal.js',
          'Extension server error: Invalid argument command: expected valid scriptUrl and non-empty NamedFunctionRanges',
        ],
      });

      const validFunctionRanges = [{start: {line: 0, column: 0}, end: {line: 10, column: 1}, name: 'foo'}];
      it('correctly calls DebuggerWorkspaceBindings.setFunctionRanges via Resource.setFunctionRangesForScript API',
         async () => {
           // create a mock uiSourceCode for the sourceMap script
           const scriptUrl = urlString`https://example.com/foo.js.map/foo.js`;
           project.addUISourceCode(
               new Workspace.UISourceCode.UISourceCode(project, scriptUrl,
                                                       Common.ResourceType.resourceTypes.SourceMapScript),
           );
           // create a mock uiSourceCode for the non-sourceMap script
           const normalScriptUrl = urlString`https://example.com/normal.js`;
           project.addUISourceCode(
               new Workspace.UISourceCode.UISourceCode(project, normalScriptUrl,
                                                       Common.ResourceType.resourceTypes.Script),
           );
           const uiSourceCode = project.uiSourceCodeForURL(scriptUrl);
           assert.exists(uiSourceCode);
           assert.exists(context.chrome.devtools);

           const resources = await new Promise<Chrome.DevTools.Resource[]>(
               r => context.chrome.devtools?.inspectedWindow.getResources(r));

           const nonSourceMapScripts = resources.filter(r => r.type !== 'sm-script');
           const sourceMapScripts = resources.filter(r => r.type === 'sm-script');

           const workspaceBindingSetFunctionRangesStub =
               sinon.stub(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance(), 'setFunctionRanges');

           // The assert.throws() helper does not work with async/await, hence the manual try catch
           let didThrow = false;
           try {
             // Should throw if called with a non-sourceMap script
             await nonSourceMapScripts[0].setFunctionRangesForScript(validFunctionRanges);
           } catch (e) {
             didThrow = true;
             assertIsStatus(e);
             assert.strictEqual(e.code, 'E_BADARG');
           }
           assert.isTrue(didThrow, 'SetFunctionRangesForScript did not throw an error as expected.');

           try {
             // Should throw if called with invalid/empty ranges
             await sourceMapScripts[0].setFunctionRangesForScript([/** empty ranges */]);
           } catch (e) {
             didThrow = true;
             assertIsStatus(e);
             assert.strictEqual(e.code, 'E_BADARG');
           }
           assert.isTrue(didThrow, 'SetFunctionRangesForScript did not throw an error as expected.');
           sinon.assert.notCalled(workspaceBindingSetFunctionRangesStub);
           await sourceMapScripts[0].setFunctionRangesForScript(validFunctionRanges);
           sinon.assert.calledOnceWithExactly(workspaceBindingSetFunctionRangesStub, uiSourceCode, validFunctionRanges);
         });
    });

    it('returns the buildId', async () => {
      const stubScript = sinon.createStubInstance(SDK.Script.Script);
      // @ts-expect-error
      stubScript.buildId = 'my-build-id';
      stubScript.target.returns(target);
      stubScript.contentURL.returns(urlString`http://example.com/index.js`);
      stubScript.hasSourceURL = false;
      sinon.stub(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance(), 'scriptsForUISourceCode')
          .returns([stubScript]);
      project.addUISourceCode(
          new Workspace.UISourceCode.UISourceCode(project, urlString`http://example.com/index.js`,
                                                  Common.ResourceType.resourceTypes.Script),
      );

      const resources =
          await new Promise<Chrome.DevTools.Resource[]>(r => context.chrome.devtools?.inspectedWindow.getResources(r));

      assert.strictEqual(resources[0].url, 'http://example.com/index.js');
      assert.strictEqual(resources[0].buildId, 'my-build-id');
    });
  });
});

describe('Extensions', () => {
  const context = setupDevtoolsExtensionHooks();

  beforeEach(() => {
    getBackend(context).createTarget().setInspectedURL(urlString`http://example.com`);
  });

  it('can register and unregister a global open resource handler', async () => {
    const registerLinkHandlerSpy = spyCall(Components.Linkifier.Linkifier, 'registerLinkHandler');
    const unregisterLinkHandlerSpy = spyCall(Components.Linkifier.Linkifier, 'unregisterLinkHandler');

    // Register without a specific scheme (global handler).
    context.chrome.devtools?.panels.setOpenResourceHandler(() => {});

    const registration = await (await registerLinkHandlerSpy).args[0];
    assert.strictEqual(registration.title, 'TestExtension');
    assert.isUndefined(registration.scheme);
    assert.isFunction(registration.handler);
    assert.isFunction(registration.shouldHandleOpenResource);

    // Now unregister the extension.
    context.chrome.devtools?.panels.setOpenResourceHandler();

    const unregistration = await (await unregisterLinkHandlerSpy).args[0];
    assert.strictEqual(unregistration.title, 'TestExtension');
    assert.isUndefined(unregistration.scheme);
    assert.isFunction(unregistration.handler);
    assert.isFunction(unregistration.shouldHandleOpenResource);
  });
});

describe('Extensions', () => {
  const context = setupDevtoolsExtensionHooks();

  expectConsoleLogs({
    warn: ['evaluate: the main frame is not yet available'],
    error: [
      'Extension server error: Invalid argument urlScheme: Scheme is forbidden',
      'Extension server error: Invalid argument urlScheme: Scheme is forbidden',
      'Extension server error: Invalid argument urlScheme: Scheme is forbidden',
      'Extension server error: Object not found: <top>',
    ],
  });
  beforeEach(() => {
    getBackend(context).createTarget().setInspectedURL(Platform.DevToolsPath.urlString`http://example.com`);
  });

  it('cannot register an open resource handler for forbidden schemes', async () => {
    const registerLinkHandlerSpy = sinon.spy(Components.Linkifier.Linkifier, 'registerLinkHandler');

    context.chrome.devtools?.panels.setOpenResourceHandler(() => {}, 'chrome:');
    context.chrome.devtools?.panels.setOpenResourceHandler(() => {}, 'chrome-extension:');
    context.chrome.devtools?.panels.setOpenResourceHandler(() => {}, 'file:');

    // Wait for the messages to be processed by sending a dummy eval request
    await new Promise(resolve => context.chrome.devtools?.inspectedWindow.eval('1', undefined, resolve));

    sinon.assert.notCalled(registerLinkHandlerSpy);
  });
});

describe('Extensions', () => {
  const context = setupDevtoolsExtensionHooks();

  beforeEach(() => {
    getBackend(context).createTarget().setInspectedURL(Platform.DevToolsPath.urlString`http://example.com`);
  });

  it('can register and unregister a scheme specific open resource handler', async () => {
    const registerLinkHandlerSpy = spyCall(Components.Linkifier.Linkifier, 'registerLinkHandler');
    const unregisterLinkHandlerSpy = spyCall(Components.Linkifier.Linkifier, 'unregisterLinkHandler');

    context.chrome.devtools?.panels.setOpenResourceHandler(() => {}, 'foo-extension:');

    const registration = await (await registerLinkHandlerSpy).args[0];
    assert.strictEqual(registration.title, 'TestExtension');
    assert.strictEqual(registration.scheme, 'foo-extension:');
    assert.isFunction(registration.handler);
    assert.isFunction(registration.shouldHandleOpenResource);

    // Now unregister the extension.
    context.chrome.devtools?.panels.setOpenResourceHandler();

    const unregistration = await (await unregisterLinkHandlerSpy).args[0];
    assert.strictEqual(unregistration.title, 'TestExtension');
    assert.isUndefined(unregistration.scheme);
    assert.isFunction(unregistration.handler);
    assert.isFunction(unregistration.shouldHandleOpenResource);
  });
});

describe('Extensions', () => {
  const context = setupDevtoolsExtensionHooks();

  expectConsoleLogs({
    warn: ['evaluate: the main frame is not yet available'],
    error: [
      'Extension server error: Object not found: <top>',
      'Extension server error: Operation failed: https://example.com/ has no execution context',
    ],
  });
  beforeEach(() => {
    getBackend(context).createTarget().setInspectedURL(urlString`http://example.com`);
  });

  it('can register a recorder extension for export', async () => {
    class RecorderPlugin {
      async stringify(recording: object) {
        return JSON.stringify(recording);
      }
      async stringifyStep(step: object) {
        return JSON.stringify(step);
      }
    }
    const extensionPlugin = new RecorderPlugin();
    await context.chrome.devtools?.recorder.registerRecorderExtensionPlugin(extensionPlugin, 'Test', 'text/javascript');

    const manager = Extensions.RecorderPluginManager.RecorderPluginManager.instance();
    assert.lengthOf(manager.plugins(), 1);
    const plugin = manager.plugins()[0];

    const result = await plugin.stringify({
      name: 'test',
      steps: [],
    });

    const stepResult = await plugin.stringifyStep({
      type: 'scroll',
    });

    assert.lengthOf(manager.plugins(), 1);
    assert.strictEqual(manager.plugins()[0].getMediaType(), 'text/javascript');
    assert.strictEqual(manager.plugins()[0].getName(), 'Test');
    assert.deepEqual(manager.plugins()[0].getCapabilities(), ['export']);
    assert.deepEqual(result, '{"name":"test","steps":[]}');
    assert.deepEqual(stepResult, '{"type":"scroll"}');

    await context.chrome.devtools?.recorder.unregisterRecorderExtensionPlugin(extensionPlugin);
  });

  it('can register a recorder extension for replay', async () => {
    class RecorderPlugin {
      replay(_recording: object) {
        return;
      }
    }
    const extensionPlugin = new RecorderPlugin();
    await context.chrome.devtools?.recorder.registerRecorderExtensionPlugin(extensionPlugin, 'Replay');

    const manager = Extensions.RecorderPluginManager.RecorderPluginManager.instance();
    assert.lengthOf(manager.plugins(), 1);
    const plugin = manager.plugins()[0];

    await plugin.replay({
      name: 'test',
      steps: [],
    });

    assert.lengthOf(manager.plugins(), 1);
    assert.deepEqual(manager.plugins()[0].getCapabilities(), ['replay']);
    assert.strictEqual(manager.plugins()[0].getName(), 'Replay');

    await context.chrome.devtools?.recorder.unregisterRecorderExtensionPlugin(extensionPlugin);
  });

  it('can create and show a panel for Recorder', async () => {
    const panel = await context.chrome.devtools?.panels.create('Test', 'test.png', 'test.html');
    class RecorderPlugin {
      replay(_recording: object) {
        panel?.show();
      }
    }
    const extensionPlugin = new RecorderPlugin();
    await context.chrome.devtools?.recorder.registerRecorderExtensionPlugin(extensionPlugin, 'Replay');
    const manager = Extensions.RecorderPluginManager.RecorderPluginManager.instance();

    assert.lengthOf(manager.plugins(), 1);

    const plugin = manager.plugins()[0];

    const stub = sinon.stub(UI.InspectorView.InspectorView.instance(), 'showPanel').callsFake(() => Promise.resolve());
    await plugin.replay({
      name: 'test',
      steps: [],
    });

    sinon.assert.called(stub);

    await context.chrome.devtools?.recorder.unregisterRecorderExtensionPlugin(extensionPlugin);
  });

  it('can create and show a view for Recorder', async () => {
    const view = await context.chrome.devtools?.recorder.createView('Test', 'test.html');
    class RecorderPlugin {
      replay(_recording: object) {
        view?.show();
      }
    }
    const extensionPlugin = new RecorderPlugin();
    await context.chrome.devtools?.recorder.registerRecorderExtensionPlugin(extensionPlugin, 'Replay');
    const manager = Extensions.RecorderPluginManager.RecorderPluginManager.instance();

    assert.lengthOf(manager.plugins(), 1);
    assert.lengthOf(manager.views(), 1);

    const plugin = manager.plugins()[0];
    const onceShowRequested = manager.once(Extensions.RecorderPluginManager.Events.SHOW_VIEW_REQUESTED);
    await plugin.replay({
      name: 'test',
      steps: [],
    });
    const viewDescriptor = await onceShowRequested;
    assert.deepEqual(viewDescriptor.title, 'Test');

    await context.chrome.devtools?.recorder.unregisterRecorderExtensionPlugin(extensionPlugin);
  });

  it('can not show a view for Recorder without using the replay trigger', async () => {
    const view = await context.chrome.devtools?.recorder.createView('Test', 'test.html');
    class RecorderPlugin {
      replay(_recording: object) {
      }
      stringify(recording: object) {
        return JSON.stringify(recording);
      }
    }
    const extensionPlugin = new RecorderPlugin();
    await context.chrome.devtools?.recorder.registerRecorderExtensionPlugin(extensionPlugin, 'Replay');
    const manager = Extensions.RecorderPluginManager.RecorderPluginManager.instance();

    assert.lengthOf(manager.plugins(), 1);
    assert.lengthOf(manager.views(), 1);

    const events: object[] = [];
    manager.addEventListener(Extensions.RecorderPluginManager.Events.SHOW_VIEW_REQUESTED, event => {
      events.push(event);
    });
    view?.show();

    // Sending inspectedWindow.eval should flush the message queue and make sure
    // that the ShowViewRequested command was not actually dispatched.
    await new Promise(resolve => context.chrome.devtools?.inspectedWindow.eval('1', undefined, resolve));

    assert.deepEqual(events, []);
    await context.chrome.devtools?.recorder.unregisterRecorderExtensionPlugin(extensionPlugin);
  });

  it('can dispatch hide and show events', async () => {
    const view = await context.chrome.devtools?.recorder.createView('Test', 'test.html');

    const onShownCalled = sinon.promise();
    const onShown = () => onShownCalled.resolve(true);
    const onHiddenCalled = sinon.promise();
    const onHidden = () => onHiddenCalled.resolve(true);

    view?.onHidden.addListener(onHidden);
    view?.onShown.addListener(onShown);

    class RecorderPlugin {
      replay(_recording: object) {
        view?.show();
      }
    }
    const extensionPlugin = new RecorderPlugin();
    await context.chrome.devtools?.recorder.registerRecorderExtensionPlugin(extensionPlugin, 'Replay');
    const manager = Extensions.RecorderPluginManager.RecorderPluginManager.instance();

    const plugin = manager.plugins()[0];
    const onceShowRequested = manager.once(Extensions.RecorderPluginManager.Events.SHOW_VIEW_REQUESTED);
    await plugin.replay({
      name: 'test',
      steps: [],
    });
    const viewDescriptor = await onceShowRequested;
    assert.deepEqual(viewDescriptor.title, 'Test');

    const descriptor = manager.getViewDescriptor(viewDescriptor.id);

    descriptor?.onShown();
    await onShownCalled;

    descriptor?.onHidden();
    await onHiddenCalled;

    await context.chrome.devtools?.recorder.unregisterRecorderExtensionPlugin(extensionPlugin);
  });

  it('cannot show a Recorder view registered by another extension', async () => {
    sinon.stub(console, 'error');
    const view = await context.chrome.devtools?.recorder.createView('Test', 'test.html');
    assert.exists(view);
    const viewId = (view as unknown as {_id: string})._id;

    const server = PanelCommon.ExtensionServer.ExtensionServer.instance();
    const attackerOrigin = Platform.DevToolsPath.urlString`chrome-extension://attacker`;
    const attackerDescriptor = {
      startPage: `${attackerOrigin}/blank.html`,
      name: 'AttackerExtension',
      exposeExperimentalAPIs: true,
      allowFileAccess: false,
    };
    server.addExtension(attackerDescriptor);

    const channel = new MessageChannel();
    window.dispatchEvent(
        new MessageEvent('message', {data: 'registerExtension', origin: attackerOrigin, ports: [channel.port1]}));

    const responsePromise = new Promise<{
      command: string,
      connectId: number,
      result: PanelCommon.ExtensionServer.Record,
    }>(resolve => {
      channel.port2.onmessage = (event: MessageEvent<{
        command: string,
        connectId: number,
        result: PanelCommon.ExtensionServer.Record,
      }>) => resolve(event.data);
    });
    channel.port2.postMessage({
      command: 'showRecorderView',
      id: viewId,
      requestId: 123,
    });

    const response = await responsePromise;
    assert.isTrue(response.result.isError);
    assert.strictEqual(response.result.code, 'E_FAILED');
    assert.strictEqual(response.result.description, 'Operation failed: %s');
    assert.deepEqual(response.result.details, ['Permission denied']);
    sinon.assert.calledWith(console.error as sinon.SinonStub,
                            'Extension server error: Operation failed: Permission denied');
  });

  it('reload only the main toplevel frame', async () => {
    const target = SDK.TargetManager.TargetManager.instance().primaryPageTarget();
    assert.isNotNull(target);
    const secondTarget = getBackend(context).createTarget();

    const secondResourceTreeModel = secondTarget.model(SDK.ResourceTreeModel.ResourceTreeModel);
    assert.isNotNull(secondResourceTreeModel);
    const secondReloadStub = sinon.stub(secondResourceTreeModel, 'reloadPage');
    const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
    assert.isNotNull(resourceTreeModel);
    const reloadStub = sinon.stub(resourceTreeModel, 'reloadPage');
    const reloadPromise = new Promise(resolve => reloadStub.callsFake(resolve));
    context.chrome.devtools!.inspectedWindow.reload();
    await reloadPromise;
    sinon.assert.calledOnce(reloadStub);
    sinon.assert.notCalled(secondReloadStub);
  });

  it('correcly installs blocked extensions after navigation', async () => {
    const target = SDK.TargetManager.TargetManager.instance().primaryPageTarget();
    assert.isOk(target);
    target.setInspectedURL(urlString`chrome://version`);
    const extensionServer = PanelCommon.ExtensionServer.ExtensionServer.instance();

    const addExtensionSpy = sinon.spy(extensionServer, 'addExtension');

    assert.isUndefined(extensionServer.addExtension({
      startPage: 'about:blank',
      name: 'ext',
      exposeExperimentalAPIs: false,
    }));
    target.setInspectedURL(urlString`http://example.com`);

    assert.deepEqual(addExtensionSpy.returnValues, [undefined, true]);
  });

  it('correcly reenables extensions after navigation', async () => {
    const target = SDK.TargetManager.TargetManager.instance().primaryPageTarget();
    assert.isOk(target);
    const extensionServer = PanelCommon.ExtensionServer.ExtensionServer.instance();

    assert.isTrue(extensionServer.isEnabledForTest);
    target.setInspectedURL(urlString`chrome://version`);
    assert.isFalse(extensionServer.isEnabledForTest);
    target.setInspectedURL(urlString`http://example.com`);
    assert.isTrue(extensionServer.isEnabledForTest);
  });
});

const allowedUrl = FRAME_URL;
const blockedUrl = urlString`http://web.dev`;
const hostsPolicy = {
  runtimeAllowedHosts: [allowedUrl],
  runtimeBlockedHosts: [allowedUrl, blockedUrl],
};

describe('openResource hosts policy', () => {
  const blockedUrl = urlString`http://web.dev/script.js`;
  const allowedUrl = urlString`http://example.com/script.js`;
  const context = setupDevtoolsExtensionHooks({
    hostsPolicy: {runtimeAllowedHosts: [FRAME_URL], runtimeBlockedHosts: ['http://web.dev/*']},
  });
  expectConsoleLogs({error: ['Extension server error: Operation failed: Permission denied']});
  const permissionDenied = {
    code: 'E_FAILED',
    description: 'Operation failed: %s',
    details: ['Permission denied'],
    isError: true,
  };

  beforeEach(() => {
    const target = getBackend(context).createTarget({type: SDK.Target.Type.FRAME});
    target.setInspectedURL(FRAME_URL);
    assert.exists(context.chrome.devtools);
  });

  function createSourceURLScript(url: Platform.DevToolsPath.UrlString, targetUrl: Platform.DevToolsPath.UrlString) {
    const target = getBackend(context).createTarget({id: 'script-target' as Protocol.Target.TargetID});
    target.setInspectedURL(targetUrl);
    const script = sinon.createStubInstance(SDK.Script.Script, {target, contentURL: url});
    script.hasSourceURL = true;
    const project = new Bindings.ContentProviderBasedProject.ContentProviderBasedProject(
        Workspace.Workspace.WorkspaceImpl.instance(), 'open-resource-test', Workspace.Workspace.projectTypes.Network,
        '', false);
    const source = new Workspace.UISourceCode.UISourceCode(project, url, Common.ResourceType.resourceTypes.Script);
    project.addUISourceCode(source);
    sinon.stub(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding, 'instance')
        .returns(sinon.createStubInstance(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding,
                                          {scriptsForUISourceCode: [script], sourceMapURLsForUISourceCode: []}));
    sinon.stub(Workspace.Workspace.WorkspaceImpl.instance(), 'uiSourceCodeForURL').withArgs(url).returns(source);
    return source;
  }

  async function openResource(url: Platform.DevToolsPath.UrlString): Promise<unknown> {
    assert.exists(context.chrome.devtools);
    return await new Promise<unknown>(resolve => {
      context.chrome.devtools!.panels.openResource(url, 0, undefined, (response?: unknown) => resolve(response));
    });
  }

  it('denies blocked URLs whether or not a resource exists', async () => {
    sinon.stub(Workspace.Workspace.WorkspaceImpl.instance(), 'uiSourceCodeForURL').returns(null);
    const resourceLookup = sinon.stub(SDK.ResourceTreeModel.ResourceTreeModel, 'resourceForURL');
    const networkLookup = sinon.stub(Logs.NetworkLog.NetworkLog.instance(), 'requestForURL').returns(null);
    const reveal = sinon.stub(Common.Revealer.RevealerRegistry.instance(), 'reveal').resolves();

    for (const resource of [sinon.createStubInstance(SDK.Resource.Resource), null]) {
      resourceLookup.returns(resource);
      assert.deepEqual(await openResource(blockedUrl), permissionDenied);
    }
    sinon.assert.notCalled(resourceLookup);
    sinon.assert.notCalled(networkLookup);
    sinon.assert.notCalled(reveal);
  });

  it('opens a custom-scheme sourceURL script on an allowed target', async () => {
    const url = urlString`webpack://app/script.js`;
    const source = createSourceURLScript(url, FRAME_URL);
    const reveal = sinon.stub(Common.Revealer.RevealerRegistry.instance(), 'reveal').resolves();

    assert.deepEqual(await openResource(url), {code: 'OK', description: 'OK', details: []});
    sinon.assert.calledOnceWithExactly(reveal, source.uiLocation(0, 0), false);
  });

  it('denies an allowed-looking sourceURL script on a blocked target', async () => {
    createSourceURLScript(allowedUrl, blockedUrl);
    const reveal = sinon.stub(Common.Revealer.RevealerRegistry.instance(), 'reveal').resolves();

    assert.deepEqual(await openResource(allowedUrl), permissionDenied);
    sinon.assert.notCalled(reveal);
  });
});

function waitForFunction<T>(fn: () => T): Promise<T> {
  return new Promise<T>(r => {
    const check = () => {
      const result = fn();
      if (result) {
        r(result);
      } else {
        setTimeout(check);
      }
    };
    check();
  });
}

describe('Runtime hosts policy', () => {
  const context = setupDevtoolsExtensionHooks({hostsPolicy});
  expectConsoleLogs({error: ['Extension server error: Operation failed: Permission denied']});

  for (const protocol of ['devtools', 'chrome', 'chrome-untrusted', 'chrome-error', 'chrome-search']) {
    it(`blocks API calls on blocked protocols: ${protocol}`, async () => {
      assert.isUndefined(context.chrome.devtools);
      const target = getBackend(context).createTarget({type: SDK.Target.Type.FRAME});
      const addExtensionStub = sinon.stub(PanelCommon.ExtensionServer.ExtensionServer.instance(), 'addExtension');

      target.setInspectedURL(urlString`${`${protocol}://foo`}`);
      sinon.assert.notCalled(addExtensionStub);
      assert.isUndefined(context.chrome.devtools);
    });
  }

  it('blocks API calls on nested blocked protocols', async () => {
    assert.isUndefined(context.chrome.devtools);
    const addExtensionStub = sinon.stub(PanelCommon.ExtensionServer.ExtensionServer.instance(), 'addExtension');
    for (const protocol of ['devtools', 'chrome', 'chrome-untrusted', 'chrome-error', 'chrome-search']) {
      const target = getBackend(context).createTarget({type: SDK.Target.Type.FRAME});
      target.setInspectedURL(urlString`${`blob:${protocol}://foo/uuid`}`);
      sinon.assert.notCalled(addExtensionStub);
      assert.isUndefined(context.chrome.devtools);
    }
  });

  it('blocks API calls on blocked hosts', async () => {
    assert.isUndefined(context.chrome.devtools);
    const target = getBackend(context).createTarget({type: SDK.Target.Type.FRAME});
    const addExtensionStub = sinon.spy(PanelCommon.ExtensionServer.ExtensionServer.instance(), 'addExtension');

    target.setInspectedURL(blockedUrl);
    assert.isTrue(addExtensionStub.alwaysReturned(undefined));
    assert.isUndefined(context.chrome.devtools);
  });

  it('blocks API calls on nested blocked hosts', async () => {
    assert.isUndefined(context.chrome.devtools);
    const target = getBackend(context).createTarget({type: SDK.Target.Type.FRAME});
    const addExtensionStub = sinon.spy(PanelCommon.ExtensionServer.ExtensionServer.instance(), 'addExtension');

    target.setInspectedURL(urlString`blob:${blockedUrl}/uuid`);
    assert.isTrue(addExtensionStub.alwaysReturned(undefined));
    assert.isUndefined(context.chrome.devtools);
  });

  it('allows API calls on allowlisted hosts', async () => {
    const target = getBackend(context).createTarget({type: SDK.Target.Type.FRAME});
    target.setInspectedURL(allowedUrl);
    {
      const result = await context.chrome.devtools!.network.getHAR();
      assert.hasAnyKeys(result, ['entries']);
    }
    {
      const result = await new Promise<object>(cb => context.chrome.devtools?.network.getHAR(cb));
      assert.hasAnyKeys(result, ['entries']);
    }
  });

  it('allows API calls on non-blocked hosts', async () => {
    const target = getBackend(context).createTarget({type: SDK.Target.Type.FRAME});
    target.setInspectedURL(urlString`http://example.com2`);
    {
      const result = await new Promise<object>(cb => context.chrome.devtools?.network.getHAR(cb));
      assert.hasAnyKeys(result, ['entries']);
    }
  });

  it('defers loading extensions until after navigation from a blocked to an allowed host', async () => {
    const addExtensionSpy = sinon.spy(PanelCommon.ExtensionServer.ExtensionServer.instance(), 'addExtension');
    const target = getBackend(context).createTarget({type: SDK.Target.Type.FRAME});
    target.setInspectedURL(blockedUrl);
    assert.isTrue(addExtensionSpy.calledOnce, 'addExtension called once');
    assert.deepEqual(addExtensionSpy.returnValues, [undefined]);

    target.setInspectedURL(allowedUrl);
    assert.isTrue(addExtensionSpy.calledTwice, 'addExtension called twice');
    assert.deepEqual(addExtensionSpy.returnValues, [undefined, true]);
  });

  it('does not include blocked hosts in the HAR entries', async () => {
    const target = getBackend(context).createTarget({type: SDK.Target.Type.FRAME});
    target.setInspectedURL(urlString`http://example.com2`);
    const networkManager = target.model(SDK.NetworkManager.NetworkManager);
    assert.exists(networkManager);
    const frameId = 'frame-id' as Protocol.Page.FrameId;
    createRequest(networkManager, frameId, 'blocked-url-request-id' as Protocol.Network.RequestId, blockedUrl);
    createRequest(networkManager, frameId, 'allowed-url-request-id' as Protocol.Network.RequestId, allowedUrl);
    {
      const result = await context.chrome.devtools!.network.getHAR() as TestHARLog;
      assert.exists(result.entries.find(e => e.request.url === allowedUrl));
      assert.notExists(result.entries.find(e => e.request.url === blockedUrl));
    }
    {
      const result = await new Promise<object>(cb => context.chrome.devtools?.network.getHAR(cb)) as TestHARLog;
      assert.exists(result.entries.find(e => e.request.url === allowedUrl));
      assert.notExists(result.entries.find(e => e.request.url === blockedUrl));
    }
  });

  it('does not include requests from blocked targets in the HAR entries even if request URL is allowed', async () => {
    const parentFrameUrl = allowedUrl;
    const childFrameUrl = blockedUrl;
    const parentFrame = await setUpFrame('parent', parentFrameUrl);
    const childFrame = await setUpFrame('child', childFrameUrl, parentFrame);

    const childTarget = childFrame.resourceTreeModel()?.target();
    assert.exists(childTarget);
    childTarget.setInspectedURL(blockedUrl);  // Explicitly set to blocked URL

    const networkManager = childTarget.model(SDK.NetworkManager.NetworkManager);
    assert.exists(networkManager);

    const frameId = 'child-frame-id' as Protocol.Page.FrameId;
    const requestUrl = urlString`${allowedUrl}?fromBlockedTarget`;
    createRequest(networkManager, frameId, 'request-from-blocked-target' as Protocol.Network.RequestId, requestUrl);

    const result = await context.chrome.devtools!.network.getHAR() as TestHARLog;
    assert.notExists(result.entries.find(e => e.request.url === requestUrl));
  });

  async function setUpFrame(name: string, url: Platform.DevToolsPath.UrlString,
                            parentFrame?: SDK.ResourceTreeModel.ResourceTreeFrame,
                            executionContextOrigin?: Platform.DevToolsPath.UrlString) {
    const parentTarget = parentFrame?.resourceTreeModel()?.target();
    const target =
        getBackend(context).createTarget({id: `${name}-target-id` as Protocol.Target.TargetID, parentTarget});
    const frame = parentFrame ? await addChildFrame(target, {url}) : getMainFrame(target, {url});

    target.setInspectedURL(url);

    if (executionContextOrigin) {
      executionContextOrigin = urlString`${new URL(executionContextOrigin).origin}`;
      const parentRuntimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(parentRuntimeModel);
      parentRuntimeModel.executionContextCreated({
        id: 0 as Protocol.Runtime.ExecutionContextId,
        origin: executionContextOrigin,
        name: executionContextOrigin,
        uniqueId: executionContextOrigin,
        auxData: {frameId: frame.id, isDefault: true},
      });
    }

    return frame;
  }

  it('blocks evaluation on blocked subframes', async () => {
    assert.isUndefined(context.chrome.devtools);
    const parentFrameUrl = allowedUrl;
    const childFrameUrl = blockedUrl;
    const parentFrame = await setUpFrame('parent', parentFrameUrl);
    await setUpFrame('child', childFrameUrl, parentFrame);

    const result = await new Promise<{result: unknown, error?: {details: unknown[]}}>(
        r => context.chrome.devtools?.inspectedWindow.eval('4', {frameURL: childFrameUrl},
                                                           (result, error) => r({result, error})));

    assert.deepEqual(result.error?.details, ['Permission denied']);
  });

  it('doesn\'t block evaluation on blocked sub-executioncontexts with useContentScriptContext', async () => {
    assert.isUndefined(context.chrome.devtools);

    const parentFrameUrl = allowedUrl;
    const childFrameUrl = urlString`${`${allowedUrl}/2`}`;
    const childExeContextOrigin = blockedUrl;
    const parentFrame = await setUpFrame('parent', parentFrameUrl, undefined, parentFrameUrl);
    const childFrame = await setUpFrame('child', childFrameUrl, parentFrame, childExeContextOrigin);

    // Create a fake content script execution context, i.e., a non-default context with the extension's (== window's)
    // origin.
    const runtimeModel = childFrame.resourceTreeModel()?.target().model(SDK.RuntimeModel.RuntimeModel);
    assert.exists(runtimeModel);
    runtimeModel.executionContextCreated({
      id: 1 as Protocol.Runtime.ExecutionContextId,
      origin: window.location.origin,
      name: window.location.origin,
      uniqueId: window.location.origin,
      auxData: {frameId: childFrame.id, isDefault: false},
    });
    const contentScriptExecutionContext = runtimeModel.executionContext(1);
    assert.exists(contentScriptExecutionContext);
    sinon.stub(contentScriptExecutionContext, 'evaluate').returns(Promise.resolve({
      object: SDK.RemoteObject.RemoteObject.fromLocalObject(4),
    }));

    const result = await new Promise<{result: unknown, error?: {details: unknown[]}}>(
        r => context.chrome.devtools?.inspectedWindow.eval(
            '4', {frameURL: childFrameUrl, useContentScriptContext: true}, (result, error) => r({result, error})));

    assert.deepEqual(result.result, 4);
  });

  it('evaluates expression via Promise return', async () => {
    const parentFrameUrl = allowedUrl;
    const childFrameUrl = urlString`${`${allowedUrl}/2`}`;
    const childExeContextOrigin = blockedUrl;
    const parentFrame = await setUpFrame('parent', parentFrameUrl, undefined, parentFrameUrl);
    const childFrame = await setUpFrame('child', childFrameUrl, parentFrame, childExeContextOrigin);

    const runtimeModel = childFrame.resourceTreeModel()?.target().model(SDK.RuntimeModel.RuntimeModel);
    assert.exists(runtimeModel);
    runtimeModel.executionContextCreated({
      id: 1 as Protocol.Runtime.ExecutionContextId,
      origin: window.location.origin,
      name: window.location.origin,
      uniqueId: window.location.origin,
      auxData: {frameId: childFrame.id, isDefault: false},
    });
    const contentScriptExecutionContext = runtimeModel.executionContext(1);
    assert.exists(contentScriptExecutionContext);
    sinon.stub(contentScriptExecutionContext, 'evaluate').returns(Promise.resolve({
      object: SDK.RemoteObject.RemoteObject.fromLocalObject(4),
    }));

    const result = await context.chrome.devtools!.inspectedWindow.eval(
        '4', {frameURL: childFrameUrl, useContentScriptContext: true});

    assert.strictEqual(result, 4);
  });

  it('blocks evaluation on blocked sub-executioncontexts with explicit scriptExecutionContextOrigin', async () => {
    assert.isUndefined(context.chrome.devtools);

    const parentFrameUrl = allowedUrl;
    const childFrameUrl = urlString`${`${allowedUrl}/2`}`;
    const parentFrame = await setUpFrame('parent', parentFrameUrl, undefined, parentFrameUrl);
    const childFrame = await setUpFrame('child', childFrameUrl, parentFrame, parentFrameUrl);

    // Create a non-default context with a blocked origin.
    const childExeContextOrigin = blockedUrl;
    const runtimeModel = childFrame.resourceTreeModel()?.target().model(SDK.RuntimeModel.RuntimeModel);
    assert.exists(runtimeModel);
    runtimeModel.executionContextCreated({
      id: 1 as Protocol.Runtime.ExecutionContextId,
      origin: childExeContextOrigin,
      name: childExeContextOrigin,
      uniqueId: childExeContextOrigin,
      auxData: {frameId: childFrame.id, isDefault: false},
    });

    const result = await new Promise<{result: unknown, error?: {details: unknown[]}}>(
        r => context.chrome.devtools?.inspectedWindow.eval(
            // The typings don't match the implementation, so we need to cast to any here to make ts happy.
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            '4', {frameURL: childFrameUrl, scriptExecutionContext: childExeContextOrigin} as any,
            (result, error) => r({result, error})));

    assert.deepEqual(result.error?.details, ['Permission denied']);
  });

  it('blocks evaluation on other extension execution contexts', async () => {
    assert.isUndefined(context.chrome.devtools);

    const parentFrameUrl = allowedUrl;
    const parentFrame = await setUpFrame('parent', parentFrameUrl, undefined, parentFrameUrl);

    // Create a non-default context with a different extension origin.
    const otherExtensionOrigin = urlString`chrome-extension://other-extension`;
    const runtimeModel = parentFrame.resourceTreeModel()?.target().model(SDK.RuntimeModel.RuntimeModel);
    assert.exists(runtimeModel);
    runtimeModel.executionContextCreated({
      id: 1 as Protocol.Runtime.ExecutionContextId,
      origin: otherExtensionOrigin,
      name: otherExtensionOrigin,
      uniqueId: otherExtensionOrigin,
      auxData: {frameId: parentFrame.id, isDefault: false},
    });
    const result = await new Promise<{result: unknown, error?: {details: unknown[]}}>(
        r => context.chrome.devtools?.inspectedWindow.eval(
            // The typings don't match the implementation, so we need to cast to any here to make ts happy.
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            '4', {frameURL: parentFrameUrl, scriptExecutionContext: otherExtensionOrigin} as any,
            (result, error) => r({result, error})));

    assert.deepEqual(result.error?.details, ['Permission denied']);
  });

  it('blocks evaluation on blocked sub-executioncontexts', async () => {
    assert.isUndefined(context.chrome.devtools);

    const parentFrameUrl = allowedUrl;
    const childFrameUrl = urlString`${`${allowedUrl}/2`}`;
    const childExeContextOrigin = blockedUrl;
    const parentFrame = await setUpFrame('parent', parentFrameUrl, undefined, parentFrameUrl);
    await setUpFrame('child', childFrameUrl, parentFrame, childExeContextOrigin);

    const result = await new Promise<{result: unknown, error?: {details: unknown[]}}>(
        r => context.chrome.devtools?.inspectedWindow.eval('4', {frameURL: childFrameUrl},
                                                           (result, error) => r({result, error})));

    assert.deepEqual(result.error?.details, ['Permission denied']);
  });

  async function createUISourceCode(project: Bindings.ContentProviderBasedProject.ContentProviderBasedProject,
                                    url: Platform.DevToolsPath.UrlString,
                                    contentType = Common.ResourceType.resourceTypes.Document) {
    const mimeType = 'text/html';
    const dataProvider = () =>
        Promise.resolve(new TextUtils.ContentData.ContentData('content', /* isBase64 */ false, mimeType));
    project.addUISourceCodeWithProvider(
        new Workspace.UISourceCode.UISourceCode(project, url, contentType),
        new TextUtils.StaticContentProvider.StaticContentProvider(url, contentType, dataProvider), null, mimeType);
    await project.uiSourceCodeForURL(url)?.requestContentData();
  }

  it('blocks getting resource contents on blocked urls', async () => {
    const target = getBackend(context).createTarget({id: 'target' as Protocol.Target.TargetID});
    target.setInspectedURL(allowedUrl);

    sinon.stub(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding, 'instance')
        .returns(sinon.createStubInstance(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding,
                                          {scriptsForUISourceCode: [], sourceMapURLsForUISourceCode: []}));
    const project = new Bindings.ContentProviderBasedProject.ContentProviderBasedProject(
        Workspace.Workspace.WorkspaceImpl.instance(), target.id(), Workspace.Workspace.projectTypes.Network, '',
        false /* isServiceProject */);
    await createUISourceCode(project, blockedUrl);
    await createUISourceCode(project, allowedUrl);

    assert.exists(context.chrome.devtools);
    const resources = await context.chrome.devtools!.inspectedWindow.getResources();
    assert.deepEqual(resources.map(r => r.url), [allowedUrl]);

    const resourceContentsWithCallback = await Promise.all(
        resources.map(resource => new Promise<{url: string, content?: string, encoding?: string}>(
                          r => resource.getContent((content, encoding) => r({url: resource.url, content, encoding})))));

    assert.deepEqual(resourceContentsWithCallback, [
      {url: allowedUrl, content: 'content', encoding: ''},
    ]);

    const resourceContentsWithPromise = await Promise.all(resources.map(async resource => {
      const {content, encoding} = await resource.getContent();
      return {url: resource.url, content, encoding};
    }));

    assert.deepEqual(resourceContentsWithPromise, [
      {url: allowedUrl, content: 'content', encoding: ''},
    ]);
  });

  it('blocks getting resource contents on allowed urls if target is blocked', async () => {
    const parentTarget = getBackend(context).createTarget({id: 'parent' as Protocol.Target.TargetID});
    parentTarget.setInspectedURL(allowedUrl);

    const blockedTarget = getBackend(context).createTarget({id: 'blocked-target' as Protocol.Target.TargetID});
    blockedTarget.setInspectedURL(blockedUrl);
    sinon.stub(blockedTarget, 'inspectedURL').returns(blockedUrl);

    sinon.stub(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding, 'instance')
        .returns(sinon.createStubInstance(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding,
                                          {scriptsForUISourceCode: [], sourceMapURLsForUISourceCode: []}));

    const project = new Bindings.ContentProviderBasedProject.ContentProviderBasedProject(
        Workspace.Workspace.WorkspaceImpl.instance(), blockedTarget.id(), Workspace.Workspace.projectTypes.Network, '',
        false /* isServiceProject */);

    Bindings.NetworkProject.NetworkProject.setTargetForProject(project, blockedTarget);

    const uniqueAllowedUrl = urlString`${allowedUrl}?uniqueResourceTest`;

    // Stub targetForUISourceCode to ensure it returns blockedTarget for our unique URL
    const targetForUISourceCodeStub = sinon.stub(Bindings.NetworkProject.NetworkProject, 'targetForUISourceCode');
    targetForUISourceCodeStub.returns(blockedTarget);

    await createUISourceCode(project, uniqueAllowedUrl);

    assert.exists(context.chrome.devtools);
    const resources = await context.chrome.devtools!.inspectedWindow.getResources();
    assert.notExists(resources.find(r => r.url === uniqueAllowedUrl));
  });

  it('allows arbitrary schemes in sourceURL comments, as long as the inspected target is allowed', async () => {
    const target = getBackend(context).createTarget({id: 'target' as Protocol.Target.TargetID});
    target.setInspectedURL(allowedUrl);

    const script = sinon.createStubInstance(SDK.Script.Script, {target, contentURL: blockedUrl});
    script.hasSourceURL = true;
    const workspaceBinding = sinon.createStubInstance(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding);
    workspaceBinding.sourceMapURLsForUISourceCode.returns([]);
    workspaceBinding.scriptsForUISourceCode.callsFake(uiSourceCode => {
      if (uiSourceCode.contentURL() === blockedUrl) {
        return [script];
      }
      return [];
    });
    sinon.stub(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding, 'instance').returns(workspaceBinding);
    const project = new Bindings.ContentProviderBasedProject.ContentProviderBasedProject(
        Workspace.Workspace.WorkspaceImpl.instance(), target.id(), Workspace.Workspace.projectTypes.Network, '',
        false /* isServiceProject */);
    await createUISourceCode(project, blockedUrl, Common.ResourceType.resourceTypes.Script);
    await createUISourceCode(project, allowedUrl, Common.ResourceType.resourceTypes.Script);

    assert.exists(context.chrome.devtools);
    const resources =
        await new Promise<Chrome.DevTools.Resource[]>(r => context.chrome.devtools?.inspectedWindow.getResources(r));
    assert.deepEqual(resources.map(r => r.url), [blockedUrl, allowedUrl]);
  });

  it('blocks scripts with sourceURL comments if the embedderName is a blocked URL', async () => {
    const target = getBackend(context).createTarget({id: 'target' as Protocol.Target.TargetID});
    target.setInspectedURL(allowedUrl);

    const script = sinon.createStubInstance(SDK.Script.Script, {target, contentURL: allowedUrl});
    script.hasSourceURL = true;
    script.embedderName.returns(blockedUrl);
    const workspaceBinding = sinon.createStubInstance(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding);
    workspaceBinding.sourceMapURLsForUISourceCode.returns([]);
    workspaceBinding.scriptsForUISourceCode.callsFake(uiSourceCode => {
      if (uiSourceCode.contentURL() === allowedUrl) {
        return [script];
      }
      return [];
    });
    sinon.stub(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding, 'instance').returns(workspaceBinding);
    const project = new Bindings.ContentProviderBasedProject.ContentProviderBasedProject(
        Workspace.Workspace.WorkspaceImpl.instance(), target.id(), Workspace.Workspace.projectTypes.Network, '',
        false /* isServiceProject */);
    await createUISourceCode(project, allowedUrl, Common.ResourceType.resourceTypes.Script);

    assert.exists(context.chrome.devtools);
    const resources =
        await new Promise<Chrome.DevTools.Resource[]>(r => context.chrome.devtools?.inspectedWindow.getResources(r));
    assert.deepEqual(resources.map(r => r.url), []);
  });

  it('blocks CSS sources originating from a blocked source map URL', async () => {
    const target = getBackend(context).createTarget({id: 'target' as Protocol.Target.TargetID});
    target.setInspectedURL(allowedUrl);

    sinon.stub(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding, 'instance')
        .returns(sinon.createStubInstance(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding,
                                          {scriptsForUISourceCode: [], sourceMapURLsForUISourceCode: []}));
    const cssWorkspaceBinding = Bindings.CSSWorkspaceBinding.CSSWorkspaceBinding.instance();
    (cssWorkspaceBinding.sourceMapURLsForUISourceCode as sinon.SinonStub).returns([blockedUrl]);
    const project = new Bindings.ContentProviderBasedProject.ContentProviderBasedProject(
        Workspace.Workspace.WorkspaceImpl.instance(), target.id(), Workspace.Workspace.projectTypes.Network, '',
        false /* isServiceProject */);
    await createUISourceCode(project, allowedUrl, Common.ResourceType.resourceTypes.SourceMapStyleSheet);

    const resources = await context.chrome.devtools!.inspectedWindow.getResources();
    assert.deepEqual(resources.map(resource => resource.url), []);
  });

  it('blocks JS source map sources originating from a blocked script with an inline data: source map', async () => {
    const backend = getBackend(context);
    mockResourceTree(backend.cdpConnection);
    const target = backend.createTarget({type: SDK.Target.Type.FRAME});
    target.setInspectedURL(allowedUrl);
    sinon.stub(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding, 'instance')
        .returns(backend.universe.debuggerWorkspaceBinding);

    const makeInlineSourceMap = (sources: string[], sourcesContent: string[]): {
      url: string,
      content: SDK.SourceMap.SourceMapV3,
    } => {
      const content: SDK.SourceMap.SourceMapV3 = {
        version: 3,
        sources,
        sourcesContent,
        mappings: 'AAAA',
      };
      return {
        url: `data:application/json;base64,${btoa(JSON.stringify(content))}`,
        content,
      };
    };

    const secretSourceUrl = 'webpack://app/src/secret.ts';
    await backend.addScript(target, {url: `${blockedUrl}/bundle.min.js`, content: 'console.log(42);'},
                            makeInlineSourceMap([secretSourceUrl], ['const SECRET = 42;']));

    const secretWithSourceUrl = 'webpack://app/src/secret-with-sourceurl.ts';
    await backend.addScript(target, {
      url: 'webpack://app/spoofed-bundle.js',
      hasSourceURL: true,
      embedderName: `${blockedUrl}/bundle2.min.js`,
      content: 'console.log(99);',
    },
                            makeInlineSourceMap([secretWithSourceUrl], ['const SECRET2 = 99;']));

    const allowedSourceUrl = 'webpack://app/src/allowed.ts';
    const blockedSourceInAllowedMap = `${blockedUrl}/src/blocked-source.ts`;
    await backend.addScript(
        target, {url: `${allowedUrl}bundle.min.js`, content: 'console.log(1);'},
        makeInlineSourceMap([allowedSourceUrl, blockedSourceInAllowedMap], ['const ALLOWED = 1;', 'blocked']));

    const resources = await context.chrome.devtools!.inspectedWindow.getResources();
    assert.sameMembers(resources.map(r => r.url), [allowedUrl, `${allowedUrl}bundle.min.js`, allowedSourceUrl]);
  });

  it('blocks CSS source map sources originating from a blocked stylesheet with an inline data: source map',
     async () => {
       const backend = getBackend(context);
       mockResourceTree(backend.cdpConnection);
       const target = backend.createTarget({type: SDK.Target.Type.FRAME});
       target.setInspectedURL(allowedUrl);
       sinon.stub(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding, 'instance')
           .returns(backend.universe.debuggerWorkspaceBinding);
       // Ensure CSSWorkspaceBinding (and SASSSourceMapping) is initialized in the test universe.
       void backend.universe.cssWorkspaceBinding;

       const cssModel = target.model(SDK.CSSModel.CSSModel);
       assert.exists(cssModel);

       const makeInlineSourceMap = (sourceUrl: string): {url: string, content: string} => {
         const payload: SDK.SourceMap.SourceMapV3 = {
           version: 3,
           sources: [sourceUrl],
           sourcesContent: ['.rule { color: red; }'],
           mappings: 'AAAA',
         };
         const content = JSON.stringify(payload);
         return {
           url: `data:application/json;base64,${btoa(content)}`,
           content,
         };
       };

       const secretScssUrl = 'webpack://app/src/secret.scss';
       const secretMap = makeInlineSourceMap(secretScssUrl);
       const allowedScssUrl = 'webpack://app/src/allowed.scss';
       const allowedMap = makeInlineSourceMap(allowedScssUrl);

       sinon.stub(backend.universe.pageResourceLoader, 'loadResource').callsFake(async url => {
         const content = url === secretMap.url ? secretMap.content : allowedMap.content;
         return {content};
       });

       const addStyleSheet = async (id: string, sourceURL: string, sourceMapURL: string) => {
         const styleSheetId = id as Protocol.DOM.StyleSheetId;
         cssModel.styleSheetAdded({
           styleSheetId,
           frameId: 'main' as Protocol.Page.FrameId,
           sourceURL,
           sourceMapURL,
           origin: Protocol.CSS.StyleSheetOrigin.Regular,
           title: '',
           disabled: false,
           isInline: false,
           isMutable: false,
           isConstructed: false,
           startLine: 0,
           startColumn: 0,
           length: 20,
           endLine: 0,
           endColumn: 20,
         });
         const header = cssModel.styleSheetHeaderForId(styleSheetId);
         assert.exists(header);
         const loadedMap = await cssModel.sourceMapManager().sourceMapForClientPromise(header);
         assert.exists(loadedMap);
       };

       await addStyleSheet('stylesheet-blocked', `${blockedUrl}/styles.css`, secretMap.url);
       await addStyleSheet('stylesheet-allowed', `${allowedUrl}/styles.css`, allowedMap.url);

       const resources = await context.chrome.devtools!.inspectedWindow.getResources();
       assert.include(resources.map(r => r.url), allowedScssUrl);
       assert.notInclude(resources.map(r => r.url), secretScssUrl);
     });

  it('does not notify onResourceAdded or onResourceContentCommitted for blocked source map resources', async () => {
    const backend = getBackend(context);
    mockResourceTree(backend.cdpConnection);
    const target = backend.createTarget({type: SDK.Target.Type.FRAME});
    target.setInspectedURL(allowedUrl);
    sinon.stub(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding, 'instance')
        .returns(backend.universe.debuggerWorkspaceBinding);

    const addedUrls: string[] = [];
    const committedUrls: string[] = [];
    context.chrome.devtools?.inspectedWindow.onResourceAdded.addListener(r => addedUrls.push(r.url));
    context.chrome.devtools?.inspectedWindow.onResourceContentCommitted.addListener(r => committedUrls.push(r.url));
    await waitForFunction(() => PanelCommon.ExtensionServer.ExtensionServer.instance().hasSubscribers(
                                    Extensions.ExtensionAPI.PrivateAPI.Events.ResourceAdded) &&
                              PanelCommon.ExtensionServer.ExtensionServer.instance().hasSubscribers(
                                  Extensions.ExtensionAPI.PrivateAPI.Events.ResourceContentCommitted));

    const makeInlineSourceMap = (source: string): {url: string, content: SDK.SourceMap.SourceMapV3} => {
      const content: SDK.SourceMap.SourceMapV3 = {
        version: 3,
        sources: [source],
        sourcesContent: ['content'],
        mappings: 'AAAA',
      };
      return {
        url: `data:application/json;base64,${btoa(JSON.stringify(content))}`,
        content,
      };
    };

    const secretSourceUrl = urlString`webpack://app/src/secret-added.ts`;
    await backend.addScript(target, {url: `${blockedUrl}/bundle.min.js`, content: 'console.log(1);'},
                            makeInlineSourceMap(secretSourceUrl));

    const allowedSourceUrl = urlString`webpack://app/src/allowed-added.ts`;
    await backend.addScript(target, {url: `${allowedUrl}/bundle.min.js`, content: 'console.log(2);'},
                            makeInlineSourceMap(allowedSourceUrl));

    const workspace = Workspace.Workspace.WorkspaceImpl.instance();
    const secretUISourceCode = workspace.uiSourceCodeForURL(secretSourceUrl);
    const allowedUISourceCode = workspace.uiSourceCodeForURL(allowedSourceUrl);
    assert.exists(secretUISourceCode);
    assert.exists(allowedUISourceCode);

    secretUISourceCode.setWorkingCopy('modified secret');
    secretUISourceCode.commitWorkingCopy();
    allowedUISourceCode.setWorkingCopy('modified allowed');
    allowedUISourceCode.commitWorkingCopy();

    await waitForFunction(() => committedUrls.includes(allowedSourceUrl));

    assert.include(addedUrls, allowedSourceUrl);
    assert.notInclude(addedUrls, secretSourceUrl);
    assert.notInclude(addedUrls, `${blockedUrl}/bundle.min.js`);
    assert.deepEqual(committedUrls, [allowedSourceUrl]);
  });

  it('does not notify onResourceAdded or onResourceContentCommitted for DefaultScriptMapping debugger:// resources of blocked scripts',
     async () => {
       const backend = getBackend(context);
       mockResourceTree(backend.cdpConnection);
       const target = backend.createTarget({type: SDK.Target.Type.FRAME});
       target.setInspectedURL(allowedUrl);
       sinon.stub(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding, 'instance')
           .returns(backend.universe.debuggerWorkspaceBinding);

       const addedUrls: string[] = [];
       const committedUrls: string[] = [];
       context.chrome.devtools?.inspectedWindow.onResourceAdded.addListener(r => addedUrls.push(r.url));
       context.chrome.devtools?.inspectedWindow.onResourceContentCommitted.addListener(r => committedUrls.push(r.url));
       await waitForFunction(() => PanelCommon.ExtensionServer.ExtensionServer.instance().hasSubscribers(
                                       Extensions.ExtensionAPI.PrivateAPI.Events.ResourceAdded) &&
                                 PanelCommon.ExtensionServer.ExtensionServer.instance().hasSubscribers(
                                     Extensions.ExtensionAPI.PrivateAPI.Events.ResourceContentCommitted));

       const blockedScript =
           await backend.addScript(target, {url: `${blockedUrl}/secret.js`, content: 'const SECRET = 1;'}, null);
       const blockedScriptWithSourceURL = await backend.addScript(target, {
         url: 'webpack://app/spoofed.js',
         hasSourceURL: true,
         embedderName: `${blockedUrl}/secret-embedder.js`,
         content: 'const SECRET = 2;',
       },
                                                                  null);
       const allowedScript =
           await backend.addScript(target, {url: `${allowedUrl}allowed.js`, content: 'const ALLOWED = 1;'}, null);

       const blockedVmUrl = Bindings.DefaultScriptMapping.DefaultScriptMapping.createV8ScriptURL(blockedScript);
       const blockedSourceUrlVmUrl =
           Bindings.DefaultScriptMapping.DefaultScriptMapping.createV8ScriptURL(blockedScriptWithSourceURL);
       const allowedVmUrl = Bindings.DefaultScriptMapping.DefaultScriptMapping.createV8ScriptURL(allowedScript);

       const workspace = Workspace.Workspace.WorkspaceImpl.instance();
       const blockedVmUISourceCode = workspace.uiSourceCodeForURL(blockedVmUrl);
       const allowedVmUISourceCode = workspace.uiSourceCodeForURL(allowedVmUrl);
       assert.exists(blockedVmUISourceCode);
       assert.exists(allowedVmUISourceCode);

       blockedVmUISourceCode.setWorkingCopy('modified secret');
       blockedVmUISourceCode.commitWorkingCopy();
       allowedVmUISourceCode.setWorkingCopy('modified allowed');
       allowedVmUISourceCode.commitWorkingCopy();

       await waitForFunction(() => committedUrls.includes(allowedVmUrl));

       assert.include(addedUrls, allowedVmUrl);
       assert.notInclude(addedUrls, blockedVmUrl);
       assert.notInclude(addedUrls, blockedSourceUrlVmUrl);
       assert.deepEqual(committedUrls, [allowedVmUrl]);
     });

  interface SourceSelectionInfo {
    startLine: number;
    startColumn: number;
    endLine: number;
    endColumn: number;
    url: Platform.DevToolsPath.UrlString;
  }

  it('does not notify resource or selection listeners for scripts with sourceURL from blocked origins', async () => {
    const backend = getBackend(context);
    mockResourceTree(backend.cdpConnection);
    const target = backend.createTarget({type: SDK.Target.Type.FRAME});
    target.setInspectedURL(allowedUrl);
    sinon.stub(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding, 'instance')
        .returns(backend.universe.debuggerWorkspaceBinding);

    const addedUrls: string[] = [];
    const committedUrls: string[] = [];
    const selections: SourceSelectionInfo[] = [];
    context.chrome.devtools?.inspectedWindow.onResourceAdded.addListener(r => addedUrls.push(r.url));
    context.chrome.devtools?.inspectedWindow.onResourceContentCommitted.addListener(r => committedUrls.push(r.url));
    context.chrome.devtools?.panels.sources.onSelectionChanged.addListener((selection?: SourceSelectionInfo) => {
      if (selection) {
        selections.push(selection);
      }
    });
    const extensionServer = PanelCommon.ExtensionServer.ExtensionServer.instance();
    await waitForFunction(
        () => extensionServer.hasSubscribers(Extensions.ExtensionAPI.PrivateAPI.Events.ResourceAdded) &&
            extensionServer.hasSubscribers(Extensions.ExtensionAPI.PrivateAPI.Events.ResourceContentCommitted) &&
            extensionServer.hasSubscribers(Extensions.ExtensionAPI.PrivateAPI.Events.PanelObjectSelected + 'sources'));

    const sameOriginClaimedUrl = urlString`${allowedUrl}from-blocked-origin.js`;
    await backend.addScript(target, {
      url: sameOriginClaimedUrl,
      hasSourceURL: true,
      embedderName: `${blockedUrl}/bundle.min.js`,
      content: 'console.log(1);',
    },
                            null);

    const customSchemeClaimedUrl = urlString`webpack://app/from-blocked-origin.js`;
    await backend.addScript(target, {
      url: customSchemeClaimedUrl,
      hasSourceURL: true,
      embedderName: `${blockedUrl}/custom-bundle.min.js`,
      content: 'console.log(2);',
    },
                            null);

    const customAllowedUrl = urlString`webpack://app/from-allowed-origin.js`;
    await backend.addScript(target, {
      url: customAllowedUrl,
      hasSourceURL: true,
      embedderName: `${allowedUrl}allowed-custom-bundle.min.js`,
      content: 'console.log(3);',
    },
                            null);

    const allowedClaimedUrl = urlString`${allowedUrl}from-allowed-origin.js`;
    await backend.addScript(target, {
      url: allowedClaimedUrl,
      hasSourceURL: true,
      embedderName: `${allowedUrl}bundle.min.js`,
      content: 'console.log(4);',
    },
                            null);

    void backend.universe.cssWorkspaceBinding;
    const cssModel = target.model(SDK.CSSModel.CSSModel);
    assert.exists(cssModel);
    const allowedStyleSourceUrl = urlString`${allowedUrl}inline-style.css`;
    cssModel.styleSheetAdded({
      styleSheetId: 'inline-style-id' as Protocol.DOM.StyleSheetId,
      frameId: 'main' as Protocol.Page.FrameId,
      sourceURL: allowedStyleSourceUrl,
      hasSourceURL: true,
      origin: Protocol.CSS.StyleSheetOrigin.Regular,
      title: '',
      disabled: false,
      isInline: true,
      isMutable: false,
      isConstructed: false,
      startLine: 0,
      startColumn: 0,
      length: 16,
      endLine: 0,
      endColumn: 16,
    });

    const workspace = Workspace.Workspace.WorkspaceImpl.instance();
    const sameOriginBlockedUISourceCode = workspace.uiSourceCodeForURL(sameOriginClaimedUrl);
    const customSchemeBlockedUISourceCode = workspace.uiSourceCodeForURL(customSchemeClaimedUrl);
    const customAllowedUISourceCode = workspace.uiSourceCodeForURL(customAllowedUrl);
    const allowedUISourceCode = workspace.uiSourceCodeForURL(allowedClaimedUrl);
    const allowedStyleUISourceCode = workspace.uiSourceCodeForURL(allowedStyleSourceUrl);
    assert.exists(sameOriginBlockedUISourceCode);
    assert.exists(customSchemeBlockedUISourceCode);
    assert.exists(customAllowedUISourceCode);
    assert.exists(allowedUISourceCode);
    assert.exists(allowedStyleUISourceCode);
    assert.isTrue(Bindings.NetworkProject.NetworkProject.isSourceURLSynthesized(allowedStyleUISourceCode));

    const range = new TextUtils.TextRange.TextRange(1, 2, 1, 5);
    extensionServer.sourceSelectionChanged(sameOriginBlockedUISourceCode, range);
    extensionServer.sourceSelectionChanged(customSchemeBlockedUISourceCode, range);
    extensionServer.sourceSelectionChanged(customAllowedUISourceCode, range);
    extensionServer.sourceSelectionChanged(allowedUISourceCode, range);
    extensionServer.sourceSelectionChanged(allowedStyleUISourceCode, range);

    sameOriginBlockedUISourceCode.setWorkingCopy('updated blocked 1');
    sameOriginBlockedUISourceCode.commitWorkingCopy();
    customSchemeBlockedUISourceCode.setWorkingCopy('updated blocked 2');
    customSchemeBlockedUISourceCode.commitWorkingCopy();
    customAllowedUISourceCode.setWorkingCopy('updated custom allowed');
    customAllowedUISourceCode.commitWorkingCopy();
    allowedUISourceCode.setWorkingCopy('updated allowed');
    allowedUISourceCode.commitWorkingCopy();

    await waitForFunction(() => committedUrls.includes(allowedClaimedUrl) && selections.length >= 3);
    const resources = await context.chrome.devtools!.inspectedWindow.getResources();

    assert.include(resources.map(r => r.url), allowedStyleSourceUrl);
    assert.include(addedUrls, customAllowedUrl);
    assert.include(addedUrls, allowedClaimedUrl);
    assert.include(addedUrls, allowedStyleSourceUrl);
    assert.notInclude(addedUrls, sameOriginClaimedUrl);
    assert.notInclude(addedUrls, customSchemeClaimedUrl);
    assert.deepEqual(committedUrls, [customAllowedUrl, allowedClaimedUrl]);
    assert.deepEqual(selections, [
      {startLine: 1, startColumn: 2, endLine: 1, endColumn: 5, url: customAllowedUrl},
      {startLine: 1, startColumn: 2, endLine: 1, endColumn: 5, url: allowedClaimedUrl},
      {startLine: 1, startColumn: 2, endLine: 1, endColumn: 5, url: allowedStyleSourceUrl},
    ]);
  });

  it('does not notify onSelectionChanged for blocked source maps, debugger:// scripts, service projects, blocked targets, URL collisions, or detached UISourceCodes',
     async () => {
       const backend = getBackend(context);
       mockResourceTree(backend.cdpConnection);
       const target = backend.createTarget({type: SDK.Target.Type.FRAME});
       target.setInspectedURL(allowedUrl);
       sinon.stub(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding, 'instance')
           .returns(backend.universe.debuggerWorkspaceBinding);

       const blockedTarget =
           backend.createTarget({id: 'blocked-subframe' as Protocol.Target.TargetID, parentTarget: target});
       sinon.stub(blockedTarget, 'inspectedURL').returns(blockedUrl);

       const selections: SourceSelectionInfo[] = [];
       context.chrome.devtools?.panels.sources.onSelectionChanged.addListener((selection?: SourceSelectionInfo) => {
         if (selection) {
           selections.push(selection);
         }
       });
       const extensionServer = PanelCommon.ExtensionServer.ExtensionServer.instance();
       await waitForFunction(() => extensionServer.hasSubscribers(
                                 Extensions.ExtensionAPI.PrivateAPI.Events.PanelObjectSelected + 'sources'));

       // 1. Source-mapped UISourceCode originating from a blocked script.
       const blockedMappedUrl = urlString`webpack://app/src/blocked-mapped.ts`;
       const inlineSourceMapContent: SDK.SourceMap.SourceMapV3 = {
         version: 3,
         sources: [blockedMappedUrl],
         sourcesContent: ['const x = 1;'],
         mappings: 'AAAA',
       };
       const mappedScript =
           await backend.addScript(target, {url: `${blockedUrl}/mapped.min.js`, content: 'console.log(1);'}, {
             url: `data:application/json;base64,${btoa(JSON.stringify(inlineSourceMapContent))}`,
             content: inlineSourceMapContent,
           });

       // 2. DefaultScriptMapping debugger:// UISourceCode of a blocked script.
       const blockedScript =
           await backend.addScript(target, {url: `${blockedUrl}/vm-script.js`, content: 'console.log(2);'}, null);
       const blockedVmUrl = Bindings.DefaultScriptMapping.DefaultScriptMapping.createV8ScriptURL(blockedScript);

       // 3. Allowed-URL script running inside a blocked subframe target.
       const blockedTargetScriptUrl = urlString`${allowedUrl}subframe-script.js`;
       await backend.addScript(blockedTarget, {url: blockedTargetScriptUrl, content: 'console.log(3);'}, null);

       // 4. Unbacked service-project UISourceCode.
       const workspace = Workspace.Workspace.WorkspaceImpl.instance();
       const unbackedServiceProject = new Bindings.ContentProviderBasedProject.ContentProviderBasedProject(
           workspace, `service:${target.id()}`, Workspace.Workspace.projectTypes.Service, '',
           true /* isServiceProject */);
       Bindings.NetworkProject.NetworkProject.setTargetForProject(unbackedServiceProject, target);
       const unbackedServiceUrl = urlString`${allowedUrl}service-stub.js`;
       await createUISourceCode(unbackedServiceProject, unbackedServiceUrl, Common.ResourceType.resourceTypes.Script);
       const unbackedServiceUISourceCode = unbackedServiceProject.uiSourceCodeForURL(unbackedServiceUrl);
       assert.exists(unbackedServiceUISourceCode);

       // 5. Multi-project URL collision: an allowed Document UISourceCode and a blocked sourceURL Script UISourceCode
       // sharing the exact same URL across projects.
       const sharedUrl = urlString`${allowedUrl}shared.html`;
       const docProject = new Bindings.ContentProviderBasedProject.ContentProviderBasedProject(
           workspace, `resources:${target.id()}`, Workspace.Workspace.projectTypes.Network, '',
           false /* isServiceProject */);
       Bindings.NetworkProject.NetworkProject.setTargetForProject(docProject, target);
       await createUISourceCode(docProject, sharedUrl, Common.ResourceType.resourceTypes.Document);
       const allowedDocumentUISourceCode = docProject.uiSourceCodeForURL(sharedUrl);
       assert.exists(allowedDocumentUISourceCode);

       const unbackedSourceUrl = urlString`${allowedUrl}unbacked-source-url.js`;
       await createUISourceCode(docProject, unbackedSourceUrl, Common.ResourceType.resourceTypes.Script);
       const unbackedSourceUrlUISourceCode = docProject.uiSourceCodeForURL(unbackedSourceUrl);
       assert.exists(unbackedSourceUrlUISourceCode);
       Bindings.NetworkProject.NetworkProject.setSourceURLSynthesized(unbackedSourceUrlUISourceCode);

       await backend.addScript(target, {
         url: sharedUrl,
         hasSourceURL: true,
         embedderName: `${blockedUrl}/inline-loader.js`,
         content: 'console.log(4);',
       },
                               null);

       const blockedMappedUISourceCode = workspace.uiSourceCodeForURL(blockedMappedUrl);
       const blockedVmUISourceCode = workspace.uiSourceCodeForURL(blockedVmUrl);
       const blockedTargetUISourceCode = workspace.uiSourceCodeForURL(blockedTargetScriptUrl);
       const collidingUISourceCodes = workspace.projects().map(p => p.uiSourceCodeForURL(sharedUrl)).filter(Boolean) as
           Workspace.UISourceCode.UISourceCode[];
       const blockedCollisionUISourceCode = collidingUISourceCodes.find(u => u !== allowedDocumentUISourceCode);

       assert.exists(blockedMappedUISourceCode);
       assert.exists(blockedVmUISourceCode);
       assert.exists(blockedTargetUISourceCode);
       assert.exists(blockedCollisionUISourceCode);
       // Verify uiSourceCodeForURL(sharedUrl) returns the allowed Document first, proving URL-only lookup collides.
       assert.strictEqual(workspace.uiSourceCodeForURL(sharedUrl), allowedDocumentUISourceCode);

       const getResourceContent = registerExtensionForResourceContent();
       assertPermissionDenied(await getResourceContent(unbackedSourceUrl), unbackedSourceUrl);

       const blockedRange = new TextUtils.TextRange.TextRange(0, 0, 0, 4);
       const allowedRange = new TextUtils.TextRange.TextRange(2, 1, 2, 6);
       extensionServer.sourceSelectionChanged(blockedMappedUISourceCode, blockedRange);
       extensionServer.sourceSelectionChanged(blockedVmUISourceCode, blockedRange);
       extensionServer.sourceSelectionChanged(blockedTargetUISourceCode, blockedRange);
       extensionServer.sourceSelectionChanged(unbackedServiceUISourceCode, blockedRange);
       extensionServer.sourceSelectionChanged(unbackedSourceUrlUISourceCode, blockedRange);
       extensionServer.sourceSelectionChanged(blockedCollisionUISourceCode, blockedRange);
       extensionServer.sourceSelectionChanged(allowedDocumentUISourceCode, blockedRange, blockedCollisionUISourceCode);

       // 6. Detached UISourceCodes (after source map detach or script mapping reset) must also fail closed.
       mappedScript.debuggerModel.sourceMapManager().detachSourceMap(mappedScript);
       Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance().resetForTest(target);
       extensionServer.sourceSelectionChanged(blockedMappedUISourceCode, blockedRange);
       extensionServer.sourceSelectionChanged(blockedCollisionUISourceCode, blockedRange);
       extensionServer.sourceSelectionChanged(allowedDocumentUISourceCode, blockedRange, blockedMappedUISourceCode);
       extensionServer.sourceSelectionChanged(allowedDocumentUISourceCode, allowedRange);

       await waitForFunction(() => selections.length >= 1);

       assert.deepEqual(selections, [{
                          startLine: 2,
                          startColumn: 1,
                          endLine: 2,
                          endColumn: 6,
                          url: sharedUrl,
                        }]);
     });

  type ResourceContentResult = PanelCommon.ExtensionServer.Record|{content: string, encoding: string};

  /**
   * Registers the test extension on a fresh MessageChannel and returns a function that sends
   * GetResourceContent requests through it.
   */
  function registerExtensionForResourceContent(): (url: string) => Promise<ResourceContentResult> {
    const channel = new MessageChannel();
    window.dispatchEvent(new MessageEvent(
        'message', {data: 'registerExtension', origin: urlString`${getExtensionOrigin()}`, ports: [channel.port1]}));

    let nextRequestId = 1;
    return (url: string): Promise<ResourceContentResult> => {
      const requestId = nextRequestId++;
      return new Promise(resolve => {
        const listener = (event: MessageEvent<{
          command: string,
          requestId: number,
          result: ResourceContentResult,
        }>) => {
          if (event.data.command === 'callback' && event.data.requestId === requestId) {
            channel.port2.removeEventListener('message', listener);
            resolve(event.data.result);
          }
        };
        channel.port2.addEventListener('message', listener);
        channel.port2.start();
        channel.port2.postMessage({
          command: Extensions.ExtensionAPI.PrivateAPI.Commands.GetResourceContent,
          url,
          requestId,
        });
      });
    };
  }

  function assertPermissionDenied(response: ResourceContentResult, url: string): void {
    const record = response as PanelCommon.ExtensionServer.Record;
    assert.isTrue(record.isError, `expected error for ${url}`);
    assert.strictEqual(record.code, 'E_FAILED');
    assert.deepEqual(record.details, ['Permission denied']);
  }

  it('blocks getResourceContent on DefaultScriptMapping debugger:// resources of blocked scripts or blocked targets',
     async () => {
       const backend = getBackend(context);
       mockResourceTree(backend.cdpConnection);
       const target = backend.createTarget({type: SDK.Target.Type.FRAME});
       target.setInspectedURL(allowedUrl);
       sinon.stub(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding, 'instance')
           .returns(backend.universe.debuggerWorkspaceBinding);

       const blockedTarget =
           backend.createTarget({id: 'blocked-subframe' as Protocol.Target.TargetID, parentTarget: target});
       // ResourceTreeModel resets inspectedURL to MAIN_FRAME's URL once the frame tree loads.
       sinon.stub(blockedTarget, 'inspectedURL').returns(blockedUrl);

       const blockedScript =
           await backend.addScript(target, {url: `${blockedUrl}/secret.js`, content: 'const SECRET = 1;'}, null);
       const blockedScriptWithSourceURL = await backend.addScript(target, {
         url: 'webpack://app/spoofed.js',
         hasSourceURL: true,
         embedderName: `${blockedUrl}/secret-embedder.js`,
         content: 'const SECRET = 2;',
       },
                                                                  null);
       const blockedTargetScript = await backend.addScript(
           blockedTarget, {url: `${allowedUrl}in-blocked-target.js`, content: 'const SECRET = 3;'}, null);
       const allowedScript =
           await backend.addScript(target, {url: `${allowedUrl}allowed.js`, content: 'const ALLOWED = 1;'}, null);

       const blockedVmUrl = Bindings.DefaultScriptMapping.DefaultScriptMapping.createV8ScriptURL(blockedScript);
       const blockedSourceUrlVmUrl =
           Bindings.DefaultScriptMapping.DefaultScriptMapping.createV8ScriptURL(blockedScriptWithSourceURL);
       const blockedTargetVmUrl =
           Bindings.DefaultScriptMapping.DefaultScriptMapping.createV8ScriptURL(blockedTargetScript);
       const allowedVmUrl = Bindings.DefaultScriptMapping.DefaultScriptMapping.createV8ScriptURL(allowedScript);

       const getResourceContent = registerExtensionForResourceContent();

       assert.deepEqual(await getResourceContent(allowedVmUrl), {content: 'const ALLOWED = 1;', encoding: ''});

       for (const url of [blockedVmUrl, blockedSourceUrlVmUrl, blockedTargetVmUrl]) {
         assertPermissionDenied(await getResourceContent(url), url);
       }
     });

  it('checks anonymous scripts against their target and non-sourceURL scripts against their embedderName', async () => {
    const backend = getBackend(context);
    mockResourceTree(backend.cdpConnection);
    const target = backend.createTarget({type: SDK.Target.Type.FRAME});
    target.setInspectedURL(allowedUrl);
    sinon.stub(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding, 'instance')
        .returns(backend.universe.debuggerWorkspaceBinding);

    const blockedTarget =
        backend.createTarget({id: 'blocked-subframe' as Protocol.Target.TargetID, parentTarget: target});
    // ResourceTreeModel resets inspectedURL to MAIN_FRAME's URL once the frame tree loads.
    sinon.stub(blockedTarget, 'inspectedURL').returns(blockedUrl);

    // Anonymous scripts (e.g. eval without sourceURL) have neither a URL nor an embedderName.
    const anonymousScript = await backend.addScript(target, {url: '', content: 'const ANONYMOUS = 1;'}, null);
    const anonymousBlockedTargetScript =
        await backend.addScript(blockedTarget, {url: '', content: 'const SECRET = 1;'}, null);
    // A regular script on an allowed URL whose embedderName points to a blocked URL.
    const blockedEmbedderScript = await backend.addScript(target, {
      url: `${allowedUrl}allowed-url.js`,
      embedderName: `${blockedUrl}/secret-embedder.js`,
      content: 'const SECRET = 2;',
    },
                                                          null);

    const anonymousVmUrl = Bindings.DefaultScriptMapping.DefaultScriptMapping.createV8ScriptURL(anonymousScript);
    const anonymousBlockedTargetVmUrl =
        Bindings.DefaultScriptMapping.DefaultScriptMapping.createV8ScriptURL(anonymousBlockedTargetScript);
    const blockedEmbedderVmUrl =
        Bindings.DefaultScriptMapping.DefaultScriptMapping.createV8ScriptURL(blockedEmbedderScript);

    const getResourceContent = registerExtensionForResourceContent();

    assert.deepEqual(await getResourceContent(anonymousVmUrl), {content: 'const ANONYMOUS = 1;', encoding: ''});

    for (const url of [anonymousBlockedTargetVmUrl, blockedEmbedderVmUrl]) {
      assertPermissionDenied(await getResourceContent(url), url);
    }
  });

  it('blocks getResourceContent on UISourceCodes of service projects without a backing script', async () => {
    const target = getBackend(context).createTarget({id: 'target' as Protocol.Target.TargetID});
    target.setInspectedURL(allowedUrl);

    sinon.stub(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding, 'instance')
        .returns(sinon.createStubInstance(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding,
                                          {scriptsForUISourceCode: [], sourceMapURLsForUISourceCode: []}));
    const addProjectWithUISourceCode = async(projectType: Workspace.Workspace.projectTypes, isServiceProject: boolean,
                                             url: Platform.DevToolsPath.UrlString): Promise<void> => {
      const project = new Bindings.ContentProviderBasedProject.ContentProviderBasedProject(
          Workspace.Workspace.WorkspaceImpl.instance(), `${projectType}:${target.id()}`, projectType, '',
          isServiceProject);
      Bindings.NetworkProject.NetworkProject.setTargetForProject(project, target);
      await createUISourceCode(project, url, Common.ResourceType.resourceTypes.Script);
    };
    const networkUrl = urlString`${allowedUrl}network.js`;
    const debuggerUrl = urlString`${allowedUrl}debugger.js`;
    const serviceUrl = urlString`${allowedUrl}service.js`;
    await addProjectWithUISourceCode(Workspace.Workspace.projectTypes.Network, false, networkUrl);
    await addProjectWithUISourceCode(Workspace.Workspace.projectTypes.Debugger, true, debuggerUrl);
    await addProjectWithUISourceCode(Workspace.Workspace.projectTypes.Service, true, serviceUrl);

    const getResourceContent = registerExtensionForResourceContent();

    assert.deepEqual(await getResourceContent(networkUrl), {content: 'content', encoding: ''});
    for (const url of [debuggerUrl, serviceUrl]) {
      assertPermissionDenied(await getResourceContent(url), url);
    }
  });

  it('allows scripts with sourceURL comments if the embedderName is not a URL', async () => {
    const target = getBackend(context).createTarget({id: 'target' as Protocol.Target.TargetID});
    target.setInspectedURL(allowedUrl);

    const script = sinon.createStubInstance(SDK.Script.Script, {target, contentURL: allowedUrl});
    script.hasSourceURL = true;
    script.embedderName.returns(urlString`eval`);
    const workspaceBinding = sinon.createStubInstance(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding);
    workspaceBinding.sourceMapURLsForUISourceCode.returns([]);
    workspaceBinding.scriptsForUISourceCode.callsFake(uiSourceCode => {
      if (uiSourceCode.contentURL() === allowedUrl) {
        return [script];
      }
      return [];
    });
    sinon.stub(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding, 'instance').returns(workspaceBinding);
    const project = new Bindings.ContentProviderBasedProject.ContentProviderBasedProject(
        Workspace.Workspace.WorkspaceImpl.instance(), target.id(), Workspace.Workspace.projectTypes.Network, '',
        false /* isServiceProject */);
    await createUISourceCode(project, allowedUrl, Common.ResourceType.resourceTypes.Script);

    assert.exists(context.chrome.devtools);
    const resources =
        await new Promise<Chrome.DevTools.Resource[]>(r => context.chrome.devtools?.inspectedWindow.getResources(r));
    assert.deepEqual(resources.map(r => r.url), [allowedUrl]);
  });

  const requestToManager = new Map<SDK.NetworkRequest.NetworkRequest, SDK.NetworkManager.NetworkManager>();

  function createRequest(
      networkManager: SDK.NetworkManager.NetworkManager,
      frameId: Protocol.Page.FrameId,
      requestId: Protocol.Network.RequestId,
      url: Platform.DevToolsPath.UrlString,
      responseHeaders: SDK.NetworkRequest.NameValue[] = [],
      initiator: Protocol.Network.Initiator|null = null,
      ): void {
    if (!(SDK.NetworkManager.NetworkManager.forRequest as unknown as {isSinonProxy?: boolean}).isSinonProxy) {
      requestToManager.clear();
      sinon.stub(SDK.NetworkManager.NetworkManager, 'forRequest')
          .callsFake(request => requestToManager.get(request) || null);
    }
    const request = createNetworkRequest({
      requestId,
      url,
      documentURL: url,
      frameId,
      initiator,
      responseHeaders,
      finished: true,
      contentData: () => Promise.resolve(new TextUtils.ContentData.ContentData('content', false, request.mimeType)),
    });
    requestToManager.set(request, networkManager);
    networkManager.dispatchEventToListeners(SDK.NetworkManager.Events.RequestStarted, {request, originalRequest: null});
    networkManager.dispatchEventToListeners(SDK.NetworkManager.Events.RequestFinished, request);
  }

  it('can get request content', async () => {
    const frameId = 'frame-id' as Protocol.Page.FrameId;
    const target = getBackend(context).createTarget({id: 'target' as Protocol.Target.TargetID});
    target.setInspectedURL(allowedUrl);

    const networkManager = target.model(SDK.NetworkManager.NetworkManager);
    assert.exists(networkManager);
    createRequest(networkManager, frameId, 'request-id' as Protocol.Network.RequestId, allowedUrl);

    const harLog = await context.chrome.devtools!.network.getHAR() as TestHARLog;
    assert.lengthOf(harLog.entries, 1);
    const request = harLog.entries[0] as Chrome.DevTools.Request;

    const promise = request.getContent();
    assert.exists(promise);
    const contentData = await promise;
    assert.deepEqual(contentData, {content: 'content', encoding: ''});

    const callbackData = await new Promise<{content: string, encoding: string}>(resolve => {
      request.getContent((content, encoding) => resolve({content, encoding}));
    });
    assert.deepEqual(callbackData, {content: 'content', encoding: ''});
  });

  it('does not include blocked hosts in onRequestFinished event listener', async () => {
    const frameId = 'frame-id' as Protocol.Page.FrameId;
    const target = getBackend(context).createTarget({id: 'target' as Protocol.Target.TargetID});
    target.setInspectedURL(allowedUrl);

    const requests: HAR.Log.EntryDTO[] = [];
    // onRequestFinished returns a type of Request. However in actual fact, the returned object contains HAR data
    // which result type mismatch due to the Request type not containing the respective fields in HAR.Log.EntryDTO.
    // Therefore, cast through unknown to resolve this.
    // TODO: (crbug.com/1482763) Update Request type to match HAR.Log.EntryDTO
    context.chrome.devtools?.network.onRequestFinished.addListener(r =>
                                                                       requests.push(r as unknown as HAR.Log.EntryDTO));
    await waitForFunction(() => PanelCommon.ExtensionServer.ExtensionServer.instance().hasSubscribers(
                              Extensions.ExtensionAPI.PrivateAPI.Events.NetworkRequestFinished));

    const networkManager = target.model(SDK.NetworkManager.NetworkManager);
    assert.exists(networkManager);
    createRequest(networkManager, frameId, 'blocked-url-request-id' as Protocol.Network.RequestId, blockedUrl);
    createRequest(networkManager, frameId, 'allowed-url-request-id' as Protocol.Network.RequestId, allowedUrl);

    await waitForFunction(() => requests.length >= 1);

    assert.lengthOf(requests, 1);
    assert.exists(requests.find(e => e.request.url === allowedUrl));
    assert.notExists(requests.find(e => e.request.url === blockedUrl));
  });

  it('redacts blocked redirect URLs without omitting getHAR entries', async () => {
    Logs.NetworkLog.NetworkLog.instance();
    const frameId = 'frame-id' as Protocol.Page.FrameId;
    const target = createTarget({id: 'target' as Protocol.Target.TargetID});
    target.setInspectedURL(allowedUrl);

    const networkManager = target.model(SDK.NetworkManager.NetworkManager);
    assert.exists(networkManager);

    const blockedRedirectUrl = urlString`${`${blockedUrl}/secret?token=abc`}`;
    const allowedRedirectUrl = urlString`${`${allowedUrl}?redirect-target`}`;
    createRequest(networkManager, frameId, 'redirect-to-blocked' as Protocol.Network.RequestId, allowedUrl,
                  [{name: 'Location', value: `${blockedRedirectUrl}`}]);
    createRequest(networkManager, frameId, 'clean-entry' as Protocol.Network.RequestId, allowedUrl,
                  [{name: 'Location', value: `${allowedRedirectUrl}`}]);

    const result = await context.chrome.devtools!.network.getHAR() as HAR.Log.LogDTO;
    // Expect both requests to be present, with the first sanitized and the second intact.
    assert.lengthOf(result.entries, 2);
    assert.strictEqual(result.entries[0].response.redirectURL, '');
    assert.notExists(result.entries[0].response.headers.find(h => h.name === 'Location'));
    assert.strictEqual(result.entries[1].response.redirectURL, allowedRedirectUrl);
    assert.strictEqual(result.entries[1].response.headers.find(h => h.name === 'Location')?.value, allowedRedirectUrl);
  });

  it('redacts blocked initiators without omitting getHAR entries', async () => {
    Logs.NetworkLog.NetworkLog.instance();
    const frameId = 'frame-id' as Protocol.Page.FrameId;
    const target = createTarget({id: 'target' as Protocol.Target.TargetID});
    target.setInspectedURL(allowedUrl);

    const networkManager = target.model(SDK.NetworkManager.NetworkManager);
    assert.exists(networkManager);

    const blockedScriptUrl = urlString`${`${blockedUrl}/app.js`}`;
    createRequest(networkManager, frameId, 'blocked-initiator' as Protocol.Network.RequestId, allowedUrl, [], {
      type: Protocol.Network.InitiatorType.Script,
      url: blockedScriptUrl,
      stack: {
        callFrames: [{
          functionName: 'leakyFn',
          scriptId: '1' as Protocol.Runtime.ScriptId,
          url: blockedScriptUrl,
          lineNumber: 1,
          columnNumber: 0,
        }],
      },
    });
    const allowedInitiator: Protocol.Network.Initiator = {
      type: Protocol.Network.InitiatorType.Script,
      url: allowedUrl,
      stack: {
        callFrames: [{
          functionName: 'allowedFn',
          scriptId: '2' as Protocol.Runtime.ScriptId,
          url: allowedUrl,
          lineNumber: 2,
          columnNumber: 0,
        }],
      },
    };
    createRequest(networkManager, frameId, 'clean-entry' as Protocol.Network.RequestId, allowedUrl, [],
                  allowedInitiator);

    const result = await context.chrome.devtools!.network.getHAR() as HAR.Log.LogDTO;
    // Expect both requests to be present, with the first sanitized and the second intact.
    assert.lengthOf(result.entries, 2);
    assert.isNull(result.entries[0]._initiator);
    assert.deepEqual(result.entries[1]._initiator, allowedInitiator);
  });

  it('redacts Content-Location, Refresh, or Link headers referencing blocked hosts', async () => {
    Logs.NetworkLog.NetworkLog.instance();
    const frameId = 'frame-id' as Protocol.Page.FrameId;
    const target = createTarget({id: 'target' as Protocol.Target.TargetID});
    target.setInspectedURL(allowedUrl);

    const networkManager = target.model(SDK.NetworkManager.NetworkManager);
    assert.exists(networkManager);

    const blockedRedirectUrl = urlString`${`${blockedUrl}/target-page`}`;
    createRequest(networkManager, frameId, 'content-loc' as Protocol.Network.RequestId, allowedUrl,
                  [{name: 'Content-Location', value: `${blockedRedirectUrl}`}]);
    createRequest(networkManager, frameId, 'refresh' as Protocol.Network.RequestId, allowedUrl,
                  [{name: 'Refresh', value: `5; url=${blockedRedirectUrl}`}]);
    createRequest(networkManager, frameId, 'link' as Protocol.Network.RequestId, allowedUrl,
                  [{name: 'Link', value: `<${blockedRedirectUrl}>; rel=preload`}]);
    const allowedHeaders = [
      {name: 'Content-Location', value: `${allowedUrl}?content-location`},
      {name: 'Refresh', value: `5; url=${allowedUrl}?refresh`},
      {name: 'Link', value: `<${allowedUrl}?link>; rel=stylesheet`},
    ];
    createRequest(networkManager, frameId, 'clean' as Protocol.Network.RequestId, allowedUrl, allowedHeaders);

    const result = await context.chrome.devtools!.network.getHAR() as HAR.Log.LogDTO;
    // Expect all 4 requests to be present, with the first three sanitized and the last intact.
    assert.lengthOf(result.entries, 4);
    assert.isFalse(result.entries.some(entry => entry.response.headers.some(h => h.value.includes(blockedUrl))));
    assert.deepEqual(result.entries[3].response.headers, allowedHeaders);
  });

  it('redacts blocked redirect URLs and initiators from onRequestFinished entries', async () => {
    const frameId = 'frame-id' as Protocol.Page.FrameId;
    const target = createTarget({id: 'target' as Protocol.Target.TargetID});
    target.setInspectedURL(allowedUrl);

    const requests: HAR.Log.EntryDTO[] = [];
    context.chrome.devtools?.network.onRequestFinished.addListener(r =>
                                                                       requests.push(r as unknown as HAR.Log.EntryDTO));
    await waitForFunction(() => PanelCommon.ExtensionServer.ExtensionServer.instance().hasSubscribers(
                              Extensions.ExtensionAPI.PrivateAPI.Events.NetworkRequestFinished));

    const networkManager = target.model(SDK.NetworkManager.NetworkManager);
    assert.exists(networkManager);

    const blockedRedirectUrl = urlString`${`${blockedUrl}/redirect-target?code=xyz`}`;
    const blockedScriptUrl = urlString`${`${blockedUrl}/subframe.js`}`;
    createRequest(networkManager, frameId, 'redirect-blocked' as Protocol.Network.RequestId, allowedUrl,
                  [{name: 'Location', value: `${blockedRedirectUrl}`}]);
    createRequest(networkManager, frameId, 'initiator-blocked' as Protocol.Network.RequestId, allowedUrl, [], {
      type: Protocol.Network.InitiatorType.Script,
      url: blockedScriptUrl,
      stack: {
        callFrames: [{
          functionName: 'fn',
          scriptId: '1' as Protocol.Runtime.ScriptId,
          url: blockedScriptUrl,
          lineNumber: 10,
          columnNumber: 1,
        }],
      },
    });
    const allowedRedirectUrl = urlString`${`${allowedUrl}?redirect-target`}`;
    const allowedInitiator: Protocol.Network.Initiator = {
      type: Protocol.Network.InitiatorType.Script,
      url: allowedUrl,
      stack: {
        callFrames: [{
          functionName: 'allowedFn',
          scriptId: '2' as Protocol.Runtime.ScriptId,
          url: allowedUrl,
          lineNumber: 20,
          columnNumber: 2,
        }],
      },
    };
    createRequest(networkManager, frameId, 'clean-entry' as Protocol.Network.RequestId, allowedUrl,
                  [{name: 'Location', value: `${allowedRedirectUrl}`}], allowedInitiator);

    await waitForFunction(() => requests.length >= 3);

    // Expect all 3 requests to be present, with the first two sanitized and the last intact.
    assert.lengthOf(requests, 3);
    assert.strictEqual(requests[0].request.url, allowedUrl);
    assert.strictEqual(requests[0].response.redirectURL, '');
    assert.notExists(requests[0].response.headers.find(h => h.name === 'Location'));
    assert.isNull(requests[1]._initiator);
    assert.strictEqual(requests[2].response.redirectURL, allowedRedirectUrl);
    assert.strictEqual(requests[2].response.headers.find(h => h.name === 'Location')?.value, allowedRedirectUrl);
    assert.deepEqual(requests[2]._initiator, allowedInitiator);
  });

  it('delivers onRequestFinished when another extension appears in the initiator stack', async () => {
    const frameId = 'frame-id' as Protocol.Page.FrameId;
    const target = createTarget({id: 'target' as Protocol.Target.TargetID});
    target.setInspectedURL(allowedUrl);

    const requests: HAR.Log.EntryDTO[] = [];
    context.chrome.devtools?.network.onRequestFinished.addListener(r =>
                                                                       requests.push(r as unknown as HAR.Log.EntryDTO));
    await waitForFunction(() => PanelCommon.ExtensionServer.ExtensionServer.instance().hasSubscribers(
                              Extensions.ExtensionAPI.PrivateAPI.Events.NetworkRequestFinished));

    const networkManager = target.model(SDK.NetworkManager.NetworkManager);
    assert.exists(networkManager);
    const requestlyScriptUrl = urlString`chrome-extension://requestly-extension/interceptor.js`;
    createRequest(networkManager, frameId, 'requestly-initiator' as Protocol.Network.RequestId, allowedUrl, [], {
      type: Protocol.Network.InitiatorType.Script,
      url: allowedUrl,
      stack: {
        callFrames: [{
          functionName: 'patchedFetch',
          scriptId: '1' as Protocol.Runtime.ScriptId,
          url: requestlyScriptUrl,
          lineNumber: 10,
          columnNumber: 1,
        }],
      },
    });

    await waitForFunction(() => requests.length === 1);
    assert.strictEqual(requests[0].request.url, allowedUrl);
    assert.isNull(requests[0]._initiator);
  });

  it('does not include requests from blocked targets in onRequestFinished event listener even if request URL is allowed',
     async () => {
       const frameId = 'frame-id' as Protocol.Page.FrameId;

       const allowedTarget = getBackend(context).createTarget({id: 'allowed-target' as Protocol.Target.TargetID});
       allowedTarget.setInspectedURL(allowedUrl);

       const blockedTarget = getBackend(context).createTarget({id: 'blocked-target' as Protocol.Target.TargetID});
       blockedTarget.setInspectedURL(blockedUrl);

       const requestUrlFromBlocked = urlString`${allowedUrl}?fromBlockedTarget`;
       const requestUrlFromAllowed = urlString`${allowedUrl}?fromAllowedTarget`;

       const requests: HAR.Log.EntryDTO[] = [];
       context.chrome.devtools?.network.onRequestFinished.addListener(
           r => requests.push(r as unknown as HAR.Log.EntryDTO));
       await waitForFunction(() => PanelCommon.ExtensionServer.ExtensionServer.instance().hasSubscribers(
                                 Extensions.ExtensionAPI.PrivateAPI.Events.NetworkRequestFinished));

       const networkManager = blockedTarget.model(SDK.NetworkManager.NetworkManager);
       assert.exists(networkManager);

       createRequest(networkManager, frameId, 'request-from-blocked-target' as Protocol.Network.RequestId,
                     requestUrlFromBlocked);

       const allowedNetworkManager = allowedTarget.model(SDK.NetworkManager.NetworkManager);
       assert.exists(allowedNetworkManager);
       createRequest(allowedNetworkManager, frameId, 'request-from-allowed-target' as Protocol.Network.RequestId,
                     requestUrlFromAllowed);

       await waitForFunction(() => requests.length >= 1);

       assert.lengthOf(requests, 1);
       assert.strictEqual(requests[0].request.url, requestUrlFromAllowed);
     });

  it('includes same-origin service worker and dedicated worker requests in HAR and onRequestFinished', async () => {
    Logs.NetworkLog.NetworkLog.instance();
    const frameId = 'frame-id' as Protocol.Page.FrameId;
    const pageTarget = getBackend(context).createTarget({id: 'page-target' as Protocol.Target.TargetID});
    pageTarget.setInspectedURL(allowedUrl);

    const serviceWorkerTarget = getBackend(context).createTarget({
      id: 'sw-target' as Protocol.Target.TargetID,
      type: SDK.Target.Type.ServiceWorker,
      parentTarget: pageTarget,
      url: urlString`${allowedUrl}sw.js`,
    });
    const dedicatedWorkerTarget = getBackend(context).createTarget({
      id: 'worker-target' as Protocol.Target.TargetID,
      type: SDK.Target.Type.Worker,
      parentTarget: pageTarget,
      url: urlString`${allowedUrl}worker.js`,
    });

    const swRequestUrl = urlString`${allowedUrl}?fromServiceWorker`;
    const workerRequestUrl = urlString`${allowedUrl}?fromDedicatedWorker`;

    const requests: HAR.Log.EntryDTO[] = [];
    context.chrome.devtools?.network.onRequestFinished.addListener(r =>
                                                                       requests.push(r as unknown as HAR.Log.EntryDTO));
    await waitForFunction(() => PanelCommon.ExtensionServer.ExtensionServer.instance().hasSubscribers(
                              Extensions.ExtensionAPI.PrivateAPI.Events.NetworkRequestFinished));

    const swNetworkManager = serviceWorkerTarget.model(SDK.NetworkManager.NetworkManager);
    assert.exists(swNetworkManager);
    createRequest(swNetworkManager, frameId, 'sw-request' as Protocol.Network.RequestId, swRequestUrl);

    const workerNetworkManager = dedicatedWorkerTarget.model(SDK.NetworkManager.NetworkManager);
    assert.exists(workerNetworkManager);
    createRequest(workerNetworkManager, frameId, 'worker-request' as Protocol.Network.RequestId, workerRequestUrl);

    await waitForFunction(() => requests.length >= 2);

    assert.deepEqual(requests.map(e => e.request.url).sort(), [workerRequestUrl, swRequestUrl].sort());
    const harLog = await context.chrome.devtools!.network.getHAR() as TestHARLog;
    assert.deepEqual(harLog.entries.map(e => e.request.url).sort(), [workerRequestUrl, swRequestUrl].sort());
    assert.deepEqual(await harLog.entries[0].getContent(), {content: 'content', encoding: ''});
    assert.deepEqual(await harLog.entries[1].getContent(), {content: 'content', encoding: ''});
  });

  it('does not include requests from another extension worker in HAR or onRequestFinished', async () => {
    Logs.NetworkLog.NetworkLog.instance();
    const frameId = 'frame-id' as Protocol.Page.FrameId;
    const pageTarget = getBackend(context).createTarget({id: 'page-target' as Protocol.Target.TargetID});
    pageTarget.setInspectedURL(allowedUrl);

    const otherExtWorkerTarget = getBackend(context).createTarget({
      id: 'other-ext-worker' as Protocol.Target.TargetID,
      type: SDK.Target.Type.Worker,
      parentTarget: pageTarget,
      url: 'chrome-extension://other-extension/worker.js',
    });
    const otherExtSwTarget = getBackend(context).createTarget({
      id: 'other-ext-sw' as Protocol.Target.TargetID,
      type: SDK.Target.Type.ServiceWorker,
      parentTarget: pageTarget,
      url: 'chrome-extension://other-extension/sw.js',
    });

    const otherExtWorkerUrl = urlString`${allowedUrl}?fromOtherExtWorker`;
    const otherExtSwUrl = urlString`${allowedUrl}?fromOtherExtSw`;
    const pageRequestUrl = urlString`${allowedUrl}?fromPage`;

    const requests: HAR.Log.EntryDTO[] = [];
    context.chrome.devtools?.network.onRequestFinished.addListener(r =>
                                                                       requests.push(r as unknown as HAR.Log.EntryDTO));
    await waitForFunction(() => PanelCommon.ExtensionServer.ExtensionServer.instance().hasSubscribers(
                              Extensions.ExtensionAPI.PrivateAPI.Events.NetworkRequestFinished));

    const otherWorkerNetworkManager = otherExtWorkerTarget.model(SDK.NetworkManager.NetworkManager);
    assert.exists(otherWorkerNetworkManager);
    createRequest(otherWorkerNetworkManager, frameId, 'other-worker-request' as Protocol.Network.RequestId,
                  otherExtWorkerUrl);

    const otherSwNetworkManager = otherExtSwTarget.model(SDK.NetworkManager.NetworkManager);
    assert.exists(otherSwNetworkManager);
    createRequest(otherSwNetworkManager, frameId, 'other-sw-request' as Protocol.Network.RequestId, otherExtSwUrl);

    const pageNetworkManager = pageTarget.model(SDK.NetworkManager.NetworkManager);
    assert.exists(pageNetworkManager);
    createRequest(pageNetworkManager, frameId, 'page-request' as Protocol.Network.RequestId, pageRequestUrl);

    await waitForFunction(() => requests.length >= 1);

    assert.deepEqual(requests.map(e => e.request.url), [pageRequestUrl]);
    const harLog = await context.chrome.devtools!.network.getHAR() as TestHARLog;
    assert.deepEqual(harLog.entries.map(e => e.request.url), [pageRequestUrl]);
  });

  it('refuses targets with empty URLs but allows targets with targetInfo url before inspectedURL is set', async () => {
    Logs.NetworkLog.NetworkLog.instance();
    const frameId = 'frame-id' as Protocol.Page.FrameId;
    const pageTarget =
        getBackend(context).createTarget({id: 'page-target' as Protocol.Target.TargetID, url: allowedUrl});
    pageTarget.setInspectedURL(allowedUrl);

    const emptyTarget = getBackend(context).createTarget(
        {id: 'empty-target' as Protocol.Target.TargetID, parentTarget: pageTarget, url: ''});
    const navigatingTarget = getBackend(context).createTarget(
        {id: 'navigating-target' as Protocol.Target.TargetID, parentTarget: pageTarget, url: allowedUrl});

    const emptyTargetUrl = urlString`${allowedUrl}?fromEmptyTarget`;
    const navigatingTargetUrl = urlString`${allowedUrl}?fromNavigatingTarget`;

    const requests: HAR.Log.EntryDTO[] = [];
    context.chrome.devtools?.network.onRequestFinished.addListener(r =>
                                                                       requests.push(r as unknown as HAR.Log.EntryDTO));
    await waitForFunction(() => PanelCommon.ExtensionServer.ExtensionServer.instance().hasSubscribers(
                              Extensions.ExtensionAPI.PrivateAPI.Events.NetworkRequestFinished));

    const emptyNetworkManager = emptyTarget.model(SDK.NetworkManager.NetworkManager);
    assert.exists(emptyNetworkManager);
    createRequest(emptyNetworkManager, frameId, 'empty-request' as Protocol.Network.RequestId, emptyTargetUrl);

    const navigatingNetworkManager = navigatingTarget.model(SDK.NetworkManager.NetworkManager);
    assert.exists(navigatingNetworkManager);
    createRequest(navigatingNetworkManager, frameId, 'navigating-request' as Protocol.Network.RequestId,
                  navigatingTargetUrl);

    await waitForFunction(() => requests.length >= 1);

    assert.deepEqual(requests.map(e => e.request.url), [navigatingTargetUrl]);
    const harLog = await context.chrome.devtools!.network.getHAR() as TestHARLog;
    assert.deepEqual(harLog.entries.map(e => e.request.url), [navigatingTargetUrl]);
  });

  it('blocks setting resource contents on blocked urls', async () => {
    const target = getBackend(context).createTarget({id: 'target' as Protocol.Target.TargetID});
    target.setInspectedURL(allowedUrl);

    sinon.stub(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding, 'instance')
        .returns(sinon.createStubInstance(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding,
                                          {scriptsForUISourceCode: [], sourceMapURLsForUISourceCode: []}));
    const project = new Bindings.ContentProviderBasedProject.ContentProviderBasedProject(
        Workspace.Workspace.WorkspaceImpl.instance(), target.id(), Workspace.Workspace.projectTypes.Network, '',
        false /* isServiceProject */);
    await createUISourceCode(project, blockedUrl);
    await createUISourceCode(project, allowedUrl);

    assert.exists(context.chrome.devtools);
    const resources = await context.chrome.devtools!.inspectedWindow.getResources();
    assert.deepEqual(resources.map(r => r.url), [allowedUrl]);

    assert.deepEqual(project.uiSourceCodeForURL(allowedUrl)?.content(), 'content');
    assert.deepEqual(project.uiSourceCodeForURL(blockedUrl)?.content(), 'content');
    const responsesWithCallback =
        await Promise.all(
            resources.map(resource => new Promise<object|undefined>(r => resource.setContent('modified', true, r)))) as
        Array<undefined|{code: string, details: string[]}>;

    assert.deepEqual(responsesWithCallback.map(response => response?.code), ['OK']);
    assert.deepEqual(responsesWithCallback.map(response => response?.details), [[]]);

    assert.deepEqual(project.uiSourceCodeForURL(allowedUrl)?.content(), 'modified');
    assert.deepEqual(project.uiSourceCodeForURL(blockedUrl)?.content(), 'content');

    // Test promise version
    await Promise.all(resources.map(resource => resource.setContent('modified_again', true)));

    assert.deepEqual(project.uiSourceCodeForURL(allowedUrl)?.content(), 'modified_again');
    assert.deepEqual(project.uiSourceCodeForURL(blockedUrl)?.content(), 'content');
  });

  it('blocks network.addRequestHeaders when runtime_blocked_hosts is set', async () => {
    const target = getBackend(context).createTarget({type: SDK.Target.Type.FRAME});
    target.setInspectedURL(allowedUrl);
    assert.exists(context.chrome.devtools);

    const setHeadersSpy = sinon.spy(SDK.NetworkManager.MultitargetNetworkManager.instance(), 'setExtraHTTPHeaders');

    const networkApi = context.chrome.devtools?.network as Extensions.ExtensionAPI.PrivateAPI.Network;
    networkApi.addRequestHeaders({'X-Test': '1'});
    // Round-trip a command on the same MessagePort to ensure the
    // addRequestHeaders message has been processed before we assert.
    await context.chrome.devtools!.network.getHAR();

    sinon.assert.notCalled(setHeadersSpy);
  });

  it('blocks inspectedWindow.reload userAgent override when runtime_blocked_hosts is set', async () => {
    const target = getBackend(context).createTarget({type: SDK.Target.Type.FRAME});
    target.setInspectedURL(allowedUrl);
    assert.exists(context.chrome.devtools);

    const setUserAgentSpy = sinon.spy(SDK.NetworkManager.MultitargetNetworkManager.instance(), 'setUserAgentOverride');

    context.chrome.devtools!.inspectedWindow.reload({userAgent: 'Evil/1.0'});
    // Round-trip a command on the same MessagePort to ensure the reload message has been processed.
    await context.chrome.devtools!.network.getHAR();

    sinon.assert.notCalled(setUserAgentSpy);
  });

  it('allows inspectedWindow.reload without userAgent when runtime_blocked_hosts is set', async () => {
    const target = getBackend(context).createTarget({type: SDK.Target.Type.FRAME});
    target.setInspectedURL(allowedUrl);
    assert.exists(context.chrome.devtools);

    const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
    assert.exists(resourceTreeModel);
    const reloadPageSpy = sinon.spy(resourceTreeModel, 'reloadPage');

    context.chrome.devtools!.inspectedWindow.reload({ignoreCache: true});
    // Round-trip a command on the same MessagePort to ensure the reload message has been processed.
    await context.chrome.devtools!.network.getHAR();

    sinon.assert.calledOnce(reloadPageSpy);
  });

  it('rejects recorder extension plugin and view registration when runtime_blocked_hosts is set', async () => {
    const target = getBackend(context).createTarget({type: SDK.Target.Type.FRAME});
    target.setInspectedURL(allowedUrl);
    assert.exists(context.chrome.devtools);

    class RecorderPlugin {
      async stringify(recording: object) {
        return JSON.stringify(recording);
      }
      async stringifyStep(step: object) {
        return JSON.stringify(step);
      }
      replay(_recording: object) {
        return;
      }
    }
    const extensionPlugin = new RecorderPlugin();
    await context.chrome.devtools.recorder.registerRecorderExtensionPlugin(extensionPlugin, 'Test', 'text/javascript');

    const manager = Extensions.RecorderPluginManager.RecorderPluginManager.instance();
    assert.lengthOf(manager.plugins(), 0);

    await context.chrome.devtools.recorder.createView('Test View', 'test.html');
    assert.isUndefined(manager.views().find(v => v.title === 'Test View'));
  });
});

describe('Persistence bindings with {allowFileAccess: true}', () => {
  const context = setupDevtoolsExtensionHooks({allowFileAccess: true, hostsPolicy});

  it('authorizes Persistence-bound file:// UISourceCodes against their bound network UISourceCode', async () => {
    const backend = getBackend(context);
    const previousGlobalContext = Root.DevToolsContext.globalInstance();
    Root.DevToolsContext.setGlobalInstance(backend.universe.context as Root.DevToolsContext.WritableDevToolsContext);
    try {
      mockResourceTree(backend.cdpConnection);
      const target = backend.createTarget({type: SDK.Target.Type.FRAME});
      target.setInspectedURL(allowedUrl);
      sinon.stub(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding, 'instance')
          .returns(backend.universe.debuggerWorkspaceBinding);

      const committedUrls: string[] = [];
      const selections:
          Array<{url: string, startLine: number, startColumn: number, endLine: number, endColumn: number}> = [];
      context.chrome.devtools?.inspectedWindow.onResourceContentCommitted.addListener(r => committedUrls.push(r.url));
      context.chrome.devtools?.panels.sources.onSelectionChanged.addListener(
          (selection?: {url: string, startLine: number, startColumn: number, endLine: number, endColumn: number}) => {
            if (selection) {
              selections.push(selection);
            }
          });
      await waitForFunction(() => PanelCommon.ExtensionServer.ExtensionServer.instance().hasSubscribers(
                                      Extensions.ExtensionAPI.PrivateAPI.Events.ResourceContentCommitted) &&
                                PanelCommon.ExtensionServer.ExtensionServer.instance().hasSubscribers(
                                    Extensions.ExtensionAPI.PrivateAPI.Events.PanelObjectSelected + 'sources'));

      const restrictedClaimedUrl = urlString`${allowedUrl}restricted-override.js`;
      const allowedClaimedUrl = urlString`${allowedUrl}allowed-override.js`;
      await backend.addScript(target, {
        url: 'restricted-override.js',
        hasSourceURL: true,
        embedderName: `${blockedUrl}/restricted.min.js`,
        content: 'const RESTRICTED = 1;',
      },
                              null);
      await backend.addScript(target, {
        url: 'allowed-override.js',
        hasSourceURL: true,
        embedderName: `${allowedUrl}allowed.min.js`,
        content: 'const ALLOWED = 2;',
      },
                              null);

      const workspace = Workspace.Workspace.WorkspaceImpl.instance();
      const restrictedNetworkUISourceCode = workspace.uiSourceCodeForURL(restrictedClaimedUrl);
      const allowedNetworkUISourceCode = workspace.uiSourceCodeForURL(allowedClaimedUrl);
      assert.exists(restrictedNetworkUISourceCode);
      assert.exists(allowedNetworkUISourceCode);

      const fsRestrictedUrl = urlString`file:///var/www/overrides/restricted-override.js`;
      const fsAllowedUrl = urlString`file:///var/www/overrides/allowed-override.js`;
      const {uiSourceCode: fsRestrictedUISourceCode} = createFileSystemUISourceCode({
        url: fsRestrictedUrl,
        mimeType: 'text/javascript',
        fileSystemPath: 'file:///var/www/overrides',
        content: 'const RESTRICTED = 1;',
        universe: backend.universe,
      });
      const {uiSourceCode: fsAllowedUISourceCode} = createFileSystemUISourceCode({
        url: fsAllowedUrl,
        mimeType: 'text/javascript',
        fileSystemPath: 'file:///var/www',
        content: 'const ALLOWED = 2;',
        universe: backend.universe,
      });

      await backend.universe.persistence.addBinding(
          new Persistence.Persistence.PersistenceBinding(restrictedNetworkUISourceCode, fsRestrictedUISourceCode));
      await backend.universe.persistence.addBinding(
          new Persistence.Persistence.PersistenceBinding(allowedNetworkUISourceCode, fsAllowedUISourceCode));

      const range = new TextUtils.TextRange.TextRange(0, 0, 0, 5);
      const server = PanelCommon.ExtensionServer.ExtensionServer.instance();
      server.sourceSelectionChanged(fsRestrictedUISourceCode, range);

      fsRestrictedUISourceCode.setWorkingCopy('updated restricted override');
      fsRestrictedUISourceCode.commitWorkingCopy();

      // Even if the bound network UISourceCode is detached before the PersistenceBinding is removed,
      // the bound file:// UISourceCode must fail closed.
      restrictedNetworkUISourceCode.project().removeUISourceCode(restrictedNetworkUISourceCode.url());
      server.sourceSelectionChanged(fsRestrictedUISourceCode, range);
      fsRestrictedUISourceCode.setWorkingCopy('updated restricted override after detach');
      fsRestrictedUISourceCode.commitWorkingCopy();

      server.sourceSelectionChanged(fsAllowedUISourceCode, range);
      fsAllowedUISourceCode.setWorkingCopy('updated allowed override');
      fsAllowedUISourceCode.commitWorkingCopy();

      await waitForFunction(() => committedUrls.includes(fsAllowedUrl) && selections.length >= 1);

      assert.deepEqual(committedUrls, [allowedClaimedUrl, fsAllowedUrl]);
      assert.deepEqual(selections, [{
                         startLine: 0,
                         startColumn: 0,
                         endLine: 0,
                         endColumn: 5,
                         url: fsAllowedUrl,
                       }]);
    } finally {
      Root.DevToolsContext.setGlobalInstance(previousGlobalContext);
    }
  });

  // Covers override files without a PersistenceBinding: not bound yet, already unbound, or `.headers`.
  it('authorizes Local Overrides files against the host in their path', async () => {
    const backend = getBackend(context);
    const previousGlobalContext = Root.DevToolsContext.globalInstance();
    Root.DevToolsContext.setGlobalInstance(backend.universe.context as Root.DevToolsContext.WritableDevToolsContext);
    try {
      mockResourceTree(backend.cdpConnection);
      const target = backend.createTarget({type: SDK.Target.Type.FRAME});
      target.setInspectedURL(allowedUrl);
      sinon.stub(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding, 'instance')
          .returns(backend.universe.debuggerWorkspaceBinding);

      const addedUrls: string[] = [];
      const selectedUrls: string[] = [];
      context.chrome.devtools?.inspectedWindow.onResourceAdded.addListener(r => addedUrls.push(r.url));
      context.chrome.devtools?.panels.sources.onSelectionChanged.addListener((selection?: {url: string}) => {
        if (selection) {
          selectedUrls.push(selection.url);
        }
      });
      const server = PanelCommon.ExtensionServer.ExtensionServer.instance();
      await waitForFunction(
          () => server.hasSubscribers(Extensions.ExtensionAPI.PrivateAPI.Events.ResourceAdded) &&
              server.hasSubscribers(Extensions.ExtensionAPI.PrivateAPI.Events.PanelObjectSelected + 'sources'));

      const overridesPath = 'file:///var/www/overrides';
      const blockedHost = new URL(blockedUrl).host;
      const allowedHost = new URL(allowedUrl).host;
      const {project} = createFileSystemUISourceCode({
        url: urlString`${overridesPath}/${allowedHost}/index.html`,
        mimeType: 'text/html',
        fileSystemPath: overridesPath,
        universe: backend.universe,
      });
      await backend.universe.networkPersistenceManager.setProject(project);

      function addFile(url: Platform.DevToolsPath.UrlString): Workspace.UISourceCode.UISourceCode {
        const uiSourceCode = project.createUISourceCode(url, Common.ResourceType.resourceTypes.Script);
        project.addUISourceCode(uiSourceCode);
        return uiSourceCode;
      }
      const blockedFile = addFile(urlString`${overridesPath}/${blockedHost}/app.js`);
      const blockedHeaders = addFile(urlString`${overridesPath}/${blockedHost}/.headers`);
      const allowedFile = addFile(urlString`${overridesPath}/${allowedHost}/app.js`);

      const range = new TextUtils.TextRange.TextRange(0, 0, 0, 5);
      server.sourceSelectionChanged(blockedFile, range);
      server.sourceSelectionChanged(blockedHeaders, range);
      server.sourceSelectionChanged(allowedFile, range);

      await waitForFunction(() => addedUrls.includes(allowedFile.url()) && selectedUrls.length >= 1);
      assert.notInclude(addedUrls, blockedFile.url());
      assert.notInclude(addedUrls, blockedHeaders.url());
      assert.deepEqual(selectedUrls, [allowedFile.url()]);
    } finally {
      Root.DevToolsContext.setGlobalInstance(previousGlobalContext);
    }
  });
});

describe('addRequestHeaders security', () => {
  const context = setupDevtoolsExtensionHooks();
  // Helper: sets headers on a permitted page, navigates to the given URL, then
  // manually triggers modelAdded on a new target and verifies that the injected
  // headers are NOT applied via CDP.
  async function assertHeadersNotAppliedAfterNavigation(
      navigateToUrl: Platform.DevToolsPath.UrlString,
      injectedHeaders: Record<string, string>,
      ): Promise<void> {
    const target = createTarget({type: SDK.Target.Type.FRAME});
    target.setInspectedURL(urlString`http://example.com`);
    assert.exists(context.chrome.devtools);

    const multitargetManager = SDK.NetworkManager.MultitargetNetworkManager.instance();

    // Set headers while on a permitted page.
    const headersCall = spyCall(multitargetManager, 'setExtraHTTPHeaders');
    const networkApi = context.chrome.devtools?.network as Extensions.ExtensionAPI.PrivateAPI.Network;
    networkApi.addRequestHeaders(injectedHeaders);
    await headersCall;

    // Navigate to a URL where the extension should NOT have access.
    target.setInspectedURL(navigateToUrl);

    // Simulate a new target attaching (e.g., OOPIF or service worker).
    // Set up the spy before manually calling modelAdded so we capture exactly
    // what headers get pushed via CDP.
    const newTarget = createTarget({type: SDK.Target.Type.FRAME, parentTarget: target});
    const networkAgent = newTarget.networkAgent();
    const cdpSpy = sinon.spy(networkAgent, 'invoke_setExtraHTTPHeaders');
    const networkManager = newTarget.model(SDK.NetworkManager.NetworkManager);
    assert.exists(cdpSpy);
    assert.exists(networkManager);
    assert.exists(multitargetManager);
    multitargetManager.modelAdded(networkManager);

    // Confirm invoke_setExtraHTTPHeaders was called by modelAdded.
    sinon.assert.called(cdpSpy);
    const appliedHeaders = cdpSpy.lastCall.args[0].headers;
    for (const key of Object.keys(injectedHeaders)) {
      assert.notProperty(appliedHeaders, key,
                         `Header "${key}" was applied to a target on ${navigateToUrl} — ` +
                             `extension-set headers persisted across navigation to a disallowed URL`);
    }
  }

  it('extension-injected headers must not leak to chrome:// targets after navigation', async () => {
    await assertHeadersNotAppliedAfterNavigation(
        urlString`chrome://settings`,
        {Cookie: 'session=attacker', 'X-CSRF-Token': 'injected'},
    );
  });

  it('extension-injected headers must not leak to forbidden-origin targets after navigation', async () => {
    const oldDevToolsAPI = window.DevToolsAPI;
    try {
      // Simulate getOriginsForbiddenForExtensions returning a forbidden origin.
      window.DevToolsAPI = {
        getOriginsForbiddenForExtensions: () => ['https://addons.example.com'],
      };

      await assertHeadersNotAppliedAfterNavigation(
          urlString`https://addons.example.com/extensions`,
          {Authorization: 'Bearer attacker'},
      );
    } finally {
      window.DevToolsAPI = oldDevToolsAPI;
    }
  });

  it('extension-injected headers must not leak to file:// targets without file access', async () => {
    await assertHeadersNotAppliedAfterNavigation(
        urlString`file:///etc/passwd`,
        {'X-Injected': 'value'},
    );
  });
});

describe('inspectedWindow.reload userAgent security', () => {
  const context = setupDevtoolsExtensionHooks();

  afterEach(() => {
    SDK.NetworkManager.MultitargetNetworkManager.instance().setUserAgentOverride('', null);
  });

  async function assertUserAgentNotAppliedAfterNavigation(
      navigateToUrl: Platform.DevToolsPath.UrlString,
      injectedUserAgent: string,
      ): Promise<void> {
    const target = createTarget({type: SDK.Target.Type.FRAME});
    target.setInspectedURL(urlString`http://example.com`);
    assert.exists(context.chrome.devtools);

    const multitargetManager = SDK.NetworkManager.MultitargetNetworkManager.instance();

    // Set user agent while on a permitted page.
    const uaCall = spyCall(multitargetManager, 'setUserAgentOverride');
    context.chrome.devtools!.inspectedWindow.reload({userAgent: injectedUserAgent});
    await uaCall;

    // Navigate to a URL where extensions should NOT have access.
    target.setInspectedURL(navigateToUrl);

    // Simulate a new target attaching (e.g. OOPIF, worker, or navigation target).
    const newTarget = createTarget({type: SDK.Target.Type.FRAME, parentTarget: target});
    const networkAgent = newTarget.networkAgent();
    const cdpSpy = sinon.spy(networkAgent, 'invoke_setUserAgentOverride');
    const networkManager = newTarget.model(SDK.NetworkManager.NetworkManager);
    assert.exists(cdpSpy);
    assert.exists(networkManager);
    assert.exists(multitargetManager);
    multitargetManager.modelAdded(networkManager);

    // Confirm that the injected UA is no longer active and not applied to the new target.
    assert.notStrictEqual(multitargetManager.currentUserAgent(), injectedUserAgent);
    if (cdpSpy.called) {
      const appliedUA = cdpSpy.lastCall.args[0].userAgent;
      assert.notStrictEqual(
          appliedUA, injectedUserAgent,
          `User agent override "${injectedUserAgent}" persisted across navigation to ${navigateToUrl}`);
    }
  }

  it('extension-set user agent override must not leak to chrome:// targets after navigation', async () => {
    await assertUserAgentNotAppliedAfterNavigation(
        urlString`chrome://settings`,
        'Evil/1.0',
    );
  });

  it('extension-set user agent override must not leak to forbidden-origin targets after navigation', async () => {
    const oldDevToolsAPI = window.DevToolsAPI;
    try {
      window.DevToolsAPI = {
        getOriginsForbiddenForExtensions: () => ['https://addons.example.com'],
      };

      await assertUserAgentNotAppliedAfterNavigation(
          urlString`https://addons.example.com/extensions`,
          'Evil/1.0',
      );
    } finally {
      window.DevToolsAPI = oldDevToolsAPI;
    }
  });

  it('extension-set user agent override must not leak to Chrome Web Store after navigation', async () => {
    await assertUserAgentNotAppliedAfterNavigation(
        urlString`https://chromewebstore.google.com/`,
        'Evil/1.0',
    );
  });

  it('does not allow an extension to reset a DevTools-set user agent override on reload', async () => {
    const target = createTarget({type: SDK.Target.Type.FRAME});
    target.setInspectedURL(urlString`http://example.com`);
    assert.exists(context.chrome.devtools);

    const multitargetManager = SDK.NetworkManager.MultitargetNetworkManager.instance();
    multitargetManager.setUserAgentOverride('DevTools/1.0', null);

    const resourceTreeModel = target.model(SDK.ResourceTreeModel.ResourceTreeModel);
    assert.exists(resourceTreeModel);
    const reloadCall = spyCall(resourceTreeModel, 'reloadPage');
    context.chrome.devtools!.inspectedWindow.reload({userAgent: ''});
    await reloadCall;

    assert.strictEqual(multitargetManager.currentUserAgent(), 'DevTools/1.0');
  });

  it('does not clear a DevTools-set user agent override when extensions get disabled', async () => {
    const target = createTarget({type: SDK.Target.Type.FRAME});
    target.setInspectedURL(urlString`http://example.com`);
    assert.exists(context.chrome.devtools);

    const multitargetManager = SDK.NetworkManager.MultitargetNetworkManager.instance();

    // First, the extension sets a UA override.
    const uaCall = spyCall(multitargetManager, 'setUserAgentOverride');
    context.chrome.devtools!.inspectedWindow.reload({userAgent: 'Extension/1.0'});
    await uaCall;
    assert.strictEqual(multitargetManager.currentUserAgent(), 'Extension/1.0');

    // Then DevTools sets its own UA override (e.g., via Device Mode).
    multitargetManager.setUserAgentOverride('DevTools/1.0', null);
    assert.strictEqual(multitargetManager.currentUserAgent(), 'DevTools/1.0');

    // Navigating to a protected URL disables extensions, which must not clear DevTools' override.
    target.setInspectedURL(urlString`chrome://settings`);
    assert.strictEqual(multitargetManager.currentUserAgent(), 'DevTools/1.0');
  });
});

describe('ExtensionServer', () => {
  it('can correctly expand resource paths', async () => {
    // Ideally this would be a chrome-extension://, but that doesn't work with URL in chrome headless.
    const extensionOrigin = urlString`chrome://abcdef`;
    const almostOrigin = urlString`${`${extensionOrigin}/`}`;
    const expectation = urlString`${`${extensionOrigin}/foo`}`;
    assert.isUndefined(
        PanelCommon.ExtensionServer.ExtensionServer.expandResourcePath(extensionOrigin, 'http://example.com/foo'));
    assert.strictEqual(expectation,
                       PanelCommon.ExtensionServer.ExtensionServer.expandResourcePath(extensionOrigin, expectation));
    assert.strictEqual(expectation,
                       PanelCommon.ExtensionServer.ExtensionServer.expandResourcePath(extensionOrigin, '/foo'));
    assert.strictEqual(expectation,
                       PanelCommon.ExtensionServer.ExtensionServer.expandResourcePath(extensionOrigin, 'foo'));

    assert.isUndefined(
        PanelCommon.ExtensionServer.ExtensionServer.expandResourcePath(almostOrigin, 'http://example.com/foo'));
    assert.strictEqual(expectation,
                       PanelCommon.ExtensionServer.ExtensionServer.expandResourcePath(almostOrigin, expectation));
    assert.strictEqual(expectation,
                       PanelCommon.ExtensionServer.ExtensionServer.expandResourcePath(almostOrigin, '/foo'));
    assert.strictEqual(expectation,
                       PanelCommon.ExtensionServer.ExtensionServer.expandResourcePath(almostOrigin, 'foo'));
  });

  it('cannot inspect chrome webstore URLs', () => {
    const blockedUrls = [
      'http://chrome.google.com/webstore',
      'https://chrome.google.com./webstore',
      'http://chrome.google.com/webstore',
      'https://chrome.google.com./webstore',
      'http://chrome.google.com/webstore/foo',
      'https://chrome.google.com./webstore/foo',
      'http://chrome.google.com/webstore/foo',
      'https://chrome.google.com./webstore/foo',
      'http://chromewebstore.google.com/',
      'https://chromewebstore.google.com./',
      'http://chromewebstore.google.com/',
      'https://chromewebstore.google.com./',
      'http://chromewebstore.google.com/foo',
      'https://chromewebstore.google.com./foo',
      'http://chromewebstore.google.com/foo',
      'https://chromewebstore.google.com./foo',
    ];
    const allowedUrls = [
      'http://chrome.google.com/webstor',
      'https://chrome.google.com./webstor',
      'http://chrome.google.com/webstor',
      'https://chrome.google.com./webstor',
      'http://chrome.google.com/',
      'https://chrome.google.com./',
      'http://chrome.google.com/',
      'https://chrome.google.com./',
      'http://google.com/webstore',
      'https://google.com./webstore',
      'http://google.com/webstore',
      'https://google.com./webstore',
      'http://chromewebstor.google.com/',
      'https://chromewebstor.google.com./',
      'http://chromewebstor.google.com/',
      'https://chromewebstor.google.com./',
    ];
    for (const url of blockedUrls as Platform.DevToolsPath.UrlString[]) {
      assert.isFalse(PanelCommon.ExtensionServer.ExtensionServer.canInspectURL(url), url);
    }
    for (const url of allowedUrls as Platform.DevToolsPath.UrlString[]) {
      assert.isTrue(PanelCommon.ExtensionServer.ExtensionServer.canInspectURL(url), url);
    }
  });

  it('cannot inspect non-HTTP URL schemes', () => {
    const blockedUrls = [
      'devtools://devtools/bundled/front_end/devtools_app.html',
      'devtools://devtools/anything',
      'chrome://extensions',
      'chrome-distiller://example',
      'chrome-untrusted://extensions',
      'chrome-error://crash',
      'chrome-search://foo/bar',
      'isolated-app://bundle-id/index.html',
    ];
    for (const url of blockedUrls as Platform.DevToolsPath.UrlString[]) {
      assert.isFalse(PanelCommon.ExtensionServer.ExtensionServer.canInspectURL(url), url);
    }
  });
});

describe('ExtensionFramesWidget', () => {
  describe('view', () => {
    it('renders hidden extension iframes and preserves existing iframe elements across updates', () => {
      const target = document.createElement('div');
      renderElementIntoDOM(target);

      PanelCommon.ExtensionServer.DEFAULT_VIEW({
        frames: [{
          key: 0,
          startPage: 'about:blank#ext-1',
          name: 'First Extension',
        }],
      },
                                               undefined, target);

      assert.strictEqual(target.getAttribute('style'), 'display: contents');
      const initialFrames = target.querySelectorAll('iframe');
      assert.lengthOf(initialFrames, 1);
      const [firstFrame] = initialFrames;
      assert.strictEqual(firstFrame.getAttribute('src'), 'about:blank#ext-1');
      assert.strictEqual(firstFrame.dataset.devtoolsExtension, 'First Extension');
      assert.strictEqual(firstFrame.style.display, 'none');

      PanelCommon.ExtensionServer.DEFAULT_VIEW({
        frames: [
          {
            key: 0,
            startPage: 'about:blank#ext-1',
            name: 'First Extension',
          },
          {
            key: 1,
            startPage: 'about:blank#ext-2',
            name: 'Second Extension',
          },
        ],
      },
                                               undefined, target);

      const updatedFrames = target.querySelectorAll('iframe');
      assert.lengthOf(updatedFrames, 2);
      assert.strictEqual(updatedFrames[0], firstFrame);
      assert.strictEqual(updatedFrames[1].getAttribute('src'), 'about:blank#ext-2');
      assert.strictEqual(updatedFrames[1].dataset.devtoolsExtension, 'Second Extension');
      assert.strictEqual(updatedFrames[1].style.display, 'none');
    });
  });

  describe('ExtensionServer.addExtensionFrame', () => {
    setupLocaleHooks();
    setupGlobalTestUniverseHooks();
    let server: PanelCommon.ExtensionServer.ExtensionServer|undefined;

    afterEach(() => {
      server?.dispose();
      server = undefined;
    });

    it('mounts ExtensionFramesWidget in document.body and detaches it on dispose', async () => {
      const view = sinon.stub<Parameters<PanelCommon.ExtensionServer.View>>();
      const framesWidget = new PanelCommon.ExtensionServer.ExtensionFramesWidget(undefined, view);
      server = PanelCommon.ExtensionServer.ExtensionServer.instance({forceNew: true, framesWidget});
      sinon.assert.notCalled(view);

      server.addExtensionFrame({
        startPage: 'chrome-extension://ext-1/devtools.html',
        name: 'Ext 1',
        exposeExperimentalAPIs: false,
      });
      await framesWidget.updateComplete;

      assert.isTrue(framesWidget.isShowing());
      assert.isTrue(document.body.contains(framesWidget.element));
      assert.deepEqual(view.lastCall.args[0], {
        frames: [{key: 0, startPage: 'chrome-extension://ext-1/devtools.html', name: 'Ext 1'}],
      });

      server.addExtensionFrame({
        startPage: 'chrome-extension://ext-2/devtools.html',
        name: 'Ext 2',
        exposeExperimentalAPIs: false,
      });
      await framesWidget.updateComplete;

      assert.deepEqual(view.lastCall.args[0], {
        frames: [
          {key: 0, startPage: 'chrome-extension://ext-1/devtools.html', name: 'Ext 1'},
          {key: 1, startPage: 'chrome-extension://ext-2/devtools.html', name: 'Ext 2'},
        ],
      });

      server.dispose();
      assert.isFalse(framesWidget.isShowing());
      assert.isFalse(framesWidget.element.isConnected);
    });
  });
});

function assertIsStatus<T>(value: T|
                           PanelCommon.ExtensionServer.Record): asserts value is PanelCommon.ExtensionServer.Record {
  if (value && typeof value === 'object' && 'code' in value) {
    assert.isTrue(value.code === 'OK' || Boolean(value.isError), `Value ${value} is not a status code`);
  } else {
    assert.fail(`Value ${value} is not a status code`);
  }
}

describe('Wasm extension API', () => {
  const context = setupDevtoolsExtensionHooks();
  let stopId: unknown;
  beforeEach(() => {
    const backend = getBackend(context);
    const target = backend.createTarget();
    target.setInspectedURL(urlString`http://example.com`);
    sinon.stub(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding, 'instance')
        .returns(backend.universe.debuggerWorkspaceBinding);

    const debuggerModel = target.model(SDK.DebuggerModel.DebuggerModel);
    assert.isOk(debuggerModel);
    const script = debuggerModel.parsedScriptSource(
        '0' as Protocol.Runtime.ScriptId, urlString`http://example.com/module.wasm`, 0, 0, 0, 10, 0, 'hash', null,
        undefined, false, false, 10, false, null, null, Protocol.Debugger.ScriptLanguage.WebAssembly, null, null, null);
    const callFrame = new SDK.DebuggerModel.CallFrame(debuggerModel, script, {
      callFrameId: '0' as Protocol.Debugger.CallFrameId,
      functionName: 'main',
      location: {scriptId: script.scriptId, lineNumber: 0, columnNumber: 0},
      url: script.sourceURL,
      scopeChain: [],
      this: {type: Protocol.Runtime.RemoteObjectType.Undefined},
    });
    sinon.stub(debuggerModel.agent, 'invoke_evaluateOnCallFrame')
        .resolves({result: {type: Protocol.Runtime.RemoteObjectType.Undefined}, getError: () => undefined});
    stopId = backend.universe.debuggerWorkspaceBinding.pluginManager.stopIdForCallFrame(callFrame);
  });

  function captureError(expectedMessage: string): sinon.SinonStub {
    const original = console.error;
    return sinon.stub(console, 'error').callsFake((message, ...args) => {
      if (expectedMessage !== message) {
        original(message, ...args);
      }
    });
  }

  it('getWasmGlobal does not block on invalid indices', async () => {
    const log = captureError('Extension server error: Invalid argument global: No global with index 0');
    const result = await context.chrome.devtools?.languageServices.getWasmGlobal(0, stopId);
    assertIsStatus(result);
    sinon.assert.calledOnce(log);
    assert.strictEqual(result.code, 'E_BADARG');
    assert.strictEqual(result.details[0], 'global');
  });

  it('getWasmLocal does not block on invalid indices', async () => {
    const log = captureError('Extension server error: Invalid argument local: No local with index 0');
    const result = await context.chrome.devtools?.languageServices.getWasmLocal(0, stopId);
    assertIsStatus(result);
    sinon.assert.calledOnce(log);
    assert.strictEqual(result.code, 'E_BADARG');
    assert.strictEqual(result.details[0], 'local');
  });

  it('getWasmOp does not block on invalid indices', async () => {
    const log = captureError('Extension server error: Invalid argument op: No operand with index 0');
    const result = await context.chrome.devtools?.languageServices.getWasmOp(0, stopId);
    assertIsStatus(result);
    sinon.assert.calledOnce(log);
    assert.strictEqual(result.code, 'E_BADARG');
    assert.strictEqual(result.details[0], 'op');
  });
});

describe('Wasm extension API hosts policy', () => {
  const context = setupDevtoolsExtensionHooks({
    hostsPolicy: {
      runtimeAllowedHosts: [allowedUrl],
      runtimeBlockedHosts: ['<all_urls>'],
    },
  });
  expectConsoleLogs({error: ['Extension server error: Operation failed: Permission denied']});
  const permissionDenied = {
    code: 'E_FAILED',
    description: 'Operation failed: %s',
    details: ['Permission denied'],
    isError: true,
  };

  let mainTarget: SDK.Target.Target;

  beforeEach(async () => {
    const backend = getBackend(context);
    mockResourceTree(backend.cdpConnection);
    mainTarget = backend.createTarget({id: 'main-target' as Protocol.Target.TargetID, type: SDK.Target.Type.FRAME});
    await getInitializedResourceTreeModel(mainTarget);
    mainTarget.setInspectedURL(allowedUrl);
    sinon.stub(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding, 'instance')
        .returns(backend.universe.debuggerWorkspaceBinding);
    assert.exists(context.chrome.devtools);
  });

  function addWasmScript(target: SDK.Target.Target, options?: {
    scriptId?: string,
    url?: Platform.DevToolsPath.UrlString,
    embedderName?: Platform.DevToolsPath.UrlString,
  }): SDK.Script.Script {
    const debuggerModel = target.model(SDK.DebuggerModel.DebuggerModel);
    assert.isOk(debuggerModel);
    const url = options?.url ?? urlString`wasm://wasm/ecab951a`;
    return debuggerModel.parsedScriptSource(
        (options?.scriptId ?? '1') as Protocol.Runtime.ScriptId, url, 0, 0, 0, 40,
        1 as Protocol.Runtime.ExecutionContextId, 'ecab951a', {isDefault: true}, undefined, false, false, 40, false,
        null, null, Protocol.Debugger.ScriptLanguage.WebAssembly,
        [{type: Protocol.Debugger.DebugSymbolsType.EmbeddedDWARF}], options?.embedderName ?? url, null);
  }

  function registerStopId(script: SDK.Script.Script): unknown {
    const callFrame = new SDK.DebuggerModel.CallFrame(script.debuggerModel, script, {
      callFrameId: '0' as Protocol.Debugger.CallFrameId,
      functionName: 'main',
      location: {scriptId: script.scriptId, lineNumber: 0, columnNumber: 0},
      url: script.sourceURL,
      scopeChain: [],
      this: {type: Protocol.Runtime.RemoteObjectType.Undefined},
    });
    return getBackend(context).universe.debuggerWorkspaceBinding.pluginManager.stopIdForCallFrame(callFrame);
  }

  async function assertWasmAccessDenied(script: SDK.Script.Script): Promise<void> {
    const evaluateStub = sinon.stub(script.debuggerModel.agent, 'invoke_evaluateOnCallFrame').resolves({
      result: {type: Protocol.Runtime.RemoteObjectType.Object, value: [1, 2, 3, 4]},
      getError: () => undefined,
    });
    const stopId = registerStopId(script);
    const languageServices = context.chrome.devtools!.languageServices;

    const memory = await languageServices.getWasmLinearMemory(0, 4, stopId);
    assert.strictEqual(memory.byteLength, 0);
    const results: unknown[] = [
      await languageServices.getWasmGlobal(0, stopId),
      await languageServices.getWasmLocal(0, stopId),
      await languageServices.getWasmOp(0, stopId),
    ];
    for (const result of results) {
      assertIsStatus(result);
      assert.deepEqual(result, permissionDenied);
    }
    sinon.assert.notCalled(evaluateStub);
  }

  it('allows Wasm inspection for buffer-compiled wasm:// scripts on an allowed target under <all_urls> block policy',
     async () => {
       const script = addWasmScript(mainTarget);
       sinon.stub(script.debuggerModel.agent, 'invoke_evaluateOnCallFrame')
           .callsFake(async(request): Promise<Protocol.Debugger.EvaluateOnCallFrameResponse> => {
             if (request.expression.includes('memories[0].buffer')) {
               return {
                 result: {type: Protocol.Runtime.RemoteObjectType.Object, value: [10, 20, 30, 40]},
                 getError: () => undefined,
               };
             }
             return {
               result: {
                 type: Protocol.Runtime.RemoteObjectType.Object,
                 subtype: Protocol.Runtime.RemoteObjectSubtype.Wasmvalue,
                 description: 'i32',
                 preview: {
                   type: Protocol.Runtime.ObjectPreviewType.Object,
                   overflow: false,
                   properties: [{name: 'value', type: Protocol.Runtime.PropertyPreviewType.Number, value: '42'}],
                 },
               },
               getError: () => undefined,
             };
           });

       const stopId = registerStopId(script);
       const languageServices = context.chrome.devtools!.languageServices;
       const memory = await languageServices.getWasmLinearMemory(0, 4, stopId);
       assert.deepEqual(Array.from(new Uint8Array(memory)), [10, 20, 30, 40]);
       assert.deepEqual(await languageServices.getWasmGlobal(0, stopId), {type: 'i32', value: 42});
     });

  it('denies Wasm inspection on a blocked OOPIF target', async () => {
    const blockedTarget = getBackend(context).createTarget({
      id: 'blocked-oopif' as Protocol.Target.TargetID,
      type: SDK.Target.Type.FRAME,
      parentTarget: mainTarget,
    });
    await getInitializedResourceTreeModel(blockedTarget);
    blockedTarget.setInspectedURL(blockedUrl);
    const script = addWasmScript(blockedTarget);

    await assertWasmAccessDenied(script);
  });

  it('denies Wasm inspection for a blocked cross-origin script loaded in an allowed target', async () => {
    const script = addWasmScript(mainTarget, {
      url: urlString`${blockedUrl}/secret.wasm`,
      embedderName: urlString`${blockedUrl}/secret.wasm`,
    });

    await assertWasmAccessDenied(script);
  });

  it('does not forward blocked Wasm modules or bytecode to registered language extension plugins', async () => {
    const plugin = new StubLanguageExtension();
    const addRawModuleSpy = sinon.spy(plugin, 'addRawModule');
    await context.chrome.devtools!.languageServices.registerLanguageExtensionPlugin(plugin, 'DWARF', {
      language: Protocol.Debugger.ScriptLanguage.WebAssembly,
      symbol_types: [Protocol.Debugger.DebugSymbolsType.EmbeddedDWARF],
    });

    const blockedTarget = getBackend(context).createTarget({
      id: 'blocked-plugin-target' as Protocol.Target.TargetID,
      type: SDK.Target.Type.FRAME,
      parentTarget: mainTarget,
    });
    await getInitializedResourceTreeModel(blockedTarget);
    blockedTarget.setInspectedURL(blockedUrl);

    const blockedBytecodeStub = sinon.stub(blockedTarget.debuggerAgent(), 'invoke_getWasmBytecode')
                                    .resolves({bytecode: 'AGFzbQEAAAA=', getError: () => undefined});
    const allowedBytecodeStub = sinon.stub(mainTarget.debuggerAgent(), 'invoke_getWasmBytecode')
                                    .resolves({bytecode: 'AGFzbQEAAAA=', getError: () => undefined});

    addWasmScript(blockedTarget, {scriptId: 'blocked-1', url: urlString`wasm://wasm/b1`});
    addWasmScript(mainTarget, {
      scriptId: 'blocked-2',
      url: urlString`${blockedUrl}/secret.wasm`,
      embedderName: urlString`${blockedUrl}/secret.wasm`,
    });
    const allowedScript = addWasmScript(mainTarget, {scriptId: 'allowed-1', url: urlString`wasm://wasm/a1`});

    await getBackend(context).universe.debuggerWorkspaceBinding.pluginManager.getSourcesForScript(allowedScript);

    sinon.assert.notCalled(blockedBytecodeStub);
    sinon.assert.calledOnce(allowedBytecodeStub);
    sinon.assert.calledOnce(addRawModuleSpy);
    assert.strictEqual(addRawModuleSpy.firstCall.args[2].url, 'wasm://wasm/a1');
  });
});

class StubLanguageExtension implements Chrome.DevTools.LanguageExtensionPlugin {
  async addRawModule(_rawModuleId: string, _symbolsURL: string,
                     _rawModule: Chrome.DevTools.RawModule): Promise<string[]|{missingSymbolFiles: string[]}> {
    return [];
  }
  async sourceLocationToRawLocation(): Promise<Chrome.DevTools.RawLocationRange[]> {
    return [];
  }
  async rawLocationToSourceLocation(): Promise<Chrome.DevTools.SourceLocation[]> {
    return [];
  }
  async getScopeInfo(): Promise<Chrome.DevTools.ScopeInfo> {
    throw new Error('Method not implemented.');
  }
  async listVariablesInScope(): Promise<Chrome.DevTools.Variable[]> {
    return [];
  }
  async removeRawModule(): Promise<void> {
  }
  async getFunctionInfo(): Promise<{frames: Chrome.DevTools.FunctionInfo[], missingSymbolFiles: string[]}|
                                   {missingSymbolFiles: string[]}|{frames: Chrome.DevTools.FunctionInfo[]}> {
    return {frames: []};
  }
  async getInlinedFunctionRanges(): Promise<Chrome.DevTools.RawLocationRange[]> {
    return [];
  }
  async getInlinedCalleesRanges(): Promise<Chrome.DevTools.RawLocationRange[]> {
    return [];
  }
  async getMappedLines(): Promise<number[]|undefined> {
    return undefined;
  }
  async evaluate(): Promise<Chrome.DevTools.RemoteObject|Chrome.DevTools.ForeignObject|null> {
    return null;
  }
  async getProperties(): Promise<Chrome.DevTools.PropertyDescriptor[]> {
    return [];
  }
  async releaseObject(): Promise<void> {
  }
}

async function createScriptResource(
    context: ExtensionContext,
    options?: {
      scriptUrl?: Platform.DevToolsPath.UrlString,
      scriptContent?: string,
      inspectedUrl?: Platform.DevToolsPath.UrlString,
    },
    ): Promise<{
  target: SDK.Target.Target,
  currentScript: SDK.Script.Script,
  scriptResource: Chrome.DevTools.Resource,
}> {
  const scriptUrl = options?.scriptUrl ?? urlString`http://example.com/script.js`;
  const scriptContent =
      options?.scriptContent ?? 'function f(x) { console.log(x); } function ignore(y){ console.log(y); }';

  const backend = getBackend(context);
  mockResourceTree(backend.cdpConnection);
  const target = backend.createTarget({type: SDK.Target.Type.FRAME});
  if (options?.inspectedUrl) {
    target.setInspectedURL(options.inspectedUrl);
  }
  const debuggerWorkspaceBinding = backend.universe.debuggerWorkspaceBinding;
  sinon.stub(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding, 'instance').returns(debuggerWorkspaceBinding);

  const scriptInfo = {url: scriptUrl, content: scriptContent};
  const uiSourceCodePromise = debuggerWorkspaceBinding.waitForUISourceCodeAdded(scriptInfo.url, target);
  const currentScript = await backend.addScript(target, scriptInfo, null);
  await uiSourceCodePromise;

  const resources = await new Promise<Chrome.DevTools.Resource[]>(r => {
    context.chrome.devtools?.inspectedWindow.getResources(r);
  });
  const scriptResource = resources.find(item => item.url === scriptInfo.url.toString());
  if (!scriptResource) {
    throw new Error(`Expected script resource to be registered for ${scriptInfo.url}`);
  }

  return {target, currentScript, scriptResource};
}

describe('Language Extension API', () => {
  const context = setupDevtoolsExtensionHooks();
  it('reports loaded resources', async () => {
    const target = getBackend(context).createTarget();
    target.setInspectedURL(urlString`http://example.com`);

    const pageResourceLoader =
        SDK.PageResourceLoader.PageResourceLoader.instance({forceNew: true, loadOverride: null, maxConcurrentLoads: 1});
    const spy = sinon.spy(pageResourceLoader, 'resourceLoadedThroughExtension');
    await context.chrome.devtools?.languageServices.reportResourceLoad('test.dwo', {success: true, size: 10});

    sinon.assert.calledOnce(spy);
    assert.strictEqual(pageResourceLoader.getNumberOfResources().resources, 1);

    const resource = spy.args[0][0];
    const extensionId = getExtensionOrigin();
    const expectedInitiator = {target: null, frameId: null, initiatorUrl: urlString`${extensionId}`, extensionId};
    const expectedResource = {
      url: urlString`test.dwo`,
      initiator: expectedInitiator,
      success: true,
      size: 10,
      duration: null,
      errorMessage: undefined,
    };
    assert.deepEqual(resource, expectedResource);
  });
});

for (const allowFileAccess of [false, true]) {
  describe(`Source map resources with {allowFileAccess: ${allowFileAccess}}`, () => {
    const context = setupDevtoolsExtensionHooks({allowFileAccess});

    it(`${allowFileAccess ? 'exposes' : 'hides'} sources originating from a file:// source map`, async () => {
      const backend = getBackend(context);
      mockResourceTree(backend.cdpConnection);
      const target = backend.createTarget({type: SDK.Target.Type.FRAME});
      target.setInspectedURL(urlString`http://example.com`);
      sinon.stub(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding, 'instance')
          .returns(backend.universe.debuggerWorkspaceBinding);

      const sourceURL = urlString`http://example.com/source.ts`;
      await backend.addScript(target, {url: urlString`http://example.com/eval.js`, content: '42;'}, {
        url: 'file:///tmp/secret.map',
        content: {
          version: 3,
          sources: [sourceURL],
          sourcesContent: ['secret content'],
          mappings: 'AAAA',
        },
      });

      const resources = await context.chrome.devtools?.inspectedWindow.getResources();
      const sourceResource = resources?.find(resource => resource.url === sourceURL);

      if (allowFileAccess) {
        assert.exists(sourceResource);
        assert.deepEqual(await sourceResource.getContent(), {content: 'secret content', encoding: ''});
      } else {
        assert.notExists(sourceResource);
      }
    });
  });
}

for (const allowFileAccess of [true, false]) {
  describe(`Language Extension API with {allowFileAccess: ${allowFileAccess}}`, () => {
    const context = setupDevtoolsExtensionHooks({allowFileAccess});
    let target: SDK.Target.Target;
    beforeEach(() => {
      target = getBackend(context).createTarget();
      const targetManager = target.targetManager();
      const workspace = Workspace.Workspace.WorkspaceImpl.instance();
      const resourceMapping = new Bindings.ResourceMapping.ResourceMapping(targetManager, workspace);
      target.setInspectedURL(urlString`http://example.com`);
      const ignoreListManager = Workspace.IgnoreListManager.IgnoreListManager.instance({forceNew: true});
      Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance({
        forceNew: true,
        resourceMapping,
        targetManager,
        ignoreListManager,
        workspace: Workspace.Workspace.WorkspaceImpl.instance(),
      });
    });

    it('passes allowFileAccess to the LanguageExtensionEndpoint', async () => {
      const endpointSpy =
          sinon.spy(Extensions.LanguageExtensionEndpoint.LanguageExtensionEndpoint.prototype, 'handleScript');
      const plugin = new StubLanguageExtension();
      await context.chrome.devtools?.languageServices.registerLanguageExtensionPlugin(plugin, 'plugin', {
        language: Protocol.Debugger.ScriptLanguage.JavaScript,
        symbol_types: [Protocol.Debugger.DebugSymbolsType.SourceMap],
      });

      const debuggerModel = target.model(SDK.DebuggerModel.DebuggerModel);
      assert.isOk(debuggerModel);
      debuggerModel.parsedScriptSource('0' as Protocol.Runtime.ScriptId, urlString`file:///source/url`, 0, 0, 100, 100,
                                       0, '', {}, 'file:///source/url.map', false, false, 200, true, null, null,
                                       Protocol.Debugger.ScriptLanguage.JavaScript, [{
                                         type: Protocol.Debugger.DebugSymbolsType.SourceMap,
                                         externalURL: 'file:///source/url.map',
                                       }],
                                       null, null);

      sinon.assert.calledOnce(endpointSpy);
      assert.strictEqual(
          (endpointSpy.thisValues[0] as Extensions.LanguageExtensionEndpoint.LanguageExtensionEndpoint).allowFileAccess,
          allowFileAccess);
    });
  });
}

describe('attachSourceMapURL', () => {
  const context = setupDevtoolsExtensionHooks();
  it('correctly attaches a source map to a registered script', async () => {
    const sourceRoot = 'http://example.com';
    const scriptName = 'script.ts';
    const scriptUrl = urlString`${sourceRoot}/script.js`;
    const scriptContent = 'function f(x) { console.log(x); } function ignore(y){ console.log(y); }';
    const sourceMap = encodeSourceMap(
        [
          `0:9 => ${scriptName}:0:1`,
          `1:0 => ${scriptName}:4:0`,
          `1:2 => ${scriptName}:4:2`,
          `2:0 => ${scriptName}:2:0`,
        ],
        sourceRoot);

    const sourceMapString = {
      version: 3,
      names: ['f', 'console', 'log', 'ignore'],
      sources: [scriptUrl],
      mappings: sourceMap.mappings,
      file: `${scriptUrl}.map`,
    };

    const {currentScript, scriptResource} = await createScriptResource(context, {scriptUrl, scriptContent});

    // Script should not have a source map url attached yet.
    assert.notExists(currentScript.sourceMapURL);

    // Call attachSourceMapURL with encoded source map as a dataURL
    const encodedSourceMap = `data:text/plain;base64,${btoa(JSON.stringify(sourceMapString))}`;

    await scriptResource.attachSourceMapURL(encodedSourceMap);

    // Validate that the script has the sourcemap dataURL attached.
    assert.deepEqual(currentScript.sourceMapURL, encodedSourceMap);
  });
});

describe('Extension panel with non-ASCII titles', () => {
  const context = setupDevtoolsExtensionHooks();
  beforeEach(() => {
    getBackend(context).createTarget().setInspectedURL(urlString`http://example.com`);
  });

  it('creates a panel with a title containing only non-ASCII characters', async () => {
    const panel = await new Promise<Chrome.DevTools.ExtensionPanel>(
        resolve => context.chrome.devtools?.panels.create('\u4E2D\u6587', 'test.png', 'test.html', resolve));
    assert.exists(panel);
  });
});

describe('Extension Panels', () => {
  setupLocaleHooks();
  afterEach(async () => {
    await UI.Widget.Widget.allUpdatesComplete;
  });
  const context = setupDevtoolsExtensionHooks();
  async function setUpFrame(name: string, url: Platform.DevToolsPath.UrlString,
                            parentFrame?: SDK.ResourceTreeModel.ResourceTreeFrame,
                            executionContextOrigin?: Platform.DevToolsPath.UrlString) {
    const parentTarget = parentFrame?.resourceTreeModel()?.target();
    const target =
        getBackend(context).createTarget({id: `${name}-target-id` as Protocol.Target.TargetID, parentTarget});
    const frame = parentFrame ? await addChildFrame(target, {url}) : getMainFrame(target, {url});

    target.setInspectedURL(url);

    if (executionContextOrigin) {
      executionContextOrigin = urlString`${new URL(executionContextOrigin).origin}`;
      const parentRuntimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
      assert.exists(parentRuntimeModel);
      parentRuntimeModel.executionContextCreated({
        id: 0 as Protocol.Runtime.ExecutionContextId,
        origin: executionContextOrigin,
        name: executionContextOrigin,
        uniqueId: executionContextOrigin,
        auxData: {frameId: frame.id, isDefault: true},
      });
    }

    return {frame, target};
  }

  beforeEach(async () => {
    const {target} = await setUpFrame('main', urlString`http://example.com`, undefined, urlString`http://example.com`);
    const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
    assert.exists(runtimeModel);
    const executionContext = runtimeModel.defaultExecutionContext();
    assert.exists(executionContext);
    sinon.stub(executionContext, 'evaluate').callsFake(async (options: SDK.RuntimeModel.EvaluationOptions) => {
      return {
        // Return the expression itself as the object's value so we can verify it was passed correctly.
        object: SDK.RemoteObject.RemoteObject.fromLocalObject(options.expression),
      };
    });
  });

  /**
   * Verifies that DevTools extension panels can be successfully created
   * using both Promise-based and Callback-based API styles, supporting
   * titles with mixed ASCII and non-ASCII characters.
   */
  it('can create a panel', async () => {
    const assertHasPanelWithTitle = (title: string) => {
      const extensionServer = PanelCommon.ExtensionServer.ExtensionServer.instance();
      // Access the private `clientObjects` field via `Reflect.get()` because extension
      // panels created via `chrome.devtools.panels.create()` are registered in
      // `ExtensionServer.clientObjects`, but are not added to
      // `UI.InspectorView.InspectorView:instance().tabbedPane` until shown.
      const clientObjects = Reflect.get(extensionServer, 'clientObjects') as Map<string, UI.View.View>;
      let found = false;
      for (const obj of clientObjects.values()) {
        if (typeof obj.title === 'function' && obj.title() === title) {
          found = true;
          break;
        }
      }
      assert.isTrue(found, `Expected to find a panel view with title "${title}"`);
    };

    // Create a panel using the Promise-based `chrome.devtools.panels.create` API with a mixed ASCII/non-ASCII title.
    const panelFromPromise =
        await context.chrome.devtools!.panels.create('Test\u4E2D\u6587PanelPromise', 'test.png', 'test.html');
    assert.exists(panelFromPromise);
    assertHasPanelWithTitle('Test\u4E2D\u6587PanelPromise');

    // Create a panel using the Callback-based `chrome.devtools.panels.create` API with a mixed ASCII/non-ASCII title.
    const panelFromCallback = await new Promise<Chrome.DevTools.ExtensionPanel>(resolve => {
      context.chrome.devtools!.panels.create('Test\u4E2D\u6587PanelCallback', 'test.png', 'test.html', resolve);
    });
    assert.exists(panelFromCallback);
    assertHasPanelWithTitle('Test\u4E2D\u6587PanelCallback');

    // Create a panel using the Promise-based `chrome.devtools.panels.create` API with a title containing only non-ASCII characters.
    const panelFromPromiseOnlyNonAscii =
        await context.chrome.devtools!.panels.create('\u4E2D\u6587', 'test.png', 'test.html');
    assert.exists(panelFromPromiseOnlyNonAscii);
    assertHasPanelWithTitle('\u4E2D\u6587');

    // Create a panel using the Callback-based `chrome.devtools.panels.create` API with a title containing only non-ASCII characters.
    const panelFromCallbackOnlyNonAscii = await new Promise<Chrome.DevTools.ExtensionPanel>(resolve => {
      context.chrome.devtools!.panels.create('\u4E2D\u6587', 'test.png', 'test.html', resolve);
    });
    assert.exists(panelFromCallbackOnlyNonAscii);
    assertHasPanelWithTitle('\u4E2D\u6587');
  });

  /**
   * Verifies that `openResource` successfully opens the specified resource
   * URL and reveals it in the editor, testing various overload signatures
   * (Promise-based, Callback-based, with/without column numbers) and error handling.
   */
  it('can open a resource', async () => {
    const workspace = Workspace.Workspace.WorkspaceImpl.instance();
    const url = urlString`http://example.com/script.js`;
    const project = new Bindings.ContentProviderBasedProject.ContentProviderBasedProject(
        workspace, 'open-resource-test', Workspace.Workspace.projectTypes.Network, '', false);
    sinon.stub(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding, 'instance')
        .returns(sinon.createStubInstance(Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding,
                                          {scriptsForUISourceCode: [], sourceMapURLsForUISourceCode: []}));
    const mockUiLocation = {} as Workspace.UISourceCode.UILocation;
    const mockUISourceCode = sinon.createStubInstance(Workspace.UISourceCode.UISourceCode);
    mockUISourceCode.uiLocation.returns(mockUiLocation);
    mockUISourceCode.contentURL.returns(url);
    mockUISourceCode.project.returns(project);
    sinon.stub(project, 'uiSourceCodeForURL').returns(mockUISourceCode);

    const uiSourceCodeStub = sinon.stub(workspace, 'uiSourceCodeForURL').returns(mockUISourceCode);
    const revealRegistry = Common.Revealer.RevealerRegistry.instance();
    const revealStub = sinon.stub(revealRegistry, 'reveal').resolves();

    // Local helper to assert that the stubs are called correctly.
    const assertOpenSuccess =
        async (lineNumber: number, columnNumber: number, triggerCall: () => Promise<unknown>| void) => {
      uiSourceCodeStub.resetHistory();
      revealStub.resetHistory();
      mockUISourceCode.uiLocation.resetHistory();
      await triggerCall();
      sinon.assert.calledWith(uiSourceCodeStub, url);
      sinon.assert.calledWith(mockUISourceCode.uiLocation, lineNumber, columnNumber);
      sinon.assert.calledWith(revealStub, mockUiLocation);
    };

    // Test Promise-based version.
    await assertOpenSuccess(/* lineNumber */ 10, /* columnNumber */ 0,
                            () => context.chrome.devtools!.panels.openResource(url, /* lineNumber */ 10));

    // Test Promise-based version with column.
    await assertOpenSuccess(
        /* lineNumber */ 10, /* columnNumber */ 5,
        () => context.chrome.devtools!.panels.openResource(url, /* lineNumber */ 10, /* columnNumber */ 5));

    // Test Callback-based version.
    await assertOpenSuccess(/* lineNumber */ 10, /* columnNumber */ 0,
                            () => new Promise<void>(resolve => {
                              context.chrome.devtools!.panels.openResource(
                                  url, /* lineNumber */ 10, /* columnNumber */ undefined, /* callback */ resolve);
                            }));

    // Test callback-based JavaScript caller version (skipping `columnNumber`).
    await assertOpenSuccess(
        /* lineNumber */ 10, /* columnNumber */ 0,
        () => new Promise<void>(resolve => {
          // Cast to `any` is required to bypass TypeScript compiler errors.
          // We are verifying the legacy runtime behavior for JavaScript callers
          // who skip the `columnNumber` argument, which is no longer statically
          // allowed in TypeScript.
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (context.chrome.devtools!.panels as any).openResource(url, /* lineNumber */ 10, /* callback */ resolve);
        }));

    // Test Callback-based version with column.
    await assertOpenSuccess(/* lineNumber */ 10, /* columnNumber */ 5,
                            () => new Promise<void>(resolve => {
                              context.chrome.devtools!.panels.openResource(
                                  url, /* lineNumber */ 10, /* columnNumber */ 5, /* callback */ resolve);
                            }));

    // Test error case (Promise rejection when resource is not found).
    uiSourceCodeStub.returns(null);
    sinon.stub(console, 'error');
    try {
      await context.chrome.devtools!.panels.openResource(url, /* lineNumber */ 10);
      assert.fail('Expected promise to reject');
    } catch (error) {
      assert.instanceOf(error, Error);
      assert.strictEqual(error.message, 'DevTools API encountered an error');
    }
    sinon.assert.calledWith(console.error as sinon.SinonStub,
                            'Extension server error: Object not found: http://example.com/script.js');
  });

  /**
   * Verifies that `ExtensionSidebarPane` can be successfully created
   * under the Elements panel using both Promise-based and Callback-based API styles.
   */
  it('can create a sidebar pane', async () => {
    const assertHasSidebarWithTitle = (title: string) => {
      const extensionServer = PanelCommon.ExtensionServer.ExtensionServer.instance();
      const sidebarPanes = extensionServer.sidebarPanes();
      const found = sidebarPanes.some(pane => pane.title() === title);
      assert.isTrue(found, `Expected to find a sidebar pane with title "${title}"`);
    };

    // Create a sidebar pane using the Promise-based `chrome.devtools.panels.elements.createSidebarPane` API.
    const paneFromPromise = await context.chrome.devtools!.panels.elements.createSidebarPane('SidebarPromise');
    assert.exists(paneFromPromise);
    assertHasSidebarWithTitle('SidebarPromise');

    // Create a sidebar pane using the Callback-based `chrome.devtools.panels.elements.createSidebarPane` API.
    const paneFromCallback = await new Promise<Chrome.DevTools.ExtensionSidebarPane>(resolve => {
      context.chrome.devtools!.panels.elements.createSidebarPane('SidebarCallback', resolve);
    });
    assert.exists(paneFromCallback);
    assertHasSidebarWithTitle('SidebarCallback');
  });

  it('creates a sidebar pane with viewId decoupled from title', async () => {
    await context.chrome.devtools!.panels.elements.createSidebarPane('Console');
    const extensionServer = PanelCommon.ExtensionServer.ExtensionServer.instance();
    const sidebarPanes = extensionServer.sidebarPanes();
    const pane = sidebarPanes.find(p => p.title() === 'Console');
    assert.exists(pane);
    assert.notStrictEqual(pane.viewId(), 'console');
    assert.match(pane.viewId(), /^extension-sidebar-[a-z0-9-]+-elements-[a-z0-9]+$/);
    assert.isTrue(Platform.StringUtilities.isExtendedKebabCase(pane.viewId()));
  });

  it('extracts extensionId from origin or falls back to sanitized origin or unknown', () => {
    assert.strictEqual(PanelCommon.ExtensionServer.ExtensionServer.extensionIdFromOrigin(
                           urlString`chrome-extension://abcdefghijklmnop`),
                       'abcdefghijklmnop');
    assert.strictEqual(
        PanelCommon.ExtensionServer.ExtensionServer.extensionIdFromOrigin(urlString`http://localhost:9876`),
        'http-localhost-9876');
    assert.strictEqual(PanelCommon.ExtensionServer.ExtensionServer.extensionIdFromOrigin(urlString`://`), 'unknown');
  });

  it('creates a sidebar pane with extensionId in viewId for chrome-extension origin', async () => {
    const server = PanelCommon.ExtensionServer.ExtensionServer.instance();
    const extensionOrigin = urlString`chrome-extension://my-extension-id`;
    const extensionDescriptor = {
      startPage: `${extensionOrigin}/blank.html`,
      name: 'MyExtension',
      exposeExperimentalAPIs: true,
      allowFileAccess: false,
    };
    server.addExtension(extensionDescriptor);

    const channel = new MessageChannel();
    window.dispatchEvent(
        new MessageEvent('message', {data: 'registerExtension', origin: extensionOrigin, ports: [channel.port1]}));

    const responsePromise = new Promise<{
      command: string,
      connectId: number,
      result: PanelCommon.ExtensionServer.Record,
    }>(resolve => {
      channel.port2.onmessage = (event: MessageEvent<{
        command: string,
        connectId: number,
        result: PanelCommon.ExtensionServer.Record,
      }>) => resolve(event.data);
    });
    channel.port2.postMessage({
      command: Extensions.ExtensionAPI.PrivateAPI.Commands.CreateSidebarPane,
      panel: 'elements',
      title: 'My Sidebar',
      id: 'sidebar-1',
      requestId: 1,
    });

    await responsePromise;

    const sidebarPanes = server.sidebarPanes();
    const pane = sidebarPanes.find(p => p.title() === 'My Sidebar');
    assert.exists(pane);
    assert.strictEqual(pane.viewId(), 'extension-sidebar-my-extension-id-elements-4t2ysc');
  });

  /**
   * Verifies that the `ExtensionSidebarPane`'s `setObject` method successfully
   * evaluates and sets objects using various API overloads.
   */
  it('can set object in sidebar pane', async () => {
    const pane = await context.chrome.devtools!.panels.elements.createSidebarPane('Sidebar');

    const getSidebar = (): PanelCommon.ExtensionPanel.ExtensionSidebarPane => {
      const extensionServer = PanelCommon.ExtensionServer.ExtensionServer.instance();
      const sidebarPanes = extensionServer.sidebarPanes();
      if (sidebarPanes.length > 0) {
        return sidebarPanes[0];
      }
      throw new Error('Sidebar pane not found in ExtensionServer');
    };

    const runs = [
      // Test Promise-based version with only object.
      {
        run: () => pane.setObject('{"a": 1}'),
        expectedObject: '{"a": 1}',
      },
      // Test Promise-based version with object and title.
      {
        run: () => pane.setObject('{"b": 2}', 'RootTitle'),
        expectedObject: '{"b": 2}',
      },
      // Test Callback-based version with only object.
      {
        run: () => new Promise<void>(resolve => pane.setObject('{"c": 3}', /* rootTitle */ undefined, resolve)),
        expectedObject: '{"c": 3}',
      },
      // Test Callback-based version with object and title.
      {
        run: () => new Promise<void>(resolve => pane.setObject('{"e": 5}', 'RootTitle', resolve)),
        expectedObject: '{"e": 5}',
      },
    ];
    for (const {run, expectedObject} of runs) {
      await run();
      const sidebar = getSidebar();
      // Verify that the JSON string object is rendered correctly.
      const sectionElement = sidebar.element.firstElementChild?.firstElementChild;
      assert.exists(sectionElement);
      const section = UI.Widget.Widget.get(sectionElement);
      assert.instanceOf(section, ObjectUI.ObjectPropertiesSection.ObjectPropertiesSectionWidget);
      assert.exists(section.objectTree?.object);
      assert.strictEqual(section.objectTree.object.value, expectedObject);
    }
  });

  /**
   * Verifies that the `ExtensionSidebarPane`'s `setExpression` method successfully
   * evaluates and sets expressions using various API overloads.
   */
  it('can set expression in sidebar pane', async () => {
    const pane = await context.chrome.devtools!.panels.elements.createSidebarPane('Sidebar');

    const getSidebar = (): PanelCommon.ExtensionPanel.ExtensionSidebarPane => {
      const extensionServer = PanelCommon.ExtensionServer.ExtensionServer.instance();
      const sidebarPanes = extensionServer.sidebarPanes();
      if (sidebarPanes.length > 0) {
        return sidebarPanes[0];
      }
      throw new Error('Sidebar pane not found in ExtensionServer');
    };

    const runs = [
      // Test Promise-based version with expression and title.
      {
        run: () => pane.setExpression('1 + 1', 'RootTitle'),
        expectedObject: '1 + 1',
      },
      // Test Promise-based version with expression, title, and evaluate options.
      {
        run: () => pane.setExpression('2 + 2', 'RootTitle', /* evaluateOptions */ {}),
        expectedObject: '2 + 2',
      },
      // Test callback-based JavaScript caller version with expression and title (skipping `evaluateOptions`).
      {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        run: () => new Promise<void>(resolve => (pane as any).setExpression('3 + 3', 'RootTitle', resolve)),
        expectedObject: '3 + 3',
      },
      // Test Callback-based version with expression, title, evaluate options, and callback.
      {
        run: () =>
            new Promise<void>(resolve => pane.setExpression('4 + 4', 'RootTitle', /* evaluateOptions */ {}, resolve)),
        expectedObject: '4 + 4',
      },
    ];
    for (const {run, expectedObject} of runs) {
      await run();
      const sidebar = getSidebar();
      // The expression evaluates to the expression itself because of the stub on executionContext.evaluate.
      const sectionElement = sidebar.element.firstElementChild?.firstElementChild;
      assert.exists(sectionElement);
      const section = UI.Widget.Widget.get(sectionElement);
      assert.instanceOf(section, ObjectUI.ObjectPropertiesSection.ObjectPropertiesSectionWidget);
      assert.exists(section.objectTree?.object);
      assert.strictEqual(section.objectTree.object.value, expectedObject);
    }
  });

  /**
   * Verifies that `ExtensionSidebarPane.setObject` returns a rejected Promise
   * when the operation fails.
   */
  it('ExtensionSidebarPane.setObject returns rejected promise on error', async () => {
    sinon.stub(console, 'error');
    const pane = await context.chrome.devtools!.panels.elements.createSidebarPane('Sidebar');

    // Stub `setObject` on the server-side pane to simulate a failure by invoking the callback with an error message.
    sinon.stub(PanelCommon.ExtensionPanel.ExtensionSidebarPane.prototype, 'setObject')
        .callsFake((object, title, callback) => {
          callback('mock setObject error');
        });

    try {
      // Attempt to set object, which should reject the returned Promise.
      await pane.setObject('{"a": 1}');
      assert.fail('Expected promise to reject');
    } catch (error) {
      assert.instanceOf(error, Error);
      assert.strictEqual(error.message, 'DevTools API encountered an error');
    }
    sinon.assert.calledWith(console.error as sinon.SinonStub,
                            'Extension server error: Operation failed: mock setObject error');
  });

  /**
   * Verifies that `ExtensionSidebarPane.setExpression` returns a rejected Promise
   * when the operation fails.
   */
  it('ExtensionSidebarPane.setExpression returns rejected promise on error', async () => {
    sinon.stub(console, 'error');
    const pane = await context.chrome.devtools!.panels.elements.createSidebarPane('Sidebar');

    // Stub `setExpression` on the server-side pane to simulate a failure by invoking the callback with an error message.
    sinon.stub(PanelCommon.ExtensionPanel.ExtensionSidebarPane.prototype, 'setExpression')
        .callsFake((expression, title, evaluateOptions, securityOrigin, callback) => {
          callback('mock setExpression error');
        });

    try {
      // Attempt to set expression, which should reject the returned Promise.
      await pane.setExpression('1 + 1', 'RootTitle');
      assert.fail('Expected promise to reject');
    } catch (error) {
      assert.instanceOf(error, Error);
      assert.strictEqual(error.message, 'DevTools API encountered an error');
    }
    sinon.assert.calledWith(console.error as sinon.SinonStub,
                            'Extension server error: Operation failed: mock setExpression error');
  });

  /**
   * Verifies that callback-based `openResource` API calls still invoke the
   * provided callback even when the operation fails (e.g., resource not found).
   */
  it('openResource callback is called on error', async () => {
    sinon.stub(console, 'error');
    const workspace = Workspace.Workspace.WorkspaceImpl.instance();
    // Stub `uiSourceCodeForURL` to return null to simulate a resource not found failure.
    sinon.stub(workspace, 'uiSourceCodeForURL').returns(null);
    const url = Platform.DevToolsPath.urlString`http://example.com/script.js`;

    await new Promise<void>(resolve => {
      // Call `openResource` with a callback that resolves the outer Promise when called.
      context.chrome.devtools!.panels.openResource(url, /* lineNumber */ 10, /* columnNumber */ undefined,
                                                   /* callback */ () => {
                                                     // Callback should still be invoked even on failure.
                                                     resolve();
                                                   });
    });
    sinon.assert.calledWith(console.error as sinon.SinonStub,
                            'Extension server error: Object not found: http://example.com/script.js');
  });

  describe('forwardKeyboardEvent', () => {
    expectConsoleLogs({
      error: [
        'Extension server error: Invalid argument entries: unexpected shortcut key',
        'Extension server error: Invalid argument entries: expected array',
        'Extension server error: Invalid argument eventType: expected "keydown"',
        'Extension server error: Invalid type for argument keyCode: got string, expected number',
        'Extension server error: Invalid argument entries: unexpected shortcut key',
        'Extension server error: Invalid argument command: expected _forwardKeyboardEvent',
        'Extension server error: Invalid argument keyCode: invalid keyCode',
        'Extension server error: Invalid type for argument ctrlKey: got string, expected boolean',
      ],
    });

    interface ForwardedKeyboardEvent extends KeyboardEvent {
      // eslint-disable-next-line @typescript-eslint/naming-convention
      __keyCode?: number;
    }

    interface WindowWithOptionalChrome {
      chrome?: Partial<Chrome.DevTools.Chrome>;
    }

    interface TestExtensionServerClient {
      sendRequest: sinon.SinonStub;
    }

    it('dispatches allowed global shortcut keys', () => {
      const server = PanelCommon.ExtensionServer.ExtensionServer.instance();
      const shortcutKey = UI.KeyboardShortcut.KeyboardShortcut.makeKey('P', UI.KeyboardShortcut.Modifiers.Ctrl.value);
      sinon.stub(UI.ShortcutRegistry.ShortcutRegistry.instance(), 'globalShortcutKeys').returns([shortcutKey]);

      const dispatchedEvents: KeyboardEvent[] = [];
      const listener = (event: Event) => dispatchedEvents.push(event as KeyboardEvent);
      document.addEventListener('keydown', listener);

      try {
        const result = server.onForwardKeyboardEventForTest({
          command: Extensions.ExtensionAPI.PrivateAPI.Commands.ForwardKeyboardEvent,
          entries: [{
            eventType: 'keydown',
            ctrlKey: true,
            altKey: false,
            metaKey: false,
            shiftKey: false,
            key: 'p',
            code: 'KeyP',
            keyCode: 80,
            location: 0,
          }],
        });

        assert.isUndefined(result);
        assert.lengthOf(dispatchedEvents, 1);
        const [event] = dispatchedEvents;
        assert.strictEqual(event.type, 'keydown');
        assert.isTrue(event.ctrlKey);
        assert.isFalse(event.altKey);
        assert.strictEqual(event.key, 'p');
        assert.strictEqual(event.code, 'KeyP');
        assert.strictEqual((event as ForwardedKeyboardEvent).__keyCode, 80);
      } finally {
        document.removeEventListener('keydown', listener);
      }
    });

    it('handles synthetic Escape key code', () => {
      const server = PanelCommon.ExtensionServer.ExtensionServer.instance();
      const escapeKey = UI.KeyboardShortcut.KeyboardShortcut.makeKey(27, UI.KeyboardShortcut.Modifiers.None.value);
      sinon.stub(UI.ShortcutRegistry.ShortcutRegistry.instance(), 'globalShortcutKeys').returns([escapeKey]);

      const dispatchedEvents: KeyboardEvent[] = [];
      const listener = (event: Event) => dispatchedEvents.push(event as KeyboardEvent);
      document.addEventListener('keydown', listener);

      try {
        const result = server.onForwardKeyboardEventForTest({
          command: Extensions.ExtensionAPI.PrivateAPI.Commands.ForwardKeyboardEvent,
          entries: [{
            eventType: 'keydown',
            ctrlKey: false,
            altKey: false,
            metaKey: false,
            shiftKey: false,
            key: Platform.KeyboardUtilities.ESCAPE_KEY,
            code: 'Escape',
            keyCode: 0,
            location: 0,
          }],
        });

        assert.isUndefined(result);
        assert.lengthOf(dispatchedEvents, 1);
        const [event] = dispatchedEvents;
        assert.strictEqual((event as ForwardedKeyboardEvent).__keyCode, 27);
      } finally {
        document.removeEventListener('keydown', listener);
      }
    });

    it('rejects keys that are not allowed global shortcuts', () => {
      const server = PanelCommon.ExtensionServer.ExtensionServer.instance();
      sinon.stub(UI.ShortcutRegistry.ShortcutRegistry.instance(), 'globalShortcutKeys').returns([]);

      const dispatchedEvents: KeyboardEvent[] = [];
      const listener = (event: Event) => dispatchedEvents.push(event as KeyboardEvent);
      document.addEventListener('keydown', listener);

      try {
        const result = server.onForwardKeyboardEventForTest({
          command: Extensions.ExtensionAPI.PrivateAPI.Commands.ForwardKeyboardEvent,
          entries: [{
            eventType: 'keydown',
            ctrlKey: false,
            altKey: false,
            metaKey: false,
            shiftKey: false,
            key: 'a',
            code: 'KeyA',
            keyCode: 65,
            location: 0,
          }],
        });

        assertIsStatus(result);
        assert.strictEqual(result.code, 'E_BADARG');
        assert.lengthOf(dispatchedEvents, 0);
      } finally {
        document.removeEventListener('keydown', listener);
      }
    });

    it('rejects malformed entries without dispatching events', () => {
      const server = PanelCommon.ExtensionServer.ExtensionServer.instance();
      const shortcutKey = UI.KeyboardShortcut.KeyboardShortcut.makeKey('P', UI.KeyboardShortcut.Modifiers.Ctrl.value);
      sinon.stub(UI.ShortcutRegistry.ShortcutRegistry.instance(), 'globalShortcutKeys').returns([shortcutKey]);

      const dispatchedEvents: KeyboardEvent[] = [];
      const listener = (event: Event) => dispatchedEvents.push(event as KeyboardEvent);
      document.addEventListener('keydown', listener);

      try {
        // Non-array entries
        const result1 = server.onForwardKeyboardEventForTest({
          command: Extensions.ExtensionAPI.PrivateAPI.Commands.ForwardKeyboardEvent,
          entries: 'not an array' as unknown as Extensions.ExtensionAPI.PrivateAPI.ForwardKeyboardEventRequestEntry[],
        });
        assertIsStatus(result1);
        assert.strictEqual(result1.code, 'E_BADARG');

        // Invalid eventType
        const result2 = server.onForwardKeyboardEventForTest({
          command: Extensions.ExtensionAPI.PrivateAPI.Commands.ForwardKeyboardEvent,
          entries: [{
            eventType: 'keyup',
            ctrlKey: true,
            altKey: false,
            metaKey: false,
            shiftKey: false,
            key: 'p',
            code: 'KeyP',
            keyCode: 80,
            location: 0,
          }],
        });
        assertIsStatus(result2);
        assert.strictEqual(result2.code, 'E_BADARG');

        // Invalid property type (keyCode as string)
        const result3 = server.onForwardKeyboardEventForTest({
          command: Extensions.ExtensionAPI.PrivateAPI.Commands.ForwardKeyboardEvent,
          entries: [{
            eventType: 'keydown',
            ctrlKey: true,
            altKey: false,
            metaKey: false,
            shiftKey: false,
            key: 'p',
            code: 'KeyP',
            keyCode: '80' as unknown as number,
            location: 0,
          }],
        });
        assertIsStatus(result3);
        assert.strictEqual(result3.code, 'E_BADARGTYPE');

        // Array with one valid and one invalid entry should dispatch nothing
        const result4 = server.onForwardKeyboardEventForTest({
          command: Extensions.ExtensionAPI.PrivateAPI.Commands.ForwardKeyboardEvent,
          entries: [
            {
              eventType: 'keydown',
              ctrlKey: true,
              altKey: false,
              metaKey: false,
              shiftKey: false,
              key: 'p',
              code: 'KeyP',
              keyCode: 80,
              location: 0,
            },
            {
              eventType: 'keydown',
              ctrlKey: false,
              altKey: false,
              metaKey: false,
              shiftKey: false,
              key: 'q',
              code: 'KeyQ',
              keyCode: 81,
              location: 0,
            },
          ],
        });
        assertIsStatus(result4);
        assert.strictEqual(result4.code, 'E_BADARG');
        assert.lengthOf(dispatchedEvents, 0);
      } finally {
        document.removeEventListener('keydown', listener);
      }
    });

    it('extension client reads event properties once and forwards allowed shortcuts', async () => {
      let sendRequestStub: sinon.SinonStub|undefined;
      const shortcutKey = UI.KeyboardShortcut.KeyboardShortcut.makeKey('P', UI.KeyboardShortcut.Modifiers.Ctrl.value);

      const fakeDocument = document.createElement('div');
      const fakeWindow = {
        postMessage: sinon.stub(),
        addEventListener: sinon.stub(),
        removeEventListener: sinon.stub(),
        document: fakeDocument,
      } as unknown as Window;

      const windowWithChrome = window as unknown as WindowWithOptionalChrome;
      const originalChrome = windowWithChrome.chrome;
      delete windowWithChrome.chrome;

      try {
        self.injectedExtensionAPI(context.extensionDescriptor, 'main', 'dark',
                                  [shortcutKey], (extensionServer: unknown) => {
                                    const client = extensionServer as TestExtensionServerClient;
                                    sendRequestStub = sinon.stub(client, 'sendRequest');
                                  }, 1, fakeWindow);

        assert.exists(sendRequestStub);
        const eventForwarded = expectCall(sendRequestStub);

        let keyReadCount = 0;
        let ctrlKeyReadCount = 0;
        let keyCodeReadCount = 0;

        const keydownEvent = new KeyboardEvent('keydown', {
          ctrlKey: true,
          key: 'p',
          code: 'KeyP',
          keyCode: 80,
        });

        Object.defineProperty(keydownEvent, 'ctrlKey', {
          get() {
            ctrlKeyReadCount++;
            return true;
          },
        });
        Object.defineProperty(keydownEvent, 'key', {
          get() {
            keyReadCount++;
            return 'p';
          },
        });
        Object.defineProperty(keydownEvent, 'keyCode', {
          get() {
            keyCodeReadCount++;
            return 80;
          },
        });

        // Dispatch the event to trigger forwardKeyboardEvent
        fakeDocument.dispatchEvent(keydownEvent);

        // Verify properties were read exactly once
        assert.strictEqual(ctrlKeyReadCount, 1);
        assert.strictEqual(keyReadCount, 1);
        assert.strictEqual(keyCodeReadCount, 1);

        // Wait for forwardTimer debounce.
        await eventForwarded;

        sinon.assert.calledWith(
            sendRequestStub,
            sinon.match({
              command: Extensions.ExtensionAPI.PrivateAPI.Commands.ForwardKeyboardEvent,
              entries: sinon.match.some(sinon.match({
                eventType: 'keydown',
                ctrlKey: true,
                altKey: false,
                metaKey: false,
                shiftKey: false,
                key: 'p',
                code: 'KeyP',
                keyCode: 80,
                location: 0,
              })),
            }),
        );
      } finally {
        windowWithChrome.chrome = originalChrome;
      }
    });

    it('extension client ignores input keystrokes without modifier keys', async () => {
      let sendRequestStub: sinon.SinonStub|undefined;
      const shortcutKey = UI.KeyboardShortcut.KeyboardShortcut.makeKey('P', UI.KeyboardShortcut.Modifiers.None.value);

      const fakeDocument = document.createElement('div');
      const input = document.createElement('input');
      fakeDocument.appendChild(input);
      Object.defineProperty(fakeDocument, 'activeElement', {
        get() {
          return input;
        },
      });

      const fakeWindow = {
        postMessage: sinon.stub(),
        addEventListener: sinon.stub(),
        removeEventListener: sinon.stub(),
        document: fakeDocument,
      } as unknown as Window;

      const windowWithChrome = window as unknown as WindowWithOptionalChrome;
      const originalChrome = windowWithChrome.chrome;
      delete windowWithChrome.chrome;

      try {
        self.injectedExtensionAPI(context.extensionDescriptor, 'main', 'dark',
                                  [shortcutKey], (extensionServer: unknown) => {
                                    const client = extensionServer as TestExtensionServerClient;
                                    sendRequestStub = sinon.stub(client, 'sendRequest');
                                  }, 1, fakeWindow);

        assert.exists(sendRequestStub);

        const keydownEvent = new KeyboardEvent('keydown', {
          ctrlKey: false,
          altKey: false,
          metaKey: false,
          key: 'p',
          code: 'KeyP',
          keyCode: 80,
          cancelable: true,
        });
        const preventDefaultSpy = sinon.spy(keydownEvent, 'preventDefault');
        // Forwarded events are batched with a 0ms `setTimeout`.
        const clock = sinon.useFakeTimers({toFake: ['setTimeout', 'clearTimeout']});

        fakeDocument.dispatchEvent(keydownEvent);
        sinon.assert.notCalled(preventDefaultSpy);

        await clock.tickAsync(0);
        sinon.assert.notCalled(sendRequestStub);
      } finally {
        windowWithChrome.chrome = originalChrome;
      }
    });

    it('rejects commands other than ForwardKeyboardEvent', () => {
      const server = PanelCommon.ExtensionServer.ExtensionServer.instance();
      const result = server.onForwardKeyboardEventForTest({
        command: 'invalidCommand' as Extensions.ExtensionAPI.PrivateAPI.Commands.ForwardKeyboardEvent,
        entries: [],
      });
      assertIsStatus(result);
      assert.strictEqual(result.code, 'E_BADARG');
    });

    it('rejects invalid keyCode values and non-boolean modifiers', () => {
      const server = PanelCommon.ExtensionServer.ExtensionServer.instance();
      const shortcutKey = UI.KeyboardShortcut.KeyboardShortcut.makeKey('P', UI.KeyboardShortcut.Modifiers.Ctrl.value);
      sinon.stub(UI.ShortcutRegistry.ShortcutRegistry.instance(), 'globalShortcutKeys').returns([shortcutKey]);

      // Invalid keyCode (out of range)
      const result1 = server.onForwardKeyboardEventForTest({
        command: Extensions.ExtensionAPI.PrivateAPI.Commands.ForwardKeyboardEvent,
        entries: [{
          eventType: 'keydown',
          ctrlKey: true,
          altKey: false,
          metaKey: false,
          shiftKey: false,
          key: 'p',
          code: 'KeyP',
          keyCode: 300,
          location: 0,
        }],
      });
      assertIsStatus(result1);
      assert.strictEqual(result1.code, 'E_BADARG');

      // Invalid modifier type (ctrlKey as string)
      const result2 = server.onForwardKeyboardEventForTest({
        command: Extensions.ExtensionAPI.PrivateAPI.Commands.ForwardKeyboardEvent,
        entries: [{
          eventType: 'keydown',
          ctrlKey: 'true' as unknown as boolean,
          altKey: false,
          metaKey: false,
          shiftKey: false,
          key: 'p',
          code: 'KeyP',
          keyCode: 80,
          location: 0,
        }],
      });
      assertIsStatus(result2);
      assert.strictEqual(result2.code, 'E_BADARGTYPE');
    });
  });
});

describe('Keyboard event forwarding', () => {
  const H_KEY_CODE = 72;
  const CTRL_MODIFIER = 2;
  const CTRL_H = H_KEY_CODE | (CTRL_MODIFIER << 8);

  const context = setupDevtoolsExtensionHooks({}, [H_KEY_CODE, CTRL_H]);

  beforeEach(() => {
    sinon.stub(MessagePort.prototype, 'postMessage');
    getBackend(context).createTarget().setInspectedURL(urlString`http://example.com`);
    // The injected API, and with it the keydown listener under test, is only installed once the
    // target has been navigated to a non-privileged URL.
    assert.exists(context.chrome.devtools);
  });

  // `EditContext` is not part of the TypeScript DOM typings yet.
  const EditContext = Reflect.get(globalThis, 'EditContext') as new () => unknown;

  function attachEditContext(element: HTMLElement): void {
    (element as unknown as {editContext: unknown}).editContext = new EditContext();
  }

  function focusNewElement(tagName: string, setUp: (element: HTMLElement) => void = () => {}): void {
    const element = document.createElement(tagName);
    renderElementIntoDOM(element);
    setUp(element);
    element.focus();
    assert.strictEqual(document.activeElement, element, `<${tagName}> did not take focus`);
  }

  function forwardsH(ctrlKey = false): boolean {
    const event =
        new KeyboardEvent('keydown', {key: 'h', keyCode: H_KEY_CODE, ctrlKey, bubbles: true, cancelable: true});
    document.activeElement?.dispatchEvent(event);
    return event.defaultPrevented;
  }

  it('does not forward plain hotkeys out of an element with an attached EditContext', () => {
    // Regression test for crbug.com/559426943.
    focusNewElement('div', element => {
      element.tabIndex = 0;
      attachEditContext(element);
    });

    assert.isFalse(forwardsH(), 'keystroke was swallowed instead of reaching the editor');
  });

  it('does not forward plain hotkeys out of an input', () => {
    focusNewElement('input');

    assert.isFalse(forwardsH());
  });

  it('does not forward plain hotkeys out of a contentEditable element', () => {
    focusNewElement('div', element => {
      element.contentEditable = 'true';
    });

    assert.isFalse(forwardsH());
  });

  it('forwards plain hotkeys out of a non-editable element', () => {
    focusNewElement('div', element => {
      element.tabIndex = 0;
    });

    assert.isTrue(forwardsH(), 'hotkey did not reach DevTools');
  });

  it('forwards hotkeys with modifiers even out of an element with an attached EditContext', () => {
    focusNewElement('div', element => {
      element.tabIndex = 0;
      attachEditContext(element);
    });

    assert.isTrue(forwardsH(/* ctrlKey= */ true), 'Ctrl+H did not reach DevTools');
  });
});

describe('ExtensionServer.removeInstance', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  afterEach(() => {
    PanelCommon.ExtensionServer.ExtensionServer.removeInstance();
  });

  it('disposes and clears the singleton instance', () => {
    const server1 = PanelCommon.ExtensionServer.ExtensionServer.instance({forceNew: true});
    const disposeSpy = sinon.spy(server1, 'dispose');

    PanelCommon.ExtensionServer.ExtensionServer.removeInstance();

    sinon.assert.calledOnce(disposeSpy);
    const server2 = PanelCommon.ExtensionServer.ExtensionServer.instance();
    assert.notStrictEqual(server2, server1);
  });
});

describe('network HAR, onRequestFinished, and getContent', () => {
  const context = setupDevtoolsExtensionHooks();
  const baseUrl = 'http://example.com/devtools/extensions/resources';
  const requestToManager = new Map<SDK.NetworkRequest.NetworkRequest, SDK.NetworkManager.NetworkManager>();

  let target: SDK.Target.Target;
  let networkManager: SDK.NetworkManager.NetworkManager;
  const frameId = 'frame-id' as Protocol.Page.FrameId;

  function emitFinishedRequest(options: {
    id: string,
    url: string,
    resourceType: Common.ResourceType.ResourceType,
    mimeType: string,
    statusCode: number,
    failed?: boolean,
    contentData?: TextUtils.ContentData.ContentData|(() => Promise<TextUtils.ContentData.ContentDataOrError>),
  }): SDK.NetworkRequest.NetworkRequest {
    const request = createNetworkRequest({
      requestId: options.id as Protocol.Network.RequestId,
      url: urlString`${options.url}`,
      documentURL: urlString`${baseUrl}/extensions-network.html`,
      frameId,
      resourceType: options.resourceType,
      mimeType: options.mimeType,
      statusCode: options.statusCode,
      failed: options.failed,
      finished: true,
      contentData: options.contentData,
    });
    requestToManager.set(request, networkManager);
    networkManager.dispatchEventToListeners(SDK.NetworkManager.Events.RequestStarted, {request, originalRequest: null});
    networkManager.dispatchEventToListeners(SDK.NetworkManager.Events.RequestFinished, request);
    return request;
  }

  beforeEach(() => {
    requestToManager.clear();
    sinon.stub(SDK.NetworkManager.NetworkManager, 'forRequest')
        .callsFake(request => requestToManager.get(request) || null);

    target = getBackend(context).createTarget({id: 'target' as Protocol.Target.TargetID});
    target.setInspectedURL(urlString`${baseUrl}/extensions-network.html`);
    const manager = target.model(SDK.NetworkManager.NetworkManager);
    assert.exists(manager);
    networkManager = manager;
  });

  it('returns HAR entries across resource types without leaking internal _requestId', async () => {
    emitFinishedRequest({
      id: 'req-doc',
      url: `${baseUrl}/extensions-network.html`,
      resourceType: Common.ResourceType.resourceTypes.Document,
      mimeType: 'text/html',
      statusCode: 200,
    });
    emitFinishedRequest({
      id: 'req-css',
      url: `${baseUrl}/audits-style1.css`,
      resourceType: Common.ResourceType.resourceTypes.Stylesheet,
      mimeType: 'text/css',
      statusCode: 200,
    });
    emitFinishedRequest({
      id: 'req-font',
      url: `${baseUrl}/Ahem.ttf`,
      resourceType: Common.ResourceType.resourceTypes.Font,
      mimeType: 'font/ttf',
      statusCode: 200,
    });
    emitFinishedRequest({
      id: 'req-img',
      url: `${baseUrl}/abe.png`,
      resourceType: Common.ResourceType.resourceTypes.Image,
      mimeType: 'image/png',
      statusCode: 200,
    });
    emitFinishedRequest({
      id: 'req-missing',
      url: `${baseUrl}/missing-image.png`,
      resourceType: Common.ResourceType.resourceTypes.Image,
      mimeType: 'image/png',
      statusCode: 404,
      failed: true,
    });
    emitFinishedRequest({
      id: 'req-xhr',
      url: `${baseUrl}/extensions-network.html`,
      resourceType: Common.ResourceType.resourceTypes.Fetch,
      mimeType: 'text/html',
      statusCode: 200,
    });

    const harLog = await context.chrome.devtools!.network.getHAR() as HAR.Log.LogDTO;
    const urls = harLog.entries.map(entry => entry.request.url).sort();
    assert.deepEqual(urls, [
      `${baseUrl}/Ahem.ttf`,
      `${baseUrl}/abe.png`,
      `${baseUrl}/audits-style1.css`,
      `${baseUrl}/extensions-network.html`,
      `${baseUrl}/extensions-network.html`,
      `${baseUrl}/missing-image.png`,
    ]);
    assert.strictEqual(
        harLog.entries.find(entry => entry.request.url === `${baseUrl}/missing-image.png`)?.response.status, 404);
    for (const entry of harLog.entries) {
      assert.notProperty(entry, '_requestId');
    }
  });

  it('delivers onRequestFinished with HAR payload and working getContent() for text, base64, and errors', async () => {
    const finishedRequests: Array<HAR.Log.EntryDTO&Chrome.DevTools.Request> = [];
    context.chrome.devtools!.network.onRequestFinished.addListener(
        request => finishedRequests.push(request as unknown as HAR.Log.EntryDTO & Chrome.DevTools.Request));
    await waitForFunction(() => PanelCommon.ExtensionServer.ExtensionServer.instance().hasSubscribers(
                              Extensions.ExtensionAPI.PrivateAPI.Events.NetworkRequestFinished));

    const cssText = '.some-style {\n    vertical-align: middle;\n}';
    const pngBase64 =
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

    emitFinishedRequest({
      id: 'req-css',
      url: `${baseUrl}/audits-style1.css`,
      resourceType: Common.ResourceType.resourceTypes.Stylesheet,
      mimeType: 'text/css',
      statusCode: 200,
      contentData: new TextUtils.ContentData.ContentData(cssText, false, 'text/css'),
    });
    emitFinishedRequest({
      id: 'req-png',
      url: `${baseUrl}/abe.png`,
      resourceType: Common.ResourceType.resourceTypes.Image,
      mimeType: 'image/png',
      statusCode: 200,
      contentData: new TextUtils.ContentData.ContentData(pngBase64, true, 'image/png'),
    });
    emitFinishedRequest({
      id: 'req-err',
      url: `${baseUrl}/missing.txt`,
      resourceType: Common.ResourceType.resourceTypes.XHR,
      mimeType: 'text/plain',
      statusCode: 404,
      contentData: () => Promise.resolve({error: 'Load error'}),
    });

    await waitForFunction(() => finishedRequests.length === 3);

    assert.deepEqual(finishedRequests.map(entry => entry.request.url),
                     [`${baseUrl}/audits-style1.css`, `${baseUrl}/abe.png`, `${baseUrl}/missing.txt`]);
    for (const entry of finishedRequests) {
      assert.notProperty(entry, '_requestId');
    }

    assert.deepEqual(await finishedRequests[0].getContent(), {content: cssText, encoding: ''});
    assert.deepEqual(await finishedRequests[1].getContent(), {content: pngBase64, encoding: 'base64'});
    const pngCallback = await new Promise<[string, string]>(resolve => {
      finishedRequests[1].getContent((content, encoding) => resolve([content, encoding]));
    });
    assert.deepEqual(pngCallback, [pngBase64, 'base64']);
    const errorContent: unknown = await finishedRequests[2].getContent();
    assert.deepEqual(errorContent, {content: null, encoding: ''});
  });
});

describe('inspectedWindow.eval content script context', () => {
  const context = setupDevtoolsExtensionHooks();
  const inspectedUrl = urlString`http://example.com/index.html`;
  const evaluatedCalls: Array<
      Pick<Protocol.Runtime.EvaluateRequest, 'expression'|'uniqueContextId'|'returnByValue'|'includeCommandLineAPI'>> =
      [];
  let frame: SDK.ResourceTreeModel.ResourceTreeFrame;
  let runtimeModel: SDK.RuntimeModel.RuntimeModel;

  beforeEach(() => {
    evaluatedCalls.length = 0;
    const backend = getBackend(context);
    const target = backend.createTarget({type: SDK.Target.Type.FRAME});
    frame = getMainFrame(target, {url: inspectedUrl});
    target.setInspectedURL(inspectedUrl);

    const model = target.model(SDK.RuntimeModel.RuntimeModel);
    assert.exists(model);
    runtimeModel = model;

    backend.cdpConnection.setSuccessHandler('Runtime.evaluate', params => {
      evaluatedCalls.push({
        expression: params.expression,
        uniqueContextId: params.uniqueContextId,
        returnByValue: params.returnByValue,
        includeCommandLineAPI: params.includeCommandLineAPI,
      });
      if (params.expression === 'whereAmI' && params.uniqueContextId === 'main-world-context') {
        return {result: {type: Protocol.Runtime.RemoteObjectType.String, value: 'main world'}};
      }
      if (params.expression === 'whereAmI' && params.uniqueContextId === 'content-script-context') {
        return {result: {type: Protocol.Runtime.RemoteObjectType.String, value: 'brave new world'}};
      }
      return {result: {type: Protocol.Runtime.RemoteObjectType.Undefined}};
    });
  });

  function evalInInspectedWindow(options?: {useContentScriptContext?: boolean}):
      Promise<{value: unknown, isException: unknown}> {
    return new Promise(resolve => {
      const callback = (value: unknown, isException: unknown): void => resolve({value, isException});
      if (options === undefined) {
        context.chrome.devtools!.inspectedWindow.eval('whereAmI', callback);
      } else {
        context.chrome.devtools!.inspectedWindow.eval('whereAmI', options, callback);
      }
    });
  }

  describe('with content script context', () => {
    beforeEach(() => {
      runtimeModel.executionContextCreated({
        id: 1 as Protocol.Runtime.ExecutionContextId,
        origin: 'http://example.com',
        name: '',
        uniqueId: 'main-world-context',
        auxData: {frameId: frame.id, isDefault: true},
      });
      runtimeModel.executionContextCreated({
        id: 2 as Protocol.Runtime.ExecutionContextId,
        origin: getExtensionOrigin(),
        name: 'Content Script',
        uniqueId: 'content-script-context',
        auxData: {frameId: frame.id, isDefault: false},
      });
    });

    it('evaluates in main world when options are omitted', async () => {
      const result = await evalInInspectedWindow();
      assert.deepEqual(result, {value: 'main world', isException: undefined});
      assert.deepEqual(evaluatedCalls, [{
                         expression: 'whereAmI',
                         uniqueContextId: 'main-world-context',
                         returnByValue: true,
                         includeCommandLineAPI: true,
                       }]);
    });

    it('evaluates in main world when useContentScriptContext is false', async () => {
      const result = await evalInInspectedWindow({useContentScriptContext: false});
      assert.deepEqual(result, {value: 'main world', isException: undefined});
      assert.deepEqual(evaluatedCalls, [{
                         expression: 'whereAmI',
                         uniqueContextId: 'main-world-context',
                         returnByValue: true,
                         includeCommandLineAPI: true,
                       }]);
    });

    it('evaluates in content script isolated world when useContentScriptContext is true', async () => {
      const result = await evalInInspectedWindow({useContentScriptContext: true});
      assert.deepEqual(result, {value: 'brave new world', isException: undefined});
      assert.deepEqual(evaluatedCalls, [{
                         expression: 'whereAmI',
                         uniqueContextId: 'content-script-context',
                         returnByValue: true,
                         includeCommandLineAPI: true,
                       }]);
    });
  });

  describe('without matching content script context', () => {
    const extensionOrigin = getExtensionOrigin();
    expectConsoleLogs({
      warn: [`The JavaScript context ${extensionOrigin} was not found in the frame ${inspectedUrl}`],
      error: [`Extension server error: Object not found: ${extensionOrigin}`],
    });

    it('returns E_NOTFOUND when useContentScriptContext is true', async () => {
      runtimeModel.executionContextCreated({
        id: 1 as Protocol.Runtime.ExecutionContextId,
        origin: extensionOrigin,
        name: '',
        uniqueId: 'default-extension-context',
        auxData: {frameId: frame.id, isDefault: true},
      });
      runtimeModel.executionContextCreated({
        id: 2 as Protocol.Runtime.ExecutionContextId,
        origin: 'http://example.com',
        name: 'Other Isolated Context',
        uniqueId: 'other-origin-isolated-context',
        auxData: {frameId: frame.id, isDefault: false},
      });
      runtimeModel.executionContextCreated({
        id: 3 as Protocol.Runtime.ExecutionContextId,
        origin: extensionOrigin,
        name: 'Other Frame Isolated Context',
        uniqueId: 'other-frame-isolated-context',
        auxData: {frameId: 'other-frame' as Protocol.Page.FrameId, isDefault: false},
      });
      const warnSpy = sinon.spy(console, 'warn');
      const errorSpy = sinon.spy(console, 'error');

      const result = await evalInInspectedWindow({useContentScriptContext: true});
      assert.deepEqual(evaluatedCalls, []);
      assert.deepEqual(result, {
        value: undefined,
        isException: {
          code: 'E_NOTFOUND',
          description: 'Object not found: %s',
          details: [extensionOrigin],
          isError: true,
        },
      });
      sinon.assert.calledOnceWithExactly(
          warnSpy, `The JavaScript context ${extensionOrigin} was not found in the frame ${inspectedUrl}`);
      sinon.assert.calledOnceWithExactly(errorSpy, `Extension server error: Object not found: ${extensionOrigin}`);
    });
  });
});

describe('extension network redirects', () => {
  const context = setupDevtoolsExtensionHooks();
  const baseUrl = 'http://127.0.0.1:8000';
  const pageUrl = `${baseUrl}/devtools/extensions/resources/extensions-network-redirect.html`;
  const redirectUrl = `${baseUrl}/loading/resources/redirect-methods-result.php?status=302`;
  const redirectedUrl = `${baseUrl}/loading/resources/redirect-methods-result.php?redirected=true`;
  const frameId = 'frame-id' as Protocol.Page.FrameId;
  const loaderId = 'loader-1' as Protocol.Network.LoaderId;

  let target: SDK.Target.Target;

  function buildRequestPayload(url: string): Protocol.Network.Request {
    return {
      url,
      method: 'GET',
      headers: {},
      initialPriority: Protocol.Network.ResourcePriority.High,
      referrerPolicy: Protocol.Network.RequestReferrerPolicy.StrictOriginWhenCrossOrigin,
    };
  }

  function buildResponsePayload(
      url: string,
      status: number,
      statusText: string,
      headers: Protocol.Network.Headers,
      encodedDataLength: number,
      ): Protocol.Network.Response {
    return {
      url,
      status,
      statusText,
      headers,
      mimeType: 'text/html',
      charset: 'utf-8',
      connectionReused: false,
      connectionId: 1,
      encodedDataLength,
      securityState: Protocol.Security.SecurityState.Neutral,
    };
  }

  function dispatchRequestWillBeSent(
      requestId: Protocol.Network.RequestId,
      url: string,
      timestamp: number,
      redirectResponse?: Protocol.Network.Response,
      ): void {
    getBackend(context).cdpConnection.dispatchEvent(
        'Network.requestWillBeSent',
        {
          requestId,
          loaderId,
          documentURL: pageUrl,
          request: buildRequestPayload(url),
          timestamp,
          wallTime: timestamp,
          initiator: {type: Protocol.Network.InitiatorType.Other},
          type: Protocol.Network.ResourceType.Document,
          frameId,
          redirectHasExtraInfo: false,
          ...(redirectResponse ? {redirectResponse} : {}),
        },
        target.sessionId,
    );
  }

  function dispatchResponseAndFinish(
      requestId: Protocol.Network.RequestId,
      url: string,
      baseTime: number,
      ): void {
    const cdpConnection = getBackend(context).cdpConnection;
    cdpConnection.dispatchEvent(
        'Network.responseReceived',
        {
          requestId,
          loaderId,
          timestamp: baseTime,
          type: Protocol.Network.ResourceType.Document,
          response: buildResponsePayload(url, 200, 'OK', {}, 25),
          hasExtraInfo: false,
          frameId,
        },
        target.sessionId,
    );
    cdpConnection.dispatchEvent(
        'Network.loadingFinished',
        {
          requestId,
          timestamp: baseTime + 1,
          encodedDataLength: 25,
        },
        target.sessionId,
    );
  }

  function dispatchCompletedRequest(requestId: string, url: string, baseTime: number): void {
    const typedId = requestId as Protocol.Network.RequestId;
    dispatchRequestWillBeSent(typedId, url, baseTime);
    dispatchResponseAndFinish(typedId, url, baseTime + 1);
  }

  function dispatchRedirectChain(requestId: string, baseTime: number): void {
    const typedId = requestId as Protocol.Network.RequestId;
    dispatchRequestWillBeSent(typedId, redirectUrl, baseTime);
    dispatchRequestWillBeSent(
        typedId,
        redirectedUrl,
        baseTime + 1,
        buildResponsePayload(redirectUrl, 302, 'Found', {Location: redirectedUrl}, 0),
    );
    dispatchResponseAndFinish(typedId, redirectedUrl, baseTime + 2);
  }

  async function getHarEntries(): Promise<Array<HAR.Log.EntryDTO&Chrome.DevTools.Request>> {
    const harLog = await new Promise<TestHARLog>(resolve => {
      context.chrome.devtools!.network.getHAR(har => resolve(har as unknown as TestHARLog));
    });
    return harLog.entries as unknown as Array<HAR.Log.EntryDTO&Chrome.DevTools.Request>;
  }

  beforeEach(() => {
    target = getBackend(context).createTarget();
    target.setInspectedURL(urlString`${pageUrl}`);
  });

  it('returns null content without requesting body for redirected requests', async () => {
    const responseBodyCalls: string[] = [];
    getBackend(context).cdpConnection.setSuccessHandler('Network.getResponseBody', params => {
      responseBodyCalls.push(params.requestId);
      return {body: 'Request Method: GET<br>\n', base64Encoded: false};
    });

    dispatchRedirectChain('req-redirect-1', 10);

    const entries = await getHarEntries();
    assert.lengthOf(entries, 2);
    const redirectEntry = entries.find(entry => /redirect-methods-result\.php\?status=302$/.test(entry.request.url));
    assert.exists(redirectEntry);
    const redirectedEntry =
        entries.find(entry => /redirect-methods-result\.php\?redirected=true$/.test(entry.request.url));
    assert.exists(redirectedEntry);

    const callbackResult = await new Promise<[string | null, string]>(resolve => {
      redirectEntry.getContent((content, encoding) => resolve([content, encoding]));
    });
    const promiseResult: unknown = await redirectEntry.getContent();
    assert.isEmpty(responseBodyCalls);
    assert.deepEqual(callbackResult, [null, '']);
    assert.deepEqual(promiseResult, {content: null, encoding: ''});

    assert.deepEqual(await redirectedEntry.getContent(), {content: 'Request Method: GET<br>\n', encoding: ''});
    assert.deepEqual(responseBodyCalls, ['req-redirect-1']);
  });

  it('delivers onRequestFinished for both redirect response and destination URLs', async () => {
    const finishedRequests: Array<HAR.Log.EntryDTO&Chrome.DevTools.Request> = [];
    const listener = (request: Chrome.DevTools.Request) => {
      finishedRequests.push(request as unknown as HAR.Log.EntryDTO & Chrome.DevTools.Request);
    };
    context.chrome.devtools!.network.onRequestFinished.addListener(listener);
    await waitForFunction(() => PanelCommon.ExtensionServer.ExtensionServer.instance().hasSubscribers(
                              Extensions.ExtensionAPI.PrivateAPI.Events.NetworkRequestFinished));

    try {
      dispatchRedirectChain('req-redirect-finished', 20);
      await waitForFunction(() => finishedRequests.length === 2);
    } finally {
      context.chrome.devtools!.network.onRequestFinished.removeListener(listener);
    }

    assert.deepEqual(
        finishedRequests.map(entry => ({
                               url: entry.request.url,
                               status: entry.response.status,
                               redirectURL: entry.response.redirectURL,
                             })),
        [
          {url: redirectUrl, status: 302, redirectURL: redirectedUrl},
          {url: redirectedUrl, status: 200, redirectURL: ''},
        ],
    );
  });

  it('includes the page and both hops of repeated redirects in getHAR', async () => {
    dispatchCompletedRequest('req-page', pageUrl, 1);
    dispatchRedirectChain('req-redirect-1', 10);
    dispatchRedirectChain('req-redirect-2', 20);

    const entries = await getHarEntries();
    assert.lengthOf(entries, 5);
    const sortedUrls = entries.map(entry => entry.request.url).sort();
    assert.deepEqual(sortedUrls, [
      pageUrl,
      redirectedUrl,
      redirectedUrl,
      redirectUrl,
      redirectUrl,
    ]);

    const redirectEntries = entries.filter(entry => entry.request.url === redirectUrl);
    for (const entry of redirectEntries) {
      assert.strictEqual(entry.response.status, 302);
      assert.strictEqual(entry.response.redirectURL, redirectedUrl);
      assert.notProperty(entry, '_requestId');
    }
  });
});

describe('inspectedWindow.eval execution context across navigation', () => {
  const context = setupDevtoolsExtensionHooks();
  const initialUrl = urlString`http://devtools.a.test:8000/devtools/resources/empty.html`;
  const errorMessage = 'uniqueContextId not found';
  const expectedProtocolError = {
    code: 'E_PROTOCOLERROR',
    description: 'Inspector protocol error: %s',
    details: [errorMessage],
    isError: true,
  };

  expectConsoleLogs({
    error: [
      `Request Runtime.evaluate failed. ${JSON.stringify({code: -32602, message: errorMessage})}`,
      errorMessage,
      `Extension server error: Inspector protocol error: ${errorMessage}`,
    ],
  });

  it('returns E_PROTOCOLERROR instead of evaluating in the new context when navigation invalidates uniqueContextId',
     async () => {
       const backend = getBackend(context);
       const target = backend.createTarget({type: SDK.Target.Type.FRAME});
       const frame = getMainFrame(target, {url: initialUrl});
       target.setInspectedURL(initialUrl);

       const runtimeModel = target.model(SDK.RuntimeModel.RuntimeModel);
       assert.exists(runtimeModel);

       backend.cdpConnection.dispatchEvent(
           'Runtime.executionContextCreated',
           {
             context: {
               id: 1 as Protocol.Runtime.ExecutionContextId,
               origin: 'http://devtools.a.test:8000',
               name: '',
               uniqueId: 'initial-context-a',
               auxData: {frameId: frame.id, isDefault: true},
             },
           },
           target.sessionId,
       );

       let resolveEvaluateStarted = () => {};
       const evaluateStarted = new Promise<void>(resolve => {
         resolveEvaluateStarted = resolve;
       });
       interface EvaluateErrorResponse {
         error: {code: number, message: string};
       }
       let resolveEvaluateFinished: (response: EvaluateErrorResponse) => void = () => {};
       const evaluateFinished = new Promise<EvaluateErrorResponse>(resolve => {
         resolveEvaluateFinished = resolve;
       });

       const evaluatedCalls: Array<{
         expression: string,
         uniqueContextId: string | undefined,
         contextId: Protocol.Runtime.ExecutionContextId | undefined,
         returnByValue: boolean | undefined,
         includeCommandLineAPI: boolean | undefined,
       }> = [];
       backend.cdpConnection.setHandler('Runtime.evaluate', params => {
         evaluatedCalls.push({
           expression: params.expression,
           uniqueContextId: params.uniqueContextId,
           contextId: params.contextId,
           returnByValue: params.returnByValue,
           includeCommandLineAPI: params.includeCommandLineAPI,
         });
         resolveEvaluateStarted();
         return evaluateFinished;
       });

       const errorSpy = sinon.spy(console, 'error');
       const evalPromise = new Promise<{value: unknown, isException: unknown}>(resolve => {
         context.chrome.devtools!.inspectedWindow.eval('location.href',
                                                       (value, isException) => resolve({value, isException}));
       });

       await evaluateStarted;

       // Replace the execution context across origins while Runtime.evaluate is in flight, reusing numeric id 1.
       const destroyedUniqueIds: string[] = [];
       const onContextDestroyed = (event: {data: SDK.RuntimeModel.ExecutionContext}): void => {
         destroyedUniqueIds.push(event.data.uniqueId);
       };
       runtimeModel.addEventListener(SDK.RuntimeModel.Events.ExecutionContextDestroyed, onContextDestroyed);
       backend.cdpConnection.dispatchEvent('Runtime.executionContextsCleared', undefined, target.sessionId);
       runtimeModel.removeEventListener(SDK.RuntimeModel.Events.ExecutionContextDestroyed, onContextDestroyed);
       assert.deepEqual(destroyedUniqueIds, ['initial-context-a']);
       assert.isEmpty(runtimeModel.executionContexts());
       backend.cdpConnection.dispatchEvent(
           'Runtime.executionContextCreated',
           {
             context: {
               id: 1 as Protocol.Runtime.ExecutionContextId,
               origin: 'http://devtools.b.test:8000',
               name: '',
               uniqueId: 'navigated-context-b',
               auxData: {frameId: frame.id, isDefault: true},
             },
           },
           target.sessionId,
       );
       assert.deepEqual(runtimeModel.executionContexts().map(ctx => ctx.uniqueId), ['navigated-context-b']);

       resolveEvaluateFinished({error: {code: -32602, message: errorMessage}});
       const result = await evalPromise;

       assert.deepEqual(evaluatedCalls, [{
                          expression: 'location.href',
                          uniqueContextId: 'initial-context-a',
                          contextId: undefined,
                          returnByValue: true,
                          includeCommandLineAPI: true,
                        }]);
       assert.deepEqual(result, {
         value: undefined,
         isException: expectedProtocolError,
       });
       assert.deepEqual(errorSpy.args, [
         [`Request Runtime.evaluate failed. ${JSON.stringify({code: -32602, message: errorMessage})}`],
         [errorMessage],
         [`Extension server error: Inspector protocol error: ${errorMessage}`],
       ]);
     });
});

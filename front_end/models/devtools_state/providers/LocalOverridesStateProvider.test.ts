// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../../core/common/common.js';
import * as Platform from '../../../core/platform/platform.js';
import {setupLocaleHooks} from '../../../testing/LocaleHelpers.js';
import {MockCDPConnection} from '../../../testing/MockCDPConnection.js';
import {setupRuntimeHooks} from '../../../testing/RuntimeHelpers.js';
import {TestUniverse} from '../../../testing/TestUniverse.js';
import {createFileSystemUISourceCode} from '../../../testing/UISourceCodeHelpers.js';
import * as Persistence from '../../persistence/persistence.js';
import * as Workspace from '../../workspace/workspace.js';
import * as DevToolsState from '../devtools_state.js';

const {urlString} = Platform.DevToolsPath;

describe('LocalOverridesStateProvider', () => {
  setupLocaleHooks();
  setupRuntimeHooks();

  let universe: TestUniverse;

  beforeEach(() => {
    universe = new TestUniverse();
  });

  afterEach(() => {
    Common.Revealer.RevealerRegistry.removeInstance();
    universe.dispose();
  });

  function createProvider(): DevToolsState.LocalOverridesStateProvider.LocalOverridesStateProvider {
    return new DevToolsState.LocalOverridesStateProvider.LocalOverridesStateProvider(
        universe.networkPersistenceManager,
        universe.workspace,
        universe.targetManager,
        universe.settings,
    );
  }

  async function enableOverridesWithFile(
      filePath = 'www.google.com/index.html',
      targetUrl = urlString`https://www.google.com/`,
  ) {
    const connection = new MockCDPConnection();
    connection.setSuccessHandler('Fetch.enable', () => ({}));
    connection.setSuccessHandler('Fetch.disable', () => ({}));
    const target = universe.createTarget({connection, url: targetUrl});
    target.setInspectedURL(targetUrl);
    const manager = universe.networkPersistenceManager;
    const enabledSetting = universe.settings.resolve(
        Persistence.NetworkPersistenceManager.persistenceNetworkOverridesEnabledSettingDescriptor);
    enabledSetting.set(true);
    const projectChanged = manager.once(Persistence.NetworkPersistenceManager.Events.PROJECT_CHANGED);
    const {project, uiSourceCode} = createFileSystemUISourceCode({
      url: urlString`file:///path/to/devtools-overrides/${filePath}`,
      mimeType: 'text/html',
      fileSystemPath: 'file:///path/to/devtools-overrides',
      type: Persistence.PlatformFileSystem.PlatformFileSystemType.OVERRIDES,
      universe,
    });
    await projectChanged;
    return {target, manager, enabledSetting, project, uiSourceCode};
  }

  it('lists override files matching the current domain', async () => {
    const provider = createProvider();
    assert.deepEqual(provider.allStates(), [
      {kind: DevToolsState.State.StateKind.LOCAL_OVERRIDES, value: [], isDefault: true},
    ]);

    const {project} = await enableOverridesWithFile();
    project.addUISourceCode(
        project.createUISourceCode(urlString`file:///path/to/devtools-overrides/other.example.com/app.js`,
                                   Common.ResourceType.resourceTypes.Script));

    assert.deepEqual(provider.allStates(), [{
                       kind: DevToolsState.State.StateKind.LOCAL_OVERRIDES,
                       value: ['devtools-overrides/www.google.com/index.html'],
                       isDefault: false,
                     }]);
  });

  it('reports default state when overrides exist only for another domain', async () => {
    const provider = createProvider();
    await enableOverridesWithFile('other.example.com/index.html', urlString`https://www.google.com/`);

    assert.deepEqual(provider.allStates(), [
      {kind: DevToolsState.State.StateKind.LOCAL_OVERRIDES, value: [], isDefault: true},
    ]);
  });

  it('updates state when the inspected URL navigates to another domain', async () => {
    const provider = createProvider();
    const {target} = await enableOverridesWithFile('www.google.com/index.html', urlString`https://example.com/`);
    assert.isTrue(provider.allStates()[0].isDefault);

    const listener = sinon.spy();
    provider.addEventListener(DevToolsState.State.Events.STATE_CHANGED, listener);

    target.setInspectedURL(urlString`https://www.google.com/search`);

    sinon.assert.calledOnce(listener);
    assert.deepEqual(listener.firstCall.args[0].data, {
      kind: DevToolsState.State.StateKind.LOCAL_OVERRIDES,
      value: ['devtools-overrides/www.google.com/index.html'],
      isDefault: false,
    });
  });

  it('emits updated override files when files are added to the project', async () => {
    const provider = createProvider();
    const {project} = await enableOverridesWithFile();
    const listener = sinon.spy();
    provider.addEventListener(DevToolsState.State.Events.STATE_CHANGED, listener);

    const headersFile =
        project.createUISourceCode(urlString`file:///path/to/devtools-overrides/www.google.com/.headers`,
                                   Common.ResourceType.resourceTypes.Document);
    project.addUISourceCode(headersFile);

    sinon.assert.calledOnce(listener);
    assert.deepEqual(provider.allStates(), [{
                       kind: DevToolsState.State.StateKind.LOCAL_OVERRIDES,
                       value: [
                         'devtools-overrides/www.google.com/index.html',
                         'devtools-overrides/www.google.com/.headers',
                       ],
                       isDefault: false,
                     }]);
  });

  it('disables local overrides on reset', async () => {
    const provider = createProvider();
    const {enabledSetting} = await enableOverridesWithFile();

    const disabled = universe.networkPersistenceManager.once(
        Persistence.NetworkPersistenceManager.Events.LOCAL_OVERRIDES_PROJECT_UPDATED);
    provider.reset(DevToolsState.State.StateKind.LOCAL_OVERRIDES);
    await disabled;

    assert.isFalse(enabledSetting.get());
    assert.deepEqual(provider.allStates(), [
      {kind: DevToolsState.State.StateKind.LOCAL_OVERRIDES, value: [], isDefault: true},
    ]);
  });

  it('stops reporting override changes after dispose', async () => {
    const provider = createProvider();
    const {project} = await enableOverridesWithFile();
    const listener = sinon.spy();
    provider.addEventListener(DevToolsState.State.Events.STATE_CHANGED, listener);

    provider[Symbol.dispose]();
    project.addUISourceCode(
        project.createUISourceCode(urlString`file:///path/to/devtools-overrides/www.google.com/.headers`,
                                   Common.ResourceType.resourceTypes.Document));

    sinon.assert.notCalled(listener);
  });

  it('reveals NetworkPersistenceManager when no item is specified', async () => {
    const provider = createProvider();
    const {manager} = await enableOverridesWithFile();
    const revealManager = sinon.stub().resolves();
    Common.Revealer.registerRevealer({
      contextTypes() {
        return [Persistence.NetworkPersistenceManager.NetworkPersistenceManager];
      },
      async loadRevealer() {
        return {reveal: revealManager};
      },
    });

    await provider.reveal(DevToolsState.State.StateKind.LOCAL_OVERRIDES);
    await provider.reveal(DevToolsState.State.StateKind.CPU_THROTTLING);

    sinon.assert.calledOnceWithExactly(revealManager, manager, false);
  });

  it('reveals a matching override UISourceCode when item is specified', async () => {
    const provider = createProvider();
    const {uiSourceCode} = await enableOverridesWithFile();
    const revealFile = sinon.stub().resolves();
    Common.Revealer.registerRevealer({
      contextTypes() {
        return [Workspace.UISourceCode.UISourceCode];
      },
      async loadRevealer() {
        return {reveal: revealFile};
      },
    });

    await provider.reveal(DevToolsState.State.StateKind.LOCAL_OVERRIDES,
                          'devtools-overrides/www.google.com/index.html');

    sinon.assert.calledOnceWithExactly(revealFile, uiSourceCode, false);
  });
});

// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import * as Common from '../../core/common/common.js';
import * as Platform from '../../core/platform/platform.js';
import * as Bindings from '../../models/bindings/bindings.js';
import * as Persistence from '../../models/persistence/persistence.js';
import * as Workspace from '../../models/workspace/workspace.js';
import * as WorkspaceDiff from '../../models/workspace_diff/workspace_diff.js';
import {assertScreenshot, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {createViewFunctionStub} from '../../testing/ViewFunctionHelpers.js';

import * as Changes from './changes.js';

const {urlString} = Platform.DevToolsPath;

describe('ChangesSidebar', () => {
  setupLocaleHooks();
  const env = setupGlobalTestUniverseHooks();
  function getSourceCodes() {
    const resourceTypes = [
      Common.ResourceType.resourceTypes.SourceMapScript,
      Common.ResourceType.resourceTypes.Script,
      Common.ResourceType.resourceTypes.SourceMapStyleSheet,
      Common.ResourceType.resourceTypes.Stylesheet,
      Common.ResourceType.resourceTypes.Image,
      Common.ResourceType.resourceTypes.Font,
    ];

    const workspace = Workspace.Workspace.WorkspaceImpl.instance();
    const project = new Bindings.ContentProviderBasedProject.ContentProviderBasedProject(
        workspace, 'project', Workspace.Workspace.projectTypes.Network, 'project', false);
    const uiSourceCodes = resourceTypes.map(
        (type, index) =>
            new Workspace.UISourceCode.UISourceCode(project, urlString`http://example.com/uiSourceCode${index}`, type));
    uiSourceCodes.push(new Workspace.UISourceCode.UISourceCode(
        project, urlString`snippet:snippetSourceCode`, Common.ResourceType.resourceTypes.Script));

    for (const uiSourceCode of uiSourceCodes) {
      uiSourceCode.setWorkingCopy('copy');
      project.addUISourceCode(uiSourceCode);
    }

    return {uiSourceCodes, project};
  }

  it('shows source codes', async () => {
    const {uiSourceCodes} = getSourceCodes();
    uiSourceCodes.splice(2, 1);
    const container = document.createElement('div');
    renderElementIntoDOM(container, {includeCommonStyles: true});
    Changes.ChangesSidebar.DEFAULT_VIEW(
        {onSelect: () => {}, sourceCodes: new Set(uiSourceCodes), selectedSourceCode: null}, undefined, container);
    await assertScreenshot('changes/ChangesSidebar.png');
  });

  it('updates the source code selection', async () => {
    const {uiSourceCodes, project} = getSourceCodes();
    const workspace = project.workspace();
    void env.universe.debuggerWorkspaceBinding;
    void env.universe.networkPersistenceManager;
    const workspaceDiff = new WorkspaceDiff.WorkspaceDiff.WorkspaceDiffImpl(
        workspace,
        Persistence.Persistence.PersistenceImpl.instance(),
        Persistence.NetworkPersistenceManager.NetworkPersistenceManager.instance(),
        Common.Settings.Settings.instance(),
    );
    const viewFunction = createViewFunctionStub(Changes.ChangesSidebar.ChangesSidebar);
    const sidebar = new Changes.ChangesSidebar.ChangesSidebar(undefined, viewFunction);

    sidebar.workspaceDiff = workspaceDiff;
    const {onSelect} = await viewFunction.nextInput;

    assert.notExists(sidebar.selectedUISourceCode());
    onSelect(uiSourceCodes[3]);

    assert.strictEqual(sidebar.selectedUISourceCode(), uiSourceCodes[3]);

    project.removeUISourceCode(uiSourceCodes[3].url());
    project.removeUISourceCode(uiSourceCodes[5].url());
    assert.strictEqual(sidebar.selectedUISourceCode(), uiSourceCodes[2]);
  });

  it('selects source codes', async () => {
    const {uiSourceCodes} = getSourceCodes();
    const container = document.createElement('div');
    renderElementIntoDOM(container, {includeCommonStyles: true});
    uiSourceCodes.splice(5, 1);
    uiSourceCodes.splice(3, 1);
    Changes.ChangesSidebar.DEFAULT_VIEW({
      onSelect: () => {},
      sourceCodes: new Set(uiSourceCodes),
      selectedSourceCode: uiSourceCodes[2],
    },
                                        undefined, container);

    await assertScreenshot('changes/ChangesSidebar-selected.png');
  });
});

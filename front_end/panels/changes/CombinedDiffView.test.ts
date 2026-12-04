// Copyright 2025 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import '../../ui/components/icon_button/icon_button.js';

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';

import * as Common from '../../core/common/common.js';
import * as Platform from '../../core/platform/platform.js';
import * as SDK from '../../core/sdk/sdk.js';
import * as Bindings from '../../models/bindings/bindings.js';
import * as Persistence from '../../models/persistence/persistence.js';
import * as Workspace from '../../models/workspace/workspace.js';
import * as WorkspaceDiff from '../../models/workspace_diff/workspace_diff.js';
import {assertScreenshot, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {describeWithEnvironment} from '../../testing/EnvironmentHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {createContentProviderUISourceCode, createFileSystemUISourceCode} from '../../testing/UISourceCodeHelpers.js';
import {createViewFunctionStub} from '../../testing/ViewFunctionHelpers.js';
import * as Diff from '../../third_party/diff/diff.js';
import type * as DiffView from '../../ui/components/diff_view/diff_view.js';
import * as UI from '../../ui/legacy/legacy.js';
import * as Lit from '../../ui/lit/lit.js';

import * as Changes from './changes.js';

const {CombinedDiffView} = Changes;
const {html} = Lit;

const {urlString} = Platform.DevToolsPath;

const ORIGINAL_CONTENT = 'const data={original:true}';
const URL = urlString`file:///workspace/example.html`;

function createWorkspace(): Workspace.Workspace.WorkspaceImpl {
  return Workspace.Workspace.WorkspaceImpl.instance({forceNew: true});
}

function createWorkspaceDiff({workspace}: {workspace: Workspace.Workspace.WorkspaceImpl}):
    WorkspaceDiff.WorkspaceDiff.WorkspaceDiffImpl {
  const ignoreListManager = Workspace.IgnoreListManager.IgnoreListManager.instance({forceNew: true});
  Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance({
    forceNew: true,
    targetManager: SDK.TargetManager.TargetManager.instance(),
    resourceMapping:
        new Bindings.ResourceMapping.ResourceMapping(SDK.TargetManager.TargetManager.instance(), workspace),
    ignoreListManager,
    workspace,
  });
  Persistence.NetworkPersistenceManager.NetworkPersistenceManager.instance({forceNew: true, workspace});
  return new WorkspaceDiff.WorkspaceDiff.WorkspaceDiffImpl(
      workspace,
      Persistence.Persistence.PersistenceImpl.instance(),
      Persistence.NetworkPersistenceManager.NetworkPersistenceManager.instance(),
      Common.Settings.Settings.instance(),
  );
}

async function createCombinedDiffView({workspaceDiff}: {workspaceDiff: WorkspaceDiff.WorkspaceDiff.WorkspaceDiffImpl}) {
  const view = createViewFunctionStub(CombinedDiffView.CombinedDiffView);
  const widget = new CombinedDiffView.CombinedDiffView(undefined, view);
  widget.workspaceDiff = workspaceDiff;

  const container = document.createElement('div');
  renderElementIntoDOM(container);
  widget.markAsRoot();
  widget.show(container);
  await view.nextInput;

  return {widget, view};
}

describeWithEnvironment('CombinedDiffView', () => {
  let workspaceDiff: WorkspaceDiff.WorkspaceDiff.WorkspaceDiffImpl;
  let uiSourceCode: Workspace.UISourceCode.UISourceCode;
  beforeEach(() => {
    const workspace = createWorkspace();
    workspaceDiff = createWorkspaceDiff({workspace});
    ({uiSourceCode} = createFileSystemUISourceCode({
       url: URL,
       content: ORIGINAL_CONTENT,
       mimeType: 'text/javascript',
       fileSystemPath: 'file:///workspace',
     }));
  });

  it('should render modified UISourceCode from a workspaceDiff on initial render', async () => {
    uiSourceCode.setWorkingCopy('const data={original:false}');
    const {view} = await createCombinedDiffView({workspaceDiff});

    assert.lengthOf(view.input.singleDiffViewInputs, 1);
  });

  it('should render newly modified UISourceCode from a workspaceDiff', async () => {
    const {view} = await createCombinedDiffView({workspaceDiff});
    assert.lengthOf(view.input.singleDiffViewInputs, 0);

    uiSourceCode.setWorkingCopy('const data={original:false}');

    assert.lengthOf((await view.nextInput).singleDiffViewInputs, 1);
  });

  it('should re-render modified UISourceCode from a workspaceDiff', async () => {
    uiSourceCode.setWorkingCopy('const data={original:false}');
    const {view} = await createCombinedDiffView({workspaceDiff});
    assert.lengthOf(view.input.singleDiffViewInputs, 1);

    uiSourceCode.setWorkingCopy('const data={modified:true}');
    await view.nextInput;
  });

  describe('file name', () => {
    it('should render workspace relative name with workspace name prefix if the UISourceCode is coming from a workspace',
       async () => {
         createFileSystemUISourceCode({
           url: URL,
           content: ORIGINAL_CONTENT,
           autoMapping: true,
           mimeType: 'text/javascript',
           fileSystemPath: 'file:///workspace',
         });
         const {uiSourceCode: contentProviderUiSourceCode} = createContentProviderUISourceCode({
           url: URL,
           content: ORIGINAL_CONTENT,
           projectType: Workspace.Workspace.projectTypes.Network,
           mimeType: 'text/javascript',
         });
         const {view} = await createCombinedDiffView({workspaceDiff});

         contentProviderUiSourceCode.setWorkingCopy('const data={original:false}');

         assert.strictEqual((await view.nextInput).singleDiffViewInputs[0].fileName, '*workspace/example.html');
       });

    it('should render full display name if the UISourceCode is not coming from a workspace', async () => {
      const {uiSourceCode} = createContentProviderUISourceCode({
        url: urlString`file:///tmp/non-mapped.html`,
        content: ORIGINAL_CONTENT,
        projectType: Workspace.Workspace.projectTypes.Network,
        mimeType: 'text/javascript',
      });
      const {view} = await createCombinedDiffView({workspaceDiff});

      uiSourceCode.setWorkingCopy('const data={original:false}');

      assert.strictEqual((await view.nextInput).singleDiffViewInputs[0].fileName, '*/tmp/non-mapped.html');
    });
  });

  describe('ignoredUrl', () => {
    it('should ignore files in ignoredFileNames', async () => {
      const {uiSourceCode} = createFileSystemUISourceCode({
        url: urlString`inspector:///inspector-stylesheet`,
        content: ORIGINAL_CONTENT,
        autoMapping: true,
        mimeType: 'text/css',
        fileSystemPath: '',
      });
      const {widget, view} = await createCombinedDiffView({workspaceDiff});
      widget.ignoredUrls = ['inspector://'];
      uiSourceCode.setWorkingCopy('const data={original:false}');

      const input = await view.nextInput;

      assert.deepEqual(input.singleDiffViewInputs, []);
    });
  });
});

describe('CombinedDiffView.DEFAULT_VIEW', () => {
  setupLocaleHooks();

  let target!: HTMLElement;

  beforeEach(() => {
    const widget = renderElementIntoDOM(new UI.Widget.VBox(), {
      includeCommonStyles: true,
      width: 600,
      height: 400,
    });
    target = widget.contentElement;
  });

  function createFileIcon(contentType: string, hasDotBadge: boolean): Lit.TemplateResult {
    // clang-format off
    return html`<devtools-file-source-icon
        class="icon"
        name="document"
        .data=${{
          contentType,
          hasDotBadge,
          isDotPurple: false,
          iconType: 'document',
        }}></devtools-file-source-icon>`;
    // clang-format on
  }

  it('renders diffs with selected and copied states', async () => {
    const jsDiff = Diff.Diff.DiffWrapper.lineDiff(
        ['const a = 1;', 'const b = 2;'],
        ['const a = 1;', 'const b = 3;'],
    );
    const cssDiff = Diff.Diff.DiffWrapper.lineDiff(
        ['.box { color: red; }'],
        ['.box { color: blue; }'],
    );
    Changes.CombinedDiffView.DEFAULT_VIEW(
        {
          singleDiffViewInputs: [
            {
              diff: jsDiff,
              fileName: '*workspace/example.js',
              fileUrl: 'file:///workspace/example.js',
              mimeType: 'text/javascript',
              icon: createFileIcon(Common.ResourceType.resourceTypes.Script.name(), true),
              copied: true,
              selectedFileUrl: 'file:///workspace/example.js',
              onCopy: () => {},
              onFileNameClick: () => {},
            },
            {
              diff: cssDiff,
              fileName: 'styles.css',
              fileUrl: 'file:///workspace/styles.css',
              mimeType: 'text/css',
              icon: createFileIcon(Common.ResourceType.resourceTypes.Stylesheet.name(), false),
              copied: false,
              selectedFileUrl: 'file:///workspace/example.js',
              onCopy: () => {},
              onFileNameClick: () => {},
            },
          ],
        },
        {},
        target,
    );
    await Promise.all(
        Array.from(target.querySelectorAll<DiffView.DiffView.DiffView>('devtools-diff-view')).map(el => el.loaded));
    await UI.Widget.Widget.allUpdatesComplete;
    await assertScreenshot('changes/combined_diff_view.png');
  });
});

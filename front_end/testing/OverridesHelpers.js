// Copyright 2022 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import * as Common from '../core/common/common.js';
import * as Platform from '../core/platform/platform.js';
import * as SDK from '../core/sdk/sdk.js';
import * as TextUtils from '../core/text_utils/text_utils.js';
import * as Bindings from '../models/bindings/bindings.js';
import * as Breakpoints from '../models/breakpoints/breakpoints.js';
import * as Persistence from '../models/persistence/persistence.js';
import * as Workspace from '../models/workspace/workspace.js';
const { urlString } = Platform.DevToolsPath;
export function setUpEnvironment() {
    const workspace = Workspace.Workspace.WorkspaceImpl.instance();
    const targetManager = SDK.TargetManager.TargetManager.instance();
    const resourceMapping = new Bindings.ResourceMapping.ResourceMapping(targetManager, workspace);
    const debuggerWorkspaceBinding = Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.instance({
        forceNew: true,
        resourceMapping,
        targetManager,
        workspace,
        ignoreListManager: Workspace.IgnoreListManager.IgnoreListManager.instance({ forceNew: true }),
    });
    Breakpoints.BreakpointManager.BreakpointManager.removeInstance();
    Persistence.Persistence.PersistenceImpl.removeInstance();
    const networkPersistenceManager = Persistence.NetworkPersistenceManager.NetworkPersistenceManager.instance({ forceNew: true, workspace });
    return { networkPersistenceManager, workspace, debuggerWorkspaceBinding };
}
export function tearDownEnvironment() {
    Persistence.NetworkPersistenceManager.NetworkPersistenceManager.removeInstance();
    Persistence.IsolatedFileSystemManager.IsolatedFileSystemManager.removeInstance();
    Persistence.Persistence.PersistenceImpl.removeInstance();
    Breakpoints.BreakpointManager.BreakpointManager.removeInstance();
    Bindings.DebuggerWorkspaceBinding.DebuggerWorkspaceBinding.removeInstance();
    Workspace.IgnoreListManager.IgnoreListManager.removeInstance();
}
export async function createWorkspaceProject(baseUrl, files) {
    const { networkPersistenceManager } = setUpEnvironment();
    const fileSystem = {
        fileSystemPath: () => baseUrl,
        fileSystemBaseURL: urlString `${baseUrl}/`,
        type: () => Workspace.Workspace.projectTypes.FileSystem,
        fileSystem: () => ({
            supportsAutomapping: () => false,
        }),
    };
    const uiSourceCodes = new Map();
    const mockProject = Object.assign(Object.create(Persistence.FileSystemWorkspaceBinding.FileSystem.prototype), {
        uiSourceCodes: () => Array.from(uiSourceCodes.values()),
        id: () => baseUrl,
        fileSystemPath: () => baseUrl,
        uiSourceCodeForURL: (url) => {
            return uiSourceCodes.get(url) || null;
        },
        type: () => Workspace.Workspace.projectTypes.FileSystem,
        initialGitFolders: () => [],
        fileSystem: () => ({
            type: () => 'filesystem',
        }),
        fileSystemBaseURL: urlString `${baseUrl}/`,
        createFile: () => Promise.resolve(null),
    });
    await networkPersistenceManager.setProject(mockProject);
    for (const file of files) {
        const initialEncodedPath = file.path.concat(file.name);
        const encodedPathParts = Persistence.NetworkPersistenceManager.NetworkPersistenceManager.encodeEncodedPathToLocalPathParts(initialEncodedPath);
        const rawPath = Common.ParsedURL.ParsedURL.join(encodedPathParts, '/');
        const encodedPath = Common.ParsedURL.ParsedURL.rawPathToEncodedPathString(rawPath);
        const fileUrl = Common.ParsedURL.ParsedURL.concatenate(baseUrl, '/', encodedPath);
        uiSourceCodes.set(fileUrl, {
            requestContentData: () => Promise.resolve(new TextUtils.ContentData.ContentData(file.content, /* isBase64=*/ false, 'text/plain')),
            url: () => fileUrl,
            project: () => {
                return { ...fileSystem, requestFileBlob: () => new Blob([file.content]) };
            },
            name: () => file.name,
            setWorkingCopy: () => { },
            commitWorkingCopy: () => { },
            forceLoadOnCheckContent: () => { },
            addEventListener: () => ({}),
            removeEventListener: () => { },
            isDirty: () => false,
            hasCommits: () => false,
            content: () => file.content,
        });
    }
    await networkPersistenceManager.setProject(mockProject);
    const workspace = Workspace.Workspace.WorkspaceImpl.instance();
    workspace.addProject(mockProject);
    return networkPersistenceManager;
}
//# sourceMappingURL=OverridesHelpers.js.map
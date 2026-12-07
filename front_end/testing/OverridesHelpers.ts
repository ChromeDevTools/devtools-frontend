// Copyright 2022 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as Common from '../core/common/common.js';
import * as Platform from '../core/platform/platform.js';
import * as TextUtils from '../core/text_utils/text_utils.js';
import * as Persistence from '../models/persistence/persistence.js';
import * as Workspace from '../models/workspace/workspace.js';

const {urlString} = Platform.DevToolsPath;

export async function createWorkspaceProject(
    baseUrl: Platform.DevToolsPath.UrlString, files: Array<{path: string, content: string, name: string}>): Promise<Persistence.NetworkPersistenceManager.NetworkPersistenceManager> {
  const networkPersistenceManager = Persistence.NetworkPersistenceManager.NetworkPersistenceManager.instance();
  const fileSystem: Partial<Persistence.FileSystemWorkspaceBinding.FileSystem> = {
    fileSystemPath: () => baseUrl,
    fileSystemBaseURL: urlString`${baseUrl}/`,
    type: () => Workspace.Workspace.projectTypes.FileSystem,
    fileSystem: () => ({
      supportsAutomapping: () => false,
    } as unknown as Persistence.PlatformFileSystem.PlatformFileSystem),
  };

  const uiSourceCodes = new Map<string, Workspace.UISourceCode.UISourceCode>();

  const mockProject: Partial<Persistence.FileSystemWorkspaceBinding.FileSystem> =
      Object.assign(Object.create(Persistence.FileSystemWorkspaceBinding.FileSystem.prototype), {
        uiSourceCodes: () => Array.from(uiSourceCodes.values()),
        id: () => baseUrl,
        fileSystemPath: () => baseUrl,
        uiSourceCodeForURL: (url: string) => {
          return uiSourceCodes.get(url) || null;
        },
        type: () => Workspace.Workspace.projectTypes.FileSystem,
        initialGitFolders: () => [],
        fileSystem: () => ({
          type: () => 'filesystem',
        } as unknown as Persistence.PlatformFileSystem.PlatformFileSystem),
        fileSystemBaseURL: urlString`${baseUrl}/`,
        createFile: () => Promise.resolve(null),
      });
  await networkPersistenceManager.setProject(mockProject as Workspace.Workspace.Project);

  for (const file of files) {
    const initialEncodedPath = file.path.concat(file.name) as Platform.DevToolsPath.EncodedPathString;
    const encodedPathParts =
        Persistence.NetworkPersistenceManager.NetworkPersistenceManager.encodeEncodedPathToLocalPathParts(
            initialEncodedPath);
    const rawPath = Common.ParsedURL.ParsedURL.join(encodedPathParts as Platform.DevToolsPath.RawPathString[], '/');
    const encodedPath = Common.ParsedURL.ParsedURL.rawPathToEncodedPathString(rawPath);
    const fileUrl = Common.ParsedURL.ParsedURL.concatenate(baseUrl, '/', encodedPath);

    uiSourceCodes.set(fileUrl, {
      requestContentData: () =>
          Promise.resolve(new TextUtils.ContentData.ContentData(file.content, /* isBase64=*/ false, 'text/plain')),
      url: () => fileUrl,
      project: () => {
        return {...fileSystem, requestFileBlob: () => new Blob([file.content])};
      },
      name: () => file.name,
      setWorkingCopy: () => {},
      commitWorkingCopy: () => {},
      forceLoadOnCheckContent: () => {},
      addEventListener: () => ({} as Common.EventTarget.EventDescriptor),
      removeEventListener: () => {},
      isDirty: () => false,
      hasCommits: () => false,
      content: () => file.content,
    } as unknown as Workspace.UISourceCode.UISourceCode);
  }

  await networkPersistenceManager.setProject(mockProject as Workspace.Workspace.Project);
  const workspace = Workspace.Workspace.WorkspaceImpl.instance();
  workspace.addProject(mockProject as Workspace.Workspace.Project);
  return networkPersistenceManager;
}

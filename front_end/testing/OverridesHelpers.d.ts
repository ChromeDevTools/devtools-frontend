import * as Platform from '../core/platform/platform.js';
import * as Persistence from '../models/persistence/persistence.js';
export declare function createWorkspaceProject(baseUrl: Platform.DevToolsPath.UrlString, files: Array<{
    path: string;
    content: string;
    name: string;
}>): Promise<Persistence.NetworkPersistenceManager.NetworkPersistenceManager>;

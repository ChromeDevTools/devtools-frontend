import * as Common from '../../../core/common/common.js';
import * as SDK from '../../../core/sdk/sdk.js';
import * as Persistence from '../../persistence/persistence.js';
import * as Workspace from '../../workspace/workspace.js';
import { type EventTypes, type State, StateKind, type StateProvider } from '../State.js';
/**
 * Lists active local overrides for the current domain, reveals or disables them, and reports changes.
 */
export declare class LocalOverridesStateProvider extends Common.ObjectWrapper.ObjectWrapper<EventTypes> implements StateProvider, SDK.TargetManager.Observer {
    #private;
    constructor(networkPersistenceManager: Persistence.NetworkPersistenceManager.NetworkPersistenceManager, workspace: Workspace.Workspace.WorkspaceImpl, targetManager: SDK.TargetManager.TargetManager, settings: Common.Settings.Settings);
    targetAdded(target: SDK.Target.Target): void;
    targetRemoved(): void;
    allStates(): State[];
    reveal(kind: StateKind, item?: string): Promise<void>;
    reset(kind: StateKind): void;
    [Symbol.dispose](): void;
}

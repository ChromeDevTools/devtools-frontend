// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import * as Common from '../../../core/common/common.js';
import * as SDK from '../../../core/sdk/sdk.js';
import * as Persistence from '../../persistence/persistence.js';
import * as Workspace from '../../workspace/workspace.js';
/**
 * Lists active local overrides for the current domain, reveals or disables them, and reports changes.
 */
export class LocalOverridesStateProvider extends Common.ObjectWrapper.ObjectWrapper {
    #networkPersistenceManager;
    #targetManager;
    #overridesEnabledSetting;
    #eventListeners;
    constructor(networkPersistenceManager, workspace, targetManager, settings) {
        super();
        this.#networkPersistenceManager = networkPersistenceManager;
        this.#targetManager = targetManager;
        this.#overridesEnabledSetting =
            settings.resolve(Persistence.NetworkPersistenceManager.persistenceNetworkOverridesEnabledSettingDescriptor);
        // Track every source that can change the active override files for the current domain:
        // - Target lifecycle (`observeTargets`) for when the main page connects, disconnects, or swaps.
        // - `PROJECT_CHANGED` and `LOCAL_OVERRIDES_PROJECT_UPDATED` for folder selection and enable/disable toggles.
        // - `INSPECTED_URL_CHANGED` for navigations to a different domain.
        // - Workspace `UISourceCode*` events because `NetworkPersistenceManager` does not emit when files in the
        //   overrides folder are added, removed, or renamed.
        this.#targetManager.observeTargets(this);
        this.#eventListeners = [
            this.#networkPersistenceManager.addEventListener("ProjectChanged" /* Persistence.NetworkPersistenceManager.Events.PROJECT_CHANGED */, this.#dispatchChanged, this),
            this.#networkPersistenceManager.addEventListener("LocalOverridesProjectUpdated" /* Persistence.NetworkPersistenceManager.Events.LOCAL_OVERRIDES_PROJECT_UPDATED */, this.#dispatchChanged, this),
            this.#targetManager.addEventListener("InspectedURLChanged" /* SDK.TargetManager.Events.INSPECTED_URL_CHANGED */, event => {
                if (event.data === this.#targetManager.primaryPageTarget()) {
                    this.#dispatchChanged();
                }
            }),
            workspace.addEventListener(Workspace.Workspace.Events.UISourceCodeAdded, event => this.#onProjectFileChanged(event.data)),
            workspace.addEventListener(Workspace.Workspace.Events.UISourceCodeRemoved, event => this.#onProjectFileChanged(event.data)),
            workspace.addEventListener(Workspace.Workspace.Events.UISourceCodeRenamed, event => this.#onProjectFileChanged(event.data.uiSourceCode)),
        ];
    }
    targetAdded(target) {
        if (target === this.#targetManager.primaryPageTarget()) {
            this.#dispatchChanged();
        }
    }
    targetRemoved() {
        this.#dispatchChanged();
    }
    #onProjectFileChanged(uiSourceCode) {
        if (uiSourceCode.project() === this.#networkPersistenceManager.project()) {
            this.#dispatchChanged();
        }
    }
    #dispatchChanged() {
        this.dispatchEventToListeners("StateChanged" /* Events.STATE_CHANGED */, this.#toState());
    }
    allStates() {
        return [this.#toState()];
    }
    async reveal(kind, item) {
        if (kind !== "local-overrides" /* StateKind.LOCAL_OVERRIDES */) {
            return;
        }
        if (item === undefined) {
            return await Common.Revealer.reveal(this.#networkPersistenceManager);
        }
        for (const uiSourceCode of this.#networkPersistenceManager.project()?.uiSourceCodes() ?? []) {
            if (uiSourceCode.fullDisplayName() === item) {
                return await Common.Revealer.reveal(uiSourceCode);
            }
        }
    }
    reset(kind) {
        if (kind === "local-overrides" /* StateKind.LOCAL_OVERRIDES */ && this.#overridesEnabledSetting.get()) {
            this.#overridesEnabledSetting.set(false);
        }
    }
    #toState() {
        const result = {
            kind: "local-overrides" /* StateKind.LOCAL_OVERRIDES */,
            value: [],
            isDefault: true,
        };
        if (!this.#networkPersistenceManager.active()) {
            return result;
        }
        const inspectedURL = this.#targetManager.primaryPageTarget()?.inspectedURL();
        if (!inspectedURL ||
            Persistence.NetworkPersistenceManager.NetworkPersistenceManager.isForbiddenNetworkUrl(inspectedURL)) {
            return result;
        }
        const currentDomain = Common.ParsedURL.ParsedURL.fromString(inspectedURL)?.domain();
        if (!currentDomain) {
            return result;
        }
        for (const uiSourceCode of this.#networkPersistenceManager.project()?.uiSourceCodes() ?? []) {
            const sameDomain = this.#networkPersistenceManager.hostForOverrideFile(uiSourceCode) === currentDomain;
            const relativePath = Persistence.FileSystemWorkspaceBinding.FileSystemWorkspaceBinding.relativePath(uiSourceCode);
            // A root `.headers` file applies to all domains. Length 1 excludes files inside a `.headers/` subfolder.
            const globalHeaders = relativePath.length === 1 && relativePath[0] === Persistence.NetworkPersistenceManager.HEADERS_FILENAME;
            if (sameDomain || globalHeaders) {
                result.value.push(uiSourceCode.fullDisplayName());
            }
        }
        return { ...result, isDefault: result.value.length === 0 };
    }
    dispose() {
        this.#targetManager.unobserveTargets(this);
        Common.EventTarget.removeEventListeners(this.#eventListeners);
    }
}
//# sourceMappingURL=LocalOverridesStateProvider.js.map
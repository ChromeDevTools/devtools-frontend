// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.
import * as Common from '../../../core/common/common.js';
import * as SDK from '../../../core/sdk/sdk.js';
function networkThrottlingState(networkManager) {
    const isDefault = !networkManager.isThrottling();
    const { title } = networkManager.networkConditions();
    return {
        kind: "network-throttling" /* StateKind.NETWORK_THROTTLING */,
        value: isDefault ? '' : (typeof title === 'function' ? title() : title),
        isDefault,
    };
}
function resetNetworkThrottling(networkManager) {
    if (networkManager.networkConditions() !== SDK.NetworkManager.NoThrottlingConditions) {
        networkManager.setNetworkConditions(SDK.NetworkManager.NoThrottlingConditions);
    }
}
function userAgentState(networkManager) {
    const userAgent = networkManager.customUserAgent();
    return {
        kind: "user-agent" /* StateKind.USER_AGENT */,
        value: userAgent,
        isDefault: userAgent === '',
    };
}
function resetUserAgent(networkManager) {
    if (networkManager.customUserAgentEnabled()) {
        networkManager.setCustomUserAgentEnabled(false);
    }
}
const NETWORK_STATES = new Map([
    [
        "network-throttling" /* StateKind.NETWORK_THROTTLING */,
        {
            event: "ConditionsChanged" /* SDK.NetworkManager.MultitargetNetworkManager.Events.CONDITIONS_CHANGED */,
            state: networkThrottlingState,
            reveal: () => Common.Revealer.reveal(new SDK.NetworkManager.RevealableNetworkThrottling()),
            reset: resetNetworkThrottling,
        },
    ],
    [
        "user-agent" /* StateKind.USER_AGENT */,
        {
            event: "CustomUserAgentChanged" /* SDK.NetworkManager.MultitargetNetworkManager.Events.CUSTOM_USER_AGENT_CHANGED */,
            state: userAgentState,
            reveal: () => Common.Revealer.reveal(new SDK.NetworkManager.RevealableCustomUserAgent()),
            reset: resetUserAgent,
        },
    ],
]);
/**
 * Owns access to `MultitargetNetworkManager` for `StateManager`: lists network state,
 * reveals it, resets it, and reports changes.
 */
export class NetworkStateProvider extends Common.ObjectWrapper.ObjectWrapper {
    #networkManager;
    #eventListeners;
    constructor(networkManager) {
        super();
        this.#networkManager = networkManager;
        this.#eventListeners = [...NETWORK_STATES.values()].map(entry => {
            let lastState = entry.state(this.#networkManager);
            return this.#networkManager.addEventListener(entry.event, () => {
                const state = entry.state(this.#networkManager);
                if (state.value === lastState.value && state.isDefault === lastState.isDefault) {
                    return;
                }
                lastState = state;
                this.dispatchEventToListeners("StateChanged" /* Events.STATE_CHANGED */, state);
            });
        });
    }
    allStates() {
        return [...NETWORK_STATES.values()].map(entry => entry.state(this.#networkManager));
    }
    async reveal(kind) {
        await NETWORK_STATES.get(kind)?.reveal();
    }
    reset(kind) {
        NETWORK_STATES.get(kind)?.reset(this.#networkManager);
    }
    dispose() {
        Common.EventTarget.removeEventListeners(this.#eventListeners);
    }
}
//# sourceMappingURL=NetworkStateProvider.js.map
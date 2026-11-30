// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import * as Common from '../../../core/common/common.js';
import * as SDK from '../../../core/sdk/sdk.js';
import {
  Events,
  type EventTypes,
  type State,
  StateKind,
  type StateProvider,
} from '../State.js';

function networkThrottlingState(networkManager: SDK.NetworkManager.MultitargetNetworkManager): State<string> {
  const isDefault = !networkManager.isThrottling();
  const {title} = networkManager.networkConditions();
  return {
    kind: StateKind.NETWORK_THROTTLING,
    value: isDefault ? '' : (typeof title === 'function' ? title() : title),
    isDefault,
  };
}

function resetNetworkThrottling(networkManager: SDK.NetworkManager.MultitargetNetworkManager): void {
  if (networkManager.networkConditions() !== SDK.NetworkManager.NoThrottlingConditions) {
    networkManager.setNetworkConditions(SDK.NetworkManager.NoThrottlingConditions);
  }
}

function userAgentState(networkManager: SDK.NetworkManager.MultitargetNetworkManager): State<string> {
  const userAgent = networkManager.customUserAgent();
  return {
    kind: StateKind.USER_AGENT,
    value: userAgent,
    isDefault: userAgent === '',
  };
}

function resetUserAgent(networkManager: SDK.NetworkManager.MultitargetNetworkManager): void {
  if (networkManager.customUserAgentEnabled()) {
    networkManager.setCustomUserAgentEnabled(false);
  }
}

type NetworkStateEvent = SDK.NetworkManager.MultitargetNetworkManager.Events.CONDITIONS_CHANGED|
                         SDK.NetworkManager.MultitargetNetworkManager.Events.CUSTOM_USER_AGENT_CHANGED;

interface NetworkStateEntry {
  readonly event: NetworkStateEvent;
  state(networkManager: SDK.NetworkManager.MultitargetNetworkManager): State<string>;
  reveal(): Promise<void>;
  reset(networkManager: SDK.NetworkManager.MultitargetNetworkManager): void;
}

const NETWORK_STATES = new Map<StateKind, NetworkStateEntry>([
  [
    StateKind.NETWORK_THROTTLING,
    {
      event: SDK.NetworkManager.MultitargetNetworkManager.Events.CONDITIONS_CHANGED,
      state: networkThrottlingState,
      reveal: () => Common.Revealer.reveal(new SDK.NetworkManager.RevealableNetworkThrottling()),
      reset: resetNetworkThrottling,
    },
  ],
  [
    StateKind.USER_AGENT,
    {
      event: SDK.NetworkManager.MultitargetNetworkManager.Events.CUSTOM_USER_AGENT_CHANGED,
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
export class NetworkStateProvider extends Common.ObjectWrapper.ObjectWrapper<EventTypes> implements StateProvider {
  readonly #networkManager: SDK.NetworkManager.MultitargetNetworkManager;
  readonly #eventListeners: Common.EventTarget.EventDescriptor[];

  constructor(networkManager: SDK.NetworkManager.MultitargetNetworkManager) {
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
        this.dispatchEventToListeners(Events.STATE_CHANGED, state);
      });
    });
  }

  allStates(): State[] {
    return [...NETWORK_STATES.values()].map(entry => entry.state(this.#networkManager));
  }

  async reveal(kind: StateKind): Promise<void> {
    await NETWORK_STATES.get(kind)?.reveal();
  }

  reset(kind: StateKind): void {
    NETWORK_STATES.get(kind)?.reset(this.#networkManager);
  }

  dispose(): void {
    Common.EventTarget.removeEventListeners(this.#eventListeners);
  }
}

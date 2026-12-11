// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import * as SDK from '../../core/sdk/sdk.js';
import {renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import * as UI from '../../ui/legacy/legacy.js';

import * as MobileThrottling from './mobile_throttling.js';

function createInspectorView(): UI.InspectorView.InspectorView {
  UI.DockController.DockController.instance({forceNew: true, canDock: false});
  const inspectorView = UI.InspectorView.InspectorView.instance({forceNew: true});
  renderElementIntoDOM(inspectorView, {width: 640, height: 360});
  return inspectorView;
}

function expectNetworkTabWarningIcon(
    inspectorView: UI.InspectorView.InspectorView,
    manager: SDK.NetworkManager.MultitargetNetworkManager,
    expectedHasIcon: boolean,
    ): void {
  assert.strictEqual(manager.isBlocking(), expectedHasIcon);
  const warningIcon = inspectorView.tabbedPane.headerElement().querySelector(
      '#tab-network .tabbed-pane-header-tab-suffix-element .warning');
  if (!expectedHasIcon) {
    assert.isNull(warningIcon);
    return;
  }
  assert.instanceOf(warningIcon, HTMLElement);
  assert.strictEqual(warningIcon.getAttribute('name'), 'warning-filled');
  assert.strictEqual(warningIcon.title, 'Requests may be blocked. See the Request conditions panel.');
}

describe('NetworkPanelIndicator', () => {
  setupLocaleHooks();
  const env = setupGlobalTestUniverseHooks();

  it('does not attach warnings when the network panel is not registered', async () => {
    const inspectorView = createInspectorView();
    inspectorView.tabbedPane.appendTab('elements', 'Elements', new UI.Widget.Widget());
    await UI.Widget.Widget.allUpdatesComplete;
    assert.isFalse(inspectorView.hasPanel('network'));

    const setPanelWarningsSpy = sinon.spy(inspectorView, 'setPanelWarnings');
    new MobileThrottling.NetworkPanelIndicator.NetworkPanelIndicator();
    sinon.assert.notCalled(setPanelWarningsSpy);

    const manager = SDK.NetworkManager.MultitargetNetworkManager.instance();
    manager.requestConditions.conditionsEnabled = true;
    manager.requestConditions.add(
        SDK.NetworkManager.RequestCondition.createFromSetting({url: '*://*:*', enabled: true}, env.universe.settings));
    assert.isTrue(manager.isBlocking());
    sinon.assert.notCalled(setPanelWarningsSpy);
    assert.isNull(inspectorView.tabbedPane.headerElement().querySelector('.warning'));
  });

  it('displays warning icon on Network panel tab only when request blocking is enabled with rules', async () => {
    const inspectorView = createInspectorView();
    inspectorView.tabbedPane.appendTab('elements', 'Elements', new UI.Widget.Widget());
    inspectorView.tabbedPane.appendTab('network', 'Network', new UI.Widget.Widget());
    await UI.Widget.Widget.allUpdatesComplete;
    assert.strictEqual(inspectorView.tabbedPane.selectedTabId, 'elements');
    assert.isTrue(inspectorView.hasPanel('network'));

    new MobileThrottling.NetworkPanelIndicator.NetworkPanelIndicator();
    const manager = SDK.NetworkManager.MultitargetNetworkManager.instance();

    const verifyTransitions = (): void => {
      manager.requestConditions.conditionsEnabled = false;
      manager.requestConditions.clear();
      expectNetworkTabWarningIcon(inspectorView, manager, false);

      manager.requestConditions.conditionsEnabled = true;
      expectNetworkTabWarningIcon(inspectorView, manager, false);

      manager.requestConditions.add(SDK.NetworkManager.RequestCondition.createFromSetting(
          {url: '*://*:*', enabled: true}, env.universe.settings));
      expectNetworkTabWarningIcon(inspectorView, manager, true);

      manager.requestConditions.conditionsEnabled = false;
      expectNetworkTabWarningIcon(inspectorView, manager, false);
    };

    verifyTransitions();

    inspectorView.tabbedPane.selectTab('network');
    await UI.Widget.Widget.allUpdatesComplete;
    assert.strictEqual(inspectorView.tabbedPane.selectedTabId, 'network');

    verifyTransitions();

    manager.requestConditions.conditionsEnabled = true;
    expectNetworkTabWarningIcon(inspectorView, manager, true);
    manager.requestConditions.clear();
    expectNetworkTabWarningIcon(inspectorView, manager, false);
  });
});

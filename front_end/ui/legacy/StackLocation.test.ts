// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as i18n from '../../core/i18n/i18n.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {setupSettingsHooks} from '../../testing/SettingsHelpers.js';
import * as Lit from '../lit/lit.js';

import * as UI from './legacy.js';

describe('StackLocation', () => {
  setupLocaleHooks();
  setupSettingsHooks();
  setupRuntimeHooks();

  let manager: UI.ViewManager.ViewManager;

  const createMockView = (id: string, title: string): UI.View.View => {
    const view = sinon.createStubInstance<UI.View.View>(UI.View.SimpleView);
    view.viewId.returns(id);
    view.title.returns(i18n.i18n.lockedString(title));
    view.widget.resolves(sinon.createStubInstance(UI.Widget.Widget));
    view.toolbarItems.resolves(Lit.nothing);
    return view;
  };

  beforeEach(() => {
    manager = UI.ViewManager.ViewManager.instance({forceNew: true});
  });

  it('should register view in ViewManager and append to StackedPane when showView is called', async () => {
    const viewA = createMockView('viewA', 'View A');
    const stackLocation = manager.createStackLocation();

    await stackLocation.showView(viewA);

    // Verify it's in ViewManager's views map
    assert.isTrue(manager.views.has('viewA'));
    assert.strictEqual(manager.views.get('viewA'), viewA);

    // Verify it's appended to the StackedPane
    const stackedPane = stackLocation.widget() as UI.StackedPane.StackedPane;
    assert.lengthOf(stackedPane.contentElement.children, 1);
    assert.isTrue(stackedPane.contentElement.children[0].shadowRoot?.textContent?.includes('View A'));
  });

  it('should expose containers with the API that Blink web tests use', async () => {
    const viewA = createMockView('viewA', 'View A');
    const stackLocation = manager.createStackLocation();
    stackLocation.appendView(viewA);
    const stackedPane = stackLocation.widget() as UI.StackedPane.StackedPane;

    const container = stackLocation.expandableContainers.get('viewA');
    assert.exists(container);
    await container.expand();

    assert.isTrue(stackedPane.isViewExpanded('viewA'));
    assert.strictEqual(container.element, stackedPane.getContainerForView(viewA));
    assert.strictEqual(container.contentElement.deepTextContent(), 'View A');
  });

  it('should remove view from ViewManager and StackedPane when removeView is called', async () => {
    const viewA = createMockView('viewA', 'View A');
    const stackLocation = manager.createStackLocation();
    await stackLocation.showView(viewA);

    assert.isTrue(manager.views.has('viewA'));
    assert.lengthOf((stackLocation.widget() as UI.StackedPane.StackedPane).contentElement.children, 1);

    stackLocation.removeView(viewA);

    assert.isFalse(manager.views.has('viewA'));
    assert.lengthOf((stackLocation.widget() as UI.StackedPane.StackedPane).contentElement.children, 0);
  });
});

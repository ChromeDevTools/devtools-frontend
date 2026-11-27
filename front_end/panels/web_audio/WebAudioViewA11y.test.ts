// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import * as i18n from '../../core/i18n/i18n.js';
import * as SDK from '../../core/sdk/sdk.js';
import {getAxeViolations} from '../../testing/AxeHelpers.js';
import {renderElementIntoDOM, setTestUniverseForWidgets} from '../../testing/DOMHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {MockCDPConnection} from '../../testing/MockCDPConnection.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {beforeEachWithTeardown} from '../../testing/TestTeardown.js';
import {TestUniverse} from '../../testing/TestUniverse.js';
import * as UI from '../../ui/legacy/legacy.js';

import * as WebAudio from './web_audio.js';

describe('WebAudioView a11y', () => {
  setupLocaleHooks();
  setupRuntimeHooks();

  let universe: TestUniverse;

  beforeEachWithTeardown(
      () => {
        universe = new TestUniverse();
        setTestUniverseForWidgets(universe);
        sinon.stub(Common.Settings.Settings, 'instance').returns(universe.settings);
        sinon.stub(SDK.TargetManager.TargetManager, 'instance').returns(universe.targetManager);

        UI.ActionRegistration.maybeRemoveActionExtension('components.collect-garbage');
        UI.ActionRegistration.registerActionExtension({
          actionId: 'components.collect-garbage',
          category: UI.ActionRegistration.ActionCategory.PERFORMANCE,
          title: () => i18n.i18n.lockedString('Collect garbage'),
          iconClass: UI.ActionRegistration.IconClass.MOP,
        });
        const actionRegistry = UI.ActionRegistry.ActionRegistry.instance({forceNew: true});
        UI.ShortcutRegistry.ShortcutRegistry.instance({forceNew: true, actionRegistry});
      },
      () => {
        UI.ShortcutRegistry.ShortcutRegistry.removeInstance();
        UI.ActionRegistration.maybeRemoveActionExtension('components.collect-garbage');
        UI.ActionRegistry.ActionRegistry.reset();
        universe.dispose();
      });

  it('passes axe-core validation on the empty-state landing page', async () => {
    const connection = new MockCDPConnection();
    connection.setSuccessHandler('WebAudio.enable', () => ({}));
    universe.createTarget({connection});

    const view = new WebAudio.WebAudioView.WebAudioView();
    renderElementIntoDOM(view, {includeCommonStyles: true, width: 800, height: 600});

    await view.updateComplete;
    await UI.Widget.Widget.allUpdatesComplete;

    const toolbar = view.contentElement.querySelector<HTMLElement>('[role="toolbar"]');
    assert.exists(toolbar);
    assert.isTrue(toolbar.checkVisibility());

    const collectGarbageButton = view.contentElement.querySelector('devtools-button');
    assert.exists(collectGarbageButton);
    assert.strictEqual(collectGarbageButton.getAttribute('aria-label'), 'Collect garbage');

    const selector = view.contentElement.querySelector('select');
    assert.exists(selector);
    assert.isTrue(selector.disabled);
    assert.strictEqual(selector.getAttribute('aria-label'), 'Audio context: (no recordings)');

    const emptyWidgetElement = view.contentElement.querySelector('.web-audio-details-container devtools-widget');
    assert.exists(emptyWidgetElement);
    const emptyWidget = UI.Widget.Widget.get(emptyWidgetElement);
    assert.instanceOf(emptyWidget, UI.EmptyWidget.EmptyWidget);
    assert.strictEqual(emptyWidget.header, 'No Web Audio API usage detected');
    assert.strictEqual(emptyWidget.text, 'Open a page that uses Web Audio API to start monitoring');
    assert.strictEqual(emptyWidget.link, 'https://developer.chrome.com/docs/devtools/webaudio');
    assert.isAbove(emptyWidgetElement.getBoundingClientRect().height, 0);

    assert.isAbove(view.element.getBoundingClientRect().height, 0);
    assert.deepEqual(await getAxeViolations(view.contentElement), []);

    view.detach();
  });
});

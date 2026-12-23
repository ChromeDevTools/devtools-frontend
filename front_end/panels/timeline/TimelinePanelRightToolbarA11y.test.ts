// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import * as i18n from '../../core/i18n/i18n.js';
import {assertNoAxeViolations} from '../../testing/AxeHelpers.js';
import {doubleRaf, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import * as Buttons from '../../ui/components/buttons/buttons.js';
import * as Dialogs from '../../ui/components/dialogs/dialogs.js';
import * as UI from '../../ui/legacy/legacy.js';

import * as Timeline from './timeline.js';
import timelinePanelStyles from './timelinePanel.css.js';

function assertPositiveBounds(element: Element, description: string): void {
  const rect = element.getBoundingClientRect();
  assert.isAbove(rect.width, 0, `${description} must have non-zero width`);
  assert.isAbove(rect.height, 0, `${description} must have non-zero height`);
}

function defaultShortcuts(): Dialogs.ShortcutDialog.Shortcut[] {
  return [
    {
      title: i18n.i18n.lockedString('Zoom'),
      rows: [
        [
          {key: i18n.i18n.lockedString('W')},
          {joinText: i18n.i18n.lockedString('/')},
          {key: i18n.i18n.lockedString('S')},
        ],
      ],
    },
    {
      title: i18n.i18n.lockedString('Scroll & pan'),
      rows: [
        [
          {key: i18n.i18n.lockedString('A')},
          {joinText: i18n.i18n.lockedString('/')},
          {key: i18n.i18n.lockedString('D')},
        ],
      ],
    },
  ];
}

describe('TimelinePanel right toolbar accessibility', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();

  async function renderRightToolbar(overrides: Partial<Timeline.TimelinePanel.RightToolbarViewInput> = {}): Promise<{
    container: HTMLElement,
    toolbar: HTMLElement,
    onToggle: sinon.SinonSpy<[], void>,
    onNavRadioChange: sinon.SinonSpy<[mode: 'modern'|'classic'], void>,
  }> {
    const onToggle = sinon.spy((): void => {});
    const onNavRadioChange = sinon.spy((_mode: 'modern'|'classic'): void => {});

    const container = document.createElement('div');
    container.className = 'timeline-toolbar-container';
    container.setAttribute('role', 'toolbar');
    renderElementIntoDOM(container, {
      includeCommonStyles: true,
      extraStyles: [timelinePanelStyles],
      width: 800,
      height: 600,
    });

    const input: Timeline.TimelinePanel.RightToolbarViewInput = {
      isNode: false,
      canRecord: true,
      isLoading: false,
      settingsToggle: {
        toggled: false,
        checked: false,
        title: 'Capture settings',
        onToggle,
      },
      navigationSettingInitialized: true,
      isNavClassic: false,
      shortcutsDialogTitle: i18n.i18n.lockedString('Keyboard shortcuts for flame chart'),
      shortcuts: defaultShortcuts(),
      shortcutsDialogOpen: false,
      onNavRadioChange,
      ...overrides,
    };

    Timeline.TimelinePanel.DEFAULT_RIGHT_TOOLBAR_VIEW(input, undefined, container);
    await UI.Widget.Widget.allUpdatesComplete;
    await doubleRaf();

    const toolbar = container.querySelector<HTMLElement>('devtools-toolbar.timeline-right-toolbar');
    assert.isOk(toolbar);
    assert.strictEqual(toolbar.getAttribute('role'), 'presentation');
    assertPositiveBounds(toolbar, 'right toolbar');

    return {container, toolbar, onToggle, onNavRadioChange};
  }

  it('has no axe violations in the post-trace right toolbar with modern navigation', async () => {
    const {container, toolbar, onToggle, onNavRadioChange} = await renderRightToolbar();

    const divider = toolbar.querySelector('.toolbar-divider');
    assert.isOk(divider);

    const settingsButton = toolbar.querySelector('devtools-button.timeline-settings-toggle');
    assert.instanceOf(settingsButton, Buttons.Button.Button);
    assertPositiveBounds(settingsButton, 'capture settings toggle button');
    assert.strictEqual(settingsButton.variant, Buttons.Button.Variant.ICON_TOGGLE);
    assert.strictEqual(settingsButton.iconName, 'gear');
    assert.isFalse(settingsButton.toggled);
    assert.isFalse(settingsButton.disabled);
    assert.strictEqual(settingsButton.title, 'Capture settings');
    assert.strictEqual(settingsButton.accessibleLabel, 'Capture settings');

    settingsButton.click();
    sinon.assert.calledOnce(onToggle);

    const shortcutDialog = toolbar.querySelector('devtools-shortcut-dialog.toolbar-item');
    assert.instanceOf(shortcutDialog, Dialogs.ShortcutDialog.ShortcutDialog);
    assertPositiveBounds(shortcutDialog, 'navigation shortcuts dialog button');
    assert.strictEqual(shortcutDialog.data.customTitle, 'Keyboard shortcuts for flame chart');
    assert.isFalse(shortcutDialog.data.open);
    assert.isFalse(shortcutDialog.data.disabled);
    assert.deepEqual(
        shortcutDialog.data.shortcuts.map(section => section.title),
        ['Zoom', 'Scroll & pan'],
    );

    const radioGroup = shortcutDialog.querySelector('form.nav-radio-buttons[role="radiogroup"]');
    assert.isOk(radioGroup);
    const radios = [...radioGroup.querySelectorAll<HTMLInputElement>('input[type="radio"]')];
    assert.lengthOf(radios, 2);
    assert.strictEqual(radios[0].name, 'flamechart-selected-navigation');
    assert.strictEqual(radios[1].name, 'flamechart-selected-navigation');
    assert.strictEqual(radios[0].closest('label')?.textContent?.trim(), 'Modern - normal scrolling');
    assert.strictEqual(radios[1].closest('label')?.textContent?.trim(), 'Classic - scroll to zoom');
    assert.isTrue(radios[0].checked);
    assert.isFalse(radios[1].checked);
    assert.strictEqual(radios[0].getBoundingClientRect().height, 0);

    await assertNoAxeViolations(container);

    radios[1].click();
    sinon.assert.calledOnceWithExactly(onNavRadioChange, 'classic');
  });

  it('has no axe violations with active capture settings and classic navigation', async () => {
    const {container, toolbar, onNavRadioChange} = await renderRightToolbar({
      settingsToggle: {
        toggled: true,
        checked: true,
        title: 'Capture settings\n- CPU throttling is enabled',
        onToggle: () => {},
      },
      isNavClassic: true,
    });

    const settingsButton = toolbar.querySelector('devtools-button.timeline-settings-toggle');
    assert.instanceOf(settingsButton, Buttons.Button.Button);
    assertPositiveBounds(settingsButton, 'active capture settings toggle button');
    assert.isTrue(settingsButton.toggled);
    assert.isFalse(settingsButton.disabled);
    assert.strictEqual(settingsButton.title, 'Capture settings\n- CPU throttling is enabled');
    assert.strictEqual(settingsButton.accessibleLabel, 'Capture settings\n- CPU throttling is enabled');

    const shortcutDialog = toolbar.querySelector('devtools-shortcut-dialog.toolbar-item');
    assert.instanceOf(shortcutDialog, Dialogs.ShortcutDialog.ShortcutDialog);
    assertPositiveBounds(shortcutDialog, 'navigation shortcuts dialog button');
    assert.isFalse(shortcutDialog.data.disabled);

    const radios = [...shortcutDialog.querySelectorAll<HTMLInputElement>('form.nav-radio-buttons input[type="radio"]')];
    assert.lengthOf(radios, 2);
    assert.isFalse(radios[0].checked);
    assert.isTrue(radios[1].checked);

    await assertNoAxeViolations(container);

    radios[0].click();
    sinon.assert.calledOnceWithExactly(onNavRadioChange, 'modern');
  });

  it('has no axe violations when right toolbar controls are disabled during trace loading', async () => {
    const {container, toolbar} = await renderRightToolbar({
      isLoading: true,
      isNavClassic: false,
    });

    const settingsButton = toolbar.querySelector('devtools-button.timeline-settings-toggle');
    assert.instanceOf(settingsButton, Buttons.Button.Button);
    assert.isTrue(settingsButton.disabled);

    const shortcutDialog = toolbar.querySelector('devtools-shortcut-dialog.toolbar-item');
    assert.instanceOf(shortcutDialog, Dialogs.ShortcutDialog.ShortcutDialog);
    assert.isTrue(shortcutDialog.data.disabled);

    await assertNoAxeViolations(container);
  });

  it('has no axe violations when capture settings are omitted in Node mode', async () => {
    const {container, toolbar} = await renderRightToolbar({
      isNode: true,
      canRecord: false,
      settingsToggle: null,
      navigationSettingInitialized: true,
    });

    assert.isNull(toolbar.querySelector('.toolbar-divider'));
    assert.isNull(toolbar.querySelector('devtools-button.timeline-settings-toggle'));
    const shortcutDialog = toolbar.querySelector('devtools-shortcut-dialog.toolbar-item');
    assert.instanceOf(shortcutDialog, Dialogs.ShortcutDialog.ShortcutDialog);
    assertPositiveBounds(shortcutDialog, 'navigation shortcuts dialog button in Node mode');

    await assertNoAxeViolations(container);
  });

  it('has no axe violations before the navigation shortcuts setting is initialized', async () => {
    const {container, toolbar} = await renderRightToolbar({
      navigationSettingInitialized: false,
    });

    const settingsButton = toolbar.querySelector('devtools-button.timeline-settings-toggle');
    assert.instanceOf(settingsButton, Buttons.Button.Button);
    assertPositiveBounds(settingsButton, 'capture settings toggle before trace load');
    assert.isNull(toolbar.querySelector('devtools-shortcut-dialog'));

    await assertNoAxeViolations(container);
  });
});

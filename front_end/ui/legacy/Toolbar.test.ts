// Copyright 2022 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {afterEach, beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import * as i18n from '../../core/i18n/i18n.js';
import {dispatchClickEvent, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {expectCall} from '../../testing/ExpectStubCall.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import * as Buttons from '../components/buttons/buttons.js';

import * as UI from './legacy.js';

describe('Toolbar', () => {
  setupLocaleHooks();
  const {Toolbar} = UI.Toolbar;

  describe('Toolbar', () => {
    it('can be instantiated via `createElement`', () => {
      const toolbar = document.createElement('devtools-toolbar');

      assert.instanceOf(toolbar, Toolbar);
    });

    it('attaches a shadow root', () => {
      const toolbar = document.createElement('devtools-toolbar');

      assert.isNotNull(toolbar.shadowRoot, 'Expected Toolbar to use Light DOM');
    });

    describe('connectedCallback', () => {
      it('adjusts the ARIA role to `toolbar` if unspecified', () => {
        const toolbar = document.createElement('devtools-toolbar');

        toolbar.connectedCallback();

        assert.strictEqual(toolbar.role, 'toolbar');
      });

      it('leaves the ARIA role as is if the developer specified one', () => {
        const toolbar = document.createElement('devtools-toolbar');
        toolbar.role = 'presentation';

        toolbar.connectedCallback();

        assert.strictEqual(toolbar.role, 'presentation');
      });
    });

    describe('floating', () => {
      it('defaults to off', () => {
        const toolbar = document.createElement('devtools-toolbar');

        assert.isFalse(toolbar.floating);
      });

      it('can be toggled on', () => {
        const toolbar = document.createElement('devtools-toolbar');

        toolbar.floating = true;

        assert.isTrue(toolbar.floating);
      });

      it('reflects changes onto the `floating` attribute', () => {
        const toolbar = document.createElement('devtools-toolbar');

        toolbar.floating = true;

        assert.isTrue(toolbar.hasAttribute('floating'));
      });
    });

    describe('hidden', () => {
      it('hides the toolbar when present', () => {
        const toolbar = renderElementIntoDOM(document.createElement('devtools-toolbar'));

        toolbar.hidden = true;

        assert.strictEqual(window.getComputedStyle(toolbar).display, 'none');
      });
    });

    describe('wrappable', () => {
      it('defaults to off', () => {
        const toolbar = document.createElement('devtools-toolbar');

        assert.isFalse(toolbar.wrappable);
      });

      it('can be toggled on', () => {
        const toolbar = document.createElement('devtools-toolbar');

        toolbar.wrappable = true;

        assert.isTrue(toolbar.wrappable);
      });

      it('reflects changes onto the `wrappable` attribute', () => {
        const toolbar = document.createElement('devtools-toolbar');

        toolbar.wrappable = true;

        assert.isTrue(toolbar.hasAttribute('wrappable'));
      });
    });
  });

  describe('ToolbarInput', () => {
    it('sets a title on the clear button', async () => {
      const input = new UI.Toolbar.ToolbarInput('placeholder');
      renderElementIntoDOM(input.element);
      input.setValue('test value');
      const clearButton = input.element.querySelector('.toolbar-input-clear-button');
      const innerButton = clearButton?.shadowRoot?.querySelector('button');
      assert.instanceOf(innerButton, HTMLElement);
      assert.strictEqual(innerButton.title, 'Clear');
    });

    it('clears the input when the clear button is clicked', () => {
      const input = new UI.Toolbar.ToolbarInput('placeholder');
      renderElementIntoDOM(input.element);
      const clearButton = input.element.querySelector('.toolbar-input-clear-button');
      assert.instanceOf(clearButton, HTMLElement);
      input.setValue('test value');
      dispatchClickEvent(clearButton);
      assert.strictEqual(input.value(), '');
    });
  });

  describe('ToolbarFilter', () => {
    function findRegexButton(filter: UI.Toolbar.ToolbarFilter): Buttons.Button.Button|undefined {
      // The clear button is also a devtools-button, so match on the jslog context.
      const buttons = [...filter.element.querySelectorAll('devtools-button')];
      return buttons.find(button => button.jslogContext === 'regular-expression');
    }

    function createFilterWithRegexToggle(): UI.Toolbar.ToolbarFilter {
      const unused = undefined;
      return new UI.Toolbar.ToolbarFilter(unused, unused, unused, unused, unused, unused, unused, unused,
                                          /* showRegexToggle=*/ true);
    }

    function regexButtonOf(filter: UI.Toolbar.ToolbarFilter): Buttons.Button.Button {
      const button = findRegexButton(filter);
      assert.instanceOf(button, Buttons.Button.Button);
      return button;
    }

    it('does not toggle the regex button by default', () => {
      const filter = createFilterWithRegexToggle();
      renderElementIntoDOM(filter.element);

      assert.isFalse(regexButtonOf(filter).toggled);
    });

    it('reflects the regex state set via setRegexToggled', () => {
      const filter = createFilterWithRegexToggle();
      renderElementIntoDOM(filter.element);

      filter.setRegexToggled(true);

      assert.isTrue(regexButtonOf(filter).toggled);
    });

    it('does nothing when the regex toggle is not shown', () => {
      const filter = new UI.Toolbar.ToolbarFilter();
      renderElementIntoDOM(filter.element);

      filter.setRegexToggled(true);

      assert.isUndefined(findRegexButton(filter));
    });

    describe('the regex-toggled attribute', () => {
      function createToolbarInput(...attributes: string[]): HTMLElementTagNameMap['devtools-toolbar-input'] {
        const input = document.createElement('devtools-toolbar-input');
        input.setAttribute('type', 'filter');
        for (const attribute of attributes) {
          input.setAttribute(attribute, '');
        }
        return input;
      }

      function regexButtonIn(input: HTMLElement): Buttons.Button.Button|undefined {
        const buttons = [...input.querySelectorAll('devtools-button')];
        return buttons.find(button => button.jslogContext === 'regular-expression');
      }

      it('toggles the button when set before the element is connected', () => {
        const input = createToolbarInput('regex', 'regex-toggled');

        renderElementIntoDOM(input);

        assert.isTrue(regexButtonIn(input)?.toggled);
      });

      it('toggles the button when set after the element is connected', () => {
        const input = renderElementIntoDOM(createToolbarInput('regex'));

        input.setAttribute('regex-toggled', '');

        assert.isTrue(regexButtonIn(input)?.toggled);
      });

      it('untoggles the button when removed', () => {
        const input = renderElementIntoDOM(createToolbarInput('regex', 'regex-toggled'));

        input.removeAttribute('regex-toggled');

        assert.isFalse(regexButtonIn(input)?.toggled);
      });

      it('dispatches regextoggle with the state the button moved to', () => {
        const input = renderElementIntoDOM(createToolbarInput('regex'));
        const button = regexButtonIn(input);
        assert.instanceOf(button, Buttons.Button.Button);
        const states: boolean[] = [];
        input.addEventListener('regextoggle', event => {
          states.push((event as CustomEvent<boolean>).detail);
        });

        dispatchClickEvent(button);
        dispatchClickEvent(button);

        assert.deepEqual(states, [true, false]);
      });
    });
  });

  it('can append items into the toolbar', async () => {
    const toolbar = renderElementIntoDOM(document.createElement('devtools-toolbar'));

    const itemOne = new UI.Toolbar.ToolbarInput('placeholder-item-1');
    toolbar.appendToolbarItem(itemOne);
    const itemTwo = new UI.Toolbar.ToolbarInput('placeholder-item-2');
    toolbar.appendToolbarItem(itemTwo);

    const toolbarInputs = toolbar.querySelectorAll('[data-placeholder]');
    assert.isOk(toolbarInputs);
    assert.lengthOf(toolbarInputs, 2);

    const placeholders = Array.from(toolbarInputs).map(input => {
      return input.getAttribute('data-placeholder');
    });

    assert.deepEqual(placeholders, ['placeholder-item-1', 'placeholder-item-2']);
  });

  it('can prepend items into the toolbar', async () => {
    const toolbar = renderElementIntoDOM(document.createElement('devtools-toolbar'));

    const itemOne = new UI.Toolbar.ToolbarInput('placeholder-item-1');
    toolbar.appendToolbarItem(itemOne);
    const itemTwo = new UI.Toolbar.ToolbarInput('placeholder-item-2');
    toolbar.prependToolbarItem(itemTwo);

    const toolbarInputs = toolbar.querySelectorAll('[data-placeholder]');
    assert.isOk(toolbarInputs);
    assert.lengthOf(toolbarInputs, 2);

    const placeholders = Array.from(toolbarInputs).map(input => {
      return input.getAttribute('data-placeholder');
    });

    // Ensure the second item was prepended correctly
    assert.deepEqual(placeholders, ['placeholder-item-2', 'placeholder-item-1']);
  });

  it('knows if it has an item in the toolbar', async () => {
    const toolbar = document.createElement('devtools-toolbar');
    const item = new UI.Toolbar.ToolbarInput('placeholder');
    toolbar.appendToolbarItem(item);
    assert.isTrue(toolbar.hasItem(item));
    toolbar.removeToolbarItem(item);
    assert.isFalse(toolbar.hasItem(item));
  });

  describe('ToolbarMenuButton', () => {
    function createToolbarWithButton(
        contextMenuHandler: sinon.SinonStubStatic,
        ): UI.Toolbar.ToolbarMenuButton {
      const toolbar = renderElementIntoDOM(document.createElement('devtools-toolbar'));
      const menuButton = new UI.Toolbar.ToolbarMenuButton(contextMenuHandler);
      menuButton.setTriggerDelay(0);  // default is 200ms but don't want to slow tests down
      toolbar.appendToolbarItem(menuButton);
      return menuButton;
    }

    async function dispatchMouseDownEvent(element: HTMLElement): Promise<void> {
      const mouseDownEvent = new MouseEvent('mousedown', {
        buttons: 1,
      });
      element.dispatchEvent(mouseDownEvent);
    }

    it('creates the context menu if it is enabled', async () => {
      const contextHandler = sinon.stub();
      const menuButton = createToolbarWithButton(contextHandler);
      menuButton.setEnabled(true);
      const contextHandlerCalled = expectCall(contextHandler);
      await dispatchMouseDownEvent(menuButton.element);
      await contextHandlerCalled;
    });

    it('does not create a context menu if it is not enabled', async () => {
      const contextHandler = sinon.stub();
      const menuButton = createToolbarWithButton(contextHandler);
      menuButton.setEnabled(false);
      await dispatchMouseDownEvent(menuButton.element);
      sinon.assert.notCalled(contextHandler);
    });
  });

  describe('ToolbarSettingComboBox', () => {
    setupGlobalTestUniverseHooks();
    it('updates its title with the currently active setting', async () => {
      const setting = Common.Settings.Settings.instance().createSetting<string>('test-combo-box-setting', 'option-1');
      setting.set('option-1');
      const box = new UI.Toolbar.ToolbarSettingComboBox(
          [{value: 'option-1', label: 'Option 1'}, {value: 'option-2', label: 'Option 2'}], setting, 'title-value');
      assert.strictEqual(box.element.title, 'Option 1');
      const options = box.options();
      // Ensure it works with select()
      box.select(options[1]);
      assert.strictEqual(box.element.title, 'Option 2');

      // Ensure it works with setSelectedIndex()
      box.setSelectedIndex(0);
      assert.strictEqual(box.element.title, 'Option 1');
    });

    it('updates the title when the user changes the setting', async () => {
      const setting = Common.Settings.Settings.instance().createSetting<string>('test-combo-box-setting', 'option-1');
      setting.set('option-1');
      const box = new UI.Toolbar.ToolbarSettingComboBox(
          [{value: 'option-1', label: 'Option 1'}, {value: 'option-2', label: 'Option 2'}], setting, 'title-value');

      // Pretend that the user has interacted & clicked Option 2
      sinon.stub(box, 'selectedIndex').callsFake(() => 1);
      const changeEvent = new Event('change');
      box.element.dispatchEvent(changeEvent);
      assert.strictEqual(box.element.title, 'Option 2');
    });
  });

  describe('ToolbarItem', () => {
    it('re-applies hidden class when setVisible(false) is called after Widget.show strips it', () => {
      const widget = new UI.Widget.Widget();
      const item = new UI.Toolbar.ToolbarItem(widget.element);
      item.setVisible(false);
      assert.isTrue(widget.element.classList.contains('hidden'));

      renderElementIntoDOM(widget);
      assert.isFalse(widget.element.classList.contains('hidden'));

      item.setVisible(false);
      assert.isTrue(widget.element.classList.contains('hidden'));
      widget.detach();
    });
  });

  describe('createActionButton', () => {
    setupGlobalTestUniverseHooks();

    beforeEach(() => {
      const actionRegistry = UI.ActionRegistry.ActionRegistry.instance({forceNew: true});
      UI.ShortcutRegistry.ShortcutRegistry.instance({forceNew: true, actionRegistry});
    });

    afterEach(() => {
      UI.ShortcutRegistry.ShortcutRegistry.removeInstance();
      UI.ActionRegistry.ActionRegistry.reset();
    });

    it('uses custom tooltip option on a toggleable action button while keeping aria-label as the action title', () => {
      const toggleAction = new UI.ActionRegistration.Action({
        actionId: 'test.toggle-action',
        category: UI.ActionRegistration.ActionCategory.ELEMENTS,
        title: () => i18n.i18n.lockedString('Action title'),
        toggleable: true,
      });

      const toggleButton = UI.Toolbar.Toolbar.createActionButton(toggleAction, {
        tooltip: () => i18n.i18n.lockedString('Action title (Alt+Click hint)'),
      });

      assert.strictEqual(toggleButton.element.getAttribute('aria-label'), 'Action title');
      assert.strictEqual(toggleButton.element.title, 'Action title (Alt+Click hint)');

      toggleAction.setToggled(true);
      assert.strictEqual(toggleButton.element.getAttribute('aria-label'), 'Action title');
      assert.strictEqual(toggleButton.element.title, 'Action title (Alt+Click hint)');
    });

    it('uses custom tooltip option on a non-toggleable action button while keeping aria-label as the action title',
       () => {
         const plainAction = new UI.ActionRegistration.Action({
           actionId: 'test.plain-action',
           category: UI.ActionRegistration.ActionCategory.ELEMENTS,
           title: () => i18n.i18n.lockedString('Plain title'),
         });

         const plainButton = UI.Toolbar.Toolbar.createActionButton(plainAction, {
           tooltip: () => i18n.i18n.lockedString('Plain tooltip'),
         });

         assert.strictEqual(plainButton.element.getAttribute('aria-label'), 'Plain title');
         assert.strictEqual(plainButton.element.title, 'Plain tooltip');
       });
  });
});

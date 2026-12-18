// Copyright 2021 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import {dispatchKeyDownEvent, getElementWithinComponent, renderElementIntoDOM} from '../../../testing/DOMHelpers.js';

import * as Buttons from './buttons.js';

describe('Button', () => {
  const iconName = 'file-image';

  function renderButton(data: Buttons.Button.ButtonData = {
    variant: Buttons.Button.Variant.PRIMARY,
  },
                        text = 'Button'): Buttons.Button.Button {
    const button = new Buttons.Button.Button();
    button.data = data;
    // Toolbar and round buttons do not take text, and error if you try to set any.
    if (data.variant !== Buttons.Button.Variant.TOOLBAR && data.variant !== Buttons.Button.Variant.ICON) {
      button.innerText = text;
    }
    renderElementIntoDOM(button);
    return button;
  }

  function testClick(data: Buttons.Button.ButtonData = {
    variant: Buttons.Button.Variant.PRIMARY,
    disabled: false,
  },
                     expectedClickCount = 1): void {
    const button = renderButton(data);

    let clicks = 0;
    button.onclick = () => clicks++;

    const innerButton = button.shadowRoot?.querySelector('button') as HTMLButtonElement;
    assert.instanceOf(innerButton, HTMLButtonElement);

    innerButton.click();
    dispatchKeyDownEvent(innerButton, {
      key: 'Enter',
    });

    assert.strictEqual(clicks, expectedClickCount);
  }

  it('changes to `disabled` state are reflect in the property', () => {
    const button = renderButton();
    button.disabled = false;
    assert.isFalse(button.disabled);
    button.disabled = true;
    assert.isTrue(button.disabled);
  });

  describe('focus', () => {
    it('correctly focuses the <button> element in the shadow DOM', () => {
      const button = renderButton();

      button.focus();

      assert.isTrue(button.shadowRoot!.querySelector('button')!.hasFocus());
    });
  });

  describe('hasFocus', () => {
    it('correctly reflects the focus state of the button', () => {
      const button = renderButton();

      button.focus();

      assert.isTrue(button.hasFocus());
    });
  });

  it('primary button can be clicked', () => {
    testClick({
      variant: Buttons.Button.Variant.PRIMARY,
    });
  });

  it('disabled primary button cannot be clicked', () => {
    testClick({
      variant: Buttons.Button.Variant.PRIMARY,
      disabled: true,
    },
              0);
  });

  it('secondary button can be clicked', () => {
    testClick({
      variant: Buttons.Button.Variant.OUTLINED,
    });
  });

  it('disabled secondary button cannot be clicked', () => {
    testClick({
      variant: Buttons.Button.Variant.OUTLINED,
      disabled: true,
    },
              0);
  });

  it('toolbar button can be clicked', () => {
    testClick({
      variant: Buttons.Button.Variant.TOOLBAR,
      iconName,
    });
  });

  it('disabled toolbar button cannot be clicked', () => {
    testClick({
      variant: Buttons.Button.Variant.TOOLBAR,
      iconName,
      disabled: true,
    },
              0);
  });

  it('gets the no additional classes set for the inner button if only text is provided', () => {
    const button = renderButton();
    const innerButton = button.shadowRoot?.querySelector('button') as HTMLButtonElement;
    assert.isNotOk(innerButton.classList.contains('text-with-icon'));
    assert.isNotOk(innerButton.classList.contains('only-icon'));
  });

  it('gets title set', () => {
    const button = renderButton({
      variant: Buttons.Button.Variant.PRIMARY,
      title: 'Custom',
    });
    const innerButton = button.shadowRoot?.querySelector('button') as HTMLButtonElement;
    assert.strictEqual(innerButton.title, 'Custom');

    button.title = 'Custom2';
    assert.strictEqual(innerButton.title, 'Custom2');
  });

  it('sets a title only on the internal button', () => {
    const button = renderButton({
      variant: Buttons.Button.Variant.PRIMARY,
      buttonTitle: 'Internal title',
    });
    const innerButton = button.shadowRoot?.querySelector('button') as HTMLButtonElement;
    assert.isFalse(button.hasAttribute('title'));
    assert.strictEqual(innerButton.title, 'Internal title');

    button.disabled = true;
    assert.strictEqual(innerButton.title, 'Internal title');
  });

  it('prefers buttonTitle for the internal button when both titles are set', () => {
    const button = renderButton({
      variant: Buttons.Button.Variant.PRIMARY,
      title: 'Host title',
      buttonTitle: 'Internal title',
    });
    const innerButton = button.shadowRoot?.querySelector('button') as HTMLButtonElement;
    assert.strictEqual(button.title, 'Host title');
    assert.strictEqual(innerButton.title, 'Internal title');
  });

  it('sets aria-expanded on the internal button', () => {
    const button = renderButton({
      variant: Buttons.Button.Variant.PRIMARY,
      accessibleExpanded: false,
    });
    const innerButton = button.shadowRoot?.querySelector('button');
    assert.isOk(innerButton);
    assert.strictEqual(innerButton.getAttribute('aria-expanded'), 'false');

    button.accessibleExpanded = true;
    assert.strictEqual(innerButton.getAttribute('aria-expanded'), 'true');
  });

  it('does not set aria-expanded on the internal button when accessibleExpanded is not provided', () => {
    const button = renderButton();
    const innerButton = button.shadowRoot?.querySelector('button');
    assert.isOk(innerButton);
    assert.isNull(innerButton.getAttribute('aria-expanded'));
  });

  it('sets aria-description on the internal button', () => {
    const button = renderButton({
      variant: Buttons.Button.Variant.PRIMARY,
      accessibleDescription: 'Press Ctrl+Enter to queue',
    });
    const innerButton = button.shadowRoot?.querySelector('button');
    assert.isOk(innerButton);
    assert.strictEqual(innerButton.getAttribute('aria-description'), 'Press Ctrl+Enter to queue');

    button.accessibleDescription = 'Updated description';
    assert.strictEqual(innerButton.getAttribute('aria-description'), 'Updated description');

    button.accessibleDescription = undefined;
    assert.isNull(innerButton.getAttribute('aria-description'));
  });

  it('does not set aria-description on the internal button when accessibleDescription is not provided', () => {
    const button = renderButton();
    const innerButton = button.shadowRoot?.querySelector('button');
    assert.isOk(innerButton);
    assert.isNull(innerButton.getAttribute('aria-description'));
  });

  it('gets the text-with-icon class set for the inner button if text and icon is provided', () => {
    const button = renderButton({
      variant: Buttons.Button.Variant.PRIMARY,
      iconName,
    },
                                'text');
    const innerButton = button.shadowRoot?.querySelector('button') as HTMLButtonElement;
    assert.isTrue(innerButton.classList.contains('text-with-icon'));
    assert.isNotOk(innerButton.classList.contains('only-icon'));
  });

  it('gets the only-icon class set for the inner button if only icon is provided', () => {
    const button = renderButton({
      variant: Buttons.Button.Variant.PRIMARY,
      iconName,
    },
                                '');
    const innerButton = button.shadowRoot?.querySelector('button') as HTMLButtonElement;
    assert.isNotOk(innerButton.classList.contains('text-with-icon'));
    assert.isTrue(innerButton.classList.contains('only-icon'));
  });

  it('gets the `small` class set for the inner button if size === SMALL', () => {
    const button = renderButton({
      variant: Buttons.Button.Variant.PRIMARY,
      size: Buttons.Button.Size.SMALL,
    },
                                '');
    const innerButton = button.shadowRoot?.querySelector('button') as HTMLButtonElement;
    assert.isTrue(innerButton.classList.contains('small'));
  });

  it('does not get the `small` class set for the inner button if size === MEDIUM', () => {
    const button = renderButton({
      variant: Buttons.Button.Variant.PRIMARY,
      iconName,
    },
                                '');
    const innerButton = button.shadowRoot?.querySelector('button') as HTMLButtonElement;
    assert.isFalse(innerButton.classList.contains('small'));
  });

  it('devtools-button width should not expand its content\'s width', () => {
    const button = new Buttons.Button.Button();
    button.data = {variant: Buttons.Button.Variant.PRIMARY};
    button.textContent = 'test';

    const fullWidthContainer = document.createElement('div');
    fullWidthContainer.style.width = '400px';
    fullWidthContainer.style.height = '400px';
    fullWidthContainer.style.display = 'flex';
    fullWidthContainer.style.flexDirection = 'column';
    fullWidthContainer.appendChild(button);

    renderElementIntoDOM(fullWidthContainer);
    const buttonWidth = button.getBoundingClientRect().width;
    const fullWidthContainerWidth = fullWidthContainer.getBoundingClientRect().width;
    assert.isBelow(buttonWidth, fullWidthContainerWidth);
    assert.isAbove(buttonWidth, 0);

    const buttonHeight = button.getBoundingClientRect().height;
    const bigContainerHeight = fullWidthContainer.getBoundingClientRect().height;
    assert.isBelow(buttonHeight, bigContainerHeight);
    assert.isAbove(buttonHeight, 0);
  });

  it('sets the accessible label on the internal button', async () => {
    const button = renderButton({variant: Buttons.Button.Variant.PRIMARY, iconName, accessibleLabel: 'test-label'}, '');
    const innerButton = button.shadowRoot?.querySelector('button');
    assert.isOk(innerButton);
    assert.strictEqual(innerButton.getAttribute('aria-label'), 'test-label');
  });

  describe('cursor', () => {
    it('does not inherit resize cursor from an ancestor container', () => {
      const container = document.createElement('div');
      container.style.cursor = 'ns-resize';
      const button = new Buttons.Button.Button();
      button.data = {variant: Buttons.Button.Variant.TOOLBAR, iconName};
      container.appendChild(button);
      renderElementIntoDOM(container);

      const innerButton = button.shadowRoot?.querySelector('button');
      assert.instanceOf(innerButton, HTMLButtonElement);
      assert.strictEqual(getComputedStyle(button).cursor, 'default');
      assert.strictEqual(getComputedStyle(innerButton).cursor, 'default');
    });

    it('respects an explicit cursor set on the host element', () => {
      const button = renderButton({variant: Buttons.Button.Variant.ICON, iconName}, '');
      button.style.cursor = 'pointer';

      const innerButton = button.shadowRoot?.querySelector('button');
      assert.instanceOf(innerButton, HTMLButtonElement);
      assert.strictEqual(getComputedStyle(button).cursor, 'pointer');
      assert.strictEqual(getComputedStyle(innerButton).cursor, 'pointer');
    });
  });

  describe('jslogContext', () => {
    function getInnerButton(button: Buttons.Button.Button): HTMLButtonElement {
      const innerButton = button.shadowRoot?.querySelector('button');
      assert.instanceOf(innerButton, HTMLButtonElement);
      return innerButton;
    }

    it('renders a new inner button with the new jslog when jslogContext changes', () => {
      const button = renderButton({variant: Buttons.Button.Variant.PRIMARY, jslogContext: 'copy'});
      const firstInnerButton = getInnerButton(button);
      assert.strictEqual(firstInnerButton.getAttribute('jslog'), 'Action; track: click; context: copy');

      button.jslogContext = 'cancel';

      const secondInnerButton = getInnerButton(button);
      assert.notStrictEqual(firstInnerButton, secondInnerButton);
      assert.strictEqual(secondInnerButton.getAttribute('jslog'), 'Action; track: click; context: cancel');
      assert.isFalse(firstInnerButton.isConnected);
    });

    it('keeps the inner button when other properties change', () => {
      const button = renderButton({variant: Buttons.Button.Variant.PRIMARY, jslogContext: 'copy'});
      const firstInnerButton = getInnerButton(button);

      button.disabled = true;
      button.jslogContext = 'copy';

      assert.strictEqual(getInnerButton(button), firstInnerButton);
    });

    it('keeps the slotted content after the inner button is replaced', () => {
      const button = renderButton({variant: Buttons.Button.Variant.PRIMARY, jslogContext: 'copy'}, 'Copy');

      button.jslogContext = 'cancel';

      const slot = getInnerButton(button).querySelector('slot');
      assert.instanceOf(slot, HTMLSlotElement);
      assert.strictEqual(slot.assignedNodes().map(node => node.textContent).join(''), 'Copy');
    });

    it('moves focus to the new inner button when the focused inner button is replaced', () => {
      const button = renderButton({variant: Buttons.Button.Variant.PRIMARY, jslogContext: 'copy'});
      button.focus();
      assert.strictEqual(button.shadowRoot?.activeElement, getInnerButton(button));

      button.jslogContext = 'cancel';

      assert.strictEqual(button.shadowRoot?.activeElement, getInnerButton(button));
    });

    it('does not focus the button when an unfocused inner button is replaced', () => {
      const button = renderButton({variant: Buttons.Button.Variant.PRIMARY, jslogContext: 'copy'});

      button.jslogContext = 'cancel';

      assert.isNull(button.shadowRoot?.activeElement);
    });
  });

  describe('in forms', () => {
    function renderForm(data: Buttons.Button.ButtonData = {
      variant: Buttons.Button.Variant.PRIMARY,
    }) {
      const form = document.createElement('form');
      const input = document.createElement('input');
      const button = new Buttons.Button.Button();
      const reference = {
        submitCount: 0,
        form,
        button,
        input,
      };
      form.onsubmit = (event: Event) => {
        event.preventDefault();
        reference.submitCount++;
      };
      button.data = data;
      button.innerText = 'button';

      form.append(input);
      form.append(button);

      renderElementIntoDOM(form);
      return reference;
    }

    it('submits a form with button[type=submit]', () => {
      const state = renderForm({
        variant: Buttons.Button.Variant.PRIMARY,
        type: 'submit',
      });
      state.button.click();
      assert.strictEqual(state.submitCount, 1);
    });

    it('does not submit a form with button[type=button]', () => {
      const state = renderForm({
        variant: Buttons.Button.Variant.PRIMARY,
        type: 'button',
      });
      state.button.click();
      assert.strictEqual(state.submitCount, 0);
    });

    it('resets a form with button[type=reset]', () => {
      const state = renderForm({
        variant: Buttons.Button.Variant.PRIMARY,
        type: 'reset',
      });
      state.input.value = 'test';
      state.button.click();
      assert.strictEqual(state.input.value, '');
    });
  });

  describe('forced-colors high contrast support', () => {
    function getButtonStylesheet(button: Buttons.Button.Button): CSSStyleSheet {
      const styleElement = button.shadowRoot!.querySelector('style');
      assert.instanceOf(styleElement, HTMLStyleElement);
      assert.instanceOf(styleElement.sheet, CSSStyleSheet);
      return styleElement.sheet;
    }

    function collectToggledIconRules(stylesheet: CSSStyleSheet): CSSStyleRule[] {
      const matches: CSSStyleRule[] = [];
      const visit = (rules: CSSRuleList|undefined): void => {
        if (!rules) {
          return;
        }
        for (const rule of rules) {
          if (rule instanceof CSSStyleRule) {
            if (rule.selectorText.split(',').some(s => /(^|\s|\.)toggled\s+devtools-icon\b/.test(s.trim()))) {
              matches.push(rule);
            }
            visit(rule.cssRules);
          } else if (rule instanceof CSSMediaRule || rule instanceof CSSSupportsRule) {
            visit(rule.cssRules);
          }
        }
      };
      visit(stylesheet.cssRules);
      return matches;
    }

    function forcedColorsMediaRules(stylesheet: CSSStyleSheet): CSSMediaRule[] {
      return [...stylesheet.cssRules].filter((r): r is CSSMediaRule => r instanceof CSSMediaRule &&
                                                 r.media.mediaText.includes('forced-colors'));
    }

    it('does not set a background-color on the toggled icon host', () => {
      const stylesheet = getButtonStylesheet(renderButton());
      for (const rule of collectToggledIconRules(stylesheet)) {
        assert.strictEqual(rule.style.getPropertyValue('background-color').trim(), '',
                           `Unexpected background-color on \`${rule.selectorText}\`; opaque backgrounds make ` +
                               'the masked glyph invisible in HC mode.');
      }
    });

    it('keeps the toggled icon host transparent so the glyph stays visible when forced-colors is active', () => {
      // Karma's Chrome can't enter forced-colors mode, so promote every rule
      // inside `@media (forced-colors: active)` to an unconditional rule on
      // the button's shadow root to exercise the real cascade.
      const button = renderButton({
        variant: Buttons.Button.Variant.TOOLBAR,
        iconName,
        toggled: true,
        toggleType: Buttons.Button.ToggleType.PRIMARY,
      });

      const promoted = forcedColorsMediaRules(getButtonStylesheet(button))
                           .flatMap(media => [...media.cssRules])
                           .map(r => r.cssText)
                           .join('\n');
      const simulatedHcStyle = document.createElement('style');
      simulatedHcStyle.textContent = promoted;
      button.shadowRoot!.append(simulatedHcStyle);

      const iconHost = button.shadowRoot!.querySelector('devtools-icon');
      assert.instanceOf(iconHost, HTMLElement);
      const glyph = iconHost.shadowRoot!.querySelector('span');
      assert.instanceOf(glyph, HTMLElement);

      const hostStyle = getComputedStyle(iconHost);
      const glyphStyle = getComputedStyle(glyph);
      const alphaOf = (rgba: string): number => Number(rgba.match(/[\d.]+(?=\)$)/)?.[0] ?? '1');

      assert.strictEqual(alphaOf(hostStyle.backgroundColor), 0,
                         `Expected the toggled icon host to stay transparent, got ${hostStyle.backgroundColor}`);
      assert.isAbove(alphaOf(glyphStyle.backgroundColor), 0,
                     `Expected the masked glyph to be painted, got ${glyphStyle.backgroundColor}`);
    });
  });

  describe('property setter ordering', () => {
    it('allows setting variant before iconName for toolbar buttons', () => {
      const button = new Buttons.Button.Button();
      button.variant = Buttons.Button.Variant.TOOLBAR;
      button.title = 'Add';
      button.iconName = 'plus';
      renderElementIntoDOM(button);

      const innerButton = getElementWithinComponent(button, 'button', HTMLButtonElement);
      assert.isTrue(innerButton.classList.contains('toolbar'));
      const icon = innerButton.querySelector('devtools-icon');
      assert.instanceOf(icon, HTMLElement);
      assert.strictEqual(icon.getAttribute('name'), 'plus');
    });

    it('allows setting variant before iconName for icon buttons', () => {
      const button = new Buttons.Button.Button();
      button.variant = Buttons.Button.Variant.ICON;
      button.iconName = 'plus';
      renderElementIntoDOM(button);

      const innerButton = getElementWithinComponent(button, 'button', HTMLButtonElement);
      assert.isTrue(innerButton.classList.contains('icon'));
      const icon = innerButton.querySelector('devtools-icon');
      assert.instanceOf(icon, HTMLElement);
      assert.strictEqual(icon.getAttribute('name'), 'plus');
    });

    it('allows switching a connected button to toolbar variant before setting iconName', async () => {
      const button = renderButton(undefined, '');

      button.variant = Buttons.Button.Variant.TOOLBAR;
      button.iconName = 'plus';
      await Promise.resolve();

      const innerButton = getElementWithinComponent(button, 'button', HTMLButtonElement);
      assert.isTrue(innerButton.classList.contains('toolbar'));
      const icon = innerButton.querySelector('devtools-icon');
      assert.instanceOf(icon, HTMLElement);
      assert.strictEqual(icon.getAttribute('name'), 'plus');
    });

    it('still validates required icon in set data', () => {
      const button = new Buttons.Button.Button();
      assert.throws(() => {
        button.data = {variant: Buttons.Button.Variant.TOOLBAR} as unknown as Buttons.Button.ButtonData;
      }, 'Toolbar button requires an icon');
      assert.throws(() => {
        button.data = {variant: Buttons.Button.Variant.ICON} as unknown as Buttons.Button.ButtonData;
      }, 'Icon button requires an icon');
    });

    it('still validates required icon in connectedCallback', () => {
      const button = new Buttons.Button.Button();
      button.variant = Buttons.Button.Variant.TOOLBAR;
      assert.throws(() => {
        button.connectedCallback();
      }, 'Toolbar button requires an icon');
    });
  });

  describe('textButton.css link-style', () => {
    it('respects --text-link while letting .invalid-link override it', () => {
      const container = document.createElement('div');
      container.style.setProperty('--text-link', 'rgb(10, 20, 30)');
      container.style.setProperty('--text-disabled', 'rgb(110, 120, 130)');

      const link = document.createElement('button');
      link.className = 'devtools-link text-button link-style';
      link.textContent = 'app.js:1';

      const invalidLink = document.createElement('button');
      invalidLink.className = 'devtools-link text-button link-style invalid-link';
      invalidLink.textContent = 'invalid';

      container.append(link, invalidLink);
      renderElementIntoDOM(container, {includeCommonStyles: true});

      assert.strictEqual(getComputedStyle(link).color, 'rgb(10, 20, 30)');
      assert.strictEqual(getComputedStyle(invalidLink).color, 'rgb(110, 120, 130)');

      invalidLink.focus();
      assert.strictEqual(getComputedStyle(invalidLink).color, 'rgb(110, 120, 130)');
    });

    it('preserves focus-visible outline and --text-link color when focused', () => {
      const container = document.createElement('div');
      container.style.setProperty('--text-link', 'rgb(10, 20, 30)');

      const link = document.createElement('button');
      link.className = 'devtools-link text-button link-style';
      link.textContent = 'app.js:1';
      container.append(link);
      renderElementIntoDOM(container, {includeCommonStyles: true});

      // Programmatic focus on a button triggers :focus-visible in Chromium unless preceded by pointer input.
      link.focus();

      assert.isTrue(link.matches(':focus-visible'));
      assert.strictEqual(getComputedStyle(link).color, 'rgb(10, 20, 30)');
      assert.notStrictEqual(getComputedStyle(link).outlineStyle, 'none');
      assert.notStrictEqual(getComputedStyle(link).outlineWidth, '0px');
    });
  });
});

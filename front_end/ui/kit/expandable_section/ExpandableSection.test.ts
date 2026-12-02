// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import {renderElementIntoDOM} from '../../../testing/DOMHelpers.js';
import {ExpandableSection} from '../kit.js';

describe('ExpandableSection', () => {
  function createSection(): {section: ExpandableSection, title: HTMLElement, onToggle: sinon.SinonSpy} {
    const section = document.createElement('devtools-expandable-section');
    section.heading = 'Breakpoints';
    renderElementIntoDOM(section);
    const title = section.shadowRoot?.querySelector<HTMLElement>('.expandable-view-title');
    assert.exists(title);
    const onToggle = sinon.spy();
    section.addEventListener('toggle', onToggle);
    return {section, title, onToggle};
  }

  function pressKey(title: HTMLElement, key: string): void {
    title.dispatchEvent(new KeyboardEvent('keydown', {key, bubbles: true}));
  }

  it('can be instantiated via `createElement`', () => {
    assert.instanceOf(document.createElement('devtools-expandable-section'), ExpandableSection);
  });

  it('renders the header when it is connected without attributes', () => {
    const section = document.createElement('devtools-expandable-section');
    assert.isNull(section.shadowRoot?.querySelector('.expandable-view-title') ?? null);

    renderElementIntoDOM(section);

    assert.exists(section.shadowRoot?.querySelector('.expandable-view-title'));
  });

  it('renders the heading as text and as accessible name', () => {
    const {title} = createSection();

    assert.strictEqual(title.textContent?.trim(), 'Breakpoints');
    assert.strictEqual(title.getAttribute('aria-label'), 'Breakpoints');
  });

  it('is collapsed by default', () => {
    const {section, title} = createSection();

    assert.isFalse(section.open);
    assert.strictEqual(title.getAttribute('aria-expanded'), 'false');
    assert.isFalse(title.classList.contains('expanded'));
    assert.strictEqual(title.querySelector('devtools-icon')?.getAttribute('name'), 'triangle-right');
  });

  it('reflects the `open` property to the attribute and to the header', () => {
    const {section, title} = createSection();

    section.open = true;

    assert.isTrue(section.hasAttribute('open'));
    assert.strictEqual(title.getAttribute('aria-expanded'), 'true');
    assert.isTrue(title.classList.contains('expanded'));
    assert.strictEqual(title.querySelector('devtools-icon')?.getAttribute('name'), 'triangle-down');
  });

  it('does not dispatch `toggle` when the `open` property is set', () => {
    const {section, onToggle} = createSection();

    section.open = true;

    sinon.assert.notCalled(onToggle);
  });

  it('adds the `jslogcontext` attribute to the visual logging config of the header', () => {
    const {section, title} = createSection();

    section.jslogContext = 'breakpoints';

    assert.include(title.getAttribute('jslog'), 'context: breakpoints');
  });

  it('toggles on a click on the header', () => {
    const {section, title, onToggle} = createSection();

    title.click();
    assert.isTrue(section.open);
    sinon.assert.calledOnce(onToggle);

    title.click();
    assert.isFalse(section.open);
    sinon.assert.calledTwice(onToggle);
  });

  for (const key of ['Enter', ' ']) {
    it(`toggles on the "${key}" key`, () => {
      const {section, title, onToggle} = createSection();

      pressKey(title, key);

      assert.isTrue(section.open);
      sinon.assert.calledOnce(onToggle);
    });
  }

  it('expands on ArrowRight', () => {
    const {section, title, onToggle} = createSection();

    pressKey(title, 'ArrowRight');

    assert.isTrue(section.open);
    sinon.assert.calledOnce(onToggle);
  });

  it('collapses on ArrowLeft', () => {
    const {section, title, onToggle} = createSection();
    section.open = true;

    pressKey(title, 'ArrowLeft');

    assert.isFalse(section.open);
    sinon.assert.calledOnce(onToggle);
  });

  it('does not dispatch `toggle` on ArrowLeft when it is collapsed', () => {
    const {title, onToggle} = createSection();

    pressKey(title, 'ArrowLeft');

    sinon.assert.notCalled(onToggle);
  });

  it('dispatches `focuscontent` on ArrowRight when it is expanded', () => {
    const {section, title, onToggle} = createSection();
    section.open = true;
    const onFocusContent = sinon.spy();
    section.addEventListener('focuscontent', onFocusContent);

    pressKey(title, 'ArrowRight');

    sinon.assert.calledOnce(onFocusContent);
    sinon.assert.notCalled(onToggle);
    assert.isTrue(section.open);
  });

  it('ignores clicks on the content of the `actions` slot', () => {
    const {section, onToggle} = createSection();
    const button = section.appendChild(document.createElement('button'));
    button.slot = 'actions';
    section.open = true;

    button.click();

    assert.isTrue(section.open);
    sinon.assert.notCalled(onToggle);
  });

  for (const key of ['Enter', ' ', 'ArrowLeft', 'ArrowRight']) {
    it(`prevents the default action of the "${key}" key`, () => {
      const {title} = createSection();
      const event = new KeyboardEvent('keydown', {key, bubbles: true, cancelable: true});

      title.dispatchEvent(event);

      assert.isTrue(event.defaultPrevented);
    });
  }

  it('does not prevent the default action of other keys', () => {
    const {title} = createSection();
    const event = new KeyboardEvent('keydown', {key: 'ArrowDown', bubbles: true, cancelable: true});

    title.dispatchEvent(event);

    assert.isFalse(event.defaultPrevented);
  });

  it('ignores Enter during an IME composition', () => {
    const {section, title, onToggle} = createSection();

    title.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true, isComposing: true}));

    assert.isFalse(section.open);
    sinon.assert.notCalled(onToggle);
  });

  it('ignores keys from the content of the `actions` slot', () => {
    const {section, onToggle} = createSection();
    const button = section.appendChild(document.createElement('button'));
    button.slot = 'actions';

    pressKey(button, 'Enter');

    assert.isFalse(section.open);
    sinon.assert.notCalled(onToggle);
  });

  it('hides the content and the `actions` slot while it is collapsed', () => {
    const {section} = createSection();
    const content = section.appendChild(document.createElement('div'));
    const actions = section.appendChild(document.createElement('div'));
    actions.slot = 'actions';
    content.textContent = actions.textContent = 'text';

    assert.strictEqual(content.offsetHeight, 0);
    assert.strictEqual(actions.offsetHeight, 0);

    section.open = true;

    assert.isAbove(content.offsetHeight, 0);
    assert.isAbove(actions.offsetHeight, 0);
  });
});

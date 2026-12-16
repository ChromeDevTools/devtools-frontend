// Copyright 2020 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';
import sinon from 'sinon';

import {
  assertScreenshot,
  dispatchClickEvent,
  dispatchKeyDownEvent,
  renderElementIntoDOM,
} from '../../../testing/DOMHelpers.js';
import {setupLocaleHooks} from '../../../testing/LocaleHelpers.js';
import * as Lit from '../../../ui/lit/lit.js';

import * as ElementsComponents from './components.js';

function renderSwatch(input: Partial<ElementsComponents.LinkSwatch.LinkSwatchInput> = {}, container?: HTMLElement) {
  const target = container ?? document.createElement('div');
  if (!container) {
    renderElementIntoDOM(target);
  }
  const onLinkActivate = input.onLinkActivate ?? sinon.spy();
  Lit.render(ElementsComponents.LinkSwatch.renderLinkSwatch({
    text: 'link',
    isDefined: true,
    onLinkActivate,
    ...input,
  }),
             target);
  const button = target.querySelector('button');
  assert.exists(button);
  return {target, button, onLinkActivate};
}

function assertLinkSwatch(target: HTMLElement, expected: {
  text: string|null,
  title: string|null,
  isDefined: boolean,
}) {
  const link = target.querySelector('button');

  assert.strictEqual(link!.classList.contains('undefined'), !expected.isDefined,
                     'The link only has the class undefined when the property is undefined');
  assert.strictEqual(link!.getAttribute('title'), expected.title, 'The link has the right tooltip');
  assert.strictEqual(link!.textContent, expected.text, 'The link has the right text content');
}

describe('LinkSwatch', () => {
  setupLocaleHooks();

  it('renders a simple text', () => {
    const {target} = renderSwatch({
      text: 'test',
      isDefined: true,
      jslogContext: 'test',
    });

    assertLinkSwatch(target, {
      text: 'test',
      title: null,
      isDefined: true,
    });
  });

  it('renders a missing text', () => {
    const {target} = renderSwatch({
      text: 'test',
      title: 'test is not defined',
      isDefined: false,
      jslogContext: 'test',
    });

    assertLinkSwatch(target, {
      text: 'test',
      title: 'test is not defined',
      isDefined: false,
    });
  });

  it('calls the onLinkActivate callback with trimmed text', () => {
    const onLinkActivate = sinon.spy();
    const {button} = renderSwatch({
      text: ' testHandler ',
      isDefined: true,
      jslogContext: 'test',
      onLinkActivate,
    });

    button.click();

    sinon.assert.calledOnceWithExactly(onLinkActivate, 'testHandler');
  });

  it('renders a defined link with tooltipId and jslogContext', () => {
    const {button} = renderSwatch({tooltipId: 'tooltip-id', jslogContext: 'test'});

    assert.strictEqual(button.textContent.trim(), 'link');
    assert.isFalse(button.disabled);
    assert.isFalse(button.classList.contains('undefined'));
    assert.isTrue(button.classList.contains('link-swatch-link'));
    assert.strictEqual(button.getAttribute('role'), 'link');
    assert.strictEqual(button.getAttribute('aria-details'), 'tooltip-id');
    assert.strictEqual(button.getAttribute('tabindex'), '-1');
    assert.isNull(button.getAttribute('title'));
    assert.isNotNull(button.getAttribute('jslog'));
  });

  it('renders an undefined link', () => {
    const {button} = renderSwatch({isDefined: false, title: 'not defined'});

    assert.isTrue(button.disabled);
    assert.isTrue(button.classList.contains('undefined'));
    assert.strictEqual(button.getAttribute('title'), 'not defined');
    assert.isNull(button.getAttribute('aria-details'));
    assert.isNull(button.getAttribute('tabindex'));
    assert.isNull(button.getAttribute('jslog'));
  });

  it('activates on primary click only', () => {
    const onLinkActivate = sinon.spy();
    const {button} = renderSwatch({onLinkActivate});

    dispatchClickEvent(button, {button: 2});
    sinon.assert.notCalled(onLinkActivate);

    dispatchClickEvent(button, {button: 0});
    sinon.assert.calledOnce(onLinkActivate);
  });

  it('activates on Enter and Space keys only', () => {
    const onLinkActivate = sinon.spy();
    const {button} = renderSwatch({onLinkActivate});

    dispatchKeyDownEvent(button, {key: 'a'});
    sinon.assert.notCalled(onLinkActivate);

    dispatchKeyDownEvent(button, {key: 'Enter'});
    dispatchKeyDownEvent(button, {key: ' '});
    sinon.assert.calledTwice(onLinkActivate);
  });

  it('does not activate an undefined link', () => {
    const onLinkActivate = sinon.spy();
    const {button} = renderSwatch({isDefined: false, onLinkActivate});

    dispatchKeyDownEvent(button, {key: 'Enter'});
    sinon.assert.notCalled(onLinkActivate);
  });

  describe('screenshots', () => {
    it('renders a defined link swatch', async () => {
      const container = document.createElement('div');
      container.style.padding = '4px';
      renderElementIntoDOM(container, {includeCommonStyles: true});
      renderSwatch({
        text: '--my-var',
        isDefined: true,
        jslogContext: 'test',
      },
                   container);

      await assertScreenshot('inline_editor/link_swatch_defined.png');
    });

    it('renders an undefined link swatch', async () => {
      const container = document.createElement('div');
      container.style.padding = '4px';
      renderElementIntoDOM(container, {includeCommonStyles: true});
      renderSwatch({
        text: '--undefined-var',
        title: '--undefined-var is not defined',
        isDefined: false,
        jslogContext: 'test',
      },
                   container);

      await assertScreenshot('inline_editor/link_swatch_undefined.png');
    });
  });
});

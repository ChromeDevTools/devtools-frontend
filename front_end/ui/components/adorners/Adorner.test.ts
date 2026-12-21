// Copyright 2020 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import type * as Platform from '../../../core/platform/platform.js';
import {assertScreenshot, raf, renderElementIntoDOM} from '../../../testing/DOMHelpers.js';

import * as Adorners from './adorners.js';

const ADORNER_TAG_NAME = 'DEVTOOLS-ADORNER';

describe('Adorner', () => {
  function assertIsAdorner(element: HTMLElement) {
    assert.strictEqual(element.tagName, ADORNER_TAG_NAME, `element tag name is not ${ADORNER_TAG_NAME}`);
    assert.instanceOf(element, Adorners.Adorner.Adorner, 'element is not an instance of Adorner');
    assert.strictEqual(
        Object.getPrototypeOf(element), Adorners.Adorner.Adorner.prototype,
        'element is not on Adorner\'s prototype chain');
  }

  it('can be created by document.createElement', () => {
    const adorner = document.createElement('devtools-adorner');
    assertIsAdorner(adorner);
  });

  it('can interact as a toggle button with proper ARIA setup', () => {
    const ariaLabelDefault = 'adorner toggled on' as Platform.UIString.LocalizedString;
    const ariaLabelActive = 'adorner toggled off' as Platform.UIString.LocalizedString;

    const content = document.createElement('span');
    const adorner = new Adorners.Adorner.Adorner();
    adorner.name = ariaLabelDefault;
    adorner.append(content);
    assert.isNull(adorner.getAttribute('role'), 'non-interactive adorner had wrong aria role value');

    adorner.setAttribute('toggleable', 'true');

    // Adorner no longer handles clicks and keydowns automatically.
    // We simulate the consumer (like DOMTreeElementWidget) handling logic.
    const clickListener = () => {
      if (adorner.isActive()) {
        adorner.setAttribute('active', 'false');
        adorner.setAttribute('aria-label', ariaLabelDefault);
      } else {
        adorner.setAttribute('active', 'true');
        adorner.setAttribute('aria-label', ariaLabelActive);
      }
    };
    adorner.addEventListener('click', clickListener);

    // Initial state check after setting toggleable (should be inactive)
    assert.strictEqual(
        adorner.getAttribute('aria-pressed'), 'false',
        'toggle adorner didn\'t have correct initial aria-pressed value');

    // Simulate Click
    adorner.click();
    assert.strictEqual(
        adorner.getAttribute('aria-label'), ariaLabelActive,
        'interactive adorner didn\'t have correct active aria-label value');
    assert.strictEqual(
        adorner.getAttribute('role'), 'button', 'interactive adorner didn\'t have correct aria role setup');
    assert.strictEqual(
        adorner.getAttribute('aria-pressed'), 'true', 'toggle adorner didn\'t have correct active aria-pressed value');

    // Simulate toggle OFF
    adorner.click();
    assert.strictEqual(
        adorner.getAttribute('aria-label'), ariaLabelDefault,
        'interactive adorner didn\'t have correct inactive aria-label value');
    assert.strictEqual(
        adorner.getAttribute('aria-pressed'), 'false',
        'toggle adorner didn\'t have correct inactive aria-pressed value');
  });

  it('can be toggled programmatically', () => {
    const content = document.createElement('span');
    const adorner = new Adorners.Adorner.Adorner();
    adorner.name = 'foo';
    adorner.setAttribute('toggleable', 'true');
    adorner.append(content);
    assert.strictEqual(
        adorner.getAttribute('aria-pressed'), 'false',
        'toggle adorner didn\'t have correct initial aria-pressed value');

    adorner.setAttribute('active', 'true');
    assert.strictEqual(
        adorner.getAttribute('aria-pressed'), 'true', 'toggle adorner didn\'t have correct active aria-pressed value');
  });

  it('renders default, active, bare text, and overridden font-size adorners', async () => {
    const container = document.createElement('div');
    container.style.display = 'inline-flex';
    container.style.alignItems = 'center';
    container.style.gap = 'var(--sys-size-4)';
    container.style.padding = 'var(--sys-size-5)';

    const defaultAdorner = new Adorners.Adorner.Adorner();
    defaultAdorner.name = 'grid';
    const defaultLabel = document.createElement('span');
    defaultLabel.textContent = 'grid';
    defaultAdorner.append(defaultLabel);

    const activeAdorner = new Adorners.Adorner.Adorner();
    activeAdorner.name = 'flex';
    activeAdorner.setAttribute('toggleable', 'true');
    activeAdorner.setAttribute('active', 'true');
    const activeLabel = document.createElement('span');
    activeLabel.textContent = 'flex';
    activeAdorner.append(activeLabel);

    const bareTextAdorner = new Adorners.Adorner.Adorner();
    bareTextAdorner.name = 'Enabled';
    bareTextAdorner.textContent = 'Enabled';

    const countAdorner = new Adorners.Adorner.Adorner();
    countAdorner.name = 'count';
    countAdorner.style.setProperty('--override-adorner-font-size', 'var(--sys-typescale-body5-size)');
    const countLabel = document.createElement('span');
    countLabel.textContent = '2';
    countAdorner.append(countLabel);

    container.append(defaultAdorner, activeAdorner, bareTextAdorner, countAdorner);
    renderElementIntoDOM(container, {includeCommonStyles: true, width: 300, height: 48});
    await raf();

    await assertScreenshot('adorners/adorner_states.png');
  });
});

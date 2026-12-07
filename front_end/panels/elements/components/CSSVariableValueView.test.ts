// Copyright 2023 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import {renderElementIntoDOM} from '../../../testing/DOMHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../../testing/LocaleHelpers.js';

import * as ElementsComponents from './components.js';

describe('CSSVariableValueView', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  it('renders right tooltip', () => {
    const view = new ElementsComponents.CSSVariableValueView.CSSVariableValueView();
    view.variableName = '--var-name';
    view.value = 'pink';
    renderElementIntoDOM(view);

    assert.strictEqual(view.contentElement.querySelector('.variable-value-popup-wrapper')!.textContent!.trim(), 'pink');
  });
});

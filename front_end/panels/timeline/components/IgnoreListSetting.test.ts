// Copyright 2024 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {after, before, beforeEach, describe, it} from 'mocha';

import * as Common from '../../../core/common/common.js';
import * as Platform from '../../../core/platform/platform.js';
import * as Workspace from '../../../models/workspace/workspace.js';
import {
  assertScreenshot,
  dispatchBlurEvent,
  dispatchFocusEvent,
  dispatchInputEvent,
  dispatchKeyDownEvent,
  doubleRaf,
  getElementWithinComponent,
  renderElementIntoDOM,
} from '../../../testing/DOMHelpers.js';
import {deinitializeGlobalVars, initializeGlobalVars} from '../../../testing/EnvironmentHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../../testing/LocaleHelpers.js';
import * as Dialogs from '../../../ui/components/dialogs/dialogs.js';
import * as UI from '../../../ui/legacy/legacy.js';

import * as TimelineComponents from './components.js';

describe('Ignore List Setting', () => {
  before(async () => await initializeGlobalVars());
  after(async () => await deinitializeGlobalVars());

  async function renderIgnoreListSetting(): Promise<HTMLElement> {
    const component = new TimelineComponents.IgnoreListSetting.IgnoreListSetting();
    renderElementIntoDOM(component);
    await component.updateComplete;
    return component.element;
  }

  function getAllRules(component: HTMLElement): Array<{regex: string, disabled: boolean}> {
    assert.isNotNull(component.shadowRoot);
    const regexRows = component.shadowRoot.querySelectorAll<HTMLElement>('.regex-row');
    return Array.from(regexRows).map(row => {
      const checkboxShadow = row.querySelector('devtools-checkbox')?.shadowRoot;
      assert.exists(checkboxShadow);
      return {
        regex: checkboxShadow.querySelector('label')?.deepTextContent().trim() ?? '',
        disabled: !checkboxShadow.querySelector('input')?.checked,
      };
    });
  }

  function getNewRegexInput(component: HTMLElement): HTMLInputElement {
    assert.isNotNull(component.shadowRoot);
    const newRegexInput = component.shadowRoot.querySelector<HTMLInputElement>('.new-regex-text-input');
    assert.exists(newRegexInput);
    return newRegexInput;
  }
  before(() => {
    Workspace.IgnoreListManager.IgnoreListManager.instance({forceNew: true});
  });
  beforeEach(() => {
    const regexPatterns = getIgnoredRegexes();
    // There is a default rule `/node_modules/|^node:`, So let's remove it for less confusion.
    // Also this will clear the ignore list so each test can be individual.
    regexPatterns.length = 0;
  });

  it('Able to render the ignore listed rules', async () => {
    ignoreRegex('rule 1');

    const component = await renderIgnoreListSetting();
    const ignoredRules = getAllRules(component);

    assert.lengthOf(ignoredRules, 1);
    assert.deepEqual(ignoredRules[0].regex, 'rule 1');
    assert.isFalse(ignoredRules[0].disabled);

    // Check the remove buttons are rendered
    assert.isNotNull(component.shadowRoot);
    const regexRowsElements = component.shadowRoot.querySelectorAll<HTMLElement>('.regex-row');
    Array.from(regexRowsElements).forEach(row => {
      const removeButton = row.querySelector('devtools-button');
      assert.exists(removeButton);
    });
  });

  it('Able to render the disabled ignore listed rules', async () => {
    ignoreRegex('rule 1');
    disableIgnoreRegex('rule 1');

    const component = await renderIgnoreListSetting();
    const ignoredRules = getAllRules(component);

    // There is a default rule `/node_modules/|/bower_components/`
    assert.lengthOf(ignoredRules, 1);
    assert.deepEqual(ignoredRules[0].regex, 'rule 1');
    assert.isTrue(ignoredRules[0].disabled);
  });

  it('Able to toggle the disable status of an ignore listed rules', async () => {
    ignoreRegex('rule 1');
    const component = await renderIgnoreListSetting();

    assert.isNotNull(component.shadowRoot);
    const regexRows = component.shadowRoot.querySelectorAll<HTMLElement>('.regex-row');
    // Add sanity checks to make sure the rule is enabled before toggling.
    assert.isFalse(isIgnoreRegexDisabled('rule 1'));

    const rule1CheckBox = regexRows[0].querySelector('devtools-checkbox')?.shadowRoot?.querySelector('input');
    rule1CheckBox?.click();
    assert.isTrue(isIgnoreRegexDisabled('rule 1'));
  });

  it('Able to remove an ignore list rule', async () => {
    ignoreRegex('rule 1');
    const component = await renderIgnoreListSetting();

    assert.isNotNull(component.shadowRoot);
    const regexRows = component.shadowRoot.querySelectorAll<HTMLElement>('.regex-row');
    // Add sanity checks to make sure 'rule 1' exists.
    assert.isTrue(isRegexInIgnoredList('rule 1'));

    const rule1RemoveButton = regexRows[0].querySelector('devtools-button');
    rule1RemoveButton?.click();
    assert.isFalse(isRegexInIgnoredList('rule 1'));
  });

  it('Able to render the add new regex row correctly', async () => {
    const component = await renderIgnoreListSetting();
    assert.isNotNull(component.shadowRoot);

    const newRegexRows = component.shadowRoot.querySelectorAll<HTMLElement>('.new-regex-row');
    // There should only be one add new regex row.
    assert.lengthOf(newRegexRows, 1);
    // There are two elements, one is checkbox, one is the input
    const newRegexCheckboxes = newRegexRows[0].querySelectorAll('devtools-checkbox');
    assert.lengthOf(newRegexCheckboxes, 1);
    const newRegexInputs = newRegexRows[0].querySelectorAll<HTMLInputElement>('.new-regex-text-input');
    assert.lengthOf(newRegexInputs, 1);
  });

  it('Able to add an ignore list rule', async () => {
    // Now there should only by 1 rule (`/node_modules/|/bower_components/`)
    assert.isFalse(isRegexInIgnoredList('rule 1'));

    const component = await renderIgnoreListSetting();
    const newRegexInput = getNewRegexInput(component);

    newRegexInput.value = 'rule 1';
    dispatchBlurEvent(newRegexInput);

    assert.isTrue(isRegexInIgnoredList('rule 1'));
  });

  it('Do not add a duplicate ignore list rule', async () => {
    ignoreRegex('rule 1');
    disableIgnoreRegex('rule 1');
    assert.isTrue(isIgnoreRegexDisabled('rule 1'));

    const component = await renderIgnoreListSetting();
    const newRegexInput = getNewRegexInput(component);

    newRegexInput.value = 'rule 1';
    dispatchBlurEvent(newRegexInput);

    assert.isFalse(isIgnoreRegexDisabled('rule 1'));
  });

  describe('preview the result', () => {
    it('Add an empty regex when focusing on the input', async () => {
      const regexPatterns = getIgnoredRegexes();
      assert.lengthOf(regexPatterns, 0);

      const component = await renderIgnoreListSetting();
      const newRegexInput = getNewRegexInput(component);

      dispatchFocusEvent(newRegexInput);
      assert.lengthOf(regexPatterns, 1);

      // We need this to simulate the 'finish editing', so it can remove the temp regex. Otherwise the future tests will
      // be messed up.
      // The 'finish editing' part will be tested later
      dispatchBlurEvent(newRegexInput);
    });

    it('Update the regex when user typing', async () => {
      const regexPatterns = getIgnoredRegexes();
      assert.lengthOf(regexPatterns, 0);

      const component = await renderIgnoreListSetting();
      const newRegexInput = getNewRegexInput(component);

      dispatchFocusEvent(newRegexInput);
      assert.lengthOf(regexPatterns, 1);
      // After the focus event, the temp regex (last one) is still empty.
      assert.strictEqual(regexPatterns[0].pattern, '');
      // Simulate user's typing
      newRegexInput.value = 'r';
      dispatchInputEvent(newRegexInput);
      // After the input event, the temp regex (last one) is updated.
      assert.strictEqual(regexPatterns[0].pattern, 'r');

      // We need this to simulate the 'finish editing' with empty input, so it can remove the temp regex. Otherwise the
      // future tests will be messed up.
      // The 'finish editing' part will be tested later
      newRegexInput.value = '';
      dispatchBlurEvent(newRegexInput);
    });

    it('Add the regex when user finish typing', async () => {
      const regexPatterns = getIgnoredRegexes();
      assert.lengthOf(regexPatterns, 0);

      const component = await renderIgnoreListSetting();
      const newRegexInput = getNewRegexInput(component);

      dispatchFocusEvent(newRegexInput);
      newRegexInput.value = 'rule 1';
      assert.lengthOf(regexPatterns, 1);

      dispatchBlurEvent(newRegexInput);
      // When add a valid rule, the temp regex won't be removed.
      assert.lengthOf(regexPatterns, 1);
      assert.strictEqual(regexPatterns[0].pattern, 'rule 1');
    });

    it('Remove the invalid regex when user finish typing', async () => {
      ignoreRegex('rule 1');

      const regexPatterns = getIgnoredRegexes();
      assert.lengthOf(regexPatterns, 1);

      const component = await renderIgnoreListSetting();
      const newRegexInput = getNewRegexInput(component);

      dispatchFocusEvent(newRegexInput);
      // This is a duplicate rule, so it is invalid.
      newRegexInput.value = 'rule 1';
      assert.lengthOf(regexPatterns, 2);

      dispatchBlurEvent(newRegexInput);
      // When add an invalid rule, the temp regex will be removed.
      assert.lengthOf(regexPatterns, 1);
    });

    it('Clear the input when `Escape` is pressed', async () => {
      ignoreRegex('rule 1');

      const component = await renderIgnoreListSetting();
      const newRegexInput = getNewRegexInput(component);

      dispatchKeyDownEvent(newRegexInput, {key: Platform.KeyboardUtilities.ESCAPE_KEY});
      // When add an invalid rule, the temp regex will be removed.
      assert.strictEqual('', newRegexInput.value);
    });
  });

  it('renders expanded ignore list dialog', async () => {
    ignoreRegex('/node_modules/|^node:');
    ignoreRegex('/vendor/.*\\.js$');
    ignoreRegex('/analytics\\.js$');
    disableIgnoreRegex('/analytics\\.js$');

    const container = renderElementIntoDOM(new UI.Widget.VBox(), {
      includeCommonStyles: true,
      width: 400,
      height: 320,
    });
    container.element.style.alignItems = 'flex-end';
    container.element.style.paddingRight = '32px';

    const component = new TimelineComponents.IgnoreListSetting.IgnoreListSetting();
    component.show(container.contentElement);
    await component.updateComplete;

    const buttonDialog =
        getElementWithinComponent(component.element, 'devtools-button-dialog', Dialogs.ButtonDialog.ButtonDialog);
    buttonDialog.setBoundingElementForTesting(container.element);

    const animated = new Promise<void>(resolve => {
      buttonDialog.addEventListener(Dialogs.Dialog.AnimationEndedEvent.eventName, () => resolve(), {once: true});
    });
    buttonDialog.click();
    await animated;
    await component.updateComplete;
    await doubleRaf();

    await assertScreenshot('timeline/ignore_list_setting.png');
  });
});

describe('Pattern validator', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  it('Can validate the valid pattern', () => {
    const validPattern = '^hello$';
    const result = TimelineComponents.IgnoreListSetting.regexInputIsValid(validPattern);
    assert.isTrue(result);
  });

  it('Returns false for the empty pattern', () => {
    const emptyPattern = '';
    const result = TimelineComponents.IgnoreListSetting.regexInputIsValid(emptyPattern);
    assert.isFalse(result);
  });

  it('Returns false for the invalid pattern', () => {
    const invalidPattern = '[';
    const result = TimelineComponents.IgnoreListSetting.regexInputIsValid(invalidPattern);
    assert.isFalse(result);
  });
});

function getIgnoredRegexes(): Common.Settings.RegExpSettingItem[] {
  return (Common.Settings.Settings.instance().resolve(
              Workspace.IgnoreListManager.skipStackFramesPatternSettingDescriptor) as Common.Settings.RegExpSetting)
      .getAsArray();
}

function ignoreRegex(regexValue: string): void {
  const regexPatterns = getIgnoredRegexes();
  regexPatterns.push({pattern: regexValue, disabled: false});
}

function disableIgnoreRegex(regexValue: string): void {
  const regexPatterns = getIgnoredRegexes();
  for (const regexPattern of regexPatterns) {
    if (regexPattern.pattern === regexValue) {
      regexPattern.disabled = true;
      break;
    }
  }
}

function isIgnoreRegexDisabled(regexValue: string): boolean {
  const regexPatterns = getIgnoredRegexes();
  for (const regexPattern of regexPatterns) {
    if (regexPattern.pattern === regexValue) {
      return regexPattern.disabled ?? false;
    }
  }
  return false;
}

/**
 * Returns if the regex is in the ignore list, no matter if it is disabled.
 */
function isRegexInIgnoredList(regexValue: string): boolean {
  const regexPatterns = getIgnoredRegexes();
  for (const regexPattern of regexPatterns) {
    if (regexPattern.pattern === regexValue) {
      return true;
    }
  }
  return false;
}

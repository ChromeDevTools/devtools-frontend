// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Common from '../../core/common/common.js';
import {assertScreenshot, renderElementIntoDOM} from '../../testing/DOMHelpers.js';
import {updateHostConfig} from '../../testing/EnvironmentHelpers.js';
import {setupGlobalTestUniverseHooks} from '../../testing/GlobalUniverseHelpers.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {createViewFunctionStub} from '../../testing/ViewFunctionHelpers.js';
import * as NetworkForward from '../network/forward/forward.js';

import * as Settings from './settings.js';

const {BackendLinkingSettingsTab, DEFAULT_VIEW} = Settings.BackendLinkingSettingsTab;

describe('BackendLinkingSettingsTab presenter', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  setupRuntimeHooks();
  beforeEach(() => {
    updateHostConfig({
      devToolsNetworkBackendLinking: {enabled: true},
    });
  });

  it('validates rules and handles modifiers', async () => {
    const res = Common.Settings.Settings.instance().maybeResolve(
        NetworkForward.BackendLinking.backendLinkingRulesSettingDescriptor);
    if (!('setting' in res)) {
      assert.fail('Expected setting to be available');
    }
    const setting = res.setting;
    setting.set([]);

    const view = createViewFunctionStub(BackendLinkingSettingsTab);
    const tab = new BackendLinkingSettingsTab(undefined, view);
    tab.wasShown();
    await view.nextInput;

    assert.deepEqual(view.input.rules, []);

    // 1. onAddRule validity checks: invalid rules are shown in the view for validation UI, but not saved to the setting.
    const invalidRules: NetworkForward.BackendLinking.BackendLinkingRule[] = [
      {urlPattern: '', targetUrlTemplate: 'https://apm.example.com/${traceId}', label: 'Rule'},
      {urlPattern: 'ht tp://invalid', targetUrlTemplate: 'https://apm.example.com/${traceId}', label: 'Rule'},
      {urlPattern: 'https://example.com/*', targetUrlTemplate: '', label: 'Rule'},
      {
        urlPattern: 'https://example.com/*',
        targetUrlTemplate: 'https://apm.example.com/no-placeholder',
        label: 'Rule',
      },
      {urlPattern: 'https://example.com/*', targetUrlTemplate: 'https://apm.example.com/${traceId}', label: ''},
    ];
    for (const invalidRule of invalidRules) {
      view.input.onAddRule(invalidRule);
      assert.lengthOf(setting.get(), 0);
      await view.nextInput;
      assert.deepEqual(view.input.rules, [invalidRule]);

      view.input.onDeleteRule(invalidRule);
      await view.nextInput;
      assert.deepEqual(view.input.rules, []);
    }

    // 2. onAddRule with a valid rule adds the rule.
    const validRule: NetworkForward.BackendLinking.BackendLinkingRule = {
      urlPattern: 'https://example.com/*',
      targetUrlTemplate: 'https://apm.example.com/${traceId}',
      label: 'APM Trace',
    };
    view.input.onAddRule(validRule);
    assert.deepEqual(setting.get(), [validRule]);
    await view.nextInput;
    assert.deepEqual(view.input.rules, [validRule]);

    // 3. onUpdateRule validity checks: invalid updates are shown in the view, but not saved to the setting.
    let currentRule = validRule;
    for (const invalidUpdate of invalidRules) {
      view.input.onUpdateRule(currentRule, invalidUpdate);
      assert.lengthOf(setting.get(), 0);
      await view.nextInput;
      assert.deepEqual(view.input.rules, [invalidUpdate]);
      currentRule = invalidUpdate;
    }

    // 4. onUpdateRule with a valid rule updates the rule and saves it to the setting.
    const updatedRule: NetworkForward.BackendLinking.BackendLinkingRule = {
      urlPattern: 'https://example.org/api/*',
      targetUrlTemplate: 'https://apm.example.org/trace/${spanId}',
      label: 'Updated Label',
    };
    view.input.onUpdateRule(currentRule, updatedRule);
    assert.deepEqual(setting.get(), [updatedRule]);
    await view.nextInput;
    assert.deepEqual(view.input.rules, [updatedRule]);

    // 5. onDeleteRule deletes the rule.
    view.input.onDeleteRule(updatedRule);
    assert.deepEqual(setting.get(), []);
    await view.nextInput;
    assert.deepEqual(view.input.rules, []);
  });
});

describe('BackendLinkingSettingsTab view', () => {
  setupLocaleHooks();
  setupGlobalTestUniverseHooks();
  setupRuntimeHooks();
  it('invokes modifiers on create, edit, and delete events', () => {
    const target = document.createElement('div');
    renderElementIntoDOM(target, {includeCommonStyles: true});

    const onAddRule = sinon.stub();
    const onUpdateRule = sinon.stub();
    const onDeleteRule = sinon.stub();

    const rule: NetworkForward.BackendLinking.BackendLinkingRule = {
      urlPattern: 'https://example.com/*',
      targetUrlTemplate: 'https://apm.example.com/${traceId}',
      label: 'Trace Link',
    };

    DEFAULT_VIEW({
      rules: [rule],
      onAddRule,
      onUpdateRule,
      onDeleteRule,
    },
                 undefined, target);

    const dataGrid = target.querySelector('devtools-data-grid');
    assert.exists(dataGrid);

    dataGrid.dispatchEvent(new CustomEvent('create', {
      detail: {
        urlPattern: '  https://example.org/*  ',
        targetUrlTemplate: '  https://trace.org/${requestId}  ',
        label: '  New Rule  ',
      },
    }));
    sinon.assert.calledOnceWithExactly(onAddRule, {
      urlPattern: 'https://example.org/*',
      targetUrlTemplate: 'https://trace.org/${requestId}',
      label: 'New Rule',
    });

    dataGrid.dispatchEvent(new CustomEvent('create', {
      detail: {
        urlPattern: '   ',
        targetUrlTemplate: '',
        label: '',
      },
    }));
    sinon.assert.calledOnce(onAddRule);

    const tbody = target.querySelector('tbody');
    assert.exists(tbody);
    const row = tbody.querySelector('tr');
    assert.exists(row);
    row.dispatchEvent(new CustomEvent('edit', {
      detail: {
        columnId: 'label',
        valueBeforeEditing: 'Trace Link',
        newText: '  Edited Label  ',
      },
    }));
    sinon.assert.calledOnceWithExactly(onUpdateRule, rule, {
      ...rule,
      label: 'Edited Label',
    });

    row.dispatchEvent(new CustomEvent('delete'));
    sinon.assert.calledOnceWithExactly(onDeleteRule, rule);
  });

  it('renders table with and without validation issues and matches screenshot', async () => {
    const target = document.createElement('div');
    renderElementIntoDOM(target, {includeCommonStyles: true, width: 800, height: 750});

    DEFAULT_VIEW({
      rules: [
        {
          urlPattern: 'https://example.com/*',
          targetUrlTemplate: 'https://apm.example.com/traces/${traceId}',
          label: 'Valid Rule',
        },
        {
          urlPattern: '',
          targetUrlTemplate: '',
          label: '',
        },
        {
          urlPattern: 'ht tp://invalid url',
          targetUrlTemplate: 'https://apm.example.com/traces/no-placeholder',
          label: 'Invalid Format',
        },
      ],
      onAddRule: () => {},
      onUpdateRule: () => {},
      onDeleteRule: () => {},
    },
                 undefined, target);

    await assertScreenshot('settings/backend_linking_settings_tab.png');
  });
});

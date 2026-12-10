// Copyright 2026 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {describe, it} from 'mocha';

import {
  A11Y_AUDIT_RULE_OVERRIDES,
  assertNoAxeViolations,
  DISABLED_RULES,
  formatAxeViolations,
  getAxeViolations,
  requestA11yAudit,
  takeRequestedA11yAudit,
} from './AxeHelpers.js';
import {assertTestDOMIsAccessible, renderElementIntoDOM} from './DOMHelpers.js';

function fragment(html: string): HTMLElement {
  const root = document.createElement('div');
  root.innerHTML = html;
  return root;
}

async function assertThrowsAsync(fn: () => Promise<unknown>): Promise<Error> {
  try {
    await fn();
  } catch (error) {
    assert.instanceOf(error, Error);
    return error;
  }
  assert.fail('Expected the promise to reject');
}

describe('AxeHelpers', () => {
  describe('A11Y_AUDIT_RULE_OVERRIDES', () => {
    it('only re-enables aria-toggle-field-name, which DISABLED_RULES turns off', () => {
      assert.deepEqual(Object.entries(A11Y_AUDIT_RULE_OVERRIDES), [['aria-toggle-field-name', {enabled: true}]]);
      assert.deepEqual(DISABLED_RULES['aria-toggle-field-name'], {enabled: false});
    });

    it('keeps noisy rules disabled', () => {
      assert.doesNotHaveAnyKeys(A11Y_AUDIT_RULE_OVERRIDES,
                                ['aria-required-children', 'aria-input-field-name', 'color-contrast']);
    });

    it('lets aria-toggle-field-name catch an unnamed switch that the default rule set misses', async () => {
      const root = renderElementIntoDOM(fragment('<div role="switch" aria-checked="false" tabindex="0"></div>'));
      assert.isEmpty(await getAxeViolations(root));
      const violations = await getAxeViolations(root, A11Y_AUDIT_RULE_OVERRIDES);
      assert.deepEqual(violations.map(violation => violation.ruleId), ['aria-toggle-field-name']);
    });

    it('keeps aria-input-field-name opt-in per test', async () => {
      const root = renderElementIntoDOM(fragment('<div role="combobox" aria-expanded="false" tabindex="0"></div>'));
      assert.isEmpty(await getAxeViolations(root, A11Y_AUDIT_RULE_OVERRIDES));
      const error = await assertThrowsAsync(
          () => assertNoAxeViolations(root, {rules: {'aria-input-field-name': {enabled: true}}}));
      assert.include(error.message, 'aria-input-field-name');
    });

    it('does not flag named switches and comboboxes', async () => {
      const root = renderElementIntoDOM(fragment([
        '<div role="switch" aria-checked="true" aria-label="Enable" tabindex="0"></div>',
        '<div role="combobox" aria-expanded="false" aria-label="Filter" tabindex="0"></div>',
      ].join('')));
      await assertNoAxeViolations(root);
    });
  });

  describe('assertNoAxeViolations', () => {
    it('throws with every violation formatted by rule, node and summary', async () => {
      const root = renderElementIntoDOM(fragment('<img class="unlabeled" src="">'));
      const error = await assertThrowsAsync(() => assertNoAxeViolations(root));
      assert.include(error.message, 'axe found');
      assert.include(error.message, 'image-alt');
      assert.include(error.message, '<img class="unlabeled" src="">');
      assert.include(error.message, 'Fix any of the following');
    });

    it('audits shadow roots through their host', async () => {
      const host = document.createElement('div');
      const shadow = host.attachShadow({mode: 'open'});
      shadow.innerHTML = '<button></button>';
      renderElementIntoDOM(host);
      const error = await assertThrowsAsync(() => assertNoAxeViolations(shadow));
      assert.include(error.message, 'button-name');
    });

    it('skips disconnected elements', async () => {
      await assertNoAxeViolations([document.createElement('img'), fragment('<button></button>')]);
    });

    it('audits every connected element in an array that also has disconnected ones', async () => {
      const unnamedButton = renderElementIntoDOM(fragment('<button></button>'));
      const unlabeledImage = renderElementIntoDOM(fragment('<img src="">'), {allowMultipleChildren: true});
      const error = await assertThrowsAsync(
          () => assertNoAxeViolations(
              [document.createElement('img'), unnamedButton, fragment('<a></a>'), unlabeledImage]));
      assert.include(error.message, 'button-name');
      assert.include(error.message, 'image-alt');
    });

    it('audits connected leaf elements passed directly', async () => {
      const button = renderElementIntoDOM(document.createElement('button'));
      const error = await assertThrowsAsync(() => assertNoAxeViolations(button));
      assert.include(error.message, 'button-name');
    });
  });

  describe('formatAxeViolations', () => {
    it('truncates long node HTML', () => {
      const message = formatAxeViolations([{
        ruleId: 'button-name',
        ruleDescription: 'Ensures buttons have discernible text',
        impact: 'critical',
        failedNodes: [{target: ['devtools-foo', 'button'], html: `<button>${'x'.repeat(300)}</button>`}],
      }]);
      assert.include(message, 'axe found 1 accessibility violation(s) on 1 node(s):');
      assert.include(message, '[critical] button-name: Ensures buttons have discernible text');
      assert.include(message, 'devtools-foo >>> button');
      assert.include(message, '…');
      assert.isBelow(message.length, 400);
    });
  });

  describe('opt-in audit requests', () => {
    it('records and clears requests, merging rule overrides', () => {
      assert.isNull(takeRequestedA11yAudit());
      requestA11yAudit({rules: {'aria-required-children': {enabled: true}}});
      requestA11yAudit({rules: {region: {enabled: false}}});
      assert.deepEqual(takeRequestedA11yAudit(), {
        rules: {'aria-required-children': {enabled: true}, region: {enabled: false}},
      });
      assert.isNull(takeRequestedA11yAudit());
    });

    it('is requested by renderElementIntoDOM({auditA11y})', () => {
      renderElementIntoDOM(fragment('<button>OK</button>'), {auditA11y: true});
      assert.deepEqual(takeRequestedA11yAudit(), {rules: {}});
    });

    it('passes the root afterEach audit for an accessible test DOM', () => {
      renderElementIntoDOM(fragment('<button>OK</button><input type="checkbox" aria-label="Check">'),
                           {auditA11y: true});
    });

    it('skips an empty test container', async () => {
      await assertTestDOMIsAccessible();
    });

    it('audits open glass panes together with the test container', async () => {
      renderElementIntoDOM(fragment('<button>OK</button>'));
      const pane = fragment('<button></button>');
      pane.setAttribute('data-devtools-glass-pane', '');
      // eslint-disable-next-line @devtools/no-document-body-mutation
      document.body.appendChild(pane);
      const error = await assertThrowsAsync(() => assertTestDOMIsAccessible());
      assert.include(error.message, 'button-name');
    });
  });
});

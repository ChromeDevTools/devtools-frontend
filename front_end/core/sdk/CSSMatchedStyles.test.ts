// Copyright 2022 The Chromium Authors
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

import {assert} from 'chai';
import {beforeEach, describe, it} from 'mocha';
import sinon from 'sinon';

import * as Protocol from '../../generated/protocol.js';
import {setupLocaleHooks} from '../../testing/LocaleHelpers.js';
import {MockCDPConnection} from '../../testing/MockCDPConnection.js';
import {setupRuntimeHooks} from '../../testing/RuntimeHelpers.js';
import {setupSettingsHooks} from '../../testing/SettingsHelpers.js';
import {getMatchedStyles, ruleMatch} from '../../testing/StyleHelpers.js';
import {TestUniverse} from '../../testing/TestUniverse.js';
import * as Platform from '../platform/platform.js';

import * as SDK from './sdk.js';

describe('CSSMatchedStyles', () => {
  setupLocaleHooks();
  setupSettingsHooks();
  setupRuntimeHooks();

  let universe: TestUniverse;
  let connection: MockCDPConnection;

  beforeEach(() => {
    connection = new MockCDPConnection();
    universe = new TestUniverse();
  });

  describe('computeCSSVariable', () => {
    const testCssValueEquals = async (text: string, expectedValue: unknown) => {
      const matchedStyles = await getMatchedStyles({
        connection,
        matchedPayload: [
          ruleMatch('div',
                    [
                      {name: '--diamond', value: 'var(--diamond-a) var(--diamond-b)'},
                      {name: '--diamond-a', value: 'var(--foo)'},
                      {name: '--diamond-b', value: 'var(--foo)'},
                      {name: '--foo', value: 'active-foo'},
                      {name: '--baz', value: 'active-baz !important', important: true},
                      {name: '--baz', value: 'passive-baz'},
                      {name: '--use-baz', value: 'var(--baz)'},
                      {name: '--dark', value: 'darkgrey'},
                      {name: '--empty', value: ''},
                      {name: '--empty2', value: 'var(--empty)'},
                      {name: '--light', value: 'lightgrey'},
                      {name: '--theme', value: 'var(--dark)'},
                      {name: '--shadow', value: '1px var(--theme)'},
                      {name: '--width', value: '1px'},
                      {name: '--a', value: 'a'},
                      {name: '--b', value: 'var(--a)'},
                      {name: '--valid-fallback', value: 'var(--non-existent, fallback-value)'},
                      {name: '--var-reference-in-fallback', value: 'var(--non-existent, var(--foo))'},
                      {name: '--itself', value: 'var(--itself)'},
                      {name: '--itself-complex', value: '10px var(--itself-complex)'},
                      {name: '--cycle-1', value: 'var(--cycle-2)'},
                      {name: '--cycle-2', value: 'var(--cycle-1)'},
                      {name: '--cycle-a', value: 'var(--cycle-b, 50px)'},
                      {name: '--cycle-b', value: 'var(--cycle-a)'},
                      {name: '--cycle-in-fallback', value: 'var(--non-existent, var(--cycle-a))'},
                      {name: '--non-existent-fallback', value: 'var(--non-existent, var(--another-non-existent))'},
                      {name: '--out-of-cycle', value: 'var(--cycle-2, 20px)'},
                      {name: '--non-inherited', value: 'var(--inherited)'},
                      {name: '--also-inherited-overloaded', value: 'this is overloaded here'},
                      {name: '---', value: 'blue'},
                      {name: '---triple-dash', value: 'var(---)'},
                    ]),
          ruleMatch('html',
                    [
                      {name: '--inherited', value: 'var(--also-inherited-overloaded)'},
                      {name: '--also-inherited-overloaded', value: 'inherited and overloaded'},
                    ]),
        ],
      });

      const actualValue = matchedStyles.computeCSSVariable(matchedStyles.nodeStyles()[0], text)?.value ?? null;
      assert.strictEqual(actualValue, expectedValue);
    };

    it('should correctly compute the value of an expression that uses a variable', async () => {
      await testCssValueEquals('--foo', 'active-foo');
      await testCssValueEquals('--baz', 'active-baz');
      await testCssValueEquals('--does-not-exist', null);
      await testCssValueEquals('--dark', 'darkgrey');
      await testCssValueEquals('--light', 'lightgrey');
      await testCssValueEquals('--theme', 'darkgrey');
      await testCssValueEquals('--shadow', '1px darkgrey');
      await testCssValueEquals('--width', '1px');
      await testCssValueEquals('--diamond', 'active-foo active-foo');
      await testCssValueEquals('--empty', '');
      await testCssValueEquals('--empty2', '');
      await testCssValueEquals('---', 'blue');
      await testCssValueEquals('---triple-dash', 'blue');
    });

    it('does not include !important in the value of a referenced variable', async () => {
      await testCssValueEquals('--use-baz', 'active-baz');
    });

    it('correctly resolves the declaration', async () => {
      const node = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      node.id = 1 as Protocol.DOM.NodeId;
      node.parentNode = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      node.parentNode.id = 2 as Protocol.DOM.NodeId;
      node.parentNode.parentNode = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      node.parentNode.parentNode.id = 3 as Protocol.DOM.NodeId;
      node.parentNode.parentNode.parentNode = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      node.parentNode.parentNode.parentNode.id = 4 as Protocol.DOM.NodeId;

      const matchedStyles = await getMatchedStyles({
        connection,
        node,
        matchedPayload: [ruleMatch('div', [{name: '--foo', value: 'foo1'}])],  // styleFoo1
        inheritedPayload: [
          {
            matchedCSSRules: [ruleMatch('div', [{name: '--bar', value: 'bar'}, {name: '--foo', value: 'foo2'}])],
          },                                                                        // styleFoo2
          {matchedCSSRules: [ruleMatch('div', [{name: '--baz', value: 'baz'}])]},   // styleBaz
          {matchedCSSRules: [ruleMatch('div', [{name: '--foo', value: 'foo3'}])]},  // styleFoo3
        ],
        propertyRules: [{
          origin: Protocol.CSS.StyleSheetOrigin.Regular,
          style: {
            cssProperties: [
              {name: 'syntax', value: '*'},
              {name: 'inherits', value: 'true'},
              {name: 'initial-value', value: 'bar0'},
            ],
            shorthandEntries: [],
          },
          propertyName: {text: '--bar'},
        }],
      });

      // Compute the variable value as it is visible to `startingCascade` and compare with the expectation
      const testComputedVariableValueEquals =
          (name: string, startingCascade: SDK.CSSStyleDeclaration.CSSStyleDeclaration, expectedValue: string,
           expectedDeclaration: SDK.CSSProperty.CSSProperty|SDK.CSSMatchedStyles.CSSRegisteredProperty) => {
            const {value, declaration} = matchedStyles.computeCSSVariable(startingCascade, name)!;
            assert.strictEqual(value, expectedValue);
            assert.strictEqual(declaration.declaration, expectedDeclaration);
          };

      const styles = matchedStyles.nodeStyles();
      const styleFoo1 = styles.find(style => style.allProperties().find(p => p.value === 'foo1'));
      const styleFoo2 = styles.find(style => style.allProperties().find(p => p.value === 'foo2'));
      const styleFoo3 = styles.find(style => style.allProperties().find(p => p.value === 'foo3'));
      const styleBaz = styles.find(style => style.allProperties().find(p => p.value === 'baz'));
      assert.exists(styleFoo1);
      assert.exists(styleFoo2);
      assert.exists(styleFoo3);
      assert.exists(styleBaz);

      testComputedVariableValueEquals('--foo', styleFoo1, 'foo1', styleFoo1.leadingProperties()[0]);
      testComputedVariableValueEquals('--bar', styleFoo1, 'bar', styleFoo2.leadingProperties()[0]);
      testComputedVariableValueEquals('--foo', styleFoo2, 'foo2', styleFoo2.leadingProperties()[1]);
      testComputedVariableValueEquals('--bar', styleFoo3, 'bar0', matchedStyles.registeredProperties()[0]);
      testComputedVariableValueEquals('--foo', styleBaz, 'foo3', styleFoo3.leadingProperties()[0]);
    });

    it('correctly resolves highlight properties', async () => {
      const highlightNode = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      const node = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      const parent = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      const parentHighlight = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      node.id = 1 as Protocol.DOM.NodeId;
      node.parentNode = parent;
      parent.id = 2 as Protocol.DOM.NodeId;
      highlightNode.id = 3 as Protocol.DOM.NodeId;
      highlightNode.parentNode = node;
      parentHighlight.id = 4 as Protocol.DOM.NodeId;
      parentHighlight.parentNode = parent;
      node.pseudoElements.returns(new Map([[Protocol.DOM.PseudoType.Highlight, [highlightNode]]]));
      parent.pseudoElements.returns(new Map([[Protocol.DOM.PseudoType.Highlight, [parentHighlight]]]));

      const matchedStyles = await getMatchedStyles({
        connection,
        node,
        matchedPayload: [ruleMatch('div.b', [{name: '--color', value: 'green'}])],
        inheritedPayload: [
          {
            matchedCSSRules: [ruleMatch('div.a', [{name: '--color', value: 'yellow'}])],
          },
        ],
        pseudoPayload: [
          {
            pseudoType: Protocol.DOM.PseudoType.Highlight,
            pseudoIdentifier: 'highlight-foo',
            matches: [ruleMatch('.b::highlight(highlight-foo)', [{name: '--text-color', value: 'var(--color)'}])],
          },
        ],
        inheritedPseudoPayload: [{
          pseudoElements: [{
            pseudoType: Protocol.DOM.PseudoType.Highlight,
            pseudoIdentifier: 'highlight-foo',
            matches: [ruleMatch('.a::highlight(highlight-foo)',
                                [
                                  {name: '--color', value: 'blue'},
                                ])],
          }],
        }],
      });

      // Compute the variable value as it is visible to `startingCascade` and compare with the expectation
      const testComputedVariableValueEquals =
          (name: string, startingCascade: SDK.CSSStyleDeclaration.CSSStyleDeclaration, expectedValue: string) => {
            const {value} = matchedStyles.computeCSSVariable(startingCascade, name)!;
            assert.strictEqual(value, expectedValue);
          };

      const styles = matchedStyles.customHighlightPseudoStyles('highlight-foo');
      assert.lengthOf(styles, 2);
      const highlightStyle = styles[0];
      testComputedVariableValueEquals('--text-color', highlightStyle, 'green');
    });

    it('correctly resolves variables in pseudo elements', async () => {
      const afterNode = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      const node = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      node.id = 1 as Protocol.DOM.NodeId;
      afterNode.id = 2 as Protocol.DOM.NodeId;
      afterNode.parentNode = node;
      node.pseudoElements.returns(new Map([[Protocol.DOM.PseudoType.After, [afterNode]]]));

      const matchedStyles = await getMatchedStyles({
        connection,
        node,
        matchedPayload: [ruleMatch('div.b', [{name: '--color', value: 'green'}, {name: '--bg-color', value: 'red'}])],
        pseudoPayload: [
          {
            pseudoType: Protocol.DOM.PseudoType.After,
            matches: [ruleMatch('.b::after',
                                [
                                  {name: '--color', value: 'blue'},
                                  {name: '--color2', value: 'var(--color)'},
                                  {name: '--color3', value: 'var(--bg-color)'},
                                ])],
          },
        ],
      });

      // Compute the variable value as it is visible to `startingCascade` and compare with the expectation
      const testComputedVariableValueEquals =
          (name: string, startingCascade: SDK.CSSStyleDeclaration.CSSStyleDeclaration, expectedValue: string) => {
            const {value} = matchedStyles.computeCSSVariable(startingCascade, name)!;
            assert.strictEqual(value, expectedValue);
          };

      const styles = matchedStyles.pseudoStyles(Protocol.DOM.PseudoType.After);
      assert.lengthOf(styles, 1);
      const pseudoStyle = styles[0];
      testComputedVariableValueEquals('--color', pseudoStyle, 'blue');
      testComputedVariableValueEquals('--color2', pseudoStyle, 'blue');
      testComputedVariableValueEquals('--color3', pseudoStyle, 'red');
    });

    describe('cyclic references', () => {
      it('should return `null` when the variable references itself', async () => {
        await testCssValueEquals('--itself', null);
        await testCssValueEquals('--itself-complex', null);
      });

      it('should return `null` when there is a simple cycle (1->2->1)', async () => {
        await testCssValueEquals('--cycle-1', null);
      });

      it('should return `null` if the var reference is inside the cycle', async () => {
        await testCssValueEquals('--cycle-a', null);
      });

      it('should return fallback value if the expression is not inside the cycle', async () => {
        await testCssValueEquals('--out-of-cycle', '20px');
      });
    });

    describe('var references inside fallback', () => {
      it('should resolve a `var()` reference inside fallback value too', async () => {
        await testCssValueEquals('--var-reference-in-fallback', 'active-foo');
      });

      it('should return null when the fallback value contains a cyclic reference', async () => {
        await testCssValueEquals('--cycle-in-fallback', null);
      });

      it('should return null when the fallback value is non existent too', async () => {
        await testCssValueEquals('--non-existent-fallback', null);
      });
    });

    it('should resolve a `var()` reference with nothing else', async () => {
      await testCssValueEquals('--a', 'a');
    });

    it('should resolve a `var()` reference until no `var()` references left', async () => {
      await testCssValueEquals('--b', 'a');
    });

    it('should resolve to fallback if the referenced variable does not exist', async () => {
      await testCssValueEquals('--valid-fallback', 'fallback-value');
    });

    it('should correctly resolve the `var()` reference for complex inheritance case', async () => {
      await testCssValueEquals('--non-inherited', 'inherited and overloaded');
    });

    it('resolves vars with css keywords', async () => {
      const node = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      node.id = 1 as Protocol.DOM.NodeId;
      const parent = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      parent.id = 2 as Protocol.DOM.NodeId;
      node.parentNode = parent;
      const matchedStyles = await getMatchedStyles({
        connection,
        matchedPayload: [ruleMatch('div', [{name: '--color', value: 'inherit'}])],
        inheritedPayload: [{matchedCSSRules: [ruleMatch('div', [{name: '--color', value: 'inherited-color'}])]}],
        node,
      });
      assert.strictEqual(
          matchedStyles.computeCSSVariable(matchedStyles.nodeStyles()[0], '--color')?.value, 'inherited-color');
    });

    it('resolves vars with css keywords and !important', async () => {
      const node = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      node.id = 1 as Protocol.DOM.NodeId;
      const parent = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      parent.id = 2 as Protocol.DOM.NodeId;
      node.parentNode = parent;
      const matchedStyles = await getMatchedStyles({
        connection,
        matchedPayload: [
          ruleMatch('div', [{name: '--color', value: 'inherit !important', important: true}]),
          ruleMatch('div', [{name: '--color', value: 'revert-rule !important', important: true}]),
        ],
        inheritedPayload: [{
          matchedCSSRules: [
            ruleMatch('div', [{name: '--color', value: 'inherited-color !important', important: true}]),
          ],
        }],
        node,
      });
      assert.strictEqual(matchedStyles.computeCSSVariable(matchedStyles.nodeStyles()[0], '--color')?.value,
                         'inherited-color');
    });

    it('resolves vars with unresolved CSS-wide keywords in pseudo elements', async () => {
      const node = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      node.id = 1 as Protocol.DOM.NodeId;
      const parent = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      parent.id = 2 as Protocol.DOM.NodeId;
      node.parentNode = parent;
      node.pseudoElements.returns(new Map());

      const matchedStyles = await getMatchedStyles({
        connection,
        node,
        inheritedPayload: [{
          matchedCSSRules: [ruleMatch(':root',
                                      [
                                        {name: '--sel-inherit', value: 'inherit'},
                                        {name: '--sel-unset', value: 'unset'},
                                        {name: '--sel-revert', value: 'revert'},
                                      ])],
        }],
        pseudoPayload: [{
          pseudoType: Protocol.DOM.PseudoType.Selection,
          matches: [ruleMatch('::selection', [{name: 'color', value: 'var(--sel-inherit)'}])],
        }],
        inheritedPseudoPayload: [{
          pseudoElements: [{
            pseudoType: Protocol.DOM.PseudoType.Selection,
            matches: [ruleMatch('::selection', [{name: '--sel-inherit', value: 'blue'}])],
          }],
        }],
      });

      const selectionStyles = matchedStyles.pseudoStyles(Protocol.DOM.PseudoType.Selection);
      assert.lengthOf(selectionStyles, 2);
      const selectionStyle = selectionStyles[0];
      assert.isNull(matchedStyles.computeCSSVariable(selectionStyle, '--sel-inherit'));
      assert.isNull(matchedStyles.computeCSSVariable(selectionStyle, '--sel-unset'));
      assert.isNull(matchedStyles.computeCSSVariable(selectionStyle, '--sel-revert'));
    });

    it('returns null for unresolved CSS-wide keywords', async () => {
      const node = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      node.id = 1 as Protocol.DOM.NodeId;
      const parent = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      parent.id = 2 as Protocol.DOM.NodeId;
      node.parentNode = parent;
      const matchedStyles = await getMatchedStyles({
        connection,
        matchedPayload: [ruleMatch('div',
                                   [
                                     {name: '--initial', value: 'initial'},
                                     {name: '--inherit', value: 'inherit'},
                                     {name: '--unset', value: 'unset'},
                                     {name: '--revert', value: 'revert'},
                                     {name: '--revert-layer', value: 'revert-layer'},
                                     {name: '--revert-rule', value: 'revert-rule'},
                                     {name: '--reset-inherited', value: 'initial'},
                                     {name: '--registered-no-initial', value: 'initial'},
                                   ])],
        inheritedPayload: [{
          matchedCSSRules: [ruleMatch('div', [{name: '--reset-inherited', value: 'red'}])],
        }],
        cssPropertyRegistrations: [{
          propertyName: '--registered-no-initial',
          inherits: true,
          syntax: '*',
        }],
        node,
      });

      const style = matchedStyles.nodeStyles()[0];
      assert.isNull(matchedStyles.computeCSSVariable(style, '--initial'));
      assert.isNull(matchedStyles.computeCSSVariable(style, '--inherit'));
      assert.isNull(matchedStyles.computeCSSVariable(style, '--unset'));
      assert.isNull(matchedStyles.computeCSSVariable(style, '--revert'));
      assert.isNull(matchedStyles.computeCSSVariable(style, '--revert-layer'));
      assert.isNull(matchedStyles.computeCSSVariable(style, '--revert-rule'));
      assert.isNull(matchedStyles.computeCSSVariable(style, '--reset-inherited'));
      assert.isNull(matchedStyles.computeCSSVariable(style, '--registered-no-initial'));
    });

    it('uses var() fallback when a custom property resolves to an unresolved CSS-wide keyword', async () => {
      const matchedStyles = await getMatchedStyles({
        connection,
        matchedPayload: [ruleMatch('div',
                                   [
                                     {name: '--revert', value: 'revert'},
                                     {name: '--ref-revert', value: 'var(--revert)'},
                                     {name: '--ref-revert-fallback', value: 'var(--revert, fallback)'},
                                   ])],
      });

      const style = matchedStyles.nodeStyles()[0];
      assert.isNull(matchedStyles.computeCSSVariable(style, '--ref-revert'));
      assert.strictEqual(matchedStyles.computeCSSVariable(style, '--ref-revert-fallback')?.value, 'fallback');
    });

    it('preserves empty custom property values inherited via CSS-wide keywords', async () => {
      const node = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      node.id = 1 as Protocol.DOM.NodeId;
      const parent = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      parent.id = 2 as Protocol.DOM.NodeId;
      node.parentNode = parent;
      const matchedStyles = await getMatchedStyles({
        connection,
        matchedPayload: [ruleMatch('div', [{name: '--empty-inherit', value: 'inherit'}])],
        inheritedPayload: [{
          matchedCSSRules: [ruleMatch('div', [{name: '--empty-inherit', value: ''}])],
        }],
        node,
      });

      const style = matchedStyles.nodeStyles()[0];
      assert.strictEqual(matchedStyles.computeCSSVariable(style, '--empty-inherit')?.value, '');
    });

    it('resolves vars with inherited CSS-wide keywords in pseudo elements', async () => {
      const node = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      node.id = 1 as Protocol.DOM.NodeId;
      const parent = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      parent.id = 2 as Protocol.DOM.NodeId;
      node.parentNode = parent;
      node.pseudoElements.returns(new Map());

      const matchedStyles = await getMatchedStyles({
        connection,
        node,
        matchedPayload: [ruleMatch('div', [{name: '--color', value: 'inherit'}])],
        inheritedPayload: [{
          matchedCSSRules: [ruleMatch(':root', [{name: '--color', value: 'red'}])],
        }],
        pseudoPayload: [{
          pseudoType: Protocol.DOM.PseudoType.After,
          matches: [ruleMatch('div::after', [{name: 'color', value: 'var(--color)'}])],
        }],
      });

      const afterStyles = matchedStyles.pseudoStyles(Protocol.DOM.PseudoType.After);
      assert.lengthOf(afterStyles, 1);
      assert.strictEqual(matchedStyles.computeCSSVariable(afterStyles[0], '--color')?.value, 'red');
    });

    describe('correctly handles cycles', () => {
      async function compute(name: string, styleRules: string[], inheritedRules: string[][]) {
        const ruleToRuleMatch = (rule: string, index: number) => ruleMatch(
            `.${index}`,
            rule.split(';')
                .filter(decl => decl.trim())
                .map(decl => decl.split(':'))
                .map(decl => ({name: decl[0].trim(), value: decl.slice(1).join(':').trim()})));
        const matchedPayload = styleRules.map(ruleToRuleMatch);
        const inheritedPayload = inheritedRules.map(
            ruleTexts => ({matchedCSSRules: ruleTexts.map((rule, i) => ruleToRuleMatch(rule, i + styleRules.length))}));

        const matchedStyles = await getMatchedStyles({connection, matchedPayload, inheritedPayload});
        return matchedStyles.computeCSSVariable(matchedStyles.nodeStyles()[0], name)?.value ?? null;
      }

      const longerCycle = `
        --a: var(--b);
        --b: var(--c);
        --c: var(--a);
        `;

      const multipleEdges = `
        --a: var(--b);
        --b: var(--c) var(--d);
        --c: var(--a) var(--b);
        --d: var(--c);
        `;

      it('simple cycle', async () => {
        const simpleCycle = `
          --a: var(--b);
          --b: var(--a);
          `;
        assert.isNull(await compute('--a', [simpleCycle], []));
        assert.isNull(await compute('--b', [simpleCycle], []));
      });

      it('cycle on unused fallback', async () => {
        const cycleOnUnusedFallback = `
          --a: 2;
          --b: var(--a, var(--c));
          --c: var(--b);
          `;
        assert.strictEqual(await compute('--a', [cycleOnUnusedFallback], []), '2');
        assert.strictEqual(await compute('--b', [cycleOnUnusedFallback], []), '2');
        assert.strictEqual(await compute('--c', [cycleOnUnusedFallback], []), '2');
      });

      it('simple cycle with fallbacks', async () => {
        const simpleCycleWithFallbacks = `
          --a: var(--b, 1);
          --b: var(--a, 2);
          `;
        assert.isNull(await compute('--a', [simpleCycleWithFallbacks], []));
        assert.isNull(await compute('--b', [simpleCycleWithFallbacks], []));
      });

      it('longer cycle', async () => {
        assert.isNull(await compute('--a', [longerCycle], []));
        assert.isNull(await compute('--b', [longerCycle], []));
        assert.isNull(await compute('--c', [longerCycle], []));
      });

      it('longer cycle with fallbacks', async () => {
        const longerCycleWithFallbacks = `
          --a: var(--b, 2);
          --b: var(--c, 3);
          --c: var(--a, 4);
          `;
        assert.isNull(await compute('--a', [longerCycleWithFallbacks], []));
        assert.isNull(await compute('--b', [longerCycleWithFallbacks], []));
        assert.isNull(await compute('--c', [longerCycleWithFallbacks], []));
      });

      it('pointing into cycle', async () => {
        const pointingIntoCycle = `
          ${longerCycle}
          --d: var(--a);
          --e: var(--b);
          `;
        assert.isNull(await compute('--a', [pointingIntoCycle], []));
        assert.isNull(await compute('--b', [pointingIntoCycle], []));
        assert.isNull(await compute('--c', [pointingIntoCycle], []));
        assert.isNull(await compute('--d', [pointingIntoCycle], []));
        assert.isNull(await compute('--e', [pointingIntoCycle], []));
      });

      it('pointing into cycle with fallback', async () => {
        const pointingIntoCycleWithFallback = `
          ${longerCycle}
          --d: var(--a, 4);
          --e: var(--b, 5);
          `;
        assert.isNull(await compute('--a', [pointingIntoCycleWithFallback], []));
        assert.isNull(await compute('--b', [pointingIntoCycleWithFallback], []));
        assert.isNull(await compute('--c', [pointingIntoCycleWithFallback], []));
        assert.strictEqual(await compute('--d', [pointingIntoCycleWithFallback], []), '4');
        assert.strictEqual(await compute('--e', [pointingIntoCycleWithFallback], []), '5');
      });

      it('multiple edges', async () => {
        assert.isNull(await compute('--a', [multipleEdges], []));
        assert.isNull(await compute('--b', [multipleEdges], []));
        assert.isNull(await compute('--c', [multipleEdges], []));
        assert.isNull(await compute('--d', [multipleEdges], []));
      });

      it('pointing into multiple-edge cycle', async () => {
        const pointingIntoMultipleEdgeCycle = `
          ${multipleEdges}
          --e: var(--c) var(--d);
          `;
        assert.isNull(await compute('--a', [pointingIntoMultipleEdgeCycle], []));
        assert.isNull(await compute('--b', [pointingIntoMultipleEdgeCycle], []));
        assert.isNull(await compute('--c', [pointingIntoMultipleEdgeCycle], []));
        assert.isNull(await compute('--d', [pointingIntoMultipleEdgeCycle], []));
        assert.isNull(await compute('--e', [pointingIntoMultipleEdgeCycle], []));
      });

      it('pointing into multiple-edge cycle with fallback', async () => {
        const pointingIntoMultipleEdgeCycleWithFallback = `
          ${multipleEdges}
          --e: var(--c, 4) var(--d, 5);
          `;
        assert.isNull(await compute('--a', [pointingIntoMultipleEdgeCycleWithFallback], []));
        assert.isNull(await compute('--b', [pointingIntoMultipleEdgeCycleWithFallback], []));
        assert.isNull(await compute('--c', [pointingIntoMultipleEdgeCycleWithFallback], []));
        assert.isNull(await compute('--d', [pointingIntoMultipleEdgeCycleWithFallback], []));
        assert.strictEqual(await compute('--e', [pointingIntoMultipleEdgeCycleWithFallback], []), '4 5');
      });

      it('multiple cycles with fallback', async () => {
        const multipleCyclesWithFallback = `
          ${longerCycle}
          --d: var(--e);
          --e: var(--f);
          --f: var(--d);
          --g: var(--a, var(--d, 5));
          `;
        assert.isNull(await compute('--a', [multipleCyclesWithFallback], []));
        assert.isNull(await compute('--b', [multipleCyclesWithFallback], []));
        assert.isNull(await compute('--c', [multipleCyclesWithFallback], []));
        assert.isNull(await compute('--d', [multipleCyclesWithFallback], []));
        assert.isNull(await compute('--e', [multipleCyclesWithFallback], []));
        assert.isNull(await compute('--f', [multipleCyclesWithFallback], []));
        assert.strictEqual(await compute('--g', [multipleCyclesWithFallback], []), '5');
      });

      it('inherited cycle overridden by non-cycle', async () => {
        const notACycle = `
          --a: var(--b, 1);
          `;
        const inherited = `
          --a: var(--b);
          --b: var(--a);
          `;
        assert.strictEqual(await compute('--a', [notACycle], [[inherited]]), '1');
        assert.isNull(await compute('--b', [notACycle], [[inherited]]));
      });
    });
  });

  it('deduplicates inherited styles from the same source', async () => {
    const parentNode1 = sinon.createStubInstance(SDK.DOMModel.DOMNode);
    parentNode1.id = 0 as Protocol.DOM.NodeId;
    const parentNode2 = sinon.createStubInstance(SDK.DOMModel.DOMNode);
    parentNode2.id = 1 as Protocol.DOM.NodeId;
    parentNode2.parentNode = parentNode1;
    const parentNode3 = sinon.createStubInstance(SDK.DOMModel.DOMNode);
    parentNode3.id = 2 as Protocol.DOM.NodeId;
    parentNode3.parentNode = parentNode2;

    const node = sinon.createStubInstance(SDK.DOMModel.DOMNode);
    node.parentNode = parentNode3;
    node.id = 3 as Protocol.DOM.NodeId;

    const range = {startLine: 0, startColumn: 0, endLine: 2, endColumn: 1};
    const styleSheetId = '1' as Protocol.DOM.StyleSheetId;
    const rule = ruleMatch('div', [{name: 'color', value: 'red'}], {range, styleSheetId});

    const matchedPayload = [rule];
    const inheritedPayload = [
      {matchedCSSRules: [rule]},
      {matchedCSSRules: [rule]},
      {matchedCSSRules: [rule]},
    ];

    const matchedStyles = await getMatchedStyles({
      connection,
      node,
      matchedPayload,
      inheritedPayload,
    });

    assert.deepEqual(matchedStyles.nodeStyles().map(style => style.allProperties().map(prop => prop.propertyText)), [
      ['color: red;'],
    ]);
  });

  it('does not hide inherited rules that also apply directly to the node if it contains custom properties',
     async () => {
       const parentNode = sinon.createStubInstance(SDK.DOMModel.DOMNode);
       parentNode.id = 0 as Protocol.DOM.NodeId;
       const node = sinon.createStubInstance(SDK.DOMModel.DOMNode);
       node.parentNode = parentNode;
       node.id = 1 as Protocol.DOM.NodeId;
       const startColumn = 0, endColumn = 1;
       const matchedPayload = [
         ruleMatch(
             'body', [{name: '--var', value: 'blue'}], {range: {startLine: 0, startColumn, endLine: 0, endColumn}}),
         ruleMatch(
             '*', [{name: 'color', value: 'var(--var)'}], {range: {startLine: 1, startColumn, endLine: 1, endColumn}}),
         ruleMatch('*', [{name: '--var', value: 'red'}], {range: {startLine: 2, startColumn, endLine: 2, endColumn}}),
       ];
       const inheritedPayload = [{matchedCSSRules: matchedPayload.slice(1)}];
       const matchedStyles = await getMatchedStyles({
         connection,
         node,
         matchedPayload,
         inheritedPayload,
       });

       assert.deepEqual(matchedStyles.nodeStyles().map(style => style.allProperties().map(prop => prop.propertyText)), [
         ['--var: red;'],
         ['color: var(--var);'],
         ['--var: blue;'],
         ['--var: red;'],
       ]);
     });

  describe('resolveGlobalKeyword', () => {
    const inheritedPayload: Protocol.CSS.InheritedStyleEntry[] = [{
      matchedCSSRules: [ruleMatch(
          '.parent',
          [
            {name: 'color', value: 'color-inherited'},
            {name: 'border', value: 'border-inherited'},
            {name: '--inherited-is-inherited', value: 'inherited-is-inherited'},
            {name: '--non-inherited-is-inherited', value: 'non-inherited-is-inherited'},
            {name: '--unregistered-is-inherited', value: 'unregistered-is-inherited'},
          ])],
    }];
    const cssPropertyRegistrations: Protocol.CSS.CSSPropertyRegistration[] = [
      {
        propertyName: '--inherited-is-inherited',
        syntax: '"<color>"',
        initialValue: {text: 'inherited-is-inherited-initial'},
        inherits: true,
      },
      {
        propertyName: '--inherited-is-not-inherited',
        syntax: '"<color>"',
        initialValue: {text: 'inherited-is-not-inherited-initial'},
        inherits: true,
      },
      {
        propertyName: '--non-inherited-is-inherited',
        syntax: '"<color>"',
        initialValue: {text: 'non-inherited-is-inherited-initial'},
        inherits: false,
      },
      {
        propertyName: '--non-inherited-is-not-inherited',
        syntax: '"<color>"',
        initialValue: {text: 'non-inherited-is-not-inherited-initial'},
        inherits: false,
      },
    ];

    function checkResolution(
        matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles,
        properties: Array<Protocol.CSS.CSSProperty&{expectedValue?: string}>): void {
      // Find all winning properties (declarations), flattening all matched
      // rules. We reverse the list such that stronger properties (set later)
      // can overwrite weaker ones (set earlier).
      const ownProperties = new Map<string, SDK.CSSProperty.CSSProperty>();
      for (const style of [...matchedStyles.nodeStyles()].reverse()) {
        if (style.type === SDK.CSSStyleDeclaration.Type.Regular || style.type === SDK.CSSStyleDeclaration.Type.Inline) {
          for (const property of style.allProperties()) {
            ownProperties.set(property.name, property);
          }
        }
      }

      for (const {name: propertyName, expectedValue} of properties) {
        const property = ownProperties.get(propertyName);
        assert.isOk(property, propertyName);

        let resolvedValue: SDK.CSSMatchedStyles.CSSValueSource|null = new SDK.CSSMatchedStyles.CSSValueSource(property);
        while (resolvedValue?.value && SDK.CSSMetadata.CSSMetadata.isCSSWideKeyword(resolvedValue?.value)) {
          const {declaration, value} = resolvedValue;
          if (!(declaration instanceof SDK.CSSProperty.CSSProperty)) {
            break;
          }
          resolvedValue = matchedStyles.resolveGlobalKeyword(declaration, value);
        }
        assert.strictEqual(resolvedValue?.value, expectedValue, propertyName);
      }
    }

    let node: sinon.SinonStubbedInstance<SDK.DOMModel.DOMNode>;

    beforeEach(() => {
      node = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      node.id = 1 as Protocol.DOM.NodeId;
      node.nodeType.returns(1);
      const parent = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      parent.id = 2 as Protocol.DOM.NodeId;
      parent.nodeType.returns(1);
      node.parentNode = parent;
    });

    it('correctly resolves the keyword `unset`', async () => {
      const properties = [
        // Value is undefined
        {name: 'background-color', value: 'unset', expectedValue: undefined},
        // Property inherits, Value is inherited
        {name: 'color', value: 'unset', expectedValue: 'color-inherited'},
        // Property inherits, Value is not inherited
        {name: 'font-size', value: 'unset', expectedValue: undefined},
        // Value is not inherited
        {name: 'border', value: 'unset', expectedValue: undefined},
        // Value is not inherited
        {name: 'margin', value: 'unset', expectedValue: undefined},
        // Property inherits, Value is inherited
        {name: '--inherited-is-inherited', value: 'unset', expectedValue: 'inherited-is-inherited'},
        // Property inherits, Value is not inherited, so fall back to initial
        {name: '--inherited-is-not-inherited', value: 'unset', expectedValue: 'inherited-is-not-inherited-initial'},
        // Value is not inherited, so fall back to initial
        {name: '--non-inherited-is-inherited', value: 'unset', expectedValue: 'non-inherited-is-inherited-initial'},
        // Value is not inherited, so fall back to initial
        {
          name: '--non-inherited-is-not-inherited',
          value: 'unset',
          expectedValue: 'non-inherited-is-not-inherited-initial',
        },
        // Value is inherited
        {name: '--unregistered-is-inherited', value: 'unset', expectedValue: 'unregistered-is-inherited'},
        // Value is undefined
        {name: '--unregistered-is-not-inherited', value: 'unset', expectedValue: undefined},
      ];
      const matchedStyles = await getMatchedStyles({
        connection,
        matchedPayload: [ruleMatch('div', properties)],
        inheritedPayload,
        cssPropertyRegistrations,
        node,
      });
      checkResolution(matchedStyles, properties);
    });

    it('correctly resolves the keyword `inherits`', async () => {
      const properties = [
        // Value is undefined
        {name: 'background-color', value: 'inherit', expectedValue: undefined},
        // Property inherits, Value is inherited
        {name: 'color', value: 'inherit', expectedValue: 'color-inherited'},
        // Property inherits, Value is not inherited
        {name: 'font-size', value: 'inherit', expectedValue: undefined},
        // Property doesn't inherit, but Value is inherited
        {name: 'border', value: 'inherit', expectedValue: 'border-inherited'},
        // Value is not inherited
        {name: 'margin', value: 'inherit', expectedValue: undefined},
        // Property inherits, Value is inherited
        {name: '--inherited-is-inherited', value: 'inherit', expectedValue: 'inherited-is-inherited'},
        // Property inherits, Value is not inherited, so fall back to initial
        {name: '--inherited-is-not-inherited', value: 'inherit', expectedValue: 'inherited-is-not-inherited-initial'},
        // Property doesn't inherit, but Value is inherited
        {name: '--non-inherited-is-inherited', value: 'inherit', expectedValue: 'non-inherited-is-inherited'},
        // Value is not inherited, so fall back to initial
        {
          name: '--non-inherited-is-not-inherited',
          value: 'inherit',
          expectedValue: 'non-inherited-is-not-inherited-initial',
        },
        // Value is inherited
        {name: '--unregistered-is-inherited', value: 'inherit', expectedValue: 'unregistered-is-inherited'},
        // Value is undefined
        {name: '--unregistered-is-not-inherited', value: 'inherit', expectedValue: undefined},
      ];
      const matchedStyles = await getMatchedStyles({
        connection,
        matchedPayload: [ruleMatch('div', properties)],
        inheritedPayload,
        cssPropertyRegistrations,
        node,
      });
      checkResolution(matchedStyles, properties);
    });

    it('correctly resolves the keyword `initial`', async () => {
      const properties = [
        // Value is undefined
        {name: 'background-color', value: 'initial', expectedValue: undefined},
        // Property inherits, Value is inherited
        {name: 'color', value: 'initial', expectedValue: undefined},
        // Property inherits, Value is not inherited
        {name: 'font-size', value: 'initial', expectedValue: undefined},
        // Property doesn't inherit
        {name: 'border', value: 'initial', expectedValue: undefined},
        // Value is not inherited
        {name: 'margin', value: 'initial', expectedValue: undefined},
        // Property inherits, Value is inherited
        {name: '--inherited-is-inherited', value: 'initial', expectedValue: 'inherited-is-inherited-initial'},
        // Property inherits, Value is not inherited
        {name: '--inherited-is-not-inherited', value: 'initial', expectedValue: 'inherited-is-not-inherited-initial'},
        // Value is not inherited
        {name: '--non-inherited-is-inherited', value: 'initial', expectedValue: 'non-inherited-is-inherited-initial'},
        // Value is not inherited
        {
          name: '--non-inherited-is-not-inherited',
          value: 'initial',
          expectedValue: 'non-inherited-is-not-inherited-initial',
        },
        // Value is inherited
        {name: '--unregistered-is-inherited', value: 'initial', expectedValue: undefined},
        // Value is undefined
        {name: '--unregistered-is-not-inherited', value: 'initial', expectedValue: undefined},
      ];
      const matchedStyles = await getMatchedStyles({
        connection,
        matchedPayload: [ruleMatch('div', properties)],
        inheritedPayload,
        cssPropertyRegistrations,
        node,
      });
      checkResolution(matchedStyles, properties);
    });

    it('correctly resolves the keyword `revert`', async () => {
      const properties = [
        // authored -> user
        {name: 'font-variant', value: 'revert', expectedValue: 'user-font-variant'},
        // authored -> user -> ua
        {name: 'font-size', value: 'revert', expectedValue: 'ua-font-size'},
        // authored -> ua
        {name: 'font-weight', value: 'revert', expectedValue: 'ua-font-weight'},
        // authored -> user -> ua -> void
        {name: 'font-family', value: 'revert', expectedValue: undefined},
        // authored -> inherited
        {name: 'color', value: 'revert', expectedValue: 'color-inherited'},
        {name: '--inherited-is-inherited', value: 'revert', expectedValue: 'inherited-is-inherited'},
        // authored -> initial
        {name: '--inherited-is-not-inherited', value: 'revert', expectedValue: 'inherited-is-not-inherited-initial'},
        {name: '--non-inherited-is-inherited', value: 'revert', expectedValue: 'non-inherited-is-inherited-initial'},
        {
          name: '--non-inherited-is-not-inherited',
          value: 'revert',
          expectedValue: 'non-inherited-is-not-inherited-initial',
        },
      ];
      const userRule = ruleMatch('div', [
        {name: 'font-variant', value: 'user-font-variant'},
        {name: 'font-size', value: 'revert'},
        {name: 'font-family', value: 'revert'},
      ]);
      userRule.rule.origin = Protocol.CSS.StyleSheetOrigin.Injected;
      const uaRule = ruleMatch('div', [
        {name: 'font-variant', value: 'ua-font-variant'},
        {name: 'font-size', value: 'ua-font-size'},
        {name: 'font-weight', value: 'ua-font-weight'},
        {name: 'font-family', value: 'revert'},
      ]);
      uaRule.rule.origin = Protocol.CSS.StyleSheetOrigin.UserAgent;
      const matchedStyles = await getMatchedStyles({
        connection,
        matchedPayload: [uaRule, userRule, ruleMatch('div', properties)],
        inheritedPayload,
        cssPropertyRegistrations,
        node,
      });
      checkResolution(matchedStyles, properties);
    });

    it('correctly resolves the keyword `revert-layer`', async () => {
      const inlinePayload = ruleMatch('', [{name: '--element-attached', value: 'revert-layer'}]).rule.style;
      const properties = [
        {name: '--element-attached', value: 'author-origin', expectedValue: 'author-origin'},
        {name: 'font-family', value: 'revert-layer', expectedValue: 'next-layer'},
        {name: 'font-weight', value: 'revert-layer', expectedValue: 'one-more-layer'},
        // Value is undefined
        {name: 'background-color', value: 'revert-layer', expectedValue: undefined},
        // Property inherits, Value is inherited
        {name: 'color', value: 'revert-layer', expectedValue: 'color-inherited'},
        // Property inherits, Value is not inherited
        {name: 'font-size', value: 'revert-layer', expectedValue: undefined},
        // Property doesn't inherit
        {name: 'border', value: 'revert-layer', expectedValue: undefined},
        // Value is not inherited
        {name: 'margin', value: 'revert-layer', expectedValue: undefined},
        // Property inherits, Value is inherited
        {name: '--inherited-is-inherited', value: 'revert-layer', expectedValue: 'inherited-is-inherited'},
        // Property inherits, Value is not inherited
        {
          name: '--inherited-is-not-inherited',
          value: 'revert-layer',
          expectedValue: 'inherited-is-not-inherited-initial',
        },
        // Value is not inherited
        {
          name: '--non-inherited-is-inherited',
          value: 'revert-layer',
          expectedValue: 'non-inherited-is-inherited-initial',
        },
        // Value is not inherited
        {
          name: '--non-inherited-is-not-inherited',
          value: 'revert-layer',
          expectedValue: 'non-inherited-is-not-inherited-initial',
        },
        // Value is inherited
        {name: '--unregistered-is-inherited', value: 'revert-layer', expectedValue: 'unregistered-is-inherited'},
        // Value is undefined
        {name: '--unregistered-is-not-inherited', value: 'revert-layer', expectedValue: undefined},
      ];

      const mainRule = ruleMatch('div', properties);
      mainRule.rule.layers = [{text: 'layer1'}];
      const sameLayer = ruleMatch('div', [{name: 'font-family', value: 'same-layer'}]);
      sameLayer.rule.layers = mainRule.rule.layers;
      const nextLayer = ruleMatch('div', [{name: 'font-family', value: 'next-layer'}]);
      nextLayer.rule.layers = [{text: 'layer2'}];
      const oneMoreLayer = ruleMatch('div', [{name: 'font-weight', value: 'one-more-layer'}]);
      oneMoreLayer.rule.layers = [{text: 'outer'}, {text: 'layer3'}];
      const uaRule = ruleMatch('div', [{name: 'font-variant', value: 'ua-font-variant'}]);
      uaRule.rule.origin = Protocol.CSS.StyleSheetOrigin.UserAgent;
      const matchedStyles = await getMatchedStyles({
        connection,
        inlinePayload,
        matchedPayload: [uaRule, oneMoreLayer, nextLayer, sameLayer, mainRule],
        inheritedPayload,
        cssPropertyRegistrations,
        node,
      });
      checkResolution(matchedStyles, properties);

      // Check for inline style
      const inlineProperty = matchedStyles.nodeStyles()
                                 .find(style => style.type === SDK.CSSStyleDeclaration.Type.Inline)
                                 ?.allProperties()
                                 ?.find(property => property.name === '--element-attached');
      assert.isOk(inlineProperty);
      const resolved = matchedStyles.resolveGlobalKeyword(inlineProperty, SDK.CSSMetadata.CSSWideKeyword.REVERT_LAYER);
      assert.strictEqual(resolved?.value, 'author-origin');
    });

    it('correctly resolves the keyword `revert-rule`', async () => {
      const properties = [
        {name: 'color', value: 'revert-rule', expectedValue: 'previous-rule'},
      ];

      const mainRule = ruleMatch('div', properties);
      const previousRule = ruleMatch('div', [{name: 'color', value: 'previous-rule'}]);
      const matchedStyles = await getMatchedStyles({
        connection,
        matchedPayload: [previousRule, mainRule],
        node,
      });
      checkResolution(matchedStyles, properties);
    });

    it('correctly resolves the keyword `revert-rule` when reverting from inline style', async () => {
      const inlineProperties = [
        {name: 'color', value: 'revert-rule', expectedValue: 'authored-rule'},
      ];
      const properties = [
        {name: 'color', value: 'authored-rule'},
      ];
      const mainRule = ruleMatch('div', properties);
      const inlinePayload = ruleMatch('', inlineProperties).rule.style;
      const matchedStyles = await getMatchedStyles({
        connection,
        inlinePayload,
        matchedPayload: [mainRule],
        node,
      });
      checkResolution(matchedStyles, inlineProperties);
    });

    it('respects !important, disabled, and non-matching rules for explicit inherit on non-inherited properties',
       async () => {
         const properties = [
           {name: 'background-color', value: 'inherit', expectedValue: 'blue'},
           {name: '--non-inherited-is-inherited', value: 'inherit', expectedValue: 'important-custom'},
         ];
         const matchedStyles = await getMatchedStyles({
           connection,
           matchedPayload: [ruleMatch('div', properties)],
           inheritedPayload: [{
             inlineStyle: ruleMatch('',
                                    [
                                      {name: 'color', value: 'black'},
                                      {name: 'background-color', value: 'red'},
                                      {name: '--non-inherited-is-inherited', value: 'inline-custom'},
                                    ])
                              .rule.style,
             matchedCSSRules: [
               ruleMatch('.parent',
                         [
                           {name: 'color', value: 'black'},
                           {name: 'background-color', value: 'blue', important: true},
                           {name: '--non-inherited-is-inherited', value: 'important-custom', important: true},
                         ]),
               ruleMatch('.disabled',
                         [
                           {name: 'color', value: 'black'},
                           {name: 'background-color', value: 'yellow', important: true, disabled: true},
                           {
                             name: '--non-inherited-is-inherited',
                             value: 'disabled-custom',
                             important: true,
                             disabled: true,
                           },
                         ]),
               ruleMatch('.non-matching',
                         [
                           {name: 'color', value: 'black'},
                           {name: 'background-color', value: 'purple', important: true},
                           {name: '--non-inherited-is-inherited', value: 'non-matching-custom', important: true},
                         ],
                         {matchingSelectorsIndexes: []}),
             ],
           }],
           cssPropertyRegistrations,
           node,
         });
         checkResolution(matchedStyles, properties);
       });

    it('respects @layer order for explicit inherit on non-inherited properties', async () => {
      const properties = [
        {name: 'background-color', value: 'inherit', expectedValue: 'dark'},
        {name: 'margin-top', value: 'inherit', expectedValue: '20px'},
      ];
      const lowLayer = ruleMatch('.parent', [
        {name: 'color', value: 'black'},
        {name: 'background-color', value: 'dark', important: true},
        {name: 'margin-top', value: '10px'},
      ]);
      lowLayer.rule.layers = [{text: 'base'}];
      const highLayer = ruleMatch('.parent', [
        {name: 'color', value: 'black'},
        {name: 'background-color', value: 'light', important: true},
        {name: 'margin-top', value: '20px'},
      ]);
      highLayer.rule.layers = [{text: 'override'}];

      const matchedStyles = await getMatchedStyles({
        connection,
        matchedPayload: [ruleMatch('div', properties)],
        inheritedPayload: [{matchedCSSRules: [lowLayer, highLayer]}],
        node,
      });
      checkResolution(matchedStyles, properties);
    });

    it('resolves shorthand longhands on parent for explicit inherit on non-inherited properties', async () => {
      const range = {startLine: 0, startColumn: 0, endLine: 0, endColumn: 30};
      const properties = [{name: 'background-color', value: 'inherit', expectedValue: 'red'}];
      const matchedStyles = await getMatchedStyles({
        connection,
        matchedPayload: [ruleMatch('div', properties)],
        inheritedPayload: [{
          matchedCSSRules: [
            ruleMatch('.parent',
                      [
                        {name: 'color', value: 'black', range},
                        {
                          name: 'background',
                          value: 'red',
                          important: true,
                          range,
                          longhandProperties: [{name: 'background-color', value: 'red'}],
                        },
                        // Computed longhand without range in a ranged style is skipped.
                        {name: 'background-color', value: 'green'},
                      ],
                      {range}),
            ruleMatch('.parent.override',
                      [
                        {name: 'color', value: 'black'},
                        {name: 'background-color', value: 'blue'},
                      ]),
          ],
        }],
        node,
      });
      checkResolution(matchedStyles, properties);
    });

    it('only checks the direct parent for explicit inherit on non-inherited properties', async () => {
      const grandparent = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      grandparent.id = 3 as Protocol.DOM.NodeId;
      grandparent.nodeType.returns(1);
      node.parentNode!.parentNode = grandparent;

      const properties = [
        {name: 'color', value: 'inherit', expectedValue: 'green'},
        {name: 'background-color', value: 'inherit', expectedValue: undefined},
        {
          name: '--non-inherited-is-inherited',
          value: 'inherit',
          expectedValue: 'non-inherited-is-inherited-initial',
        },
      ];
      const matchedStyles = await getMatchedStyles({
        connection,
        matchedPayload: [ruleMatch('div', properties)],
        inheritedPayload: [
          {matchedCSSRules: []},
          {
            matchedCSSRules: [ruleMatch('.grandparent',
                                        [
                                          {name: 'color', value: 'green'},
                                          {name: 'background-color', value: 'purple'},
                                          {name: '--non-inherited-is-inherited', value: 'grandparent-custom'},
                                        ])],
          },
        ],
        cssPropertyRegistrations,
        node,
      });
      checkResolution(matchedStyles, properties);
    });

    it('resolves explicit inherit on a pseudo-element against its originating element only', async () => {
      const beforeNode = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      beforeNode.id = 3 as Protocol.DOM.NodeId;
      beforeNode.parentNode = node;
      node.pseudoElements.returns(new Map([[Protocol.DOM.PseudoType.Before, [beforeNode]]]));

      const matchedStyles = await getMatchedStyles({
        connection,
        node,
        matchedPayload: [ruleMatch('div', [{name: 'background-color', value: 'red'}])],
        inheritedPayload: [{
          matchedCSSRules: [ruleMatch('.parent',
                                      [
                                        {name: 'color', value: 'green'},
                                        {name: 'margin-top', value: '10px'},
                                      ])],
        }],
        pseudoPayload: [{
          pseudoType: Protocol.DOM.PseudoType.Before,
          matches: [ruleMatch('div::before',
                              [
                                {name: 'background-color', value: 'inherit'},
                                {name: 'margin-top', value: 'inherit'},
                                {name: 'color', value: 'inherit'},
                              ])],
        }],
      });

      const [beforeStyle] = matchedStyles.pseudoStyles(Protocol.DOM.PseudoType.Before);
      const bgProp = beforeStyle.allProperties().find(p => p.name === 'background-color')!;
      const marginProp = beforeStyle.allProperties().find(p => p.name === 'margin-top')!;
      const colorProp = beforeStyle.allProperties().find(p => p.name === 'color')!;

      assert.strictEqual(matchedStyles.resolveGlobalKeyword(bgProp, SDK.CSSMetadata.CSSWideKeyword.INHERIT)?.value,
                         'red');
      assert.isNull(matchedStyles.resolveGlobalKeyword(marginProp, SDK.CSSMetadata.CSSWideKeyword.INHERIT));
      assert.strictEqual(matchedStyles.resolveGlobalKeyword(colorProp, SDK.CSSMetadata.CSSWideKeyword.INHERIT)?.value,
                         'green');
    });
  });

  it('can correctly resolve properties by name', async () => {
    const node = sinon.createStubInstance(SDK.DOMModel.DOMNode);
    node.id = 1 as Protocol.DOM.NodeId;
    node.nodeType.returns(1);
    const parent = sinon.createStubInstance(SDK.DOMModel.DOMNode);
    parent.id = 2 as Protocol.DOM.NodeId;
    parent.nodeType.returns(1);
    node.parentNode = parent;
    const matchedPayload = [
      // Property is found in the same rule
      ruleMatch('div', {'--a': 'A', '--b': 'B'}),
      // ... in a sibling rule
      ruleMatch('div', {'--c': 'C', '--d': 'D'}),
    ];
    const inheritedPayload = [{
      matchedCSSRules: [
        // ... in an inherited rule
        ruleMatch('div', {'--e': 'E'}),
        ruleMatch('div', {'--f': 'F'}),
        ruleMatch('div', {'background-color': 'x'}),
        ruleMatch('div', {color: 'y'}),
      ],
    }];
    const matchedStyles = await getMatchedStyles({connection, node, matchedPayload, inheritedPayload});

    const styles = matchedStyles.nodeStyles();
    assert.lengthOf(styles, 5);
    assert.isNull(matchedStyles.resolveProperty('--z', styles[0]));
    assert.strictEqual(matchedStyles.resolveProperty('--a', styles[0])?.value, 'A');
    assert.strictEqual(matchedStyles.resolveProperty('--b', styles[0])?.value, 'B');
    assert.strictEqual(matchedStyles.resolveProperty('--a', styles[1])?.value, 'A');
    assert.strictEqual(matchedStyles.resolveProperty('--b', styles[1])?.value, 'B');
    assert.strictEqual(matchedStyles.resolveProperty('--e', styles[0])?.value, 'E');
    assert.strictEqual(matchedStyles.resolveProperty('--f', styles[0])?.value, 'F');
    assert.strictEqual(matchedStyles.resolveProperty('--e', styles[1])?.value, 'E');
    assert.strictEqual(matchedStyles.resolveProperty('--f', styles[1])?.value, 'F');
    assert.strictEqual(matchedStyles.resolveProperty('color', styles[0])?.value, 'y');
    assert.isNull(matchedStyles.resolveProperty('background-color', styles[0]));
  });

  it('resolves !important properties over higher-specificity and inline declarations', async () => {
    const node = sinon.createStubInstance(SDK.DOMModel.DOMNode);
    node.id = 1 as Protocol.DOM.NodeId;
    node.nodeType.returns(1);
    const parent = sinon.createStubInstance(SDK.DOMModel.DOMNode);
    parent.id = 2 as Protocol.DOM.NodeId;
    parent.nodeType.returns(1);
    node.parentNode = parent;

    const inlinePayload = ruleMatch('', [
                            {name: 'color-scheme', value: 'light'},
                            {name: 'font-size', value: '12px'},
                          ]).rule.style;
    const matchedPayload = [
      ruleMatch('.dark',
                [
                  {name: 'color-scheme', value: 'dark', important: true},
                  {name: 'font-size', value: '16px'},
                ]),
      ruleMatch('.disabled',
                [
                  {name: 'color-scheme', value: 'only light', important: true, disabled: true},
                ]),
    ];
    const inheritedPayload = [{
      inlineStyle: ruleMatch('', [{name: 'color', value: 'red'}]).rule.style,
      matchedCSSRules: [
        ruleMatch('.parent', [{name: 'color', value: 'blue', important: true}]),
      ],
    }];

    const matchedStyles = await getMatchedStyles({
      connection,
      node,
      inlinePayload,
      matchedPayload,
      inheritedPayload,
    });

    const styles = matchedStyles.nodeStyles();
    // !important in a matched rule overrides non-important inline style; disabled !important is ignored.
    assert.strictEqual(matchedStyles.resolveProperty('color-scheme', styles[0])?.value, 'dark');
    assert.strictEqual(matchedStyles.resolveProperty('color-scheme', styles[1])?.value, 'dark');
    // Non-important inline style still overrides non-important matched rule.
    assert.strictEqual(matchedStyles.resolveProperty('font-size', styles[0])?.value, '12px');
    // Inherited !important in a matched rule overrides non-important inline style on the parent.
    assert.strictEqual(matchedStyles.resolveProperty('color', styles[0])?.value, 'blue');
    // Absent inherited property on an inherited parent style returns null.
    const parentStyle = matchedStyles.inheritedStyles()[0];
    assert.isNull(matchedStyles.resolveProperty('color-scheme', parentStyle));
  });

  it('respects cascade layers with !important when resolving properties', async () => {
    const node = sinon.createStubInstance(SDK.DOMModel.DOMNode);
    node.id = 1 as Protocol.DOM.NodeId;
    node.nodeType.returns(1);

    const lowLayer = ruleMatch('div', [
      {name: 'color-scheme', value: 'dark', important: true},
      {name: 'color', value: 'green'},
    ]);
    lowLayer.rule.layers = [{text: 'base'}];
    const highLayer = ruleMatch('div', [
      {name: 'color-scheme', value: 'light', important: true},
      {name: 'color', value: 'blue'},
    ]);
    highLayer.rule.layers = [{text: 'override'}];

    const matchedStyles = await getMatchedStyles({
      connection,
      node,
      matchedPayload: [lowLayer, highLayer],
    });

    const styles = matchedStyles.nodeStyles();
    // For !important declarations, lower layers win over higher layers.
    assert.strictEqual(matchedStyles.resolveProperty('color-scheme', styles[0])?.value, 'dark');
    // For normal declarations, higher layers win over lower layers.
    assert.strictEqual(matchedStyles.resolveProperty('color', styles[0])?.value, 'blue');
  });

  it('inherits non-inherited standard properties along the highlight pseudo chain', async () => {
    const node = sinon.createStubInstance(SDK.DOMModel.DOMNode);
    node.id = 1 as Protocol.DOM.NodeId;
    node.nodeType.returns(1);
    const parent = sinon.createStubInstance(SDK.DOMModel.DOMNode);
    parent.id = 2 as Protocol.DOM.NodeId;
    parent.nodeType.returns(1);
    const grandparent = sinon.createStubInstance(SDK.DOMModel.DOMNode);
    grandparent.id = 3 as Protocol.DOM.NodeId;
    grandparent.nodeType.returns(1);
    node.parentNode = parent;
    parent.parentNode = grandparent;
    node.pseudoElements.returns(new Map());

    const matchedStyles = await getMatchedStyles({
      connection,
      node,
      matchedPayload: [ruleMatch('div',
                                 [
                                   {name: 'background-color', value: 'red'},
                                   {name: 'outline-color', value: 'pink'},
                                 ])],
      pseudoPayload: [{
        pseudoType: Protocol.DOM.PseudoType.Selection,
        matches: [ruleMatch('div::selection',
                            [
                              {name: 'color', value: 'white'},
                              {name: 'text-decoration-color', value: 'unset'},
                            ])],
      }],
      inheritedPseudoPayload: [
        {
          pseudoElements: [{
            pseudoType: Protocol.DOM.PseudoType.Selection,
            matches: [ruleMatch('.parent::selection', [{name: 'background-color', value: 'yellow'}])],
          }],
        },
        {
          pseudoElements: [{
            pseudoType: Protocol.DOM.PseudoType.Selection,
            matches: [ruleMatch('.grandparent::selection', [{name: 'text-decoration-color', value: 'cyan'}])],
          }],
        },
      ],
    });

    const [selectionStyle] = matchedStyles.pseudoStyles(Protocol.DOM.PseudoType.Selection);
    assert.strictEqual(matchedStyles.resolveProperty('background-color', selectionStyle)?.value, 'yellow');
    assert.isNull(matchedStyles.resolveProperty('outline-color', selectionStyle));

    const textDecorationProp = selectionStyle.allProperties().find(p => p.name === 'text-decoration-color')!;
    assert.strictEqual(
        matchedStyles.resolveGlobalKeyword(textDecorationProp, SDK.CSSMetadata.CSSWideKeyword.UNSET)?.value, 'cyan');
  });

  it('inherits custom properties including inherits: false from originating element on highlight pseudos', async () => {
    const node = sinon.createStubInstance(SDK.DOMModel.DOMNode);
    node.id = 1 as Protocol.DOM.NodeId;
    node.nodeType.returns(1);
    const parent = sinon.createStubInstance(SDK.DOMModel.DOMNode);
    parent.id = 2 as Protocol.DOM.NodeId;
    parent.nodeType.returns(1);
    node.parentNode = parent;
    node.pseudoElements.returns(new Map());

    const matchedStyles = await getMatchedStyles({
      connection,
      node,
      matchedPayload: [ruleMatch('div',
                                 [
                                   {name: '--non-inherited', value: 'originating-non-inh'},
                                   {name: '--unset-non-inherited', value: 'originating-unset'},
                                 ])],
      inheritedPayload: [{
        matchedCSSRules: [ruleMatch('.parent',
                                    [
                                      {name: '--inherited', value: 'parent-inh'},
                                      {name: '--non-inherited', value: 'parent-non-inh'},
                                      {name: '--parent-only-non-inherited', value: 'parent-only'},
                                    ])],
      }],
      cssPropertyRegistrations: [
        {
          propertyName: '--non-inherited',
          syntax: '*',
          initialValue: {text: 'non-inh-init'},
          inherits: false,
        },
        {
          propertyName: '--unset-non-inherited',
          syntax: '*',
          initialValue: {text: 'unset-init'},
          inherits: false,
        },
        {
          propertyName: '--parent-only-non-inherited',
          syntax: '*',
          initialValue: {text: 'parent-only-init'},
          inherits: false,
        },
      ],
      pseudoPayload: [{
        pseudoType: Protocol.DOM.PseudoType.Selection,
        matches: [ruleMatch('div::selection',
                            [
                              {name: 'color', value: 'white'},
                              {name: '--unset-non-inherited', value: 'unset'},
                              {name: '--parent-only-non-inherited', value: 'unset'},
                            ])],
      }],
      inheritedPseudoPayload: [{
        pseudoElements: [{
          pseudoType: Protocol.DOM.PseudoType.Selection,
          matches: [ruleMatch('.parent::selection',
                              [
                                {name: '--non-inherited', value: 'parent-sel-non-inh'},
                                {name: '--inherited', value: 'parent-sel-inh'},
                              ])],
        }],
      }],
    });

    const [selectionStyle] = matchedStyles.pseudoStyles(Protocol.DOM.PseudoType.Selection);
    assert.strictEqual(matchedStyles.resolveProperty('--non-inherited', selectionStyle)?.value, 'originating-non-inh');
    assert.strictEqual(matchedStyles.resolveProperty('--inherited', selectionStyle)?.value, 'parent-inh');

    const unsetProp = selectionStyle.allProperties().find(p => p.name === '--unset-non-inherited')!;
    assert.strictEqual(matchedStyles.resolveGlobalKeyword(unsetProp, SDK.CSSMetadata.CSSWideKeyword.UNSET)?.value,
                       'originating-unset');

    const parentOnlyProp = selectionStyle.allProperties().find(p => p.name === '--parent-only-non-inherited')!;
    assert.strictEqual(matchedStyles.resolveGlobalKeyword(parentOnlyProp, SDK.CSSMetadata.CSSWideKeyword.UNSET)?.value,
                       'parent-only-init');
  });

  it('reads attributes from the parent node of a pseudo-element', async () => {
    const node = sinon.createStubInstance(SDK.DOMModel.DOMNode);
    node.id = 1 as Protocol.DOM.NodeId;
    node.nodeType.returns(1);
    node.getAttribute.callsFake((name: string) => `parent-${name}`);
    const pseudoElement = sinon.createStubInstance(SDK.DOMModel.DOMNode);
    pseudoElement.id = 2 as Protocol.DOM.NodeId;
    pseudoElement.nodeType.returns(1);
    pseudoElement.parentNode = node;
    pseudoElement.pseudoType.returns('before' as Protocol.DOM.PseudoType);
    const matchedStyles = await getMatchedStyles({
      connection,
      matchedPayload: [ruleMatch('div::before', {content: 'attr(data-content)'})],
      node: pseudoElement,
    });

    const property = matchedStyles.rawAttributeValueFromStyle(matchedStyles.nodeStyles()[0], 'data-content');
    assert.strictEqual(property, 'parent-data-content');
  });

  it('evaluates variables with attr() calls in the same way as blink', async () => {
    const attributes = [
      {name: 'data-test-nonexistent', value: 'attr(data-nonexistent)'},
      {name: 'data-test-nonexistent-raw-string', value: 'attr(data-nonexistent raw-string)'},
      {name: 'data-test-empty', value: ''},
      {name: 'data-test-self-loop', value: 'attr(data-test-self-loop)'},
      {name: 'data-test-loop-1', value: 'attr(data-test-loop-2 type(<length>), 1px)'},
      {name: 'data-test-loop-2', value: 'var(--test-loop-1, 2px)'},
      {name: 'data-test-loop-indirect-2', value: 'attr(data-test-loop-1 type(<length>), 6px)'},
      {name: 'data-test-number', value: '70'},
      {name: 'data-test-important', value: '70 !important'},
      {name: 'data-test-length', value: 'attr(data-test-number in)'},
      {name: 'data-test-bad-unit', value: 'attr(data-test-number parsecs, 2px)'},
      {name: 'data-test-bad-type', value: 'attr(data-test-number type(<nomber>), 2)'},
      {name: 'data-cant-parse', value: 'attr('},
    ];
    if (Platform.HostRuntime.HOST_RUNTIME.evaluateCSS(null, 'attr(data-nonexistent raw-string, "good")') === null) {
      sinon.stub(Platform.HostRuntime.HOST_RUNTIME, 'evaluateCSS')
          .callsFake((dataValue: string|null, customExpr: string): string|null => {
            const validCheck = customExpr.match(/^attr\(data-nonexistent (.+), "good"\)$/);
            if (validCheck) {
              return validCheck[1] !== 'type(<nomber>)' ? '"good"' : null;
            }
            if (customExpr === 'attr(data-nonexistent )') {
              return '""';
            }
            if (customExpr.startsWith('attr(data-nonexistent ')) {
              return null;
            }
            const evalCheck = customExpr.match(/^attr\(data-value (.+)\)$/);
            if (evalCheck && dataValue !== null) {
              const type = evalCheck[1];
              if (type === 'raw-string') {
                return JSON.stringify(dataValue);
              }
              if (type === 'type(*)') {
                return dataValue === 'attr(' ? null : dataValue;
              }
              if (type === 'type(<number>)') {
                return dataValue.trim() !== '' && !Number.isNaN(Number(dataValue)) ? dataValue : null;
              }
              if (type === 'type(<length>)') {
                return /^\d+(px|in)$/.test(dataValue.trim()) ? dataValue : null;
              }
              if (type === 'in') {
                return dataValue === '70' ? '70in' : null;
              }
            }
            return null;
          });
    }

    const variables: Array<{name: string, value: string, expected: string | null, important?: boolean}> = [
      {name: '--test-missing', value: 'attr(data-nonexistent)', expected: '""'},
      {name: '--test-missing-fallback', value: 'attr(data-nonexistent, 2px)', expected: '2px'},
      {name: '--test-missing-var-indirect', value: 'var(--test-missing, 2px)', expected: '""'},
      {
        name: '--test-missing-attr-indirect-raw',
        value: 'attr(data-test-nonexistent, 2px)',
        expected: '"attr(data-nonexistent)"',
      },
      {name: '--test-missing-attr-indirect', value: 'attr(data-test-nonexistent type(*), 2px)', expected: '""'},
      {name: '--test-missing-raw-string', value: 'attr(data-nonexistent raw-string)', expected: null},
      {name: '--test-missing-raw-string-fallback', value: 'attr(data-nonexistent raw-string, 2px)', expected: '2px'},
      {name: '--test-missing-raw-string-var-indirect', value: 'var(--test-missing-raw-string, 2px)', expected: '2px'},
      {
        name: '--test-missing-raw-string-attr-indirect',
        value: 'attr(data-test-nonexistent-raw-string, 2px)',
        expected: '"attr(data-nonexistent raw-string)"',
      },
      {name: '--test-empty-any', value: 'attr(data-test-empty type(*))', expected: ''},
      {name: '--test-empty-number', value: 'attr(data-test-empty type(<number>))', expected: null},
      {name: '--test-empty-any-fallback', value: 'attr(data-test-empty type(*), 2px)', expected: ''},
      {name: '--test-empty-number-fallback', value: 'attr(data-test-empty type(<number>), 2px)', expected: '2px'},
      {name: '--test-self-loop', value: 'attr(data-test-self-loop type(*))', expected: null},
      {name: '--test-self-loop-raw', value: 'attr(data-test-self-loop)', expected: '"attr(data-test-self-loop)"'},
      {name: '--test-self-loop-fallback', value: 'attr(data-test-self-loop type(*), 2px)', expected: '2px'},
      {name: '--test-self-loop-fallback-2', value: 'var(--test-self-loop-fallback, 4px)', expected: '2px'},
      {
        name: '--test-self-loop-fallback-self',
        value: 'attr(data-test-self-loop type(*), attr(data-test-self-loop))',
        expected: null,
      },
      {name: '--test-loop-1', value: 'var(--test-loop-2, 3px)', expected: null},
      {name: '--test-loop-2', value: 'attr(data-test-loop-1 type(<length>), 4px)', expected: null},
      {name: '--test-loop-indirect-1', value: 'attr(data-test-loop-1 type(<length>), 5px)', expected: '2px'},
      {name: '--test-loop-indirect-2', value: 'attr(data-test-loop-indirect-2 type(<length>), 7px)', expected: '2px'},
      {name: '--test-number', value: 'attr(data-test-number type(<number>))', expected: '70'},
      {name: '--test-number-to-length', value: 'attr(data-test-number in)', expected: '70in'},
      {
        name: '--test-number-as-length',
        value: 'attr(data-test-number type(<length>), var(--test-self-loop-fallback-2))',
        expected: '2px',
      },
      {name: '--test-length', value: 'attr(data-test-length type(<length>))', expected: '70in'},
      {
        name: '--test-bad-unit-indirect',
        value: 'attr(data-test-bad-unit type(*), 4px)',
        expected: '2px',
      },
      {
        name: '--test-bad-type-indirect',
        value: 'attr(data-test-bad-type type(*), 4)',
        expected: '4',
      },
      {name: '--test-cant-parse', value: 'attr(data-cant-parse type(*), red)', expected: 'red'},
      {name: '--test-important-attr', value: 'attr(data-test-important type(<number>), 2px)', expected: '2px'},
      {name: '--test-important-raw-string', value: 'attr(data-test-important raw-string)', expected: '"70 !important"'},
      {
        name: '--test-important-declaration',
        value: 'attr(data-test-number type(<number>)) !important',
        important: true,
        expected: '70',
      },
    ];

    const node = sinon.createStubInstance(SDK.DOMModel.DOMNode);
    node.id = 1 as Protocol.DOM.NodeId;
    node.nodeType.returns(1);
    // Create a sinon stub to return the requested attribute
    node.getAttribute.callsFake((name: string) => attributes.find(attr => attr.name === name)?.value);

    const matchedStyles = await getMatchedStyles({
      connection,
      matchedPayload: [ruleMatch('div', variables)],
      node,
    });

    for (const {name, expected} of variables) {
      const frontendComputedValue =
          matchedStyles.computeCSSVariable(matchedStyles.nodeStyles()[0], name)?.value ?? null;
      assert.strictEqual(frontendComputedValue, expected, `evaluating variable ${name}`);
    }
  });

  describe('function rules', () => {
    it('returns function rules', async () => {
      const treeScope = 1 as Protocol.DOM.BackendNodeId;
      const functionRules: Protocol.CSS.CSSFunctionRule[] = [{
        name: {text: '--my-function'},
        parameters: [{name: '--arg', type: '*'}],
        children: [{
          style: {
            cssProperties: [{name: 'color', value: 'red'}],
            shorthandEntries: [],
          },
        }],
        origin: Protocol.CSS.StyleSheetOrigin.Regular,
        styleSheetId: '0' as Protocol.DOM.StyleSheetId,
        originTreeScopeNodeId: treeScope,
      }];

      const matchedStyles = await getMatchedStyles({
        connection,
        functionRules,
      });
      assert.lengthOf(matchedStyles.functionRules(), 1);
      const [functionRule] = matchedStyles.functionRules();
      assert.strictEqual(functionRule.functionName().text, '--my-function');
      assert.strictEqual(functionRule.nameWithParameters(), '--my-function(--arg)');
      assert.lengthOf(functionRule.children(), 1);
      assert.property(functionRule.children()[0], 'style');
      const child = functionRule.children()[0] as SDK.CSSRule.CSSNestedStyleLeaf;
      assert.lengthOf(child.style.allProperties(), 1);
      const [property] = child.style.allProperties();
      assert.strictEqual(property.name, 'color');
      assert.strictEqual(property.value, 'red');
      assert.strictEqual(property.ownerStyle.parentRule, functionRule);
      assert.strictEqual(functionRule.treeScope, treeScope);
    });

    it('returns the correct registered function', async () => {
      const node = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      node.id = 10 as Protocol.DOM.NodeId;
      node.backendNodeId.returns(1 as Protocol.DOM.BackendNodeId);
      node.getTreeRoot.returns(node);
      const parent = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      parent.id = 20 as Protocol.DOM.NodeId;
      parent.backendNodeId.returns(2 as Protocol.DOM.BackendNodeId);
      node.parentNode = parent;
      const parent2 = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      parent2.id = 30 as Protocol.DOM.NodeId;
      parent2.backendNodeId.returns(3 as Protocol.DOM.BackendNodeId);
      parent.parentNode = parent2;
      const parent3 = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      parent3.id = 40 as Protocol.DOM.NodeId;
      parent3.backendNodeId.returns(4 as Protocol.DOM.BackendNodeId);
      parent2.parentNode = parent3;
      const parent4 = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      parent4.id = 50 as Protocol.DOM.NodeId;
      parent4.backendNodeId.returns(5 as Protocol.DOM.BackendNodeId);
      parent3.parentNode = parent4;

      const functionRules: Protocol.CSS.CSSFunctionRule[] = [
        {
          name: {text: '--my-function'},
          parameters: [],
          children: [],
          origin: Protocol.CSS.StyleSheetOrigin.Regular,
          styleSheetId: '0' as Protocol.DOM.StyleSheetId,
          originTreeScopeNodeId: 4 as Protocol.DOM.BackendNodeId,
        },
        {
          name: {text: '--my-function'},
          parameters: [{name: '--arg', type: '*'}],
          children: [],
          origin: Protocol.CSS.StyleSheetOrigin.Regular,
          styleSheetId: '1' as Protocol.DOM.StyleSheetId,
          originTreeScopeNodeId: 2 as Protocol.DOM.BackendNodeId,
        },
      ];

      const matchedStyles = await getMatchedStyles({
        connection,
        node,
        functionRules,
      });

      const testCases = [
        {
          treeScope: 1,
          expectedDistance: 1,
          expectedRegisteredFunction: '--my-function(--arg)',
        },
        {
          treeScope: 2,
          expectedDistance: 1,
          expectedRegisteredFunction: '--my-function(--arg)',
        },
        {
          treeScope: 3,
          expectedDistance: 3,
          expectedRegisteredFunction: '--my-function()',
        },
        {
          treeScope: 4,
          expectedDistance: 3,
          expectedRegisteredFunction: '--my-function()',
        },
        {
          treeScope: 5,
          expectedDistance: -1,
          expectedRegisteredFunction: undefined,
        },
      ];

      for (const {treeScope, expectedDistance, expectedRegisteredFunction} of testCases) {
        const stubStyle = sinon.createStubInstance(SDK.CSSStyleDeclaration.CSSStyleDeclaration);
        const parentRule = sinon.createStubInstance(SDK.CSSRule.CSSStyleRule);
        (parentRule as {treeScope: number}).treeScope = treeScope;
        stubStyle.parentRule = parentRule;
        const sourceProperty =
            new SDK.CSSProperty.CSSProperty(stubStyle, 0, 'dummy', 'dummy', true, false, true, false, '', undefined);

        const result = matchedStyles.getRegisteredFunction('--my-function', sourceProperty);
        assert.strictEqual(result.treeScopeDistance, expectedDistance);
        assert.strictEqual(result.registeredFunction, expectedRegisteredFunction);
      }
    });
  });

  describe('NodeCascade', () => {
    it('correctly marks custom properties as Overloaded if they are registered as inherits: false', async () => {
      const connection = new MockCDPConnection();
      connection.setSuccessHandler(
          'CSS.getEnvironmentVariables', () => ({} as Protocol.CSS.GetEnvironmentVariablesResponse));
      const target = universe.createTarget({connection});
      const cssModel = target.model(SDK.CSSModel.CSSModel)!;
      const parentNode = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      parentNode.id = 0 as Protocol.DOM.NodeId;
      const node = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      node.parentNode = parentNode;
      node.id = 1 as Protocol.DOM.NodeId;
      const inheritablePropertyPayload: Protocol.CSS.CSSProperty = {name: '--inheritable', value: 'green'};
      const nonInheritablePropertyPayload: Protocol.CSS.CSSProperty = {name: '--non-inheritable', value: 'green'};
      const matchedCSSRules: Protocol.CSS.RuleMatch[] = [{
        matchingSelectors: [0],
        rule: {
          selectorList: {selectors: [{text: 'div'}], text: 'div'},
          origin: Protocol.CSS.StyleSheetOrigin.Regular,
          style: {
            cssProperties: [inheritablePropertyPayload, nonInheritablePropertyPayload],
            shorthandEntries: [],
          },
        },
      }];
      const cssPropertyRegistrations = [
        {
          propertyName: inheritablePropertyPayload.name,
          initialValue: {text: 'blue'},
          inherits: true,
          syntax: '<color>',
        },
        {
          propertyName: nonInheritablePropertyPayload.name,
          initialValue: {text: 'red'},
          inherits: false,
          syntax: '<color>',
        },
      ];
      const matchedStyles = await getMatchedStyles({
        connection,
        cssModel,
        node,
        matchedPayload: [
          ruleMatch('div', []),
        ],
        inheritedPayload: [{matchedCSSRules}],
        cssPropertyRegistrations,
      });

      const style = matchedStyles.nodeStyles()[1];
      const [inheritableProperty, nonInheritableProperty] = style.allProperties();

      assert.strictEqual(
          matchedStyles.propertyState(nonInheritableProperty), SDK.CSSMatchedStyles.PropertyState.OVERLOADED);
      assert.strictEqual(matchedStyles.propertyState(inheritableProperty), SDK.CSSMatchedStyles.PropertyState.ACTIVE);
    });

    it('correctly computes active properties for nested at-rules', async () => {
      const outerRule = ruleMatch('a', [{name: 'color', value: 'var(--inner)'}]);
      const nestedRule = ruleMatch('&', [{name: '--inner', value: 'red'}]);
      nestedRule.rule.nestingSelectors = ['a'];
      nestedRule.rule.selectorList = {selectors: [], text: '&'};
      nestedRule.rule.supports = [{
        text: '(--var:s)',
        active: true,
        styleSheetId: nestedRule.rule.styleSheetId,
      }];
      const matchedStyles = await getMatchedStyles({
        connection,
        matchedPayload: [outerRule, nestedRule],
      });

      assert.deepEqual(matchedStyles.availableCSSVariables(matchedStyles.nodeStyles()[0]), ['--inner']);
    });

    describe('isPropertyOverriddenByAnimation', () => {
      it('returns true when a property is overridden by an animation', async () => {
        const animationStyle = {
          style: {
            cssProperties: [{name: 'opacity', value: '1'}],
            shorthandEntries: [],
          },
        } as Protocol.CSS.CSSAnimationStyle;

        const matchedStyles = await getMatchedStyles({
          connection,
          matchedPayload: [ruleMatch('div', [{name: 'opacity', value: '0.5'}])],
          animationStylesPayload: [animationStyle],
        });

        const styles = matchedStyles.nodeStyles();
        const regularStyle = styles.find(style => style.type === SDK.CSSStyleDeclaration.Type.Regular);
        assert.exists(regularStyle);
        const property = regularStyle.allProperties().find(p => p.name === 'opacity');
        assert.exists(property);

        assert.isTrue(matchedStyles.isPropertyOverriddenByAnimation(property));
      });

      it('returns true when a property is overridden by a transition', async () => {
        const transitionStyle = {
          cssProperties: [{name: 'opacity', value: '1'}],
          shorthandEntries: [],
        } as Protocol.CSS.CSSStyle;

        const matchedStyles = await getMatchedStyles({
          connection,
          matchedPayload: [ruleMatch('div', [{name: 'opacity', value: '0.5'}])],
          transitionsStylePayload: transitionStyle,
        });

        const styles = matchedStyles.nodeStyles();
        const regularStyle = styles.find(style => style.type === SDK.CSSStyleDeclaration.Type.Regular);
        assert.exists(regularStyle);
        const property = regularStyle.allProperties().find(p => p.name === 'opacity');
        assert.exists(property);

        assert.isTrue(matchedStyles.isPropertyOverriddenByAnimation(property));
      });

      it('returns false when a property is overridden by another regular property', async () => {
        const matchedStyles = await getMatchedStyles({
          connection,
          matchedPayload: [
            ruleMatch('div', [{name: 'opacity', value: '0.5'}]),
            ruleMatch('div.active', [{name: 'opacity', value: '1'}]),  // Higher specificity
          ],
        });

        const styles = matchedStyles.nodeStyles();
        const regularStyle = styles.find(
            style => style.type === SDK.CSSStyleDeclaration.Type.Regular &&
                style.allProperties().find(p => p.value === '0.5'));
        assert.exists(regularStyle);
        const property = regularStyle.allProperties().find(p => p.name === 'opacity');
        assert.exists(property);

        assert.isFalse(matchedStyles.isPropertyOverriddenByAnimation(property));
      });
    });

    describe('availableCSSVariables', () => {
      it('verifies that CSS variables are defined correctly wrt DOM inheritance', async () => {
        const node = sinon.createStubInstance(SDK.DOMModel.DOMNode);
        node.id = 1 as Protocol.DOM.NodeId;
        node.nodeType.returns(1);
        const parent1 = sinon.createStubInstance(SDK.DOMModel.DOMNode);
        parent1.id = 2 as Protocol.DOM.NodeId;
        parent1.nodeType.returns(1);
        node.parentNode = parent1;
        const parent2 = sinon.createStubInstance(SDK.DOMModel.DOMNode);
        parent2.id = 3 as Protocol.DOM.NodeId;
        parent2.nodeType.returns(1);
        parent1.parentNode = parent2;

        const matchedStyles = await getMatchedStyles({
          connection,
          node,
          inlinePayload: {
            cssProperties: [],
            shorthandEntries: [],
          } as Protocol.CSS.CSSStyle,
          matchedPayload:
              [ruleMatch('span', [{name: '--span-variable', value: 'green'}, {name: '--camelCased', value: 'blue'}])],
          inheritedPayload: [
            {
              matchedCSSRules: [
                ruleMatch('.myelement', [{name: '--another-div-variable', value: 'grey'}]),
                ruleMatch('div', [{name: '--div-variable', value: 'blue'}]),
              ],
            },
            {
              matchedCSSRules: [ruleMatch('body', [{name: '--body-variable', value: 'red'}])],
            },
          ],
        });

        const styles = matchedStyles.nodeStyles();
        assert.sameMembers(
            matchedStyles.availableCSSVariables(styles[0]),
            ['--body-variable', '--div-variable', '--another-div-variable', '--span-variable', '--camelCased']);
        assert.sameMembers(
            matchedStyles.availableCSSVariables(styles[1]),
            ['--body-variable', '--div-variable', '--another-div-variable', '--span-variable', '--camelCased']);
        assert.sameMembers(matchedStyles.availableCSSVariables(styles[2]),
                           ['--body-variable', '--div-variable', '--another-div-variable']);
        assert.sameMembers(matchedStyles.availableCSSVariables(styles[3]),
                           ['--body-variable', '--div-variable', '--another-div-variable']);
      });
    });

    describe('propertyState', () => {
      it('marks a shorthand as overloaded if all its longhands are overloaded', async () => {
        const shorthandRule = ruleMatch('div.foo', []);
        shorthandRule.rule.style.shorthandEntries = [{name: 'margin', value: '10px'}];
        shorthandRule.rule.style.cssProperties = [
          {name: 'margin-top', value: '10px'},
          {name: 'margin-right', value: '10px'},
          {name: 'margin-bottom', value: '10px'},
          {name: 'margin-left', value: '10px'},
        ];

        const longhandRule = ruleMatch('div', [
          {name: 'margin-top', value: '0px', important: true},
          {name: 'margin-right', value: '0px', important: true},
          {name: 'margin-bottom', value: '0px', important: true},
          {name: 'margin-left', value: '0px', important: true},
        ]);

        const matchedStyles = await getMatchedStyles({
          connection,
          matchedPayload: [
            longhandRule,
            shorthandRule,
          ],
        });

        const style = matchedStyles.nodeStyles().find(
            s => s.allProperties().find(p => p.name === 'margin-top' && p.value === '10px'));
        assert.exists(style);
        const marginShorthand = style.allProperties().find(p => p.name === 'margin');
        assert.exists(marginShorthand);
        assert.strictEqual(matchedStyles.propertyState(marginShorthand), SDK.CSSMatchedStyles.PropertyState.OVERLOADED);
      });

      it('does not mark a shorthand as overloaded if not all its longhands are overloaded', async () => {
        const shorthandRule = ruleMatch('div.foo', []);
        shorthandRule.rule.style.shorthandEntries = [{name: 'margin', value: '10px'}];
        shorthandRule.rule.style.cssProperties = [
          {name: 'margin-top', value: '10px'},
          {name: 'margin-right', value: '10px'},
          {name: 'margin-bottom', value: '10px'},
          {name: 'margin-left', value: '10px'},
        ];

        const longhandRule = ruleMatch('div', [
          {name: 'margin-top', value: '0px', important: true},
          {name: 'margin-left', value: '0px', important: true},
        ]);

        const matchedStyles = await getMatchedStyles({
          connection,
          matchedPayload: [
            longhandRule,
            shorthandRule,
          ],
        });

        const style = matchedStyles.nodeStyles().find(
            s => s.allProperties().find(p => p.name === 'margin-top' && p.value === '10px'));
        assert.exists(style);
        const marginShorthand = style.allProperties().find(p => p.name === 'margin');
        assert.exists(marginShorthand);
        assert.strictEqual(matchedStyles.propertyState(marginShorthand), SDK.CSSMatchedStyles.PropertyState.ACTIVE);
      });
    });
  });

  describe('findParentRule', () => {
    const findNestedCSSSelectorRule = (styles: SDK.CSSStyleDeclaration.CSSStyleDeclaration[]) =>
        styles.map(s => s.parentRule).find(r => r instanceof SDK.CSSRule.CSSStyleRule && r.selectors.length === 0) as
        SDK.CSSRule.CSSStyleRule;

    it('locates direct single-level parent rule in the cascade', async () => {
      // Evaluated HTML element:
      // <div class="card">
      //   <div class="title"></div> <!-- Inspected node -->
      // </div>
      //
      // Formatted stylesheet:
      // div {
      //   color: red;
      //   & .title { color: blue; }
      // }

      const parentRule = ruleMatch(
          {selectors: [{text: 'div', specificity: {a: 0, b: 0, c: 1}}], text: 'div'},
          {color: 'red'},
      );
      const childRule = ruleMatch(
          {selectors: [{text: '& .title', specificity: {a: 0, b: 1, c: 1}}], text: '& .title'},
          {color: 'blue'},
          {nestingSelectors: ['div']},
      );

      const matchedStyles = await getMatchedStyles({
        connection,
        matchedPayload: [parentRule, childRule],
      });

      const childCSSRule = matchedStyles.nodeStyles()
                               .map(s => s.parentRule)
                               .find(r => r instanceof SDK.CSSRule.CSSStyleRule && r.selectorText() === '& .title') as
          SDK.CSSRule.CSSStyleRule;
      assert.exists(childCSSRule);
      const result = matchedStyles.findParentRule(childCSSRule, 0);
      assert.exists(result);
      assert.strictEqual(result?.selectorText(), 'div');
      assert.deepEqual(result?.selectors[0].specificity, {a: 0, b: 0, c: 1});
    });

    it('locates parent rule with comma-separated list of selectors in the cascade', async () => {
      // Evaluated HTML element:
      // <div class="card">
      //   <div class="title"></div> <!-- Inspected node -->
      // </div>
      //
      // Formatted stylesheet:
      // div, #foo, .bar {
      //   color: red;
      //   & .title { color: blue; }
      // }

      const parentRule = ruleMatch(
          {
            selectors: [
              {text: 'div', specificity: {a: 0, b: 0, c: 1}},
              {text: '#foo', specificity: {a: 1, b: 0, c: 0}},
              {text: '.bar', specificity: {a: 0, b: 1, c: 0}},
            ],
            text: 'div, #foo, .bar',
          },
          {color: 'red'},
      );
      const childRule = ruleMatch(
          {selectors: [{text: '& .title', specificity: {a: 1, b: 1, c: 0}}], text: '& .title'},
          {color: 'blue'},
          {nestingSelectors: ['div, #foo, .bar']},
      );

      const matchedStyles = await getMatchedStyles({
        connection,
        matchedPayload: [parentRule, childRule],
      });

      const childCSSRule = matchedStyles.nodeStyles()
                               .map(s => s.parentRule)
                               .find(r => r instanceof SDK.CSSRule.CSSStyleRule && r.selectorText() === '& .title') as
          SDK.CSSRule.CSSStyleRule;
      assert.exists(childCSSRule);
      const result = matchedStyles.findParentRule(childCSSRule, 0);
      assert.exists(result);
      assert.strictEqual(result?.selectorText(), 'div, #foo, .bar');
      assert.strictEqual(result?.selectors.length, 3);
      assert.deepEqual(result?.selectors[0].specificity, {a: 0, b: 0, c: 1});
      assert.deepEqual(result?.selectors[1].specificity, {a: 1, b: 0, c: 0});
      assert.deepEqual(result?.selectors[2].specificity, {a: 0, b: 1, c: 0});
    });

    it('correctly resolves parent rule for CSSNestedDeclarations following a child rule', async () => {
      // Evaluated HTML element:
      // <div class="card"></div> <!-- Inspected node -->
      //
      // Formatted stylesheet:
      // .card {
      //   & .title { font-size: 14px; }
      //   color: red; /* CSSNestedDeclarations block */
      // }

      const parentRule = ruleMatch(
          {selectors: [{text: '.card', specificity: {a: 0, b: 1, c: 0}}], text: '.card'},
          [],
      );

      const nestedDeclarationsRule = ruleMatch(
          {selectors: [], text: '.card'},
          {color: 'red'},
          {nestingSelectors: ['.card']},
      );

      const matchedStyles = await getMatchedStyles({
        connection,
        matchedPayload: [parentRule, nestedDeclarationsRule],
      });

      const nestedDeclCSSRule = findNestedCSSSelectorRule(matchedStyles.nodeStyles());
      assert.exists(nestedDeclCSSRule);
      const parent = matchedStyles.findParentRule(nestedDeclCSSRule, 0);
      assert.exists(parent);
      assert.strictEqual(parent?.selectorText(), '.card');
      assert.deepEqual(parent?.selectors[0].specificity, {a: 0, b: 1, c: 0});
    });

    it('resolves parent rule for CSSNestedDeclarations inside a nested @media block', async () => {
      // Evaluated HTML element:
      // <div class="panel"></div> <!-- Inspected node -->
      //
      // Formatted stylesheet:
      // .panel {
      //   @media (min-width: 600px) {
      //     & .inner { font-size: 14px; }
      //     width: 100%; /* CSSNestedDeclarations inside @media */
      //   }
      // }

      const parentPanelRule = ruleMatch(
          {selectors: [{text: '.panel', specificity: {a: 0, b: 1, c: 0}}], text: '.panel'},
          [],
      );

      const mediaNestedDeclarations = ruleMatch(
          {selectors: [], text: '.panel'},
          {width: '100%'},
          {nestingSelectors: ['.panel']},
      );

      const matchedStyles = await getMatchedStyles({
        connection,
        matchedPayload: [parentPanelRule, mediaNestedDeclarations],
      });

      const mediaDeclCSSRule = findNestedCSSSelectorRule(matchedStyles.nodeStyles());
      assert.exists(mediaDeclCSSRule);
      const parent = matchedStyles.findParentRule(mediaDeclCSSRule, 0);
      assert.exists(parent);
      assert.strictEqual(parent?.selectorText(), '.panel');
    });

    it('disambiguates CSSNestedDeclarations parent rules across identical nested class names under different roots',
       async () => {
         // Evaluated HTML element:
         // <div>
         //   <div class="card-item"></div> <!-- Inspected node A -->
         // </div>
         // <span>
         //   <span>
         //     <span class="card-item"></span> <!-- Inspected node B -->
         //   </span>
         // </span>
         //
         // Formatted stylesheet:
         // div {
         //   & .card-item {
         //     & .badge { font-size: 12px; }
         //     color: darkblue; /* CSSNestedDeclarations block A */
         //   }
         // }
         // span span {
         //   & .card-item {
         //     & .badge { font-size: 14px; }
         //     color: darkred; /* CSSNestedDeclarations block B */
         //   }
         // }

         const rootA = ruleMatch(
             {selectors: [{text: 'div', specificity: {a: 0, b: 0, c: 1}}], text: 'div'},
             [],
         );
         const cardItemA = ruleMatch(
             {selectors: [{text: '& .card-item', specificity: {a: 0, b: 1, c: 1}}], text: '& .card-item'},
             [],
             {nestingSelectors: ['div']},
         );
         const nestedDeclA = ruleMatch(
             {selectors: [], text: '& .card-item'},
             {color: 'darkblue'},
             {nestingSelectors: ['& .card-item', 'div']},
         );

         const matchedStylesA = await getMatchedStyles({
           connection,
           matchedPayload: [rootA, cardItemA, nestedDeclA],
         });

         const rootB = ruleMatch(
             {selectors: [{text: 'span span', specificity: {a: 0, b: 0, c: 2}}], text: 'span span'},
             [],
         );
         const cardItemB = ruleMatch(
             {selectors: [{text: '& .card-item', specificity: {a: 0, b: 1, c: 2}}], text: '& .card-item'},
             [],
             {nestingSelectors: ['span span']},
         );
         const nestedDeclB = ruleMatch(
             {selectors: [], text: '& .card-item'},
             {color: 'darkred'},
             {nestingSelectors: ['& .card-item', 'span span']},
         );

         const matchedStylesB = await getMatchedStyles({
           connection,
           matchedPayload: [rootB, cardItemB, nestedDeclB],
         });

         const nestedDeclCSSRuleA = findNestedCSSSelectorRule(matchedStylesA.nodeStyles());
         assert.exists(nestedDeclCSSRuleA);
         const parentA = matchedStylesA.findParentRule(nestedDeclCSSRuleA, 0);
         assert.exists(parentA);
         assert.deepEqual(parentA?.selectors[0].specificity, {a: 0, b: 1, c: 1});

         const nestedDeclCSSRuleB = findNestedCSSSelectorRule(matchedStylesB.nodeStyles());
         assert.exists(nestedDeclCSSRuleB);
         const parentB = matchedStylesB.findParentRule(nestedDeclCSSRuleB, 0);
         assert.exists(parentB);
         assert.deepEqual(parentB?.selectors[0].specificity, {a: 0, b: 1, c: 2});
       });

    it('locates parent rules present in inherited styles payload', async () => {
      // Evaluated HTML element:
      // <header class="site-header">
      //   <nav class="nav">
      //     <a class="link"></a> <!-- Inspected node -->
      //   </nav>
      // </header>
      //
      // Formatted stylesheet:
      // .site-header {
      //   font-family: sans-serif;
      //   & .link { color: green; }
      // }

      const parentRule = ruleMatch(
          {selectors: [{text: '.site-header', specificity: {a: 0, b: 1, c: 0}}], text: '.site-header'},
          {'font-family': 'sans-serif'},
      );
      const childRule = ruleMatch(
          {selectors: [{text: '& .link', specificity: {a: 0, b: 2, c: 0}}], text: '& .link'},
          {color: 'green'},
          {nestingSelectors: ['.site-header']},
      );

      const node = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      node.id = 1 as Protocol.DOM.NodeId;
      node.parentNode = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      node.parentNode.id = 2 as Protocol.DOM.NodeId;

      const matchedStyles = await getMatchedStyles({
        connection,
        node,
        matchedPayload: [childRule],
        inheritedPayload: [{
          matchedCSSRules: [parentRule],
        }],
      });

      const childCSSRule = matchedStyles.nodeStyles()
                               .map(s => s.parentRule)
                               .find(r => r instanceof SDK.CSSRule.CSSStyleRule && r.selectorText() === '& .link') as
          SDK.CSSRule.CSSStyleRule;
      assert.exists(childCSSRule);
      const result = matchedStyles.findParentRule(childCSSRule, 0);
      assert.exists(result);
      assert.strictEqual(result?.selectorText(), '.site-header');
      assert.deepEqual(result?.selectors[0].specificity, {a: 0, b: 1, c: 0});
    });

    it('locates CSSNestedDeclarations parent rules present in inherited styles payload', async () => {
      // Evaluated HTML element:
      // <div class="card-nested-decl">
      //   <p class="inspected-nested-decl"></p> <!-- Inspected node inheriting from parent -->
      // </div>
      //
      // Formatted stylesheet:
      // .card-nested-decl {
      //   font-family: sans-serif;
      //   & .child { font-size: 14px; }
      //   color: darkgreen; /* CSSNestedDeclarations block */
      // }

      const parentRule = ruleMatch(
          {selectors: [{text: '.card-nested-decl', specificity: {a: 0, b: 1, c: 0}}], text: '.card-nested-decl'},
          {'font-family': 'sans-serif'},
      );
      const nestedDeclRule = ruleMatch(
          {selectors: [], text: '.card-nested-decl'},
          {color: 'darkgreen'},
          {nestingSelectors: ['.card-nested-decl']},
      );

      const node = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      node.id = 1 as Protocol.DOM.NodeId;
      node.parentNode = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      node.parentNode.id = 2 as Protocol.DOM.NodeId;

      const matchedStyles = await getMatchedStyles({
        connection,
        node,
        matchedPayload: [],
        inheritedPayload: [{
          matchedCSSRules: [parentRule, nestedDeclRule],
        }],
      });

      const inheritedNestedDeclCSSRule = findNestedCSSSelectorRule(matchedStyles.inheritedStyles());
      assert.exists(inheritedNestedDeclCSSRule);
      const result = matchedStyles.findParentRule(inheritedNestedDeclCSSRule, 0);
      assert.exists(result);
      assert.strictEqual(result?.selectorText(), '.card-nested-decl');
      assert.deepEqual(result?.selectors[0].specificity, {a: 0, b: 1, c: 0});
    });

    // TODO: This test highlights a CDP limitation. Currently, CSS.getMatchedStylesForNode omits ancestor
    // CSSStyleRules from inheritedPayload if they lack inheritable properties for the inspected element.
    // To resolve this, InspectorCSSAgent in Chromium backend should be updated to return all ancestor
    // nesting rules in the cascade regardless of whether they contain inheritable properties.
    it('returns null gracefully when CSSNestedDeclarations parent rule is missing from cascade', async () => {
      // Evaluated HTML element:
      // <div class="sidebar"></div> <!-- Inspected node -->
      //
      // Formatted stylesheet:
      // .sidebar {
      //   & .item { color: red; }
      //   opacity: 0.9; /* CSSNestedDeclarations */
      // }

      const nestedDecl = ruleMatch(
          {selectors: [], text: '.sidebar'},
          {opacity: '0.9'},
          {nestingSelectors: ['.sidebar']},
      );

      const matchedStyles = await getMatchedStyles({
        connection,
        matchedPayload: [nestedDecl],
        inheritedPayload: [],
      });

      const missingDeclCSSRule = findNestedCSSSelectorRule(matchedStyles.nodeStyles());
      assert.exists(missingDeclCSSRule);
      const parent = matchedStyles.findParentRule(missingDeclCSSRule, 0);
      assert.isNull(parent);
    });
  });

  it('reports property state and importance for CSSOM shorthands with !important longhands', async () => {
    const cssomRule = ruleMatch('div', [
      {name: 'padding-top', value: '10px', important: true},
      {name: 'padding-right', value: '50px', important: true},
      {name: 'padding-bottom', value: '10px', important: true},
      {name: 'padding-left', value: '50px', important: true},
    ]);
    cssomRule.rule.style.shorthandEntries = [{name: 'padding', value: '10px 50px', important: true}];

    const overridingRule = ruleMatch('#inspected', [
      {name: 'padding-top', value: '0px'},
      {name: 'padding', value: '0px'},
    ]);

    const matchedStyles = await getMatchedStyles({
      connection,
      matchedPayload: [cssomRule, overridingRule],
    });

    const [overridingStyle, cssomStyle] = matchedStyles.nodeStyles();
    const shorthandProp = cssomStyle.leadingProperties().find(p => p.name === 'padding');
    assert.exists(shorthandProp);
    assert.isTrue(shorthandProp.important);
    assert.strictEqual(shorthandProp.propertyText, 'padding: 10px 50px !important;');
    assert.strictEqual(matchedStyles.propertyState(shorthandProp), SDK.CSSMatchedStyles.PropertyState.ACTIVE);

    for (const prop of overridingStyle.allProperties()) {
      assert.strictEqual(matchedStyles.propertyState(prop), SDK.CSSMatchedStyles.PropertyState.OVERLOADED);
    }
  });

  it('parses and exposes @keyframes rules and keyframe declarations', async () => {
    const matchedStyles = await getMatchedStyles({
      connection,
      matchedPayload: [ruleMatch('div', [{name: 'animation-name', value: 'fadeSlide'}])],
      animationsPayload: [{
        animationName: {text: 'fadeSlide'},
        keyframes: [
          {
            origin: Protocol.CSS.StyleSheetOrigin.Regular,
            keyText: {text: '0%'},
            style: {
              cssProperties: [{name: 'opacity', value: '0'}],
              shorthandEntries: [],
            },
          },
          {
            origin: Protocol.CSS.StyleSheetOrigin.Regular,
            keyText: {text: '50%, 100%'},
            style: {
              cssProperties: [{name: 'opacity', value: '1'}],
              shorthandEntries: [],
            },
          },
        ],
      }],
    });

    const keyframesRules = matchedStyles.keyframes();
    assert.lengthOf(keyframesRules, 1);
    assert.strictEqual(keyframesRules[0].name().text, 'fadeSlide');

    const keyframes = keyframesRules[0].keyframes();
    assert.lengthOf(keyframes, 2);
    assert.isTrue(keyframes[0].isKeyframeRule());
    assert.strictEqual(keyframes[0].parentRuleName(), 'fadeSlide');
    assert.strictEqual(keyframes[0].key().text, '0%');
    assert.strictEqual(keyframes[0].style.getPropertyValue('opacity'), '0');
    assert.strictEqual(keyframes[1].key().text, '50%, 100%');
    assert.strictEqual(keyframes[1].style.getPropertyValue('opacity'), '1');
  });

  it('marks CSSOM properties without source range that have important: true as active over non-important properties',
     async () => {
       const cssomRule = ruleMatch('div', [{name: 'color', value: 'red', important: true}]);
       const regularRule = ruleMatch('#inspected', [{name: 'color', value: 'green'}]);

       const matchedStyles = await getMatchedStyles({
         connection,
         matchedPayload: [cssomRule, regularRule],
       });

       const [regularStyle, cssomStyle] = matchedStyles.nodeStyles();
       const regularColor = regularStyle.allProperties()[0];
       const cssomColor = cssomStyle.allProperties()[0];

       assert.isNull(cssomStyle.range);
       assert.isTrue(cssomColor.important);
       assert.strictEqual(matchedStyles.propertyState(cssomColor), SDK.CSSMatchedStyles.PropertyState.ACTIVE);
       assert.strictEqual(matchedStyles.propertyState(regularColor), SDK.CSSMatchedStyles.PropertyState.OVERLOADED);
     });

  describe('user agent rule cleanup', () => {
    const UserAgent = Protocol.CSS.StyleSheetOrigin.UserAgent;

    function uaStyles(matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles):
        SDK.CSSStyleDeclaration.CSSStyleDeclaration[] {
      return matchedStyles.nodeStyles().filter(style => style.parentRule?.origin === UserAgent);
    }

    function propertyTexts(style: SDK.CSSStyleDeclaration.CSSStyleDeclaration): string[] {
      return style.allProperties().map(property => `${property.name}: ${property.value}`);
    }

    it('merges consecutive user-agent rules with the same selector and media into one rule', async () => {
      const first = ruleMatch('div', {display: 'block', color: 'black'}, {origin: UserAgent});
      const second = ruleMatch('div', {color: 'red', 'unicode-bidi': 'isolate'}, {origin: UserAgent});
      const regular = ruleMatch('div', {margin: '0'});

      const matchedStyles = await getMatchedStyles({connection, matchedPayload: [first, second, regular]});

      assert.lengthOf(matchedStyles.nodeStyles(), 2);
      const styles = uaStyles(matchedStyles);
      assert.lengthOf(styles, 1);
      const rule = styles[0].parentRule as SDK.CSSRule.CSSStyleRule;
      assert.strictEqual(rule.selectorText(), 'div');
      // Properties of the later rule override same-named properties of the earlier one.
      assert.deepEqual(propertyTexts(styles[0]), ['display: block', 'color: red', 'unicode-bidi: isolate']);
    });

    it('does not merge user-agent rules that differ in media, are not consecutive, or are not user-agent rules',
       async () => {
         const printRule = ruleMatch('div', {display: 'none'}, {origin: UserAgent});
         printRule.rule.media = [{text: 'print', source: Protocol.CSS.CSSMediaSource.MediaRule}];
         const screenlessRule = ruleMatch('div', {display: 'block'}, {origin: UserAgent});
         const regular = ruleMatch('div', {margin: '0'});
         const afterRegular = ruleMatch('div', {color: 'black'}, {origin: UserAgent});
         const regularSameSelector = ruleMatch('div', {padding: '0'});

         const matchedStyles = await getMatchedStyles({
           connection,
           matchedPayload: [printRule, screenlessRule, regular, afterRegular, regularSameSelector],
         });

         assert.lengthOf(matchedStyles.nodeStyles(), 5);
         const styles = uaStyles(matchedStyles);
         assert.lengthOf(styles, 3);
         assert.sameDeepMembers(styles.map(propertyTexts), [['display: none'], ['display: block'], ['color: black']]);
       });

    it('filters user-agent selector lists to the matching selectors only', async () => {
      const selectorList = {
        selectors: [{text: 'p'}, {text: 'div'}, {text: 'span'}],
        text: 'p, div, span',
      };
      const uaRule = ruleMatch(structuredClone(selectorList), {display: 'block'}, {
        origin: UserAgent,
        matchingSelectorsIndexes: [1],
      });
      const regularRule = ruleMatch(structuredClone(selectorList), {color: 'red'}, {matchingSelectorsIndexes: [1]});

      const matchedStyles = await getMatchedStyles({connection, matchedPayload: [uaRule, regularRule]});

      const [uaStyle] = uaStyles(matchedStyles);
      const filteredRule = uaStyle.parentRule as SDK.CSSRule.CSSStyleRule;
      assert.strictEqual(filteredRule.selectorText(), 'div');
      assert.lengthOf(filteredRule.selectors, 1);
      assert.deepEqual(matchedStyles.getMatchingSelectors(filteredRule), [0]);

      // Non user-agent rules keep their full selector list.
      const regularStyle = matchedStyles.nodeStyles().find(style => style !== uaStyle);
      assert.exists(regularStyle);
      const unfilteredRule = regularStyle.parentRule as SDK.CSSRule.CSSStyleRule;
      assert.strictEqual(unfilteredRule.selectorText(), 'p, div, span');
      assert.deepEqual(matchedStyles.getMatchingSelectors(unfilteredRule), [1]);
    });

    it('merges user-agent rules whose selector lists become equal after filtering', async () => {
      const listRule = ruleMatch({selectors: [{text: 'p'}, {text: 'div'}], text: 'p, div'}, {display: 'block'}, {
        origin: UserAgent,
        matchingSelectorsIndexes: [1],
      });
      const divRule = ruleMatch('div', {'unicode-bidi': 'isolate'}, {origin: UserAgent});

      const matchedStyles = await getMatchedStyles({connection, matchedPayload: [listRule, divRule]});

      const styles = uaStyles(matchedStyles);
      assert.lengthOf(styles, 1);
      assert.strictEqual((styles[0].parentRule as SDK.CSSRule.CSSStyleRule).selectorText(), 'div');
      assert.deepEqual(propertyTexts(styles[0]), ['display: block', 'unicode-bidi: isolate']);
    });
  });

  it('resolves !important precedence across UserAgent, Injected, and Regular origins', async () => {
    const uaRule = ruleMatch('div',
                             [
                               {name: 'color', value: 'black', important: true},
                               {name: 'margin', value: '0px'},
                             ],
                             {origin: Protocol.CSS.StyleSheetOrigin.UserAgent});
    const injectedLowSpecRule = ruleMatch('div',
                                          [
                                            {name: 'color', value: 'green', important: true},
                                            {name: 'margin', value: '10px', important: true},
                                          ],
                                          {origin: Protocol.CSS.StyleSheetOrigin.Injected});
    const regularRule = ruleMatch('.cls',
                                  [
                                    {name: 'color', value: 'red', important: true},
                                    {name: 'margin', value: '20px', important: true},
                                    {name: 'padding', value: '10px', important: true},
                                  ],
                                  {origin: Protocol.CSS.StyleSheetOrigin.Regular});
    const injectedHighSpecRule = ruleMatch('#inspected',
                                           [
                                             {name: 'padding', value: '20px', important: true},
                                           ],
                                           {origin: Protocol.CSS.StyleSheetOrigin.Injected});

    const matchedStyles = await getMatchedStyles({
      connection,
      matchedPayload: [uaRule, injectedLowSpecRule, regularRule, injectedHighSpecRule],
    });

    const [injectedHighSpecStyle, regularStyle, injectedLowSpecStyle, uaStyle] = matchedStyles.nodeStyles();

    // UserAgent !important overrides both Injected and Regular !important rules.
    assert.strictEqual(matchedStyles.propertyState(uaStyle.allProperties()[0]),
                       SDK.CSSMatchedStyles.PropertyState.ACTIVE);
    assert.strictEqual(matchedStyles.propertyState(injectedLowSpecStyle.allProperties()[0]),
                       SDK.CSSMatchedStyles.PropertyState.OVERLOADED);
    assert.strictEqual(matchedStyles.propertyState(regularStyle.allProperties()[0]),
                       SDK.CSSMatchedStyles.PropertyState.OVERLOADED);

    // Injected and Regular share the author origin: higher specificity wins for !important.
    assert.strictEqual(matchedStyles.propertyState(regularStyle.allProperties()[1]),
                       SDK.CSSMatchedStyles.PropertyState.ACTIVE);
    assert.strictEqual(matchedStyles.propertyState(injectedLowSpecStyle.allProperties()[1]),
                       SDK.CSSMatchedStyles.PropertyState.OVERLOADED);
    assert.strictEqual(matchedStyles.propertyState(uaStyle.allProperties()[1]),
                       SDK.CSSMatchedStyles.PropertyState.OVERLOADED);

    assert.strictEqual(matchedStyles.propertyState(injectedHighSpecStyle.allProperties()[0]),
                       SDK.CSSMatchedStyles.PropertyState.ACTIVE);
    assert.strictEqual(matchedStyles.propertyState(regularStyle.allProperties()[2]),
                       SDK.CSSMatchedStyles.PropertyState.OVERLOADED);
  });

  describe('shadow cascade context', () => {
    function createStubNode(id: number, backendNodeId: number, parentNode: SDK.DOMModel.DOMNode|null = null):
        sinon.SinonStubbedInstance<SDK.DOMModel.DOMNode> {
      const node = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      node.id = id as Protocol.DOM.NodeId;
      node.backendNodeId.returns(backendNodeId as Protocol.DOM.BackendNodeId);
      node.nodeType.returns(SDK.DOMModel.NodeType.ELEMENT_NODE);
      node.parentNode = parentNode;
      return node;
    }

    function findProperty(matchedStyles: SDK.CSSMatchedStyles.CSSMatchedStyles, name: string,
                          value: string): SDK.CSSProperty.CSSProperty {
      for (const style of matchedStyles.nodeStyles()) {
        for (const prop of style.allProperties()) {
          if (prop.name === name && prop.value === value) {
            return prop;
          }
        }
      }
      assert.fail(`Property ${name}: ${value} not found`);
    }

    it('keeps animations, transitions, attribute styles, and :host rules active on shadow hosts', async () => {
      const docScope = 10 as Protocol.DOM.BackendNodeId;
      const shadowScope = 30 as Protocol.DOM.BackendNodeId;
      const docNode = createStubNode(1, docScope);
      const hostNode = createStubNode(2, 20, docNode);
      hostNode.getTreeRoot.returns(docNode);
      const shadowRoot = createStubNode(3, shadowScope, hostNode);
      hostNode.shadowRoots.returns([shadowRoot]);

      const uaRule = ruleMatch('div',
                               [
                                 {name: 'display', value: 'block'},
                                 {name: 'list-style-type', value: 'disc'},
                               ],
                               {origin: Protocol.CSS.StyleSheetOrigin.UserAgent});
      const hostRule = ruleMatch(':host',
                                 [
                                   {name: 'display', value: 'inline-block'},
                                   {name: 'opacity', value: '0.8'},
                                   {name: 'transform', value: 'scale(1)'},
                                 ],
                                 {originTreeScopeNodeId: shadowScope});
      const docRule = ruleMatch('#host',
                                [
                                  {name: 'opacity', value: '1'},
                                  {name: 'transform', value: 'scale(2)'},
                                ],
                                {originTreeScopeNodeId: docScope});

      const matchedStyles = await getMatchedStyles({
        connection,
        node: hostNode,
        matchedPayload: [uaRule, hostRule, docRule],
        attributesPayload: {
          cssProperties: [{name: 'list-style-type', value: 'square'}],
          shorthandEntries: [],
        },
        animationStylesPayload: [{
          style: {
            cssProperties: [{name: 'opacity', value: '0.4'}],
            shorthandEntries: [],
          },
        }],
        transitionsStylePayload: {
          cssProperties: [{name: 'transform', value: 'scale(3)'}],
          shorthandEntries: [],
        },
      });

      assert.strictEqual(matchedStyles.propertyState(findProperty(matchedStyles, 'opacity', '0.4')),
                         SDK.CSSMatchedStyles.PropertyState.ACTIVE);
      const docOpacity = findProperty(matchedStyles, 'opacity', '1');
      assert.strictEqual(matchedStyles.propertyState(docOpacity), SDK.CSSMatchedStyles.PropertyState.OVERLOADED);
      assert.strictEqual(matchedStyles.propertyState(findProperty(matchedStyles, 'opacity', '0.8')),
                         SDK.CSSMatchedStyles.PropertyState.OVERLOADED);
      assert.isTrue(matchedStyles.isPropertyOverriddenByAnimation(docOpacity));

      assert.strictEqual(matchedStyles.propertyState(findProperty(matchedStyles, 'transform', 'scale(3)')),
                         SDK.CSSMatchedStyles.PropertyState.ACTIVE);
      const docTransform = findProperty(matchedStyles, 'transform', 'scale(2)');
      assert.strictEqual(matchedStyles.propertyState(docTransform), SDK.CSSMatchedStyles.PropertyState.OVERLOADED);
      assert.strictEqual(matchedStyles.propertyState(findProperty(matchedStyles, 'transform', 'scale(1)')),
                         SDK.CSSMatchedStyles.PropertyState.OVERLOADED);
      assert.isTrue(matchedStyles.isPropertyOverriddenByAnimation(docTransform));

      assert.strictEqual(matchedStyles.propertyState(findProperty(matchedStyles, 'list-style-type', 'square')),
                         SDK.CSSMatchedStyles.PropertyState.ACTIVE);
      assert.strictEqual(matchedStyles.propertyState(findProperty(matchedStyles, 'list-style-type', 'disc')),
                         SDK.CSSMatchedStyles.PropertyState.OVERLOADED);

      assert.strictEqual(matchedStyles.propertyState(findProperty(matchedStyles, 'display', 'inline-block')),
                         SDK.CSSMatchedStyles.PropertyState.ACTIVE);
      assert.strictEqual(matchedStyles.propertyState(findProperty(matchedStyles, 'display', 'block')),
                         SDK.CSSMatchedStyles.PropertyState.OVERLOADED);
    });

    it('resolves normal and !important precedence across :host, ::slotted(), and element scope', async () => {
      const docScope = 10 as Protocol.DOM.BackendNodeId;
      const outerShadowScope = 30 as Protocol.DOM.BackendNodeId;
      const innerShadowScope = 60 as Protocol.DOM.BackendNodeId;

      const docNode = createStubNode(1, docScope);
      const outerHost = createStubNode(2, 20, docNode);
      const innerHost = createStubNode(5, 50, outerHost);
      innerHost.getTreeRoot.returns(docNode);
      const innerShadowRoot = createStubNode(6, innerShadowScope, innerHost);
      innerHost.shadowRoots.returns([innerShadowRoot]);
      innerHost.hasAssignedSlot.returns(true);

      const hostRule = ruleMatch(':host',
                                 [
                                   {name: 'color', value: 'red'},
                                   {name: 'background-color', value: 'lightgreen', important: true},
                                 ],
                                 {originTreeScopeNodeId: innerShadowScope});
      const slottedRule = ruleMatch('::slotted(#inner)',
                                    [
                                      {name: 'color', value: 'green'},
                                      {name: 'margin', value: '10px'},
                                      {name: 'background-color', value: 'pink', important: true},
                                      {name: 'padding', value: '10px', important: true},
                                    ],
                                    {originTreeScopeNodeId: outerShadowScope});
      const docRule = ruleMatch('#inner',
                                [
                                  {name: 'margin', value: '20px'},
                                  {name: 'padding', value: '20px', important: true},
                                ],
                                {originTreeScopeNodeId: docScope});

      const matchedStyles = await getMatchedStyles({
        connection,
        node: innerHost,
        matchedPayload: [hostRule, slottedRule, docRule],
        inlinePayload: {
          cssProperties: [{name: 'padding', value: '30px', important: true}],
          shorthandEntries: [],
        },
      });

      assert.strictEqual(matchedStyles.propertyState(findProperty(matchedStyles, 'color', 'green')),
                         SDK.CSSMatchedStyles.PropertyState.ACTIVE);
      assert.strictEqual(matchedStyles.propertyState(findProperty(matchedStyles, 'color', 'red')),
                         SDK.CSSMatchedStyles.PropertyState.OVERLOADED);

      assert.strictEqual(matchedStyles.propertyState(findProperty(matchedStyles, 'margin', '20px')),
                         SDK.CSSMatchedStyles.PropertyState.ACTIVE);
      assert.strictEqual(matchedStyles.propertyState(findProperty(matchedStyles, 'margin', '10px')),
                         SDK.CSSMatchedStyles.PropertyState.OVERLOADED);

      assert.strictEqual(matchedStyles.propertyState(findProperty(matchedStyles, 'background-color', 'lightgreen')),
                         SDK.CSSMatchedStyles.PropertyState.ACTIVE);
      assert.strictEqual(matchedStyles.propertyState(findProperty(matchedStyles, 'background-color', 'pink')),
                         SDK.CSSMatchedStyles.PropertyState.OVERLOADED);

      assert.strictEqual(matchedStyles.propertyState(findProperty(matchedStyles, 'padding', '10px')),
                         SDK.CSSMatchedStyles.PropertyState.ACTIVE);
      assert.strictEqual(matchedStyles.propertyState(findProperty(matchedStyles, 'padding', '20px')),
                         SDK.CSSMatchedStyles.PropertyState.OVERLOADED);
      assert.strictEqual(matchedStyles.propertyState(findProperty(matchedStyles, 'padding', '30px')),
                         SDK.CSSMatchedStyles.PropertyState.OVERLOADED);
    });

    it('unwraps pseudo-element nodes when resolving shadow and ::slotted() cascade context', async () => {
      const docScope = 10 as Protocol.DOM.BackendNodeId;
      const outerShadowScope = 30 as Protocol.DOM.BackendNodeId;
      const innerShadowScope = 60 as Protocol.DOM.BackendNodeId;

      const docNode = createStubNode(1, docScope);
      const outerHost = createStubNode(2, 20, docNode);
      const innerHost = createStubNode(5, 50, outerHost);
      innerHost.getTreeRoot.returns(docNode);
      const innerShadowRoot = createStubNode(6, innerShadowScope, innerHost);
      innerHost.shadowRoots.returns([innerShadowRoot]);
      innerHost.hasAssignedSlot.returns(true);

      const beforeNode = createStubNode(7, 70, innerHost);
      beforeNode.pseudoType.returns(Protocol.DOM.PseudoType.Before);

      const hostBeforeRule = ruleMatch(':host::before',
                                       [
                                         {name: 'color', value: 'red'},
                                         {name: 'background-color', value: 'lightgreen', important: true},
                                       ],
                                       {originTreeScopeNodeId: innerShadowScope});
      const slottedBeforeRule = ruleMatch('::slotted(#inner)::before',
                                          [
                                            {name: 'color', value: 'green'},
                                            {name: 'background-color', value: 'pink', important: true},
                                            {name: 'padding', value: '10px', important: true},
                                          ],
                                          {originTreeScopeNodeId: outerShadowScope});
      const docBeforeRule = ruleMatch('#inner::before', [{name: 'padding', value: '20px', important: true}],
                                      {originTreeScopeNodeId: docScope});

      const matchedStyles = await getMatchedStyles({
        connection,
        node: beforeNode,
        matchedPayload: [hostBeforeRule, slottedBeforeRule, docBeforeRule],
      });

      assert.strictEqual(matchedStyles.propertyState(findProperty(matchedStyles, 'color', 'green')),
                         SDK.CSSMatchedStyles.PropertyState.ACTIVE);
      assert.strictEqual(matchedStyles.propertyState(findProperty(matchedStyles, 'color', 'red')),
                         SDK.CSSMatchedStyles.PropertyState.OVERLOADED);

      assert.strictEqual(matchedStyles.propertyState(findProperty(matchedStyles, 'background-color', 'lightgreen')),
                         SDK.CSSMatchedStyles.PropertyState.ACTIVE);
      assert.strictEqual(matchedStyles.propertyState(findProperty(matchedStyles, 'background-color', 'pink')),
                         SDK.CSSMatchedStyles.PropertyState.OVERLOADED);

      assert.strictEqual(matchedStyles.propertyState(findProperty(matchedStyles, 'padding', '10px')),
                         SDK.CSSMatchedStyles.PropertyState.ACTIVE);
      assert.strictEqual(matchedStyles.propertyState(findProperty(matchedStyles, 'padding', '20px')),
                         SDK.CSSMatchedStyles.PropertyState.OVERLOADED);
    });
  });

  describe('flat-tree inherited node attribution', () => {
    let nextNodeId = 1;

    function createNode(
        parentNode: SDK.DOMModel.DOMNode|null = null,
        options?: {
          isShadowRoot?: boolean,
          nodeType?: SDK.DOMModel.NodeType,
          assignedSlot?: SDK.DOMModel.DOMNode,
        },
        ): sinon.SinonStubbedInstance<SDK.DOMModel.DOMNode> {
      const node = sinon.createStubInstance(SDK.DOMModel.DOMNode);
      node.id = nextNodeId++ as Protocol.DOM.NodeId;
      node.parentNode = parentNode;
      node.isShadowRoot.returns(Boolean(options?.isShadowRoot));
      node.nodeType.returns(
          options?.nodeType ??
          (options?.isShadowRoot ? SDK.DOMModel.NodeType.DOCUMENT_FRAGMENT_NODE : SDK.DOMModel.NodeType.ELEMENT_NODE));
      if (options?.assignedSlot) {
        node.hasAssignedSlot.returns(true);
        const deferredNode = sinon.createStubInstance(SDK.DOMModel.DeferredDOMNode);
        deferredNode.resolvePromise.resolves(options.assignedSlot);
        node.assignedSlot = {
          nodeType: SDK.DOMModel.NodeType.ELEMENT_NODE,
          nodeName: 'SLOT',
          deferredNode,
          childShortcuts: [],
        };
      }
      return node;
    }

    function inheritedEntry(selector: string): Protocol.CSS.InheritedStyleEntry {
      return {matchedCSSRules: [ruleMatch(selector, [{name: 'color', value: 'red'}])]};
    }

    function ruleNodePairs(
        matched: SDK.CSSMatchedStyles.CSSMatchedStyles,
        styles: SDK.CSSStyleDeclaration.CSSStyleDeclaration[] = matched.nodeStyles(),
        ): Array<[string, SDK.DOMModel.DOMNode | null]> {
      return styles.flatMap(style => {
        if (!matched.isInherited(style) || !(style.parentRule instanceof SDK.CSSRule.CSSStyleRule)) {
          return [];
        }
        return [[style.parentRule.selectorText(), matched.nodeForStyle(style)]];
      });
    }

    it('skips shadow roots for nested and direct shadow children', async () => {
      const doc = createNode(null, {nodeType: SDK.DOMModel.NodeType.DOCUMENT_NODE});
      const body = createNode(doc);
      const outer = createNode(body);
      const host = createNode(outer);
      const shadowRoot = createNode(host, {isShadowRoot: true});
      const wrapper = createNode(shadowRoot);
      const inner = createNode(wrapper);

      // Nested shadow child skips #shadow-root between wrapper and host.
      const innerMatched = await getMatchedStyles({
        connection,
        node: inner,
        inheritedPayload: [
          inheritedEntry('#wrapper'),
          inheritedEntry(':host'),
          inheritedEntry('#outer'),
          inheritedEntry('body'),
        ],
      });
      assert.deepEqual(ruleNodePairs(innerMatched), [
        ['#wrapper', wrapper],
        [':host', host],
        ['#outer', outer],
        ['body', body],
      ]);
      const hostRule =
          innerMatched.nodeStyles()
              .find(s => s.parentRule instanceof SDK.CSSRule.CSSStyleRule && s.parentRule.selectorText() === ':host')
              ?.parentRule;
      assert.deepEqual(innerMatched.getMatchingSelectors(hostRule as SDK.CSSRule.CSSStyleRule), [0]);

      // Direct child of #shadow-root starts at host rather than #shadow-root.
      const wrapperMatched = await getMatchedStyles({
        connection,
        node: wrapper,
        inheritedPayload: [inheritedEntry(':host'), inheritedEntry('#outer')],
      });
      assert.deepEqual(ruleNodePairs(wrapperMatched), [
        [':host', host],
        ['#outer', outer],
      ]);
    });

    it('follows assignedSlot for slotted elements and chained slots, stopping at document', async () => {
      const doc = createNode(null, {nodeType: SDK.DOMModel.NodeType.DOCUMENT_NODE});
      const outerHost = createNode(doc);
      const outerShadow = createNode(outerHost, {isShadowRoot: true});
      const outerWrap = createNode(outerShadow);
      const outerSlot = createNode(outerWrap);
      const innerHost = createNode(outerHost);
      const innerShadow = createNode(innerHost, {isShadowRoot: true});
      const innerSlot = createNode(innerShadow, {assignedSlot: outerSlot});
      const slotted = createNode(innerHost, {assignedSlot: innerSlot});

      const matched = await getMatchedStyles({
        connection,
        node: slotted,
        inheritedPayload: [
          inheritedEntry('#inner-slot'),
          inheritedEntry('#outer-slot'),
          inheritedEntry('#outer-wrap'),
          inheritedEntry('#outer-host'),
          // Extra entry past the document root must not be attributed to #document.
          inheritedEntry('past-root'),
        ],
      });
      assert.deepEqual(ruleNodePairs(matched), [
        ['#inner-slot', innerSlot],
        ['#outer-slot', outerSlot],
        ['#outer-wrap', outerWrap],
        ['#outer-host', outerHost],
      ]);
    });

    it('attributes inherited pseudo-element styles across shadow roots and slots', async () => {
      const doc = createNode(null, {nodeType: SDK.DOMModel.NodeType.DOCUMENT_NODE});
      const host = createNode(doc);
      const shadowRoot = createNode(host, {isShadowRoot: true});
      const slotWrapper = createNode(shadowRoot);
      const slot = createNode(slotWrapper);
      const slotted = createNode(host, {assignedSlot: slot});

      const matched = await getMatchedStyles({
        connection,
        node: slotted,
        pseudoPayload: [],
        inheritedPseudoPayload: [
          {pseudoElements: []},
          {
            pseudoElements: [{
              pseudoType: Protocol.DOM.PseudoType.Selection,
              matches: [ruleMatch('#slot-wrapper::selection', [{name: 'color', value: 'purple'}])],
            }],
          },
          {
            pseudoElements: [{
              pseudoType: Protocol.DOM.PseudoType.Highlight,
              matches: [ruleMatch(':host::highlight(custom)', [{name: 'color', value: 'orange'}])],
            }],
          },
        ],
      });

      assert.deepEqual(ruleNodePairs(matched, matched.pseudoStyles(Protocol.DOM.PseudoType.Selection)),
                       [['#slot-wrapper::selection', slotWrapper]]);
      assert.deepEqual(ruleNodePairs(matched, matched.customHighlightPseudoStyles('custom')),
                       [[':host::highlight(custom)', host]]);
    });
  });
});
